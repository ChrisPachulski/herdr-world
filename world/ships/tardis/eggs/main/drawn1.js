// Pencil drawings for the journal, the first nine: angel to celery. Each lies in a box s wide about
// (x, y). They are set out on a grid of a hundred to the box, the middle at 0, 0, y down.
const TAU = Math.PI * 2;

function desk(pen, x, y, s) {
  const k = s / 100;
  const fat = Math.max(0.6, Math.sqrt(k / 1.5));
  const at = (a, b) => [x + a * k, y + b * k];
  // A smooth line through points; a third number in a point makes a corner of it.
  const via = (points, closed = false) => () => {
    const n = points.length;
    const get = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    const lean = (i) => { const p = get(i); if (p[2]) return [0, 0]; const [a, b] = [get(i - 1), get(i + 1)]; return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; };
    pen.moveTo(...at(points[0][0], points[0][1]));
    for (let i = 0; i < (closed ? n : n - 1); i += 1) {
      const [p, q, u, v] = [get(i), get(i + 1), lean(i), lean(i + 1)];
      pen.bezierCurveTo(...at(p[0] + u[0], p[1] + u[1]), ...at(q[0] - v[0], q[1] - v[1]), ...at(q[0], q[1]));
    }
    if (closed) pen.closePath();
  };
  const oval = (cx, cy, rx, ry = rx, turn = 0, a0 = 0, a1 = TAU) => () => {
    const [px, py] = at(cx, cy);
    const [c, d] = [Math.cos(a0) * rx * k, Math.sin(a0) * ry * k];
    pen.moveTo(px + c * Math.cos(turn) - d * Math.sin(turn), py + c * Math.sin(turn) + d * Math.cos(turn));
    pen.ellipse(px, py, rx * k, ry * k, turn, a0, a1);
  };
  const ink = (path, w = 1.5, dark = 0.8) => {
    for (const pass of [0, 1]) {
      pen.save();
      if (pass) pen.translate(0.35 * fat, -0.3 * fat);
      pen.strokeStyle = 'rgba(48,40,34,' + (pass ? dark * 0.45 : dark) + ')';
      pen.lineWidth = w * fat * (pass ? 0.6 : 1);
      pen.lineCap = pen.lineJoin = 'round';
      pen.beginPath();
      path();
      pen.stroke();
      pen.restore();
    }
  };
  const inside = (path, draw) => { pen.save(); pen.beginPath(); path(); pen.clip(); draw(); pen.restore(); };
  // What lies behind other things: drawn everywhere but over them.
  const behind = (paths, draw) => {
    pen.save();
    for (const path of paths) { pen.beginPath(); pen.rect(x - s, y - s, s * 2, s * 2); path(); pen.clip('evenodd'); }
    draw();
    pen.restore();
  };
  // Slanted pencil tone within a shape.
  const tone = (path, gap = 2.4, dark = 0.4, slant = -0.9, w = 0.75) => inside(path, () => {
    pen.strokeStyle = 'rgba(48,40,34,' + dark + ')';
    pen.lineWidth = w * fat;
    pen.beginPath();
    for (let q = -110, i = 0; q < 110; q += gap, i += 1) {
      const [c, d] = [Math.cos(slant), Math.sin(slant)];
      const j = 0.3 * gap * Math.sin(i * 7.3);
      pen.moveTo(...at(-d * (q + j) - c * 90, c * (q + j) - d * 90));
      pen.lineTo(...at(-d * (q - j) + c * 90, c * (q - j) + d * 90));
    }
    pen.stroke();
  });
  const fill = (path, dark = 0.7) => { pen.fillStyle = 'rgba(48,40,34,' + dark + ')'; pen.beginPath(); path(); pen.fill(); };
  const note = (h, words, a, b, size, turn = -0.08) => h.write(words, ...at(a, b), size * k, { turn });
  return { at, via, oval, ink, inside, behind, tone, fill, note };
}

