// The Manta's own tests: the floor plan's joins, the way aboard up the ladder and the walkway, the
// canopy and the ladder at rest and run out, the nav lamps' sides, and the engines and the nose on
// the berth and lifting off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedJoins } from '../testkit.mjs';
import { standAt, walkStep, doorwayOf } from '../../floorplan.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { buildShip } = await import('../index.js');
const { default: manta } = await import('../manta.js');
const plan = await import('./plan.js');
const flight = await import('./flight.js');

const PLAN = manta.interior.plan;
const opened = { ...PLAN, areas: PLAN.areas.map((area) => ({ ...area, shapes: area.shapes.map(({ door, ...shape }) => shape) })) };
const CLIMB = PLAN.climb;

// Strides from `from` to `to` along one line, each `step` long, the level carried by `level(x, z)`.
function strides(name, plan_, from, to, level, step = 0.15) {
  const joins = [];
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
  for (let i = 0; i < n; i += 1) {
    const a = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n];
    const b = [from[0] + ((to[0] - from[0]) * (i + 1)) / n, from[1] + ((to[1] - from[1]) * (i + 1)) / n];
    joins.push([`${name} at ${a.map((v) => v.toFixed(2)).join(', ')}`, plan_, level(...a), a, b]);
  }
  return joins;
}

