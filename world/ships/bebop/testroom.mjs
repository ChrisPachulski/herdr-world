// The Bebop's drawn rooms against her floor plan, for every file's own tests: whether a floor is
// drawn under every walkable point, whether walking at every wall, rail and jamb keeps the eye clear
// of what is drawn, and whether two meshes draw faces in one plane over each other and flicker. Each
// check takes the ids of the areas (or the zones) it looks at, so each part's test file checks its own
// rooms: floorsDrawn(['bridge']), clearOfWalls(['bridge']), flickers(['bridge']). Each returns the
// faults found, at most 20, and an empty list when there are none.
import { standAt, walkStep, doorwayOf } from '../../floorplan.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: bebop } = await import('../bebop.js');
const plan = await import('./plan.js');

const PLAN = bebop.interior.plan;

// A walkable shape's extent: its middle and half sizes, for a polygon its bounding box.
function extent(shape) {
  if (shape.at && shape.half) return { at: shape.at, half: shape.half };
  const xs = shape.points.map(([x]) => x);
  const zs = shape.points.map(([, z]) => z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return { at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2] };
}

// The areas named, or all.
const areasOf = (ids) => PLAN.areas.filter((area) => !ids || ids.includes(area.id));

///////////////
// The drawn room against the plan, the gate rolled up: every triangle the eye can meet, kept in a
// grid of half-metre cells.
///////////////
let drawnOnce = null;
function drawnRoom() {
  if (drawnOnce) return drawnOnce;
  const scene = new THREE.Scene();
  const m = kit(bebop.accent, bebop.paint);
  const room = bebop.interior.build(scene, m);
  bebop.interior.doors(1, bebop.build(new THREE.Group(), m), room);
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
  drawnOnce = { near };
  return drawnOnce;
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
const clearance = (drawn, p, reach = 0.4) => Math.min(Infinity, ...drawn.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => gap(p, tri)));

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

// Every 10 cm point the feet can walk to from just inside the open gate, a stride at a time.
let walkedOnce = null;
function walkable() {
  if (walkedOnce) return walkedOnce;
  const key = (i, k, y) => `${i},${k},${Math.round(y * 100)}`;
  const reached = new Set([key(0, -6, 0)]);
  const queue = [[0, -6, 0]];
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
  walkedOnce = (x, z, y) => reached.has(key(Math.round(x * 10), Math.round(z * 10), y));
  return walkedOnce;
}


