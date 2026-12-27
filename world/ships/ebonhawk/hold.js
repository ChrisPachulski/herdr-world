// The ramp passage, the main hold, the arms of the corridor across the ship and the storage
// compartment, as Knights of the Old Republic shows them (25-29) and the deck plan lays them out
// (17: rooms 3, 11 and 12 and the corridor through 3).
//
// The ramp passage (17 room 12): a plain passage from the starboard arm forward to the slot in the
// hull, the ramp's tread running down it from the hinge past the doorway, its edges striped yellow
// and black as the hull's ramp is, a striped sill at the step onto it, two strip lamps in the roof,
// the ramp panel on the inboard wall, and across the slot at the doorway a two-leaf door that opens
// as the ramp comes down and shuts as it goes up.
//
// The main hold (25-28): a round room. In the middle the octagonal table on its stepped base, its
// top a glowing white ring round a dark hub, small control panels on its faces and two readouts on
// its rim; the galaxy map turning over it, which blooms into the space's own system. The curved low
// bench wraps the table's aft side; the workstation with its cyan screen stands against the
// forward-port wall; the big round white lamp in its octagonal housing hangs over the table. KOTOR's
// round doorways, each a thick ring with white light arcs, lead to the arms, the forward corridor
// and the aft corridor; cyan panels of linked circles, a blue wall screen and a pair of pipes stand
// on the round wall between them. Brushed traffic plates frame the grating around the table.
//
// The arms (29, 17): straight corridors either side out to the beam guns' closed access hatches,
// ribbed walls and ceiling beams, white bar lamps overhead, cyan circle panels, a small wall console
// by each hold door and a pipe run along the aft wall. Their forward walls open on the ramp passage
// and on the crew quarters. The aft walls open onto the two service passages.
//
// The storage compartment (17 room 11): a small dark locker room off the hold's forward-starboard
// wall, through a plain doorway; a tall shelving rack of cases and drums and a stack of crates. No
// lamp of its own.
//
// Working: the table draws the galaxy in and blooms into the space's system, each session a body
// in its state's colour, a waiting one pulsing red; the ramp panel raises or lowers the
// ramp, its lamp amber while it moves, green once down and red in orbit. In the jump the projection
// flickers and breaks into streaks; the lamps dip once as the ship lifts.
//
//   AREAS and DOORWAYS     the areas of the floor plan it builds (the storage given its rack)
//   build({ zones })       builds into zones.hold and returns what idle moves
//   controls               the holo table and the ramp panel
//   idle(t, own, drive)    every frame aboard
//
// Everything is in the room's coordinates (plan.js): the deck at y = 0. Small parts are gathered into
// one heap for each material across the four areas, so the zone draws in a few calls; each area's
// triangles are counted as it is built (own.spent).
import { THREE, basic, std, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, HOLD_DOORS, SERVICE_PASSAGES, rampY, DOWN } from './plan.js';
import * as aftRooms from './aft.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import {
  INSIDE, LAMPS, DISPLAY, FACE, STATE, EMPTY, WORLDS, WORLD_INK, worldMark, gauge,
  bin, quad, block, cube, rod, drum, mesh, hitBox, painted, surfaces, sessionKey, hash, unit,
  ringDoor, ringCut, ringShape, barLamp, wallPanel, grating,
} from './kit.js';

const P = Math.PI;
const TAU = P * 2;
const D = P / 180;
const UP = [0, 1, 0];
const X = [1, 0, 0];
const Z = [0, 0, 1];

///////////////
// Measures
///////////////

// The main hold.
const [CX, CZ] = LAYOUT.hold.at;
const R = LAYOUT.hold.r;                            // the round wall's inner face
const ROOF = LAYOUT.hold.roof;
const LAMP = LAYOUT.hold.lamp;                      // the big round lamp over the table
const HOUSING = { r: 1.06, low: 2.46 };              // the shallow octagonal housing around the round lamp

// The table: octagonal, flats square to the room, on a stepped base.
const TABLE = LAYOUT.table;
const TOP = { rim: 0.76, ring: 0.65, hub: 0.31, hubTop: 0.80 };
const HOLO_Y = 1.40;                                // the middle of the projection
const GLOBE_R = 0.46;                               // the cyan scan envelope
const MAP_SIZE = 1.3;                               // the galaxy map, across

// The bench round the table's aft side, the workstation against the forward-port wall.
const BENCH = LAYOUT.bench;
const WORK = LAYOUT.work;

// The round doorways in the hold's wall (kit.js ringDoor), and the corridors behind them: each
// far side's opening, half its width and its roof, for the bulkhead round it.
const RING = PLAN_DOORWAYS.hold.find((d) => d.id === 'd-arm-port').span;
const CUT = ringCut(RING);                          // the collar's half width and height
const EDGE = CUT.half + 0.06;                       // the pilasters' middles either side of a doorway
const PIER = 0.055;                                 // half a pilaster's thickness
const FAR_FACE = 0.17;                              // the bulkhead behind the ring, past its collar
const COLLAR = 0.16;                                // the collar's faces either side of the doorway's line
const doorway = (id) => [...PLAN_DOORWAYS.hold, ...PLAN_DOORWAYS.cockpit, ...PLAN_DOORWAYS.aft].find((d) => d.id === id);
const ROUND = [
  { ...doorway('d-arm-port'), far: { half: LAYOUT.arms.half, roof: LAYOUT.arms.roof } },
  { ...doorway('d-arm-stbd'), far: { half: LAYOUT.arms.half, roof: LAYOUT.arms.roof } },
  { ...doorway('d-corridor'), far: { half: LAYOUT.corridor.half, roof: LAYOUT.corridor.roof } },
  { ...doorway('d-aft'), far: { half: LAYOUT.aft.half, roof: LAYOUT.aft.roof } },
];

// The storage compartment, its plain doorway in the hold's wall and the rack along its outboard wall.
const STORE = LAYOUT.storage;
const STORE_DOOR = { b: HOLD_DOORS.storage, half: 0.55, high: 2.2 };
const SHELF = { x: [-3.93, -3.57], z: [1.5, 2.6], high: 2.0 };

// The arms of the corridor across the ship.
const ARMS = LAYOUT.arms;
const FORE = ARMS.z + ARMS.half;                    // their forward wall, 0.35
const AFT = ARMS.z - ARMS.half;                     // their aft wall, -1.15
const ARM_FROM = R - 0.2;                           // where their walls start, inside the ring's bore
const RIBS = [4.3, 5.5, 6.7, 7.9, 9.1];             // ribs and ceiling beams, out from the middle
// The openings in the arms' forward walls, [x0, x1, top]: the ramp passage's mouth, the quarters'
// round doorways (cut to kit.js's ringCut, filled by quarters.js's ring and collar).
const RAMP = LAYOUT.ramp;
const dorm = (x) => [x - CUT.half, x + CUT.half, CUT.high];
const OPENINGS = {
  [1]: [dorm(LAYOUT.dorms.port.door[0])],
  [-1]: [[RAMP.x - RAMP.half, RAMP.x + RAMP.half, RAMP.roof], dorm(LAYOUT.dorms.stbd.door[0])],
};
const SERVICE = { 1: SERVICE_PASSAGES.cargo.doors[0], '-1': SERVICE_PASSAGES.garage.doors[0] };
const serviceIsOpen = ({ between: [, passage] }) => aftRooms.AREAS.some(({ id }) => id === passage);

// The ramp passage.
const PX = RAMP.x;
const PH = RAMP.half;                               // half its width, between its walls
const MOUTH = FORE;                                 // where it opens off the arm
const HINGE_Z = RAMP.hinge;
const DOOR_Z = RAMP.door;
const DOOR_TOP = rampY(DOOR_Z) + 2.3;               // the doorway's head over its sill (plan.js THRESHOLD.high)
const LEAF = { z: DOOR_Z - 0.055, deep: 0.05 };      // the door's leaves, just inside the doorway
const STRIPE = 0.065;                               // the narrow striped edges of the tread
const PANEL = [PX + PH, 1.22, 0.95];                // the ramp panel, on the inboard wall at the head

///////////////
// Pieces
///////////////

// A point at bearing b and radius r round the hold's middle, at height y; the way in toward the
// middle and the way along the wall there.
const at = (b, r, y) => [CX + r * Math.sin(b), y, CZ + r * Math.cos(b)];
const inward = (b) => [-Math.sin(b), 0, -Math.cos(b)];
const along = (b) => [Math.cos(b), 0, -Math.sin(b)];
const bearingOf = (x, z) => Math.atan2(x - CX, z - CZ);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// One triangle, wound to face `n`.
function tri(into, a, b, c, n) {
  const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
  const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  const turned = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0;
  for (const p of turned ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(p[0], p[2]);
  }
}

// A profile's segments [[r0, y0], [r1, y1], [nr, ny]] with the joints between them turned: where one
// ends as the next begins, the corner is cut back by up to `ease` and closed with two narrow faces
// whose normals run from one segment's to the next's. Gives [p, q, normal at p, normal at q].
function turned(profile, ease = 0.012) {
  const long = ([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const square = ([p, q, n]) => {
    const l = long([p, q]) || 1;
    const m = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    return m[0] * n[0] + m[1] * n[1] < 0 ? [-m[0], -m[1]] : m;
  };
  const toward = (p, q, by) => {
    const l = long([p, q]) || 1;
    return [p[0] + ((q[0] - p[0]) * by) / l, p[1] + ((q[1] - p[1]) * by) / l];
  };
  const parts = profile.map((segment) => ({ p: segment[0], q: segment[1], n: square(segment), long: long(segment) }));
  const out = [];
  parts.forEach((part, i) => {
    const next = parts[i + 1];
    const joined = next && Math.hypot(next.p[0] - part.q[0], next.p[1] - part.q[1]) < 1e-6;
    const r = joined ? Math.min(ease, part.long * 0.4, next.long * 0.4) : 0;
    const corner = part.q;
    if (r) part.q = toward(corner, part.p, r);
    out.push([part.p, part.q, part.n, part.n]);
    if (!r) return;
    next.p = toward(corner, next.q, r);
    const middle = [0, 1].map((k) => (part.q[k] + 2 * corner[k] + next.p[k]) / 4);
    const between = [part.n[0] + next.n[0], part.n[1] + next.n[1]];
    out.push([part.q, middle, part.n, between], [middle, next.p, between, next.n]);
  });
  return out;
}

// A band swept round the hold from bearing a0 to a1 in steps of about `step`: each segment of the
// profile [[r0, y0], [r1, y1], [nr, ny]] runs from one point to the other, facing the side its
// normal (nr out, ny up) points to, so a curved surface shades smooth; its joints are turned.
function sweep(into, a0, a1, profile, step = 0.06) {
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  const bands = turned(profile);
  for (let i = 0; i < n; i += 1) {
    const [b0, b1] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
    for (const [[r0, y0], [r1, y1], from, to] of bands) {
      const normal = (b, [nr, ny]) => unit([nr * Math.sin(b), ny, nr * Math.cos(b)]);
      const corners = [at(b0, r0, y0), at(b1, r0, y0), at(b1, r1, y1), at(b0, r1, y1)];
      const uvs = [[r0 * b0, y0], [r0 * b1, y0], [r1 * b1, y1], [r1 * b0, y1]];
      quad(into, corners, normal((b0 + b1) / 2, [from[0] + to[0], from[1] + to[1]]), uvs, [normal(b0, from), normal(b1, from), normal(b1, to), normal(b0, to)]);
    }
  }
}

// The same round an octagon with its flats square to the room (flats at bearings k * 45 deg): each
// segment measured to the flats. With `round` its upright corners are turned to that radius, in
// three faces each, their normals running from one flat's to the next.
function octagon(into, profile, round = 0) {
  const k = 1 / Math.cos(P / 8);
  const steps = round ? 3 : 0;
  // Round the outline: which way each point's corner lies and which way the point faces.
  const outline = [];
  for (let i = 0; i < 8; i += 1) {
    const corner = (i - 0.5) * (P / 4);
    for (let j = 0; j <= steps; j += 1) outline.push([corner, corner - P / 8 + (P / 4) * (steps ? j / steps : 1)]);
    if (!steps) outline.push([(i + 0.5) * (P / 4), i * (P / 4)]);
  }
  const place = ([corner, facing], r, y) => {
    const c = Math.min(round, r * 0.5);
    return [CX + (r - c) * k * Math.sin(corner) + c * Math.sin(facing), y, CZ + (r - c) * k * Math.cos(corner) + c * Math.cos(facing)];
  };
  const bands = turned(profile);
  for (let i = 0; i < outline.length; i += 1) {
    if (!steps && i % 2) continue;
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    for (const [[r0, y0], [r1, y1], from, to] of bands) {
      const normal = ([, facing], [nr, ny]) => unit([nr * Math.sin(facing), ny, nr * Math.cos(facing)]);
      const [n0, n1] = [normal(a, from), normal(b, to)];
      quad(into, [place(a, r0, y0), place(b, r0, y0), place(b, r1, y1), place(a, r1, y1)], n0.map((v, d) => v + n1[d]), undefined, [n0, normal(b, from), n1, normal(a, to)]);
    }
  }
}

// Loose triangles poured into a heap: `place` puts a point, `turn` a normal, into the room.
function pour(into, geometry, place = (p) => p, turn = (n) => n) {
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(...place([position.getX(i), position.getY(i), position.getZ(i)]));
    into.normal.push(...turn([normal.getX(i), normal.getY(i), normal.getZ(i)]));
    into.uv.push(0.5, 0.5);
  }
}

// A box about `c` as kit.js's block, moulded: its edges and corners round to `radius`.
function moulded(into, c, axes, half, radius, steps = 2) {
  const [u, v] = axes.map(unit);
  const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const turn = (p) => [0, 1, 2].map((d) => u[d] * p[0] + v[d] * p[1] + w[d] * p[2]);
  pour(into, roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps), (p) => turn(p).map((x, d) => x + c[d]), turn);
}

