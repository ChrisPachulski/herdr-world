// The chest under the observatory's stair: six columns, each a step taller than the last, of drawers, plate boxes
// and instruments let into the string, with stones out of the sky in the drawer left open and a camera obscura at
// the height of the eye. A brass lamp on the string lights it.
import { THREE, std, basic, canvasTex } from './kit.js';
import { TAU, hash, slab, bar, bent, hoop, star } from './starry.js';
import { moulded, drawer, held, flat, starry } from './starcharts-parts.js';
import { FLIGHT, LOFT } from './observatory-plan.js';
import { RAD, lathe, curtain } from './observatory-parts.js';
import { stone, STONES, platebox, eyepiece, sextant } from './observatory-own.js';
import { stock } from '../../books.js';

const R0 = FLIGHT.r - 0.03, FROM = -134.4, STEP = 6.76, COLS = 6, DEEP = 0.34, FOOT = 0.2;
const CLIMB = LOFT.y / (FLIGHT.foot - FLIGHT.head);
const wide = STEP * RAD * R0;
const headOf = (k) => (FLIGHT.foot - (FROM - k * STEP)) * CLIMB - 0.2;
export const CHESTLAMP = { r: 3.52, a: -158, y: 2.36 };

// What the camera obscura has on its ground glass: the great telescope and the slit, upside down.
function inverted(pen, w, h) {
  const g = pen.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#0C1744'); g.addColorStop(0.6, '#2A4A86'); g.addColorStop(1, '#6A4420');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F2DCA0'; for (let k = 0; k < 60; k += 1) star(pen, hash(k * 3) * w, h * (0.45 + 0.55 * hash(k * 5)), 1 + 2.5 * hash(k) ** 3, 5, k);
  pen.save(); pen.translate(w * 0.5, h * 0.42); pen.rotate(Math.PI);
  pen.fillStyle = '#12301F'; pen.fillRect(-w * 0.05, 0, w * 0.1, h * 0.42); pen.fillRect(-w * 0.11, h * 0.36, w * 0.22, h * 0.08);
  pen.rotate(0.7); pen.fillStyle = '#D69A44'; pen.fillRect(-w * 0.035, -h * 0.46, w * 0.07, h * 0.72); pen.fillStyle = '#F6D48C'; pen.fillRect(-w * 0.02, -h * 0.46, w * 0.012, h * 0.72);
  pen.restore();
  const v = pen.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.68); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.85)'); pen.fillStyle = v; pen.fillRect(0, 0, w, h);
}

