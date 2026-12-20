export interface Sample {
    x: number[];
    y: number;
}
export declare class Rng {
    state: number;
    constructor(seed: number);
    next(): number;
    range(lo: number, hi: number): number;
}
export declare class MLP {
    sizes: number[];
    weights: Float64Array[];
    biases: Float64Array[];
    sigmoidOut: boolean;
    constructor(sizes: number[], seed?: number, sigmoidOut?: boolean);
    static fromFlat(sizes: number[], flat: ArrayLike<number>, sigmoidOut?: boolean): MLP;
    toFlat(): number[];
    forward(x: ArrayLike<number>): {
        zs: Float64Array[];
        as: Float64Array[];
        out: number;
    };
    predict(x: ArrayLike<number>): number;
    loss(data: Sample[]): number;
    train(data: Sample[], epochs?: number, batch?: number, lr?: number, seed?: number): number;
}
export declare const clamp01: (v: number) => number;