// A pad bent round the hold from bearing a0 to a1: `section` its corners [r, y] in order round it,
// every edge and both ends turned to `ease`. `open` leaves off the side between the first two
// corners, where the pad stands against something.
function pad(into, a0, a1, section, ease, step = 0.09, open = false) {
  const count = section.length;
  const [mr, my] = [0, 1].map((k) => section.reduce((sum, p) => sum + p[k], 0) / count);
  // The section drawn in by `by` on every side, three points to each of its corners.
  const ring = (by) => section.flatMap((p, i) => {
    const [e, f] = [(i + count - 1) % count, (i + 1) % count].map((k) => unit([section[k][0] - p[0], section[k][1] - p[1], 0]));
    const half = Math.acos(Math.max(-1, Math.min(1, e[0] * f[0] + e[1] * f[1]))) / 2;
    const inwards = unit([e[0] + f[0], e[1] + f[1], 0]);
    const q = [0, 1].map((k) => p[k] + (inwards[k] * by) / Math.sin(half));
    const cut = (ease - by * 0.85) / Math.tan(half);
    const [from, to] = [e, f].map((d) => [q[0] + d[0] * cut, q[1] + d[1] * cut]);
    return [from, [0, 1].map((k) => (from[k] + 2 * q[k] + to[k]) / 4), to];
  });
  const rise = [0, P / 4, P / 2].map((t) => [(ease * (1 - Math.cos(t))) / mr, ease * (1 - Math.sin(t))]);
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  const stations = [
    ...rise.map(([on, by]) => [a0 + on, by]),
    ...Array.from({ length: n - 1 }, (_, i) => [a0 + ((a1 - a0) * (i + 1)) / n, 0]),
    ...rise.map(([on, by]) => [a1 - on, by]).reverse(),
  ].map(([b, by]) => ({ b, points: ring(by).map(([r, y]) => at(b, r, y)) }));
  const loose = bin();
  const long = count * 3;
  for (let i = 1; i < stations.length; i += 1) {
    const [s0, s1] = [stations[i - 1], stations[i]];
    const heart = at((s0.b + s1.b) / 2, mr, my);
    for (let j = 0; j < long; j += 1) {
      if (open && j === 2) continue;
      const k = (j + 1) % long;
      const corners = [s0.points[j], s0.points[k], s1.points[k], s1.points[j]];
      quad(loose, corners, [0, 1, 2].map((d) => corners.reduce((sum, p) => sum + p[d], 0) / 4 - heart[d]));
    }
  }
  for (const [{ b, points }, way] of [[stations[0], -1], [stations.at(-1), 1]]) {
    for (let j = 1; j < long - 1; j += 1) tri(loose, points[0], points[j], points[j + 1], along(b).map((v) => v * way));
  }
  pour(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(loose.position, 3)), 0.9));
}

// A box against the round wall at bearing b, `out` in from it: its axes along the wall, up, and
// in toward the middle.
const onWall = (into, b, out, y, half, skip) => block(into, at(b, R - out, y), [along(b), UP, inward(b)], half, skip);

// A box between two points, `half` across its other two axes, `side` the first of them.
function beam(into, p0, p1, side, half, skip) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const u = unit(d);
  const w = unit([u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]]);
  block(into, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], [u, side, w], [Math.hypot(...d) / 2, ...half], skip);
}

// Flat rectangles square to the room: across x at `z`, along z at `x`, and level at `y`.
const atZ = (into, z, x0, x1, y0, y1, facing) => quad(into, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, facing]);
const atX = (into, x, z0, z1, y0, y1, facing) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0]);
const atY = (into, y, x0, x1, z0, z1, facing) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, facing, 0]);

// A wall between two points in plan, from y0 to y1, facing toward `toward` ([x, z]).
function wallBetween(into, [ax, az], [bx, bz], y0, y1, [tx, tz]) {
  const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
  quad(into, [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], [tx - mx, 0, tz - mz]);
}

// A floor or ceiling over a polygon that can be seen whole from `middle`, as a fan of triangles.
function fan(into, middle, points, y, facing) {
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    tri(into, [middle[0], y, middle[1]], [a[0], y, a[1]], [b[0], y, b[1]], [0, facing, 0]);
  }
}

// The heaps of one area, one for each material.
function heaps() {
  const all = {};
  return { all, of: (name) => (all[name] ??= bin()) };
}

///////////////
// The screens and panels
///////////////

// Every screen and panel face of the four areas is drawn on one canvas, each in its own cell, and
// every face is a quad of one mesh mapped to its cell: the panels of the table's faces, its rim
// readouts, the workstation's monitor and reader, the wall screen, the arms' consoles, the ramp
// panel. [x, y, w, h] in the canvas's pixels.
const ATLAS = 1024;
const CELLS = {
  buttons: [0, 0, 512, 256],
  readout: [512, 0, 512, 256],
  monitor: [0, 256, 512, 352],
  reader: [512, 256, 256, 192],
  wall: [768, 256, 256, 192],
  ramp: [512, 448, 240, 320],
  arm: [768, 448, 128, 160],
  rim: [896, 448, 128, 96],
  rim2: [896, 544, 128, 96],
  service: [0, 608, 512, 192],
  equipment: [0, 800, 512, 224],
  circlesV: [512, 772, 144, 252],
  circlesH: [656, 644, 252, 144],
  circlesWide: [656, 800, 368, 144],
};

// A face's frame: dark glass, a thin border, and a title bar when given.
function screen(pen, w, h, title, color = DISPLAY.blue) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#33414E';
  pen.lineWidth = Math.max(2, w * 0.008);
  pen.strokeRect(2, 2, w - 4, h - 4);
  if (!title) return;
  pen.fillStyle = '#16222C';
  pen.fillRect(4, 4, w - 8, h * 0.13);
  text(pen, title, w * 0.05, h * 0.075, { font: fitFont(pen, title, w * 0.6, Math.round(h * 0.085), FACE, 700, 2), color, align: 'left', base: 'middle', track: '2px' });
}

// A panel of KOTOR's control keys, as the table's faces carry them (26, 27, 28): rows of small lit
// keys in red, amber, blue and white on a dark plate, two little screens among them.
const KEYS = ['#844744', '#D9A05D', '#5CA5D6', '#ABCBD6', '#4F6D73', '#5C94B9', '#486679', '#6B6EA8'];
function buttons(pen, w, h) {
  pen.fillStyle = '#1A1F24';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A444E';
  pen.lineWidth = 4;
  pen.strokeRect(3, 3, w - 6, h - 6);
  // Two small screens, left and right of the middle.
  for (const [x0, seed] of [[0.07, 3], [0.62, 7]]) {
    const [sx, sy, sw, sh] = [w * x0, h * 0.14, w * 0.3, h * 0.36];
    pen.fillStyle = '#0B2238';
    pen.fillRect(sx, sy, sw, sh);
    pen.fillStyle = DISPLAY.ink;
    for (let i = 0; i < 6; i += 1) pen.fillRect(sx + sw * 0.08, sy + sh * (0.15 + i * 0.13), sw * (0.25 + 0.6 * hash(i + seed)), sh * 0.06);
  }
  // Rows of keys.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 14; col += 1) {
      const color = KEYS[Math.floor(hash(row * 14 + col + 21) * KEYS.length)];
      const [x, y] = [w * (0.05 + col * 0.065), h * (0.58 + row * 0.13)];
      pen.fillStyle = '#0E1114';
      pen.fillRect(x - 2, y - 2, w * 0.05 + 4, h * 0.09 + 4);
      pen.fillStyle = color;
      pen.globalAlpha = hash(row * 7 + col * 3 + 5) > 0.25 ? 1 : 0.35;
      pen.fillRect(x, y, w * 0.05, h * 0.09);
      pen.globalAlpha = 1;
    }
  }
  pen.fillStyle = '#E8F0F6';
  for (let col = 0; col < 3; col += 1) pen.fillRect(w * (0.4 + col * 0.075), h * 0.18, w * 0.05, h * 0.07);
  pen.fillStyle = DISPLAY.red;
  pen.fillRect(w * 0.43, h * 0.33, w * 0.13, h * 0.08);
}

// The table's other face: a readout of the navicomputer, a course plotted across a grid, beside a
// block of keys.
function readout(pen, w, h) {
  pen.fillStyle = '#1A1F24';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A444E';
  pen.lineWidth = 4;
  pen.strokeRect(3, 3, w - 6, h - 6);
  const [sx, sy, sw, sh] = [w * 0.06, h * 0.12, w * 0.5, h * 0.76];
  pen.fillStyle = '#071A2A';
  pen.fillRect(sx, sy, sw, sh);
  pen.strokeStyle = 'rgba(79, 168, 255, 0.35)';
  pen.lineWidth = 1.5;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.moveTo(sx + (sw * i) / 6, sy);
    pen.lineTo(sx + (sw * i) / 6, sy + sh);
    pen.moveTo(sx, sy + (sh * i) / 6);
    pen.lineTo(sx + sw, sy + (sh * i) / 6);
    pen.stroke();
  }
  pen.strokeStyle = DISPLAY.amber;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(sx + sw * 0.1, sy + sh * 0.8);
  pen.quadraticCurveTo(sx + sw * 0.4, sy + sh * 0.1, sx + sw * 0.88, sy + sh * 0.3);
  pen.stroke();
  for (const [x, y] of [[0.1, 0.8], [0.88, 0.3]]) {
    pen.fillStyle = DISPLAY.ink;
    pen.beginPath();
    pen.arc(sx + sw * x, sy + sh * y, 6, 0, TAU);
    pen.fill();
  }
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const [x, y] = [w * (0.62 + col * 0.068), h * (0.14 + row * 0.19)];
      pen.fillStyle = KEYS[(row * 5 + col * 3) % KEYS.length];
      pen.globalAlpha = hash(row * 5 + col + 61) > 0.3 ? 1 : 0.35;
      pen.fillRect(x, y, w * 0.05, h * 0.12);
      pen.globalAlpha = 1;
    }
  }
}

// The workstation's monitor, the cyan screen of 25 and 27: the Ebon Hawk from above, its systems
// listed beside it.
function monitor(pen, w, h) {
  const back = pen.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, '#2FD8EA');
  back.addColorStop(1, '#12A9C8');
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(4, 40, 52, 0.35)';
  pen.lineWidth = 1.5;
  for (let i = 1; i < 12; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 12, 0);
    pen.lineTo((w * i) / 12, h);
    pen.stroke();
  }
  for (let i = 1; i < 8; i += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * i) / 8);
    pen.lineTo(w, (h * i) / 8);
    pen.stroke();
  }
  // The ship from above: the half-disc after body, the two pods and the cockpit block forward.
  const [cx, cy, s] = [w * 0.33, h * 0.58, h * 0.034];
  const shape = [[-10.2, 1.5], [-10.2, -6.4], [-6.1, -6.4], [-6.1, -1.3], [-2.4, -1.3], [-2.4, -10.3], [2.4, -10.3], [2.4, -1.3], [6.1, -1.3], [6.1, -6.4], [10.2, -6.4], [10.2, 1.5]];
  pen.fillStyle = 'rgba(4, 40, 52, 0.25)';
  pen.strokeStyle = '#06303C';
  pen.lineWidth = 3;
  pen.beginPath();
  shape.forEach(([x, y], i) => (i ? pen.lineTo(cx + x * s, cy + y * s) : pen.moveTo(cx + x * s, cy + y * s)));
  pen.arc(cx, cy + 1.5 * s, 10.2 * s, 0, P);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.arc(cx, cy + 0.4 * s, 3.3 * s, 0, TAU);
  pen.rect(cx - 9.7 * s, cy - 0.35 * s, 19.4 * s, 1.5 * s);
  pen.stroke();
  pen.fillStyle = '#FF6B3A';
  pen.beginPath();
  pen.arc(cx, cy + 0.4 * s, 0.9 * s, 0, TAU);
  pen.fill();
  const rows = [['HULL', '96'], ['SHIELDS', '100'], ['HYPERDRIVE', 'OK'], ['LIFE SUPPORT', 'OK'], ['CARGO', '12 T']];
  rows.forEach(([name, value], i) => {
    const y = h * (0.12 + i * 0.17);
    text(pen, name, w * 0.67, y, { font: fitFont(pen, name, w * 0.3, Math.round(h * 0.065), FACE, 700, 1), color: '#06303C', align: 'left', base: 'middle', track: '1px' });
    text(pen, value, w * 0.67, y + h * 0.075, { font: fitFont(pen, value, w * 0.3, Math.round(h * 0.07), FACE, 700, 1), color: '#032028', align: 'left', base: 'middle' });
  });
  pen.strokeStyle = '#06303C';
  pen.lineWidth = 5;
  pen.strokeRect(3, 3, w - 6, h - 6);
}

// The reader on the workstation's angled side table: a page of text lines and a seal.
function reader(pen, w, h) {
  screen(pen, w, h, 'DATAPAD');
  for (let i = 0; i < 7; i += 1) {
    pen.fillStyle = i === 2 ? DISPLAY.amber : 'rgba(201, 220, 234, 0.75)';
    pen.fillRect(w * 0.06, h * (0.24 + i * 0.1), w * (0.3 + 0.3 * hash(i + 41)), h * 0.04);
  }
  pen.strokeStyle = DISPLAY.ink;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(w * 0.82, h * 0.6, h * 0.17, 0, TAU);
  pen.moveTo(w * 0.82 - h * 0.17, h * 0.6);
  pen.lineTo(w * 0.82 + h * 0.17, h * 0.6);
  pen.stroke();
}

// The blue wall screen (26): the sensors' sweep, rings and a crosshair, with readings beside.
function sensors(pen, w, h) {
  screen(pen, w, h, 'SENSORS');
  const [cx, cy, r] = [w * 0.36, h * 0.58, h * 0.32];
  pen.strokeStyle = DISPLAY.ink;
  pen.lineWidth = 2.5;
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = 'rgba(124, 200, 255, 0.3)';
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.arc(cx, cy, r, -0.9, -0.2);
  pen.fill();
  for (const [x, y, c] of [[0.2, -0.4, DISPLAY.amber], [-0.5, 0.3, DISPLAY.ink], [0.55, 0.45, DISPLAY.red]]) {
    pen.fillStyle = c;
    pen.fillRect(cx + x * r - 4, cy + y * r - 4, 8, 8);
  }
  gauge(pen, w * 0.82, h * 0.42, h * 0.13, DISPLAY.ink, 1.7);
  gauge(pen, w * 0.82, h * 0.78, h * 0.13, DISPLAY.amber, 1.3);
}

// The small wall console by each of the hold's doors in the arms (29): a violet screen with a globe
// and two keys under it.
function wallConsole(pen, w, h) {
  pen.fillStyle = '#22262B';
  pen.fillRect(0, 0, w, h);
  const [sx, sy, sw, sh] = [w * 0.12, h * 0.08, w * 0.76, h * 0.55];
  const back = pen.createLinearGradient(0, sy, 0, sy + sh);
  back.addColorStop(0, '#5A3CC8');
  back.addColorStop(1, '#2A1C70');
  pen.fillStyle = back;
  pen.fillRect(sx, sy, sw, sh);
  pen.strokeStyle = '#E4D8FF';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(sx + sw / 2, sy + sh / 2, sh * 0.32, 0, TAU);
  pen.ellipse(sx + sw / 2, sy + sh / 2, sh * 0.14, sh * 0.32, 0, 0, TAU);
  pen.moveTo(sx + sw / 2 - sh * 0.32, sy + sh / 2);
  pen.lineTo(sx + sw / 2 + sh * 0.32, sy + sh / 2);
  pen.stroke();
  for (const [x, c] of [[0.2, DISPLAY.blue], [0.58, DISPLAY.amber]]) {
    pen.fillStyle = c;
    pen.fillRect(w * x, h * 0.74, w * 0.22, h * 0.12);
  }
}

// A rim readout of the table: two bars and a number.
function rim(pen, w, h, seed) {
  screen(pen, w, h);
  for (let i = 0; i < 3; i += 1) {
    pen.fillStyle = i === 1 ? DISPLAY.amber : DISPLAY.ink;
    pen.fillRect(w * 0.1, h * (0.2 + i * 0.22), w * (0.3 + 0.5 * hash(i + seed)), h * 0.12);
  }
}

