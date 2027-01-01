// The Iron Giant's own tests: the carry he boards the owner by, the shoulder they sit on, and the
// burn they fly in. The contract check over the whole stable is in ../ships.test.mjs.
//
//   node --test world/ships/irongiant/irongiant.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { missedJoins } from '../testkit.mjs';
import { PAD, RAISED, SPOT, SEAT, PALM_Y, SH_Y, TIP, KNUCKLE_Z, PORCH, PADS, HULL, TIMING, RIDE, EAT, SIDE, UPPER, FORE, HIP, WAIST, SKULL, S_MARK, HULL_BUDGET } from './plan.js';
import { PAINT, ACCENT } from './kit.js';
import { joints, pose, rest, palmTop, shoulderTop, blinkAt, elsewhere, riding, inShip } from './hull.js';
import * as giant from './giant.js';
import { travelled, sputnik, SECONDS } from './flight.js';

globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
const { default: irongiant } = await import('../irongiant.js');

const plan = irongiant.interior.plan;
const near = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// His right palm hanging at his side, standing at rest.
const HANG = palmTop(joints(), RIDE);
// The S on his chest, in the giant's coordinates as `b` is posed.
const markOf = (b) => inShip(b.waist, b.root, [S_MARK.at[0], S_MARK.at[1] - HIP - WAIST, S_MARK.at[2]]);

// The carry's room, built bare: the zones it is built into and what build() keeps.
function room() {
  const zones = { hand: new THREE.Group(), shoulder: new THREE.Group() };
  const own = giant.build({ scene: new THREE.Scene(), zones, mats: null });
  return { zones, own };
}

// Whether a porch block stands on (x, z).
function blockedOnPorch(x, z) {
  return PORCH.blocks.some((block) => (block.r !== undefined
    ? Math.hypot(x - block.at[0], z - block.at[1]) < block.r
    : Math.abs(x - block.at[0]) < block.half[0] && Math.abs(z - block.at[1]) < block.half[1]));
}

test('the fingers and the palm join, so the owner walks from the fingertips into his hand', () => {
  assert.deepEqual(missedJoins([
    ['knuckles', plan, PALM_Y, [PAD[0], KNUCKLE_Z + 0.3], [PAD[0], KNUCKLE_Z - 0.3]],
    ['fingertips to palm', plan, PALM_Y, [PAD[0], TIP.z - 0.3], [PAD[0], PAD[2]]],
  ]), []);
});

test('on the deck his fingers rise from the floor in steps the owner can climb, with nothing in the way', () => {
  let last = PORCH.floor(PAD[0], 9.5);
  assert.equal(last, 0);
  for (let z = 9.5; z >= PAD[2]; z -= 0.02) {
    const y = PORCH.floor(PAD[0], z);
    assert.ok(y - last <= plan.climb, `a step of ${(y - last).toFixed(2)} m at z ${z.toFixed(2)}`);
    assert.ok(!blockedOnPorch(PAD[0], z), `blocked at z ${z.toFixed(2)}`);
    last = y;
  }
  assert.ok(Math.abs(PORCH.floor(...PADS.hangar.at.filter((_, i) => i !== 1)) - PALM_Y) < 1e-9);
});

test('he is carried, not entered: both pads are his palm, and the room is the hull point for point', () => {
  assert.equal(irongiant.interior.entry, 'beam');
  assert.deepEqual(PADS.hangar.at, PADS.room.at);
  assert.deepEqual(HULL.ship, HULL.room);
  assert.deepEqual(plan.areas.map((area) => area.id), ['hand', 'shoulder']);
  assert.equal(irongiant.interior.beam.cut, 0.5);
});

test('his palm stays under the feet all the way up the lift and across to the shoulder', () => {
  const { own } = room();
  const b = joints();
  const lift = irongiant.interior.controls.find((control) => control.id === 'ig-lift').to;
  let t = 0;
  const feet = { x: PAD[0], y: PALM_Y, z: PAD[2] };
  const tick = () => {
    t += 1 / 30;
    giant.idle(t, own, { feet, phase: 'docked' });
    pose(b, own.state);
  };
  for (let i = 0; i < 120; i += 1) tick();
  assert.ok(near(palmTop(b, RIDE), PAD) < 0.03, 'his hand lies open on the deck under the owner');
  const legs = [[[PAD[0], PALM_Y, PAD[2]], lift.from], [lift.from, lift.at]];
  for (const [from, to] of legs) {
    for (let k = 0; k <= 1; k += 1 / 120) {
      [feet.x, feet.y, feet.z] = from.map((v, i) => v + (to[i] - v) * k);
      tick();
      if (own.state.palm?.w === 1 && feet.y < SH_Y - 0.05) {
        const palm = palmTop(b, RIDE);
        assert.ok(near(palm, [feet.x, feet.y, feet.z]) < 0.05, `palm ${palm.map((v) => v.toFixed(2))} under feet ${[feet.x, feet.y, feet.z].map((v) => v.toFixed(2))}`);
      }
    }
  }
  // On the shoulder, the hand drops to hang at his side.
  for (let i = 0; i < 150; i += 1) tick();
  assert.ok(near(palmTop(b, RIDE), HANG) < 0.05, `palm ${palmTop(b, RIDE).map((v) => v.toFixed(2))}, hanging ${HANG.map((v) => v.toFixed(2))}`);
});

test('the top of his right shoulder stays within 3 cm of where the owner sits, standing, glancing, nodding and flying', () => {
  const b = joints();
  const states = [
    { t: 0 },
    { t: 3.3, glance: true, eye: SEAT.eye },
    { t: 7.1, palm: { at: RAISED, w: 1 }, nod: 1, flare: 1 },
    { t: 2.0, fly: 0.5, burn: 0.6 },
    { t: 9.4, fly: 1, burn: 1 },
  ];
  for (const state of states) {
    pose(b, state);
    const top = shoulderTop(b, RIDE);
    assert.ok(near(top, SPOT) < 0.03, `${JSON.stringify(state)}: ${top.map((v) => v.toFixed(3))}`);
  }
});

test('nothing of him comes within 18 cm of the eye in the seat, standing or flying', () => {
  const g = new THREE.Group();
  const parts = irongiant.build(g, kit(ACCENT, PAINT));
  const eye = new THREE.Vector3(...SEAT.eye);
  const at = new THREE.Vector3();
  for (const state of [{ t: 1 }, { t: 1, palm: { at: RAISED, w: 1 } }, { t: 4, fly: 1, burn: 1 }]) {
    pose(parts, state);
    g.updateMatrixWorld(true);
    let nearest = Infinity;
    g.traverse((child) => {
      if (!child.isMesh || !child.visible) return;
      const points = child.geometry.attributes.position;
      for (let i = 0; i < points.count; i += 1) nearest = Math.min(nearest, at.fromBufferAttribute(points, i).applyMatrix4(child.matrixWorld).distanceTo(eye));
    });
    assert.ok(nearest > 0.18, `${nearest.toFixed(3)} m`);
  }
});