// A ray down from half a metre over every walkable point of the areas meets a drawn floor within 5 cm
// of its height.
export function floorsDrawn(ids) {
  const drawn = drawnRoom();
  const reach = walkable();
  const missed = [];
  for (const area of areasOf(ids)) {
    for (const shape of area.shapes) {
      const { at: [cx, cz], half: [hx, hz] } = extent(shape);
      for (let i = Math.ceil((cx - hx) * 10); i <= Math.floor((cx + hx) * 10 + 1e-6); i += 1) {
        for (let k = Math.ceil((cz - hz) * 10); k <= Math.floor((cz + hz) * 10 + 1e-6); k += 1) {
          const [x, z] = [i / 10, k / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = standAt(PLAN, x, z, y, true);
          if (outside(x, z) || !at || at.area !== area.id || Math.abs(at.y - y) > 1e-9 || !reach(x, z, y)) continue;
          const hit = firstHit(drawn, [x, y + 0.5, z], [x, y - 0.5, z], true);
          if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`${area.id} [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
        }
      }
    }
  }
  return missed.slice(0, 20);
}

// Walking from every part of the areas, and through every doorway that opens on one of them, at
// every wall, rail and doorway jamb keeps the eye 15 cm clear of what is drawn and never takes the eye
// or a knee through it. A band [z0, z1) walks only from the starts that far fore and aft, so a big
// room is walked in parts; each start is walked once a run, however many checks take it in.
export function clearOfWalls(ids, band) {
  const drawn = drawnRoom();
  const reach = walkable();
  const faults = [];
  for (const [sx, sz, sy] of wallStarts(ids)) {
    if (band && !inBand(sz, band)) continue;
    const key = `${sx},${sz},${sy}`;
    if (!walkedFrom.has(key)) walkedFrom.set(key, walkFrom(drawn, reach, sx, sz, sy));
    faults.push(...walkedFrom.get(key));
  }
  return faults.slice(0, 20);
}

// Whether a start's fore-and-aft place z lies in a band [z0, z1).
export const inBand = (z, [z0, z1]) => z >= z0 && z < z1;

// Every start clearOfWalls walks from for the areas named: [x, z, floor height], every half metre
// over the areas' shapes and around every doorway that opens on one of them. Cheap: nothing is drawn
// or walked to find them.
export function wallStarts(ids) {
  const starts = [];
  for (const shape of areasOf(ids).flatMap((area) => area.shapes)) {
    const { at: [cx, cz], half: [hx, hz] } = extent(shape);
    for (let x = cx - hx + 0.2; x <= cx + hx - 0.2 + 1e-9; x += 0.5) for (let z = cz - hz + 0.2; z <= cz + hz - 0.2 + 1e-9; z += 0.5) starts.push([x, z, shape.floor ? shape.floor(x, z) : shape.y]);
  }
  const gate = { at: T.room, facing: Math.PI + T.out, span: [T.half * 2 * T.scale], between: ['hangar'] };
  for (const d of [...PLAN.doorways, gate].filter((way) => !ids || way.between.some((id) => ids.includes(id)))) {
    const [ox, oz] = [-Math.sin(d.facing ?? 0), -Math.cos(d.facing ?? 0)];
    for (const along of [-0.8, -0.4, 0.4, 0.8]) for (const across of [-0.3, 0, 0.3]) starts.push([d.at[0] + ox * along + oz * across * d.span[0], d.at[2] + oz * along - ox * across * d.span[0], d.at[1]]);
  }
  return starts;
}

// The hangar, the biggest room, in bands in from its gate, for clearOfWalls to walk a band at a time:
// [where, band].
export const HANGAR_BANDS = [
  ['within 4 m of the gate', [-4, Infinity]],
  ['4 to 8 m in from the gate', [-8, -4]],
  ['8 to 10 m in from the gate', [-10, -8]],
  ['10 to 12 m in from the gate', [-12, -10]],
  ['12 to 14 m in from the gate', [-14, -12]],
  ['14 to 16 m in from the gate', [-16, -14]],
  ['16 to 18 m in from the gate', [-18, -16]],
  ['past 18 m in from the gate, at its far wall and its doorways', [-Infinity, -18]],
];

// The faults met walking 16 ways from one start, kept by start.
const walkedFrom = new Map();
function walkFrom(drawn, reach, sx, sz, sy) {
  const faults = [];
  const first = standAt(PLAN, sx, sz, sy, true);
  if (!first || outside(sx, sz) || !reach(Math.round(sx * 10) / 10, Math.round(sz * 10) / 10, first.y)) return faults;
  for (let way = 0; way < 16; way += 1) {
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
    const clear = clearance(drawn, eye);
    if (clear < 0.15) faults.push(`eye ${clear.toFixed(3)} m from a face at [${eye.map((x) => x.toFixed(2)).join(', ')}]`);
  }
  return faults;
}

// Every flat, square-to-the-room face drawn, by the mesh it is in: [mesh, axis, side, plane, corners in
// the plane]. Faces of two meshes lying in one plane and facing the same way fight for the same
// pixels and flicker.
function squareFaces(zones) {
  const scene = new THREE.Scene();
  const m = kit(bebop.accent, bebop.paint);
  const room = bebop.interior.build(scene, m);
  bebop.interior.doors(0, bebop.build(new THREE.Group(), m), room);
  scene.updateMatrixWorld(true);
  const faces = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const n = new THREE.Vector3();
  const e = [new THREE.Vector3(), new THREE.Vector3()];
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  let mesh = 0;
  const zoneOf = (o) => {
    for (let a = o; a; a = a.parent) if (a.userData?.zone) return a.userData.zone;
    return null;
  };
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !shown(o) || (zones && !zones.includes(zoneOf(o)))) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat.visible === false || mat.colorWrite === false || mat.blending === THREE.AdditiveBlending || (mat.transparent && mat.opacity < 0.3)) return;
    mesh += 1;
    const { attributes: { position }, index } = o.geometry;
    const count = index ? index.count : position.count;
    for (let t = 0; t + 2 < count; t += 3) {
      for (let c = 0; c < 3; c += 1) v[c].fromBufferAttribute(position, index ? index.getX(t + c) : t + c).applyMatrix4(o.matrixWorld);
      n.crossVectors(e[0].subVectors(v[1], v[0]), e[1].subVectors(v[2], v[0]));
      const area = n.length() / 2;
      if (area < 1e-6) continue;
      n.normalize();
      const axis = [0, 1, 2].find((d) => Math.abs(n.getComponent(d)) > 0.9999);
      if (axis === undefined) continue;
      const [a, b] = [0, 1, 2].filter((d) => d !== axis);
      faces.push({ mesh, name: o.name, axis, side: Math.sign(n.getComponent(axis)), plane: v[0].getComponent(axis), pts: v.map((p) => [p.getComponent(a), p.getComponent(b)]) });
    }
  });
  return faces;
}

// The area two triangles in one plane share: one clipped by each edge of the other.
function shared(p, q) {
  const signed = (t) => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]);
  const ccw = (t) => (signed(t) < 0 ? [t[0], t[2], t[1]] : t);
  let poly = ccw(p);
  const clip = ccw(q);
  for (let i = 0; i < 3 && poly.length; i += 1) {
    const [a, b] = [clip[i], clip[(i + 1) % 3]];
    const inside = (s) => (b[0] - a[0]) * (s[1] - a[1]) - (b[1] - a[1]) * (s[0] - a[0]) >= 0;
    const cut = (s, t) => {
      const [d1, d2] = [(b[0] - a[0]) * (s[1] - a[1]) - (b[1] - a[1]) * (s[0] - a[0]), (b[0] - a[0]) * (t[1] - a[1]) - (b[1] - a[1]) * (t[0] - a[0])];
      const k = d1 / (d1 - d2);
      return [s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k];
    };
    const out = [];
    for (let k = 0; k < poly.length; k += 1) {
      const [s, t] = [poly[k], poly[(k + 1) % poly.length]];
      if (inside(t)) {
        if (!inside(s)) out.push(cut(s, t));
        out.push(t);
      } else if (inside(s)) out.push(cut(s, t));
    }
    poly = out;
  }
  let area = 0;
  for (let k = 0; k < poly.length; k += 1) area += poly[k][0] * poly[(k + 1) % poly.length][1] - poly[(k + 1) % poly.length][0] * poly[k][1];
  return Math.abs(area) / 2;
}


// No two meshes of the zones named draw faces in the same plane facing the same way over each other,
// so no wall flickers. Faces turned down onto a floor the owner stands on are never seen.
export function flickers(zones) {
  const floors = [plan.HANGAR, plan.BRIDGE, plan.PLATFORM, plan.LOUNGE, plan.GALLERY];
  const unseen = (f) => f.axis === 1 && f.side < 0 && floors.some((y) => Math.abs(f.plane - y) < 0.001);
  const buckets = new Map();
  for (const f of squareFaces(zones)) {
    if (unseen(f)) continue;
    const key = `${f.axis}|${f.side}|${Math.round(f.plane / 0.002)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(f);
  }
  const fights = new Map();
  for (const list of buckets.values()) {
    const cells = new Map();
    list.forEach((f, i) => {
      const lo = [0, 1].map((d) => Math.floor(Math.min(...f.pts.map((p) => p[d])) / 0.5));
      const hi = [0, 1].map((d) => Math.floor(Math.max(...f.pts.map((p) => p[d])) / 0.5));
      for (let a = lo[0]; a <= hi[0]; a += 1) for (let b = lo[1]; b <= hi[1]; b += 1) {
        const key = `${a},${b}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
    });
    const seen = new Set();
    for (const ids of cells.values()) {
      for (let x = 0; x < ids.length; x += 1) for (let y = x + 1; y < ids.length; y += 1) {
        const [f, g] = [list[ids[x]], list[ids[y]]];
        if (f.mesh === g.mesh || Math.abs(f.plane - g.plane) > 0.0005) continue;
        const pair = ids[x] < ids[y] ? `${ids[x]}-${ids[y]}` : `${ids[y]}-${ids[x]}`;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const area = shared(f.pts, g.pts);
        if (area < 1e-5) continue;
        const name = `${[f.name, g.name].sort().join(' and ')} at ${'xyz'[f.axis]} ${f.plane.toFixed(3)} facing ${f.side > 0 ? '+' : '-'}${'xyz'[f.axis]}`;
        fights.set(name, (fights.get(name) ?? 0) + area);
      }
    }
  }
  return [...fights].filter(([, area]) => area > 0.001).sort((a, b) => b[1] - a[1]).map(([name, area]) => `${name}: ${area.toFixed(3)} m2`).slice(0, 20);
}
