// Tests de Trinity como entidad única (Apex 9): bus/pizarra con dominios
// de escritura únicos, arbitraje determinista con techos duros,
// comunicación que cambia decisiones, aprendizaje acotado y toggles que
// degradan con compensación. Importa el bundle dist como apex8.test.mjs:
// ejecutar tras `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Trinity, generateWorld } from '../dist/priomgl-engine.mjs';

const W = 160, H = 90;
function rng(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}
function scene(kind) {
  const r = rng(42), lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0.35;
    if (kind === 'sin') v = 0.3 + 0.4 * Math.sin((y * W + x) * 0.01);
    if (kind === 'flat') v = 0.4;
    if (kind === 'left-noise') v = 0.35 + (x < W / 2 ? (r() - 0.5) * 0.7 : 0);
    if (kind === 'checker') v = ((x + y) % 2 ? 0.9 : 0.1) + (r() - 0.5) * 0.2;
    if (kind === 'noisy') v = (x > W / 2 ? 0.8 : 0.25) + (r() - 0.5) * 0.35;
    lum[y * W + x] = Math.max(0, Math.min(1, v));
  }
  return lum;
}
const newTrinity = (opts) => new Trinity(generateWorld(8, 240), opts);

test('Trinity: entidad única con tres núcleos y dominios propios', () => {
  const t = newTrinity();
  assert.equal(t.cores.caine.core, t.caine);
  assert.equal(t.cores.abel.core, t.abel);
  assert.equal(t.cores.adan.core, t.adan);
  const domains = [t.cores.caine.domain, t.cores.abel.domain, t.cores.adan.domain];
  assert.equal(new Set(domains).size, 3);
  assert.ok(t.cores.caine.enabled && t.cores.abel.enabled && t.cores.adan.enabled);
  t.enabled.abel = false; // compatibilidad: mutación directa como la demo
  assert.equal(t.cores.abel.enabled, false);
});

test('bus: publica y consume los tres dominios por ciclo', () => {
  const t = newTrinity();
  t.plan(scene('noisy'), W, H);
  const snap = t.messages();
  assert.equal(snap.messagesPerCycle, 3);
  assert.equal(snap.totalMessages, 3);
  assert.equal(snap.last['caine.budget'].from, 'caine');
  assert.equal(snap.last['caine.budget'].tiles.length, 48);
  assert.equal(snap.last['abel.demand'].tileDemand.length, 48);
  assert.equal(snap.last['adan.residual'].tileResidual.length, 48);
  assert.equal(snap.last['abel.demand'].cycle, 1);
  t.plan(scene('noisy'), W, H);
  assert.equal(t.messages().totalMessages, 6);
  assert.equal(t.messages().last['caine.budget'].cycle, 2);
  const d = t.diagnostics();
  assert.equal(d.messagesPerCycle, 3);
  assert.equal(d.totalMessages, 6);
  assert.equal(d.lastMessages['abel.demand'].source, 'abel');
});

test('bus: ningún núcleo escribe en el dominio de otro', () => {
  const t = newTrinity();
  assert.throws(
    () => t.bus.publish({
      type: 'caine.budget', from: 'abel', cycle: 1, tiles: [],
      totalBudget: 0, meanTargetSpp: 0, budgetScale: 1,
      degraded: false, source: 'caine',
    }),
    /solo puede escribirlo 'caine'/);
  assert.throws(
    () => t.bus.publish({
      type: 'adan.residual', from: 'caine', cycle: 1, residualError: 0,
      tileResidual: [], coverage: 0, reinforced: 0,
      degraded: false, source: 'adan',
    }),
    /solo puede escribirlo 'adan'/);
  // El dueño sí puede publicar en su dominio.
  t.bus.publish({
    type: 'trinity.learning', from: 'trinity', cycle: 1,
    errorBefore: 0.01, errorAfter: 0.005, budgetScale: 1.05, adanBiasOffset: 0,
  });
  assert.equal(t.messages().last['trinity.learning'].budgetScale, 1.05);
});

