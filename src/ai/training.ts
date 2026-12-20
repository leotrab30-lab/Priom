// Entrenamiento real con pares preview/referencia generados por un trazador
// CPU equivalente al de Adán (esferas + suelo + luz esférica suave), con
// escenas generadas por Caine (semillas distintas para entrenar/validar).
// Etiquetas medidas contra la referencia, nunca inventadas.
import { Rng, Sample, clamp01 } from './mlp.js';
import { Abel, abelFeatures } from './abel.js';
import { Adan, adanFeatures, mse } from './adan.js';
import { Caine, generateWorld, tileFeatures } from './caine.js';

interface Sphere { x: number; y: number; z: number; r: number }
function shade(u: number, v: number, spheres: Sphere[], light: number[], rng: Rng): number {
  const n = Math.hypot(u, v, 1), d = [u / n, v / n, -1 / n];
  let best = 1e30, kind = -1;
  const hit = (o: number[], dir: number[], c: Sphere) => {
    const oc = [o[0] - c.x, o[1] - c.y, o[2] - c.z];
    const b = oc[0] * dir[0] + oc[1] * dir[1] + oc[2] * dir[2];
    const cc = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - c.r * c.r;
    const disc = b * b - cc; if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc); return t > 0.0001 ? t : -1;
  };
  spheres.forEach((c, i) => { const t = hit([0, 0, 0], d, c); if (t > 0 && t < best) { best = t; kind = i; } });
  if (d[1] < -1e-6) { const t = -1 / d[1]; if (t < best) { best = t; kind = spheres.length; } }
  if (kind < 0) return 0.5 + 0.3 * v;
  const p = [d[0] * best, d[1] * best, d[2] * best];
  let normal = [0, 1, 0], albedo = 0.6;
  if (kind < spheres.length) {
    const c = spheres[kind];
    normal = [(p[0] - c.x) / c.r, (p[1] - c.y) / c.r, (p[2] - c.z) / c.r]; albedo = 0.9;
  }
  const lp = [light[0] + (rng.next() - 0.5) * 2, light[1] + (rng.next() - 0.5) * 2, light[2] + (rng.next() - 0.5) * 2];
  let l = [lp[0] - p[0], lp[1] - p[1], lp[2] - p[2]];
  const dist = Math.hypot(...l); l = l.map(v => v / dist);
  const so = p.map((v, i) => v + normal[i] * 0.001);
  const shadowed = spheres.some(c => { const t = hit(so, l, c); return t > 0 && t < dist; });
  const ndl = Math.max(0, normal[0] * l[0] + normal[1] * l[1] + normal[2] * l[2]);
  return shadowed ? 0.1 : 0.1 + 0.9 * ndl * albedo;
}
export function renderTracerScene(seed: number, w: number, h: number, spp: number, base: number): Float32Array {
  const world = generateWorld(seed, 12);
  const rng0 = new Rng(seed * 31 + 7);
  const spheres: Sphere[] = [];
  for (let i = 0; i < 5; i++)
    spheres.push({ x: rng0.range(-2.4, 2.4), y: rng0.range(-0.7, 0.5), z: rng0.range(-6, -2.6), r: rng0.range(0.3, 1.25) });
  const img = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const rng = new Rng(base + y * w + x * 7919 + y * 104729);
    let sum = 0;
    for (let s = 0; s < spp; s++) {
      const u = ((x + rng.next()) / w * 2 - 1) * (w / h) * 0.6;
      const v = (1 - (y + rng.next()) / h * 2) * 0.6;
      sum += shade(u, v, spheres, world.light, rng);
    }
    img[y * w + x] = sum / spp;
  }
  return img;
}

