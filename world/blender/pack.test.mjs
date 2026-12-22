// node --test world/blender/pack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pack, compare, isPacked, chunks, GRID } from './pack.mjs';
import { unpack, parse } from '../ships/glb.js';

const WORLD = fileURLToPath(new URL('../', import.meta.url));

// A small plain .glb as Blender writes one: `meshes` is [{ name, at, parts: [{ material, positions,
// normals, colours, indices, joints }] }], every part's accessors in views of their own.
function glbOf(meshes, materials, { skin = false } = {}) {
  const json = { asset: { version: '2.0', generator: 'pack.test.mjs' }, scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: [], meshes: [], materials: materials.map((name) => ({ name, doubleSided: true })), accessors: [], bufferViews: [], buffers: [] };
  const parts = [];
  let at = 0;
  const add = (array, type, componentType, extra = {}) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: bytes.length });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: array.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], type, ...extra });
    parts.push(bytes);
    at += bytes.length;
    const pad = (4 - (at % 4)) % 4;
    if (pad) parts.push(new Uint8Array(pad));
    at += pad;
    return json.accessors.length - 1;
  };
  meshes.forEach((mesh, m) => {
    json.nodes.push({ name: mesh.name, mesh: m, translation: mesh.at });
    json.meshes.push({ name: mesh.name + '-mesh', primitives: mesh.parts.map((part) => {
      const attributes = { POSITION: add(new Float32Array(part.positions), 'VEC3', 5126), NORMAL: add(new Float32Array(part.normals), 'VEC3', 5126), COLOR_0: add(new Uint8Array(part.colours), 'VEC4', 5121, { normalized: true }) };
      if (part.joints) {
        attributes.JOINTS_0 = add(new Uint8Array(part.joints), 'VEC4', 5121);
        attributes.WEIGHTS_0 = add(new Float32Array(part.joints.map((_, i) => (i % 4 === 0 ? 1 : 0))), 'VEC4', 5126);
      }
      return { attributes, indices: add(new Uint16Array(part.indices), 'SCALAR', 5123), material: materials.indexOf(part.material) };
    }) });
  });
  if (skin) {
    json.nodes.push({ name: 'bone' });
    json.skins = [{ joints: [json.nodes.length - 1] }];
    json.nodes[0].skin = 0;
  }
  const bin = new Uint8Array(at);
  let o = 0;
  for (const part of parts) {
    bin.set(part, o);
    o += part.length;
  }
  json.buffers.push({ byteLength: bin.length });
  const raw = new TextEncoder().encode(JSON.stringify(json));
  const text = new Uint8Array(Math.ceil(raw.length / 4) * 4).fill(0x20);
  text.set(raw);
  const glb = new Uint8Array(28 + text.length + bin.length);
  const view = new DataView(glb.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, glb.length, true);
  view.setUint32(12, text.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  glb.set(text, 20);
  view.setUint32(20 + text.length, bin.length, true);
  view.setUint32(24 + text.length, 0x004e4942, true);
  glb.set(bin, 28 + text.length);
  return glb;
}

// A bumpy sheet of n by n squares: places that fall on no grid, every corner's own colour.
function sheet(n, material, lift = 0) {
  const positions = [];
  const normals = [];
  const colours = [];
  const indices = [];
  for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) {
    positions.push(i * 0.137 + lift, Math.sin(i * 0.9 + j * 1.3) * 0.211, j * 0.173);
    const tilt = Math.cos(i * 0.9 + j * 1.3) * 0.2;
    const length = Math.hypot(tilt, 1, tilt);
    normals.push(tilt / length, 1 / length, tilt / length);
    colours.push((i * 37 + j * 11) % 256, (i * 5 + j * 59) % 256, (i * 91 + j * 3) % 256, 255);
  }
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const a = j * (n + 1) + i;
    indices.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
  }
  return { material, positions, normals, colours, indices };
}
const model = () => [
  { name: 'body', at: [0, 1.25, 0], parts: [sheet(9, 'hull'), sheet(4, 'trim', 3)] },
  { name: 'ramp', at: [0.5, 0.125, -2.75], parts: [sheet(5, 'trim')] },
];

test('a packed model keeps every node on its pivot, every material name and every vertex colour, and is proven', async () => {
  const raw = glbOf(model(), ['hull', 'trim']);
  const packed = await pack(raw);
  assert.equal(isPacked(raw), false);
  assert.equal(isPacked(packed), true);
  assert.ok(packed.length < raw.length, `${packed.length} bytes is no smaller than ${raw.length}`);
  const report = await compare(raw, packed);
  assert.deepEqual(report.problems, []);
  assert.equal(report.ok, true);
  assert.equal(report.triangles, 2 * (81 + 16 + 25));
  assert.equal(report.position, 0, 'a place moved by ' + report.position);
  assert.ok(report.normal < 0.05, 'a normal turned by ' + report.normal + ' degrees');
  // As the page reads it: unpacked, then parsed into the same named nodes and materials.
  const read = (bytes) => parse(bytes, (material) => ({ name: material.name }));
  const [before, after] = [read(raw), read(await unpack(packed))];
  assert.deepEqual(after.map((node) => [node.name, node.position.toArray()]), before.map((node) => [node.name, node.position.toArray()]));
  const paints = (nodes) => nodes.map((node) => (node.isMesh ? [node] : node.children).map((mesh) => mesh.material.name));
  assert.deepEqual(paints(after), paints(before));
  const coloursOf = (nodes) => nodes.flatMap((node) => (node.isMesh ? [node] : node.children).map((mesh) => {
    const colour = mesh.geometry.attributes.color;
    return Array.from({ length: colour.count }, (_, i) => [...colour.array.slice(i * 4, i * 4 + 4)].join()).sort().join(' ');
  }));
  assert.deepEqual(coloursOf(after), coloursOf(before));
  // The same document, but for where the numbers are kept.
  const [a, b] = [chunks(raw).json, chunks(packed).json];
  assert.deepEqual(b.nodes, a.nodes);
  assert.deepEqual(b.materials, a.materials);
  assert.deepEqual(b.meshes.map((mesh) => mesh.name), a.meshes.map((mesh) => mesh.name));
  assert.equal(await pack(packed), packed, 'a packed file is given back as it is');
});

