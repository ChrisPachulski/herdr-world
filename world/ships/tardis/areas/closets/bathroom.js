// The bath house, behind the bathroom's sonic door. A low dark way opens beside a colonnade onto a long
// hall, Roman and Victorian at once: a vault of beaten copper gone green, carried on ribs of the
// ship's coral; a sunken pool of glass mosaic one may wade down into; and up three steps, under a great
// stained window whose evening falls down the whole hall, a porcelain bath on gilt feet. In the
// aisles: a copper boiler with its fire in, a cage of a shower, a washstand and its looking glass,
// towels on hot pipes, seas kept in bottles, and what people have left lying about.
import { THREE, std, basic, canvasTex, FLOOR_UP, FRONT, shadows } from './kit.js';
import { LOBBY } from '../../plan.js';
import { gallifreyan, ring, disc } from '../../kit.js';
import { sheet, turned as lathe, bead as round5, block as eased, moulding, bar as limbOf, plump, crew, thrown, fringe, drawWalnut, hash } from '../../props/bedroom-kit.js';
import { TAU, LOW, PAGE, skin, grey, arch, swept, looking, rosette } from './glazed.js';
import { woolly, cord, cordWool, squarePath } from '../carpets.js';
import { shine, shineOn } from '../../self.js';
import { house, face, silvered, falling, vapour } from './bathhouse.js';
import { seas } from './bathhouse-seas.js';
import { linen } from './bathhouse-linen.js';
import { stock } from '../../books.js';
import { soaps, shaving, papers, seaBox, relief, washRail, sillThings } from './bathhouse-walls.js';
import { draped } from '../pool-trim.js';
import { enamel } from './ward-walls.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// The hall's measures: x across from the door's middle, z in from its leaf, y up from the floor.
const MID = 2.5;                                    // the nave's middle line
const WALL = { left: -2.3, right: 7.3, deep: 0.2, back: -12.2 };   // the walls' faces, the arches in them let in this deep
const COLUMN = { x: [-0.6, 5.6], z: [-3.3, -5.6, -7.9, -10.2], r: 0.21, neck: 3.05, top: 3.62 };
const VAULT = { y: 4.25, r: 2.95 };
const AISLE = 4.05;                                 // the aisles' ceiling
const POOL = { x0: 0.95, x1: 4.05, z0: -4.3, z1: -8.5, water: -0.12, floor: -1 };
const DAIS = { x0: -0.1, x1: 5.1, z: -9.45, y: 0.51 };
const GLASS = { w: 4.5, h: 4.75, sill: 1.75 };
const DADO = 1.35;
const FRIEZE = 1.62;
const BAYS = [4.45, 6.75, 9.05];                    // the middles of the arches in the side walls, from the door
const BATH = { long: 0.94, wide: 0.42, z: -11.22, water: 0.47 };
const STOOD = { sky: '#B8A888', side: '#7A6644', ground: '#46584E', strong: 1.1 };   // and in its water, under its lamps
const DUSK = { sky: '#6E7A6C', side: '#54492F', ground: '#1C2A28' };       // what whoever looks in its glass stands in (self.js)

///////////////
// Drawings
///////////////

// The great window, over its whole width and height, black outside its arch: an evening with two
// suns over a city under glass, and above it, in the tracery's wheel, night coming on.
function drawWindow(pen, w, h) {
  const m = w / GLASS.w;
  const X = (x) => w / 2 + x * m;
  const Y = (y) => h - y * m;
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.lineJoin = 'round';
  const lead = m * 0.0115;
  let made = 0;
  // One pane: its colour streaked and mottled as pot-metal glass is, then its lead.
  const pane = (path, [hue, sat, light], wide = lead) => {
    made += 1;
    const l = light * (0.84 + 0.32 * hash(made * 3.7));
    const g = pen.createLinearGradient(w * hash(made), 0, w * hash(made) + m * 0.4, m * 0.6);
    const dh = (hash(made * 5.1) - 0.5) * 12;
    for (const [t, d] of [[0, 1], [0.35, 1.2], [0.6, 0.84], [1, 1.1]]) g.addColorStop(t, 'hsl(' + (hue + dh) + ',' + sat + '%,' + clamp(l * d, 0, 95) + '%)');
    pen.fillStyle = g;
    pen.beginPath(); path(); pen.fill();
    pen.strokeStyle = '#090605';
    pen.lineWidth = wide;
    pen.stroke();
  };
  const poly = (points, tint, wide) => pane(() => { points.forEach(([x, y]) => pen.lineTo(X(x), Y(y))); pen.closePath(); }, tint, wide);
  pen.save();
  pen.beginPath();
  arch(GLASS.w, GLASS.h, 48).forEach(([x, y]) => pen.lineTo(X(x), Y(y)));
  pen.clip();
  // The sky in rays and rings about the greater sun: white gold, orange, crimson, violet, night.
  { const g = pen.createRadialGradient(X(0.86), Y(1.72), 0, X(0.86), Y(1.72), 4.4 * m); for (const [t, ink] of [[0, '#FFE9B0'], [0.16, '#F08A1E'], [0.3, '#A81E2C'], [0.5, '#5A1E5A'], [0.75, '#241C5A'], [1, '#121A4A']]) g.addColorStop(t, ink); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
  const sun = [0.86, 1.72];
  const rings = [0.3, 0.46, 0.66, 0.9, 1.18, 1.5, 1.86, 2.28, 2.76, 3.3, 3.95, 4.8];
  const inks = [[46, 100, 72], [42, 100, 63], [36, 99, 57], [28, 97, 53], [20, 94, 47], [10, 86, 42], [350, 74, 37], [328, 56, 33], [286, 48, 32], [246, 58, 34], [222, 72, 32]];
  for (let r = 0; r < rings.length - 1; r += 1) {
    const many = 12 + r * 4;
    for (let a = 0; a < many; a += 1) {
      const at = (q, s) => { const t = ((a + q) / many) * TAU + 0.13 * r; const k = rings[r + s] * (1 + 0.03 * Math.sin(t * 5 + (r + s) * 2)); return [sun[0] + Math.cos(t) * k, sun[1] + Math.sin(t) * k]; };
      const p = [at(0, 0), at(0.5, 0), at(1, 0), at(1, 1), at(0.5, 1), at(0, 1)];
      if (p.every(([x, y]) => Math.abs(x) > 2.4 || y < -0.1 || y > 4.9)) continue;
      poly(p, inks[r]);
    }
  }
  pane(() => pen.arc(X(sun[0]), Y(sun[1]), 0.3 * m, 0, TAU), [50, 100, 88]);
  pane(() => pen.arc(X(-1.42), Y(2.05), 0.13 * m, 0, TAU), [48, 100, 88]);
  pane(() => { pen.arc(X(-1.42), Y(2.05), 0.2 * m, 0, TAU); pen.arc(X(-1.42), Y(2.05), 0.135 * m, 0, TAU, true); }, [34, 96, 62]);
  // Clouds: long lenses of rose and cream.
  for (const [x, y, l, t] of [[-1.35, 1.62, 0.62, 0.06], [1.5, 2.3, 0.5, 0.06], [-0.35, 2.32, 0.55, 0.055], [1.62, 1.3, 0.5, 0.05], [-0.5, 1.86, 0.36, 0.04]]) {
    const n = 5;
    const e = (q) => t * Math.sqrt(Math.max(0, 1 - ((q - x) / l) ** 2));
    for (let s = 0; s < n; s += 1) { const q = [0, 0.5, 1].map((v) => x - l + (2 * l * (s + v)) / n); poly(q.map((v) => [v, y + e(v)]).concat(q.reverse().map((v) => [v, y - e(v) * 0.6])), [[350, 62, 66], [20, 84, 76], [330, 48, 58]][s % 3]); }
  }
  // Mountains, three ranges, each darker and nearer.
  const range = (base, high, seed, tint, many) => {
    const top = (x) => base + high * (0.5 + 0.5 * Math.sin(x * 1.9 + seed)) * (0.6 + 0.4 * Math.sin(x * 4.7 + seed * 2)) + 0.05 * Math.sin(x * 13 + seed);
    for (let i = 0; i < many; i += 1) {
      const [x0, x1] = [-2.3 + (4.6 * i) / many, -2.3 + (4.6 * (i + 1)) / many];
      const q = (x0 + x1) / 2 + 0.05 * Math.sin(i * 5);
      poly([[x0, top(x0)], [q, top(q) + 0.05], [q - 0.05, 0.2], [x0, 0.2]], [tint[0], tint[1], tint[2] * 1.35]);
      poly([[q, top(q) + 0.05], [x1, top(x1)], [x1, 0.2], [q - 0.05, 0.2]], tint);
    }
  };
  range(0.92, 0.42, 1.2, [306, 30, 40], 16);
  range(0.72, 0.3, 3.1, [334, 44, 28], 18);
  // The city: tall spires, lit from the sun's side, and the glass over them.
  const [cx, cy] = [-0.32, 0.62];
  for (const [x, t, k] of [[-0.5, 0.36, 0.06], [-0.4, 0.62, 0.06], [-0.29, 0.5, 0.05], [-0.2, 0.86, 0.07], [-0.08, 1.02, 0.07], [0.02, 1.26, 0.085], [0.13, 0.94, 0.07], [0.24, 0.8, 0.065], [0.34, 0.54, 0.055], [0.43, 0.64, 0.055], [0.52, 0.34, 0.05]]) {
    poly([[x - k, 0], [x - k * 0.6, t * 0.62], [x, t], [x, 0]].map(([p, q]) => [cx + p, cy + q]), [18, 88, 42], lead * 0.8);
    poly([[x, 0], [x, t], [x + k * 0.6, t * 0.62], [x + k, 0]].map(([p, q]) => [cx + p, cy + q]), [46, 96, 80], lead * 0.8);
  }
  const shine = pen.createRadialGradient(X(cx + 0.35), Y(cy + 0.9), 0, X(cx), Y(cy + 0.5), 0.95 * m);
  shine.addColorStop(0, 'rgba(255,248,224,0.22)'); shine.addColorStop(0.55, 'rgba(255,220,160,0.02)'); shine.addColorStop(1, 'rgba(180,240,244,0.5)');
  pen.fillStyle = shine;
  pen.beginPath(); pen.arc(X(cx), Y(cy + 0.5), 0.88 * m, 0, TAU); pen.fill();
  pen.strokeStyle = '#090605';
  pen.lineWidth = lead;
  ring(pen, X(cx), Y(cy + 0.5), 0.88 * m);
  pen.lineWidth = lead * 0.7;
  for (const k of [0.3, 0.68]) { pen.beginPath(); pen.ellipse(X(cx), Y(cy + 0.5), k * 0.88 * m, 0.88 * m, 0, 0, TAU); pen.stroke(); }
  for (const k of [0.35, 0.95]) { pen.beginPath(); const half = 0.88 * Math.sqrt(1 - ((k - 0.5) / 0.88) ** 2); pen.moveTo(X(cx - half), Y(cy + k)); pen.quadraticCurveTo(X(cx), Y(cy + k - 0.12), X(cx + half), Y(cy + k)); pen.stroke(); }
  range(0.5, 0.24, 5.4, [350, 62, 22], 20);
  // Red grass in long blades of glass, a path of gold through it, and on the path something small, square and blue.
  for (let row = 0; row < 4; row += 1) for (let i = -1; i < 46; i += 1) {
    const x = -2.28 + (i + 0.5 * (row % 2)) * 0.105;
    const [y0, y1] = [0.52 - row * 0.12, 0.34 - row * 0.12];
    const lean = 0.07 * Math.sin(i * 1.7 + row);
    const road = Math.abs(x - 1.25 - 0.18 * Math.sin(y0 * 9)) < 0.05 + 0.05 * row;
    poly([[x, y1 - 0.08], [x + 0.012 + lean, y0], [x + 0.052 + lean, y0 + 0.07 * hash(i * 3 + row)], [x + 0.105, y1 - 0.08]], road ? [40, 92, 60] : [[6, 84, 42], [354, 80, 33], [18, 90, 47], [340, 70, 30]][(i * 3 + row + 40) % 4], lead * 0.6);
  }
  poly([[1.13, 0.44], [1.13, 0.7], [1.31, 0.7], [1.31, 0.44]], [218, 88, 38], lead * 0.8);
  poly([[1.16, 0.7], [1.22, 0.75], [1.28, 0.7]], [212, 80, 48], lead * 0.6);
  for (const x of [1.155, 1.235]) poly([[x, 0.61], [x, 0.67], [x + 0.05, 0.67], [x + 0.05, 0.61]], [50, 100, 84], lead * 0.35);
  // The trees at either side, dark boughs and leaves of silver.
  for (const s of [-1, 1]) {
    const bough = (x0, y0, a, l, t, deep) => {
      const [x1, y1] = [x0 + Math.cos(a) * l, y0 + Math.sin(a) * l];
      pen.strokeStyle = '#1C0F0A'; pen.lineWidth = t * m; pen.lineCap = 'round';
      pen.beginPath(); pen.moveTo(X(x0), Y(y0)); pen.quadraticCurveTo(X(x0 + Math.cos(a + 0.4) * l * 0.5), Y(y0 + Math.sin(a + 0.4) * l * 0.5), X(x1), Y(y1)); pen.stroke();
      if (deep > 0) for (const d of [-0.6, 0.08, 0.66]) bough(x1, y1, a + d * (0.8 + 0.4 * hash(deep + d * 7 + s)), l * 0.7, t * 0.62, deep - 1);
      if (deep < 3) for (let f = 0; f < 5; f += 1) {
        const q = hash(x1 * 31 + f * 3 + y1 * 7);
        const [lx, ly, la, ls] = [mix(x0, x1, 0.2 + f * 0.2) + 0.05 * Math.cos(f * 2.4), mix(y0, y1, 0.2 + f * 0.2) + 0.05 * Math.sin(f * 2.4), a + (f % 2 ? 0.8 : -0.8) + q * 0.6, 0.085 + 0.05 * q];
        const at = (u, v) => [X(lx + Math.cos(la) * u * ls - Math.sin(la) * v * ls), Y(ly + Math.sin(la) * u * ls + Math.cos(la) * v * ls)];
        pane(() => { pen.moveTo(...at(0, 0)); pen.quadraticCurveTo(...at(0.5, 0.42), ...at(1, 0)); pen.quadraticCurveTo(...at(0.5, -0.42), ...at(0, 0)); }, [[190, 24, 86], [178, 32, 74], [200, 18, 93], [168, 40, 62]][Math.floor(q * 4)], lead * 0.45);
      }
    };
    bough(s * 1.98, 0.05, Math.PI / 2 + s * 0.1, 0.72, 0.085, 3);
  }
  // The wheel: a ring of ruby and gold jewels, blades of deep blue, the round writing in gold, an amber lens.
  const wheel = (x, y, r, blades, jewels, blue) => {
    pane(() => pen.arc(X(x), Y(y), r * m, 0, TAU), [224, 80, 14]);
    const cell = (r0, r1, a0, a1, ink, wide) => pane(() => { pen.arc(X(x), Y(y), r1 * m, a0, a1); pen.arc(X(x), Y(y), r0 * m, a1, a0, true); pen.closePath(); }, ink, wide);
    for (let k = 0; k < jewels; k += 1) cell(r * 0.86, r, (k / jewels) * TAU, ((k + 1) / jewels) * TAU, [[352, 88, 38], [42, 98, 58], [184, 80, 36]][k % 3]);
    for (let k = 0; k < blades; k += 1) { const [a0, a1] = [(k / blades) * TAU, ((k + 1) / blades) * TAU]; cell(r * 0.55, r * 0.86, a0, a1, blue ? [218 + 14 * (k % 2), 86, 34 + 8 * (k % 2)] : [k % 2 ? 266 : 200, 66, 40]); cell(r * 0.26, r * 0.55, a0 + 0.1, a1 + 0.1, blue ? [204, 84, 46] : [40, 92, 58]); }
    pane(() => pen.arc(X(x), Y(y), r * 0.26 * m, 0, TAU), [38, 100, 62]);
    pen.strokeStyle = 'rgba(255,222,130,0.92)';
    pen.lineCap = 'butt';
    for (const [q, a, k] of [[0.46, 0.7, 0.14], [0.5, 2.3, 0.2], [0.62, 3.9, 0.11], [0.44, 5.3, 0.17], [0.68, 1.5, 0.08], [0.7, 4.7, 0.07]]) { pen.lineWidth = m * 0.017 * (r + 0.35); ring(pen, X(x) + Math.cos(a) * r * q * m, Y(y) + Math.sin(a) * r * q * m, r * k * m); }
    pen.lineWidth = m * 0.014; ring(pen, X(x), Y(y), r * 0.72 * m);
    const glow = pen.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * 0.3 * m);
    glow.addColorStop(0, 'rgba(255,250,220,0.95)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    pen.fillStyle = glow; disc(pen, X(x), Y(y), r * 0.3 * m);
  };
  wheel(0, 3.55, 0.93, 18, 30, true);
  for (const s of [-1, 1]) wheel(s * 1.43, 3.02, 0.4, 10, 15, false);
  // The border: small square jewels between two leads.
  const deep = 0.1;
  const [path, inner] = [arch(GLASS.w, GLASS.h, 40), arch(GLASS.w - deep * 2, GLASS.h - deep, 40)];
  for (let i = 0; i < path.length - 1; i += 1) {
    const n = Math.max(1, Math.round(Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) / 0.17));
    for (let j = 0; j < n; j += 1) {
      const at = (p, t) => [mix(p[i][0], p[i + 1][0], t), mix(p[i][1], p[i + 1][1], t)];
      poly([at(path, j / n), at(path, (j + 1) / n), at(inner, (j + 1) / n), at(inner, j / n)], [[184, 86, 34], [352, 82, 38], [184, 80, 42], [44, 96, 56]][(i + j) % 4]);
    }
  }
  for (let i = 0; i < 30; i += 1) poly([[-2.25 + i * 0.15, 0], [-2.1 + i * 0.15, 0], [-2.1 + i * 0.15, deep], [-2.25 + i * 0.15, deep]], [[184, 86, 34], [44, 96, 56], [352, 82, 38]][i % 3]);
  pen.restore();
}

