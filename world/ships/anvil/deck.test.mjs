// The flight deck's own tests (deck.js): its controls and the parts they name, the deck's budget
// and lamps, the glazing and the beam camera's screen, everything on the panel and the pedestal in a
// space of its own, the ramp switch's guard, the lamps and displays idle keeps, what the pilot can
// reach from the seat, and the view ahead.
import test from 'node:test';
import assert from 'node:assert/strict';

// The panels are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: anvil } = await import('../anvil.js');
const plan = await import('./plan.js');
const deck = await import('./deck.js');

const paint = () => kit(anvil.accent, anvil.paint);
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};
const room = () => {
  const scene = new THREE.Scene();
  const parts = anvil.interior.build(scene, paint());
  scene.updateMatrixWorld(true);
  return { scene, own: parts.deck, zone: scene.getObjectByName('zone:deck') };
};
const control = (id) => deck.controls.find((entry) => entry.id === id);
const overlap = (a, b) => a[0] < b[1] - 1e-9 && b[0] < a[1] - 1e-9;

// What the owner's pointer finds along a ray: the nearest of the controls' parts it crosses, as the
// cabin picks (world/cabin.js aimAt).
function picked(scene, from, to) {
  const parts = anvil.interior.controls.map((entry) => scene.getObjectByName(entry.part)).filter(Boolean);
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize(), 0, 4);
  const hit = ray.intersectObjects(parts, true)[0];
  if (!hit) return null;
  for (let at = hit.object; at; at = at.parent) {
    const found = anvil.interior.controls.find((entry) => entry.part === at.name);
    if (found) return found.id;
  }
  return null;
}

// Where a control is aimed at: its reach box if it has one, else the middle of its part.
function aimOf(scene, part) {
  const found = scene.getObjectByName(part);
  const reach = scene.getObjectByName(`${part}-reach`) ?? found;
  return new THREE.Box3().setFromObject(reach).getCenter(new THREE.Vector3()).toArray();
}

test('the deck has its nine controls, each naming a part it builds', () => {
  const { scene } = room();
  const ids = ['deck-pilot', 'deck-copilot', 'deck-takeoff', 'deck-home', 'deck-sessions', 'deck-overhead', 'deck-pedestal', 'deck-rampswitch', 'deck-stick'];
  assert.deepEqual(deck.controls.map((entry) => entry.id).sort(), ids.slice().sort());
  for (const entry of deck.controls) assert.ok(scene.getObjectByName(entry.part), `${entry.id} names ${entry.part}`);
});

test("the four core acts stay on the deck: the pilot's seat at the helm, lift off, home and the sessions", () => {
  assert.equal(control('deck-pilot').act, 'sit');
  assert.equal(control('deck-pilot').seat.helm, true);
  assert.deepEqual(control('deck-pilot').seat.eye, plan.HELM.eye);
  assert.equal(control('deck-takeoff').act, 'depart');
  assert.equal(control('deck-home').act, 'home');
  assert.equal(control('deck-sessions').act, 'sessions');
  assert.equal(control('deck-rampswitch').act, undefined);  // the doors shut behind an owner 7 m from the doorway, so the switch only lifts its guard
  assert.equal(control('deck-copilot').act, 'sit');
});

// The deck as built, to the next thousand: rounded edges and all, with one step on what is small or far from the eye and nothing on
// faces that lie against another part. The plan's budget for the deck is the same number.
test('the deck keeps to its 57,000 triangles and its three lamps', () => {
  const { zone, scene } = room();
  assert.ok(triangles(zone) <= 57000, `the deck has ${triangles(zone)} triangles`);
  assert.ok(scene.userData.spent.deck <= plan.AREAS.deck.reduce((sum, area) => sum + area.budget, 0));
  let lamps = 0;
  zone.traverse((child) => {
    if (child.isPointLight) lamps += 1;
  });
  assert.equal(lamps, 3);
});

test('every pane of the glazing has its window, and the beam camera its screen', () => {
  const { zone, own } = room();
  for (const pane of plan.GLAZING) assert.equal(zone.getObjectByName(`anvil-window-${pane.id}`)?.userData.outside, 'window', pane.id);
  assert.equal(Object.keys(own.panes).length, plan.GLAZING.length);
  const camera = zone.getObjectByName('anvil-beam-camera');
  assert.equal(camera?.userData.outside, 'screen');
  assert.ok(camera.geometry.attributes.uv, 'the screen has the picture mapped on it');
});

test('everything on the panel has a space of its own, inside the face and under the glare shield', () => {
  const { items, half, lip, top } = deck.PANEL;
  assert.ok(lip < top);
  for (const item of items) {
    assert.ok(item.u[0] >= -half && item.u[1] <= half, `${item.id} is inside the panel across`);
    assert.ok(item.v[0] >= 0 && item.v[1] < lip, `${item.id} is under the glare shield's lip`);
  }
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const [a, b] = [items[i], items[j]];
      assert.ok(!(overlap(a.u, b.u) && overlap(a.v, b.v)), `${a.id} and ${b.id} overlap`);
    }
  }
});

