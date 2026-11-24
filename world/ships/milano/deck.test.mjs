// The lounge as deck.js builds it (frames 29 to 36): its budget, Groot and the puzzle cube. The tape
// Groot dances to is the quarters' (parts.quarters.tape); here it is a stand-in with the same
// `playing` and `fast`.
//
//   node --test world/ships/milano/deck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { AREAS, build, controls, idle, looksAt, cubeFaces, GROOT_HEAD, SHY } from './deck.js';
import { DECK, BUDGET, LAYOUT } from './plan.js';

// The Milano's lounge, built on its own, and a control of it worked as the cabin works it: the
// press counted, then moved from 0 to 1.
const milanoLounge = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const zones = { lounge: new THREE.Group() };
  return { own: build({ zones }), zone: zones.lounge };
};
const milanoWork = (own, id, state) => {
  state.on = !state.on;
  state.count += 1;
  const control = controls.find((c) => c.id === id);
  for (const p of [0, 0.5, 1, 1]) control.move(p, own, state);
};
const MILANO_AWAY = { x: 0, y: DECK, z: 0.6, yaw: 0, pitch: 0 };            // looking aft, Groot behind
const milanoFacing = (from, at) => ({ x: from[0], y: from[1], z: from[2], yaw: Math.atan2(-(at[0] - from[0]), -(at[2] - from[2])), pitch: Math.atan2(at[1] - (from[1] + 1.7), Math.hypot(at[0] - from[0], at[2] - from[2])) });

test("the Milano's lounge keeps to its budget and its three lights, with Groot and the cube where the controls find them", () => {
  const { zone } = milanoLounge();
  let triangles = 0;
  let lights = 0;
  zone.traverse((child) => {
    if (child.isPointLight) lights += 1;
    if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles <= BUDGET.deck, `${triangles} triangles over ${BUDGET.deck}`);
  assert.ok(lights <= AREAS[0].lights, `${lights} lights over ${AREAS[0].lights}`);
  for (const control of controls) assert.ok(zone.getObjectByName(control.part), `no part named ${control.part}`);
  // Groot stands on his console, the cube on the table's glass.
  const at = (name) => zone.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const groot = at('milano-groot');
  assert.ok(Math.abs(groot.x - LAYOUT.groot.at[0]) < LAYOUT.groot.half[0] && Math.abs(groot.z - LAYOUT.groot.at[1]) < LAYOUT.groot.half[1]);
  assert.ok(groot.y > LAYOUT.groot.top && groot.y < LAYOUT.groot.top + 0.2);
  const cube = at('milano-cube');
  assert.ok(Math.abs(cube.x - LAYOUT.table.at[0]) < LAYOUT.table.half[0] && Math.abs(cube.z - LAYOUT.table.at[1]) < LAYOUT.table.half[1]);
  assert.ok(cube.y > LAYOUT.table.top && cube.y < LAYOUT.table.top + 0.08);
});

test("Groot dances to the quarters' tape while nobody looks, freezes when looked at, and stands still when it stops", () => {
  const { own } = milanoLounge();
  const tape = { playing: false, fast: false };
  const all = { quarters: { tape } };
  const pose = () => [own.groot.body.rotation.z, own.groot.body.position.y, own.groot.arms[0].rotation.z, own.groot.arms[1].rotation.x, own.groot.head.rotation.x].map((v) => v.toFixed(6)).join(' ');
  const rest = pose();
  let t = 0;
  const run = (seconds, feet, parts = all) => {
    for (let i = 0; i < seconds * 30; i += 1) {
      t += 1 / 30;
      idle(t, own, { feet }, parts);
    }
  };
  run(1, MILANO_AWAY);
  assert.equal(pose(), rest, 'no tape, no dance');
  run(1, MILANO_AWAY, {});
  assert.equal(pose(), rest, 'no quarters built, no dance');
  tape.playing = true;
  run(1, MILANO_AWAY);
  const a = pose();
  run(0.2, MILANO_AWAY);
  assert.notEqual(pose(), a, 'he dances while nobody looks');
  const watching = milanoFacing([0.3, DECK, 1.2], GROOT_HEAD);
  run(0.1, watching);
  const frozen = pose();
  assert.notEqual(frozen, rest, 'caught mid-pose');
  run(1, watching);
  assert.equal(pose(), frozen, 'looked at, he holds still');
  run(0.2, MILANO_AWAY);
  assert.notEqual(pose(), frozen, 'and dances on once the view moves off');
  // The view's middle within ten degrees of him freezes him; beyond that it does not.
  const turned = (deg) => ({ ...watching, pitch: watching.pitch + (deg * Math.PI) / 180 });
  assert.ok(looksAt(turned(SHY * (180 / Math.PI) - 1), GROOT_HEAD));
  assert.ok(!looksAt(turned(SHY * (180 / Math.PI) + 1), GROOT_HEAD));
  // Winding on to the next track is no music to dance to.
  tape.fast = true;
  run(2, MILANO_AWAY);
  assert.equal(pose(), rest, 'winding, he winds down too');
  tape.fast = false;
  run(0.5, MILANO_AWAY);
  tape.playing = false;
  run(2, MILANO_AWAY);
  assert.equal(pose(), rest, 'the tape stopped, he winds down and stands still');
});

test('working Groot makes him blink twice', () => {
  const { own } = milanoLounge();
  let t = 0;
  idle((t += 0.1), own, {});
  milanoWork(own, 'deck-groot', { on: false, count: 0 });
  const seen = [];
  for (let i = 0; i < 20; i += 1) {
    idle((t += 1 / 30), own, {});
    seen.push(own.groot.eyes[0].scale.y < 1 ? 1 : 0);
  }
  assert.equal(seen.filter((v, i) => v && !seen[i - 1]).length, 2);
  assert.equal(own.groot.eyes[0].scale.y, 1, 'eyes open again');
});

test("the puzzle cube on the Milano's table turns through a fixed scramble: the same presses give the same cube", () => {
  const twist = (presses) => {
    const { own } = milanoLounge();
    const state = { on: false, count: 0 };
    let t = 0;
    for (let i = 0; i < presses; i += 1) {
      milanoWork(own, 'deck-cube', state);
      for (let k = 0; k < 6; k += 1) idle((t += 0.1), own, {});
    }
    for (let k = 0; k < 30; k += 1) idle((t += 0.1), own, {});
    return { faces: cubeFaces(own.cube), done: own.cube.done };
  };
  const solved = twist(0);
  const once = twist(5);
  assert.equal(once.done, 5);
  assert.deepEqual(twist(5).faces, once.faces);
  assert.notDeepEqual(once.faces, solved.faces);
  for (const face of Object.values(once.faces)) assert.equal(face.split(' ').length, 9);
});
