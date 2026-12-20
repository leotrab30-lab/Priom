import { frustumPlanes } from './pure.js';
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export interface RendererOptions {
    backend?: 'auto' | 'webgpu' | 'webgl2';
    quality?: QualityTier;
    tier?: string;
    mobile?: boolean;
    maxPixelRatio?: number;
    exposure?: number;
    gpuCulling?: boolean;
    msaa?: number;
    dynamicResolution?: boolean;
    taa?: boolean;
    autoExposure?: boolean;
    materialAssetBase?: string | null;
    /** Apex 9: mapa familia -> basename en <base>/textures/<basename>_albedo.jpg */
    textureAssets?: Record<string, string>;
    familyTextureSize?: number;
    saturation?: number;
    vignette?: number;
    contrast?: number;
    tonemap?: 'agx' | 'aces';
    antialias?: boolean;
    /** Apex 10: objetivo de fps del gobernador de resolución dinámica. */
    targetFps?: number;
    /** Apex 10: URL del cielo HDRI equirect (o null para cielo analítico). */
    environmentUrl?: string | null;
}
export interface TierPreset {
    msaa: number;
    shadowSize: number;
    cascades: number;
    ssao: boolean;
    bloomMips: number;
    taa: boolean;
    godRays: boolean;
    maxPixelRatio: number;
    maxPointLights: number;
    /** Apex 10: presupuestos reales por calidad (densidad de follaje/hierba
     *  y techo de triángulos de la demostración; el motor los aplica). */
    foliageDensity: number;
    grassDensity: number;
    triangleBudget: number;
}
export declare const TIERS: Record<QualityTier, TierPreset>;
export declare class SharedState {
    exposure: number;
    time: number;
    ssaoEnabled: boolean;
    bloomEnabled: boolean;
    godRaysEnabled: boolean;
    useNeuralTonemap: boolean;
    tonemap: 'agx' | 'aces';
    gpuCullingEnabled: boolean;
    shadowCascadeScale: number;
    isMobile: boolean;
    tier: string;
    quality: QualityTier;
    pixelRatio: number;
    maxPixelRatio: number;
    width: number;
    height: number;
    dynamicResolution: boolean;
    taaEnabled: boolean;
    autoExposure: boolean;
    vignette: number;
    saturation: number;
    contrast: number;
    temperature: number;
    tint: number;
    gamma: number;
    bloomStrength: number;
    grain: number;
    aoStrength: number;
    godRayStrength: number;
    stats: {
        drawCalls: number;
        triangles: number;
        frameMs: number;
        fps: number;
    };
    dynamicScale: number;
    /** Apex 10: objetivo fps configurable + escala externa de Trinity
     *  (gobernador de calidad) que multiplica al gobernador interno. */
    targetFps: number;
    externalScale: number;
    environmentUrl: string | null;
    passTimes: Record<string, number>;
    errors: string[];
    materialReady: boolean;
    aiEnabled: boolean;
    aiDenoise: boolean;
    aiPlan: {
        extra: Uint8Array;
        width: number;
        height: number;
        version: number;
    } | null;
    applyOptions(opts: RendererOptions): void;
    preset(): TierPreset;
}
export interface DrawItem {
    obj: any;
    geometry: any;
    material: any;
    instanced: boolean;
    distance: number;
}
export declare function collectScene(scene: any, cameraPos: {
    x: number;
    y: number;
    z: number;
}): {
    opaque: DrawItem[];
    transparent: DrawItem[];
};
export declare function prepareScene(scene: any, camera: any): void;
export declare function glToWebGPUProjection(e: ArrayLike<number>): Float32Array;
export interface CascadeData {
    vp: Float32Array;
    split: number;
}
export declare function computeCascades(scene: any, camera: any, view: ArrayLike<number>, projGL: ArrayLike<number>, cascadeScale: number, count: number): CascadeData[];
export declare function weatherParams(scene: any): {
    cloud: number;
    rain: number;
};
export declare function proceduralFamilyData(family: string, size?: number): Uint8ClampedArray;
/** Normal (RGB) + roughness (A) procedural derivado de la altura. */
export declare function proceduralFamilyNormalRough(family: string, size?: number): Uint8ClampedArray;
/** Downsample 2x2 en CPU para subir mipmaps sin pases GPU (SwiftShader). */
export declare function downsampleRGBA(data: Uint8ClampedArray, size: number): {
    data: Uint8ClampedArray;
    size: number;
};
/** Familias con asset PBR real en assets/textures/ (fur y water quedan
 *  procedurales a propósito; pedirlas daría 404 en consola). */
export declare const REAL_TEXTURE_FAMILIES: Set<string>;
/** Apex 9: carga PBR real de una familia desde <base>/textures/. Devuelve
 *  bitmaps redimensionados a size y el normal+rough empaquetado en RGBA. */
export interface FamilyPBR {
    albedo: ImageBitmap;
    albedoData: Uint8ClampedArray;
    normalRough: Uint8ClampedArray;
    size: number;
}
export declare function loadFamilyPBR(base: string, basename: string, size: number): Promise<FamilyPBR | null>;
export declare function familyIndex(material: any): number;
export declare function shaderType(material: any): number;
export { frustumPlanes };
