// Cargador glTF 2.0 / GLB propio: mallas, materiales PBR metálico-rugosidad,
// texturas embebidas (data URI / bufferView) y jerarquía de nodos.
// Sin skinning ni animación (documentado en README).
import { Geometry, Material, Mesh, Object3D } from '../renderer/core.js';
import { Color, Quat, Vec3 } from '../math.js';

const COMP: Record<number, { arr: any; size: number }> = {
  5120: { arr: Int8Array, size: 1 }, 5121: { arr: Uint8Array, size: 1 },
  5122: { arr: Int16Array, size: 2 }, 5123: { arr: Uint16Array, size: 2 },
  5125: { arr: Uint32Array, size: 4 }, 5126: { arr: Float32Array, size: 4 },
};
const TYPE_N: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export interface GltfResult { root: Object3D; meshes: number; triangles: number }

export async function loadGLTF(urlOrBuffer: string | ArrayBuffer): Promise<GltfResult> {
  let json: any, bin: ArrayBuffer | null = null;
  if (typeof urlOrBuffer === 'string') {
    const res = await fetch(urlOrBuffer);
    if (!res.ok) throw new Error(`GLTF: HTTP ${res.status} en ${urlOrBuffer}`);
    const buf = await res.arrayBuffer();
    ({ json, bin } = parseContainer(buf));
    if (!bin && json.buffers?.[0]?.uri && !json.buffers[0].uri.startsWith('data:')) {
      const base = urlOrBuffer.slice(0, urlOrBuffer.lastIndexOf('/') + 1);
      bin = await (await fetch(base + json.buffers[0].uri)).arrayBuffer();
    }
  } else ({ json, bin } = parseContainer(urlOrBuffer));
  if (!bin && json.buffers?.[0]?.uri?.startsWith('data:')) {
    const b64 = json.buffers[0].uri.split(',')[1];
    bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
  }
  if (!bin) throw new Error('GLTF: sin buffer binario');

  const accessor = (idx: number): { data: any; itemSize: number; count: number } => {
    const acc = json.accessors[idx], view = json.bufferViews[acc.bufferView];
    const comp = COMP[acc.componentType], n = TYPE_N[acc.type];
    const byteOffset = (view.byteOffset || 0) + (acc.byteOffset || 0);
    const stride = view.byteStride;
    if (!stride || stride === comp.size * n) {
      return { data: new comp.arr(bin!, byteOffset, acc.count * n), itemSize: n, count: acc.count };
    }
    const out = new comp.arr(acc.count * n);
    const src = new Uint8Array(bin!);
    const tmp = new DataView(bin!);
    for (let i = 0; i < acc.count; i++) for (let k = 0; k < n; k++) {
      const off = byteOffset + i * stride + k * comp.size;
      out[i * n + k] = comp.arr === Float32Array ? tmp.getFloat32(off, true)
        : comp.arr === Uint32Array ? tmp.getUint32(off, true)
        : comp.arr === Uint16Array ? tmp.getUint16(off, true)
        : comp.arr === Int16Array ? tmp.getInt16(off, true) : src[off];
    }
    return { data: out, itemSize: n, count: acc.count };
  };
  const toFloat = (a: { data: any; itemSize: number }) =>
    a.data instanceof Float32Array ? a.data : Float32Array.from(a.data as any);

  const textureCache = new Map<number, Promise<any>>();
  const loadTexture = (texIdx: number): Promise<any> => {
    if (!textureCache.has(texIdx)) {
      textureCache.set(texIdx, (async () => {
        const tex = json.textures[texIdx], img = json.images[tex.source];
        let blob: Blob;
        if (img.uri?.startsWith('data:')) blob = await (await fetch(img.uri)).blob();
        else if (img.bufferView !== undefined) {
          const view = json.bufferViews[img.bufferView];
          blob = new Blob([new Uint8Array(bin!, view.byteOffset || 0, view.byteLength)],
                          { type: img.mimeType || 'image/png' });
        } else return null;
        return createImageBitmap(blob);
      })().catch(() => null));
    }
    return textureCache.get(texIdx)!;
  };

  const materials: Material[] = [];
  for (const m of json.materials || []) {
    const pbr = m.pbrMetallicRoughness || {};
    const c = pbr.baseColorFactor || [1, 1, 1, 1];
    const mat = new Material({
      albedo: new Color(c[0], c[1], c[2]),
      metallic: pbr.metallicFactor ?? 1, roughness: pbr.roughnessFactor ?? 1,
      // BLEND con alfa 1 (JPEG sin canal alfa, p.ej. follaje Poly Haven) se trata opaco:
      // si no, el follaje se ordena como cristal y se ve mal.
      transparent: m.alphaMode === 'BLEND' && (c[3] ?? 1) < 0.999, opacity: c[3] ?? 1,
      side: m.doubleSided ? 'double' : 'front',
    } as any);
    if (m.emissiveFactor) (mat as any).emissive = new Color(...m.emissiveFactor);
    if (pbr.baseColorTexture) (mat as any).albedoMap = await loadTexture(pbr.baseColorTexture.index);
    if (m.normalTexture) (mat as any).normalMap = await loadTexture(m.normalTexture.index);
    materials.push(mat);
  }
  const defaultMat = new Material({ albedo: new Color(0.8, 0.8, 0.8), roughness: 0.6 } as any);

  let meshCount = 0, triCount = 0;
  const buildNode = (nodeIdx: number): Object3D => {
    const node = json.nodes[nodeIdx];
    const obj = new Object3D();
    obj.name = node.name || '';
    if (node.translation) (obj.position as any).set(...node.translation);
    if (node.rotation) (obj.rotation as any).set(node.rotation[0], node.rotation[1], node.rotation[2], node.rotation[3]);
    if (node.scale) (obj.scale as any).set(...node.scale);
    if (node.matrix) {
      // Descomposición afín simple: traslación + escala por columnas.
      const e = node.matrix;
      (obj.position as any).set(e[12], e[13], e[14]);
      (obj.scale as any).set(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    }
    if (node.mesh !== undefined) {
      for (const prim of json.meshes[node.mesh].primitives) {
        const geo = new Geometry();
        const pos = accessor(prim.attributes.POSITION);
        geo.setAttribute('position', toFloat(pos), 3);
        if (prim.attributes.NORMAL !== undefined)
          geo.setAttribute('normal', toFloat(accessor(prim.attributes.NORMAL)), 3);
        if (prim.attributes.TEXCOORD_0 !== undefined)
          geo.setAttribute('uv', toFloat(accessor(prim.attributes.TEXCOORD_0)), 2);
        if (prim.attributes.COLOR_0 !== undefined) {
          const col = accessor(prim.attributes.COLOR_0);
          geo.setAttribute('color', toFloat(col), col.itemSize);
        }
        if (prim.indices !== undefined) {
          const idx = accessor(prim.indices);
          geo.setIndex(Uint32Array.from(idx.data as any));
          triCount += idx.count / 3;
        } else triCount += pos.count / 3;
        if (!geo.attributes.normal) geo.computeNormals();
        const mesh = new Mesh(geo, prim.material !== undefined ? materials[prim.material] : defaultMat);
        mesh.name = node.name || '';
        obj.add(mesh); meshCount++;
      }
    }
    for (const child of node.children || []) obj.add(buildNode(child));
    return obj;
  };
  const root = new Object3D();
  const scene = json.scenes[json.scene || 0];
  for (const n of scene.nodes) root.add(buildNode(n));
  return { root, meshes: meshCount, triangles: Math.round(triCount) };
}
function parseContainer(buf: ArrayBuffer): { json: any; bin: ArrayBuffer | null } {
  const view = new DataView(buf);
  if (view.getUint32(0, true) === 0x46546C67) { // 'glTF'
    const jsonLen = view.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
    let bin: ArrayBuffer | null = null;
    const off = 20 + jsonLen;
    if (off + 8 <= buf.byteLength) {
      const binLen = view.getUint32(off, true);
      bin = buf.slice(off + 8, off + 8 + binLen);
    }
    return { json, bin };
  }
  return { json: JSON.parse(new TextDecoder().decode(buf)), bin: null };
}
/** Genera un GLB mínimo válido (casa con tejado) para probar el cargador sin assets externos. */
export function makeTestGLB(): ArrayBuffer {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], n: number[]) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) nrm.push(...n);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  // Cuerpo 4x3x4 y tejado a dos aguas.
  quad([-2,0,2],[2,0,2],[2,3,2],[-2,3,2],[0,0,1]);
  quad([2,0,-2],[-2,0,-2],[-2,3,-2],[2,3,-2],[0,0,-1]);
  quad([2,0,2],[2,0,-2],[2,3,-2],[2,3,2],[1,0,0]);
  quad([-2,0,-2],[-2,0,2],[-2,3,2],[-2,3,-2],[-1,0,0]);
  quad([-2.4,3,2.4],[2.4,3,2.4],[0,5,2.4],[0,5,2.4],[0,0.6,0.8]);
  quad([2.4,3,-2.4],[-2.4,3,-2.4],[0,5,-2.4],[0,5,-2.4],[0,0.6,-0.8]);
  quad([-2.4,3,2.4],[0,5,2.4],[0,5,-2.4],[-2.4,3,-2.4],[-0.8,0.6,0]);
  quad([0,5,2.4],[2.4,3,2.4],[2.4,3,-2.4],[0,5,-2.4],[0.8,0.6,0]);
  const bin = new Float32Array([...pos, ...nrm, ...uv]);
  const idxArr = new Uint32Array(idx);
  const binBytes = new Uint8Array(bin.byteLength + idxArr.byteLength);
  binBytes.set(new Uint8Array(bin.buffer), 0);
  binBytes.set(new Uint8Array(idxArr.buffer), bin.byteLength);
  const vcount = pos.length / 3;
  const json = {
    asset: { version: '2.0', generator: 'PriomGL Apex 8 test' },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'casa-glb' }],
    meshes: [{ primitives: [
      { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 },
      { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 4, material: 1 },
    ] }],
    materials: [
      { name: 'paredes', pbrMetallicRoughness: { baseColorFactor: [0.92, 0.78, 0.58, 1], metallicFactor: 0, roughnessFactor: 0.9 } },
      { name: 'tejado', pbrMetallicRoughness: { baseColorFactor: [0.62, 0.24, 0.16, 1], metallicFactor: 0, roughnessFactor: 0.85 } },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vcount, type: 'VEC3', min: [-2.4, 0, -2.4], max: [2.4, 5, 2.4] },
      { bufferView: 1, componentType: 5126, count: vcount, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: vcount, type: 'VEC2' },
      { bufferView: 3, componentType: 5125, count: 24, type: 'SCALAR' },
      { bufferView: 4, componentType: 5125, count: idx.length - 24, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.length * 4 },
      { buffer: 0, byteOffset: pos.length * 4, byteLength: nrm.length * 4 },
      { buffer: 0, byteOffset: (pos.length + nrm.length) * 4, byteLength: uv.length * 4 },
      { buffer: 0, byteOffset: bin.byteLength, byteLength: 24 * 4 },
      { buffer: 0, byteOffset: bin.byteLength + 24 * 4, byteLength: idxArr.byteLength - 24 * 4 },
    ],
    buffers: [{ byteLength: binBytes.byteLength }],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const pad4 = (n: number) => (4 - n % 4) % 4;
  const total = 12 + 8 + jsonBytes.length + pad4(jsonBytes.length) + 8 + binBytes.length + pad4(binBytes.length);
  const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.length + pad4(jsonBytes.length), true);
  dv.setUint32(16, 0x4E4F534A, true);
  u8.set(jsonBytes, 20); u8.fill(0x20, 20 + jsonBytes.length, 20 + jsonBytes.length + pad4(jsonBytes.length));
  const bo = 20 + jsonBytes.length + pad4(jsonBytes.length);
  dv.setUint32(bo, binBytes.length + pad4(binBytes.length), true);
  dv.setUint32(bo + 4, 0x004E4942, true);
  u8.set(binBytes, bo + 8);
  return out;
}
