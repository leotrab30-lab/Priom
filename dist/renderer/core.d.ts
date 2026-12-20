export interface Vec3Like {
    x: number;
    y: number;
    z: number;
}
export interface ColorLike {
    r: number;
    g: number;
    b: number;
}
export interface QuatLike {
    x: number;
    y: number;
    z: number;
    w: number;
}
export interface Mat4Like {
    e: ArrayLike<number>;
}
export declare function priomMath(): any;
declare function vec3(x?: number, y?: number, z?: number): any;
declare function quat(): any;
declare function color(r?: number, g?: number, b?: number): any;
export declare const _fallback: {
    vec3: typeof vec3;
    quat: typeof quat;
    color: typeof color;
};
export declare class Geometry {
    id: number;
    attributes: Record<string, {
        data: Float32Array;
        size: number;
    }>;
    indices: Uint32Array | null;
    _version: number;
    userData: Record<string, any>;
    setAttribute(name: string, data: Float32Array | number[], size: number): this;
    getAttribute(name: string): {
        data: Float32Array;
        size: number;
    };
    setIndex(index: Uint32Array | Uint16Array | number[] | null): this;
    get vertexCount(): number;
    get indexCount(): number;
    computeNormals(): this;
    toFlatShaded(): Geometry;
    boundingSphere(): {
        center: [number, number, number];
        radius: number;
    };
}
export declare const Primitives: {
    plane(width?: number, height?: number, segX?: number, segY?: number): Geometry;
    box(w?: number, h?: number, d?: number): Geometry;
    sphere(radius?: number, widthSeg?: number, heightSeg?: number): Geometry;
    cylinder(rTop?: number, rBottom?: number, height?: number, seg?: number): Geometry;
    cone(radius?: number, height?: number, seg?: number): Geometry;
};
export type TextureFamily = 'soil' | 'grass' | 'leaf' | 'bark' | 'rock' | 'fur' | 'water' | 'sand' | 'wood' | 'stonewall' | 'cobble' | 'brick' | 'metal' | 'marble' | 'oakcard' | 'birchcard' | 'pinecard' | 'grasscard';
export declare const TEXTURE_FAMILIES: TextureFamily[];
/** Familias tarjeta: su albedo es PNG con alfa y se dibujan con alpha-test. */
export declare const ALPHA_CARD_FAMILIES: Set<string>;
export interface MaterialOptions {
    albedo?: ColorLike;
    metallic?: number;
    roughness?: number;
    ao?: number;
    albedoMap?: any;
    normalMap?: any;
    roughnessMap?: any;
    metallicMap?: any;
    aoMap?: any;
    transparent?: boolean;
    opacity?: number;
    side?: 'front' | 'back' | 'double';
    shader?: 'pbr' | 'water' | 'terrain';
    natureType?: string;
    textureFamily?: TextureFamily;
    clearcoat?: number;
    clearcoatRoughness?: number;
    sheen?: number;
    sheenColor?: ColorLike;
    subsurface?: number;
    emissive?: ColorLike;
    emissiveIntensity?: number;
    transmission?: number;
    ior?: number;
    normalStrength?: number;
    detailScale?: number;
    wetnessResponse?: number;
    windStrength?: number;
    vertexColors?: boolean;
    /** Apex 10: umbral alpha-test (0 = sin recorte); follaje tarjetas ~0.38. */
    alphaTest?: number;
    /** Apex 10: translucidez de hoja a contraluz (0..1). */
    translucency?: number;
}
export declare class Material {
    id: number;
    albedo: ColorLike;
    metallic: number;
    roughness: number;
    ao: number;
    albedoMap: any;
    normalMap: any;
    roughnessMap: any;
    metallicMap: any;
    aoMap: any;
    transparent: boolean;
    opacity: number;
    side: 'front' | 'back' | 'double';
    shader: 'pbr' | 'water' | 'terrain';
    natureType?: string;
    textureFamily?: TextureFamily;
    clearcoat: number;
    clearcoatRoughness: number;
    sheen: number;
    sheenColor: ColorLike;
    subsurface: number;
    emissive: ColorLike;
    emissiveIntensity: number;
    transmission: number;
    ior: number;
    normalStrength: number;
    detailScale: number;
    wetnessResponse: number;
    windStrength: number;
    vertexColors: boolean;
    alphaTest: number;
    translucency: number;
    userData: Record<string, any>;
    constructor(opts?: MaterialOptions);
    clone(): Material;
}
export declare class AdvancedMaterial extends Material {
    private baseRoughness;
    private baseAlbedo;
    constructor(opts?: MaterialOptions);
    wet(amount: number): this;
}
export declare const AdvancedMaterials: {
    skin: () => AdvancedMaterial;
    fur: () => AdvancedMaterial;
    wetStone: () => AdvancedMaterial;
    soil: () => AdvancedMaterial;
    leaf: () => AdvancedMaterial;
    snow: () => AdvancedMaterial;
    glass: () => AdvancedMaterial;
    brushedMetal: () => AdvancedMaterial;
    water: () => AdvancedMaterial;
};
export declare const MaterialLibrary: {
    bark: (tint?: ColorLike) => Material;
    foliage: (variant?: number) => Material;
    autumnFoliage: () => Material;
    snowFoliage: () => Material;
    stoneWorn: () => Material;
    stoneDark: () => Material;
    snowRock: () => Material;
    ice: () => Material;
    gold: () => Material;
    emberGlow: () => Material;
    moonstone: () => Material;
    furDeer: () => Material;
    furWolf: () => Material;
    furBear: () => Material;
    woodPlanks: () => Material;
    stoneWall: () => Material;
    cobble: () => Material;
    brick: () => Material;
    rustedMetal: () => Material;
    marble: () => Material;
    sand: () => Material;
    grassGround: () => Material;
    oakLeaves: () => Material;
    birchLeaves: () => Material;
    pineNeedles: () => Material;
    grassBlades: () => Material;
    feather: () => Material;
};
export declare class Object3D {
    id: number;
    name: string;
    position: Vec3Like;
    rotation: QuatLike;
    scale: Vec3Like;
    matrix: {
        e: Float32Array;
    };
    matrixWorld: {
        e: Float32Array;
    };
    parent: Object3D | null;
    children: Object3D[];
    visible: boolean;
    userData: Record<string, any>;
    add(child: Object3D): this;
    remove(child: Object3D): this;
    updateMatrix(): void;
    updateMatrixWorld(force?: boolean): void;
    traverse(fn: (o: Object3D) => void): void;
}
export declare class Mesh extends Object3D {
    geometry: Geometry;
    material: Material;
    castShadow: boolean;
    receiveShadow: boolean;
    frustumCulled: boolean;
    isMesh: boolean;
    constructor(geometry: Geometry, material: Material);
}
export declare class InstancedMesh extends Object3D {
    geometry: Geometry;
    material: Material;
    count: number;
    maxInstances: number;
    instanceData: Float32Array;
    castShadow: boolean;
    receiveShadow: boolean;
    frustumCulled: boolean;
    isInstanced: boolean;
    _needsUpload: boolean;
    constructor(geometry: Geometry, material: Material, maxInstances: number);
    setInstance(i: number, x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number, r: number, g: number, b: number, phase?: number): void;
}
export declare class DirectionalLight {
    color: ColorLike;
    intensity: number;
    direction: Vec3Like;
    castShadow: boolean;
    shadowMapSize: number;
    cascades: number;
    cascadeSplits: number[];
    constructor(colorIn?: ColorLike, intensity?: number, direction?: Vec3Like);
}
export interface PointLightLike {
    position: Vec3Like;
    color: ColorLike;
    intensity: number;
    radius: number;
}
/** Entorno HDRI real: cielo equirect + IBL por armónicos esféricos L2
 *  derivados del HDRI (ver ASSETS.md). rotation alinea el sol del HDRI. */
