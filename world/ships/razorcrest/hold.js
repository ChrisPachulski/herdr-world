// Razor Crest cargo hold. The aft freight nets and carbonite racks flank the stern approach.
// Forward of them the locker and freezer stand across the aisle, with service stores nearer
// the bulkhead. All dimensions are in room coordinates, +x port and +z forward.

import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { HOLD, FRAME, FIT, ALCOVE, STERN, AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, alcoveWall } from './plan.js';
import { wear, occlude, reflect, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { LAMPS, bin, block, cube, rod, quad, mesh, hitBox, portal, painted, surfaces, stencil, blink, hash, unit } from './kit.js';

const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AFT = STERN.z;        // the aft bulkhead, ramp.js's
const FORE = HOLD.fore;     // the forward bulkhead's face
const SHOULDER = 1.9;       // where the walls between the frames turn in
const TOP = 1.05;           // and where they meet the ceiling, either side
const D0 = HOLD.depth / 2;  // a frame's faces, either side of its middle
const D1 = 0.33;            // where its bevel meets the walls

// The frame's opening and the walls' section, port half, as [x, y]: the bevel runs between them.
const INNER = [[HOLD.half, 0], [HOLD.half, HOLD.shoulder], [HOLD.chamfer, HOLD.head]];
const OUTER = [[HOLD.panel, 0], [HOLD.panel, SHOULDER], [TOP, HOLD.roof]];

// The bays between the frames, as [z0, z1] of their open stretch, the aft bulkhead to the forward.
const STOPS = [AFT, ...HOLD.frames, FORE];
const BAYS = STOPS.slice(0, -1).map((z, i) => [i === 0 ? z : z + D1, i === STOPS.length - 2 ? STOPS[i + 1] : STOPS[i + 1] - D1]);

// The chamber and the locker stand in the same bay, either side: their housings fill it between
// the frames' faces, flush with the frames.
const CH = FIT.chamber;
const LK = FIT.locker;
const HOUSED = HOLD.frames.findIndex((z) => z > CH.from);                // the frame forward of the housed bay, and the bay's index
const HOUSE = [HOLD.frames[HOUSED - 1] + D0, HOLD.frames[HOUSED] - D0];  // the housings' run, z
const HOUSE_TOP = 2.32;                                                  // where the housings' faces turn in to the ceiling
const CH_MID = (CH.from + CH.to) / 2;
const CH_OPEN = [CH.from + 0.1, CH.to - 0.1];
const CH_BACK = CH.x + CH.deep;
const LK_OPEN = [LK.from + 0.15, LK.to - 0.15];
const LK_BACK = LK.x - LK.deep;
const LK_LOW = 0.1;             // its sill
const LK_HIGH = LK.high - 0.1;  // and its head

// The bounties: slabs hung high on low racks, faces toward the hold.
const SLAB = FIT.slabs;
const SLAB_Y = SLAB.low + SLAB.tall / 2;  // a hung slab's middle
const EMPTY = SLAB.bays[SLAB.empty];      // the rack waiting for the next
const OUT_X = 1.2;                        // the fresh slab's middle as it is carried aft, clear of the frames
const LOW_Y = 0.98;                       // and its height then, under the frames' chamfers

// Place the three pools where they graze the cargo, locker and forward portal.
const POOLS = [
  { at: [0.99, 2.18, -8.96], color: '#EEE2CB', power: 6.8, reach: 4.6 },
  { at: [0.7, 2.14, -4.18], color: '#D2DDE2', power: 5.3, reach: 3.8 },
  { at: [-0.58, 2.19, 0.73], color: '#FAE3BA', power: 5.6, reach: 4.6 },
];

///////////////
// The plan
///////////////

export const AREAS = PLAN_AREAS.hold;
export const DOORWAYS = PLAN_DOORWAYS.hold;

///////////////
// Pieces
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mid = (...p) => [0, 1, 2].map((d) => p.reduce((sum, q) => sum + q[d], 0) / p.length);

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(0, 0);
  }
}

// A flat loop of points filled from its middle.
function fan(into, loop, facing) {
  const c = mid(...loop);
  loop.forEach((p, i) => tri(into, c, p, loop[(i + 1) % loop.length], facing));
}

// The strip between two loops of as many points each.
function band(into, a, b, facing) {
  a.forEach((p, i) => {
    const j = (i + 1) % a.length;
    const out = typeof facing === 'function' ? facing(p, i) : facing;
    quad(into, [p, a[j], b[j], b[i]], out);
  });
}

// A rounded slot `long` by `wide` about m in the plane of `across` and `along`: its ends half rounds.
function stadium(m, across, along, long, wide, segs = 4) {
  const r = wide / 2;
  const top = add(m, along, long / 2 - r);
  const foot = add(m, along, -(long / 2 - r));
  const at = (c, t) => add(add(c, across, r * Math.cos(t)), along, r * Math.sin(t));
  return [
    ...Array.from({ length: segs + 1 }, (_, k) => at(top, (k / segs) * Math.PI)),
    ...Array.from({ length: segs + 1 }, (_, k) => at(foot, Math.PI + (k / segs) * Math.PI)),
  ];
}

// A long hexagon about m, pointed at both ends of `along`.
const hexagon = (m, along, across, long, wide) => [
  add(m, along, long / 2),
  add(add(m, along, long / 2 - wide / 2), across, wide / 2),
  add(add(m, along, -(long / 2 - wide / 2)), across, wide / 2),
  add(m, along, -long / 2),
  add(add(m, along, -(long / 2 - wide / 2)), across, -wide / 2),
  add(add(m, along, long / 2 - wide / 2), across, -wide / 2),
];

// An inset panel on a face whose normal is n: its dark middle a hair off the face, a raised lip
// round it, and the lip's outer wall down to the face. `make(grow)` gives the loop grown by `grow`.
function inset(of, make, n, dark = 'recess', lip = 'frame') {
  const inner = make(0);
  const away = make(0.035).map((p, i) => unit(sub(p, inner[i])));
  fan(of(dark), inner.map((p) => add(p, n, 0.006)), n);
  // The lip's section, from the dark middle over and down to the face: [grown, off the face, how far it leans out].
  const lipped = [[0, 0.006, -0.8], [0.009, 0.0135, -0.35], [0.024, 0.0145, 0.35], [0.032, 0.0095, 1.2], [0.035, 0.001, 3]]
    .map(([grow, off, lean]) => ({ at: make(grow).map((p) => add(p, n, off)), n: away.map((out) => unit(add(n, out, lean))) }));
  rolled(of(lip), lipped);
}

// The strips between loops of as many points each, each { at, n } with the normals its points share,
// so the light rolls over them.
function rolled(into, loops) {
  for (let r = 1; r < loops.length; r += 1) {
    const [a, b] = [loops[r - 1], loops[r]];
    a.at.forEach((p, i) => {
      const j = (i + 1) % a.at.length;
      quad(into, [p, a.at[j], b.at[j], b.at[i]], mid(a.n[i], a.n[j], b.n[i], b.n[j]), undefined, [a.n[i], a.n[j], b.n[j], b.n[i]]);
    });
  }
}

// A solid of the convex outline `points` ([u, v] about `origin` along the axes U and V), standing from
// w0 to w1 along W, its corners rounded to `corner` and the edges of its two ends to `roll`, all inside
// its size. `heaps` are the heaps' names: `side` (or a function of the edge after each point), `edge`
// for the rolled edges, `front` (at w1) and `back`; an end left out of `heaps` is left open.
function solid(of, points, [origin, U, V, W], [w0, w1], corner, roll, heaps, segs = 3) {
  const n = points.length;
  const area = points.reduce((sum, [u, v], i) => sum + u * points[(i + 1) % n][1] - points[(i + 1) % n][0] * v, 0);
  const turned = area < 0 ? [...points].reverse() : points;
  const out = turned.map(([u, v], i) => {
    const [a, b] = turned[(i + 1) % n];
    const long = Math.hypot(a - u, b - v);
    return [(b - v) / long, -(a - u) / long];
  });
  const ring = turned.flatMap(([u, v], i) => {
    const [before, after] = [out[(i + n - 1) % n], out[i]];
    const share = 1 + before[0] * after[0] + before[1] * after[1];
    const c = [u - corner * (before[0] + after[0]) / share, v - corner * (before[1] + after[1]) / share];
    const turn = Math.acos(Math.min(1, Math.max(-1, share - 1)));
    return Array.from({ length: segs + 1 }, (_, k) => {
      const [p, q] = [Math.sin(turn * (1 - k / segs)), Math.sin(turn * (k / segs))];
      const long = Math.sin(turn) || 1;
      return { c, d: [(before[0] * p + after[0] * q) / long, (before[1] * p + after[1] * q) / long], edge: i };
    });
  });
  const place = (u, v, w) => add(add(add(origin, U, u), V, v), W, w);
  const loop = (inward, w, lean) => ({
    at: ring.map(({ c, d }) => place(c[0] + d[0] * (corner - inward), c[1] + d[1] * (corner - inward), w)),
    n: ring.map(({ d }) => unit(add(add(add([0, 0, 0], U, d[0]), V, d[1]), W, lean))),
  });
  const ends = [[heaps.back, w0, 1, -1], [heaps.front, w1, -1, 1]];
  const [low, high] = ends.map(([name, w, into]) => loop(0, name ? w + into * roll : w, 0));
  const sideOf = typeof heaps.side === 'function' ? heaps.side : () => heaps.side;
  ring.forEach(({ edge }, i) => {
    const j = (i + 1) % ring.length;
    quad(of(sideOf(area < 0 ? (n - 2 - edge + n) % n : edge)), [low.at[i], low.at[j], high.at[j], high.at[i]], mid(low.n[i], low.n[j]), undefined, [low.n[i], low.n[j], high.n[j], high.n[i]]);
  });
  for (const [name, w, into, facing] of ends) {
    if (!name) continue;
    const loops = [0, 1, 2].map((k) => {
      const t = (k / 2) * (Math.PI / 2);
      return loop(roll * (1 - Math.cos(t)), w + into * roll * (1 - Math.sin(t)), facing * Math.min(1e3, Math.tan(t)));
    });
    rolled(of(heaps.edge ?? heaps.side), loops);
    fan(of(name), loops[2].at, add([0, 0, 0], W, facing));
  }
}

// A box square to the room with its edges rolled to `radius`, wider than a cube's.
const eased = (into, w, h, d, x, y, z, radius) => put(into, roundedBox(w, h, d, radius), [x, y, z]);

// A three.js shape put into a heap, moved, turned and sized.
function put(into, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
  flat.applyMatrix4(matrix);
  const { position, normal, uv } = flat.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}

// A rounded lump about c, stretched `size` along the three axes given: a sphere, or a capsule.
// The bags are cloth: pulled in at folds that run from the neck, and fuller at the foot.
const BALL = (() => {
  const ball = new THREE.SphereGeometry(1, 20, 13);
  const at = ball.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const round = Math.atan2(z, x);
    const girth = Math.hypot(x, z);
    const fold = 0.045 * girth * Math.sin(round * 5 + 2.2 * y) + 0.03 * girth * Math.sin(round * 9 - 4 * y);
    const full = 1 - 0.05 * y + fold;
    at.setXYZ(i, x * full, y * (1 + 0.4 * fold), z * full);
  }
  return smoothed(ball, 1.4);
})();
function lump(into, c, axes, size, shape = BALL) {
  const [u, v, w] = axes.map((a) => new THREE.Vector3(...unit(a)));
  const matrix = new THREE.Matrix4().makeBasis(u, v, w).scale(new THREE.Vector3(...size)).setPosition(...c);
  const flat = shape.clone().applyMatrix4(matrix);
  const { position, normal } = flat.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
  flat.dispose();
}

// A sheet in the y-z plane, its corners round and its edge rolled over to its face.
function bevel(of, center, [depth, high, wide], corner, body, edge, face = body) {
  const [h, w] = [high / 2, wide / 2];
  solid(of, [[-h, -w], [h, -w], [h, w], [-h, w]], [center, Y, Z, X], [-depth / 2, depth / 2], corner, Math.min(depth / 3, corner * 0.55),
    { side: body, edge, front: face });
}

function cable(into, points, radius, segments = 10, asked = 5) {
  const sides = Math.max(asked, radius >= 0.012 ? 9 : 6);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  put(into, new THREE.TubeGeometry(curve, Math.round(segments * 1.6), radius, sides, false));
}

function bezel(of, at, facing, r, cage = true) {
  const n = unit(facing);
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? X : Y));
  const v = cross(n, u);
  const TURNS = 28;
  const spoke = (i, count) => {
    const angle = (i * Math.PI * 2) / count;
    return add(add([0, 0, 0], u, Math.cos(angle)), v, Math.sin(angle));
  };
  const circle = (radius, depth, count = TURNS) => Array.from({ length: count }, (_, i) => add(add(at, n, depth), spoke(i, count), radius));
  const loop = ([radius, depth, lean]) => ({ at: circle(r * radius, depth), n: Array.from({ length: TURNS }, (_, i) => unit(add(n, spoke(i, TURNS), lean))) });
  // A rubber foot against the wall, a rolled rim over it, and the lens sunk a little inside the rim.
  rolled(of('recess'), [[1.13, 0, 3], [1.12, 0.014, 1.2], [1.06, 0.021, 0.2]].map(loop));
  rolled(of('edge'), [[1.07, 0.018, 3], [1.045, 0.034, 1.1], [0.985, 0.043, 0.2], [0.92, 0.043, -0.3], [0.87, 0.034, -1.5]].map(loop));
  fan(of('lens'), circle(r * 0.87, 0.035), n);
  if (!cage) return;
  const guard = circle(r * 0.89, 0.044, 12);
  const ring = circle(r * 0.34, 0.051, 18);
  for (let i = 0; i < 18; i += 1) rod(of('cage'), ring[i], ring[(i + 1) % 18], 0.003, 4);
  for (const i of [1, 5, 9]) rod(of('cage'), circle(r * 0.34, 0.051, 12)[i], guard[i], 0.003, 4);
}

