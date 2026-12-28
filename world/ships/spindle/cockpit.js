// Spindle's cockpit: the flight deck under the canopy, up three steps from the vestibule at the head
// of the lift (design.md, "cockpit"; reference frames 25 to 32). The stair's three treads carry
// yellow nosing plates, with a yellow handrail up either side. On the deck the pilot's seat stands on
// its rails, a black shell with tan cushions, a black five-point harness, a headrest and a hand
// controller on the right armrest (32, 31); it slides back as the owner comes up to it and forward
// once they sit. Ahead of it the panel stands in three wings (28): the centre a dark bezel of three
// glass screens (29), the catalogue, the sessions and the five platter gauges VOL I to V; the side
// wings turned in toward the seat, with labelled groups of toggles (PLATTERS, CORE, LIFT, ENGINES),
// drum counters, an attitude ball in a square frame on each (27), the DEPART handle and the HOME
// button; a yellow grab bar along the top (27). Overhead, under the canopy's thin middle hoop, a
// panel of breakers, switches and lamps (25, 26). The canopy is seen from inside as framed panes
// (30), tinted, each a window on what lies outside. At starboard the archivist's jump seat faces
// the wall and a small station of its own: a screen on an arm and a lit keypad (26, 31). The walls
// are cream lining with ribs, cable runs, a lamp line, side consoles and green and blue lamps.
//
// Everything is in the room's coordinates (plan.js). The many small parts are built in kit.js's
// shared materials and joined zone by zone; the panel faces are one picture (the atlas), the
// screens another; the toggles, handles and buttons that move are one mesh and the lamps that light
// another, each part of them moved or lit where it lies, so the whole cockpit draws in a couple of
// dozen calls.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       the cockpit; the foot of the stair, from the vestibule
//   build({ zones, parts })  builds into zones.cockpit and returns what idle moves
//   controls                 the two seats, take off, home, the sessions, reply, the lift, the
//                            four toggle groups and the cabin lamps
//   idle(t, own, drive, all)
//   cockpit(g, m, parts)     nothing outside
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { wear, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, cube, block, rod, quad, plate, square, hitBox, lamp, unit, floor, lining, hash, COLOURS, LAMPS, INK, FACE, VOLUMES } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, HELM, JUMP, CF, F, AXIS, LINING, CANOPY_TOP, GROW, HULL, MONITOR, halfAt } from './plan.js';
import { levels, nudge, pulse, shine, SECONDS as JUMP_SECONDS } from './flight.js';

export const AREAS = PLAN_AREAS.cockpit;
export const DOORWAYS = PLAN_DOORWAYS.cockpit;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const round = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const there = (p) => Math.sin(Math.PI * clamp(p));
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measurements
///////////////

const S = LAYOUT.stair;
const C = HULL.canopy;
const J = LAYOUT.jump;
// The canopy from inside: a half ellipse rx across and ry high over its springline cy, as the hull's
// blister has it, glazed from z0 to z1, its middle hoop at `hoop`; its opaque fairing runs aft from
// z0 to `fair`, over the stair.
const SPRING = round(GROW * (HULL.top - 0.3 - HULL.pad.sill));
const CANOPY = {
  rx: round(C.half * GROW),
  cy: SPRING,
  ry: round(CANOPY_TOP - SPRING),
  fair: round(C.z0 * GROW),
  z0: round(C.glass * GROW),
  hoop: round(C.hoop * GROW),
  z1: round(C.z1 * GROW),
};
const SKIN = 1.7;                                   // the spine's skin round the axis: the windscreen's foot
const MULLION = 0.33;                               // the windscreen's two mullions, either side of the middle
const ellipse = (phi, k = 1) => [CANOPY.rx * k * Math.sin(phi), CANOPY.cy + CANOPY.ry * k * Math.cos(phi)];
const inwardOf = (phi) => unit([-Math.sin(phi) / CANOPY.rx, -Math.cos(phi) / CANOPY.ry, 0]);

// The panel: the centre wing's face leaned back LEAN about its middle at MONITOR, where the
// sessions screen sits; the side wings hinged on its edges and turned in TURN toward the seat.
const LEAN = 32 * DEG;
const TURN = 30 * DEG;
const PANEL = { half: 0.37, wing: 0.4, low: -0.45, wingLow: -0.3, high: 0.17 };
const UP = [0, Math.cos(LEAN), Math.sin(LEAN)];     // up the centre face
const OUT = [0, Math.sin(LEAN), -Math.cos(LEAN)];   // out of it, toward the seat
const GLARE = CANOPY.z1;                            // the glare shield runs forward to the windscreen

// The pilot's seat: its home under the eye, how far back it slides, how near the owner comes before
// it does, and the rails it runs on.
const SEAT = { z: HELM.eye[2], back: 0.3, near: 1.2, rails: [11.2, 12.35] };

// The side consoles along the walls under the canopy, their tops sloping up to the lining.
const CONSOLE = { inner: 0.78, low: round(CF + 0.53), high: round(CF + 0.63), port: [9.6, CANOPY.z1], starboard: [10.65, CANOPY.z1] };

// The overhead panel, hung from the crown just aft of the hoop, its face turned down and aft.
const OVERHEAD = { at: [0, 9.0, round(CANOPY.hoop - 0.18)], w: 0.5, h: 0.42, tilt: 20 * DEG };

// The archivist's worktop at starboard, its front a little in from the station's screen.
const WORKTOP = round(CF + 0.72);

///////////////
// Faces: flat pieces of the panel and consoles, each drawn on the atlas
///////////////

const ATLAS = { w: 2048, h: 1024 };
const SCREENS = { w: 1024, h: 512 };
const REGION = {
  catalogue: { x: 0, y: 0, w: 336, h: 260 },
  sessions: { x: 344, y: 0, w: 336, h: 260 },
  gauges: { x: 688, y: 0, w: 336, h: 260 },
  index: { x: 0, y: 268, w: 336, h: 210 },
  drumPort: { x: 344, y: 268, w: 208, h: 58 },
  drumStarboard: { x: 344, y: 334, w: 208, h: 58 },
};

// A face: its corner `origin`, `a` along it to the viewer's right, `u` up it, `n` out of it toward
// the viewer; w by h metres, drawn on the atlas at [x, y] at ppm pixels a metre.
function face(origin, a, u, w, h, at) {
  return { origin, a: unit(a), u: unit(u), n: unit(cross(a, u)), w, h, at };
}
const on = (f, s, v, d = 0) => [0, 1, 2].map((i) => f.origin[i] + s * f.a[i] + v * f.u[i] + d * f.n[i]);
// A piece of a face, s0 to s1 along it and v0 to v1 up it, `d` out of it, mapped by `uv(s, v)`.
function sheet(into, f, s0, v0, s1, v1, d, uv) {
  quad(into, [on(f, s0, v0, d), on(f, s1, v0, d), on(f, s1, v1, d), on(f, s0, v1, d)], f.n, [uv(s0, v0), uv(s1, v0), uv(s1, v1), uv(s0, v1)]);
}
const onAtlas = (f) => (s, v) => [(f.at.x + s * f.at.ppm) / ATLAS.w, 1 - (f.at.y + (f.h - v) * f.at.ppm) / ATLAS.h];
const onScreens = (r, s0, v0, s1, v1) => (s, v) => [(r.x + ((s - s0) / (s1 - s0)) * r.w) / SCREENS.w, 1 - (r.y + (1 - (v - v0) / (v1 - v0)) * r.h) / SCREENS.h];
const unlit = () => [0, 0];

const outPort = add([Math.cos(TURN), 0, 0], OUT, Math.sin(TURN));
const outStarboard = add([-Math.cos(TURN), 0, 0], OUT, Math.sin(TURN));
const centre = face(add(add(MONITOR, [PANEL.half, 0, 0]), UP, PANEL.low), [-1, 0, 0], UP, PANEL.half * 2, PANEL.high - PANEL.low, { x: 0, y: 0, ppm: 1000 });
const portWing = face(add(add(add(MONITOR, [PANEL.half, 0, 0]), UP, PANEL.wingLow), outPort, PANEL.wing), outPort.map((x) => -x), UP, PANEL.wing, PANEL.high - PANEL.wingLow, { x: 750, y: 0, ppm: 1000 });
const starboardWing = face(add(add(MONITOR, [-PANEL.half, 0, 0]), UP, PANEL.wingLow), outStarboard, UP, PANEL.wing, PANEL.high - PANEL.wingLow, { x: 1160, y: 0, ppm: 1000 });
const overheadUp = [0, Math.sin(OVERHEAD.tilt), -Math.cos(OVERHEAD.tilt)];
const overhead = face(add(add(OVERHEAD.at, [1, 0, 0], OVERHEAD.w / 2), overheadUp, -OVERHEAD.h / 2), [-1, 0, 0], overheadUp, OVERHEAD.w, OVERHEAD.h, { x: 1570, y: 0, ppm: 900 });
const slope = (side) => [side * (halfAt(CONSOLE.high) - CONSOLE.inner), CONSOLE.high - CONSOLE.low, 0];
const consoleDeep = round(Math.hypot(...slope(1)));
const portConsole = face([CONSOLE.inner, CONSOLE.low, CONSOLE.port[0]], [0, 0, 1], slope(1), CONSOLE.port[1] - CONSOLE.port[0], consoleDeep, { x: 0, y: 640, ppm: 380 });
const starboardConsole = face([-CONSOLE.inner, CONSOLE.low, CONSOLE.starboard[1]], [0, 0, -1], slope(-1), CONSOLE.starboard[1] - CONSOLE.starboard[0], consoleDeep, { x: 0, y: 820, ppm: 380 });
// The archivist's keypad on the worktop, leaned up toward the wall; the screen on its arm in front
// of the side glass, facing the jump seat.
const keypad = face([J.station + 0.1, WORKTOP + 0.02, J.z[1] + 0.03], [0, 0, -1], [-Math.cos(12 * DEG), Math.sin(12 * DEG), 0], 0.3, 0.14, { x: 1570, y: 420, ppm: 1000 });
const stationScreen = face([J.station, round(JUMP.eye[1] - 0.17), round(JUMP.eye[2] + 0.16)], [0, 0, -1], [-Math.sin(10 * DEG), Math.cos(10 * DEG), 0], 0.32, 0.2, null);
// The placards on the stair's cheeks, facing the vestibule.
const PLACARDS = { step: { x: 1300, y: 640, w: 300, h: 80, m: [0.3, 0.08] }, warn: { x: 1300, y: 730, w: 220, h: 70, m: [0.22, 0.07] }, name: { x: 1620, y: 640, w: 300, h: 60, m: [0.3, 0.06] } };

///////////////
// What lies on the faces, in metres along and up each
///////////////

// Each wing: its attitude ball, its drum counter, its toggle groups (one toggle to each key, the
// group's lamps over them), and what else stands on it; `split` is where its upper grey panel meets
// its lower. s runs to the viewer's right.
const WINGS = {
  port: {
    split: 0.305,
    ball: { s: 0.095, v: 0.385 },
    drum: { s0: 0.2, s1: 0.33, v0: 0.395, v1: 0.429, title: 'CORE  %', region: 'drumPort' },
    dial: { s: 0.235, v: 0.345, r: 0.024, title: 'SHEATH' },
    groups: [
      { id: 'core', title: 'CORE', s0: 0.17, s1: 0.38, v: 0.225, keys: ['SHEATH', 'CAGE', 'PULSE'] },
      { id: 'platters', title: 'PLATTERS', s0: 0.02, s1: 0.38, v: 0.09, keys: VOLUMES },
    ],
    guard: { s: 0.08, v: 0.225, title: 'JUMP ARM' },
  },
  starboard: {
    split: 0.305,
    ball: { s: 0.305, v: 0.385 },
    drum: { s0: 0.03, s1: 0.15, v0: 0.264, v1: 0.292, title: 'PAD  M', side: true, region: 'drumStarboard' },
    depart: { s: 0.075, v: 0.39 },
    home: { s: 0.185, v: 0.39 },
    groups: [
      { id: 'lift', title: 'LIFT', s0: 0.02, s1: 0.38, v: 0.185, keys: ['PAD', 'THREADS', 'FLOOD'], lever: { s: 0.3, title: 'LOWER  RAISE' } },
      { id: 'engines', title: 'ENGINES', s0: 0.02, s1: 0.38, v: 0.06, keys: ['CTR', 'PORT', 'STBD'] },
    ],
    guard: { s: 0.3, v: 0.065, title: 'BURN ARM' },
  },
};
const PITCH = 0.062;                                // toggles in a group, centre to centre
const keyAt = (g, k) => g.s0 + 0.045 + k * PITCH;
const BOX = { up: 0.068, down: 0.042 };            // a group's outline over and under its toggles
// The centre face: the three screens in their bezel with their soft keys, the nameplate over them,
// the caution lamps, two gauges and a row of switches below.
const SCREEN_ROW = { v0: 0.365, v1: 0.535, w: 0.22, at: [0.135, 0.37, 0.605], names: ['catalogue', 'sessions', 'gauges'] };
const SOFT = { v: 0.316, keys: [['PAGE', 'FIND', 'VOL', 'MARK'], ['LIST', 'REPLY', 'NEXT', 'OPEN'], ['I-V', 'SPIN', 'CORE', 'HOLD']] };
const softAt = (i, j) => SCREEN_ROW.at[i] - SCREEN_ROW.w / 2 + 0.03 + j * 0.0533;
const CAUTION = { s0: 0.25, v0: 0.185, cols: 6, w: 0.038, h: 0.022, step: 0.042, words: ['MASTER', 'CORE T', 'SHEATH', 'BUS A', 'BUS B', 'O2', 'LIFT', 'PAD', 'DOORS', 'ENG', 'JUMP', 'COMMS'] };
const cautionAt = (i) => [CAUTION.s0 + (i % CAUTION.cols) * CAUTION.step, CAUTION.v0 + (1 - Math.floor(i / CAUTION.cols)) * CAUTION.step];
const ROW = { v: 0.085, s: [0.06, 0.11, 0.16, 0.21, 0.53, 0.58, 0.63, 0.68], words: ['BUS A', 'BUS B', 'INV 1', 'INV 2', 'FANS', 'HEAT', 'GLARE', 'NAV'] };
// The overhead: three rows of breakers, a row of switches, two rows of lamps.
const BREAKERS = { v: [0.06, 0.105, 0.15], s0: 0.12, n: 9, step: 0.038 };
const SWITCHES = { v: 0.245, s: [0.07, 0.15, 0.23, 0.31, 0.39, 0.45], words: ['CABIN LAMPS', 'CANOPY HEAT', 'VENT', 'FANS', 'STROBE', 'NAV'] };
const ANNUNCIATORS = { v: 0.335, s0: 0.08, n: 6, step: 0.062 };
// The archivist's keypad.
const KEYS = { cols: 4, rows: 3, s0: 0.05, v0: 0.022, step: [0.052, 0.03], words: ['VOL I', 'VOL II', 'VOL III', 'VOL IV', 'VOL V', 'READ', 'SEEK', 'MARK', 'INDEX', 'PAGE', 'CLEAR', 'ENTER'] };
const keyOf = (i) => [KEYS.s0 + (i % KEYS.cols) * KEYS.step[0], KEYS.v0 + (KEYS.rows - 1 - Math.floor(i / KEYS.cols)) * KEYS.step[1]];
// The side consoles' bays: a title and the legends under its dials.
const BAYS = {
  port: [['COMMS', ['VHF', 'S-BAND', 'INTERCOM']], ['NAV', ['STAR TRK', 'IMU', 'RANGE']], ['CABIN AIR', ['FAN 1', 'FAN 2', 'TEMP']], ['BUS A', ['MAIN', 'AUX', 'BATT']], ['STOWAGE', ['LOCKS', 'LAMPS', 'NETS']]],
  starboard: [['READERS', ['I', 'II', 'III', 'IV', 'V']], ['POWER', ['CORE', 'SHEATH', 'CAGE']], ['LOGS', ['RECORD', 'MARK', 'DUMP']]],
};

