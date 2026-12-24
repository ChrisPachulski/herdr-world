// The bathroom, behind its sonic door (kit.js has the room's coordinates): a copper slipper bath on
// claw feet under a stained-glass window whose evening falls through it over everything, a basin and
// a real looking glass, a geyser and its pipes, towels on a hot rail, ferns, steam.
import { THREE, std, basic, canvasTex, lighting, shadows, heap, FLOOR_UP, FRONT } from './kit.js';
import { coral, gallifreyan, ring, disc } from '../../kit.js';
import { sheet, moulding, plump, crew, thrown, trailing, fringe, drawWalnut, hash } from '../../props/bedroom-kit.js';
import { TAU, LOW, PAGE, skin, grey, gloss, tiles, plaster, beaten, walls, run, arch, swept, mirrored, daylight, clear, looking, coralSkin, limbs, cloth, turned, bead, bar, ball, hoop, post, rosette, block } from './glazed.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const WINDOW = { w: 2.0, h: 1.86, sill: 1.24 };
const BATH = { x: 0.12, z: -1.0, long: 0.88, wide: 0.4, water: 0.47 };   // z out from the back wall
const DADO = 1.2;
const FRIEZE = 0.24;
const RAIL = 2.68;

///////////////
// Drawings
///////////////

// The floor: hexagons of white and black marble, a third of them black, each with its own veins.
const HEX = { w: 0.12, cols: 6, rows: 8 };
HEX.per = [HEX.w * HEX.cols, HEX.w * 0.8660254 * HEX.rows];
function drawHexes(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#4E463C' : what === 'height' ? grey(0.2) : gloss(0.75);
  pen.fillRect(0, 0, w, h);
  const [sx, sy] = [w / HEX.per[0], h / HEX.per[1]];
  const r = (HEX.w / Math.sqrt(3)) * 0.965;
  for (let row = -1; row <= HEX.rows; row += 1) for (let col = -1; col <= HEX.cols; col += 1) {
    const [i, j] = [(col + HEX.cols) % HEX.cols, (row + HEX.rows) % HEX.rows];
    const k = i + j * HEX.cols;
    const black = (((i - (j - (j % 2)) / 2 - j) % 3) + 3) % 3 === 0;
    const [x, y] = [(col + (j % 2 ? 0.5 : 0)) * HEX.w, row * HEX.w * 0.8660254];
    const path = (s) => { pen.beginPath(); for (let c = 0; c < 6; c += 1) { const a = Math.PI / 6 + (c * Math.PI) / 3; pen.lineTo((x + Math.cos(a) * r * s) * sx, (y + Math.sin(a) * r * s) * sy); } pen.closePath(); };
    if (what === 'gloss') { path(1); pen.fillStyle = gloss((black ? 0.1 : 0.14) + 0.12 * hash(k * 3.7)); pen.fill(); continue; }
    if (what === 'height') { for (let s = 0; s < 4; s += 1) { path(1 - s * 0.02); pen.fillStyle = grey(0.45 + 0.05 * s + 0.03 * hash(k * 5.1)); pen.fill(); } continue; }
    pen.save();
    path(1);
    pen.clip();
    const l = black ? 8 + 4 * hash(k * 2.3) : 80 + 9 * hash(k * 2.3);
    pen.fillStyle = black ? `hsl(${200 + 20 * hash(k)},14%,${l}%)` : `hsl(${34 + 10 * hash(k)},22%,${l}%)`;
    pen.fillRect((x - r) * sx, (y - r) * sy, 2 * r * sx, 2 * r * sy);
    for (let v = 0; v < 7; v += 1) {
      const a = hash(k * 7.1 + v * 0.3) * 0.9 + hash(k * 3) * TAU;
      let [p, q] = [x - Math.cos(a) * r * 1.2 + (hash(k * 9 + v) - 0.5) * r * 1.8, y - Math.sin(a) * r * 1.2 + (hash(k * 4 + v * 3) - 0.5) * r * 1.8];
      pen.strokeStyle = black ? `rgba(214,196,160,${0.1 + 0.3 * hash(k + v * 5)})` : `rgba(96,92,96,${0.08 + 0.22 * hash(k + v * 5)})`;
      pen.lineWidth = (0.4 + 2.2 * hash(k * 5 + v * 2) ** 3) * (w / 1024);
      pen.beginPath();
      for (let s = 0; s < 9; s += 1) { pen.lineTo(p * sx, q * sy); p += Math.cos(a + (hash(k * 6 + v * 11 + s) - 0.5) * 1.7) * r * 0.3; q += Math.sin(a + (hash(k * 6 + v * 11 + s) - 0.5) * 1.7) * r * 0.3; }
      pen.stroke();
    }
    pen.restore();
    path(0.985);
    pen.strokeStyle = black ? 'rgba(150,140,120,0.35)' : 'rgba(255,252,240,0.7)';
    pen.lineWidth = 1.6 * (w / 1024);
    pen.stroke();
  }
}

