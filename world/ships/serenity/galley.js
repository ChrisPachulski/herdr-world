// The galley, foredeck hall and crew quarters, in the shared room coordinates.
// The kitchen and sitting nook are built from frames 22–26, the foredeck
// from 27, and the captain's berth and climb from 30–31.

import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, HALL, BUNK, GALLEY, CREW_CABINS, CREW_JOIN, GALLEY_STOOPS, GALLEY_FITTINGS } from './plan.js';
import { COLOURS, LAMPS, bin, quad, block, cube, rod, pipe, plate, mesh, hitBox, hazardEdge, stencil, painted, wallPlate, grime, fill, gate, surfaces, blink, hash, unit, oval, pressureOutline, meshes } from './kit.js';

export const AREAS = ALL.galley;
export const DOORWAYS = WAYS.galley;
export const FITTED = CREW_CABINS.map(({ id }) => id);

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);

///////////////
// Measures
///////////////

// The foredeck hall (LAYOUT.hall): its walls lean out from FOOT at the deck, LEAN for every metre
// they rise, to TOP; the ceiling rises from there to the shoulder line and the ridge.
const HL = LAYOUT.hall;
const FOOT = 1.22;                                // the walls' foot, either side of the middle
const LEAN = 0.17;                                // how far they lean out for every metre up
const KICK = HALL + 0.4;                           // the top of the plain kick under the louvres
const TOP = 9.78;                                 // the top of the louvred walls
const SHOULDER = [0.72, 10.3];                    // where the ceiling's slopes meet the flat over the middle
const RIDGE = HL.ceiling;                         // the ceiling's peak
const AFT = HL.aft;                               // the hall's aft bulkhead, over the galley's steps
const BOW = HL.steps[3];                          // its forward bulkhead, the bridge's oval door in it
const PASS = { half: 0.8, top: 9.9 };             // the way up from the galley: its walls and its ceiling
const HATCH = { wide: 0.9, high: 1.0 };           // a crew hatch's opening
const SLIDE = 0.95;                               // how far a hatch's door slides aft to open
const OVER = HALL + HATCH.high;                   // the hatches' heads, and the louvres over them
const CAPTAIN = LAYOUT.hatches.captain.at;
const sideX = (y) => FOOT + (y - HALL) * LEAN;    // the wall's distance from the middle at height y
const HATCHES = [
  { key: 'captain', han: '船长' },
  { key: 'washZoe', han: '' },
  { key: 'kaylee', han: '' },
  { key: 'jayne', han: '' },
].map((entry, cell) => ({ ...entry, ...LAYOUT.hatches[entry.key], cell }));

// The wall's bays along the hall, the same both sides: louvres; a hatch with louvres over it; the
// plain pocket aft of a hatch that its door slides into, louvres over that too.
const BAYS = [[AFT, 1.55, 'pocket'], [1.55, 2.45, 'hatch'], [2.45, 3.5, 'louvre'], [3.5, 4.55, 'louvre'], [4.55, 5.55, 'pocket'], [5.55, 6.45, 'hatch'], [6.45, 7.5, 'louvre'], [7.5, 8.55, 'louvre'], [8.55, 9.55, 'louvre'], [9.55, BOW, 'louvre']];

// The three steps up to the bridge and the five up from the galley, where the plan's floor rises:
// [z of the riser, height of the tread beyond it].
const BRIDGE_STEPS = [[10.15, HALL + 0.15], [10.3, HALL + 0.3], [10.45, HALL + 0.45]];
const G = { ...LAYOUT.galley, wall: 3.6, soffit: GALLEY + 1.9, inner: 2.7 };  // the galley's walls straight up to `soffit`, then in to `inner` at the ceiling
const UP_STEPS = [1, 2, 3, 4, 5].map((k) => [G.steps[0] + ((G.steps[1] - G.steps[0]) * k) / 6, GALLEY + 0.2 * k]);

// The captain's bunk, under the hall (LAYOUT.bunk).
const BK = LAYOUT.bunk;
const BX = { out: -2.6, in: BK.x[1] };            // its outboard and inboard walls
const BZ = { aft: BK.z[0], fore: BK.z[1] };       // its aft and forward walls
const LID = HALL - 0.15;                          // its ceiling: the underside of the hall's deck
const EAVE = BUNK + 1.25;                         // where the outboard wall meets the ceiling sloping down to it
const SHAFT = { x: [-1.25, -1.95], z: [1.55, 2.45], top: OVER };  // the well up to the captain's hatch
const RUNG = { x: -1.42, z: [1.62, 1.98] };      // the ladder up the well, its two rails
const BED = { at: BK.bed.at, half: BK.bed.half, top: BUNK + 0.5 };
const slopeY = (x) => LID - ((-1.25 - x) * (LID - EAVE)) / (-1.25 - BX.out);  // the ceiling's height outboard of the deck's edge

// The galley (LAYOUT.galley, table, kitchen, lockers, pillar, corner).
const T = LAYOUT.table;
const TABLE_TOP = GALLEY + 0.76;
const K = LAYOUT.kitchen;
const COUNTER = GALLEY + 0.9;
const PORTAL = { wide: 1.24, high: 2.17, round: 2.38, foot: 7, steps: 36 };
const AFT_RIM = { ...PORTAL, wide: 1.31 };
const AFT_DOOR = [GALLEY_STOOPS.aft.x, GALLEY, G.aft];
const RANGE = [-3.4, -4.3];                       // the range's span along the kitchen run
const SINK = [-5.4, -6.0];

///////////////
// Small makers
///////////////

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
  into.uv.push(...(shape.attributes.uv?.array ?? new Float32Array((shape.attributes.position.count) * 2)));
  shape.dispose();
  geometry.dispose();
}

// A stuffed thing, a cushion or a folded blanket: a box with edges rounded to `r`, its broad faces
// crowned by `crown` metres in the middle, lit smooth all over.
function soft(into, w, h, d, r, at, turn, crown = Math.min(w, h, d) * 0.07) {
  const geometry = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
  const positions = geometry.attributes.position;
  const half = [w / 2, h / 2, d / 2];
  const inner = half.map((v) => v - r);
  for (let i = 0; i < positions.count; i += 1) {
    // The six divisions of each side fall on the middle, most of the way out, the rounding's start and the edge.
    const p = [positions.getX(i), positions.getY(i), positions.getZ(i)].map((v, axis) => {
      const step = Math.round((Math.abs(v) / half[axis]) * 3);
      return Math.sign(v) * [0, inner[axis] * 0.6, inner[axis], half[axis]][step];
    });
    const root = p.map((v, axis) => Math.max(-inner[axis], Math.min(inner[axis], v)));
    const normal = unit(p.map((v, axis) => v - root[axis]));
    const [a, b, c] = root.map((v, axis) => 1 - (inner[axis] > 0 ? v / inner[axis] : 1) ** 2);
    const swell = [b * c, a * c, a * b];
    positions.setXYZ(i, ...root.map((v, axis) => v + normal[axis] * (r + crown * swell[axis])));
  }
  put(into, smoothed(geometry, 2), at, turn);
}

// Something turned on a lathe: `profile` ([radius, height] pairs) runs up the outside and, for a
// hollow thing, down the inside; its eased edges are lit round.
function turned(into, profile, at, { sides = 24, turn, scale } = {}) {
  put(into, smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), 0.95), at, turn, scale);
}

const mug = (into, [x, y, z], a = 0) => {
  turned(into, [[0, 0], [0.036, 0], [0.04, 0.004], [0.045, 0.097], [0.0435, 0.1], [0.041, 0.097], [0.037, 0.012], [0, 0.01]], [x, y, z], { sides: 20 });
  put(into, new THREE.TorusGeometry(0.027, 0.005, 6, 12, PI), [x + Math.cos(a) * 0.041, y + 0.052, z - Math.sin(a) * 0.041], [0, a, -PI / 2]);
};
const bottle = (into, at) => turned(into, [[0, 0], [0.036, 0], [0.041, 0.006], [0.041, 0.17], [0.036, 0.2], [0.022, 0.225], [0.0145, 0.245], [0.0135, 0.3], [0.017, 0.303], [0.017, 0.317], [0.013, 0.32], [0, 0.32]], at, { sides: 18 });

// The four corners of a flat rectangle square to the room (panel below), and the way it faces.
function rectangle(axis, x, y, z, u, v) {
  const [sign, dim] = [axis[0] === '-' ? -1 : 1, axis[1]];
  const facing = [dim === 'x' ? sign : 0, dim === 'y' ? sign : 0, dim === 'z' ? sign : 0];
  const [hu, hv] = [u / 2, v / 2];
  if (dim === 'x') return { facing, corners: [[x, y - hv, z + sign * hu], [x, y - hv, z - sign * hu], [x, y + hv, z - sign * hu], [x, y + hv, z + sign * hu]] };
  if (dim === 'z') return { facing, corners: [[x - sign * hu, y - hv, z], [x + sign * hu, y - hv, z], [x + sign * hu, y + hv, z], [x - sign * hu, y + hv, z]] };
  return { facing, corners: [[x - hu, y, z + sign * hv], [x + hu, y, z + sign * hv], [x + hu, y, z - sign * hv], [x - hu, y, z - sign * hv]] };
}

// A pressed panel over four corners: `rings` run inward from its edge, each [rectangle, height],
// the rectangle as shares of the panel ([s0, t0, s1, t1]) and the height in metres toward the room.
// Where the height changes from one ring to the next the metal rolls over in two faces lit as a curve.
function pressed(into, corners, facing, rings, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const n = unit(facing);
  const mix = (a, b, k) => a + (b - a) * k;
  const spot = ([s, t], h) => [0, 1, 2].map((d) => mix(mix(corners[0][d], corners[1][d], s), mix(corners[3][d], corners[2][d], s), t) + n[d] * h);
  const uv = ([s, t]) => [mix(u0, u1, s), mix(v0, v1, t)];
  const points = ([s0, t0, s1, t1]) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
  const way = (from, to) => unit([0, 1, 2].map((d) => corners[to][d] - corners[from][d]));
  const outward = [way(3, 0), way(0, 1), way(0, 3), way(1, 0)];
  for (let i = 1; i < rings.length; i += 1) {
    const [[r0, h0], [r1, h1]] = [rings[i - 1], rings[i]];
    const middle = [r0.map((v, k) => (v + r1[k]) / 2), (h0 + h1) / 2];
    const steps = h0 === h1 ? [[r0, h0], [r1, h1]] : [[r0, h0], middle, [r1, h1]];
    for (let j = 1; j < steps.length; j += 1) {
      const [p, q] = [points(steps[j - 1][0]), points(steps[j][0])];
      for (let k = 0; k < 4; k += 1) {
        const next = (k + 1) % 4;
        const tilt = unit(n.map((v, d) => v + outward[k][d] * Math.sign(h1 - h0)));
        const [a, b] = steps.length === 2 ? [n, n] : j === 1 ? [n, tilt] : [tilt, n];
        quad(into, [spot(p[k], steps[j - 1][1]), spot(p[next], steps[j - 1][1]), spot(q[next], steps[j][1]), spot(q[k], steps[j][1])], n, [uv(p[k]), uv(p[next]), uv(q[next]), uv(q[k])], [a, a, b, b]);
      }
    }
  }
  const [last, height] = rings.at(-1);
  quad(into, points(last).map((p) => spot(p, height)), n, points(last).map(uv));
}

// The rectangle `m` metres in from the edge of a panel `u` by `v` metres.
const within = (u, v, m) => [m / u, m / v, 1 - m / u, 1 - m / v];

// A wall between two of its corners in `count` pressed panels side by side, each raised `depth` from
// a flat border `edge` wide.
function mould(into, corners, facing, count = 1, { edge = 0.055, depth = 0.012, roll = 0.02 } = {}) {
  const [a, b, c, d] = corners;
  const along = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  const [u, v] = [Math.hypot(...b.map((x, i) => x - a[i])) / count, Math.hypot(...d.map((x, i) => x - a[i]))];
  for (let i = 0; i < count; i += 1) {
    const [k0, k1] = [i / count, (i + 1) / count];
    pressed(into, [along(a, b, k0), along(a, b, k1), along(d, c, k1), along(d, c, k0)], facing, [[[0, 0, 1, 1], 0], [within(u, v, edge), 0], [within(u, v, edge + roll), depth]]);
  }
}
const mouldPanel = (into, axis, x, y, z, u, v, count, how) => {
  const { corners, facing } = rectangle(axis, x, y, z, u, v);
  mould(into, corners, facing, count, how);
};

// A cabinet's door on its front at [x, y, z]: a raised frame round the panel its picture shows let
// into it, and the knob over that.
function cabinetFront(bins, axis, x, y, z, u, v) {
  const { corners, facing } = rectangle(axis, x, y, z, u, v);
  const [s, t] = [0.007 / u, 0.007 / v];
  pressed(bins.cabinet, corners, facing, [[[0, 0, 1, 1], 0], [[s, t, 1 - s, 1 - t], 0.01], [[0.14, 0.18, 0.86, 0.6], 0.01], [[0.14 + 2 * s, 0.18 + 2 * t, 0.86 - 2 * s, 0.6 - 2 * t], 0.0015]]);
  const knob = [x, y + v * 0.28, z].map((p, d) => p + facing[d] * 0.02);
  put(bins.bronze, new THREE.SphereGeometry(0.017, 10, 6), knob, [0, 0, 0], facing.map((f) => (f ? 0.75 : 1)));
}

function ventFace(pen, w, h) {
  wallPlate(pen, w, h, '#555B53');
  pen.fillStyle = '#252B26';
  pen.fillRect(w * 0.09, h * 0.12, w * 0.82, h * 0.76);
  for (let row = 0; row < 8; row += 1) {
    pen.fillStyle = row % 2 ? '#747771' : '#626C66';
    pen.fillRect(w * 0.16, h * (0.2 + row * 0.08), w * 0.68, h * 0.026);
  }
}

function statusFace(pen, w, h) {
  pen.fillStyle = '#30342D';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#131E17';
  pen.fillRect(w * 0.07, h * 0.13, w * 0.43, h * 0.7);
  pen.strokeStyle = '#96C889';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.14, h * 0.22, w * 0.26, h * 0.42);
  pen.beginPath();
  for (let i = 0; i < 8; i += 1) pen.lineTo(w * (0.16 + 0.03 * i), h * (0.34 + 0.1 * hash(i + 14)));
  pen.stroke();
  pen.font = '11px monospace';
  pen.fillStyle = '#9CCD92';
  pen.fillText('PRESS', w * 0.134, h * 0.78);
  for (let row = 0; row < 5; row += 1) for (let col = 0; col < 5; col += 1) {
    pen.fillStyle = col === 0 ? (row % 2 ? '#A2402A' : '#EA7952') : (row % 2 ? '#86775C' : '#716E5D');
    pen.fillRect(w * (0.56 + col * 0.072), h * (0.16 + row * 0.14), w * 0.045, h * 0.085);
  }
}

// A flat wall across the room at z, facing `facing` (1 forward, -1 aft), filling the outline
// [[x, y], ...], with holes cut out of it.
function bulkhead(into, points, z, facing, holes = []) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const n = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
    const order = n * facing >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

function aperture(x, y, profile) {
  return pressureOutline(profile).map(([u, v]) => [x + u, y + v]);
}

