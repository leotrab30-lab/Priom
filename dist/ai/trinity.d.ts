import { Caine, CaineWorld, TileBudget } from './caine.js';
import { Abel } from './abel.js';
import { Adan } from './adan.js';
import { TrinityBlackboard, CoreId, TrinityMessage, BlackboardSnapshot } from './bus.js';
export type { CoreId, TrinityMessage, BlackboardSnapshot };
/** Límites duros de Trinity: arbitraje y aprendizaje nunca los superan. */
export declare const TRINITY_LIMITS: {
    /** Muestras extra máximas por píxel, techo absoluto. */
    readonly maxExtra: 14;
    /** Muestras base del preview (spp mínimo del plan). */
    readonly previewSpp: 2;
    readonly budgetScaleMin: 0.5;
    readonly budgetScaleMax: 2;
    /** Sesgo aprendido por tile, en unidades de prioridad. */
    readonly tileBiasMax: 0.3;
    /** Ajuste fino del sesgo de salida de Adán y su paso por observación. */
    readonly adanBiasOffsetMax: 0.15;
    readonly adanBiasStep: 0.01;
    /** Fracción del presupuesto reservada al refuerzo de Adán. */
    readonly adanReserve: 0.15;
    /** Pesos de la mezcla de Caine: red propia, demanda Abel, residual Adán. */
    readonly caineMix: {
        readonly net: 0.55;
        readonly demand: 0.25;
        readonly residual: 0.2;
    };
    /** Histéresis de prioridades: señal nueva frente a prioridad anterior. */
    readonly hysteresisNew: 0.6;
    /** Gobernador de calidad: rangos duros de cada mando. */
    readonly resolutionScaleMin: 0.5;
    readonly resolutionScaleMax: 1;
    readonly foliageDensityMin: 0.35;
    readonly foliageDensityMax: 1;
    /** Sesgo LOD: positivo = simplifica antes (más agresivo), negativo = detalle. */
    readonly lodBiasMin: -1;
    readonly lodBiasMax: 1;
    readonly sppScaleMin: 0.6;
    readonly sppScaleMax: 1.3;
    /** budgetScale * sppScale acotado: factor efectivo aplicado en plan(). */
    readonly effectiveBudgetScaleMin: 0.3;
    readonly effectiveBudgetScaleMax: 2.6;
    readonly targetFpsMin: 15;
    readonly targetFpsMax: 240;
    readonly targetFpsDefault: 60;
};
/**
 * Clave de persistencia del aprendizaje (v2). Al cargar, si no hay v2 se
 * lee la clave v1 antigua y se migra; al persistir se escribe v2 y se
 * borra la v1 para que un estado viejo no resucite. resetLearning borra
 * ambas.
 */
