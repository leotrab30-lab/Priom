// Backend WebGPU: HDR+MSAA, CSM 4 cascadas, PBR GGX, luces por tiles (compute),
// culling de instancias (compute + indirect), SSAO, bloom por mips, god rays,
// TAA, AgX/ACES, auto-exposición y resolución dinámica.
import { collectScene, computeCascades, familyIndex, glToWebGPUProjection, prepareScene, proceduralFamilyData, proceduralFamilyNormalRough, loadFamilyPBR, REAL_TEXTURE_FAMILIES, downsampleRGBA, shaderType, weatherParams, SharedState, RendererOptions, DrawItem } from './common.js';
import { TEXTURE_FAMILIES } from './core.js';
import { convertInstancesToCanonical, frustumPlanes, halton, mat4Invert, mat4Multiply, ResolutionGovernor } from './pure.js';
import { DEPTH_WGSL, MESH_WGSL, SHADOW_WGSL } from './shaders.js';
import { BLOOM_DOWN_WGSL, BLOOM_UP_WGSL, BLUR_WGSL, COMPOSITE_WGSL, FXAA_WGSL, GRADE_WGSL, INSTANCE_CULL_WGSL, LIGHT_CULL_WGSL, LUMINANCE_WGSL, PARTICLE_WGSL, SKY_WGSL, SSAO_WGSL, STOCH_AO_WGSL, ADAN_DENOISE_WGSL } from './shaders2.js';
import type { ParticleDrawData } from './particles.js';

const GLOBAL_SIZE = 1024; // Apex 10: + env HDRI + SH IBL
const OBJ_STRIDE = 256;
const MAX_LIGHTS = 256;
const TILE = 16;
const MAX_PER_TILE = 64;

interface Hooks { onError: (msg: string) => void; onLost: (reason: string) => void }

export class WebGPUBackend {
  backend = 'webgpu';
  ready = false;
  failed = false;
  failureReason = '';
  adapterInfo: any = null;
  features: string[] = [];
  private canvas: HTMLCanvasElement;
  private state: SharedState;
  private opts: RendererOptions;
  private hooks: Hooks;
  private device: any = null;
  private context: any = null;
  private format = 'bgra8unorm';
  private depthFormat = 'depth24plus';
  private cssW = 1; private cssH = 1;
  private internalW = 1; private internalH = 1;
  private governor = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
  private lastFrameTime = 0;
  private frameIndex = 0;
  private prevViewProj: Float32Array | null = null;
  private historyIndex = 0;
  private errorCount = 0;
  private warnedLegacyTexture = false;

  // recursos persistentes
  private globalBuffer: any; private objPool: any; private objPoolCapacity = 512;
  private lightBuffer: any; private dummyInstanceBuffer: any;
  private familyTexture: any; private familyNRTexture: any; private familySize = 512; realTextureFamilies: string[] = []; private familySampler: any; private linearSampler: any; private shadowSampler: any;
  private whiteTexture: any; private flatNormalTexture: any;
  private envTexture: any; private envLoadedUrl: string | null = null; private envReady = false;
  private shadowTexture: any; private shadowSize = 2048;
  private cascadeBuffers: any[] = [];
  private layouts: Record<string, any> = {};
  private pipelines: Record<string, any> = {};
  private geometryCache = new WeakMap<any, any>();
  private instanceCache = new WeakMap<any, any>();
  private imageTextureCache = new WeakMap<any, any>();
  private bindGroupCache = new Map<string, any>();
  private targets: any = null;
  private aiPlanTex: any = null;
  private aiPlanVersion = -1;
  private aiPlanSize = [0, 0];
  private tileCountsBuffer: any; private tileIndicesBuffer: any; private tilesX = 1; private tilesY = 1;
  private particleBuffer: any; private particleCapacity = 0;
  private particleParamsPool: any;
  private postParamsBuffer: any;
  private cullParamsPool: any; private cullParamsCapacity = 64;
  private luminanceBuffer: any; private luminanceStaging: any; private luminancePending = false;
  private autoExposureFactor = 1;
  private timestampQuerySet: any = null; private timestampBuffer: any; private timestampStaging: any;
  private timestampNames: string[] = []; private timestampPending = false;
  materialReadyPromise: Promise<boolean> = Promise.resolve(false);

  constructor(canvas: HTMLCanvasElement, state: SharedState, opts: RendererOptions, hooks: Hooks) {
    this.canvas = canvas; this.state = state; this.opts = opts; this.hooks = hooks;
  }

