// Slave I's own tests: the floor plan against the hull's envelope, the way up the ramp, and the
// joins between its floors. The swing's tests are in ships.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { standAt, within, walkStep } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: slave1 } = await import('../slave1.js');
import { APEX, TIP, BASE, CANOPY, DOOR, RAMP, LAYOUT, HELM, SECOND, BUNK, LADDER, PORCH, THRESHOLD, HOLD_Y, DECK, BODY_END, uAt, zAt, body, bodyTopAt, fuselage, tread } from './plan.js';

const plan = slave1.interior.plan;

test('the live hangar departure lights the pad, holds level on early lift, and banks before it reaches upright', () => {
  const { flight } = slave1.interior;
  const parts = slave1.build(new THREE.Group(), kit(slave1.accent, slave1.paint));
  const pose = (state, progress) => flight.hangar?.(parts, 1, { state, progress });
  const beam = () => new THREE.Vector3(1, 0, 0).applyQuaternion(parts.body.quaternion);
  const broadEnd = () => new THREE.Vector3(0, 0, 1).applyQuaternion(parts.body.quaternion);

  pose('winding', 0.85);
  assert.ok(parts.wash.visible, 'ignition lights the deck before the ship pitches');
  pose('lifting', 0.1);
  assert.ok(Math.abs(broadEnd().y) < 0.01);
  assert.equal(parts.ramp.rotation.x, -RAMP.down);
  assert.ok(parts.body.getObjectByName('low-lift-exhaust').visible, 'warm exhaust fills the gap below the level hull');
  pose('lifting', 0.68);
  assert.ok(Math.abs(beam().y) > 0.05, 'the wing beam is banked');
  assert.ok(broadEnd().y > 0.25 && broadEnd().y < 0.95, 'the hull is still pitching');
  assert.ok(parts.lowLiftExhaust.visible, 'the warm exhaust stays with the hull after the wash starts to fade');
  assert.equal(parts.ramp.rotation.x, -RAMP.stow);
  pose('lifting', 0.70);
  const rear = new THREE.Vector3(0, -1, 0).applyQuaternion(parts.body.quaternion);
  const berthView = new THREE.Vector3(0.64, 0.05, -0.77).normalize();
  assert.ok(rear.dot(berthView) > 0.68, 'the rear engine plate faces the aisle during the bank');
  assert.ok(broadEnd().y < 0.76, 'the side of the hull is still visible at the halfway bank');
  pose('outbound', 0);
  assert.ok(broadEnd().y > 0.999);
  assert.ok(!parts.wash.visible, 'the wash stays with the berth');
  assert.ok(!parts.body.getObjectByName('low-lift-exhaust').visible, 'the low exhaust fades with the deck wash');
  pose('docked', 0);
  assert.ok(Math.abs(broadEnd().y) < 0.01);
  assert.equal(parts.ramp.rotation.x, -RAMP.down);
});

test('the wraparound glass keeps a cropped hangar pass when its surface crosses the near plane', async () => {
  const { createWindows } = await import('../../outside.js');
  const room = new THREE.Scene();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0.012, 0.012, -0.05, 0.2, 0.25, -1, -0.2, 0.25, -1], 3));
  const pane = new THREE.Mesh(geometry);
  pane.userData.outside = 'window';
  pane.userData.tightWindow = true;
  room.add(pane);
  const windows = createWindows(room);
  const camera = new THREE.PerspectiveCamera(68, 1280 / 800, 0.1);
  camera.updateMatrixWorld();
  let target = null;
  const viewports = [];
  const renderer = {
    getDrawingBufferSize: (size) => size.set(1280, 800),
    getRenderTarget: () => target,
    setRenderTarget: (next) => { target = next; },
    clear() {},
    render() { viewports.push(target.viewport.toArray()); },
  };
  windows.render(renderer, camera, { scene: new THREE.Scene(), craft: new THREE.Group(), kind: 'hangar' }, new THREE.Matrix4());
  assert.equal(viewports.length, 1);
  const [, , width, height] = viewports[0];
  assert.ok(width > 0 && width < 640);
  assert.ok(height > 0 && height < 400);
  assert.equal(target, null);
  windows.dispose();
});

