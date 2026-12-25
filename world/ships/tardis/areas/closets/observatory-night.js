// What an observer has about them in the small hours: the desk with its log open at tonight and the wall over it
// deep in notes; glass plates drying before a lamp, and the rest in their boxes; a seat under the round window;
// and the regulator that all of it is timed by.
import { THREE, std, basic, canvasTex } from './kit.js';
import { TAU, SERIF, hash, slab, bar, bent, hoop, star, engrave, around, roll } from './starry.js';
import { moulded, run, held, starry } from './starcharts-parts.js';
import { DRUM, STANDING, WINDOW } from './observatory-plan.js';
import { RAD, lathe } from './observatory-parts.js';
import { platebox, eyepiece, pinned, glazed, stone, STONES } from './observatory-own.js';
import { stock } from '../../books.js';

const R = DRUM.r, X = (a) => (180 - a) * RAD * R;
const on = (r, a, y = 0) => [r * Math.sin(a * RAD), y, r * Math.cos(a * RAD)];

///////////////
// Over and on the desk
///////////////

// The notes, a nest of them about the three frames, red thread strung from pin to pin where one thing led to another.
export function nest({ wall, f, own }) {
  const at = { f, own }, d = wall.on([X(STANDING.desk), 0, 0]);
  const put = [[0, 0.17, -1.12, 2.52, 0.1], [1, 0.12, -0.93, 2.36, -0.14], [2, 0.12, -0.9, 2.2, 0.08], [10, 0.17, -1.16, 1.22, -0.06], [4, 0.14, -0.98, 1.34, 0.12], [5, 0.12, -0.78, 1.25, -0.1], [3, 0.19, 1.0, 2.5, -0.07], [6, 0.17, 1.13, 2.34, 0.1], [7, 0.13, 0.94, 2.28, -0.12], [8, 0.17, -0.42, 2.58, 0.05], [9, 0.15, -0.2, 2.52, -0.09], [11, 0.17, 0.12, 2.57, 0.04], [12, 0.18, 0.42, 2.55, -0.06], [13, 0.15, 0.62, 2.48, 0.12], [14, 0.12, 0.98, 1.3, 0.16], [15, 0.15, 1.15, 1.24, -0.08], [17, 0.12, -2.06, 2.2, 0.08], [18, 0.13, -2.1, 1.98, -0.1], [19, 0.12, 2.04, 2.14, 0.06], [20, 0.15, 2.08, 1.9, -0.07], [21, 0.11, 2.02, 1.7, 0.12], [22, 0.12, -2.05, 1.76, 0.05], [23, 0.1, -0.62, 1.2, 0.14], [24, 0.1, 0.78, 1.21, -0.16]];
  for (let j = 0; j < 26; j += 1) { const side = j % 5, u = hash(j * 3.1), v = hash(j * 5.3); put.push([(j * 7 + 16) % 25, 0.1 + 0.07 * hash(j * 2.3), ...(side === 0 ? [-1.06 + u * 0.3, 1.2 + v * 1.35] : side === 1 ? [0.84 + u * 0.3, 1.2 + v * 1.35] : side === 2 ? [-0.75 + u * 1.5, 2.48 + v * 0.12] : side === 3 ? [-2.1 + u * 0.1 + (v > 0.5 ? 4.1 : 0), 1.3 + v * 1.2] : [-0.72 + u * 1.45, 1.17 + v * 0.13]), (hash(j * 7.7) - 0.5) * 0.4]); }
  put.forEach(([k, w0, x, y, turn], j) => pinned(d, at, k, w0 * 1.16, x, y, 0.004 + (j % 4) * 0.004, turn, ['#FFF2D8', '#E2CDA4', '#F2DDB4', '#D2C2A0', '#FFE9C4'][j % 5]));
  const pins = put.map(([, w1, x, y, turn]) => [w1 * 1.16, x, y, turn]).map(([w, x, y, turn]) => [x - Math.sin(turn) * w * 0.42, y + Math.cos(turn) * w * 0.42, 0.02]);
  for (const [a, b] of [[0, 9], [9, 12], [12, 6], [6, 7], [0, 1], [16, 0], [7, 18], [3, 4], [14, 15]]) { const [p, q] = [pins[a], pins[b]], sag = 0.02 + 0.04 * Math.hypot(q[0] - p[0], q[1] - p[1]); d.put(own.plain, bent([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - sag, 0.03], q], 0.0014, 8, 3), [0, 0, 0], [0, 0, 0], 1, '#C0201A'); }
}