// A flat rectangle square to the room about [x, y, z], facing along one axis ('+x', '-z', ...),
// `u` by `v` metres, its texture from `uv` ([u0, v0, u1, v1]); u runs to the viewer's right.
function panel(into, axis, x, y, z, u, v, uv = [0, 0, 1, 1]) {
  const { corners, facing } = rectangle(axis, x, y, z, u, v);
  const [u0, v0, u1, v1] = uv;
  quad(into, corners, facing, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// What was built upright at the wall's foot (x = side * FOOT), leant out with the hall's wall: each
// point moved out by LEAN for every metre over the deck, its normal turned with it.
function lean(into, from, side) {
  for (let i = 0; i < from.position.length; i += 3) {
    const [x, y, z] = from.position.slice(i, i + 3);
    into.position.push(x + side * (y - HALL) * LEAN, y, z);
    const [nx, ny, nz] = from.normal.slice(i, i + 3);
    into.normal.push(...unit([nx, ny - side * LEAN * nx, nz]));
  }
  into.uv.push(...from.uv);
}

// A rod sagging between two points by `sag`, in `n` pieces: a cable, a rope, a string of lights.
function swag(a, b, sag, n = 8) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f];
  });
}

// One louvre panel of the hall's wall from a to b at heights low to high, as kit.js louvreWall
// lays them but closer set (frame 27): dark slats PITCH apart, tilted down toward the room, each
// hiding all but a thin slit of the white light behind; a post at its aft edge (and at its
// forward edge when `last`). Into bins.light, bins.slat and bins.frame.
const PITCH = 0.116;                              // from one slat to the next, up the panel
const SLAT = 0.78;                                // how much of each pitch a slat hides
function louvrePanel(bins, a, b, low, high, toward, last = false) {
  const at = (k, y, off = 0) => [a[0] + (b[0] - a[0]) * k + toward[0] * off, y, a[2] + (b[2] - a[2]) * k + toward[2] * off];
  quad(bins.light, [at(0.12, low + 0.08, -0.028), at(0.88, low + 0.08, -0.028), at(0.88, high - 0.08, -0.028), at(0.12, high - 0.08, -0.028)], toward);
  const count = Math.max(3, Math.round((high - low - 0.16) / PITCH));
  const step = (high - low - 0.16) / count;
  cube(bins.slat, 0.035, high - low, 0.13, a[0], (high + low) / 2, a[2] + 0.06);
  for (let j = 0; j < count; j += 1) {
    const y = low + 0.08 + step * (j + 0.5);
    // The blade, its upper edge turned back and its lower one rolled under.
    const [top, foot] = [y + step * SLAT * 0.55, y - step * SLAT * 0.45];
    const blade = [[top - 0.002, -0.012, 1.8], [top, 0, 0.9], [top - 0.012, 0.007, 0.45], [foot + 0.012, 0.031, 0.4], [foot + 0.002, 0.034, -0.1], [foot, 0.026, -1.6]]
      .map(([h, off, up]) => ({ h, off, normal: unit([toward[0], up, toward[2]]) }));
    for (let k = 1; k < blade.length; k += 1) {
      const [p, q] = [blade[k - 1], blade[k]];
      quad(bins.slat, [at(0.06, p.h, p.off), at(0.94, p.h, p.off), at(0.94, q.h, q.off), at(0.06, q.h, q.off)], p.normal.map((v, d) => v + q.normal[d]), undefined, [p.normal, p.normal, q.normal, q.normal]);
    }
  }
  rod(bins.frame, at(0, low, 0.02), at(0, high, 0.02), 0.03, 4);
  if (last) rod(bins.frame, at(1, low, 0.02), at(1, high, 0.02), 0.03, 4);
}

///////////////
// Painters
///////////////

// Four pressed steel sliding leaves and their nameplates.
function hatchAtlas(pen, w, h) {
  const cell = w / HATCHES.length;
  HATCHES.forEach((hatch, i) => {
    pen.save();
    pen.translate(i * cell, 0);
    pen.fillStyle = '#515853';
    pen.fillRect(0, 0, cell, h);
    pen.fillStyle = '#303A37';
    pen.fillRect(cell * 0.09, h * 0.12, cell * 0.82, h * 0.76);
    pen.fillStyle = '#69736A';
    pen.fillRect(cell * 0.114, h * 0.15, cell * 0.772, h * 0.70);
    pen.fillStyle = '#767D70';
    pen.fillRect(cell * 0.114, h * 0.15, cell * 0.772, h * 0.024);
    pen.fillStyle = '#36423E';
    pen.fillRect(cell * 0.225, h * 0.59, cell * 0.55, h * 0.046);
    pen.fillStyle = '#514A35';
    pen.fillRect(cell * 0.2, h * 0.23, cell * 0.6, h * 0.17);
    stencil(pen, cell / 2, h * 0.29, hatch.name, h * 0.062, '#E1D8BB', hatch.han);
    grime(pen, cell, h, 0.63, 9, i + 32);
    pen.restore();
  });
}

// One door of the galley's cabinets, half a metre wide: cream, a grey panel let into it, a round
// knob, the seam to the next.
function cabinetDoor(pen, w, h) {
  pen.fillStyle = '#E3D6B4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9C9A8E';
  pen.fillRect(w * 0.14, h * 0.4, w * 0.72, h * 0.42);
  // Dirt kept in the step round the panel and rubbed along the door's edge.
  pen.strokeStyle = 'rgba(60, 52, 40, 0.35)';
  pen.lineWidth = 1;
  pen.strokeRect(w * 0.14, h * 0.4, w * 0.72, h * 0.42);
  pen.strokeStyle = 'rgba(70, 60, 44, 0.25)';
  pen.strokeRect(0.5, 0.5, w - 1, h - 1);
  grime(pen, w, h, 0.7, 4, 23);
}

// Two of the food lockers stacked, half a metre wide each (frame 25): pale grey boxes in a steel
// frame, each with its round latch, a red tab under it and a small blue label.
function lockerPair(pen, w, h) {
  pen.fillStyle = '#8E918E';
  pen.fillRect(0, 0, w, h);
  for (const y0 of [0, h / 2]) {
    const [x, y, bw, bh] = [w * 0.05, y0 + h * 0.03, w * 0.9, h * 0.42];
    pen.fillStyle = '#8E9995';
    pen.fillRect(x, y, bw, bh);
    pen.strokeStyle = 'rgba(66, 72, 72, 0.85)';
    pen.lineWidth = 2;
    pen.strokeRect(x, y, bw, bh);
    // The steel's lit edge along the box's top and its near side.
    pen.strokeStyle = '#E2E6E4';
    pen.beginPath();
    pen.moveTo(x + 2, y + bh - 2);
    pen.lineTo(x + 2, y + 2);
    pen.lineTo(x + bw - 2, y + 2);
    pen.stroke();
    pen.fillStyle = '#9CA2A2';
    pen.beginPath();
    pen.arc(x + bw * 0.72, y + bh * 0.42, bw * 0.13, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#7C807C';
    pen.lineWidth = 3;
    pen.stroke();
    pen.fillStyle = '#6E726E';
    pen.fillRect(x + bw * 0.64, y + bh * 0.38, bw * 0.16, bh * 0.08);
    pen.fillRect(x + bw * 0.16, y + bh * 0.48, bw * 0.24, bh * 0.05);
    pen.fillStyle = '#5A86B4';
    pen.fillRect(x + bw * 0.1, y + bh * 0.12, bw * 0.2, bh * 0.07);
    pen.fillStyle = '#B23A2A';
    pen.fillRect(x + bw * 0.36, y + bh + h * 0.01, bw * 0.08, h * 0.03);
  }
  grime(pen, w, h, 0.4, 5, 41);
}

// Small square tiles, cream and white, grey grout: the splashback behind the counters.
function splashTiles(pen, w, h) {
  pen.fillStyle = '#8E8A80';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = (i + j * 3) % 5 ? '#E8E2D2' : '#D8D2BE';
      pen.fillRect((i * w) / n + 0.5, (j * h) / n + 0.5, w / n - 1, h / n - 1);
    }
  }
}

function pillarPaint(pen, w, h) {
  pen.fillStyle = '#E4D7B7';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 15; i += 1) {
    const x = w * (0.08 + 0.84 * hash(13 + i * 5));
    const y = h * (i + 0.5) / 15;
    const sign = i % 2 ? 1 : -1;
    pen.lineWidth = 1.3;
    pen.strokeStyle = '#5C6B38';
    pen.beginPath();
    pen.moveTo(x - sign * 25, y + 34);
    pen.bezierCurveTo(x + sign * 12, y + 35, x - sign * 14, y + 18, x, y);
    pen.stroke();
    for (let k = 0; k < 5; k += 1) {
      const lx = x + sign * (k % 2 ? -4 : 9) - k * sign * 3;
      const ly = y + 7 + k * 5;
      pen.fillStyle = k % 2 ? '#47613D' : '#31492B';
      pen.beginPath();
      pen.ellipse(lx, ly, 6, 2.6, sign * (k % 2 ? 0.65 : -0.72), 0, TAU);
      pen.fill();
    }
    for (const [dx, dy, r] of [[0, 0, 5], [7, 4, 3.4], [-6, 6, 3]]) {
      for (let k = 0; k < 6; k += 1) {
        const a = k * TAU / 6;
        pen.fillStyle = ['#85372B', '#B14B40', '#A14235'][k % 3];
        pen.beginPath();
        pen.ellipse(x + dx + Math.cos(a) * r * 0.68, y + dy + Math.sin(a) * r * 0.68, r * 0.68, r * 0.42, a + PI / 2, 0, TAU);
        pen.fill();
      }
      pen.strokeStyle = '#D39471';
      pen.beginPath();
      pen.arc(x + dx, y + dy, r * 0.45, 0.4, 4.6);
      pen.stroke();
    }
  }
  for (let i = 0; i < 850; i += 1) {
    const x = w * hash(i + 203), y = h * hash(i + 657);
    pen.fillStyle = i % 4 ? 'rgba(98,78,52,0.1)' : 'rgba(235,220,189,0.4)';
    pen.fillRect(x, y, 0.5 + hash(i + 41) * 4, 1 + hash(i + 23) * 3);
  }
}

function frieze(pen, w, h) {
  pen.fillStyle = '#CFB887';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    const x = (i + 0.3) * w / 26;
    const y = h * (0.31 + 0.37 * hash(i + 62));
    pen.fillStyle = '#5C6840';
    pen.beginPath();
    pen.ellipse(x + 3, y + 4, 3, 1.1, -0.7, 0, TAU);
    pen.fill();
    pen.fillStyle = '#8C4432';
    pen.fillRect(x, y, 2, 2.5);
  }
  pen.fillStyle = 'rgba(81,57,32,0.28)';
  pen.fillRect(0, h * 0.91, w, h * 0.05);
}

// One metre of the galley's beams: cream steel pierced with rows of round holes (frame 23).
function pierced(pen, w, h) {
  creamPaint(pen, w, h, '#DCCDA6');
  pen.fillStyle = 'rgba(40, 32, 22, 0.4)';
  pen.fillRect(0, 0, w, 0.7);
  pen.fillRect(0, 0, 0.7, h);
  for (let i = 0; i < 10; i += 1) {
    for (const row of [0.3, 0.7]) {
      const [x, y] = [((i + 0.5) * w) / 10, row * h];
      // Each hole in its pressed lip, the lip's lower edge catching the light.
      for (const [r, dy, shade] of [[0.026, 0.4, 'rgba(255, 246, 222, 0.6)'], [0.025, -0.3, 'rgba(90, 74, 48, 0.5)'], [0.019, 0, '#2C241A']]) {
        pen.fillStyle = shade;
        pen.beginPath();
        pen.arc(x, y + dy, w * r, 0, TAU);
        pen.fill();
      }
    }
  }
}

// One metre of the galley's deck: blue-grey boards, scuffed; their seams and grain are the photographed set's.
function galleyDeck(pen, w, h) {
  pen.fillStyle = '#7A878C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = 'rgba(30, 34, 36, 0.12)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 91), 2 + 12 * hash(i + 17), 1.5);
  }
}

// One metre of the rug under the table: woven jute, a darker border band.
function jute(pen, w, h) {
  pen.fillStyle = '#B49A6C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 2) {
    pen.fillStyle = (i / 2) % 2 ? 'rgba(80, 60, 30, 0.16)' : 'rgba(255, 240, 200, 0.1)';
    pen.fillRect(i, 0, 1, h);
    pen.fillRect(0, i, w, 1);
  }
}

// One metre of the cord the chairs are strung with: pale cord crossing in a weave.
function cord(pen, w, h) {
  pen.fillStyle = '#8D7855';
  pen.fillRect(0, 0, w, h);
  const n = 40;
  const [cw, ch] = [w / n, h / n];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = ['#CDB98E', '#BFA97C', '#C6B185'][Math.floor(hash(i * 7 + j * 31) * 3)];
      // Over and under in turn: two strands lie across, then two along.
      if ((i + j) % 2) pen.fillRect(i * cw - 0.3, j * ch + 0.5, cw + 0.6, ch - 1);
      else pen.fillRect(i * cw + 0.5, j * ch - 0.3, cw - 1, ch + 0.6);
    }
  }
}

// One metre of the galley's cream walls between their seams, which stand in relief (mould): paint
// rubbed and run, without a drawn line in it.
function creamPaint(pen, w, h, base = COLOURS.cream) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(60, 50, 36, 0.035)' : 'rgba(255, 248, 230, 0.05)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 2 + 14 * hash(i + 5), 0.7);
  }
}

// The frosted sheet over a ceiling lamp: brightest over its two tubes, falling off to its edge.
function lensFace(pen, w, h) {
  pen.fillStyle = '#E2BE86';
  pen.fillRect(0, 0, w, h);
  for (const y of [0.32, 0.68]) {
    const glow = pen.createLinearGradient(0, h * (y - 0.26), 0, h * (y + 0.26));
    glow.addColorStop(0, 'rgba(255, 238, 200, 0)');
    glow.addColorStop(0.5, 'rgba(255, 240, 208, 1)');
    glow.addColorStop(1, 'rgba(255, 238, 200, 0)');
    pen.fillStyle = glow;
    pen.fillRect(w * 0.03, 0, w * 0.94, h);
  }
  pen.fillStyle = 'rgba(150, 108, 58, 0.14)';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, 0, 1, h);
}

// One metre of the bunk's boards over its panes (frame 31): cream, thin red-brown seams.
function boards(pen, w, h) {
  pen.fillStyle = '#D2BC92';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 52, 30, 0.55)';
  for (let k = 0; k < 4; k += 1) pen.fillRect(0, (k * h) / 4, w, 1);
  pen.fillRect(0, 0, 1, h);
  grime(pen, w, h, 0.3, 8, 77);
}

// One metre of the bunk's frosted amber: ribbed glass lit from behind, brighter in the middle.
function frosted(pen, w, h) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#C8843A');
  glow.addColorStop(0.5, '#E6A64E');
  glow.addColorStop(1, '#C07A34');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = (x / 3) % 2 ? 'rgba(255, 228, 160, 0.25)' : 'rgba(110, 60, 20, 0.22)';
    pen.fillRect(x, 0, 1.5, h);
  }
}

