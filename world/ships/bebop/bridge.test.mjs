// The bridge's own tests (bridge.js): its budget, the controls worked from the helm seat, the
// throttle, the yoke, the tell-tale and the room round the seated eye. Carried over from the ship's
// tests as they stood; bridge.js's rebuild keeps or replaces each to design.md, and adds the drawn-room
// checks of testroom.mjs for its area.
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

// The bridge (bridge.js): its budget, the throttle and the yoke, the lamps, the room round the helm eye.
const bridgeRoom = await import('./bridge.js');
function bridge() {
  const scene = new THREE.Scene();
  const parts = bebop.interior.build(scene, paint());
  const work = (id, state) => {
    state.on = !state.on;
    state.count += 1;
    for (const p of [0, 0.5, 1]) bebop.interior.controls.find((entry) => entry.id === id).move(p, parts, state);
  };
  return { scene, own: parts.bridge, work };
}

test('the bridge keeps to its triangle budget and is not left bare', () => {
  const { scene } = bridge();
  const budget = plan.AREAS.bridge[0].budget;
  const used = scene.userData.spent.bridge;
  assert.ok(used <= budget, `bridge uses ${used} of ${budget}`);
  assert.ok(used >= budget / 3, `bridge uses ${used}, under a third of ${budget}`);
});

test('the throttle goes forward when worked, holds while she gets going, and comes back on the berth', () => {
  const { own, work } = bridge();
  const at = (t, drive = { phase: 'docked' }) => {
    bridgeRoom.idle(t, own, drive);
    return own.pivot.rotation.x;
  };
  const rest = at(0);
  work('bridge-throttle', { on: false, count: 0 });
  for (let t = 0; t <= 1.5; t += 0.05) at(t);
  assert.ok(at(1.5) < rest - 0.8, `pushed: ${own.pivot.rotation.x} from ${rest}`);
  for (let t = 1.5; t <= 12; t += 0.05) at(t);
  assert.ok(Math.abs(at(12) - rest) < 1e-6, 'back at rest on the berth');
  for (let t = 12; t <= 14; t += 0.05) at(t, { phase: 'lift', flight: 1 });
  assert.ok(at(14, { phase: 'lift', flight: 1 }) < rest - 0.8, 'forward with the flight');
});

test('the yoke draws back and banks when worked and settles again', () => {
  const { own, work } = bridge();
  bridgeRoom.idle(0, own, { phase: 'docked' });
  work('bridge-yoke', { on: false, count: 0 });
  bridgeRoom.idle(0.8, own, { phase: 'docked' });
  assert.ok(own.yokeGrip.position.z > 0.06 && Math.abs(own.yokeGrip.rotation.z) > 0.3);
  bridgeRoom.idle(2.0, own, { phase: 'docked' });
  assert.ok(own.yokeGrip.position.z < 1e-9 && Math.abs(own.yokeGrip.rotation.z) < 1e-9);
});

test('the tell-tale is lit only while a session waits on the owner', () => {
  const { own } = bridge();
  const lit = (cloister) => [0.1, 0.4, 0.7, 1.0, 1.3, 1.6].some((t) => {
    bridgeRoom.idle(t, own, { phase: 'docked', cloister });
    return own.lens.tell.color.getHex() === new THREE.Color(0xff3b2e).getHex();
  });
  assert.equal(lit(false), false);
  assert.equal(lit(true), true);
});

test("nothing solid of the helm is within 18 cm of Jet's seated eye", () => {
  const { scene } = bridge();
  const eye = new THREE.Vector3(...plan.HELM.eye);
  const ray = new THREE.Raycaster();
  const hits = [];
  const solid = [];
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    if (child.isMesh && child.material?.visible !== false) solid.push(child);
  });
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, -1], [0, 1, -1]]) {
    ray.set(eye, new THREE.Vector3(...d).normalize());
    ray.far = 0.18;
    for (const hit of ray.intersectObjects(solid, false)) hits.push(hit.object.name);
  }
  assert.deepEqual(hits, []);
});

