// Pencil drawings for the journal, done from the things themselves as they lie. Every one is drawn in
// parts of its own width, (0, 0) its middle, and what stands in front is cut out of what stands behind.
const TAU = Math.PI * 2;
const INK = 'rgba(48,40,34,0.82)';
const SOFT = 'rgba(48,40,34,0.42)';

// A shape is a list of points: rounded through them all, or kept sharp, open or shut.
const shut = (points) => Object.assign(points, { shut: true });
const sharp = (points) => Object.assign(points, { sharp: true, shut: true });
const open = (points) => Object.assign(points, { sharp: true });
const ring = (x, y, r, ry = r, turn = 0, a0 = 0, a1 = TAU) => {
  const whole = Math.abs(a1 - a0) > 6.28;
  const count = whole ? 20 : 14;
  const points = Array.from({ length: count + (whole ? 0 : 1) }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / count;
    const [px, py] = [Math.cos(a) * r, Math.sin(a) * ry];
    return [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn)];
  });
  return whole ? shut(points) : points;
};

function easel(pen, x, y, s, h) {
  const px = ([u, v], o = 0) => [x + u * s + o, y + v * s + o * 0.6];
  const trace = (q, o = 0) => {
    const n = q.length;
    const at = (i) => px(q.shut ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))], o);
    pen.moveTo(...at(0));
    for (let i = 0; i < (q.shut ? n : n - 1); i += 1) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      if (q.sharp) pen.lineTo(...c);
      else pen.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c);
    }
    if (q.shut) pen.closePath();
  };
  // One line, gone over twice.
  const draw = (q, w = 1.6, ink = INK) => {
    pen.strokeStyle = ink;
    pen.lineCap = pen.lineJoin = 'round';
    for (const [o, k] of [[0, 1], [0.55, 0.45]]) {
      pen.lineWidth = w * k;
      pen.beginPath();
      trace(q, o);
      pen.stroke();
    }
  };
  const fill = (q, ink = INK) => { pen.fillStyle = ink; pen.beginPath(); trace(q); pen.fill(); };
  const within = (q, work) => { pen.save(); pen.beginPath(); trace(q); pen.clip(); work(); pen.restore(); };
  // What lies behind the shapes: they are left out of it.
  const behind = (shapes, work) => {
    pen.save();
    for (const q of shapes) {
      pen.beginPath();
      pen.rect(x - s, y - s, 2 * s, 2 * s);
      trace(q);
      pen.clip('evenodd');
    }
    work();
    pen.restore();
  };
  // Slanted strokes laid side by side within a shape.
  const tone = (q, gap = 0.024, lean = 0.6, w = 0.8, ink = SOFT) => within(q, () => {
    const us = q.map((p) => p[0]);
    const vs = q.map((p) => p[1]);
    const [l, r, t, b] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const run = (b - t) * lean;
    pen.strokeStyle = ink;
    pen.lineWidth = w;
    pen.beginPath();
    for (let k = 0, u = l - Math.max(0, run); u < r + Math.max(0, -run); u += gap, k += 1) {
      pen.moveTo(...px([u + Math.sin(k * 7) * gap * 0.2, b]));
      pen.lineTo(...px([u + run + Math.sin(k * 5) * gap * 0.25, t]));
    }
    pen.stroke();
  });
  const say = (words, u, v, size, turn = 0) => h.write(words, x + u * s, y + v * s, size * s, { turn });
  return { draw, fill, within, behind, tone, say };
}

// One chess man, turned: half its outline, foot to top, over its height.
const MEN = {
  pawn: [[0.31, 0], [0.32, 0.09], [0.2, 0.18], [0.12, 0.34], [0.1, 0.5], [0.2, 0.56], [0.13, 0.62], [0.21, 0.76], [0.17, 0.92], [0, 1]],
  rook: [[0.28, 0], [0.28, 0.1], [0.17, 0.2], [0.14, 0.64], [0.23, 0.72], [0.23, 1], [0, 1]],
  bishop: [[0.25, 0], [0.25, 0.08], [0.13, 0.18], [0.08, 0.52], [0.18, 0.57], [0.09, 0.62], [0.16, 0.75], [0.1, 0.88], [0.03, 0.93], [0.045, 0.98], [0, 1.02]],
  queen: [[0.24, 0], [0.24, 0.08], [0.13, 0.17], [0.08, 0.56], [0.17, 0.6], [0.09, 0.66], [0.2, 0.93], [0.12, 0.88], [0.08, 0.96], [0.045, 0.9], [0.04, 1], [0, 1.03]],
  king: [[0.24, 0], [0.24, 0.08], [0.13, 0.17], [0.09, 0.56], [0.17, 0.61], [0.1, 0.66], [0.17, 0.82], [0.12, 0.88], [0, 0.9]],
};
const KNIGHT = [[-0.28, 0], [-0.28, 0.1], [-0.16, 0.2], [-0.05, 0.45], [-0.3, 0.46], [-0.34, 0.6], [-0.14, 0.86], [-0.1, 1], [0, 0.9], [0.17, 0.74], [0.24, 0.45], [0.18, 0.2], [0.28, 0.1], [0.28, 0]];
const man = (kind, u, v, tall) => {
  const half = MEN[kind];
  const all = kind === 'knight' ? KNIGHT : [...half.map(([a, b]) => [-a, b]), ...half.slice(0, -1).reverse()];
  return (kind === 'rook' || kind === 'queen' ? sharp : shut)(all.map(([a, b]) => [u + a * tall, v - b * tall]));
};

