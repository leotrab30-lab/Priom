// Simula 120 ciclos de Trinity con una escena sintética cambiante (zonas
// de ruido distinto y un disco de alto contraste que se mueve) y compara
// la misma semilla con aprendizaje en línea y sin él. El ruido de la
// preview depende de las muestras que el plan anterior asignó a cada
// píxel, así que aprender (subir presupuesto donde queda error) tiene un
// efecto medible, y también un coste en spp que el informe declara.
//
// Apex 10: además simula el gobernador de calidad dinámico con una carga
// de frame sintética variable (calma, rampa a carga pesada, bajada,
// pico y asentamiento) en tres brazos con la misma semilla: sin
// gobernador, gobernador reactivo (sin aprendizaje) y gobernador con
// aprendizaje (modelo de coste + aprendizaje por error temporal). El
// frameMs sintético depende de los mandos aplicados (resolución^1.8,
// follaje, spp del plan y LOD) y el error se mide de verdad con
// observeFrame sobre la misma escena cambiante.
//
// Uso: npm run build && node scripts/trinity-learning.mjs
// Escribe ai/trained/trinity-learning-report.json con los números reales.
// PRIOMGL_BUNDLE permite apuntar a un bundle aislado solo para verificar
// el script sin tocar dist; por defecto importa dist como train-ai.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bundle = process.env.PRIOMGL_BUNDLE ?? '../dist/priomgl-engine.mjs';
const { Trinity, generateWorld } = await import(bundle);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 96, H = 54, CYCLES = 120, SEED = 20261220;

// RNG determinista con gaussianas (Box-Muller): misma semilla, mismo ruido.
function makeRng(seed) {
  let s = seed >>> 0, spare = null;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const gauss = () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0, v = 0;
    while (u === 0) u = next();
    const r = Math.sqrt(-2 * Math.log(u)), a = 2 * Math.PI * next();
    spare = r * Math.sin(a);
    return r * Math.cos(a);
  };
  return { next, gauss };
}

// Escena limpia del ciclo: fondo suave, disco brillante que se mueve y una
// franja vertical de detalle. La complejidad por zona decide el ruido base.
function cleanScene(cycle) {
  const clean = new Float32Array(W * H), zone = new Float32Array(W * H);
  const cx = (cycle * 1.7) % (W + 30) - 15, cy = H / 2 + 12 * Math.sin(cycle * 0.11);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    let v = 0.3 + 0.18 * Math.sin(x / W * Math.PI) + 0.08 * (y / H);
    let sigma = x < W / 3 ? 0.03 : 0.08; // izquierda calma, resto medio
    if (x > W * 0.72 && x < W * 0.8) { v += ((x + y) % 4 < 2 ? 0.16 : -0.1); sigma = 0.12; }
    if (Math.hypot(x - cx, y - cy) < 13) { v = 0.86; sigma = 0.17; }
    clean[i] = Math.max(0, Math.min(1, v));
    zone[i] = sigma;
  }
  return { clean, zone };
}

