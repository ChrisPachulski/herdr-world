// The living quarters' own tests (living.js): the pathway, the kitchen, the living room and the
// gallery, their budgets, the bonsai, the TV, the stove and the couch. Carried over from the ship's
// tests as they stood; living.js's rebuild keeps or replaces each to design.md, and adds the drawn-room
// checks of testroom.mjs for its areas.
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: bebop } = await import('../bebop.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const paint = () => kit(hull.ACCENT, hull.PAINT);

// The living quarters (living.js): the pathway, the living room and the kitchen.
const living = await import('./living.js');
const { floorsDrawn, clearOfWalls, flickers } = await import('./testroom.mjs');
function lounge() {
  const scene = new THREE.Scene();
  const parts = bebop.interior.build(scene, paint());
  const control = (id) => bebop.interior.controls.find((entry) => entry.id === id);
  // Work a control `times` times, each to its end, as the cabin does: the state flips and counts.
  const work = (id, times) => {
    const state = { on: false, count: 0 };
    for (let i = 0; i < times; i += 1) {
      state.on = !state.on;
      state.count += 1;
      for (const p of [0, 0.5, 1]) control(id).move(p, parts, state);
    }
  };
  return { scene, parts, own: parts.living, work };
}

test('the pathway, the kitchen, the living room and the gallery each keep to their triangle budgets and are not left bare', () => {
  const { own } = lounge();
  const budget = Object.fromEntries(living.AREAS.map((area) => [area.id, area.budget]));
  for (const [id, used] of Object.entries(own.spent)) {
    assert.ok(used <= budget[id], `${id} uses ${used} of ${budget[id]}`);
    assert.ok(used >= budget[id] / 3, `${id} uses ${used}, under a third of ${budget[id]}`);
  }
});

test('the bonsai loses one sprig to each of eight clicks, in its fixed order, and the ninth finds it grown back', () => {
  const { own, work } = lounge();
  const onTree = () => own.bonsai.sprigs.filter((s) => s.group.position.distanceTo(new THREE.Vector3(...s.home)) < 1e-6).length;
  for (let k = 1; k <= 8; k += 1) {
    const fresh = lounge();
    fresh.work('living-bonsai', k);
    assert.equal(fresh.own.bonsai.sprigs.filter((s) => s.group.position.distanceTo(new THREE.Vector3(...s.home)) < 1e-6).length, 8 - k, `after ${k} clicks`);
  }
  work('living-bonsai', 9);
  assert.equal(onTree(), 8);
  assert.ok(own.bonsai.sprigs.every((s) => Math.abs(s.group.scale.x - 1) < 1e-9));
});

test('the TV goes through three bounty cards and then off, four states round', () => {
  const shown = [1, 2, 3, 4, 5].map((times) => {
    const { own, work } = lounge();
    work('living-tv', times);
    return own.tv.showing;
  });
  assert.deepEqual(shown, [1, 2, 3, 0, 1]);
});

test('the stove lights its flame and the second kitchen lamp, and puts both out again', () => {
  const { own, work } = lounge();
  living.idle(1, own, { phase: 'docked' });
  assert.equal(own.lights.flame.intensity, 0);
  work('kitchen-stove', 1);
  living.idle(1.2, own, { phase: 'docked' });
  assert.ok(own.lights.flame.intensity > 1 && own.stove.flame.visible);
  work('kitchen-stove', 2);
  living.idle(1.4, own, { phase: 'docked' });
  assert.equal(own.lights.flame.intensity, 0);
  assert.equal(own.stove.flame.visible, false);
});

test("the pathway's hoops turn only out in space", () => {
  const { own } = lounge();
  for (let t = 0; t <= 10; t += 0.05) living.idle(t, own, { phase: 'docked' });
  assert.equal(own.spin.group.rotation.z, 0);
  for (let t = 10; t <= 30; t += 0.05) living.idle(t, own, { phase: 'orbit' });
  assert.ok(own.spin.group.rotation.z > 1);
});

test('Ein has left the living room: no control for him and nothing of him drawn in its rooms', () => {
  const { scene } = lounge();
  assert.equal(bebop.interior.controls.find((entry) => entry.id === 'living-ein'), undefined);
  const named = [];
  for (const id of ['pathway', 'kitchen', 'living']) scene.getObjectByName(`zone:${id}`)?.traverse((child) => {
    if (/ein/i.test(child.name)) named.push(child.name);
  });
  assert.deepEqual(named, []);
});

test("nothing solid of the couch is within 18 cm of the eye stretched out on it", () => {
  const { scene } = lounge();
  const eye = new THREE.Vector3(...plan.COUCH.eye);
  const ray = new THREE.Raycaster();
  const hits = [];
  const solid = [];
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    if (child.isMesh && child.material?.visible !== false) solid.push(child);
  });
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    ray.set(eye, new THREE.Vector3(...d));
    ray.far = 0.18;
    for (const hit of ray.intersectObjects(solid, false)) hits.push(hit.object.name);
  }
  assert.deepEqual(hits, []);
});

test('a floor is drawn under every walkable point of the pathway, the kitchen, the living room and the gallery', () => {
  assert.deepEqual(floorsDrawn(['pathway', 'kitchen', 'living', 'gallery']), []);
});

for (const [id, name] of [['pathway', 'the pathway'], ['kitchen', 'the kitchen'], ['living', 'the living room'], ['gallery', 'the gallery']]) {
  test(`walking ${name} keeps the eye clear of what is drawn`, () => {
    assert.deepEqual(clearOfWalls([id]), []);
  });
}

test('no two meshes of the pathway, the kitchen or the living room draw faces in one plane over each other', () => {
  assert.deepEqual(flickers(['pathway', 'kitchen', 'living']), []);
});