// What the plain materials of these rooms are made of close to: a photographed set each (storyboard/wear),
// under the grime of a hard-used freighter, as kit.js lays them on the shared ones.
const CLOSE = { ship: 'serenity', room: 'room', ahead: 0, dirt: '#4A3E32', scale: 1.3, grime: 0.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.25, bare: '#9A968E' };
const SURFACE = {
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.2, 1.5], mirror: 0.3, grime: 0.25 },
  plate: { set: 'steel', setScale: 0.7, setStrength: [0.7, 1.2, 1], mirror: 0.45, chips: 0.005 },
  bright: { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.7, grime: 0.25 },
  bronze: { set: 'metal', setScale: 0.35, setStrength: [0.6, 1.4, 1], mirror: 0.6, grime: 0.5, fill: 0.45 },
  wood: { set: 'veneer', setScale: 0.8, setStrength: [4, 1.2, 1.5], mirror: 0.2 },
  boards: { set: 'planks', setScale: 2.4, setStrength: [0.5, 1.3, 0.6], mirror: 0.2 },
  timber: { set: 'veneer', setScale: 0.8, setStrength: [1, 0.7, 1.2], mirror: 0.3 },
  hide: { set: 'leather', setScale: 0.5, setStrength: [1, 8, 3], mirror: 0.6, fill: 1.2 },
  cloth: { set: 'canvas', setScale: 0.25, setStrength: [0.8, 1.8, 0.6], mirror: 0, grime: 0.25 },
  glass: { set: 'plastic', setScale: 0.4, setStrength: [0.6, 2, 1.5], mirror: 0.5, grime: 0.2 },
};
const worn = (material, surface) => {
  material.flatShading = false;
  return wear(material, { ...CLOSE, ...SURFACE[surface] });
};

// The materials of these rooms besides the shared ones, made once.
let own = null;
function materials() {
  if (own) return own;
  const s = surfaces();
  // The frosted panes are lit from behind and catch the room's lamps on their own face as well.
  const frost = std('#4A3622', { rough: 0.4, emissive: '#BB976C', ei: 0.85 });
  frost.emissiveMap = canvasTex(128, 128, frosted);
  frost.emissiveMap.wrapS = frost.emissiveMap.wrapT = THREE.RepeatWrapping;
  frost.userData.metrePlate = true;
  worn(frost, 'glass');
  const lens = basic('#FFFFFF');
  lens.map = canvasTex(384, 128, lensFace);
  own = {
    ...s,
    lens,
    cream: painted((pen, w, h) => creamPaint(pen, w, h), [128, 128], { rough: 0.85, metal: 0, metre: true }),
    teal: painted((pen, w, h) => wallPlate(pen, w, h, '#3D504C'), [128, 128], { rough: 0.7, metal: 0.25, bump: 0.005, metre: true }),
    hatch: painted(hatchAtlas, [960, 272], { rough: 0.6, metal: 0.25 }),
    cabinet: painted(cabinetDoor, [96, 160], { rough: 0.7, metal: 0.05 }),
    locker: painted(lockerPair, [96, 192], { rough: 0.45, metal: 0.35 }),
    splash: painted(splashTiles, [128, 128], { rough: 0.35, metal: 0.05, metre: true, bump: 0.6 }),
    pillar: painted(pillarPaint, [256, 768], { rough: 0.8, metal: 0 }),
    frieze: painted(frieze, [512, 96], { rough: 0.85, metal: 0 }),
    beam: painted(pierced, [128, 128], { rough: 0.7, metal: 0.2, metre: true }),
    deckBoards: worn(painted(galleyDeck, [128, 128], { rough: 0.7, metal: 0.1, metre: true }), 'boards'),
    rug: painted(jute, [128, 128], { rough: 0.95, metal: 0, metre: true }),
    cord: painted(cord, [128, 128], { rough: 0.9, metal: 0, metre: true }),
    boards: worn(painted(boards, [128, 128], { rough: 0.8, metal: 0, metre: true, bump: 0.6 }), 'timber'),
    frost,

    oak: worn(std('#5A3D2D', { rough: 0.68 }), 'wood'),
    slat: worn(std('#525E5B', { rough: 0.76, metal: 0.23 }), 'plate'),
    frame: s.rib,
    strut: s.tin,
    step: s.stringer,
    grate: s.grating,
    rope: s.canvas,
    mattress: s.white,
    trunk: s.crateGreen,
    paper: s.white,
    bottle: s.crateGreen,
    candle: s.white,
    apple: s.rust,
    orange: s.copper,
    bread: s.brass,
    counter: s.panel,
    timber: worn(painted((pen, w, h) => {
      pen.fillStyle = '#634639';
      pen.fillRect(0, 0, w, h);
      // The grain, fine and long, run right round the canvas so the metres join.
      for (let i = 0; i < 520; i += 1) {
        pen.fillStyle = i % 3 ? 'rgba(33,22,16,0.16)' : 'rgba(205,165,118,0.12)';
        const [x, y, thin, long] = [w * hash(i * 3), h * hash(i * 7), 0.4 + hash(i * 5) * 0.8, h * (0.2 + 0.6 * hash(i + 7))];
        for (const back of [0, h]) pen.fillRect(x, y - back, thin, long);
      }
    }, [384, 512], { rough: 0.52, metal: 0, metre: true }), 'timber'),
    pale: worn(std('#CDC3A6', { rough: 0.78 }), 'enamel'),
    ceiling: worn(std('#9F9F86', { rough: 0.82 }), 'enamel'),
    shadow: worn(std('#332E28', { rough: 0.77 }), 'enamel'),
    gunmetal: worn(std('#53574B', { rough: 0.62, metal: 0.23 }), 'plate'),
    bronze: worn(std('#A18D68', { rough: 0.51, metal: 0.25 }), 'bronze'),
    blueGrate: basic('#6F82A0'),
    light: basic('#A2A5A9'),
    tube: basic('#FFE2AD'),
    hide: worn(std('#796452', { rough: 0.92 }), 'hide'),
    saddle: worn(std('#9A8165', { rough: 0.92 }), 'hide'),
    linen: worn(std('#BBB09B', { rough: 1, flat: false }), 'cloth'),
    quilt: worn(std('#68706A', { rough: 1, flat: false }), 'cloth'),
    coat: worn(std('#5A4738', { rough: 0.94, flat: false }), 'cloth'),
    display: painted(statusFace, [192, 112], { rough: 0.53, metal: 0.04 }),
    vent: painted(ventFace, [128, 96], { rough: 0.8, metal: 0.12 }),
    drum: worn(std('#9C7A4C', { rough: 0.45, metal: 0.5, flat: false, side: THREE.DoubleSide }), 'bronze'),
    tell: new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false }),
  };
  return own;
}

///////////////
// The foredeck hall
///////////////

// One side of the hall's wall, bay by bay, built upright at its foot and leant out: louvres lit
// from behind between posts, a plain kick under them, a hatch's opening or its plain pocket under
// those over the hatches, and a rail along the top.
function hallWall(bins, side) {
  const up = { light: bin(), slat: bin(), frame: bin(), teal: bin(), rib: bin() };
  const x = side * FOOT;
  const toward = [-side, 0, 0];
  const face = side > 0 ? '-x' : '+x';
  for (const [z0, z1, kind] of BAYS) {
    const low = kind === 'louvre' ? KICK : OVER + 0.05;
    louvrePanel(up, [x, 0, z0], [x, 0, z1], low, TOP, toward, z1 === BOW);
    if (kind !== 'hatch') mouldPanel(up.teal, face, x, (HALL + low) / 2, (z0 + z1) / 2, z1 - z0, low - HALL);
    else cube(up.rib, 0.06, 0.06, z1 - z0, x - side * 0.02, OVER + 0.02, (z0 + z1) / 2);
  }
  cube(up.rib, 0.1, 0.06, BOW - AFT, x - side * 0.03, TOP + 0.03, (AFT + BOW) / 2, ['+v']);
  cube(up.rib, 0.05, 0.08, BOW - AFT, x - side * 0.02, KICK, (AFT + BOW) / 2);
  for (const [name, heap] of Object.entries(up)) lean(bins[name], heap, side);
}

// The hall's section from the top of the wall on one side up over the ridge: [x, y] points.
const roof = (side) => [[side * sideX(TOP), TOP], [side * SHOULDER[0], SHOULDER[1]], [0, RIDGE]];

// The ceiling: its two slopes and the flat over the middle, bay by bay; the zigzag of pale struts
// along each slope (frame 27), the rods along its lines, and a dark rib across it at every post.
function hallCeiling(bins) {
  const middle = [0, 9.2];
  for (const side of [-1, 1]) {
    const r = roof(side);
    for (const [z0, z1] of BAYS) {
      for (let k = 0; k < r.length - 1; k += 1) {
        const [a, b] = [r[k], r[k + 1]];
        const face = [(b[1] - a[1]) * side, (a[0] - b[0]) * side, 0];
        const inward = [middle[0] - (a[0] + b[0]) / 2, middle[1] - (a[1] + b[1]) / 2];
        const down = face[0] * inward[0] + face[1] * inward[1] > 0 ? face : face.map((v) => -v);
        const slope = [[...a, z0], [...a, z1], [...b, z1], [...b, z0]];
        if (k === 0) mould(bins.teal, slope, down, 1, { edge: 0.07 });
        else quad(bins.teal, slope, down);
      }
      // The zigzag: up from the wall's top at the bay's ends to the shoulder at its middle.
      const inset = (p, d = 0.04) => [p[0] * (1 - d / Math.abs(p[0] || 1)), p[1] - d];
      const [lo, hi] = [inset(r[0], 0.05), inset(r[1], 0.05)];
      const zm = (z0 + z1) / 2;
      rod(bins.strut, [...lo, z0], [...hi, zm], 0.022, 4);
      rod(bins.strut, [...hi, zm], [...lo, z1], 0.022, 4);
      rod(bins.strut, [...hi, zm], [side * 0.05, RIDGE - 0.05, zm], 0.018, 4);
    }
    for (const p of r.slice(0, 2)) rod(bins.strut, [p[0] * 0.97, p[1] - 0.04, AFT], [p[0] * 0.97, p[1] - 0.04, BOW], 0.025, 4);
  }
  rod(bins.strut, [0, RIDGE - 0.05, AFT], [0, RIDGE - 0.05, BOW], 0.03, 4);
  for (const [z] of BAYS) {
    const section = [...roof(-1), ...roof(1).reverse().slice(1)].map(([x, y]) => [x * 0.98, y - 0.05]);
    for (let k = 0; k < section.length - 1; k += 1) rod(bins.rib, [...section[k], z], [...section[k + 1], z], 0.035, 4);
  }
}

function hallDeck(bins) {
  const end = BRIDGE_STEPS[0][0];
  const strip = (into, lo, hi, y) => plate(into, [[lo, AFT], [hi, AFT], [hi, end], [lo, end]], y, 1);
  strip(bins.deck, -FOOT, FOOT, HALL);
  for (const side of [-1, 1]) {
    const x = 0.72 * side;
    strip(bins.blueGrate, x - 0.048, x + 0.048, HALL + 0.003);
    strip(bins.grate, x - 0.065, x + 0.065, HALL + 0.006);
    for (const dx of [-0.065, 0.065]) cube(bins.rib, 0.016, 0.015, end - AFT, x + dx, HALL + 0.006, (AFT + end) / 2);
  }
  BRIDGE_STEPS.forEach(([z, y]) => {
    const w = 2 * sideX(y) - 0.04;
    cube(bins.step, w, y - HALL, BOW - z, 0, (HALL + y) / 2, (z + BOW) / 2, ['-v', '+w']);
    hazardEdge(bins.hazard, [-w / 2 + 0.05, z + 0.05], [w / 2 - 0.05, z + 0.05], y + 0.003, 0.08);
  });
  for (const side of [-1, 1]) rod(bins.pipe, [side * (FOOT - 0.06), HALL + 0.07, AFT + 0.05], [side * (FOOT - 0.06), HALL + 0.07, end - 0.05], 0.024, 5);
}

function hallEnds(bins) {
  const over = [[sideX(TOP), TOP], [SHOULDER[0], SHOULDER[1]], [0, RIDGE], [-SHOULDER[0], SHOULDER[1]], [-sideX(TOP), TOP]];
  const wall = [[-FOOT, HALL - 0.27], [FOOT, HALL - 0.27], ...over];
  const rear = { ...PORTAL, wide: 1.43, high: 2.16, rim: 0.1, deep: 0.14 };
  const front = { wide: 1.6, high: 2.1, rim: 0.16, deep: 0.3 };
  bulkhead(bins.teal, wall, AFT, 1, [aperture(0, HALL - 0.05, rear)]);
  oval(bins.gunmetal, [0, HALL - 0.05, AFT], 0, rear);
  bulkhead(bins.teal, wall, BOW - 0.08, -1, [aperture(0, HALL + 0.45, front)]);
  oval(bins.rim, [0, HALL + 0.45, BOW], PI, front);
}

function hatches(bins) {
  for (const hatch of HATCHES) {
    const [x, , z] = hatch.at;
    const side = Math.sign(x);
    const up = heaps(['rim', 'bronze']);
    const fx = side * FOOT;
    const [z0, z1] = [z - HATCH.wide / 2, z + HATCH.wide / 2];
    for (const zz of [z0 - 0.035, z1 + 0.035]) cube(up.rim, 0.07, HATCH.high + 0.07, 0.065, fx - side * 0.012, HALL + (HATCH.high + 0.04) / 2, zz);
    cube(up.rim, 0.07, 0.06, HATCH.wide + 0.13, fx - side * 0.012, OVER + 0.04, z);
    cube(up.bronze, 0.07, 0.024, HATCH.wide + 0.08, fx - side * 0.02, HALL + 0.012, z);
    for (const [name, heap] of Object.entries(up)) lean(bins[name], heap, side);
  }
}

// A crew hatch's door at z in the wall on `side`, just outboard of the wall: its face from the
// canvas of hatches (cell), facing into the hall, leaning with the wall.
function door(into, side, z, cell) {
  const n = HATCHES.length;
  const [z0, z1] = [z - HATCH.wide / 2 - 0.03, z + HATCH.wide / 2 + 0.03];
  const [y0, y1] = [HALL, OVER + 0.02];
  const [x0, x1] = [side * (sideX(y0) + 0.03), side * (sideX(y1) + 0.03)];
  const [u0, u1] = [cell / n, (cell + 1) / n];
  const corners = side > 0 ? [[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]] : [[x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1]];
  // Its middle pressed out of the frame round it, where the picture has them.
  pressed(into, corners, unit([-side, LEAN, 0]), [[[0, 0, 1, 1], 0], [[0.09, 0.12, 0.91, 0.88], 0], [[0.114, 0.15, 0.886, 0.85], 0.014]], [u0, 0, u1, 1]);
}