function bolt(into, from, direction, radius = 0.012) {
  const to = add(from, direction, 0.009);
  const side = unit(cross(direction, Math.abs(direction[1]) > 0.9 ? X : Y));
  const up = cross(direction, side);
  const loop = (grown, back, lean) => {
    const spokes = Array.from({ length: 10 }, (_, i) => add(add([0, 0, 0], side, Math.cos(i * Math.PI / 5)), up, Math.sin(i * Math.PI / 5)));
    return { at: spokes.map((s) => add(add(to, direction, -back), s, radius * grown)), n: spokes.map((s) => unit(add(direction, s, lean))) };
  };
  const dome = [loop(1, 0.009, 3), loop(0.93, 0.003, 1), loop(0.6, 0, 0.3)];
  rolled(into, dome);
  fan(into, dome[2].at, direction);
}

// Flat rectangles square to the room: across x at z, along z at x, level at y.
const atZ = (into, z, x0, x1, y0, y1, facing, uv) => quad(into, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, facing], uv);
const atX = (into, x, z0, z1, y0, y1, facing, uv) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0], uv);
const atY = (into, y, x0, x1, z0, z1, facing) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, facing, 0]);

// The heaps of one build, one for each material, made into meshes at the end.
function heaps() {
  const all = {};
  return { all, of: (name) => (all[name] ??= bin()) };
}

///////////////
// The frames
///////////////

// A frame at z: the heavy band round its opening (kit.portal), and both its faces bevelled back to
// the walls and the ceiling, each upright's bevel with a long rounded slot, each chamfer's with a
// long inset panel, a round lamp at each upper corner, and the frame's foot across the deck.
// `skip` names the sides (1 port, -1 starboard) of each face (-1 aft, 1 forward) left to a
// housing that stands against it.
function frame(of, z, row, skip = []) {
  const primary = row === 0 || row === 1 || row === 4 || row === 7;
  const casing = primary ? of('ribFace') : of('wallSteel');
  portal(casing, z, FRAME, primary ? 0.14 : 0.047, HOLD.depth);
  const tread = row % 3 === 0 ? 'rubRail' : 'deckSteel';
  atY(of(tread), 0.001, -HOLD.half, HOLD.half, z - D0, z + D0, 1);
  for (const s of [-1, 1]) {
    const zi = z + s * D0;
    const zo = z + s * D1;
    for (const sx of [-1, 1]) {
      if (skip.some(([face, side]) => face === s && side === sx)) continue;
      const I = INNER.map(([x, y]) => [sx * x, y, zi]);
      const O = OUTER.map(([x, y]) => [sx * x, y, zo]);
      const across = unit(sub(O[0], I[0]));
      const n = unit([-sx * (D1 - D0), 0, s * (HOLD.panel - HOLD.half)]);
      const m = mid(I[0], O[0]);
      quad(casing, [I[0], I[1], O[1], O[0]], n);
      quad(casing, [I[1], I[2], O[2], O[1]], [-sx, -1, s]);
      if ((s < 0 && primary) || row === 6) {
        inset(of, (g) => stadium([m[0], 0.99, m[2]], across, Y, 1.18 + g, 0.071 + g, 3), n, 'recess', 'rubRail');
      } else {
        block(of('rubRail'), add([m[0], 0.99, m[2]], n, 0.009), [across, Y, n], [0.033, 0.59, 0.009]);
      }
      const along = unit(sub(I[2], I[1]));
      const toward = unit(sub(mid(O[1], O[2]), mid(I[1], I[2])));
      const chamfer = mid(I[1], I[2], O[1], O[2]);
      const nc = unit(cross(along, toward));
      const face = dot(nc, [-sx, -1, s]) >= 0 ? nc : nc.map((v) => -v);
      if (s < 0 && primary) inset(of, (g) => hexagon(add(chamfer, along, 0.045), along, toward, 0.37 + g, 0.071 + g), face, 'rubRail', 'edge');
      const fitting = row === 1 || row === 4 || row === 7 || (row === 2 && sx > 0);
      if (fitting && (s < 0 || row === 1)) {
        bezel(of, add([m[0], 1.73, m[2]], n, 0.01), add(n, [0, -0.25, 0]), 0.069);
      } else {
        for (const y of [0.19, 1.67]) bolt(of('edge'), [m[0], y, m[2]], n);
      }
      block(of('rubRail'), add([m[0], 0.1, m[2]], n, 0.02), [across, Y, n], [0.09, 0.1, 0.018]);
    }
    quad(casing, [[-HOLD.chamfer, HOLD.head, zi], [HOLD.chamfer, HOLD.head, zi], [TOP, HOLD.roof, zo], [-TOP, HOLD.roof, zo]], [0, -1, s]);
  }
}

///////////////
// Between the frames
///////////////

// One side of a bay between the frames: a kick plate, the louvred panel recessed in a lipped
// surround, the plate over it, the wall turning in to the ceiling, and, by its forward edge, a
// conduit clamped up the wall.
function wall(of, side, z0, z1, row) {
  const inside = [-side, 0, 0];
  const x = side * HOLD.panel;
  const span = z1 - z0;
  const center = (z0 + z1) / 2;
  const a = z0 + Math.min(0.1, span * 0.18);
  const b = z1 - Math.min(0.1, span * 0.18);
  const rearNet = side < 0 && row < 3;
  const isAft = row < 2;
  const low = 0.34;
  const high = rearNet ? 1.65 : 1.7;
  atX(of('wallSteel'), x, z0, z1, 0, SHOULDER, -side);
  cube(of('rubRail'), 0.035, 0.14, span, x - side * 0.014, 0.075, center, ['-v']);
  cube(of('edge'), 0.023, 0.027, span, x - side * 0.018, 0.23, center);
  atX(of('recess'), x - side * 0.009, a, b, low, high, -side);
  for (const z of [a, b]) cube(of('rubRail'), 0.035, high - low + 0.045, 0.034, x - side * 0.024, (low + high) / 2, z);
  for (const y of [low, high]) cube(of('edge'), 0.04, 0.023, b - a, x - side * 0.025, y, center);
  const service = (side < 0 && (row === 4 || row === 6)) || (side > 0 && row === 8);
  const rows = service ? 3 : isAft ? 8 : 10;
  const step = (high - low - 0.055) / rows;
  for (let i = 0; i < rows; i += 1) {
    const y = low + 0.05 + i * step;
    const tail = x - side * 0.012;
    const lip = x - side * (i % 3 === 0 ? 0.062 : 0.051);
    quad(of('slat'), [[tail, y + step * (service ? 0.72 : 0.55), a], [tail, y + step * (service ? 0.72 : 0.55), b], [lip, y, b], [lip, y, a]], [-side, 0.75, 0]);
    const nose = [[0, 0, [-side * 0.8, 0.6, 0]], [0.003, -0.0035, [-side, 0.15, 0]], [0.003, -0.0075, [-side, -0.15, 0]], [0, -0.011, [-side * 0.8, -0.6, 0]]]
      .map(([over, down, n]) => ({ at: (z) => [lip - side * over, y + down, z], n: unit(n) }));
    for (let k = 1; k < nose.length; k += 1) {
      const [p, q] = [nose[k - 1], nose[k]];
      quad(of('edge'), [p.at(a), p.at(b), q.at(b), q.at(a)], inside, undefined, [p.n, p.n, q.n, q.n]);
    }
    quad(of('rubRail'), [[lip, y - 0.011, a], [lip, y - 0.011, b], [tail, y - 0.031, b], [tail, y - 0.031, a]], [-side, -1, 0]);
    if ((row === 7 || row === 8) && (i === 2 || i === 6)) atX(of('warmSlot'), tail - side * 0.002, a + 0.07, b - 0.07, y + 0.022, y + 0.033, -side);
  }
  if (service) {
    for (const [u, y, w] of [[0.42, 0.83, 0.46], [0.66, 1.37, 0.31]]) {
      const z = a + (b - a) * u;
      eased(of('rubRail'), 0.068, 0.25, Math.min(w, (b - a) * 0.55), x - side * 0.06, y, z, 0.022);
      cube(of('edge'), 0.02, 0.018, Math.min(w - 0.03, (b - a) * 0.5), x - side * 0.104, y + 0.076, z);
    }
  }
  quad(of('wallSteel'), [[x, SHOULDER, z0], [x, SHOULDER, z1], [side * TOP, HOLD.roof, z1], [side * TOP, HOLD.roof, z0]], [-side, -1, 0]);
  const cz = z1 - 0.066;
  const px = side * 1.568;
  rod(of('pipe'), [px, 0.2, cz], [px, 1.83, cz], row % 3 === 0 ? 0.023 : 0.015, 7);
  for (const y of [0.34, 1.08, 1.75]) {
    cube(of('edge'), 0.043, 0.032, 0.058, side * 1.567, y, cz, [side > 0 ? '+u' : '-u']);
  }
  if (rearNet) {
    const n = unit([1, -0.72, 0]);
    const at = [-1.37, 2.12, center];
    const u = unit([0.72, 1, 0]);
    block(of('frame'), at, [n, u, Z], [0.04, 0.057, Math.min(0.36, span * 0.4)]);
    for (const k of [-1, 0, 1]) block(of('warmLens'), add(add(at, n, 0.043), Z, k * span * 0.22), [n, u, Z], [0.008, 0.036, span * 0.101]);
  }
}

function ceiling(of, z0, z1, row) {
  atY(of('ceilingSteel'), HOLD.roof, -TOP, TOP, z0, z1, -1);
  const span = z1 - z0;
  const c = [0, HOLD.roof - 0.035, (z0 + z1) / 2];
  const loop = hexagon(c, X, Z, 1.65, span * 0.58);
  const down = [0, -1, 0];
  const away = loop.map((p) => unit([p[0] - c[0], 0, p[2] - c[2]]));
  const lipped = [[0, 0, 0.15], [0.009, 0.003, 0.7], [0.014, 0.011, 2], [0.014, 0.035, 9]]
    .map(([grow, up, lean]) => ({ at: loop.map((p, i) => add(add(p, away[i], grow - 0.014), Y, up)), n: away.map((out) => unit(add(down, out, lean))) }));
  fan(of('ribFace'), lipped[0].at, down);
  rolled(of('rubRail'), lipped);
  for (const x of [-0.59, 0.59]) cube(of('rubRail'), 0.023, 0.017, span * 0.52, x, c[1] - 0.009, c[2]);
  if (row === 1 || row === 4 || row === 8) bezel(of, [0.19, c[1], c[2]], [0, -1, 0], 0.087);
  const top = HOLD.roof - 0.075;
  if (row >= 3) {
    rod(of('pipe'), [-0.41, top, z0 - 0.33], [-0.41, top, z1 + 0.33], 0.031, 7);
    rod(of('rubRail'), [-0.41, top, c[2] - 0.027], [-0.41, top, c[2] + 0.027], 0.04, 7);
  }
}

// The worn deck and its recessed octagonal service fitting.
function deck(of) {
  const [hx, hz] = FIT.deckHatch.at;
  const A = FIT.deckHatch.r + 0.07;
  const W = HOLD.panel;
  atY(of('deckSteel'), 0, -W, W, AFT, hz - A, 1);
  atY(of('deckSteel'), 0, -W, W, hz + A, FORE, 1);
  atY(of('deckSteel'), 0, -W, hx - A, hz - A, hz + A, 1);
  atY(of('deckSteel'), 0, hx + A, W, hz - A, hz + A, 1);
  const s = A * Math.tan(Math.PI / 8);
  for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) tri(of('deckSteel'), [hx + u * A, 0, hz + v * s], [hx + u * A, 0, hz + v * A], [hx + u * s, 0, hz + v * A], Y);
  for (const side of [-1, 1]) {
    atY(of('rubRail'), 0.001, side * 1.22 - 0.008, side * 1.22 + 0.008, AFT, FORE, 1);
    cube(of('warmSlot'), 0.018, 0.005, 0.92, side * 1.13, 0.004, AFT + 0.54, ['-v']);
    for (let i = 0; i < 5; i += 1) {
      const z = AFT + 2.12 + i * 2.06;
      const x = side * 1.16;
      cube(of('rubRail'), 0.116, 0.006, 0.14, x, 0.004, z, ['-v']);
      rod(of('pipe'), [x - 0.038, 0.014, z], [x + 0.038, 0.014, z], 0.01, 5);
    }
  }
}

// The octagon about the deck hatch's middle with half-width `r` across its flats, at y.
const octagon = (r, y) => Array.from({ length: 8 }, (_, k) => {
  const t = Math.PI / 8 + (k * Math.PI) / 4;
  const far = r / Math.cos(Math.PI / 8);
  return [FIT.deckHatch.at[0] + far * Math.cos(t), y, FIT.deckHatch.at[1] + far * Math.sin(t)];
});

