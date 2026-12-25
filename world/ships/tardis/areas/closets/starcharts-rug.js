// The star chart room's carpets. Under the table a round one, two and a half paces across its half, tied
// in wool with its stars in silk: the sky as it stands over Gallifrey, twelve figures of it to be read
// from the carpet's edge with their names under them, a border of the signs, and at its middle, where
// the table keeps the light off, the seal its weavers put their names to. What goes round the table goes
// on over the carpet: as the sweep passes a figure, or somebody treads near it, its stars wake a little.
// And the long carpet up the stair and round the gallery: one night from end to end, the moon going
// through all her shapes down the middle of it.
import { THREE, canvasTex, FLOOR_UP } from './kit.js';
import { TAU, SERIF, hash, star, around, turned, bar } from './starry.js';
import { gallifreyan } from '../../kit.js';
import { LOW } from '../glowing.js';
import { woolly, roundCarpet, flatPile, cord, cordWool, squarePath, endFringe } from '../carpets.js';

export const RUG = 2.3;                                // the round carpet's radius
const TALL = 0.014;
const KNOTS = 768;                                    // across it: a knot is six millimetres
const WOOL = { night: '#0E1738', deep: '#0A1029', dusk: '#1D2C5C', wine: '#4E1420', plum: '#2C1230', gold: '#B98A3E', silk: '#EBDDB4', pale: '#9FB6D2', rust: '#8E3A20', teal: '#1E5560', moss: '#4C5A2E', dark: '#05070F' };

///////////////
// Gallifrey's sky
///////////////

