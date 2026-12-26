// The console room's shell cast in the round, in the corridors' language (areas/halls/shapes.js): between
// broad moulded ribs, panels with bolted rims round sunk fields, each roundel a finned hexagon turned down
// to a pressed glass with its light inside; some panels of pipes, gauges, louvres or one great roundel; the
// band of pipes and lamp bars at the console's height; the dome's plates leaning in over a cornice; the bay
// over the stair with its cheeks; the flat wall round the doors; the cream leaves of the canopy and the
// collar under it; coral come through at the joints. Lit by shell-light.js. The hidden leaf over the way
// into the corridors is cut out of the finished wall along its arch, so shut it is the wall itself.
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
const BAND = { y0: LOW.y0 + LOW.tall, y1: 1.46 };   // the band of pipes and lamps, at the console's height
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
const plate = { ...M.bronze, ink: new THREE.Color('#A17D48').toArray() };   // the fields between the ribs, crusted gold in the lamps (17, 20, 33)
const enamel = { ink: new THREE.Color('#CDBE98').toArray(), metal: 0.05, gloss: 0.5, glass: 0 };
const fins = { ...M.iron, ink: new THREE.Color('#5A4A38').toArray(), gloss: 0.5, glass: -2 };
const hose = { ...M.rubber, ink: new THREE.Color('#3A3630').toArray(), gloss: 0.55, glass: -3 };
const lampGlass = { ink: [1, 1, 1], metal: 0, gloss: 0.9, glass: 2 };
const lens = { ink: [1, 1, 1], metal: 0, gloss: 0.9, glass: 1 };

///////////////
// The dome's line
///////////////

// Corners of the shell's line from the eave in: the dome's, and over the stair and the gallery the bay's, up
// the wall and in along its roof. Plates run from corner to corner, shorter as the roundels shrink.
const scaleAt = (r) => clamp((r / WALL) * 1.08, 0.42, 1);
export const CROWNED = 2.3;                         // where the plates end and the canopy's cream leaves begin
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
// A panel's bolted rim round its sunk field, as the corridors' are cast.
function rimmed(h, tall, fill) {
  const c = piece();
  c.steps(box(-h, h, 0, tall), [[0, -0.05, M.dull, 0.3], ...(spare ? [[0.008, 0.028, M.edge, 0.9]] : [[0, 0.02, M.dull, 0.7], [0.012, 0.032, M.edge, 1]]), [0.046, 0.032, M.bronze, 1], [0.056, 0.02, M.edge, 0.9], [0.06, -0.04, M.dull, 0.45], [0.08, SUNK, M.dull, 0.3]], false);
  const cuts = (a, b, n) => [a, a + (b - a) / n, b - (b - a) / n, b];
  const [xs, ys] = [cuts(-h + 0.08, h - 0.08, fill[0]), cuts(0.08, tall - 0.08, fill[1])];
  const ids = ys.map((y, j) => xs.map((x, i) => c.vertex([x, y, SUNK], [0, 0, 1], [x, y], plate, i % 3 && j % 3 ? 0.783 : 0.38)));
  for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) {
    c.tri(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1]);
    c.tri(ids[j][i], ids[j + 1][i + 1], ids[j + 1][i]);
  }
  const n = Math.round(h / 0.17);
  for (const y of [0.028, tall - 0.028]) studs(c, -h, h, y, 0.032, n);
  const m = Math.round(tall / 0.3);
  for (const s of [-1, 1]) for (let i = 1; i < m; i += 1) stud(c, s * (h - 0.028), (tall * i) / m, 0.032);
  return c;
}
// A cast bar across a field, riveted.
function bar(c, h, y, half = 0.02) {
  c.steps(box(-h + 0.062, h - 0.062, y - half, y + half), [[0, SUNK, M.dull, 0.3], [0, -0.012, M.dull, 0.8], [0.009, -0.002, M.edge, 1], [0.0091, -0.002, M.bronze, 1]]);
}

