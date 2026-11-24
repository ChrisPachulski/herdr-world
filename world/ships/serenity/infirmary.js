// The lower deck, the aft hall and the engine room (design.md, "Lower deck, aft hall, engine room";
// frames 28, 29 and 32 to 39).
//
// Through the small oval door under the bay's aft catwalk is the lower deck. The common area is warm
// tan and amber (frames 33, 34): a mustard couch on a red rug with a white footlocker for a table,
// a red plastic stool with a mushroom lamp on it, an amber dome lamp hung over them with a net basket
// beside it, a heavy beam and a duct across the ceiling. The steep port stair rises aft through the
// deck overhead from an oval door at its foot, open treads between steel cables. To starboard the
// infirmary (frames 35, 36) behind its angled window, lit cyan from inside, its glass door in the
// window: white tile, the surgical table on its pedestal under a jointed lamp on a ceiling track,
// counters with glass-fronted cabinets over them and a cyan strip under each, the monitor, a
// microscope, a porthole. Aft, the short hall of the passenger dorms (frame 32): amber-paned doors,
// two shut to port and the open one to starboard, its bunk and table, and at the hall's end the big
// amber blind lit from behind.
//
// Upstairs, the aft hall (frames 28, 29, 37): blue-grey boxy panels, a grating floor, white tube
// lamps, ducts overhead; the galley's stair comes down along its starboard wall and the lower deck's
// up through its floor to port; at its aft end the oval door of the engine room. The engine room
// (frames 38, 39) is the round room in the rear section: red-brown iron ribbed in arches, lit mesh
// panels between the ribs, glass lamps hung from the vault, the big disc on the aft wall and before
// it the dark spoked core, turning about the ship's long axis over a glowing slot in the floor,
// fenced off by a grille. Kaylee's hammock is slung on the starboard side, the workbench and its
// lathe are to port, and by the door the engine's panel with the lever that spins the core up.
//
// Everything is in the room's coordinates (plan.js): the bay's floor at y = 0, the nose toward +z,
// port toward +x. The areas and doorways are the plan's, handed on as plan.js writes them.
import { THREE, basic, std, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, UP, BAY, GALLEY, wall } from './plan.js';
import { FACE, HAN, LAMPS, bin, quad, block, cube, rod, pipe, mesh, hitBox, lining, rib, section, stair, oval, cableRail, plate, painted, grime, surfaces, fill, gate, ranked, sessionKey, STATE, WORD, EMPTY, blink, hash } from './kit.js';

export const AREAS = ALL.infirmary;
export const DOORWAYS = WAYS.infirmary;

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// Measures
///////////////

// The lower deck.
const FORE = LAYOUT.lower.fore;                                 // its forward wall, the bay's aft bulkhead from aft
const CEIL = LAYOUT.lower.ceiling;                              // its ceiling, under the aft hall's floor
const PORT = 3.55;                                              // the common area's port wall, and the aft hall's
const PANE = -0.93;                                             // the middle of the infirmary's window wall
const INF = LAYOUT.infirmary;
const IN = { x0: -4.15, fore: -9.15, aft: -12.45, ceiling: 3.0 };  // the infirmary's walls and its dropped ceiling of tiles
const GAP = INF.gap;                                            // its glass door in the window wall
const DOOR_HIGH = 2.2;
const SLIDE = 1.08;                                             // how far the glass door slides aft to open
const BED = LAYOUT.medBed;
const PAD = 0.86;                                               // the surgical table's top
const MON = LAYOUT.medMonitor;
const TRACK = { y: IN.ceiling - 0.05, z: -11.55 };              // the lamp's track across the ceiling, at the bed's head
const DH = { star: -0.95, port: 1.55, fore: LAYOUT.dormHall.z[0], aft: -14.95 };  // the dorm hall's walls
const DORM = LAYOUT.dorm;
const ROOM = { x0: -3.5, fore: -12.85, aft: -14.8, ceiling: 2.6 };  // the open dorm's walls
const LEAF = { wide: 0.78, high: 2.05 };                        // a dorm's door
const P = LAYOUT.stair;                                         // the port stair, rising aft from the lower deck to the aft hall
const WELL = { x: 2.2, fore: P.foot + 0.2, back: -13.48 };      // the hole it climbs through, in the aft hall's floor
const STAIR_DOOR = { z: P.foot, x0: 1.9, half: 0.1 };           // the partition across its foot, with the oval door
const stairY = (z) => clamp((UP * (P.foot - z)) / (P.foot - P.head), BAY, UP);
const under = (z) => stairY(z) - 0.3;                          // the stair's underside

// The aft hall.
const AH = LAYOUT.aftHall;
const HALL = { star: -2.55, port: PORT, ceiling: UP + 2.6 };
const GS = LAYOUT.galleyStair;
const SHAFT = { x: [-2.55, -1.2], fore: -8.85, aft: -13.0, top: 9.3 };  // the galley stair's shaft, through the hall's ceiling: the landing level with the galley, then the stair

// The engine room.
const E = LAYOUT.engine;
const CORE = LAYOUT.core;
const RIBS = [-14.95, -15.85, -16.75, -17.65, -18.55, -19.45, -20.2];
const TROUGH = { half: 1.0, low: UP - 0.26, glow: [-19.2, -20.2] };  // the trough under the middle grating, glowing under the core
const DISC = { at: [0, CORE.at[1], E.aft], r: [0.42, 1.75, 2.35] };  // the disc on the aft wall: its hub, its face and its ring
const H = LAYOUT.hammock;
const SAG = 0.5;
const W = LAYOUT.workbench;
const DESK = UP + 0.88;
const LEVER = LAYOUT.lever;
const PANEL = { x: [1.02, 1.62], z: [E.fore - 0.04, E.fore - 0.42], top: UP + 1.3 };  // the engine's panel by the door
const RUN = { up: 2, hold: 6, down: 4 };                                             // the lever's run: up to full spin, held, and back down

// The oval doors, as the plan's doorways place them.
const way = (id) => [...WAYS.cargo, ...WAYS.infirmary].find((doorway) => doorway.id === id);
const OVALS = {
  bayLower: { at: way('bay-lower').at, wide: 1.24, high: 2.24, rim: 0.16, deep: 0.28 },
  bayAft: { at: way('bay-aft').at, wide: 1.24, high: 2.14, rim: 0.16, deep: 0.28 },
  engine: { at: way('aft-engine').at, wide: 1.2, high: 2.1, rim: 0.2, deep: 0.32 },
  stair: { at: way('lower-aft').at, wide: 1.0, high: 2.3, rim: 0.14, deep: 0.24 },
};

///////////////
// Small makers
///////////////

// A heap of triangles for each material, made on first asking.
const heaps = () => new Proxy({}, { get: (made, name) => (typeof name === 'string' ? (made[name] ??= bin()) : undefined) });

// Every heap made into a mesh of its material, named serenity-<prefix>-<name>.
function lay(zone, made, materials, prefix) {
  for (const [name, into] of Object.entries(made)) {
    if (!materials[name]) throw new Error(`infirmary.js: no material ${name}`);
    mesh(zone, into, materials[name], `serenity-${prefix}-${name}`);
  }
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
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A flat outline [[u, v], ...] (with holes) laid into the room by `at(u, v)`, facing `facing`.
function flat(into, points, at, facing, holes = []) {
  const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => at(p.getX(k), p.getY(k)));
    const order = dot(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...facing);
      into.uv.push(p.getX(index[i + k]), p.getY(index[i + k]));
    }
  }
  geometry.dispose();
}

// A wall across the room at z ([x, y] outline), and one along it at x ([z, y] outline).
const acrossZ = (into, points, z, facing, holes) => flat(into, points, (x, y) => [x, y, z], [0, 0, facing], holes);
const alongX = (into, points, x, facing, holes) => flat(into, points, (z, y) => [x, y, z], [facing, 0, 0], holes);
const box2 = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

// The faces lining a hole [[z, y], ...] through a wall along x from x0 to x1, each facing into it.
function revealX(into, hole, x0, x1) {
  const c = hole.reduce((sum, [z, y]) => [sum[0] + z / hole.length, sum[1] + y / hole.length], [0, 0]);
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length];
    let n = [-(b[1] - a[1]), b[0] - a[0]];
    if (n[0] * (c[0] - (a[0] + b[0]) / 2) + n[1] * (c[1] - (a[1] + b[1]) / 2) < 0) n = [-n[0], -n[1]];
    const l = Math.hypot(...n) || 1;
    quad(into, [[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]], [0, n[1] / l, n[0] / l]);
  });
}

// The opening of an oval door as kit.js oval() draws its rim: [x, y] round it, its foot on y0.
function opening({ at: [cx, y0], wide, high }, steps = 28) {
  return Array.from({ length: steps }, (_, k) => {
    const a = (TAU * k) / steps;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [cx + (wide / 2) * Math.sign(c) * Math.abs(c) ** (2 / 3.2), y0 + 0.006 + high / 2 + (high / 2) * Math.sign(s) * Math.abs(s) ** (2 / 3.2)];
  });
}
const hole = (door) => opening({ ...door, at: [door.at[0], door.at[1]] });

// The hull's section at z above `low`, closed across at `low`: a bulkhead's outline, [x, y].
function bulkhead(z, low) {
  const points = section(z, { low, count: 36 }).points;
  const w = wall(z, low);
  const out = [[-w, low], ...points, [w, low]];
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 1e-3);
}

// A round band about the z axis through `c` ([x, y]) of radius r from z0 to z1, its faces turned out
// (1) or in (-1); and a flat ring between radii r0 and r1 at z facing `facing`.
function band(into, [cx, cy], r, z0, z1, steps, out = 1) {
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [(TAU * k) / steps, (TAU * (k + 1)) / steps];
    const n = [Math.cos((a + b) / 2) * out, Math.sin((a + b) / 2) * out, 0];
    const p = (t, z) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, z];
    quad(into, [p(a, z0), p(b, z0), p(b, z1), p(a, z1)], n);
  }
}
function ring(into, [cx, cy], r0, r1, z, steps, facing = 1) {
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [(TAU * k) / steps, (TAU * (k + 1)) / steps];
    const p = (t, r) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, z];
    quad(into, [p(a, r0), p(b, r0), p(b, r1), p(a, r1)], [0, 0, facing], [[k / steps, 0], [(k + 1) / steps, 0], [(k + 1) / steps, 1], [k / steps, 1]]);
  }
}

// A flat card `w` by `h` about `c`, `right` and `up` its axes, showing the part `uv` ([u0, v0, u1,
// v1]) of its material's picture.
function card(into, c, right, up, w, h, uv = [0, 0, 1, 1]) {
  const at = (s, t) => [0, 1, 2].map((d) => c[d] + (right[d] * s * w) / 2 + (up[d] * t * h) / 2);
  const [u0, v0, u1, v1] = uv;
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A picture of several parts, one under the other on one canvas: `cells` maps a name to [w, h, draw]
// in pixels. Lit (`lit`) or glowing. Returns the material and, for each name, the part it is.
function sheet(cells, o = {}) {
  const wide = Math.max(...Object.values(cells).map(([w]) => w));
  const tall = Object.values(cells).reduce((sum, [, h]) => sum + h, 0);
  const uv = {};
  let y = 0;
  for (const [name, [w, h]] of Object.entries(cells)) {
    uv[name] = [0, 1 - (y + h) / tall, w / wide, 1 - y / tall];
    y += h;
  }
  const draw = (pen) => {
    let top = 0;
    for (const [, [w, h, paint]] of Object.entries(cells)) {
      pen.save();
      pen.translate(0, top);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      paint(pen, w, h);
      pen.restore();
      top += h;
    }
  };
  const material = o.lit ? painted(draw, [wide, tall], { rough: o.rough ?? 0.7, metal: o.metal ?? 0.15 }) : new THREE.MeshBasicMaterial({ map: canvasTex(wide, tall, draw), toneMapped: false });
  material.map.wrapS = material.map.wrapT = THREE.ClampToEdgeWrapping;
  if (o.side) material.side = o.side;
  return { material, uv };
}

// A cable rail up a stair along x, from its foot (z, y) to its head: posts, a top rail and cables
// strung parallel to the slope.
function slopedRail(rails, cables, x, [z0, y0], [z1, y1], { high = 1.0, posts = 5, strands = 3 } = {}) {
  const at = (f, h) => [x, y0 + (y1 - y0) * f + h, z0 + (z1 - z0) * f];
  for (let k = 0; k <= posts; k += 1) rod(rails, at(k / posts, 0), at(k / posts, high), 0.024, 5);
  pipe(rails, [at(0, high), at(1, high)], 0.026, 6);
  for (let j = 1; j < strands + 1; j += 1) rod(cables, at(0, (high * j) / (strands + 1)), at(1, (high * j) / (strands + 1)), 0.008, 3);
}

///////////////
// Painters
///////////////

// A small stencilled plate: its words fitted to it, and under them their Chinese.
const tag = (words, han = '', ground = '#C9BFA6', ink = '#2A241C') => (pen, w, h) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30, 26, 20, 0.55)';
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - pen.lineWidth * 2, h - pen.lineWidth * 2);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, words, w * 0.84, Math.round(han ? h * 0.4 : h * 0.58), FACE, 700);
  pen.fillText(words, w / 2, han ? h * 0.34 : h * 0.54);
  if (han) {
    pen.font = fitFont(pen, han, w * 0.84, Math.round(h * 0.32), HAN, 700);
    pen.fillText(han, w / 2, h * 0.74);
  }
  grime(pen, w, h, 0.4, 5, words.length * 3);
};