// The hatch in the deck: a bevelled octagonal rim, its inner walls and a ring at their foot glowing
// dimly, and the dark cover sunk inside with its bars and grips, SUNK under the deck:
// shallow enough to be stood on as deck.
const SUNK = 0.04;
function deckHatch(of) {
  const A = FIT.deckHatch.r + 0.07;
  const [hx, hz] = FIT.deckHatch.at;
  const out = (p) => unit([p[0] - hx, 0.4, p[2] - hz]);
  const inward = (p) => unit([hx - p[0], 0.2, hz - p[2]]);
  band(of('frame'), octagon(A, 0), octagon(A - 0.06, 0.035), out);
  band(of('frame'), octagon(A - 0.06, 0.035), octagon(A - 0.13, 0.035), [0, 1, 0]);
  band(of('rubRail'), octagon(A - 0.13, 0.035), octagon(A - 0.17, -SUNK), inward);
  band(of('frame'), octagon(A - 0.17, -SUNK), octagon(A - 0.23, -SUNK), Y);
  fan(of('deckSteel'), octagon(A - 0.23, -SUNK), Y);
  for (const s of [-1, 1]) cube(of('hatchGlow'), 0.16, 0.009, 0.012, hx, -0.015, hz + s * (A - 0.155));
  // Recessed lugs break up the rim.
  for (let k = 0; k < 8; k += 2) {
    const t = (k * Math.PI) / 4;
    block(of('frame'), [hx + (A - 0.16) * Math.cos(t), -0.01, hz + (A - 0.16) * Math.sin(t)], [[Math.cos(t), 0, Math.sin(t)], Y, [-Math.sin(t), 0, Math.cos(t)]], [0.04, 0.045, 0.05], ['-v']);
  }
  for (const t of [0, Math.PI / 2]) block(of('frame'), [hx, 0.006 - SUNK, hz], [[Math.cos(t), 0, Math.sin(t)], Y, [-Math.sin(t), 0, Math.cos(t)]], [A - 0.24, 0.012, 0.03], ['-v']);
  for (const u of [-1, 1]) {
    rod(of('pipe'), [hx + u * 0.2, 0.025 - SUNK, hz - 0.08], [hx + u * 0.2, 0.025 - SUNK, hz + 0.08], 0.012, 5);
  }
}

///////////////
// The forward bulkhead
///////////////

// The forward bulkhead at z FORE: its aft face round the opening into the alcove, a heavy frame
// round the opening, the opening's cheeks through its thickness, and its forward face, as the
// alcove sees it, out to the alcove's walls and up to its roof.
const OPEN = ALCOVE.opening;
const OPENING = [[-OPEN.half, 0], [OPEN.half, 0], [OPEN.half, OPEN.high - 0.3], [OPEN.half - 0.3, OPEN.high], [-(OPEN.half - 0.3), OPEN.high], [-OPEN.half, OPEN.high - 0.3]];
const BULK = 0.12;

function bulkhead(of) {
  const z = FORE;
  const outer = [[HOLD.panel, 0], [HOLD.panel, SHOULDER], [TOP, HOLD.roof], [-TOP, HOLD.roof], [-HOLD.panel, SHOULDER], [-HOLD.panel, 0]];
  const inner = [OPENING[1], OPENING[2], OPENING[3], OPENING[4], OPENING[5], OPENING[0]];
  for (let i = 0; i < 5; i += 1) quad(of('olive'), [outer[i], outer[i + 1], inner[i + 1], inner[i]].map(([x, y]) => [x, y, z]), [0, 0, -1]);
  portal(of('ribFace'), z - 0.1, OPENING, 0.18, 0.2);
  portal(of('rubRail'), z + 0.045, OPENING, 0.078, 0.09);
  for (const sx of [-1, 1]) {
    const midX = sx * (OPEN.half + 0.095);
    const aft = [0, 0, -1];
    inset(of, (g) => stadium([midX, 0.91, z - 0.201], X, Y, 1.17 + g, 0.082 + g), aft, 'recess', 'edge');
    inset(of, (g) => hexagon([sx * 1.277, 1.925, z - 0.201], unit([-sx, 0.85, 0]), unit([sx * 0.85, 1, 0]), 0.23 + g, 0.075 + g), aft, 'rubRail', 'edge');
    bezel(of, [sx * 1.46, 1.77, z - 0.219], [0, -0.21, -1], 0.073);
    for (const y of [0.2, 1.57]) bolt(of('edge'), [midX, y, z - 0.202], aft, 0.013);
    cube(of('rubRail'), 0.22, 0.11, 0.26, sx * 1.42, 0.056, z - 0.19, ['-v']);
  }
  // The cheeks, through to its forward face.
  const n = OPENING.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [OPENING[i], OPENING[(i + 1) % n]];
    if (a[1] <= 0 && b[1] <= 0) continue;
    const toward = unit([-(b[1] - a[1]), b[0] - a[0], 0]);
    quad(of('frame'), [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + BULK], [a[0], a[1], z + BULK]], toward);
  }
  // The forward face, round the opening, out to the alcove's walls and up to its roof.
  const zf = z + BULK;
  const roof = ALCOVE.roof;
  for (const sx of [-1, 1]) {
    const side = sx > 0 ? 1 : -1;
    const rows = [0, 0.6, 1.2, OPEN.high - 0.3];
    for (let k = 0; k < rows.length - 1; k += 1) {
      const [y0, y1] = [rows[k], rows[k + 1]];
      quad(of('olive'), [[sx * OPEN.half, y0, zf], [sx * alcoveWall(zf, y0, side), y0, zf], [sx * alcoveWall(zf, y1, side), y1, zf], [sx * OPEN.half, y1, zf]], Z);
    }
    const y1 = OPEN.high - 0.3;
    const corner = [sx * (OPEN.half - 0.3), roof, zf];
    quad(of('olive'), [[sx * OPEN.half, y1, zf], [sx * alcoveWall(zf, y1, side), y1, zf], [sx * alcoveWall(zf, roof, side), roof, zf], corner], Z);
    tri(of('olive'), [sx * OPEN.half, y1, zf], corner, [sx * (OPEN.half - 0.3), OPEN.high, zf], Z);
  }
  atZ(of('olive'), zf, -(OPEN.half - 0.3), OPEN.half - 0.3, OPEN.high, roof, 1);
}

///////////////
// The bounties in carbonite
///////////////

// The metal is continuous from the brushed edge to the relief in the casting.
function slab(of, c, seed) {
  const { tall, wide, thick } = SLAB;
  const at = (dx, dy, dz) => [c[0] + dx, c[1] + dy, c[2] + dz];
  const f = -thick / 2;
  cube(of('bronze'), thick, tall, wide, ...c, ['-u']);
  for (const v of [-1, 1]) {
    const y = v * (tall / 2 - 0.032);
    cube(of('castRim'), 0.03, 0.065, wide, ...at(f - 0.012, y, 0), ['+u']);
    cube(of('bronze'), 0.017, 0.012, wide - 0.056, ...at(f - 0.031, y + v * 0.012, 0));
  }
  for (const u of [-1, 1]) {
    const z = u * (wide / 2 - 0.027);
    cube(of('castRim'), 0.03, tall - 0.13, 0.055, ...at(f - 0.012, 0, z), ['+u']);
    for (let i = 0; i < 11; i += 1) {
      const y = (i - 5) * 0.151;
      cube(of('bronze'), 0.17, 0.026, 0.025, ...at(0.005, y, z + u * 0.022), [u > 0 ? '-w' : '+w']);
    }
    if (u > 0) continue;
    cube(of('edge'), 0.026, 0.28, 0.088, ...at(f - 0.033, -0.15, z + 0.011), ['+u']);
    cube(of('slabBox'), 0.017, 0.245, 0.072, ...at(f - 0.047, -0.15, z + 0.011), ['+u']);
    cube(of('lampGreen'), 0.008, 0.018, 0.027, ...at(f - 0.057, -0.072, z + 0.011));
    cube(of('red'), 0.008, 0.012, 0.021, ...at(f - 0.057, -0.11, z + 0.012));
    for (let i = 0; i < 3; i += 1) cube(of('castRim'), 0.008, 0.009, 0.045, ...at(f - 0.057, -0.16 - i * 0.026, z + 0.011));
  }
  const jig = (k, size) => (hash(seed * 13 + k) - 0.5) * size;
  const pose = {
    turn: 0.2 + jig(1, 0.18),
    y: 0.32 + jig(2, 0.04),
    z: jig(3, 0.05),
    hands: [
      { side: -1, y: 0.31 + jig(5, 0.04), z: -0.213, lean: -0.19 },
      { side: 1, y: 0.12 + jig(6, 0.045), z: 0.21, lean: 0.24 },
    ],
  };
  const height = (y, z) => frozen(pose, y, z) *
    Math.min(1, (wide / 2 - Math.abs(z)) / 0.055, (tall / 2 - Math.abs(y)) / 0.075);
  carve(of('cast'), at(f, 0, 0), tall, wide, height);
}

// How far the relief stands out of a slab's face at (y, z), up and across its face from its middle.
const gauss = (d2) => Math.exp(-d2);
function along(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)));
  return { t, d2: (p[0] - a[0] - ab[0] * t) ** 2 + (p[1] - a[1] - ab[1] * t) ** 2 };
}
const ridge = (p, a, b, r, h) => h * gauss(along(p, a, b).d2 / (r * r));
const blob = (p, [y, z], [sy, sz], h) => h * gauss(((p[0] - y) / sy) ** 2 + ((p[1] - z) / sz) ** 2);

function frozen(pose, y, z) {
  const [dy, dz] = [y - pose.y, z - pose.z];
  const cs = Math.cos(pose.turn);
  const sn = Math.sin(pose.turn);
  const q = [dy * cs + dz * sn, -dy * sn + dz * cs + 0.085 * dy];
  let h = blob(q, [0.026, 0], [0.119, 0.078], 0.071);
  h += blob(q, [-0.09, -0.012], [0.049, 0.067], 0.033);
  h += blob(q, [0.056, -0.024], [0.077, 0.06], 0.018);
  for (const side of [-1, 1]) {
    h += ridge(q, [0.038, side * 0.013], [0.025, side * 0.061], 0.011, 0.019);
    h -= blob(q, [0.009, side * 0.039], [0.012, 0.023], 0.026);
    h += ridge(q, [0.008, side * 0.021], [0.003, side * 0.054], 0.005, 0.012);
    h -= ridge(q, [-0.002, side * 0.025], [-0.008, side * 0.052], 0.005, 0.006);
    h += blob(q, [-0.031, side * 0.051], [0.023, 0.02], 0.018);
    h += blob(q, [-0.048, side * 0.013], [0.008, 0.008], 0.006);
    h += ridge(q, [-0.073, side * 0.037], [-0.033, side * 0.062], 0.01, -0.009);
  }
  h += ridge(q, [0.026, -0.009], [-0.039, -0.03], 0.012, 0.045);
  h += blob(q, [-0.041, -0.026], [0.011, 0.014], 0.022);
  h += ridge(q, [-0.063, -0.032], [-0.06, 0.019], 0.006, 0.014);
  h -= blob(q, [-0.08, -0.008], [0.017, 0.031], 0.036);
  h += ridge(q, [-0.098, -0.028], [-0.099, 0.019], 0.008, 0.013);
  h += blob(q, [-0.126, -0.01], [0.021, 0.034], 0.013);
  h += ridge(q, [-0.14, -0.008], [-0.245, 0.003], 0.053, 0.023);
  const body = [dy, dz];
  h += blob(body, [-0.34, 0], [0.17, 0.18], 0.022);
  for (const side of [-1, 1]) {
    h += ridge(body, [-0.17, side * 0.051], [-0.24, side * 0.164], 0.021, 0.033);
    h += ridge(body, [-0.27, side * 0.17], [-0.61, side * 0.22], 0.048, 0.014);
    for (let i = 0; i < 4; i += 1) {
      const v = -0.258 - i * 0.075;
      h += ridge(body, [v + 0.045, side * (0.115 + i * 0.007)], [v, side * 0.22], 0.015, 0.026);
      h -= ridge(body, [v + 0.026, side * 0.14], [v - 0.018, side * 0.22], 0.009, 0.009);
    }
  }
  h += ridge(body, [-0.22, -0.008], [-0.49, 0.029], 0.01, 0.009);
  for (const hand of pose.hands) {
    const ch = Math.cos(hand.lean);
    const sh = Math.sin(hand.lean);
    const p = [(y - hand.y) * ch + (z - hand.z) * sh, -(y - hand.y) * sh + (z - hand.z) * ch];
    h += blob(p, [0, 0], [0.046, 0.042], 0.033);
    h += ridge(p, [-0.16, hand.side * 0.015], [-0.035, 0], 0.029, 0.024);
    [0.068, 0.103, 0.091, 0.065].forEach((length, i) => {
      const spread = (i - 1.5) * 0.22;
      const root = [0.029, (i - 1.5) * 0.019];
      const knuckle = [root[0] + length * 0.52, root[1] + length * spread * 0.58];
      const tip = [root[0] + length, root[1] + length * spread];
      h += ridge(p, root, knuckle, 0.009, 0.039);
      h += ridge(p, knuckle, tip, 0.0075, 0.028);
      h += blob(p, knuckle, [0.011, 0.009], 0.018);
    });
    h += ridge(p, [-0.019, -hand.side * 0.024], [0.041, -hand.side * 0.076], 0.013, 0.023);
  }
  const flow = 0.00024 * Math.sin(y * 83 + z * 97 + 1.8 * Math.sin(z * 28 - y * 15));
  return Math.max(0, h) + flow;
}

function carve(into, origin, tall, wide, height) {
  const step = 0.0025;
  const nz = 34;
  const ys = [-tall / 2, -0.55, -0.39, -0.24, -0.16, -0.09, -0.035, 0.01, 0.045, 0.077, 0.106, 0.135,
    ...Array.from({ length: 21 }, (_, i) => 0.162 + i * 0.014), 0.484, 0.535, 0.63, 0.75, tall / 2];
  const grid = ys.map((y) => Array.from({ length: nz + 1 }, (_, i) => {
    const z = wide * (i / nz - 0.5);
    const h = height(y, z);
    return {
      p: [origin[0] - h, origin[1] + y, origin[2] + z],
      n: unit([-1, (height(y - step, z) - height(y + step, z)) / (2 * step),
        (height(y, z - step) - height(y, z + step)) / (2 * step)]),
      uv: [i / nz, 0.5 + y / tall],
    };
  }));
  for (let i = 0; i < grid.length - 1; i += 1) {
    for (let k = 0; k < nz; k += 1) {
      const corners = [grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]];
      quad(into, corners.map(({ p }) => p), [-1, 0, 0], corners.map(({ uv }) => uv), corners.map(({ n }) => n));
    }
  }
}