test('a vertex no triangle uses is dropped, and nothing else', async () => {
  const meshes = model();
  meshes[1].parts[0].positions.push(9, 9, 9);
  meshes[1].parts[0].normals.push(0, 1, 0);
  meshes[1].parts[0].colours.push(1, 2, 3, 255);
  const raw = glbOf(meshes, ['hull', 'trim']);
  const report = await compare(raw, await pack(raw));
  assert.equal(report.ok, true, report.problems.join('; '));
  assert.deepEqual(report.vertices, [100 + 25 + 37, 100 + 25 + 36]);
});

test('the proof fails a file that is not the raw one: a moved corner, a changed colour, a lost triangle, a renamed node, a moved pivot', async () => {
  const raw = glbOf(model(), ['hull', 'trim']);
  const fails = async (change, told) => {
    const meshes = model();
    const materials = ['hull', 'trim'];
    change(meshes, materials);
    const report = await compare(raw, await pack(glbOf(meshes, materials)));
    assert.equal(report.ok, false, told + ' passed');
    assert.ok(report.problems.length > 0);
  };
  await fails((meshes) => { meshes[0].parts[0].positions[4] += 0.00001; }, 'a corner moved a hundredth of a millimetre');
  await fails((meshes) => { meshes[0].parts[1].colours[8] ^= 1; }, 'a colour off by one');
  await fails((meshes) => { meshes[1].parts[0].indices.splice(0, 3); }, 'a triangle gone');
  await fails((meshes) => { meshes[0].parts[0].indices.splice(0, 3, meshes[0].parts[0].indices[0], meshes[0].parts[0].indices[2], meshes[0].parts[0].indices[1]); }, 'a triangle turned over');
  await fails((meshes) => { meshes[1].name = 'door'; }, 'a renamed node');
  await fails((meshes) => { meshes[1].at[1] += 0.001; }, 'a moved pivot');
  await fails((meshes, materials) => { materials[1] = 'paint'; }, 'a renamed material');
  await fails((meshes) => { meshes[0].parts[0].normals.splice(0, 3, 1, 0, 0); }, 'a normal turned');
});

test('a skinned figure is kept to the bit and in its own order', async () => {
  const part = sheet(6, 'skin');
  part.joints = part.colours.map(() => 0);
  const raw = glbOf([{ name: 'figure', at: [0, 0, 0], parts: [part] }], ['skin'], { skin: true });
  const packed = await pack(raw);
  const report = await compare(raw, packed);
  assert.equal(report.ok, true, report.problems.join('; '));
  assert.equal(report.position, 0);
  assert.equal(report.normal, 0);
  const read = async (bytes) => parse(await unpack(bytes), () => null)[0].geometry;
  const [before, after] = [await read(raw), await read(packed)];
  assert.deepEqual([...after.attributes.position.array], [...before.attributes.position.array]);
  assert.deepEqual([...after.index.array], [...before.index.array]);
});

test('every model under world/ is packed and unpacks as the page reads it', async () => {
  const files = readdirSync(WORLD, { recursive: true }).filter((file) => file.endsWith('.glb')).sort();
  assert.ok(files.length >= 56, 'only ' + files.length + ' models found');
  for (const file of files) {
    const bytes = new Uint8Array(readFileSync(path.join(WORLD, file)));
    assert.equal(isPacked(bytes), true, `world/${file} is not packed: run node world/blender/pack.mjs world/${file}`);
    const plain = chunks(await unpack(bytes)).json;
    assert.ok(!plain.extensionsUsed?.includes('EXT_meshopt_compression'), file);
    assert.ok(plain.meshes.length > 0, file);
  }
});

test('places are rounded only when asked, and then to the grid asked for', async () => {
  const raw = glbOf(model(), ['hull', 'trim']);
  const exact = await pack(raw);
  GRID.position = -13;
  try {
    const rounded = await pack(raw);
    const report = await compare(raw, rounded);
    assert.equal(report.ok, true, report.problems.join('; '));
    assert.ok(report.position > 0 && report.position <= 2 ** -13 / 2, 'a place moved by ' + report.position);
    assert.ok(rounded.length < exact.length, 'rounding places made the file no smaller');
  } finally {
    GRID.position = null;
  }
  // Against the grid as it stands, kept to the bit, the rounded file is not the raw one.
  GRID.position = -13;
  const rounded = await pack(raw);
  GRID.position = null;
  assert.equal((await compare(raw, rounded)).ok, false);
});
