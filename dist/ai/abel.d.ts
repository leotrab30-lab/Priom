import { MLP } from './mlp.js';
export interface AbelConfig {
    previewSpp: number;
    targetAverageSpp: number;
    maxExtra: number;
}
export interface AbelReport {
    width: number;
    height: number;
    predictedNoise: Float32Array;
    extraSamples: Uint8Array;
    averageSpp: number;
    meanNoise: number;
}
export declare function abelFeatures(img: ArrayLike<number>, w: number, h: number, x: number, y: number): number[];
export declare class Abel {
    net: MLP;
    cfg: AbelConfig;
    usedWasm: boolean;
    constructor(cfg?: Partial<AbelConfig>, weights?: number[]);
    analyze(preview: ArrayLike<number>, w: number, h: number, cfg?: Partial<AbelConfig>): AbelReport;
}
