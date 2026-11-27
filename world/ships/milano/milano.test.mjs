// The Milano's own tests: the way aboard through the belly hatch, the floor plan's joins and the
// route through it, and the flight pose. The rooms' own fittings are tested beside them (deck.test.mjs
// and the rest); check.mjs measures the budgets.
//
//   node --test world/ships/milano/milano.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, standAt, floorsAt, within, onStorey } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { createCabin } from '../../cabin.js';
import { buildShip } from '../index.js';
import milano from '../milano.js';
import { POSED, settle, stage, shine, pose as track } from './flight.js';
import {
  EYE, BELLY, DECK, COCKPIT, FORE, STEP, LADDER, SILL, THRESHOLD, PORCH, CLIMB, HELM, HATCH, LAYOUT,
  BOARDING_LANE, LIFT_K, OPEN, RATE, WING, BLADES, tread, pose, poseTarget,
} from './plan.js';

// The hull's lettering is drawn on a canvas; a canvas that draws nothing stands in, as in check.mjs.
const quiet = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
};
const hull = () => {
  quiet();
  return milano.build(new THREE.Group(), kit(milano.accent, milano.paint));
};
const plan = milano.interior.plan;

///////////////
// The way aboard
///////////////

test("the belly ladder's rungs rise from the deck, and the doorway is where the eye passes into the belly", () => {
  assert.equal(tread(STEP.from), 0);
  assert.equal(tread(STEP.from + 1), 0);
  assert.ok(Math.abs(tread(SILL) + EYE - BELLY) < 1e-9);
  assert.deepEqual(THRESHOLD.ship, [THRESHOLD.ship[0], tread(SILL), SILL]);
  assert.ok(SILL < LADDER.foot && SILL > LADDER.head, 'the sill is under the hatch');
});

test('a step in from the doorway is within the climb, so the floor runs up to the doors inside', () => {
  const inside = SILL - 0.6;
  const at = standAt(plan, THRESHOLD.room[0], inside, tread(SILL), true);
  assert.ok(at, 'a floor 0.6 m in');
  assert.equal(at.area, 'tube');
});

test("the porch has no floor on the ladder while it moves, its rungs once it is down, and nothing aft of them", () => {
  const [x] = THRESHOLD.ship;
  const z = (STEP.from + STEP.to) / 2;
  assert.equal(PORCH.floor(x, z, 0.5), null);
  assert.equal(PORCH.floor(x, z, 1), tread(z));
  assert.equal(PORCH.floor(x, STEP.to - 0.1, 1), null);
  assert.equal(PORCH.floor(x + LADDER.half + 0.04, z, 1), null);
  assert.equal(PORCH.floor(x, 12, 0.5), 0);
});

test('the bottom rungs are walked at any frame rate down to 20 a second, in and out', () => {
  const [x] = THRESHOLD.ship;
  for (const fps of [20, 60, 160]) {
    let feet = { x, y: 0, z: STEP.from + 0.3 };
    const step = 5.5 / fps;
    const go = (to) => {
      for (let i = 0; i < 400 && Math.abs(feet.z - to) > 1e-6; i += 1) {
        const dz = Math.sign(to - feet.z) * Math.min(step, Math.abs(to - feet.z));
        const porch = (px, pz) => {
          const y = PORCH.floor(px, pz, 1);
          return y === null || Math.abs(y - feet.y) > plan.climb ? null : { y };
        };
        const room = (px, pz) => standAt(plan, px, pz, feet.y, true);
        const standing = (px, pz) => (pz >= SILL ? porch(px, pz) : room(px, pz));
        const next = walkStep(feet, 0, dz, standing, plan);
        assert.ok(next, `stopped at z ${feet.z} at ${fps} fps`);
        feet = { x: next.x, y: next.y, z: next.z };
      }
    };
    go(STEP.to + 0.02);
    assert.ok(Math.abs(feet.y - tread(STEP.to + 0.02)) < 1e-6, `up the rungs at ${fps} fps`);
    go(STEP.from + 0.3);
    assert.equal(feet.y, 0, `and down again at ${fps} fps`);
  }
});