test("everything on the pedestal's top has a space of its own, its labels too, and fits on it", () => {
  const { items, half, z } = deck.PEDESTAL;
  const box = (item) => [[item.at[0] - item.half[0], item.at[0] + item.half[0]], [item.at[1] - item.half[1], item.at[1] + item.half[1]]];
  for (const item of items) {
    const [xs, zs] = box(item);
    assert.ok(xs[0] >= -half && xs[1] <= half, `${item.id} is on the pedestal across`);
    assert.ok(zs[0] >= z[0] && zs[1] <= z[1], `${item.id} is on the pedestal along`);
  }
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const [a, b] = [box(items[i]), box(items[j])];
      assert.ok(!(overlap(a[0], b[0]) && overlap(a[1], b[1])), `${items[i].id} and ${items[j].id} overlap`);
    }
  }
  assert.ok(items.some((item) => item.words === 'GEAR') && items.some((item) => item.words === 'RAMP'));
});

test('the ramp switch is thrown from under its guard: the guard lifts, then shuts again', () => {
  const { own } = room();
  const move = control('deck-rampswitch').move;
  move(0, own);
  assert.ok(Math.abs(own.ramp.guard.rotation.x) < 1e-9);
  move(0.5, own);
  assert.ok(own.ramp.guard.rotation.x < -1.5, `the guard is lifted to ${own.ramp.guard.rotation.x.toFixed(2)}`);
  move(1, own);
  assert.ok(Math.abs(own.ramp.guard.rotation.x) < 1e-9);
});

test('the overhead control throws the lighting row and dims the dome for night, and back for day', () => {
  const { own } = room();
  const move = control('deck-overhead').move;
  move(1, own, { on: true });
  deck.idle(0, own, {});
  assert.equal(own.night, true);
  assert.ok(own.lights.dome.intensity < 0.5);
  move(1, own, { on: false });
  deck.idle(0, own, {});
  assert.ok(own.lights.dome.intensity > 2);
  assert.match(control('deck-overhead').tip(own), /day/);
});

test('the pedestal keypad tunes the radio to the next frequency', () => {
  const { own } = room();
  const tip = control('deck-pedestal').tip;
  const before = tip(own);
  control('deck-pedestal').move(1, own, { count: 1 });
  assert.equal(own.radio.shown, 1);
  assert.notEqual(tip(own), before);
});

test('idle redraws the centre display when the sessions change and blinks the master caution while one waits', () => {
  const { own } = room();
  deck.idle(0, own, { sessions: [] });
  const shown = own.shown;
  deck.idle(0, own, { sessions: [{ key: 'a', name: 'one', status: 'working' }] });
  assert.notEqual(own.shown, shown);
  deck.idle(0.05, own, { cloister: true });
  const lit = own.caution.color.getHex();
  deck.idle(0.3, own, { cloister: true });
  assert.notEqual(own.caution.color.getHex(), lit);
  deck.idle(0.05, own, { cloister: false });
  assert.equal(own.caution.color.getHex(), new THREE.Color('#4A3626').getHex());
});

test('the thrust lever stands forward while she flies and back on the berth; the fill only while the owner is on the deck', () => {
  const { own } = room();
  deck.idle(0, own, { phase: 'docked' });
  assert.equal(own.thrust.rotation.x, 0);
  assert.equal(own.fill.visible, false);
  deck.idle(0, own, { phase: 'jump', flight: 1, zone: 'deck' });
  assert.ok(own.thrust.rotation.x > 0.4);
  assert.equal(own.fill.visible, true);
});

test("from the pilot's seat every control within reach is what the pointer finds aimed at it", () => {
  const { scene } = room();
  for (const id of ['deck-takeoff', 'deck-home', 'deck-sessions', 'deck-overhead', 'deck-pedestal', 'deck-rampswitch', 'deck-stick']) {
    const { part } = control(id);
    assert.equal(picked(scene, plan.HELM.eye, aimOf(scene, part)), id, `aimed at ${part}`);
  }
});

test('standing in the hatch, both seats are found when aimed at', () => {
  const { scene } = room();
  const eye = [0, plan.UP + 1.62, plan.BULKHEAD + 0.15];
  for (const id of ['deck-pilot', 'deck-copilot']) assert.equal(picked(scene, eye, aimOf(scene, `${control(id).part}-pan`)), id);
});

test("the view ahead from the pilot's seat is open: nothing solid but glass on the line to the horizon", () => {
  const { zone } = room();
  const solid = [];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false && !child.userData.outside) solid.push(child);
  });
  const eye = new THREE.Vector3(...plan.HELM.eye);
  for (const [dx, dy] of [[0, 0], [0.25, 0], [-0.25, 0], [0, -0.08], [0, 0.12]]) {
    const ahead = new THREE.Vector3(...plan.HELM.look).sub(eye).normalize().add(new THREE.Vector3(dx, dy, 0)).normalize();
    const hit = new THREE.Raycaster(eye, ahead, 0, 3).intersectObjects(solid, false)[0];
    // The mesh's name and not the hit, which holds the whole scene: node would print all of it.
    assert.equal(hit?.object.name, undefined, `looking ${dx}, ${dy} meets ${hit?.object.name} at [${hit?.point.toArray().map((v) => v.toFixed(2)).join(', ')}], ${hit?.distance.toFixed(2)} m ahead`);
  }
});
