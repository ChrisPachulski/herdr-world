// The rig's walk (walk.mjs): a waypoint that is reached or passed is never turned back to.
//   bash ~/.claude/tools/heavy/heavy suite --cwd <rig> -- walk.test.mjs
// No browser: a stand-in page whose feet go one slow frame's stride (0.275 m) the way they face
// between two looks while W is down, and one frame more before W comes up, as the page does under
// load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { poll, passed, walkTo, route } from './walk.mjs';

const STRIDE = 0.275;
const EAST = -Math.PI / 2;                                    // the yaw that walks toward +x
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
function standIn({ x = 0, z = 0, yaw = 0, area = () => 'room', shove = null } = {}) {
  const feet = { x, y: 0, z, yaw };
  const trail = [];
  const keys = [];
  let held = false;
  const frame = () => {
    if (!held) return;
    feet.x -= Math.sin(feet.yaw) * STRIDE;
    feet.z -= Math.cos(feet.yaw) * STRIDE;
    shove?.(feet, trail.length);
    trail.push({ x: feet.x, z: feet.z, yaw: feet.yaw, where: area(feet) });
  };
  globalThis.window = { herdrWorld: { voyage: { drive: () => ({ feet }), report: () => ({ cabin: { where: area(feet) } }) } } };
  const page = {
    evaluate: async (asked, told) => asked(told),
    waitForTimeout: async () => frame(),
    keyboard: {
      down: async (code) => { keys.push(`down ${code}`); held = true; },
      up: async (code) => { frame(); keys.push(`up ${code}`); held = false; },  // W comes up a frame late
    },
  };
  return { page, feet, trail, keys, frame, hold: (on) => { held = on; } };
}
const forward = (trail) => trail.every((step, i) => i === 0 || step.x >= trail[i - 1].x);
// The Kestrel's way out as it was: a doorway at x 0.88, a waypoint 12 cm past it, tol 0.15.
const DOORWAY = 0.88;
const kestrel = () => standIn({ x: 0.819 - 2 * STRIDE, z: 2.15, area: (f) => (f.x > DOORWAY ? 'porch' : 'room') });
const LEDGE = [1.0, 0, 2.15];

test('the stand-in shows the fault: turn first, and the last frame walks the feet back in', async () => {
  const world = kestrel();
  const turnFirst = () => {
    const f = world.feet;
    f.yaw = Math.atan2(-(LEDGE[0] - f.x), -(LEDGE[2] - f.z));
    return { x: f.x, where: f.x > DOORWAY ? 'porch' : 'room' };
  };
  turnFirst();
  world.hold(true);
  let seen = turnFirst();
  while (seen.where !== 'porch') { world.frame(); seen = turnFirst(); }
  await world.page.keyboard.up('KeyW');
  assert.deepEqual(world.trail.slice(-3).map((s) => [+s.x.toFixed(3), s.where]), [[0.819, 'room'], [1.094, 'porch'], [0.819, 'room']]);
});

test('a waypoint the feet crossed out past is not turned back to', async () => {
  const world = kestrel();
  const got = await walkTo(world.page, LEDGE, { where: 'porch', tol: 0.15 });
  assert.equal(got.ok, true);
  assert.equal(got.where, 'porch');
  assert.ok(near(got.at[0], 1.094, 1e-6), `reached at ${got.at[0]}`);
  assert.ok(forward(world.trail), JSON.stringify(world.trail));
  assert.ok(world.trail.every((s) => near(s.yaw, EAST)), 'the heading never left the way out');
  assert.equal(world.trail.at(-1).where, 'porch', 'the frame before W came up kept the feet out');
  assert.ok(world.feet.x > 1.094, 'that frame went on, not back');
  assert.deepEqual(world.keys, ['down KeyW', 'up KeyW']);
});

