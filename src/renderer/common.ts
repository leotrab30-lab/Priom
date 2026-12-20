// Estado compartido, recolección de escena, cascadas y texturas procedurales.
import { TEXTURE_FAMILIES, ALPHA_CARD_FAMILIES } from './core.js';
import { frustumPlanes, mat4Invert, mat4Multiply } from './pure.js';

export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export interface RendererOptions {
  backend?: 'auto' | 'webgpu' | 'webgl2';
  quality?: QualityTier;
  tier?: string;
  mobile?: boolean;
  maxPixelRatio?: number;
  exposure?: number;
  gpuCulling?: boolean;
  msaa?: number;
  dynamicResolution?: boolean;
  taa?: boolean;
  autoExposure?: boolean;
  materialAssetBase?: string | null;
  /** Apex 9: mapa familia -> basename en <base>/textures/<basename>_albedo.jpg */
  textureAssets?: Record<string, string>;
  familyTextureSize?: number;
  saturation?: number;
  vignette?: number;
  contrast?: number;
  tonemap?: 'agx' | 'aces';
  antialias?: boolean;
  /** Apex 10: objetivo de fps del gobernador de resolución dinámica. */
  targetFps?: number;
  /** Apex 10: URL del cielo HDRI equirect (o null para cielo analítico). */
  environmentUrl?: string | null;
}

export interface TierPreset {
  msaa: number; shadowSize: number; cascades: number; ssao: boolean; bloomMips: number;
  taa: boolean; godRays: boolean; maxPixelRatio: number; maxPointLights: number;
  /** Apex 10: presupuestos reales por calidad (densidad de follaje/hierba
   *  y techo de triángulos de la demostración; el motor los aplica). */
  foliageDensity: number; grassDensity: number; triangleBudget: number;
}
export const TIERS: Record<QualityTier, TierPreset> = {
  low: { msaa: 1, shadowSize: 1024, cascades: 2, ssao: false, bloomMips: 3, taa: false, godRays: false, maxPixelRatio: 1, maxPointLights: 64, foliageDensity: 0.45, grassDensity: 0.25, triangleBudget: 350000 },
  medium: { msaa: 1, shadowSize: 1024, cascades: 4, ssao: true, bloomMips: 4, taa: true, godRays: true, maxPixelRatio: 1.5, maxPointLights: 128, foliageDensity: 0.75, grassDensity: 0.6, triangleBudget: 750000 },
  high: { msaa: 4, shadowSize: 2048, cascades: 4, ssao: true, bloomMips: 5, taa: true, godRays: true, maxPixelRatio: 2, maxPointLights: 256, foliageDensity: 1, grassDensity: 1, triangleBudget: 1400000 },
  ultra: { msaa: 4, shadowSize: 4096, cascades: 4, ssao: true, bloomMips: 6, taa: true, godRays: true, maxPixelRatio: 2, maxPointLights: 256, foliageDensity: 1, grassDensity: 1.6, triangleBudget: 2600000 },
};