// A hatch's door in a group of its own that slides aft along its track into the wall, its pull and
// the track: all of it the part worked, named serenity-hatch-<key>.
function slidingHatch(zone, m, hatch) {
  const part = new THREE.Group();
  part.name = `serenity-hatch-${hatch.key.toLowerCase()}`;
  zone.add(part);
  const leaf = new THREE.Group();
  part.add(leaf);
  const [x, , z] = hatch.at;
  const side = Math.sign(x);
  const face = bin();
  door(face, side, z, hatch.cell);
  mesh(leaf, face, m.hatch, `${part.name}-door`);
  const pull = bin();
  const px = side * (sideX(HALL + 0.55) + 0.0);
  cube(pull, 0.04, 0.05, 0.22, px, HALL + 0.55, z + HATCH.wide / 2 - 0.22);
  cube(pull, 0.05, HATCH.high - 0.1, 0.04, side * (sideX(HALL + 0.5) - 0.01), HALL + 0.5, z + HATCH.wide / 2 + 0.01);
  mesh(leaf, pull, m.bronze, `${part.name}-pull`);
  const track = bin();
  cube(track, 0.04, 0.04, HATCH.wide + SLIDE + 0.1, side * (sideX(OVER) - 0.02), OVER + 0.1, z - SLIDE / 2);
  mesh(part, track, m.stringer, `${part.name}-track`);

  hitBox(part, '', 0.1, 0.21, 0.16, side * (sideX(HALL + 0.62) - 0.06), HALL + 0.62, z + HATCH.wide / 2 + 0.07);
  for (const dy of [0.52, 0.72]) {
    const pad = new THREE.Mesh(roundedBox(0.034, 0.12, 0.12, 0.011, 2), m.bronze);
    pad.position.set(side * (sideX(HALL + dy) - 0.035), HALL + dy, z + HATCH.wide / 2 + 0.075);
    part.add(pad);
  }
  return { leaf, open: 0 };
}

// The captain's hatch: as any other, a lever on its forward jamb, and a lamp over it, green while
// it is open.
function captainHatch(zone, m) {
  const hatch = HATCHES.find((entry) => entry.key === 'captain');
  const made = slidingHatch(zone, m, hatch);
  const part = zone.getObjectByName('serenity-hatch-captain');
  const [, , z] = CAPTAIN;
  const lever = bin();
  const x = -(sideX(HALL + 0.62) - 0.04);
  rod(lever, [x, HALL + 0.62, z + HATCH.wide / 2 + 0.12], [x + 0.14, HALL + 0.86, z + HATCH.wide / 2 + 0.12], 0.016, 5);
  cube(lever, 0.06, 0.12, 0.06, x, HALL + 0.6, z + HATCH.wide / 2 + 0.12);
  mesh(part, lever, m.stringer, 'serenity-hatch-captain-lever');
  const tell = new THREE.Mesh(roundedBox(0.03, 0.04, 0.08, 0.012, 2), m.tell.clone());
  tell.position.set(-(sideX(OVER + 0.12) - 0.04), OVER + 0.12, z + HATCH.wide / 2 + 0.1);
  zone.add(tell);
  return { leaf: made.leaf, tell };
}

function garland(bins) {
  for (const side of [-1, 1]) {
    const x = side * (sideX(TOP) - 0.06);
    for (const [z0, z1] of BAYS) {
      const run = swag([x, TOP + 0.025, z0], [x, TOP + 0.025, z1], 0.074, 6);
      pipe(bins.cable, run, 0.005, 3);
      rod(bins.bronze, [x - side * 0.01, TOP - 0.025, z0], [x + side * 0.06, TOP + 0.015, z0], 0.012, 4);
      if (side > 0) for (const [bx, by, bz] of run.slice(1, -1)) {
        put(bins.tube, new THREE.SphereGeometry(0.012, 8, 5), [bx, by - 0.013, bz], [0, 0, 0], [0.72, 1.5, 0.72]);
      }
    }
  }
  for (const [z0, z1] of [[1.55, 3.5], [3.5, 5.55], [5.55, 7.5]]) {
    const run = swag([0.74, SHOULDER[1] - 0.033, z0], [0.74, SHOULDER[1] - 0.033, z1], 0.18, 7);
    pipe(bins.rope, run, 0.012, 5);
    for (const z of [z0, z1]) rod(bins.bronze, [0.74, SHOULDER[1] - 0.06, z], [0.76, SHOULDER[1], z], 0.012, 4);
  }
}

///////////////
// The captain's bunk
///////////////

// The bunk's shell: deck; ceiling, flat under the hall's deck and sloping down outboard to the eave,
// the well up to the hatch through it; the outboard wall under the eave; the inboard, aft and
// forward walls; and the well's walls up to the hatch.
function bunkShell(bins) {
  plate(bins.deck, [[BX.out, BZ.aft], [BX.in, BZ.aft], [BX.in, BZ.fore], [BX.out, BZ.fore]], BUNK, 1);
  plate(bins.boards, [[SHAFT.x[0], BZ.aft], [BX.in, BZ.aft], [BX.in, BZ.fore], [SHAFT.x[0], BZ.fore]], LID, -1);
  // The slope, either side of the well and outboard of it.
  const slope = (x0, x1, z0, z1) => quad(bins.boards, [[x0, slopeY(x0), z0], [x1, slopeY(x1), z0], [x1, slopeY(x1), z1], [x0, slopeY(x0), z1]], unit([0.6, -1, 0]));
  slope(SHAFT.x[0], BX.out, BZ.aft, SHAFT.z[0]);
  slope(SHAFT.x[0], BX.out, SHAFT.z[1], BZ.fore);
  slope(SHAFT.x[1], BX.out, SHAFT.z[0], SHAFT.z[1]);
  panel(bins.boards, '+x', BX.out, (BUNK + EAVE) / 2, (BZ.aft + BZ.fore) / 2, BZ.fore - BZ.aft, EAVE - BUNK);
  // The aft and forward walls up to the slope, and the inboard wall.
  for (const [z, facing] of [[BZ.aft, 1], [BZ.fore, -1]]) {
    bulkhead(z === BZ.aft ? bins.teal : bins.boards, [[BX.out, BUNK], [BX.in, BUNK], [BX.in, LID], [SHAFT.x[0], LID], [BX.out, EAVE]], z, facing);
  }
  panel(bins.boards, '-x', BX.in, (BUNK + LID) / 2, (BZ.aft + BZ.fore) / 2, BZ.fore - BZ.aft, LID - BUNK);
  // The well: its two ends and outboard side from the slope up to the hatch's head, its top, and
  // the edge of the hall's deck it rises past.
  const [sx0, sx1] = SHAFT.x;
  for (const [z, axis] of [[SHAFT.z[0], '+z'], [SHAFT.z[1], '-z']]) {
    const facing = axis === '+z' ? 1 : -1;
    bulkhead(bins.teal, [[sx0, LID], [sx0, SHAFT.top], [sx1, SHAFT.top], [sx1, slopeY(sx1)]], z, facing);
  }
  panel(bins.teal, '+x', sx1, (slopeY(sx1) + SHAFT.top) / 2, (SHAFT.z[0] + SHAFT.z[1]) / 2, SHAFT.z[1] - SHAFT.z[0], SHAFT.top - slopeY(sx1));
  panel(bins.teal, '-y', (sx0 + sx1) / 2, SHAFT.top, (SHAFT.z[0] + SHAFT.z[1]) / 2, sx0 - sx1, SHAFT.z[1] - SHAFT.z[0]);
  panel(bins.edge, '-x', sx0, (LID + HALL) / 2, (SHAFT.z[0] + SHAFT.z[1]) / 2, SHAFT.z[1] - SHAFT.z[0], HALL - LID);
  // A kick along the foot of the walls, and the ribs across the ceiling.
  cube(bins.wood, 0.03, 0.12, BZ.fore - BZ.aft, BX.in - 0.015, BUNK + 0.06, (BZ.aft + BZ.fore) / 2, ['+u']);
  for (const z of [1.2, 2.9]) cube(bins.wood, BX.in - SHAFT.x[0], 0.06, 0.08, (BX.in + SHAFT.x[0]) / 2, LID - 0.03, z, ['+v']);
}

// A frosted pane, its face swelling a little from the frame `hidden` metres over its edge.
const pane = (bins, axis, x, y, z, u, v, hidden = 0) => mouldPanel(bins.frost, axis, x, y, z, u, v, 1, { edge: hidden + 0.001, roll: 0.04, depth: 0.006 });

// The amber screens (frames 30 and 31): frosted panes lit from behind in wooden frames, two rows
// over a low one, along the inboard wall and the inboard ends of the aft and forward walls.
function screens(bins) {
  const rows = [BUNK + 0.12, BUNK + 0.55, BUNK + 1.07, BUNK + 1.65];  // the frames' rails
  const run = (axis, fixed, from, to, cols) => {
    const along = (k) => from + ((to - from) * k) / cols;
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows.length - 1; r += 1) {
        const [a, b] = [along(c), along(c + 1)];
        const [y0, y1] = [rows[r], rows[r + 1]];
        const mid = (a + b) / 2;
        if (axis[1] === 'x') pane(bins, axis, fixed, (y0 + y1) / 2, mid, Math.abs(b - a), y1 - y0, 0.03);
        else pane(bins, axis, mid, (y0 + y1) / 2, fixed, Math.abs(b - a), y1 - y0, 0.03);
      }
    }
    const off = axis[0] === '-' ? -0.025 : 0.025;
    for (let k = 0; k <= cols; k += 1) {
      const p = along(k);
      if (axis[1] === 'x') cube(bins.wood, 0.05, rows[3] - rows[0] + 0.06, 0.05, fixed + off, (rows[0] + rows[3]) / 2, p);
      else cube(bins.wood, 0.05, rows[3] - rows[0] + 0.06, 0.05, p, (rows[0] + rows[3]) / 2, fixed + off);
    }
    for (const y of rows) {
      const long = Math.abs(to - from) + 0.05;
      if (axis[1] === 'x') cube(bins.wood, 0.05, 0.05, long, fixed + off, y, (from + to) / 2);
      else cube(bins.wood, long, 0.05, 0.05, (from + to) / 2, y, fixed + off);
    }
  };
  run('-x', BX.in - 0.012, BZ.aft + 0.16, BZ.fore - 0.12, 2);
  run('+z', BZ.aft + 0.01, -1.06, BX.in - 0.1, 1);
  run('+z', BZ.aft + 0.01, -2.39, -1.9, 1);
  for (const z of [1.42, 2.29, 3.07]) {
    cube(bins.oak, 0.047, 0.66, 0.74, BX.out + 0.032, BUNK + 0.86, z);
    for (const dy of [-0.16, 0.16]) pane(bins, '+x', BX.out + 0.057, BUNK + 0.86 + dy, z, 0.675, 0.26);
  }
  cube(bins.bronze, 0.076, 0.045, 2.15, BX.out + 0.041, BUNK + 1.21, 2.245);
  for (const x of [-1.73, -1.28]) {
    cube(bins.shadow, 0.23, 0.075, 0.055, x, BUNK + 1.35, BZ.aft + 0.035);
    cube(bins.tube, 0.18, 0.027, 0.019, x, BUNK + 1.35, BZ.aft + 0.066);
  }
  pipe(bins.pipe, [[-1.48, BUNK + 2.04, BZ.aft + 0.044], [-1.48, BUNK + 1.62, BZ.aft + 0.05],
    [-1.56, BUNK + 1.56, BZ.aft + 0.055], [-1.65, BUNK + 1.59, BZ.aft + 0.05],
    [-1.68, BUNK + 1.82, BZ.aft + 0.044]], 0.019, 5);
  run('-z', BZ.fore - 0.01, -1.35, BX.in - 0.1, 2);
  // The sliding screen's track over the inboard wall, and its latch.
  cube(bins.wood, 0.08, 0.06, BZ.fore - BZ.aft - 0.1, BX.in - 0.05, rows[3] + 0.08, (BZ.aft + BZ.fore) / 2);
  cube(bins.pipe, 0.03, 0.12, 0.03, BX.in - 0.06, BUNK + 0.9, 2.0);
}

// The ladder up the well: two rails running on above the hatch's sill as handholds, rungs between.
function ladder(into) {
  const [za, zb] = RUNG.z;
  for (const z of [za, zb]) rod(into, [RUNG.x, BUNK, z], [RUNG.x, HALL + 0.75, z], 0.025, 6);
  for (const z of [za, zb]) rod(into, [RUNG.x, HALL + 0.75, z], [SHAFT.x[1] + 0.03, HALL + 0.75, z], 0.022, 5);
  for (let y = BUNK + 0.28; y < HALL - 0.1; y += 0.28) rod(into, [RUNG.x, y, za], [RUNG.x, y, zb], 0.018, 5);
  for (const z of [za, zb]) cube(into, 0.06, 0.04, 0.06, RUNG.x, BUNK + 0.02, z);
}

// The bed in its alcove under the slope: a wooden frame and its drawers, the mattress under a grey
// blanket turned back at the head, a pillow; a shelf along the outboard wall with a book on it.
function bed(bins) {
  const [bx, bz] = BED.at;
  const [hx, hz] = BED.half;
  const [x0, x1, z0, z1] = [bx - hx, bx + hx, bz - hz, bz + hz];
  cube(bins.wood, x1 - x0, BED.top - 0.14 - BUNK, z1 - z0, bx, (BUNK + BED.top - 0.14) / 2, bz, ['-v']);
  for (const dz of [-0.5, 0.5]) cube(bins.oak, 0.01, 0.2, 0.8, x1 + 0.005, BUNK + 0.18, bz + dz, ['-u']);
  for (const dz of [-0.5, 0.5]) cube(bins.pipe, 0.02, 0.025, 0.16, x1 + 0.02, BUNK + 0.2, bz + dz, ['-u']);
  soft(bins.mattress, x1 - x0 - 0.06, 0.12, z1 - z0 - 0.06, 0.04, [bx, BED.top - 0.08, bz], undefined, 0);
  cube(bins.blanket, x1 - x0 - 0.02, 0.03, z1 - z0 - 0.6, bx, BED.top - 0.005, z0 + (z1 - z0 - 0.6) / 2, ['-v']);
  cube(bins.blanket, 0.02, 0.14, z1 - z0 - 0.6, x1 - 0.005, BED.top - 0.07, z0 + (z1 - z0 - 0.6) / 2, ['-u']);
  cube(bins.blanket, x1 - x0 - 0.05, 0.05, 0.14, bx, BED.top + 0.01, z1 - 0.66, ['-v']);

  soft(bins.linen, 0.68, 0.14, 0.34, 0.06, [bx - 0.05, BED.top + 0.061, z1 - 0.29], [0, 0.06, -0.04]);
  soft(bins.quilt, 0.94, 0.07, 1.42, 0.034, [bx - 0.015, BED.top + 0.018, z0 + 0.76]);
  for (let k = 0; k < 5; k += 1) {
    const x = bx - 0.34 + k * 0.16;
    rod(bins.quilt, [x, BED.top + 0.021, z1 - 0.6], [x + 0.015, BED.top + 0.022, z0 + 0.1], 0.004, 3);
  }
  // The alcove's post at the foot of its mouth, and the shelf.
  cube(bins.wood, 0.08, slopeY(x1) - BUNK, 0.08, x1 + 0.04, (BUNK + slopeY(x1)) / 2, z1 + 0.04);
  cube(bins.wood, 0.24, 0.03, 1.3, BX.out + 0.12, BUNK + 1.05, bz + 0.2);
  cube(bins.leather, 0.16, 0.22, 0.04, BX.out + 0.1, BUNK + 1.18, bz + 0.6);
  cube(bins.oak, 0.16, 0.2, 0.035, BX.out + 0.1, BUNK + 1.17, bz + 0.65);
  can(bins.tin, 0.04, 0.12, BX.out + 0.12, BUNK + 1.065, bz - 0.2);
}

