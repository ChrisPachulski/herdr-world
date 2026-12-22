// Checks on the crew's two Blender models and on how the page stands them.
//
//   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { THREE } from '../../storyboard/rig.js';
import { parse, unpack } from '../ships/glb.js';
import { astromech, protocol, stance, LEAN, ready } from './model.js';

await ready;                                        // the models are read after this file loads, not before

const box = (object) => new THREE.Box3().setFromObject(object, true);
// The file as the page reads it: unpacked first (it is packed, world/blender/pack.mjs).
const meshes = async (kind) => {
  const found = [];
  for (const node of parse(await unpack(new Uint8Array(readFileSync(new URL('./' + kind + '.glb', import.meta.url)))), (m) => ({ name: m.name }))) node.traverse((child) => child.isMesh && found.push(child));
  return found;
};

// Twelve of them are drawn at once, and every surface is multiplied by its baked shade: a model
// written without it would be drawn unshaded, and one that has grown would slow the hall.
for (const [kind, most] of [['astromech', 40000], ['protocol', 49000]]) {
  test('the ' + kind + ' model carries its baked shade on every surface and stays within its triangles', async () => {
    const all = await meshes(kind);
    assert.ok(all.length > 0);
    for (const mesh of all) assert.ok(mesh.geometry.attributes.color, mesh.name + ' (' + mesh.material.name + ') has no baked shade');
    const triangles = all.reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0);
    assert.ok(triangles <= most, kind + ' has ' + triangles + ' triangles, over ' + most);
  });
}

test('an astromech stands 1.09 m tall on two feet, its centre leg drawn up out of sight', () => {
  const droid = astromech('#DDE1E6', '#1F3E9E');
  droid.frame.position.y = -stance(droid, 0);
  droid.root.updateMatrixWorld(true);
  assert.equal(droid.centre.leg.visible, false);
  for (const { foot } of droid.legs) assert.ok(Math.abs(box(foot).min.y) < 0.003, 'an outer foot is off the floor by ' + box(foot).min.y);
  const top = box(droid.head).max.y;
  assert.ok(top > 1.08 && top < 1.14, 'the dome tops out at ' + top);
});

test('rolling, an astromech leans back with all three feet flat on the floor and the centre one leading', () => {
  const droid = astromech('#DDE1E6', '#1F3E9E');
  const upright = box(droid.head).getCenter(new THREE.Vector3());
  droid.frame.position.y = -stance(droid, 1);
  droid.root.updateMatrixWorld(true);
  assert.equal(droid.centre.leg.visible, true);
  const feet = [...droid.legs.map(({ foot }) => box(foot)), box(droid.centre.foot)];
  for (const foot of feet) assert.ok(Math.abs(foot.min.y) < 0.004, 'a foot is off the floor by ' + foot.min.y);
  const middle = feet.map((foot) => foot.getCenter(new THREE.Vector3()).z);
  assert.ok(middle[2] > middle[0] + 0.2 && middle[2] > middle[1] + 0.2, 'the centre foot does not lead: ' + middle);
  const leaning = box(droid.head).getCenter(new THREE.Vector3());
  assert.ok(leaning.z < upright.z - 0.05, 'the dome has not gone back');
  assert.ok(Math.abs(droid.body.rotation.x + LEAN) < 1e-9);
});

test('a protocol droid stands 1.75 m tall on the floor, with the joints the crew poses', () => {
  const droid = protocol('#E9B04A', '#C6CACF');
  droid.root.updateMatrixWorld(true);
  const whole = box(droid.frame);
  assert.ok(Math.abs(whole.min.y) < 0.003, 'its soles are off the floor by ' + whole.min.y);
  assert.ok(whole.max.y > 1.74 && whole.max.y < 1.78, 'it stands ' + whole.max.y);
  assert.equal(droid.legs.length, 2);
  assert.equal(droid.arms.length, 2);
  for (const { hip, knee } of droid.legs) assert.ok(knee.parent === hip && hip.position.y > 0.8 && knee.position.y < -0.3);
  for (const { shoulder, elbow } of droid.arms) assert.ok(elbow.parent === shoulder && shoulder.parent === droid.torso);
  assert.ok(droid.head.parent === droid.torso);
  assert.ok(droid.hand < -0.3, 'the hand hangs ' + droid.hand + ' under the elbow');
  // Its right side comes first, at -x.
  assert.ok(droid.legs[0].hip.position.x < 0 && droid.arms[0].shoulder.position.x < 0);
});