export class SharedState {
  exposure = 1.0;
  time = 0;
  ssaoEnabled = true;
  bloomEnabled = true;
  godRaysEnabled = true;
  useNeuralTonemap = false; // compat: mapea a AgX (no hay red neuronal)
  tonemap: 'agx' | 'aces' = 'agx';
  gpuCullingEnabled = true;
  shadowCascadeScale = 1.0;
  isMobile = false;
  tier: string = 'high';
  quality: QualityTier = 'high';
  pixelRatio = 1;
  maxPixelRatio = 2;
  width = 0;
  height = 0;
  dynamicResolution = true;
  taaEnabled = true;
  autoExposure = false;
  vignette = 0.32;
  saturation = 1.14;
  contrast = 1.06;
  temperature = 0.15;
  tint = 0;
  gamma = 1.0;
  bloomStrength = 0.28;
  grain = 0.035; // Apex 10: grano fílmico sutil
  aoStrength = 0.85;
  godRayStrength = 0.10;
  stats = { drawCalls: 0, triangles: 0, frameMs: 0, fps: 0 };
  dynamicScale = 1;
  /** Apex 10: objetivo fps configurable + escala externa de Trinity
   *  (gobernador de calidad) que multiplica al gobernador interno. */
  targetFps = 60;
  externalScale = 1;
  environmentUrl: string | null = null;
  passTimes: Record<string, number> = {};
  errors: string[] = [];
  materialReady = false;
  // Apex 8 Trinity: plan de muestras de Abel (extra por píxel, media res)
  aiEnabled = true;
  aiDenoise = true;
  aiPlan: { extra: Uint8Array; width: number; height: number; version: number } | null = null;
  applyOptions(opts: RendererOptions): void {
    if (opts.mobile !== undefined) this.isMobile = opts.mobile;
    if (opts.quality) this.quality = opts.quality;
    else if (opts.tier) {
      const t = String(opts.tier).toLowerCase();
      if (t.includes('low') || t.includes('bajo')) this.quality = 'low';
      else if (t.includes('med')) this.quality = 'medium';
      else if (t.includes('ultra')) this.quality = 'ultra';
      else if (t.includes('high') || t.includes('alto')) this.quality = 'high';
      this.tier = opts.tier;
    } else if (this.isMobile) this.quality = 'medium';
    this.tier = this.quality;
    const preset = TIERS[this.quality];
    this.maxPixelRatio = opts.maxPixelRatio ?? preset.maxPixelRatio;
    if (opts.exposure !== undefined) this.exposure = opts.exposure;
    if (opts.gpuCulling !== undefined) this.gpuCullingEnabled = opts.gpuCulling;
    if (opts.dynamicResolution !== undefined) this.dynamicResolution = opts.dynamicResolution;
    this.taaEnabled = opts.taa ?? preset.taa;
    if (this.isMobile && opts.taa === undefined) this.taaEnabled = false;
    if (opts.autoExposure !== undefined) this.autoExposure = opts.autoExposure;
    if (opts.saturation !== undefined) this.saturation = opts.saturation;
    if (opts.vignette !== undefined) this.vignette = opts.vignette;
    if (opts.contrast !== undefined) this.contrast = opts.contrast;
    if (opts.tonemap !== undefined) this.tonemap = opts.tonemap;
    if (opts.targetFps !== undefined) this.targetFps = Math.max(10, Math.min(240, opts.targetFps));
    if (opts.environmentUrl !== undefined) this.environmentUrl = opts.environmentUrl;
    this.ssaoEnabled = preset.ssao;
    this.godRaysEnabled = preset.godRays;
  }
  preset(): TierPreset { return TIERS[this.quality]; }
}

export interface DrawItem {
  obj: any;
  geometry: any;
  material: any;
  instanced: boolean;
  distance: number;
}
export function collectScene(scene: any, cameraPos: { x: number; y: number; z: number }): { opaque: DrawItem[]; transparent: DrawItem[] } {
  const opaque: DrawItem[] = [];
  const transparent: DrawItem[] = [];
  const visit = (obj: any) => {
    if (!obj || obj.visible === false) return;
    if (obj.geometry && obj.material) {
      const mw = obj.matrixWorld?.e;
      const px = mw ? mw[12] : (obj.position?.x ?? 0);
      const py = mw ? mw[13] : (obj.position?.y ?? 0);
      const pz = mw ? mw[14] : (obj.position?.z ?? 0);
      const dist = Math.hypot(px - cameraPos.x, py - cameraPos.y, pz - cameraPos.z);
      const item: DrawItem = { obj, geometry: obj.geometry, material: obj.material, instanced: !!obj.isInstanced, distance: dist };
      if (obj.material.transparent || (obj.material.opacity !== undefined && obj.material.opacity < 0.999)) transparent.push(item);
      else opaque.push(item);
    }
    const children = obj.children ?? [];
    for (const c of children) visit(c);
  };
  visit(scene);
  opaque.sort((a, b) => a.distance - b.distance);
  transparent.sort((a, b) => b.distance - a.distance);
  return { opaque, transparent };
}

export function prepareScene(scene: any, camera: any): void {
  if (scene?.updateMatrixWorld) scene.updateMatrixWorld(true);
  if (camera?.updateProjection) camera.updateProjection();
  if (camera?.updateView) camera.updateView();
}

