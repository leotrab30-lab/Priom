import type { TileBudget } from './caine.js';
export type CoreId = 'caine' | 'abel' | 'adan';
export type TrinityWriter = CoreId | 'trinity';
/** Caine -> todos: presupuesto y LOD por tile (techo duro del ciclo). */
export interface CaineBudgetMessage {
    type: 'caine.budget';
    from: 'caine';
    cycle: number;
    tiles: TileBudget[];
    /** Suma de techos por tile en muestras extra (presupuesto total). */
    totalBudget: number;
    meanTargetSpp: number;
    budgetScale: number;
    /** Factor spp del gobernador de calidad (0.6..1.3, Apex 10). */
    sppScale?: number;
    /** budgetScale * sppScale acotado: factor realmente aplicado al plan. */
    effectiveBudgetScale?: number;
    degraded: boolean;
    source: 'caine' | 'uniforme';
}
/** Abel -> todos: demanda de muestras por píxel agregada por tile. */
export interface AbelDemandMessage {
    type: 'abel.demand';
    from: 'abel';
    cycle: number;
    meanNoise: number;
    /** Ruido medio demandado por tile (0..1), orden fila-mayor. */
    tileDemand: number[];
    /** Demanda total en muestras si no hubiera techo de Caine. */
    totalDemand: number;
    degraded: boolean;
    source: 'abel' | 'adan' | 'uniforme';
}
/** Adán -> todos: refuerzo aplicado y error que queda sin resolver. */
export interface AdanResidualMessage {
    type: 'adan.residual';
    from: 'adan';
    cycle: number;
    /** Error residual medio tras el reparto (0..1). */
    residualError: number;
    /** Residual por tile (0..1); Caine lo usa en el ciclo siguiente. */
    tileResidual: number[];
    /** Fracción de candidatos a refuerzo que recibieron muestra (0..1). */
    coverage: number;
    reinforced: number;
    degraded: boolean;
    source: 'adan' | 'sin-adan';
}
/** Trinity -> todos: actualización de aprendizaje en línea medida. */
export interface TrinityLearningMessage {
    type: 'trinity.learning';
    from: 'trinity';
    cycle: number;
    errorBefore: number;
    errorAfter: number;
    budgetScale: number;
    adanBiasOffset: number;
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
    type: 'trinity.governor';
    from: 'trinity';
    cycle: number;
    resolutionScale: number;
    foliageDensity: number;
    lodBias: number;
    sppScale: number;
    frameMsEma: number;
    targetMs: number;
    targetFps: number;
    overloaded: boolean;
    /** true: este mensaje se publica solo al aplicar un ajuste. */
    adjusted: boolean;
}
export type TrinityMessage = CaineBudgetMessage | AbelDemandMessage | AdanResidualMessage | TrinityLearningMessage | TrinityGovernorMessage;
export type TrinityMessageType = TrinityMessage['type'];
/** Dueño único de cada dominio de escritura. */
export declare const TRINITY_DOMAIN_OWNERS: Record<TrinityMessageType, TrinityWriter>;
/** Descripción legible de cada dominio (para diagnósticos y documentación). */
export declare const TRINITY_DOMAINS: Record<TrinityMessageType, string>;
export interface BlackboardSnapshot {
    cycle: number;
    /** Mensajes publicados en el ciclo actual (o último iniciado). */
    messagesPerCycle: number;
    totalMessages: number;
    /** Último mensaje de cada tipo publicado hasta ahora. */
    last: Partial<Record<TrinityMessageType, TrinityMessage>>;
}
/**
 * Pizarra de Trinity: guarda el último mensaje de cada tipo y cuenta los
 * mensajes por ciclo y en total. Es deliberadamente pequeña: el estado
 * compartido es solo el último mensaje por dominio, sin colas ni historial
 * que puedan crecer sin límite en un bucle de render.
 */
export declare class TrinityBlackboard {
    private lastByType;
    cycle: number;
    messagesThisCycle: number;
    totalMessages: number;
    beginCycle(cycle: number): void;
    publish(msg: TrinityMessage): TrinityMessage;
    last<T extends TrinityMessageType>(type: T): Extract<TrinityMessage, {
        type: T;
    }> | null;
    snapshot(): BlackboardSnapshot;
    reset(): void;
}