export declare const TRINITY_LEARNING_STORAGE_KEY = "priomgl-trinity-learning-v2";
export declare const TRINITY_LEARNING_STORAGE_KEY_V1 = "priomgl-trinity-learning-v1";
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
    width: number;
    height: number;
    /** Muestras extra por píxel (0..14) para el pase estocástico. */
    extraSamples: Uint8Array;
    /** Ruido predicho combinado Abel+Adán (0..1). */
    predictedNoise: Float32Array;
    tiles: TileBudget[];
    tilesX: number;
    tilesY: number;
    meanNoise: number;
    averageSpp: number;
    ms: {
        caine: number;
        abel: number;
        adan: number;
    };
    /** Ciclo de Trinity que produjo el plan (1, 2, 3, ...). */
    cycle: number;
    /** Presupuesto total de Caine y suma final asignada (ver arbitraje). */
    totalBudget: number;
    allocatedSamples: number;
    reinforcedSamples: number;
    remanente: number;
    arbitration: TrinityArbitration;
    messagesPerCycle: number;
    /** Factor spp del gobernador aplicado a este plan (0.6..1.3). */
    sppScale: number;
    /** budgetScale * sppScale acotado (0.3..2.6): factor real del plan. */
    effectiveBudgetScale: number;
}
export interface TrinityOptions {
    budgetTotal?: number;
    tilesX?: number;
    tilesY?: number;
    caineWeights?: number[];
    abelWeights?: number[];
    adanWeights?: number[];
    enabled?: {
        caine?: boolean;
        abel?: boolean;
        adan?: boolean;
    };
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
    errorBefore: number;
    errorAfter: number;
    budgetScale: number;
    adanBiasOffset: number;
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
    id: CoreId;
    name: string;
    role: string;
    domain: string;
    core: TCore;
    enabled: boolean;
}
export declare class Trinity {
    caine: Caine;
    abel: Abel;
    adan: Adan;
    cores: {
        caine: TrinityCore<Caine>;
        abel: TrinityCore<Abel>;
        adan: TrinityCore<Adan>;
    };
    /** Pizarra tipada: único canal de comunicación entre núcleos. */
    bus: TrinityBlackboard;
    enabled: {
        caine: boolean;
        abel: boolean;
        adan: boolean;
    };
    tilesX: number;
    tilesY: number;
    budgetScale: number;
    learningEnabled: boolean;
    lastPlan: TrinityPlan | null;
    frames: number;
    cycle: number;
    private persistLearning;
    private adanReserve;
    private prevPriorities;
    private tileBias;
    private adanBaseBias;
    private adanBiasOffset;
    private observations;
    private errorEma;
    private errorBefore;
    private errorAfter;
    private temporalError;
    private temporalEma;
    private residualEma;
    private motionEstimate;
    private effectiveError;
    private temporalSamples;
    private biasAcceptedLast;
    private governor;
    private governorCooldown;
    private governorLastDirection;
    private governorFramesSinceAdjustment;
    /** Ajuste pendiente de medir: respuesta real vs predicción del modelo. */
    private governorPending;
    /** Historial corto de frameMs crudo para medir respuestas a ajustes. */
    private governorFrameHistory;
    private lastPreview;
    private messagesLastCycle;
    private lastDemandMean;
    private lastResidualError;
    private lastCoverage;
    private lastReinforced;
    constructor(world: CaineWorld, opts?: TrinityOptions);
    /** Activa o apaga un núcleo; Trinity compensa su dominio (degradado). */
    setEnabled(core: CoreId, on: boolean): void;
    /** Foto de la pizarra: último mensaje de cada tipo y contadores. */
    messages(): BlackboardSnapshot;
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
    get effectiveBudgetScale(): number;
    /** Decisión de calidad vigente sin alimentar un frame nuevo. */
    currentQuality(): TrinityQualityDecision;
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
    governQuality(frameMs: number, opts?: {
        targetFps?: number;
    }): TrinityQualityDecision;
    private qualityBelowMax;
    /**
     * Aprende la carga base del modelo de coste con el frame recién
     * medido, renderizado con los mandos vigentes: predicción log-log
     * con rasgos [ln res, ln follaje, ln spp, -lodBias] y baseMs
     * absorbiendo la deriva de carga de la escena. Las elasticidades NO
     * se aprenden frame a frame: la calidad baja justo cuando la carga
     * sube, así que esa atribución se confunde; se aprenden de la
     * respuesta a cada ajuste (learnFromAdjustmentResponse).
     */
    private learnCostModel;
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
    private learnFromAdjustmentResponse;
    /**
     * Deltas de calidad para un ajuste. Con aprendizaje: reparte la
     * variación logarítmica de frameMs necesaria (apuntar al 97% del
     * presupuesto al bajar, al 94% al recuperar, con ganancia <1 para no
     * pasarse) entre mandos según capacidad aprendida / coste visual.
     * Sin aprendizaje: pasos fijos reactivos. Siempre pasos acotados
     * (recuperar mueve la mitad que bajar; sobrecarga severa, 1.5x).
     */
    private qualityDeltas;
    plan(previewLum: ArrayLike<number>, w: number, h: number): TrinityPlan;
    /**
     * Ajuste seguro de presupuesto según error observado (MSE preview vs
     * actual). Con motionEstimate > 0 el error se normaliza por movimiento
     * antes de aprender: el error explicado por movimiento interpola hacia
     * el objetivo, así un frame con mucho movimiento ni dispara ni hunde
     * budgetScale. observeFrame pasa su movimiento estimado por aquí.
     */
    observeError(mseObserved: number, motionEstimate?: number): number;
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
    observeFrame(actualLum: ArrayLike<number>, w: number, h: number): TrinityObservation;
    /**
     * Movimiento estimado 0..1 a partir del error temporal preview-real.
     * El ruido estocástico es incoherente entre píxeles vecinos y el
     * denoise lo reduce; el movimiento produce error con signo coherente
     * en regiones (autocorrelación horizontal alta) que el denoise no
     * puede quitar (residuo ≈ error temporal). Se combina ambas señales,
     * escaladas por la magnitud del error para que un error diminuto no
     * cuente como movimiento.
     */
    private estimateMotion;
    /**
     * Sesgo por tile: sube donde el error residual supera la media.
     * stepScale (0..1) lo amortigua cuando hay movimiento: paso y
     * decaimiento se reducen en la misma proporción.
     */
    private learnTileBias;
    /**
     * Ajuste fino del sesgo de salida de Adán: prueba +-paso (dentro de
     * +-0.15) y conserva solo el que reduce el MSE entre el ruido predicho
     * y el ruido observado |preview - real| normalizado. Si ninguno mejora,
     * revierte al sesgo anterior.
     */
    private tuneAdanBias;
    /** Estado de aprendizaje serializable (versión 2, con gobernador). */
    exportLearning(): TrinityLearningState;
    /**
     * Importa un estado previo v1 o v2, acotando cada valor a sus límites
     * duros. Un v1 migra: conserva presupuesto/sesgos y el gobernador
     * arranca por defecto (calidad plena, elasticidades previas).
     */
    importLearning(state: unknown): boolean;
    /** Importa el gobernador acotando mandos, EMA y modelo de coste. */
    private importGovernor;
    /** Olvida lo aprendido: presupuesto, sesgos, gobernador y persistencia. */
    resetLearning(): void;
    private loadPersistedLearning;
    private persistLearningState;
    diagnostics(): {
        enabled: {
            caine: boolean;
            abel: boolean;
            adan: boolean;
        };
        frames: number;
        budgetScale: number;
        meanNoise: number;
        averageSpp: number;
        tiles: number;
        tileTargetRange: number[];
        ms: {
            caine: number;
            abel: number;
            adan: number;
        };
        abelUsedWasm: boolean;
        cycle: number;
        cores: {
            caine: {
                enabled: boolean;
                role: string;
                domain: string;
                priorityRange: number[];
            };
            abel: {
                enabled: boolean;
                role: string;
                domain: string;
                usedWasm: boolean;
                meanDemand: number;
            };
            adan: {
                enabled: boolean;
                role: string;
                domain: string;
                reinforced: number;
                residualError: number;
                coverage: number;
            };
        };
        messagesPerCycle: number;
        totalMessages: number;
        lastMessages: Record<string, unknown>;
        arbitration: {
            totalBudget: number;
            allocated: number;
            abelAllocated: number;
            reinforced: number;
            refill: number;
            remanente: number;
        };
        learning: {
            enabled: boolean;
            observations: number;
            budgetScale: number;
            learnedBudgetScale: number;
            errorBefore: number;
            errorAfter: number;
            errorEma: number;
            temporalError: number;
            temporalEma: number;
            residualError: number;
            residualEma: number;
            motionEstimate: number;
            effectiveError: number;
            tileBiasRange: number[];
            adanBiasOffset: number;
            biasAcceptedLast: boolean;
        };
        governor: {
            resolutionScale: number;
            foliageDensity: number;
            lodBias: number;
            sppScale: number;
            effectiveBudgetScale: number;
            frameMsEma: number;
            targetFps: number;
            targetMs: number;
            overloaded: boolean;
            frames: number;
            adjustments: number;
            cooldownFrames: number;
            costModel: {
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
            };
        };
        errorBefore: number;
        errorAfter: number;
        temporalError: number;
        temporalEma: number;
        learnedBudgetScale: number;
    };
}