function simulate(learning) {
  const rng = makeRng(SEED);
  const trinity = new Trinity(generateWorld(8, 240), {
    learning, persistLearning: false,
  });
  let extraPrev = new Uint8Array(W * H).fill(3);
  const errors = [], spp = [], temporal = [], motion = [];
  let reinforcedTotal = 0;
  for (let cycle = 1; cycle <= CYCLES; cycle++) {
    const { clean, zone } = cleanScene(cycle);
    // Preview ruidosa: a más muestras asignadas antes, menos ruido ahora
    // (sigma normalizado a spp total 5, como el presupuesto por defecto).
    const preview = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const sigma = zone[i] * Math.sqrt(5 / (2 + extraPrev[i]));
      preview[i] = Math.max(0, Math.min(1, clean[i] + rng.gauss() * sigma));
    }
    const plan = trinity.plan(preview, W, H);
    const obs = trinity.observeFrame(clean, W, H);
    errors.push(obs.errorAfter);
    temporal.push(obs.temporalError ?? obs.errorBefore);
    motion.push(obs.motionEstimate ?? 0);
    spp.push(plan.averageSpp);
    reinforcedTotal += plan.reinforcedSamples;
    extraPrev = plan.extraSamples;
  }
  const tail = (arr) => arr.slice(-30);
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = (arr) => {
    const m = mean(arr);
    return mean(arr.map(v => (v - m) * (v - m)));
  };
  const d = trinity.diagnostics();
  return {
    errorMedioFinal30: mean(tail(errors)),
    errorMedioTotal: mean(errors),
    errorTemporalMedioFinal30: mean(tail(temporal)),
    movimientoEstimadoMedioFinal30: mean(tail(motion)),
    presupuestoMedioSppFinal30: mean(tail(spp)),
    presupuestoMedioSppTotal: mean(spp),
    estabilidadVarianzaSppFinal30: variance(tail(spp)),
    budgetScaleFinal: trinity.budgetScale,
    adanBiasOffsetFinal: d.learning.adanBiasOffset,
    tileBiasRango: d.learning.tileBiasRange,
    refuerzosTotales: reinforcedTotal,
    mensajesTotales: d.totalMessages,
    mensajesPorCiclo: d.messagesPerCycle,
  };
}

// --- Gobernador de calidad: carga sintética variable, tres brazos. ---
const GOV_W = 64, GOV_H = 36, GOV_FRAMES = 360, TARGET_FPS = 60;
const TARGET_MS = 1000 / TARGET_FPS;

// Carga base (ms a calidad plena, sin coste fijo) por fase: calma,
// rampa a pesada, pesada sostenida, bajada, pico corto y asentamiento
// ligeramente por encima del presupuesto para medir estabilidad.
function baseLoadMs(frame) {
  const ramp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  if (frame <= 60) return 11;
  if (frame <= 120) return ramp(11, 27, (frame - 60) / 60);
  if (frame <= 180) return 27;
  if (frame <= 240) return ramp(27, 12, (frame - 180) / 60);
  if (frame <= 270) return 30;
  if (frame <= 300) return ramp(30, 17, (frame - 270) / 30);
  return 17;
}