// The plain panel under the band: three rows of two roundels, each on its own plate, and over them a frieze
// of slots between two blind eyes.
function plainPanel() {
  const c = rimmed(WIDE, LOW.tall, [7, 12]);
  for (const y of [0.64, 1.21, 1.78]) bar(c, WIDE, y);
  for (const y of ROWS) {
    c.plate(-0.03, 0.03, y - 0.17, y + 0.17, SUNK, SUNK + 0.018, M.dull, 0.007);
    for (const s of [-1, 1]) {
      stud(c, 0, y + s * 0.13, SUNK + 0.018, 0.013);
      for (const t of [-1, 1]) stud(c, s * 0.7, y + t * 0.19, SUNK, 0.015);
    }
  }
  const y = 1.885;
  c.steps(box(-0.27, 0.27, y - 0.052, y + 0.052), [[0, SUNK, M.dull, 0.4], [0, -0.016, M.bronze, 0.8], [0.007, -0.009, M.edge, 1], [0.018, -0.009, M.bronze, 1], [0.022, -0.016, M.edge, 0.9], [0.022, -0.075, M.deep, 0.3]], false);
  c.quad([-0.25, y - 0.032, -0.075], [0.25, y - 0.032, -0.075], [0.25, y + 0.032, -0.075], [-0.25, y + 0.032, -0.075], { ink: new THREE.Color('#A85A1E').toArray(), metal: 0, gloss: 0, glass: 3 });
  for (let k = 0; k < 11; k += 1) {
    const x = -0.228 + k * 0.0456;
    c.quad([x - 0.012, y - 0.034, -0.02], [x + 0.012, y - 0.034, -0.032], [x + 0.012, y + 0.034, -0.032], [x - 0.012, y + 0.034, -0.02], M.bronze, 0.9);
  }
  for (const s of [-1, 1]) c.turned(s * 0.46, y, [[0.062, SUNK, M.dull, 0.4], [0.058, -0.022, M.brass, 0.8], [0.046, -0.016, M.brass, 1], [0.038, -0.03, M.deep, 0.5], [0.018, -0.03, M.deep, 0.6], [0, -0.016, M.brass, 1]], lean() ? 8 : 12);
  return c.done(false);
}
// The one row between the band and the eave.
function oneRow(tall) {
  const c = rimmed(WIDE, tall, [7, 5]);
  const y = tall / 2;
  c.plate(-0.03, 0.03, y - 0.17, y + 0.17, SUNK, SUNK + 0.018, M.dull, 0.007);
  for (const s of [-1, 1]) {
    stud(c, 0, y + s * 0.13, SUNK + 0.018, 0.013);
    for (const t of [-1, 1]) stud(c, s * 0.7, y + t * 0.24, SUNK, 0.015);
  }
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
// The band: an iron channel with a copper pipe and two cables run in it, clipped at each end.
function band() {
  const c = piece();
  const t = BAND.y1 - BAND.y0;
  moulding(c, [[-0.03, 0, M.iron, 0.4], [0.1, 0, M.iron, 0.4], [0.108, 0.01, M.steel, 1], [0.108, 0.05, M.iron, 1], [0.1, 0.058, M.steel, 1], [0.03, 0.058, M.deep, 0.6], [0.0, 0.07, M.deep, 0.25], [0.0, t - 0.07, M.deep, 0.2], [0.03, t - 0.058, M.deep, 0.3], [0.1, t - 0.058, M.iron, 0.6], [0.108, t - 0.05, M.steel, 1], [0.108, t - 0.01, M.iron, 1], [0.1, t, M.steel, 1], [-0.03, t, M.iron, 0.9]], -WIDE, WIDE);
  const sides = lean() ? 6 : 10;
  for (const [y, r, z, m] of [[0.094, 0.024, 0.045, M.copper], [0.15, 0.027, 0.04, M.rubber], [0.202, 0.018, 0.05, M.brass]]) c.pipe([[-WIDE, y, z], [WIDE, y, z]], r, m, sides);
  for (const x of [-0.62, 0, 0.62]) {
    c.plate(x - 0.022, x + 0.022, 0.056, t - 0.056, 0.068, 0.084, M.iron, 0.005, M.steel);
    for (const y of [0.07, t - 0.07]) stud(c, x, y, 0.084, 0.01);
  }
  for (const s of [-1, 1]) c.plate(s * (WIDE - 0.018) - 0.02, s * (WIDE - 0.018) + 0.02, -0.004, t + 0.004, -0.03, 0.116, M.iron, 0.005, M.steel);   // shut at its ends
  studs(c, -WIDE + 0.05, WIDE - 0.05, 0.03, 0.108, 9, 0.009);
  studs(c, -WIDE + 0.05, WIDE - 0.05, t - 0.03, 0.108, 9, 0.009);
  return c.done(false);
}
// A bar of three bulbs, each in its brass collar behind two bars of a guard.
function lampBar() {
  const c = piece();
  c.plate(-0.28, 0.28, -0.092, 0.092, 0.06, 0.122, M.iron, 0.012, M.steel);
  for (const x of [-0.17, 0, 0.17]) {
    c.turned(x, 0, [[0.082, 0.12, M.brass, 0.6], [0.082, 0.133, M.brass, 1], [0.074, 0.139, M.brass, 1], [0.066, 0.131, M.brass, 0.8]], lean() ? 10 : 18);
    c.turned(x, 0, [[0.066, 0.13, lampGlass, 1, 0, 0.066, 0.4], [0.052, 0.156, lampGlass, 1, 0, 0.066, 0.4], [0.03, 0.17, lampGlass, 1, 0, 0.066, 0.4], [0, 0.175, lampGlass, 1, 0, 0.066, 0.4]], lean() ? 10 : 18);
  }
  for (const s of [-1, 1]) for (const x of [-0.255, 0.255]) stud(c, x, s * 0.068, 0.122, 0.01);
  return c.done(false);
}
// The cornice where the wall turns in: a half round between two fillets.
function cornice() {
  const c = piece();
  const bead = Array.from({ length: spare ? 4 : 7 }, (_, i) => { const a = -Math.PI / 2 + (i / (spare ? 3 : 6)) * Math.PI; return [0.03 + Math.cos(a) * 0.035, 0.05 + Math.sin(a) * 0.035, M.brass, 0.7 + 0.3 * Math.cos(a)]; });
  moulding(c, [[-0.03, -0.01, M.dull, 0.4], [0.036, -0.01, M.dull, 0.6], [0.042, -0.004, M.edge, 1], [0.042, 0.01, M.bronze, 0.9], ...bead, [0.036, 0.09, M.edge, 0.9], [0.036, 0.104, M.bronze, 0.9], [-0.05, 0.13, M.dull, 0.4]], -WIDE - 0.02, WIDE + 0.02);
  return c.done(false);
}
// A plate of the dome from corner p to corner q of the shell's line: a bevelled tray with its rivets.
function domePlate(p, q) {
  const c = piece();
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const half = (r) => r * Math.sin(HALF) - RIB * clamp(r / WALL, 0.35, 1) + 0.012;
  const [w0, w1] = [half(p[0]), half(q[0])];
  const e = 0.006;
  const k = scaleAt((p[0] + q[0]) / 2);
  c.steps(inside([[-w0, e], [w0, e], [w1, long - e], [-w1, long - e]]), [[0, -0.05, M.deep, 0.15], ...(spare ? [[0.006, 0.008, M.edge, 0.9]] : [[0, 0.0, M.dull, 0.6], [0.01, 0.01, M.edge, 1]]), [0.04 * k, 0.01, M.bronze, 1], ...(spare ? [] : [[0.04 * k + 0.008, 0.002, M.edge, 0.9]]), [0.04 * k + 0.012, -0.018, M.dull, 0.5], [0.04 * k + 0.05, -0.022, plate, 0.75], [0.04 * k + 0.12, -0.022, plate, 1]]);
  const n = Math.max(3, Math.round((w0 * 2) / 0.24));
  if (!spare || k > 0.8) {
    studs(c, -w0 + 0.03, w0 - 0.03, 0.026 * k + e, 0.01, n, 0.012 * k);
    studs(c, -w1 + 0.03, w1 - 0.03, long - e - 0.026 * k, 0.01, n, 0.012 * k);
  }
  c.quad([-w0 - 0.03, 0, -0.045], [w0 + 0.03, 0, -0.045], [w1 + 0.03, long, -0.045], [-w1 - 0.03, long, -0.045], M.deep, 0.1);
  return c.done(false);
}
// A rib along a line of [out, up] corners, standing at bearing 0: a deep channel either side of a round
// spine, bolted down both edges, narrower as the dome closes.
const WHOLE_SPINE = [[0.15, -0.06, M.dull, 0.25], [0.15, 0.05, M.dull, 0.6], [0.14, 0.062, M.edge, 1], [0.104, 0.062, M.bronze, 1], [0.095, 0.05, M.edge, 1], [0.089, 0.016, M.dull, 0.45], [0.054, 0.016, M.dull, 0.35], [0.043, 0.08, M.bronze, 0.75], [0.028, 0.098, M.edge, 1], [0, 0.104, M.bronze, 1]];
const SPARE_SPINE = [[0.15, -0.06, M.dull, 0.25], [0.146, 0.056, M.edge, 0.85], [0.104, 0.062, M.bronze, 1], [0.089, 0.016, M.dull, 0.45], [0.054, 0.016, M.dull, 0.35], [0.03, 0.096, M.edge, 0.95], [0, 0.104, M.bronze, 1]];
function ribPiece(line) {
  const SPINE = spare ? SPARE_SPINE : WHOLE_SPINE;
  const c = cast(99, false);
  const section = [...SPINE.map(([x, ...on]) => [-x, ...on]), ...SPINE.slice(0, -1).reverse()];
  const metalOf = (i) => (i < SPINE.length - 1 ? SPINE[i + 1][2] : section[i][2]);
  // Rounded at each corner of the line, so no crease shows down it.
  const way = (i) => { const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  let along = 0;
  const path = line.map((p, i) => { if (i) along += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]); const [r, y] = way(i); return { p, n: [-y, r], along, k: clamp(p[0] / WALL, 0.35, 1) }; });
  const put = ({ p, n, k }, x, d) => [x * k, p[1] + n[1] * d * k, p[0] * Math.cos(HALF) ** 0 + n[0] * d * k];
  let round = 0;
  for (let s = 0; s < section.length - 1; s += 1) {
    const [a, b] = [section[s], section[s + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nd] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const m = metalOf(s);
    const rows = path.map((at) => [a, b].map((e, i) => c.vertex(put(at, e[0], e[1]), [nx, at.n[1] * nd, at.n[0] * nd], [round + i * l, at.along], m, e[3])));
    round += l;
    for (let i = 0; i < path.length - 1; i += 1) {
      const [[p, q], [u, v]] = [rows[i], rows[i + 1]];
      c.tri(p, v, q);
      c.tri(p, u, v);
    }
  }
  // Its bolts, laid the way the rib runs.
  for (let i = 0; i < path.length - 1; i += 1) {
    const [p, q] = [path[i], path[i + 1]];
    const long = q.along - p.along;
    const n = Math.max(1, Math.round(long / 0.3));
    for (let j = 0; j < n; j += 1) {
      const f = (j + 0.5) / n;
      const mix = { p: [0, 1].map((e) => p.p[e] + (q.p[e] - p.p[e]) * f), n: [0, 1].map((e) => p.n[e] + (q.n[e] - p.n[e]) * f), k: p.k + (q.k - p.k) * f };
      if (spare && mix.k < 0.8) continue;
      for (const s of [-1, 1]) {
        const corners = spare ? 4 : 5;
        const ring = Array.from({ length: corners }, (_, e) => {
          const a = (e / corners) * TAU;
          const at = put(mix, s * 0.122 + (Math.cos(a) * 0.012) / mix.k, 0.062);
          const d = Math.sin(a) * 0.012;
          return c.vertex([at[0], at[1] + mix.n[0] * -d, at[2] + mix.n[1] * d], [Math.cos(a) * 0.8, mix.n[1] * 0.5 - mix.n[0] * Math.sin(a) * 0.8, mix.n[0] * 0.5 + mix.n[1] * Math.sin(a) * 0.8], [0, 0], M.edge, 0.5);
        });
        if (spare) { c.tri(ring[0], ring[1], ring[2]); c.tri(ring[0], ring[2], ring[3]); continue; }
        const top = c.vertex(put(mix, s * 0.122, 0.07), [0, mix.n[1], mix.n[0]], [0, 0], M.edge, 1);
        for (let e = 0; e < 5; e += 1) c.tri(ring[e], ring[(e + 1) % 5], top);
      }
    }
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
// A roundel, SIZE from its middle to a corner: a bolted hexagon of dark bronze cut in fins, a brass ring, and
// down in a polished dish the pressed glass with its light behind it. 'near' as it is drawn from close by,
// 'high' for the dome's, over every head, 'light', 'lightsmall' and 'lightest' from across the room.
export function roundelPiece(kind) {
  const c = cast(99, false);
  const s = SIZE;
  const glass = 0.53 * s;
  const deep = -0.022;
  if (kind.startsWith('light')) {
    const round = kind === 'light' ? 18 : kind === 'lightsmall' ? 12 : 8;
    c.turned(0, 0, [[s, SUNK - 0.005, M.iron, 0.25, 1], [0.97 * s, 0.038, M.edge, 1, 1]], 6, 0);
    c.turned(0, 0, [[0.97 * s, 0.038, M.edge, 1, 1], [0.66 * s, 0.05, fins, 0.95]], Math.min(12, round), 0);
    c.turned(0, 0, [[0.68 * s, 0.049, M.brass, 0.95], [glass, deep, M.brass, 0.6]], round, 0);
    c.turned(0, 0, [[glass * 1.04, deep, lens, 0.6, 0, glass, 0], [0, 0.006, lens, 1, 0, glass, 0]], round, 0);
  } else {
    const sides = kind === 'near' ? 36 : plain || kind === 'small' ? 12 : 18;
    const hood = [[s, SUNK - 0.005, M.iron, 0.25, 1], [s, 0.03, fins, 0.75, 1]];
    const dish = [glass * 1.03, deep, M.brass, 0.55];
    if (kind === 'near') c.turned(0, 0, [...hood, [0.965 * s, 0.038, M.edge, 1, 1], [0.92 * s, 0.038, fins, 1, 1], [0.7 * s, 0.044, fins, 0.95], [0.685 * s, 0.03, M.deep, 0.45], [0.66 * s, 0.05, M.brass, 0.85], [0.625 * s, 0.057, M.brass, 1], [0.59 * s, 0.05, M.brass, 1], [0.565 * s, 0.018, M.brass, 0.85], dish], sides, 0);
    else if (kind === 'small') c.turned(0, 0, [[s, SUNK - 0.005, M.iron, 0.25, 1], [0.97 * s, 0.038, M.edge, 1, 1], [0.68 * s, 0.046, fins, 0.95], [0.6 * s, 0.052, M.brass, 1], dish], sides, 0);
    else c.turned(0, 0, [...hood, [0.955 * s, 0.038, M.edge, 1, 1], [0.69 * s, 0.044, fins, 0.95], [0.65 * s, 0.056, M.brass, 1], [0.59 * s, 0.05, M.brass, 1], dish], sides, 0);
    const high = kind === 'high' || kind === 'small' ? [[glass, deep, lens, 0.6, 0, glass, 0], [glass * 0.5, deep + 0.024, lens, 1, 0, glass, 0], [0, deep + 0.031, lens, 1, 0, glass, 0]] : [[glass, deep, lens, 0.6, 0, glass, 0], [glass * 0.72, deep + 0.017, lens, 1, 0, glass, 0], [glass * 0.36, deep + 0.027, lens, 1, 0, glass, 0], [0, deep + 0.03, lens, 1, 0, glass, 0]];
    c.turned(0, 0, high, sides, 0);
  }
  c.lenses.push([0, 0, 0.02, glass * 0.9]);
  if (kind === 'near') for (let k = 0; k < 6; k += 1) c.bolt(Math.cos((k * TAU) / 6) * s * 0.86, Math.sin((k * TAU) / 6) * s * 0.86, 0.039, 0.0105);
  const g = c.done(false);
  const { position, uv, trait, ink } = g.attributes;
  for (let i = 0; i < position.count; i += 1) {
    if (trait.getZ(i) === -2) uv.setXY(i, position.getX(i) / s, position.getY(i) / s);   // the fins run from its middle
    if (trait.getZ(i) < 0.5) ink.setW(i, Math.min(0.55, ink.getW(i)));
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
// (the dome narrows), reach, strength, channel], 'runs' each [round, along, wide, long, strength].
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
  const roundel = (m, x, y, g, [px, py], r, { into = 'wall', high = false, squeeze = null } = {}) => {
    const n = marks.length;
    const h = hash(n * 3.17 + 0.7);
    const level = h < 0.035 ? 0.0 : h < 0.2 ? 0.4 + 1.6 * h : 0.8 + 0.28 * hash(n * 7.7);
    marks.push({ matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0)).multiply(new THREE.Matrix4().makeRotationZ((Math.PI / 3) * Math.floor(hash(n) * 6))).multiply(new THREE.Matrix4().makeScale(g, g, g)), level, own: (n * 0.6180339) % 1, pan: [px / ATLAS.long, py / ATLAS.tall], into, high: high && (g < 0.72 ? 'small' : 'high') });
    lights.push([px, py, squeeze ?? WALL / r, 0.66 * g + 0.06, 0.62 * level, 0]);
    if (hash(n * 5.9) > 0.35) runs.push([px + 0.24 * (hash(n * 2.3) - 0.5) * g, py - 0.17 * g, (0.03 + 0.07 * hash(n * 9.1)) * (WALL / r), (0.14 + 0.5 * hash(n * 4.7)) * g, 0.25 + 0.4 * hash(n * 6.1)]);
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
        for (const [dx, dy, reach] of [[0, 0.26, 0.62], [-0.16, 0.1, 0.5], [0.16, 0.1, 0.5], [0, -0.24, 0.55]]) light(at + dx, y - FOOTING + dy, WALL, reach, 0.6, 1);
      }
      // Grime under the band and the cornice, and up from the floor.
      for (let i = 0; i < 9; i += 1) {
        const x = round(mid + (hash(k * 11 + i * 3.1) - 0.5) * STEP * 0.8, mid);
        runs.push([x, (i % 2 ? BAND.y0 : EAVE) - FOOTING, 0.03 + 0.1 * hash(i * 7 + k), 0.15 + 0.5 * hash(i * 5 + k * 2), 0.2 + 0.4 * hash(i + k * 3)]);
      }
    }

    // The dome's plates, and over the stair and the gallery the bay's.
    for (const [line, along, open] of [[DOME, ALONG.dome, false], [OPEN, ALONG.bay, true]]) {
      for (let j = 0; j < line.length - 1; j += 1) {
        const [p, q] = [line[j], line[j + 1]];
        const plate = domePlate(p, q);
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
            const y = long * (upright ? 0.5 : 0.5 + s * (j % 2 ? 0.05 : -0.05));
            const b = mid - Math.atan2(x, r * Math.cos(HALF));
            if (toward && toward * Math.sin(b - cut) * r < SIZE * g + 0.06) continue;
            if (!open && j === 0 && Math.abs(wrap(b)) < doorEdge + 0.05) continue;
            roundel(m, x, y, g, [round(b, mid), along[j] + y], r, { high: !upright });
          }
        }
      }
    }

    // The ribs: up the wall and over the dome, or up the bay and in along its roof.
    const wall = [FOOTING, 0.4, EAVE].map((y) => [WALL, y]);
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
    doorWall(all, lights, theirs, runs);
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