// The desk against the forward wall with a book, papers and a bottle on it; the footlocker by the
// ladder; the coat on its hook on the aft wall (frame 31).
function furniture(bins) {
  const [dx, dz] = BK.desk.at;
  const [hx, hz] = BK.desk.half;
  const top = BUNK + 0.74;
  cube(bins.wood, 2 * hx, 0.04, 2 * hz, dx, top, dz);
  for (const [sx, sz] of [[-1, -1], [1, -1]]) cube(bins.oak, 0.04, top - BUNK, 0.04, dx + sx * (hx - 0.04), (BUNK + top) / 2, dz + sz * (hz - 0.04));
  cube(bins.oak, 2 * hx - 0.04, 0.12, 0.02, dx, top - 0.08, dz - hz + 0.02);
  cube(bins.leather, 0.18, 0.04, 0.26, dx - 0.08, top + 0.04, dz - 0.05);
  cube(bins.paper, 0.22, 0.01, 0.3, dx + 0.08, top + 0.025, dz + 0.05, ['-v']);
  bottle(bins.bottle, [dx + 0.18, top + 0.02, dz + 0.18]);
  // The footlocker: a trunk with bands and a hasp.
  const [fx, fz] = BK.ladder;
  cube(bins.trunk, 0.56, 0.4, 0.4, fx, BUNK + 0.2, fz);
  for (const dzz of [-0.12, 0.12]) cube(bins.rust, 0.57, 0.41, 0.03, fx, BUNK + 0.2, fz + dzz);
  cube(bins.brass, 0.06, 0.08, 0.02, fx, BUNK + 0.33, fz + 0.205);
// The hook and folded shoulders, with lapels, sleeves and a separate hem.
  const [cx, cz] = [-1.12, BZ.fore - 0.08];
  pipe(bins.steel, [[cx, BUNK + 1.91, cz + 0.06], [cx, BUNK + 1.91, cz], [cx, BUNK + 1.95, cz - 0.018]], 0.013, 5);
  soft(bins.coat, 0.31, 0.69, 0.14, 0.069, [cx, BUNK + 1.48, cz - 0.025], [0, 0.12, 0.08], 0);
  for (const side of [-1, 1]) soft(bins.coat, 0.12, 0.53, 0.12, 0.055, [cx + side * 0.16, BUNK + 1.465, cz], [0, 0, side * 0.18], 0);
  rod(bins.leather, [cx - 0.085, BUNK + 1.8, cz - 0.095], [cx + 0.015, BUNK + 1.59, cz - 0.108], 0.013, 4);
  rod(bins.oak, [cx + 0.08, BUNK + 1.8, cz - 0.099], [cx - 0.025, BUNK + 1.55, cz - 0.105], 0.009, 4);
}

function bunkLamp(zone, bins) {
  const [x, y, z] = [-0.72, BUNK + 1.96, BZ.fore - 0.19];
  cube(bins.bronze, 0.1, 0.09, 0.045, x, y, BZ.fore - 0.02);
  pipe(bins.steel, [[x, y, BZ.fore], [x, y, z + 0.06], [x, y - 0.045, z]], 0.014, 5);
  put(bins.bronze, new THREE.CylinderGeometry(0.039, 0.078, 0.095, 28, 1, true), [x, y - 0.1, z], [0, 0, 0.19]);
  put(bins.tube, new THREE.CylinderGeometry(0.063, 0.063, 0.015, 28, 1), [x + 0.01, y - 0.15, z]);
  const shade = [-2.24, BUNK + 1.29, 2.49];
  rod(bins.bronze, [shade[0], slopeY(shade[0]) - 0.02, shade[2]], shade, 0.012, 5);
  put(bins.bronze, new THREE.CylinderGeometry(0.041, 0.073, 0.075, 28, 1, true), shade);
  can(bins.tube, 0.058, 0.011, shade[0], shade[1] - 0.043, shade[2]);
  const light = new THREE.PointLight(LAMPS.bunk, 1.5, 4.8, 1.65);
  light.position.set(x - 0.05, y - 0.2, z - 0.13);
  zone.add(light);
  return light;
}

///////////////
// The galley
///////////////

// The galley's section: [x, y] from the starboard foot up the wall, in along the soffit, across the
// ceiling and down the port side.
const SECTION = [[-G.wall, GALLEY], [-G.wall, G.soffit], [-G.inner, G.ceiling], [G.inner, G.ceiling], [G.wall, G.soffit], [G.wall, GALLEY]];

// The galley's shell: the deck; the cream walls, soffits and the dark ceiling; the forward wall with
// its oval door and the aft wall with the aft door; the beams across, Kaylee's border along the
// soffits, the ceiling's light panels; the skirting.
function galleyShell(bins) {
  const [f, a] = [G.fore, G.aft];
  plate(bins.deckBoards, [[-G.wall, f], [G.wall, f], [G.wall, a], [-G.wall, a]], GALLEY, 1);
  for (const side of [-1, 1]) {
    // Pressed panels from beam to beam: two rows up the wall and one up the soffit, over the border.
    const rise = [G.ceiling - G.soffit, G.wall - G.inner];
    const over = 0.34 / Math.hypot(...rise);
    const hip = [side * (G.wall - rise[1] * over), G.soffit + rise[0] * over];
    quad(bins.cream, [[side * G.wall, G.soffit, f], [side * G.wall, G.soffit, a], [...hip, a], [...hip, f]], [-side * rise[0], -rise[1], 0]);
    for (const [z0, z1, count] of [[f, -1.9, 1], [-1.9, -3.7, 2], [-3.7, -5.5, 2], [-5.5, -7.3, 2], [-7.3, a, 2]]) {
      for (const [y0, y1] of [[GALLEY, GALLEY + 1.0], [GALLEY + 1.0, G.soffit]]) {
        mould(bins.cream, [[side * G.wall, y0, z0], [side * G.wall, y0, z1], [side * G.wall, y1, z1], [side * G.wall, y1, z0]], [-side, 0, 0], count);
      }
      mould(bins.cream, [[...hip, z0], [...hip, z1], [side * G.inner, G.ceiling, z1], [side * G.inner, G.ceiling, z0]], [-side * rise[0], -rise[1], 0], count, { edge: 0.09 });
    }
    // Kaylee's border along the soffit's foot, a hair inside it.
    const k = 0.32 / Math.hypot(G.wall - G.inner, G.ceiling - G.soffit);
    const [x0, y0] = [side * (G.wall - 0.006), G.soffit + 0.01];
    const [x1, y1] = [side * (G.wall - (G.wall - G.inner) * k - 0.006), G.soffit + (G.ceiling - G.soffit) * k - 0.004];
    const [u0, u1] = side > 0 ? [0, (f - a) / 1.6] : [(f - a) / 1.6, 0];
    quad(bins.frieze, [[x0, y0, f], [x0, y0, a], [x1, y1, a], [x1, y1, f]], unit([-side, -1, 0]), [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    cube(bins.wood, 0.03, 0.12, f - a, side * (G.wall - 0.015), GALLEY + 0.06, (f + a) / 2, [side > 0 ? '+u' : '-u']);
  }
  // The ceiling over the middle: dark grey-green plating with its seams (frames 22 and 24), not black.

  plate(bins.ceiling, [[-G.inner, f], [G.inner, f], [G.inner, a], [-G.inner, a]], G.ceiling, -1);
  for (const z of [-2.76, -4.57, -6.38, -8.12]) {
    for (const x of [-1.46, 0, 1.46]) {
      cube(bins.gunmetal, 1.39, 0.044, 1.48, x, G.ceiling - 0.018, z, ['+v']);
      cube(bins.pale, 1.31, 0.018, 1.39, x, G.ceiling - 0.045, z, ['+v', '-v']);
      mouldPanel(bins.pale, '-y', x, G.ceiling - 0.054, z, 1.31, 1.39, 1, { edge: 0.07, roll: 0.03, depth: 0.014 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(bins.gunmetal, new THREE.CylinderGeometry(0.011, 0.011, 0.006, 8), [x + sx * 0.62, G.ceiling - 0.056, z + sz * 0.66]);
    }
  }
// The cut edge and both rings share the same opening.
  for (const [x, z, side, profile, stoop] of [[0, f, -1, PORTAL, GALLEY_STOOPS.fore], [AFT_DOOR[0], a, 1, AFT_RIM, GALLEY_STOOPS.aft]]) {
    const y = GALLEY + stoop.treads.at(-1)[1] - 0.015;
    bulkhead(bins.cream, SECTION, z, side, [aperture(x, y, profile)]);
    oval(bins.gunmetal, [x, y, z], 0, { ...profile, rim: 0.14, deep: 0.28 });
    oval(bins.bronze, [x, y, z], 0, { ...profile, rim: 0.065, deep: 0.27 });
    stoopTreads(bins, stoop);
  }
  for (const side of [-1, 1]) {
    cube(bins.bronze, 0.10, 0.20, 0.23, AFT_DOOR[0] + 0.46 * side, GALLEY + 0.17, a + 0.12);
  }

  // The beams across the ceiling and down the soffits and walls (frames 22, 23).
  for (const z of [-1.9, -3.7, -5.5, -7.3]) {
    cube(bins.beam, 2 * G.inner + 0.1, 0.12, 0.16, 0, G.ceiling - 0.06, z, ['+v']);
    for (const side of [-1, 1]) {
      const [p, q] = [[side * (G.wall - 0.06), G.soffit], [side * (G.inner - 0.02), G.ceiling - 0.06]];
      const along = unit([q[0] - p[0], q[1] - p[1], 0]);
      const out = [-along[1] * side, along[0] * side, 0];
      block(bins.beam, [(p[0] + q[0]) / 2 - out[0] * 0.03, (p[1] + q[1]) / 2 - out[1] * 0.03, z], [along, out, [0, 0, 1]], [Math.hypot(q[0] - p[0], q[1] - p[1]) / 2 + 0.06, 0.05, 0.08]);
      cube(bins.beam, 0.08, G.soffit - GALLEY, 0.16, side * (G.wall - 0.04), (GALLEY + G.soffit) / 2, z, [side > 0 ? '+u' : '-u']);
    }
  }
  // The two light panels in the ceiling over the fore door (frame 22).
  for (const x of [-0.75, 0.75]) {

    cube(bins.gunmetal, 1.23, 0.06, 0.49, x, G.ceiling - 0.035, f - 0.51, ['+v']);
    cube(bins.pale, 1.16, 0.034, 0.42, x, G.ceiling - 0.061, f - 0.51);
    // The lens bulges out of a rounded lip, two bars across it.
    mouldPanel(bins.lens, '-y', x, G.ceiling - 0.08, f - 0.51, 1.1, 0.37, 1, { edge: 0.001, roll: 0.05, depth: 0.012 });
    const [lx, lz, ly] = [0.555, 0.19, G.ceiling - 0.08];
    pipe(bins.pale, [[x - lx, ly, f - 0.51 - lz], [x + lx, ly, f - 0.51 - lz], [x + lx, ly, f - 0.51 + lz], [x - lx, ly, f - 0.51 + lz], [x - lx, ly, f - 0.51 - lz]], 0.014, 8);
    for (const dx of [-0.18, 0.18]) rod(bins.gunmetal, [x + dx, ly - 0.016, f - 0.51 - lz], [x + dx, ly - 0.016, f - 0.51 + lz], 0.006, 8);
  }
}

function stoopTreads(bins, { x, half, treads, end }) {
  treads.forEach(([z, rise], i) => {
    const to = treads[i + 1]?.[0] ?? end;
    const low = treads[i - 1]?.[1] ?? 0;
    const mid = (z + to) / 2;
    const run = Math.abs(z - to);
    cube(bins.gunmetal, 2 * half, rise - low, run, x, GALLEY + (rise + low) / 2, mid, ['-v']);
    panel(bins.grate, '+y', x, GALLEY + rise + 0.003, mid, 2 * half - 0.06, run - 0.026);
    cube(bins.bronze, 2 * half, 0.018, 0.029, x, GALLEY + rise - 0.014, z);
  });
}

// The way up out of the galley: the five steps through the fore door to the hall's deck, the walls
// either side and the ceiling over them, a rail up each wall, the wall of the fore door on their
// side (frame 22, through the door).
function galleySteps(bins) {
  const w = PASS.half;
  let from = GALLEY_STOOPS.fore.end;
  let y = GALLEY + GALLEY_STOOPS.fore.treads.at(-1)[1];
  for (const [z, top] of [...UP_STEPS, [AFT, HALL]]) {
    if (z > from) {
      plate(bins.deck, [[-w, from], [w, from], [w, z], [-w, z]], y, 1);
      panel(bins.grate, '+y', 0, y + 0.004, (z + from) / 2, 1.2, z - from - 0.028);
    }
    if (top > y) {
      panel(bins.edge, '-z', 0, (y + top) / 2, z, 2 * w, top - y);
      hazardEdge(bins.hazard, [-w + 0.04, z + 0.04], [w - 0.04, z + 0.04], top + 0.003, 0.07);
    }
    [from, y] = [z, top];
  }
  for (const side of [-1, 1]) {
    mouldPanel(bins.teal, side > 0 ? '-x' : '+x', side * w, (GALLEY + PASS.top) / 2, (G.fore + AFT) / 2, AFT - G.fore + 0.04, PASS.top - GALLEY, 2, { depth: 0.008 });
    const rx = side * (w - 0.06);
    pipe(bins.rail, [[rx, GALLEY + 0.95, G.fore + 0.15], [rx, HALL + 0.95, AFT - 0.05], [rx, HALL + 0.95, AFT + 0.3]], 0.022, 6);
    for (const [z, yy] of [[G.fore + 0.3, GALLEY + 0.95 + 0.17], [AFT - 0.1, HALL + 0.95]]) rod(bins.rail, [side * (w - 0.01), yy, z], [rx, yy, z], 0.015, 4);
  }
  plate(bins.teal, [[-w, G.fore], [w, G.fore], [w, AFT], [-w, AFT]], PASS.top, -1);
  bulkhead(bins.teal, [[-w, GALLEY], [w, GALLEY], [w, PASS.top], [-w, PASS.top]], G.fore + 0.078, 1, [aperture(0, GALLEY + GALLEY_STOOPS.fore.treads.at(-1)[1] - 0.015, PORTAL)]);
  // A caged tube lamp on the ceiling over the steps, lighting them as the frame shows.
  cube(bins.tube, 0.08, 0.04, 0.67, 0, PASS.top - 0.03, (G.fore + AFT) / 2 + 0.1);
}

// The cabinets either side of the fore door (frame 22): a low counter on cabinet doors, tiles over
// it, cabinets high on the wall over those, and what stands on the counter.
function foreCabinets(bins) {
  const z = G.fore;
  const deep = 0.27;
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * 0.98, side * 2.7];
    const [mx, wide] = [(x0 + x1) / 2, Math.abs(x1 - x0)];
    cube(bins.cream, wide, 0.84, deep, mx, GALLEY + 0.42, z - deep / 2, ['+w']);
    for (let i = 0; i < 4; i += 1) cabinetFront(bins, '-z', mx + ((wide - 0.04) * (i - 1.5)) / 4, GALLEY + 0.44, z - deep - 0.001, (wide - 0.04) / 4 - 0.012, 0.78);
    cube(bins.tin, wide + 0.02, 0.04, deep + 0.03, mx, GALLEY + 0.86, z - (deep + 0.03) / 2);
    panel(bins.splash, '-z', mx, GALLEY + 1.27, z - 0.004, wide, 0.78);
    cube(bins.cream, wide, 0.56, 0.3, mx, GALLEY + 2.1, z - 0.15, ['+w']);

    for (let i = 0; i < 3; i += 1) {
      const x = mx + wide * (i - 1) / 3;
      cube(bins.pale, wide / 3 - 0.026, 0.53, 0.049, x, GALLEY + 2.1, z - 0.302);
      cabinetFront(bins, '-z', x, GALLEY + 2.1, z - 0.328, wide / 3 - 0.03, 0.51);
    }
    cube(bins.tube, wide - 0.12, 0.018, 0.038, mx, GALLEY + 1.807, z - 0.21);
    // On the counter: tins, a box, a kettle on the port side, jars on the starboard.
    for (let i = 0; i < 4; i += 1) {
      const x = mx + side * (-0.6 + i * 0.32);
      const kind = [bins.tin, bins.copper, bins.white, bins.tin][i];
      can(kind, 0.06 + 0.02 * hash(i + side), 0.14 + 0.1 * hash(i + 4 + side), x, GALLEY + 0.88, z - 0.15);
    }
    cube(side > 0 ? bins.steel : bins.crateGreen, 0.34, 0.22, 0.22, mx + side * 0.55, GALLEY + 0.99, z - 0.14);
    // Tins along the top of the high cabinets.
    for (let i = 0; i < 3; i += 1) can(bins.tin, 0.07, 0.1, mx + (i - 1) * 0.28, GALLEY + 2.38, z - 0.15);
  }
}

// Kaylee's pillar beside the aft door (frames 23, 26): a cream column painted with vines and flowers, a
// steel collar at its foot and head.
function pillar(bins) {
  const [x, , z] = GALLEY_FITTINGS.pier;
  const geometry = new THREE.CylinderGeometry(0.2, 0.2, G.ceiling - GALLEY, 40, 1, true);
  put(bins.pillar, geometry, [x, (GALLEY + G.ceiling) / 2, z]);
  for (const y of [GALLEY + 0.06, G.ceiling - 0.08]) turned(bins.steel, [[0.2, -0.06], [0.224, -0.06], [0.23, -0.053], [0.23, 0.053], [0.224, 0.06], [0.2, 0.06]], [x, y, z], { sides: 40 });
}

// The long plank table (frames 22, 23): dark planks with gaps between, a skirt, four turned legs
// and a stretcher; on it the candle drum, mugs, a bowl and a bottle; the rug under it.
function table(bins) {
  const [tx, tz] = T.at;
  const [hx, hz] = T.half;
  const planks = 4;
  for (let i = 0; i < planks; i += 1) {
    const w = (2 * hx) / planks;
    cube(bins.timber, w - 0.007, 0.05, 2 * hz, tx - hx + w * (i + 0.5), TABLE_TOP - 0.025, tz, ['-v']);
  }
  cube(bins.oak, 2 * hx - 0.1, 0.1, 2 * hz - 0.1, tx, TABLE_TOP - 0.1, tz, ['+v']);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    // Turned legs: a foot, a long swell, two beads under a square-shouldered head.
    turned(bins.oak, [[0, 0], [0.026, 0], [0.032, 0.012], [0.032, 0.03], [0.024, 0.045], [0.03, 0.14], [0.041, 0.36], [0.036, 0.46], [0.028, 0.49], [0.042, 0.505], [0.028, 0.52], [0.045, 0.545], [0.045, 0.66]], [tx + sx * (hx - 0.1), GALLEY, tz + sz * (hz - 0.12)], { sides: 16 });
  }
  cube(bins.oak, 0.06, 0.08, 2 * hz - 0.3, tx, GALLEY + 0.2, tz);
  plate(bins.rug, [[tx - 1.6, tz + 2.2], [tx + 1.6, tz + 2.2], [tx + 1.6, tz - 2.15], [tx - 1.6, tz - 2.15]], GALLEY + 0.006, 1);
  // The candle drum: a round tin with two rims and candles burning in it (frames 22, 23).
  const [dx, dz] = [tx, tz + 0.35];

  put(bins.drum, new THREE.CylinderGeometry(0.21, 0.21, 0.09, 44, 1, true), [dx, TABLE_TOP + 0.26, dz]);
  for (const y of [TABLE_TOP + 0.214, TABLE_TOP + 0.304]) put(bins.bronze, new THREE.TorusGeometry(0.205, 0.011, 8, 44), [dx, y, dz], [PI / 2, 0, 0]);
  put(bins.tube, new THREE.CylinderGeometry(0.2, 0.2, 0.012, 44, 1), [dx, TABLE_TOP + 0.269, dz]);
  put(bins.drum, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 40, 1, true), [dx, TABLE_TOP + 0.04, dz]);
  put(bins.drum, new THREE.CylinderGeometry(0.17, 0.17, 0.012, 40, 1), [dx, TABLE_TOP + 0.02, dz]);
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4 + 0.4;
    rod(bins.steel, [dx + Math.cos(a) * 0.17, TABLE_TOP + 0.04, dz + Math.sin(a) * 0.17], [dx + Math.cos(a) * 0.18, TABLE_TOP + 0.24, dz + Math.sin(a) * 0.18], 0.008, 3);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i * TAU) / 5;
    const h = 0.08 + 0.05 * hash(i + 60);
    can(bins.candle, 0.025, h, dx + Math.cos(a) * 0.09, TABLE_TOP + 0.04, dz + Math.sin(a) * 0.09);
    put(bins.bulb, new THREE.SphereGeometry(0.014, 8, 6), [dx + Math.cos(a) * 0.09, TABLE_TOP + 0.06 + h, dz + Math.sin(a) * 0.09], [0, 0, 0], [1, 1.8, 1]);
  }
  // Mugs, a bowl, a bottle, plates.
  for (const [x, z, which] of [[0.32, -3.2, 'blue'], [-0.3, -3.8, 'tin'], [0.28, -5.2, 'white'], [-0.25, -5.4, 'copper']]) mug(bins[which], [x, TABLE_TOP, z], x * 9 + z);
  turned(bins.tin, [[0, 0.022], [0.055, 0.024], [0.06, 0.004], [0.07, 0.004], [0.075, 0.028], [0.12, 0.055], [0.15, 0.09], [0.16, 0.118], [0.157, 0.122], [0.153, 0.118], [0.143, 0.093], [0.113, 0.062], [0.07, 0.038], [0, 0.034]], [tx, TABLE_TOP, tz - 0.6], { sides: 32 });
  for (let i = 0; i < 5; i += 1) put(i % 2 ? bins.apple : bins.orange, new THREE.SphereGeometry(0.045, 16, 10), [tx + Math.cos(i * 1.3) * 0.07, TABLE_TOP + 0.08, tz - 0.6 + Math.sin(i * 1.3) * 0.07]);
  bottle(bins.bottle, [-0.22, TABLE_TOP, tz - 1.0]);
  for (const [x, z] of [[-0.3, -3.3], [0.3, -4.3], [-0.28, -4.9], [0.3, -5.6]]) turned(bins.white, [[0, 0.001], [0.07, 0.001], [0.082, 0.004], [0.117, 0.018], [0.12, 0.021], [0.116, 0.022], [0.086, 0.01], [0.075, 0.006], [0, 0.006]], [x, TABLE_TOP, z], { sides: 36 });
}

