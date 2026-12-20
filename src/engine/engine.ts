// Motor PriomGL Apex 10 Trinity: loop, cámara cinemática/libre/táctil para inspeccionar
// la escena, clima, fauna, colisión cámara-terreno y Trinity Caine->Abel->Adán.
// Reimplementa lo valioso de engine/PriomEngine, physics/ y world/ del
// original sobre el renderizador Apex 7 extendido.
import { PerspectiveCamera } from '../renderer/core.js';
import { ParticleEmitter, ParticleSystem } from '../renderer/particles.js';
import { PriomRenderer } from '../renderer/index.js';
import { Vec3 } from '../math.js';
import { generateWorld, CaineWorld } from '../ai/caine.js';
import { Trinity } from '../ai/trinity.js';
import { buildWorld, applyWeather, Weather, WorldBuild } from './world.js';

export interface EngineOptions {
  seed?: number; backend?: 'webgpu' | 'webgl2' | 'auto';
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  cinematic?: boolean; hour?: number; weather?: Weather;
  aiWeights?: { caine?: number[]; abel?: number[]; adan?: number[] };
  /** Apex 9/10: carpeta de assets reales (texturas PBR + GLB + HDRI CC0). */
  targetFps?: number;
  assetBase?: string;
  /** Modelos GLB reales de la demostración, relativos a assetBase/models/. */
  demoModels?: string[];
}
const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

