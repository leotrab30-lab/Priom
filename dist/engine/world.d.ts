import { Geometry, InstancedMesh, Mesh, Scene } from '../renderer/core.js';
import { Vec3 } from '../math.js';
import { CaineWorld } from '../ai/caine.js';
/** Árbol procedural: tronco cónico ramificado + copa de esferas deformadas. */
export declare function treeGeometry(seed?: number): {
    trunk: Geometry;
    canopy: Geometry;
};
export type TreeSpecies = 'oak' | 'birch' | 'pine';
export declare const TREE_SPECIES: TreeSpecies[];
/** Árbol por especie: tronco ramificado inclinado + copa de tarjetas.
 *  lod 0 = cerca (muchas tarjetas), lod 1 = lejos (impostor cruzado). */
export declare function speciesTreeGeometry(species: TreeSpecies, seed?: number, lod?: 0 | 1): {
    trunk: Geometry;
    canopy: Geometry;
};
/** Mata de hierba: 3 tarjetas cruzadas con alfa, origen en la base. */
export declare function grassCardGeometry(): Geometry;
/** Arbusto de tarjetas (sustituye la esfera de Apex 9). */
export declare function bushCardGeometry(seed?: number): Geometry;
export declare function rockGeometry(seed?: number): Geometry;
export declare function deerGeometry(): Geometry;
export declare const DEFAULT_DEMO_MODELS: string[];
export interface ModelPlacement {
    count: number;
    scale: number;
    ring: number;
    nearLake?: boolean;
    /** Si el GLB trae variantes/piezas como nodos raíz, quedarse con una por
     *  colocación (rotando) y recentrarla en el origen. */
    pickNode?: boolean;
    /** Nombres de nodo concretos a extraer (kit modular del fuerte). */
    nodes?: string[];
}
export declare const MODEL_PLACEMENT: Record<string, ModelPlacement>;
export interface WorldChunk {
    mesh: InstancedMesh;
    center: Vec3;
    fullCount: number;
    /** Apex 10: rol del chunk para LOD gobernado por Caine/Trinity. */
    kind: 'trunk' | 'canopyNear' | 'canopyFar' | 'other';
    species?: TreeSpecies;
}
export interface WorldBuild {
    scene: Scene;
    chunks: WorldChunk[];
    fauna: {
        mesh: Mesh;
        angle: number;
        radius: number;
        speed: number;
        center: Vec3;
    }[];
    campfire: Vec3;
    /** Apex 10: hierba en tarjetas (count gobernado por calidad/Trinity). */
    grassMesh: InstancedMesh;
    stats: {
        trees: number;
        rocks: number;
        bushes: number;
        grass: number;
        houses: number;
        materialSamples: number;
        pointLights: number;
        species: Record<TreeSpecies, number>;
        glbInstanced: number;
    };
}
export interface WorldOptions {
    assetBase?: string;
    models?: string[];
}
export declare function buildWorld(world: CaineWorld, seed: number, opts?: WorldOptions): Promise<WorldBuild>;
export type Weather = 'despejado' | 'nublado' | 'lluvia' | 'niebla' | 'nieve';
export declare function applyWeather(scene: Scene, weather: Weather, hour: number): void;
