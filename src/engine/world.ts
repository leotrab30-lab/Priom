// Escena de demostración Apex 10 Trinity generada por el núcleo Caine para exprimir el motor:
// terreno, lago, bosque instanciado, modelos GLB, muestrario PBR, fauna y clima.
// No es un juego: es un showcase/benchmark de sistemas del motor gráfico.
// Reimplementa ideas de game/Terrain, nature/, procedural/, world/ y
// utils/Wildlife del original, sin copiar su código.
import { AdvancedMaterials, Geometry, InstancedMesh, Material, MaterialLibrary, Mesh, Object3D, Primitives, Scene } from '../renderer/core.js';
import { Color, Quat, Vec3 } from '../math.js';
import { CaineWorld, fbm } from '../ai/caine.js';
import { Rng } from '../ai/mlp.js';
import { loadGLTF, makeTestGLB } from './gltf.js';

function mergeGeometries(parts: { geo: Geometry; x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number; rotY?: number; rotX?: number; rotZ?: number; color?: [number, number, number] }[]): Geometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  let base = 0;
  for (const part of parts) {
    const g = part.geo, p = g.attributes.position.data;
    const n = g.attributes.normal?.data, u = g.attributes.uv?.data;
    const c = part.color || [1, 1, 1];
    const rot = part.rotY || 0, cos = Math.cos(rot), sin = Math.sin(rot);
    const rotX = part.rotX || 0, cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    const rotZ = part.rotZ || 0, cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);
    const sx = part.sx ?? 1, sy = part.sy ?? 1, sz = part.sz ?? 1;
    const rot3 = (x: number, y: number, z: number): [number, number, number] => {
      // orden Z -> X -> Y (ramas inclinadas del tronco)
      let a = x * cosZ - y * sinZ, b = x * sinZ + y * cosZ, c = z;
      const b2 = b * cosX - c * sinX, c2 = b * sinX + c * cosX;
      return [a * cos + c2 * sin, b2, -a * sin + c2 * cos];
    };
    for (let i = 0; i < p.length / 3; i++) {
      const [rx, ry, rz] = rot3(p[i * 3] * sx, p[i * 3 + 1] * sy, p[i * 3 + 2] * sz);
      pos.push(rx + (part.x || 0), ry + (part.y || 0), rz + (part.z || 0));
      if (n) {
        const [nx, ny, nz] = rot3(n[i * 3] / sx, n[i * 3 + 1] / sy, n[i * 3 + 2] / sz);
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm.push(nx / l, ny / l, nz / l);
      } else nrm.push(0, 1, 0);
      uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0);
      col.push(c[0], c[1], c[2]);
    }
    const indices = g.indices || Array.from({ length: p.length / 3 }, (_, i) => i);
    for (const i of indices) idx.push(base + i);
    base += p.length / 3;
  }
  const geo = new Geometry();
  geo.setAttribute('position', pos, 3).setAttribute('normal', nrm, 3)
     .setAttribute('uv', uv, 2).setAttribute('color', col, 3).setIndex(idx);
  return geo;
}

/** Árbol procedural: tronco cónico ramificado + copa de esferas deformadas. */
export function treeGeometry(seed = 1): { trunk: Geometry; canopy: Geometry } {
  const rng = new Rng(seed);
  const trunkParts: any[] = [
    { geo: Primitives.cylinder(0.16, 0.34, 3.4, 7), y: 1.7, color: [0.42, 0.3, 0.2] },
  ];
  for (let i = 0; i < 4; i++) {
    const ang = i / 4 * Math.PI * 2 + rng.range(-0.4, 0.4);
    trunkParts.push({
      geo: Primitives.cylinder(0.05, 0.13, 1.9, 5),
      x: Math.cos(ang) * 0.55, y: 3.1 + rng.range(0, 0.7), z: Math.sin(ang) * 0.55,
      rotY: ang, sx: 1, sy: 1, sz: 1, color: [0.4, 0.28, 0.19],
    });
  }
  const canopyParts: any[] = [];
  const blobs = 5;
  for (let i = 0; i < blobs; i++) {
    const ang = i / blobs * Math.PI * 2, rad = i === 0 ? 0 : rng.range(0.7, 1.25);
    const geo = Primitives.sphere(rng.range(1.05, 1.65), 8, 6);
    // Deformación por ruido (rocas/copas esculpidas, idea de SculptingSystem)
    const p = geo.attributes.position.data;
    for (let v = 0; v < p.length / 3; v++) {
      const d = 1 + fbm(p[v * 3] * 1.4 + seed, p[v * 3 + 1] * 1.4 + p[v * 3 + 2], seed + i, 3) * 0.22;
      p[v * 3] *= d; p[v * 3 + 1] *= d * 0.82; p[v * 3 + 2] *= d;
    }
    geo.computeNormals();
    canopyParts.push({
      geo, x: Math.cos(ang) * rad, y: 4.1 + rng.range(-0.3, 0.9) + (i === 0 ? 0.8 : 0),
      z: Math.sin(ang) * rad, color: [rng.range(0.75, 1.15), rng.range(0.85, 1.2), rng.range(0.7, 1.0)],
    });
  }
  return { trunk: mergeGeometries(trunkParts), canopy: mergeGeometries(canopyParts) };
}

