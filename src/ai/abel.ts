// Abel (C++17) — nivel píxel. Puerto fiel de ai/abel/include/abel/abel.hpp:
// MLP 7->16->8->1 sigmoide, features locales normalizadas y reparto de
// presupuesto por mayor resto. La inferencia también existe compilada a
// WASM desde C++ (ai/abel/wasm/abel_wasm.cpp); esta clase es el fallback TS
// y la referencia para tests/entrenamiento.
import { MLP, clamp01 } from './mlp.js';
import { ABEL_WEIGHTS } from './abel-weights.js';
import { abelWasmPredict } from './abel-wasm.js';

export interface AbelConfig { previewSpp: number; targetAverageSpp: number; maxExtra: number }
export interface AbelReport {
  width: number; height: number;
  predictedNoise: Float32Array; extraSamples: Uint8Array;
  averageSpp: number; meanNoise: number;
}
export function abelFeatures(img: ArrayLike<number>, w: number, h: number, x: number, y: number): number[] {
  const at = (xx: number, yy: number) => img[Math.max(0, Math.min(h - 1, yy)) * w + Math.max(0, Math.min(w - 1, xx))];
  let sum = 0, sum2 = 0, lo = 1e9, hi = -1e9;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const v = at(x + dx, y + dy); sum += v; sum2 += v * v; lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  const mean = sum / 9, variance = Math.max(0, sum2 / 9 - mean * mean), c = at(x, y);
  const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1);
  const lap = Math.abs(4 * c - at(x - 1, y) - at(x + 1, y) - at(x, y - 1) - at(x, y + 1));
  return [
    clamp01(Math.sqrt(variance) / 0.25), clamp01(Math.hypot(gx, gy) / 0.7),
    clamp01(Math.abs(c - mean) / 0.25), clamp01(lap / 0.8), clamp01(c),
    clamp01((hi - lo) / 0.8), clamp01(variance / 0.08),
  ];
}
export class Abel {
  net: MLP; cfg: AbelConfig; usedWasm = false;
  constructor(cfg: Partial<AbelConfig> = {}, weights: number[] = ABEL_WEIGHTS) {
    this.cfg = { previewSpp: 2, targetAverageSpp: 5, maxExtra: 14, ...cfg };
    this.net = MLP.fromFlat([7, 16, 8, 1], weights, true);
  }
  analyze(preview: ArrayLike<number>, w: number, h: number, cfg: Partial<AbelConfig> = {}): AbelReport {
    const c = { ...this.cfg, ...cfg };
    const n = w * h, extra = new Uint8Array(n);
    const previewArr = preview instanceof Float32Array ? preview : Float32Array.from(preview as any);
    let noise = abelWasmPredict(previewArr, w, h, this.net.toFlat());
    this.usedWasm = noise !== null;
    if (!noise) {
      noise = new Float32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        noise[y * w + x] = this.net.predict(abelFeatures(preview, w, h, x, y));
    }
    let total = 0; for (let i = 0; i < n; i++) total += noise[i];
    const budget = Math.max(0, Math.min(c.maxExtra * n, Math.round((c.targetAverageSpp - c.previewSpp) * n)));
    if (total > 1e-12 && budget > 0) {
      // Mayor resto con buckets de 1/1024: mismo criterio que el original
      // C++ salvo empates dentro del bucket, sin ordenar n índices por frame.
      const buckets = new Uint32Array(1024); let used = 0;
      const remBucket = new Uint16Array(n);
      for (let i = 0; i < n; i++) {
        const ideal = budget * noise[i] / total;
        const fl = Math.floor(ideal);
        const v = Math.min(c.maxExtra, fl);
        extra[i] = v; used += v;
        const b = Math.min(1023, Math.floor((ideal - fl) * 1024));
        remBucket[i] = b; buckets[b]++;
      }
      let remaining = budget - used;
      for (let b = 1023; b >= 0 && remaining > 0; b--) {
        if (!buckets[b]) continue;
        for (let i = 0; i < n && remaining > 0; i++) {
          if (remBucket[i] === b && extra[i] < c.maxExtra) { extra[i]++; remaining--; }
        }
      }
    }
    let sum = 0; for (const v of extra) sum += v;
    return { width: w, height: h, predictedNoise: noise, extraSamples: extra,
             averageSpp: c.previewSpp + sum / n, meanNoise: total / n };
  }
}