// The band of mosaic: two strands plaited, white and sea green on lapis, a gold round in every eye.
function drawBand(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#17508C'); g.addColorStop(0.5, '#0F3A70'); g.addColorStop(1, '#0B2A56');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  const n = w / 6;
  const strand = (s, x0, x1) => { pen.beginPath(); for (let x = x0; x <= x1 + 0.5; x += n / 16) pen.lineTo(x, h / 2 + s * h * 0.24 * Math.cos((x / n) * Math.PI)); pen.stroke(); };
  pen.lineCap = 'butt';
  for (let k = -1; k < 8; k += 1) for (const s of k % 2 ? [1, -1] : [-1, 1]) {
    for (const [ink, wide] of [['#04101F', 0.24], [s > 0 ? '#EFE8D6' : '#2FA898', 0.15], [s > 0 ? '#B9C6C8' : '#7FD6C4', 0.045]]) { pen.strokeStyle = ink; pen.lineWidth = h * wide; strand(s, (k + 0.02) * n, (k + 0.98) * n); }
  }
  for (let k = 0; k < 7; k += 1) { pen.fillStyle = '#04101F'; disc(pen, k * n, h / 2, h * 0.125); pen.fillStyle = '#D9A234'; disc(pen, k * n, h / 2, h * 0.1); pen.fillStyle = k % 2 ? '#C23A1E' : '#1A5A9A'; disc(pen, k * n, h / 2, h * 0.04); }
  for (const y of [0.05, 0.95]) { pen.fillStyle = '#D0982E'; pen.fillRect(0, h * y - h * 0.05, w, h * 0.1); pen.fillStyle = '#04101F'; pen.fillRect(0, y < 0.5 ? h * 0.1 : h * 0.87, w, h * 0.03); }
}

// The pool's floor and the great round over the way in: the ship's round writing in gold and white on blues.
function drawSeal(pen, w) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#2C9A94'); g.addColorStop(0.55, '#14626E'); g.addColorStop(0.92, '#0C3850'); g.addColorStop(1, '#0C3850');
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; pen.fillStyle = k % 2 ? '#C8922C' : '#E4DCC4'; pen.beginPath(); pen.arc(c, c, w * 0.485, a, a + TAU / 48); pen.arc(c, c, w * 0.45, a + TAU / 48, a, true); pen.fill(); }
  pen.strokeStyle = '#D8A034'; pen.lineWidth = w * 0.017; ring(pen, c, c, w * 0.42);
  pen.strokeStyle = '#F0E8D0'; pen.lineWidth = w * 0.012; ring(pen, c, c, w * 0.385);
  const rounds = [[0.2, -1.2, 0.13], [0.24, 0.35, 0.1], [0.19, 1.75, 0.15], [0.26, 3.1, 0.085], [0.22, 4.2, 0.115], [0, 0, 0.075]];
  for (const [q, a, r] of rounds) {
    const [x, y] = [c + Math.cos(a) * q * w, c + Math.sin(a) * q * w];
    pen.fillStyle = 'rgba(10,44,66,0.75)'; disc(pen, x, y, r * w);
    pen.strokeStyle = '#E0A83A'; pen.lineWidth = w * 0.014; ring(pen, x, y, r * w);
    pen.strokeStyle = '#EFE6CC'; pen.lineWidth = w * 0.009; ring(pen, x, y, r * w * 0.62);
    pen.fillStyle = '#D8501E'; disc(pen, x + r * w * 0.2, y - r * w * 0.1, r * w * 0.2);
    for (let k = 0; k < 3; k += 1) { pen.fillStyle = '#E0A83A'; const b = a + k * 1.9 + 0.6; disc(pen, x + Math.cos(b) * r * w * 0.82, y + Math.sin(b) * r * w * 0.82, w * 0.011); }
  }
  pen.strokeStyle = '#E0A83A'; pen.lineWidth = w * 0.008;
  for (const [a, b, q0, q1] of [[0.2, 1.4, 0.34, 0.1], [2.4, 3.9, 0.36, 0.16], [4.9, 5.6, 0.38, 0.12], [1.1, 2.7, 0.37, 0.2]]) { pen.beginPath(); pen.moveTo(c + Math.cos(a) * q0 * w, c + Math.sin(a) * q0 * w); pen.lineTo(c + Math.cos(b) * q1 * w, c + Math.sin(b) * q1 * w); pen.stroke(); }
}

// Terry cloth: close loops, a woven band across each end in "band".
const towelling = (ground, band) => (pen, w, h, what) => {
  const colour = what === 'colour';
  pen.fillStyle = colour ? ground : grey(0.4);
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 4200; k += 1) { pen.fillStyle = colour ? (k % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(40,20,10,0.14)') : k % 2 ? 'rgba(235,235,235,0.6)' : 'rgba(20,20,20,0.6)'; pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, w / 150, w / 130); }
  for (const y of [0.1, 0.15, 0.85, 0.9]) { pen.fillStyle = colour ? band : grey(0.62); pen.fillRect(0, h * y - h * 0.014, w, h * 0.028); }
};

// The bath mat: deep teal and gold, a round word of home between two smaller, waves about them, and a rule
// along its edge that nobody who uses this bath has ever kept.
function drawMat(pen, w, h) {
  pen.fillStyle = '#2C7480'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = ['#368694', '#246672', '#307C88'][k % 3]; pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, w / 75, w / 150); }
  const gold = '#E6C684', knot = w / 150;
  pen.fillStyle = '#1A5060'; pen.fillRect(0, 0, w, h * 0.2); pen.fillRect(0, h * 0.8, w, h * 0.2);
  // Waves along the far edge, curling over one way.
  pen.strokeStyle = '#BFE0D4'; pen.lineWidth = knot * 1.9; pen.lineCap = 'round';
  for (let k = 0; k < 8; k += 1) { const x = ((k + 0.5) / 8) * w, r = h * 0.056; pen.beginPath(); pen.moveTo(x - w / 16, h * 0.158); pen.quadraticCurveTo(x - r * 1.3, h * 0.15, x - r, h * 0.095); pen.arc(x, h * 0.095, r, Math.PI, Math.PI * 2.45); pen.stroke(); pen.beginPath(); pen.moveTo(x + r, h * 0.13); pen.quadraticCurveTo(x + r * 1.3, h * 0.158, x + w / 16, h * 0.158); pen.stroke(); }
  pen.fillStyle = gold;
  for (const y of [0.2, 0.8]) pen.fillRect(0, h * y - knot * 0.7, w, knot * 1.5);
  // Words of home, with as few strokes as tufts this size can say them in.
  const word = (x, y, r, tone, seed) => { pen.strokeStyle = pen.fillStyle = tone; pen.lineWidth = knot * 2; ring(pen, x, y, r); for (let k = 0; k < 3; k += 1) { const a = seed + k * 2.1, s = r * (0.24 + 0.05 * ((seed + k) % 3)), [p, q] = [x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52]; pen.lineWidth = knot * 1.6; if (k % 3 === 2) disc(pen, p, q, s * 0.6); else ring(pen, p, q, s); pen.beginPath(); pen.moveTo(p + Math.cos(a) * s, q + Math.sin(a) * s); pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); pen.stroke(); } };
  word(w * 0.5, h * 0.5, h * 0.25, gold, 5); word(w * 0.19, h * 0.5, h * 0.185, '#D8A85C', 8); word(w * 0.81, h * 0.5, h * 0.185, '#D8A85C', 3);
  for (const [x, y, r] of [[0.33, 0.3, 0.018], [0.35, 0.7, 0.026], [0.66, 0.29, 0.024], [0.65, 0.72, 0.016], [0.06, 0.36, 0.02], [0.94, 0.62, 0.02]]) { pen.fillStyle = '#BFE0D4'; disc(pen, w * x, h * y, h * r * 1.3); }
  pen.font = '700 ' + h * 0.125 + 'px Georgia, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = gold;
  [...'NO RUNNING'].forEach((ch, k) => pen.fillText(ch, w * (0.5 + (k - 4.5) * 0.074), h * 0.905));
}


// A fern's frond, its leaflets paired along a rib, clear between them.
function drawFrond(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k < 34; k += 1) for (const s of [-1, 1]) {
    const t = k / 34;
    const l = w * 0.47 * Math.sin(Math.PI * (0.12 + 0.86 * t) ** 0.8) ** 0.8;
    const y = h * (0.97 - 0.94 * t);
    pen.fillStyle = 'hsl(' + (96 + 18 * hash(k + s)) + ',46%,' + (22 + 18 * hash(k * 3 + s)) + '%)';
    pen.beginPath(); pen.moveTo(w / 2, y); pen.quadraticCurveTo(w / 2 + s * l * 0.5, y - h * 0.04, w / 2 + s * l, y - h * 0.026); pen.quadraticCurveTo(w / 2 + s * l * 0.5, y + h * 0.01, w / 2, y); pen.fill();
  }
  pen.strokeStyle = '#6A6A30'; pen.lineWidth = w * 0.03;
  pen.beginPath(); pen.moveTo(w / 2, h); pen.lineTo(w / 2, h * 0.03); pen.stroke();
}

// A round dial, "marks" ticks round it and the ship's writing on its face, its hand at "hand".
const drawDial = (marks, hand) => (pen, w) => {
  const g = pen.createRadialGradient(w * 0.42, w * 0.4, 0, w / 2, w / 2, w * 0.56);
  g.addColorStop(0, '#F4EBD2'); g.addColorStop(0.8, '#DCC89C'); g.addColorStop(1, '#8E7040');
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  pen.strokeStyle = '#2A1C10';
  for (let k = 0; k <= marks; k += 1) { const a = 2.4 + (k / marks) * 4.6; pen.lineWidth = w * (k % 5 ? 0.009 : 0.022); pen.beginPath(); pen.moveTo(w / 2 + Math.cos(a) * w * 0.43, w / 2 + Math.sin(a) * w * 0.43); pen.lineTo(w / 2 + Math.cos(a) * w * (k % 5 ? 0.385 : 0.35), w / 2 + Math.sin(a) * w * (k % 5 ? 0.385 : 0.35)); pen.stroke(); if (k % 5 === 0) gallifreyan(pen, w / 2 + Math.cos(a) * w * 0.29, w / 2 + Math.sin(a) * w * 0.29, w * 0.04, '#5A3018', k + 2); }
  pen.strokeStyle = '#9A1A10'; pen.lineWidth = w * 0.022; pen.lineCap = 'round';
  pen.beginPath(); pen.moveTo(w / 2 - Math.cos(hand) * w * 0.1, w / 2 - Math.sin(hand) * w * 0.1); pen.lineTo(w / 2 + Math.cos(hand) * w * 0.33, w / 2 + Math.sin(hand) * w * 0.33); pen.stroke();
  pen.fillStyle = '#7A5A24'; disc(pen, w / 2, w / 2, w * 0.045);
};

///////////////
// Shapes
///////////////

const plane = (w, h, u0 = 0, v0 = 0) => { const p = new THREE.PlaneGeometry(w, h); const uv = p.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, u0 + uv.getX(i) * w, v0 + uv.getY(i) * h); return p; };
const flat = (points, holes = []) => { const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((hole) => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ShapeGeometry(s, 1); };
// Round things, each with the sides its size can show: a bowl or a column many, a tap's stem few.
const least = (v, steps) => (steps.find(([r]) => v < r) ?? steps[steps.length - 1])[1];
const ball = (r, n = 14) => { const k = Math.min(n, least(r, [[0.01, 4], [0.02, 5], [0.03, 7], [0.05, 10], [9, 14]])); return new THREE.SphereGeometry(r, k, Math.max(3, Math.round(k * 0.6))); };
const hoop = (r, thick, n = 28, k = 6, arc = TAU) => new THREE.TorusGeometry(r, thick, Math.min(k, least(thick, [[0.009, 3], [0.0145, 4], [0.03, 5], [9, 7]])), Math.min(n, least(r, [[0.02, 6], [0.04, 8], [0.07, 12], [0.13, 18], [0.3, 28], [9, 48]])), arc);
const post = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, Math.min(n, least(Math.max(a, b), [[0.004, 3], [0.01, 5], [0.03, 8], [9, 28]])), 1, true);
const bead = (r, y, tall, out = tall * 0.6) => (r < 0.05 ? [[r, y], [r + out, y + tall * 0.5], [r, y + tall]] : round5(r, y, tall, out));
const bar = (points, r, segs = 12, sides = 8, how = {}) => {
  const thick = typeof r === 'function' ? Math.max(r(0), r(0.5), r(0.85)) : r;
  return limbOf(points, r, segs < 5 ? segs : Math.max(3, Math.round(segs * 0.5)), Math.min(sides, least(thick, [[0.0082, 3], [0.0126, 4], [0.018, 5], [0.024, 7], [0.05, 9], [9, 14]])), how);
};
function turned(profile, sides = 24, reeds = null) {
  const wide = Math.max(...profile.map(([r]) => r));
  const made = lathe(profile, reeds ? sides : Math.min(sides, least(wide, [[0.015, 5], [0.024, 6], [0.04, 8], [0.065, 10], [0.11, 13], [0.17, 18], [0.3, 24], [9, 34]])), reeds);
  // Where it closes to a point the faces with no width are left out.
  const [p, all, kept] = [made.attributes.position, made.index.array, []];
  const same = (a, b) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-7;
  for (let k = 0; k < all.length; k += 3) if (!same(all[k], all[k + 1]) && !same(all[k + 1], all[k + 2]) && !same(all[k], all[k + 2])) kept.push(all[k], all[k + 1], all[k + 2]);
  made.setIndex(kept);
  return made;
}
// A board, its edges eased where it is thick enough for that to show.
const block = (w, h, d, b, seed) => {
  if (Math.min(w, h, d) >= 0.028) return eased(w, h, d, b, seed);
  const box = new THREE.BoxGeometry(w, h, d);
  const { position: p, normal: n, uv } = box.attributes;
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let k = 0; k < uv.count; k += 1) {               // its grain in metres, along its longest side
    const at = [p.getX(k), p.getY(k), p.getZ(k)];
    const face = Math.abs(n.getX(k)) > 0.5 ? 0 : Math.abs(n.getY(k)) > 0.5 ? 1 : 2;
    const [i, j] = [0, 1, 2].filter((q) => q !== face);
    uv.setXY(k, at[long === i ? j : i] + hash(seed ?? w * 7), at[long === i ? i : j] + hash((seed ?? h * 3) + 0.5));
  }
  return box;
};
// Coral grown along a line: thick where it starts, lumped and flattened, thinning to its end.
function limb(points, r0, r1, segs, sides, seed, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const at = Array.from({ length: segs + 1 }, (_, i) => curve.getPointAt(i / segs));
  return sheet(sides, segs, (u, v) => {
    const i = Math.round(v * segs);
    const a = -u * TAU;
    const r = mix(r0, r1, v) * (1 + flare * (1 - v) ** 5) * (1 + 0.13 * Math.sin(v * 17 + seed) + 0.09 * Math.sin(v * 41 + seed * 2)) * (1 + 0.13 * Math.sin(a * 3 + v * 9 + seed) + 0.07 * Math.sin(a * 5 - v * 15));
    const [n, b, c] = [frames.normals[i], frames.binormals[i], at[i]];
    const [p, q] = [Math.cos(a) * r, Math.sin(a) * r * 0.8];
    return [c.x + p * n.x + q * b.x, c.y + p * n.y + q * b.y, c.z + p * n.z + q * b.z];
  }, (u, v) => [u, v], true);
}

// A pipe run straight from point to point, its corners bent round by "turn".
function bent(points, r, turn = 0.08, sides = least(r, [[0.012, 5], [0.018, 6], [0.023, 8], [9, 12]])) {
  const p = points.map((q) => new THREE.Vector3(...q));
  const line = [p[0]];
  for (let i = 1; i < p.length - 1; i += 1) {
    const [a, b] = [p[i - 1].clone().sub(p[i]), p[i + 1].clone().sub(p[i])];
    const l = Math.min(turn, a.length() * 0.48, b.length() * 0.48);
    a.setLength(l).add(p[i]); b.setLength(l).add(p[i]);
    for (let k = 0; k <= 4; k += 1) { const t = k / 4; line.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p[i], 2 * t * (1 - t)).addScaledVector(b, t * t)); }
  }
  line.push(p[p.length - 1]);
  const way = line.map((q, i) => (line[i + 1] ?? q).clone().sub(line[i - 1] ?? q).normalize());
  let n = new THREE.Vector3(0.31, 0.2, 0.93).cross(way[0]).normalize();
  let far = 0;
  const rings = line.map((q, i) => { n = n.clone().sub(way[i].clone().multiplyScalar(n.dot(way[i]))).normalize(); if (i) far += q.distanceTo(line[i - 1]); return [q, n, way[i].clone().cross(n), far]; });
  return sheet(sides, line.length - 1, (u, v) => { const [q, a, b] = rings[Math.round(v * (line.length - 1))]; const [c, s] = [Math.cos(-u * TAU) * r, Math.sin(-u * TAU) * r]; return [q.x + a.x * c + b.x * s, q.y + a.y * c + b.y * s, q.z + a.z * c + b.z * s]; }, (u, v) => [u * TAU * r, rings[Math.round(v * (line.length - 1))][3]], true);
}
// A towel folded and laid flat, w by d and h thick, its round fold to the front with the crease in it.
const folded = (w, h, d, seed) => sheet(4, 9, (u, v) => {
  const k = Math.round(u * 4);
  const [x, thick] = [[-0.5, 0], [-0.485, 0.92], [0, 1], [0.485, 0.92], [0.5, 0]][k];
  const a = -v * TAU;
  const p = (q, n) => Math.sign(q) * Math.abs(q) ** n;
  const nip = 1 - 0.09 * Math.exp(-((Math.sin(a) / 0.3) ** 2)) * (Math.cos(a) > 0 ? 1 : 0);
  return [x * w, p(Math.sin(a), 0.6) * h * 0.5 * thick + (k === 2 ? -0.004 : 0.003 * Math.sin(seed * 3 + k)), p(Math.cos(a), 0.35) * d * 0.5 * nip + 0.004 * Math.sin(seed * 5 + k * 2)];
}, (u, v) => [v * 0.9 + 0.05, u], true);

// How high the bath's rim stands at x: rolled up at both its ends.
const rimAt = (x) => 0.61 + 0.17 * Math.min(1, Math.abs(x / BATH.long)) ** 2.3;
// The bath's round, d in from its widest.
const oval = (a, d, dx = d) => { const p = (v, n) => Math.sign(v) * Math.abs(v) ** n; return [p(Math.cos(a), 0.86) * (BATH.long - dx), p(Math.sin(a), 0.86) * (BATH.wide - d)]; };