test('he stands again when the owner leaves him', () => {
  const craft = new THREE.Group();
  const parts = irongiant.build(craft, kit(ACCENT, PAINT));
  const cabin = new THREE.Group();
  craft.add(cabin);
  irongiant.cockpit(cabin, kit(ACCENT, PAINT), parts);
  pose(parts, { kneel: 1, palm: { at: PAD, w: 1 } });
  cabin.removeFromParent();
  const b = joints();
  rest(b);
  assert.ok(near(palmTop(parts, RIDE), palmTop(b, RIDE)) < 1e-6);
});

test('his eyes blink on a fixed table: once at the end of each gap and twice after the fourth', () => {
  const cycle = TIMING.blinks.reduce((sum, gap) => sum + gap, 0);
  let blinks = 0;
  let shut = false;
  for (let t = 0; t < cycle; t += 0.005) {
    const now = blinkAt(t) > 0.5;
    if (now && !shut) blinks += 1;
    shut = now;
  }
  assert.equal(blinks, TIMING.blinks.length + 1);
  assert.equal(blinkAt(12.345), blinkAt(12.345 + cycle));
});

test('the burn only ever goes forward, and passes Sputnik once', () => {
  for (const seconds of [SECONDS.out, SECONDS.home]) {
    let last = -1;
    for (let p = 0; p <= 1; p += 0.01) {
      const gone = travelled(p, seconds);
      assert.ok(gone >= last);
      last = gone;
    }
  }
  for (const outbound of [true, false]) {
    let passes = 0;
    let seen = false;
    for (let p = 0; p <= 1; p += 0.005) {
      const now = sputnik(p, outbound).near;
      if (now && !seen) passes += 1;
      seen = now;
    }
    assert.equal(passes, 1);
  }
});

test('the burn starts at rest, and Sputnik is near only from p 0.30 to 0.55, 18 m off the right, from ahead going out and from behind coming home', () => {
  assert.equal(travelled(0, SECONDS.out), 0);
  const eye = [-SEAT.eye[0], SEAT.eye[1], -SEAT.eye[2]];
  for (const outbound of [true, false]) {
    let closest = Infinity;
    let side = 0;
    for (let p = 0; p <= 1.0001; p += 0.0025) {
      const pass = sputnik(p, outbound);
      if (p < 0.299 || p > 0.551) assert.equal(pass.near, false, `p ${p.toFixed(3)}`);
      if (!pass.near) continue;
      const off = pass.at.map((v, i) => v - eye[i]);
      const d = Math.hypot(...off);
      if (d < closest) {
        closest = d;
        side = off[0];
      }
    }
    assert.ok(Math.abs(closest - 18) < 0.5, `it comes within ${closest.toFixed(2)} m`);
    assert.ok(side > 17, 'it passes on the right, the burn\'s +x');
    const start = sputnik(0.3001, outbound).at[2] - eye[2];
    assert.ok(outbound ? start < -30 : start > 20, `it starts ${start.toFixed(1)} m along z`);
    assert.ok(sputnik(0.3001, outbound).seen < 0.05 && sputnik(0.5499, outbound).seen < 0.05, 'it fades in and out');
  }
});

test('his face is pointed at from the seat although nothing of it is drawn', () => {
  const { zones } = room();
  const shoulder = zones.shoulder;
  shoulder.updateMatrixWorld(true);
  const face = shoulder.getObjectByName('ig-face');
  face.traverse((child) => child.isMesh && assert.equal(child.material.visible, false));
  const to = new THREE.Vector3().setFromMatrixPosition(face.children[0].matrixWorld);
  const from = new THREE.Vector3(...SEAT.eye);
  const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, 3.4);
  assert.ok(ray.intersectObject(face, true).length > 0, `the face is ${from.distanceTo(to).toFixed(2)} m off`);
});

// ---- the scrap heap (scrap.js) ----
const scrap = await import('./scrap.js');
const { reachOf, frameOf } = await import('./hull.js');
const { PIECES, GRAB, mealOf } = await import('./plan.js');

// The whole Giant with his carry built, the owner standing on his shoulder, ticked at 30 frames a
// second through the ship's own idle, and the heap clicked through its control as cabin.js does.
function onShoulder() {
  const craft = new THREE.Group();
  const parts = irongiant.build(craft, kit(ACCENT, PAINT));
  const scene = new THREE.Scene();
  const inner = irongiant.interior.build(scene, kit(ACCENT, PAINT));
  const control = irongiant.interior.controls.find((entry) => entry.id === 'ig-scrap');
  const worked = { on: false, count: 0 };
  const drive = { phase: 'docked', feet: { x: SPOT[0], y: SPOT[1], z: SPOT[2] } };
  let t = 50;
  const tick = (each) => {
    t += 1 / 30;
    irongiant.idle(t, parts, {}, inner, drive);
    craft.updateMatrixWorld(true);
    each?.(inner.scrap.eat?.p ?? null);
  };
  const click = () => {
    worked.on = !worked.on;
    worked.count += 1;
    control.move(0, inner, worked);
  };
  for (let i = 0; i < 30; i += 1) tick();
  const skip = (seconds) => {
    t += seconds;
  };
  return { craft, parts, scene, inner, control, drive, tick, click, skip };
}
const inHand = (parts, piece) => piece.parent === parts.root;
const heapShows = (parts) => parts.pieces.heap.map((piece) => (piece.visible && !inHand(parts, piece) ? 1 : 0)).join('');

test('each click on the heap feeds him the next piece of scrap, a whole car first, and the seventh finds all six back', () => {
  const { parts, tick, click } = onShoulder();
  assert.equal(PIECES[0].id, 'car');
  const eaten = [];
  for (let n = 1; n <= 7; n += 1) {
    click();
    const held = new Set();
    let reach = 0;
    for (let i = 0; i < Math.ceil(TIMING.eat * 30) + 15; i += 1) {
      tick((p) => {
        parts.pieces.heap.forEach((piece, k) => piece.visible && inHand(parts, piece) && held.add(k));
        if (p !== null) reach = Math.max(reach, reachOf(parts, EAT, new THREE.Vector3().setFromMatrixPosition(frameOf(parts.arms[EAT].wrist, parts.root)).toArray()));
      });
    }
    assert.equal(held.size, 1, `click ${n} puts one piece in his hand`);
    eaten.push(PIECES[[...held][0]].id);
    assert.ok(reach > 0.8 * (UPPER + FORE) && reach <= UPPER + FORE + 0.01, `click ${n}: his arm reaches ${reach.toFixed(2)} m`);
    const left = (n - 1) % PIECES.length + 1;
    assert.equal(heapShows(parts), '0'.repeat(left) + '1'.repeat(PIECES.length - left), `after click ${n}`);
    assert.ok(parts.pieces.heap.every((piece) => !inHand(parts, piece)), `after click ${n} nothing is left in his hand`);
  }
  assert.deepEqual(eaten, [...PIECES.map((piece) => piece.id), 'car']);
});

