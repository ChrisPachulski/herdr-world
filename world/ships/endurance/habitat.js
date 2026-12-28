// The cryo-lab and the crew quarters (design.md, the hab part).
//
// The cryo-lab (24, 25, 26, 27), also the plans' sick bay, is tiled all over in small white square tiles, under rectangular
// ceiling lamps in white frames. Its aft wall is broken by three big rounded-square recesses in
// thick black bolted frames, lined in dark navy padding: the outer two each hold a steel equipment
// tower with its labels and outlets and a pair of drip pumps on a pole; the middle one the grey
// round-cornered pressure door, its round porthole and yellow arrow decals, in a grey surround, a
// fold-down seat either side of it and a stool before it. Beside them a wall panel of switches over
// a grey label board, a small monitor on an arm between the first two recesses, and a yellow
// defibrillator between the last two. The three hypersleep beds stand out in the floor, long along
// the room: long white boxes with a chamfered head, on a plinth of mesh with steel rails along it;
// each a solid white lid hinged on its long side, two round fittings and the steel head fitting with
// its round dial and cyan display on top, slot handles in its chamfers, and a round canister on the
// foot deck. Under the lid a wet clear sheet with a beige strip lies in a white frame. In the fore
// wall the teal-tiled window bay holds two rounded-square windows in thick white frames, a row of
// bags over them and a grey gas cylinder beside them.
//
// The crew quarters are beside the supply module. The bunk and its alcove follow the playable plan,
// with teal padding, white access panels and strapped stowage drawn from 21 and 34.
//
// Working a bed lifts its lid on its hinge along the bed's long side; working it again lowers it.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, sign } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, ROOMS, OPENINGS, HATCHWAY, RZ, BUNK_STORE } from './plan.js';
import {
  COLOURS, FACE, hash, unit, bin, quad, block, cube, rod, pipe, mesh, meshes, hitBox, plate, wall, rounded, openingHole,
  band, reveal, onWall, roundHole, roundWindow, fullBag, lamp, fill, gate, painted, quilting, quiltRise, surfaces,
} from './kit.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';

export const AREAS = ALL.hab;
export const DOORWAYS = WAYS.hab;

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

///////////////
// Measures
///////////////

const CRYO = ROOMS.cryo;
const BUNKS = ROOMS.bunks;
const Y0 = CRYO.floor;
const Y1 = CRYO.ceiling;
const AFT = RZ[0];
const FORE = RZ[1];

// The recesses in the aft wall (plan.js LAYOUT.recesses: `at` the middle of the sill): their rounded
// corners, the black bolted frame round each, how far it stands proud and how far its black runs in,
// how deep each runs back, and the bolts' spacing.
const RECESS = { corner: 0.3, frame: 0.095, proud: 0.043, black: 0.11, deep: [0.58, 0.48, 0.56], bolts: 0.22 };
const RECESSES = LAYOUT.recesses.map((r) => ({ ...r, wide: 1.85, tall: 1.96 }));
const PDOOR = { wide: 1.02, tall: 1.55, corner: 0.21, ring: 0.105, sill: 0.15, stand: 0.09, port: 0.165 };

// The beds (LAYOUT.beds), heights over the floor: the plinth's top, the body's top where the lid
// shuts, the lid's thickness; the chamfer cut off the head's corners, the foot deck the lid stops
// short of, the rim round the tub; how far the lid lifts; the tub's floor and the sheet in it.
const BED = { plinth: 0.21, top: 0.76, lid: 0.11, chamfer: 0.15, deck: 0.18, rim: 0.063, open: (68 * PI) / 180, floor: 0.47, sheet: 0.61 };

// The window bay in the fore wall (27): its extent along the wall and up it, and its two windows.
const BAY = { x: [-13.65, -9.83], y: [Y0 + 0.23, Y1 - 0.015] };
const PANES = [-12.56, -11.29].map((x) => ({ a: x, y: Y0 + 1.29, w: 0.94, h: 0.74 }));

// The crew quarters' far wall: the column of three panels about z, at heights ys, each `w` by `h`
// inside its frame; the top one a window.
const COLUMN = { z: 2.35, ys: [Y0 + 0.5, Y0 + 1.2, Y0 + 1.9], w: 0.56, h: 0.5, r: 0.1, frame: 0.08 };
// The bunk (LAYOUT.bunk): its front, the alcove's back (kept CLEAR inside the block, so the eye
// walking behind it keeps clear), the white-tiled post at its end, and the shelf's height.
const BUNK = (() => {
  const { at, half } = LAYOUT.bunk;
  return {
    x1: BUNKS.x[1],
    front: at[2] - half[1],
    wall: at[2] + half[1] - 0.15,
    post: [at[0] - half[0] + 0.25, at[0] - half[0] + 0.4],
    shelf: Y0 + 0.68,
  };
})();

///////////////
// Small makers
///////////////

// A material worn for these rooms: a copy of a shared one, or one made here, taking `share` of the
// ship's fill (the light the pale rooms throw back on themselves) and what else `how` asks for.
const CLEAN = { ship: 'endurance', ahead: 0, scale: 1.4, grime: 0.12, chips: 0, relief: 0.02, spread: 0.05, dirt: '#2C2D2C' };
const MOULDED = { ...CLEAN, set: 'plastic', setScale: 0.6, setStrength: [0.8, 1.6, 1.4] };
const BRUSHED = { ...CLEAN, set: 'metal', setScale: 0.32, setStrength: [1.4, 1.8, 1.5] };
const WOVEN = { ...CLEAN, set: 'canvas', setScale: 0.22, setStrength: [0.9, 2.2, 0.8] };
const worn = (material, share, how = material.userData.wearWith ?? MOULDED) => wear(material, { ...how, fill: share });
const copy = (material, share, how) => worn(material.clone(), share, how);

// An outline with its corners rounded off, each cut back `r` and turned in `steps`; two outlines with
// as many corners keep as many points.
function soften(outline, r, steps = 2) {
  return outline.flatMap((p, i) => {
    const toward = (q) => {
      const [a, b] = [q[0] - p[0], q[1] - p[1]];
      const long = Math.hypot(a, b) || 1;
      const k = Math.min(r, long * 0.45) / long;
      return [p[0] + a * k, p[1] + b * k];
    };
    const from = toward(outline[(i + outline.length - 1) % outline.length]);
    const to = toward(outline[(i + 1) % outline.length]);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      return [0, 1].map((d) => (1 - t) ** 2 * from[d] + 2 * t * (1 - t) * p[d] + t * t * to[d]);
    });
  });
}

// A skin through rings of points, each [outline, depth, lean]: the outline put in the room at that
// depth by `place(a, b, depth)`, the light leaning there from straight out of the outline (0) to
// along the depth (a quarter turn) to straight in (a half turn), so it rolls from ring to ring.
const FRONT = PI / 2;
function skin(into, rings, place) {
  const [first] = rings[0];
  const n = first.length;
  const area = first.reduce((sum, [a, b], i) => sum + a * first[(i + 1) % n][1] - first[(i + 1) % n][0] * b, 0);
  const out = first.map((_, i) => {
    const [p, q] = [first[(i + n - 1) % n], first[(i + 1) % n]];
    const [a, b] = [(q[1] - p[1]) * Math.sign(area), (p[0] - q[0]) * Math.sign(area)];
    const long = Math.hypot(a, b) || 1;
    return [a / long, b / long];
  });
  const zero = place(0, 0, 0);
  const made = rings.map(([outline, depth, lean]) => outline.map(([a, b], i) => ({
    p: place(a, b, depth),
    n: unit(place(out[i][0] * Math.cos(lean), out[i][1] * Math.cos(lean), Math.sin(lean)).map((v, d) => v - zero[d])),
  })));
  for (let k = 1; k < made.length; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const four = [made[k - 1][i], made[k - 1][j], made[k][j], made[k][i]];
      const facing = unit([0, 1, 2].map((d) => four.reduce((sum, c) => sum + c.n[d], 0)));
      quad(into, four.map((c) => c.p), facing, undefined, four.map((c) => c.n));
    }
  }
}

// A moulded frame round a rounded-square opening `w` by `h` about [a, y] of a wall: its reveal from
// `deep` behind its face, both edges of the face rolled over, its outer side back to the wall. The
// opening is a hair inside the kit's coarser outline of the same, so it covers that one's corners.
function frameRound(into, at, a, y, w, h, { r, frame, deep, proud = 0.03, steps = 9 }) {
  const less = r * (1 - Math.cos(PI / 16));
  const ring = (grow) => rounded(a, y, w + 2 * grow, h + 2 * grow, r + grow, steps);
  const roll = 0.014;
  skin(into, [
    [ring(-less), proud - deep, PI], [ring(-less), proud - roll, PI], [ring(roll - less), proud, FRONT],
    [ring(frame - roll), proud, FRONT], [ring(frame), proud - roll, 0], [ring(frame), 0, 0],
  ], at);
}

// The round hatchway's black rim, truly round from this side: a finer ring that lies a hair inside the
// kit's own, and inside the mouth the next room lines the same way with, and on it a domed head where
// the kit has each bolt.
function roundRim(bins, o, steps = 44) {
  const { at } = onWall(o.room, o.wall);
  const [proud, roll, less] = [0.06, 0.024, HATCHWAY.r * (1 - Math.cos(PI / 28)) + 0.003];
  const ring = (grow) => roundHole(o.middle, ROOMS[o.room].floor, grow, steps);
  skin(bins.rim, [
    [ring(-less), -0.12, PI], [ring(-less), proud - roll, PI], [ring(roll - less), proud, FRONT],
    [ring(HATCHWAY.rim - roll), proud, FRONT], [ring(HATCHWAY.rim), proud - roll, 0], [ring(HATCHWAY.rim), 0, 0],
  ], at);
  const [count, floor, r] = [16, ROOMS[o.room].floor, HATCHWAY.r + HATCHWAY.rim / 2];
  for (let i = 0; i < count; i += 1) {
    const t = ((i + 0.5) / count) * TAU;
    const middle = [o.middle + r * Math.cos(t), floor + HATCHWAY.y + r * Math.sin(t)];
    if (middle[1] < floor + 0.04) continue;
    const head = (size) => circle(middle, size, 12);
    skin(bins.bolt, [[head(0.024), proud, 0.3], [head(0.015), proud + 0.011, FRONT * 0.75]], at);
    sheet(bins.bolt, head(0.015), [], (a, y) => at(a, y, proud + 0.011), onWall(o.room, o.wall).inward);
  }
}

// The two plain placings: an outline in the wall's plane standing toward +z, and one lying level.
const FLAT = (a, y, d) => [a, y, d];
const LEVEL = (a, c, up) => [a, up, c];

// A flat fitting standing out of a face from depth d0 to d1: a plate `w` by `h` about [a, b] with its
// corners rounded `r` and its face rolled over `roll` into its sides (all its depth, when it is no
// deeper than that), put in the room by `place(a, b, depth)`.
function boss(into, [a, b, w, h, r], d0, d1, place, { roll = 0.005, steps = 2 } = {}) {
  const ring = (inset) => rounded(a, b, w - 2 * inset, h - 2 * inset, Math.max(0.001, r - inset), steps);
  const crown = ring(Math.min(roll, w * 0.3, h * 0.3));
  skin(into, [[ring(0), d0, 0], ...(d1 - d0 > roll + 1e-6 ? [[ring(0), d1 - roll, 0]] : []), [crown, d1, FRONT]], place);
  const zero = place(0, 0, 0);
  sheet(into, crown, [], (p, q) => place(p, q, d1), unit(place(0, 0, 1).map((v, k) => v - zero[k])));
}