// A dorm door's upper half: small panes lit amber from the cabin behind, in dark wooden glazing bars
// (frame 32), one tall pane over two short.
function dormPanes(pen, w, h) {
  pen.fillStyle = '#3A2414';
  pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, h * 0.75);
  glow.addColorStop(0, '#FFD08A');
  glow.addColorStop(1, '#D9822E');
  const bar = w * 0.07;
  const cells = [[0, 0, 0.5, 0.62], [0.5, 0, 1, 0.62], [0, 0.62, 0.33, 1], [0.33, 0.62, 0.67, 1], [0.67, 0.62, 1, 1]];
  for (const [a, b, c, d] of cells) {
    pen.fillStyle = glow;
    pen.fillRect(a * w + bar / 2, b * h + bar / 2, (c - a) * w - bar, (d - b) * h - bar);
  }
  pen.fillStyle = 'rgba(255, 240, 210, 0.25)';
  for (const [a, b, c] of cells) pen.fillRect(a * w + bar, b * h + bar, (c - a) * w * 0.3, 3);
}

// A dorm door's lower half: a wooden panel with a lattice of small rectangles.
function dormLattice(pen, w, h) {
  pen.fillStyle = '#7A4F2C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4E3018';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  pen.strokeStyle = '#A87442';
  pen.lineWidth = w * 0.035;
  const [x0, y0, x1, y1] = [w * 0.14, h * 0.12, w * 0.86, h * 0.88];
  pen.strokeRect(x0, y0, x1 - x0, y1 - y0);
  for (const f of [0.33, 0.67]) {
    pen.beginPath();
    pen.moveTo(x0 + (x1 - x0) * f, y0);
    pen.lineTo(x0 + (x1 - x0) * f, y1);
    pen.stroke();
  }
  for (const f of [0.25, 0.5, 0.75]) {
    pen.beginPath();
    pen.moveTo(x0, y0 + (y1 - y0) * f);
    pen.lineTo(x1, y0 + (y1 - y0) * f);
    pen.stroke();
  }
  grime(pen, w, h, 0.6, 6, 13);
}

// The big amber blind lit from behind (frames 33, 34): slats in rows, light between them, brightest
// in the middle.
function blind(pen, w, h) {
  const g = pen.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, h * 0.7);
  g.addColorStop(0, '#FFC77E');
  g.addColorStop(0.6, '#E4913E');
  g.addColorStop(1, '#8E4E1E');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  const rows = 26;
  for (let k = 0; k < rows; k += 1) {
    const y = (k * h) / rows;
    pen.fillStyle = 'rgba(70, 34, 10, 0.55)';
    pen.fillRect(0, y + (h / rows) * 0.72, w, (h / rows) * 0.28);
    pen.fillStyle = 'rgba(255, 236, 196, 0.35)';
    pen.fillRect(0, y, w, 2);
  }
  pen.fillStyle = 'rgba(60, 30, 10, 0.6)';
  for (const f of [0.03, 0.97]) pen.fillRect(w * f - 3, 0, 6, h);
}

// The rug under the couch: red and orange with a border and a lozenge.
function rug(pen, w, h) {
  pen.fillStyle = '#9E2E1C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#D9772E';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.fillStyle = '#C5521F';
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.18);
  pen.lineTo(w * 0.82, h * 0.5);
  pen.lineTo(w * 0.5, h * 0.82);
  pen.lineTo(w * 0.18, h * 0.5);
  pen.fill();
  pen.fillStyle = '#5E1A10';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.5, w * 0.08, 0, TAU);
  pen.fill();
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(40, 10, 4, 0.18)' : 'rgba(240, 150, 70, 0.14)';
    pen.fillRect(w * hash(i + 5), h * hash(i + 91), 3, 2);
  }
}

// The common area's wall panel: a small green screen, rows of switches and lamps.
function commPanel(pen, w, h) {
  pen.fillStyle = '#3C3A34';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#12261A';
  pen.fillRect(w * 0.08, h * 0.12, w * 0.4, h * 0.5);
  pen.strokeStyle = '#7CFFB0';
  pen.lineWidth = 2;
  for (let k = 0; k < 4; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.11, h * (0.2 + k * 0.1));
    pen.lineTo(w * (0.2 + 0.24 * hash(k + 4)), h * (0.2 + k * 0.1));
    pen.stroke();
  }
  const lamps = ['#FF6B3A', '#FFD45A', '#7CFFB0', '#86CBFF'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      pen.fillStyle = '#1E1D1A';
      pen.fillRect(w * (0.56 + c * 0.1), h * (0.14 + r * 0.17), w * 0.07, h * 0.12);
      pen.fillStyle = lamps[(r + c) % 4];
      pen.fillRect(w * (0.575 + c * 0.1), h * (0.16 + r * 0.17), w * 0.04, h * 0.05);
    }
  }
  pen.fillStyle = '#8A8478';
  for (let c = 0; c < 6; c += 1) pen.fillRect(w * (0.1 + c * 0.14), h * 0.76, w * 0.06, h * 0.12);
  grime(pen, w, h, 0.5, 6, 21);
}

// The infirmary's porthole glass: dark, a cold sheen across it.
function porthole(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#22384A');
  g.addColorStop(0.45, '#0A121A');
  g.addColorStop(1, '#04070A');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(200, 235, 255, 0.35)';
  pen.beginPath();
  pen.ellipse(w * 0.32, h * 0.3, w * 0.18, h * 0.05, -0.7, 0, TAU);
  pen.fill();
}

// The cyan wash a strip lamp throws down the wall under it: bright at the top, gone at the bottom.
function wash(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(127, 227, 238, 0.85)');
  g.addColorStop(0.4, 'rgba(127, 227, 238, 0.3)');
  g.addColorStop(1, 'rgba(127, 227, 238, 0)');
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

// The aft hall's fuse box: breakers in rows, wires in from the top.
function fusePanel(pen, w, h) {
  pen.fillStyle = '#B8B6AC';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3C38';
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) pen.fillRect(w * (0.1 + c * 0.21), h * (0.3 + r * 0.2), w * 0.14, h * 0.14);
  pen.fillStyle = '#E8E2CC';
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) pen.fillRect(w * (0.14 + c * 0.21), h * (0.33 + r * 0.2 + ((r + c) % 2 ? 0 : 0.05)), w * 0.06, h * 0.04);
  pen.fillStyle = '#2A241C';
  pen.font = fitFont(pen, 'AUX 4', w * 0.6, Math.round(h * 0.12), FACE, 700);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('AUX 4', w * 0.5, h * 0.14);
  grime(pen, w, h, 0.4, 8, 41);
}

// The engine room's mesh panels, lit from behind (frame 38): a salmon glow through a fine grid.
function meshGlow(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.75);
  g.addColorStop(0, '#F0A285');
  g.addColorStop(1, '#8A4232');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40, 14, 8, 0.75)';
  const n = 16;
  for (let i = 0; i <= n; i += 1) {
    pen.fillRect((i * w) / n - 1.5, 0, 3, h);
    pen.fillRect(0, (i * h) / n - 1.5, w, 3);
  }
  pen.strokeStyle = '#2A120A';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(0, 0, w, h);
}

// The engine's panel: two gauges (their needles are separate), a row of lamps and the lever's
// label.
function enginePanel(pen, w, h) {
  pen.fillStyle = '#4C3426';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1E140C';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  for (const [cx, label] of [[0.28, 'SPIN'], [0.72, 'PRESS']]) {
    const [x, y, r] = [w * cx, h * 0.42, w * 0.18];
    pen.fillStyle = '#E8DFC4';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#B0703A';
    pen.lineWidth = r * 0.14;
    pen.stroke();
    pen.strokeStyle = '#2A241C';
    pen.lineWidth = 2;
    for (let k = 0; k <= 8; k += 1) {
      const a = PI * 0.75 + (k / 8) * PI * 1.5;
      pen.beginPath();
      pen.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68);
      pen.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
      pen.stroke();
    }
    pen.strokeStyle = '#C0392B';
    pen.lineWidth = r * 0.12;
    pen.beginPath();
    pen.arc(x, y, r * 0.78, PI * 1.95, PI * 2.25);
    pen.stroke();
    pen.fillStyle = '#E2D6B6';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, label, w * 0.36, Math.round(h * 0.1), FACE, 700);
    pen.fillText(label, x, y + r * 1.4);
  }
  const lamps = ['#FFB347', '#7CFFB0', '#FF6B5A', '#FFD45A'];
  lamps.forEach((c, k) => {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(w * (0.2 + k * 0.2), h * 0.86, h * 0.035, 0, TAU);
    pen.fill();
  });
  grime(pen, w, h, 0.5, 10, 9);
}

// Kaylee's hammock: broad stripes of red, yellow, green and blue, worn.
function stripes(pen, w, h) {
  const colours = ['#B8402E', '#E0B04A', '#4E8A4A', '#3E5E8E', '#D9763A', '#7A3A5E'];
  const n = 12;
  for (let i = 0; i < n; i += 1) {
    pen.fillStyle = colours[i % colours.length];
    pen.fillRect((i * w) / n, 0, w / n + 1, h);
  }
  for (let i = 0; i < 120; i += 1) {
    pen.fillStyle = 'rgba(30, 20, 10, 0.15)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 71), 4, 2);
  }
}

// The med monitor's face under its trace: the patient's numbers, and the sessions aboard, whoever
// needs the owner first; or how to begin when there is no space.
function monitorFace(pen, w, h, list, empty) {
  pen.fillStyle = '#0B1A22';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16313E';
  pen.fillRect(0, 0, w, h * 0.14);
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.fillStyle = '#9FD6FF';
  pen.font = fitFont(pen, 'MEDICAL  VITALS', w * 0.7, Math.round(h * 0.09), FACE, 700);
  pen.fillText('MEDICAL  VITALS', w * 0.04, h * 0.07);
  pen.font = `700 ${Math.round(h * 0.08)}px ${HAN}`;
  pen.textAlign = 'right';
  pen.fillText('医疗', w * 0.96, h * 0.07);
  pen.fillStyle = '#7CFFB0';
  pen.font = `700 ${Math.round(h * 0.13)}px ${FACE}`;
  pen.fillText('72', w * 0.96, h * 0.25);
  pen.fillStyle = '#86CBFF';
  pen.fillText('98%', w * 0.96, h * 0.4);
  pen.fillStyle = '#5E7F8E';
  pen.font = `600 ${Math.round(h * 0.055)}px ${FACE}`;
  pen.fillText('HR', w * 0.79, h * 0.25);
  pen.fillText('O2', w * 0.79, h * 0.4);
  pen.fillStyle = '#16313E';
  pen.fillRect(0, h * 0.5, w, 2);
  pen.textAlign = 'left';
  const rows = 4;
  const row = (h * 0.46) / rows;
  if (empty) {
    pen.fillStyle = '#EFE3A6';
    EMPTY.forEach((line, i) => {
      pen.font = fitFont(pen, line, w * 0.9, Math.round(row * 0.6), FACE, 700);
      pen.fillText(line, w * 0.05, h * 0.6 + i * row);
    });
    return;
  }
  if (!list.length) {
    pen.fillStyle = '#5E7F8E';
    pen.font = fitFont(pen, 'NO SESSIONS ABOARD', w * 0.9, Math.round(row * 0.55), FACE, 700);
    pen.fillText('NO SESSIONS ABOARD', w * 0.05, h * 0.6);
    return;
  }
  list.slice(0, rows).forEach((entry, i) => {
    const y = h * 0.53 + row * (i + 0.5);
    const hue = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = hue;
    pen.beginPath();
    pen.arc(w * 0.06, y, row * 0.2, 0, TAU);
    pen.fill();
    const word = WORD[entry.status] ?? WORD.unknown;
    pen.textAlign = 'right';
    pen.font = `700 ${Math.round(row * 0.42)}px ${FACE}`;
    const room = w * 0.96 - pen.measureText(word).width - w * 0.13;
    pen.fillText(word, w * 0.96, y);
    pen.textAlign = 'left';
    pen.fillStyle = '#DDEBF2';
    const name = String(entry.name ?? entry.key ?? '');
    pen.font = fitFont(pen, name, Math.max(40, room), Math.round(row * 0.5), FACE, 600);
    let shown = name;
    while (shown.length > 1 && pen.measureText(shown).width > room) shown = shown.slice(0, -1);
    pen.fillText(shown, w * 0.11, y);
  });
  if (list.length > rows) {
    pen.fillStyle = '#5E7F8E';
    pen.font = `600 ${Math.round(row * 0.36)}px ${FACE}`;
    pen.fillText(`+${list.length - rows} MORE`, w * 0.11, h * 0.985);
  }
}

// One beat of the heart trace, white on black so the screen's colour tints it.
function trace(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#FFFFFF';
  pen.lineWidth = 3;
  pen.lineJoin = 'round';
  pen.beginPath();
  const base = h * 0.62;
  const beat = [[0, 0], [0.18, 0], [0.22, -0.1], [0.26, 0], [0.32, 0], [0.34, 0.12], [0.37, -0.55], [0.4, 0.22], [0.43, 0], [0.52, 0], [0.58, -0.16], [0.64, 0], [1, 0]];
  beat.forEach(([x, y], i) => {
    if (i) pen.lineTo(x * w, base + y * h);
    else pen.moveTo(x * w, base + y * h);
  });
  pen.stroke();
}

// The slot under the core: an amber glow, brightest in the middle.
function slotGlow(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.55);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.5, '#B8B8B8');
  g.addColorStop(1, '#303030');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

///////////////
// The lower deck: the common area
///////////////