// The frieze over the dado: tube-lined poppies on long whiplash stems, red and then gold, two to a drawing.
function drawPoppies(pen, w, h, what) {
  const colour = what === 'colour';
  const high = what === 'height';
  pen.fillStyle = colour ? '#0E3A44' : high ? grey(0.4) : gloss(0.16);
  pen.fillRect(0, 0, w, h);
  if (colour) { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(38,120,120,0.55)'); g.addColorStop(1, 'rgba(6,26,40,0.4)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
  const line = (path, wide) => { pen.lineCap = 'round'; for (const [k, a] of high ? [[2, 0.35], [1.2, 0.6], [0.6, 1]] : [[1, 1]]) { pen.lineWidth = wide * k; pen.strokeStyle = colour ? '#D8B878' : high ? `rgba(240,240,240,${a})` : gloss(0.3, 0.6); pen.beginPath(); path(); pen.stroke(); } };
  const fill = (path, ink, up) => { pen.fillStyle = colour ? ink : high ? grey(up) : gloss(0.12); pen.beginPath(); path(); pen.fill(); };
  const n = w / 2;
  for (let half = -1; half < 3; half += 1) {
    const x = (half + 0.5) * n;
    const odd = ((half % 2) + 2) % 2;
    const reds = odd ? ['#E8A02C', '#F4C860', '#9A4E12'] : ['#C2301C', '#EE6A3A', '#6E1210'];
    // The stem, over and down to the next flower.
    line(() => { pen.moveTo(x, h * 0.42); pen.bezierCurveTo(x + n * 0.1, h * 1.12, x + n * 0.5, h * 0.96, x + n * 0.5, h * 0.55); pen.bezierCurveTo(x + n * 0.5, h * 0.12, x + n * 0.74, h * 0.12, x + n * 0.72, h * 0.4); }, h * 0.022);
    for (const s of [-1, 1]) {
      const leaf = () => { pen.moveTo(x + s * n * 0.1, h * 0.9); pen.quadraticCurveTo(x + s * n * 0.2, h * 0.5, x + s * n * 0.42, h * 0.32); pen.quadraticCurveTo(x + s * n * 0.4, h * 0.74, x + s * n * 0.1, h * 0.9); };
      fill(leaf, s > 0 ? '#3E7A4A' : '#2C6446', 0.5);
      line(leaf, h * 0.014);
      line(() => { pen.moveTo(x + s * n * 0.12, h * 0.86); pen.quadraticCurveTo(x + s * n * 0.26, h * 0.62, x + s * n * 0.38, h * 0.38); }, h * 0.008);
    }
    for (let p = 0; p < 6; p += 1) {
      const a = (p / 6) * TAU + 0.3 * odd;
      const [px, py] = [x + Math.cos(a) * h * 0.15, h * 0.42 + Math.sin(a) * h * 0.14];
      const petal = () => pen.ellipse(px, py, h * 0.17, h * 0.13, a + Math.PI / 2, 0, TAU);
      if (colour) { const g = pen.createRadialGradient(x, h * 0.42, 0, x, h * 0.42, h * 0.32); g.addColorStop(0, reds[2]); g.addColorStop(0.45, reds[0]); g.addColorStop(1, reds[1]); pen.fillStyle = g; pen.beginPath(); petal(); pen.fill(); } else fill(petal, '', 0.62);
      line(petal, h * 0.014);
    }
    fill(() => pen.arc(x, h * 0.42, h * 0.075, 0, TAU), '#1C1410', 0.8);
    line(() => pen.arc(x, h * 0.42, h * 0.075, 0, TAU), h * 0.014);
    for (let s = 0; s < 12; s += 1) fill(() => pen.arc(x + Math.cos((s / 12) * TAU) * h * 0.115, h * 0.42 + Math.sin((s / 12) * TAU) * h * 0.115, h * 0.012, 0, TAU), '#F2D88A', 0.9);
  }
  for (const y of [0.03, 0.97]) line(() => { pen.moveTo(0, h * y); pen.lineTo(w, h * y); }, h * 0.03);
  for (const x of [0, n, w]) { pen.fillStyle = colour ? 'rgba(4,14,20,0.7)' : high ? grey(0.1) : gloss(0.6); pen.fillRect(x - h * 0.008, 0, h * 0.016, h); }
}

// The window: a burnt-orange evening with two suns, a city under its dome, silver-leaved trees and red
// grass, leaded in small panes. Drawn w by h over the window's whole width and height, black outside its arch.
function drawEvening(pen, w, h) {
  const colour = true;
  const m = w / WINDOW.w;                           // pixels to a metre
  const Y = (y) => h - y * m;
  pen.fillStyle = colour ? '#000000' : grey(0.45);
  pen.fillRect(0, 0, w, h);
  const outline = arch(WINDOW.w, WINDOW.h, 40).map(([x, y]) => [w / 2 + x * m, Y(y)]);
  const trace = (points, close = true) => { pen.beginPath(); points.forEach(([x, y]) => pen.lineTo(x, y)); if (close) pen.closePath(); };
  const lead = m * 0.011;
  let made = 0;
  // One pane: its colour streaked and mottled as pot-metal glass is, then its lead.
  const pane = (path, [hue, sat, light], wide = lead) => {
    made += 1;
    const k = made;
    if (colour) {
      const l = light * (0.86 + 0.28 * hash(k * 3.7));
      const g = pen.createLinearGradient(w * hash(k), 0, w * hash(k) + m * 0.3, m * 0.5);
      const tone = (d) => `hsl(${hue + (hash(k * 5.1) - 0.5) * 9},${sat}%,${clamp(l * d, 0, 96)}%)`;
      for (const [t, d] of [[0, 1], [0.35, 1.16], [0.6, 0.88], [1, 1.08]]) g.addColorStop(t, tone(d));
      pen.fillStyle = g;
    } else pen.fillStyle = grey(0.42 + 0.16 * hash(k * 2.9));
    path();
    pen.fill();
    pen.strokeStyle = colour ? '#0A0705' : grey(1);
    pen.lineWidth = colour ? wide : wide * 0.8;
    path();
    pen.stroke();
  };
  const poly = (points, tint, wide) => pane(() => trace(points), tint, wide);
  pen.lineJoin = 'round';
  pen.save();
  trace(outline);
  pen.clip();
  // The sky, in rays from the greater sun and rings round it: gold to orange, to crimson, to violet.
  const sun = [w / 2 + 0.34 * m, Y(0.98)];
  const rings = [0, 0.17, 0.3, 0.44, 0.6, 0.78, 0.98, 1.22, 1.5];
  const inks = [[46, 100, 80], [44, 100, 68], [38, 98, 60], [31, 96, 54], [24, 94, 48], [15, 88, 43], [4, 76, 38], [338, 62, 32]];
  for (let r = 0; r < rings.length - 1; r += 1) {
    const many = r < 1 ? 1 : 10 + r * 3;
    for (let a = 0; a < many; a += 1) {
      const at = (q, s) => { const t = ((a + q) / many) * TAU + 0.12 * r; return [sun[0] + Math.cos(t) * rings[r + s] * m * (1 + 0.03 * Math.sin(t * 7 + r)), sun[1] - Math.sin(t) * rings[r + s] * m * (1 + 0.03 * Math.sin(t * 7 + r))]; };
      if (r === 0) pane(() => { pen.beginPath(); pen.arc(...sun, rings[1] * m, 0, TAU); }, inks[0]);
      else poly([at(0, 0), at(0.5, 0), at(1, 0), at(1, 1), at(0.5, 1), at(0, 1)], inks[r]);
    }
  }
  pane(() => { pen.beginPath(); pen.arc(w / 2 - 0.42 * m, Y(1.42), 0.085 * m, 0, TAU); }, [48, 100, 84]);
  pane(() => { pen.beginPath(); pen.arc(w / 2 - 0.42 * m, Y(1.42), 0.135 * m, 0, TAU); pen.arc(w / 2 - 0.42 * m, Y(1.42), 0.09 * m, 0, TAU, true); }, [36, 96, 60]);
  // Clouds: long lenses of rose and cream.
  for (const [x, y, l, t] of [[-0.62, 1.12, 0.4, 0.05], [0.62, 1.42, 0.34, 0.045], [-0.1, 1.62, 0.36, 0.04], [0.8, 1.16, 0.3, 0.04], [-0.25, 1.23, 0.24, 0.035]]) {
    for (let s = 0; s < 3; s += 1) { const [x0, x1] = [x - l + (2 * l * s) / 3, x - l + (2 * l * (s + 1)) / 3]; const e = (q) => t * Math.sqrt(Math.max(0, 1 - ((q - x) / l) ** 2)); poly([0, 0.5, 1].map((q) => mix(x0, x1, q)).map((q) => [w / 2 + q * m, Y(y + e(q))]).concat([1, 0.5, 0].map((q) => mix(x0, x1, q)).map((q) => [w / 2 + q * m, Y(y - e(q) * 0.6)])), [[350, 60, 62], [18, 80, 70], [330, 46, 52]][s]); }
  }
  // Mountains, three ranges, each darker and nearer.
  const range = (base, high, seed, tint, many) => {
    const top = (x) => base + high * (0.5 + 0.5 * Math.sin(x * 3.1 + seed)) * (0.6 + 0.4 * Math.sin(x * 7.7 + seed * 2)) + 0.035 * Math.sin(x * 23 + seed);
    for (let i = 0; i < many; i += 1) {
      const [x0, x1] = [-1 + (2 * i) / many, -1 + (2 * (i + 1)) / many];
      const mid = (x0 + x1) / 2 + 0.03 * Math.sin(i * 5);
      poly([[x0, top(x0)], [mid, top(mid) + 0.02], [mid - 0.03, 0.2]].map(([x, y]) => [w / 2 + x * m, Y(y)]).concat([[w / 2 + x0 * m, Y(0.2)]]), [tint[0], tint[1], tint[2] * 1.25]);
      poly([[mid, top(mid) + 0.02], [x1, top(x1)], [x1, 0.2], [mid - 0.03, 0.2]].map(([x, y]) => [w / 2 + x * m, Y(y)]), tint);
    }
  };
  range(0.62, 0.3, 1.2, [312, 26, 34], 9);
  range(0.52, 0.2, 3.1, [338, 42, 25], 11);
  // The city: tall spires, and the glass over them.
  const [cx, cy] = [-0.16, 0.5];
  for (const [x, t, k] of [[-0.24, 0.24, 0.034], [-0.17, 0.38, 0.036], [-0.09, 0.5, 0.04], [0, 0.62, 0.05], [0.09, 0.46, 0.038], [0.17, 0.35, 0.036], [0.24, 0.22, 0.034]]) {
    poly([[x - k, 0], [x - k * 0.7, t * 0.6], [x, t], [x, 0]].map(([p, q]) => [w / 2 + (cx + p) * m, Y(cy + q)]), [40, 90, 72], lead * 0.7);
    poly([[x, 0], [x, t], [x + k * 0.7, t * 0.6], [x + k, 0]].map(([p, q]) => [w / 2 + (cx + p) * m, Y(cy + q)]), [24, 82, 50], lead * 0.7);
  }
  if (colour) { const g = pen.createRadialGradient(w / 2 + (cx + 0.1) * m, Y(cy + 0.42), 0, w / 2 + cx * m, Y(cy + 0.24), 0.46 * m); g.addColorStop(0, 'rgba(255,246,214,0.55)'); g.addColorStop(0.6, 'rgba(255,214,150,0.12)'); g.addColorStop(1, 'rgba(190,240,240,0.4)'); pen.fillStyle = g; pen.beginPath(); pen.arc(w / 2 + cx * m, Y(cy + 0.26), 0.42 * m, 0, TAU); pen.fill(); }
  pen.strokeStyle = colour ? '#0A0705' : grey(1);
  pen.lineWidth = lead;
  ring(pen, w / 2 + cx * m, Y(cy + 0.26), 0.42 * m);
  for (const k of [-0.62, 0.62]) { pen.beginPath(); pen.ellipse(w / 2 + cx * m, Y(cy + 0.26), Math.abs(k) * 0.42 * m, 0.42 * m, 0, k > 0 ? -Math.PI / 2 : Math.PI / 2, k > 0 ? Math.PI / 2 : (3 * Math.PI) / 2); pen.lineWidth = lead * 0.6; pen.stroke(); }
  range(0.36, 0.14, 5.4, [352, 60, 20], 10);
  // Red grass, in long blades of glass.
  for (let row = 0; row < 3; row += 1) for (let i = -1; i < 26; i += 1) {
    const x = -1 + (i + 0.5 * (row % 2)) * 0.082;
    const [y0, y1] = [0.34 - row * 0.12, 0.2 - row * 0.12];
    const lean = 0.05 * Math.sin(i * 1.7 + row);
    poly([[x, y1 - 0.06], [x + 0.01 + lean, y0], [x + 0.041 + lean, y0 + 0.05 * hash(i * 3 + row)], [x + 0.082, y1 - 0.06]].map(([p, q]) => [w / 2 + p * m, Y(q)]), [[6, 82, 42], [354, 78, 34], [16, 88, 46]][(i + row + 30) % 3], lead * 0.7);
  }
  // The trees at either side, dark boughs and leaves of silver.
  for (const s of [-1, 1]) {
    const bough = (x0, y0, a, l, t, deep) => {
      const [x1, y1] = [x0 + Math.cos(a) * l, y0 + Math.sin(a) * l];
      pen.strokeStyle = colour ? '#1A0E0A' : grey(0.9);
      pen.lineWidth = t * m;
      pen.lineCap = 'round';
      pen.beginPath(); pen.moveTo(w / 2 + x0 * m, Y(y0)); pen.quadraticCurveTo(w / 2 + (x0 + Math.cos(a + 0.4) * l * 0.5) * m, Y(y0 + Math.sin(a + 0.4) * l * 0.5), w / 2 + x1 * m, Y(y1)); pen.stroke();
      if (deep > 0) for (const d of [-0.55, 0.12, 0.62]) bough(x1, y1, a + d * (0.8 + 0.4 * hash(deep + d * 7 + s)), l * 0.66, t * 0.6, deep - 1);
      if (deep < 3) for (let f = 0; f < 5; f += 1) {
        const q = hash(x1 * 31 + f * 3 + y1 * 7);
        const [lx, ly, la, ls] = [mix(x0, x1, 0.25 + f * 0.19) + 0.035 * Math.cos(f * 2.4), mix(y0, y1, 0.25 + f * 0.19) + 0.035 * Math.sin(f * 2.4), a + (f % 2 ? 0.8 : -0.8) + q * 0.6, 0.052 + 0.03 * q];
        const at = (u, v) => [w / 2 + (lx + Math.cos(la) * u * ls - Math.sin(la) * v * ls) * m, Y(ly + Math.sin(la) * u * ls + Math.cos(la) * v * ls)];
        pane(() => { pen.beginPath(); pen.moveTo(...at(0, 0)); pen.quadraticCurveTo(...at(0.5, 0.42), ...at(1, 0)); pen.quadraticCurveTo(...at(0.5, -0.42), ...at(0, 0)); }, [[190, 22, 84], [178, 30, 72], [200, 16, 92], [168, 36, 62]][Math.floor(q * 4)], lead * 0.5);
      }
    };
    bough(s * 0.9, 0.02, Math.PI / 2 + s * 0.08, 0.5, 0.05, 3);
  }
  // The border: small square jewels between two leads.
  const deep = 0.085;
  const path = arch(WINDOW.w, WINDOW.h, 26);
  const inner = arch(WINDOW.w - deep * 2, WINDOW.h - deep, 26);
  for (let i = 0; i < path.length - 1; i += 1) {
    const long = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    const n = Math.max(1, Math.round(long / 0.12));
    for (let j = 0; j < n; j += 1) {
      const at = (p, t) => [w / 2 + mix(p[i][0], p[i + 1][0], t) * m, Y(mix(p[i][1], p[i + 1][1], t))];
      poly([at(path, j / n), at(path, (j + 1) / n), at(inner, (j + 1) / n), at(inner, j / n)], [[184, 86, 34], [352, 82, 38], [184, 80, 42], [44, 96, 56]][(i + j) % 4]);
    }
  }
  for (let i = 0; i < 16; i += 1) poly([[-1 + i / 8, 0], [-1 + (i + 1) / 8, 0], [-1 + (i + 1) / 8, deep], [-1 + i / 8, deep]].map(([x, y]) => [w / 2 + x * m, Y(y)]), [[184, 86, 34], [44, 96, 56], [352, 82, 38]][i % 3]);
  pen.restore();
}

// The ceiling: pressed copper, each panel a round boss in a beaded square.
function drawPressed(pen, w, h, what) {
  const colour = what === 'colour';
  pen.fillStyle = colour ? '#B8714A' : what === 'height' ? grey(0.4) : gloss(0.36, 0.85);
  pen.fillRect(0, 0, w, h);
  const c = w / 2;
  if (what === 'gloss') { for (let k = 0; k < 60; k += 1) { pen.fillStyle = gloss(0.55, 0.5, 0.25); disc(pen, hash(k * 3) * w, hash(k * 7) * h, w * 0.05 * hash(k * 5)); } return; }
  const step = (path, up, ink) => { for (const [k, a] of [[2.4, 0.25], [1.5, 0.45], [0.8, 0.9]]) { pen.lineWidth = w * 0.012 * k; pen.strokeStyle = colour ? ink.replace('A', String(a * 0.4)) : `rgba(${up},${up},${up},${a})`; pen.beginPath(); path(); pen.stroke(); } };
  const pale = 'rgba(255,214,168,A)';
  const dark = 'rgba(46,18,8,A)';
  step(() => pen.rect(0, 0, w, h), 20, dark);
  step(() => pen.rect(w * 0.035, h * 0.035, w * 0.93, h * 0.93), 240, pale);
  step(() => pen.rect(w * 0.1, h * 0.1, w * 0.8, h * 0.8), 40, dark);
  for (const [r, up] of [[0.36, 235], [0.325, 40], [0.29, 220], [0.13, 235], [0.1, 60]]) step(() => pen.arc(c, c, w * r, 0, TAU), up, up > 100 ? pale : dark);
  const dome = pen.createRadialGradient(c, c, 0, c, c, w * 0.1);
  dome.addColorStop(0, colour ? 'rgba(255,220,176,0.5)' : 'rgba(255,255,255,1)');
  dome.addColorStop(1, colour ? 'rgba(90,40,20,0.2)' : 'rgba(110,110,110,1)');
  pen.fillStyle = dome;
  disc(pen, c, c, w * 0.09);
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; step(() => { pen.moveTo(c + Math.cos(a) * w * 0.15, c + Math.sin(a) * w * 0.15); pen.lineTo(c + Math.cos(a) * w * 0.27, c + Math.sin(a) * w * 0.27); }, k % 2 ? 210 : 70, k % 2 ? pale : dark); }
  for (const [x, y] of [[0.17, 0.17], [0.83, 0.17], [0.17, 0.83], [0.83, 0.83]]) for (const r of [0.05, 0.025]) step(() => pen.arc(w * x, h * y, w * r, 0, TAU), r > 0.03 ? 235 : 60, r > 0.03 ? pale : dark);
  if (colour) for (let k = 0; k < 26; k += 1) { const [x, y, r] = [hash(k * 3.3) * w, hash(k * 5.1) * h, w * (0.04 + 0.1 * hash(k * 7.7))]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 3 ? 'rgba(60,24,12,0.22)' : 'rgba(70,150,130,0.2)'); g.addColorStop(1, 'rgba(60,24,12,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
}

// Terry cloth: close loops, a woven band across each end in `band`.
const towelling = (ground, band) => (pen, w, h, what) => {
  pen.fillStyle = what === 'colour' ? ground : grey(0.4);
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 3600; k += 1) { pen.fillStyle = what === 'colour' ? (k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(40,20,10,0.10)') : k % 2 ? 'rgba(230,230,230,0.5)' : 'rgba(30,30,30,0.5)'; pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, w / 170, w / 110); }
  for (const y of [0.1, 0.16, 0.84, 0.9]) { pen.fillStyle = what === 'colour' ? band : grey(0.62); pen.fillRect(0, h * y - h * 0.016, w, h * 0.032); if (what === 'colour') { pen.fillStyle = 'rgba(255,240,200,0.35)'; for (let x = 0; x < w; x += w / 40) pen.fillRect(x, h * y - h * 0.01, w / 90, h * 0.02); } }
};

// Close, warm round ripples, for the water's face.
function drawRipples(pen, w, h) {
  pen.fillStyle = grey(0.5);
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = w * 0.02;
  for (let k = 0; k < 70; k += 1) {
    const [x, y, r, a] = [hash(k * 3.1) * w, hash(k * 5.7) * h, w * (0.08 + 0.2 * hash(k * 2.3)), hash(k * 7.7) * TAU];
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { pen.strokeStyle = k % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.13)'; pen.beginPath(); pen.arc(x + dx, y + dy, r, a, a + 1.6); pen.stroke(); }
  }
}

// Froth: bubbles of every size packed close, each with its dark rim and its glint.
function drawFroth(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#F2EEE8' : grey(0.3);
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    const r = w * (0.01 + 0.05 * hash(k * 3.7) ** 4);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      const [x, y] = [hash(k * 1.7) * w + dx, hash(k * 2.9) * h + dy];
      if (x + r < 0 || x - r > w || y + r < 0 || y - r > h) continue;
      const g = pen.createRadialGradient(x - r * 0.2, y - r * 0.25, 0, x, y, r);
      if (what === 'colour') { g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.7, `hsl(${[24, 200, 320][k % 3]},30%,92%)`); g.addColorStop(1, 'hsl(260,10%,74%)'); } else { g.addColorStop(0, grey(1)); g.addColorStop(0.6, grey(0.8)); g.addColorStop(1, grey(0.25)); }
      pen.fillStyle = g;
      disc(pen, x, y, r);
    }
  }
}

