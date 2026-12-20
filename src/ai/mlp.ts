// MLP genérica entrenable (Adam + backprop), puerto fiel del espíritu de
// Abel (C++17) y Caine (Mojo): capas ReLU y salida sigmoide o lineal.
export interface Sample { x: number[]; y: number }
export class Rng {
  state: number;
  constructor(seed: number) { this.state = (seed >>> 0) % 2147483648; for (let i = 0; i < 8; i++) this.next(); }
  next(): number { this.state = (this.state * 1103515245 + 12345) % 2147483648; return this.state / 2147483648; }
  range(lo: number, hi: number): number { return lo + (hi - lo) * this.next(); }
}
const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

export class MLP {
  sizes: number[]; weights: Float64Array[] = []; biases: Float64Array[] = [];
  sigmoidOut: boolean;
  constructor(sizes: number[], seed = 1, sigmoidOut = true) {
    this.sizes = sizes; this.sigmoidOut = sigmoidOut;
    const rng = new Rng(seed);
    for (let l = 0; l < sizes.length - 1; l++) {
      const fanIn = sizes[l], n = sizes[l + 1] * fanIn;
      const w = new Float64Array(n), s = Math.sqrt(2 / fanIn);
      for (let i = 0; i < n; i++) w[i] = (rng.next() - 0.5) * 2 * s;
      this.weights.push(w); this.biases.push(new Float64Array(sizes[l + 1]));
    }
  }
  static fromFlat(sizes: number[], flat: ArrayLike<number>, sigmoidOut = true): MLP {
    const m = new MLP(sizes, 1, sigmoidOut); let o = 0;
    for (let l = 0; l < sizes.length - 1; l++) {
      m.weights[l].set((Array.from(flat as any) as number[]).slice(o, o + m.weights[l].length)); o += m.weights[l].length;
      m.biases[l].set((Array.from(flat as any) as number[]).slice(o, o + m.biases[l].length)); o += m.biases[l].length;
    }
    return m;
  }
  toFlat(): number[] {
    const out: number[] = [];
    for (let l = 0; l < this.weights.length; l++) { out.push(...this.weights[l], ...this.biases[l]); }
    return out;
  }
  forward(x: ArrayLike<number>): { zs: Float64Array[]; as: Float64Array[]; out: number } {
    const zs: Float64Array[] = [], as: Float64Array[] = [Float64Array.from(x as any)];
    let a = as[0];
    for (let l = 0; l < this.weights.length; l++) {
      const rows = this.sizes[l + 1], cols = this.sizes[l];
      const z = new Float64Array(rows);
      for (let i = 0; i < rows; i++) {
        let s = this.biases[l][i];
        for (let j = 0; j < cols; j++) s += this.weights[l][i * cols + j] * a[j];
        z[i] = s;
      }
      zs.push(z);
      const last = l === this.weights.length - 1;
      a = last ? Float64Array.from(z, v => this.sigmoidOut ? sigmoid(v) : v)
               : Float64Array.from(z, v => Math.max(0, v));
      as.push(a);
    }
    return { zs, as, out: a[0] };
  }
  predict(x: ArrayLike<number>): number { return this.forward(x).out; }
  loss(data: Sample[]): number {
    let s = 0; for (const d of data) { const e = this.predict(d.x) - d.y; s += e * e; }
    return data.length ? s / data.length : 0;
  }
  train(data: Sample[], epochs = 120, batch = 64, lr = 0.002, seed = 17): number {
    if (!data.length) throw new Error('Dataset vacío');
    const L = this.weights.length;
    const mw = this.weights.map(w => new Float64Array(w.length));
    const vw = this.weights.map(w => new Float64Array(w.length));
    const mb = this.biases.map(b => new Float64Array(b.length));
    const vb = this.biases.map(b => new Float64Array(b.length));
    const rng = new Rng(seed);
    const order = data.map((_, i) => i);
    let t = 0, last = 0;
    for (let ep = 0; ep < epochs; ep++) {
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      let loss = 0;
      for (let start = 0; start < order.length; start += batch) {
        const idx = order.slice(start, start + batch);
        const gw = this.weights.map(w => new Float64Array(w.length));
        const gb = this.biases.map(b => new Float64Array(b.length));
        for (const k of idx) {
          const d = data[k], { zs, as, out } = this.forward(d.x);
          const e = out - d.y; loss += e * e;
          let delta = new Float64Array([2 * e * (this.sigmoidOut ? out * (1 - out) : 1)]);
          for (let l = L - 1; l >= 0; l--) {
            const rows = this.sizes[l + 1], cols = this.sizes[l];
            for (let i = 0; i < rows; i++) {
              gb[l][i] += delta[i];
              for (let j = 0; j < cols; j++) gw[l][i * cols + j] += delta[i] * as[l][j];
            }
            if (l > 0) {
              const nd = new Float64Array(cols);
              for (let j = 0; j < cols; j++) {
                let s = 0; for (let i = 0; i < rows; i++) s += delta[i] * this.weights[l][i * cols + j];
                nd[j] = zs[l - 1][j] > 0 ? s : 0;
              }
              delta = nd;
            }
          }
        }
        t++;
        const c1 = 1 - Math.pow(0.9, t), c2 = 1 - Math.pow(0.999, t), inv = 1 / idx.length;
        const upd = (p: Float64Array, g: Float64Array, m: Float64Array, v: Float64Array) => {
          for (let i = 0; i < p.length; i++) {
            const gi = g[i] * inv;
            m[i] = 0.9 * m[i] + 0.1 * gi; v[i] = 0.999 * v[i] + 0.001 * gi * gi;
            p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
          }
        };
        for (let l = 0; l < L; l++) { upd(this.weights[l], gw[l], mw[l], vw[l]); upd(this.biases[l], gb[l], mb[l], vb[l]); }
      }
      last = loss / data.length;
    }
    return last;
  }
}
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
