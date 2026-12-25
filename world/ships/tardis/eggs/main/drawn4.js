// Pencil drawings of nine finds for the journal, each in a box s wide about (x, y).
// A drawing in parts of its box: go(points, closed, filled) runs a smooth line through them, -0.5 to 0.5.
function on(pen, x, y, s) {
  const lines = (weight = 1.6, ink = 0.82) => { pen.strokeStyle = 'rgba(48,40,34,' + ink + ')'; pen.lineWidth = weight; pen.lineCap = pen.lineJoin = 'round'; };
  const trace = (points, closed) => {
    const p = points.map(([u, v]) => [x + u * s, y + v * s]);
    const at = (k) => (closed ? p[(k + p.length) % p.length] : p[Math.min(p.length - 1, Math.max(0, k))]);
    pen.beginPath();
    pen.moveTo(...p[0]);
    for (let k = 0; k < p.length - (closed ? 0 : 1); k += 1) {
      const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      pen.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    if (closed) pen.closePath();
  };
  return {
    // Paper laid over what is behind, and its outline.
    go(points, { closed = false, weight = 1.6, ink = 0.82, cover = closed, tone = 0 } = {}) {
      trace(points, closed);
      if (cover) { pen.fillStyle = '#EFE6CF'; pen.fill(); }
      if (tone) { pen.fillStyle = 'rgba(48,40,34,' + tone + ')'; pen.fill(); }
      lines(weight, ink);
      pen.stroke();
    },
    // Corners kept: a straight-sided figure.
    flat(points, { closed = true, weight = 1.6, ink = 0.82, cover = closed, tone = 0 } = {}) {
      pen.beginPath();
      points.forEach(([u, v], k) => pen[k ? 'lineTo' : 'moveTo'](x + u * s, y + v * s));
      if (closed) pen.closePath();
      if (cover) { pen.fillStyle = '#EFE6CF'; pen.fill(); }
      if (tone) { pen.fillStyle = 'rgba(48,40,34,' + tone + ')'; pen.fill(); }
      lines(weight, ink);
      pen.stroke();
    },
    oval(u, v, a, b = a, { weight = 1.6, ink = 0.82, cover = false, tone = 0, turn = 0, from = 0, to = Math.PI * 2 } = {}) {
      pen.beginPath();
      pen.ellipse(x + u * s, y + v * s, a * s, b * s, turn, from, to);
      if (cover) { pen.fillStyle = '#EFE6CF'; pen.fill(); }
      if (tone) { pen.fillStyle = 'rgba(48,40,34,' + tone + ')'; pen.fill(); }
      lines(weight, ink);
      pen.stroke();
    },
    // Hatching between two lines of points.
    hatch(a, b, count, weight = 0.8) {
      lines(weight, 0.5);
      for (let k = 0; k < count; k += 1) {
        const t = k / (count - 1);
        pen.beginPath();
        pen.moveTo(x + (a[0][0] + (a[1][0] - a[0][0]) * t) * s, y + (a[0][1] + (a[1][1] - a[0][1]) * t) * s);
        pen.lineTo(x + (b[0][0] + (b[1][0] - b[0][0]) * t) * s, y + (b[0][1] + (b[1][1] - b[0][1]) * t) * s);
        pen.stroke();
      }
    },
    dot(u, v, r) { pen.fillStyle = 'rgba(48,40,34,0.85)'; pen.beginPath(); pen.arc(x + u * s, y + v * s, r * s, 0, Math.PI * 2); pen.fill(); },
  };
}
const around = (n, act) => { for (let k = 0; k < n; k += 1) act((k / n) * Math.PI * 2, k); };

export const DRAWN4 = {
  // The box: three sides seen, rings on its face, light in the outer one.
  pandorica(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.flat([[-0.32, -0.2], [0.14, -0.14], [0.14, 0.36], [-0.32, 0.26]]);
    d.flat([[-0.32, -0.2], [-0.02, -0.32], [0.38, -0.27], [0.14, -0.14]]);
    d.flat([[0.14, -0.14], [0.38, -0.27], [0.38, 0.17], [0.14, 0.36]], { tone: 0.1 });
    d.hatch([[0.17, -0.13], [0.36, -0.22]], [[0.17, 0.31], [0.36, 0.17]], 9);
    for (const [r, w] of [[0.185, 1.6], [0.155, 1], [0.105, 1.4], [0.05, 1.2]]) d.oval(-0.09, 0.075, r * 0.98, r * 1.08, { weight: w });
    around(20, (a) => d.flat([[-0.09 + Math.cos(a) * 0.155, 0.075 + Math.sin(a) * 0.168], [-0.09 + Math.cos(a) * 0.182, 0.075 + Math.sin(a) * 0.2]], { closed: false, weight: 0.9 }));
    around(3, (a) => d.oval(-0.09 + Math.cos(a + 0.6) * 0.078, 0.075 + Math.sin(a + 0.6) * 0.085, 0.016, 0.018, { weight: 0.9 }));
    d.oval(0.03, -0.235, 0.15, 0.045, { weight: 0.9, turn: 0.06 });
    for (const [u, v] of [[-0.32, -0.2], [0.14, -0.14], [0.14, 0.36], [-0.32, 0.26], [0.38, -0.27], [0.38, 0.17], [-0.02, -0.32]]) d.oval(u, v, 0.022, 0.022, { cover: true, weight: 1.2 });
    around(7, (a) => { const k = a - 2.9; d.flat([[-0.09 + Math.cos(k) * 0.3, 0.05 + Math.sin(k) * 0.3], [-0.09 + Math.cos(k) * 0.33, 0.05 + Math.sin(k) * 0.33]], { closed: false, weight: 0 }); });
    h.write('do not', x - s * 0.33, y - s * 0.34, s * 0.09, { turn: -0.12 });
  },
  // The wireless, its grille and dial, a wave going out from its aerial.
  poolradio(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.go([[-0.22, -0.13], [-0.18, -0.21], [-0.02, -0.225], [0.12, -0.21], [0.16, -0.13]], { weight: 3.4 });
    d.flat([[0.25, -0.12], [0.4, -0.42]], { closed: false, weight: 1.4 });
    d.dot(0.4, -0.42, 0.014);
    for (const r of [0.045, 0.08]) d.oval(0.4, -0.42, r, r, { weight: 0.9, from: 2.2, to: 5.0 });
    d.flat([[0.31, -0.13], [0.37, -0.17], [0.37, 0.2], [0.31, 0.25]], { tone: 0.14 });
    d.go([[-0.37, -0.12], [-0.34, -0.14], [0.28, -0.14], [0.31, -0.12], [0.31, 0.23], [0.28, 0.25], [-0.34, 0.25], [-0.37, 0.23]], { closed: true });
    d.flat([[-0.32, -0.08], [0.0, -0.08], [0.0, 0.19], [-0.32, 0.19]], { weight: 1.1 });
    d.hatch([[-0.31, -0.07], [-0.31, 0.18]], [[-0.01, -0.07], [-0.01, 0.18]], 11, 0.7);
    d.hatch([[-0.31, -0.07], [-0.01, -0.07]], [[-0.31, 0.18], [-0.01, 0.18]], 13, 0.5);
    d.oval(0.155, 0.02, 0.115, 0.115, { cover: true });
    d.oval(0.155, 0.02, 0.095, 0.095, { weight: 0.9 });
    around(14, (a) => d.flat([[0.155 + Math.cos(a) * 0.075, 0.02 + Math.sin(a) * 0.075], [0.155 + Math.cos(a) * 0.09, 0.02 + Math.sin(a) * 0.09]], { closed: false, weight: 0.9 }));
    d.flat([[0.155, 0.02], [0.205, -0.045]], { closed: false, weight: 1.8 });
    d.dot(0.155, 0.02, 0.013);
    for (const u of [0.09, 0.22]) d.oval(u, 0.185, 0.026, 0.026, { weight: 1.2 });
    d.flat([[-0.3, 0.25], [-0.28, 0.275], [-0.24, 0.275], [-0.22, 0.25]], { closed: false });
    d.flat([[0.18, 0.25], [0.2, 0.275], [0.24, 0.275], [0.26, 0.25]], { closed: false });
    h.write('Mars, light airs', x - s * 0.1, y + s * 0.4, s * 0.085);
  },
  // The egg on its nest, an eye at the crack.
  rexegg(pen, x, y, s) {
    const d = on(pen, x, y, s);
    d.flat([[-0.42, 0.24], [0.1, 0.42], [0.44, 0.22], [-0.04, 0.1]], { weight: 1.1 });
    d.hatch([[-0.3, 0.2], [0.02, 0.12]], [[0.17, 0.38], [0.38, 0.25]], 5, 0.7);
    d.hatch([[-0.36, 0.26], [0.04, 0.39]], [[-0.02, 0.12], [0.4, 0.23]], 5, 0.7);
    for (let k = 0; k < 6; k += 1) d.oval(0.0, 0.2 + 0.008 * k, 0.2 + 0.008 * k, 0.07, { weight: 0.9, turn: 0.05 * (k % 3 - 1) });
    d.go([[0, -0.3], [0.1, -0.24], [0.165, -0.08], [0.165, 0.08], [0.1, 0.21], [0, 0.245], [-0.1, 0.21], [-0.165, 0.08], [-0.165, -0.08], [-0.1, -0.24]], { closed: true });
    for (let row = 0; row < 8; row += 1) {
      const v = -0.23 + row * 0.058;
      const wide = 0.165 * Math.sqrt(Math.max(0, 1 - ((v + 0.02) / 0.28) ** 2));
      const n = Math.max(2, Math.round(wide / 0.034));
      for (let k = 0; k < n; k += 1) { const u = -wide + ((k + (row % 2 ? 0.5 : 0.25)) / n) * 2 * wide * 0.96; if (Math.hypot(u - 0.02, (v + 0.03) * 0.9) > 0.075) d.go([[u - 0.018, v], [u, v + 0.03], [u + 0.018, v]], { weight: 0.75, ink: 0.55 }); }
    }
    d.flat([[-0.055, -0.045], [-0.03, -0.085], [0.0, -0.07], [0.035, -0.095], [0.06, -0.05], [0.1, -0.03], [0.075, 0.015], [0.045, 0.045], [0.01, 0.03], [-0.03, 0.045], [-0.045, 0.005]], { tone: 0.72 });
    d.oval(0.022, -0.024, 0.036, 0.038, { cover: true, weight: 1.2 });
    d.dot(0.028, -0.022, 0.018);
    d.hatch([[0.09, 0.1], [0.15, -0.06]], [[0.075, 0.2], [0.16, 0.06]], 7, 0.8);
    for (const [u, bend] of [[-0.055, -0.07], [-0.03, -0.03], [0, 0.01], [0.03, 0.04], [0.055, 0.08]]) d.go([[u * 0.6, -0.29], [u + bend * 0.4, -0.35], [u + bend, -0.4]], { weight: 2.2 });
  },
  // The ring on its button, a small pointed beard in sparks over it.
  signet(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.oval(0.0, 0.3, 0.27, 0.075, { cover: true });
    d.oval(0.0, 0.275, 0.27, 0.075, { cover: true });
    for (const u of [-0.06, 0.05]) d.oval(u - 0.1, 0.275, 0.02, 0.008, { weight: 1, tone: 0.5 });
    d.go([[-0.15, 0.285], [-0.3, 0.33], [-0.38, 0.28], [-0.44, 0.34]], { weight: 1.1 });
    d.oval(0.05, 0.08, 0.2, 0.19, { cover: true });
    d.oval(0.06, 0.09, 0.15, 0.142, { cover: true });
    d.hatch([[0.21, 0.03], [0.2, 0.18]], [[0.245, 0.02], [0.23, 0.18]], 8, 0.8);
    d.oval(-0.03, -0.035, 0.155, 0.12, { cover: true, turn: -0.35 });
    d.oval(-0.03, -0.035, 0.125, 0.093, { weight: 1.1, turn: -0.35, tone: 0.16 });
    d.oval(-0.03, -0.035, 0.06, 0.044, { weight: 0.9, turn: -0.35 });
    around(6, (a) => d.oval(-0.03 + Math.cos(a) * 0.09, -0.035 + Math.sin(a) * 0.066, 0.013, 0.011, { weight: 0.8 }));
    for (const [u, k] of [[0.2, -1], [0.36, 1]]) d.go([[u - 0.035, -0.33 + 0.012 * k], [u, -0.35], [u + 0.035, -0.33 - 0.012 * k]], { weight: 1.2 });
    d.go([[0.22, -0.23], [0.28, -0.205], [0.34, -0.23]], { weight: 1.2 });
    d.go([[0.25, -0.18], [0.28, -0.1], [0.31, -0.18]], { weight: 1.2 });
    h.write('tap tap tap tap', x - s * 0.16, y - s * 0.33, s * 0.075, { turn: -0.08 });
  },
  // The snow globe, its town and its fish.
  snowglobe(pen, x, y, s) {
    const d = on(pen, x, y, s);
    d.go([[-0.24, 0.42], [-0.25, 0.37], [-0.2, 0.3], [-0.215, 0.24], [0.215, 0.24], [0.2, 0.3], [0.25, 0.37], [0.24, 0.42], [0, 0.445]], { closed: true });
    d.hatch([[0.1, 0.28], [0.2, 0.28]], [[0.12, 0.42], [0.23, 0.41]], 7, 0.8);
    d.flat([[-0.1, 0.33], [0.06, 0.34], [0.06, 0.39], [-0.1, 0.38]], { weight: 1 });
    d.oval(0, -0.06, 0.31, 0.31, { cover: true });
    d.go([[-0.27, 0.09], [-0.12, 0.05], [0.05, 0.045], [0.27, 0.09]], { weight: 1.2 });
    const house = (u, v, w, t) => { d.flat([[u - w, v], [u - w, v - t], [u + w, v - t], [u + w, v]]); d.flat([[u - w * 1.25, v - t], [u, v - t - w * 1.1], [u + w * 1.25, v - t]]); d.flat([[u - w * 0.35, v - t * 0.55], [u + w * 0.1, v - t * 0.55], [u + w * 0.1, v - t * 0.2], [u - w * 0.35, v - t * 0.2]], { weight: 0.8, tone: 0.4 }); };
    house(-0.16, 0.1, 0.045, 0.07);
    house(0.15, 0.1, 0.05, 0.08);
    house(-0.07, 0.12, 0.04, 0.075);
    d.flat([[0.0, 0.13], [0.0, -0.05], [0.07, -0.05], [0.07, 0.13]]);
    d.flat([[-0.012, -0.05], [0.035, -0.19], [0.082, -0.05]]);
    d.oval(0.035, 0.0, 0.016, 0.016, { weight: 1 });
    d.go([[-0.19, -0.17], [-0.13, -0.2], [-0.07, -0.17], [-0.13, -0.145]], { closed: true, weight: 1.3 });
    d.flat([[-0.19, -0.17], [-0.225, -0.195], [-0.22, -0.145]], { weight: 1.2 });
    d.dot(-0.093, -0.175, 0.007);
    for (const [u, v] of [[0.16, -0.12], [0.2, -0.02], [-0.02, -0.26], [0.1, -0.24], [-0.22, -0.04], [0.14, -0.03], [-0.1, -0.06], [-0.04, -0.12], [0.22, -0.13], [-0.24, 0.02]]) d.dot(u, v, 0.008);
    d.oval(0, -0.06, 0.26, 0.26, { weight: 1, from: 3.6, to: 4.4 });
  },
  // The spoons back to back, keeping time.
  spoons(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    for (const k of [-1, 1]) {
      const at = (u, v) => [k * (0.055 + u) + k * Math.max(0, -v - 0.02) * 0.32, v];
      d.go([at(-0.016, -0.02), at(-0.024, 0.2), at(-0.036, 0.34), at(0, 0.4), at(0.036, 0.34), at(0.024, 0.2), at(0.016, -0.02)], { closed: true });
      d.go([at(0, 0.02), at(0, 0.3)], { weight: 0.8 });
      d.go([at(-0.018, -0.03), at(-0.07, -0.13), at(-0.082, -0.25), at(-0.045, -0.36), at(0, -0.39), at(0.045, -0.36), at(0.082, -0.25), at(0.07, -0.13), at(0.018, -0.03)], { closed: true });
      d.go([at(-0.05, -0.13), at(-0.062, -0.25), at(-0.03, -0.34), at(0.02, -0.35)], { weight: 0.9 });
      d.hatch([at(0.02, -0.14), at(0.05, -0.31)], [at(0.055, -0.14), at(0.074, -0.27)], 7, 0.8);
      for (const v of [0.31, 0.335, 0.36]) d.go([at(-0.014, v), at(0.014, v)], { weight: 0.8 });
      for (const r of [0.05, 0.09]) d.go([[k * (0.32 + r), -0.33], [k * (0.35 + r), -0.24], [k * (0.32 + r), -0.15]], { weight: 1.1 });
    }
    h.write('clack', x, y - s * 0.43, s * 0.09);
  },
  // The blaster, and what it turned into.
  squaregun(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.go([[-0.23, 0.03], [-0.17, 0.03], [-0.14, 0.17], [-0.12, 0.25], [-0.24, 0.27], [-0.27, 0.15]], { closed: true });
    d.hatch([[-0.235, 0.09], [-0.225, 0.24]], [[-0.16, 0.08], [-0.13, 0.23]], 7, 0.9);
    d.go([[-0.14, 0.045], [-0.11, 0.12], [-0.04, 0.12], [-0.03, 0.045]], { weight: 1.4 });
    d.flat([[-0.33, -0.09], [-0.27, -0.15], [0.09, -0.15], [0.14, -0.11], [0.14, 0.025], [0.08, 0.05], [-0.28, 0.05], [-0.33, 0.0]]);
    d.flat([[-0.22, -0.115], [-0.02, -0.115], [-0.02, 0.0], [-0.22, 0.0]], { weight: 1.1 });
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) d.flat([[-0.205 + i * 0.06, -0.1 + j * 0.05], [-0.165 + i * 0.06, -0.1 + j * 0.05], [-0.165 + i * 0.06, -0.065 + j * 0.05], [-0.205 + i * 0.06, -0.065 + j * 0.05]], { weight: 0.8, tone: (i + j) % 2 ? 0.35 : 0 });
    d.hatch([[0.02, -0.12], [0.02, 0.0]], [[0.1, -0.12], [0.1, 0.0]], 5, 0.9);
    d.flat([[0.14, -0.1], [0.21, -0.085], [0.21, 0.005], [0.14, 0.015]]);
    d.flat([[0.21, -0.115], [0.28, -0.115], [0.28, 0.035], [0.21, 0.035]]);
    d.hatch([[0.22, -0.1], [0.27, -0.1]], [[0.22, 0.02], [0.27, 0.02]], 4, 0.9);
    for (const [u, v, r] of [[0.36, -0.13, 0.03], [0.42, -0.02, 0.022], [0.35, 0.03, 0.02]]) d.flat([[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]], { weight: 1.1 });
    d.go([[0.05, 0.3], [0.13, 0.36], [0.26, 0.35], [0.36, 0.25], [0.375, 0.2], [0.39, 0.215], [0.37, 0.31], [0.26, 0.41], [0.12, 0.415], [0.045, 0.34]], { closed: true });
    d.go([[0.08, 0.34], [0.2, 0.385], [0.36, 0.28]], { weight: 0.9 });
    h.write('or', x - s * 0.04, y + s * 0.38, s * 0.1);
  },
  // The wrist strap, its flap up and its figures counting.
  strapjump(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.go([[-0.2, 0.02], [-0.3, 0.12], [-0.27, 0.28], [-0.08, 0.36], [0.14, 0.35], [0.31, 0.25], [0.33, 0.1], [0.23, 0.02]], { closed: true });
    d.go([[-0.17, 0.07], [-0.23, 0.15], [-0.2, 0.24], [-0.04, 0.29], [0.14, 0.28], [0.25, 0.2], [0.26, 0.11], [0.2, 0.06]], { closed: true, tone: 0.3 });
    d.flat([[-0.2, -0.14], [-0.15, -0.38], [0.17, -0.37], [0.21, -0.12]]);
    d.go([[-0.175, -0.17], [-0.13, -0.355], [0.15, -0.345], [0.185, -0.15]], { weight: 0.8, ink: 0.6 });
    d.flat([[-0.09, -0.32], [0.11, -0.315], [0.13, -0.21], [-0.11, -0.215]], { weight: 0.9 });
    h.scrawl(x - s * 0.08, y - s * 0.24, s * 0.17, s * 0.045);
    d.flat([[-0.24, -0.12], [0.24, -0.1], [0.26, 0.15], [-0.23, 0.14]]);
    d.flat([[-0.2, -0.08], [0.02, -0.075], [0.025, 0.0], [-0.198, -0.003]], { weight: 1.1, tone: 0.7 });
    d.oval(0.13, -0.02, 0.062, 0.055, { weight: 1.3 });
    d.oval(0.13, -0.02, 0.022, 0.02, { weight: 1 });
    for (let i = 0; i < 5; i += 1) for (let j = 0; j < 2; j += 1) if (i < 3 || j) d.oval(-0.175 + i * 0.085, 0.045 + j * 0.05, 0.019, 0.015, { weight: 1, tone: (i * 2 + j) % 3 ? 0 : 0.35 });
    d.flat([[-0.06, 0.29], [0.1, 0.29], [0.105, 0.38], [-0.06, 0.38]], { weight: 1.8 });
    d.flat([[0.02, 0.27], [0.02, 0.4]], { closed: false, weight: 1.6 });
    around(8, (a) => d.flat([[0.38 + Math.cos(a) * 0.035, -0.3 + Math.sin(a) * 0.035], [0.38 + Math.cos(a) * 0.075, -0.3 + Math.sin(a) * 0.075]], { closed: false, weight: 1.2 }));
    h.write('zzt', x + s * 0.38, y - s * 0.17, s * 0.09);
  },
  // The telephone open, more bars than there are, and Mum.
  superphone(pen, x, y, s, h) {
    const d = on(pen, x, y, s);
    d.flat([[0.115, -0.44], [0.135, -0.44], [0.135, -0.02], [0.115, -0.02]], { weight: 1.1 });
    d.go([[-0.15, -0.4], [-0.12, -0.43], [0.1, -0.43], [0.125, -0.4], [0.115, -0.01], [-0.145, -0.01]], { closed: true });
    d.flat([[-0.115, -0.385], [0.09, -0.385], [0.085, -0.13], [-0.112, -0.13]], { weight: 1.2 });
    for (let k = 0; k < 8; k += 1) { const u = -0.105 + k * 0.023; const t = 0.02 + 0.028 * k; d.flat([[u, -0.14], [u, -0.14 - t], [u + 0.016, -0.14 - t], [u + 0.016, -0.14]], { weight: 0.8, tone: k > 4 ? 0.5 : 0.18 }); }
    d.flat([[-0.05, -0.07], [0.03, -0.07]], { closed: false, weight: 1.2 });
    d.go([[-0.165, -0.01], [0.135, -0.01], [0.135, 0.035], [-0.165, 0.035]], { closed: true });
    d.go([[-0.155, 0.035], [0.125, 0.035], [0.17, 0.36], [0.14, 0.42], [-0.17, 0.42], [-0.2, 0.36]], { closed: true });
    d.oval(-0.015, 0.1, 0.045, 0.034, { weight: 1.2 });
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 3; i += 1) d.oval(-0.015 + (i - 1) * (0.085 + j * 0.005), 0.18 + j * 0.058, 0.03, 0.018, { weight: 1 });
    d.go([[-0.17, 0.4], [-0.25, 0.4], [-0.31, 0.32], [-0.345, 0.33]], { weight: 1.3 });
    d.flat([[-0.39, 0.32], [-0.32, 0.31], [-0.305, 0.42], [-0.375, 0.43]]);
    d.flat([[-0.348, 0.315], [-0.34, 0.425]], { closed: false, weight: 0.9 });
    d.go([[0.2, -0.33], [0.32, -0.38], [0.44, -0.31], [0.4, -0.2], [0.28, -0.18], [0.21, -0.12], [0.22, -0.21]], { closed: true, weight: 1.3 });
    h.write('Mum', x + s * 0.32, y - s * 0.245, s * 0.1);
  },
};
