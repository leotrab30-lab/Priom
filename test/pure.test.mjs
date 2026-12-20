// Tests de las funciones puras de PriomGL Apex 7 Renderer.
//
// Solo importan el bundle ESM compilado (../dist/priomgl-engine.mjs) y usan
// node:test + node:assert. No necesitan DOM: importar el modulo no debe tocar
// window/navigator, y Geometry/Material/InstancedMesh se construyen en Node.
//
// Contrato de instancias:
//   layout 14: pos3 + quat4 + scale3 + color3 + phase1
//   layout 16: filas de matriz 3x4
//              (m00 m01 m02 tx / m10 m11 m12 ty / m20 m21 m22 tz / r g b phase)
//              donde la matriz 3x3 es R*S
//   canonico (stride 16):
//              [px, py, pz, phase, qx, qy, qz, qw, sx, sy, sz, 0, r, g, b, 1]

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  convertInstancesToCanonical,
  decomposeMatrixRows,
  halton,
  ResolutionGovernor,
  acesTonemap,
  agxTonemap,
  terrainSplat,
  Geometry,
  Material,
  InstancedMesh,
  Scene,
  PerspectiveCamera,
  PriomRenderer,
  WebGPURenderer,
  WebGL2Renderer,
  ParticleSystem,
  createRenderer,
} from '../dist/priomgl-engine.mjs';

const EPS = 1e-4;