export interface TrainReport {
  abel: { before: number; after: number; samples: number };
  adan: { before: number; after: number; samples: number };
  caine: { before: number; after: number; samples: number };
  adaptive: { uniformMse: number; adaptiveMse: number; denoisedMse: number; avgSpp: number };
}
export function trainTrinity(opts: { trainSeeds?: number[]; valSeeds?: number[]; epochs?: number } = {}):
  { report: TrainReport; abelWeights: number[]; adanWeights: number[]; caineWeights: number[] } {
  const W = 64, H = 40;
  const trainSeeds = opts.trainSeeds ?? [11, 23, 37, 41, 53, 67, 71, 83];
  const valSeeds = opts.valSeeds ?? [97, 103, 113];
  const epochs = opts.epochs ?? 60;
  const abelTrain: Sample[] = [], adanTrain: Sample[] = [], caineTrain: Sample[] = [];
  const collect = (seeds: number[], abel: Sample[], adan: Sample[], caine: Sample[]) => {
    for (const seed of seeds) {
      const pre = renderTracerScene(seed, W, H, 2, 100);
      const ref = renderTracerScene(seed, W, H, 128, 9999);
      const world = generateWorld(seed, 12);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, err = clamp01(Math.abs(pre[i] - ref[i]) * 4);
        abel.push({ x: abelFeatures(pre, W, H, x, y), y: err });
        adan.push({ x: adanFeatures(pre, W, H, x, y), y: clamp01(Math.abs(pre[i] - ref[i]) * 4) });
      }
      const tx = 4, ty = 4, tw = W / tx, th = H / ty;
      for (let cy = 0; cy < ty; cy++) for (let cx = 0; cx < tx; cx++) {
        const tile = new Float32Array(tw * th); let tileMse = 0;
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
          const i = (cy * th + y) * W + cx * tw + x;
          tile[y * tw + x] = pre[i]; tileMse += (pre[i] - ref[i]) ** 2;
        }
        tileMse /= tw * th;
        caine.push({
          x: tileFeatures(tile, tw, th, world.objectDensity(), world.terrainAmp, 0.3),
          y: clamp01(tileMse * 8),
        });
      }
    }
  };
  collect(trainSeeds, abelTrain, adanTrain, caineTrain);
  const abelVal: Sample[] = [], adanVal: Sample[] = [], caineVal: Sample[] = [];
  collect(valSeeds, abelVal, adanVal, caineVal);

  const abel = new Abel(), adan = new Adan();
  const caine = new Caine(generateWorld(trainSeeds[0], 12));
  const before = { abel: abel.net.loss(abelVal), adan: adan.net.loss(adanVal), caine: caine.net.loss(caineVal) };
  abel.net.train(abelTrain, epochs, 64, 0.002);
  adan.net.train(adanTrain, epochs, 64, 0.002);
  caine.net.train(caineTrain, Math.max(epochs, 160), 32, 0.003);
  const after = { abel: abel.net.loss(abelVal), adan: adan.net.loss(adanVal), caine: caine.net.loss(caineVal) };

  // Evaluación adaptativa en validación: uniforme vs Abel+Adán mismo presupuesto.
  let uM = 0, aM = 0, dM = 0, sppSum = 0;
  for (const seed of valSeeds) {
    const pre = renderTracerScene(seed, W, H, 2, 100);
    const ref = renderTracerScene(seed, W, H, 128, 9999);
    const plan = abel.analyze(pre, W, H, { targetAverageSpp: 5, maxExtra: 14 });
    const extraImg = renderTracerScene(seed, W, H, 14, 777);
    const adaptive = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const e = plan.extraSamples[i];
      adaptive[i] = (pre[i] * 2 + extraImg[i] * e) / (2 + e);
    }
    const denoised = adan.denoise(adaptive, W, H);
    const uniform = renderTracerScene(seed, W, H, 5, 4242);
    uM += mse(uniform, ref); aM += mse(adaptive, ref); dM += mse(denoised, ref);
    sppSum += plan.averageSpp;
  }
  const n = valSeeds.length;
  return {
    report: {
      abel: { before: before.abel, after: after.abel, samples: abelTrain.length },
      adan: { before: before.adan, after: after.adan, samples: adanTrain.length },
      caine: { before: before.caine, after: after.caine, samples: caineTrain.length },
      adaptive: { uniformMse: uM / n, adaptiveMse: aM / n, denoisedMse: dM / n, avgSpp: sppSum / n },
    },
    abelWeights: abel.net.toFlat(), adanWeights: adan.net.toFlat(), caineWeights: caine.net.toFlat(),
  };
}