// A ladder-back chair strung with cord (frames 22, 23), at [x, z] facing along `facing` ([dx, dz],
// the way its sitter looks): four legs, the seat, the back's two posts and its strung panel.
function chair(bins, x, z, facing, high = 1.0) {
  const [fx, fz] = facing;
  const [sx, sz] = [-fz, fx];
  const seat = GALLEY + 0.45;
  const at = (a, b, y) => [x + fx * a + sx * b, y, z + fz * a + sz * b];
  for (const [a, b] of [[-0.19, -0.2], [-0.19, 0.2], [0.19, -0.2], [0.19, 0.2]]) rod(bins.wood, at(a, b, GALLEY), at(a, b, seat), 0.02, 4);
  block(bins.wood, at(0, 0, seat - 0.02), [[sx, 0, sz], [0, 1, 0], [fx, 0, fz]], [0.22, 0.025, 0.21]);
  const turn = [0, Math.atan2(fx, fz), 0];
  soft(bins.cord, 0.38, 0.03, 0.36, 0.012, at(0.01, 0, seat + 0.007), turn, 0.007);
  for (const b of [-0.2, 0.2]) rod(bins.wood, at(-0.2, b, GALLEY), at(-0.23, b, seat + high * 0.55), 0.022, 4);

  if (high > 1) {
    for (let k = 1; k < 15; k += 1) {
      const y = seat + high * (0.12 + 0.026 * k);
      rod(bins.leather, at(-0.208 - k * 0.001, -0.18, y), at(-0.208 - k * 0.001, 0.18, y), 0.008, 4);
    }
  } else {
    soft(bins.cord, 0.36, high * 0.4, 0.026, 0.011, at(-0.215, 0, seat + high * 0.32), turn, 0.005);
  }
  for (const b of [-0.2, 0.2]) put(bins.wood, new THREE.SphereGeometry(0.0225, 10, 8), at(-0.23, b, seat + high * 0.55));
  for (const y of [seat + high * 0.1, seat + high * 0.54]) rod(bins.wood, at(-0.215, -0.2, y), at(-0.215, 0.2, y), 0.016, 4);
  rod(bins.wood, at(-0.19, -0.2, GALLEY + 0.15), at(0.19, -0.2, GALLEY + 0.15), 0.012, 3);
  rod(bins.wood, at(-0.19, 0.2, GALLEY + 0.15), at(0.19, 0.2, GALLEY + 0.15), 0.012, 3);
}

// The head chair at the table's forward end, looking aft down it: a taller ladder-back, the part
// the galley's seat is worked by.
function headChair(zone, m) {
  const part = new THREE.Group();
  part.name = 'serenity-galley-chair';
  zone.add(part);
  const bins = heaps(['wood', 'cord', 'leather']);
  const [x, z] = LAYOUT.headChair;
  chair(bins, x, z, [0, -1], 1.2);
  meshes(part, bins, m, 'galley-chair');
}

// A can standing at [x, y, z], a little wider at the top, its two edges eased.
function can(into, r, height, x, y, z, asked = 12) {
  const e = Math.min(0.007, r * 0.16, height * 0.25);
  const foot = r * 0.94;
  turned(into, [[0, 0], [foot - e, 0], [foot, e], [r, height - e], [r - e, height], [0, height]], [x, y, z], { sides: Math.max(asked, r < 0.03 ? 12 : r < 0.1 ? 20 : 32) });
}

function kitchen(bins) {
  const [kx, kz] = K.at;
  const [hx, hz] = K.half;
  const back = -G.wall;
  const front = kx + hx + 0.04;
  const [fore, aft] = [kz + hz, kz - hz];
  const mx = (back + front) / 2;
  const wide = front - back;
  const rz = (RANGE[0] + RANGE[1]) / 2;
  const sz = (SINK[0] + SINK[1]) / 2;
  const sink = { x: mx + 0.08, hx: 0.255, hz: 0.23 };
  for (const [a, b] of [[fore, RANGE[0]], [RANGE[1], SINK[0]], [SINK[0], aft]]) {
    const run = a - b;
    const y = (GALLEY + 0.095 + COUNTER) / 2;
    cube(bins.pale, wide - 0.04, 0.81, run - 0.012, mx - 0.02, y, (a + b) / 2);
    cube(bins.gunmetal, wide - 0.12, 0.09, run, mx - 0.06, GALLEY + 0.045, (a + b) / 2);
    const n = Math.round(run / 0.43);
    for (let i = 0; i < n; i += 1) {
      const z = a - run * (i + 0.5) / n;
      cube(bins.pale, 0.033, 0.76, run / n - 0.023, front - 0.022, y, z);
      cabinetFront(bins, '+x', front - 0.004, y, z, run / n - 0.03, 0.744);
    }
  }
  const top = COUNTER + 0.044;
  const corners = (a, b, lo, hi) => [[a, lo], [b, lo], [b, hi], [a, hi]];
  plate(bins.counter, corners(back, front, aft, fore), top, 1,
    [corners(sink.x - sink.hx, sink.x + sink.hx, sz - sink.hz, sz + sink.hz)]);
  cube(bins.tin, 0.042, 0.044, fore - aft, front, COUNTER + 0.022, (fore + aft) / 2);
  for (const side of [-1, 1]) {
    cube(bins.tin, 2 * sink.hx + 0.035, 0.094, 0.021, sink.x, top - 0.038, sz + side * sink.hz);
    cube(bins.steel, 0.021, 0.094, 2 * sink.hz, sink.x + side * sink.hx, top - 0.038, sz);
  }
  cube(bins.steel, 2 * sink.hx, 0.017, 2 * sink.hz, sink.x, top - 0.083, sz);
  panel(bins.splash, '+x', back + 0.016, COUNTER + 0.29, (fore + aft) / 2, fore - aft, 0.52);
  pipe(bins.tin, [[back + 0.21, top, sz], [back + 0.21, top + 0.27, sz], [back + 0.26, top + 0.34, sz],
    [mx + 0.04, top + 0.34, sz], [mx + 0.09, top + 0.28, sz], [mx + 0.09, top + 0.23, sz]], 0.014, 8);
  rod(bins.steel, [back + 0.21, top + 0.08, sz], [back + 0.21, top + 0.12, sz + 0.13], 0.015, 5);

  // The baked enamel cupboard doors and drawers sit proud of their cream carcasses.
  const sizes = [[fore, -4.27], [-5.72, -6.53]];
  for (const [highZ, lowZ] of sizes) {
    const length = highZ - lowZ;
    const mid = (highZ + lowZ) / 2;
    cube(bins.pale, 0.38, 0.63, length, back + 0.19, GALLEY + 1.91, mid);
    const n = Math.round(length / 0.46);
    for (let i = 0; i < n; i += 1) {
      const z = lowZ + (i + 0.5) * length / n;
      cube(bins.pale, 0.04, 0.605, length / n - 0.027, back + 0.382, GALLEY + 1.91, z);
      cabinetFront(bins, '+x', back + 0.404, GALLEY + 1.91, z, length / n - 0.035, 0.59);
    }
    cube(bins.gunmetal, 0.12, 0.026, length - 0.12, back + 0.24, GALLEY + 1.594, mid);
    cube(bins.tube, 0.027, 0.011, length - 0.2, back + 0.265, GALLEY + 1.578, mid);
  }

  // The counter stove has a silver surround, recessed oven glass and gas controls.
  cube(bins.tin, wide - 0.09, 0.86, RANGE[0] - RANGE[1] - 0.02, mx - 0.015, GALLEY + 0.43, rz);
  cube(bins.gunmetal, 0.035, 0.42, 0.69, front - 0.042, GALLEY + 0.32, rz);
  cube(bins.shadow, 0.039, 0.332, 0.61, front - 0.034, GALLEY + 0.33, rz);
  cube(bins.steel, 0.014, 0.218, 0.48, front - 0.012, GALLEY + 0.33, rz);
  rod(bins.tin, [front + 0.017, GALLEY + 0.57, rz - 0.27], [front + 0.017, GALLEY + 0.57, rz + 0.27], 0.018, 7);
  for (const z of [rz - 0.3, rz - 0.15, rz, rz + 0.15, rz + 0.3]) {
    put(bins.gunmetal, new THREE.CylinderGeometry(0.031, 0.037, 0.026, 24), [front - 0.01, COUNTER - 0.09, z], [0, 0, PI / 2]);
    cube(bins.bronze, 0.013, 0.018, 0.006, front + 0.009, COUNTER - 0.07, z);
  }
  for (const [dx, dz] of [[-0.18, -0.22], [-0.18, 0.22], [0.16, -0.22], [0.16, 0.22]]) {
    put(bins.gunmetal, new THREE.TorusGeometry(0.085, 0.012, 6, 28), [mx + dx, top + 0.016, rz + dz], [PI / 2, 0, 0]);
  }
  can(bins.steel, 0.096, 0.153, mx + 0.16, top, rz + 0.22);
  pipe(bins.bronze, [[mx + 0.088, top + 0.13, rz + 0.22], [mx + 0.096, top + 0.23, rz + 0.22],
    [mx + 0.224, top + 0.23, rz + 0.22], [mx + 0.233, top + 0.13, rz + 0.22]], 0.011, 5);
  can(bins.apple, 0.125, 0.083, mx - 0.16, top, rz - 0.22);
  rod(bins.gunmetal, [mx - 0.10, top + 0.064, rz - 0.22], [mx + 0.06, top + 0.08, rz - 0.24], 0.012, 5);
  can(bins.tin, 0.12, 0.17, mx + 0.15, top, rz - 0.23);
  can(bins.bronze, 0.124, 0.022, mx + 0.15, top + 0.162, rz - 0.23);
  can(bins.gunmetal, 0.027, 0.018, mx + 0.15, top + 0.184, rz - 0.23);

  // Galley equipment gathered at the ends of the counter, in front of the small locker bank.
  cube(bins.steel, 0.32, 0.23, 0.41, back + 0.46, top + 0.115, fore - 0.33);
  cube(bins.gunmetal, 0.021, 0.12, 0.325, back + 0.623, top + 0.104, fore - 0.33);
  panel(bins.vent, '+x', back + 0.635, top + 0.104, fore - 0.33, 0.29, 0.09);
  cube(bins.timber, 0.3, 0.027, 0.37, mx + 0.1, top + 0.014, -4.72);
  put(bins.bread, new THREE.SphereGeometry(0.085, 20, 12), [mx + 0.1, top + 0.068, -4.72], [0, 0, 0], [1, 0.51, 1.6]);
  for (const [i, z] of [-4.89, -5.035, -5.18].entries()) {
    const r = 0.041 + i * 0.008;
    can(i % 2 ? bins.tin : bins.glass, r, 0.14, back + 0.38, top, z, 10);
    can(bins.bronze, r + 0.004, 0.02, back + 0.38, top + 0.14, z, 10);
  }
  can(bins.tin, 0.065, 0.16, back + 0.37, top, -6.26, 10);
  for (let i = 0; i < 4; i += 1) rod(bins.steel, [back + 0.37, top + 0.11, -6.26],
    [back + 0.31 + i * 0.049, top + 0.32 + i * 0.015, -6.26 + i * 0.023], 0.006, 3);
  lockerBank(bins, back, top);
  urn(bins, front - 0.03, GALLEY, aft - 0.21);
  for (const [z, x] of [[aft + 0.33, front + 0.015], [fore - 0.17, front + 0.014]]) {
    can(bins.steel, 0.073, 0.3, x, GALLEY + 0.27, z, 10);
    can(bins.gunmetal, 0.076, 0.03, x, GALLEY + 0.26, z, 10);
    rod(bins.bronze, [x, GALLEY + 0.56, z], [x - 0.14, GALLEY + 0.71, z], 0.011, 5);
  }
  rod(bins.tin, [front - 0.07, GALLEY, fore - 0.02], [front - 0.07, G.ceiling, fore - 0.02], 0.031, 8);
  const [sx, stz] = GALLEY_FITTINGS.stool;
  can(bins.tin, 0.19, 0.04, sx, GALLEY + 0.58, stz);
  for (let i = 0; i < 4; i += 1) {
    const a = TAU * (i + 0.5) / 4;
    rod(bins.tin, [sx + 0.2 * Math.cos(a), GALLEY, stz + 0.2 * Math.sin(a)],
      [sx + 0.13 * Math.cos(a), GALLEY + 0.6, stz + 0.13 * Math.sin(a)], 0.013, 5);
  }
  put(bins.tin, new THREE.TorusGeometry(0.167, 0.012, 8, 32), [sx, GALLEY + 0.22, stz], [PI / 2, 0, 0]);
}

