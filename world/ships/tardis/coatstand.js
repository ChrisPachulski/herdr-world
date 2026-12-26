// The coat stand inside the doors, against the wall right of them (frame 34): a bentwood stand in dark
// brown wood, its pole on four curled legs with a ring round them, a turned finial at the top and under
// it six hooks bent out and down and curled up at their tips, rubbed pale where coats have hung. On the
// one by the wall hangs a long brown coat, its collar up and one pocket heavier than the other.
import { THREE } from '../../../storyboard/rig.js';
import { TAU } from './kit.js';
import { M, look, shade, yard, sector, ball } from './ironwork.js';
import { plain } from './worn.js';
import { LANDING, COAT } from './plan.js';

const TALL = 1.9;                                   // the top of the finial above the landing
const HOOKS = { count: 6, y: 1.66, reach: 0.25 };   // the hooks: how many, where they leave the pole, how far out; the first toward the wall
const WOOD = look('#6B4E34', 0, 0.55);
const CLOTH = look('#A6845C', 0, 0.08);
const LINING = look('#5A2A1C', 0, 0.3);

///////////////
// Shapes
///////////////

const out = (a, r, y) => [r * Math.sin(a), r * Math.cos(a), y];
// One leg: out from the pole, down in an S to the floor, and a small curl at its foot.
const leg = (a) => [[0.03, 0.62], [0.07, 0.5], [0.15, 0.34], [0.24, 0.16], [0.3, 0.05], [0.35, 0.025], [0.39, 0.05], [0.385, 0.09], [0.36, 0.085]].map(([r, y]) => out(a, r, y));
// One hook: out from the pole and down, round the bottom of its bend, up, and curled outward at its tip.
const hook = (a, y, reach) => [[0.02, 0.1], [0.07, 0.07], [reach * 0.45, -0.04], [reach * 0.75, -0.1], [reach * 0.95, -0.05], [reach, 0.04], [reach * 0.93, 0.11], [reach * 0.99, 0.15], [reach * 1.08, 0.14], [reach * 1.12, 0.09]].map(([r, h]) => out(a, r, y + h));

// The coat, hung by its loop at (0, d, top): x across it, y toward the wall, folds deepening to its hem.
function coat(c, d, top, long) {
  const [rows, round] = plain ? [10, 16] : [24, 44];
  const ease = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  const point = (v, b) => {
    const wide = 0.052 + 0.115 * ease(0.02, 0.17, v) + 0.03 * ease(0.4, 1, v);
    const deep = 0.03 + 0.035 * ease(0.02, 0.2, v) + 0.012 * ease(0.5, 1, v);
    const fold = ease(0.08, 0.7, v);
    const wave = 1 + fold * (0.2 * Math.sin(b * 7 + 1.3 * Math.sin(v * 3) + 0.6) + 0.1 * Math.sin(b * 11 - v * 2.2)) - 0.3 * ease(0.05, 0.3, v) * Math.exp(-(((b - 4.75) / 0.13) ** 2));
    return [Math.cos(b) * wide * wave + 0.012 * v * Math.sin(v * 4), d + Math.sin(b) * deep * (0.6 + 0.4 * wave) * (1 + 0.5 * fold * Math.sin(b * 7 + 0.6)), top - v * long - 0.018 * Math.sin(b * 2 + 0.7) * v];
  };
  const ids = [];
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= round; j += 1) {
    const [v, b] = [i / rows, (j / round) * TAU];
    const p = point(v, b);
    const [q0, q1, s0, s1] = [point(v, b - 0.04), point(v, b + 0.04), point(Math.max(0, v - 0.01), b), point(Math.min(1, v + 0.01), b)];
    const n = new THREE.Vector3(...q1).sub(new THREE.Vector3(...q0)).cross(new THREE.Vector3(...s0).sub(new THREE.Vector3(...s1))).normalize();
    const hollow = 0.5 + 0.5 * Math.sin(b * 7 + 1.3 * Math.sin(v * 3) + 0.6);
    ids.push(c.vertex(p, n.toArray(), [(b / TAU) * 0.9, v * long], shade(CLOTH, 0.82 + 0.3 * hollow), 0.45 + 0.55 * hollow));
  }
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < round; j += 1) {
    const [a, b, e, f] = [i * (round + 1) + j, i * (round + 1) + j + 1, (i + 1) * (round + 1) + j + 1, (i + 1) * (round + 1) + j];
    c.tri(ids[a], ids[f], ids[e]);
    c.tri(ids[a], ids[e], ids[b]);
  }
  // Its sleeves, empty and turned in at the cuff; its collar, stood up; the lapels' edge; its buttons and a pocket's flap.
  for (const s of [-1, 1]) {
    c.pipe([[s * 0.13, d - 0.01, top - 0.13], [s * 0.185, d - 0.02, top - 0.22], [s * 0.2, d - 0.035, top - 0.45], [s * 0.185, d - 0.05, top - 0.68], [s * 0.178, d - 0.052, top - 0.76]], (u) => 0.05 - 0.012 * u + 0.004 * Math.sin(u * 17 + s), shade(CLOTH, 0.95), plain ? 7 : 14, plain ? 8 : 26);
    c.pipe([[s * 0.178, d - 0.052, top - 0.755], [s * 0.178, d - 0.052, top - 0.7]], 0.043, shade(CLOTH, 0.8), plain ? 7 : 14, 2);
    c.pipe([[s * 0.05, d + 0.035, top - 0.02], [s * 0.075, d - 0.01, top - 0.03], [s * 0.05, d - 0.052, top - 0.075], [s * 0.012, d - 0.078, top - 0.3]], (u) => 0.022 - 0.012 * u, shade(CLOTH, 1.15), 8, 16);
    c.plate(s * 0.1 - 0.045, s * 0.1 + 0.045, d - 0.1, d - 0.08, top - 0.72, top - 0.685, shade(CLOTH, 0.9), 0.004, shade(CLOTH, 1.2));
  }
  c.pipe([[-0.05, d + 0.035, top - 0.015], [0, d + 0.05, top - 0.005], [0.05, d + 0.035, top - 0.015]], 0.022, LINING, 8, 8);
  if (!plain) for (let k = 0; k < 4; k += 1) ball(c, 0.03, d - 0.085, top - 0.34 - k * 0.11, 0.009, M.black, 9);
  c.pipe([[-0.012, d + 0.03, top], [0, d + 0.012, top + 0.035], [0.012, d + 0.03, top]], 0.0025, M.strap, 5, 8);
}