///////////////
// Heaps that move or light
///////////////

// A heap whose corners carry colours, and the parts of it that turn, slide or change colour as the
// ship runs: each part keeps the run of corners it was built in, so it is moved or lit in place and
// the heap still draws in one call.
function rig() {
  return { heap: { position: [], normal: [], uv: [], color: [] }, items: [], mesh: null, base: null };
}
function part(r, colour, make, motion = {}) {
  const from = r.heap.position.length / 3;
  make(r.heap);
  const to = r.heap.position.length / 3;
  const c = new THREE.Color(colour);
  for (let i = from; i < to; i += 1) r.heap.color.push(c.r, c.g, c.b);
  const item = { from, to, colour: c, amount: 0, ...motion };
  r.items.push(item);
  return item;
}
function rigMesh(parent, r, material, name) {
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const attribute = new THREE.Float32BufferAttribute(r.heap[key], size);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(key, attribute);
  }
  geometry.computeBoundingSphere();
  r.base = { position: Float32Array.from(r.heap.position), normal: Float32Array.from(r.heap.normal) };
  r.heap = null;
  r.mesh = new THREE.Mesh(geometry, material);
  r.mesh.name = name;
  parent.add(r.mesh);
  return r.mesh;
}
const TURNING = new THREE.Matrix4();
const SPOT = new THREE.Vector3();
const ABOUT = new THREE.Vector3();
// A part turned `amount` radians about its axis through its pivot, or slid `amount` metres along
// its way.
function pose(r, item, amount) {
  if (!r?.mesh || !item || item.from === undefined || item.amount === amount) return;
  item.amount = amount;
  const position = r.mesh.geometry.attributes.position;
  const normal = r.mesh.geometry.attributes.normal;
  const { pivot, axis, way } = item;
  if (axis) TURNING.makeRotationAxis(ABOUT.set(...axis), amount);
  for (let i = item.from; i < item.to; i += 1) {
    const [x, y, z] = [r.base.position[i * 3], r.base.position[i * 3 + 1], r.base.position[i * 3 + 2]];
    if (axis) {
      SPOT.set(x - pivot[0], y - pivot[1], z - pivot[2]).applyMatrix4(TURNING);
      position.setXYZ(i, SPOT.x + pivot[0], SPOT.y + pivot[1], SPOT.z + pivot[2]);
      SPOT.set(r.base.normal[i * 3], r.base.normal[i * 3 + 1], r.base.normal[i * 3 + 2]).applyMatrix4(TURNING);
      normal.setXYZ(i, SPOT.x, SPOT.y, SPOT.z);
    } else if (way) {
      position.setXYZ(i, x + way[0] * amount, y + way[1] * amount, z + way[2] * amount);
    }
  }
  position.needsUpdate = true;
  normal.needsUpdate = true;
}
// A part lit in a colour, at a brightness k.
const LIT = new THREE.Color();
function shade(r, item, colour, k = 1) {
  if (!r?.mesh || !item) return;
  LIT.set(colour).multiplyScalar(k);
  const key = LIT.getHex();
  if (item.shown === key) return;
  item.shown = key;
  const attribute = r.mesh.geometry.attributes.color;
  for (let i = item.from; i < item.to; i += 1) attribute.setXYZ(i, LIT.r, LIT.g, LIT.b);
  attribute.needsUpdate = true;
}

///////////////
// Finishes
///////////////

// What this file's own materials are made of, as kit.js has the shared ones: a photographed grain
// over the colour the corners carry.
const KEPT = { ship: 'spindle', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0, relief: 0.12, spread: 0.12, dirt: '#2E2A26' };
const MOULDED = { set: 'plastic', setScale: 0.5, setStrength: [1.2, 2, 1.4], mirror: 0.25 };
const TURNED = { set: 'metal', setScale: 0.2, setStrength: [0.8, 1, 1.2], mirror: 0.5, relief: 0 };
const HIDE = { set: 'leather', setScale: 0.22, setStrength: [0.6, 1.6, 1.5], mirror: 0.25, relief: 0 };
const WOVEN = { set: 'canvas', setScale: 0.15, setStrength: [0.6, 0.8, 0.8], relief: 0 };
const CLOTH = { set: 'suede', setScale: 0.45, setStrength: [0.2, 0.2, 0.4], relief: 0 };
const made = (look, how) => wear(new THREE.MeshStandardMaterial({ vertexColors: true, ...look }), { ...KEPT, ...how });
function solid(colour, rough, how) {
  const material = std(colour, { rough });
  material.flatShading = false;
  return wear(material, { ...KEPT, ...how });
}

///////////////
// Shapes
///////////////

// A flat piece in the plane z from its [x, y] corners, facing toward +z (1) or -z (-1).
function flat(into, points, z, toward) {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[2] * toward >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, toward);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// A band laid along a curve of [x, y] points at z, its edges rolled: its face `proud` in from the curve toward
// `inward(i)`, and its two sides, `deep` along z.
function band(into, points, inward, z, deep, proud) {
  const r = Math.min(deep, proud) * 0.4;
  // The band's section from its aft side round to its fore: how far along z, how far proud, and the
  // way it faces there.
  const section = [[-deep / 2, 0, -1, 0]];
  for (const s of [-1, 1]) {
    for (let k = 0; k <= 2; k += 1) {
      const a = (s < 0 ? k : 2 - k) * (Math.PI / 4);
      section.push([s * (deep / 2 - r + r * Math.cos(a)), proud - r + r * Math.sin(a), s * Math.cos(a), Math.sin(a)]);
    }
  }
  section.push([deep / 2, 0, 1, 0]);
  const at = (i, [dz, out]) => [points[i][0] + inward(i)[0] * out, points[i][1] + inward(i)[1] * out, z + dz];
  const lit = (i, [, , nz, up]) => [inward(i)[0] * up, inward(i)[1] * up, nz];
  for (let i = 0; i < points.length - 1; i += 1) {
    for (let k = 0; k < section.length - 1; k += 1) {
      const ends = [[i, section[k]], [i + 1, section[k]], [i + 1, section[k + 1]], [i, section[k + 1]]];
      curved(into, ends.map((end) => at(...end)), ends.map((end) => lit(...end)));
    }
  }
}

// One piece through four corners, each with the normal it is lit by there.
function curved(into, corners, normals) {
  const n = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
  const m = cross(sub(corners[2], corners[0]), sub(corners[3], corners[0]));
  const sum = normals.reduce((all, one) => add(all, one), [0, 0, 0]);
  const out = [0, 1, 2].reduce((all, d) => all + (n[d] + m[d]) * sum[d], 0) >= 0;
  for (const k of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0, 0);
  }
}

// A geometry laid in a heap about `c`, its x, y and z along the three axes.
function lay(into, geometry, c, axes) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const frame = axes.map(unit);
  const turn = (a, i) => [0, 1, 2].map((d) => a[i] * frame[0][d] + a[i + 1] * frame[1][d] + a[i + 2] * frame[2][d]);
  const [p, n] = [g.attributes.position.array, g.attributes.normal.array];
  for (let i = 0; i < p.length; i += 3) {
    into.position.push(...add(c, turn(p, i)));
    into.normal.push(...turn(n, i));
    into.uv.push(0, 0);
  }
}

// A box as kit.js block(), its edges and corners rolled to `radius`.
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const soft = (into, c, axes, half, radius, steps = 2) => lay(into, roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps), c, axes);

// An upholstered pad on what it is fixed to: its axes across, along and out of it, full in the
// middle and drawn down at its edges, with `channels` stitched across it.
function pad(into, c, axes, half, { channels = 1, across = 10 } = {}) {
  const along = channels > 1 ? channels * 6 : 10;
  const ease = (x) => Math.sin((Math.PI / 2) * x);
  const at = (i, j) => {
    const u = ease((2 * i) / across - 1);
    const y = (2 * j) / along - 1;
    const v = ease(y);
    let full = ((1 - u ** 8) * (1 - v ** 8)) ** 0.4;
    if (channels > 1) full *= 1 - 0.45 * Math.abs(Math.cos((Math.PI * channels * (v + 1)) / 2)) ** 8;
    return [u * half[0] * (1 - 0.05 * v ** 6), v * half[1] * (1 - 0.05 * u ** 6), half[2] * (2 * full - 1)];
  };
  const position = [];
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      position.push(...a, ...b, ...d, ...a, ...d, ...e);
    }
  }
  lay(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)), 1.3), c, axes);
}

// A tube bent along a run of points, its corners turned over `bend` metres and its ends domed, or
// `closed` into a loop. Its radius may change along it: a function of how far along, 0 to 1.
function tube(into, points, radius, { sides = 12, bend = 0.03, turns = 4, closed = false } = {}) {
  const count = points.length;
  const path = [];
  points.forEach((p, i) => {
    if (!turns || (!closed && (i === 0 || i === count - 1))) {
      path.push(p);
      return;
    }
    const [from, to] = [sub(p, points[(i + count - 1) % count]), sub(points[(i + 1) % count], p)];
    const d = Math.min(bend, Math.hypot(...from) * 0.45, Math.hypot(...to) * 0.45);
    const [a, b] = [add(p, unit(from), -d), add(p, unit(to), d)];
    for (let k = 0; k <= turns; k += 1) {
      const q = k / turns;
      path.push([0, 1, 2].map((x) => (1 - q) ** 2 * a[x] + 2 * q * (1 - q) * p[x] + q * q * b[x]));
    }
  });
  if (closed) path.push(path[0]);
  const last = path.length - 1;
  const wide = typeof radius === 'function' ? radius : () => radius;
  const rings = [];
  let side = null;
  path.forEach((p, i) => {
    const ahead = path[i < last ? i + 1 : closed ? 1 : i];
    const behind = path[i > 0 ? i - 1 : closed ? last - 1 : i];
    const way = unit(sub(ahead, behind));
    side ??= cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    side = unit(add(side, way, -(side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
    const up = cross(side, way);
    const r = wide(i / last);
    const ring = (lean) => rings.push(Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * TAU;
      const n = add(add([0, 0, 0], side, Math.cos(a) * Math.cos(lean)), up, Math.sin(a) * Math.cos(lean));
      return [add(add(p, n, r), way, r * Math.sin(lean)), add(n, way, Math.sin(lean))];
    }));
    if (!closed && i === 0) for (const k of [-3, -2, -1]) ring((k * Math.PI) / 6);
    ring(0);
    if (!closed && i === last) for (const k of [1, 2, 3]) ring((k * Math.PI) / 6);
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const four = [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]];
      curved(into, four.map(([p]) => p), four.map(([, n]) => n));
    }
  }
}

// A moulded edge round a piece of a face, and a turned rim round one of its dials.
const frame = (into, f, s0, v0, s1, v1, r, d = 0, bend = 0.012) => tube(into, [on(f, s0, v0, d), on(f, s1, v0, d), on(f, s1, v1, d), on(f, s0, v1, d)], r, { sides: 6, bend, turns: 3, closed: true });
const rim = (into, f, s, v, r, thick = 0.005) => lay(into, new THREE.TorusGeometry(r, thick, 5, 32), on(f, s, v, 0.001), [f.a, f.u, f.n]);

// A flat strap from a to b, `wide` across and `thick`, lying on a surface whose outward is `up`.
function strap(into, a, b, wide, thick, up) {
  const along = unit(sub(b, a));
  const across = unit(cross(up, along));
  const out = cross(along, across);
  block(into, mid(a, b), [across, out, along], [wide / 2, thick / 2, Math.hypot(...sub(b, a)) / 2]);
}

// A round cap of radius r at c, facing `n`.
function cap(into, c, n, r, sides = 8) {
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(side, n);
  const ring = (k) => add(add(c, side, r * Math.cos((k / sides) * TAU)), up, r * Math.sin((k / sides) * TAU));
  for (let k = 0; k < sides; k += 1) quad(into, [c, ring(k), ring(k + 1), c], n);
}

// A knob: a short round boss on a face, capped.
function knob(into, f, s, v, r, long, sides = 8) {
  rod(into, on(f, s, v, 0), on(f, s, v, long), r, sides);
  cap(into, on(f, s, v, long), f.n, r, sides);
}

// A toggle's bat, built standing straight out of its face at [s, v] and turned about the face's `a`
// axis: to UPWARD it stands up, to -UPWARD down. `rest` is how it stands until thrown.
const UPWARD = -0.5;
function bat(r, f, s, v, rest = UPWARD, colour = '#D9DDE0') {
  const pivot = on(f, s, v, 0.004);
  return part(r, colour, (into) => {
    rod(into, pivot, add(pivot, f.n, 0.021), 0.0024, 8);
    tube(into, [add(pivot, f.n, 0.02), add(pivot, f.n, 0.0235)], 0.0038, { sides: 8 });
  }, { pivot, axis: f.a, rest });
}

///////////////
// The atlas
///////////////