test('raising the gear stows the ramp clear of the deck and lowering it restores the boarding tread', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('slave1');
  const { ramp } = craft.userData.parts;
  setGear(craft, 1);
  assert.ok(new THREE.Box3().setFromObject(ramp).min.y > 0.2);
  setGear(craft, 0);
  assert.equal(ramp.rotation.x, -RAMP.down);
});

// Whether a point is inside the hull's envelope: in the body under its dome, or in the fuselage
// (down to the body where its sides run into it, else down to its underside), or under the
// canopy's bulge.
function inHull(x, y, z) {
  const u = uAt(z);
  const f = fuselage(u);
  if (f && Math.abs(x) <= f.half && y >= (f.under ?? BASE) && y <= f.top) return true;
  if (f && u >= CANOPY.u[0] && u <= CANOPY.u[1] && Math.abs(x) <= CANOPY.half) {
    const along = (u - (CANOPY.u[0] + CANOPY.u[1]) / 2) / ((CANOPY.u[1] - CANOPY.u[0]) / 2);
    if (y >= f.top && y <= f.top + CANOPY.bulge * (1 - along ** 2) * (1 - (x / CANOPY.half) ** 2)) return true;
  }
  const top = bodyTopAt(x, u);
  return top !== null && y >= BASE && y <= top;
}

// The corners of a box, `inset` in from each face.
const corners = ([x0, x1], [y0, y1], [z0, z1], inset = 0.1) => {
  const out = [];
  for (const x of [x0 + inset, x1 - inset]) for (const y of [y0 + inset, y1 - inset]) for (const z of [z0 + inset, z1 - inset]) out.push([x, y, z]);
  return out;
};

test('Slave I lies 21.5 m from the apex of its broad end to its tip, within its berth', () => {
  assert.equal(APEX - TIP, 21.5);
  assert.ok(APEX <= 14 && TIP >= -12.5);
  for (let u = 0; u <= BODY_END; u += 0.25) assert.ok(body(u).half <= 11, `the body at u ${u}`);
});

test("Slave I's broad end is the body's widest and the fuselage narrows away from it into the tail", () => {
  const widest = [...Array(80).keys()].map((k) => (k / 79) * BODY_END).reduce((best, u) => (body(u).half > body(best).half ? u : best), 0);
  assert.ok(widest < 8, `the body is widest at u ${widest.toFixed(1)}, toward the broad end`);
  assert.ok(fuselage(5).half > fuselage(20).half, 'the fuselage is narrower at the tip');
  assert.ok(fuselage(16).under > body(16).top + 1.5, 'the fuselage stands proud of the skirt over the tail');
});

test("Slave I's rooms lie inside its hull", () => {
  const { vestibule, passage, hold, pod } = LAYOUT;
  const boxes = {
    vestibule: corners([-vestibule.half, vestibule.half], [HOLD_Y, vestibule.ceiling], [vestibule.z[0] + 0.1, vestibule.z[1]]),
    passage: corners([-passage.half, passage.half], [HOLD_Y, passage.ceiling], passage.z),
    hold: corners([-hold.half, hold.half], [HOLD_Y, hold.ceiling], hold.z),
  };
  // The pod is oval in section: sample round it.
  const mid = (DECK + pod.roof) / 2;
  const tall = (pod.roof - DECK) / 2;
  boxes.pod = [];
  for (const z of [pod.z[0] + 0.1, (pod.z[0] + pod.z[1]) / 2, pod.z[1] - 0.1]) {
    for (let a = 0; a <= Math.PI; a += Math.PI / 8) boxes.pod.push([Math.cos(a) * (pod.half - 0.05), mid + Math.sin(a) * (tall - 0.05), z]);
  }
  for (const [name, points] of Object.entries(boxes)) {
    const out = points.filter((p) => !inHull(...p));
    assert.deepEqual(out, [], `${name} reaches outside the hull at ${JSON.stringify(out.map((p) => p.map((v) => +v.toFixed(2))))}`);
  }
});

test("Slave I's seats sit in its pod, over its floors, at a sitting height", () => {
  for (const [name, seat, floor] of [['helm', HELM, DECK], ['second', SECOND, DECK], ['bunk', BUNK, HOLD_Y]]) {
    const under = standAt(plan, seat.eye[0], seat.eye[2], seat.eye[1] - 1.2, true);
    assert.ok(under && Math.abs(under.y - floor) < 1e-9, `${name}'s eye is over its floor`);
    assert.ok(seat.eye[1] - floor >= 0.8 && seat.eye[1] - floor <= 1.6, `${name}'s eye height`);
    assert.ok(standAt(plan, seat.stand[0], seat.stand[2], seat.stand[1], true), `${name} stands the owner up on a floor`);
  }
});