// The deck's shell: the floor, the ceiling with the stair's hole, the forward wall with the oval door
// from the bay and the sloped haunch over it, the port wall, the wall aft of the common area round
// the stair, the shaft the stair climbs, the partition with the oval door at the stair's foot.
function lowerShell(b) {
  const deck = [[PANE + 0.05, FORE], [PORT, FORE], [PORT, DH.fore], [DH.port, DH.fore], [DH.port, DH.aft], [DH.star, DH.aft], [DH.star, DH.fore], [PANE + 0.05, DH.fore]];
  plate(b.deck, deck, BAY);
  const well = [[WELL.x, WELL.fore], [PORT - 0.02, WELL.fore], [PORT - 0.02, DH.fore - 0.02], [WELL.x, DH.fore - 0.02]];
  plate(b.tan, deck, CEIL, -1, [well]);
  // The slab's edges round the stair's hole, between the ceiling and the aft hall's floor.
  quad(b.tan, [[WELL.x, CEIL, WELL.fore], [PORT, CEIL, WELL.fore], [PORT, UP, WELL.fore], [WELL.x, UP, WELL.fore]], [0, 0, -1]);
  quad(b.tan, [[WELL.x, CEIL, WELL.fore], [WELL.x, CEIL, WELL.back], [WELL.x, UP, WELL.back], [WELL.x, UP, WELL.fore]], [1, 0, 0]);
  // The forward wall, with the oval door from the bay; a sloped haunch along its top.
  acrossZ(b.tan, box2(PANE + 0.05, PORT, BAY, CEIL), FORE, -1, [hole(OVALS.bayLower)]);
  const haunch = [[PANE + 0.05, 3.25, FORE - 0.002], [PORT, 3.25, FORE - 0.002], [PORT, CEIL - 0.002, FORE - 0.55], [PANE + 0.05, CEIL - 0.002, FORE - 0.55]];
  quad(b.tan, haunch, [0, -0.64, -0.77]);
  oval(b.rim, [OVALS.bayLower.at[0], BAY, FORE], 0, OVALS.bayLower);
  // The port wall, on up the stair's shaft to the aft hall's floor.
  alongX(b.tan, box2(FORE, P.head, BAY, UP), PORT, -1);
  // Aft of the common area to port: round the stair as it passes over, and the shaft's inboard wall.
  acrossZ(b.tan, [[DH.port, BAY], [PORT, BAY], [PORT, CEIL], [PORT - 0.08, CEIL], [PORT - 0.08, under(DH.fore)], [WELL.x, under(DH.fore)], [WELL.x, CEIL], [DH.port, CEIL]], DH.fore, 1);
  alongX(b.tan, [[DH.fore, under(DH.fore)], [P.head, under(P.head)], [P.head, UP], [DH.fore, UP]], WELL.x, 1);
  // The partition across the stair's foot, its oval door, and its end.
  const door = hole(OVALS.stair);
  for (const s of [-1, 1]) acrossZ(b.tan, box2(STAIR_DOOR.x0, PORT, BAY, CEIL), STAIR_DOOR.z - s * STAIR_DOOR.half, s, [door]);
  quad(b.tan, [[STAIR_DOOR.x0, BAY, STAIR_DOOR.z + STAIR_DOOR.half], [STAIR_DOOR.x0, BAY, STAIR_DOOR.z - STAIR_DOOR.half], [STAIR_DOOR.x0, CEIL, STAIR_DOOR.z - STAIR_DOOR.half], [STAIR_DOOR.x0, CEIL, STAIR_DOOR.z + STAIR_DOOR.half]], [-1, 0, 0]);
  oval(b.rim, [OVALS.stair.at[0], BAY, STAIR_DOOR.z], 0, OVALS.stair);
  // Skirting along the forward and port walls; the heavy beam across the ceiling and its brackets;
  // a duct down the forward starboard corner and a pipe along the ceiling to it.
  cube(b.rib, PORT - PANE - 0.06, 0.12, 0.03, (PANE + PORT) / 2, 0.06, FORE - 0.015);
  cube(b.rib, 0.03, 0.12, P.foot - FORE - 0.2, PORT - 0.015, 0.06, (FORE + STAIR_DOOR.z + 0.1) / 2);
  cube(b.tan, WELL.x - PANE - 0.06, 0.3, 0.32, (PANE + WELL.x) / 2, CEIL - 0.15, -10.85, ['+v']);
  cube(b.rib, WELL.x - PANE - 0.06, 0.04, 0.34, (PANE + WELL.x) / 2, CEIL - 0.31, -10.85);
  pipe(b.pipe, [[-0.6, 0, FORE - 0.16], [-0.6, 2.4, FORE - 0.16], [-0.25, 3.3, -9.6], [0.6, 3.62, -10.6], [1.7, 3.62, -12.3]], 0.09, 8);
  for (const [x, z] of [[-0.6, FORE - 0.16], [0.18, -10.3]]) cube(b.rib, 0.24, 0.04, 0.24, x, x < 0 ? 0.02 : CEIL - 0.02, z);
}

// The common area's furniture (frames 33, 34): the mustard couch on its chrome sled, cushions and
// arms; the white footlocker before it; the rug; the red stool with its mushroom lamp; the dome
// lamp hung from the ceiling over the couch and the net basket beside it; the wall panel by the door;
// the stencil by the stair.
function commonArea(b, lit, glow) {
  const [cx, cz] = LAYOUT.couch.at;
  const [hx, hz] = LAYOUT.couch.half;
  const flatAxes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  // The chrome sled it stands on.
  for (const s of [-1, 1]) pipe(b.tin, [[cx + s * (hx - 0.08), 0.02, cz + hz - 0.05], [cx + s * (hx - 0.08), 0.02, cz - hz + 0.05], [cx + s * (hx - 0.08), 0.3, cz - hz + 0.08]], 0.018, 5);
  // Seat, back and arms, soft and rounded.
  cube(b.leather, hx * 2 - 0.2, 0.16, hz * 2 - 0.12, cx, 0.24, cz + 0.02);
  for (const k of [-1, 1]) block(b.leather, [cx + k * (hx / 2 - 0.1), 0.39, cz + 0.07], flatAxes, [hx / 2 - 0.12, 0.08, hz - 0.13]);
  const tilt = [[1, 0, 0], [0, Math.cos(0.25), -Math.sin(0.25)], [0, Math.sin(0.25), Math.cos(0.25)]];
  for (const k of [-1, 1]) block(b.leather, [cx + k * (hx / 2 - 0.1), 0.66, cz - hz + 0.14], tilt, [hx / 2 - 0.11, 0.24, 0.1]);
  for (const s of [-1, 1]) block(b.leather, [cx + s * (hx - 0.08), 0.42, cz], flatAxes, [0.09, 0.2, hz - 0.03]);
  // The footlocker: white, its lid's lip, its latches and handles.
  const [tx, tz] = LAYOUT.lowTable.at;
  const [tw, td] = LAYOUT.lowTable.half;
  cube(b.white, tw * 2, 0.4, td * 2, tx, 0.2, tz);
  cube(b.tin, tw * 2 + 0.02, 0.04, td * 2 + 0.02, tx, 0.42, tz);
  for (const s of [-1, 1]) {
    cube(b.tin, 0.06, 0.08, 0.02, tx + s * tw * 0.55, 0.34, tz + td + 0.01);
    cube(b.dark, 0.16, 0.03, 0.03, tx + s * tw * 0.4, 0.22, tz + td + 0.015);
    cube(b.tin, 0.02, 0.05, 0.2, tx + s * (tw + 0.01), 0.3, tz);
  }
  // A mug and a book on it.
  put(b.tin, new THREE.CylinderGeometry(0.04, 0.035, 0.09, 7, 1, true), [tx - 0.15, 0.49, tz + 0.05]);
  cube(b.blue, 0.18, 0.03, 0.24, tx + 0.12, 0.455, tz - 0.02);
  // The rug.
  card(lit.into, [cx, 0.004, (cz + tz) / 2 + 0.05], [1, 0, 0], [0, 0, -1], 2.2, 1.7, lit.uv.rug);
  // The red plastic stool, bare.
  const stool = [1.98, -12.3];
  put(b.redPlastic, new THREE.CylinderGeometry(0.17, 0.19, 0.42, 12, 1, true), [stool[0], 0.21, stool[1]]);
  put(b.redPlastic, new THREE.CircleGeometry(0.17, 12), [stool[0], 0.42, stool[1]], [-PI / 2, 0, 0]);
  // The dome lamp over the couch on its bent arm from the ceiling, and the net basket beside it.
  const dome = [1.15, 2.72, -12.0];
  pipe(b.tin, [[1.65, CEIL, -12.45], [1.65, 3.15, -12.45], [dome[0], dome[1] + 0.16, dome[2]]], 0.02, 5);
  put(b.copper, new THREE.SphereGeometry(0.3, 14, 5, 0, TAU, 0, PI / 2), dome, [0, 0, 0], [1, 0.5, 1]);  // the orange dome
  put(b.lampGlow, new THREE.CircleGeometry(0.29, 14), [dome[0], dome[1] - 0.002, dome[2]], [PI / 2, 0, 0]);
  put(b.net, new THREE.SphereGeometry(0.26, 8, 6), [2.05, 2.45, -12.35], [0, 0, 0], [1, 1.15, 0.8]);
  rod(b.cable, [2.05, 2.75, -12.35], [2.05, CEIL, -12.4], 0.008, 3);
  // The wall panel by the door from the bay, and the stencil by the stair's door.
  cube(b.panel, 0.62, 0.42, 0.06, 1.35, 1.55, FORE - 0.03);
  card(lit.into, [1.35, 1.55, FORE - 0.062], [-1, 0, 0], [0, 1, 0], 0.56, 0.36, lit.uv.comm);
  card(lit.into, [2.7, 2.62, STAIR_DOOR.z + STAIR_DOOR.half + 0.003], [1, 0, 0], [0, 1, 0], 0.46, 0.13, lit.uv.deck);
  // The comm panel's lit screen, glowing a little over its picture.
  card(glow.into, [1.27, 1.6, FORE - 0.064], [-1, 0, 0], [0, 1, 0], 0.22, 0.17, glow.uv.screen);
}

// The port stair: open grating treads on stringers as kit.js makes a stair, a cable rail up its
// inboard side and a hand rail along the wall (frame 34); a hazard edge at its foot.
function lowerStair(b) {
  const x = (P.x[0] + P.x[1]) / 2;
  stair(b, [x, BAY, P.foot], [x, UP, P.head], P.x[1] - P.x[0], { rails: [false, false] });
  slopedRail(b.rail, b.cable, P.x[0] - 0.02, [P.foot - 0.1, 0.1], [P.head + 0.15, UP - 0.05], { posts: 5 });
  pipe(b.rail, [[PORT - 0.07, 1.0, P.foot - 0.3], [PORT - 0.07, UP + 0.9, P.head - 0.1]], 0.022, 6);
  for (const z of [P.foot - 0.6, -11.6, -13.2]) rod(b.rail, [PORT - 0.07, stairY(z) + 0.92, z], [PORT, stairY(z) + 0.92, z], 0.014, 4);
}

///////////////
// The lower deck: the infirmary
///////////////

// The window wall's openings, [z, y]: the angled pane fore of the door, the pane over it and the
// pane aft of it; and the door's notch from the floor.
const WIN = [
  [[-9.35, 1.0], [-10.06, 1.0], [-10.06, 2.6], [-9.82, 2.6], [-9.35, 1.65]],
  [[-10.25, 2.32], [-11.15, 2.32], [-11.15, 2.6], [-10.25, 2.6]],
  [[-11.34, 1.0], [-12.35, 1.0], [-12.35, 2.6], [-11.34, 2.6]],
];
const notched = (z0, z1, top) => [[z0, BAY], [GAP[0], BAY], [GAP[0], DOOR_HIGH], [GAP[1], DOOR_HIGH], [GAP[1], BAY], [z1, BAY], [z1, top], [z0, top]];

// The window wall, both faces, its panes and reveals, the cyan strip along its head inside and the
// plate over its door.
function windowWall(b, lit) {
  const [xi, xo] = [PANE - 0.05, PANE + 0.05];
  alongX(b.tan, notched(FORE, DH.fore, CEIL), xo, 1, WIN);
  alongX(b.tile, notched(IN.fore, IN.aft, IN.ceiling), xi, -1, WIN);
  for (const pane of WIN) {
    revealX(b.white, pane, xi, xo);
    alongX(b.glass, pane, PANE, 1);
  }
  revealX(b.white, [[GAP[0], BAY - 0.01], [GAP[1], BAY - 0.01], [GAP[1], DOOR_HIGH], [GAP[0], DOOR_HIGH]], xi, xo);
  for (const [a, c] of [[-9.4, -10.06], [-11.34, -12.35]]) {
    cube(b.cyan, 0.04, 0.025, a - c, xi - 0.03, 2.57, (a + c) / 2);
    cube(b.white, 0.12, 0.05, a - c + 0.04, xo + 0.04, 0.98, (a + c) / 2);
  }
  // The door's track over it on the common side.
  cube(b.tin, 0.04, 0.04, GAP[0] - GAP[1] + SLIDE + 0.12, xo + 0.1, DOOR_HIGH + 0.04, (GAP[0] + GAP[1] - SLIDE) / 2);
  card(lit.into, [xo + 0.004, 2.82, (GAP[0] + GAP[1]) / 2], [0, 0, -1], [0, 1, 0], 0.62, 0.17, lit.uv.infirmary);
}

