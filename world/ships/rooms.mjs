// Joins the fixed parts of a ship's rooms ahead of time (fixed.js) and stores them beside the ship:
//
//   node world/ships/rooms.mjs ID            writes world/ships/ID/rooms.glb
//   node world/ships/rooms.mjs ID --check    compares what is stored with what the code makes now
//
// Run it after any change to a ship's rooms. The rooms are built under node as the page builds
// them; pictures are drawn on nothing, since none is stored. The file is packed by
// world/blender/pack.py (blender/README.md, "Packed"), with no number rounded and the triangles in
// order: where two surfaces of a room lie in one plane, either would change which of them shows.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { THREE } from '../../storyboard/rig.js';
import { kit } from '../../storyboard/shipkit.js';
import { record } from './fixed.js';

const NEAR = 1e-6;                                  // metres a stored corner may lie from the built one

// A pen that draws on nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});

export const storeOf = (id) => new URL('./' + id + '/rooms.glb', import.meta.url);

// A ship's rooms built once: { scene, spec }.
export function buildRooms(spec) {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
  const scene = new THREE.Scene();
  spec.interior.build(scene, kit(spec.accent, spec.paint));
  return scene;
}

// The joins of a ship's rooms, those no longer in the finished rooms (joined again into others) emptied.
export function joinsOf(spec) {
  let scene = null;
  const joins = record(() => { scene = buildRooms(spec); });
  const present = new Set();
  scene.traverse((o) => o.isMesh && present.add(o.geometry));
  return joins.map(({ like, geometries }) => ({ like, geometries: geometries.map((geometry) => (present.has(geometry) ? geometry : null)) }));
}

// A plain .glb of them: a node for each join, a child for each finish.
function glbOf(joins) {
  const json = { asset: { version: '2.0', generator: 'world/ships/rooms.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = [];
  let length = 0;
  const put = (array, type, width, more = {}) => {
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: array.byteLength, target: type === 'SCALAR' ? 34963 : 34962 });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: type === 'SCALAR' ? 5125 : 5126, count: array.length / width, type, ...more });
    chunks.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    length += array.byteLength;
    return json.accessors.length - 1;
  };
  const meshOf = (geometry) => {
    const { position, normal, uv } = geometry.attributes;
    const box = new THREE.Box3().setFromBufferAttribute(position);
    // Corners that are the same to the last digit are one, numbered as they first come.
    const [first, index, known] = [[], new Uint32Array(position.count), new Map()];
    for (let i = 0; i < position.count; i += 1) {
      const key = [position, normal, uv].flatMap((a) => (a ? [...a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)] : [])).join();
      if (!known.has(key)) known.set(key, first.push(i) - 1);
      index[i] = known.get(key);
    }
    const kept = ({ array, itemSize }) => Float32Array.from({ length: first.length * itemSize }, (_, k) => array[first[Math.floor(k / itemSize)] * itemSize + (k % itemSize)]);
    const attributes = { POSITION: put(kept(position), 'VEC3', 3, { min: box.min.toArray(), max: box.max.toArray() }), NORMAL: put(kept(normal), 'VEC3', 3) };
    if (uv) attributes.TEXCOORD_0 = put(kept(uv).map((v, i) => (i % 2 ? 1 - v : v)), 'VEC2', 2);   // glTF counts v from the top
    const indices = put(index, 'SCALAR', 1);
    json.meshes.push({ primitives: [{ attributes, indices }] });
    return json.meshes.length - 1;
  };
  for (const { like, geometries } of joins) {
    const children = [];
    geometries.forEach((geometry, i) => {
      if (!geometry) return;
      json.nodes.push({ name: String(i), mesh: meshOf(geometry) });
      children.push(json.nodes.length - 1);
    });
    json.nodes.push({ name: [like.finishes, like.pieces, like.mark].join(' '), ...(children.length ? { children } : {}) });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  json.buffers.push({ byteLength: length });
  const words = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([words, Buffer.alloc((4 - (words.length % 4)) % 4, ' ')]);
  const out = Buffer.alloc(28);
  [0x46546c67, 2, 28 + head.length + length, head.length, 0x4e4f534a].forEach((v, i) => out.writeUInt32LE(v, i * 4));
  out.writeUInt32LE(length, 20);
  out.writeUInt32LE(0x004e4942, 24);
  return Buffer.concat([out.subarray(0, 20), head, out.subarray(20), ...chunks]);
}

///////////////
// The check
///////////////

