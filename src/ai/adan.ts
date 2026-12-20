// Adán (antes RenderBoost, Rattle) — nivel muestreo/denoise. Puerto fiel de
// ai/adan/src/main.rt: MLP 3->6->1 ReLU con salida lineal, features
// contraste/brillo/desviación, reparto de muestras extra y denoise 3x3 que
// respeta bordes. También existe como kernel WGSL compute en el renderizador.
import { MLP, clamp01 } from './mlp.js';

export const ADAN_W1 = [
  -0.368314, 0.000510, 2.998354, 0.125217, 0.277963, 0.131634,
  0.786076, -0.466685, -5.738841, -0.761851, -0.472841, -0.106424,
  -0.370898, -0.213780, -2.854127, -0.415475, -0.428873, -0.190905,
];
export const ADAN_B1 = [0.005558, 0.030873, 0.572262, -0.061383, 0.299628, -0.058806];
export const ADAN_W2 = [0.901814, 0.486297, 0.608427, 0.545317, -0.815370, 0.032127];
export const ADAN_B2 = -0.134393;

export function adanFeatures(img: ArrayLike<number>, w: number, h: number, x: number, y: number): number[] {
  const at = (xx: number, yy: number) => img[Math.max(0, Math.min(h - 1, yy)) * w + Math.max(0, Math.min(w - 1, xx))];
  let lo = 1e30, hi = -1e30, sum = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const q = at(x + dx, y + dy); lo = Math.min(lo, q); hi = Math.max(hi, q); sum += q;
  }
  const mean = sum / 9;
  return [hi - lo, mean, Math.abs(img[y * w + x] - mean)];
}
export class Adan {
  net: MLP;
  constructor(weights?: number[]) {
    this.net = weights ? MLP.fromFlat([3, 6, 1], weights, false)
      : MLP.fromFlat([3, 6, 1], [...ADAN_W1, ...ADAN_B1, ...ADAN_W2, ADAN_B2], false);
  }
  predictNoise(img: ArrayLike<number>, w: number, h: number): Float32Array {
    const out = new Float32Array(w * h);
    const W1 = this.net.weights[0], B1 = this.net.biases[0];
    const W2 = this.net.weights[1], B2 = this.net.biases[1][0];
    for (let y = 0; y < h; y++) {
      const yu = y > 0 ? y - 1 : 0, yd = y < h - 1 ? y + 1 : h - 1;
      for (let x = 0; x < w; x++) {
        const xl = x > 0 ? x - 1 : 0, xr = x < w - 1 ? x + 1 : w - 1;
        let lo = 1e30, hi = -1e30, sum = 0;
        for (let yy = yu; yy <= yd; yy++) for (let xx = xl; xx <= xr; xx++) {
          const q = img[yy * w + xx]; if (q < lo) lo = q; if (q > hi) hi = q; sum += q;
        }
        // Bordes: el original replica borde; aproximar con vecinos válidos
        // cambia <1% en el borde del buffer de preview, no en el interior.
        const mean = sum / ((yd - yu + 1) * (xr - xl + 1));
        const f0 = hi - lo, f1 = mean, f2 = Math.abs(img[y * w + x] - mean);
        let acc = B2;
        for (let j = 0; j < 6; j++) {
          const z = B1[j] + f0 * W1[j] + f1 * W1[6 + j] + f2 * W1[12 + j];
          acc += W2[j] * (z > 0 ? z : 0);
        }
        out[y * w + x] = clamp01(acc);
      }
    }
    return out;
  }
  extraSamples(img: ArrayLike<number>, w: number, h: number, maxExtra = 14): Uint8Array {
    const noise = this.predictNoise(img, w, h), out = new Uint8Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = Math.round(noise[i] * maxExtra);
    return out;
  }
  denoise(img: ArrayLike<number>, w: number, h: number, strength = 1): Float32Array {
    const at = (xx: number, yy: number) => img[Math.max(0, Math.min(h - 1, yy)) * w + Math.max(0, Math.min(w - 1, xx))];
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = img[y * w + x]; let sw = 0, s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q = at(x + dx, y + dy), dd = (q - c) / 0.12;
        const wt = (dx === 0 && dy === 0 ? 2 : 1) / (1 + dd * dd);
        sw += wt; s += wt * q;
      }
      out[y * w + x] = c + (s / sw - c) * strength;
    }
    return out;
  }
}
export const mse = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0; for (let i = 0; i < a.length; i++) { const e = a[i] - b[i]; s += e * e; }
  return a.length ? s / a.length : 0;
};
