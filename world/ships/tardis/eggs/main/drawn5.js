// Seven pencil drawings for the journal: telephone, tellybox, tinpot, torch, umbrella, witchball, yoyo.
// Each is drawn on a sheet a hundred wide with its middle at nought, whatever size it is wanted in.

const INK = 'rgba(48,40,34,0.82)';
const TAU = Math.PI * 2;

// An outline as text: M, L, Q and C as in any drawing program, Z to shut it, O for an oval (x y rx ry turn).
const oval = (x, y, rx, ry = rx, turn = 0) => 'O ' + [x, y, rx, ry, turn].join(' ') + ' ';

function sheet(pen, x, y, s, h) {
  const u = s / 100;
  const k = Math.max(0.62, s / 230);
  const trace = (d) => {
    const marks = d.match(/[A-Z]|-?[\d.]+(?:e-?\d+)?/g) ?? [];
    let i = 0;
    let [mark, first] = ['M', true];
    const next = (n) => Array.from({ length: n }, () => Number(marks[i++]) * u);
    while (i < marks.length) {
      if (/[A-Z]/.test(marks[i])) { mark = marks[i]; i += 1; first = true; }
      if (mark === 'Z') pen.closePath();
      else if (mark === 'M' && first) { const [a, b] = next(2); pen.moveTo(x + a, y + b); first = false; }
      else if (mark === 'M' || mark === 'L') { const [a, b] = next(2); pen.lineTo(x + a, y + b); }
      else if (mark === 'Q') { const [a, b, c, e] = next(4); pen.quadraticCurveTo(x + a, y + b, x + c, y + e); }
      else if (mark === 'C') { const [a, b, c, e, f, g] = next(6); pen.bezierCurveTo(x + a, y + b, x + c, y + e, x + f, y + g); }
      else if (mark === 'O') {
        const [cx, cy, rx, ry] = next(4);
        const turn = Number(marks[i++]);
        for (let q = 0; q <= 48; q += 1) {
          const [a, b] = [Math.cos((q / 48) * TAU) * rx, Math.sin((q / 48) * TAU) * ry];
          pen[q ? 'lineTo' : 'moveTo'](x + cx + a * Math.cos(turn) - b * Math.sin(turn), y + cy + a * Math.sin(turn) + b * Math.cos(turn));
        }
        pen.closePath();
      } else i += 1;
    }
  };
  const p = {
    // A line gone over twice, the second time lighter and a hair beside the first.
    line(d, w = 1.6) {
      for (const [dx, wide] of [[0, 1], [0.35, 0.5]]) {
        pen.save();
        pen.translate(dx * k * 1.6, -dx * k);
        pen.strokeStyle = INK;
        pen.lineWidth = w * k * wide;
        pen.lineCap = pen.lineJoin = 'round';
        pen.beginPath();
        trace(d);
        pen.stroke();
        pen.restore();
      }
    },
    fill(d, dark = 0.82) {
      pen.fillStyle = 'rgba(48,40,34,' + dark + ')';
      pen.beginPath();
      trace(d);
      pen.fill();
    },
    // Hatching inside an outline.
    tone(d, gap = 2.4, lean = 0.9, w = 0.6, wash = 0.05) {
      p.within(d, () => {
        if (wash) p.fill(d, wash);
        pen.strokeStyle = 'rgba(48,40,34,0.62)';
        pen.lineWidth = w * k;
        const [c, n] = [Math.cos(lean), Math.sin(lean)];
        for (let q = -72; q < 72; q += gap) {
          const j = Math.sin(q * 7.3) * gap * 0.16;
          pen.beginPath();
          pen.moveTo(x + (-n * (q + j) - c * 75) * u, y + (c * (q + j) - n * 75) * u);
          pen.quadraticCurveTo(x - n * (q + j * 3) * u, y + c * (q + j * 3) * u, x + (-n * q + c * 75) * u, y + (c * q + n * 75) * u);
          pen.stroke();
        }
      });
    },
    within(d, draw) {
      pen.save();
      pen.beginPath();
      trace(d);
      pen.clip();
      draw();
      pen.restore();
    },
    // What stands behind other things: nothing is drawn where they are.
    behind(shapes, draw) {
      pen.save();
      for (const d of shapes) {
        pen.beginPath();
        pen.rect(x - s, y - s, s * 2, s * 2);
        trace(d);
        pen.clip('evenodd');
      }
      draw();
      pen.restore();
    },
    ring: (a, b, rx, ry = rx, turn = 0, w = 1.6, from = 0, to = TAU) => h.loop(x + a * u, y + b * u, rx * u, ry * u, turn, w * k, from, to),
    dot: (a, b, r) => h.dot(x + a * u, y + b * u, r * u),
    say: (words, a, b, size = 8, turn = -0.06) => h.write(words, x + a * u, y + b * u, size * u, { turn }),
  };
  return p;
}

