// The boots and shoes of the boot cupboard, well over a thousand of them, in sixteen makes. One list
// holds every shoe; the few nearest the eye are drawn in full, laces and all, those behind them
// plainer, and the many far up the racks as small upright pictures that take the light as the real
// ones do. sort() shares the places out again as one walks. A make's shape is one function (skin),
// which its geometry at every distance and its laces are all worked out from.
import { THREE, canvasTex, scatter } from './kit.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';

///////////////
// The makes
///////////////

// A foot's rings up from the welt: [height, front, back, half width, where it is widest].
const foot = (long = 1, wide = 1, toe = 1) => [
  [0, 0.212 * long, -0.078, 0.047 * wide, 0.088], [0.02, 0.218 * long, -0.084, 0.0515 * wide, 0.088], [0.044 * toe, 0.204 * long, -0.084, 0.0505 * wide, 0.08],
  [0.064 * toe, 0.166 * long, -0.08, 0.047 * wide, 0.062], [0.084 * toe, 0.126, -0.077, 0.0435 * wide, 0.04], [0.108, 0.09, -0.072, 0.0415 * wide, 0.014],
];
const low = (long, wide, toe = 1) => [...foot(long, wide, toe).slice(0, 4), [0.078 * toe, 0.112, -0.076, 0.043 * wide, 0.03], [0.092, 0.07, -0.078, 0.039 * wide, 0]];
// heel its height, thick the sole's, point how sharp the toe, fold how much the shaft wrinkles, rim how
// far its top dips at the sides, lace the rows it is laced between and how often, strap the rows its straps go round.
export const MAKES = {
  riding: { rows: [...foot(1.02, 0.96), [0.15, 0.062, -0.066, 0.041, 0], [0.23, 0.059, -0.068, 0.046, 0], [0.32, 0.064, -0.077, 0.056, 0], [0.4, 0.063, -0.076, 0.058, 0], [0.455, 0.063, -0.074, 0.058, 0]], heel: 0.024, thick: 0.008, fold: 0.03, rim: 0.018, dyes: ['#1E1613', '#2C1B11', '#4E2C17', '#171416'], sole: '#2A1C12', inside: '#8A5C34', gloss: 0.8 },
  welly: { rows: [...foot(1.02, 1.1, 1.06), [0.15, 0.072, -0.072, 0.05, 0], [0.22, 0.068, -0.072, 0.053, 0], [0.3, 0.07, -0.077, 0.06, 0], [0.375, 0.073, -0.08, 0.063, 0]], heel: 0.018, thick: 0.014, fold: 0.035, rim: 0, dyes: ['#3A5630', '#34507A', '#962A20', '#C8962A', '#262A2E', '#4E3A2C', '#3A5630'], sole: '#4A4032', inside: '#B8A88A', gloss: 0.62 },
  army: { rows: [...foot(1.03, 1.06, 1.12), [0.15, 0.066, -0.068, 0.043, 0], [0.2, 0.063, -0.067, 0.047, 0], [0.245, 0.062, -0.068, 0.05, 0]], heel: 0.024, thick: 0.016, fold: 0.045, rim: 0.01, lace: [3.5, 7.75, 7], dyes: ['#25201C', '#3C2718', '#4C3A27', '#1C1A1A'], sole: '#1E1712', inside: '#6E5236', gloss: 0.6 },
  walking: { rows: [...foot(1.02, 1.1, 1.14), [0.14, 0.07, -0.07, 0.048, 0], [0.175, 0.068, -0.07, 0.054, 0]], heel: 0.016, thick: 0.022, fold: 0.05, rim: 0.008, lace: [3.4, 6.7, 6], dyes: ['#8E5226', '#73401F', '#AA743E', '#5E4C32'], sole: '#2A2420', inside: '#7A5A3C', gloss: 0.35 },
  chelsea: { rows: [...foot(1.02, 0.95, 0.95), [0.14, 0.064, -0.068, 0.041, 0], [0.178, 0.064, -0.07, 0.046, 0]], heel: 0.024, thick: 0.009, fold: 0.03, rim: -0.012, dyes: ['#5E2D1A', '#261C18', '#7E4C2A', '#3A2418'], sole: '#22170F', inside: '#A07448', gloss: 0.72 },
  brogue: { rows: low(1.03, 0.98), heel: 0.02, thick: 0.009, fold: 0.03, rim: 0.012, lace: [3.5, 4.9, 4], dyes: ['#8E4C22', '#5C2716', '#2A1A15', '#B47E44'], sole: '#3A2416', inside: '#B08A5A', gloss: 0.78 },
  canvas: { rows: [...foot(1, 0.95, 0.96), [0.14, 0.064, -0.066, 0.041, 0], [0.172, 0.063, -0.066, 0.044, 0]], heel: 0, thick: 0.02, fold: 0.05, rim: 0.004, lace: [3.2, 6.8, 7], rubber: true, dyes: ['#EADFC6', '#801F32', '#2B446E', '#2C2B2C', '#BC782E', '#EADFC6'], sole: '#EDE4D2', inside: '#C8BCA4', gloss: 0.12 },
  cowboy: { rows: [...foot(1.1, 0.92, 0.95), [0.15, 0.064, -0.066, 0.043, 0], [0.23, 0.064, -0.071, 0.053, 0], [0.33, 0.069, -0.079, 0.064, 0]], heel: 0.042, thick: 0.007, point: 0.4, fold: 0.04, rim: 0.034, dyes: ['#8E3E1F', '#C38E4E', '#3E271A', '#6A2A1C'], sole: '#4A2A16', inside: '#C09A66', gloss: 0.6 },
  button: { rows: [...foot(0.96, 0.84, 0.95), [0.15, 0.057, -0.061, 0.035, 0], [0.21, 0.056, -0.063, 0.042, 0], [0.25, 0.058, -0.066, 0.046, 0]], heel: 0.05, thick: 0.006, point: 0.3, fold: 0.03, rim: -0.01, dyes: ['#601D2D', '#30202F', '#DCCDB6', '#2A1C16'], sole: '#1E120C', inside: '#C8B48A', gloss: 0.7 },
  fur: { rows: [...foot(0.98, 1.35, 1.25), [0.16, 0.084, -0.082, 0.066, 0], [0.22, 0.086, -0.085, 0.072, 0], [0.29, 0.088, -0.088, 0.077, 0]], heel: 0, thick: 0.008, fold: 0.03, rim: 0, dyes: ['#C8AC88', '#8E6E4E', '#E6DCC8'], sole: '#5A4028', inside: '#D8C4A0', gloss: 0.05 },
  space: { rows: [...foot(1.05, 1.38, 1.3), [0.17, 0.09, -0.088, 0.068, 0], [0.25, 0.088, -0.088, 0.074, 0], [0.33, 0.088, -0.088, 0.076, 0]], heel: 0, thick: 0.04, fold: 0, rim: 0, strap: [5.2, 7.2], dyes: ['#8E949C', '#A87E3A', '#A8A6A0'], sole: '#3A3C40', inside: '#6A6E74', gloss: 0.85 },
  poulaine: { rows: [...foot(1.55, 0.92, 0.85).slice(0, 5), [0.1, 0.074, -0.074, 0.04, 0], [0.135, 0.062, -0.07, 0.044, 0]], heel: 0, thick: 0.005, point: 0.72, curl: 0.05, fold: 0.03, rim: 0.03, dyes: ['#30703F', '#8E2C3D', '#3D3D80'], sole: '#3A2A1A', inside: '#D8B04A', gloss: 0.3 },
  clog: { rows: low(1.12, 1.16, 1.22), heel: 0.016, thick: 0.012, point: 0.45, curl: 0.03, fold: 0, rim: 0.004, dyes: ['#E4B83F', '#C5301F', '#2D5F90', '#DACBA4'], sole: '#C8A06A', inside: '#C8A878', gloss: 0.7 },
  spat: { rows: [...foot(1.04, 0.92, 0.95), [0.145, 0.061, -0.066, 0.041, 0], [0.19, 0.06, -0.067, 0.045, 0]], heel: 0.022, thick: 0.007, fold: 0.035, rim: 0.004, dyes: ['#EFE9DC', '#908F8A', '#C8B48C'], sole: '#16100C', inside: '#D8CCB0', gloss: 0.5 },
  suede: { rows: [...foot(1.0, 1.02, 1.02), [0.125, 0.07, -0.071, 0.043, 0]], heel: 0.01, thick: 0.013, fold: 0.04, rim: 0.014, lace: [4.2, 5.8, 3], dyes: ['#B48E5E', '#7E6E5E', '#5E4A38', '#4A5E72'], sole: '#C8A874', inside: '#8E6E4A', gloss: 0.08 },
  strapped: { rows: [...foot(1.04, 1.12, 1.16), [0.15, 0.072, -0.072, 0.05, 0], [0.22, 0.071, -0.073, 0.055, 0], [0.295, 0.074, -0.078, 0.061, 0]], heel: 0.026, thick: 0.016, fold: 0.05, rim: 0.012, strap: [5.25, 7.7], dyes: ['#402619', '#211C1A', '#6E4224', '#54301E'], sole: '#201813', inside: '#7A5A3A', gloss: 0.5 },
};
export const STYLES = Object.keys(MAKES);
export const tallOf = (name) => MAKES[name].rows.at(-1)[0] + MAKES[name].thick + MAKES[name].heel;