// A face's part of the atlas, drawn in its own pixels: P(s, v) is where a point of it falls.
function region(pen, f, draw) {
  const k = f.at.ppm;
  pen.save();
  pen.translate(f.at.x, f.at.y);
  pen.beginPath();
  pen.rect(0, 0, f.w * k, f.h * k);
  pen.clip();
  draw(k, (s, v) => [s * k, (f.h - v) * k]);
  pen.restore();
}
function cream(pen, w, h) {
  pen.fillStyle = COLOURS.surround;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 110, 90, 0.08)';
  for (let i = 0; i < 90; i += 1) pen.fillRect(hash(i * 3.1) * w, hash(i * 7.7) * h, 2, 2);
}
function screw(pen, x, y, r) {
  pen.fillStyle = '#B9BEC2';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#5A6066';
  pen.lineWidth = Math.max(1, r * 0.35);
  pen.beginPath();
  pen.moveTo(x - r * 0.7, y);
  pen.lineTo(x + r * 0.7, y);
  pen.stroke();
}
// A grey switch panel with a darker edge and a screw in each corner.
function grey(pen, x, y, w, h, k) {
  const fill = pen.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#8A9198');
  fill.addColorStop(1, '#737A81');
  pen.fillStyle = fill;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#4E555C';
  pen.lineWidth = Math.max(1.5, 0.0018 * k);
  pen.strokeRect(x, y, w, h);
  const e = 0.007 * k;
  for (const [sx, sy] of [[x + e, y + e], [x + w - e, y + e], [x + e, y + h - e], [x + w - e, y + h - e]]) screw(pen, sx, sy, 0.0032 * k);
}
// Lettering that keeps inside `room` pixels.
function word(pen, words, x, y, size, room, { color = '#F1F0EA', align = 'center', weight = 700 } = {}) {
  text(pen, words, x, y, { font: fitFont(pen, words, room, Math.round(size), FACE, weight, 1), color, align, base: 'middle', track: '1px' });
}
// A group's outline: a white line round it, broken at the top for its title.
function group(pen, x, y, w, h, title, k) {
  const size = 0.0115 * k;
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  const gap = Math.min(w - 0.02 * k, pen.measureText(title).width + 0.014 * k);
  pen.strokeStyle = '#ECEDE8';
  pen.lineWidth = Math.max(1.5, 0.0014 * k);
  pen.beginPath();
  pen.moveTo(x + w / 2 - gap / 2, y);
  pen.lineTo(x, y);
  pen.lineTo(x, y + h);
  pen.lineTo(x + w, y + h);
  pen.lineTo(x + w, y);
  pen.lineTo(x + w / 2 + gap / 2, y);
  pen.stroke();
  word(pen, title, x + w / 2, y, size, gap - 0.004 * k);
}
// A placard with lettering, a line or two.
function placard(pen, x, y, w, h, lines, { paper = '#1C1E21', ink = '#F1F0EA' } = {}) {
  pen.fillStyle = paper;
  pen.fillRect(x, y, w, h);
  lines.forEach((line, i) => word(pen, line, x + w / 2, y + (h / lines.length) * (i + 0.52), (h / lines.length) * 0.6, w * 0.9, { color: ink }));
}
// Yellow and black hatching round a grey well.
function stripes(pen, x, y, w, h, k) {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.fillStyle = '#E7B416';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#1C1E21';
  const step = 0.012 * k;
  for (let t = -h; t < w + h; t += step * 2) {
    pen.beginPath();
    pen.moveTo(x + t, y + h);
    pen.lineTo(x + t + step, y + h);
    pen.lineTo(x + t + step + h, y);
    pen.lineTo(x + t + h, y);
    pen.fill();
  }
  pen.restore();
  const inset = 0.008 * k;
  pen.fillStyle = '#5E656C';
  pen.fillRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset);
}
function velcro(pen, x, y, k) {
  pen.fillStyle = COLOURS.velcro;
  pen.fillRect(x, y, 0.022 * k, 0.022 * k);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  pen.lineWidth = 1;
  pen.strokeRect(x, y, 0.022 * k, 0.022 * k);
}
// A round gauge: white ticks on black, a needle at `at` (0 to 1), its name under it.
function dial(pen, x, y, r, at, title, k) {
  pen.fillStyle = '#2B2F35';
  pen.beginPath();
  pen.arc(x, y, r * 1.18, 0, TAU);
  pen.fill();
  pen.fillStyle = '#0C0E10';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#E8E8E0';
  pen.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 ? 0.78 : 0.66;
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * inner, y + Math.sin(a) * r * inner);
    pen.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    pen.stroke();
  }
  const a = Math.PI * 0.75 + at * Math.PI * 1.5;
  pen.strokeStyle = '#F2C230';
  pen.lineWidth = Math.max(1.5, r * 0.08);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
  pen.stroke();
  if (title) word(pen, title, x, y + r * 1.6, 0.0092 * k, r * 3.4);
}
// The square frame an attitude ball sits in, its octagonal bezel and its scales.
function ballFrame(pen, x, y, size, k) {
  pen.fillStyle = '#3A3F45';
  pen.fillRect(x - size / 2, y - size / 2, size, size);
  pen.fillStyle = '#16191C';
  pen.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8;
    pen.lineTo(x + Math.cos(a) * size * 0.47, y + Math.sin(a) * size * 0.47);
  }
  pen.closePath();
  pen.fill();
  pen.strokeStyle = '#E8E8E0';
  pen.lineWidth = Math.max(1, 0.0012 * k);
  for (let i = -4; i <= 4; i += 1) {
    const t = x + i * size * 0.08;
    pen.beginPath();
    pen.moveTo(t, y - size * 0.47);
    pen.lineTo(t, y - size * (i % 2 ? 0.43 : 0.4));
    pen.moveTo(t, y + size * 0.47);
    pen.lineTo(t, y + size * (i % 2 ? 0.43 : 0.4));
    pen.stroke();
  }
}
// The drum counter's dark well and its name, over it or beside it.
function drumWell(pen, P, d, k) {
  const [x0, y0] = P(d.s0, d.v1);
  const [x1, y1] = P(d.s1, d.v0);
  const e = 0.004 * k;
  pen.fillStyle = '#16191C';
  pen.fillRect(x0 - e, y0 - e, x1 - x0 + 2 * e, y1 - y0 + 2 * e);
  if (d.side) word(pen, d.title, x1 + 0.012 * k, (y0 + y1) / 2, 0.0105 * k, 0.09 * k, { align: 'left' });
  else word(pen, d.title, (x0 + x1) / 2, y0 - 0.012 * k, 0.0098 * k, x1 - x0);
}

// A wing: cream, a grey panel above the split and one below, the ball's frame, the drum's well,
// the groups with their legends, the guarded switch and the wells of the handles.
function wingFace(pen, f, layout) {
  region(pen, f, (k, P) => {
    const [w, h] = [f.w * k, f.h * k];
    cream(pen, w, h);
    const [, split] = P(0, layout.split);
    grey(pen, 0.008 * k, 0.008 * k, w - 0.016 * k, split - 0.012 * k, k);
    grey(pen, 0.008 * k, split, w - 0.016 * k, h - split - 0.008 * k, k);
    const [bx, by] = P(layout.ball.s, layout.ball.v);
    ballFrame(pen, bx, by, 0.13 * k, k);
    drumWell(pen, P, layout.drum, k);
    if (layout.dial) {
      const [dx, dy] = P(layout.dial.s, layout.dial.v);
      dial(pen, dx, dy, layout.dial.r * k, 0.42, layout.dial.title, k);
    }
    for (const g of layout.groups) {
      const [x0, y0] = P(g.s0, g.v + BOX.up);
      const [x1, y1] = P(g.s1, g.v - BOX.down);
      group(pen, x0, y0, x1 - x0, y1 - y0, g.title, k);
      g.keys.forEach((key, i) => {
        const [x, y] = P(keyAt(g, i), g.v);
        pen.fillStyle = '#5C636A';
        pen.beginPath();
        pen.arc(x, y, 0.0075 * k, 0, TAU);
        pen.fill();
        word(pen, 'ON', x + 0.016 * k, y - 0.012 * k, 0.0066 * k, 0.02 * k, { color: '#D8DADB' });
        word(pen, key, x, y + 0.027 * k, 0.0098 * k, PITCH * 0.95 * k);
      });
      if (g.lever) {
        const [x, y] = P(g.lever.s, g.v);
        stripes(pen, x - 0.035 * k, y - 0.028 * k, 0.07 * k, 0.05 * k, k);
        word(pen, g.lever.title, x, y + 0.033 * k, 0.0088 * k, 0.09 * k);
      }
    }
    if (layout.guard) {
      const [x, y] = P(layout.guard.s, layout.guard.v);
      stripes(pen, x - 0.03 * k, y - 0.03 * k, 0.06 * k, 0.05 * k, k);
      word(pen, layout.guard.title, x, y + 0.03 * k, 0.0088 * k, 0.09 * k);
    }
    for (const [name, title, ink] of [['depart', 'DEPART', '#FFE08A'], ['home', 'HOME', '#B9FFD6']]) {
      const at = layout[name];
      if (!at) continue;
      const [x, y] = P(at.s, at.v);
      const half = (name === 'depart' ? 0.05 : 0.038) * k;
      stripes(pen, x - half, y - half, half * 2, half * 2, k);
      word(pen, title, x, y + half + 0.011 * k, 0.0108 * k, 0.1 * k, { color: ink });
    }
    velcro(pen, w - 0.034 * k, h - 0.03 * k, k);
  });
}

// The centre face: the bezel round the three screens, their titles and soft keys, the nameplate,
// the caution lamps' legends, two gauges and the switch row below.
function centreFace(pen, f) {
  region(pen, f, (k, P) => {
    const [w, h] = [f.w * k, f.h * k];
    cream(pen, w, h);
    const [, lowTop] = P(0, 0.285);
    grey(pen, 0.01 * k, lowTop, w - 0.02 * k, h - lowTop - 0.008 * k, k);
    const [, b0] = P(0, 0.572);
    const [, b1] = P(0, 0.292);
    pen.fillStyle = '#15181C';
    pen.fillRect(0.006 * k, b0, w - 0.012 * k, b1 - b0);
    pen.strokeStyle = '#3B4148';
    pen.lineWidth = 0.003 * k;
    pen.strokeRect(0.006 * k, b0, w - 0.012 * k, b1 - b0);
    const titles = ['CATALOGUE', 'SESSIONS', 'PLATTERS  VOL I-V'];
    SCREEN_ROW.at.forEach((s, i) => {
      const [x0, y0] = P(s - SCREEN_ROW.w / 2 - 0.004, SCREEN_ROW.v1 + 0.004);
      const [x1, y1] = P(s + SCREEN_ROW.w / 2 + 0.004, SCREEN_ROW.v0 - 0.004);
      pen.fillStyle = '#050607';
      pen.fillRect(x0, y0, x1 - x0, y1 - y0);
      word(pen, titles[i], (x0 + x1) / 2, P(0, SCREEN_ROW.v1 + 0.019)[1], 0.0105 * k, x1 - x0, { color: '#C9D3DA' });
      SOFT.keys[i].forEach((key, j) => {
        const [x, y] = P(softAt(i, j), SOFT.v - 0.019);
        word(pen, key, x, y, 0.0085 * k, 0.05 * k, { color: '#AEB7BE' });
      });
    });
    const [nx, ny] = P(0.37, 0.596);
    placard(pen, nx - 0.11 * k, ny - 0.016 * k, 0.22 * k, 0.032 * k, ['SP-09   SPINDLE']);
    velcro(pen, 0.04 * k, ny - 0.011 * k, k);
    velcro(pen, w - 0.062 * k, ny - 0.011 * k, k);
    const last = cautionAt(CAUTION.cols - 1);
    const [gx0, gy0] = P(CAUTION.s0 - 0.012, CAUTION.v0 + 2 * CAUTION.step + 0.012);
    const [gx1, gy1] = P(last[0] + CAUTION.w + 0.012, CAUTION.v0 - 0.03);
    group(pen, gx0, gy0, gx1 - gx0, gy1 - gy0, 'CAUTION AND WARNING', k);
    CAUTION.words.forEach((legend, i) => {
      const [s, v] = cautionAt(i);
      const [x, y] = P(s + CAUTION.w / 2, v - 0.0095);
      word(pen, legend, x, y, 0.0072 * k, 0.04 * k, { color: '#E2E4E2' });
    });
    for (const [s, title, at] of [[0.11, 'CABIN P', 0.55], [0.63, 'O2 FLOW', 0.36]]) {
      const [x, y] = P(s, 0.205);
      dial(pen, x, y, 0.034 * k, at, title, k);
    }
    ROW.s.forEach((s, i) => {
      const [x, y] = P(s, ROW.v);
      pen.fillStyle = '#5C636A';
      pen.beginPath();
      pen.arc(x, y, 0.0065 * k, 0, TAU);
      pen.fill();
      word(pen, ROW.words[i], x, y + 0.022 * k, 0.0088 * k, 0.046 * k);
    });
    const [px, py] = P(0.25, 0.048);
    placard(pen, px, py, 0.24 * k, 0.022 * k, ['DEPART AND HOME  -  STARBOARD WING'], { paper: '#2A2E33' });
    velcro(pen, 0.02 * k, P(0, 0.17)[1], k);
    velcro(pen, w - 0.045 * k, P(0, 0.17)[1], k);
  });
}

// The overhead: breakers, the switch row and its legends, the lamps' surround.
function overheadFace(pen, f) {
  region(pen, f, (k, P) => {
    const [w, h] = [f.w * k, f.h * k];
    cream(pen, w, h);
    grey(pen, 0.01 * k, 0.01 * k, w - 0.02 * k, h - 0.02 * k, k);
    word(pen, 'OVERHEAD  1', 0.024 * k, P(0, 0.392)[1], 0.012 * k, 0.16 * k, { align: 'left' });
    const [bx0, by0] = P(BREAKERS.s0 - 0.03, 0.19);
    const [bx1, by1] = P(BREAKERS.s0 + BREAKERS.n * BREAKERS.step, 0.03);
    group(pen, bx0, by0, bx1 - bx0, by1 - by0, 'CIRCUIT BREAKERS', k);
    ['BUS A', 'BUS B', 'BUS C'].forEach((bus, i) => word(pen, bus, P(0.05, 0)[0], P(0, BREAKERS.v[2 - i])[1], 0.0095 * k, 0.06 * k));
    SWITCHES.s.forEach((s, i) => {
      const [x, y] = P(s, SWITCHES.v);
      pen.fillStyle = i ? '#5C636A' : '#2E5E8E';
      pen.beginPath();
      pen.arc(x, y, 0.008 * k, 0, TAU);
      pen.fill();
      word(pen, SWITCHES.words[i], x, y + 0.026 * k, 0.0088 * k, 0.074 * k);
    });
    const [ax0, ay0] = P(ANNUNCIATORS.s0 - 0.028, ANNUNCIATORS.v + 0.05);
    const [ax1, ay1] = P(ANNUNCIATORS.s0 + (ANNUNCIATORS.n - 1) * ANNUNCIATORS.step + 0.028, ANNUNCIATORS.v - 0.018);
    pen.fillStyle = '#23272C';
    pen.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    velcro(pen, w - 0.04 * k, 0.022 * k, k);
  });
}

// A side console's top: grey bays in cream, each with a title, dials and their legends.
function consoleFace(pen, f, bays) {
  region(pen, f, (k, P) => {
    const [w, h] = [f.w * k, f.h * k];
    cream(pen, w, h);
    const span = f.w / bays.length;
    bays.forEach(([title, legends], i) => {
      const [x0, y0] = P(i * span + 0.03, f.h - 0.03);
      const [x1, y1] = P((i + 1) * span - 0.03, 0.03);
      grey(pen, x0, y0, x1 - x0, y1 - y0, k);
      word(pen, title, (x0 + x1) / 2, y0 + 0.032 * k, 0.03 * k, x1 - x0 - 0.04 * k);
      legends.forEach((legend, j) => {
        const x = x0 + ((j + 0.5) / legends.length) * (x1 - x0);
        dial(pen, x, y0 + 0.15 * k, 0.034 * k, hash(i * 9 + j) * 0.8 + 0.1, null, k);
        word(pen, legend, x, y1 - 0.07 * k, 0.026 * k, ((x1 - x0) / legends.length) * 0.9);
      });
      velcro(pen, x1 - 0.035 * k, y1 - 0.035 * k, k);
    });
  });
}

// The archivist's keypad: its title and each lit key's legend.
function keypadFace(pen, f) {
  region(pen, f, (k, P) => {
    const [w, h] = [f.w * k, f.h * k];
    cream(pen, w, h);
    grey(pen, 0.006 * k, 0.006 * k, w - 0.012 * k, h - 0.012 * k, k);
    word(pen, 'ARCHIVIST', 0.02 * k, P(0, 0.122)[1], 0.012 * k, 0.12 * k, { align: 'left' });
    KEYS.words.forEach((legend, i) => {
      const [s, v] = keyOf(i);
      const [x, y] = P(s + 0.018, v - 0.0055);
      word(pen, legend, x, y, 0.0066 * k, 0.046 * k, { color: '#E8ECEA' });
    });
  });
}