test('the car leaves the heap as his hand closes, goes in three bites nose first, and he is pleased after', () => {
  const { parts, tick, click } = onShoulder();
  click();
  const { bites, done } = mealOf(0);
  const car = parts.pieces.heap[0];
  const { from } = car.userData;
  let narrowed = false;
  let flew = 0;
  const wide = bites.map(() => 0);
  for (let i = 0; i < Math.ceil(TIMING.eat * 30) + 5; i += 1) {
    tick((p) => {
      if (p === null) return;
      assert.equal(car.visible && !inHand(parts, car), p < GRAB, `on the heap at ${p.toFixed(2)} s`);
      assert.equal(car.visible && inHand(parts, car), p >= GRAB && p < bites[2], `in his hand at ${p.toFixed(2)} s`);
      if (inHand(parts, car)) assert.equal(car.geometry.drawRange.start, from[bites.filter((bite) => p >= bite).length], `bitten at ${p.toFixed(2)} s`);
      bites.forEach((bite, k) => {
        if (p > bite - 0.3 && p < bite) wide[k] = Math.max(wide[k], parts.jaw.rotation.x);
        if (p > bite + 0.1 && p < bite + 0.3 && parts.crumbs.visible) flew |= 1 << k;
      });
      if (p > bites[2] + 2.2 && p < done && parts.lids.length) narrowed ||= parts.lids.every((lid) => lid.userData.shut > 0.25);
    });
  }
  assert.ok(wide.every((jaw) => jaw > 0.5 && jaw <= 0.55 + 1e-9), `jaw ${wide.map((jaw) => jaw.toFixed(2))}`);
  assert.equal(flew, 7, 'bits fly off at every bite');
  assert.equal(parts.crumbs.visible, false);
  assert.equal(car.geometry.drawRange.start, 0, 'the car is whole again for the heap');
  if (parts.lids.length) assert.ok(narrowed, 'his eyes narrow, pleased');
});

test('while he eats, the shoulder under the owner stays within 3 cm and nothing of him comes within 18 cm of the seat', () => {
  const { craft, parts, tick, click } = onShoulder();
  const eye = new THREE.Vector3(...SEAT.eye);
  const at = new THREE.Vector3();
  click();
  let frame = 0;
  for (let i = 0; i < Math.ceil(TIMING.eat * 30); i += 1) {
    tick((p) => {
      if (p === null) return;
      assert.ok(near(shoulderTop(parts, RIDE), SPOT) < 0.03, `the shoulder at ${p.toFixed(2)} s`);
      frame += 1;
      if (frame % 6) return;
      let nearest = Infinity;
      craft.traverse((child) => {
        if (!child.isMesh || !child.visible) return;
        const points = child.geometry.attributes.position;
        for (let k = child.geometry.drawRange.start; k < points.count; k += 1) nearest = Math.min(nearest, at.fromBufferAttribute(points, k).applyMatrix4(child.matrixWorld).distanceTo(eye));
      });
      assert.ok(nearest > 0.18, `${nearest.toFixed(3)} m at ${p.toFixed(2)} s`);
    });
  }
});

test('the heap is pointed at from his shoulder through an undrawn disc on the line from the eye to its top, standing or seated', () => {
  const { scene, control, inner, tick } = onShoulder();
  assert.equal(control.act, undefined);
  assert.equal(control.seconds, TIMING.eat);
  const disc = scene.getObjectByName('ig-heap');
  assert.equal(disc.material.visible, false);
  assert.equal(disc.parent.userData.zone, 'shoulder');
  const top = new THREE.Vector3(...scrap.TOP);
  const sit = irongiant.interior.controls.find((entry) => entry.id === 'ig-shoulder');
  for (const [label, eye] of [['standing', [SPOT[0], SPOT[1] + 1.7, SPOT[2]]], ['seated', SEAT.eye]]) {
    if (label === 'seated') sit.move(0, inner, { count: 1 });
    tick();
    scene.updateMatrixWorld(true);
    assert.deepEqual(inner.giant.state.eye, eye, label);
    const from = new THREE.Vector3(...eye);
    const way = top.clone().sub(from).normalize();
    const at = new THREE.Vector3().setFromMatrixPosition(disc.matrixWorld);
    assert.ok(new THREE.Ray(from, way).distanceToPoint(at) < 0.01, label);
    assert.ok(from.distanceTo(at) + disc.scale.x < 3.4, `${label}: all of it within reach`);
    assert.ok(new THREE.Raycaster(from, way, 0, 3.4).intersectObject(disc).length > 0, `${label}: a click toward the heap strikes the disc`);
  }
});

test('a stall in the page while he eats does not put the eaten scrap back on the heap', () => {
  const { parts, tick, click, skip, inner } = onShoulder();
  click();
  for (let i = 0; i < 100; i += 1) tick();
  skip(2.5);                                          // no picture for 2.5 s, as when the tab is away
  tick();
  assert.equal(inner.scrap.fed, 1);
  assert.ok(inner.scrap.eat, 'he is still eating');
  assert.equal(heapShows(parts)[0], '0', 'the car is not back on the heap');
});

test('the heap cannot be pointed at while he eats, nor once he has left his berth', () => {
  const { inner, drive, tick, click } = onShoulder();
  assert.equal(inner.scrap.target.visible, true);
  click();
  tick();
  assert.equal(inner.scrap.target.visible, false);
  for (let i = 0; i < Math.ceil(TIMING.eat * 30) + 2; i += 1) tick();
  assert.equal(inner.scrap.target.visible, true);
  for (const phase of ['lift', 'jump', 'drop', 'orbit', 'land']) {
    drive.phase = phase;
    tick();
    assert.equal(inner.scrap.target.visible, false, phase);
  }
  drive.phase = 'docked';
  tick();
  assert.equal(inner.scrap.target.visible, true);
});

// ---- the hull (hull.js) ----

test('every piece of scrap on top of the heap lies on the junk under it, none of it in the air', () => {
  const craft = new THREE.Group();
  const parts = irongiant.build(craft, kit(ACCENT, PAINT));
  craft.updateMatrixWorld(true);
  const yard = parts.pieces.heap[0].parent;
  const junk = [];
  yard.traverse((child) => child.isMesh && !parts.pieces.heap.includes(child) && junk.push(child));
  const down = new THREE.Vector3(0, -1, 0);
  for (const piece of parts.pieces.heap) {
    const points = piece.geometry.attributes.position;
    const low = new THREE.Vector3(0, Infinity, 0);
    const at = new THREE.Vector3();
    for (let i = 0; i < points.count; i += 1) if (at.fromBufferAttribute(points, i).applyMatrix4(piece.matrixWorld).y < low.y) low.copy(at);
    const hit = new THREE.Raycaster(low.clone().add(new THREE.Vector3(0, 0.3, 0)), down).intersectObjects(junk, false)[0];
    assert.ok(hit, `${piece.name}: nothing under it`);
    assert.ok(Math.abs(low.y - hit.point.y) < 0.06, `${piece.name}: ${(low.y - hit.point.y).toFixed(2)} m over the junk under it`);
  }
});

