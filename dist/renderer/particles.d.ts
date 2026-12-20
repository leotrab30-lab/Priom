export declare class ParticleEmitter {
    active: boolean;
    position: {
        x: number;
        y: number;
        z: number;
    };
    color: number[];
    colorEnd: number[];
    blendMode: 'additive' | 'alpha';
    rate: number;
    life: number;
    size: number;
    speed: number;
    spread: number;
    gravity: number;
    drag: number;
    area: number;
    maxParticles: number;
    intensity: number;
    private particles;
    private accumulator;
    constructor(opts?: Partial<ParticleEmitter>);
    update(dt: number): void;
    fillBuffer(out: Float32Array, max: number): number;
    get count(): number;
}
export interface ParticleDrawData {
    data: Float32Array;
    count: number;
    color: number[];
    colorEnd: number[];
    blendMode: 'additive' | 'alpha';
    intensity: number;
}
export declare class ParticleSystem {
    renderer: any;
    maxParticles: number;
    emitters: any[];
    private scratch;
    constructor(renderer: any, maxParticles?: number);
    addEmitter(emitter: any): any;
    removeEmitter(emitter: any): void;
    update(dt: number): void;
    render(_camera?: any, _scale?: number): void;
    collect(): ParticleDrawData[];
    static createFire(EmitterClass: any, x?: number, y?: number, z?: number, scale?: number): any;
    static createRain(EmitterClass: any, x?: number, y?: number, z?: number, area?: number): any;
    static createSnow(EmitterClass: any, x?: number, y?: number, z?: number, area?: number): any;
    static createEmbers(EmitterClass: any, x?: number, y?: number, z?: number): any;
}
