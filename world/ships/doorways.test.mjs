// Checks on walking through a ship's doorways at any stride: the stride cut at a doorway
// (walkThrough in world/floorplan.js), and the three ships whose floor once ran on past an open
// doorway for less than a slow frame's stride, with their old strips put back.
//
//   node --test world/ships/doorways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hulls' lettering and screens are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { standAt, walkStep, walkThrough, strideOver, wentThrough, doorwayOf, STROLL, FRAME, STRIDE, OVERSTEP } = await import('../floorplan.js');
const { doorStrides, footing } = await import('./doorways.mjs');
const { default: planetexpress } = await import('./planetexpress.js');
const { default: heron } = await import('./heron.js');
const { default: twinhull } = await import('./twinhull.js');
const HERON = await import('./heron/plan.js');
const TWINHULL = await import('./twinhull/plan.js');

// ---- a stride cut at a doorway ----

// A room whose floor runs `past` metres on beyond its doorway at z = 0, which faces +z, and a
// porch beyond it whose floor comes `back` metres in through the doorway.
function pair(past, back = 0.5) {
  const room = { climb: 0.45, areas: [{ id: 'room', shapes: [{ kind: 'rect', at: [0, (past - 4) / 2], half: [1, (past + 4) / 2], y: 0 }] }] };
  const porch = (x, z) => (Math.abs(x) <= 1 && z >= -back && z <= 6 ? 0 : null);
  const door = { at: [0, 0, 0], bearing: 0, half: 0.6, way: 1, lands: (feet) => porch(feet.x, feet.z) !== null };
  return { room, porch, door, standing: (x, z) => standAt(room, x, z, 0) };
}

test('a stride that would end beyond a thin strip past a doorway is cut just past the doorway', () => {
  const { room, door, standing } = pair(0.07);
  const feet = { x: 0, y: 0, z: -0.1 };
  assert.equal(walkStep(feet, 0, 0.275, standing, room), null, 'the whole stride has no floor under its end and is not taken');
  const step = walkThrough(feet, 0, 0.275, standing, room, [door]);
  assert.ok(step, 'the stride through the doorway is taken');
  assert.ok(Math.abs(step.z - OVERSTEP) < 1e-9, `the feet are set down just past the plane (z = ${step.z})`);
  assert.ok(Math.abs(step.cut - (0.1 + OVERSTEP) / 0.275) < 1e-9, 'and the stride says how much of it was taken');
  assert.ok(wentThrough(door, feet, step));
});

test('a stride that lands on both floors past a doorway is taken whole, as it always was', () => {
  const { room, door, standing } = pair(0.4);
  const step = walkThrough({ x: 0, y: 0, z: -0.1 }, 0, 0.275, standing, room, [door]);
  assert.ok(Math.abs(step.z - 0.175) < 1e-9 && step.cut === undefined);
});

test('a stride that passes no doorway is walkStep, slide and all', () => {
  const { room, door, standing } = pair(0.07);
  for (const [dx, dz] of [[0.2, 0], [0, -0.275], [0.05, 0.05], [0.3, 0.2]]) {
    const feet = { x: 0.85, y: 0, z: -1 };
    assert.deepEqual(walkThrough(feet, dx, dz, standing, room, [door]), walkStep(feet, dx, dz, standing, room));
  }
});

test('no stride goes through a doorway onto no floor', () => {
  const { room, standing } = pair(0.4);
  const door = { at: [0, 0, 0], bearing: 0, half: 0.6, way: 1, lands: () => false };
  assert.equal(walkThrough({ x: 0, y: 0, z: -0.1 }, 0, 0.275, standing, room, [door]), null, 'through the doorway');
  assert.ok(walkThrough({ x: 0, y: 0, z: -0.5 }, 0, 0.275, standing, room, [door]), 'short of it the feet walk as ever');
  assert.ok(walkThrough({ x: 0.9, y: 0, z: -0.1 }, 0, 0.275, standing, room, [door]), 'and beside it, outside its width');
});

