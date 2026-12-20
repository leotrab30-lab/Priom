export declare class Vec2 {
    x: number;
    y: number;
    constructor(x?: number, y?: number);
    set(x: number, y: number): this;
    clone(): Vec2;
    copy(v: Vec2): this;
    add(v: Vec2): this;
    sub(v: Vec2): this;
    scale(s: number): this;
    dot(v: Vec2): number;
    length(): number;
    normalize(): this;
}
export declare class Vec3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    clone(): Vec3;
    copy(v: Vec3): this;
    add(v: Vec3): this;
    addScaled(v: Vec3, s: number): this;
    sub(v: Vec3): this;
    scale(s: number): this;
    mul(s: number): this;
    dot(v: Vec3): number;
    cross(v: Vec3): this;
    length(): number;
    lengthSq(): number;
    normalize(): this;
    distanceTo(v: Vec3): number;
    lerp(v: Vec3, t: number): this;
    applyQuaternion(q: Quat): this;
    static sub(a: Vec3, b: Vec3): Vec3;
    static cross(a: Vec3, b: Vec3): Vec3;
}
export declare class Quat {
    x: number;
    y: number;
    z: number;
    w: number;
    constructor(x?: number, y?: number, z?: number, w?: number);
    set(x: number, y: number, z: number, w: number): this;
    clone(): Quat;
    copy(q: Quat): this;
    identity(): this;
    setFromAxisAngle(axis: Vec3, angle: number): this;
    setFromEuler(x: number, y: number, z: number): this;
    multiply(q: Quat): this;
    normalize(): this;
    setFromRotationMat4(m: Mat4): this;
}
export declare class Mat4 {
    e: Float32Array<ArrayBuffer>;
    constructor();
    identity(): this;
    clone(): Mat4;
    copy(m: Mat4): this;
    multiply(m: Mat4): this;
    compose(p: Vec3, q: Quat, s: Vec3): this;
    makePerspective(fovDeg: number, aspect: number, near: number, far: number): this;
    makeOrthographic(l: number, r: number, b: number, t: number, n: number, f: number): this;
    lookAt(eye: Vec3, target: Vec3, up: Vec3): this;
    invert(): this;
    getNormalMatrix(m: Mat4): this;
    transpose(): this;
}
export declare class Color {
    r: number;
    g: number;
    b: number;
    constructor(r?: number, g?: number, b?: number);
    setRGB(r: number, g: number, b: number): this;
    clone(): Color;
    copy(c: Color): this;
    lerp(c: Color, t: number): this;
}
export declare class AABB {
    min: Vec3;
    max: Vec3;
    expandByPoint(p: Vec3): this;
    containsPoint(p: Vec3): boolean;
    center(out?: Vec3): Vec3;
}
export declare function registerPriomMath(): any;
