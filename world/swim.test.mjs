// The breath's timing, and that no swimmer is ever stuck: the TARDIS's pool swum at random, from every
// part of it, and always got out of.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AIR, FLOAT, FEET, createBreath, breathe, airOf, createSwimmer, swim, cellsAt, nearest, wayOut, over, stands, move } from './swim.js';
import { standAt } from './floorplan.js';
import { PLAN, POOL, BATH, LEVEL, GROTTO, BOARD, bathY } from './ships/tardis/plan.js';

const water = PLAN.areas.find((area) => area.water).water;
const DT = 1 / 60;
const idle = { ahead: 0, across: 0, rise: 0, yaw: 0, pitch: 0 };
const firm = (x, z) => !!standAt(PLAN, x, z, LEVEL);
const held = (seconds, dt = DT, more = {}) => {
  const breath = createBreath();
  const said = [];
  for (let t = 0; t < seconds - 1e-6; t += dt) said.push(breathe(breath, dt, { under: true, ...more }));
  return { breath, said: said.filter(Boolean) };
};

test('three minutes under before anything is felt, a sign seen well before, and thirty seconds of its edge', () => {
  assert.deepEqual(airOf(held(55).breath, true), { left: 1 - held(55).breath.held / AIR.lasts, sign: 0, faint: 0 });
  assert.ok(airOf(held(100).breath, true).sign === 1, 'the ring is up');
  assert.equal(airOf(held(179).breath, true).faint, 0);
  assert.ok(airOf(held(195).breath, true).faint > 0.45);
  assert.deepEqual(held(205).said, []);
  assert.deepEqual(held(212).said, ['spent']);
});

test('the breath runs the same at any frame rate, and not at all while something is read', () => {
  for (const dt of [1 / 144, 1 / 30, 0.05]) assert.ok(Math.abs(held(120, dt).breath.held - 120) < 0.1);
  assert.equal(held(600, DT, { paused: true }).breath.held, 0);
});

test('any breath above water fills it within a few seconds, with a gasp only after it gave out', () => {
  const { breath } = held(212);
  assert.equal(breathe(breath, DT, { under: false }), 'gasp');
  for (let t = 0; t < AIR.refill; t += DT) assert.equal(breathe(breath, DT, { under: false }), null);
  assert.equal(breath.held, 0);
  const long = held(90).breath;
  assert.equal(breathe(long, DT, { under: false }), 'breath');
  assert.equal(breathe(held(5).breath, DT, { under: false }), null);
});

// Every place in the water on a grid, with heights from its floor to its top.
function* places(step = 0.45) {
  const [cx, cz] = POOL.water.at;
  for (let x = cx - 5; x < cx + 11; x += step) {
    for (let z = cz - 4; z < cz + 4; z += step) {
      for (const { cell, lo, hi } of cellsAt(water, x, z)) {
        const top = cell.open ? water.surface - 0.1 : hi;
        for (const k of [0.02, 0.5, 0.98]) if (top > lo) yield { x, y: lo + (top - lo) * k, z };
      }
    }
  }
}

test('whoever runs out of breath anywhere in the water, the chamber too, floats up to the air by themselves', () => {
  let count = 0;
  let longest = 0;
  for (const at of places()) {
    const s = createSwimmer(at);
    s.under = true;
    let t = 0;
    while (s.under && t < 40) {
      swim(water, s, DT, { ...idle, ahead: 1, pitch: -1 }, { spent: true });
      t += DT;
    }
    assert.ok(!s.under, `still under after 40 s from ${JSON.stringify(at)}: ${JSON.stringify(s)}`);
    longest = Math.max(longest, t);
    count += 1;
  }
  assert.ok(count > 300 && longest < 20, `${count} places, ${longest.toFixed(1)} s at most`);
});

// Swims to a point by looking at it and stroking ahead.
function to(s, [x, y, z], reach = 0.35, most = 30) {
  for (let t = 0; t < most; t += DT) {
    const [dx, dy, dz] = [x - s.x, y - s.y, z - s.z];
    const flat = Math.hypot(dx, dz);
    if (Math.hypot(flat, dy) < reach) return true;
    swim(water, s, DT, { ahead: 1, across: 0, rise: Math.abs(dy) > 0.3 && flat < 0.5 ? Math.sign(dy) : 0, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, flat) });
  }
  return false;
}