// The cheeks' placards: the steps, a warning, the deck's name.
function placards(pen) {
  const { step, warn, name } = PLACARDS;
  placard(pen, step.x, step.y, step.w, step.h, ['FLIGHT DECK', 'MIND THE STEPS']);
  pen.save();
  pen.translate(warn.x, warn.y);
  pen.fillStyle = '#E7B416';
  pen.fillRect(0, 0, warn.w, warn.h);
  pen.fillStyle = '#1C1E21';
  for (let x = -warn.h; x < warn.w; x += warn.h * 0.5) {
    pen.beginPath();
    pen.moveTo(x, warn.h);
    pen.lineTo(x + warn.h * 0.25, warn.h);
    pen.lineTo(x + warn.h * 1.25, 0);
    pen.lineTo(x + warn.h, 0);
    pen.fill();
  }
  pen.fillStyle = '#E7B416';
  pen.fillRect(warn.w * 0.1, warn.h * 0.2, warn.w * 0.8, warn.h * 0.6);
  word(pen, 'WARNING', warn.w / 2, warn.h / 2, warn.h * 0.42, warn.w * 0.74, { color: '#1C1E21' });
  pen.restore();
  placard(pen, name.x, name.y, name.w, name.h, ['SP-09  SPINDLE']);
}

function atlas() {
  return canvasTex(ATLAS.w, ATLAS.h, (pen) => {
    pen.fillStyle = COLOURS.surround;
    pen.fillRect(0, 0, ATLAS.w, ATLAS.h);
    centreFace(pen, centre);
    wingFace(pen, portWing, WINGS.port);
    wingFace(pen, starboardWing, WINGS.starboard);
    overheadFace(pen, overhead);
    keypadFace(pen, keypad);
    consoleFace(pen, portConsole, BAYS.port);
    consoleFace(pen, starboardConsole, BAYS.starboard);
    placards(pen);
  });
}

///////////////
// The screens
///////////////

const PHASE = { docked: 'ON THE BERTH', lift: 'LIFTING OFF', jump: 'JUMPING', drop: 'DROPPING IN', land: 'LANDING', orbit: 'IN ORBIT' };
const HUE = { blocked: '#FF8A6A', done: '#6DFFA8', unknown: '#FFC46B', working: '#7CCBFF', idle: '#A8B4BE' };
const STATUS = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
// What the catalogue pages through: shelfmark, holding and volume.
const RECORDS = [
  ['SP-1A01', 'FLIGHT LOGS', 'I'], ['SP-1A02', 'STAR CHARTS', 'I'], ['SP-1B03', 'BERTH RECORDS', 'I'], ['SP-1B07', 'CREW ROSTERS', 'I'], ['SP-1C02', 'HANGAR PLANS', 'I'],
  ['SP-2A01', 'TAPE MASTERS', 'II'], ['SP-2A06', 'TELEMETRY REELS', 'II'], ['SP-2C02', 'VOICE LOGS', 'II'], ['SP-3A01', 'GOLD MASTER', 'III'], ['SP-3B02', 'SESSION RECORDS', 'III'],
  ['SP-4A04', 'RACK INDEX', 'IV'], ['SP-4C11', 'SURVEY DATA', 'IV'], ['SP-4D07', 'CORE TRIALS', 'IV'], ['SP-5A02', 'BOUND VOLUMES', 'V'], ['SP-5B09', 'MAPS AND PLATES', 'V'],
];
const PAGE = 5;
const HOLDINGS = ['1,204', '3,318', '412', '2,760', '4,115'];

// Dark glass with a faint bloom, its title band across the top.
function glass(pen, w, h, title, right = '') {
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, w * 0.75);
  bloom.addColorStop(0, 'rgba(60, 150, 190, 0.16)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(159, 232, 255, 0.1)';
  pen.fillRect(0, 0, w, h * 0.15);
  text(pen, title, w * 0.05, h * 0.08, { font: fitFont(pen, title, w * 0.55, Math.round(h * 0.085), FACE, 700, 2), color: INK.cyan, base: 'middle', track: '2px' });
  if (right) text(pen, right, w * 0.95, h * 0.08, { font: fitFont(pen, right, w * 0.38, Math.round(h * 0.07), FACE, 600, 1), color: INK.caption, align: 'right', base: 'middle', track: '1px' });
}
function sheen(pen, w, h) {
  const shine = pen.createLinearGradient(0, 0, w, h);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  shine.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, w, h);
}

// The catalogue: a page of records, the reader's cursor on one of them.
function drawCatalogue(pen, w, h, view) {
  const pages = Math.ceil(RECORDS.length / PAGE);
  const page = view.page % pages;
  glass(pen, w, h, 'CATALOGUE', `PAGE ${page + 1} / ${pages}`);
  const top = h * 0.19;
  const row = (h * 0.76) / PAGE;
  RECORDS.slice(page * PAGE, page * PAGE + PAGE).forEach(([mark, title, vol], i) => {
    const y = top + row * (i + 0.5);
    if (i === view.cursor % PAGE) {
      pen.fillStyle = 'rgba(159, 232, 255, 0.16)';
      pen.fillRect(w * 0.03, y - row * 0.44, w * 0.94, row * 0.88);
    }
    text(pen, mark, w * 0.05, y, { font: fitFont(pen, mark, w * 0.24, Math.round(row * 0.42), FACE, 700, 0), color: INK.cyan, base: 'middle' });
    text(pen, title, w * 0.31, y, { font: fitFont(pen, title, w * 0.44, Math.round(row * 0.42), FACE, 600, 0), color: INK.caption, base: 'middle' });
    text(pen, `VOL ${vol}`, w * 0.95, y, { font: fitFont(pen, 'VOL III', w * 0.16, Math.round(row * 0.38), FACE, 700, 0), color: INK.amber, align: 'right', base: 'middle' });
  });
  sheen(pen, w, h);
}

// The sessions: each with its state, or how to start a space.
function drawSessions(pen, w, h, view) {
  glass(pen, w, h, 'SESSIONS', PHASE[view.phase] ?? PHASE.docked);
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.56, { font: fitFont(pen, words, w * 0.88, Math.round(h * 0.1), FACE, 700, 0), color: INK.caption, align: 'center', base: 'middle' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.56, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: INK.cyan, align: 'center', base: 'middle', track: '2px' });
  } else {
    const most = 5;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const row = (h * 0.76) / most;
    shown.forEach((entry, i) => {
      const y = h * 0.19 + row * (i + 0.5);
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(w * 0.065, y, row * 0.16, 0, TAU);
      pen.fill();
      const state = STATUS[entry.status] ?? STATUS.unknown;
      pen.font = `600 ${Math.round(row * 0.34)}px ${FACE}`;
      const room = w * 0.84 - pen.measureText(state).width - w * 0.05;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, w * 0.11, y, { font: fitFont(pen, name, room, Math.round(row * 0.42), FACE, 700, 0), color: INK.caption, base: 'middle' });
      text(pen, state, w * 0.95, y, { font: `600 ${Math.round(row * 0.34)}px ${FACE}`, color: hue, align: 'right', base: 'middle' });
    });
    if (view.sessions.length > most) text(pen, `+ ${view.sessions.length - shown.length} MORE`, w * 0.11, h * 0.19 + row * (most - 0.5), { font: `600 ${Math.round(row * 0.36)}px ${FACE}`, color: INK.cyan, base: 'middle' });
  }
  sheen(pen, w, h);
}

// The five platter gauges: each platter's index mark on a dial, how fast it turns on a bar.
function drawGauges(pen, w, h, view) {
  glass(pen, w, h, 'PLATTERS', `CORE ${Math.round(view.core * 100)}%`);
  for (let i = 0; i < 5; i += 1) {
    const x = w * (0.12 + i * 0.19);
    const r = w * 0.055;
    const cy = h * 0.3;
    pen.strokeStyle = INK.dim;
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(x, cy, r, 0, TAU);
    pen.stroke();
    const a = view.spin[i] - Math.PI / 2;
    pen.strokeStyle = INK.cyan;
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, cy);
    pen.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r);
    pen.stroke();
    const [b0, b1] = [h * 0.43, h * 0.83];
    pen.fillStyle = INK.rule;
    pen.fillRect(x - w * 0.025, b0, w * 0.05, b1 - b0);
    const k = clamp(view.speed[i] / 9);
    pen.fillStyle = k > 0.6 ? INK.violet : INK.cyan;
    pen.fillRect(x - w * 0.025, b1 - Math.max(2, (b1 - b0) * k), w * 0.05, Math.max(2, (b1 - b0) * k));
    pen.fillStyle = INK.dim;
    for (let t = 0; t <= 4; t += 1) pen.fillRect(x + w * 0.03, b0 + ((b1 - b0) * t) / 4 - 1, w * 0.018, 2);
    const name = `VOL ${VOLUMES[i]}`;
    text(pen, name, x, h * 0.92, { font: fitFont(pen, name, w * 0.17, Math.round(h * 0.07), FACE, 700, 0), color: INK.caption, align: 'center', base: 'middle' });
  }
  sheen(pen, w, h);
}

// The archivist's index: each volume, how much it holds, and whether its platter is reading.
function drawIndex(pen, w, h, view) {
  glass(pen, w, h, 'INDEX', 'ARCHIVIST');
  const row = (h * 0.76) / 5;
  VOLUMES.forEach((vol, i) => {
    const y = h * 0.2 + row * (i + 0.5);
    const reading = view.speed[i] > 1;
    if (i === view.cursor % 5) {
      pen.fillStyle = 'rgba(159, 232, 255, 0.14)';
      pen.fillRect(w * 0.03, y - row * 0.44, w * 0.94, row * 0.88);
    }
    text(pen, `VOL ${vol}`, w * 0.05, y, { font: fitFont(pen, 'VOL III', w * 0.18, Math.round(row * 0.46), FACE, 700, 0), color: INK.cyan, base: 'middle' });
    text(pen, `${HOLDINGS[i]} RECORDS`, w * 0.27, y, { font: fitFont(pen, '4,115 RECORDS', w * 0.4, Math.round(row * 0.42), FACE, 600, 0), color: INK.caption, base: 'middle' });
    text(pen, reading ? 'READING' : 'AT REST', w * 0.95, y, { font: fitFont(pen, 'READING', w * 0.24, Math.round(row * 0.4), FACE, 700, 0), color: reading ? INK.green : INK.dim, align: 'right', base: 'middle' });
  });
  sheen(pen, w, h);
}

// A drum counter: four white drums, the last rolling between its figures.
function drawDrums(pen, w, h, value) {
  pen.fillStyle = '#0B0C0E';
  pen.fillRect(0, 0, w, h);
  const whole = Math.max(0, Math.min(9999, Math.floor(value)));
  const frac = clamp(value - Math.floor(value));
  const digits = String(whole).padStart(4, '0').split('').map(Number);
  const cell = w / 4;
  digits.forEach((digit, i) => {
    const x = i * cell;
    const drum = pen.createLinearGradient(0, 0, 0, h);
    drum.addColorStop(0, '#4A4C4F');
    drum.addColorStop(0.5, '#CFCFC8');
    drum.addColorStop(1, '#4A4C4F');
    pen.fillStyle = drum;
    pen.fillRect(x + cell * 0.08, h * 0.04, cell * 0.84, h * 0.92);
    const roll = i === 3 ? frac : 0;
    pen.save();
    pen.beginPath();
    pen.rect(x + cell * 0.08, h * 0.04, cell * 0.84, h * 0.92);
    pen.clip();
    for (const [n, dy] of [[digit, -roll], [(digit + 1) % 10, 1 - roll]]) text(pen, String(n), x + cell / 2, h * (0.53 + dy * 0.9), { font: `700 ${Math.round(h * 0.72)}px ${FACE}`, color: '#111214', align: 'center', base: 'middle' });
    pen.restore();
  });
}

// One region of the screens' picture painted again when what it shows has changed.
function repaint(own, name, key, paint) {
  const screens = own.screens;
  if (screens.shown[name] === key) return;
  screens.shown[name] = key;
  const canvas = screens.texture.image;
  const pen = canvas?.getContext ? canvas.getContext('2d') : null;
  if (!pen) return;
  const r = REGION[name];
  pen.save();
  pen.translate(r.x, r.y);
  pen.beginPath();
  pen.rect(0, 0, r.w, r.h);
  pen.clip();
  paint(pen, r.w, r.h);
  pen.restore();
  screens.dirty = true;
}

///////////////
// Building
///////////////

// The stair: three solid treads, each with its deck plate, yellow nosing and a black grip strip;
// the cheeks either side up to the flight deck, their fronts facing the vestibule with their
// placards; and a yellow handrail on each.
function stair(into, faces) {
  S.treads.forEach((z, i) => {
    const z1 = i < 2 ? S.treads[i + 1] : S.z[1];
    const top = round(F + S.rise * (i + 1));
    cube(into.white, S.half * 2, top - F, z1 - z - 0.008, 0, (top + F) / 2, (z + 0.008 + z1) / 2, ['+u', '-u', '+v', '-v', '+w']);
    plate(into.floor, square(-S.half, S.half, z, z1), top);
    soft(into.rail, [0, top + 0.002, z + 0.0325], SQUARE, [S.half, 0.01, 0.032], 0.009);
    soft(into.white, [0, top - S.rise / 2 - 0.005, z + 0.0085], SQUARE, [S.half - 0.04, S.rise / 2 - 0.045, 0.008], 0.007);
    cube(into.dark, S.half * 2 - 0.1, 0.004, 0.05, 0, top + 0.002, z + 0.1, ['-v']);
  });
  for (const s of [-1, 1]) {
    const edge = [];
    for (let k = 0; k <= 18; k += 1) {
      const y = F + ((CF - F) * k) / 18;
      edge.push([s * (halfAt(y) + 0.01), y]);
    }
    flat(into.white, [[s * S.half, F], ...edge, [s * S.half, CF]], S.z[0], -1);
    quad(into.white, [[s * S.half, F, S.z[0]], [s * S.half, CF, S.z[0]], [s * S.half, CF, S.z[1]], [s * S.half, F, S.z[1]]], [-s, 0, 0]);
    tube(into.white, [[s * S.half, F, S.z[0] + 0.006], [s * S.half, CF - 0.006, S.z[0] + 0.006], [s * (halfAt(CF) + 0.01), CF - 0.006, S.z[0] + 0.006]], 0.013, { bend: 0.02 });
    const x = s * (S.half + 0.06);
    const line = (z) => F + S.rise + 0.9 + ((z - S.z[0]) / (S.z[1] - S.z[0])) * (CF - F - S.rise);
    const rail = [[x, CF + 0.02, S.z[0] + 0.05], [x, line(S.z[0] + 0.12), S.z[0] + 0.12], [x, line(S.z[1]), S.z[1]], [x, line(S.z[1]), S.z[1] + 0.35], [x, CF + 0.02, S.z[1] + 0.42]];
    tube(into.rail, rail, 0.0175, { sides: 14, bend: 0.09, turns: 6 });
    for (const z of [S.z[0] + 0.55, S.z[1] + 0.2]) rod(into.rail, [x, CF, z], [x, line(Math.min(z, S.z[1])), z], 0.012, 12);
    for (const [z, r] of [[S.z[0] + 0.05, 0.034], [S.z[0] + 0.55, 0.026], [S.z[1] + 0.2, 0.026], [S.z[1] + 0.42, 0.034]]) tube(into.rail, [[x, CF, z], [x, CF + 0.004, z]], (q) => r - 0.004 * q, { sides: 14 });
  }
  // The placards on the cheeks' fronts: the steps and a warning to port, the deck's name to starboard.
  const card = (p, x, y) => {
    const [w, h] = p.m;
    const uv = (u, v) => [(p.x + u * p.w) / ATLAS.w, 1 - (p.y + (1 - v) * p.h) / ATLAS.h];
    soft(into.dark, [x, y, S.z[0]], SQUARE, [w / 2 + 0.008, h / 2 + 0.008, 0.007], 0.006);
    const z = S.z[0] - 0.009;
    quad(faces, [[x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z], [x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z]], [0, 0, -1], [uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)]);
  };
  card(PLACARDS.step, 1.0, CF - 0.25);
  card(PLACARDS.warn, 1.0, CF - 0.42);
  card(PLACARDS.name, -1.0, CF - 0.25);
}

