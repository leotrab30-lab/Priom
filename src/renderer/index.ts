// PriomGL Apex 7 Renderer — entrada pública.
// API moderna ESM + capa compatible con PriomGL Apex 6 (window.PriomGL).
import { SharedState, RendererOptions, TIERS } from './common.js';
import {
  AdvancedMaterial, AdvancedMaterials, DirectionalLight, Geometry, GeometryMerger,
  InstancedMesh, Material, MaterialLibrary, Mesh, Object3D, PerspectiveCamera,
  Primitives, Scene,
} from './core.js';
import { ParticleEmitter, ParticleSystem, ParticleDrawData } from './particles.js';
import { WebGPUBackend } from './webgpu.js';
import { WebGL2Backend } from './webgl2.js';

export {
  AdvancedMaterial, AdvancedMaterials, DirectionalLight, Geometry, GeometryMerger,
  InstancedMesh, Material, MaterialLibrary, Mesh, Object3D, PerspectiveCamera,
  Primitives, Scene, ParticleEmitter, ParticleSystem,
};
export { TIERS };
export { ALPHA_CARD_FAMILIES, TEXTURE_FAMILIES } from './core.js';
export type { RendererOptions, QualityTier } from './common.js';
export type { MaterialOptions, TextureFamily, PointLightLike } from './core.js';
export {
  acesTonemap, agxTonemap, convertInstancesToCanonical, decomposeMatrixRows,
  halton, ResolutionGovernor, terrainSplat,
} from './pure.js';

type BackendKind = 'webgpu' | 'webgl2';

abstract class RendererFacade {
  canvas: HTMLCanvasElement;
  protected state = new SharedState();
  protected opts: RendererOptions;
  protected backendImpl: WebGPUBackend | WebGL2Backend | null = null;
  protected particleSystems = new Set<ParticleSystem>();
  protected queuedParticles: ParticleDrawData[] = [];
  protected cssW = 0;
  protected cssH = 0;
  protected reinitAttempts = 0;
  ready = false;
  failed = false;
  failureReason = '';
  readyPromise: Promise<boolean>;
  materialReadyPromise: Promise<boolean> = Promise.resolve(false);
  assetGL: WebGL2RenderingContext | null = null;
  waterGeo: Geometry;
  isWebGPU = false;

  constructor(canvas: HTMLCanvasElement, opts: RendererOptions = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.state.applyOptions(opts);
    this.cssW = canvas.clientWidth || canvas.width || 1280;
    this.cssH = canvas.clientHeight || canvas.height || 720;
    // Compat: el motor lee assetGL y waterGeo síncronamente en el constructor.
    try {
      const assetCanvas = document.createElement('canvas');
      assetCanvas.width = 4; assetCanvas.height = 4;
      this.assetGL = assetCanvas.getContext('webgl2') as WebGL2RenderingContext | null;
    } catch { this.assetGL = null; }
    this.waterGeo = Primitives.plane(1400, 1400, 1, 1);
    this.readyPromise = this.initBackend();
  }

  protected abstract preferredBackends(): BackendKind[];

  private async initBackend(): Promise<boolean> {
    const kinds = this.preferredBackends();
    let lastReason = '';
    for (const kind of kinds) {
      const backend = kind === 'webgpu'
        ? new WebGPUBackend(this.canvas, this.state, this.opts, this.hooks())
        : new WebGL2Backend(this.canvas, this.state, this.opts, this.hooks());
      const ok = await backend.init();
      if (ok) {
        this.backendImpl = backend;
        this.isWebGPU = kind === 'webgpu';
        this.ready = true;
        this.failed = false;
        this.failureReason = '';
        this.materialReadyPromise = backend.materialReadyPromise;
        backend.resize(this.cssW, this.cssH);
        return true;
      }
      lastReason = backend.failureReason || `${kind} no disponible`;
      // Si el canvas ya quedó ligado a un contexto, no se puede cambiar de tipo:
      // el motor maneja ese caso sustituyendo el canvas (readyPromise=false).
      if (kind === 'webgpu' && kinds.length > 1 && (this.canvas as any).__apexContextLocked) break;
    }
    this.failed = true;
    this.failureReason = lastReason;
    this.ready = false;
    return false;
  }

  private hooks() {
    return {
      onError: (msg: string) => {
        this.failed = true;
        this.failureReason = msg;
        this.ready = false;
      },
      onLost: (reason: string) => {
        if (this.reinitAttempts < 1) {
          this.reinitAttempts++;
          this.ready = false;
          this.backendImpl = null;
          this.readyPromise = this.initBackend().then(ok => {
            if (!ok) { this.failed = true; this.failureReason = reason; }
            return ok;
          });
        } else {
          this.failed = true;
          this.failureReason = reason;
          this.ready = false;
        }
      },
    };
  }