export const DRAWN2 = {
  chess(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const on = (i, j) => [-0.435 + 0.077 * i + 0.032 * j, 0.12 + 0.029 * i - 0.041 * j];
    const at = (a, b) => on(a, b);
    const men = [['rook', 0.5, 7.5, 0.17, 1], ['king', 3.6, 7.5, 0.24, 1], ['bishop', 5.6, 7.5, 0.21, 1], ['rook', 7.5, 7.5, 0.17, 1], ['pawn', 6.5, 5.6, 0.14, 1], ['queen', 3, 5, 0.22, 1], ['pawn', 0.5, 2.5, 0.15], ['knight', 5.4, 2.5, 0.23], ['bishop', 1.5, 0.6, 0.21], ['king', 3.5, 0.6, 0.26], ['pawn', 5.5, 0.6, 0.15], ['rook', 7.4, 0.6, 0.19]].map(([k, i, j, tall, dark]) => ({ k, dark, tall, foot: at(i, j), q: man(k, ...at(i, j), tall) }));
    const shapes = men.map((m) => m.q);
    const top = sharp([on(-0.5, -0.5), on(8.5, -0.5), on(8.5, 8.5), on(-0.5, 8.5)]);
    const low = ([u, v]) => [u, v + 0.085];
    behind(shapes, () => {
      draw(top);
      draw(sharp([on(0, 0), on(8, 0), on(8, 8), on(0, 8)]), 0.8);
      for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) if ((i + j) % 2 === 0) tone(sharp([on(i, j), on(i + 1, j), on(i + 1, j + 1), on(i, j + 1)]), 0.0095, 0.8, 1.1);
      for (let k = 0; k < 9; k += 1) { const a = k / 9; const b = a + 0.055; const hop = (t) => [on(5.4, 2.5)[0] * (1 - t) + on(4.4, 6)[0] * t, on(5.4, 2.5)[1] * (1 - t) + on(4.4, 6)[1] * t]; draw(open([hop(a), hop(b)]), 1.6); }
    });
    draw(open([on(-0.5, -0.5), low(on(-0.5, -0.5)), low(on(8.5, -0.5)), low(on(8.5, 8.5)), on(8.5, 8.5)]));
    draw(open([on(8.5, -0.5), low(on(8.5, -0.5))]));
    tone(sharp([on(8.5, -0.5), low(on(8.5, -0.5)), low(on(8.5, 8.5)), on(8.5, 8.5)]), 0.014, 0.5, 1);
    men.forEach((m, i) => behind(shapes.slice(i + 1), () => {
      draw(m.q, 1.3);
      tone(m.q, m.dark ? 0.009 : 0.03, 0.5, m.dark ? 1.2 : 0.7, m.dark ? INK : SOFT);
      const [u, v] = m.foot;
      if (m.k === 'king') { draw(open([[u, v - m.tall * 0.9], [u, v - m.tall * 1.12]]), 1.3); draw(open([[u - 0.014, v - m.tall * 1.02], [u + 0.014, v - m.tall * 1.02]]), 1.3); }
      if (m.k === 'knight') fill(ring(u - m.tall * 0.08, v - m.tall * 0.7, 0.006));
    }));
    say('your move', -0.275, 0.415, 0.088, 0.36);
    draw(sharp([[-0.17, 0.268], [-0.125, 0.285], [-0.125, 0.328], [-0.17, 0.311]]), 1.2);
    fill(ring(-0.147, 0.294, 0.007, 0.011));
    draw(open([[-0.45, 0.143], [-0.45, 0.226]]), 1);
    draw(open([[0.165, 0.375], [0.165, 0.458]]), 1);
  },

  cybermat(pen, x, y, s, h) {
    const { draw, fill, within, behind, tone, say } = easel(pen, x, y, s, h);
    const head = ring(-0.2, 0.12, 0.215, 0.18, 0.1);
    const plates = Array.from({ length: 7 }, (_, k) => {
      const u = (k + 1) / 7;
      return ring(-0.2 + 0.56 * u, 0.1 - 0.23 * u, 0.12 - 0.07 * u, 0.215 * (1 - 0.72 * u * u), -0.36);
    });
    const shapes = [head, ...plates];
    draw(head, 1.8);
    plates.forEach((q, k) => behind(shapes.slice(0, k + 1), () => {
      draw(q, 1.5);
      const u = (k + 1) / 7;
      const [cu, cv, r] = [-0.2 + 0.56 * u, 0.1 - 0.23 * u, 0.215 * (1 - 0.72 * u * u)];
      within(q, () => {
        tone(ring(cu + 0.05, cv + r * 0.75, 0.2, r * 0.62, -0.36), 0.013, 0.5, 1);
        const edge = 0.12 - 0.07 * u;
        draw(ring(cu - 0.022, cv, edge, r, -0.36), 0.7, SOFT);
        for (const a of [-1.25, -0.75, -0.25, 0.3]) fill(ring(cu + 0.004 + Math.cos(a) * edge * 0.82, cv + Math.sin(a) * r * 0.84 - Math.cos(a) * edge * 0.3, 0.0075 - 0.003 * u));
      });
    }));
    within(head, () => { behind([ring(-0.235, 0.08, 0.215, 0.175, 0.1)], () => tone(head, 0.013, 0.6, 1)); });
    behind([ring(-0.29, 0.1, 0.075), ring(-0.08, 0.1, 0.078)], () => { draw([[-0.36, 0.0], [-0.2, -0.025], [-0.04, 0.01]], 0.8); for (const u of [-0.3, -0.25, -0.2, -0.15, -0.1]) fill(ring(u, -0.028 + (u + 0.2) ** 2 * 2, 0.0065)); });
    for (const [u, w] of [[-0.29, 0.072], [-0.08, 0.075]]) {
      draw(ring(u, 0.1, w, w * 1.05), 1.5);
      fill(ring(u - 0.006, 0.108, w * 0.62));
      pen.fillStyle = 'rgba(250,244,228,0.95)';
      pen.beginPath();
      pen.arc(x + (u - 0.026) * s, y + 0.082 * s, 0.017 * s, 0, TAU);
      pen.fill();
    }
    draw([[-0.29, 0.215], [-0.2, 0.238], [-0.1, 0.215]], 1.4);
    for (let k = 0; k < 4; k += 1) draw(open([[-0.26 + k * 0.036, 0.226], [-0.245 + k * 0.036, 0.25], [-0.23 + k * 0.036, 0.23]]), 1);
    for (const [a, b, c] of [[[-0.26, -0.03], [-0.3, -0.16], [-0.41, -0.21]], [[-0.13, -0.04], [-0.12, -0.18], [-0.03, -0.27]]]) { draw([a, b, c], 1.3); fill(ring(...c, 0.016)); }
    for (const [u, v] of [[-0.3, 0.285], [-0.1, 0.295], [0.06, 0.262], [0.17, 0.185]]) { draw(open([[u, v - 0.01], [u - 0.012, v + 0.03]]), 1.6); draw(open([[u + 0.012, v - 0.01], [u + 0.012, v + 0.034]]), 1.6); draw(open([[u + 0.025, v - 0.01], [u + 0.036, v + 0.028]]), 1.6); }
    for (const [u, v] of [[0.4, -0.035], [0.35, 0.045], [0.29, 0.13]]) draw([[u, v], [u + 0.045, v - 0.024], [u + 0.09, v - 0.036]], 1.2);
    say('skitter!', 0.22, 0.36, 0.09, -0.1);
  },

  daffodil(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const [cu, cv] = [0.02, -0.26];
    const petal = (a, long = 0.225) => shut([[0, 0], [0.4, 0.3], [0.75, 0.3], [1, 0], [0.75, -0.3], [0.4, -0.3]].map(([p, q]) => [cu + (Math.cos(a) * p - Math.sin(a) * q) * long, cv + (Math.sin(a) * p + Math.cos(a) * q) * long]));
    const petals = [-1.5, 0.6, 2.7, -0.5, 1.6, -2.6].map((a) => [a, petal(a)]);
    const frill = shut(Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU; const r = 1 + (i % 2 ? 0.1 : -0.06); return [-0.08 + Math.cos(a) * 0.075 * r, -0.21 + Math.sin(a) * 0.088 * r]; }));
    const cone = shut([[-0.05, -0.3], [0.03, -0.32], [0.075, -0.27], [0.05, -0.2], [-0.05, -0.12], [-0.12, -0.2]]);
    const vase = shut([[0.0, 0.1], [-0.02, 0.17], [-0.09, 0.27], [-0.115, 0.36], [-0.09, 0.44], [0.04, 0.465], [0.17, 0.44], [0.195, 0.36], [0.17, 0.27], [0.1, 0.17], [0.08, 0.1]]);
    const flower = [frill, cone, ...petals.map((p) => p[1])];
    draw(frill, 1.6);
    draw(ring(-0.08, -0.21, 0.042, 0.052), 0.9);
    tone(ring(-0.08, -0.21, 0.042, 0.052), 0.008, 0.5, 1.3);
    for (let k = 0; k < 11; k += 1) { const a = (k / 11) * TAU; draw(open([[-0.08 + Math.cos(a) * 0.05, -0.21 + Math.sin(a) * 0.06], [-0.08 + Math.cos(a) * 0.066, -0.21 + Math.sin(a) * 0.078]]), 0.8); }
    behind([frill], () => { draw(cone, 1.4); tone(cone, 0.012, -0.5, 1.1); });
    petals.forEach(([a, q], i) => behind([frill, cone, ...petals.slice(0, i).map((p) => p[1])], () => {
      draw(q, 1.5);
      draw(open([[cu, cv], [cu + Math.cos(a) * 0.16, cv + Math.sin(a) * 0.16]]), 0.7, SOFT);
      if (i > 2) tone(q, 0.02, 0.7);
    }));
    const label = sharp([[-0.075, 0.31], [0.055, 0.325], [0.045, 0.415], [-0.08, 0.395]]);
    behind([...flower, label], () => {
      draw([[0.03, -0.2], [0.055, 0], [0.045, 0.2], [0.04, 0.38]], 1.5);
      draw([[0.05, -0.2], [0.075, 0], [0.062, 0.2], [0.056, 0.38]], 1.2);
    });
    const leaf = shut([[0.065, 0.12], [0.11, -0.03], [0.2, -0.14], [0.31, -0.19], [0.25, -0.07], [0.15, 0.03]]);
    const leaf2 = shut([[0.02, 0.12], [-0.03, 0.0], [-0.1, -0.08], [-0.16, -0.1], [-0.12, 0.0], [-0.04, 0.08]]);
    for (const q of [leaf, leaf2]) behind(flower, () => { draw(q, 1.4); tone(q, 0.02, 0.4); });
    draw(ring(0.04, 0.1, 0.065, 0.02), 1.4);
    draw(open(vase.slice(0, 11)), 0.01);
    draw(vase.slice(0, 11), 1.6);
    behind([label], () => { for (let k = 0; k < 9; k += 1) draw(ring(-0.05 + (k % 5) * 0.045, 0.43 - Math.floor(k / 5) * 0.035, 0.022, 0.018), 0.9); });
    draw(label, 1.2);
    say('49p', -0.015, 0.381, 0.055, 0.13);
    tone(shut([[0.12, 0.22], [0.19, 0.34], [0.17, 0.44], [0.11, 0.45], [0.14, 0.35]]), 0.014, 0.6);
    for (const [u, v, r] of [[-0.25, -0.2, 0.026], [-0.31, -0.29, 0.018], [-0.34, -0.15, 0.022], [-0.24, -0.1, 0.014], [-0.42, -0.22, 0.02], [-0.4, -0.08, 0.013]]) { draw(open([[u - r, v], [u + r, v]]), 1); draw(open([[u, v - r], [u, v + r]]), 1); }
    say('puff!', -0.31, 0.02, 0.085, -0.12);
  },

  detector(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const board = sharp([[-0.38, 0.09], [0.36, 0.09], [0.45, 0.3], [-0.47, 0.3]]);
    const card = sharp([[-0.33, -0.37], [-0.07, -0.4], [-0.05, -0.2], [-0.31, -0.17]]);
    const deck = sharp([[-0.34, -0.13], [-0.03, -0.13], [0.0, 0.08], [-0.37, 0.08]]);
    const deckside = sharp([[-0.37, 0.08], [0.0, 0.08], [0.0, 0.15], [-0.37, 0.15]]);
    const bell = shut([[-0.36, 0.25], [-0.34, 0.17], [-0.26, 0.13], [-0.18, 0.17], [-0.16, 0.25], [-0.26, 0.275]]);
    const mouth = ring(0.25, -0.2, 0.15, 0.125, -0.25);
    const egg = ring(0.25, -0.24, 0.075, 0.1, 0.15);
    const pipe = shut([[0.13, -0.12], [0.2, -0.01], [0.215, 0.05], [0.265, 0.05], [0.27, -0.02], [0.37, -0.15]]);
    const strip = sharp([[-0.08, 0.2], [0.27, 0.2], [0.3, 0.27], [-0.09, 0.27]]);
    const spool = sharp([[0.27, 0.13], [0.39, 0.13], [0.41, 0.28], [0.28, 0.28]]);
    behind([deck, deckside, bell, strip, spool, pipe, ring(0.24, 0.13, 0.08, 0.03)], () => { draw(board); draw([[-0.12, 0.185], [0.05, 0.18], [0.2, 0.19], [0.4, 0.18]], 0.7, SOFT); draw([[-0.44, 0.283], [-0.2, 0.288], [0.05, 0.281], [0.43, 0.287]], 0.7, SOFT); });
    draw(sharp([[-0.47, 0.3], [0.45, 0.3], [0.45, 0.35], [-0.47, 0.35]]), 1.5);
    tone(sharp([[-0.47, 0.3], [0.45, 0.3], [0.45, 0.35], [-0.47, 0.35]]), 0.016, 1);
    behind([deck], () => { draw(card, 1.4); draw([[-0.31, -0.25], [-0.25, -0.265], [-0.19, -0.25], [-0.12, -0.27], [-0.07, -0.26]], 0.9); draw(ring(-0.13, -0.3, 0.03, 0.03, 0, Math.PI, TAU), 1); draw(open([[-0.19, -0.18], [-0.19, -0.12]]), 1.5); });
    draw(deck);
    for (const u of [-0.265, -0.105]) { draw(ring(u, -0.045, 0.072, 0.055), 1.3); fill(ring(u, -0.045, 0.009)); for (let k = 0; k < 3; k += 1) tone(ring(u + Math.cos(k * 2.09 + u * 9) * 0.041, -0.045 + Math.sin(k * 2.09 + u * 9) * 0.031, 0.018, 0.015), 0.006, 0.6, 1.1); }
    behind([bell], () => { draw(deckside); tone(deckside, 0.016, 0.7); for (let k = 0; k < 5; k += 1) draw(sharp([[-0.31 + k * 0.05, 0.035], [-0.275 + k * 0.05, 0.035], [-0.275 + k * 0.05, 0.062], [-0.31 + k * 0.05, 0.062]]), 1); });
    draw(bell, 1.5);
    draw(ring(-0.26, 0.128, 0.014), 1.2);
    tone(shut([[-0.24, 0.15], [-0.17, 0.18], [-0.17, 0.25], [-0.25, 0.265]]), 0.012, 0.5);
    draw(open([[-0.16, 0.24], [-0.11, 0.225]]), 1.6);
    draw(egg, 1.5);
    tone(ring(0.29, -0.2, 0.05, 0.07, 0.15), 0.016, 0.5);
    behind([egg], () => { draw(mouth, 1.7); draw(ring(0.25, -0.2, 0.135, 0.11, -0.25), 0.8); });
    behind([mouth, egg], () => { draw(pipe, 1.5); tone(pipe, 0.015, -0.4); });
    draw(open([[0.24, 0.05], [0.24, 0.12]]), 2);
    behind([spool], () => draw(ring(0.24, 0.13, 0.075, 0.027), 1.4));
    behind([deck, card], () => { draw([[0.055, 0.12], [0.04, 0], [0.045, -0.15]], 1.8); draw(ring(0.055, 0.125, 0.035, 0.013), 1.2); draw(ring(0.045, -0.2, 0.035, 0.05), 1.4); draw(open([[0.034, -0.16], [0.036, -0.2], [0.045, -0.185], [0.054, -0.2], [0.056, -0.16]]), 0.9); for (const a of [-2.6, -2, -1.4, -0.8]) draw(open([[0.045 + Math.cos(a) * 0.055, -0.2 + Math.sin(a) * 0.07], [0.045 + Math.cos(a) * 0.075, -0.2 + Math.sin(a) * 0.095]]), 1); });
    draw(strip, 1.3);
    say('getting warmer', 0.095, 0.252, 0.052, 0);
    draw(spool, 1.5);
    draw(ring(0.338, 0.2, 0.022), 1.3);
    draw(open([[0.4, 0.17], [0.425, 0.17], [0.44, 0.05]]), 1.8);
    draw(shut([[0.425, 0.045], [0.44, 0.026], [0.475, 0.022], [0.497, 0.036], [0.495, 0.056], [0.46, 0.062], [0.43, 0.058]]), 1.3);
    draw(ring(0.44, 0.05, 0.055, 0.055, 0, -2.3, -0.9), 1);
    behind([bell, spool, strip], () => draw(Array.from({ length: 25 }, (_, k) => [0.02 + k * 0.0055, 0.16 + (k % 2 ? 0.011 : -0.011)]), 0.9));
    for (const [a, b] of [[-0.42, 0.17], [-0.43, 0.215]]) draw([[a, b], [a - 0.02, b - 0.02], [a - 0.045, b - 0.022]], 1.1);
    say('ding!', -0.36, 0.44, 0.09, -0.08);
  },

  doorkey(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const turn = (points) => { const c = Math.cos(-0.42); const n = Math.sin(-0.42); const q = points.map(([u, v]) => [u * c - v * n - 0.02, u * n + v * c - 0.02]); return Object.assign(q, { shut: points.shut, sharp: points.sharp }); };
    const bow = turn(ring(0.13, 0, 0.17, 0.125));
    const hole = turn(ring(0.25, 0, 0.024));
    const blade = turn(sharp([[0.02, -0.05], [-0.4, -0.05], [-0.45, -0.005], [-0.415, 0.035], [-0.375, 0.012], [-0.335, 0.045], [-0.29, 0.005], [-0.25, 0.035], [-0.21, 0.02], [-0.17, 0.05], [-0.13, 0.012], [-0.08, 0.055], [0.02, 0.055]]));
    draw(bow, 1.8);
    draw(turn(ring(0.13, 0, 0.145, 0.102)), 0.8);
    draw(hole, 1.4);
    draw(turn(ring(0.1, 0, 0.07)), 1.2);
    draw(turn(ring(0.085, -0.012, 0.03)), 1);
    draw(turn(ring(0.13, 0.03, 0.017)), 1);
    fill(turn(ring(0.12, -0.03, 0.009)));
    behind([bow], () => {
      draw(blade, 1.7);
      draw(turn(open([[0.02, -0.022], [-0.41, -0.022]])), 1);
      draw(turn(open([[0.02, -0.01], [-0.42, -0.01]])), 0.8);
      tone(turn(sharp([[0.02, -0.01], [-0.42, -0.01], [-0.42, 0.06], [0.02, 0.06]])), 0.018, 0.4, 0.01);
    });
    behind([turn(ring(0.12, -0.02, 0.15, 0.1))], () => tone(bow, 0.013, 0.5, 1));
    const way = (u) => { const a = -1.75 + u * 7.4; const k = 1 - 0.3 * u; return [0.3 + Math.cos(a) * 0.14 * k - 0.045 * (1 - u) ** 4, 0.1 + Math.sin(a) * 0.17 * k - 0.065 * (1 - u) ** 6 + 0.07 * u]; };
    for (let k = 0; k < 38; k += 1) {
      const [a, b] = [way(k / 38), way((k + 1) / 38)];
      draw(ring((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.019, k % 2 ? 0.005 : 0.0115, Math.atan2(b[1] - a[1], b[0] - a[0])), 1);
    }
    for (const a of [2.2, 2.75, 3.3]) draw(open([[-0.43 + Math.cos(a) * 0.03 + 0.02, 0.17 + Math.sin(a) * 0.04], [-0.43 + Math.cos(a) * 0.06 + 0.02, 0.17 + Math.sin(a) * 0.1]]), 1.1);
    say('warm again', -0.16, 0.36, 0.09, -0.08);
  },

  fatling(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const one = (cu, cv, k, up, front = []) => {
      const go = (q) => Object.assign(q.map(([u, v]) => [cu + u * k, cv + v * k]), { shut: q.shut, sharp: q.sharp });
      const body = go(shut([[0, -0.4], [-0.1, -0.375], [-0.175, -0.27], [-0.225, -0.1], [-0.265, 0.08], [-0.27, 0.22], [-0.18, 0.325], [0, 0.355], [0.18, 0.325], [0.27, 0.22], [0.265, 0.08], [0.225, -0.1], [0.175, -0.27], [0.1, -0.375]]));
      const feet = [ring(-0.12, 0.33, 0.08, 0.042, 0.1), ring(0.12, 0.34, 0.08, 0.042, -0.1)].map(go);
      const left = go(shut([[-0.21, -0.06], [-0.27, 0.0], [-0.31, 0.12], [-0.275, 0.17], [-0.225, 0.14]]));
      const right = go(up ? shut([[0.2, -0.08], [0.28, -0.2], [0.35, -0.27], [0.395, -0.24], [0.36, -0.12], [0.24, 0.03]]) : shut([[0.21, -0.06], [0.27, 0.0], [0.31, 0.12], [0.275, 0.17], [0.225, 0.14]]));
      behind(front, () => {
        draw(body, 1.8);
        behind([body], () => { feet.forEach((q) => draw(q, 1.5)); draw(left, 1.5); draw(right, 1.5); tone(left, 0.018 , 0.5); });
        behind([go(ring(-0.06, -0.08, 0.25, 0.4))], () => tone(body, 0.02, 0.6));
        behind([go(ring(-0.08, -0.1, 0.27, 0.42))], () => tone(body, 0.02, -0.6));
        for (const u of [-0.09, 0.06]) { fill(go(ring(u, -0.14, 0.026, 0.034))); }
        pen.fillStyle = 'rgba(250,244,228,0.95)';
        for (const u of [-0.098, 0.052]) { pen.beginPath(); pen.arc(x + (cu + u * k) * s, y + (cv - 0.153 * k) * s, 0.009 * k * s, 0, TAU); pen.fill(); }
        draw(go([[-0.1, -0.05], [-0.06, -0.015], [-0.015, -0.005], [0.03, -0.015], [0.07, -0.05]]), 1.7);
        draw(go(open([[-0.025, -0.005], [-0.022, 0.022], [0.003, 0.022], [0.006, -0.005]])), 1.1);
      });
      return body;
    };
    one(-0.14, 0.03, 0.98, true);
    one(0.33, 0.25, 0.42, false);
    for (const [r, w] of [[0.07, 1.2], [0.11, 1]]) draw(ring(0.22, -0.22, r, r, 0, -1.3, 0.1), w);
    say('plop!', 0.35, 0.03, 0.095, -0.1);
    tone(ring(-0.08, 0.43, 0.3, 0.025), 0.018, 1.5);
  },

  fez(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    pen.save();
    pen.translate(x, y);
    pen.rotate(0.13);
    pen.translate(-x, -y);
    const top = ring(0, -0.24, 0.225, 0.075);
    const wall = shut([[-0.225, -0.24], [-0.25, -0.02], [-0.29, 0.22], [-0.2, 0.29], [0, 0.32], [0.2, 0.29], [0.29, 0.22], [0.25, -0.02], [0.225, -0.24], [0.13, -0.18], [0, -0.165], [-0.13, -0.18]]);
    const cord = [[0, -0.25], [0.08, -0.262], [0.16, -0.215], [0.185, -0.13], [0.19, -0.05]];
    const knob = ring(0.19, -0.025, 0.026, 0.034);
    const skirt = sharp([[0.17, 0.005], [0.21, 0.005], [0.24, 0.17], [0.215, 0.18], [0.19, 0.175], [0.165, 0.18], [0.145, 0.165]]);
    const patch = sharp([[-0.13, 0.03], [-0.02, 0.05], [-0.03, 0.16], [-0.145, 0.14]]);
    behind([knob, skirt], () => {
      draw(top, 1.7);
      draw(open([[-0.225, -0.24], [-0.29, 0.22]]), 1.8);
      draw(open([[0.225, -0.24], [0.29, 0.22]]), 1.8);
      draw(ring(0, 0.22, 0.29, 0.1, 0, 0, Math.PI), 1.8);
      for (let k = 0; k < 17; k += 1) { const a = 0.12 + (k / 17) * 2.95; draw(ring(0, 0.185, 0.285, 0.098, 0, a, a + 0.09), 1.1); }
      behind([patch], () => { tone(wall, 0.024, 0.35, 0.9); behind([ring(-0.14, 0, 0.3, 0.5)], () => tone(wall, 0.014, -0.35, 1.1)); });
      draw(patch, 1.4);
      for (let k = 0; k < 4; k += 1) { draw(open([[-0.115 + k * 0.026, 0.02 + k * 0.004], [-0.118 + k * 0.026, 0.048 + k * 0.004]]), 1); draw(open([[-0.13 + k * 0.026, 0.13 + k * 0.004], [-0.133 + k * 0.026, 0.158 + k * 0.004]]), 1); }
      tone(patch, 0.03, 0, 0.8);
    });
    fill(ring(0.05, -0.05, 0.02, 0.022));
    draw(ring(0.05, -0.05, 0.029, 0.031), 0.9);
    for (const u of [0.035, 0.065]) draw([[u, -0.085], [u - 0.018, -0.115], [u + 0.012, -0.14]], 0.9);
    fill(ring(0, -0.25, 0.02, 0.013));
    draw(cord, 2.4);
    fill(knob);
    draw(skirt, 1.1);
    tone(skirt, 0.009, -0.15, 1.3, INK);
    pen.restore();
    draw(ring(0, 0.1, 0.42, 0.42, 0, -0.95, -0.55), 1.2);
    draw(ring(0, 0.1, 0.46, 0.46, 0, -0.85, -0.6), 1);
    draw(ring(0, 0.0, 0.4, 0.4, 0, 2.7, 3.05), 1.2);
    say('good evening', -0.02, 0.45, 0.09, -0.03);
  },

  gallifreybox(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const rim = ring(-0.03, 0.13, 0.33, 0.105);
    const lid = ring(-0.03, -0.2, 0.27, 0.225);
    const dome = shut([[-0.21, 0.13], [-0.2, 0.02], [-0.13, -0.06], [-0.03, -0.09], [0.07, -0.06], [0.14, 0.02], [0.15, 0.13], [0.06, 0.165], [-0.03, 0.175], [-0.12, 0.165]]);
    draw(dome, 1.2);
    const tower = (u, w, t) => sharp([[u - w, 0.12], [u - w * 0.8, t + 0.035], [u - w * 1.25, t + 0.02], [u - w * 0.4, t - 0.005], [u, t - 0.045], [u + w * 0.4, t - 0.005], [u + w * 1.25, t + 0.02], [u + w * 0.8, t + 0.035], [u + w, 0.12]]);
    const city = [[-0.03, 0.022, -0.02], [-0.085, 0.018, 0.03], [0.022, 0.018, 0.02], [-0.13, 0.014, 0.07], [0.07, 0.015, 0.06]].map((p) => tower(...p));
    city.forEach((q, i) => behind(city.slice(0, i), () => { draw(q, 1.2); tone(q, 0.011, 0.5, 1); }));
    draw([[-0.2, 0.12], [-0.12, 0.105], [-0.03, 0.125], [0.06, 0.108], [0.14, 0.12]], 1.2);
    for (let k = 0; k < 13; k += 1) draw(open([[-0.17 + k * 0.024, 0.145], [-0.164 + k * 0.024 , 0.125]]), 0.9);
    draw([[-0.165, 0.03], [-0.13, -0.025], [-0.09, -0.05]], 1);
    behind([dome], () => {
      draw(lid, 1.8);
      draw(ring(-0.03, -0.2, 0.235, 0.195), 1);
      draw(ring(-0.03, -0.2, 0.09, 0.075), 1.1);
      draw(ring(-0.03, -0.2, 0.15, 0.125), 0.8);
      for (let k = 0; k < 7; k += 1) { const a = k * 0.898 - 0.4; draw(ring(-0.03 + Math.cos(a) * 0.165, -0.2 + Math.sin(a) * 0.137, k % 2 ? 0.036 : 0.024, k % 2 ? 0.03 : 0.02), 1); }
      behind([ring(-0.05, -0.215, 0.255, 0.21)], () => tone(lid, 0.012, 0.6, 1.1));
      draw(rim, 1.6);
      draw(ring(-0.03, 0.13, 0.29, 0.088), 0.9);
    });
    const wall = shut([...ring(-0.03, 0.15, 0.33, 0.105, 0, 0, Math.PI), ...ring(-0.03, 0.31, 0.33, 0.105, 0, Math.PI, 0)]);
    draw(open([[-0.36, 0.13], [-0.36, 0.31]]), 1.7);
    draw(open([[0.3, 0.13], [0.3, 0.31]]), 1.7);
    draw(ring(-0.03, 0.155, 0.33, 0.105, 0, 0, Math.PI), 1);
    draw(ring(-0.03, 0.285, 0.33, 0.105, 0, 0, Math.PI), 1);
    draw(ring(-0.03, 0.325, 0.345, 0.11, 0, 0, Math.PI), 1.8);
    for (let k = 1; k < 10; k += 1) { const a = (k / 10) * Math.PI; fill(ring(-0.03 + Math.cos(a) * 0.335, 0.306 + Math.sin(a) * 0.105, 0.0095)); }
    tone(wall, 0.022, 0.25, 0.9);
    behind([ring(-0.13, 0.25, 0.32, 0.3)], () => tone(wall, 0.013, -0.3, 1.1));
    draw(open([[0.3, 0.21], [0.37, 0.205]]), 2);
    draw(ring(0.4, 0.175, 0.026, 0.033), 1.5);
    draw(ring(0.4, 0.235, 0.026, 0.033), 1.5);
    for (const [u, v, k] of [[0.3, -0.12, 1], [0.4, -0.24, 0.85]]) { fill(ring(u, v, 0.024 * k, 0.017 * k, -0.4)); draw(open([[u + 0.021 * k, v - 0.005], [u + 0.021 * k, v - 0.11 * k], [u + 0.06 * k, v - 0.075 * k]]), 1.5); }
    say('home', 0.38, 0.02, 0.09, -0.12);
  },

  gravityglobe(pen, x, y, s, h) {
    const { draw, fill, behind, tone, say } = easel(pen, x, y, s, h);
    const [cv, r] = [-0.12, 0.235];
    const ball = ring(0, cv, r);
    const cap = shut([[-0.07, cv - 0.215], [-0.03, cv - 0.25], [0.03, cv - 0.25], [0.07, cv - 0.215], [0, cv - 0.195]]);
    const band = shut([...ring(0, cv + 0.015, 0.24, 0.07, 0, Math.PI, 0), ...ring(0, cv + 0.075, 0.236, 0.07, 0, 0, Math.PI)]);
    const sun = ring(0, cv - 0.02, 0.062);
    draw(cap, 1.4);
    draw(ring(0, cv - 0.285, 0.034), 1.6);
    draw(band, 1.4);
    behind([cap, band], () => {
      draw(ball, 1.8);
      for (const k of [0.4, 0.8]) draw(ring(0, cv, r * k, r), 1.4);
      behind([sun], () => { draw(ring(0, cv - 0.02, r * 0.99, 0.06, 0, Math.PI, TAU), 0.8, SOFT); });
      draw(sun, 1.4);
      tone(sun, 0.012, 0.6, 1);
      for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; draw(open([[Math.cos(a) * 0.08, cv - 0.02 + Math.sin(a) * 0.08], [Math.cos(a) * (k % 2 ? 0.105 : 0.125), cv - 0.02 + Math.sin(a) * (k % 2 ? 0.105 : 0.125)]]), 1); }
      behind([ring(-0.05, cv - 0.05, r * 1.02)], () => tone(ball, 0.014, 0.6, 1));
    });
    [...'GRAVITY GLOBE'].forEach((c, i) => { const a = Math.PI * 0.86 - (i / 12) * Math.PI * 0.72; say(c, Math.cos(a) * 0.236, cv + 0.062 + Math.sin(a) * 0.07, 0.042, Math.cos(a) * 0.3 * -1); });
    const cup = ring(0, 0.3, 0.13, 0.04);
    draw(cup, 1.6);
    draw(ring(0, 0.3, 0.1, 0.027), 0.9);
    tone(ring(0, 0.3, 0.1, 0.027), 0.01, 0.8, 1);
    draw([[-0.13, 0.3], [-0.1, 0.35], [-0.12, 0.39]], 1.5);
    draw([[0.13, 0.3], [0.1, 0.35], [0.12, 0.39]], 1.5);
    draw(ring(0, 0.39, 0.17, 0.05, 0, -0.5, Math.PI + 0.5), 1.5);
    draw(ring(0, 0.41, 0.17, 0.05, 0, 0, Math.PI), 1.6);
    tone(shut([[0.02, 0.35], [0.1, 0.35], [0.15, 0.39], [0.1, 0.43], [0.02, 0.44]]), 0.013, 0.5, 1);
    const seat = ring(0, 0.37, 0.12, 0.09);
    behind([cup, seat], () => { for (const [a, b] of [[0.225, 0.1], [0.205, 0.083]]) draw(ring(0.225, 0.22, a, b, -0.5), 1.4); });
    draw(ring(0.105, 0.335, 0.02), 1.4);
    for (const u of [-0.09, 0, 0.09]) draw(open([[u, 0.17 + Math.abs(u) * -0.2], [u, 0.235]]), 1);
    say('up you go', -0.3, 0.24, 0.085, -0.1);
  },
};
