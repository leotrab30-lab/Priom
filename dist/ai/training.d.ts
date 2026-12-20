export declare function renderTracerScene(seed: number, w: number, h: number, spp: number, base: number): Float32Array;
export interface TrainReport {
    abel: {
        before: number;
        after: number;
        samples: number;
    };
    adan: {
        before: number;
        after: number;
        samples: number;
    };
    caine: {
        before: number;
        after: number;
        samples: number;
    };
    adaptive: {
        uniformMse: number;
        adaptiveMse: number;
        denoisedMse: number;
        avgSpp: number;
    };
}
export declare function trainTrinity(opts?: {
    trainSeeds?: number[];
    valSeeds?: number[];
    epochs?: number;
}): {
    report: TrainReport;
    abelWeights: number[];
    adanWeights: number[];
    caineWeights: number[];
};
