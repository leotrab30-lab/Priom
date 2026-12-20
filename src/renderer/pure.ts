// Funciones puras (sin DOM ni GPU): testeables en Node.

export function halton(index: number, base: number): number {
  let f = 1, r = 0, i = index;
  while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); }
  return r;
}

export function acesTonemap(x: number): number {
  if (x <= 0) return 0;
  const v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return Math.min(1, Math.max(0, v));
}

// Aproximación AgX (curva sigmoide sobre log2, estilo Blender AgX simplificado).
export function agxTonemap(x: number): number {
  if (x <= 0) return 0;
  const minEv = -12.47393, maxEv = 4.026069;
  let t = Math.log2(x);
  t = Math.min(maxEv, Math.max(minEv, t));
  t = (t - minEv) / (maxEv - minEv);
  // sigmoide polinómica de AgX
  const t2 = t * t, t4 = t2 * t2;
  const v = 15.5 * t4 * t2 - 40.14 * t4 * t + 31.96 * t4 - 6.868 * t2 * t + 0.4298 * t2 + 0.1191 * t - 0.00232;
  return Math.min(1, Math.max(0, v));
}

export interface SplatWeights { grass: number; rock: number; sand: number; snow: number }
export function terrainSplat(height: number, slope: number, moisture: number): SplatWeights {
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // height normalizada 0..1 (0 = nivel del agua, 1 = cima), slope 0..1
  let sand = 1 - smooth(0.02, 0.12, height);
  let rock = smooth(0.35, 0.65, slope);
  let snow = smooth(0.55, 0.85, height) * (1 - smooth(0.25, 0.55, slope));
  let grass = clamp01(1 - sand - rock - snow) * (0.55 + 0.45 * clamp01(moisture));
  const dry = clamp01(1 - sand - rock - snow) - grass;
  sand += dry * 0.7; rock += dry * 0.3;
  const sum = grass + rock + sand + snow || 1;
  return { grass: grass / sum, rock: rock / sum, sand: sand / sum, snow: snow / sum };
}

export class ResolutionGovernor {
  scale: number;
  private ema: number | null = null;
  private cooldown = 0;
  private readonly minScale: number;
  private readonly maxScale: number;
  private readonly targetMs: number;
  constructor(opts: { minScale?: number; maxScale?: number; targetMs?: number; initialScale?: number } = {}) {
    this.minScale = opts.minScale ?? 0.5;
    this.maxScale = opts.maxScale ?? 1.0;
    this.targetMs = opts.targetMs ?? 16.7;
    this.scale = Math.min(this.maxScale, Math.max(this.minScale, opts.initialScale ?? 1.0));
  }
  update(frameMs: number): number {
    if (!isFinite(frameMs) || frameMs <= 0) return this.scale;
    this.ema = this.ema === null ? frameMs : this.ema * 0.92 + frameMs * 0.08;
    if (this.cooldown > 0) { this.cooldown--; return this.scale; }
    const e = this.ema;
    if (e > this.targetMs * 1.15 && this.scale > this.minScale) {
      const ratio = Math.sqrt(this.targetMs / e);
      this.scale = Math.max(this.minScale, this.scale * Math.max(0.8, Math.min(0.97, ratio)));
      this.cooldown = 20;
    } else if (e < this.targetMs * 0.62 && this.scale < this.maxScale) {
      this.scale = Math.min(this.maxScale, this.scale * 1.05);
      this.cooldown = 45;
    }
    return this.scale;
  }
}

// Descompone matriz 3x4 por filas (R*S | t) en posición/cuaternión/escala.
export function decomposeMatrixRows(m: ArrayLike<number>): { position: [number, number, number]; quaternion: [number, number, number, number]; scale: [number, number, number] } {
  const c0 = [m[0], m[4], m[8]], c1 = [m[1], m[5], m[9]], c2 = [m[2], m[6], m[10]];
  const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
  let sx = len(c0), sy = len(c1), sz = len(c2);
  const det = c0[0] * (c1[1] * c2[2] - c1[2] * c2[1]) - c0[1] * (c1[0] * c2[2] - c1[2] * c2[0]) + c0[2] * (c1[0] * c2[1] - c1[1] * c2[0]);
  if (det < 0) sx = -sx;
  const r = [
    [c0[0] / (sx || 1), c1[0] / (sy || 1), c2[0] / (sz || 1)],
    [c0[1] / (sx || 1), c1[1] / (sy || 1), c2[1] / (sz || 1)],
    [c0[2] / (sx || 1), c1[2] / (sy || 1), c2[2] / (sz || 1)],
  ]; // r[fila][columna]
  const tr = r[0][0] + r[1][1] + r[2][2];
  let x = 0, y = 0, z = 0, w = 1;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s; x = (r[2][1] - r[1][2]) / s; y = (r[0][2] - r[2][0]) / s; z = (r[1][0] - r[0][1]) / s;
  } else if (r[0][0] > r[1][1] && r[0][0] > r[2][2]) {
    const s = Math.sqrt(1 + r[0][0] - r[1][1] - r[2][2]) * 2;
    w = (r[2][1] - r[1][2]) / s; x = 0.25 * s; y = (r[0][1] + r[1][0]) / s; z = (r[0][2] + r[2][0]) / s;
  } else if (r[1][1] > r[2][2]) {
    const s = Math.sqrt(1 + r[1][1] - r[0][0] - r[2][2]) * 2;
    w = (r[0][2] - r[2][0]) / s; x = (r[0][1] + r[1][0]) / s; y = 0.25 * s; z = (r[1][2] + r[2][1]) / s;
  } else {
    const s = Math.sqrt(1 + r[2][2] - r[0][0] - r[1][1]) * 2;
    w = (r[1][0] - r[0][1]) / s; x = (r[0][2] + r[2][0]) / s; y = (r[1][2] + r[2][1]) / s; z = 0.25 * s;
  }
  const ql = Math.hypot(x, y, z, w) || 1;
  return { position: [m[3], m[7], m[11]], quaternion: [x / ql, y / ql, z / ql, w / ql], scale: [sx, sy, sz] };
}

