import { PerspectiveCamera } from '../renderer/core.js';
import { PriomRenderer } from '../renderer/index.js';
import { CaineWorld } from '../ai/caine.js';
import { Trinity } from '../ai/trinity.js';
import { Weather, WorldBuild } from './world.js';
export interface EngineOptions {
    seed?: number;
    backend?: 'webgpu' | 'webgl2' | 'auto';
    quality?: 'low' | 'medium' | 'high' | 'ultra';
    cinematic?: boolean;
    hour?: number;
    weather?: Weather;
    aiWeights?: {
        caine?: number[];
        abel?: number[];
        adan?: number[];
    };
    /** Apex 9/10: carpeta de assets reales (texturas PBR + GLB + HDRI CC0). */
    targetFps?: number;
    assetBase?: string;
    /** Modelos GLB reales de la demostración, relativos a assetBase/models/. */
    demoModels?: string[];
}
export declare class PriomEngine {
    canvas: HTMLCanvasElement;
    renderer: PriomRenderer;
    camera: PerspectiveCamera;
    world: CaineWorld;
    trinity: Trinity;
    build: WorldBuild;
    ready: Promise<boolean>;
    running: boolean;
    cinematic: boolean;
    weather: Weather;
    hour: number;
    time: number;
    fps: number;
    private lastTs;
    private raf;
    private keys;
    private yaw;
    private pitch;
    private velocityY;
    private particles;
    private precip;
    private frame;
    private previewPending;
    private chunkVisible;
    onHud: ((info: any) => void) | null;
    assetBase: string;
    quality: 'low' | 'medium' | 'high' | 'ultra';
    targetFps: number;
    /** Última decisión del gobernador de calidad de Trinity. */
    governor: any;
    private governorCooldown;
    private demoModels?;
    constructor(canvas: HTMLCanvasElement, opts?: EngineOptions);
    private init;
    private updatePrecip;
    setWeather(w: Weather): void;
    setHour(h: number): void;
    private bindInput;
    start(): void;
    stop(): void;
    /** Avanza y renderiza un frame (también usado por la verificación). */
    step(dt: number): void;
    private updateCamera;
    /** Reinicia el aprendizaje en línea de Trinity (y su persistencia). */
    resetTrinityLearning(): void;
    hudInfo(): any;
}