// The ramp panel's face: its name, the ramp drawn up and down, the lamp's legend and the ring round
// the button.
function rampFace(pen, w, h) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A4048';
  pen.lineWidth = 4;
  pen.strokeRect(6, 6, w - 12, h - 12);
  text(pen, 'BOARDING RAMP', w / 2, h * 0.09, { font: fitFont(pen, 'BOARDING RAMP', w * 0.8, Math.round(h * 0.07), FACE, 700, 2), color: DISPLAY.pale, align: 'center', base: 'middle', track: '2px' });
  pen.strokeStyle = '#3A4048';
  pen.strokeRect(w * 0.33, h * 0.17, w * 0.34, h * 0.12);
  pen.strokeStyle = DISPLAY.amber;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.4);
  pen.lineTo(w * 0.6, h * 0.4);
  pen.moveTo(w * 0.12, h * 0.46);
  pen.lineTo(w * 0.56, h * 0.58);
  pen.stroke();
  text(pen, 'UP', w * 0.67, h * 0.4, { font: fitFont(pen, 'UP', w * 0.25, Math.round(h * 0.05), FACE, 700, 0), color: DISPLAY.pale, align: 'left', base: 'middle' });
  text(pen, 'DOWN', w * 0.62, h * 0.58, { font: fitFont(pen, 'DOWN', w * 0.3, Math.round(h * 0.05), FACE, 700, 0), color: DISPLAY.pale, align: 'left', base: 'middle' });
  [['#FFC27A', 'MOVING'], ['#6DFFA8', 'DOWN'], ['#FF4B3E', 'LOCKED']].forEach(([color, word], i) => {
    const y = h * (0.71 + i * 0.075);
    pen.fillStyle = color;
    pen.fillRect(w * 0.08, y - h * 0.015, w * 0.07, h * 0.03);
    text(pen, word, w * 0.19, y, { font: fitFont(pen, word, w * 0.3, Math.round(h * 0.045), FACE, 600, 1), color: DISPLAY.pale, align: 'left', base: 'middle', track: '1px' });
  });
  pen.strokeStyle = INSIDE.rust;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.arc(w * 0.72, h * 0.785, w * 0.15, 0, TAU);
  pen.stroke();
  text(pen, 'PRESS', w * 0.72, h * 0.95, { font: fitFont(pen, 'PRESS', w * 0.3, Math.round(h * 0.04), FACE, 700, 2), color: DISPLAY.amber, align: 'center', base: 'middle', track: '2px' });
}

function plate(pen, w, h, title, lit = false) {
  pen.fillStyle = lit ? '#263235' : '#333B3B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#141C20';
  pen.lineWidth = 5;
  pen.strokeRect(5, 5, w - 10, h - 10);
  pen.strokeStyle = '#677778';
  pen.lineWidth = 2;
  pen.strokeRect(10, 10, w - 20, h - 20);
  for (const x of [0.045, 0.955]) {
    for (const y of [0.11, 0.89]) {
      pen.fillStyle = '#0E1517';
      pen.fillRect(w * x - 3, h * y - 3, 6, 6);
      pen.fillStyle = '#8D9791';
      pen.fillRect(w * x - 2, h * y - 1, 4, 1);
    }
  }
  text(pen, title, w * 0.1, h * 0.29, { font: fitFont(pen, title, w * 0.8, h * 0.14, FACE, 600, 1), color: '#A7B2AF', base: 'middle', track: '1px' });
  for (let i = 0; i < 19; i += 1) {
    const x = w * (0.1 + i * 0.043);
    pen.fillStyle = '#141B1E';
    pen.fillRect(x, h * 0.49, w * 0.027, h * 0.29);
    pen.fillStyle = lit && i % 5 === 0 ? KEYS[i % KEYS.length] : '#576361';
    pen.fillRect(x, h * (lit ? 0.53 : 0.76), w * 0.027, h * 0.025);
  }
}

function circleGrille(pen, w, h, count, vertical = false) {
  pen.fillStyle = '#263439';
  pen.fillRect(0, 0, w, h);
  const unit = Math.min(w, h);
  const spacing = unit / 15;
  pen.fillStyle = '#111F24';
  for (let row = 0; row * spacing < h; row += 1) {
    for (let x = (row % 2) * spacing / 2; x < w; x += spacing) {
      pen.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k + 0.5) * P / 3;
        const [px, py] = [x + Math.cos(a) * spacing * 0.4, row * spacing + Math.sin(a) * spacing * 0.4];
        if (k === 0) pen.moveTo(px, py);
        else pen.lineTo(px, py);
      }
      pen.closePath();
      pen.fill();
    }
  }
  pen.strokeStyle = '#627374';
  pen.lineWidth = unit * 0.024;
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - pen.lineWidth * 2, h - pen.lineWidth * 2);
  const radius = unit * 0.28;
  const centres = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return vertical ? [w / 2, h * t] : [w * t, h / 2];
  });
  pen.lineCap = 'round';
  for (const [ink, width] of [['#477E82', 0.062], ['#A0E5E7', 0.022]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = unit * width;
    pen.beginPath();
    for (const [x, y] of centres) {
      pen.moveTo(x + radius, y);
      pen.arc(x, y, radius, 0, TAU);
    }
    for (let i = 1; i < centres.length; i += 1) {
      const [ax, ay] = centres[i - 1];
      const [bx, by] = centres[i];
      pen.moveTo(ax + (vertical ? 0 : radius), ay + (vertical ? radius : 0));
      pen.lineTo(bx - (vertical ? 0 : radius), by - (vertical ? radius : 0));
    }
    pen.stroke();
  }
}

const PAINT = {
  buttons, readout, monitor, reader, wall: sensors, ramp: rampFace, arm: wallConsole,
  rim: (pen, w, h) => rim(pen, w, h, 5), rim2: (pen, w, h) => rim(pen, w, h, 11),
  service: (pen, w, h) => plate(pen, w, h, 'DECK SERVICE'),
  equipment: (pen, w, h) => plate(pen, w, h, 'SIGNAL DISTRIBUTION', true),
  circlesV: (pen, w, h) => circleGrille(pen, w, h, 2, true),
  circlesH: (pen, w, h) => circleGrille(pen, w, h, 2),
  circlesWide: (pen, w, h) => circleGrille(pen, w, h, 3),
};
let atlas_ = null;
function atlas() {
  atlas_ ??= canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#05080A';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    for (const [name, [x, y, w, h]] of Object.entries(CELLS)) {
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      PAINT[name](pen, w, h);
      pen.restore();
    }
  });
  return atlas_;
}
const atlasMaterial = () => new THREE.MeshBasicMaterial({ map: atlas(), toneMapped: false });

// A screen face `w` by `h` about `c`, facing `n` (level), showing its cell; or tipped back by `tilt`.
function face(into, cell, c, n, w, h, tilt = 0) {
  const [x, y, cw, ch] = CELLS[cell];
  const right = unit([n[2], 0, -n[0]]);
  const up = [-n[0] * Math.sin(tilt), Math.cos(tilt), -n[2] * Math.sin(tilt)];
  const p = (u, v) => [0, 1, 2].map((d) => c[d] + right[d] * u + up[d] * v);
  const [u0, u1, v0, v1] = [x / ATLAS, (x + cw) / ATLAS, 1 - (y + ch) / ATLAS, 1 - y / ATLAS];
  const normal = unit([n[0] * Math.cos(tilt), Math.sin(tilt), n[2] * Math.cos(tilt)]);
  quad(into, [p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2)], normal, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A raised frame round a face of the same place and size: it covers the glass's cut edge, its own
// corners and edges turned.
const FRAME = { wide: 0.013, deep: 0.011, corner: 0.012 };
const FRAME_SECTION = turned([
  [[0, -0.002], [0, FRAME.deep], [-1, 0]],
  [[0, FRAME.deep], [FRAME.wide, FRAME.deep], [0, 1]],
  [[FRAME.wide, FRAME.deep], [FRAME.wide, -0.012], [1, 0]],
], 0.005);
function frame(into, c, n, w, h, tilt = 0) {
  const right = unit([n[2], 0, -n[0]]);
  const up = [-n[0] * Math.sin(tilt), Math.cos(tilt), -n[2] * Math.sin(tilt)];
  const out = [n[0] * Math.cos(tilt), Math.sin(tilt), n[2] * Math.cos(tilt)];
  const [hu, hv] = [w / 2 - 0.003 - FRAME.corner, h / 2 - 0.003 - FRAME.corner];
  const outline = [0, 1, 2, 3].flatMap((q) => [0, 1, 2].map((j) => ({ turn: (q + j / 2) * (P / 2), u: q === 0 || q === 3 ? hu : -hu, v: q < 2 ? hv : -hv })));
  const way = ({ turn }, s, z) => [0, 1, 2].map((d) => (right[d] * Math.cos(turn) + up[d] * Math.sin(turn)) * s + out[d] * z);
  const place = (o, [s, z]) => way(o, FRAME.corner + s, z).map((v, d) => c[d] + right[d] * o.u + up[d] * o.v + v);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    for (const [p, q, from, to] of FRAME_SECTION) {
      const normals = [way(a, ...from), way(b, ...from), way(b, ...to), way(a, ...to)].map(unit);
      quad(into, [place(a, p), place(b, p), place(b, q), place(a, q)], normals[0].map((v, d) => v + normals[2][d]), undefined, normals);
    }
  });
}

// A face in its frame. The plates that are no screen (PLATES) are drawn as metal the room lights.
const PLATES = ['service', 'equipment'];
function framed(of, screens, cell, ...where) {
  face(PLATES.includes(cell) ? of('plate') : screens, cell, ...where);
  frame(of('gunmetal'), ...where);
}

///////////////
// The main hold
///////////////

// A point of a round doorway: `u` along its line, `v` up, `w` out of the hold; and its axes.
const doorAxes = (d) => ({ u: [Math.cos(d.facing), 0, -Math.sin(d.facing)], w: [-Math.sin(d.facing), 0, -Math.cos(d.facing)] });
function doorPoint(d, u, v, w) {
  const a = doorAxes(d);
  return [d.at[0] + a.u[0] * u + a.w[0] * w, v, d.at[2] + a.u[2] * u + a.w[2] * w];
}

// The span of bearings of the hold's wall a round doorway takes, its pilasters' outer sides included.
function doorGap(d) {
  const b = bearingOf(d.at[0], d.at[2]);
  const ends = [-1, 1].map((s) => {
    const p = doorPoint(d, s * (EDGE + PIER), 0, -COLLAR);
    return b + wrap(bearingOf(p[0], p[2]) - b);
  });
  return [Math.min(...ends), Math.max(...ends)];
}
const STORE_GAP = [STORE_DOOR.b - Math.asin(STORE_DOOR.half / R), STORE_DOOR.b + Math.asin(STORE_DOOR.half / R)];

// The arcs of round wall between the doorways, each [a0, a1] with a0 < a1.
function wallArcs() {
  const gaps = [...ROUND.map(doorGap), STORE_GAP].map(([a, b]) => [wrap(a), wrap(a) + (b - a)]).sort((p, q) => p[0] - q[0]);
  return gaps.map((gap, i) => {
    const next = gaps[(i + 1) % gaps.length];
    return [gap[1], next[0] + (i === gaps.length - 1 ? TAU : 0)];
  }).filter(([a, b]) => b > a + 1e-4);
}

// The deck: hex plate over the whole round floor, a darker octagonal band round the table as the K2
// hold has it (28), edged, and the seams of the plates out to the wall.
function holdFloor(of) {
  for (let i = 0; i < 64; i += 1) {
    const [b0, b1] = [(i / 64) * TAU, ((i + 1) / 64) * TAU];
    tri(of('traffic'), [CX, 0, CZ], at(b1, R + 0.06, 0), at(b0, R + 0.06, 0), UP);
  }
  octagon(of('grate'), [[[1.22, 0.003], [2.05, 0.003], [0, 1]]]);
  octagon(of('edge'), [[[2.05, 0.004], [2.09, 0.004], [0, 1]], [[1.185, 0.004], [1.22, 0.004], [0, 1]]]);
  for (let k = 0; k < 8; k += 1) {
    const b = (k + 0.5) * (P / 4);
    beam(of('rib'), at(b, 2.28, 0.003), at(b, R - 0.05, 0.003), UP, [0.003, 0.007], ['-u', '+u']);
  }
}

// The round wall between the doorways: the panels, a dark kick plate, a ledge at waist height, a
// band and a cornice high up, and upright ribs.
function holdWall(of, arcs) {
  for (const [a0, a1] of arcs) {
    sweep(of('bulkhead'), a0, a1, [[[R, 0.15], [R, ROOF], [-1, 0]]]);
    sweep(of('rust'), a0, a1, [[[R - 0.012, 0.17], [R - 0.012, 0.56], [-1, 0]], [[R - 0.016, 2.17], [R - 0.016, 2.39], [-1, 0]]]);
    sweep(of('rib'), a0, a1, [
      [[R - 0.04, 0], [R - 0.04, 0.15], [-1, 0]],
      [[R - 0.04, 0.15], [R, 0.15], [0, 1]],
      [[R, 0.95], [R - 0.045, 0.95], [0, -1]],
      [[R - 0.045, 0.95], [R - 0.045, 1.0], [-1, 0]],
      [[R - 0.045, 1.0], [R, 1.0], [0, 1]],
      [[R, 2.14], [R - 0.03, 2.14], [0, -1]],
      [[R - 0.03, 2.14], [R - 0.03, 2.2], [-1, 0]],
      [[R - 0.03, 2.2], [R, 2.2], [0, 1]],
      [[R, 2.42], [R - 0.09, 2.42], [0, -1]],
      [[R - 0.09, 2.42], [R - 0.09, 2.5], [-1, 0]],
      [[R - 0.09, 2.5], [R, ROOF], [-0.7, -0.7]],
    ]);
    sweep(of('edge'), a0, a1, [[[R - 0.048, 0.98], [R - 0.048, 0.993], [-1, 0]]]);
    for (const y of [0.32, 0.39]) sweep(of('pipe'), a0 + 0.015, a1 - 0.015, [
      [[R - 0.012, y - 0.018], [R - 0.051, y - 0.012], [-0.5, -0.6]],
      [[R - 0.051, y - 0.012], [R - 0.051, y + 0.012], [-1, 0]],
      [[R - 0.051, y + 0.012], [R - 0.012, y + 0.018], [-0.5, 0.6]],
    ], 0.11);
    const n = Math.max(1, Math.round(((a1 - a0) * R) / 0.75));
    // A pressed panel on the wall in each bay between the ribs.
    const bay = (a1 - a0) / n;
    for (let k = 0; k < n && bay > 0.1; k += 1) {
      pad(of('bulkhead'), a0 + bay * k + 0.026, a0 + bay * (k + 1) - 0.026, [[R, 1.05], [R, 2.09], [R - 0.018, 2.09], [R - 0.018, 1.05]], 0.008, 0.08, true);
    }
    for (let k = 0; k <= n; k += 1) {
      const b = a0 + ((a1 - a0) * k) / n;
      if (k === 0 || k === n || CLEAR_OF.some(([lo, hi]) => b > lo && b < hi)) continue;
      onWall(of('rib'), b, 0.03, 1.28, [0.04, 1.13, 0.03], ['+v', '-v']);
    }
  }
}
// Bearings kept clear of upright ribs, where a panel, a screen or the pipes stand.
const CLEAR_OF = [];