test('a stride goes through a doorway ahead of a floor that is still coming, as it always did', () => {
  // A ramp on its way down: no floor past the doorway yet, and one once the doors are fully open.
  const { room, standing } = pair(0.4);
  const door = { at: [0, 0, 0], bearing: 0, half: 0.6, way: 1, lands: (feet, wide = false) => wide };
  const step = walkThrough({ x: 0, y: 0, z: -0.1 }, 0, 0.275, standing, room, [door]);
  assert.ok(step && Math.abs(step.z - 0.175) < 1e-9 && step.cut === undefined, 'the whole stride, uncut');
  const thin = pair(0.07);
  assert.equal(walkThrough({ x: 0, y: 0, z: -0.1 }, 0, 0.275, thin.standing, thin.room, [door]), null, 'and past a thin strip the feet wait for the floor before the cut stride is taken');
});

test('strideOver gives the part of a stride that ends just past the plane, within the doorway only', () => {
  const door = { at: [0, 0, 0], bearing: 0, half: 0.6, way: 1 };
  assert.ok(Math.abs(strideOver(door, 0, -0.2, 0, 0.4) - (0.2 + OVERSTEP) / 0.4) < 1e-12);
  assert.equal(strideOver(door, 0, -0.2, 0, 0.1), null, 'a stride that stops short of the plane');
  assert.equal(strideOver(door, 0, 0.1, 0, 0.4), null, 'a stride that starts past it');
  assert.equal(strideOver(door, 0, -0.2, 0, -0.4), null, 'a stride the other way');
  assert.equal(strideOver(door, 0.8, -0.2, 0, 0.4), null, 'a stride beside the doorway');
  assert.equal(strideOver({ ...door, way: -1 }, 0, 0.2, 0, -0.4) > 0, true, 'a stride in through it');
  assert.equal(doorwayOf(door.at, door.bearing, 0, OVERSTEP).out, OVERSTEP);
});

// ---- the three ships that stopped the owner at an open door ----

const strip = (plan, pick, old) => ({ ...plan, areas: plan.areas.map((area) => ({ ...area, shapes: area.shapes.map((shape) => (pick(shape, area) ? old(shape) : shape)) })) });
const row = (rows, going) => rows.find((entry) => entry.way === 'doors' && entry.going === going);

// Each ship's floor as it was before its own fix (walks-green, 2026-11-29), by what that fix says of it.
const OLD = [
  {
    name: "the Planet Express ship's stair doors, their strip 0.07 m past the doorway",
    going: 'out',
    interior: () => {
      const plan = planetexpress.interior.plan;
      const picked = (shape) => shape.door === true && shape.sill === 0;
      const now = plan.areas.flatMap((area) => area.shapes).filter(picked);
      assert.equal(now.length, 1, 'the strip in the stair doors');
      const old = { ...now[0], at: [now[0].at[0], now[0].at[1] - 0.115], half: [now[0].half[0], 0.35] };
      assert.ok(Math.abs(old.at[1] + old.half[1] - plan.threshold.room[2] - 0.07) < 1e-9, 'the old strip ends 0.07 m past the doorway');
      return { ...planetexpress.interior, plan: strip(plan, picked, () => old) };
    },
  },
  {
    name: "the Heron's cage gate, its strip 5 mm past the gate",
    going: 'out',
    interior: () => {
      const plan = heron.interior.plan;
      const picked = (shape) => shape.door === true && shape.y === HERON.DECKS.cage;
      const now = plan.areas.flatMap((area) => area.shapes).filter(picked);
      assert.equal(now.length, 1, 'the strip in the gate');
      const less = (HERON.OVERRUN - 0.005) / 2;
      const old = { ...now[0], at: [now[0].at[0] + less, now[0].at[1]], half: [now[0].half[0] - less, now[0].half[1]] };
      assert.ok(Math.abs(plan.threshold.room[0] - (old.at[0] - old.half[0]) - 0.005) < 1e-3, 'the old strip ends 5 mm past the gate');
      return { ...heron.interior, plan: strip(plan, picked, () => old) };
    },
  },
  {
    name: "the Twinhull's stair, the porch's floor ending 1 cm past the sill",
    going: 'in',
    interior: () => {
      const plan = twinhull.interior.plan;
      const { STAIR, SILL } = TWINHULL;
      const behind = (x, z) => Math.abs(x) <= STAIR.skirt + 0.04 && z >= STAIR.hinge[2] - 0.3 && z < SILL[2] - 0.01;
      const floor = (x, z, open = 0) => (behind(x, z) ? null : plan.porch.floor(x, z, open));
      assert.notEqual(plan.porch.floor(0, SILL[2] - 0.2, 1), null, 'today the treads run on past the sill');
      return { ...twinhull.interior, plan: { ...plan, porch: { ...plan.porch, floor } } };
    },
  },
];

