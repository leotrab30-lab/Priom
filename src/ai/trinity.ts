// Trinity de PriomGL Apex 9: Caine, Abel y Adán como UNA SOLA ENTIDAD.
//
// Los tres núcleos de la casa dejan de ser tres IA sueltas coordinadas por
// turnos y pasan a ser órganos de un mismo sistema, cada uno con una tarea
// específica y un dominio de escritura único (ver bus.ts):
//
//   - Núcleo Caine (Mojo, mundo): escribe presupuesto y LOD por tile.
//   - Núcleo Abel (C++17/WASM, píxel): escribe demanda/ruido por píxel.
//   - Núcleo Adán (Rattle, muestreo): escribe refuerzo y error residual.
//
// Se comunican solo por la pizarra tipada (TrinityBlackboard): ningún
// núcleo escribe en el dominio de otro. La comunicación cambia decisiones
// reales en cada ciclo:
//
//   1. Abel reparte su demanda dentro del presupuesto por tile de Caine
//      (no solo con la media global) y respeta el maxExtra de cada tile.
//   2. Adán refuerza donde su ruido supera un umbral modulado por la
//      prioridad de Caine del tile y la demanda de Abel del píxel es alta.
//   3. Caine, en el ciclo siguiente, mezcla su red con la demanda por tile
//      de Abel y el residual por tile de Adán del ciclo anterior, con
//      histéresis (0.6 señal nueva + 0.4 prioridad anterior) para no
//      oscilar entre ciclos.
//
// Arbitraje determinista sin conflicto (prioridades fijas, en este orden):
//   1º El presupuesto de Caine es techo duro: por tile y por píxel
//      (ningún píxel supera el maxExtra de su tile ni 14 en absoluto).
//   2º La demanda de Abel reparte dentro de ese techo, ponderada por ruido.
//   3º El refuerzo de Adán solo gasta el remanente (una reserva del 15%
//      del presupuesto que Abel no toca si Adán está activo); lo que Adán
//      no gaste vuelve a Abel como relleno determinista dentro del techo.
// Garantía testeable: suma(extraSamples) <= presupuesto total de Caine,
// suma por tile <= techo del tile, y cada píxel <= min(maxExtra tile, 14).
//
// Aprendizaje en línea medible (observeFrame): compara la luminancia
// preview con la real, aplica el denoise de Adán y mide el error antes y
// después. Actualiza, siempre con límites duros: budgetScale (0.5..2),
// sesgo aprendido por tile (+-0.3) y un ajuste fino del sesgo de salida de
// Adán (+-0.15, paso 0.01) que solo se conserva si reduce el error medido
// contra el ruido observado; si no, se revierte. El estado es
// serializable (exportLearning/importLearning) y se persiste en
// localStorage solo si existe (en Node no rompe).
//
// Apex 10 añade dos cosas a la entidad (no a los núcleos):
//   - Gobernador de calidad dinámico (governQuality): Trinity decide
//     escala de resolución, densidad de follaje, sesgo LOD y escala spp
//     según el presupuesto de frame, con histéresis, cooldown, pasos
//     acotados y un modelo de coste aprendido (elasticidades log-log de
//     frameMs frente a cada mando). Es dominio de la entidad: publica
//     'trinity.governor' al ajustar y no escribe en dominios de núcleos.
//     sppScale se aplica dentro de plan() como factor adicional acotado
//     sobre budgetScale (effectiveBudgetScale); los techos del arbitraje
//     no se rompen porque el techo por tile/píxel se calcula ya con ese
//     factor y el reparto nunca supera el techo resultante.
//   - Error temporal real en observeFrame (temporalError = MSE preview
//     vs actual, con EMA y residuo tras denoise) y estimación de
//     movimiento por coherencia espacial del error: si la escena se
//     mueve mucho, el error temporal explicado por movimiento no dispara
//     budgetScale ni el sesgo por tile, y no contamina el ajuste de Adán.
// Persistencia versionada v2 (incluye gobernador y modelo de coste);
// importLearning acepta v1 (migra con gobernador por defecto) y v2.
//
// Apagar un núcleo degrada de forma visible pero Trinity compensa: sin
// Caine el presupuesto es uniforme y Abel/Adán siguen diferenciando; sin
// Abel la demanda sale del ruido de Adán; sin Adán no hay refuerzo ni
// residual y Caine aprende solo de la demanda de Abel. Los mensajes de un
// dominio compensado llevan degraded: true y su fuente real.
import { Caine, CaineWorld, TileBudget } from './caine.js';
import { Abel } from './abel.js';
import { Adan, mse } from './adan.js';
import { clamp01 } from './mlp.js';
import {
  TrinityBlackboard, CoreId, TrinityMessage, BlackboardSnapshot,
} from './bus.js';
import { TRAINED_CAINE_WEIGHTS, TRAINED_ABEL_WEIGHTS, TRAINED_ADAN_WEIGHTS } from './trained-weights.js';

export type { CoreId, TrinityMessage, BlackboardSnapshot };

/** Límites duros de Trinity: arbitraje y aprendizaje nunca los superan. */
export const TRINITY_LIMITS = {
  /** Muestras extra máximas por píxel, techo absoluto. */
  maxExtra: 14,
  /** Muestras base del preview (spp mínimo del plan). */
  previewSpp: 2,
  budgetScaleMin: 0.5, budgetScaleMax: 2,
  /** Sesgo aprendido por tile, en unidades de prioridad. */
  tileBiasMax: 0.3,
  /** Ajuste fino del sesgo de salida de Adán y su paso por observación. */
  adanBiasOffsetMax: 0.15, adanBiasStep: 0.01,
  /** Fracción del presupuesto reservada al refuerzo de Adán. */
  adanReserve: 0.15,
  /** Pesos de la mezcla de Caine: red propia, demanda Abel, residual Adán. */
  caineMix: { net: 0.55, demand: 0.25, residual: 0.2 },
  /** Histéresis de prioridades: señal nueva frente a prioridad anterior. */
  hysteresisNew: 0.6,
  /** Gobernador de calidad: rangos duros de cada mando. */
  resolutionScaleMin: 0.5, resolutionScaleMax: 1,
  foliageDensityMin: 0.35, foliageDensityMax: 1,
  /** Sesgo LOD: positivo = simplifica antes (más agresivo), negativo = detalle. */
  lodBiasMin: -1, lodBiasMax: 1,
  sppScaleMin: 0.6, sppScaleMax: 1.3,
  /** budgetScale * sppScale acotado: factor efectivo aplicado en plan(). */
  effectiveBudgetScaleMin: 0.3, effectiveBudgetScaleMax: 2.6,
  targetFpsMin: 15, targetFpsMax: 240, targetFpsDefault: 60,
} as const;

/**
 * Clave de persistencia del aprendizaje (v2). Al cargar, si no hay v2 se
 * lee la clave v1 antigua y se migra; al persistir se escribe v2 y se
 * borra la v1 para que un estado viejo no resucite. resetLearning borra
 * ambas.
 */
export const TRINITY_LEARNING_STORAGE_KEY = 'priomgl-trinity-learning-v2';
export const TRINITY_LEARNING_STORAGE_KEY_V1 = 'priomgl-trinity-learning-v1';

export interface TrinityArbitration {
  /** Presupuesto total de Caine en muestras extra (techo del ciclo). */
  totalBudget: number;
  /** Techo en muestras extra de cada tile, orden fila-mayor. */
  tileBudgets: number[];
  /** Muestras repartidas por la demanda de Abel (fase 2). */
  abelAllocated: number;
  /** Muestras de refuerzo de Adán (fase 3, solo con remanente). */
  reinforced: number;
  /** Remanente devuelto a Abel como relleno dentro del techo. */
  refill: number;
  /** Suma final de extraSamples; siempre <= totalBudget. */
  allocated: number;
  /** Presupuesto no gastado (demanda baja o techos por píxel). */
  remanente: number;
}
export interface TrinityPlan {
  width: number; height: number;
  /** Muestras extra por píxel (0..14) para el pase estocástico. */
  extraSamples: Uint8Array;
  /** Ruido predicho combinado Abel+Adán (0..1). */
  predictedNoise: Float32Array;
  tiles: TileBudget[]; tilesX: number; tilesY: number;
  meanNoise: number; averageSpp: number;
  ms: { caine: number; abel: number; adan: number };
  /** Ciclo de Trinity que produjo el plan (1, 2, 3, ...). */
  cycle: number;
  /** Presupuesto total de Caine y suma final asignada (ver arbitraje). */
  totalBudget: number; allocatedSamples: number;
  reinforcedSamples: number; remanente: number;
  arbitration: TrinityArbitration;
  messagesPerCycle: number;
  /** Factor spp del gobernador aplicado a este plan (0.6..1.3). */
  sppScale: number;
  /** budgetScale * sppScale acotado (0.3..2.6): factor real del plan. */
  effectiveBudgetScale: number;
}
export interface TrinityOptions {
  budgetTotal?: number; tilesX?: number; tilesY?: number;
  caineWeights?: number[]; abelWeights?: number[]; adanWeights?: number[];
  enabled?: { caine?: boolean; abel?: boolean; adan?: boolean };
  /** Aprendizaje en línea activo (por defecto sí). */
  learning?: boolean;
  /** Persistir/restaurar aprendizaje en localStorage si existe (def. sí). */
  persistLearning?: boolean;
  /** Estado de aprendizaje previo (de exportLearning, v1 o v2) a importar. */
  learningState?: TrinityLearningState | TrinityLearningStateV1;
  /** Reserva para Adán como fracción del presupuesto (0..0.5, def. 0.15). */
  adanReserve?: number;
}
/** Estado de aprendizaje serializable v1 (legado, solo importación). */
export interface TrinityLearningStateV1 {
  version: 1;
  budgetScale: number;
  tileBias: number[];
  adanBiasOffset: number;
  observations: number;
  errorEma: number;
}
/**
 * Modelo de coste aprendido del gobernador: frameMs ≈ baseMs *
 * resolutionScale^eRes * foliageDensity^eFol * sppScale^eSpp *
 * exp(-eLod * lodBias). Las elasticidades se aprenden en línea por LMS
 * sobre log(frameMs); baseMs absorbe la carga de la escena a calidad 1.
 */