export interface SceneEnvironment {
    url?: string;
    rotation?: number;
    strength?: number;
    /** 9 coeficientes SH RGB (base real: 1, y, x, z, xy, yz, 3z²-1, xz, x²-y²). */
    sh?: number[][];
    /** Azimut del sol dentro del HDRI (rad), para alinear con la escena. */
    sunAzimuth?: number;
}
export declare class Scene extends Object3D {
    environment: SceneEnvironment | null;
    background: ColorLike;
    fogColor: ColorLike;
    fogDensity: number;
    ambientColor: ColorLike;
    ambientIntensity: number;
    sun: DirectionalLight;
    pointLights: PointLightLike[];
    weather: any;
    wind: Vec3Like | null;
    windStrength: number;
    waterLevel: number | null;
    environmentIntensity: number;
}
export declare class PerspectiveCamera extends Object3D {
    fov: number;
    aspect: number;
    near: number;
    far: number;
    projectionMatrix: {
        e: Float32Array;
    };
    viewMatrix: {
        e: Float32Array;
    };
    private target;
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    updateProjection(): void;
    lookAt(target: Vec3Like): void;
    updateView(): void;
    getForward(): Vec3Like;
}
export declare const GeometryMerger: {
    merge(items: {
        geometry: Geometry;
        matrix?: ArrayLike<number>;
        color?: ColorLike;
    }[]): Geometry;
};
export {};