// ---------------------------------------------------------------------------
// Apex 10: copas de tarjetas con alfa real (sin copas-bola). Cada tarjeta es
// un quad con la textura de rama de su especie, doble cara, alpha-test,
// normal orientada hacia fuera de la copa (iluminación volumétrica suave),
// color por vértice (interior oscuro, exterior claro) y viento por vértice
// del material. LOD: cerca muchas tarjetas pequeñas; lejos, impostor de
// pocas tarjetas grandes cruzadas. Caine gobierna densidad y distancia LOD.
// ---------------------------------------------------------------------------
export type TreeSpecies = 'oak' | 'birch' | 'pine';
export const TREE_SPECIES: TreeSpecies[] = ['oak', 'birch', 'pine'];

interface CardSpec {
  cx: number; cy: number; cz: number; size: number;
  yaw: number; pitch: number; roll: number;
  color: [number, number, number];
}
function cardsGeometry(cards: CardSpec[], canopyCenter: [number, number, number]): Geometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  let base = 0;
  for (const card of cards) {
    const cy = Math.cos(card.yaw), sy = Math.sin(card.yaw);
    const cp = Math.cos(card.pitch), sp = Math.sin(card.pitch);
    const cr = Math.cos(card.roll), sr = Math.sin(card.roll);
    // ejes de la tarjeta: right/up tras roll -> pitch -> yaw
    const rot = (x: number, y: number, z: number): [number, number, number] => {
      const a = x * cr - y * sr, b = x * sr + y * cr;
      const b2 = b * cp - z * sp, c2 = b * sp + z * cp;
      return [a * cy + c2 * sy, b2, -a * sy + c2 * cy];
    };
    const right = rot(1, 0, 0), up = rot(0, 1, 0);
    // normal orientada: desde el centro de la copa hacia la tarjeta,
    // mezclada con arriba para que la luz no se apague en los flancos.
    let nx = card.cx - canopyCenter[0], ny = card.cy - canopyCenter[1] + 0.9, nz = card.cz - canopyCenter[2];
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const h = card.size / 2;
    const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sy2] of corners) {
      pos.push(
        card.cx + (right[0] * sx + up[0] * sy2) * h,
        card.cy + (right[1] * sx + up[1] * sy2) * h,
        card.cz + (right[2] * sx + up[2] * sy2) * h);
      nrm.push(nx, ny, nz);
      uv.push(sx * 0.5 + 0.5, sy2 * 0.5 + 0.5);
      col.push(card.color[0], card.color[1], card.color[2]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }
  const geo = new Geometry();
  geo.setAttribute('position', pos, 3).setAttribute('normal', nrm, 3)
     .setAttribute('uv', uv, 2).setAttribute('color', col, 3).setIndex(idx);
  return geo;
}

const SPECIES_SHAPE: Record<TreeSpecies, {
  trunkH: number; trunkR: number; canopyY: number; canopyR: number; canopySquash: number;
  cardsNear: number; cardSize: [number, number]; branches: number;
}> = {
  oak:   { trunkH: 3.6, trunkR: 0.34, canopyY: 5.0, canopyR: 2.35, canopySquash: 0.82, cardsNear: 26, cardSize: [2.0, 3.1], branches: 6 },
  birch: { trunkH: 4.6, trunkR: 0.2,  canopyY: 5.9, canopyR: 1.75, canopySquash: 1.05, cardsNear: 22, cardSize: [1.6, 2.5], branches: 5 },
  pine:  { trunkH: 5.4, trunkR: 0.26, canopyY: 5.2, canopyR: 1.65, canopySquash: 1.35, cardsNear: 22, cardSize: [1.9, 2.9], branches: 7 },
};

/** Árbol por especie: tronco ramificado inclinado + copa de tarjetas.
 *  lod 0 = cerca (muchas tarjetas), lod 1 = lejos (impostor cruzado). */