test('showing off the S, his hand comes up open beside it without covering it, and the shoulder under the owner stays within 3 cm', () => {
  const craft = new THREE.Group();
  const parts = irongiant.build(craft, kit(ACCENT, PAINT));
  const eye = new THREE.Vector3(...SEAT.eye);
  const at = new THREE.Vector3();
  for (let p = 0; p <= TIMING.chest + 1e-9; p += 0.2) {
    pose(parts, { t: 30 + p, chest: p, eye: SEAT.eye });
    craft.updateMatrixWorld(true);
    assert.ok(near(shoulderTop(parts, RIDE), SPOT) < 0.03, `the shoulder at ${p.toFixed(1)} s`);
    const mark = markOf(parts);
    if (p >= 1.4 && p <= 3.4) {
      const palm = palmTop(parts, EAT);
      assert.ok(near(palm, mark) < 1.6, `his palm is ${near(palm, mark).toFixed(2)} m off the S at ${p.toFixed(1)} s`);
      assert.ok(SIDE[EAT] * (palm[0] - mark[0]) > S_MARK.ring, `his palm at x ${palm[0].toFixed(2)} is clear of the S on his left`);
    }
    let nearest = Infinity;
    craft.traverse((child) => {
      if (!child.isMesh || !child.visible) return;
      const points = child.geometry.attributes.position;
      for (let i = 0; i < points.count; i += 1) nearest = Math.min(nearest, at.fromBufferAttribute(points, i).applyMatrix4(child.matrixWorld).distanceTo(eye));
    });
    assert.ok(nearest > 0.18, `${nearest.toFixed(3)} m at ${p.toFixed(1)} s`);
  }
});

test('at rest nothing of him or his heap reaches under the deck, and he stands 50 ft to the crown', () => {
  const craft = new THREE.Group();
  const parts = irongiant.build(craft, kit(ACCENT, PAINT));
  rest(parts);
  craft.updateMatrixWorld(true);
  let low = Infinity;
  craft.traverse((child) => {
    if (!child.geometry) return;
    low = Math.min(low, new THREE.Box3().setFromObject(child).min.y);
  });
  assert.ok(low > -0.005, `${low.toFixed(3)} m`);
  const crown = new THREE.Box3();
  parts.head.updateWorldMatrix(true, true);
  parts.head.traverse((child) => child.isMesh && crown.expandByObject(child));
  assert.ok(Math.abs(crown.max.y - 15.24) < 0.08, `the crown at ${crown.max.y.toFixed(2)} m`);
});

// ---- the carry (giant.js) ----

// What the carry works out frame by frame with the owner's feet at `feet`, from `from` to `to`
// seconds, as the cabin calls it: about thirty times a second.
function carryFor(own, feet, from, to, drive = {}) {
  for (let t = from; t <= to + 1e-9; t += 1 / 30) giant.idle(t, own, { feet, phase: 'docked', ...drive });
}
const control = (id) => giant.controls.find((entry) => entry.id === id);

test('the S on his chest is pointed at from his shoulder through an undrawn disc on the line from the seat to it', () => {
  const { zones } = room();
  zones.shoulder.updateMatrixWorld(true);
  const disc = zones.shoulder.getObjectByName('ig-s');
  assert.equal(disc.material.visible, false);
  const b = joints();
  const mark = new THREE.Vector3(...markOf(b));
  const from = new THREE.Vector3(...SEAT.eye);
  const way = mark.clone().sub(from).normalize();
  const at = new THREE.Vector3().setFromMatrixPosition(disc.matrixWorld);
  assert.ok(new THREE.Ray(from, way).distanceToPoint(at) < 0.05);
  assert.ok(from.distanceTo(at) < 3.4);
  assert.ok(new THREE.Raycaster(from, way, 0, 3.4).intersectObject(disc).length > 0);
  assert.equal(control('ig-chest').act, undefined);
  assert.equal(control('ig-chest').part, 'ig-s');
});

test('worked once, his left hand is held up by the S for 4.6 s, and a click while it lies there does not start it again', () => {
  const { own } = room();
  const feet = { x: SPOT[0], y: SPOT[1], z: SPOT[2] };
  carryFor(own, feet, 0, 2);
  control('ig-chest').move(0, own, { count: 1 });
  carryFor(own, feet, 2.04, 4.0);
  assert.ok(Math.abs(own.state.chest - 2.0) < 0.1, `${own.state.chest}`);
  control('ig-chest').move(0, own, { count: 2 });
  carryFor(own, feet, 4.04, 6.4);
  assert.ok(own.state.chest > 4.2 && own.state.chest < TIMING.chest, `${own.state.chest}`);
  carryFor(own, feet, 6.44, 7.0);
  assert.equal(own.state.chest, undefined);
  // Not in flight: he does not stop flying to lay a hand on it, and nothing is there to point at.
  control('ig-chest').move(0, own, { count: 3 });
  carryFor(own, feet, 7.04, 8.0, { phase: 'orbit', flight: 1 });
  assert.equal(own.state.chest, undefined);
  assert.equal(own.near.mark.visible, false);
});

test('as the owner sits on his shoulder he glances round at them once, at the seat', () => {
  const { own } = room();
  const feet = { x: SPOT[0], y: SPOT[1], z: SPOT[2] };
  carryFor(own, feet, 0, 2);
  assert.equal(own.state.watch, 0);
  control('ig-shoulder').move(0, own, { count: 1 });
  carryFor(own, feet, 2.04, 3.2);
  assert.ok(own.state.watch > 0.8, `${own.state.watch}`);
  assert.deepEqual(own.state.eye, SEAT.eye);
  carryFor(own, feet, 3.24, 6.0);
  assert.equal(own.state.watch, 0);
  // Standing up moves the feet: the eye is theirs again.
  feet.x += 0.2;
  carryFor(own, feet, 6.04, 6.2);
  assert.deepEqual(own.state.eye, [feet.x, feet.y + 1.7, feet.z]);
});

test('seated on his right shoulder the view runs past his jaw, with his right eye at the left edge of it', () => {
  const { seat } = control('ig-shoulder');
  const b = joints();
  const eye = new THREE.Vector3(...inShip(b.head, b.root, [SIDE[RIDE] * SKULL.eyes.x, SKULL.eyes.y, SKULL.eyes.z]));
  const ahead = Math.atan2(seat.look[0] - seat.eye[0], seat.look[2] - seat.eye[2]);
  const toward = Math.atan2(eye.x - seat.eye[0], eye.z - seat.eye[2]);
  const off = toward - ahead;                         // positive: to the left of the middle, facing +z
  const half = Math.atan(Math.tan((62 / 2) * (Math.PI / 180)) * (1280 / 800));
  assert.ok(off > 0.4 && off < half - 0.05, `his eye is ${(off * 180 / Math.PI).toFixed(0)} degrees left of the middle, the edge at ${(half * 180 / Math.PI).toFixed(0)}`);
});

test('a stall in the page leaves him as he was, and only a new visit starts him afresh', () => {
  const { own } = room();
  const feet = { x: PAD[0], y: PAD[1], z: PAD[2] };
  giant.follow(own, null, { riders: [] });
  carryFor(own, feet, 0, 4);
  own.inside = true;
  carryFor(own, feet, 4.04, 6);
  assert.equal(own.kneel, 1);
  assert.ok(own.grip > 0.95);
  carryFor(own, feet, 9, 9.2);
  assert.equal(own.kneel, 1, 'after a 3 s stall');
  assert.ok(own.grip > 0.95, 'after a 3 s stall');
  giant.follow(own, null, { riders: [] });
  carryFor(own, { x: PORCH.stand[0], y: 0, z: PORCH.stand[2] }, 30, 30.5);
  assert.ok(own.kneel < 0.3, `${own.kneel}`);
  assert.equal(own.inside, false);
});