test('one swims from the shallows down the well, into the chamber and back, and out at either ladder or over the side', () => {
  const [cx, cz] = POOL.water.at;
  const s = createSwimmer({ x: cx - 1, y: water.surface + FLOAT, z: cz });
  for (const at of [[cx + 3.5, BATH.deep + 1, cz], [cx + 5.5, BATH.deep + 1, cz], [...[GROTTO.at[0], BATH.deep + 2, GROTTO.at[1]]], [cx + 5.5, BATH.deep + 1, cz], [cx + 3, BATH.deep + 2, cz], [cx + 2, water.surface + FLOAT, cz + 1]]) assert.ok(to(s, at), `reached ${at}: ${JSON.stringify(s)}`);
  for (const ladder of water.ladders) {
    assert.ok(to(s, [ladder.at[0], water.surface + FLOAT, ladder.at[1] - 0.45], 0.12));
    const way = wayOut(water, s, Math.PI, false, firm);
    assert.ok(way && firm(way.to[0], way.to[2]), 'the ladder leads to the deck');
  }
  for (const [yaw, x, z] of [[Math.PI, cx + 1, cz + 3.5], [0, cx + 1, cz - 3.5], [-Math.PI / 2, cx + 4.5, cz + 1.5], [-Math.PI / 2, cx + 4.5, cz], [Math.PI / 2, cx - 4.5, cz - 2]]) {
    const way = wayOut(water, { ...createSwimmer({ x, y: water.surface + FLOAT, z }) }, yaw, true, firm);
    assert.ok(way && firm(way.to[0], way.to[2]), `out over the side at ${x}, ${z}`);
  }
});

test('swum at random for an hour, the eye never leaves the water, passes no wall and always comes up again', () => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const s = createSwimmer({ x: POOL.water.at[0], y: water.surface, z: POOL.water.at[1] });
  let input = idle;
  for (let k = 0; k < 3600 * 20; k += 1) {
    if (k % 30 === 0) input = { ahead: Math.round(rand() * 2 - 0.6), across: Math.round(rand() * 2 - 1), rise: Math.round(rand() * 2 - 1), yaw: rand() * 7, pitch: rand() * 2.8 - 1.4 };
    swim(water, s, 0.05, input, { lap: 0.03 * Math.sin(k) });
    const here = cellsAt(water, s.x, s.z);
    assert.ok(here.some(({ lo, hi }) => s.y >= lo - 1e-6 && s.y <= hi + 1e-6), `in the water at ${JSON.stringify(s)}`);
  }
  assert.ok(to(s, [POOL.water.at[0] + 4, BATH.deep + 1, POOL.water.at[1]]) && to(s, [POOL.water.at[0], water.surface + FLOAT, POOL.water.at[1]]), 'and up');
});

test('a jump from any edge and a step off the board end in the water, never on the lip', () => {
  const [cx, cz] = POOL.water.at;
  const starts = [[cx - 5.7, cz, 1, 0], [cx + 5.7, cz + 2, -1, 0], [cx, cz + 4.7, 0, -1], [cx, cz - 4.7, 0, 1], [cx + 1, cz + 4.7, 0.05, 0], [cx - 5.7, cz + 4.7, 0, 0]];
  for (const [x, z, dx, dz] of starts) for (const pace of [0, 1, 5.5]) for (const dt of [1 / 120, 0.05]) {
    const s = createSwimmer({ x, y: LEVEL + FEET + 0.3, z, vx: dx * pace, vy: 2, vz: dz * pace, falling: true });
    let splash = 0;
    let t = 0;
    for (; t < 12 && (s.falling || s.under || t < 1); t += dt) splash += swim(water, s, dt, idle).filter((e) => e.kind === 'splash').length;
    assert.ok(splash === 1 && !s.falling && over(water, s.x, s.z), `one splash, and in: ${splash} ${JSON.stringify(s)}`);
    assert.ok(!s.under, 'and borne up again without a key');
  }
  assert.ok(BOARD.tip < cx + 4.58, 'the board ends over water one can come up in');
});

test('the floor is waded exactly as far as one stands, and the walk ends only where one floats', () => {
  const x0 = POOL.water.at[0] - POOL.water.half[0];
  let last = null;
  for (let u = 0.5; u < BATH.wade; u += 0.02) {
    const y = bathY(x0 + u);
    assert.ok(standAt(PLAN, x0 + u, POOL.water.at[1], y), `a floor to wade at ${u}`);
    if (stands(water, y)) last = u;
  }
  assert.ok(last < BATH.wade - 0.06, `afloat (${last}) before the wading floor ends (${BATH.wade})`);
});

test('a swimmer put down in a wall is set in the water beside it', () => {
  const [cx, cz] = POOL.water.at;
  for (const at of [[cx + 5, BATH.deep + 1, cz + 3], [cx - 7, water.surface, cz], [cx + 6, BATH.deep + 3.4, cz]]) {
    const back = nearest(water, ...at);
    assert.ok(back && Math.hypot(back.x - at[0], back.z - at[2]) < 3);
    assert.ok(move(water, { ...back }, 0, 0.01, 0));
  }
});