// A row between rows, s from 0 at the welt to the last row at the top.
function rowAt(rows, s) {
  const last = rows.length - 1;
  const i = Math.min(last - 1, Math.max(0, Math.floor(s))), t = s - i;
  const p = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(last, i + 2)]];
  return p[1].map((v, k) => v + 0.5 * t * (p[2][k] - p[0][k] + t * (2 * p[0][k] - 5 * v + 4 * p[2][k] - p[3][k] + t * (3 * (v - p[2][k]) + p[3][k] - p[0][k]))));
}
// How high the welt stands at z: over the heel at the back, on the sole alone at the ball, the toe turned up a little.
export const lifted = (make, z) => {
  const back = Math.min(1, Math.max(0, (0.1 - z) / 0.13)), tip = Math.max(0, (z - 0.13) / 0.16);
  return make.thick + make.heel * back * back * (3 - 2 * back) + (make.curl ?? 0.007) * tip * tip;
};
// A point of a left shoe's skin, heel toward -z and toe toward +z: s up its rows, u round it with the
// toe at a half; grow out from it.
export function skin(name, s, u, grow = 0) {
  const make = MAKES[name], { rows, point = 0, fold, rim } = make;
  const [y, front, back, w, mid] = rowAt(rows, s);
  const a = Math.PI + u * TAU, sn = Math.sin(a), c = Math.cos(a);
  const t = y / rows.at(-1)[0];
  const sx = Math.sign(sn) * Math.abs(sn) ** 0.84, cz = Math.sign(c) * Math.abs(c) ** 0.84;
  let z = mid + (c > 0 ? front - mid : mid - back) * cz;
  let x = w * sx * (c > 0 ? 1 - point * c * c * Math.max(0, 1 - y / 0.12) : 1);
  const under = Math.max(0, 1 - y / 0.1);
  x *= 1 - 0.17 * under * Math.exp(-(((z - 0.022) / 0.045) ** 2));                         // the waist under the arch
  x -= 0.013 * under * step(0.02, 0.2, z);                                                  // and the turn of the toes
  // Leather that has bent there a thousand times: rolls round the ankle, dying away up the shaft.
  const soft = fold * step(0.09, 0.13, y) * (1 - 0.65 * step(0.2, 0.34, y));
  const roll = soft * (Math.sin(y * 210 + 2.2 * Math.cos(a) + 1.3 * Math.sin(a * 2)) + 0.5 * Math.sin(y * 330 - 3 * Math.sin(a)));
  x *= 1 + roll;
  z = (z - mid) * (1 + roll * 0.8) + mid;
  return [x + sn * grow, y + lifted(make, z) - rim * step(0.6, 1, t) * sn * sn, z + c * grow];
}
// How far along the front each row stands, 0 to 1: the picture's own up.
const ALONG = {};
export function along(name, s) {
  const last = MAKES[name].rows.length - 1;
  if (!ALONG[name]) {
    const out = [0];
    let was = skin(name, 0, 0.5);
    for (let k = 1; k <= 60; k += 1) {
      const p = skin(name, (k / 60) * last, 0.5);
      out.push(out[k - 1] + Math.hypot(p[1] - was[1], p[2] - was[2]));
      was = p;
    }
    ALONG[name] = out.map((v) => v / out[60]);
  }
  const f = Math.min(59.999, Math.max(0, (s / last) * 60)), i = Math.floor(f);
  return mix(ALONG[name][i], ALONG[name][i + 1], f - i);
}

///////////////
// Their pictures
///////////////

// Two pens at once: the colour, and beside it how the thing is there: its height (red), how much of
// the shoe's own dye it takes (green) and its polish (blue). Across a cell is round the foot, up it from the welt.
function pens(a, b, N, M) {
  const both = (ink, how, draw) => {
    if (ink) { a.fillStyle = a.strokeStyle = ink; draw(a, N); }
    if (how) { b.fillStyle = b.strokeStyle = rgb(...how); draw(b, M); }
  };
  const path = (pen, S, points) => {
    pen.beginPath();
    points.forEach(([u, v], i) => (i ? pen.lineTo(u * S, (1 - v) * S) : pen.moveTo(u * S, (1 - v) * S)));
  };
  return {
    fill: (points, ink, how) => both(ink, how, (pen, S) => { path(pen, S, points); pen.fill(); }),
    line: (points, ink, wide, how, dash) => both(ink, how, (pen, S) => {
      pen.lineWidth = (wide * S) / 256;
      pen.lineCap = dash ? 'butt' : 'round';
      pen.lineJoin = 'round';
      pen.setLineDash((dash ?? []).map((d) => (d * S) / 256));
      path(pen, S, points);
      pen.stroke();
      pen.setLineDash([]);
    }),
    oval: (u, v, ru, rv, ink, how) => both(ink, how, (pen, S) => { pen.beginPath(); pen.ellipse(u * S, (1 - v) * S, ru * S, rv * S, 0, 0, TAU); pen.fill(); }),
    ringed: (u, v, ru, rv, ink, wide, how) => both(ink, how, (pen, S) => { pen.lineWidth = (wide * S) / 256; pen.beginPath(); pen.ellipse(u * S, (1 - v) * S, ru * S, rv * S, 0, 0, TAU); pen.stroke(); }),
    soft: (u, v, r, dark, how) => {
      for (const [pen, S, ink] of [[a, N, dark], [b, M, how && rgb(...how)]]) {
        if (!ink) continue;
        const g = pen.createRadialGradient(u * S, (1 - v) * S, 0, u * S, (1 - v) * S, r * S);
        g.addColorStop(0, ink);
        g.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)'));
        pen.fillStyle = g;
        pen.fillRect((u - r) * S, (1 - v - r) * S, 2 * r * S, 2 * r * S);
      }
    },
  };
}
// Leather's own grain, a tile of it laid over a cell in both pictures.
let grains = null;
function grain() {
  grains ??= [0.22, 0.5].map((strength, n) => {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 128;
    const pen = sheet.getContext('2d');
    for (let k = 0; k < 900; k += 1) {
      const r = 1 + 2.6 * scatter(k * 7.7);
      pen.strokeStyle = k % 3 ? rgb(n ? 0 : 20, n ? 0 : 12, n ? 0 : 6, strength * (0.4 + 0.6 * scatter(k))) : rgb(255, n ? 255 : 244, n ? 255 : 226, strength * 0.7);
      pen.lineWidth = 0.7;
      pen.beginPath();
      pen.ellipse(scatter(k * 3.1) * 128, scatter(k * 5.3 + 1) * 128, r, r * 0.7, scatter(k * 2) * 3, 0, TAU * (0.5 + 0.5 * scatter(k * 9)));
      pen.stroke();
    }
    return sheet;
  });
  return grains;
}