test('a stride crosses every join of the plan both ways: the step, the foot step, the well, the companion, both airlock hatches', () => {
  const { WELL, FOOT_STEP, STEP_Y, DECK, COMPANION, AIRLOCK } = plan;
  const joins = [
    ['from the doors onto the step', opened, STEP_Y, [-1.1, 4.7], [-0.75, 4.7]],
    ['from the step onto the foot step', opened, STEP_Y, [-0.66, 4.7], [-0.4, 4.7]],
    ['from the foot step down into the well', opened, FOOT_STEP, [-0.4, 3.7], [-0.4, 3.3]],
    ['from the well into the companion', PLAN, WELL, [0, 3.3], [0, 2.95]],
    ...strides('down the companion', PLAN, [0, COMPANION.z[1] - 0.05], [0, COMPANION.z[0] + 0.05], (_, z) => plan.companionY(z)),
    ['from the companion onto the deck', PLAN, DECK + 0.05, [0, 1.62], [0, 1.4]],
    ['through the inner hatch', PLAN, DECK, [0, -0.6], [0, -1.0]],
    ['through the outer hatch', PLAN, DECK, [0, AIRLOCK.z[0] + 0.15], [0, AIRLOCK.z[0] - 0.2]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the shut canopy keeps the feet off the step, and the raised one lets them on', () => {
  assert.equal(standAt(PLAN, -0.9, 4.7, plan.STEP_Y), null);
  assert.equal(standAt(opened, -0.9, 4.7, plan.STEP_Y)?.area, 'cockpit');
});

test('the way aboard, from the deck up the ladder, along the walkway and over the step to the doors, never rises more than a step', () => {
  const { floor } = plan.PORCH;
  const { LADDER, WALKWAY, DOOR } = plan;
  const path = [LADDER.foot, LADDER.head, WALKWAY.from, [plan.STEP.x[0] + 0.05, DOOR[2]], [DOOR[0], DOOR[2]]];
  let was = floor(...LADDER.foot, 1);
  for (let leg = 0; leg < path.length - 1; leg += 1) {
    const [a, b] = [path[leg], path[leg + 1]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
    for (let i = 1; i <= n; i += 1) {
      const y = floor(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 1);
      assert.ok(Number.isFinite(y), `no floor on leg ${leg} at step ${i}`);
      assert.ok(Math.abs(y - was) <= CLIMB + 1e-9, `a step of ${(y - was).toFixed(3)} m on leg ${leg}`);
      was = y;
    }
  }
  assert.equal(was, plan.STEP_Y);
  assert.equal(floor(...LADDER.foot, 1), 0);
  assert.equal(plan.ladderY(0), LADDER.top);
});

test('the ladder is not stood on until it is down', () => {
  const [x, z] = [plan.LADDER.head[0] + plan.LADDER.dir[0] * 0.6, plan.LADDER.head[1] + plan.LADDER.dir[1] * 0.6];
  assert.equal(plan.PORCH.floor(x, z, 0), null);
  assert.ok(plan.PORCH.floor(x, z, 1) > 0);
});

test('at rest the ladder is stowed in the wing and the canopy is down; run out, the ladder stands on the deck and the canopy is up 30 to 60 degrees', () => {
  const craft = buildShip('manta');
  const { parts } = craft.userData;
  manta.interior.doors(0, parts);
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-12);
  assert.ok(Math.abs(parts.ladder.rotation.x) < 1e-12);
  craft.updateMatrixWorld(true);
  const stowed = parts.ladder.localToWorld(new THREE.Vector3(0, 0, plan.LADDER.long));
  assert.ok(stowed.y > 1.5, `the stowed ladder's end hangs at ${stowed.y.toFixed(2)} m`);
  manta.interior.doors(1, parts);
  craft.updateMatrixWorld(true);
  const foot = parts.ladder.localToWorld(new THREE.Vector3(0, 0, plan.LADDER.long));
  const hull = craft.userData.hull;
  const local = hull.worldToLocal(foot.clone());
  assert.ok(Math.abs(local.y) < 0.12, `the ladder's foot is ${local.y.toFixed(2)} m off the deck`);
  assert.ok(Math.hypot(local.x - plan.LADDER.foot[0], local.z - plan.LADDER.foot[1]) < 0.35, `the ladder's foot is at ${local.x.toFixed(2)}, ${local.z.toFixed(2)}`);
  const degrees = (-parts.canopy.rotation.x * 180) / Math.PI;
  assert.ok(degrees >= 30 && degrees <= 60, `the canopy is up ${degrees.toFixed(1)} degrees`);
});

test('the red lamp is on the port tip and the green on the starboard', () => {
  assert.ok(plan.LAMPS.port.at[0] > 0);
  assert.ok(plan.LAMPS.starboard.at[0] < 0);
  assert.match(plan.LAMPS.port.color, /^#FF/);
  assert.match(plan.LAMPS.starboard.color, /^#3BFF/);
});

test('the doorway\'s box is hidden in the hump: under the shoulder\'s skin, over the belly, below the step it is crossed on', () => {
  const { THRESHOLD, STEP_Y, skinTop, skinBottom } = plan;
  const [x, y, z] = THRESHOLD.ship;
  const deep = Math.max(0.5, THRESHOLD.hollow.deep);
  const top = y + Math.max(THRESHOLD.high, THRESHOLD.hollow.high);
  assert.ok(top < STEP_Y, `the box's top ${top.toFixed(2)} is under the step ${STEP_Y}`);
  for (const dx of [0.04, 0.04 + deep / 2, 0.04 + deep]) {
    for (const dz of [-THRESHOLD.half, 0, THRESHOLD.half]) {
      assert.ok(skinTop(x + dx, z + dz) > top, `the skin over ${(x + dx).toFixed(2)}, ${(z + dz).toFixed(2)} covers the box`);
      assert.ok(skinBottom(x + dx, z + dz) < y, `the belly under ${(x + dx).toFixed(2)}, ${(z + dz).toFixed(2)} is below the box`);
    }
  }
});

test('with the canopy open and the owner in the cockpit the window round it stands in for the glazing', () => {
  const scene = new THREE.Scene();
  const room = manta.interior.build(scene, {});
  const { round, pane } = room.boarding;
  assert.equal(round.userData.outside, 'window');
  assert.equal(pane.userData.outside, 'window');
  assert.deepEqual([round.visible, pane.visible], [false, true]);
  manta.idle(0, {}, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1 });
  assert.deepEqual([round.visible, pane.visible], [true, false]);
  manta.idle(0, {}, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 0 });
  assert.deepEqual([round.visible, pane.visible], [false, true]);
  manta.idle(0, {}, {}, room, { phase: 'docked', zone: 'quarters', ajar: 1 });
  assert.deepEqual([round.visible, pane.visible], [false, true]);
});

test('the engines are cold on the berth, spool up as the ship lifts and run full in the burn', () => {
  assert.equal(flight.throttle({ phase: 'docked' }), 0);
  const early = flight.throttle({ phase: 'lift', flight: 0.1 });
  const late = flight.throttle({ phase: 'lift', flight: 0.6 });
  assert.ok(early > 0 && late > early);
  assert.equal(flight.throttle({ phase: 'jump' }), 1);
});

test('the nose comes up as the ship lifts off and is level on the berth and before it flies out', () => {
  const parts = { pivot: new THREE.Group() };
  flight.pose(parts, { phase: 'docked' });
  assert.ok(Math.abs(parts.pivot.rotation.x) < 1e-12);
  flight.pose(parts, { phase: 'lift', flight: 0.4 });
  assert.ok(parts.pivot.rotation.x < -0.03);
  flight.pose(parts, { phase: 'lift', flight: 0.95 });
  assert.ok(Math.abs(parts.pivot.rotation.x) < 1e-12);
});

// The lowest point of everything under `root` that is drawn: nothing hidden, nothing under a hidden
// group.
function lowestDrawn(root) {
  root.updateMatrixWorld(true);
  let low = Infinity;
  const visit = (object) => {
    if (!object.visible) return;
    if (object.isMesh) low = Math.min(low, new THREE.Box3().setFromObject(object).min.y);
    for (const child of object.children) visit(child);
  };
  visit(root);
  return low;
}

test('the ship stands on three legs, each wheel pair on the deck where the plan puts it', async () => {
  const { stanceOf } = await import('../index.js');
  const craft = buildShip('manta');
  const { gear } = stanceOf(craft);
  assert.equal(gear.length, 3);
  const { GEAR } = plan;
  const spots = [[0, GEAR.nose.at[1]], [GEAR.main.at[0], GEAR.main.at[1]], [-GEAR.main.at[0], GEAR.main.at[1]]];
  for (const [x, z] of spots) {
    const stands = gear.some(({ object }) => {
      const box = new THREE.Box3().setFromObject(object);
      return Math.abs(box.min.y) < 0.02 && box.min.x < x && box.max.x > x && box.min.z < z && box.max.z > z;
    });
    assert.ok(stands, `no leg stands on the deck at ${x}, ${z}`);
  }
});

test('with the gear folded away nothing hangs below the hull, and the bays are shut under the skin', async () => {
  const { setGear, stanceOf } = await import('../index.js');
  const craft = buildShip('manta');
  setGear(craft, 1);
  for (const item of stanceOf(craft).ground) item.object.visible = false;
  assert.ok(lowestDrawn(craft) >= 0.2, `something reaches down to ${lowestDrawn(craft).toFixed(2)} m`);
  // Straight up into the middle of each bay, the first thing drawn is its shut door, just under
  // the skin.
  const { GEAR } = plan;
  const drawn = (object) => {
    for (let up = object; up; up = up.parent) if (!up.visible) return false;
    return true;
  };
  for (const [x, z] of [[0, 5.7], [GEAR.main.at[0] + 0.1, GEAR.main.at[1]], [-GEAR.main.at[0] - 0.1, GEAR.main.at[1]]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, -1, z), new THREE.Vector3(0, 1, 0));
    const meshes = [];
    craft.traverse((object) => object.isMesh && meshes.push(object));
    const hit = ray.intersectObjects(meshes, false).find((h) => drawn(h.object));
    const skin = plan.skinBottom(x, z);
    assert.ok(hit && hit.point.y < skin - 0.004 && hit.point.y > skin - 0.03, `under the bay at ${x}, ${z} the first thing is at ${hit?.point.y.toFixed(3)}, the skin at ${skin.toFixed(3)}`);
  }
});

///////////////
// The hold
///////////////

// The hold built into a scene of its own: the parts build returned, and the hold's zone.
function holdBuilt() {
  const scene = new THREE.Scene();
  const parts = manta.interior.build(scene, {});
  return { parts, zone: scene.getObjectByName('zone:hold') };
}

test('the hold keeps within its 24,000 triangles and its three lamps', () => {
  const { zone } = holdBuilt();
  let triangles = 0;
  let lights = 0;
  zone.traverse((object) => {
    if (object.isMesh) triangles += (object.geometry.index ? object.geometry.index.count : object.geometry.attributes.position.count) / 3;
    if (object.isLight) lights += 1;
  });
  assert.ok(triangles <= 24000, `the hold has ${triangles} triangles`);
  assert.equal(lights, 3);
});

test('the cargo stands along the walls and leaves the aisle clear', () => {
  const { zone } = holdBuilt();
  const cargo = [];
  zone.traverse((object) => object.isMesh && object.name.startsWith('hold-cargo-') && cargo.push(object));
  assert.ok(cargo.length >= 5, `only ${cargo.length} kinds of cargo`);
  const v = new THREE.Vector3();
  for (const object of cargo) {
    const at = object.geometry.attributes.position;
    for (let i = 0; i < at.count; i += 1) {
      v.fromBufferAttribute(at, i);
      assert.ok(Math.abs(v.x) >= plan.HOLD.aisle, `${object.name} reaches into the aisle at x ${v.x.toFixed(2)}`);
    }
  }
});

test('the ramp lever has no act, runs the ramp down and back up, and shows the hangar only while it is down', () => {
  const { parts, zone } = holdBuilt();
  const lever = manta.interior.controls.find((control) => control.id === 'hold-ramp');
  assert.ok(lever && !lever.act);
  assert.ok(zone.getObjectByName(lever.part), `no ${lever.part} in the hold`);
  const pane = zone.getObjectByName('hold-ramp-window');
  assert.equal(pane.userData.outside, 'window');
  assert.equal(parts.hold.ramp, 0);
  assert.equal(pane.visible, false);
  lever.move(0, parts, { on: true, count: 1 });
  lever.move(0.5, parts, { on: true, count: 1 });
  assert.ok(parts.hold.ramp > 0.2 && parts.hold.ramp < 0.8, `half way the ramp is at ${parts.hold.ramp}`);
  lever.move(1, parts, { on: true, count: 1 });
  assert.equal(parts.hold.ramp, 1);
  assert.equal(pane.visible, true);
  assert.ok(Math.abs(parts.hold.turn.rotation.x - plan.rampTurn(1)) < 1e-9);
  lever.move(0, parts, { on: false, count: 2 });
  lever.move(1, parts, { on: false, count: 2 });
  assert.equal(parts.hold.ramp, 0);
  assert.equal(pane.visible, false);
});

test('off the berth the ramp is shut and the lever cannot lower it', async () => {
  const { parts } = holdBuilt();
  const lever = manta.interior.controls.find((control) => control.id === 'hold-ramp');
  lever.move(1, parts, { on: true, count: 1 });
  assert.equal(parts.hold.ramp, 1);
  const { idle } = await import('./hold.js');
  idle(1, parts.hold, { phase: 'lift' });
  assert.equal(parts.hold.ramp, 0);
  lever.move(0, parts, { on: true, count: 2 });
  lever.move(1, parts, { on: true, count: 2 });
  assert.equal(parts.hold.ramp, 0);
});

// The drawn room against the plan, the canopy up and the ladder down: every triangle the eye can meet, kept in a
// grid of half-metre cells.
///////////////
function drawnRoom() {
  const scene = new THREE.Scene();
  const m = kit(manta.accent, manta.paint);
  const room = manta.interior.build(scene, m);
  manta.interior.doors(1, manta.build(new THREE.Group(), m), room);
  scene.updateMatrixWorld(true);
  const CELL = 0.5;
  const tris = [];
  const cells = new Map();
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible || a.userData?.outside === 'window') return false; return true; };
  const solid = (mat) => mat && mat.visible !== false && mat.colorWrite !== false && mat.blending !== THREE.AdditiveBlending && !(mat.transparent && mat.opacity < 0.3);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const one = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  scene.traverse((o) => {
    if (!o.isMesh || !shown(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const { attributes: { position }, index } = o.geometry;
    const n = index ? index.count : position.count;
    const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (let copy = 0; copy < (o.isInstancedMesh ? o.count : 1); copy += 1) {
      world.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(copy, one); world.multiply(one); }
      for (const group of groups) {
        const mat = mats[group.materialIndex ?? 0];
        if (!solid(mat)) continue;
        for (let t = group.start; t < Math.min(n, group.start + group.count); t += 3) {
          for (let c = 0; c < 3; c += 1) v[c].fromBufferAttribute(position, index ? index.getX(t + c) : t + c).applyMatrix4(world);
          const tri = { a: v[0].toArray(), b: v[1].toArray(), c: v[2].toArray(), side: mat.side, name: o.name || o.parent?.name || '' };
          const id = tris.push(tri) - 1;
          const lo = [0, 1, 2].map((d) => Math.floor(Math.min(tri.a[d], tri.b[d], tri.c[d]) / CELL));
          const hi = [0, 1, 2].map((d) => Math.floor(Math.max(tri.a[d], tri.b[d], tri.c[d]) / CELL));
          for (let i = lo[0]; i <= hi[0]; i += 1) for (let j = lo[1]; j <= hi[1]; j += 1) for (let k = lo[2]; k <= hi[2]; k += 1) {
            const key = `${i},${j},${k}`;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(id);
          }
        }
      }
    }
  });
  const near = (lo, hi) => {
    const out = new Set();
    const a = lo.map((x) => Math.floor(x / CELL));
    const b = hi.map((x) => Math.floor(x / CELL));
    for (let i = a[0]; i <= b[0]; i += 1) for (let j = a[1]; j <= b[1]; j += 1) for (let k = a[2]; k <= b[2]; k += 1) for (const id of cells.get(`${i},${j},${k}`) ?? []) out.add(id);
    return [...out].map((id) => tris[id]);
  };
  return { near };
}
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
// Where the segment from o to o + d meets a triangle (0..1 along it), or null; `front` takes only
// faces drawn toward o.
function meet(o, d, tri, front) {
  const e1 = sub(tri.b, tri.a);
  const e2 = sub(tri.c, tri.a);
  const p = cross(d, e2);
  const det = dot(e1, p);
  if (Math.abs(det) < 1e-12) return null;
  if (front && ((tri.side === THREE.FrontSide && det < 0) || (tri.side === THREE.BackSide && det > 0))) return null;
  const s = sub(o, tri.a);
  const u = dot(s, p) / det;
  if (u < -1e-9 || u > 1 + 1e-9) return null;
  const q = cross(s, e1);
  const w = dot(d, q) / det;
  if (w < -1e-9 || u + w > 1 + 1e-9) return null;
  const t = dot(e2, q) / det;
  return t >= 0 && t <= 1 ? t : null;
}
function firstHit(drawn, o, to, front = false) {
  const d = sub(to, o);
  let best = null;
  for (const tri of drawn.near(o.map((x, i) => Math.min(x, to[i])), o.map((x, i) => Math.max(x, to[i])))) {
    const t = meet(o, d, tri, front);
    if (t !== null && (!best || t < best.t)) best = { t, tri };
  }
  return best;
}
// The nearest distance from p to a triangle (the closest point on it, after Ericson).
function gap(p, { a, b, c }) {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const to = (q) => Math.hypot(...sub(p, q));
  const along = (o, e, k) => [o[0] + e[0] * k, o[1] + e[1] * k, o[2] + e[2] * k];
  const d1 = dot(ab, sub(p, a));
  const d2 = dot(ac, sub(p, a));
  if (d1 <= 0 && d2 <= 0) return to(a);
  const d3 = dot(ab, sub(p, b));
  const d4 = dot(ac, sub(p, b));
  if (d3 >= 0 && d4 <= d3) return to(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(along(a, ab, d1 / (d1 - d3)));
  const d5 = dot(ab, sub(p, c));
  const d6 = dot(ac, sub(p, c));
  if (d6 >= 0 && d5 <= d6) return to(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(along(a, ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return to(along(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6))));
  return to(along(along(a, ab, vb / (va + vb + vc)), ac, vc / (va + vb + vc)));
}
const nearest = (drawn, p, reach = 0.4) => drawn.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => ({ d: gap(p, tri), name: tri.name })).reduce((best, one) => (one.d < best.d ? one : best), { d: Infinity, name: '' });

// The eye over the feet, grown near the gate as the cabin grows it; and whether the feet are past
// the gate's plane, out on the sill.
const T = PLAN.threshold;
const smooth = (p) => p * p * (3 - 2 * p);
function eyeAt(x, y, z) {
  const d = doorwayOf(T.room, T.out + (T.turn ?? 0), x, z);
  const level = !T.storey || Math.abs(y - T.room[1]) < T.high * T.scale;
  if (Math.abs(d.across) > T.half * T.scale + 1 || d.out < -2.5 || d.out > 0.1 || !level) return y + 1.7;
  return y + 1.7 * (T.scale + (1 - T.scale) * smooth(Math.min(1, Math.max(0, -d.out) / 2.5)));
}
const outside = (x, z) => doorwayOf(T.room, T.out + (T.turn ?? 0), x, z).out > 0;

// Every 10 cm point the feet can walk to from just inside the open doorway, a stride at a time.
function walkable() {
  const key = (i, k, y) => `${i},${k},${Math.round(y * 100)}`;
  // From the step the doors open onto, on the console's step plate just inside the doorway.
  const seed = [-11, 47, plan.STEP_Y];
  const reached = new Set([key(...seed)]);
  const queue = [seed];
  while (queue.length) {
    const [i, k, y] = queue.pop();
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [tx, tz] = [(i + di) / 10, (k + dk) / 10];
      if (outside(tx, tz)) continue;
      const end = standAt(PLAN, tx, tz, y, true);
      if (!end || reached.has(key(i + di, k + dk, end.y))) continue;
      const feet = walkStep({ x: i / 10, y, z: k / 10 }, tx - i / 10, tz - k / 10, (px, pz) => standAt(PLAN, px, pz, y, true), PLAN);
      if (!feet || Math.hypot(feet.x - tx, feet.z - tz) > 1e-6) continue;
      reached.add(key(i + di, k + dk, end.y));
      queue.push([i + di, k + dk, end.y]);
    }
  }
  return (x, z, y) => reached.has(key(Math.round(x * 10), Math.round(z * 10), y));
}

