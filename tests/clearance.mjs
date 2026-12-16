// Test-only helpers for the clearance tests (tests/clearance.test.mjs): every ship of the stable
// built for real and berthed as the page berths it, the pilots' figures read as the page reads them,
// and an independent measure of how far a posed figure's skin goes inside its ship's hull, taken
// from the hull's own triangles, not from the solid (world/people/solid.js) the pilots decide by.
// The measure is the one the page rig takes (w-verify.mjs): from the figure's upright axis a level
// line out to each sampled vertex of its posed skin; a line that strikes a hull triangle (either
// face) puts that much skin inside the hull.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THREE } from '../storyboard/rig.js';
import { readFigure, workOnFigure } from '../world/people/figure.js';
import { SCALE, createPilots } from '../world/people/pilots.js';
import { planBowl, walkPlan } from '../world/bowl.js';
import { SHIPS, buildShip } from '../world/ships/index.js';

// Node decodes no images and has no canvas: a map inside a figure is read for its size alone, and a
// ship's painted labels draw on a canvas that keeps nothing (as world/people/people.test.mjs does).
globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async (blob) => {
  const b = new Uint8Array(await blob.arrayBuffer());
  const word = (i) => (b[i] << 8) | b[i + 1];
  if (b[0] === 0x89) return { width: (word(16) << 16) | word(18), height: (word(20) << 16) | word(22), close() {} };
  for (let i = 2; i + 9 < b.length; i += 2 + word(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return { width: word(i + 7), height: word(i + 5), close() {} };
  throw new Error('a map that is neither PNG nor JPEG');
};
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const GROUND = 0.03;                         // metres: hull this near the floor is the plate it stands on (solid.js GROUND)

export async function readGlb(path) {
  const bytes = readFileSync(path);
  return readFigure(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

// Each figure's rooms worked out to the end, as the page does a few poses a tick.
export const ready = (...figures) => { for (const f of figures) while (workOnFigure(f, SCALE, 1000)); };

// The astronaut (pilot.glb), and the cast where this checkout has it: world/people/cast is kept out
// of git, so HERDR_WORLD_CAST may name another checkout's cast.json. Without it, figures is empty.
export const astronaut = await readGlb(new URL('../world/people/pilot.glb', import.meta.url));
export const castFile = process.env.HERDR_WORLD_CAST || fileURLToPath(new URL('../world/people/cast/cast.json', import.meta.url));
export const cast = await (async () => {
  const out = new Map();
  if (!existsSync(castFile)) return out;
  const manifest = JSON.parse(readFileSync(castFile, 'utf8'));
  const files = new Map();
  for (const [ship, names] of Object.entries(manifest)) {
    const figures = [];
    for (const name of [names].flat().slice(0, 2)) {
      const path = new URL(name, 'file://' + castFile);
      if (!files.has(name)) files.set(name, await readGlb(path).catch(() => null));
      if (files.get(name)) figures.push(files.get(name));
    }
    out.set(ship, figures);
  }
  return out;
})();
// The figures that stand by a ship in these tests: its own when the cast names it, else the
// astronaut, also by a guest ship the page would leave without a pilot (a stricter check).
export const crewFor = (id) => (cast.get(id)?.length ? cast.get(id) : [astronaut]);

// Every ship of the stable built for real, its footprint measured from it at rest, as fleet.js does.
const crafts = new Map();
export function craftOf(id) {
  if (!crafts.has(id)) {
    const craft = buildShip(id);
    craft.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(craft);
    crafts.set(id, { craft, foot: { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, top: b.max.y, below: Math.max(0, -b.min.y), tail: -b.min.z } });
  }
  return crafts.get(id);
}
export const IDS = SHIPS.map((ship) => ship.id);
export const FOUR = ['near-left', 'near-right', 'far-left', 'far-right'];

// The hall laid out for the given machines ([{ id, slot, ships }]), each ship's craft on an anchor at
// its berth (a craft is moved to its new anchor when the hall is laid out again, as the hangar moves
// a docked ship): { bowl, floor, ships: [{ key, berth, hull, anchor }] }.
export function hallOf(machines) {
  const bowl = planBowl(machines, (id) => craftOf(id).foot);
  const ships = bowl.berths.map((b) => {
    const anchor = new THREE.Group();
    anchor.position.set(b.x, b.y, b.z);
    anchor.rotation.set(0, b.yaw, 0);
    const { craft } = craftOf(b.id);
    craft.removeFromParent();
    anchor.add(craft);
    anchor.updateMatrixWorld(true);
    const machine = machines.find((m) => m.ships.includes(b.id)).id;
    return { key: machine + ':' + b.id, machine, berth: b, hull: craft.userData.hull, anchor };
  });
  return { bowl, floor: walkPlan(bowl), ships };
}
// The whole stable, eight ships to each of four machines.
export const fullHall = (ids = IDS) => hallOf(FOUR.map((slot, i) => ({ id: 'm' + i, slot, ships: ids.slice(i * 8, i * 8 + 8) })));

// The pilots of the hall hallNow() gives, as the page makes them: one space for each ship listed
// (its status from statusOf), berthed and docked; hullsOf() gives the ships whose hulls the page
// knows (sorties.list()). The owner stands far off unless camera is given.
export function pilotsOf(hallNow, { statusOf = () => 'idle', hullsOf = () => hallNow().ships, crew = crewFor, camera = null } = {}) {
  const eye = camera ?? new THREE.PerspectiveCamera();
  if (!camera) eye.position.set(400, 2.3, 400);
  const figure = { ...astronaut, cast: new Map(IDS.map((id) => [id, crew(id)])) };
  const pilots = createPilots(new THREE.Scene(), figure, () => {
    const hall = hallNow();
    return {
      spaces: hall.ships.map((s, i) => ({ berth: s.key, workspaces: [{ agents: [{ status: statusOf(s, i) }] }] })),
      berths: hall.ships.map((s) => ({ machine: s.machine, id: s.berth.id, berth: s.berth, still: true })),
      flight: () => ({ state: 'docked' }),
      walk: hall.floor,
      plan: hall.bowl,
      droids: [],
      ships: hullsOf().map((s) => ({ key: s.key, hull: s.hull })),
    };
  }, eye);
  return { pilots, camera: eye };
}

// A hull's triangles in the world (both faces), every part shown below it, light and skinned
// figures left out as solid.js leaves them, filed by the quarter-metre boxes of the world they reach.
const SIDE = 0.25;
export function trianglesOf(hull) {
  hull.updateWorldMatrix(true, true);
  const tris = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const visit = (object, shown) => {
    if (!shown) return;
    if (object.isMesh && !object.isSkinnedMesh && ![object.material].flat().every((mat) => mat.blending === THREE.AdditiveBlending)) {
      const g = object.geometry;
      const pos = g.attributes.position;
      const n = g.index ? g.index.count : pos.count;
      const copies = object.isInstancedMesh ? object.count : 1;
      for (let c = 0; c < copies; c += 1) {
        if (object.isInstancedMesh) object.getMatrixAt(c, m).premultiply(object.matrixWorld);
        else m.copy(object.matrixWorld);
        for (let i = 0; i < n - (n % 3); i += 1) {
          p.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(m);
          tris.push(p.x, p.y, p.z);
        }
      }
    }
    for (const child of object.children) visit(child, child.visible);
  };
  visit(hull, true);
  const T = Float64Array.from(tris);
  const count = T.length / 9;
  const box = new Float64Array(count * 6);
  const cells = new Map();
  for (let t = 0; t < count; t += 1) {
    for (let a = 0; a < 3; a += 1) {
      const v = [T[t * 9 + a], T[t * 9 + 3 + a], T[t * 9 + 6 + a]];
      box[t * 6 + a] = Math.min(...v);
      box[t * 6 + 3 + a] = Math.max(...v);
    }
    const lo = [0, 1, 2].map((a) => Math.floor(box[t * 6 + a] / SIDE));
    const hi = [0, 1, 2].map((a) => Math.floor(box[t * 6 + 3 + a] / SIDE));
    for (let i = lo[0]; i <= hi[0]; i += 1) for (let j = lo[1]; j <= hi[1]; j += 1) for (let k = lo[2]; k <= hi[2]; k += 1) {
      const key = i + ',' + j + ',' + k;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(t);
    }
  }
  return { T, box, count, cells, stamp: new Uint32Array(count), mark: 0 };
}

// The nearest triangle the segment a -> b strikes, as a share of its length, or null.
export function strike(grid, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const lo = [Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)];
  const hi = [Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)];
  const { T, box, stamp } = grid;
  grid.mark += 1;
  let best = null;
  for (let i = Math.floor(lo[0] / SIDE); i <= Math.floor(hi[0] / SIDE); i += 1) {
    for (let j = Math.floor(lo[1] / SIDE); j <= Math.floor(hi[1] / SIDE); j += 1) {
      for (let k = Math.floor(lo[2] / SIDE); k <= Math.floor(hi[2] / SIDE); k += 1) {
        for (const t of grid.cells.get(i + ',' + j + ',' + k) ?? []) {
          if (stamp[t] === grid.mark) continue;
          stamp[t] = grid.mark;
          const b = t * 6;
          if (box[b] > hi[0] || box[b + 3] < lo[0] || box[b + 1] > hi[1] || box[b + 4] < lo[1] || box[b + 2] > hi[2] || box[b + 5] < lo[2]) continue;
          const o = t * 9;
          const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
          const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (Math.abs(det) < 1e-12) continue;
          const inv = 1 / det;
          const tx = ax - T[o], ty = ay - T[o + 1], tz = az - T[o + 2];
          const u = (tx * px + ty * py + tz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const s = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (s >= 0 && s <= 1 && (best === null || s < best)) best = s;
        }
      }
    }
  }
  return best;
}

// How far a pilot's posed skin goes inside its ship, as it stands now: { deep, top, through, over }.
// deep: the most metres any sampled vertex lies past the first hull surface on the level line out to
// it from the pilot's upright axis (vertices within GROUND of the floor left out: the plate). through:
// a hull surface on the axis between the feet and the top of the head. over: a hull surface straight
// over the pilot's feet at any height (nothing of its hull may stand over its place). Every step-th
// vertex from the offset is sampled.
const v = new THREE.Vector3();
export function skinOf(p, grid, { step = 4, offset = 0 } = {}) {
  p.copy.root.updateMatrixWorld(true);
  let deep = 0;
  let top = 0;
  p.copy.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const count = mesh.geometry.attributes.position.count;
    for (let k = offset % step; k < count; k += step) {
      mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
      top = Math.max(top, v.y - p.y);
      if (v.y - p.y < GROUND) continue;
      const far = Math.hypot(v.x - p.x, v.z - p.z);
      if (far < 1e-4) continue;
      const s = strike(grid, p.x, v.y, p.z, v.x, v.y, v.z);
      if (s !== null) deep = Math.max(deep, far * (1 - s));
    }
  });
  const through = strike(grid, p.x, p.y + 0.05, p.z, p.x, p.y + top, p.z) !== null;
  const over = strike(grid, p.x, p.y + GROUND, p.z, p.x, p.y + 60, p.z) !== null;
  return { deep, top, through, over };
}

// The clips a pilot shows now, with their weights.
export const showing = (p) => [...p.copy.actions].filter(([, a]) => a.enabled && a.isRunning() && a.getEffectiveWeight() > 1e-3).map(([name, a]) => name + '@' + a.getEffectiveWeight().toFixed(2)).join(' ');