// Three plates: a nautilus, a fan of weed, a fish that is mostly eye; round writing under each.
function drawPlates(pen, w, h) {
  const n = w / 3;
  for (let k = 0; k < 3; k += 1) {
    const g = pen.createRadialGradient((k + 0.5) * n, h / 2, 0, (k + 0.5) * n, h / 2, h * 0.62);
    g.addColorStop(0, '#EFE2C4'); g.addColorStop(1, '#BFA274');
    pen.fillStyle = g;
    pen.fillRect(k * n, 0, n, h);
    pen.strokeStyle = 'rgba(70,40,20,0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(k * n + n * 0.07, n * 0.07, n * 0.86, h - n * 0.14);
    gallifreyan(pen, (k + 0.5) * n, h * 0.86, h * 0.055, 'rgba(90,40,24,0.85)', k * 3 + 1);
  }
  pen.lineCap = 'round';
  const [cx, cy] = [n * 0.5, h * 0.43];
  for (let i = 0; i < 90; i += 1) { const a = i * 0.16; const r = 3 * Math.exp(a * 0.215); const b = a + 0.16; const r2 = 3 * Math.exp(b * 0.215); pen.fillStyle = `hsl(${20 + 14 * Math.sin(i * 0.9)},${58}%,${46 + 22 * ((i % 6) / 6)}%)`; pen.beginPath(); pen.moveTo(cx + Math.cos(a) * r * 0.36, cy + Math.sin(a) * r * 0.36); pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); pen.lineTo(cx + Math.cos(b) * r2, cy + Math.sin(b) * r2); pen.lineTo(cx + Math.cos(b) * r2 * 0.36, cy + Math.sin(b) * r2 * 0.36); pen.fill(); if (i % 6 === 0) { pen.strokeStyle = 'rgba(74,30,14,0.8)'; pen.lineWidth = 1.6; pen.stroke(); } }
  const weed = (x, y, a, l, d) => { const [p, q] = [x + Math.cos(a) * l, y + Math.sin(a) * l]; pen.strokeStyle = `hsl(${350 + d * 5},56%,${30 + d * 4}%)`; pen.lineWidth = d * 1.1 + 0.5; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(p, q); pen.stroke(); if (d > 0) { weed(p, q, a - 0.38, l * 0.8, d - 1); weed(p, q, a + 0.34, l * 0.82, d - 1); } };
  weed(n * 1.5, h * 0.74, -Math.PI / 2, h * 0.13, 6);
  const [fx, fy] = [n * 2.48, h * 0.44];
  pen.fillStyle = '#C8762A';
  pen.beginPath(); pen.moveTo(fx + n * 0.14, fy); pen.lineTo(fx + n * 0.36, fy - h * 0.15); pen.quadraticCurveTo(fx + n * 0.28, fy, fx + n * 0.36, fy + h * 0.15); pen.fill();
  const belly = pen.createRadialGradient(fx - n * 0.05, fy - h * 0.06, 0, fx, fy, n * 0.27);
  belly.addColorStop(0, '#F4C870'); belly.addColorStop(1, '#A4481A');
  pen.fillStyle = belly;
  pen.beginPath(); pen.ellipse(fx, fy, n * 0.27, h * 0.15, 0, 0, TAU); pen.fill();
  pen.strokeStyle = 'rgba(90,30,10,0.4)'; pen.lineWidth = 1.4;
  for (let i = 0; i < 6; i += 1) for (let j = -2; j <= 2; j += 1) { pen.beginPath(); pen.arc(fx + n * (0.02 + i * 0.036), fy + j * h * 0.045 + (i % 2) * h * 0.02, n * 0.026, -1.4, 1.4); pen.stroke(); }
  for (const [r, c] of [[0.1, '#F6ECD0'], [0.068, '#3A7A8A'], [0.034, '#120C08']]) { pen.fillStyle = c; disc(pen, fx - n * 0.1, fy - h * 0.012, n * r); }
}

// A fern's frond, its leaflets paired along a rib, clear between them.
function drawFrond(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k < 30; k += 1) for (const s of [-1, 1]) {
    const t = k / 30;
    const l = w * 0.47 * Math.sin(Math.PI * (0.12 + 0.86 * t) ** 0.8) ** 0.8;
    const y = h * (0.97 - 0.94 * t);
    pen.fillStyle = `hsl(${96 + 18 * hash(k + s)},${44}%,${26 + 16 * hash(k * 3 + s)}%)`;
    pen.beginPath(); pen.moveTo(w / 2, y); pen.quadraticCurveTo(w / 2 + s * l * 0.5, y - h * 0.045, w / 2 + s * l, y - h * 0.03); pen.quadraticCurveTo(w / 2 + s * l * 0.5, y + h * 0.012, w / 2, y); pen.fill();
  }
  pen.strokeStyle = '#6A6A30';
  pen.lineWidth = w * 0.03;
  pen.beginPath(); pen.moveTo(w / 2, h); pen.lineTo(w / 2, h * 0.03); pen.stroke();
}

///////////////
// Shapes
///////////////

// How high the bath's rim stands at x, from its foot (low) to the end one leans back on.
const rimAt = (x) => 0.6 + 0.17 * smooth(clamp((x / BATH.long + 0.1) / 1.1));
// The bath's round, `d` in from its widest: a long oval, a little square.
const oval = (a, d, dx = d) => { const p = (v, n) => Math.sign(v) * Math.abs(v) ** n; return [p(Math.cos(a), 0.82) * (BATH.long - dx), p(Math.sin(a), 0.82) * (BATH.wide - d)]; };
// Its walls: [in from the widest, share of the rim's height] outside, over the roll, and down inside.
const OUTSIDE = [[0.22, 0.24], [0.13, 0.265], [0.075, 0.35], [0.042, 0.5], [0.022, 0.72], [0.018, 0.88], [0.025, 0.95]];
const ROLL = Array.from({ length: 6 }, (_, i) => { const a = -0.9 + (i / 5) * 4.6; return [0.012 - 0.034 * Math.cos(a), 0.034 * Math.sin(a)]; });
const INSIDE = [[0.04, 0.95], [0.047, 0.84], [0.06, 0.62], [0.09, 0.46], [0.16, 0.35], [0.4, 0.31]];
const shellOf = (rows, height) => sheet(LOW ? 24 : 34, rows.length - 1, (u, v) => {
  const [d, y] = rows[Math.round(v * (rows.length - 1))];
  const [x, z] = oval(-u * TAU, d, d * 1.5);
  return [x, height(y, x), z];
}, (u, v) => [u * 3.6, v * 0.7], true);