// The infirmary (frames 35, 36): tile floor, walls and dropped ceiling; counters along the forward
// and aft walls with glass-fronted cabinets over them and the cyan strip and its wash under each;
// the surgical table on its pedestal; the track for the lamp; the porthole; a microscope and jars;
// the vent along the foot of the walls; the light panel.
function infirmary(b, lit, glow) {
  const { x0, fore, aft, ceiling } = IN;
  const xi = PANE - 0.05;
  // Smooth pale panels on the floor and walls; the tiles only overhead (frames 35, 36).
  plate(b.whiteWall, [[x0, fore], [xi, fore], [xi, aft], [x0, aft]], BAY + 0.002);
  plate(b.whiteWall, [[xi - 0.01, GAP[0]], [PANE + 0.05, GAP[0]], [PANE + 0.05, GAP[1]], [xi - 0.01, GAP[1]]], BAY + 0.002);
  plate(b.tile, [[x0, fore], [xi, fore], [xi, aft], [x0, aft]], ceiling, -1);
  alongX(b.whiteWall, box2(fore, aft, BAY, ceiling), x0, 1);
  acrossZ(b.whiteWall, box2(x0, xi, BAY, ceiling), fore, -1);
  acrossZ(b.whiteWall, box2(x0, xi, BAY, ceiling), aft, 1);
  // The vent along the foot of the walls.
  cube(b.dark, 0.02, 0.12, fore - aft, x0 + 0.01, 0.07, (fore + aft) / 2);
  // The light panel and the lamp's track on the ceiling.
  cube(b.bulb, 1.1, 0.01, 0.55, -2.0, ceiling - 0.006, -10.0);
  cube(b.tin, 1.2, 0.03, 0.63, -2.0, ceiling - 0.012, -10.0, ['+v']);
  cube(b.tin, xi - x0 - 0.3, 0.07, 0.1, (x0 + xi) / 2, TRACK.y, TRACK.z);
  // Counters: white doors and drawers, a steel top; one along each end wall.
  const counter = (xa, xb, zw, out) => {
    const zf = zw + out * 0.46;
    cube(b.white, xb - xa, 0.86, 0.46, (xa + xb) / 2, 0.47, (zw + zf) / 2);
    cube(b.dark, xb - xa - 0.04, 0.08, 0.02, (xa + xb) / 2, 0.04, zf + out * 0.01);
    cube(b.tin, xb - xa + 0.03, 0.04, 0.5, (xa + xb) / 2, 0.92, (zw + zf) / 2 + out * 0.02);
    const n = Math.max(2, Math.round((xb - xa) / 0.5));
    for (let i = 0; i < n; i += 1) {
      const x = xa + ((i + 0.5) * (xb - xa)) / n;
      cube(b.blueGrey, (xb - xa) / n - 0.06, 0.006, 0.01, x, 0.66, zf + out * 0.006);
      cube(b.blueGrey, 0.006, 0.56, 0.01, x + (xb - xa) / n / 2 - 0.003, 0.4, zf + out * 0.006);
      cube(b.tin, 0.1, 0.02, 0.025, x, 0.74, zf + out * 0.016);
    }
  };
  counter(-2.95, -1.2, fore, -1);
  counter(x0 + 0.05, -1.15, aft, 1);
  // Over them the cabinets (their doors move; cabinetDoors), the cyan strip under each and its wash
  // down the wall.
  const fronts = [];
  const cabinet = (xa, xb, zw, out, ya, yb) => {
    const zf = zw + out * 0.34;
    const [mx, mz, wide, tall] = [(xa + xb) / 2, (zw + zf) / 2, xb - xa, yb - ya];
    for (const y of [ya + 0.015, yb - 0.015]) cube(b.white, wide, 0.03, 0.34, mx, y, mz);
    for (const x of [xa + 0.015, xb - 0.015]) cube(b.white, 0.03, tall, 0.34, x, (ya + yb) / 2, mz);
    cube(b.blue, wide - 0.06, tall - 0.06, 0.01, mx, (ya + yb) / 2, zw + out * 0.012);
    cube(b.tin, wide - 0.06, 0.015, 0.3, mx, (ya + yb) / 2, mz);
    for (const k of [0, 1]) {
      const y = k ? (ya + yb) / 2 + 0.008 : ya + 0.03;
      const n = Math.round(wide / 0.11);
      for (let i = 0; i < n; i += 1) {
        const pick = hash(i * 7.3 + k * 3.1 + xa * 5);
        const x = xa + 0.08 + (i * (wide - 0.16)) / Math.max(1, n - 1);
        const z = mz + (hash(i + k * 9.7) - 0.5) * 0.1;
        const tallness = 0.12 + 0.12 * pick;
        if (pick < 0.5) put(b[pick < 0.22 ? 'brass' : 'white'], new THREE.CylinderGeometry(0.032, 0.032, tallness, 6, 1, true), [x, y + tallness / 2, z]);
        else if (pick < 0.85) cube(b[pick < 0.68 ? 'blue' : 'white'], 0.08, tallness * 0.8, 0.1, x, y + tallness * 0.4, z);
      }
    }
    cube(b.cyan, wide - 0.1, 0.02, 0.04, mx, ya - 0.012, zf - out * 0.08);
    card(glow.into, [mx, ya - 0.3, zw + out * 0.006], [out, 0, 0], [0, 1, 0], wide - 0.04, 0.56, glow.uv.wash);
    fronts.push({ x0: xa, x1: xb, y0: ya, y1: yb, zf, out });
  };
  cabinet(-2.9, -1.3, fore, -1, 1.42, 2.32);
  cabinet(-4.05, -2.75, aft, 1, 1.42, 2.32);
  cabinet(-2.6, -1.25, aft, 1, 1.42, 2.32);
  // The surgical chair (frame 36): a base, a pedestal with its crank, and on its frame a padded
  // reclining chair in dark red-brown leather: seat, tilted back and headrest, a leg rest falling
  // away, padded arms on steel posts.
  const [bx, bz] = BED.at;
  const [hx, hz] = BED.half;
  cube(b.tin, 0.62, 0.05, 0.9, bx, 0.025, bz);
  put(b.tin, new THREE.CylinderGeometry(0.12, 0.16, 0.62, 10, 1, true), [bx, 0.36, bz]);
  cube(b.dark, 0.3, 0.12, 0.3, bx, 0.72, bz);
  rod(b.tin, [bx + 0.15, 0.45, bz + 0.1], [bx + 0.32, 0.55, bz + 0.1], 0.012, 4);
  cube(b.tin, 0.5, 0.05, 0.7, bx, 0.78, bz);
  const flatAxes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const backAxes = [[1, 0, 0], [0, 0.57, 0.82], [0, 0.82, -0.57]];  // leaning back about 55 degrees
  const legAxes = [[1, 0, 0], [0, 0.87, 0.5], [0, -0.5, 0.87]];    // falling away 30 degrees
  block(b.chair, [bx, PAD + 0.02, bz - 0.05], flatAxes, [0.3, 0.07, 0.32]);                        // the seat
  block(b.chair, [bx, PAD + 0.36, bz - 0.59], backAxes, [0.29, 0.07, 0.38]);                       // the back
  block(b.chair, [bx, PAD + 0.76, bz - 0.86], backAxes, [0.17, 0.08, 0.11]);                       // the headrest
  block(b.chair, [bx, PAD - 0.15, bz + 0.49], legAxes, [0.27, 0.06, 0.25]);                        // the leg rest
  for (const s of [-1, 1]) {
    rod(b.tin, [bx + s * 0.37, PAD - 0.05, bz - 0.1], [bx + s * 0.37, PAD + 0.19, bz - 0.1], 0.018, 5);
    block(b.chair, [bx + s * 0.37, PAD + 0.22, bz - 0.12], flatAxes, [0.05, 0.03, 0.22]);           // the arms
  }
  // The porthole in the hull's wall, and a microscope, jars and a tray of instruments on the aft
  // counter.
  const port = [x0 + 0.02, 1.75, -10.85];
  put(b.rim, new THREE.TorusGeometry(0.29, 0.06, 6, 18), port, [0, PI / 2, 0]);
  const glass = new THREE.CircleGeometry(0.27, 18);  // the glass round, inside the rim: its picture taken from the middle of the porthole's cell
  const [u0, v0, u1, v1] = lit.uv.porthole;
  const uv = glass.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  put(lit.into, glass, [x0 + 0.03, port[1], port[2]], [0, PI / 2, 0]);
  const scope = [-3.55, 0.94, aft + 0.25];
  cube(b.white, 0.2, 0.04, 0.26, scope[0], scope[1] + 0.02, scope[2]);
  rod(b.pipe, [scope[0], scope[1], scope[2] - 0.08], [scope[0], scope[1] + 0.36, scope[2] - 0.06], 0.025, 6);
  block(b.pipe, [scope[0], scope[1] + 0.3, scope[2] + 0.0], [[1, 0, 0], [0, Math.cos(0.5), Math.sin(0.5)], [0, -Math.sin(0.5), Math.cos(0.5)]], [0.03, 0.12, 0.03]);
  cube(b.tin, 0.12, 0.015, 0.12, scope[0], scope[1] + 0.14, scope[2] + 0.04);
  for (const [x, h] of [[-3.1, 0.18], [-2.95, 0.12], [-2.0, 0.22]]) put(b.blue, new THREE.CylinderGeometry(0.05, 0.05, h, 8, 1, true), [x, 0.94 + h / 2, aft + 0.22]);
  cube(b.tin, 0.4, 0.02, 0.26, -1.6, 0.95, aft + 0.24);
  for (let k = 0; k < 4; k += 1) rod(b.brass, [-1.74 + k * 0.09, 0.97, aft + 0.17], [-1.72 + k * 0.09, 0.97, aft + 0.32], 0.006, 3);
  return fronts;
}

// A cabinet's glass doors, each a pane in a white frame: the one to the right fixed, the one to the
// left on the track in front of it, sliding over it to open. Each cabinet is a part worked.
function cabinetDoors(zone, s, fronts) {
  return fronts.map(({ x0, x1, y0, y1, zf, out }, i) => {
    const part = new THREE.Group();
    part.name = `serenity-cabinet-${i + 1}`;
    zone.add(part);
    const mx = (x0 + x1) / 2;
    const pane = (into, frame, a, b, z) => {
      quad(into, [[a, y0 + 0.03, z], [b, y0 + 0.03, z], [b, y1 - 0.03, z], [a, y1 - 0.03, z]], [0, 0, out]);
      for (const x of [a + 0.015, b - 0.015]) cube(frame, 0.03, y1 - y0, 0.02, x, (y0 + y1) / 2, z);
      for (const y of [y0 + 0.015, y1 - 0.015]) cube(frame, b - a, 0.03, 0.02, (a + b) / 2, y, z);
      cube(frame, 0.012, 0.12, 0.02, b - 0.06, (y0 + y1) / 2, z + out * 0.015);
    };
    const fixed = { glass: bin(), frame: bin() };
    pane(fixed.glass, fixed.frame, mx, x1, zf);
    mesh(part, fixed.glass, s.glass, '');
    mesh(part, fixed.frame, s.white, '');
    const slide = new THREE.Group();
    part.add(slide);
    const moving = { glass: bin(), frame: bin() };
    pane(moving.glass, moving.frame, x0, mx, zf + out * 0.025);
    mesh(slide, moving.glass, s.glass, '');
    mesh(slide, moving.frame, s.white, '');
    hitBox(part, '', x1 - x0, y1 - y0, 0.08, mx, (y0 + y1) / 2, zf + out * 0.03);
    return { slide, travel: mx - x0 - 0.04, open: 0 };
  });
}

// The jointed lamp on its track (frame 35): a carriage, a post down, an arm on a joint and two dome
// lamps on its end. Folded up under the ceiling; it swings down over the table while someone sits
// on it.
function lampArm(zone, s, own) {
  const pivot = new THREE.Group();
  pivot.position.set(BED.at[0], TRACK.y - 0.32, TRACK.z);
  zone.add(pivot);
  const fixed = { tin: bin(), white: bin() };
  cube(fixed.tin, 0.22, 0.08, 0.16, BED.at[0], TRACK.y - 0.06, TRACK.z);
  rod(fixed.tin, [BED.at[0], TRACK.y - 0.08, TRACK.z], [BED.at[0], TRACK.y - 0.32, TRACK.z], 0.035, 8);
  mesh(zone, fixed.tin, s.tin, 'serenity-lamp-post');
  const arm = { tin: bin(), white: bin(), glow: bin() };
  put(arm.tin, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), [0, 0, 0], [0, 0, PI / 2]);
  rod(arm.tin, [0, 0, 0], [0, 0, 0.75], 0.03, 6);
  rod(arm.tin, [0, 0, 0.75], [0.25, -0.05, 0.95], 0.025, 6);
  rod(arm.tin, [0, 0, 0.75], [-0.22, -0.05, 0.9], 0.025, 6);
  for (const [x, z, r] of [[0.25, 0.95, 0.24], [-0.22, 0.9, 0.17]]) {
    put(arm.white, new THREE.SphereGeometry(r, 14, 5, 0, TAU, 0, PI / 2), [x, -0.08, z], [0, 0, 0], [1, 0.6, 1]);
    put(arm.glow, new THREE.CircleGeometry(r * 0.92, 14), [x, -0.082, z], [PI / 2, 0, 0]);
  }
  mesh(pivot, arm.tin, s.tin, 'serenity-lamp-arm');
  mesh(pivot, arm.white, s.white, 'serenity-lamp-domes');
  const lit = basic('#BFD8E6');
  mesh(pivot, arm.glow, lit, 'serenity-lamp-faces');
  own.arm = { pivot, lit };
  pose(own.arm, 0);
}
const FOLDED = 0.8;                                            // at rest, hung down over the chair, its domes at head height
const REACHED = 1.05;                                           // swung lower, its lamps a metre over the pad
function pose(arm, down) {
  arm.pivot.rotation.x = FOLDED + (REACHED - FOLDED) * ease(clamp(down, 0, 1));
}

// The glass door in the window: a pane in a white frame with a steel pull, hung from the track on
// the common side, sliding aft.
function glassDoor(zone, s) {
  const door = new THREE.Group();
  door.position.set(PANE + 0.12, 0, 0);
  zone.add(door);
  const [z0, z1] = GAP;
  const bins = { white: bin(), tin: bin(), glass: bin() };
  for (const z of [z0 + 0.04, z1 - 0.04]) cube(bins.white, 0.05, DOOR_HIGH + 0.02, 0.05, 0, (DOOR_HIGH + 0.02) / 2, z);
  for (const y of [0.01, DOOR_HIGH - 0.01]) cube(bins.white, 0.05, 0.06, z0 - z1 + 0.08, 0, y, (z0 + z1) / 2);
  rod(bins.tin, [0.05, 0.85, z0 - 0.12], [0.05, 1.35, z0 - 0.12], 0.015, 5);
  quad(bins.glass, [[0, 0.07, z0 + 0.04], [0, 0.07, z1 - 0.04], [0, DOOR_HIGH - 0.04, z1 - 0.04], [0, DOOR_HIGH - 0.04, z0 + 0.04]], [1, 0, 0]);
  mesh(door, bins.white, s.white, 'serenity-infirmary-door-frame');
  mesh(door, bins.tin, s.tin, 'serenity-infirmary-door-pull');
  mesh(door, bins.glass, s.glass, 'serenity-infirmary-door-glass');
  return door;
}

