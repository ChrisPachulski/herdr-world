// The case at the head of the boot cupboard's stair: the dozen nobody is lent. Each has its own shape,
// its own engraved plate and its own coloured lamp behind it (showcase.js makes the case and its light;
// kitchen-boots.js has the lasts they are drawn on). kitchen.js says where it stands.
import { THREE, LOW, TAU, ball, block, canvasTex, chance, hoop, moulded, plateOn, rod, showcase, stuff, swept, turned } from './showcase.js';
import { MAKES, along, lifted, paintUpper, shaped, skin, soon } from './kitchen-boots.js';
import { sheet } from './kitchen-things.js';

const mix = (a, b, t) => a + (b - a) * t;
const fine = (n) => (LOW ? Math.max(3, Math.round(n * 0.6)) : n);
// Lasts of their own, beside the cupboard's makes: a court shoe, a bare foot for straps, a dancer's platform.
Object.assign(MAKES, {
  court: { rows: [[0, 0.2, -0.066, 0.039, 0.09], [0.014, 0.203, -0.072, 0.042, 0.09], [0.03, 0.178, -0.073, 0.0405, 0.075], [0.041, 0.146, -0.072, 0.037, 0.05], [0.05, 0.12, -0.071, 0.034, 0.03]], heel: 0.062, thick: 0.007, fold: 0, rim: 0.01, point: 0.34, curl: 0.004 },
  bare: { rows: [[0, 0.2, -0.07, 0.042, 0.088], [0.02, 0.2, -0.074, 0.045, 0.088], [0.042, 0.176, -0.073, 0.043, 0.07], [0.062, 0.13, -0.07, 0.039, 0.045], [0.084, 0.09, -0.067, 0.035, 0.02], [0.115, 0.058, -0.062, 0.031, 0], [0.16, 0.05, -0.06, 0.032, 0], [0.21, 0.052, -0.062, 0.037, 0]], heel: 0.012, thick: 0.012, fold: 0, rim: 0, curl: 0.004 },
  dancer: { rows: [[0, 0.2, -0.072, 0.044, 0.088], [0.018, 0.206, -0.077, 0.047, 0.088], [0.04, 0.19, -0.077, 0.0455, 0.075], [0.056, 0.15, -0.075, 0.042, 0.055], [0.068, 0.118, -0.073, 0.038, 0.03]], heel: 0.055, thick: 0.05, fold: 0, rim: 0.006, curl: 0.004 },
});
MAKES.pointe = { ...MAKES.court, heel: 0, thick: 0.004, point: 0, curl: 0 };

///////////////
// What shoes are made of
///////////////

// A last's skin from row s0 to row s1, standing out by grow; its picture runs round it and up it.
const upper = (name, { rows = 8, around = 20, grow = 0, s0 = 0, s1 = MAKES[name].rows.length - 1, u0 = 0, u1 = 1 } = {}) => {
  const [n, m] = [fine(rows), fine(around)], go = (j) => mix(u0, u1, j / m);
  return sheet(n, m, (t, u) => skin(name, mix(s0, s1, t), mix(u0, u1, u), grow), (i, j) => [go(j), along(name, mix(s0, s1, i / n))], u1 - u0 === 1);
};
// Down inside from its mouth, and the bed the foot lies on.
const lining = (name, down = 2.2) => { const last = MAKES[name].rows.length - 1; return sheet(2, fine(20), (t, u) => skin(name, last - down * t, u, -0.0012 - 0.011 * Math.min(0.5, t)), undefined, true); };
const bed = (name, s = 0.4) => sheet(1, fine(12), (t, u) => { const p = skin(name, s, u, -0.002); return t ? p : [0, mix(p[1], lifted(MAKES[name], p[2]), 0.5), p[2]]; }, undefined, true);
// The sole's edge, thick deep, and its underside.
const sole = (name, thick = MAKES[name].thick, out = 0.003, around = 18) => {
  const edge = (u, grow) => { const p = skin(name, 0, u, grow); return p; };
  const rings = [(u) => { const p = edge(u, out - 0.002); return [p[0] * 0.1, p[1] - thick, p[2]]; }, (u) => { const p = edge(u, out - 0.001); return [p[0], p[1] - thick, p[2]]; }, (u) => { const p = edge(u, out); return [p[0], p[1], p[2]]; }, (u) => { const p = edge(u, -0.003); return [p[0], p[1] + 0.0015, p[2]]; }];
  return sheet(rings.length - 1, fine(around), (t, u) => rings[Math.round(t * (rings.length - 1))](u), undefined, true);
};
// A heel under the back of it: half its width and depth at the top, its waist and its foot as parts of that.
const heel = (name, { w, d, z, waist = 0.5, foot = 0.6, at = 0.6, thick = MAKES[name].thick }) => sheet(fine(4), fine(10), (t, u) => {
  const a = u * TAU, k = t < at ? mix(waist, 1, (1 - t / at) ** 2) : mix(waist, foot, ((t - at) / (1 - at)) ** 1.6), out = Math.cos(a) * (Math.cos(a) > 0 ? 0.75 : 1);
  return [w * k * Math.sin(a), mix(lifted(MAKES[name], z + d * out) - thick, 0, t), z + d * k * out - d * 0.25 * (1 - k)];
}, undefined, true);
// A strap w wide laid over a last along a path of [row, round] points.
const strap = (name, path, w, { grow = 0.003, many = 10 } = {}) => {
  grow += LOW ? 0.0035 : 0;                             // coarser shoes have flatter sides for it to clear
  const line = new THREE.CatmullRomCurve3(path.map(([s, u]) => new THREE.Vector3(s, u, 0))), n = fine(many), v = (p) => new THREE.Vector3(...p);
  const rail = Array.from({ length: n + 1 }, (_, i) => { const q = line.getPoint(i / n); return [v(skin(name, q.x, q.y, grow)), v(skin(name, q.x, q.y, grow + 0.01))]; });
  const across = rail.map(([p, o], i) => rail[Math.min(n, i + 1)][0].clone().sub(rail[Math.max(0, i - 1)][0]).cross(o.clone().sub(p)).normalize());
  return sheet(n, 1, (t, u) => { const i = Math.round(t * n), [p] = rail[i]; return p.clone().addScaledVector(across[i], (u - 0.5) * w).toArray(); });
};
// A band w wide over a bare foot, from z = a at its inner edge to b at its outer.
const over = (a, b, w) => { const [n, high] = [fine(10), (z) => mix(0.082, 0.02, Math.min(1, Math.max(0, (z - 0.02) / 0.16)) ** 0.75)]; return sheet(n, 1, (t, v) => { const a0 = t * Math.PI, z = mix(a, b, t) + (v - 0.5) * w, half = 0.044 - 0.1 * Math.max(0, z - 0.14); return [-half * Math.cos(a0) - 0.012 * Math.max(0, z / 0.2), lifted(MAKES.bare, z) + high(z) * Math.sin(a0) ** 0.75, z]; }); };
// Polished metal carries the room in bands up and down it: a pale sky, a dark line where the floor begins, the lamp.
const mirrorlike = (g) => {
  const uv = g.attributes.uv, color = [];
  for (let i = 0; i < uv.count; i += 1) { const u = uv.getX(i) * TAU, k = 0.5 + 0.5 * Math.sin(3 * u + 0.9 + 0.7 * Math.sin(uv.getY(i) * 5)), v = 0.07 + 0.93 * Math.min(1, Math.max(0, (k - 0.22) / 0.5)) ** 1.6; color.push(v * 0.92, v * 0.97, Math.min(1, v * 1.05 + 0.03)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
};
// Only one kind of part out of a shoe of the cupboard's own (its sole, its laces, its buckles).
const partOf = (made, kind) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(made.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(made.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(made.uv, 2));
  g.setIndex(made.index.filter((_, i, all) => made.part[all[i - (i % 3)]] === kind));
  return g;
};
const flat = (points, deep, bevel = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), bevel ? { depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 } : { depth: deep, bevelEnabled: false });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);                           // for what is too small to have its edges eased
const glow = (color, by = 1) => ({ color, rough: 0.5, glow: by });

///////////////
// Their pictures
///////////////

