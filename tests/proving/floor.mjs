// The floor probe: every 10 cm of every floor of a ship's plan, against what is drawn there.
//
// The plan says where the feet may stand and how high; the model is drawn apart from it, and the
// two can drift. Each triangle of the room, and of the hull round it brought into the room's
// measure, that a foot could stand on is laid on a 10 cm grid once, so a ship of a hundred
// thousand points takes a second or two and needs no browser.
import { floorsAt, standAt, hullMap, doorwayOf } from '../../world/floorplan.js';

export const GRID = 0.1;                            // metres between two places probed
export const NEAR = 0.05;                           // metres the drawn floor may lie from the plan's
const RISER = 0.18;                                 // metres a tread may lie from a slope the plan lays over it
const POSES = 24;                                   // times at most that the owner is stood somewhere for what moves with them
const FLAT = 0.3;                                   // of 1: how far up a face must look to be stood on
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const key = (i, j) => i * 100003 + j;

// The heights of everything that could be stood on, by grid place. `roots` are [object, lay]
// pairs: lay takes a world point to the room's coordinates, or is null where it is there already.
// What is hidden, seen through (the material's opacity under a third) or added light is no floor.
export function drawnFloors(THREE, roots) {
  const map = new Map();
  const at = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const points = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const put = ([a, b, c], two) => {
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const long = Math.hypot(nx, ny, nz);
    if (!long || !(ny / long > FLAT || (two && ny / long < -FLAT))) return;
    const [i0, i1] = [Math.ceil(Math.min(a[0], b[0], c[0]) / GRID - 1e-6), Math.floor(Math.max(a[0], b[0], c[0]) / GRID + 1e-6)];
    const [j0, j1] = [Math.ceil(Math.min(a[2], b[2], c[2]) / GRID - 1e-6), Math.floor(Math.max(a[2], b[2], c[2]) / GRID + 1e-6)];
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-12) return;
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        const [x, z] = [i * GRID, j * GRID];
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
        const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
        const w = 1 - u - v;
        if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
        const k = key(i, j);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(u * a[1] + v * b[1] + w * c[1]);
      }
    }
  };
  const shown = (object) => { for (let up = object; up; up = up.parent) if (!up.visible) return false; return true; };
  for (const [root, lay] of roots) {
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      const position = object.geometry?.attributes.position;
      if (!object.isMesh || !position || !shown(object)) return;
      const paints = [object.material].flat();
      if (paints.every((m) => m.visible === false || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.34) || m.colorWrite === false)) return;
      const two = paints.some((m) => m.side === THREE.DoubleSide);
      const back = paints.every((m) => m.side === THREE.BackSide);
      const { index } = object.geometry;
      const count = Math.min(index ? index.count : position.count, object.geometry.drawRange.start + object.geometry.drawRange.count);
      for (let copy = 0; copy < (object.isInstancedMesh ? object.count : 1); copy += 1) {
        if (object.isInstancedMesh) {
          object.getMatrixAt(copy, matrix);
          matrix.premultiply(object.matrixWorld);
        } else matrix.copy(object.matrixWorld);
        const flip = (matrix.determinant() < 0) !== back;
        for (let i = object.geometry.drawRange.start; i + 2 < count; i += 3) {
          for (let k = 0; k < 3; k += 1) {
            at.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(matrix);
            points[k] = lay ? lay([at.x, at.y, at.z]) : [at.x, at.y, at.z];
          }
          put(flip ? [points[0], points[2], points[1]] : points, two);
        }
      }
    });
  }
  return map;
}

// Whether a place is a gap the feet cannot get out of (left in a seat's blocks so the seated eye has
// a floor under it): no foot gets in either, so nothing need be drawn there.
function pocket(plan, i, j, y) {
  const seen = new Map([[key(i, j), [i, j, y]]]);
  for (const [a, b, from] of seen.values()) {
    if (seen.size > 25) return false;
    for (const [di, dj] of AROUND) {
      const at = seen.has(key(a + di, b + dj)) ? null : standAt(plan, (a + di) * GRID, (b + dj) * GRID, from, true);
      if (at) seen.set(key(a + di, b + dj), [a + di, b + dj, at.y]);
    }
  }
  return true;
}

function reach(shape) {
  const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
  if (kind === 'poly' || kind === 'path') {
    const h = kind === 'path' ? shape.half : 0;
    const [xs, zs] = [0, 1].map((n) => shape.points.map((p) => p[n]));
    return [Math.min(...xs) - h, Math.max(...xs) + h, Math.min(...zs) - h, Math.max(...zs) + h];
  }
  const r = kind === 'rect' ? Math.hypot(...shape.half) : shape.r ?? shape.r1;
  const [x, z] = shape.at ?? [0, 0];
  return [x - r, x + r, z - r, z + r];
}