test('the ladders set the owner down on a floor at each end', () => {
  for (const [name, to] of Object.entries(CLIMB)) {
    const [x, y, z] = to.at;
    const at = standAt(plan, x, z, y, true);
    assert.ok(at && Math.abs(at.y - y) < 1e-6, `${name} sets down on a floor`);
    assert.equal(to.how, 'climb');
  }
  assert.equal(standAt(plan, ...[CLIMB.board.at[0], CLIMB.board.at[2]], DECK, true).area, 'bay');
  assert.equal(standAt(plan, ...[CLIMB.leave.at[0], CLIMB.leave.at[2]], CLIMB.leave.at[1], true).area, 'tube');
  assert.equal(standAt(plan, ...[CLIMB.up.at[0], CLIMB.up.at[2]], COCKPIT, true).area, 'cockpit');
  assert.equal(standAt(plan, ...[CLIMB.down.at[0], CLIMB.down.at[2]], DECK, true).area, 'lounge');
});

test('the exterior portal only responds to feet on the lower hatch ladder', () => {
  assert.ok(onStorey(THRESHOLD, tread(STEP.to)));
  assert.ok(!onStorey(THRESHOLD, DECK));
  assert.ok(!onStorey(THRESHOLD, COCKPIT));
});

test('the hatch rim only starts a descent onto a fully deployed ladder at berth', (t) => {
  quiet();
  const sky = new THREE.Scene();
  const craft = buildShip('milano');
  sky.add(craft);
  const listeners = new Map();
  const documentEvents = new Map();
  const eventTarget = () => ({ addEventListener() {} });
  const doc = globalThis.document;
  const oldWindow = globalThis.window;
  t.after(() => {
    globalThis.document = doc;
    globalThis.window = oldWindow;
  });
  globalThis.document = {
    ...doc, documentElement: eventTarget(),
    addEventListener(name, fn) { documentEvents.set(name, fn); },
  };
  globalThis.window = eventTarget();
  const canvas = {
    addEventListener(name, fn) { listeners.set(name, fn); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
  };
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 1000);
  const cabin = createCabin({
    canvas, camera, scene: sky, sorties: { craft: () => ({ craft }) },
    shade: { style: {} }, onSeated() {}, onControl() {}, busy: () => false, typing: () => false,
  });
  let now = 0;
  const tick = (dt) => cabin.tick(dt, now += dt);
  assert.ok(cabin.enter('milano'));
  tick(0.2);
  assert.deepEqual(cabin.report().feet, plan.areas.find(({ id }) => id === 'bay').spawn.at);
  camera.aspect = 1.6;
  camera.updateProjectionMatrix();
  for (const at of [[HATCH.at[0], DECK + 0.11, HATCH.at[1]], LAYOUT.hatchSwitch, [LAYOUT.hex.x, DECK + 1, FORE + 0.08]]) {
    const p = new THREE.Vector3(...at).project(camera);
    assert.ok(p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `boarding shows ${at}`);
  }
  camera.aspect = 4 / 3;
  camera.updateProjectionMatrix();
  assert.ok(cabin.goTo([CLIMB.board.at[0], DECK, 5.41], Math.PI));
  cabin.scene().updateMatrixWorld(true);
  listeners.get('mousedown')();
  documentEvents.get('mousemove')({ movementX: 0, movementY: 425 });
  const pointAtRim = () => {
    const p = new THREE.Vector3(CLIMB.board.at[0], DECK + 0.102, 5.9).project(camera);
    assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, 'the collar is on screen');
    listeners.get('mousemove')({ clientX: (p.x + 1) * 400, clientY: (1 - p.y) * 300 });
    tick(0.01);
    assert.equal(cabin.report().pointing, 'ways-leave');
  };

  tick(0.01);
  pointAtRim();
  cabin.click();
  assert.equal(cabin.carried(), false, 'the closed hatch blocks the descent');
  cabin.doors(true);
  tick(1.28);
  cabin.click();
  assert.equal(cabin.carried(), false, 'the moving ladder blocks the descent');
  tick(0.5);
  cabin.drive.phase = 'orbit';
  cabin.setOutside({ scene: sky, craft, kind: 'orbit' });
  cabin.click();
  assert.equal(cabin.carried(), false, 'an open hatch needs a docked exterior');
  cabin.drive.phase = 'docked';
  cabin.setOutside(null);
  cabin.click();
  assert.equal(cabin.carried(), true, 'the deployed ladder at berth allows the descent');
  tick(3);
  assert.equal(cabin.report().feet[1], +CLIMB.leave.at[1].toFixed(2), 'the climb reaches the rungs');

  assert.ok(cabin.goTo('cockpit', Math.PI));
  cabin.doors(false);
  tick(1.6);
  const { hull: exterior, parts } = craft.userData;
  const portPane = cabin.scene().getObjectByName('milano-canopy-port-front');
  assert.equal(portPane.material.defines.WINDOW_OPTICS, 1);
  let draws = 0;
  cabin.prerender({
    getDrawingBufferSize: (v) => v.set(800, 600),
    getRenderTarget: () => null,
    setRenderTarget() {},
    clear() {},
    render(scene) {
      draws += 1;
      assert.equal(scene, sky);
      assert.equal(exterior.visible, true, 'the live view includes the Milano’s own hull');
      assert.equal(parts.windowCover.visible, false, 'the exterior cockpit is absent in the live view');
    },
  });
  assert.equal(draws, 1, 'the tinted panes share one outside pass');
  assert.equal(exterior.visible, false);
  assert.equal(parts.windowCover.visible, true);
});