const PX = LOW ? 256 : 512;
const LEAF = new THREE.ShapeGeometry(new THREE.Shape([[0, 0.12], [0.5, 0.34], [0.62, 0.58], [0.36, 0.86], [0, 1], [-0.36, 0.86], [-0.62, 0.58], [-0.5, 0.34]].map((q) => new THREE.Vector2(...q))));
// One of the cupboard's own makes, painted and dyed.
function dyed(name, dye) {
  const pens = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = PX; return c.getContext('2d', { willReadFrequently: true }); });
  paintUpper(name, pens[0], pens[1], PX, PX);
  if (!pens[0]?.getImageData?.(0, 0, 1, 1)?.data) return pens[0]?.canvas;       // where nothing is really drawn, as in the tests
  const [seen, how] = pens.map((pen) => pen.getImageData(0, 0, PX, PX)), c = new THREE.Color(dye), ink = [c.r, c.g, c.b].map((v) => Math.min(1, v * 1.25) ** (1 / 2.2));
  for (let i = 0; i < seen.data.length; i += 4) { const k = how.data[i + 1] / 255, h = 0.72 + 0.56 * (how.data[i] / 255); for (let j = 0; j < 3; j += 1) seen.data[i + j] = Math.min(255, seen.data[i + j] * mix(1, ink[j], k) * h); }
  pens[0].putImageData(seen, 0, 0);
  return pens[0].canvas;
}
// Sequins in rows, each a small dish that has caught the lamp or has not.
// (narrow: how much closer round the shoe than up it, for the picture lies four times as far round a low shoe as up it).
function sequins(pen, S, base, inks, size, narrow = 0.3) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, S, S);
  pen.save();
  pen.scale(narrow, 1);
  const step = size * 1.55;
  for (let r = 0; r * step < S + step; r += 1) for (let k = 0; k * step < S / narrow + step; k += 1) {
    const n = r * 211 + k, x = (k + (r % 2) / 2) * step + (chance(n) - 0.5) * 1.2, y = r * step + (chance(n + 0.5) - 0.5) * 1.2, lit = chance(n * 1.7);
    pen.fillStyle = 'rgba(0,0,0,0.45)';
    pen.beginPath(); pen.arc(x + 0.8, y + 1.4, size, 0, TAU); pen.fill();
    pen.fillStyle = inks[Math.floor(lit ** 1.6 * inks.length)];
    pen.beginPath(); pen.arc(x, y, size * 0.94, 0, TAU); pen.fill();
    pen.fillStyle = 'rgba(255,255,255,' + (lit > 0.93 ? 0.95 : 0.12 + 0.2 * chance(n * 2.3)).toFixed(2) + ')';
    pen.beginPath(); pen.ellipse(x - size * 0.25, y - size * 0.3, size * 0.42, size * 0.24, -0.6, 0, TAU); pen.fill();
  }
  pen.restore();
}
const PICTURES = [
  (pen, S) => sequins(pen, S, '#3A0008', ['#5E0010', '#8A0018', '#B4001E', '#D80A28', '#F62A40', '#FF7A7A'], S / 52),
  (pen) => pen.drawImage(dyed('army', '#F2E8DA'), 0, 0),
  (pen, S) => {                                       // the dancer: glitter in three colours, and a bolt down either side
    sequins(pen, S, '#3C3F4C', ['#6A7084', '#8E96AE', '#B4BCD0', '#D8DEEC', '#F4F8FF'], S / 70, 0.34);
    for (const [u, ink] of [[0.24, '#FF3AA8'], [0.76, '#FF3AA8']]) { pen.fillStyle = ink; pen.beginPath(); [[-0.11, 0.98], [0.02, 0.45], [-0.03, 0.42], [0.11, 0.02], [0.0, 0.36], [0.055, 0.4], [-0.05, 0.98]].forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo']((u + x) * S, (1 - y) * S)); pen.closePath(); pen.globalAlpha = 0.86; pen.fill(); pen.globalAlpha = 1; pen.strokeStyle = '#FFE060'; pen.lineWidth = S / 90; pen.stroke(); }
    pen.fillStyle = '#FFD040'; pen.beginPath(); for (let i = 0; i < 10; i += 1) { const r = (i % 2 ? 0.032 : 0.075) * S, a = (i / 10) * TAU - Math.PI / 2; pen[i ? 'lineTo' : 'moveTo'](0.5 * S + r * Math.cos(a), 0.66 * S + r * Math.sin(a)); } pen.closePath(); pen.fill();
  },
  (pen) => pen.drawImage(dyed('canvas', '#B4142C'), 0, 0),
  (pen) => pen.drawImage(dyed('poulaine', '#5A1EA8'), 0, 0),
  (pen) => pen.drawImage(dyed('space', '#D8DEE6'), 0, 0),
  (pen) => pen.drawImage(dyed('riding', '#7A3E1C'), 0, 0),
  (pen) => pen.drawImage(dyed('welly', '#465A30'), 0, 0),
];
// A small brass plate with two lines cut in it: the light catches the lower lip of each stroke.
function engraved(pen, x, y, w, h, lines) {
  plateOn(pen, x, y, w, h, ' ');
  pen.save();
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  let size = h * 0.29;
  do { pen.font = '600 ' + Math.round(size) + 'px Georgia, serif'; size *= 0.96; } while (Math.max(...lines.map((l) => pen.measureText?.(l)?.width ?? 0)) > w - h * 0.42 && size > 6);
  lines.forEach((l, i) => { for (const [ink, off] of [['rgba(255,240,196,0.75)', 1.6], ['#20120A', 0]]) { pen.fillStyle = ink; pen.fillText(l, x + w / 2, y + h * (0.35 + 0.31 * i) + off); } });
  pen.restore();
}
const TALL = 1780, cellOf = (k) => [((k % 4) * 512 + 1) / 2048, (Math.floor(k / 4) * 512 + 1) / TALL, ((k % 4) * 512 + 511) / 2048, (Math.floor(k / 4) * 512 + 511) / TALL];
const QUILL = [1410 / 2048, 1034 / TALL, 2040 / 2048, 1184 / TALL];                  // a feather, its root to the left
const plateAt = (k) => [(k % 6) * 341, 1200 + Math.floor(k / 6) * 140];

///////////////
// The dozen
///////////////

// Each: the words on its plate, the colour of its lamp, the cloth it stands on, and what draws it: pair(draw) sets a
// left and a right one on their two steps, one(draw, ...) a single one.
const DOZEN = [
  ['Ruby. Do not|click the heels', '#FF1C38', '#2A0410', ({ pair, s }) => pair((p) => {
    p.print(0, upper('court'), { rough: 0.16, metal: 0.35, glow: 0.14 });
    p.put({ color: '#5A1018', rough: 0.7 }, lining('court', 1.6)); p.put({ color: '#7A2A28', rough: 0.6 }, bed('court'));
    p.put({ color: '#2A0608', rough: 0.3 }, sole('court'));
    p.print(0, heel('court', { w: 0.03, d: 0.03, z: -0.044, waist: 0.42, foot: 0.5 }), { rough: 0.16, metal: 0.35, glow: 0.1 });
    const at = skin('court', 3.1, 0.5, 0.004);
    for (const e of [-1, 1]) p.put({ color: '#C40A24', rough: 0.22, glow: 0.12 }, sheet(4, fine(8), (t, u) => { const a = u * TAU, r = 0.004 + 0.011 * Math.sin(t * 2.6); return [e * (0.003 + 0.03 * t), r * Math.sin(a), 0.45 * r * Math.cos(a)]; }, undefined, true), at, [-0.9, 0, e * 0.18]);
    p.put(stuff('gold', { glow: 0.12 }), hoop(0.0068, 0.0018, 8, 3), [at[0], at[1] + 0.003, at[2] + 0.003], [-0.9, 0, 0]);
    p.put({ color: '#FF4A60', rough: 0.05, glow: 0.7 }, ball(0.0055, 8), [at[0], at[1] + 0.004, at[2] + 0.004]);
  }, { size: 1.24, rise: 0.07 })],
  ['One only. Left|at midnight', '#8CC4FF', '#0C1640', ({ one, s }) => {
    s.put(stuff('velvet', { color: '#1C2C7A' }), ball(0.15, 14), [0, 0.034, 0], [0, 0.35, 0], [1.05, 0.26, 0.82]);
    s.put('gold', hoop(0.151, 0.0032, 30, 4), [0, 0.034, 0], [Math.PI / 2, 0, 0.35], [1.05, 0.82, 1]);
    for (const [x, z] of [[-1, 1], [1, 1]]) s.put('gold', turned([[0.002, 0.03], [0.006, 0.026], [0.004, 0.02], [0.009, 0.0], [0, 0]], 9), [x * 0.118, 0.004, z * 0.092]);
    one((p) => {
      p.glass(upper('court'), '#A8D4FF', 1); p.glass(upper('court', { rows: 6, around: 28, grow: -0.004 }), '#CFE6FF', 0.6);
      p.put(glow('#BFE0FF', 0.9), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, k) => new THREE.Vector3(...skin('court', 4, k / 24))), true), fine(34), 0.0011, 3, true)); p.put({ color: '#5C9CE8', rough: 0.1, glow: 0.34 }, bed('court'));
      p.glass(sole('court', 0.009), '#A8D4FF', 0.8); p.glass(heel('court', { w: 0.028, d: 0.028, z: -0.044, waist: 0.4, foot: 0.46 }), '#D8ECFF', 1);
      p.glass(turned([[0.001, 0], [0.012, 0.004], [0.015, 0.009], [0.009, 0.014], [0, 0.017]], 8), '#FFFFFF', 1, skin('court', 3.2, 0.5, 0.0));
      for (let k = 0; k < 16; k += 1) p.put(glow('#E4F2FF', 1.5), new THREE.OctahedronGeometry(0.0011 + 0.0016 * chance(k) ** 2, 0), skin('court', 0.4 + 3.3 * chance(k * 3.1), 0.2 + 0.6 * chance(k * 5.3), 0.0008), [0, 0, 0], [1, 1.7, 1]);
    }, { at: [-0.035, 0.066, 0.005], yaw: 1.05, size: 1.26 });
  }],
  ['Borrowed from|a messenger', '#FFB428', '#3A1C04', ({ pair }) => pair((p) => {
    const gold = stuff('gold', { glow: 0.06 }), hide = { color: '#8E4A1C', rough: 0.4 };
    p.put(gold, sole('bare', 0.012, 0.004)); p.put(hide, bed('bare', 0.1)); p.put(gold, heel('bare', { w: 0.036, d: 0.034, z: -0.036, waist: 0.92, foot: 0.96 }));
    for (const [a, b] of [[0.17, 0.138], [0.138, 0.17], [0.13, 0.092], [0.092, 0.13], [0.07, 0.03], [0.03, 0.07]]) p.put(gold, over(a, b, 0.0062));
    p.put({ color: '#FF7A1C', rough: 0.1, glow: 0.8 }, ball(0.0052, 7), [-0.009, lifted(MAKES.bare, 0.154) + 0.0305, 0.154]);
    for (const s of [5.5, 6.05, 6.7]) p.put(gold, strap('bare', [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [s, u]), 0.0055, { many: 14 }));
    p.put(hide, strap('bare', [[0.2, 0], [2, 0], [4, 0], [6.75, 0]], 0.012));
    p.put({ color: '#FF7A1C', rough: 0.1, glow: 0.8 }, ball(0.0055, 8), skin('bare', 6.05, 0.5, 0.004));
    // The wings, half open: an arm up and back from the ankle, long quills off it, two rows of shorter ones laid over their roots.
    for (const u of [0.25, 0.75]) {
      const root = skin('bare', 5.6, u, 0.005), side = u < 0.5 ? -1 : 1, arm = (k) => [0.052 * Math.sin(k * 1.35), 0.006 + 0.03 * k * k];
      for (let row = 0; row < 3; row += 1) for (let k = 0, many = 8 - row; k < many; k += 1) {
        const f = k / (many - 1), [up, back] = arm(f), a = mix(1.62, 0.34, f), long = mix(0.062, 0.128, f ** 0.8) * [1, 0.62, 0.36][row], wide = [0.019, 0.017, 0.014][row], [c, n] = [Math.cos(a), Math.sin(a)];
        p.print(QUILL, sheet(5, 2, (t, v) => {
          const w = wide * Math.min(1, 0.22 + 2.6 * t) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.62) / 0.4) ** 2)), q = (v - 0.42) * w, bend = 0.2 * long * t * t;
          return [side * (0.0016 + 0.0032 * row + 0.022 * t * t * (1 - 0.4 * f) + 0.0022 * (1 - (2 * v - 1) ** 2) + 0.0006 * k), up + long * t * c - (bend + q) * n, -(back + long * t * n + (bend + q) * c)];
        }, (i, j) => [i / 5, j / 2]), { rough: 0.55, glow: 0.1 }, root);
      }
      p.put(gold, swept(Array.from({ length: 5 }, (_, k) => { const [up, back] = arm(k / 4); return [side * 0.0095, up, -back]; }), 0.0032, fine(8), 5), root);
      p.put(gold, turned([[0.011, 0], [0.01, 0.004], [0.005, 0.0085], [0, 0.009]], 10), [root[0], root[1], root[2]], [0, 0, -side * Math.PI / 2]);
    }
  }, { rise: 0.045, size: 1.14 })],
  ['Frost fair, 1814.|Mind the ice', '#7CE4FF', '#062430', ({ pair }) => pair((p) => {
    const up = 0.052, made = shaped('army', 0, false);
    p.print(1, upper('army'), { rough: 0.42, glow: 0.03 }, [0, up, 0]);
    p.put({ color: '#B08A66', rough: 0.8 }, lining('army'), [0, up, 0]); p.put({ color: '#5A2C14', rough: 0.4 }, sole('army', undefined, 0.0035), [0, up, 0]); p.put({ color: '#5A2C14', rough: 0.4 }, heel('army', { w: 0.042, d: 0.042, z: -0.04, waist: 0.96, foot: 0.96 }), [0, up, 0]);
    p.put({ color: '#C81C34', rough: 0.6, glow: 0.08 }, partOf(made, 3), [0, up, 0]);
    p.put(stuff('walnut', { color: '#8A5426' }), block(0.05, 0.016, 0.262, 0.005), [-0.002, up - 0.008, 0.066]);
    // The runner: one bar of steel curled up before the toe, on three stems.
    const bar = [[-0.09, 0.004], [-0.08, 0], [0.2, 0], [0.236, 0.007], [0.262, 0.026], [0.272, 0.052], [0.262, 0.073], [0.243, 0.078], [0.231, 0.066], [0.24, 0.058], [0.25, 0.063], [0.258, 0.05], [0.25, 0.031], [0.228, 0.017], [0.198, 0.013], [-0.086, 0.013]];
    p.put(stuff('steel', { color: '#C4D4E0', rough: 0.14 }), flat(bar, 0.0036, 0.0008), [0.0018, 0.0008, 0], [0, -Math.PI / 2, 0]);
    for (const z of [-0.05, 0.07, 0.165]) p.put(stuff('steel', { color: '#C4D4E0', rough: 0.2 }), turned([[0.013, 0.04], [0.006, 0.03], [0.004, 0.012]].reverse(), 8), [0, 0, z]);
    p.put('brass', ball(0.007, 10), [0, 0.085, 0.244]);
  }, { rise: 0.03 })],
  ['1974. The fish|is quite happy', '#FF4AC0', '#1C0630', ({ pair }) => pair((p, side) => {
    p.print(2, upper('dancer'), { rough: 0.2, metal: 0.4, glow: 0.12 });
    p.put({ color: '#FF7AC8', rough: 0.6 }, lining('dancer', 1.8)); p.put({ color: '#F0A0D0', rough: 0.6 }, bed('dancer')); p.put('silver', sole('dancer', 0.006, 0.0045));
    // Under the silver a sole and a heel of clear stuff with water in them.
    const make = MAKES.dancer, clear = (grow, y0, y1) => sheet(2, fine(30), (t, u) => { const q = skin('dancer', 0, u, grow); return [q[0], mix(y0, q[1] - y1, t), q[2]]; }, undefined, true);
    p.glass(clear(0.004, 0.002, 0.006), '#8AF4FF', 1); p.put({ color: '#0C86B4', rough: 0.08, glow: 0.42 }, clear(-0.001, 0.003, 0.007));
    p.put('silver', sheet(1, fine(30), (t, u) => { const q = skin('dancer', 0, u, 0.0045); return [q[0], 0.0005 + 0.004 * t, q[2]]; }, undefined, true));
    const swims = side > 0 ? [[-0.0385, 0.055, -0.022, 0.1], [-0.0415, 0.026, 0.045, Math.PI + 0.1]] : [[0.0375, 0.045, -0.018, 0.0], [0.038, 0.024, 0.06, Math.PI]];
    for (const [x, y, z, turn] of swims) p.at([x, y, z], [0, turn, 0.1], () => {
      const gold = { color: '#FF7A10', rough: 0.2, glow: 1.1 };
      p.put(gold, ball(0.0125, 7), [0, 0, 0], [0, 0, 0], [0.3, 0.72, 1.2]);
      for (const e of [-1, 1]) p.put(gold, flat([[0, 0], [-0.018, 0.013 * e], [-0.024, 0.003 * e]], 0.0006), [0, 0, -0.011], [0, -Math.PI / 2, 0]);
      p.put(gold, flat([[-0.006, 0], [0.006, 0], [-0.007, 0.01]], 0.0006), [0, 0.007, 0], [0, -Math.PI / 2, 0]);
      for (const e of [-1, 1]) p.put({ color: '#080404', rough: 0.1 }, new THREE.OctahedronGeometry(0.002, 0), [e * 0.003, 0.002, 0.0095]);
    });
    for (let k = 0; k < 9; k += 1) { const q = skin('dancer', 0, 0.12 + 0.76 * chance(k * 7 + side), 0.0008); p.put(glow('#C8FBFF', 0.9), new THREE.OctahedronGeometry(0.0014 + 0.0014 * chance(k + side), 0), [q[0], mix(0.01, q[1] - 0.012, chance(k * 5 + side)), q[2]]); }
    p.put('silver', turned([[0.006, 0], [0.0095, 0.002], [0.0095, 0.004], [0.005, 0.0055], [0, 0.0055]], 14), skin('dancer', 3.4, 0.5, 0.001), [0.6, 0, 0]);
  }, { rise: 0.05, size: 1.16 })],
  ['Plimsolls. NOT|sand shoes', '#FFD8A0', '#0C2048', ({ pair }) => pair((p) => {
    const made = shaped('canvas', 0, false);
    p.print(3, upper('canvas'), { rough: 0.8, glow: 0.05 });
    p.put({ color: '#D8CCB0', rough: 0.9 }, lining('canvas')); p.put({ color: '#EFE6D4', rough: 0.55, glow: 0.04 }, sole('canvas', undefined, 0.0035));
    p.put({ color: '#FFF8E8', rough: 0.8, glow: 0.05 }, partOf(made, 3));
    p.put({ color: '#A8241C', rough: 0.5 }, strap('canvas', [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((u) => [0.02, u]), 0.0028, { grow: 0.0036, many: 12 }), [0, -0.007, 0]);
  }, { size: 1.12 })],
  ['Charged for|by the inch', '#9A4CFF', '#14062E', ({ pair }) => pair((p) => {
    p.print(4, upper('poulaine'), { rough: 0.5, glow: 0.08 });
    p.put({ color: '#E0A83C', rough: 0.8 }, lining('poulaine', 1.6)); p.put({ color: '#4A2410', rough: 0.5 }, sole('poulaine', undefined, 0.0035)); p.put({ color: '#4A2410', rough: 0.5 }, heel('poulaine', { w: 0.034, d: 0.036, z: -0.038, waist: 0.94, foot: 0.92 }));
    const last = MAKES.poulaine.rows.length - 1, tip = skin('poulaine', 0.6, 0.5, 0.004), gold = stuff('gold', { glow: 0.1 });
    p.put(gold, swept([[tip[0], tip[1], tip[2] - 0.004], [tip[0], tip[1] + 0.012, tip[2] + 0.004], [tip[0], tip[1] + 0.004, tip[2] + 0.012]], 0.0012, 6, 5));
    p.put(gold, turned([[0, -0.011], [0.0085, -0.007], [0.0116, 0.0], [0.0085, 0.007], [0, 0.012]], 9), [tip[0], tip[1] - 0.006, tip[2] + 0.013]);
    // Points round the ankle, a bell to each.
    for (let k = 0; k < 7; k += 1) {
      const u = (k + 0.5) / 7, a = skin('poulaine', last, u - 0.069, 0.004), b = skin('poulaine', last, u + 0.069, 0.004), c = skin('poulaine', last - 1.15, u, 0.012);
      p.put({ color: k % 2 ? '#E8B030' : '#C01850', rough: 0.6, glow: 0.08 }, sheet(3, 2, (t, v) => { const m = mix(0.5, v, 1 - t); return [0, 1, 2].map((i) => mix(mix(a[i], b[i], m), c[i], t) + (i === 1 ? 0.004 * (1 - t) : 0)); }));
      p.put(gold, new THREE.OctahedronGeometry(0.0062, 0), [c[0], c[1] - 0.004, c[2]]);
    }
  }, { size: 1.08, rise: 0.07 })],
  ['Kyoto, 1864.|Leave at the door', '#FF5A1C', '#1C0806', ({ pair }) => pair((p) => {
    const black = { color: '#A0140C', rough: 0.07, glow: 0.05 }, gold = stuff('gold', { glow: 0.2 }), top = 0.062;
    p.put(black, new THREE.ExtrudeGeometry((() => { const q = new THREE.Shape(), [w, a, b, r] = [0.049, -0.085, 0.155, 0.042]; q.moveTo(-w, a + r); q.quadraticCurveTo(-w, a, 0, a); q.quadraticCurveTo(w, a, w, a + r); q.lineTo(w, b - r); q.quadraticCurveTo(w, b, 0, b); q.quadraticCurveTo(-w, b, -w, b - r); return q; })(), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: fine(6) }), [0, top - 0.002, 0], [Math.PI / 2, 0, 0]);
    for (const z of [-0.03, 0.085]) { p.put(black, block(0.094, 0.047, 0.018, 0.003), [0, 0.0235, z]); p.put(gold, box(0.0945, 0.0022, 0.0185), [0, 0.006, z]); }
    // A crane in gold laid in the lacquer, and grass at the heel.
    const inlay = (points) => p.put(gold, flat(points, 0.0005), [0, top + 0.0018, 0], [-Math.PI / 2, 0, 0]);
    inlay([[-0.004, 0.012], [-0.03, 0.038], [-0.041, 0.03], [-0.024, 0.014], [-0.036, 0.008], [-0.012, 0.002]]); inlay([[0.002, 0.012], [0.026, 0.04], [0.04, 0.036], [0.022, 0.016], [0.034, 0.012], [0.01, 0.002]]);
    inlay([[-0.006, 0.014], [0.006, 0.014], [0.004, -0.004], [0.012, -0.024], [0.003, -0.022], [-0.004, -0.004]]); inlay([[-0.0025, 0.013], [0.0025, 0.013], [0.008, 0.032], [0.004, 0.046], [0.001, 0.045], [0.004, 0.032]]);
    for (let k = 0; k < 7; k += 1) { const x = -0.03 + 0.01 * k; inlay([[x, -0.128], [x + 0.0018, -0.128], [x + 0.012 * (chance(k) - 0.4), -0.128 + 0.03 + 0.026 * chance(k * 3)]]); }
    // The cords: from between the toes over to either side, padded.
    const red = { color: '#141014', rough: 0.5 };
    for (const e of [-1, 1]) p.put(red, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, top, 0.108], [e * 0.004, top + 0.03, 0.098], [e * 0.028, top + 0.038, 0.05], [e * 0.043, top + 0.018, 0.004], [e * 0.044, top - 0.002, -0.014]].map((q) => new THREE.Vector3(...q))), fine(9), 0.0066, 5, false));
    p.put('gold', hoop(0.007, 0.002, 10, 5), [0, top + 0.016, 0.106], [Math.PI / 2 - 0.3, 0, 0]);
  }, { size: 1.24, rise: 0.08 })],
  ['Tranquillity.|Dust not ours', '#C8DCFF', '#10131C', ({ pair, s }) => {
    // What it was brought back with: a slab of grey dust, and the print still in it.
    pair((p) => {
      p.print(5, upper('space'), { rough: 0.6, glow: 0.07 });
      p.put({ color: '#5A6470', rough: 0.9 }, lining('space'));
      p.put({ color: '#3C76B4', rough: 0.45, glow: 0.05 }, sole('space', 0.02, 0.0065));
      for (let k = 0; k < 8; k += 1) p.put({ color: '#2C5C92', rough: 0.5 }, box(0.088 - 0.014 * Math.abs(k / 7 - 0.55), 0.007, 0.012), [-0.002 - 0.004 * (k / 7), 0.0035, -0.062 + k * 0.034]);
      const last = MAKES.space.rows.length - 1, grey = { color: '#A8AEB8', rough: 0.4, metal: 0.4 };
      for (const q of [last - 0.25, last - 2.1]) p.put(grey, strap('space', Array.from({ length: 9 }, (_, i) => [q, i / 8]), 0.017, { grow: 0.004, many: 12 }));
      for (const q of [last - 0.25, last - 2.1]) { const at = skin('space', q, 0.7, 0.007), a = Math.PI + 0.7 * TAU; p.put('steel', block(0.026, 0.021, 0.005, 0.0015), at, [0, Math.atan2(Math.sin(a), Math.cos(a)), 0]); }
      p.put({ color: '#C8341C', rough: 0.5, glow: 0.12 }, strap('space', [[last - 1.0, 0.56], [last - 1.0, 0.62], [last - 1.0, 0.68]], 0.03, { grow: 0.003, many: 5 }));
    }, { rise: 0.035, ground: { color: '#4C4A4E', rough: 0.95 } });
    for (let k = 0; k < 11; k += 1) s.put({ color: '#2A282C', rough: 1 }, box(0.07 - 0.02 * Math.abs(k / 10 - 0.6), 0.001, 0.007), [-0.12 + 0.006 * k, 0.0195, 0.075 + 0.0135 * (k - 5)], [0, 0.25, 0]);
    for (let k = 0; k < 9; k += 1) s.put({ color: '#5E5C60', rough: 0.95 }, new THREE.IcosahedronGeometry(0.005 + 0.007 * chance(k * 2), 0), [-0.18 + 0.36 * chance(k * 3), 0.021, 0.115 + 0.02 * chance(k * 5)], [k, k * 2, 0]);
  }],
  ['Rocket. Not|in the house', '#38A8FF', '#200A06', ({ pair }) => pair((p) => {
    const chrome = { color: '#F0F6FF', rough: 0.12, metal: 0.55, glow: 0.05 }, red = { color: '#D81420', rough: 0.12, glow: 0.12 };
    p.put(chrome, mirrorlike(upper('riding'))); p.put({ color: '#6A1A14', rough: 0.8 }, lining('riding'));
    p.put(stuff('iron', { color: '#30343C' }), sole('riding', undefined, 0.0045)); p.put(stuff('iron', { color: '#30343C' }), heel('riding', { w: 0.042, d: 0.042, z: -0.034, waist: 0.94, foot: 0.94 }));
    const last = MAKES.riding.rows.length - 1, round = Array.from({ length: 9 }, (_, i) => i / 8);
    for (const [q, w] of [[last - 0.12, 0.02], [last - 1.6, 0.012], [5.4, 0.016]]) p.put('brass', strap('riding', round.map((u) => [q, u]), w, { grow: 0.004, many: 12 }));
    p.put(red, upper('riding', { rows: 5, around: 12, grow: 0.003, s0: 0.1, s1: 2.7, u0: 0.33, u1: 0.67 }));                       // the toe, enamelled
    // Fins at the calf, a burner to either side of the heel, still warm.
    for (const [u, turn] of [[0, Math.PI], [0.24, -Math.PI / 2], [0.76, Math.PI / 2]]) { const at = skin('riding', 7.0, u, -0.002); p.put(red, flat([[0, 0.07], [0.012, 0.03], [0.05, -0.05], [0.052, -0.085], [0.014, -0.045], [0, -0.04]], 0.004, 0.001), at, [0, turn - Math.PI / 2, 0]); }
    for (const e of [-1, 1]) p.at([e * 0.058, 0.075, -0.05], [0.12, 0, e * 0.1], () => {
      p.put(chrome, turned([[0.0, 0.074], [0.01, 0.066], [0.017, 0.044], [0.0175, 0.01], [0.012, -0.004], [0.0205, -0.034], [0.017, -0.033]].reverse(), 9));
      for (const y of [0.03]) p.put('brass', hoop(0.018, 0.0018, 10, 3), [0, y, 0], [Math.PI / 2, 0, 0]);
      p.put(glow('#7CE0FF', 2.2), new THREE.CircleGeometry(0.0135, 14).rotateX(Math.PI / 2), [0, -0.02, 0]); p.put(glow('#2C8CFF', 1.5), turned([[0, -0.058], [0.006, -0.04], [0.0095, -0.024]], 8));
      p.put(chrome, box(0.022, 0.01, 0.012), [-e * 0.016, 0.03, 0.004]);
    });
    const dial = skin('riding', 6.6, 0.5, 0.004); p.at(dial, [-0.05, 0, 0], () => { p.put('brass', hoop(0.017, 0.0028, 12, 3)); p.put(glow('#FFF0C8', 0.7), new THREE.CircleGeometry(0.0165, 18), [0, 0, 0.0005]); p.put({ color: '#C01010', rough: 0.4 }, new THREE.PlaneGeometry(0.0018, 0.013), [0.003, 0.004, 0.0015], [0, 0, -0.7]); for (let k = 0; k < 7; k += 1) { const a = -2.1 + 0.7 * k; p.put({ color: '#201008', rough: 0.6 }, new THREE.PlaneGeometry(0.0012, 0.0036), [0.0125 * Math.sin(a), 0.0125 * Math.cos(a), 0.001], [0, 0, -a]); } });
  }, { rise: 0.03 })],
  ['Seven leagues.|Mind the gap', '#34E884', '#04200E', ({ pair }) => pair((p) => {
    p.print(6, upper('riding'), { rough: 0.3, glow: 0.06 });
    p.put({ color: '#C89A5E', rough: 0.8 }, lining('riding')); p.put({ color: '#2A160A', rough: 0.4 }, sole('riding', undefined, 0.0045)); p.put({ color: '#2A160A', rough: 0.4 }, heel('riding', { w: 0.042, d: 0.042, z: -0.034, waist: 0.94, foot: 0.92 }));
    const last = MAKES.riding.rows.length - 1, tan = { color: '#8A5428', rough: 0.5, glow: 0.05 }, gold = stuff('gold', { glow: 0.1 });
    // The top turned down in a wide cuff, its edge cut in scallops and bound with gold.
    const cuff = (t, u) => { const a = u * TAU, q = skin('riding', last - 1.25 * t, u, 0.004 + 0.021 * Math.sin(Math.min(1, t * 1.15) * 1.7)); return [q[0], q[1] + 0.006 * Math.sin(t * 3) - t * 0.012 * Math.abs(Math.sin(a * 5)), q[2]]; };
    p.put(tan, sheet(fine(4), fine(24), cuff, undefined, true)); p.put(gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, k) => new THREE.Vector3(...cuff(1, k / 40))), true), LOW ? 20 : 34, 0.0018, 3, true));
    p.put({ color: '#4A220C', rough: 0.3 }, strap('riding', [[0.6, 0.2], [3.6, 0.34], [4.4, 0.5], [3.6, 0.66], [0.6, 0.8]], 0.032, { grow: 0.004, many: 12 }));
    p.at(skin('riding', 4.3, 0.5, 0.008), [-0.75, 0, 0], () => { for (const [w, h, x, y] of [[0.05, 0.006, 0, 0.021], [0.05, 0.006, 0, -0.021], [0.006, 0.048, 0.022, 0], [0.006, 0.048, -0.022, 0]]) p.put(gold, box(w, h, 0.006), [x, y, 0]); p.put(gold, box(0.004, 0.044, 0.004), [0, 0, 0.002]); });
    // A star at the heel that turns: seven points.
    const back = skin('riding', 2.6, 0, 0.004); p.put(gold, strap('riding', [[2.6, -0.22], [2.6, -0.1], [2.6, 0], [2.6, 0.1], [2.6, 0.22]], 0.012, { grow: 0.004, many: 12 })); p.put(gold, box(0.007, 0.008, 0.036), [back[0], back[1], back[2] - 0.016]);
    p.put(gold, flat(Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * TAU, r = k % 2 ? 0.008 : 0.021; return [r * Math.cos(a), r * Math.sin(a)]; }), 0.0024), [back[0] - 0.0012, back[1], back[2] - 0.038], [0, Math.PI / 2, 0]);
    p.put({ color: '#3CFF90', rough: 0.05, glow: 1.0 }, ball(0.006, 8), skin('riding', 6.2, 0.5, 0.004));
  }, { rise: 0.03 })],
  ['Waterloo, 1815.|The Duke has mine', '#FFB050', '#2A0C10', ({ pair, s }) => {
    pair((p) => {
      const last = MAKES.welly.rows.length - 1, rubber = { color: '#1E2C1E', rough: 0.35 }, clay = { color: '#6A4A2A', rough: 0.95 };
      p.print(7, upper('welly', { rows: 10 }), { rough: 0.22, glow: 0.08 });
      p.put({ color: '#C8B488', rough: 0.9 }, lining('welly')); p.put(rubber, sole('welly', undefined, 0.005)); p.put(rubber, heel('welly', { w: 0.046, d: 0.046, z: -0.034, waist: 0.96, foot: 0.96 }));
      p.put({ color: '#2A3E28', rough: 0.3 }, strap('welly', [0.6, 0.68, 0.76, 0.84, 0.92].map((u) => [last - 0.55, u]), 0.016, { grow: 0.004, many: 6 }));
      const a = Math.PI + 0.72 * TAU; p.at(skin('welly', last - 0.55, 0.72, 0.0075), [0, Math.atan2(Math.sin(a), Math.cos(a)), 0], () => { for (const [w, h, x, y] of [[0.026, 0.004, 0, 0.0115], [0.026, 0.004, 0, -0.0115], [0.004, 0.027, 0.012, 0], [0.004, 0.027, -0.012, 0]]) p.put('brass', box(w, h, 0.004), [x, y, 0]); });
      // The field it was, still on them.
      for (let k = 0; k < 8; k += 1) p.put(clay, new THREE.IcosahedronGeometry(0.011 + 0.011 * chance(k * 3), 0), skin('welly', 0.1 + 0.8 * chance(k * 5), chance(k * 7), 0.003), [k, k * 2, 0], [1, 0.7, 1]);
    }, { rise: 0.04, size: 1.06 });
    // What went by overhead, and stopped here.
    s.put(stuff('iron', { color: '#4A4A50', rough: 0.42 }), ball(0.034, 13), [-0.185, 0.05, 0.075]); s.put('brass', hoop(0.022, 0.0035, 14, 4), [-0.185, 0.022, 0.075], [Math.PI / 2, 0, 0]);
  }],
];

