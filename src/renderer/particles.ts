// Partículas: emisor CPU compatible + presets. El dibujo lo hace el backend activo.
export class ParticleEmitter {
  active = true;
  position = { x: 0, y: 0, z: 0 };
  color: number[] = [1, 0.6, 0.2, 1];
  colorEnd: number[] = [0.4, 0.05, 0.02, 0];
  blendMode: 'additive' | 'alpha' = 'additive';
  rate = 120;
  life = 1.6;
  size = 0.35;
  speed = 2.2;
  spread = 0.6;
  gravity = 0;
  drag = 0.4;
  area = 0.4;
  maxParticles = 2000;
  intensity = 1.6;
  private particles: { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; seed: number }[] = [];
  private accumulator = 0;
  constructor(opts: Partial<ParticleEmitter> = {}) { Object.assign(this, opts); }
  update(dt: number): void {
    if (this.active) {
      this.accumulator += this.rate * dt;
      while (this.accumulator >= 1 && this.particles.length < this.maxParticles) {
        this.accumulator -= 1;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.area;
        this.particles.push({
          x: this.position.x + Math.cos(a) * r,
          y: this.position.y + (Math.random() - 0.5) * this.area * 0.4,
          z: this.position.z + Math.sin(a) * r,
          vx: (Math.random() - 0.5) * this.spread,
          vy: this.speed * (0.7 + Math.random() * 0.6),
          vz: (Math.random() - 0.5) * this.spread,
          age: 0,
          life: this.life * (0.6 + Math.random() * 0.7),
          size: this.size * (0.6 + Math.random() * 0.9),
          seed: Math.random(),
        });
      }
    }
    const dragF = Math.max(0, 1 - this.drag * dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) { this.particles.splice(i, 1); continue; }
      p.vy += this.gravity * dt;
      p.vx *= dragF; p.vy *= dragF; p.vz *= dragF;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
  }
  // Escribe pos3+life01+size1 por partícula (formato legacy). Devuelve n.
  fillBuffer(out: Float32Array, max: number): number {
    const n = Math.min(max, this.particles.length, Math.floor(out.length / 5));
    for (let i = 0; i < n; i++) {
      const p = this.particles[i];
      out[i * 5] = p.x; out[i * 5 + 1] = p.y; out[i * 5 + 2] = p.z;
      out[i * 5 + 3] = 1 - p.age / p.life;
      out[i * 5 + 4] = p.size;
    }
    return n;
  }
  get count(): number { return this.particles.length; }
}

export interface ParticleDrawData {
  data: Float32Array; // pos3 life size por partícula
  count: number;
  color: number[]; colorEnd: number[];
  blendMode: 'additive' | 'alpha';
  intensity: number;
}

export class ParticleSystem {
  renderer: any;
  maxParticles: number;
  emitters: any[] = [];
  private scratch: Float32Array;
  constructor(renderer: any, maxParticles = 4000) {
    this.renderer = renderer;
    this.maxParticles = maxParticles;
    this.scratch = new Float32Array(maxParticles * 5);
    if (renderer && typeof renderer._registerParticleSystem === 'function') {
      renderer._registerParticleSystem(this);
    }
  }
  addEmitter(emitter: any): any { this.emitters.push(emitter); return emitter; }
  removeEmitter(emitter: any): void {
    const i = this.emitters.indexOf(emitter);
    if (i >= 0) this.emitters.splice(i, 1);
  }
  update(dt: number): void {
    for (const e of this.emitters) if (e.update) e.update(dt);
  }
  // Compat legacy: encola para el próximo render() del backend activo
  // (el sistema viejo dibujaba en un canvas desechable y no se veía con WebGPU).
  render(_camera?: any, _scale = 1): void {
    if (this.renderer && typeof this.renderer._queueParticles === 'function') {
      this.renderer._queueParticles(this.collect());
    }
  }
  collect(): ParticleDrawData[] {
    const out: ParticleDrawData[] = [];
    for (const e of this.emitters) {
      if (e.active === false) continue;
      if (typeof e.fillBuffer !== 'function') continue;
      const n = e.fillBuffer(this.scratch, this.maxParticles);
      if (n <= 0) continue;
      out.push({
        data: this.scratch.slice(0, n * 5),
        count: n,
        color: e.color ?? [1, 1, 1, 1],
        colorEnd: e.colorEnd ?? e.color ?? [1, 1, 1, 0],
        blendMode: e.blendMode ?? 'additive',
        intensity: e.intensity ?? 1.4,
      });
    }
    return out;
  }
  static createFire(EmitterClass: any, x = 0, y = 0, z = 0, scale = 1): any {
    const e = new EmitterClass();
    e.position = { x, y, z };
    e.color = [1.0, 0.62, 0.18, 0.9];
    e.colorEnd = [0.45, 0.06, 0.02, 0];
    e.blendMode = 'additive';
    e.rate = 160 * scale; e.life = 1.1; e.size = 0.42 * scale;
    e.speed = 2.4 * scale; e.spread = 0.7; e.gravity = 1.2; e.area = 0.45 * scale;
    e.intensity = 2.2;
    return e;
  }
  static createRain(EmitterClass: any, x = 0, y = 30, z = 0, area = 60): any {
    const e = new EmitterClass();
    e.position = { x, y, z };
    e.color = [0.65, 0.75, 0.9, 0.35];
    e.colorEnd = [0.65, 0.75, 0.9, 0.1];
    e.blendMode = 'alpha';
    e.rate = 900; e.life = 1.4; e.size = 0.09;
    e.speed = -22; e.spread = 1.2; e.gravity = -6; e.area = area; e.drag = 0;
    e.intensity = 0.7; e.maxParticles = 4000;
    return e;
  }
  static createSnow(EmitterClass: any, x = 0, y = 26, z = 0, area = 55): any {
    const e = new EmitterClass();
    e.position = { x, y, z };
    e.color = [0.95, 0.97, 1.0, 0.85];
    e.colorEnd = [0.95, 0.97, 1.0, 0.4];
    e.blendMode = 'alpha';
    e.rate = 260; e.life = 7; e.size = 0.14;
    e.speed = -1.6; e.spread = 1.4; e.gravity = -0.25; e.area = area; e.drag = 0.15;
    e.intensity = 0.9; e.maxParticles = 3000;
    return e;
  }
  static createEmbers(EmitterClass: any, x = 0, y = 0, z = 0): any {
    const e = new EmitterClass();
    e.position = { x, y, z };
    e.color = [1.0, 0.55, 0.15, 1];
    e.colorEnd = [0.6, 0.1, 0.02, 0];
    e.blendMode = 'additive';
    e.rate = 40; e.life = 2.6; e.size = 0.07;
    e.speed = 1.4; e.spread = 1.6; e.gravity = 0.35; e.area = 0.6;
    e.intensity = 2.6;
    return e;
  }
}