export function speciesTreeGeometry(species: TreeSpecies, seed = 1, lod: 0 | 1 = 0):
  { trunk: Geometry; canopy: Geometry } {
  const rng = new Rng(seed * 31 + species.length * 7 + lod);
  const shape = SPECIES_SHAPE[species];
  const trunkParts: any[] = [{
    geo: Primitives.cylinder(shape.trunkR * 0.55, shape.trunkR, shape.trunkH, 7),
    y: shape.trunkH / 2, color: species === 'birch' ? [1.25, 1.2, 1.1] : [0.85, 0.72, 0.58],
  }];
  for (let i = 0; i < shape.branches; i++) {
    const ang = i / shape.branches * Math.PI * 2 + rng.range(-0.4, 0.4);
    const tilt = species === 'pine' ? rng.range(0.9, 1.25) : rng.range(0.55, 0.95);
    const len = species === 'pine' ? rng.range(1.2, 1.9) : rng.range(1.5, 2.3);
    const yBase = shape.trunkH * rng.range(0.62, 0.98);
    trunkParts.push({
      geo: Primitives.cylinder(0.035, 0.11, len, 5),
      x: Math.cos(ang) * Math.sin(tilt) * len * 0.42,
      y: yBase + Math.cos(tilt) * len * 0.42,
      z: Math.sin(ang) * Math.sin(tilt) * len * 0.42,
      rotY: -ang, rotZ: tilt, color: [0.8, 0.68, 0.55],
    });
  }
  const center: [number, number, number] = [0, shape.canopyY, 0];
  const cards: CardSpec[] = [];
  if (lod === 0) {
    for (let i = 0; i < shape.cardsNear; i++) {
      // distribución en elipsoide, sesgada a la cáscara exterior
      const th = rng.range(0, Math.PI * 2);
      const ph = Math.acos(rng.range(-1, 1));
      const rr = shape.canopyR * (0.35 + 0.65 * Math.pow(rng.next(), 0.45));
      const cx = Math.sin(ph) * Math.cos(th) * rr;
      const cz = Math.sin(ph) * Math.sin(th) * rr;
      const cyv = shape.canopyY + Math.cos(ph) * rr * shape.canopySquash;
      const outer = rr / shape.canopyR;
      const bright = 0.52 + outer * 0.62;
      cards.push({
        cx, cy: cyv, cz,
        size: rng.range(shape.cardSize[0], shape.cardSize[1]),
        yaw: rng.range(0, Math.PI * 2), pitch: rng.range(-0.85, 0.85), roll: rng.range(0, Math.PI * 2),
        color: [bright * rng.range(0.88, 1.05), bright * rng.range(0.95, 1.12), bright * rng.range(0.85, 1.0)],
      });
    }
    // tarjetas horizontales superiores: cierran la copa vista desde arriba
    for (let i = 0; i < 5; i++) {
      const th = rng.range(0, Math.PI * 2), rr = shape.canopyR * rng.range(0.1, 0.62);
      cards.push({
        cx: Math.cos(th) * rr, cy: shape.canopyY + shape.canopyR * shape.canopySquash * rng.range(0.55, 0.9),
        cz: Math.sin(th) * rr, size: rng.range(shape.cardSize[0], shape.cardSize[1]) * 1.05,
        yaw: rng.range(0, Math.PI * 2), pitch: -Math.PI / 2 + rng.range(-0.35, 0.35), roll: 0,
        color: [1.02, 1.1, 0.95],
      });
    }
  } else {
    // impostor lejano: 6 tarjetas grandes cruzadas (12 triángulos)
    for (let i = 0; i < 6; i++) {
      const yaw = i / 6 * Math.PI;
      cards.push({
        cx: 0, cy: shape.canopyY, cz: 0,
        size: shape.canopyR * 2.15, yaw, pitch: rng.range(-0.18, 0.18), roll: 0,
        color: [0.82, 0.9, 0.8],
      });
    }
    cards.push({
      cx: 0, cy: shape.canopyY + shape.canopyR * 0.35, cz: 0,
      size: shape.canopyR * 1.9, yaw: 0.4, pitch: -Math.PI / 2, roll: 0,
      color: [0.9, 0.98, 0.86],
    });
  }
  return { trunk: mergeGeometries(trunkParts), canopy: cardsGeometry(cards, center) };
}

/** Mata de hierba: 3 tarjetas cruzadas con alfa, origen en la base. */
export function grassCardGeometry(): Geometry {
  const cards: CardSpec[] = [];
  for (let i = 0; i < 3; i++) {
    cards.push({
      cx: 0, cy: 0.5, cz: 0, size: 1.15,
      yaw: i * Math.PI / 3, pitch: 0, roll: 0, color: [1, 1, 1],
    });
  }
  const geo = cardsGeometry(cards, [0, -1.5, 0]);
  // normales hacia arriba: la hierba se ilumina como suelo, no como pared
  const n = geo.attributes.normal.data;
  for (let i = 0; i < n.length; i += 3) { n[i] *= 0.35; n[i + 1] = 1; n[i + 2] *= 0.35; }
  return geo;
}

/** Arbusto de tarjetas (sustituye la esfera de Apex 9). */
export function bushCardGeometry(seed = 3): Geometry {
  const rng = new Rng(seed * 17 + 5);
  const cards: CardSpec[] = [];
  for (let i = 0; i < 12; i++) {
    const th = rng.range(0, Math.PI * 2), rr = rng.range(0.1, 0.72);
    cards.push({
      cx: Math.cos(th) * rr, cy: 0.62 + rng.range(-0.22, 0.34), cz: Math.sin(th) * rr,
      size: rng.range(1.15, 1.75), yaw: rng.range(0, Math.PI * 2),
      pitch: rng.range(-0.7, 0.7), roll: rng.range(0, Math.PI * 2),
      color: [rng.range(0.7, 1.0), rng.range(0.85, 1.12), rng.range(0.7, 0.95)],
    });
  }
  return cardsGeometry(cards, [0, 0.45, 0]);
}

export function rockGeometry(seed = 2): Geometry {
  const geo = Primitives.sphere(1, 10, 8);
  const p = geo.attributes.position.data;
  for (let v = 0; v < p.length / 3; v++) {
    const d = 1 + fbm(p[v * 3] * 1.8 + seed, p[v * 3 + 2] * 1.8 - p[v * 3 + 1], seed, 3) * 0.38;
    p[v * 3] *= d; p[v * 3 + 1] *= d * 0.72; p[v * 3 + 2] *= d;
  }
  return geo.toFlatShaded();
}
export function deerGeometry(): Geometry {
  const body = Primitives.sphere(0.62, 10, 8);
  const parts: any[] = [
    { geo: body, y: 1.05, sx: 1.55, sy: 0.95, sz: 0.85, color: [0.62, 0.44, 0.3] },
    { geo: Primitives.cylinder(0.13, 0.2, 0.85, 7), x: 0.95, y: 1.55, color: [0.6, 0.42, 0.29] },
    { geo: Primitives.sphere(0.3, 9, 7), x: 1.25, y: 2.0, sx: 1.25, sy: 0.9, sz: 0.8, color: [0.66, 0.48, 0.33] },
    { geo: Primitives.cone(0.09, 0.55, 5), x: 1.1, y: 2.45, z: 0.18, color: [0.85, 0.78, 0.66] },
    { geo: Primitives.cone(0.09, 0.55, 5), x: 1.1, y: 2.45, z: -0.18, color: [0.85, 0.78, 0.66] },
  ];
  for (const [lx, lz] of [[0.62, 0.3], [0.62, -0.3], [-0.62, 0.3], [-0.62, -0.3]] as const)
    parts.push({ geo: Primitives.cylinder(0.07, 0.09, 1.0, 6), x: lx, y: 0.5, z: lz, color: [0.55, 0.39, 0.27] });
  return mergeGeometries(parts);
}