test('arbitraje: techos duros aunque la demanda exceda el presupuesto', () => {
  for (const kind of ['sin', 'checker', 'left-noise', 'noisy', 'flat']) {
    for (const budgetTotal of [2, 5, 20]) {
      const t = newTrinity({ budgetTotal });
      let plan;
      for (let c = 0; c < 3; c++) plan = t.plan(scene(kind), W, H);
      const sum = plan.extraSamples.reduce((a, b) => a + b, 0);
      assert.equal(sum, plan.allocatedSamples);
      assert.ok(sum <= plan.totalBudget,
        `${kind}/${budgetTotal}: suma ${sum} > presupuesto ${plan.totalBudget}`);
      assert.equal(plan.remanente, plan.totalBudget - sum);
      // Techo por píxel: maxExtra de su tile y 14 absoluto.
      const tileSums = new Array(48).fill(0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const ti = Math.min(5, Math.floor(y * 6 / H)) * 8 +
                   Math.min(7, Math.floor(x * 8 / W));
        const v = plan.extraSamples[y * W + x];
        assert.ok(v <= Math.min(plan.tiles[ti].maxExtra, 14),
          `${kind}: píxel ${v} supera techo del tile ${ti}`);
        tileSums[ti] += v;
      }
      // Techo por tile: la suma del tile no supera su presupuesto.
      for (let ti = 0; ti < 48; ti++)
        assert.ok(tileSums[ti] <= plan.arbitration.tileBudgets[ti],
          `${kind}: tile ${ti} suma ${tileSums[ti]} > ${plan.arbitration.tileBudgets[ti]}`);
      assert.ok(Math.abs(plan.averageSpp - (2 + sum / (W * H))) < 1e-9);
    }
  }
  // En la escena senoidal la demanda de Abel supera el presupuesto de
  // Caine y aun así el techo manda: es el conflicto resuelto sin choque.
  const t = newTrinity();
  const plan = t.plan(scene('sin'), W, H);
  assert.ok(t.messages().last['abel.demand'].totalDemand > plan.totalBudget);
  assert.ok(plan.allocatedSamples <= plan.totalBudget);
});

test('comunicación: Abel reparte ponderado por ruido dentro del techo', () => {
  const t = newTrinity();
  // Tras unos ciclos la retroalimentación de demanda/residual ya ha
  // reasignado los techos de Caine hacia la mitad ruidosa.
  let plan;
  for (let c = 0; c < 3; c++) plan = t.plan(scene('left-noise'), W, H);
  const pairs = [...plan.predictedNoise].map((noise, i) => [noise, plan.extraSamples[i]]);
  pairs.sort((a, b) => a[0] - b[0]);
  const q = Math.floor(pairs.length / 4);
  const meanExtra = (arr) => arr.reduce((a, p) => a + p[1], 0) / arr.length;
  assert.ok(meanExtra(pairs.slice(-q)) > meanExtra(pairs.slice(0, q)),
    'el cuartil con más ruido debe recibir más muestras');
});

test('comunicación: la demanda y el residual reasignan a Caine al ciclo siguiente', () => {
  const t = newTrinity();
  const lum = scene('left-noise'); // ruido solo en la mitad izquierda
  const gap = (plan) => {
    const mean = (tiles) => tiles.reduce((a, x) => a + x.priority, 0) / tiles.length;
    return mean(plan.tiles.filter(x => x.cx < 4)) -
           mean(plan.tiles.filter(x => x.cx >= 4));
  };
  const first = t.plan(lum, W, H);
  let plan = first;
  for (let c = 0; c < 5; c++) plan = t.plan(lum, W, H);
  // La red de Caine prefiere la mitad plana en esta escena sintética; la
  // demanda de Abel y el residual de Adán corrigen la brecha de forma
  // medible ciclo a ciclo (con histéresis, sin oscilar), aunque la red
  // siga pesando en el resultado final.
  assert.ok(gap(plan) > gap(first) + 0.1,
    `la brecha de prioridad debe corregirse hacia el ruido: ${gap(first)} -> ${gap(plan)}`);
  // Y Adán refuerza de verdad donde su ruido y la demanda lo piden.
  assert.ok(plan.reinforcedSamples > 0, 'debe haber refuerzo de Adán');
  assert.equal(t.diagnostics().cores.adan.reinforced, plan.reinforcedSamples);
  assert.ok(t.messages().last['adan.residual'].coverage > 0);
});

test('aprendizaje: observeFrame mide error y ajusta dentro de límites', () => {
  const t = newTrinity();
  assert.equal(t.observeFrame(scene('flat'), W, H).ok, false); // sin preview
  const r = rng(7), clean = new Float32Array(W * H), noisy = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    clean[i] = i % W > W / 2 ? 0.8 : 0.25;
    noisy[i] = Math.max(0, Math.min(1, clean[i] + (r() - 0.5) * 0.35));
  }
  t.plan(noisy, W, H);
  const obs = t.observeFrame(clean, W, H);
  assert.equal(obs.ok, true);
  assert.ok(obs.errorAfter < obs.errorBefore, 'el denoise de Adán reduce el error');
  assert.ok(obs.budgetScale > 1 && obs.budgetScale <= 2);
  const d = t.diagnostics();
  assert.equal(d.errorBefore, obs.errorBefore);
  assert.equal(d.learnedBudgetScale, obs.budgetScale);
  assert.equal(d.learning.observations, 1);
  assert.equal(t.messages().last['trinity.learning'].cycle, 1);
});