///////////////
// The lower deck: the passenger dorms
///////////////

// A dorm's door, `at` the middle of its foot, its face turned `toward` (a unit [x, 0, z]): the wooden
// frame, the amber panes over the lattice panel, and its small number plate.
function dormDoor(b, panes, lit, at, toward, n) {
  const right = [toward[2], 0, -toward[0]];
  const c = (s, y, out = 0) => [at[0] + right[0] * s + toward[0] * out, y, at[2] + right[2] * s + toward[2] * out];
  const { wide, high } = LEAF;
  card(panes.into, c(0, 1.5, 0.012), right, [0, 1, 0], wide - 0.1, 0.96, panes.uv.panes);
  card(lit.into, c(0, 0.55, 0.012), right, [0, 1, 0], wide - 0.1, 0.94, lit.uv.lattice);
  const frame = (s, y, w, h) => block(b.wood, c(s, y, 0.025), [right, [0, 1, 0], toward], [w / 2, h / 2, 0.03]);
  for (const s of [-1, 1]) frame((s * (wide - 0.05)) / 2, high / 2, 0.05, high);
  for (const y of [0.04, 1.02, high - 0.03]) frame(0, y, wide, 0.06);
  card(lit.into, c(0, high + 0.12, 0.004), right, [0, 1, 0], 0.3, 0.1, lit.uv[`berth${n}`]);
}

// The dorm hall: its walls, the two shut doors to port, the open one to starboard with its leaf slid
// aft, the amber blind across its end; the open dorm behind: its walls and ceiling, its bunk with a
// blanket, an amber lamp panel and a small table.
function dorms(b, panes, lit) {
  alongX(b.tan, [[DH.fore, BAY], [DORM.door[0], BAY], [DORM.door[0], LEAF.high + 0.05], [DORM.door[1], LEAF.high + 0.05], [DORM.door[1], BAY], [DH.aft, BAY], [DH.aft, CEIL], [DH.fore, CEIL]], DH.star, 1);
  alongX(b.tan, box2(DH.fore, DH.aft, BAY, CEIL), DH.port, -1);
  acrossZ(b.tan, box2(DH.star, DH.port, BAY, CEIL), DH.aft, 1);
  cube(b.rib, 0.03, 0.12, DH.fore - DH.aft, DH.port - 0.015, 0.06, (DH.fore + DH.aft) / 2);
  // The doors.
  LAYOUT.dorms.slice(0, 2).forEach(([x, , z], i) => dormDoor(b, panes, lit, [DH.port - 0.005, 0, z], [-1, 0, 0], i + 1));
  const open = (DORM.door[0] + DORM.door[1]) / 2;
  dormDoor(b, panes, lit, [DH.star + 0.04, 0, open - (DORM.door[0] - DORM.door[1]) + 0.04], [1, 0, 0], 3);
  for (const z of DORM.door) cube(b.wood, 0.1, LEAF.high + 0.05, 0.05, DH.star, (LEAF.high + 0.05) / 2, z + (z === DORM.door[0] ? -0.025 : 0.025));
  cube(b.wood, 0.1, 0.06, DORM.door[0] - DORM.door[1] + 0.1, DH.star, LEAF.high + 0.08, open);
  // The blind across the hall's end, in its frame with sloped shoulders.
  const [bx0, bx1, by0, by1] = [-0.7, 1.3, 0.35, 3.35];
  card(panes.into, [(bx0 + bx1) / 2, (by0 + by1) / 2, DH.aft + 0.02], [1, 0, 0], [0, 1, 0], bx1 - bx0, by1 - by0, panes.uv.blind);
  for (const x of [bx0 - 0.05, bx1 + 0.05]) cube(b.wood, 0.1, by1 - by0 + 0.1, 0.08, x, (by0 + by1) / 2, DH.aft + 0.04);
  cube(b.wood, bx1 - bx0 + 0.2, 0.1, 0.08, (bx0 + bx1) / 2, by0 - 0.05, DH.aft + 0.04);
  for (const s of [-1, 1]) {
    const x = s < 0 ? bx0 - 0.1 : bx1 + 0.1;
    acrossZ(b.wood, [[x, by1 - 0.6], [x - s * 0.5, by1 + 0.1], [x, by1 + 0.1]], DH.aft + 0.05, 1);
  }
  cube(b.wood, bx1 - bx0 + 0.2, 0.1, 0.08, (bx0 + bx1) / 2, by1 + 0.05, DH.aft + 0.04);
  // The open dorm.
  const xr = DH.star - 0.04;
  plate(b.deck, [[ROOM.x0, ROOM.fore], [xr, ROOM.fore], [xr, DORM.door[0]], [DH.star, DORM.door[0]], [DH.star, DORM.door[1]], [xr, DORM.door[1]], [xr, ROOM.aft], [ROOM.x0, ROOM.aft]], BAY);
  plate(b.tan, [[ROOM.x0, ROOM.fore], [xr, ROOM.fore], [xr, ROOM.aft], [ROOM.x0, ROOM.aft]], ROOM.ceiling, -1);
  alongX(b.tan, [[ROOM.fore, BAY], [DORM.door[0], BAY], [DORM.door[0], LEAF.high + 0.05], [DORM.door[1], LEAF.high + 0.05], [DORM.door[1], BAY], [ROOM.aft, BAY], [ROOM.aft, ROOM.ceiling], [ROOM.fore, ROOM.ceiling]], xr, -1);
  alongX(b.tan, box2(ROOM.fore, ROOM.aft, BAY, ROOM.ceiling), ROOM.x0, 1);
  acrossZ(b.tan, box2(ROOM.x0, xr, BAY, ROOM.ceiling), ROOM.fore, -1);
  acrossZ(b.tan, box2(ROOM.x0, xr, BAY, ROOM.ceiling), ROOM.aft, 1);
  quad(b.tan, [[xr, BAY, DORM.door[0]], [DH.star, BAY, DORM.door[0]], [DH.star, LEAF.high + 0.05, DORM.door[0]], [xr, LEAF.high + 0.05, DORM.door[0]]], [0, 0, -1]);
  quad(b.tan, [[xr, BAY, DORM.door[1]], [DH.star, BAY, DORM.door[1]], [DH.star, LEAF.high + 0.05, DORM.door[1]], [xr, LEAF.high + 0.05, DORM.door[1]]], [0, 0, 1]);
  // Its bunk along the hull's side: a frame, a mattress, a blanket and a pillow; the amber panel over
  // it; the table.
  const [bz0, bz1] = [ROOM.fore - 0.1, ROOM.aft + 0.1];
  cube(b.wood, 0.8, 0.36, bz0 - bz1, ROOM.x0 + 0.42, 0.18, (bz0 + bz1) / 2);
  cube(b.white, 0.74, 0.14, bz0 - bz1 - 0.06, ROOM.x0 + 0.42, 0.43, (bz0 + bz1) / 2);
  cube(b.blanket, 0.78, 0.04, (bz0 - bz1) * 0.6, ROOM.x0 + 0.43, 0.52, bz1 + (bz0 - bz1) * 0.3);
  block(b.white, [ROOM.x0 + 0.42, 0.55, bz0 - 0.22], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.25, 0.06, 0.14]);
  cube(b.amber, 0.02, 0.9, 1.3, ROOM.x0 + 0.012, 1.45, (bz0 + bz1) / 2);
  for (const z of [bz0 - 0.05, (bz0 + bz1) / 2, bz1 + 0.05]) cube(b.wood, 0.04, 1.0, 0.05, ROOM.x0 + 0.03, 1.45, z);
  for (const y of [0.98, 1.92]) cube(b.wood, 0.04, 0.05, bz0 - bz1 + 0.05, ROOM.x0 + 0.03, y, (bz0 + bz1) / 2);
  cube(b.wood, 0.45, 0.04, 0.36, -1.65, 0.68, ROOM.fore - 0.25);
  for (const s of [-1, 1]) for (const t of [-1, 1]) cube(b.wood, 0.035, 0.66, 0.035, -1.65 + s * 0.19, 0.33, ROOM.fore - 0.25 + t * 0.15);
}

///////////////
// The aft hall
///////////////

// One of the hall's walls of boxy blue-grey panels (frames 28, 29) along x, its face turned `facing`:
// the plate; raised boxes low; a band of pale boxes at chest height; grilles of mesh high; a white
// tube lamp beside every other bay; from z0 to z1.
function boxyWall(b, x, facing, z0, z1, skip = []) {
  const bays = Math.max(1, Math.round((z0 - z1) / 1.3));
  const long = (z0 - z1) / bays;
  for (let i = 0; i < bays; i += 1) {
    const [a, c] = [z0 - i * long, z0 - (i + 1) * long];
    if (skip.some(([s0, s1]) => a > s1 && c < s0)) continue;
    const mz = (a + c) / 2;
    const out = (d) => x + facing * d;
    cube(b.blueGrey, 0.08, 0.95, long - 0.16, out(0.04), UP + 0.6, mz);
    cube(b.dark, 0.02, 0.85, long - 0.26, out(0.085), UP + 0.6, mz);
    cube(b.panelPale, 0.12, 0.42, long - 0.12, out(0.06), UP + 1.36, mz);
    for (const k of [-1, 1]) cube(b.dark, 0.13, 0.43, 0.012, out(0.06), UP + 1.36, mz + k * (long / 6));
    cube(b.mesh, 0.01, 0.62, long - 0.3, out(0.05), UP + 2.0, mz);
    cube(b.dark, 0.01, 0.62, long - 0.3, out(0.02), UP + 2.0, mz);
    cube(b.rib, 0.1, HALL.ceiling - UP, 0.1, out(0.05), (UP + HALL.ceiling) / 2, a - 0.02);
    if (i % 2 === 0) {
      rod(b.tube, [out(0.12), UP + 0.9, c + 0.16], [out(0.12), UP + 2.1, c + 0.16], 0.035, 8);
      cube(b.dark, 0.06, 1.3, 0.1, out(0.05), UP + 1.5, c + 0.16);
    }
  }
}