// A round doorway in the hold's wall: the ring and its collar (kit.js), the bulkhead behind it round
// the far side's opening, a pilaster either side joining the collar to the round wall, the lintel
// over it to the ceiling, and the deck and ceiling out to the collar.
function holdDoor(of, d) {
  ringDoor({ rib: of('white'), strip: of('strip') }, d.at, d.facing, RING);
  const { u, w } = doorAxes(d);
  const toHold = w.map((v) => -v);
  const pt = (du, v, dw) => doorPoint(d, du, v, dw);
  const { c, r } = ringShape(RING);
  const start = -Math.asin(c / r);
  const finish = P - start;
  const arc = (a, radius, z) => pt(Math.cos(a) * radius, Math.max(0, c + Math.sin(a) * radius), z);
  // A narrow raised casting on the hold face and a dark inset seam inside the lit track.
  for (let i = 0; i < 40; i += 1) {
    const [a, b] = [start + (finish - start) * i / 40, start + (finish - start) * (i + 1) / 40];
    for (const [inner, outer, depth0, depth1, material] of [
      [0.108, 0.145, -0.252, -0.268, 'edge'],
      [0.145, 0.2, -0.268, -0.223, 'panel'],
    ]) {
      quad(of(material), [arc(a, r + inner, depth0), arc(b, r + inner, depth0), arc(b, r + outer, depth1), arc(a, r + outer, depth1)], toHold);
    }
  }
  for (const angle of [0.04, P - 0.04]) {
    const [x, y, z] = arc(angle, r + 0.19, -0.29);
    block(of('edge'), [x, y, z], [u, UP, w], [0.068, 0.042, 0.035]);
    block(of('panel'), [x - 0.039 * w[0], y, z - 0.039 * w[2]], [u, UP, w], [0.041, 0.024, 0.009]);
  }
  // The bulkhead, facing the hold, round the far side's opening.
  const { half, roof } = d.far;
  const bulk = (u0, u1, v0, v1) => quad(of('rib'), [pt(u0, v0, FAR_FACE), pt(u1, v0, FAR_FACE), pt(u1, v1, FAR_FACE), pt(u0, v1, FAR_FACE)], toHold);
  bulk(-CUT.half, -half, 0, CUT.high);
  bulk(half, CUT.half, 0, CUT.high);
  bulk(-half, half, roof, CUT.high);
  // The pilasters either side, each from the round wall's end to the collar's edge.
  const ends = [-1, 1].map((s) => {
    const setback = d.id === 'd-aft' && s === 1 ? 0.09 : 0;
    const e = pt(s * EDGE, 0, -COLLAR - setback);
    const outer = pt(s * (EDGE + PIER), 0, -COLLAR);
    const a = at(bearingOf(outer[0], outer[2]), R, 0);
    const long = Math.hypot(e[0] - a[0], e[2] - a[2]);
    const dir = long > 0.05 ? [(e[0] - a[0]) / long, 0, (e[2] - a[2]) / long] : toHold;
    const mid = long > 0.05 ? [(a[0] + e[0]) / 2, ROOF / 2, (a[2] + e[2]) / 2] : [e[0], ROOF / 2, e[2]];
    block(of('panel'), mid, [dir, UP, [-dir[2], 0, dir[0]]], [Math.max(long, 0.1) / 2 + PIER, ROOF / 2, PIER]);
    return { a, e: pt(s * (EDGE + PIER), 0, FAR_FACE + 0.08) };
  });
  // The lintel over the collar, up to the ceiling.
  block(of('panel'), pt(0, (CUT.high + ROOF) / 2 + 0.01, 0.05), [u, UP, w], [EDGE + PIER, (ROOF - CUT.high) / 2 + 0.02, 0.15]);
  // The deck and the ceiling between the round wall and the collar, out through the bore.
  const outline = [ends[0].a, ends[0].e, ends[1].e, ends[1].a].map((p) => [p[0], p[2]]);
  const middle = [(outline[0][0] + outline[2][0]) / 2, (outline[0][1] + outline[2][1]) / 2];
  fan(of('traffic'), middle, outline, -0.006, 1);
  fan(of('headliner'), middle, outline, ROOF + 0.006, -1);
}

// The ceiling: flat over the round room, eight beams out from the lamp's housing to the wall; the
// housing, octagonal, hung round the lamp; the lamp itself is its own (it dips, build).
function holdCeiling(of) {
  for (let i = 0; i < 64; i += 1) {
    const [b0, b1] = [(i / 64) * TAU, ((i + 1) / 64) * TAU];
    tri(of('headliner'), [CX, ROOF, CZ], at(b0, R + 0.06, ROOF), at(b1, R + 0.06, ROOF), [0, -1, 0]);
  }
  for (let k = 0; k < 8; k += 1) {
    const b = (k + 0.5) * (P / 4);
    beam(of('rib'), at(b, HOUSING.r + 0.02, ROOF - 0.06), at(b, R - 0.08, ROOF - 0.06), along(b), [0.12, 0.06], ['+v']);
    beam(of('white'), at(b + 0.03, HOUSING.r + 0.19, ROOF - 0.127), at(b + 0.03, R - 0.23, ROOF - 0.127), along(b), [0.021, 0.01], ['+v']);
  }
  octagon(of('panel'), [
    [[HOUSING.r, ROOF], [HOUSING.r, HOUSING.low + 0.06], [1, 0]],
    [[HOUSING.r, HOUSING.low + 0.06], [HOUSING.r - 0.06, HOUSING.low], [0.7, -0.7]],
    [[HOUSING.r - 0.06, HOUSING.low], [LAMP.r + 0.08, HOUSING.low], [0, -1]],
  ], 0.12);
  octagon(of('rib'), [
    [[LAMP.r + 0.08, HOUSING.low], [LAMP.r + 0.02, LAMP.y - 0.04], [-0.8, -0.5]],
    [[LAMP.r + 0.02, LAMP.y - 0.04], [LAMP.r, LAMP.y - 0.04], [0, -1]],
  ], 0.12);
  // The round lamp's bezel, closing the octagon's corners round it.
  sweep(of('rib'), 0, TAU, [[[LAMP.r + 0.1, LAMP.y - 0.034], [LAMP.r, LAMP.y - 0.034], [0, -1]]], 0.11);
  // Bolts round the housing's underside.
  for (let k = 0; k < 16; k += 1) {
    const b = ((k + 0.5) / 16) * TAU;
    block(of('chrome'), at(b, (HOUSING.r + LAMP.r) / 2 + 0.03, HOUSING.low - 0.005), [along(b), UP, inward(b)], [0.025, 0.006, 0.025], ['+v']);
  }
}

// The projection table: an open plinth, recessed electronics and a low chamfered work surface.
function table(of, screens) {
  const { high, r } = TABLE;
  octagon(of('rib'), [
    [[1.06, 0], [1.06, 0.06], [1, 0]],
    [[1.06, 0.06], [0.88, 0.09], [0.5, 1]],
    [[0.82, 0.08], [0.82, 0.48], [1, 0]],
  ], 0.08);
  octagon(of('gunmetal'), [
    [[0.88, 0.27], [0.98, 0.34], [1, -1]],
    [[0.98, 0.34], [r, 0.40], [1, 0]],
    [[r, 0.40], [r, high - 0.21], [1, 0]],
  ], 0.08);
  octagon(of('bulkhead'), [
    [[r, high - 0.21], [r, high - 0.18], [1, 0]],
    [[r, high - 0.18], [TOP.rim, high], [0.6, 1]],
    [[TOP.rim, high], [TOP.ring, high], [0, 1]],
  ], 0.08);
  octagon(of('rib'), [
    [[TOP.ring, high], [TOP.hub, high], [0, 1]],
  ], 0.08);
  sweep(of('disc'), 0, TAU, [[[0.63, high + 0.002], [0.49, high + 0.002], [0, 1]]], 0.11);
  sweep(of('edge'), 0, TAU, [
    [[0.648, high], [0.648, high + 0.009], [1, 0]],
    [[0.648, high + 0.009], [0.628, high + 0.009], [0, 1]],
    [[0.628, high + 0.009], [0.628, high], [-1, 0]],
    [[0.491, high], [0.491, high + 0.009], [1, 0]],
    [[0.491, high + 0.009], [0.47, high + 0.009], [0, 1]],
    [[0.47, high + 0.009], [0.47, high], [-1, 0]],
  ], 0.11);
  octagon(of('rust'), [
    [[TOP.hub, high], [0.28, TOP.hubTop], [1, 0.6]],
    [[0.28, TOP.hubTop], [0.262, TOP.hubTop], [0, 1]],
  ], 0.05);
  octagon(of('edge'), [[[0.262, TOP.hubTop], [0.2, TOP.hubTop], [0, 1]]], 0.05);
  drum(of('console'), CX, CZ, 0.225, high, TOP.hubTop - 0.004, 24);
  for (let k = 0; k < 8; k += 1) {
    const b = k * (P / 4);
    const n = inward(b).map((v) => -v);
    const u = along(b);
    const pt = (r, y) => at(b, r, y);
    // Isolated feet and a service cassette below each chamfer.
    block(of('panel'), pt(0.89, 0.2), [u, UP, n], [0.095, 0.112, 0.065]);
    block(of('edge'), pt(0.955, 0.18), [u, UP, n], [0.067, 0.038, 0.006]);
    block(of('rib'), pt(r + 0.002, 0.485), [u, UP, n], [0.304, 0.078, 0.009]);
    framed(of, screens, k % 2 ? 'equipment' : k % 4 ? 'readout' : 'buttons', pt(r + 0.013, 0.485), n, 0.56, 0.122);
    for (const side of [-1, 1]) block(of('edge'), at(b + side * 0.346, 1.02, 0.542), [u, UP, n], [0.016, 0.021, 0.012]);
    if (k % 2) continue;
    const built = k === 0 || k === 4;
    const tilt = 0.94;
    const normal = [n[0] * Math.cos(tilt), Math.sin(tilt), n[2] * Math.cos(tilt)];
    const slope = [-n[0] * Math.sin(tilt), Math.cos(tilt), -n[2] * Math.sin(tilt)];
    const centre = pt(0.876, high - 0.078);
    block(of('rib'), centre, [u, normal, slope], [0.164, 0.012, 0.073]);
    framed(of, screens, built ? 'rim' : 'rim2', centre.map((v, i) => v + normal[i] * 0.013), n, 0.285, 0.114, tilt);
  }
}

// Three upholstered stations sit inside a curved metal back, keeping the outer walk lane clear.
function bench(of) {
  const { r0, r1, a0, a1, seat } = BENCH;
  sweep(of('green'), a0, a1, [
    [[r0 + 0.035, 0.035], [r0 + 0.035, seat - 0.07], [-1, 0]],
    [[r0 + 0.035, seat - 0.07], [r0 + 0.09, seat - 0.03], [-1, 0.7]],
    [[r1 - 0.035, 0.045], [r1, 0.12], [1, -0.5]],
    [[r1, 0.12], [r1, seat + 0.11], [1, 0]],
    [[r1, seat + 0.11], [r1 - 0.035, seat + 0.15], [1, 0.6]],
    [[r1 - 0.035, seat + 0.15], [r1 - 0.13, seat + 0.15], [0, 1]],
    [[r1 - 0.13, seat + 0.15], [r1 - 0.14, seat - 0.03], [-1, 0]],
  ], 0.075);
  sweep(of('rib'), a0, a1, [
    [[r0 + 0.045, 0], [r0 + 0.03, 0.09], [-1, 0]],
    [[r1 - 0.03, 0.06], [r1 - 0.033, 0], [1, 0]],
  ], 0.075);
  sweep(of('rust'), a0, a1, [[[r1 + 0.003, seat + 0.05], [r1 + 0.003, seat + 0.094], [1, 0]]], 0.075);
  sweep(of('edge'), a0, a1, [[[r1 + 0.004, seat + 0.095], [r1 + 0.004, seat + 0.105], [1, 0]]], 0.075);
  for (let k = 0; k < 3; k += 1) {
    const angle = (a1 - a0) / 3;
    const a = a0 + k * angle + 0.018;
    const b = a + angle - 0.032;
    pad(of('hide'), a, b, [[r0 + 0.048, seat - 0.075], [r0 + 0.048, seat], [r1 - 0.138, seat], [r1 - 0.138, seat - 0.075]], 0.026, 0.065);
    const mid = (a + b) / 2;
    pad(of('hide'), mid - 0.145, mid + 0.145, [[r1 - 0.145, seat - 0.01], [r1 - 0.115, seat + 0.355], [r1 - 0.059, seat + 0.355], [r1 - 0.044, seat - 0.01]], 0.022, 0.057);
    for (const end of [mid - 0.147, mid + 0.147]) {
      block(of('rust'), at(end, r1 - 0.093, seat + 0.237), [along(end), UP, inward(end)], [0.011, 0.108, 0.035]);
    }
    for (const end of [a, b]) {
      block(of('edge'), at(end, r1 + 0.002, 0.29), [along(end), UP, inward(end)], [0.007, 0.175, 0.003]);
    }
  }
  for (const b of [a0, a1]) {
    block(of('panel'), at(b, (r0 + r1) / 2 + 0.015, 0.215), [along(b), UP, inward(b)], [0.018, 0.215, 0.21], ['-v']);
    block(of('rust'), at(b, r1 - 0.08, seat + 0.038), [along(b), UP, inward(b)], [0.018, 0.112, 0.061]);
  }
}