// What lies on the desk besides the log: d is the desk's place, `top` its height.
export function deskwork(kit, d, top) {
  const { f, own, charts, light, plain } = kit, at = { f, own };
  // The pigeonholes full: rolls, bundles tied in tape, little drawers with a word on each.
  const rolls = light(std('#FFFFFF', { rough: 0.8, flat: false })); rolls.map = charts; rolls.vertexColors = true;
  for (let k = 0; k < 8; k += 1) {
    const x = (k - 3.5) * 0.32, y = top + 0.006;
    if (k % 4 === 0) for (let j = 0; j < 6; j += 1) d.put(rolls, roll(0.022 + 0.005 * hash(k + j), 0.17, (k + j * 3) % 8, 12), [x - 0.085 + (j % 3) * 0.062 + (j > 2 ? 0.03 : 0), y + 0.024 + (j > 2 ? 0.045 : 0), 0.18 + 0.02 * hash(j * 3 + k)], [0, (hash(j + k) - 0.5) * 0.12, 0], 1, ['#FFFFFF', '#E8DCC4', '#D8C8A8'][j % 3]);
    else if (k % 4 === 2) for (let j = 0; j < 2; j += 1) { d.put(f.walnut, slab(0.286, 0.118, 0.018, 0.006, 1, true), [x, y + 0.064 + j * 0.126, 0.175], [0, 0, 0], 1, j ? '#FFF0E2' : '#E2CEBE'); held(d, at, 0.1, 0.025, [30, 33, 34, 35][(k >> 1) - 1 + j], [x, y + 0.08 + j * 0.126, 0.193]); d.put(f.brass, lathe([[0.01, 0], [0.005, 0.008], [0.011, 0.018], [0, 0.024]], 14, { fine: true }), [x, y + 0.035 + j * 0.126, 0.193], [Math.PI / 2, 0, 0]); }
    else if (k % 4 === 1) for (let j = 0; j < 5; j += 1) { const e = d.on([x - 0.095 + j * 0.047 + 0.02 * hash(j + k), y + 0.092, 0.05 + 0.028 * j], [-0.2 - 0.1 * hash(j * 3), 0, (hash(j * 7 + k) - 0.5) * 0.3]); pinned(e, at, (j * 7 + k * 3) % 25, 0.17 + 0.03 * hash(j), 0, 0, 0, 0, ['#E8D2A8', '#D8C096', '#F2E2C0'][j % 3], false); }
    else if (k % 4 === 3) for (let j = 0; j < 5; j += 1) platebox(d.on([x - 0.112 + j * 0.056, y, 0.16 + 0.02 * hash(j * 7 + k)], [0, 0, (hash(j * 11 + k) - 0.5) * 0.05]), at, 0.05, 0.15 + 0.08 * hash(k * 3 + j), 0.13, j * 3 + k);
    else for (let j = 0; j < 7; j += 1) { const w = 0.03 + 0.014 * hash(k * 5 + j); d.put(own.plain, slab(w * 0.86, 0.15 + 0.09 * hash(k * 3 + j), 0.14, 0.003), [x - 0.125 + j * 0.041, y + 0.085 + 0.03 * hash(k + j), 0.012 + 0.03 * hash(j * 7 + k)], [0, 0, (hash(j * 11 + k) - 0.5) * 0.08], 1, ['#B89C6C', '#8E7A58', '#A88A5C', '#6E3A2A', '#C4AC80', '#5E6058'][Math.floor(hash(k * 13 + j) * 6)]); }
  }
  // A rank of eyepieces along the top, tallest first, one gap in it; the box of stones that began the collection.
  const shelf = top + 0.29;
  for (let k = 0; k < 11; k += 1) if (k !== 6) eyepiece(d.on([-1.18 + k * 0.078, shelf, 0.11 + 0.012 * (k % 2)]), at, 0.031 - k * 0.0013, 0.13 - k * 0.0062, k);
  const h = d.on([0.34, shelf, 0.115]);                 // an hour glass in its cage
  for (const y of [0, 0.19]) h.put(f.walnut, lathe([[0, y], [0.052, y], [0.056, y + 0.006], [0.052, y + 0.014], [0, y + 0.014]], 24, { fine: true }));
  for (let j = 0; j < 3; j += 1) { const a = (j / 3) * TAU; h.put(f.brass, bar([Math.sin(a) * 0.043, 0.012, Math.cos(a) * 0.043], [Math.sin(a) * 0.043, 0.192, Math.cos(a) * 0.043], 0.0038, 7)); }
  h.put(own.pane, lathe([[0.03, 0.014], [0.036, 0.04], [0.026, 0.078], [0.005, 0.102], [0.026, 0.126], [0.036, 0.164], [0.03, 0.19]], 20, { fine: true })); h.put(own.plain, lathe([[0.029, 0.015], [0.03, 0.03], [0, 0.056]], 18, { fine: true }), [0, 0, 0], [0, 0, 0], 1, '#D8B070');
  for (let k = 0; k < 4; k += 1) platebox(d.on([0.56 + k * 0.075, shelf, 0.17], [0, 0, k === 3 ? -0.14 : 0]), at, 0.062, 0.17, 0.14, k * 3 + 2);
  for (let k = 0; k < 3; k += 1) d.put(own.plain, stone(0.03 + 0.012 * hash(k), k * 5 + 12), [0.98 + k * 0.085, shelf + 0.024, 0.12], [k, k * 2, 0], 1, STONES[(k * 3 + 1) % 8]);
  // Ink, two pens, a glass to read with, a brass rule, a blotter, a candle burnt low.
  d.put(own.plain, lathe([[0, 0], [0.03, 0], [0.033, 0.006], [0.033, 0.03], [0.02, 0.042], [0.014, 0.046], [0.014, 0.056], [0.017, 0.058], [0.011, 0.058], [0.011, 0.05]], 22, { fine: true }), [0.42, top + 0.002, 0.25], [0, 0, 0], 1, '#1C2C54');
  for (const [x, a, tone] of [[0.36, 0.5, '#7A1E18'], [-0.17, 1.9, '#20242C']]) { d.put(own.plain, bar([x, top + 0.011, 0.62], [x + Math.sin(a) * 0.13, top + 0.011, 0.62 - Math.abs(Math.cos(a)) * 0.13], 0.0045, 8, 0.0032), [0, 0, 0], [0, 0, 0], 1, tone); d.put(f.brass, bar([x, top + 0.011, 0.62], [x - Math.sin(a) * 0.024, top + 0.009, 0.62 + Math.abs(Math.cos(a)) * 0.024], 0.0044, 7, 0.0006)); }
  const g = d.on([-0.36, top + 0.008, 0.6], [0, 0.9, 0]);
  g.put(f.brass, hoop(0.047, 0.0045, 34, 8), [0, 0.004, 0], [Math.PI / 2, 0, 0]); g.put(own.pane, new THREE.CircleGeometry(0.045, 28).rotateX(-Math.PI / 2), [0, 0.005, 0]); g.put(own.plain, lathe([[0.005, 0.046], [0.009, 0.06], [0.0075, 0.12], [0.0105, 0.15], [0, 0.157]], 14, { fine: true }), [0, 0.004, 0], [Math.PI / 2, 0, 0], 1, '#E6D6B0');
  d.put(f.brass, slab(0.34, 0.026, 0.003, 0.001), [0.1, top + 0.007, 0.68], [-Math.PI / 2, 0, -0.05]); if (!plain) for (let k = 0; k < 24; k += 1) d.put(own.plain, slab(0.0012, k % 4 ? 0.006 : 0.012, 0.0004, 0.0002), [-0.05 + k * 0.0135, top + 0.0104, 0.69 - k * 0.0135 * 0.05 * -1 - (k % 4 ? 0 : 0.003)], [-Math.PI / 2, 0, -0.05], 1, '#1A120A');
  const c = d.on([-0.98, top, 0.27]);
  c.put(f.brass, lathe([[0, 0.002], [0.062, 0.002], [0.066, 0.012], [0.058, 0.01], [0.02, 0.008], [0.016, 0.02], [0.018, 0.034], [0.014, 0.034]], 28, { fine: true })); c.put(f.brass, hoop(0.017, 0.003, 18, 6), [0.077, 0.012, 0], [Math.PI / 2, 0, 0]);
  c.put(own.plain, lathe([[0.013, 0.02], [0.0145, 0.055], [0.0125, 0.075], [0.009, 0.071], [0, 0.07]], 16, { fine: true }), [0, 0, 0], [0, 0, 0], 1, '#F0E4C8'); c.put(own.plain, bar([0, 0.07, 0], [0.002, 0.082, 0], 0.001, 5), [0, 0, 0], [0, 0, 0], 1, '#141010');
  for (const [a, y] of [[0.4, 0.03], [2.2, 0.045], [4.3, 0.02]]) c.put(own.plain, bent([[Math.sin(a) * 0.012, 0.073, Math.cos(a) * 0.012], [Math.sin(a) * 0.016, 0.06, Math.cos(a) * 0.016], [Math.sin(a) * 0.0155, y, Math.cos(a) * 0.0155]], 0.0032, 6, 6), [0, 0, 0], [0, 0, 0], 1, '#EEE0C2');
}

