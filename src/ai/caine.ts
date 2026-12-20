// Caine (Mojo) — nivel mundo. Puerto fiel de ai/caine/src/*.mojo:
// ruido valor + fBm reproducible por semilla, generación de mundo,
// features de complejidad por tile (6), MLP 6->12->8->1 sigmoide,
// presupuesto por tile y config de Abel por tile.
import { MLP, Rng, clamp01 } from './mlp.js';

export function hash2(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 69069)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h % 1000000) / 1000000;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const v00 = hash2(ix, iy, seed), v10 = hash2(ix + 1, iy, seed);
  const v01 = hash2(ix, iy + 1, seed), v11 = hash2(ix + 1, iy + 1, seed);
  const sx = smooth(fx), sy = smooth(fy);
  return ((v00 + (v10 - v00) * sx) + ((v01 + (v11 - v01) * sx) - (v00 + (v10 - v00) * sx)) * sy) * 2 - 1;
}
export function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + o * 101);
    norm += amp; amp *= 0.5; freq *= 2;
  }
  return sum / norm;
}

export interface CaineObject { x: number; y: number; z: number; r: number; kind: number }
export interface CaineWorld {
  seed: number; size: number; terrainAmp: number; light: [number, number, number];
  objects: CaineObject[]; lakeCenter: [number, number]; lakeRadius: number;
  heightAt(x: number, z: number): number;
  objectDensity(): number;
}
export function generateWorld(seed: number, size = 240): CaineWorld {
  const rng = new Rng(seed);
  const light: [number, number, number] = [rng.range(-4, 4), rng.range(2.5, 5), rng.range(-3, 1)];
  const terrainAmp = rng.range(6, 16);
  const lakeCenter: [number, number] = [rng.range(-0.32, -0.12) * size, rng.range(-0.32, -0.1) * size];
  const lakeRadius = size * rng.range(0.13, 0.19);
  const heightAt = (x: number, z: number): number => {
    let h = terrainAmp * 0.38 + fbm(x * 0.012, z * 0.012, seed, 5) * terrainAmp
          + fbm(x * 0.05, z * 0.05, seed + 7, 3) * terrainAmp * 0.18;
    const dl = Math.hypot(x - lakeCenter[0], z - lakeCenter[1]);
    const lakeBlend = Math.max(0, Math.min(1, (lakeRadius * 1.5 - dl) / (lakeRadius * 0.9)));
    h = h * (1 - lakeBlend) + (-2.2) * lakeBlend;
    const edge = Math.max(Math.abs(x), Math.abs(z)) / (size / 2);
    if (edge > 0.82) h += (edge - 0.82) * terrainAmp * 2.4; // montañas de borde
    return h;
  };
  // Dispersión rejilla jitter (ruido azul aproximado, como el original).
  const objects: CaineObject[] = [];
  const grid = 46, cell = size / grid;
  for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
    const wx = -size / 2 + (gx + 0.5 + rng.range(-0.42, 0.42)) * cell;
    const wz = -size / 2 + (gy + 0.5 + rng.range(-0.42, 0.42)) * cell;
    const h = heightAt(wx, wz);
    if (h < 0.4) continue;
    const slope = Math.abs(heightAt(wx + 2, wz) - h) + Math.abs(heightAt(wx, wz + 2) - h);
    const roll = rng.next();
    if (roll < 0.52 && slope < 2.6) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.8, 1.7), kind: 0 }); // árbol
    else if (roll < 0.60) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.5, 1.6), kind: 1 }); // roca
    else if (roll < 0.72 && slope < 1.6) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.5, 1.0), kind: 2 }); // arbusto
  }
  return {
    seed, size, terrainAmp, light, objects, lakeCenter, lakeRadius, heightAt,
    objectDensity() {
      let area = 0; for (const o of objects) area += o.r * o.r;
      return Math.min(1, area / (size * size * 0.15));
    },
  };
}

