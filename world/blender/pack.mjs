// Packs a .glb the page reads, the way world/ships/endurance/hull.glb was first packed with
// gltfpack: its vertex and index data meshopt-compressed (EXT_meshopt_compression), still read as
// floats by world/ships/glb.js after unpack() and by three's GLTFLoader with the decoder set. It
// is the last step of every Blender export here (pack.py beside this file runs it), and the page
// needs no build step for it: a packed file is read as it stands.
//
//   node world/blender/pack.mjs FILE.glb [...]          pack each file in place, proving it first
//   node world/blender/pack.mjs --check RAW PACKED      prove PACKED holds what RAW holds
//   node world/blender/pack.mjs --check-all [REV]       every .glb under world/, each against the
//                                                       file of the same name in git revision REV
//                                                       (HEAD if not given)
//   node world/blender/pack.mjs --json ...              the same, with the proof lines as JSON
//   node world/blender/pack.mjs --places 13 ...         positions rounded too, to 1/2^13 m (see below)
//
// What is kept exactly: the whole glTF document but for its accessors, buffer views and buffers,
// so every node with its name, place, turn, scale and children, every mesh and material name,
// every material, skin, clip and picture; every vertex's place, colour, joint and weight; every
// clip's keys; the whole of a skinned figure, in its own order. What is rounded, in every other
// mesh: normals and tangents to a grid of 1/2048 (under 0.03 degrees), texture coordinates to
// 1/8192. What is reordered there: a mesh's triangles and vertices, for the vertex cache and for a
// smaller file; a vertex no triangle uses is dropped. Nothing is welded, split or reduced: every
// triangle is still there, corner for corner.
//
// Places are kept to the bit because the ships' own tests hold a hull to its plan to a thousandth
// of a millimetre (a ramp's top against the floor walked on, a plate against the hoop under it).
// --places N rounds them to 1/2^N m as well (13 is 0.12 mm, and takes about a sixth more off a
// hull's file); --check and --check-all take the same word to allow it.
//
// The proof (compare(), which --check and every pack run) does not trust the packer: it unpacks
// the packed file with the page's own reader (world/ships/glb.js unpack), then finds for every
// triangle of it one triangle of the raw file, not yet taken, whose three corners are in the same
// order and within the rounding above, with every colour, joint and weight the same to the bit.
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptEncoder } from '../../vendor/meshoptimizer/meshopt_encoder.module.js';

const MAGIC = 0x46546c67;                           // "glTF"
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const NAME = 'EXT_meshopt_compression';
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const KINDS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

// The grids the rounded parts are rounded to, as powers of two: 2^-11 and 2^-13; null is kept to
// the bit, as places are unless --places says otherwise.
export const GRID = { position: null, normal: -11, uv: -13 };
// What the proof allows between a raw corner and its packed one: half a grid step, and the
// float's own rounding on top (a coordinate hundreds of metres out has few bits left under 0.1 mm).
const SLACK = 1.0001;

// The JSON and the binary chunk of a .glb's bytes.
export function chunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== MAGIC) throw new Error('not a binary glTF');
  let json = null;
  let bin = new Uint8Array(0);
  for (let at = 12; at < bytes.byteLength;) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) json = JSON.parse(new TextDecoder().decode(body));
    else if (kind === BIN_CHUNK) bin = body;
    at += 8 + length;
  }
  if (!json) throw new Error('a binary glTF with no JSON');
  return { json, bin };
}

// A .glb of this JSON and this binary chunk.
function glbOf(json, bin) {
  const raw = new TextEncoder().encode(JSON.stringify(json));
  const text = new Uint8Array(Math.ceil(raw.length / 4) * 4).fill(0x20);
  text.set(raw);
  const glb = new Uint8Array(12 + 8 + text.length + 8 + bin.length);
  const view = new DataView(glb.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, glb.length, true);
  view.setUint32(12, text.length, true);
  view.setUint32(16, JSON_CHUNK, true);
  glb.set(text, 20);
  view.setUint32(20 + text.length, bin.length, true);
  view.setUint32(24 + text.length, BIN_CHUNK, true);
  glb.set(bin, 28 + text.length);
  return glb;
}

export const isPacked = (bytes) => !!chunks(bytes).json.extensionsUsed?.includes(NAME);