test("Slave I's ladder lands the owner on its floors at both ends", () => {
  for (const [end, floor] of [[LADDER.up, DECK], [LADDER.down, HOLD_Y]]) {
    const on = standAt(plan, end.at[0], end.at[2], end.at[1], true);
    assert.ok(on && Math.abs(on.y - floor) < 1e-9, `${JSON.stringify(end.at)}`);
  }
});

test("Slave I's ramp runs from the doorway's sill to the deck, and the way up it keeps the eye under the fuselage", () => {
  assert.ok(Math.abs(tread(DOOR.z) - DOOR.sill) < 1e-9);
  assert.ok(Math.abs(tread(RAMP.foot)) < 1e-9);
  assert.ok(uAt(RAMP.foot) > BODY_END, 'its foot is past the tail');
  for (let z = DOOR.z; z >= PORCH.stand[2]; z -= 0.1) {
    const over = fuselage(uAt(z)).under;
    assert.ok(over - tread(z) > 1.75, `at z ${z.toFixed(1)} the fuselage is ${(over - tread(z)).toFixed(2)} m over the tread`);
  }
  assert.equal(PORCH.floor(0, DOOR.z - 3), tread(DOOR.z - 3));
  assert.ok(Math.abs(PORCH.stand[1] - PORCH.floor(0, PORCH.stand[2]) - 1.7) < 1e-9, 'the owner stands at eye height on the ramp');
  assert.equal(THRESHOLD.high, DOOR.high);
  assert.ok(Math.abs(fuselage(DOOR.u).under - (DOOR.sill + DOOR.high)) < 1e-9, 'the lintel is the fuselage underside');
});

test("Slave I's body is blocked all round outside, all but the ramp's channel", () => {
  const blocked = (x, z) => PORCH.blocks.some((b) => within(b, x, z));
  for (let u = 0.2; u < BODY_END - 0.2; u += 0.3) {
    const z = zAt(u);
    const half = body(u).half;
    for (let x = -half + 0.1; x < half - 0.1; x += 0.3) {
      if (z <= DOOR.z && Math.abs(x) <= RAMP.channel) continue;
      assert.ok(blocked(x, z), `the body at x ${x.toFixed(1)}, z ${z.toFixed(1)} is open to the feet`);
    }
  }
  for (let z = RAMP.foot; z <= DOOR.z; z += 0.2) assert.ok(!blocked(0, z) && !blocked(RAMP.half, z) && !blocked(-RAMP.half, z), `the ramp at z ${z.toFixed(1)} is blocked`);
});