test('a waypoint passed between two looks counts as reached and leaves the heading alone', async () => {
  const world = standIn();
  const got = await walkTo(world.page, [0.9, 0, 0], { tol: 0.05 });
  assert.equal(got.ok, true);
  assert.ok(near(got.at[0], 4 * STRIDE), 'reached on the stride that passed it, 0.2 m beyond');
  assert.ok(forward(world.trail));
  assert.ok(near(world.feet.yaw, EAST));
  assert.ok(near(world.feet.x, 5 * STRIDE), 'the last frame carried on');
});

test('feet that stand on the waypoint already are not turned and take no step', async () => {
  const world = standIn({ x: 1.0, z: 1.0, yaw: 1.23 });
  const got = await walkTo(world.page, [1.1, 0, 0.9], { tol: 0.3 });
  assert.deepEqual(got, { ok: true, at: [1.0, 0, 1.0], where: 'room' });
  assert.equal(world.feet.yaw, 1.23);
  assert.deepEqual(world.keys, []);
  assert.deepEqual(world.trail, []);
});

test('a waypoint not yet reached is turned to at every look, so feet pushed aside still get there', async () => {
  const world = standIn({ shove: (f, n) => { if (n === 2) f.z += 0.6; } });
  const got = await walkTo(world.page, [3, 0, 0], { tol: 0.2 });
  assert.equal(got.ok, true);
  assert.ok(Math.hypot(got.at[0] - 3, got.at[2]) < 0.2 + STRIDE);
  assert.ok(world.trail.some((s) => !near(s.yaw, EAST)), 'the heading followed the waypoint');
});

test('feet that start in the area walk to the waypoint itself; feet that cross into it stop there', async () => {
  const out = standIn({ area: () => 'porch' });
  const walked = await walkTo(out.page, [2, 0, 0], { where: 'porch', tol: 0.2 });
  assert.ok(walked.ok && Math.abs(walked.at[0] - 2) < 0.2 + STRIDE, `walked to ${walked.at[0]}`);
  const inside = standIn({ area: (f) => (f.x > 0.5 ? 'porch' : 'room') });
  const crossed = await walkTo(inside.page, [2, 0, 0], { where: 'porch', tol: 0.2 });
  assert.ok(crossed.ok && near(crossed.at[0], 2 * STRIDE), `stopped at ${crossed.at[0]}`);
});

test('route walks every waypoint and takes the area for the last one only', async () => {
  const world = standIn({ area: (f) => (f.x > 0.5 ? 'porch' : 'room') });
  const got = await route(world.page, [[1.5, 0, 0], [1.5, 0, -1.5]], { where: 'porch', tol: 0.2 });
  assert.equal(got.ok, true);
  assert.ok(world.trail.some((s) => s.x > 1.2), 'the first waypoint was walked to, past the threshold');
  assert.ok(world.feet.z < -1.0, 'and the second');
});

test('feet that cannot move stop the walk as failed', async () => {
  const world = standIn({ shove: (f) => { f.x = 0; f.z = 0; } });
  const quiet = console.log;
  console.log = () => {};
  try {
    const got = await walkTo(world.page, [3, 0, 0], { label: 'wall' });
    assert.equal(got.ok, false);
  } finally {
    console.log = quiet;
  }
});

test('the look measures a stride as `passed` does', () => {
  const cases = [[{ x: 0, z: 0 }, { x: 1, z: 0 }, [0.5, 0, 0.3]], [{ x: 0, z: 0 }, { x: 0, z: -0.3 }, [0.1, 0, -0.6]], [{ x: 2, z: 1 }, { x: 2, z: 1 }, [2.2, 0, 1]], [{ x: -1, z: 4 }, { x: 0.5, z: 3 }, [0, 0, 3.4]]];
  for (const [a, b, target] of cases) {
    const d = passed(a, b, target);
    const world = standIn({ x: b.x, z: b.z });
    assert.equal(poll({ target, tol: d + 1e-9, last: a }).reached, true, JSON.stringify([a, b, target]));
    standIn({ x: b.x, z: b.z });
    assert.equal(poll({ target, tol: d - 1e-9, last: a }).reached, false, JSON.stringify([a, b, target]));
    assert.ok(world.feet);
  }
});