// A grip let into a face about [a, b], `long` by `tall`: its round-ended rim rolled up out of the
// face, the dark slot in it, and the bar across the slot.
function grip(rimInto, slotInto, barInto, [a, b, long, tall, rim], place, steps = 2) {
  const ring = (w, h) => rounded(a, b, w, h, h / 2 - 0.001, steps);
  const [slotLong, slotTall] = [long - 2.4 * rim, tall - 2 * rim];
  const slot = ring(slotLong, slotTall);
  skin(rimInto, [[ring(long, tall), 0, 0], [ring(long - 0.01, tall - 0.01), 0.007, FRONT], [slot, 0.007, FRONT], [slot, 0.001, PI]], place);
  const zero = place(0, 0, 0);
  sheet(slotInto, slot, [], (p, q) => place(p, q, 0.0015), unit(place(0, 0, 1).map((v, k) => v - zero[k])));
  const bar = Math.min(0.017, slotTall * 0.42);
  boss(barInto, [a, b, slotLong - 0.02, bar, bar * 0.45], 0.0085, 0.0115, place, { roll: 0.003, steps: 1 });
}

// A part turned about an upright axis at [x, z]: its rings from the foot up, each [radius, height,
// lean] as skin takes them, and its flat top; and a disc lying level.
const circle = ([x, z], r, sides) => Array.from({ length: sides }, (_, i) => [x + r * Math.cos((i / sides) * TAU), z + r * Math.sin((i / sides) * TAU)]);
const disc = (into, middle, r, y, sides = 20) => plate(into, circle(middle, r, sides), y, 1);
function turned(into, middle, rings, sides = 20) {
  skin(into, rings.map(([r, y, lean]) => [circle(middle, r, sides), y, lean]), LEVEL);
  const [r, y] = rings[rings.length - 1];
  disc(into, middle, r, y, sides);
}

// A hose or a bent bar through `points` with no elbow in it: each corner is turned over as much of its
// two runs as `reach` allows, half of each at the most, in `turns` pieces.
function bent(into, points, radius, { sides = 6, reach = Infinity, turns = 3 } = {}) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const path = [at[0]];
  const add = (p) => { if (p.distanceTo(path[path.length - 1]) > 1e-4) path.push(p); };
  for (let i = 1; i < at.length - 1; i += 1) {
    const [from, to] = [at[i - 1], at[i + 1]].map((q) => {
      const run = q.clone().sub(at[i]);
      return run.setLength(Math.min(reach, run.length() / 2)).add(at[i]);
    });
    const curve = new THREE.QuadraticBezierCurve3(from, at[i], to);
    for (let k = 0; k <= turns; k += 1) add(curve.getPoint(k / turns));
  }
  add(at[at.length - 1]);
  const along = (i) => path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
  const side = new THREE.Vector3(...(Math.abs(along(0).y) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const rings = path.map((p, i) => {
    const way = along(i);
    side.addScaledVector(way, -side.dot(way)).normalize();
    const up = way.clone().cross(side);
    return Array.from({ length: sides }, (_, k) => {
      const n = side.clone().multiplyScalar(Math.cos((k / sides) * TAU)).addScaledVector(up, Math.sin((k / sides) * TAU));
      return { n: n.toArray(), p: p.clone().addScaledVector(n, radius).toArray() };
    });
  });
  for (let i = 1; i < rings.length; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const j = (k + 1) % sides;
      const four = [rings[i - 1][k], rings[i][k], rings[i][j], rings[i - 1][j]];
      quad(into, four.map((c) => c.p), unit([0, 1, 2].map((d) => four[0].n[d] + four[3].n[d])), undefined, four.map((c) => c.n));
    }
  }
}

// A thin shelf `w` by `d` and `h` thick about [x, y, z], its corners and its upper edge rounded.
function slab(into, w, h, d, x, y, z) {
  const ring = (inset) => rounded(x, z, w - 2 * inset, d - 2 * inset, 0.03 - inset, 2);
  const roll = Math.min(0.012, h * 0.45);
  skin(into, [[ring(0), y - h / 2, 0], [ring(0), y + h / 2 - roll, 0], [ring(roll), y + h / 2, FRONT]], (a, b, up) => [a, up, b]);
  plate(into, ring(roll), y + h / 2, 1);
  plate(into, ring(0), y - h / 2, -1);
}

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...(shape.attributes.uv?.array ?? new Float32Array(shape.attributes.position.count * 2)));
  shape.dispose();
  geometry.dispose();
}

// A flat sheet: the outline [[a, b], ...] with holes cut out of it, each point put in the room by
// `place(a, b)`, facing `normal`.
function sheet(into, outline, holes, place, normal) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const flat = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]);
    const tri = flat.map(([a, b]) => place(a, b));
    const e1 = tri[1].map((v, d) => v - tri[0][d]);
    const e2 = tri[2].map((v, d) => v - tri[0][d]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = n[0] * normal[0] + n[1] * normal[1] + n[2] * normal[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...normal);
      into.uv.push(flat[k][0], flat[k][1]);
    }
  }
  geometry.dispose();
}

// The edge of a run of points swept from d0 to d1, placed by `at(a, y, d)`, facing out from the run's
// middle: the outer edge of a frame standing proud of a wall.
function edge(into, outline, at, d0, d1) {
  const ca = outline.reduce((sum, [a]) => sum + a, 0) / outline.length;
  const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
  const middle = at(ca, cy, 0);
  for (let i = 0; i < outline.length; i += 1) {
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[(i + 1) % outline.length];
    const out = unit(at((a0 + a1) / 2, (y0 + y1) / 2, 0).map((v, k) => v - middle[k]));
    quad(into, [at(a0, y0, d0), at(a1, y1, d0), at(a1, y1, d1), at(a0, y0, d1)], out);
  }
}

// A prism standing on a plan outline [[x, z], ...] from y0 to y1: its sides facing out, its top, and
// its underside if asked.
function prism(into, outline, y0, y1, { top = true, bottom = false } = {}) {
  const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const cz = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  for (let i = 0; i < outline.length; i += 1) {
    const [x0, z0] = outline[i];
    const [x1, z1] = outline[(i + 1) % outline.length];
    const out = unit([(x0 + x1) / 2 - cx, 0, (z0 + z1) / 2 - cz]);
    quad(into, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], out);
  }
  if (top) plate(into, outline, y1, 1);
  if (bottom) plate(into, outline, y0, -1);
}

// Points spaced about `step` apart round a closed run of points.
function around(outline, step) {
  const lengths = outline.map((p, i) => Math.hypot(outline[(i + 1) % outline.length][0] - p[0], outline[(i + 1) % outline.length][1] - p[1]));
  const total = lengths.reduce((sum, l) => sum + l, 0);
  const count = Math.max(4, Math.round(total / step));
  const points = [];
  let i = 0;
  let run = 0;
  for (let k = 0; k < count; k += 1) {
    const want = (k / count) * total;
    while (i < lengths.length - 1 && run + lengths[i] < want) {
      run += lengths[i];
      i += 1;
    }
    const f = (want - run) / (lengths[i] || 1);
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[(i + 1) % outline.length];
    points.push([a0 + (a1 - a0) * f, y0 + (y1 - y0) * f]);
  }
  return points;
}

// A soft pack, the kit's strapped bag packed full: its label sewn on, a pull tab over it, and on each
// strap a moulded buckle, rounded off all round, its bar across the dark slot.
function fullPack(bins, c, size, facing) {
  const [w, h] = size;
  const on = fullBag(bins.bagCloth, bins.strap, c, size, facing);
  for (const x of [-0.28 * w, 0.28 * w]) {
    const place = on(x, -h * 0.21);
    boss(bins.hardware, [0, 0, 0.06, 0.044, 0.012], 0.003, 0.013, place, { roll: 0.006, steps: 3 });
    sheet(bins.dark, rounded(0, 0, 0.042, 0.026, 0.006, 2), [], (p, q) => place(p, q, 0.0134), facing);
    boss(bins.hardware, [0, 0, 0.044, 0.009, 0.004], 0.0125, 0.0165, place, { roll: 0.004, steps: 1 });
  }
  const label = on(0, h * 0.12);
  boss(bins.hardware, [0, 0, w * 0.28, h * 0.176, 0.01], -0.004, 0.003, label, { roll: 0.002 });
  for (const q of [-0.02, 0.03]) sheet(bins.frame, rounded(0, h * q, w * 0.21, h * 0.018, 0.003, 1), [], (a, b) => label(a, b, 0.0036), facing);
  boss(bins.strap, [0, 0, 0.062, 0.024, 0.008], 0, 0.009, on(0, h * 0.3), { roll: 0.005 });
}

// The same pack for the crew quarters, where a dozen hang: the same shape and fittings in fewer turns.
function pack(bins, c, size, facing) {
  const [w, h] = size;
  const on = fullBag(bins.bagCloth, bins.strap, c, size, facing, { round: 20, over: 6, domes: [1, 0.96, 0.84, 0.52], lift: 0.008 });
  for (const x of [-0.28 * w, 0.28 * w]) {
    const place = on(x, -h * 0.21);
    boss(bins.hardware, [0, 0, 0.06, 0.044, 0.01], 0.004, 0.013, place, { roll: 0.009, steps: 1 });
    sheet(bins.dark, rounded(0, 0, 0.036, 0.016, 0.005, 1), [], (p, q) => place(p, q, 0.0134), facing);
  }
  const label = on(0, h * 0.12);
  boss(bins.hardware, [0, 0, w * 0.28, h * 0.176, 0.01], -0.004, 0.003, label, { roll: 0.007, steps: 1 });
  for (const q of [-0.02, 0.03]) quad(bins.frame, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => label(i * w * 0.1, h * q + j * h * 0.009, 0.0036)), facing);
  boss(bins.strap, [0, 0, 0.062, 0.024, 0.008], 0, 0.009, on(0, h * 0.3), { roll: 0.009, steps: 1 });
}

// A small domed screw head on a wall about [a, y], its foot `d` out of it.
function stud(into, [a, y], d, at) {
  const ring = (r) => circle([a, y], r, 10);
  skin(into, [[ring(0.0115), d, 0.2], [ring(0.0095), d + 0.0035, FRONT * 0.5], [ring(0.005), d + 0.0055, FRONT * 0.8]], at);
  sheet(into, ring(0.005), [], (p, q) => at(p, q, d + 0.0055), unit(at(0, 0, 1).map((v, k) => v - at(0, 0, 0)[k])));
}

// A flat panel `w` by `h` whose face is drawn on a canvas and lit like the wall it hangs on (a sign
// glows): a label board, a decal, a tower's face.
function decal(parent, w, h, draw, { at, rx = 0, ry = 0, ppm = 300, transparent = false, name = '' }) {
  const material = painted(draw, [Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm))], { rough: 0.6, metal: 0.05 });
  material.map.wrapS = material.map.wrapT = THREE.ClampToEdgeWrapping;
  if (transparent) {
    material.transparent = true;
    material.depthWrite = false;
  }
  const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  made.position.set(...at);
  made.rotation.set(rx, ry, 0);
  made.name = name;
  parent.add(made);
  return made;
}

