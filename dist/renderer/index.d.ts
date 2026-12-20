import { SharedState, RendererOptions, TIERS } from './common.js';
import { AdvancedMaterial, AdvancedMaterials, DirectionalLight, Geometry, GeometryMerger, InstancedMesh, Material, MaterialLibrary, Mesh, Object3D, PerspectiveCamera, Primitives, Scene } from './core.js';
import { ParticleEmitter, ParticleSystem, ParticleDrawData } from './particles.js';
import { WebGPUBackend } from './webgpu.js';
import { WebGL2Backend } from './webgl2.js';
export { AdvancedMaterial, AdvancedMaterials, DirectionalLight, Geometry, GeometryMerger, InstancedMesh, Material, MaterialLibrary, Mesh, Object3D, PerspectiveCamera, Primitives, Scene, ParticleEmitter, ParticleSystem, };
export { TIERS };
export { ALPHA_CARD_FAMILIES, TEXTURE_FAMILIES } from './core.js';
export type { RendererOptions, QualityTier } from './common.js';
export type { MaterialOptions, TextureFamily, PointLightLike } from './core.js';
export { acesTonemap, agxTonemap, convertInstancesToCanonical, decomposeMatrixRows, halton, ResolutionGovernor, terrainSplat, } from './pure.js';
type BackendKind = 'webgpu' | 'webgl2';
declare abstract class RendererFacade {
    canvas: HTMLCanvasElement;
    protected state: SharedState;
    protected opts: RendererOptions;
    protected backendImpl: WebGPUBackend | WebGL2Backend | null;
    protected particleSystems: Set<ParticleSystem>;
    protected queuedParticles: ParticleDrawData[];
    protected cssW: number;
    protected cssH: number;
    protected reinitAttempts: number;
    ready: boolean;
    failed: boolean;
    failureReason: string;
    readyPromise: Promise<boolean>;
    materialReadyPromise: Promise<boolean>;
    assetGL: WebGL2RenderingContext | null;
    waterGeo: Geometry;
    isWebGPU: boolean;
    constructor(canvas: HTMLCanvasElement, opts?: RendererOptions);
    protected abstract preferredBackends(): BackendKind[];
    private initBackend;
    private hooks;
    get backend(): string;
    get stats(): {
        drawCalls: number;
        triangles: number;
        frameMs: number;
        fps: number;
    };
    get exposure(): number;
    set exposure(v: number);
    get time(): number;
    set time(v: number);
    get pixelRatio(): number;
    get maxPixelRatio(): number;
    set maxPixelRatio(v: number);
    get ssaoEnabled(): boolean;
    set ssaoEnabled(v: boolean);
    get bloomEnabled(): boolean;
    set bloomEnabled(v: boolean);
    get godRaysEnabled(): boolean;
    set godRaysEnabled(v: boolean);
    get useNeuralTonemap(): boolean;
    set useNeuralTonemap(v: boolean);
    get tonemap(): "agx" | "aces";
    set tonemap(v: 'agx' | 'aces');
    get gpuCullingEnabled(): boolean;
    set gpuCullingEnabled(v: boolean);
    setGPUCulling(v: boolean): void;
    get shadowCascadeScale(): number;
    set shadowCascadeScale(v: number);
    get isMobile(): boolean;
    get tier(): string;
    get quality(): import("./common.js").QualityTier;
    /** Preset de calidad activo (presupuestos de follaje/triángulos Apex 10). */
    get qualityPreset(): import("./common.js").TierPreset;
    get width(): number;
    get height(): number;
    get dynamicScale(): number;
    /** Apex 10: objetivo de fps del gobernador de resolución. */
    get targetFps(): number;
    set targetFps(v: number);
    /** Apex 10: escala externa (gobernador Trinity) 0.5..1. */
    setQualityScale(v: number): void;
    get grain(): number;
    set grain(v: number);
    get materialReady(): boolean;
    get taaEnabled(): boolean;
    set taaEnabled(v: boolean);
    get autoExposure(): boolean;
    set autoExposure(v: boolean);
    get dynamicResolution(): boolean;
    set dynamicResolution(v: boolean);
    get vignette(): number;
    set vignette(v: number);
    get saturation(): number;
    set saturation(v: number);
    get aiEnabled(): boolean;
    set aiEnabled(v: boolean);
    get aiDenoise(): boolean;
    set aiDenoise(v: boolean);
    private aiPlanVersion;
    /** Plan Trinity (Abel): muestras extra por píxel a media resolución. */
    setAIPlan(extra: Uint8Array, width: number, height: number): void;
    /** Luminancia preview del frame anterior para Caine/Abel/Adán. */
    readPreviewLuminance(w?: number, h?: number): Promise<Float32Array | null>;
    _registerParticleSystem(ps: ParticleSystem): void;
    _queueParticles(data: ParticleDrawData[]): void;
    /** Espera a que la GPU termine el trabajo enviado (WebGPU; en WebGL2 resuelve ya). */
    whenIdle(): Promise<void>;
    render(scene: any, camera: any): void;
    resize(): void;
    setSize(w: number, h: number): void;
    getDiagnostics(): any;
    dispose(): void;
}
export declare class PriomRenderer extends RendererFacade {
    protected preferredBackends(): BackendKind[];
}
export declare class WebGPURenderer extends RendererFacade {
    constructor(canvas: HTMLCanvasElement, opts?: RendererOptions);
    protected preferredBackends(): BackendKind[];
}
export declare class WebGL2Renderer extends RendererFacade {
    protected preferredBackends(): BackendKind[];
}
export declare function createRenderer(canvas: HTMLCanvasElement, opts?: RendererOptions): PriomRenderer;
export declare function registerGlobal(): any;
export { MESH_WGSL, DEPTH_WGSL, SHADOW_WGSL } from './shaders.js';
export { SKY_WGSL, PARTICLE_WGSL, SSAO_WGSL, BLUR_WGSL, BLOOM_DOWN_WGSL, BLOOM_UP_WGSL, COMPOSITE_WGSL, GRADE_WGSL, FXAA_WGSL, LIGHT_CULL_WGSL, INSTANCE_CULL_WGSL, LUMINANCE_WGSL, STOCH_AO_WGSL, ADAN_DENOISE_WGSL, } from './shaders2.js';
