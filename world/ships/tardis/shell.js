// The console room's shell: sheets of beaten gold between round brown ribs, pressed amber lights,
// the band of globe lamps and the cream canopy above the rotor. The bay, door wall and special
// panels keep their own fittings. Lit by shell-light.js. The hidden leaf is cut out of the finished
// wall along its arch, so shut it is the wall itself.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { PIT, LANDING, WALL, EAVE, CROWN, CANOPY, BACK, BAY, BULKHEAD, THRESHOLD, LADDER, PERCH, MOUTH, domeAt, domeY } from './plan.js';
import { cast, pieces, M, box, inside } from './areas/halls/shapes.js';
import { dressed, tone, ATLAS, FOOT } from './shell-light.js';
import { plain } from './worn.js';
import { known, once, solid } from './once.js';

const TAU = Math.PI * 2;
export const PANELS = 24;                           // panels round, a rib between each two: panel k is centred on (k + 1) x 15 degrees
const STEP = TAU / PANELS;
const HALF = STEP / 2;
export const ribAt = (k) => (k + 0.5) * STEP;
const middleOf = (k) => (k + 1) * STEP;
const RIB = 0.15;                                   // half a rib's width at the wall
const WIDE = WALL * Math.sin(HALF) - RIB;           // half a panel's field between its ribs
const FOOTING = PIT - 0.05;
const LOW = { y0: -0.9, tall: 2.0718 };             // the panels under the band: as tall as a corridor's upper wall, so its pieces fit
const BAND = { y0: LOW.y0 + LOW.tall, y1: 1.46 };   // the lamp shelf, at the console's height
const BARS = [1, 4, 7, 9, 14, 17, 20];              // the panels with a pair of lamp bars on the band
// The panels that are not the plain one, by the piece that takes the place of their roundels (areas/halls/
// shapes.js): never the leaf's three (10 to 12) nor 6, the plain panel the leaf is held against.
const SPECIAL = { 1: 'lowerGrille', 2: 'upperPipes', 4: 'upperGreat', 5: 'lowerHatch', 8: 'upperLouvre', 14: 'upperGreat', 16: 'upperPipes', 17: 'lowerCables', 19: 'upperThree', 21: 'upperPipes' };
const HALFWAY = 1.19;                               // how tall the low pieces stand; a row of roundels goes over one
export const SIZE = 0.225;                          // a roundel, from its middle to a corner
const COLUMN = 0.36;                                // how far from a panel's middle its two columns stand
const ROWS = [0.355, 0.925, 1.495];                 // the three rows under the band, over LOW.y0
const doorEdge = Math.atan2(BULKHEAD.half, BULKHEAD.face);
const LINTEL = CANOPY.r + 0.05;

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const V3 = (p) => new THREE.Vector3(...p);
const plate = { ink: new THREE.Color('#AA8E5B').toArray(), metal: 0.53, gloss: 0.38, glass: -0.5 };
const ribSkin = { ...plate, ink: new THREE.Color('#797250').toArray(), metal: 0.08, gloss: 0.24 };
const black = { ...M.rubber, ink: new THREE.Color('#271C19').toArray(), gloss: 0.22 };
const socket = { ...M.iron, glass: -2 };
const enamel = { ink: new THREE.Color('#CDBE98').toArray(), metal: 0.05, gloss: 0.5, glass: 0 };
const hose = { ...M.rubber, ink: new THREE.Color('#3A3630').toArray(), gloss: 0.55, glass: -3 };
const lampGlass = { ink: [1, 1, 1], metal: 0, gloss: 0.9, glass: 2 };
// The shell's own glass finishes, beyond the shared lamps and strips.
const lens = { ...lampGlass, glass: 4 };
const collar = { ...lampGlass, glass: 5 };
const opal = { ...lampGlass, ink: new THREE.Color('#FFE2B8').toArray(), glass: 6 };
const globe = { ...lampGlass, glass: 7 };

///////////////
// The dome's line
///////////////

// Corners of the shell's line from the eave in: the dome's, and over the stair and the gallery the bay's, up
// the wall and in along its roof. Plates run from corner to corner, shorter as the roundels shrink.
const scaleAt = (r) => clamp((r / WALL) * 1.08, 0.42, 1);
export const CROWNED = 3.55;                        // where the plates end and the canopy begins
function cornersAlong(at, most) {
  const out = [at(0)];
  let from = 0;
  while (true) {
    const p = out.at(-1);
    const want = 0.76 * scaleAt(p[0]);
    let to = from;
    while (to < 1 && Math.hypot(at(to)[0] - p[0], at(to)[1] - p[1]) < want) to += 1e-3;
    if (at(Math.min(1, to))[0] <= most + 0.3 * want || to >= 1) break;
    out.push(at(to));
    from = to;
  }
  return out;
}
const DOME = [...cornersAlong((s) => { const { r, y } = domeAt(s); return [r, y]; }, CROWNED), [CROWNED, domeY(CROWNED)]];
const ROOFED = [WALL, BAY.top];
const roofY = (r) => BAY.top + ((BAY.crown - BAY.top) * (WALL - r)) / (WALL - LINTEL);
const UP = 4;                                       // plates up the bay's own wall, over the eave
const OPEN = [
  ...Array.from({ length: UP + 1 }, (_, i) => [WALL, EAVE + ((BAY.top - EAVE) * i) / UP]),
  ...cornersAlong((s) => { const r = WALL + (CROWNED - WALL) * s; return [r, roofY(r)]; }, CROWNED).slice(1),
  [CROWNED, roofY(CROWNED)],
];
// How far along each corner is, in metres from the wall's foot: up the painted light (washes).
const run = (line) => line.reduce((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : EAVE - FOOTING], []);
const ALONG = { dome: run(DOME), bay: run(OPEN) };
const inBay = (a) => wrap(a) >= BAY.a0 && wrap(a) <= BAY.a1;

///////////////
// The pieces
///////////////

// The shell is cast twice: in full for what stands by the feet, and spare for the rest (gathering, near). The
// two agree in every edge that catches the light; the spare one leaves out what is not seen from across a room.
let spare = false;
export const lean = () => plain || spare;
const piece = () => cast(99, spare);