// A rectangular ceiling lamp in its white frame (24), `w` by `d` about [x, z] under the ceiling y: the
// moulded frame, its outer side rolled round into its face and the face over into the opening, the lit
// panel set up in it, and the white bars across the panel. Its corners turn in `steps`.
function ceilingLamp(bins, x, z, y, [w, d] = [1.0, 0.34], steps = 3) {
  const ring = (inset) => rounded(x, z, w - 2 * inset, d - 2 * inset, 0.06 - inset, steps);
  const inner = rounded(x, z, w - 0.14, d - 0.12, 0.028, steps);
  const down = (a, b, depth) => [a, y - depth, b];
  skin(bins.lampFrame, [
    [ring(0), 0, 0], [ring(0), 0.017, 0], [ring(0.006), 0.031, PI / 4], [ring(0.02), 0.037, FRONT],
    [inner, 0.037, FRONT], [inner, 0.006, PI],
  ], down);
  plate(bins.tubeLamp, inner, y - 0.018, -1);
  // Each bar an arch across, its ends in the frame.
  const arch = [[-0.014, 0.013, PI], [-0.014, 0.024, PI], [-0.007, 0.033, FRONT * 1.2], [0.007, 0.033, FRONT * 0.8], [0.014, 0.024, 0], [0.014, 0.013, 0]];
  for (const f of [-0.15, 0.15]) {
    for (let k = 1; k < arch.length; k += 1) {
      const [p, q] = [arch[k - 1], arch[k]];
      const [np, nq] = [p, q].map(([, , t]) => [Math.cos(t), -Math.sin(t), 0]);
      const [z0, z1] = [z - d / 2 + 0.055, z + d / 2 - 0.055];
      const at = ([a, depth], b) => down(x + f * w + a, b, depth);
      quad(bins.lampFrame, [at(p, z0), at(p, z1), at(q, z1), at(q, z0)], unit([np[0] + nq[0], np[1] + nq[1], 0]), undefined, [np, np, nq, nq]);
    }
  }
}

///////////////
// The cryo-lab
///////////////

// A recess's outline in the aft wall, [a, y] along it, grown `grow` all round: the opening, and its
// black frame's outside.
const recessHole = (r, grow = 0) => rounded(r.at[0], r.at[1] + r.tall / 2, r.wide + 2 * grow, r.tall + 2 * grow, RECESS.corner + grow, 10);

