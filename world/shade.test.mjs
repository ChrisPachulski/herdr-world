// The rooms' shade (storyboard/wear/shade.js): worked out on a worker and on the page it is the
// same to the byte, and no room goes without where the worker fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker as Thread } from 'node:worker_threads';
import { THREE } from '../storyboard/rig.js';
import { bake, gathering, occlude } from '../storyboard/wear/shade.js';
import { CELLS } from '../storyboard/wear/shadecells.js';

const mesh = (geometry, x, y, z, turn = 0) => {
  const made = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  made.position.set(x, y, z);
  made.rotation.set(turn, turn * 0.7, turn * 0.3);
  return made;
};
// A floor and a wall with a few things standing about, `wide` metres across.
function zoneOf(wide, x = 0) {
  const zone = new THREE.Group();
  zone.position.set(x, 0.3, -0.7);
  zone.rotation.y = 0.4;
  zone.add(mesh(new THREE.BoxGeometry(wide, 0.1, wide), 0, 0, 0), mesh(new THREE.BoxGeometry(wide, wide * 0.6, 0.1), 0, wide * 0.3, -wide / 2));
  for (let k = 0; k < 9; k += 1) zone.add(mesh(k % 2 ? new THREE.SphereGeometry(wide * 0.06, 14, 9) : new THREE.TorusKnotGeometry(wide * 0.05, wide * 0.014, 40, 6), wide * 0.4 * Math.cos(k * 2.4), wide * (0.05 + 0.05 * k), wide * 0.4 * Math.sin(k * 2.4), k * 0.61));
  const root = new THREE.Scene();
  root.add(zone);
  return zone;
}
// A browser's Worker over a real thread, running the very file the page runs.
const threads = new Set();
class PageWorker {
  constructor(url) {
    threads.add(this);
    this.thread = new Thread(`const { parentPort, workerData } = require('node:worker_threads');
      globalThis.self = { postMessage: (said, gone) => parentPort.postMessage(said, gone) };
      const ready = import(workerData);
      parentPort.on('message', (data) => ready.then(() => self.onmessage({ data })));`, { eval: true, workerData: String(url) });
    this.thread.on('message', (data) => this.onmessage({ data }));
    this.thread.on('error', (error) => this.onerror({ message: error.message }));
  }
  postMessage(said, gone) { this.thread.postMessage(said, gone); }
  terminate() { threads.delete(this); this.thread.terminate(); }
}
const gathered = (zone, how) => { let step; const steps = gathering(zone, how); do step = steps.next(); while (!step.done); return step.value; };
const until = async (met, what) => { for (const end = Date.now() + 30000; !met();) { assert.ok(Date.now() < end, what); await new Promise((go) => setTimeout(go, 5)); } };
// `act` with a page's document, and its Worker if any.
async function onPage(Kind, act) {
  const was = [globalThis.document, globalThis.Worker, console.warn];
  globalThis.document = { createElementNS() {} };
  globalThis.Worker = Kind;
  const warned = [];
  console.warn = (...said) => warned.push(said.join(' '));
  try { return await act(warned); } finally { [globalThis.document, globalThis.Worker, console.warn] = was; }
}
const worn = (zone) => { zone.traverse((o) => { if (o.isMesh) o.material.userData.wear = {}; }); return zone; };
// The visitor's own view from `x`, as three tells each mesh it draws.
function look(zone, x) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(x, 1, 0);
  camera.updateMatrixWorld();
  zone.children[0].onBeforeRender({ getRenderTarget: () => null }, zone.parent, camera);
}

for (const [name, wide, cell] of [['a small zone', 2, 0.06], ['a zone worked a block at a time, with borders', 9, 0.05]]) {
  test(`${name} has the same cells from the worker as from the page`, async () => {
    const zone = zoneOf(wide);
    const here = bake(zone, { cell });
    const count = here.size.reduce((a, b) => a * b);
    assert.equal(count > CELLS, wide > 5, `${count} cells`);
    const asked = gathered(zone, { cell });
    const worker = new PageWorker(new URL('../storyboard/wear/shadeworker.js', import.meta.url));
    const { tris, from, size, reach } = asked;
    const answer = await new Promise((back, no) => { worker.onmessage = ({ data }) => back(data); worker.onerror = no; worker.postMessage({ id: 7, tris, from, size, cell, reach }, tris.map((list) => list.buffer)); });
    worker.terminate();
    assert.equal(answer.id, 7);
    assert.ok(tris.every((list) => list.length === 0), 'the triangles were handed over, not copied');
    assert.deepEqual(size, here.size);
    assert.ok(new Set(answer.data).size > 20, 'the zone has shade to compare');
    assert.ok(Buffer.from(answer.data.buffer).equals(Buffer.from(here.texture.image.data.buffer)), 'the cells differ');
  });
}

test('rooms are baked one at a time, the one the visitor stands in first, then the nearest, and the worker goes', async () => {
  await onPage(PageWorker, async (warned) => {
    const zones = [40, 0, 20].map((x) => worn(zoneOf(2, x)));
    const root = zones[0].parent;
    root.add(...zones);
    const landed = [];
    const states = zones.map((zone, k) => {
      const state = occlude(zone);
      let done = false;
      Object.defineProperty(state, 'done', { get: () => done, set(v) { done = v; if (v) landed.push(k); }, enumerable: true });
      return state;
    });
    look(zones[1], 0);
    await until(() => landed.length === 3, 'a room got no shade');
    assert.deepEqual(landed, [1, 2, 0]);
    assert.ok(states.every((state) => state.by === 'worker'));
    for (const [k, zone] of zones.entries()) assert.ok(Buffer.from(states[k].uniforms.wearAoMap.value.image.data).equals(Buffer.from(bake(zone, { around: null }).texture.image.data)), 'the cells differ');
    await until(() => threads.size === 0, 'the worker was left running');
    assert.deepEqual(warned, []);
  });
});

for (const [name, Kind] of [
  ['answers with an error', class extends PageWorker { postMessage({ id }) { queueMicrotask(() => this.onmessage({ data: { id, error: 'no' } })); } }],
  ['breaks after taking a room', class extends PageWorker { postMessage(said, gone) { structuredClone(said, { transfer: gone }); setTimeout(() => this.onerror({ message: 'gone' }), 5); } }],
  ['cannot be made', class { constructor() { throw new Error('none here'); } }],
]) {
  test(`where the worker ${name}, the page gives every room the same shade`, async () => {
    // A copy of its own of the module, since a worker that failed is given up for good.
    const { occlude: fresh } = await import(`../storyboard/wear/shade.js?${encodeURIComponent(name)}`);
    await onPage(Kind, async () => {
      const zones = [0, 20].map((x) => worn(zoneOf(2, x)));
      const states = zones.map((zone) => fresh(zone));
      zones.forEach((zone) => look(zone, 0));
      await until(() => states.every((state) => state.done), 'a room got no shade');
      assert.deepEqual(states.map((state) => state.by), ['page', 'page']);
      for (const [k, zone] of zones.entries()) assert.ok(Buffer.from(states[k].uniforms.wearAoMap.value.image.data).equals(Buffer.from(bake(zone).texture.image.data)), 'the cells differ');
      assert.equal(threads.size, 0);
    });
  });
}