// The enclosure: the deck with its runner, the lining up to the springline, over the stair's crown
// and the fairing, the bulkhead ahead of the panel, the ribs, the cable runs, the sills and the lamp
// line under them.
function enclosure(into, line) {
  floor(into, S.z[1] - 0.02, CANOPY.z1, CF, { runner: 0.8 });
  for (const s of [-1, 1]) plate(into.floor, square(Math.min(s * S.half, s * (halfAt(CF) + 0.02)), Math.max(s * S.half, s * (halfAt(CF) + 0.02)), S.z[0], S.z[1]), CF);
  lining(into.lining, S.z[0], CANOPY.fair, { from: CF });
  lining(into.lining, CANOPY.fair, CANOPY.z1, { from: CF, up: SPRING, sides: 28 });
  // The fairing: the lining's arc over the stair drawn up into the canopy's ellipse at the glass.
  const a0 = Math.acos((SPRING - AXIS) / LINING);
  const across = 72;
  const rows = 8;
  const crown = bin();
  const at = (k, j) => {
    const t = j / rows;
    const e = t * t * (3 - 2 * t);
    const a = a0 * ((2 * k) / across - 1);
    const [ex, ey] = ellipse((Math.PI / 2) * ((2 * k) / across - 1));
    return [LINING * Math.sin(a) * (1 - e) + ex * e, (AXIS + LINING * Math.cos(a)) * (1 - e) + ey * e, CANOPY.fair + (CANOPY.z0 - CANOPY.fair) * t];
  };
  for (let j = 0; j < rows; j += 1) {
    for (let k = 0; k < across; k += 1) {
      const c = [at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)];
      const m = mid(c[0], c[2]);
      // As kit.js lining(): u along the wall (toward the nose on port, the tail on starboard), v up.
      const side = m[0] < 0 ? -1 : 1;
      quad(crown, c, unit([-m[0], AXIS + 0.6 - m[1], 0]), c.map((p) => [side * p[2], -LINING * Math.atan2(Math.abs(p[0]), p[1] - AXIS)]));
    }
  }
  const arc = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(crown.position, 3));
  into.lining.normal.push(...smoothed(arc, 1.2).attributes.normal.array);
  into.lining.position.push(...crown.position);
  into.lining.uv.push(...crown.uv);
  // The lamp line down the fairing's crown, a little in from it: four lenses, each in a moulded rim.
  for (let j = 0; j < rows; j += 2) {
    const crest = [0, 1, 2].map((k) => at(across / 2, j + k));
    const mids = crest.map((p, k) => {
      const way = unit(sub(crest[Math.min(k + 1, 2)], crest[Math.max(k - 1, 0)]));
      return add(add(p, [0, -way[2], way[1]], 0.015), way, 0.03 * (1 - k));
    });
    const down = unit(cross([1, 0, 0], sub(mids[2], mids[0])));
    const side = (x) => mids.map((p) => [x, p[1], p[2]]);
    const lens = [...side(-0.045), ...side(0.045).reverse()];
    tube(into.rib, lens, 0.007, { sides: 8, bend: 0.02, closed: true });
    tube(into.rib, lens.map((p) => add(p, [0, 0.008, 0])), 0.01, { sides: 6, bend: 0.02, closed: true });
    for (const k of [0, 1]) quad(line, [lens[k], lens[k + 1], lens[4 - k], lens[5 - k]], down[1] < 0 ? down : down.map((x) => -x));
  }
  // The bulkhead ahead of the panel, under the windscreen.
  const reach = Math.acos((CF - AXIS) / SKIN);
  const skin = [];
  for (let k = 0; k <= 64; k += 1) {
    const b = -reach + (2 * reach * k) / 64;
    skin.push([SKIN * Math.sin(b), AXIS + SKIN * Math.cos(b)]);
  }
  flat(into.surround, skin, CANOPY.z1 + 0.005, -1);
  // The ribs: the canopy's arches carried down the walls to the deck, and one over the stair where
  // the fairing begins.
  const lo = Math.acos((CF - AXIS) / LINING);
  const hi = Math.acos((SPRING - AXIS) / LINING);
  const toAxis = (points) => (i) => unit([-points[i][0], AXIS - points[i][1], 0]);
  for (const z of [CANOPY.z0, CANOPY.hoop, CANOPY.z1 - 0.03]) {
    for (const s of [-1, 1]) {
      const points = Array.from({ length: 25 }, (_, i) => {
        const a = hi + ((lo - hi) * i) / 24;
        return [s * LINING * Math.sin(a), AXIS + LINING * Math.cos(a)];
      });
      band(into.rib, points, toAxis(points), z, 0.06, 0.035);
    }
  }
  const over = Array.from({ length: 97 }, (_, i) => {
    const a = -lo + (2 * lo * i) / 96;
    return [LINING * Math.sin(a), AXIS + LINING * Math.cos(a)];
  });
  band(into.rib, over, toAxis(over), CANOPY.fair, 0.08, 0.04);
  // The cable runs along both walls over the consoles, clamped every 0.6 m; the sills; and the lamp
  // line under each sill, lighting the consoles.
  for (const s of [-1, 1]) {
    [[SPRING - 0.05, 0.013, 'dark'], [SPRING - 0.08, 0.01, 'steel'], [SPRING - 0.11, 0.015, 'velcro']].forEach(([y, r, kind]) => {
      const x = s * (halfAt(y) - r - 0.006);
      rod(into[kind], [x, y, S.z[0] + 0.15], [x, y, CANOPY.z1 - 0.06], r, 12);
    });
    for (let z = S.z[0] + 0.4; z < CANOPY.z1 - 0.1; z += 0.6) cube(into.steel, 0.02, 0.09, 0.03, s * (halfAt(SPRING - 0.08) - 0.03), SPRING - 0.08, z);
    soft(into.dark, [s * (CANOPY.rx - 0.03), SPRING + 0.005, (CANOPY.fair + CANOPY.z1) / 2], SQUARE, [0.045, 0.015, (CANOPY.z1 - CANOPY.fair) / 2], 0.014);
    quad(line, [[s * 0.995, SPRING - 0.012, CANOPY.z0 + 0.15], [s * 0.995, SPRING - 0.012, CANOPY.z1 - 0.7], [s * 1.035, SPRING - 0.012, CANOPY.z1 - 0.7], [s * 1.035, SPRING - 0.012, CANOPY.z0 + 0.15]], [0, -1, 0]);
  }
}

// A side console: a box from the deck to its sloping top, the top a face of the atlas, its end
// toward the stair closed, a kick strip along its foot.
function sideConsole(into, faces, f, side, z0, z1, bays) {
  sheet(faces, f, 0, 0, f.w, f.h, 0, onAtlas(f));
  const x0 = side * CONSOLE.inner;
  quad(into.panel, [[x0, CF, z0], [x0, CONSOLE.low, z0], [x0, CONSOLE.low, z1], [x0, CF, z1]], [-side, 0, 0]);
  soft(into.dark, [x0 - side * 0.004, CF + 0.04, (z0 + z1) / 2], SQUARE, [0.008, 0.04, (z1 - z0) / 2], 0.007);
  flat(into.white, [[x0, CF], [x0, CONSOLE.low], [side * halfAt(CONSOLE.high), CONSOLE.high], [side * halfAt(CF), CF]], z0, -1);
  // The front's panels, one to a bay, and the rolled nose along its top and down its end.
  const span = (z1 - z0) / bays.length;
  const [low, high] = [CF + 0.09, CONSOLE.low - 0.022];
  for (let i = 0; i < bays.length; i += 1) soft(into.white, [x0 - side * 0.003, (low + high) / 2, z0 + (i + 0.5) * span], SQUARE, [0.009, (high - low) / 2, span / 2 - 0.004], 0.008);
  tube(into.surround, [[x0, CF + 0.08, z0 + 0.004], [x0, CONSOLE.low - 0.006, z0 + 0.004], [x0, CONSOLE.low - 0.006, z1]], 0.014, { bend: 0.03 });
  tube(into.surround, [[x0, CONSOLE.low - 0.006, z0 + 0.004], [side * halfAt(CONSOLE.high), CONSOLE.high - 0.006, z0 + 0.004]], 0.012);
  // Each bay's moulded edge, and a rim round each of its dials, where consoleFace() draws them.
  const wide = f.w / bays.length;
  bays.forEach(([, legends], i) => {
    const [s0, s1] = [i * wide + 0.03, (i + 1) * wide - 0.03];
    frame(into.panel, f, s0, 0.03, s1, f.h - 0.03, 0.007);
    legends.forEach((legend, j) => rim(into.dark, f, s0 + ((j + 0.5) / legends.length) * (s1 - s0), f.h - 0.18, 0.041));
  });
}

// The canopy: its panes (windows on the world outside, one mesh), the tint inside them, and its
// black frames: the arches fore and aft, the thin middle hoop, the crown, the windscreen's mullions
// and foot; the shutter covers bunched on the aft arch, the blue handrails on the sills, and the
// canopy lamp's housing on the crown.
function canopy(zone, into, line) {
  const panes = bin();
  const tint = bin();
  const steps = 80;
  const phi = (k) => -Math.PI / 2 + (Math.PI * k) / steps;
  for (const [heap, scale, inset] of [[panes, 1, 0], [tint, 0.985, 0.012]]) {
    const at = (k, z) => [...ellipse(phi(k), scale), z];
    for (const [z0, z1] of [[CANOPY.z0, CANOPY.hoop], [CANOPY.hoop, CANOPY.z1 - inset]]) {
      for (let k = 0; k < steps; k += 1) {
        const c = [at(k, z0), at(k + 1, z0), at(k + 1, z1), at(k, z1)];
        quad(heap, c, inwardOf((phi(k) + phi(k + 1)) / 2), c.map((p) => [p[2] * 0.5, (phi(k) + 2) * 0.5]));
      }
    }
    // The windscreen: between the ellipse and the spine's skin, across the front.
    const top = Array.from({ length: steps + 1 }, (_, k) => ellipse(phi(k), scale));
    const foot = Math.acos((CANOPY.cy - AXIS) / SKIN);
    const low = Array.from({ length: 49 }, (_, k) => {
      const b = foot - (2 * foot * k) / 48;
      return [SKIN * Math.sin(b), AXIS + SKIN * Math.cos(b)];
    });
    flat(heap, [...top, ...low], CANOPY.z1 - inset, -1);
  }
  const made = mesh(zone, panes, basic('#9FC4D8', { opacity: 0.1, side: THREE.DoubleSide }), 'sp-cockpit-canopy');
  made.userData.outside = 'window';
  const streaks = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#8FB2C8';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i += 1) {
      const x = w * (0.1 + 0.2 * i + 0.07 * hash(i));
      const shine = pen.createLinearGradient(x, 0, x + w * 0.12, 0);
      shine.addColorStop(0, 'rgba(255, 255, 255, 0)');
      shine.addColorStop(0.5, `rgba(255, 255, 255, ${0.25 + 0.3 * hash(i * 5)})`);
      shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = shine;
      pen.save();
      pen.transform(1, 0, -0.5, 1, 0, 0);
      pen.fillRect(x, 0, w * 0.12, h);
      pen.restore();
    }
  });
  streaks.wrapS = THREE.RepeatWrapping;
  streaks.wrapT = THREE.RepeatWrapping;
  const shade = Object.assign(basic('#FFFFFF', { opacity: 0.13 }), { map: streaks, depthWrite: false });
  mesh(zone, tint, shade, 'sp-cockpit-tint').renderOrder = 2;

  const arch = Array.from({ length: steps + 1 }, (_, k) => ellipse(phi(k)));
  const inward = (i) => inwardOf(phi(i));
  band(into.dark, arch, inward, CANOPY.z0 + 0.03, 0.045, 0.04);
  band(into.dark, arch, inward, CANOPY.hoop, 0.03, 0.02);
  band(into.dark, arch, inward, CANOPY.z1 - 0.03, 0.045, 0.04);
  soft(into.dark, [0, CANOPY_TOP - 0.013, (CANOPY.z0 + CANOPY.z1) / 2], SQUARE, [0.02, 0.017, (CANOPY.z1 - CANOPY.z0) / 2], 0.014);
  const yTop = CANOPY.cy + CANOPY.ry * Math.sqrt(1 - (MULLION / CANOPY.rx) ** 2);
  const yFoot = AXIS + Math.sqrt(SKIN * SKIN - MULLION * MULLION);
  for (const s of [-1, 1]) soft(into.dark, [s * MULLION, (yTop + yFoot) / 2, CANOPY.z1 - 0.03], SQUARE, [0.02, (yTop - yFoot) / 2, 0.0225], 0.014);
  const foot = Math.acos((CANOPY.cy - AXIS) / SKIN);
  const skin = Array.from({ length: 49 }, (_, k) => {
    const b = -foot + (2 * foot * k) / 48;
    return [SKIN * Math.sin(b), AXIS + SKIN * Math.cos(b)];
  });
  band(into.dark, skin, (i) => unit([skin[i][0], skin[i][1] - AXIS, 0]), CANOPY.z1 - 0.03, 0.045, 0.03);
  for (const s of [-1, 1]) {
    const roll = Array.from({ length: 25 }, (_, k) => [...ellipse(s * (25 + (55 * k) / 24) * DEG, 0.93), CANOPY.z0 + 0.09]);
    // Drawn in where its straps hold it, full between them.
    const held = [4, 12, 20];
    tube(into.white, roll, (q) => 0.036 + 0.007 * Math.min(1, ...held.map((h) => (Math.abs(q * 24 - h) / 3) ** 2)), { sides: 16, turns: 0 });
    for (const h of held) tube(into.cushion, [mid(roll[h - 1], roll[h]), roll[h], mid(roll[h], roll[h + 1])], 0.04, { sides: 16, turns: 0 });
    const x = s * (CANOPY.rx - 0.075);
    tube(into.velcro, [[x, SPRING + 0.07, CANOPY.z0 + 0.25], [x, SPRING + 0.07, CANOPY.z1 - 0.45]], 0.014, { sides: 14 });
    for (const z of [CANOPY.z0 + 0.3, CANOPY.hoop, CANOPY.z1 - 0.5]) rod(into.steel, [x, SPRING + 0.07, z], [s * (CANOPY.rx - 0.02), SPRING + 0.02, z], 0.008, 10);
  }
  const [lx, , lz] = LAYOUT.lamps.cockpit[0];
  soft(into.dark, [lx, CANOPY_TOP - 0.06, lz], SQUARE, [0.08, 0.03, 0.11], 0.02);
  const lens = [[-0.06, -0.09], [0.06, -0.09], [0.06, 0.09], [-0.06, 0.09]].map(([dx, dz]) => [lx + dx, CANOPY_TOP - 0.092, lz + dz]);
  tube(into.steel, lens, 0.005, { sides: 6, bend: 0.015, turns: 3, closed: true });
  quad(line, lens, [0, -1, 0]);
}