test("Slave I's floors join where the owner walks from one to the next", () => {
  const joins = [
    ['doorway to passage', plan, HOLD_Y, [0, LAYOUT.vestibule.z[1] - 0.15], [0, LAYOUT.vestibule.z[1] + 0.15]],
    ['passage to hold', plan, HOLD_Y, [0, LAYOUT.hold.z[0] + 0.05], [0, LAYOUT.hold.z[0] + 0.4]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

///////////////
// The drawn rooms against the plan, the door open (the hull is hidden while the owner is in a
// room): every triangle the eye can meet, kept in a grid of half-metre cells.
///////////////
function drawnRoom(porch = false) {
  const scene = new THREE.Scene();
  const m = kit(slave1.accent, slave1.paint);
  const room = slave1.interior.build(scene, m);
  const hull = slave1.build(porch ? scene : new THREE.Group(), m);
  slave1.interior.doors(1, hull, room);
  scene.updateMatrixWorld(true);
  const CELL = 0.5;
  const tris = [];
  const cells = new Map();
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  const solid = (mat) => mat && mat.visible !== false && mat.blending !== THREE.AdditiveBlending && !(mat.transparent && mat.opacity < 0.3);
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
const nearest = (drawn, p, reach = 0.4) => drawn.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => ({ d: gap(p, tri), name: tri.name })).reduce((best, t) => (t.d < best.d ? t : best), { d: Infinity, name: '' });
const spot = (x, z) => `[${(Math.round(x * 4) / 4).toFixed(2)}, ${(Math.round(z * 4) / 4).toFixed(2)}]`;


// Every 10 cm point the feet can walk to from the doorway and from the ladder's head, a stride at a
// time.
function walkable() {
  const key = (i, k, y) => `${i},${k},${Math.round(y * 100)}`;
  const reached = new Set();
  const queue = [];
  for (const [x, y, z] of [[0, HOLD_Y, -1.2], LADDER.up.at]) {
    reached.add(key(Math.round(x * 10), Math.round(z * 10), y));
    queue.push([Math.round(x * 10), Math.round(z * 10), y]);
  }
  while (queue.length) {
    const [i, k, y] = queue.pop();
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [tx, tz] = [(i + di) / 10, (k + dk) / 10];
      const end = standAt(plan, tx, tz, y, true);
      if (!end || reached.has(key(i + di, k + dk, end.y))) continue;
      const feet = walkStep({ x: i / 10, y, z: k / 10 }, tx - i / 10, tz - k / 10, (px, pz) => standAt(plan, px, pz, y, true), plan);
      if (!feet || Math.hypot(feet.x - tx, feet.z - tz) > 1e-6) continue;
      reached.add(key(i + di, k + dk, end.y));
      queue.push([i + di, k + dk, end.y]);
    }
  }
  return (x, z, y) => reached.has(key(Math.round(x * 10), Math.round(z * 10), y));
}

test('a ray down from half a metre over every walkable point of the plan meets a drawn floor within 5 cm of its height', () => {
  const [drawnIn, drawnOut] = [drawnRoom(), drawnRoom(true)];
  const reach = walkable();
  const missed = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      for (let i = Math.ceil((cx - hx) * 10); i <= Math.floor((cx + hx) * 10 + 1e-6); i += 1) {
        for (let k = Math.ceil((cz - hz) * 10); k <= Math.floor((cz + hz) * 10 + 1e-6); k += 1) {
          const [x, z] = [i / 10, k / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = standAt(plan, x, z, y, true);
          if (!at || Math.abs(at.y - y) > 1e-9 || !reach(x, z, y)) continue;
          const hit = firstHit(z < DOOR.z ? drawnOut : drawnIn, [x, y + 0.5, z], [x, y - 0.5, z], true);
          if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`${area.id} [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
        }
      }
    }
  }
  assert.deepEqual(missed.slice(0, 20), []);
});

// The eye is 1.7 m over the feet, and the camera's near plane is 0.1 m: the eye must keep that and 5
// cm more from every drawn face.
test('walking at every wall, rail and doorway jamb keeps the eye 15 cm clear of what is drawn and never takes the eye or a knee through it', () => {
  const [drawnIn, drawnOut] = [drawnRoom(), drawnRoom(true)];
  const reach = walkable();
  const starts = [];
  for (const shape of plan.areas.flatMap((area) => area.shapes)) {
    const [cx, cz] = shape.at;
    const [hx, hz] = shape.half;
    for (let x = cx - hx + 0.2; x <= cx + hx - 0.2 + 1e-9; x += 0.5) for (let z = cz - hz + 0.2; z <= cz + hz - 0.2 + 1e-9; z += 0.5) starts.push([x, z, shape.floor ? shape.floor(x, z) : shape.y]);
  }
  for (const d of [...(plan.doorways ?? []), { at: THRESHOLD.room, facing: Math.PI + THRESHOLD.out, span: [THRESHOLD.half * 2] }]) {
    const [ox, oz] = [-Math.sin(d.facing ?? 0), -Math.cos(d.facing ?? 0)];
    for (const along of [-0.8, -0.4, 0.4, 0.8]) for (const across of [-0.3, 0, 0.3]) starts.push([d.at[0] + ox * along + oz * across * d.span[0], d.at[2] + oz * along - ox * across * d.span[0], d.at[1]]);
  }
  const faults = [];
  for (const [sx, sz, sy] of starts) {
    const first = standAt(plan, sx, sz, sy, true);
    if (!first || !reach(Math.round(sx * 10) / 10, Math.round(sz * 10) / 10, first.y)) continue;
    for (let way = 0; way < 16; way += 1) {
      const [dx, dz] = [Math.sin((way / 16) * Math.PI * 2) * 0.06, Math.cos((way / 16) * Math.PI * 2) * 0.06];
      const feet = { x: sx, y: first.y, z: sz };
      const drawn = { near: (lo, hi) => (feet.z < DOOR.z ? drawnOut : drawnIn).near(lo, hi) };
      for (let n = 0, stuck = 0; n < 160 && stuck < 2; n += 1) {
        const step = walkStep(feet, dx, dz, (px, pz) => standAt(plan, px, pz, feet.y, true), plan);
        if (!step || Math.hypot(step.x - feet.x, step.z - feet.z) < 1e-4) { stuck += 1; continue; }
        const crossed = firstHit(drawn, [feet.x, feet.y + 1.7, feet.z], [step.x, step.y + 1.7, step.z])
          ?? firstHit(drawn, [feet.x, feet.y + 0.5, feet.z], [step.x, step.y + 0.5, step.z]);
        if (crossed) { faults.push(`through ${crossed.tri.name} near ${spot(step.x, step.z)}`); break; }
        Object.assign(feet, { x: step.x, y: step.y, z: step.z });
      }
      const eye = [feet.x, feet.y + 1.7, feet.z];
      const close = nearest(drawn, eye);
      if (close.d < 0.15) faults.push(`eye under 15 cm from ${close.name} near ${spot(eye[0], eye[2])}`);
    }
  }
  assert.deepEqual([...new Set(faults)].slice(0, 100), []);
});

test('the fleet factory selects livery independently for each Slave I', async () => {
  const { buildShip } = await import('../index.js');
  const jango = buildShip('slave1', undefined, { livery: 'jango' }).userData.parts;
  const boba = buildShip('slave1').userData.parts;
  assert.equal(jango.livery, 'jango');
  assert.equal(boba.livery, 'boba');
  assert.equal(jango.chargeCover.getObjectByName('charge-bay-cover').material, jango.skins.cover);
  assert.notEqual(jango.skins.fuselage, boba.skins.fuselage);
});

test('the guarded arming control opens only the active ship’s magazine in orbit', () => {
  const make = () => {
    const hull = slave1.build(new THREE.Group(), kit(slave1.accent, slave1.paint));
    const room = slave1.interior.build(new THREE.Scene());
    return { hull, room };
  };
  const armed = make();
  const safe = make();
  const control = slave1.interior.controls.find(({ id }) => id === 'cockpit-seismic');
  control.move(1, armed.room, { on: true });
  slave1.idle(1, armed.hull, null, armed.room, { phase: 'docked' });
  assert.equal(armed.hull.chargeCover.rotation.z, 0);
  for (let t = 2; t <= 4; t += 0.05) {
    slave1.idle(t, armed.hull, null, armed.room, { phase: 'orbit', outside: 'orbit' });
    slave1.idle(t, safe.hull, null, safe.room, { phase: 'orbit', outside: 'orbit' });
  }
  assert.ok(armed.hull.chargeCover.rotation.z > 1.5);
  assert.equal(safe.hull.chargeCover.rotation.z, 0);
  slave1.idle(5, armed.hull, null, armed.room, { phase: 'docked' });
  assert.equal(armed.hull.chargeCover.rotation.z, 0);
});

test('cage collision masks and seated eye poses belong to individual rooms', () => {
  const sceneA = new THREE.Scene();
  const roomA = slave1.interior.build(sceneA);
  const cage = slave1.interior.controls.find(({ id }) => id === 'hold-cage');
  cage.move(1, roomA, { on: true });
  const sceneB = new THREE.Scene();
  const roomB = slave1.interior.build(sceneB);
  const mask = (scene) => scene.userData.floorplan.areas.find(({ id }) => id === 'hold').blocks
    .find(({ at }) => at[0] === 1.6 && at[1] === 5.25);
  assert.equal(mask(sceneA).low, Infinity);
  assert.equal(mask(sceneB).low, undefined);
  roomA.stand = 1;
  const hull = slave1.build(new THREE.Group(), kit(slave1.accent, slave1.paint));
  hull.hangarPhase = 'outbound';
  slave1.idle(1, hull, null, roomA, { phase: 'orbit', outside: 'orbit' });
  const helm = (scene) => scene.userData.controls.find(({ id }) => id === 'cockpit-seat').seat;
  assert.deepEqual(helm(sceneA).eye, HELM.eye);
  assert.notDeepEqual(helm(sceneB).eye, helm(sceneA).eye);
});