// The flat wall round the doors: a slim panel either side of their frame, a lintel over them, a stack of pipes
// where it meets the round wall, and a moulding where the dome comes down on it.
function doorWall(all, lights, theirs, runs) {
  const face = BULKHEAD.face - 0.01;
  const m = (x, y) => frame([x, y, face], [0, 1, 0], [0, 0, -1]);     // seen from the room, x runs to the left
  const pan = (p) => [20 + p.x, 13.4 + p.y - LANDING];
  const [x0, x1] = [0.8, BULKHEAD.half];
  const mid = (x0 + x1) / 2;
  const top = (x) => domeY(Math.hypot(x, BULKHEAD.face));
  const h = (x1 - x0) / 2;
  for (const s of [-1, 1]) {
    all.put(theirs[s > 0 ? 'slimTwo' : 'slimPipes'], m(s * mid, LANDING - 0.1), { pan, fit: h - 0.45, warm: 1.1, lit: 0.16, seed: 0.3 + s * 0.2 });
    for (const y of s > 0 ? [0.35, 1.5] : [1.9]) lights.push([20 + s * mid, 13.4 + y, 1, s > 0 ? 0.7 : 1.0, s > 0 ? 0.55 : 0.3, 0]);
    if (s < 0) {
      // Over its pipes, a bulkhead lamp.
      const p = cast(99, false);
      p.plate(-0.15, 0.15, -0.09, 0.09, -0.03, 0.05, M.iron, 0.012, M.steel);
      p.turned(0, 0, [[0.075, 0.05, M.brass, 0.6], [0.075, 0.068, M.brass, 1], [0.066, 0.074, M.brass, 1], [0.058, 0.064, M.brass, 0.8]], lean() ? 10 : 20);
      p.turned(0, 0, [[0.058, 0.063, lampGlass, 1, 0, 0.058, 0.4], [0.04, 0.088, lampGlass, 1, 0, 0.058, 0.4], [0, 0.098, lampGlass, 1, 0, 0.058, 0.4]], lean() ? 10 : 20);
      all.put(p.done(false), m(s * mid, LANDING + 1.62), { lit: 0.3, seed: 0.1 });
    }
    const c = cast(99, false);
    c.plate(-h, h, 0, LANDING - 0.1 - FOOTING - 0.004, -0.04, 0.03, M.iron, 0.014, M.steel);
    all.put(c.done(false), m(s * mid, FOOTING), { seed: 0.7 });
    // The stack in the corner.
    const p = cast(99, false);
    const high = EAVE + 0.02 - FOOTING;
    for (const [x, z, r, metal] of [[0, 0.07, 0.05, M.iron], [0.085, 0.09, 0.03, M.copper], [-0.085, 0.05, 0.034, M.brass], [0.04, 0.14, 0.022, M.rubber]]) {
      p.pipe([[x, 0, z], [x, high, z]], r, metal, lean() ? 6 : 12);
      for (const y of [0.9, 2.35, 3.2]) p.turned(x, y, [[r + 0.012, 0.0, metal, 0.6], [r + 0.012, 0.001, metal]], 4);
      for (const y of [0.95 + 0.1 * hash(r * 90), 2.6]) p.pipe([[x, y - 0.03, z], [x, y + 0.03, z]], r + 0.009, M.steel, lean() ? 6 : 12);
    }
    const a = s * doorEdge;
    all.put(p.done(false), frame([s * (x1 - 0.02), FOOTING, face - 0.01], [0, 1, 0], [-Math.sin(a * 2.2), 0, -Math.cos(a * 2.2)]), { seed: 0.5, lit: 0.12 });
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

// The canopy, where the dome closes on the rotor: a bronze cornice with a small lamp under every rib, twenty-four
// cream leaves of old enamel vaulted between slim ribs up to an inner ring of lamps, and the collar's three
// turned rings down to the rotor's housing (17, 20, 44).
function canopy(gathered) {
  const all = { put: (piece, matrix, how = {}) => gathered.put(piece, matrix, { within: 3, toward: 0, ...how }) };
  const y0 = domeY(CROWNED);
  const line = (r) => Math.min(CANOPY.y - 0.015, domeY(Math.max(CANOPY.r, r)) + 0.0);
  const inner = CANOPY.r + 0.12;
  // Turned rings are drawn about their own axis, z, and hung with it down.
  const down = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const ring = (profile, sides, lit = 0.42) => {
    const c = cast(99, false);
    c.turned(0, 0, profile.map(([r, y, m, o]) => [r, -y, m, o]), sides, 0);
    all.put(c.done(false), down, { seed: 0.2, lit });
  };
  const sides = lean() ? 48 : 96;
  ring([[CROWNED + 0.1, y0 - 0.03, M.dull, 0.4], [CROWNED + 0.06, y0 - 0.085, M.bronze, 0.8], [CROWNED + 0.03, y0 - 0.1, M.edge, 1], [CROWNED - 0.03, y0 - 0.105, M.bronze, 1], [CROWNED - 0.05, y0 - 0.095, M.edge, 1], [CROWNED - 0.07, y0 - 0.05, M.dull, 0.5], [CROWNED - 0.1, y0 - 0.045, M.brass, 0.8], [CROWNED - 0.12, y0 - 0.02, M.brass, 0.7], [CROWNED - 0.14, y0 + 0.05, M.deep, 0.2]], sides);
  const [r0, r1] = [CROWNED - 0.11, inner + 0.02];
  const steps = lean() ? 3 : 6;
  for (let k = 0; k < PANELS; k += 1) {
    const a = middleOf(k);
    const c = cast(99, false);
    // A leaf: across it bows up into the vault, and its enamel is worn through to a bronze edge.
    const at = (u, f) => {
      const r = r0 + (r1 - r0) * f;
      const half = r * Math.tan(HALF) - 0.026;
      const bow = 0.07 * (1 - u * u) * Math.min(1, f * 5) * (1 - f * 0.55);
      return [u * half, line(r) - 0.05 + bow, r];
    };
    const ids = [];
    const wide = lean() ? 4 : 6;
    for (let i = 0; i <= steps; i += 1) for (let j = 0; j <= wide; j += 1) {
      const [u, f] = [(j / wide) * 2 - 1, i / steps];
      const [p, du, df] = [V3(at(u, f)), V3(at(u + 0.01, f)), V3(at(u, f + 0.01))];
      const n = df.sub(p).cross(du.sub(p)).normalize();
      if (n.y > 0) n.negate();
      const edge = Math.min(1 - Math.abs(u), f * 3, (1 - f) * 3);
      // The two rings of lamps light it from its ends.
      const warm = 0.75 * Math.exp(-f * 3.2) + 1.15 * Math.exp(-(1 - f) * 2.6);
      ids.push(c.vertex(p.toArray(), n.toArray(), [p.x, p.z], enamel, 0.5 + 0.5 * clamp(edge * 3, 0, 1), warm));
    }
    for (let i = 0; i < steps; i += 1) for (let j = 0; j < wide; j += 1) {
      const [p, q, s, t] = [ids[i * (wide + 1) + j], ids[i * (wide + 1) + j + 1], ids[(i + 1) * (wide + 1) + j + 1], ids[(i + 1) * (wide + 1) + j]];
      c.tri(p, s, q);
      c.tri(p, t, s);
    }
    const g = c.done(false);
    // done() weighs a piece's light by its lenses, and a leaf has none of its own.
    for (let i = 0; i < ids.length; i += 1) { const f = Math.floor(i / (wide + 1)) / steps; g.attributes.ink.setW(i, 0.6 * Math.exp(-f * 3.2) + 0.95 * Math.exp(-(1 - f) * 2.6)); }
    all.put(g, new THREE.Matrix4().makeRotationY(a), { seed: hash(k * 9.7) });
    // The rib between it and the next, and the lamps at its two ends.
    const b = ribAt(k);
    const rib = cast(99, false);
    const n = lean() ? 3 : 5;
    rib.pipe(Array.from({ length: n + 1 }, (_, i) => { const r = r0 + 0.05 + (r1 - r0 - 0.05) * (i / n); return [0, line(r) - 0.05, r]; }), (u) => 0.03 - 0.012 * u, M.bronze, lean() ? 5 : 8, n * 2);
    all.put(rib.done(false), new THREE.Matrix4().makeRotationY(b), { seed: hash(k * 4.1), lit: 0.5 });
    const lamp = cast(99, false);
    lamp.turned(0, 0, [[0.052, -0.02, M.brass, 0.6], ...(spare ? [] : [[0.052, 0.014, M.brass, 1]]), [0.044, 0.02, M.brass, 1], [0.036, 0.012, M.brass, 0.8]], lean() ? 8 : 14);
    lamp.turned(0, 0, [[0.036, 0.011, lampGlass, 1, 0, 0.036, 0.4], ...(spare ? [] : [[0.024, 0.026, lampGlass, 1, 0, 0.036, 0.4]]), [0, 0.031, lampGlass, 1, 0, 0.036, 0.4]], lean() ? 8 : 14);
    const bulb = lamp.done(false);
    all.put(bulb, frame(polar(b, CROWNED - 0.005, y0 - 0.1), [Math.sin(b), 0, Math.cos(b)], [0, -1, 0]), { seed: hash(k) });
    all.put(bulb, frame(polar(a, inner - 0.035, CANOPY.y - 0.115), [Math.sin(a), 0, Math.cos(a)], [0, -1, 0]).multiply(new THREE.Matrix4().makeScale(0.8, 0.8, 0.8)), { seed: hash(k + 40) });
  }
  // The inner ring, and the collar in three turned steps down to the housing.
  const y = CANOPY.y;
  ring([[inner + 0.05, y - 0.02, M.dull, 0.4], [inner + 0.045, y - 0.09, M.bronze, 0.9], [inner + 0.03, y - 0.112, M.edge, 1], [inner - 0.1, y - 0.112, M.bronze, 1], [inner - 0.11, y - 0.1, M.edge, 0.9], [inner - 0.12, y - 0.075, M.deep, 0.4]], sides);
  ring([[CANOPY.r + 0.01, y - 0.07, M.deep, 0.3], [CANOPY.r - 0.0, y - 0.1, enamel, 0.8], [CANOPY.r - 0.03, y - 0.115, enamel, 1], [CANOPY.r - 0.05, y - 0.115, M.brass, 0.8], [CANOPY.r - 0.055, y - 0.145, enamel, 0.8], [CANOPY.r - 0.085, y - 0.16, enamel, 1], [CANOPY.r - 0.105, y - 0.16, M.brass, 0.8], [CANOPY.r - 0.11, y - 0.185, enamel, 0.8], [0.94, CROWN, enamel, 1]], sides);
  // Over it all, so nothing is seen through between the leaves.
  const c = cast(99, false);
  c.turned(0, 0, [[CROWNED + 0.12, -(y0 + 0.02), M.deep, 0.2], [1.6, -(domeY(1.6) + 0.03), M.deep, 0.2], [CANOPY.r, -(y + 0.02), M.deep, 0.2], [0, -(y + 0.02), M.deep, 0.2]], 48, 0);
  all.put(c.done(false), down, {});
  // The bay's roof stands higher than the dome where the leaves begin: its edge is closed down to them.
  const lip = cast(99, false);
  const n = 24;
  for (let i = 0; i < n; i += 1) {
    const [p, q] = [i, i + 1].map((e) => BAY.a0 + ((BAY.a1 - BAY.a0) * e) / n);
    lip.quad(polar(p, CROWNED + 0.02, y0 - 0.06), polar(q, CROWNED + 0.02, y0 - 0.06), polar(q, CROWNED + 0.02, roofY(CROWNED) + 0.02), polar(p, CROWNED + 0.02, roofY(CROWNED) + 0.02), M.bronze, [0.9, 0.9, 0.4, 0.4]);
  }
  for (const [y, r, m] of [[y0 + 0.02, 0.034, M.brass], [roofY(CROWNED) - 0.05, 0.026, M.copper], [roofY(CROWNED) - 0.12, 0.018, M.iron]]) lip.pipe(Array.from({ length: 17 }, (_, i) => polar(BAY.a0 + ((BAY.a1 - BAY.a0) * i) / 16, CROWNED + 0.03 + r, y)), r, m, lean() ? 5 : 8, lean() ? 16 : 30);
  for (let i = 0; i < 11; i += 1) { const a = BAY.a0 + ((BAY.a1 - BAY.a0) * (i + 0.5)) / 11; const lamp = cast(99, false); lamp.turned(0, 0, [[0.05, 0, M.brass, 0.6], [0.05, 0.02, M.brass, 1], [0.042, 0.026, M.brass, 1], [0.036, 0.016, M.brass, 0.8]], lean() ? 8 : 14); lamp.turned(0, 0, [[0.036, 0.015, lampGlass, 1, 0, 0.036, 0.4], [0.024, 0.03, lampGlass, 1, 0, 0.036, 0.4], [0, 0.035, lampGlass, 1, 0, 0.036, 0.4]], lean() ? 8 : 14); all.put(lamp.done(false), frame(polar(a, CROWNED + 0.02, y0 + 0.13), [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]), { lit: 0.4 }); }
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
  const CLIMBS = [[3, 1, 2.9, 1], [7, -1, 2.1, 2], [13, 1, 3.3, 3], [17, 1, 2.4, 4], [22, -1, 3.0, 5], [0, -1, 2.6, 6], [8, 1, 1.5, 7]];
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