// Modelos reales por defecto de la demostración (CC0, ver ASSETS.md).
export const DEFAULT_DEMO_MODELS: string[] = [
  'island_tree.glb', 'quiver_tree.glb', 'fern.glb', 'grass_clump.glb',
  'shrub.glb', 'rock_01.glb', 'rock_02.glb', 'fort.glb',
];
export interface ModelPlacement {
  count: number; scale: number; ring: number; nearLake?: boolean;
  /** Si el GLB trae variantes/piezas como nodos raíz, quedarse con una por
   *  colocación (rotando) y recentrarla en el origen. */
  pickNode?: boolean;
  /** Nombres de nodo concretos a extraer (kit modular del fuerte). */
  nodes?: string[];
}
export const MODEL_PLACEMENT: Record<string, ModelPlacement> = {
  // Árbol escaneado de 3,4 m: héroes cerca de la aldea y la orilla.
  'island_tree.glb': { count: 5, scale: 2.3, ring: 24 },
  // Árbol aljaba de 1,47 m en origen: x4 para adulto, pocas instancias.
  'quiver_tree.glb': { count: 2, scale: 4.2, ring: 30, nearLake: true },
  'fern.glb': { count: 10, scale: 2.6, ring: 20, pickNode: true },
  'grass_clump.glb': { count: 12, scale: 2.2, ring: 18, pickNode: true },
  'shrub.glb': { count: 8, scale: 3.4, ring: 22, pickNode: true },
  'rock_01.glb': { count: 4, scale: 14, ring: 26 },
  'rock_02.glb': { count: 4, scale: 26, ring: 28, nearLake: true },
  // Kit modular: torre + puerta + muros extraídos y colocados en la plaza.
  'fort.glb': {
    count: 5, scale: 0.85, ring: 21,
    nodes: ['modular_fort_01_tower_round', 'modular_fort_01_wall_thin_gate_01',
      'modular_fort_01_wall_thick_straight_01', 'modular_fort_01_wall_thin_corner_01',
      'modular_fort_01_wall_stairs_straight_01'],
  },
};