export const DRAWN5 = {
  // It lifts its own receiver, though its wire ends in the air.
  telephone(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const receiver = 'M-37 -27 C-38 -33 -37 -39 -33 -42 C-29 -45 -24 -45 -18 -43 C-4 -40 10 -37 24 -34 C32 -32 38 -27 38 -18 C38 -14 37 -11 36 -9 C32 -6 22 -8 20 -12 C20 -17 19 -22 15 -25 C4 -29 -6 -32 -16 -34 C-20 -32 -21 -28 -21 -24 C-24 -21 -34 -22 -37 -27 Z';
    const body = 'M-41 18 C-42 24 -40 26 -36 27 L8 37 C13 38 16 36 19 32 L33 10 C35 7 34 5 33 2 L19 -20 C17 -23 14 -24 11 -24 L-10 -28 C-14 -29 -17 -27 -19 -24 Z';
    const side = 'M11 -18 C13 0 16 20 16 35 L19 32 L33 10 C35 7 34 5 33 2 L19 -20 Z';
    const face = oval(-13, 7, 14.5, 15.5, -0.2);
    p.behind([receiver], () => {
      p.line(body, 1.9);
      p.line('M-19 -24 C-12 -20 4 -17 11 -18 L18 -21', 1);
      p.line('M11 -18 C13 0 16 20 16 35', 1);
      p.tone(side, 1.9, 1.05, 0.75, 0.12);
      p.behind([face], () => p.tone('M-41 18 C-42 24 -40 26 -36 27 L8 37 C13 38 16 36 16 34 C16 20 13 0 11 -18 L4 -18.5 C7 -4 9 10 9 21 C-8 19 -26 14 -39 9 Z', 1.9, 0.6, 0.65, 0.1));
      p.line('M-12 -21 C-15 -24 -15 -28 -15 -34 M-8 -20.5 C-10 -24 -10.5 -28 -10.5 -33 M5 -18.5 C3 -21 2.5 -25 2.5 -30 M9 -18.2 C7.5 -21 7 -25 7 -29', 1.2);
      p.line('M-39 21 L10 32 C14 32 16 30 18 27 L34 5', 0.8);
    });
    p.line(receiver, 1.9);
    p.line('M-37 -28 C-33 -24 -25 -23 -21 -26 M20 -13 C24 -9 33 -8 37 -12', 1);
    p.tone('M-37 -27 C-34 -30 -30 -33 -16 -35 C-4 -33 8 -30 18 -27 C25 -24 28 -16 37 -12 L36 -8 L20 -10 L15 -25 L-16 -34 L-21 -24 Z', 1.7, 0.7, 0.75, 0.14);
    p.line('M-28 -41 C-10 -38 8 -34 22 -31', 0.7);
    p.line(face, 1.7);
    p.line(oval(-13, 7, 12.8, 13.8, -0.2), 0.8);
    p.line(oval(-13, 7, 5.6, 6, -0.2), 1);
    for (let q = 0; q < 10; q += 1) {
      const a = 0.95 + (q / 10) * 5.4;
      p.line(oval(-13 + Math.cos(a) * 9.2, 7 + Math.sin(a) * 9.9, 2, 2.15), 0.9);
    }
    p.line('M-10.5 13 L-2 17', 1.2);
    p.line('M-15.5 6 L-10.5 7 M-15 8.5 L-11.5 9', 0.6);
    p.line('M-36 -25 C-45 -18 -44 -1 -32 -2', 1.1);
    p.line('M34 6 C46 4 49 12 43 20 C38 27 36 30 37 38 M35 8 C44 6 47 12 41 19 C36 26 34 30 35 38', 0.9);
    p.line('M34.4 37 L38 37.4 L37.6 40 L34 39.6 Z M34.6 40 C34 43 32 42 31.5 45 M36 40 C36.4 43 35.4 44 36.4 47 M37.4 40 C39 43 40 41.6 41.6 44', 1);
    p.line('M28 40 L25 38.6 M28 44 L25 45 M44 39.6 L47 38 M45 44 L48 45', 0.9);
    p.line('M-42 -36 C-44 -39 -43 -43 -41 -45 M-46 -34 C-49 -39 -48 -45 -45 -48 M42 -22 C44 -20 44 -16 43 -14 M46 -25 C49 -21 49 -15 47 -11', 0.9);
    p.line('M-15.6 -43 C-16 -48 -11.6 -48 -12 -42.2 M6.6 -38.4 C6.2 -43.4 10.6 -43.4 10.4 -37.6', 1.2);
    p.say('hello?', 30, -41, 10);
  },

  // The lady on the screen would like a word, and reaches out for it.
  tellybox(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const front = 'M-35 -11 L14 0 C17 1 18 3 18 6 L17 37 C17 41 15 42 12 41 L-31 31 C-34 30 -35 28 -35 25 L-38 -7 C-38 -10 -37 -11 -35 -11 Z';
    const top = 'M-36 -11 L-14 -26 C-12 -28 -9 -28 -7 -27 L29 -19 C33 -18 34 -16 33 -14 L17 2 L14 0 Z';
    const side = 'M17 2 L33 -15 L32 17 L17 40 Z';
    const screen = 'M-31 -5 C-24 -6 -8 -3 -3 0 C0 2 1 6 1 12 C1 18 0 24 -3 26 C-8 27 -24 23 -28 21 C-32 18 -34 0 -31 -5 Z';
    p.line(front, 1.9);
    p.line('M-36 -11 L-14 -26 C-12 -28 -9 -28 -7 -27 L29 -19 C33 -18 34 -16 33 -14 L32 16 L16 40', 1.8);
    p.line('M17 1 L33 -15', 1.1);
    p.tone(side, 1.8, 1.25, 0.75, 0.13);
    p.behind(['M-24 -13 C-20 -23 4 -18 8 -10 L4 -8 C0 -13 -16 -18 -20 -11 Z'], () => p.tone(top, 3.4, 0.2, 0.5, 0.05));
    p.line('M-25 -14 C-20 -23 5 -18 9 -8 M-21 -13 C-17 -18 1 -14 5 -8 M-25 -14 L-21 -13 M9 -8 L5 -8', 1.2);
    p.line(screen, 1.6);
    p.line('M-29 -3 C-22 -4 -9 -1 -5 1 C-2 4 -1 8 -1 12 C-1 18 -2 22 -5 24 C-10 24 -22 21 -26 19 C-30 15 -31 1 -29 -3 Z', 0.8);
    // She: rolled hair, a neat smile, pearls.
    const hair = 'M-22 11 C-27 9 -26 2 -22 2 C-21 -3 -11 -2 -10 3 C-6 4 -5 11 -10 13 Z';
    const head = 'M-20.5 6 C-20 2 -12 3 -11.5 8 C-11 14 -14 17 -16 17 C-19 16 -21 11 -20.5 6 Z';
    p.behind([head], () => {
      p.tone('M-29 -3 C-22 -4 -9 -1 -5 1 C-2 4 -1 8 -1 12 C-1 18 -2 22 -5 24 C-10 24 -22 21 -26 19 C-30 15 -31 1 -29 -3 Z', 2.4, 0.22, 0.45, 0.07);
      p.tone(hair, 1.1, 1.1, 0.8, 0.3);
      p.line(hair, 1);
    });
    p.line(head, 1);
    p.dot(-18.2, 8.6, 0.65);
    p.dot(-13.8, 9.5, 0.65);
    p.line('M-18.3 12 C-17 14.4 -15 14.6 -13.8 13', 0.9);
    p.line('M-18 16 L-18.5 18 C-22 18 -24 18.5 -25 19.5 M-14 17 L-13.5 19 C-10 20 -8 21.5 -7.5 24', 0.9);
    // Her reach, out over the frame.
    p.line('M-23 11 C-29 4 -32 14 -37 8 C-41 3 -45 5 -46 8 C-47 11 -43 12 -42.6 9 M-23 15 C-29 11 -31 21 -37 16 C-41 13 -47 14 -47 19 C-46 22 -42 21 -43 18', 1.3);
    p.line('M-45 1 L-47 -2 M-41 1 L-41 -3 M-46 25 L-48 27 M-41 24 L-40 27', 0.8);
    p.line('M5 7 L14 9 M5 10 L14 12 M5 13 L14 15 M5 16 L14 18', 0.9);
    p.line(oval(9.5, 24, 3.8, 4), 1.3);
    p.line(oval(9.2, 34, 3.8, 4), 1.3);
    p.line('M9.5 24 L11.5 21.5 M9.2 34 L7 32', 1.1);
    p.line('M-22 25 L-8 28 L-8 32 L-22 29 Z', 0.9);
    p.line('M-20 27.5 L-10 30', 0.7);
    // The loop on its roof.
    p.line('M-2 -23.5 C0 -25 1.6 -26 2 -28 L4.4 -28 C5 -26 6 -25 8 -23 C5 -20.6 1 -21 -2 -23.5 Z', 1.1);
    p.line(oval(3, -38, 14, 10.5, 0.08), 1.4);
    p.line(oval(3, -36.6, 11.4, 8.6, 0.08), 0.8);
    p.line('M32 14 C40 18 47 24 43 30 C38 35 32 29 37 25 C43 21 48 32 34 41', 1.1);
    p.line('M34 38 L36 43 L31 46 L28 42 Z M29 43 L25 44 M31 46 L27 48', 1.1);
    p.say('sitting comfortably?', -17, 45, 6.6, 0.1);
  },

  // Tin, clockwork, and very cross with a pencil.
  tinpot(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const dome = 'M-26 -26 C-27 -51 6 -51 5 -26 C0 -22 -20 -22 -26 -26 Z';
    const skirt = 'M-28 -3 C-20 2 0 2 8 -3 L18 35 C6 43 -28 43 -39 35 Z';
    const bust = 'M-26 -15 C-18 -11 -2 -11 5 -15 L8 -3 C0 2 -20 2 -28 -3 Z';
    p.line(dome, 1.8);
    p.line('M-10.5 -44 C-17 -40 -20 -33 -20 -24 M-10.5 -44 C-5 -40 -3 -33 -3 -23', 0.7);
    p.tone('M-26 -26 C-27 -40 -20 -46 -13 -45 C-20 -38 -19 -30 -17 -23 Z', 1.7, 0.9, 0.7, 0.12);
    p.line('M-21 -43 L-22 -47 L-18 -48 L-17 -45 M-1 -44 L1 -48 L4 -46 L2 -42', 1.1);
    p.line('M-26 -26 C-27 -22 -26 -18 -26 -15 M5 -26 C6 -22 5 -18 5 -15', 1.4);
    p.line('M-27 -21 C-19 -17 -2 -17 6 -21 M-27 -18 C-19 -14 -2 -14 6 -18', 0.9);
    p.line(bust, 1.5);
    p.line('M-22 -13 L-24 -1 M-17 -12 L-18 0.4 M-12 -11.6 L-12 0.8 M-6 -11.8 L-5 0.6 M1 -13.4 L1.4 -12', 0.7);
    p.line(skirt, 1.8);
    p.line('M-39 35 C-40 38 -40 40 -39 42 C-28 50 6 50 18 42 C19 40 19 38 18 35', 1.8);
    p.tone('M-39 35 C-28 43 6 43 18 35 L18 42 C6 50 -28 50 -39 42 Z', 1.3, 0.5, 0.8, 0.22);
    p.line('M-20 0 L-27 40 M-10 1 L-11 41 M0 0 L6 40', 0.8);
    p.tone('M-28 -3 L-20 0 L-27 40 L-39 35 Z M-26 -26 L-19 -23 L-20 0 L-28 -3 Z', 1.9, 1.0, 0.65, 0.1);
    for (const [a, b] of [[-27, -32], [-15.5, -18.5], [-5, -3], [5, 11]]) for (let q = 0; q < 4; q += 1) {
      const v = (q + 0.6) / 4.1;
      const [cx, cy] = [a + (b - a) * v, 1 + v * 36 + (a < -20 || a > 0 ? -2 : 1)];
      p.line(oval(cx, cy, 2, 2.2), 0.9);
      p.dot(cx - 0.6, cy + 0.6, 0.7);
    }
    // One eye, one plunger, one whisk, all pointing at the enemy.
    p.line('M2 -36 L17 -39 M2 -34 L17 -37', 1);
    p.line('M7 -40 L8 -33 M10 -41 L11 -34', 0.8);
    p.line(oval(21, -38.5, 4.4, 4.4), 1.5);
    p.dot(22.8, -38.6, 1.8);
    p.line(oval(3, -9, 3, 3), 1.2);
    p.line('M6 -10 L27 -14 M6 -8 L27 -12', 1);
    p.line('M27 -15 C30 -16 32 -18 33 -20 L36 -7 C33 -8 30 -10 28 -11 Z', 1.4);
    p.line('M7 -3 L21 -1 M21 -1 C25 -5 30 -3 32 1 C28 4 23 3 21 -1 M21 -1 L32 1', 1);
    // Its key.
    p.line('M-31.5 9 L-39 7.4 M-31.8 7 L-39 5.4', 1.2);
    p.line(oval(-41, 1.4, 4, 5.2, -0.25) + oval(-42.4, 11.6, 4, 5.2, -0.25), 1.5);
    p.line(oval(-41, 1.4, 1.7, 2.6, -0.25) + oval(-42.4, 11.6, 1.7, 2.6, -0.25), 0.8);
    p.line('M-47 -7 C-44 -11 -40 -12 -36 -10 M-37 -12.5 L-35.5 -10 L-38 -8', 0.9);
    // The enemy.
    p.line('M41 6 L46 8 L38 36 L33 34 Z', 1.4);
    p.line('M43.5 7 L35.5 35', 0.7);
    p.line('M33 34 L33 43 L38 36 M40 10 L45 12', 1.1);
    p.fill('M33 39 L33 43 L35.5 40 Z');
    p.line('M29 14 L26 12 M28 21 L24 21 M27 28 L23 30', 0.9);
    p.say('have at you!', 28, -27, 6.6, -0.05);
  },

  // Its light finds shadows that have nobody to belong to.
  torch(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const queen = 'M3 15 C3 12 7 12 7 8 L8 -2 C5 -3 6 -6 8 -6 L6 -11 L9 -9 L10.5 -12 L12 -9 L15 -11 L13 -6 C15 -6 16 -3 13 -2 L14 8 C14 12 18 12 18 15 C15 18 6 18 3 15 Z';
    const pool = oval(17, -8, 31, 23, -0.38);
    const head = 'M-19 14 L-8 4 C-4 6 0 13 1 19 L-13 25 C-17 23 -20 18 -19 14 Z';
    p.behind([queen, head], () => {
      p.line(pool, 0.9);
    });
    // Round the light, the dark.
    p.behind([pool, head], () => p.tone(oval(16, -8, 33.8, 28, -0.38), 1.5, 0.9, 0.65, 0.09));
    // The shadow: two ears, a tail, and it waves.
    const beast = 'M20 5 C19 -2 21 -7 24 -10 C21 -14 21 -19 23 -25 L27 -21 C29 -22 31 -22 33 -20 L37 -23 C38 -17 37 -13 34 -10 C36 -9 38 -11 40 -16 L43 -15 C43 -9 39 -5 36 -4 C37 0 36 4 34 5 C40 5 41 1 41 -2 L43 -1 C44 6 38 9 33 8 L21 8 C20 8 20 6 20 5 Z';
    const eyes = oval(26.8, -16.5, 1.3, 1.6) + oval(32, -15.9, 1.3, 1.6);
    p.behind([eyes, queen], () => {
      p.fill(beast, 0.42);
      p.tone(beast, 1.2, 0.8, 0.8, 0);
      p.line(beast, 0.9);
      p.tone('M17 12 L24 7.6 L36 8 L19 16.4 Z', 1.1, 0.8, 0.8, 0.3);
    });
    p.line('M45 -20 C47 -18 47 -15 46 -13 M39 -20 C40 -21 42 -21 43 -20', 0.8);
    p.line(queen, 1.4);
    p.line('M7 8 C9 10 12 10 14 8 M8 -2 C10 -1 12 -1 13 -2 M4 13 C8 15 14 15 17 13', 0.8);
    p.tone('M11 -8 L15 -11 L13 -6 L16 -4 L13 -2 L14 8 L18 15 L11 17 Z', 1.3, 1.1, 0.6, 0.1);
    // The torch itself.
    p.line(head, 1.8);
    p.line(oval(-3.5, 11.5, 4, 8.6, -0.5), 1.4);
    p.line('M-12 8 C-8 12 -6 18 -7 22 M-14 10 C-10 14 -9 19 -9 23', 0.9);
    const grip = 'M-19 14 C-20 18 -17 23 -13 25 L-37 38 C-41 37 -44 31 -42 28 Z';
    p.line(grip, 1.7);
    p.line('M-23 17 C-23 21 -21 25 -18 27 M-27 19 C-27 23 -25 28 -22 30 M-31 21.5 C-31 26 -29 30 -26 32 M-35 24 C-35 28 -33 33 -30 34', 0.8);
    p.tone('M-41 34 L-15 19 L-13 25 L-37 38 Z M-14 19 L-1 13 L1 19 L-13 25 Z', 1.5, 0.95, 0.7, 0.13);
    p.line('M-42 28 L-46 31 C-48 34 -45 40 -42 40.5 L-37 38', 1.6);
    p.line(oval(-47, 39, 2.4, 3.4, 0.7), 1.1);
    p.line('M-30 21 L-25 18 L-24 20 L-29 23 Z', 1.2);
    p.say('whose shadow?', 18, 37, 8.4);
  },

  // It keeps the rain in.
  umbrella(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const canopy = 'M-43 -10 C-40 -32 -20 -43 0 -43 C20 -43 40 -32 43 -10 Q35 -14 26 -4 Q13 -9 0 -2 Q-13 -9 -26 -4 Q-35 -14 -43 -10 Z';
    p.line(canopy, 1.9);
    p.line('M-1 -43 L-0.6 -49 L0.6 -49 L1 -43', 1.3);
    p.line('M0 -43 C-15 -36 -24 -20 -26 -4 M0 -43 C0 -30 0 -16 0 -2 M0 -43 C15 -36 24 -20 26 -4', 1);
    p.tone('M0 -43 C15 -36 24 -20 26 -4 Q35 -14 43 -10 C40 -32 20 -43 0 -43 Z', 1.5, 1.0, 0.8, 0.18);
    p.tone('M0 -43 C0 -30 0 -16 0 -2 Q13 -9 26 -4 C24 -20 15 -36 0 -43 Z', 2.4, 1.2, 0.6, 0.09);
    p.tone('M-43 -10 Q-35 -14 -26 -4 C-24 -20 -15 -36 0 -43 C-20 -43 -40 -32 -43 -10 Z', 3.2, 0.7, 0.45, 0.03);
    for (const a of [-26, 26, -43, 43]) p.dot(a, Math.abs(a) > 30 ? -9.4 : -3.4, 0.9);
    // Its own small cloud.
    const cloud = 'M-19 13 C-26 12 -25 4 -18 5 C-17 -1 -8 -1 -6 3 C-2 -1 7 0 8 4 C14 1 20 5 18 9 C21 13 16 15 13 13 Z';
    p.line(cloud, 1.3);
    p.tone('M-19 13 C-12 8 6 13 18 9 L18 14 L-19 14 Z', 1.6, 0.4, 0.6, 0.1);
    p.behind([cloud], () => p.line('M-1.1 -2 L-1.1 27 M1.1 -2 L1.1 27', 1.1));
    // The handle asks a question.
    p.line('M-2.6 26.6 L2.6 26.6 L2.6 30 L-2.6 30 Z', 1.2);
    p.line('M-1.6 30 C-2 35 8 34 8 40 C8 46 -4 47 -6 40 L-9.5 41 C-7 51 12 50 12 40 C12 32 2 33 1.8 30', 1.4);
    p.tone('M2 31 C8 33 12 36 12 40 C12 50 -4 51 -9 42 C-4 48 8 47 8 40 Z', 1.2, 0.8, 0.7, 0.16);
    p.line('M-18 17 L-19.5 22 M-11 18 L-13 25 M-6 16 L-7 20 M6 17 L4.5 22 M12 17 L10 25 M-15 28 L-16.5 33 M-8 27 L-9 31 M7 26 L6 30 M15 28 L13.5 33 M-21 26 L-22 30', 1);
    p.line('M-24 38 C-21 36 -15 36 -13 38 M16 38 C18 36 23 36 26 38 M-19 35 L-21 32 M21 35 L23 32', 0.8);
    p.say('rain included', 32, 46.5, 6.3);
  },

  // Three sisters in the mist. They have noticed.
  witchball(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const ball = oval(0, -13, 33, 33);
    const claws = ['M-31 13 C-35 7 -34 2 -29 0 C-29 6 -26 9 -23 13 Z', 'M31 13 C35 7 34 2 29 0 C29 6 26 9 23 13 Z', 'M-3.6 24 C-4.4 19 -2 16 0.6 14.4 C1.6 17 3.6 20 4.4 24 Z'];
    p.behind(claws, () => {
      p.line(ball, 1.9);
      p.tone('M23 -37 C37 -20 33 8 8 19 C-8 22 -22 17 -28 5 C-10 17 24 8 23 -37 Z', 1.8, 0.75, 0.65, 0.1);
    });
    // Each: a crooked hat with a wide brim, hair, a nose, and a cloak down to the mist.
    const pot = 'M-7.6 1 C-10 12 10 12 7.6 1 C5 -1 -5 -1 -7.6 1 Z';
    const three = [[-15, -4, 1, -1], [15, -4, 1, 1], [0, -14, 1.15, 1]].map(([a, b, z, way]) => {
      const at = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, i, j) => (a + Number(i) * z * way).toFixed(2) + ' ' + (b + Number(j) * z).toFixed(2));
      return {
        hat: at('M-8 -3 C-5 -4 -4 -5 -3.4 -6 C-3 -11 -2 -14 1 -18 C2 -20 5 -20 6 -17 C4 -17 3.4 -15 3.4 -13 L3.8 -6 C5 -5 6 -4 8 -3.6 C4 -1 -4 -1 -8 -3 Z'),
        face: at('M-3 -2 C-4 2 -2 5 0 5.4 C2 5 3 3.6 3 2.4 L5.4 1.8 L3.2 -0.4 L3 -2 Z'),
        cloak: at('M-3.4 -2 C-6 3 -8 8 -8 15 L8 15 C8 9 6 4 3.4 2 L0 5 Z'),
        marks: at('M-3.4 -7 C-1 -6 2 -6 3.6 -7 M0.2 3.4 C1 4 2 3.8 2.6 3'),
        eyes: [[-0.9, 0.3], [1.5, 0.2]].map(([i, j]) => [a + i * z * way, b + j * z]),
      };
    });
    three.forEach((one, i) => p.behind(i === 2 ? [pot, one.face, one.hat, three[0].hat, three[1].hat, three[0].cloak, three[1].cloak] : [pot, one.face, one.hat], () => {
      p.fill(one.cloak, 0.3);
      p.tone(one.cloak, 1.2, 1.2, 0.8, 0);
      p.line(one.cloak, 1);
    }));
    for (const one of three) {
      p.fill(one.hat, 0.55);
      p.line(one.hat, 1);
      p.line(one.face, 0.9);
      p.line(one.marks, 0.7);
      for (const [i, j] of one.eyes) p.dot(i, j, 0.62);
    }
    p.line(pot, 1.2);
    p.tone(pot, 1.2, 0.7, 0.8, 0.25);
    p.line('M-7.6 1 C-5 3.4 5 3.4 7.6 1', 0.9);
    // Mist, and the window on the glass.
    p.line('M-27 -22 C-20 -28 -14 -20 -8 -27 C-4 -31 2 -30 3 -27 M10 -31 C16 -34 20 -28 26 -27 M-22 8 C-14 4 -10 12 -3 10 M8 11 C13 8 18 11 23 6', 0.8);
    p.line('M-24 -26 C-21 -33 -15 -38 -9 -40 L-8 -36 C-13 -34 -18 -30 -20 -25 Z M-26 -18 C-26.5 -16 -27 -14 -27 -12', 0.9);
    // What holds it up.
    for (const d of claws) p.line(d, 1.4);
    p.tone(claws.join(' '), 1.4, 1.1, 0.7, 0.14);
    p.behind([claws[2]], () => {
      p.line('M-30 13 C-18 25 18 25 30 13 M-28 17 C-16 29 16 29 28 17', 1.4);
      p.tone('M-30 13 C-18 25 18 25 30 13 L28 17 C16 29 -16 29 -28 17 Z', 1.5, 0.3, 0.7, 0.16);
    });
    p.line('M-28 17 C-27 26 -35 27 -39 32 C-41 35 -38 37 -35 35 C-30 32 -21 31 -20 22 M28 17 C27 26 35 27 39 32 C41 35 38 37 35 35 C30 32 21 31 20 22 M-4 25 C-3 32 -6 35 -6 39 C-5 42 6 42 7 39 C7 35 4 32 5 25', 1.4);
    p.say('they look back', 0, 47.6, 7, 0);
  },

  // Let go of it and it falls, only the other way.
  yoyo(pen, x, y, s, h) {
    const p = sheet(pen, x, y, s, h);
    const [near, nearRim, farRim, far] = [oval(-9, -8, 25.5, 26.5, 0.3), oval(-5.5, -11, 26.8, 27.6, 0.3), oval(3, -17.6, 26.8, 27.6, 0.3), oval(6.5, -20, 25.2, 26, 0.3)];
      p.behind([near, nearRim], () => {
      p.behind([farRim], () => { p.line(far, 1.8); p.tone(far, 1.8, 0.9, 0.6, 0.08); });
      p.line(farRim, 1.6);
      // Between the halves: the dark, and the string on its spool.
      const spool = oval(0.6, -14.8, 24.2, 25, 0.3);
      p.behind([spool], () => p.tone(farRim, 0.95, 0.75, 0.9, 0.45));
      p.line(spool, 1.1);
      p.line(oval(-0.9, -13.8, 24.4, 25.2, 0.3), 0.7);
      p.line('M20 -2 L31 30 M20.8 -2 L31.8 30', 1);
    });
    p.behind([near], () => { p.line(nearRim, 1.8); p.tone(nearRim, 2.2, 0.9, 0.6, 0.08); });
    p.line(near, 1.6);
    p.line(oval(-9, -8, 17, 17.7, 0.3), 1.2);
    p.behind([oval(-9, -8, 5, 5.2)], () => {
      p.tone(oval(-9, -8, 17, 17.7, 0.3), 1.7, 0.8, 0.65, 0.12);
      p.line(oval(-9, -8, 10.5, 11, 0.3), 0.9);
    });
    p.line(oval(-9, -8, 4.6, 4.8), 1.4);
    p.line('M-11.5 -6.6 L-6.5 -9.4', 1.3);
    const words = 'UP IS ONLY A HABIT * ';
    pen.save();
    pen.fillStyle = INK;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '600 ' + (s * 0.058).toFixed(1) + 'px Georgia, serif';
    [...words].forEach((letter, i) => {
      const a = -Math.PI / 2 - 1.9 + (i / words.length) * TAU;
      pen.save();
      pen.translate(x + (-9 + Math.cos(a) * 21.2) * s / 100, y + (-8 + Math.sin(a) * 22) * s / 100);
      pen.rotate(a + Math.PI / 2);
      pen.fillText(letter, 0, 0);
      pen.restore();
    });
    pen.restore();
    p.line(oval(31.5, 30.5, 1.3, 1.3), 1.4);
    p.line(oval(33, 38, 12, 6.8, 0.12), 1.4);
    p.line(oval(33, 38, 10.8, 5.7, 0.12), 0.7);
    p.line('M-26 22 L-26 29 M-17 24 L-17 36 M-8 24 L-8 33 M1 23 L1 38 M10 21 L10 28', 1);
    p.line('M-43 0 L-43 -26 M-47 -21 L-43 -27 L-39 -21', 1.1);
    p.say('falls up', -20, 46, 9);
  },
};
