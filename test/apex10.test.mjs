// Apex 10: follaje de tarjetas alfa, especies, LOD, presupuestos y HDRI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  speciesTreeGeometry, grassCardGeometry, bushCardGeometry, TREE_SPECIES,
  MaterialLibrary, TEXTURE_FAMILIES, ALPHA_CARD_FAMILIES, TIERS,
} from '../dist/priomgl-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tris = (geo) => (geo.indices ? geo.indices.length : geo.vertexCount) / 3;

test('especies: copa cercana de tarjetas, sin esfera; LOD lejano mucho más ligero', () => {
  assert.deepEqual(TREE_SPECIES, ['oak', 'birch', 'pine']);
  for (const species of TREE_SPECIES) {
    const near = speciesTreeGeometry(species, 8, 0);
    const far = speciesTreeGeometry(species, 8, 1);
    assert.ok(tris(near.canopy) >= 40 && tris(near.canopy) <= 90,
      `${species} copa cercana ${tris(near.canopy)} tris`);
    assert.ok(tris(far.canopy) <= 16, `${species} impostor ${tris(far.canopy)} tris`);
    assert.ok(tris(far.canopy) < tris(near.canopy) / 3);
    assert.ok(tris(near.trunk) > 20, `${species} tronco ramificado`);
    // UV completas 0..1 por tarjeta y normales orientadas (no todas iguales)
    const uv = near.canopy.attributes.uv.data;
    assert.ok(Math.min(...uv) >= 0 && Math.max(...uv) <= 1);
    const n = near.canopy.attributes.normal.data;
    const distinct = new Set();
    for (let i = 0; i < n.length; i += 3)
      distinct.add(`${n[i].toFixed(2)},${n[i + 1].toFixed(2)},${n[i + 2].toFixed(2)}`);
    assert.ok(distinct.size > 8, `${species} normales orientadas variadas`);
  }
});

test('hierba y arbusto en tarjetas cruzadas ligeras', () => {
  assert.equal(tris(grassCardGeometry()), 6);
  assert.equal(tris(bushCardGeometry(8)), 24);
});

test('materiales tarjeta: alpha-test, doble cara, translucidez y familia alfa', () => {
  const mats = [MaterialLibrary.oakLeaves(), MaterialLibrary.birchLeaves(),
    MaterialLibrary.pineNeedles(), MaterialLibrary.grassBlades()];
  for (const m of mats) {
    assert.ok(m.alphaTest > 0.25 && m.alphaTest < 0.5);
    assert.equal(m.side, 'double');
    assert.ok(m.translucency > 0.3);
    assert.ok(ALPHA_CARD_FAMILIES.has(m.textureFamily));
    assert.ok(TEXTURE_FAMILIES.includes(m.textureFamily));
    assert.ok(m.windStrength > 0);
  }
});

test('tarjetas PNG con alfa real y HDRI presentes y documentados', () => {
  for (const fam of ['oakcard', 'birchcard', 'pinecard', 'grasscard']) {
    const file = path.join(root, 'assets', 'textures', `${fam}_albedo.png`);
    assert.ok(fs.existsSync(file), `falta ${file}`);
    const buf = fs.readFileSync(file);
    assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `${fam} no es PNG`);
    // color type 6 (RGBA) en IHDR
    assert.equal(buf[25], 6, `${fam} sin canal alfa`);
    assert.ok(buf.length > 50000);
    for (const suffix of ['normal', 'rough'])
      assert.ok(fs.existsSync(path.join(root, 'assets', 'textures', `${fam}_${suffix}.jpg`)));
  }
  const env = path.join(root, 'assets', 'env', 'kiara_late_afternoon.jpg');
  assert.ok(fs.existsSync(env) && fs.statSync(env).size > 100000);
  const md = fs.readFileSync(path.join(root, 'ASSETS.md'), 'utf8');
  for (const name of ['oakcard_albedo.png', 'birchcard_albedo.png', 'pinecard_albedo.png',
    'grasscard_albedo.png', 'kiara_late_afternoon.jpg', 'LeafSet030', 'LeafSet024',
    'PineNeedles001', 'Foliage001', 'ambientCG', 'Kiara 7'])
    assert.ok(md.includes(name), `ASSETS.md no cita ${name}`);
});

test('presupuestos por calidad realmente distintos y crecientes', () => {
  const order = ['low', 'medium', 'high', 'ultra'];
  for (let i = 1; i < order.length; i++) {
    assert.ok(TIERS[order[i]].triangleBudget > TIERS[order[i - 1]].triangleBudget);
    assert.ok(TIERS[order[i]].grassDensity >= TIERS[order[i - 1]].grassDensity);
    assert.ok(TIERS[order[i]].foliageDensity >= TIERS[order[i - 1]].foliageDensity);
  }
  assert.ok(TIERS.low.foliageDensity < TIERS.high.foliageDensity);
});