///////////////
// The plates before their lamp
///////////////

// Six glass negatives stood in brass clips before a lit pane, each its own sheet with a green edge; under them a ledge
// of boxes, and a loupe on a jointed arm to go over them with.
export function platerack({ wall, f, own, plain }, exposed) {
  const at = { f, own }, b = wall.on([X(-15), 1.76, 0]), W = 1.36, H = 0.94;
  b.put(f.dark, slab(W + 0.1, H + 0.1, 0.05, 0.012, 4));
  const pane = basic('#FFE9C6'); pane.map = canvasTex(128, 96, (pen, w, h) => { const g = pen.createRadialGradient(w / 2, h * 0.52, 6, w / 2, h / 2, w * 0.62); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.6, '#D8BE96'); g.addColorStop(1, '#6A5036'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); });
  b.put(pane, new THREE.PlaneGeometry(W, H, 4, 1), [0, 0, 0.053]);
  b.put(f.walnut, moulded(W, H, [[-0.004, 0.05], [0, 0.11], [0.014, 0.13], [0.034, 0.134], [0.05, 0.12], [0.06, 0.1], [0.072, 0.09], [0.076, 0]]));
  const plates = basic('#FFFFFF'); plates.map = exposed;
  const [w, h] = [0.4, 0.4], edge = '#7FB098';
  for (let k = 0; k < 6; k += 1) {
    const x = ((k % 3) - 1) * 0.448, y = (k < 3 ? 1 : -1) * 0.232 - 0.004, p = b.on([x, y, 0.082 + 0.004 * hash(k)], [-0.035, 0, (hash(k * 7) - 0.5) * 0.045]);
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, ((k % 3) + 0.012 + uv.getX(i) * 0.976) / 3, (k < 3 ? 0.5 : 0) + (0.012 + uv.getY(i) * 0.976) / 2);
    p.put(plates, g, [0, 0, 0.0042]);
    p.put(own.plain, slab(w + 0.008, h + 0.008, 0.004, 0.0015), [0, 0, 0], [0, 0, 0], 1, edge);
    for (const s of [-1, 1]) { p.put(f.brass, slab(0.03, 0.02, 0.013, 0.004), [s * w * 0.32, -h / 2 - 0.004, -0.003]); p.put(f.brass, slab(0.013, 0.03, 0.01, 0.003), [s * w * 0.32, h / 2 - 0.002, -0.002]); }
  }
  b.put(f.brass, slab(W, 0.014, 0.1, 0.004, 3, true), [0, -0.007, 0.0]);
  // The ledge, on scrolled brackets, and what stands on it.
  const y0 = -0.62;
  b.put(f.walnut, run([[0, 0.012], [0.2, 0.012], [0.21, 0.006], [0.212, -0.006], [0.2, -0.014], [0.185, -0.018], [0, -0.018]], 1.5), [0, y0, 0]);
  for (const x of [-0.6, 0, 0.6]) b.put(f.walnut, bent([[x, y0 - 0.02, 0.17], [x, y0 - 0.06, 0.1], [x, y0 - 0.13, 0.05], [x, y0 - 0.16, 0.06]], 0.014, 8, 7));
  for (let k = 0, x = -0.7; k < 9; k += 1) { const t = 0.05 + 0.03 * hash(k * 3 + 1); if (k !== 5) platebox(b.on([x + t / 2, y0 + 0.012, 0.16], [0, 0, k === 4 ? -0.16 : 0]), at, t, 0.085 + 0.035 * hash(k * 5), 0.13, k * 7 + 4); x += t + (k === 4 ? 0.03 : 0.005); }
  for (let k = 0; k < 5; k += 1) b.put(own.plain, slab(0.115, 0.115, 0.003, 0.001), [0.16 + k * 0.018, y0 + 0.07, 0.06 + k * 0.006], [-0.16, 0.5, 0], 1, ['#6E93A0', '#B8905A', '#4E6A78', '#A8783E', '#86A0A8'][k]);
  b.put(own.plain, lathe([[0, 0], [0.048, 0], [0.05, 0.004], [0.05, 0.05], [0.046, 0.05], [0.045, 0.006]], 26, { fine: true }), [0.42, y0 + 0.012, 0.11], [0, 0, 0], 1, '#E8E4DA'); b.put(own.plain, new THREE.CircleGeometry(0.045, 24).rotateX(-Math.PI / 2), [0.42, y0 + 0.05, 0.11], [0, 0, 0], 1, '#5A2A1C');
  for (let k = 0; k < 3; k += 1) b.put(own.plain, lathe([[0, 0], [0.026, 0], [0.028, 0.004], [0.028, 0.07], [0.012, 0.086], [0.012, 0.104], [0.016, 0.105], [0.016, 0.118], [0, 0.12]], 20, { fine: true }), [0.54 + k * 0.066, y0 + 0.012, 0.09 + 0.03 * (k % 2)], [0, 0, 0], 1, ['#5A2C10', '#20343A', '#6A3A14'][k]);
  // The loupe's arm.
  b.put(f.brass, lathe([[0.022, 0], [0.022, 0.02], [0.012, 0.028], [0.012, 0.05], [0, 0.052]], 18, { fine: true }), [W / 2 + 0.05, 0.1, 0.1], [Math.PI / 2, 0, 0]);
  const elbow = [0.44, 0.3, 0.165], eye = [0.2, 0.17, 0.17];
  b.put(f.brass, bar([W / 2 + 0.05, 0.1, 0.143], elbow, 0.0055, 8)); b.put(f.brass, bar(elbow, eye, 0.0055, 8)); b.put(f.worn, lathe([[0.013, -0.012], [0.015, 0], [0.013, 0.012], [0, 0.014]], 16, { fine: true }), elbow, [Math.PI / 2, 0, 0]);
  b.put(f.brass, lathe([[0.056, -0.014], [0.061, -0.01], [0.061, 0.01], [0.056, 0.014], [0.053, 0], [0.056, -0.014]], 36, { fine: true }), [eye[0] - 0.05, eye[1] - 0.03, 0.17], [Math.PI / 2, 0, 0]); b.put(own.pane, new THREE.CircleGeometry(0.054, 30), [eye[0] - 0.05, eye[1] - 0.03, 0.172]);
  if (!plain) held(b, at, 0.2, 0.05, 24, [0, H / 2 + 0.035, 0.1345]);
}