export const DRAWN1 = {
  // The stone angel on its round foot, hands over its eyes.
  angel(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, note } = desk(pen, x, y, s);
    const robe = via([[-7, -3, 1], [-9, 10], [-12, 24], [-15, 36, 1], [-8, 39], [0, 40], [8, 39], [15, 36, 1], [12, 22], [9, 9], [7, -3, 1]], true);
    const body = via([[-9, -20], [-8, -10], [-7, -3, 1], [0, -1], [7, -3, 1], [8, -10], [9, -20], [4, -24], [-4, -24]], true);
    const armL = via([[-8, -21], [-13, -15], [-14, -7], [-10, -5], [-6, -12], [-1.5, -24, 1], [-4, -28, 1], [-8, -20]], true);
    const armR = via([[8, -21], [13, -15], [14, -7], [10, -5], [6, -12], [1.5, -24, 1], [4, -28, 1], [8, -20]], true);
    const head = oval(0, -31, 6.6, 8);
    const handL = via([[-5, -24], [-6, -30], [-4.5, -35], [-1, -35.5], [-0.3, -30], [-1.5, -24]], true);
    const handR = via([[5, -24], [6, -30], [4.5, -35], [1, -35.5], [0.3, -30], [1.5, -24]], true);
    const wing = (d) => via([[d * 7, -20, 1], [d * 10, -34], [d * 18, -42], [d * 25, -36], [d * 27, -18], [d * 24, 2], [d * 18, 20, 1], [d * 12, 8], [d * 9, -4, 1]], true);
    for (const d of [-1, 1]) behind([robe, body, armL, armR, head], () => {
      ink(wing(d));
      inside(wing(d), () => {
        for (let r = 0; r < 4; r += 1) for (let q = 0; q < 6; q += 1) ink(via([[d * (8 + q * 4), -34 + r * 8 + q], [d * (10 + q * 4), -28 + r * 8 + q], [d * (12 + q * 4), -34 + r * 8 + q]]), 0.8, 0.55);
        for (let q = 0; q < 5; q += 1) ink(via([[d * (10 + q * 4), -2 + q], [d * (12.5 + q * 2.3), 18]]), 0.9, 0.6);
      });
      if (d > 0) tone(wing(d), 2, 0.35);
    });
    behind([armL, armR], () => { ink(body); ink(robe); });
    behind([handL, handR], () => { ink(head); ink(armL); ink(armR); });
    ink(handL); ink(handR);
    for (const d of [-1, 1]) for (const q of [1.6, 3, 4.4]) ink(via([[d * q, -35], [d * (q + 0.3), -29.5]]), 0.8);
    for (let q = 0; q < 7; q += 1) ink(oval(-6 + q * 2, -37 - 2.2 * Math.sin((q / 6) * Math.PI), 1.7), 0.9);
    for (const [a, b] of [[-5, -11], [-2.4, -5], [0.6, 1], [3.2, 6.5], [5.2, 11.5]]) ink(via([[a, 0], [a * 1.15, 14], [b, 37]]), 1, 0.65);
    ink(via([[-7.4, -3], [0, -0.5], [7.4, -3]]), 1.8);
    inside(robe, () => { tone(via([[2, -2], [4, 20], [5, 40], [17, 40], [13, 16], [7, -3]], true), 1.7, 0.5); tone(via([[-12, 20], [-8, 38], [-4, 39], [-7, 14]], true), 2.2, 0.35); });
    behind([armL, armR], () => { ink(via([[-3.4, -14], [-2, -9], [-3, -2.5]]), 0.9, 0.6); ink(via([[3, -15], [2, -9], [3.4, -2.5]]), 0.9, 0.6); ink(via([[-5, -16], [0, -11.5], [5, -16]]), 0.9, 0.6); });
    tone(armR, 1.8, 0.4);
    behind([robe], () => { ink(oval(0, 37, 20, 4.6)); });
    ink(via([[-20, 37], [-20, 42], [-10, 45.4], [0, 46], [10, 45.4], [20, 42], [20, 37]]));
    tone(via([[4, 41, 1], [20, 37, 1], [20, 42, 1], [4, 46, 1]], true), 1.6, 0.5);
    note(h, 'don’t', 35, 27, 10); note(h, 'blink', 37, 37, 10);
  },

  // The scent spray on its little mirror, at its work.
  atomiser(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, fill } = desk(pen, x, y, s);
    const glass = via([[-11, -14, 1], [-15, -4], [-23, 10], [-24, 22], [-17, 30], [-4, 32], [9, 30], [16, 22], [15, 10], [7, -4], [3, -14, 1]], true);
    const bulb = oval(29, 19, 11.5);
    const tray = oval(4, 28, 43, 14);
    behind([glass, bulb], () => {
      ink(tray); ink(oval(4, 28, 40.5, 12.4), 0.9);
      for (let q = 0; q < 44; q += 1) ink(oval(4 + Math.cos(q / 7) * 41.8, 28 + Math.sin(q / 7) * 13.2, 0.7), 0.7, 0.6);
      inside(oval(4, 28, 40, 12), () => tone(via([[2, 32], [40, 27], [44, 32], [24, 40], [2, 39]], true), 1.9, 0.45, 0));
    });
    ink(glass);
    const scent = via([[-19, 6], [-20, 20], [-14, 27], [-4, 28.5], [6, 27], [12, 20], [11, 6], [-4, 9]], true);
    ink(scent, 0.9); tone(scent, 1.9, 0.4); tone(via([[0, 6], [2, 28], [12, 24], [12, 6]], true), 1.8, 0.5, 0.9);
    ink(oval(-4, 6, 15, 2.8), 0.9);
    ink(via([[-4, -14], [-4, 24]]), 0.9);
    ink(via([[-11, -12], [-20, 14], [-15, 30]]), 0.8, 0.5); ink(via([[3, -12], [9, 14], [6, 31]]), 0.8, 0.5);
    const collar = via([[-12, -20, 1], [-13, -15, 1], [-4, -12.5], [5, -15, 1], [4, -20, 1], [-4, -18]], true);
    ink(collar); tone(collar, 1.4, 0.5, 1.5);
    ink(via([[-10, -20], [-9, -27, 1], [-4, -28.5], [1, -27, 1], [2, -20]]));
    ink(via([[-9, -27], [-17, -28, 1], [-17, -25, 1], [-9.5, -23]]));
    ink(oval(-4, -32, 3.6)); ink(oval(-4, -38, 2));
    ink(via([[1.5, -26], [16, -28], [27, -16], [29, 7.5]])); ink(via([[2, -22.5], [14, -24], [23.5, -14], [25.5, 8]]));
    const hose = via([[1.5, -26], [16, -28], [27, -16], [29, 7.5, 1], [25.5, 8, 1], [23.5, -14], [14, -24], [2, -22.5, 1]], true);
    tone(hose, 2.2, 0.55, 0.9); tone(hose, 2.2, 0.35, -0.5);
    ink(bulb);
    inside(bulb, () => { for (let q = -3; q < 4; q += 1) for (const d of [-1, 1]) ink(via([[29 + q * 2 - d * 1, 7], [29 + q * 6.4 - d * 4.5, 14], [29 + q * 6.4 + d * 4.5, 24], [29 + q * 2 + d * 1, 31]]), 0.8, 0.55); });
    ink(oval(27, 8, 3.4, 1.6), 1.1);
    tone(via([[30, 32], [42, 26], [42, 10], [35, 20]], true), 1.6, 0.5);
    ink(via([[24, 30], [20, 38, 1], [27, 39, 1], [26, 30.5]])); for (const q of [21.8, 23.5, 25.2]) ink(via([[25, 31], [q, 38.5]]), 0.7);
    for (let q = 0; q < 48; q += 1) { const u = 0.12 + 0.88 * ((q * 0.618) % 1); fill(oval(-18 - u * 28, -27 + (((Math.abs(Math.sin(q * 91.7 + 3) * 4375.85)) % 1) * 2 - 1) * u * 13, 0.4 + 0.45 * ((q * 0.33) % 1)), 0.65); }
    for (const d of [-1, 1]) ink(via([[-20, -27 + d], [-30, -27 + d * 6], [-40, -27 + d * 13]]), 0.7, 0.4);
  },

  // The glass bauble lying on its side, with snow of its own.
  bauble(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, note, fill } = desk(pen, x, y, s);
    const [cx, cy, r] = [4, 5, 32];
    const ball = oval(cx, cy, r);
    const t = -2.45;
    const p = (out, across) => [cx + Math.cos(t) * out - Math.sin(t) * across, cy + Math.sin(t) * out + Math.cos(t) * across];
    ink(ball, 1.8);
    const cap = via([[...p(30.5, -8), 1], [...p(39, -7), 1], p(41, 0), [...p(39, 7), 1], [...p(30.5, 8), 1], p(32.5, 0)], true);
    ink(cap); for (const q of [-5, -2.5, 0, 2.5, 5]) ink(via([p(32, q), p(39.6, q * 0.9)]), 0.8);
    tone(cap, 1.6, 0.4);
    ink(oval(...p(46, 0), 5.4, 3.4, t));
    inside(ball, () => {
      for (const o of [8, 10]) ink(via(Array.from({ length: 15 }, (_, q) => { const a = (q / 14 - 0.5) * 2; return p(o + 7 * a * a + (q % 2 ? 2.4 : -1.2), a * 33); })), 0.9, 0.7);
      for (let q = -4; q <= 4; q += 1) ink(via([p(29 - q * q * 0.35, q * 2.6), p(15 + q * q * 0.35, q * 5.6)]), 1.8, 0.6);
    });
    const flake = (a, b, l, w = 1.1, turn = 0.1) => { for (let q = 0; q < 6; q += 1) { const g = turn + (q * TAU) / 6; const e = (o, d) => [a + Math.cos(g) * o - Math.sin(g) * d, b + Math.sin(g) * o + Math.cos(g) * d]; ink(via([[a, b], e(l, 0)]), w); for (const o of [0.5, 0.75]) if (l > 3) ink(via([[...e(l * (o + 0.2), l * 0.22), 1], [...e(l * o, 0), 1], [...e(l * (o + 0.2), -l * 0.22), 1]]), w * 0.75); } };
    flake(20, -7, 7, 0.9, 0.3); flake(-8, 22, 5.5, 0.8); flake(17, 28, 4.5, 0.8, 0.4);
    const lids = via([[-1, 10, 1], [7, 4.5], [14, 5], [21, 11, 1], [14, 15.5], [6, 15]], true);
    ink(lids, 1.5); ink(via([[0, 6], [8, 0.8], [15, 1.4], [21, 6.5]]), 0.9, 0.6);
    inside(lids, () => { ink(oval(10.6, 9.4, 5), 1.2); tone(oval(10.6, 9.4, 5), 1.2, 0.45); fill(oval(10.6, 9.4, 2.5), 0.85); });
    inside(ball, () => behind([oval(cx - 8, cy - 8, r)], () => { tone(ball, 2, 0.5); }));
    inside(ball, () => behind([oval(cx - 3.5, cy - 3.5, r)], () => { tone(ball, 1.8, 0.5, 0.5); }));
    ink(oval(cx, cy, r - 4, r - 4, 0, -1.25, -0.72), 1.2, 0.5); ink(oval(cx, cy, r - 6.5, r - 6.5, 0, -1.1, -0.85), 1, 0.45);
    behind([ball], () => tone(oval(12, 38, 28, 4.5), 1.8, 0.4, 0));
    for (const [a, b, l] of [[-38, 2, 3], [-37, 14, 2.2], [41, -26, 3], [30, -38, 2.4]]) flake(a, b, l, 0.8, a);
    note(h, 'it looks', -35, 34, 8); note(h, 'back', -34, 43, 8);
  },

  // The jam biscuit on its plate.
  biscuit(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, fill, note } = desk(pen, x, y, s);
    const edge = (cy, rx = 25, ry = 14) => via(Array.from({ length: 48 }, (_, q) => { const a = (q / 48) * TAU; const o = 1 + 0.028 * Math.cos(q * Math.PI / 1.5); return [Math.cos(a) * rx * o, cy + Math.sin(a) * ry * o]; }), true);
    const [top, side, jam, base] = [edge(-7), edge(-3.6), edge(-1.2, 24, 13.6), edge(3.4)];
    behind([top, side, jam, base], () => {
      ink(oval(0, 7, 47, 25)); ink(oval(0, 7, 45, 23.6), 0.8, 0.6); ink(oval(0, 8, 31, 16), 0.9, 0.6);
      tone(via([[4, 24], [24, 14], [30, 12], [24, 21], [8, 25]], true), 1.6, 0.5, 0);
    });
    ink(oval(0, 9.6, 46.6, 24.8, 0, 0.06, Math.PI - 0.06), 1.1);
    behind([top, side, jam, base], () => { for (let q = 0; q < 8; q += 1) { const a = 0.35 + (q * TAU) / 8; const [px, py] = [Math.cos(a) * 38.5, 7.5 + Math.sin(a) * 20]; const d = [-Math.sin(a) * 6, Math.cos(a) * 3.2]; ink(via([[px - d[0], py - d[1]], [px, py + 0.6], [px + d[0], py + d[1]]]), 0.8, 0.6); for (const u of [-0.6, 0, 0.6]) for (const v of [-1, 1]) ink(oval(px + d[0] * u + Math.cos(a) * 1.8 * v, py + d[1] * u + Math.sin(a) * 1.3 * v, 1.5, 0.7, a), 0.7, 0.6); } });
    ink(top, 1.7);
    behind([top], () => { ink(side, 1.4); tone(side, 1.9, 0.35, 1.5); });
    behind([top, side], () => { ink(jam, 0.9); tone(jam, 0.9, 0.75); });
    behind([top, side, jam], () => { ink(base); tone(base, 1.8, 0.35, 1.5); });
    const heart = via([[0, 0.5, 1], [-6, -4], [-9, -8], [-7, -12], [-3, -12], [0, -9.5, 1], [3, -12], [7, -12], [9, -8], [6, -4]], true);
    ink(heart); tone(heart, 1.3, 0.6); inside(heart, () => tone(via([[-10, -14], [10, -14], [10, -10], [1, -7], [-8, -9]], true), 1.2, 0.6, 0.8));
    for (let q = 0; q < 12; q += 1) fill(oval(Math.cos((q + 0.5) * TAU / 12) * 18.5, -7 + Math.sin((q + 0.5) * TAU / 12) * 10, 0.95, 0.7), 0.75);
    inside(top, () => behind([oval(-3, -9, 24, 13), heart], () => tone(top, 1.7, 0.4)));
    for (const [a, b] of [[-32, 19], [-28, 22], [-34, 15.5]]) ink(oval(a, b, 1, 0.7), 0.8);
    note(h, 'not a detonator', 12, -35, 9);
    ink(via([[33, -32], [32, -25], [25, -20]]), 0.9); ink(via([[28.6, -24, 1], [25, -20, 1], [30, -18.6, 1]]), 0.9);
  },

  // The lettered block, spelling something.
  blocks(pen, x, y, s, h) {
    const { via, ink, tone, behind, note } = desk(pen, x, y, s);
    const [a, b, c, d, e, f, g] = [[-25, 1, 1], [10, 7, 1], [10, 43, 1], [-25, 35, 1], [-8, -12, 1], [26, -7, 1], [26, 27, 1]];
    const mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    const on = (o, u, v) => (i, j) => [o[0] + (u[0] - o[0]) * i + (v[0] - o[0]) * j, o[1] + (u[1] - o[1]) * i + (v[1] - o[1]) * j, 1];
    const [front, top, side] = [on(a, b, d), on(e, f, a), on(b, f, c)];
    const frame = (face, m) => via([face(m, m), face(1 - m, m), face(1 - m, 1 - m), face(m, 1 - m)], true);
    for (const face of [front, top, side]) { ink(frame(face, 0.0), 1.7); ink(frame(face, 0.11), 1); }
    const letter = [[0.25, 0.8], [0.43, 0.2], [0.57, 0.2], [0.75, 0.8], [0.62, 0.8], [0.58, 0.65], [0.42, 0.65], [0.38, 0.8]].map(([i, j]) => front(i, j));
    const eye = [[0.455, 0.53], [0.5, 0.35], [0.545, 0.53]].map(([i, j]) => front(i, j));
    ink(via(letter, true), 1.7); ink(via(eye, true), 1.1);
    behind([via(eye, true)], () => tone(via(letter, true), 1.2, 0.65));
    for (let q = 0; q < 8; q += 1) { const g2 = (q * TAU) / 8; const l = q % 2 ? 0.16 : 0.28; ink(via([top(0.5, 0.5), top(0.5 + Math.cos(g2) * l, 0.5 + Math.sin(g2) * l)]), 1, 0.7); }
    tone(frame(side, 0), 2, 0.45); tone(frame(side, 0.11), 2, 0.4, 0.7);
    for (const v of [0.35, 0.5, 0.66]) ink(via([side(0.15, v), side(0.5, v + 0.05), side(0.85, v - 0.02)].map(([p, q]) => [p, q])), 0.7, 0.5);
    tone(via([[10, 43, 1], [26, 27, 1], [44, 34], [30, 44]], true), 1.8, 0.4, 0);
    for (const [w, px, turn] of [['B', -26, -0.12], ['A', -4, 0.05], ['D', 18, 0.12]]) note(h, w, px, -21, 23, turn);
    for (const [p, q] of [[[-38, -33], [-43, -36]], [[-37, -25], [-43, -24]], [[31, -34], [36, -38]], [[32, -26], [38, -26]]]) ink(via([p, q]), 1);
    ink(via([[-31, 5], [-35, 16], [-33, 29]]), 0.9, 0.6); ink(via([[-36, 9], [-39, 17], [-38, 26]]), 0.8, 0.5);
  },

  // The blue envelope with its seal.
  blueletter(pen, x, y, s, h) {
    const { via, oval, ink, behind, tone, note } = desk(pen, x, y, s);
    const [tl, tr, br, bl] = [[-20, -25, 1], [46, -11, 1], [30, 26, 1], [-46, 7, 1]];
    const all = via([tl, tr, br, bl], true);
    const seal = via(Array.from({ length: 14 }, (_, q) => { const a = (q / 14) * TAU; const o = 1 + 0.07 * Math.sin(q * 2.3); return [3 + Math.cos(a) * 9 * o, -1 + Math.sin(a) * 6.6 * o]; }), true);
    ink(all, 1.7);
    ink(via([bl, [-46, 9.4, 1], [30, 29, 1], [31, 26, 1]]), 1.1); ink(via([[30, 29], [46, -8, 1], [46, -11]]), 1.1);
    behind([seal], () => {
      ink(via([tl, [0, -2.5, 1], [6, -2, 1], tr]), 1.5);
      ink(via([bl, [-8, 4]]), 0.8, 0.45); ink(via([[34, 20], [10, 4]]), 0.8, 0.3);
      tone(via([tl, [2, -1, 1], tr, [4, 3.6, 1]], true), 1.4, 0.55, 0.3);
      tone(all, 2.4, 0.3, 0.22);
    });
    ink(seal, 1.6); ink(oval(3, -1.4, 6.2, 4.4), 1); tone(via([[3, 6], [12, 4], [13, -4], [8, 2]], true), 1.2, 0.6);
    ink(oval(1, -1.4, 2.2, 1.9, 0.3), 0.9); ink(oval(4.6, -1.2, 1.4, 1.2), 0.9);
    note(h, 'No. 1', 17, 18, 9.5, 0.24);
    for (let q = 0; q < 7; q += 1) { const u = q / 6; const step = (v) => [-9 - v * 23, 24 + 14 * Math.sin(v * 2.4)]; ink(via([step(u), step(u + 0.09)]), 1.3); }
    ink(via([[-43, 29], [-37, 36]]), 1.7); ink(via([[-37, 29.5], [-43, 35.5]]), 1.7);
    tone(via([[0, 24, 1], [30, 30, 1], [44, -1, 1], [47, 4], [34, 34], [10, 29]], true), 1.8, 0.45, 0);
  },

  // The pair of canvas boots, laces with ideas of their own.
  boots(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone } = desk(pen, x, y, s);
    const boot = (ox, oy, others) => {
      const m = (list) => list.map(([a, b, c]) => [a + ox, b + oy, c]);
      const mouth = oval(ox - 17, oy - 27, 11, 4, 0.05);
      const tongue = via([[ox - 13, oy - 25, 1], [ox - 12, oy - 33], [ox - 7, oy - 33], [ox - 5, oy - 25, 1]], true);
      const upper = via(m([[-28, -27, 1], [-26.5, -10], [-28, 9, 1], [31, 9, 1], [29, 1], [20, -4], [9, -6], [0, -13], [-6, -26, 1], [-17, -23]]), true);
      const sole = via(m([[-29, 8, 1], [-29, 15, 1], [0, 17], [26, 17], [33, 13], [32, 8, 1], [0, 10]]), true);
      behind(others, () => {
        behind([tongue], () => { ink(upper, 1.6); ink(mouth, 1.4); tone(mouth, 1.3, 0.6); }); ink(sole, 1.6);
        ink(tongue, 1.2);
        ink(via(m([[-29, 11.6], [0, 13.4], [32, 11.4]])), 1.6);
        ink(via(m([[13, -5.5], [14.5, 2], [20, 9]])), 1.3);
        inside(sole, () => tone(via(m([[-29, 12, 1], [0, 13.6], [32, 12, 1], [30, 18, 1], [-29, 18, 1]]), true), 1.7, 0.45, 1.5));
        ink(via(m([[-11, -23], [-6, -10], [4, -2], [13.5, 0]])), 1);
        ink(oval(ox - 17, oy - 9, 6), 1.2); ink(oval(ox - 17, oy - 9, 4.6), 0.7, 0.5);
        ink(via(m([[-24.5, -26], [-23, -8], [-24, 9]])), 0.8, 0.5);
        for (let q = 0; q < 5; q += 1) { const u = q / 4; const p = [ox - 9.5 + 17 * u ** 1.2, oy - 20 + 17.5 * u ** 0.75]; ink(oval(...p, 0.9), 0.9); ink(via([p, [p[0] + 6.4 - u * 1.5, p[1] - 3.4 - u * 2]]), 1.5); ink(via([[p[0] + 0.6, p[1] + 3], [p[0] + 5.6, p[1] - 4.6]]), 1); }
        inside(upper, () => tone(via(m([[-30, -8], [-20, 1], [0, 3], [14, 2], [19, 9], [-30, 9]]), true), 2, 0.4));
      });
      return [upper, sole, mouth, tongue];
    };
    const near = boot(-9, 18, []);
    boot(11, -4, near);
    ink(via([[-16, -7], [-28, -17], [-37, -10], [-43, -22], [-34, -32]]), 1.7); ink(via([[-34, -32], [-32.5, -35]]), 2.6);
    for (const q of [0, 4, 8]) ink(via([[28 + q, 20 - q], [31 + q, 25], [30 + q, 31 + q * 0.6]]), 1, 0.7 - q * 0.04);
    for (const [p, q] of [[[-41, -34], [-45, -37]], [[-38, -38], [-40, -42]], [[-29, -39], [-28, -43]]]) ink(via([p, q]), 0.9);
  },

  // The bow tie, tied, its band behind it.
  bowtie(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, note } = desk(pen, x, y, s);
    const knot = via([[-6, -3], [0, -5], [6, -2], [7, 6], [5, 13], [-1, 14], [-6, 11], [-7.5, 4]], true);
    const left = via([[-5, 0], [-18, -8], [-40, -19, 1], [-43, 0], [-38, 21, 1], [-20, 15], [-6, 10]], true);
    const right = via([[6, 1], [22, -3], [43, -6, 1], [45, 14], [40, 35, 1], [22, 22], [6, 12]], true);
    const front = [knot, left, right];
    behind(front, () => {
      const outer = oval(9, -10, 32, 17, 0.12);
      const inner = oval(9, -5, 30, 15, 0.12);
      ink(outer); behind([], () => inside(outer, () => ink(inner)));
      inside(outer, () => behind([inner], () => tone(outer, 1.5, 0.5)));
      ink(via([[-39, -19], [-41, -24, 1], [-24, -16], [-10, -6]])); ink(via([[42, 34], [47, 30, 1], [47, 10], [46, -10, 1], [30, -7]]));
      ink(via([[4, -29, 1], [14, -28.5, 1], [14, -23.5, 1], [4, -24, 1]], true), 1.3);
    });
    behind([knot], () => {
      ink(left, 1.7); ink(right, 1.7);
      for (const [q, l] of [[-9, -30], [0, -36], [9, -28]]) ink(via([[-6, 4 + q * 0.3], [-18, 2 + q * 0.6], [l, 2 + q]]), 1, 0.65);
      for (const [q, l] of [[-9, 30], [1, 37], [11, 30]]) ink(via([[7, 6 + q * 0.3], [20, 8 + q * 0.6], [l, 13 + q * 1.1]]), 1, 0.65);
      tone(left, 2.6, 0.35); tone(right, 2.6, 0.35);
      tone(via([[-7, 5], [-24, 8], [-41, 12], [-38, 21], [-20, 15], [-6, 11]], true), 1.8, 0.5, 0.2);
      tone(via([[7, 8], [24, 16], [44, 22], [40, 35], [22, 22], [6, 13]], true), 1.8, 0.5, 0.6);
      tone(via([[-7, -2], [-18, -4], [-18, 12], [-6, 11]], true), 1.5, 0.45, 0.1); tone(via([[6, 0], [17, 2], [17, 18], [6, 13]], true), 1.5, 0.45, 0.4);
    });
    ink(knot, 1.8); for (const q of [-3, 1]) ink(via([[q, -3.5], [q - 1.2, 5], [q + 0.5, 12.5]]), 0.9, 0.6);
    tone(via([[2, -4], [7, 0], [7, 8], [4, 14], [2, 6]], true), 1.4, 0.55);
    note(h, 'cool', -26, 38, 13);
  },

  // The stick of celery with its pin.
  celery(pen, x, y, s, h) {
    const { via, oval, ink, inside, behind, tone, note, fill } = desk(pen, x, y, s);
    const spread = (points, a, b, l, turn) => points.map(([p, q, c]) => [a + (p * Math.cos(turn) - q * Math.sin(turn)) * l, b + (p * Math.sin(turn) + q * Math.cos(turn)) * l, c]);
    const half = [[0, 0, 1], [0.2, 0.05], [0.42, 0.3], [0.52, 0.5, 1], [0.6, 0.4], [0.7, 0.5, 1], [0.73, 0.32, 1], [0.8, 0.27], [0.9, 0.31, 1], [0.91, 0.13, 1], [0.96, 0.09], [1.04, 0, 1]];
    const shape = [...half, ...half.slice(1, -1).reverse().map(([p, q, c]) => [p, -q, c])];
    const leaves = [[25, -23, 23, -0.55], [30, -8, 18, 0.1], [14, -24, 20, -1.45], [25, -20, 18, 0.3], [23, -24, 17, -1.2], [27, -7, 17, 0.95], [12, -22, 17, -2.3], [27, -9, 15, -0.5]].map((one) => ({ edge: via(spread(shape, ...one), true), veins: [[[0, 0], [0.9, 0]], [[0.2, 0], [0.5, 0.4]], [[0.2, 0], [0.5, -0.4]], [[0.45, 0], [0.74, 0.25]], [[0.45, 0], [0.74, -0.25]]].map((v) => via(spread(v, ...one))) }));
    leaves.forEach((one, i) => behind(leaves.slice(0, i).map((l) => l.edge), () => { ink(one.edge, 1.3); one.veins.forEach((v) => ink(v, 0.7, 0.6)); tone(one.edge, i > 2 ? 1.4 : 3, i > 2 ? 0.5 : 0.25); }));
    const over = leaves.map((l) => l.edge);
    // The cut end is a crescent, ribbed on its round side.
    const butt = via([[-41, 5, 1], [-45, 7], [-45.5, 11], [-46, 14], [-44, 18], [-42, 21.5], [-38, 23.5], [-34, 24, 1], [-38.4, 19.4], [-40.8, 15], [-41.4, 10]], true);
    const hollow = via([[-41, 5, 1], [-34, 24, 1], [-38.4, 19.4], [-40.8, 15], [-41.4, 10]], true);
    const stalk = [[-41, 5, 1], [-22, -4], [-4, -10], [5, -15], [11, -26, 1]];
    const under = [[28, -5, 1], [16, -3], [4, 4], [-12, 13], [-34, 24, 1]];
    const body = via([...stalk, [16, -26, 1], [16, -17, 1], [24, -24, 1], [28, -20, 1], [19, -11, 1], [29, -10, 1], ...under], true);
    ink(butt, 1.5); tone(hollow, 1, 0.7); for (const [p, q] of [[-43.4, 9], [-43.4, 13.6], [-41.6, 18], [-38.4, 21.6]]) ink(oval(p, q, 0.6), 0.8);
    behind(over, () => {
      ink(body, 1.6);
      for (const rib of [[[-39.8, 8.5], [-18, -1], [2, -8], [10, -16], [13.5, -26]], [[-38.4, 12.4], [-16, 2.5], [4, -6], [16, -17, 1]], [[-36.8, 16.4], [-14, 6], [6, -4], [18, -12], [25, -21]], [[-35.4, 20.4], [-12, 9.6], [6, 0], [19, -11, 1]]]) ink(via(rib), 1.1, 0.7);
      inside(body, () => {
        tone(via([[-36, 21], [-12, 9.6], [6, 0], [18, -8], [30, -8], [28, -3], [4, 6], [-12, 15], [-34, 26]], true), 1.4, 0.5);
        tone(via([[-40, 7], [-18, -2.5], [2, -9.5], [10, -17], [13, -17], [4, -6], [-16, 2], [-38, 12]], true), 2.2, 0.3);
      });
    });
    ink(via([[-17, -11], [-11, 0], [-3, 13]]), 1.6); ink(oval(-1.4, 15.8, 3), 1.5); fill(oval(-0.6, 16.6, 1), 0.5);
    note(h, 'turns purple', -14, 38, 10);
  },
};