// The perimeter station has a continuous worktop, a knee recess and a compact pedestal seat.
function workstation(of, screens) {
  const b = WORK.turn;
  const [wx, wz] = WORK.at;
  const u = along(b);
  const n = inward(b);
  const o = n.map((v) => -v);
  const pt = (du, y, dw) => [wx + u[0] * du + o[0] * dw, y, wz + u[2] * du + o[2] * dw];
  const box = (into, du, y, dw, half, skip) => block(into, pt(du, y, dw), [u, UP, o], half, skip);
  const soft = (into, du, y, dw, half, radius, steps) => moulded(into, pt(du, y, dw), [u, UP, o], half, radius, steps);
  const top = 0.82;
  box(of('rib'), 0.02, 0.05, 0.09, [0.86, 0.05, 0.27], ['-v']);
  soft(of('green'), -0.27, 0.43, 0.045, [0.56, 0.35, 0.24], 0.03);
  soft(of('panel'), 0.76, 0.27, 0.06, [0.082, 0.23, 0.24], 0.03);
  box(of('rib'), 0.48, 0.29, 0.24, [0.24, 0.23, 0.052]);
  soft(of('white'), -0.255, top - 0.027, 0.031, [0.59, 0.027, 0.312], 0.02);
  box(of('rust'), -0.255, top - 0.071, -0.277, [0.57, 0.019, 0.012]);
  box(of('rib'), -0.28, 0.39, -0.202, [0.38, 0.14, 0.016]);
  framed(of, screens, 'equipment', pt(-0.28, 0.39, -0.223), n, 0.69, 0.232);
  for (const x of [-0.73, 0.79]) box(of('edge'), x, 0.35, -0.197, [0.014, 0.175, 0.05]);

  const [sx, , sz] = pt(0.51, 0, -0.165);
  drum(of('rib'), sx, sz, 0.19, 0.006, 0.053, 12);
  drum(of('pipe'), sx, sz, 0.044, 0.051, 0.4, 10);
  soft(of('rib'), 0.51, 0.412, -0.165, [0.2, 0.028, 0.14], 0.02);
  soft(of('hide'), 0.51, 0.443, -0.165, [0.189, 0.03, 0.127], 0.028, 3);
  soft(of('white'), 0.51, 0.633, -0.31, [0.179, 0.158, 0.026], 0.024);
  soft(of('hide'), 0.51, 0.653, -0.305, [0.163, 0.131, 0.034], 0.03, 3);
  for (const x of [0.386, 0.51, 0.634]) box(of('cloth'), x, 0.653, -0.342, [0.004, 0.107, 0.003]);

  // Instrument fascia and raked console above the cabinet.
  soft(of('gunmetal'), 0.04, 1.108, 0.386, [0.79, 0.30, 0.055], 0.03);
  soft(of('rib'), 0.035, 1.212, 0.238, [0.265, 0.214, 0.069], 0.022);
  framed(of, screens, 'monitor', pt(0.035, 1.212, 0.162), n, 0.47, 0.365);
  soft(of('rib'), 0.55, 1.185, 0.277, [0.204, 0.141, 0.05], 0.018);
  framed(of, screens, 'readout', pt(0.55, 1.185, 0.223), n, 0.365, 0.212);
  soft(of('rib'), -0.468, 1.096, 0.252, [0.16, 0.165, 0.059], 0.02);
  framed(of, screens, 'buttons', pt(-0.468, 1.096, 0.19), n, 0.27, 0.235);
  box(of('rib'), -0.25, top + 0.023, -0.072, [0.54, 0.023, 0.126], ['-v']);
  framed(of, screens, 'buttons', pt(-0.32, top + 0.049, -0.077), n, 0.64, 0.18, P / 2);
  framed(of, screens, 'reader', pt(0.145, top + 0.049, -0.077), n, 0.21, 0.17, P / 2);
  box(of('rust'), 0.03, 1.445, 0.332, [0.82, 0.022, 0.07]);
  box(of('rib'), 0.036, 1.481, 0.288, [0.801, 0.019, 0.075]);
  for (const x of [-0.59, -0.2, 0.2, 0.59]) box(of('pale'), x, 1.461, 0.225, [0.14, 0.005, 0.016]);
}

// The wall's fittings between the doorways: cyan linked-circle panels, the blue sensors screen in
// its housing, a pair of pipes up the wall by the aft doorway. Each is added to CLEAR_OF so no rib
// stands over it.
const FITTINGS = {
  circles: [
    { b: -26 * D, vertical: true, y: 1.55 },
    { b: 126 * D, vertical: false, y: 1.72 },
    { b: -144 * D, vertical: true, y: 1.55 },
  ],
  screen: { b: -126 * D, y: 1.48 },
  pipes: [143 * D, 146.5 * D],
};
for (const { b, vertical } of FITTINGS.circles) CLEAR_OF.push([b - (vertical ? 0.12 : 0.18), b + (vertical ? 0.12 : 0.18)]);
CLEAR_OF.push([FITTINGS.screen.b - 0.14, FITTINGS.screen.b + 0.14], [FITTINGS.pipes[0] - 0.05, FITTINGS.pipes[1] + 0.05]);
function holdFittings(of, screens) {
  for (const { b, vertical, y } of FITTINGS.circles) {
    onWall(of('rib'), b, 0.033, y, vertical ? [0.27, 0.45, 0.028] : [0.45, 0.27, 0.028]);
    framed(of, screens, vertical ? 'circlesV' : 'circlesH', at(b, R - 0.063, y), inward(b), vertical ? 0.46 : 0.8, vertical ? 0.8 : 0.46);
  }
  const { b, y } = FITTINGS.screen;
  onWall(of('rib'), b, 0.05, y, [0.36, 0.29, 0.05]);
  onWall(of('rust'), b, 0.101, y - 0.29, [0.34, 0.012, 0.004]);
  framed(of, screens, 'wall', at(b, R - 0.104, y), inward(b), 0.62, 0.46);
  for (const pb of FITTINGS.pipes) {
    rod(of('pipe'), at(pb, R - 0.09, 0), at(pb, R - 0.09, ROOF), 0.055, 8);
    for (const py of [0.4, 1.3, 2.1]) onWall(of('rib'), pb, 0.06, py, [0.08, 0.03, 0.06]);
  }
  for (const b of [101 * D, 159 * D, -120 * D, -40 * D]) {
    block(of('rib'), at(b, 2.59, 0.007), [along(b), UP, inward(b)], [0.224, 0.006, 0.133], ['-v']);
    face(of('plate'), 'service', at(b, 2.59, 0.014), inward(b), 0.42, 0.234, P / 2);
  }
}

///////////////
// The storage compartment
///////////////

// Its floor plan: the box of LAYOUT.storage with its aft-inboard corner taken by the hold's wall,
// and the doorway's reveal running out from that wall to the box, either side of the doorway.
const [SD0, SD1] = [at(STORE_GAP[0], R, 0), at(STORE_GAP[1], R, 0)];
const OUT = [Math.sin(STORE_DOOR.b), Math.cos(STORE_DOOR.b)];
const reach = (p, axis, value) => (value - p[axis]) / OUT[axis === 0 ? 0 : 1];
const STORE_PLAN = [
  [SD0[0], SD0[2]],
  [SD0[0] + OUT[0] * reach(SD0, 2, STORE.z[0]), STORE.z[0]],
  [STORE.x[0], STORE.z[0]],
  [STORE.x[0], STORE.z[1]],
  [STORE.x[1], STORE.z[1]],
  [STORE.x[1], SD1[2] + OUT[1] * reach(SD1, 0, STORE.x[1])],
  [SD1[0], SD1[2]],
];
const STORE_MID = [(STORE.x[0] + STORE.x[1]) / 2, (STORE.z[0] + STORE.z[1]) / 2];
// The ceiling's outline: the doorway's corners pushed out past the hold's wall, so its edge does not
// show inside the hold over the doorway.
const STORE_ROOF = STORE_PLAN.map((p, i) => (i === 0 || i === STORE_PLAN.length - 1 ? [at(STORE_GAP[i ? 1 : 0], R + 0.08, 0)[0], at(STORE_GAP[i ? 1 : 0], R + 0.08, 0)[2]] : p));

// The compartment: its deck, walls and ceiling; the doorway's frame on the hold's side and the
// hold's wall over it; the rack of shelves along the outboard wall with cases and drums on them; a
// stack of crates against the forward wall.
function storage(of, screens) {
  fan(of('traffic'), STORE_MID, STORE_PLAN, 0, 1);
  fan(of('headliner'), STORE_MID, STORE_ROOF, STORE.roof, -1);
  for (let i = 0; i < STORE_PLAN.length - 1; i += 1) {
    wallBetween(of('bulkhead'), STORE_PLAN[i], STORE_PLAN[i + 1], 0.12, STORE.roof, STORE_MID);
    wallBetween(of('rib'), STORE_PLAN[i], STORE_PLAN[i + 1], 0, 0.12, STORE_MID);
  }
  // The hold's wall over the doorway, on both its faces.
  const [g0, g1] = STORE_GAP;
  sweep(of('wall'), g0, g1, [[[R, STORE_DOOR.high], [R, ROOF], [-1, 0]]]);
  sweep(of('wall'), g0, g1, [[[R, STORE.roof], [R, STORE_DOOR.high], [1, 0]]]);
  sweep(of('rib'), g0, g1, [[[R, STORE_DOOR.high], [R - 0.06, STORE_DOOR.high], [0, -1]]]);
  // The frame round the doorway on the hold's side, plain dark metal.
  const b = STORE_DOOR.b;
  for (const s of [-1, 1]) {
    const jb = b + (s * (STORE_DOOR.half + 0.05)) / R;
    onWall(of('rib'), jb, 0.03, STORE_DOOR.high / 2, [0.06, STORE_DOOR.high / 2, 0.04]);
    onWall(of('edge'), jb, 0.071, STORE_DOOR.high / 2, [0.009, STORE_DOOR.high / 2, 0.008]);
    onWall(of('rib'), b + (s * (STORE_DOOR.half + 0.002)) / R, 0.03, STORE_DOOR.high / 2, [0.004, STORE_DOOR.high / 2, 0.042]);
  }
  onWall(of('rib'), b, 0.03, STORE_DOOR.high + 0.06, [STORE_DOOR.half + 0.11, 0.06, 0.04]);
  // The rack: four posts, five shelves, and what stands on them.
  const [x0, x1] = SHELF.x;
  const [z0, z1] = SHELF.z;
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const z of [z0 + 0.02, z1 - 0.02]) cube(of('gunmetal'), 0.04, SHELF.high, 0.04, x, SHELF.high / 2, z, ['-v', '+v']);
  const levels = [0.1, 0.55, 1.0, 1.45, 1.92];
  for (const y of levels) {
    cube(of('gunmetal'), x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);
    cube(of('edge'), 0.008, 0.012, z1 - z0 - 0.05, x1, y, (z0 + z1) / 2);
  }
  levels.slice(0, -1).forEach((y, level) => {
    let z = z0 + 0.06;
    for (let i = 0; z < z1 - 0.15; i += 1) {
      const k = level * 7 + i;
      const d = 0.16 + 0.16 * hash(k + 3);
      const h = 0.12 + 0.18 * hash(k + 9);
      const w = 0.3;
      const front = (x0 + x1) / 2 + 0.02 + w / 2;
      if (z + d > z1 - 0.05) break;
      if (hash(k + 17) > 0.72) {
        const r = Math.min(d, w) / 2 - 0.01;
        drum(of('drum'), (x0 + x1) / 2, z + d / 2, r, y + 0.015, y + 0.015 + h + 0.06, 40);
        drum(of('edge'), (x0 + x1) / 2, z + d / 2, r + 0.006, y + h + 0.049, y + h + 0.064, 40, false);
      } else {
        const kind = ['crate', 'green', 'crate', 'white'][Math.floor(hash(k + 29) * 4)];
        moulded(of(kind), [front - w / 2, y + 0.015 + h / 2, z + d / 2], [X, UP, Z], [w / 2, h / 2, d / 2], 0.02, 1);
        cube(of('rib'), 0.012, 0.018, d * 0.9, front + 0.003, y + 0.015 + h * 0.7, z + d / 2);
        cube(of('rust'), 0.009, 0.025, d * 0.16, front + 0.009, y + 0.015 + h * 0.7, z + d / 2);
      }
      z += d + 0.04;
    }
  });
  // The crates against the forward wall: two side by side, a smaller one on top, strapped.
  const crate = (w, h, d, x, y, z) => {
    moulded(of('crate'), [x, y + h / 2, z], [X, UP, Z], [w / 2, h / 2, d / 2], 0.018, 1);
    for (const du of [-w / 3, w / 3]) cube(of('rib'), 0.04, h + 0.01, d + 0.01, x + du, y + h / 2, z, ['-v']);
    cube(of('rust'), w * 0.4, 0.05, 0.004, x, y + h * 0.75, z - d / 2 - 0.003);
  };
  const zc = STORE.z[1] - 0.13;
  crate(0.4, 0.46, 0.24, -3.19, 0, zc);
  crate(0.3, 0.4, 0.24, -2.84, 0, zc);
  crate(0.32, 0.3, 0.22, -3.2, 0.46, zc);
  face(of('plate'), 'service', [-3.18, 0.613, zc - 0.115], [0, 0, -1], 0.185, 0.082);
}

///////////////
// The arms
///////////////

// The stretches of an arm's wall from the hold out to its end, broken by its openings, as [x0, x1]
// with x0 < x1; `side` 1 port, -1 starboard.
function stretches(list, side) {
  const runs = [];
  const sorted = list.map(([a, b]) => [Math.min(side * a, side * b), Math.max(side * a, side * b)]).sort((p, q) => p[0] - q[0]);
  let from = ARM_FROM;
  for (const [a, b] of sorted) {
    if (a > from) runs.push([from, a]);
    from = Math.max(from, b);
  }
  if (ARMS.to > from) runs.push([from, ARMS.to]);
  return runs.map(([a, b]) => [Math.min(side * a, side * b), Math.max(side * a, side * b)]);
}

function serviceMouth(of, screens, door) {
  const [x, , z] = door.at;
  const [w, h] = door.span;
  const [a, b] = [x - w / 2, x + w / 2];
  const depth = 0.22;
  atY(of('traffic'), 0.002, a, b, z - depth, z, 1);
  atY(of('headliner'), h, a, b, z - depth, z, -1);
  for (const [side, edge] of [[1, a], [-1, b]]) {
    atX(of('rib'), edge, z - depth, z, 0, h, side);
    cube(of('rib'), 0.085, h, 0.04, edge - side * 0.043, h / 2, z + 0.007);
    cube(of('edge'), 0.014, h - 0.14, 0.012, edge - side * 0.013, h / 2, z + 0.033);
  }
  cube(of('rust'), w + 0.17, 0.12, 0.055, x, h + 0.06, z + 0.009);
  cube(of('rib'), 0.53, 0.048, 0.018, x, h + 0.065, z + 0.04);
  cube(of('pale'), 0.45, 0.012, 0.01, x, h + 0.063, z + 0.052);
  if (serviceIsOpen(door)) return;
  // The recess remains sealed until the adjoining piece supplies the service passage.
  cube(of('door'), w, h, 0.035, x, h / 2, z - depth);
  cube(of('rib'), w - 0.1, 0.037, 0.014, x, 0.63, z - depth + 0.025);
  cube(of('rib'), w - 0.1, 0.037, 0.014, x, 1.56, z - depth + 0.025);
  framed(of, screens, 'equipment', [x, 1.12, z - depth + 0.02], Z, 0.7, 0.3);
}