///////////////
// The seat under the round window
///////////////

// A cushion buttoned down, w by d, swelling between its buttons, corded round its edge.
export function cushion(place, mat, w, d, tall, tint, buttons, cord = null, segs = [15, 9]) {
  const g = new THREE.PlaneGeometry(w, d, ...segs), p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), u = Math.abs(x) / (w / 2), v = Math.abs(y) / (d / 2);
    let z = tall * Math.max(0, 1 - u ** 6) ** 0.45 * Math.max(0, 1 - v ** 6) ** 0.45;
    for (const [bx, by] of buttons) z -= tall * 0.42 * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / 0.0016) + 0.004 * Math.exp(-(Math.min(Math.abs(x - bx), Math.abs(y - by)) ** 2) / 0.0001);
    p.setZ(i, Math.max(0, z));
  }
  g.computeVertexNormals();
  place.put(mat, g, [0, 0, 0], [0, 0, 0], 1, tint);
  if (cord) { const [a, b] = [w / 2 - 0.004, d / 2 - 0.004], c = 0.03; place.put(mat, bent([[-a + c, -b, 0.012], [a - c, -b, 0.012], [a, -b + c, 0.012], [a, b - c, 0.012], [a - c, b, 0.012], [-a + c, b, 0.012], [-a, b - c, 0.012], [-a, -b + c, 0.012]], 0.006, 32, 4, true), [0, 0, 0], [0, 0, 0], 1, cord); }
}
export function windowSeat(kit) {
  const { wall, drum, f, own, light, soft } = kit, wide = 2.5, deep = 0.42, top = 0.42, c = wall.on([X(WINDOW.a), 0, 0]);
  soft.put(...on(R - 0.3, WINDOW.a).filter((_, k) => k !== 1), 2.7, 1.0, WINDOW.a * RAD);
  c.put(f.dark, slab(wide, top - 0.03, deep - 0.04, 0.01, 6), [0, (top - 0.03) / 2, 0]);
  for (let j = 0; j < 5; j += 1) { const x = ((j + 0.5) / 5 - 0.5) * wide, long = wide / 5 + 0.002; c.put(f.walnut, run([[0, top], [deep, top], [deep + 0.012, top - 0.006], [deep + 0.014, top - 0.02], [deep + 0.004, top - 0.032], [deep - 0.02, top - 0.04]], long), [x, 0, 0]); c.put(f.dark, run([[deep - 0.04, 0.09], [deep - 0.015, 0.08], [deep - 0.01, 0.07], [deep - 0.01, 0]], long), [x, 0, 0]); }
  for (let k = 0; k < 4; k += 1) { const x = (k - 1.5) * (wide / 4); c.put(f.walnut, moulded(wide / 4 - 0.12, 0.2, [[-0.004, deep - 0.05], [0, deep - 0.036], [0.01, deep - 0.022], [0.022, deep - 0.03], [0.028, deep - 0.042]]), [x, 0.235, 0]); c.put(f.brass, lathe([[0.011, 0], [0.005, 0.008], [0.012, 0.02], [0, 0.026]], 14, { fine: true }), [x, 0.31, deep - 0.04], [Math.PI / 2, 0, 0]); }
  for (let k = 0; k < 3; k += 1) cushion(c.on([(k - 1) * (wide / 3), top + 0.002, deep / 2 + 0.005], [-Math.PI / 2, 0, 0]), f.hide, wide / 3 - 0.008, deep - 0.01, 0.078, ['#2A3E70', '#253864', '#2E4478'][k], [-0.24, 0, 0.24].flatMap((x) => [[x, 0.09], [x, -0.09]]), '#B88A3C');
  // A cushion worked with a star at one end, a blanket thrown down at the other, a book left on its face.
  const q = c.on([-1.02, top + 0.21, 0.13], [-0.32, 0.3, 0.16]);
  cushion(q, f.hide, 0.36, 0.36, 0.075, '#A8461E', [[0, 0]], '#D8B060', [14, 14]); cushion(q.on([0, 0, 0], [0, Math.PI, 0]), f.hide, 0.36, 0.36, 0.05, '#8A3414', []); q.put(f.hide, starry(8, 0.1, 0.04, 0.008), [0, 0, 0.044], [0, 0, 0], 1, '#E8C878');
  const b = new THREE.PlaneGeometry(0.42, 0.7, 14, 26), p = b.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const u = p.getX(i), v = 0.35 - p.getY(i), fold = 0.012 * Math.sin(u * 34 + v * 5) + 0.01 * Math.sin(u * 15 - v * 8); const z = v < 0.4 ? v : 0.4 + 0.055 * Math.sin(Math.min(1, (v - 0.4) / 0.09) * Math.PI / 2), y = v < 0.4 ? 0.096 + fold : 0.096 + fold * 0.4 - Math.max(0, v - 0.45); p.setXYZ(i, u * (1 + 0.1 * v), y, z + fold * (v < 0.4 ? 0.2 : 1)); }
  b.computeVertexNormals();
  const plaid = light(std('#FFFFFF', { rough: 0.95, flat: false, side: THREE.DoubleSide })); plaid.map = canvasTex(256, 384, (pen, w, h) => { pen.fillStyle = '#7A2418'; pen.fillRect(0, 0, w, h); for (const [n, tone, t] of [[4, 'rgba(20,40,70,0.55)', 26], [4, 'rgba(226,190,110,0.6)', 4], [8, 'rgba(24,60,44,0.4)', 9]]) for (let k = 0; k < n * 2; k += 1) { pen.fillStyle = tone; pen.fillRect(((k + 0.3) / n) * w, 0, t, h); pen.fillRect(0, ((k + 0.3) / n) * w, w, t); } for (let k = 0; k < h; k += 2) { pen.fillStyle = 'rgba(0,0,0,0.16)'; pen.fillRect(0, k, w, 1); } });
  c.put(plaid, b, [0.98, top, -0.005], [0, -0.06, 0]);
  const book = stock('observatory', 1500);
  book.one({ at: [X(WINDOW.a) + 0.2, top + 0.082, 0.25], turn: 0.5, lie: 'face' });
  book.done(drum, { bent: [0, R], light, glow: 0.02, rough: 0.6 });
}