// A rivet: a low round head; from afar a lozenge.
function stud(c, x, y, z, r = 0.012, m = M.edge) {
  if (spare) {
    const at = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => c.vertex([x + a * r, y + b * r, z + r * 0.4], [a * 0.5, b * 0.5, 0.7], [x, y], m, 0.8));
    c.tri(at[0], at[1], at[2]);
    c.tri(at[0], at[2], at[3]);
    return;
  }
  const n = plain ? 4 : 5;
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + x * 7;
    return c.vertex([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.5], [x, y], m, 0.5);
  });
  const top = c.vertex([x, y, z + r * 0.6], [0, 0, 1], [x, y], m, 1);
  for (let i = 0; i < n; i += 1) c.tri(ring[i], ring[(i + 1) % n], top);
}
const studs = (c, x0, x1, y, z, n, r) => { for (let i = 0; i < n; i += 1) stud(c, x0 + ((x1 - x0) * (i + 0.5)) / n, y, z, r); };
// A section [z out, y up, metal, open] drawn along x from x0 to x1.
function moulding(c, section, x0, x1) {
  for (let i = 0; i < section.length - 1; i += 1) {
    const [p, q] = [section[i], section[i + 1]];
    c.quad([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], q[2], [p[3], p[3], q[3], q[3]]);
  }
}
const SUNK = -0.055;
// Flat sheets with one narrow dark joint. The ribs shade the edges on either side.
function sheet(c, w0, w1, y0, y1, z, seam, metal = plate) {
  const e = seam ? 0.016 : 0;
  const face = (lo, hi, a, b, m, open) => c.quad([-a, lo, z], [a, lo, z], [b, hi, z], [-b, hi, z], m, open);
  const w = w0 + (w1 - w0) * e / (y1 - y0);
  if (seam) face(y0, y0 + e, w0, w, black, 0.3);
  for (const side of [-1, 1]) {
    const a = side < 0 ? -1 : 0.7;
    const b = side < 0 ? -0.7 : 1;
    c.quad([a * w, y0 + e, z], [b * w, y0 + e, z], [b * w1, y1, z], [a * w1, y1, z],
      metal, side < 0 ? [0.18, 1, 1, 0.18] : [1, 0.18, 0.18, 1]);
  }
  face(y0 + e, y1, w * 0.7, w1 * 0.7, metal, 1);
}
function plainPanel() {
  const c = piece();
  const edges = [-0.025, 0.64, 1.21, 1.78, LOW.tall];  // lap behind the kick plate
  for (let i = 1; i < edges.length; i += 1) sheet(c, WIDE, WIDE, edges[i - 1], edges[i], SUNK, i > 1);
  return c.done(false);
}
function oneRow(tall) {
  const c = piece();
  sheet(c, WIDE, WIDE, 0, tall, SUNK, true);
  return c.done(false);
}
// The plate feet kick, and its slots.
function kick() {
  const c = piece();
  const tall = LOW.y0 - FOOTING;
  c.plate(-WIDE, WIDE, 0, tall - 0.004, -0.04, 0.07, M.iron, 0.016, M.steel);
  studs(c, -WIDE + 0.03, WIDE - 0.03, tall - 0.06, 0.07, 7, 0.014);
  studs(c, -WIDE + 0.03, WIDE - 0.03, 0.07, 0.07, 7, 0.014);
  for (let k = -4; k <= 4; k += 1) if (spare) c.quad([k * 0.15 - 0.045, 0.145, 0.071], [k * 0.15 + 0.045, 0.145, 0.071], [k * 0.15 + 0.045, 0.195, 0.071], [k * 0.15 - 0.045, 0.195, 0.071], M.deep, 0.2);
  else c.steps(box(k * 0.15 - 0.05, k * 0.15 + 0.05, 0.14, 0.2), [[0, 0.0702, M.steel, 0.9], [0.012, 0.055, M.deep, 0.3], [0.0125, 0.055, M.deep, 0.15]]);
  return c.done(false);
}
// A black ledge under the globes, with a plain upright back.
function band() {
  const c = piece();
  const t = BAND.y1 - BAND.y0;
  moulding(c, [[SUNK, 0, black, 0.4], [0.116, 0, black, 0.5], [0.116, 0.028, black, 0.9],
    [0.018, 0.028, black, 0.5], [0.018, t, black, 0.6], [SUNK, t, black, 0.4]], -WIDE, WIDE);
  return c.done(false);
}
// Three touching globes on each tray, held behind a single rail.
function lampBar() {
  const c = cast(99, false);
  const r = 0.093;
  const depth = 0.123;
  const steps = lean() ? 6 : 10;
  const sides = lean() ? 16 : 32;
  for (const x of [-2 * r, 0, 2 * r]) {
    let last;
    for (let i = 0; i <= steps; i += 1) {
      const a = Math.PI * i / steps;
      const row = Array.from({ length: sides }, (_, j) => {
        const b = TAU * j / sides;
        const [u, v, w] = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), -Math.cos(a)];
        return c.vertex([x + r * u, r * v, depth + r * w], [u, v, w], [u, v], globe);
      });
      if (last) for (let j = 0; j < sides; j += 1) {
        const next = (j + 1) % sides;
        if (i > 1) c.tri(last[j], last[next], row[j]);
        if (i < steps) c.tri(row[j], last[next], row[next]);
      }
      last = row;
    }
  }
  c.plate(-0.31, 0.31, -0.118, -r, 0.018, 0.24, black, 0.004, black);
  for (const x of [-0.3, 0.3]) c.pipe([[x, -0.094, 0.222], [x, -0.042, 0.222]], 0.009, black, 6);
  c.pipe([[-0.309, -0.042, 0.222], [0.309, -0.042, 0.222]], 0.006, M.iron, 8);
  return c.done(false);
}
// A folded seam where the upright sheets meet the dome.
function cornice() {
  const c = piece();
  moulding(c, [[SUNK, -0.008, black, 0.4], [0, -0.008, black, 0.7], [0, 0.002, black, 0.5]], -WIDE, WIDE);
  return c.done(false);
}
// Dome sheets taper between ribs.
function domePlate(p, q, seam) {
  const c = piece();
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const half = (r) => r * Math.sin(HALF) - RIB * clamp(r / WALL, 0.35, 1) + 0.012;
  const [w0, w1] = [half(p[0]), half(q[0])];
  sheet(c, w0, w1, 0, long, 0, seam);
  // The backs overlap behind the fold, clear of the front face at shallow angles.
  c.quad([-w0, -0.025, -0.018], [w0, -0.025, -0.018], [w0, 0.025, -0.018], [-w0, 0.025, -0.018], black, 0.4);
  return c.done(false);
}
// A smooth half-round over each joint, tapering as it follows the dome.
function ribPiece(line) {
  const c = cast(99, false);
  const sides = lean() ? 10 : 16;
  let along = 0;
  const rows = line.map(([r, y], i) => {
    const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    if (i) along += Math.hypot(r - p[0], y - p[1]);
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const ny = (q[0] - p[0]) / length;
    const nz = (p[1] - q[1]) / length;
    const k = clamp(r / WALL, 0.35, 1);
    // The outer stair is 0.51 m from the wall. Leave 0.37 m clear under a broad
    // elliptical rib, shallower still behind the lamp on its shoe.
    const width = 0.218 * k;
    const depth = y < FOOTING + 0.5 ? 0.098 : 0.14 * k;
    return Array.from({ length: sides + 1 }, (_, j) => {
      const a = (j / sides - 0.5) * 3.8;
      const x = Math.sin(a), d = Math.cos(a);
      const out = depth * d;
      return c.vertex([x * width, y + ny * out, r + nz * out], [x * depth / width, ny * d, nz * d],
        [a * width, along], ribSkin, 0.23 + 0.77 * Math.max(0, d));
    });
  });
  for (let i = 1; i < rows.length; i += 1) for (let j = 0; j < sides; j += 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    c.tri(a[j], b[j + 1], a[j + 1]);
    c.tri(a[j], b[j], b[j + 1]);
  }
  return c.done(false);
}
// A rib's shoe, and the hooded lamp on it that lights the rib and the panels either side from below.
function shoe(lamp = true) {
  const c = piece();
  c.steps(inside([[-0.185, 0], [0.185, 0], [0.185, 0.36], [0.15, 0.46], [-0.15, 0.46], [-0.185, 0.36]]), [[0, -0.05, M.iron, 0.4], [0, 0.104, M.iron, 0.8], [0.012, 0.116, M.steel, 1], [0.0125, 0.116, M.iron, 1]]);
  for (const x of [-0.14, 0.14]) for (const y of [0.05, 0.33]) if (spare) stud(c, x, y, 0.116, 0.017); else c.bolt(x, y, 0.116, 0.017);
  if (!lamp) return c.done(false);
  const y = 0.2;
  c.turned(0, y, [[0.098, 0.116, M.brass, 0.6], [0.098, 0.13, M.brass, 1], [0.088, 0.137, M.brass, 1], [0.076, 0.128, M.brass, 0.8]], lean() ? 12 : 22);
  c.turned(0, y, [[0.076, 0.127, lampGlass, 1, 0, 0.076, 0.4], [0.058, 0.142, lampGlass, 1, 0, 0.076, 0.4], [0.03, 0.15, lampGlass, 1, 0, 0.076, 0.4], [0, 0.152, lampGlass, 1, 0, 0.076, 0.4]], lean() ? 12 : 22);
  for (const a of [0.52, 1.57, 2.62]) c.pipe([[Math.cos(a) * 0.092, y + Math.sin(a) * 0.092, 0.135], [Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, 0.158], [-Math.cos(a) * 0.05, y - Math.sin(a) * 0.05, 0.158], [-Math.cos(a) * 0.092, y - Math.sin(a) * 0.092, 0.135]], 0.006, M.steel, spare ? 3 : 5, spare ? 3 : 6);
  return c.done(false);
}
// A plain hexagonal mounting, a cracked smoke-glass shoulder and a pressed amber disc.
// The same six ridges are shaded at every distance. Close up they also stand above the face.
export function roundelPiece(kind) {
  const c = cast(99, false);
  const near = kind === 'near';
  const light = kind.startsWith('light');
  const sides = { near: 36, far: 20, high: 16, small: 12, light: 14, lightsmall: 12, lightest: 10 }[kind] ?? 20;
  const s = SIZE;
  const r = 0.45 * s;
  c.turned(0, 0, [[s, SUNK - 0.005, socket, 0.35, 1], [0.97 * s, 0.018, socket, 0.8, 1],
    [0, 0.018, socket, 0.55, 1]], 6, 0);
  const rim = [[1.4, 0.017], ...(light ? [] : [[1.39, 0.031], [1.32, 0.041]]), [1, 0.064]];
  c.turned(0, 0, rim.map(([size, z]) => [size * r, z, collar, 1, 0, r]), sides, 0);
  const face = [[1.01, 0.063], [0.98, 0.074]];
  if (near) for (let i = 0; i < 6; i += 1) {
    const radius = 0.88 - 0.13 * i;
    face.push([radius, 0.077], [radius - 0.065, 0.074]);
  }
  face.push([0, 0.074]);
  c.turned(0, 0, face.map(([size, z]) => [size * r, z, lens, 1, 0, r]), sides, 0);
  const g = c.done(false);
  const { position, uv, trait } = g.attributes;
  for (let i = 0; i < position.count; i += 1) {
    if (trait.getZ(i) === socket.glass) uv.setXY(i, position.getX(i) / s, position.getY(i) / s);
  }
  return g;
}

///////////////
// Laying them
///////////////

// The frame of something standing at 'at' with 'up' up it and 'out' its way into the room.
export function frame(at, up, out) {
  const [y, z] = [V3(up).normalize(), V3(out).normalize()];
  return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition(...at);
}
// The frame of panel k between corners p and q of a line, its foot's middle at p.
function facet(k, p, q) {
  const a = middleOf(k);
  const c = Math.cos(HALF);
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [r, y] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  return frame(polar(a, p[0] * c, p[1]), [r * Math.sin(a), y, r * Math.cos(a)], [-y * Math.sin(a), r, -y * Math.cos(a)]);
}

