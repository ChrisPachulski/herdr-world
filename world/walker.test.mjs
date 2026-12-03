// Checks on walking the hall (walker.js) over its floor plan (bowl.js walkPlan): the owner
// walks from the plaza through each crew bay's door, all round its droid area and out again,
// and in from the stores lane at either end of the gallery, while the doors are open; a shut
// door keeps the owner out; a droid at work in a bay is walked round, never through; and a jump
// through a doorway keeps the head under its lintel.
//
//   node --test world/walker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The walker listens on the window and the document, and the hulls' lettering is drawn on a
// canvas. Here stand-ins that do nothing, as in world/bowl.test.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
const heard = { keydown: [], keyup: [] };          // the window's key listeners, to press W with
const listen = (type, fn) => heard[type]?.push(fn);
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), addEventListener() {}, pointerLockElement: null };
globalThis.window = { addEventListener: listen };
globalThis.HTMLTextAreaElement = class {};
globalThis.HTMLInputElement = class {};
const { THREE } = await import('../storyboard/rig.js');
const { buildShip } = await import('./ships/index.js');
const B = await import('./bowl.js');
const { createWalker } = await import('./walker.js');
const { within } = await import('./floorplan.js');

// The storyboard's machines and the ships docked on 2026-11-21, as world/bowl.test.mjs has them.
const STORYBOARD = {
  hub: ['dodgers', 'invisiblejet'],
  'far-left': ['ranger', 'falcon'],
  'near-left': ['tardis', 'enterprise', 'endurance', 'razorcrest'],
  'far-right': ['tie'],
  'near-right': ['irongiant', 'bebop', 'rocinante', 'hailmary', 'ebonhawk'],
};
const feet = new Map();
for (const id of Object.values(STORYBOARD).flat()) {
  const craft = buildShip(id);
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  feet.set(id, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y, below: Math.max(0, -box.min.y) });
}
const plan = B.planBowl(Object.entries(STORYBOARD).map(([slot, ships]) => ({ id: slot, slot, ships })), (id) => feet.get(id));
const walk = B.walkPlan(plan);

// A walker on that floor with W held down; `open(door)` says whether a doorway's doors are open,
// and `bodies()` gives the floor the droids take (crew.js bodies).
function owner(open, bodies = () => []) {
  heard.keydown.length = 0;
  heard.keyup.length = 0;
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 2000);
  const walker = createWalker(camera, { addEventListener() {} }, () => false, () => walk, open, bodies);
  heard.keydown.forEach((fn) => fn({ code: 'KeyW', target: null, preventDefault() {} }));
  return walker;
}
// Stand at (x, z) facing (lx, lz).
const stand = (walker, [x, z], [lx, lz]) => walker.go(new THREE.Vector3(x, 0, z), new THREE.Vector3(lx, B.EYE, lz), 0);
// Walk toward (x, z), turning to it every frame, for at most `most` seconds: whether the feet
// got within `tol` of it on the floor.
// `each(feet)` is told every frame's step.
function walkTo(walker, [x, z], tol = 0.3, most = 6, each = () => {}) {
  for (let t = 0; t < most; t += 1 / 60) {
    const f = walker.feet;
    if (Math.hypot(f.x - x, f.z - z) < tol) return f.y === 0;
    walker.face(Math.atan2(-(x - f.x), -(z - f.z)));
    walker.update(1 / 60);
    each(f);
  }
  return false;
}

// Round a bay's droid area, in its own frame ([u, v]: along the gallery from the door, in from
// the glass): in at the door, round the cradle and behind it, along the racks to each bench's
// end and the droids' work spots, past the console and out the way it came.
const ROUND = [
  ['the plaza before the door', 0, -3],
  ['the doorway', 0, 0.3],
  ['inside the door', 0, 2.5],
  ['before the cradle', 2.2, 3.2],
  ['beside the cradle', 4.4, 5.0],
  ['behind the cradle', 2.2, 7.0],
  ['before the right rack', 1.7, 7.4],
  ['before the left rack', -1.9, 7.4],
  ['the left bench\'s droid spot', -5.2, 6.8],
  ['the left bench\'s end', -7.2, 7.6],
  ['the cradle\'s droid spot', 0.1, 5.0],
  ['behind the cradle again', 2.2, 7.0],
  ['the right bench\'s droid spot', 5.0, 6.8],
  ['the right bench\'s end', 7.0, 7.6],
  ['beside the cradle again', 4.4, 5.0],
  ['before the cradle again', 2.2, 3.2],
  ['before the console', -3.4, 3.0],
  ['inside the door again', 0, 2.5],
  ['the doorway again', 0, 0.3],
  ['the plaza again', 0, -3],
];

test('the owner walks in through each crew bay\'s open door, all round its droid area and out again', () => {
  const bays = B.baysOf(plan);
  assert.equal(bays.length, Object.keys(STORYBOARD).length, 'a machine has no crew bay');
  for (const bay of bays) {
    assert.equal(bay.parts.length, B.BAY_PARTS.length, `${bay.machine}'s bay is missing a part`);
    const walker = owner(() => true);
    const [, u0, v0] = ROUND[0];
    stand(walker, B.inBay(bay, u0, v0), B.inBay(bay, 0, 2.5));
    for (const [what, u, v] of ROUND.slice(1)) {
      const to = B.inBay(bay, u, v);
      const f = walker.feet;
      assert.ok(walkTo(walker, to), `in ${bay.machine}'s bay the owner stopped at [${f.x.toFixed(2)}, ${f.y.toFixed(2)}, ${f.z.toFixed(2)}] on the way to ${what}`);
    }
  }
});