///////////////
// The regulator
///////////////

function dialled(pen, w) {
  const c = w / 2, u = w / 512, ink = '#1A1410';
  const g = pen.createRadialGradient(c * 0.8, c * 0.7, 10, c, c, c); g.addColorStop(0, '#F4F0E2'); g.addColorStop(1, '#CFC6AC'); pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 150; k += 1) { pen.strokeStyle = 'rgba(90,70,40,0.07)'; pen.lineWidth = 1; pen.beginPath(); pen.arc(c, c, 6 + k * 1.7 * u, 0, TAU); pen.stroke(); }
  pen.strokeStyle = pen.fillStyle = ink;
  for (const [r, l] of [[246, 3], [212, 2], [150, 1.4]]) { pen.lineWidth = l * u; pen.beginPath(); pen.arc(c, c, r * u, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU, q = (k % 5 ? 230 : 214) * u; pen.lineWidth = (k % 5 ? 1.4 : 3.4) * u; pen.beginPath(); pen.moveTo(c + Math.sin(a) * q, c - Math.cos(a) * q); pen.lineTo(c + Math.sin(a) * 244 * u, c - Math.cos(a) * 244 * u); pen.stroke(); }
  ['XXIV', 'II', 'IV', 'VI', 'VIII', 'X', 'XII', 'XIV', 'XVI', 'XVIII', 'XX', 'XXII'].forEach((t, k) => around(pen, t, c, c, 176 * u, (k / 12) * TAU, '700 ' + Math.round(27 * u) + 'px ' + SERIF, ink));
  pen.fillStyle = '#122050'; pen.beginPath(); pen.arc(c, c + 74 * u, 48 * u, 0, TAU); pen.fill(); pen.fillStyle = '#E2B458'; for (let k = 0; k < 14; k += 1) star(pen, c + (hash(k) - 0.5) * 78 * u, c + 74 * u + (hash(k * 3) - 0.5) * 78 * u, 3.4 * u, 5, k); pen.fillStyle = '#F2E8CC'; pen.beginPath(); pen.arc(c + 12 * u, c + 66 * u, 17 * u, 0, TAU); pen.fill(); pen.strokeStyle = '#8A6424'; pen.lineWidth = 3 * u; pen.beginPath(); pen.arc(c, c + 74 * u, 48 * u, 0, TAU); pen.stroke();
  pen.fillStyle = ink; pen.textAlign = 'center'; pen.font = 'italic 700 ' + Math.round(19 * u) + 'px ' + SERIF; pen.fillText('Sidereal', c, c - 62 * u); pen.font = '700 ' + Math.round(13 * u) + 'px ' + SERIF; pen.fillText('and largely right', c, c - 42 * u);
  engrave(pen, 'eagle', c, c - 102 * u, 26 * u, { ink: '#5A4020' });
}
export function regulator(kit, a) {
  const { wall, f, own, light, soft } = kit, c = wall.on([X(a), 0, 0]);
  soft.put(...on(R - 0.18, a).filter((_, k) => k !== 1), 1.0, 0.9);
  // Its plinth, panelled, on bracket feet.
  c.put(f.dark, slab(0.56, 0.4, 0.32, 0.01), [0, 0.28, 0]);
  c.put(f.walnut, run([[0, 0.12], [0.33, 0.12], [0.35, 0.1], [0.352, 0.07], [0.34, 0.06]], 0.6), [0, 0, 0]);
  for (const s of [-1, 1]) c.put(f.walnut, slab(0.15, 0.09, 0.345, 0.02), [s * 0.225, 0.045, 0]);
  c.put(f.walnut, moulded(0.36, 0.22, [[-0.004, 0.31], [0, 0.324], [0.01, 0.336], [0.024, 0.33], [0.03, 0.318]]), [0, 0.29, 0]); c.put(f.walnut, slab(0.32, 0.18, 0.02, 0.018), [0, 0.29, 0.312], [0, 0, 0], 1, '#FFEBDA');
  c.put(f.walnut, run([[0, 0.56], [0.27, 0.56], [0.28, 0.54], [0.3, 0.525], [0.33, 0.515], [0.345, 0.5], [0.345, 0.475], [0.32, 0.47]], 0.61), [0, 0, 0]);
  // The trunk, glazed from top to bottom between quartered columns, and a silvered scale behind for the swing.
  c.put(f.dark, slab(0.46, 1.4, 0.03, 0.006), [0, 1.24, 0]);
  for (const s of [-1, 1]) {
    c.put(f.walnut, slab(0.052, 1.4, 0.245, 0.01), [s * 0.214, 1.24, 0]);
    c.put(f.walnut, lathe([[0.024, 0], [0.026, 0.02], [0.018, 0.03], [0.02, 0.05], [0.0175, 0.5], [0.0165, 0.86], [0.02, 0.88], [0.017, 0.895], [0.025, 0.915], [0.025, 0.93]], 20, { fine: true }), [s * 0.234, 0.57, 0.25]);
    for (const y of [0.565, 1.46]) c.put(f.brass, lathe([[0.027, 0], [0.029, 0.008], [0.027, 0.03], [0.021, 0.036]], 20, { fine: true }), [s * 0.234, y, 0.25]);
  }
  const scale = kit.scale(['3', '2', '1', '0', '1', '2', '3'], 10, 1024), tick = new THREE.PlaneGeometry(0.3, 0.032); c.put(scale, tick, [0, 0.655, 0.04], [0, 0, 0]);
  // Its door: a slender frame, a glass in it, hinges, an escutcheon.
  glazed(c, { f, own }, 0.32, 0.82, 0.246); for (const y of [0.68, 1.36]) c.put(f.brass, bar([-0.196, y, 0.25], [-0.196, y + 0.07, 0.25], 0.007, 9)); c.put(f.brass, lathe([[0.012, 0], [0.01, 0.005], [0, 0.006]], 14, { fine: true }), [0.182, 1.02, 0.256], [Math.PI / 2, 0, 0], [1, 1, 1.6]);
  // Two weights on their lines, one lower than the other, each with its pulley.
  for (const [x, y] of [[-0.105, 0.98], [0.105, 0.84]]) { c.put(f.brass, lathe([[0, -0.13], [0.03, -0.13], [0.033, -0.122], [0.033, 0.08], [0.03, 0.09], [0.01, 0.095], [0.006, 0.11], [0, 0.115]], 26, { fine: true }), [x, y, 0.17]); c.put(f.brass, lathe([[0.024, -0.006], [0.02, 0], [0.024, 0.006], [0, 0.007]], 20, { fine: true }), [x, y + 0.13, 0.17], [Math.PI / 2, 0, 0]); for (const s of [-0.021, 0.021]) c.put(own.plain, bar([x + s, y + 0.13, 0.17], [x + s, 1.52, 0.17], 0.0014, 4), [0, 0, 0], [0, 0, 0], 1, '#C8A878'); }
  // The hood: columns with caps of brass before a square of walnut, the dial deep in its bezel, a broken arch and three balls.
  c.put(f.walnut, run([[0, 1.47], [0.27, 1.47], [0.29, 1.455], [0.32, 1.445], [0.335, 1.43], [0.33, 1.41], [0.27, 1.4]], 0.6), [0, 0, 0]);
  for (const s of [-1, 1]) { c.put(f.walnut, slab(0.075, 0.46, 0.25, 0.008), [s * 0.232, 1.7, 0]); c.put(f.walnut, lathe([[0.02, 0], [0.0225, 0.012], [0.0165, 0.02], [0.018, 0.2], [0.0155, 0.38], [0.02, 0.39], [0.024, 0.402], [0.024, 0.41]], 20, { fine: true }), [s * 0.25, 1.49, 0.285]); for (const y of [1.476, 1.888]) c.put(f.brass, lathe([[0.027, 0], [0.029, 0.007], [0.025, 0.018], [0.019, 0.022]], 20, { fine: true }), [s * 0.25, y, 0.285]); }
  for (const s of [-1, 1]) for (const v of [-1, 1]) c.put(f.brass, starry(6, 0.035, 0.013, 0.007), [s * 0.158, 1.68 + v * 0.158, 0.206]);
  c.put(f.dark, slab(0.4, 0.44, 0.012, 0.004), [0, 1.69, 0.194]);
  const face = light(std('#FFFFFF', { rough: 0.3, metal: 0.25, flat: false })); face.map = canvasTex(640, 640, dialled);
  c.put(face, new THREE.CircleGeometry(0.17, 56), [0, 1.68, 0.2155]);
  c.put(f.brass, lathe([[0.196, 0.205], [0.196, 0.224], [0.188, 0.236], [0.176, 0.236], [0.168, 0.224], [0.166, 0.214]], 56, { fine: true }), [0, 1.68, 0], [Math.PI / 2, 0, 0]);
  c.put(own.pane, new THREE.CircleGeometry(0.172, 40), [0, 1.68, 0.234]);
  c.put(f.walnut, run([[0, 1.985], [0.31, 1.985], [0.335, 1.975], [0.34, 1.958], [0.325, 1.942], [0.3, 1.932], [0.29, 1.915], [0.25, 1.91]], 0.62), [0, 0, 0]);
  const arch = new THREE.Shape(); arch.moveTo(-0.3, 0); arch.lineTo(0.3, 0); arch.lineTo(0.3, 0.04); arch.bezierCurveTo(0.2, 0.05, 0.16, 0.19, 0.06, 0.2); arch.bezierCurveTo(0.03, 0.2, 0.03, 0.15, 0.055, 0.14); arch.lineTo(0.04, 0.07); arch.lineTo(-0.04, 0.07); arch.lineTo(-0.055, 0.14); arch.bezierCurveTo(-0.03, 0.15, -0.03, 0.2, -0.06, 0.2); arch.bezierCurveTo(-0.16, 0.19, -0.2, 0.05, -0.3, 0.04); arch.closePath();
  c.put(f.walnut, new THREE.ExtrudeGeometry(arch, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 9 }), [0, 1.99, 0.235]);
  for (const s of [-1, 1]) c.put(f.brass, lathe([[0.024, 0], [0.028, 0.004], [0.012, 0.012], [0, 0.014]], 18, { fine: true }), [s * 0.057, 2.16, 0.293], [Math.PI / 2, 0, 0]);
  for (const [x, y] of [[-0.27, 2.03], [0, 2.06], [0.27, 2.03]]) c.put(f.brass, lathe([[0.02, 0], [0.024, 0.008], [0.009, 0.018], [0.009, 0.03], [0.024, 0.042], [0.03, 0.062], [0.024, 0.082], [0.008, 0.094], [0.005, 0.12], [0, 0.135]], 20, { fine: true }), [x, y, 0.265]);
  held(c, { f, own }, 0.12, 0.03, 32, [0, 0.505, 0.3455]);
}