// The floor and ceiling in white tile, the four walls: the recesses cut in the aft wall, the window
// bay's outline in the fore wall, the round hatchways in the end walls with their black bolted rims;
// a dark skirting along the long walls.
function cryoShell(bins) {
  const { x, z } = CRYO;
  const box = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(bins.deckTile, box, Y0, 1);
  plate(bins.ceil, box, Y1, -1);
  wall(bins.tile, { across: 'z', at: AFT, from: x[0], to: x[1], low: Y0, high: Y1, facing: 1, holes: RECESSES.map((r) => recessHole(r)) });
  const bay = rounded((BAY.x[0] + BAY.x[1]) / 2, (BAY.y[0] + BAY.y[1]) / 2, BAY.x[1] - BAY.x[0], BAY.y[1] - BAY.y[0], 0.05, 2);
  wall(bins.tile, { across: 'z', at: FORE, from: x[0], to: x[1], low: Y0, high: Y1, facing: -1, holes: [bay] });
  for (const side of ['-x', '+x']) {
    const holes = OPENINGS.filter((o) => o.room === 'cryo' && o.wall === side).map((o) => openingHole(o));
    wall(bins.tile, { across: 'x', at: side === '-x' ? x[0] : x[1], from: z[0], to: z[1], low: Y0, high: Y1, facing: side === '-x' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === 'cryo')) roundRim(bins, o, 64);
  for (const [zz, s] of [[AFT, 1], [FORE, -1]]) {
    cube(bins.trim, x[1] - x[0], 0.035, 0.035, (x[0] + x[1]) / 2, Y0 + 0.018, zz + s * 0.012);
    for (const px of [x[0] + 0.25, x[1] - 0.25]) cube(bins.trim, 0.12, 2.4, 0.075, px, (Y0 + Y1) / 2, zz + s * 0.035);
  }
}

// The window bay (27): teal tile inside a thin white trim, two rounded-square windows in thick white
// frames, white bags and a labelled box strapped in a row over them, and a grey gas cylinder beside.
function windowBay(bins, zone) {
  const [a0, a1] = BAY.x;
  const [b0, b1] = BAY.y;
  const holes = PANES.map(({ a, y, w, h }) => rounded(a, y, w, h, 0.16, 8));
  wall(bins.tealTile, { across: 'z', at: FORE, from: a0, to: a1, low: b0, high: b1, facing: -1, holes });
  const bay = rounded((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0, b1 - b0, 0.05, 2);
  const trim = rounded((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0 + 0.1, b1 - b0 + 0.1, 0.1, 2);
  const { at } = onWall('cryo', '+z');
  band(bins.frame, bay, trim, (a, y) => at(a, y, 0.015), [0, 0, -1]);
  edge(bins.frame, trim, at, 0, 0.015);
  const panes = PANES.map(({ a, y, w, h }, i) => {
    const pane = roundWindow(zone, bin(), 'cryo', '+z', a, y, w, h, { r: 0.16, frame: 0.104, deep: 0.072, name: `endurance-hab-cryo-window${i + 1}` });
    frameRound(bins.frame, at, a, y, w, h, { r: 0.16, frame: 0.104, deep: 0.072, steps: 14 });
    for (const dx of [-0.32, 0, 0.32]) for (const dy of [-1, 1]) {
      stud(bins.hardware, [a + dx, y + dy * (h / 2 + 0.042)], 0.0295, at);
    }
    return pane;
  });
  for (const [x, y, w, h] of [[-13.15, 2.03, 0.46, 0.36], [-12.14, 2.08, 0.44, 0.36], [-10.94, 2.06, 0.47, 0.35]]) {
    fullPack(bins, [x, Y0 + y, FORE - 0.074], [w, h, 0.143], [0, 0, -1]);
  }
  // A steel case, its lid's face raised and a carrying bar across it, and a white one with its label.
  boss(bins.hardware, [-12.65, Y0 + 2.07, 0.52, 0.31, 0.034], 0, 0.1065, at, { roll: 0.02, steps: 3 });
  const front = (a, y, d) => at(a, y, 0.1065 + d);
  boss(bins.hardware, [-12.65, Y0 + 2.07, 0.44, 0.23, 0.024], -0.002, 0.006, front, { steps: 3 });
  bent(bins.cradle, [[-12.74, 0], [-12.74, 0.034], [-12.56, 0.034], [-12.56, 0]].map(([a, d]) => front(a, Y0 + 2.09, d)), 0.008, { reach: 0.02 });
  boss(bins.frame, [-11.52, Y0 + 2.00, 0.42, 0.28, 0.03], 0, 0.11, at, { roll: 0.018, steps: 3 });
  decal(zone, 0.36, 0.22, boxLabel, { at: [-11.52, Y0 + 2.00, FORE - 0.111], ry: PI, ppm: 500, name: 'endurance-hab-bay-label' });
  // The gas cylinder, upright in two brackets at the bay's end: its valve, its handle, its label.
  const [gx, gz] = [-10.38, FORE - 0.11];
  put(bins.door, new THREE.CylinderGeometry(0.085, 0.085, 0.62, 20, 1, true), [gx, Y0 + 0.88, gz]);
  put(bins.door, new THREE.SphereGeometry(0.085, 20, 4, 0, TAU, 0, PI / 2), [gx, Y0 + 1.19, gz]);
  put(bins.door, new THREE.SphereGeometry(0.085, 20, 4, 0, TAU, PI / 2, PI / 2), [gx, Y0 + 0.57, gz]);
  turned(bins.steel, [gx, gz], [[0.026, Y0 + 1.26, 0], [0.022, Y0 + 1.354, 0], [0.018, Y0 + 1.36, FRONT]], 14);
  rod(bins.steel, [gx - 0.07, Y0 + 1.33, gz], [gx + 0.07, Y0 + 1.33, gz], 0.012, 10);
  for (const y of [Y0 + 0.66, Y0 + 1.11]) {
    cube(bins.gasket, 0.238, 0.045, 0.044, gx, y, FORE - 0.029);
    put(bins.hardware, new THREE.CylinderGeometry(0.089, 0.089, 0.029, 24, 1, true), [gx, y, gz]);
  }
  decal(zone, 0.12, 0.2, cylinderLabel, { at: [gx, Y0 + 0.89, gz - 0.089], ry: PI, ppm: 600, name: 'endurance-hab-cylinder-label' });
  boss(bins.hardware, [-10.7, Y0 + 0.87, 0.26, 0.42, 0.022], 0, 0.046, at, { roll: 0.009, steps: 3 });
  decal(zone, 0.19, 0.34, labelBoard, { at: [-10.7, Y0 + 0.87, FORE - 0.047], ry: PI, ppm: 500, name: 'endurance-hab-window-board' });
  return panes;
}

// One recess in the aft wall (24): its black bolted frame standing proud of the tile, the black
// carried a little way in, the navy padded lining back to its back wall, and the bolts round it.
function recess(bins, r, deep) {
  const { at } = onWall('cryo', '-z');
  const hole = (grow) => recessHole(r, grow);
  const { frame, proud, black } = RECESS;
  skin(bins.rim, [[hole(0.013), proud, FRONT], [hole(0), proud - 0.013, PI], [hole(0), -black, PI]], at);
  skin(bins.gasket, [[hole(0.013), proud, FRONT], [hole(frame - 0.024), proud, FRONT]], at);
  skin(bins.rim, [[hole(frame - 0.024), proud, FRONT], [hole(frame), proud - 0.022, 0], [hole(frame), 0, 0]], at);
  skin(bins.navy, [[hole(0), -black, PI], [hole(0), -deep, PI]], at);
  sheet(bins.navy, hole(0), [], (a, y) => at(a, y, -deep), [0, 0, 1]);
  slab(bins.hardware, r.wide - 0.4, 0.012, deep - 0.05, r.at[0], r.at[1] + 0.016, AFT - deep / 2);
  for (const [a, y] of around(recessHole(r, RECESS.frame / 2), RECESS.bolts)) {
    sheet(bins.hardware, [0, 1, 2, 3, 4, 5].map((k) => [a + 0.013 * Math.sin(k * PI / 3), y + 0.013 * Math.cos(k * PI / 3)]), [], (p, q) => at(p, q, RECESS.proud + 0.007), [0, 0, 1]);
    put(bins.bolt, new THREE.CylinderGeometry(0.013, 0.016, 0.007, 6, 1, true), at(a, y, RECESS.proud + 0.0035), [PI / 2, 0, 0]);
  }
}

// An equipment tower at the back of a recess (24, 25): a steel column with its face of labels, tags
// and outlets; two drip pumps with their small screens on a pole beside it; a hose looped off a hook;
// a dial on the lining.
function tower(bins, zone, r, deep, side, n) {
  const back = AFT - deep;
  const x = r.at[0] + side * 0.34;
  const y0 = r.at[1];
  cube(bins.hardware, 0.42, 1.63, 0.11, x, y0 + 0.925, back + 0.076, ['-w']);
  for (const s of [-1, 1]) boss(bins.frame, [x + s * 0.205, y0 + 0.925, 0.015, 1.62, 0.005], back + 0.112, back + 0.1475, FLAT, { roll: 0.005, steps: 1 });
  decal(zone, 0.39, 1.58, towerFace, { at: [x, y0 + 0.925, back + 0.133], ppm: 350, name: `endurance-hab-tower${n}` });
  const px = x - side * 0.42;
  bent(bins.hardware, [[px, y0 + 0.28, back + 0.29], [px, y0 + 1.49, back + 0.29], [x, y0 + 1.49, back + 0.15]], 0.014, { sides: 10, reach: 0.06, turns: 4 });
  for (const y of [y0 + 0.92, y0 + 1.24]) {
    const pump = px - side * 0.066;
    boss(bins.trim, [pump, y, 0.12, 0.225, 0.022], back + 0.25, back + 0.33, FLAT, { roll: 0.013, steps: 3 });
    boss(bins.gasket, [pump, y + 0.025, 0.089, 0.14, 0.01], back + 0.33, back + 0.3375, FLAT, { roll: 0.009 });
    sign(zone, 0.069, 0.108, pumpScreen, { x: pump, y: y + 0.027, z: back + 0.339, ppm: 800, fog: false });
    boss(bins.frame, [pump, y - 0.071, 0.04, 0.016, 0.005], back + 0.329, back + 0.338, FLAT, { roll: 0.009, steps: 1 });
    cube(bins.hardware, 0.049, 0.025, 0.04, px - side * 0.02, y, back + 0.27);
    bent(bins.rail, [[pump, y - 0.105, back + 0.32], [pump, y - 0.23, back + 0.32], [pump + side * 0.02, y - 0.25, back + 0.27]], 0.006, { turns: 2 });
  }
  for (let k = 0; k < 3; k += 1) {
    const portX = x + (k - 1) * 0.098;
    put(bins.hardware, new THREE.CylinderGeometry(0.021, 0.027, 0.065, 12), [portX, y0 + 1.43, back + 0.163], [PI / 2, 0, 0]);
    bent(bins.hose, [[portX, y0 + 1.42, back + 0.194], [portX, y0 + 1.34, back + 0.245], [portX - side * 0.03, y0 + 1.22, back + 0.258], [x + side * 0.05, y0 + 1.15, back + 0.234]], 0.008, { turns: 2 });
  }
  const coil = x - side * 0.87;
  bent(bins.hose, [[coil, y0 + 1.41, back + 0.07], [coil - side * 0.077, y0 + 1.16, back + 0.13], [coil - side * 0.05, y0 + 0.93, back + 0.174], [coil + side * 0.04, y0 + 0.91, back + 0.17], [coil + side * 0.105, y0 + 1.12, back + 0.12], [coil + side * 0.075, y0 + 1.33, back + 0.05]], 0.014, { turns: 2 });
  boss(bins.frame, [x + side * 0.32, y0 + 1.22, 0.14, 0.14, 0.02], back, back + 0.0365, FLAT, { roll: 0.007, steps: 3 });
  decal(zone, 0.11, 0.11, dial, { at: [x + side * 0.32, y0 + 1.22, back + 0.038], ppm: 600, name: `endurance-hab-dial${n}` });
}

// The middle recess (24): the grey pressure door at its back in a grey surround standing out from it,
// its round porthole in a white ring and its decals, latches and handle; a fold-down seat either side
// on its grey post with a back bar over it; the stool before the door.
function pressureDoor(bins, zone, r, deep, glass) {
  const back = AFT - deep;
  const cx = r.at[0];
  const cy = r.at[1] + PDOOR.sill + PDOOR.tall / 2;
  const leaf = rounded(cx, cy, PDOOR.wide, PDOOR.tall, PDOOR.corner, 8);
  const surround = (grow) => rounded(cx, cy, PDOOR.wide + 2 * grow, PDOOR.tall + 2 * grow, PDOOR.corner + grow, 8);
  const gasket = surround(0.016);
  const ring = surround(PDOOR.ring);
  const at = (a, y, d = 0) => [a, y, back + d];
  sheet(bins.door, leaf, [], (a, y) => at(a, y, 0.02), [0, 0, 1]);
  const face = 0.02 + PDOOR.stand;
  skin(bins.trim, [[gasket, face - 0.014, PI], [surround(0.03), face, FRONT], [surround(PDOOR.ring - 0.024), face, FRONT], [ring, face - 0.024, 0]], at);
  band(bins.gasket, surround(0), gasket, (a, y) => at(a, y, face - 0.016), [0, 0, 1]);
  edge(bins.door, ring, at, 0, face - 0.024);
  reveal(bins.door, gasket, (a, y, d) => at(a, y, face - 0.014 - d), PDOOR.stand - 0.014, [cx, cy]);
  const py = cy + 0.005;
  for (const [r, lip, d, material] of [[0.195, 0.027, 0.046, 'trim'], [0.174, 0.017, 0.07, 'hardware']]) {
    put(bins[material], new THREE.TorusGeometry(r, lip, lip > 0.02 ? 6 : 4, 32), [cx, py, back + d]);
  }
  band(bins.gasket, circle([cx, py], 0.153, 32), circle([cx, py], 0.168, 32), (a, y) => at(a, y, 0.077), [0, 0, 1]);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(PDOOR.port, 32), glass);
  pane.position.set(cx, py, back + 0.055);
  pane.name = 'endurance-hab-door-porthole';
  zone.add(pane);
  decal(zone, PDOOR.wide - 0.04, PDOOR.tall - 0.04, doorFace, { at: [cx, cy, back + 0.022], ppm: 300, transparent: true, name: 'endurance-hab-door' });
  for (const s of [-1, 1]) {
    boss(bins.hardware, [cx + s * 0.29, cy + 0.54, 0.09, 0.09, 0.016], back + 0.021, back + 0.037, FLAT, { steps: 3 });
    boss(bins.dark, [cx + s * 0.29, cy + 0.545, 0.06, 0.061, 0.01], back + 0.036, back + 0.041, FLAT, { roll: 0.002 });
    bent(bins.hardware, [[cx + s * 0.34, cy - s * 0.13, back + 0.034], [cx + s * 0.34, cy - s * 0.13, back + 0.07], [cx + s * 0.24, cy - s * 0.25, back + 0.07], [cx + s * 0.24, cy - s * 0.25, back + 0.033]], 0.011, { reach: 0.02, turns: 2 });
  }
  for (const s of [-1, 1]) {
    const px = cx + s * 0.81;
    boss(bins.hardware, [px, r.at[1] + 0.95, 0.044, 1.46, 0.012], back + 0.116, back + 0.184, FLAT, { roll: 0.012, steps: 1 });
    slab(bins.frame, 0.25, 0.034, 0.34, cx + s * 0.7, r.at[1] + 0.59, back + 0.25);
    slab(bins.trim, 0.24, 0.013, 0.32, cx + s * 0.7, r.at[1] + 0.613, back + 0.252);
    slab(bins.hardware, 0.22, 0.025, 0.23, cx + s * 0.71, r.at[1] + 0.85, back + 0.19);
    slab(bins.hardware, 0.2, 0.025, 0.2, cx + s * 0.72, r.at[1] + 1.39, back + 0.18);
    rod(bins.hardware, [px, r.at[1] + 0.42, back + 0.13], [px, r.at[1] + 0.58, back + 0.39], 0.012, 6);
  }
  const [sx, sz] = [cx + 0.12, AFT - 0.2];
  const floor = r.at[1];
  turned(bins.steel, [sx, sz], [[0.15, floor, 0], [0.147, floor + 0.012, FRONT / 2], [0.12, floor + 0.025, FRONT]], 28);
  put(bins.steel, new THREE.CylinderGeometry(0.026, 0.026, 0.44, 14, 1, true), [sx, floor + 0.245, sz]);
  turned(bins.blue, [sx, sz], [[0.16, floor + 0.465, 0], [0.16, floor + 0.494, 0], [0.148, floor + 0.515, FRONT]], 32);
  put(bins.rim, new THREE.CylinderGeometry(0.162, 0.162, 0.015, 32, 1, true), [sx, floor + 0.46, sz]);
}

// The fittings between and beside the recesses (24, 25): the switch panel over the grey label board,
// the small monitor on its arm, the yellow defibrillator in its holder.
function aftFittings(bins, zone) {
  const [r0, r1, r2] = RECESSES;
  const z = AFT;
  const px = (CRYO.x[0] + r0.at[0] - r0.wide / 2 - RECESS.frame) / 2 + 0.04;
  boss(bins.door, [px, Y0 + 1.62, 0.46, 0.3, 0.016], z, z + 0.025, FLAT, { steps: 3 });
  decal(zone, 0.44, 0.28, switchPanel, { at: [px, Y0 + 1.62, z + 0.026], ppm: 500, name: 'endurance-hab-switch-panel' });
  for (let i = 0; i < 4; i += 1) rod(bins.steel, [px - 0.12 + i * 0.07, Y0 + 1.6, z + 0.026], [px - 0.12 + i * 0.07, Y0 + 1.63, z + 0.05], 0.006, 4);
  boss(bins.door, [px, Y0 + 1.12, 0.4, 0.46, 0.016], z, z + 0.02, FLAT, { steps: 3 });
  decal(zone, 0.38, 0.44, labelBoard, { at: [px, Y0 + 1.12, z + 0.021], ppm: 500, name: 'endurance-hab-label-board' });
  const mx = (r0.at[0] + r1.at[0]) / 2;
  boss(bins.hardware, [mx, Y0 + 1.52, 0.09, 0.48, 0.02], z, z + 0.034, FLAT, { roll: 0.009, steps: 3 });
  bent(bins.hardware, [[mx, Y0 + 1.5, z + 0.025], [mx, Y0 + 1.53, z + 0.051], [mx, Y0 + 1.67, z + 0.062], [mx, Y0 + 1.8, z + 0.064]], 0.024, { sides: 12 });
  bent(bins.hose, [[mx - 0.12, Y0 + 1.78, z + 0.063], [mx - 0.135, Y0 + 1.62, z + 0.084], [mx - 0.035, Y0 + 1.58, z + 0.084], [mx, Y0 + 1.53, z + 0.035]], 0.008);
  boss(bins.trim, [mx, Y0 + 1.82, 0.365, 0.305, 0.028], z + 0.0565, z + 0.1095, FLAT, { roll: 0.014, steps: 3 });
  boss(bins.gasket, [mx, Y0 + 1.84, 0.318, 0.221, 0.012], z + 0.105, z + 0.1175, FLAT, { roll: 0.004, steps: 3 });
  sign(zone, 0.29, 0.194, monitorScreen, { x: mx, y: Y0 + 1.84, z: z + 0.12, ppm: 700, fog: false });
  for (let k = 0; k < 6; k += 1) cube(bins.hardware, 0.02, 0.011, 0.008, mx + (k - 2.5) * 0.048, Y0 + 1.691, z + 0.112, ['-w']);
  const dx = (r1.at[0] + r2.at[0]) / 2 + 0.05;
  boss(bins.rim, [dx, Y0 + 1.5, 0.27, 0.12, 0.028], z, z + 0.1, FLAT, { roll: 0.02, steps: 3 });
  boss(bins.rim, [dx, Y0 + 1.27, 0.27, 0.36, 0.02], z, z + 0.02, FLAT);
  boss(bins.yellow, [dx, Y0 + 1.25, 0.24, 0.3, 0.028], z + 0.02, z + 0.105, FLAT, { roll: 0.014, steps: 3 });
  for (let k = 0; k < 4; k += 1) cube(bins.hardware, 0.208, 0.006, 0.004, dx, Y0 + 1.467 + k * 0.021, z + 0.101);
  rod(bins.hardware, [dx - 0.085, Y0 + 1.388, z + 0.119], [dx + 0.085, Y0 + 1.388, z + 0.119], 0.014, 8);
  decal(zone, 0.22, 0.28, defibFace, { at: [dx, Y0 + 1.25, z + 0.106], ppm: 600, name: 'endurance-hab-defibrillator' });
}

// A bed's plan outline, [x, z], its head (toward the aft wall) chamfered, from the head to z1, shrunk
// by `inset` all round.
function bedOutline(b, z1, inset = 0) {
  const [x] = b.at;
  const w = b.half[0] - inset;
  const z0 = b.at[2] - b.half[1] + inset;
  const c = BED.chamfer;
  return [[x - w, z1], [x - w, z0 + c], [x - w + c, z0], [x + w - c, z0], [x + w, z0 + c], [x + w, z1]];
}

// One bed (24, 25, 26): the plinth of mesh set in under the body, a steel rail along each side of it,
// the white body with its top round the tub, the slot handle in its side; the tub's white walls and
// dark floor, the wet sheet in it with its beige strip, the steel cradle at its head; and on the foot
// deck the round canister and its cyan tag.
function bed(bins, zone, b, n) {
  const [x, , z] = b.at;
  const [hw, hl] = b.half;
  const foot = z + hl;
  const head = z - hl;
  const deck = foot - BED.deck;
  const y = (h) => Y0 + h;
  prism(bins.mesh, soften(bedOutline(b, foot - 0.07, 0.07), 0.05, 3), y(0), y(BED.plinth), { top: false });
  for (const s of [-1, 1]) {
    const runner = x + s * (hw - 0.047);
    for (const railY of [0.075, 0.145]) rod(bins.hardware, [runner, y(railY), head + 0.21], [runner, y(railY), foot - 0.12], 0.013, 10);
    for (const zz of [head + 0.23, z, foot - 0.13]) boss(bins.trim, [zz, y(0.102), 0.048, 0.187, 0.012], hw - 0.0945, hw - 0.0475, (a, h, d) => [x + s * d, h, a], { roll: 0.01, steps: 1 });
  }
  // The body, `inset` in from its outline: its foot rolled under, its sides, its upper edge rolled over.
  const body = (inset) => soften(bedOutline(b, foot - inset, inset), 0.09 - inset, 4);
  const [low, high, roll] = [BED.plinth + 0.045, BED.top - 0.034, 0.03];
  skin(bins.trim, [[body(0.03), y(low - 0.03), -FRONT], [body(0), y(low), 0]], LEVEL);
  skin(bins.frame, [
    [body(0), y(low), 0], [body(0), y(high), 0], [body(0.13 * roll), y(high + 0.017), FRONT / 3],
    [body(0.5 * roll), y(high + 0.0295), FRONT * 2 / 3], [body(roll), y(BED.top), FRONT],
  ], LEVEL);
  prism(bins.gasket, body(0.03), y(BED.plinth + 0.006), y(BED.plinth + 0.041), { top: false });
  // The tub let into its top, the edge rolled down into it.
  const well = (inset) => soften(bedOutline(b, deck - 0.026 - inset, BED.rim + inset), 0.09 - inset, 3);
  const [lip, tub] = [well(-0.008), well(0)];
  plate(bins.frame, body(roll), y(BED.top), 1, [lip]);
  skin(bins.frame, [[lip, y(BED.top), FRONT], [tub, y(BED.top - 0.012), PI]], LEVEL);
  plate(bins.gasket, tub, y(BED.top - 0.035), 1, [well(0.021)]);
  const cx = tub.reduce((sum, [px]) => sum + px, 0) / tub.length;
  const cz = tub.reduce((sum, [, pz]) => sum + pz, 0) / tub.length;
  for (let k = 0; k < tub.length; k += 1) {
    const [x0, z0] = tub[k];
    const [x1, z1] = tub[(k + 1) % tub.length];
    const toward = unit([cx - (x0 + x1) / 2, 0, cz - (z0 + z1) / 2]);
    quad(bins.hardware, [[x0, y(BED.floor), z0], [x1, y(BED.floor), z1], [x1, y(BED.top - 0.012), z1], [x0, y(BED.top - 0.012), z0]], toward);
  }
  plate(bins.mesh, tub, y(BED.floor), 1);
  const cut = head + 0.258;
  cube(bins.cushion, 0.48, 0.075, deck - cut - 0.12, x, y(BED.floor + 0.038), (cut + deck) / 2);
  sheetOver(bins.sheet, bins.strap, x, cut + 0.024, deck - 0.092, hw - BED.rim - 0.072);
  for (const s of [-1, 1]) {
    const railX = x + s * (hw - BED.rim - 0.04);
    bent(bins.cradle, [[railX - s * 0.12, y(0.608), cut - 0.107], [railX, y(0.655), cut + 0.07], [railX, y(0.655), deck - 0.082], [railX - s * 0.054, y(0.612), deck - 0.042]], 0.011, { reach: 0.05, turns: 2 });
    for (const zz of [cut + 0.09, cut + 0.7, deck - 0.09]) cube(bins.hardware, 0.048, 0.115, 0.035, railX + s * 0.024, y(0.584), zz);
    for (const zz of [z - 0.67, z + 0.42]) {
      grip(bins.trim, bins.gasket, bins.hardware, [zz, y(0.593), 0.29, 0.092, 0.022], (a, h, d) => [x + s * (hw + d), h, a], 3);
    }
  }
  cube(bins.frame, 0.53, 0.044, 0.052, x, y(0.702), cut + 0.21);
  for (const s of [-1, 1]) cube(bins.hardware, 0.025, 0.055, 0.08, x + s * 0.265, y(0.684), cut + 0.206);
  const [hx, hz] = [x + 0.12, head + 0.177];
  const top = y(BED.top);
  boss(bins.trim, [x, hz, 0.53, 0.148, 0.024], top - 0.0485, top + 0.0065, LEVEL, { roll: 0.01 });
  boss(bins.hardware, [x + 0.024, hz, 0.34, 0.126, 0.016], top + 0.004, top + 0.0245, LEVEL, { roll: 0.006 });
  turned(bins.cradle, [hx + 0.033, hz], [[0.078, top + 0.0125, 0.3], [0.066, top + 0.051, 0.5], [0.059, top + 0.0575, FRONT]]);
  disc(bins.dark, [hx + 0.033, hz], 0.048, top + 0.0585);
  boss(bins.hardware, [hx + 0.033, hz, 0.09, 0.022, 0.009], top + 0.0585, top + 0.0665, LEVEL, { roll: 0.008, steps: 1 });
  sign(zone, 0.097, 0.083, (pen, w, h) => display(pen, w, h, n), { x: hx - 0.128, y: y(BED.top + 0.025), z: hz, rx: -PI / 2, ppm: 870, fog: false });
  const canister = [x - 0.19, foot - 0.086];
  turned(bins.hardware, canister, [[0.076, top, 0.13], [0.0685, top + 0.064, 0.4], [0.061, top + 0.0705, FRONT]]);
  disc(bins.gasket, canister, 0.052, top + 0.0715);
  for (const dz of [-0.02, 0.02]) boss(bins.cradle, [canister[0], canister[1] + dz, 0.056, 0.008, 0.003], top + 0.072, top + 0.076, LEVEL, { roll: 0.004, steps: 1 });
}

// The wet clear sheet over a bed (26): a shallow mound in the tub from z0 to z1, `half` either side
// of x, softly creased so the light runs over it, and the beige strip along it.
function sheetOver(into, stripInto, x, z0, z1, half) {
  const [nu, nv] = [9, 16];
  const at = (u, v) => {
    const px = x + (u * 2 - 1) * half;
    const pz = z0 + v * (z1 - z0);
    const edge = Math.sin(PI * u) * Math.sin(PI * v);
    const crease = Math.sin(u * 13 + v * 9) * 0.011 + Math.cos(u * 8 - v * 21) * 0.008;
    const rise = Math.pow(Math.max(0, edge), 0.55) * (0.035 + crease);
    return [px, Y0 + BED.sheet + rise, pz];
  };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const [u0, u1, v0, v1] = [i / nu, (i + 1) / nu, j / nv, (j + 1) / nv];
      quad(into, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
  }
  const lift = (u, v) => {
    const [px, py, pz] = at(u, v);
    return [px, py + 0.006, pz];
  };
  for (let j = 0; j < nv; j += 1) {
    const [v0, v1] = [j / nv, (j + 1) / nv];
    quad(stripInto, [lift(3 / nu, v0), lift(4 / nu, v0), lift(4 / nu, v1), lift(3 / nu, v1)], [0, 1, 0]);
  }
}

// The opaque service lid pivots out over the rail. The head readout and liner stay with the bed.
function lid(zone, s, b, n) {
  const part = new THREE.Group();
  part.name = `pod${n}Lid`;
  zone.add(part);
  const [x, , z] = b.at;
  const [hw, hl] = b.half;
  const head = z - hl + 0.27;
  const foot = z + hl - BED.deck;
  hitBox(part, `endurance-hab-pod${n}-bed`, 2 * hw, BED.top, 2 * hl, x, Y0 + BED.top / 2, z);
  const hinge = new THREE.Group();
  hinge.name = `endurance-hab-pod${n}-hinge`;
  const pivot = [x - hw, Y0 + BED.top, 0];
  hinge.position.set(...pivot);
  part.add(hinge);
  const cap = bin();
  const fittings = bin();
  const slots = bin();
  const y0 = Y0 + BED.top;
  const y1 = y0 + BED.lid;
  const span = hw - 0.009;
  // Its shoulder keeps the slope the handles lie on, rolled over into the side below and the top.
  const ring = (inset) => rounded(x, (head + foot) / 2, 2 * (span - inset), foot - head - 2 * inset, 0.13 - inset, 6);
  const [base, crown] = [ring(0.006), ring(0.054)];
  const slope = Math.atan2(0.038, 0.052);
  skin(cap, [
    [base, y0 + 0.01, -FRONT / 2], [ring(0), y0 + 0.018, 0], [ring(0), y0 + 0.048, 0], [ring(0.0055), y0 + 0.0655, slope],
    [ring(0.0327), y0 + 0.1027, slope], [ring(0.041), y0 + 0.1082, 1.15], [crown, y1, FRONT],
  ], LEVEL);
  plate(slots, base, y0 + 0.011, -1);
  plate(cap, crown, y1, 1);
  for (const fz of [z - 0.41, z + 0.49]) {
    const c = [x + 0.035, fz];
    turned(fittings, c, [[0.072, y1, 0.5], [0.06, y1 + 0.0105, FRONT]]);
    disc(slots, c, 0.047, y1 + 0.0115);
    boss(fittings, [...c, 0.075, 0.016, 0.007], y1 + 0.0115, y1 + 0.0165, LEVEL, { roll: 0.005, steps: 1 });
  }
  for (const s of [-1, 1]) {
    for (const fz of [head + 0.246, foot - 0.18]) {
      const normal = unit([s * 0.052, 0.038, 0]);
      const up = unit([s * -0.038, 0.052, 0]);
      const middle = [x + s * (span - 0.0191), y0 + 0.0841, fz];
      grip(fittings, slots, fittings, [0, 0, 0.246, 0.036, 0.007], (a, b, d) => [0, 1, 2].map((k) => middle[k] + up[k] * b + normal[k] * d + (k === 2 ? a : 0)));
    }
    cube(fittings, 0.035, 0.025, 0.055, x + s * 0.23, y0 - 0.002, z);
  }
  for (const [into, material, name] of [[cap, s.enamel, 'lid'], [fittings, s.hardware, 'fittings'], [slots, s.gasket, 'slots']]) {
    into.position = into.position.map((v, k) => v - pivot[k % 3]);
    mesh(hinge, into, material, `endurance-hab-pod${n}-${name}`);
  }
  hitBox(hinge, `endurance-hab-pod${n}-reach`, 2 * span, BED.lid, foot - head, hw, BED.lid / 2, (head + foot) / 2);
  return hinge;
}

///////////////
// The crew quarters
///////////////

// The crew quarters have a pale ceiling liner and deck around the padded walls.
function bunkShell(bins) {
  const { x, z } = BUNKS;
  const box = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(bins.deckTile, box, Y0, 1);
  plate(bins.ceil, box, Y1, -1);
  const pane = rounded(COLUMN.z, COLUMN.ys[2], COLUMN.w, COLUMN.h, COLUMN.r);
  wall(bins.tealQuilt, { across: 'x', at: x[0], from: z[0], to: z[1], low: Y0, high: Y1, facing: 1, holes: OPENINGS.filter((o) => o.room === 'bunks').map((o) => openingHole(o)) });
  wall(bins.tealQuilt, { across: 'x', at: x[1], from: z[0], to: z[1], low: Y0, high: Y1, facing: -1, holes: [pane] });
  wall(bins.tealQuilt, { across: 'z', at: z[0], from: x[0], to: x[1], low: Y0, high: Y1, facing: 1 });
  wall(bins.tealQuilt, { across: 'z', at: z[1], from: x[0], to: x[1], low: Y0, high: Y1, facing: -1 });
  for (const pz of z) {
    cube(bins.trim, x[1] - x[0], 0.079, 0.031, (x[0] + x[1]) / 2, Y0 + 0.04, pz);
    cube(bins.trim, x[1] - x[0], 0.11, 0.035, (x[0] + x[1]) / 2, Y1 - 0.055, pz);
  }
  for (const o of OPENINGS.filter((entry) => entry.room === 'bunks')) roundRim(bins, o);
}

// The column of three panels on the far wall: the window at the top; under it two hatch covers,
// each a dark panel in the same thick white frame crossed corner to corner by a blue bar on two steel
// bosses, small label plates by it; and the blue hose running down beside them.
function column(bins, zone) {
  const { at } = onWall('bunks', '+x');
  const pane = roundWindow(zone, bin(), 'bunks', '+x', COLUMN.z, COLUMN.ys[2], COLUMN.w, COLUMN.h, { r: COLUMN.r, frame: COLUMN.frame, name: 'endurance-hab-bunks-window' });
  frameRound(bins.frame, at, COLUMN.z, COLUMN.ys[2], COLUMN.w, COLUMN.h, { r: COLUMN.r, frame: COLUMN.frame, deep: 0.12 });
  for (const y of COLUMN.ys.slice(0, 2)) {
    const inner = rounded(COLUMN.z, y, COLUMN.w, COLUMN.h, COLUMN.r, 6);
    frameRound(bins.frame, at, COLUMN.z, y, COLUMN.w, COLUMN.h, { r: COLUMN.r, frame: COLUMN.frame, deep: 0.025 });
    sheet(bins.cover, inner, [], (a, b) => at(a, b, 0.01), [-1, 0, 0]);
    const lo = at(COLUMN.z + COLUMN.w / 2 - 0.08, y - COLUMN.h / 2 + 0.08, 0.035);
    const hi = at(COLUMN.z - COLUMN.w / 2 + 0.08, y + COLUMN.h / 2 - 0.08, 0.035);
    rod(bins.barBlue, lo, hi, 0.016, 6);
    for (const p of [lo, hi]) put(bins.steel, new THREE.CylinderGeometry(0.021, 0.026, 0.03, 18), [p[0] + 0.005, p[1], p[2]], [0, 0, PI / 2]);
    const plateAt = at(COLUMN.z - 0.025, y + COLUMN.h / 2 - 0.043, 0.017);
    decal(zone, 0.185, 0.04, boxLabel, { at: plateAt, ry: -PI / 2, ppm: 720, name: 'endurance-hab-access-plate' });
    rod(bins.hardware, at(COLUMN.z - 0.084, y - COLUMN.h / 2 + 0.046, 0.027), at(COLUMN.z + 0.075, y - COLUMN.h / 2 + 0.046, 0.027), 0.009, 6);
  }
  pipe(bins.barBlue, [[BUNKS.x[1] - 0.02, Y0 + 2.1, COLUMN.z + 0.42], [BUNKS.x[1] - 0.04, Y0 + 1.4, COLUMN.z + 0.4], [BUNKS.x[1] - 0.03, Y0 + 0.6, COLUMN.z + 0.44], [BUNKS.x[1] - 0.06, Y0 + 0.05, COLUMN.z + 0.5]], 0.012, 10);
  return pane;
}

// Keep the stowage in the existing wall envelopes, with open space beside the berth.
function bunkStowage(bins, zone) {
  const xw = BUNKS.x[1];
  rod(bins.hardware, [xw - 0.021, Y0 + 0.6, 1.66], [xw - 0.021, Y0 + 2.17, 1.66], 0.012, 6);
  for (const [y, w, h] of [[0.88, 0.56, 0.43], [1.44, 0.58, 0.47], [1.97, 0.47, 0.32]]) {
    pack(bins, [xw - 0.055, Y0 + y, 1.35], [w, h, 0.102], [-1, 0, 0]);
  }
  pack(bins, [xw - 0.055, Y0 + 1.91, 3.29], [0.56, 0.35, 0.102], [-1, 0, 0]);
  const [s0, s1] = BUNK_STORE.x;
  const shelf = (s0 + s1) / 2;
  const face = AFT + BUNK_STORE.deep - 0.075;
  cube(bins.trim, s1 - s0 - 0.16, 0.07, 0.427, shelf, Y0 + 0.083, AFT + 0.215);
  rod(bins.hardware, [s0 + 0.23, Y0 + 0.36, face], [s1 - 0.23, Y0 + 0.36, face], 0.019, 8);
  for (const [x, w] of [[s0 + 0.47, 0.68], [s0 + 1.23, 0.72]]) {
    pack(bins, [x, Y0 + 0.36, AFT + 0.224], [w, 0.46, 0.39], [0, 0, 1]);
  }
  for (const [i, x] of [s1 - 1.02, s1 - 0.43].entries()) {
    put(bins.trim, roundedBox(0.54, 0.51, 0.386, 0.035, 2), [x, Y0 + 0.374, face - 0.194]);
    const front = (inset) => rounded(x, Y0 + 0.374, 0.49 - 2 * inset, 0.457 - 2 * inset, 0.05 - inset, 3);
    skin(bins.frame, [[front(0), face - 0.002, 0], [front(0.008), face + 0.012, FRONT]], (a, y, d) => [a, y, d]);
    sheet(bins.frame, front(0.008), [], (a, y) => [a, y, face + 0.012], [0, 0, 1]);
    sheet(bins.gasket, rounded(x, Y0 + 0.445, 0.16, 0.039, 0.017, 3), [], (a, y) => [a, y, face + 0.0135], [0, 0, 1]);
    rod(bins.hardware, [x - 0.065, Y0 + 0.451, face + 0.025], [x + 0.065, Y0 + 0.451, face + 0.025], 0.009, 6);
    decal(zone, 0.19, 0.046, (pen, w, h) => storeLabel(pen, w, h, i), { at: [x, Y0 + 0.31, face + 0.014], ppm: 700, name: 'endurance-hab-berth-bin-label' });
  }
  for (const [x, y, w] of [[s0 + 0.41, 1.58, 0.53], [s0 + 1.04, 1.58, 0.57], [s1 - 0.5, 1.91, 0.52]]) {
    pack(bins, [x, Y0 + y, AFT + 0.076], [w, 0.38, 0.14], [0, 0, 1]);
  }
  for (const z of [1.55, 4.85]) {
    pack(bins, [BUNKS.x[0] + 0.077, Y0 + 1.55, z], [0.49, 0.48, 0.136], [1, 0, 0]);
  }
}

// The bunk in its alcove: the quilted wall at its back, the steel shelf on its legs with its lip,
// the mattress and the rumpled bedding and pillow on it, a duffel under it; at its end the white-tiled
// post with three reels, the gauge plate under them and the grab-rail ladder.
function bunk(bins, zone) {
  const { x1, front, wall: back, post, shelf } = BUNK;
  const [b0, b1] = [back - 0.06, back];
  wall(bins.tealQuilt, { across: 'z', at: b0, from: post[0], to: x1, low: Y0, high: Y1, facing: -1 });
  wall(bins.tealQuilt, { across: 'z', at: b1, from: post[0], to: x1, low: Y0, high: Y1, facing: 1 });
  const [p0, p1] = post;
  const pz0 = front + 0.17;
  cube(bins.trim, p1 - p0, Y1 - Y0, b1 - pz0, (p0 + p1) / 2, (Y0 + Y1) / 2, (pz0 + b1) / 2, ['+w']);
  const [s0, s1] = [p1, x1];
  const [sz0, sz1] = [front + 0.03, b0];
  cube(bins.trim, s1 - s0, 0.11, sz1 - sz0, (s0 + s1) / 2, shelf - 0.055, (sz0 + sz1) / 2);
  for (const lx of [s0 + 0.08, s1 - 0.1]) cube(bins.hardware, 0.055, shelf - Y0 - 0.10, 0.07, lx, (Y0 + shelf - 0.10) / 2, sz0 + 0.046);
  const mattress = rounded((s0 + s1) / 2, (sz0 + sz1) / 2, s1 - s0 - 0.07, sz1 - sz0 - 0.039, 0.095);
  const crown = rounded((s0 + s1) / 2, (sz0 + sz1) / 2, s1 - s0 - 0.12, sz1 - sz0 - 0.089, 0.07);
  skin(bins.bedding, [[mattress, shelf, 0], [mattress, shelf + 0.072, 0], [mattress.map((p, i) => p.map((v, d) => v + (crown[i][d] - v) * 0.3)), shelf + 0.093, FRONT / 2], [crown, shelf + 0.102, FRONT]], (a, c, up) => [a, up, c]);
  plate(bins.bedding, crown, shelf + 0.102, 1);
  rod(bins.hardware, [s0 + 0.12, shelf + 0.095, sz0 + 0.015], [s1 - 0.17, shelf + 0.095, sz0 + 0.015], 0.019, 8);
  // The bedding, rumpled: a fixed scatter of folds over the mattress, and the pillow at the wall end.
  const [nu, nv] = [26, 11];
  const fold = (u, v) => {
    const px = s0 + 0.03 + u * (s1 - s0 - 0.36);
    const pz = sz0 + 0.02 + v * (sz1 - sz0 - 0.04);
    const rise = Math.min(1, v * 6, (1 - v) * 6, u * 8);
    return [px, shelf + 0.11 + ease(rise) * (0.03 + 0.012 * Math.sin(u * 17 + v * 6) + 0.012 * Math.sin(u * 9 - v * 8) + 0.02 * Math.sin(u * 12 + v * 5) ** 2), pz];
  };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) quad(bins.blanket, [fold(i / nu, j / nv), fold((i + 1) / nu, j / nv), fold((i + 1) / nu, (j + 1) / nv), fold(i / nu, (j + 1) / nv)], [0, 1, 0]);
  }
  put(bins.bedding, new THREE.SphereGeometry(1, 24, 14), [s1 - 0.224, shelf + 0.119, (sz0 + sz1) / 2], [0, 0.1, 0], [0.188, 0.068, 0.275]);
  pack(bins, [(s0 + s1) / 2 + 0.2, Y0 + 0.18, (sz0 + sz1) / 2 + 0.05], [0.7, 0.34, 0.35], [0, 0, -1]);
  cube(bins.gasket, s1 - s0, shelf - Y0 - 0.1, 0.02, (s0 + s1) / 2, (Y0 + shelf - 0.1) / 2, b0 - 0.012);
  put(bins.hardware, roundedBox(0.4, 0.057, 0.082, 0.014, 1), [s1 - 0.36, Y0 + 1.49, b0 - 0.04]);
  cube(bins.tubeLamp, 0.34, 0.018, 0.042, s1 - 0.36, Y0 + 1.478, b0 - 0.082);
  const face = p0;
  const rz = pz0 + 0.17;
  for (const y of [Y0 + 0.72, Y0 + 0.98, Y0 + 1.24]) {
    put(bins.frame, new THREE.LatheGeometry([[0.11, -0.045], [0.11, 0.031], [0.106, 0.041], [0.096, 0.045], [0, 0.045]].map(([a, d]) => new THREE.Vector2(a, d)), 26), [face - 0.045, y, rz], [0, 0, PI / 2]);
    put(bins.steel, new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), [face - 0.05, y, rz], [0, 0, PI / 2]);
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * PI;
      block(bins.dark, [face - 0.092, y, rz], [[0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)], [1, 0, 0]], [0.09, 0.007, 0.003]);
    }
  }
  cube(bins.frame, 0.015, 0.3, 0.26, face - 0.0075, Y0 + 0.38, rz);
  decal(zone, 0.24, 0.28, gaugePlate, { at: [face - 0.016, Y0 + 0.38, rz], ry: -PI / 2, ppm: 500, name: 'endurance-hab-bunk-gauge' });
  const lz = [b1 - 0.22, b1 - 0.04];
  for (const rail of lz) rod(bins.steel, [face - 0.04, Y0 + 0.12, rail], [face - 0.04, Y1 - 0.1, rail], 0.014, 6);
  for (let y = Y0 + 0.35; y < Y1 - 0.2; y += 0.3) {
    rod(bins.steel, [face - 0.04, y, lz[0]], [face - 0.04, y, lz[1]], 0.011, 8);
    for (const rail of lz) rod(bins.steel, [face, y, rail], [face - 0.04, y, rail], 0.008, 4);
  }
}