// A geometry's triangles as corners, by the cell their middle lies in.
function trianglesOf({ attributes: { position, normal, uv }, index }) {
  const corner = (i) => [position.getX(i), position.getY(i), position.getZ(i), ...(normal ? [normal.getX(i), normal.getY(i), normal.getZ(i)] : [0, 1, 0]), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0];
  const list = [];
  for (let i = 0; i < (index ? index.count : position.count); i += 3) list.push([0, 1, 2].map((k) => corner(index ? index.getX(i + k) : i + k)));
  return list;
}
const cellOf = (t) => [0, 1, 2].map((a) => Math.floor((t[0][a] + t[1][a] + t[2][a]) / 3 / 0.02));
const alike = (a, b) => [0, 1, 2].some((turn) => a.every((p, i) => {
  const q = b[(i + turn) % 3];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < NEAR && p[3] * q[3] + p[4] * q[4] + p[5] * q[5] > 0.999 && Math.abs(p[6] - q[6]) + Math.abs(p[7] - q[7]) < 0.002;
}));
// How many of a geometry's triangles have no like in another. One with no width does not count: packing drops it.
export function unlike(built, stored) {
  const cells = new Map();
  for (const t of trianglesOf(stored)) {
    const key = cellOf(t).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  const [u, v] = [new THREE.Vector3(), new THREE.Vector3()];
  let lost = 0;
  for (const t of trianglesOf(built)) {
    u.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]);
    v.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]);
    if (u.cross(v).length() < 1e-7) continue;
    const [x, y, z] = cellOf(t);
    let found = false;
    for (let k = 0; k < 27 && !found; k += 1) found = !!cells.get([x + (k % 3) - 1, y + (Math.floor(k / 3) % 3) - 1, z + Math.floor(k / 9) - 1].join())?.some((other) => alike(t, other));
    if (!found) lost += 1;
  }
  return lost;
}

// The rooms as stored against the rooms as made in code: { objects, triangles, missed, wrong }, wrong a line for each thing that is not the same.
export async function checkRooms(spec) {
  const { kept } = spec.interior;
  const built = [];
  record(() => buildRooms(spec).traverse((o) => built.push(o)));
  await kept.read();
  const stored = [];
  buildRooms(spec).traverse((o) => stored.push(o));
  const wrong = built.length === stored.length ? [] : [built.length + ' objects built, ' + stored.length + ' stored'];
  let triangles = 0;
  const looks = (o) => [o.type, o.name, o.visible, o.castShadow, o.receiveShadow, ...[o.material ?? []].flat().map((m) => m.type + (m.color?.getHexString() ?? '')), ...o.matrix.elements.map((v) => v.toFixed(5))].join();
  built.forEach((o, i) => {
    const other = stored[i];
    if (!other) return;
    if (looks(o) !== looks(other)) wrong.push('object ' + i + ' ' + (o.name || o.type) + ' is not the same');
    if (!o.isMesh || !other.isMesh) return;
    triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
    const lost = unlike(o.geometry, other.geometry);
    if (lost) wrong.push(lost + ' triangles of mesh ' + i + ' are not the same');
  });
  return { objects: built.length, triangles, joins: kept.last.stored, missed: kept.last.missed, wrong };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, how] = process.argv.slice(2);
  const { default: spec } = await import('./' + id + '.js');
  if (!spec.interior?.kept) throw new Error(id + ' keeps no rooms (keptRooms in fixed.js)');
  const file = fileURLToPath(storeOf(id));
  if (how !== '--check') {
    const joins = joinsOf(spec);
    writeFileSync(file, glbOf(joins));
    console.log(joins.length + ' joins of ' + joins.reduce((sum, { like }) => sum + like.pieces, 0) + ' pieces written to world/ships/' + id + '/rooms.glb');
    console.log(execFileSync('python3', [fileURLToPath(new URL('../blender/pack.py', import.meta.url)), '--exact=POSITION,NORMAL,TEXCOORD_0,ORDER', file], { encoding: 'utf8' }).trim());
  }
  if (!existsSync(file)) throw new Error('nothing is stored for ' + id);
  const { objects, triangles, joins, missed, wrong } = await checkRooms(spec);
  const fails = wrong.length || missed || !joins;
  console.log((fails ? 'FAIL ' : 'PASS ') + id + ': ' + objects + ' objects, ' + triangles + ' triangles, ' + joins + ' joins read, ' + missed + ' made in code all the same' + wrong.slice(0, 6).map((line) => '\n  ' + line).join(''));
  if (fails) process.exitCode = 1;
}