// modo: 'sin-gobernador' | 'reactivo' (gobernador sin aprendizaje) |
// 'con-aprendizaje' (gobernador + modelo de coste + error temporal).
function simulateGovernor(modo) {
  const rng = makeRng(SEED);
  const frameRng = makeRng(SEED ^ 0x9e3779b9);
  const trinity = new Trinity(generateWorld(8, 240), {
    learning: modo === 'con-aprendizaje', persistLearning: false,
  });
  if (typeof trinity.governQuality !== 'function')
    throw new Error('el bundle no trae governQuality: ejecuta npm run build');
  let extraPrev = new Uint8Array(GOV_W * GOV_H).fill(3);
  let quality = {
    resolutionScale: 1, foliageDensity: 1, lodBias: 0, sppScale: 1,
  };
  const frameMs = [], scales = [], errors = [], spp = [], temporal = [];
  let ajustes = 0, cambiosDireccion = 0, ultimaDireccion = 0;
  for (let frame = 1; frame <= GOV_FRAMES; frame++) {
    // Escena a GOV_W x GOV_H reutilizando la escena limpia de 96x54 por
    // submuestreo de índices (misma semilla y mismo disco móvil).
    const { clean: cleanBig, zone: zoneBig } = cleanScene(frame);
    const clean = new Float32Array(GOV_W * GOV_H);
    const preview = new Float32Array(GOV_W * GOV_H);
    for (let y = 0; y < GOV_H; y++) for (let x = 0; x < GOV_W; x++) {
      const i = y * GOV_W + x;
      const j = Math.floor(y * H / GOV_H) * W + Math.floor(x * W / GOV_W);
      clean[i] = cleanBig[j];
      const sigma = zoneBig[j] * Math.sqrt(5 / (2 + extraPrev[i]));
      preview[i] = Math.max(0, Math.min(1, clean[i] + rng.gauss() * sigma));
    }
    const plan = trinity.plan(preview, GOV_W, GOV_H);
    const obs = trinity.observeFrame(clean, GOV_W, GOV_H);
    // frameMs sintético del frame renderizado con la calidad vigente:
    // coste fijo 3 ms + carga variable según mandos y spp real del plan.
    const ms = Math.max(4,
      3 + baseLoadMs(frame) *
        Math.pow(quality.resolutionScale, 1.8) *
        (0.62 + 0.38 * quality.foliageDensity) *
        (0.78 + 0.22 * (plan.averageSpp / 5)) *
        (1 - 0.16 * quality.lodBias) +
      frameRng.gauss() * 0.5);
    frameMs.push(ms);
    scales.push(quality.resolutionScale);
    errors.push(obs.errorAfter);
    temporal.push(obs.temporalError ?? obs.errorBefore);
    spp.push(plan.averageSpp);
    extraPrev = plan.extraSamples;
    if (modo !== 'sin-gobernador') {
      const prevScale = quality.resolutionScale;
      quality = trinity.governQuality(ms, { targetFps: TARGET_FPS });
      if (quality.adjusted) {
        ajustes++;
        const dir = Math.sign(quality.resolutionScale - prevScale) ||
          Math.sign(quality.sppScale - 1);
        if (dir !== 0 && ultimaDireccion !== 0 && dir !== ultimaDireccion)
          cambiosDireccion++;
        if (dir !== 0) ultimaDireccion = dir;
      }
    }
  }
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = (arr) => {
    const m = mean(arr);
    return mean(arr.map(v => (v - m) * (v - m)));
  };
  const pctSobre = (arr) =>
    100 * arr.filter(v => v > TARGET_MS).length / arr.length;
  const d = trinity.diagnostics();
  return {
    frameMsMedio: mean(frameMs),
    pctFramesSobrePresupuesto: pctSobre(frameMs),
    frameMsMedioFinal60: mean(frameMs.slice(-60)),
    pctSobrePresupuestoFinal60: pctSobre(frameMs.slice(-60)),
    estabilidadVarianzaEscalaFinal60: variance(scales.slice(-60)),
    estabilidadVarianzaEscalaTotal: variance(scales),
    resolucionMediaFinal60: mean(scales.slice(-60)),
    ajustes, cambiosDireccion,
    errorMedioFinal30: mean(errors.slice(-30)),
    errorTemporalMedioFinal30: mean(temporal.slice(-30)),
    costeSppMedioFinal30: mean(spp.slice(-30)),
    costeSppMedioTotal: mean(spp),
    budgetScaleFinal: trinity.budgetScale,
    calidadFinal: {
      resolutionScale: quality.resolutionScale,
      foliageDensity: quality.foliageDensity,
      lodBias: quality.lodBias, sppScale: quality.sppScale,
    },
    modeloCoste: d.governor?.costModel ?? null,
  };
}

const gobernador = {
  sinGobernador: simulateGovernor('sin-gobernador'),
  reactivoSinAprendizaje: simulateGovernor('reactivo'),
  conAprendizaje: simulateGovernor('con-aprendizaje'),
};
const mejoraSobrePresupuestoPct =
  gobernador.sinGobernador.pctFramesSobrePresupuesto > 0
    ? (1 - gobernador.conAprendizaje.pctFramesSobrePresupuesto /
       gobernador.sinGobernador.pctFramesSobrePresupuesto) * 100
    : 0;

const conAprendizaje = simulate(true);
const sinAprendizaje = simulate(false);
const mejoraErrorPct = sinAprendizaje.errorMedioFinal30 > 0
  ? (1 - conAprendizaje.errorMedioFinal30 / sinAprendizaje.errorMedioFinal30) * 100
  : 0;