// Each figure in a square from -1 to 1, y up: its `stars` as [x, y, how bright], the lines between them by
// number, and the `body` they are imagined on, outlines filled a shade off the night. The first four are
// the astrolabe's.
const oval = (x, y, a, b = a, from = 0, to = TAU, n = 26) => Array.from({ length: n + 1 }, (_, k) => { const t = from + ((to - from) * k) / n; return [x + Math.sin(t) * a, y + Math.cos(t) * b]; });
const chain = (n, shut = false) => Array.from({ length: n - (shut ? 0 : 1) }, (_, k) => [k, (k + 1) % n]);
const heart = (x, y, s) => Array.from({ length: 31 }, (_, k) => { const t = (k / 30) * TAU; return [x + s * 0.0625 * 16 * Math.sin(t) ** 3, y + s * 0.0625 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
const scarf = [[-0.95, 0.42], [-0.72, 0.62], [-0.42, 0.5], [-0.2, 0.16], [0.02, -0.12], [0.3, -0.2], [0.52, 0.04], [0.62, 0.36], [0.86, 0.5], [0.98, 0.2], [0.94, -0.2], [0.86, -0.56]];
const SKY = [
  { name: 'THE UMBRELLA', stars: [[0, 0.95, 1], [-0.42, 0.78], [-0.78, 0.36, 0.8], [-0.4, 0.44], [0, 0.4], [0.4, 0.44], [0.78, 0.36, 0.8], [0.42, 0.78], [0, -0.1], [0, -0.62, 0.7], [0.14, -0.84], [0.32, -0.72, 0.6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 4], [4, 8], [8, 9], [9, 10], [10, 11]],
    body: [[[-0.82, 0.32], [-0.7, 0.62], [-0.4, 0.86], [0, 0.98], [0.4, 0.86], [0.7, 0.62], [0.82, 0.32], [0.6, 0.46], [0.4, 0.4], [0.2, 0.47], [0, 0.36], [-0.2, 0.47], [-0.4, 0.4], [-0.6, 0.46]], [[-0.035, 0.4], [0.035, 0.4], [0.035, -0.66], [-0.035, -0.66]]] },
  { name: 'THE SCARF', stars: scarf.map(([x, y], k) => [x, y, k % 4 ? 0.45 : 0.9]), lines: chain(12), ribbon: 0.105, body: [] },
  { name: 'THE EMPTY CHAIR', stars: [[-0.5, 0.92, 0.9], [0.02, 0.98], [-0.46, 0.06], [0.06, 0.02, 0.7], [0.6, -0.06, 0.9], [0.14, -0.2], [-0.42, -0.84], [0.08, -0.9, 0.7], [0.62, -0.78], [-0.5, 0.5], [0.04, 0.5]], lines: [[0, 1], [0, 9], [9, 2], [1, 10], [10, 3], [9, 10], [2, 3], [3, 4], [4, 5], [5, 2], [2, 6], [5, 7], [4, 8]],
    body: [[[-0.54, 0.94], [0.04, 1.0], [0.09, 0.04], [-0.5, 0.06]], [[-0.5, 0.08], [0.08, 0.04], [0.64, -0.06], [0.12, -0.24]], [[-0.47, 0], [-0.39, 0], [-0.38, -0.86], [-0.46, -0.86]], [[0.1, -0.2], [0.18, -0.2], [0.12, -0.92], [0.04, -0.92]], [[0.56, -0.08], [0.64, -0.08], [0.66, -0.8], [0.58, -0.8]]] },
  { name: 'THE GOOD DOG', stars: [[-0.86, 0.1], [-0.86, -0.62, 0.8], [0.42, -0.62, 0.8], [0.42, 0.1], [0.36, 0.34], [0.36, 0.78], [0.98, 0.7], [0.98, 0.38], [0.5, 1.0], [0.68, 0.98], [-0.98, 0.52], [0.72, 0.58, 1.15]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 4], [5, 8], [6, 9], [0, 10]],
    body: [[[-0.92, 0.14], [-0.96, -0.66], [0.5, -0.66], [0.46, 0.14]], [[0.3, 0.3], [0.32, 0.84], [1.02, 0.74], [1.02, 0.34]], [[0.24, 0.1], [0.32, 0.34], [0.54, 0.34], [0.42, 0.1]], [[-0.92, 0.1], [-0.86, 0.14], [-0.96, 0.56], [-1.0, 0.52]]] },
  { name: 'THE KEY', stars: [[0, 0.94, 0.9], [-0.33, 0.6], [0.33, 0.6], [0, 0.26, 0.7], [0, -0.3], [0, -0.92, 1], [0.34, -0.86], [0.34, -0.6, 0.6]], lines: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 5], [5, 6], [4, 7]],
    body: [oval(0, 0.6, 0.4), [[-0.065, 0.24], [0.065, 0.24], [0.065, -0.96], [-0.065, -0.96]], [[0.05, -0.52], [0.38, -0.52], [0.38, -0.66], [0.05, -0.66]], [[0.05, -0.78], [0.38, -0.78], [0.38, -0.94], [0.05, -0.94]]] },
  { name: 'THE WATCH', stars: [[0, 0.42, 0.7], [0.58, -0.18], [0, -0.78, 0.7], [-0.58, -0.18], [0, -0.18, 1.1], [0.02, 0.76], [0.4, 0.98], [0.78, 0.78], [0.96, 0.4]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 1], [0, 5], [5, 6], [6, 7], [7, 8]],
    body: [oval(0, -0.18, 0.68), [[-0.08, 0.48], [0.08, 0.48], [0.1, 0.62], [-0.1, 0.62]], oval(0, 0.76, 0.16)] },
  { name: 'THE BOX', stars: [[0, 0.98, 1.2], [-0.46, 0.66], [0.46, 0.66], [-0.44, -0.9, 0.7], [0.44, -0.9, 0.7], [-0.22, 0.36], [0.22, 0.36], [0, -0.1]], lines: [[1, 0], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [5, 6], [5, 7], [6, 7]],
    body: [[[-0.48, 0.68], [0.48, 0.68], [0.48, -0.94], [-0.48, -0.94]], [[-0.4, 0.7], [0.4, 0.7], [0.34, 0.84], [-0.34, 0.84]], [[-0.07, 0.84], [0.07, 0.84], [0.07, 1.0], [-0.07, 1.0]]], panes: [[-0.38, 0.52, -0.05, 0.24], [0.05, 0.52, 0.38, 0.24], [-0.38, 0.12, -0.05, -0.36], [0.05, 0.12, 0.38, -0.36], [-0.38, -0.46, -0.05, -0.84], [0.05, -0.46, 0.38, -0.84]] },
  { name: 'THE ROSE', stars: [[0, 0.5, 1.1], [-0.42, 0.56], [0, 0.92], [0.42, 0.56], [0.24, 0.12], [-0.24, 0.12], [0.02, -0.3], [0.46, -0.24, 0.7], [-0.42, -0.5, 0.7], [0, -0.94]], lines: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [0, 2], [0, 4], [5, 6], [6, 7], [6, 8], [6, 9]],
    body: [Array.from({ length: 60 }, (_, k) => { const a = (k / 60) * TAU, r = 0.4 + 0.1 * Math.abs(Math.cos(a * 2.5)); return [Math.sin(a) * r, 0.52 + Math.cos(a) * r]; }), Array.from({ length: 44 }, (_, k) => { const a = k * 0.33, r = 0.31 - k * 0.0066; return [Math.sin(a) * r, 0.52 + Math.cos(a) * r]; }), [[-0.03, 0.14], [0.03, 0.14], [0.04, -0.96], [-0.03, -0.96]], [[0, -0.36], [0.2, -0.16], [0.54, -0.2], [0.3, -0.42]], [[0, -0.6], [-0.2, -0.38], [-0.52, -0.46], [-0.28, -0.68]]] },
  { name: 'THE TWO HEARTS', stars: [[-0.42, 0.36, 0.8], [-0.84, 0.56], [-0.88, 0.1], [-0.42, -0.6, 1], [0.04, 0.1], [0.42, 0.14, 0.8], [0.84, 0.34], [0.88, -0.12], [0.44, -0.84, 1], [0, 0.56]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [9, 0], [5, 6], [6, 7], [7, 8], [8, 4], [4, 5]],
    body: [heart(-0.42, 0.06, 0.54), heart(0.44, -0.16, 0.54)] },
  { name: 'THE WOLF', stars: [[0.66, 0.9, 0.95], [0.2, 0.66], [0.24, 0.46, 1.15], [-0.3, 0.62], [-0.12, 0.3], [-0.5, -0.16], [-0.62, -0.8, 0.7], [0.3, 0.12], [0.14, -0.24], [0.2, -0.86, 0.7], [-0.98, -0.4]], lines: [[0, 1], [1, 4], [4, 3], [3, 5], [5, 6], [0, 7], [7, 8], [8, 9], [6, 9], [1, 2], [6, 10]],
    body: [[[0.72, 0.98], [0.8, 0.88], [0.52, 0.66], [0.66, 0.6], [0.46, 0.4], [0.4, 0.14], [0.26, -0.06], [0.26, -0.4], [0.3, -0.84], [0.42, -0.94], [0.12, -0.94], [0.06, -0.52], [-0.12, -0.6], [-0.1, -0.94], [-0.62, -0.94], [-0.94, -0.7], [-1.0, -0.36], [-0.86, -0.4], [-0.66, -0.62], [-0.6, -0.3], [-0.46, 0], [-0.24, 0.24], [-0.38, 0.72], [-0.1, 0.5], [0.14, 0.72], [0.5, 0.86]]] },
  { name: 'THE CITADEL', stars: [[-0.94, -0.56, 0.8], [-0.66, 0.1], [0, 0.42], [0.66, 0.1], [0.94, -0.56, 0.8], [-0.34, -0.06, 0.6], [0, 0.94, 1.15], [0.36, 0.02, 0.6], [0.02, -0.56]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 8], [8, 0], [8, 6], [0, 5], [5, 8], [8, 7], [7, 4]],
    body: [oval(0, -0.6, 0.98, 1.02, -Math.PI / 2, Math.PI / 2), [[-0.1, -0.6], [-0.05, 0.6], [0, 0.98], [0.05, 0.6], [0.1, -0.6]], [[-0.44, -0.6], [-0.38, -0.2], [-0.34, 0], [-0.3, -0.2], [-0.24, -0.6]], [[0.26, -0.6], [0.32, -0.12], [0.36, 0.08], [0.4, -0.12], [0.46, -0.6]]] },
  { name: 'THE TEAPOT', stars: [[-0.02, 0.78, 0.7], [-0.36, 0.42], [0.36, 0.42], [-0.5, -0.16, 0.9], [0.5, -0.16, 0.9], [-0.3, -0.66], [0.3, -0.66], [0.98, 0.44, 1.1], [-0.9, 0.24], [-0.88, -0.3]], lines: [[0, 1], [0, 2], [1, 2], [1, 3], [3, 5], [5, 6], [6, 4], [4, 2], [4, 7], [7, 2], [1, 8], [8, 9], [9, 3]],
    body: [oval(0, -0.14, 0.6, 0.6), [[-0.34, 0.4], [-0.1, 0.62], [-0.06, 0.82], [0.06, 0.82], [0.1, 0.62], [0.34, 0.4]], [[0.42, -0.3], [0.74, 0.0], [0.86, 0.48], [1.04, 0.46], [0.86, -0.08], [0.5, -0.46]], [[-0.5, 0.34], [-0.96, 0.38], [-1.0, -0.36], [-0.52, -0.42], [-0.52, -0.28], [-0.86, -0.26], [-0.84, 0.24], [-0.5, 0.2]]] },
];
// How far out things lie, as shares of the radius.
const AT = { heart: 0.455, words: [0.462, 0.512], sky: [0.518, 0.832], names: [0.838, 0.884], signs: [0.892, 0.968] };
const MID = 0.672, HALF = 0.137;                       // where the figures stand, and half the size of one
// A point of figure k as the picture has it, c from its middle to its edge: its head toward the table.
function placed(k, c) {
  const a = (k / 12) * TAU, [x0, y0] = [c + Math.sin(a) * c * MID, c - Math.cos(a) * c * MID], s = c * HALF * (1 + 0.05 * Math.sin(k * 5));
  const lean = a + Math.PI + (hash(k * 7.1) - 0.5) * 0.16, [p, q] = [Math.cos(lean), Math.sin(lean)];
  return ([x, y]) => [x0 + s * (x * p + y * q), y0 + s * (x * q - y * p)];
}
const smooth = (pen, points) => {                      // a closed line bent through every point
  const n = points.length, p = (i) => points[(i + n) % n], ease = 0.15;
  pen.moveTo(...p(0));
  for (let i = 0; i < n; i += 1) { const [a, b, d, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; pen.bezierCurveTo(b[0] + (d[0] - a[0]) * ease, b[1] + (d[1] - a[1]) * ease, d[0] - (e[0] - b[0]) * ease, d[1] - (e[1] - b[1]) * ease, ...d); }
  pen.closePath();
};
const trace = (pen, points) => { points.forEach((p, i) => (i ? pen.lineTo(...p) : pen.moveTo(...p))); pen.closePath(); };

// The figures' stars and the lines between them, in silk; or, for the light they answer with, in white.
function stitched(pen, c, light) {
  const u = c / 768;
  pen.lineCap = 'round';
  SKY.forEach(({ stars, lines }, k) => {
    const to = placed(k, c);
    pen.strokeStyle = light ? 'rgb(120,120,120)' : '#8FA6C6';
    pen.lineWidth = u * (light ? 5 : 2.6);
    pen.beginPath();
    for (const [i, j] of lines) {
      const [a, b] = [to(stars[i]), to(stars[j])], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, off = Math.min(0.32, (11 * u) / long);
      pen.moveTo(a[0] + (b[0] - a[0]) * off, a[1] + (b[1] - a[1]) * off);
      pen.lineTo(b[0] - (b[0] - a[0]) * off, b[1] - (b[1] - a[1]) * off);
    }
    pen.stroke();
    stars.forEach(([x, y, bright = 0.5], i) => {
      const [p, q] = to([x, y]), r = u * (7 + 12 * bright), turn = (k / 12) * TAU;
      if (!light) { pen.fillStyle = WOOL.dark; star(pen, p, q, r * 1.45, bright > 0.6 ? 8 : 4, turn); }
      pen.fillStyle = light ? '#FFFFFF' : (i + k) % 4 === 1 ? '#F2C878' : (i + k) % 4 === 3 ? '#BCD2EE' : WOOL.silk;
      star(pen, p, q, r * (light ? 1.25 : 1.12), bright > 0.6 ? 8 : 4, turn);
      pen.beginPath(); pen.arc(p, q, r * 0.42, 0, TAU); pen.fill();
      if (bright > 0.85 && !light) { pen.fillStyle = '#FFF6DC'; pen.beginPath(); pen.arc(p, q, r * 0.26, 0, TAU); pen.fill(); }
    });
  });
}

///////////////
// The border's signs, each a small picture r about its middle, drawn as if one stood outside the carpet
///////////////
const ringOf = (pen, x, y, a, b = a, turn = 0) => { pen.beginPath(); pen.ellipse(x, y, a, b, turn, 0, TAU); pen.stroke(); };
const ball = (pen, x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
const SIGNS = [
  (p, r) => { ball(p, 0, 0, r * 0.42); p.fillStyle = WOOL.rust; p.fillRect(-r * 0.4, -r * 0.08, r * 0.8, r * 0.1); ringOf(p, 0, 0, r * 0.86, r * 0.26, -0.35); },              // a world with a ring
  (p, r) => { ball(p, 0, 0, r * 0.66); p.fillStyle = WOOL.wine; ball(p, r * 0.3, -r * 0.08, r * 0.56); p.fillStyle = WOOL.silk; star(p, r * 0.36, -r * 0.05, r * 0.24, 5); },        // a moon and what she holds
  (p, r) => { star(p, r * 0.42, -r * 0.4, r * 0.42, 8); for (const e of [-0.24, 0, 0.24]) { p.beginPath(); p.moveTo(r * 0.24, -r * 0.24); p.quadraticCurveTo(-r * 0.2, r * (0.1 + e), -r * 0.72, r * (0.62 + e * 1.6)); p.stroke(); } },   // a comet
  (p, r) => { for (let k = 0; k < 14; k += 1) { const a = (k / 14) * TAU; p.beginPath(); p.moveTo(Math.sin(a) * r * 0.56, Math.cos(a) * r * 0.56); p.lineTo(Math.sin(a) * r * (k % 2 ? 0.78 : 0.95), Math.cos(a) * r * (k % 2 ? 0.78 : 0.95)); p.stroke(); } ringOf(p, 0, 0, r * 0.46); p.fillStyle = WOOL.dark; ball(p, 0, 0, r * 0.42); },   // an eclipse
  (p, r) => { ball(p, -r * 0.24, r * 0.12, r * 0.42); p.fillStyle = '#E8A04C'; ball(p, r * 0.46, -r * 0.34, r * 0.25); p.fillStyle = WOOL.silk; for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU; ball(p, -r * 0.24 + Math.sin(a) * r * 0.62, r * 0.12 + Math.cos(a) * r * 0.62, r * 0.06); } },   // home's two suns
  (p, r) => { for (const e of [0, Math.PI]) { p.beginPath(); for (let k = 0; k <= 26; k += 1) { const a = e + k * 0.2, d = r * (0.1 + k * 0.032); p.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.78); } p.stroke(); } ball(p, 0, 0, r * 0.16); },   // a wheel of stars
  (p, r) => { p.beginPath(); p.moveTo(-r * 0.5, -r * 0.8); p.lineTo(r * 0.5, -r * 0.8); p.lineTo(-r * 0.5, r * 0.8); p.lineTo(r * 0.5, r * 0.8); p.closePath(); p.stroke(); p.beginPath(); p.moveTo(-r * 0.4, r * 0.74); p.lineTo(r * 0.4, r * 0.74); p.lineTo(0, r * 0.3); p.fill(); p.fillRect(-r * 0.62, -r * 0.9, r * 1.24, r * 0.14); p.fillRect(-r * 0.62, r * 0.76, r * 1.24, r * 0.14); },   // the glass
  (p, r) => { p.beginPath(); p.moveTo(-r * 0.92, 0); p.quadraticCurveTo(0, -r * 0.95, r * 0.92, 0); p.quadraticCurveTo(0, r * 0.95, -r * 0.92, 0); p.stroke(); ringOf(p, 0, 0, r * 0.32); p.fillStyle = '#E8A04C'; ball(p, 0, 0, r * 0.2); },   // the eye, that is always open
  (p, r) => { for (const a of [0, TAU / 6, TAU / 3]) ringOf(p, 0, 0, r * 0.9, r * 0.32, a); ball(p, 0, 0, r * 0.17); },                                                        // three paths and one place
  (p, r) => { p.fillStyle = '#5C84C8'; p.fillRect(-r * 0.4, -r * 0.6, r * 0.8, r * 1.4); p.fillRect(-r * 0.12, -r * 0.92, r * 0.24, r * 0.26); p.fillStyle = WOOL.silk; p.fillRect(-r * 0.28, -r * 0.42, r * 0.22, r * 0.3); p.fillRect(r * 0.06, -r * 0.42, r * 0.22, r * 0.3); },   // a box
  (p, r) => { p.font = '700 ' + r * 2.1 + 'px ' + SERIF; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText('?', 0, r * 0.08); },                              // somebody's collar
  (p, r) => { for (let k = 0; k < 4; k += 1) { p.beginPath(); p.arc(-r * 0.6, r * 0.6, r * (0.36 + k * 0.38), -Math.PI / 2, 0); p.stroke(); } ball(p, -r * 0.55, r * 0.55, r * 0.17); },   // somebody calling
];