// The deck is drawn without waiting for the two droid models: importing this file starts their
// reads and waits for neither, and the crew and the tow's marshal are made once ready resolves.
// A copy of a module imported with ?held (?held=<tag>) reads the droid models through
// globalThis.heldReads(url, search) and not from disk, so a test can hold a read back or make it
// fail; the copy's own droids/model.js is a ?held copy too. Nothing in the product changes.
registerHooks({
  resolve(specifier, context, next) {
    const found = next(specifier, context);
    const search = context.parentURL ? new URL(context.parentURL).search : '';
    if (!search.startsWith('?held')) return found;
    if (found.url.endsWith('/world/droids/model.js')) return { ...found, url: found.url + search };
    if (found.url.endsWith('/world/blender/models.js')) {
      const source = "export * from '" + found.url + "'; export const bytesOf = (url) => globalThis.heldReads(url, " + JSON.stringify(search) + ');';
      return { url: 'data:text/javascript,' + encodeURIComponent(source), format: 'module', shortCircuit: true };
    }
    return found;
  },
});

// A read held back until the test lets it go, by file name; ?held=broken fails the protocol read.
const waiting = new Map();
globalThis.heldReads = (url, search) => {
  const name = url.pathname.split('/').pop();
  if (search === '?held=broken') return name === 'protocol.glb' ? Promise.reject(new Error('no such file')) : Promise.resolve(new Uint8Array(readFileSync(url)));
  if (name === 'protocol.glb') return Promise.resolve(new Uint8Array(readFileSync(url)));
  return new Promise((resolve) => waiting.set(name, () => resolve(new Uint8Array(readFileSync(url)))));
};
const within = (promise, ms, what) => {
  let timer;
  return Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(what)), ms); })]).finally(() => clearTimeout(timer));
};
// Node and mesh counts of a droid's frame, and the names of its nodes, sorted.
const sizeOf = (frame) => {
  const names = new Set();
  let nodes = 0;
  let meshes = 0;
  frame.traverse((child) => {
    nodes += 1;
    if (child.isMesh) meshes += 1;
    if (child.name) names.add(child.name);
  });
  return { nodes, meshes, names: [...names].sort().join(',') };
};

test('importing the droid models waits for neither read, and no kind is there until ready', async () => {
  const held = await within(import('./model.js?held'), 2000, 'importing model.js waited for a droid model to be read');
  assert.equal(waiting.has('astromech.glb'), true, 'the astromech read has not started');
  let settled = false;
  held.ready.then(() => { settled = true; });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(settled, false, 'ready resolved with a read still held back');
  for (const kind of ['astromech', 'protocol']) assert.equal(held.has(kind), false, kind + ' is there before ready');
  assert.throws(() => held.astromech('#DDE1E6', '#1F3E9E'), /astromech model is not here/);
  assert.throws(() => held.protocol('#E9B04A', '#C6CACF'), /protocol model is not here/);
  waiting.get('astromech.glb')();
  await within(held.ready, 2000, 'ready did not resolve once the read was let go');
  assert.equal(held.has('astromech') && held.has('protocol'), true);
  // What main 76fdb2b gave for these two, and what the copy read at once gives now.
  const astro = sizeOf(held.astromech('#DDE1E6', '#1F3E9E').frame);
  const walker = sizeOf(held.protocol('#E9B04A', '#C6CACF').frame);
  assert.deepEqual([astro.nodes, astro.meshes, walker.nodes, walker.meshes], [45, 36, 45, 34]);
  assert.equal(astro.names, sizeOf(astromech('#DDE1E6', '#1F3E9E').frame).names);
  assert.equal(walker.names, sizeOf(protocol('#E9B04A', '#C6CACF').frame).names);
});

test('a droid model that cannot be read leaves ready resolved and that kind away, and says so once', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const broken = await within(import('./model.js?held=broken'), 2000, 'importing model.js waited for a droid model to be read');
  await within(broken.ready, 2000, 'ready did not resolve');
  assert.equal(said.mock.callCount(), 1);
  assert.match(String(said.mock.calls[0].arguments[0]), /protocol\.glb could not be read/);
  assert.equal(broken.has('protocol'), false);
  assert.equal(broken.has('astromech'), true);
  assert.throws(() => broken.protocol('#E4E6E8', '#C6CACF', true), /protocol model is not here/);
  assert.equal(sizeOf(broken.astromech('#DDE1E6', '#1F3E9E').frame).meshes, 36);
});
