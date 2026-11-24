// The Milano's own tests: the way aboard through the belly hatch, the floor plan's joins and the
// route through it, and the flight pose. The rooms' own fittings are tested beside them (deck.test.mjs
// and the rest); check.mjs measures the budgets.
//
//   node --test world/ships/milano/milano.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, standAt, floorsAt, within } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import milano from '../milano.js';
import { POSED, settle, stage, shine, pose as track } from './flight.js';
import {
  EYE, BELLY, DECK, COCKPIT, FORE, STEP, LADDER, SILL, THRESHOLD, PORCH, CLIMB, HELM, LIFT_K, OPEN, RATE, WING, BLADES, tread, pose, poseTarget,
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
  assert.deepEqual(pose(1).blades, BLADES.stow);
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