// The round carpet's picture, w across it.
export function drawSky(pen, w) {
  const c = w / 2, u = c / 768;
  const band = (r0, r1, tone) => { pen.fillStyle = tone; pen.beginPath(); pen.arc(c, c, c * r1, 0, TAU); if (r0) pen.arc(c, c, c * r0, 0, TAU, true); pen.fill(); };
  const line = (r, wide, tone) => { pen.strokeStyle = tone; pen.lineWidth = wide * u; pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); };
  const at = (a, r) => [c + Math.sin(a) * c * r, c - Math.cos(a) * c * r];
  pen.fillStyle = WOOL.dark; pen.fillRect(0, 0, w, w);
  // The night, bluer to its middle, its dye uneven, and the great river of stars across it.
  const night = pen.createRadialGradient(c, c, c * AT.sky[0], c, c, c * AT.sky[1]);
  night.addColorStop(0, '#1A2A60'); night.addColorStop(0.5, '#121D48'); night.addColorStop(1, '#0C1434');
  band(0, AT.sky[1], '#0E1738');
  pen.fillStyle = night; pen.beginPath(); pen.arc(c, c, c * AT.sky[1], 0, TAU); pen.fill();
  pen.save();
  pen.beginPath(); pen.arc(c, c, c * AT.sky[1], 0, TAU); pen.arc(c, c, c * AT.sky[0], 0, TAU, true); pen.clip();
  const river = (q) => { const x = (q - 0.5) * 2.1 * c; return [c + x * 0.86 + 0.13 * c * Math.sin(q * 7), c + x * 0.52 - 0.1 * c * Math.cos(q * 5)]; };
  for (let k = 0; k < 150; k += 1) { const [x, y] = river(hash(k * 1.7)), r = c * (0.06 + 0.12 * hash(k * 2.3)), g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, ['rgba(86,78,150,0.13)', 'rgba(60,110,150,0.12)', 'rgba(120,70,120,0.1)'][k % 3]); g.addColorStop(1, 'rgba(40,50,110,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  const knot = u * 2;
  const tie = (x, y, tone, n = 1) => { pen.fillStyle = tone; pen.fillRect(Math.floor(x / knot) * knot, Math.floor(y / knot) * knot, knot * n, knot * n); };
  for (let k = 0; k < 5200; k += 1) { const [x, y] = river(hash(k * 3.1)), d = c * 0.13 * (hash(k * 5.3) + hash(k * 7.9) + hash(k * 9.1) - 1.5) * 1.4; tie(x - d * 0.52, y + d * 0.86, ['#4A5A96', '#6E7CB4', '#3A5C86', '#8A7AA8', '#A8B4D0'][Math.floor(hash(k * 11.3) ** 1.5 * 5)]); }
  for (let k = 0; k < 1500; k += 1) { const a = hash(k * 2.7) * TAU, r = AT.sky[0] + (AT.sky[1] - AT.sky[0]) * hash(k * 4.9), [x, y] = at(a, r); tie(x, y, ['#7C8CB8', '#C8B27C', '#5A6EA8', '#B0B8CC', '#8C5A48'][k % 5], k % 23 ? 1 : 2); }
  // Rings the year goes by on, set off from the middle, in gold thread two knots in three.
  pen.setLineDash([knot * 2, knot]);
  for (const [dx, dy, r, tone] of [[0.03, -0.05, 0.6, '#6E5A34'], [-0.05, 0.03, 0.77, '#54506A'], [0.06, 0.06, 0.71, '#3E5080']]) { pen.strokeStyle = tone; pen.lineWidth = u * 2.2; pen.beginPath(); pen.arc(c + dx * c, c + dy * c, r * c, 0, TAU); pen.stroke(); }
  pen.setLineDash([]);
  pen.restore();
  // What the figures are imagined on: wool a shade off the night, hatched as an engraver would, a line round it.
  SKY.forEach(({ body, ribbon, panes }, k) => {
    const to = placed(k, c), tone = ['#2C4682', '#5A3A6A', '#2A5A6C', '#40508C', '#6A4A34', '#2E4C7C'][k % 6];
    if (ribbon) {                                      // the scarf, in the bands of its own colours
      const line3 = new THREE.CatmullRomCurve3(SKY[k].stars.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = 46, inks = ['#7A3422', '#8A6A30', '#3E4C34', '#4A2436', '#6E5A48', '#8C4A28', '#54342A'];
      const rib = Array.from({ length: n + 1 }, (_, i) => { const p = line3.getPoint(i / n), t = line3.getTangent(i / n); return [[p.x - t.y * ribbon, p.y + t.x * ribbon], [p.x + t.y * ribbon, p.y - t.x * ribbon]].map(to); });
      for (let i = 0; i < n; i += 1) { pen.fillStyle = inks[(i * 3 + Math.floor(hash(i) * 3)) % 7]; pen.beginPath(); trace(pen, [rib[i][0], rib[i + 1][0], rib[i + 1][1], rib[i][1]]); pen.fill(); }
      pen.strokeStyle = '#9A7A44'; pen.lineWidth = u * 2;
      for (const e of [0, n]) for (let q = 0; q <= 5; q += 1) { const [a, b] = rib[e], p = [a[0] + ((b[0] - a[0]) * q) / 5, a[1] + ((b[1] - a[1]) * q) / 5], s = e ? rib[n - 1] : rib[1], o = [(a[0] + b[0] - s[0][0] - s[1][0]) * 0.7, (a[1] + b[1] - s[0][1] - s[1][1]) * 0.7]; pen.beginPath(); pen.moveTo(...p); pen.lineTo(p[0] + o[0], p[1] + o[1]); pen.stroke(); }
      return;
    }
    const eased = [0, 7, 9, 11].includes(k);
    const outline = (part) => (eased && part.length > 4 ? smooth(pen, part.map(to)) : trace(pen, part.map(to)));
    pen.fillStyle = tone; pen.globalAlpha = 0.62;
    pen.beginPath(); for (const part of body) outline(part); pen.fill();
    pen.save();
    pen.beginPath(); for (const part of body) outline(part); pen.clip();
    pen.globalAlpha = 0.3; pen.strokeStyle = '#7E96C4'; pen.lineWidth = u * 2;
    const [x, y] = to([0, 0]), s = c * HALF * 1.3;
    for (let q = -s * 1.6; q < s * 1.6; q += u * 8) { pen.beginPath(); pen.moveTo(x + q - s, y - s); pen.lineTo(x + q + s, y + s); pen.stroke(); }
    pen.restore();
    pen.globalAlpha = 1; pen.strokeStyle = '#6C82B4'; pen.lineWidth = u * 2.2;
    for (const part of body) { pen.beginPath(); outline(part); pen.stroke(); }
    if (panes) for (const [a, b, d, e] of panes) { pen.fillStyle = b > 0.4 ? '#C8B27C' : '#22386E'; pen.beginPath(); trace(pen, [[a, b], [d, b], [d, e], [a, e]].map(to)); pen.fill(); }
  });
  stitched(pen, c, false);
  // Between each two of them something smaller that has no name yet.
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU; for (const [r, s] of [[0.55, 9], [0.8, 11]]) { const [x, y] = at(a + (hash(k * 3 + r) - 0.5) * 0.12, r); pen.fillStyle = k % 2 ? '#C89A50' : '#B8C6DC'; star(pen, x, y, s * u, k % 3 ? 6 : 4, a); } }
  // Their names, on ivory.
  band(AT.names[0], AT.names[1], '#A8946A');
  for (let k = 0; k < 900; k += 1) { const [x, y] = at(hash(k * 2.1) * TAU, AT.names[0] + (AT.names[1] - AT.names[0]) * hash(k * 3.7)); tie(x, y, k % 2 ? '#94804F' : '#BCA87C'); }
  for (const [r, wide, tone] of [[AT.names[0], 6, WOOL.dark], [AT.names[0] + 0.004, 3, WOOL.gold], [AT.names[1], 6, WOOL.dark], [AT.names[1] - 0.004, 3, WOOL.wine]]) line(r, wide, tone);
  SKY.forEach(({ name }, k) => around(pen, name, c, c, c * (AT.names[0] + AT.names[1]) / 2, (k / 12) * TAU, '700 ' + 25 * u + 'px ' + SERIF, '#160C1C', true));
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU, m = (AT.names[0] + AT.names[1]) / 2; pen.fillStyle = WOOL.wine; star(pen, ...at(a, m), 13 * u, 8, a); for (const e of [-1, 1]) { const [x, y] = at(a + e * 0.026, m); ball(pen, x, y, 3 * u); } }
  // The border of the signs: a vine of two strands through it that is really a pair of paths, a world in each bend.
  band(AT.signs[0], AT.signs[1], WOOL.wine);
  band(AT.names[1], AT.signs[0], WOOL.night);
  const mid = (AT.signs[0] + AT.signs[1]) / 2, wave = 0.022;
  for (const [e, tone, wide] of [[1, '#7A5426', 4.4], [-1, '#5E6C8C', 3.4], [1, '#C2924A', 2.2]]) { pen.strokeStyle = tone; pen.lineWidth = wide * u; pen.beginPath(); for (let k = 0; k <= 720; k += 1) { const a = (k / 720) * TAU; pen.lineTo(...at(a, mid + e * wave * Math.sin(a * 36))); } pen.stroke(); }
  for (let k = 0; k < 72; k += 1) {
    if (k % 6 === 0 || k % 6 === 5 || k % 6 === 1) continue;
    const a = ((k + 0.5) / 72) * TAU, [x, y] = at(a, mid);
    pen.fillStyle = ['#C89A50', '#7C9AC0', '#A8502C', '#5C7E6A', '#D8C490'][(k * 7) % 5]; ball(pen, x, y, (5 + 4 * hash(k)) * u);
    pen.fillStyle = 'rgba(20,6,10,0.55)'; ball(pen, x + 2 * u, y + 2 * u, 2.6 * u);
  }
  SIGNS.forEach((draw, k) => {
    const a = ((k + 0.0) / 12) * TAU, [x, y] = at(a, mid), r = 0.034 * c;
    for (const [q, tone] of [[1.16, WOOL.gold], [1.04, WOOL.dark], [0.98, k % 2 ? '#3A0E1C' : '#101A40']]) { pen.fillStyle = tone; ball(pen, x, y, r * q); }
    pen.save(); pen.translate(x, y); pen.rotate(a + Math.PI);
    pen.fillStyle = pen.strokeStyle = WOOL.silk; pen.lineWidth = 2.8 * u; pen.lineCap = 'round';
    draw(pen, r * 0.8);
    pen.restore();
  });
  // Its guards: steps of gold and night, and a dark hem.
  band(AT.signs[1], 1, WOOL.night);
  for (let k = 0; k < 288; k += 1) { const a = (k / 288) * TAU; pen.fillStyle = k % 2 ? '#B08038' : '#6E1C20'; pen.save(); pen.translate(...at(a, 0.9805)); pen.rotate(a); pen.fillRect(-7 * u, -6 * u, 14 * u, 12 * u); pen.fillStyle = WOOL.dark; pen.fillRect(-2 * u, -2 * u, 4 * u, 4 * u); pen.restore(); }
  for (const [r, wide, tone] of [[AT.signs[0], 4, WOOL.gold], [AT.signs[1], 4, WOOL.gold], [0.991, 3, '#7C6038']]) line(r, wide, tone);
  // What is written round the middle of it, in the circles of home, word upon word joined by one line.
  band(AT.words[0], AT.words[1], '#5C1A20');
  for (const [r, wide, tone] of [[AT.sky[0], 4, WOOL.dark], [AT.words[1], 3.4, WOOL.gold], [AT.words[0], 3.4, WOOL.gold], [(AT.words[0] + AT.words[1]) / 2, 1.8, '#A47A3C']]) line(r, wide, tone);
  for (let k = 0; k < 30; k += 1) {
    const [x, y] = at((k / 30) * TAU, (AT.words[0] + AT.words[1]) / 2), r = c * (k % 5 ? 0.0165 + 0.005 * hash(k * 3) : 0.0225);
    pen.fillStyle = '#3A1016'; ball(pen, x, y, r);
    pen.strokeStyle = pen.fillStyle = '#D8B26A'; pen.lineWidth = 2.4 * u; ringOf(pen, x, y, r);
    for (let q = 0; q < 2 + (k % 3); q += 1) { const b = hash(k * 5 + q * 3) * TAU, d = r * (0.42 + 0.3 * hash(k + q * 7)); pen.lineWidth = 1.8 * u; if ((k + q) % 3) ringOf(pen, x + Math.cos(b) * d, y + Math.sin(b) * d, r * (0.2 + 0.16 * hash(k * 9 + q))); else ball(pen, x + Math.cos(b) * d, y + Math.sin(b) * d, r * 0.15); }
  }
  // The middle, in the table's shade: the weavers' seal.
  band(0, AT.heart, '#38101E');
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.fillStyle = k % 2 ? '#4C1824' : '#26102A'; pen.beginPath(); pen.moveTo(...at(a, 0.13)); pen.lineTo(...at(a - 0.11, 0.41)); pen.lineTo(...at(a, 0.446)); pen.lineTo(...at(a + 0.11, 0.41)); pen.fill(); }
  gallifreyan(pen, c, c, c * 0.4, '#B08442', 7);
  pen.fillStyle = WOOL.gold; star(pen, c, c, c * 0.085, 16); pen.fillStyle = WOOL.wine; ball(pen, c, c, c * 0.04);
}