// Convierte ambos layouts legacy al canónico stride 16:
// [px,py,pz,phase, qx,qy,qz,qw, sx,sy,sz,0, r,g,b,1]
export function convertInstancesToCanonical(data: Float32Array, count: number, maxInstances: number): Float32Array {
  const out = new Float32Array(count * 16);
  if (count <= 0 || maxInstances <= 0) return out;
  const stride = Math.round(data.length / maxInstances);
  if (stride === 14) {
    for (let i = 0; i < count; i++) {
      const s = i * 14, d = i * 16;
      out[d] = data[s]; out[d + 1] = data[s + 1]; out[d + 2] = data[s + 2]; out[d + 3] = data[s + 13];
      out[d + 4] = data[s + 3]; out[d + 5] = data[s + 4]; out[d + 6] = data[s + 5]; out[d + 7] = data[s + 6];
      out[d + 8] = data[s + 7]; out[d + 9] = data[s + 8]; out[d + 10] = data[s + 9]; out[d + 11] = 0;
      out[d + 12] = data[s + 10]; out[d + 13] = data[s + 11]; out[d + 14] = data[s + 12]; out[d + 15] = 1;
    }
  } else if (stride === 16) {
    for (let i = 0; i < count; i++) {
      const s = i * 16, d = i * 16;
      const dec = decomposeMatrixRows(data.subarray(s, s + 12));
      out[d] = dec.position[0]; out[d + 1] = dec.position[1]; out[d + 2] = dec.position[2]; out[d + 3] = data[s + 15];
      out[d + 4] = dec.quaternion[0]; out[d + 5] = dec.quaternion[1]; out[d + 6] = dec.quaternion[2]; out[d + 7] = dec.quaternion[3];
      out[d + 8] = dec.scale[0]; out[d + 9] = dec.scale[1]; out[d + 10] = dec.scale[2]; out[d + 11] = 0;
      out[d + 12] = data[s + 12]; out[d + 13] = data[s + 13]; out[d + 14] = data[s + 14]; out[d + 15] = 1;
    }
  } else {
    throw new Error(`PriomGL: layout de instancias no reconocido (stride=${stride}, esperado 14 o 16)`);
  }
  return out;
}

// --- utilidades matriciales column-major (arrays de 16) ---
export type Mat4Array = Float32Array;
export function mat4Identity(): Float32Array { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
export function mat4Multiply(a: ArrayLike<number>, b: ArrayLike<number>): Float32Array {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
export function mat4Invert(m: ArrayLike<number>): Float32Array {
  const a = Array.from(m as any) as number[];
  const inv = new Float32Array(16);
  inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
  inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
  inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
  inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
  inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
  inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
  inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
  inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
  inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
  inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
  inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
  inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14] - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
  inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
  inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
  inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
  inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
  let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12];
  det = det === 0 ? 0 : 1 / det;
  for (let i = 0; i < 16; i++) inv[i] *= det;
  return inv;
}
export function mat4Compose(px: number, py: number, pz: number, qx: number, qy: number, qz: number, qw: number, sx: number, sy: number, sz: number): Float32Array {
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2;
  const m = new Float32Array(16);
  m[0] = (1 - (yy + zz)) * sx; m[1] = (xy + wz) * sx; m[2] = (xz - wy) * sx; m[3] = 0;
  m[4] = (xy - wz) * sy; m[5] = (1 - (xx + zz)) * sy; m[6] = (yz + wx) * sy; m[7] = 0;
  m[8] = (xz + wy) * sz; m[9] = (yz - wx) * sz; m[10] = (1 - (xx + yy)) * sz; m[11] = 0;
  m[12] = px; m[13] = py; m[14] = pz; m[15] = 1;
  return m;
}
export function frustumPlanes(vp: ArrayLike<number>): Float32Array {
  // 6 planos (nx,ny,nz,d), normalizados, interior: n·p + d >= 0
  const rows = [
    [vp[3] + vp[0], vp[7] + vp[4], vp[11] + vp[8], vp[15] + vp[12]],
    [vp[3] - vp[0], vp[7] - vp[4], vp[11] - vp[8], vp[15] - vp[12]],
    [vp[3] + vp[1], vp[7] + vp[5], vp[11] + vp[9], vp[15] + vp[13]],
    [vp[3] - vp[1], vp[7] - vp[5], vp[11] - vp[9], vp[15] - vp[13]],
    [vp[3] + vp[2], vp[7] + vp[6], vp[11] + vp[10], vp[15] + vp[14]],
    [vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]],
  ];
  const out = new Float32Array(24);
  rows.forEach((r, i) => {
    const l = Math.hypot(r[0], r[1], r[2]) || 1;
    out.set([r[0] / l, r[1] / l, r[2] / l, r[3] / l], i * 4);
  });
  return out;
}