export interface WorldChunk {
  mesh: InstancedMesh; center: Vec3; fullCount: number;
  /** Apex 10: rol del chunk para LOD gobernado por Caine/Trinity. */
  kind: 'trunk' | 'canopyNear' | 'canopyFar' | 'other';
  species?: TreeSpecies;
}
export interface WorldBuild {
  scene: Scene;
  chunks: WorldChunk[];
  fauna: { mesh: Mesh; angle: number; radius: number; speed: number; center: Vec3 }[];
  campfire: Vec3;
  /** Apex 10: hierba en tarjetas (count gobernado por calidad/Trinity). */
  grassMesh: InstancedMesh;
  stats: { trees: number; rocks: number; bushes: number; grass: number; houses: number; materialSamples: number; pointLights: number;
           species: Record<TreeSpecies, number>; glbInstanced: number };
}
export interface WorldOptions { assetBase?: string; models?: string[] }
export async function buildWorld(world: CaineWorld, seed: number, opts: WorldOptions = {}): Promise<WorldBuild> {
  const scene = new Scene();
  scene.fogDensity = 0.00045;
  scene.fogColor = new Color(0.62, 0.72, 0.86);
  scene.ambientColor = new Color(0.24, 0.38, 0.62);
  (scene as any).ambientIntensity = 0.5;
  (scene.sun.direction as any).set(0.46, -0.2, 0.87).normalize();
  scene.sun.intensity = 3.4;
  scene.sun.color = new Color(1.0, 0.66, 0.4);
  scene.sun.cascadeSplits = [28, 75, 150, 320];
  scene.wind = new Vec3(0.8, 0, 0.35);
  scene.windStrength = 0.06;
  scene.waterLevel = 0;
  // Apex 10: entorno HDRI real CC0 (Kiara 7 Late-Afternoon, Poly Haven):
  // cielo equirect + IBL difuso SH L2 integrado del HDRI 2K y especular
  // por mip. Coeficientes y azimut del sol derivados en ASSETS.md.
  const assetBaseEnv = (opts.assetBase ?? '../assets').replace(/\/$/, '');
  scene.environment = {
    url: `${assetBaseEnv}/env/kiara_late_afternoon.jpg`,
    strength: 1,
    sunAzimuth: Math.atan2(0.8303, 0.5475),
    sh: [
      [1.8537, 2.0455, 2.8257], [-0.0799, 0.2039, 0.8464],
      [0.125, 0.1689, 0.1845], [0.1492, 0.1823, 0.178],
      [0.0695, 0.0672, 0.0636], [0.0728, 0.0709, 0.0627],
      [0.3549, 0.445, 0.5565], [0.1481, 0.1667, 0.1872],
      [0.2212, 0.293, 0.3779],
    ],
  };

  // Terreno
  const size = world.size, seg = 160;
  const terrain = Primitives.plane(size, size, seg, seg);
  {
    const p = terrain.attributes.position.data;
    for (let i = 0; i < p.length / 3; i++) p[i * 3 + 1] = world.heightAt(p[i * 3], p[i * 3 + 2]);
    terrain.computeNormals();
  }
  const terrainMesh = new Mesh(terrain, new Material({
    albedo: new Color(1, 1, 1), roughness: 0.95, shader: 'terrain',
  } as any));
  (terrainMesh as any).userData = { generator: { maxHeight: world.terrainAmp * 1.6 } };
  terrainMesh.castShadow = false;
  scene.add(terrainMesh);

  // Lago
  const water = new Mesh(Primitives.plane(world.lakeRadius * 2.6, world.lakeRadius * 2.6, 48, 48),
    new Material({ albedo: new Color(0.05, 0.23, 0.32), roughness: 0.08, transparent: true,
                   opacity: 0.84, shader: 'water', textureFamily: 'water' } as any));
  (water.position as any).set(world.lakeCenter[0], 0.02, world.lakeCenter[1]);
  water.castShadow = false;
  scene.add(water);

  // Apex 10: bosque por especies con copas de tarjetas alfa. Chunks grandes
  // (120 m) por especie: tronco + copa cercana + impostor lejano por chunk;
  // el motor alterna LOD y densidad (Caine/Trinity) sin más draw calls.
  const trees = world.objects.filter(o => o.kind === 0);
  const rocks = world.objects.filter(o => o.kind === 1);
  const bushes = world.objects.filter(o => o.kind === 2);
  const rng = new Rng(seed * 13 + 5);
  const chunks: WorldBuild['chunks'] = [];
  const speciesOf = (t: { x: number; z: number; y: number }): TreeSpecies => {
    const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1;
    if (t.y > world.terrainAmp * 0.85) return h < 0.72 ? 'pine' : 'oak';
    return h < 0.52 ? 'oak' : h < 0.78 ? 'birch' : 'pine';
  };
  const speciesCount: Record<TreeSpecies, number> = { oak: 0, birch: 0, pine: 0 };
  const cell = 120;
  const byCellSpecies = new Map<string, { species: TreeSpecies; list: typeof trees }>();
  for (const t of trees) {
    const species = speciesOf(t);
    speciesCount[species]++;
    const key = `${Math.floor((t.x + size / 2) / cell)},${Math.floor((t.z + size / 2) / cell)}|${species}`;
    if (!byCellSpecies.has(key)) byCellSpecies.set(key, { species, list: [] });
    byCellSpecies.get(key)!.list.push(t);
  }
  const speciesGeo = new Map<TreeSpecies, { near: ReturnType<typeof speciesTreeGeometry>; far: ReturnType<typeof speciesTreeGeometry> }>();
  for (const species of TREE_SPECIES) {
    speciesGeo.set(species, {
      near: speciesTreeGeometry(species, seed, 0),
      far: speciesTreeGeometry(species, seed, 1),
    });
  }
  const canopyMats: Record<TreeSpecies, Material> = {
    oak: MaterialLibrary.oakLeaves(), birch: MaterialLibrary.birchLeaves(), pine: MaterialLibrary.pineNeedles(),
  };
  const trunkMats: Record<TreeSpecies, Material> = {
    oak: MaterialLibrary.bark(), birch: MaterialLibrary.bark(new Color(1.3, 1.24, 1.12)), pine: MaterialLibrary.bark(new Color(0.92, 0.8, 0.66)),
  };
  for (const { species, list } of byCellSpecies.values()) {
    const geos = speciesGeo.get(species)!;
    const cx = list.reduce((a, t) => a + t.x, 0) / list.length;
    const cz = list.reduce((a, t) => a + t.z, 0) / list.length;
    const center = new Vec3(cx, 0, cz);
    // Instancias idénticas para tronco/copa cercana/impostor del chunk.
    const transforms = list.map(t => {
      const autumn = species !== 'pine' && rng.next() < 0.1;
      const sc = t.r * rng.range(0.62, 1.05);
      return {
        x: t.x, y: t.y - 0.15, z: t.z, rot: rng.range(0, Math.PI * 2),
        sx: sc, sy: sc * rng.range(0.9, 1.3), sz: sc,
        r: autumn ? 1.55 : rng.range(0.78, 0.98),
        g: autumn ? 0.72 : rng.range(0.86, 1.04),
        b: autumn ? 0.38 : rng.range(0.72, 0.92),
        phase: rng.range(0, 100),
      };
    });
    const parts: [Geometry, Material, WorldChunk['kind']][] = [
      [geos.near.trunk, trunkMats[species], 'trunk'],
      [geos.near.canopy, canopyMats[species], 'canopyNear'],
      [geos.far.canopy, canopyMats[species], 'canopyFar'],
    ];
    for (const [geo, mat, kind] of parts) {
      const im = new InstancedMesh(geo, mat, Math.max(1, list.length));
      transforms.forEach((tr, i) =>
        im.setInstance(i, tr.x, tr.y, tr.z, tr.rot, tr.sx, tr.sy, tr.sz, tr.r, tr.g, tr.b, tr.phase));
      im.count = list.length;
      (im as any)._needsUpload = true;
      if (kind === 'canopyFar') im.visible = false; // LOD inicial: cercano
      scene.add(im);
      chunks.push({ mesh: im, center, fullCount: list.length, kind, species });
    }
  }
  const rockIM = new InstancedMesh(rockGeometry(seed), MaterialLibrary.stoneWorn(), Math.max(1, rocks.length));
  rocks.forEach((r, i) => {
    const s = r.r * rng.range(0.7, 1.8);
    rockIM.setInstance(i, r.x, r.y + s * 0.25, r.z, rng.range(0, 6.28), s, s * 0.8, s,
      rng.range(0.8, 1.1), rng.range(0.8, 1.05), rng.range(0.8, 1.0), 0);
  });
  rockIM.count = rocks.length; (rockIM as any)._needsUpload = true;
  scene.add(rockIM);
  const bushIM = new InstancedMesh(bushCardGeometry(seed), MaterialLibrary.oakLeaves(), Math.max(1, bushes.length));
  bushes.forEach((b, i) => {
    const s = b.r * rng.range(0.8, 1.6);
    bushIM.setInstance(i, b.x, b.y - 0.05, b.z, rng.range(0, 6.28), s, s * 0.85, s,
      rng.range(0.75, 1.1), rng.range(0.9, 1.25), rng.range(0.7, 1.0), rng.range(0, 100));
  });
  bushIM.count = bushes.length; (bushIM as any)._needsUpload = true;
  scene.add(bushIM);

  // Apex 10: hierba en tarjetas con alfa, masiva cerca de la aldea/lago
  // (6.000 matas x 6 triángulos; el count lo gobiernan calidad y Trinity).
  const grassCount = 6000;
  const grassIM = new InstancedMesh(grassCardGeometry(), MaterialLibrary.grassBlades(), grassCount);
  let placed = 0, guard = 0;
  while (placed < grassCount && guard++ < grassCount * 8) {
    // concentración cerca del centro habitable, rala en la periferia
    const rad = Math.pow(rng.next(), 0.55) * size * 0.48;
    const ang = rng.range(0, Math.PI * 2);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = world.heightAt(x, z);
    if (h < 0.3 || h > world.terrainAmp * 1.1) continue;
    const s = rng.range(0.85, 1.65);
    grassIM.setInstance(placed++, x, h - 0.03, z, rng.range(0, 6.28), s, s * rng.range(0.8, 1.3), s,
      rng.range(0.8, 1.2), rng.range(0.95, 1.3), rng.range(0.7, 1.0), rng.range(0, 100));
  }
  grassIM.count = placed; (grassIM as any)._needsUpload = true;
  grassIM.castShadow = false;
  scene.add(grassIM);

  // Apex 9/10: modelos GLB REALES CC0 en primer plano. Apex 10 instancia
  // las colocaciones repetidas (helechos, hierba, arbustos, rocas): una
  // InstancedMesh por malla/variante en vez de un objeto por colocación.
  let houses = 0;
  let glbInstanced = 0;
  const villageCenter = new Vec3(size * 0.16, 0, size * 0.1);
  const assetBase = (opts.assetBase ?? '../assets').replace(/\/$/, '');
  const modelFiles = opts.models ?? DEFAULT_DEMO_MODELS;
  const placedModels: string[] = [];
  const bakeGeometry = (geo: Geometry, e: ArrayLike<number>): Geometry => {
    const out = new Geometry();
    const pos = geo.attributes.position.data;
    const nrm = geo.attributes.normal?.data;
    const np = new Float32Array(pos.length), nn = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      np[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
      np[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      np[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (nrm) {
        let nx = e[0] * nrm[i] + e[4] * nrm[i + 1] + e[8] * nrm[i + 2];
        let ny = e[1] * nrm[i] + e[5] * nrm[i + 1] + e[9] * nrm[i + 2];
        let nz = e[2] * nrm[i] + e[6] * nrm[i + 1] + e[10] * nrm[i + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        nn[i] = nx / l; nn[i + 1] = ny / l; nn[i + 2] = nz / l;
      } else { nn[i + 1] = 1; }
    }
    out.setAttribute('position', np, 3).setAttribute('normal', nn, 3);
    if (geo.attributes.uv) out.setAttribute('uv', geo.attributes.uv.data, 2);
    if (geo.attributes.color) out.setAttribute('color', geo.attributes.color.data, 3);
    else out.setAttribute('color', new Float32Array(pos.length).fill(1), 3);
    if (geo.indices) out.setIndex(geo.indices);
    return out;
  };
  if (typeof fetch !== 'undefined') {
    for (const file of modelFiles) {
      try {
        const res = await fetch(`${assetBase}/models/${file}`);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const spec = MODEL_PLACEMENT[file] ?? { count: 3, scale: 1, ring: 16 };
        const placements = Array.from({ length: spec.count }, (_, i) => {
          const ang = (i / Math.max(1, spec.count)) * Math.PI * 2 + rng.range(-0.3, 0.3);
          const cx = spec.nearLake ? world.lakeCenter[0] + world.lakeRadius * 1.15 : villageCenter.x;
          const cz = spec.nearLake ? world.lakeCenter[1] + world.lakeRadius * 0.4 : villageCenter.z;
          const x = cx + Math.cos(ang) * spec.ring * rng.range(0.8, 1.25);
          const z = cz + Math.sin(ang) * spec.ring * rng.range(0.8, 1.25);
          return {
            i, x, z, y: Math.max(0.1, world.heightAt(x, z)) - 0.08,
            rot: rng.range(0, Math.PI * 2), sc: spec.scale * rng.range(0.85, 1.2),
          };
        });
        const extractRoot = async (i: number): Promise<any> => {
          const { root: loaded } = await loadGLTF(buf.slice(0));
          let root: any = loaded;
          if (spec.nodes?.length || spec.pickNode) {
            const wanted = spec.nodes?.[i % spec.nodes.length];
            const child = loaded.children.find((c: any) => wanted ? c.name === wanted : true)
              ?? loaded.children[i % Math.max(1, loaded.children.length)];
            if (child) { (child.position as any).set(0, 0, 0); root = child; }
          }
          return root;
        };
        const instancedFile = /fern|grass_clump|shrub|rock_/.test(file);
        if (instancedFile) {
          // Agrupar por variante (nodo hijo) y crear InstancedMesh por malla.
          const byVariant = new Map<number, typeof placements>();
          for (const pl of placements) {
            const variant = spec.pickNode ? pl.i : 0;
            if (!byVariant.has(variant)) byVariant.set(variant, []);
            byVariant.get(variant)!.push(pl);
          }
          for (const [variant, list] of byVariant) {
            const root = await extractRoot(variant);
            root.updateMatrixWorld(true);
            const meshes: any[] = [];
            root.traverse((o: any) => { if (o.geometry && o.material) meshes.push(o); });
            for (const mesh of meshes) {
              const geo = bakeGeometry(mesh.geometry, mesh.matrixWorld.e);
              const im = new InstancedMesh(geo, mesh.material, Math.max(1, list.length));
              list.forEach((pl, k) =>
                im.setInstance(k, pl.x, pl.y, pl.z, pl.rot, pl.sc, pl.sc, pl.sc, 1, 1, 1, 0));
              im.count = list.length;
              (im as any)._needsUpload = true;
              if (/fern|grass_clump|shrub/.test(file)) im.castShadow = false;
              scene.add(im);
              glbInstanced += list.length;
            }
            houses += list.length;
          }
        } else {
          for (const pl of placements) {
            const root = await extractRoot(pl.i);
            (root.position as any).set(pl.x, pl.y, pl.z);
            (root.rotation as any).setFromAxisAngle(new Vec3(0, 1, 0), pl.rot);
            (root.scale as any).set(pl.sc, pl.sc, pl.sc);
            scene.add(root); houses++;
          }
        }
        placedModels.push(file);
      } catch { /* asset ausente: la demo sigue con el resto */ }
    }
  }
  if (houses === 0) {
    try {
      const glb = makeTestGLB();
      for (let i = 0; i < 5; i++) {
        const { root } = await loadGLTF(glb.slice(0));
        const ang = i / 5 * Math.PI * 2;
        const x = villageCenter.x + Math.cos(ang) * 13, z = villageCenter.z + Math.sin(ang) * 13;
        (root.position as any).set(x, world.heightAt(x, z) - 0.1, z);
        (root.rotation as any).setFromAxisAngle(new Vec3(0, 1, 0), -ang + Math.PI / 2);
        const sc = rng.range(1.1, 1.7);
        (root.scale as any).set(sc, sc, sc);
        scene.add(root); houses++;
      }
    } catch { /* el cargador se prueba en tests; la aldea es opcional */ }
  }
  (scene as any).userData = { placedModels };

  // Plaza de adoquín + muelle de madera + muro de piedra: superficies grandes
  // donde la textura PBR real se juzga de cerca en la demostración.
  const plaza = new Mesh(Primitives.cylinder(15, 15, 0.35, 40), MaterialLibrary.cobble());
  (plaza.position as any).set(villageCenter.x, world.heightAt(villageCenter.x, villageCenter.z) + 0.05, villageCenter.z);
  plaza.castShadow = false;
  scene.add(plaza);
  const dock = new Mesh(Primitives.box(14, 0.35, 3.2), MaterialLibrary.woodPlanks());
  const dockX = world.lakeCenter[0] + world.lakeRadius * 0.92, dockZ = world.lakeCenter[1];
  (dock.position as any).set(dockX, 0.55, dockZ);
  scene.add(dock);
  // Apex 10: estáticos fusionados por material (menos draw calls).
  const postParts: any[] = [];
  for (let i = 0; i < 6; i++) {
    postParts.push({ geo: Primitives.cylinder(0.16, 0.18, 1.6, 8),
      x: dockX - 6 + i * 2.4, y: 0.1, z: dockZ + (i % 2 ? 1.35 : -1.35) });
  }
  scene.add(new Mesh(mergeGeometries(postParts), MaterialLibrary.bark()));
  const wallParts: any[] = [];
  for (let i = 0; i < 7; i++) {
    const ang = i / 7 * Math.PI * 1.5 - 0.6;
    const x = villageCenter.x + Math.cos(ang) * 19, z = villageCenter.z + Math.sin(ang) * 19;
    wallParts.push({ geo: Primitives.box(5.4, 2.1, 0.8),
      x, y: world.heightAt(x, z) + 0.95, z, rotY: -ang + Math.PI / 2 });
  }
  scene.add(new Mesh(mergeGeometries(wallParts), MaterialLibrary.stoneWall()));

  // Hoguera + luces puntuales
  const campfire = new Vec3(villageCenter.x, world.heightAt(villageCenter.x, villageCenter.z) + 0.4, villageCenter.z);
  const logs = new Mesh(Primitives.cylinder(0.14, 0.14, 1.6, 6), MaterialLibrary.bark());
  (logs.position as any).copy(campfire); (logs.rotation as any).setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 2);
  scene.add(logs);
  scene.pointLights.push({ position: campfire.clone().add(new Vec3(0, 1.2, 0)),
    color: new Color(1, 0.55, 0.22), intensity: 15, radius: 20 } as any);
  for (let i = 0; i < 10; i++) {
    const ang = i / 10 * Math.PI * 2;
    const x = villageCenter.x + Math.cos(ang) * 15, z = villageCenter.z + Math.sin(ang) * 15;
    scene.pointLights.push({ position: new Vec3(x, world.heightAt(x, z) + 2.6, z),
      color: new Color(1, 0.72, 0.4), intensity: 7, radius: 13 } as any);
  }
  // Luces de colores de prueba (tiles de luces)
  const hues: [number, number, number][] = [[0.3,0.7,1],[1,0.35,0.6],[0.4,1,0.6],[0.8,0.5,1]];
  for (let i = 0; i < 16; i++) {
    const x = rng.range(-size * 0.4, size * 0.4), z = rng.range(-size * 0.4, size * 0.4);
    const c = hues[i % hues.length];
    scene.pointLights.push({ position: new Vec3(x, world.heightAt(x, z) + rng.range(1, 3), z),
      color: new Color(c[0], c[1], c[2]), intensity: 5, radius: 11 } as any);
  }

  // Muestrario PBR del showcase: materiales que estresan el shading
  // (metal, clearcoat, emisivo, cristal, sheen/subsurface, piedra mojada).
  const sampleMats = [
    MaterialLibrary.gold(), MaterialLibrary.marble(), MaterialLibrary.rustedMetal(),
    MaterialLibrary.brick(), MaterialLibrary.woodPlanks(), AdvancedMaterials.wetStone(),
    MaterialLibrary.emberGlow(), AdvancedMaterials.glass(),
  ];
  const pedestalParts: any[] = [];
  sampleMats.forEach((mat, i) => {
    const x = villageCenter.x - 14 + i * 4, z = villageCenter.z + 18;
    const sphere = new Mesh(Primitives.sphere(1.35, 24, 18), mat);
    (sphere.position as any).set(x, world.heightAt(x, z) + 1.5, z);
    scene.add(sphere);
    pedestalParts.push({ geo: Primitives.cylinder(0.9, 1.1, 0.5, 12),
      x, y: world.heightAt(x, z) + 0.25, z });
  });
  scene.add(new Mesh(mergeGeometries(pedestalParts), MaterialLibrary.cobble()));

  // Fauna procedural animada (sistema del motor exhibido, no gameplay)
  const fauna: WorldBuild['fauna'] = [];
  const deerGeo = deerGeometry();
  for (let i = 0; i < 6; i++) {
    const mesh = new Mesh(deerGeo, MaterialLibrary.furDeer());
    const center = new Vec3(rng.range(-size * 0.3, size * 0.3), 0, rng.range(-size * 0.3, size * 0.3));
    scene.add(mesh);
    fauna.push({ mesh, angle: rng.range(0, 6.28), radius: rng.range(9, 26),
                 speed: rng.range(0.05, 0.13) * (rng.next() < 0.5 ? 1 : -1), center });
  }

  return { scene, chunks, fauna, campfire, grassMesh: grassIM,
           stats: { trees: trees.length, rocks: rocks.length, bushes: bushes.length, grass: placed, houses,
             materialSamples: sampleMats.length, pointLights: scene.pointLights.length,
             species: speciesCount, glbInstanced } };
}

export type Weather = 'despejado' | 'nublado' | 'lluvia' | 'niebla' | 'nieve';
export function applyWeather(scene: Scene, weather: Weather, hour: number): void {
  scene.weather = weather;
  const sunElev = Math.sin((hour - 6) / 12 * Math.PI);
  const az = (hour - 6) / 12 * Math.PI;
  const dir = new Vec3(Math.cos(az) * 0.8, -Math.max(0.06, sunElev), 0.55).normalize();
  (scene.sun.direction as any).copy(dir);
  const warm = Math.max(0, 1 - sunElev * 1.6);
  scene.sun.color = new Color(1, 0.92 - warm * 0.34, 0.82 - warm * 0.45);
  const table: Record<Weather, { sun: number; fog: number; amb: number }> = {
    despejado: { sun: 3.6, fog: 0.00028, amb: 0.55 },
    nublado: { sun: 1.7, fog: 0.0009, amb: 0.62 },
    lluvia: { sun: 1.1, fog: 0.0016, amb: 0.5 },
    niebla: { sun: 1.3, fog: 0.004, amb: 0.58 },
    nieve: { sun: 2.0, fog: 0.0018, amb: 0.72 },
  };
  const t = table[weather];
  scene.sun.intensity = t.sun * Math.max(0.12, sunElev + 0.25);
  scene.fogDensity = t.fog;
  (scene as any).ambientIntensity = t.amb;
}