// One accessor's values, each element's components side by side, whatever the view's stride.
function valuesOf(json, bin, index) {
  const accessor = json.accessors[index];
  if (accessor.sparse || accessor.bufferView === undefined) throw new Error(`accessor ${index} is sparse or has no view`);
  const view = json.bufferViews[accessor.bufferView];
  if (view.buffer !== 0 || view.extensions?.[NAME]) throw new Error(`accessor ${index} is not in the .glb's own plain buffer`);
  const Kind = KINDS[accessor.componentType];
  const width = WIDTH[accessor.type];
  if (!Kind || !width) throw new Error(`accessor ${index} has an unknown type`);
  const size = width * Kind.BYTES_PER_ELEMENT;
  const stride = view.byteStride || size;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const array = new Kind(accessor.count * width);
  const out = new Uint8Array(array.buffer);
  for (let i = 0; i < accessor.count; i += 1) out.set(bin.subarray(start + i * stride, start + i * stride + size), i * size);
  return { array, width, count: accessor.count, Kind, size };
}

// What an attribute is rounded as, or null for one kept to the bit. A skinned figure is kept to
// the bit and in its own order throughout: the room a pilot takes up is worked out from a pick of
// its vertices by their place in the file and pinned by a checksum (world/people/reach.test.mjs),
// and a figure is a small file.
function gridOf(name, accessor, skinned = false) {
  if (accessor.componentType !== 5126 || skinned) return null;
  if (name === 'POSITION') return GRID.position;
  if (name === 'NORMAL' || name === 'TANGENT') return GRID.normal;
  if (/^TEXCOORD_\d+$/.test(name)) return GRID.uv;
  return null;
}

// The exponent e with |v| < 2^e for every value, as the decoder's filter counts it.
function reachOf(array) {
  let most = 0;
  for (let i = 0; i < array.length; i += 1) {
    const v = Math.abs(array[i]);
    if (!Number.isFinite(v)) throw new Error('a value that is not a number');
    if (v > most) most = v;
  }
  return most === 0 ? -100 : Math.floor(Math.log2(most)) + 1;
}