///////////////
// By the stair's foot
///////////////

// It is cold in the dome with the slit open: a rail of hooks, a greatcoat on one with its folds hanging, a knitted
// hat, and glasses on their strap for whatever is too near for the telescope.
export function coathooks({ wall, f, own, light }, a) {
  const c = wall.on([X(a), 0, 0]), y = 2.2;
  c.put(f.walnut, slab(0.92, 0.12, 0.026, 0.012, 3, true), [0, y, 0.0]);
  c.put(f.brass, slab(0.88, 0.006, 0.029, 0.002, 3, true), [0, y - 0.045, 0]);
  const hooks = [-0.36, -0.1, 0.18, 0.38];
  for (const x of hooks) { c.put(f.brass, lathe([[0.024, 0.026], [0.022, 0.032], [0, 0.034]], 16, { fine: true }), [x, y, 0], [Math.PI / 2, 0, 0]); c.put(f.brass, bent([[x, y, 0.03], [x, y - 0.03, 0.055], [x, y - 0.035, 0.09], [x, y + 0.012, 0.112]], 0.0055, 8, 5)); c.put(f.brass, new THREE.SphereGeometry(0.011, 8, 6), [x, y + 0.016, 0.113]); }
  // The coat, from its loop to its hem: round the shoulders, then falling in pleats that deepen as they go down.
  const cloth = light(std('#FFFFFF', { rough: 0.95, flat: false })); cloth.vertexColors = true;
  cloth.map = canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#D8D0C4'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 128; k += 1) for (let j = 0; j < 128; j += 1) if ((k + j) % 4 < 2) { pen.fillStyle = hash(k * 131 + j) > 0.5 ? 'rgba(20,14,10,0.22)' : 'rgba(20,14,10,0.12)'; pen.fillRect(k * 2, j * 2, 2, 2); } });
  cloth.map.wrapS = cloth.map.wrapT = THREE.RepeatWrapping; cloth.map.repeat.set(3, 5);
  const tone = '#4A3A30', x0 = -0.1, top = y - 0.05, long = 1.18, N = 40, M = 16, position = [], uv = [], index = [];
  const along = (list, v) => { for (let k = 1; k < list.length; k += 1) if (v <= list[k][0]) { const [a0, b0] = list[k - 1], [a1, b1] = list[k], t = (v - a0) / (a1 - a0); return b0 + (b1 - b0) * t * t * (3 - 2 * t); } return list.at(-1)[1]; };
  for (let i = 0; i <= M; i += 1) for (let j = 0; j <= N; j += 1) {
    const v = i / M, q = Math.PI * (1.08 - 1.16 * (j / N)), fold = along([[0, 0], [0.2, 0.004], [0.5, 0.014], [1, 0.03]], v), slack = Math.sin(q * 11 + 1.3 * Math.sin(v * 5) + 2) + 0.5 * Math.sin(q * 23 + v * 4);
    const wide = along([[0, 0.05], [0.07, 0.15], [0.14, 0.205], [0.45, 0.19], [1, 0.25]], v), deep = along([[0, 0.05], [0.14, 0.075], [0.5, 0.09], [1, 0.125]], v), open = 0.018 * Math.exp(-(((q - Math.PI / 2 + 0.08) / 0.05) ** 2)) * along([[0, 0], [0.2, 1], [1, 1.4]], v);
    position.push(x0 + Math.cos(q) * (wide + fold * slack * 0.6), top - v * long + 0.012 * Math.sin(q * 5) * v, 0.095 + Math.max(-0.01, Math.sin(q) * (deep + fold * slack) - open)); uv.push(j / N, v);
    if (i && j) { const d = i * (N + 1) + j, e = d - 1, b = d - N - 1, h = b - 1; index.push(h, e, d, h, d, b); }
  }
  const coat = new THREE.BufferGeometry(); coat.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); coat.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); coat.setIndex(index); coat.computeVertexNormals();
  c.put(cloth, coat, [0, 0, 0], [0, 0, 0], 1, tone);
  for (const s of [-1, 1]) {
    c.put(cloth, bent([[x0 + s * 0.15, top - 0.12, 0.13], [x0 + s * 0.215, top - 0.24, 0.14], [x0 + s * 0.235, top - 0.44, 0.15], [x0 + s * 0.222, top - 0.68, 0.17]], 0.05, 9, 10), [0, 0, 0], [0, 0, 0], 1, tone);
    c.put(cloth, lathe([[0.053, 0], [0.057, 0.01], [0.057, 0.07], [0.05, 0.075]], 18, { fine: true }), [x0 + s * 0.222, top - 0.7, 0.172], [0.08, 0, s * -0.05], 1, '#3A2C24');
    const lapel = new THREE.Shape(); lapel.moveTo(0, 0); lapel.lineTo(s * 0.03, 0.02); lapel.lineTo(s * 0.105, -0.05); lapel.lineTo(s * 0.075, -0.09); lapel.lineTo(s * 0.092, -0.11); lapel.lineTo(0, -0.3); lapel.closePath();
    c.put(cloth, new THREE.ExtrudeGeometry(lapel, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), [x0 + s * 0.008, top - 0.06, 0.155], [-0.13, s * 0.3, 0], 1, '#54423A');
    for (let k = 0; k < 4; k += 1) c.put(f.brass, lathe([[0.012, 0], [0.012, 0.004], [0.006, 0.007], [0, 0.0065]], 14, { fine: true }), [x0 + s * 0.052, top - 0.42 - k * 0.12, 0.2 + k * 0.012], [Math.PI / 2, 0, 0]);
    c.put(cloth, slab(0.12, 0.05, 0.012, 0.005), [x0 + s * 0.125, top - 0.72, 0.185], [0, s * 0.62, 0], 1, '#54423A');
  }
  c.put(cloth, bent([[x0 - 0.075, top - 0.05, 0.12], [x0 - 0.06, top + 0.012, 0.1], [x0, top + 0.03, 0.09], [x0 + 0.06, top + 0.012, 0.1], [x0 + 0.075, top - 0.05, 0.12]], 0.02, 16, 8), [0, 0, 0], [0, 0, 0], 1, '#54423A');
  // The hat, ribbed, with a bobble that has seen better nights.
  c.put(own.plain, lathe([[0.098, 0], [0.104, 0.02], [0.1, 0.055], [0.098, 0.06], [0.094, 0.11], [0.07, 0.165], [0.02, 0.195], [0, 0.197]], 40, { fine: true, flutes: [20, 0.007, 0, 0.17] }), [0.2, y - 0.2, 0.115], [0.35, 0, -0.1], 1, '#8A3A22');
  c.put(own.plain, lathe([[0.101, 0.026], [0.107, 0.03], [0.105, 0.05], [0.1, 0.054]], 26, { fine: true }), [0.2, y - 0.2, 0.115], [0.35, 0, -0.1], 1, '#D8B878'); c.put(own.plain, stone(0.036, 77), [0.18, y + 0.0, 0.182], [0, 0, 0], 1, '#E0CDA0');
  // The glasses.
  const g = c.on([0.385, y - 0.36, 0.09], [0.1, -0.2, 0.05]);
  for (const s of [-1, 1]) { g.put(own.plain, lathe([[0.031, 0], [0.033, 0.006], [0.031, 0.05], [0.022, 0.075], [0.022, 0.12]], 22, { fine: true }), [s * 0.036, 0, 0], [0, 0, 0], 1, '#1C1714'); g.put(f.brass, lathe([[0.024, 0.116], [0.025, 0.122], [0.025, 0.142], [0.02, 0.146], [0.012, 0.14]], 20, { fine: true }), [s * 0.036, 0, 0]); g.put(f.brass, lathe([[0.0335, 0], [0.0345, 0.003], [0.0335, 0.008]], 22, { fine: true }), [s * 0.036, 0, 0]); g.put(own.plain, bent([[s * 0.058, 0.09, 0], [s * 0.05, 0.22, -0.01], [0, 0.35, 0.012]], 0.003, 10, 5), [0, 0, 0], [0, 0, 0], 1, '#3A2418'); }
  g.put(f.brass, bar([0, 0.03, 0], [0, 0.11, 0], 0.008, 10)); g.put(f.worn, lathe([[0.013, 0.06], [0.015, 0.066], [0.015, 0.078], [0.013, 0.084]], 14, { fine: true }));
}