// One more between the pairs on the upper shelves, on a gilt bracket: the words, the cloth, which bay and shelf,
// how far from the bay's middle, how high, and what draws it, its foot at nought.
const THIRDS = [
  ['First steps.|I kept them', '#20304A', 0, 2, -0.01, 0.2, (one) => { for (const e of [-1, 1]) one((p) => {
    const wool = { color: '#4E93A8', rough: 0.95 }, white = { color: '#B9AC94', rough: 0.95 }, last = MAKES.suede.rows.length - 1, round = (s) => [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [s, u]);
    p.put(wool, upper('suede', { rows: 7, around: 16 })); p.put(white, lining('suede')); p.put(white, sole('suede', 0.022, 0.004, 14));
    for (const s of [0.7, 1.4, 2.1]) p.put(white, strap('suede', round(s), 0.007, { many: 14 }));                             // knitted in rounds
    for (const s of [last - 0.75, last - 0.4, last - 0.05]) p.put(white, strap('suede', round(s), 0.012, { grow: 0.006, many: 14 }));
    const at = skin('suede', last - 0.9, 0.5, 0.01);
    for (const x of [-1, 1]) { p.put({ color: '#C8BCA6', rough: 1 }, new THREE.IcosahedronGeometry(0.0155, 1), [at[0] + x * 0.022, at[1] - 0.022, at[2] + 0.014]); p.put(white, swept([at, [at[0] + x * 0.016, at[1] + 0.008, at[2] + 0.012], [at[0] + x * 0.022, at[1] - 0.016, at[2] + 0.014]], 0.002, 6, 4)); }
  }, { at: [e * 0.043 - 0.012, 0.0045, 0.042 + e * 0.012], yaw: 0.62 + e * 0.12, size: 0.56, side: e }); }],
  ['Paris, 1913.|Riot not included', '#2A1024', 1, 2, -0.11, 0.2, (one, s) => {
    const satin = { color: '#C4566E', rough: 0.26 };
    // A ribbon w wide, lying flat to whoever looks.
    const ribbon = (points, w) => { const line = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), n = fine(22); return sheet(n, 1, (t, v) => { const d = line.getTangent(t).cross(new THREE.Vector3(0.25, 0, 1)).normalize(); return line.getPoint(t).addScaledVector(d, (v - 0.5) * w).toArray(); }); };
    one((p) => p.at([0, 0.206, 0], [Math.PI / 2, 0, 0], () => {
      p.put(satin, upper('pointe', { rows: 7, around: 20 })); p.put({ color: '#B88A7C', rough: 0.7 }, lining('pointe', 1.6)); p.put({ color: '#B08474', rough: 0.7 }, bed('pointe')); p.put({ color: '#8E5E44', rough: 0.6 }, sole('pointe', 0.004, 0));
    }), { at: [0, 0.004, 0.036], yaw: 0.5, size: 0.86 });
    // Its ribbons, crossed over and let fall.
    for (const e of [-1, 1]) s.put(satin, ribbon([[e * 0.022, 0.196, 0.062 + e * 0.002], [e * 0.004, 0.214, 0.074 + e * 0.002], [-e * 0.026, 0.222, 0.076 + e * 0.002], [-e * 0.05, 0.19, 0.074], [-e * 0.046, 0.13, 0.082], [-e * 0.06, 0.066, 0.078], [-e * 0.05, 0.02, 0.088], [-e * 0.066, 0.006, 0.094]], 0.0115));
    s.put('gold', rod(0.0026, 0.19, 6), [0, 0.098, 0.012]);
  }],
  ['Delft, 1637. The tulip|cost a house', '#12303A', 0, 1, -0.03, 0.25, (one, s) => {
    one((p) => {
      const wood = { color: '#F0B428', rough: 0.28, glow: 0.05 }, blue = { color: '#2350A8', rough: 0.3, glow: 0.06 };
      p.put(wood, upper('clog')); p.put({ color: '#D8B070', rough: 0.8 }, lining('clog')); p.put({ color: '#C8944C', rough: 0.6 }, sole('clog')); p.put({ color: '#C8944C', rough: 0.6 }, heel('clog', { w: 0.04, d: 0.036, z: -0.038, waist: 0.94, foot: 0.94 }));
      for (const [q, u] of [[2.2, 0.5], [2.75, 0.5], [2.45, 0.45], [2.45, 0.55], [1.3, 0.4], [1.3, 0.6], [1.1, 0.33], [1.1, 0.67]]) p.put(blue, ball(0.0078, 7), skin('clog', q, u, -0.002), [0, 0, 0], [1, 0.8, 1]);
      p.put({ color: '#C8281C', rough: 0.3 }, strap('clog', [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [0.45, u]), 0.006, { many: 16 }));
    }, { at: [-0.03, 0.0045, 0.05], yaw: 0.95, size: 0.58 });
    // The tulip in it, streaked, as the dear ones were.
    const green = { color: '#3E8A34', rough: 0.5, glow: 0.05 }, top = [-0.028, 0.158, 0.056];
    s.put(green, swept([[-0.036, 0.03, 0.05], [-0.04, 0.09, 0.05], top], 0.0032, 8, 5));
    for (const [e, h] of [[-1, 0.1], [1, 0.075]]) s.put(green, sheet(5, 2, (t, v) => { const w = 0.02 * Math.sin(Math.PI * (0.12 + 0.86 * t)); return [-0.036 + e * (0.004 + 0.034 * t * t), 0.03 + h * t, 0.05 + (v - 0.5) * w + 0.012 * t]; }));
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU, r = k % 2 ? 1 : 0.86; s.put({ color: k % 2 ? '#E0202C' : '#FFF0D8', rough: 0.35, glow: 0.1 }, sheet(5, 2, (t, v) => { const out = 0.021 * r * Math.sin(Math.PI * (0.06 + 0.62 * t)) ** 0.7, b = a + (v - 0.5) * 1.35 * Math.sin(Math.PI * (0.14 + 0.82 * t)); return [top[0] + out * Math.sin(b), top[1] - 0.003 + 0.05 * t, top[2] + out * Math.cos(b)]; })); }
  }],
  ['Arthur’s. I was not|let keep the horse', '#301018', 1, 1, -0.05, 0.25, (one, s) => {
    const iron = stuff('iron', { color: '#8A93A0', rough: 0.34 }), arc = (r, n, back) => Array.from({ length: n + 1 }, (_, k) => { const a = -0.98 + ((back ? n - k : k) / n) * (Math.PI + 1.96); return [r * Math.cos(a) * 0.9, r * Math.sin(a) * 1.08]; });
    s.in([0, 0.0665, 0.056], [-0.2, 0.22, 0], () => {
      s.put(iron, flat([...arc(0.07, fine(22), false), ...arc(0.045, fine(22), true)], 0.008, 0.0018));
      s.put(stuff('iron', { color: '#2A2C32', rough: 0.6 }), flat([...arc(0.0612, fine(22), false), ...arc(0.0538, fine(22), true)], 0.0016), [0, 0, 0.0092]);   // the groove its nails sit in
      for (let k = 0; k < 7; k += 1) { const a = -0.45 + (k / 6) * (Math.PI + 0.9), q = [0.0575 * Math.cos(a) * 0.9, 0.0575 * Math.sin(a) * 1.08]; s.put('gold', box(0.0062, 0.0085, 0.005), [q[0], q[1], 0.0105], [0, 0, a]); }
      // The ribbon he won with it.
      for (const e of [-1, 1]) { s.put({ color: '#2C5CD0', rough: 0.35, glow: 0.08 }, flat([[0, 0], [e * 0.022, -0.055], [e * 0.013, -0.049], [e * 0.006, -0.058]].slice()[e > 0 ? 'reverse' : 'slice'](), 0.0014), [0, 0.066, 0.012]); s.put({ color: '#2C5CD0', rough: 0.35, glow: 0.08 }, ball(0.012, 8), [e * 0.013, 0.069, 0.014], [0, 0, e * 0.35], [1.15, 0.62, 0.42]); }
      s.put('gold', ball(0.0056, 7), [0, 0.068, 0.018]);
    });
    for (const e of [-1, 1]) s.put('gold', turned([[0.007, 0], [0.004, 0.004], [0.004, 0.012], [0.0062, 0.016], [0, 0.021]], 8), [e * 0.036, 0.003, 0.083 - e * 0.008]);
  }],
];

