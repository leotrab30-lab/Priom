import { Object3D } from '../renderer/core.js';
export interface GltfResult {
    root: Object3D;
    meshes: number;
    triangles: number;
}
export declare function loadGLTF(urlOrBuffer: string | ArrayBuffer): Promise<GltfResult>;
/** Genera un GLB mínimo válido (casa con tejado) para probar el cargador sin assets externos. */
export declare function makeTestGLB(): ArrayBuffer;
