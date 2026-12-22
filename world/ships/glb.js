// Reads a binary glTF (.glb) as made by Blender's exporter into three groups, at once and with no
// loader: a ship's build() runs synchronously, in the browser and under node's tests alike. Only
// what the ships' models use is read: the node tree with its moves, and each mesh's positions,
// normals, first and second UVs, indices and, where a model carries them, its vertex colours,
// compressed by meshopt or plain. Materials are the ship's own: `paint` is handed each glTF
// material (its name above all) and gives back the three material to draw it with.
import { THREE } from '../../storyboard/rig.js';
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';

const MAGIC = 0x46546c67;                           // "glTF"
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const KINDS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

// The JSON and the binary chunk of a .glb's bytes.
function chunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('not a binary glTF');
  let json = null;
  let bin = null;
  for (let at = 12; at < bytes.byteLength;) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) json = JSON.parse(new TextDecoder().decode(body));
    else if (kind === BIN_CHUNK) bin = body;
    at += 8 + length;
  }
  return { json, bin };
}

// A .glb's JSON and binary chunk with its meshopt-compressed parts (EXT_meshopt_compression, as
// world/blender/pack.py writes them) decoded, each part in a place of its own; a .glb
// with none is given as it is. At once, the decoder's WebAssembly being made as this module loads.
const PACKED = 'EXT_meshopt_compression';
await MeshoptDecoder.ready;
export function opened(bytes) {
  const { json, bin } = chunks(bytes);
  if (!json.extensionsUsed?.includes(PACKED)) return { json, bin, packed: false };
  const places = [];
  let size = 0;
  for (const view of json.bufferViews) {
    places.push(size);
    size += Math.ceil(view.byteLength / 4) * 4;
  }
  const out = new Uint8Array(size);
  json.bufferViews.forEach((view, i) => {
    const packed = view.extensions?.[PACKED];
    if (packed) {
      const from = packed.byteOffset ?? 0;
      const target = out.subarray(places[i], places[i] + packed.count * packed.byteStride);
      MeshoptDecoder.decodeGltfBuffer(target, packed.count, packed.byteStride, bin.subarray(from, from + packed.byteLength), packed.mode, packed.filter ?? 'NONE');
      delete view.extensions[PACKED];
    } else {
      const from = view.byteOffset ?? 0;
      out.set(bin.subarray(from, from + view.byteLength), places[i]);
    }
    view.buffer = 0;
    view.byteOffset = places[i];
  });
  json.buffers = [{ byteLength: size }];
  json.extensionsUsed = json.extensionsUsed.filter((name) => name !== PACKED);
  if (json.extensionsRequired) json.extensionsRequired = json.extensionsRequired.filter((name) => name !== PACKED);
  return { json, bin: out, packed: true };
}

// The same model as a plain .glb, for a reader that takes a file apart by itself (the TARDIS's
// props); a .glb with nothing compressed, and anything that is not a .glb, is given back as it is.
// parse() needs no unpacking first.
export async function unpack(bytes) {
  if (bytes.byteLength < 20 || new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) !== MAGIC) return bytes;
  const { json, bin, packed } = opened(bytes);
  if (!packed) return bytes;
  const size = bin.length;
  let text = new TextEncoder().encode(JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(0x20);
  padded.set(text);
  text = padded;
  const glb = new Uint8Array(12 + 8 + text.length + 8 + size);
  const view = new DataView(glb.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, glb.length, true);
  view.setUint32(12, text.length, true);
  view.setUint32(16, JSON_CHUNK, true);
  glb.set(text, 20);
  view.setUint32(20 + text.length, size, true);
  view.setUint32(24 + text.length, BIN_CHUNK, true);
  glb.set(bin, 28 + text.length);
  return glb;
}

// The scene's top nodes as three objects: a node with a mesh of one primitive is that Mesh, of
// several a Group of them; each keeps the node's name, place, turn and scale.
export function parse(bytes, paint) {
  const { json, bin } = opened(bytes);
  const attribute = (index) => {
    const accessor = json.accessors[index];
    const view = json.bufferViews[accessor.bufferView];
    const Kind = KINDS[accessor.componentType];
    const width = WIDTH[accessor.type];
    if (!Kind || (view.byteStride && view.byteStride !== width * Kind.BYTES_PER_ELEMENT)) throw new Error(`glb accessor ${index} is not packed plainly`);
    const array = new Kind(accessor.count * width);
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    new Uint8Array(array.buffer).set(bin.subarray(start, start + array.byteLength));
    return new THREE.BufferAttribute(array, width, !!accessor.normalized);
  };
  const materials = new Map();
  const material = (index) => {
    if (!materials.has(index)) materials.set(index, paint(json.materials?.[index] ?? {}));
    return materials.get(index);
  };
  const primitive = (p, name) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', attribute(p.attributes.POSITION));
    if (p.attributes.NORMAL !== undefined) geometry.setAttribute('normal', attribute(p.attributes.NORMAL));
    else geometry.computeVertexNormals();
    if (p.attributes.TEXCOORD_0 !== undefined) {
      // glTF counts v from the picture's top; the canvases here are drawn the other way up.
      const uv = attribute(p.attributes.TEXCOORD_0);
      for (let i = 1; i < uv.array.length; i += 2) uv.array[i] = 1 - uv.array[i];
      geometry.setAttribute('uv', uv);
    }
    if (p.attributes.TEXCOORD_1 !== undefined) {
      const uv1 = attribute(p.attributes.TEXCOORD_1);
      for (let i = 1; i < uv1.array.length; i += 2) uv1.array[i] = 1 - uv1.array[i];
      geometry.setAttribute('uv1', uv1);
    }
    if (p.attributes.COLOR_0 !== undefined) geometry.setAttribute('color', attribute(p.attributes.COLOR_0));
    if (p.indices !== undefined) geometry.setIndex(attribute(p.indices));
    const mesh = new THREE.Mesh(geometry, material(p.material));
    mesh.name = name;
    return mesh;
  };
  const node = (index) => {
    const n = json.nodes[index];
    const prims = n.mesh === undefined ? [] : json.meshes[n.mesh].primitives;
    const object = prims.length === 1 ? primitive(prims[0], n.name ?? '') : new THREE.Group();
    if (prims.length !== 1) for (const p of prims) object.add(primitive(p, n.name ?? ''));
    object.name = n.name ?? '';
    if (n.translation) object.position.fromArray(n.translation);
    if (n.rotation) object.quaternion.fromArray(n.rotation);
    if (n.scale) object.scale.fromArray(n.scale);
    for (const child of n.children ?? []) object.add(node(child));
    return object;
  };
  return json.scenes[json.scene ?? 0].nodes.map(node);
}