test('aprendizaje acotado tras muchos ciclos adversos', () => {
  const t = newTrinity();
  const w = 96, h = 54; // tamaño menor: son 200 ciclos adversos
  const left = new Float32Array(w * h), right = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    left[y * w + x] = x < w / 2 ? 1 : 0;
    right[y * w + x] = x < w / 2 ? 0 : 1;
  }
  for (let c = 0; c < 200; c++) {
    t.plan(c % 2 ? left : right, w, h);
    t.observeFrame(c % 2 ? right : left, w, h); // error máximo alternante
    t.observeError(c % 2 ? 1 : 0); // y extremos directos de MSE
  }
  const s = t.exportLearning();
  assert.ok(s.budgetScale >= 0.5 && s.budgetScale <= 2, `budgetScale=${s.budgetScale}`);
  assert.ok(s.tileBias.every(b => Math.abs(b) <= 0.3), 'sesgos de tile acotados');
  assert.ok(Math.abs(s.adanBiasOffset) <= 0.15, 'sesgo de Adán acotado');
  const plan = t.plan(scene('noisy'), W, H); // sigue planificando bien
  assert.ok(plan.allocatedSamples <= plan.totalBudget);
  assert.ok(plan.averageSpp > 2 && plan.averageSpp < 16);
});

test('aprendizaje desactivado: mide pero no cambia el estado', () => {
  const t = newTrinity({ learning: false });
  t.plan(scene('noisy'), W, H);
  const obs = t.observeFrame(scene('flat'), W, H);
  assert.equal(obs.ok, true);
  assert.equal(t.budgetScale, 1);
  assert.equal(t.observeError(1), 1);
  assert.equal(t.exportLearning().observations, 0);
});

test('toggles: apagar un núcleo degrada visible y Trinity compensa', () => {
  const lum = scene('noisy');
  // Sin Caine: presupuesto uniforme, Abel/Adán siguen diferenciando.
  let t = newTrinity({ enabled: { caine: false } });
  let plan = t.plan(lum, W, H);
  assert.ok(plan.tiles.every(x => x.maxExtra === 14 && x.lod === 0));
  assert.ok(Math.max(...plan.tiles.map(x => x.targetSpp)) -
            Math.min(...plan.tiles.map(x => x.targetSpp)) < 1e-9);
  assert.equal(t.messages().last['caine.budget'].degraded, true);
  assert.equal(t.messages().last['caine.budget'].source, 'uniforme');
  assert.ok(plan.averageSpp > 3);
  assert.equal(t.diagnostics().cores.caine.enabled, false);
  // Sin Abel: la demanda sale del ruido de Adán y el plan no colapsa.
  t = newTrinity({ enabled: { abel: false } });
  plan = t.plan(lum, W, H);
  assert.equal(t.messages().last['abel.demand'].source, 'adan');
  assert.equal(t.messages().last['abel.demand'].degraded, true);
  assert.ok(plan.averageSpp > 3, `sin Abel avgSpp=${plan.averageSpp}`);
  assert.ok(plan.allocatedSamples <= plan.totalBudget);
  // Sin Adán: sin refuerzo ni residual; Caine usa la demanda de Abel.
  t = newTrinity({ enabled: { adan: false } });
  for (let c = 0; c < 3; c++) plan = t.plan(scene('left-noise'), W, H);
  assert.equal(plan.reinforcedSamples, 0);
  assert.equal(t.messages().last['adan.residual'].residualError, 0);
  assert.equal(t.messages().last['adan.residual'].degraded, true);
  assert.ok(plan.averageSpp > 3);
  // Sin ninguno: reparto uniforme dentro del techo, sin romperse.
  t = newTrinity({ enabled: { caine: false, abel: false, adan: false } });
  plan = t.plan(lum, W, H);
  assert.equal(t.messages().last['abel.demand'].source, 'uniforme');
  assert.ok(plan.allocatedSamples <= plan.totalBudget);
  assert.ok(plan.averageSpp > 4 && plan.averageSpp < 6);
  assert.ok(Math.max(...plan.extraSamples) <= 14);
});