// Convierte proyección estilo OpenGL (NDC z -1..1, la del motor) a WebGPU (0..1).
export function glToWebGPUProjection(e: ArrayLike<number>): Float32Array {
  const o = new Float32Array(e as any);
  o[2] = 0.5 * e[2] + 0.5 * e[3];
  o[6] = 0.5 * e[6] + 0.5 * e[7];
  o[10] = 0.5 * e[10] + 0.5 * e[11];
  o[14] = 0.5 * e[14] + 0.5 * e[15];
  return o;
}

export interface CascadeData { vp: Float32Array; split: number }
export function computeCascades(scene: any, camera: any, view: ArrayLike<number>, projGL: ArrayLike<number>, cascadeScale: number, count: number): CascadeData[] {
  const sun = scene?.sun;
  const splitsIn: number[] = sun?.cascadeSplits ?? [12, 35, 90, 260];
  const near = camera?.near ?? 0.1;
  const far = camera?.far ?? 1000;
  const invView = mat4Invert(view);
  const tanY = 1 / (projGL[5] || 1);
  const tanX = 1 / (projGL[0] || 1);
  const dir = sun?.direction ?? { x: -0.5, y: -1, z: -0.35 };
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const L = [dir.x / dl, dir.y / dl, dir.z / dl];
  // base ortonormal de la luz
  const up = Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let rx = up[1] * L[2] - up[2] * L[1], ry = up[2] * L[0] - up[0] * L[2], rz = up[0] * L[1] - up[1] * L[0];
  const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
  const ux = L[1] * rz - L[2] * ry, uy = L[2] * rx - L[0] * rz, uz = L[0] * ry - L[1] * rx;
  const out: CascadeData[] = [];
  let prev = near;
  for (let c = 0; c < 4; c++) {
    const split = Math.min(far, (splitsIn[Math.min(c, splitsIn.length - 1)] ?? far) * cascadeScale);
    const d0 = c === 0 ? near : prev;
    const d1 = Math.max(split, d0 + 0.1);
    prev = split;
    if (c >= count) { out.push({ vp: out.length ? out[out.length - 1].vp : new Float32Array(16), split }); continue; }
    // esquinas del frustum entre d0 y d1 en mundo
    const corners: number[][] = [];
    for (const d of [d0, d1]) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const vx = sx * tanX * d, vy = sy * tanY * d, vz = -d;
        corners.push([
          invView[0] * vx + invView[4] * vy + invView[8] * vz + invView[12],
          invView[1] * vx + invView[5] * vy + invView[9] * vz + invView[13],
          invView[2] * vx + invView[6] * vy + invView[10] * vz + invView[14],
        ]);
      }
    }
    const center = [0, 0, 0];
    corners.forEach(p => { center[0] += p[0] / 8; center[1] += p[1] / 8; center[2] += p[2] / 8; });
    let radius = 0;
    corners.forEach(p => { radius = Math.max(radius, Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2])); });
    radius = Math.max(radius, 1);
    // snap al texel para evitar shimmer (aprox. con tamaño 2048)
    const eye = [center[0] - L[0] * radius * 2, center[1] - L[1] * radius * 2, center[2] - L[2] * radius * 2];
    const viewM = new Float32Array(16);
    // filas: right, up, -L? Cámara luz mira en dirección L: z_cam = -L
    viewM[0] = rx; viewM[1] = ux; viewM[2] = -L[0]; viewM[3] = 0;
    viewM[4] = ry; viewM[5] = uy; viewM[6] = -L[1]; viewM[7] = 0;
    viewM[8] = rz; viewM[9] = uz; viewM[10] = -L[2]; viewM[11] = 0;
    viewM[12] = -(rx * eye[0] + ry * eye[1] + rz * eye[2]);
    viewM[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
    viewM[14] = -(-L[0] * eye[0] - L[1] * eye[1] - L[2] * eye[2]);
    viewM[15] = 1;
    const ortho = new Float32Array(16);
    ortho[0] = 1 / radius; ortho[5] = 1 / radius;
    const zNear = 0, zFar = radius * 4;
    ortho[10] = -1 / (zFar - zNear); // WebGPU z 0..1
    ortho[14] = -zNear / (zFar - zNear);
    ortho[15] = 1;
    out.push({ vp: mat4Multiply(ortho, viewM), split });
  }
  return out;
}