export interface TrinityCostModel {
  baseMs: number;
  elasticityResolution: number;
  elasticityFoliage: number;
  elasticitySpp: number;
  elasticityLod: number;
  /** Muestras de frameMs usadas para aprender el modelo. */
  samples: number;
  /** Última predicción de frameMs antes de actualizar el modelo. */
  predictedMs: number;
  /** Último error logarítmico ln(real/predicho). */
  lastPredictionError: number;
}
/** Estado serializable del gobernador de calidad. */
export interface TrinityGovernorState {
  resolutionScale: number;
  foliageDensity: number;
  lodBias: number;
  sppScale: number;
  frameMsEma: number;
  targetFps: number;
  overloaded: boolean;
  frames: number;
  adjustments: number;
  costModel: TrinityCostModel;
}
/** Estado de aprendizaje serializable v2 (exportLearning actual). */
export interface TrinityLearningState {
  version: 2;
  budgetScale: number;
  tileBias: number[];
  adanBiasOffset: number;
  observations: number;
  errorEma: number;
  /** EMA del error temporal preview vs actual. */
  temporalEma: number;
  governor: TrinityGovernorState;
}
/** Decisión del gobernador de calidad para el siguiente frame. */
export interface TrinityQualityDecision {
  resolutionScale: number;
  foliageDensity: number;
  /** Positivo = LOD más agresivo (simplifica antes). */
  lodBias: number;
  sppScale: number;
  frameMsEma: number;
  targetMs: number;
  targetFps: number;
  /** true si la EMA supera el presupuesto (con histéresis). */
  overloaded: boolean;
  /** true si esta llamada aplicó un ajuste de calidad. */
  adjusted: boolean;
}
export interface TrinityObservation {
  ok: boolean;
  errorBefore: number; errorAfter: number;
  budgetScale: number; adanBiasOffset: number;
  /** true si el ajuste fino del sesgo de Adán se conservó por mejorar. */
  biasAccepted: boolean;
  /** Error temporal real: MSE preview vs actual (= errorBefore). */
  temporalError: number;
  /** EMA del error temporal entre observaciones. */
  temporalEma: number;
  /** Residuo tras el denoise de Adán (= errorAfter). */
  residualError: number;
  /** EMA del residuo tras denoise. */
  residualEma: number;
  /** Movimiento estimado 0..1 que explica parte del error temporal. */
  motionEstimate: number;
  /** Error efectivo tras normalizar por movimiento (el que aprende). */
  effectiveError: number;
}
/** Un núcleo de Trinity: tarea específica y dominio de escritura único. */
export interface TrinityCore<TCore> {
  id: CoreId; name: string; role: string; domain: string;
  core: TCore; enabled: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Reparte `amount` muestras extra entre `indices`, ponderado por `weights`,
 * sin superar `cap` por píxel (contando lo ya asignado en `extra`).
 * Determinista: mayor resto fraccionario, desempate por peso e índice.
 * Devuelve cuántas muestras se asignaron de verdad.
 */
function distribute(extra: Uint8Array, indices: number[], weights: ArrayLike<number>,
                    amount: number, cap: number): number {
  if (amount <= 0 || !indices.length) return 0;
  let weightSum = 0;
  for (const i of indices) weightSum += Math.max(0, weights[i]);
  if (weightSum <= 1e-12) return 0; // sin demanda no se gasta presupuesto
  let added = 0;
  const frac = new Float64Array(indices.length);
  for (let k = 0; k < indices.length; k++) {
    const i = indices[k];
    const ideal = amount * Math.max(0, weights[i]) / weightSum;
    const give = Math.min(cap - extra[i], Math.floor(ideal));
    if (give > 0) { extra[i] += give; added += give; }
    frac[k] = ideal - Math.floor(ideal);
  }
  let remaining = amount - added;
  if (remaining <= 0) return added;
  const order = indices.map((_, k) => k).sort((a, b) =>
    frac[b] - frac[a] || weights[indices[b]] - weights[indices[a]] || indices[a] - indices[b]);
  while (remaining > 0) {
    let progressed = false;
    for (const k of order) {
      if (remaining <= 0) break;
      const i = indices[k];
      if (extra[i] < cap) { extra[i]++; added++; remaining--; progressed = true; }
    }
    if (!progressed) break; // todos en el techo: el resto es remanente
  }
  return added;
}

/** Gobernador por defecto: calidad plena y elasticidades previas físicas. */
function defaultGovernor(): TrinityGovernorState {
  return {
    resolutionScale: 1, foliageDensity: 1, lodBias: 0, sppScale: 1,
    frameMsEma: 0, targetFps: TRINITY_LIMITS.targetFpsDefault,
    overloaded: false, frames: 0, adjustments: 0,
    costModel: {
      // Priors: el coste de píxel crece ~res^1.6 (no todo el frame es
      // píxel), el follaje y el spp son fracciones del frame y el LOD
      // ahorra vértices. El aprendizaje los corrige con frames reales.
      baseMs: 1000 / TRINITY_LIMITS.targetFpsDefault,
      elasticityResolution: 1.6, elasticityFoliage: 0.35,
      elasticitySpp: 0.25, elasticityLod: 0.15,
      samples: 0, predictedMs: 0, lastPredictionError: 0,
    },
  };
}

export class Trinity {
  // Núcleos: acceso directo por compatibilidad (.caine/.abel/.adan) y como
  // órganos tipados de la entidad (.cores), con rol y dominio declarados.
  caine: Caine; abel: Abel; adan: Adan;
  cores: {
    caine: TrinityCore<Caine>; abel: TrinityCore<Abel>; adan: TrinityCore<Adan>;
  };
  /** Pizarra tipada: único canal de comunicación entre núcleos. */
  bus = new TrinityBlackboard();
  enabled = { caine: true, abel: true, adan: true };
  tilesX: number; tilesY: number;
  budgetScale = 1; // aprendizaje en línea seguro: ajuste por error observado
  learningEnabled: boolean;
  lastPlan: TrinityPlan | null = null;
  frames = 0;
  cycle = 0;

  private persistLearning: boolean;
  private adanReserve: number;
  private prevPriorities: number[] | null = null;
  private tileBias: number[];
  private adanBaseBias: number;
  private adanBiasOffset = 0;
  private observations = 0;
  private errorEma = 0;
  private errorBefore = 0;
  private errorAfter = 0;
  private temporalError = 0;
  private temporalEma = 0;
  private residualEma = 0;
  private motionEstimate = 0;
  private effectiveError = 0;
  private temporalSamples = 0;
  private biasAcceptedLast = false;
  // Gobernador de calidad (dominio de la entidad) y su anti-oscilación:
  // cooldown entre ajustes y dirección del último ajuste aplicado.
  private governor: TrinityGovernorState = defaultGovernor();
  private governorCooldown = 0;
  private governorLastDirection = 0; // -1 baja calidad, +1 la sube
  private governorFramesSinceAdjustment = Number.POSITIVE_INFINITY;
  /** Ajuste pendiente de medir: respuesta real vs predicción del modelo. */
  private governorPending: {
    deltaFeatures: number[]; predictedLogDelta: number;
    msBefore: number; driftPerFrame: number; wait: number;
  } | null = null;
  /** Historial corto de frameMs crudo para medir respuestas a ajustes. */
  private governorFrameHistory: number[] = [];
  private lastPreview: { lum: Float32Array; w: number; h: number } | null = null;
  private messagesLastCycle = 0;
  private lastDemandMean = 0;
  private lastResidualError = 0;
  private lastCoverage = 0;
  private lastReinforced = 0;