test('a ray down from half a metre over every walkable point of the plan meets a drawn floor within 5 cm of its height', () => {
  const drawn = drawnRoom();
  const reach = walkable();
  const missed = [];
  let probed = 0;
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      for (let i = Math.ceil((cx - hx) * 10); i <= Math.floor((cx + hx) * 10 + 1e-6); i += 1) {
        for (let k = Math.ceil((cz - hz) * 10); k <= Math.floor((cz + hz) * 10 + 1e-6); k += 1) {
          const [x, z] = [i / 10, k / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = standAt(PLAN, x, z, y, true);
          if (outside(x, z) || !at || Math.abs(at.y - y) > 1e-9 || !reach(x, z, y)) continue;
          probed += 1;
          const hit = firstHit(drawn, [x, y + 0.5, z], [x, y - 0.5, z], true);
          if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`${area.id} [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
        }
      }
    }
  }
  console.log('floor points probed', probed);
  assert.ok(probed > 300, `only ${probed} points probed`);
  assert.deepEqual(missed.slice(0, 20), []);
});

test('walking at every wall, rail and doorway jamb keeps the eye 15 cm (the near plane and 5 cm) clear of what is drawn and never takes the eye or a knee through it', () => {
  const drawn = drawnRoom();
  const reach = walkable();
  const starts = [];
  for (const shape of PLAN.areas.flatMap((area) => area.shapes)) {
    const [cx, cz] = shape.at;
    const [hx, hz] = shape.half;
    for (let x = cx - hx + 0.2; x <= cx + hx - 0.2 + 1e-9; x += 0.5) for (let z = cz - hz + 0.2; z <= cz + hz - 0.2 + 1e-9; z += 0.5) starts.push([x, z, shape.floor ? shape.floor(x, z) : shape.y]);
  }
  for (const d of [...PLAN.doorways, { at: T.room, facing: Math.PI + T.out, span: [T.half * 2 * T.scale] }]) {
    const [ox, oz] = [-Math.sin(d.facing ?? 0), -Math.cos(d.facing ?? 0)];
    for (const along of [-0.8, -0.4, 0.4, 0.8]) for (const across of [-0.3, 0, 0.3]) starts.push([d.at[0] + ox * along + oz * across * d.span[0], d.at[2] + oz * along - ox * across * d.span[0], d.at[1]]);
  }
  const faults = [];
  let walked = 0;
  for (const [sx, sz, sy] of starts) {
    const first = standAt(PLAN, sx, sz, sy, true);
    if (!first || outside(sx, sz) || !reach(Math.round(sx * 10) / 10, Math.round(sz * 10) / 10, first.y)) continue;
    for (let way = 0; way < 16; way += 1) {
      walked += 1;
      const [dx, dz] = [Math.sin((way / 16) * Math.PI * 2) * 0.06, Math.cos((way / 16) * Math.PI * 2) * 0.06];
      const feet = { x: sx, y: first.y, z: sz };
      for (let n = 0, stuck = 0; n < 160 && stuck < 2; n += 1) {
        const step = walkStep(feet, dx, dz, (px, pz) => standAt(PLAN, px, pz, feet.y, true), PLAN);
        if (!step || Math.hypot(step.x - feet.x, step.z - feet.z) < 1e-4) { stuck += 1; continue; }
        if (outside(step.x, step.z)) break;
        const crossed = firstHit(drawn, [feet.x, eyeAt(feet.x, feet.y, feet.z), feet.z], [step.x, eyeAt(step.x, step.y, step.z), step.z])
          ?? firstHit(drawn, [feet.x, feet.y + 0.5, feet.z], [step.x, step.y + 0.5, step.z]);
        if (crossed) { faults.push(`through ${crossed.tri.name} at [${step.x.toFixed(2)}, ${step.y.toFixed(2)}, ${step.z.toFixed(2)}]`); break; }
        Object.assign(feet, { x: step.x, y: step.y, z: step.z });
      }
      const eye = [feet.x, eyeAt(feet.x, feet.y, feet.z), feet.z];
      const { d: clear, name } = nearest(drawn, eye);
      if (clear < 0.15) faults.push(`eye ${clear.toFixed(3)} m from ${name} at [${eye.map((x) => x.toFixed(2)).join(', ')}]`);
    }
  }
  console.log('walks', walked, 'of', starts.length, 'starts');
  assert.ok(walked > 300, `only ${walked} walks`);
  assert.deepEqual(faults.slice(0, 20), []);
});

