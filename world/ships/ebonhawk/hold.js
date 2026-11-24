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
// on the round wall between them; the deck is hex-perforated plate with a darker octagonal band
// round the table.
//
// The arms (29, 17): straight corridors either side out to the beam guns' closed access hatches,
// ribbed walls and ceiling beams, white bar lamps overhead, cyan circle panels, a small wall console
// by each hold door and a pipe run along the aft wall. Their forward walls open on the ramp passage
// and on the crew quarters (the quarters' round doorways are quarters.js's).
//
// The storage compartment (17 room 11): a small dark locker room off the hold's forward-starboard
// wall, through a plain doorway; a tall shelving rack of cases and drums and a stack of crates. No
// lamp of its own.
//
// Working: the table draws the galaxy in and blooms into the space's system, each session a body
// labelled in its state's colour, a waiting one pulsing red; the ramp panel raises or lowers the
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
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, HOLD_DOORS, rampY, DOWN } from './plan.js';
import {
  INSIDE, LAMPS, DISPLAY, FACE, STATE, WORD, EMPTY, WORLDS, WORLD_INK, worldMark, gauge,
  bin, quad, block, cube, rod, drum, mesh, hitBox, painted, surfaces, sessionKey, hash, unit,
  ringDoor, ringCut, circlePanel, barLamp,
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
const HOUSING = { r: 1.45, low: 2.38 };             // its octagonal housing: across the flats, and its underside

// The table: octagonal, flats square to the room, on a stepped base.
const TABLE = LAYOUT.table;
const TOP = { rim: 0.9, ring: 0.8, hub: 0.4, hubTop: 0.9 };  // the top: the rim's inner edge, the white ring out to in, the hub
const HOLO_Y = 1.62;                                // the middle of the projection
const GLOBE_R = 0.75;                                // the wire globe's radius
const MAP_SIZE = 1.3;                               // the galaxy map, across

// The bench round the table's aft side, the workstation against the forward-port wall.
const BENCH = LAYOUT.bench;
const WORK = LAYOUT.work;

// The round doorways in the hold's wall (kit.js ringDoor), and the corridors behind them: each
// far side's opening, half its width and its roof, for the bulkhead round it.
const RING = PLAN_DOORWAYS.hold.find((d) => d.id === 'd-arm-port').span;
const CUT = ringCut(RING);                          // the collar's half width and height
const EDGE = CUT.half + 0.06;                       // the pilasters' middles either side of a doorway
const PIER = 0.07;                                  // half a pilaster's thickness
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

// The ramp passage.
const PX = RAMP.x;
const PH = RAMP.half;                               // half its width, between its walls
const MOUTH = FORE;                                 // where it opens off the arm
const HINGE_Z = RAMP.hinge;
const DOOR_Z = RAMP.door;
const DOOR_TOP = rampY(DOOR_Z) + 2.3;               // the doorway's head over its sill (plan.js THRESHOLD.high)
const LEAF = { z: DOOR_Z - 0.055, deep: 0.05 };     // the door's leaves, just inside the doorway
const STRIPE = 0.16;                                // the striped edges of the tread, as the hull's ramp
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

// A band swept round the hold from bearing a0 to a1 in steps of about `step`: each segment of the
// profile [[r0, y0], [r1, y1], [nr, ny]] runs from one point to the other, its normal turned out
// by nr and up by ny, so a curved surface shades smooth.
function sweep(into, a0, a1, profile, step = 0.06) {
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  for (let i = 0; i < n; i += 1) {
    const [b0, b1] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
    for (const [[r0, y0], [r1, y1], [nr, ny]] of profile) {
      const normal = (b) => unit([nr * Math.sin(b), ny, nr * Math.cos(b)]);
      const corners = [at(b0, r0, y0), at(b1, r0, y0), at(b1, r1, y1), at(b0, r1, y1)];
      const uvs = [[r0 * b0, y0], [r0 * b1, y0], [r1 * b1, y1], [r1 * b0, y1]];
      quad(into, corners, normal((b0 + b1) / 2), uvs, [normal(b0), normal(b1), normal(b1), normal(b0)]);
    }
  }
}

// The same round an octagon with its flats square to the room (flats at bearings k * 45 deg): each
// segment [[r0, y0], [r1, y1], [nr, ny]] measured to the flats, every face shaded flat.
function octagon(into, profile, [x, z] = [CX, CZ]) {
  const k = 1 / Math.cos(P / 8);
  for (let i = 0; i < 8; i += 1) {
    const [b0, b1, mid] = [(i - 0.5) * (P / 4), (i + 0.5) * (P / 4), i * (P / 4)];
    const p = (b, r, y) => [x + r * k * Math.sin(b), y, z + r * k * Math.cos(b)];
    for (const [[r0, y0], [r1, y1], [nr, ny]] of profile) {
      quad(into, [p(b0, r0, y0), p(b1, r0, y0), p(b1, r1, y1), p(b0, r1, y1)], unit([nr * Math.sin(mid), ny, nr * Math.cos(mid)]));
    }
  }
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
const KEYS = ['#FF5A3D', '#FFB347', '#4FA8FF', '#E8F0F6', '#6DFFA8', '#4FA8FF', '#FFB347', '#B48CFF'];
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

const PAINT = {
  buttons, readout, monitor, reader, wall: sensors, ramp: rampFace, arm: wallConsole,
  rim: (pen, w, h) => rim(pen, w, h, 5), rim2: (pen, w, h) => rim(pen, w, h, 11),
};
function atlasMaterial() {
  const map = canvasTex(ATLAS, ATLAS, (pen) => {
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
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}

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
    tri(of('deck'), [CX, 0, CZ], at(b1, R + 0.06, 0), at(b0, R + 0.06, 0), UP);
  }
  octagon(of('console'), [[[1.45, 0.003], [2.15, 0.003], [0, 1]]]);
  octagon(of('rib'), [[[2.15, 0.004], [2.22, 0.004], [0, 1]], [[1.38, 0.004], [1.45, 0.004], [0, 1]]]);
  for (let k = 0; k < 8; k += 1) {
    const b = (k + 0.5) * (P / 4);
    beam(of('rib'), at(b, 2.3, 0.003), at(b, R - 0.05, 0.003), UP, [0.003, 0.014], ['-u', '+u']);
  }
}

// The round wall between the doorways: the panels, a dark kick plate, a ledge at waist height, a
// band and a cornice high up, and upright ribs.
function holdWall(of, arcs) {
  for (const [a0, a1] of arcs) {
    sweep(of('wall'), a0, a1, [[[R, 0.15], [R, ROOF], [-1, 0]]]);
    sweep(of('rib'), a0, a1, [
      [[R - 0.04, 0], [R - 0.04, 0.15], [-1, 0]],
      [[R - 0.04, 0.15], [R, 0.15], [0, 1]],
      [[R - 0.045, 0.95], [R - 0.045, 1.0], [-1, 0]],
      [[R, 0.95], [R - 0.045, 0.95], [0, -1]],
      [[R - 0.045, 1.0], [R, 1.0], [0, 1]],
      [[R - 0.03, 2.14], [R - 0.03, 2.2], [-1, 0]],
      [[R, 2.14], [R - 0.03, 2.14], [0, -1]],
      [[R - 0.09, 2.42], [R - 0.09, 2.5], [-1, 0]],
      [[R, 2.42], [R - 0.09, 2.42], [0, -1]],
      [[R - 0.09, 2.5], [R, ROOF], [-0.7, -0.7]],
    ]);
    const n = Math.max(1, Math.round(((a1 - a0) * R) / 0.75));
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
  ringDoor({ rib: of('rib'), strip: of('strip') }, d.at, d.facing, RING);
  const { u, w } = doorAxes(d);
  const toHold = w.map((v) => -v);
  const pt = (du, v, dw) => doorPoint(d, du, v, dw);
  // The bulkhead, facing the hold, round the far side's opening.
  const { half, roof } = d.far;
  const bulk = (u0, u1, v0, v1) => quad(of('rib'), [pt(u0, v0, FAR_FACE), pt(u1, v0, FAR_FACE), pt(u1, v1, FAR_FACE), pt(u0, v1, FAR_FACE)], toHold);
  bulk(-CUT.half, -half, 0, CUT.high);
  bulk(half, CUT.half, 0, CUT.high);
  bulk(-half, half, roof, CUT.high);
  // The pilasters either side, each from the round wall's end to the collar's edge.
  const ends = [-1, 1].map((s) => {
    const e = pt(s * EDGE, 0, -COLLAR);
    const outer = pt(s * (EDGE + PIER), 0, -COLLAR);
    const a = at(bearingOf(outer[0], outer[2]), R, 0);
    const long = Math.hypot(e[0] - a[0], e[2] - a[2]);
    const dir = long > 0.05 ? [(e[0] - a[0]) / long, 0, (e[2] - a[2]) / long] : toHold;
    const mid = long > 0.05 ? [(a[0] + e[0]) / 2, ROOF / 2, (a[2] + e[2]) / 2] : [e[0], ROOF / 2, e[2]];
    block(of('rib'), mid, [dir, UP, [-dir[2], 0, dir[0]]], [Math.max(long, 0.1) / 2 + PIER, ROOF / 2, PIER]);
    return { a, e: pt(s * (EDGE + PIER), 0, FAR_FACE + 0.08) };
  });
  // The lintel over the collar, up to the ceiling.
  block(of('rib'), pt(0, (CUT.high + ROOF) / 2 + 0.01, 0), [u, UP, w], [EDGE + PIER, (ROOF - CUT.high) / 2 + 0.02, 0.22]);
  // The deck and the ceiling between the round wall and the collar, out through the bore.
  const outline = [ends[0].a, ends[0].e, ends[1].e, ends[1].a].map((p) => [p[0], p[2]]);
  const middle = [(outline[0][0] + outline[2][0]) / 2, (outline[0][1] + outline[2][1]) / 2];
  fan(of('deck'), middle, outline, 0, 1);
  fan(of('ceiling'), middle, outline, ROOF, -1);
}

// The ceiling: flat over the round room, eight beams out from the lamp's housing to the wall; the
// housing, octagonal, hung round the lamp; the lamp itself is its own (it dips, build).
function holdCeiling(of) {
  for (let i = 0; i < 64; i += 1) {
    const [b0, b1] = [(i / 64) * TAU, ((i + 1) / 64) * TAU];
    tri(of('ceiling'), [CX, ROOF, CZ], at(b0, R + 0.06, ROOF), at(b1, R + 0.06, ROOF), [0, -1, 0]);
  }
  for (let k = 0; k < 8; k += 1) {
    const b = (k + 0.5) * (P / 4);
    beam(of('rib'), at(b, HOUSING.r + 0.02, ROOF - 0.05), at(b, R - 0.08, ROOF - 0.05), along(b), [0.05, 0.08], ['+v']);
  }
  octagon(of('panel'), [
    [[HOUSING.r, ROOF], [HOUSING.r, HOUSING.low + 0.06], [1, 0]],
    [[HOUSING.r, HOUSING.low + 0.06], [HOUSING.r - 0.06, HOUSING.low], [0.7, -0.7]],
    [[HOUSING.r - 0.06, HOUSING.low], [LAMP.r + 0.08, HOUSING.low], [0, -1]],
  ]);
  octagon(of('rib'), [
    [[LAMP.r + 0.08, HOUSING.low], [LAMP.r + 0.02, LAMP.y - 0.04], [-0.8, -0.5]],
    [[LAMP.r + 0.02, LAMP.y - 0.04], [LAMP.r, LAMP.y - 0.04], [0, -1]],
  ]);
  // The round lamp's bezel, closing the octagon's corners round it.
  sweep(of('rib'), 0, TAU, [[[LAMP.r + 0.1, LAMP.y - 0.034], [LAMP.r, LAMP.y - 0.034], [0, -1]]], 0.16);
  // Bolts round the housing's underside.
  for (let k = 0; k < 16; k += 1) {
    const b = ((k + 0.5) / 16) * TAU;
    block(of('chrome'), at(b, (HOUSING.r + LAMP.r) / 2 + 0.03, HOUSING.low - 0.005), [along(b), UP, inward(b)], [0.025, 0.006, 0.025], ['+v']);
  }
}

// The table: the stepped base, the octagonal body with its chamfered top edge, the dark rim, the
// white ring of its top (lit, in `light`), the hub with the holo's lens; a control panel on four of
// its faces and two readouts on its rim.
function table(of, screens) {
  const { high, step } = TABLE;
  const r = TABLE.r;
  octagon(of('rib'), [[[step, 0], [step, 0.12], [1, 0]], [[step, 0.12], [r + 0.02, 0.12], [0, 1]]]);
  octagon(of('rust'), [[[step + 0.004, 0.09], [step + 0.004, 0.11], [1, 0]]]);
  octagon(of('green'), [
    [[r, 0.12], [r, high - 0.12], [1, 0]],
    [[r, high - 0.12], [TOP.rim + 0.02, high], [0.7, 0.7]],
  ]);
  octagon(of('panel'), [[[TOP.rim + 0.02, high], [TOP.ring, high], [0, 1]]]);
  octagon(of('disc'), [[[TOP.ring, high + 0.002], [TOP.hub, high + 0.002], [0, 1]]]);
  octagon(of('rib'), [[[TOP.ring, high], [TOP.ring, high + 0.002], [-1, 0]]]);
  octagon(of('rib'), [
    [[TOP.hub, high + 0.004], [TOP.hub, TOP.hubTop], [1, 0]],
    [[TOP.hub, TOP.hubTop], [0.22, TOP.hubTop], [0, 1]],
  ]);
  // Seams round the body and lamps at its foot.
  octagon(of('rib'), [[[r + 0.004, 0.42], [r + 0.004, 0.445], [1, 0]]]);
  for (let k = 0; k < 8; k += 1) {
    const b = k * (P / 4);
    const n = [Math.sin(b), 0, Math.cos(b)];
    const c = (rr, y) => [CX + n[0] * rr, y, CZ + n[2] * rr];
    // A panel on the four faces square to the room, a vent on the others.
    if (k % 2 === 0) {
      face(screens, k % 4 === 0 ? 'buttons' : 'readout', c(r + 0.006, 0.6), n, 0.58, 0.29);
      block(of('rib'), c(r + 0.002, 0.6), [[n[2], 0, -n[0]], UP, n], [0.32, 0.17, 0.002]);
    } else {
      for (let j = 0; j < 4; j += 1) block(of('console'), c(r + 0.004, 0.24 + j * 0.05), [[n[2], 0, -n[0]], UP, n], [0.25, 0.012, 0.004]);
    }
    block(of('amber'), c(step - 0.04, 0.125), [[n[2], 0, -n[0]], UP, n], [0.06, 0.006, 0.02], ['-v']);
  }
  // The rim readouts, port and starboard, on little angled stands.
  for (const [s, cell] of [[1, 'rim'], [-1, 'rim2']]) {
    const b = s * (P / 2);
    const n = [Math.sin(b), 0, Math.cos(b)];
    const c = (rr, y) => [CX + n[0] * rr, y, CZ + n[2] * rr];
    block(of('rib'), c(0.86, high + 0.06), [[n[2], 0, -n[0]], unit([n[0] * 0.5, 1, n[2] * 0.5]), n], [0.16, 0.06, 0.07]);
    face(screens, cell, c(0.92, high + 0.085), n, 0.26, 0.11, 0.5);
  }
  return { r, high };
}

// The bench wrapping the table's aft side: the body grey-green, panelled down its outer face, the
// seat pad, a raised lip along its back, a dark red-brown trim line, closed ends.
function bench(of) {
  const { r0, r1, a0, a1, seat } = BENCH;
  sweep(of('green'), a0, a1, [
    [[r0, 0.02], [r0, seat - 0.05], [-1, 0]],
    [[r0, seat - 0.05], [r0 + 0.04, seat], [-0.7, 0.7]],
    [[r1 - 0.12, seat + 0.17], [r1, seat + 0.17], [0, 1]],
    [[r1, seat + 0.17], [r1, 0.02], [1, 0]],
  ], 0.045);
  sweep(of('panel'), a0, a1, [
    [[r0 + 0.04, seat], [r1 - 0.14, seat], [0, 1]],
    [[r1 - 0.14, seat], [r1 - 0.12, seat + 0.17], [-1, 0.2]],
  ], 0.045);
  sweep(of('rib'), a0, a1, [[[r0 - 0.004, 0], [r0 - 0.004, 0.06], [-1, 0]], [[r1 + 0.004, 0.06], [r1 + 0.004, 0], [1, 0]]], 0.045);
  sweep(of('rust'), a0, a1, [[[r1 + 0.005, seat + 0.09], [r1 + 0.005, seat + 0.12], [1, 0]]], 0.045);
  const n = Math.round(((a1 - a0) * r1) / 0.42);
  for (let k = 1; k < n; k += 1) {
    const b = a0 + ((a1 - a0) * k) / n;
    block(of('rib'), at(b, r1 + 0.006, (seat + 0.2) / 2), [along(b), UP, inward(b)], [0.012, (seat + 0.08) / 2, 0.006]);
    block(of('rib'), at(b, (r0 + r1 - 0.14) / 2, seat + 0.003), [along(b), UP, inward(b)], [0.008, 0.004, (r1 - 0.14 - r0) / 2 - 0.02], ['-v']);
  }
  // The closed ends: the bench's section, fanned from its foot.
  const section = [[r0, 0], [r1, 0], [r1, seat + 0.17], [r1 - 0.12, seat + 0.17], [r0 + 0.04, seat], [r0, seat - 0.05]];
  for (const [b, s] of [[a0, -1], [a1, 1]]) {
    const out = along(b).map((v) => s * v);
    for (let i = 1; i < section.length - 1; i += 1) tri(of('green'), at(b, section[0][0], section[0][1]), at(b, section[i][0], section[i][1]), at(b, section[i + 1][0], section[i + 1][1]), out);
  }
}

// The workstation against the forward-port wall (25, 27): the counter, its top and kick recess,
// the riser with the cyan monitor, a keyboard, the angled reader at its aft end, a cabinet above.
function workstation(of, screens) {
  const b = WORK.turn;
  const [wx, wz] = WORK.at;
  const u = along(b);
  const n = inward(b);                              // its front faces the middle of the hold
  const o = [-n[0], 0, -n[2]];
  const pt = (du, y, dw) => [wx + u[0] * du + o[0] * dw, y, wz + u[2] * du + o[2] * dw];
  const box = (into, du, y, dw, half, skip) => block(into, pt(du, y, dw), [u, UP, o], half, skip);
  const [hu, hw] = WORK.half;
  const top = WORK.high;
  box(of('green'), 0, (top - 0.05 + 0.1) / 2, 0.03, [hu, (top - 0.15) / 2, hw - 0.03]);
  box(of('rib'), 0, 0.05, 0.08, [hu - 0.02, 0.05, hw - 0.08], ['-v']);
  box(of('panel'), 0, top - 0.03, 0, [hu + 0.02, 0.03, hw + 0.01]);
  for (const du of [-0.5, -0.1, 0.3]) box(of('rib'), du, 0.5, -hw + 0.002, [0.012, 0.32, 0.006]);
  box(of('rust'), 0, top - 0.065, -hw - 0.006, [hu, 0.008, 0.004]);
  // The riser and its monitor, the cabinet over them: short of the port end, clear of the ring.
  const [r0, r1] = [-hu + 0.08, 0.5];
  box(of('panel'), (r0 + r1) / 2, (top + 1.95) / 2, hw - 0.05, [(r1 - r0) / 2, (1.95 - top) / 2, 0.05]);
  box(of('rib'), -0.15, 1.36, hw - 0.12, [0.36, 0.25, 0.03]);
  face(screens, 'monitor', pt(-0.15, 1.36, hw - 0.155), n, 0.64, 0.44);
  box(of('rib'), (r0 + r1) / 2, 2.2, 0.17, [(r1 - r0) / 2, 0.2, 0.13]);
  box(of('door'), (r0 + r1) / 2, 2.2, 0.035, [(r1 - r0) / 2 - 0.03, 0.17, 0.006]);
  for (const du of [r0 + 0.32, (r0 + r1) / 2, r1 - 0.32]) box(of('chrome'), du, 2.06, 0.025, [0.05, 0.012, 0.012]);
  box(of('blue'), 0.35, 1.7, hw - 0.105, [0.06, 0.012, 0.004]);
  box(of('amber'), 0.35, 1.64, hw - 0.105, [0.06, 0.012, 0.004]);
  // The keyboard on the counter.
  box(of('console'), -0.15, top + 0.015, -0.08, [0.32, 0.015, 0.1], ['-v']);
  for (let i = 0; i < 10; i += 1) box(of(['blue', 'amber', 'red', 'blue', 'strip'][i % 5]), -0.42 + i * 0.06, top + 0.032, -0.12, [0.018, 0.003, 0.018], ['-v']);
  // The reader on its angled stand at the port end (27).
  box(of('rib'), 0.6, top + 0.06, -0.02, [0.12, 0.06, 0.12]);
  const tilt = 0.6;
  const c = pt(0.6, top + 0.17, -0.04);
  block(of('console'), c, [u, unit([n[0] * Math.sin(tilt), Math.cos(tilt), n[2] * Math.sin(tilt)]), unit([n[0] * Math.cos(tilt), -Math.sin(tilt), n[2] * Math.cos(tilt)])], [0.15, 0.015, 0.12]);
  face(screens, 'reader', [c[0] + n[0] * 0.011, c[1] + 0.017, c[2] + n[2] * 0.011], n, 0.24, 0.18, P / 2 - tilt);
}

// The wall's fittings between the doorways: cyan linked-circle panels, the blue sensors screen in
// its housing, a pair of pipes up the wall by the aft doorway. Each is added to CLEAR_OF so no rib
// stands over it.
const FITTINGS = {
  circles: [
    { b: -26 * D, count: 2, vertical: true, y: 1.55 },
    { b: 126 * D, count: 2, vertical: false, y: 1.72 },
    { b: -144 * D, count: 2, vertical: true, y: 1.55 },
  ],
  screen: { b: -126 * D, y: 1.48 },
  pipes: [143 * D, 146.5 * D],
};
for (const { b, vertical } of FITTINGS.circles) CLEAR_OF.push([b - (vertical ? 0.12 : 0.18), b + (vertical ? 0.12 : 0.18)]);
CLEAR_OF.push([FITTINGS.screen.b - 0.14, FITTINGS.screen.b + 0.14], [FITTINGS.pipes[0] - 0.05, FITTINGS.pipes[1] + 0.05]);
function holdFittings(zone, of, screens) {
  for (const { b, count, vertical, y } of FITTINGS.circles) {
    const [x, , z] = at(b, R - 0.04, 0);
    circlePanel(zone, count, { vertical, x, y, z, ry: b + P });
    onWall(of('rib'), b, 0.018, y, vertical ? [0.27, 0.45, 0.018] : [0.45, 0.27, 0.018]);
  }
  const { b, y } = FITTINGS.screen;
  onWall(of('rib'), b, 0.05, y, [0.36, 0.29, 0.05]);
  onWall(of('rust'), b, 0.101, y - 0.29, [0.34, 0.012, 0.004]);
  face(screens, 'wall', at(b, R - 0.104, y), inward(b), 0.62, 0.46);
  for (const pb of FITTINGS.pipes) {
    rod(of('pipe'), at(pb, R - 0.09, 0), at(pb, R - 0.09, ROOF), 0.055, 8);
    for (const py of [0.4, 1.3, 2.1]) onWall(of('rib'), pb, 0.06, py, [0.08, 0.03, 0.06]);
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
function storage(of) {
  fan(of('deck'), STORE_MID, STORE_PLAN, 0, 1);
  fan(of('ceiling'), STORE_MID, STORE_ROOF, STORE.roof, -1);
  for (let i = 0; i < STORE_PLAN.length - 1; i += 1) {
    wallBetween(of('wall'), STORE_PLAN[i], STORE_PLAN[i + 1], 0.12, STORE.roof, STORE_MID);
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
    onWall(of('rib'), b + (s * (STORE_DOOR.half + 0.002)) / R, 0.03, STORE_DOOR.high / 2, [0.004, STORE_DOOR.high / 2, 0.042]);
  }
  onWall(of('rib'), b, 0.03, STORE_DOOR.high + 0.06, [STORE_DOOR.half + 0.11, 0.06, 0.04]);
  // The rack: four posts, five shelves, and what stands on them.
  const [x0, x1] = SHELF.x;
  const [z0, z1] = SHELF.z;
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const z of [z0 + 0.02, z1 - 0.02]) cube(of('gunmetal'), 0.04, SHELF.high, 0.04, x, SHELF.high / 2, z, ['-v', '+v']);
  const levels = [0.1, 0.55, 1.0, 1.45, 1.92];
  for (const y of levels) cube(of('gunmetal'), x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);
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
        drum(of('drum'), (x0 + x1) / 2, z + d / 2, Math.min(d, w) / 2 - 0.01, y + 0.015, y + 0.015 + h + 0.06, 10);
      } else {
        const kind = ['crate', 'green', 'crate', 'white'][Math.floor(hash(k + 29) * 4)];
        cube(of(kind), w, h, d, front - w / 2, y + 0.015 + h / 2, z + d / 2, ['-v']);
        cube(of('rust'), 0.004, 0.03, d * 0.6, front + 0.002, y + 0.015 + h * 0.7, z + d / 2);
      }
      z += d + 0.04;
    }
  });
  // The crates against the forward wall: two side by side, a smaller one on top, strapped.
  const crate = (w, h, d, x, y, z) => {
    cube(of('crate'), w, h, d, x, y + h / 2, z, ['-v']);
    for (const du of [-w / 3, w / 3]) cube(of('rib'), 0.04, h + 0.01, d + 0.01, x + du, y + h / 2, z, ['-v']);
    cube(of('rust'), w * 0.4, 0.05, 0.004, x, y + h * 0.75, z - d / 2 - 0.003);
  };
  const zc = STORE.z[1] - 0.13;
  crate(0.4, 0.46, 0.24, -3.19, 0, zc);
  crate(0.3, 0.4, 0.24, -2.84, 0, zc);
  crate(0.32, 0.3, 0.22, -3.2, 0.46, zc);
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

// One arm: its deck, its walls round their openings with their bands and ribs, its end wall with
// the gun's closed access hatch, its ceiling with beams and bar lamps, a pipe run along the aft
// wall, cyan circle panels and the wall console by the hold's doorway.
function arm(zone, of, screens, side) {
  const x1 = side * ARMS.to;
  const [lo, hi] = [Math.min(side * (R - 0.3), x1), Math.max(side * (R - 0.3), x1)];
  atY(of('deck'), 0, lo, hi, AFT, FORE, 1);
  const [wlo, whi] = [Math.min(side * ARM_FROM, x1), Math.max(side * ARM_FROM, x1)];
  atY(of('ceiling'), ARMS.roof, wlo, whi, AFT, FORE, -1);
  for (const [z, facing, list] of [[FORE, -1, OPENINGS[side]], [AFT, 1, []]]) {
    for (const [a, b] of stretches(list, side)) {
      atZ(of('wall'), z, a, b, 0.15, ARMS.roof, facing);
      atZ(of('rib'), z + facing * 0.03, a, b, 0, 0.15, facing);
      atZ(of('rib'), z + facing * 0.012, a, b, 0.95, 1.0, facing);
      atZ(of('rib'), z + facing * 0.02, a, b, 2.1, 2.16, facing);
      for (const y of [0.15, 2.16]) atY(of('rib'), y, a, b, Math.min(z, z + facing * (y < 1 ? 0.03 : 0.02)), Math.max(z, z + facing * (y < 1 ? 0.03 : 0.02)), 1);
    }
    for (const [a, b, top] of list) if (top < ARMS.roof) atZ(of('wall'), z, Math.min(a, b), Math.max(a, b), top, ARMS.roof, facing);
  }
  // The ribs up the walls clear of the openings, the beams across the ceiling, the bar lamps.
  const panels = { fore: side > 0 ? [[4.55 - 0.5, 4.55 + 0.5, 0]] : [], aft: [[side * (6.1 - 0.66), side * (6.1 + 0.66), 0]] };
  for (const rx of RIBS) {
    const x = side * rx;
    cube(of('rib'), 0.12, 0.08, FORE - AFT, x, ARMS.roof - 0.04, ARMS.z, ['+v']);
    for (const [z, facing, list] of [[FORE, -1, [...OPENINGS[side], ...panels.fore]], [AFT, 1, panels.aft]]) {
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
  block(of('rib'), [x1 - side * 0.065, 1.05, ARMS.z], [X, UP, Z], [0.01, 0.82, 0.44]);
  for (const y of [0.55, 1.05, 1.55]) block(of('rib'), [x1 - side * 0.078, y, ARMS.z], [X, UP, Z], [0.004, 0.012, 0.4]);
  rod(of('chrome'), [x1 - side * 0.09, 1.05, ARMS.z - 0.16], [x1 - side * 0.09, 1.05, ARMS.z + 0.16], 0.018, 6);
  rod(of('chrome'), [x1 - side * 0.09, 0.89, ARMS.z], [x1 - side * 0.09, 1.21, ARMS.z], 0.018, 6);
  // The pipes along the top of the aft wall, on brackets.
  const [p0, p1] = [side * (R + 0.3), side * (ARMS.to - 0.1)];
  rod(of('pipe'), [p0, 2.3, AFT + 0.1], [p1, 2.3, AFT + 0.1], 0.04, 8);
  rod(of('pipe'), [p0, 2.2, AFT + 0.14], [p1, 2.2, AFT + 0.14], 0.025, 8);
  for (let x = R + 0.6; x < ARMS.to - 0.1; x += 1.2) cube(of('rib'), 0.05, 0.18, 0.16, side * x, 2.26, AFT + 0.08);
  // A three-circle panel on the aft wall; a two-circle one on the port arm's forward wall.
  circlePanel(zone, 3, { x: side * 6.1, y: 1.58, z: AFT + 0.025, ry: 0 });
  cube(of('rib'), 1.32, 0.56, 0.02, side * 6.1, 1.58, AFT + 0.01);
  if (side > 0) {
    circlePanel(zone, 2, { x: 4.55, y: 1.58, z: FORE - 0.025, ry: P });
    cube(of('rib'), 0.98, 0.56, 0.02, 4.55, 1.58, FORE - 0.01);
  }
  // The wall console by the hold's doorway (29).
  const cx = side * (R + 0.75);
  cube(of('rib'), 0.26, 0.36, 0.1, cx, 1.32, AFT + 0.05);
  cube(of('rust'), 0.26, 0.02, 0.104, cx, 1.13, AFT + 0.05);
  face(screens, 'arm', [cx, 1.33, AFT + 0.102], [0, 0, 1], 0.2, 0.26);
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
  atY(of('deck'), 0, xa, xb, MOUTH, TREAD_FROM, 1);
  atY(of('stripes'), 0.002, xa, xb, TREAD_FROM - 0.16, TREAD_FROM, 1);
  atZ(of('stripes'), TREAD_FROM, xa, xb, 0, rampY(TREAD_FROM), -1);
  const span = (z0, z1, x0, x1, h, into) => quad(into, [onTread(x0, h, z0), onTread(x1, h, z0), onTread(x1, h, z1), onTread(x0, h, z1)], NORMAL);
  span(TREAD_FROM, DOOR_Z, xa + STRIPE, xb - STRIPE, 0, of('gunmetal'));
  for (const s of [-1, 1]) span(TREAD_FROM, DOOR_Z, s < 0 ? xa : xb - STRIPE, s < 0 ? xa + STRIPE : xb, 0, of('stripes'));
  span(DOOR_Z - 0.16, DOOR_Z, xa + STRIPE, xb - STRIPE, 0.002, of('stripes'));
  for (let s = 0.35; HINGE_Z + s * Math.cos(DOWN) < DOOR_Z - 0.2; s += 0.52) {
    block(of('rib'), onTread(PX, 0.01, HINGE_Z + s * Math.cos(DOWN)), [X, NORMAL, SLOPE], [PH - STRIPE - 0.05, 0.01, 0.03], ['-v']);
  }
  // The walls: down to the tread, up to the roof, the door's wall over its head.
  for (const s of [-1, 1]) {
    const x = PX + s * PH;
    const inside = [-s, 0, 0];
    quad(of('wall'), [[x, 0, MOUTH], [x, 0, HINGE_Z], [x, RAMP.roof, HINGE_Z], [x, RAMP.roof, MOUTH]], inside);
    quad(of('wall'), [[x, rampY(HINGE_Z) - 0.03, HINGE_Z], [x, rampY(DOOR_Z) - 0.03, DOOR_Z], [x, RAMP.roof, DOOR_Z], [x, RAMP.roof, HINGE_Z]], inside);
    // Ribs up the walls, a band at waist height and a lit strip along the foot, following the tread.
    for (let z = HINGE_Z + 0.2; z < DOOR_Z - 0.2; z += 0.45) cube(of('rib'), 0.04, RAMP.roof - floorAt(z) - 0.1, 0.06, x - s * 0.02, (RAMP.roof + floorAt(z) + 0.1) / 2, z, [s > 0 ? '+u' : '-u']);
    block(of('rib'), onTread(x - s * 0.012, 1.0, (HINGE_Z + DOOR_Z) / 2), [X, NORMAL, SLOPE], [0.012, 0.025, (DOOR_Z - HINGE_Z) / Math.cos(DOWN) / 2]);
    block(of('strip'), onTread(x - s * 0.006, 0.16, (HINGE_Z + DOOR_Z) / 2 + 0.05), [X, NORMAL, SLOPE], [0.006, 0.012, (DOOR_Z - HINGE_Z) / Math.cos(DOWN) / 2 - 0.15]);
    block(of('rib'), onTread(x - s * 0.02, 0.06, (HINGE_Z + DOOR_Z) / 2), [X, NORMAL, SLOPE], [0.02, 0.06, (DOOR_Z - HINGE_Z) / Math.cos(DOWN) / 2]);
    cube(of('rib'), 0.04, 0.12, HINGE_Z - MOUTH, x - s * 0.02, 0.06, (MOUTH + HINGE_Z) / 2);
    // The doorway's jambs.
    cube(of('rib'), 0.04, DOOR_TOP - rampY(DOOR_Z) + 0.1, 0.08, x - s * 0.02, (DOOR_TOP + rampY(DOOR_Z)) / 2, DOOR_Z - 0.14);
  }
  quad(of('wall'), [[xa, DOOR_TOP, DOOR_Z - 0.1], [xb, DOOR_TOP, DOOR_Z - 0.1], [xb, RAMP.roof, DOOR_Z - 0.1], [xa, RAMP.roof, DOOR_Z - 0.1]], [0, 0, -1]);
  cube(of('rib'), 2 * PH, 0.08, 0.1, PX, DOOR_TOP + 0.04, DOOR_Z - 0.14);
  cube(of('stripes'), 2 * PH - 0.1, 0.05, 0.004, PX, DOOR_TOP + 0.13, DOOR_Z - 0.102);
  // The roof and its two strip lamps.
  atY(of('ceiling'), RAMP.roof, xa, xb, MOUTH, DOOR_Z - 0.1, -1);
  for (const s of [-1, 1]) {
    cube(of('rib'), 0.12, 0.05, DOOR_Z - HINGE_Z - 0.1, PX + s * 0.42, RAMP.roof - 0.025, (HINGE_Z + DOOR_Z) / 2 - 0.05, ['+v']);
    atY(of('strip'), RAMP.roof - 0.052, PX + s * 0.42 - 0.04, PX + s * 0.42 + 0.04, HINGE_Z + 0.02, DOOR_Z - 0.17, -1);
  }
  for (let z = MOUTH + 0.15; z < DOOR_Z - 0.2; z += 0.45) cube(of('rib'), 2 * PH, 0.06, 0.07, PX, RAMP.roof - 0.03, z, ['+v']);
  // The grab rail along the outboard wall, on three brackets; a conduit box with its lamp.
  const xr = PX - PH + 0.07;
  rod(of('chrome'), onTread(xr, 0.95, HINGE_Z + 0.25), onTread(xr, 0.95, DOOR_Z - 0.35), 0.018, 8);
  for (const z of [HINGE_Z + 0.3, (HINGE_Z + DOOR_Z) / 2, DOOR_Z - 0.4]) rod(of('rib'), onTread(PX - PH, 0.95, z), onTread(xr, 0.95, z), 0.012, 4);
  cube(of('rib'), 0.04, 0.24, 0.3, PX - PH + 0.02, 1.55, 0.95, ['-u']);
  cube(of('amber'), 0.004, 0.03, 0.08, PX - PH + 0.042, 1.62, 0.95);
  // The mouth's inboard jamb and its lintel, on the arm's side.
  cube(of('rib'), 0.1, RAMP.roof, 0.12, xb + 0.05, RAMP.roof / 2, MOUTH);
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
    cube(trim, wide - 0.12, 0.08, LEAF.deep + 0.01, 0, tall * 0.62, 0);
    cube(trim, 0.04, tall - 0.2, LEAF.deep + 0.008, -side * (wide / 2 - 0.03), tall / 2, 0);
    for (const y of [0.3, tall - 0.3]) cube(trim, wide - 0.2, 0.02, LEAF.deep + 0.006, 0, y, 0);
    mesh(group, plate, s.door, `${group.name}-plate`);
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
  face(screens, 'ramp', [x - 0.023, y, z], [-1, 0, 0], 0.3, 0.4);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.04, 0.09), basic(LAMPS.amber));
  lamp.position.set(x - 0.027, y + 0.11, z);
  part.add(lamp);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), std(INSIDE.rust, { rough: 0.5, metal: 0.2, flat: false }));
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
function bodyLabel(pen, w, h, entry) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(6, 18, 26, 0.6)';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = STATE[entry.status] ?? STATE.unknown;
  pen.fillRect(0, 0, 6, h);
  const name = String(entry.name ?? '');
  text(pen, name, w / 2 + 3, h * 0.34, { font: fitFont(pen, name, w * 0.88, Math.round(h * 0.4), FACE, 700, 1), color: '#DFF4FF', align: 'center', base: 'middle', track: '1px' });
  const word = WORD[entry.status] ?? WORD.unknown;
  text(pen, word, w / 2 + 3, h * 0.76, { font: fitFont(pen, word, w * 0.88, Math.round(h * 0.3), FACE, 700, 2), color: STATE[entry.status] ?? STATE.unknown, align: 'center', base: 'middle', track: '2px' });
}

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
  pen.fillStyle = 'rgba(255, 255, 255, 0.22)';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let k = 1; k < 8; k += 1) pen.fillRect(0, (k * h) / 8 - 1.5, w, 3);
  for (let k = 0; k < 12; k += 1) pen.fillRect((k * w) / 12 - 1.5, 0, 3, h);
  const band = pen.createLinearGradient(0, 0, 0, h);
  band.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  band.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
  band.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  pen.fillStyle = band;
  pen.fillRect(0, h * 0.3, w, h * 0.4);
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
  const coneMat = additive(canvasTex(8, 128, coneFade), LAMPS.holo, 0.3);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.18, 0.75, 24, 1, true), coneMat);
  cone.position.set(x, TOP.hubTop + 0.375, z);
  part.add(cone);
  const halo = glow(part, LAMPS.holo, 0.9, x, TOP.hubTop + 0.05, z, 0.7);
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
  // K2's wire globe (28): cyan, about as wide as the table, its foot on the table's top.
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(GLOBE_R, 20, 12)),
    new THREE.LineBasicMaterial({ color: LAMPS.holo, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  wire.position.y = TOP.hubTop + GLOBE_R - HOLO_Y;
  wire.name = 'ebonhawk-holo-globe';
  system.add(wire);
  return { part, lens, cone, coneMat, halo, face: faceGroup, map, disc, spiralMat, nameMat, labels, spots, streaks, system, bodies: [] };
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
  const label = (entry, y, wide = 0.42) => {
    const map = canvasTex(256, 72, (pen, w, h) => (entry ? bodyLabel(pen, w, h, entry) : emptyLabel(pen, w, h)));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    sprite.scale.set(wide, (wide * 72) / 256, 1);
    sprite.position.y = y;
    system.add(sprite);
    return sprite;
  };
  if (drive.empty || !sessions.length) {
    label(null, 0, 0.62);
    return;
  }
  const plane = new THREE.Group();
  plane.rotation.x = ORBIT_TILT;
  system.add(plane);
  const body = (entry, r) => {
    const color = new THREE.Color(STATE[entry.status] ?? STATE.unknown);
    own.holo.globe ??= canvasTex(256, 128, globe);
    const material = new THREE.MeshBasicMaterial({ map: own.holo.globe, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const made = new THREE.Mesh(new THREE.SphereGeometry(r, r > 0.1 ? 24 : 12, r > 0.1 ? 16 : 8), material);
    plane.add(made);
    return { made, material, color, waits: entry.status === 'blocked' };
  };
  own.holo.bodies.push({ ...body(sessions[0], 0.14), tag: label(sessions[0], 0.27), ring: 0, speed: 0, phase: 0 });
  const moons = sessions.slice(1, MOONS + 1);
  moons.forEach((entry, i) => {
    const r = moons.length > 1 ? 0.3 + (0.3 * i) / (moons.length - 1) : 0.42;
    const points = Array.from({ length: 64 }, (_, k) => new THREE.Vector3(Math.cos((k / 64) * TAU) * r, 0, Math.sin((k / 64) * TAU) * r));
    plane.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: LAMPS.holo, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    own.holo.bodies.push({ ...body(entry, 0.05), tag: label(entry, 0, 0.3), ring: r, speed: 0.35 / (1 + i * 0.4), phase: (i / moons.length) * TAU + 0.6 });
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
  hold: [{ at: [(COLLAR_KEEP[0] + COLLAR_KEEP[1]) / 2, COLLAR_KEEP[2] + 0.4], half: [(COLLAR_KEEP[1] - COLLAR_KEEP[0]) / 2, 0.4] }],
  storage: [{ at: [(STORE.x[0] + SHELF.x[1] + 0.15) / 2, (STORE.z[0] + STORE.z[1]) / 2], half: [(SHELF.x[1] + 0.15 - STORE.x[0]) / 2, (STORE.z[1] - STORE.z[0]) / 2] }],
};
export const AREAS = PLAN_AREAS.hold.map((area) => (!EXTRA[area.id] ? area : { ...area, blocks: [...(area.blocks ?? []), ...EXTRA[area.id]] }));
export const DOORWAYS = PLAN_DOORWAYS.hold;

// The materials of this file that kit.js's surfaces() does not hold: the yellow and black stripes
// of the ramp's edges and sills, as the deck plan draws them (17).
function stripes(pen, w, h) {
  pen.fillStyle = '#1C1C1A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#D9B52C';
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
let own_ = null;
function materials() {
  own_ ??= {
    stripes: painted(stripes, [128, 128], { rough: 0.7, metal: 0.1, metre: true }),
  };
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

// Every circle panel in the zone, one texture each way round, joined into one mesh per texture.
function joinPanels(zone) {
  const groups = new Map();
  for (const child of [...zone.children]) {
    if (child.name !== 'ebonhawk-circles') continue;
    if (!groups.has(child.material)) groups.set(child.material, []);
    groups.get(child.material).push(child);
  }
  for (const [material, list] of groups) {
    const into = bin();
    for (const panel of list) {
      panel.updateMatrix();
      const g = panel.geometry.index ? panel.geometry.toNonIndexed() : panel.geometry.clone();
      g.applyMatrix4(panel.matrix);
      into.position.push(...g.attributes.position.array);
      into.normal.push(...g.attributes.normal.array);
      into.uv.push(...g.attributes.uv.array);
      g.dispose();
      zone.remove(panel);
    }
    mesh(zone, into, material, 'ebonhawk-circles');
  }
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
  counted('hold', () => holdFittings(zone, H, screens.hold));
  // The storage compartment, the arms, the ramp passage.
  storage(area.storage.of);
  for (const side of [1, -1]) counted('arms', () => arm(zone, area.arms.of, screens.arms, side));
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
  joinPanels(zone);

  // The big round lamp over the table, its own so it can dip; the holo.
  const lampMat = basic(LAMPS.disc);
  const lampBin = bin();
  // The lamp is two white bands round a dark hub, a dark seam between them, as the frames show it.
  const hubBin = bin();
  const band = (r0, r1, into, y) => {
    for (let i = 0; i < 40; i += 1) {
      const [a, b] = [(i / 40) * TAU, ((i + 1) / 40) * TAU];
      tri(into, at(a, r0, y), at(b, r1, y), at(a, r1, y), [0, -1, 0]);
      tri(into, at(a, r0, y), at(b, r0, y), at(b, r1, y), [0, -1, 0]);
    }
  };
  band(LAMP.r * 0.34, LAMP.r * 0.64, lampBin, LAMP.y - 0.035);
  band(LAMP.r * 0.7, LAMP.r, lampBin, LAMP.y - 0.035);
  band(LAMP.r * 0.64, LAMP.r * 0.7, hubBin, LAMP.y - 0.03);
  band(0, LAMP.r * 0.34, hubBin, LAMP.y - 0.04);
  let projection = null;
  let halo = null;
  counted('hold', () => {
    mesh(zone, lampBin, lampMat, 'ebonhawk-hold-round-lamp');
    mesh(zone, hubBin, std('#2B3638', { rough: 0.6, metal: 0.4 }), 'ebonhawk-hold-lamp-hub');
    halo = glow(zone, LAMPS.disc, 2.6, CX, LAMP.y - 0.12, CZ, 0.32);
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
    ramp: lamp(LAMPS.white, 4.5, 5, 1.5, LAYOUT.lamps.ramp),
    hold: lamp(LAMPS.white, 9, 7.5, 1.4, LAYOUT.lamps.hold),
    table: lamp(LAMPS.holo, 3.2, 4.2, 1.7, LAYOUT.lamps.table),
    arm: lamp(LAMPS.white, 5, 6.5, 1.4, LAYOUT.lamps.arm),
  };
  zone.add(new THREE.HemisphereLight('#C9D6D2', '#2C302E', 0.5));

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

const WHITE = new THREE.Color(LAMPS.disc);
const OFF = new THREE.Color('#2A2C30');
const AMBER = new THREE.Color(LAMPS.amber);
const AMBER_DIM = new THREE.Color('#5A3A16');
const GREEN = new THREE.Color(LAMPS.green);
const RED = new THREE.Color(LAMPS.red);
const RED_DARK = new THREE.Color('#3A0E0A');
const smooth = (p) => p * p * (3 - 2 * p);
const TIPPED = new THREE.Matrix4().makeRotationX(ORBIT_TILT);

// The holo, `v` from the galaxy (0) to the system (1): the galaxy draws in to a point, the system
// blooms out of it, swelling past its size and settling.
function poseView(own, v) {
  const { map, system } = own.holo;
  const shrink = 1 - smooth(Math.min(1, v / 0.5));
  map.visible = false;                              // K1's table stands bare at rest (25-27): no galaxy map
  map.scale.setScalar(Math.max(0.01, shrink));
  const q = Math.max(0, (v - 0.5) / 0.5);
  system.visible = q > 0.01;
  system.scale.setScalar(Math.max(0.01, smooth(q) * (1 + 0.3 * Math.sin(P * q))));
  // The projection is out at rest: no cone and no lens glow until the table is worked.
  const on = v > 0.01;
  own.holo.cone.visible = on;
  own.holo.lens.visible = on;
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
  placeNames(h, spin);
  // The system's moons go round, their names over them; a body whose session waits on the owner
  // pulses red.
  for (const body of h.bodies) {
    if (body.ring) {
      const a = body.phase + t * body.speed;
      body.made.position.set(Math.cos(a) * body.ring, 0, Math.sin(a) * body.ring);
      const p = body.made.position.clone().applyMatrix4(TIPPED);
      body.tag.position.set(p.x, p.y + 0.09, p.z);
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
  h.coneMat.opacity = (0.3 + 0.25 * bloom) * flicker;
  h.halo.material.opacity = (0.7 + 0.3 * bloom) * flicker;

  // The lamps dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 0.9 ? Math.sin((P * since) / 0.9) * (0.75 + 0.25 * Math.sin(since * 40)) : 0;
  for (const name of ['hold', 'arm', 'ramp']) own.lamps[name].intensity = own.power[name] * (1 - 0.8 * dip);
  own.lamps.table.intensity = own.power.table * (1 + 0.8 * bloom) * flicker;
  own.lampMat.color.copy(WHITE).lerp(OFF, 0.8 * dip);
  own.halo.material.opacity = 0.32 * (1 - 0.85 * dip);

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