test('export/import/reset del aprendizaje, sin localStorage en Node', () => {
  const t = newTrinity();
  for (let c = 0; c < 10; c++) {
    t.plan(scene('noisy'), W, H);
    t.observeFrame(scene('flat'), W, H);
  }
  const state = t.exportLearning();
  assert.equal(state.version, 2);
  assert.ok(state.governor && state.governor.resolutionScale >= 0.5);
  assert.equal(state.tileBias.length, 48);
  const restored = newTrinity({ learningState: state });
  assert.equal(restored.budgetScale, t.budgetScale);
  assert.deepEqual(restored.exportLearning().tileBias, state.tileBias);
  assert.equal(restored.exportLearning().adanBiasOffset, state.adanBiasOffset);
  // Valores fuera de límite se acotan al importar; versión mala se rechaza.
  assert.equal(restored.importLearning({
    version: 1, budgetScale: 99, tileBias: [5, -5],
    adanBiasOffset: -9, observations: 3, errorEma: 0.01,
  }), true);
  const clamped = restored.exportLearning();
  assert.equal(clamped.budgetScale, 2);
  assert.equal(clamped.tileBias[0], 0.3);
  assert.equal(clamped.tileBias[1], -0.3);
  assert.equal(clamped.adanBiasOffset, -0.15);
  assert.equal(restored.importLearning({ version: 99 }), false);
  assert.equal(restored.importLearning(null), false);
  restored.resetLearning();
  const fresh = restored.exportLearning();
  assert.equal(fresh.budgetScale, 1);
  assert.ok(fresh.tileBias.every(b => b === 0));
  assert.equal(fresh.adanBiasOffset, 0);
  assert.equal(fresh.observations, 0);
});

test('compatibilidad: firmas que consumen engine y demo', () => {
  const t = newTrinity();
  const plan = t.plan(scene('sin'), W, H);
  assert.equal(plan.extraSamples.length, W * H);
  assert.equal(plan.tiles.length, 48);
  assert.ok(plan.averageSpp > 2 && plan.averageSpp < 16);
  assert.ok(plan.meanNoise >= 0 && plan.meanNoise <= 1);
  assert.ok(plan.ms.caine >= 0 && plan.ms.abel >= 0 && plan.ms.adan >= 0);
  const d = t.diagnostics();
  assert.equal(d.frames, 1);
  assert.deepEqual(d.enabled, { caine: true, abel: true, adan: true });
  assert.equal(d.tiles, 48);
  assert.ok(Array.isArray(d.tileTargetRange));
  assert.equal(typeof d.abelUsedWasm, 'boolean');
  assert.equal(typeof t.caine.chunkLod, 'function');
  const scale = t.observeError(0.01);
  assert.ok(scale > 1 && scale <= 2);
  assert.equal(t.budgetScale, scale);
});


test('gobernador de calidad: acotado, histéresis y objetivo configurable', () => {
  const t = newTrinity();
  let g = t.governQuality(8, { targetFps: 60 });
  assert.ok(g.resolutionScale <= 1 && g.foliageDensity <= 1);
  for (let i = 0; i < 40; i++) g = t.governQuality(40, { targetFps: 60 });
  assert.ok(g.overloaded);
  assert.ok(g.resolutionScale >= 0.5 && g.resolutionScale < 1, `res ${g.resolutionScale}`);
  assert.ok(g.foliageDensity >= 0.35 && g.foliageDensity < 1);
  assert.ok(g.lodBias > 0 && g.lodBias <= 1);
  assert.ok(g.sppScale >= 0.6 && g.sppScale <= 1.3);
  assert.ok(Math.abs(g.targetMs - 1000 / 60) < 0.01);
  const d = t.diagnostics();
  assert.ok(d.governor && d.governor.resolutionScale === g.resolutionScale);
  // Recuperación con margen amplio, sin salir de límites.
  for (let i = 0; i < 80; i++) g = t.governQuality(4, { targetFps: 60 });
  assert.ok(g.resolutionScale <= 1 && g.foliageDensity <= 1 && g.lodBias >= -1);
  // Objetivo más exigente: 120 fps => targetMs menor.
  const g2 = t.governQuality(8, { targetFps: 120 });
  assert.ok(Math.abs(g2.targetMs - 1000 / 120) < 0.01);
});

test('aprendizaje v2: migra v1, persiste gobernador y reset lo limpia', () => {
  const t = newTrinity();
  assert.equal(t.importLearning({
    version: 1, budgetScale: 1.4, tileBias: [0.1], adanBiasOffset: 0.05,
    observations: 7, errorEma: 0.002,
  }), true);
  assert.equal(t.budgetScale, 1.4);
  for (let i = 0; i < 30; i++) t.governQuality(38, { targetFps: 60 });
  const state = t.exportLearning();
  assert.equal(state.version, 2);
  assert.ok(state.governor.resolutionScale < 1);
  const restored = newTrinity({ learningState: state });
  assert.equal(restored.diagnostics().governor.resolutionScale,
    state.governor.resolutionScale);
  restored.resetLearning();
  const fresh = restored.exportLearning();
  assert.equal(fresh.governor.resolutionScale, 1);
  assert.equal(fresh.governor.foliageDensity, 1);
});
