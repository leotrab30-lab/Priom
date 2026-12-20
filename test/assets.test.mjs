// Apex 9: assets reales CC0 presentes, válidos y documentados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAMILIES = ['grass', 'soil', 'rock', 'sand', 'bark', 'leaf', 'wood',
  'stonewall', 'cobble', 'brick', 'metal', 'marble'];
const MODELS = ['island_tree.glb', 'quiver_tree.glb', 'fern.glb', 'grass_clump.glb',
  'shrub.glb', 'rock_01.glb', 'rock_02.glb', 'fort.glb'];

test('texturas PBR reales: albedo+normal+rough por familia, JPEG válidos', () => {
  for (const fam of FAMILIES) {
    for (const suffix of ['albedo', 'normal', 'rough']) {
      const file = path.join(root, 'assets', 'textures', `${fam}_${suffix}.jpg`);
      assert.ok(fs.existsSync(file), `falta ${file}`);
      const head = fs.readFileSync(file).subarray(0, 3);
      assert.deepEqual([...head], [0xff, 0xd8, 0xff], `${fam}_${suffix} no es JPEG`);
      assert.ok(fs.statSync(file).size > 4000, `${fam}_${suffix} sospechosamente pequeño`);
    }
  }
});

test('modelos GLB reales: cabecera glTF v2 y tamaño razonable', () => {
  for (const name of MODELS) {
    const file = path.join(root, 'assets', 'models', name);
    assert.ok(fs.existsSync(file), `falta ${file}`);
    const buf = fs.readFileSync(file);
    assert.equal(buf.readUInt32LE(0), 0x46546c67, `${name} sin magia glTF`);
    assert.equal(buf.readUInt32LE(4), 2, `${name} no es GLB v2`);
    assert.equal(buf.readUInt32LE(8), buf.length, `${name} longitud declarada != real`);
    assert.ok(buf.length > 50000 && buf.length < 4_000_000, `${name} tamaño fuera de rango`);
  }
});

test('ASSETS.md documenta licencia CC0 y cada asset', () => {
  const md = fs.readFileSync(path.join(root, 'ASSETS.md'), 'utf8');
  assert.match(md, /CC0/);
  for (const fam of FAMILIES) assert.ok(md.includes(`${fam}_albedo.jpg`), `ASSETS.md no cita ${fam}`);
  for (const name of MODELS) assert.ok(md.includes(name), `ASSETS.md no cita ${name}`);
});