function lockerBank(bins, back, top) {
  const z = -5.01;
  cube(bins.gunmetal, 0.35, 1.18, 1.43, back + 0.182, top + 0.6, z);
  for (let i = 0; i < 3; i += 1) {
    const zz = z + (i - 1) * 0.455;
    for (const y of [top + 0.318, top + 0.885]) {
      cube(bins.steel, 0.055, 0.545, 0.436, back + 0.354, y, zz);
      // Its two boxes stand out of their frame, a round latch on each.
      for (const low of [0, 0.5]) {
        const { corners, facing } = rectangle('+x', back + 0.383, y + (low ? 0.1325 : -0.1325), zz, 0.43, 0.265);
        pressed(bins.locker, corners, facing, [[[0, 0, 1, 1], 0], [[0.05, 0.1, 0.95, 0.94], 0], [[0.075, 0.14, 0.925, 0.9], 0.013]], [0, low, 1, low + 0.5]);
        put(bins.tin, new THREE.CylinderGeometry(0.03, 0.034, 0.012, 24), [back + 0.4, y + (low ? 0.1325 : -0.1325) + 0.022, zz - 0.43 * 0.198], [0, 0, -PI / 2]);
      }
    }
  }
}

function urn(bins, x, y, z) {
  can(bins.tin, 0.145, 0.61, x, y, z, 16);
  can(bins.steel, 0.154, 0.045, x, y + 0.021, z, 16);
  put(bins.steel, new THREE.CylinderGeometry(0.103, 0.154, 0.048, 32), [x, y + 0.627, z]);
  can(bins.bronze, 0.027, 0.049, x, y + 0.645, z, 8);
  pipe(bins.bronze, [[x + 0.12, y + 0.235, z], [x + 0.218, y + 0.235, z], [x + 0.218, y + 0.187, z]], 0.023, 7);
  rod(bins.gunmetal, [x + 0.221, y + 0.235, z], [x + 0.225, y + 0.3, z], 0.014, 5);
}

function aftFittings(bins) {
  const x = AFT_DOOR[0] + 1.13, z = G.aft + 0.13;
  cube(bins.gunmetal, 0.41, 0.24, 0.082, x, GALLEY + 1.91, z - 0.04);
  panel(bins.display, '+z', x, GALLEY + 1.91, z + 0.003, 0.377, 0.205);
  for (let i = 0; i < 4; i += 1) {
    const y = GALLEY + 0.39 + i * 0.275;
    cube(bins.pale, 0.44, 0.086, 0.24, x, y - 0.1, z);
    cube(bins.shadow, 0.379, 0.128, 0.21, x, y, z);
    cube(bins.bronze, 0.382, 0.052, 0.019, x, y + 0.034, z + 0.108);
    for (const dx of [-0.11, 0, 0.11]) cube(bins.steel, 0.055, 0.014, 0.021, x + dx, y + 0.048, z + 0.12);
  }
  // A closed-service leaf and its intercom are visible on the port side in frame 24.
  const service = { wide: 0.95, high: 1.89, foot: 2.1, round: 2.38, rim: 0.115, deep: 0.11 };
  const at = [0, GALLEY + 0.15, 0];
  const frameX = G.wall - 0.13, frameZ = -2.25;
  const leaf = heaps(['bronze', 'pale', 'gunmetal', 'steel', 'vent']);
  oval(leaf.bronze, at, 0, service);
  bulkhead(leaf.pale, aperture(0, at[1], service), -0.012, 1);
  // Its middle pressed out toward the room, the edge rolled over.
  const middle = at[1] + service.high / 2;
  const ring = (k, d) => aperture(0, at[1], service).map(([u, y]) => [u * k, middle + (y - middle) * (1 - (1 - k) * 0.5), d]);
  const [low, half, high] = [ring(0.8, -0.0119), ring(0.78, -0.004), ring(0.76, 0.004)];
  low.forEach((p, i) => {
    const next = (i + 1) % low.length;
    const roll = (at2) => unit([at2[0] / 0.4, (at2[1] - middle) / 0.85, 1.2]);
    for (const [a, b, na, nb] of [[low, half, () => [0, 0, 1], roll], [half, high, roll, () => [0, 0, 1]]]) quad(leaf.pale, [a[i], a[next], b[next], b[i]], [0, 0, 1], undefined, [na(a[i]), na(a[next]), nb(b[next]), nb(b[i])]);
  });
  bulkhead(leaf.pale, high.map(([u, y]) => [u, y]), 0.004, 1);
  cube(leaf.gunmetal, 0.23, 0.38, 0.035, -0.72, GALLEY + 1.38, -0.015);
  panel(leaf.vent, '+z', -0.72, GALLEY + 1.48, 0.006, 0.18, 0.14);
  pipe(leaf.steel, [[-0.77, GALLEY + 1.29, 0.02], [-0.8, GALLEY + 0.79, 0.023], [-0.71, GALLEY + 0.74, 0.025], [-0.67, GALLEY + 1.31, 0.02]], 0.012, 5);
  for (const [name, heap] of Object.entries(leaf)) {
    for (let i = 0; i < heap.position.length; i += 3) {
      const [u, y, d] = heap.position.slice(i, i + 3);
      const [nx, ny, nz] = heap.normal.slice(i, i + 3);
      bins[name].position.push(frameX - d, y, frameZ + u);
      bins[name].normal.push(-nz, ny, nx);
    }
    bins[name].uv.push(...heap.uv);
  }
}

function diningNook(bins) {
  const [cx, cz] = GALLEY_FITTINGS.nook;
  const canopy = GALLEY + 2.16;
  const perimeter = [[0.29, -7.46], [0.66, -7.03], [2.48, -7.03], [2.91, -7.43],
    [2.91, -8.26], [2.53, -8.77], [0.67, -8.77], [0.29, -8.32]];
  plate(bins.rug, perimeter, GALLEY + 0.009, 1);
  plate(bins.ceiling, perimeter, canopy, -1);
  for (const [i, [x, z]] of perimeter.entries()) {
    const [nx, nz] = perimeter[(i + 1) % perimeter.length];
    const dx = nx - x, dz = nz - z;
    const long = Math.hypot(dx, dz);
    const along = unit([dx, 0, dz]);
    const inward = [along[2], 0, -along[0]];
    const at = (k, y, depth = 0) => [x + dx * k + inward[0] * depth, GALLEY + y, z + dz * k + inward[2] * depth];
    const axes = [along, [0, 1, 0], inward];
    block(bins.frieze, at(0.5, 2.17, -0.02), axes, [long / 2 + 0.005, 0.105, 0.057]);
    if (i < 3) continue;
    quad(bins.gunmetal, [at(0, 0), at(1, 0), at(1, 2.16), at(0, 2.16)], inward);
    block(bins.pale, at(0.5, 1.59, 0.009), axes, [long / 2, 0.39, 0.038]);
    block(bins.shadow, at(0.5, 0.91, 0.009), axes, [long / 2 - 0.02, 0.28, 0.035]);
    block(bins.bronze, at(0.5, 0.63, 0.053), axes, [long / 2, 0.029, 0.022]);
    const count = Math.ceil(long / 0.55);
    for (let j = 0; j < count; j += 1) {
      const k = (j + 0.5) / count;
      block(bins.vent, at(k, 1.82, 0.049), axes, [long / count * 0.44, 0.145, 0.014]);
      block(bins.gunmetal, at(k - 0.32 / count, 1.53, 0.068), axes, [0.034, 0.256, 0.024]);
      for (let lamp = 0; lamp < 6; lamp += 1) {
        block(bins.tube, at(k - 0.32 / count, 1.35 + 0.07 * lamp, 0.099), axes, [0.014, 0.023, 0.013]);
      }
    }
    const turn = [0, Math.atan2(-along[2], along[0]), 0];
    const seats = i === 6 ? 3 : 1;
    block(bins.oak, at(0.5, 0.19, 0.24), axes, [long / 2 - 0.022, 0.19, 0.215]);
    for (let j = 0; j < seats; j += 1) {
      const k = (j + 0.5) / seats;
      const w = long / seats - 0.028;
      soft(bins.saddle, w, 0.123, 0.46, 0.06, at(k, 0.39, 0.27), turn);
      soft(bins.hide, w, 0.36, 0.18, 0.061, at(k, 0.58, 0.12), turn);
    }
  }
  for (const [x, z, tilt] of [[0.64, -8.44, -0.25], [2.44, -8.54, 0.16], [2.65, -7.72, 0.24]]) {
    soft(bins.linen, 0.31, 0.27, 0.12, 0.056, [x, GALLEY + 0.59, z], [0.23, tilt, tilt]);
  }
  for (const [x, z] of [perimeter[0], perimeter[3]]) {
    cube(bins.pale, 0.095, canopy - GALLEY, 0.12, x, (GALLEY + canopy) / 2, z);
    panel(bins.frieze, '+z', x, GALLEY + 1.07, z + 0.061, 0.09, 2.1);
  }
  can(bins.timber, 0.385, 0.061, cx, GALLEY + 0.43, cz, 20);
  can(bins.bronze, 0.095, 0.409, cx, GALLEY + 0.026, cz);
  for (const [w, d] of [[0.55, 0.072], [0.072, 0.55]]) cube(bins.oak, w, 0.06, d, cx, GALLEY + 0.033, cz);
  cube(bins.leather, 0.21, 0.033, 0.245, cx - 0.12, GALLEY + 0.511, cz - 0.04);
  cube(bins.linen, 0.196, 0.014, 0.23, cx - 0.12, GALLEY + 0.504, cz - 0.04);
  can(bins.bronze, 0.076, 0.019, cx + 0.14, GALLEY + 0.492, cz - 0.03);
  can(bins.tube, 0.046, 0.082, cx + 0.14, GALLEY + 0.507, cz - 0.03);
}

function galleyLighting(zone) {
  const sources = [
    [LAMPS.galley, 2.85, 6.4, 1.55, 0.08, TABLE_TOP + 0.34, T.at[1] + 0.35],
    ['#D6DFDF', 4.5, 9.5, 1.5, -1.03, G.ceiling - 0.32, -2.09],
  ];
  for (const [color, power, reach, decay, x, y, z] of sources) {
    const light = new THREE.PointLight(color, power, reach, decay);
    light.position.set(x, y, z);
    zone.add(light);
  }
}

const crewStations = CREW_CABINS.filter(({ hatch }) => hatch).map((cabin) => {
  const { at } = LAYOUT.hatches[cabin.hatch];
  const side = Math.sign(at[0]);
  const z = at[2];
  const x = side * 1.29;
  return {
    ...cabin, side, center: z,
    down: { at: [x, cabin.y, z], from: [x, HALL, z], facing: side * PI / 2, how: 'climb', seconds: 2.3, pitch: 0 },
    up: { at: [side * 0.7, HALL, z], from: [x, HALL, z], facing: PI, how: 'climb', seconds: 2.3, pitch: 0 },
  };
});

