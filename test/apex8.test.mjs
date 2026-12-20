import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Vec3, Mat4, Quat, Abel, Adan, Caine, Trinity, generateWorld,
  abelFeatures, adanFeatures, tileFeatures, makeTestGLB, loadGLTF, mse,
} from '../dist/priomgl-engine.mjs';

test('math: Mat4 inversa y compose', () => {
  const m = new Mat4().compose(new Vec3(3, -2, 5),
    new Quat().setFromAxisAngle(new Vec3(0, 1, 0), 0.7), new Vec3(2, 1, 3));
  const inv = m.clone().invert();
  const id = m.clone().multiply(inv);
  for (let i = 0; i < 16; i++)
    assert.ok(Math.abs(id.e[i] - (i % 5 === 0 ? 1 : 0)) < 1e-4, `e[${i}]=${id.e[i]}`);
});
test('Caine genera mundo reproducible por semilla', () => {
  const a = generateWorld(8, 240), b = generateWorld(8, 240), c = generateWorld(9, 240);
  assert.equal(a.objects.length, b.objects.length);
  assert.ok(a.objects.length > 200);
  assert.notEqual(a.heightAt(10, 10), c.heightAt(10, 10));
  assert.ok(a.heightAt(a.lakeCenter[0], a.lakeCenter[1]) < 0);
});
test('Abel: features y plan con presupuesto', () => {
  const w = 32, h = 24, img = new Float32Array(w * h);
  for (let i = 0; i < img.length; i++) img[i] = (i % 7) / 7;
  const f = abelFeatures(img, w, h, 10, 10);
  assert.equal(f.length, 7);
  assert.ok(f.every(v => v >= 0 && v <= 1));
  const plan = new Abel().analyze(img, w, h, { targetAverageSpp: 5, maxExtra: 14 });
  assert.ok(Math.abs(plan.averageSpp - 5) < 0.05, `avgSpp=${plan.averageSpp}`);
  assert.ok(Math.max(...plan.extraSamples) <= 14);
  assert.ok(plan.meanNoise > 0 && plan.meanNoise < 1);
});
test('Adán: predicción, reparto y denoise reduce MSE', () => {
  const w = 48, h = 32, clean = new Float32Array(w * h), noisy = new Float32Array(w * h);
  let s = 42; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = x > w / 2 ? 0.8 : 0.25;
    clean[y * w + x] = v;
    noisy[y * w + x] = Math.max(0, Math.min(1, v + (rnd() - 0.5) * 0.35));
  }
  const adan = new Adan();
  assert.equal(adanFeatures(noisy, w, h, 5, 5).length, 3);
  const extra = adan.extraSamples(noisy, w, h);
  assert.ok(Math.max(...extra) <= 14);
  const denoised = adan.denoise(noisy, w, h);
  assert.ok(mse(denoised, clean) < mse(noisy, clean),
    `denoise ${mse(denoised, clean)} vs ruido ${mse(noisy, clean)}`);
});
test('Caine: features de tile y presupuesto', () => {
  const world = generateWorld(8, 240);
  const caine = new Caine(world, 5);
  const lum = new Float32Array(160 * 90).map((_, i) => ((i * 37) % 100) / 100);
  const feats = tileFeatures(lum.slice(0, 400), 20, 20, 0.4, 10, 0.3);
  assert.equal(feats.length, 6);
  const prio = caine.screenTilePriorities(lum, 160, 90, 8, 6);
  assert.equal(prio.length, 48);
  assert.ok(prio.every(p => p > 0 && p < 1));
  const tiles = caine.allocateBudget(prio, 8, 6);
  const mean = tiles.reduce((a, t) => a + t.targetSpp, 0) / tiles.length;
  assert.ok(mean > 2 && mean < 12, `meanTarget=${mean}`);
  assert.equal(caine.chunkLod(10), 0);
  assert.equal(caine.chunkLod(400), 3);
});
test('Trinity: plan completo Caine->Abel->Adán', () => {
  const world = generateWorld(8, 240);
  const trinity = new Trinity(world);
  const lum = new Float32Array(160 * 90).map((_, i) => 0.3 + 0.4 * Math.sin(i * 0.01));
  const plan = trinity.plan(lum, 160, 90);
  assert.equal(plan.extraSamples.length, 160 * 90);
  assert.equal(plan.tiles.length, 48);
  assert.ok(plan.averageSpp > 2 && plan.averageSpp < 16);
  assert.ok(plan.meanNoise >= 0 && plan.meanNoise <= 1);
  const d = trinity.diagnostics();
  assert.equal(d.frames, 1);
});
test('GLTF: parsea el GLB de prueba', async () => {
  const { root, meshes, triangles } = await loadGLTF(makeTestGLB());
  assert.equal(meshes, 2); // paredes + tejado, dos primitivas/materiales
  assert.ok(triangles >= 12);
  let found = 0;
  root.traverse(o => { if (o.geometry) found++; });
  assert.equal(found, 2);
});