// The pilot's seat, in its own coordinates (the floor under the eye at its origin, facing +z): the
// slide carriage and pedestal, the black shell with its bolsters, the tan cushions, the five-point
// harness and its buckle, the headrest, the armrests and the hand controller on the right one; on
// the shell's back, piping round its edges, a grey back plate with a map pocket, a Velcro square
// and a yellow tag, and a pad on the back of the headrest.
function pilotSeat(parent) {
  const r = rig();
  const shell = '#2C3036';
  const lean = 10 * DEG;
  const v = [0, Math.cos(lean), -Math.sin(lean)];
  const w = [0, Math.sin(lean), Math.cos(lean)];
  const base = [0, 0.43, -0.12];
  const back = (up, out, x = 0) => add(add(add(base, v, up), w, out), [x, 0, 0]);
  const axes = [[1, 0, 0], v, w];
  // Three heaps: the moulded shell and its metal, what is upholstered, and what is woven.
  const hide = rig();
  const web = rig();
  part(r, COLOURS.steel, (into) => soft(into, [0, 0.045, 0.08], SQUARE, [0.19, 0.015, 0.26], 0.012));
  part(r, COLOURS.dark, (into) => soft(into, [0, 0.22, 0.08], SQUARE, [0.1, 0.16, 0.13], 0.035, 3));
  part(r, shell, (into) => {
    soft(into, [0, 0.4, 0.12], SQUARE, [0.27, 0.035, 0.25], 0.032, 3);
    for (const s of [-1, 1]) soft(into, [s * 0.245, 0.48, 0.12], SQUARE, [0.03, 0.06, 0.25], 0.028, 3);
    soft(into, back(0.43, 0), axes, [0.27, 0.43, 0.035], 0.033, 3);
    for (const s of [-1, 1]) soft(into, back(0.36, 0.055, s * 0.245), axes, [0.03, 0.34, 0.06], 0.028, 3);
    soft(into, back(1.0, 0.02), axes, [0.13, 0.13, 0.045], 0.04, 3);
    for (const s of [-1, 1]) {
      soft(into, [s * 0.31, 0.69, 0.1], SQUARE, [0.04, 0.025, 0.18], 0.022);
      soft(into, [s * 0.3, 0.56, 0.02], [[1, 0, 0], unit([0, 1, 0.25]), unit([0, -0.25, 1])], [0.025, 0.12, 0.03], 0.02);
    }
  });
  part(hide, COLOURS.cushion, (into) => {
    pad(into, [0, 0.452, 0.13], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [0.205, 0.22, 0.022], { channels: 3 });
    pad(into, back(0.4, 0.05), axes, [0.2, 0.33, 0.018], { channels: 5 });
    for (const s of [-1, 1]) soft(into, [s * 0.31, 0.72, 0.1], SQUARE, [0.032, 0.01, 0.15], 0.009);
    // The rolled edges: a bolster round the seat cushion's front and sides, down the back cushion's
    // two sides and across its top, so no edge is a box corner.
    const sit = 0.47;
    tube(into, [[-0.21, sit, -0.08], [-0.2, sit, 0.35], [0.2, sit, 0.35], [0.21, sit, -0.08]], 0.025, { bend: 0.06, turns: 6 });
    tube(into, [back(0.08, 0.062, -0.2), back(0.72, 0.062, -0.2), back(0.72, 0.062, 0.2), back(0.08, 0.062, 0.2)], 0.021, { bend: 0.06, turns: 6 });
  });
  // The headrest pad: its own darker pad on two steel posts, a hand's width over the back, rolled
  // at its edges, so it reads as a part of its own and not the back's top.
  part(hide, '#8E6C42', (into) => {
    soft(into, back(1.06, 0.074), axes, [0.1, 0.085, 0.014], 0.012);
    pad(into, back(1.06, 0.08), axes, [0.1, 0.085, 0.026]);
    tube(into, [back(0.975, 0.085, -0.1), back(0.975, 0.085, 0.1), back(1.145, 0.085, 0.1), back(1.145, 0.085, -0.1)], 0.018, { bend: 0.04, turns: 5, closed: true });
  });
  part(r, COLOURS.steel, (into) => {
    for (const s of [-1, 1]) rod(into, back(0.84, 0.03, s * 0.055), back(0.99, 0.045, s * 0.055), 0.01, 12);
  });
  part(web, '#2B2E33', (into) => {
    for (const s of [-1, 1]) {
      strap(into, back(0.68, 0.072, s * 0.07), back(0.14, 0.072, s * 0.09), 0.045, 0.006, w);
      strap(into, [s * 0.1, 0.476, -0.08], [s * 0.025, 0.476, 0.17], 0.045, 0.006, [0, 1, 0]);
      strap(into, [s * 0.2, 0.476, -0.07], [s * 0.035, 0.476, 0.2], 0.04, 0.006, [0, 1, 0]);
    }
    strap(into, [0, 0.476, 0.2], [0, 0.476, 0.34], 0.04, 0.006, [0, 1, 0]);
    // Relief: a padded sleeve over each shoulder strap, and the lap straps' tabs.
    for (const s of [-1, 1]) {
      soft(into, back(0.58, 0.078, s * 0.075), axes, [0.032, 0.09, 0.01], 0.009);
      block(into, [s * 0.2, 0.481, -0.06], SQUARE, [0.03, 0.005, 0.03]);
    }
  });
  // The buckle: a plate where the five straps meet, its release lever, and a lug on each strap.
  part(r, '#B9BEC3', (into) => {
    soft(into, [0, 0.484, 0.215], SQUARE, [0.035, 0.006, 0.0375], 0.005);
    soft(into, [0, 0.494, 0.225], SQUARE, [0.015, 0.004, 0.025], 0.0035);
    for (const s of [-1, 1]) {
      soft(into, [s * 0.06, 0.482, 0.17], SQUARE, [0.014, 0.005, 0.011], 0.004);
      soft(into, [s * 0.1, 0.484, 0], SQUARE, [0.015, 0.005, 0.009], 0.004);
      soft(into, back(0.7, 0.082, s * 0.08), axes, [0.018, 0.011, 0.004], 0.0035);
    }
  });
  // The shell's back, as seen from behind: piping, the back plate and its pocket, the headrest's pad.
  part(r, '#6A7179', (into) => {
    const piping = (x, low, high, out, bend) => tube(into, [back(low, out, -x), back(low, out, x), back(high, out, x), back(high, out, -x)], 0.007, { sides: 8, bend, turns: 5, closed: true });
    piping(0.25, 0.02, 0.84, -0.035, 0.05);
    piping(0.108, 0.892, 1.108, -0.024, 0.03);
  });
  part(r, '#474D55', (into) => {
    soft(into, back(0.5, -0.037), axes, [0.2, 0.3, 0.009], 0.008);
    soft(into, back(1.0, -0.028), axes, [0.082, 0.082, 0.009], 0.008);
  });
  part(web, '#22252A', (into) => {
    pad(into, back(0.3, -0.05), [[-1, 0, 0], v, w.map((x) => -x)], [0.17, 0.1, 0.012]);
    tube(into, [back(0.4, -0.054, -0.16), back(0.4, -0.054, 0.16)], 0.007, { sides: 8 });
  });
  part(web, COLOURS.velcro, (into) => block(into, back(0.7, -0.047), axes, [0.03, 0.03, 0.002]));
  part(r, COLOURS.rail, (into) => block(into, back(0.72, -0.047, 0.13), axes, [0.05, 0.016, 0.002]));
  part(r, '#C9CDD1', (into) => tube(into, [[0, 0.472, 0.19], [0, 0.488, 0.19]], (q) => 0.043 - 0.003 * q, { sides: 24, turns: 0 }));
  // The hand controller: its base, boot and shaped grip, a red button under the thumb.
  part(r, COLOURS.dark, (into) => soft(into, [-0.31, 0.73, 0.2], SQUARE, [0.035, 0.0175, 0.045], 0.014));
  part(r, shell, (into) => {
    const grip = [[0.745, 0.2, 0.032], [0.757, 0.202, 0.026], [0.775, 0.205, 0.02], [0.8, 0.21, 0.019], [0.825, 0.215, 0.022], [0.85, 0.22, 0.0205], [0.872, 0.227, 0.025], [0.888, 0.234, 0.024]];
    tube(into, grip.map(([y, z]) => [-0.31, y, z]), (q) => grip[Math.round(q * (grip.length - 1))][2], { sides: 16, turns: 0 });
  });
  part(r, '#C8261E', (into) => soft(into, [-0.31, 0.905, 0.25], SQUARE, [0.008, 0.009, 0.008], 0.007));
  const seat = new THREE.Group();
  seat.name = 'sp-helm';
  seat.position.set(0, CF, SEAT.z);
  parent.add(seat);
  rigMesh(seat, r, made({ roughness: 0.55, metalness: 0.12 }, MOULDED), 'sp-helm-shell');
  rigMesh(seat, hide, made({ roughness: 0.7, metalness: 0 }, HIDE), 'sp-helm-cushions');
  rigMesh(seat, web, made({ roughness: 0.85, metalness: 0 }, WOVEN), 'sp-helm-harness');
  return seat;
}

// The archivist's jump seat, facing the starboard wall: a grey cloth seat on a steel frame with a
// lap belt; its station: a worktop with a lit keypad, and a screen on an arm.
function jumpSeat(into, faces) {
  const [ex, , ez] = JUMP.eye;
  const back = ex + 0.24;
  const forward = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]];
  soft(into.cloth, [back - 0.25, CF + 0.416, ez], SQUARE, [0.23, 0.031, 0.23], 0.028);
  pad(into.cloth, [back - 0.26, CF + 0.444, ez], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [0.2, 0.2, 0.014], { channels: 3 });
  soft(into.cloth, [back - 0.017, CF + 0.81, ez], SQUARE, [0.0295, 0.36, 0.23], 0.028);
  pad(into.cloth, [back - 0.046, CF + 0.79, ez], forward, [0.2, 0.3, 0.016], { channels: 4 });
  soft(into.cloth, [back - 0.017, CF + 1.31, ez], SQUARE, [0.0295, 0.11, 0.14], 0.028);
  pad(into.cloth, [back - 0.046, CF + 1.31, ez], forward, [0.115, 0.085, 0.014]);
  for (const dz of [-0.18, 0.18]) {
    rod(into.steel, [back - 0.45, CF + 0.39, ez + dz], [back - 0.4, CF, ez + dz], 0.012, 6);
    rod(into.steel, [back + 0.02, CF + 0.39, ez + dz], [back + 0.02, CF, ez + dz], 0.012, 6);
    rod(into.steel, [back + 0.02, CF + 0.4, ez + dz], [back + 0.02, CF + 1.17, ez + dz], 0.011, 6);
  }
  cube(into.steel, 0.5, 0.02, 0.02, back - 0.2, CF + 0.03, ez);
  for (const dz of [-1, 1]) strap(into.harness, [back - 0.06, CF + 0.458, ez + dz * 0.2], [back - 0.3, CF + 0.458, ez + dz * 0.03], 0.04, 0.006, [0, 1, 0]);
  // Its back, toward the aisle: the frame's tube round it, a dark panel with a stowage net, Velcro
  // squares and a tag.
  const rear = back + 0.0125;
  tube(into.steel, [[rear + 0.008, CF + 0.42, ez - 0.235], [rear + 0.008, CF + 1.2, ez - 0.235], [rear + 0.008, CF + 1.2, ez + 0.235], [rear + 0.008, CF + 0.42, ez + 0.235]], 0.012, { bend: 0.06, turns: 6 });
  cube(into.dark, 0.006, 0.5, 0.36, rear + 0.003, CF + 0.79, ez, ['-u']);
  for (const y of [0.62, 0.76, 0.9]) cube(into.harness, 0.008, 0.014, 0.36, rear + 0.009, CF + y, ez, ['-u']);
  for (const dz of [-0.12, 0, 0.12]) cube(into.harness, 0.008, 0.34, 0.012, rear + 0.009, CF + 0.73, ez + dz, ['-u']);
  for (const dz of [-0.13, 0.13]) cube(into.velcro, 0.004, 0.028, 0.028, rear + 0.008, CF + 1.1, ez + dz, ['-u']);
  cube(into.white, 0.004, 0.03, 0.1, rear + 0.008, CF + 1.1, ez, ['-u']);
  cube(into.velcro, 0.004, 0.03, 0.03, back + 0.0125 + 0.002, CF + 1.31, ez, ['-u']);
  // The station: its front, worktop and ends, the keypad on its slab, the screen's housing and arm.
  const front = J.station + 0.15;
  const [z0, z1] = [J.z[0] - 0.05, J.z[1] + 0.05];
  quad(into.white, [[front, CF, z0], [front, WORKTOP, z0], [front, WORKTOP, z1], [front, CF, z1]], [1, 0, 0]);
  plate(into.surround, square(-halfAt(WORKTOP) - 0.02, front, z0, z1), WORKTOP);
  soft(into.white, [front, CF + (WORKTOP - CF) / 2, (z0 + z1) / 2], SQUARE, [0.009, (WORKTOP - CF) / 2 - 0.04, (z1 - z0) / 2 - 0.03], 0.008);
  tube(into.dark, [[front, WORKTOP - 0.012, z0], [front, WORKTOP - 0.012, z1]], 0.0145);
  for (const z of [z0, z1]) {
    flat(into.white, [[front, CF], [front, WORKTOP], [-halfAt(WORKTOP), WORKTOP], [-halfAt(CF), CF]], z, z === z0 ? -1 : 1);
    // The rolled nose up its corner and back along the worktop's end, as the consoles have.
    tube(into.surround, [[front, CF + 0.01, z], [front, WORKTOP - 0.006, z], [-halfAt(WORKTOP), WORKTOP - 0.006, z]], 0.012, { bend: 0.03 });
  }
  sheet(faces, keypad, 0, 0, keypad.w, keypad.h, 0, onAtlas(keypad));
  block(into.panel, on(keypad, keypad.w / 2, keypad.h / 2, -0.012), [keypad.a, keypad.u, keypad.n], [keypad.w / 2, keypad.h / 2, 0.011], ['+w']);
  frame(into.panel, keypad, 0, 0, keypad.w, keypad.h, 0.005);
  const f = stationScreen;
  soft(into.dark, on(f, f.w / 2, f.h / 2, -0.018), [f.a, f.u, f.n], [f.w / 2 + 0.018, f.h / 2 + 0.018, 0.017], 0.012);
  frame(into.dark, f, -0.002, -0.002, f.w + 0.002, f.h + 0.002, 0.005);
  const foot = [J.station - 0.09, WORKTOP, f.origin[2] - f.w / 2];
  rod(into.steel, on(f, f.w / 2, 0.03, -0.034), foot, 0.014, 14);
  soft(into.dark, [foot[0], WORKTOP + 0.008, foot[2]], SQUARE, [0.04, 0.012, 0.05], 0.01);
}