///////////////
// Painters
///////////////

const fillRound = (pen, x, y, w, h, r, colour) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
  pen.fill();
};
const words = (pen, text, x, y, size, colour, align = 'center') => {
  pen.fillStyle = colour;
  pen.font = `700 ${Math.max(6, Math.round(size))}px ${FACE}`;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  const width = pen.canvas?.width ?? Infinity;
  const edge = { center: 2 * Math.min(x, width - x), left: width - x, right: x }[align];
  pen.fillText(text, x, y, edge * 0.96);
};

function storeLabel(pen, w, h, i) {
  pen.fillStyle = '#515E62';
  pen.fillRect(0, 0, w, h);
  words(pen, `CREW STORES  0${i + 1}`, w / 2, h / 2, h * 0.52, '#E4E8DF');
}

// Subtle scuffs on the painted bed housing, visible at its edges and around its inset grips.
function enamel(pen, w, h) {
  pen.fillStyle = '#E8E7DF';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 380; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(86, 81, 73, 0.12)' : 'rgba(255, 255, 246, 0.34)';
    pen.fillRect(w * hash(i + 22), h * hash(i * 17 + 9), 1 + 3 * hash(i * 7), 0.5 + hash(i + 113));
  }
}

// Creased translucent film with small specular rims picked out by the ceiling lamps.
function condensation(pen, w, h) {
  const base = pen.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, 'rgba(194, 223, 231, 0.31)');
  base.addColorStop(0.3, 'rgba(225, 243, 247, 0.55)');
  base.addColorStop(0.65, 'rgba(141, 172, 185, 0.31)');
  base.addColorStop(1, 'rgba(217, 236, 236, 0.49)');
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 215; i += 1) {
    const [x, y] = [w * hash(i * 7 + 31), h * hash(i * 17 + 29)];
    const r = 0.55 + 3 * hash(i * 5 + 4) ** 2;
    pen.fillStyle = 'rgba(58, 85, 101, 0.39)';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.77, 0, 0, TAU);
    pen.fill();
    pen.strokeStyle = 'rgba(249, 254, 252, 0.64)';
    pen.lineWidth = 0.68;
    pen.beginPath();
    pen.ellipse(x, y - 0.45, r * 0.87, r * 0.62, 0, PI * 1.05, PI * 1.74);
    pen.stroke();
  }
}