// ---- what the judges found ----
const { live } = await import('./flight.js');
const { FINGERS, THUMB } = await import('./plan.js');
const { DENT } = await import('./hull.js');
const { bullet } = await import('./head.js');

test('each of his hands has three thick fingers and a thumb, each a third of a metre across', () => {
  assert.equal(FINGERS.length, 3);
  assert.ok(FINGERS.every(([, , , r]) => r >= 0.15));
  const b = joints();
  for (const key of ['left', 'right']) {
    assert.equal(b.arms[key].fingers.length, 3);
    assert.ok(b.arms[key].thumb.base);
  }
  assert.ok(THUMB[2] >= 0.15);
});

test('the dent is a shallow dish 6 to 8 cm deep and at most 0.4 m across, high and back on his left, in fine cells, and nowhere else', () => {
  const craft = new THREE.Group();
  irongiant.build(craft, kit(ACCENT, PAINT));
  const dome = craft.getObjectByName('ig-crown');
  const points = dome.geometry.attributes.position;
  const v = new THREE.Vector3();
  let deepest = 0;
  let where = null;
  let elsewhere = 0;
  let inside = 0;
  const span = new THREE.Box3();
  for (let i = 0; i < points.count; i += 1) {
    v.fromBufferAttribute(points, i);
    const [rx, rz] = bullet(v.y);
    if (rx === 0) continue;
    const ratio = Math.hypot(v.x / rx, v.z / rz);
    const edge = 1 / Math.hypot(v.x / rx / Math.hypot(v.x, v.z), v.z / rz / Math.hypot(v.x, v.z));   // the dome's radius at this bearing
    const sunk = (1 - ratio) * edge;
    if (sunk > deepest) {
      deepest = sunk;
      where = v.clone();
    }
    if (sunk > 0.002) {
      inside += 1;
      span.expandByPoint(v);
    } else if (v.distanceTo(DENT.at) > DENT.wide * 1.1) {
      elsewhere = Math.max(elsewhere, Math.abs(sunk));
    }
  }
  assert.ok(deepest > 0.06 && deepest < 0.08, `the dent goes ${(deepest * 100).toFixed(1)} cm in`);
  assert.ok(where.x > 0.2 && where.y > 0.3, 'on his left (+x), up on the dome');
  assert.ok(where.z < 0, 'round toward the back, so it is not seen from straight in front');
  assert.ok(span.getSize(new THREE.Vector3()).length() <= 0.55, 'a dish at most 0.4 m across');
  assert.ok(elsewhere < 0.002, 'the rest of the dome is round');
  assert.ok(inside >= 20, `the dish is drawn in ${inside} points`);
});

test('standing up by Esc is seen, so the next click on the shoulder sits the owner again and he glances round', () => {
  const { own } = room();
  const feet = { x: SPOT[0], y: SPOT[1], z: SPOT[2], yaw: Math.PI, pitch: -0.9 };
  carryFor(own, feet, 0, 2);
  control('ig-shoulder').move(0, own, { count: 1 });
  carryFor(own, feet, 2.04, 2.5);
  assert.ok(own.seated);
  // Esc: the cabin puts the feet back at the seat's stand, level.
  feet.pitch = 0;
  carryFor(own, feet, 2.54, 6);
  assert.equal(own.seated, null);
  assert.deepEqual(own.state.eye, [feet.x, feet.y + 1.7, feet.z]);
  control('ig-shoulder').move(0, own, { count: 2 });
  carryFor(own, feet, 6.04, 7.2);
  assert.ok(own.seated, 'the click sat them down');
  assert.ok(own.state.watch > 0.8, 'and he glanced round');
});

test('in flight he does not glance, and the Giant in the burn is posed from the same state as the hull', async () => {
  const { own } = room();
  const feet = { x: SPOT[0], y: SPOT[1], z: SPOT[2] };
  carryFor(own, feet, 0, 11.5, { phase: 'jump', flight: 1 });
  assert.equal(own.state.glance, false);
  assert.equal(own.state.fly, 1);
  const { create } = await import('./flight.js');
  live.state = own.state;
  const burn = create({ outbound: true });
  burn.frame(0.5, null);
  const hull = joints();
  pose(hull, { ...own.state, fly: 1, burn: 1, watch: 0, glance: false, space: 1 });
  const giant = burn.scene.children.find((child) => child.rotation.y === Math.PI);
  const head = giant.getObjectByProperty('isGroup', true);
  assert.ok(head);
  let rider = null;
  giant.traverse((child) => {
    if (child.isGroup && child.rotation.order === 'YXZ') rider = child;
  });
  assert.ok(Math.abs(rider.rotation.y - hull.head.rotation.y) < 1e-9 && Math.abs(rider.rotation.x - hull.head.rotation.x) < 1e-9, 'his head turned the same');
  burn.dispose();
  live.state = null;
});

test('the room draws nothing over the hull and lights nothing: all of him seen is the hull', () => {
  const { zones } = room();
  for (const zone of Object.values(zones)) {
    zone.traverse((child) => {
      assert.ok(!child.isLight, `no light in zone ${zone.name}`);
      if (child.isMesh && !child.userData.outside) assert.equal(child.material.visible, false, `${child.name || 'a mesh'} is not drawn`);
    });
  }
});

test('every rivet head on him is round: rows of them on his palms, cuff, head, chest, knees and the backs of his hands', () => {
  const craft = new THREE.Group();
  const b = irongiant.build(craft, kit(ACCENT, PAINT));
  const ride = b.arms[RIDE];
  const rivets = (joint) => joint.userData.steel.children.filter((child) => child.isMesh && child.userData.paint === 'rivet');
  for (const [what, joint] of [['left palm', b.arms.left.wrist], ['right palm', b.arms.right.wrist], ['right cuff', ride.elbow], ['head', b.head], ['left knee', b.legs.left.knee], ['right knee', b.legs.right.knee]]) {
    assert.ok(rivets(joint).length, `${what} has round heads`);
  }
  assert.ok(b.chest.children.some((child) => child.isMesh && child.userData.paint === 'rivet'), 'round heads in rows over the front of the chest');
});

test('the last joint of every finger is a closed shell, so no crack opens at its tip or where it bends', () => {
  const craft = new THREE.Group();
  const b = irongiant.build(craft, kit(ACCENT, PAINT));
  for (const key of ['left', 'right']) {
    const arm = b.arms[key];
    for (const joint of [...arm.fingers.map((finger) => finger.tip), arm.thumb.tip]) {
      const shells = joint.userData.steel.children.filter((child) => child.isMesh && child.userData.paint === 'hull');
      assert.equal(shells.length, 1, `${key}: the last joint is one shell`);
      const shape = shells[0].geometry;
      const at = shape.attributes.position;
      const index = shape.index ? shape.index.array : [...Array(at.count).keys()];
      const edges = new Map();
      const keyOf = (i) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 1e4)).join(',');
      for (let t = 0; t < index.length; t += 3) {
        for (const [i, j] of [[index[t], index[t + 1]], [index[t + 1], index[t + 2]], [index[t + 2], index[t]]]) {
          const edge = [keyOf(i), keyOf(j)].sort().join('|');
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      const open = [...edges.values()].filter((n) => n !== 2).length;
      assert.equal(open, 0, `${key}: ${open} edges of the last joint are open`);
    }
  }
});