  constructor(world: CaineWorld, opts: TrinityOptions = {}) {
    this.caine = new Caine(world, opts.budgetTotal ?? 5, opts.caineWeights ?? TRAINED_CAINE_WEIGHTS);
    this.abel = new Abel({}, opts.abelWeights ?? TRAINED_ABEL_WEIGHTS);
    this.adan = new Adan(opts.adanWeights ?? TRAINED_ADAN_WEIGHTS);
    this.tilesX = Math.max(1, Math.floor(opts.tilesX ?? 8));
    this.tilesY = Math.max(1, Math.floor(opts.tilesY ?? 6));
    Object.assign(this.enabled, opts.enabled || {});
    this.learningEnabled = opts.learning ?? true;
    this.persistLearning = opts.persistLearning ?? true;
    this.adanReserve = clamp(opts.adanReserve ?? TRINITY_LIMITS.adanReserve, 0, 0.5);
    this.tileBias = new Array(this.tilesX * this.tilesY).fill(0);
    this.adanBaseBias = this.adan.net.biases[this.adan.net.biases.length - 1][0];
    const self = this;
    this.cores = {
      caine: {
        id: 'caine', name: 'Caine', role: 'mundo, tiles, presupuesto y LOD',
        domain: 'presupuesto y LOD por tile', core: this.caine,
        get enabled() { return self.enabled.caine; },
      },
      abel: {
        id: 'abel', name: 'Abel', role: 'ruido y demanda por píxel (WASM)',
        domain: 'demanda y ruido por píxel', core: this.abel,
        get enabled() { return self.enabled.abel; },
      },
      adan: {
        id: 'adan', name: 'Adán', role: 'refuerzo de muestras y denoise',
        domain: 'refuerzo y error residual', core: this.adan,
        get enabled() { return self.enabled.adan; },
      },
    };
    if (opts.learningState) this.importLearning(opts.learningState);
    else this.loadPersistedLearning();
  }

  /** Activa o apaga un núcleo; Trinity compensa su dominio (degradado). */
  setEnabled(core: CoreId, on: boolean): void { this.enabled[core] = on; }

  /** Foto de la pizarra: último mensaje de cada tipo y contadores. */
  messages(): BlackboardSnapshot { return this.bus.snapshot(); }

  /**
   * Factor spp realmente aplicado en plan(): lo aprendido por error
   * (budgetScale 0.5..2) combinado con el gobernador de frame
   * (sppScale 0.6..1.3), acotado a 0.3..2.6. Decisión de diseño: se
   * aplica dentro de plan() y no solo se expone, porque así el motor no
   * puede olvidar aplicarlo ni aplicarlo dos veces; es seguro porque el
   * techo por tile y por píxel del arbitraje se calcula ya con este
   * factor y el reparto nunca supera ese techo (allocated <= totalBudget
   * y cada píxel <= min(maxExtra del tile, 14) se mantienen).
   */
  get effectiveBudgetScale(): number {
    return clamp(this.budgetScale * this.governor.sppScale,
      TRINITY_LIMITS.effectiveBudgetScaleMin,
      TRINITY_LIMITS.effectiveBudgetScaleMax);
  }

  /** Decisión de calidad vigente sin alimentar un frame nuevo. */
  currentQuality(): TrinityQualityDecision {
    const g = this.governor;
    return {
      resolutionScale: g.resolutionScale, foliageDensity: g.foliageDensity,
      lodBias: g.lodBias, sppScale: g.sppScale, frameMsEma: g.frameMsEma,
      targetMs: 1000 / g.targetFps, targetFps: g.targetFps,
      overloaded: g.overloaded, adjusted: false,
    };
  }

  /**
   * Gobernador de calidad dinámico: recibe el frameMs del frame ya
   * renderizado con la decisión anterior y devuelve la calidad del
   * siguiente. Histéresis (baja calidad si la EMA supera el presupuesto
   * un 3%, la recupera solo con un 15% de margen; umbrales más duros si
   * el ajuste revertiría la dirección reciente), cooldown de 10 frames
   * entre ajustes (5 en sobrecarga severa) y pasos acotados por mando.
   *
   * Con aprendizaje activo, el tamaño del ajuste sale del modelo de
   * coste aprendido: se reparte la reducción logarítmica de frameMs
   * necesaria entre mandos según su elasticidad aprendida y su coste
   * visual (follaje/LOD antes que resolución). Sin aprendizaje es un
   * gobernador reactivo simple de pasos fijos. El gobernador es dominio
   * de Trinity: no escribe en dominios de núcleos; publica
   * 'trinity.governor' solo cuando aplica un ajuste.
   */
  governQuality(frameMs: number,
                opts?: { targetFps?: number }): TrinityQualityDecision {
    const g = this.governor;
    if (opts?.targetFps !== undefined && Number.isFinite(opts.targetFps)) {
      g.targetFps = clamp(opts.targetFps,
        TRINITY_LIMITS.targetFpsMin, TRINITY_LIMITS.targetFpsMax);
    }
    const targetMs = 1000 / g.targetFps;
    if (!Number.isFinite(frameMs) || frameMs <= 0) return this.currentQuality();
    g.frames++;
    this.governorFramesSinceAdjustment++;
    if (this.governorCooldown > 0) this.governorCooldown--;
    // EMA de frameMs, más rápida ante picos para reaccionar a tiempo.
    const alpha = g.frames === 1 ? 1
      : frameMs > g.frameMsEma * 1.4 ? 0.35 : 0.18;
    g.frameMsEma = g.frames === 1
      ? frameMs : (1 - alpha) * g.frameMsEma + alpha * frameMs;
    this.governorFrameHistory.push(frameMs);
    if (this.governorFrameHistory.length > 20) this.governorFrameHistory.shift();
    // Sobrecarga con histéresis: entra al 103% del presupuesto, sale al 97%.
    if (g.frameMsEma > targetMs * 1.03) g.overloaded = true;
    else if (g.frameMsEma < targetMs * 0.97) g.overloaded = false;
    if (this.learningEnabled) {
      this.learnCostModel(frameMs);
      this.learnFromAdjustmentResponse();
    }

    const reversing = this.governorFramesSinceAdjustment < 36;
    const overThreshold = targetMs *
      (reversing && this.governorLastDirection === 1 ? 1.1 : 1.03);
    const underThreshold = targetMs *
      (reversing && this.governorLastDirection === -1 ? 0.75 : 0.85);
    const severe = g.frameMsEma > targetMs * 1.6;
    let direction = 0;
    if (g.frameMsEma > overThreshold) direction = -1;
    else if (g.frameMsEma < underThreshold && this.qualityBelowMax()) direction = 1;
    const cooldownBlocks = this.governorCooldown > 0 &&
      !(severe && this.governorCooldown <= 4) &&
      !(g.frameMsEma > targetMs * 2.2);
    if (direction === 0 || cooldownBlocks) {
      if (this.learningEnabled && g.frames % 60 === 0) this.persistLearningState();
      return this.currentQuality();
    }

    const deltas = this.qualityDeltas(direction, targetMs, severe);
    const before = { ...g };
    g.resolutionScale = clamp(g.resolutionScale + deltas.resolutionScale,
      TRINITY_LIMITS.resolutionScaleMin, TRINITY_LIMITS.resolutionScaleMax);
    g.foliageDensity = clamp(g.foliageDensity + deltas.foliageDensity,
      TRINITY_LIMITS.foliageDensityMin, TRINITY_LIMITS.foliageDensityMax);
    g.lodBias = clamp(g.lodBias + deltas.lodBias,
      TRINITY_LIMITS.lodBiasMin, TRINITY_LIMITS.lodBiasMax);
    g.sppScale = clamp(g.sppScale + deltas.sppScale,
      TRINITY_LIMITS.sppScaleMin, TRINITY_LIMITS.sppScaleMax);
    const changed = Math.abs(g.resolutionScale - before.resolutionScale) +
      Math.abs(g.foliageDensity - before.foliageDensity) +
      Math.abs(g.lodBias - before.lodBias) +
      Math.abs(g.sppScale - before.sppScale);
    if (changed < 1e-4) return this.currentQuality();
    if (this.learningEnabled) {
      // Se registra el ajuste para aprender de su respuesta real: cuánto
      // baja (o sube) la EMA de frameMs frente a lo que el modelo predijo.
      const m = g.costModel;
      const deltaFeatures = [
        Math.log(g.resolutionScale / before.resolutionScale),
        Math.log(g.foliageDensity / before.foliageDensity),
        Math.log(g.sppScale / before.sppScale),
        -(g.lodBias - before.lodBias),
      ];
      const elasticities = [m.elasticityResolution, m.elasticityFoliage,
        m.elasticitySpp, m.elasticityLod];
      // Respuesta medida con frameMs crudo (media de 3 frames), no con
      // la EMA: la EMA arrastra el nivel anterior al ajuste y sesga la
      // atribución. Deriva de carga estimada por la tendencia previa
      // del frameMs crudo: si la carga venía subiendo, parte del cambio
      // posterior no es del ajuste y se resta antes de atribuirlo.
      const hist = this.governorFrameHistory;
      const meanTail = (end: number) => {
        const slice = hist.slice(Math.max(0, end - 3), end);
        return slice.reduce((a, b) => a + b, 0) / Math.max(1, slice.length);
      };
      const msBefore = meanTail(hist.length);
      const msAgo = hist.length > 13 ? meanTail(hist.length - 10) : 0;
      const driftPerFrame = msAgo > 0
        ? clamp(Math.log(msBefore / msAgo) / 10, -0.03, 0.03) : 0;
      this.governorPending = {
        deltaFeatures,
        predictedLogDelta: elasticities.reduce(
          (a, e, i) => a + e * deltaFeatures[i], 0),
        msBefore, driftPerFrame, wait: 0,
      };
    }
    g.adjustments++;
    this.governorLastDirection = direction;
    this.governorFramesSinceAdjustment = 0;
    this.governorCooldown = severe ? 5 : 10;
    this.bus.publish({
      type: 'trinity.governor', from: 'trinity', cycle: this.cycle,
      resolutionScale: g.resolutionScale, foliageDensity: g.foliageDensity,
      lodBias: g.lodBias, sppScale: g.sppScale,
      frameMsEma: g.frameMsEma, targetMs, targetFps: g.targetFps,
      overloaded: g.overloaded, adjusted: true,
    });
    this.persistLearningState();
    return { ...this.currentQuality(), adjusted: true };
  }

