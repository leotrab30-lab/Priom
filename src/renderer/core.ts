// Clases compatibles con PriomGL Apex 6 + tipos. Sin tocar DOM al importar.
import { mat4Compose, mat4Identity, mat4Multiply } from './pure.js';

export interface Vec3Like { x: number; y: number; z: number }
export interface ColorLike { r: number; g: number; b: number }
export interface QuatLike { x: number; y: number; z: number; w: number }
export interface Mat4Like { e: ArrayLike<number> }

export function priomMath(): any {
  const g = globalThis as any;
  if (!g.PriomMath) throw new Error('PriomGL: window.PriomMath no está cargado (debe cargarse antes que el renderizador)');
  return g.PriomMath;
}
function vec3(x = 0, y = 0, z = 0): any {
  const PM = (globalThis as any).PriomMath;
  if (PM?.Vec3) return new PM.Vec3(x, y, z);
  return { x, y, z, set(a: number, b: number, c: number) { this.x = a; this.y = b; this.z = c; return this; }, clone() { return vec3(this.x, this.y, this.z); } };
}
function quat(): any {
  const PM = (globalThis as any).PriomMath;
  if (PM?.Quat) return new PM.Quat(0, 0, 0, 1);
  return { x: 0, y: 0, z: 0, w: 1, setFromAxisAngle(ax: Vec3Like, ang: number) { const s = Math.sin(ang / 2); this.x = ax.x * s; this.y = ax.y * s; this.z = ax.z * s; this.w = Math.cos(ang / 2); return this; } };
}
function color(r = 1, g = 1, b = 1): any {
  const PM = (globalThis as any).PriomMath;
  if (PM?.Color) return new PM.Color(r, g, b);
  return { r, g, b, setRGB(a: number, b2: number, c: number) { this.r = a; this.g = b2; this.b = c; return this; }, clone() { return color(this.r, this.g, this.b); } };
}
export const _fallback = { vec3, quat, color };

let nextId = 1;

export class Geometry {
  id = nextId++;
  attributes: Record<string, { data: Float32Array; size: number }> = {};
  indices: Uint32Array | null = null;
  _version = 0;
  userData: Record<string, any> = {};
  setAttribute(name: string, data: Float32Array | number[], size: number): this {
    this.attributes[name] = { data: data instanceof Float32Array ? data : new Float32Array(data), size };
    this._version++;
    return this;
  }
  getAttribute(name: string) { return this.attributes[name]; }
  setIndex(index: Uint32Array | Uint16Array | number[] | null): this {
    this.indices = index == null ? null : (index instanceof Uint32Array ? index : new Uint32Array(index as any));
    this._version++;
    return this;
  }
  get vertexCount(): number {
    const p = this.attributes.position;
    return p ? Math.floor(p.data.length / p.size) : 0;
  }
  get indexCount(): number { return this.indices ? this.indices.length : this.vertexCount; }
  computeNormals(): this {
    const pos = this.attributes.position;
    if (!pos) return this;
    const n = this.vertexCount;
    const normals = new Float32Array(n * 3);
    const idx = this.indices;
    const triCount = Math.floor((idx ? idx.length : n) / 3);
    const p = pos.data;
    for (let t = 0; t < triCount; t++) {
      const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
      const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
      const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [a, b, c]) { normals[i * 3] += nx; normals[i * 3 + 1] += ny; normals[i * 3 + 2] += nz; }
    }
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
      normals[i * 3] /= l; normals[i * 3 + 1] /= l; normals[i * 3 + 2] /= l;
    }
    this.setAttribute('normal', normals, 3);
    return this;
  }
  toFlatShaded(): Geometry {
    const pos = this.attributes.position;
    if (!pos) return this;
    const idx = this.indices;
    const triCount = Math.floor((idx ? idx.length : this.vertexCount) / 3);
    const out = new Geometry();
    for (const [name, attr] of Object.entries(this.attributes)) {
      if (name === 'normal') continue;
      const data = new Float32Array(triCount * 3 * attr.size);
      for (let t = 0; t < triCount * 3; t++) {
        const src = idx ? idx[t] : t;
        data.set(attr.data.subarray(src * attr.size, src * attr.size + attr.size), t * attr.size);
      }
      out.setAttribute(name, data, attr.size);
    }
    out.computeNormals();
    return out;
  }
  boundingSphere(): { center: [number, number, number]; radius: number } {
    const pos = this.attributes.position;
    if (!pos) return { center: [0, 0, 0], radius: 1 };
    let minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9;
    const d = pos.data;
    for (let i = 0; i < d.length; i += pos.size) {
      minX = Math.min(minX, d[i]); maxX = Math.max(maxX, d[i]);
      minY = Math.min(minY, d[i + 1]); maxY = Math.max(maxY, d[i + 1]);
      minZ = Math.min(minZ, d[i + 2]); maxZ = Math.max(maxZ, d[i + 2]);
    }
    const c: [number, number, number] = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
    return { center: c, radius: Math.max(0.001, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2) };
  }
}