export function build(ctx) {
  const { room, half, deep, tall, mats } = ctx;
  room.userData.closet = true;
  const back = -deep;
  const bz = back - BATH.z;

  ///////////////
  // Light
  ///////////////
  const light = lighting(ctx, {
    sky: '#252A34', bounce: '#1E1518',
    lamps: [
      { at: [0, 2.15, back + 0.42], color: '#FF9048', power: 1.75, reach: 1.8 },          // the window
      { at: [half - 0.3, 1.9, -3.02], color: '#FFCE90', power: 1.0, reach: 0.95 },      // the sconces
      { at: [0, 2.35, -2.0], color: '#FFB46C', power: 0.6, reach: 1.3 },                // the lantern
      { at: [-half + 0.45, 1.5, back + 0.55], color: '#FF9A50', power: 0.8, reach: 0.9 }, // the geyser's flame
    ],
  });
  const evening = canvasTex(LOW ? 512 : 960, LOW ? 476 : 892, drawEvening);
  const day = daylight(ctx, { map: evening, low: [-WINDOW.w / 2, WINDOW.sill], size: [WINDOW.w, WINDOW.h], way: [-1.15, 0.3, -1], sun: 6, shine: 1.4, soft: 1.8, tint: '#FFE8D0', block: [[BATH.x - BATH.long, 0, bz - BATH.wide], [BATH.x + BATH.long, 0.66, bz + BATH.wide]] });
  const seen = mirrored(ctx, (x, y, z) => {
    const k = 0.5 + 0.5 * y;
    const got = [mix(0.05, 0.3, k), mix(0.04, 0.19, k), mix(0.04, 0.13, k)];
    const add = (d, tint) => { for (let i = 0; i < 3; i += 1) got[i] += d * tint[i]; };
    if (z < 0) { const [u, v] = [x / -z, y / -z]; if (Math.abs(u) < 0.5 && v > -0.1 && v < 0.75 - 0.5 * u * u) add(1, [3.4, 1.7 - 0.6 * v, 0.6]); }
    for (const [lx, ly, lz, s, p] of [[0.9, 0.12, -0.35, 0.02, 7], [0.95, 0.12, -0.05, 0.02, 7], [0, 0.9, 0.1, 0.03, 8]]) add(p * Math.exp(-Math.max(0, 1 - (x * lx + y * ly + z * lz) / Math.hypot(lx, ly, lz)) / s), [1, 0.78, 0.5]);
    if (Math.abs(y - 0.35) < 0.06 && Math.sin(Math.atan2(x, z) * 11) > 0.5) add(1, [1.3, 0.8, 0.36]);
    if (y < -0.3) add(0.12, [1, 0.8, 0.7]);
    return got;
  });
  const own = (material, shines = 0) => {
    if (shines && seen) { material.envMap = seen; material.envMapIntensity = shines; }
    return day(light(material));
  };
  const plain = (color, rough, metal = 0, shines = 0, side = THREE.FrontSide) => own(std(color, { rough, metal: LOW ? metal * 0.4 : metal, flat: false, side }), shines);

  const m = {
    hexes: own(skin(drawHexes, { size: [704, 704], relief: [384, 384], sheen: [128, 128], per: HEX.per, strength: 1.6, bump: 0.6 }), 0.35),
    dado: own(skin(tiles({ cols: 10, rows: 10, grout: '#141E20', craze: 4, ink: (k) => [184 + 22 * hash(k * 1.7) - (hash(k * 9.7) > 0.86 ? 18 : 0), 66 + 16 * hash(k * 2.9), 17 + 10 * hash(k * 4.3)] }), { size: [640, 640], relief: [384, 384], per: [1.1, 1.1], rough: 0.12, strength: 3, bump: 0.7 }), 0.5),
    ivory: own(skin(tiles({ cols: 8, rows: 10, shift: 0.5, grout: '#7A6E60', bevel: 0.17, craze: 3, ink: (k) => [38 + 16 * hash(k * 1.7), 12 + 12 * hash(k * 2.9), 70 + 13 * hash(k * 4.3)] }), { size: [768, 512], relief: [512, 342], per: [1.2, 0.8], rough: 0.16, strength: 3, bump: 0.7 }), 0.4),
    poppies: own(skin(drawPoppies, { size: [768, 256], relief: [512, 170], per: [0.72, FRIEZE], rough: 0.16, strength: 3 }), 0.5),
    pressed: own(skin(drawPressed, { size: [320, 320], relief: [320, 320], sheen: [64, 64], per: [0.6, 0.6], metal: 0.4, rough: 0.4, strength: 3.2 }), 0.9),
    upper: own(skin(plaster('#4A2028', '196,110,90', '20,6,12', 3000), { size: [256, 256], relief: [256, 256], per: [1.1, 1.1], rough: 0.7, strength: 2 })),
    copper: own(skin(beaten, { size: [256, 256], relief: [256, 256], per: [0.42, 0.42], color: '#D8804E', rough: 0.17, metal: LOW ? 0.3 : 0.92, strength: 1.5, bump: 0.5 }), 1.4),
    pipe: plain('#C8744A', 0.25, 0.92, 1.1),
    brass: plain('#D0A050', 0.22, 0.92, 1.15),
    old: plain('#8A6230', 0.4, 0.85, 0.9),
    iron: plain('#241C18', 0.45, 0.5, 0.5),
    enamel: plain('#F0E8DC', 0.1, 0, 0.55, THREE.DoubleSide),
    walnut: own(skin(drawWalnut, { size: [256, 256], per: [0.7, 0.7], rough: 0.32, strength: 1.2, bump: 0.5 }), 0.4),
    linen: own(skin(cloth('#F2E6D2'), { size: [128, 128], per: [0.5, 0.5], rough: 0.9, strength: 1.4, side: THREE.DoubleSide })),
    marble: own(skin((pen, w, h, what) => { plaster('#E4DCD0', '255,252,246', '120,112,116', 600)(pen, w, h, what); if (what === 'colour') for (let v = 0; v < 14; v += 1) { let [x, y] = [hash(v * 3) * w, 0]; pen.strokeStyle = `rgba(100,94,104,${0.12 + 0.2 * hash(v)})`; pen.lineWidth = 0.6 + 2 * hash(v * 7); pen.beginPath(); for (let s = 0; s < 20; s += 1) { pen.lineTo(x, y); x += (hash(v * 11 + s) - 0.35) * w * 0.1; y += h * 0.055; } pen.stroke(); } }, { size: [256, 256], per: [0.8, 0.8], rough: 0.14, strength: 0 }), 0.5),
    glass: own(clear(std('#A8C4BC', { rough: 0.05, flat: false, opacity: 0.26 })), 0.9),
    foam: own(skin(drawFroth, { size: [160, 160], relief: [160, 160], per: [0.22, 0.22], rough: 0.35, strength: 3 }), 0.3),
    rubber: plain('#1E1A18', 0.6),
    soil: plain('#2A1C12', 0.95),
  };
  const towels = [['#EADCC4', '#1E6A70'], ['#C88A3A', '#7A2A20'], ['#A83A2C', '#F0D8A8']].map(([ground, band]) => own(skin(towelling(ground, band), { size: [192, 288], relief: [128, 192], per: [1, 1], rough: 0.95, strength: 2.2, side: THREE.DoubleSide })));
  const leaf = own(Object.assign(std('#4E7A34', { rough: 0.42, flat: false, side: THREE.DoubleSide }), { vertexColors: true }));
  const stem = plain('#4A5426', 0.8);
  const lit = (color, power = 1) => basic(new THREE.Color(color).multiplyScalar(power), { toneMapped: true });

  const pile = crew(room);
  const under = shadows(room);

  ///////////////
  // The shell
  ///////////////
  const flat = (w, h) => { const p = new THREE.PlaneGeometry(w, h); const uv = p.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return p; };
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  const { w: dw, t: dt } = ctx.c;
  pile.put(m.hexes, flat(half * 2, long), [0, FLOOR_UP, mid], [-Math.PI / 2, 0, 0]);
  pile.put(m.hexes, flat(dw, FRONT), [0, FLOOR_UP, -FRONT / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.pressed, flat(half * 2, long), [0, tall, mid], [Math.PI / 2, 0, 0]);
  walls(ctx, pile, m.dado, 0, DADO);
  walls(ctx, pile, m.poppies, DADO, DADO + FRIEZE);
  walls(ctx, pile, m.ivory, DADO + FRIEZE, RAIL);
  walls(ctx, pile, m.upper, RAIL, tall);
  for (const s of [-1, 1]) {
    pile.put(m.dado, flat(FRONT, DADO), [(s * dw) / 2, DADO / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
    pile.put(m.ivory, flat(FRONT, dt - DADO), [(s * dw) / 2, (dt + DADO) / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
  }
  pile.put(m.ivory, flat(dw, FRONT), [0, dt, -FRONT / 2], [Math.PI / 2, 0, 0]);
  // The skirting, the dado's nosing, the picture rail and the cove.
  run(ctx, pile, m.marble, 0, [[0.03, 0], [0.03, 0.1], [0.022, 0.125], [0.008, 0.15], [0, 0.15]], moulding);
  run(ctx, pile, m.brass, DADO + FRIEZE, [[0, -0.012], [0.014, -0.01], [0.022, 0], [0.014, 0.01], [0, 0.012]], moulding);
  run(ctx, pile, m.dado, DADO, [[0, -0.03], [0.02, -0.024], [0.034, 0], [0.026, 0.02], [0, 0.026]], moulding);
  run(ctx, pile, m.walnut, RAIL, [[0, -0.05], [0.02, -0.04], [0.026, -0.01], [0.05, 0.01], [0.055, 0.035], [0, 0.045]], moulding, 0.93);
  run(ctx, pile, m.brass, tall, [[0, -0.16], [0.02, -0.15], [0.03, -0.1], [0.075, -0.045], [0.13, -0.025], [0.145, 0]], moulding);
  // The doorway's edge.
  pile.put(m.old, swept([[-dw / 2, 0], [-dw / 2, dt], [dw / 2, dt], [dw / 2, 0]], [[-0.005, 0], [-0.005, 0.03], [0.05, 0.035], [0.075, 0.02], [0.08, 0]]), [0, 0, -FRONT], [0, Math.PI, 0]);
  // A brass line let into the floor round the room.
  for (const s of [-1, 1]) pile.put(m.brass, flat(0.022, long - 0.44), [s * (half - 0.22), FLOOR_UP + 0.002, mid], [-Math.PI / 2, 0, 0]);
  for (const z of [back + 0.22, -FRONT - 0.22]) pile.put(m.brass, flat(half * 2 - 0.44, 0.022), [0, FLOOR_UP + 0.002, z], [-Math.PI / 2, 0, 0]);

  // The ship's own roundels, in the red band under the ceiling.
  const fins = light(mats.fins.clone());
  fins.emissiveIntensity = 0.7;
  const lensOf = mats.lens;
  const rounds = heap(room);
  const oneRound = rosette(0.23, 0.03);
  const band = (RAIL + tall) / 2 - 0.02;
  const place = (x, z, turn) => { rounds.put(fins, oneRound.frame, [x, band, z], [0, turn, 0]); rounds.put(lensOf, oneRound.lens, [x, band, z], [0, turn, 0]); };
  for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) place(s * (half - 0.002), -FRONT - 0.4 - i * ((long - 0.8) / 5), (-s * Math.PI) / 2);
  for (let i = 0; i < 6; i += 1) { const x = -half + 0.4 + i * ((half * 2 - 0.8) / 5); place(x, -FRONT - 0.002, Math.PI); if (Math.abs(x) > 1.05) place(x, back + 0.002, 0); }
  rounds.done();

  // Coral grown up the corners and in along the ceiling.
  const bone = own(coralSkin(mats));
  for (const [sx, sz, seed] of [[-1, -1, 1], [1, -1, 4], [-1, 1, 7], [1, 1, 9]]) limbs(coral, room, bone, { half, tall, x: sx, z: sz < 0 ? back : -FRONT, sz, seed, reach: sz < 0 ? 0.8 : 1 });

  ///////////////
  // The window
  ///////////////
  const pane = std('#05060A', { rough: 0.12, flat: false, emissive: '#FFFFFF', ei: 1.5 });
  pane.emissiveMap = evening;
  if (PAGE) { pane.bumpMap = evening; pane.bumpScale = -3; }   // its leads stand proud of the glass
  if (seen) { pane.envMap = seen; pane.envMapIntensity = 0.25; }
  light(pane);
  const head = arch(WINDOW.w, WINDOW.h, LOW ? 14 : 20);
  const face = new THREE.ShapeGeometry(new THREE.Shape(head.map(([x, y]) => new THREE.Vector2(x, y))), 1);
  { const uv = face.attributes.uv; const p = face.attributes.position; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) / WINDOW.w + 0.5, p.getY(i) / WINDOW.h); }
  pile.put(pane, face, [0, WINDOW.sill, back + 0.02]);
  const casing = [[-0.03, 0.02], [-0.03, 0.05], [0.005, 0.078], [0.024, 0.1], [0.06, 0.115], [0.1, 0.092], [0.112, 0.055], [0.15, 0.04], [0.15, 0]];
  pile.put(m.old, swept(head, casing), [0, WINDOW.sill, back]);
  // Its sill, a slab of marble on two brackets, and iron bars across the glass.
  pile.put(m.marble, block(WINDOW.w + 0.5, 0.045, 0.2, 0.012), [0, WINDOW.sill - 0.02, back + 0.1]);
  for (const y of [0.52, 0.98, 1.4]) { const x = y > WINDOW.h - 1 ? Math.sqrt(1 - (y - WINDOW.h + 1) ** 2) : 1; pile.put(m.iron, post(0.006, 0.006, 2 * x), [0, WINDOW.sill + y, back + 0.04], [0, 0, Math.PI / 2]); }

  ///////////////
  // The bath
  ///////////////
  const tub = [BATH.x, 0, bz];
  const outer = shellOf(OUTSIDE, (y, x) => (y < 0.5 ? mix(y * 0.6, y * rimAt(x), y / 0.5) : y * rimAt(x)) );
  pile.put(m.copper, outer, tub);
  pile.put(m.copper, shellOf(ROLL, (y, x) => rimAt(x) - 0.03 + y), tub);
  pile.put(m.enamel, shellOf(INSIDE, (y, x) => (y > 0.9 ? rimAt(x) - 0.036 : y < 0.5 ? y * mix(0.6, rimAt(x), (y - 0.31) / 0.19) : y * rimAt(x))), tub);
  pile.put(m.enamel, new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), [tub[0], 0.187, tub[2]], [0, 0, 0], [0.36, 1, 0.08]);
  pile.put(m.brass, bar(Array.from({ length: 28 }, (_, i) => { const [x, z] = oval((i / 28) * TAU, 0.028, 0.035); return [x, 0.8 * rimAt(x), z]; }), 0.008, LOW ? 28 : 56, 5, { closed: true }), tub);
  // Four claw feet, each a cabriole leg of brass gripping a ball.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [tub[0] + sx * 0.52, tub[2] + sz * 0.24];
    pile.put(m.brass, bar([[x - sx * 0.05, 0.25, z - sz * 0.05], [x + sx * 0.02, 0.21, z + sz * 0.03], [x + sx * 0.05, 0.14, z + sz * 0.075], [x + sx * 0.02, 0.075, z + sz * 0.05], [x + sx * 0.035, 0.05, z + sz * 0.07]], (t) => 0.052 - 0.034 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5), 9, 8));
    pile.put(m.enamel, ball(0.036), [x + sx * 0.045, 0.036, z + sz * 0.085]);
    const way = Math.atan2(sx * 0.6, sz);
    for (const a of [-0.75, 0, 0.75]) { const [p, q] = [Math.sin(way + a), Math.cos(way + a)]; pile.put(m.brass, bar([[x + sx * 0.035, 0.076, z + sz * 0.07], [x + sx * 0.045 + p * 0.03, 0.066, z + sz * 0.085 + q * 0.03], [x + sx * 0.045 + p * 0.044, 0.036, z + sz * 0.085 + q * 0.044], [x + sx * 0.045 + p * 0.04, 0.004, z + sz * 0.085 + q * 0.04]], (t) => 0.012 - 0.008 * t, 6, 5)); }
  }
  under.put(tub[0], tub[2], 2.1, 1.15);
  under.put(tub[0], tub[2], 1.6, 0.8);

  // The water, tea-green over white enamel, and its froth heaped at the low end.
  const water = own(std('#1E7C78', { rough: 0.05, flat: false, opacity: 0.9, emissive: '#0A3634' }), 0.5);
  water.depthWrite = true;
  if (PAGE) {
    water.normalMap = skin(() => {}, { size: [8, 8], strength: 0 }).normalMap;
    const made = skin(drawRipples, { size: [8, 8], relief: [256, 256], strength: 1.6 }).normalMap;
    made.repeat.set(1.6, 1.6);
    water.normalMap = made;
    water.normalScale.set(0.35, 0.35);
  }
  const pool = sheet(LOW ? 24 : 32, 1, (u, v) => { const [x, z] = oval(u * TAU, 0.075, 0.1); return [x * v, 0, z * v]; }, (u, v) => { const [x, z] = oval(u * TAU, 0.075, 0.1); return [x * v, z * v]; }, true);
  const top = new THREE.Mesh(pool, water);
  top.position.set(tub[0], BATH.water, tub[2]);
  top.renderOrder = 1;
  room.add(top);
  const bubbles = Array.from({ length: 130 }, (_, k) => { const a = hash(k * 3.1) * TAU; const r = Math.sqrt(hash(k * 5.7)); const e = k % 4 === 0; return [e ? 0.42 + 0.26 * r * Math.cos(a) : -0.4 + 0.38 * r * Math.cos(a), (e ? 0.2 : 0.27) * r * Math.sin(a) + (e ? 0.05 : 0), 0.035 + 0.055 * hash(k * 7.3) * (1.15 - r)]; });
  const froth = (x, z) => {
    let high = -0.03;
    for (const [bx, bz2, r] of bubbles) { const d = (x - bx) ** 2 + (z - bz2) ** 2; if (d < r * r) high = Math.max(high, Math.sqrt(r * r - d) * 1.25 + r * 0.7 - 0.02); }
    return high;
  };
  const [fc, fr] = LOW ? [26, 12] : [44, 18];
  const suds = sheet(fc, fr, (u, v) => { const [x, z] = [mix(-0.79, 0.76, u), mix(0.31, -0.31, v)]; const l = Math.max(1, Math.hypot(x / 0.77, z / 0.315)); return [x / l, froth(x / l, z / l) * clamp((1.02 - Math.hypot(x / 0.79, z / 0.33) / 1) * 8), z / l]; }, (u, v) => [u * 1.55, v * 0.62]);
  // Only what stands out of the water is drawn.
  { const y = suds.attributes.position; const kept = []; const i = suds.index.array; for (let k = 0; k < i.length; k += 3) if (Math.max(y.getY(i[k]), y.getY(i[k + 1]), y.getY(i[k + 2])) > 0.002) kept.push(i[k], i[k + 1], i[k + 2]); if (kept.length) suds.setIndex(kept); }
  pile.put(m.foam, suds, [tub[0], BATH.water, tub[2]]);

  // The duck.
  const duck = new THREE.Group();
  {
    const made = crew(duck);
    const yellow = plain('#F4B818', 0.28, 0, 0.35);
    const body = new THREE.SphereGeometry(1, 12, 8);
    { const p = body.attributes.position; for (let i = 0; i < p.count; i += 1) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const tail = clamp(-x - 0.35) * 1.4; p.setXYZ(i, x * 0.062, y * (y > 0 ? 0.034 : 0.03) + tail * 0.042 * (y > -0.3 ? 1 : 0), z * 0.043 * (1 - 0.55 * tail)); } body.computeVertexNormals(); }
    made.put(yellow, body, [0, 0.018, 0]);
    made.put(yellow, ball(0.031), [0.034, 0.066, 0]);
    for (const s of [-1, 1]) {
      made.put(yellow, new THREE.SphereGeometry(1, 8, 5), [-0.008, 0.026, s * 0.037], [0, s * 0.2, 0.25], [0.034, 0.018, 0.012]);
      made.put(m.rubber, ball(0.0052), [0.055, 0.074, s * 0.0185]);
    }
    const beak = plain('#E0561C', 0.3, 0, 0.3);
    made.put(beak, new THREE.SphereGeometry(1, 8, 5), [0.066, 0.062, 0], [0, 0, 0.15], [0.017, 0.005, 0.014]);
    made.put(beak, new THREE.SphereGeometry(1, 8, 5), [0.063, 0.057, 0], [0, 0, -0.12], [0.013, 0.004, 0.011]);
    made.done();
  }
  duck.scale.setScalar(1.25);
  room.add(duck);

  // A rack across the bath: a candle, a book left open on its face, a glass, a sponge and a banana.
  const rack = [tub[0] + 0.44, rimAt(0.44) + 0.02, tub[2]];
  for (const s of [-1, 1]) pile.put(m.walnut, block(0.026, 0.018, 0.9, 0.004, s), [rack[0] + s * 0.085, rack[1], rack[2]]);
  for (let k = 0; k < 9; k += 1) pile.put(m.walnut, new THREE.BoxGeometry(0.19, 0.01, 0.042), [rack[0], rack[1] + 0.01, rack[2] + (k - 4) * 0.066]);
  for (const s of [-1, 1]) pile.put(m.brass, bar([[rack[0] - 0.09, rack[1] + 0.01, rack[2] + s * 0.42], [rack[0], rack[1] + 0.045, rack[2] + s * 0.42], [rack[0] + 0.09, rack[1] + 0.01, rack[2] + s * 0.42]], 0.005, 8, 5));
  const cover = [plain('#A83A24', 0.5), plain('#E4D4B0', 0.9)];
  for (const s of [-1, 1]) { pile.put(cover[0], block(0.13, 0.004, 0.17, 0.001), [rack[0] + s * 0.064, rack[1] + 0.02, rack[2] + 0.17], [0, 0.12, s * 0.07, 'YXZ']); pile.put(cover[1], block(0.12, 0.011, 0.16, 0.002), [rack[0] + s * 0.061, rack[1] + 0.03, rack[2] + 0.17], [0, 0.12, s * 0.07, 'YXZ']); }
  const banana = plain('#EFC02E', 0.45, 0, 0.15);
  pile.put(banana, bar([[-0.075, 0.022, 0.012], [-0.045, 0.02, -0.012], [0, 0.02, -0.022], [0.045, 0.022, -0.012], [0.075, 0.03, 0.014]], (t) => 0.0185 * Math.sin(Math.PI * (0.09 + 0.84 * t)) ** 0.6, 12, 6), [rack[0] + 0.01, rack[1] + 0.012, rack[2] - 0.02], [0, 0.5, 0]);
  pile.put(m.soil, post(0.004, 0.006, 0.02), [rack[0] + 0.082, rack[1] + 0.045, rack[2] - 0.046], [0, 0, -0.9]);
  pile.put(m.glass, turned([[0.024, 0], [0.024, 0.003], [0.004, 0.008], [0.0035, 0.06], [0.018, 0.072], [0.03, 0.1], [0.032, 0.125], [0.027, 0.15]], 16), [rack[0] - 0.03, rack[1] + 0.015, rack[2] - 0.13]);
  pile.put(plain('#7A1420', 0.1, 0, 0.6), turned([[0.0, 0.074], [0.017, 0.074], [0.028, 0.1], [0.0295, 0.112], [0, 0.112]], 14), [rack[0] - 0.03, rack[1] + 0.015, rack[2] - 0.13]);

  // Candles: on the rack, along the sill. Each a stub run with wax, its flame a small leaf of light.
  const wax = own(std('#F0DEBC', { rough: 0.5, flat: false, emissive: '#A85A20', ei: 0.35 }), 0.2);
  const flames = new THREE.InstancedMesh(turned([[0, 0], [0.005, 0.004], [0.0072, 0.012], [0.0055, 0.024], [0.0022, 0.036], [0, 0.044]], 8), lit('#FFC060', 3.2), 9);
  const wicks = [];
  const candle = (x, y, z, r, h, k) => {
    pile.put(wax, turned([[r * 1.25, 0], [r, h * 0.2], [r * 0.98, h * 0.95], [r * 0.8, h], [0, h * 0.94]], 12), [x, y, z], [0, k, 0]);
    for (let d = 0; d < 1; d += 1) { const a = k * 0.4 - 0.4; pile.put(wax, bar([[Math.sin(a) * r * 0.95, h * 0.98, Math.cos(a) * r * 0.95], [Math.sin(a) * r * 1.04, h * 0.7, Math.cos(a) * r * 1.04], [Math.sin(a) * r * 1.06, h * (0.35 + 0.2 * hash(k + d)), Math.cos(a) * r * 1.06]], (t) => 0.0025 + 0.002 * t, 5, 4), [x, y, z]); }
    wicks.push([x, y + h * 0.95, z]);
  };
  candle(rack[0] + 0.03, rack[1] + 0.015, rack[2] - 0.22, 0.026, 0.09, 1);
  [[-1.06, 0.11, 0.032], [-0.92, 0.17, 0.026], [-0.8, 0.07, 0.03], [0.86, 0.09, 0.03], [0.98, 0.15, 0.027]].forEach(([x, h, r], k) => candle(x, WINDOW.sill + 0.004, back + 0.13 + 0.02 * (k % 2), r, h, k + 2));

  ///////////////
  // Copper and brass
  ///////////////
  // The taps, standing from the floor at the bath's low end, with a hand shower in its cradle.
  const tap = [tub[0] - BATH.long - 0.1, 0, tub[2]];
  const cross = (at, turn = [0, 0, 0]) => { for (const a of [0, Math.PI / 2]) pile.put(m.brass, bar([[-0.04, 0, 0], [-0.018, 0.002, 0], [0.018, 0.002, 0], [0.04, 0, 0]], (t) => 0.0055 + 0.004 * Math.abs(t - 0.5) * 2, 8, 6), at, [turn[0], turn[1] + a, turn[2]]); pile.put(m.enamel, post(0.013, 0.015, 0.012), [at[0], at[1] + 0.009, at[2]], turn); };
  for (const s of [-1, 1]) {
    pile.put(m.brass, turned([[0.05, 0], [0.05, 0.01], [0.03, 0.02], [0.018, 0.03], [0.016, 0.3], ...bead(0.016, 0.31, 0.03, 0.012), [0.016, 0.36], [0.016, 0.72], [0.026, 0.735], [0.03, 0.77], [0.022, 0.8], [0.01, 0.82], [0.01, 0.85]], 14), [tap[0], 0, tap[2] + s * 0.11]);
    cross([tap[0], 0.855, tap[2] + s * 0.11]);
  }
  pile.put(m.brass, bar([[tap[0], 0.765, tap[2] - 0.12], [tap[0], 0.765, tap[2] + 0.12]], 0.02, 3, 10));
  pile.put(m.brass, bar([[tap[0], 0.77, tap[2]], [tap[0] + 0.05, 0.8, tap[2]], [tap[0] + 0.14, 0.8, tap[2]], [tap[0] + 0.19, 0.765, tap[2]], [tap[0] + 0.195, 0.725, tap[2]]], (t) => 0.018 - 0.003 * t, 14, 10));
  // The tall riser, the rose and the ring that carries the curtain.
  const RING = { y: 2.2, x: tub[0] - 0.62, a: 0.46, b: 0.43 };
  pile.put(m.pipe, bar([[tap[0] - 0.02, 0.77, tap[2]], [tap[0] - 0.03, 0.95, tap[2]], [tap[0] - 0.03, 2.3, tap[2]], [tap[0] + 0.03, 2.46, tap[2]], [tap[0] + 0.2, 2.5, tap[2]], [RING.x, 2.46, tap[2]], [RING.x, 2.36, tap[2]]], 0.013, 18, 5, { fine: true }));
  pile.put(m.brass, turned([[0.0, 0], [0.125, 0], [0.13, 0.008], [0.12, 0.018], [0.05, 0.04], [0.025, 0.07], [0.018, 0.1], [0, 0.1]], 24), [RING.x, 2.285, tap[2]]);
  pile.put(m.brass, bar(Array.from({ length: 20 }, (_, i) => [RING.x + Math.cos((i / 20) * TAU) * RING.a, RING.y, tap[2] + Math.sin((i / 20) * TAU) * RING.b]), 0.011, 30, 4, { closed: true, fine: true }));
  for (const a of [0.5, 2.6, 4.4]) { const [x, z] = [RING.x + Math.cos(a) * RING.a, tap[2] + Math.sin(a) * RING.b]; pile.put(m.brass, post(0.005, 0.005, tall - RING.y), [x, (tall + RING.y) / 2, z]); pile.put(m.brass, turned([[0.03, 0], [0.03, -0.006], [0.01, -0.02]].reverse(), 10), [x, tall, z]); }
  // The curtain, drawn back round the ring's far end, its hem outside the bath.
  const drape = own(Object.assign(skin((pen, w, h, what) => { cloth('#F6EEE0')(pen, w, h, what); if (what !== 'colour') return; pen.fillStyle = 'rgba(16,84,92,0.85)'; pen.fillRect(0, h * 0.9, w, h * 0.05); pen.fillStyle = 'rgba(200,146,60,0.9)'; pen.fillRect(0, h * 0.885, w, h * 0.008); pen.fillRect(0, h * 0.957, w, h * 0.008); }, { size: [128, 512], relief: [64, 128], per: [1, 1], rough: 0.85, strength: 1, side: THREE.DoubleSide }), {}));
  drape.emissive = new THREE.Color('#FFD8B0');     // the window's light comes through it
  drape.emissiveIntensity = 0.16;
  const hung = sheet(LOW ? 44 : 52, 4, (u, v) => {
    const a = mix(2.55, 3.95, u) + 0.05 * Math.sin(v * 3);
    const fold = Math.sin(u * TAU * 10 + 0.6 * Math.sin(v * 2.4)) * mix(0.02, 0.042, v) + 0.012 * Math.sin(u * 47 + v * 2);
    const out = 1 + 0.02 * v;
    return [RING.x + Math.cos(a) * (RING.a * out + fold + 0.03 * v), mix(RING.y - 0.03, 0.16 + 0.012 * Math.sin(u * 30), v) - 0.012 * Math.abs(Math.sin(u * TAU * 5)) * (1 - v), tap[2] + Math.sin(a) * (RING.b * out + fold)];
  }, (u, v) => [u * 2, 1 - v]);
  pile.put(drape, hung);
  for (let k = 0; k <= 8; k += 2) { const a = mix(2.55, 3.95, k / 8); pile.put(m.brass, hoop(0.018, 0.003), [RING.x + Math.cos(a) * RING.a, RING.y - 0.012, tap[2] + Math.sin(a) * RING.b], [0, -a, 0]); }

  // The geyser on the back wall's left: a copper drum with a domed head, its flame seen through a small window.
  const gz = [-half + 0.52, 1.32, back + 0.25];
  pile.put(m.copper, turned([[0.05, -0.08], [0.12, -0.04], [0.17, 0], [0.175, 0.03], [0.16, 0.05], [0.16, 0.62], [0.175, 0.64], [0.172, 0.67], [0.14, 0.72], [0.09, 0.78], [0.06, 0.8], [0.055, 0.9], [0.075, 0.915], [0.075, 0.93], [0.045, 0.94]], 28), gz);
  for (const y of [0.09, 0.5]) pile.put(m.brass, turned([[0.158, y], ...bead(0.162, y, 0.03, 0.01), [0.158, y + 0.03]], 28), gz);
  pile.put(m.pipe, bar([[gz[0], gz[1] + 0.9, gz[2]], [gz[0], 2.42, gz[2]], [gz[0] - 0.03, 2.52, gz[2] - 0.08], [gz[0] - 0.04, 2.55, back]], 0.045, 14, 10));
  pile.put(m.brass, hoop(0.052, 0.012), [gz[0] + 0.05, gz[1] + 0.22, gz[2] + 0.155], [0, 0.3, 0]);
  const pilot = lit('#FF9A3C', 2.6);
  pile.put(pilot, new THREE.CircleGeometry(0.048, 18), [gz[0] + 0.048, gz[1] + 0.22, gz[2] + 0.156], [0, 0.3, 0]);
  // Its pressure gauge.
  const dial = basic('#FFFFFF');
  dial.map = canvasTex(128, 128, (pen, w) => { pen.fillStyle = '#E8DCC0'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#2A1C10'; for (let k = 0; k <= 20; k += 1) { const a = 2.4 + k * 0.23; pen.lineWidth = k % 5 ? 1.5 : 3.5; pen.beginPath(); pen.moveTo(w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4); pen.lineTo(w / 2 + Math.cos(a) * w * (k % 5 ? 0.35 : 0.3), w / 2 + Math.sin(a) * w * (k % 5 ? 0.35 : 0.3)); pen.stroke(); } gallifreyan(pen, w / 2, w * 0.68, w * 0.09, '#8A3A20', 2); pen.strokeStyle = '#8A1A10'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(w / 2, w / 2); pen.lineTo(w * 0.72, w * 0.28); pen.stroke(); });
  const dialFace = own(std('#FFFFFF', { rough: 0.4, flat: false }), 0.2);
  dialFace.map = dial.map;
  pile.put(dialFace, new THREE.CircleGeometry(0.045, 20), [gz[0] - 0.02, gz[1] + 0.4, gz[2] + 0.182]);
  pile.put(m.brass, hoop(0.047, 0.009), [gz[0] - 0.02, gz[1] + 0.4, gz[2] + 0.18]);
  // Pipes from it along under the window to the bath and down, with a wheel on each.
  const lineAt = (pts, r = 0.014) => pile.put(m.pipe, bar(pts, r, pts.length * 6, 8));
  lineAt([[gz[0] - 0.05, gz[1] - 0.05, gz[2]], [gz[0] - 0.05, 1.06, gz[2]], [gz[0] - 0.02, 1.0, back + 0.1], [gz[0] + 0.2, 0.98, back + 0.07], [0.6, 0.98, back + 0.07], [half - 0.5, 0.98, back + 0.07], [half - 0.42, 0.9, back + 0.07], [half - 0.42, 0.05, back + 0.07]]);
  lineAt([[gz[0] + 0.05, gz[1] - 0.05, gz[2]], [gz[0] + 0.05, 1.12, gz[2]], [gz[0] + 0.09, 0.9, back + 0.08], [gz[0] + 0.3, 0.86, back + 0.07], [tap[0] - 0.12, 0.86, back + 0.07], [tap[0] - 0.05, 0.78, back + 0.09], [tap[0] - 0.05, 0.05, back + 0.12]]);
  for (const [x, y] of [[-1.25, 0.98], [-0.6, 0.98], [0.2, 0.98], [1.0, 0.98], [1.6, 0.98], [-1.4, 0.86]].slice(0, 4)) { pile.put(m.brass, turned([[0.014, -0.02], [0.022, -0.018], [0.022, 0.018], [0.014, 0.02]], 10), [x, y, back + 0.07], [0, 0, Math.PI / 2]); pile.put(m.brass, post(0.006, 0.006, 0.06), [x, y, back + 0.035], [Math.PI / 2, 0, 0]); }
  for (const x of [-1.05, 1.32]) { pile.put(m.brass, hoop(0.038, 0.006), [x, 0.98, back + 0.13]); for (const a of [0, TAU / 3, (2 * TAU) / 3]) pile.put(m.brass, post(0.004, 0.004, 0.038), [x + Math.sin(a) * 0.019, 0.98 + Math.cos(a) * 0.019, back + 0.13], [0, 0, -a]); pile.put(m.brass, post(0.007, 0.012, 0.06), [x, 0.98, back + 0.1], [Math.PI / 2, 0, 0]); }

  ///////////////
  // The basin, on the right-hand wall
  ///////////////
  const bs = { x: half, z: -3.02 };
  const toWall = -Math.PI / 2;                       // a thing whose back is to that wall, its own +z into the room
  const on = (x, y, z) => [bs.x - z, y, bs.z + x];
  pile.put(m.enamel, turned([[0.15, 0], [0.155, 0.02], [0.14, 0.05], [0.1, 0.09], [0.082, 0.16], [0.078, 0.4], [0.085, 0.56], [0.11, 0.66], [0.15, 0.72]], 16, [0.12, 0.6, 8, 0.08]), on(0, 0, 0.24));
  // Its bowl: a scalloped slab with a hollow, one surface.
  const basin = sheet(20, 11, (u, v) => {
    const a = -u * TAU;
    const [d, y] = [[0.62, 0.68], [0.8, 0.72], [0.96, 0.79], [1, 0.82], [1, 0.845], [0.98, 0.856], [0.9, 0.856], [0.8, 0.85], [0.74, 0.82], [0.62, 0.75], [0.36, 0.71], [0.02, 0.7]][Math.round(v * 11)];
    const p = (q, n) => Math.sign(q) * Math.abs(q) ** n;
    return [p(Math.cos(a), 0.72) * 0.31 * d, y, p(Math.sin(a), 0.72) * 0.225 * d + (d < 0.85 ? 0.02 : 0)];
  }, (u, v) => [u, v], true);
  pile.put(m.enamel, basin, on(0, 0, 0.235), [0, toWall, 0]);
  pile.put(m.enamel, block(0.62, 0.12, 0.022, 0.01), on(0, 0.9, 0.018), [0, toWall, 0]);
  pile.put(m.brass, post(0.022, 0.022, 0.006), on(0, 0.704, 0.255));
  for (const s of [-1, 1]) {
    pile.put(m.brass, turned([[0.024, 0], [0.024, 0.008], [0.014, 0.016], [0.012, 0.05], [0.02, 0.06], [0.018, 0.075], [0.008, 0.085], [0.008, 0.1]], 12), on(s * 0.17, 0.855, 0.08));
    cross(on(s * 0.17, 0.958, 0.08));
    pile.put(m.brass, bar([[0, 0.05, 0], [0, 0.066, 0.03], [0, 0.06, 0.075], [0, 0.035, 0.085]], 0.0085, 8, 7), on(s * 0.17, 0.855, 0.08), [0, toWall, 0]);
  }
  pile.put(plain('#D8E0C4', 0.4), plump(0.075, 0.03, 0.05, 4, 2), on(0.235, 0.875, 0.17), [0, 0.5, 0]);
  under.put(bs.x - 0.24, bs.z, 0.75, 0.75);
  // The looking glass, round-headed in a gilt frame, a shelf of glass under it, a lamp each side.
  const GLASS = [0.62, 0.9];
  const headed = arch(GLASS[0], GLASS[1], LOW ? 10 : 15).map(([x, y]) => [x, y - GLASS[1] / 2]);
  const shape = new THREE.Shape(headed.map(([x, y]) => new THREE.Vector2(x, y)));
  const mirrorY = 1.66;
  let mirror;
  if (LOW) {
    mirror = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), light(std('#A8B0A8', { rough: 0.1, metal: 0.6, flat: false, emissive: '#4A3020', ei: 0.5 })));
  } else mirror = looking(shape, GLASS, { px: 640, reach: 5 });
  mirror.position.set(...on(0, mirrorY, 0.022));
  mirror.rotation.y = toWall;
  mirror.name = 'bathroom-mirror';
  room.add(mirror);
  pile.put(m.brass, swept([...headed, headed[0]], [[-0.012, 0.004], [-0.01, 0.022], [0.006, 0.03], [0.014, 0.024], [0.024, 0.036], [0.046, 0.04], [0.064, 0.026], [0.07, 0]], false), on(0, mirrorY, 0.004), [0, toWall, 0]);
  pile.put(m.brass, turned([[0, 0], [0.02, 0.004], [0.032, 0.02], [0.022, 0.036], [0.03, 0.045], [0.012, 0.06], [0.004, 0.085], [0, 0.09]], 14), on(0, mirrorY + GLASS[1] / 2 + 0.05, 0.02));
  pile.put(m.glass, block(0.66, 0.009, 0.13, 0.003), on(0, 1.1, 0.075), [0, toWall, 0]);
  for (const s of [-1, 1]) { pile.put(m.brass, bar([[s * 0.27, 1.09, 0], [s * 0.27, 1.085, 0.08], [s * 0.27, 1.1, 0.145]], 0.006, 6, 6), on(0, 0, 0), [0, toWall, 0]); }
  const lampGlass = own(std('#E8C898', { rough: 0.3, flat: false, emissive: '#FFB050', ei: 0.75 }), 0.3);
  for (const s of [-1, 1]) {
    const x = s * 0.5;
    pile.put(m.brass, turned([[0.05, 0], [0.05, 0.008], [0.036, 0.016], [0.016, 0.024], [0.012, 0.04]], 16), on(x, 1.62, 0), [Math.PI / 2, 0, Math.PI / 2, 'XYZ']);
    pile.put(m.brass, bar([[x, 1.62, 0.01], [x, 1.6, 0.07], [x, 1.55, 0.12], [x, 1.58, 0.16], [x, 1.65, 0.16]], 0.008, 14, 7), on(0, 0, 0), [0, toWall, 0]);
    pile.put(m.brass, turned([[0.012, 0], [0.034, 0.012], [0.038, 0.03], [0.03, 0.034]], 14), on(x, 1.645, 0.16));
    pile.put(lampGlass, turned([[0.028, 0], [0.05, 0.02], [0.066, 0.06], [0.06, 0.1], [0.044, 0.13], [0.05, 0.15], [0.06, 0.165]], 10, [0.01, 0.16, 5, 0.1]), on(x, 1.675, 0.16));
  }
  // On the shelf: bottles, brushes in a mug, a shaving brush, and a pair of card spectacles, one eye red and one blue.
  const bottle = (at, r, h, color, k, glow = 0.25) => {
    const neck = r * 0.36;
    const profile = [[r * 0.9, 0], [r, h * 0.04], [r, h * (0.42 + 0.16 * hash(k))], [r * 0.8, h * 0.66], [neck, h * 0.76], [neck, h * 0.9], [neck * 1.4, h * 0.92], [neck * 1.4, h * 0.95]];
    pile.put(m.glass, turned(profile, 12), at);
    pile.put(own(std(color, { rough: 0.1, flat: false, emissive: color, ei: glow }), 0.5), turned([[0, 0.003], [r * 0.86, 0.003], [r * 0.9, h * 0.05], [r * 0.9, h * (0.3 + 0.12 * hash(k * 3))], [0, h * (0.3 + 0.12 * hash(k * 3))]], 12), at);
    pile.put(k % 2 ? m.brass : m.walnut, turned([[neck * 0.8, 0], [neck * 1.5, h * 0.03], [neck * 1.3, h * 0.09], [0, h * 0.11]], 10), [at[0], at[1] + h * 0.94, at[2]]);
  };
  bottle(on(-0.25, 1.106, 0.07), 0.026, 0.15, '#1C7A6A', 1);
  bottle(on(-0.17, 1.106, 0.085), 0.02, 0.11, '#C46A18', 2);
  bottle(on(0.25, 1.106, 0.075), 0.03, 0.13, '#7A2A6A', 3);
  pile.put(m.enamel, turned([[0.028, 0], [0.032, 0.01], [0.031, 0.08], [0.034, 0.085], [0.029, 0.085], [0.027, 0.02], [0, 0.015]], 16), on(-0.07, 1.106, 0.075));
  [['#C23A2A', 0.2, 0.1], ['#2A6AA0', -0.25, 0.15], ['#E0B040', 0.05, -0.28]].forEach(([c, a, b], k) => { const ink = plain(c, 0.35); pile.put(ink, bar([[0, 0.02, 0], [a * 0.06, 0.1, b * 0.06], [a * 0.13, 0.19, b * 0.13]], 0.0035, 5, 5), on(-0.07, 1.106, 0.075)); pile.put(m.linen, block(0.008, 0.024, 0.009, 0.001), [on(-0.07, 0, 0.075)[0] + a * 0.125, 1.286, on(-0.07, 0, 0.075)[2] + b * 0.125], [0, k, 0]); });
  pile.put(m.enamel, turned([[0.014, 0], [0.016, 0.02], [0.009, 0.032], [0.013, 0.045]], 12), on(0.04, 1.106, 0.08));
  pile.put(plain('#C8B090', 0.95), turned([[0.012, 0.044], [0.019, 0.075], [0.017, 0.092], [0, 0.1]], 12), on(0.04, 1.106, 0.08));
  const card = plain('#EDE6D8', 0.8, 0, 0, THREE.DoubleSide);
  for (const [s, c] of [[-1, '#D81E1E'], [1, '#1E50D8']]) { const e = own(std(c, { rough: 0.2, flat: false, side: THREE.DoubleSide, emissive: c, ei: 0.5 }), 0.4); pile.put(e, new THREE.PlaneGeometry(0.036, 0.026), on(0.14 + s * 0.026, 1.122, 0.1), [-0.25, toWall, 0, 'YXZ']); pile.put(card, hoop(0.0215, 0.0045).rotateZ(Math.PI / 4), on(0.14 + s * 0.026, 1.122, 0.099), [-0.25, toWall, 0, 'YXZ'], [1.12, 0.86, 1]); }

  ///////////////
  // The towels, on the left-hand wall
  ///////////////
  const rz = -3.0;
  const rx = -half + 0.16;
  for (const s of [-1, 1]) { pile.put(m.pipe, bar([[rx, 0.03, rz + s * 0.42], [rx, 0.4, rz + s * 0.42], [rx, 1.02, rz + s * 0.42], [rx, 1.13, rz + s * 0.36], [rx, 1.16, rz + s * 0.24]], 0.019, 13, 5, { fine: true })); pile.put(m.brass, turned([[0.045, 0], [0.045, 0.012], [0.028, 0.026], [0.022, 0.04]], 14), [rx, 0, rz + s * 0.42]); for (const y of [0.2, 0.52, 0.84]) pile.put(m.brass, ball(0.028), [rx, y, rz + s * 0.42]); }
  pile.put(m.pipe, bar([[rx, 1.16, rz - 0.26], [rx, 1.165, rz], [rx, 1.16, rz + 0.26]], 0.019, 8, 8));
  for (const y of [0.2, 0.52, 0.84]) pile.put(m.pipe, bar([[rx, y, rz - 0.42], [rx, y, rz + 0.42]], 0.015, 3, 8));
  const fit = (geometry) => { const uv = geometry.attributes.uv; let [a, b] = [0, 0]; for (let i = 0; i < uv.count; i += 1) { a = Math.max(a, uv.getX(i)); b = Math.max(b, uv.getY(i)); } for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / a, uv.getY(i) / b); return geometry; };
  const hang = (material, y, z, wide, long0, long1, k) => pile.put(material, fit(thrown([[-0.036, y - long0], [-0.032, y - long0 * 0.5], [-0.026, y - 0.02], [0, y + 0.026], [0.028, y - 0.02], [0.036, y - long1 * 0.5], [0.044, y - long1]], wide, { cols: 8, rows: 7, wave: 0.012, folds: 2.2, seed: k, from: 0.55 })), [rx, 0, z]);
  hang(towels[0], 1.18, rz + 0.17, 0.36, 0.5, 0.6, 1);
  hang(towels[1], 0.855, rz - 0.2, 0.36, 0.26, 0.5, 4);
  hang(towels[2], 0.535, rz + 0.19, 0.34, 0.2, 0.36, 7);
  under.put(rx + 0.05, rz, 0.5, 1.2);
  // A shelf over them with towels rolled, and jars of bath salts lit from the window.
  pile.put(m.walnut, block(0.2, 0.03, 1.0, 0.008), [-half + 0.1, 1.74, rz]);
  for (const s of [-1, 1]) pile.put(m.old, bar([[-half + 0.01, 1.56, rz + s * 0.38], [-half + 0.06, 1.58, rz + s * 0.38], [-half + 0.1, 1.66, rz + s * 0.38], [-half + 0.17, 1.72, rz + s * 0.38]], 0.009, 10, 6));
  [[0, -0.27, 0], [2, -0.262, 1], [0, -0.276, 2], [1, -0.268, 3]].forEach(([c, z, k]) => { for (const s of [-1, 1]) if (s > 0) pile.put(towels[c], block(0.165 - 0.006 * k, 0.047, 0.32 - 0.012 * k, 0.018, k), [-half + 0.1, 1.779 + k * 0.049, rz + z], [0, 0.03 * Math.sin(k * 2), 0]); });
  const salts = (z, r, h, c, k) => { const at = [-half + 0.1, 1.755, rz + z]; pile.put(m.glass, turned([[r * 0.95, 0], [r, 0.006], [r, h * 0.82], [r * 0.78, h * 0.94], [r * 0.8, h]], 16), at); pile.put(plain(c, 0.8), turned([[0, 0.004], [r * 0.9, 0.004], [r * 0.92, h * (0.5 + 0.2 * hash(k))], [r * 0.5, h * (0.55 + 0.2 * hash(k))], [0, h * (0.58 + 0.2 * hash(k))]], 14), at); pile.put(m.brass, turned([[r * 0.84, 0], [r * 0.88, 0.012], [r * 0.4, 0.024], [0.008, 0.03], [0.013, 0.044], [0, 0.054]], 16), [at[0], at[1] + h, at[2]]); };
  salts(0.08, 0.05, 0.16, '#D86A8A', 1);
  salts(0.21, 0.044, 0.2, '#4AA8A0', 2);
  salts(0.33, 0.054, 0.13, '#E8D8A0', 3);

  ///////////////
  // Green things
  ///////////////
  const frond = own(Object.assign(std('#FFFFFF', { rough: 0.55, flat: false, side: THREE.DoubleSide }), { alphaTest: 0.4, map: canvasTex(128, 256, drawFrond) }));
  const fern = (at, many, size, seed) => { for (let k = 0; k < many; k += 1) { const a = (k / many) * TAU * 2.4 + hash(k * 3 + seed); const l = size * (0.7 + 0.5 * hash(k * 5 + seed)); const up = 0.5 + 0.8 * hash(k * 7 + seed); pile.put(frond, sheet(2, 5, (u, v) => { const r = l * (v * 0.95 - 0.12 * v * v); return [(u - 0.5) * l * 0.32, l * (up * v - (0.75 + 0.4 * up) * v * v) + Math.abs(u - 0.5) * -0.04, r]; }, (u, v) => [u, v]), at, [0, a, 0]); } };
  // A tall stand in the far right corner, a great fern in a peacock pot.
  const fz = [half - 0.42, back + 0.46];
  pile.put(m.walnut, turned([[0.13, 0], [0.135, 0.02], [0.08, 0.05], [0.035, 0.09], ...bead(0.03, 0.12, 0.05, 0.02), [0.036, 0.42], ...bead(0.028, 0.68, 0.04, 0.018), [0.05, 0.76], [0.155, 0.79], [0.15, 0.815]], 12), [fz[0], 0, fz[1]]);
  pile.put(m.dado, turned([[0.08, 0], [0.11, 0.03], [0.145, 0.1], [0.15, 0.16], [0.135, 0.2], [0.155, 0.22], [0.15, 0.235], [0.125, 0.225], [0, 0.2]], 22), [fz[0], 0.815, fz[1]]);
  fern([fz[0], 1.02, fz[1]], LOW ? 14 : 18, 0.66, 3);
  under.put(fz[0], fz[1], 0.6, 0.6);
  // Ivy hung from the ceiling in a brass bowl, by the near end of the left wall.
  const iv = [-half + 0.5, 2.28, -2.0];
  pile.put(m.brass, turned([[0, 0], [0.03, 0.004], [0.09, 0.03], [0.13, 0.08], [0.14, 0.13], [0.15, 0.14], [0.13, 0.145]], 20), iv);
  for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU; pile.put(m.old, bar([[iv[0] + Math.sin(a) * 0.14, iv[1] + 0.14, iv[2] + Math.cos(a) * 0.14], [iv[0], tall - 0.1, iv[2]]], 0.0035, 2, 4)); }
  trailing(pile, { leaf, stem }, [iv[0], iv[1] + 0.12, iv[2]], { heap: LOW ? 24 : 38, spread: 0.18, tall: 0.14, size: 0.1, seed: 5, falls: [[1.4, 0.5, 0.19], [2.0, 0.62, 0.19]] });

  ///////////////
  // Either side of the door
  ///////////////
  const front = -FRONT;
  // The high cistern, its chain and the throne under it, behind the door's leaf.
  const lx = -1.62;
  pile.put(m.walnut, block(0.52, 0.28, 0.2, 0.012, 3), [lx, 2.24, front - 0.12]);
  pile.put(m.walnut, block(0.57, 0.03, 0.24, 0.01, 5), [lx, 2.395, front - 0.12]);
  pile.put(m.brass, turned([[0.09, 0], [0.092, 0.008], [0.076, 0.016], [0.07, 0.01], [0.03, 0.01], [0.022, 0.02], [0, 0.024]], 22), [lx, 2.24, front - 0.22], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) pile.put(m.walnut, block(0.13, 0.17, 0.014, 0.006, s), [lx + s * 0.175, 2.24, front - 0.222]);
  for (const s of [-1, 1]) pile.put(m.old, bar([[lx + s * 0.19, 1.9, front], [lx + s * 0.19, 1.95, front - 0.1], [lx + s * 0.19, 2.09, front - 0.19]], 0.012, 8, 6));
  pile.put(m.pipe, bar([[lx, 2.1, front - 0.1], [lx, 1.4, front - 0.07], [lx, 0.6, front - 0.07], [lx, 0.42, front - 0.1], [lx, 0.36, front - 0.2]], 0.024, 18, 9));
  pile.put(m.enamel, sheet(16, 9, (u, v) => { const a = -u * TAU; const [d, y] = [[0.74, 0], [0.76, 0.04], [0.62, 0.1], [0.62, 0.2], [0.8, 0.29], [0.98, 0.36], [1, 0.395], [0.96, 0.41], [0.76, 0.405], [0.5, 0.26]][Math.round(v * 9)]; const c = Math.cos(a); return [Math.sin(a) * 0.185 * d, y, c * (c < 0 ? 0.27 : 0.2) * d - (y < 0.3 ? 0 : 0.02)]; }, (u, v) => [u, v], true), [lx, 0, front - 0.4]);
  pile.put(m.walnut, sheet(16, 5, (u, v) => { const a = -u * TAU; const [d, y] = [[1.03, 0], [1.05, 0.012], [1.02, 0.024], [0.72, 0.026], [0.68, 0.014], [0.68, 0]][Math.round(v * 5)]; const c = Math.cos(a); return [Math.sin(a) * 0.185 * d, y, c * (c < 0 ? 0.27 : 0.2) * d - 0.02]; }, (u, v) => [u * 1.4, v * 0.2], true), [lx, 0.412, front - 0.4]);
  pile.put(m.walnut, block(0.36, 0.44, 0.022, 0.01, 8), [lx, 0.66, front - 0.17], [0.12, 0, 0]);
  pile.put(m.brass, bar([[lx + 0.24, 2.1, front - 0.17], [lx + 0.24, 1.32, front - 0.17]], 0.003, 2, 4));
  pile.put(m.enamel, turned([[0.004, 0], [0.018, 0.015], [0.022, 0.05], [0.012, 0.085], [0.015, 0.1], [0, 0.11]].map(([r, y]) => [r, y]), 12), [lx + 0.24, 1.22, front - 0.17]);
  under.put(lx, front - 0.35, 0.7, 0.9);
  // A row of hooks on the other side: a dressing gown with something orange in its pocket, and a very long scarf.
  const hx = 1.45;
  pile.put(m.walnut, block(1.15, 0.1, 0.024, 0.008, 9), [hx, 1.82, front - 0.012]);
  const hook = (x) => { pile.put(m.brass, turned([[0.022, 0], [0.022, 0.006], [0.008, 0.012]], 12), [x, 1.82, front - 0.024], [-Math.PI / 2, 0, 0]); pile.put(m.brass, bar([[x, 1.82, front - 0.03], [x, 1.79, front - 0.07], [x, 1.8, front - 0.105], [x, 1.84, front - 0.11]], 0.006, 10, 6)); };
  for (const x of [1.0, 1.3, 1.74]) hook(x);
  const robe = own(skin((pen, w, h, what) => { cloth('#2A3E78')(pen, w, h, what); if (what !== 'colour') return; for (let k = 0; k < 8; k += 1) { pen.fillStyle = k % 2 ? 'rgba(180,60,50,0.75)' : 'rgba(220,196,140,0.6)'; pen.fillRect((k + 0.3) * (w / 8), 0, w * (k % 2 ? 0.02 : 0.008), h); } }, { size: [192, 192], per: [0.44, 0.44], rough: 0.92, strength: 1.2, side: THREE.DoubleSide }));
  const gown = (u, v) => { const w = mix(0.055, 0.25, smooth(clamp(v * 3.2))) + 0.05 * v; const a = (u - 0.5) * 2; const f = Math.sin(a * 9 + 0.7 * Math.sin(v * 3)) * 0.022 * clamp(v * 2) + 0.008 * Math.sin(a * 23 + v * 4); return [a * w, 1.79 - 1.24 * v - 0.05 * a * a * clamp(1 - v * 4), -(0.05 + 0.075 * Math.sqrt(Math.max(0, 1 - a * a)) * clamp(0.4 + v * 2) + f)]; };
  pile.put(robe, sheet(20, 7, gown, (u, v) => [u * 0.8, v * 1.24]), [1.3, 0, front]);
  for (const s of [-1, 1]) pile.put(robe, sheet(6, 6, (u, v) => { const a = -u * TAU * s; const r = (0.058 + 0.014 * v + 0.008 * Math.sin(u * 19 + v * 6)) * Math.sqrt(clamp(v * 9 + 0.02)); return [s * (0.15 + 0.12 * Math.sqrt(v)) + Math.cos(a) * r, 1.69 - 0.68 * v + 0.02 * Math.cos(a) * s, -0.115 - 0.02 * v + Math.sin(a) * r * 0.75]; }, (u, v) => [u * 0.4, v * 0.62]), [1.3, 0, front]);
  pile.put(robe, sheet(2, 10, (u, v) => { const a = v * 2 - 1; const w = 0.045 - 0.012 * Math.abs(a); return [a * 0.09 + (u - 0.5) * w * (a < 0 ? -1 : 1), 1.77 - 0.75 * Math.abs(a) ** 1.2 + 0.02 * u, -0.15 - 0.012 * Math.sin(u * Math.PI) - 0.02 * Math.abs(a)]; }, (u, v) => [v * 1.4, u * 0.1]), [1.3, 0, front]);
  pile.put(robe, block(0.13, 0.13, 0.012, 0.005), [1.42, 0.98, front - 0.158], [0, 0.12, 0.04]);
  const fruit = plain('#F07A14', 0.45, 0, 0.12);
  pile.put(fruit, ball(0.034), [1.42, 1.06, front - 0.152], [0, 0, 0], [1, 0.9, 1]);
  pile.put(stem, post(0.004, 0.003, 0.008), [1.42, 1.093, front - 0.152]);
  const knit = own(skin((pen, w, h, what) => { const inks = ['#7A2A22', '#B8863A', '#5A4632', '#8A8A78', '#6A2A4A', '#A85A24', '#3E4A34', '#C8A878']; let y = 0; for (let k = 0; y < h; k += 1) { const t = h * (0.02 + 0.05 * hash(k * 3.3)); if (what === 'colour') { pen.fillStyle = inks[Math.floor(hash(k * 7.7) * 8)]; pen.fillRect(0, y, w, t + 1); } y += t; } if (what === 'height') { pen.fillStyle = grey(0.5); pen.fillRect(0, 0, w, h); } for (let x = 0; x < w; x += w / 16) { pen.fillStyle = what === 'colour' ? 'rgba(0,0,0,0.2)' : grey(0.15); pen.fillRect(x, 0, w / 48, h); } for (let q = 0; q < h; q += h / 200) { pen.fillStyle = what === 'colour' ? 'rgba(0,0,0,0.12)' : 'rgba(40,40,40,0.5)'; pen.fillRect(0, q, w, h / 500); } }, { size: [64, 768], relief: [32, 384], per: [1, 1], rough: 0.95, strength: 1.5, side: THREE.DoubleSide }));
  const scarf = (x, l0, l1, k) => pile.put(knit, sheet(3, 18, (u, v) => { const t = v * 2 - 1; const s = Math.sign(t) || 1; const d = Math.abs(t); const l = t < 0 ? l0 : l1; const y = d < 0.05 ? 1.825 - 0.02 * (d / 0.05) ** 2 : 1.805 - l * ((d - 0.05) / 0.95); const w = 0.055 + 0.06 * smooth(clamp(d * 3)); return [x + s * 0.055 * smooth(clamp(d * 6)) + (u - 0.5) * w + 0.012 * Math.sin(d * 6 + k), Math.max(0.03 + 0.012 * u, y), front - 0.1 - 0.018 * Math.sin((u - 0.5) * 7 + d * 5) - 0.012 * s - (y < 0.03 ? (0.03 - y) * 0.7 : 0)]; }, (u, v) => [u, v]));
  scarf(1.74, 1.55, 1.95, 1);
  for (const s of [-1, 1]) pile.put(knit, fringe([1.74 + s * 0.055 - 0.05, s < 0 ? 0.26 : 0.03, front - 0.11], [1.74 + s * 0.055 + 0.05, s < 0 ? 0.26 : 0.03, front - 0.11], s < 0 ? 0.09 : 0.02, 8, s));
  // A brass-bound stool below, with bath books and a loofah.
  const st = [1.9, front - 0.3];
  for (const a of [0.5, 2.1, 3.7, 5.2]) pile.put(m.walnut, bar([[st[0] + Math.sin(a) * 0.1, 0.42, st[1] + Math.cos(a) * 0.1], [st[0] + Math.sin(a) * 0.15, 0, st[1] + Math.cos(a) * 0.15]], (t) => 0.016 - 0.004 * t, 4, 7));
  pile.put(m.walnut, turned([[0, 0.41], [0.15, 0.41], [0.165, 0.42], [0.168, 0.435], [0.16, 0.447], [0, 0.45]], 24), [st[0], 0, st[1]]);
  pile.put(m.brass, turned([[0.1, 0.2], ...bead(0.118, 0.2, 0.014, 0.005), [0.1, 0.214]], 20), [st[0], 0, st[1]]);
  pile.put(towels[0], block(0.24, 0.045, 0.2, 0.016), [st[0], 0.474, st[1]], [0, 0.2, 0]);
  pile.put(towels[1], block(0.23, 0.04, 0.19, 0.015), [st[0], 0.517, st[1]], [0, 0.1, 0]);
  pile.put(plain('#C89A5A', 0.95), plump(0.15, 0.08, 0.08, 4, 3), [st[0] - 0.01, 0.575, st[1]], [0, 0.7, 0]);
  under.put(st[0], st[1], 0.55, 0.55);

  ///////////////
  // Underfoot and overhead
  ///////////////
  // A thick mat before the bath, woven with a round figure.
  const rug = own(skin((pen, w, h, what) => { towelling('#1C5058', '#1C5058')(pen, w, h, what); const s = w / 2; if (what === 'colour') { pen.save(); pen.scale(1, 1); gallifreyan(pen, w * 0.5, h * 0.5, h * 0.36, '#E0BC74', 5); for (const x of [0.15, 0.85]) gallifreyan(pen, w * x, h * 0.5, h * 0.17, '#C89A54', x > 0.5 ? 3 : 8); pen.strokeStyle = '#E0BC74'; pen.lineWidth = h * 0.02; pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88); pen.restore(); } return s; }, { size: [448, 224], relief: [256, 128], per: [1, 1], rough: 0.97, strength: 2 }));
  const mat = [tub[0] + 0.12, bz + 0.86];
  pile.put(rug, sheet(11, 6, (u, v) => { const [a, b] = [u - 0.5, 0.5 - v]; const e = Math.min(1, Math.min(0.5 - Math.abs(a), (0.5 - Math.abs(b)) * 0.55) * 26); return [a * 1.12, 0.008 + 0.018 * Math.sqrt(Math.max(0, e)) + 0.003 * Math.sin(a * 17) * Math.sin(b * 9 + a * 6), b * 0.6]; }, (u, v) => [u, 1 - v]), [mat[0], FLOOR_UP, mat[1]], [0, 0.07, 0]);
  under.put(mat[0], mat[1], 1.4, 0.85, 0.07);

  // Three plates from an old book of sea things, framed, on the left wall by the door.
  const plates = own(std('#FFFFFF', { rough: 0.35, flat: false }), 0.25);
  plates.map = canvasTex(768, 320, drawPlates);
  [[-2.72, 2.2], [-1.36, 1.92], [-3.26, 2.2]].forEach(([z, y], k) => {
    const p = new THREE.PlaneGeometry(0.24, 0.3);
    const uv = p.attributes.uv;
    for (let i = 0; i < 4; i += 1) uv.setX(i, (uv.getX(i) + k) / 3);
    pile.put(plates, p, [-half + 0.012, y, z], [0, Math.PI / 2, 0]);
    pile.put(k === 1 ? m.brass : m.walnut, swept([[-0.12, -0.15], [-0.12, 0.15], [0.12, 0.15], [0.12, -0.15]], [[-0.006, 0.008], [-0.004, 0.02], [0.01, 0.026], [0.022, 0.018], [0.03, 0.022], [0.036, 0]], true), [-half, y, z], [0, Math.PI / 2, 0]);
  });

  // The lantern: a star of amber glass and brass on a chain.
  const lantern = new THREE.Group();
  lantern.position.set(0, tall, -2.0);
  room.add(lantern);
  {
    const made = crew(lantern);
    made.put(m.brass, turned([[0.07, 0], [0.07, -0.01], [0.04, -0.03], [0.012, -0.045]].reverse(), 18));
    for (let k = 0; k < 4; k += 1) made.put(m.brass, hoop(0.021, 0.004), [0, -0.06 - k * 0.044, 0], [0, k % 2 ? Math.PI / 2 : 0, 0], [0.7, 1.3, 1]);
    const [cy, r] = [-0.42, 0.17];
    const ico = new THREE.IcosahedronGeometry(r, 0).attributes.position;
    const amber = own(clear(std('#F0B860', { rough: 0.15, flat: true, opacity: 0.62, side: THREE.DoubleSide, emissive: '#C8560E', ei: 0.55 })), 0.6);
    const edges = new Map();
    const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const spikes = [];
    for (let f = 0; f < ico.count; f += 3) {
      [a, b, c].forEach((p, i) => p.fromBufferAttribute(ico, f + i));
      n.copy(a).add(b).add(c).normalize().multiplyScalar(r * 1.42);
      for (const [p, q] of [[a, b], [b, c], [c, a]]) { spikes.push(...p.toArray(), ...q.toArray(), ...n.toArray()); const key = [p, q].map((s) => s.toArray().map((v) => v.toFixed(3)).join()).sort().join('|'); edges.set(key, [p.toArray(), q.toArray()]); }
    }
    const star = new THREE.BufferGeometry();
    star.setAttribute('position', new THREE.Float32BufferAttribute(spikes, 3));
    star.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((spikes.length / 3) * 2), 2));
    star.computeVertexNormals();
    made.put(amber, star, [0, cy, 0]);
    for (const [p, q] of edges.values()) made.put(m.brass, bar([p, q], 0.0045, 1, 4), [0, cy, 0]);
    made.put(lit('#FFC070', 1.8), ball(0.05), [0, cy, 0]);
    made.done();
  }

  ///////////////
  // Steam, and the drip
  ///////////////
  const steam = PAGE ? new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color('#FFE2C4') } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; varying float vK; void main() { vAt = uv; vec4 o = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); o.x += position.x; vK = position.z; gl_Position = projectionMatrix * o; }',
    fragmentShader: `uniform float time; uniform vec3 tint; varying vec2 vAt; varying float vK;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float y = vAt.y;
        float bend = (n(vec2(y * 2.2 - time * 0.16, vK * 7.0)) - 0.5) * 0.75 * y + 0.12 * sin(y * 7.0 - time * 0.5 + vK * 5.0) * y;
        float x = vAt.x - 0.5 - bend * 0.5;
        float wide = mix(0.05, 0.2, y);
        float curl = n(vec2(x * 9.0 + n(vec2(x * 5.0, y * 3.0 - time * 0.22)) * 2.4, y * 4.5 - time * 0.34 + vK * 3.0));
        float a = exp(-x * x / (wide * wide)) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.35, 1.0, y)) * smoothstep(0.28, 0.85, curl);
        gl_FragColor = vec4(tint, a * 0.34);
        #include <colorspace_fragment>
      }`,
  }) : null;
  if (steam) [[0.32, -0.02, 0.8, 1.25], [-0.02, 0.1, 0.7, 1.05], [0.58, 0.05, 0.6, 0.9]].forEach(([x, z, w, h], k) => {
    const wisp = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    { const p = wisp.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, k + 1); }
    const mesh = new THREE.Mesh(wisp, steam);
    mesh.position.set(tub[0] + x, BATH.water + 0.02, tub[2] + z);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mesh.name = 'bathroom-steam';
    room.add(mesh);
  });
  const drop = new THREE.Mesh(ball(0.0065), m.enamel);
  room.add(drop);

  pile.done();
  under.done();
  flames.frustumCulled = false;
  flames.count = wicks.length;
  room.add(flames);

  const spot = new THREE.Object3D();
  const [sunTint, candleTint] = [light.lamps[0].clone(), light.lamps[3].clone()];
  const idle = (t) => {
    // The duck rides the water and comes slowly about.
    const drift = t * 0.11;
    duck.position.set(tub[0] + 0.08 + 0.05 * Math.sin(drift * 1.7), BATH.water - 0.004 + 0.004 * Math.sin(t * 1.4), tub[2] + 0.14 + 0.04 * Math.cos(drift));
    duck.rotation.set(0.05 * Math.sin(t * 1.1), -1.1 + 0.7 * Math.sin(drift), 0.05 * Math.sin(t * 1.4 + 1));
    if (water.normalMap) water.normalMap.offset.set(t * 0.012, Math.sin(t * 0.21) * 0.05);
    if (steam) steam.uniforms.time.value = t;
    wicks.forEach(([x, y, z], k) => {
      const f = 1 + 0.1 * Math.sin(t * 11 + k * 3) + 0.07 * Math.sin(t * 17.3 + k * 5);
      spot.position.set(x, y, z);
      spot.rotation.set(0.07 * Math.sin(t * 3.1 + k), 0, 0.08 * Math.sin(t * 2.3 + k * 2));
      spot.scale.set(1, f, 1);
      spot.updateMatrix();
      flames.setMatrixAt(k, spot.matrix);
    });
    flames.instanceMatrix.needsUpdate = true;
    lantern.rotation.set(0.012 * Math.sin(t * 0.7), 0.5 * Math.sin(t * 0.09), 0.014 * Math.sin(t * 0.53));
    // A cloud goes over the suns now and then.
    const sky = 0.9 + 0.1 * Math.sin(t * 0.23) * Math.sin(t * 0.13 + 1);
    pane.emissiveIntensity = 1.5 * sky;
    day.power.x = 6 * sky * sky;
    light.lamps[0].copy(sunTint).multiplyScalar(sky);
    light.lamps[3].copy(candleTint).multiplyScalar(0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3));
    // One drop from the tap at a time.
    const fall = (t % 3.4) / 3.4;
    const s = clamp(fall * 1.25);
    const g = clamp((fall - 0.8) / 0.09);
    drop.visible = g < 1;
    drop.position.set(tap[0] + 0.195, 0.722 - (0.722 - BATH.water) * g * g, tap[2]);
    drop.scale.setScalar(0.3 + 0.7 * s);
  };
  idle(0);
  return { idle };
}