// One make's upper painted into a cell N across (M for its heights).
// `bare`: its seams and creases left out, for a boot big enough to have real ones.
export function paintUpper(name, a, b, N, M, bare = false) {
  const p = pens(a, b, N, M), make = MAKES[name], k = STYLES.indexOf(name);
  const V = (s) => along(name, s), last = make.rows.length - 1;
  const leather = !['welly', 'canvas', 'fur', 'space', 'clog', 'poulaine'].includes(name);
  a.fillStyle = '#D9D2CA';
  a.fillRect(0, 0, N, N);
  b.fillStyle = rgb(128, 255, 128);
  b.fillRect(0, 0, M, M);
  if (N > 200 && (leather || name === 'canvas')) for (const [pen, S, sheet] of [[a, N, grain()[0]], [b, M, grain()[1]]]) {
    pen.globalAlpha = ['riding', 'chelsea', 'button', 'spat', 'brogue'].includes(name) ? 0.12 : leather ? 0.3 : 0.2;   // calf is close grained
    const d = Math.max(56, (S * 64) / 448) * (N > 600 ? 0.42 : 1);
    for (let x = 0; x < S; x += d) for (let y = 0; y < S; y += d) pen.drawImage(sheet, x, y, d, d);
    pen.globalAlpha = 1;
  }
  // A lapped edge: its shadow, its lip, and rows of stitches beside it.
  const seam = (points, wide = 1.4, off = 0.014) => {
    p.line(points, rgb(24, 12, 6, 0.75), 3.2, [70, 255, 60, 0.9]);
    p.line(points.map(([u, v]) => [u, v + off * 0.55]), rgb(255, 238, 210, 0.3), 1.6, [178, 255, 130, 0.8]);
    if (off) for (const d of [off, off * 1.9]) p.line(points.map(([u, v]) => [u, v + d]), rgb(238, 212, 164, 0.85), wide, [190, 40, 60, 0.9], [3.4, 2.4]);
  };
  // Darker in its folds, paler where it is rubbed, and never twice alike.
  for (let n = 0; n < 34; n += 1) p.soft(scatter(n * 3 + k), scatter(n * 5 + k * 2), 0.09 + 0.2 * scatter(n * 7), n % 2 ? rgb(255, 240, 214, 0.16) : rgb(20, 10, 4, 0.2), n % 3 ? null : [90 + 80 * (n % 2), 255, 128, 0.25]);
  if (make.fold && !bare) {
    // Where the toes bend it.
    for (let n = 0; n < 9; n += 1) {
      const v = V(3.0 + n * 0.17) + 0.006 * scatter(n + k), w = 0.12 + 0.07 * scatter(n * 3), at = 0.5 + 0.03 * (scatter(n * 5) - 0.5);
      const bend = Array.from({ length: 9 }, (_, i) => [at + (i / 4 - 1) * w, v + 0.018 * (i / 4 - 1) ** 2 + 0.004 * Math.sin(i * 2 + n)]);
      p.line(bend, rgb(16, 8, 4, 0.34), 1.5, [66, 255, 90, 0.7]);
      p.line(bend.map(([u, q]) => [u, q + 0.007]), rgb(255, 236, 206, 0.24), 1.6, [180, 255, 150, 0.6]);
    }
    // And where the ankle does.
    if (last > 5.5) for (let n = 0; n < 13; n += 1) {
      const v = V(5.4 + 1.5 * scatter(n * 7 + k)), at = scatter(n * 11 + k), w = 0.08 + 0.13 * scatter(n * 3 + 1);
      const bend = Array.from({ length: 8 }, (_, i) => [at + (i / 7 - 0.5) * w * 2, v + 0.012 * Math.sin((i / 7) * Math.PI) * (n % 2 ? 1 : -1)]);
      p.line(bend, rgb(16, 8, 4, 0.36), 1.6, [70, 255, 90, 0.7]);
      p.line(bend.map(([u, q]) => [u, q - 0.007]), rgb(255, 236, 206, 0.2), 1.6, [176, 255, 150, 0.6]);
    }
  }
  // A cap over the toe, up to row s at its middle; its edge handed back to be sewn.
  const capped = (s, wide, ink, how) => {
    const edge = Array.from({ length: 17 }, (_, i) => [0.5 + (i / 8 - 1) * wide, V(s) * (1 - Math.abs(i / 8 - 1) ** 2.6)]);
    p.fill([...edge, [0.5 + wide, 0], [0.5 - wide, 0]], ink, how);
    return edge;
  };
  // The hide showing at toe and heel.
  const scuffs = (count) => {
    for (let n = 0; n < count; n += 1) {
      const heel = n % 3 === 0, u = heel ? (scatter(n * 3) - 0.5) * 0.16 + (n % 2 ? 0 : 1) : 0.5 + (scatter(n * 3 + k) - 0.5) * 0.3, v = V(0.3 + 2.2 * scatter(n * 5) ** 1.6);
      p.line([[u, v], [u + 0.03 * (scatter(n * 7) - 0.5), v + 0.02 * (scatter(n * 9) - 0.3)]], rgb(208, 172, 128, 0.16 + 0.34 * scatter(n)), 0.8 + 2.4 * scatter(n * 11), [118, 60, 40, 0.5]);
    }
  };
  const eyelets = (ink, hooks = false) => {
    const [s0, s1, count] = make.lace, gap = 0.055, from = V(s0) - 0.02, to = V(s1) + 0.01;
    p.fill([[0.5 - gap * 0.62, from], [0.5 + gap * 0.62, from], [0.5 + gap * 0.9, to], [0.5 - gap * 0.9, to]], rgb(16, 9, 6, 0.42), [84, 255, 50, 0.85]);   // the tongue, down between the facings
    for (const g of [-1, 1]) {
      seam([[0.5 + g * gap * 0.75, from], [0.5 + g * gap, to]], 1, 0);
      p.line([[0.5 + g * 0.115, V(Math.max(1.2, s0 - 1.6))], [0.5 + g * 0.13, V(s0 + 0.5)], [0.5 + g * 0.105, to]], rgb(20, 10, 4, 0.6), 2.2, [76, 255, 80, 0.9]);
      p.line([[0.5 + g * 0.103, V(Math.max(1.2, s0 - 1.6))], [0.5 + g * 0.118, V(s0 + 0.5)], [0.5 + g * 0.094, to]], rgb(238, 212, 164, 0.7), 1.2, [180, 40, 60, 0.9], [3.2, 2.4]);
    }
    for (let n = 0; n <= count; n += 1) for (const g of [-1, 1]) {
      const v = V(mix(s0, s1, n / count)), u = 0.5 + g * 0.074;
      p.oval(u, v, 0.0115, 0.0115, hooks && n > count * 0.55 ? '#C8B080' : ink, [215, 0, 220]);
      p.oval(u, v, 0.005, 0.005, '#0C0806', [30, 0, 0]);
    }
  };
  // Laces lie on the shoe as real ones near by; from further off these are what is seen of them.
  const laced = (ink) => {
    const [s0, s1, count] = make.lace;
    for (let n = 0; n < count; n += 1) {
      const v0 = V(mix(s0, s1, n / count)), v1 = V(mix(s0, s1, (n + 1) / count));
      for (const g of [-1, 1]) {
        p.line([[0.5 - g * 0.074, v0 - 0.006], [0.5 + g * 0.074, v1 - 0.006]], rgb(10, 5, 2, 0.45), 5.5, null);
        p.line([[0.5 - g * 0.074, v0], [0.5 + g * 0.074, v1]], ink, 4, [205, 0, 70]);
      }
    }
  };
  if (name === 'riding') {
    const v = V(last - 1.35);
    p.fill([[0, v], [1, v], [1, 1], [0, 1]], '#A9713F', [140, 30, 150]);
    p.line([[0, v], [1, v]], rgb(12, 6, 3, 0.9), 3.4, [60, 0, 60]);
    p.line([[0, 0.985], [1, 0.985]], rgb(246, 214, 160, 0.8), 1.4, [190, 20, 80], [3.4, 2.4]);
    seam([[0.004, 0], [0.004, 1]], 1, 0);
    for (const u of [0.26, 0.74]) p.line([[u, 0.99], [u - 0.02, 0.93], [u + 0.02, 0.93], [u, 0.99]], '#C89A64', 3, [200, 0, 90]);
    scuffs(16);
  } else if (name === 'welly') {
    for (let n = 0; n < 12; n += 1) p.line([[0, V(1.5) + n * 0.004], [1, V(1.5) + n * 0.004]], n % 2 ? rgb(10, 10, 6, 0.2) : null, 0.8, [n % 2 ? 90 : 160, 255, 170]);
    p.line([[0, V(1.9)], [1, V(1.9)]], rgb(10, 12, 6, 0.55), 2.4, [200, 255, 170]);
    p.fill([[0, 0.955], [1, 0.955], [1, 1], [0, 1]], rgb(20, 16, 10, 0.35), [190, 200, 150]);
    p.line([[0, 0.952], [1, 0.952]], rgb(10, 8, 4, 0.6), 2, [60, 255, 60]);
    for (const u of [0.003, 0.997, 0.5]) p.line([[u, 0], [u, 0.95]], rgb(12, 14, 8, 0.35), 1.8, [182, 255, 170]);
    p.fill([[0.7, 0.8], [0.79, 0.8], [0.79, 0.87], [0.7, 0.87]], '#E8E0CC', [160, 0, 90]);         // the maker's patch
    p.ringed(0.745, 0.835, 0.028, 0.022, '#9A2A1E', 2, null);
    p.line([[0.72, 0.815], [0.77, 0.815]], '#3A2A1E', 1.4, null);
    p.line([[0.18, 0.9], [0.36, 0.9]], rgb(20, 16, 10, 0.8), 9, [215, 120, 120]);
    p.ringed(0.27, 0.9, 0.022, 0.028, '#B8B4A8', 2.6, [240, 0, 230]);
  } else if (name === 'army' || name === 'walking' || name === 'suede') {
    if (name === 'army' && !bare) { seam(capped(2.6, 0.15, rgb(20, 12, 8, 0.12), [150, 255, 190, 0.7])); seam([[0, V(3)], [0.12, V(3.3)], [0.2, V(2)], [0.24, 0]]); seam([[1, V(3)], [0.88, V(3.3)], [0.8, V(2)], [0.76, 0]]); }
    if (name === 'walking') {
      const rand = [[0, V(1.7)], [0.25, V(1.5)], [0.5, V(2.2)], [0.75, V(1.5)], [1, V(1.7)]];
      p.fill([...rand, [1, 0], [0, 0]], rgb(30, 18, 10, 0.42), [150, 200, 70]);
      seam(rand);
      p.fill([[0, V(last - 0.7)], [1, V(last - 0.7)], [1, 1], [0, 1]], rgb(24, 16, 10, 0.55), [170, 190, 40]);   // the padded cuff
      for (const v of [V(last - 0.7), V(last - 0.35)]) p.line([[0, v], [1, v]], rgb(8, 4, 2, 0.7), 2.2, [50, 255, 40]);
    }
    eyelets(name === 'army' ? '#6A6256' : '#B08A4A', name === 'walking');
    laced(name === 'walking' ? '#B4302A' : name === 'army' ? '#3A3028' : '#6A4A2C');
    for (const u of [0.004, 0.996]) p.line([[u, V(1.2)], [u, 1]], rgb(20, 10, 4, 0.65), 7, [186, 255, 100]);
    scuffs(name === 'suede' ? 8 : 34);
  } else if (name === 'chelsea') {
    for (const u of [0.25, 0.75]) {
      const gore = [[u - 0.075, 1], [u - 0.055, V(4.4)], [u + 0.055, V(4.4)], [u + 0.075, 1]];
      p.fill(gore, '#1C1614', [100, 0, 20]);
      for (let n = 0; n < 16; n += 1) { const w = 0.055 + 0.02 * (n / 15), v = mix(V(4.4), 1, n / 15); p.line([[u - w, v], [u + w, v]], rgb(90, 74, 62, 0.5), 1, [150, 0, 20]); }
      p.line(gore, rgb(238, 212, 164, 0.7), 1.2, [190, 40, 60], [3.2, 2.4]);
    }
    for (const u of [0.004, 0.996]) p.fill([[u - 0.02, V(last - 0.6)], [u + 0.02, V(last - 0.6)], [u + 0.02, 1], [u - 0.02, 1]], '#8A6A44', [200, 0, 40]);
    scuffs(12);
  } else if (name === 'brogue') {
    const wing = Array.from({ length: 21 }, (_, i) => { const x = i / 10 - 1; return [0.5 + x * 0.36, V(2.9) * (1 - Math.abs(x) ** 0.75) + 0.03 + (Math.abs(x) < 0.12 ? -0.03 * (1 - Math.abs(x) / 0.12) : 0)]; });
    p.fill([...wing, [0.86, 0], [0.14, 0]], rgb(40, 18, 6, 0.22), [148, 255, 200, 0.7]);
    seam(wing, 1.2);
    for (let i = 0; i < 44; i += 1) { const f = (i / 43) * 20, j = Math.min(19, Math.floor(f)), u = mix(wing[j][0], wing[j + 1][0], f - j), v = mix(wing[j][1], wing[j + 1][1], f - j) - 0.018; p.oval(u, v, i % 2 ? 0.0075 : 0.004, i % 2 ? 0.0075 : 0.004, rgb(26, 10, 4, 0.9), [30, 100, 0]); }
    for (let n = 0; n < 9; n += 1) p.oval(0.5 + (n < 8 ? 0.034 * Math.cos(n * 0.785) : 0), V(1.7) + (n < 8 ? 0.034 * Math.sin(n * 0.785) : 0), 0.0065, 0.0065, rgb(26, 10, 4, 0.9), [30, 100, 0]);
    eyelets('#2A160A');
    laced('#3A2010');
    scuffs(10);
  } else if (name === 'canvas') {
    for (let n = 0; n < 128; n += 1) { p.line([[0, n / 128], [1, n / 128]], rgb(40, 24, 16, 0.1), 0.7, [96, 255, 20, 0.6]); p.line([[n / 128, 0], [n / 128, 1]], rgb(255, 250, 240, 0.12), 0.7, [150, 255, 20, 0.5]); }
    for (const g of [-1, 1]) p.line([[0.5 + g * 0.16, V(1.4)], [0.5 + g * 0.15, V(3.4)], [0.5 + g * 0.12, 1]], rgb(255, 250, 238, 0.85), 1.5, [180, 0, 30], [4, 3]);
    for (const u of [0, 1]) p.line([[u, 0], [u, 1]], '#F1EADA', 9, [175, 0, 90]);
    eyelets('#CFCBC0');
    laced('#F4EEDF');
    p.oval(0.79, V(5.7), 0.052, 0.052, '#F1EADA', [165, 0, 110]);                                // the patch at the ankle
    p.ringed(0.79, V(5.7), 0.042, 0.042, '#A8372C', 2, null);
    p.fill(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.011 : 0.027, q = Math.PI / 2 + (i * TAU) / 10; return [0.79 + r * Math.cos(q), V(5.7) + r * Math.sin(q)]; }), '#28406E', null);
    p.fill([[0, 0], [1, 0], [1, V(0.95)], [0, V(0.95)]], '#EFE7D6', [170, 0, 110]);
    p.line(capped(2.65, 0.15, '#EFE7D6', [172, 0, 120]), rgb(120, 104, 84, 0.7), 1.6, [60, 0, 60]);
    p.line([[0.33, V(0.45)], [0.67, V(0.45)]], '#A8372C', 2, null);
    for (let n = 0; n < 30; n += 1) p.soft(0.5 + (scatter(n) - 0.5) * 0.4, V(1.6 * scatter(n * 3)), 0.02 + 0.03 * scatter(n * 5), rgb(110, 90, 66, 0.24), null);
  } else if (name === 'cowboy') {
    for (const u of [0.25, 0.75]) for (let n = 0; n < 4; n += 1) for (const g of [-1, 1]) {
      const w = 0.105 - n * 0.022;
      p.line(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return [u + g * w * Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.cos(t * TAU * 1.5)), mix(V(6.2) + n * 0.012, 0.95 - n * 0.02, t)]; }), ['#F0DCAE', '#3A8A80', '#F0DCAE', '#D8602A'][n], 1.5, [196, 0, 70]);
    }
    for (const u of [0.004, 0.5, 0.996]) p.line([[u, V(4.6)], [u, 1]], rgb(20, 10, 4, 0.7), 4, [190, 200, 120]);
    p.line(capped(2.4, 0.13, null, null), rgb(240, 220, 174, 0.9), 1.4, [190, 0, 70]);
    p.line(capped(2.0, 0.1, null, null), rgb(240, 220, 174, 0.7), 1.3, [190, 0, 70]);
    scuffs(18);
  } else if (name === 'button') {
    seam([[0.63, V(2.6)], [0.665, V(4.6)], [0.65, V(6)], [0.67, 1]], 1.1, 0);
    for (let n = 0; n < 9; n += 1) { const v = mix(V(3.3), 0.965, n / 8); p.oval(0.705, v, 0.014, 0.014, '#17090D', [235, 0, 250]); p.oval(0.7, v + 0.004, 0.0045, 0.0045, rgb(255, 236, 226, 0.95), null); }
    seam(capped(2.7, 0.17, rgb(10, 4, 6, 0.75), [140, 60, 240]), 1.1);
    for (let n = 0; n < 14; n += 1) p.oval(0.5 + (n / 13 - 0.5) * 0.3, V(2.7) * (1 - Math.abs((n / 13 - 0.5) * 1.75) ** 2.6) - 0.02, 0.005, 0.005, rgb(10, 4, 6, 0.9), [30, 0, 0]);
    scuffs(6);
  } else if (name === 'fur') {
    for (let n = 0; n < 1500; n += 1) { const u = scatter(n * 3.3), v = scatter(n * 5.1), t = scatter(n * 7.7); p.line([[u, v], [u + 0.024 * (t - 0.5), v - 0.03 - 0.02 * t]], n % 2 ? rgb(255, 248, 230, 0.32) : rgb(70, 46, 26, 0.3), 1.2, n % 2 ? [200, 255, 10, 0.6] : [60, 255, 10, 0.6]); }
    const v0 = V(6.6), v1 = V(7.5);
    p.fill([[0, v0], [1, v0], [1, v1], [0, v1]], '#8E2C22', [170, 0, 20]);
    for (let n = 0; n < 18; n += 1) p.fill([[n / 18, v0 + 0.006], [(n + 0.5) / 18, v1 - 0.006], [(n + 1) / 18, v0 + 0.006]], n % 2 ? '#EFE0BC' : '#2C5E6E', [190, 0, 20]);
    p.line([[0.5, V(3)], [0.5, v0]], '#5A3A22', 3, [90, 0, 20]);
  } else if (name === 'space') {
    for (let n = 0; n < 12; n += 1) { const v = V(1.4) + n * ((1 - V(1.4)) / 12); p.line([[0, v], [1, v]], rgb(26, 30, 38, 0.6), 2.6, [40, 255, 180]); p.line([[0, v + 0.022], [1, v + 0.022]], rgb(255, 255, 255, 0.35), 7, [210, 255, 240, 0.7]); }
    p.fill([[0, V(5.5)], [1, V(5.5)], [1, V(5.8)], [0, V(5.8)]], '#A84A22', [190, 0, 160]);
    p.fill([[0, 0], [1, 0], [1, V(1.1)], [0, V(1.1)]], '#3A3E44', [160, 0, 120]);
    for (let n = 0; n < 22; n += 1) p.oval((n + 0.5) / 22, V(1.25), 0.007, 0.007, '#E8ECEE', [230, 0, 240]);
  } else if (name === 'poulaine') {
    for (let r = 0; r < 9; r += 1) for (let n = 0; n < 8; n += 1) {
      const u = (n + (r % 2) * 0.5) / 8, v = 0.08 + r * 0.1;
      p.line([[u, v - 0.034], [u + 0.045, v], [u, v + 0.034], [u - 0.045, v], [u, v - 0.034]], '#DDB650', 1.4, [195, 0, 190]);
      p.oval(u, v, 0.009, 0.009, '#F0D68A', [215, 0, 220]);
    }
    p.fill([[0, 0.94], [1, 0.94], [1, 1], [0, 1]], '#DDB650', [190, 0, 190]);
  } else if (name === 'clog') {
    for (let n = 0; n < 26; n += 1) p.line([[scatter(n), 0], [scatter(n) + 0.02, 1]], rgb(70, 40, 10, 0.12), 1.2, [110, 255, 180, 0.6]);
    for (const [u, v] of [[0.5, V(2.7)], [0.34, V(3.2)], [0.66, V(3.2)]]) { for (let n = 0; n < 6; n += 1) p.oval(u + 0.036 * Math.cos(n * 1.047), v + 0.036 * Math.sin(n * 1.047), 0.022, 0.022, n % 2 ? '#C5301F' : '#F0E8D4', [140, 0, 200]); p.oval(u, v, 0.016, 0.016, '#F0C040', [150, 0, 200]); }
    p.line([[0.2, V(2.2)], [0.36, V(2.8)], [0.5, V(1.6)], [0.64, V(2.8)], [0.8, V(2.2)]], '#2E6E3A', 3, null);
    p.fill([[0, V(4.4)], [1, V(4.4)], [1, V(4.7)], [0, V(4.7)]], '#A8372C', null);
    scuffs(24);
  } else if (name === 'spat') {
    const under = Array.from({ length: 21 }, (_, i) => { const x = i / 10 - 1; return [0.5 + x * 0.4, V(3.3) * (1 - Math.abs(x) ** 3)]; });
    p.fill([...under, [0.9, 0], [0.1, 0]], '#120D0C', [120, 0, 245]);
    p.fill([[0, 0], [0.12, 0], [0.1, V(1.6)], [0, V(1.7)]], '#120D0C', [120, 0, 245]);
    p.fill([[1, 0], [0.88, 0], [0.9, V(1.6)], [1, V(1.7)]], '#120D0C', [120, 0, 245]);
    seam(under, 1.1);
    p.line([[0.715, V(3)], [0.715, 1]], rgb(60, 50, 40, 0.6), 1.8, [70, 255, 40]);
    for (let n = 0; n < 6; n += 1) { const v = mix(V(3.8), 0.95, n / 5); p.oval(0.75, v, 0.0135, 0.0135, '#1A1514', [235, 0, 240]); p.oval(0.745, v + 0.004, 0.0045, 0.0045, '#FFFFFF', null); }
  } else {                                                                                    // strapped
    seam(capped(2.7, 0.16, rgb(16, 8, 4, 0.18), [150, 255, 180, 0.7]));
    seam([[0, V(3.4)], [0.2, V(3.1)], [0.27, 0]]);
    seam([[1, V(3.4)], [0.8, V(3.1)], [0.73, 0]]);
    for (const s of make.strap) { p.line([[0, V(s) - 0.012], [1, V(s) - 0.012]], rgb(8, 4, 2, 0.6), 12, null); p.line([[0, V(s)], [1, V(s)]], rgb(46, 28, 18), 9, [210, 120, 150]); p.ringed(0.66, V(s), 0.03, 0.026, '#C8AE74', 3, [240, 0, 240]); }
    scuffs(30);
  }
  // Grime along the welt and up the back of the heel.
  for (let n = 0; n < 40; n += 1) p.soft(scatter(n * 9.1), V(0.7 * scatter(n * 3.7)), 0.02 + 0.045 * scatter(n), rgb(30, 18, 8, 0.32), [100, 150, 20, 0.3]);
}