test('the owner walks into the gallery from the stores lane through either end\'s open door', () => {
  for (const side of [-1, 1]) {
    const door = B.laneDoorOf(plan, side);
    const walker = owner(() => true);
    stand(walker, [door.x - side * 2.5, door.z], [door.x, door.z]);
    const f = walker.feet;
    assert.ok(walkTo(walker, [door.x + side * 2.5, door.z]), `the owner stopped at [${f.x.toFixed(2)}, ${f.z.toFixed(2)}] going in at the ${side < 0 ? 'left' : 'right'} end`);
  }
});

test('a shut door keeps the owner out of the gallery', () => {
  for (const bay of B.baysOf(plan)) {
    const walker = owner(() => false);
    stand(walker, B.inBay(bay, 0, -3), B.inBay(bay, 0, 2.5));
    assert.ok(!walkTo(walker, B.inBay(bay, 0, 2.5)), `the owner walked through ${bay.machine}'s shut door`);
  }
  for (const side of [-1, 1]) {
    const door = B.laneDoorOf(plan, side);
    const walker = owner(() => false);
    stand(walker, [door.x - side * 2.5, door.z], [door.x, door.z]);
    assert.ok(!walkTo(walker, [door.x + side * 2.5, door.z]), 'the owner walked through a shut door at the gallery\'s end');
  }
});

test('a droid at work in a bay is walked round, never through', () => {
  const R = 0.62 + 0.3;                             // an astromech's floor and the owner's half width, as crew.js bodies has it
  for (const bay of B.baysOf(plan)) {
    const droids = B.BAY_WORK.map((spot) => ({ kind: 'circle', at: B.inBay(bay, spot.u, spot.v), r: R, low: -1, high: 3 }));
    const walker = owner(() => true, () => droids);
    stand(walker, B.inBay(bay, 0, 2.5), B.inBay(bay, 0.1, 7));
    let nearest = Infinity;
    const watch = (f) => {
      for (const droid of droids) nearest = Math.min(nearest, Math.hypot(f.x - droid.at[0], f.z - droid.at[1]));
    };
    // Straight at the droid working at the cradle, for the floor behind it: the owner stops at it.
    assert.ok(!walkTo(walker, B.inBay(bay, 0.1, 7), 0.3, 3, watch), `the owner walked through ${bay.machine}'s cradle droid`);
    // Round it, past its side away from the cradle, to the same floor behind it.
    for (const [u, v] of [[-1.6, 3.6], [-1.6, 6.4], [0.1, 7]]) {
      const f = walker.feet;
      assert.ok(walkTo(walker, B.inBay(bay, u, v), 0.3, 6, watch), `in ${bay.machine}'s bay the owner stopped at [${f.x.toFixed(2)}, ${f.z.toFixed(2)}] going round the cradle droid`);
    }
    assert.ok(nearest >= R - 1e-6, `the owner came ${nearest.toFixed(2)} m from a droid's middle in ${bay.machine}'s bay`);
  }
});

test('jumping through each doorway into the gallery, the head keeps under its lintel and the owner still gets through', () => {
  const CROWN = 0.15;                               // walker.js: the head over the eye
  const lintels = walk.areas[0].overhead;
  assert.equal(lintels.length, B.baysOf(plan).length + 2, 'a doorway has no lintel over it');
  const ways = [
    ...B.baysOf(plan).map((bay) => [bay.machine, B.inBay(bay, 0, -3), B.inBay(bay, 0, 2.5)]),
    ...[-1, 1].map((side) => {
      const door = B.laneDoorOf(plan, side);
      return [`the lane's ${side < 0 ? 'left' : 'right'} end`, [door.x - side * 2.5, door.z], [door.x + side * 2.5, door.z]];
    }),
  ];
  for (const [what, from, to] of ways) {
    const walker = owner(() => true);
    stand(walker, from, to);
    let jumps = 0;
    let highest = -Infinity;                        // the head's highest under a lintel
    const watch = (f) => {
      if (walker.hop() === 0) {
        heard.keydown.forEach((fn) => fn({ code: 'Space', target: null, repeat: false, preventDefault() {} }));
        jumps += 1;
      }
      if (lintels.some((lintel) => within(lintel, f.x, f.z))) highest = Math.max(highest, walker.position.y + CROWN - B.DOOR_H);
    };
    const f = walker.feet;
    assert.ok(walkTo(walker, to, 0.3, 8, watch), `jumping, the owner stopped at [${f.x.toFixed(2)}, ${f.z.toFixed(2)}] going through ${what}'s doorway`);
    assert.ok(jumps > 1, `the owner did not jump at ${what}'s doorway`);
    assert.ok(highest > -Infinity, `the owner never stood under ${what}'s lintel`);
    assert.ok(highest <= 1e-9, `the head rose ${highest.toFixed(3)} m into ${what}'s lintel`);
  }
});