// Frosted inspection glass, with an off-axis reflection from the recessed lamps.
function portGlass(pen, w, h) {
  const base = pen.createRadialGradient(w * 0.64, h * 0.32, w * 0.035, w * 0.5, h * 0.5, w * 0.66);
  base.addColorStop(0, '#DEFFFF');
  base.addColorStop(0.21, '#ABDFEF');
  base.addColorStop(0.52, '#467587');
  base.addColorStop(1, '#182D38');
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 25; i += 1) {
    const [cx, cy] = [w * (0.23 + 0.49 * hash(i * 4)), h * (0.21 + 0.61 * hash(i * 17 + 2))];
    const reflected = pen.createRadialGradient(cx, cy, 1, cx, cy, w * 0.12);
    reflected.addColorStop(0, 'rgba(222, 249, 251, 0.28)');
    reflected.addColorStop(1, 'rgba(222, 249, 251, 0)');
    pen.fillStyle = reflected;
    pen.fillRect(0, 0, w, h);
  }
}

// The mesh under a bed (26): a dark steel grille, a metre of it a repeat.
function grille(pen, w, h) {
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, h);
  const n = 32;
  pen.fillStyle = '#0E1012';
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.beginPath();
      pen.arc((i + 0.5 + (j % 2) * 0.5) * (w / n), (j + 0.5) * (h / n), (w / n) * 0.32, 0, TAU);
      pen.fill();
    }
  }
}