// One arm: its deck, its walls round their openings with their bands and ribs, its end wall with
// the gun's closed access hatch, its ceiling with beams and bar lamps, a pipe run along the aft
// wall, cyan circle panels and the wall console by the hold's doorway.
function arm(of, screens, side) {
  const x1 = side * ARMS.to;
  const service = SERVICE[side];
  const [sx] = service.at;
  const [sw, sh] = service.span;
  const rear = [[sx - sw / 2, sx + sw / 2, sh]];
  const [lo, hi] = [Math.min(side * (R - 0.3), x1), Math.max(side * (R - 0.3), x1)];
  atY(of('traffic'), 0.002, lo, hi, AFT, FORE, 1);
  atY(of('grate'), 0.004, lo, hi, ARMS.z - 0.23, ARMS.z + 0.23, 1);
  const [wlo, whi] = [Math.min(side * ARM_FROM, x1), Math.max(side * ARM_FROM, x1)];
  atY(of('headliner'), ARMS.roof, wlo, whi, AFT, FORE, -1);
  for (const [z, facing, list] of [[FORE, -1, OPENINGS[side]], [AFT, 1, rear]]) {
    for (const [a, b] of stretches(list, side)) {
      atZ(of('bulkhead'), z, a, b, 0.15, ARMS.roof, facing);
      // The kick plate, the rust band, the bright line and the high band, each standing `proud` of
      // the wall with its edges eased; and a pressed panel in each bay between the ribs.
      const back = facing > 0 ? '-w' : '+w';
      const band = (name, y0, y1, proud, from = a, to = b, skip = [back, '-u', '+u']) => cube(of(name), to - from, y1 - y0, proud * 2, (from + to) / 2, (y0 + y1) / 2, z, skip);
      band('rib', 0, 0.15, 0.03, a, b, [back, '-u', '+u', '-v']);
      band('rust', 0.36, 0.58, 0.01);
      band('edge', 0.95, 0.972, 0.013);
      band('rib', 2.1, 2.16, 0.02);
      const posts = [a - 0.03, ...RIBS.map((x) => side * x).filter((x) => x > a && x < b).sort((p, q) => p - q), b + 0.03];
      for (let i = 1; i < posts.length; i += 1) {
        const [from, to] = [posts[i - 1] + 0.085, posts[i] - 0.085];
        if (to - from > 0.12) band('bulkhead', 1.02, 2.06, 0.015, from, to, [back]);
      }
    }
    for (const [a, b, top] of list) if (top < ARMS.roof) atZ(of('bulkhead'), z, Math.min(a, b), Math.max(a, b), top, ARMS.roof, facing);
  }
  serviceMouth(of, screens, service);
  // The ribs up the walls clear of the openings, the beams across the ceiling, the bar lamps.
  const panelX = side * 7.6;
  const panels = { fore: side > 0 ? [[4.05, 5.05]] : [], aft: [[panelX - 0.66, panelX + 0.66]] };
  for (const rx of RIBS) {
    const x = side * rx;
    cube(of('rib'), 0.12, 0.08, FORE - AFT, x, ARMS.roof - 0.04, ARMS.z, ['+v']);
    for (const [z, facing, list] of [[FORE, -1, [...OPENINGS[side], ...panels.fore]], [AFT, 1, [...rear, ...panels.aft]]]) {
      if (list.some(([a, b]) => x > Math.min(a, b) - 0.12 && x < Math.max(a, b) + 0.12)) continue;
      cube(of('rib'), 0.1, ARMS.roof - 0.08, 0.05, x, (ARMS.roof - 0.08) / 2, z + facing * 0.025, [facing > 0 ? '-w' : '+w']);
    }
  }
  for (let i = 0; i < RIBS.length - 1; i += 1) barLamp({ rib: of('rib'), strip: of('strip') }, [side * ((RIBS[i] + RIBS[i + 1]) / 2), ARMS.roof - 0.085, ARMS.z], X, 0.7);
  // The end wall and the gun's access hatch: a plain dark frame and leaf with its seams and wheel,
  // and a striped sill.
  atX(of('wall'), x1, AFT, FORE, 0.15, ARMS.roof, -side);
  atX(of('rib'), x1 - side * 0.03, AFT, FORE, 0, 0.15, -side);
  block(of('rib'), [x1 - side * 0.03, 1.05, ARMS.z], [X, UP, Z], [0.03, 0.9, 0.52]);
  block(of('green'), [x1 - side * 0.065, 1.05, ARMS.z], [X, UP, Z], [0.01, 0.82, 0.44]);
  for (const y of [0.55, 1.05, 1.55]) block(of('edge'), [x1 - side * 0.078, y, ARMS.z], [X, UP, Z], [0.004, 0.012, 0.4]);
  rod(of('chrome'), [x1 - side * 0.09, 1.05, ARMS.z - 0.16], [x1 - side * 0.09, 1.05, ARMS.z + 0.16], 0.018, 6);
  rod(of('chrome'), [x1 - side * 0.09, 0.89, ARMS.z], [x1 - side * 0.09, 1.21, ARMS.z], 0.018, 6);
  // The pipes along the top of the aft wall, on brackets.
  const [p0, p1] = [side * (R + 0.3), side * (ARMS.to - 0.1)];
  rod(of('pipe'), [p0, 2.3, AFT + 0.1], [p1, 2.3, AFT + 0.1], 0.04, 8);
  rod(of('pipe'), [p0, 2.2, AFT + 0.14], [p1, 2.2, AFT + 0.14], 0.025, 8);
  for (let x = R + 0.6; x < ARMS.to - 0.1; x += 1.2) {
    if (Math.abs(side * x - sx) > sw / 2 + 0.14) cube(of('rib'), 0.05, 0.18, 0.16, side * x, 2.26, AFT + 0.08);
  }
  // A three-circle panel on the aft wall; a two-circle one on the port arm's forward wall.
  framed(of, screens, 'circlesWide', [panelX, 1.58, AFT + 0.028], Z, 1.14, 0.46);
  cube(of('rib'), 1.32, 0.56, 0.04, panelX, 1.58, AFT + 0.006);
  if (side > 0) {
    framed(of, screens, 'circlesH', [4.55, 1.58, FORE - 0.025], [0, 0, -1], 0.8, 0.46);
    cube(of('rib'), 0.98, 0.56, 0.02, 4.55, 1.58, FORE - 0.01);
  }
  // The wall console by the hold's doorway (29).
  const cx = side * (R + 0.75);
  cube(of('rib'), 0.26, 0.36, 0.1, cx, 1.32, AFT + 0.05);
  cube(of('rust'), 0.26, 0.02, 0.104, cx, 1.13, AFT + 0.05);
  framed(of, screens, 'arm', [cx, 1.33, AFT + 0.102], [0, 0, 1], 0.2, 0.26);
  const hx = side * 8.86;
  face(of('plate'), 'service', [hx, 0.01, ARMS.z + 0.38], Z, 0.48, 0.215, P / 2);
}

///////////////
// The ramp passage
///////////////

// A point on the tread: x, height over it, z.
const onTread = (x, h, z) => [x, rampY(z) + h, z];
const SLOPE = [0, -Math.sin(DOWN), Math.cos(DOWN)];  // down the ramp
const NORMAL = [0, Math.cos(DOWN), Math.sin(DOWN)];  // up off the tread
const floorAt = (z) => (z <= HINGE_Z ? 0 : rampY(z));
const TREAD_FROM = HINGE_Z + 0.05;                  // the tread shows from where it is under 5 cm proud of the landing

// The passage: the landing at its head and the step onto the tread, striped; the tread with its
// striped edges and cross ribs; the walls, ribbed, banded and lit along their foot; the roof with its
// two strip lamps; the doorway's frame and the wall over it; a grab rail and a conduit box.
function passage(of) {
  const [xa, xb] = [PX - PH, PX + PH];
  atY(of('traffic'), 0, xa, xb, MOUTH, TREAD_FROM, 1);
  atY(of('stripes'), 0.002, xa, xb, TREAD_FROM - 0.09, TREAD_FROM, 1);
  atZ(of('stripes'), TREAD_FROM, xa, xb, 0, rampY(TREAD_FROM), -1);
  const span = (z0, z1, x0, x1, h, into) => quad(into, [onTread(x0, h, z0), onTread(x1, h, z0), onTread(x1, h, z1), onTread(x0, h, z1)], NORMAL);
  span(TREAD_FROM, DOOR_Z, xa + STRIPE, xb - STRIPE, 0, of('grate'));
  for (const s of [-1, 1]) span(TREAD_FROM, DOOR_Z, s < 0 ? xa : xb - STRIPE, s < 0 ? xa + STRIPE : xb, 0, of('stripes'));
  span(DOOR_Z - 0.16, DOOR_Z, xa + STRIPE, xb - STRIPE, 0.002, of('stripes'));
  for (let s = 0.3; HINGE_Z + s * Math.cos(DOWN) < DOOR_Z - 0.2; s += 0.25) {
    block(of('edge'), onTread(PX, 0.008, HINGE_Z + s * Math.cos(DOWN)), [X, NORMAL, SLOPE], [PH - STRIPE - 0.045, 0.005, 0.018], ['-v']);
  }
  // The walls: down to the tread, up to the roof, the door's wall over its head.
  for (const s of [-1, 1]) {
    const x = PX + s * PH;
    const inside = [-s, 0, 0];
    quad(of('bulkhead'), [[x, 0, MOUTH], [x, 0, HINGE_Z], [x, RAMP.roof, HINGE_Z], [x, RAMP.roof, MOUTH]], inside);
    quad(of('bulkhead'), [[x, rampY(HINGE_Z) - 0.03, HINGE_Z], [x, rampY(DOOR_Z) - 0.03, DOOR_Z], [x, RAMP.roof, DOOR_Z], [x, RAMP.roof, HINGE_Z]], inside);
    // Ribs up the walls, a band at waist height and a lit strip along the foot, following the tread.
    for (let z = HINGE_Z + 0.2; z < DOOR_Z - 0.2; z += 0.45) cube(of('rib'), 0.04, RAMP.roof - floorAt(z) - 0.1, 0.06, x - s * 0.02, (RAMP.roof + floorAt(z) + 0.1) / 2, z, [s > 0 ? '+u' : '-u']);
    // A pressed panel over the waist band in each bay between them.
    for (let z = HINGE_Z + 0.2; z + 0.45 < DOOR_Z - 0.2; z += 0.45) {
      const [low, high] = [floorAt(z) + 1.07, RAMP.roof - 0.12];
      cube(of('bulkhead'), 0.028, high - low, 0.33, x, (low + high) / 2, z + 0.225, [s > 0 ? '+u' : '-u']);
    }
    block(of('rib'), onTread(x - s * 0.012, 1.0, (HINGE_Z + DOOR_Z) / 2), [X, NORMAL, SLOPE], [0.012, 0.025, (DOOR_Z - HINGE_Z) / Math.cos(DOWN) / 2]);
    for (const z of [HINGE_Z + 0.23, DOOR_Z - 0.37]) {
      block(of('rib'), onTread(x - s * 0.021, 0.22, z), [X, NORMAL, SLOPE], [0.022, 0.057, 0.133]);
      block(of('pale'), onTread(x - s * 0.044, 0.22, z), [X, NORMAL, SLOPE], [0.003, 0.02, 0.099]);
    }
    block(of('rib'), onTread(x - s * 0.02, 0.06, (HINGE_Z + DOOR_Z) / 2), [X, NORMAL, SLOPE], [0.02, 0.06, (DOOR_Z - HINGE_Z) / Math.cos(DOWN) / 2]);
    cube(of('rib'), 0.04, 0.12, HINGE_Z - MOUTH, x - s * 0.02, 0.06, (MOUTH + HINGE_Z) / 2);
    // The doorway's jambs.
    cube(of('rib'), 0.04, DOOR_TOP - rampY(DOOR_Z) + 0.1, 0.08, x - s * 0.02, (DOOR_TOP + rampY(DOOR_Z)) / 2, DOOR_Z - 0.14);
  }
  quad(of('wall'), [[xa, DOOR_TOP, DOOR_Z - 0.1], [xb, DOOR_TOP, DOOR_Z - 0.1], [xb, RAMP.roof, DOOR_Z - 0.1], [xa, RAMP.roof, DOOR_Z - 0.1]], [0, 0, -1]);
  cube(of('rib'), 2 * PH, 0.08, 0.1, PX, DOOR_TOP + 0.04, DOOR_Z - 0.14);
  cube(of('stripes'), 2 * PH - 0.1, 0.05, 0.004, PX, DOOR_TOP + 0.13, DOOR_Z - 0.102);
  // The roof and its two strip lamps.
  atY(of('headliner'), RAMP.roof, xa, xb, MOUTH, DOOR_Z - 0.1, -1);
  for (const s of [-1, 1]) {
    cube(of('rib'), 0.12, 0.05, DOOR_Z - HINGE_Z - 0.1, PX + s * 0.42, RAMP.roof - 0.025, (HINGE_Z + DOOR_Z) / 2 - 0.05, ['+v']);
    atY(of('pale'), RAMP.roof - 0.052, PX + s * 0.42 - 0.031, PX + s * 0.42 + 0.031, HINGE_Z + 0.02, DOOR_Z - 0.17, -1);
  }
  for (let z = MOUTH + 0.15; z < DOOR_Z - 0.2; z += 0.45) cube(of('rib'), 2 * PH, 0.06, 0.07, PX, RAMP.roof - 0.03, z, ['+v']);
  // The grab rail along the outboard wall, on three brackets; a conduit box with its lamp.
  const xr = PX - PH + 0.07;
  rod(of('chrome'), onTread(xr, 0.95, HINGE_Z + 0.25), onTread(xr, 0.95, DOOR_Z - 0.35), 0.018, 8);
  for (const z of [HINGE_Z + 0.3, (HINGE_Z + DOOR_Z) / 2, DOOR_Z - 0.4]) rod(of('rib'), onTread(PX - PH, 0.95, z), onTread(xr, 0.95, z), 0.012, 4);
  cube(of('rib'), 0.04, 0.24, 0.3, PX - PH + 0.02, 1.55, 0.95, ['-u']);
  cube(of('amber'), 0.004, 0.03, 0.08, PX - PH + 0.042, 1.62, 0.95);
  // The mouth's inboard jamb and its lintel, on the arm's side.
  cube(of('rib'), 0.106, RAMP.roof, 0.12, xb + 0.047, RAMP.roof / 2, MOUTH);
  cube(of('rib'), 2 * PH + 0.1, 0.1, 0.12, PX + 0.05, RAMP.roof + 0.05, MOUTH);
  cube(of('rust'), 2 * PH, 0.012, 0.124, PX, RAMP.roof - 0.006 + 0.002, MOUTH);
}