  private qualityBelowMax(): boolean {
    const g = this.governor;
    return g.resolutionScale < TRINITY_LIMITS.resolutionScaleMax - 1e-6 ||
      g.foliageDensity < TRINITY_LIMITS.foliageDensityMax - 1e-6 ||
      g.lodBias > TRINITY_LIMITS.lodBiasMin + 1e-6 ||
      g.sppScale < TRINITY_LIMITS.sppScaleMax - 1e-6;
  }

  /**
   * Aprende la carga base del modelo de coste con el frame recién
   * medido, renderizado con los mandos vigentes: predicción log-log
   * con rasgos [ln res, ln follaje, ln spp, -lodBias] y baseMs
   * absorbiendo la deriva de carga de la escena. Las elasticidades NO
   * se aprenden frame a frame: la calidad baja justo cuando la carga
   * sube, así que esa atribución se confunde; se aprenden de la
   * respuesta a cada ajuste (learnFromAdjustmentResponse).
   */
  private learnCostModel(frameMs: number): void {
    const g = this.governor, m = g.costModel;
    const features = [
      Math.log(g.resolutionScale), Math.log(g.foliageDensity),
      Math.log(g.sppScale), -g.lodBias,
    ];
    const elasticities = [
      m.elasticityResolution, m.elasticityFoliage,
      m.elasticitySpp, m.elasticityLod,
    ];
    const logPred = Math.log(Math.max(0.1, m.baseMs)) +
      elasticities.reduce((a, e, i) => a + e * features[i], 0);
    m.predictedMs = Math.exp(logPred);
    const err = clamp(Math.log(frameMs) - logPred, -1.5, 1.5);
    m.lastPredictionError = err;
    m.samples++;
    m.baseMs = clamp(Math.exp(Math.log(Math.max(0.1, m.baseMs)) + 0.1 * err),
      0.5, 500);
  }

  /**
   * Aprende las elasticidades de la respuesta real a un ajuste: 10
   * frames después, compara el cambio logarítmico observado del
   * frameMs crudo (media de 3 frames antes/después) con el predicho
   * por el modelo y corrige cada elasticidad por LMS según cuánto se
   * movió su mando. Si bajar escala/densidad ahorró menos de lo
   * predicho, las elasticidades bajan y el siguiente ajuste se
   * dimensiona mayor (y viceversa). Cambio por ajuste acotado y
   * elasticidades en rangos físicos con suelo > 0 (ningún mando queda
   * inutilizado por una mala atribución); la deriva de carga estimada
   * por la tendencia previa se resta de lo observado antes de atribuir.
   */
  private learnFromAdjustmentResponse(): void {
    const pending = this.governorPending;
    if (!pending) return;
    pending.wait++;
    if (pending.wait < 10) return;
    this.governorPending = null;
    const m = this.governor.costModel;
    const hist = this.governorFrameHistory;
    const tail = hist.slice(-3);
    const msAfter = tail.reduce((a, b) => a + b, 0) / Math.max(1, tail.length);
    if (pending.msBefore <= 0 || msAfter <= 0) return;
    if (Math.abs(pending.predictedLogDelta) < 0.01) return;
    const observed = Math.log(msAfter / pending.msBefore) -
      pending.driftPerFrame * pending.wait;
    const err = clamp(observed - pending.predictedLogDelta, -0.3, 0.3);
    const denom = pending.deltaFeatures.reduce((a, d) => a + d * d, 0) + 0.005;
    const ranges: [number, number][] = [[0.4, 3], [0.05, 1.5], [0.03, 1], [0.03, 0.8]];
    const elasticities = [
      m.elasticityResolution, m.elasticityFoliage,
      m.elasticitySpp, m.elasticityLod,
    ];
    const updated = elasticities.map((e, i) => clamp(
      e + clamp(0.2 * err * pending.deltaFeatures[i] / denom, -0.04, 0.04),
      ranges[i][0], ranges[i][1]));
    [m.elasticityResolution, m.elasticityFoliage,
     m.elasticitySpp, m.elasticityLod] = updated;
  }

  /**
   * Deltas de calidad para un ajuste. Con aprendizaje: reparte la
   * variación logarítmica de frameMs necesaria (apuntar al 97% del
   * presupuesto al bajar, al 94% al recuperar, con ganancia <1 para no
   * pasarse) entre mandos según capacidad aprendida / coste visual.
   * Sin aprendizaje: pasos fijos reactivos. Siempre pasos acotados
   * (recuperar mueve la mitad que bajar; sobrecarga severa, 1.5x).
   */
  private qualityDeltas(direction: number, targetMs: number, severe: boolean) {
    const g = this.governor;
    // signDown: sentido del mando al bajar calidad; scale convierte el
    // delta del mando a delta logarítmico (dln res = dRes/res, etc.).
    const knobs = [
      { key: 'resolutionScale', signDown: -1, step: 0.08, visual: 1,
        elasticity: g.costModel.elasticityResolution, scale: g.resolutionScale,
        min: TRINITY_LIMITS.resolutionScaleMin, max: TRINITY_LIMITS.resolutionScaleMax,
        reactive: 0.05 },
      { key: 'foliageDensity', signDown: -1, step: 0.12, visual: 0.55,
        elasticity: g.costModel.elasticityFoliage, scale: g.foliageDensity,
        min: TRINITY_LIMITS.foliageDensityMin, max: TRINITY_LIMITS.foliageDensityMax,
        reactive: 0.08 },
      { key: 'lodBias', signDown: 1, step: 0.25, visual: 0.45,
        elasticity: g.costModel.elasticityLod, scale: 1,
        min: TRINITY_LIMITS.lodBiasMin, max: TRINITY_LIMITS.lodBiasMax,
        reactive: 0.15 },
      { key: 'sppScale', signDown: -1, step: 0.1, visual: 0.7,
        elasticity: g.costModel.elasticitySpp, scale: g.sppScale,
        min: TRINITY_LIMITS.sppScaleMin, max: TRINITY_LIMITS.sppScaleMax,
        reactive: 0.06 },
    ] as const;
    const stepFactor = (direction === 1 ? 0.55 : 1) * (severe ? 1.5 : 1);
    const deltas: Record<string, number> = {};
    if (!this.learningEnabled) {
      // direction -1 (bajar calidad) mueve cada mando en su signDown;
      // direction +1 (recuperar) lo mueve al contrario.
      for (const k of knobs)
        deltas[k.key] = -direction * k.signDown * k.reactive * stepFactor;
      return deltas as { resolutionScale: number; foliageDensity: number;
                         lodBias: number; sppScale: number };
    }
    const neededLog = direction === -1
      ? Math.log(g.frameMsEma / (targetMs * 0.97))
      : Math.log((targetMs * 0.94) / g.frameMsEma);
    const desiredLog = Math.max(0, neededLog) * (direction === -1 ? 0.9 : 0.55);
    const specs = knobs.map(k => {
      const sign = -direction * k.signDown;
      const value = g[k.key];
      const room = sign > 0 ? k.max - value : value - k.min;
      const maxMag = Math.min(k.step * stepFactor, Math.max(0, room));
      const capacityLog = k.elasticity >= 0.02
        ? k.elasticity * maxMag / k.scale : 0;
      return { ...k, sign, maxMag, capacityLog, weight: capacityLog / k.visual };
    });
    const weightSum = specs.reduce((a, s) => a + s.weight, 0);
    for (const s of specs) {
      if (weightSum <= 1e-12 || s.capacityLog <= 0) { deltas[s.key] = 0; continue; }
      const allocLog = Math.min(s.capacityLog, desiredLog * s.weight / weightSum);
      const mag = Math.min(s.maxMag, allocLog * s.scale / s.elasticity);
      deltas[s.key] = s.sign * mag;
    }
    return deltas as { resolutionScale: number; foliageDensity: number;
                       lodBias: number; sppScale: number };
  }

