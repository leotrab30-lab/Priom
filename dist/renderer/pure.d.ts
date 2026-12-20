export declare function halton(index: number, base: number): number;
export declare function acesTonemap(x: number): number;
export declare function agxTonemap(x: number): number;
export interface SplatWeights {
    grass: number;
    rock: number;
    sand: number;
    snow: number;
}
export declare function terrainSplat(height: number, slope: number, moisture: number): SplatWeights;
export declare class ResolutionGovernor {
    scale: number;
    private ema;
    private cooldown;
    private readonly minScale;
    private readonly maxScale;
    private readonly targetMs;
    constructor(opts?: {
        minScale?: number;
        maxScale?: number;
        targetMs?: number;
        initialScale?: number;
    });
    update(frameMs: number): number;
}
export declare function decomposeMatrixRows(m: ArrayLike<number>): {
    position: [number, number, number];
    quaternion: [number, number, number, number];
    scale: [number, number, number];
};
export declare function convertInstancesToCanonical(data: Float32Array, count: number, maxInstances: number): Float32Array;
export type Mat4Array = Float32Array;
export declare function mat4Identity(): Float32Array;
export declare function mat4Multiply(a: ArrayLike<number>, b: ArrayLike<number>): Float32Array;
export declare function mat4Invert(m: ArrayLike<number>): Float32Array;
export declare function mat4Compose(px: number, py: number, pz: number, qx: number, qy: number, qz: number, qw: number, sx: number, sy: number, sz: number): Float32Array;
export declare function frustumPlanes(vp: ArrayLike<number>): Float32Array;
