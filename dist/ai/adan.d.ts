import { MLP } from './mlp.js';
export declare const ADAN_W1: number[];
export declare const ADAN_B1: number[];
export declare const ADAN_W2: number[];
export declare const ADAN_B2 = -0.134393;
export declare function adanFeatures(img: ArrayLike<number>, w: number, h: number, x: number, y: number): number[];
export declare class Adan {
    net: MLP;
    constructor(weights?: number[]);
    predictNoise(img: ArrayLike<number>, w: number, h: number): Float32Array;
    extraSamples(img: ArrayLike<number>, w: number, h: number, maxExtra?: number): Uint8Array;
    denoise(img: ArrayLike<number>, w: number, h: number, strength?: number): Float32Array;
}
export declare const mse: (a: ArrayLike<number>, b: ArrayLike<number>) => number;