// The low rack under a slab, against the port wall: two legs, a cradle and its brace, a lamp on its
// front saying whether it holds one (`lamp`, a heap's name), and the clamps at the slab's corners.
function rack(of, z, lamp) {
  const x = SLAB.x;
  for (const u of [-1, 1]) {
    cube(of('frame'), 0.24, SLAB.low - 0.04, 0.07, x + 0.04, (SLAB.low - 0.04) / 2, z + u * 0.3);
    cube(of('rim'), 0.06, 0.07, 0.07, x - 0.04, SLAB.low + 0.02, z + u * (SLAB.wide / 2 - 0.02));
    cube(of('rim'), 0.06, 0.07, 0.07, x - 0.04, SLAB.low + SLAB.tall - 0.05, z + u * (SLAB.wide / 2 - 0.02));
  }
  cube(of('frame'), 0.28, 0.05, SLAB.wide + 0.08, x + 0.03, SLAB.low - 0.025, z);
  cube(of('rubRail'), 0.13, 0.15, SLAB.wide - 0.13, x - 0.075, 0.105, z);
  for (const side of [-1, 1]) {
    block(of('edge'), [x - 0.103, 0.21, z + side * 0.25], [X, unit([0, 1, side * 0.28]), unit([0, -side * 0.28, 1])], [0.037, 0.17, 0.027]);
    bolt(of('castRim'), [x - 0.145, 0.3, z + side * 0.274], [-1, 0, 0], 0.015);
  }
  cube(of('frame'), 0.05, 0.04, 0.6, x - 0.08, 0.12, z);
  rod(of('pipe'), [x - 0.08, 0.14, z - 0.28], [x - 0.08, SLAB.low - 0.05, z + 0.28], 0.012, 5);
  cube(of('slabBox'), 0.03, 0.1, 0.16, x - 0.1, 0.28, z, ['+u']);
  cube(of(lamp), 0.008, 0.035, 0.08, x - 0.117, 0.3, z);
}

///////////////
// The carbon-freezing chamber and the weapons locker
///////////////

// A housing filling the bay between two frames on side sx, flush with their inner faces, round an
// opening [z0, z1] from y0 to y1: its face, its top turning in to the ceiling, and a heavy frame
// round the opening.
function housing(of, sx, [z0, z1], y0, y1) {
  const x = sx * HOLD.half;
  const [a, b] = HOUSE;
  atX(of('wallSteel'), x, a, z0, 0, HOUSE_TOP, -sx);
  atX(of('wallSteel'), x, z1, b, 0, HOUSE_TOP, -sx);
  atX(of('ribFace'), x, z0, z1, y1, HOUSE_TOP, -sx);
  if (y0 > 0) atX(of('olive'), x, z0, z1, 0, y0, -sx);
  quad(of('olive'), [[x, HOUSE_TOP, a], [x, HOUSE_TOP, b], [sx * TOP, HOLD.roof, b], [sx * TOP, HOLD.roof, a]], [-sx, -1, 0]);
  const t = 0.07;
  for (const z of [z0 - t / 2, z1 + t / 2]) cube(of('frame'), 0.05, y1 - y0 + 2 * t, t, x - sx * 0.025, (y0 + y1) / 2, z);
  cube(of('frame'), 0.05, t, z1 - z0, x - sx * 0.025, y1 + t / 2, (z0 + z1) / 2);
  if (y0 > 0) cube(of('frame'), 0.05, t, z1 - z0, x - sx * 0.025, y0 - t / 2 + 0.01, (z0 + z1) / 2);
  for (const z of [z0 - 0.053, z1 + 0.053]) {
    cube(of('edge'), 0.017, y1 - y0 + t, 0.015, x - sx * 0.052, (y0 + y1) / 2, z);
    for (const y of [y0 + 0.19, y1 - 0.115]) bolt(of('rubRail'), [x - sx * 0.064, y, z], [-sx, 0, 0], 0.01);
  }
  cube(of('rubRail'), 0.032, 0.05, b - a, x - sx * 0.015, HOUSE_TOP - 0.03, (a + b) / 2);
}

// The chamber: a tall dark recess in the port wall behind its frame; inside, ribbed walls, a
// grating floor the vapour comes up through and a back of slats over a panel that glows as it
// works; the green strip and a column of amber lamps on the aft jamb; the control box and its
// lever on the forward one (frame 40).
function chamber(of) {
  const [z0, z1] = CH_OPEN;
  const x = CH.x;
  housing(of, 1, CH_OPEN, 0, CH.high);
  atZ(of('recess'), z0, x, CH_BACK, 0, CH.high, 1);
  atZ(of('recess'), z1, x, CH_BACK, 0, CH.high, -1);
  atY(of('recess'), CH.high, x, CH_BACK, z0, z1, -1);
  atY(of('recess'), 0.003, x, CH_BACK, z0, z1, 1);
  for (let k = 0; k < 9; k += 1) cube(of('rim'), CH.deep - 0.1, 0.02, 0.035, x + CH.deep / 2, 0.012, z0 + 0.08 + k * ((z1 - z0 - 0.16) / 8));
  for (const y of [0.5, 1.1, 1.7]) {
    for (const z of [z0 + 0.015, z1 - 0.015]) cube(of('frame'), CH.deep - 0.06, 0.05, 0.03, x + CH.deep / 2, y, z);
  }
  for (let k = 0; k < 10; k += 1) cube(of('rubRail'), 0.04, 0.054, z1 - z0 - 0.14, CH_BACK - 0.05, 0.22 + k * 0.2, CH_MID);
  for (const z of [z0 + 0.1, z1 - 0.1]) {
    rod(of('pipe'), [CH_BACK - 0.12, 0.16, z], [CH_BACK - 0.12, 2.04, z], 0.018, 6);
    for (const y of [0.23, 0.89, 1.63, 2.02]) cube(of('edge'), 0.05, 0.033, 0.055, CH_BACK - 0.12, y, z);
  }
  for (const side of [-1, 1]) {
    const z = CH_MID + side * 0.445;
    cube(of('rubRail'), 0.44, 0.072, 0.066, x + 0.28, 0.035, z);
    cube(of('edge'), 0.39, 0.014, 0.028, x + 0.29, 0.076, z);
  }
  cube(of('frame'), 0.05, 0.08, z1 - z0, x + 0.06, CH.high - 0.06, (z0 + z1) / 2);
  for (const z of [z0 + 0.11, z1 - 0.11]) {
    cube(of('rubRail'), 0.21, 0.045, 0.076, x + 0.19, CH.high - 0.085, z);
    cube(of('warmSlot'), 0.158, 0.01, 0.047, x + 0.19, CH.high - 0.11, z);
  }
  // The green strip, and the amber and red lamps over it, on the aft jamb.
  const jamb = z0 - 0.035;
  cube(of('slabBox'), 0.026, 0.49, 0.043, x - 0.053, 1.04, jamb);
  cube(of('greenStrip'), 0.011, 0.43, 0.02, x - 0.07, 1.04, jamb);
  for (const y of [0.79, 1.28]) cube(of('edge'), 0.02, 0.02, 0.046, x - 0.062, y, jamb);
  for (let k = 0; k < 4; k += 1) cube(of('amberLamp'), 0.01, 0.018, 0.018, x - 0.056, 1.45 + k * 0.07, jamb);
  cube(of('red'), 0.01, 0.022, 0.022, x - 0.056, 1.78, jamb);
  // The control box on the forward side of the face.
  const zc = (z1 + HOUSE[1]) / 2;
  cube(of('slabBox'), 0.06, 0.4, 0.12, x - 0.03, 1.2, zc, ['+u']);
  for (let k = 0; k < 3; k += 1) cube(of(k === 1 ? 'red' : 'amberLamp'), 0.008, 0.018, 0.018, x - 0.064, 1.34, zc - 0.035 + k * 0.035);
  for (let k = 0; k < 3; k += 1) cube(of('rim'), 0.006, 0.014, 0.08, x - 0.064, 1.06 + k * 0.035, zc);
}

// Static fittings shaped for their silhouettes in the weapons locker.
function blaster(of, x, y, z, style) {
  const axis = (a, b, r, material = 'gunSteel') => rod(of(material), [x, y, z + a], [x, y, z + b], r, 9);
  const [rear, muzzle, girth, grip] = [
    [-0.087, 0.217, 0.025, 'stock'],
    [-0.063, 0.114, 0.036, 'gunGrip'],
    [-0.086, 0.156, 0.022, 'gunGrip'],
  ][style];
  axis(rear, 0.035, girth);
  axis(0.035, muzzle, style === 1 ? 0.021 : 0.011);
  axis(muzzle - 0.028, muzzle, style === 1 ? 0.041 : 0.017, 'gunEdge');
  axis(rear - 0.009, rear + 0.012, girth * 1.01, 'gunEdge');
  bolt(of('recess'), [x, y, z + muzzle - 0.008], Z, style === 1 ? 0.026 : 0.01);
  bevel(of, [x + 0.018, y - 0.018, z - 0.023], [0.031, 0.059, 0.11], 0.013, 'gunSteel', 'gunEdge');
  const g = [x + 0.006, y - 0.066, z - 0.062];
  block(of(grip), g, [X, unit([0, 1, 0.45]), unit([0, -0.45, 1])], [0.022, 0.049, 0.025]);
  for (let i = 0; i < 3; i += 1) {
    cube(of('gunEdge'), 0.009, 0.006, 0.037, g[0] + 0.021, g[1] - i * 0.015, g[2] - i * 0.007);
  }
  cable(of('gunEdge'), [[x, y - 0.02, z + 0.03], [x, y - 0.068, z + 0.014], [x, y - 0.077, z - 0.027], [x, y - 0.062, z - 0.056]], 0.006, 6, 4);
  if (style === 1) {
    rod(of('gunEdge'), [x + 0.021, y + 0.018, z - 0.048], [x + 0.021, y + 0.018, z + 0.063], 0.01, 6);
    cube(of('gunGrip'), 0.015, 0.019, 0.047, x + 0.031, y + 0.01, z + 0.022);
  }
}

function longProp(of, x, y, a, b, wood) {
  const d = b - a;
  const stock = wood ? 'stock' : 'gunGrip';
  bevel(of, [x, y - 0.019, a + d * 0.137], [0.048, wood ? 0.089 : 0.071, d * 0.27], 0.026, stock, 'gunEdge');
  bevel(of, [x + 0.01, y, a + d * 0.42], [0.064, 0.073, d * 0.32], 0.019, 'gunSteel', 'gunEdge');
  block(of(stock), [x, y - 0.077, a + d * 0.374], [X, unit([0, 1, 0.39]), unit([0, -0.39, 1])], [0.02, 0.058, 0.023]);
  rod(of('gunSteel'), [x, y + 0.005, a + d * 0.51], [x, y + 0.005, b], 0.015, 8);
  rod(of('gunEdge'), [x, y + 0.005, b - 0.045], [x, y + 0.005, b], 0.02, 8);
  rod(of('gunGrip'), [x, y + 0.005, a + d * 0.53], [x, y + 0.005, a + d * 0.76], 0.025, 8);
  for (let i = 0; i < 5; i += 1) {
    const z = a + d * (0.56 + 0.041 * i);
    rod(of('gunEdge'), [x, y + 0.005, z], [x, y + 0.005, z + 0.007], 0.026, 7);
  }
  const scopeY = y + (wood ? 0.061 : 0.084);
  for (const k of [0.34, 0.54]) cube(of('gunEdge'), 0.029, 0.035, 0.027, x, scopeY - 0.017, a + d * k);
  rod(of('gunSteel'), [x, scopeY, a + d * 0.26], [x, scopeY, a + d * 0.62], 0.018, 8);
  rod(of('gunEdge'), [x, scopeY, a + d * 0.57], [x, scopeY, a + d * 0.62], 0.026, 9);
  cube(of('gunEdge'), 0.008, 0.021, 0.067, x + 0.046, y + 0.003, a + d * 0.44);
  for (const k of [0.32, 0.47]) bolt(of('gunGrip'), [x + 0.044, y + 0.012, a + d * k], X, 0.009);
}

function locker(of) {
  const [z0, z1] = LK_OPEN;
  const x = LK.x;
  housing(of, -1, LK_OPEN, LK_LOW, LK_HIGH);
  atX(of('lit'), LK_BACK, z0, z1, LK_LOW, LK_HIGH, 1);
  atZ(of('lit'), z0, LK_BACK, x, LK_LOW, LK_HIGH, 1);
  atZ(of('lit'), z1, LK_BACK, x, LK_LOW, LK_HIGH, -1);
  atY(of('lit'), LK_HIGH, LK_BACK, x, z0, z1, -1);
  atY(of('lit'), LK_LOW, LK_BACK, x, z0, z1, 1);
  // The lamp along the top inside, its hood, and the shelves.
  cube(of('rim'), LK.deep - 0.06, 0.04, z1 - z0, (x + LK_BACK) / 2, LK_HIGH - 0.02, (z0 + z1) / 2);
  cube(of('inside'), 0.03, 0.012, z1 - z0 - 0.1, x - 0.08, LK_HIGH - 0.046, (z0 + z1) / 2);
  for (const y of [0.42, 1.48]) {
    cube(of('lit'), LK.deep - 0.02, 0.025, z1 - z0, (x + LK_BACK) / 2, y, (z0 + z1) / 2);
    cube(of('edge'), 0.02, 0.019, z1 - z0 - 0.012, x - 0.015, y, (z0 + z1) / 2);
  }
  const face = LK_BACK + 0.014;
  for (const [y, z, h, w] of [[1.72, z0 + 0.24, 0.21, 0.195], [1.72, z1 - 0.23, 0.19, 0.23],
    [1.24, (z0 + z1) / 2, 0.13, 0.66], [0.96, (z0 + z1) / 2, 0.11, 0.65], [0.66, z0 + 0.25, 0.16, 0.21]]) {
    bevel(of, [face + 0.041, y, z], [0.111, h, w], 0.038, 'rubRail', 'edge', 'lockerMount');
    for (const side of [-1, 1]) {
      block(of('edge'), [face + 0.089, y - h * 0.34, z + side * w * 0.31], [X, Y, Z], [0.043, 0.016, 0.019]);
      cube(of('gunGrip'), 0.018, 0.029, 0.052, face + 0.129, y - h * 0.34, z + side * w * 0.31);
    }
  }
  const at = LK_BACK + 0.174;
  blaster(of, at, 1.74, z0 + 0.16, 0);
  blaster(of, at, 1.74, z1 - 0.225, 1);
  longProp(of, at, 1.26, z0 + 0.06, z1 - 0.045, false);
  longProp(of, at, 0.98, z0 + 0.08, z1 - 0.095, true);
  blaster(of, at, 0.68, z0 + 0.23, 2);
  for (let k = 0; k < 3; k += 1) {
    const z = z1 - 0.13 - k * 0.102;
    const x = at + 0.056;
    put(of('gunSteel'), new THREE.SphereGeometry(0.037, 16, 10), [x, 0.467, z]);
    put(of('gunEdge'), new THREE.CylinderGeometry(0.039, 0.039, 0.009, 20), [x, 0.469, z]);
    cube(of('gunGrip'), 0.014, 0.014, 0.025, x + 0.033, 0.472, z);
    cube(of('statusAmber'), 0.008, 0.005, 0.009, x + 0.043, 0.474, z);
  }

  for (const [z, w, h, light] of [[0.18, 0.26, 0.2, false], [0.46, 0.22, 0.24, true], [0.72, 0.2, 0.16, false]]) {
    cube(of(light ? 'crateLight' : 'crate'), 0.26, h, w, (x + LK_BACK) / 2, LK_LOW + h / 2, z0 + z);
    cube(of('rim'), 0.27, 0.02, w + 0.01, (x + LK_BACK) / 2, LK_LOW + h - 0.01, z0 + z);
  }
}