const costeSppPct = sinAprendizaje.presupuestoMedioSppFinal30 > 0
  ? (conAprendizaje.presupuestoMedioSppFinal30 /
     sinAprendizaje.presupuestoMedioSppFinal30 - 1) * 100
  : 0;

const report = {
  fecha: new Date().toISOString(),
  descripcion: 'Trinity (Caine+Abel+Adán como una entidad) con y sin aprendizaje en línea, misma semilla y misma escena sintética cambiante.',
  parametros: {
    ciclos: CYCLES, ancho: W, alto: H, semilla: SEED,
    escena: 'fondo suave, tercio izquierdo calmo, franja de detalle y disco brillante móvil de alto ruido; el ruido de la preview baja con las muestras asignadas en el ciclo anterior',
    error: 'MSE entre preview con denoise de Adán y luminancia limpia de referencia',
  },
  conAprendizaje,
  sinAprendizaje,
  gobernador: {
    parametros: {
      frames: GOV_FRAMES, ancho: GOV_W, alto: GOV_H, semilla: SEED,
      targetFps: TARGET_FPS, presupuestoMs: TARGET_MS,
      carga: 'base ms a calidad plena por fase: 11 calma (1-60), rampa 11->27 (61-120), 27 pesada (121-180), bajada 27->12 (181-240), pico 30 (241-270), asentamiento 17 (301-360)',
      modeloFrameMs: '3 + carga * resolucion^1.8 * (0.62+0.38*follaje) * (0.78+0.22*sppPlan/5) * (1-0.16*lodBias) + ruido gaussiano 0.5 ms',
      brazos: 'sin gobernador (calidad plena fija) vs gobernador reactivo sin aprendizaje vs gobernador con aprendizaje (modelo de coste y error temporal), misma semilla',
    },
    ...gobernador,
    comparacion: {
      reduccionFramesSobrePresupuestoPct: mejoraSobrePresupuestoPct,
      lectura:
        `con gobernador+aprendizaje, los frames sobre el presupuesto de ` +
        `${TARGET_MS.toFixed(2)} ms bajan un ${mejoraSobrePresupuestoPct.toFixed(1)}% ` +
        `frente a sin gobernador (${gobernador.sinGobernador.pctFramesSobrePresupuesto.toFixed(1)}% -> ` +
        `${gobernador.conAprendizaje.pctFramesSobrePresupuesto.toFixed(1)}%; reactivo sin aprendizaje: ` +
        `${gobernador.reactivoSinAprendizaje.pctFramesSobrePresupuesto.toFixed(1)}%), ` +
        `con error final ${gobernador.conAprendizaje.errorMedioFinal30.toExponential(2)} ` +
        `(sin gobernador ${gobernador.sinGobernador.errorMedioFinal30.toExponential(2)}) ` +
        `y coste spp medio final ${gobernador.conAprendizaje.costeSppMedioFinal30.toFixed(2)} ` +
        `(sin gobernador ${gobernador.sinGobernador.costeSppMedioFinal30.toFixed(2)})`,
    },
  },
  comparacion: {
    mejoraErrorFinalPct: mejoraErrorPct,
    costePresupuestoSppPct: costeSppPct,
    lectura: mejoraErrorPct > 0
      ? `aprender reduce el error final un ${mejoraErrorPct.toFixed(1)}% a cambio de un ${costeSppPct.toFixed(1)}% más de spp medio`
      : `aprender no reduce el error final en esta simulación (${mejoraErrorPct.toFixed(1)}%) y cuesta un ${costeSppPct.toFixed(1)}% de spp medio`,
  },
  nota: 'Simulación sintética en CPU con el bundle del motor: mide el lazo plan-observar-aprender, no el rendimiento ni la calidad en GPU o en la tablet.',
};

const outDir = path.join(root, 'ai', 'trained');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'trinity-learning-report.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
console.log(`informe -> ${path.relative(root, outPath)}`);