test('opening the hatch swings the belly door down, then lets the ladder down; shut, the ladder is stowed', () => {
  const parts = hull();
  milano.interior.doors(0, parts, {});
  assert.equal(parts.ladder.visible, false);
  assert.equal(parts.hatch.rotation.x, 0);
  milano.interior.doors(0.3, parts, {});
  assert.ok(parts.hatch.rotation.x > 0 && !parts.ladder.visible, 'the door first');
  milano.interior.doors(1, parts, {});
  assert.ok(parts.hatch.rotation.x > Math.PI / 2 - 1e-9);
  assert.ok(parts.ladder.visible && parts.ladder.position.length() < 1e-9, 'the ladder all the way down');
  milano.interior.doors(0, parts, {});
});

test('the open collar shows several rungs from a standing eye in the bay', () => {
  const parts = hull();
  const scene = new THREE.Scene();
  const room = milano.interior.build(scene, kit(milano.accent, milano.paint));
  const [x, z] = HATCH.at;
  const stand = [x - 0.28, z - 0.87];
  assert.equal(standAt(plan, ...stand, DECK, true)?.area, 'bay');
  const eye = new THREE.Vector3(stand[0], DECK + EYE, stand[1]);
  const bay = scene.getObjectByName('zone:hatch');
  const ladder = scene.getObjectByName('milano-hatch-ladder');
  const surfaces = [];
  bay.traverse((o) => { if (o.isMesh && o.material.visible) surfaces.push(o); });
  const seen = () => {
    scene.updateMatrixWorld(true);
    const depths = new Set();
    const ray = new THREE.Raycaster();
    for (let i = -50; i <= 38; i += 1) {
      const target = new THREE.Vector3(x, DECK, z + i * 0.01);
      ray.set(eye, target.sub(eye).normalize());
      const hit = ray.intersectObjects(surfaces, false)[0];
      if (hit?.object.parent === ladder && hit.point.y > 1) depths.add(Math.round(hit.point.y * 6));
    }
    return depths.size;
  };
  milano.interior.doors(0, parts, room);
  assert.equal(seen(), 0);
  milano.interior.doors(1, parts, room);
  assert.ok(seen() >= 3, 'three distinct upper treads are visible');
});

test('opening the hatch puts the hull back as on its berth and forgets the pose', () => {
  const parts = hull();
  const room = { pose: { k: 0.6, v: 0.1, t: 2 } };
  parts.pose = room.pose;
  parts.body.userData.milano.pose(0.6, 0.4);
  parts.body.userData.milano.k = 0.6;
  milano.interior.doors(0.5, parts, room);
  assert.equal(parts.body.userData.milano.k, 0);
  assert.equal(parts.body.userData.milano.s, 0);
  assert.equal(room.pose, null);
  settle(parts, room);
});

///////////////
// The floor plan
///////////////