const CELL = 448, HEIGHTS = 256;                       // each make's picture, and its heights, in points
function pictures() {
  const sheets = [];
  const colour = canvasTex(CELL * 4, CELL * 4, (pen) => sheets.push(pen));
  const how = canvasTex(HEIGHTS * 4, HEIGHTS * 4, (pen) => sheets.push(pen));
  how.colorSpace = THREE.NoColorSpace;
  const turns = STYLES.map((name, k) => () => {
    for (const [pen, S] of [[sheets[0], CELL], [sheets[1], HEIGHTS]]) {
      pen.save();
      pen.beginPath();
      pen.rect((k % 4) * S, Math.floor(k / 4) * S, S, S);
      pen.clip();
      pen.translate((k % 4) * S, Math.floor(k / 4) * S);
    }
    paintUpper(name, sheets[0], sheets[1], CELL, HEIGHTS);
    for (const pen of sheets) pen.restore();
  });
  turns.push(() => { colour.needsUpdate = how.needsUpdate = true; });
  return { colour, how, turns };
}
// Long work done in short turns after the ship is built, so nobody waits on it: the door is shut meanwhile.
// Where there is no page it is done at once, and a test's stand-in for the window, which draws no
// frames, is no page: turns left waiting there kept every room a test had built and left.
export function soon(turns) {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') { for (const turn of turns) turn(); return; }
  const next = () => {
    const from = performance.now();
    while (turns.length && performance.now() - from < 6) turns.shift()();
    if (turns.length) setTimeout(next, 4);
  };
  setTimeout(next, 0);
}