// The panel: its three faces on their slabs with hoods along their tops, the glare shield and grab
// bar over them, the kick panel under the centre and pedestals under the wings; the balls' bezels,
// the nuts of every toggle, the knobs, the guards, the handles and the screens.
function panel(into, faces, glow, movers, lights, own) {
  for (const f of [centre, portWing, starboardWing]) {
    sheet(faces, f, 0, 0, f.w, f.h, 0, onAtlas(f));
    soft(into.panel, on(f, f.w / 2, f.h / 2, -0.0305), [f.a, f.u, f.n], [f.w / 2, f.h / 2, 0.029], 0.008);
    frame(into.surround, f, 0.003, 0.003, f.w - 0.003, f.h - 0.003, 0.006);
    soft(into.hide, on(f, f.w / 2, f.h + 0.012, -0.02), [f.a, f.u, f.n], [f.w / 2 + 0.004, 0.014, 0.037], 0.013);
  }
  const lip = on(centre, 0, centre.h + 0.024, 0);
  soft(into.hide, [0, lip[1] + 0.01, (lip[2] + GLARE) / 2], SQUARE, [0.73, 0.0175, (GLARE - lip[2] + 0.04) / 2], 0.017);
  // The grab bar: 25 mm, hung 0.03 under the hood's top edge (0.05 ran across the nameplate) on standoffs, so it reads against the
  // panel and never across the horizon.
  const bar = lip[1] + 0.0275 - 0.03;
  const barZ = lip[2] - 0.04;
  const ends = [[0.31, bar, barZ + 0.045], [0.3, bar, barZ], [-0.3, bar, barZ], [-0.31, bar, barZ + 0.045]];
  tube(into.rail, ends, 0.0125, { sides: 14, bend: 0.02 });
  for (const s of [-1, 1]) cube(into.steel, 0.03, 0.03, 0.04, s * 0.31, bar, barZ + 0.04);
  const foot = on(centre, 0, 0, -0.06);
  quad(into.dark, [[PANEL.half, foot[1], foot[2]], [-PANEL.half, foot[1], foot[2]], [-PANEL.half, CF, GLARE - 0.05], [PANEL.half, CF, GLARE - 0.05]], [0, -0.5, -1]);
  rod(into.steel, [-0.28, CF + 0.12, GLARE - 0.22], [0.28, CF + 0.12, GLARE - 0.22], 0.015, 8);
  const under = on(centre, 0, 0)[1] - 0.05;
  for (const s of [-1, 1]) {
    soft(into.panel, [s * (PANEL.half + 0.18), (under + CF) / 2, (12.42 + GLARE) / 2], SQUARE, [0.17, (under - CF) / 2, (GLARE - 12.42) / 2], 0.03, 3);
    soft(into.panel, [s * (PANEL.half + 0.18), (under + CF) / 2, 12.42], SQUARE, [0.12, (under - CF) / 2 - 0.05, 0.007], 0.006);
  }

  // The wings: the balls' bezels and holders, the drums, the toggles in their groups with their
  // lamps, the lift's handle, the guarded switches.
  own.groups = {};
  own.balls = [];
  for (const [f, layout] of [[portWing, WINGS.port], [starboardWing, WINGS.starboard]]) {
    const { ball } = layout;
    frame(into.dark, f, ball.s - 0.059, ball.v - 0.059, ball.s + 0.059, ball.v + 0.059, 0.013, 0.008, 0.022);
    const holder = new THREE.Group();
    holder.position.set(...on(f, ball.s, ball.v, 0.004));
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.a), new THREE.Vector3(...f.u), new THREE.Vector3(...f.n)));
    own.balls.push(holder);
    const d = layout.drum;
    frame(into.dark, f, d.s0 - 0.003, d.v0 - 0.003, d.s1 + 0.003, d.v1 + 0.003, 0.004, 0.001, 0.006);
    sheet(glow, f, d.s0, d.v0, d.s1, d.v1, 0.003, onScreens(REGION[d.region], d.s0, d.v0, d.s1, d.v1));
    for (const g of layout.groups) {
      const entry = { toggles: [], lamps: [], off: false, fired: [] };
      g.keys.forEach((key, i) => {
        const s = keyAt(g, i);
        rod(into.steel, on(f, s, g.v, 0), on(f, s, g.v, 0.006), 0.0065, 6);
        entry.toggles.push(bat(movers, f, s, g.v));
        entry.lamps.push(part(lights, LAMPS.green, (heap) => sheet(heap, f, s - 0.006, g.v + 0.034, s + 0.006, g.v + 0.044, 0.002, unlit)));
      });
      if (g.lever) {
        const s = g.lever.s;
        const pivot = on(f, s, g.v, 0.004);
        own.liftLever = part(movers, '#E8E2CF', (heap) => {
          rod(heap, pivot, add(pivot, f.n, 0.03), 0.004, 6);
          soft(heap, add(pivot, f.n, 0.034), [f.a, f.u, f.n], [0.022, 0.006, 0.006], 0.0055);
        }, { way: f.n });
        own.liftLamp = part(lights, LAMPS.amber, (heap) => sheet(heap, f, s - 0.026, g.v + 0.016, s + 0.026, g.v + 0.021, 0.002, unlit));
      }
      own.groups[g.id] = entry;
    }
    const gd = layout.guard;
    rod(into.steel, on(f, gd.s, gd.v, 0), on(f, gd.s, gd.v, 0.006), 0.0065, 6);
    bat(movers, f, gd.s, gd.v, -UPWARD);
    part(movers, '#C8261E', (heap) => {
      soft(heap, on(f, gd.s, gd.v + 0.002, 0.029), [f.a, f.u, f.n], [0.014, 0.021, 0.004], 0.0035);
      for (const ds of [-1, 1]) block(heap, on(f, gd.s + ds * 0.012, gd.v + 0.002, 0.015), [f.a, f.u, f.n], [0.002, 0.02, 0.015]);
    });
    if (layout.dial) {
      knob(into.dark, f, layout.dial.s + 0.05, layout.dial.v, 0.009, 0.012, 14);
      rim(into.dark, f, layout.dial.s, layout.dial.v, layout.dial.r * 1.2, 0.0035);
    }
  }
  // DEPART: a yellow T-handle that pulls out; HOME: a green-lit button that pushes in.
  const sw = starboardWing;
  const { depart, home } = WINGS.starboard;
  const handle = on(sw, depart.s, depart.v, 0.004);
  own.depart = part(movers, '#E7B416', (heap) => {
    rod(heap, handle, add(handle, sw.n, 0.035), 0.006, 10);
    soft(heap, add(handle, sw.n, 0.04), [sw.a, sw.u, sw.n], [0.035, 0.009, 0.008], 0.0075);
  }, { way: sw.n });
  own.departLamp = part(lights, LAMPS.amber, (heap) => sheet(heap, sw, depart.s - 0.035, depart.v - 0.037, depart.s + 0.035, depart.v - 0.031, 0.002, unlit));
  rod(into.dark, on(sw, home.s, home.v, 0), on(sw, home.s, home.v, 0.012), 0.024, 24);
  rim(into.dark, sw, home.s, home.v, 0.021, 0.004);
  own.home = part(lights, LAMPS.green, (heap) => {
    rod(heap, on(sw, home.s, home.v, 0.008), on(sw, home.s, home.v, 0.02), 0.017, 20);
    cap(heap, on(sw, home.s, home.v, 0.02), sw.n, 0.017, 20);
  }, { way: sw.n });

  // The centre: the catalogue and gauge screens (the sessions screen is the monitor, built on its
  // own), their soft keys with REPLY among them, the caution lamps, the switch row and two knobs.
  own.softKeys = [];
  frame(into.dark, centre, 0.01, 0.286, centre.w - 0.01, 0.569, 0.006);
  SCREEN_ROW.at.forEach((s, i) => {
    const name = SCREEN_ROW.names[i];
    const [s0, s1] = [s - SCREEN_ROW.w / 2, s + SCREEN_ROW.w / 2];
    if (name !== 'sessions') sheet(glow, centre, s0, SCREEN_ROW.v0, s1, SCREEN_ROW.v1, 0.005, onScreens(REGION[name], s0, SCREEN_ROW.v0, s1, SCREEN_ROW.v1));
    frame(into.dark, centre, s0 - 0.004, SCREEN_ROW.v0 - 0.004, s1 + 0.004, SCREEN_ROW.v1 + 0.004, 0.0055, 0.002, 0.014);
    SOFT.keys[i].forEach((key, j) => {
      const sk = softAt(i, j);
      const reply = name === 'sessions' && key === 'REPLY';
      rod(into.dark, on(centre, sk, SOFT.v, 0), on(centre, sk, SOFT.v, 0.004), 0.013, 4);
      const item = part(lights, reply ? LAMPS.blue : '#DDE6EA', (heap) => sheet(heap, centre, sk - 0.009, SOFT.v - 0.0055, sk + 0.009, SOFT.v + 0.0055, 0.006, unlit), { way: centre.n });
      if (reply) own.reply = item;
      else own.softKeys.push(item);
    });
  });
  own.caution = CAUTION.words.map((legend, i) => {
    const [s, v] = cautionAt(i);
    block(into.dark, on(centre, s + CAUTION.w / 2, v + CAUTION.h / 2, 0), [centre.a, centre.u, centre.n], [CAUTION.w / 2 + 0.0015, CAUTION.h / 2 + 0.0015, 0.002], ['-w']);
    return part(lights, i ? LAMPS.green : LAMPS.amber, (heap) => sheet(heap, centre, s, v, s + CAUTION.w, v + CAUTION.h, 0.003, unlit));
  });
  for (const s of ROW.s) {
    rod(into.steel, on(centre, s, ROW.v, 0), on(centre, s, ROW.v, 0.006), 0.0065, 6);
    bat(movers, centre, s, ROW.v);
  }
  for (const s of [0.11, 0.63]) {
    knob(into.dark, centre, s + 0.06, 0.205, 0.011, 0.014, 14);
    rim(into.dark, centre, s, 0.205, 0.041);
  }
}

// The overhead panel: its housing up against the glass, its face, breakers, switches (the cabin
// lamps' among them) and lamps, and its struts to the crown.
function overheadPanel(into, faces, movers, lights, own) {
  const f = overhead;
  sheet(faces, f, 0, 0, f.w, f.h, 0, onAtlas(f));
  soft(into.surround, on(f, f.w / 2, f.h / 2, -0.068), [f.a, f.u, f.n], [f.w / 2 + 0.014, f.h / 2 + 0.014, 0.066], 0.022, 3);
  frame(into.surround, f, 0, 0, f.w, f.h, 0.007);
  for (const s of [0.08, f.w - 0.08]) rod(into.dark, on(f, s, f.h / 2, -0.12), [on(f, s, 0, 0)[0], CANOPY_TOP - 0.03, on(f, s, f.h / 2, 0)[2]], 0.01, 10);
  for (let row = 0; row < BREAKERS.v.length; row += 1) {
    for (let i = 0; i < BREAKERS.n; i += 1) {
      const s = BREAKERS.s0 + i * BREAKERS.step;
      const out = hash(row * 31 + i) > 0.85 ? 0.016 : 0.01;
      rod(into.harness, on(f, s, BREAKERS.v[row], 0), on(f, s, BREAKERS.v[row], out), 0.006, 12);
      cap(into.steel, on(f, s, BREAKERS.v[row], out), f.n, 0.006, 12);
    }
  }
  SWITCHES.s.forEach((s, i) => {
    rod(into.steel, on(f, s, SWITCHES.v, 0), on(f, s, SWITCHES.v, 0.006), 0.0075, 12);
    const item = bat(movers, f, s, SWITCHES.v, UPWARD, i ? '#D9DDE0' : '#7CCBFF');
    if (!i) own.lampSwitch = item;
  });
  own.annunciators = [];
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < ANNUNCIATORS.n; i += 1) {
      const s = ANNUNCIATORS.s0 + i * ANNUNCIATORS.step;
      const v = ANNUNCIATORS.v + row * 0.032;
      own.annunciators.push(part(lights, (i + row) % 3 ? LAMPS.green : LAMPS.blue, (heap) => sheet(heap, f, s - 0.022, v - 0.01, s + 0.022, v + 0.01, 0.003, unlit)));
    }
  }
}

// The archivist's keypad keys, lit green, and the station's screen.
function stationKeys(glow, lights, own) {
  own.keys = KEYS.words.map((legend, i) => {
    const [s, v] = keyOf(i);
    return part(lights, i < 5 ? LAMPS.green : '#BDF5D2', (heap) => sheet(heap, keypad, s, v, s + 0.036, v + 0.016, 0.003, unlit));
  });
  const f = stationScreen;
  sheet(glow, f, 0, 0, f.w, f.h, 0.002, onScreens(REGION.index, 0, 0, f.w, f.h));
}

// Green and blue status lamps in a row along each wall, over the consoles.
function statusLamps(lights, own) {
  own.status = [];
  const y = SPRING - 0.15;
  for (const s of [-1, 1]) {
    const x = s * (halfAt(y + 0.009) - 0.006);
    for (let z = 9.75, i = 0; z < 12.3; z += 0.32, i += 1) {
      own.status.push(part(lights, i % 2 ? LAMPS.blue : LAMPS.green, (heap) => quad(heap, [[x, y - 0.009, z - 0.009], [x, y + 0.009, z - 0.009], [x, y + 0.009, z + 0.009], [x, y - 0.009, z + 0.009]], [-s, 0, 0])));
    }
  }
}

