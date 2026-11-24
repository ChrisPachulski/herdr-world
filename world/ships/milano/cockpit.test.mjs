// The cockpit as cockpit.js builds it: the five seats, the console's controls, the canopy's windows,
// the floor hatch left clear, and the budgets. check.mjs measures the budgets too; milano.test.mjs
// walks the floor plan to the helm.
//
//   node --test world/ships/milano/cockpit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { THREE } from '../../../storyboard/rig.js';
import { build, controls, idle } from './cockpit.js';
import { SEATS, HELM, LAYOUT, COCKPIT, BUDGET } from './plan.js';

const cockpit = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const zone = new THREE.Group();
  const own = build({ zones: { cockpit: zone }, scene: new THREE.Group() });
  return { zone, own };
};
const meshes = (root) => {
  const found = [];
  root.traverse((c) => { if (c.isMesh && c.visible !== false) found.push(c); });
  return found;
};
const triangles = (c) => (c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count) / 3;

test('the cockpit has five seats, each a named part the controls point at, the pilot at the helm', () => {
  const { zone } = cockpit();
  const sits = controls.filter((c) => c.act === 'sit');
  assert.deepEqual(sits.map((c) => c.id).sort(), ['cockpit-centre', 'cockpit-copilot', 'cockpit-rear-port', 'cockpit-rear-starboard', 'cockpit-seat']);
  for (const c of sits) assert.ok(zone.getObjectByName(c.part), `${c.id} points at a part that exists (${c.part})`);
  assert.equal(sits.find((c) => c.id === 'cockpit-seat').part, HELM.part);
  assert.deepEqual(sits.filter((c) => c.seat.helm).map((c) => c.id), ['cockpit-seat']);
});

test('every seat sits the owner level with its own cushion, eye 1.2 m over it, looking forward', () => {
  const places = { 'cockpit-seat': SEATS.pilot, 'cockpit-copilot': SEATS.copilot, 'cockpit-centre': SEATS.centre, 'cockpit-rear-port': SEATS.rear[0], 'cockpit-rear-starboard': SEATS.rear[1] };
  for (const [id, at] of Object.entries(places)) {
    const { seat } = controls.find((c) => c.id === id);
    assert.ok(Math.abs(seat.eye[0] - at[0]) < 1e-6 && Math.abs(seat.eye[1] - (at[1] + 1.2)) < 1e-6, `${id}'s eye is over its seat`);
    assert.ok(seat.look[2] - seat.eye[2] > 10, `${id} looks well forward`);
  }
});

test('the tape deck and its control are not in the cockpit, and the file reads nothing of the lounge', () => {
  assert.equal(controls.some((c) => /tape/.test(c.id) || /tape/.test(c.part)), false);
  const source = fs.readFileSync(new URL('./cockpit.js', import.meta.url), 'utf8');
  assert.equal(/parts\.deck|\.tape\b/.test(source), false);
});

test('the throttles take off, the nav computer goes home, and their parts are built', () => {
  const { zone, own } = cockpit();
  const launch = controls.find((c) => c.id === 'cockpit-launch');
  const home = controls.find((c) => c.id === 'cockpit-home');
  assert.equal(launch.act, 'depart');
  assert.equal(home.act, 'home');
  for (const c of [launch, home, controls.find((c) => c.id === 'cockpit-switches')]) assert.ok(zone.getObjectByName(c.part), `${c.id}'s part is built`);
  launch.move(0, own, {});
  const rest = own.levers.rotation.x;
  launch.move(1, own, {});
  assert.notEqual(own.levers.rotation.x, rest, 'the throttles move when worked');
});

test('the switch bank throws its toggles one by one and back', () => {
  const { own } = cockpit();
  const bank = controls.find((c) => c.id === 'cockpit-switches');
  bank.move(1, own, { on: true, count: 1 });
  assert.equal(own.bank.thrown, own.toggles.pivots.length);
  bank.move(1, own, { on: false, count: 2 });
  assert.equal(own.bank.thrown, 0);
});

test("the canopy's clear panes are the room's windows, and no mesh but glass is marked", () => {
  const { zone } = cockpit();
  const windows = meshes(zone).filter((c) => c.userData.outside === 'window');
  assert.ok(windows.length >= 1, 'a window is built');
  for (const w of windows) assert.ok([].concat(w.material).every((m) => m.opacity < 0.5), 'a window is clear glass');
});

test('the floor hatch is left clear: nothing built stands in its well above the floor', () => {
  const { zone } = cockpit();
  zone.updateMatrixWorld(true);
  const [z0, z1] = LAYOUT.shaft.z;
  const ray = new THREE.Raycaster();
  for (const z of [z0 + 0.1, (z0 + z1) / 2, z1 - 0.1]) {
    ray.set(new THREE.Vector3(0, COCKPIT + 1.4, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(meshes(zone), false).find((h) => h.point.y > COCKPIT - 0.05 && h.point.y < COCKPIT + 1.4);
    assert.equal(hit?.object.name ?? null, null, `nothing stands over the hatch at z ${z}`);
  }
});

test('the cockpit stays within its budgets: triangles, two lights and few draw calls', () => {
  const { zone } = cockpit();
  const all = meshes(zone);
  const spent = all.reduce((sum, c) => sum + triangles(c), 0);
  let lamps = 0;
  zone.traverse((c) => { if (c.isPointLight) lamps += 1; });
  assert.ok(spent <= BUDGET.cockpit, `${Math.round(spent)} triangles over ${BUDGET.cockpit}`);
  assert.ok(lamps <= 2, `${lamps} point lights`);
  assert.ok(all.length <= 120, `${all.length} draw calls`);
});

test('idle runs for every phase without throwing and lights the warning lamp while a session waits', () => {
  const { own } = cockpit();
  for (const phase of ['docked', 'lift', 'jump', 'drop', 'land', 'orbit']) {
    assert.doesNotThrow(() => idle(1, own, { phase, flight: 0.5, outside: 'hangar', sessions: [] }));
  }
  idle(0.1, own, { phase: 'docked', cloister: true, sessions: [] });
  assert.ok(own.alarm.material.color.r > 0.5, 'the lamp is lit red');
});