// The packed .glb of a plain one. Throws when the file holds something it does not know how to
// keep (a sparse accessor, a second buffer, morph targets); a file already packed is given back.
export async function pack(bytes) {
  await MeshoptEncoder.ready;
  const { json, bin } = chunks(bytes);
  if (json.extensionsUsed?.includes(NAME)) return bytes;
  if ((json.buffers ?? []).length !== 1 || json.buffers[0].uri) throw new Error('more than the one buffer inside the .glb');
  const streams = new Map();                        // key -> { stride, mode, filter, grid, parts, elements, target }
  const accessors = [];
  const stream = (key, make) => {
    if (!streams.has(key)) streams.set(key, { ...make, parts: [], bytes: 0 });
    return streams.get(key);
  };
  // A new accessor on a stream: its data as `array` (already in its final order), described as `like`.
  const put = (like, array, key, make, bounds = false) => {
    const kept = stream(key, make);
    const width = WIDTH[like.type];
    const accessor = { bufferView: key, byteOffset: kept.bytes, componentType: like.componentType, count: array.length / width, type: like.type };
    if (like.normalized) accessor.normalized = true;
    if (like.name) accessor.name = like.name;
    if (bounds) {
      const lo = new Array(width).fill(Infinity);
      const hi = new Array(width).fill(-Infinity);
      for (let i = 0; i < array.length; i += 1) {
        lo[i % width] = Math.min(lo[i % width], array[i]);
        hi[i % width] = Math.max(hi[i % width], array[i]);
      }
      accessor.min = lo;
      accessor.max = hi;
    }
    const part = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    // Every element of a stream takes its stride: a three-byte colour is padded to four.
    const size = part.length / accessor.count;
    if (size === kept.stride) kept.parts.push(part);
    else {
      const wide = new Uint8Array(accessor.count * kept.stride);
      for (let i = 0; i < accessor.count; i += 1) wide.set(part.subarray(i * size, (i + 1) * size), i * kept.stride);
      kept.parts.push(wide);
    }
    kept.bytes += accessor.count * kept.stride;
    accessors.push(accessor);
    return accessors.length - 1;
  };
  const strideOf = (values) => Math.ceil(values.size / 4) * 4;
  // An accessor kept to the bit, as it is: a clip's keys, a skin's matrices.
  const kept = new Map();
  const keep = (index) => {
    if (index === undefined) return undefined;
    if (!kept.has(index)) {
      const like = json.accessors[index];
      const values = valuesOf(json, bin, index);
      const made = put(like, values.array, `data:${like.componentType}:${like.type}`, { stride: strideOf(values), mode: 'ATTRIBUTES' });
      if (like.min) accessors[made].min = like.min;
      if (like.max) accessors[made].max = like.max;
      kept.set(index, made);
    }
    return kept.get(index);
  };

  const done = new Map();                           // a primitive's accessors -> its packed ones
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      if (primitive.targets) throw new Error('morph targets');
      const key = JSON.stringify([primitive.attributes, primitive.indices ?? null, primitive.mode ?? 4]);
      if (!done.has(key)) {
        const names = Object.keys(primitive.attributes);
        const read = names.map((name) => valuesOf(json, bin, primitive.attributes[name]));
        const count = read[0]?.count ?? 0;
        if (read.some((values) => values.count !== count)) throw new Error('attributes of different lengths');
        let indices = null;
        let order = null;                           // old vertex -> new vertex, or 0xffffffff for one no triangle uses
        let used = count;
        if (primitive.indices !== undefined) {
          indices = Uint32Array.from(valuesOf(json, bin, primitive.indices).array);
          if ((primitive.mode ?? 4) === 4 && indices.length % 3 === 0 && indices.length && !('JOINTS_0' in primitive.attributes)) {
            [order, used] = MeshoptEncoder.reorderMesh(indices, true, false);
          }
        }
        const attributes = {};
        names.forEach((name, n) => {
          const like = json.accessors[primitive.attributes[name]];
          const values = read[n];
          let array = values.array;
          if (order) {
            array = new values.Kind(used * values.width);
            for (let i = 0; i < count; i += 1) {
              if (order[i] === 0xffffffff) continue;
              for (let c = 0; c < values.width; c += 1) array[order[i] * values.width + c] = values.array[i * values.width + c];
            }
          }
          const grid = gridOf(name, like, 'JOINTS_0' in primitive.attributes);
          if (grid === null) {
            attributes[name] = put(like, array, `vertex:${like.componentType}:${like.type}:${like.normalized ? 'n' : ''}`, { stride: strideOf(values), mode: 'ATTRIBUTES', target: 34962 }, name === 'POSITION');
          } else {
            const step = 2 ** grid;
            for (let i = 0; i < array.length; i += 1) array[i] = Math.round(array[i] / step) * step;
            attributes[name] = put(like, array, `${name === 'TANGENT' ? 'NORMAL4' : name.replace(/_\d+$/, '')}:${like.type}`, { stride: values.size, mode: 'ATTRIBUTES', filter: 'EXPONENTIAL', grid, target: 34962 }, name === 'POSITION');
          }
        });
        const packed = { attributes };
        if (indices) {
          const like = json.accessors[primitive.indices];
          const wide = like.componentType === 5125 || used > 65535;
          const triangles = (primitive.mode ?? 4) === 4 && indices.length % 3 === 0;
          const array = wide ? indices : Uint16Array.from(indices);
          packed.indices = put({ ...like, componentType: wide ? 5125 : 5123 }, array, `${triangles ? 'triangles' : 'indices'}:${wide ? 4 : 2}`, { stride: wide ? 4 : 2, mode: triangles ? 'TRIANGLES' : 'INDICES', target: 34963 });
        }
        done.set(key, packed);
      }
      const packed = done.get(key);
      primitive.attributes = { ...packed.attributes };
      if (packed.indices !== undefined) primitive.indices = packed.indices;
    }
  }
  for (const skin of json.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = keep(skin.inverseBindMatrices);
  for (const clip of json.animations ?? []) {
    for (const sampler of clip.samplers) {
      sampler.input = keep(sampler.input);
      sampler.output = keep(sampler.output);
    }
  }

  // The streams, each compressed whole, then whatever is not an accessor's (the pictures) as it is.
  const views = [];
  const body = [];
  let at = 0;
  let plain = 0;
  const place = new Map();
  const lay = (part) => {
    const from = at;
    body.push(part);
    at += part.length;
    const pad = (4 - (at % 4)) % 4;
    if (pad) body.push(new Uint8Array(pad));
    at += pad;
    return from;
  };
  for (const [key, kept] of streams) {
    const whole = new Uint8Array(kept.bytes);
    let o = 0;
    for (const part of kept.parts) {
      whole.set(part, o);
      o += part.length;
    }
    const count = kept.bytes / kept.stride;
    let source = whole;
    if (kept.filter === 'EXPONENTIAL') {
      const floats = new Float32Array(whole.buffer, 0, whole.length / 4);
      // As many bits as the widest value needs on its grid, so the filter loses nothing more.
      let bits = Math.min(24, Math.max(1, reachOf(floats) - kept.grid + 1));
      source = MeshoptEncoder.encodeFilterExp(floats, count, kept.stride, bits, 'SharedComponent');
    }
    const packed = MeshoptEncoder.encodeGltfBuffer(source, count, kept.stride, kept.mode);
    const view = { buffer: 1, byteOffset: plain, byteLength: kept.bytes };
    if (kept.mode === 'ATTRIBUTES' && kept.target) view.byteStride = kept.stride;
    if (kept.target) view.target = kept.target;
    view.extensions = { [NAME]: { buffer: 0, byteOffset: lay(packed), byteLength: packed.length, byteStride: kept.stride, mode: kept.mode, count } };
    if (kept.filter) view.extensions[NAME].filter = kept.filter;
    plain += Math.ceil(kept.bytes / 4) * 4;
    place.set(key, views.length);
    views.push(view);
  }
  for (const accessor of accessors) accessor.bufferView = place.get(accessor.bufferView);
  const moved = new Map();
  const other = (index) => {
    if (index === undefined) return undefined;
    if (!moved.has(index)) {
      const view = json.bufferViews[index];
      const from = view.byteOffset ?? 0;
      const copy = { ...view, buffer: 0, byteOffset: lay(bin.slice(from, from + view.byteLength)) };
      moved.set(index, views.length);
      views.push(copy);
    }
    return moved.get(index);
  };
  for (const image of json.images ?? []) if (image.bufferView !== undefined) image.bufferView = other(image.bufferView);

  const out = new Uint8Array(at);
  let o = 0;
  for (const part of body) {
    out.set(part, o);
    o += part.length;
  }
  json.accessors = accessors;
  json.bufferViews = views;
  json.buffers = [{ byteLength: out.length }, { byteLength: plain, extensions: { [NAME]: { fallback: true } } }];
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), NAME])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), NAME])];
  const stepOf = (grid) => (grid === null ? 0 : 2 ** grid);   // 0: kept to the bit
  json.asset = { ...json.asset, extras: { ...json.asset?.extras, packed: { by: 'world/blender/pack.mjs', position: stepOf(GRID.position), normal: stepOf(GRID.normal), uv: stepOf(GRID.uv) } } };
  return glbOf(json, out);
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const bytesSame = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;