// The aft hall: its grating floor over a dark sub-floor, round the stair's hole; its walls and
// ceiling; the galley stair's shaft up through the ceiling; the oval doors fore and aft; the rails
// round the hole; the galley stair; ducts and pipes overhead, a round ceiling lamp, floor lamps by
// the catwalk's door, the fuse box and the stencil over the engine room's door.
function aftHall(b, lit) {
  const { star, port, ceiling } = HALL;
  const [f, a] = [AH.fore, AH.aft];
  const floor = [[star, f], [port, f], [port, WELL.fore], [WELL.x, WELL.fore], [WELL.x, WELL.back], [port, WELL.back], [port, a], [star, a]];
  plate(b.dark, floor, UP - 0.06);
  plate(b.grating, floor, UP);
  plate(b.grating, [[-OVALS.engine.wide / 2, a], [OVALS.engine.wide / 2, a], [OVALS.engine.wide / 2, E.fore], [-OVALS.engine.wide / 2, E.fore]], UP);
  plate(b.dark, [[-OVALS.engine.wide / 2, a], [OVALS.engine.wide / 2, a], [OVALS.engine.wide / 2, E.fore], [-OVALS.engine.wide / 2, E.fore]], UP - 0.06);
  // Walls, ceiling and the shaft.
  alongX(b.blueGrey, [[f, UP], [a, UP], [a, ceiling], [SHAFT.aft, ceiling], [SHAFT.aft, SHAFT.top], [SHAFT.fore, SHAFT.top], [SHAFT.fore, ceiling], [f, ceiling]], star, 1);
  alongX(b.blueGrey, box2(f, a, UP, ceiling), port, -1);
  acrossZ(b.blueGrey, box2(star, port, UP, ceiling), f, -1, [hole(OVALS.bayAft)]);
  acrossZ(b.blueGrey, box2(star, port, UP, ceiling), a, 1, [hole(OVALS.engine)]);
  plate(b.blueGrey, [[star, SHAFT.aft], [SHAFT.x[1], SHAFT.aft], [SHAFT.x[1], f], [port, f], [port, a], [star, a]], ceiling, -1);
  alongX(b.blueGrey, box2(SHAFT.fore, SHAFT.aft, ceiling, SHAFT.top), SHAFT.x[1], -1);
  acrossZ(b.blueGrey, box2(star, SHAFT.x[1], ceiling, SHAFT.top), SHAFT.aft, 1);
  acrossZ(b.blueGrey, box2(star, SHAFT.x[1], ceiling, SHAFT.top), SHAFT.fore, -1, [box2(GS.x[0] - 0.08, GS.x[1] + 0.06, GALLEY - 0.05, GALLEY + 2.15)]);
  plate(b.blueGrey, [[star, SHAFT.fore], [SHAFT.x[1], SHAFT.fore], [SHAFT.x[1], SHAFT.aft], [star, SHAFT.aft]], SHAFT.top, -1);
  oval(b.rim, OVALS.bayAft.at, 0, OVALS.bayAft);
  oval(b.rim, OVALS.engine.at, 0, OVALS.engine);
  // The walls' panels; the port wall's run is broken where the stair comes up beside it.
  boxyWall(b, star, 1, f - 0.1, a + 0.1, [[f, SHAFT.aft]]);
  boxyWall(b, port, -1, f - 0.1, a + 0.1);
  // Ribs across the ceiling, lit panels between them, the round lamp; ducts and pipes along it.
  for (let z = f - 0.5; z > a; z -= 1.05) cube(b.rib, port - (z > SHAFT.aft ? SHAFT.x[1] : star), 0.14, 0.14, (port + (z > SHAFT.aft ? SHAFT.x[1] : star)) / 2, ceiling - 0.07, z, ['+v']);
  for (const z of [-12.55, -13.6]) cube(b.tube, 1.2, 0.01, 0.4, 0.6, ceiling - 0.006, z);
  put(b.tube, new THREE.CircleGeometry(0.17, 14), [0.6, ceiling - 0.012, -10.0], [PI / 2, 0, 0]);
  put(b.dark, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14, 1, true), [0.6, ceiling - 0.03, -10.0]);
  for (const [x, r] of [[0.0, 0.17], [1.25, 0.13]]) {
    const run = [[x, ceiling - 0.3, f - 0.05], [x, ceiling - 0.3, a + 0.75]];  // ending short of the engine door's rim
    pipe(b.duct, run, r, 10);
    for (let z = f - 0.25; z > a; z -= 0.3) band(b.duct, [x, ceiling - 0.3], r + 0.02, z - 0.03, z + 0.03, 8);
    for (const z of [f - 1.2, -12.4, a + 0.6]) rod(b.cage, [x, ceiling - 0.3 + r, z], [x, ceiling - 0.02, z], 0.012, 3);
  }
  for (const [y, r, m] of [[UP + 2.35, 0.05, 'pipe'], [UP + 2.2, 0.035, 'copper'], [UP + 0.25, 0.06, 'pipe']]) pipe(b[m], [[port - 0.12, y, WELL.back - 0.1], [port - 0.12, y, a + 0.05]], r, 6);
  // Floor lamps either side of each door's sill, and the white tube lamps standing beside the engine
  // room's door (frame 28).
  for (const s of [-1, 1]) {
    for (const z of [f - 0.25, a + 0.25]) {
      put(b.tube, new THREE.SphereGeometry(0.11, 10, 4, 0, TAU, 0, PI / 2), [s * 0.95, UP, z]);
      put(b.dark, new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10, 1, true), [s * 0.95, UP + 0.015, z]);
    }
    const tx = s * (OVALS.engine.wide / 2 + 0.3);
    rod(b.tube, [tx, UP + 0.5, a + 0.06], [tx, UP + 2.1, a + 0.06], 0.035, 8);
    cube(b.dark, 0.1, 1.7, 0.04, tx, UP + 1.3, a + 0.02);
  }
  // The rails round the stair's hole: across its forward end and down its inboard side.
  cableRail(b.cable, [[port - 0.05, WELL.fore - 0.03], [WELL.x - 0.03, WELL.fore - 0.03], [WELL.x - 0.03, WELL.back + 0.35]], UP, { high: 1.0, every: 1.1 });
  pipe(b.rail, [[port - 0.05, UP + 1.0, WELL.fore - 0.03], [WELL.x - 0.03, UP + 1.0, WELL.fore - 0.03], [WELL.x - 0.03, UP + 1.0, WELL.back + 0.35]], 0.025, 6);
  // The galley's stair, its rails both sides.
  const gx = (GS.x[0] + GS.x[1]) / 2;
  stair(b, [gx, UP, GS.foot], [gx, GALLEY, GS.top], GS.x[1] - GS.x[0], { rails: [true, true], high: 0.95 });
  // Past the galley's aft door the landing, level with the galley: grating, a tube lamp over it and
  // a duct along it (frames 23, 26), before the stair goes down.
  const land = [[SHAFT.x[0], SHAFT.fore], [SHAFT.x[1], SHAFT.fore], [SHAFT.x[1], GS.top], [SHAFT.x[0], GS.top]];
  plate(b.grating, land, GALLEY);
  plate(b.dark, land, GALLEY - 0.06, -1);
  cube(b.tube, 0.8, 0.01, 0.3, (SHAFT.x[0] + SHAFT.x[1]) / 2, SHAFT.top - 0.006, (SHAFT.fore + GS.top) / 2);
  pipe(b.duct, [[SHAFT.x[1] - 0.2, SHAFT.top - 0.35, SHAFT.fore - 0.05], [SHAFT.x[1] - 0.2, SHAFT.top - 0.35, SHAFT.aft + 0.05]], 0.13, 10);
  pipe(b.pipe, [[SHAFT.x[0] + 0.08, GALLEY + 1.9, SHAFT.fore - 0.05], [SHAFT.x[0] + 0.08, GALLEY + 1.9, SHAFT.aft + 0.05]], 0.04, 6);
  // The engine room door's sill, its raised cheeks either side through the bulkhead.
  for (const s of [-1, 1]) cube(b.rib, 0.1, 0.24, 0.72, s * 0.52, UP + 0.12, (AH.aft + E.fore) / 2);
  // The fuse box with its wires, and the stencil over the engine room's door.
  cube(b.panel, 0.05, 0.62, 0.48, star + 0.04, UP + 1.5, -13.3);
  card(lit.into, [star + 0.067, UP + 1.5, -13.3], [0, 0, -1], [0, 1, 0], 0.44, 0.56, lit.uv.fuse);
  for (let k = 0; k < 3; k += 1) pipe(b.cable, [[star + 0.06, UP + 1.81, -13.42 + k * 0.1], [star + 0.08, UP + 2.2, -13.5 + k * 0.12], [star + 0.06, ceiling, -13.6 + k * 0.14]], 0.012, 4);
  card(lit.into, [0, UP + OVALS.engine.high + 0.38, a + 0.005], [1, 0, 0], [0, 1, 0], 0.62, 0.16, lit.uv.engine);
}

///////////////
// The engine room
///////////////

// The engine room's shell: the iron round it all and the arched ribs; the bulkheads fore, with the
// oval door, and aft; the floor, solid plate either side of a grating over the trough down the
// middle, the trough glowing under the core.
function engineShell(b) {
  lining(b.iron, E.fore, E.aft, { low: UP - 0.35, step: 0.61, count: 36 });
  for (const z of RIBS) rib(b.ironRib, z, { deep: 0.3, wide: 0.26, low: UP - 0.05, count: 36 });
  acrossZ(b.iron, bulkhead(E.fore, UP - 0.35), E.fore, -1, [hole(OVALS.engine)]);
  acrossZ(b.iron, bulkhead(E.aft, UP - 0.35), E.aft, 1);
  const edge = (s, z0, z1) => span(z0, z1, 8).map((z) => [s * (wall(z, UP) - 0.02), z]);
  const t = TROUGH.half;
  plate(b.deck, [...edge(-1, E.fore, E.aft), [-t, E.aft], [-t, E.fore]], UP);
  plate(b.deck, [[t, E.fore], [t, E.aft], ...edge(1, E.aft, E.fore)], UP);
  plate(b.grating, box2(-t, t, E.fore, E.aft), UP);
  plate(b.dark, [[-t, E.fore], [t, E.fore], [t, TROUGH.glow[0]], [-t, TROUGH.glow[0]]], TROUGH.low);
  plate(b.dark, [[-t, TROUGH.glow[1]], [t, TROUGH.glow[1]], [t, E.aft], [-t, E.aft]], TROUGH.low);
  for (const s of [-1, 1]) quad(b.dark, [[s * t, TROUGH.low, E.fore], [s * t, TROUGH.low, E.aft], [s * t, UP, E.aft], [s * t, UP, E.fore]], [-s, 0, 0]);
  for (const z of [-15.6, -16.9, -18.2]) cube(b.ironRib, 2 * t, 0.06, 0.08, 0, UP - 0.035, z);
}

// The disc on the aft wall (frame 38): a thick ring, the recessed face within it, spokes across the
// face to a hub, bolts round the ring.
function disc(b) {
  const [cx, cy, z] = DISC.at;
  const [hub, face, outer] = DISC.r;
  ring(b.ironRib, [cx, cy], face, outer, z + 0.14, 48);
  band(b.ironRib, [cx, cy], outer, z, z + 0.14, 48, 1);
  band(b.dark, [cx, cy], face, z + 0.04, z + 0.14, 48, -1);
  ring(b.engine, [cx, cy], hub, face, z + 0.04, 48);
  for (let k = 0; k < 8; k += 1) {
    const a = (k * TAU) / 8 + PI / 8;
    block(b.dark, [cx + Math.cos(a) * (face + hub) / 2, cy + Math.sin(a) * (face + hub) / 2, z + 0.08], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(face - hub) / 2, 0.06, 0.04]);
  }
  put(b.brass, new THREE.CylinderGeometry(hub, hub + 0.05, 0.2, 14, 1, true), [cx, cy, z + 0.1], [PI / 2, 0, 0]);
  put(b.dark, new THREE.CircleGeometry(hub, 14), [cx, cy, z + 0.2]);
  for (let k = 0; k < 24; k += 1) {
    const a = (k * TAU) / 24;
    cube(b.brass, 0.06, 0.06, 0.04, cx + Math.cos(a) * (face + outer) / 2, cy + Math.sin(a) * (face + outer) / 2, z + 0.16);
  }
}

// The mesh panels between the ribs, lit from behind, high on both sides; their frames.
function meshPanels(b, glow) {
  const [low, high] = [UP + 1.25, UP + 3.6];
  for (let i = 0; i < RIBS.length - 1; i += 1) {
    const [za, zb] = [RIBS[i] - 0.17, RIBS[i + 1] + 0.17];
    for (const s of [-1, 1]) {
      const pick = (z) => section(z, { inset: 0.16, low, high, count: 64 }).points.filter(([x]) => x * s > 0);
      const [pa, pb] = [pick(za), pick(zb)];
      const n = Math.min(pa.length, pb.length);
      if (n < 2) continue;
      const [u0, v0, u1, v1] = glow.uv.mesh;
      for (let k = 0; k < n - 1; k += 1) {
        const [f0, f1] = [k / (n - 1), (k + 1) / (n - 1)];
        const corners = [[...pa[k], za], [...pb[k], zb], [...pb[k + 1], zb], [...pa[k + 1], za]];
        const mid = [(pa[k][0] + pb[k + 1][0]) / 2, (pa[k][1] + pb[k + 1][1]) / 2];
        quad(glow.into, corners, [-mid[0], 4.43 - mid[1], 0], [[u0, v0 + (v1 - v0) * f0], [u1, v0 + (v1 - v0) * f0], [u1, v0 + (v1 - v0) * f1], [u0, v0 + (v1 - v0) * f1]]);
      }
      for (const p of [pa[0], pa[n - 1]]) {
        const q = p === pa[0] ? pb[0] : pb[n - 1];
        rod(b.ironRib, [p[0], p[1], za], [q[0], q[1], zb], 0.05, 4);
      }
    }
  }
}

// The glass lamps hung from the vault (frame 38): a cap, a cage round a glass globe, a bulb in it,
// and the rod or bracket it hangs on.
function globes(b) {
  const at = [LAYOUT.engineLamps[0], [2.1, 7.3, -18.0], [-2.1, 7.3, -15.7]];
  for (const [x, y, z] of at) {
    put(b.glass, new THREE.SphereGeometry(0.24, 12, 8), [x, y, z], [0, 0, 0], [1, 1.25, 1]);
    cube(b.bulb, 0.1, 0.16, 0.1, x, y, z);
    put(b.dark, new THREE.CylinderGeometry(0.1, 0.2, 0.14, 10), [x, y + 0.33, z]);
    for (let k = 0; k < 4; k += 1) {
      const a = (k * TAU) / 4 + 0.4;
      pipe(b.cage, [[x + Math.cos(a) * 0.18, y + 0.28, z + Math.sin(a) * 0.18], [x + Math.cos(a) * 0.26, y, z + Math.sin(a) * 0.26], [x, y - 0.33, z]], 0.008, 3);
    }
    const top = [x, y + 0.4, z];
    if (Math.abs(x) < 0.5) rod(b.cage, top, [x, 9.3, z], 0.015, 4);
    else pipe(b.ironRib, [top, [x, y + 0.8, z], [Math.sign(x) * (wall(z, y + 0.8) - 0.3), y + 0.8, z]], 0.04, 5);
  }
}

// Pipes along both walls, cables slung across the vault, boxes of gear on the walls with their lamps,
// a valve wheel by the door.
function fittings(b) {
  for (const s of [-1, 1]) {
    const run = span(E.fore - 0.1, E.aft + 0.2, 6);
    pipe(b.copper, run.map((z) => [s * (wall(z, 6.95) - 0.34), 6.95, z]), 0.075, 6);
    pipe(b.pipe, run.map((z) => [s * (wall(z, 5.0) - 0.35), 5.0, z]), 0.06, 6);
  }
  for (const [z, sag] of [[-16.3, 0.5], [-17.2, 0.35], [-18.9, 0.6]]) {
    const ends = [-2.8, 2.8];
    pipe(b.cable, span(0, 1, 6).map((f) => [ends[0] + (ends[1] - ends[0]) * f, 8.4 - sag * Math.sin(PI * f), z + 0.2 * (f - 0.5)]), 0.016, 4);
  }
  for (const [s, z, y] of [[-1, -15.4, 5.55], [1, -19.0, 5.75], [-1, -19.0, 6.0]]) {
    const x = s * (wall(z, y) - 0.42);
    cube(b.panel, 0.3, 0.42, 0.5, x, y, z);
    for (let k = 0; k < 3; k += 1) cube(b.lampAmber, 0.012, 0.05, 0.05, x - s * 0.156, y + 0.12, z - 0.15 + k * 0.15);
    cube(b.dark, 0.012, 0.16, 0.36, x - s * 0.156, y - 0.06, z);
  }
  put(b.brass, new THREE.TorusGeometry(0.16, 0.02, 4, 14), [-1.4, UP + 1.4, E.fore - 0.12]);
  rod(b.brass, [-1.56, UP + 1.4, E.fore - 0.12], [-1.24, UP + 1.4, E.fore - 0.12], 0.012, 4);
  pipe(b.copper, [[-1.4, UP, E.fore - 0.12], [-1.4, UP + 2.6, E.fore - 0.12], [-0.9, UP + 3.0, E.fore - 0.12]], 0.05, 6);
}

