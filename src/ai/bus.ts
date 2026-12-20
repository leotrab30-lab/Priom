// Bus/pizarra tipada de Trinity: el único canal de comunicación entre los
// tres núcleos (Caine, Abel y Adán). Cada dominio de escritura tiene un
// único dueño y la pizarra lo hace cumplir en tiempo de ejecución:
//
//   - 'caine.budget'  -> solo Caine escribe presupuesto y LOD por tile.
//   - 'abel.demand'   -> solo Abel escribe demanda/ruido por píxel y tile.
//   - 'adan.residual' -> solo Adán escribe refuerzo y error residual.
//   - 'trinity.learning' -> solo el árbitro Trinity escribe aprendizaje.
//   - 'trinity.governor' -> solo el árbitro Trinity escribe el gobernador
//     de calidad dinámico (escala de resolución, densidad de follaje,
//     sesgo LOD y escala spp): es dominio de la entidad, no de un núcleo,
//     así que ningún núcleo puede pisarlo ni el gobernador escribe en el
//     dominio de un núcleo. Se publica solo cuando el gobernador aplica
//     un ajuste, no en cada frame.
//
// Ningún núcleo escribe en el dominio de otro: lee la pizarra y publica en
// el suyo. Si un núcleo está apagado, el árbitro rellena ese único dominio
// con un mensaje marcado `degraded: true` (compensación visible), de modo
// que los consumidores no cambian y sigue habiendo un solo escritor por
// dominio. Publicar con un `from` que no es el dueño lanza un error.
import type { TileBudget } from './caine.js';

export type CoreId = 'caine' | 'abel' | 'adan';
export type TrinityWriter = CoreId | 'trinity';

/** Caine -> todos: presupuesto y LOD por tile (techo duro del ciclo). */
export interface CaineBudgetMessage {
  type: 'caine.budget'; from: 'caine'; cycle: number;
  tiles: TileBudget[];
  /** Suma de techos por tile en muestras extra (presupuesto total). */
  totalBudget: number;
  meanTargetSpp: number;
  budgetScale: number;
  /** Factor spp del gobernador de calidad (0.6..1.3, Apex 10). */
  sppScale?: number;
  /** budgetScale * sppScale acotado: factor realmente aplicado al plan. */
  effectiveBudgetScale?: number;
  degraded: boolean; source: 'caine' | 'uniforme';
}
/** Abel -> todos: demanda de muestras por píxel agregada por tile. */
export interface AbelDemandMessage {
  type: 'abel.demand'; from: 'abel'; cycle: number;
  meanNoise: number;
  /** Ruido medio demandado por tile (0..1), orden fila-mayor. */
  tileDemand: number[];
  /** Demanda total en muestras si no hubiera techo de Caine. */
  totalDemand: number;
  degraded: boolean; source: 'abel' | 'adan' | 'uniforme';
}
/** Adán -> todos: refuerzo aplicado y error que queda sin resolver. */
export interface AdanResidualMessage {
  type: 'adan.residual'; from: 'adan'; cycle: number;
  /** Error residual medio tras el reparto (0..1). */
  residualError: number;
  /** Residual por tile (0..1); Caine lo usa en el ciclo siguiente. */
  tileResidual: number[];
  /** Fracción de candidatos a refuerzo que recibieron muestra (0..1). */
  coverage: number;
  reinforced: number;
  degraded: boolean; source: 'adan' | 'sin-adan';
}
/** Trinity -> todos: actualización de aprendizaje en línea medida. */
export interface TrinityLearningMessage {
  type: 'trinity.learning'; from: 'trinity'; cycle: number;
  errorBefore: number; errorAfter: number;
  budgetScale: number; adanBiasOffset: number;
  /** Error temporal real preview vs actual (= errorBefore, Apex 10). */
  temporalError?: number;
  /** EMA del error temporal entre observaciones. */
  temporalEma?: number;
  /** Movimiento estimado 0..1 que explica parte del error temporal. */
  motionEstimate?: number;
  /** Residuo tras el denoise de Adán (= errorAfter). */
  residualError?: number;
}
/** Trinity -> todos: ajuste del gobernador de calidad dinámico. */
export interface TrinityGovernorMessage {
  type: 'trinity.governor'; from: 'trinity'; cycle: number;
  resolutionScale: number; foliageDensity: number;
  lodBias: number; sppScale: number;
  frameMsEma: number; targetMs: number; targetFps: number;
  overloaded: boolean;
  /** true: este mensaje se publica solo al aplicar un ajuste. */
  adjusted: boolean;
}
export type TrinityMessage =
  | CaineBudgetMessage | AbelDemandMessage | AdanResidualMessage
  | TrinityLearningMessage | TrinityGovernorMessage;
