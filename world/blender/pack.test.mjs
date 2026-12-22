// Every model the page loads is compressed as pack.py leaves it and opens whole; and survives.mjs,
// which holds a packed model to the one it was made from, sees what it is there to see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { parse, opened, unpack } from '../ships/glb.js';
import { compare } from './survives.mjs';

const WORLD = new URL('../', import.meta.url);
const MODELS = readdirSync(WORLD, { recursive: true }).filter((name) => name.endsWith('.glb')).sort();
const bytesOf = (name) => new Uint8Array(readFileSync(new URL(name, WORLD)));
const documentOf = (bytes) => JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true))));

test('every model is compressed, and opens with every corner in place', () => {
  assert.ok(MODELS.length >= 56, 'only ' + MODELS.length + ' models found');
  for (const name of MODELS) {
    const bytes = bytesOf(name);
    assert.equal(new DataView(bytes.buffer, bytes.byteOffset).getUint32(8, true), bytes.length, name + ' is cut short');
    assert.ok(documentOf(bytes).extensionsRequired?.includes('EXT_meshopt_compression'), name + ' is not compressed: python3 world/blender/pack.py world/' + name);
    const root = new THREE.Group().add(...parse(bytes, (m) => ({ name: m.name })));
    let triangles = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const { index, attributes } = o.geometry;
      const count = attributes.position.count;
      triangles += index.count / 3;
      assert.ok(index.array.every((i) => i < count), name + ' ' + o.name + ' has a corner that is not there');
      for (const [key, a] of Object.entries(attributes)) {
        assert.equal(a.count, count, name + ' ' + o.name + ' ' + key);
        assert.ok(a.array.every(Number.isFinite), name + ' ' + o.name + ' ' + key + ' is not a number');
      }
    });
    assert.ok(triangles > 0, name + ' draws nothing');
  }
});

test('a ship that names what packing must not round has it whole', () => {
  let named = 0;
  for (const name of MODELS.filter((each) => /^ships\/\w+\/hull\.glb$/.test(each))) {
    const script = new URL(name.replace('hull.glb', 'blender/measures.py'), WORLD);
    const exact = existsSync(script) ? readFileSync(script, 'utf8').match(/^EXACT = \((.*?)\)/m)?.[1].match(/\w+/g) ?? [] : [];
    const json = documentOf(bytesOf(name));
    for (const key of exact) {
      named += 1;
      for (const p of json.meshes.flatMap((m) => m.primitives)) {
        const told = json.bufferViews[json.accessors[p.attributes[key]].bufferView].extensions.EXT_meshopt_compression;
        assert.equal(told.filter ?? 'NONE', 'NONE', name + ' has ' + key + ' rounded: pack it with --exact=' + exact);
      }
    }
  }
  assert.ok(named >= 6, 'only ' + named + ' named');
});

// A model written again as a plain .glb with one thing changed.
async function changed(bytes, change) {
  const plain = await unpack(bytes);
  const { json, bin } = opened(plain);
  change(json, bin.slice(), (body) => bin.set(body));
  const text = new TextEncoder().encode(JSON.stringify(json));
  const wide = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(28 + wide + bin.length).fill(0x20);
  const view = new DataView(out.buffer);
  [0x46546c67, 2, out.length, wide, 0x4e4f534a].forEach((v, i) => view.setUint32(i * 4, v, true));
  out.set(text, 20);
  view.setUint32(20 + wide, bin.length, true);
  view.setUint32(24 + wide, 0x004e4942, true);
  out.set(bin, 28 + wide);
  return out;
}

test('survives.mjs tells a model that is not the same', async () => {
  const bytes = bytesOf('ships/tardis/blender/box/box.glb');
  const faults = async (change) => compare(bytes, await changed(bytes, change)).problems.join('; ');
  assert.equal(await faults(() => {}), '');
  const [node] = documentOf(bytes).nodes.filter((n) => n.mesh !== undefined);
  assert.match(await faults((json) => { json.nodes.find((n) => n.name === node.name).name = 'other'; }), /is gone/);
  assert.match(await faults((json) => { json.nodes.find((n) => n.name === node.name).translation = [0, 0.01, 0]; }), /off its pivot/);
  assert.match(await faults((json) => { json.accessors[json.meshes[0].primitives[0].indices].count -= 3; }), /is gone/);
  assert.match(await faults((json) => { json.meshes[0].primitives.push(json.meshes[0].primitives[0]); }), /are new/);
  assert.match(await faults((json, body, put) => {
    const a = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
    const at = (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    const view = new DataView(body.buffer);
    for (let i = 0; i < a.count; i += 1) view.setFloat32(at + i * 12, view.getFloat32(at + i * 12, true) + 0.004, true);
    put(body);
  }), /is gone/);
});

test('survives.mjs tells a figure whose bones, weights or clips are not the same', async () => {
  const bytes = bytesOf('people/standin.glb');
  const faults = async (change) => compare(bytes, await changed(bytes, change)).problems.join('; ');
  const scaled = (pick, kind, by) => (json, body, put) => {
    const a = json.accessors[pick(json)];
    const at = (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    const view = new DataView(body.buffer);
    if (kind === 'float') view.setFloat32(at, view.getFloat32(at, true) + by, true);
    else for (let k = 0; k < 4; k += 1) view.setUint8(at + k, (view.getUint8(at + k) + by) % 16);
    put(body);
  };
  assert.equal(await faults(() => {}), '');
  assert.match(await faults(scaled((json) => json.animations[0].samplers[0].output, 'float', 0.01)), /clip /);
  assert.match(await faults(scaled((json) => json.skins[0].inverseBindMatrices, 'float', 0.01)), /the bones of skin/);
  assert.match(await faults(scaled((json) => json.meshes[0].primitives[0].attributes.JOINTS_0, 'byte', 3)), /held by its bones/);
});
