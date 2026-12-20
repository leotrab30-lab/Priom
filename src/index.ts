// PriomGL Apex 10 Trinity — entrada pública.
// Motor completo: renderizador PBR con assets reales + Trinity, la entidad
// única cuyos núcleos Caine/Abel/Adán se comunican y aprenden en conjunto.
import { registerPriomMath } from './math.js';
registerPriomMath();

export * from './math.js';
export * from './renderer/index.js';
export { MLP, Rng } from './ai/mlp.js';
export type { Sample } from './ai/mlp.js';
export { Caine, generateWorld, tileFeatures, luminanceEntropy, fbm, valueNoise } from './ai/caine.js';
export type { CaineWorld, TileBudget } from './ai/caine.js';
export { Abel, abelFeatures } from './ai/abel.js';
export type { AbelConfig, AbelReport } from './ai/abel.js';
export { Adan, adanFeatures, mse } from './ai/adan.js';
export { Trinity } from './ai/trinity.js';
// Caine/Abel/Adan se conservan como alias compatibles; la API recomendada es Trinity.
export type { TrinityPlan, TrinityOptions, TrinityQualityDecision, TrinityGovernorState, TrinityCostModel, TrinityLearningStateV1, TrinityLearningState } from './ai/trinity.js';
export { trainTrinity, renderTracerScene } from './ai/training.js';
export type { TrainReport } from './ai/training.js';
export { PriomEngine } from './engine/engine.js';
export type { EngineOptions } from './engine/engine.js';
export { buildWorld, applyWeather, treeGeometry, speciesTreeGeometry, grassCardGeometry, bushCardGeometry, TREE_SPECIES, rockGeometry, deerGeometry } from './engine/world.js';
export type { Weather, WorldBuild, WorldChunk, TreeSpecies } from './engine/world.js';
export { loadGLTF, makeTestGLB } from './engine/gltf.js';

import { PriomEngine } from './engine/engine.js';
import { Trinity } from './ai/trinity.js';
import { Caine } from './ai/caine.js';
import { Abel } from './ai/abel.js';
import { Adan } from './ai/adan.js';
import { loadGLTF } from './engine/gltf.js';
import { registerGlobal } from './renderer/index.js';

/** Registro global completo: window.PriomGL + window.PriomEngine + Trinity. */
export function registerEngineGlobal(): any {
  registerPriomMath();
  const api = registerGlobal();
  const g = globalThis as any;
  Object.assign(api, { PriomEngine, Trinity, Caine, Abel, Adan, loadGLTF, version: '10.0.0' });
  g.PriomEngine = PriomEngine;
  return api;
}