///////////////
// Their shapes
///////////////

const PART = { upper: 0, sole: 1, inside: 2, lace: 3, buckle: 4 };
const CROSSES = 7;
// A shoe as patches of a grid, at one of three distances. Each: rows, across, which part, whether it
// goes right round, and where a point of it is.
function patches(name, near, finer = null) {
  const make = MAKES[name], last = make.rows.length - 1;
  const usual = [{ rows: 11, around: 18, welt: 26 }, { rows: 6, around: 12, welt: 18 }, { rows: 4, around: 7 }][near];
  const { rows, around, welt = around } = finer ?? usual;                                      // the sole's edge is what one sees corners on: it has more columns
  // Rows of the grid crowd where the shape turns most: over the toe and the instep.
  const s = (i) => { const t = i / rows; return last * (last > 6 ? t * (0.72 + 0.28 * t) : t); };
  // And its columns where the plan turns, at the toe and the heel.
  const go = (j, n = around) => { const t = j / n; return t - 0.046 * Math.sin(t * TAU * 2); };
  const out = [{ rows, cols: around, part: 'upper', round: true, at: (i, j) => skin(name, s(i), go(j), finer?.creased?.(go(j), along(name, s(i))) ?? 0), uv: (i, j) => [go(j), along(name, s(i))] }];
  const edge = (u, grow) => skin(name, 0.75, u, grow);
  const under = (p) => (p[2] < 0 ? 0 : Math.max(0, lifted(make, p[2]) - make.thick));
  const top = (p, up) => [p[0], lifted(make, p[2]) + up, p[2]], foot0 = (p, up) => [p[0], under(p) + up, p[2]];
  const proud = (make.rubber ? 0.0025 : 0.0055) * (near === 1 ? 0.45 : 1);
  const rims = [
    [(u) => foot0(edge(u, -0.004), 0), (u) => foot0(edge(u, proud * 0.7), 0.003), (u) => top(edge(u, proud), -0.0005), (u) => top(edge(u, -0.003), 0.004)],
    [(u) => foot0(edge(u, proud * 0.6), 0), (u) => top(edge(u, proud), 0.002)],
    [(u) => foot0(edge(u, 0.003), 0), (u) => top(edge(u, 0.003), 0.002)],
  ][near];
  out.push({ rows: rims.length - 1, cols: welt, part: 'sole', round: true, at: (i, j) => rims[i](go(j, welt)) });
  const beneath = near ? welt / 2 : welt;
  if (near < 2) out.push({ rows: 1, cols: beneath, part: 'sole', round: true, at: (i, j) => { const p = rims[0](go(j, beneath)); return i ? p : [p[0] * 0.02, p[1] + 0.0003, p[2]]; } });
  const open = rowAt(make.rows, last), mid = (open[1] + open[2]) / 2;
  const mouth = (u, down, inset) => { const p = skin(name, last, u), q = skin(name, last - Math.min(2.2, last * 0.4) * down, u); return [q[0] * (1 - inset), down ? q[1] : p[1], mid + (q[2] - mid) * (1 - inset)]; };
  const deep = [[[0, 0], [0.001, 0.07], [1, 0.12]], [[0, 0], [0.7, 0.35]], [[0, 0], [0.35, 0.85]]][near];
  out.push({ rows: deep.length - 1, cols: around, part: 'inside', round: true, at: (i, j) => mouth(go(j), ...deep[i]) });
  if (near || finer) return out;
  // Laces: each crossing a strip that bows over the tongue, then a bow; or a strap right round, with
  // its buckle; or nothing, all of it in one point inside.
  const none = skin(name, 1, 0.5, -0.02);
  const [s0, s1, count] = make.lace ?? [0, 0, 0];
  for (let n = 0; n < CROSSES; n += 1) for (const g of [-1, 1]) {
    let at = () => none;
    if (n < count) at = (i, j) => { const t = i / 2, from = mix(s0, s1, n / count), to = mix(s0, s1, (n + 1) / count); return skin(name, mix(from, to, t) + 0.2 * (j - 0.5) * -g, 0.5 - g * 0.074 * (1 - 2 * t), 0.0034 + (0.002 + (g > 0 ? 0.0025 : 0)) * Math.sin(t * Math.PI)); };
    else if (make.strap) at = (i, j) => skin(name, make.strap[g < 0 ? 0 : 1] + 0.3 * (0.5 - j), (n + i / 2) / CROSSES, 0.0045);
    out.push({ rows: 2, cols: 1, part: 'lace', at });
  }
  const knot = skin(name, s1 || 5, 0.5, 0.006);
  for (const g of [-1, 1]) {
    const loop = make.lace ? (i, j) => { const a = (i / 5) * TAU, r = 0.036 * Math.abs(Math.sin(a / 2)) ** 0.8; return [knot[0] + g * (0.004 + r), knot[1] - 0.004 - 0.012 * (1 - Math.cos(a)) + (j - 0.5) * 0.004 + 0.012 * Math.sin(a), knot[2] + 0.006 + 0.008 * Math.sin(a) + (j - 0.5) * 0.004]; }
      : make.strap ? (i, j) => { const a = (i / 5) * TAU, r = j ? 1.25 : 0.8; return skin(name, make.strap[g < 0 ? 0 : 1] + 0.2 * r * Math.sin(a), 0.66 + 0.028 * r * Math.cos(a), 0.0065); } : () => none;
    out.push({ rows: 5, cols: 1, part: make.strap ? 'buckle' : 'lace', at: loop });
    out.push({ rows: 3, cols: 1, part: 'lace', at: make.lace ? (i, j) => { const t = i / 3; return [knot[0] + g * (0.006 + 0.03 * t), knot[1] - 0.052 * t - 0.01 * t * t + (j - 0.5) * 0.001, knot[2] + 0.006 + 0.018 * Math.sin(t * 2.2) + (j - 0.5) * 0.004]; } : () => none });
  }
  return out;
}