const SIZES = [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4], ['trait', 4], ['pan', 4]];
const SECTORS = 12;                                   // meshes round the room, so what is behind one is not drawn
const WHOLE = 20;                                     // numbers to a point
// The way into the corridors, as an outline [across, up] that bulges everywhere (plan.js MOUTH).
const AXIS = PIT + MOUTH.axis;
export const ARCH = (() => {
  const low = Math.asin((AXIS - FOOTING + 0.02) / MOUTH.r);
  return Array.from({ length: 41 }, (_, i) => { const a = -low + ((Math.PI + 2 * low) * i) / 40; return [Math.cos(a) * MOUTH.r, AXIS + Math.sin(a) * MOUTH.r]; });
})();
const across = (x, z) => x * Math.cos(BACK) - z * Math.sin(BACK);
// A flat piece of points parted by a line: [this side of it, the other]; 'side(p)' how far a point is over it.
function parted(points, side) {
  const far = points.map(side);
  if (far.every((s) => s >= 0)) return [points, null];
  if (far.every((s) => s < 0)) return [null, points];
  const [a, b] = [[], []];
  points.forEach((p, i) => {
    const j = (i + 1) % points.length;
    const [q, s, t] = [points[j], far[i], far[j]];
    (s >= 0 ? a : b).push(p);
    if ((s >= 0) !== (t >= 0)) {
      const f = s / (s - t);
      const m = p.map((v, k) => v + (q[k] - v) * f);
      a.push(m);
      b.push(m);
    }
  });
  return [a.length > 2 ? a : null, b.length > 2 ? b : null];
}
// Numbers, as many as come.
class Pile {
  constructor() {
    this.at = new Float32Array(WHOLE * 1024);
    this.count = 0;
    this.index = [];
  }
  room() {
    if ((this.count + 1) * WHOLE > this.at.length) {
      const more = new Float32Array(this.at.length * 2);
      more.set(this.at);
      this.at = more;
    }
    return this.count++ * WHOLE;
  }
}

// Everything built in place, gathered by finish, by who carries it (the wall or its leaf) and by sector.
// 'name' is what it is kept by: a second build lays nothing again and draws what the first one laid (once.js).
export function gathering(name) {
  const laid = known(name);
  const bins = new Map();
  let count = 0;
  let detail = 'always';
  const bin = (into, kind, sector, within) => {
    const key = `${into}:${kind}:${detail === 'always' ? 'always' : within}:${sector}`;
    if (!bins.has(key)) bins.set(key, { into, kind, within });
    return (bins.get(key)[detail] ??= new Pile());
  };
  const [p, n, o, uvs] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), [0, 0]];
  return {
    // Lay 'all()' twice, in full and spare: each part is drawn in full to one 'within' so many metres of it.
    twice(all) {
      if (laid) return;
      for (const each of ['full', 'spare']) {
        detail = each;
        spare = each === 'spare';
        count = 0;
        all(spare);
      }
      detail = 'always';
      spare = false;
    },
    // Set 'geometry' by 'matrix'. 'pan(world, uv, local)' gives [round, along] on the painted light in metres;
    // 'take' how much of it, 'lit' what falls on the piece from lamps of its own; 'mouth' parts it along the way
    // into the corridors; 'keep(p)' keeps one side of a line; 'toward' the bearing it is drawn with, if not where it stands; 'gild' gives its dull faces the plates' gold.
    put(geometry, matrix, { kind = 'metal', pan = null, take = 1, seed = null, mouth = false, keep = null, fit = 0, warm = 1, lit = 0, toward = null, gild = false, within = 3.6 } = {}) {
      if (laid) return;
      count += 1;
      const own = seed ?? (count * 0.6180339) % 1;
      const turn = new THREE.Matrix3().getNormalMatrix(matrix);
      const [position, normal, uv, ink, trait] = ['position', 'normal', 'uv', 'ink', 'trait'].map((name) => geometry.attributes[name].array);
      const pull = geometry.attributes.pull?.array;
      const write = (at, w, i) => {
        o.set(position[i * 3] + (pull ? pull[i] * fit : 0), position[i * 3 + 1], position[i * 3 + 2]);
        p.copy(o).applyMatrix4(matrix);
        n.set(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]).applyMatrix3(turn).normalize();
        const glass = trait[i * 4 + 2];
        const fixed = glass > 0.5 || glass < -1.5;
        uvs[0] = uv[i * 2];
        uvs[1] = uv[i * 2 + 1];
        at[w] = p.x; at[w + 1] = p.y; at[w + 2] = p.z;
        at[w + 3] = n.x; at[w + 4] = n.y; at[w + 5] = n.z;
        at[w + 6] = uvs[0] + (fixed ? 0 : own * 5.3); at[w + 7] = uvs[1] + (fixed ? 0 : own * 3.1);
        const gold = gild && normal[i * 3 + 2] > 0.9 && Math.abs(ink[i * 4] - M.dull.ink[0]) < 1e-4 && Math.abs(ink[i * 4 + 2] - M.dull.ink[2]) < 1e-4;
        for (let k = 0; k < 3; k += 1) at[w + 8 + k] = gold ? plate.ink[k] : ink[i * 4 + k];
        at[w + 11] = glass > 0.5 ? ink[i * 4 + 3] : ink[i * 4 + 3] * warm + lit * trait[i * 4 + 3];
        for (let k = 0; k < 4; k += 1) at[w + 12 + k] = trait[i * 4 + k];
        const on = pan?.(p, uvs, o);
        at[w + 16] = on ? on[0] / ATLAS.long : 0; at[w + 17] = on ? on[1] / ATLAS.tall : 0; at[w + 18] = on ? take : 0; at[w + 19] = own;
      };
      const dome = matrix.elements[13] > EAVE - 0.01 || toward !== null;
      const sector = Math.floor(((((toward ?? Math.atan2(matrix.elements[12], matrix.elements[14])) / TAU) % 1) + 1) * (dome ? SECTORS : PANELS)) % (dome ? SECTORS : PANELS) + (dome ? PANELS : 0);   // the wall by its panels, what is over it more broadly
      const index = geometry.index.array;
      const points = position.length / 3;
      const whole = bin('wall', kind, sector, within);
      if (!mouth && !keep) {
        const base = whole.count;
        for (let i = 0; i < points; i += 1) { const w = whole.room(); write(whole.at, w, i); }
        for (let i = 0; i < index.length; i += 1) whole.index.push(base + index[i]);
        return;
      }
      const fan = (into, poly) => {
        const base = into.count;
        for (const q of poly) { const w = into.room(); into.at.set(q, w); }
        for (let i = 1; i < poly.length - 1; i += 1) into.index.push(base, base + i, base + i + 1);
      };
      const leaf = mouth ? bin('leaf', kind, 0, within) : null;
      const all = Array.from({ length: points }, (_, i) => { const q = new Array(WHOLE); write(q, 0, i); return q; });
      for (let i = 0; i < index.length; i += 3) {
        let poly = [all[index[i]], all[index[i + 1]], all[index[i + 2]]];
        if (keep) {
          [poly] = parted(poly, keep);
          if (!poly) continue;
        }
        if (!mouth) { fan(whole, poly); continue; }
        for (let e = 0; e < ARCH.length && poly; e += 1) {
          const [a, b] = [ARCH[e], ARCH[(e + 1) % ARCH.length]];
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const [here, there] = parted(poly, (q) => dx * (q[1] - a[1]) - dy * (across(q[0], q[2]) - a[0]));
          if (there) fan(whole, there);
          poly = here;
        }
        if (poly) fan(leaf, poly);
      }
    },
    // Draw it all in 'groups'. Returns near(feet), called as one walks: which cast each part is drawn in. Only the
    // one drawn has any faces, so what is counted is what is drawn.
    done(groups, finish) {
      const swaps = [];
      const all = once(name, () => [...bins.values()].map(({ into, kind, within, ...casts }) => {
        const shapes = Object.entries(casts).map(([each, pile]) => {
          let from = 0;
          const attributes = SIZES.map(([key, size]) => {
            const array = new Float32Array(pile.count * size);
            for (let i = 0, w = from; i < array.length; w += WHOLE) for (let k = 0; k < size; k += 1) array[i++] = pile.at[w + k];
            from += size;
            return [key, array, size, false];
          });
          return [each, { attributes, index: new Uint32Array(pile.index), groups: [] }];
        });
        if (!casts.full || !casts.spare) return { into, kind, within, shapes, spots: null };
        // Where it stands: some of its points, near enough together to measure by.
        const { at, count: many } = casts.full;
        const spots = Array.from({ length: 64 }, (_, i) => Math.floor((i / 64) * many) * WHOLE).map((w) => [at[w], at[w + 1], at[w + 2]]);
        return { into, kind, within, shapes, spots };
      }));
      for (const { into, kind, within, shapes, spots } of all) {
        const made = shapes.map(([each, shape]) => {
          const geometry = solid(shape);
          const mesh = new THREE.Mesh(geometry, finish[kind]);
          mesh.name = `tardis-shell-${into}-${kind}-${each}`;
          groups[into].add(mesh);
          return { name: each, mesh, index: geometry.index };
        });
        if (spots) swaps.push({ made, within, spots, close: null });
      }
      return (feet, everything = false) => {
        for (const each of swaps) {
          const { made, within, spots } = each;
          const most = (within + (each.close ? 0.4 : 0)) ** 2;
          const close = everything || !plain && !!feet && spots.some(([x, y, z]) => (x - feet.x) ** 2 + (y - feet.y - 1.6) ** 2 + (z - feet.z) ** 2 < most);
          if (close === each.close) continue;
          each.close = close;
          for (const { name, mesh, index } of made) {
            const drawn = (name === 'full') === close;
            mesh.geometry.setIndex(drawn ? index : NOTHING);
            mesh.visible = drawn;
          }
        }
      };
    },
  };
}
const NOTHING = new THREE.BufferAttribute(new Uint32Array(3), 1);

///////////////
// The painted light
///////////////