export function luminanceEntropy(lum: ArrayLike<number>): number {
  const bins = new Float64Array(8);
  for (let i = 0; i < lum.length; i++) bins[Math.min(7, Math.floor(clamp01(lum[i]) * 8))]++;
  let h = 0; const n = Math.max(1, lum.length);
  for (const c of bins) if (c > 0) { const p = c / n; h -= p * Math.log(p); }
  return h / Math.log(8);
}
export function tileFeatures(lum: ArrayLike<number>, w: number, h: number,
                             objDensity: number, terrainAmp: number, shadowFrac: number): number[] {
  const n = Math.max(1, lum.length);
  let edges = 0, sum = 0;
  for (let i = 0; i < lum.length; i++) sum += lum[i];
  const mean = sum / n;
  let varSum = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = lum[y * w + x]; varSum += (p - mean) * (p - mean);
    if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
      const avg = (lum[y * w + x - 1] + lum[y * w + x + 1] + lum[(y - 1) * w + x] + lum[(y + 1) * w + x]) * 0.25;
      edges += Math.abs(p - avg);
    }
  }
  return [edges / n, Math.sqrt(varSum / n), luminanceEntropy(lum),
          clamp01(objDensity), clamp01(terrainAmp / 16), clamp01(shadowFrac)];
}

export interface TileBudget {
  cx: number; cy: number; priority: number; targetSpp: number; maxExtra: number; lod: number;
}
export class Caine {
  net: MLP; world: CaineWorld; budgetTotal: number;
  private densityCache: number | null = null;
  private shadowCache = new Map<string, number>();
  constructor(world: CaineWorld, budgetTotal = 5, weights?: number[]) {
    this.world = world; this.budgetTotal = budgetTotal;
    this.net = weights ? MLP.fromFlat([6, 12, 8, 1], weights, true) : new MLP([6, 12, 8, 1], 0xCA1E, true);
  }
  estimateShadow(cx: number, cy: number, tilesX: number, tilesY: number): number {
    const key = `${cx},${cy},${tilesX},${tilesY}`;
    const cached = this.shadowCache.get(key); if (cached !== undefined) return cached;
    const objs = this.world.objects; if (!objs.length) return 0;
    let blocked = 0;
    for (const o of objs) {
      const sx = Math.floor((o.x + this.world.size / 2) / this.world.size * tilesX);
      const sy = Math.floor((o.z + this.world.size / 2) / this.world.size * tilesY);
      if (Math.abs(sx - cx) <= 1 && Math.abs(sy - cy) <= 1) blocked++;
    }
    const v = Math.min(1, blocked / Math.max(24, objs.length * 0.08));
    this.shadowCache.set(key, v); return v;
  }
  /** Prioridades por tile de pantalla desde la luminancia preview (media res). */
  screenTilePriorities(lum: ArrayLike<number>, w: number, h: number, tilesX: number, tilesY: number): number[] {
    const out: number[] = [];
    const tw = Math.floor(w / tilesX), th = Math.floor(h / tilesY);
    for (let ty = 0; ty < tilesY; ty++) for (let tx = 0; tx < tilesX; tx++) {
      const tile = new Float32Array(tw * th);
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++)
        tile[y * tw + x] = lum[(ty * th + y) * w + tx * tw + x];
      if (this.densityCache === null) this.densityCache = this.world.objectDensity();
      const feats = tileFeatures(tile, tw, th, this.densityCache,
                                 this.world.terrainAmp, this.estimateShadow(tx, ty, tilesX, tilesY));
      out.push(this.net.predict(feats));
    }
    return out;
  }
  allocateBudget(priorities: number[], tilesX: number, tilesY: number): TileBudget[] {
    const out: TileBudget[] = [];
    let sum = priorities.reduce((a, b) => a + b, 0); if (sum <= 0) sum = 1;
    const total = tilesX * tilesY;
    for (let cy = 0; cy < tilesY; cy++) for (let cx = 0; cx < tilesX; cx++) {
      const p = priorities[cy * tilesX + cx];
      const share = Math.max(1, Math.min(32, this.budgetTotal * total * p / sum));
      const d = Math.hypot(cx - tilesX / 2, cy - tilesY / 2);
      const lod = Math.min(2, Math.floor(d / Math.max(1, tilesX * 0.35)));
      out.push({ cx, cy, priority: p, targetSpp: share, maxExtra: Math.max(2, 14 - lod * 4), lod });
    }
    return out;
  }
  abelConfig(t: TileBudget) {
    return { previewSpp: 2, targetAverageSpp: t.targetSpp, maxExtra: t.maxExtra };
  }
  /** LOD de chunk de mundo por distancia a cámara (streaming). */
  chunkLod(distance: number): number {
    return distance < 70 ? 0 : distance < 150 ? 1 : distance < 260 ? 2 : 3;
  }
}