// The locker's door, about its hinge on the opening's aft jamb, shut along +z: a plate with raised
// panels, a vent and a grip on its outer face (toward +x, the hold, when shut), and stiffeners and
// a small rack on its inner face.
function door({ plate, rim, pipe, detail, stencil: markings }) {
  const wide = LK_OPEN[1] - LK_OPEN[0];
  const high = LK_HIGH - LK_LOW;
  cube(plate, 0.035, high - 0.01, wide - 0.01, 0.0175, high / 2, wide / 2);
  for (const [y, h] of [[0.18, 0.62], [0.9, 0.78]]) {
    solid(() => plate, [[y, 0.09], [y + h, 0.09], [y + h, wide - 0.09], [y, wide - 0.09]], [[0, 0, 0], Y, Z, X], [0.035, 0.051], 0.024, 0.014, { side: 'plate', front: 'plate' });
    cube(rim, 0.006, h - 0.08, wide - 0.26, 0.052, y + h / 2, wide / 2);
    for (const z of [0.131, wide - 0.131]) {
      cube(detail, 0.006, h - 0.08, 0.012, 0.056, y + h / 2, z);
      for (const at of [y + 0.068, y + h - 0.068]) bolt(pipe, [0.054, at, z], X, 0.007);
    }
  }
  cube(detail, 0.009, 0.065, 0.154, 0.058, 1.539, wide * 0.38);
  atX(markings, 0.063, wide * 0.38 - 0.065, wide * 0.38 + 0.065, 1.514, 1.561, 1,
    [[0, 0.25], [1, 0.25], [1, 0.5], [0, 0.5]]);
  for (let i = 0; i < 4; i += 1) cube(detail, 0.006, 0.013, 0.27, 0.056, 0.27 + i * 0.034, wide / 2);
  for (let k = 0; k < 5; k += 1) cube(rim, 0.012, 0.018, wide * 0.4, 0.04, 1.72 + k * 0.035, wide * 0.42);
  rod(pipe, [0.075, 0.92, wide - 0.08], [0.075, 1.22, wide - 0.08], 0.016, 6);
  for (const y of [0.92, 1.22]) rod(pipe, [0.035, y, wide - 0.08], [0.075, y, wide - 0.08], 0.012, 5);
  for (const y of [0.4, 1.0, 1.55]) cube(rim, 0.02, 0.05, wide - 0.1, -0.01, y, wide / 2);
  for (const z of [0.07, wide - 0.07]) cube(pipe, 0.013, high - 0.13, 0.024, -0.026, high / 2, z);
  for (const y of [0.16, high - 0.16]) cube(pipe, 0.013, 0.022, wide - 0.14, -0.025, y, wide / 2);
  // On its inside, a rack of two bars and a holster box.
  for (const y of [1.18, 1.38]) rod(pipe, [-0.04, y, 0.12], [-0.04, y, wide - 0.12], 0.01, 5);
  cube(rim, 0.05, 0.2, 0.12, -0.035, 0.75, wide / 2);
}

///////////////
// Crates and nets
///////////////

// A crate [x0, x1, z0, z1, top] on `base`: its body, framed at its edges, with a stencil on the face
// toward the walkway.
function crate(of, [x0, x1, z0, z1, top, light], base, seed) {
  const [w, d, h] = [x1 - x0, z1 - z0, top - base];
  const [cx, cy, cz] = [(x0 + x1) / 2, (base + top) / 2, (z0 + z1) / 2];
  eased(of(light ? 'cargoLight' : 'cargoDark'), w, h, d, cx, cy, cz, 0.02);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) eased(of('rib'), 0.05, h, 0.05, cx + sx * (w / 2 - 0.02), cy, cz + sz * (d / 2 - 0.02), 0.016);
  for (const sz of [-1, 1]) eased(of('rib'), w, 0.045, 0.05, cx, top - 0.02, cz + sz * (d / 2 - 0.02), 0.016);
  const face = cx < 0 ? x1 + 0.003 : x0 - 0.003;
  const toward = cx < 0 ? 1 : -1;
  const row = seed % 4;
  const uv = [[0, 1 - (row + 1) / 4], [1, 1 - (row + 1) / 4], [1, 1 - row / 4], [0, 1 - row / 4]];
  const [sh, sw] = [Math.min(0.14, h * 0.3), Math.min(0.5, d * 0.6)];
  quad(of('stencil'), [[face, cy - sh / 2, cz + toward * sw / 2], [face, cy - sh / 2, cz - toward * sw / 2], [face, cy + sh / 2, cz - toward * sw / 2], [face, cy + sh / 2, cz + toward * sw / 2]], [toward, 0, 0], uv);
  const handle = Math.min(0.2, d * 0.4);
  cube(of('rubRail'), 0.016, 0.06, handle + 0.025, face + toward * 0.008, cy + h * 0.25, cz);
  eased(of('edge'), 0.021, 0.015, handle, face + toward * 0.023, cy + h * 0.26, cz, 0.0075);
  for (const side of [-1, 1]) {
    cube(of('rubRail'), 0.024, 0.053, 0.041, face + toward * 0.012, cy + h * 0.29, cz + side * d * 0.37);
    cube(of('edge'), 0.018, 0.012, 0.034, face + toward * 0.024, cy + h * 0.29, cz + side * d * 0.37);
  }
}

// The crates under the nets on the starboard wall aft, as stacks of [x0, x1, z0, z1, top, light],
// each crate on the one before it in its stack.
const NETTED = [
  [[-1.48, -1.08, -9.75, -9.02, 0.62, false], [-1.46, -1.12, -9.65, -9.1, 1.08, true]],
  [[-1.47, -1.1, -8.95, -8.12, 0.5, true], [-1.45, -1.14, -8.85, -8.25, 0.9, false], [-1.4, -1.18, -8.7, -8.4, 1.18, true]],
  [[-1.48, -1.08, -8.02, -7.05, 0.72, false], [-1.44, -1.12, -7.85, -7.28, 1.12, true]],
];
const freights = [[0, 1.09], [0.22, 1.105], [0.36, 1.21], [0.53, 1.23],
  [0.63, 0.92], [0.73, 1.15], [0.9, 1.15], [1, 0.73]];

function ribbon(into, a, b, across, width, toward) {
  const d = add(a, across, width / 2);
  const e = add(b, across, width / 2);
  const f = add(b, across, -width / 2);
  const g = add(a, across, -width / 2);
  // Its edges lean away from the middle, so the webbing takes the light as a round cord does.
  const [near, far] = [unit(add(toward, across, 0.8)), unit(add(toward, across, -0.8))];
  quad(into, [d, e, f, g], toward, undefined, [near, near, far, far]);
}

function net(into, knots, at, nu, nv, toward, wide) {
  const point = (i, k) => at(i / nu, k / nv);
  for (let i = 0; i <= nu; i += 1) {
    for (let k = 0; k < nv; k += 1) {
      const a = point(i, k);
      const b = point(i, k + 1);
      ribbon(into, a, b, Z, wide, toward);
    }
  }
  for (let k = 0; k <= nv; k += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = add(point(i, k), toward, 0.002);
      const b = add(point(i + 1, k), toward, 0.002);
      const v = unit(sub(point(i, Math.min(nv, k + 1)), point(i, Math.max(0, k - 1))));
      ribbon(into, a, b, v, wide * (k % 3 === 0 ? 1.2 : 0.89), toward);
      if (k % 2 === 0 && i % 2 === 0) ribbon(knots, a, add(a, v, wide), Z, wide * 0.65, toward);
    }
  }
}

// The crates and the net thrown over them, tied high on the wall and sagging between its ties, its
// skirt down their faces to the deck (frame 37); and the nets slung overhead between the frames,
// with soft bundles in them and loose ends hanging (frame 39).
function cargo(of) {
  let seed = 0;
  for (const stack of NETTED) {
    stack.forEach((box, i) => crate(of, box, i === 0 ? 0 : stack[i - 1][4], seed++));
  }
  const [z0, z1] = [FIT.nets.from - 0.05, FIT.nets.to + 0.05];
  const ties = [z0, HOLD.frames[1], z1];
  const crates = NETTED.flatMap((stack) => stack.map((box, i) => ({ box, bottom: i ? stack[i - 1][4] : 0 })));
  const sagAt = (z) => {
    const k = ties.findIndex((t, i) => z >= t && z <= ties[i + 1]);
    const [a, b] = [ties[Math.max(0, k)], ties[Math.max(0, k) + 1]];
    return Math.sin(Math.PI * (z - a) / (b - a));
  };
  const at = (u, v) => {
    const z = z0 + (z1 - z0) * u;
    const sag = sagAt(z);
    const j = freights.findIndex(([k]) => k >= u);
    const [u0, y0] = freights[Math.max(0, j - 1)];
    const [u1, y1] = freights[Math.max(1, j)];
    const top = THREE.MathUtils.lerp(y0, y1, (u - u0) / (u1 - u0));
    const P0 = [-1.53, 1.8 - 0.31 * sag];
    const P1 = [FIT.nets.x + 0.01 + 0.039 * sag, top + 0.065];
    const P2 = [FIT.nets.x - 0.022 + 0.046 * sag, 0.08];
    const first = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
    const second = P1[1] - P2[1];
    const s = v * (first + second);
    const [x, y] = s <= first ? [P0[0] + (P1[0] - P0[0]) * s / first, P0[1] + (P1[1] - P0[1]) * s / first] : [P1[0] + (P2[0] - P1[0]) * (s - first) / second, P1[1] - (s - first)];
    const wave = Math.sin((u * 4 + v * 2) * Math.PI) * Math.sin(v * Math.PI);
    const jitter = z + 0.065 * wave;
    const drape = y - 0.15 * sag * Math.sin(v * Math.PI);
    let front = -1.56;
    for (const { box: [, edge, from, to, top], bottom } of crates) {
      const clearance = Math.max(from - jitter, jitter - to, bottom - drape, drape - top, 0);
      if (clearance < 0.13) front = Math.max(front, edge + 0.022 - 1.8 * clearance);
    }
    return [Math.max(front, x - 0.12 * Math.sin(v * Math.PI) * sag + 0.025 * wave), drape, jitter];
  };
  net(of('rope'), of('webStitch'), at, 14, 8, X, 0.028);
  for (const z of ties) {
    cube(of('rubRail'), 0.056, 0.085, 0.057, -1.53, 1.82, z);
    rod(of('edge'), [-1.491, 1.788, z - 0.024], [-1.491, 1.788, z + 0.024], 0.011, 6);
  }
  for (const u of [0.12, 0.48, 0.87]) {
    const a = at(u, 0.55);
    cable(of('strapping'), [a, add(a, Y, -0.12), add(add(a, Y, -0.24), Z, 0.07)], 0.012, 5, 4);
    cube(of('edge'), 0.018, 0.041, 0.038, a[0] + 0.015, a[1] - 0.02, a[2]);
  }
  // Overhead, between the frames, from the head's corner across toward the middle.
  const spans = [[HOLD.frames[1] + D0, HOLD.frames[2] - D0], [HOLD.frames[2] + D0, HOLD.frames[3] - D0], [HOLD.frames[3] + D0, FIT.nets.overhead[1]]];
  spans.forEach(([a, b], n) => {
    const over = (u, v) => [-HOLD.chamfer + 0.82 * v, HOLD.roof - 0.08 - 0.2 * Math.sin(Math.PI * u) * (0.3 + 0.7 * Math.sin(Math.PI * v)), a + (b - a) * u];
    net(of('rope'), of('webStitch'), over, 6, 4, [0, -1, 0], 0.017);
    for (const [u, v, size] of [[0.4, 0.45, 0.16], [0.62, 0.6, 0.12]]) {
      const p = over(u, v);
      lump(of(n % 2 ? 'cloth' : 'wad'), [p[0], p[1] + size * 0.45, p[2]], [X, Y, Z], [size * 1.34, size * 0.56, size * 1.34], BALL);
    }
    for (let k = 0; k < 3; k += 1) {
      const p = over(0.2 + 0.3 * k + 0.05 * n, 0.15 + 0.3 * hash(n * 5 + k));
      rod(of('strapping'), p, [p[0] + 0.02, Math.max(1.98, p[1] - 0.16 - 0.14 * hash(n * 7 + k)), p[2] + 0.03], 0.012, 4);
    }
    for (const u of [0, 1]) for (const v of [0, 1]) {
      const anchor = over(u, v);
      rod(of('edge'), anchor, add(anchor, Y, 0.073), 0.01, 5);
    }
  });
}