///////////////
// Who went by: footprints in gilt along the plinth, the oldest first
///////////////

const TREADS = {
  lizard(pen) { for (const a of [-0.55, 0, 0.55]) { pen.beginPath(); pen.moveTo(-0.3, 0); pen.quadraticCurveTo(0.1 * Math.cos(a) - 0.12 * Math.sin(a), 0.12 * Math.cos(a), 0.52 * Math.cos(a), 0.6 * Math.sin(a)); pen.quadraticCurveTo(0.1 * Math.cos(a) + 0.12 * Math.sin(a), -0.12 * Math.cos(a), -0.3, 0); pen.fill(); } pen.beginPath(); pen.ellipse(-0.24, 0, 0.16, 0.13, 0, 0, TAU); pen.fill(); },
  bird(pen) { pen.lineWidth = 0.07; pen.lineCap = 'round'; for (const a of [-0.6, 0, 0.6, Math.PI]) { pen.beginPath(); pen.moveTo(-0.1, 0); pen.lineTo(-0.1 + (a > 3 ? 0.22 : 0.46) * Math.cos(a), 0.46 * Math.sin(a)); pen.stroke(); } },
  paw(pen) { pen.beginPath(); pen.ellipse(-0.14, 0, 0.2, 0.25, 0, 0, TAU); pen.fill(); for (const [x, y] of [[0.1, -0.29], [0.28, -0.11], [0.28, 0.11], [0.1, 0.29]]) { pen.beginPath(); pen.ellipse(x, y, 0.12, 0.085, 0, 0, TAU); pen.fill(); } },
  bare(pen) { TREADS.shape(pen, 0.36); [[0.44, -0.12, 0.075], [0.45, -0.01, 0.055], [0.42, 0.08, 0.05], [0.37, 0.15, 0.045], [0.31, 0.21, 0.04]].forEach(([x, y, r]) => { pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); }); },
  // The outline of a sole as far forward as "to", left foot; the big toe's side is up.
  shape(pen, to = 0.5) { pen.beginPath(); pen.moveTo(-0.5, 0); pen.bezierCurveTo(-0.5, -0.16, -0.26, -0.15, -0.1, -0.09); pen.bezierCurveTo(0.08, -0.05, 0.12, -0.21, to - 0.12, -0.2); pen.bezierCurveTo(to, -0.18, to + 0.02, -0.02, to - 0.06, 0.1); pen.bezierCurveTo(to - 0.2, 0.25, 0.06, 0.22, -0.1, 0.15); pen.bezierCurveTo(-0.26, 0.15, -0.5, 0.17, -0.5, 0); pen.fill(); },
  gap(pen, draw) { pen.globalCompositeOperation = 'destination-out'; draw(); pen.globalCompositeOperation = 'source-over'; },
  legion(pen) { TREADS.shape(pen); TREADS.gap(pen, () => { for (let k = 0; k < 11; k += 1) { pen.beginPath(); pen.arc(-0.38 + k * 0.078, (k % 2 ? 0.075 : -0.07) + (k > 5 ? 0.015 : 0), 0.026, 0, TAU); pen.fill(); } }); },
  boot(pen) { TREADS.shape(pen); TREADS.gap(pen, () => pen.fillRect(-0.21, -0.3, 0.085, 0.6)); },
  heeled(pen) { pen.beginPath(); pen.moveTo(0.52, -0.02); pen.bezierCurveTo(0.3, -0.24, 0.02, -0.17, -0.04, 0); pen.bezierCurveTo(0.02, 0.15, 0.3, 0.17, 0.52, -0.02); pen.fill(); pen.beginPath(); pen.arc(-0.4, 0, 0.06, 0, TAU); pen.fill(); },
  moon(pen) { pen.beginPath(); pen.roundRect(-0.5, -0.23, 1, 0.46, 0.23); pen.fill(); TREADS.gap(pen, () => { for (let k = 0; k < 8; k += 1) pen.fillRect(-0.4 + k * 0.108, -0.17, 0.045, 0.34); }); },
  plimsoll(pen) { TREADS.shape(pen); TREADS.gap(pen, () => { pen.lineWidth = 0.028; for (let k = 0; k < 9; k += 1) { pen.beginPath(); pen.moveTo(-0.44 + k * 0.1, -0.2); pen.lineTo(-0.39 + k * 0.1, 0); pen.lineTo(-0.44 + k * 0.1, 0.24); pen.stroke(); } }); },
};
const WENT = [['lizard', 'lizard', 'bird', 'bird', 'paw', 'paw', 'bare', 'bare'], ['legion', 'legion', 'boot', 'boot', 'heeled', 'heeled', 'moon', 'moon', 'plimsoll', 'plimsoll']];
const strip = (k) => [k * 1024 + 2, 1626, 1020, 150];
function trodden(pen, [x, y, w, h], kinds) {
  pen.fillStyle = '#2A130A';
  pen.fillRect(x, y, w, h);
  for (let k = 0; k < 60; k += 1) { pen.fillStyle = 'rgba(' + (k % 2 ? '96,48,24' : '10,4,2') + ',0.16)'; pen.fillRect(x, y + chance(k) * h, w, 1 + 3 * chance(k + 0.5)); }
  if (typeof window === 'undefined') return;            // each print is cut out on a sheet of its own, which only a page has
  const long = 98, step = w / (kinds.length + (kinds.at(-1) === 'plimsoll' ? 0 : 0.35));
  kinds.forEach((kind, k) => {
    const c = document.createElement('canvas'), own = c.getContext('2d'), odd = k % 2 ? 1 : -1, last = kind === 'plimsoll';
    c.width = c.height = 260;
    if (!own?.getImageData?.(0, 0, 1, 1)) return;      // where nothing is really drawn, as in the tests
    own.translate(130, 130); own.scale(long * 2, long * 2 * odd); own.fillStyle = own.strokeStyle = '#FFFFFF';
    TREADS[kind](own);
    // Whoever is last has stopped, feet together, and stands looking at the shoes.
    const at = [x + (last ? 8.75 : k + 0.62) * step, y + h / 2 + odd * (last ? 25 : 27)];
    for (const [ink, dx, dy] of [['#120602', 2.2, 2.6], ['#FFE9A8', -1.1, -1.3], ['#D09A3A', 0, 0]]) {
      own.save(); own.setTransform(1, 0, 0, 1, 0, 0); own.globalCompositeOperation = 'source-in'; own.fillStyle = ink; own.fillRect(0, 0, 260, 260); own.restore();
      pen.save(); pen.translate(at[0] + dx, at[1] + dy); pen.rotate(last ? 0 : odd * 0.07); pen.drawImage(c, -65, -65, 130, 130); pen.restore();
    }
  });
}
// One feather lying along its place: the shaft, the barbs swept off it to either side, gold at the root.
function feather(pen, x, y, w, h) {
  const g = pen.createLinearGradient(x, 0, x + w, 0);
  for (const [at, ink] of [[0, '#D89A3C'], [0.2, '#F4D08A'], [0.5, '#FFF3D8'], [1, '#FFFDF6']]) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(x, y, w, h);
  const mid = y + h * 0.58;
  for (let k = 0; k < 120; k += 1) for (const e of [-1, 1]) { const a = x + (k / 120) * w, dark = chance(k * 1.3 + e); pen.strokeStyle = dark > 0.9 ? 'rgba(90,56,24,0.75)' : 'rgba(150,108,60,' + (0.12 + 0.26 * dark).toFixed(2) + ')'; pen.lineWidth = dark > 0.9 ? 3 : 1.6; pen.beginPath(); pen.moveTo(a, mid); pen.quadraticCurveTo(a + 22, mid + e * h * 0.3, a + 52, mid + e * h * 0.62); pen.stroke(); }
  pen.fillStyle = '#B87830'; pen.beginPath(); pen.moveTo(x, mid - 7); pen.lineTo(x + w, mid - 1); pen.lineTo(x + w, mid + 1); pen.lineTo(x, mid + 7); pen.closePath(); pen.fill();
}