  plan(previewLum: ArrayLike<number>, w: number, h: number): TrinityPlan {
    const t0 = performance.now();
    const n = w * h, tileCount = this.tilesX * this.tilesY;
    this.cycle++;
    this.frames++;
    const cycle = this.cycle;
    this.bus.beginCycle(cycle);
    this.lastPreview = { lum: Float32Array.from(previewLum as ArrayLike<number>), w, h };

    // Índices de píxel por tile (orden fila-mayor, como Caine).
    const tilePixels: number[][] = Array.from({ length: tileCount }, () => []);
    const tileOf = new Int32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const tx = Math.min(this.tilesX - 1, Math.floor(x * this.tilesX / w));
      const ty = Math.min(this.tilesY - 1, Math.floor(y * this.tilesY / h));
      const t = ty * this.tilesX + tx, i = y * w + x;
      tileOf[i] = t;
      tilePixels[t].push(i);
    }

    // --- 1) Núcleo Caine: prioridad y presupuesto por tile (techo duro).
    // Retroalimentación del ciclo anterior leída de la pizarra: demanda de
    // Abel y residual de Adán reasignan prioridades con histéresis.
    let priorities: number[];
    let tiles: TileBudget[];
    if (this.enabled.caine) {
      const raw = this.caine.screenTilePriorities(previewLum, w, h, this.tilesX, this.tilesY);
      // La red de Caine declara prioridades pequeñas (0.01..0.03 típico) y
      // allocateBudget solo usa su proporción. Se normalizan por su media
      // (media -> 0.5) para que la mezcla con demanda/residual y el umbral
      // de Adán trabajen en la misma escala 0..1 sin cambiar el reparto.
      const rawMean = raw.reduce((a, b) => a + b, 0) / Math.max(1, raw.length);
      const normalized = raw.map(p => rawMean > 1e-9 ? clamp01(p / (2 * rawMean)) : 0.5);
      const prevDemand = this.bus.last('abel.demand');
      const prevResidual = this.bus.last('adan.residual');
      const mix = TRINITY_LIMITS.caineMix;
      priorities = normalized.map((p, t) => {
        let signal = mix.net * p, weight = mix.net;
        if (prevDemand && prevDemand.tileDemand.length === tileCount) {
          // Calibración: la demanda media de Abel vive en 0.15..0.40; sin
          // reescalar sería casi constante y no reasignaría nada.
          signal += mix.demand * clamp01((prevDemand.tileDemand[t] - 0.15) / 0.25);
          weight += mix.demand;
        }
        if (prevResidual && !prevResidual.degraded &&
            prevResidual.tileResidual.length === tileCount) {
          signal += mix.residual * clamp01(prevResidual.tileResidual[t]);
          weight += mix.residual;
        }
        signal /= weight;
        const prev = this.prevPriorities?.[t];
        const damped = prev === undefined
          ? signal
          : TRINITY_LIMITS.hysteresisNew * signal +
            (1 - TRINITY_LIMITS.hysteresisNew) * prev;
        return clamp(damped + this.tileBias[t], 0.01, 1);
      });
      tiles = this.caine.allocateBudget(priorities, this.tilesX, this.tilesY);
    } else {
      // Compensación sin Caine: presupuesto uniforme, sin LOD ni prioridad;
      // Abel y Adán siguen diferenciando por píxel dentro del techo.
      priorities = new Array(tileCount).fill(0.5);
      tiles = this.caine.allocateBudget(priorities, this.tilesX, this.tilesY)
        .map(t => ({ ...t, priority: 0.5, maxExtra: TRINITY_LIMITS.maxExtra, lod: 0 }));
    }
    this.prevPriorities = [...priorities];
    // Factor spp del plan: budgetScale aprendido por error combinado con
    // sppScale del gobernador (ver effectiveBudgetScale). El techo se
    // calcula ya con el factor combinado, así que el arbitraje sigue
    // garantizando allocated <= totalBudget y píxel <= min(maxExtra, 14).
    const effScale = this.effectiveBudgetScale;
    // Techo por tile en muestras extra: targetSpp escalado por el factor
    // efectivo, menos las muestras base del preview, acotado por tile.
    const tileBudgets = tiles.map((t, ti) => {
      const perPixel = clamp(
        t.targetSpp * effScale - TRINITY_LIMITS.previewSpp,
        0, Math.min(t.maxExtra, TRINITY_LIMITS.maxExtra));
      return Math.floor(perPixel * tilePixels[ti].length);
    });
    const totalBudget = tileBudgets.reduce((a, b) => a + b, 0);
    const meanTarget = tiles.reduce((a, t) => a + t.targetSpp, 0) / tiles.length;
    this.bus.publish({
      type: 'caine.budget', from: 'caine', cycle, tiles,
      totalBudget, meanTargetSpp: meanTarget, budgetScale: this.budgetScale,
      sppScale: this.governor.sppScale, effectiveBudgetScale: effScale,
      degraded: !this.enabled.caine,
      source: this.enabled.caine ? 'caine' : 'uniforme',
    });
    const t1 = performance.now();

    // --- 2) Núcleo Abel: demanda por píxel repartida dentro del techo.
    // Adán predice su ruido aquí porque es la demanda de reserva si Abel
    // está apagado; su refuerzo y residual se publican en la fase 3.
    const adanNoise = this.enabled.adan
      ? this.adan.predictNoise(previewLum, w, h)
      : new Float32Array(n);
    let demandNoise: Float32Array;
    let demandSource: 'abel' | 'adan' | 'uniforme';
    if (this.enabled.abel) {
      const report = this.abel.analyze(previewLum, w, h, {
        previewSpp: TRINITY_LIMITS.previewSpp,
        targetAverageSpp: clamp(meanTarget * effScale, 2, 16),
        maxExtra: TRINITY_LIMITS.maxExtra,
      });
      demandNoise = report.predictedNoise;
      demandSource = 'abel';
    } else if (this.enabled.adan) {
      // Compensación: demanda = ruido de Adán. Su red entrenada es dispersa
      // (casi todo 0 con picos de contraste), así que se le suma el suelo
      // de ruido base que Abel declara en escenas limpias (~0.18) para que
      // el reparto no colapse a cero; los picos de Adán diferencian.
      demandNoise = Float32Array.from(adanNoise, v => clamp01(0.18 + v));
      demandSource = 'adan';
    } else {
      demandNoise = new Float32Array(n).fill(0.5); // reparto uniforme
      demandSource = 'uniforme';
    }
    const tileDemand = new Array<number>(tileCount).fill(0);
    let demandSum = 0, totalDemand = 0;
    for (let i = 0; i < n; i++) {
      tileDemand[tileOf[i]] += demandNoise[i];
      demandSum += demandNoise[i];
      totalDemand += demandNoise[i] * Math.min(tiles[tileOf[i]].maxExtra, TRINITY_LIMITS.maxExtra);
    }
    for (let t = 0; t < tileCount; t++)
      tileDemand[t] = tilePixels[t].length ? tileDemand[t] / tilePixels[t].length : 0;
    this.lastDemandMean = n ? demandSum / n : 0;
    this.bus.publish({
      type: 'abel.demand', from: 'abel', cycle,
      meanNoise: this.lastDemandMean, tileDemand,
      // Demanda efectiva: el factor combinado (aprendido x gobernador)
      // también escala cuánto caso se hace a Abel; si no, subir el
      // presupuesto no gastaría más cuando la demanda es el límite y el
      // aprendizaje sería inútil. Con sppScale bajo, la demanda efectiva
      // baja en la misma proporción que el techo.
      totalDemand: Math.round(totalDemand * effScale),
      degraded: !this.enabled.abel, source: demandSource,
    });

    const extra = new Uint8Array(n);
    const reserve = this.enabled.adan ? this.adanReserve : 0;
    let abelAllocated = 0;
    const tileDemandSamples = new Array<number>(tileCount).fill(0);
    for (let t = 0; t < tileCount; t++) {
      const cap = Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra);
      let demandSamples = 0;
      for (const i of tilePixels[t]) demandSamples += demandNoise[i] * cap;
      tileDemandSamples[t] = demandSamples * effScale;
      // Abel no gasta más que su demanda ni más que el techo menos la
      // reserva de Adán: el arbitraje es techo > demanda > refuerzo.
      const amount = Math.min(
        Math.floor(tileBudgets[t] * (1 - reserve)),
        Math.ceil(demandSamples));
      abelAllocated += distribute(extra, tilePixels[t], demandNoise, amount, cap);
    }
    const t2 = performance.now();