///////////////
// Shelves and clutter forward
///////////////

// Shelves and hanging kit on the port wall forward (frame 36): aft, a low cabinet with a slanted
// front under a box of amber lamps, bags and a pan hung over it; forward, open shelves of boxes,
// cans, a coil of rope and folded cloth, more bags hung over them.
function shelves(of) {
  const [a, b] = [FIT.shelves.from, FIT.shelves.to];
  const split = HOLD.frames.find((z) => z > a && z < b) ?? (a + b) / 2;
  const x0 = 1.22;
  const x1 = HOLD.half;
  // The low cabinet, aft.
  const [c0, c1] = [a, split - 0.15];
  solid(of, [[x0, 0], [x1, 0], [x1, 0.92], [x0 + 0.18, 0.92], [x0, 0.7]], [[0, 0, 0], X, Y, Z], [c0, c1], 0.018, 0.016, { side: 'cabinetSteel', front: 'cabinetSteel', back: 'cabinetSteel' });
  // Its slanted face: a panel of keys and lamps, and a seam along it.
  const slant = (d, h, z) => [x0 + 0.18 * d, 0.7 + 0.22 * d, z + h];
  const lifted = (d, z) => add(slant(d, 0, z), unit([-0.22, 0.18, 0]), 0.003);
  quad(of('grille'), [lifted(0.2, c0 + 0.12), lifted(0.2, c0 + 0.46), lifted(0.8, c0 + 0.46), lifted(0.8, c0 + 0.12)], [-1, 1, 0]);
  for (let k = 0; k < 4; k += 1) block(of(k % 3 ? 'amberLamp' : 'red'), add(slant(0.5, 0, c0 + 0.17 + k * 0.08), [-0.6, 0.6, 0], 0.006), [[0, 0, 1], unit([0.18, 0.22, 0]), unit([-0.22, 0.18, 0])], [0.018, 0.012, 0.004]);
  const rampUp = unit([0.18, 0.22, 0]);
  const normal = unit([-0.22, 0.18, 0]);
  const axes = [Z, rampUp, normal];
  const panel = (d, z, lift = 0.006) => add(slant(d, 0, z), normal, lift);
  const selector = c1 - 0.28;
  block(of('rubRail'), panel(0.51, selector), axes, [0.156, 0.103, 0.007]);
  block(of('gunSteel'), panel(0.67, selector, 0.016), axes, [0.123, 0.05, 0.01]);
  for (let k = 0; k < 5; k += 1) {
    const z = selector - 0.09 + k * 0.046;
    block(of(k === 2 ? 'softWhite' : 'edge'), panel(0.71, z, 0.029), axes, [0.011, 0.012, 0.008]);
    block(of('rim'), panel(0.36, z, 0.018), axes, [0.014, 0.027, 0.009]);
  }
  for (const z of [c0 + 0.04, c1 - 0.04]) rod(of('edge'), panel(0.02, z, 0.016), panel(0.98, z, 0.016), 0.013, 5);
  cube(of('frame'), 0.012, 0.6, 0.02, x0 - 0.006, 0.36, (c0 + c1) / 2 + 0.12);
  for (let k = 0; k < 7; k += 1) cube(of('rim'), 0.012, 0.02, c1 - c0 - 0.16, x0 - 0.006, 0.12 + k * 0.045, (c0 + c1) / 2);
  cube(of('frame'), 0.014, 0.012, c1 - c0, x0 - 0.007, 0.7, (c0 + c1) / 2);
  cube(of('slabBox'), 0.012, 0.12, 0.3, x0 + 0.09, 0.82, (c0 + c1) / 2 - 0.1);
  const station = (c0 + c1) / 2;
  for (const z of [c0 + 0.025, c1 - 0.025]) {
    cube(of('edge'), 0.024, 0.69, 0.025, x0 - 0.006, 0.355, z);
    bolt(of('rubRail'), [x0 - 0.024, 0.61, z], [-1, 0, 0], 0.011);
  }
  for (let i = 0; i < 3; i += 1) {
    cable(of(i === 1 ? 'copper' : 'pipe'), [
      [x1 + 0.048, 2.19, station - 0.35 + i * 0.072],
      [x1 - 0.02, 1.89, station - 0.27 + i * 0.084],
      [x1 - 0.028, 1.8 - i * 0.044, station + 0.04 + i * 0.075],
      [x1 - 0.08, 1.61, station + 0.12 + i * 0.01],
    ], 0.016 - i * 0.002, 10, 5);
  }
  // The amber lamp box over it, and the kit hung either side.
  eased(of('slabBox'), 0.12, 0.34, 0.32, x1 - 0.06, 1.52, (c0 + c1) / 2 + 0.12, 0.022);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) cube(of('amberLamp'), 0.008, 0.02, 0.02, x1 - 0.124, 1.58 - i * 0.06, (c0 + c1) / 2 + 0.06 + j * 0.06);
  for (let k = 0; k < 4; k += 1) cube(of('rim'), 0.008, 0.012, 0.22, x1 - 0.124, 1.42 - k * 0.03, (c0 + c1) / 2 + 0.12);
  const hang = (at, size, cloth) => {
    rod(of('pipe'), [x1 - 0.02, at[1] + size[1] + 0.12, at[2]], [x1 - 0.16, at[1] + size[1] + 0.12, at[2]], 0.01, 4);
    rod(of('strapping'), [x1 - 0.15, at[1] + size[1] + 0.12, at[2]], [at[0], at[1] + size[1] * 0.8, at[2]], 0.008, 4);
    const [x, y, z] = at;
    lump(of(cloth), at, [X, unit([0, 1, 0.19]), unit([0, -0.19, 1])], size);
    lump(of('wad'), [x - size[0] * 0.73, y + size[1] * 0.2, z], [X, Y, Z], [size[0] * 0.35, size[1] * 0.48, size[2] * 0.75]);
    for (const side of [-1, 1]) {
      // The strap lies round the bag's front, from over its neck to under its foot.
      const strap = Array.from({ length: 11 }, (_, k) => {
        const t = Math.PI * (0.5 - k / 10);
        return [x - size[0] * 0.89 * Math.cos(t), y + size[1] * (0.85 * Math.sin(t) + 0.11 * side * size[2] / size[1]), z + side * size[2] * 0.58 - 0.17 * size[1] * Math.sin(t)];
      });
      for (let k = 1; k < strap.length; k += 1) {
        const t = Math.PI * (0.5 - (k - 0.5) / 10);
        ribbon(of('webStitch'), strap[k - 1], strap[k], Z, 0.017, unit([-Math.cos(t) / size[0], Math.sin(t) / size[1], 0]));
      }
    }
  };
  hang([x1 - 0.12, 1.62, c0 + 0.12], [0.08, 0.2, 0.12], 'cloth');
  hang([x1 - 0.1, 1.5, c1 - 0.08], [0.07, 0.15, 0.1], 'wad');
  put(of('pipe'), new THREE.CylinderGeometry(0.15, 0.15, 0.025, 36), [x1 - 0.05, 1.95, (c0 + c1) / 2 - 0.15], [0, 0, Math.PI / 2]);
  put(of('gunSteel'), new THREE.CylinderGeometry(0.117, 0.13, 0.033, 36), [x1 - 0.068, 1.95, station - 0.15], [0, 0, Math.PI / 2]);
  put(of('edge'), new THREE.TorusGeometry(0.135, 0.008, 8, 36), [x1 - 0.071, 1.95, station - 0.15], [0, Math.PI / 2, 0]);
  rod(of('pipe'), [x1 - 0.08, 1.82, station - 0.15], [x1 - 0.08, 1.62, station - 0.17], 0.017, 6);
  // The open shelves, forward.
  const [s0, s1] = [split + 0.15, b];
  for (const z of [s0, s1]) cube(of('frame'), x1 - x0, 1.75, 0.04, (x0 + x1) / 2, 0.875, z);
  for (const y of [0.42, 1.02, 1.58]) {
    cube(of('cargoDark'), x1 - x0, 0.032, s1 - s0, (x0 + x1) / 2, y, (s0 + s1) / 2);
    cube(of('edge'), 0.026, 0.024, s1 - s0, x0 + 0.01, y + 0.005, (s0 + s1) / 2);
    cube(of('rubRail'), 0.025, 0.078, s1 - s0, x0 + 0.014, y - 0.039, (s0 + s1) / 2);
  }
  const boxes = [[0.435, 0.04, 0.34, 0.25, 'crate'], [0.435, 0.42, 0.2, 0.18, 'crateLight'], [1.035, 0.12, 0.24, 0.28, 'redCase'], [1.035, 0.7, 0.14, 0.3, 'crateLight'], [1.595, 0.5, 0.18, 0.4, 'crate']];
  for (const [y, z, h, w, look] of boxes) {
    const center = s0 + z + w / 2;
    const top = y + h;
    eased(of(look), 0.24, h, w, x0 + 0.15, y + h / 2, center, 0.016);
    eased(of('edge'), 0.246, 0.012, w + 0.005, x0 + 0.15, top - 0.022, center, 0.006);
    cube(of('rubRail'), 0.024, 0.027, w * 0.51, x0 + 0.023, y + h * 0.64, center);
    cube(of('edge'), 0.011, 0.013, w * 0.34, x0 + 0.008, y + h * 0.65, center);
  }
  for (let k = 0; k < 3; k += 1) {
    const x = x0 + 0.12;
    const z = s0 + 0.70 + k * 0.12;
    const height = 0.16 + k * 0.028;
    const radii = [0.048, 0.035, 0.043];
    const r = radii[k];
    put(of(k === 1 ? 'copper' : 'pipe'), new THREE.CylinderGeometry(r * 0.87, r, height, 20), [x, 0.437 + height / 2, z]);
    put(of('edge'), new THREE.CylinderGeometry(r * 0.84, r * 0.79, 0.017, 20), [x, 0.44 + height, z]);
    rod(of('rubRail'), [x, 0.47, z], [x, 0.492, z], r + 0.001, 7);
  }
  put(of('rope'), new THREE.TorusGeometry(0.11, 0.035, 10, 28), [x0 + 0.16, 1.07, s0 + 0.24], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  put(of('rope'), new THREE.TorusGeometry(0.08, 0.03, 10, 28), [x0 + 0.16, 1.13, s0 + 0.24], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  lump(of('cloth'), [x0 + 0.15, 1.66, s0 + 0.25], [X, Y, Z], [0.12, 0.06, 0.16]);
  lump(of('wad'), [x0 + 0.15, 1.71, s0 + 0.28], [X, Y, Z], [0.1, 0.05, 0.13]);
  hang([x1 - 0.12, 1.89, s1 - 0.25], [0.092, 0.124, 0.13], 'cloth');
  for (const [i, z] of [s0 + 0.05, s1 - 0.07].entries()) {
    cable(of('strapping'), [[x1, 2.08, z], [x0 + 0.025, 1.84, z + 0.028], [x0 + 0.01, 1.58, z - 0.045], [x0 + 0.035, 1.37 - i * 0.08, z + 0.046]], 0.012, 7, 4);
  }
}

// A portable power case with the pressed red front, slanted side readout and cast carry rails.
function redCase(of) {
  const [x, , z] = FIT.redCase;
  const [w, h, d] = [0.5, 0.34, 0.36];
  const face = z - d / 2;
  const shoulder = 0.275;
  const base = [[x - w / 2, 0.02], [x + w / 2, 0.02], [x + w / 2, shoulder],
    [x + w * 0.4, h], [x - w * 0.4, h], [x - w / 2, shoulder]];
  solid(of, base, [[0, 0, 0], X, Y, Z], [face, z + d / 2], 0.02, 0.014,
    { side: (i) => (i === 3 ? 'cabinetSteel' : 'cargoDark'), edge: 'cargoDark', back: 'caseRed', front: 'cargoDark' });
  atZ(of('recess'), face - 0.002, x - 0.203, x + 0.203, 0.052, 0.263, -1);
  for (let i = 0; i < 10; i += 1) cube(of('caseRed'), 0.41, 0.009, 0.012, x, 0.059 + i * 0.022, face - 0.007, ['+w']);
  for (const off of [-0.139, -0.053, 0.048, 0.137]) cube(of('caseRed'), 0.012, 0.21, 0.015, x + off, 0.158, face - 0.011);
  cube(of('edge'), 0.102, 0.047, 0.01, x + 0.048, 0.198, face - 0.016);
  atZ(of('stencil'), face - 0.022, x + 0.004, x + 0.093, 0.178, 0.219, -1, [[1, 0], [0, 0], [0, 0.25], [1, 0.25]]);
  bevel(of, [x + w / 2 + 0.006, 0.155, z - 0.085], [0.025, 0.196, 0.117], 0.022, 'rubRail', 'edge', 'slabBox');
  for (let i = 0; i < 5; i += 1) cube(of(i < 2 ? 'statusAmber' : 'softWhite'), 0.008, 0.011, 0.018, x + w / 2 + 0.021, 0.08 + i * 0.033, z - 0.086);
  for (const side of [-1, 1]) {
    rod(of('edge'), [x + side * w * 0.315, h + 0.011, z - 0.141], [x + side * w * 0.315, h + 0.011, z + 0.141], 0.01, 6);
    cube(of('rubRail'), 0.24, 0.027, 0.055, x, 0.025, z + side * 0.125, ['-v']);
  }
  cable(of('pipe'), [[x - 0.109, h, z], [x - 0.088, h + 0.048, z], [x + 0.088, h + 0.048, z], [x + 0.109, h, z]], 0.012, 8, 6);
}

function forwardCrates(of) {
  crate(of, [-1.48, -1.1, -2.07, -1.25, 0.58, false], 0, 11);
  crate(of, [-1.45, -1.15, -1.95, -1.4, 0.98, true], 0.58, 12);
  for (const z of [-1.86, -1.46]) rod(of('strapping'), [-1.1, 0.02, z], [-1.14, 0.99, z], 0.014, 4);
}

// The separate service cabinet, forward on the starboard wall (frame 39).
function closedCabinet(of) {
  const [x0, x1, z0, z1, high] = [-1.59, -1.27, -0.57, 0.27, 2.07];
  const center = (z0 + z1) / 2;
  const x = (x0 + x1) / 2;
  const width = z1 - z0;
  bevel(of, [x, high / 2, center], [x1 - x0, high - 0.01, width], 0.047, 'rubRail', 'edge', 'cabinetSteel');
  bevel(of, [x1 + 0.015, 1.018, center - 0.056], [0.045, 1.88, 0.642], 0.038, 'frame', 'edge', 'cabinetSteel');
  for (const z of [z0 + 0.088, z1 - 0.223]) {
    for (const y of [0.24, 1.8]) bolt(of('edge'), [x1 + 0.04, y, z], X, 0.009);
  }
  const control = z1 - 0.058;
  inset(of, (g) => stadium([x1 + 0.016, 0.9, control], Z, Y, 0.83 + g, 0.081 + g, 4), X, 'rubRail', 'edge');
  bevel(of, [x1 + 0.043, 1.014, control], [0.052, 0.248, 0.104], 0.014, 'slabBox', 'rubRail');
  for (let i = 0; i < 4; i += 1) {
    cube(of(i === 3 ? 'statusAmber' : 'softWhite'), 0.009, 0.022, 0.028, x1 + 0.073, 1.074 - i * 0.039, control - 0.021);
    cube(of('edge'), 0.006, 0.01, 0.014, x1 + 0.073, 1.074 - i * 0.039, control + 0.019);
  }
  cube(of('recess'), 0.021, 0.34, 0.55, x1 + 0.028, 1.82, center - 0.048);
  for (let i = 0; i < 7; i += 1) {
    const y = 1.692 + i * 0.039;
    cube(of('warmLens'), 0.011, 0.021, 0.494, x1 + 0.047, y, center - 0.048, ['-u']);
    cube(of('rubRail'), 0.026, 0.012, 0.52, x1 + 0.052, y + 0.012, center - 0.048);
  }
  for (const dz of [-0.048, 0, 0.048]) cube(of('rubRail'), 0.013, 0.363, 0.008, x1 + 0.048, 1.78, control + dz);
  rod(of('pipe'), [x1 + 0.056, 0.88, z0 + 0.14], [x1 + 0.056, 1.13, z0 + 0.14], 0.013, 7);
  for (const y of [0.88, 1.13]) rod(of('edge'), [x1 + 0.019, y, z0 + 0.14], [x1 + 0.055, y, z0 + 0.14], 0.011, 6);
  cable(of('strapping'), [[-1.48, 2.34, z0 - 0.03], [-1.32, 2.12, z0 + 0.08], [-1.31, 2.19, z1 - 0.11], [-1.44, 2.38, z1 + 0.16]], 0.013, 12, 5);
  cable(of('pipe'), [[-1.49, 2.3, z1 + 0.11], [-1.37, 2.03, z1 + 0.16], [-1.37, 1.35, z1 + 0.22], [-1.53, 1.12, z1 + 0.27]], 0.025, 10, 6);
  cable(of('strapping'), [[-1.46, 2.23, z0 - 0.1], [-1.31, 1.95, z0 - 0.13], [-1.34, 1.56, z0 - 0.14], [-1.46, 1.69, z0 - 0.26]], 0.02, 10, 5);
}

// The port wall aft of the slabs, by the doorway: a rope coiled on a bracket and a hard case.
function portAft(of) {
  const [z0, z1] = BAYS[1];
  const mz = (z0 + z1) / 2;
  cube(of('frame'), 0.14, 0.05, 0.3, 1.52, 1.55, mz);
  put(of('rope'), new THREE.TorusGeometry(0.17, 0.028, 12, 36), [1.47, 1.35, mz], [0, Math.PI / 2, 0]);
  put(of('rope'), new THREE.TorusGeometry(0.15, 0.028, 12, 36), [1.43, 1.33, mz + 0.02], [0, Math.PI / 2, 0]);
  crate(of, [1.12, 1.5, z0 + 0.05, z1 - 0.1, 0.45, false], 0, 21);
  for (const dz of [-0.218, 0.22]) {
    const z = mz + dz;
    put(of('cargoDark'), new THREE.CylinderGeometry(0.051, 0.06, 0.36, 20), [1.457, 0.66, z]);
    rod(of('pipe'), [1.457, 0.835, z], [1.457, 0.875, z], 0.034, 7);
    cube(of('rubRail'), 0.105, 0.038, 0.115, 1.45, 0.55, z);
  }
}

///////////////
// Build
///////////////

function scratchedPlate(pen, w, h, base, seed, scale = 1) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 680; i += 1) {
    const x = w * hash(seed + i * 3.73);
    const y = h * hash(seed + i * 7.29);
    pen.fillStyle = i % 3 ? 'rgba(21, 19, 16, 0.06)' : 'rgba(210, 196, 165, 0.05)';
    pen.fillRect(x, y, scale * (0.9 + 13 * hash(seed + i * 4.9)), 0.7 + hash(i + seed) * 1.4);
  }
  for (let i = 0; i < 18; i += 1) {
    const x = w * hash(seed + i * 2.61);
    const y = h * hash(seed + i * 11.31);
    const r = w * (0.05 + 0.15 * hash(i * 3.66));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, i % 3 ? 'rgba(34, 27, 17, 0.18)' : 'rgba(180, 156, 113, 0.14)');
    stain.addColorStop(1, 'rgba(64, 51, 36, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function castPlate(pen, w, h) {
  pen.fillStyle = '#3B3A33';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 1100; k += 1) {
    const x = w * hash(k * 7.3 + 59);
    const y = h * hash(k * 4.9 + 32);
    const r = 0.6 + 1.25 * hash(k + 40);
    pen.fillStyle = k % 3 ? 'rgba(22, 24, 23, 0.36)' : 'rgba(121, 116, 100, 0.23)';
    pen.beginPath();
    pen.ellipse(x, y, r, 0.68 * r, 0.37, 0, Math.PI * 2);
    pen.fill();
  }
  for (let i = 0; i < 100; i += 1) {
    const x = w * hash(i * 7.3 + 5);
    const y = h * hash(i * 4.9 + 6);
    const dx = w * (0.015 - 0.03 * hash(i + 81));
    const dy = h * (0.011 + 0.03 * hash(i + 44));
    pen.lineWidth = 0.35 + 1.1 * hash(i + 23);
    pen.strokeStyle = i % 3 ? 'rgba(141, 143, 133, 0.13)' : 'rgba(22, 23, 23, 0.21)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + dx * 1.8, y + dy * 0.24, x + dx, y + dy);
    pen.stroke();
  }
}