export type TrinityMessageType = TrinityMessage['type'];

/** Dueño único de cada dominio de escritura. */
export const TRINITY_DOMAIN_OWNERS: Record<TrinityMessageType, TrinityWriter> = {
  'caine.budget': 'caine',
  'abel.demand': 'abel',
  'adan.residual': 'adan',
  'trinity.learning': 'trinity',
  'trinity.governor': 'trinity',
};
/** Descripción legible de cada dominio (para diagnósticos y documentación). */
export const TRINITY_DOMAINS: Record<TrinityMessageType, string> = {
  'caine.budget': 'presupuesto y LOD por tile',
  'abel.demand': 'demanda y ruido por píxel',
  'adan.residual': 'refuerzo y error residual',
  'trinity.learning': 'aprendizaje en línea del árbitro',
  'trinity.governor': 'gobernador de calidad dinámico del árbitro',
};

export interface BlackboardSnapshot {
  cycle: number;
  /** Mensajes publicados en el ciclo actual (o último iniciado). */
  messagesPerCycle: number;
  totalMessages: number;
  /** Último mensaje de cada tipo publicado hasta ahora. */
  last: Partial<Record<TrinityMessageType, TrinityMessage>>;
}

function copyMessage(msg: TrinityMessage): TrinityMessage {
  // Copia defensiva: la pizarra no comparte arrays con el publicador, así
  // ningún núcleo puede mutar el dominio de otro a posteriori.
  switch (msg.type) {
    case 'caine.budget': return { ...msg, tiles: msg.tiles.map(t => ({ ...t })) };
    case 'abel.demand': return { ...msg, tileDemand: [...msg.tileDemand] };
    case 'adan.residual': return { ...msg, tileResidual: [...msg.tileResidual] };
    case 'trinity.learning': return { ...msg };
    case 'trinity.governor': return { ...msg };
  }
}

/**
 * Pizarra de Trinity: guarda el último mensaje de cada tipo y cuenta los
 * mensajes por ciclo y en total. Es deliberadamente pequeña: el estado
 * compartido es solo el último mensaje por dominio, sin colas ni historial
 * que puedan crecer sin límite en un bucle de render.
 */
export class TrinityBlackboard {
  private lastByType = new Map<TrinityMessageType, TrinityMessage>();
  cycle = 0;
  messagesThisCycle = 0;
  totalMessages = 0;

  beginCycle(cycle: number): void {
    this.cycle = cycle;
    this.messagesThisCycle = 0;
  }
  publish(msg: TrinityMessage): TrinityMessage {
    const owner = TRINITY_DOMAIN_OWNERS[msg.type];
    if (msg.from !== owner) {
      throw new Error(
        `Trinity: dominio '${msg.type}' (${TRINITY_DOMAINS[msg.type]}) ` +
        `solo puede escribirlo '${owner}', no '${msg.from}'`);
    }
    const stored = copyMessage(msg);
    this.lastByType.set(msg.type, stored);
    this.messagesThisCycle++;
    this.totalMessages++;
    return copyMessage(stored);
  }
  last<T extends TrinityMessageType>(type: T): Extract<TrinityMessage, { type: T }> | null {
    const msg = this.lastByType.get(type);
    return msg ? (copyMessage(msg) as Extract<TrinityMessage, { type: T }>) : null;
  }
  snapshot(): BlackboardSnapshot {
    const last: BlackboardSnapshot['last'] = {};
    for (const [type, msg] of this.lastByType) last[type] = copyMessage(msg);
    return {
      cycle: this.cycle,
      messagesPerCycle: this.messagesThisCycle,
      totalMessages: this.totalMessages,
      last,
    };
  }
  reset(): void {
    this.lastByType.clear();
    this.cycle = 0;
    this.messagesThisCycle = 0;
    this.totalMessages = 0;
  }
}