function buildGeometry(positions: number[], normals: number[], uvs: number[], indices: number[]): Geometry {
  const g = new Geometry();
  g.setAttribute('position', new Float32Array(positions), 3);
  g.setAttribute('normal', new Float32Array(normals), 3);
  g.setAttribute('uv', new Float32Array(uvs), 2);
  const n = positions.length / 3;
  g.setAttribute('color', new Float32Array(n * 3).fill(1), 3);
  g.setIndex(new Uint32Array(indices));
  return g;
}

export const Primitives = {
  plane(width = 1, height = 1, segX = 1, segY = 1): Geometry {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= segY; j++) for (let i = 0; i <= segX; i++) {
      pos.push((i / segX - 0.5) * width, 0, (j / segY - 0.5) * height);
      nor.push(0, 1, 0); uv.push(i / segX, j / segY);
    }
    for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    return buildGeometry(pos, nor, uv, idx);
  },
  box(w = 1, h = 1, d = 1): Geometry {
    const faces: [number[], number[][]][] = [
      [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
      [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
      [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
      [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
      [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
      [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
    ];
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    faces.forEach(([n, verts], f) => {
      verts.forEach((v, i) => {
        pos.push(v[0] * w / 2, v[1] * h / 2, v[2] * d / 2);
        nor.push(n[0], n[1], n[2]);
        uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0);
      });
      const a = f * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    });
    return buildGeometry(pos, nor, uv, idx);
  },
  sphere(radius = 1, widthSeg = 24, heightSeg = 16): Geometry {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= heightSeg; j++) {
      const v = j / heightSeg, phi = v * Math.PI;
      for (let i = 0; i <= widthSeg; i++) {
        const u = i / widthSeg, theta = u * Math.PI * 2;
        const x = -radius * Math.cos(theta) * Math.sin(phi);
        const y = radius * Math.cos(phi);
        const z = radius * Math.sin(theta) * Math.sin(phi);
        pos.push(x, y, z);
        const l = Math.hypot(x, y, z) || 1;
        nor.push(x / l, y / l, z / l); uv.push(u, 1 - v);
      }
    }
    for (let j = 0; j < heightSeg; j++) for (let i = 0; i < widthSeg; i++) {
      const a = j * (widthSeg + 1) + i, b = a + widthSeg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return buildGeometry(pos, nor, uv, idx);
  },
  cylinder(rTop = 0.5, rBottom = 0.5, height = 1, seg = 16): Geometry {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    const slope = (rBottom - rTop) / height;
    for (let j = 0; j <= 1; j++) {
      const r = j === 0 ? rBottom : rTop, y = (j - 0.5) * height;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg * Math.PI * 2, cx = Math.cos(t), sz = Math.sin(t);
        pos.push(cx * r, y, sz * r);
        const l = Math.hypot(cx, slope, sz);
        nor.push(cx / l, slope / l, sz / l); uv.push(i / seg, j);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = i, b = i + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    // tapas
    const addCap = (y: number, r: number, ny: number) => {
      const base = pos.length / 3;
      pos.push(0, y, 0); nor.push(0, ny, 0); uv.push(0.5, 0.5);
      for (let i = 0; i <= seg; i++) {
        const t = i / seg * Math.PI * 2;
        pos.push(Math.cos(t) * r, y, Math.sin(t) * r); nor.push(0, ny, 0);
        uv.push(0.5 + Math.cos(t) * 0.5, 0.5 + Math.sin(t) * 0.5);
      }
      for (let i = 0; i < seg; i++) {
        if (ny > 0) idx.push(base, base + 1 + i + 1, base + 1 + i);
        else idx.push(base, base + 1 + i, base + 1 + i + 1);
      }
    };
    addCap(height / 2, rTop, 1); addCap(-height / 2, rBottom, -1);
    return buildGeometry(pos, nor, uv, idx);
  },
  cone(radius = 0.5, height = 1, seg = 16): Geometry {
    return Primitives.cylinder(0.0001, radius, height, seg);
  },
};

// Apex 9: familias PBR reales (albedo+normal+roughness) cargadas desde
// assets/textures/<familia>_*.jpg; el orden inicial se conserva porque el
// shader de terreno/water usa índices fijos (soil 0, grass 1, rock 4, water 6).
export type TextureFamily = 'soil' | 'grass' | 'leaf' | 'bark' | 'rock' | 'fur' | 'water'
  | 'sand' | 'wood' | 'stonewall' | 'cobble' | 'brick' | 'metal' | 'marble'
  // Apex 10: tarjetas de follaje con alfa real (PNG) por especie + hierba.
  | 'oakcard' | 'birchcard' | 'pinecard' | 'grasscard';
export const TEXTURE_FAMILIES: TextureFamily[] = ['soil', 'grass', 'leaf', 'bark', 'rock', 'fur', 'water',
  'sand', 'wood', 'stonewall', 'cobble', 'brick', 'metal', 'marble',
  'oakcard', 'birchcard', 'pinecard', 'grasscard'];
/** Familias tarjeta: su albedo es PNG con alfa y se dibujan con alpha-test. */
export const ALPHA_CARD_FAMILIES = new Set<string>(['oakcard', 'birchcard', 'pinecard', 'grasscard']);

export interface MaterialOptions {
  albedo?: ColorLike; metallic?: number; roughness?: number; ao?: number;
  albedoMap?: any; normalMap?: any; roughnessMap?: any; metallicMap?: any; aoMap?: any;
  transparent?: boolean; opacity?: number; side?: 'front' | 'back' | 'double';
  shader?: 'pbr' | 'water' | 'terrain'; natureType?: string; textureFamily?: TextureFamily;
  clearcoat?: number; clearcoatRoughness?: number; sheen?: number; sheenColor?: ColorLike;
  subsurface?: number; emissive?: ColorLike; emissiveIntensity?: number;
  transmission?: number; ior?: number; normalStrength?: number; detailScale?: number;
  wetnessResponse?: number; windStrength?: number; vertexColors?: boolean;
  /** Apex 10: umbral alpha-test (0 = sin recorte); follaje tarjetas ~0.38. */
  alphaTest?: number;
  /** Apex 10: translucidez de hoja a contraluz (0..1). */
  translucency?: number;
}

export class Material {
  id = nextId++;
  albedo: ColorLike; metallic: number; roughness: number; ao: number;
  albedoMap: any = null; normalMap: any = null; roughnessMap: any = null; metallicMap: any = null; aoMap: any = null;
  transparent: boolean; opacity: number; side: 'front' | 'back' | 'double';
  shader: 'pbr' | 'water' | 'terrain'; natureType?: string; textureFamily?: TextureFamily;
  clearcoat: number; clearcoatRoughness: number; sheen: number; sheenColor: ColorLike;
  subsurface: number; emissive: ColorLike; emissiveIntensity: number;
  transmission: number; ior: number; normalStrength: number; detailScale: number;
  wetnessResponse: number; windStrength: number; vertexColors: boolean;
  alphaTest: number; translucency: number;
  userData: Record<string, any> = {};
  constructor(opts: MaterialOptions = {}) {
    this.albedo = opts.albedo ?? color(1, 1, 1);
    this.metallic = opts.metallic ?? 0;
    this.roughness = opts.roughness ?? 0.7;
    this.ao = opts.ao ?? 1;
    this.albedoMap = opts.albedoMap ?? null; this.normalMap = opts.normalMap ?? null;
    this.roughnessMap = opts.roughnessMap ?? null; this.metallicMap = opts.metallicMap ?? null; this.aoMap = opts.aoMap ?? null;
    this.transparent = opts.transparent ?? false;
    this.opacity = opts.opacity ?? 1;
    this.side = opts.side ?? 'front';
    this.shader = opts.shader ?? 'pbr';
    this.natureType = opts.natureType;
    this.textureFamily = opts.textureFamily;
    this.clearcoat = opts.clearcoat ?? 0;
    this.clearcoatRoughness = opts.clearcoatRoughness ?? 0.1;
    this.sheen = opts.sheen ?? 0;
    this.sheenColor = opts.sheenColor ?? color(1, 1, 1);
    this.subsurface = opts.subsurface ?? 0;
    this.emissive = opts.emissive ?? color(0, 0, 0);
    this.emissiveIntensity = opts.emissiveIntensity ?? 1;
    this.transmission = opts.transmission ?? 0;
    this.ior = opts.ior ?? 1.5;
    this.normalStrength = opts.normalStrength ?? 1;
    this.detailScale = opts.detailScale ?? 1;
    this.wetnessResponse = opts.wetnessResponse ?? 0;
    this.windStrength = opts.windStrength ?? 0;
    this.vertexColors = opts.vertexColors ?? true;
    this.alphaTest = opts.alphaTest ?? 0;
    this.translucency = opts.translucency ?? 0;
  }
  clone(): Material {
    const m = new Material(this as any);
    m.albedo = color(this.albedo.r, this.albedo.g, this.albedo.b);
    m.emissive = color(this.emissive.r, this.emissive.g, this.emissive.b);
    m.sheenColor = color(this.sheenColor.r, this.sheenColor.g, this.sheenColor.b);
    return m;
  }
}

export class AdvancedMaterial extends Material {
  private baseRoughness: number;
  private baseAlbedo: ColorLike;
  constructor(opts: MaterialOptions = {}) {
    super(opts);
    this.baseRoughness = this.roughness;
    this.baseAlbedo = color(this.albedo.r, this.albedo.g, this.albedo.b);
  }
  wet(amount: number): this {
    const a = Math.min(1, Math.max(0, amount)) * (this.wetnessResponse || 1);
    this.roughness = this.baseRoughness * (1 - 0.75 * a);
    const dark = 1 - 0.35 * a;
    this.albedo = color(this.baseAlbedo.r * dark, this.baseAlbedo.g * dark, this.baseAlbedo.b * dark);
    this.clearcoat = Math.max(this.clearcoat, a * 0.8);
    return this;
  }
}

function adv(opts: MaterialOptions): AdvancedMaterial { return new AdvancedMaterial(opts); }
export const AdvancedMaterials = {
  skin: () => adv({ albedo: color(0.76, 0.55, 0.44), roughness: 0.55, subsurface: 0.6, sheen: 0.2 }),
  fur: () => adv({ albedo: color(0.45, 0.36, 0.28), roughness: 0.95, sheen: 0.7, textureFamily: 'fur' }),
  wetStone: () => adv({ albedo: color(0.32, 0.34, 0.36), roughness: 0.35, clearcoat: 0.7, textureFamily: 'rock', wetnessResponse: 1 }),
  soil: () => adv({ albedo: color(0.36, 0.27, 0.18), roughness: 1, textureFamily: 'soil', wetnessResponse: 0.8 }),
  leaf: () => adv({ albedo: color(0.22, 0.45, 0.18), roughness: 0.8, subsurface: 0.5, textureFamily: 'leaf', windStrength: 0.4 }),
  snow: () => adv({ albedo: color(0.92, 0.95, 1.0), roughness: 0.55, sheen: 0.4, subsurface: 0.3 }),
  glass: () => adv({ albedo: color(0.9, 0.97, 1.0), roughness: 0.05, metallic: 0, transparent: true, opacity: 0.25, transmission: 0.9, ior: 1.5 }),
  brushedMetal: () => adv({ albedo: color(0.72, 0.74, 0.78), roughness: 0.35, metallic: 1 }),
  water: () => adv({ albedo: color(0.05, 0.23, 0.32), roughness: 0.08, transparent: true, opacity: 0.82, shader: 'water', textureFamily: 'water' }),
};

export const MaterialLibrary = {
  bark: (tint?: ColorLike) => new Material({ albedo: tint ?? color(1.12, 0.98, 0.86), roughness: 0.95, textureFamily: 'bark', natureType: 'bark', detailScale: 2 }),
  foliage: (variant = 0) => new Material({ albedo: [color(0.62, 1.22, 0.52), color(0.72, 1.32, 0.55), color(0.52, 1.12, 0.62)][variant % 3], roughness: 0.85, textureFamily: 'leaf', subsurface: 0.45, windStrength: 0.35, natureType: 'foliage', detailScale: 2.5 }),
  autumnFoliage: () => new Material({ albedo: color(0.72, 0.38, 0.12), roughness: 0.85, textureFamily: 'leaf', subsurface: 0.4, windStrength: 0.35 }),
  snowFoliage: () => new Material({ albedo: color(0.55, 0.68, 0.62), roughness: 0.8, textureFamily: 'leaf', subsurface: 0.3, windStrength: 0.2 }),
  stoneWorn: () => new Material({ albedo: color(1.05, 1.02, 0.98), roughness: 0.9, textureFamily: 'rock', detailScale: 1.6 }),
  stoneDark: () => new Material({ albedo: color(0.55, 0.56, 0.62), roughness: 0.85, textureFamily: 'rock', detailScale: 1.6 }),
  snowRock: () => new Material({ albedo: color(0.7, 0.74, 0.8), roughness: 0.75, textureFamily: 'rock' }),
  ice: () => new Material({ albedo: color(0.65, 0.82, 0.95), roughness: 0.12, transparent: true, opacity: 0.75, transmission: 0.6, ior: 1.31 }),
  gold: () => new Material({ albedo: color(1.0, 0.71, 0.29), roughness: 0.25, metallic: 1 }),
  emberGlow: () => new Material({ albedo: color(0.2, 0.05, 0.02), roughness: 0.9, emissive: color(1.0, 0.35, 0.08), emissiveIntensity: 3 }),
  moonstone: () => new Material({ albedo: color(0.75, 0.82, 0.95), roughness: 0.3, sheen: 0.8, subsurface: 0.4, emissive: color(0.2, 0.3, 0.55), emissiveIntensity: 0.6 }),
  furDeer: () => new Material({ albedo: color(1.05, 0.82, 0.62), roughness: 0.95, textureFamily: 'fur', sheen: 0.5 }),
  furWolf: () => new Material({ albedo: color(0.42, 0.43, 0.46), roughness: 0.95, textureFamily: 'fur', sheen: 0.5 }),
  furBear: () => new Material({ albedo: color(0.3, 0.22, 0.16), roughness: 0.97, textureFamily: 'fur', sheen: 0.4 }),
  woodPlanks: () => new Material({ albedo: color(1.08, 0.96, 0.84), roughness: 0.82, textureFamily: 'wood', detailScale: 1.5 }),
  stoneWall: () => new Material({ albedo: color(1.04, 1.0, 0.94), roughness: 0.92, textureFamily: 'stonewall', detailScale: 1.4 }),
  cobble: () => new Material({ albedo: color(1.02, 1.0, 0.96), roughness: 0.9, textureFamily: 'cobble', detailScale: 2 }),
  brick: () => new Material({ albedo: color(1.06, 0.94, 0.88), roughness: 0.9, textureFamily: 'brick', detailScale: 1.6 }),
  rustedMetal: () => new Material({ albedo: color(1.0, 0.96, 0.92), roughness: 0.62, metallic: 0.55, textureFamily: 'metal', detailScale: 1.4 }),
  marble: () => new Material({ albedo: color(1.06, 1.05, 1.04), roughness: 0.32, textureFamily: 'marble', detailScale: 1.2 }),
  sand: () => new Material({ albedo: color(1.05, 1.0, 0.92), roughness: 0.96, textureFamily: 'sand', detailScale: 3 }),
  grassGround: () => new Material({ albedo: color(0.96, 1.06, 0.86), roughness: 0.95, textureFamily: 'grass', detailScale: 3 }),
  // Apex 10: follaje de tarjetas con alfa real, doble cara, viento y
  // translucidez a contraluz. detailScale 1: la tarjeta es la textura entera.
  oakLeaves: () => new Material({ albedo: color(1.05, 1.1, 0.95), roughness: 0.85, textureFamily: 'oakcard', side: 'double', alphaTest: 0.30, translucency: 0.45, subsurface: 0.45, windStrength: 0.5, natureType: 'foliage-card', detailScale: 1, normalStrength: 0.25 }),
  birchLeaves: () => new Material({ albedo: color(1.1, 1.12, 0.9), roughness: 0.85, textureFamily: 'birchcard', side: 'double', alphaTest: 0.38, translucency: 0.7, subsurface: 0.5, windStrength: 0.6, natureType: 'foliage-card', detailScale: 1, normalStrength: 0.25 }),
  pineNeedles: () => new Material({ albedo: color(0.95, 1.05, 0.9), roughness: 0.9, textureFamily: 'pinecard', side: 'double', alphaTest: 0.3, translucency: 0.35, subsurface: 0.3, windStrength: 0.35, natureType: 'foliage-card', detailScale: 1, normalStrength: 0.25 }),
  grassBlades: () => new Material({ albedo: color(1.05, 1.1, 0.9), roughness: 0.9, textureFamily: 'grasscard', side: 'double', alphaTest: 0.35, translucency: 0.55, subsurface: 0.4, windStrength: 0.8, natureType: 'grass-card', detailScale: 1, normalStrength: 0.2 }),
  feather: () => new Material({ albedo: color(0.6, 0.55, 0.5), roughness: 0.9, textureFamily: 'fur', sheen: 0.8 }),
};

export class Object3D {
  id = nextId++;
  name = '';
  position: Vec3Like = vec3();
  rotation: QuatLike = quat();
  scale: Vec3Like = vec3(1, 1, 1);
  matrix: { e: Float32Array } = { e: mat4Identity() };
  matrixWorld: { e: Float32Array } = { e: mat4Identity() };
  parent: Object3D | null = null;
  children: Object3D[] = [];
  visible = true;
  userData: Record<string, any> = {};
  add(child: Object3D): this {
    if (child.parent) child.parent.remove(child);
    child.parent = this;
    this.children.push(child);
    return this;
  }
  remove(child: Object3D): this {
    const i = this.children.indexOf(child);
    if (i >= 0) { this.children.splice(i, 1); child.parent = null; }
    return this;
  }
  updateMatrix(): void {
    this.matrix.e = mat4Compose(this.position.x, this.position.y, this.position.z,
      this.rotation.x, this.rotation.y, this.rotation.z, this.rotation.w,
      this.scale.x, this.scale.y, this.scale.z);
  }
  updateMatrixWorld(force = false): void {
    this.updateMatrix();
    if (this.parent) this.matrixWorld.e = mat4Multiply(this.parent.matrixWorld.e, this.matrix.e);
    else this.matrixWorld.e = new Float32Array(this.matrix.e);
    for (const c of this.children) c.updateMatrixWorld(force);
  }
  traverse(fn: (o: Object3D) => void): void {
    fn(this);
    for (const c of this.children) c.traverse(fn);
  }
}

export class Mesh extends Object3D {
  geometry: Geometry; material: Material;
  castShadow = true; receiveShadow = true; frustumCulled = true;
  isMesh = true;
  constructor(geometry: Geometry, material: Material) {
    super();
    this.geometry = geometry; this.material = material;
  }
}

export class InstancedMesh extends Object3D {
  geometry: Geometry; material: Material;
  count = 0; maxInstances: number;
  instanceData: Float32Array;
  castShadow = true; receiveShadow = true; frustumCulled = true;
  isInstanced = true;
  _needsUpload = true;
  constructor(geometry: Geometry, material: Material, maxInstances: number) {
    super();
    this.geometry = geometry; this.material = material;
    this.maxInstances = maxInstances;
    this.instanceData = new Float32Array(maxInstances * 14);
    this.count = maxInstances;
  }
  setInstance(i: number, x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number, r: number, g: number, b: number, phase = 0): void {
    const o = i * 14;
    const half = rotY / 2;
    this.instanceData[o] = x; this.instanceData[o + 1] = y; this.instanceData[o + 2] = z;
    this.instanceData[o + 3] = 0; this.instanceData[o + 4] = Math.sin(half); this.instanceData[o + 5] = 0; this.instanceData[o + 6] = Math.cos(half);
    this.instanceData[o + 7] = sx; this.instanceData[o + 8] = sy; this.instanceData[o + 9] = sz;
    this.instanceData[o + 10] = r; this.instanceData[o + 11] = g; this.instanceData[o + 12] = b;
    this.instanceData[o + 13] = phase;
    this._needsUpload = true;
  }
}

export class DirectionalLight {
  color: ColorLike; intensity: number; direction: Vec3Like;
  castShadow = true; shadowMapSize = 2048; cascades = 4;
  cascadeSplits: number[] = [12, 35, 90, 260];
  constructor(colorIn: ColorLike = color(1, 0.95, 0.88), intensity = 3, direction: Vec3Like = vec3(-0.5, -1, -0.35)) {
    this.color = colorIn; this.intensity = intensity;
    const l = Math.hypot(direction.x, direction.y, direction.z) || 1;
    this.direction = vec3(direction.x / l, direction.y / l, direction.z / l);
  }
}

export interface PointLightLike { position: Vec3Like; color: ColorLike; intensity: number; radius: number }

/** Entorno HDRI real: cielo equirect + IBL por armónicos esféricos L2
 *  derivados del HDRI (ver ASSETS.md). rotation alinea el sol del HDRI. */
export interface SceneEnvironment {
  url?: string;
  rotation?: number;
  strength?: number;
  /** 9 coeficientes SH RGB (base real: 1, y, x, z, xy, yz, 3z²-1, xz, x²-y²). */
  sh?: number[][];
  /** Azimut del sol dentro del HDRI (rad), para alinear con la escena. */
  sunAzimuth?: number;
}
export class Scene extends Object3D {
  environment: SceneEnvironment | null = null;
  background: ColorLike = color(0.14, 0.36, 0.76);
  fogColor: ColorLike = color(0.70, 0.68, 0.64);
  // Con la fórmula exp2 del shader (factor 90), 0.00055 da ~5 % de niebla
  // a 45 m y ~20 % a 95 m: atmósfera sutil, no un velo. El valor anterior
  // (0.0035) tapaba el 76 % a solo 70 m.
  fogDensity = 0.00055;
  ambientColor: ColorLike = color(0.28, 0.40, 0.60);
  ambientIntensity = 0.5;
  sun: DirectionalLight = new DirectionalLight();
  pointLights: PointLightLike[] = [];
  weather: any = null;
  wind: Vec3Like | null = null;
  windStrength = 0;
  waterLevel: number | null = null;
  environmentIntensity = 1;
}

export class PerspectiveCamera extends Object3D {
  fov: number; aspect: number; near: number; far: number;
  projectionMatrix: { e: Float32Array } = { e: mat4Identity() };
  viewMatrix: { e: Float32Array } = { e: mat4Identity() };
  private target: Vec3Like = vec3(0, 0, -1);
  constructor(fov = 60, aspect = 1, near = 0.1, far = 1000) {
    super();
    this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
    this.updateProjection();
    this.updateView();
  }
  updateProjection(): void {
    const f = 1 / Math.tan((this.fov * Math.PI / 180) / 2);
    const e = new Float32Array(16);
    e[0] = f / this.aspect; e[5] = f;
    e[10] = (this.far + this.near) / (this.near - this.far);
    e[11] = -1;
    e[14] = (2 * this.far * this.near) / (this.near - this.far);
    this.projectionMatrix.e = e;
  }
  lookAt(target: Vec3Like): void {
    this.target = vec3(target.x, target.y, target.z);
    this.updateView();
  }
  updateView(): void {
    const eye = this.position, t = this.target;
    let zx = eye.x - t.x, zy = eye.y - t.y, zz = eye.z - t.z;
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    // x = up × z
    let xx = 1 * zz - 0 * zy, xy = 0 * zx - 0 * zz, xz = 0 * zy - 1 * zx;
    // up=(0,1,0): x = (up.y*z.z - up.z*z.y, up.z*z.x - up.x*z.z, up.x*z.y - up.y*z.x) = (zz, 0, -zx)
    xx = zz; xy = 0; xz = -zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const e = new Float32Array(16);
    e[0] = xx; e[1] = yx; e[2] = zx; e[3] = 0;
    e[4] = xy; e[5] = yy; e[6] = zy; e[7] = 0;
    e[8] = xz; e[9] = yz; e[10] = zz; e[11] = 0;
    e[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
    e[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
    e[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
    e[15] = 1;
    this.viewMatrix.e = e;
  }
  getForward(): Vec3Like {
    const e = this.viewMatrix.e;
    return vec3(-e[2], -e[6], -e[10]);
  }
}

export const GeometryMerger = {
  merge(items: { geometry: Geometry; matrix?: ArrayLike<number>; color?: ColorLike }[]): Geometry {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    let base = 0;
    for (const item of items) {
      const g = item.geometry;
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
      if (!p) continue;
      const m = item.matrix;
      const count = g.vertexCount;
      for (let i = 0; i < count; i++) {
        let x = p.data[i * 3], y = p.data[i * 3 + 1], z = p.data[i * 3 + 2];
        let nx = n ? n.data[i * 3] : 0, ny = n ? n.data[i * 3 + 1] : 1, nz = n ? n.data[i * 3 + 2] : 0;
        if (m) {
          const tx = m[0] * x + m[4] * y + m[8] * z + m[12];
          const ty = m[1] * x + m[5] * y + m[9] * z + m[13];
          const tz = m[2] * x + m[6] * y + m[10] * z + m[14];
          const tnx = m[0] * nx + m[4] * ny + m[8] * nz;
          const tny = m[1] * nx + m[5] * ny + m[9] * nz;
          const tnz = m[2] * nx + m[6] * ny + m[10] * nz;
          x = tx; y = ty; z = tz;
          const l = Math.hypot(tnx, tny, tnz) || 1;
          nx = tnx / l; ny = tny / l; nz = tnz / l;
        }
        pos.push(x, y, z); nor.push(nx, ny, nz);
        uv.push(u ? u.data[i * 2] : 0, u ? u.data[i * 2 + 1] : 0);
        const cc = item.color;
        col.push(cc ? cc.r : (c ? c.data[i * 3] : 1), cc ? cc.g : (c ? c.data[i * 3 + 1] : 1), cc ? cc.b : (c ? c.data[i * 3 + 2] : 1));
      }
      if (g.indices) for (let i = 0; i < g.indices.length; i++) idx.push(base + g.indices[i]);
      else for (let i = 0; i < count; i++) idx.push(base + i);
      base += count;
    }
    const out = new Geometry();
    out.setAttribute('position', new Float32Array(pos), 3);
    out.setAttribute('normal', new Float32Array(nor), 3);
    out.setAttribute('uv', new Float32Array(uv), 2);
    out.setAttribute('color', new Float32Array(col), 3);
    out.setIndex(new Uint32Array(idx));
    return out;
  },
};