// The core (frame 39): a dark iron wheel with a thick tyre, six broad spokes and a hub, turning about
// the ship's long axis on its shaft; a rust-red face to its tyre and brass bolts, so it stands out
// against the disc behind; the grille that fences it; the glowing slot under it.
function core(zone, b, s, own) {
  const [x, y, z] = CORE.at;
  const r = CORE.r;
  const half = CORE.long / 2;
  const wheel = new THREE.Group();
  wheel.position.set(x, y, z);
  zone.add(wheel);
  const p = { dark: bin(), rust: bin(), brass: bin() };
  band(p.dark, [0, 0], r, -half, half, 40, 1);
  band(p.dark, [0, 0], r - 0.26, -half, half, 40, -1);
  ring(p.rust, [0, 0], r - 0.26, r, half, 40, 1);
  ring(p.rust, [0, 0], r - 0.26, r, -half, 40, -1);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6;
    const mid = (r - 0.26 + 0.32) / 2;
    block(p.dark, [Math.cos(a) * mid, Math.sin(a) * mid, 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(r - 0.26 - 0.32) / 2 + 0.02, 0.13, half * 0.7]);
    for (const end of [-1, 1]) block(p.rust, [Math.cos(a) * mid, Math.sin(a) * mid, end * (half * 0.7 + 0.005)], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(r - 0.26 - 0.32) / 2 - 0.04, 0.04, 0.006]);
  }
  put(p.dark, new THREE.CylinderGeometry(0.34, 0.34, CORE.long + 0.2, 16), [0, 0, 0], [PI / 2, 0, 0]);
  put(p.brass, new THREE.CylinderGeometry(0.2, 0.2, CORE.long + 0.36, 12), [0, 0, 0], [PI / 2, 0, 0]);
  for (let k = 0; k < 16; k += 1) {
    const a = (k * TAU) / 16;
    for (const end of [-1, 1]) cube(p.brass, 0.07, 0.07, 0.04, Math.cos(a) * (r - 0.13), Math.sin(a) * (r - 0.13), end * (half + 0.02));
  }
  mesh(wheel, p.dark, own.coreIron, 'serenity-core-iron');
  mesh(wheel, p.rust, s.rust, 'serenity-core-face');
  mesh(wheel, p.brass, s.brass, 'serenity-core-brass');
  // Its shaft's bearings, on frames from the floor.
  for (const end of [-1, 1]) {
    const zf = z + end * (half + 0.16);
    put(b.brass, new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14), [x, y, zf], [PI / 2, 0, 0]);
    for (const side of [-1, 1]) rod(b.ironRib, [x + side * 0.85, UP, zf], [x + side * 0.18, y - 0.2, zf], 0.06, 5);
  }
  // The grille round it.
  const [rx, rz] = CORE.rail;
  const fence = [[x + rx, z - rz], [x + rx, z + rz], [x - rx, z + rz], [x - rx, z - rz]];
  for (let i = 0; i < fence.length - 1; i += 1) {
    const [[ax, az], [cx, cz]] = [fence[i], fence[i + 1]];
    pipe(b.ironRib, [[ax, UP + 1.0, az], [cx, UP + 1.0, cz]], 0.035, 5);
    pipe(b.ironRib, [[ax, UP + 0.3, az], [cx, UP + 0.3, cz]], 0.025, 5);
    rod(b.ironRib, [ax, UP, az], [ax, UP + 1.0, az], 0.035, 5);
    const long = Math.hypot(cx - ax, cz - az);
    const along = [(cx - ax) / long, 0, (cz - az) / long];
    block(b.mesh, [(ax + cx) / 2, UP + 0.65, (az + cz) / 2], [along, [0, 1, 0], [-along[2], 0, along[0]]], [long / 2, 0.34, 0.006]);
  }
  rod(b.ironRib, [fence[3][0], UP, fence[3][1]], [fence[3][0], UP + 1.0, fence[3][1]], 0.035, 5);
  // The slot under it, glowing through the grating.
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(TROUGH.half * 2, TROUGH.glow[0] - TROUGH.glow[1]), new THREE.MeshBasicMaterial({ color: '#FFB347', map: canvasTex(64, 64, slotGlow), toneMapped: false }));
  slot.rotation.x = -PI / 2;
  slot.position.set(0, TROUGH.low + 0.005, (TROUGH.glow[0] + TROUGH.glow[1]) / 2);
  zone.add(slot);
  for (const zg of TROUGH.glow) quad(b.dark, [[-TROUGH.half, TROUGH.low, zg], [TROUGH.half, TROUGH.low, zg], [TROUGH.half, UP, zg], [-TROUGH.half, UP, zg]], [0, 0, zg === TROUGH.glow[0] ? -1 : 1]);
  const light = new THREE.PointLight(LAMPS.core, 2.5, 9, 1.3);
  light.position.set(x, UP + 0.35, z + rz + 0.25);
  zone.add(light);
  Object.assign(own, { drum: wheel, pit: slot.material, light });
}

// Kaylee's hammock (frame 38): two posts with brackets to the hull, ropes from their hooks to the
// striped canvas slung between, a pillow in it. The canvas and what is in it hang in a group that
// sways.
function hammock(zone, b, s) {
  const [x, top, zm] = H.at;
  const [za, zb] = H.ends;
  const hook = top + 0.35;
  for (const z of [za, zb]) {
    pipe(b.pipe, [[x, UP, z], [x, hook + 0.5, z]], 0.045, 8);
    pipe(b.pipe, [[x, hook + 0.45, z], [-(wall(z, hook + 0.45) - 0.1), hook + 0.45, z]], 0.03, 6);
    cube(b.ironRib, 0.2, 0.03, 0.2, x, UP + 0.015, z);
  }
  const slung = new THREE.Group();
  slung.position.set(x, hook, zm);
  zone.add(slung);
  const into = { canvas: bin(), rope: bin(), pillow: bin() };
  const long = Math.abs(za - zb) - 0.5;
  const [u, v] = [12, 4];
  const at = (i, j) => {
    const f = i / u;
    const g = j / v - 0.5;
    const width = 0.18 + 0.72 * Math.sqrt(Math.sin(PI * f));
    const drop = 0.25 + SAG * Math.sin(PI * f) + 0.1 * Math.sin(PI * f) * Math.cos(PI * g);
    return [g * width, -drop, (f - 0.5) * long];
  };
  for (let i = 0; i < u; i += 1) {
    for (let j = 0; j < v; j += 1) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const uv = [[j / v, i / u], [j / v, (i + 1) / u], [(j + 1) / v, (i + 1) / u], [(j + 1) / v, i / u]];
      quad(into.canvas, c, [0, 1, 0], uv);
      quad(into.canvas, c, [0, -1, 0], uv);
    }
  }
  for (const end of [-1, 1]) {
    const tip = [0, 0, end * (Math.abs(za - zb) / 2 - 0.06)];
    for (let j = 0; j <= v; j += 1) rod(into.rope, tip, at(end > 0 ? u : 0, j), 0.008, 3);
  }
  put(into.pillow, new THREE.SphereGeometry(0.16, 10, 6), [0, -0.38, -long / 2 + 0.35], [0, 0, 0], [1.3, 0.45, 0.8]);
  const cloth = painted(stripes, [128, 32], { rough: 0.95, metal: 0 });
  mesh(slung, into.canvas, cloth, 'serenity-hammock-canvas');
  mesh(slung, into.rope, s.pipe, 'serenity-hammock-rope');
  mesh(slung, into.pillow, s.white, 'serenity-hammock-pillow');
  hitBox(zone, 'serenity-hammock', 0.9, 0.5, long, x, hook - 0.55, zm);
  return slung;
}

// The workbench along the port side (frame 38): a heavy cabinet with a steel top, a lathe on it
// with its headstock, chuck, bed and tailstock and their handwheels, a red toolbox and wrenches; a
// board of tools on the hull over it.
function workbench(b) {
  const [bx, bz] = W.at;
  const [hx, hz] = W.half;
  const [x0, x1] = [bx - hx, bx + hx + 0.15];
  const mx = (x0 + x1) / 2;
  cube(b.engine, x1 - x0, DESK - UP - 0.05, hz * 2, mx, (UP + DESK - 0.05) / 2, bz);
  cube(b.dark, 0.02, 0.5, hz * 2 - 0.2, x0 - 0.005, UP + 0.45, bz);
  cube(b.tin, x1 - x0 + 0.04, 0.05, hz * 2 + 0.04, mx, DESK - 0.025, bz);
  const lathe = [mx - 0.05, DESK, bz];
  cube(b.panel, 0.32, 0.14, 1.2, lathe[0], DESK + 0.07, bz);
  cube(b.panel, 0.4, 0.38, 0.36, lathe[0], DESK + 0.19, bz + 0.45);
  put(b.tin, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10), [lathe[0], DESK + 0.25, bz + 0.21], [PI / 2, 0, 0]);
  cube(b.panel, 0.2, 0.22, 0.18, lathe[0], DESK + 0.25, bz - 0.45);
  rod(b.tin, [lathe[0], DESK + 0.25, bz - 0.36], [lathe[0], DESK + 0.25, bz + 0.15], 0.012, 5);
  for (const [z, r] of [[bz - 0.56, 0.08], [bz + 0.65, 0.1]]) put(b.brass, new THREE.TorusGeometry(r, 0.012, 4, 10), [lathe[0], DESK + 0.22, z]);
  cube(b.redPlastic, 0.28, 0.16, 0.4, x1 - 0.18, DESK + 0.08, bz - 0.7);
  for (let k = 0; k < 3; k += 1) rod(b.tin, [x0 + 0.1, DESK + 0.008, bz - 0.2 + k * 0.08], [x0 + 0.13, DESK + 0.008, bz + 0.05 + k * 0.09], 0.01, 4);
  const wx = wall(bz, DESK + 0.7) - 0.18;
  cube(b.panel, 0.03, 0.7, 1.4, wx, DESK + 0.7, bz, ['+u']);
  for (let k = 0; k < 7; k += 1) {
    const z = bz - 0.6 + k * 0.2;
    rod(b.tin, [wx - 0.02, DESK + 0.95, z], [wx - 0.02, DESK + 0.52 + 0.1 * hash(k + 3), z + 0.02], 0.012, 4);
  }
}