test('the Giant drawn at the planet is the one built while the owner rides this one, and no other Giant is posed from it', () => {
  const hangar = new THREE.Scene();
  const planet = new THREE.Scene();
  const podium = new THREE.Scene();
  const make = (scene) => {
    const craft = new THREE.Group();
    scene.add(craft);
    return irongiant.build(craft, kit(ACCENT, PAINT));
  };
  riding(null);
  const ridden = make(hangar);
  const other = make(hangar);
  const shown = make(podium);
  riding(ridden);
  const orbit = make(planet);
  const berthed = make(hangar);
  const found = elsewhere(ridden);
  assert.ok(found.length === 1 && found[0] === orbit, `${found.length} found`);
  assert.equal(elsewhere(other).length, 0);
  assert.ok(!elsewhere(ridden).includes(shown) && !elsewhere(ridden).includes(berthed));
  // Once the owner leaves, a Giant built after is nobody's.
  riding(null);
  const later = make(planet);
  assert.ok(!elsewhere(ridden).includes(later));
  planet.clear();
  assert.equal(elsewhere(ridden).length, 0);
});

test('away from the hangar his steel takes a soft light from the sky round him, brighter above; on his berth no sky, only the fill that lifts his paint to the film\'s lit colour', () => {
  riding(null);
  const berthed = irongiant.build(new THREE.Group(), kit(ACCENT, PAINT));
  for (const metal of berthed.steel) assert.equal(metal.envMap ?? null, null, 'no sky on the berth');
  riding(berthed);
  const away = irongiant.build(new THREE.Group(), kit(ACCENT, PAINT));
  riding(null);
  pose(away, { t: 1 });
  for (const metal of away.steel) {
    assert.ok(metal.envMap?.isTexture, 'the sky is there');
    assert.equal(metal.envMapIntensity, 0);
    assert.ok(metal.emissive.r >= metal.color.r * 0.25 && metal.emissive.r <= metal.color.r * 0.8, 'on the berth his steel keeps its fill, low enough to leave him a shade side');
  }
  pose(away, { t: 1, space: 1, fly: 1, burn: 0.35 });
  for (const metal of away.steel) {
    assert.ok(metal.envMapIntensity > 0.5);
    assert.ok(metal.emissive.r <= metal.color.r * 0.15 + 0.03, 'less light of its own than the sky gives');
  }
});

test('held in his palm on the deck the first time, the owner is shown the S once, where it faces them', () => {
  const { own } = room();
  const feet = { x: PAD[0], y: PAD[1], z: PAD[2] };
  carryFor(own, feet, 0, 0.5);
  assert.equal(own.state.chest, undefined);
  irongiant.interior.beam.frame(1, { room: { giant: own }, done: true, where: 'room' });
  carryFor(own, feet, 0.54, 1.5);
  assert.ok(own.state.chest > 0.4 && own.state.chest < 0.8, `${own.state.chest}`);
  let again = false;
  carryFor(own, feet, 1.54, 6.0);
  assert.equal(own.state.chest, undefined);
  for (let t = 6.04; t <= 14; t += 1 / 30) {
    giant.idle(t, own, { feet, phase: 'docked' });
    again ||= own.state.chest !== undefined;
  }
  assert.ok(!again, 'once a visit');
  // Kneeling with his hand on the deck, most of the S is in sight from the palm.
  const craft = new THREE.Group();
  const b = irongiant.build(craft, kit(ACCENT, PAINT), { yard: false });
  const eye = new THREE.Vector3(PAD[0], PAD[1] + 1.7, PAD[2]);
  pose(b, { t: 2, kneel: 1, palm: { at: PAD, w: 1 }, eye: eye.toArray(), watch: 1, chest: 2 });
  craft.updateMatrixWorld(true);
  const mark = craft.getObjectByName('ig-s-mark');
  const solid = [];
  craft.traverse((child) => {
    if (child.isMesh && child.visible) solid.push(child);
  });
  const corners = mark.geometry.attributes.position;
  const order = mark.geometry.index ? mark.geometry.index.array : [...Array(corners.count).keys()];
  let seen = 0;
  let all = 0;
  // The middle of each triangle of the letter's face, the side of it turned to the eye: a sight
  // line to a corner of the face grazes its edge, and meets it or not by rounding alone.
  const corner = (k) => new THREE.Vector3().fromBufferAttribute(corners, order[k]).applyMatrix4(mark.matrixWorld);
  for (let k = 0; k < order.length; k += 3) {
    const [p, q, r] = [corner(k), corner(k + 1), corner(k + 2)];
    const facing = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(r, p));
    if (facing.lengthSq() < 1e-12 || facing.dot(new THREE.Vector3().subVectors(eye, p)) <= 0) continue;
    const point = p.add(q).add(r).multiplyScalar(1 / 3);
    const way = point.clone().sub(eye);
    const hit = new THREE.Raycaster(eye, way.clone().normalize(), 0, way.length() + 0.05).intersectObjects(solid, false)[0];
    all += 1;
    if (hit?.object === mark) seen += 1;
  }
  assert.ok(seen / all > 0.6, `${seen} of ${all}`);
});

// ---- the parts he is built from (design.md) ----

test('the parts\' shares of the hull\'s triangles add up to no more than the contract allows', () => {
  const total = Object.values(HULL_BUDGET).reduce((sum, most) => sum + most, 0);
  assert.ok(total <= 40000, `${total}`);
});

test('each part of him keeps to its share of the hull\'s triangles', () => {
  const parts = irongiant.build(new THREE.Group(), kit(ACCENT, PAINT));
  for (const [name, most] of Object.entries(HULL_BUDGET)) {
    assert.ok(parts.spent[name] <= most, `${name}: ${parts.spent[name]} of ${most}`);
  }
});

// ---- the motion (pose.js) ----

test('kneeling, his right palm lies within 3 cm of the pad on the deck, and his face is lowered toward it', () => {
  const b = joints();
  pose(b, { kneel: 1, palm: { at: PAD, w: 1 } });
  assert.ok(near(palmTop(b, RIDE), PAD) < 0.03, `palm ${palmTop(b, RIDE).map((v) => v.toFixed(3))}`);
  const head = inShip(b.head, b.root, [0, 0, 0]);
  assert.ok(head[1] < 5.0, `his head is ${head[1].toFixed(2)} m up kneeling`);
});