export function build(ctx) {
  const { room, mats } = ctx;
  room.userData.closet = true;

  ///////////////
  // Light
  ///////////////
  const evening = canvasTex(LOW ? 512 : 960, LOW ? 540 : 1013, drawWindow);
  const amber = '#FFB878';
  const light = house(ctx, {
    sky: '#363A46', bounce: '#2A221E',
    lamps: [
      { at: [MID, 4.1, WALL.back + 0.9], color: '#FFA468', power: 1.5, reach: 3.6 },          // the window's own glow
      { at: [-1.55, 0.75, -10.75], color: '#FF6A22', power: 2.4, reach: 1.25 },                // the boiler's fire
      { at: [6.95, 2.35, -6.75], color: '#FFC98A', power: 1.9, reach: 1.3 },                  // over the washstand
      { at: [MID, -0.5, -6.6], color: '#5FE8D4', power: 1.7, reach: 2.0 },                    // under the water
      { at: [MID, 3.5, -5.2], color: '#FFC890', power: 0.42, reach: 3.6 },                    // off the vault's roundels
      { at: [2.2, 2.75, -2.6], color: '#FFC48A', power: 1.3, reach: 1.3 },                     // beside the way in
      { at: [6.2, 2.5, -10.9], color: '#CFE4FF', power: 1.25, reach: 1.35 },                   // over the shower
      ...COLUMN.x.flatMap((x) => BAYS.map((d) => ({ at: [x, 2.72, -d], color: amber, power: 2.1, reach: 1.2 }))),
    ],
    pillars: COLUMN.x.flatMap((x) => COLUMN.z.map((z) => [x, z, COLUMN.r])),
    glass: { map: evening, low: [MID - GLASS.w / 2, GLASS.sill, WALL.back - 0.2], size: [GLASS.w, GLASS.h], way: [0.33, 0.6, -1], sun: 4.6, shine: 1.5, soft: 0.8 },
    pool: { low: [POOL.x0, POOL.z1], high: [POOL.x1, POOL.z0], y: POOL.water, floor: POOL.floor },
    block: [[MID - BATH.long, DAIS.y + 0.1, BATH.z - BATH.wide], [MID + BATH.long, DAIS.y + 0.66, BATH.z + BATH.wide]],
    low: [-2.5, 0, -12.4], high: [7.5, VAULT.y + VAULT.r, -FRONT], middle: [MID, 2.0, -6.9],
  });
  const S = light.shared;

  const metal = (color, rough, dull = '#6A5A44', strong = 0.6, uneven = 0.0008) => light(std(color, { rough, metal: LOW ? 0.4 : 0.95, flat: false, side: THREE.DoubleSide }), 'metal', { ink: dull, grain: [strong, uneven, 0, 0] });
  const plain = (color, rough, how = {}) => light(std(color, { rough, flat: false, ...how }), 'plain');
  const lit = (color, power = 1) => basic(new THREE.Color(color).multiplyScalar(power), { toneMapped: true });
  const band = canvasTex(512, 128, drawBand);
  band.wrapS = band.wrapT = THREE.RepeatWrapping;
  const seal = canvasTex(512, 512, drawSeal);
  const stone = (ink, ink2, ink3, grain) => light(std('#FFFFFF', { flat: false, side: THREE.DoubleSide }), 'marble', { ink, ink2, ink3, grain });
  const beaten = (rough, grain, patina, color = '#EFAE90') => light(std('#FFFFFF', { rough, flat: false, side: THREE.DoubleSide }), 'copper', { ink: color, ink3: patina, grain });
  const m = {
    wall: light(Object.assign(std('#FFFFFF', { flat: false, side: THREE.DoubleSide }), { map: band }), 'wall', { grain: [DADO, FRIEZE, 1.08, 0] }),
    floor: light(std('#FFFFFF', { flat: false }), 'floor'),
    basin: light(Object.assign(std('#FFFFFF', { flat: false, side: THREE.DoubleSide }), { map: seal }), 'mosaic', { ink: '#FFFFFF', ink2: '#1C2A2A', grain: [0.026, 2.7, 2.7, 0] }),
    round: light(Object.assign(std('#FFFFFF', { flat: false }), { map: seal }), 'mosaic', { ink: new THREE.Color(2.2, 2.2, 2.2), ink2: '#2A2018', grain: [0.024, 2.8, 2.8, 0] }),
    band: light(Object.assign(std('#FFFFFF', { flat: false }), { map: band }), 'mosaic', { ink: '#FFFFFF', ink2: '#2A2018', grain: [0.0135, 1.24, 0.31, 0] }),
    white: stone('#E4E0D8', '#CDC8C0', '#74747A', [1.7, 9, 0.12, 0]),
    green: stone('#0B2A20', '#1A4A38', '#9DB8A4', [2.6, 7, 0.08, 0]),
    vault: beaten(0.24, [0.062, (Math.PI * VAULT.r) / 8, 10.2 / 9, 1], [0.665, 0, 0], '#F2A47C'),
    drum: beaten(0.2, [0.04, 0.53, 0.5633, 0.5], [0.74, 0, 0], '#F0A078'),
    copper: beaten(0.2, [0.03, 0, 0, 0.55], [0.86, 0, 0], '#F0A078'),
    coral: light(std('#FFFFFF', { flat: false, emissive: '#2C261E' }), 'coral', { ink: '#EADFC9', ink2: '#B49A74' }),
    pipe: metal('#F0A684', 0.2, '#7A5242', 0.8),
    brass: metal('#EDC87E', 0.17, '#8E7C58', 0.7),
    gilt: metal('#F4CE78', 0.2, '#9A7C48', 0.5),
    old: metal('#C09A62', 0.32, '#6A6A56', 0.8, 0.003),
    iron: metal('#4A4440', 0.42, '#5A3A28', 0.9, 0.004),
    china: light(std('#EFE8DA', { rough: 0.05, flat: false, side: THREE.DoubleSide }), 'glaze', { grain: [0.004, 0.6, 0, 0] }),
    walnut: light(skin(drawWalnut, { size: [256, 256], per: [0.7, 0.7], rough: 0.3, strength: 1.2, bump: 0.5 }), 'plain'),
    linen: plain('#E6DAC4', 0.92, { side: THREE.DoubleSide }),
    glass: light(Object.assign(std('#9CC0B4', { rough: 0.04, flat: false, opacity: 0.22 }), { depthWrite: false }), 'glass'),
    dark: plain('#17120E', 0.6),
    soil: plain('#2A1C12', 0.95),
    sponge: light(std('#FFFFFF', { flat: false }), 'coral', { ink: '#D8A254', ink2: '#A8702C' }),
    glazed: light(std('#0B4A56', { rough: 0.06, flat: false, side: THREE.DoubleSide }), 'glaze', { grain: [0.006, 0.6, 0, 0] }),
  };
  let loops = null;                                   // every towel's pile, drawn once
  const towels = [['#E6D8BE', '#1E6A70'], ['#C07A2C', '#6E2018'], ['#9C2C22', '#ECD0A0'], ['#1C5A60', '#D8A850']].map(([ground, stripe], k, all, cloth = skin(towelling(ground, stripe), { size: [128, 192], relief: [128, 192], per: [1, 1], rough: 0.96, strength: k ? 0 : 1.3, side: THREE.DoubleSide })) => { loops ??= cloth.normalMap; cloth.normalMap = loops; return light(cloth, 'plain'); });
  const leaf = light(Object.assign(std('#4E7A34', { rough: 0.42, flat: false, side: THREE.DoubleSide }), { vertexColors: true }), 'plain');
  const stem = plain('#4A5426', 0.8);

  const pile = crew(room);
  const under = shadows(room);
  // A place of its own for a thing to be put together in: +z away from the wall it stands against.
  const holder = new THREE.Object3D();
  const set = (at, turn = 0) => {
    const base = new THREE.Matrix4().makeRotationY(turn).setPosition(...at);
    return {
      base,
      put(material, geometry, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], tint = null) { holder.position.set(...p); holder.rotation.set(r[0], r[1], r[2], r[3] ?? 'XYZ'); holder.scale.set(...s); holder.updateMatrix(); pile.lay(material, geometry, base.clone().multiply(holder.matrix), tint); },
      lay(material, geometry, matrix, tint) { pile.lay(material, geometry, base.clone().multiply(matrix), tint); },
      to(p) { return new THREE.Vector3(...p).applyMatrix4(base).toArray(); },
    };
  };
  const left = (d, y = 0) => set([-2.5, y, -d], Math.PI / 2);
  const right = (d, y = 0) => set([7.5, y, -d], -Math.PI / 2);
  const doorSide = (x, y = 0) => set([x, y, -2], Math.PI);

  ///////////////
  // The shell
  ///////////////
  // The floor, cut away over the pool and under the steps, and the way in's.
  pile.put(m.floor, flat([[-2.5, 2], [7.5, 2], [7.5, 12.2], [-2.5, 12.2]], [[[POOL.x0, -POOL.z0], [POOL.x0, -POOL.z1], [POOL.x1, -POOL.z1], [POOL.x1, -POOL.z0]], [[0.02, 9.5], [0.02, 12.1], [4.98, 12.1], [4.98, 9.5]]]), [0, FLOOR_UP, 0], [-Math.PI / 2, 0, 0]);
  pile.put(m.floor, plane(2 * LOBBY, 1.5, -LOBBY, FRONT), [0, FLOOR_UP, -1.25], [-Math.PI / 2, 0, 0]);
  pile.put(m.floor, plane(ctx.c.w, FRONT, -ctx.c.w / 2, 0), [0, FLOOR_UP, -FRONT / 2], [-Math.PI / 2, 0, 0]);
  // The throat and the way in: a low barrel of the walls' own tile.
  const { w: dw, t: dt } = ctx.c;
  for (const s of [-1, 1]) {
    pile.put(m.wall, plane(FRONT, dt, 0, 0), [(s * dw) / 2, dt / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
    pile.put(m.wall, plane(1.5, 1.85, 0.5, 0), [s * LOBBY, 0.925, -1.25], [0, (-s * Math.PI) / 2, 0]);
  }
  pile.put(m.wall, plane(dw, FRONT), [0, dt, -FRONT / 2], [Math.PI / 2, 0, 0]);
  const lobby = arch(2 * LOBBY, 1.85 + LOBBY, 20);
  pile.put(m.wall, sheet(24, 1, (u, v) => { const a = Math.PI * u; return [-Math.cos(a) * LOBBY, 1.85 + Math.sin(a) * LOBBY, mix(-2, -FRONT, v)]; }, (u, v) => [u * Math.PI * LOBBY, 2 + v * 1.5]));
  pile.put(m.wall, flat(lobby, [[[-dw / 2, 0.001], [-dw / 2, dt], [dw / 2, dt], [dw / 2, 0.001]]]), [0, 0, -FRONT], [0, Math.PI, 0]);
  // The end walls, up into the vault: the one with the window and the one one comes in by.
  const round = Array.from({ length: 41 }, (_, i) => { const a = (Math.PI * i) / 40; return [MID + Math.cos(a) * VAULT.r, VAULT.y + Math.sin(a) * VAULT.r]; });
  const gable = [[7.5, AISLE], [MID + VAULT.r, AISLE], ...round, [MID - VAULT.r, AISLE], [-2.5, AISLE]];
  const opening = arch(GLASS.w, GLASS.h, 40).map(([x, y]) => [x + MID, y + GLASS.sill]);
  pile.put(m.wall, flat([[-2.5, 0], [7.5, 0], ...gable], [opening]), [0, 0, WALL.back]);
  pile.put(m.wall, flat([[2.5 - 7.5 - 2.5, 0], [-LOBBY, 0], ...lobby.slice(1, -1), [LOBBY, 0], [2.5, 0], ...gable.map(([x, y]) => [-x, y]).reverse()]), [0, 0, -2], [0, Math.PI, 0]);
  // The side walls, each with three arches let into it.
  const [bayW, bayH] = [1.84, 3.25];
  for (const s of [-1, 1]) {
    const mids = BAYS.map((d) => -s * d).sort((a, b) => a - b);
    const [u0, u1] = s < 0 ? [2, 12.2] : [-12.2, -2];
    const face0 = [[u0, 0]];
    for (const c of mids) face0.push(...arch(bayW, bayH, 14).map(([x, y]) => [x + c, y]));
    face0.push([u1, 0], [u1, AISLE], [u0, AISLE]);
    const turn = (-s * Math.PI) / 2;
    const x = s < 0 ? WALL.left : WALL.right;
    pile.put(m.wall, flat(face0), [x, 0, 0], [0, turn, 0]);
    for (const c of mids) {
      pile.put(m.wall, plane(bayW, bayH, c - bayW / 2, 0), [x + s * WALL.deep, bayH / 2, s * c], [0, turn, 0]);
      const line = arch(bayW, bayH, 14).map(([p, q]) => [p + c, q]);
      pile.put(m.white, swept(line, [[0, -WALL.deep], [0, 0.02], [0.06, 0.03], [0.075, 0.04], [0.125, 0]]), [x, 0, 0], [0, turn, 0]);
      // Its keystone, wider and further out at the top.
      const key = block(0.15, 0.4, 0.22, 0.014);
      const kp = key.attributes.position;
      for (let k = 0; k < kp.count; k += 1) kp.setXYZ(k, kp.getX(k) - s * 0.09 * (kp.getY(k) + 0.2), kp.getY(k), kp.getZ(k) * (1 + 0.8 * kp.getY(k)));
      key.computeVertexNormals();
      pile.put(m.white, key, [x, bayH + 0.13, s * c]);
      // A gilt rose on its keystone, and beads that follow the arch.
      pile.put(m.gilt, turned([[0.05, 0], [0.052, 0.006], [0.036, 0.012], [0.032, 0.022], [0.014, 0.03], [0, 0.033]], 18), [x - s * 0.115, bayH + 0.17, s * c], [0, 0, (s * Math.PI) / 2]);
      if (!LOW) for (let k = 0; k <= 44; k += 1) { const a = (Math.PI * k) / 44, r = bayW / 2 + 0.05; pile.put(m.gilt, new THREE.SphereGeometry(0.0125, 5, 3), [x - s * 0.036, bayH - bayW / 2 + Math.sin(a) * r, s * c + Math.cos(a) * r]); }
    }
    // The skirting, the rail over the band and the cornice, between the arches.
    const rail = (section, y, material) => { const cuts = [u0, ...mids.flatMap((c) => [c - bayW / 2 - 0.125, c + bayW / 2 + 0.125]), u1]; for (let k = 0; k < cuts.length; k += 2) pile.put(material, moulding(section, cuts[k + 1] - cuts[k], 0), [x, y, s * (cuts[k] + cuts[k + 1]) / 2], [0, turn, 0]); };
    rail([[0.03, 0], [0.03, 0.13], [0.022, 0.155], [0.012, 0.17], [0.012, 0.185], [0, 0.19]], 0, m.white);
    rail([[0, 0], [0.018, 0.004], [0.03, 0.02], [0.018, 0.036], [0, 0.04]], FRIEZE + 0.075, m.gilt);
    pile.put(m.gilt, moulding([[0, 0], [0.02, 0.01], [0.03, 0.05], [0.07, 0.1], [0.1, 0.12], [0.11, 0.15]], 10.2, 0), [x, AISLE - 0.15, -7.1], [0, turn, 0]);
    // The aisles' ceiling, beaten copper between walnut beams, a roundel over each bay.
    const [cx, cw] = s < 0 ? [-1.675, 1.65] : [6.675, 1.65];
    pile.put(m.vault, plane(cw, 10.2), [cx, AISLE, -7.1], [Math.PI / 2, 0, 0]);
    for (const z of [...COLUMN.z, -2.08, -12.12]) pile.put(m.walnut, new THREE.BoxGeometry(cw, 0.13, 0.16), [cx, AISLE - 0.06, z]);
  }
  for (const [x0, x1] of [[LOBBY + 0.1, 7.3], [-2.3, -LOBBY - 0.1]]) {
    pile.put(m.white, moulding([[0.03, 0], [0.03, 0.13], [0.022, 0.155], [0.012, 0.17], [0.012, 0.185], [0, 0.19]], x1 - x0, 0), [(x0 + x1) / 2, 0, -2], [0, Math.PI, 0]);
    pile.put(m.gilt, moulding([[0, 0], [0.018, 0.004], [0.03, 0.02], [0.018, 0.036], [0, 0.04]], x1 - x0, 0), [(x0 + x1) / 2, FRIEZE + 0.075, -2], [0, Math.PI, 0]);
  }
  pile.put(m.white, swept(lobby, [[0, -0.02], [0, 0.02], [0.02, 0.045], [0.09, 0.05], [0.1, 0.035], [0.13, 0.06], [0.2, 0.05], [0.215, 0]]), [0, 0, -2], [0, Math.PI, 0]);
  pile.put(m.old, swept([[-dw / 2, 0], [-dw / 2, dt], [dw / 2, dt], [dw / 2, 0]], [[-0.005, 0], [-0.005, 0.012], [0.05, 0.016], [0.075, 0.01], [0.08, 0]]), [0, 0, -FRONT], [0, Math.PI, 0]);

  ///////////////
  // The columns, what they carry and the vault
  ///////////////
  const n = LOW ? 18 : 28;
  const shaft = turned(Array.from({ length: 4 }, (_, i) => { const t = i / 3; return [COLUMN.r * (1 - 0.15 * t ** 1.7), mix(0.33, COLUMN.neck, t)]; }), n);
  const foot = turned([[0.27, 0.1], [0.292, 0.142], [0.238, 0.2], [0.256, 0.262], [0.212, 0.335]], 24);
  const collar = turned([[0.18, 2.99], [0.206, 3.012], [0.182, 3.034], [0.222, 3.066], [0.18, 3.1]], 18);
  // The coral takes hold round the neck and opens like a hand to the beam.
  const cup = sheet(18, 4, (u, v) => { const a = -u * TAU; const r = mix(0.18, 0.36, v ** 1.9) * (1 + (0.1 * Math.sin(a * 7 + v * 3) + 0.05 * Math.sin(a * 11 - v * 7)) * (0.3 + v)); return [Math.cos(a) * r, 3.07 + 0.5 * v, Math.sin(a) * r]; }, (u, v) => [u, v], true);
  const vaultAt = (a, r = VAULT.r) => [MID - Math.cos(a) * r, VAULT.y + Math.sin(a) * r];
  COLUMN.x.forEach((x, i) => COLUMN.z.forEach((z, j) => {
    const turn = i * 1.3 + j * 0.9;
    pile.put(m.white, block(0.58, 0.1, 0.58, 0.014), [x, 0.05, z]);
    pile.put(m.white, foot, [x, 0, z]);
    pile.put(m.green, shaft, [x, 0, z]);
    pile.put(m.gilt, collar, [x, 0, z]);
    pile.put(m.coral, cup, [x, 0, z], [0, turn, 0]);
    pile.put(m.white, new THREE.BoxGeometry(0.74, 0.06, 0.74), [x, COLUMN.top - 0.03, z]);
    under.put(x, z, 1.15, 1.15);
    // Up over the beam and round the vault, past its crown, forking on the way.
    const s = i ? -1 : 1;
    const across = (a, r, dz) => { const [p, q] = vaultAt(s > 0 ? a : Math.PI - a, r); return [p, q, z + dz]; };
    const k = i * 4 + j;
    const wob = (q) => 0.16 * (hash(k * 5.3 + q * 2.1) - 0.5);
    pile.put(m.coral, limb([[x + s * 0.2, 3.5, z], [x + s * 0.3, 3.9, z + 0.02], across(0.06, 2.86, 0), across(0.28, 2.88, wob(1)), across(0.62, 2.9, wob(2)), across(1.0, 2.91, wob(3)), across(1.38, 2.92, wob(4) + 0.07), across(1.72, 2.96, 0.16)], 0.185, 0.105, LOW ? 12 : 15, LOW ? 6 : 8, k * 2.3, 0.3));
    for (const side of [-1, 1]) if (!(j === 0 && side > 0) && !(j === 3 && side < 0)) {
      const a0 = 0.26 + 0.22 * hash(k * 3 + side);
      pile.put(m.coral, limb([across(a0, 2.9, 0), across(a0 + 0.12, 2.9, side * 0.16), across(a0 + 0.3, 2.92, side * (0.42 + wob(5))), across(a0 + 0.56, 2.93, side * (0.68 + wob(6))), across(a0 + 0.88, 2.97, side * (0.82 + wob(7)))], 0.115, 0.045, LOW ? 5 : 8, LOW ? 5 : 6, k + side * 4, 0.2));
    }
  }));
  for (const s of [-1, 1]) {
    const x = s < 0 ? COLUMN.x[0] : COLUMN.x[1];
    const nave = [[0, 0], [0, 0.05], [0.022, 0.06], [0.022, 0.1], [0, 0.112], [0, 0.43], [0.018, 0.44], [0.03, 0.47], [0.075, 0.51], [0.11, 0.53], [0.115, 0.6], [0.09, 0.63], [-0.13, 0.63]];
    pile.put(m.white, moulding(nave, 10.2, 0), [x - s * 0.25, COLUMN.top, -7.1], [0, (-s * Math.PI) / 2, 0]);
    pile.put(m.white, moulding(nave.slice(0, 6), 10.2, 0), [x + s * 0.25, COLUMN.top, -7.1], [0, (s * Math.PI) / 2, 0]);
    pile.put(m.white, plane(0.5, 10.2), [x, COLUMN.top, -7.1], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) pile.put(m.band, plane(10.2, 0.31), [x + side * 0.252, COLUMN.top + 0.27, -7.1], [0, (side * Math.PI) / 2, 0]);
    pile.put(m.gilt, bar([[x - s * 0.33, COLUMN.top + 0.62, -2], [x - s * 0.33, COLUMN.top + 0.62, WALL.back]], 0.022, 1, 8));
  }
  // The vault: beaten copper in riveted sheets over brass ribs that run its length.
  const roof = new THREE.Group();
  room.add(roof);
  const over = crew(roof);
  over.put(m.vault, sheet(LOW ? 24 : 40, 1, (u, v) => [...vaultAt(Math.PI * u), mix(WALL.back, -2, v)], (u, v) => [u * Math.PI * VAULT.r, v * 10.2]));
  over.done();
  for (let k = 1; k < 8; k += 1) { const [x, y] = vaultAt((Math.PI * k) / 8, VAULT.r - 0.012); pile.put(m.old, bar([[x, y, -2], [x, y, WALL.back]], k === 4 ? 0.05 : 0.026, 1, 8)); }
  // The ship's roundels, sunk in the sheets; a few have gone out.
  const fins = light(mats.fins.clone(), 'plain');
  const glows = [2.1, 1.0].map((k) => { const lens = mats.lens.clone(); lens.color.multiplyScalar(k); lens.toneMapped = true; return lens; });
  const oneRound = rosette(0.27, 0.05, 11);
  const hem = turned([[0.198, 0.004], [0.208, 0.022], [0.232, 0.026], [0.24, 0]], LOW ? 14 : 24).rotateX(Math.PI / 2);
  const facing = new THREE.Matrix4();
  // Ribs of brass across the vault, sheet to sheet, a turned boss gilded at each crossing, and a bead let in round every sheet.
  const stud = turned([[0.064, 0], [0.062, 0.012], [0.046, 0.022], [0.048, 0.034], [0.024, 0.05], [0, 0.066]], LOW ? 8 : 12).rotateX(Math.PI / 2);
  const laidOn = (a, z, out) => { const [x, y] = vaultAt(a, VAULT.r - out); const v = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0), along = new THREE.Vector3(0, 0, 1); return new THREE.Matrix4().makeBasis(along, v.clone().cross(along), v).setPosition(x, y, z); };
  for (let j = 0; j <= 9; j += 1) {
    const z = clamp(WALL.back + (j * 10.2) / 9, WALL.back + 0.03, -2.03);
    pile.put(m.old, bar(Array.from({ length: 33 }, (_, i) => [...vaultAt((Math.PI * i) / 32, VAULT.r - 0.012), z]), 0.03, LOW ? 20 : 40, 7));
    if (j && j < 9) for (let k = 1; k < 8; k += 1) pile.lay(m.gilt, stud, laidOn((Math.PI * k) / 8, z, 0.03));
  }
  if (!LOW) for (let j = 0; j < 9; j += 1) for (let k = 0; k < 8; k += 1) {
    const [z, a0, wide, high] = [WALL.back + ((j + 0.5) * 10.2) / 9, (Math.PI * (k + 0.5)) / 8, 10.2 / 9 - 0.2, (Math.PI * VAULT.r) / 8 - 0.2];
    for (const [len, u, v, across] of [[wide, 0, high / 2, 0], [wide, 0, -high / 2, 0], [high, wide / 2, 0, 1], [high, -wide / 2, 0, 1]]) pile.lay(m.old, new THREE.CylinderGeometry(0.011, 0.011, len, 5, 1, true).rotateZ(across ? 0 : Math.PI / 2).translate(u, 0, 0), laidOn(a0 - v / VAULT.r * (v ? 1 : 0), z, 0.016));
  }
  const sit = (x, y, z, way, kind) => {
    const v = new THREE.Vector3(...way).normalize();
    const side = Math.abs(v.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(v).normalize();
    facing.makeBasis(side, v.clone().cross(side), v).setPosition(x, y, z);
    pile.lay(fins, oneRound.frame, facing);
    pile.lay(kind === 2 ? m.old : glows[kind], oneRound.lens, facing);
    pile.lay(m.gilt, hem, facing);
  };
  for (let i = 1; i < 7; i += 1) for (let j = 0; j < 9; j += 1) {
    const a = (Math.PI * (i + 0.5)) / 8;
    const [x, y] = vaultAt(a);
    const z = WALL.back + ((j + 0.5) * 10.2) / 9;
    if (COLUMN.z.some((c) => Math.abs(c - z) < 0.2) && i !== 3) continue;
    sit(x, y, z, [Math.cos(a), -Math.sin(a), 0], hash(i * 7.7 + j * 3.1) > 0.8 ? 2 : hash(i * 3.3 + j) > 0.4 ? 1 : 0);
  }
  for (const x of [-1.6, 6.6]) for (const d of [...BAYS, 11.2, 2.7]) sit(x, AISLE, -d, [0, -1, 0], d === 2.7 ? 1 : 0);
  // The great round over the way in, and roundels about it.
  pile.put(m.round, (() => { const c = new THREE.CircleGeometry(1.33, 44); const uv = c.attributes.uv; const p = c.attributes.position; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) + 1.4, p.getY(i) + 1.4); return c; })(), [MID, 5.2, -2.03], [0, Math.PI, 0]);
  pile.put(m.gilt, hoop(1.35, 0.05, 48, 4), [MID, 5.2, -2.03]);
  for (let k = 0; k < 7; k += 1) { const a = Math.PI * (0.02 + 0.96 * (k / 6)); const [x, y] = [MID + Math.cos(a) * 2.2, 4.72 + Math.sin(a) * 2.13]; sit(x, y, -2, [0, 0, -1], k % 3 === 1 ? 1 : 0); }

  ///////////////
  // The great window
  ///////////////
  const pane = Object.assign(std('#060508', { rough: 0.12, flat: false, emissive: '#FFFFFF', ei: 1.55 }), { emissiveMap: evening });
  if (PAGE) { pane.bumpMap = evening; pane.bumpScale = -4; }
  light(pane, 'plain');
  const sheetOf = flat(arch(GLASS.w, GLASS.h, 40));
  { const [uv, p] = [sheetOf.attributes.uv, sheetOf.attributes.position]; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) / GLASS.w + 0.5, p.getY(i) / GLASS.h); }
  const win = set([MID, GLASS.sill, WALL.back]);
  win.put(pane, sheetOf, [0, 0, -0.2]);
  const head = arch(GLASS.w, GLASS.h, 30);
  win.put(m.white, swept(head, [[0, -0.21], [0, 0.01], [0.055, 0.04], [0.08, 0.02], [0.13, 0.07], [0.2, 0.085], [0.24, 0.05], [0.31, 0]]));
  win.put(m.gilt, swept(arch(GLASS.w + 0.17, GLASS.h + 0.085, 26), [[0, 0.02], [0.012, 0.036], [0.026, 0.02]]));
  win.put(m.white, block(GLASS.w + 0.7, 0.07, 0.46, 0.02), [0, -0.035, 0.01]);
  // Its tracery: two mullions, three round-headed lights, a wheel over them and a small one either side.
  const came = [[-0.046, -0.02], [-0.044, 0.03], [-0.014, 0.072], [0.014, 0.072], [0.044, 0.03], [0.046, -0.02]];
  const thin = came.map(([a, b]) => [a * 0.7, b * 0.8]);
  const circle = (x, y, r, k) => Array.from({ length: k }, (_, i) => { const a = -(i / k) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  for (const x of [-0.76, 0.76]) win.put(m.old, swept([[x, 0], [x, 2.55]], came), [0, 0, -0.18]);
  for (const x of [-1.5, 0, 1.5]) win.put(m.old, swept(arch(1.46, 2.68, 14).slice(1, -1).map(([p, q]) => [p + x, q]), thin), [0, 0, -0.18]);
  win.put(m.old, swept(circle(0, 3.55, 0.94, 34), came, true), [0, 0, -0.18]);
  win.put(m.old, swept(circle(0, 3.55, 0.25, 16), thin, true), [0, 0, -0.18]);
  for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU + 0.17; win.put(m.old, bar([[Math.cos(a) * 0.26, 3.55 + Math.sin(a) * 0.26, -0.16], [Math.cos(a) * 0.93, 3.55 + Math.sin(a) * 0.93, -0.16]], 0.014, 1, 6)); }
  for (const s of [-1, 1]) win.put(m.old, swept(circle(s * 1.43, 3.02, 0.41, 20), thin, true), [0, 0, -0.18]);
  for (const y of [0.62, 1.24, 1.86]) win.put(m.iron, bar([[-GLASS.w / 2, y, -0.15], [GLASS.w / 2, y, -0.15]], 0.009, 1, 6));

  ///////////////
  // The pool
  ///////////////
  const [px, pz, pw, pl] = [(POOL.x0 + POOL.x1) / 2, (POOL.z0 + POOL.z1) / 2, POOL.x1 - POOL.x0, POOL.z0 - POOL.z1];
  const tile = (w, h, u, v) => plane(w, h, u, v);
  pile.put(m.basin, tile(pw, pl, -0.2, 0.0), [px, POOL.floor, pz], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) pile.put(m.basin, tile(pl, 1, 0.1, -0.05), [px + (s * pw) / 2, -0.5, pz], [0, (-s * Math.PI) / 2, 0]);
  pile.put(m.basin, tile(pw, 1, 0.05, -0.05), [px, -0.5, POOL.z1]);
  // Down into it, six steps the whole of its width, each with a worn nose and a line of blue stones.
  const down = [];
  for (let k = 0; k <= 5; k += 1) { const [z, y] = [POOL.z0 - k * 0.25, -k / 6]; if (k) down.push([z + 0.012, y]); else down.push([z + 0.05, y]); down.push([z - 0.004, y - 0.003], [z - 0.014, y - 0.02], [z - 0.004, y - 0.036], [z, y - 0.04], [z, y - 1 / 6]); }
  pile.put(m.white, moulding(down, pw, 0), [px, 0, 0]);
  // The coping, one round-nosed course of white stone, its joints cut, a mosaic wave let in behind it.
  const rim = [[POOL.x0, POOL.z0], [POOL.x0, POOL.z1], [POOL.x1, POOL.z1], [POOL.x1, POOL.z0]].map(([x, z]) => [x, -z]);
  pile.put(m.white, swept(rim, [[0.0, -0.075], [-0.02, -0.062], [-0.03, -0.035], [-0.022, -0.008], [0, 0.008], [0.3, 0.01], [0.308, 0.004]], true), [0, FLOOR_UP, 0], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) { pile.put(m.band, plane(pl + 0.98, 0.16, 0, 0.075), [px + s * (pw / 2 + 0.4), FLOOR_UP + 0.003, pz], [-Math.PI / 2, 0, Math.PI / 2]); pile.put(m.band, plane(pw + 0.64, 0.16, 0, 0.075), [px, FLOOR_UP + 0.003, pz + s * (pl / 2 + 0.4)], [-Math.PI / 2, 0, 0]); }
  // Its lamps are the ship's roundels, under the water.
  const wet = mats.lens.clone();
  wet.color.set('#F4FFE8').multiplyScalar(3);
  wet.toneMapped = true;
  const lamp = rosette(0.25, 0.012, 20);
  for (const s of [-1, 1]) for (const z of [-6.05, -7.0, -7.95]) { const at = [px + s * (pw / 2 - 0.001), -0.56, z]; pile.put(fins, lamp.frame, at, [0, (-s * Math.PI) / 2, 0]); pile.put(wet, lamp.lens, at, [0, (-s * Math.PI) / 2, 0]); }
  // A brass rail down either side of the steps.
  for (const s of [-1, 1]) {
    const x = px + s * (pw / 2 - 0.05);
    pile.put(m.brass, bent([[x, 0, -4.02], [x, 0.88, -4.02], [x, 0.88, -4.3], [x, -0.12, -5.7], [x, -1, -5.7]], 0.021, 0.16, 10));
    pile.put(m.brass, turned([[0.055, 0.004], [0.055, 0.012], [0.034, 0.02], [0.026, 0.034]], 20), [x, 0, -4.02]);
  }
  // Three swans' necks in bronze at its head, each pouring.
  const spill = falling(S);
  const falls = [];
  for (const [x, h] of [[1.75, 0.46], [MID, 0.62], [3.25, 0.46]]) {
    const zb = -8.72;
    pile.put(m.white, block(0.3, 0.09, 0.3, 0.016), [x, 0.055, zb]);
    pile.put(m.old, turned([[0.105, 0.1], [0.095, 0.122], [0.07, 0.132], [0.082, 0.165], [0.06, 0.19]], 24), [x, 0, zb]);
    const line = [[x, 0.17, zb], [x, 0.17 + h * 0.34, zb - 0.075], [x, 0.17 + h * 0.78, zb - 0.03], [x, 0.17 + h, zb + 0.1], [x, 0.17 + h * 0.9, zb + 0.215], [x, 0.17 + h * 0.7, zb + 0.262]];
    pile.put(m.old, bar(line, (t) => mix(0.056, 0.03, smooth(Math.min(1, t * 1.5))) + 0.019 * Math.exp(-(((t - 0.88) / 0.075) ** 2)), 28, 11));
    const tip = line[5];
    pile.put(m.gilt, bar([[x, tip[1] + 0.05, tip[2] + 0.0], [x, tip[1] - 0.005, tip[2] + 0.03], [x, tip[1] - 0.05, tip[2] + 0.044]], (t) => 0.026 - 0.008 * t, 5, 10), [0, 0, 0]);
    for (const s of [-1, 1]) pile.put(m.dark, ball(0.0065, 8), [x + s * 0.035, tip[1] + 0.055, tip[2] - 0.018]);
    // Two half-raised wings of bronze about the foot of the neck.
    for (const s of [-1, 1]) for (let f = 0; f < 3; f += 1) pile.put(m.old, sheet(2, 4, (u, v) => [s * (0.05 + 0.021 * f + 0.05 * Math.sin(v * 2.4)) , 0.15 + (0.24 - 0.035 * f) * v, -0.02 + (0.2 - 0.02 * f) * v * v * -1 + (u - 0.5) * 0.09 * Math.sin(Math.PI * (0.15 + 0.8 * v))]), [x, 0, zb]);
    const [y0, z0] = [tip[1] - 0.055, tip[2] + 0.046];
    const [drop, out] = [y0 - POOL.water, 0.13];
    const jet = bar(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [x, y0 - drop * t * t, z0 + out * t]; }), (t) => 0.0135 + 0.007 * t + 0.012 * t ** 6, 12, 8);
    falls.push({ jet, at: [x, z0 + out] });
  }
  // (each jet runs from its lip: its uv go along it)
  for (const { jet } of falls) { const uv = jet.attributes.uv; const p = jet.attributes.position; let [a, b] = [Infinity, -Infinity]; for (let i = 0; i < p.count; i += 1) { a = Math.min(a, p.getY(i)); b = Math.max(b, p.getY(i)); } for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 8, (b - p.getY(i)) / (b - a)); const mesh = new THREE.Mesh(jet, spill); mesh.renderOrder = 3; mesh.userData.unpictured = true; room.add(mesh); }

  // The water's face, mirroring the hall.
  const flatPool = new THREE.Shape([[-pw / 2, -pl / 2], [pw / 2, -pl / 2], [pw / 2, pl / 2], [-pw / 2, pl / 2]].map(([x, y]) => new THREE.Vector2(x, y)));
  let rings = null;
  let mirror = null;
  let water;
  const guarded = (mesh, nested = null) => {
    const was = mesh.onBeforeRender;
    mesh.onBeforeRender = (...all) => { if (nested) nested.value = light.busy ? 1 : 0; if (light.busy) return; light.busy = true; was.apply(mesh, all); light.busy = false; };
  };
  if (PAGE) {
    water = looking(flatPool, [1.6, 1], { px: 896, reach: 16, alone: true });
    const uniforms = face(light, water, STOOD);
    rings = uniforms.rings.value;
    falls.forEach(({ at }, k) => rings[k].set(at[0], at[1], 0.85));
    guarded(water, uniforms.nested);
  } else {
    water = new THREE.Mesh(new THREE.ShapeGeometry(flatPool, 1), light(std('#1C7A72', { rough: 0.05, flat: false, opacity: 0.72 }), 'plain'));
    water.material.depthWrite = false;
    shine(water, { stands: true, normal: [0, 1, 0], ripple: 0.03, flow: true, light: STOOD });
  }
  water.position.set(px, POOL.water, pz);
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = 2;
  water.name = 'bathroom-pool';
  water.userData.unpictured = true;
  room.add(water);

  ///////////////
  // Up the steps
  ///////////////
  const up = [];
  for (let k = 0; k < 3; k += 1) { const [z, y] = [DAIS.z - k * 0.3, k * 0.17]; up.push([z, y], [z, y + 0.13], [z + 0.004, y + 0.134], [z + 0.016, y + 0.15], [z + 0.006, y + 0.167], [z - 0.008, y + 0.17]); }
  up.push([DAIS.z - 0.82, DAIS.y]);
  pile.put(m.white, moulding(up, 4.7, 0), [MID, 0, 0]);
  for (let k = 0; k < 3; k += 1) pile.put(m.band, plane(4.7, 0.09, 0, 0.11), [MID, k * 0.17 + 0.07, DAIS.z - k * 0.3 + 0.002]);
  pile.put(m.floor, plane(DAIS.x1 - DAIS.x0, 12.2 - 10.2, DAIS.x0, 10.2), [MID, DAIS.y + 0.001, -11.2], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    const x = s < 0 ? DAIS.x0 : DAIS.x1;
    pile.put(m.white, moulding([[0.02, 0], [0.02, 0.09], [0, 0.1], [0, 0.42], [0.02, 0.44], [0.035, 0.47], [0.035, 0.505], [0.02, 0.513], [-0.2, 0.513]], 2.5, 0), [x, 0, -10.95], [0, (s * Math.PI) / 2, 0]);
    // The newel: a block of white stone, a copper urn on it and a fern in that.
    const at = [s < 0 ? -0.03 : 5.03, 0, -9.66];
    pile.put(m.white, block(0.42, 0.14, 0.42, 0.016), [at[0], 0.07, at[2]]);
    pile.put(m.white, block(0.34, 0.76, 0.34, 0.012), [at[0], 0.5, at[2]]);
    pile.put(m.white, block(0.42, 0.055, 0.42, 0.018), [at[0], 0.9, at[2]]);
    pile.put(m.copper, turned([[0.095, 0], [0.09, 0.016], [0.038, 0.05], [0.05, 0.078], [0.046, 0.1], [0.12, 0.16], [0.155, 0.235], [0.132, 0.31], [0.176, 0.342], [0.15, 0.348], [0, 0.29]], 18), [at[0], 0.927, at[2]]);
    under.put(at[0], at[2], 0.85, 0.85);
    // The rail on from it to the wall.
    const rx = s < 0 ? 0.0 : 5.0;
    pile.put(m.brass, bar([[rx, 1.36, -9.84], [rx, 1.36, WALL.back]], 0.026, 1, 14));
    pile.put(m.brass, bar([[rx, 0.6, -9.84], [rx, 0.6, WALL.back]], 0.012, 1, 8));
    for (let k = 0; k < 7; k += 1) { pile.put(m.brass, post(0.009, 0.009, 0.76, 5), [rx, 0.98, -10.0 - k * 0.32]); pile.put(m.brass, ball(0.021, 5), [rx, 0.97, -10.0 - k * 0.32]); }
  }

  // The bath: heavy white porcelain, rolled at both ends, a gilt line under its roll, on lions' feet.
  const tub = set([MID, DAIS.y, BATH.z]);
  const cols = LOW ? 28 : 42;
  const shell = (rows, high) => sheet(cols, rows.length - 1, (u, v) => { const [d, y] = rows[Math.round(v * (rows.length - 1))]; const [x, z] = oval(-u * TAU, d, d * 1.45); return [x, high(y, x), z]; }, (u, v) => [u * 4, v], true);
  const wallY = (y, x) => (y < 0.5 ? mix(y * 0.61, y * rimAt(x), y / 0.5) : y * rimAt(x));
  tub.put(m.china, shell([[0.3, 0.215], [0.2, 0.235], [0.13, 0.29], [0.08, 0.39], [0.052, 0.51], [0.034, 0.68], [0.024, 0.86], [0.0, 0.915]], wallY));
  tub.put(m.china, shell(Array.from({ length: 9 }, (_, i) => { const a = -1.0 + (i / 8) * 4.5; return [0.016 - 0.036 * Math.cos(a), 0.036 * Math.sin(a)]; }), (y, x) => rimAt(x) - 0.032 + y));
  tub.put(m.china, shell([[0.05, 0.95], [0.058, 0.82], [0.08, 0.6]], wallY));
  for (const [d, y] of [[0.021, 0.86]]) tub.put(m.gilt, bar(Array.from({ length: 40 }, (_, i) => { const [x, z] = oval((i / 40) * TAU, d, d * 1.45); return [x, wallY(y, x), z]; }), 0.0045, 60, 3, { closed: true }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * 0.55, sz * 0.235];
    tub.put(m.gilt, bar([[x - sx * 0.06, 0.25, z - sz * 0.05], [x + sx * 0.02, 0.215, z + sz * 0.035], [x + sx * 0.055, 0.145, z + sz * 0.08], [x + sx * 0.02, 0.085, z + sz * 0.055], [x + sx * 0.035, 0.055, z + sz * 0.07]], (t) => 0.06 - 0.036 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5), 12, 12));
    tub.put(m.china, ball(0.038, 7), [x + sx * 0.045, 0.038, z + sz * 0.085]);
    const way = Math.atan2(sx * 0.6, sz);
    for (const a of [-0.8, 0, 0.8]) { const [p, q] = [Math.sin(way + a), Math.cos(way + a)]; tub.put(m.gilt, bar([[x + sx * 0.035, 0.08, z + sz * 0.07], [x + sx * 0.045 + p * 0.032, 0.07, z + sz * 0.085 + q * 0.032], [x + sx * 0.045 + p * 0.046, 0.038, z + sz * 0.085 + q * 0.046], [x + sx * 0.045 + p * 0.042, 0.004, z + sz * 0.085 + q * 0.042]], (t) => 0.013 - 0.008 * t, 6, 3)); }
  }
  const shade = shadows(room);                        // the dark under what stands on the dais, laid as high as it is
  shade.put(MID, BATH.z, 2.3, 1.3);
  shade.put(MID, BATH.z, 1.7, 0.85);
  // Its water, and the duck.
  const brew = light(std('#FFFFFF', { rough: 0.03, flat: false }), 'tub', { ink: '#4C9A90', grain: [MID, 0, 0, 0] });
  tub.put(brew, sheet(cols, 1, (u, v) => { const [x, z] = oval(-u * TAU, 0.082, 0.12); return [x * (1 - v), 0, z * (1 - v)]; }, (u, v) => [u, v], true), [0, BATH.water, 0]);
  const duck = new THREE.Group();
  {
    const made = crew(duck);
    const yellow = plain('#F2B010', 0.22);
    const body = new THREE.SphereGeometry(1, 14, 9);
    { const p = body.attributes.position; for (let i = 0; i < p.count; i += 1) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const tail = clamp(-x - 0.35) * 1.4; p.setXYZ(i, x * 0.062, y * (y > 0 ? 0.034 : 0.03) + tail * 0.042 * (y > -0.3 ? 1 : 0), z * 0.043 * (1 - 0.55 * tail)); } body.computeVertexNormals(); }
    made.put(yellow, body, [0, 0.018, 0]);
    made.put(yellow, ball(0.031, 12), [0.034, 0.066, 0]);
    const beak = plain('#D8480E', 0.25);
    for (const s of [-1, 1]) { made.put(yellow, new THREE.SphereGeometry(1, 8, 5), [-0.008, 0.026, s * 0.037], [0, s * 0.2, 0.25], [0.034, 0.018, 0.012]); made.put(m.dark, ball(0.0052, 8), [0.055, 0.074, s * 0.0185]); }
    made.put(beak, new THREE.SphereGeometry(1, 7, 4), [0.066, 0.062, 0], [0, 0, 0.15], [0.017, 0.005, 0.014]);
    made.put(beak, new THREE.SphereGeometry(1, 7, 4), [0.063, 0.057, 0], [0, 0, -0.12], [0.013, 0.004, 0.011]);
    made.done();
  }
  duck.scale.setScalar(1.25);
  room.add(duck);

  // A rack across the bath: a book left open on its face, a glass, a banana, a candle.
  const across = set([MID + 0.4, DAIS.y + rimAt(0.4) + 0.015, BATH.z], 0.05);
  for (const s of [-1, 1]) across.put(m.walnut, block(0.026, 0.02, 0.98, 0.005, s), [s * 0.09, 0, 0]);
  for (let k = 0; k < 10; k += 1) across.put(m.walnut, block(0.2, 0.012, 0.046, 0.004, k), [0, 0.014, (k - 4.5) * 0.068]);
  for (const s of [-1, 1]) across.put(m.brass, bar([[-0.095, 0.01, s * 0.46], [-0.06, 0.05, s * 0.46], [0.06, 0.05, s * 0.46], [0.095, 0.01, s * 0.46]], 0.006, 12, 8));
  const read = stock('bathroom');
  read.one({ frame: across.base, at: [0, 0.0205, 0.18], turn: 0.12, lie: 'face', slope: 0.24, most: 0.19, fits: (book) => book.w < 0.03 });
  read.done(room, { light: (material) => light(material, 'plain'), glow: 0.05 });
  across.put(plain('#E8B41E', 0.42), bar([[-0.075, 0.022, 0.012], [-0.045, 0.02, -0.012], [0, 0.02, -0.022], [0.045, 0.022, -0.012], [0.075, 0.03, 0.014]], (t) => 0.0185 * Math.sin(Math.PI * (0.09 + 0.84 * t)) ** 0.6, 18, 7), [0.01, 0.02, -0.02], [0, 0.5, 0]);
  across.put(m.glass, turned([[0.032, 0], [0.032, 0.004], [0.006, 0.01], [0.0042, 0.02], [0.0042, 0.07], [0.02, 0.082], [0.036, 0.112], [0.038, 0.14], [0.031, 0.17]], 26), [-0.03, 0.021, -0.16]);
  across.put(plain('#6A0E1A', 0.06), turned([[0, 0.084], [0.019, 0.084], [0.034, 0.113], [0.0355, 0.124], [0, 0.124]], 22), [-0.03, 0.021, -0.16]);

  // Candles: on the rack, the sill and the steps. Each a stub run with wax, its flame a small leaf of light.
  const wax = light(std('#F0DEBC', { rough: 0.45, flat: false, emissive: '#A8501A', ei: 0.4 }), 'plain');
  const wicks = [];
  const candle = (to, x, y, z, r, h, k) => {
    to.put(wax, turned([[r * 1.3, 0], [r, h * 0.14], [r * 0.98, h * 0.96], [r * 0.8, h], [0, h * 0.95]], 8), [x, y, z], [0, k, 0]);
    to.put(m.dark, post(0.0011, 0.0011, 0.012, 5), [x, y + h * 0.97, z]);
    wicks.push(to.to([x, y + h * 0.97, z]));
  };
  candle(across, 0.03, 0.021, -0.29, 0.028, 0.095, 1);
  [[-2.1, 0.16, 0.036], [-1.95, 0.28, 0.03], [-1.8, 0.1, 0.038], [1.4, 0.12, 0.034], [1.95, 0.3, 0.031], [2.12, 0.13, 0.038], [-1.42, 0.2, 0.034], [-0.52, 0.13, 0.036], [0.36, 0.24, 0.032], [0.5, 0.11, 0.04], [1.06, 0.34, 0.03]].forEach(([x, h, r], k) => candle(win, x, 0, 0.12 + 0.05 * (k % 2), r, h, k + 2));
  sillThings(win.put, m);
  const steps = set([0, 0, 0]);
  [[0.42, 0.17, -9.62, 0.12], [0.5, 0.34, -9.92, 0.2], [0.38, 0.34, -9.98, 0.09], [4.6, 0.17, -9.6, 0.18], [4.62, 0.34, -9.9, 0.26]].forEach(([x, y, z, h], k) => { steps.put(m.brass, turned([[0.055, 0], [0.057, 0.008], [0, 0.005]], 20), [x, y, z]); candle(steps, x, y + 0.006, z, 0.034, h, k + 11); });

  ///////////////
  // Copper and brass
  ///////////////
  // A four-armed tap handle, a porcelain button in its middle.
  const cross = (to, at, turn = [0, 0, 0], s = 1) => { for (const a of [0, Math.PI / 2]) { to.lay(m.brass, new THREE.CylinderGeometry(0.0085 * s, 0.0085 * s, 0.09 * s, 6, 1).rotateZ(Math.PI / 2), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).multiply(new THREE.Matrix4().makeRotationY(a)).setPosition(...at)); } to.put(m.china, turned([[0.017 * s, 0.002], [0.016 * s, 0.012], [0, 0.016]], 14), at, turn); };
  // A lamp on a wall: a tulip of milk glass on a brass arm.
  const tulip = light(std('#F0D8B0', { rough: 0.2, flat: false, emissive: '#FFB868', ei: 1.5, side: THREE.DoubleSide }), 'plain');
  const tulipOn = (to, x, y) => {
    to.put(m.brass, turned([[0.055, 0], [0.055, 0.01], [0.038, 0.018], [0.014, 0.05]], 24), [x, y, 0], [Math.PI / 2, 0, 0]);
    to.put(m.brass, bar([[x, y, 0.02], [x, y - 0.02, 0.08], [x, y - 0.07, 0.14], [x, y - 0.05, 0.19], [x, y + 0.03, 0.19]], 0.009, 14, 8));
    to.put(m.brass, turned([[0.012, 0], [0.042, 0.03], [0.03, 0.036]], 12), [x, y + 0.02, 0.19]);
    to.put(tulip, lathe([[0.03, 0], [0.066, 0.04], [0.066, 0.08], [0.05, 0.13], [0.075, 0.175]], 18, [0.01, 0.17, 6, 0.1]), [x, y + 0.052, 0.19]);
  };
  // The bath's taps, standing from the floor at its left end.
  const tx = -BATH.long - 0.12;
  for (const s of [-1, 1]) {
    tub.put(m.brass, turned([[0.055, 0], [0.055, 0.012], [0.019, 0.034], [0.0165, 0.3], [0.028, 0.326], [0.0165, 0.352], [0.0165, 0.79], [0.032, 0.83], [0.011, 0.875], [0.011, 0.91]], 18), [tx, 0, s * 0.115]);
    cross(tub, [tx, 0.92, s * 0.115]);
  }
  tub.put(m.brass, bar([[tx, 0.83, -0.115], [tx, 0.83, 0.115]], 0.02, 1, 14));
  tub.put(m.brass, bar([[tx, 0.835, 0], [tx + 0.05, 0.9, 0], [tx + 0.15, 0.93, 0], [tx + 0.235, 0.89, 0], [tx + 0.245, 0.82, 0]], (t) => 0.02 - 0.003 * t, 18, 14));
  tub.put(m.brass, turned([[0.017, 0], [0.024, 0.004], [0.024, 0.018], [0.017, 0.022]], 16), [tx + 0.245, 0.8, 0]);
  const tap = tub.to([tx + 0.245, 0.8, 0]);
  // The boiler, at the left aisle's end: a drum of beaten copper on an iron firebox, its door ajar on the coals.
  const boil = set([-1.72, 0, -11.55], 0.32);
  boil.put(m.iron, turned([[0.5, 0], [0.5, 0.05], [0.46, 0.08], [0.45, 0.62], [0.47, 0.66], [0.5, 0.68], [0.5, 0.74], [0.42, 0.76]], 36));
  boil.put(m.drum, turned([[0.42, 0.74], [0.425, 0.8], [0.425, 2.0], [0.42, 2.06], [0.39, 2.16], [0.32, 2.26], [0.22, 2.335], [0.13, 2.37], [0.12, 2.4], [0.115, 2.6]], 40));
  for (const y of [0.82, 1.36, 1.94]) { boil.put(m.brass, turned([[0.424, y], [0.435, y + 0.006], [0.435, y + 0.048], [0.424, y + 0.054]], 40)); }
  boil.put(m.pipe, bar([[0, 2.55, 0], [0, 3.1, 0], [0, 3.6, 0], [0, AISLE, 0]], 0.115, 4, 24));
  for (const y of [2.6]) boil.put(m.brass, hoop(0.12, 0.014, 26, 7), [0, y, 0], [Math.PI / 2, 0, 0]);
  // The fire: a mouth, coals and flame in it, the door swung back.
  const fire = lit('#FF6A1C', 2.2);
  boil.put(fire, sheet(12, 6, (u, v) => { const a = (u - 0.5) * 0.92; return [Math.sin(a) * 0.4515, 0.2 + 0.3 * v, Math.cos(a) * 0.4515]; }));
  boil.put(m.iron, swept([[-0.2, 0.18], [-0.2, 0.42], [-0.13, 0.52], [0.13, 0.52], [0.2, 0.42], [0.2, 0.18]], [[-0.012, -0.06], [-0.012, 0.045], [0.03, 0.05], [0.045, 0]], true), [0, 0, 0.42]);
  for (let k = 0; k < 6; k += 1) boil.put(m.iron, bar([[-0.16 + k * 0.064, 0.17, 0.455], [-0.16 + k * 0.064, 0.5 - 0.06 * Math.abs(k - 2.5) / 2.5, 0.455]], 0.009, 1, 6));
  for (let k = 0; k < 18; k += 1) boil.put(k % 3 ? m.dark : fire, new THREE.OctahedronGeometry(0.03 + 0.02 * hash(k)), [(hash(k * 3) - 0.5) * 0.34, 0.2 + 0.06 * hash(k * 7), 0.445 + 0.02 * hash(k * 5)], [k, k * 2, 0]);
  const flap = set(boil.to([0.24, 0.35, 0.46]), 0.32 + 1.0);
  flap.put(m.iron, block(0.4, 0.36, 0.03, 0.012), [0.2, 0, 0]);
  flap.put(m.iron, block(0.3, 0.26, 0.02, 0.008), [0.2, 0, 0.02]);
  flap.put(m.brass, bar([[0.33, 0.05, 0.03], [0.34, 0.03, 0.075], [0.34, -0.03, 0.075], [0.33, -0.05, 0.03]], 0.008, 12, 8));
  under.put(-1.72, -11.55, 1.8, 1.8);
  // Its dials, its water glass and its wheel.
  const dials = [[30, 5.6], [20, 4.0], [40, 5.1]].map(([marks, hand]) => { const d = light(std('#FFFFFF', { rough: 0.3, flat: false }), 'plain'); d.map = canvasTex(160, 160, drawDial(marks, hand)); return d; });
  const gauge = (to, at, r, k, turn = [0, 0, 0]) => { to.put(dials[k], new THREE.CircleGeometry(r, 30), at, turn); const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at); const ringOf = hoop(r * 1.03, r * 0.13, 32, 8); to.lay(m.brass, ringOf, tilt); const back = post(r * 1.06, r * 0.8, r * 0.5, 28); back.rotateX(Math.PI / 2).translate(0, 0, -r * 0.27); to.lay(m.brass, back, tilt); };
  gauge(boil, [-0.13, 1.68, 0.445], 0.085, 0, [0, -0.3, 0]);
  gauge(boil, [0.11, 1.62, 0.45], 0.055, 1, [0, 0.25, 0]);
  boil.put(m.glass, post(0.014, 0.014, 0.42, 14), [0.3, 1.15, 0.33]);
  boil.put(plain('#7A1E10', 0.1), post(0.0085, 0.0085, 0.24, 10), [0.3, 1.06, 0.33]);
  for (const y of [0.94, 1.36]) { boil.put(m.brass, block(0.04, 0.035, 0.05, 0.008), [0.3, y, 0.32]); }
  const wheel = (to, at, r, turn = [0, 0, 0]) => { const w = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at); to.lay(m.brass, hoop(r, r * 0.13, 26, 7), w); for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; to.lay(m.brass, bar([[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0]], r * 0.085, 1, 4), w); } to.lay(m.brass, post(r * 0.14, r * 0.2, 0.05, 12).rotateX(Math.PI / 2).translate(0, 0, -0.02), w); };
  wheel(boil, [-0.02, 1.12, 0.48], 0.095);
  // Coal in a scuttle beside it, and a shovel.
  const scut = set([-0.98, 0, -11.75], -0.5);
  scut.put(m.copper, turned([[0.1, 0], [0.13, 0.01], [0.17, 0.12], [0.193, 0.265], [0.155, 0.12], [0, 0.1]], 18), [0, 0, 0], [0.12, 0, 0], [1, 1, 1.25]);
  for (let k = 0; k < 10; k += 1) scut.put(m.dark, new THREE.OctahedronGeometry(0.048 + 0.025 * hash(k * 2)), [(hash(k * 3) - 0.5) * 0.24, 0.2 + 0.04 * hash(k * 5), (hash(k * 7) - 0.5) * 0.3], [k, k * 3, 1]);
  scut.put(m.brass, bar([[-0.18, 0.26, 0], [-0.15, 0.42, 0], [0, 0.48, 0], [0.15, 0.42, 0], [0.18, 0.26, 0]], 0.009, 18, 8));
  under.put(-0.98, -11.75, 0.7, 0.8);
  // Pipes: from the boiler along under the window to the bath and on to the shower, on brackets, a wheel on each.
  const run = (points, r = 0.021) => pile.put(m.pipe, bent(points, r));
  const by = WALL.back + 0.09;
  run([[-1.4, 1.98, -11.6], [-1.0, 1.98, -11.6], [-1.0, 1.98, by], [-1.0, 1.5, by], [6.42, 1.5, by], [6.42, 0.6, by], [6.42, 0.6, -11.84]]);
  run([[-1.4, 0.98, -11.66], [-0.88, 0.98, -11.66], [-0.88, 0.98, by], [-0.88, 1.4, by], [1.36, 1.4, by], [1.36, 0.6, by], [1.36, 0.6, -11.3]], 0.017);
  for (const x of [-0.5, 0.75, 2.0, 3.25, 4.5, 5.45]) { pile.put(m.brass, block(0.05, 0.2, 0.03, 0.006), [x, 1.46, WALL.back + 0.02]); pile.put(m.brass, post(0.029, 0.029, 0.03, 9), [x, 1.5, by], [0, 0, Math.PI / 2]); }
  wheel(steps, [-0.2, 1.5, by + 0.06], 0.055);
  wheel(steps, [5.0, 1.5, by + 0.06], 0.055);

  // The shower, at the right aisle's end: a cage of copper hoops that spray, under a rose as wide as a plate.
  const cage = set([6.62, 0, -11.42], -0.45);
  cage.put(m.china, turned([[0.6, 0], [0.622, 0.02], [0.622, 0.1], [0.6, 0.125], [0.57, 0.12], [0.53, 0.06], [0, 0.04]], 48));
  cage.put(m.brass, new THREE.CircleGeometry(0.05, 20).rotateX(-Math.PI / 2), [0, 0.05, 0]);
  const reach = 2.2;                                  // how far round either side of its back each hoop goes
  const atRing = (a, r = 0.46) => [Math.sin(a + Math.PI) * r, Math.cos(a + Math.PI) * r];
  for (let k = 0; k < 6; k += 1) {
    const y = 0.5 + k * 0.29;
    cage.put(m.pipe, bar(Array.from({ length: 15 }, (_, i) => { const [x, z] = atRing(mix(-reach, reach, i / 14)); return [x, y, z]; }), 0.0155, LOW ? 20 : 34, 8));
  }
  for (const a of [-reach, -0.75, 0.75, reach]) { const [x, z] = atRing(a); cage.put(m.pipe, bar([[x, 0.045, z], [x, 2.12, z]], 0.019, 1, 14)); cage.put(m.brass, turned([[0.045, 0], [0.045, 0.012], [0.026, 0.026], [0.022, 0.05]], 18), [x, 0.12, z]); cage.put(m.brass, turned([[0.02, 0], [0.034, 0.026], [0.012, 0.06], [0, 0.09]], 9), [x, 2.11, z]); }
  { const [x, z] = atRing(0); cage.put(m.pipe, bent([[x, 0.6, z], [x, 2.6, z], [0, 2.6, 0], [0, 2.44, 0]], 0.02, 0.14)); for (const y of [0.98, 1.22]) { cage.put(m.brass, turned([[0.036, 0], [0.04, 0.01], [0.04, 0.05], [0.03, 0.06], [0.014, 0.07], [0.012, 0.1]], 20), [x, y, z], [Math.PI / 2, 0, 0]); cross(cage, [x, y, z + 0.11], [Math.PI / 2, 0, 0], 1.15); } }
  cage.put(m.brass, turned([[0, 0], [0.17, 0], [0.178, 0.008], [0.172, 0.02], [0.08, 0.042], [0.035, 0.07], [0.026, 0.1], [0.03, 0.11], [0.022, 0.12]], 40), [0, 2.34, 0]);
  if (!LOW) for (let k = 0; k < 22; k += 1) { const r = 0.155 * Math.sqrt((k + 0.5) / 22); const a = k * 2.39996; cage.put(m.dark, new THREE.CircleGeometry(0.006, 5).rotateX(Math.PI / 2), [Math.cos(a) * r, 2.339, Math.sin(a) * r]); }
  under.put(6.62, -11.42, 1.75, 1.75);

  // The lanterns between the columns: stars of amber glass, leaded in brass.
  const lanterns = [];
  let halo = null;                                    // the breath of light about a flame
  {
    const amberGlass = light(Object.assign(std('#F0A850', { rough: 0.1, flat: true, opacity: 0.6, side: THREE.DoubleSide, emissive: '#E87A20', ei: 0.95 }), { depthWrite: false }), 'lantern', { ink: '#EDC87E' });
    const r = 0.125;
    const ico = new THREE.IcosahedronGeometry(r, 0).attributes.position;
    const spikes = [];
    const [a, b, c, q] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    for (let f = 0; f < ico.count; f += 3) {
      [a, b, c].forEach((p, i) => p.fromBufferAttribute(ico, f + i));
      q.copy(a).add(b).add(c).normalize().multiplyScalar(r * 1.55);
      for (const [p, s] of [[a, b], [b, c], [c, a]]) { spikes.push(...p.toArray(), ...s.toArray(), ...q.toArray()); }
    }
    const star = new THREE.BufferGeometry();
    star.setAttribute('position', new THREE.Float32BufferAttribute(spikes, 3));
    star.setAttribute('uv', new THREE.Float32BufferAttribute(spikes.slice(0, (spikes.length / 3) * 2).map((_, i) => [1, 0, 0, 1, 0, 0][i % 6]), 2));
    star.setIndex(spikes.map((_, i) => i).slice(0, spikes.length / 3));
    star.computeVertexNormals();
    const bulb = lit('#FFC476', 3);
    const flash = canvasTex(64, 64, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,190,110,0.8)'); g.addColorStop(0.25, 'rgba(255,150,60,0.26)'); g.addColorStop(1, 'rgba(255,120,30,0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
    halo = new THREE.SpriteMaterial({ map: flash, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 });
    for (const x of COLUMN.x) for (const d of BAYS) {
      const one = new THREE.Group();
      one.position.set(x, COLUMN.top, -d);
      const made = crew(one);
      const y = -0.9;
      made.put(m.brass, turned([[0.012, -0.05], [0.05, -0.03], [0.064, 0]], 9));
      made.put(m.brass, bar([[0, -0.04, 0], [0, y + 0.036, 0]], 0.0055, 1, 6));
      made.put(m.brass, turned([[0.016, 0.034], [0.018, 0.06], [0.006, 0.075]], 8), [0, y, 0]);
      made.put(m.brass, turned([[0.03, -0.012], [0.024, 0.006], [0.006, 0.02]], 8), [0, y + r * 1.24, 0]);
      made.put(amberGlass, star, [0, y, 0]);
      made.put(bulb, ball(0.042, 7), [0, y, 0]);
      made.done();
      if (!LOW) { const h = new THREE.Sprite(halo); h.scale.setScalar(1.0); h.position.y = y; h.userData.unpictured = true; one.add(h); }
      room.add(one);
      lanterns.push(one);
    }
  }

  ///////////////
  // The left aisle
  ///////////////
  const fit = (geometry) => { const uv = geometry.attributes.uv; let [a, b] = [0, 0]; for (let i = 0; i < uv.count; i += 1) { a = Math.max(a, uv.getX(i)); b = Math.max(b, uv.getY(i)); } for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / a, uv.getY(i) / b); return geometry; };
  // Towels over hot copper pipes, under three boxes from the sea.
  {
    const at = left(BAYS[0]);
    const z = 0.3;
    for (const s of [-1, 1]) {
      if (s > 0) at.put(m.pipe, bent([[-0.6, 0.02, z], [-0.6, 1.25, z], [0.6, 1.25, z], [0.6, 0.02, z]], 0.021, 0.16, 10));
      at.put(m.brass, turned([[0.055, 0], [0.055, 0.012], [0.034, 0.026], [0.026, 0.05]], 20), [s * 0.6, 0, z]);
    }
    for (const y of [0.24, 0.58, 0.92]) at.put(m.pipe, bar([[-0.6, y, z], [0.6, y, z]], 0.016, 1, 12));
    // Those on the top rail hang clear of the ones below; all gather in slow folds that deepen toward the hem.
    const gathered = (made, y, k) => { const p = made.attributes.position; for (let i = 0; i < p.count; i += 1) { const low = Math.min(1, Math.max(0, (y - 0.05 - p.getY(i)) / 0.4)); p.setZ(i, p.getZ(i) + Math.sign(p.getZ(i)) * low * 0.011 * (1 + Math.sin(p.getX(i) * 31 + k * 1.7) + 0.4 * Math.sin(p.getX(i) * 67 + k))); } made.computeVertexNormals(); return made; };
    const hang = (material, y, x, wide, l0, l1, k, clear = y > 1 ? 0.034 : 0) => at.put(material, fit(gathered(draped([[0.044 + clear, y - l1], [0.04 + clear, y - l1 * 0.5], [0.033 + clear * 0.4, y - 0.06], [0.022, y + 0.014], [0, y + 0.029], [-0.022, y + 0.014], [-0.033, y - 0.03], [-0.037, y - l0 * 0.5], [-0.04, y - l0]], wide, k, LOW), y, k)), [x, 0, z]);
    hang(towels[0], 1.255, 0.25, 0.46, 0.6, 0.74, 1);
    hang(towels[3], 1.255, -0.28, 0.4, 0.5, 0.52, 9);
    hang(towels[1], 0.925, -0.26, 0.44, 0.3, 0.6, 4);
    hang(towels[2], 0.585, 0.24, 0.42, 0.24, 0.4, 7);
    under.put(-2.2, -BAYS[0], 0.75, 1.7);
    [[-0.52, 2.18, -0.025, 0], [0, 2.42, 0, 1], [0.52, 2.18, 0.012, 2]].forEach(([x, y, tilt, kind]) => seaBox(room, at.to([x, y, 0.004]), Math.PI / 2, tilt, kind));
  }
  // Shelves of seas, each in its glass (bathhouse-seas.js), in an arch of walnut.
  {
    const at = left(BAYS[1]);
    const niche = arch(1.5, 2.05, 20);
    at.put(m.walnut, swept(niche, [[-0.03, 0.0], [-0.03, 0.2], [0.02, 0.215], [0.05, 0.2], [0.05, 0]]), [0, 0.95, 0]);
    at.put(m.white, block(1.64, 0.032, 0.3, 0.008, 0.95), [0, 0.95, 0.15]);
    seas(room, [-2.5, 0, -BAYS[1]], Math.PI / 2, S.now, niche, 0.95);
    // A cupboard under them, four drawers proud of its face.
    at.put(m.walnut, block(1.56, 0.8, 0.24, 0.01, 4), [0, 0.52, 0.13]);
    at.put(m.walnut, block(1.6, 0.11, 0.27, 0.014, 5), [0, 0.055, 0.14]);
    for (const x of [-0.38, 0.38]) for (const y of [0.33, 0.71]) { at.put(m.walnut, block(0.68, 0.33, 0.03, 0.012, x + y), [x, y, 0.262]); at.put(m.walnut, block(0.56, 0.21, 0.014, 0.006, x * 3 + y), [x, y, 0.279]); at.put(m.brass, bar([[x - 0.06, y + 0.02, 0.284], [x - 0.05, y - 0.012, 0.31], [x + 0.05, y - 0.012, 0.31], [x + 0.06, y + 0.02, 0.284]], 0.0065, 14, 8)); }
    under.put(-2.3, -BAYS[1], 0.65, 2.0);
  }
  // A marble bench, and what somebody has left on it.
  {
    const at = left(BAYS[2]);
    at.put(m.white, block(1.6, 0.07, 0.44, 0.02), [0, 0.45, 0.25]);
    for (const s of [-1, 1]) { at.put(m.white, block(0.1, 0.33, 0.34, 0.03), [s * 0.58, 0.25, 0.24]); at.put(m.white, block(0.16, 0.09, 0.4, 0.024), [s * 0.58, 0.045, 0.24]); at.put(m.white, bar([[s * 0.58, 0.36, 0.41], [s * 0.58, 0.4, 0.455], [s * 0.58, 0.33, 0.47], [s * 0.58, 0.29, 0.43]], 0.035, 12, 10)); }
    [[0, 0, 0], [3, 0.012, 1], [0, -0.008, 2], [1, 0.006, 3]].forEach(([c, x, k]) => at.put(towels[c], folded(0.46 - 0.012 * k, 0.074, 0.32 - 0.008 * k, k), [-0.5 + x, 0.522 + k * 0.069, 0.24], [0, 0.05 * Math.sin(k * 2), 0]));
    at.put(m.sponge, new THREE.SphereGeometry(1, 12, 8), [0.0, 0.535, 0.27], [0, 0.7, 0.1], [0.1, 0.055, 0.07]);
    // A straw basket of rolled flannels.
    const straw = plain('#A87A3E', 0.85, { side: THREE.DoubleSide });
    at.put(straw, sheet(28, 6, (u, v) => { const a = -u * TAU; const r = mix(0.13, 0.18, v ** 0.7) * (1 + 0.03 * Math.sin(a * 14 + 1.57) * (Math.round(v * 6) % 2 ? 1 : -1)); return [Math.cos(a) * r, 0.2 * v, Math.sin(a) * r]; }, (u, v) => [u, v], true), [0.5, 0.486, 0.24]);
    at.put(straw, hoop(0.18, 0.012, 24, 3), [0.5, 0.688, 0.24], [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 4; k += 1) { const a = k * 2.4; const r = k ? 0.09 : 0; at.put(towels[k % 4], turned([[0.042, 0], [0.042, 0.17], [0.034, 0.182], [0.022, 0.174], [0, 0.18]], 10), [0.5 + Math.cos(a) * r, 0.56 + 0.02 * hash(k), 0.24 + Math.sin(a) * r], [0.1 * Math.sin(a), 0, -0.1 * Math.cos(a)]); }
    soaps(room, [-2.496, 1.28, -BAYS[2]], Math.PI / 2, S.now);
    under.put(-2.25, -BAYS[2], 0.8, 1.9);
  }

  ///////////////
  // The right aisle
  ///////////////
  shaving(room, [7.496, 1.98, -BAYS[0]], -Math.PI / 2, S.now);
  // A rail of brushes and sponges on the wall by the shower.
  { const at = set([5.95, 1.98, WALL.back], 0); washRail(at.put, m, 0.98); }
  // Rounds of glazed clay high over the hooks and between the arches.
  [[1.98, 0], [2.78, 1], [3.58, 2], [4.38, 3]].forEach(([x, kind]) => { const at = doorSide(x, 2.96); relief(at.put, m, kind); });
  for (const [k, z] of [5.6, 7.9].entries()) for (const s of [-1, 1]) { const at = set([s < 0 ? WALL.left : WALL.right, 3.42, -z], (-s * Math.PI) / 2); relief(at.put, m, (k * 2 + (s > 0 ? 1 : 0)) % 4, 0.19); }
  enamel(room, 'bathroom-rules', [5.94, 2.13, -2.004], Math.PI, [0.86, 0.7], ['#EFE8D4', '#0C3A44'], [['BATHERS WILL NOT', 1.1], ['run', 0.8, true], ['dive from the swans', 0.8, true], ['feed the duck', 0.8, true], ['EXTERMINATE', 1.1], ['anybody', 0.8, true]]);
  // Scales to be weighed on, their dial in the ship's own numbers, and a fern on a stand.
  {
    const at = right(BAYS[0]);
    const z = 0.26;
    at.put(m.iron, block(0.44, 0.09, 0.42, 0.02), [0.3, 0.055, z]);
    at.put(m.dark, block(0.34, 0.016, 0.26, 0.006), [0.3, 0.106, z + 0.06]);
    at.put(m.iron, turned([[0.09, 0.09], [0.095, 0.12], [0.06, 0.18], [0.045, 0.26], [0.042, 0.8], [0.05, 1.1], [0.075, 1.2], [0.06, 1.25]], 26), [0.3, 0, z - 0.13]);
    for (const y of [0.3, 1.12]) at.put(m.gilt, turned(bead(0.044, y, 0.04, 0.018), 22), [0.3, 0, z - 0.13]);
    at.put(m.iron, turned([[0.02, -0.07], [0.17, -0.07], [0.215, -0.04], [0.225, 0], [0.215, 0.035], [0.2, 0.045]], 40), [0.3, 1.45, z - 0.12], [Math.PI / 2, 0, 0]);
    at.put(dials[2], new THREE.CircleGeometry(0.195, 44), [0.3, 1.45, z - 0.078]);
    at.put(m.gilt, hoop(0.2, 0.014, 44, 8), [0.3, 1.45, z - 0.076]);
    at.put(m.gilt, turned([[0.03, 0], [0.04, 0.02], [0.02, 0.05], [0.012, 0.08], [0.02, 0.1], [0, 0.13]], 18), [0.3, 1.67, z - 0.12]);
    under.put(7.2, -(BAYS[0] - 0.3), 0.8, 0.8);
    at.put(m.walnut, turned([[0.155, 0], [0.15, 0.024], [0.045, 0.085], [0.06, 0.14], [0.036, 0.18], [0.042, 0.4], [0.03, 0.62], [0.06, 0.7], [0.17, 0.73], [0.165, 0.755]], 26), [-0.42, 0, z]);
    at.put(m.glazed, turned([[0.09, 0], [0.155, 0.09], [0.162, 0.17], [0.146, 0.21], [0.172, 0.235], [0.135, 0.232], [0.13, 0.2]], 32), [-0.42, 0.755, z]);
    at.put(m.soil, new THREE.CircleGeometry(0.14, 12).rotateX(-Math.PI / 2), [-0.42, 0.965, z]);
    under.put(7.2, -(BAYS[0] + 0.42), 0.7, 0.7);
  }
  // The washstand: a slab of green marble on copper legs, two china bowls, and a great looking glass.
  const wash = right(BAYS[1]);
  let glass;
  {
    const z = 0.27;
    wash.put(m.green, block(1.62, 0.05, 0.5, 0.016), [0, 0.8, z - 0.01]);
    wash.put(m.green, block(1.62, 0.12, 0.024, 0.008), [0, 0.885, 0.014]);
    for (const x of [-0.72, 0.72]) for (const q of [0.08, 0.46]) { wash.put(m.pipe, bar([[x, 0.03, q], [x, 0.77, q]], 0.018, 1, 14)); wash.put(m.brass, turned([[0.036, 0], [0.038, 0.012], [0.022, 0.03], [0.022, 0.05]], 18), [x, 0, q]); wash.put(m.brass, turned([[0.02, 0], [0.03, 0.02], [0.034, 0.045]], 18), [x, 0.73, q]); }
    for (const q of [0.08, 0.46]) wash.put(m.pipe, bar([[-0.72, 0.2, q], [0.72, 0.2, q]], 0.012, 1, 10));
    for (const x of [-0.72, 0.72]) wash.put(m.pipe, bar([[x, 0.2, 0.08], [x, 0.2, 0.46]], 0.012, 1, 10));
    for (const s of [-1, 1]) {
      const x = s * 0.4;
      wash.put(m.china, lathe([[0.093, 0], [0.076, 0.02], [0.1, 0.04], [0.16, 0.08], [0.2, 0.135], [0.216, 0.16], [0.19, 0.135], [0.12, 0.062], [0, 0.04]], 54), [x, 0.825, z + 0.02]);
      wash.put(m.brass, turned([[0.02, 0.042], [0.022, 0.046], [0.01, 0.049], [0, 0.048]], 16), [x, 0.825, z + 0.02]);
      wash.put(m.pipe, bent([[x, 0.8, z], [x, 0.52, z], [x + 0.08, 0.52, z], [x + 0.08, 0.64, z], [x + 0.08, 0.64, 0.02]], 0.017, 0.05, 5));
      wash.put(m.brass, bar([[x, 0.82, 0.08], [x, 1.02, 0.08], [x, 1.1, 0.11], [x, 1.11, 0.19], [x, 1.05, 0.215]], (t) => 0.014 - 0.002 * t, 20, 12));
      wash.put(m.brass, turned([[0.03, 0], [0.03, 0.01], [0.018, 0.025], [0.015, 0.04]], 18), [x, 0.825, 0.08]);
      for (const q of [-1, 1]) { wash.put(m.brass, turned([[0.024, 0], [0.024, 0.008], [0.014, 0.018], [0.012, 0.05], [0.019, 0.06], [0.01, 0.075]], 16), [x + q * 0.1, 0.825, 0.08]); cross(wash, [x + q * 0.1, 0.908, 0.08], [0, q * 0.3, 0], 0.85); }
    }
    wash.put(towels[0], fit(thrown([[0.075, 0.832], [0.04, 0.834], [0.004, 0.836], [-0.02, 0.8], [-0.028, 0.62], [-0.032, 0.42]], 0.3, { cols: 11, rows: 13, wave: 0.009, folds: 2, seed: 5, from: 0.45 })), [0.02, 0, z + 0.262], [0, Math.PI / 2, 0]);
    // The looking glass, in a gilt frame gone dark in its hollows.
    const [gw, gh, gy] = [1.2, 1.55, 1.16];
    const headed = arch(gw, gh, LOW ? 14 : 24).map(([x, y]) => [x, y - gh / 2]);
    const shape = new THREE.Shape(headed.map(([x, y]) => new THREE.Vector2(x, y)));
    if (PAGE) { glass = looking(shape, [gw, gh], { px: 640, reach: 4.2, fit: true, light: DUSK }); silvered(light, glass, [gw, gh], 4.2); guarded(glass); } else glass = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), light(std('#98A098', { rough: 0.05, metal: 0.8, flat: false }), 'plain'));
    if (!PAGE) shine(glass, { strong: 0.95, edge: 1, soft: 0, reach: 6, light: DUSK });
    glass.position.set(...wash.to([0, gy + gh / 2, 0.03]));
    glass.rotation.y = -Math.PI / 2;
    glass.name = 'bathroom-mirror';
    room.add(glass);
    wash.put(m.gilt, swept(headed, [[-0.014, 0.004], [-0.012, 0.024], [0.004, 0.034], [0.012, 0.026], [0.022, 0.04], [0.04, 0.05], [0.058, 0.046], [0.068, 0.03], [0.08, 0.034], [0.09, 0]], true), [0, gy + gh / 2, 0.012]);
    for (const s of [-1, 1]) wash.put(m.gilt, bar([[s * 0.06, gy + gh + 0.04, 0.03], [s * 0.2, gy + gh + 0.12, 0.05], [s * 0.3, gy + gh + 0.05, 0.05], [s * 0.24, gy + gh - 0.0, 0.05], [s * 0.2, gy + gh + 0.05, 0.05]], (t) => 0.02 - 0.012 * t, 18, 8));
    const shellY = gy + gh + 0.06;
    wash.put(m.gilt, sheet(18, 2, (u, v) => { const a = Math.PI * u; const r = 0.13 * v * (1 + 0.06 * Math.cos(u * 18 * Math.PI)); return [Math.cos(a) * r, Math.sin(a) * r, 0.03 + 0.045 * Math.sin(v * 2.2) + 0.01 * v * Math.cos(u * 18 * Math.PI)]; }), [0, shellY, 0]);
    // A lamp either side: a tulip of milk glass on a brass arm.
    for (const s of [-1, 1]) tulipOn(wash, s * 0.79, 2.0);
    // Between the bowls: brushes in a mug and a stick of celery with them, a shaving brush, soap, card spectacles.
    wash.put(m.china, turned([[0.03, 0], [0.035, 0.01], [0.034, 0.085], [0.037, 0.09], [0.031, 0.09], [0.029, 0.02], [0, 0.015]], 26), [0.03, 0.825, 0.13]);
    [['#B02A1C', 0.2, 0.1], ['#22588C', -0.25, 0.15]].forEach(([c, a, b], k) => { wash.put(plain(c, 0.3), bar([[0, 0.02, 0], [a * 0.06, 0.1, b * 0.06], [a * 0.13, 0.19, b * 0.13]], 0.0036, 8, 7), [0.03, 0.825, 0.13]); wash.put(m.linen, block(0.009, 0.026, 0.01, 0.003), [0.03 + a * 0.127, 1.022, 0.13 + b * 0.127], [0, k, 0]); });
    const celery = plain('#A8C460', 0.5);
    wash.put(celery, bar([[0, 0.02, 0], [0.004, 0.12, -0.008], [0.016, 0.23, -0.02]], (t) => 0.0085 - 0.003 * t, 10, 7), [0.03, 0.825, 0.13]);
    for (let k = 0; k < 4; k += 1) wash.put(leaf, plump(0.034, 0.006, 0.03, 2, k), [0.046 + 0.016 * Math.cos(k * 2.1), 1.055 + 0.011 * (k % 3), 0.11 + 0.016 * Math.sin(k * 2.1)], [k, k * 1.7, 0.4], [1, 1, 1], new THREE.Color(1.6, 1.8, 0.8));
    wash.put(m.china, lathe([[0.05, 0], [0.062, 0.012], [0.045, 0.01], [0, 0.008]], 22), [-0.08, 0.825, 0.14], [0, 0, 0], [1.2, 1, 0.9]);
    wash.put(plain('#B8C898', 0.35), plump(0.075, 0.03, 0.05, 4, 2), [-0.08, 0.845, 0.14], [0, 0.4, 0]);
    const card = plain('#E4DCC8', 0.8, { side: THREE.DoubleSide });
    for (const [s, c] of [[-1, '#C81616'], [1, '#1A48C8']]) { const e = light(std(c, { rough: 0.15, flat: false, side: THREE.DoubleSide, emissive: c, ei: 0.35 }), 'plain'); wash.put(e, new THREE.PlaneGeometry(0.044, 0.032), [-0.2 + s * 0.031, 0.8285, 0.4], [-Math.PI / 2 + 0.06, 0, 0.3]); wash.put(card, hoop(0.026, 0.0045, 4, 4).rotateZ(Math.PI / 4), [-0.2 + s * 0.031, 0.8285, 0.4], [-Math.PI / 2 + 0.06, 0, 0.3], [1.12, 0.86, 1]); }
    under.put(7.2, -BAYS[1], 0.95, 2.1);
  }
  // The linen cupboard (bathhouse-linen.js).
  let sleeper = null;
  {
    const at = right(BAYS[2]);
    sleeper = linen(room, [7.5, 0, -BAYS[2]], -Math.PI / 2, S.now);
    // A glass jar of sponges on top.
    for (const [x, r, h, k] of [[-0.5, 0.085, 0.27, 1]]) {
      at.put(m.glass, turned([[r * 0.95, 0], [r, 0.008], [r, h * 0.8], [r * 0.8, h * 0.93], [r * 0.82, h]], 28), [x, 2.2, 0.2]);
      at.put(m.brass, turned([[r * 0.86, 0], [r * 0.9, 0.012], [r * 0.4, 0.026], [0.008, 0.034], [0.014, 0.05], [0, 0.062]], 24), [x, 2.2 + h, 0.2]);
      for (let j = 0; j < 3; j += 1) at.put(m.sponge, new THREE.SphereGeometry(r * 0.5, 7, 5), [x + r * 0.35 * Math.cos(j * 2.1), 2.24 + j * r * 0.55, 0.2 + r * 0.35 * Math.sin(j * 2.1)], [j, j * 2, 0]);
    }
    under.put(7.25, -BAYS[2], 0.8, 2.0);
  }

  ///////////////
  // Either side of the way in
  ///////////////
  // The throne in its corner, its cistern high on the wall and its chain.
  {
    const at = doorSide(-1.97);
    at.put(m.walnut, block(0.56, 0.3, 0.22, 0.014, 3), [0, 2.34, 0.13]);
    at.put(m.walnut, block(0.62, 0.032, 0.26, 0.012, 5), [0, 2.505, 0.13]);
    for (const s of [-1, 1]) { at.put(m.walnut, block(0.2, 0.2, 0.014, 0.006, s), [s * 0.145, 2.34, 0.245]); at.put(m.old, bar([[s * 0.2, 1.98, 0], [s * 0.2, 2.02, 0.1], [s * 0.2, 2.1, 0.17], [s * 0.2, 2.18, 0.19]], 0.013, 12, 8)); }
    at.put(m.gilt, turned([[0.06, 0], [0.062, 0.006], [0.05, 0.012], [0.02, 0.008], [0, 0.014]], 26), [0, 2.34, 0.242], [Math.PI / 2, 0, 0]);
    at.put(m.pipe, bent([[0, 2.2, 0.08], [0, 0.37, 0.08], [0, 0.37, 0.22]], 0.025, 0.1));
    for (const y of [0.9, 1.7]) at.put(m.brass, hoop(0.029, 0.007, 18, 6), [0, y, 0.075], [Math.PI / 2, 0, 0]);
    const bowl = [[0.8, 0], [0.76, 0.05], [0.62, 0.1], [0.6, 0.2], [0.74, 0.28], [0.98, 0.365], [0.99, 0.41], [0.76, 0.41], [0.5, 0.26]];
    const pan = (rows, dy = 0) => sheet(LOW ? 20 : 26, rows.length - 1, (u, v) => { const a = -u * TAU; const [d, y] = rows[Math.round(v * (rows.length - 1))]; const c = Math.cos(a); return [Math.sin(a) * -0.185 * d, y + dy, c * (c > 0 ? 0.27 : 0.2) * d]; }, (u, v) => { const [d] = rows[Math.round(v * (rows.length - 1))]; return [Math.sin(-u * TAU) * 0.19 * d, Math.cos(-u * TAU) * 0.25 * d]; }, true);
    at.put(m.china, pan(bowl), [0, 0, 0.42]);
    at.put(m.walnut, pan([[1.04, 0], [1.05, 0.02], [1.0, 0.03], [0.72, 0.028], [0.68, 0]]), [0, 0.412, 0.42]);
    at.put(m.walnut, pan([[0.02, 0.012], [1.03, 0.01], [1.04, -0.01], [0.02, -0.012]]), [0, 0.68, 0.2], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.92]);
    at.put(m.brass, bar([[0.26, 2.2, 0.17], [0.26, 1.34, 0.17]], 0.0032, 1, 5));
    at.put(m.china, turned([[0.004, 0], [0.018, 0.015], [0.023, 0.05], [0.013, 0.085], [0.016, 0.1], [0, 0.11]], 18), [0.26, 1.23, 0.17]);
    at.put(m.brass, bar([[-0.28, 0.78, 0.0], [-0.28, 0.78, 0.09]], 0.008, 1, 8));
    at.put(m.linen, turned([[0.016, -0.05], [0.055, -0.05], [0.055, 0.05], [0.016, 0.05]], 22), [-0.28, 0.78, 0.09], [0, 0, Math.PI / 2]);
    // A maker's plate on it, brackets to its pipe, a brass stand of spare rolls, and a rack of things to read.
    enamel(room, 'bathroom-maker', at.to([0, 2.44, 0.247]), Math.PI, [0.2, 0.062], ['#1E3A6A', '#EFE6CC'], [['THUNDERER', 1.1], ['patent, regretted', 0.8, true]]);
    at.put(m.brass, turned([[0.07, 0], [0.072, 0.008], [0.02, 0.018], [0.009, 0.03], [0.009, 0.62], [0.02, 0.635], [0, 0.66]], 20), [-0.42, 0, 0.14]);
    papers(room, [WALL.left + 0.004, 0.84, -2.98], Math.PI / 2);
    for (let k = 0; k < 4; k += 1) at.put(m.linen, turned([[0.018, 0], [0.055, 0], [0.057, 0.006], [0.057, 0.094], [0.055, 0.1], [0.018, 0.1]], 24), [-0.42 + 0.004 * (k % 2), 0.03 + k * 0.103, 0.14]);
    under.put(-1.97, -2.4, 0.8, 1.0);
  }
  for (const x of [1.62, 5.1]) { const at = doorSide(x); tulipOn(at, 0, 2.28); }
  // On the other side: hooks with a dressing gown, something orange in its pocket, a very long scarf, a
  // fez; a stool below with a towel dropped on it.
  {
    const at = doorSide(3.1);
    at.put(m.walnut, block(1.5, 0.12, 0.03, 0.01, 9), [0, 1.9, 0.016]);
    const hook = (x) => { at.put(m.brass, turned([[0.026, 0], [0.026, 0.006], [0.01, 0.014]], 18), [x, 1.9, 0.03], [Math.PI / 2, 0, 0]); at.put(m.brass, bar([[x, 1.9, 0.04], [x, 1.865, 0.08], [x, 1.875, 0.12], [x, 1.915, 0.128]], 0.007, 14, 9)); at.put(m.brass, ball(0.011, 10), [x, 1.92, 0.128]); };
    const hooks = [-0.55, -0.18, 0.18, 0.55];
    hooks.forEach(hook);
    const robe = light(skin((pen, w, h, what) => { pen.fillStyle = what === 'colour' ? '#22356A' : grey(0.5); pen.fillRect(0, 0, w, h); for (let k = 0; k < 900; k += 1) { pen.fillStyle = k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)'; pen.fillRect(hash(k * 1.7) * w, hash(k * 3.1) * h, 1.5, 7); } if (what !== 'colour') return; for (let k = 0; k < 8; k += 1) { pen.fillStyle = k % 2 ? 'rgba(170,50,40,0.75)' : 'rgba(214,188,130,0.6)'; pen.fillRect((k + 0.3) * (w / 8), 0, w * (k % 2 ? 0.02 : 0.008), h); } }, { size: [160, 160], per: [0.44, 0.44], rough: 0.92, strength: 1.2, side: THREE.DoubleSide }), 'plain');
    const gown = (u, v) => { const w = mix(0.045, 0.215, smooth(clamp(v * 6.5))) + 0.055 * v; const a = (u - 0.5) * 2; const f = Math.sin(a * 9 + 0.7 * Math.sin(v * 3)) * 0.026 * clamp(v * 2) + 0.009 * Math.sin(a * 23 + v * 4); return [a * w, 1.87 - 1.3 * v - 0.05 * a * a * clamp(1 - v * 4), 0.05 + 0.08 * Math.sqrt(Math.max(0, 1 - a * a)) * clamp(0.4 + v * 2) + f]; };
    const X = hooks[1];
    at.put(robe, sheet(LOW ? 20 : 28, LOW ? 7 : 8, gown, (u, v) => [u * 0.8, v * 1.3]), [X, 0, 0]);
    for (const s of [-1, 1]) at.put(robe, sheet(9, 7, (u, v) => { const a = u * TAU; const r = (0.058 + 0.016 * v + 0.009 * Math.sin(u * 19 + v * 6)) * Math.sqrt(clamp(v * 9 + 0.02)); return [s * (0.135 + 0.15 * v ** 0.6) + Math.cos(a) * r, 1.725 - 0.7 * v - 0.03 * Math.cos(a) * s, 0.11 + 0.03 * v + Math.sin(a) * r * 0.75]; }, (u, v) => [u * 0.4, v * 0.62]), [X, 0, 0]);
    at.put(robe, sheet(2, 12, (u, v) => { const a = v * 2 - 1; const w = 0.05 - 0.012 * Math.abs(a); return [a * 0.1 + (u - 0.5) * w * (a < 0 ? -1 : 1), 1.85 - 0.8 * Math.abs(a) ** 1.2 + 0.02 * u, 0.155 + 0.012 * Math.sin(u * Math.PI) + 0.02 * Math.abs(a)]; }, (u, v) => [u * 0.1, v * 1.4]), [X, 0, 0]);
    at.put(robe, block(0.14, 0.14, 0.014, 0.006), [X + 0.13, 1.04, 0.168], [0, 0.12, 0.04]);
    at.put(plain('#EE7410', 0.42), ball(0.036, 18), [X + 0.13, 1.125, 0.162], [0, 0, 0], [1, 0.9, 1]);
    at.put(stem, post(0.004, 0.003, 0.008, 6), [X + 0.13, 1.16, 0.162]);
    const knit = light(skin((pen, w, h, what) => { const inks = ['#7A2A22', '#B8863A', '#5A4632', '#8A8A78', '#6A2A4A', '#A85A24', '#3E4A34', '#C8A878']; let y = 0; for (let k = 0; y < h; k += 1) { const t = h * (0.02 + 0.05 * hash(k * 3.3)); if (what === 'colour') { pen.fillStyle = inks[Math.floor(hash(k * 7.7) * 8)]; pen.fillRect(0, y, w, t + 1); } y += t; } if (what === 'height') { pen.fillStyle = grey(0.5); pen.fillRect(0, 0, w, h); } for (let x = 0; x < w; x += w / 16) { pen.fillStyle = what === 'colour' ? 'rgba(0,0,0,0.2)' : grey(0.15); pen.fillRect(x, 0, w / 48, h); } for (let q = 0; q < h; q += h / 200) { pen.fillStyle = what === 'colour' ? 'rgba(0,0,0,0.12)' : 'rgba(40,40,40,0.5)'; pen.fillRect(0, q, w, h / 500); } }, { size: [64, 768], relief: [32, 384], per: [1, 1], rough: 0.95, strength: 1.5, side: THREE.DoubleSide }), 'plain');
    const K = hooks[2] + 0.02;
    at.put(knit, sheet(4, LOW ? 20 : 30, (u, v) => { const t = v * 2 - 1; const s = Math.sign(t) || 1; const d = Math.abs(t); const l = t < 0 ? 1.45 : 1.98; const y = d < 0.05 ? 1.905 - 0.02 * (d / 0.05) ** 2 : 1.885 - l * ((d - 0.05) / 0.95); const w = 0.055 + 0.075 * smooth(clamp(d * 3)); return [s * 0.06 * smooth(clamp(d * 6)) + (u - 0.5) * w + 0.012 * Math.sin(d * 6), Math.max(0.03 + 0.012 * u, y), 0.115 + 0.022 * Math.sin((u - 0.5) * 7 + d * 5) + 0.012 * s + (y < 0.03 ? (0.03 - y) * 0.9 : 0)]; }, (u, v) => [u, v]), [K, 0, 0]);
    at.put(knit, fringe([K - 0.12, 0.44, 0.105], [K, 0.44, 0.105], 0.1, 10, 1));
    const fez = plain('#8E1414', 0.85);
    at.put(fez, lathe([[0.092, 0], [0.09, 0.01], [0.07, 0.1], [0.066, 0.108], [0, 0.112]], 22), [hooks[3], 1.85, 0.12], [1.15, 0, 0.1]);
    at.put(m.dark, bar([[hooks[3], 1.9, 0.225], [hooks[3] + 0.05, 1.86, 0.24], [hooks[3] + 0.08, 1.76, 0.2], [hooks[3] + 0.085, 1.7, 0.19]], (t) => 0.003 + 0.006 * smooth(clamp((t - 0.6) * 3)), 14, 6));
    const st = doorSide(4.35);
    for (const a of [0.5, 2.07, 3.64, 5.21]) st.put(m.walnut, bar([[Math.sin(a) * 0.12, 0.44, 0.3 + Math.cos(a) * 0.12], [Math.sin(a) * 0.15, 0.22, 0.3 + Math.cos(a) * 0.15], [Math.sin(a) * 0.17, 0, 0.3 + Math.cos(a) * 0.17]], (t) => 0.02 - 0.006 * t, 5, 6));
    st.put(m.walnut, turned([[0, 0.43], [0.17, 0.43], [0.185, 0.44], [0.19, 0.456], [0.18, 0.47], [0, 0.474]], 36), [0, 0, 0.3]);
    st.put(towels[2], sheet(LOW ? 10 : 15, LOW ? 10 : 13, (u, v) => { const [x, z] = [(u - 0.5) * 0.62, (v - 0.5) * 0.44]; const r = Math.hypot(x, z * 1.1); const over0 = Math.max(0, r - 0.17); const y = 0.488 + 0.018 * Math.sin(x * 21 + z * 9) * Math.sin(z * 25 - x * 7) - Math.min(0.4, over0 * 1.9 + over0 * over0 * 3); const k = r > 0.19 ? 0.19 / r + 0.18 * (1 - 0.19 / r) : 1; return [x * k + 0.012 * Math.sin(v * 17) * (over0 > 0 ? 1 : 0), y, 0.3 + z * k + 0.012 * Math.sin(u * 19) * (over0 > 0 ? 1 : 0)]; }, (u, v) => [u, v]));
    under.put(4.35, -2.3, 0.75, 0.75);
    // Left under them: slippers, a crab's pail and its spade.
    for (const s of [-1, 1]) { at.put(m.glazed, sheet(12, 7, (u, v) => { const a = u * Math.PI; const r = 0.044 * (1 - 0.3 * v * v); return [Math.cos(a) * r, 0.014 + Math.sin(a) * 0.052 * Math.sqrt(Math.max(0, 1 - v ** 3)), 0.02 + v * 0.12]; }), [-0.5 + s * 0.056, 0, 0.13], [0, 0.16 * s, 0]); at.put(m.dark, block(0.088, 0.014, 0.26, 0.006), [-0.5 + s * 0.056, 0.009, 0.14], [0, 0.16 * s, 0]); at.put(m.sponge, new THREE.SphereGeometry(0.02, 9, 6), [-0.5 + s * 0.056 + s * 0.012, 0.07, 0.225]); }
    at.put(m.pipe, turned([[0, 0.004], [0.075, 0.004], [0.08, 0.012], [0.1, 0.15], [0.106, 0.154], [0.1, 0.158], [0.094, 0.15], [0.074, 0.014], [0, 0.012]], 30), [0.52, 0, 0.16]);
    at.put(m.brass, bar([[0.42, 0.15, 0.16], [0.45, 0.235, 0.18], [0.52, 0.262, 0.19], [0.59, 0.235, 0.18], [0.62, 0.15, 0.16]], 0.0045, 22, 6));
    at.put(m.walnut, bar([[0.6, 0.02, 0.2], [0.68, 0.32, 0.06]], 0.0085, 1, 8)); at.put(m.brass, block(0.066, 0.085, 0.006, 0.003), [0.588, 0.035, 0.208], [0.25, 0, 0.25]);
    under.put(3.1, -2.1, 1.5, 0.4);
  }
  // A thick mat before the bath, tufted in cotton, soft enough to lose a foot in: a round figure, the sea round it.
  const cotton = std('#FFFFFF', { rough: 0.97, flat: false });
  cotton.map = canvasTex(LOW ? 300 : 600, LOW ? 156 : 312, drawMat);
  const mat = light(woolly(cotton, { size: [1.2, 0.624], tall: 0.02, cell: 0.008, bald: 0, plush: 1, nap: 0.1, by: 'bath', wear: 'thin += 0.8 * max(smoothstep(0.075, 0.035, length((rug - vec2(-0.13, 0.02)) * vec2(1.0, 0.42))), smoothstep(0.075, 0.035, length((rug - vec2(0.1, -0.03)) * vec2(1.0, 0.42))));' }), 'plain');
  const lies = [MID - 0.1, DAIS.y, -10.47], turn = [0, 0.05, 0];
  pile.put(mat, sheet(LOW ? 10 : 20, LOW ? 6 : 12, (u, v) => { const [a, b] = [u - 0.5, 0.5 - v]; const e = Math.min(1, Math.min(0.5 - Math.abs(a), (0.5 - Math.abs(b)) * 0.55) * 34); const q = Math.hypot(Math.max(0, Math.abs(a) - 0.466) / 0.034, Math.max(0, Math.abs(b) - 0.435) / 0.065), into = q > 1 ? 1 / q : 1, sa = Math.abs(a) > 0.466 && Math.abs(b) > 0.435 ? Math.sign(a) * (0.466 + (Math.abs(a) - 0.466) * into) : a, sb = Math.abs(a) > 0.466 && Math.abs(b) > 0.435 ? Math.sign(b) * (0.435 + (Math.abs(b) - 0.435) * into) : b; return [sa * 1.2, 0.007 + 0.021 * Math.sqrt(Math.max(0, e)) + 0.003 * Math.sin(a * 17) * Math.sin(b * 9 + a * 6), sb * 0.62]; }, (u, v) => [u, v]), lies, turn);
  pile.put(light(cordWool(['#246672']), 'plain'), cord(squarePath(0.604, 0.314, 0.04), 0.012, 0.014), lies, turn);
  under.put(MID - 0.1, -10.47, 1.5, 0.95);

  ///////////////
  // Green things
  ///////////////
  const frond = light(Object.assign(std('#FFFFFF', { rough: 0.5, flat: false, side: THREE.DoubleSide }), { alphaTest: 0.4, map: canvasTex(128, 256, drawFrond) }), 'plain');
  const fern = (at, many, size, seed) => { for (let k = 0; k < many; k += 1) { const a = (k / many) * TAU * 2.4 + hash(k * 3 + seed); const l = size * (0.7 + 0.5 * hash(k * 5 + seed)); const rise = 0.5 + 0.8 * hash(k * 7 + seed); pile.put(frond, sheet(2, LOW ? 4 : 6, (u, v) => { const r = l * (v * 0.95 - 0.12 * v * v); return [(u - 0.5) * l * 0.34, l * (rise * v - (0.75 + 0.4 * rise) * v * v) + Math.abs(u - 0.5) * -0.05, r]; }, (u, v) => [u, v]), at, [0, a, 0]); } };
  for (const s of [-1, 1]) fern([s < 0 ? -0.03 : 5.03, 1.2, -9.66], LOW ? 11 : 15, 0.38, s + 3);
  fern([7.24, 0.96, -(BAYS[0] + 0.42)], LOW ? 10 : 14, 0.4, 8);
  // A tree fern by the way in to the right aisle, in a tub of beaten copper.
  const treeAt = [6.92, 0, -2.45];
  pile.put(m.copper, turned([[0.26, 0], [0.24, 0.04], [0.295, 0.32], [0.315, 0.42], [0.338, 0.45], [0.29, 0.455], [0, 0.4]], 28), treeAt);
  pile.put(light(std('#FFFFFF', { flat: false }), 'coral', { ink: '#5A4028', ink2: '#2A1C10' }), limb([[treeAt[0], 0.36, treeAt[2]], [treeAt[0] + 0.03, 0.8, treeAt[2] - 0.02], [treeAt[0] - 0.03, 1.5, treeAt[2] + 0.02], [treeAt[0] + 0.01, 2.36, treeAt[2]]], 0.1, 0.075, 12, 9, 3, 0.4));
  for (let k = 0; k < (LOW ? 11 : 15); k += 1) {
    const a = k * 2.39996; const l = 1.0 + 0.35 * hash(k * 5); const rise = k > 11 ? 1.5 : 0.95 + 0.3 * hash(k * 3);
    pile.put(frond, sheet(2, LOW ? 6 : 9, (u, v) => { const r = l * (v * 0.92 - 0.14 * v * v) * (k > 11 ? 0.6 : 1); return [(u - 0.5) * l * 0.36, l * (rise * v - (0.46 + 0.5 * rise) * v * v) + Math.abs(u - 0.5) * -0.12, r]; }, (u, v) => [u, v]), [treeAt[0] + 0.01, 2.34, treeAt[2]], [0, a, 0]);
  }
  under.put(treeAt[0], treeAt[2], 1.3, 1.3);

  ///////////////
  // Steam, and the drip
  ///////////////
  const steam = PAGE ? vapour(S) : null;
  if (steam) [[1.6, POOL.water, -5.9, 1.7, 1.9], [3.3, POOL.water, -7.2, 1.9, 2.2], [2.3, POOL.water, -8.0, 1.6, 1.7], [MID - 0.4, DAIS.y + BATH.water, BATH.z, 0.9, 1.3], [MID + 0.1, DAIS.y + BATH.water, BATH.z - 0.1, 0.8, 1.1], [6.6, 0.4, -11.4, 1.1, 1.9]].forEach(([x, y, z, w, h], k) => {
    const wisp = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    { const p = wisp.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, k + 1); }
    const mesh = new THREE.Mesh(wisp, steam);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mesh.userData.unpictured = true;
    mesh.name = 'bathroom-steam';
    room.add(mesh);
  });
  const drop = new THREE.Mesh(ball(0.0065, 8), m.china);
  room.add(drop);

  pile.done();
  under.done();
  shade.done();
  shineOn(room, brew, { stands: true, level: DAIS.y + BATH.water, reach: 3, px: 256, ripple: 0.02, flow: true, light: STOOD });   // and whoever stands over the bath
  room.children[room.children.length - 1].position.y = DAIS.y;
  const flames = new THREE.InstancedMesh(turned([[0, 0], [0.0085, 0.014], [0.0068, 0.032], [0, 0.066]], 10), lit('#FFB648', 5), wicks.length);
  flames.frustumCulled = false;
  if (halo) for (const [x, y, z] of wicks) { const h = new THREE.Sprite(halo); h.scale.setScalar(0.42); h.position.set(x, y + 0.03, z); h.userData.unpictured = true; room.add(h); }
  room.add(flames);
  if (PAGE) { roof.children[0].frustumCulled = false; roof.children[0].onBeforeRender = (renderer, scene) => light.picture(renderer, scene, room); }

  const spot = new THREE.Object3D();
  const tints = light.lamps.map((c) => c.clone());
  const wader = new THREE.Vector3();
  let [was, stir] = [null, 0];
  const idle = (t, drive = {}) => {
    S.now.value = t;
    sleeper?.(t);
    // The duck rides the water and comes slowly about.
    const drift = t * 0.11;
    duck.position.set(MID - 0.28 + 0.09 * Math.sin(drift * 1.7), DAIS.y + BATH.water - 0.004 + 0.004 * Math.sin(t * 1.4), BATH.z + 0.1 + 0.05 * Math.cos(drift));
    duck.rotation.set(0.05 * Math.sin(t * 1.1), -1.1 + 0.7 * Math.sin(drift), 0.05 * Math.sin(t * 1.4 + 1));
    wicks.forEach(([x, y, z], k) => {
      spot.position.set(x, y, z);
      spot.rotation.set(0.07 * Math.sin(t * 3.1 + k), 0, 0.08 * Math.sin(t * 2.3 + k * 2));
      spot.scale.set(1, 1 + 0.1 * Math.sin(t * 11 + k * 3) + 0.07 * Math.sin(t * 17.3 + k * 5), 1);
      spot.updateMatrix();
      flames.setMatrixAt(k, spot.matrix);
    });
    flames.instanceMatrix.needsUpdate = true;
    lanterns.forEach((one, k) => one.rotation.set(0.014 * Math.sin(t * 0.7 + k), 0.4 * Math.sin(t * 0.11 + k * 2), 0.016 * Math.sin(t * 0.53 + k * 1.7)));
    // A cloud goes over the suns now and then; the fire and the lanterns breathe.
    const day = 0.92 + 0.08 * Math.sin(t * 0.23) * Math.sin(t * 0.13 + 1);
    pane.emissiveIntensity = 1.55 * day;
    S.sunPower.value.x = 4.6 * day * day;
    light.lamps[0].copy(tints[0]).multiplyScalar(day);
    light.lamps[1].copy(tints[1]).multiplyScalar(0.86 + 0.14 * Math.sin(t * 7.1) * Math.sin(t * 4.3 + 1) + 0.06 * Math.sin(t * 13.7));
    // Whoever wades in it stirs the water, more as they move.
    if (rings) {
      rings[3].z = 0;
      if (drive.feet) {
        wader.set(drive.feet.x, drive.feet.y ?? 0, drive.feet.z).applyMatrix4(ctx.toRoom);
        const moved = was ? Math.hypot(wader.x - was[0], wader.z - was[1]) : 0;
        was = [wader.x, wader.z];
        stir = Math.min(1, stir * 0.96 + moved * 6);
        if (wader.x > POOL.x0 && wader.x < POOL.x1 && wader.z < POOL.z0 - 0.1 && wader.z > POOL.z1) rings[3].set(wader.x, wader.z, 0.12 + 0.5 * stir);
      }
    }
    // One drop from the bath's tap at a time.
    const fall = (t % 3.4) / 3.4;
    const g = clamp((fall - 0.8) / 0.07);
    const foot0 = DAIS.y + BATH.water;
    drop.visible = g < 1;
    drop.position.set(tap[0], tap[1] - 0.004 - (tap[1] - foot0) * g * g, tap[2]);
    drop.scale.setScalar(0.3 + 0.7 * clamp(fall * 1.25));
  };
  idle(0);
  return { idle };
}
