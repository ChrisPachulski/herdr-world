// Pencil drawings for the journal, each made with the thing itself lying in front: a letter of folded
// light, a lonely seed, a bag of sweets, a stand for a key, matches, a cup, a box, a monster, a sphere.
const TAU = Math.PI * 2;
const SOFT = 'rgba(48,40,34,0.42)';
const DARK = 'rgba(48,40,34,0.72)';

// Points round an oval, and a smooth run through a few places.
const oval = (u, v, r, ry = r, turn = 0, a0 = 0, a1 = TAU, n = 30) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  const [p, q] = [Math.cos(a) * r, Math.sin(a) * ry];
  return [u + p * Math.cos(turn) - q * Math.sin(turn), v + p * Math.sin(turn) + q * Math.cos(turn)];
});
const flow = (list, n = 7) => {
  const out = [];
  for (let i = 0; i < list.length - 1; i += 1) {
    const [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
    for (let k = 0; k < n; k += 1) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  return [...out, list[list.length - 1]];
};

// A sheet of paper one wide: places are parts of the drawing's width, from its middle.
function sheet(pen, x, y, s, h) {
  const at = ([u, v]) => [x + u * s, y + v * s];
  const trace = (list) => {
    list.forEach((p, i) => { const [a, b] = at(p); if (i) pen.lineTo(a, b); else pen.moveTo(a, b); });
    pen.closePath();
  };
  const me = {
    run: (list, w) => h.curve(list.map(at), w),
    bend: (list, w) => h.curve(flow(list).map(at), w),
    line: (a, b, w) => h.line(at(a), at(b), w),
    dot: (u, v, r) => h.dot(x + u * s, y + v * s, Math.max(0.8, r * s)),
    note: (words, u, v, size = 0.085, turn = -0.06) => h.write(words, x + u * s, y + v * s, size * s, { turn }),
    // One light stroke, gone over once.
    faint: (list, w = 0.9, ink = SOFT) => {
      pen.strokeStyle = ink;
      pen.lineWidth = w;
      pen.lineCap = 'round';
      pen.beginPath();
      list.forEach((p, i) => { const [a, b] = at(p); if (i) pen.lineTo(a, b); else pen.moveTo(a, b); });
      pen.stroke();
    },
    // What is drawn only within a shape, and only where no shape lies in front.
    within: (list, draw) => { pen.save(); pen.beginPath(); trace(list); pen.clip(); draw(); pen.restore(); },
    behind: (shapes, draw) => {
      pen.save();
      for (const list of shapes) { pen.beginPath(); pen.rect(x - s, y - s, s * 2, s * 2); trace(list); pen.clip('evenodd'); }
      draw();
      pen.restore();
    },
    // Slanted strokes over a shape; ink and gap make the tone.
    tone: (list, gap = 0.024, angle = -0.9, ink = SOFT, w = 0.9) => me.within(list, () => {
      const [us, vs] = [list.map((p) => p[0]), list.map((p) => p[1])];
      const [u, v] = [(Math.min(...us) + Math.max(...us)) / 2, (Math.min(...vs) + Math.max(...vs)) / 2];
      const far = Math.hypot(Math.max(...us) - u, Math.max(...vs) - v);
      const [c, d] = [Math.cos(angle), Math.sin(angle)];
      const step = Math.max(gap, 2.6 / s);
      for (let k = -far, i = 0; k <= far; k += step, i += 1) {
        const m = k + Math.sin(i * 4.7) * step * 0.18;
        me.faint([[u - d * m - c * far, v + c * m - d * far], [u - d * m + c * far * 0.98, v + c * m + d * far]], w, ink);
      }
    }),
  };
  return me;
}

// A box seen from above its corner: a place in it (each way -1 to 1) to a place on the paper.
const view = (u, v, size, turn, tall = 1, tilt = 0.5) => (a, b, c) => {
  const [p, q] = [a * Math.cos(turn) - c * Math.sin(turn), a * Math.sin(turn) + c * Math.cos(turn)];
  return [u + p * size, v + (q * Math.sin(tilt) - b * tall * Math.cos(tilt)) * size];
};
const faces = (f) => ({
  front: [f(-1, 1, 1), f(1, 1, 1), f(1, -1, 1), f(-1, -1, 1)],
  side: [f(1, 1, 1), f(1, 1, -1), f(1, -1, -1), f(1, -1, 1)],
  top: [f(-1, 1, -1), f(1, 1, -1), f(1, 1, 1), f(-1, 1, 1)],
});
// A circle lying on one of its faces.
const on = (f, face, r, a = 0, b = 0, a0 = 0, a1 = TAU, n = 28) => Array.from({ length: n + 1 }, (_, i) => {
  const w = a0 + ((a1 - a0) * i) / n;
  const [p, q] = [a + Math.cos(w) * r, b + Math.sin(w) * r];
  return face === 'front' ? f(p, q, 1) : face === 'side' ? f(1, q, -p) : f(p, 1, q);
});
const round = (list) => [...list, list[0]];

// A sweet in the shape of a baby: head, belly, folded arms, stub feet.
function baby(o, u, v, k, { turn = 0, legs = true, sly = 0 } = {}) {
  const at = (a, b) => [u + (a * Math.cos(turn) - b * Math.sin(turn)) * k, v + (a * Math.sin(turn) + b * Math.cos(turn)) * k];
  const put = (list) => list.map(([a, b]) => at(a, b));
  const head = put(oval(0, -0.62, 0.36, 0.34));
  const body = put(flow([[-0.2, -0.34], [-0.4, -0.12], [-0.38, 0.2], [-0.3, 0.42], [0, 0.48], [0.3, 0.42], [0.38, 0.2], [0.4, -0.12], [0.2, -0.34]]));
  o.run(head, 1.4);
  o.behind([head], () => o.run(body, 1.4));
  o.run(put(flow([[-0.36, -0.12], [-0.2, 0.08], [0.02, 0.02], [-0.1, -0.1]])), 1.1);
  o.run(put(flow([[0.36, -0.12], [0.2, 0.08], [0.02, 0.05]])), 1.1);
  if (legs) for (const m of [-1, 1]) o.behind([body], () => o.run(put(oval(m * 0.2, 0.52, 0.18, 0.22)), 1.4));
  for (const m of [-1, 1]) o.dot(...at(m * 0.12 + sly, -0.66), 0.045 * k);
  o.run(put(oval(sly, -0.58, 0.13, 0.1, 0, 0.5, 2.64, 8)), 1);
  o.within(body, () => o.tone(put(oval(0.34, 0.1, 0.24, 0.6)), 0.02));
  return [head, body];
}

export const DRAWN3 = {
  // The cube in its cube, corner tied to corner.
  hypercube(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const [small, large] = [view(0, -0.06, 0.145, 0.55), view(0, -0.06, 0.265, 0.55)];
    const [near, far] = [faces(small), faces(large)];
    const hull = [near.top[0], near.top[1], near.side[1], near.side[2], near.side[3], near.front[3], near.front[0]];
    for (const f of [near.front, near.side, near.top]) o.run(round(f), 1.7);
    for (const face of ['front', 'side', 'top']) {
      o.run(on(small, face, 0.78), 1.1);
      o.faint(on(small, face, 0.66), 1, DARK);
      for (const [r, a] of [[0.24, 0.6], [0.17, 2.5], [0.2, 4.4]]) o.run(on(small, face, r, Math.cos(a) * (0.66 - r), Math.sin(a) * (0.66 - r)), 0.9);
      o.faint(on(small, face, 0.3, -0.05, -0.02, 1.2, 4.2, 12), 1, DARK);
      for (const [a, b] of [[1.5, 3.4], [5.3, 3.6]]) o.faint([a, b].map((k) => on(small, face, 0.66, 0, 0, k, k + 0.1, 1)[0]), 0.9, DARK);
    }
    o.tone(near.side, 0.02, -0.9, DARK);
    o.tone(near.front, 0.034);
    o.behind([hull], () => {
      for (const f of [far.front, far.side, far.top]) o.faint(round(f), 1.3, DARK);
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) o.faint([small(a, b, c), large(a, b, c)], 1);
      o.faint([large(-1, 1, -1), large(-1, -1, -1), large(1, -1, -1)], 0.9);
      o.faint([large(-1, -1, -1), large(-1, -1, 1)], 0.9);
    });
    for (const [m, k] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) o.faint(flow([[m * (0.36 + k * 0.045), 0.14 - k * 0.03], [m * (0.4 + k * 0.045), 0.03], [m * (0.385 + k * 0.045), -0.09 + k * 0.03]]), 1.1, DARK);
    o.note('opens inside out', 0, 0.45, 0.08);
  },

  // The pod half unwound, its light coming out, its family far off.
  isolus(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const mid = flow([[0, -0.31], [-0.05, -0.23], [-0.13, -0.11], [-0.16, 0.03], [-0.1, 0.17], [0, 0.21], [0.1, 0.17], [0.16, 0.03], [0.13, -0.11], [0.05, -0.23], [0, -0.31]]);
    const wing = (m) => flow([[m * 0.05, 0.2], [m * 0.19, 0.14], [m * 0.24, 0], [m * 0.22, -0.13], [m * 0.24, -0.23], [m * 0.13, -0.17], [m * 0.04, 0]]);
    const low = (m) => flow([[m * 0.03, 0.22], [m * 0.2, 0.2], [m * 0.32, 0.12], [m * 0.4, 0.03], [m * 0.27, 0.05], [m * 0.15, 0.12], [m * 0.03, 0.2]]);
    o.run(mid);
    for (const m of [-1, 1]) {
      o.behind([mid], () => o.run(wing(m)));
      o.behind([mid, wing(m)], () => { o.run(low(m)); o.tone(low(m), 0.022, m * 0.5); });
      o.behind([mid], () => o.tone(wing(m), 0.02, m * 1.2, m > 0 ? DARK : SOFT));
    }
    // Petals wound one over the other, veined as paper is.
    const over = flow([[0, -0.31], [0.05, -0.16], [0.06, 0.02], [0.02, 0.14], [-0.04, 0.205]]);
    const under = flow([[-0.05, -0.23], [-0.07, -0.08], [-0.04, 0.06], [0.055, -0.02]]);
    o.run(over, 1.3);
    o.faint(under.slice(0, 15), 1.2, DARK);
    o.within(mid, () => {
      for (let k = 0; k < 7; k += 1) o.faint(flow([[-0.17, -0.12 + k * 0.045], [-0.06, -0.1 + k * 0.05], [0.045 - k * 0.003, -0.13 + k * 0.05]]), 0.9);
      o.tone([[0.06, -0.18], [0.17, -0.1], [0.17, 0.1], [0.05, 0.22], [0.03, 0.13], [0.07, 0]], 0.02, -1.2, DARK);
    });
    o.behind([mid], () => o.run(oval(0, 0.225, 0.075, 0.03)));
    for (const [u, v, r] of [[-0.33, -0.28, 0.045], [0.3, -0.33, 0.045], [0.41, -0.2, 0.03], [-0.2, -0.41, 0.03]]) {
      o.dot(u, v, r * 0.25);
      o.faint(flow([[u + 0.004, v + r * 0.4], [u + 0.012, v + r * 1.3], [u - 0.012, v + r * 2]]), 1.1, DARK);
      for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU; o.faint([[u + Math.cos(a) * r * 0.5, v + Math.sin(a) * r * 0.5], [u + Math.cos(a) * r, v + Math.sin(a) * r]], 1, DARK); }
    }
    o.tone(oval(0, 0.32, 0.17, 0.025), 0.018, -0.5, DARK);
    for (const m of [-1, 1]) for (const k of [0, 1]) o.faint([[m * (0.1 + k * 0.06), 0.275 - k * 0.02], [m * (0.1 + k * 0.06), 0.235 - k * 0.02]], 1.1, DARK);
    for (const [a, r] of [[-2.05, 0.05], [-1.57, 0.06], [-1.09, 0.05]]) o.faint([[Math.cos(a) * 0.05, -0.3 + Math.sin(a) * 0.05], [Math.cos(a) * (0.05 + r), -0.3 + Math.sin(a) * (0.05 + r)]], 1.1, DARK);
    o.note('wants company', 0, 0.45);
  },

  // A paper bag, three looking over its edge and one out for a bow.
  jellybabies(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const rim = flow([[-0.36, -0.1], [-0.27, -0.04], [-0.15, -0.045], [-0.04, -0.01], [0.08, -0.03], [0.2, -0.02], [0.3, -0.1]]);
    const bag = [...rim, ...flow([[0.3, -0.1], [0.25, 0.08], [0.24, 0.3], [0.05, 0.335], [-0.25, 0.31], [-0.3, 0.1], [-0.36, -0.1]])];
    o.run(round(bag), 1.7);
    const kids = [];
    o.behind([bag], () => {
      for (const [u, v, k, sly] of [[-0.05, -0.08, 0.17, 0.04], [-0.22, -0.11, 0.17, 0.05], [0.13, -0.11, 0.17, -0.05]]) o.behind(kids.slice(), () => kids.push(...baby(o, u, v, k, { legs: false, sly })));
    });
    o.behind([bag, ...kids], () => o.bend([[-0.36, -0.1], [-0.31, -0.2], [-0.2, -0.27], [-0.05, -0.24], [0.08, -0.28], [0.22, -0.24], [0.3, -0.1]], 1.5));
    o.run([[-0.33, 0], [-0.3, 0.035], [-0.27, 0.02], [-0.235, 0.055], [-0.2, 0.035], [-0.16, 0.07], [-0.12, 0.05], [-0.08, 0.08], [-0.04, 0.055], [0, 0.08], [0.04, 0.055], [0.08, 0.075], [0.12, 0.045], [0.16, 0.06], [0.2, 0.025], [0.235, 0.035], [0.27, 0]], 1.1);
    o.faint([[-0.2, 0.06], [-0.215, 0.18], [-0.19, 0.3]], 1);
    o.tone([[0.12, 0.05], [0.27, 0], [0.24, 0.3], [0.14, 0.32]], 0.02, -0.9, DARK);
    o.tone([[-0.32, 0.02], [-0.2, 0.06], [-0.19, 0.31], [-0.25, 0.31]], 0.028);
    o.note('jelly babies', -0.045, 0.21, 0.07, 0.03);
    for (let k = 0; k < 16; k += 1) o.dot(0.27 + ((k * 0.618) % 1) * 0.21, 0.385 + ((k * 0.37) % 1) * 0.035, 0.0035);
    baby(o, 0.35, 0.265, 0.165, { turn: 0.5 });
    o.bend([[0.33, 0.06], [0.42, 0.05], [0.475, 0.13]], 1);
    o.line([0.475, 0.13], [0.48, 0.09], 1);
    o.line([0.475, 0.13], [0.44, 0.115], 1);
    o.note('takes a bow', 0.02, 0.455);
  },

  // The cradle, six arms, and the cube with one piece still on its way.
  keytotime(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const f = view(-0.02, -0.17, 0.115, 0.78, 1, 0.6);
    const c = faces(f);
    const hull = [c.top[0], c.top[1], c.side[2], c.side[3], c.front[3], c.top[3]];
    for (const k of [c.front, c.side, c.top]) o.run(round(k), 1.6);
    o.run([f(-0.2, 1, 1), f(0.1, 0.2, 1), f(-0.3, -0.2, 1), f(0, -1, 1)], 1);
    o.run([f(1, 1, 0.1), f(1, 0.1, 0.3), f(1, 0, -0.4), f(1, -1, -0.1)], 1);
    o.run([f(-1, 1, 0.2), f(-0.1, 1, -0.2), f(-0.2, 1, 1)], 1);
    o.tone(c.side, 0.02, -0.9, DARK);
    o.tone(c.front, 0.034);
    const gap = [f(0.2, 1, -1), f(0.3, 1, -0.45), f(1, 1, -0.3), f(1, 0.35, -0.5), f(1, 0.25, -1), f(1, 1, -1)];
    o.run(gap.slice(0, 5), 1.2);
    o.within(gap, () => { for (const k of [0.6, -0.5]) o.tone(gap, 0.01, k, DARK, 1.5); });
    const dish = oval(-0.02, 0.2, 0.32, 0.12);
    const foot = [...oval(-0.02, 0.2, 0.32, 0.12, 0, 0, Math.PI), ...oval(-0.02, 0.27, 0.27, 0.1, 0, Math.PI, 0)];
    const arms = [[-0.27, 0.16, -1], [0.23, 0.16, 1], [-0.17, 0.25, -0.75], [0.13, 0.25, 0.75]].map(([u, v, m]) => flow([[u - 0.018, v], [u + m * 0.1, v - 0.14], [u + m * 0.05, v - 0.3], [u - m * 0.03, v - 0.33], [u + m * 0.02, v - 0.28], [u + m * 0.06, v - 0.14], [u + 0.018, v]]));
    for (const a of arms) o.behind([hull], () => { o.run(a, 1.3); o.tone(a, 0.018, 0.3, DARK); });
    for (const [a, b] of [[-0.27, 0.16], [0.23, 0.16], [-0.17, 0.25], [0.13, 0.25]]) o.run(oval(a, b, 0.032, 0.014), 1.2);
    o.behind([...arms], () => { o.run(dish); o.run(oval(-0.02, 0.19, 0.2, 0.07), 1.1); });
    o.run(foot, 1.5);
    o.tone(foot, 0.02, -1.2, DARK);
    for (const [u, v] of [[-0.21, 0.225], [-0.02, 0.29], [0.17, 0.225]]) o.run(oval(u, v, 0.034, 0.022), 1);
    const bit = [[0.33, -0.36], [0.4, -0.39], [0.44, -0.33], [0.39, -0.28], [0.34, -0.3]];
    o.run(round(bit), 1.4);
    o.run([[0.33, -0.36], [0.385, -0.345], [0.39, -0.28]], 1);
    o.line([0.385, -0.345], [0.44, -0.33], 1);
    for (const k of [0, 1, 2]) o.faint([[0.3 - k * 0.012, -0.34 + k * 0.035], [0.2 - k * 0.012, -0.3 + k * 0.035]], 1, DARK);
    o.note('one still hiding', 0, 0.465);
  },

  // The box ajar, its lighthouse, and one match burning on the lid.
  matches(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const f = (a, b, c) => [-0.07 + a * 0.26 - c * 0.14, 0.11 + a * 0.085 + c * 0.105 - b * 0.06];
    const c = faces(f);
    for (const k of [c.front, c.side, c.top]) o.run(round(k), 1.7);
    o.tone(c.front, 0.018, -0.5, DARK);
    const label = [f(-0.88, 1, -0.8), f(0.88, 1, -0.8), f(0.88, 1, 0.8), f(-0.88, 1, 0.8)];
    const [u, v] = [0.13, 0.12];
    const stick = [[u - 0.014, v], [u - 0.014, v - 0.3], [u + 0.016, v - 0.3], [u + 0.016, v]];
    o.behind([stick], () => o.run(round(label), 1));
    // The lighthouse stands along the label's short way, foot to the reader.
    const lamp = (a, b) => f(-0.55 + a * 1.1, 1, b);
    o.run([lamp(-0.2, 0.62), lamp(-0.11, -0.2), lamp(0.11, -0.2), lamp(0.2, 0.62), lamp(-0.2, 0.62)], 1.2);
    o.line(lamp(-0.17, -0.2), lamp(0.17, -0.2), 1.3);
    o.run([lamp(-0.09, -0.2), lamp(-0.09, -0.46), lamp(0, -0.66), lamp(0.09, -0.46), lamp(0.09, -0.2)], 1.1);
    o.tone([lamp(-0.18, 0.42), lamp(-0.155, 0.18), lamp(0.155, 0.18), lamp(0.18, 0.42)], 0.01, 0.3, DARK);
    o.tone([lamp(-0.13, -0.02), lamp(-0.11, -0.2), lamp(0.11, -0.2), lamp(0.13, -0.02)], 0.01, 0.3, DARK);
    for (const b of [-0.62, -0.38, -0.12]) o.faint([lamp(0.2, -0.36 + (b + 0.36) * 0.35), lamp(0.62, b)], 1.1, DARK);
    o.note('MATCHES', f(0.3, 1, 0.56)[0], f(0.3, 1, 0.56)[1], 0.05, 0.315);
    const out = 0.36;
    const tray = [f(1, 0.75, 0.88), f(1 + out, 0.75, 0.88), f(1 + out, -0.9, 0.88), f(1, -0.9, 0.88)];
    const end = [f(1 + out, 0.75, 0.88), f(1 + out, 0.75, -0.88), f(1 + out, -0.9, -0.88), f(1 + out, -0.9, 0.88)];
    o.run(tray, 1.4);
    o.run(round(end), 1.4);
    o.tone(end, 0.022);
    o.line(f(1, 0.75, -0.88), f(1 + out, 0.75, -0.88), 1.3);
    for (let k = 0; k < 5; k += 1) { const p = f(1.2, 0.7, 0.62 - k * 0.32); o.run(oval(p[0], p[1], 0.02, 0.014, 0.33), 1); o.dot(p[0], p[1], 0.012); o.line(f(1, 0.7, 0.62 - k * 0.32), [p[0] - 0.018, p[1] - 0.006], 1); }
    o.line([u - 0.01, v], [u - 0.01, v - 0.24], 1.4);
    o.line([u + 0.012, v], [u + 0.012, v - 0.24], 1.4);
    o.run(oval(u, v - 0.255, 0.022, 0.028), 1.4);
    o.bend([[u - 0.02, v - 0.25], [u - 0.055, v - 0.32], [u - 0.02, v - 0.4], [u + 0.01, v - 0.48], [u + 0.03, v - 0.4], [u + 0.055, v - 0.32], [u + 0.022, v - 0.25]], 1.6);
    o.bend([[u - 0.012, v - 0.29], [u - 0.018, v - 0.33], [u + 0.004, v - 0.39], [u + 0.02, v - 0.33], [u + 0.012, v - 0.29]], 1);
    for (const a of [-2.7, -2.2, -0.9, -0.4]) o.faint([[u + Math.cos(a) * 0.1, v - 0.34 + Math.sin(a) * 0.1], [u + Math.cos(a) * 0.15, v - 0.34 + Math.sin(a) * 0.15]], 1.1, DARK);
    o.note('never gets shorter', 0, 0.455, 0.08);
  },

  // The cup nearly whole again, one piece and the handle still coming.
  mendcup(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const wall = [...oval(-0.04, -0.12, 0.22, 0.075, 0, Math.PI, 0.72, 20), ...[[0.09, 0.02], [0.14, 0.05], [0.115, 0.09]], ...flow([[0.115, 0.09], [0.06, 0.17], [-0.04, 0.185], [-0.14, 0.17], [-0.22, 0.04], [-0.26, -0.12]])];
    const mouth = oval(-0.04, -0.12, 0.22, 0.075);
    o.run(wall, 1.7);
    o.run(oval(-0.04, -0.12, 0.22, 0.075, 0, Math.PI, TAU + 0.72, 28), 1.6);
    o.within(mouth, () => o.tone(oval(-0.18, -0.13, 0.14, 0.09), 0.02, -0.9, DARK));
    const dish = oval(-0.04, 0.2, 0.36, 0.13);
    o.behind([wall], () => { o.run(dish); o.run(oval(-0.04, 0.2, 0.25, 0.085), 1); });
    o.run(oval(-0.04, 0.22, 0.36, 0.13, 0, 0.1, Math.PI - 0.1), 1.2);
    for (let k = 0; k < 15; k += 1) { const a = 0.15 + (k / 14) * (Math.PI - 0.3); o.faint([[-0.04 + Math.cos(a) * 0.27, 0.2 + Math.sin(a) * 0.095], [-0.04 + Math.cos(a + 0.09) * 0.34, 0.2 + Math.sin(a + 0.09) * 0.12]], 1.1, DARK); }
    o.run([[-0.14, -0.055], [-0.11, 0], [-0.135, 0.05], [-0.1, 0.1], [-0.12, 0.17]], 1.6);
    o.run([[-0.11, 0], [-0.03, 0.02], [0.01, -0.005], [0.09, 0.02]], 1.6);
    o.tone([[-0.26, -0.1], [-0.18, -0.06], [-0.15, 0.17], [-0.22, 0.06]], 0.02);
    for (const k of [0, 1]) o.within(wall, () => o.faint(oval(-0.04, -0.085 + k * 0.035, 0.215, 0.075, 0, 0.3, Math.PI - 0.1, 24), 1.1, DARK));
    for (let k = 0; k < 17; k += 1) { const a = 0.55 + k * 0.15; const m = k % 2 ? -0.085 : -0.05; o.within(wall, () => o.faint([[-0.04 + Math.cos(a) * 0.215, m + Math.sin(a) * 0.075], [-0.04 + Math.cos(a + 0.15) * 0.215, -0.135 - m + Math.sin(a + 0.15) * 0.075]], 1.1, DARK)); }
    o.run([[-0.07, 0.125], [-0.07, 0.055], [-0.02, 0.055], [-0.02, 0.125], [-0.07, 0.125]], 1.1);
    o.line([-0.045, 0.055], [-0.045, 0.125], 1);
    o.line([-0.045, 0.055], [-0.045, 0.04], 1.6);
    for (const k of [0.078, 0.1]) o.faint([[-0.07, k], [-0.02, k]], 1, DARK);
    const bit = [[0.17, -0.23], [0.25, -0.17], [0.29, -0.18], [0.26, -0.03], [0.21, 0], [0.17, -0.06]];
    o.run(round(bit), 1.5);
    o.tone(bit, 0.022);
    o.bend([[0.36, -0.12], [0.46, -0.13], [0.47, -0.02], [0.38, 0.03]], 1.5);
    o.bend([[0.36, -0.085], [0.42, -0.09], [0.43, -0.03], [0.37, 0]], 1.3);
    for (const [u, v] of [[0.12, -0.3], [0.2, -0.33], [0.3, -0.28], [0.35, -0.21], [0.05, -0.25], [0.41, -0.2], [0.27, -0.36]]) o.dot(u, v, 0.007);
    for (const k of [0, 1, 2]) o.faint([[0.3 + k * 0.012, 0.06 - k * 0.03 + 0.02], [0.35 + k * 0.01, 0.07 - k * 0.03 + 0.02]], 1, DARK);
    o.note('mends itself', 0, 0.45);
  },

  // The box, its clockwork, and the red rose that is a button.
  moment(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const f = view(0, 0.09, 0.205, 0.5, 0.95, 0.55);
    const c = faces(f);
    const [u, v] = [0, -0.33];
    const rose = Array.from({ length: 61 }, (_, k) => { const a = (k / 60) * TAU; const r = 0.1 + 0.022 * Math.abs(Math.sin(a * 2.5 + 0.4)); return [u + Math.cos(a) * r, v + Math.sin(a) * r * 0.86]; });
    const stem = [[u - 0.02, v + 0.08], [u + 0.02, v + 0.08], [u + 0.02, -0.095], [u - 0.02, -0.095]];
    o.behind([rose, stem, oval(u - 0.075, -0.19, 0.055, 0.022), oval(u + 0.075, -0.19, 0.055, 0.022)], () => {
      for (const k of [c.front, c.side, c.top]) o.run(round(k), 1.8);
      for (const r of [0.8, 0.5]) o.run(on(f, 'top', r), 1.1);
      o.tone(c.top, 0.034, 0.2);
    });
    for (const [face, wide] of [['front', 1.4], ['side', 1.2]]) {
      o.run(on(f, face, 0.72), wide);
      const teeth = [];
      for (let k = 0; k < 64; k += 1) { const a = (Math.floor((k + 1) / 2) / 32) * TAU; const r = k % 4 < 2 ? 0.62 : 0.5; const p = [Math.cos(a) * r, Math.sin(a) * r]; teeth.push(face === 'front' ? f(p[0], p[1], 1) : f(1, p[1], -p[0])); }
      o.run(round(teeth), 1);
      o.run(on(f, face, 0.24), 1.1);
      o.run(on(f, face, 0.08), 1.2);
      for (const a of [-0.84, 0.84]) for (const b of [-0.84, 0.84]) { const p = on(f, face, 0.01, a, b)[0]; o.dot(p[0], p[1], 0.009); }
    }
    o.behind([on(f, 'side', 0.62)], () => o.tone(c.side, 0.018, -0.9, DARK));
    o.behind([on(f, 'front', 0.72)], () => o.tone(c.front, 0.024));
    o.line([u - 0.02, v + 0.085], [u - 0.02, -0.095], 1.3);
    o.line([u + 0.02, v + 0.085], [u + 0.02, -0.095], 1.3);
    o.run(rose, 1.5);
    for (const [r, turn, open] of [[0.078, 0.3, 4.4], [0.056, 2.3, 4.5], [0.035, 4.4, 4.8], [0.016, 0.8, 5]]) o.run(oval(u, v - 0.004, r, r * 0.82, 0, turn, turn + open, 20), 1.2);
    for (const a of [0.55, 1.9, 3.2, 4.4, 5.6]) o.faint([[u + Math.cos(a) * 0.08, v + Math.sin(a) * 0.066], [u + Math.cos(a + 0.12) * 0.102, v + Math.sin(a + 0.12) * 0.087]], 1.2, DARK);
    o.within(rose, () => o.tone(oval(u + 0.05, v + 0.06, 0.1, 0.055), 0.016, -0.9, DARK));
    for (const m of [-1, 1]) { const leaf = flow([[u + m * 0.02, -0.17], [u + m * 0.07, -0.215], [u + m * 0.13, -0.2], [u + m * 0.08, -0.165], [u + m * 0.02, -0.17]]); o.run(leaf, 1.2); o.tone(leaf, 0.016, 0.5); }
    for (const a of [-2.9, -2.4, -0.7, -0.2]) o.faint([[u + Math.cos(a) * 0.14, v + Math.sin(a) * 0.13], [u + Math.cos(a) * 0.2, v + Math.sin(a) * 0.18]], 1.1, DARK);
    o.note('do NOT press', 0, 0.47, 0.08);
  },

  // Neck, ribbon, two humps and the end of a tail, in the pool.
  nessie(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const neck = flow([[-0.17, 0.2], [-0.15, 0.04], [-0.19, -0.1], [-0.2, -0.22], [-0.24, -0.25], [-0.36, -0.23], [-0.41, -0.26], [-0.4, -0.32], [-0.32, -0.36], [-0.22, -0.39], [-0.13, -0.35], [-0.1, -0.24], [-0.07, -0.08], [-0.02, 0.06], [0, 0.2]]);
    o.run(neck, 1.8);
    o.dot(-0.245, -0.325, 0.014);
    o.faint(oval(-0.245, -0.33, 0.027, 0.027), 1.1, DARK);
    o.dot(-0.385, -0.29, 0.006);
    o.bend([[-0.285, -0.365], [-0.25, -0.375], [-0.215, -0.36]], 1.3);
    for (const [a, b] of [[-0.17, -0.27], [-0.14, -0.2], [-0.12, -0.02], [-0.08, 0.06], [-0.11, 0.12]]) o.faint(oval(a, b, 0.013, 0.01), 1, DARK);
    o.bend([[-0.39, -0.255], [-0.32, -0.265], [-0.27, -0.285]], 1.1);
    const band = [[-0.2, -0.12], [-0.08, -0.15], [-0.065, -0.08], [-0.185, -0.045]];
    o.run(round(band), 1.3);
    o.tone(band, 0.02, 0.9, DARK);
    o.tone(band, 0.02, -0.7, DARK);
    for (const m of [-1, 1]) { const loop = flow([[-0.07, -0.11], [0, -0.11 + m * 0.07], [0.06, -0.1 + m * 0.05], [-0.07, -0.11]]); o.run(loop, 1.3); o.tone(loop, 0.02, m * 0.8, DARK); }
    o.within(neck, () => o.tone(flow([[-0.12, -0.36], [-0.14, -0.2], [-0.08, 0.02], [-0.06, 0.2], [0.02, 0.2], [0, 0], [-0.08, -0.3]]), 0.02));
    const humps = [[0.13, 0.2, 0.12, 0.16], [0.345, 0.2, 0.085, 0.1]];
    for (const [u, v, r, ry] of humps) {
      const hump = oval(u, v, r, ry, 0, Math.PI, TAU);
      o.run(hump, 1.8);
      o.within(hump, () => o.tone(oval(u + r * 0.55, v - ry * 0.2, r * 0.6, ry * 0.8), 0.02, -0.9, DARK));
      o.faint(oval(u, v, r * 0.7, ry * 0.7, 0, Math.PI + 0.4, Math.PI + 1.2, 8), 1.1);
    }
    for (const [u, v, r] of [[-0.09, 0.21, 0.15], [0.13, 0.21, 0.17], [0.345, 0.21, 0.12]]) o.run(oval(u, v, r, 0.03, 0, 0.15, Math.PI - 0.15, 14), 1.2);
    for (const [a, b, v] of [[-0.4, -0.26, 0.24], [-0.3, 0.05, 0.285], [0.12, 0.42, 0.28], [-0.08, 0.2, 0.32]]) o.bend([[a, v], [a + (b - a) * 0.3, v - 0.012], [a + (b - a) * 0.6, v + 0.01], [b, v]], 1);
    const duck = flow([[0.25, -0.06], [0.24, -0.11], [0.29, -0.13], [0.31, -0.09], [0.38, -0.08], [0.44, -0.11], [0.42, -0.03], [0.36, -0.01], [0.28, -0.015], [0.25, -0.06]]);
    o.run(duck, 1.3);
    o.run([[0.24, -0.1], [0.205, -0.09], [0.24, -0.075]], 1.2);
    o.dot(0.27, -0.1, 0.007);
    o.bend([[0.32, -0.055], [0.36, -0.03], [0.4, -0.06]], 1);
    o.bend([[0.2, -0.005], [0.27, 0.01], [0.34, 0], [0.46, 0.008]], 1);
    o.note('?', 0.25, -0.18, 0.1, 0.1);
    o.note('nothing to see', 0, 0.45);
  },

  // The sphere in its cord, the jack in front, and what it sings.
  oodsphere(pen, x, y, s, h) {
    const o = sheet(pen, x, y, s, h);
    const [u, v, r] = [-0.04, -0.06, 0.21];
    const ball = oval(u, v, r, r, 0, 0, TAU, 40);
    o.run(ball, 1.8);
    o.within(ball, () => o.behind([oval(u - 0.05, v - 0.05, r * 0.98)], () => o.tone(ball, 0.018, -0.8, DARK)));
    o.within(ball, () => o.behind([oval(u - 0.09, v - 0.09, r * 0.92)], () => o.tone(ball, 0.03, -0.4)));
    o.run(oval(u - 0.09, v - 0.1, 0.035, 0.022, -0.7), 1);
    // One cord, wound inwards from the jack to its nest under the sphere.
    const [a0, a1] = [1.35, 1.35 + TAU * 1.95];
    const cord = (a, k) => { const r2 = 0.34 - (0.15 * (a - a0)) / (a1 - a0) - k * 0.03; return [u + Math.cos(a) * r2, 0.13 + Math.sin(a) * r2 * 0.44]; };
    o.behind([ball], () => {
      for (const k of [0, 1]) o.run(Array.from({ length: 91 }, (_, i) => cord(a0 + ((a1 - a0) * i) / 90, k)), 1.3);
      for (let a = a0; a < a1; a += 0.075) o.faint([cord(a, 0), cord(a + 0.06, 1)], 1, DARK);
    });
    const plug = (a, b, w) => [[a, -w], [b, -w], [b, w], [a, w]].map(([p, q]) => [0.03 + p * 0.97 - q * 0.2, 0.275 + p * 0.2 + q * 0.97]);
    o.run(round(plug(0, 0.09, 0.024)), 1.5);
    o.tone(plug(0, 0.09, 0.024), 0.018, 1.4, DARK);
    o.run(round(plug(0.09, 0.15, 0.012)), 1.3);
    o.run(round(plug(0.15, 0.175, 0.007)), 1.3);
    for (const k of [0, 1, 2]) o.faint(oval(u, v, 0.27 + k * 0.045, 0.27 + k * 0.045, 0, -0.95 + k * 0.05, -0.25 - k * 0.05, 12), 1.2, DARK);
    for (const [a, b] of [[0.33, -0.33], [0.42, -0.2]]) { o.run(oval(a, b, 0.024, 0.017, -0.4), 1.2); o.dot(a, b, 0.014); o.line([a + 0.022, b - 0.006], [a + 0.022, b - 0.1], 1.2); o.bend([[a + 0.022, b - 0.1], [a + 0.05, b - 0.08], [a + 0.045, b - 0.05]], 1.2); }
    o.note('hums along', 0, 0.44);
  },
};