export function stairChest(kit) {
  const { drum, pile, f, own, light, plain } = kit, at = { f, own };
  const ring = pile.round(0, R0), inside = f.inside(R0 + 0.1);
  const X = (a) => (180 - a) * RAD * R0;
  const books = stock('observatory', 900);
  // A column's own flat front, square to its middle, for what a joiner would have made straight.
  const flatOf = (k) => { const a = FROM - (k + 0.5) * STEP; return pile.on([R0 * Math.sin(a * RAD), 0, R0 * Math.cos(a * RAD)], [0, (a + 180) * RAD, 0]); };
  const top = (a) => Math.max(0.02, (FLIGHT.foot - a) * CLIMB + 0.1);
  // The string before the chest begins, and over each column's head.
  pile.put(f.walnut, curtain(R0, FROM, FLIGHT.foot + 1.2, 0, top, { segs: 6 }));
  for (let k = 0; k < COLS; k += 1) {
    const a = FROM - k * STEP, h = headOf(k) - FOOT, c = ring.on([X(a) + wide / 2, 0, 0]);
    pile.put(f.walnut, curtain(R0, a - STEP, a, headOf(k), top, { segs: 3 }));
    pile.put(f.walnut, curtain(R0, a - STEP, a, 0, FOOT, { segs: 3 }));
    // Its case: back, sides, floor and roof, and a moulded frame standing out round the mouth.
    c.put(inside, flat(wide, h), [0, FOOT + h / 2, -DEEP]);
    for (const s of [-1, 1]) c.put(inside, flat(DEEP, h), [(s * wide) / 2, FOOT + h / 2, -DEEP / 2], [0, (-s * Math.PI) / 2, 0]);
    c.put(inside, flat(wide, DEEP).rotateX(-Math.PI / 2), [0, FOOT, -DEEP / 2]);
    c.put(inside, flat(wide, DEEP).rotateX(Math.PI / 2), [0, FOOT + h, -DEEP / 2]);
    c.put(f.walnut, slab(wide + 0.02, 0.05, 0.042, 0.012, 2, true), [0, headOf(k) + 0.012, 0], [0, 0, 0], 1, '#FFEBDA');
    c.put(f.brass, slab(wide + 0.02, 0.008, 0.046, 0.003, 2, true), [0, headOf(k) - 0.014, 0]);
    c.put(f.walnut, slab(0.044, h + 0.03, 0.034, 0.01), [-wide / 2, FOOT + h / 2, 0], [0, 0, 0], 1, '#F0DCCC');
    if (k === COLS - 1) c.put(f.walnut, slab(0.044, h + 0.03, 0.034, 0.01), [wide / 2 - 0.02, FOOT + h / 2, 0]);
    // The rake over it: a moulded frame cut to the slope, a raised panel in it, a gilt star.
    if (k) {
      const q = flatOf(k), y0 = headOf(k) + 0.075, y1 = top(a - STEP) - 0.2, e = wide / 2 - 0.045, tri = (m) => [[-e + m * 2.3, y0 + m], [e - m, y0 + m], [e - m, y1 - m * 1.9]].map(([x, y]) => new THREE.Vector2(x, y));
      const frame = new THREE.Shape(tri(0)); frame.holes.push(new THREE.Path(tri(0.03).reverse()));
      q.put(f.walnut, new THREE.ExtrudeGeometry(frame, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.007, bevelSegments: 1 }), [0, 0, 0.004], [0, 0, 0], 1, '#FFEBDA');
      if (y1 - y0 > 0.2) { q.put(f.walnut, new THREE.ExtrudeGeometry(new THREE.Shape(tri(0.062)), { depth: 0.003, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 1 }), [0, 0, 0.002], [0, 0, 0], 1, '#F0DCCC'); q.put(f.brass, starry(8, 0.03, 0.012, 0.006), [e * 0.42, y0 + (y1 - y0) * 0.27, 0.0145]); }
    }
  }
  const w = wide - 0.05, colOf = (k) => flatOf(k);
  const board = (c, y) => { c.put(f.walnut, slab(wide - 0.04, 0.02, 0.016, 0.006, 2, true), [0, y - 0.01, -0.022]); c.put(inside, flat(wide - 0.02, DEEP - 0.02).rotateX(-Math.PI / 2), [0, y, -DEEP / 2 - 0.01]); c.put(inside, flat(wide - 0.02, DEEP - 0.02).rotateX(Math.PI / 2), [0, y - 0.02, -DEEP / 2 - 0.01]); };
  const pulls = (c, y0, y1, many, seed, { open = -1, out = 0.11, first = 0 } = {}) => { const high = (y1 - y0) / many; for (let j = 0; j < many; j += 1) drawer(c, at, w, high - 0.008, 0, y0 + (j + 0.5) * high, -0.012, first + j, { out: j === open ? out : 0, cups: 2, charts: false }); return high; };
  const boxes = (c, y, high, seed) => { let x = -w / 2 + 0.01, j = 0; while (x < w / 2 - 0.04) { const t = 0.036 + 0.034 * hash(seed + j * 3), tall = high * (0.56 + 0.36 * hash(seed * 3 + j)); if (x + t > w / 2) break; if (hash(seed + j * 7) > 0.1) platebox(c.on([x + t / 2, y, -0.045 - 0.03 * hash(seed + j)], [0, 0, hash(seed * 7 + j) > 0.86 ? -0.09 : 0]), at, t, tall, 0.2, seed * 5 + j); x += t + 0.004; j += 1; } };
  const shelf = (k, y, tall) => { const x = X(FROM - k * STEP) + 0.03; books.shelf({ at: [x, y, -0.05], long: w - 0.012, tall, deep: 0.18, heads: y < 1.4, gaps: 0, piles: 0.04 }); };

  // One: two drawers, the upper left open on its stones, each in a nest of wool.
  { const c = colOf(0), high = pulls(c, 0.21, headOf(0) - 0.02, 2, 3, { open: 1, first: 0 }), base = 0.21 + high + 0.02;
    c.put(own.plain, flat(w - 0.05, 0.11).rotateX(-Math.PI / 2), [0, base + 0.05, 0.05], [0, 0, 0], 1, '#D8CDB4');
    for (let j = 1; j < 4; j += 1) c.put(f.walnut, slab(0.006, 0.07, 0.11, 0.002), [(j / 4 - 0.5) * (w - 0.05), base + 0.06, -0.005]);
    for (let j = 0; j < 4; j += 1) c.put(j === 2 ? own.silver : own.plain, stone(0.034 + 0.01 * hash(j), j * 3 + 1, 2), [((j + 0.5) / 4 - 0.5) * (w - 0.05), base + 0.075, 0.052], [j, j * 2, 0], 1, STONES[j]); }
  // Two: drawers from foot to head.
  pulls(colOf(1), 0.21, headOf(1) - 0.02, 5, 7, { first: 2 });
  // Three: drawers, and plate boxes on two shelves.
  { const c = colOf(2); pulls(c, 0.21, 0.5, 2, 9, { first: 7 }); for (const y of [0.52, 0.92]) board(c, y); boxes(c, 0.52, 0.34, 11); boxes(c, 0.92, 0.36, 17); }
  // Four: books of nights, plates, and the camera obscura.
  { const c = colOf(3); pulls(c, 0.21, 0.42, 1, 9, { first: 28 }); board(c, 0.44); board(c, 0.8); board(c, 1.16); shelf(3, 0.44, 0.33); boxes(c, 0.8, 0.33, 23); camera(c.on([0, 1.16, -0.05])); }
  // Five: drawers, books, the sextant hung on its peg, and a rank of eyepieces.
  { const c = colOf(4); pulls(c, 0.21, 0.5, 2, 9, { first: 31 }); for (const y of [0.52, 0.86, 1.2, 1.74]) board(c, y); shelf(4, 0.52, 0.31); boxes(c, 0.86, 0.31, 31);
    const s = c.on([0.03, 1.64, -0.13]); s.put(f.brass, bar([0, 0, -0.2], [0, 0, 0.02], 0.007, 8)); sextant(s, at, 0.27);
    for (let j = 0; j < 5; j += 1) c.put(own.plain, stone(0.022 + 0.014 * hash(j * 5), j * 7 + 40), [-0.17 + j * 0.05, 1.222, -0.07 - 0.05 * hash(j)], [j, j, 0], 1, STONES[(j + 3) % 8]);
    for (let j = 0; j < 7; j += 1) eyepiece(c.on([(j / 6 - 0.5) * (w - 0.08), 1.74, -0.07 - 0.035 * (j % 2)]), at, 0.018 + 0.011 * hash(j * 3), 0.07 + 0.07 * hash(j * 5 + 1), j); }
  // Six: the tallest: books, boxes, a globe of the moon and rolled things out of reach.
  { const c = colOf(5); pulls(c, 0.21, 0.5, 2, 9, { first: 36 }); for (const y of [0.52, 0.86, 1.2, 1.6, 1.98]) board(c, y); shelf(5, 0.52, 0.31); boxes(c, 0.86, 0.31, 41); shelf(5, 1.6, 0.35); boxes(c, 1.98, 0.38, 47);
    const m = c.on([-0.05, 1.2, -0.15]);
    m.put(f.walnut, lathe([[0.075, 0], [0.078, 0.012], [0.05, 0.022], [0.016, 0.04], [0.013, 0.07]], 26, { fine: true })); m.put(f.brass, bent([[0, 0.06, 0], [0.1, 0.09, 0], [0.128, 0.19, 0], [0.09, 0.29, 0], [0, 0.325, 0]], 0.005, 16, 6));
    const g = new THREE.SphereGeometry(0.112, 28, 18), moon = light(std('#FFFFFF', { rough: 0.6, flat: false }));
    moon.map = moon.bumpMap = canvasTex(512, 256, (pen, W, H) => { pen.fillStyle = '#C8C2B4'; pen.fillRect(0, 0, W, H); for (let j = 0; j < 34; j += 1) { pen.fillStyle = 'rgba(70,70,76,0.3)'; pen.beginPath(); pen.ellipse(hash(j * 3) * W, H * (0.25 + 0.5 * hash(j * 5)), 10 + 34 * hash(j), 8 + 18 * hash(j * 2), hash(j) * 3, 0, TAU); pen.fill(); } for (let j = 0; j < 260; j += 1) { const x = hash(j * 7) * W, y = hash(j * 11) * H, r = 1 + 9 * hash(j * 13) ** 4; pen.fillStyle = 'rgba(50,48,50,0.4)'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(255,250,236,0.6)'; pen.beginPath(); pen.arc(x + r * 0.3, y + r * 0.3, r * 0.72, 0, TAU); pen.fill(); } }); moon.bumpScale = 1.5;
    m.put(moon, g, [0, 0.19, 0], [0, 0.7, 0.4]); held(c, at, 0.08, 0.02, 3, [0.15, 1.235, -0.03]);
    for (let j = 0; j < 3; j += 1) c.put(own.plain, stone(0.026, j * 9 + 71), [0.12 + 0.035 * j, 1.222, -0.12 + 0.03 * (j % 2)], [j, 0, j], 1, STONES[(j * 2 + 1) % 8]); }
  books.done(drum, { bent: [0, R0], light, deep: R0 + 0.1, glow: 0.02, rough: 0.6 });

  // The camera: a box of polished wood on its shelf, a brass eye looking out, a glass on its roof with the room in it.
  function camera(c) {
    const [W, H, D] = [0.29, 0.24, 0.24];
    c.put(f.walnut, slab(W, H, D, 0.008), [0, 0.012 + H / 2, -D], [0, 0, 0], 1, '#FFF0E0');
    for (const [y, o] of [[0.006, 0.012], [H + 0.014, 0.01]]) c.put(f.walnut, slab(W + 2 * o, 0.014, D + 2 * o, 0.005, 1, true), [0, y, -D - o]);
    for (const x of [-1, 1]) for (const y of [0.034, H - 0.01]) c.put(f.brass, slab(0.034, 0.034, 0.003, 0.0014), [x * (W / 2 - 0.02), y, 0]);
    c.put(f.brass, lathe([[0.062, 0], [0.062, 0.008], [0.048, 0.012], [0.044, 0.02], [0.044, 0.05], [0.05, 0.054], [0.05, 0.066], [0.04, 0.07], [0.037, 0.06], [0.034, 0.03]], 30, { fine: true }), [0, 0.14, 0], [Math.PI / 2, 0, 0]);
    c.put(own.plain, lathe([[0.037, 0.036], [0.02, 0.045], [0, 0.048]], 24, { fine: true }), [0, 0.14, 0], [Math.PI / 2, 0, 0], 1, '#141B44');
    held(c, at, 0.09, 0.0225, 40, [0, 0.048, 0.0006]);
    // Its hood stands open, black within, over the picture on the glass, tipped for whoever looks down at it.
    const shown = basic('#FFFFFF'); shown.map = canvasTex(256, 192, inverted);
    const t = c.on([0, H + 0.085, -0.1], [-0.72, 0, 0]);
    t.put(shown, new THREE.PlaneGeometry(0.21, 0.155), [0, 0, 0.002]);
    t.put(f.brass, moulded(0.21, 0.155, [[-0.002, 0], [0.003, 0.008], [0.012, 0.008], [0.015, -0.01]]));
    for (const s of [-1, 1]) t.put(own.plain, slab(0.004, 0.17, 0.05, 0.001), [s * 0.121, 0, 0], [0, s * 0.1, 0], 1, '#16110E');
  }

  // The lamp: a swan's neck off the string, a green shade white within.
  const { r, a, y } = CHESTLAMP, l = ring.on([X(a), y, 0]), z = R0 - r;
  l.put(f.brass, lathe([[0.04, 0], [0.042, 0.006], [0.03, 0.014], [0.012, 0.02]], 22, { fine: true }), [0, 0.04, 0], [Math.PI / 2, 0, 0]);
  l.put(f.brass, bent([[0, 0.04, 0.01], [0, 0.05, z * 0.35], [0, 0.16, z * 0.6], [0, 0.18, z * 0.86], [0, 0.11, z]], 0.007, 18, 8));
  l.put(f.enamel, lathe([[0.024, 0.09], [0.03, 0.085], [0.05, 0.06], [0.094, 0.012], [0.098, 0]].reverse(), 30, { fine: true }), [0, 0, z], [0.18, 0, 0]);
  l.put(own.plain, lathe([[0.022, 0.088], [0.048, 0.057], [0.096, 0]], 30, { fine: true }), [0, 0, z], [0.18, 0, 0], 1, '#FFF2DC');
  l.put(kit.glow, new THREE.SphereGeometry(0.03, 16, 10), [0, 0.026, z]);
  if (!plain) l.put(f.brass, hoop(0.098, 0.003, 32, 5), [0, 0, z], [Math.PI / 2 + 0.18, 0, 0]);
}