test('in flight he is level and head first: the left fist ahead, the right arm by his side, the legs trailing, the head looking ahead', () => {
  const b = joints();
  pose(b, { fly: 1, burn: 1 });
  const at = (joint, point = [0, 0, 0]) => inShip(joint, b.root, point);
  const fist = palmTop(b, EAT);
  const shoulder = at(b.arms[EAT].shoulder);
  assert.ok(fist[2] - shoulder[2] > 4.5 && Math.abs(fist[1] - shoulder[1]) < 1.0, `fist ${fist.map((v) => v.toFixed(2))} from shoulder ${shoulder.map((v) => v.toFixed(2))}`);
  const side = palmTop(b, RIDE);
  assert.ok(side[2] < at(b.arms[RIDE].shoulder)[2] - 4 && Math.abs(side[1] - at(b.arms[RIDE].shoulder)[1]) < 1.0, `right palm ${side.map((v) => v.toFixed(2))}`);
  for (const key of [RIDE, EAT]) {
    const ankle = at(b.legs[key].ankle);
    assert.ok(ankle[2] < -9 && Math.abs(ankle[1] - SH_Y) < 1.5, `ankle ${ankle.map((v) => v.toFixed(2))}`);
  }
  const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(b.head.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(ahead.z > 0.9, `the head looks ${ahead.toArray().map((v) => v.toFixed(2))}`);
});

test('the jaw drops when he reacts, and never past 0.32; the head cocks to one side on a glance and a nod', () => {
  const b = joints();
  pose(b, { t: 1, nod: 1, flare: 1, glance: true, eye: SEAT.eye });
  assert.ok(b.jaw.rotation.x > 0.1 && b.jaw.rotation.x <= SKULL.jaw.open + 1e-9, `jaw ${b.jaw.rotation.x}`);
  assert.equal(b.head.rotation.order, 'YXZ');
  assert.ok(Math.abs(b.head.rotation.z) > 0.05, `head roll ${b.head.rotation.z}`);
  pose(b, { t: 1 });
  assert.ok(Math.abs(b.head.rotation.z) < 1e-6 && b.jaw.rotation.x === 0);
});

test('eating, the car comes nose first to his mouth, held out to his left clear of his face, and goes back whole if he stops', () => {
  const b = irongiant.build(new THREE.Group(), kit(ACCENT, PAINT));
  const car = b.pieces.heap[0];
  const { bites } = mealOf(0);
  pose(b, { eat: { n: 0, p: bites[0] - 0.05 }, eaten: 1 });
  b.root.updateMatrixWorld(true);
  const nose = car.localToWorld(new THREE.Vector3(0, 0, 1.45));
  const tail = car.localToWorld(new THREE.Vector3(0, 0, -1.45));
  const lips = b.jaw.getWorldPosition(new THREE.Vector3());
  assert.ok(nose.distanceTo(lips) < 1.4, `the nose is ${nose.distanceTo(lips).toFixed(2)} m from his jaw's hinge`);
  assert.ok(tail.x - nose.x > 2, 'the rest of it is out to his left');
  const hand = new THREE.Vector3(...palmTop(b, EAT));
  const grip = car.localToWorld(new THREE.Vector3(0, 0.3, -1.15));
  assert.ok(hand.distanceTo(grip) < 0.1, `his palm is ${hand.distanceTo(grip).toFixed(2)} m off the boot`);
  pose(b, {});
  assert.ok(car.parent !== b.root && car.geometry.drawRange.start === 0, 'a piece he is not holding goes back to the heap, whole');
});

test('round a planet, whichever way up is there, he looks ahead and not at the sky', () => {
  const b = joints();
  const craft = new THREE.Group();
  craft.add(b.root.parent ?? b.root);
  for (const tip of [0, 1.2, 2.8]) {
    craft.rotation.set(tip, 0.4, 0);
    craft.updateMatrixWorld(true);
    pose(b, { fly: 1, lean: 1, burn: 0.35, space: 1 });
    craft.updateMatrixWorld(true);
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(b.head.getWorldQuaternion(new THREE.Quaternion()));
    const way = new THREE.Vector3(0, 0, 1).applyQuaternion(craft.quaternion);
    assert.ok(ahead.dot(way) > 0.95, `tipped ${tip}: ${ahead.dot(way).toFixed(2)}`);
  }
});

test('showing the S from the shoulder, both hands frame it, clear of its ring, and the seat stays 18 cm clear', () => {
  const b = joints();
  const eye = new THREE.Vector3(...SEAT.eye);
  for (let p = 1.5; p <= 3.2; p += 0.1) {
    pose(b, { t: 30 + p, chest: p, eye: SEAT.eye });
    const mark = markOf(b);
    const right = palmTop(b, RIDE);
    const left = palmTop(b, EAT);
    assert.ok(left[0] - mark[0] > S_MARK.ring && mark[0] - right[0] > S_MARK.ring, `palms at x ${right[0].toFixed(2)} and ${left[0].toFixed(2)}`);
    assert.ok(near(right, mark) < 1.8, `right palm ${near(right, mark).toFixed(2)} m off the S at ${p.toFixed(1)} s`);
    assert.ok(near(shoulderTop(b, RIDE), SPOT) < 0.03);
    assert.ok(eye.distanceTo(new THREE.Vector3(...right)) > 0.18);
  }
});

///////////////
// Probed as a judge probes it
///////////////

const { standAt, walkStep } = await import('../../floorplan.js');
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-6, 6], y: [-0.5, 16], z: [-5, 9] };

// Everything drawn of him in one pose, as faces in a grid of 0.25 m cells.
const drawnIn = (state) => {
  const m = kit(irongiant.accent, irongiant.paint);
  const scene = new THREE.Scene();
  const g = new THREE.Group();
  scene.add(g);
  const parts = irongiant.build(g, m);
  pose(parts, state);
  scene.updateMatrixWorld(true);
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const cells = new Map();
  const cell = (v, axis) => Math.floor(Math.min(REACH[axis][1], Math.max(REACH[axis][0], v)) / CELL);
  const each = (box, visit) => {
    for (let i = cell(box.min.x, 'x'); i <= cell(box.max.x, 'x'); i += 1) {
      for (let j = cell(box.min.y, 'y'); j <= cell(box.max.y, 'y'); j += 1) {
        for (let k = cell(box.min.z, 'z'); k <= cell(box.max.z, 'z'); k += 1) visit(`${i},${j},${k}`);
      }
    }
  };
  const reach = new THREE.Box3(new THREE.Vector3(REACH.x[0], REACH.y[0], REACH.z[0]), new THREE.Vector3(REACH.x[1], REACH.y[1], REACH.z[1]));
  const place = new THREE.Matrix4();
  scene.traverse((mesh) => {
    if (!mesh.isMesh || !shown(mesh)) return;
    if ([].concat(mesh.material).every((material) => material.visible === false || (material.transparent && material.opacity < 0.02))) return;
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(copy, place).premultiply(mesh.matrixWorld);
      else place.copy(mesh.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) {
        const corner = (n) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + n) : i + n).applyMatrix4(place);
        const face = new THREE.Triangle(corner(0), corner(1), corner(2));
        const box = new THREE.Box3().setFromPoints([face.a, face.b, face.c]);
        if (!box.intersectsBox(reach)) continue;
        face.name = mesh.name || mesh.parent?.name || 'unnamed';
        face.side = [].concat(mesh.material)[0].side;
        each(box, (key) => {
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(face);
        });
      }
    }
  });
  const around = (point, r) => {
    const seen = new Set();
    const out = [];
    each(new THREE.Box3(point.clone().subScalar(r), point.clone().addScalar(r)), (key) => {
      for (const face of cells.get(key) ?? []) if (!seen.has(face)) { seen.add(face); out.push(face); }
    });
    return out;
  };
  const spot = new THREE.Vector3();
  const clear = (point, r) => {
    let best = { d: r, name: null };
    for (const face of around(point, r)) {
      const d = face.closestPointToPoint(point, spot).distanceTo(point);
      if (d < best.d) best = { d, name: face.name };
    }
    return best;
  };
  // The first drawn face a ray meets before `to`; `sided`, as THREE.Raycaster does it.
  const crosses = (from, to, sided = false) => {
    const ray = new THREE.Ray(from, to.clone().sub(from).normalize());
    const long = from.distanceTo(to);
    const box = new THREE.Box3().setFromPoints([from, to]);
    let hit = null;
    for (const face of around(box.getCenter(new THREE.Vector3()), long / 2 + CELL)) {
      const front = !sided || face.side === THREE.DoubleSide || face.side === undefined;
      const [a, c] = sided && face.side === THREE.BackSide ? [face.c, face.a] : [face.a, face.c];
      if (!ray.intersectTriangle(a, face.b, c, !front, spot)) continue;
      const d = spot.distanceTo(from);
      if (d < long - 0.001 && (!hit || d < hit.d)) hit = { d, name: face.name, at: spot.clone() };
    }
    return hit;
  };
  const down = new THREE.Vector3(0, -1, 0);
  const floor = (x, y, z) => {
    const from = new THREE.Vector3(x, y + 0.5, z);
    const hit = crosses(from, from.clone().addScaledVector(down, 1.5), true);
    return hit ? y + 0.5 - hit.d : null;
  };
  return { clear, crosses, floor };
};