// The engine's panel by the door: its pedestal, the face of gauges and lamps (whose needles are
// separate), and the lever on its front, which is worked.
function panelSet(zone, b, lit, s, own) {
  const [x0, x1] = PANEL.x;
  const [z0, z1] = PANEL.z;
  const mx = (x0 + x1) / 2;
  cube(b.panel, x1 - x0, PANEL.top - UP, z0 - z1, mx, (UP + PANEL.top) / 2, (z0 + z1) / 2);
  cube(b.brass, x1 - x0 + 0.03, 0.03, z0 - z1 + 0.03, mx, PANEL.top + 0.015, (z0 + z1) / 2);
  const face = [mx, UP + 1.02, z1 - 0.004];
  card(lit.into, face, [-1, 0, 0], [0, 1, 0], x1 - x0 - 0.04, 0.5, lit.uv.panel);
  const needles = [0.28, 0.72].map((f) => {
    const pivot = new THREE.Group();
    pivot.position.set(x1 - 0.02 - f * (x1 - x0 - 0.04), face[1] + 0.25 - 0.42 * 0.5, z1 - 0.012);
    zone.add(pivot);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.075, 0.004), s.rust);
    needle.position.y = 0.032;
    pivot.add(needle);
    return pivot;
  });
  // The lever, out of a slot in the pedestal's front, its grip red.
  cube(b.dark, 0.06, 0.3, 0.02, LEVER[0], UP + 0.62, z1 - 0.008);
  const lever = new THREE.Group();
  lever.name = 'serenity-spin-lever';
  lever.position.set(LEVER[0], UP + 0.62, z1 - 0.02);
  zone.add(lever);
  const arm = { tin: bin(), red: bin() };
  const grip = [0, LEVER[1] - lever.position.y, LEVER[2] - lever.position.z];
  rod(arm.tin, [0, 0, 0], grip, 0.022, 6);
  put(arm.red, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8), grip, [0, 0, PI / 2]);
  mesh(lever, arm.tin, s.tin, 'serenity-spin-lever-arm');
  mesh(lever, arm.red, own.red, 'serenity-spin-lever-grip');
  hitBox(lever, 'serenity-spin-lever-reach', 0.26, 0.6, 0.3, 0, grip[1] / 2, grip[2] / 2);
  return { lever, needles };
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const s = surfaces();
  const own = { now: 0, last: null, angle: 0, level: 0, kickAt: -Infinity, throw: 0, open: 0, down: 0, seated: false, sitAt: null, key: null };
  own.red = std('#A32A1E', { rough: 0.45, metal: 0.1 });
  own.coreIron = std('#4A403B', { rough: 0.42, metal: 0.3, flat: false });  // the core's iron: dark, but its curves still catch the light
  const materials = {
    ...s,
    red: own.red,
    redPlastic: std('#B8261A', { rough: 0.35, metal: 0 }),
    leather: std('#B98A44', { rough: 0.62, metal: 0.05, flat: false }),
    chair: std('#5E2A20', { rough: 0.5, metal: 0.05, flat: false }),  // the surgical chair's red-brown leather
    lampWhite: std('#EDE2C8', { rough: 0.5, metal: 0, flat: false }),
    lampGlow: basic('#FFC77E'),
    lampAmber: basic('#FFB347'),
    panelPale: std('#AEB4B0', { rough: 0.6, metal: 0.25 }),
    sheet: std('#C9D6DE', { rough: 0.9, metal: 0, side: THREE.DoubleSide }),
    tube: basic('#F2F6F4'),
    duct: std('#8E7468', { rough: 0.8, metal: 0.1, flat: false }),
    ironRib: painted((pen, w, h) => {
      pen.fillStyle = '#5A2E20';
      pen.fillRect(0, 0, w, h);
      grime(pen, w, h, 0, 14, 5);
    }, [64, 64], { rough: 0.6, metal: 0.35, metre: true }),
  };

  // The lower deck: the common area, the infirmary and the dorms, each into heaps of its own so the
  // check's count can be read area by area before serenity.js joins the zone's.
  const lower = zones.lower;
  const lit = sheet({
    rug: [256, 200, rug],
    comm: [160, 104, commPanel],
    lattice: [96, 120, dormLattice],
    porthole: [96, 96, porthole],
    infirmary: [256, 70, tag('INFIRMARY', '医务室', '#E6EAEA', '#2E4E66')],
    deck: [200, 56, tag('DECK 3 AFT', '', '#C9A35A')],
    berth1: [120, 40, tag('BERTH 1')],
    berth2: [120, 40, tag('BERTH 2')],
    berth3: [120, 40, tag('BERTH 3')],
  }, { lit: true });
  const glow = sheet({ panes: [96, 120, dormPanes], blind: [160, 240, blind], screen: [64, 48, (pen, w, h) => {
    pen.fillStyle = '#0E2A18';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#7CFFB0';
    for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.1, h * (0.2 + k * 0.18), w * (0.3 + 0.5 * hash(k + 9)), 3);
  }] });
  const washSheet = sheet({ wash: [16, 64, wash] });
  washSheet.material.transparent = true;
  washSheet.material.depthWrite = false;
  washSheet.material.blending = THREE.AdditiveBlending;
  const common = heaps();
  const infirm = heaps();
  const dorm = heaps();
  const L = { into: bin(), uv: lit.uv };
  const G = { into: bin(), uv: glow.uv };
  const Wsh = { into: bin(), uv: washSheet.uv };
  const LI = { into: bin(), uv: lit.uv };
  const GD = { into: bin(), uv: glow.uv };
  const LD = { into: bin(), uv: lit.uv };
  lowerShell(common);
  commonArea(common, L, G);
  lowerStair(common);
  windowWall(infirm, LI);
  const fronts = infirmary(infirm, LI, Wsh);
  dorms(dorm, GD, LD);
  const [ix, , iz] = LAYOUT.lowerLamps[0];
  const cool = new THREE.PointLight(LAMPS.infirmary, 3.2, 7, 1.4);
  cool.position.set(ix, IN.ceiling - 0.25, iz);
  lower.add(cool);
  const warm = new THREE.PointLight(LAMPS.common, 3.0, 9, 1.4);
  warm.position.set(1.15, 2.5, -12.0);
  lower.add(warm);
  lay(lower, common, materials, 'lower-common');
  lay(lower, infirm, materials, 'lower-infirmary');
  lay(lower, dorm, materials, 'lower-dorms');
  mesh(lower, L.into, lit.material, 'serenity-lower-common-signs');
  mesh(lower, G.into, glow.material, 'serenity-lower-common-glow');
  mesh(lower, LI.into, lit.material, 'serenity-lower-infirmary-signs');
  mesh(lower, Wsh.into, washSheet.material, 'serenity-lower-infirmary-wash');
  mesh(lower, GD.into, glow.material, 'serenity-lower-dorms-glow');
  mesh(lower, LD.into, lit.material, 'serenity-lower-dorms-signs');
  lampArm(lower, s, own);
  own.door = glassDoor(lower, s);
  own.cabinets = cabinetDoors(lower, s, fronts);
  cabinetsShut.fill(true);
  hitBox(lower, 'serenity-medbed', BED.half[0] * 2, 0.4, BED.half[1] * 2, BED.at[0], PAD - 0.1, BED.at[1]);
  // The monitor: its casing on an arm from the forward wall, its face with the sessions, the trace.
  const cbins = { white: bin(), tin: bin() };
  cube(cbins.white, 0.82, 0.6, 0.07, MON[0], MON[1], MON[2] + 0.055);
  rod(cbins.tin, [MON[0], MON[1], MON[2] + 0.09], [MON[0], MON[1], IN.fore - 0.02], 0.03, 6);
  mesh(lower, cbins.white, s.white, 'serenity-lower-infirmary-monitor-case');
  mesh(lower, cbins.tin, s.tin, 'serenity-lower-infirmary-monitor-mount');
  const screen = canvasTex(320, 220, (pen, w, h) => monitorFace(pen, w, h, [], false));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.52), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }));
  face.name = 'serenity-med-monitor';
  face.position.set(MON[0], MON[1], MON[2] + 0.015);
  face.rotation.y = PI;
  lower.add(face);
  const line = canvasTex(256, 64, trace);
  line.wrapS = THREE.RepeatWrapping;
  line.repeat.x = 2;
  const pulse = new THREE.MeshBasicMaterial({ map: line, color: '#7CFFB0', toneMapped: false });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.17), pulse);
  strip.position.set(MON[0] + 0.07, MON[1] + 0.1, MON[2] + 0.012);
  strip.rotation.y = PI;
  lower.add(strip);
  Object.assign(own, { screen, line, pulse });

  // The aft hall.
  const aft = zones.aft;
  const aftLit = sheet({ fuse: [128, 160, fusePanel], engine: [240, 62, tag('ENGINE ROOM', '引擎室', '#7A4026', '#E8DCC0')] }, { lit: true });
  const ab = heaps();
  const AL = { into: bin(), uv: aftLit.uv };
  aftHall(ab, AL);
  lay(aft, ab, materials, 'aft');
  mesh(aft, AL.into, aftLit.material, 'serenity-aft-signs');

  // The engine room.
  const engine = zones.engine;
  const engLit = sheet({ panel: [200, 170, enginePanel] }, { lit: true });
  const engGlow = sheet({ mesh: [128, 128, meshGlow] });
  const eb = heaps();
  const EL = { into: bin(), uv: engLit.uv };
  const EG = { into: bin(), uv: engGlow.uv };
  engineShell(eb);
  disc(eb);
  meshPanels(eb, EG);
  globes(eb);
  fittings(eb);
  core(engine, eb, s, own);
  own.slung = hammock(engine, eb, s);
  workbench(eb);
  Object.assign(own, panelSet(engine, eb, EL, s, own));
  const [wx, wy, wz] = LAYOUT.engineLamps[0];
  const work = new THREE.PointLight(LAMPS.work, 3.4, 11, 1.4);
  work.position.set(wx, wy - 0.1, wz);
  engine.add(work);
  lay(engine, eb, materials, 'engine');
  mesh(engine, EL.into, engLit.material, 'serenity-engine-signs');
  mesh(engine, EG.into, engGlow.material, 'serenity-engine-mesh-glow');

  own.fills = { lower: fill(lower, 0.4, '#E8D2B0', '#3A2E22'), aft: fill(aft, 0.5, '#7E9CA6', '#1E282C'), engine: fill(engine, 0.75, '#E0B49A', '#3A1E14') };
  return own;
}

///////////////
// Controls, and every frame aboard
///////////////

// The med bed's seat: on its edge facing out through the glass, and where the owner stands after.
const MEDBED = {
  eye: [BED.at[0] + BED.half[0] + 0.05, PAD + 0.7, BED.at[1] + 0.1],
  look: [3.0, 1.35, BED.at[1] + 0.1],
  stand: [-1.65, BAY, BED.at[1]],
};
// The hammock's: lying back in it, the core turning in view.
const HAMMOCK = {
  eye: [H.at[0] + 0.05, H.at[1] + 0.35, H.at[2] + 0.35],
  look: [CORE.at[0], CORE.at[1] - 0.1, CORE.at[2] - 0.3],
  stand: [-1.95, UP, H.at[2]],
};

// What the lever's and the cabinets' tips read: tip() is handed nothing, so whether the core is
// running up and whether each cabinet is shut are kept here.
let running = false;
const cabinetsShut = [true, true, true];

export const controls = [
  {
    id: 'lower-medbed', part: 'serenity-medbed', kind: 'seat', act: 'sit', label: 'Med bed: sit on its edge', seconds: 0.2,
    seat: MEDBED,
    move: (p, own, state) => {
      if (!own?.arm || state.count === own.bedCount) return;
      own.bedCount = state.count;
      const feet = own.feet;
      const at = feet ? [feet.x, feet.z] : null;
      const still = own.sitAt && at && Math.hypot(at[0] - own.sitAt[0], at[1] - own.sitAt[1]) < 1e-3;
      own.seated = !(own.seated && still);
      own.sitAt = own.seated ? at : null;
    },
  },
  ...['the cabinet over the forward counter', 'the cabinet aft by the hull', 'the cabinet aft by the glass'].map((name, i) => ({
    id: `lower-cabinet-${i + 1}`,
    part: `serenity-cabinet-${i + 1}`,
    kind: 'cabinet',
    label: `Infirmary: slide open ${name}`,
    seconds: 0.7,
    tip: () => `Infirmary: slide ${cabinetsShut[i] ? 'open' : 'shut'} ${name}`,
    move: (p, own, state) => {
      const cabinet = own?.cabinets?.[i];
      if (!cabinet) return;
      cabinetsShut[i] = !state.on;
      cabinet.open = state.on ? p : 1 - p;
      cabinet.slide.position.x = cabinet.travel * ease(cabinet.open);
    },
  })),
  { id: 'lower-monitor', part: 'serenity-med-monitor', kind: 'screen', act: 'sessions', label: 'Infirmary monitor: the sessions aboard', seconds: 0.4 },
  {
    id: 'engine-spin', part: 'serenity-spin-lever', kind: 'lever', label: 'Engine: spin up the core', seconds: 0.4,
    tip: () => (running ? 'Engine: the core is running up' : 'Engine: spin up the core'),
    move: (p, own, state) => {
      if (!own?.drum || state.count === own.spinCount) return;
      own.spinCount = state.count;
      own.kickAt = own.now;
    },
  },
  { id: 'engine-hammock', part: 'serenity-hammock', kind: 'seat', act: 'sit', label: 'Hammock: lie back', seat: HAMMOCK },
];

// How hard the lever runs the core, `since` seconds after it was thrown: up, held, and down again.
export function kickLevel(since) {
  if (!(since >= 0)) return 0;
  if (since < RUN.up) return ease(since / RUN.up);
  if (since < RUN.up + RUN.hold) return 1;
  if (since < RUN.up + RUN.hold + RUN.down) return 1 - ease((since - RUN.up - RUN.hold) / RUN.down);
  return 0;
}

// How hard the drive runs the core, by what the ship is doing: still on her berth, rising as she
// lifts, full through a burn, easing as she comes out of it, ticking over in orbit.
export function flightLevel(drive = {}) {
  const flight = clamp(drive.flight ?? 0, 0, 1);
  switch (drive.phase) {
    case 'lift': return 0.6 * flight;
    case 'jump': return 1;
    case 'drop': return 0.45 + 0.55 * flight;
    case 'orbit': return 0.3;
    case 'land': return 0.6 * flight;
    default: return 0;
  }
}

const DIM = new THREE.Color('#5A2A08');
const BRIGHT = new THREE.Color('#FFC46A');
const GREEN = new THREE.Color('#7CFFB0');
const ALARM = new THREE.Color('#FF5A4A');

// Every frame: the core turns as fast as the drive or the lever runs it, the slot under it and its
// light glow with it, the lever stands thrown while it runs and the needles read it; the hammock
// sways with the ship; the glass door slides open for anyone near it; the lamp swings down while
// someone sits on the table; the monitor's trace runs, red while a session waits on the owner, and
// its list is drawn again when the sessions change; each room's faint fill is on only while the
// owner is in it.
export function idle(t, own, drive = {}) {
  if (!own?.drum) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.now = t;
  own.feet = drive.feet ?? null;
  gate(own.fills, drive);
  // The core.
  const since = t - own.kickAt;
  running = since >= 0 && since < RUN.up + RUN.hold + RUN.down;
  const aim = Math.max(flightLevel(drive), kickLevel(since));
  own.level += (aim - own.level) * Math.min(1, dt * 2.5);
  const level = own.level;
  own.angle = (own.angle + dt * (0.35 + 7.5 * level)) % TAU;
  own.drum.rotation.z = own.angle;
  const flicker = 0.04 * Math.sin(t * 13.7) + 0.03 * Math.sin(t * 7.1 + 1.3);
  own.pit.color.copy(DIM).lerp(BRIGHT, clamp(0.35 + 0.65 * level + flicker, 0, 1));
  own.light.intensity = 2.5 + 6 * level + 2 * flicker;
  own.throw += ((running ? 1 : 0) - own.throw) * Math.min(1, dt * 6);
  own.lever.rotation.x = 0.5 - 1.0 * ease(own.throw);
  own.needles[0].rotation.z = 2.1 - 4.2 * level;
  own.needles[1].rotation.z = 1.4 - 2.6 * level - 0.05 * Math.sin(t * 1.7);
  own.slung.rotation.z = 0.025 * Math.sin(t * 0.7) + 0.05 * (drive.shake ?? 0) * Math.sin(t * 5.3);
  // The glass door.
  const feet = drive.feet;
  const near = !!feet && (feet.y ?? 0) < 1 && Math.hypot(feet.x - PANE, feet.z - (GAP[0] + GAP[1]) / 2) < 1.7;
  own.open = clamp(own.open + (near ? 1 : -1) * dt * 1.4, 0, 1);
  own.door.position.z = -SLIDE * ease(own.open);
  // The lamp, down while someone sits on the table: getting up moves the feet off where they were.
  if (own.seated && feet && own.sitAt && Math.hypot(feet.x - own.sitAt[0], feet.z - own.sitAt[1]) > 1e-3) {
    own.seated = false;
    own.sitAt = null;
  }
  own.down = clamp(own.down + (own.seated ? 1 : -1) * dt * 0.8, 0, 1);
  pose(own.arm, own.down);
  own.arm.lit.color.set(own.down > 0.95 ? '#FFF6E0' : '#BFD8E6');
  // The monitor.
  own.line.offset.x = (t * 0.45) % 1;
  own.pulse.color.copy(blink(t, drive.cloister, 0.2) ? ALARM : GREEN);
  const key = sessionKey(drive);
  if (key !== own.key) {
    own.key = key;
    const pen = own.screen.image?.getContext?.('2d');
    if (pen) {
      monitorFace(pen, own.screen.image.width, own.screen.image.height, drive.empty ? [] : ranked(drive.sessions), !!drive.empty);
      own.screen.needsUpdate = true;
    }
  }
}
