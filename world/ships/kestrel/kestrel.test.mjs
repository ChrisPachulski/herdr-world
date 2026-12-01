// The Kestrel's own tests: the way aboard (the ladder out of the wing, the walkway, the kick steps
// and the sill), the walk through the room, what the canopy and the ladder do, and the flight.
//
//   node --test world/ships/kestrel/kestrel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import kestrel from '../kestrel.js';
import { PORCH, LADDER, WALKWAY, KICK, SILL, RAIL, PAD, HOLD, LANDING, WALK_FROM, THRESHOLD, ladderY, wingTop } from './plan.js';
import { motion, rest, track, opened, ladderOut, canopyTurn, inRoom } from './kit.js';
import { ladder, ladderFoot } from './boarding.js';
import { create, engines, level, height, plasma, SECONDS } from './burn.js';
import { scene, floorGaps, wallGaps, walks } from './probe.mjs';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const plan = kestrel.interior.plan;
const hull = () => {
  const g = new THREE.Group();
  const parts = kestrel.build(g, kit(kestrel.accent, kestrel.paint));
  return { g, parts };
};

test('the Kestrel is walked into over its wing and flown through its canopy', () => {
  const room = kestrel.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(kestrel.boarding, undefined);
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.hullInView, true);
  assert.deepEqual(plan.areas.map((area) => area.id), ['sill', 'cockpit', 'hold']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home', 'doors', 'go']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
});

test("the Kestrel's ladder is there to climb only once it is down", () => {
  const z = (LADDER.head + LADDER.foot) / 2;
  assert.equal(PORCH.floor(LADDER.x, z, 0), null);
  assert.equal(PORCH.floor(LADDER.x, z, WALK_FROM - 0.01), null);
  assert.equal(PORCH.floor(LADDER.x, z, 1), ladderY(z));
  assert.ok(ladderY(z) > 0.3 && ladderY(z) < LADDER.top, 'a rung part way up');
  assert.equal(PORCH.floor(8, 9, 0), 0, 'the deck clear of the hull');
  assert.equal(PORCH.floor(0, 0, 1), null, 'not under the body');
  assert.equal(PORCH.floor(4.5, -0.5, 1), null, 'not under the wing');
});