///////////////
// The stand
///////////////

export function build({ zones }) {
  const stand = new THREE.Group();
  stand.name = 'tardis-coatstand';
  stand.position.set(COAT[0], LANDING, COAT[1]);
  zones.console.add(stand);
  const wood = yard(stand, 'tardis-coatstand', { keep: true });
  const [sides, segs] = plain ? [6, 12] : [8, 18];
  wood.metal(sector(0), (c) => {
    // The pole, turned: a foot, a bead where the ring's stays meet it, a collar over the hooks, a ball and a spire.
    c.turned(0, 0, [[0.03, 0.42, WOOD, 0.6], [0.036, 0.46, WOOD, 0.9], [0.034, 0.6, WOOD, 1], [0.043, 0.63, WOOD, 1], [0.043, 0.65, shade(WOOD, 1.3), 1], [0.032, 0.68, WOOD, 0.9], [0.027, 1.1, WOOD, 1], [0.026, 1.5, WOOD, 1], [0.04, 1.54, WOOD, 1], [0.046, 1.6, WOOD, 1], [0.046, 1.78, WOOD, 0.9], [0.034, 1.8, shade(WOOD, 1.3), 1], [0.02, 1.81, WOOD, 0.8], [0.018, 1.822, WOOD, 0.8], [0.035, 1.84, WOOD, 1], [0.043, 1.858, shade(WOOD, 1.2), 1], [0.035, 1.876, WOOD, 1], [0.014, 1.888, WOOD, 1], [0, TALL + 0.02, WOOD, 1]], plain ? 10 : 24);
    // Four curled legs, and the ring that holds them, bent from one length of wood.
    for (let i = 0; i < 4; i += 1) c.pipe(leg((i / 4) * TAU + Math.PI / 4), (u) => 0.028 - 0.011 * u, shade(WOOD, 0.9 + 0.08 * i), sides, segs, { open: 1.2 });
    c.pipe(Array.from({ length: 25 }, (_, i) => out((i / 24) * TAU, 0.17, 0.3)), 0.014, WOOD, sides, plain ? 20 : 36, { open: 1.2 });
    // The six hooks, all at one height, evenly round the pole, their tips rubbed.
    for (let i = 0; i < HOOKS.count; i += 1) {
      const points = hook((i * TAU) / HOOKS.count, HOOKS.y, HOOKS.reach);
      c.pipe(points, (u) => 0.021 - 0.01 * u, WOOD, sides, segs, { open: 1.2 });
      ball(c, ...points.at(-1), 0.0135, shade(WOOD, 1.6), 10);
    }
    coat(c, HOOKS.reach * 0.9, HOOKS.y - 0.035, 1.18);
  });
  wood.done();
  return {};
}