export function weatherParams(scene: any): { cloud: number; rain: number } {
  const w = scene?.weather;
  if (!w) return { cloud: 0.45, rain: 0 };
  if (typeof w === 'string') {
    const s = w.toLowerCase();
    if (s.includes('rain') || s.includes('lluvia') || s.includes('storm') || s.includes('tormenta')) return { cloud: 0.9, rain: 0.8 };
    if (s.includes('cloud') || s.includes('nublado')) return { cloud: 0.75, rain: 0 };
    if (s.includes('snow') || s.includes('nieve')) return { cloud: 0.8, rain: 0.4 };
    if (s.includes('clear') || s.includes('despejado')) return { cloud: 0.15, rain: 0 };
    return { cloud: 0.45, rain: 0 };
  }
  return { cloud: w.cloudCover ?? w.clouds ?? 0.45, rain: w.rain ?? w.precipitation ?? 0 };
}

// --- texturas procedurales por familia (fallback inmediato, deterministas) ---
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const FAMILY_TINTS: Record<string, [number, number, number]> = {
  soil: [0.42, 0.32, 0.2], grass: [0.3, 0.52, 0.16], leaf: [0.24, 0.5, 0.18],
  bark: [0.4, 0.29, 0.19], rock: [0.5, 0.48, 0.45], fur: [0.5, 0.4, 0.3],
  water: [0.35, 0.55, 0.65], sand: [0.78, 0.69, 0.5], wood: [0.55, 0.4, 0.26],
  stonewall: [0.55, 0.52, 0.47], cobble: [0.52, 0.5, 0.48], brick: [0.58, 0.3, 0.22],
  metal: [0.5, 0.48, 0.46], marble: [0.85, 0.86, 0.88],
  oakcard: [0.2, 0.42, 0.14], birchcard: [0.32, 0.5, 0.18],
  pinecard: [0.12, 0.3, 0.14], grasscard: [0.26, 0.48, 0.16],
};
function familyHeight(family: string, n: ((x: number, y: number) => number)[]): (u: number, v: number) => number {
  const [n1, n2, n3, n4] = n;
  switch (family) {
    case 'bark': return (u, v) => 0.5 + 0.5 * Math.sin((u * 26 + n2(u, v) * 3.2) * Math.PI) * 0.6 + (n3(u, v) - 0.5) * 0.5;
    case 'grass': return (u, v) => 0.45 + n3(u * 0.4, v * 3) * 0.55 + (n4(u, v) - 0.5) * 0.3;
    case 'leaf': return (u, v) => 0.35 + n2(u, v) * 0.45 + n3(u, v) * 0.35;
    case 'rock': case 'stonewall': case 'cobble': return (u, v) => 0.25 + Math.abs(n2(u, v) - 0.5) * 1.1 + (n3(u, v) - 0.5) * 0.45;
    case 'fur': return (u, v) => 0.5 + Math.sin(u * 60 + v * 8 + n3(u, v) * 6) * 0.22 + (n4(u, v) - 0.5) * 0.35;
    case 'water': return (u, v) => 0.5 + 0.28 * Math.sin((u * 9 + n2(u, v) * 2.4) * Math.PI * 2) * Math.cos((v * 7 + n2(v, u) * 2) * Math.PI * 2) + (n3(u, v) - 0.5) * 0.25;
    case 'wood': return (u, v) => 0.5 + 0.4 * Math.sin((v * 18 + n2(u, v) * 2.2) * Math.PI) + (n3(u, v) - 0.5) * 0.3;
    case 'brick': return (u, v) => { const row = Math.floor(v * 8); const bx = (u * 4 + (row % 2) * 0.5) % 1; const by = (v * 8) % 1; return (bx < 0.06 || by < 0.1) ? 0.25 : 0.65 + (n3(u, v) - 0.5) * 0.3; };
    case 'sand': return (u, v) => 0.5 + (n4(u, v) - 0.5) * 0.5 + Math.sin((u * 14 + v * 4) * Math.PI) * 0.08;
    case 'marble': return (u, v) => 0.75 + Math.sin((u * 3 + n1(u, v) * 4) * Math.PI) * 0.12;
    case 'metal': return (u, v) => 0.45 + n3(u, v) * 0.4;
    default: return (u, v) => 0.3 + n1(u, v) * 0.4 + n3(u, v) * 0.4; // soil
  }
}
function familyNoise(family: string) {
  const rand = mulberry32(1234 + TEXTURE_FAMILIES.indexOf(family as any) * 777);
  const grid = (cells: number) => {
    const g = new Float32Array((cells + 1) * (cells + 1));
    for (let i = 0; i < g.length; i++) g[i] = rand();
    return (x: number, y: number) => {
      const fx = x * cells, fy = y * cells;
      const ix = Math.floor(fx) % cells, iy = Math.floor(fy) % cells;
      const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (a: number, b: number) => g[((b % cells) * (cells + 1)) + (a % cells)];
      return at(ix, iy) * (1 - sx) * (1 - sy) + at(ix + 1, iy) * sx * (1 - sy) + at(ix, iy + 1) * (1 - sx) * sy + at(ix + 1, iy + 1) * sx * sy;
    };
  };
  return [grid(6), grid(14), grid(34), grid(72)];
}
/** Albedo procedural coloreado (fallback si no hay asset real). Bytes sRGB. */
function upscaleNearest(src: Uint8ClampedArray, srcSize: number, size: number): Uint8ClampedArray {
  if (srcSize === size) return src;
  const out = new Uint8ClampedArray(size * size * 4);
  const ratio = srcSize / size;
  for (let y = 0; y < size; y++) {
    const sy = Math.min(srcSize - 1, Math.floor(y * ratio));
    for (let x = 0; x < size; x++) {
      const sx = Math.min(srcSize - 1, Math.floor(x * ratio));
      const si = (sy * srcSize + sx) * 4, di = (y * size + x) * 4;
      out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
    }
  }
  return out;
}
export function proceduralFamilyData(family: string, size = 256): Uint8ClampedArray {
  // El fallback se calcula a 256 máx. y se amplía: es transitorio hasta que
  // llega el asset real y no debe costar segundos de CPU al arrancar.
  if (size > 256) return upscaleNearest(proceduralFamilyData(family, 256), 256, size);
  const hAt = familyHeight(family, familyNoise(family));
  const tint = FAMILY_TINTS[family] ?? [0.6, 0.6, 0.6];
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const h = Math.max(0.15, Math.min(1.2, hAt(x / size, y / size)));
    const i = (y * size + x) * 4;
    // tinte en sRGB aproximado: raíz para compensar la decodificación sRGB
    data[i] = Math.round(255 * Math.min(1, Math.sqrt(tint[0]) * (0.45 + h * 0.85)));
    data[i + 1] = Math.round(255 * Math.min(1, Math.sqrt(tint[1]) * (0.45 + h * 0.85)));
    data[i + 2] = Math.round(255 * Math.min(1, Math.sqrt(tint[2]) * (0.45 + h * 0.85)));
    data[i + 3] = 255;
    // Apex 10: fallback de tarjetas con alfa en racimos (el alpha-test
    // funciona antes de que llegue el PNG real y sin assets).
    if (ALPHA_CARD_FAMILIES.has(family)) {
      const u = x / size, v = y / size;
      const dx = u - 0.5, dy = v - 0.5;
      const cluster = hAt(u * 3.1, v * 3.1) * 0.65 + hAt(u * 7.3, v * 7.3) * 0.35;
      const inside = family === 'grasscard'
        ? (v > 0.25 && cluster > 0.42)
        : (dx * dx + dy * dy < 0.21 && cluster > 0.40);
      data[i + 3] = inside ? 255 : 0;
    }
  }
  return data;
}
/** Normal (RGB) + roughness (A) procedural derivado de la altura. */
export function proceduralFamilyNormalRough(family: string, size = 256): Uint8ClampedArray {
  if (size > 256) return upscaleNearest(proceduralFamilyNormalRough(family, 256), 256, size);
  const hAt = familyHeight(family, familyNoise(family));
  const rough = family === 'water' ? 0.08 : family === 'marble' ? 0.3 : family === 'metal' ? 0.5 : 0.92;
  const data = new Uint8ClampedArray(size * size * 4);
  const e = 1 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const dx = (hAt((u + e) % 1, v) - hAt((u - e + 1) % 1, v)) * 1.6;
    const dy = (hAt(u, (v + e) % 1) - hAt(u, (v - e + 1) % 1)) * 1.6;
    const inv = 1 / Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
    data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
    data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
    data[i + 3] = Math.round(rough * 255);
  }
  return data;
}