// A shoe's points and the way each faces, for a left one or (the same turned over) a right one.
export function shaped(name, near, right, finer = null) {
  const position = [], normal = [], uv = [], part = [], index = [];
  const b = new THREE.Vector3(), c = new THREE.Vector3(), a = new THREE.Vector3();
  for (const patch of patches(name, near, finer)) {
    const { rows, cols, round } = patch, base = position.length / 3;
    const at = right ? (i, j) => { const p = patch.at(i, cols - j); return [-p[0], p[1], p[2]]; } : patch.at;
    const grid = [];
    for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
      grid.push(at(i, j));
      position.push(...grid.at(-1));
      uv.push(...(patch.uv ? patch.uv(i, j) : [0.5, 0.5]));
      part.push(PART[patch.part]);
    }
    const flat = grid.map(() => new THREE.Vector3());
    const face = (x, y, z) => {
      index.push(base + x, base + y, base + z);
      a.fromArray(grid[x]);
      b.fromArray(grid[y]).sub(a);
      c.fromArray(grid[z]).sub(a);
      b.cross(c);
      for (const v of [x, y, z]) flat[v].add(b);
    };
    for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) {
      const p = i * (cols + 1) + j, q = p + cols + 1;
      face(p, p + 1, q);
      face(p + 1, q + 1, q);
    }
    if (round) for (let i = 0; i <= rows; i += 1) { const p = i * (cols + 1); flat[p].add(flat[p + cols]); flat[p + cols].copy(flat[p]); }
    for (const v of flat) { if (v.lengthSq() < 1e-18) v.set(0, 1, 0); v.normalize(); normal.push(v.x, v.y, v.z); }
  }
  return { position, normal, uv, part, index };
}

// Every make, left and right, at one distance: the geometry they share, and a table of where each
// one's points stand and how they face, a pair of rows to a shoe, its picture's uv in the spare places.
function cast(near) {
  const all = STYLES.flatMap((name) => [false, true].map((right) => shaped(name, near, right)));
  const count = all[0].position.length / 3;
  const table = new Float32Array(count * all.length * 8);
  all.forEach(({ position, normal, uv }, row) => {
    for (let i = 0; i < count; i += 1) {
      const p = (row * 2 * count + i) * 4, n = p + count * 4;
      for (let k = 0; k < 3; k += 1) { table[p + k] = position[i * 3 + k]; table[n + k] = normal[i * 3 + k]; }
      table[p + 3] = uv[i * 2];
      table[n + 3] = uv[i * 2 + 1];
    }
  });
  const map = new THREE.DataTexture(table, count, all.length * 2, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  const one = all[STYLES.indexOf('strapped') * 2], g = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['part', 1]]) g.setAttribute(key, new THREE.Float32BufferAttribute(one[key], size));
  g.setAttribute('slot', new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => i), 1));
  g.setIndex(one.index);
  return { geometry: g, map, all };
}

///////////////
// The small pictures of those far off
///////////////

const MIDDLE = 0.055;                                  // a shoe's middle, forward of its ankle: its picture turns about it
const FRAME = [104, 144], SPAN = [0.38, 0.528], ACROSS = 10, DOWN = 8, TURNS = [0, 1, 2, 3, 4].map((k) => (k * Math.PI) / 4);
// Each make drawn by hand in five attitudes, from toe on round to heel on: its colours, and beside
// them the way each point faces, how much dye it takes and its polish.
function small({ all }) {
  const [fw, fh] = FRAME, W = fw * ACROSS, H = fh * DOWN, cellSize = 176;
  const out = new Uint8Array(W * H * 4), facing = new Uint8Array(W * H * 4).fill(128), deep = new Float32Array(W * H).fill(-9);
  // Painted once more at the size they are read at: reading the large ones back from the graphics card takes seconds.
  const sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = cellSize; return c.getContext('2d', { willReadFrequently: true }); });
  const turns = STYLES.map((name, k) => () => {
    paintUpper(name, sheets[0], sheets[1], cellSize, cellSize);
    const [inks, hows] = sheets.map((pen) => pen.getImageData?.(0, 0, cellSize, cellSize)?.data);
    if (!inks) return;
    const { position, normal, uv, part, index } = all[k * 2], make = MAKES[name];
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const plainInk = { 1: hex(make.sole), 2: hex(make.inside).map((v) => v * 0.35), 3: make.strap ? [46, 28, 18] : name === 'canvas' ? [240, 234, 220] : [70, 52, 38], 4: [200, 170, 110] };
    TURNS.forEach((turn, n) => {
      const cell = k * 5 + n, ox = (cell % ACROSS) * fw, oy = Math.floor(cell / ACROSS) * fh, c = Math.cos(turn), s = Math.sin(turn);
      const see = (i) => { const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2] - MIDDLE; return [((x * c + z * s) / SPAN[0] + 0.5) * fw, (1 - y / SPAN[1]) * fh - 1, -x * s + z * c]; };
      for (let t = 0; t < index.length; t += 3) {
        const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2], A = see(i0), B = see(i1), C = see(i2);
        const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (area > -1e-6) continue;                                                               // turned away, or edge on (the picture's y runs down)
        const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(fw - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
        const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(fh - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
        for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
          const px = x + 0.5, py = y + 0.5;
          const wb = ((px - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (py - A[1])) / area, wc = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) / area, wa = 1 - wb - wc;
          if (wa < -0.02 || wb < -0.02 || wc < -0.02) continue;
          const z = wa * A[2] + wb * B[2] + wc * C[2], at = (oy + y) * W + ox + x;
          if (z <= deep[at]) continue;
          deep[at] = z;
          const lean = (o) => wa * normal[i0 * 3 + o] + wb * normal[i1 * 3 + o] + wc * normal[i2 * 3 + o];
          const nx = lean(0), ny = lean(1), nz = lean(2);
          let ink = plainInk[part[i0]], dye = 0, gloss = part[i0] === 1 ? 60 : 20;
          if (part[i0] === 0) {
            const u = wa * uv[i0 * 2] + wb * uv[i1 * 2] + wc * uv[i2 * 2], v = wa * uv[i0 * 2 + 1] + wb * uv[i1 * 2 + 1] + wc * uv[i2 * 2 + 1];
            const q = (Math.min(cellSize - 1, Math.max(0, Math.floor((1 - v) * cellSize))) * cellSize + Math.min(cellSize - 1, Math.max(0, Math.floor(u * cellSize)))) * 4;
            ink = [inks[q], inks[q + 1], inks[q + 2]];
            dye = hows[q + 1];
            gloss = hows[q + 2] * make.gloss;
          }
          const d = Math.hypot(nx, ny, nz) || 1;
          for (let o = 0; o < 3; o += 1) out[at * 4 + o] = ink[o];
          out[at * 4 + 3] = 255;
          facing.set([127.5 + (127.5 * (nx * c + nz * s)) / d, 127.5 + (127.5 * ny) / d, dye, gloss], at * 4);
        }
      }
    });
  });
  // The colours run out past each outline, and past that its own middle colour, so no dark edge shows when it is drawn small.
  turns.push(...STYLES.map((_, k) => () => {
    for (let n = 0; n < TURNS.length; n += 1) {
      const cell = k * 5 + n, x0 = (cell % ACROSS) * fw, y0 = Math.floor(cell / ACROSS) * fh, sum = [0, 0, 0, 0];
      const each = (work) => { for (let y = y0; y < y0 + fh; y += 1) for (let x = x0; x < x0 + fw; x += 1) work(y * W + x, x > x0 && x < x0 + fw - 1 && y > y0 && y < y0 + fh - 1); };
      each((at) => { if (deep[at] > -8) { for (let o = 0; o < 3; o += 1) sum[o] += out[at * 4 + o]; sum[3] += 1; } });
      each((at) => { if (deep[at] <= -8) for (let o = 0; o < 3; o += 1) out[at * 4 + o] = sum[o] / Math.max(1, sum[3]); });
      for (let pass = 0; pass < 3; pass += 1) {
        const found = [];
        each((at, within) => { if (!within || deep[at] > -8) return; const from = [at - 1, at + 1, at - W, at + W].find((q) => deep[q] > -8); if (from !== undefined) found.push(at, from); });
        for (let i = 0; i < found.length; i += 2) { for (let o = 0; o < 3; o += 1) out[found[i] * 4 + o] = out[found[i + 1] * 4 + o]; for (let o = 0; o < 4; o += 1) facing[found[i] * 4 + o] = facing[found[i + 1] * 4 + o]; deep[found[i]] = -7; }
      }
    }
  }));
  const texture = (data, space) => {
    const map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    map.colorSpace = space;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const map = texture(out, THREE.SRGBColorSpace), faced = texture(facing, THREE.NoColorSpace);
  turns.push(() => { map.needsUpdate = faced.needsUpdate = true; });
  return { map, facing: faced, turns };
}