test('every control worked from the helm seat is pointed at from the seat, the way home among them', () => {
  const scene = new THREE.Scene();
  bebop.interior.build(scene, paint());
  scene.updateMatrixWorld(true);
  const HAND = 3.4;
  const controls = bebop.interior.controls.map((control) => ({ control, object: scene.getObjectByName(control.part) }));
  const eye = new THREE.Vector3(...plan.HELM.eye);
  const seated = ['bridge-throttle', 'bridge-helm-home', 'bridge-repeater', 'bridge-yoke', 'bridge-gauges'];
  const acts = new Set(seated.map((id) => bebop.interior.controls.find((control) => control.id === id)?.act));
  for (const act of ['depart', 'home', 'scanner']) assert.ok(acts.has(act), `a control at the helm does ${act}`);
  const ray = new THREE.Raycaster();
  for (const id of seated) {
    const { object } = controls.find((entry) => entry.control.id === id);
    const at = object.getWorldPosition(new THREE.Vector3());
    ray.set(eye, at.clone().sub(eye).normalize());
    ray.far = HAND;
    let best = null;
    for (const entry of controls) {
      const hit = ray.intersectObject(entry.object, true)[0];
      if (hit && (!best || hit.distance < best.distance)) best = { id: entry.control.id, distance: hit.distance };
    }
    assert.equal(best?.id, id, `${id}: the line from the seat to ${object.name} strikes ${best?.id ?? 'nothing'} first`);
  }
});

// The seat's card covers the left of the view on the berth and the orbit's card the right of it in
// orbit (world.css: 440 px wide, 24 px in from the edge). Seen from the seat, head straight, in the
// world's camera (62 degrees, world/main.js) at 1280 by 800 (the walk's window), what is worked on the
// berth must be clear of the seat's card and what is worked in orbit clear of the orbit's, and none
// of it out in the side band where the free cursor turns the head (world/edgelook.js).
test('from the helm the controls worked on the berth and in orbit are clear of the card shown then', () => {
  const scene = new THREE.Scene();
  bebop.interior.build(scene, paint());
  scene.updateMatrixWorld(true);
  const [W, H, CARD, EDGE] = [1280, 800, 24 + 440, 0.78];
  const camera = new THREE.PerspectiveCamera(62, W / H, 0.1, 100);
  camera.position.set(...plan.HELM.eye);
  camera.lookAt(new THREE.Vector3(...plan.HELM.look));
  camera.updateMatrixWorld(true);
  const screen = (id) => {
    const control = bebop.interior.controls.find((entry) => entry.id === id);
    const v = scene.getObjectByName(control.part).getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: ((v.x + 1) / 2) * W, n: v, act: control.act };
  };
  for (const id of ['bridge-throttle', 'bridge-yoke', 'bridge-gauges']) {
    const { x, n } = screen(id);
    assert.ok(x > CARD && Math.abs(n.x) < EDGE && Math.abs(n.y) < 1 && n.z < 1, `${id} on the berth at x ${x.toFixed(0)}, clear of the seat's card`);
  }
  for (const id of ['bridge-helm-home', 'bridge-repeater', 'bridge-yoke']) {
    const { x, n } = screen(id);
    assert.ok(x < W - CARD && Math.abs(n.x) < EDGE && Math.abs(n.y) < 1 && n.z < 1, `${id} in orbit at x ${x.toFixed(0)}, clear of the orbit's card`);
  }
  assert.deepEqual(['bridge-throttle', 'bridge-helm-home', 'bridge-repeater'].map((id) => screen(id).act), ['depart', 'home', 'scanner']);
});

// The drawn room against the plan (testroom.mjs): a floor under every walkable point, the eye clear
// of what is drawn wherever the owner walks, and no two meshes drawing over each other in one plane.
const { floorsDrawn, clearOfWalls, flickers } = await import('./testroom.mjs');
test('a floor is drawn under every walkable point of the bridge', () => assert.deepEqual(floorsDrawn(['bridge']), []));
test('walking the bridge keeps the eye clear of what is drawn', () => assert.deepEqual(clearOfWalls(['bridge']), []));
test('nothing on the bridge flickers', () => assert.deepEqual(flickers(['bridge']), []));