// The box's label plate in the window bay: white, a thin border, two lines.
function boxLabel(pen, w, h) {
  pen.fillStyle = '#F2F0EA';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = COLOURS.ink;
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
  words(pen, 'MED STORES 14', w / 2, h * 0.36, h * 0.15, COLOURS.ink);
  words(pen, 'CRYO 01-C', w / 2, h * 0.65, h * 0.13, '#4A4E52');
}

// The gas cylinder's label: a grey sleeve, a dark band with the gas, and a table of figures.
function cylinderLabel(pen, w, h) {
  pen.fillStyle = '#8F9599';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2D30';
  pen.fillRect(0, h * 0.06, w, h * 0.14);
  words(pen, 'NITROGEN', w / 2, h * 0.13, h * 0.08, '#E8E8E2');
  pen.fillStyle = '#1C1F22';
  pen.fillRect(w * 0.12, h * 0.3, w * 0.76, h * 0.42);
  pen.fillStyle = '#E8E8E2';
  for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.18, h * (0.34 + k * 0.053), w * (0.3 + 0.3 * hash(k + 41)), h * 0.02);
}

// An equipment tower's face (24, 25): brushed steel, the agency's blue plate at the top, coloured
// tags over the gas outlets, a dial, grey blanking plates, two rows of red power outlets and a strip
// of labels at its foot.
function towerFace(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#9EA4A8');
  g.addColorStop(0.5, '#C8CCCE');
  g.addColorStop(1, '#9AA0A4');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = `rgba(255, 255, 255, ${0.05 + 0.06 * hash(i + 9)})`;
    pen.fillRect(w * hash(i + 11), 0, 1, h);
  }
  pen.strokeStyle = 'rgba(40, 44, 48, 0.6)';
  pen.lineWidth = 2;
  pen.strokeRect(2, 2, w - 4, h - 4);
  fillRound(pen, w * 0.18, h * 0.02, w * 0.64, h * 0.045, 4, '#1F3F8A');
  words(pen, 'NASA', w / 2, h * 0.043, h * 0.03, '#F2F2EE');
  [['#3E9A4C', 0.25, 'O2'], ['#E2B935', 0.5, 'VAC'], ['#F0EEE6', 0.75, 'AIR']].forEach(([colour, f, gas]) => {
    fillRound(pen, w * f - w * 0.1, h * 0.12, w * 0.2, h * 0.07, 3, colour);
    pen.fillStyle = 'rgba(20, 22, 24, 0.8)';
    pen.beginPath();
    pen.arc(w * f, h * 0.155, w * 0.04, 0, TAU);
    pen.fill();
    pen.fillStyle = '#5C6266';
    pen.beginPath();
    pen.arc(w * f, h * 0.24, w * 0.06, 0, TAU);
    pen.fill();
    pen.fillStyle = '#2A2E31';
    pen.beginPath();
    pen.arc(w * f, h * 0.24, w * 0.03, 0, TAU);
    pen.fill();
    words(pen, gas, w * f, h * 0.29, h * 0.018, '#1C1F22');
  });
  pen.fillStyle = '#F2F0EA';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.39, w * 0.13, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 2;
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.39);
  pen.lineTo(w * 0.58, h * 0.37);
  pen.stroke();
  for (let k = 0; k < 3; k += 1) fillRound(pen, w * 0.14, h * (0.47 + k * 0.06), w * 0.72, h * 0.045, 3, '#B0B5B8');
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const [cx, cy] = [w * (0.25 + col * 0.25), h * (0.7 + row * 0.08)];
      fillRound(pen, cx - w * 0.08, cy - h * 0.025, w * 0.16, h * 0.05, 3, '#B8322A');
      pen.fillStyle = '#3A0E0A';
      pen.fillRect(cx - w * 0.04, cy - h * 0.01, w * 0.02, h * 0.02);
      pen.fillRect(cx + w * 0.02, cy - h * 0.01, w * 0.02, h * 0.02);
    }
  }
  fillRound(pen, w * 0.1, h * 0.88, w * 0.8, h * 0.07, 3, '#E9E7E0');
  pen.fillStyle = '#2A2E31';
  for (let k = 0; k < 4; k += 1) {
    pen.fillRect(w * (0.14 + k * 0.19), h * 0.9, w * 0.15, h * 0.012);
    pen.fillRect(w * (0.14 + k * 0.19), h * 0.925, w * 0.1, h * 0.01);
  }
}

// A drip pump's small screen.
function pumpScreen(pen, w, h) {
  pen.fillStyle = '#7FC4E8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#14324A';
  pen.fillRect(w * 0.1, h * 0.2, w * 0.5, h * 0.18);
  pen.fillRect(w * 0.1, h * 0.55, w * 0.7, h * 0.12);
}

// A round dial on a white plate.
function dial(pen, w, h) {
  pen.fillStyle = '#ECEAE4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FAFAF6';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.4, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = Math.max(1.5, w * 0.03);
  pen.stroke();
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.32, h / 2 + Math.sin(a) * h * 0.32);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38);
    pen.stroke();
  }
  pen.strokeStyle = COLOURS.red;
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.lineTo(w / 2 + w * 0.22, h / 2 - h * 0.14);
  pen.stroke();
}

// The pressure door's face (24): the wear of hands, the yellow arrow decals round the porthole, small
// black notices. Drawn over the grey leaf.
function doorFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 150; i += 1) {
    const [x, y] = [w * hash(i + 21), h * hash(i * 3 + 77)];
    pen.strokeStyle = `rgba(${i % 3 ? '60, 64, 68' : '230, 232, 230'}, ${0.05 + 0.07 * hash(i + 5)})`;
    pen.lineWidth = 0.6 + 0.6 * hash(i + 4);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 26 * (hash(i + 3) - 0.5), y + 12 * (hash(i + 9) - 0.5));
    pen.stroke();
  }
  const cx = w / 2;
  const cy = h / 2;
  const arrow = (x, y, angle, long) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.fillStyle = COLOURS.yellow;
    pen.fillRect(-long / 2, -long * 0.13, long * 0.7, long * 0.26);
    pen.beginPath();
    pen.moveTo(long * 0.2, -long * 0.28);
    pen.lineTo(long / 2, 0);
    pen.lineTo(long * 0.2, long * 0.28);
    pen.fill();
    pen.restore();
  };
  arrow(cx + w * 0.28, cy - h * 0.11, -2.38, w * 0.16);
  arrow(cx + w * 0.28, cy + h * 0.115, 2.4, w * 0.16);
  pen.fillStyle = '#2A2D30';
  pen.fillRect(cx - w * 0.06, cy + h * 0.144, w * 0.12, h * 0.025);
  words(pen, 'PRESSURE', cx, cy + h * 0.155, h * 0.012, '#E1E4E1');
  pen.fillStyle = '#C8A234';
  pen.fillRect(cx + w * 0.33, cy + h * 0.008, w * 0.068, h * 0.021);
}

// The switch panel by the first recess (24, 25): a light grey plate of toggles, a knob, lamps, a red
// readout and small labels.
function switchPanel(pen, w, h) {
  pen.fillStyle = '#C9CCCB';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6E7376';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  ['MAIN', 'AUX', 'O2', 'TEMP'].forEach((label, k) => {
    const x = w * (0.18 + k * 0.16);
    pen.fillStyle = '#3A3E42';
    pen.beginPath();
    pen.arc(x, h * 0.52, w * 0.025, 0, TAU);
    pen.fill();
    words(pen, label, x, h * 0.75, h * 0.07, '#2A2D30');
  });
  pen.fillStyle = '#2A2D30';
  pen.beginPath();
  pen.arc(w * 0.84, h * 0.5, w * 0.06, 0, TAU);
  pen.fill();
  pen.fillStyle = '#1A0606';
  pen.fillRect(w * 0.6, h * 0.12, w * 0.3, h * 0.16);
  words(pen, '21.4', w * 0.75, h * 0.2, h * 0.12, '#FF4A3A');
  [['#5FD66A', 0.12], ['#E2B935', 0.2], ['#FF4A3A', 0.28], ['#5FD66A', 0.36]].forEach(([colour, f]) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(w * f, h * 0.2, h * 0.04, 0, TAU);
    pen.fill();
  });
  words(pen, 'CRYO 01  POWER', w * 0.3, h * 0.92, h * 0.065, '#4A4E52');
}

