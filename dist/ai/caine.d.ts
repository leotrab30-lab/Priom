import { MLP } from './mlp.js';
export declare function hash2(ix: number, iy: number, seed: number): number;
export declare function valueNoise(x: number, y: number, seed: number): number;
export declare function fbm(x: number, y: number, seed: number, octaves?: number): number;
export interface CaineObject {
    x: number;
    y: number;
    z: number;
    r: number;
    kind: number;
}
export interface CaineWorld {
    seed: number;
    size: number;
    terrainAmp: number;
    light: [number, number, number];
    objects: CaineObject[];
    lakeCenter: [number, number];
    lakeRadius: number;
    heightAt(x: number, z: number): number;
    objectDensity(): number;
}
export declare function generateWorld(seed: number, size?: number): CaineWorld;
export declare function luminanceEntropy(lum: ArrayLike<number>): number;
export declare function tileFeatures(lum: ArrayLike<number>, w: number, h: number, objDensity: number, terrainAmp: number, shadowFrac: number): number[];
export interface TileBudget {
    cx: number;
    cy: number;
    priority: number;
    targetSpp: number;
    maxExtra: number;
    lod: number;
}
export declare class Caine {
    net: MLP;
    world: CaineWorld;
    budgetTotal: number;
    private densityCache;
    private shadowCache;
    constructor(world: CaineWorld, budgetTotal?: number, weights?: number[]);
    estimateShadow(cx: number, cy: number, tilesX: number, tilesY: number): number;
    /** Prioridades por tile de pantalla desde la luminancia preview (media res). */
    screenTilePriorities(lum: ArrayLike<number>, w: number, h: number, tilesX: number, tilesY: number): number[];
    allocateBudget(priorities: number[], tilesX: number, tilesY: number): TileBudget[];
    abelConfig(t: TileBudget): {
        previewSpp: number;
        targetAverageSpp: number;
        maxExtra: number;
    };
    /** LOD de chunk de mundo por distancia a cámara (streaming). */
    chunkLod(distance: number): number;
}