  get backend(): string { return this.backendImpl?.backend ?? (this.failed ? 'failed' : 'initializing'); }
  get stats() { return this.state.stats; }
  get exposure() { return this.state.exposure; }
  set exposure(v: number) { this.state.exposure = v; }
  get time() { return this.state.time; }
  set time(v: number) { this.state.time = v; }
  get pixelRatio() { return this.state.pixelRatio; }
  get maxPixelRatio() { return this.state.maxPixelRatio; }
  set maxPixelRatio(v: number) { this.state.maxPixelRatio = v; this.resize(); }
  get ssaoEnabled() { return this.state.ssaoEnabled; }
  set ssaoEnabled(v: boolean) { this.state.ssaoEnabled = v; }
  get bloomEnabled() { return this.state.bloomEnabled; }
  set bloomEnabled(v: boolean) { this.state.bloomEnabled = v; }
  get godRaysEnabled() { return this.state.godRaysEnabled; }
  set godRaysEnabled(v: boolean) { this.state.godRaysEnabled = v; }
  get useNeuralTonemap() { return this.state.useNeuralTonemap; }
  set useNeuralTonemap(v: boolean) { this.state.useNeuralTonemap = v; if (v) this.state.tonemap = 'agx'; }
  get tonemap() { return this.state.tonemap; }
  set tonemap(v: 'agx' | 'aces') { this.state.tonemap = v; }
  get gpuCullingEnabled() { return this.state.gpuCullingEnabled; }
  set gpuCullingEnabled(v: boolean) { this.state.gpuCullingEnabled = v; }
  setGPUCulling(v: boolean): void { this.state.gpuCullingEnabled = v; }
  get shadowCascadeScale() { return this.state.shadowCascadeScale; }
  set shadowCascadeScale(v: number) { this.state.shadowCascadeScale = v; }
  get isMobile() { return this.state.isMobile; }
  get tier() { return this.state.tier; }
  get quality() { return this.state.quality; }
  /** Preset de calidad activo (presupuestos de follaje/triángulos Apex 10). */
  get qualityPreset() { return this.state.preset(); }
  get width() { return this.cssW; }
  get height() { return this.cssH; }
  get dynamicScale() { return this.state.dynamicScale; }
  /** Apex 10: objetivo de fps del gobernador de resolución. */
  get targetFps() { return this.state.targetFps; }
  set targetFps(v: number) { this.state.targetFps = Math.max(10, Math.min(240, v)); }
  /** Apex 10: escala externa (gobernador Trinity) 0.5..1. */
  setQualityScale(v: number): void {
    const next = Math.max(0.5, Math.min(1, v));
    if (Math.abs(next - this.state.externalScale) > 0.01) {
      this.state.externalScale = next;
      this.backendImpl?.resize(this.cssW, this.cssH);
    }
  }
  get grain() { return this.state.grain; }
  set grain(v: number) { this.state.grain = Math.max(0, Math.min(0.15, v)); }
  get materialReady() { return this.state.materialReady; }
  get taaEnabled() { return this.state.taaEnabled; }
  set taaEnabled(v: boolean) { this.state.taaEnabled = v; }
  get autoExposure() { return this.state.autoExposure; }
  set autoExposure(v: boolean) { this.state.autoExposure = v; }
  get dynamicResolution() { return this.state.dynamicResolution; }
  set dynamicResolution(v: boolean) { this.state.dynamicResolution = v; }
  get vignette() { return this.state.vignette; }
  set vignette(v: number) { this.state.vignette = v; }
  get saturation() { return this.state.saturation; }
  set saturation(v: number) { this.state.saturation = v; }

  get aiEnabled() { return this.state.aiEnabled; }
  set aiEnabled(v: boolean) { this.state.aiEnabled = v; }
  get aiDenoise() { return this.state.aiDenoise; }
  set aiDenoise(v: boolean) { this.state.aiDenoise = v; }
  private aiPlanVersion = 0;
  /** Plan Trinity (Abel): muestras extra por píxel a media resolución. */
  setAIPlan(extra: Uint8Array, width: number, height: number): void {
    this.state.aiPlan = { extra, width, height, version: ++this.aiPlanVersion };
  }
  /** Luminancia preview del frame anterior para Caine/Abel/Adán. */
  async readPreviewLuminance(w = 160, h = 90): Promise<Float32Array | null> {
    const b: any = this.backendImpl;
    return b?.readPreviewLuminance ? b.readPreviewLuminance(w, h) : null;
  }
  _registerParticleSystem(ps: ParticleSystem): void { this.particleSystems.add(ps); }
  _queueParticles(data: ParticleDrawData[]): void { this.queuedParticles.push(...data); }