  async init(): Promise<boolean> {
    const nav: any = navigator as any;
    if (!nav.gpu) { this.fail('WebGPU no está disponible en este navegador (navigator.gpu ausente)'); return false; }
    try {
      const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) { this.fail('WebGPU: no se encontró adaptador GPU'); return false; }
      this.adapterInfo = adapter.info ?? null;
      this.features = Array.from(adapter.features ?? []);
      const wanted: string[] = [];
      if (adapter.features?.has('timestamp-query')) wanted.push('timestamp-query');
      if (adapter.features?.has('texture-compression-bc')) wanted.push('texture-compression-bc');
      this.device = await adapter.requestDevice({ requiredFeatures: wanted });
    } catch (e: any) {
      this.fail(`WebGPU: fallo al crear el dispositivo: ${e?.message ?? e}`);
      return false;
    }
    const device = this.device;
    device.addEventListener?.('uncapturederror', (ev: any) => {
      const msg = ev?.error?.message ?? 'error de validación WebGPU';
      this.errorCount++;
      this.state.errors.push(msg);
      if (this.state.errors.length > 20) this.state.errors.shift();
      if (this.errorCount > 12 && !this.failed) {
        this.fail(`WebGPU: errores de validación repetidos: ${msg}`);
        this.hooks.onError(this.failureReason);
      }
    });
    device.lost.then((info: any) => {
      if (info?.reason === 'destroyed') return;
      if (!this.failed) this.hooks.onLost(`Dispositivo WebGPU perdido: ${info?.message ?? info?.reason ?? 'desconocido'}`);
    });
    try {
      this.context = this.canvas.getContext('webgpu');
      if (!this.context) { this.fail('WebGPU: no se pudo obtener el contexto del canvas'); return false; }
      this.format = nav.gpu.getPreferredCanvasFormat();
      this.createPersistentResources();
      this.createPipelines();
      this.resize(this.canvas.clientWidth || this.canvas.width || 1280, this.canvas.clientHeight || this.canvas.height || 720);
      this.ready = true;
      this.state.materialReady = true;
      this.materialReadyPromise = this.loadMaterialAssets();
      return true;
    } catch (e: any) {
      this.fail(`WebGPU: fallo de inicialización: ${e?.message ?? e}`);
      return false;
    }
  }

  private fail(reason: string): void {
    this.failed = true;
    this.failureReason = reason;
    this.state.errors.push(reason);
  }

  private createPersistentResources(): void {
    const device = this.device;
    const U = GPUBufferUsage;
    this.globalBuffer = device.createBuffer({ size: GLOBAL_SIZE, usage: U.UNIFORM | U.COPY_DST });
    this.objPool = device.createBuffer({ size: OBJ_STRIDE * this.objPoolCapacity, usage: U.UNIFORM | U.COPY_DST });
    this.lightBuffer = device.createBuffer({ size: MAX_LIGHTS * 32, usage: U.STORAGE | U.COPY_DST });
    this.dummyInstanceBuffer = device.createBuffer({ size: 64, usage: U.STORAGE | U.COPY_DST });
    this.cascadeBuffers = [0, 1, 2, 3].map(() => device.createBuffer({ size: 80, usage: U.UNIFORM | U.COPY_DST }));
    this.postParamsBuffer = device.createBuffer({ size: 64, usage: U.UNIFORM | U.COPY_DST });
    this.particleParamsPool = device.createBuffer({ size: 256 * 32, usage: U.UNIFORM | U.COPY_DST });
    this.cullParamsPool = device.createBuffer({ size: 256 * this.cullParamsCapacity, usage: U.UNIFORM | U.COPY_DST });
    this.luminanceBuffer = device.createBuffer({ size: 8, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    this.luminanceStaging = device.createBuffer({ size: 8, usage: U.MAP_READ | U.COPY_DST });

    this.familySampler = device.createSampler({
      magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear',
      addressModeU: 'repeat', addressModeV: 'repeat',
      maxAnisotropy: this.state.isMobile ? 4 : 8,
    });
    this.linearSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    this.shadowSampler = device.createSampler({ compare: 'less' });

    // Apex 9: arrays PBR por familia (albedo sRGB + normal/rough) con mips.
    // Fallback procedural coloreado inmediato; los assets reales sustituyen
    // capas sin bloquear el primer frame (loadMaterialAssets).
    const size = this.opts.familyTextureSize ?? 512;
    this.familySize = size;
    const mipLevels = Math.floor(Math.log2(size)) + 1;
    const mkArray = (format: string) => device.createTexture({
      size: [size, size, TEXTURE_FAMILIES.length],
      mipLevelCount: mipLevels, format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.familyTexture = mkArray('rgba8unorm-srgb');
    this.familyNRTexture = mkArray('rgba8unorm');
    TEXTURE_FAMILIES.forEach((family, layer) => {
      this.writeLayerWithMips(this.familyTexture, layer, proceduralFamilyData(family, size), size);
      this.writeLayerWithMips(this.familyNRTexture, layer, proceduralFamilyNormalRough(family, size), size);
    });

    this.whiteTexture = this.solidTexture([255, 255, 255, 255], 'rgba8unorm-srgb');
    this.envTexture = this.solidTexture([90, 120, 170, 255], 'rgba8unorm-srgb');
    this.flatNormalTexture = this.solidTexture([128, 128, 255, 255], 'rgba8unorm');

    const preset = this.state.preset();
    this.shadowSize = Math.min(preset.shadowSize, device.limits?.maxTextureDimension2D ?? 8192);
    this.shadowTexture = device.createTexture({
      size: [this.shadowSize, this.shadowSize, 4],
      format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });

    if (this.features.includes('timestamp-query')) {
      this.timestampQuerySet = device.createQuerySet({ type: 'timestamp', count: 32 });
      this.timestampBuffer = device.createBuffer({ size: 32 * 8, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      this.timestampStaging = device.createBuffer({ size: 32 * 8, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    }
  }

  private solidTexture(rgba: number[], format: string): any {
    const tex = this.device.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.device.queue.writeTexture({ texture: tex }, new Uint8Array(rgba), { bytesPerRow: 4 }, [1, 1]);
    return tex;
  }

  /** Apex 10: carga el cielo HDRI equirect (2048x1024, mips en CPU). */
  async loadEnvironment(url: string): Promise<boolean> {
    if (this.envLoadedUrl === url && this.envReady) return true;
    this.envLoadedUrl = url;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const bmp = await createImageBitmap(await res.blob(), { resizeWidth: 2048, resizeHeight: 1024 });
      const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(2048, 1024)
        : Object.assign(document.createElement('canvas'), { width: 2048, height: 1024 });
      const ctx = (canvas as any).getContext('2d') as CanvasRenderingContext2D;
      ctx.drawImage(bmp as any, 0, 0, 2048, 1024);
      let cur = { data: ctx.getImageData(0, 0, 2048, 1024).data, size: 2048 };
      const tex = this.device.createTexture({
        size: [2048, 1024], mipLevelCount: 12, format: 'rgba8unorm-srgb',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      let w = 2048, h = 1024;
      for (let level = 0; level < 12; level++) {
        this.device.queue.writeTexture({ texture: tex, mipLevel: level }, cur.data,
          { bytesPerRow: w * 4, rowsPerImage: h }, [w, h]);
        if (w <= 1) break;
        // downsample 2x2 en ambas dimensiones
        const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
        const out = new Uint8ClampedArray(nw * nh * 4);
        for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
          const di = (y * nw + x) * 4;
          for (let c = 0; c < 4; c++) {
            const i00 = ((y * 2) * w + x * 2) * 4 + c;
            out[di + c] = (cur.data[i00] + cur.data[i00 + 4] + cur.data[i00 + w * 4] + cur.data[i00 + w * 4 + 4]) >> 2;
          }
        }
        cur = { data: out, size: nw }; w = nw; h = nh;
      }
      this.envTexture = tex;
      this.envReady = true;
      this.bindGroupCache.clear(); // los bind groups apuntaban al placeholder
      return true;
    } catch { return false; }
  }

  private async loadMaterialAssets(): Promise<boolean> {
    const base = this.opts.materialAssetBase;
    const envUrl = this.opts.environmentUrl ?? this.state.environmentUrl;
    const envPromise = envUrl ? this.loadEnvironment(envUrl) : Promise.resolve(true);
    if (!base) { await envPromise; return true; }
    const size = this.familySize;
    await Promise.all(TEXTURE_FAMILIES.map(async (family, layer) => {
      if (!REAL_TEXTURE_FAMILIES.has(family) && !this.opts.textureAssets?.[family]) return;
      const basename = this.opts.textureAssets?.[family] ?? family;
      const pbr = await loadFamilyPBR(base, basename, size);
      if (!pbr) return; // queda el fallback procedural de esa familia
      this.writeLayerWithMips(this.familyTexture, layer, pbr.albedoData, size);
      this.writeLayerWithMips(this.familyNRTexture, layer, pbr.normalRough, size);
      this.realTextureFamilies.push(family);
    }));
    await envPromise;
    return true;
  }

  /** Sube una capa con todos sus mipmaps generados en CPU: cero pases GPU
   *  extra (en SwiftShader los pases de mip saturaban la cola minutos). */
  private writeLayerWithMips(texture: any, layer: number, data: Uint8ClampedArray, size: number): void {
    let cur = { data, size };
    for (let level = 0; ; level++) {
      this.device.queue.writeTexture(
        { texture, mipLevel: level, origin: [0, 0, layer] },
        cur.data, { bytesPerRow: cur.size * 4, rowsPerImage: cur.size }, [cur.size, cur.size, 1]);
      if (cur.size <= 1) break;
      cur = downsampleRGBA(cur.data, cur.size);
    }
  }

  private createPipelines(): void {
    const device = this.device;
    const preset = this.state.preset();
    const msaa = (this.opts.msaa ?? preset.msaa) >= 4 ? 4 : 1; // WebGPU solo admite 1 o 4
    (this as any).msaa = msaa;

    const meshLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float', viewDimension: '2d-array' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 8, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 9, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 10, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
        { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 12, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float', viewDimension: '2d-array' } },
        { binding: 13, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      ],
    });
    const depthLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float', viewDimension: '2d-array' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 10, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
      ],
    });
    this.layouts = { mesh: meshLayout, depth: depthLayout };

    const vertexBuffers = [{
      arrayStride: 44,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x2' },
        { shaderLocation: 3, offset: 32, format: 'float32x3' },
      ],
    }];
    const meshModule = device.createShaderModule({ code: MESH_WGSL });
    const meshPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [meshLayout] });
    const makeMesh = (transparent: boolean, side: string) => device.createRenderPipeline({
      layout: meshPipelineLayout,
      vertex: { module: meshModule, entryPoint: 'vsMain', buffers: vertexBuffers },
      fragment: {
        module: meshModule, entryPoint: 'fsMain',
        targets: [{
          format: 'rgba16float',
          blend: transparent ? {
            color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          } : undefined,
        }],
      },
      primitive: { topology: 'triangle-list', cullMode: side === 'double' ? 'none' : side === 'back' ? 'front' : 'back', frontFace: 'ccw' },
      depthStencil: { format: this.depthFormat, depthWriteEnabled: !transparent, depthCompare: 'less' },
      multisample: { count: msaa },
    });
    for (const side of ['front', 'back', 'double']) {
      this.pipelines[`mesh-${side}`] = makeMesh(false, side);
      this.pipelines[`meshT-${side}`] = makeMesh(true, side);
    }

    const depthModule = device.createShaderModule({ code: DEPTH_WGSL });
    const depthPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [depthLayout] });
    const depthBuffers = [{ arrayStride: 44, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }] }];
    this.pipelines.depth = device.createRenderPipeline({
      layout: depthPipelineLayout,
      vertex: { module: depthModule, entryPoint: 'vsDepth', buffers: depthBuffers },
      fragment: { module: depthModule, entryPoint: 'fsDepth', targets: [] },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: this.depthFormat, depthWriteEnabled: true, depthCompare: 'less' },
    });
    this.pipelines.depthDouble = device.createRenderPipeline({
      layout: depthPipelineLayout,
      vertex: { module: depthModule, entryPoint: 'vsDepth', buffers: depthBuffers },
      fragment: { module: depthModule, entryPoint: 'fsDepth', targets: [] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: this.depthFormat, depthWriteEnabled: true, depthCompare: 'less' },
    });

    const shadowModule = device.createShaderModule({ code: SHADOW_WGSL });
    this.pipelines.shadow = device.createRenderPipeline({
      layout: depthPipelineLayout,
      vertex: { module: shadowModule, entryPoint: 'vsShadow', buffers: depthBuffers },
      fragment: { module: shadowModule, entryPoint: 'fsShadow', targets: [] },
      primitive: { topology: 'triangle-list', cullMode: 'none', frontFace: 'ccw' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.0 },
    });

    const skyModule = device.createShaderModule({ code: SKY_WGSL });
    this.pipelines.sky = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: skyModule, entryPoint: 'vsSky' },
      fragment: { module: skyModule, entryPoint: 'fsSky', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: this.depthFormat, depthWriteEnabled: false, depthCompare: 'less-equal' },
      multisample: { count: msaa },
    });

    const particleModule = device.createShaderModule({ code: PARTICLE_WGSL });
    const makeParticle = (blendMode: string) => device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: particleModule, entryPoint: 'vsParticle' },
      fragment: {
        module: particleModule, entryPoint: 'fsParticle',
        targets: [{
          format: 'rgba16float',
          blend: blendMode === 'additive'
            ? { color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } }
            : { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } },
        }],
      },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: this.depthFormat, depthWriteEnabled: false, depthCompare: 'less' },
      multisample: { count: msaa },
    });
    this.pipelines.particleAdditive = makeParticle('additive');
    this.pipelines.particleAlpha = makeParticle('alpha');

    const post = (code: string, entry: string, format: string, blend?: any) => {
      const module = device.createShaderModule({ code });
      return device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vsFull' },
        fragment: { module, entryPoint: entry, targets: [{ format, blend }] },
        primitive: { topology: 'triangle-list' },
      });
    };
    this.pipelines.ssao = post(SSAO_WGSL, 'fsSSAO', 'rgba8unorm');
    this.pipelines.stochAO = post(STOCH_AO_WGSL, 'fsStochAO', 'rgba8unorm');
    this.pipelines.adanDenoise = post(ADAN_DENOISE_WGSL, 'fsAdanDenoise', 'rgba8unorm');
    this.pipelines.blur = post(BLUR_WGSL, 'fsBlur', 'rgba8unorm');
    this.pipelines.bloomDown = post(BLOOM_DOWN_WGSL, 'fsBloomDown', 'rgba16float');
    this.pipelines.bloomUp = post(BLOOM_UP_WGSL, 'fsBloomUp', 'rgba16float', {
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    {
      const module = device.createShaderModule({ code: COMPOSITE_WGSL });
      this.pipelines.composite = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vsFull' },
        fragment: { module, entryPoint: 'fsComposite', targets: [{ format: 'rgba16float' }, { format: 'rgba16float' }] },
        primitive: { topology: 'triangle-list' },
      });
    }
    this.pipelines.grade = post(GRADE_WGSL, 'fsGrade', this.format);
    this.pipelines.gradeLdr = post(GRADE_WGSL, 'fsGrade', 'rgba8unorm');
    this.pipelines.fxaa = post(FXAA_WGSL, 'fsFXAA', this.format);

    const compute = (code: string, entry: string) => device.createComputePipeline({
      layout: 'auto',
      compute: { module: device.createShaderModule({ code }), entryPoint: entry },
    });
    this.pipelines.lightCull = compute(LIGHT_CULL_WGSL, 'csLightCull');
    this.pipelines.instanceCull = compute(INSTANCE_CULL_WGSL, 'csInstanceCull');
    this.pipelines.luminance = compute(LUMINANCE_WGSL, 'csLuminance');
  }

  resize(cssW: number, cssH: number): void {
    this.cssW = Math.max(1, cssW); this.cssH = Math.max(1, cssH);
    this.state.width = this.cssW; this.state.height = this.cssH;
    const dpr = Math.min((globalThis as any).devicePixelRatio || 1, this.state.maxPixelRatio);
    this.state.pixelRatio = dpr;
    const displayW = Math.max(1, Math.round(this.cssW * dpr));
    const displayH = Math.max(1, Math.round(this.cssH * dpr));
    if (this.canvas.width !== displayW) this.canvas.width = displayW;
    if (this.canvas.height !== displayH) this.canvas.height = displayH;
    const scale = this.state.dynamicResolution ? this.governor.scale * this.state.externalScale : this.state.externalScale;
    this.state.dynamicScale = scale;
    const iw = Math.max(2, Math.round(displayW * scale));
    const ih = Math.max(2, Math.round(displayH * scale));
    if (iw === this.internalW && ih === this.internalH && this.targets) {
      this.configureContext();
      return;
    }
    this.internalW = iw; this.internalH = ih;
    this.createTargets();
    this.configureContext();
    this.prevViewProj = null;
  }

  private configureContext(): void {
    if (!this.context || !this.device) return;
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'opaque',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
  }

  private createTargets(): void {
    const device = this.device;
    const w = this.internalW, h = this.internalH;
    const msaa = (this as any).msaa ?? 4;
    const old = this.targets;
    if (old) for (const t of Object.values(old)) {
      if (Array.isArray(t)) t.forEach((x: any) => x?.destroy?.());
      else (t as any)?.destroy?.();
    }
    const tex = (width: number, height: number, format: string, usage: number, sampleCount = 1) =>
      device.createTexture({ size: [Math.max(1, width), Math.max(1, height)], format, usage, sampleCount });
    const RT = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    const preset = this.state.preset();
    const bloomMips: any[] = [];
    let bw = Math.max(1, w >> 1), bh = Math.max(1, h >> 1);
    for (let i = 0; i < preset.bloomMips; i++) {
      bloomMips.push(tex(bw, bh, 'rgba16float', RT));
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
    }
    this.targets = {
      hdrMSAA: msaa > 1 ? tex(w, h, 'rgba16float', GPUTextureUsage.RENDER_ATTACHMENT, msaa) : null,
      hdr: tex(w, h, 'rgba16float', RT),
      depthMSAA: msaa > 1 ? tex(w, h, this.depthFormat, GPUTextureUsage.RENDER_ATTACHMENT, msaa) : null,
      depth: tex(w, h, this.depthFormat, RT),
      depthMain: tex(w, h, this.depthFormat, GPUTextureUsage.RENDER_ATTACHMENT),
      history: [tex(w, h, 'rgba16float', RT), tex(w, h, 'rgba16float', RT)],
      resolved: tex(w, h, 'rgba16float', RT),
      ao: tex(Math.max(1, w >> 1), Math.max(1, h >> 1), 'rgba8unorm', RT),
      aoBlur: tex(Math.max(1, w >> 1), Math.max(1, h >> 1), 'rgba8unorm', RT),
      bloomMips,
      ldr: tex(w, h, 'rgba8unorm', RT),
    };
    this.tilesX = Math.ceil(w / TILE);
    this.tilesY = Math.ceil(h / TILE);
    const tileCount = this.tilesX * this.tilesY;
    this.tileCountsBuffer?.destroy?.();
    this.tileIndicesBuffer?.destroy?.();
    this.tileCountsBuffer = device.createBuffer({ size: tileCount * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    this.tileIndicesBuffer = device.createBuffer({ size: tileCount * MAX_PER_TILE * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    this.bindGroupCache.clear();
  }

  private geometryBuffers(geometry: any): any {
    const cached = this.geometryCache.get(geometry);
    const version = geometry._version ?? 0;
    const vertexCount = geometry.vertexCount ?? Math.floor((geometry.attributes?.position?.data.length ?? 0) / 3);
    if (cached && cached.version === version && cached.vertexCount === vertexCount) return cached;
    const device = this.device;
    const pos = geometry.attributes?.position;
    if (!pos) return null;
    const nor = geometry.attributes?.normal;
    const uv = geometry.attributes?.uv;
    const col = geometry.attributes?.color;
    const interleaved = new Float32Array(vertexCount * 11);
    for (let i = 0; i < vertexCount; i++) {
      interleaved.set([pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]], i * 11);
      interleaved.set(nor ? [nor.data[i * 3], nor.data[i * 3 + 1], nor.data[i * 3 + 2]] : [0, 1, 0], i * 11 + 3);
      interleaved.set(uv ? [uv.data[i * 2], uv.data[i * 2 + 1]] : [0, 0], i * 11 + 6);
      interleaved.set(col ? [col.data[i * 3], col.data[i * 3 + 1], col.data[i * 3 + 2]] : [1, 1, 1], i * 11 + 8);
    }
    const vb = device.createBuffer({ size: interleaved.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(vb, 0, interleaved);
    let ib = null;
    let indexCount = vertexCount;
    if (geometry.indices && geometry.indices.length) {
      const idx = geometry.indices instanceof Uint32Array ? geometry.indices : new Uint32Array(geometry.indices);
      ib = device.createBuffer({ size: idx.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(ib, 0, idx);
      indexCount = idx.length;
    }
    const bounds = typeof geometry.boundingSphere === 'function'
      ? geometry.boundingSphere()
      : { center: [0, 0, 0], radius: 1 };
    const entry = { vb, ib, indexCount, vertexCount, version, bounds };
    cached?.vb?.destroy?.(); cached?.ib?.destroy?.();
    this.geometryCache.set(geometry, entry);
    return entry;
  }

  private instanceBuffers(item: DrawItem): any {
    const obj = item.obj;
    let entry = this.instanceCache.get(obj);
    const maxInstances = Math.max(1, obj.maxInstances ?? obj.count ?? 1);
    if (!entry || entry.capacity < maxInstances) {
      const device = this.device;
      entry?.src?.destroy?.(); entry?.dst?.destroy?.(); entry?.indirect?.destroy?.();
      const size = maxInstances * 64;
      entry = {
        capacity: maxInstances,
        src: device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }),
        dst: device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }),
        indirect: device.createBuffer({ size: 20, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST }),
        uploaded: false,
        uploadedCount: -1,
      };
      this.instanceCache.set(obj, entry);
    }
    const count = Math.min(obj.count ?? maxInstances, maxInstances);
    if (obj._needsUpload || !entry.uploaded || entry.uploadedCount !== count) {
      const canonical = convertInstancesToCanonical(obj.instanceData, count, maxInstances);
      if (canonical.length) this.device.queue.writeBuffer(entry.src, 0, canonical);
      entry.uploaded = true;
      entry.uploadedCount = count;
      obj._needsUpload = false;
    }
    entry.count = count;
    return entry;
  }

  private imageTexture(image: any, srgb: boolean): any {
    if (!image) return srgb ? this.whiteTexture : this.flatNormalTexture;
    const isBitmap = typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap;
    const isCanvas = typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement;
    const isImg = typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement;
    if (!isBitmap && !isCanvas && !isImg) {
      if (!this.warnedLegacyTexture) {
        this.warnedLegacyTexture = true;
        console.warn('PriomGL Apex 7: textura WebGL heredada ignorada (pasa ImageBitmap/canvas/imagen o usa textureFamily).');
      }
      return srgb ? this.whiteTexture : this.flatNormalTexture;
    }
    const cached = this.imageTextureCache.get(image);
    if (cached) return cached;
    const device = this.device;
    const w = Math.max(1, image.width), h = Math.max(1, image.height);
    const tex = device.createTexture({
      size: [w, h],
      format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    try {
      device.queue.copyExternalImageToTexture({ source: image }, { texture: tex }, [w, h]);
    } catch {
      return srgb ? this.whiteTexture : this.flatNormalTexture;
    }
    this.imageTextureCache.set(image, tex);
    return tex;
  }

  private meshBindGroup(item: DrawItem, instanceBuffer: any): any {
    const mat = item.material;
    const albedoTex = this.imageTexture(mat.albedoMap, true);
    const normalTex = this.imageTexture(mat.normalMap, false);
    const key = `mesh|${mat.id ?? 0}|${instanceBuffer === this.dummyInstanceBuffer ? 'dummy' : (item.obj.id ?? Math.random())}|${albedoTex === this.whiteTexture ? 'w' : 'a'}|${normalTex === this.flatNormalTexture ? 'n' : 'm'}`;
    let bg = this.bindGroupCache.get(key);
    if (bg) return bg;
    bg = this.device.createBindGroup({
      layout: this.layouts.mesh,
      entries: [
        { binding: 0, resource: { buffer: this.globalBuffer } },
        { binding: 1, resource: { buffer: this.objPool, offset: 0, size: 208 } },
        { binding: 2, resource: this.familyTexture.createView({ dimension: '2d-array' }) },
        { binding: 3, resource: this.familySampler },
        { binding: 4, resource: albedoTex.createView() },
        { binding: 5, resource: this.shadowTexture.createView({ dimension: '2d-array' }) },
        { binding: 6, resource: this.shadowSampler },
        { binding: 7, resource: { buffer: this.lightBuffer } },
        { binding: 8, resource: { buffer: this.tileCountsBuffer } },
        { binding: 9, resource: { buffer: this.tileIndicesBuffer } },
        { binding: 10, resource: { buffer: instanceBuffer } },
        { binding: 11, resource: normalTex.createView() },
        { binding: 12, resource: this.familyNRTexture.createView({ dimension: '2d-array' }) },
        { binding: 13, resource: this.envTexture.createView() },
      ],
    });
    this.bindGroupCache.set(key, bg);
    return bg;
  }

  private depthBindGroup(cascadeBuffer: any, instanceBuffer: any, cacheKey: string): any {
    let bg = this.bindGroupCache.get(cacheKey);
    if (bg) return bg;
    bg = this.device.createBindGroup({
      layout: this.layouts.depth,
      entries: [
        { binding: 0, resource: { buffer: cascadeBuffer } },
        { binding: 1, resource: { buffer: this.objPool, offset: 0, size: 208 } },
        { binding: 2, resource: this.familyTexture.createView({ dimension: '2d-array' }) },
        { binding: 3, resource: this.familySampler },
        { binding: 10, resource: { buffer: instanceBuffer } },
      ],
    });
    this.bindGroupCache.set(cacheKey, bg);
    return bg;
  }

  private fillObjSlot(data: Float32Array, slot: number, item: DrawItem): void {
    const o = slot * (OBJ_STRIDE / 4);
    const mat = item.material;
    const mw = item.obj.matrixWorld?.e ?? [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    data.set(mw as any, o);
    const albedo = mat.albedo ?? { r: 1, g: 1, b: 1 };
    data.set([albedo.r, albedo.g, albedo.b, mat.opacity ?? 1], o + 16);
    data.set([mat.metallic ?? 0, mat.roughness ?? 0.7, mat.ao ?? 1, mat.clearcoat ?? 0], o + 20);
    data.set([mat.clearcoatRoughness ?? 0.1, mat.sheen ?? 0, mat.subsurface ?? 0, mat.transmission ?? 0], o + 24);
    const em = mat.emissive ?? { r: 0, g: 0, b: 0 };
    data.set([em.r, em.g, em.b, mat.emissiveIntensity ?? 1], o + 28);
    const sc = mat.sheenColor ?? { r: 1, g: 1, b: 1 };
    data.set([sc.r, sc.g, sc.b, mat.ior ?? 1.5], o + 32);
    data.set([shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1], o + 36);
    data.set([
      mat.vertexColors === false ? 0 : 1,
      mat.windStrength ?? 0,
      item.instanced ? 1 : 0,
      item.obj.receiveShadow === false ? 0 : 1,
    ], o + 40);
    const bounds = this.geometryBuffers(item.geometry)?.bounds ?? { center: [0, 0, 0], radius: 1 };
    data.set([bounds.center[0], bounds.center[1], bounds.center[2], bounds.radius], o + 44);
    data.set([mat.alphaTest ?? 0, mat.translucency ?? 0, item.obj.receiveShadow === false ? 0 : 1, 0], o + 48);
  }

  render(scene: any, camera: any, particles: ParticleDrawData[]): void {
    if (!this.ready || this.failed || !this.device) return;
    const device = this.device;
    const state = this.state;
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      const frameMs = now - this.lastFrameTime;
      // Sembrar la EMA con el primer intervalo real: partir de 0 daba un
      // frameMs ~10x menor y fps imposibles (miles) en los primeros frames.
      state.stats.frameMs = state.stats.frameMs > 0
        ? state.stats.frameMs * 0.9 + frameMs * 0.1
        : frameMs;
      state.stats.fps = state.stats.frameMs > 0 ? 1000 / state.stats.frameMs : 0;
      if (state.dynamicResolution && this.frameIndex > 10) {
        (this.governor as any).targetMs = 1000 / Math.max(10, state.targetFps);
        const before = this.governor.scale;
        const after = this.governor.update(frameMs);
        if (Math.abs(after - before) > 0.02) this.resize(this.cssW, this.cssH);
      }
    }
    this.lastFrameTime = now;
    state.time += 1 / 60;

    prepareScene(scene, camera);
    const camPos = camera?.position ?? { x: 0, y: 0, z: 5 };
    if (camera && Math.abs((camera.aspect ?? 1) - this.cssW / this.cssH) > 0.001) {
      camera.aspect = this.cssW / this.cssH;
      camera.updateProjection?.();
    }
    const { opaque, transparent } = collectScene(scene, camPos);
    const all = [...opaque, ...transparent];
    for (const item of all) {
      if (item.obj.id === undefined) item.obj.id = Math.floor(Math.random() * 1e9);
      if (item.material.id === undefined) item.material.id = Math.floor(Math.random() * 1e9);
    }

    // matrices
    const view = new Float32Array(camera.viewMatrix.e as any);
    let proj = glToWebGPUProjection(camera.projectionMatrix.e);
    const useTAA = state.taaEnabled;
    if (useTAA) {
      const jx = (halton((this.frameIndex % 16) + 1, 2) - 0.5) * 2 / this.internalW;
      const jy = (halton((this.frameIndex % 16) + 1, 3) - 0.5) * 2 / this.internalH;
      proj = new Float32Array(proj);
      proj[8] += jx; proj[9] += jy;
    }
    const viewProj = mat4Multiply(proj, view);
    const invViewProj = mat4Invert(viewProj);
    const prevViewProj = this.prevViewProj ?? viewProj;

    const sun = scene?.sun ?? {};
    const sunDirRaw = sun.direction ?? { x: -0.5, y: -1, z: -0.35 };
    const sdl = Math.hypot(sunDirRaw.x, sunDirRaw.y, sunDirRaw.z) || 1;
    const sunDir = [sunDirRaw.x / sdl, sunDirRaw.y / sdl, sunDirRaw.z / sdl];
    const weather = weatherParams(scene);
    const preset = state.preset();
    const cascadeCount = Math.min(preset.cascades, sun.cascades ?? 4);
    const cascades = computeCascades(scene, camera, view, camera.projectionMatrix.e, state.shadowCascadeScale, cascadeCount);
    const fog = scene?.fogColor ?? { r: 0.70, g: 0.68, b: 0.64 };
    const ambient = scene?.ambientColor ?? { r: 0.28, g: 0.40, b: 0.60 };
    const background = scene?.background ?? { r: 0.14, g: 0.36, b: 0.76 };
    const windStrength = scene?.windStrength ?? (scene?.wind ? 1 : 0.35);
    const windDirRaw = scene?.wind ?? { x: 1, y: 0, z: 0.3 };
    const wdl = Math.hypot(windDirRaw.x, windDirRaw.y, windDirRaw.z) || 1;

    const pointLights: any[] = (scene?.pointLights ?? []).slice(0, Math.min(MAX_LIGHTS, preset.maxPointLights));
    const lightData = new Float32Array(MAX_LIGHTS * 8);
    pointLights.forEach((l, i) => {
      lightData.set([l.position.x, l.position.y, l.position.z, l.radius ?? 10], i * 8);
      lightData.set([l.color.r, l.color.g, l.color.b, l.intensity ?? 1], i * 8 + 4);
    });
    device.queue.writeBuffer(this.lightBuffer, 0, lightData);

    // uniform global
    const g = new Float32Array(GLOBAL_SIZE / 4);
    g.set(viewProj, 0);
    g.set(invViewProj, 16);
    g.set(prevViewProj, 32);
    g.set(view, 48);
    g.set([camPos.x, camPos.y, camPos.z, state.time], 64);
    const sunIntensity = (sun.intensity ?? 3) * (1 - weather.cloud * 0.35);
    g.set([sunDir[0], sunDir[1], sunDir[2], sunIntensity], 68);
    const sunColor = sun.color ?? { r: 1, g: 0.95, b: 0.88 };
    g.set([sunColor.r, sunColor.g, sunColor.b, sun.castShadow === false ? 0 : 1], 72);
    g.set([ambient.r, ambient.g, ambient.b, (scene?.ambientIntensity ?? 0.5) * (scene?.environmentIntensity ?? 1)], 76);
    const fogDensity = (scene?.fogDensity ?? 0.00055) * (1 + weather.rain * 1.5);
    g.set([fog.r, fog.g, fog.b, fogDensity], 80);
    g.set([scene?.waterLevel ?? 0, windStrength, camera?.near ?? 0.1, camera?.far ?? 1000], 84);
    g.set([this.internalW, this.internalH, 1 / this.internalW, 1 / this.internalH], 88);
    g.set([pointLights.length, this.tilesX, weather.cloud, weather.rain], 92);
    g.set(cascades.map(c => c.split), 96);
    cascades.forEach((c, i) => g.set(c.vp, 100 + i * 16));
    g.set([windDirRaw.x / wdl, windDirRaw.y / wdl, windDirRaw.z / wdl, 0], 164);
    g.set([background.r, background.g, background.b, 1], 168);
    // Apex 10: entorno HDRI de la escena (cielo + IBL SH). La rotación
    // alinea el azimut del sol del HDRI con el sol de la escena.
    const env = scene?.environment ?? null;
    if (env?.url && env.url !== this.envLoadedUrl) void this.loadEnvironment(env.url);
    const sunAz = Math.atan2(-sunDir[0], -sunDir[2]);
    const envRot = env ? sunAz - (env.sunAzimuth ?? 0) + (env.rotation ?? 0) : 0;
    const envStrength = env && this.envReady ? (env.strength ?? 1) : 0;
    g.set([envRot, envStrength, env?.sh ? (env.strength ?? 1) : 0, envStrength], 172);
    if (env?.sh) env.sh.slice(0, 9).forEach((c: number[], i: number) =>
      g.set([c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 0], 176 + i * 4));
    device.queue.writeBuffer(this.globalBuffer, 0, g);
    cascades.forEach((c, i) => {
      const buf = new Float32Array(20);
      buf.set(c.vp, 0);
      device.queue.writeBuffer(this.cascadeBuffers[i], 0, buf);
    });

    // slots de objeto
    if (all.length > this.objPoolCapacity) {
      this.objPoolCapacity = Math.ceil(all.length * 1.5);
      this.objPool.destroy();
      this.objPool = device.createBuffer({ size: OBJ_STRIDE * this.objPoolCapacity, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      this.bindGroupCache.clear();
    }
    const objData = new Float32Array(all.length * (OBJ_STRIDE / 4));
    all.forEach((item, i) => {
      (item as any).slot = i;
      this.fillObjSlot(objData, i, item);
    });
    if (all.length) device.queue.writeBuffer(this.objPool, 0, objData);

    // instancias
    const instanceEntries = new Map<DrawItem, any>();
    for (const item of all) if (item.instanced) instanceEntries.set(item, this.instanceBuffers(item));

    const encoder = device.createCommandEncoder();
    const passNames: string[] = [];
    let tsIndex = 0;
    const tsWrites = (name: string) => {
      if (!this.timestampQuerySet || tsIndex >= 30) return undefined;
      passNames.push(name);
      const begin = tsIndex++;
      const end = tsIndex++;
      return { querySet: this.timestampQuerySet, beginningOfPassWriteIndex: begin, endOfPassWriteIndex: end };
    };
    let drawCalls = 0;
    let triangles = 0;

    // --- compute: culling de luces por tile ---
    {
      const pass = encoder.beginComputePass({ timestampWrites: tsWrites('light-cull') });
      pass.setPipeline(this.pipelines.lightCull);
      pass.setBindGroup(0, device.createBindGroup({
        layout: this.pipelines.lightCull.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: { buffer: this.lightBuffer } },
          { binding: 2, resource: { buffer: this.tileCountsBuffer } },
          { binding: 3, resource: { buffer: this.tileIndicesBuffer } },
        ],
      }));
      pass.dispatchWorkgroups(Math.ceil(this.tilesX * this.tilesY / 64));
      pass.end();
    }

    // --- compute: culling de instancias ---
    const useGpuCulling = state.gpuCullingEnabled;
    if (useGpuCulling) {
      const planes = frustumPlanes(viewProj);
      const instancedItems = all.filter(i => i.instanced);
      if (instancedItems.length > this.cullParamsCapacity) {
        this.cullParamsCapacity = Math.ceil(instancedItems.length * 1.5);
        this.cullParamsPool.destroy();
        this.cullParamsPool = device.createBuffer({ size: 256 * this.cullParamsCapacity, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      }
      const params = new Float32Array(instancedItems.length * 64);
      instancedItems.forEach((item, i) => {
        const o = i * 64;
        const mw = item.obj.matrixWorld?.e ?? [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
        params.set(mw as any, o);
        params.set(planes, o + 16);
        const maxDist = item.obj.userData?.apex6CullDistance ?? 0;
        params.set([camPos.x, camPos.y, camPos.z, maxDist], o + 40);
        const bounds = this.geometryBuffers(item.geometry)?.bounds ?? { center: [0, 0, 0], radius: 1 };
        params.set([bounds.center[0], bounds.center[1], bounds.center[2], bounds.radius], o + 44);
        const entry = instanceEntries.get(item);
        params.set([entry.count, 0, 0, 0], o + 48);
        const geo = this.geometryBuffers(item.geometry);
        device.queue.writeBuffer(entry.indirect, 0, new Uint32Array([geo?.indexCount ?? 0, 0, 0, 0, 0]));
        (item as any).cullSlot = i;
      });
      if (instancedItems.length) device.queue.writeBuffer(this.cullParamsPool, 0, params);
      if (instancedItems.length) {
        const pass = encoder.beginComputePass({ timestampWrites: tsWrites('instance-cull') });
        pass.setPipeline(this.pipelines.instanceCull);
        for (const item of instancedItems) {
          const entry = instanceEntries.get(item);
          pass.setBindGroup(0, device.createBindGroup({
            layout: this.pipelines.instanceCull.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: { buffer: this.cullParamsPool, offset: (item as any).cullSlot * 256, size: 208 } },
              { binding: 1, resource: { buffer: entry.src } },
              { binding: 2, resource: { buffer: entry.dst } },
              { binding: 3, resource: { buffer: entry.indirect } },
            ],
          }));
          pass.dispatchWorkgroups(Math.ceil(Math.max(1, entry.count) / 64));
        }
        pass.end();
      }
    }

    const drawItem = (pass: any, item: DrawItem, mode: 'mesh' | 'depth' | 'shadow', cascade = 0) => {
      const geo = this.geometryBuffers(item.geometry);
      if (!geo) return;
      const slot = (item as any).slot ?? 0;
      const entry = item.instanced ? instanceEntries.get(item) : null;
      const instanceBuffer = entry ? (useGpuCulling ? entry.dst : entry.src) : this.dummyInstanceBuffer;
      if (mode === 'mesh') {
        const side = item.material.side ?? 'front';
        const transparent = item.material.transparent || (item.material.opacity ?? 1) < 0.999;
        pass.setPipeline(this.pipelines[transparent ? `meshT-${side}` : `mesh-${side}`]);
        pass.setBindGroup(0, this.meshBindGroup(item, instanceBuffer), [slot * OBJ_STRIDE]);
      } else if (mode === 'depth') {
        pass.setPipeline(item.material.side === 'double' ? this.pipelines.depthDouble : this.pipelines.depth);
        pass.setBindGroup(0, this.depthBindGroup(this.globalBuffer, instanceBuffer, `depth|${item.obj.id}`), [slot * OBJ_STRIDE]);
      } else {
        pass.setPipeline(this.pipelines.shadow);
        pass.setBindGroup(0, this.depthBindGroup(this.cascadeBuffers[cascade], instanceBuffer, `shadow${cascade}|${item.obj.id}`), [slot * OBJ_STRIDE]);
      }
      pass.setVertexBuffer(0, geo.vb);
      const instanceCount = entry ? entry.count : 1;
      if (geo.ib) {
        pass.setIndexBuffer(geo.ib, 'uint32');
        if (entry && useGpuCulling) pass.drawIndexedIndirect(entry.indirect, 0);
        else pass.drawIndexed(geo.indexCount, instanceCount);
      } else {
        pass.draw(geo.vertexCount, instanceCount);
      }
      if (mode === 'mesh') {
        drawCalls++;
        triangles += (geo.indexCount / 3) * instanceCount;
      }
    };

    // --- sombras CSM ---
    if (sun.castShadow !== false) {
      const casters = opaque.filter(i => i.obj.castShadow !== false);
      for (let c = 0; c < cascadeCount; c++) {
        const pass = encoder.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: this.shadowTexture.createView({ dimension: '2d', baseArrayLayer: c, arrayLayerCount: 1 }),
            depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1,
          },
          timestampWrites: tsWrites(`shadow-${c}`),
        });
        for (const item of casters) drawItem(pass, item, 'shadow', c);
        pass.end();
      }
    }

    // --- prepass de profundidad (SSAO/TAA) ---
    {
      const pass = encoder.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: {
          view: this.targets.depth.createView(),
          depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1,
        },
        timestampWrites: tsWrites('depth-prepass'),
      });
      for (const item of opaque) drawItem(pass, item, 'depth');
      pass.end();
    }

    // --- pase principal HDR ---
    {
      const msaa = (this as any).msaa ?? 4;
      const colorView = msaa > 1 ? this.targets.hdrMSAA.createView() : this.targets.hdr.createView();
      const depthView = msaa > 1 ? this.targets.depthMSAA.createView() : this.targets.depthMain.createView();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: colorView,
          resolveTarget: msaa > 1 ? this.targets.hdr.createView() : undefined,
          loadOp: 'clear', storeOp: msaa > 1 ? 'discard' : 'store',
          clearValue: { r: fog.r, g: fog.g, b: fog.b, a: 1 },
        }],
        depthStencilAttachment: {
          view: depthView,
          depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1,
        },
        timestampWrites: tsWrites('main'),
      });
      for (const item of opaque) drawItem(pass, item, 'mesh');
      // cielo
      pass.setPipeline(this.pipelines.sky);
      pass.setBindGroup(0, device.createBindGroup({
        layout: this.pipelines.sky.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: this.envTexture.createView() },
          { binding: 2, resource: this.linearSampler },
        ],
      }));
      pass.draw(3);
      drawCalls++;
      for (const item of transparent) drawItem(pass, item, 'mesh');
      // partículas en el backend activo
      this.drawParticles(pass, particles);
      pass.end();
    }

    this.postProcess(encoder, scene, camera, sunDir, tsWrites);
    device.queue.submit([encoder.finish()]);

    this.prevViewProj = viewProj;
    this.frameIndex++;
    state.stats.drawCalls = drawCalls;
    state.stats.triangles = Math.round(triangles);
    this.timestampNames = passNames;
    if (this.timestampQuerySet && tsIndex > 0 && !this.timestampPending) {
      this.readTimestamps(tsIndex);
    }
    if (state.autoExposure && this.frameIndex % 45 === 0 && !this.luminancePending) {
      this.runAutoExposure();
    }
  }

  private drawParticles(pass: any, particles: ParticleDrawData[]): void {
    const total = particles.reduce((s, p) => s + p.count, 0);
    if (!total) return;
    const device = this.device;
    if (total > this.particleCapacity) {
      this.particleCapacity = Math.ceil(total * 1.5);
      this.particleBuffer?.destroy?.();
      this.particleBuffer = device.createBuffer({ size: this.particleCapacity * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    }
    const paddedTotal = total + particles.length * 8;
    const data = new Float32Array(paddedTotal * 8);
    const params = new Float32Array(particles.length * 64);
    let offset = 0;
    particles.forEach((p, pi) => {
      for (let i = 0; i < p.count; i++) {
        const s = i * 5, d = (offset + i) * 8;
        data[d] = p.data[s]; data[d + 1] = p.data[s + 1]; data[d + 2] = p.data[s + 2]; data[d + 3] = p.data[s + 3];
        data[d + 4] = p.data[s + 4]; data[d + 5] = ((i * 2654435761) % 1000) / 1000;
      }
      params.set([p.color[0], p.color[1], p.color[2], p.color[3] ?? 1], pi * 64);
      params.set([p.colorEnd[0], p.colorEnd[1], p.colorEnd[2], p.colorEnd[3] ?? 0], pi * 64 + 4);
      params.set([1, p.intensity, 0, 0], pi * 64 + 8);
      (p as any)._offset = offset;
      offset += Math.ceil(p.count / 8) * 8; // alineación 256B para storage
    });
    device.queue.writeBuffer(this.particleBuffer, 0, data);
    device.queue.writeBuffer(this.particleParamsPool, 0, params);
    particles.forEach((p, pi) => {
      const pipeline = p.blendMode === 'additive' ? this.pipelines.particleAdditive : this.pipelines.particleAlpha;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: { buffer: this.particleParamsPool, offset: pi * 256, size: 48 } },
          { binding: 2, resource: { buffer: this.particleBuffer, offset: (p as any)._offset * 32, size: p.count * 32 } },
        ],
      }));
      pass.draw(4, p.count);
    });
  }

  private fullscreenPass(encoder: any, pipeline: any, targetView: any, entries: any[], tsWrites: any, name: string, loadOp = 'clear', extraTargetView: any = null): void {
    const attachments: any[] = [{ view: targetView, loadOp, storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }];
    if (extraTargetView) attachments.push({ view: extraTargetView, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } });
    const pass = encoder.beginRenderPass({
      colorAttachments: attachments,
      timestampWrites: tsWrites(name),
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, this.device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.draw(3);
    pass.end();
  }


  private uploadAIPlan(): void {
    const plan = this.state.aiPlan;
    if (!plan || plan.version === this.aiPlanVersion) return;
    const device = this.device;
    if (!this.aiPlanTex || this.aiPlanSize[0] !== plan.width || this.aiPlanSize[1] !== plan.height) {
      this.aiPlanTex?.destroy?.();
      this.aiPlanTex = device.createTexture({
        size: [plan.width, plan.height], format: 'r8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      this.aiPlanSize = [plan.width, plan.height];
    }
    const data = new Uint8Array(plan.width * plan.height);
    for (let i = 0; i < data.length; i++) data[i] = Math.round(Math.min(14, plan.extra[i]) / 14 * 255);
    device.queue.writeTexture(
      { texture: this.aiPlanTex }, data,
      { bytesPerRow: plan.width, rowsPerImage: plan.height },
      [plan.width, plan.height]);
    this.aiPlanVersion = plan.version;
  }

  /** Luminancia preview del último frame resuelto, reducida a w x h (async). */
  async readPreviewLuminance(w = 160, h = 90): Promise<Float32Array | null> {
    if (!this.device || !this.targets?.resolved) return null;
    const device = this.device;
    const srcW = this.internalW, srcH = this.internalH;
    const bytesPerRow = Math.ceil(srcW * 8 / 256) * 256;
    const buf = device.createBuffer({
      size: bytesPerRow * srcH,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer(
      { texture: this.targets.resolved },
      { buffer: buf, bytesPerRow, rowsPerImage: srcH },
      [srcW, srcH]);
    device.queue.submit([encoder.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const raw = new Uint16Array(buf.getMappedRange());
    const half = (bits: number) => {
      const sign = (bits >> 15) & 1, exp = (bits >> 10) & 0x1f, frac = bits & 0x3ff;
      if (exp === 0) return (sign ? -1 : 1) * frac / 1024 * Math.pow(2, -14);
      if (exp === 31) return frac ? NaN : (sign ? -Infinity : Infinity);
      return (sign ? -1 : 1) * (1 + frac / 1024) * Math.pow(2, exp - 15);
    };
    const out = new Float32Array(w * h);
    const rowFloats = bytesPerRow / 2;
    for (let y = 0; y < h; y++) {
      const sy = Math.min(srcH - 1, Math.floor((y + 0.5) / h * srcH));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(srcW - 1, Math.floor((x + 0.5) / w * srcW));
        const o = sy * rowFloats + sx * 4;
        const lum = 0.2126 * half(raw[o]) + 0.7152 * half(raw[o + 1]) + 0.0722 * half(raw[o + 2]);
        out[y * w + x] = Math.max(0, Math.min(1, lum / (1 + lum)));
      }
    }
    buf.unmap(); buf.destroy();
    return out;
  }

  private postProcess(encoder: any, scene: any, camera: any, sunDir: number[], tsWrites: any): void {
    const device = this.device;
    const state = this.state;
    const t = this.targets;
    const paramsBuffer = (values: number[]) => {
      const buf = device.createBuffer({ size: Math.max(16, values.length * 4), usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(buf, 0, new Float32Array(values));
      return buf;
    };

    // AO media resolución: estocástico guiado por Trinity (Abel planifica
    // muestras por píxel, Adán denoisea) o SSAO clásico de Apex 7.
    let aoTexture = t.aoBlur;
    if (state.ssaoEnabled && state.aiEnabled && state.aiPlan) {
      this.uploadAIPlan();
      this.fullscreenPass(encoder, this.pipelines.stochAO, t.ao.createView(), [
        { binding: 0, resource: { buffer: this.globalBuffer } },
        { binding: 1, resource: t.depth.createView() },
        { binding: 2, resource: this.aiPlanTex.createView() },
        { binding: 3, resource: { buffer: paramsBuffer([1.6, 1.15, this.frameIndex % 64, 0]) } },
      ], tsWrites, 'abel-stoch-ao');
      if (state.aiDenoise) {
        this.fullscreenPass(encoder, this.pipelines.adanDenoise, t.aoBlur.createView(), [
          { binding: 0, resource: t.ao.createView() },
          { binding: 1, resource: t.depth.createView() },
          { binding: 2, resource: { buffer: paramsBuffer([0.9, 0, 0, 0]) } },
        ], tsWrites, 'adan-denoise');
      } else {
        this.fullscreenPass(encoder, this.pipelines.blur, t.aoBlur.createView(), [
          { binding: 0, resource: t.ao.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: paramsBuffer([2 / this.internalW, 0, 0, 0]) } },
        ], tsWrites, 'ao-blur');
      }
    } else if (state.ssaoEnabled) {
      this.fullscreenPass(encoder, this.pipelines.ssao, t.ao.createView(), [
        { binding: 0, resource: { buffer: this.globalBuffer } },
        { binding: 1, resource: t.depth.createView() },
        { binding: 2, resource: { buffer: paramsBuffer([1.6, 1.15, 0, 0]) } },
      ], tsWrites, 'ssao');
      this.fullscreenPass(encoder, this.pipelines.blur, t.aoBlur.createView(), [
        { binding: 0, resource: t.ao.createView() },
        { binding: 1, resource: this.linearSampler },
        { binding: 2, resource: { buffer: paramsBuffer([2 / this.internalW, 0, 0, 0]) } },
      ], tsWrites, 'ao-blur');
    } else {
      // AO neutro = 1
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: t.aoBlur.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 1, g: 1, b: 1, a: 1 } }],
      });
      pass.end();
    }

    // bloom por cadena de mips
    const mips: any[] = t.bloomMips;
    if (state.bloomEnabled && mips.length) {
      let src = t.hdr;
      let srcW = this.internalW, srcH = this.internalH;
      mips.forEach((mip, i) => {
        const threshold = i === 0 ? 1.0 : 0;
        this.fullscreenPass(encoder, this.pipelines.bloomDown, mip.createView(), [
          { binding: 0, resource: src.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: paramsBuffer([1 / srcW, 1 / srcH, threshold, 0.25]) } },
        ], tsWrites, `bloom-down-${i}`);
        src = mip;
        srcW = Math.max(1, srcW >> 1); srcH = Math.max(1, srcH >> 1);
      });
      for (let i = mips.length - 2; i >= 0; i--) {
        const srcMip = mips[i + 1];
        const w = Math.max(1, this.internalW >> (i + 2));
        const h = Math.max(1, this.internalH >> (i + 2));
        this.fullscreenPass(encoder, this.pipelines.bloomUp, mips[i].createView(), [
          { binding: 0, resource: srcMip.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: paramsBuffer([1 / w, 1 / h, 0.55, 0]) } },
        ], tsWrites, `bloom-up-${i}`, 'load');
      }
    }

    // posición del sol en pantalla para god rays
    const camPos = camera?.position ?? { x: 0, y: 0, z: 0 };
    const sunPoint = [camPos.x - sunDir[0] * 400, camPos.y - sunDir[1] * 400, camPos.z - sunDir[2] * 400];
    const vp = new Float32Array(16);
    // reutiliza viewProj del uniform global a través de prevViewProj actualizado tras render; aquí se recalcula
    const view = new Float32Array(camera.viewMatrix.e as any);
    const proj = glToWebGPUProjection(camera.projectionMatrix.e);
    vp.set(mat4Multiply(proj, view));
    const clip = [
      vp[0] * sunPoint[0] + vp[4] * sunPoint[1] + vp[8] * sunPoint[2] + vp[12],
      vp[1] * sunPoint[0] + vp[5] * sunPoint[1] + vp[9] * sunPoint[2] + vp[13],
      vp[3] * sunPoint[0] + vp[7] * sunPoint[1] + vp[11] * sunPoint[2] + vp[15],
    ];
    const sunUv = clip[2] > 0 ? [clip[0] / clip[2] * 0.5 + 0.5, 0.5 - clip[1] / clip[2] * 0.5] : [-1, -1];
    const sunVisible = clip[2] > 0 && sunUv[0] > -0.3 && sunUv[0] < 1.3 && sunUv[1] > -0.3 && sunUv[1] < 1.3 ? 1 : 0;

    const useTAA = state.taaEnabled;
    const historyRead = t.history[this.historyIndex];
    const historyWrite = t.history[1 - this.historyIndex];
    const compositeTarget = historyWrite;
    const postParams = new Float32Array(16);
    const effectiveExposure = state.exposure * (state.autoExposure ? this.autoExposureFactor : 1);
    postParams.set([effectiveExposure, (state.useNeuralTonemap || state.tonemap === 'agx') ? 0 : 1,
      state.bloomEnabled ? state.bloomStrength : 0, state.ssaoEnabled ? state.aoStrength : 0], 0);
    postParams.set([state.vignette, state.saturation,
      state.godRaysEnabled ? state.godRayStrength : 0,
      useTAA && this.frameIndex > 0 ? 0.78 : 0], 4);
    postParams.set([sunUv[0], sunUv[1], sunVisible, this.internalW / this.internalH], 8);
    postParams.set([state.contrast, state.temperature, state.tint, state.gamma], 12);
    device.queue.writeBuffer(this.postParamsBuffer, 0, postParams);
    const gradeParams = new Float32Array(postParams);
    gradeParams.set([state.vignette, state.saturation, (state as any).grain ?? 0.035, this.frameIndex % 64], 4);
    if (!(this as any).gradeParamsBuffer)
      (this as any).gradeParamsBuffer = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer((this as any).gradeParamsBuffer, 0, gradeParams);

    this.fullscreenPass(encoder, this.pipelines.composite, compositeTarget.createView(), [
      { binding: 0, resource: { buffer: this.globalBuffer } },
      { binding: 1, resource: t.hdr.createView() },
      { binding: 2, resource: (state.bloomEnabled && mips.length ? mips[0] : t.hdr).createView() },
      { binding: 3, resource: aoTexture.createView() },
      { binding: 4, resource: t.depth.createView() },
      { binding: 5, resource: historyRead.createView() },
      { binding: 6, resource: this.linearSampler },
      { binding: 7, resource: { buffer: this.postParamsBuffer } },
    ], tsWrites, 'composite', 'clear', t.resolved.createView());

    const resolvedTexture = t.resolved;
    const msaa = (this as any).msaa ?? 4;
    const useFxaa = !useTAA && msaa <= 1;
    if (useFxaa) {
      this.fullscreenPass(encoder, this.pipelines.gradeLdr, t.ldr.createView(), [
        { binding: 0, resource: resolvedTexture.createView() },
        { binding: 1, resource: this.linearSampler },
        { binding: 2, resource: { buffer: (this as any).gradeParamsBuffer } },
      ], tsWrites, 'grade');
      const swapView = this.context.getCurrentTexture().createView();
      this.fullscreenPass(encoder, this.pipelines.fxaa, swapView, [
        { binding: 0, resource: t.ldr.createView() },
        { binding: 1, resource: this.linearSampler },
        { binding: 2, resource: { buffer: paramsBuffer([1 / this.internalW, 1 / this.internalH, 0, 0]) } },
      ], tsWrites, 'fxaa');
    } else {
      const swapView = this.context.getCurrentTexture().createView();
      this.fullscreenPass(encoder, this.pipelines.grade, swapView, [
        { binding: 0, resource: resolvedTexture.createView() },
        { binding: 1, resource: this.linearSampler },
        { binding: 2, resource: { buffer: (this as any).gradeParamsBuffer } },
      ], tsWrites, 'grade');
    }
    if (useTAA) this.historyIndex = 1 - this.historyIndex;
  }

  private runAutoExposure(): void {
    const device = this.device;
    this.luminancePending = true;
    device.queue.writeBuffer(this.luminanceBuffer, 0, new Uint32Array([0, 0]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(this.pipelines.luminance);
    pass.setBindGroup(0, device.createBindGroup({
      layout: this.pipelines.luminance.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.targets.hdr.createView() },
        { binding: 1, resource: this.linearSampler },
        { binding: 2, resource: { buffer: this.luminanceBuffer } },
      ],
    }));
    pass.dispatchWorkgroups(4, 4);
    pass.end();
    encoder.copyBufferToBuffer(this.luminanceBuffer, 0, this.luminanceStaging, 0, 8);
    device.queue.submit([encoder.finish()]);
    this.luminanceStaging.mapAsync(GPUMapMode.READ).then(() => {
      const data = new Uint32Array(this.luminanceStaging.getMappedRange().slice(0));
      this.luminanceStaging.unmap();
      this.luminancePending = false;
      if (data[1] > 0) {
        const avgLog = data[0] / 1024 / data[1] - 10;
        const avgLum = Math.pow(2, avgLog);
        const target = Math.min(2.2, Math.max(0.45, 0.62 / Math.max(avgLum, 0.01)));
        this.autoExposureFactor += (target - this.autoExposureFactor) * 0.25;
      }
    }).catch(() => { this.luminancePending = false; });
  }

  private readTimestamps(count: number): void {
    const device = this.device;
    this.timestampPending = true;
    const encoder = device.createCommandEncoder();
    encoder.resolveQuerySet(this.timestampQuerySet, 0, count, this.timestampBuffer, 0);
    encoder.copyBufferToBuffer(this.timestampBuffer, 0, this.timestampStaging, 0, count * 8);
    device.queue.submit([encoder.finish()]);
    const names = [...this.timestampNames];
    this.timestampStaging.mapAsync(GPUMapMode.READ).then(() => {
      const data = new BigUint64Array(this.timestampStaging.getMappedRange().slice(0));
      this.timestampStaging.unmap();
      this.timestampPending = false;
      names.forEach((name, i) => {
        const begin = data[i * 2], end = data[i * 2 + 1];
        if (end > begin) this.state.passTimes[name] = Number(end - begin) / 1e6;
      });
    }).catch(() => { this.timestampPending = false; });
  }

  /** Resuelve cuando la cola GPU termina el trabajo enviado (capturas). */
  async whenIdle(): Promise<void> { await this.device?.queue?.onSubmittedWorkDone?.(); }
  getDiagnostics(): any {
    return {
      backend: 'webgpu',
      ready: this.ready,
      failed: this.failed,
      failureReason: this.failureReason,
      adapter: this.adapterInfo ? { vendor: this.adapterInfo.vendor, architecture: this.adapterInfo.architecture, device: this.adapterInfo.device, description: this.adapterInfo.description } : null,
      features: this.features,
      internalResolution: [this.internalW, this.internalH],
      dynamicScale: this.state.dynamicScale,
      gpuCulling: this.state.gpuCullingEnabled,
      materialReady: this.state.materialReady,
      msaa: (this as any).msaa,
      shadowSize: this.shadowSize,
      pointLightsMax: Math.min(MAX_LIGHTS, this.state.preset().maxPointLights),
      errors: [...this.state.errors],
      passTimesMs: { ...this.state.passTimes },
      drawCalls: this.state.stats.drawCalls,
      triangles: this.state.stats.triangles,
      fps: Math.round(this.state.stats.fps),
    };
  }

  dispose(): void {
    try { this.device?.destroy?.(); } catch { /* noop */ }
    this.ready = false;
  }
}