///////////////
// Their finish
///////////////

export const NOISE = `
float bootGrain(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 113.7))) * 43758.5453); }
float bootNoise(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(mix(bootGrain(i), bootGrain(i + vec3(1, 0, 0)), u.x), mix(bootGrain(i + vec3(0, 1, 0)), bootGrain(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(bootGrain(i + vec3(0, 0, 1)), bootGrain(i + vec3(1, 0, 1)), u.x), mix(bootGrain(i + vec3(0, 1, 1)), bootGrain(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
`;
// Mud, wet at the welt and dried pale above it, and dust on what has not been worn for years.
const EARTH = `
  {
    float n = 0.65 * bootNoise(vIn * 26.0 + vSeed * 7.0) + 0.35 * bootNoise(vIn * 85.0);
    float high = vKind.z * (0.3 + 1.1 * n);
    mudded = smoothstep(-0.02, 0.012, high - vIn.y) * step(0.004, vKind.z) * (0.72 + 0.28 * n);
    mudded = max(mudded, 0.75 * step(0.03, vKind.z) * smoothstep(0.8, 0.86, bootNoise(vIn * 120.0 + vSeed)) * smoothstep(vKind.z * 2.4, vKind.z * 0.9, vIn.y));
    vec3 earth = mix(vec3(0.105, 0.062, 0.03), vec3(0.29, 0.2, 0.115), smoothstep(0.3, 0.75, n) * smoothstep(0.0, 0.05, vIn.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, earth, mudded * 0.95);
    float dusty = clamp(smoothstep(0.1, 0.9, UPWARD) * vKind.w * (0.62 + 0.3 * bootNoise(vIn * 22.0)), 0.0, 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.26, 0.21), dusty);
    polish = mix(polish, 0.22, mudded) * (1.0 - 0.7 * dusty);
  }
`;
const COMMON = 'varying vec4 vKind;\nvarying vec4 vDye;\nvarying vec4 vMore;\nvarying vec3 vIn;\nvarying float vUp;\nvarying float vSeed;\nvarying float vPart;\n';
const SEED = 'vSeed = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3 + instanceMatrix[3].y * 7.1) * 10.0;';
const ROUGH = 'float roughnessFactor = clamp(1.0 - polish, 0.16, 1.0);';