  /** Espera a que la GPU termine el trabajo enviado (WebGPU; en WebGL2 resuelve ya). */
  async whenIdle(): Promise<void> { await (this.backendImpl as any)?.whenIdle?.(); }
  render(scene: any, camera: any): void {
    if (!this.backendImpl || !this.ready) return;
    const particles: ParticleDrawData[] = [...this.queuedParticles];
    this.queuedParticles = [];
    for (const ps of this.particleSystems) particles.push(...ps.collect());
    this.backendImpl.render(scene, camera, particles);
  }

  resize(): void {
    const w = this.canvas.clientWidth || this.cssW;
    const h = this.canvas.clientHeight || this.cssH;
    this.cssW = w; this.cssH = h;
    this.backendImpl?.resize(w, h);
  }
  setSize(w: number, h: number): void {
    this.cssW = w; this.cssH = h;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.backendImpl?.resize(w, h);
  }
  getDiagnostics(): any {
    const base = this.backendImpl?.getDiagnostics() ?? {
      backend: this.backend, ready: this.ready, failed: this.failed,
      failureReason: this.failureReason, errors: [...this.state.errors],
    };
    return {
      ...base,
      isWebGPU: this.isWebGPU,
      quality: this.state.quality,
      dynamicScale: this.state.dynamicScale,
      gpuCulling: this.state.gpuCullingEnabled && this.isWebGPU,
      materialReady: this.state.materialReady,
      drawCalls: this.state.stats.drawCalls,
      triangles: this.state.stats.triangles,
      passTimesMs: { ...this.state.passTimes },
    };
  }
  dispose(): void {
    this.backendImpl?.dispose();
    this.backendImpl = null;
    this.ready = false;
  }
}

// Selector WebGPU-first con respaldo WebGL2 en el mismo canvas si el adaptador
// falla antes de ligar el contexto; si el contexto ya quedó ligado y WebGPU
// falla después, readyPromise resuelve false y el motor sustituye el canvas.
export class PriomRenderer extends RendererFacade {
  protected preferredBackends(): BackendKind[] {
    if (this.opts.backend === 'webgl2') return ['webgl2'];
    if (this.opts.backend === 'webgpu') return ['webgpu'];
    return ['webgpu', 'webgl2'];
  }
}

export class WebGPURenderer extends RendererFacade {
  constructor(canvas: HTMLCanvasElement, opts: RendererOptions = {}) {
    super(canvas, opts);
    this.isWebGPU = true;
  }
  protected preferredBackends(): BackendKind[] { return ['webgpu']; }
}

export class WebGL2Renderer extends RendererFacade {
  protected preferredBackends(): BackendKind[] { return ['webgl2']; }
}

export function createRenderer(canvas: HTMLCanvasElement, opts: RendererOptions = {}): PriomRenderer {
  return new PriomRenderer(canvas, opts);
}

// Registro global drop-in para sustituir los <script> de js/renderer/*
export function registerGlobal(): any {
  const g = globalThis as any;
  const api = {
    Geometry, Primitives, Material, AdvancedMaterial, AdvancedMaterials,
    Object3D, Mesh, InstancedMesh, GeometryMerger, PerspectiveCamera,
    DirectionalLight, Scene, PriomRenderer, WebGPURenderer, WebGL2Renderer,
    MaterialLibrary, ParticleSystem, ParticleEmitter, createRenderer,
    version: '10.0.0',
  };
  g.PriomGL = Object.assign(g.PriomGL ?? {}, api);
  return api;
}

export { MESH_WGSL, DEPTH_WGSL, SHADOW_WGSL } from './shaders.js';
export {
  SKY_WGSL, PARTICLE_WGSL, SSAO_WGSL, BLUR_WGSL, BLOOM_DOWN_WGSL, BLOOM_UP_WGSL,
  COMPOSITE_WGSL, GRADE_WGSL, FXAA_WGSL, LIGHT_CULL_WGSL, INSTANCE_CULL_WGSL, LUMINANCE_WGSL,
  STOCH_AO_WGSL, ADAN_DENOISE_WGSL,
} from './shaders2.js';