// Proves that `packed` holds what `raw` holds (see the head of this file). Gives
// { ok, problems: [...], triangles, vertices: [raw, packed], position, normal, uv } with the
// largest differences found, position in metres, normal in degrees.
export async function compare(raw, packed) {
  const { unpack } = await import('../ships/glb.js');
  const a = chunks(await unpack(raw));              // a raw file that was itself packed is compared as it unpacks
  const b = chunks(await unpack(packed));
  const problems = [];
  const report = { ok: false, problems, triangles: 0, vertices: [0, 0], position: 0, normal: 0, uv: 0, nodes: (a.json.nodes ?? []).length, materials: (a.json.materials ?? []).length, colours: 0 };
  // The document, but for where its numbers are kept.
  const strip = (json) => {
    const copy = JSON.parse(JSON.stringify(json));
    for (const key of ['accessors', 'bufferViews', 'buffers', 'extensionsUsed', 'extensionsRequired']) delete copy[key];
    if (copy.asset?.extras) {
      delete copy.asset.extras.packed;
      if (!Object.keys(copy.asset.extras).length) delete copy.asset.extras;
    }
    delete copy.asset?.generator;                   // gltfpack wrote its own name over Blender's
    for (const mesh of copy.meshes ?? []) for (const p of mesh.primitives) {
      p.attributes = Object.keys(p.attributes).sort();
      p.indices = p.indices !== undefined;
    }
    for (const skin of copy.skins ?? []) delete skin.inverseBindMatrices;
    for (const clip of copy.animations ?? []) for (const s of clip.samplers) {
      delete s.input;
      delete s.output;
    }
    for (const image of copy.images ?? []) delete image.bufferView;
    return copy;
  };
  const [da, db] = [strip(a.json), strip(b.json)];
  for (const key of new Set([...Object.keys(da), ...Object.keys(db)])) {
    if (!same(da[key], db[key])) problems.push(`the document's ${key} differ`);
  }
  const others = (json) => (json.extensionsUsed ?? []).filter((name) => name !== NAME && name !== 'KHR_mesh_quantization').sort();
  if (!same(others(a.json), others(b.json))) problems.push('the extensions used differ');
  if (problems.length) return report;

  const exact = (ia, ib, what) => {
    if ((ia === undefined) !== (ib === undefined)) return problems.push(`${what}: there on one side only`);
    if (ia === undefined) return 0;
    const [la, lb] = [a.json.accessors[ia], b.json.accessors[ib]];
    if (la.type !== lb.type || la.componentType !== lb.componentType || !!la.normalized !== !!lb.normalized) return problems.push(`${what}: another type`);
    const [va, vb] = [valuesOf(a.json, a.bin, ia), valuesOf(b.json, b.bin, ib)];
    if (!bytesSame(va.array, vb.array)) problems.push(`${what}: not the same to the bit`);
    return 0;
  };
  (a.json.skins ?? []).forEach((skin, i) => exact(skin.inverseBindMatrices, b.json.skins[i].inverseBindMatrices, `skin ${i}`));
  (a.json.animations ?? []).forEach((clip, i) => clip.samplers.forEach((s, j) => {
    exact(s.input, b.json.animations[i].samplers[j].input, `clip ${clip.name ?? i} sampler ${j} times`);
    exact(s.output, b.json.animations[i].samplers[j].output, `clip ${clip.name ?? i} sampler ${j} keys`);
  }));
  (a.json.images ?? []).forEach((image, i) => {
    if (image.bufferView === undefined) return;
    const [va, vb] = [a.json.bufferViews[image.bufferView], b.json.bufferViews[b.json.images[i].bufferView]];
    const [pa, pb] = [a.bin.subarray(va.byteOffset ?? 0, (va.byteOffset ?? 0) + va.byteLength), b.bin.subarray(vb.byteOffset ?? 0, (vb.byteOffset ?? 0) + vb.byteLength)];
    if (!bytesSame(pa, pb)) problems.push(`picture ${image.name ?? i}: not the same to the bit`);
  });

  const DEG = 180 / Math.PI;
  (a.json.meshes ?? []).forEach((mesh, m) => mesh.primitives.forEach((pa, p) => {
    const pb = b.json.meshes[m].primitives[p];
    const what = `mesh ${mesh.name ?? m} primitive ${p}`;
    const names = Object.keys(pa.attributes).sort();
    const sides = [[a, pa], [b, pb]].map(([file, prim]) => {
      const attrs = names.map((name) => ({ name, like: file.json.accessors[prim.attributes[name]], ...valuesOf(file.json, file.bin, prim.attributes[name]) }));
      const count = attrs[0]?.count ?? 0;
      const indices = prim.indices !== undefined ? valuesOf(file.json, file.bin, prim.indices).array : Uint32Array.from({ length: count }, (_, i) => i);
      return { attrs, count, indices };
    });
    const [ra, rb] = sides;
    for (let n = 0; n < names.length; n += 1) {
      const [la, lb] = [ra.attrs[n].like, rb.attrs[n].like];
      if (la.type !== lb.type || la.componentType !== lb.componentType || !!la.normalized !== !!lb.normalized) return problems.push(`${what}: ${names[n]} is of another type`);
    }
    if (ra.indices.length !== rb.indices.length) return problems.push(`${what}: ${ra.indices.length / 3} triangles became ${rb.indices.length / 3}`);
    const mode = pa.mode ?? 4;
    const corners = mode === 4 ? 3 : mode === 1 ? 2 : 1;      // triangles, lines, points; strips and fans are matched in their own order
    const ordered = ![0, 1, 4].includes(mode);
    report.triangles += mode === 4 ? ra.indices.length / 3 : 0;
    report.vertices[0] += ra.count;
    report.vertices[1] += rb.count;
    const posAt = names.indexOf('POSITION');
    if (posAt < 0) return problems.push(`${what}: no positions`);
    // What each attribute may differ by, and where the largest difference is noted.
    const rules = ra.attrs.map(({ name, like }) => {
      const grid = gridOf(name, like, names.includes('JOINTS_0'));
      if (grid === null) return null;
      return { half: 2 ** grid / 2, note: name === 'POSITION' ? 'position' : name === 'NORMAL' ? 'normal' : name === 'TANGENT' ? null : 'uv' };
    });
    if (names.includes('COLOR_0')) report.colours += rb.count;
    // Whether packed vertex j is raw vertex i, within the rounding; the differences are noted by the caller.
    const worst = { position: 0, normal: 0, uv: 0 };
    const cornerSame = (i, j, note) => {
      for (let n = 0; n < names.length; n += 1) {
        const [va, vb] = [ra.attrs[n], rb.attrs[n]];
        const w = va.width;
        const rule = rules[n];
        if (!rule) {
          for (let c = 0; c < w; c += 1) if (va.array[i * w + c] !== vb.array[j * w + c] && !(Number.isNaN(va.array[i * w + c]) && Number.isNaN(vb.array[j * w + c]))) return false;
          continue;
        }
        let far = 0;
        for (let c = 0; c < w; c += 1) {
          const [x, y] = [va.array[i * w + c], vb.array[j * w + c]];
          const d = Math.abs(x - y);
          // Half a step, and half of the float's own last place at this size.
          if (d > rule.half * SLACK + Math.abs(x) * 2 ** -23) return false;
          far = Math.max(far, d);
        }
        if (note && rule.note === 'normal') {
          let dot = 0, la2 = 0, lb2 = 0;
          for (let c = 0; c < 3; c += 1) {
            dot += va.array[i * w + c] * vb.array[j * w + c];
            la2 += va.array[i * w + c] ** 2;
            lb2 += vb.array[j * w + c] ** 2;
          }
          if (la2 > 0 && lb2 > 0) worst.normal = Math.max(worst.normal, Math.acos(Math.min(1, dot / Math.sqrt(la2 * lb2))) * DEG);
        } else if (note && rule.note) worst[rule.note] = Math.max(worst[rule.note], far);
      }
      return true;
    };
    if (ordered) {
      for (let k = 0; k < ra.indices.length; k += 1) if (!cornerSame(ra.indices[k], rb.indices[k], true)) return problems.push(`${what}: element ${k} differs`);
    } else {
      // Raw triangles by the cell their middle falls in; a packed triangle's middle is within half
      // a step of its raw one's, so it is looked for in its own cell and the ones round it.
      const pos = [ra.attrs[posAt], rb.attrs[posAt]];
      const cell = 2 ** (GRID.position ?? -13) * 8;
      const mid = (side, k, out) => {
        out[0] = out[1] = out[2] = 0;
        for (let c = 0; c < corners; c += 1) {
          const v = sides[side].indices[k * corners + c];
          for (let x = 0; x < 3; x += 1) out[x] += pos[side].array[v * 3 + x];
        }
        for (let x = 0; x < 3; x += 1) out[x] /= corners;
        return out;
      };
      const keyOf = (x, y, z) => `${x},${y},${z}`;
      const cells = new Map();
      const at = [0, 0, 0];
      const total = ra.indices.length / corners;
      for (let k = 0; k < total; k += 1) {
        mid(0, k, at);
        const key = keyOf(Math.floor(at[0] / cell), Math.floor(at[1] / cell), Math.floor(at[2] / cell));
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(k);
      }
      const taken = new Uint8Array(total);
      for (let k = 0; k < total; k += 1) {
        mid(1, k, at);
        const [cx, cy, cz] = [Math.floor(at[0] / cell), Math.floor(at[1] / cell), Math.floor(at[2] / cell)];
        let found = -1;
        let turn = 0;
        search: for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
          for (const r of cells.get(keyOf(cx + dx, cy + dy, cz + dz)) ?? []) {
            if (taken[r]) continue;
            for (let t = 0; t < corners; t += 1) {
              let all = true;
              for (let c = 0; c < corners && all; c += 1) all = cornerSame(ra.indices[r * corners + ((c + t) % corners)], rb.indices[k * corners + c], false);
              if (all) {
                found = r;
                turn = t;
                break search;
              }
            }
          }
        }
        if (found < 0) return problems.push(`${what}: its packed triangle ${k} is no triangle of the raw mesh`);
        taken[found] = 1;
        for (let c = 0; c < corners; c += 1) cornerSame(ra.indices[found * corners + ((c + turn) % corners)], rb.indices[k * corners + c], true);
      }
    }
    for (const key of ['position', 'normal', 'uv']) report[key] = Math.max(report[key], worst[key]);
    return 0;
  }));
  report.ok = problems.length === 0;
  return report;
}