test("each step up the Kestrel's ladder, walkway, kick steps and sill is one the feet can take", () => {
  // Up the ladder at its middle, foot to head, then inboard along the walkway, up the kick steps
  // and onto the sill, sampled every 2 cm.
  const path = [];
  for (let z = LADDER.foot + 0.3; z >= LADDER.head - 0.1; z -= 0.02) path.push([LADDER.x, z]);
  for (let x = LADDER.x; x >= KICK[0].x[0] + 0.15; x -= 0.02) path.push([x, LADDER.head - 0.1]);
  const kx = (KICK[0].x[0] + KICK[0].x[1]) / 2;
  for (let z = LADDER.head - 0.1; z <= KICK[1].z[1] - 0.1; z += 0.02) path.push([kx, z]);
  for (let x = kx; x >= SILL.x[0]; x -= 0.02) path.push([x, KICK[1].z[1] - 0.1]);
  let last = PORCH.floor(...path[0], 1);
  assert.equal(last, 0);
  for (const [x, z] of path) {
    const y = PORCH.floor(x, z, 1);
    assert.ok(Number.isFinite(y), `floor at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    assert.ok(Math.abs(y - last) <= plan.climb + 1e-6, `step of ${(y - last).toFixed(2)} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    last = y;
  }
  assert.equal(last, RAIL, 'the walk ends on the sill');
  assert.ok(Math.abs(wingTop(LADDER.x) - LADDER.rise * (LADDER.rungs + 1)) < 1e-9, 'the wing is the last riser');
  assert.ok(WALKWAY.z[1] >= KICK[0].z[0] - 1e-9, 'the walkway meets the first kick step');
});

test('the Kestrel room joins: sill to seat cushion, aisle to cockpit, hatch to hold', () => {
  const missed = missedJoins([
    ['sill to the seat cushion', plan, RAIL, [0.72, 2.15], [0.44, 2.25]],
    ['seat pad to cross strip', plan, PAD, [0.44, 2.25], [0, 2.25]],
    ['cross strip to aisle', plan, PAD, [0, 2.25], [0, 1.6]],
    ['aisle through the hatch', plan, PAD, [0, 1.3], [0, 0.98]],
    ['hatch landing to hold', plan, PAD, [0, 0.98], [0, 0.3]],
    ['hold to the way on to the hatch', plan, HOLD.floor, [0, 0.3], [0, 0.6]],
  ]);
  assert.deepEqual(missed, []);
});

test("the Kestrel's doorway is the open side of the canopy over the sill", () => {
  assert.deepEqual(THRESHOLD.ship, THRESHOLD.room);
  assert.ok(THRESHOLD.ship[1] < RAIL && THRESHOLD.ship[1] + THRESHOLD.high <= 3.72, 'the doorway\'s box stands no higher than the canopy\'s crown');
  assert.ok(THRESHOLD.ship[0] >= SILL.x[0] - 1e-9 && THRESHOLD.ship[0] <= SILL.x[1]);
  assert.ok(inRoom({ x: LANDING.sill[0], y: RAIL, z: LANDING.sill[2] }));
  assert.ok(!inRoom({ x: (KICK[1].x[0] + KICK[1].x[1]) / 2, y: KICK[1].y, z: 2.2 }));
});

test("the Kestrel's canopy stands open while the owner is aboard and comes down once they sit", () => {
  rest();
  const feet = { x: LANDING.left[0], y: PAD, z: LANDING.left[2] };
  for (let t = 0; t <= 1; t += 0.05) track(t, { phase: 'docked', feet, seated: false });
  assert.equal(opened(), 1);
  assert.equal(ladderOut(), 1);
  for (let t = 1; t <= 5; t += 0.05) track(t, { phase: 'docked', feet, seated: true });
  assert.equal(motion.shut, 1);
  assert.equal(opened(), 0);
  assert.equal(ladderOut(), 0, 'the ladder is stowed under a shut canopy');
  for (let t = 5; t <= 7; t += 0.05) track(t, { phase: 'docked', feet, seated: false });
  assert.equal(opened(), 1, 'standing opens it again');
  motion.stow = true;
  assert.equal(ladderOut(), 0, 'the ladder switch holds the ladder up');
  track(7.05, { phase: 'jump', feet, seated: true });
  assert.equal(opened(), 0, 'shut in flight');
  assert.equal(ladderOut(), 0);
  rest();
});

test("from outside the Kestrel's canopy and ladder follow the doors", () => {
  rest();
  track(0, { phase: 'docked', feet: { x: 6, y: 0, z: 5 } });
  motion.ajar = 0.5;
  assert.equal(opened(), 0.5);
  assert.equal(ladderOut(), 0.5);
  motion.ajar = 1;
  assert.ok(canopyTurn() > 1.5);
  rest();
});

test("the Kestrel's ladder swings out of its bay and its feet reach the deck", () => {
  rest();
  const { parts } = hull();
  ladder(parts.boarding, 0);
  assert.equal(parts.boarding.ladder.visible, false);
  ladder(parts.boarding, 1);
  const foot = ladderFoot(parts.boarding);
  assert.ok(Math.abs(foot.y) < 0.12, `feet at y ${foot.y.toFixed(2)}`);
  assert.ok(Math.abs(foot.z - LADDER.foot) < 0.12, `feet at z ${foot.z.toFixed(2)}`);
  assert.ok(Math.abs(foot.x - LADDER.x) < 1e-6);
});

test("the Kestrel's engines are cold at rest and full in flight", () => {
  rest();
  assert.equal(level({ phase: 'docked' }), 0);
  assert.equal(level({ phase: 'jump' }), 1);
  assert.ok(level({ phase: 'lift', flight: 0.5 }) > 0.5 && level({ phase: 'lift', flight: 0.5 }) < 1);
  const { parts } = hull();
  engines(parts, { phase: 'docked', t: 0 });
  for (const plume of parts.engine.plumes) assert.equal(plume.visible, false);
  assert.equal(parts.engine.blast.material.opacity, 0);
  engines(parts, { phase: 'lift', flight: 0.2, t: 1 });
  assert.ok(parts.engine.blast.material.opacity > 0, 'the lift jets blast the deck');
  for (const jet of parts.engine.lifts) assert.ok(jet.material.opacity > 0);
});

test("the Kestrel's flight climbs out to space and falls home through re-entry", () => {
  for (const outbound of [true, false]) {
    const effect = create({ outbound });
    assert.equal(effect.seconds, outbound ? SECONDS.out : SECONDS.home);
    assert.ok(effect.depth.near > 0 && effect.depth.far > effect.depth.near);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) effect.frame(p, null, outbound);
    assert.ok(effect.scene.getObjectByName('kestrel-standin'), 'its own airframe is round the eye');
    effect.dispose();
  }
  assert.ok(height(0, true) < 0.01 && height(1, true) > 0.99);
  assert.ok(height(0, false) > 0.99 && height(1, false) < 0.01);
  assert.equal(plasma(0), 0);
  assert.equal(plasma(1), 0);
  assert.ok(plasma(0.45) > 0.9);
});

// The judges' probe, on the built ship: a ray down from half a metre over every walkable cell of the
// plan (10 cm grid, doorways and the step to the hatch included) meets a drawn floor within 5 cm of the
// plan's height; walking every way into every wall and jamb keeps the eye the camera's near plane and
// 5 cm from any drawn face and never takes the feet through a drawn solid at knee height. probe.mjs
// holds the rays; run it alone to list the gaps. The ship is built once and the walks are taken once
// for all the tests below, which look at a part each: the floors, then the walks from the sill, the
// cockpit and the hold's fore and aft halves (2 m aft of the plan's middle).
let built;
const drawn = () => (built ??= scene());
const WALLS = [
  ['sill', ({ area }) => area === 'sill'],
  ['cockpit', ({ area }) => area === 'cockpit'],
  ['hold, its fore half by the hatch', ({ area, z }) => area === 'hold' && z >= -2],
  ['hold, its aft half to the aft wall', ({ area, z }) => area === 'hold' && z < -2],
];

test('the Kestrel is drawn under every cell of the plan the owner can stand on', () => {
  const { meshes, hullMeshes } = drawn();
  assert.deepEqual(floorGaps(meshes, hullMeshes), [], 'cells of the plan with no drawn floor under them');
});

test("the Kestrel's wall walks are each looked at by exactly one of the tests that follow", () => {
  for (const walk of walks()) {
    const parts = WALLS.filter(([, only]) => only(walk)).map(([part]) => part);
    assert.equal(parts.length, 1, `the walk from ${walk.area} (${walk.x}, ${walk.z}) heading ${walk.yaw.toFixed(2)} is looked at by ${parts.length} parts: ${parts.join(', ')}`);
  }
});

for (const [part, only] of WALLS) {
  test(`walking into every wall from the Kestrel's ${part}, the plan stops the owner clear of it`, () => {
    assert.deepEqual(wallGaps(drawn().meshes, 0.3, only), [], `walls the plan lets the owner's eye or feet into, walking from the ${part}`);
  });
}