// The grey label board under it: three columns of small white labels, a red lamp by some.
function labelBoard(pen, w, h) {
  pen.fillStyle = '#A9AEB0';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E6366';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'CIRCUIT', w / 2, h * 0.06, h * 0.045, '#2A2D30');
  for (let col = 0; col < 3; col += 1) {
    for (let row = 0; row < 9; row += 1) {
      const x = w * (0.08 + col * 0.31);
      const y = h * (0.13 + row * 0.095);
      pen.fillStyle = '#EDEBE4';
      pen.fillRect(x, y, w * 0.2, h * 0.05);
      pen.fillStyle = '#3A3E42';
      pen.fillRect(x + w * 0.02, y + h * 0.02, w * (0.08 + 0.08 * hash(col * 9 + row)), h * 0.012);
      if (hash(col * 31 + row * 7) > 0.45) {
        pen.fillStyle = '#E0402E';
        pen.beginPath();
        pen.arc(x + w * 0.25, y + h * 0.025, h * 0.014, 0, TAU);
        pen.fill();
      }
    }
  }
}

// The small monitor's screen (25): a pale field of figures and a trace.
function monitorScreen(pen, w, h) {
  pen.fillStyle = '#C8DCE4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C5A78';
  pen.fillRect(0, 0, w, h * 0.16);
  words(pen, 'POD STATUS', w * 0.06, h * 0.08, h * 0.1, '#EAF4F8', 'left');
  for (let k = 0; k < 3; k += 1) {
    const y = h * (0.3 + k * 0.17);
    words(pen, `0${k + 1}`, w * 0.08, y, h * 0.1, '#1E3A4E', 'left');
    pen.fillStyle = '#2C5A78';
    pen.fillRect(w * 0.22, y - h * 0.035, w * (0.32 + 0.2 * hash(k + 3)), h * 0.07);
    words(pen, `${(2.1 + k * 0.4).toFixed(1)} C`, w * 0.94, y, h * 0.09, '#1E3A4E', 'right');
  }
  pen.strokeStyle = '#1E6A4A';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let k = 0; k <= 30; k += 1) {
    const x = w * (0.06 + (0.88 * k) / 30);
    const y = h * 0.88 - (k % 10 === 5 ? h * 0.08 : 0);
    if (k) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

// The defibrillator's face (25): the yellow case, its black panel with the heart and bolt, a label.
function defibFace(pen, w, h) {
  pen.fillStyle = COLOURS.yellow;
  pen.fillRect(0, 0, w, h);
  fillRound(pen, w * 0.12, h * 0.16, w * 0.76, h * 0.5, w * 0.08, '#1C1F22');
  pen.strokeStyle = '#F2F0EA';
  pen.lineWidth = Math.max(2, w * 0.03);
  const [cx, cy, r] = [w / 2, h * 0.4, w * 0.16];
  pen.beginPath();
  pen.moveTo(cx, cy + r);
  pen.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.6, cy - r * 1.3, cx, cy - r * 0.4);
  pen.bezierCurveTo(cx + r * 0.6, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r);
  pen.stroke();
  pen.fillStyle = COLOURS.yellow;
  pen.beginPath();
  pen.moveTo(cx + r * 0.1, cy - r * 0.6);
  pen.lineTo(cx - r * 0.3, cy + r * 0.05);
  pen.lineTo(cx, cy + r * 0.05);
  pen.lineTo(cx - r * 0.15, cy + r * 0.6);
  pen.lineTo(cx + r * 0.3, cy - r * 0.1);
  pen.lineTo(cx, cy - r * 0.1);
  pen.fill();
  fillRound(pen, w * 0.2, h * 0.74, w * 0.6, h * 0.12, 4, '#1C1F22');
  words(pen, 'AED 01', w / 2, h * 0.8, h * 0.07, '#F2F0EA');
}

// A bed's head display (26): cyan, its lines of figures.
function display(pen, w, h, n) {
  pen.fillStyle = '#5FD6E8';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2A8FA2';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  words(pen, `HS-0${n}`, w * 0.1, h * 0.16, h * 0.1, '#0C3A44', 'left');
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = '#0C3A44';
    pen.fillRect(w * 0.1, h * (0.3 + k * 0.13), w * (0.35 + 0.4 * hash(n * 11 + k)), h * 0.045);
  }
}

// The gauge plate on the bunk's post: white, a round dial, a few labels.
function gaugePlate(pen, w, h) {
  pen.fillStyle = '#E2E2DC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E6366';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#FAFAF6';
  pen.beginPath();
  pen.arc(w * 0.62, h * 0.55, w * 0.26, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 3;
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.62, h * 0.55);
  pen.lineTo(w * 0.74, h * 0.42);
  pen.stroke();
  pen.fillStyle = '#3A3E42';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.08, h * (0.2 + k * 0.16), w * 0.2, h * 0.04);
}

///////////////
// Build
///////////////

// The rooms last built, whose lids' tips are asked for when a tip is asked with nothing. Each build
// keeps its own lids' state (`open`).
let current = null;
let roomMaterials = null;

function materialsForRooms() {
  if (roomMaterials) return roomMaterials;
  const s = surfaces();
  const film = painted(condensation, [256, 768], { rough: 0.22, metal: 0.06 });
  film.transparent = true;
  film.depthWrite = false;
  const glass = painted(portGlass, [128, 128], { rough: 0.19, metal: 0.2 });
  const materials = {
    ...s,
    rim: copy(s.rim, 6),
    navy: worn(painted(quilting('#202E3B', 5), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(5), metre: true }), 4, WOVEN),
    tile: copy(s.tile, 3.2),
    deckTile: copy(s.tile, 1.2, { ...MOULDED, setStrength: [1.2, 1.6, 2.4], grime: 0.22 }),
    ceil: copy(s.tile, 7),
    frame: copy(s.frame, 3),
    door: copy(s.door, 3),
    tealQuilt: worn(painted(quilting('#526D69', 5), [256, 256], { rough: 0.95, rise: quiltRise(5), metre: true }), 3.2, WOVEN),
    tealTile: copy(s.tealTile, 4),
    mesh: painted(grille, [256, 256], { rough: 0.58, metal: 0.26, metre: true }),
    enamel: worn(painted(enamel, [256, 256], { rough: 0.48, metal: 0.04, metre: true }), 3),
    trim: worn(std('#B1B4AD', { rough: 0.56, metal: 0.14, flat: false }), 3),
    lampFrame: worn(std('#B1B4AD', { rough: 0.56, metal: 0.14, flat: false }), 6),
    gasket: worn(std('#292D2D', { rough: 0.79, flat: false }), 2),
    hardware: worn(std('#A4A7A1', { rough: 0.46, metal: 0.31, flat: false }), 2.4, BRUSHED),
    cradle: worn(std('#CACCC1', { rough: 0.31, metal: 0.44, flat: false }), 2.6, BRUSHED),
    hose: worn(std('#505B61', { rough: 0.67, metal: 0.11, flat: false }), 2),
    yellow: worn(std(COLOURS.yellow, { rough: 0.5, metal: 0.05, flat: false }), 3),
    sheet: film,
    cushion: worn(std('#4F6068', { rough: 0.83, flat: false }), 2, WOVEN),
    cover: worn(std('#AAB1A8', { rough: 0.6, metal: 0.15, flat: false }), 3),
    barBlue: worn(std('#325776', { rough: 0.4, metal: 0.3, flat: false }), 2),
    bedding: worn(std('#D5D6C9', { rough: 0.95, flat: false }), 2, WOVEN),
    blanket: worn(painted(quilting('#A5AEAA', 3), [256, 256], { rough: 0.95, metre: true }), 2, WOVEN),
  };
  // The porthole looks into a lit chamber, so its glass alone keeps a light behind it.
  glass.emissive = new THREE.Color('#92DCE6');
  glass.emissiveMap = glass.map;
  glass.emissiveIntensity = 0.45;
  roomMaterials = { materials, glass };
  return roomMaterials;
}

export function build({ zones }) {
  const { materials, glass } = materialsForRooms();
  const heaps = () => Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));

  // The cryo-lab.
  const cryo = heaps();
  cryoShell(cryo);
  const panes = windowBay(cryo, zones.cryo);
  RECESSES.forEach((r, i) => recess(cryo, r, RECESS.deep[i]));
  tower(cryo, zones.cryo, RECESSES[0], RECESS.deep[0], 1, 1);
  tower(cryo, zones.cryo, RECESSES[2], RECESS.deep[2], -1, 2);
  pressureDoor(cryo, zones.cryo, RECESSES[1], RECESS.deep[1], glass);
  aftFittings(cryo, zones.cryo);
  const beds = LAYOUT.beds.map((b, i) => {
    bed(cryo, zones.cryo, b, i + 1);
    return { hinge: lid(zones.cryo, materials, b, i + 1), q: 0 };
  });
  for (const lx of [-14.83, -13.0, -11.0, -9.16]) for (const lz of [1.02, 3.42, 5.35]) ceilingLamp(cryo, lx, lz, Y1, [1.18, 0.36], 4);
  meshes(zones.cryo, cryo, materials, 'hab-cryo');
  const lights = LAYOUT.cryoLamps.map(([x, y, z]) => lamp(zones.cryo, [x, y - 0.8, z - 1.24], '#F3F2EB', { power: 3.6, reach: 7, decay: 1.6 }));

  // The crew quarters.
  const bunks = heaps();
  bunkShell(bunks);
  panes.push(column(bunks, zones.bunks));
  bunkStowage(bunks, zones.bunks);
  bunk(bunks, zones.bunks);
  for (const [x, , z] of LAYOUT.bunkLamps) ceilingLamp(bunks, x, z, Y1, [1.32, 0.37]);
  meshes(zones.bunks, bunks, materials, 'hab-bunks');
  lights.push(...LAYOUT.bunkLamps.map(([x, y, z]) => lamp(zones.bunks, [x + 0.34, y - 0.6, z + 0.43], '#F2EEE7', { power: 3.8, reach: 7, decay: 1.6 })));

  const fills = { cryo: fill(zones.cryo, 1.0, '#DDE2E2', '#B0B3AE'), bunks: fill(zones.bunks, 0.95, '#DDE2E2', '#B0B3AE') };
  current = { beds, lids: beds.map((b) => b.hinge), panes, lights, fills, open: LAYOUT.beds.map(() => false) };
  return current;
}

// A bed with its lid `q` of the way open (0 shut, 1 open): the lid turned up on its hinge along the
// bed's long side.
function pose(own, i, q) {
  const b = own?.beds?.[i];
  if (!b) return;
  b.q = q;
  b.hinge.rotation.z = BED.open * ease(clamp(q));
}

// The liner is sealed under the independent service cover. Keep the cover out of the close view.
export function inspectSealedBed(own, i) {
  const { hinge } = own.beds[i];
  const previous = hinge.visible;
  hinge.visible = false;
  return () => { hinge.visible = previous; };
}

export const controls = LAYOUT.beds.map((b, i) => ({
  id: `pod${i + 1}`,
  part: `pod${i + 1}Lid`,
  kind: 'lid',
  label: 'Hypersleep bed',
  seconds: 1.6,
  tip: (own) => `Hypersleep bed ${i + 1}: ${(own ?? current)?.open?.[i] ? 'lower the lid' : 'lift the lid'}`,
  move: (p, own, state) => {
    if (own?.open) own.open[i] = !!state.on;
    pose(own, i, state.on ? p : 1 - p);
  },
}));

// Every frame: each room's fill while the owner is in it.
export function idle(t, own, drive = {}) {
  if (!own?.fills) return;
  gate(own.fills, drive);
}