export function build({ zones, parts }) {
  const zone = zones.cockpit;
  const mats = surfaces();
  const own = { last: null, now: 0, slide: 0, jumpAt: null, night: false, pad: parts?.lift?.pad ?? null, screens: { texture: null, shown: {}, dirty: false, at: -1 } };
  const into = { lining: bin(), floor: bin(), carpet: bin(), white: bin(), panel: bin(), surround: bin(), rib: bin(), steel: bin(), dark: bin(), rail: bin(), velcro: bin(), harness: bin(), cushion: bin(), cloth: bin(), hide: bin() };
  const faces = bin();
  const glow = bin();
  const monitor = bin();
  const line = bin();
  const movers = rig();
  const lights = rig();
  stair(into, faces);
  enclosure(into, line);
  sideConsole(into, faces, portConsole, 1, CONSOLE.port[0], CONSOLE.port[1], BAYS.port);
  sideConsole(into, faces, starboardConsole, -1, CONSOLE.starboard[0], CONSOLE.starboard[1], BAYS.starboard);
  canopy(zone, into, line);
  panel(into, faces, glow, movers, lights, own);
  overheadPanel(into, faces, movers, lights, own);
  jumpSeat(into, faces);
  stationKeys(glow, lights, own);
  statusLamps(lights, own);
  // The pilot's seat's rails, with their stops.
  for (const s of [-1, 1]) {
    cube(into.steel, 0.035, 0.03, SEAT.rails[1] - SEAT.rails[0], s * 0.15, CF + 0.015, (SEAT.rails[0] + SEAT.rails[1]) / 2, ['-v']);
    for (const z of SEAT.rails) cube(into.dark, 0.05, 0.05, 0.03, s * 0.15, CF + 0.025, z);
  }
  meshes(zone, into, { ...mats, cloth: solid(COLOURS.seat, 0.9, CLOTH), hide: solid(COLOURS.dark, 0.75, HIDE) }, 'cockpit');
  // The faces of the panel and consoles, one picture; the screens, another, the monitor among them.
  mesh(zone, faces, new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.62, metalness: 0.12 }), 'sp-cockpit-faces');
  own.screens.texture = canvasTex(SCREENS.w, SCREENS.h, (pen, w, h) => {
    pen.fillStyle = INK.glass;
    pen.fillRect(0, 0, w, h);
  });
  const glassy = new THREE.MeshBasicMaterial({ map: own.screens.texture, toneMapped: false, fog: false });
  mesh(zone, glow, glassy, 'sp-cockpit-screens');
  const [m0, m1] = [SCREEN_ROW.at[1] - SCREEN_ROW.w / 2, SCREEN_ROW.at[1] + SCREEN_ROW.w / 2];
  sheet(monitor, centre, m0, SCREEN_ROW.v0, m1, SCREEN_ROW.v1, 0.005, onScreens(REGION.sessions, m0, SCREEN_ROW.v0, m1, SCREEN_ROW.v1));
  mesh(zone, monitor, glassy, 'sp-monitor');
  own.lineMaterial = basic(LAMPS.white, { fog: false });
  mesh(zone, line, own.lineMaterial, 'sp-cockpit-lamp-line');
  own.movers = movers;
  own.lights = lights;
  rigMesh(zone, movers, made({ roughness: 0.38, metalness: 0.55 }, TURNED), 'sp-cockpit-switches');
  rigMesh(zone, lights, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }), 'sp-cockpit-lamps');
  for (const item of movers.items) if (item.axis) pose(movers, item, item.rest);
  // The attitude balls, sky over ground.
  const ballMap = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#ECEBE4';
    pen.fillRect(0, 0, w, h / 2);
    pen.fillStyle = '#2B2F35';
    pen.fillRect(0, h / 2, w, h / 2);
    for (let i = 1; i < 6; i += 1) {
      for (const sign of [-1, 1]) {
        pen.strokeStyle = sign < 0 ? '#3A3F45' : '#D8D8D0';
        pen.lineWidth = 1.5;
        pen.beginPath();
        pen.moveTo(0, h / 2 + sign * i * (h / 12));
        pen.lineTo(w, h / 2 + sign * i * (h / 12));
        pen.stroke();
      }
    }
    for (let i = 0; i < 12; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(120, 120, 120, 0.6)' : '#C8261E';
      pen.fillRect((i / 12) * w, 0, 1.5, h);
    }
    pen.fillStyle = '#E7B416';
    pen.fillRect(0, h / 2 - 1.5, w, 3);
  });
  const ballMaterial = new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.35, metalness: 0.05 });
  for (const holder of own.balls) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.046, 32, 20), ballMaterial);
    ball.name = 'sp-attitude';
    holder.add(ball);
    holder.userData.ball = ball;
    zone.add(holder);
  }
  own.seat = pilotSeat(zone);
  // The lamps: the canopy lamp on the crown, and the panel's glow.
  const [canopyAt, panelAt] = LAYOUT.lamps.cockpit;
  own.lamps = {
    canopy: { light: lamp(zone, canopyAt, LAMPS.white, { power: 4.5, distance: 5.5, lens: false }), power: 4.5, colour: new THREE.Color(LAMPS.white) },
    panel: { light: lamp(zone, panelAt, '#BFE6FF', { power: 2.2, distance: 3.2, lens: false }), power: 2.2, colour: new THREE.Color('#BFE6FF') },
  };
  // What the owner points at.
  const yaw = (f) => Math.atan2(f.n[0], f.n[2]);
  const { depart, home, groups } = WINGS.starboard;
  hitBox(zone, 'sp-helm-seat', 0.6, 0.62, 0.6, 0, CF + 0.72, SEAT.z);
  hitBox(zone, 'sp-jump-seat', 0.5, 0.9, 0.5, JUMP.eye[0] - 0.04, CF + 0.6, JUMP.eye[2]);
  hitBox(zone, 'sp-depart', 0.1, 0.1, 0.1, ...on(starboardWing, depart.s, depart.v, 0.03), yaw(starboardWing));
  hitBox(zone, 'sp-home', 0.08, 0.08, 0.08, ...on(starboardWing, home.s, home.v, 0.02), yaw(starboardWing));
  hitBox(zone, 'sp-reply', 0.05, 0.04, 0.05, ...on(centre, softAt(1, 1), SOFT.v, 0.01), 0);
  hitBox(zone, 'sp-lift', 0.08, 0.08, 0.08, ...on(starboardWing, groups[0].lever.s, groups[0].v, 0.025), yaw(starboardWing));
  for (const [f, layout] of [[portWing, WINGS.port], [starboardWing, WINGS.starboard]]) {
    for (const g of layout.groups) {
      const [s0, s1] = [keyAt(g, 0), keyAt(g, g.keys.length - 1)];
      hitBox(zone, `sp-toggles-${g.id}`, s1 - s0 + 0.05, 0.07, 0.06, ...on(f, (s0 + s1) / 2, g.v + 0.005, 0.02), yaw(f));
    }
  }
  hitBox(zone, 'sp-overhead', 0.12, 0.06, 0.08, ...on(overhead, SWITCHES.s[0], SWITCHES.v, 0.02), 0);
  return own;
}

///////////////
// Controls
///////////////

// A group's toggles thrown in a ripple, one after the next, and what each does as it goes over.
function throwGroup(id, effect = () => {}) {
  return (p, own, state) => {
    const g = own?.groups?.[id];
    if (!g) return;
    g.off = !!state?.on;
    const [from, to] = g.off ? [UPWARD, -UPWARD] : [-UPWARD, UPWARD];
    const count = `${state?.count ?? 0}`;
    g.toggles.forEach((item, k) => {
      const done = clamp(p * (g.toggles.length + 1) - k);
      pose(own.movers, item, from + (to - from) * done);
      if (done >= 0.5 && g.fired[k] !== count) {
        g.fired[k] = count;
        effect(k, own, g.off);
      }
    });
  };
}

export const controls = [
  { id: 'helm', part: 'sp-helm-seat', kind: 'seat', act: 'sit', label: "Pilot's seat: sit", seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  { id: 'jump-seat', part: 'sp-jump-seat', kind: 'seat', act: 'sit', label: "Archivist's jump seat: sit at the index", seat: { eye: JUMP.eye, look: JUMP.look, stand: JUMP.stand } },
  { id: 'depart', part: 'sp-depart', kind: 'lever', act: 'depart', label: 'DEPART handle: take off', seconds: 1.0, move: (p, own) => pose(own?.movers, own?.depart, 0.03 * there(p)) },
  { id: 'home', part: 'sp-home', kind: 'button', act: 'home', label: 'HOME: set course for home', seconds: 0.5, move: (p, own) => pose(own?.lights, own?.home, -0.008 * there(p)) },
  { id: 'sessions', part: 'sp-monitor', kind: 'screen', act: 'sessions', label: 'Sessions screen: every session' },
  { id: 'reply', part: 'sp-reply', kind: 'button', act: 'reply', label: 'REPLY: answer the latest session', seconds: 0.4, move: (p, own) => pose(own?.lights, own?.reply, -0.004 * there(p)) },
  { id: 'lift', part: 'sp-lift', kind: 'lever', act: 'doors', label: 'Lift handle: lower or raise the pad', seconds: 0.8, move: (p, own) => pose(own?.movers, own?.liftLever, 0.028 * there(p)) },
  { id: 'toggles-platters', part: 'sp-toggles-platters', kind: 'switch', label: 'PLATTERS: throw the five, and each platter indexes', seconds: 1.2, move: throwGroup('platters', (k, own) => nudge(k, own.now)) },
  { id: 'toggles-core', part: 'sp-toggles-core', kind: 'switch', label: 'CORE: throw the three, and the core pulses', seconds: 0.8, move: throwGroup('core', (k, own) => k === 2 && pulse(own.now)) },
  { id: 'toggles-lift', part: 'sp-toggles-lift', kind: 'switch', label: 'LIFT: pad, threads and floodlamps', seconds: 0.8, move: throwGroup('lift') },
  { id: 'toggles-engines', part: 'sp-toggles-engines', kind: 'switch', label: 'ENGINES: the three ignition switches', seconds: 0.8, move: throwGroup('engines') },
  {
    id: 'cabin-lamps',
    part: 'sp-overhead',
    kind: 'switch',
    label: 'CABIN LAMPS: day or night',
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own?.lampSwitch) return;
      own.night = !!state?.on;
      const [from, to] = own.night ? [UPWARD, -UPWARD] : [-UPWARD, UPWARD];
      pose(own.movers, own.lampSwitch, from + (to - from) * clamp(p));
    },
  },
];

///////////////
// Every frame aboard
///////////////

const GREEN = new THREE.Color(LAMPS.green);
const AMBER = new THREE.Color(LAMPS.amber);
const RED = new THREE.Color(LAMPS.red);
const VIOLET = new THREE.Color('#C9C2FF');
const OFF = new THREE.Color('#1E2A24');
const EMBER = new THREE.Color('#3A2A10');

export function idle(t, own, drive = {}) {
  if (!own?.seat || !own.movers?.mesh) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flying = phase !== 'docked';
  const waiting = !!drive.cloister;

  // The seat: back on its rails while the owner stands near it on the deck, forward once they sit.
  const feet = drive.feet;
  const near = feet && !drive.seated && feet.y > CF - 0.3 && Math.hypot(feet.x - HELM.eye[0], feet.z - SEAT.z) < SEAT.near;
  own.slide += clamp((near ? -SEAT.back : 0) - own.slide, -0.6 * dt, 0.6 * dt);
  own.seat.position.z = SEAT.z + own.slide;

  // The hull's levels, read: each platter's angle and how fast it turns, and the core.
  const level = levels(drive, t);
  own.spin ??= level.spin.slice();
  own.speed = level.spin.map((a, i) => {
    const d = ((((a - own.spin[i]) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
    return (own.speed?.[i] ?? 0) * 0.85 + (dt > 0 ? Math.abs(d) / dt : 0) * 0.15;
  });
  own.spin = level.spin.slice();

  // The jump lights the deck from outside; the cabin lamps dim at night.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const sky = own.jumpAt === null ? { amount: 0 } : shine(clamp((t - own.jumpAt) / JUMP_SECONDS));
  const { canopy, panel } = own.lamps;
  canopy.light.intensity = canopy.power * (own.night ? 0.22 : 1) + 14 * sky.amount;
  canopy.light.color.copy(canopy.colour).lerp(VIOLET, sky.amount);
  panel.light.intensity = panel.power * (own.night ? 1.4 : 1) * (waiting ? 1 + 0.3 * Math.sin(t * 5) : 1);
  own.lineMaterial.color.set(LAMPS.white).multiplyScalar(own.night ? 0.18 : 1);

  // The balls: level on the berth, rolling and pitching a little in flight, turning in the jump.
  own.balls.forEach((holder, i) => {
    const sway = flying ? 1 : 0.15;
    holder.userData.ball.rotation.set(0.12 * sway * Math.sin(t * 0.37 + i), phase === 'jump' ? t * 2.2 : 0.3 * Math.sin(t * 0.05 + i), 0.2 * sway * Math.sin(t * 0.23 + i * 2));
  });

  // The lamps: each group's over its toggles, the pad's by where the pad is; the handles' wells;
  // caution, overhead and the walls' status lamps; the archivist's keys.
  const L = own.lights;
  for (const [id, g] of Object.entries(own.groups)) {
    g.lamps.forEach((item, k) => {
      let colour = GREEN;
      if (id === 'engines' && flying) colour = AMBER;
      if (id === 'lift' && k === 0 && own.pad) colour = own.pad.position.y > F - 0.05 ? GREEN : AMBER;
      shade(L, item, g.off ? OFF : colour, 0.95);
    });
  }
  const padMoving = own.pad && own.pad.position.y > 0.02 && own.pad.position.y < F - 0.02;
  shade(L, own.liftLamp, padMoving && Math.sin(t * 8) > 0 ? AMBER : OFF);
  shade(L, own.departLamp, phase === 'lift' || phase === 'jump' ? AMBER : OFF);
  shade(L, own.home, GREEN, phase === 'orbit' ? 1 : 0.45);
  own.caution.forEach((item, i) => {
    if (i === 0) shade(L, item, waiting && (t * 2.4) % 1 < 0.55 ? RED : EMBER);
    else if (i === 10) shade(L, item, phase === 'jump' ? VIOLET : OFF);
    else if (i === 9) shade(L, item, flying ? AMBER : OFF);
    else shade(L, item, hash(i * 7) > 0.35 ? GREEN : OFF, 0.8);
  });
  const tick = Math.floor(t * (flying ? 3 : 0.8));
  own.annunciators.forEach((item, i) => shade(L, item, hash(i * 13 + (i % 4 === 0 ? tick : 0)) > 0.3 ? item.colour : OFF, 0.9));
  own.status.forEach((item, i) => shade(L, item, item.colour, i % 5 === 0 && Math.sin(t * 1.7 + i) > 0.6 ? 0.2 : 0.9));
  const cursor = Math.floor(t / 1.3);
  own.keys.forEach((item, i) => shade(L, item, item.colour, i === cursor % 5 ? 1 : 0.55));
  own.softKeys.forEach((item) => shade(L, item, item.colour, own.night ? 0.5 : 0.8));
  shade(L, own.reply, LAMPS.blue, 0.9);

  // The screens, painted again only when what they show has changed, a few times a second at most.
  const sessions = drive.sessions ?? [];
  const page = Math.floor(t / 5);
  const view = { phase, sessions, empty: !!drive.empty, page, cursor, spin: own.spin, speed: own.speed, core: level.core };
  repaint(own, 'sessions', JSON.stringify([phase, view.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), (pen, w, h) => drawSessions(pen, w, h, view));
  if (t - own.screens.at > 0.25) {
    own.screens.at = t;
    repaint(own, 'catalogue', `${page}|${cursor}`, (pen, w, h) => drawCatalogue(pen, w, h, view));
    const notch = TAU / 48;
    repaint(own, 'gauges', [...own.spin.map((a) => Math.round(a / notch)), ...own.speed.map((s) => Math.round(s * 4)), Math.round(level.core * 100)].join(), (pen, w, h) => drawGauges(pen, w, h, view));
    repaint(own, 'index', `${cursor}|${own.speed.map((s) => (s > 1 ? 1 : 0)).join('')}`, (pen, w, h) => drawIndex(pen, w, h, view));
    const core = level.core * 100;
    repaint(own, 'drumPort', Math.round(core * 20), (pen, w, h) => drawDrums(pen, w, h, core));
    const pad = own.pad ? own.pad.position.y * 100 : F * 100;
    repaint(own, 'drumStarboard', Math.round(pad * 2), (pen, w, h) => drawDrums(pen, w, h, pad));
  }
  if (own.screens.dirty) {
    own.screens.dirty = false;
    own.screens.texture.needsUpdate = true;
  }
}

export function cockpit() {
  return {};
}