///////////////
// The long carpet
///////////////

const LANE = 0.8, REACH = 8.4;                         // its width, and the metres one drawing of it runs before it begins again
export function drawLane(pen, w, h) {
  const m = w / LANE, knot = w / 160;
  const g = pen.createLinearGradient(0, 0, 0, h);
  for (const [q, tone] of [[0, '#101A42'], [0.25, '#16265A'], [0.5, '#0D1434'], [0.75, '#1B2350'], [1, '#101A42']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 2600; k += 1) { const x = hash(k * 1.9) * w, y = hash(k * 3.3) * h; pen.fillStyle = ['#7C8CB8', '#C8B27C', '#4A5E9C', '#2A3C7C', '#33244C'][k % 5]; pen.fillRect(Math.floor(x / knot) * knot, Math.floor(y / knot) * knot, knot, knot); }
  // Twenty-one moons, from the new round to the new again, a small thing between each two.
  const n = 21, step = h / n;
  for (let k = 0; k < n; k += 1) {
    const y = (k + 0.5) * step, r = 0.105 * m, phase = (k / n) * TAU;
    pen.fillStyle = '#080C22'; ball(pen, w / 2, y, r * 1.24);
    pen.strokeStyle = '#B98A3E'; pen.lineWidth = knot * 1.1; ringOf(pen, w / 2, y, r * 1.2);
    pen.fillStyle = '#26345E'; ball(pen, w / 2, y, r);
    if (k) {
      // Her lit side: half her limb, and back along the line the night has got to.
      const right = phase < Math.PI ? 1 : -1, swell = Math.cos(phase);
      pen.fillStyle = '#E6DAB6';
      pen.beginPath();
      for (let q = 0; q <= 24; q += 1) { const a = (q / 24) * Math.PI; pen.lineTo(w / 2 + right * Math.sin(a) * r, y - Math.cos(a) * r); }
      for (let q = 24; q >= 0; q -= 1) { const a = (q / 24) * Math.PI; pen.lineTo(w / 2 + right * Math.sin(a) * r * swell, y - Math.cos(a) * r); }
      pen.fill();
      pen.save(); pen.clip(); pen.fillStyle = 'rgba(120,112,110,0.5)'; for (const [a, b, s] of [[-0.3, -0.3, 0.24], [0.26, -0.42, 0.16], [0.1, 0.2, 0.3], [-0.44, 0.3, 0.13], [0.5, 0.24, 0.12]]) ball(pen, w / 2 + a * r, y + b * r, s * r); pen.restore();
    }
    const y2 = (k + 1) * step, kind = k % 4;
    pen.fillStyle = kind % 2 ? '#C89A50' : '#B8C6DC';
    for (const e of k === n - 1 ? [y2, 0] : [y2]) { star(pen, w / 2, e, (kind ? 0.034 : 0.05) * m, kind === 2 ? 4 : 8); for (const s of [-1, 1]) { star(pen, w / 2 + s * 0.13 * m, e + s * 0.03 * m, 0.016 * m, 4); ball(pen, w / 2 + s * 0.2 * m, e - s * 0.02 * m, 0.007 * m); } }
  }
  // Its borders: madder between lines of gold, a wave of small worlds along it.
  for (const s of [0, 1]) {
    const x = (v) => (s ? w - v * m : v * m), fill = (a, b, tone) => { pen.fillStyle = tone; pen.fillRect(Math.min(x(a), x(b)), 0, Math.abs(x(b) - x(a)), h); };
    fill(0, 0.012, WOOL.dark); fill(0.012, 0.125, WOOL.wine); fill(0.02, 0.028, '#B98A3E'); fill(0.108, 0.116, '#B98A3E'); fill(0.125, 0.135, WOOL.dark); fill(0.135, 0.141, '#7E92B8');
    const bends = Math.round(REACH / 0.1);
    pen.strokeStyle = '#A8763A'; pen.lineWidth = knot * 1.1; pen.beginPath();
    for (let k = 0; k <= bends * 10; k += 1) pen.lineTo(x(0.068 + 0.024 * Math.sin((k / 10) * Math.PI)), (k / (bends * 10)) * h);
    pen.stroke();
    for (let k = 0; k < bends; k += 1) { pen.fillStyle = ['#D8C490', '#7C9AC0', '#C46A34', '#D8C490', '#5C8E80'][(k * 3 + s) % 5]; ball(pen, x(0.068 - 0.014 * (k % 2 ? -1 : 1)), ((k + 0.5) / bends) * h, 0.0105 * m); }
  }
}

///////////////
// Laid down
///////////////

// What the carpet is trodden by: the last places the feet were, each fading.
const STEPS = 6;
// The round carpet round the table at [x, z]. `table` is what the table works by: its `time`, how fast its
// sweep goes `round` and its wave comes `out`, and the glass's radius.
export function starCarpet(at, [x, z], table) {
  const { room, light, ctx, plain, idles } = at;
  const w = plain ? KNOTS : KNOTS * 2;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.93, emissive: '#04060E' });
  material.map = canvasTex(w, w, drawSky);
  const trod = Array.from({ length: STEPS }, () => new THREE.Vector3(99, 99, 0));
  if (!plain) {
    const woken = canvasTex(KNOTS, KNOTS, (pen, W) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, W, W); stitched(pen, W / 2, true); });
    woken.colorSpace = THREE.NoColorSpace;
    woolly(material, {
      size: [RUG * 2, RUG * 2], tall: TALL, cell: (RUG * 2) / KNOTS, bald: 0.3, silk: [0.2, 0.46], by: 'stars',
      uniforms: { woken: { value: woken }, starTime: table.time, trod: { value: trod } },
      lead: `uniform sampler2D woken; uniform float starTime; uniform vec3 trod[${STEPS}];`,
      // Worn round the table, where whoever reads it stands, and pressed flat where somebody is standing now.
      wear: `float out0 = length(rug);
        thin += 0.42 * exp(-pow((out0 - 1.5) * 3.4, 2.0)) * smoothstep(0.3, 0.75, woolNoise(vWool * 2.6 + 30.0));
        for (int k = 0; k < ${STEPS}; k += 1) thin += 0.7 * trod[k].z * smoothstep(0.3, 0.14, distance(rug, trod[k].xy));`,
      // The table's shade, and its feet's.
      shade: `dim *= mix(0.3, 1.0, smoothstep(0.55, 1.32, out0));
        { float leg = abs(fract(atan(rug.x, rug.y) / 1.0471976 + 0.5) - 0.5) * 1.0471976 * out0; dim *= 1.0 - 0.5 * smoothstep(0.15, 0.03, length(vec2(leg, out0 - 0.8))); }`,
      glow: `{
        float asleep = texture2D(woken, vMapUv).r;
        if (asleep > 0.01) {
          float turn1 = fract(atan(rug.y, rug.x) / 6.28318 + starTime * ${table.round.toFixed(4)});
          float wake = 0.85 * pow(turn1, 7.0) * smoothstep(1.0, 0.985, turn1);
          float gone = (fract(starTime * ${table.out.toFixed(4)}) - ${(1 / 1.2).toFixed(4)}) * 1.2;       // what has gone past the glass's edge
          gone = gone < 0.0 ? gone + 1.2 : gone;
          wake += 0.6 * exp(-pow((out0 - ${(table.glass + 0.1).toFixed(3)} - gone * 2.6) * 5.0, 2.0));
          for (int k = 0; k < ${STEPS}; k += 1) wake += 0.9 * trod[k].z * smoothstep(0.95, 0.25, distance(rug, trod[k].xy));
          lit += asleep * min(wake, 1.4) * mix(vec3(0.16, 0.3, 0.52), vec3(0.62, 0.66, 0.6), smoothstep(0.55, 1.0, asleep)) * (0.85 + 0.3 * tuft);
        }
      }`,
    });
  }
  light(material);
  const carpet = roundCarpet(material, RUG, TALL, { colors: ['#4E1420', '#4E1420', '#A87A38'], seed: 11, finish: light, tones: { band: '#8A7450', warp: '#C8B48C', tip: '#A89470' } });
  carpet.position.set(x, FLOOR_UP + 0.001, z);
  room.add(carpet);
  if (plain) return carpet;
  // Whoever walks here leaves the pile pressed behind them, and it comes up again in a while.
  const spot = new THREE.Vector3();
  let next = 0, last = null, was = 0;
  idles.push((t, { feet } = {}) => {
    const passed = Math.min(0.1, Math.max(0, t - was));
    was = t;
    for (const each of trod) each.z *= Math.exp(-passed * 0.55);
    if (!feet) return;
    spot.set(feet.x, feet.y ?? 0, feet.z).applyMatrix4(ctx.toRoom);
    const here = [spot.x - x, z - spot.z];
    if (Math.hypot(...here) > RUG + 0.5 || spot.y > 1.5) return;
    if (!last || Math.hypot(here[0] - last[0], here[1] - last[1]) > 0.34) { next = (next + 1) % STEPS; last = here; }
    trod[next].set(here[0], here[1], Math.min(1, trod[next].z + passed * 4));
  });
  return carpet;
}