function deckSteel(pen, w, h) {
  scratchedPlate(pen, w, h, '#494D4C', 477, 1.3);
  pen.fillStyle = '#272B29';
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(0, 0, w, 2);
  pen.fillStyle = 'rgba(162, 152, 132, 0.24)';
  pen.fillRect(2, 2, w - 2, 1);
  pen.fillRect(2, 2, 1, h - 2);
  for (const x of [7, w - 7]) for (const y of [7, h - 7]) {
    pen.fillStyle = '#2B302E';
    pen.fillRect(x - 1.5, y - 1.5, 3, 3);
    pen.fillStyle = 'rgba(181, 176, 161, 0.35)';
    pen.fillRect(x - 1, y - 1, 2, 1);
  }
}

// The stencils on the crates and cabinets: rows of the galaxy's script, pale on nothing.
function stencils() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      pen.save();
      pen.translate(0, (i * h) / 4);
      stencil(pen, w, h / 4, 11 + i * 7, '#BDB6A0');
      pen.restore();
    }
  });
  return new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9, metalness: 0.1, map, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

// A puff of vapour: soft grey-white, see-through, fading to nothing at its edge.
let cloud = null;
function vapourTexture() {
  cloud ??= canvasTex(128, 128, (pen, w, h) => {
    for (let i = 0; i < 26; i += 1) {
      const a = hash(i * 4.7 + 2) * Math.PI * 2;
      const d = 0.31 * w * Math.sqrt(hash(i * 3.1 + 15));
      const x = w * 0.5 + Math.cos(a) * d;
      const y = h * 0.5 + Math.sin(a) * d * 0.8;
      const r = w * (0.13 + 0.11 * hash(i * 4.5 + 22));
      const puff = pen.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, 'rgba(255,255,255,0.25)');
      puff.addColorStop(0.38, 'rgba(255,255,255,0.14)');
      puff.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = puff;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  return cloud;
}

export function build({ zones }) {
  const zone = zones.hold;
  const s = surfaces();
  const lit = painted((pen, w, h) => scratchedPlate(pen, w, h, '#5B5D56', 801), [192, 192], { rough: 0.74, metal: 0.35, bump: 0.008, metre: true });
  const own = {
    lens: s.lens.clone(),
    red: s.lampRed.clone(),
    greenStrip: s.greenStrip.clone(),
    inside: s.lockerGlow.clone(),
    rackLamp: s.lampRed.clone(),
    glow: basic('#272B26'),
    lit,
  };
  const steel = (shade, seed, metal = 0.43) =>
    painted((pen, w, h) => scratchedPlate(pen, w, h, shade, seed), [192, 192], { rough: 0.76, metal, bump: 0.009, metre: true });
  const cloth = s.cover.clone();
  cloth.color.set('#82725A');
  cloth.flatShading = false;
  const wad = s.quilt.clone();
  wad.color.set('#625A4A');
  wad.flatShading = false;
  const rope = s.rope.clone();
  rope.color.set('#918060');
  rope.side = THREE.DoubleSide;
  const webStitch = rope.clone();
  webStitch.color.set('#A69272');
  const materials = {
    ...s, ...own, cloth, wad, rope, webStitch,
    wallSteel: steel('#484743', 673),
    ribFace: steel('#686357', 487, 0.36),
    ceilingSteel: steel('#474642', 227, 0.28),
    deckSteel: painted(deckSteel, [192, 192], { rough: 0.76, metal: 0.43, bump: 0.007, metre: true }),
    slat: steel('#4F4D43', 88, 0.33),
    cargoDark: steel('#4D4B41', 221, 0.24),
    cargoLight: steel('#6F6B59', 332, 0.2),
    cabinetSteel: steel('#646965', 313, 0.32),
    caseRed: steel('#822E23', 181, 0.31),
    softWhite: basic('#C8D1C8'),
    rubRail: std('#42423A', { rough: 0.74, metal: 0.32, flat: false }),
    edge: std('#878173', { rough: 0.61, metal: 0.4, flat: false }),
    cage: std('#554E40', { rough: 0.75, metal: 0.16, flat: false }),
    hatchGlow: basic('#6C7B73'),
    warmSlot: basic('#827255'),
    warmLens: basic('#E1CAA2'),
    cast: painted(castPlate, [256, 384], { rough: 0.79, metal: 0.36, bump: 0.003 }),
    castRim: std('#53524E', { rough: 0.58, metal: 0.57, flat: false }),
    lockerMount: std('#53544D', { rough: 0.7, metal: 0.43, flat: false }),
    gunSteel: std('#525554', { rough: 0.51, metal: 0.45, flat: false }),
    gunEdge: std('#888477', { rough: 0.59, metal: 0.44, flat: false }),
    gunGrip: std('#373632', { rough: 0.77, metal: 0.18, flat: false }),
    statusAmber: basic('#D59441'),
    stencil: stencils(),
  };
  // The hold's metal is worn (wear.js): olive-grey plate grimed brown, darkest low down, paint
  // chipped through to bare steel on the frames, the deck and what hands reach. The shared
  // surfaces are worn as copies, so the other rooms keep their own; lamps and glow are left alone.
  // Each takes a photographed set too, for the grain, dents and scratches of the thing it is.
  const hold = { ship: 'razorcrest', room: 'room', ahead: 0, tint: '#FFF0DC', dirt: '#3A2C1E', scale: 1.8, grime: 0.72, chips: 0.012, relief: 0.4, bare: '#A39E92', contrast: 1.4, mirror: 0.6, fill: 5.4 };
  const SETS = {
    plate: { set: 'steel', setScale: 1.3, setStrength: [0.8, 1.2, 0.8] },
    riveted: { set: 'panels', setScale: 1.6, setStrength: [0.4, 1, 0.7] },
    brushed: { set: 'metal', setScale: 0.45, setStrength: [1.1, 1.6, 0.9] },
    tread: { set: 'plate', setScale: 0.8, setStrength: [0.6, 0.8, 0.6] },
    paint: { set: 'painted', setScale: 1.3, setStrength: [0.07, 1, 0.7] },
    casting: { set: 'steel', setScale: 0.7, setStrength: [0.6, 0.7, 1] },
    moulded: { set: 'plastic', setScale: 0.3, setStrength: [1.2, 2.5, 1.2] },
    woven: { set: 'canvas', setScale: 0.3, setStrength: [0.9, 2, 1] },
  };
  const worn = (material, set, o = {}) => wear(material, { ...hold, ...SETS[set], ...o });
  const FINISHES = { wall: 'plate', panel: 'plate', rib: 'brushed', worn: 'tread', pipe: 'brushed', copper: 'brushed', crate: 'paint' };
  for (const [name, set] of Object.entries(FINISHES)) if (s[name]) materials[name] = worn(s[name].clone(), set);
  if (s.deck) {
    materials.deck = s.deck.clone();
    materials.deck.roughness = 0.35;
    worn(materials.deck, 'tread', { scale: 1.4, grime: 0.8, chips: 0.02, low: 0.3, mirror: 0.45, spread: 0.25 });
  }
  for (const name of ['wallSteel', 'slat', 'cabinetSteel']) worn(materials[name], 'plate');
  worn(materials.ceilingSteel, 'riveted');
  for (const name of ['cargoDark', 'cargoLight']) worn(materials[name], 'paint', { chips: 0.02 });
  worn(materials.cast, 'casting', { grime: 0.6, chips: 0.004 });
  worn(materials.ribFace, 'plate', { grime: 0.8, chips: 0.02, relief: 0.5, contrast: 1.6 });
  // The deck is wet-dark steel: smoother, so the lamps' pools shine on it.
  materials.deckSteel.roughness = 0.32;
  worn(materials.deckSteel, 'tread', { scale: 1.4, grime: 0.8, chips: 0.02, relief: 0.4, low: 0.3, mirror: 0.45, spread: 0.25 });
  worn(materials.caseRed, 'paint', { chips: 0.03, bare: '#9A8E80' });
  for (const name of ['rubRail', 'edge', 'castRim', 'gunSteel', 'gunEdge', 'lockerMount', 'cage']) worn(materials[name], 'brushed', { chips: 0.02, mirror: 0.5 });
  worn(materials.gunGrip, 'moulded', { chips: 0.01 });
  for (const name of ['cloth', 'wad']) worn(materials[name], 'woven', { grime: 0.45, chips: 0, relief: 0.15, spread: 0.15, mirror: 0 });

  const { all, of } = heaps();
  // The frames, the walls, ceiling and deck between them, and the forward bulkhead.
  HOLD.frames.forEach((z, i) => {
    const skip = i === HOUSED - 1 ? [[1, 1], [1, -1]] : i === HOUSED ? [[-1, 1], [-1, -1]] : [];
    frame(of, z, i, skip);
  });
  BAYS.forEach(([z0, z1], i) => {
    for (const sx of [-1, 1]) if (i !== HOUSED) wall(of, sx, z0, z1, i);
    ceiling(of, z0, z1, i);
  });
  deck(of);
  deckHatch(of);
  bulkhead(of);
  // Port: the slabs and their racks, the chamber, the shelves and the red case.
  SLAB.bays.forEach((z, i) => {
    rack(of, z, i === SLAB.empty ? 'rackLamp' : 'lampGreen');
    if (i !== SLAB.empty) slab(of, [SLAB.x, SLAB_Y, z], 3 + i * 5);
  });
  chamber(of);
  shelves(of);
  redCase(of);
  portAft(of);
  // Starboard: the netted crates and the nets overhead, the locker, and the crates and cabinet
  // forward.
  cargo(of);
  forwardCrates(of);
  locker(of);
  closedCabinet(of);
  const made = {};
  for (const [name, into] of Object.entries(all)) made[name] = mesh(zone, into, materials[name], `razorcrest-hold-${name}`);

  // The locker's door on its hinge, with an unseen box over the whole front to point at.
  const lockerPart = new THREE.Group();
  lockerPart.name = 'razorcrest-locker';
  zone.add(lockerPart);
  const hinge = new THREE.Group();
  hinge.position.set(LK.x, LK_LOW, LK_OPEN[0]);
  lockerPart.add(hinge);
  const leaf = { plate: bin(), rim: bin(), pipe: bin(), detail: bin(), stencil: bin() };
  door(leaf);
  const leafMats = { plate: materials.cabinetSteel, rim: materials.rubRail, pipe: materials.pipe, detail: materials.edge, stencil: materials.stencil };
  for (const [name, into] of Object.entries(leaf)) mesh(hinge, into, leafMats[name], `razorcrest-locker-door-${name}`);
  hitBox(lockerPart, 'razorcrest-locker-reach', 0.12, LK.high, LK.to - LK.from, LK.x + 0.06, LK.high / 2, (LK.from + LK.to) / 2);

  // The chamber: the panel glowing at its back, the lever on its control box, the vapour, an
  // unseen box over its front to point at, and the fresh slab that comes out of it.
  const chamberPart = new THREE.Group();
  chamberPart.name = 'razorcrest-carbonite';
  zone.add(chamberPart);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(CH_OPEN[1] - CH_OPEN[0] - 0.08, CH.high - 0.2), own.glow);
  back.rotation.y = -Math.PI / 2;
  back.position.set(CH_BACK - 0.01, CH.high / 2, CH_MID);
  chamberPart.add(back);
  const lever = new THREE.Group();
  lever.position.set(CH.x - 0.06, 1.2, (CH_OPEN[1] + HOUSE[1]) / 2);
  chamberPart.add(lever);
  const arm = bin();
  rod(arm, [0, 0, 0], [-0.16, 0, 0], 0.012, 6);
  cube(arm, 0.03, 0.03, 0.04, 0, 0, 0);
  mesh(lever, arm, s.pipe, 'razorcrest-chamber-lever');
  const knob = bin();
  rod(knob, [-0.14, 0, 0], [-0.2, 0, 0], 0.02, 8);
  mesh(lever, knob, s.lampRed, 'razorcrest-chamber-grip');
  hitBox(chamberPart, 'razorcrest-carbonite-reach', 0.12, CH.high, CH.to - CH.from + 0.1, CH.x - 0.06, CH.high / 2, CH_MID + 0.05);
  const fresh = new THREE.Group();
  fresh.name = 'razorcrest-fresh-slab';
  zone.add(fresh);
  const slabHeaps = heaps();
  slab(slabHeaps.of, [0, 0, 0], 41);
  for (const [name, into] of Object.entries(slabHeaps.all)) mesh(fresh, into, materials[name], `razorcrest-fresh-${name}`);
  const puffs = Array.from({ length: 20 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: vapourTexture(), color: '#BEBBA9', transparent: true, depthWrite: false, opacity: 0 }));
    sprite.visible = false;
    zone.add(sprite);
    return {
      sprite, z: CH_OPEN[0] + 0.12 + (CH_OPEN[1] - CH_OPEN[0] - 0.24) * hash(i * 3 + 1),
      phase: i / 20, rise: 0.79 + 0.37 * hash(i + 3), out: i % 3 === 0, side: hash(i + 91) - 0.5,
    };
  });

  const lamps = POOLS.map(({ at, color, power, reach }) => {
    const lamp = new THREE.PointLight(color, power, reach, 1.75);
    lamp.position.set(...at);
    zone.add(lamp);
    return lamp;
  });
  zone.add(new THREE.HemisphereLight('#A9A69D', '#343029', 0.44));

  const parts = {
    made, own, hinge, back, lever, fresh, puffs, lamps, power: lamps.map((lamp) => lamp.intensity),
    locker: { at: 0, want: false, seconds: 1.1 },
    freeze: { at: 0, want: false, seconds: 6.0 },
    last: null, phase: 'docked', dipAt: -10,
  };
  // The hold's own shade (shade.js): the locker door swings, the chamber's lever and the fresh
  // slab move, and the nets sway.
  occlude(zone, { skip: [lockerPart, chamberPart, fresh, made.rope, made.webStitch].filter(Boolean) });
  // The deck mirrors the hold itself (probe.js), its lamps pooled down the aisle, not a painted room.
  const mirrored = new Set([materials.deck, materials.deckSteel].filter(Boolean));
  zone.userData.reflect = reflect(zone, {
    at: [0, 1.3, (HOLD.aft + HOLD.fore) / 2],
    box: [[-HOLD.panel, 0, HOLD.aft], [HOLD.panel, HOLD.head, HOLD.fore]],
    only: (o) => mirrored.has(o.material),
    mirror: 0.7, rough: 0.32, lamps: [own.lens, materials.warmLens], glow: 40, bulbs: 0.06, warm: '#FFB060', dim: 0.45, sharp: 0.55, streak: 0.18, contrast: 1.3, pivot: 0.2,
  });
  chamberPart.userData.freeze = parts.freeze;         // for a test to read and set how far the freeze stands
  lockerPart.userData.open = parts.locker;
  pose(parts);
  return parts;
}