// The poses each area is walked in: the hand on the deck with the fingers open (the climb) and
// closed (in the palm), and the shoulder with the hand lifted beside it and hanging.
const POSES = {
  hand: [{ kneel: 1, palm: { at: PAD, w: 1 }, grip: 0 }],
  palm: [{ kneel: 1, palm: { at: PAD, w: 1 }, grip: 1 }],
  shoulder: [{ kneel: 0 }, { kneel: 0, palm: { at: RAISED, w: 1 } }],
};

const bounds = (shape) => {
  if (shape.kind === 'rect') return [shape.at[0] - shape.half[0], shape.at[0] + shape.half[0], shape.at[1] - shape.half[1], shape.at[1] + shape.half[1]];
  if (shape.kind === 'circle') return [shape.at[0] - shape.r, shape.at[0] + shape.r, shape.at[1] - shape.r, shape.at[1] + shape.r];
  const xs = shape.points.map(([x]) => x);
  const zs = shape.points.map(([, z]) => z);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
};

// Every 10 cm of floor the plan walks, by area, and the poses it is seen in.
const footing = () => {
  const points = [];
  const seen = new Set();
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [x0, x1, z0, z1] = bounds(shape);
      for (let i = Math.ceil(x0 * 10 - 1e-9); i <= Math.floor(x1 * 10 + 1e-9); i += 1) {
        for (let j = Math.ceil(z0 * 10 - 1e-9); j <= Math.floor(z1 * 10 + 1e-9); j += 1) {
          const [x, z] = [i / 10, j / 10];
          const at = standAt(plan, x, z, shape.floor ? shape.floor(x, z) : shape.y, true);
          const key = `${i},${j},${at?.y.toFixed(2)}`;
          if (!at || seen.has(key)) continue;
          seen.add(key);
          points.push({ x, y: at.y, z, where: area.id, standing: (px, pz) => standAt(plan, px, pz, at.y, true) });
        }
      }
    }
  }
  return points;
};

const strides = (point) => {
  const ends = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    const [dx, dz] = [Math.sin(a) * 0.12, Math.cos(a) * 0.12];
    const step = walkStep({ x: point.x, y: point.y, z: point.z }, dx, dz, point.standing, plan);
    if (step) { ends.push({ x: step.x, y: step.y, z: step.z, moved: true }); continue; }
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 20; i += 1) {
      const mid = (lo + hi) / 2;
      if (point.standing(point.x + dx * mid, point.z + dz * mid)) lo = mid; else hi = mid;
    }
    ends.push({ x: point.x + dx * lo, y: point.y, z: point.z + dz * lo, moved: false });
  }
  return ends;
};

const probed = footing();
// The hand's points are seen with the fingers open, those in the palm also with them closed.
const posesOf = (point) => (point.where === 'hand'
  ? (point.z > KNUCKLE_Z - 0.15 ? ['hand'] : ['hand', 'palm'])
  : ['shoulder']);
const drawnSet = {};
const drawnFor = (name, n) => (drawnSet[`${name}${n}`] ??= drawnIn(POSES[name][n]));

test('Iron Giant: a drawn floor lies within 5 cm under every 10 cm of floor the plan walks', async () => {
  assert.ok(probed.length > 100, `${probed.length} points`);
  if (process.env.SAMPLE) {
    const seen = drawnFor('hand', 0);
    const rows = [];
    for (let z = 3.2; z <= 5.5; z += 0.05) rows.push(z.toFixed(2) + ' ' + [-2.67, -2.3, -1.93, -2.5, -2.1].map((x) => { const f = seen.floor(x, 0.4, z); return f === null ? '  -  ' : f.toFixed(3); }).join(' '));
    (await import('node:fs')).writeFileSync(process.env.SAMPLE, rows.join('\n'));
  }
  const missed = [];
  for (const { x, y, z, where } of probed) {
    for (const name of posesOf({ x, z, where })) {
      for (let n = 0; n < POSES[name].length; n += 1) {
        const at = drawnFor(name, n).floor(x, y, z);
        if (at === null || Math.abs(at - y) > 0.05) missed.push(`${where}/${name}${n} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}`);
      }
    }
  }
  if (process.env.DUMP) (await import("node:fs")).writeFileSync(process.env.DUMP, missed.join("\n"));
  assert.deepEqual(missed.slice(0, 40), [], `${missed.length} points with no drawn floor`);
});

test('Iron Giant: walking at every wall and edge keeps the eye past the near plane and the feet on drawn floor', () => {
  const tight = [];
  const through = [];
  for (const point of probed) {
    for (const name of posesOf(point)) {
      for (let n = 0; n < POSES[name].length; n += 1) {
        const seen = drawnFor(name, n);
        for (const end of [point, ...strides(point)]) {
          const eye = new THREE.Vector3(end.x, end.y + plan.eye, end.z);
          const close = seen.clear(eye, NEAR + 0.05);
          if (close.name) tight.push(`${point.where}/${name}${n} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): ${close.name} ${close.d.toFixed(3)} m from the eye`);
          if (!end.moved) continue;
          const at = seen.floor(end.x, end.y, end.z);
          if (at === null || Math.abs(at - end.y) > 0.05) through.push(`${point.where}/${name}${n} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): no drawn floor`);
          const level = Math.max(point.y, end.y);
          for (const lift of [0.3, 1.0]) {
            const wall = seen.crosses(new THREE.Vector3(point.x, level + lift, point.z), new THREE.Vector3(end.x, level + lift, end.z));
            if (wall) through.push(`${point.where}/${name}${n} (${point.x.toFixed(2)}, ${point.z.toFixed(2)}) to (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): through ${wall.name} at ${lift} m`);
          }
        }
      }
    }
  }
  assert.deepEqual([...new Set(tight)].slice(0, 30), [], `${tight.length} places too near the eye`);
  assert.deepEqual([...new Set(through)].slice(0, 30), [], `${through.length} strides past a wall`);
});