///////////////
// The case
///////////////

// at: the middle of its foot against the wall. Returns { tick(t) }.
export function prizes(parent, at) {
  const wide = 2.28, deep = 0.36, inner = 1.07, foot = 0.34, rows = [0.34, 1.0, 1.575], head = 2.13, bays = [-0.545, 0.545], tall = 2.44;
  const s = showcase(parent, { name: 'kitchen-prizes', at, low: [-inner, foot, 0.012], high: [inner, head + 0.09, deep - 0.02], boards: [rows[1] - 0.024, rows[2] - 0.024, head + 0.09], sky: '#333E52', bounce: '#2E1C0E', key: [-2.5, 2.3, 1.7], keyTint: '#FFD6A2', power: 0.5, fill: 0.7, lamps: LOW ? 12 : 24 });
  s.sheet(2048, TALL, (pen) => {
    plateOn(pen, 0, 1030, 1400, 160, 'BEST FOOT FORWARD', 'NOT TO BE BORROWED. THIS MEANS YOU');
    [...DOZEN, ...THIRDS].forEach(([words], k) => engraved(pen, ...plateAt(k), 336, 134, words.split('|')));
    feather(pen, 1406, 1032, 638, 156);
    WENT.forEach((kinds, k) => trodden(pen, strip(k), kinds));
  });
  // The carcass: a plinth, two sides, a post between, shelves, an arched head to each bay, a cornice.
  const wood = 'mahogany', dark = stuff('walnut', { color: '#3E1E10' });
  s.put(wood, block(wide, foot - 0.04, deep - 0.01, 0.008), [0, (foot - 0.04) / 2, (deep - 0.01) / 2]);
  s.put(wood, moulded([[0, 0], [0.018, 0], [0.018, 0.05], [0.012, 0.062], [0.004, 0.072], [0, 0.074]], wide), [0, 0, deep - 0.01]);
  s.put(wood, moulded([[0, 0], [0.006, 0.004], [0.012, 0.016], [0.02, 0.022], [0.02, 0.036], [0, 0.038]], wide), [0, foot - 0.044, deep - 0.01]);
  bays.forEach((x, k) => { const [a, b, w, h] = strip(k); s.print([a / 2048, b / TALL, (a + w) / 2048, (b + h) / TALL], new THREE.PlaneGeometry(0.862, 0.13), [x, 0.18, deep - 0.0055], [0, 0, 0], 1, { rough: 0.3, metal: 0.25, glow: 0.22 }); });
  for (const x of bays) { s.put(dark, block(0.86, 0.13, 0.006, 0.002), [x, 0.18, deep - 0.009]); for (const y of [-1, 1]) s.put('brass', box(0.87, 0.004, 0.004), [x, 0.18 + y * 0.067, deep - 0.005]); for (const e of [-1, 1]) s.put('brass', box(0.004, 0.138, 0.004), [x + e * 0.433, 0.18, deep - 0.005]); }
  for (const e of [-1, 1]) { s.put(wood, block(0.07, tall - foot - 0.12, deep - 0.01, 0.008), [e * (wide / 2 - 0.035), (tall + foot - 0.12) / 2, (deep - 0.01) / 2]); }
  s.put(wood, block(0.05, head - foot + 0.1, deep - 0.02, 0.006), [0, (head + foot + 0.1) / 2, (deep - 0.02) / 2]);
  for (const x of [-(wide / 2 - 0.035), 0, wide / 2 - 0.035]) { s.put(wood, turned([[0.016, 0], [0.02, 0.02], [0.014, 0.04], [0.017, 0.07], [0.017, 1.68], [0.013, 1.71], [0.021, 1.73], [0.021, 1.75]], 10), [x, foot + 0.02, deep - 0.012]); for (const y of [foot + 0.066, foot + 1.72]) s.put('gold', hoop(0.0165, 0.0032, 8, 3), [x, y, deep - 0.012], [Math.PI / 2, 0, 0]); }
  s.put(dark, new THREE.PlaneGeometry(inner * 2, head - foot + 0.1), [0, (head + foot + 0.1) / 2, 0.012]);
  s.put(dark, block(inner * 2, 0.012, deep - 0.03, 0.003), [0, foot - 0.002, (deep - 0.03) / 2]);
  for (const y of rows.slice(1)) for (const x of bays) { s.put(wood, block(1.036, 0.024, deep - 0.05, 0.005), [x, y - 0.012, (deep - 0.05) / 2]); s.put('brass', box(1.036, 0.004, 0.003), [x, y - 0.012, deep - 0.049]); }
  s.put(dark, block(wide - 0.1, 0.02, deep - 0.03, 0.004), [0, head + 0.1, (deep - 0.03) / 2]);
  for (const x of bays) {
    const half = 0.518, low = head - 0.17, top = head + 0.1, arch = Array.from({ length: fine(28) + 1 }, (_, k) => { const a = (k / fine(28)) * Math.PI; return [-half * Math.cos(a), low + 0.15 * Math.sin(a) ** 0.8 + 0.02]; });
    const panel = new THREE.Shape([[-half, top], [half, top], [half, low], ...[...arch].reverse(), [-half, low]].map((p) => new THREE.Vector2(...p)));
    s.put(wood, new THREE.ExtrudeGeometry(panel, { depth: 0.012, bevelEnabled: false }), [x, 0, deep - 0.032]);
    s.put('gold', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.map(([a, b]) => new THREE.Vector3(a, b, 0))), fine(26), 0.0045, 4, false), [x, 0, deep - 0.018]);
    // Gilt leaves in the corners over it.
    for (const e of [-1, 1]) for (let k = 0; k < 6; k += 1) { const a = 0.25 + 0.24 * k; s.put(stuff('gold', { glow: 0.04 }), LEAF, [x + e * (half - 0.02), top - 0.024, deep - 0.0185], [0, 0, Math.PI - e * (0.36 * k - 0.1)], [0.02, 0.13 - 0.05 * Math.sin(k * 0.63), 1]); }
  }
  s.put(wood, block(wide, 0.13, deep - 0.01, 0.006), [0, tall - 0.115, (deep - 0.01) / 2]);
  s.put(wood, moulded([[0, 0], [0.006, 0.002], [0.01, 0.014], [0.022, 0.03], [0.03, 0.036], [0.03, 0.05], [0, 0.052]], wide), [0, tall - 0.054, deep - 0.01]);
  s.put(wood, block(wide, 0.02, deep + 0.01, 0.004), [0, tall - 0.004, (deep + 0.01) / 2]);
  s.put('gold', block(wide - 0.02, 0.005, 0.005, 0.0016), [0, tall - 0.17, deep - 0.008]);
  s.print([0, 1031 / TALL, 1400 / 2048, 1189 / TALL], new THREE.PlaneGeometry(0.86, 0.098), [0, tall - 0.112, deep - 0.0065], [0, 0, 0], 1, { rough: 0.28, metal: 0.45, glow: 0.05 });
  for (const x of [-0.41, 0.41]) for (const y of [-0.036, 0.036]) s.put('brass', ball(0.0045, 7), [x, tall - 0.112 + y, deep - 0.006], [0, 0, 0], [1, 1, 0.5]);

  // The dozen, two to a shelf in either bay; the tall ones at the bottom.
  const lamps = [];
 // Things in one shoe's own measures, turned over for the other foot.
 const maker = (m) => {
   const held = [];
   const bake = (g, place = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => {
     const out = g.clone(), put = (p, t, z1 = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...t)), new THREE.Vector3(...z1));
     out.applyMatrix4(put(place, turn, size));
     for (let i = held.length - 1; i >= 0; i -= 1) out.applyMatrix4(put(...held[i]));
     if (m < 0) out.scale(-1, 1, 1);
     out.userData = { ...g.userData };
     return out;
   };
   return {
     put: (of, g, ...how) => s.put(of, bake(g, ...how)),
     print: (cell, g, how, ...place) => s.print(Array.isArray(cell) ? cell : cellOf(cell), bake(g, ...place), [0, 0, 0], [0, 0, 0], 1, how),
     glass: (g, tint, shine, place) => s.glass(bake(g, place), [0, 0, 0], [0, 0, 0], 1, tint, shine),
     at(place, turn, inside) { held.push([place, turn]); inside(); held.pop(); },
   };
 };
 const one = (make, { at: [a, b, c], yaw, size = 1, side = 1, pitch = 0 }) => { s.in([a, b, c], [pitch, yaw, 0], () => make(maker(side), side), size); };
  DOZEN.forEach(([, light, cloth, draw], k) => {
    const row = 2 - Math.floor(k / 4), x = bays[Math.floor((k % 4) / 2)] + (k % 2 ? 0.255 : -0.255), y = rows[row], z = 0.165, ceiling = row === 2 ? head : rows[row + 1] - 0.024;
    s.in([x, y, z], [0, 0, 0], () => {
      const velvet = stuff('velvet', { color: cloth });
      // On its cloth, the nearer flat and the other a step up behind it, both half turned to be seen.
      const pair = (make, { rise = 0.05, size = 1, ground = velvet } = {}) => {
        const tall = row === 0;
        s.put(ground, box(0.44, 0.018, 0.29), [0, 0.009, 0]);
        s.put(ground, box(0.4, rise, 0.13), [0, 0.018 + rise / 2, -0.078]);
        if (ground === velvet) s.put('gold', box(0.441, 0.0026, 0.002), [0, 0.004, 0.1455]);
        one(make, { at: tall ? [0.02, 0.0185, 0.036] : [-0.045, 0.0185, 0.052], yaw: tall ? 1.3 : 1.2, size, side: 1 });
        one(make, { at: tall ? [-0.14, 0.0185 + rise, -0.07] : [-0.075, 0.0185 + rise, -0.066], yaw: tall ? 1.15 : 0.98, size, side: -1 });
        s.foot(0.03, 0.0185, 0.075, 0.085); s.foot(-0.04, 0.0185 + rise, -0.05, 0.075);
      };
      draw({ s, one, pair });
      // Its lamp behind it, whose colour the wood takes; and a small warm one under a brass hood over its toes.
      lamps.push(s.lamp([0.02, 0.2, -0.105], light, row ? 4.0 : 4.6, 0.5));
      if (!LOW) s.lamp([0.06, ceiling - y - 0.055, 0.115], new THREE.Color(light).lerp(new THREE.Color('#FFE8C8'), 0.72), row ? 1.8 : 1.9, 0.48);
      s.put('brass', turned([[0.021, 0], [0.017, 0.009], [0.004, 0.018], [0.004, row === 2 ? 0.125 : 0.032]], 8), [0.06, ceiling - y - 0.03, 0.115]); s.put(glow('#FFE4B4', 2.0), new THREE.OctahedronGeometry(0.0095, 1), [0.06, ceiling - y - 0.032, 0.115]);
    });
    const [tx, ty] = plateAt(k);
    s.print([(tx + 1) / 2048, (ty + 1) / TALL, (tx + 335) / 2048, (ty + 133) / TALL], new THREE.PlaneGeometry(0.135, 0.054), [x - (row ? 0.075 : 0.13), y + 0.024, deep - 0.035], [-0.42, 0, 0], 1, { rough: 0.3, metal: 0.4, glow: 0.12 });
    s.put('brass', box(0.141, 0.004, 0.008), [x - (row ? 0.075 : 0.13), y + 0.002, deep - 0.029]);
  });
  THIRDS.forEach(([, cloth, bay, row, aside, high, draw], k) => {
    s.in([bays[bay] + aside, rows[row] + high, 0.012], [0, 0, 0], () => {
      const half = (r, r1, h) => new THREE.CylinderGeometry(r, r1, h, fine(16), 1, false, -Math.PI / 2, Math.PI);
      s.put(wood, half(0.1, 0.1, 0.014), [0, -0.007, 0], [0, 0, 0], [1, 1, 1.25]); s.put(wood, half(0.07, 0.016, 0.075), [0, -0.0515, 0]); s.put('gold', ball(0.013, 8), [0, -0.094, 0.008]);
      s.put('gold', hoop(0.1, 0.0026, fine(18), 4, Math.PI), [0, -0.001, 0], [Math.PI / 2, 0, 0], [1, 1.25, 1]);
      s.put(stuff('velvet', { color: cloth }), half(0.092, 0.092, 0.004), [0, 0.002, 0], [0, 0, 0], [1, 1, 1.25]);
      draw(one, s);
      const [tx, ty] = plateAt(DOZEN.length + k);
      s.print([(tx + 1) / 2048, (ty + 1) / TALL, (tx + 335) / 2048, (ty + 133) / TALL], new THREE.PlaneGeometry(0.125, 0.05), [0, -0.028, 0.1295], [-0.12, 0, 0], 1, { rough: 0.3, metal: 0.4, glow: 0.12 });
    });
  });
  if (!LOW) for (const x of bays) s.pane(1.036, head - foot + 0.02, [x, (head + foot) / 2, deep - 0.026]);
  const prints = s.done().printed.material.uniforms.prints.value, { image } = prints;
  // Their pictures are painted after, a little at a time, where there is a page to see them on.
  if (typeof window !== 'undefined') soon([...PICTURES.map((draw, k) => () => {
    const c = document.createElement('canvas'), by = image.width / 2048;
    c.width = c.height = PX;
    draw(c.getContext('2d'), PX);
    image.getContext('2d').drawImage(c, (k % 4) * 512 * by, Math.floor(k / 4) * 512 * by, 512 * by, 512 * by);
  }), () => { prints.needsUpdate = true; }]);
  // What it throws on the boards before it.
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(wide + 0.5, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 64, (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    for (const [x, ink] of [[0.24, '62,30,32'], [0.42, '34,36,54'], [0.6, '48,32,20'], [0.76, '26,40,28']]) { const g = pen.createRadialGradient(x * w, 0, 0, x * w, 0, h * 0.46); g.addColorStop(0, 'rgba(' + ink + ',0.8)'); g.addColorStop(0.4, 'rgba(' + ink + ',0.32)'); g.addColorStop(1, 'rgba(' + ink + ',0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
  }) }));
  spill.position.set(0, 0.006, deep + 0.55);
  spill.raycast = () => {};                             // nothing to point at
  s.group.add(spill);
  const rocket = lamps[9], still = rocket >= 0 ? s.uniforms.litTint.value[rocket].clone() : null;
  return { group: s.group, tick(t) { if (still) s.uniforms.litTint.value[rocket].copy(still).multiplyScalar(0.86 + 0.16 * Math.sin(t * 11) * Math.sin(t * 4.3)); } };
}