/** Downsample 2x2 en CPU para subir mipmaps sin pases GPU (SwiftShader). */
export function downsampleRGBA(data: Uint8ClampedArray, size: number): { data: Uint8ClampedArray; size: number } {
  const half = Math.max(1, size >> 1);
  const out = new Uint8ClampedArray(half * half * 4);
  for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
    const di = (y * half + x) * 4;
    for (let c = 0; c < 4; c++) {
      const i00 = ((y * 2) * size + x * 2) * 4 + c;
      out[di + c] = (data[i00] + data[i00 + 4] + data[i00 + size * 4] + data[i00 + size * 4 + 4]) >> 2;
    }
  }
  return { data: out, size: half };
}
/** Familias con asset PBR real en assets/textures/ (fur y water quedan
 *  procedurales a propósito; pedirlas daría 404 en consola). */
export const REAL_TEXTURE_FAMILIES = new Set([
  'soil', 'grass', 'leaf', 'bark', 'rock', 'sand', 'wood',
  'stonewall', 'cobble', 'brick', 'metal', 'marble',
  'oakcard', 'birchcard', 'pinecard', 'grasscard',
]);
/** Apex 9: carga PBR real de una familia desde <base>/textures/. Devuelve
 *  bitmaps redimensionados a size y el normal+rough empaquetado en RGBA. */
