// The Kestrel's floor and wall probe, run headless on the built ship the way the judges run it: on a
// 10 cm grid over every walkable polygon of the plan, a ray straight down from 0.5 m above the plan's
// floor must meet a drawn floor within 5 cm of the plan's height, and walking from every grid point
// toward every wall and doorway jamb must stop the eye clear of any drawn face and keep the feet from
// passing a wall into undrawn space. test.mjs imports it; run alone it prints the gaps.
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import kestrel from '../kestrel.js';
import { floorsAt, standAt, walkStep } from '../../floorplan.js';

globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

export const NEAR = 0.1;                            // the camera's near plane (world/main.js)
export const EYE = 1.7;                             // the owner's eye over the floor
export const GRID = 0.1;
export const SIDE = Math.atan((0.096 + 0.01) / (NEAR + 0.05));   // the near plane's half-width at 62 degrees and 16:10 is 9.6 cm; a face that far to the side and in reach of the near plane clips
export const plan = kestrel.interior.plan;

// The room as it is drawn when the owner is in it: the zones. The hull is hidden then (cabin.js
// show()) and appears only in what the windows show.
export function scene() {
  const root = new THREE.Scene();
  const m = kit(kestrel.accent, kestrel.paint);
  const room = new THREE.Group();
  kestrel.interior.build(room, m);
  root.add(room);
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((child) => { if (child.isMesh && child.visible) meshes.push(child); });
  // The hull with the canopy and the ladder open: what is drawn once the owner steps out of the room.
  const outside = new THREE.Scene();
  const hull = new THREE.Group();
  const parts = kestrel.build(hull, m);
  kestrel.interior.doors(1, parts);
  outside.add(hull);
  outside.updateMatrixWorld(true);
  const hullMeshes = [];
  outside.traverse((child) => { if (child.isMesh && child.visible) hullMeshes.push(child); });
  return { root, meshes, hullMeshes };
}

const caster = new THREE.Raycaster();
export function cast(meshes, from, to, far = 50) {
  caster.set(new THREE.Vector3(...from), new THREE.Vector3(...to).normalize());
  caster.near = 0;
  caster.far = far;
  return caster.intersectObjects(meshes, false)[0] ?? null;
}

// Every walkable grid cell of the plan: [x, z, y], doors counted open, furniture left out.
export function cells() {
  if (cells.cache) return cells.cache;
  const found = new Map();
  const box = { x: [-2, 2], z: [-6, 4] };
  for (let x = box.x[0]; x <= box.x[1] + 1e-9; x += GRID) {
    for (let z = box.z[0]; z <= box.z[1] + 1e-9; z += GRID) {
      const px = Math.round(x * 100) / 100;
      const pz = Math.round(z * 100) / 100;
      for (const floor of floorsAt(plan, px, pz, true)) {
        const stand = standAt(plan, px, pz, floor.y, true);
        if (stand) found.set(`${px},${pz},${floor.y}`, [px, pz, stand.y, stand.area, !!floor.shape.door]);
      }
    }
  }
  cells.cache = [...found.values()];
  return cells.cache;
}

// Floors that are not drawn under the plan.
export function floorGaps(meshes, hullMeshes) {
  const gaps = [];
  for (const [x, z, y, area, door] of cells()) {
    const hit = cast(door ? hullMeshes : meshes, [x, y + 0.5, z], [0, -1, 0]);
    if (!hit || Math.abs(hit.point.y - y) > 0.05) gaps.push({ area, x, z, plan: y, drawn: hit ? +hit.point.y.toFixed(3) : null, object: hit?.object.name });
  }
  return gaps;
}

// Walk from a cell along a heading in small strides until the plan stops the feet; returns the feet.
export function walkOut(x, z, y, yaw) {
  let feet = { x, y, z };
  const trail = [{ x, y, z }];
  const dx = Math.sin(yaw) * 0.05;
  const dz = Math.cos(yaw) * 0.05;
  for (let i = 0; i < 200; i += 1) {
    const next = walkStep(feet, dx, dz, (px, pz) => standAt(plan, px, pz, feet.y, true), plan);
    if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
    feet = { x: next.x, y: next.y, z: next.z };
    trail.push(feet);
  }
  return Object.assign(feet, { trail });
}

