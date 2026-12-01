// The hull's own tests: as built it is posed 0, 0; the wings and blades stay inside the berth at the
// full pose and at the high V of lifting off; the pods turn only their nozzles down.
//
//   node --test world/ships/milano/hull.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import milano from '../milano.js';
import { LIFT_K, HATCH } from './plan.js';
import { build } from './hull.js';

// The hull's panel paint is drawn on a canvas; a canvas that draws nothing stands in, as in check.mjs.
const milanoHull = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  return build(new THREE.Group(), kit(milano.accent, milano.paint));
};

const BERTH = { half: 11, aft: 12.5, fore: 14, tall: 20 };

// A snapshot of every mesh's world matrix, to compare two poses of the same hull.
const matrices = (body) => {
  body.updateMatrixWorld(true);
  const out = [];
  body.traverse((o) => out.push(o.matrixWorld.elements.slice()));
  return out;
};

test('the hull as built is posed 0, 0', () => {
  const { body } = milanoHull();
  assert.equal(body.userData.milano.k, 0);
  assert.equal(body.userData.milano.s, 0);
  const built = matrices(body);
  body.userData.milano.pose(0, 0);
  assert.deepEqual(matrices(body), built);
});

test('the wings and blades stay inside the berth at the full pose and at the high V', () => {
  for (const k of [LIFT_K, 1]) {
    const { body } = milanoHull();
    body.userData.milano.pose(k, 0);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    assert.ok(Math.max(box.max.x, -box.min.x) <= BERTH.half, `pose ${k}: half ${Math.max(box.max.x, -box.min.x)}`);
    assert.ok(-box.min.z <= BERTH.aft, `pose ${k}: aft ${-box.min.z}`);
    assert.ok(box.max.z <= BERTH.fore, `pose ${k}: fore ${box.max.z}`);
    assert.ok(box.max.y <= BERTH.tall, `pose ${k}: tall ${box.max.y}`);
  }
});

test('the pods turn only their nozzles down, so nothing rises into the hull as they swing', () => {
  const { body, pods } = milanoHull();
  assert.equal(pods.length, 4);
  body.updateMatrixWorld(true);
  const rest = pods.map((pivot) => new THREE.Box3().setFromObject(pivot));
  body.userData.milano.pose(0, 1);
  body.updateMatrixWorld(true);
  pods.forEach((pivot, i) => {
    const down = new THREE.Box3().setFromObject(pivot);
    assert.ok(down.max.y <= rest[i].max.y + 1e-6, `pod ${i} reaches up to ${down.max.y}, above ${rest[i].max.y} at rest`);
    assert.ok(down.min.y < rest[i].min.y - 0.4, `pod ${i}'s nozzle points down`);
  });
});

test('the belly is open over the hatch and the legs are marked as gear', () => {
  const { body } = milanoHull();
  body.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(HATCH.at[0], 0.3, HATCH.at[1]), new THREE.Vector3(0, 1, 0), 0, 1.6);
  const belly = body.getObjectByName('milano-exterior');
  const hits = ray.intersectObject(belly, true);
  assert.equal(hits.length, 0, 'a belly face over the hatch');
  let gear = 0;
  body.traverse((o) => { if (o.userData.gear) gear += 1; });
  assert.ok(gear >= 4, `gear groups ${gear}`);
});