// Each area of the plan: how many places were probed, and those where the drawn floor is more than
// NEAR from the plan's, as [x, y, z, off]; off is null where nothing is drawn within half a metre.
// Where one of the places beside it is drawn at the plan's height, it is the end of a tread or the
// rim of a plate and no fault: `edges` counts those, and `treads` the steps of a stair. A floor set wrong is wrong beside itself too.
export function probeFloor(plan, map) {
  const { threshold } = plan;
  const door = threshold && { at: threshold.room, out: (threshold.out ?? 0) + (threshold.turn ?? 0) };
  return plan.areas.map((area) => {
    const seen = new Set();
    const off = [];
    let edges = 0;
    let treads = 0;
    for (const shape of area.shapes) {
      const [x0, x1, z0, z1] = reach(shape);
      const one = { areas: [{ ...area, shapes: [shape] }] };
      for (let i = Math.ceil(x0 / GRID); i <= x1 / GRID; i += 1) {
        for (let j = Math.ceil(z0 / GRID); j <= z1 / GRID; j += 1) {
          const [x, z] = [i * GRID, j * GRID];
          const y = floorsAt(one, x, z, true)[0]?.y;
          if (!Number.isFinite(y) || seen.has(`${i},${j},${y.toFixed(1)}`)) continue;
          if (shape.latch && Math.abs(y - area.spawn.at[1]) > 20) continue;   // the room behind a shut door has a floor no foot reaches
          if (shape.door && door && doorwayOf(door.at, door.out, x, z).out > 0) continue;   // past the doorway the feet are on the porch
          const on = standAt(plan, x, z, y, true);
          if (!on || Math.abs(on.y - y) > 0.001) continue;   // another floor is stood on there, or a block stands on it
          seen.add(`${i},${j},${y.toFixed(1)}`);
          const heights = map.get(key(i, j)) ?? [];
          let best = Infinity;
          for (const high of heights) if (Math.abs(high - y) < Math.abs(best)) best = high - y;
          if (Math.abs(best) <= NEAR) continue;
          // A stair the plan walks as a slope: level treads under it, off by up to a riser.
          if (shape.floor && Math.abs(best) <= RISER && AROUND.some(([di, dj]) => {
            const beside = shape.floor(x + di * GRID, z + dj * GRID);
            return Math.abs(beside - y) > 0.025 && Math.abs(beside - y) < 0.3 && (map.get(key(i + di, j + dj)) ?? []).some((high) => Math.abs(high - y - best) < 0.03);
          })) { treads += 1; continue; }
          if (AROUND.some(([di, dj]) => (map.get(key(i + di, j + dj)) ?? []).some((high) => Math.abs(high - y) <= NEAR))) edges += 1;
          else if (pocket(plan, i, j, y)) continue;
          else off.push([x, y, z, Math.abs(best) > 0.5 ? null : best].map((v) => (v === null ? v : +v.toFixed(3))));
        }
      }
    }
    return { id: area.id, probed: seen.size, edges, treads, off };
  });
}

// A built ship and its room, the doors open: { area: { probed, edges, off } } in the plan's order.
// The hull is laid into the room's measure, since a ramp, a sill or a lift's plate by the doorway is
// the hull's; so is the deck it stands on. What moves with the owner (a lift's car, a hatch) is
// where they are not until they stand there, so a floor not found is looked for again with the
// owner's feet put on it and the ship left to run for a few seconds.
export function shipFloor(THREE, spec, { hull, parts, room, built }) {
  const { interior } = spec;
  const plan = room.userData.floorplan ?? interior.plan;
  const map = plan.threshold || plan.hull ? hullMap(plan) : null;
  const deck = map && !(plan.threshold?.storey) ? map.toRoom([0, 0, 0])[1] : null;
  const drive = { t: 0, flight: 0, phase: 'docked', shake: 0, kick: Infinity, cloister: false, screen: 'idle', sessions: [], ajar: 1, zone: null, outside: 'hangar', sky: null, seated: false, where: 'room', feet: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } };
  for (const p of [0, 0.25, 0.5, 0.75, 1]) interior.doors?.(p, parts, built);
  interior.sideEntry?.(true, built, parts);
  const drawn = () => drawnFloors(THREE, [[room, null], ...(map ? [[hull, map.toRoom]] : [])]);
  const onDeck = (rows) => rows.map((row) => ({ ...row, off: row.off.filter(([, y]) => deck === null || Math.abs(y - deck) > NEAR) }));
  const rows = onDeck(probeFloor(plan, drawn()));
  const tried = new Set();
  for (let posed = 0; posed < POSES; posed += 1) {
    const row = rows.find((entry) => entry.off.some(([x, y]) => !tried.has(`${entry.id} ${Math.round(y)}`)));
    if (!row) break;
    const [x, y, z] = row.off.find((place) => !tried.has(`${row.id} ${Math.round(place[1])}`));
    tried.add(`${row.id} ${Math.round(y)}`);
    Object.assign(drive.feet, { x, y, z });
    drive.zone = plan.areas.find((area) => area.id === row.id).zone ?? row.id;
    for (let k = 0; k < 160; k += 1) spec.idle?.(drive.t += 0.05, parts, null, built, drive, undefined);
    const again = onDeck(probeFloor(plan, drawn()));
    rows.forEach((entry, i) => {
      const still = new Set(again[i].off.map((place) => place.slice(0, 3).join()));
      entry.off = entry.off.filter((place) => still.has(place.slice(0, 3).join()));
    });
  }
  return rows;
}