    // --- 3) Núcleo Adán: refuerzo solo con remanente y residual por tile.
    // Umbral modulado por la prioridad de Caine: en tiles prioritarios
    // basta menos ruido de Adán para reforzar, y además la demanda de Abel
    // del píxel debe ser apreciable. Orden determinista por puntuación.
    let allocated = abelAllocated;
    let reinforced = 0, candidates = 0;
    // Suma por tile: el refuerzo también respeta el techo de su tile, no
    // solo el presupuesto global (garantía por tile del arbitraje).
    const tileSums = new Array<number>(tileCount).fill(0);
    for (let i = 0; i < n; i++) tileSums[tileOf[i]] += extra[i];
    if (this.enabled.adan) {
      const scored: { i: number; score: number }[] = [];
      for (let i = 0; i < n; i++) {
        const t = tileOf[i];
        // Umbral calibrado con la escala real de Adán entrenado (picos
        // dispersos, p99 ~0.3 en ruido fuerte): 0.30 en tiles sin
        // prioridad, 0.12 en los más prioritarios de Caine.
        const threshold = 0.3 - 0.18 * clamp01(tiles[t].priority);
        if (adanNoise[i] > threshold && demandNoise[i] >= 0.22 &&
            extra[i] < Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra)) {
          candidates++;
          scored.push({
            i,
            score: adanNoise[i] * (0.6 + 0.4 * demandNoise[i]) *
                   (0.7 + 0.6 * clamp01(tiles[t].priority)),
          });
        }
      }
      scored.sort((a, b) => b.score - a.score || a.i - b.i);
      let remanente = totalBudget - allocated;
      for (const c of scored) {
        if (remanente <= 0) break;
        const t = tileOf[c.i];
        if (tileSums[t] >= tileBudgets[t]) continue; // techo del tile
        extra[c.i]++;
        tileSums[t]++;
        reinforced++;
        allocated++;
        remanente--;
      }
    }
    // Relleno: el remanente que Adán no usó vuelve a Abel dentro del techo
    // de cada tile, sin superar la demanda declarada de ese tile.
    let refill = 0;
    for (let t = 0; t < tileCount; t++) {
      const cap = Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra);
      const amount = Math.min(
        tileBudgets[t] - tileSums[t],
        Math.max(0, Math.ceil(tileDemandSamples[t]) - tileSums[t]));
      refill += distribute(extra, tilePixels[t], demandNoise, amount, cap);
    }
    allocated += refill;

    const tileResidual = new Array<number>(tileCount).fill(0);
    if (this.enabled.adan) {
      // Residual por tile en RMS escalado: la salida de Adán es dispersa y
      // su media aplastaría los picos que Caine debe ver el ciclo siguiente.
      for (let i = 0; i < n; i++) {
        const t = tileOf[i];
        const cap = Math.max(1, Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra));
        const r = clamp01(adanNoise[i] * (1 - extra[i] / cap));
        tileResidual[t] += r * r;
      }
      for (let t = 0; t < tileCount; t++)
        tileResidual[t] = tilePixels[t].length
          ? clamp01(Math.sqrt(tileResidual[t] / tilePixels[t].length) * 3)
          : 0;
    }
    this.lastResidualError = n
      ? tileResidual.reduce((a, r, t) => a + r * tilePixels[t].length, 0) / n
      : 0;
    this.lastCoverage = !this.enabled.adan ? 0
      : candidates === 0 ? 1 : Math.min(1, reinforced / candidates);
    this.lastReinforced = reinforced;
    this.bus.publish({
      type: 'adan.residual', from: 'adan', cycle,
      residualError: this.lastResidualError, tileResidual,
      coverage: this.lastCoverage, reinforced,
      degraded: !this.enabled.adan,
      source: this.enabled.adan ? 'adan' : 'sin-adan',
    });

    const noise = new Float32Array(n);
    let noiseSum = 0;
    for (let i = 0; i < n; i++) {
      noise[i] = demandSource === 'uniforme'
        ? 0
        : Math.max(demandNoise[i], adanNoise[i]);
      noiseSum += noise[i];
    }
    const t3 = performance.now();
    this.messagesLastCycle = this.bus.messagesThisCycle;
    this.lastPlan = {
      width: w, height: h, extraSamples: extra, predictedNoise: noise,
      tiles, tilesX: this.tilesX, tilesY: this.tilesY,
      meanNoise: n ? noiseSum / n : 0,
      averageSpp: TRINITY_LIMITS.previewSpp + (n ? allocated / n : 0),
      ms: { caine: t1 - t0, abel: t2 - t1, adan: t3 - t2 },
      cycle, totalBudget, allocatedSamples: allocated,
      reinforcedSamples: reinforced, remanente: totalBudget - allocated,
      arbitration: {
        totalBudget, tileBudgets, abelAllocated, reinforced, refill,
        allocated, remanente: totalBudget - allocated,
      },
      messagesPerCycle: this.messagesLastCycle,
      sppScale: this.governor.sppScale, effectiveBudgetScale: effScale,
    };
    return this.lastPlan;
  }

  /**
   * Ajuste seguro de presupuesto según error observado (MSE preview vs
   * actual). Con motionEstimate > 0 el error se normaliza por movimiento
   * antes de aprender: el error explicado por movimiento interpola hacia
   * el objetivo, así un frame con mucho movimiento ni dispara ni hunde
   * budgetScale. observeFrame pasa su movimiento estimado por aquí.
   */
  observeError(mseObserved: number, motionEstimate = 0): number {
    if (!this.learningEnabled || !Number.isFinite(mseObserved)) return this.budgetScale;
    const target = 0.0006;
    const motion = clamp01(Number.isFinite(motionEstimate) ? motionEstimate : 0);
    const unexplained = (1 - motion) ** 3;
    const effective = Math.max(0, mseObserved) * unexplained +
      target * motion * motion;
    const ratio = clamp(Math.sqrt(effective / target), 0.7, 1.5);
    this.budgetScale = clamp(
      this.budgetScale * (0.9 + 0.1 * ratio),
      TRINITY_LIMITS.budgetScaleMin, TRINITY_LIMITS.budgetScaleMax);
    this.persistLearningState();
    return this.budgetScale;
  }

  /**
   * Observa el frame real y aprende de él: error temporal real de la
   * preview contra lo real (temporalError = errorBefore, con EMA),
   * residuo tras el denoise de Adán (residualError = errorAfter, con
   * EMA), sesgo por tile según dónde quedó error, presupuesto según el
   * residuo normalizado por movimiento estimado y ajuste fino del sesgo
   * de salida de Adán solo si reduce el error medido. Las mediciones
   * (errores, EMAs, movimiento) se actualizan siempre; los parámetros
   * aprendidos solo con aprendizaje activo. Sin preview previa de las
   * mismas dimensiones no aprende nada (ok: false).
   */
  observeFrame(actualLum: ArrayLike<number>, w: number, h: number): TrinityObservation {
    const base: TrinityObservation = {
      ok: false, errorBefore: this.errorBefore, errorAfter: this.errorAfter,
      budgetScale: this.budgetScale, adanBiasOffset: this.adanBiasOffset,
      biasAccepted: false,
      temporalError: this.temporalError, temporalEma: this.temporalEma,
      residualError: this.errorAfter, residualEma: this.residualEma,
      motionEstimate: this.motionEstimate, effectiveError: this.effectiveError,
    };
    const preview = this.lastPreview;
    if (!preview || preview.w !== w || preview.h !== h || actualLum.length < w * h)
      return base;
    const actual = Float32Array.from(actualLum as ArrayLike<number>).subarray(0, w * h);
    const denoised = this.enabled.adan
      ? this.adan.denoise(preview.lum, w, h)
      : preview.lum;
    this.errorBefore = mse(preview.lum, actual);
    this.errorAfter = mse(denoised, actual);
    this.temporalError = this.errorBefore;
    this.motionEstimate = this.estimateMotion(preview.lum, actual, w, h);
    // Error efectivo: la fracción explicada por movimiento interpola
    // hacia el objetivo de observeError con peso cúbico en la fracción
    // no explicada (con movimiento casi total, ni un residuo enorme
    // dispara el presupuesto); el resto es ruido/residuo real que sí
    // debe moverlo. Límites duros intactos.
    const motion = this.motionEstimate;
    this.effectiveError = this.errorAfter * (1 - motion) ** 3 +
      0.0006 * motion * motion;
    this.temporalSamples++;
    this.temporalEma = this.temporalSamples === 1
      ? this.temporalError : 0.9 * this.temporalEma + 0.1 * this.temporalError;
    this.residualEma = this.temporalSamples === 1
      ? this.errorAfter : 0.9 * this.residualEma + 0.1 * this.errorAfter;
    this.biasAcceptedLast = false;
    if (this.learningEnabled) {
      this.observations++;
      this.errorEma = this.observations === 1
        ? this.errorAfter
        : 0.9 * this.errorEma + 0.1 * this.errorAfter;
      this.observeError(this.errorAfter, motion);
      // Con mucho movimiento el residuo por tile es sobre todo escena
      // desplazada, no demanda: paso reducido y memoria más larga.
      this.learnTileBias(denoised, actual, w, h, 1 - 0.8 * motion);
      // El proxy de ruido de Adán (|preview-real|) se contamina con
      // movimiento: con motion alto no se toca su sesgo este frame.
      if (this.enabled.adan && motion < 0.7)
        this.biasAcceptedLast = this.tuneAdanBias(preview.lum, actual, w, h);
      this.bus.publish({
        type: 'trinity.learning', from: 'trinity', cycle: this.cycle,
        errorBefore: this.errorBefore, errorAfter: this.errorAfter,
        budgetScale: this.budgetScale, adanBiasOffset: this.adanBiasOffset,
        temporalError: this.temporalError, temporalEma: this.temporalEma,
        motionEstimate: motion, residualError: this.errorAfter,
      });
      this.persistLearningState();
    }
    return {
      ok: true, errorBefore: this.errorBefore, errorAfter: this.errorAfter,
      budgetScale: this.budgetScale, adanBiasOffset: this.adanBiasOffset,
      biasAccepted: this.biasAcceptedLast,
      temporalError: this.temporalError, temporalEma: this.temporalEma,
      residualError: this.errorAfter, residualEma: this.residualEma,
      motionEstimate: motion, effectiveError: this.effectiveError,
    };
  }

  /**
   * Movimiento estimado 0..1 a partir del error temporal preview-real.
   * El ruido estocástico es incoherente entre píxeles vecinos y el
   * denoise lo reduce; el movimiento produce error con signo coherente
   * en regiones (autocorrelación horizontal alta) que el denoise no
   * puede quitar (residuo ≈ error temporal). Se combina ambas señales,
   * escaladas por la magnitud del error para que un error diminuto no
   * cuente como movimiento.
   */
  private estimateMotion(preview: Float32Array, actual: Float32Array,
                         w: number, h: number): number {
    let sumSq = 0, sumCross = 0;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const d = preview[row + x] - actual[row + x];
        sumSq += d * d;
        if (x + 1 < w) sumCross += d * (preview[row + x + 1] - actual[row + x + 1]);
      }
    }
    if (sumSq <= 1e-12) return 0;
    const coherence = clamp01(sumCross / sumSq);
    const residualRatio = this.errorBefore > 1e-12
      ? clamp01((this.errorAfter / this.errorBefore - 0.35) / 0.65) : 0;
    const magnitude = clamp01(Math.sqrt(this.temporalError) / 0.08);
    return clamp01((0.65 * coherence + 0.35 * residualRatio) * magnitude);
  }

  /**
   * Sesgo por tile: sube donde el error residual supera la media.
   * stepScale (0..1) lo amortigua cuando hay movimiento: paso y
   * decaimiento se reducen en la misma proporción.
   */
  private learnTileBias(denoised: ArrayLike<number>, actual: ArrayLike<number>,
                        w: number, h: number, stepScale = 1): void {
    const tileCount = this.tilesX * this.tilesY;
    const sums = new Float64Array(tileCount), counts = new Float64Array(tileCount);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const tx = Math.min(this.tilesX - 1, Math.floor(x * this.tilesX / w));
      const ty = Math.min(this.tilesY - 1, Math.floor(y * this.tilesY / h));
      const t = ty * this.tilesX + tx, i = y * w + x;
      const e = denoised[i] - actual[i];
      sums[t] += e * e;
      counts[t]++;
    }
    const norms = Array.from({ length: tileCount }, (_, t) =>
      clamp01(Math.sqrt(counts[t] ? sums[t] / counts[t] : 0) / 0.08));
    const mean = norms.reduce((a, b) => a + b, 0) / tileCount;
    for (let t = 0; t < tileCount; t++) {
      // Paso pequeño con decaimiento: memoria de unos 20 ciclos, sin que
      // un error persistente sature el sesgo en pocos frames.
      this.tileBias[t] = clamp(
        this.tileBias[t] * (1 - 0.05 * stepScale) +
          0.02 * stepScale * (norms[t] - mean),
        -TRINITY_LIMITS.tileBiasMax, TRINITY_LIMITS.tileBiasMax);
    }
  }

  /**
   * Ajuste fino del sesgo de salida de Adán: prueba +-paso (dentro de
   * +-0.15) y conserva solo el que reduce el MSE entre el ruido predicho
   * y el ruido observado |preview - real| normalizado. Si ninguno mejora,
   * revierte al sesgo anterior.
   */
  private tuneAdanBias(preview: Float32Array, actual: Float32Array,
                       w: number, h: number): boolean {
    const proxy = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) proxy[i] = clamp01(Math.abs(preview[i] - actual[i]) / 0.25);
    const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
    const apply = (offset: number) => { biasLayer[0] = this.adanBaseBias + offset; };
    apply(this.adanBiasOffset);
    const currentError = mse(this.adan.predictNoise(preview, w, h), proxy);
    let bestOffset = this.adanBiasOffset, bestError = currentError;
    for (const delta of [TRINITY_LIMITS.adanBiasStep, -TRINITY_LIMITS.adanBiasStep]) {
      const trial = clamp(this.adanBiasOffset + delta,
        -TRINITY_LIMITS.adanBiasOffsetMax, TRINITY_LIMITS.adanBiasOffsetMax);
      if (trial === this.adanBiasOffset) continue;
      apply(trial);
      const err = mse(this.adan.predictNoise(preview, w, h), proxy);
      if (err < bestError - 1e-9) { bestError = err; bestOffset = trial; }
    }
    apply(bestOffset);
    const accepted = bestOffset !== this.adanBiasOffset;
    this.adanBiasOffset = bestOffset;
    return accepted;
  }

  /** Estado de aprendizaje serializable (versión 2, con gobernador). */
  exportLearning(): TrinityLearningState {
    const g = this.governor;
    return {
      version: 2,
      budgetScale: this.budgetScale,
      tileBias: [...this.tileBias],
      adanBiasOffset: this.adanBiasOffset,
      observations: this.observations,
      errorEma: this.errorEma,
      temporalEma: this.temporalEma,
      governor: {
        resolutionScale: g.resolutionScale, foliageDensity: g.foliageDensity,
        lodBias: g.lodBias, sppScale: g.sppScale,
        frameMsEma: g.frameMsEma, targetFps: g.targetFps,
        overloaded: g.overloaded, frames: g.frames, adjustments: g.adjustments,
        costModel: { ...g.costModel },
      },
    };
  }
  /**
   * Importa un estado previo v1 o v2, acotando cada valor a sus límites
   * duros. Un v1 migra: conserva presupuesto/sesgos y el gobernador
   * arranca por defecto (calidad plena, elasticidades previas).
   */
  importLearning(state: unknown): boolean {
    if (!state || typeof state !== 'object') return false;
    const s = state as Partial<TrinityLearningState> &
      Partial<TrinityLearningStateV1>;
    if (s.version !== 1 && s.version !== 2) return false;
    const num = (v: unknown): number | null =>
      typeof v === 'number' && Number.isFinite(v) ? v : null;
    const budgetScale = num(s.budgetScale);
    if (budgetScale !== null) {
      this.budgetScale = clamp(budgetScale,
        TRINITY_LIMITS.budgetScaleMin, TRINITY_LIMITS.budgetScaleMax);
    }
    if (Array.isArray(s.tileBias)) {
      this.tileBias = Array.from({ length: this.tilesX * this.tilesY }, (_, t) =>
        clamp(Number(s.tileBias?.[t]) || 0,
          -TRINITY_LIMITS.tileBiasMax, TRINITY_LIMITS.tileBiasMax));
    }
    const adanBiasOffset = num(s.adanBiasOffset);
    if (adanBiasOffset !== null) {
      this.adanBiasOffset = clamp(adanBiasOffset,
        -TRINITY_LIMITS.adanBiasOffsetMax, TRINITY_LIMITS.adanBiasOffsetMax);
      const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
      biasLayer[0] = this.adanBaseBias + this.adanBiasOffset;
    }
    const observations = num(s.observations);
    if (observations !== null)
      this.observations = Math.max(0, Math.floor(observations));
    const errorEma = num(s.errorEma);
    if (errorEma !== null) this.errorEma = Math.max(0, errorEma);
    if (s.version === 2) {
      const temporalEma = num((s as Partial<TrinityLearningState>).temporalEma);
      if (temporalEma !== null) {
        this.temporalEma = Math.max(0, temporalEma);
        if (this.temporalEma > 0) this.temporalSamples = Math.max(1, this.temporalSamples);
      }
      const gov = (s as Partial<TrinityLearningState>).governor;
      if (gov && typeof gov === 'object') this.importGovernor(gov, num);
    }
    return true;
  }
  /** Importa el gobernador acotando mandos, EMA y modelo de coste. */
  private importGovernor(gov: Partial<TrinityGovernorState>,
                         num: (v: unknown) => number | null): void {
    const g = this.governor;
    const res = num(gov.resolutionScale), fol = num(gov.foliageDensity);
    const lod = num(gov.lodBias), spp = num(gov.sppScale);
    const ema = num(gov.frameMsEma), fps = num(gov.targetFps);
    if (res !== null) g.resolutionScale = clamp(res,
      TRINITY_LIMITS.resolutionScaleMin, TRINITY_LIMITS.resolutionScaleMax);
    if (fol !== null) g.foliageDensity = clamp(fol,
      TRINITY_LIMITS.foliageDensityMin, TRINITY_LIMITS.foliageDensityMax);
    if (lod !== null) g.lodBias = clamp(lod,
      TRINITY_LIMITS.lodBiasMin, TRINITY_LIMITS.lodBiasMax);
    if (spp !== null) g.sppScale = clamp(spp,
      TRINITY_LIMITS.sppScaleMin, TRINITY_LIMITS.sppScaleMax);
    if (ema !== null) g.frameMsEma = clamp(ema, 0, 1000);
    if (fps !== null) g.targetFps = clamp(fps,
      TRINITY_LIMITS.targetFpsMin, TRINITY_LIMITS.targetFpsMax);
    if (typeof gov.overloaded === 'boolean') g.overloaded = gov.overloaded;
    const frames = num(gov.frames), adjustments = num(gov.adjustments);
    if (frames !== null) g.frames = Math.max(0, Math.floor(frames));
    if (adjustments !== null) g.adjustments = Math.max(0, Math.floor(adjustments));
    const m = gov.costModel;
    if (m && typeof m === 'object') {
      const cm = g.costModel;
      const base = num(m.baseMs), samples = num(m.samples);
      const eRes = num(m.elasticityResolution), eFol = num(m.elasticityFoliage);
      const eSpp = num(m.elasticitySpp), eLod = num(m.elasticityLod);
      const predicted = num(m.predictedMs), predErr = num(m.lastPredictionError);
      if (base !== null) cm.baseMs = clamp(base, 0.5, 500);
      if (eRes !== null) cm.elasticityResolution = clamp(eRes, 0.4, 3);
      if (eFol !== null) cm.elasticityFoliage = clamp(eFol, 0.05, 1.5);
      if (eSpp !== null) cm.elasticitySpp = clamp(eSpp, 0.03, 1);
      if (eLod !== null) cm.elasticityLod = clamp(eLod, 0.03, 0.8);
      if (samples !== null) cm.samples = Math.max(0, Math.floor(samples));
      if (predicted !== null) cm.predictedMs = clamp(predicted, 0, 1000);
      if (predErr !== null) cm.lastPredictionError = clamp(predErr, -1.5, 1.5);
    }
  }
  /** Olvida lo aprendido: presupuesto, sesgos, gobernador y persistencia. */
  resetLearning(): void {
    this.budgetScale = 1;
    this.tileBias = new Array(this.tilesX * this.tilesY).fill(0);
    this.adanBiasOffset = 0;
    const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
    biasLayer[0] = this.adanBaseBias;
    this.observations = 0;
    this.errorEma = 0;
    this.errorBefore = 0;
    this.errorAfter = 0;
    this.temporalError = 0;
    this.temporalEma = 0;
    this.residualEma = 0;
    this.motionEstimate = 0;
    this.effectiveError = 0;
    this.temporalSamples = 0;
    this.governor = defaultGovernor();
    this.governorPending = null;
    this.governorFrameHistory = [];
    this.governorCooldown = 0;
    this.governorLastDirection = 0;
    this.governorFramesSinceAdjustment = Number.POSITIVE_INFINITY;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY);
        localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY_V1);
      }
    } catch { /* almacenamiento no disponible: nada que borrar */ }
  }
  private loadPersistedLearning(): void {
    if (!this.persistLearning) return;
    try {
      if (typeof localStorage === 'undefined') return;
      // v2 primero; si no existe, migra el estado v1 de la clave antigua.
      const raw = localStorage.getItem(TRINITY_LEARNING_STORAGE_KEY) ??
        localStorage.getItem(TRINITY_LEARNING_STORAGE_KEY_V1);
      if (raw) this.importLearning(JSON.parse(raw));
    } catch { /* JSON o almacenamiento corrupto: se arranca de cero */ }
  }
  private persistLearningState(): void {
    if (!this.persistLearning) return;
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        TRINITY_LEARNING_STORAGE_KEY, JSON.stringify(this.exportLearning()));
      // La clave v1 ya migró: se borra para que no resucite estado viejo.
      localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY_V1);
    } catch { /* sin almacenamiento (Node, modo privado): se sigue en memoria */ }
  }

  diagnostics() {
    const p = this.lastPlan;
    const snap = this.bus.snapshot();
    const lastMessages: Record<string, unknown> = {};
    for (const [type, msg] of Object.entries(snap.last) as [string, TrinityMessage][]) {
      // Resumen sin arrays grandes: la pizarra completa va en messages().
      const { type: _t, ...rest } = msg as TrinityMessage & Record<string, unknown>;
      const summary: Record<string, unknown> = { type };
      for (const [k, v] of Object.entries(rest))
        if (!Array.isArray(v)) summary[k] = v;
      lastMessages[type] = summary;
    }
    return {
      enabled: { ...this.enabled }, frames: this.frames, budgetScale: this.budgetScale,
      meanNoise: p?.meanNoise ?? 0, averageSpp: p?.averageSpp ?? 0,
      tiles: p?.tiles.length ?? 0,
      tileTargetRange: p ? [Math.min(...p.tiles.map(t => t.targetSpp)), Math.max(...p.tiles.map(t => t.targetSpp))] : [0, 0],
      ms: p?.ms ?? { caine: 0, abel: 0, adan: 0 }, abelUsedWasm: this.abel.usedWasm,
      // Extensión Apex 9: entidad única, comunicación, arbitraje y aprendizaje.
      cycle: this.cycle,
      cores: {
        caine: {
          enabled: this.enabled.caine, role: this.cores.caine.role,
          domain: this.cores.caine.domain,
          priorityRange: p
            ? [Math.min(...p.tiles.map(t => t.priority)), Math.max(...p.tiles.map(t => t.priority))]
            : [0, 0],
        },
        abel: {
          enabled: this.enabled.abel, role: this.cores.abel.role,
          domain: this.cores.abel.domain, usedWasm: this.abel.usedWasm,
          meanDemand: this.lastDemandMean,
        },
        adan: {
          enabled: this.enabled.adan, role: this.cores.adan.role,
          domain: this.cores.adan.domain,
          reinforced: this.lastReinforced, residualError: this.lastResidualError,
          coverage: this.lastCoverage,
        },
      },
      messagesPerCycle: this.messagesLastCycle,
      totalMessages: snap.totalMessages,
      lastMessages,
      arbitration: p ? {
        totalBudget: p.arbitration.totalBudget,
        allocated: p.arbitration.allocated,
        abelAllocated: p.arbitration.abelAllocated,
        reinforced: p.arbitration.reinforced,
        refill: p.arbitration.refill,
        remanente: p.arbitration.remanente,
      } : null,
      learning: {
        enabled: this.learningEnabled,
        observations: this.observations,
        budgetScale: this.budgetScale,
        learnedBudgetScale: this.budgetScale,
        errorBefore: this.errorBefore, errorAfter: this.errorAfter,
        errorEma: this.errorEma,
        // Error temporal real y residuo tras denoise, con sus EMA y el
        // movimiento estimado que normaliza el aprendizaje (Apex 10).
        temporalError: this.temporalError, temporalEma: this.temporalEma,
        residualError: this.errorAfter, residualEma: this.residualEma,
        motionEstimate: this.motionEstimate,
        effectiveError: this.effectiveError,
        tileBiasRange: [Math.min(...this.tileBias), Math.max(...this.tileBias)],
        adanBiasOffset: this.adanBiasOffset,
        biasAcceptedLast: this.biasAcceptedLast,
      },
      // Gobernador de calidad dinámico y su modelo de coste (Apex 10).
      governor: {
        resolutionScale: this.governor.resolutionScale,
        foliageDensity: this.governor.foliageDensity,
        lodBias: this.governor.lodBias,
        sppScale: this.governor.sppScale,
        effectiveBudgetScale: this.effectiveBudgetScale,
        frameMsEma: this.governor.frameMsEma,
        targetFps: this.governor.targetFps,
        targetMs: 1000 / this.governor.targetFps,
        overloaded: this.governor.overloaded,
        frames: this.governor.frames,
        adjustments: this.governor.adjustments,
        cooldownFrames: this.governorCooldown,
        costModel: { ...this.governor.costModel },
      },
      errorBefore: this.errorBefore, errorAfter: this.errorAfter,
      temporalError: this.temporalError, temporalEma: this.temporalEma,
      learnedBudgetScale: this.budgetScale,
    };
  }
}