export interface FamilyPBR { albedo: ImageBitmap; albedoData: Uint8ClampedArray; normalRough: Uint8ClampedArray; size: number }
export async function loadFamilyPBR(base: string, basename: string, size: number): Promise<FamilyPBR | null> {
  const root = base.replace(/\/$/, '');
  const fetchBitmap = async (suffix: string): Promise<ImageBitmap | null> => {
    try {
      // Apex 10: el albedo de tarjetas es PNG con alfa; el resto JPG.
      const ext = suffix === 'albedo' && ALPHA_CARD_FAMILIES.has(basename) ? 'png' : 'jpg';
      const res = await fetch(`${root}/textures/${basename}_${suffix}.${ext}`);
      if (!res.ok) return null;
      return await createImageBitmap(await res.blob(), { resizeWidth: size, resizeHeight: size });
    } catch { return null; }
  };
  const [albedo, normal, rough] = await Promise.all([fetchBitmap('albedo'), fetchBitmap('normal'), fetchBitmap('rough')]);
  if (!albedo) return null;
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size)
    : Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = (canvas as any).getContext('2d') as CanvasRenderingContext2D;
  if (normal) ctx.drawImage(normal as any, 0, 0, size, size);
  else { ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, size, size); }
  const img = ctx.getImageData(0, 0, size, size);
  if (rough) {
    ctx.drawImage(rough as any, 0, 0, size, size);
    const rImg = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = rImg.data[i];
  } else {
    for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = 235;
  }
  ctx.drawImage(albedo as any, 0, 0, size, size);
  const albedoData = ctx.getImageData(0, 0, size, size).data;
  return { albedo, albedoData, normalRough: img.data, size };
}

export function familyIndex(material: any): number {
  const f = material?.textureFamily;
  if (!f) return -1;
  const i = TEXTURE_FAMILIES.indexOf(f);
  return i >= 0 ? i : -1;
}
export function shaderType(material: any): number {
  if (material?.shader === 'water') return 1;
  if (material?.shader === 'terrain' || material?.userData?.generator) return 2;
  return 0;
}
export { frustumPlanes };