// One line of proof, as the checks print it.
function line(file, report, sizes) {
  const size = sizes ? `${sizes[0]} -> ${sizes[1]} bytes (${Math.round((sizes[1] / sizes[0]) * 100)}%), ` : '';
  if (!report.ok) return `FAIL ${file}: ${report.problems.slice(0, 3).join('; ')}`;
  return `PASS ${file}: ${size}${report.nodes} nodes and ${report.materials} materials the same, ${report.triangles} triangles each found again, vertices ${report.vertices[0]} -> ${report.vertices[1]}, ` +
    `largest difference ${(report.position * 1000).toFixed(3)} mm in place, ${report.normal.toFixed(3)} degrees in a normal, ${report.uv.toFixed(6)} in a texture coordinate; colours, weights, clips and pictures to the bit`;
}

async function main(argv) {
  const json = argv.includes('--json');
  const args = argv.filter((word) => word !== '--json');
  const places = args.indexOf('--places');
  if (places >= 0) {
    const bits = Number(args[places + 1]);
    if (!Number.isInteger(bits) || bits < 4 || bits > 20) throw new Error('--places N: N from 4 to 20, for a grid of 1/2^N m');
    GRID.position = -bits;
    args.splice(places, 2);
  }
  const rows = [];
  const say = (file, report, sizes) => {
    rows.push({ file, ...report, bytes: sizes });
    if (!json) console.log(line(file, report, sizes));
  };
  let failed = false;
  if (args[0] === '--check') {
    if (args.length !== 3) throw new Error('--check RAW PACKED');
    const [raw, packed] = [readFileSync(args[1]), readFileSync(args[2])];
    const report = await compare(new Uint8Array(raw), new Uint8Array(packed));
    if (!isPacked(new Uint8Array(packed))) report.problems.push('the second file is not packed'), (report.ok = false);
    say(args[2], report, [raw.length, packed.length]);
    failed = !report.ok;
  } else if (args[0] === '--check-all') {
    const rev = args[1] ?? 'HEAD';
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
    const git = (...words) => execFileSync('git', ['-C', root, ...words], { maxBuffer: 1 << 28 });
    const files = git('ls-files', '--cached', '--others', '--exclude-standard', '--', 'world').toString().split('\n').filter((file) => file.endsWith('.glb')).sort();
    let [before, after] = [0, 0];
    for (const file of files) {
      const packed = new Uint8Array(readFileSync(path.join(root, file)));
      let raw = null;
      try {
        raw = new Uint8Array(git('show', `${rev}:${file}`));
      } catch {
        say(file, { ok: false, problems: [`no ${file} in ${rev} to check against`] });
        failed = true;
        continue;
      }
      const report = await compare(raw, packed);
      if (!isPacked(packed)) report.problems.push('not packed'), (report.ok = false);
      say(file, report, [raw.length, packed.length]);
      before += raw.length;
      after += packed.length;
      failed ||= !report.ok;
    }
    if (!json) console.log(`${failed ? 'FAIL' : 'PASS'}: ${files.length} files, ${before} -> ${after} bytes (${Math.round((after / before) * 100)}%) against ${rev}`);
  } else {
    if (!args.length) throw new Error('name the .glb files to pack, or --check RAW PACKED, or --check-all [REV]');
    for (const file of args) {
      const raw = new Uint8Array(readFileSync(file));
      if (isPacked(raw)) {
        if (!json) console.log(`PACKED already: ${file}`);
        continue;
      }
      const packed = await pack(raw);
      const report = await compare(raw, packed);
      say(file, report, [raw.length, packed.length]);
      if (!report.ok) {
        failed = true;                              // the raw file is left as it is: the page reads it too
        continue;
      }
      writeFileSync(file + '.packing', packed);
      renameSync(file + '.packing', file);
    }
  }
  if (json) console.log(JSON.stringify(rows, null, 1));
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error('FAILED:', error.message);
    process.exitCode = 1;
  });
}