// The light that falls on the wall, painted once round the whole of it: red the roundels', green the bulbs',
// blue the grime that has run down from every joint. 'lights' each [round, along, how it is drawn in across
// (the dome narrows), reach, strength, channel, optional roundel scale], 'runs' each [round, along, wide, long, strength].
function washes(lights, runs) {
  const texture = canvasTex(2048, 804, (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    const sx = w / ATLAS.long;
    const sy = h / ATLAS.tall;
    const inks = ['255,0,0', '0,255,0', '0,0,255'];
    const round = (x, y, squeeze, reach, strength, channel, stops) => {
      for (const turn of [0, -ATLAS.long, ATLAS.long]) {
        const at = (x + turn) * sx;
        if (at < -reach * sx * squeeze || at > w + reach * sx * squeeze) continue;
        pen.save();
        pen.translate(at, h - y * sy);
        pen.scale(squeeze, 1);
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, reach * sy);
        for (const [k, a] of stops) g.addColorStop(k, `rgba(${inks[channel]},${(a * strength).toFixed(3)})`);
        pen.fillStyle = g;
        pen.fillRect(-reach * sy, -reach * sy, 2 * reach * sy, 2 * reach * sy);
        pen.restore();
      }
    };
    for (const [x, y, squeeze, reach, strength, channel] of lights) round(x, y, squeeze, reach, strength, channel, [[0, 0.9], [0.26, 0.85], [0.4, 0.46], [0.56, 0.2], [0.76, 0.06], [1, 0]]);
    // Long pools of reflected lamplight run up the sheets between ribs. Stagger
    // their heights so the brightest patch doesn't form a ring around the room.
    const stops = [[0, 1], [0.38, 0.54], [0.72, 0.12], [1, 0]];
    for (let k = 0; k < PANELS; k += 1) {
      const x = ATLAS.long * k / PANELS;
      round(x - 0.14, 1.6 + 2.8 * hash(k), 0.22, 3.9, 0.13 + 0.87 * hash(k + 9) ** 2, 1, stops);
      round(x + 0.18, 5.6 + 2.1 * hash(k + 3), 0.25, 3.3, 0.09 + 0.87 * hash(k + 5) ** 2, 1, stops);
    }
    // Contact shadows at the bases of the hexagons, in the grime channel.
    for (const [x, y, squeeze, , , , size] of lights) {
      if (size) round(x, y + 0.012, squeeze, size * 0.34, 0.64, 2, [[0, 1], [0.56, 1], [0.76, 0.38], [1, 0]]);
    }
    for (const [x, y, wide, long, strength] of runs) {
      const g = pen.createLinearGradient(0, h - y * sy, 0, h - (y - long) * sy);
      g.addColorStop(0, `rgba(0,0,255,${strength.toFixed(3)})`);
      g.addColorStop(0.3, `rgba(0,0,255,${(strength * 0.7).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,255,0)');
      pen.fillStyle = g;
      pen.fillRect(x * sx - (wide * sx) / 2, h - y * sy, wide * sx, long * sy);
    }
    // Stains where damp has stood.
    for (let k = 0; k < 260; k += 1) round(hash(k * 3.7 + 1) * ATLAS.long, hash(k * 5.3 + 2) * 13, 1, 0.2 + 0.7 * hash(k * 7.1 + 3) ** 2, 0.1 + 0.3 * hash(k * 2.9 + 4), 2, [[0, 0.8], [0.6, 0.5], [1, 0]]);
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.anisotropy = 1;
  return texture;
}

///////////////
// The shell
///////////////

// Ask 'each(feet, all)' again only once the feet have gone half a pace. With 'reach' Infinity all of it is in
// full, wherever the feet are.
export function walked(each) {
  let stood = null;
  return (feet, reach = 0) => {
    if (reach === Infinity) { stood = null; each(feet, true); return; }
    if (stood !== null && (feet ? stood && Math.hypot(feet.x - stood.x, feet.y - stood.y, feet.z - stood.z) < 0.4 : !stood)) return;
    stood = feet ? { x: feet.x, y: feet.y, z: feet.z } : false;
    each(feet, false);
  };
}

// Build it into the console room's zone, with what 'fittings(all)' hangs in it. Returns the leaf's group, the engraved plates' brass, and what near() swaps as one walks up.
export function shell(room, fittings) {
  const finish = dressed();
  const leaf = new THREE.Group();
  leaf.name = 'tardis-mouth-leaf';
  room.add(leaf);
  const all = gathering('shell');
  let marks = [];                                     // the roundels: { matrix, level, own, pan, into, high }
  let lights = [];
  let runs = [];
  const round = (b, mid) => ((mid + wrap(b - mid)) / TAU) * ATLAS.long;
  const onWall = (k, base) => (p, uv, o) => [round(Math.atan2(p.x, p.z), middleOf(k)), base + o.y];
  const light = (x, s, r, reach, strength, channel) => lights.push([x, s, WALL / r, reach, strength, channel]);

  // One roundel at (x, y) on the face 'm', 'g' its size, 'at' where that is on the painted light.
  const roundel = (m, x, y, g, [px, py], r, { into = 'wall', high = false, squeeze = null, burn = null } = {}) => {
    const n = marks.length;
    const h = hash(n * 3.17 + 0.7);
    const level = burn ?? (h < 0.035 ? 0.0 : h < 0.2 ? 0.4 + 1.6 * h : 0.8 + 0.28 * hash(n * 7.7));
    marks.push({ matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0)).multiply(new THREE.Matrix4().makeRotationZ((Math.PI / 3) * Math.floor(hash(n) * 6))).multiply(new THREE.Matrix4().makeScale(g, g, g)), level, own: (n * 0.6180339) % 1, pan: [px / ATLAS.long, py / ATLAS.tall], into, high: high && (g < 0.72 ? 'small' : 'high') });
    lights.push([px, py, squeeze ?? WALL / r, 0.67 * g + 0.06, 0.6 * level * level, 0, g]);
    if (hash(n * 5.9) > 0.35) runs.push([px + 0.24 * (hash(n * 2.3) - 0.5) * g, py - 0.17 * g, (0.03 + 0.07 * hash(n * 9.1)) * (WALL / r), (0.14 + 0.5 * hash(n * 4.7)) * g, 0.11 + 0.2 * hash(n * 6.1)]);
  };

  const wallAt = (k, y) => facet(k, [WALL, y], [WALL, y + 1]);
  // The panels, the dome, the ribs and all that stands on them; what is painted, and the roundels, the first time only.
  let whole = null;
  const lay = () => {
    const [low, over, kicked, banded, topped, bars] = [plainPanel(), oneRow(EAVE - BAND.y1), kick(), band(), cornice(), lampBar()];
    const theirs = pieces({ foot: 1.6, waist: [2.05, 1.1], roof: [1.35, 3.05], low: plain, far: spare });
    if (spare) for (const each of ['upperGreat', 'upperThree', 'lowerHatch']) theirs[each] = whole[each];    // read from across the room, rims and all
    else whole = theirs;
    const topRow = oneRow(LOW.tall - HALFWAY);
    const isMouth = (k) => k >= 10 && k <= 12;
    const nearArch = (x, y) => ARCH.some(([ax, ay]) => Math.hypot(ax - x, ay - y) < SIZE + 0.1) || (Math.abs(x) < MOUTH.r && y < AXIS + Math.sqrt(MOUTH.r ** 2 - x * x));
    for (let k = 0; k < PANELS; k += 1) {
      const mid = middleOf(k);
      if (Math.abs(wrap(mid)) < doorEdge) continue;
      const mouth = isMouth(k);
      const seed = hash(k * 1.93 + 0.4);
      // Beside the doors a panel stops at the flat wall.
      const by = Math.abs(wrap(mid)) < 1.2 * STEP ? Math.sign(wrap(mid)) : 0;
      const keep = by ? (p) => p[0] * by - BULKHEAD.half + 0.03 : null;
      const set = (piece, y, more = {}) => all.put(piece, wallAt(k, y), { pan: onWall(k, y - FOOTING), mouth, seed, keep, ...more });
      const special = theirs[SPECIAL[k]];
      set(kicked, FOOTING);
      const half = SPECIAL[k]?.startsWith('lower');
      set(special ?? low, LOW.y0, special ? { fit: WIDE - 1.02, warm: 0.7, gild: true } : {});
      if (half) set(topRow, LOW.y0 + HALFWAY);
      for (const [x, y, reach, strength, channel] of LIT[SPECIAL[k]] ?? []) light(round(mid - Math.atan2(x, WALL), mid), LOW.y0 + y - FOOTING, WALL, reach, strength, channel);
      set(banded, BAND.y0, { lit: 0.16 });
      set(over, BAND.y1);
      set(topped, EAVE, { mouth: false });
      const put = (x, y) => {
        const b = mid - Math.atan2(x, WALL * Math.cos(HALF));
        if (Math.abs(wrap(b)) < doorEdge + 0.045) return;       // behind the flat wall's end: never half a roundel (13, 14)
        if (Math.abs(wrap(b - LADDER.a)) < 0.05 && y < PERCH.y - 0.4) return;
        const at = polar(b, WALL, y);
        roundel(wallAt(k, y), x, 0, 1, [round(b, mid), y - FOOTING], WALL, { into: mouth && nearArch(across(at[0], at[2]), y) ? 'leaf' : 'wall' });
      };
      for (const s of [-1, 1]) {
        if (!special) for (const row of ROWS) put(s * COLUMN, LOW.y0 + row);
        if (half) put(s * COLUMN, LOW.y0 + (HALFWAY + LOW.tall) / 2);
        put(s * COLUMN, BAND.y1 + (EAVE - BAND.y1) / 2);
      }
      if (BARS.includes(k)) for (const s of [-1, 1]) {
        const [x, y] = [s * 0.36, (BAND.y0 + BAND.y1) / 2];
        all.put(bars, wallAt(k, y).multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)), { seed });
        const at = round(mid - Math.atan2(x, WALL), mid);
        for (const [dx, dy, reach] of [[0, 0.26, 0.62], [-0.16, 0.1, 0.5], [0.16, 0.1, 0.5], [0, -0.24, 0.55]]) light(at + dx, y - FOOTING + dy, WALL, reach, 0.31, 1);
      }
      // Grime under the band and the cornice, and up from the floor.
      for (let i = 0; i < 9; i += 1) {
        const x = round(mid + (hash(k * 11 + i * 3.1) - 0.5) * STEP * 0.8, mid);
        runs.push([x, (i % 2 ? BAND.y0 : EAVE) - FOOTING, 0.03 + 0.1 * hash(i * 7 + k), 0.15 + 0.5 * hash(i * 5 + k * 2), 0.12 + 0.19 * hash(i + k * 3)]);
      }
    }

    // The dome's plates, and over the stair and the gallery the bay's.
    for (const [line, along, open] of [[DOME, ALONG.dome, false], [OPEN, ALONG.bay, true]]) {
      for (let j = 0; j < line.length - 1; j += 1) {
        const [p, q] = [line[j], line[j + 1]];
        const plate = domePlate(p, q, j % 2 === 0);
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const upright = open && j < UP;
        const r = (p[0] + q[0]) / 2;
        const g = clamp((r / WALL) * 1.06, 0.34, 1);
        for (let k = 0; k < PANELS; k += 1) {
          const mid = middleOf(k);
          const [from, to] = [wrap(mid - HALF), wrap(mid - HALF) + STEP];
          const cut = [BAY.a0, BAY.a1].find((b) => b > from && b < to);
          const here = inBay(cut === undefined ? mid : open ? BAY.a0 + 0.1 : 0);
          if (cut === undefined && here !== open) continue;
          // Where the bay's side falls in a panel, each line's plate stops at it.
          const toward = cut === undefined ? 0 : (cut === BAY.a0) === open ? 1 : -1;
          const keep = toward ? (at) => toward * (at[0] * Math.cos(cut) - at[2] * Math.sin(cut)) : null;
          const m = facet(k, p, q);
          all.put(plate, m, { pan: onWall(k, along[j]), seed: hash(k * 3.3 + j * 7.1), keep, lit: toward ? 0.16 : 0, within: 2.4 });
          // Where only a strip is left beside the bay, one small roundel up its middle.
          const strip = toward ? Math.abs(cut - (toward > 0 ? to : from)) : STEP;
          if (toward && strip < HALF * 0.8 && r * strip > 0.42) {
            const b = cut + (toward * strip) / 2 - toward * 0.012;
            roundel(m, -r * Math.sin(wrap(b - mid)), long / 2, Math.min(g, 0.62), [round(b, mid), along[j] + long / 2], r, { high: !upright });
            continue;
          }
          for (const s of [-1, 1]) {
            const x = s * COLUMN * (r / WALL) * (r > 4 ? 1 : 0.95);
            const y = long * 0.5;
            const b = mid - Math.atan2(x, r * Math.cos(HALF));
            if (toward && toward * Math.sin(b - cut) * r < SIZE * g + 0.06) continue;
            if (!open && j === 0 && Math.abs(wrap(b)) < doorEdge + 0.05) continue;
            roundel(m, x, y, g, [round(b, mid), along[j] + y], r, { high: !upright });
          }
        }
      }
    }

    // The ribs: up the wall and over the dome, or up the bay and in along its roof.
    const wall = [FOOTING, FOOTING + 0.46, 0.4, EAVE].map((y) => [WALL, y]);
    const ribs = { dome: ribPiece([...wall, ...DOME.slice(1)]), bay: ribPiece([...wall, ...OPEN.slice(1)]) };
    const [shod, lit] = [shoe(false), shoe(true)];
    const overDoors = ribPiece(DOME.slice(1));
    for (let k = 0; k < PANELS; k += 1) {
      const a = ribAt(k);
      const doors = Math.abs(wrap(a)) < doorEdge - 0.03;
      const mouth = k >= 10 && k <= 13;
      const pan = (base) => (p, uv) => [round(Math.atan2(p.x, p.z), a), base + uv[1]];
      all.put(doors ? overDoors : ribs[inBay(a) ? 'bay' : 'dome'], new THREE.Matrix4().makeRotationY(a), { pan: pan(doors ? ALONG.dome[1] : 0), mouth, seed: hash(k * 2.7), take: 0.9, toward: a, within: 2.8 });
      if (doors) continue;
      all.put(Math.abs(wrap(a)) < FOOT.clear ? shod : lit, frame(polar(a, WALL, FOOTING), [0, 1, 0], [-Math.sin(a), 0, -Math.cos(a)]), { pan: pan(0), take: 0, mouth, seed: hash(k * 5.7) });
    }

    cheeks(all, roundel);
    doorWall(all, lights, roundel, runs);
    canopy(all);
    growths(all);
    fittings(all);
  };
  all.twice((again) => {
    const [a, b, c] = [marks.length, lights.length, runs.length];
    lay();
    if (again) [marks.length, lights.length, runs.length] = [a, b, c];
  });
  ({ marks, lights, runs } = once('shell-marks', () => ({ marks, lights, runs })));
  reveal(all);
  const engraved = brass(room, all, wallAt);

  const swap = all.done({ wall: room, leaf }, finish);
  const copies = hung({ wall: room, leaf }, marks, finish.metal);
  tone.washes.value = washes(lights, runs);
  const near = walked((feet, everything) => { swap(feet, everything); copies(feet, everything); });
  near(null);
  return { leaf, engraved, near };
}

// The bay's two sides, from the dome up to its roof: plates between the dome's corners, a roundel on each
// tall enough, a copper pipe along the dome's edge and an iron one along the roof's.
function cheeks(all, roundel) {
  for (const [b, into, off] of [[BAY.a0, 1, 0], [BAY.a1, -1, 8]]) {
    const n = [into * Math.cos(b), 0, -into * Math.sin(b)];
    // On the face, x runs out from the room's middle on one side and in toward it on the other.
    const m = frame(polar(b, 0, 0), [0, 1, 0], n);
    const s = -into;                                  // x = s * r
    const pan = (p, uv, o) => [off + (s > 0 ? WALL - o.x : -o.x), 13.4 + o.y - EAVE];
    for (let j = 0; j < DOME.length - 1; j += 1) {
      const [p, q] = [DOME[j], DOME[j + 1]];
      const corners = [[s * q[0], q[1]], [s * p[0], p[1]], [s * p[0], roofY(p[0])], [s * q[0], roofY(q[0])]];
      const c = cast(99, false);
      const outline = s > 0 ? corners : corners.reverse();
      const thin = p[0] - q[0] < 0.2 || roofY(q[0]) - q[1] < 0.24;
      c.steps(inside(outline), thin ? [[0.004, -0.04, M.deep, 0.2], [0.004, 0, M.dull, 0.6], [0.012, 0.008, M.edge, 1], [0.013, 0.008, M.bronze, 0.9]] : [[0.004, -0.04, M.deep, 0.2], [0.004, 0, M.dull, 0.6], [0.014, 0.01, M.edge, 1], [0.04, 0.01, M.bronze, 1], [0.048, 0.002, M.edge, 0.9], [0.052, -0.018, M.dull, 0.5], [0.08, -0.02, plate, 0.9]]);
      c.quad([...outline[0], -0.03], [...outline[1], -0.03], [...outline[2], -0.03], [...outline[3], -0.03], M.deep, 0.1);
      const mid = (p[0] + q[0]) / 2;
      const [low, high] = [Math.max(p[1], q[1]), roofY(mid)];
      if (!thin) for (const y of [low + 0.03, high - 0.05]) stud(c, s * mid, y, 0.01);
      all.put(c.done(false), m, { pan, seed: hash(j * 3.3 + off) });
      const wide = p[0] - q[0];
      const g = clamp((wide - 0.12) / 0.45, 0, 1);
      const room = high - low;
      if (g < 0.5) continue;
      const count = Math.floor((room - 0.1) / (0.5 * g + 0.06));
      for (let i = 0; i < count; i += 1) {
        const y = low + (room * (i + 0.5)) / count;
        roundel(m, s * mid, y, g, [off + (s > 0 ? WALL - mid : mid), 13.4 + y - EAVE], WALL, { squeeze: 1 });
      }
    }
    const c = cast(99, false);
    const edge = (line, z) => line.map(([r, y]) => [s * r, y, z]);
    c.pipe(edge(DOME, 0.012), 0.04, M.bronze, lean() ? 6 : 10, DOME.length * 2);
    for (let j = 1; j < DOME.length - 1; j += 2) { const [p, q] = [DOME[j], DOME[j + 1]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const at = (d) => [s * (p[0] + ((q[0] - p[0]) * d) / l), p[1] + ((q[1] - p[1]) * d) / l, 0.012]; c.pipe([at(-0.045), at(0.045)], 0.052, M.brass, lean() ? 6 : 10); }
    c.pipe(edge(DOME.map(([r]) => [r, roofY(r) - 0.03]), 0.03), 0.03, M.iron, lean() ? 6 : 10, 2);
    all.put(c.done(false), m, { pan, lit: 0.3 });
  }
}

// The flat wall round the doors: sheets of beaten grey-gold metal with a column of dim roundels either side of
// their frame, a lintel over them, a riveted strip where it meets the round wall, and a moulding where the
// dome comes down on it.
const weathered = { ...plate, ink: new THREE.Color('#968F82').toArray(), metal: 0.4 };
const painted = { ...M.iron, ink: new THREE.Color('#2A2F3A').toArray(), metal: 0.2, gloss: 0.4 };
const flex = { ...M.cloth, ink: new THREE.Color('#8A6638').toArray(), gloss: 0.3 };
function doorWall(all, lights, roundel, runs) {
  const face = BULKHEAD.face - 0.01;
  const m = (x, y) => frame([x, y, face], [0, 1, 0], [0, 0, -1]);     // seen from the room, x runs to the left
  const pan = (p) => [20 + p.x, 13.4 + p.y - LANDING];
  const [x0, x1] = [0.8, BULKHEAD.half];
  const mid = (x0 + x1) / 2;
  const top = (x) => domeY(Math.hypot(x, BULKHEAD.face));
  const h = (x1 - x0) / 2;
  const [w0, w1] = [1.0, x1];                         // the sheets, from behind the doors' post to the corner
  const wm = (w0 + w1) / 2;
  const [foot, high] = [LANDING - 0.1, top(wm)];
  const seams = [foot, 0.85, 1.95, high];
  for (const s of [-1, 1]) {
    const c0 = cast(99, false);
    for (let i = 0; i < 3; i += 1) sheet(c0, (w1 - w0) / 2, (w1 - w0) / 2, seams[i] - foot, seams[i + 1] - foot, 0.002 * i, i > 0, weathered);
    all.put(c0.done(false), m(s * wm, foot), { pan, seed: 0.3 + s * 0.2 });
    const up = (y) => 13.4 + y - LANDING;
    // Roundels low in their glass, each in the shade of its casting, and between them what light the room sends back.
    for (const [y, g] of [[0.57, 0.84], [1.13, 0.84], [1.69, 0.84], [2.17, 0.7]]) {
      roundel(m(s * 1.33, y), 0, 0, g, [20 + s * 1.33, up(y)], WALL, { burn: 0.5 });
      lights.push([20 + s * 1.33, up(y), 1, 0, 0, 0, 1.5 * g]);
    }
    for (const [x, y, reach, strength] of [[1.12, 1.9, 0.9, 0.5], [1.15, 1.35, 0.8, 0.42], [1.5, 0.95, 0.7, 0.36], [1.2, 0.5, 0.8, 0.34]]) lights.push([20 + s * x, up(y), 1, reach, strength, 1]);
    for (let i = 0; i < 9; i += 1) runs.push([20 + s * (1.05 + 0.13 * hash(i * 3.3 + s)), up(i % 2 ? 1.95 : 2.4) - 0.3 * hash(i + 2.2), 0.012 + 0.03 * hash(i * 1.7), 0.3 + 0.7 * hash(i * 4.1), 0.2 + 0.3 * hash(i * 2.9)]);
    // A loop of flex let out beside one of them.
    const loop = cast(99, false);
    loop.pipe([[0.165, 0.235, 0], [0.13, 0.22, 0.05], [0.07, 0.175, 0.08], [0.065, 0.12, 0.09], [0.11, 0.08, 0.075], [0.165, 0.095, 0]].map(([x, y, z]) => [-s * x, y, z]), 0.0075, flex, lean() ? 5 : 8, 24);
    all.put(loop.done(false), m(s * 1.33, 1.69), { seed: 0.1, lit: 0.5 });
    const c = cast(99, false);
    c.plate(-h, h, 0, LANDING - 0.1 - FOOTING - 0.004, -0.04, 0.03, M.iron, 0.014, M.steel);
    all.put(c.done(false), m(s * mid, FOOTING), { seed: 0.7 });
    // The strip in the corner, riveted.
    const p = cast(99, false);
    const tall = EAVE + 0.02 - FOOTING;
    p.plate(-0.03, 0.03, 0, tall, -0.02, 0.05, painted, 0.01, M.iron);
    for (let y = 1.6; y < tall; y += 0.39) stud(p, 0, y, 0.05, 0.012, M.iron);
    const a = s * doorEdge;
    all.put(p.done(false), frame([s * (x1 - 0.02), FOOTING, face - 0.01], [0, 1, 0], [-Math.sin(a * 2.2), 0, -Math.cos(a * 2.2)]), { seed: 0.5, lit: 0.08 });
  }
  // Over the doors.
  const c = cast(99, false);
  const y0 = THRESHOLD.room[1] + THRESHOLD.high * THRESHOLD.scale + 0.03;
  const tall = top(0) - y0 + 0.02;
  c.steps(box(-x0, x0, 0, tall), [[0, -0.04, M.dull, 0.3], [0, 0.03, M.dull, 0.7], [0.01, 0.04, M.edge, 1], [0.03, 0.04, M.bronze, 1], [0.036, 0.028, M.edge, 0.9], [0.04, 0.0, M.dull, 0.5], [0.05, 0.0, M.bronze, 0.8]]);
  for (let k = -3; k <= 3; k += 1) if (k) stud(c, k * 0.22, tall / 2, 0, 0.014);
  c.turned(0, tall / 2, [[0.075, 0, M.dull, 0.4], [0.072, 0.03, M.brass, 0.9], [0.06, 0.036, M.brass, 1], [0.05, 0.028, M.deep, 0.6], [0.03, 0.028, M.deep, 0.7], [0.026, 0.04, M.brass, 1], [0, 0.044, M.brass, 1]], 18);
  all.put(c.done(false), m(0, y0), { seed: 0.9, lit: 0.4 });
  // The moulding along the dome's foot, from corner to corner.
  const e = cast(99, false);
  const line = Array.from({ length: 13 }, (_, i) => { const x = -x1 + (2 * x1 * i) / 12; return [x, top(x) - 0.012, 0.03]; });
  e.pipe(line, 0.045, M.bronze, lean() ? 6 : 12, 24);
  e.pipe(line.map(([x, y, z]) => [x, y - 0.07, z - 0.012]), 0.018, M.brass, lean() ? 5 : 9, 24);
  all.put(e.done(false), m(0, 0), { lit: 0.35 });
  for (let i = 0; i < 6; i += 1) runs.push([20 + (hash(i) - 0.5) * 3, 15.4, 0.1, 1.2, 0.4]);
}

// The opal canopy: backlit leaves stretched over slender dark ribs, meeting the rotor collar.
function canopy(gathered) {
  const all = { put: (piece, matrix, how = {}) => gathered.put(piece, matrix, { within: 3, toward: 0, ...how }) };
  const y0 = domeY(CROWNED);
  const line = (r) => domeY(r) - 0.06;
  const inner = CANOPY.r + 0.12;
  // Turned rings are drawn about their own axis, z, and hung with it down.
  const down = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const ring = (profile, sides, lit = 0.42) => {
    const c = cast(99, false);
    c.turned(0, 0, profile.map(([r, y, m, o]) => [r, -y, m, o]), sides, 0);
    all.put(c.done(false), down, { seed: 0.2, lit });
  };
  const sides = lean() ? 48 : 96;
  ring([[CROWNED + 0.03, y0, black, 0.5], [CROWNED + 0.01, y0 - 0.08, black, 0.9],
    [CROWNED - 0.018, y0 - 0.08, black, 1], [CROWNED - 0.024, y0, black, 0.5]], sides);
  const steps = lean() ? 6 : 10;
  for (let k = 0; k < PANELS; k += 1) {
    const a = middleOf(k);
    const c = cast(99, false);
    // The membrane lifts slightly between stays. Its UVs measure across and up the leaf.
    const at = (u, f) => {
      const r = CROWNED + (inner - CROWNED) * f;
      const bow = 0.032 * (1 - u * u) * Math.sin(f * Math.PI);
      return polar(u * HALF, r, line(r) + bow);
    };
    const ids = [];
    const wide = lean() ? 4 : 6;
    for (let i = 0; i <= steps; i += 1) for (let j = 0; j <= wide; j += 1) {
      const [u, f] = [(j / wide) * 2 - 1, i / steps];
      const [p, du, df] = [V3(at(u, f)), V3(at(u + 0.01, f)), V3(at(u, f + 0.01))];
      const n = df.sub(p).cross(du.sub(p)).normalize();
      if (n.y > 0) n.negate();
      ids.push(c.vertex(p.toArray(), n.toArray(), [u, f], opal));
    }
    for (let i = 0; i < steps; i += 1) for (let j = 0; j < wide; j += 1) {
      const [p, q, s, t] = [ids[i * (wide + 1) + j], ids[i * (wide + 1) + j + 1], ids[(i + 1) * (wide + 1) + j + 1], ids[(i + 1) * (wide + 1) + j]];
      c.tri(p, s, q);
      c.tri(p, t, s);
    }
    all.put(c.done(false), new THREE.Matrix4().makeRotationY(a), { seed: hash(k * 9.7) });
    const rib = cast(99, false);
    const stay = Array.from({ length: steps + 1 }, (_, i) => {
      const r = CROWNED + (inner - CROWNED) * (i / steps);
      return [0, line(r) - 0.006, r];
    });
    rib.pipe(stay, (u) => 0.013 - 0.005 * u, M.iron, lean() ? 5 : 8, steps * 2);
    all.put(rib.done(false), new THREE.Matrix4().makeRotationY(ribAt(k)), { seed: hash(k * 4.1), lit: 1.6 });
  }
  const y = CANOPY.y;
  ring([[inner + 0.015, y, black, 0.5], [inner + 0.012, y - 0.09, black, 0.9],
    [inner - 0.008, y - 0.092, black, 0.9], [CANOPY.r, y - 0.1, enamel, 1],
    [CANOPY.r - 0.045, y - 0.16, enamel, 1], [0.94, CROWN, enamel, 1]], sides);
  // Over it all, so nothing is seen through between the leaves.
  const c = cast(99, false);
  c.turned(0, 0, [[CROWNED + 0.12, -(y0 + 0.02), M.deep, 0.2], [1.6, -(domeY(1.6) + 0.03), M.deep, 0.2], [CANOPY.r, -(y + 0.02), M.deep, 0.2], [0, -(y + 0.02), M.deep, 0.2]], 48, 0);
  all.put(c.done(false), down, {});
  // The bay's roof stands higher than the dome where the leaves begin: its edge is closed down to them.
  const lip = cast(99, false);
  const n = 24;
  for (let i = 0; i < n; i += 1) {
    const [p, q] = [i, i + 1].map((e) => BAY.a0 + ((BAY.a1 - BAY.a0) * e) / n);
    lip.quad(polar(p, CROWNED + 0.02, y0 - 0.06), polar(q, CROWNED + 0.02, y0 - 0.06), polar(q, CROWNED + 0.02, roofY(CROWNED) + 0.02), polar(p, CROWNED + 0.02, roofY(CROWNED) + 0.02), plate, [0.9, 0.9, 0.4, 0.4]);
  }
  all.put(lip.done(false), new THREE.Matrix4(), { lit: 0.45 });
}

// What lights the panels that are not the plain one, each [across, up from LOW.y0, reach, strength, channel]
// on the painted light: their own roundels, and the reading lamps over their plates and gauges.
const LIT = {
  upperPipes: [[0.27, 0.56, 0.85, 0.39, 0], [-0.38, 0.9, 0.95, 0.28, 0], [-0.38, 1.6, 0.9, 0.28, 0], [0.29, 1.8, 0.42, 0.51, 1], [0.29, 1.47, 0.5, 0.42, 1]],
  upperGreat: [[0, 1.036, 1.2, 0.40, 0], ...[[-0.5, 0.25], [0.5, 0.25], [-0.5, 1.82], [0.5, 1.82]].map(([x, y]) => [x, y, 0.6, 0.24, 0])],
  upperLouvre: [[-0.3, 0.29, 0.75, 0.36, 0], [0.3, 0.29, 0.75, 0.36, 0], [0, 1.05, 1.05, 0.34, 0], [0, 1.8, 0.62, 0.36, 1]],
  upperThree: [[-0.315, 0.62, 0.78, 0.34, 0], [0.315, 0.62, 0.78, 0.34, 0], [0, 1.166, 0.78, 0.34, 0], [0, 1.74, 0.62, 0.36, 1]],
  lowerGrille: [[0, 0.6, 1.0, 0.34, 0], [-0.55, 0.95, 0.6, 0.22, 0], [0.55, 0.95, 0.6, 0.22, 0]],
  lowerHatch: [[0, 0.68, 1.05, 0.40, 0], [0.1, 0.95, 0.5, 0.27, 1]],
  lowerCables: [[-0.3, 0.36, 0.7, 0.36, 0], [0.3, 0.36, 0.7, 0.36, 0], [0, 0.88, 0.95, 0.33, 0]],
};
// The engraved brass on the panels that do something, each [panel, across, up from LOW.y0, wide, its lines].
const PLATES = [
  [1, 0, 1.63, 0.25, ['CHAMELEON', 'CIRCUIT', 'out of order', 'since 1963']],
  [5, 0, 1.63, 0.25, ['CRAWLWAY 5', 'mind the', 'cables', '(and the cat)']],
  [17, 0, 1.63, 0.25, ['CLOISTER', 'BELL', 'if it rings', 'RUN']],
  [2, 0.29, 1.86, 0.5, ['ARTRON FEED', 'do not vent indoors']],
  [16, 0.29, 1.86, 0.5, ['MERCURY RETURN', 'check the fluid link first']],
  [21, 0.29, 1.86, 0.5, ['HOT WATER', 'probably']],
];
function brass(room, all, facetAt) {
  const [W, H] = [512, 416];                          // a plate's face on the canvas
  const texture = canvasTex(W * 3, H * 2, (pen) => {
    PLATES.forEach(([, , , , lines], i) => {
      const [x, y] = [(i % 3) * W, Math.floor(i / 3) * H];
      const tall = lines.length > 2 ? H : H * 0.38;
      const g = pen.createLinearGradient(x, y, x + W, y + tall);
      g.addColorStop(0, '#B08A48');
      g.addColorStop(0.45, '#8E6C36');
      g.addColorStop(1, '#6E5228');
      pen.fillStyle = g;
      pen.fillRect(x, y, W, H);
      for (let k = 0; k < 160; k += 1) {
        pen.fillStyle = hash(k + i * 9) > 0.5 ? 'rgba(40,26,10,0.16)' : 'rgba(230,196,120,0.12)';
        pen.fillRect(x + hash(k * 3.1 + i) * W, y + hash(k * 5.7 + i) * tall, 4 + 70 * hash(k * 7.3), 1 + 1.5 * hash(k * 2.9));
      }
      pen.strokeStyle = '#2A1A0A';
      pen.lineWidth = 4;
      pen.strokeRect(x + 14, y + 14, W - 28, tall - 28);
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      const row = (tall - 44) / lines.length;
      lines.forEach((line, k) => {
        const name = line === line.toUpperCase();
        let size = Math.min(row * (name ? 0.86 : 0.7), 78);
        do { pen.font = `${name ? 600 : 400} ${size}px "Gill Sans", "Trebuchet MS", sans-serif`; size *= 0.94; } while (pen.measureText(line).width > W - 64 && size > 10);
        for (const [ink, off] of [['rgba(240,208,140,0.55)', 2], ['#1E1206', 0]]) { pen.fillStyle = ink; pen.fillText(line, x + W / 2, y + 22 + row * (k + 0.5) + off); }
      });
    });
  });
  const material = new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#FFC27A', emissiveIntensity: 0.85, roughness: 0.42, metalness: 0.35 });
  PLATES.forEach(([k, x, y, wide, lines], i) => {
    const share = lines.length > 2 ? 1 : 0.38;
    const tall = (wide * H * share) / W;
    const c = cast(99, false);
    c.plate(-wide / 2 - 0.012, wide / 2 + 0.012, -tall / 2 - 0.012, tall / 2 + 0.012, SUNK - 0.005, SUNK + 0.03, M.brass, 0.006);
    for (const s of [-1, 1]) for (const t of [-1, 1]) stud(c, s * (wide / 2 - 0.006), t * (tall / 2 - 0.006), SUNK + 0.03, 0.007);
    const m = facetAt(k, LOW.y0 + y).multiply(new THREE.Matrix4().makeTranslation(x, 0, 0));
    // A reading lamp over it: a brass shade on two stalks, its light along the under side.
    const [up, out] = [tall / 2 + 0.05, SUNK + 0.085];
    const half = Math.min(0.12, wide * 0.36);
    for (const s of [-1, 1]) c.pipe([[s * half * 0.6, up, SUNK], [s * half * 0.6, up + 0.012, out - 0.02], [s * half * 0.6, up, out]], 0.006, M.brass, 5, 4);
    c.pipe([[-half, up, out], [half, up, out]], 0.017, M.brass, 10);
    for (const s of [-1, 1]) c.pipe([[s * half, up, out], [s * (half + 0.008), up, out]], 0.02, M.brass, 10);
    c.quad([-half * 0.94, up - 0.0185, out - 0.013], [half * 0.94, up - 0.0185, out - 0.013], [half * 0.94, up - 0.012, out + 0.015], [-half * 0.94, up - 0.012, out + 0.015], { ink: new THREE.Color('#FFE2B4').toArray(), metal: 0, gloss: 0, glass: 3 });
    all.put(c.done(false), m, { lit: 0.6, seed: hash(k) });
    const face = new THREE.PlaneGeometry(wide, tall);
    const uv = face.attributes.uv;
    for (let e = 0; e < 4; e += 1) uv.setXY(e, ((i % 3) + uv.getX(e)) / 3, 1 - (Math.floor(i / 3) + (1 - uv.getY(e)) * share) / 2);
    const mesh = new THREE.Mesh(face.applyMatrix4(m.multiply(new THREE.Matrix4().makeTranslation(0, 0, SUNK + 0.032))), material);
    mesh.name = 'tardis-shell-plate';
    room.add(mesh);
  });
  return material;
}

// Coral come through at the joints: a climber up beside a rib here and there, its shoots over the rims, and
// crusts along the cornice. None by the way into the corridors, nor on the plain panel it is held against.
function growths(all) {
  const CLIMBS = [[3, 1, 2.9, 1], [7, -1, 2.1, 2], [13, 1, 3.3, 3], [17, 1, 2.4, 4], [22, -1, 1.35, 5], [0, -1, 1.35, 6], [8, 1, 1.5, 7]];
  for (const [k, side, tall, seed] of CLIMBS) {
    const c = cast(99, false);
    const x0 = side * (WIDE - 0.01);
    const sway = (y, n) => 0.05 * Math.sin(y * 2.3 + n * 1.9) + 0.03 * Math.sin(y * 5.1 + n);
    const line = Array.from({ length: 9 }, (_, i) => { const y = -0.06 + (tall * i) / 8; return [x0 - side * (0.03 + 0.06 * (i / 8) + sway(y, seed)), y, 0.06 + 0.02 * Math.sin(i * 1.7 + seed)]; });
    const cut = lean() ? 0.5 : 1;
    c.coral(line, [[0.075, 0.055], [0.06, 0.05], [0.05, 0.042], [0.036, 0.03], [0.014, 0.012]], { segs: Math.round(34 * cut), sides: lean() ? 6 : 10, seed, root: 0.7, end: 0, into: 0 });
    for (let i = 0; i < 5; i += 1) {
      const from = line[1 + i + (i > 2 ? 1 : 0)];
      const long = 0.22 + 0.26 * hash(seed * 7 + i);
      const lift = 0.4 + 0.5 * hash(seed * 3 + i * 5);
      const way = i % 3 === 2 ? 0.35 * side : -side;
      c.coral([[from[0], from[1], from[2] - 0.01], [from[0] + way * long * 0.4, from[1] + long * lift * 0.5, from[2] + 0.012], [from[0] + way * long * 0.8, from[1] + long * lift, 0.01], [from[0] + way * long, from[1] + long * (lift + 0.35), -0.035]], [[0.03, 0.026], [0.022, 0.02], [0.013, 0.011], [0.006, 0.005]], { segs: Math.round(12 * cut), sides: lean() ? 5 : 7, seed: seed + i, root: 0.2, end: 0 });
    }
    c.crust([x0 - side * 0.03, 0.0, 0.05], [0, 0.4, 1], 0.17, seed, M.root);
    const m = facet(k, [WALL, FOOTING], [WALL, EAVE]);
    all.put(c.done(false), m, { kind: 'coral', pan: (p, uv, o) => [((middleOf(k) + wrap(Math.atan2(p.x, p.z) - middleOf(k))) / TAU) * ATLAS.long, o.y], take: 0.8 });
  }
}

// The way back from the wall's arch to where the corridor starts: lined in bolted iron, a brass strip where
// the leaf stood, and round its far end a cast face toward the corridor.
function reveal(all) {
  const put = (x, y, s) => [Math.cos(BACK) * x + Math.sin(BACK) * s, y, Math.cos(BACK) * s - Math.sin(BACK) * x];
  const wallAt = (x) => { const k = Math.round(Math.asin(clamp(x / WALL, -1, 1)) / STEP); const a = k * STEP; return (WALL * Math.cos(HALF) + 0.066 - x * Math.sin(a)) / Math.cos(a); };
  const c = cast(99, false);
  const middle = [0, AXIS];
  // A quad turned to face 'n', its corners each [across, up, out from the room's middle].
  const face = (corners, n, m, open) => {
    const at = corners.map((p) => put(...p));
    const [e, f] = [V3(at[2]).sub(V3(at[0])), V3(at[3]).sub(V3(at[1]))];
    const right = e.cross(f).dot(V3(put(...n)).sub(V3(put(0, 0, 0)))) > 0;
    if (right) c.quad(...at, m, open);
    else c.quad(at[0], at[3], at[2], at[1], m, Array.isArray(open) ? [open[0], open[3], open[2], open[1]] : open);
  };
  const end = WALL + MOUTH.deep;
  for (let e = 0; e < ARCH.length; e += 1) {
    const [a, b] = [ARCH[e], ARCH[(e + 1) % ARCH.length]];
    const floor = e === ARCH.length - 1;
    const [ya, yb] = floor ? [PIT + 0.003, PIT + 0.003] : [a[1], b[1]];
    const [p, q] = [wallAt(a[0]), wallAt(b[0])];
    const inward = floor ? [0, 1, 0] : [middle[0] - (a[0] + b[0]) / 2, middle[1] - (ya + yb) / 2, 0];
    if (floor) {
      face([[a[0], ya, p], [b[0], yb, q], [b[0], yb, end], [a[0], ya, end]], inward, M.tread, 0.8);
      continue;
    }
    const lip = 0.09;
    face([[a[0], ya, p], [b[0], yb, q], [b[0], yb, q + lip], [a[0], ya, p + lip]], inward, M.brass, 0.8);
    face([[a[0], ya, p + lip], [b[0], yb, q + lip], [b[0], yb, end], [a[0], ya, end]], inward, M.iron, [0.7, 0.7, 1, 1]);
    // The face toward the corridor.
    const out = ([x, y], d) => { const l = Math.hypot(x, y - AXIS); return [x * (1 + d / l), Math.max(FOOTING, AXIS + (y - AXIS) * (1 + d / l)), end]; };
    face([[a[0], ya, end], [b[0], yb, end], out(b, 0.07), out(a, 0.07)], [0, 0, 1], M.steel, 1);
    face([out(a, 0.07), out(b, 0.07), out(b, 0.95), out(a, 0.95)], [0, 0, 1], M.dull, [0.95, 0.95, 0.5, 0.5]);
  }
  all.put(c.done(false), new THREE.Matrix4(), { seed: 0.3, lit: 0.2, toward: BACK });
  // Its bolts: round the lining, and round the face.
  const bolts = cast(99, false);
  stud(bolts, 0, 0, 0, 0.016);
  const bolt = bolts.done(false);
  for (let e = 1; e < ARCH.length - 1; e += 2) {
    const [x, y] = ARCH[e];
    if (y < PIT + 0.05) continue;
    const l = Math.hypot(x, y - AXIS);
    const n = V3(put(-x / l, 0, 0)).setY(-(y - AXIS) / l).toArray();
    all.put(bolt, frame(put(x, y, end - 0.07), [0, 0, 1], n), { lit: 0.3 });
    all.put(bolt, frame(put(x * (1 + 0.16 / l), AXIS + (y - AXIS) * (1 + 0.16 / l), end), [0, 1, 0], [Math.sin(BACK), 0, Math.cos(BACK)]), { lit: 0.3 });
  }
}

// The roundels, set as copies: those by the feet in full, those across the room lightly. Returns near(feet);
// without feet all are as from afar.
const REACH = [2.4, 4.5, 7];                             // within the first a roundel is drawn in full, past the second lightly, past the third more so
const PARTS = 24;                                   // sets round the room, so those behind one are not drawn
const partOf = ({ elements: e }) => Math.floor(((Math.atan2(e[12], e[14]) + TAU) % TAU) / (TAU / PARTS)) % PARTS;
function hung(groups, marks, material) {
  const kinds = Object.fromEntries(['near', 'far', 'high', 'small', 'light', 'lightsmall', 'lightest'].map((kind) => [kind, roundelPiece(kind)]));
  const sets = [];
  for (const into of ['wall', 'leaf']) {
    for (const far of ['far', 'high', 'small']) {
      for (let part = 0; part < PARTS; part += 1) {
        const list = marks.filter((m) => m.into === into && (m.high || 'far') === far && (into === 'leaf' ? 0 : partOf(m.matrix)) === part);
        if (!list.length) continue;
        const mesh = (kind) => {
          const g = new THREE.BufferGeometry();
          for (const [name, attribute] of Object.entries(kinds[kind].attributes)) if (name !== 'pull') g.setAttribute(name, attribute);
          g.setIndex(kinds[kind].index);
          g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
          const made = new THREE.InstancedMesh(g, material, list.length);
          made.name = `tardis-shell-roundels-${into}-${kind}`;
          made.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          made.boundingSphere = new THREE.Sphere();
          groups[into].add(made);
          return made;
        };
        for (const m of list) m.at = new THREE.Vector3().setFromMatrixPosition(m.matrix);
        sets.push({ list, drawn: [mesh('near'), mesh(far), ...(far === 'small' ? [mesh('lightsmall'), mesh('lightest')] : [mesh('light'), mesh('lightsmall')])], said: null });
      }
    }
  }
  return (feet, everything = false) => {
    for (const set of sets) {
      const as = set.list.map((m) => {
        if (everything) return 0;
        const off = feet && !plain ? Math.hypot(m.at.x - feet.x, m.at.y - feet.y - 1.6, m.at.z - feet.z) * (m.at.y - feet.y > 2.6 ? 1.35 : 1) : Infinity;   // sooner overhead, out of arm's reach
        return Math.min(set.drawn.length - 1, REACH.filter((reach) => off >= reach).length);
      });
      const said = as.join('');
      if (said === set.said) continue;
      set.said = said;
      set.drawn.forEach((mesh, want) => {
        let n = 0;
        set.list.forEach((m, i) => {
          if (as[i] !== want) return;
          mesh.setMatrixAt(n, m.matrix);
          mesh.geometry.attributes.own.setXYZW(n, m.own, m.level, m.pan[0], m.pan[1]);
          n += 1;
        });
        if (n) mesh.boundingSphere.setFromPoints(set.list.filter((m, i) => as[i] === want).map((m) => m.at)).radius += SIZE + 0.1;
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.geometry.attributes.own.needsUpdate = true;
      });
    }
  };
}

// What the hung cables are drawn in (room.js).
export const CORDS = { hose, rubber: M.rubber, copper: M.copper, cloth: M.cloth };