// The long carpet's wool, for the gallery and the stair, `long` metres of it to a piece's uv.
function lane(at) {
  if (at.own.lane) return at.own.lane;
  const map = canvasTex(at.plain ? 160 : 320, at.plain ? 1680 : 3360, drawLane);
  map.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.93, emissive: '#04060E', map });
  woolly(material, { size: [LANE, REACH], tall: 0.011, cell: LANE / 160, bald: 0.35, silk: [0.2, 0.46], by: 'lane', wear: 'thin += 0.5 * exp(-pow(rug.x * 6.5, 2.0)) * smoothstep(0.32, 0.8, woolNoise(vWool * vec2(3.0, 1.6) + 5.0));' });
  at.own.laneCord = at.light(cordWool(['#4E1420', '#A87A38']));
  return (at.own.lane = at.light(material));
}
// A length of it on the gallery, `long` metres, its middle at [x, y, z], turned with the way it runs.
export function laneAlong(at, [x, y, z], long, turn = 0, from = 0) {
  const wool = lane(at), tall = 0.011, group = new THREE.Group(), shape = flatPile(LANE, long, tall), { uv } = shape.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, from + (uv.getY(i) * long) / REACH);
  group.add(new THREE.Mesh(shape, wool), new THREE.Mesh(cord(squarePath(LANE / 2, long / 2), tall, 0.014), at.own.laneCord));
  const ends = new THREE.Group();
  ends.rotation.y = Math.PI / 2;
  endFringe(ends, long / 2, LANE / 2, tall, { long: 0.075, seed: 31, finish: at.light, tones: { band: '#8A7450', warp: '#C8B48C', tip: '#A89470' } });
  group.add(ends);
  group.position.set(x, y, z);
  group.rotation.y = turn;
  at.room.add(group);
}
// Up the stair: one length of it bent over every nosing and into every corner, its two edges bound, held
// by a brass rod with turned ends at the foot of each riser.
export function laneUp(at, { x: x0, going, rise, n }, z, wide = 0.72) {
  const wool = lane(at), { pile, f, own, room } = at, thick = 0.012, line = [[x0 - 0.05, 0.004]];
  for (let k = 0; k < n; k += 1) {
    const x = x0 + k * going, y = (k + 1) * rise, on = y + 0.004;
    line.push([x - 0.012, y - rise + (k ? 0.012 : 0.006)], [x - 0.006, y - rise + 0.03], [x - 0.006, y - 0.052], [x - 0.018, y - 0.04]);
    for (const a of [0, 0.35, 0.7, 1]) line.push([x - 0.026 - 0.012 * Math.sin(a * Math.PI * 0.5 + 0.4), y - 0.016 + 0.02 * a]);
    line.push([x - 0.012, on], [x + going * 0.5, on], [x + going + (k < n - 1 ? -0.03 : 0.29), on]);     // and from the last on over the landing
  }
  // Out from the wood by its own thickness, the bends eased.
  const out = line.map((p, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], [dx, dy] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dx, dy) || 1; return [-dy / long, dx / long]; });
  const top = line.map((p, i) => [p[0] + out[i][0] * thick, p[1] + out[i][1] * thick]);
  const position = [], normal = [], uv = [], index = [], side = { position: [], normal: [], uv: [], index: [] };
  let run = 0;
  top.forEach(([x, y], i) => {
    if (i) run += Math.hypot(x - top[i - 1][0], y - top[i - 1][1]);
    for (const e of [-1, 1]) {
      position.push(x, y, z + (e * wide) / 2); normal.push(out[i][0], out[i][1], 0);
      uv.push(0.5 + (e * 0.5 * wide) / LANE, run / REACH);
      for (const [q, [px, py]] of [[x, y], line[i]].entries()) { side.position.push(px, py, z + (e * (wide + 0.004)) / 2); side.normal.push(out[i][0] * 0.5, out[i][1] * 0.5, e * 0.8); side.uv.push(run, q); }
    }
    if (i) {
      const a = (i - 1) * 2, s = (i - 1) * 4;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
      side.index.push(s, s + 5, s + 1, s, s + 4, s + 5, s + 2, s + 3, s + 7, s + 2, s + 7, s + 6);
    }
  });
  // Its upper end, bound across.
  { const s = (top.length - 1) * 4, m = side.position.length / 3; for (const q of [s, s + 1, s + 2, s + 3]) { side.position.push(...side.position.slice(q * 3, q * 3 + 3)); side.normal.push(0.9, 0.4, 0); side.uv.push(q > s + 1 ? wide : 0, q % 2); } side.index.push(m, m + 3, m + 1, m, m + 2, m + 3); }
  const shape = (o) => { const made = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(o[name], size)); made.setIndex(o.index); return made; };
  room.add(new THREE.Mesh(shape({ position, normal, uv, index }), wool), new THREE.Mesh(shape(side), own.laneCord));
  for (let k = 1; k < n; k += 1) {
    const [x, y] = [x0 + k * going - 0.026, k * rise + 0.025], half = wide / 2 + 0.045;
    pile.put(f.brass, bar([x, y, z - half], [x, y, z + half], 0.0075, 7));
    for (const e of [-1, 1]) {
      pile.put(f.brass, turned([[0.0075, 0], [0.013, 0.005], [0.015, 0.014], [0.009, 0.024], [0.012, 0.03], [0, 0.041]], 9), [x, y, z + e * half], [(e * Math.PI) / 2, 0, 0]);
      pile.put(f.brass, bar([x + 0.024, y, z + e * (half - 0.018)], [x, y, z + e * (half - 0.018)], 0.0095, 6));
    }
  }
}