// The door across the slot: two leaves meeting in the middle, each sliding into the wall beside
// it as the ramp comes down. Built at the door's line, moved by idle.
function leaves(zone) {
  const s = surfaces();
  const tall = DOOR_TOP - rampY(DOOR_Z) + 0.04;
  const wide = PH + 0.02;
  const made = [-1, 1].map((side) => {
    const group = new THREE.Group();
    group.name = `ebonhawk-ramp-door-${side < 0 ? 'stbd' : 'port'}`;
    group.position.set(PX + side * wide / 2, rampY(DOOR_Z) - 0.02, LEAF.z);
    zone.add(group);
    const plate = bin();
    cube(plate, wide, tall, LEAF.deep, 0, tall / 2, 0);
    const trim = bin();
    cube(trim, wide - 0.12, 0.05, LEAF.deep + 0.013, 0, tall * 0.62, 0);
    cube(trim, 0.04, tall - 0.2, LEAF.deep + 0.008, -side * (wide / 2 - 0.03), tall / 2, 0);
    for (const y of [0.3, tall - 0.3]) cube(trim, wide - 0.2, 0.02, LEAF.deep + 0.006, 0, y, 0);
    const inset = bin();
    for (const y of [tall * 0.24, tall * 0.77]) {
      cube(inset, wide - 0.19, 0.32, LEAF.deep + 0.005, 0, y, 0);
      for (let k = 0; k < 5; k += 1) cube(trim, (wide - 0.26) / 5, 0.19, LEAF.deep + 0.012, (k - 2) * 0.09, y, 0);
    }
    mesh(group, plate, s.door, `${group.name}-plate`);
    mesh(group, inset, s.panel, `${group.name}-inset`);
    mesh(group, trim, s.rust, `${group.name}-trim`);
    return { group, side, shut: group.position.x };
  });
  // Built open, as with the ramp down; idle sets them by the ramp from the first frame.
  for (const leaf of made) leaf.group.position.x = leaf.shut + leaf.side * (wide + 0.04);
  return { leaves: made, travel: wide + 0.04 };
}

// The ramp panel on the inboard wall at the head: a housing, its face (in the screens), a status lamp
// and the button.
function rampPanel(zone, of, screens) {
  const [x, y, z] = PANEL;
  const part = new THREE.Group();
  part.name = 'ebonhawk-ramp-panel';
  zone.add(part);
  block(of('rib'), [x - 0.011, y, z], [Z, UP, [-1, 0, 0]], [0.19, 0.24, 0.011]);
  block(of('rust'), [x - 0.012, y + 0.235, z], [Z, UP, [-1, 0, 0]], [0.19, 0.01, 0.012]);
  framed(of, screens, 'ramp', [x - 0.023, y, z], [-1, 0, 0], 0.3, 0.4);
  const lamp = new THREE.Mesh(roundedBox(0.006, 0.04, 0.09, 0.003), basic(LAMPS.amber));
  lamp.position.set(x - 0.027, y + 0.11, z);
  part.add(lamp);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 32), std(INSIDE.rust, { rough: 0.5, metal: 0.2, flat: false }));
  button.rotation.z = P / 2;
  button.position.set(x - 0.029, y - 0.115, z - 0.04);
  part.add(button);
  hitBox(part, 'ebonhawk-ramp-panel-reach', 0.2, 0.6, 0.5, x - 0.1, y, z);
  return { part, lamp, button, x: button.position.x };
}

///////////////
// The holo
///////////////

// The galaxy: two spiral arms of stars round a bright core, a ring on each world of the voyage.
// The names are drawn apart (names) so they stay upright as the spiral turns.
function spiral(pen, w, h) {
  const [cx, cy] = [w / 2, h / 2];
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const core = pen.createRadialGradient(cx, cy, 0, cx, cy, w * 0.2);
  core.addColorStop(0, 'rgba(255, 244, 220, 1)');
  core.addColorStop(0.3, 'rgba(140, 220, 255, 0.55)');
  core.addColorStop(1, 'rgba(98, 210, 255, 0)');
  pen.fillStyle = core;
  pen.fillRect(0, 0, w, h);
  for (let arm = 0; arm < 2; arm += 1) {
    for (let i = 0; i < 620; i += 1) {
      const turn = i * 0.0085;
      const spread = (hash(i + arm * 1000) - 0.5) * (0.06 + turn * 0.06);
      const a = turn * 1.9 + arm * P + spread * 4;
      const d = w * (0.04 + turn * 0.085 + spread * 0.35);
      const size = 1.5 + hash(i * 3 + arm) * 3;
      pen.fillStyle = hash(i * 7 + arm) > 0.82 ? 'rgba(255, 230, 190, 0.95)' : 'rgba(120, 214, 255, 0.8)';
      pen.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size, size);
    }
  }
  const fade = pen.createRadialGradient(cx, cy, w * 0.38, cx, cy, w * 0.5);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  for (const [, x, y, kind] of WORLDS) worldMark(pen, w * x, h * y, w * 0.02, kind, 4);
}

// The worlds' names, one row each in one texture.
const LABEL_ROW = 64;
const LABEL = [0.52, 0.065];                        // a name's plate in the map, metres
function names(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  WORLDS.forEach(([name, , , kind], i) => {
    text(pen, name, w / 2, (i + 0.55) * LABEL_ROW, { font: fitFont(pen, name, w * 0.92, 44, FACE, 700, 3), color: WORLD_INK[kind][1], align: 'center', base: 'middle', track: '3px' });
  });
}

// A label for a body of the system: its session's name, and its state's word in its colour.
// The line shown when there is no space yet.
function emptyLabel(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(6, 18, 26, 0.6)';
  pen.fillRect(0, 0, w, h);
  EMPTY.forEach((line, i) => text(pen, line, w / 2, h * (0.3 + i * 0.4), { font: fitFont(pen, line, w * 0.88, Math.round(h * 0.34), FACE, 700, 1), color: '#BFEFFF', align: 'center', base: 'middle', track: '1px' }));
}

// A body of the system as a hologram draws it, the cyan wire globe of the K2 table (28): lines of
// latitude and longitude over a faint fill.
function globe(pen, w, h) {
  pen.fillStyle = 'rgba(121, 219, 230, 0.14)';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(151, 237, 244, 0.65)';
  for (let k = 1; k < 12; k += 1) pen.fillRect(0, (k * h) / 12, w, 1);
  for (let k = 0; k < 16; k += 1) pen.fillRect((k * w) / 16, 0, 1, h);
  pen.fillStyle = 'rgba(114, 210, 230, 0.38)';
  for (let k = 0; k < 1200; k += 1) pen.fillRect(w * hash(k + 765), h * hash(k + 2145), 1, 1);
}

// The vertical fade of the cone of light: bright at the lens, gone at the top.
function coneFade(pen, w, h) {
  const fade = pen.createLinearGradient(0, h, 0, 0);
  fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fade.addColorStop(0.6, 'rgba(255, 255, 255, 0.35)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
}

// A material that adds its light to what is behind it, seen from both sides.
const additive = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });

function scanEnvelope() {
  return new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 surface;
      varying vec3 normalAt;
      varying vec3 towardsEye;
      void main() {
        vec4 viewAt = modelViewMatrix * vec4(position, 1.0);
        surface = uv;
        normalAt = normalize(normalMatrix * normal);
        towardsEye = -viewAt.xyz;
        gl_Position = projectionMatrix * viewAt;
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 surface;
      varying vec3 normalAt;
      varying vec3 towardsEye;
      void main() {
        float edge = 1.0 - clamp(dot(normalize(normalAt), normalize(towardsEye)), 0.0, 1.0);
        vec2 grid = surface * vec2(34.0, 24.0);
        vec2 cell = abs(fract(grid + 0.5) - 0.5);
        vec2 width = max(fwidth(grid), vec2(0.022));
        vec2 ink = 1.0 - smoothstep(vec2(0.014), width + 0.035, cell);
        float dots = ink.x * ink.y;
        float scan = pow(0.5 + 0.5 * sin(surface.y * 201.0 - time * 2.6), 4.0);
        float alpha = 0.06 + 0.16 * max(ink.x, ink.y) + 0.20 * dots + 0.055 * scan + 0.57 * pow(edge, 3.7);
        gl_FragColor = vec4(0.08, 0.76, 0.91, alpha);
      }
    `,
  });
}

// The projection over the table: the lens and its glow, the cone, and the holo that faces whoever
// stands by it: the galaxy map, its worlds' names in one mesh, or the system with a body for each
// session.
function holo(zone) {
  const [x, z] = TABLE.at;
  const part = new THREE.Group();
  part.name = 'ebonhawk-holo';
  zone.add(part);
  hitBox(part, 'ebonhawk-holo-reach', TABLE.r * 2, 1.9, TABLE.r * 2, x, 0.95, z);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 4, 0, TAU, 0, P / 2), basic(LAMPS.holo, { fog: false }));
  lens.position.set(x, TOP.hubTop, z);
  lens.scale.y = 0.4;
  part.add(lens);
  const coneMat = additive(canvasTex(8, 128, coneFade), '#3DD3E8', 0.16);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.085, 0.61, 24, 1, true), coneMat);
  cone.position.set(x, TOP.hubTop + 0.305, z);
  part.add(cone);
  const beamMat = additive(canvasTex(8, 128, coneFade), '#61DBFF', 0);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.102, 0.76, 12, 1, true), beamMat);
  beam.position.set(x, TOP.hubTop + 0.38, z);
  part.add(beam);
  const halo = glow(part, LAMPS.holo, 0.48, x, TOP.hubTop + 0.05, z, 0.2);
  const faceGroup = new THREE.Group();
  faceGroup.position.set(x, HOLO_Y, z);
  part.add(faceGroup);
  const map = new THREE.Group();
  faceGroup.add(map);
  const spiralMat = additive(canvasTex(512, 512, spiral), '#FFFFFF', 0.95);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE), spiralMat);
  map.add(disc);
  // The names: a quad each in one mesh, moved round with the spiral (idle), kept upright.
  const nameMat = additive(canvasTex(512, LABEL_ROW * WORLDS.length, names), '#FFFFFF', 0.95);
  const geometry = new THREE.BufferGeometry();
  const uv = [];
  WORLDS.forEach((_, i) => {
    const [v0, v1] = [1 - (i + 1) / WORLDS.length, 1 - i / WORLDS.length];
    uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(WORLDS.length * 18), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const labels = new THREE.Mesh(geometry, nameMat);
  labels.frustumCulled = false;
  map.add(labels);
  const spots = WORLDS.map(([, wx, wy]) => [(wx - 0.5) * MAP_SIZE, (0.5 - wy) * MAP_SIZE]);
  // The jump's streaks through the cone.
  const points = [];
  for (let i = 0; i < 40; i += 1) {
    const a = hash(i + 501) * TAU;
    const r = 0.1 + 0.5 * hash(i + 601);
    const y0 = -0.6 + hash(i + 701);
    points.push(Math.cos(a) * r, y0, Math.sin(a) * r, Math.cos(a) * r, y0 + 0.15 + 0.4 * hash(i + 801), Math.sin(a) * r);
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const streaks = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#CFEFFF', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streaks.position.set(x, HOLO_Y - 0.05, z);
  streaks.visible = false;
  part.add(streaks);
  const system = new THREE.Group();
  system.visible = false;
  faceGroup.add(system);
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 28, 16), scanEnvelope());
  envelope.name = 'ebonhawk-holo-globe';
  system.add(envelope);
  return { part, lens, cone, coneMat, beamMat, halo, face: faceGroup, map, disc, spiralMat, nameMat, labels, spots, streaks, system, envelope, bodies: [] };
}

// The space's system: the planet (the first session) in the middle and a moon on a ring round it
// for each other session, each lit in its state's colour, with its name and state's word over it.
// With no space, a line saying how to make one.
const ORBIT_TILT = 0.5;                             // how far the orbits' plane is tipped up toward the owner
const MOONS = 10;                                   // the most moons drawn
function drawSystem(own, drive) {
  const { system } = own.holo;
  for (const child of [...system.children]) {
    if (child.name === 'ebonhawk-holo-globe') continue;
    system.remove(child);
    child.traverse((piece) => {
      piece.geometry?.dispose();
      if (piece.material?.map !== own.holo.globe) piece.material?.map?.dispose();
      piece.material?.dispose();
    });
  }
  own.holo.bodies = [];
  const sessions = drive.sessions ?? [];
  if (drive.empty || !sessions.length) {
    const map = canvasTex(256, 72, emptyLabel);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    sprite.scale.set(0.49, (0.49 * 72) / 256, 1);
    sprite.position.set(0, -0.395, 0.265);
    system.add(sprite);
    return;
  }
  const plane = new THREE.Group();
  plane.rotation.x = ORBIT_TILT;
  system.add(plane);
  const body = (entry, r, tint) => {
    const color = new THREE.Color(tint ?? STATE[entry.status] ?? STATE.unknown);
    own.holo.globe ??= canvasTex(256, 128, globe);
    const material = new THREE.MeshBasicMaterial({ map: own.holo.globe, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const made = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), material);
    plane.add(made);
    return { made, material, color, waits: entry.status === 'blocked' };
  };
  own.holo.bodies.push({ ...body(sessions[0], 0.103, '#70E6FC'), ring: 0, speed: 0, phase: 0 });
  const moons = sessions.slice(1, MOONS + 1);
  moons.forEach((entry, i) => {
    const r = moons.length > 1 ? 0.18 + (0.22 * i) / (moons.length - 1) : 0.29;
    const points = Array.from({ length: 32 }, (_, k) => new THREE.Vector3(Math.cos((k / 32) * TAU) * r, 0, Math.sin((k / 32) * TAU) * r));
    plane.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#46CDE2', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    own.holo.bodies.push({ ...body(entry, 0.03), ring: r, speed: 0.35 / (1 + i * 0.4), phase: (i / moons.length) * TAU + 0.6 });
  });
}

///////////////
// Building
///////////////

// The storage compartment's rack is furniture the feet keep off, kept the eye's clearance from. The
// forward corridor's doorway stands square to the ship off the hold's middle line, so its flat
// collar reaches into the round room on its starboard side: the feet keep the eye's clearance from
// it there: from past its pilaster to where the bore opens wide enough for the eye, and from 16 cm
// short of the ring's face (kit.js RING_DEEP 0.22 in from the doorway's line) to the wall.
const COLLAR_FACE = doorway('d-corridor').at[2] - 0.22;
const COLLAR_KEEP = [-0.95, doorway('d-corridor').at[0] - 0.8, COLLAR_FACE - 0.16];
const EXTRA = {
  hold: [
    { at: [(COLLAR_KEEP[0] + COLLAR_KEEP[1]) / 2, COLLAR_KEEP[2] + 0.4], half: [(COLLAR_KEEP[1] - COLLAR_KEEP[0]) / 2, 0.4] },
    { at: WORK.at, half: [0.98, 0.39], turn: WORK.turn },
  ],
  storage: [{ at: [(STORE.x[0] + SHELF.x[1] + 0.15) / 2, (STORE.z[0] + STORE.z[1]) / 2], half: [(SHELF.x[1] + 0.15 - STORE.x[0]) / 2, (STORE.z[1] - STORE.z[0]) / 2] }],
};
const serviceDoors = Object.values(SERVICE).filter(serviceIsOpen);
export const AREAS = PLAN_AREAS.hold.map((area) => {
  if (area.id === 'arms' && serviceDoors.length) {
    const leads = serviceDoors.map(({ at: [x, , z], span: [w] }) => (
      { kind: 'rect', at: [x, z + 0.22], half: [w / 2 - 0.18, 0.43], y: 0 }
    ));
    return { ...area, shapes: [...area.shapes, ...leads] };
  }
  return EXTRA[area.id] ? { ...area, blocks: [...(area.blocks ?? []), ...EXTRA[area.id]] } : area;
});
export const DOORWAYS = [...PLAN_DOORWAYS.hold, ...serviceDoors.filter(({ id }) => !aftRooms.DOORWAYS.some((d) => d.id === id))];

// The materials of this file that kit.js's surfaces() does not hold: the yellow and black stripes
// of the ramp's edges and sills, as the deck plan draws them (17).
function stripes(pen, w, h) {
  pen.fillStyle = '#1C1C1A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#947735';
  const step = w / 8;
  for (let x = -h; x < w + h; x += step) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + h + step / 2, 0);
    pen.lineTo(x + step / 2, h);
    pen.fill();
  }
}
function trafficPlate(pen, w, h) {
  pen.fillStyle = '#525857';
  pen.fillRect(0, 0, w, h);
  for (const x of [0, w / 2]) {
    pen.fillStyle = '#1F2729';
    pen.fillRect(x, 0, 2, h);
    pen.fillRect(x, 0, w / 2, 2);
    pen.fillStyle = '#626863';
    pen.fillRect(x + 2, 2, w / 2 - 2, 1);
    pen.fillRect(x + 2, 2, 1, h - 2);
    for (const [sx, sy] of [[9, 8], [w / 2 - 8, 8], [9, h - 8], [w / 2 - 8, h - 8]]) {
      pen.fillStyle = '#272F32';
      pen.fillRect(x + sx, sy, 3, 3);
      pen.fillStyle = '#7E837A';
      pen.fillRect(x + sx, sy + 3, 3, 1);
    }
  }
  for (let i = 0; i < 1360; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(18, 27, 28, 0.08)' : 'rgba(179, 180, 165, 0.13)';
    pen.fillRect(w * hash(41 * i + 3), h * hash(39 * i + 7), 1 + 31 * hash(i + 11), 1);
  }
}

// The photographed grain each of them wears over its own colour, as kit.js's materials do: brushed
// plate on the walls, steel underfoot, riveted sheet overhead, paint worn at the stripes and
// creased leather on the seats.
const WORN = { ship: 'ebonhawk', room: 'room', ahead: 0, scale: 1, grime: 0.32, chips: 0.002, relief: 0.2, spread: 0.2, dirt: '#1F2523' };
const GRAIN = {
  bulkhead: { set: 'metal', setScale: 0.9, setStrength: [0.55, 1.2, 1.4], mirror: 0.4, grime: 0.2 },
  traffic: { set: 'steel', setScale: 1.1, setStrength: [0.45, 1, 1.2], mirror: 0.35, chips: 0.01, grime: 0.24 },
  headliner: { set: 'panels', setScale: 1.8, setStrength: [0.3, 1, 0.35] },
  grate: { set: 'grit', setScale: 0.8, setStrength: [0.5, 0.8, 0.7], chips: 0.015 },
  stripes: { set: 'painted', setScale: 1.2, setStrength: [0.12, 0.9, 0.6], chips: 0.02 },
  edge: { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1], mirror: 0.5 },
  plate: { set: 'metal', setScale: 0.4, setStrength: [0.4, 0.8, 0.8], mirror: 0.3, grime: 0.05, chips: 0, fill: 3 },
  hide: { set: 'leather', setScale: 0.4, setStrength: [1.1, 7, 3], grime: 0.25, chips: 0, relief: 0.1, mirror: 0.35 },
};
let own_ = null;
function materials() {
  own_ ??= {
    stripes: painted(stripes, [128, 128], { rough: 0.7, metal: 0.1, metre: true }),
    bulkhead: painted((g, w, h) => wallPanel(g, w, h, '#68706C'), [192, 192], { rough: 0.66, metal: 0.2, bump: 0.009, metre: true }),
    traffic: painted(trafficPlate, [256, 256], { rough: 0.77, metal: 0.08, bump: 0.006, metre: true }),
    headliner: painted(trafficPlate, [256, 256], { color: '#747C7E', rough: 0.86, metal: 0.04, metre: true }),
    grate: painted(grating, [192, 192], { color: '#B1B9B4', rough: 0.85, metal: 0.13, bump: 0.01, metre: true }),
    edge: std('#677573', { rough: 0.63, metal: 0.16, flat: false }),
    plate: std('#FFFFFF', { rough: 0.6, metal: 0.05, flat: false }),
    hide: std(INSIDE.leather, { rough: 0.72, flat: false }),
  };
  own_.plate.map = atlas();
  for (const [name, grain] of Object.entries(GRAIN)) wear(own_[name], { ...WORN, ...grain });
  return own_;
}

// Triangles in a heap, and in everything under an object.
const heapTris = (into) => into.position.length / 9;
function tris(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

export function build({ zones }) {
  const zone = zones.hold;
  const s = { ...surfaces(), ...materials() };
  const area = Object.fromEntries(['ramp', 'hold', 'arms', 'storage'].map((id) => [id, heaps()]));
  const screens = Object.fromEntries(['ramp', 'hold', 'arms', 'storage'].map((id) => [id, bin()]));
  const spent = {};
  const counted = (id, fn) => {
    const before = tris(zone);
    fn();
    spent[id] = (spent[id] ?? 0) + tris(zone) - before;
  };

  // The main hold.
  const H = area.hold.of;
  const arcs = wallArcs();
  holdFloor(H);
  holdWall(H, arcs);
  for (const d of ROUND) holdDoor(H, d);
  holdCeiling(H);
  table(H, screens.hold);
  bench(H);
  workstation(H, screens.hold);
  holdFittings(H, screens.hold);
  // The storage compartment, the arms, the ramp passage.
  storage(area.storage.of, screens.storage);
  for (const side of [1, -1]) arm(area.arms.of, screens.arms, side);
  passage(area.ramp.of);
  let panel = null;
  counted('ramp', () => {
    panel = rampPanel(zone, area.ramp.of, screens.ramp);
  });
  let door = null;
  counted('ramp', () => {
    door = leaves(zone);
  });

  // Each area's heaps counted, then every heap of one material joined across the areas into one
  // mesh, the screens into one.
  const joined = {};
  for (const [id, { all }] of Object.entries(area)) {
    spent[id] = (spent[id] ?? 0) + Object.values(all).reduce((sum, into) => sum + heapTris(into), 0) + heapTris(screens[id]);
    for (const [name, into] of Object.entries(all)) {
      joined[name] ??= bin();
      for (const key of ['position', 'normal', 'uv']) joined[name][key].push(...into[key]);
    }
  }
  for (const [name, into] of Object.entries(joined)) mesh(zone, into, s[name], `ebonhawk-hold-${name}`);
  const glass = bin();
  for (const into of Object.values(screens)) for (const key of ['position', 'normal', 'uv']) glass[key].push(...into[key]);
  mesh(zone, glass, atlasMaterial(), 'ebonhawk-hold-screens');

  // The big round lamp over the table, its own so it can dip; the holo.
  const lampMat = basic('#AEBBB9');
  const lampBin = bin();
  for (let i = 0; i < 48; i += 1) {
    const [a, b] = [i * TAU / 48, (i + 1) * TAU / 48];
    const y = HOUSING.low + 0.036;
    tri(lampBin, [CX, y, CZ], at(a, LAMP.r, y), at(b, LAMP.r, y), [0, -1, 0]);
  }
  let projection = null;
  let halo = null;
  counted('hold', () => {
    mesh(zone, lampBin, lampMat, 'ebonhawk-hold-round-lamp');
    halo = glow(zone, LAMPS.disc, 1.68, CX, HOUSING.low + 0.022, CZ, 0.027);
    projection = holo(zone);
  });

  // The lights: the ramp passage's, the big lamp's over the table, the holo's at the table, and the
  // starboard arm's. A low fill from the panels.
  const lamp = (color, power, reach, decay, where) => {
    const light = new THREE.PointLight(color, power, reach, decay);
    light.position.set(...where);
    zone.add(light);
    return light;
  };
  const lamps = {
    ramp: lamp('#F5DAC0', 4, 4.2, 1.6, LAYOUT.lamps.ramp),
    hold: lamp('#C8DCF0', 3.6, 5.4, 1.55, [WORK.at[0] * 0.68, 2.07, WORK.at[1] * 0.68]),
    table: lamp(LAMPS.holo, 1.6, 3.9, 1.7, LAYOUT.lamps.table),
    arm: lamp('#DFBAA2', 3.9, 6.5, 1.4, LAYOUT.lamps.arm),
  };
  zone.add(new THREE.HemisphereLight('#D3DDDC', '#687274', 0.69));

  return {
    holo: projection, panel, door, lamps, lampMat, halo, spent,
    power: Object.fromEntries(Object.entries(lamps).map(([k, v]) => [k, v.intensity])),
    view: { at: 0, want: false, seconds: 1.6 },
    press: 0,
    last: null, drawn: null, phase: 'docked', dipAt: -10,
  };
}

///////////////
// Moving
///////////////

const WHITE = new THREE.Color('#AEBBB9');
const OFF = new THREE.Color('#2A2C30');
const AMBER = new THREE.Color(LAMPS.amber);
const AMBER_DIM = new THREE.Color('#5A3A16');
const GREEN = new THREE.Color(LAMPS.green);
const RED = new THREE.Color(LAMPS.red);
const RED_DARK = new THREE.Color('#3A0E0A');
const smooth = (p) => p * p * (3 - 2 * p);

// The holo, `v` from the galaxy (0) to the system (1): the galaxy draws in to a point, the system
// blooms out of it, swelling past its size and settling.
function poseView(own, v) {
  const { map, system } = own.holo;
  const shrink = 1 - smooth(Math.min(1, v / 0.5));
  map.visible = v > 0.015 && v < 0.48;
  map.scale.setScalar(Math.max(0.01, shrink));
  const q = Math.max(0, (v - 0.5) / 0.5);
  system.visible = q > 0.01;
  system.scale.setScalar(Math.max(0.01, smooth(q) * (1 + 0.3 * Math.sin(P * q))));
  // The projection is out at rest: no cone and no lens glow until the table is worked.
  const on = v > 0.01;
  own.holo.cone.visible = on;
  own.holo.lens.visible = on;
  own.holo.halo.visible = on;
}

// The worlds' names beside their worlds as the spiral turns by `spin`, each kept upright.
function placeNames(h, spin) {
  const [c, sn] = [Math.cos(spin), Math.sin(spin)];
  const p = h.labels.geometry.attributes.position;
  const [w, t] = [LABEL[0] / 2, LABEL[1] / 2];
  h.spots.forEach(([x, y], i) => {
    const [cx, cy] = [x * c - y * sn, x * sn + y * c + 0.055];
    const corners = [[-w, -t], [w, -t], [w, t], [-w, -t], [w, t], [-w, t]];
    corners.forEach(([dx, dy], k) => p.setXYZ(i * 6 + k, cx + dx, cy + dy, 0.002));
  });
  p.needsUpdate = true;
}

export const controls = [
  {
    id: 'hold-holo', part: 'ebonhawk-holo', kind: 'screen', act: 'sessions', label: "Holo table: the galaxy map, and this space's worlds", seconds: 1.6,
    move: (p, own, state) => {
      if (own?.view) own.view.want = !!state?.on;
    },
  },
  {
    id: 'hold-ramp', part: 'ebonhawk-ramp-panel', kind: 'switch', act: 'doors', label: 'Ramp: raise or lower it', seconds: 0.4,
    move: (p, own) => {
      if (own?.panel) own.press = Math.sin(P * p);
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.holo) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const h = own.holo;
  const jump = drive.phase === 'jump';

  // The holo: on toward the system or back to the galaxy at its own pace, redrawn when the
  // sessions change, turned to face the owner.
  const view = own.view;
  view.at = view.want ? Math.min(1, view.at + dt / view.seconds) : Math.max(0, view.at - dt / view.seconds);
  const key = sessionKey(drive);
  if (key !== own.drawn) {
    own.drawn = key;
    drawSystem(own, drive);
  }
  poseView(own, view.at);
  const feet = drive.feet;
  if (feet) h.face.rotation.y = Math.atan2(feet.x - TABLE.at[0], feet.z - TABLE.at[1]);
  const spin = t * 0.05;
  h.disc.rotation.z = spin;
  h.envelope.material.uniforms.time.value = t;
  placeNames(h, spin);
  // The system's moons orbit the core. A body whose session waits on the owner pulses red.
  for (const body of h.bodies) {
    if (body.ring) {
      const a = body.phase + t * body.speed;
      body.made.position.set(Math.cos(a) * body.ring, 0, Math.sin(a) * body.ring);
    }
    const pulse = body.waits ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
    body.material.color.copy(body.color).lerp(RED, pulse);
    body.made.scale.setScalar(1 + 0.25 * pulse);
    body.made.rotation.y = t * 0.4;
  }
  // The bloom brightens the cone as the view changes; in the jump the projection flickers and
  // breaks into streaks.
  const bloom = view.at > 0 && view.at < 1 ? Math.sin(P * view.at) : 0;
  const flicker = jump ? 0.35 + 0.65 * hash(Math.floor(t * 24)) : 1;
  h.streaks.visible = jump;
  if (jump) {
    h.streaks.position.y = HOLO_Y - 0.05 + ((t * 1.6) % 0.5);
    h.streaks.material.opacity = 0.5 + 0.5 * hash(Math.floor(t * 30) + 7);
  }
  h.face.visible = !jump || hash(Math.floor(t * 12) + 3) > 0.45;
  h.spiralMat.opacity = 0.95 * flicker;
  h.nameMat.opacity = 0.95 * flicker;
  h.coneMat.opacity = (0.16 + 0.1 * bloom) * flicker;
  h.beamMat.opacity = (0.07 + 0.47 * view.at) * flicker;
  h.halo.material.opacity = (0.2 + 0.1 * bloom) * flicker;

  // The lamps dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 0.9 ? Math.sin((P * since) / 0.9) * (0.75 + 0.25 * Math.sin(since * 40)) : 0;
  for (const name of ['hold', 'arm', 'ramp']) own.lamps[name].intensity = own.power[name] * (1 - 0.8 * dip);
  own.lamps.table.intensity = own.power.table * (0.42 + 0.58 * view.at + 0.45 * bloom) * flicker;
  own.lampMat.color.copy(WHITE).lerp(OFF, 0.8 * dip);
  own.halo.material.opacity = 0.027 * (1 - 0.85 * dip);

  // The door across the slot opens with the ramp: its leaves slide into the walls as it comes down.
  const ajar = Math.min(1, Math.max(0, drive.ajar ?? 0));
  for (const leaf of own.door.leaves) leaf.group.position.x = leaf.shut + leaf.side * own.door.travel * smooth(ajar);
  // The ramp panel: its lamp amber while the ramp moves, green once down, red (blinking) in orbit,
  // dim while the ramp is up on the berth. Its button sinks as it is pressed.
  const orbit = drive.outside === 'orbit';
  const lit = orbit ? (Math.floor(t * 1.5) % 2 ? RED_DARK : RED) : ajar >= 0.97 ? GREEN : ajar > 0.03 ? AMBER : AMBER_DIM;
  own.panel.lamp.material.color.copy(lit);
  own.panel.button.position.x = own.panel.x + 0.008 * own.press;
  own.press = Math.max(0, own.press - dt * 3);
}