export class PriomEngine {
  canvas: HTMLCanvasElement;
  renderer: PriomRenderer;
  camera = new PerspectiveCamera(55, 1, 0.25, 900);
  world: CaineWorld;
  trinity: Trinity;
  build!: WorldBuild;
  ready: Promise<boolean>;
  running = false;
  cinematic: boolean;
  weather: Weather;
  hour: number;
  time = 0;
  fps = 0;
  private lastTs = 0;
  private raf = 0;
  private keys = new Set<string>();
  private yaw = 0.78; private pitch = -0.32;
  private velocityY = 0;
  private particles!: ParticleSystem;
  private precip: ParticleEmitter | null = null;
  private frame = 0;
  private previewPending = false;
  private chunkVisible = new Map<any, boolean>();
  onHud: ((info: any) => void) | null = null;
  assetBase: string;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  targetFps: number;
  /** Última decisión del gobernador de calidad de Trinity. */
  governor: any = null;
  private governorCooldown = 0;
  private demoModels?: string[];

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions = {}) {
    this.canvas = canvas;
    const seed = opts.seed ?? 8;
    this.world = generateWorld(seed, 240);
    this.trinity = new Trinity(this.world, {
      caineWeights: opts.aiWeights?.caine, abelWeights: opts.aiWeights?.abel, adanWeights: opts.aiWeights?.adan,
    });
    this.cinematic = opts.cinematic ?? true;
    this.weather = opts.weather ?? 'despejado';
    this.hour = opts.hour ?? 17.2;
    this.assetBase = opts.assetBase ?? '../assets';
    this.demoModels = opts.demoModels;
    this.quality = opts.quality ?? 'medium';
    this.targetFps = opts.targetFps ?? 60;
    this.renderer = new PriomRenderer(canvas, {
      backend: opts.backend === 'auto' ? undefined : opts.backend,
      quality: this.quality, exposure: 0.72,
      mobile: /Android|iPhone|iPad/i.test(navigator.userAgent),
      materialAssetBase: this.assetBase,
      targetFps: this.targetFps,
      environmentUrl: `${this.assetBase.replace(/\/$/, '')}/env/kiara_late_afternoon.jpg`,
    } as any);
    this.renderer.saturation = 1.36;
    (this.renderer as any).contrast = 1.09;
    this.ready = this.init();
    this.bindInput();
  }
  private async init(): Promise<boolean> {
    this.build = await buildWorld(this.world, this.world.seed, { assetBase: this.assetBase, models: this.demoModels });
    applyWeather(this.build.scene, this.weather, this.hour);
    this.particles = new ParticleSystem(this.renderer as any, 6000);
    const cf = this.build.campfire;
    const fire = ParticleSystem.createFire(ParticleEmitter, cf.x, cf.y + 0.3, cf.z, 1.4);
    this.particles.addEmitter(fire);
    this.updatePrecip();
    const ok = await this.renderer.readyPromise;
    // Apex 9: esperar (con tope) a que las texturas PBR reales sustituyan
    // el fallback procedural, para que la primera captura ya las muestre.
    await Promise.race([
      (this.renderer as any).materialReadyPromise ?? Promise.resolve(true),
      new Promise(r => setTimeout(r, 20000)),
    ]);
    // Plan inicial sin preview: presupuesto uniforme de Caine.
    const lum = new Float32Array(128 * 72).fill(0.4);
    const plan = this.trinity.plan(lum, 128, 72);
    this.renderer.setAIPlan(plan.extraSamples, plan.width, plan.height);
    return ok;
  }
  private updatePrecip(): void {
    if (!this.particles) return;
    if (this.precip) {
      this.precip.active = false;
      this.particles.emitters = this.particles.emitters.filter(e => e !== this.precip);
      this.precip = null;
    }
    const center = (this.camera.position as any).clone().add(new Vec3(0, 6, 0));
    if (this.weather === 'lluvia') this.precip = ParticleSystem.createRain(ParticleEmitter, center.x, center.y + 24, center.z, 90);
    else if (this.weather === 'nieve') this.precip = ParticleSystem.createSnow(ParticleEmitter, center.x, center.y + 20, center.z, 90);
    if (this.precip) this.particles.addEmitter(this.precip);
  }
  setWeather(w: Weather): void {
    this.weather = w;
    if (this.build) applyWeather(this.build.scene, w, this.hour);
    this.updatePrecip();
  }
  setHour(h: number): void {
    this.hour = h;
    if (this.build) applyWeather(this.build.scene, this.weather, h);
  }
  private bindInput(): void {
    window.addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (e.code === 'KeyC') this.cinematic = !this.cinematic;
      if (['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)) this.cinematic = false;
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    this.canvas.addEventListener('click', () => {
      if (!this.cinematic && document.pointerLockElement !== this.canvas)
        this.canvas.requestPointerLock?.();
    });
    document.addEventListener('mousemove', e => {
      if (document.pointerLockElement !== this.canvas) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - e.movementY * 0.0022));
    });
    // Táctil: mitad izquierda joystick de movimiento, derecha mirar.
    let joyId: number | null = null, lookId: number | null = null;
    let joyStart = [0, 0], lookLast = [0, 0];
    const joyVec = [0, 0];
    (this as any)._joyVec = joyVec;
    this.canvas.addEventListener('touchstart', e => {
      e.preventDefault(); this.cinematic = false;
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < innerWidth * 0.45 && joyId === null) { joyId = t.identifier; joyStart = [t.clientX, t.clientY]; }
        else if (lookId === null) { lookId = t.identifier; lookLast = [t.clientX, t.clientY]; }
      }
    }, { passive: false });
    this.canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) {
          joyVec[0] = Math.max(-1, Math.min(1, (t.clientX - joyStart[0]) / 55));
          joyVec[1] = Math.max(-1, Math.min(1, (t.clientY - joyStart[1]) / 55));
        } else if (t.identifier === lookId) {
          this.yaw -= (t.clientX - lookLast[0]) * 0.005;
          this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - (t.clientY - lookLast[1]) * 0.005));
          lookLast = [t.clientX, t.clientY];
        }
      }
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) { joyId = null; joyVec[0] = joyVec[1] = 0; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    this.canvas.addEventListener('touchend', end);
    this.canvas.addEventListener('touchcancel', end);
  }
  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000 || 1 / 60);
      this.lastTs = ts;
      this.step(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { this.running = false; cancelAnimationFrame(this.raf); }
  /** Avanza y renderiza un frame (también usado por la verificación). */
  step(dt: number): void {
    if (!this.build) return;
    this.time += dt;
    this.frame++;
    this.fps = this.fps * 0.92 + (1 / Math.max(dt, 1e-4)) * 0.08;
    this.updateCamera(dt);
    // Fauna
    for (const f of this.build.fauna) {
      f.angle += f.speed * dt;
      const x = f.center.x + Math.cos(f.angle) * f.radius;
      const z = f.center.z + Math.sin(f.angle) * f.radius;
      const y = Math.max(0.2, this.world.heightAt(x, z));
      (f.mesh.position as any).set(x, y + Math.abs(Math.sin(this.time * 6 + f.angle * 4)) * 0.12, z);
      const heading = f.angle + (f.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      (f.mesh.rotation as any).setFromAxisAngle(new Vec3(0, 1, 0), -heading);
    }
    // Gobernador de calidad Trinity: escala de resolución, densidad de
    // follaje y sesgo LOD según presupuesto de frame (con histéresis).
    if ((this.frame === 6 || this.frame % 20 === 0) && typeof (this.trinity as any).governQuality === 'function') {
      const frameMs = this.fps > 0 ? 1000 / this.fps : 16.7;
      this.governor = (this.trinity as any).governQuality(frameMs, { targetFps: this.targetFps });
      if (this.governor?.resolutionScale)
        (this.renderer as any).setQualityScale?.(this.governor.resolutionScale);
    }
    const govFoliage = this.governor?.foliageDensity ?? 1;
    const lodBias = this.governor?.lodBias ?? 0;
    const preset = (this.renderer as any).qualityPreset ?? null;
    const qualityFoliage = preset?.foliageDensity ?? 1;
    const qualityGrass = preset?.grassDensity ?? 1;
    // Culling/LOD de chunks por distancia con histéresis (Caine streaming).
    // Apex 10: copa cercana <-> impostor lejano según distancia + sesgo LOD
    // de Trinity; densidad por calidad x gobernador.
    const cam = this.camera.position;
    for (const chunk of this.build.chunks) {
      const d = Math.hypot(chunk.center.x - cam.x, chunk.center.z - cam.z);
      const was = this.chunkVisible.get(chunk.mesh) ?? true;
      let visible = was ? d < 320 : d < 285;
      const lodDist = 165 - lodBias * 55;
      if (chunk.kind === 'canopyNear') visible = visible && (was ? d < lodDist + 25 : d < lodDist);
      if (chunk.kind === 'canopyFar') visible = visible && (was ? d >= lodDist - 25 : d >= lodDist);
      this.chunkVisible.set(chunk.mesh, visible);
      chunk.mesh.visible = visible;
      const lod = this.trinity.caine.chunkLod(d + lodBias * 60);
      const baseDensity = lod === 0 ? 1 : lod === 1 ? 0.8 : lod === 2 ? 0.55 : 0.3;
      const density = Math.max(0.12, baseDensity * qualityFoliage * govFoliage);
      chunk.mesh.count = Math.max(1, Math.round(chunk.fullCount * density));
    }
    if (this.build.grassMesh) {
      const full = this.build.stats.grass;
      const target = Math.max(0, Math.min(full,
        Math.round(full * qualityGrass * govFoliage)));
      if (this.build.grassMesh.count !== target) this.build.grassMesh.count = target;
    }
    this.particles?.update(dt);
    this.renderer.render(this.build.scene, this.camera);
    // Ciclo Trinity: preview del frame -> plan para el siguiente.
    if (this.frame % 10 === 0 && !this.previewPending && this.renderer.ready) {
      this.previewPending = true;
      this.renderer.readPreviewLuminance(128, 72).then(lum => {
        this.previewPending = false;
        if (!lum) return;
        // Trinity aprende del error real entre frames antes de planificar.
        (this.trinity as any).observeFrame?.(lum, 128, 72);
        const plan = this.trinity.plan(lum, 128, 72);
        this.renderer.setAIPlan(plan.extraSamples, plan.width, plan.height);
      }).catch(() => { this.previewPending = false; });
    }
    if (this.onHud && this.frame % 10 === 0) this.onHud(this.hudInfo());
  }
  private updateCamera(dt: number): void {
    const cam = this.camera;
    if (this.cinematic) {
      const t = this.time * 0.045;
      const pts: [number, number, number][] = [
        [68, 30, 68], [24, 24, 78], [-48, 29, 48], [-74, 34, -20],
        [-22, 26, -74], [42, 29, -62], [78, 35, 6], [68, 30, 68],
      ];
      const seg = Math.floor(t) % (pts.length - 1), f = t - Math.floor(t);
      const p = (i: number) => pts[(seg + i + pts.length - 1) % (pts.length - 1)];
      const pos = [0, 1, 2].map(k => catmull(p(-1)[k], p(0)[k], p(1)[k], p(2)[k], f));
      (cam.position as any).set(pos[0], Math.max(pos[1], this.world.heightAt(pos[0], pos[2]) + 4), pos[2]);
      cam.lookAt(new Vec3(this.world.lakeCenter[0] * 0.22, 2.5, this.world.lakeCenter[1] * 0.22));
      this.yaw = Math.atan2(-(cam.position.x), -(cam.position.z));
    } else {
      const speed = this.keys.has('ShiftLeft') ? 34 : 16;
      const fwd = new Vec3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new Vec3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new Vec3();
      if (this.keys.has('KeyW')) move.add(fwd);
      if (this.keys.has('KeyS')) move.addScaled(fwd, -1);
      if (this.keys.has('KeyD')) move.add(right);
      if (this.keys.has('KeyA')) move.addScaled(right, -1);
      const joy = (this as any)._joyVec as number[];
      if (joy) { move.addScaled(fwd, -joy[1]); move.addScaled(right, joy[0]); }
      if (move.lengthSq() > 0) (cam.position as any).addScaled(move.normalize(), speed * dt);
      // Colisión cámara-terreno (sistema de física del motor, sin gameplay).
      const ground = Math.max(0.4, this.world.heightAt(cam.position.x, cam.position.z)) + 1.8;
      if (this.keys.has('Space') && cam.position.y <= ground + 0.05) this.velocityY = 7.5;
      this.velocityY -= 22 * dt;
      cam.position.y += this.velocityY * dt;
      if (cam.position.y < ground) { cam.position.y = ground; this.velocityY = 0; }
      const lim = this.world.size / 2 - 4;
      cam.position.x = Math.max(-lim, Math.min(lim, cam.position.x));
      cam.position.z = Math.max(-lim, Math.min(lim, cam.position.z));
      const look = (cam.position as any).clone().add(new Vec3(
        -Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)));
      cam.lookAt(look);
    }
  }
  /** Reinicia el aprendizaje en línea de Trinity (y su persistencia). */
  resetTrinityLearning(): void { (this.trinity as any).resetLearning?.(); }
  hudInfo(): any {
    const d = this.renderer.getDiagnostics();
    return {
      backend: d.backend, ready: d.ready, fps: Math.round(this.fps),
      drawCalls: d.drawCalls, triangles: d.triangles, dynamicScale: d.dynamicScale,
      passTimesMs: d.passTimesMs, world: this.build?.stats,
      trinity: this.trinity.diagnostics(),
      governor: this.governor,
      weather: this.weather, hour: this.hour, cinematic: this.cinematic,
    };
  }
}