///////////////
// Up on the gallery
///////////////

// Low cases along the gallery's wall, between its piers, for what will not go on the shelves below.
export function lofted(kit, y, bays) {
  const { wall, drum, f, own, light, plain } = kit, at = { f, own }, deep = 0.182, high = 0.92, books = stock('observatory', 1520), inside = f.inside(R - deep + 0.05);
  bays.forEach(([a, wide], n) => {
    const x0 = X(a), c = wall.on([x0, y, 0]);
    c.put(inside, new THREE.PlaneGeometry(wide, high, 3, 1), [0, high / 2, 0.012]);
    for (const s of [-1, 0, 1]) c.put(f.walnut, slab(0.032, high, deep, 0.006), [s * (wide / 2 - 0.016), high / 2, 0], [0, 0, 0], 1, '#F0DCCC');
    for (let j = 0; j < 2; j += 1) c.put(f.walnut, run([[0, high + 0.03], [deep + 0.012, high + 0.03], [deep + 0.02, high + 0.022], [deep + 0.018, high + 0.008], [deep, high - 0.004], [deep - 0.02, high - 0.02]], wide / 2 + 0.01), [(j - 0.5) * (wide / 2), 0, 0]);
    c.put(f.dark, slab(wide, 0.08, deep + 0.008, 0.01, 3, true), [0, 0.04, 0]);
    for (const up of [0.08, 0.49]) { c.put(f.walnut, slab(wide - 0.03, 0.022, deep - 0.006, 0.006, 3, true), [0, up, 0]); for (const s of [-1, 1]) { const from = x0 + (s < 0 ? -wide / 2 + 0.036 : 0.02); if ((n + (up > 0.4) + (s > 0)) % 4) books.shelf({ at: [from, y + up + 0.012, deep - 0.012], long: wide / 2 - 0.056, tall: up > 0.4 ? 0.38 : 0.37, deep: 0.16, heads: true, gaps: 0.02, piles: 0.06 }); else { let x = from - x0; for (let j = 0; x < from - x0 + wide / 2 - 0.12; j += 1) { const t = 0.05 + 0.035 * hash(j * 3 + n); platebox(c.on([x + t / 2, up + 0.012, deep - 0.01]), at, t, 0.2 + 0.13 * hash(j * 5 + n), 0.15, j * 3 + n * 5, false); x += t + 0.004; } } } }
    // On top, a few things each.
    const lid = high + 0.03;
    if (n % 3 === 0) { for (let j = 0; j < 4; j += 1) eyepiece(c.on([-0.5 + j * 0.09, lid, 0.1]), at, 0.026 + 0.008 * hash(j), 0.1 + 0.07 * hash(j * 3), j + n); const s = c.on([0.35, lid, 0.1]); s.put(f.brass, lathe([[0.06, 0], [0.062, 0.008], [0.02, 0.016], [0.008, 0.03], [0.008, 0.2]], 24, { fine: true })); s.put(f.brass, lathe([[0.022, -0.16], [0.022, -0.02], [0.028, -0.01], [0.028, 0.16], [0.033, 0.165], [0.033, 0.19], [0.026, 0.19]], 22, { fine: true }), [0, 0.215, 0], [0.2, 0.5, 1.15]); }
    else if (n % 3 === 1) { for (let j = 0; j < 3; j += 1) c.put(own.plain, stone(0.045 + 0.02 * hash(j + n), j * 3 + n), [-0.4 + j * 0.16, lid + 0.036, 0.1], [j, n, 0], 1, STONES[(j + n) % 8]); held(c, at, 0.11, 0.0275, 10, [-0.08, lid + 0.016, 0.16]); for (const [r, z] of [[0.1, 0], [0.075, 0.9], [0.055, 1.7]]) c.put(f.brass, hoop(r, 0.004, 32, 5), [0.4, lid + 0.13, 0.1], [0.3, z, 0]); c.put(f.brass, lathe([[0.05, 0], [0.05, 0.008], [0.01, 0.02], [0.006, 0.034]], 22, { fine: true }), [0.4, lid, 0.1]); }
    else { for (let j = 0; j < 5; j += 1) platebox(c.on([-0.6 + j * 0.074, lid, 0.15], [0, 0, j === 4 ? -0.17 : 0]), at, 0.064, 0.16 + 0.03 * hash(j), 0.13, j * 5 + n); c.put(own.plain, lathe([[0, 0], [0.05, 0], [0.052, 0.02], [0.04, 0.12], [0.03, 0.15], [0.036, 0.17], [0.03, 0.17], [0.026, 0.15]], 24, { fine: true }), [0.42, lid, 0.09], [0, 0, 0], 1, '#33465A'); for (const [r, v] of [[0.0525, 0.022], [0.0465, 0.08], [0.0335, 0.148]]) c.put(f.brass, hoop(r, 0.0025, 26, 4), [0.42, lid + v, 0.09], [Math.PI / 2, 0, 0]); }
  });
  books.done(drum, { bent: [0, R], light, deep: R - deep + 0.04, glow: 0.02, rough: 0.6 });
  return plain;
}