// The leather of the shoes drawn as themselves, their points read from the table of their distance.
function leather(maps, table, light) {
  const material = new THREE.MeshStandardMaterial({ map: maps.colour, bumpMap: maps.how, bumpScale: 1.5, roughness: 0.6 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shapes = { value: table };
    shader.uniforms.soles = { value: STYLES.map((name) => new THREE.Color(MAKES[name].sole)) };
    shader.uniforms.linings = { value: STYLES.map((name) => new THREE.Color(MAKES[name].inside)) };
    shader.vertexShader = 'attribute float slot;\nattribute float part;\nattribute vec4 aKind;\nattribute vec4 aDye;\nattribute vec4 aMore;\nuniform highp sampler2D shapes;\n' + COMMON + shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        int row = int(aKind.x * 2.0 + aKind.y + 0.5) * 2;
        vec4 spotted = texelFetch(shapes, ivec2(int(slot + 0.5), row), 0);
        vec4 facing = texelFetch(shapes, ivec2(int(slot + 0.5), row + 1), 0);
        {
          vec2 w = vec2(mix(spotted.w, 1.0 - spotted.w, aKind.y), facing.w);
          vec2 cell = (vec2(mod(aKind.x, 4.0), floor(aKind.x / 4.0)) + 0.012 + 0.976 * vec2(w.x, 1.0 - w.y)) / 4.0;
          vMapUv = vBumpMapUv = vec2(cell.x, 1.0 - cell.y);
        }
        vKind = aKind; vDye = aDye; vMore = aMore; vPart = part; vIn = spotted.xyz; vUp = facing.y;
        ${SEED}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = facing.xyz;')
      .replace('#include <begin_vertex>', 'vec3 transformed = spotted.xyz;\n{ float up = max(0.0, transformed.y - 0.11) / 0.3; transformed.xz += aMore.yz * up * up; transformed.y -= dot(aMore.yz, aMore.yz) * up * 2.0; }');
    shader.fragmentShader = 'uniform vec3 soles[16];\nuniform vec3 linings[16];\n' + COMMON + NOISE + shader.fragmentShader
      .replace('#include <map_fragment>', `
        float polish, mudded = 0.0;
        {
          int make = int(vKind.x + 0.5), piece = int(vPart + 0.5);
          if (piece == 4 && !(${STYLES.map((s, k) => (MAKES[s].strap ? 'make == ' + k : '')).filter(Boolean).join(' || ')})) piece = 3;   // a bow on all but the strapped ones, where it is the buckle
          vec3 how = texture2D(bumpMap, vBumpMapUv).rgb;
          float n = bootNoise(vIn * 90.0 + vSeed);
          if (piece == 0) {
            diffuseColor.rgb = texture2D(map, vMapUv).rgb * mix(vec3(1.0), vDye.rgb * 1.25, how.g);
            polish = how.b * 1.9 * vDye.a;
          } else if (piece == 1) {
            // The sole's edge: its layers, its rubbed corner; and beneath, its ribs.
            diffuseColor.rgb = (soles[make] * 0.8 + vec3(0.034, 0.021, 0.011)) * (0.75 + 0.5 * n) * (0.88 + 0.12 * sin(vIn.y * 900.0)) * (1.0 + 0.9 * smoothstep(0.35, 0.95, vUp));
            if (vUp < -0.6) diffuseColor.rgb *= 0.55 + 0.6 * smoothstep(-0.2, 0.3, sin(vIn.z * 420.0));
            polish = 0.4 * n;
          } else if (piece == 2) {
            diffuseColor.rgb = linings[make] * (0.6 + 0.5 * n);
            polish = 0.1;
          } else if (piece == 3) {
            float packed = vMore.x;
            vec3 lace = vec3(mod(packed, 256.0), mod(floor(packed / 256.0), 256.0), floor(packed / 65536.0)) / 255.0;
            diffuseColor.rgb = lace * lace * (0.95 + 0.2 * sin(dot(vIn, vec3(1700.0, 1500.0, 900.0))));
            polish = 0.15;
          } else { diffuseColor.rgb = vec3(0.62, 0.45, 0.2) * (0.7 + 0.5 * n); polish = 0.85; }
        }` + EARTH.replace('UPWARD', 'vUp'))
      .replace('#include <roughnessmap_fragment>', ROUGH)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= vMore.w * mix(0.66, 1.0, smoothstep(-0.005, 0.05, vIn.y)) * (vPart > 1.5 && vPart < 2.5 ? 0.45 : 1.0);');
  };
  material.customProgramCacheKey = () => 'boot-leather';
  return light(material);
}

// The same for the small pictures: the way each point faces is read from the second picture.
function painted(pictured, light) {
  const material = new THREE.MeshStandardMaterial({ map: pictured.map, roughness: 0.6, alphaTest: 0.5 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.facingMap = { value: pictured.facing };
    shader.vertexShader = 'attribute vec4 aKind;\nattribute vec4 aDye;\nattribute vec4 aMore;\nvarying vec3 vRight;\nvarying vec3 vTop;\nvarying vec3 vOut;\nvec3 cardUp, cardOut, cardAcross;\nfloat cardFlip;\n' + COMMON + shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        {
          // The picture turns about its upright to face the eye, and shows the attitude nearest the one it is seen in.
          vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - instanceMatrix[3].xyz;
          float size = length(instanceMatrix[1].xyz);
          vec2 to = normalize(eye.xz), toe = normalize(instanceMatrix[2].xz);
          float turned = atan(to.x * toe.y - to.y * toe.x, dot(to, toe));
          float flip = step(0.0, turned), nth = floor(abs(turned) / 0.785398 + 0.5);
          cardUp = vec3(0.0, size, 0.0);
          cardOut = vec3(to.x, 0.0, to.y);
          cardAcross = vec3(to.y, 0.0, -to.x);
          cardFlip = nth < 0.5 || nth > 3.5 ? aKind.y : flip;
          vec2 w = vec2(mix(uv.x, 1.0 - uv.x, cardFlip), uv.y);
          float cell = aKind.x * 5.0 + nth;
          vMapUv = (vec2(mod(cell, ${ACROSS}.0), floor(cell / ${ACROSS}.0)) + vec2(w.x, 1.0 - w.y)) / vec2(${ACROSS}.0, ${DOWN}.0);
        }
        vKind = aKind; vDye = aDye; vMore = aMore; vPart = 0.0; vUp = 0.0;
        vIn = vec3((uv.x - 0.5) * ${SPAN[0].toFixed(3)}, uv.y * ${SPAN[1].toFixed(3)}, 0.0);
        ${SEED}
        {
          vRight = normalize(normalMatrix * cardAcross) * (1.0 - 2.0 * cardFlip);
          vTop = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
          vOut = normalize(normalMatrix * cardOut);
        }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 0.0, 1.0);')
      .replace('#include <begin_vertex>', `mat3 shoe = mat3(instanceMatrix);
        vec3 cornered = cardAcross * position.x * cardUp.y + cardUp * position.y + shoe[2] * ${MIDDLE.toFixed(3)};
        vec3 transformed = transpose(shoe) * cornered / (cardUp.y * cardUp.y);`);
    shader.fragmentShader = 'uniform sampler2D facingMap;\nvarying vec3 vRight;\nvarying vec3 vTop;\nvarying vec3 vOut;\nvec4 seenAs;\n' + COMMON + NOISE + shader.fragmentShader
      .replace('#include <map_fragment>', `
        float polish, mudded = 0.0;
        {
          vec4 skinned = texture2D(map, vMapUv);
          seenAs = texture2D(facingMap, vMapUv);
          diffuseColor.a = skinned.a;
          diffuseColor.rgb = skinned.rgb * mix(vec3(1.0), vDye.rgb * 1.25, seenAs.b);
          polish = seenAs.a * 1.9 * vDye.a;
        }` + EARTH.replace('UPWARD', '(seenAs.g * 2.0 - 1.0)'))
      .replace('#include <normal_fragment_maps>', '{ vec2 lean = seenAs.rg * 2.0 - 1.0; normal = normalize(vRight * lean.x + vTop * lean.y + vOut * sqrt(max(0.02, 1.0 - dot(lean, lean)))); }')
      .replace('#include <roughnessmap_fragment>', ROUGH)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= vMore.w * mix(0.5, 1.0, smoothstep(-0.005, 0.05, vIn.y));');
  };
  material.customProgramCacheKey = () => 'boot-painted';
  return light(material);
}

///////////////
// The list, and who is drawn how
///////////////

const packed = (hex) => { const c = parseInt(hex.slice(1), 16); return (c >> 16) + ((c >> 8) & 255) * 256 + (c & 255) * 65536; };
const LACES = { army: '#3A3028', walking: '#B4302A', suede: '#6A4A2C', brogue: '#3A2010', canvas: '#F4EEDF' };   // as they are painted on, so near and far agree

// places: how many are drawn in full and how many plainer; the rest are small pictures. put() adds a
// shoe: { make, right, at: [x, y, z], yaw (0 with its toe toward +z), pitch, roll, size, dye, mud
// (metres up it), dust, lace, lean: [x, z] at its top, shade }. One pitched or
// rolled over lies or hangs, and is always drawn as itself.
export function shoes(light, { places = [18, 56] } = {}) {
  const list = [];
  const o = new THREE.Object3D();
  return {
    list,
    put({ make, right = 0, at, yaw = 0, pitch = 0, roll = 0, size = 1, dye, gloss = 1, mud = 0, dust = 0, lace, lean = [0, 0], shade = 1 }) {
      const n = list.length + 1, name = MAKES[make], style = STYLES.indexOf(make);
      const colour = new THREE.Color(dye ?? name.dyes[Math.floor(scatter(n * 3.3) * name.dyes.length)]).multiplyScalar(0.85 + 0.35 * scatter(Math.floor(n / 2) * 7.7));
      const ink = lace ?? LACES[make] ?? '#3A2418';
      o.position.set(...at);
      o.rotation.set(pitch, yaw, roll, 'YXZ');
      o.scale.setScalar(size);
      o.updateMatrix();
      const shoe = { at, matrix: o.matrix.clone(), kind: [style, right ? 1 : 0, mud, dust], dye: [colour.r, colour.g, colour.b, name.gloss * gloss], more: [packed(ink), lean[0], lean[1], shade] };
      if (!pitch && !roll) shoe.card = { matrix: shoe.matrix, kind: shoe.kind };
      list.push(shoe);
    },
    // Builds them into the room. Returns { sort(eye, look), count }, look the way one faces, x and z.
    done(room, eye) {
      const maps = pictures(), casts = [0, 1].map(cast), pictured = small(casts[0]);
      soon([...maps.turns, ...pictured.turns]);
      const near = places[0] + places[1];
      const upright = new THREE.PlaneGeometry(...SPAN).translate(0, SPAN[1] / 2, 0);
      const pools = [...casts.map((each, k) => [each.geometry, leather(maps, each.map, light), places[k]]), [upright, painted(pictured, light), Math.max(1, list.length - near)]].map(([g, material, count]) => {
        const extra = ['aKind', 'aDye', 'aMore'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
        const mesh = new THREE.InstancedMesh(g, material, count);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.raycast = () => {};                        // nothing to point at
        room.add(mesh);
        return { mesh, extra, count };
      });
      // The soft dark each of the near ones stands in.
      const shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      shade.map = canvasTex(32, 64, (pen, w, h) => { const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgb(5, 3, 2, 0.85)); g.addColorStop(0.55, rgb(5, 3, 2, 0.6)); g.addColorStop(1, rgb(5, 3, 2, 0)); pen.clearRect(0, 0, w, h); pen.translate(w / 2, h / 2); pen.scale(w / 2, h / 2); pen.fillStyle = g; pen.fillRect(-1, -1, 2, 2); });
      const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.19, 0.42).rotateX(-Math.PI / 2).translate(0, 0.0025, MIDDLE), shade, near);
      under.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      under.frustumCulled = false;
      under.raycast = () => {};
      under.renderOrder = 1;
      room.add(under);
      const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
      const order = list.map((_, i) => i), away = new Float32Array(list.length);
      const sort = ([x, y, z], look = null) => {
        list.forEach((shoe, i) => {
          const d = Math.hypot(shoe.at[0] - x, (shoe.at[1] + 0.12 - y) * 0.8, shoe.at[2] - z);
          // Behind one's back a shoe counts for further off than it is.
          const ahead = look && d > 0.5 ? ((shoe.at[0] - x) * look[0] + (shoe.at[2] - z) * look[1]) / d : 1;
          const felt = d * (ahead > 0.55 ? 1 : 1 + 1.6 * Math.min(1, (0.55 - ahead) / 0.35));
          away[i] = shoe.card ? felt : Math.min(felt, 3 + 0.01 * d);
        });
        order.sort((a, b) => away[a] - away[b]);
        // One that has no picture is never left to the last pool.
        let spare = near - 1;
        for (let i = near; i < order.length; i += 1) if (!list[order[i]].card) {
          while (spare > 0 && !list[order[spare]].card) spare -= 1;
          [order[i], order[spare]] = [order[spare], order[i]];
          spare -= 1;
        }
        let k = 0;
        pools.forEach(({ mesh, extra, count }, pool) => {
          for (let i = 0; i < count; i += 1, k += 1) {
            const shoe = list[order[Math.min(k, order.length - 1)]], as = pool === 2 ? shoe.card ?? shoe : shoe;
            as.matrix.toArray(mesh.instanceMatrix.array, i * 16);
            extra[0].array.set(as.kind, i * 4);
            extra[1].array.set(shoe.dye, i * 4);
            extra[2].array.set(shoe.more, i * 4);
          }
          for (const a of [mesh.instanceMatrix, ...extra]) a.needsUpdate = true;
        });
        for (let i = 0; i < near; i += 1) { const shoe = list[order[Math.min(i, order.length - 1)]]; (shoe.card ? shoe.matrix : nowhere).toArray(under.instanceMatrix.array, i * 16); }
        under.instanceMatrix.needsUpdate = true;
      };
      sort(eye, [0, -1]);
      return { sort, count: list.length };
    },
  };
}