test("the Milano's floors join: the hatch bay to the lounge through the hex door, the lounge to the quarters through the arch", () => {
  const missed = missedJoins([
    ['hex door', plan, DECK, [-1.9, FORE + 0.25], [-1.9, FORE - 0.3]],
    ['arch', plan, DECK, [1.5, FORE - 0.3], [1.5, FORE + 0.25]],
  ]);
  assert.deepEqual(missed, []);
});

test("walk in from the ladder's head through the bay, the lounge to the window and the quarters, then from the cockpit's hatch to the helm", () => {
  const routes = [
    [
      [CLIMB.board.at[0], DECK, CLIMB.board.at[2]], [-1.9, DECK, 5.0], [-1.9, DECK, 4.0], [-1.6, DECK, 3.6], [-1.6, DECK, -0.6],
      [0, DECK, -0.6], [0, DECK, -3.2], [0, DECK, -0.6], [1.6, DECK, -0.6], [1.6, DECK, 3.6], [1.5, DECK, 4.9], [1.3, DECK, 5.6],
      [1.5, DECK, 4.9], [1.5, DECK, 4.0], [CLIMB.down.at[0], DECK, CLIMB.down.at[2]],
    ],
    [CLIMB.up.at, [0, COCKPIT, 6.5], [0.7, COCKPIT, 6.45], [0.7, COCKPIT, 7.8], HELM.stand],
  ];
  for (const fps of [60, 160]) {
    for (const legs of routes) {
      const [start, ...rest] = legs;
      let feet = { x: start[0], y: start[1], z: start[2] };
      const standing = (x, z) => standAt(plan, x, z, feet.y, true);
      for (const [x, y, z] of [...rest, ...rest.slice(0, -1).reverse(), start]) {
        for (let frame = 0; frame < fps * 8; frame += 1) {
          const dx = x - feet.x, dz = z - feet.z;
          const distance = Math.hypot(dx, dz);
          if (distance < 1e-6) break;
          const k = Math.min(1, 1.6 / fps / distance);
          const next = walkStep(feet, dx * k, dz * k, standing, plan);
          assert.ok(next, `stopped at (${feet.x}, ${feet.y}, ${feet.z}) on the way to (${x}, ${y}, ${z}) at ${fps} fps`);
          feet = next;
        }
        assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z}) at ${fps} fps, not (${feet.x}, ${feet.y}, ${feet.z})`);
      }
    }
  }
});

///////////////
// The flight
///////////////

test('the wings rest raised on the berth, rise to the high V lifting off, and lie flat in cruise', () => {
  assert.equal(pose(0).raise, WING.rest);
  assert.equal(pose(LIFT_K).raise, WING.lift);
  assert.equal(pose(1).raise, WING.cruise);
  assert.deepEqual(pose(0).blades, BLADES.stow);
  assert.deepEqual(pose(LIFT_K).blades, BLADES.lift);
  assert.deepEqual(pose(1).blades, BLADES.transit);
  assert.deepEqual(pose(OPEN).blades, BLADES.spread);
  assert.equal(pose(OPEN).raise, WING.cruise);
});

test('the pose is on the berth docked, flat in the jump and in orbit, and the high V coming down into the hangar', () => {
  assert.equal(poseTarget({ phase: 'docked', outside: 'hangar' }), 0);
  assert.equal(poseTarget({ phase: 'lift', outside: 'hangar', flight: 0 }), LIFT_K);
  assert.equal(poseTarget({ phase: 'lift', outside: 'hangar', flight: 1 }), 1);
  assert.equal(poseTarget({ phase: 'lift', outside: 'orbit', flight: 0 }), OPEN);
  assert.equal(poseTarget({ phase: 'jump', outside: 'flight' }), OPEN);
  assert.equal(poseTarget({ phase: 'orbit', outside: 'orbit' }), OPEN);
  assert.equal(poseTarget({ phase: 'drop', outside: 'orbit' }), OPEN);
  assert.equal(poseTarget({ phase: 'drop', outside: 'hangar' }), LIFT_K);
});

test('the pose never moves faster than its rate, and is as on the berth once home', () => {
  const parts = hull();
  const room = {};
  let t = 0;
  let k = 0;
  const run = (seconds, drive, step = 1 / 60) => {
    const end = t + seconds;
    while (t < end - 1e-9) {
      const dt = Math.min(step, end - t);
      t += dt;
      const next = track(t, parts, typeof drive === 'function' ? drive(t) : drive, room);
      assert.ok(Math.abs(next - k) <= RATE * Math.min(dt, 0.1) + 1e-9, `at ${t.toFixed(2)} s it moved ${Math.abs(next - k)}`);
      k = next;
    }
  };
  run(0.1, { phase: 'docked', outside: 'hangar' });
  const start = t;
  run(5, (now) => ({ phase: 'lift', outside: 'hangar', flight: Math.min(1, (now - start) / 5) }));
  run(6, { phase: 'jump', outside: 'flight' });
  run(2, { phase: 'orbit', outside: 'orbit' }, 0.4);
  assert.equal(k, OPEN);
  run(3, { phase: 'lift', outside: 'orbit' });
  run(6, { phase: 'jump', outside: 'flight' });
  run(4, { phase: 'drop', outside: 'hangar' });
  run(5, { phase: 'land', outside: 'hangar', flight: 0.6 });
  run(4, { phase: 'docked', outside: 'hangar' });
  assert.equal(k, 0);
  assert.equal(POSED.k, 0);
});

test('the live hangar sortie keeps the fanned lift pose and swivels through the actual rise', () => {
  const parts = hull();
  const room = {};
  const apply = milano.interior.flight.hangar;
  const wind = { state: 'winding', progress: 1 };
  const lift = { state: 'lifting', progress: 0.4 };
  const transit = { state: 'lifting', progress: 1 };
  apply(parts, 0.65, wind);
  assert.equal(parts.body.userData.milano.k, LIFT_K);
  milano.interior.doors(0.35, parts, room);
  assert.equal(parts.body.userData.milano.k, LIFT_K);
  apply(parts, 0.8, lift);
  assert.equal(parts.body.userData.milano.k, LIFT_K);
  assert.ok(parts.body.userData.milano.s > 0.8);
  track(5, parts, { phase: 'lift', outside: 'hangar', flight: 1 }, room);
  assert.equal(parts.body.userData.milano.k, LIFT_K);
  assert.equal(parts.body.userData.milano.level, 0.8);
  apply(parts, 1, transit);
  assert.equal(parts.body.userData.milano.k, 1);
  assert.equal(parts.body.userData.milano.s, 0);
  apply(parts, 1, { state: 'outbound', clearance: -1 });
  assert.equal(parts.body.userData.milano.k, 1);
  apply(parts, 1, { state: 'outbound', clearance: 13 });
  assert.ok(parts.body.userData.milano.k > 1 && parts.body.userData.milano.k < OPEN);
  apply(parts, 1, { state: 'outbound', clearance: 26 });
  assert.equal(parts.body.userData.milano.k, OPEN);
  apply(parts, 1, { state: 'charging', progress: 0 });
  assert.equal(parts.body.userData.milano.k, OPEN);
  apply(parts, 1, { state: 'charging', progress: 1 });
  assert.equal(parts.body.userData.milano.k, OPEN);
  apply(parts, 1, { state: 'arriving', progress: 0.65 });
  assert.equal(parts.body.userData.milano.k, OPEN);
  apply(parts, 1, { state: 'inbound', clearance: -1 });
  assert.equal(parts.body.userData.milano.k, 1);
  apply(parts, 0.6, { state: 'landing', progress: 0.55 });
  assert.equal(parts.body.userData.milano.k, LIFT_K);
  assert.ok(parts.body.userData.milano.s > 0.8);
  apply(parts, 0, { state: 'docked', progress: 0 });
  assert.equal(parts.body.userData.milano.k, 0);
  assert.equal(parts.body.userData.milano.level, 0);
});

test('skipping out before the wings move still sets the new orbit hull and leaves the berth dark', () => {
  const parts = hull();
  const room = {};
  track(0, parts, { phase: 'lift', outside: 'hangar', flight: 0 }, room);
  const copy = hull();
  for (const gear of copy.body.children.filter((child) => child.userData.gear)) gear.visible = false;
  milano.interior.flight.hangar(parts, 0, { state: 'away', progress: 0 });
  track(0, parts, { phase: 'orbit', outside: 'orbit' }, room);
  assert.equal(copy.body.userData.milano.k, OPEN);
  assert.equal(copy.body.userData.milano.level, 1);
  assert.equal(parts.body.userData.milano.level, 0);
  settle(parts, room);
});

test('the sortie reserves space for the entire wing and nozzle sweep', () => {
  const parts = hull();
  const { hangar, hangarBounds: bounds } = milano.interior.flight;
  const box = new THREE.Box3();
  const check = ({ max, min }) => {
    assert.ok(max.x <= bounds.half && -min.x <= bounds.half);
    assert.ok(max.y <= bounds.tall && -min.y <= bounds.below);
    assert.ok(max.z <= bounds.fore && -min.z <= bounds.aft);
  };
  for (const state of ['winding', 'lifting', 'landing']) {
    for (let i = 0; i <= 40; i += 1) {
      const progress = i / 40;
      hangar(parts, 1, { state, progress });
      box.setFromObject(parts.body, true);
      check(box);
      if (state === 'winding') assert.ok(box.min.y >= 0, 'a nozzle must clear the berth during spool-up');
    }
  }
});

test('all three lift feathers sweep outward from their roots', () => {
  const parts = hull();
  milano.interior.flight.hangar(parts, 1, { state: 'lifting', progress: 0.4 });
  parts.body.updateMatrixWorld(true);
  const tips = [[], []];
  for (const [i, feather] of parts.blades.entries()) {
    const side = i < BLADES.long.length ? -1 : 1;
    const tip = feather.localToWorld(new THREE.Vector3(side * BLADES.long[i % BLADES.long.length], 0, 0));
    const root = feather.getWorldPosition(new THREE.Vector3());
    assert.ok(side * (tip.x - root.x) > 0.95, `feather ${i} must spread outward`);
    assert.ok(Math.abs(tip.y - root.y) < 1.35 * Math.abs(tip.x - root.x), `feather ${i} stands too steeply`);
    tips[side < 0 ? 0 : 1].push(tip);
  }
  for (const side of tips) {
    for (let i = 1; i < side.length; i += 1) {
      assert.ok(side[i - 1].y - side[i].y > 0.80, 'the lift feathers separate in silhouette from ahead and astern');
    }
  }
});

test('the swept prow leaves standing clearance on the approach to the belly ladder', () => {
  const { body } = hull();
  body.updateMatrixWorld(true);
  const shell = body.getObjectByName('milano-exterior');
  const caster = new THREE.Raycaster();
  caster.ray.direction.set(0, 1, 0);
  const { x, half, z: [, forward], ceiling } = BOARDING_LANE;
  for (let z = 8.4; z <= forward; z += 0.05) {
    for (const across of [x - half, x, x + half]) {
      caster.ray.origin.set(across, 0.2, z);
      caster.far = ceiling(z) - 0.2;
      assert.equal(caster.intersectObject(shell, true).length, 0, `clearance at x=${across}, z=${z.toFixed(2)}`);
    }
  }
});

test("the jump depends on how far through it is alone, and lights the room within bounds", () => {
  for (let p = 0; p <= 1.0001; p += 0.01) {
    assert.deepEqual(stage(p), stage(p));
    for (const outbound of [true, false]) {
      const { amount, color } = shine(p, outbound);
      assert.ok(amount >= 0 && amount <= 1, `p ${p}: ${amount}`);
      assert.match(color, /^#[0-9a-f]{6}$/);
      assert.deepEqual(shine(p, outbound), { amount, color });
    }
  }
  assert.equal(stage(0).tunnel, 0);
  assert.equal(stage(1).tunnel, 0);
});

///////////////
// The built floor and walls, probed as a judge does
///////////////

const NEAR_PLANE = 0.1;                             // the walking camera's near plane (world/main.js)
const GRID = 0.1;

// Every cell of a 10 cm grid the owner can walk to from any area's spawn, then for each: a ray straight
// down from 0.5 m over the plan's floor, and, at each edge of the walkable floor, rays from the knee,
// the waist and the eye straight at what lies past it. Returns what failed.
function probe() {
  quiet();
  const scene = new THREE.Scene();
  milano.interior.build(scene, kit(milano.accent, milano.paint));
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const caster = new THREE.Raycaster();
  const cast = (from, along, far) => {
    caster.set(new THREE.Vector3(...from), new THREE.Vector3(...along));
    caster.near = 0;
    caster.far = far;
    return caster.intersectObjects(meshes, false)[0] ?? null;
  };
  const key = (x, z, y) => `${Math.round(x / GRID)}|${Math.round(z / GRID)}|${y.toFixed(2)}`;
  const seen = new Set();
  const queue = [];
  const push = (x, z, y) => {
    if (seen.has(key(x, z, y))) return;
    seen.add(key(x, z, y));
    queue.push([Math.round(x / GRID) * GRID, Math.round(z / GRID) * GRID, y]);
  };
  for (const area of plan.areas) push(area.spawn.at[0], area.spawn.at[2], area.spawn.at[1]);
  const failed = { floor: [], wall: [], near: [] };
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let cells = 0;
  while (queue.length) {
    const [x, z, from] = queue.pop();
    const here = standAt(plan, x, z, from, true);
    if (!here) continue;
    cells += 1;
    const floor = cast([x, here.y + 0.5, z], [0, -1, 0], 3);
    if (!floor || Math.abs(floor.point.y - here.y) > 0.05) failed.floor.push([here.area, +x.toFixed(2), +z.toFixed(2)]);
    for (const [dx, dz] of sides) {
      if (standAt(plan, x + dx * GRID, z + dz * GRID, here.y, true)) {
        push(x + dx * GRID, z + dz * GRID, standAt(plan, x + dx * GRID, z + dz * GRID, here.y, true).y);
        continue;
      }
      // The last place the feet can stand toward it.
      let [lo, hi] = [0, GRID];
      for (let i = 0; i < 14; i += 1) {
        const mid = (lo + hi) / 2;
        if (standAt(plan, x + dx * mid, z + dz * mid, here.y, true)) lo = mid;
        else hi = mid;
      }
      const [ex, ez] = [x + dx * lo, z + dz * lo];
      // Past the belly ladder's outer end is the hangar deck, the porch's floor, which the world draws.
      const porch = Math.abs(ez - THRESHOLD.room[2]) < 0.6 && Math.abs(ex - THRESHOLD.room[0]) <= THRESHOLD.half && PORCH.floor(ex + dx * 0.002, ez + dz * 0.002, 1) !== null;
      const open = !porch && !plan.areas.some((area) => area.shapes.some((shape) => within(shape, ex + dx * 0.002, ez + dz * 0.002)));
      for (const up of [0.3, 1.0, EYE]) {
        const hit = cast([ex, here.y + up, ez], [dx, 0, dz], 3);
        if (!hit && open) failed.wall.push([here.area, +ex.toFixed(2), +ez.toFixed(2), up]);
        else if (up === EYE && hit && hit.distance < NEAR_PLANE + 0.05) failed.near.push([here.area, +ex.toFixed(2), +ez.toFixed(2), +hit.distance.toFixed(3)]);
      }
    }
  }
  return { cells, failed };
}
const probed = probe();

test('every walkable 10 cm of the plan has a drawn floor within 5 cm of the plan under it, doorways and the ladder included', () => {
  assert.ok(probed.cells > 3000, `the grid reached ${probed.cells} cells`);
  assert.deepEqual(probed.failed.floor.slice(0, 5), [], `${probed.failed.floor.length} cells have no drawn floor within 5 cm`);
});

test('walking up to a wall or a jamb leaves the eye the camera near plane and 5 cm from any drawn face', () => {
  assert.deepEqual(probed.failed.near.slice(0, 5), [], `${probed.failed.near.length} edge cells put the eye within ${NEAR_PLANE + 0.05} m of a face`);
});

test('walking up to the edge of the floor never lets the feet past a drawn wall into undrawn space', () => {
  assert.deepEqual(probed.failed.wall.slice(0, 5), [], `${probed.failed.wall.length} edge cells have nothing drawn past them`);
});