///////////////
// Moving
///////////////

const GLOW_DARK = new THREE.Color('#272B26');
const GLOW_ICE = new THREE.Color('#414A46');
const GREEN = new THREE.Color(LAMPS.chamberStrip);
const GREEN_DIM = new THREE.Color('#1F6A3A');
const RED = new THREE.Color('#FF5A36');
const RED_DARK = new THREE.Color('#3A0E0A');
const RACK_GREEN = new THREE.Color('#6DFFA8');
const LINING = 5;
const INSIDE_OFF = new THREE.Color('#3A3428');
const INSIDE_ON = new THREE.Color('#A39276');
const LENS = new THREE.Color(LAMPS.ceiling);
const LENS_OFF = new THREE.Color('#2A2620');

// The locker, `p` open: the door swings in toward the hold and aft, and the inside lights.
function poseLocker(own, p) {
  own.hinge.rotation.y = 1.75 * between(p, 0, 1);
  const on = between(p, 0.05, 0.6);
  // Its lining gives off no light of its own: the lamp along its top lifts the dim fill on it.
  const { wearFinish } = own.own.lit.userData.wear ?? {};
  if (wearFinish) wearFinish.value.w = LINING * (1 + 1.4 * on);
  own.own.inside.color.copy(INSIDE_OFF).lerp(INSIDE_ON, on);
}

// The freeze, `s` through it: the lever pulls down; the back of the chamber catches light and
// vapour pours up and out of it; a block of carbonite rises through it from the grating; the
// vapour clears; the block comes out, is carried aft under the frames, lifted onto the empty rack
// and pushed home, and the rack's lamp turns green.
function poseFreeze(own, s) {
  own.lever.rotation.z = -1.1 * between(s, 0, 0.08);
  const ice = between(s, 0.05, 0.25) - between(s, 0.45, 0.62);
  own.own.glow.color.copy(GLOW_DARK).lerp(GLOW_ICE, ice);
  const working = s > 0.001 && s < 0.999;
  own.own.greenStrip.color.copy(working ? GREEN : GREEN_DIM);
  // Two streams roll through the recess and over the sill as the cast rises.
  const fog = between(s, 0.025, 0.15) - between(s, 0.37, 0.61);
  for (const puff of own.puffs) {
    const q = (s * 3.6 + puff.phase) % 1;
    const fade = Math.sin(Math.PI * q);
    puff.sprite.visible = fog > 0.01;
    if (!puff.sprite.visible) continue;
    const drift = puff.out ? 1.25 * q : 0.36 * q;
    const width = 0.42 + (puff.out ? 1.5 : 1.04) * q;
    puff.sprite.material.opacity = (puff.out ? 0.19 : 0.34) * fog * fade;
    puff.sprite.material.rotation = 0.35 * Math.sin(q * 5 + puff.phase * 6);
    puff.sprite.scale.set(width, width * (puff.out ? 0.69 : 1.08), 1);
    puff.sprite.position.set(
      CH.x + 0.21 - drift,
      (puff.out ? 0.32 : 0.73) + (puff.out ? 1.12 : 1.44) * q * puff.rise,
      puff.z + puff.side * q * (puff.out ? 0.66 : 0.29) + 0.09 * Math.sin(q * 6 + puff.phase * 12),
    );
  }
  const slab = own.fresh;
  slab.visible = s > 0.1;
  const rise = between(s, 0.12, 0.42);
  const out = between(s, 0.6, 0.68);
  const along = between(s, 0.68, 0.86);
  const lift = between(s, 0.86, 0.93);
  const home = between(s, 0.93, 1);
  const inX = CH_BACK - 0.148;
  const standY = 0.04 + SLAB.tall / 2;
  const x = inX + (OUT_X - inX) * out + (SLAB.x - OUT_X) * home;
  const y = (standY - SLAB.tall - 0.1) * (1 - rise) + standY * rise + (LOW_Y - standY) * out + (SLAB_Y - LOW_Y) * lift;
  slab.position.set(x, y, CH_MID + (EMPTY - CH_MID) * along);
  own.own.rackLamp.color.copy(s >= 0.999 ? RACK_GREEN : RED);
}

function pose(own) {
  poseLocker(own, own.locker.at);
  poseFreeze(own, own.freeze.at);
}

// A click says which way a control is to go; idle carries it there at its own pace, so a second
// click part way turns it round where it is.
const aim = (state, own, which) => {
  if (own?.[which]) own[which].want = !!state?.on;
};
const go = (entry, dt) => {
  const step = dt / entry.seconds;
  entry.at = entry.want ? Math.min(1, entry.at + step) : Math.max(0, entry.at - step);
};

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hold-locker', part: 'razorcrest-locker', kind: 'locker', label: 'Weapons locker: open it', seconds: 1.1,
    tip: (own) => (own?.locker.want ? 'Weapons locker: shut it' : 'Weapons locker: open it'),
    move: (p, own, state) => aim(state, own, 'locker'),
  },
  {
    id: 'hold-carbonite', part: 'razorcrest-carbonite', kind: 'lever', label: 'Carbon-freezing chamber: freeze a bounty', seconds: 6.0,
    tip: (own) => (own?.freeze.want ? 'Carbon-freezing chamber: take the last one back' : 'Carbon-freezing chamber: freeze a bounty'),
    move: (p, own, state) => aim(state, own, 'freeze'),
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.hinge) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  for (const which of ['locker', 'freeze']) go(own[which], dt);
  pose(own);
  // The nets sway as the ship shakes.
  const shake = drive.shake ?? 0;
  for (const netting of [own.made.rope, own.made.webStitch]) {
    netting.position.y = 0.01 * shake * Math.sin(t * 14);
    netting.position.x = 0.008 * shake * Math.sin(t * 10 + 1);
  }
  // The pools dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 0.9 ? Math.sin(Math.PI * since / 0.9) * (0.75 + 0.25 * Math.sin(since * 40)) : 0;
  own.lamps.forEach((lamp, i) => {
    lamp.intensity = own.power[i] * (1 - 0.8 * dip);
  });
  own.own.lens.color.copy(LENS).lerp(LENS_OFF, 0.8 * dip);
  // The slabs' red tell-tales blink while a session waits on the owner.
  own.own.red.color.copy(blink(t, drive.cloister) ? RED : RED_DARK);
}