function approx(actual, expected, eps = EPS, label = 'valor') {
  assert.ok(
    Number.isFinite(actual),
    `${label}: se esperaba un numero finito, llego ${actual}`,
  );
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: se esperaba ~${expected} (+/-${eps}), llego ${actual}`,
  );
}

function approxArray(actual, expected, eps = EPS, label = 'array') {
  assert.equal(
    actual.length,
    expected.length,
    `${label}: longitud esperada ${expected.length}, llego ${actual.length}`,
  );
  for (let i = 0; i < expected.length; i++) {
    approx(actual[i], expected[i], eps, `${label}[${i}]`);
  }
}

// Un cuaternion y su negado representan la misma rotacion: se acepta
// cualquiera de los dos signos comparando contra el esperado y su negado.
function approxQuaternion(actual, expected, eps = EPS, label = 'cuaternion') {
  assert.equal(actual.length, 4, `${label}: debe tener 4 componentes`);
  const direct = expected.every((v, i) => Math.abs(actual[i] - v) <= eps);
  const negated = expected.every((v, i) => Math.abs(actual[i] + v) <= eps);
  assert.ok(
    direct || negated,
    `${label}: se esperaba ~[${expected.join(', ')}] (o su negado), ` +
      `llego [${Array.from(actual).join(', ')}]`,
  );
  const norm = Math.hypot(actual[0], actual[1], actual[2], actual[3]);
  approx(norm, 1, 1e-3, `${label} (norma)`);
}

test('el modulo exporta las clases y funciones del contrato', () => {
  for (const [name, value] of Object.entries({
    convertInstancesToCanonical,
    decomposeMatrixRows,
    halton,
    ResolutionGovernor,
    acesTonemap,
    agxTonemap,
    terrainSplat,
    Geometry,
    Material,
    InstancedMesh,
    Scene,
    PerspectiveCamera,
    PriomRenderer,
    WebGPURenderer,
    WebGL2Renderer,
    ParticleSystem,
    createRenderer,
  })) {
    assert.equal(typeof value, 'function', `${name} debe ser una funcion/clase`);
  }
});

test('convertInstancesToCanonical: layout 14 con valores exactos', () => {
  const maxInstances = 4;
  const count = 2;
  const data = new Float32Array(maxInstances * 14);
  // Instancia 0: pos(1,2,3) quat identidad escala(2,3,4) color(.25,.5,.75) phase .125
  data.set(
    [1, 2, 3, 0, 0, 0, 1, 2, 3, 4, 0.25, 0.5, 0.75, 0.125],
    0,
  );
  // Instancia 1: pos(-1,0.5,8) quat(0,1,0,0) escala(1,1,1) color(1,0,0.5) phase 0.5
  data.set(
    [-1, 0.5, 8, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0.5, 0.5],
    14,
  );
  // El resto del buffer (hasta maxInstances) queda a cero y no debe salir.

  const out = convertInstancesToCanonical(data, count, maxInstances);

  assert.ok(out instanceof Float32Array, 'la salida debe ser Float32Array');
  assert.equal(out.length, count * 16, 'longitud de salida = count * 16');
  approxArray(
    Array.from(out.slice(0, 16)),
    [1, 2, 3, 0.125, 0, 0, 0, 1, 2, 3, 4, 0, 0.25, 0.5, 0.75, 1],
    1e-6,
    'instancia 0 canonica',
  );
  approxArray(
    Array.from(out.slice(16, 32)),
    [-1, 0.5, 8, 0.5, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0.5, 1],
    1e-6,
    'instancia 1 canonica',
  );
});

test('convertInstancesToCanonical: layout 16, rotacion Y de 90 grados y escala no uniforme', () => {
  // Ry(90 grados) = [[0,0,1],[0,1,0],[-1,0,0]]; con escala (2,3,4),
  // R*S escala las columnas: [[0,0,4],[0,3,0],[-2,0,0]].
  // Traslacion (10,20,30), color (0.25,0.5,0.75), phase 0.375.
  const maxInstances = 2;
  const count = 1;
  const data = new Float32Array(maxInstances * 16);
  data.set(
    [
      0, 0, 4, 10,
      0, 3, 0, 20,
      -2, 0, 0, 30,
      0.25, 0.5, 0.75, 0.375,
    ],
    0,
  );

  const out = convertInstancesToCanonical(data, count, maxInstances);

  assert.equal(out.length, 16);
  // posicion + phase
  approxArray(Array.from(out.slice(0, 4)), [10, 20, 30, 0.375], EPS, 'pos+phase');
  // cuaternion de Ry(90): (0, sin45, 0, cos45), salvo signo global
  const s = Math.SQRT1_2;
  approxQuaternion(Array.from(out.slice(4, 8)), [0, s, 0, s], EPS, 'cuaternion Ry90');
  // escala + relleno 0
  approxArray(Array.from(out.slice(8, 12)), [2, 3, 4, 0], EPS, 'escala');
  // color + alfa 1
  approxArray(Array.from(out.slice(12, 16)), [0.25, 0.5, 0.75, 1], EPS, 'color');
});

test('decomposeMatrixRows: identidad con traslacion', () => {
  const { position, quaternion, scale } = decomposeMatrixRows([
    1, 0, 0, 5,
    0, 1, 0, 6,
    0, 0, 1, 7,
  ]);
  approxArray(position, [5, 6, 7], EPS, 'posicion');
  approxQuaternion(quaternion, [0, 0, 0, 1], EPS, 'cuaternion identidad');
  approxArray(scale, [1, 1, 1], EPS, 'escala');
});

test('decomposeMatrixRows: rotacion Y de 90 grados con escala no uniforme', () => {
  // Misma matriz R*S del test de layout 16, sin la fila de color.
  const { position, quaternion, scale } = decomposeMatrixRows([
    0, 0, 4, 10,
    0, 3, 0, 20,
    -2, 0, 0, 30,
  ]);
  approxArray(position, [10, 20, 30], EPS, 'posicion');
  const s = Math.SQRT1_2;
  approxQuaternion(quaternion, [0, s, 0, s], EPS, 'cuaternion Ry90');
  approxArray(scale, [2, 3, 4], EPS, 'escala');
});

test('halton: valores conocidos de la secuencia radical inversa', () => {
  approx(halton(1, 2), 0.5, 1e-9, 'halton(1,2)');
  approx(halton(2, 2), 0.25, 1e-9, 'halton(2,2)');
  approx(halton(3, 2), 0.75, 1e-9, 'halton(3,2)');
  approx(halton(4, 2), 0.125, 1e-9, 'halton(4,2)');
  approx(halton(5, 2), 0.625, 1e-9, 'halton(5,2)');
  approx(halton(1, 3), 1 / 3, 1e-9, 'halton(1,3)');
  approx(halton(2, 3), 2 / 3, 1e-9, 'halton(2,3)');
  approx(halton(3, 3), 1 / 9, 1e-9, 'halton(3,3)');
  // Todos los valores caen en [0, 1).
  for (let i = 1; i <= 64; i++) {
    const v = halton(i, 2);
    assert.ok(v >= 0 && v < 1, `halton(${i},2)=${v} fuera de [0,1)`);
  }
});

test('ResolutionGovernor: baja la escala con frames lentos sostenidos', () => {
  const gov = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
  const start = gov.scale;
  assert.ok(start >= 0.5 && start <= 1, `escala inicial ${start} fuera de [0.5, 1]`);
  let scale = start;
  for (let i = 0; i < 240; i++) scale = gov.update(33);
  assert.ok(
    scale < start,
    `con frames de 33 ms la escala deberia bajar: inicio ${start}, final ${scale}`,
  );
  approx(gov.scale, scale, 1e-9, 'update devuelve la escala actual');
});

test('ResolutionGovernor: sube la escala cuando sobra margen', () => {
  const gov = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
  // Primero se fuerza la bajada con frames lentos...
  let low = gov.scale;
  for (let i = 0; i < 240; i++) low = gov.update(33);
  // ...y luego frames rapidos sostenidos deben recuperar resolucion.
  let scale = low;
  for (let i = 0; i < 480; i++) scale = gov.update(6);
  assert.ok(
    scale > low,
    `con frames de 6 ms la escala deberia subir: baja ${low}, final ${scale}`,
  );
});

test('ResolutionGovernor: respeta los clamps minimo y maximo', () => {
  const gov = new ResolutionGovernor({ minScale: 0.5, maxScale: 1.25, targetMs: 16.7 });
  let scale = gov.scale;
  for (let i = 0; i < 2000; i++) {
    scale = gov.update(100);
    assert.ok(scale >= 0.5, `escala ${scale} por debajo del minimo 0.5`);
  }
  approx(scale, 0.5, 0.02, 'escala tras frames muy lentos (clamp minimo)');

  for (let i = 0; i < 4000; i++) {
    scale = gov.update(2);
    assert.ok(scale <= 1.25, `escala ${scale} por encima del maximo 1.25`);
  }
  approx(scale, 1.25, 0.02, 'escala tras frames muy rapidos (clamp maximo)');
});

test('ResolutionGovernor: no oscila con ruido alterno 8/25 ms', () => {
  const gov = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
  // Estabilizacion con el mismo patron alterno.
  for (let i = 0; i < 240; i++) gov.update(i % 2 === 0 ? 8 : 25);

  const scales = [];
  for (let i = 0; i < 60; i++) scales.push(gov.update(i % 2 === 0 ? 8 : 25));

  let directionChanges = 0;
  let lastDirection = 0;
  for (let i = 1; i < scales.length; i++) {
    const delta = scales[i] - scales[i - 1];
    if (Math.abs(delta) < 1e-9) continue;
    const direction = Math.sign(delta);
    if (lastDirection !== 0 && direction !== lastDirection) directionChanges++;
    lastDirection = direction;
  }
  assert.ok(
    directionChanges <= 1,
    `cambios de direccion en 60 frames alternos: ${directionChanges} (maximo 1); ` +
      `escalas: ${scales.map((s) => s.toFixed(4)).join(', ')}`,
  );
  for (const s of scales) {
    assert.ok(s >= 0.5 && s <= 1, `escala ${s} fuera de [0.5, 1]`);
  }
});

for (const [name, fn] of [
  ['acesTonemap', acesTonemap],
  ['agxTonemap', agxTonemap],
]) {
  test(`${name}: cero, monotonia y rango`, () => {
    approx(fn(0), 0, 1e-6, `${name}(0)`);

    const samples = [0, 0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
    let prev = -Infinity;
    for (const x of samples) {
      const y = fn(x);
      assert.ok(Number.isFinite(y), `${name}(${x}) no es finito: ${y}`);
      assert.ok(y >= 0, `${name}(${x})=${y} es negativo`);
      assert.ok(y <= 1 + EPS, `${name}(${x})=${y} supera 1`);
      assert.ok(
        y >= prev - 1e-9,
        `${name} no es monotona: f(${x})=${y} < valor anterior ${prev}`,
      );
      prev = y;
    }

    // En la zona media hay respuesta util y en valores altos tiende a 1.
    assert.ok(fn(1) > 0.3 && fn(1) < 0.95, `${name}(1)=${fn(1)} fuera de (0.3, 0.95)`);
    assert.ok(fn(8) > 0.85, `${name}(8)=${fn(8)} deberia acercarse a 1`);
    assert.ok(fn(8) > fn(1), `${name}(8) deberia superar a ${name}(1)`);
  });
}

function checkSplat(label, weights) {
  const keys = ['grass', 'rock', 'sand', 'snow'];
  let sum = 0;
  for (const key of keys) {
    const w = weights[key];
    assert.ok(Number.isFinite(w), `${label}: peso ${key} no finito (${w})`);
    assert.ok(w >= 0, `${label}: peso ${key} negativo (${w})`);
    assert.ok(w <= 1 + EPS, `${label}: peso ${key} mayor que 1 (${w})`);
    sum += w;
  }
  approx(sum, 1, 0.01, `${label}: suma de pesos`);
  return weights;
}

test('terrainSplat: los pesos suman ~1 y no son negativos', () => {
  const cases = [
    [0, 0, 0],
    [0.02, 0.05, 0.3],
    [0.35, 0.1, 0.8],
    [0.5, 0.95, 0.5],
    [0.95, 0.05, 0.5],
    [0.6, 0.4, 0.1],
    [1, 1, 1],
    [0.2, 0.8, 0.9],
  ];
  for (const [h, slope, moisture] of cases) {
    checkSplat(`terrainSplat(${h}, ${slope}, ${moisture})`, terrainSplat(h, slope, moisture));
  }
});

test('terrainSplat: arena en altura baja', () => {
  const w = checkSplat('arena', terrainSplat(0.02, 0.05, 0.3));
  assert.ok(w.sand > w.grass, `arena (${w.sand}) deberia superar a hierba (${w.grass})`);
  assert.ok(w.sand > w.rock, `arena (${w.sand}) deberia superar a roca (${w.rock})`);
  assert.ok(w.sand > w.snow, `arena (${w.sand}) deberia superar a nieve (${w.snow})`);
});

test('terrainSplat: roca con pendiente alta', () => {
  const w = checkSplat('roca', terrainSplat(0.5, 0.95, 0.5));
  assert.ok(w.rock > 0.5, `roca (${w.rock}) deberia dominar con pendiente alta`);
  assert.ok(w.rock > w.grass && w.rock > w.sand && w.rock > w.snow,
    `roca deberia ser el peso mayor: ${JSON.stringify(w)}`);
});

test('terrainSplat: nieve en altura alta y pendiente baja', () => {
  const w = checkSplat('nieve', terrainSplat(0.95, 0.05, 0.5));
  assert.ok(w.snow > 0.5, `nieve (${w.snow}) deberia dominar en altura alta plana`);
  assert.ok(w.snow > w.grass && w.snow > w.rock && w.snow > w.sand,
    `nieve deberia ser el peso mayor: ${JSON.stringify(w)}`);
});

test('terrainSplat: hierba en altura media, pendiente baja y humedad alta', () => {
  const w = checkSplat('hierba', terrainSplat(0.35, 0.1, 0.8));
  assert.ok(w.grass > w.sand, `hierba (${w.grass}) deberia superar a arena (${w.sand})`);
  assert.ok(w.grass > w.rock, `hierba (${w.grass}) deberia superar a roca (${w.rock})`);
  assert.ok(w.grass > w.snow, `hierba (${w.grass}) deberia superar a nieve (${w.snow})`);
});

// Localiza el buffer de instancias (layout 14) de un InstancedMesh sin asumir
// el nombre de la propiedad: busca un Float32Array propio (o anidado un nivel)
// con longitud maxInstances * 14.
function findInstanceBuffer(mesh, maxInstances) {
  const wanted = maxInstances * 14;
  const seen = new Set();
  const candidates = [];
  const collect = (obj, depth) => {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
    seen.add(obj);
    for (const key of Object.getOwnPropertyNames(obj)) {
      let value;
      try {
        value = obj[key];
      } catch {
        continue;
      }
      if (value instanceof Float32Array) {
        candidates.push({ key, value });
      } else if (depth < 1 && value && typeof value === 'object') {
        collect(value, depth + 1);
      }
    }
  };
  collect(mesh, 0);
  const exact = candidates.find((c) => c.value.length === wanted);
  if (exact) return exact.value;
  const bigEnough = candidates
    .filter((c) => c.value.length >= wanted && c.value.length % 14 === 0)
    .sort((a, b) => a.value.length - b.value.length)[0];
  assert.ok(
    bigEnough,
    'no se encontro el buffer de instancias (Float32Array layout 14) en InstancedMesh; ' +
      `propiedades: ${Object.getOwnPropertyNames(mesh).join(', ')}; ` +
      `Float32Array vistos: ${candidates.map((c) => `${c.key}:${c.value.length}`).join(', ') || 'ninguno'}`,
  );
  return bigEnough.value;
}

test('InstancedMesh: setInstance + convertInstancesToCanonical (roundtrip)', () => {
  const maxInstances = 4;
  const geometry = new Geometry();
  const material = new Material();
  const mesh = new InstancedMesh(geometry, material, maxInstances);

  // setInstance(i, x, y, z, rotY, sx, sy, sz, r, g, b, phase)
  mesh.setInstance(0, 1, 2, 3, Math.PI / 2, 2, 3, 4, 0.25, 0.5, 0.75, 0.125);
  mesh.setInstance(1, -4, 0.5, 6, 0, 1, 1, 1, 1, 0, 0.5, 0.5);

  const buffer = findInstanceBuffer(mesh, maxInstances);
  const out = convertInstancesToCanonical(buffer, 2, maxInstances);
  assert.equal(out.length, 32);

  // Instancia 0: posicion, phase, cuaternion Ry(90), escala y color.
  approxArray(Array.from(out.slice(0, 4)), [1, 2, 3, 0.125], EPS, 'inst 0 pos+phase');
  const s = Math.SQRT1_2;
  approxQuaternion(Array.from(out.slice(4, 8)), [0, s, 0, s], EPS, 'inst 0 cuaternion');
  approxArray(Array.from(out.slice(8, 12)), [2, 3, 4, 0], EPS, 'inst 0 escala');
  approxArray(Array.from(out.slice(12, 16)), [0.25, 0.5, 0.75, 1], EPS, 'inst 0 color');

  // Instancia 1: rotY = 0 => cuaternion identidad.
  approxArray(Array.from(out.slice(16, 20)), [-4, 0.5, 6, 0.5], EPS, 'inst 1 pos+phase');
  approxQuaternion(Array.from(out.slice(20, 24)), [0, 0, 0, 1], EPS, 'inst 1 cuaternion');
  approxArray(Array.from(out.slice(24, 28)), [1, 1, 1, 0], EPS, 'inst 1 escala');
  approxArray(Array.from(out.slice(28, 32)), [1, 0, 0.5, 1], EPS, 'inst 1 color');
});
