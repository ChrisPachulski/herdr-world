// The TIE fighter's own tests: its floor joins, the wing's outline and what it stands in, and the
// cockpit's lining with every fitting on a plate of its own.
//
//   node --test world/ships/tie/tie.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { standAt, walkStep, doorwayOf, within } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import tie from '../tie.js';
import { facets, facetAt, onBall } from './kit.js';
import { gantry, doors, LEAN } from './gantry.js';
import {
  CY, R, RI, RV, HEX, TOP, HZ, DECK, CRADLE, MUZZLES, WINDOW, LINING, HELM, FLOOR, COCKPIT,
  GLYPHS, CANISTERS, PANES, LAMPS, GAUGES, AMBER, HATCH, ARM, BUDGET, PLATFORM, STAIR,
} from './plan.js';

// A canvas that draws nothing, for building under node.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

test('a stride crosses each TIE floor join in both directions', () => {
  const plan = tie.interior.plan;
  const joins = [
    ['housing to arm', plan, DECK, [0.2, -1.75], [0.2, -1.62]],
    ['along the housing', plan, DECK, [0.2, -3.4], [-0.2, -2.0]],
    ['across the cockpit floor plate', plan, FLOOR, [-0.2, -0.1], [0.2, 0.1]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the TIE wing has a flat top edge and a flat bottom edge, bent out to a point fore and aft', () => {
  const ys = HEX.map(([, y]) => y);
  assert.equal(HEX.filter(([, y]) => y === RV).length, 2, 'two corners on the top edge');
  assert.equal(HEX.filter(([, y]) => y === -RV).length, 2, 'two on the bottom edge');
  assert.deepEqual(HEX.filter(([, y]) => y === 0).map(([z]) => Math.abs(z)), [HZ, HZ], 'the side points at mid-height');
  assert.ok(Math.abs(TOP / HZ - 2 / 3) < 0.01, 'the top edge two thirds of the run');
  assert.equal(Math.max(...ys) - Math.min(...ys), 2 * RV);
});

test('the TIE wing is about three and a half balls tall and the wings two and a half apart, as the films show it head-on', () => {
  const ball = 2 * R;
  const wing = 2 * RV;
  assert.ok(wing / ball > 3.3 && wing / ball < 3.8, `wing ${(wing / ball).toFixed(2)} balls tall`);
  assert.ok((2 * 3.25) / ball > 2.4 && (2 * 3.25) / ball < 2.8, `wings ${((2 * 3.25) / ball).toFixed(2)} balls apart`);
});

test('the TIE stands in its cradles on the wings\' flat bottom edges', () => {
  assert.ok(Math.abs(CRADLE.high - (CY - RV)) < 1e-9, 'the cradle\'s top is the bottom edge');
  assert.ok(CRADLE.long >= 2 * TOP, 'and runs its length');
  const g = new THREE.Group();
  const parts = gantry(g);
  assert.ok(g.children.every((child) => child.userData.ground), 'all of it is ground equipment');
  doors(1, { ...parts, lid: new THREE.Group() });
  assert.ok(Math.abs(parts.arm.position.z) < 1e-9, 'open, the arm is out over the hatch');
  assert.ok(LEAN > Math.PI / 2 && LEAN <= HATCH.open, `the lid stands open at ${LEAN.toFixed(2)}`);
  assert.ok(ARM.out[1] > HATCH.hinge, 'the arm reaches past the lid\'s hinge');
});

test('the TIE muzzles are on the ball under the viewport\'s collar, low either side', () => {
  for (const [x, y, z] of MUZZLES) {
    assert.ok(Math.abs(Math.hypot(x, y - CY, z) - R) < 1e-9, 'on the ball');
    assert.ok(Math.hypot(x, y - CY) > WINDOW.collar, 'outside the collar');
    assert.ok(y < CY - WINDOW.collar * 0.6 && z > 0, 'low and forward');
  }
  assert.ok(MUZZLES[0][0] * MUZZLES[1][0] < 0, 'one each side');
});

test('the TIE cockpit lining is sixteen plates a band, facing in, and every fitting has a plate of its own', () => {
  const plates = facets();
  assert.equal(plates.length, (LINING.rings.length - 1) * 2 * LINING.round);
  const middle = new THREE.Vector3(0, CY, 0);
  for (const p of plates) {
    assert.ok(p.normal.dot(middle.clone().sub(p.middle)) > 0, `plate ${p.k} faces in`);
    for (const c of p.corners) assert.ok(Math.abs(c.distanceTo(middle) - RI) < 1e-9);
  }
  const fittings = [...GLYPHS, ...CANISTERS, ...CANISTERS.map((c) => c.to), ...PANES, ...LAMPS, ...GAUGES, ...GAUGES.map((g) => g.studs), AMBER];
  const used = fittings.map(({ a, b }) => facetAt(a, b).k);
  assert.equal(new Set(used).size, used.length, `plates ${used.join(' ')}`);
  for (const { a, b } of fittings) {
    const p = facetAt(a, b);
    const want = new THREE.Vector3(...onBall(1, a, b)).sub(middle).normalize();
    assert.ok(p.middle.clone().sub(middle).normalize().dot(want) > Math.cos(0.2), `the plate at ${a.toFixed(2)}, ${b.toFixed(2)} is where it was asked for`);
  }
});

test('the TIE seat and floor fit inside the ball', () => {
  const [x, y, z] = HELM.eye;
  assert.ok(Math.hypot(x, y - CY, z) < RI - 0.4, 'the seated eye well inside');
  const [hx, hz] = COCKPIT.shapes[0].half;
  const chord = Math.sqrt(RI * RI - (FLOOR - CY) ** 2);
  assert.ok(Math.hypot(hx, hz) < chord, 'the floor plate within the ball at its height');
  assert.ok(FLOOR + tie.interior.plan.eye < CY + Math.sqrt(RI * RI - HATCH.hole * HATCH.hole), 'standing, the eye under the hatch well');
  assert.equal(COCKPIT.budget, BUDGET.cockpit + BUDGET.fittings);
});

///////////////
// The drawn ship against the plan, the way in open: every triangle the eye or the feet can meet, kept
// in a grid of half-metre cells. The room is the tube and the ball; outside it is the hull and the
// gantry, whose platform and stair are the porch's floor.
///////////////
const PLAN = tie.interior.plan;
const T = PLAN.threshold;
const NEAR = 0.1;                                   // the world's camera's near plane (world/main.js)
const CLEAR = NEAR + 0.05;                          // the least room left between the eye and a drawn face
function drawn(root) {
  root.updateMatrixWorld(true);
  const CELL = 0.5;
  const tris = [];
  const cells = new Map();
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  const solid = (mat) => mat && mat.visible !== false && mat.blending !== THREE.AdditiveBlending && !(mat.transparent && mat.opacity < 0.3);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const one = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  root.traverse((o) => {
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
// The ship built and its way in opened: the room's scene and the hull's group, each as triangles.
function opened() {
  const m = kit(tie.accent, tie.paint);
  const hullGroup = new THREE.Group();
  const parts = tie.build(hullGroup, m);
  const scene = new THREE.Scene();
  const room = tie.interior.build(scene, m);
  tie.interior.doors(1, parts, room);
  return { room: drawn(scene), hull: drawn(hullGroup) };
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
function firstHit(tris, o, to, front = false) {
  const d = sub(to, o);
  let best = null;
  for (const tri of tris.near(o.map((x, i) => Math.min(x, to[i])), o.map((x, i) => Math.max(x, to[i])))) {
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
const clearance = (tris, p, reach = 0.4) => Math.min(Infinity, ...tris.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => gap(p, tri)));
globalThis.DBG = (tris, p, reach = 0.4) => tris.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => [gap(p, tri), tri.name]).sort((a, b) => a[0] - b[0])[0];

// Past the doorway's plane, out on the platform: the porch's, not the room's.
const outside = (x, z) => doorwayOf(T.room, T.out + (T.turn ?? 0), x, z).out > 0;
// Where the feet may stand: in the room by the plan, doors open; on the porch by its floor, open,
// a step at a time and clear of its blocks, as world/cabin.js walks it.
const inRoom = (y) => (x, z) => (outside(x, z) ? null : standAt(PLAN, x, z, y, true));
const fenced = (x, z, y) => PLAN.porch.blocks.some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));
const onPorch = (y) => (x, z) => {
  if (!outside(x, z)) return null;
  const at = PLAN.porch.floor(x, z, 1);
  return at === null || at === undefined || Math.abs(at - y) > PLAN.climb + 1e-6 || fenced(x, z, at) ? null : { y: at };
};
// The porch's walkable floor up the gantry, on a 10 cm grid: the platform, the stair and its head.
function porchPoints() {
  const { x: px, z0, z1 } = PLATFORM;
  const points = [];
  for (let i = Math.ceil(-px * 10); i <= Math.floor(px * 10); i += 1) for (let k = Math.ceil(z0 * 10); k <= Math.floor(z1 * 10); k += 1) points.push([i / 10, k / 10]);
  for (let i = Math.ceil(STAIR.foot * 10); i < Math.ceil(STAIR.head * 10); i += 1) for (let k = Math.ceil(STAIR.z0 * 10); k <= Math.floor(STAIR.z1 * 10); k += 1) points.push([i / 10, k / 10]);
  return points.filter(([x, z]) => outside(x, z) && PLAN.porch.floor(x, z, 1) > 0.05);   // the deck at the stair's foot is the hangar's
}
// The room's walkable floor on a 10 cm grid: every point of every shape the plan stands the feet on,
// doorway strip included, inside the doorway's plane.
function roomPoints() {
  const points = [];
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      for (let i = Math.ceil((cx - hx) * 10 - 1e-6); i <= Math.floor((cx + hx) * 10 + 1e-6); i += 1) {
        for (let k = Math.ceil((cz - hz) * 10 - 1e-6); k <= Math.floor((cz + hz) * 10 + 1e-6); k += 1) {
          const [x, z] = [i / 10, k / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = inRoom(y)(x, z);
          if (at && Math.abs(at.y - y) < 1e-9) points.push([area.id, x, y, z]);
        }
      }
    }
  }
  return points;
}

test('a ray down from half a metre over every walkable point of the TIE meets a drawn floor within 5 cm of its height', () => {
  const { room, hull } = opened();
  const missed = [];
  for (const [id, x, y, z] of roomPoints()) {
    const hit = firstHit(room, [x, y + 0.5, z], [x, y - 0.5, z], true);
    if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`${id} [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
  }
  for (const [x, z] of porchPoints()) {
    const y = PLAN.porch.floor(x, z, 1);
    const hit = firstHit(hull, [x, y + 0.5, z], [x, y - 0.5, z], true);
    if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`porch [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
  }
  assert.deepEqual(missed.slice(0, 80), [], `${missed.length} points`);
});

test('walking the TIE at every wall, rail and doorway jamb keeps the eye clear of what is drawn and never takes the eye or a knee through it', () => {
  const { room, hull } = opened();
  const starts = [];
  for (const shape of PLAN.areas.flatMap((area) => area.shapes)) {
    const [cx, cz] = shape.at;
    const [hx, hz] = shape.half;
    for (let x = cx - hx + 0.05; x <= cx + hx - 0.05 + 1e-9; x += 0.2) for (let z = cz - hz + 0.05; z <= cz + hz - 0.05 + 1e-9; z += 0.2) starts.push(['room', x, z, shape.y]);
  }
  for (const d of [...PLAN.doorways, { at: T.room, facing: Math.PI + T.out, span: [T.half * 2] }]) {
    const [ox, oz] = [-Math.sin(d.facing ?? 0), -Math.cos(d.facing ?? 0)];
    for (const along of [-0.8, -0.4, -0.1, 0.1, 0.4, 0.8]) for (const across of [-0.4, -0.2, 0, 0.2, 0.4]) {
      const [x, z] = [d.at[0] + ox * along + oz * across * d.span[0], d.at[2] + oz * along - ox * across * d.span[0]];
      starts.push([outside(x, z) ? 'porch' : 'room', x, z, d.at[1]]);
    }
  }
  for (const [x, z] of porchPoints()) if (Math.round(x * 10) % 3 === 0 && Math.round(z * 10) % 3 === 0) starts.push(['porch', x, z, PLAN.porch.floor(x, z, 1)]);
  const faults = [];
  for (const [where, sx, sz, sy] of starts) {
    const tris = where === 'room' ? room : hull;
    const stand = (where === 'room' ? inRoom : onPorch)(sy);
    const first = stand(sx, sz);
    if (!first) continue;
    for (let way = 0; way < 16; way += 1) {
      const [dx, dz] = [Math.sin((way / 16) * Math.PI * 2) * 0.06, Math.cos((way / 16) * Math.PI * 2) * 0.06];
      const feet = { x: sx, y: first.y, z: sz };
      for (let n = 0, stuck = 0; n < 160 && stuck < 2; n += 1) {
        const standing = (where === 'room' ? inRoom : onPorch)(feet.y);
        const step = walkStep(feet, dx, dz, standing, where === 'room' ? PLAN : null);
        if (!step || Math.hypot(step.x - feet.x, step.z - feet.z) < 1e-4) { stuck += 1; continue; }
        const crossed = firstHit(tris, [feet.x, feet.y + PLAN.eye, feet.z], [step.x, step.y + PLAN.eye, step.z])
          ?? firstHit(tris, [feet.x, Math.max(feet.y, step.y) + 0.5, feet.z], [step.x, Math.max(feet.y, step.y) + 0.5, step.z]);
        if (crossed) { faults.push(`${where}: through ${crossed.tri.name} at [${step.x.toFixed(2)}, ${step.y.toFixed(2)}, ${step.z.toFixed(2)}]`); break; }
        Object.assign(feet, { x: step.x, y: step.y, z: step.z });
      }
      const eye = [feet.x, feet.y + PLAN.eye, feet.z];
      const clear = clearance(tris, eye);
      if (clear < CLEAR) faults.push(`${where}: eye ${clear.toFixed(3)} m from ${globalThis.DBG(tris, eye)[1]} at [${eye.map((v) => v.toFixed(2)).join(', ')}]`);
    }
  }
  assert.deepEqual([...new Set(faults)].slice(0, 30), [], `${new Set(faults).size} faults`);
});

test('the TIE ladder down ends in the pilot\'s seat, and getting up from it is the climb back up', () => {
  const down = tie.interior.controls.find((control) => control.id === 'tie-ladder-down');
  const seat = tie.interior.controls.find((control) => control.id === 'tie-seat');
  assert.equal(down.to.sit, seat.seat);
  assert.equal(seat.seat.up.at, tie.interior.controls.find((control) => control.id === 'tie-ladder-up').to.at);
});