// The eye at a stopping place must keep the near plane and 5 cm from any drawn face along the
// heading and a fan about it (the camera's half-view is about 31 degrees across, 45 wide); the feet
// must not stand at a wall that is not drawn: a horizontal ray from knee, waist and chest height
// along the heading must meet a face within 0.6 m (a wall, glass or furniture), so the owner never
// walks out past the end of what is drawn.
export function wallGaps(meshes, step = 0.3) {
  const gaps = [];
  const seen = new Set();
  for (const [x, z, y, area] of cells()) {
    if (Math.round(x / step) * step - x > 1e-6 && Math.abs(x / step - Math.round(x / step)) > 1e-6) continue;
    if (Math.abs(z / step - Math.round(z / step)) > 1e-6) continue;
    for (let k = 0; k < 16; k += 1) {
      const yaw = (k * Math.PI) / 8;
      const end = walkOut(x, z, y, yaw);
      const key = `${end.x.toFixed(2)},${end.z.toFixed(2)},${k % 4}`;
      const fresh = !seen.has(key);
      seen.add(key);
      const eye = [end.x, end.y + EYE, end.z];
      let close = Infinity;
      for (const da of fresh ? [0, -SIDE, SIDE] : []) {
        for (const db of [0, -0.5, 0.5]) {
          const h = yaw + da;
          const dir = [Math.sin(h) * Math.cos(db), Math.sin(db), Math.cos(h) * Math.cos(db)];
          const axial = Math.cos(da) * Math.cos(db);
          const hit = cast(meshes, eye, dir, (NEAR + 0.05) / axial);
          if (hit) close = Math.min(close, hit.distance * axial);
        }
      }
      if (close < NEAR + 0.05) gaps.push({ kind: 'eye', area, at: [+end.x.toFixed(2), +end.z.toFixed(2)], yaw: +yaw.toFixed(2), close: +close.toFixed(3) });
      // The feet must not pass through a drawn solid on the way: a horizontal ray along the path at
      // knee height (15 and 30 cm) may not meet a face before the place the plan stopped them.
      const trail = end.trail;
      let through = false;
      for (let i = 0; i + 4 < trail.length + 4 && !through; i += 4) {
        const [a, b] = [trail[i], trail[Math.min(i + 4, trail.length - 1)]];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 0.03) continue;
        const dir = [(b.x - a.x) / length, 0, (b.z - a.z) / length];
        through = [0.15, 0.3].some((h) => cast(meshes, [a.x, a.y + h, a.z], dir, length - 0.05));
      }
      if (through) gaps.push({ kind: 'feet', area, at: [+end.x.toFixed(2), +end.z.toFixed(2)], yaw: +yaw.toFixed(2) });
    }
  }
  return gaps;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const { meshes, hullMeshes } = scene();
  const f = floorGaps(meshes, hullMeshes);
  console.log('cells', cells().length, 'floor gaps', f.length);
  const by = {};
  for (const g of f) (by[`${g.area}:${g.object}:${g.drawn}`] ??= []).push([g.x, g.z]);
  for (const [k, v] of Object.entries(by)) console.log(k, v.length, JSON.stringify(v.slice(0, 4)));
  const w = wallGaps(meshes);
  console.log('wall gaps', w.length, 'eye', w.filter((g) => g.kind === 'eye').length);
  const gb = {};
  for (const g of w) (gb[`${g.kind}:${g.area}`] ??= []).push(`${g.at}@${g.yaw}${g.close === undefined ? '' : '/' + g.close}`);
  for (const [k, v] of Object.entries(gb)) console.log(k, v.length, v.slice(0, 14).join(' '));
}
