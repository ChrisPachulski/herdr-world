// What every part's own test asks of the rooms it builds: wherever the feet may go in its areas
// there is a drawn floor at the plan's height, the eye clears every face by the near plane and
// 5 cm, and no walk passes through a face. Each part file's test calls walkedRoom() with its area
// ids and asserts the three lists are empty; the whole room is built, so walls of the rooms either
// side count, and of the hull only the lowered ramp, which the feet walk on past the sill.
//
//   const got = walkedRoom(['hold', 'arms']);
//   assert.ok(got.points > 1000);
//   assert.deepEqual(got.floors, []); assert.deepEqual(got.eyes, []); assert.deepEqual(got.crossed, []);
import { walkStep, standAt, floorsAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');

const PLAN = ebonhawk.interior.plan;
const NEAR = 0.1;                                   // the camera's near plane
const CELL = 0.25;

// Every triangle the room draws, in the room, bucketed by CELL cells of x and z, with the doors
// open and the ramp down; and the lowered ramp. `skip(mesh)` leaves a mesh out (a sliding leaf
// that slides into its wall as the feet come near); `ready(inner)` sets the room's parts as they
// stand with the ramp down. Built once for each skip and ready, however many checks walk it.
const built = [];
function drawn(skip, ready) {
  const kept = built.find((each) => each.skip === skip && each.ready === ready);
  if (kept) return kept.near;
  const near = build(skip, ready);
  built.push({ skip, ready, near });
  return near;
}
function build(skip, ready) {
  const m = kit(ebonhawk.accent, ebonhawk.paint);
  const scene = new THREE.Scene();
  const inner = ebonhawk.interior.build(scene, m);
  const parts = hull.build(new THREE.Group(), m);
  ebonhawk.interior.doors(1, parts);
  ready?.(inner);
  const tread = new THREE.Group();
  tread.position.set(...plan.toRoom([0, 0, 0]));
  parts.ramp.removeFromParent();
  tread.add(parts.ramp);
  scene.add(tread);
  scene.updateMatrixWorld(true);
  const shown = (o) => { for (let at = o; at; at = at.parent) if (!at.visible) return false; return true; };
  const cells = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !shown(o) || o.material.visible === false || skip?.(o)) return;
    const { position } = o.geometry.attributes;
    const index = o.geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (normal.lengthSq() < 1e-14) continue;
      const t = { a, b, c, n: normal.normalize(), side: o.material.side, name: o.name || o.parent?.name || o.type };
      const [x0, x1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)].map((v) => Math.floor(v / CELL));
      const [z0, z1] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)].map((v) => Math.floor(v / CELL));
      for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
        const key = `${x},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(t);
      }
    }
  });
  return (x, z, r) => {
    const found = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j += 1) for (const t of cells.get(`${i},${j}`) ?? []) found.add(t);
    return found;
  };
}

// The height where a line straight down at (x, z) meets a triangle drawn facing it, or null.
function under(t, x, z) {
  if (Math.abs(t.n.y) < 1e-6 || (t.side === THREE.FrontSide && t.n.y < 0) || (t.side === THREE.BackSide && t.n.y > 0)) return null;
  const { a, b, c } = t;
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
  const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
  const l3 = 1 - l1 - l2;
  return Math.min(l1, l2, l3) < -1e-6 ? null : l1 * a.y + l2 * b.y + l3 * c.y;
}

// Whether the segment p to q passes through a triangle from the side it is drawn on.
function through(t, p, q) {
  const dir = new THREE.Vector3().subVectors(q, p);
  const long = dir.length();
  const ray = new THREE.Ray(p, dir.divideScalar(long));
  const hit = new THREE.Vector3();
  const got = t.side === THREE.BackSide ? ray.intersectTriangle(t.c, t.b, t.a, true, hit) : ray.intersectTriangle(t.a, t.b, t.c, t.side === THREE.FrontSide, hit);
  return !!got && hit.distanceTo(p) <= long;
}

// Every point of a 10 cm grid the feet can get to: on a floor of the plan with the doors open,
// clear of the blocks, and reached a stride at a time from a spawn or the doorway. The pockets no
// walk reaches (the gap round a seated eye, inside the seat's blocks) are left out. Found once.
let found = null;
function walkable() {
  found ??= reach();
  return found;
}
function reach() {
  const xs = [], zs = [];
  for (const area of PLAN.areas) for (const shape of area.shapes) {
    const r = shape.kind === 'poly' ? 0 : shape.kind === 'path' ? shape.half : shape.r ?? shape.r1 ?? Math.hypot(...shape.half);
    for (const [x, z] of shape.points ?? [shape.at]) {
      xs.push(x - r, x + r);
      zs.push(z - r, z + r);
    }
  }
  const points = new Map();
  const key = (x, z, y) => `${Math.round(x * 10)},${Math.round(z * 10)},${y.toFixed(3)}`;
  for (let i = Math.ceil(Math.min(...xs) * 10); i <= Math.floor(Math.max(...xs) * 10); i += 1) {
    for (let j = Math.ceil(Math.min(...zs) * 10); j <= Math.floor(Math.max(...zs) * 10); j += 1) {
      const [x, z] = [i / 10, j / 10];
      for (const y of new Set(floorsAt(PLAN, x, z, true).map((floor) => floor.y))) {
        const stood = standAt(PLAN, x, z, y, true);
        if (stood && Math.abs(stood.y - y) < 1e-9) points.set(key(x, z, y), { area: stood.area, x, z, y });
      }
    }
  }
  const snap = (v) => Math.round(v * 10) / 10;
  const seeds = [...PLAN.areas.map((area) => area.spawn.at), PLAN.threshold.room].map(([x, y, z]) => {
    const stood = standAt(PLAN, snap(x), snap(z), y, true);
    return stood && points.get(key(snap(x), snap(z), stood.y));
  }).filter(Boolean);
  const reached = new Set(seeds);
  const queue = [...seeds];
  while (queue.length) {
    const p = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [x, z] = [snap(p.x + dx / 10), snap(p.z + dz / 10)];
      // A step that lands on its neighbour lands at the height standAt gives there; a neighbour with
      // no floor in reach, or already reached at that height, is not walked to again.
      const there = standAt(PLAN, x, z, p.y, true);
      if (!there || reached.has(points.get(key(x, z, there.y)))) continue;
      const next = walkStep({ x: p.x, y: p.y, z: p.z }, x - p.x, z - p.z, (px, pz) => standAt(PLAN, px, pz, p.y, true), PLAN);
      const q = next && Math.hypot(next.x - x, next.z - z) < 1e-6 ? points.get(key(x, z, next.y)) : null;
      if (q && !reached.has(q)) {
        reached.add(q);
        queue.push(q);
      }
    }
  }
  return [...reached];
}

// How many walkable points the areas `ids` have: the points walkedRoom() checks for them, found
// without building the room.
export function walkablePoints(ids) {
  return walkable().filter((p) => ids.includes(p.area)).length;
}

// The three checks over the walkable points of `ids` (area ids). Returns the number of points
// checked and, for each check, up to `most` of what failed. `from` (some of `ids`) checks only
// the points of those areas and walks only from them, the eye where a walk stops still checked
// anywhere in `ids`, so a big room can be checked an area at a time.
export function walkedRoom(ids, { skip, ready, most = 10, from = ids } = {}) {
  const near = drawn(skip, ready);
  const points = walkable().filter((p) => from.includes(p.area));
  const where = (p) => `${p.area} [${p.x}, ${p.z}]`;
  // A line straight down from 0.5 m over the plan's height strikes a drawn floor within 5 cm of it.
  const floors = [];
  for (const p of points) {
    let top = -Infinity;
    for (const t of near(p.x, p.z, 0.01)) {
      const y = under(t, p.x, p.z);
      if (y !== null && y <= p.y + 0.5 && y > top) top = y;
    }
    if (Math.abs(top - p.y) > 0.05) floors.push(`${where(p)} floor at ${top.toFixed(2)}`);
  }
  // The eye, over the feet, is at least the near plane and 5 cm from every face.
  const clear = NEAR + 0.05;
  const eyes = [];
  const eyeAt = (p) => {
    const eye = new THREE.Vector3(p.x, p.y + PLAN.eye, p.z);
    const closest = new THREE.Vector3();
    for (const t of near(p.x, p.z, clear + 0.01)) {
      new THREE.Triangle(t.a, t.b, t.c).closestPointToPoint(eye, closest);
      if (closest.distanceTo(eye) < clear) return eyes.push(`${where(p)} ${closest.distanceTo(eye).toFixed(3)} m from ${t.name}`);
    }
    return null;
  };
  for (const p of points) eyeAt(p);
  // Walks toward the walls and doorways from every half metre, eight ways, until they stop: the
  // feet, the knees and the eye never pass through a face, and the eye where they stop is clear.
  const crossed = [];
  for (const s of points.filter((p) => Number.isInteger(p.x * 2) && Number.isInteger(p.z * 2))) {
    for (let k = 0; k < 8; k += 1) {
      const [dx, dz] = [Math.sin((k * Math.PI) / 4) * 0.05, Math.cos((k * Math.PI) / 4) * 0.05];
      let feet = { x: s.x, y: s.y, z: s.z };
      for (let i = 0; i < 300; i += 1) {
        const next = walkStep(feet, dx, dz, (x, z) => standAt(PLAN, x, z, feet.y, true), PLAN);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
        for (const h of [0.3, 1.0, 1.6]) {
          const [p, q] = [new THREE.Vector3(feet.x, feet.y + h, feet.z), new THREE.Vector3(next.x, next.y + h, next.z)];
          const face = [...near((feet.x + next.x) / 2, (feet.z + next.z) / 2, 0.1)].find((t) => through(t, p, q));
          if (face) crossed.push(`from ${where(s)} at [${next.x.toFixed(2)}, ${next.z.toFixed(2)}] ${h} m up through ${face.name}`);
        }
        feet = { ...feet, ...next };
      }
      const stood = standAt(PLAN, feet.x, feet.z, feet.y, true);
      if (stood && ids.includes(stood.area)) eyeAt({ ...feet, area: stood.area });
    }
  }
  return { points: points.length, floors: floors.slice(0, most), eyes: eyes.slice(0, most), crossed: crossed.slice(0, most), counts: [floors.length, eyes.length, crossed.length] };
}