function crewWell(zone, cabin, station, bins) {
  const { side, center: z } = station;
  const rail = side * 1.51;
  const back = side * 1.67;
  const front = side * (sideX(OVER) + 0.07);
  for (const dz of [-0.44, 0.44]) {
    const face = dz > 0 ? '-z' : '+z';
    panel(bins.teal, face, (front + back) / 2, (HALL + OVER) / 2, z + dz, Math.abs(back - front), OVER - HALL);
    pane(bins, face, (front + back) / 2, HALL + 0.49, z + dz * 0.97, Math.abs(back - front) - 0.03, 0.54);
  }
  panel(bins.teal, side > 0 ? '-x' : '+x', back, (cabin.y + OVER) / 2, z, 0.88, OVER - cabin.y);
  cube(bins.rim, Math.abs(back - front), 0.06, 0.89, (front + back) / 2, OVER, z);
  for (const dz of [-0.17, 0.17]) rod(bins.tin, [rail, cabin.y + 0.03, z + dz], [rail, OVER - 0.12, z + dz], 0.018, 5);
  for (let y = cabin.y + 0.24; y < OVER - 0.17; y += 0.27) {
    rod(bins.tin, [rail, y, z - 0.17], [rail, y, z + 0.17], 0.012, 5);
  }
  hitBox(zone, `serenity-${cabin.id}-up`, 0.14, 0.74, 0.31, rail - side * 0.033, cabin.y + 1.28, z);
  cube(bins.shadow, 0.045, 0.087, 0.255, back - side * 0.025, HALL + 0.49, z);
  cube(bins.tube, 0.018, 0.027, 0.2, back - side * 0.05, HALL + 0.49, z);
}

function crewCabin(zone, m, cabin) {
  const { id, x: [x0, x1], z: [z0, z1], y } = cabin;
  const inside = (x0 + x1) / 2;
  const side = Math.sign(x0);
  const mid = (z0 + z1) / 2;
  const long = z1 - z0, wide = x1 - x0;
  const outside = side > 0 ? x1 : x0;
  const station = crewStations.find((entry) => entry.id === id);
  const lid = y + 1.94;
  const shell = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const face = side > 0 ? '-x' : '+x';
  const bins = heaps(['deck', 'boards', 'wood', 'frost', 'teal', 'oak', 'tin', 'leather', 'quilt', 'linen', 'rim', 'tube', 'shadow', 'gunmetal', 'bronze', 'vent', 'paper']);
  plate(bins.deck, shell, y, 1);
  const well = station ? [[[side * 1.19, station.center - 0.445], [side * 1.67, station.center - 0.445],
    [side * 1.67, station.center + 0.445], [side * 1.19, station.center + 0.445]]] : [];
  plate(bins.boards, shell, lid, -1, well);
  for (const [x, axis] of [[x0, '+x'], [x1, '-x']]) {
    panel(bins.boards, axis, x, (y + lid) / 2, mid, long, lid - y);
    const s = axis === '+x' ? 1 : -1;
    cube(bins.wood, 0.06, 0.075, long, x + s * 0.031, y + 0.041, mid);
  }
  for (const [z, direction] of [[z0, 1], [z1, -1]]) {
    if (Math.abs(z - CREW_JOIN.z) < 0.001 && side < 0) {
      const left = CREW_JOIN.x - CREW_JOIN.half - 0.16;
      const right = CREW_JOIN.x + CREW_JOIN.half + 0.05;
      bulkhead(bins.boards, [[x0, y], [left, y], [left, lid - 0.1], [right, lid - 0.1], [right, y], [x1, y], [x1, lid], [x0, lid]], z, direction);
      for (const x of [left, right]) cube(bins.bronze, 0.066, lid - y, 0.042, x, (lid + y) / 2, z + direction * 0.035);
    } else {
      panel(bins.boards, direction > 0 ? '+z' : '-z', inside, (y + lid) / 2, z, wide, lid - y);
    }
  }

  // The berth and drawer fronts fit entirely behind the standing strip.
  const bx = outside - side * 0.41;
  const bedding = y + 0.51;
  const length = Math.min(long - 0.05, 2.12);
  cube(bins.wood, 0.82, 0.37, length, bx, y + 0.19, mid);
  soft(bins.linen, 0.764, 0.125, length - 0.035, 0.045, [bx, y + 0.437, mid], undefined, 0);
  const blanket = id === 'crew-kaylee' ? bins.leather : bins.quilt;
  soft(blanket, 0.75, 0.07, length * 0.63, 0.03, [bx, bedding, mid - length * 0.16]);
  soft(bins.linen, 0.52, 0.123, 0.35, 0.053, [bx, bedding + 0.025, mid + length * 0.33], [0, -0.07, 0]);
  for (const dz of [-0.27, 0.27]) {
    const x = outside - side * 0.825;
    cube(bins.oak, 0.026, 0.218, 0.49, x, y + 0.21, mid + dz);
    cube(bins.bronze, 0.032, 0.025, 0.13, x - side * 0.015, y + 0.24, mid + dz);
  }
  const panelX = outside - side * 0.022;
  for (const dz of [-0.34, 0.34]) for (const dy of [0.88, 1.27]) {
    cube(bins.oak, 0.033, 0.38, 0.63, panelX, y + dy, mid + dz);
    pane(bins, face, panelX - side * 0.018, y + dy, mid + dz, 0.561, 0.303);
  }
  cube(bins.wood, 0.215, 0.053, 0.63, outside - side * 0.105, y + 1.49, mid + 0.28);
  cube(bins.paper, 0.14, 0.038, 0.2, outside - side * 0.116, y + 1.54, mid + 0.28);
  cube(bins.gunmetal, 0.064, 0.082, 0.36, outside - side * 0.04, y + 1.67, mid - 0.22);
  cube(bins.tube, 0.033, 0.038, 0.29, outside - side * 0.081, y + 1.657, mid - 0.22);
  panel(bins.vent, face, outside - side * 0.013, y + 1.72, mid + 0.38, 0.32, 0.17);
  if (station) crewWell(zone, cabin, station, bins);
  meshes(zone, bins, m, id);
  const lamp = new THREE.PointLight('#FFD2A1', 1.45, 3.3, 1.45);
  lamp.position.set(outside - side * 0.44, y + 1.56, mid - 0.16);
  zone.add(lamp);
}

///////////////
// Build
///////////////

// The lamp over the captain's hatch: green open, amber shut, red blinking while a session waits on
// the owner.
const GREEN = new THREE.Color('#5BFF8E');
const AMBER = new THREE.Color('#FFB23A');
const RED = new THREE.Color('#FF3A24');
const DIM = new THREE.Color('#2A1C10');

const heaps = (names) => Object.fromEntries(names.map((name) => [name, bin()]));

export function build({ zones }) {
  const m = materials();
  const hallBins = heaps(['teal', 'light', 'slat', 'frame', 'rib', 'strut', 'deck', 'grate', 'step',
    'hazard', 'pipe', 'rim', 'gunmetal', 'cable', 'rope', 'bronze', 'tube', 'blueGrate']);
  for (const side of [-1, 1]) hallWall(hallBins, side);
  hallCeiling(hallBins);
  hallDeck(hallBins);
  hallEnds(hallBins);
  hatches(hallBins);
  garland(hallBins);
  for (const [x, y, z] of LAYOUT.hallLamps) {
    const light = new THREE.PointLight('#D3DCE7', 1.35, 6.7, 1.6);
    light.position.set(x, y + 0.04, z);
    zones.hall.add(light);
  }
  meshes(zones.hall, hallBins, m, 'hall');
  const { leaf, tell } = captainHatch(zones.hall, m);
  const ladderHit = hitBox(zones.hall, 'serenity-hatch-ladder', 0.23, HATCH.high - 0.1, HATCH.wide - 0.16,
    CAPTAIN[0] - 0.17, HALL + HATCH.high / 2, CAPTAIN[2]);
  ladderHit.visible = false;
  const crew = Object.fromEntries(crewStations.map(({ hatch: key, id, side, center: z }) => {
    const hatch = HATCHES.find((entry) => entry.key === key);
    const reach = hitBox(zones.hall, `serenity-${id}-down`, 0.21, 0.77, 0.64, side * 1.43, HALL + 0.49, z);
    reach.visible = false;
    return [key, { ...slidingHatch(zones.hall, m, hatch), ladderHit: reach }];
  }));

  const bunkBins = heaps(['deck', 'boards', 'teal', 'edge', 'frost', 'wood', 'oak', 'pipe', 'mattress',
    'blanket', 'leather', 'paper', 'tin', 'bottle', 'trunk', 'rust', 'brass', 'coat', 'bronze', 'tube',
    'linen', 'quilt', 'shadow', 'steel']);
  bunkShell(bunkBins);
  screens(bunkBins);
  bed(bunkBins);
  furniture(bunkBins);
  bunkLamp(zones.bunk, bunkBins);
  meshes(zones.bunk, bunkBins, m, 'bunk');
  const climb = new THREE.Group();
  climb.name = 'serenity-bunk-ladder';
  climb.position.set(RUNG.x, BUNK, (RUNG.z[0] + RUNG.z[1]) / 2);
  zones.bunk.add(climb);
  const rungs = bin();
  ladder(rungs);
  mesh(climb, rungs, m.tin, 'serenity-bunk-ladder-rails').geometry.translate(-RUNG.x, -BUNK, -(RUNG.z[0] + RUNG.z[1]) / 2);
  const [bx, bz] = BED.at;
  hitBox(zones.bunk, 'serenity-bunk-bed', 2 * BED.half[0] - 0.1, 0.16, 2 * BED.half[1] - 0.1, bx, BED.top - 0.06, bz);
  for (const cabin of CREW_CABINS) crewCabin(zones[cabin.id], m, cabin);

  const galleyBins = heaps(['deckBoards', 'cream', 'beam', 'frieze', 'pale', 'ceiling', 'gunmetal',
    'bronze', 'grate', 'tube', 'deck', 'hazard', 'teal', 'rail', 'cabinet', 'splash', 'tin', 'copper',
    'white', 'steel', 'crateGreen', 'pillar', 'wood', 'oak', 'rug', 'drum', 'candle', 'blue', 'apple',
    'orange', 'bottle', 'cord', 'counter', 'bread', 'glass', 'locker', 'shadow',
    'leather', 'brass', 'vent', 'display', 'timber', 'edge', 'bulb', 'lens']);
  galleyShell(galleyBins);
  galleySteps(galleyBins);
  foreCabinets(galleyBins);
  pillar(galleyBins);
  table(galleyBins);
  const [tx, tz] = T.at;
  const edge = T.half[0] + 0.4;
  for (const z of [tz + 1.0, tz, tz - 1.0]) {
    chair(galleyBins, tx + edge, z, [-1, 0]);
    chair(galleyBins, tx - edge, z, [1, 0]);
  }
  kitchen(galleyBins);
  aftFittings(galleyBins);
  const nookBins = heaps(['rug', 'ceiling', 'frieze', 'gunmetal', 'pale', 'shadow', 'bronze',
    'vent', 'tube', 'oak', 'saddle', 'hide', 'linen', 'leather', 'timber']);
  diningNook(nookBins);
  const nook = new THREE.Group();
  nook.name = 'serenity-dining-nook';
  nook.position.x = GALLEY_FITTINGS.nookShift;
  zones.galley.add(nook);
  meshes(nook, nookBins, m, 'dining-nook');
  meshes(zones.galley, galleyBins, m, 'galley');
  headChair(zones.galley, m);
  galleyLighting(zones.galley);

  const fills = {
    hall: fill(zones.hall, 0.47, '#BDC8CF', '#343835'),
    bunk: fill(zones.bunk, 0.41, '#DCC8A7', '#524439'),
    galley: fill(zones.galley, 0.61, '#E4D6B8', '#646B70'),
    ...Object.fromEntries(CREW_CABINS.map(({ id }) => [id, fill(zones[id], 0.47, '#C7B6A0', '#66635C')])),
  };
  return { leaf, tell, ladderHit, fills, crew, open: 0 };
}

function place(own, amount) {
  own.open = amount;
  own.leaf.position.z = -SLIDE * ease(amount);
  own.leaf.visible = amount < 0.999;
  own.ladderHit.visible = amount >= 0.999;
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hall-hatch',
    part: 'serenity-hatch-captain',
    kind: 'hatch',
    label: "Captain's hatch: open or shut",
    seconds: 0.9,
    tip: (own) => (own?.open >= 0.999 ? "Captain's hatch: shut it" : "Captain's hatch: open it, and the ladder leads down"),
    move: (p, own, state) => {
      if (!own?.leaf) return;
      place(own, state.on ? p : 1 - p);
    },
  },
  ...[['washZoe', 'hall-hatch-washzoe', "Wash and Zoe's hatch"], ['kaylee', 'hall-hatch-kaylee', "Kaylee's hatch"], ['jayne', 'hall-hatch-jayne', "Jayne's hatch"]].map(([key, id, name]) => ({
    id,
    part: `serenity-hatch-${key.toLowerCase()}`,
    kind: 'hatch',
    label: `${name}: open or shut`,
    seconds: 0.9,
    tip: (own) => (own?.crew[key]?.open >= 0.999 ? `${name}: shut it` : `${name}: open it`),
    move: (p, own, state) => {
      const hatch = own?.crew?.[key];
      if (!hatch) return;
      place(hatch, state.on ? p : 1 - p);
    },
  })),
  ...crewStations.flatMap(({ id, name, down, up }) => [
    { id: `${id}-down`, part: `serenity-${id}-down`, kind: 'ladder', act: 'go', label: `Ladder: climb down to ${name}`, to: down },
    { id: `${id}-up`, part: `serenity-${id}-up`, kind: 'ladder', act: 'go', label: 'Ladder: climb up to the hall', to: up },
  ]),
  {
    id: 'hall-bunk-down',
    part: 'serenity-hatch-ladder',
    kind: 'ladder',
    act: 'go',
    label: "Ladder: climb down to the captain's bunk",
    to: LADDER.down,
  },
  {
    id: 'bunk-up',
    part: 'serenity-bunk-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: climb up to the hall',
    to: LADDER.up,
  },
  {
    id: 'bunk-bed',
    part: 'serenity-bunk-bed',
    kind: 'seat',
    act: 'sit',
    label: 'Bunk: sit on its edge',
    seat: { eye: [BK.bed.sit[0], BUNK + 1.2, BK.bed.sit[1]], look: [0.6, BUNK + 0.95, BK.bed.sit[1] + 0.5], stand: [BK.bed.sit[0] + 0.45, BUNK, BK.bed.sit[1]] },
  },
  {
    id: 'galley-table',
    part: 'serenity-galley-chair',
    kind: 'seat',
    act: 'sit',
    label: 'Table: sit down to supper',
    seat: { eye: [LAYOUT.headChair[0], GALLEY + 1.2, LAYOUT.headChair[1]], look: [0, GALLEY + 0.75, G.aft], stand: [1.2, GALLEY, LAYOUT.headChair[1]] },
  },
];


export function idle(t, own, drive = {}) {
  if (!own?.leaf) return;
  gate(own.fills, drive);
  let colour = own.open >= 1 ? GREEN : AMBER;
  if (drive.cloister) colour = blink(t, true, 0.6) ? RED : DIM;
  own.tell.material.color.copy(colour);
}