for (const old of OLD) {
  test(`${old.name}: a whole stride stops the owner at the open door, and a stride cut at the doorway never does`, () => {
    const interior = old.interior();
    // The walk as it was: a frame is one stride, taken only with a floor under its end.
    const was = row(doorStrides(interior, null, true), old.going);
    assert.ok(was.through > 0 && was.refused > 0, `walking ${old.going} as the world did, some strides are refused where others go through (${was.refused} of ${was.walks})`);
    assert.equal(was.first.stride, +(STROLL * FRAME).toFixed(3), 'the slowest frame first');
    // The walk now.
    for (const now of doorStrides(interior)) {
      assert.ok(now.through > 0, `${now.way} ${now.going}: the doorway is walked through`);
      assert.equal(now.refused + now.stranded, 0, `${now.way} ${now.going}: no stride is refused where another goes through, and none strands the owner (${JSON.stringify(now.first)})`);
    }
  });
}

test('a strip that stops at the doorway, or short of where a cut stride sets the feet down, still fails the check', () => {
  const plan = planetexpress.interior.plan;
  const picked = (shape) => shape.door === true && shape.sill === 0;
  const [now] = plan.areas.flatMap((area) => area.shapes).filter(picked);
  const ending = (past) => {
    const less = (now.at[1] + now.half[1] - plan.threshold.room[2] - past) / 2;
    return { ...planetexpress.interior, plan: strip(plan, picked, () => ({ ...now, at: [now.at[0], now.at[1] - less], half: [now.half[0], now.half[1] - less] })) };
  };
  const at = row(doorStrides(ending(0)), 'out');
  assert.equal(at.through, 0, 'a strip that ends on the plane lets no walk out');
  const short = row(doorStrides(ending(OVERSTEP / 2)), 'out');
  assert.ok(short.through === 0 || short.refused > 0, `a strip half of OVERSTEP past the plane lets no walk out, or some and not others (${short.through} through, ${short.refused} refused)`);
  const enough = row(doorStrides(ending(OVERSTEP * 2)), 'out');
  assert.ok(enough.through > 0 && enough.refused + enough.stranded === 0, 'and one 2 mm past it lets every walk out');
});

test("held against the old Planet Express strip, the owner walks out at a slow frame's stride from anywhere before the doors", () => {
  const feet = footing(OLD[0].interior());
  const [doors] = feet.ways;
  let stopped = 0;
  for (let k = 0; k < 40; k += 1) {
    const start = feet.before(doors, 'out', 0, 0.3 - k * 0.007);
    assert.equal(feet.walk({ ...start }, FRAME), 'through', `from ${(0.3 - k * 0.007).toFixed(3)} m before the doors`);
    if (feet.walk({ ...start }, FRAME, true) === 'refused') stopped += 1;
  }
  assert.ok(stopped > 10, `as the world walked before, ${stopped} of 40 of those walks stopped at the doors`);
});

test('a slow frame is walked in strides no longer than STRIDE, so it climbs what a quick frame climbs', () => {
  // A stair too steep for a slow frame's whole stride: 0.4 m up for each 0.2 m forward.
  const stair = { climb: 0.45, threshold: { ship: [0, 0, 20], room: [0, 0, 20], half: 0.5, high: 2 }, porch: { floor: () => 0 }, areas: [{ id: 'stair', shapes: [{ kind: 'rect', at: [0, 0], half: [1, 3], floor: (x, z) => Math.max(0, z) * 2 }] }] };
  const feet = footing({ plan: stair });
  const climbed = (whole) => {
    const at = { where: 'room', x: 0, y: 0, z: -0.5, yaw: Math.PI };
    for (let i = 0; i < 12; i += 1) feet.frame(at, FRAME, whole);
    return at.z;
  };
  assert.ok(STROLL * FRAME * 2 > stair.climb && STRIDE * 2 <= stair.climb, 'the fixture: a whole slow stride rises more than a step, a cut one does not');
  assert.ok(climbed(true) < 0.1, 'one stride a frame stops at the foot of the stair');
  assert.ok(climbed(false) > 2.5, 'strides of STRIDE climb it');
});
