// What the console's panels are set in, in the room's own metres: the pierced pedestal on its bolted ring,
// the louvred bowl, the cream collar with its slots cut through it and the lamps burning behind them, the
// coral that has grown up over the lot, the padding along the rim by the seat, the drum at the rotor's
// foot with its brass cymbals, the two crazed saucers, and the housing over the glass with its six lamps.
import { THREE } from '../../../../storyboard/rig.js';
import { M, TAU, hash, look, lit, mix, ribbed, forge, rect, rounded } from './forge.js';
import { LAMPS } from './light.js';
import { engraved } from './faces.js';

const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const SECTION = Math.PI / 3;
// Where a turned thing's paint meets itself: behind a coral leg.
const UNDERLEG = { from: Math.PI / 6, to: Math.PI / 6 + TAU };

///////////////
// Pedestal and bowl
///////////////

export function pedestal(f, pierced, clearOf) {
  // The ring it is bolted to the deck by.
  f.turned([[0.575, 0, M.iron, 0.4], [0.575, 0.012, M.dull], [0.568, 0.018, M.edge], [0.505, 0.02, M.bronze], [0.498, 0.026, M.edge], [0.498, 0.046, M.bronze], [0.49, 0.052, M.edge], [0.462, 0.054, M.bronze, 0.6]], M.bronze, 72);
  for (let i = 0; i < 30; i += 1) { const a = ((i + 0.5) / 30) * TAU; f.at(...polar(a, 0.538, 0.019), [0, a, 0], 1, () => f.nut(0, 0, 0, 0.0095, i % 7 === 3 ? M.brass : M.dull)); }
  // The pierced drum, and what burns in it: six amber tubes about a wound copper heart.
  pierced.turned([[0.462, 0.05, M.plate, 0.8], [0.442, 0.345, M.plate, 0.7]], M.plate, 72);
  f.turned([[0.2, 0.03, M.deep, 0.5], [0.19, 0.36, M.deep, 0.4]], M.deep, 20);
  for (let k = 0; k < 7; k += 1) f.at(0, 0.06 + k * 0.042, 0, null, 1, () => f.ring(0.215, 0.017, k % 3 === 1 ? M.brass : ribbed(M.copper, 260), 30, 6));
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * TAU;
    f.at(...polar(a, 0.33, 0.06), null, 1, () => {
      f.cyl(0.015, 0.013, -0.01, 0.02, M.brass, 10);
      f.turned([[0.011, 0.02], [0.011, 0.24]], i % 5 === 2 ? lit('#7CE8C0', 1.4) : lit('#FFB45A', 1.7), 10);
      f.cyl(0.013, 0.015, 0.24, 0.27, M.brass, 10);
    });
  }
  // Twelve posts, riveted, a clamped hose down every other one.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    f.at(0, 0, 0, [0, a, 0], 1, () => {
      f.at(0, 0.198, 0.46, [Math.PI / 2 + 0.06, 0, 0], 1, () => {
        f.plate(rect(0.046, 0.296, 0.004), -0.012, 0.014, M.bronze, { bevel: 0.003, edge: M.edge });
        f.plate(rect(0.022, 0.262, 0.004), 0.013, 0.02, M.dull, { bevel: 0.002 });
        for (const z of [-0.13, -0.045, 0.045, 0.13]) f.screw(0, z, 0.02, 0.0055);
      });
      if (i % 2 === 0 && !clearOf?.(a)) {
        const s = i % 4 ? 1 : -1;
        f.pipe([[s * 0.05, 0.35, 0.42], [s * 0.052, 0.27, 0.476], [s * 0.056, 0.12, 0.488], [s * 0.062, 0.05, 0.53], [s * 0.07, 0.026, 0.63], [s * 0.05 + 0.04, 0.02, 0.72], [s * 0.05 + 0.05, -0.01, 0.76]], 0.015, ribbed(i % 4 ? M.rubber : M.copper, 210), { sides: 9, segs: 34 });
        f.at(s * 0.05 + 0.05, 0, 0.758, null, 1, () => { f.turned([[0.034, 0, M.dull, 0.5], [0.034, 0.005, M.edge], [0.022, 0.01, M.bronze], [0.0205, 0.02, M.brass], [0.0165, 0.022, M.edge]], M.bronze, 22); for (let q = 0; q < 4; q += 1) f.nut(0.0285 * Math.sin(q * 1.571 + 0.4), 0.0285 * Math.cos(q * 1.571 + 0.4), 0.006, 0.0048, M.brass, false); });
      for (const y of [0.1, 0.24]) f.at(s * 0.055, y, 0.484, null, 1, () => { f.ring(0.0175, 0.0035, M.steel, 14, 5); });
      }
    });
  }
}

// The bowl: nine louvres turned in under the collar, the dark between them lit a little from within.
const BOWL = [[0.36, 0.345], [0.44, 0.352], [0.544, 0.372], [0.64, 0.405], [0.728, 0.45], [0.8, 0.5], [0.856, 0.56], [0.888, 0.612], [0.904, 0.665]];
export function bowl(f, sides = 72) {
  const curve = new THREE.CatmullRomCurve3(BOWL.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const profile = [];
  const N = 10;
  for (let k = 0; k < N; k += 1) {
    const [a, b, c] = [k / N, (k + 0.62) / N, (k + 0.98) / N].map((u) => curve.getPointAt(u));
    const t = curve.getTangentAt((k + 0.5) / N);
    const [nr, ny] = [t.y, -t.x];                   // out of the bowl's face
    profile.push([a.x + nr * -0.008, a.y + ny * -0.008, k % 3 === 1 ? lit('#5A2C0C', 0.7) : M.deep, 0.3], [a.x + nr * 0.02, a.y + ny * 0.02, M.bronze, 0.7], [a.x + nr * 0.025 + t.x * 0.006, a.y + ny * 0.025 + t.y * 0.006, M.edge, 1], [b.x + nr * 0.012, b.y + ny * 0.012, M.brass, 0.9], [c.x - nr * 0.012, c.y - ny * 0.012, M.deep, 0.35]);
  }
  f.turned(profile, M.plate, sides);
  // Two riveted bands, and a lead looped up into it here and there.
  for (const [r, y] of [[0.505, 0.36], [0.905, 0.655]]) f.turned([[r + 0.008, y - 0.014, M.dull, 0.6], [r + 0.02, y - 0.01, M.edge], [r + 0.024, y + 0.004, M.bronze], [r + 0.012, y + 0.012, M.edge, 0.7]], M.bronze, sides);
  for (let i = 0; i < 5; i += 1) {
    const b = (i / 5) * TAU + 0.55;
    const line = [[0.9, 0.6], [0.86, 0.5], [0.76, 0.42], [0.64, 0.365], [0.52, 0.32]].map(([r, y], j) => polar(b + 0.06 * j * (i % 2 ? 1 : -1), r, y));
    f.pipe(line, 0.009 + 0.003 * (i % 2), i % 2 ? M.rubber : M.cloth, { sides: 8, segs: 26 });
    f.at(...line[0], null, 1, () => f.ball(0.017, M.brass, 12));
  }
}

///////////////
// The collar
///////////////

// Its line from the foot up over the rounded lip, [r, y].
const COLLAR = [[0.896, 0.66], [0.96, 0.675], [1.008, 0.7], [1.044, 0.735], [1.064, 0.775], [1.072, 0.815], [1.068, 0.855], [1.052, 0.89], [1.028, 0.915], [1.0096, 0.94], [1.0096, 0.965], [0.996, 0.99], [0.968, 1.003], [0.944, 0.993], [0.928, 0.975]];
const SLOTS = 108;
const [FOOT, HEAD] = [0.742, 0.866];
export function collar(f, sides = 120) {
  const curve = new THREE.CatmullRomCurve3(COLLAR.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const fine = Array.from({ length: 241 }, (_, i) => curve.getPointAt(i / 240));
  const atY = (y) => { let best = fine[0]; for (const p of fine) if (p.y <= y && p.x > 0.95) best = p; return best; };
  const run = (from, to, n) => { const [a, b] = [fine.findIndex((p) => p.x > 0.8 && p.y >= from), to === null ? 240 : fine.findIndex((p) => p.y >= to)]; return Array.from({ length: n + 1 }, (_, i) => { const p = fine[Math.round(mix(a, b, i / n))]; return [p.x, p.y]; }); };
  // Under the slots, with two scored grooves; over them, a brass bead and the lip, rubbed to bronze where hands rest.
  f.turned([...run(0.66, FOOT, 7).map(([r, y], i) => [r, y, M.cream, 0.45 + 0.08 * i]), [atY(FOOT).x, FOOT, M.cream]], M.cream, sides, UNDERLEG);
  const top = run(HEAD, null, 16).map(([r, y]) => [r, y, M.cream, y > 0.9 && y < 0.93 ? 0.7 : 1]);
  f.turned([[atY(HEAD).x, HEAD, M.cream], ...top], M.cream, sides, { soft: 0.9, ...UNDERLEG });
  for (const [y, r, m] of [[0.726, 0.0045, M.bronze], [0.884, 0.006, M.brass], [0.9525, 0.007, M.brass]]) f.at(0, y, 0, null, 1, () => f.ring(atY(y).x + 0.001, r, m, sides, 7));
  // The slots, each a cell of the wall with its hole cut through, its edge eased and pale, dark walls behind.
  const across = TAU / SLOTS;
  const P = 12;
  const hole = Array.from({ length: P }, (_, i) => {
    const a = ((i + 0.5) / P) * TAU;
    const half = across * 0.25;
    const c = Math.cos(a) >= 0 ? 1 : -1;
    // [round it, up it]: a tall slot with round ends, its height in the same metres as its width.
    const r = half * 1.066;
    return [Math.sin(a) * half, (FOOT + HEAD) / 2 + c * ((HEAD - FOOT) / 2 - 0.008 - r) + Math.cos(a) * r];
  });
  const edge = Array.from({ length: P }, (_, i) => {
    const a = ((i + 0.5) / P) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // Out to the cell's own corners, so that no gap is left between two.
    const k = 1 / Math.max(Math.abs(s), Math.abs(c));
    const corner = Math.abs(Math.abs(s) - Math.abs(c)) < 0.3 ? 1 : 0;
    const [x, y] = corner ? [Math.sign(s), Math.sign(c)] : [s * k, c * k];
    return [x * across * 0.5, (FOOT + HEAD) / 2 + y * (HEAD - FOOT) * 0.5];
  });
  const put = (a, [u, y], deep, n, m, open) => { const r = atY(y).x - deep; return f.vertex([r * Math.sin(a + u), y, r * Math.cos(a + u)], n, [(a + u) * 1.066, y], m, open); };
  for (let s = 0; s < SLOTS; s += 1) {
    const a = Math.PI / 6 + (s + 0.5) * across;
    const out = [Math.sin(a), 0.05, Math.cos(a)];
    const rows = [
      edge.map((p) => put(a, p, 0, [Math.sin(a + p[0]), (p[1] - 0.8) * -0.4 + 0.02, Math.cos(a + p[0])], M.cream, 1)),
      hole.map((p) => put(a, p, 0, out, M.cream, 1)),
      hole.map((p) => put(a, [p[0] * 0.86, mix(p[1], 0.804, 0.045)], 0.005, out, M.dull, 0.45)),
      hole.map((p) => put(a, [p[0] * 0.84, mix(p[1], 0.804, 0.05)], 0.034, [Math.sin(a - Math.sign(p[0]) * 1.4), 0, Math.cos(a - Math.sign(p[0]) * 1.4)], M.deep, 0.25)),
    ];
    // Across the room the eased edge is left out: it is thinner than can be seen, and stretched it would be a pale fringe.
    const cut = (lay, rings) => { for (let k = 0; k + 1 < rings.length; k += 1) for (let i = 0; i < P; i += 1) {
      const j = (i + 1) % P;
      const [u, v] = [rows[rings[k]], rows[rings[k + 1]]];
      lay(u[i], v[i], u[j]);
      lay(u[j], v[i], v[j]);
    } };
    f.twice(() => cut(f.tri, [0, 1, 2, 3]), (stray, lay) => { if (stray < 0.002) cut(lay, [0, 1, 2, 3]); else { cut(lay, [0, 1]); cut(lay, [2, 3]); } });
  }
  // Behind them the ship's own amber, a lamp to every other slot or so, some of them gone.
  const n = 216;
  const rows = [0.72, 0.78, 0.83, 0.89].map((y, j) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU;
    const near = 0.5 + 0.5 * Math.cos(a * 36);
    const dead = hash(Math.floor((a / TAU) * 36 + 0.5) * 3.7) < 0.2 ? 0.25 : 1;
    const g = (0.015 + 0.42 * near ** 6) * dead * [0.3, 1, 0.7, 0.1][j];
    return f.vertex(polar(a, 1.012, y), [Math.sin(a), 0, Math.cos(a)], [a, y], { ...lit('#FF9A3C', g) }, 1);
  }));
  for (let j = 0; j < 3; j += 1) for (let i = 0; i < n; i += 1) { f.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i]); f.tri(rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]); }
  // Small slotted screws along the foot and the brow, where the six castings are held.
  for (let i = 0; i < 48; i += 1) {
    const a = ((i + 0.5) / 48) * TAU;
    const p = atY(0.905);
    f.at(...polar(a, p.x + 0.0005, 0.905), null, 1, () => f.at(0, 0, 0, [0, a, 0], 1, () => f.at(0, 0, 0, [0.98, 0, 0], 1, () => f.screw(0, 0, 0, 0.0055, i % 5 ? M.brass : M.dull))));
  }
}

///////////////
// The coral over it
///////////////

// A leg's line, [r, y]: a narrow rib from the drum along the panels' edge, over the lip, down the collar and
// the bowl, to a foot spread on the deck.
const LEG = [[0.445, 1.264], [0.56, 1.232], [0.66, 1.196], [0.8, 1.137], [0.93, 1.076], [1.034, 1.0], [1.092, 0.91], [1.11, 0.82], [1.096, 0.73], [1.04, 0.632], [0.92, 0.55], [0.79, 0.462], [0.68, 0.36], [0.61, 0.22], [0.6, 0.1], [0.665, -0.012]];
const GIRTH = [0.034, 0.038, 0.041, 0.045, 0.05, 0.053, 0.053, 0.053, 0.053, 0.054, 0.055, 0.056, 0.06, 0.066, 0.072, 0.09];
// A limb along [x, y, z] points, its section lumped and fluted; 'girth' a rule along it.
function limb(f, points, girth, { segs = 60, sides = 16, seed = 1, flat = 1, tone = M.coral } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const long = curve.getLength();
  const [c, t, n, b] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // Its frame turns with the bearing it stands on, so it never twists where the line curls under.
  const mid = curve.getPointAt(0.5);
  const across = new THREE.Vector3(Math.cos(Math.atan2(mid.x, mid.z)), 0, -Math.sin(Math.atan2(mid.x, mid.z)));
  const rows = [];
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, c);
    curve.getTangentAt(u, t);
    n.crossVectors(t, across).normalize();
    b.crossVectors(n, t).normalize();
    const g = girth(u) * (1 + 0.1 * Math.sin(u * 21 + seed) + 0.06 * Math.sin(u * 53 + seed * 2.3));
    rows.push(Array.from({ length: sides + 1 }, (_, j) => {
      const a = (j / sides) * TAU;
      const k = g * (1 + 0.11 * Math.sin(a * 3 + u * 8 + seed) + 0.07 * Math.sin(a * 5 - u * 17 + seed) + 0.05 * Math.sin(a * 8 + u * 40));
      const [x, y] = [Math.cos(a) * k, Math.sin(a) * k * flat];
      const d = [b.x * Math.cos(a) + n.x * Math.sin(a), b.y * Math.cos(a) + n.y * Math.sin(a), b.z * Math.cos(a) + n.z * Math.sin(a)];
      return { p: [c.x + b.x * x + n.x * y, c.y + b.y * x + n.y * y, c.z + b.z * x + n.z * y], d, uv: [(j / sides) * Math.max(0.12, Math.round((TAU * g) / 0.14) * 0.14), u * long] };
    }));
  }
  // Normals from the shape itself, so its lumps catch the light.
  const at = (i, j) => rows[Math.max(0, Math.min(segs, i))][((j % sides) + sides) % sides].p;
  const ids = rows.map((row, i) => row.map((v, j) => {
    const [p, q, r, s] = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)];
    const [e, g] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [s[0] - r[0], s[1] - r[1], s[2] - r[2]]];
    let nn = [g[1] * e[2] - g[2] * e[1], g[2] * e[0] - g[0] * e[2], g[0] * e[1] - g[1] * e[0]];
    if (nn[0] * v.d[0] + nn[1] * v.d[1] + nn[2] * v.d[2] < 0) nn = nn.map((x) => -x);
    const outward = (v.d[0] * v.p[0] + v.d[2] * v.p[2]) / (Math.hypot(v.p[0], v.p[2]) || 1);
    return f.vertex(v.p, nn, v.uv, tone, 0.62 + 0.38 * Math.max(v.d[1], outward));
  }));
  const [a0, b0, c0] = [at(0, 0), at(0, 1), at(1, 0)];
  const w = [(b0[1] - a0[1]) * (c0[2] - a0[2]) - (b0[2] - a0[2]) * (c0[1] - a0[1]), (b0[2] - a0[2]) * (c0[0] - a0[0]) - (b0[0] - a0[0]) * (c0[2] - a0[2]), (b0[0] - a0[0]) * (c0[1] - a0[1]) - (b0[1] - a0[1]) * (c0[0] - a0[0])];
  const d0 = rows[0][0].d;
  const flip = w[0] * d0[0] + w[1] * d0[1] + w[2] * d0[2] < 0;
  const web = (lay, rows, round) => { for (let i = 0; i + 1 < rows.length; i += 1) for (let j = 0; j + 1 < round.length; j += 1) {
    const [a, b1, c1, d1] = [ids[rows[i]][round[j]], ids[rows[i]][round[j + 1]], ids[rows[i + 1]][round[j]], ids[rows[i + 1]][round[j + 1]]];
    if (flip) { lay(a, c1, b1); lay(b1, c1, d1); } else { lay(a, b1, c1); lay(b1, d1, c1); }
  } };
  const every = (n, step) => [...Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step), n];
  f.twice(() => web(f.tri, every(segs, 1), every(sides, 1)), (stray, lay) => (stray < 0.002 ? web(lay, every(segs, 2), every(sides, 1)) : web(lay, every(segs, 4), every(sides, 2))));
}
export function legs(f, low = false) {
  const line = new THREE.CatmullRomCurve3(LEG.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const spot = (a, u, side, up = 0) => { const p = line.getPointAt(Math.max(0, Math.min(1, u))); const t = line.getTangentAt(Math.max(0, Math.min(1, u))); return polar(a + side / Math.max(p.x, 0.3), p.x - t.y * up, p.y + t.x * up); };
  const girthAt = (u) => { const at = u * (GIRTH.length - 1); const j = Math.min(GIRTH.length - 2, Math.floor(at)); return mix(GIRTH[j], GIRTH[j + 1], at - j); };
  for (let i = 0; i < 6; i += 1) f.as(`console-coral-${i}`, () => {
    const a = i * SECTION + SECTION / 2;
    const s = i * 2.3 + 1;
    const n = 15;
    limb(f, Array.from({ length: n }, (_, k) => spot(a, k / (n - 1), 0.012 * Math.sin(k * 1.1 + s), -0.012)), girthAt, { segs: low ? 26 : 60, sides: low ? 9 : 16, seed: s, flat: 0.78 });
    if (low) return;
    // Tendons over it: each leaves the drum, wanders across the limb, and lets go where it likes, on the panel's edge, the collar or the deck.
    for (const [k, side] of [[0, 1], [1, -1], [2, i % 2 ? 1 : -1]]) {
      const from = k === 2 ? 0.34 + 0.05 * hash(s) : 0.02 + 0.05 * hash(s + k);
      const to = k === 2 ? 1 : 0.4 + 0.2 * hash(s * 3 + k);
      const q = 9;
      const points = Array.from({ length: q }, (_, j) => {
        const u = mix(from, to, j / (q - 1));
        const t = j / (q - 1);
        const w = girthAt(u);
        const off = k === 2 ? side * (w * 0.75 + 0.13 * t ** 5) : side * (w * (0.5 + 0.45 * Math.sin(t * 5 + s)) + 0.075 * t ** 3 * (0.6 + hash(s + k * 7)));
        return spot(a, u, off, w * 0.35 * (1 - t ** 3) - 0.012 * t ** 2);
      });
      limb(f, points, (u) => (k === 2 ? 0.024 + 0.014 * u ** 3 : 0.0195 * (1 - u ** 3) + 0.0012), { segs: 34, sides: 9, seed: s * 1.7 + k * 3, tone: k === 1 ? M.root : M.coral });
    }
    // Buds where it is still growing.
    for (let k = 0; k < 4; k += 1) {
      const p = spot(a, 0.1 + 0.8 * hash(s * 5 + k), (hash(s + k * 3) - 0.5) * 0.09, 0.012);
      f.at(...p, [hash(k + s) - 0.5, k, 0.3], 1, () => f.ball(0.011 + 0.012 * hash(s * 2 + k), k % 2 ? M.root : M.coral, 10, { tall: 0.8 }));
    }
  });
}

// The bolster by the seat: six quilted lobes of cream leather on a brass rail, each buttoned and strapped.
export function bolster(f) {
  const [from, step] = [1.72, 0.13];
  const r = 1.088;
  f.at(0, 0.86, 0, null, 1, () => f.ring(r - 0.004, 0.009, M.brass, 40, 8, from - 0.1, from + 5 * step + 0.1));
  for (let i = 0; i < 6; i += 1) {
    const a = from + i * step;
    f.at(...polar(a, r, 0.86), [0, a, 0], 1, () => {
      const w = 0.066;
      const [rows, cols] = [14, 18];
      const ids = [];
      for (let k = 0; k <= rows; k += 1) for (let j = 0; j <= cols; j += 1) {
        const [u, t] = [k / rows * 2 - 1, (j / cols) * TAU];
        const fat = (1 - Math.abs(u) ** 3.2) ** 0.55;
        const crease = 1 - 0.07 * Math.max(0, Math.cos(t * 6)) ** 6 - 0.16 * Math.exp(-((u * 3.4) ** 2) - ((Math.atan2(Math.sin(t), Math.cos(t)) * 1.6) ** 2)) + 0.012 * Math.sin(t * 11 + u * 9 + i * 2);
        const g = 0.052 * fat * crease;
        const p = [u * w, Math.sin(t) * g * 1.08, Math.cos(t) * g + 0.012];
        ids.push(f.vertex(p, [u ** 5 * 1.3, Math.sin(t), Math.cos(t)], [u * w, t * 0.05], M.leather, 0.6 + 0.4 * fat * (0.5 + 0.5 * Math.max(Math.sin(t), Math.cos(t)))));
      }
      for (let k = 0; k < rows; k += 1) for (let j = 0; j < cols; j += 1) { const q = k * (cols + 1) + j; f.tri(ids[q], ids[q + cols + 1], ids[q + 1]); f.tri(ids[q + 1], ids[q + cols + 1], ids[q + cols + 2]); }
      f.at(0, 0, 0.056, [Math.PI / 2, 0, 0], 1, () => f.ball(0.0075, M.leather, 12, { low: 0, tall: 0.6 }));
      // The strap between it and the next.
      f.at(w, 0, 0, [0, 0, Math.PI / 2], 1, () => { f.ring(0.036, 0.007, M.dark, 20, 6); f.at(0, 0, 0.044, [Math.PI / 2, 0, 0], 1, () => f.plate(rect(0.016, 0.02, 0.003), 0, 0.004, M.brass, { bevel: 0.001 })); });
    });
  }
}

///////////////
// The rotor's foot and its housing
///////////////

export function drum(f, book) {
  f.turned([[0.44, 1.085, M.deep, 0.3], [0.452, 1.1, M.bronze, 0.5], [0.46, 1.112, M.edge, 0.8], [0.46, 1.152, M.plate, 0.9], [0.466, 1.156, M.edge], [0.466, 1.164, M.bronze], [0.458, 1.168, M.deep, 0.5]], M.bronze, 80);
  f.turned([[0.4555, 1.168], [0.4555, 1.186]], lit('#3CE8AC', 0.62), 96);
  f.turned([[0.458, 1.186, M.deep, 0.5], [0.468, 1.19, M.edge], [0.468, 1.198, ribbed(M.brass, 0)], [0.44, 1.206, M.edge], [0.44, 1.232, M.plate, 0.8], [0.454, 1.238, M.edge], [0.454, 1.252, M.bronze], [0.446, 1.258, M.edge], [0.32, 1.272, M.bronze, 0.5]], M.bronze, 80);
  // Its engraved band, in twelve lengths, and a rivet between each two.
  const cut = engraved(book, 'band', 0.24, 0.04, Array.from({ length: 6 }, (_, k) => [(k + 0.5) / 6, 0.5, 0.42, k * 3 + 2]), '#8A6A3C', (pen, w, h, color) => { pen.strokeStyle = color; pen.lineWidth = 2; for (const y of [0.05, 0.95]) { pen.beginPath(); pen.moveTo(0, h * y); pen.lineTo(w, h * y); pen.stroke(); } }, 2400);
  const face = { ...look('#FFFFFF', 0.75, 0.62, 3), own: 0 };
  for (let k = 0; k < 12; k += 1) {
    const S = 6;
    const ids = Array.from({ length: S + 1 }, (_, i) => { const a = ((k + i / S) / 12) * TAU; return [1.112, 1.152].map((y, j) => f.vertex(polar(a, 0.4608, y), [Math.sin(a), 0, Math.cos(a)], [mix(cut.u0, cut.u1, i / S), j ? cut.v1 : cut.v0], face, 0.85)); });
    for (let i = 0; i < S; i += 1) { f.tri(ids[i][0], ids[i + 1][0], ids[i][1]); f.tri(ids[i + 1][0], ids[i + 1][1], ids[i][1]); }
    const a = (k / 12) * TAU;
    f.at(...polar(a, 0.461, 1.132), [0, a, 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.ball(0.006, M.brass, 10, { low: 0, tall: 0.6 })));
  }
  // The cymbals hung round it, each a turned brass disc on its own hook, no two hanging quite alike.
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU + 0.15;
    const r = 0.043 + 0.008 * hash(i * 3.3);
    f.at(...polar(a, 0.5, 1.196 + 0.004 * hash(i)), [0, a, 0], 1, () => {
      f.pipe([[0, 0.02, -0.045], [0, 0.034, -0.02], [0, 0.03, 0.004], [0, 0.012, 0.008]], 0.0032, M.steel, { sides: 6, segs: 12 });
      f.at(0, 0, 0.004, [Math.PI / 2 - 0.14 - 0.1 * hash(i * 7), 0, 0.16 * (hash(i * 5) - 0.5)], 1, () => {
        f.turned([[0.002, -0.005, M.dull, 0.4], [r * 0.4, -0.004, M.dull, 0.5], [r, 0.001, M.brass, 0.7], [r + 0.0012, 0.002, M.gilt], [r, 0.0032, M.gilt], [r * 0.86, 0.0036, M.brass], [r * 0.82, 0.0052, M.gilt], [r * 0.6, 0.0056, M.brass], [r * 0.56, 0.0072, M.gilt], [r * 0.38, 0.0076, M.brass], [r * 0.3, 0.013, M.gilt], [r * 0.16, 0.0155, M.brass], [0.001, 0.016, M.brass]], M.brass, 30);
        f.nut(0, 0, 0.0155, 0.0052, M.steel);
      });
    });
  }
}

// The saucers and the neck between them; over the upper one the glass stands in a clawed brass ring.
export function saucers(f) {
  const saucer = (r, y) => f.turned([[0.05, y - 0.042, M.cream, 0.5], [r * 0.5, y - 0.044, M.cream, 0.6], [r * 0.75, y - 0.034, M.cream, 0.7], [r * 0.93, y - 0.014, M.cream, 0.85], [r * 0.985, y - 0.006, M.brass, 0.9], [r, y - 0.001, M.brass], [r * 0.99, y + 0.0045, M.brass], [r * 0.972, y + 0.007, M.cream, 0.8], [r * 0.9, y + 0.0145, M.cream], [r * 0.8, y + 0.0235, M.cream], [r * 0.79, y + 0.0215, M.deep, 0.5], [r * 0.776, y + 0.0255, M.cream], [r * 0.55, y + 0.0315, M.cream], [0.05, y + 0.036, M.cream, 0.8]], M.cream, 80, { soft: 0.5, ...UNDERLEG });
  saucer(0.528, 1.29);
  saucer(0.4224, 1.43);
  f.turned([[0.215, 1.31, M.deep, 0.4], [0.2, 1.326, M.edge, 0.7], [0.206, 1.336, M.bronze, 0.6], [0.19, 1.345, M.deep, 0.4], [0.206, 1.354, M.edge, 0.7], [0.206, 1.366, M.bronze, 0.6], [0.19, 1.374, M.deep, 0.4], [0.215, 1.39, M.edge, 0.5]], M.bronze, 60);
  for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU; f.at(...polar(a, 0.206, 1.36), [0, a, 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.ball(0.005, M.brass, 8, { low: 0 }))); }
  // Studs round the lower saucer's edge, and the ring the glass stands in, with its twelve claws.
  for (let i = 0; i < 36; i += 1) { const a = ((i + 0.5) / 36) * TAU; f.at(...polar(a, 0.445, 1.3055), [0.12 * Math.cos(a), 0, -0.12 * Math.sin(a)], 1, () => f.ball(0.0062, i % 9 === 4 ? M.dull : M.brass, 10, { low: 0, tall: 0.7 })); }
  f.turned([[0.334, 1.46, M.bronze, 0.6], [0.334, 1.468, M.edge], [0.326, 1.474, M.brass], [0.326, 1.488, ribbed(M.brass, 0)], [0.318, 1.494, M.gilt], [0.306, 1.496, M.brass], [0.302, 1.47, M.deep, 0.4]], M.brass, 96);
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * TAU;
    f.at(0, 0, 0, [0, a, 0], 1, () => {
      f.at(0, 1.4665, 0.35, [0.1, 0, 0], 1, () => { f.plate(rounded([[-0.013, -0.02], [0.013, -0.02], [0.009, 0.026], [-0.009, 0.026]], 0.004), -0.002, 0.007, M.bronze, { bevel: 0.0018, edge: M.edge }); f.screw(0, 0.012, 0.007, 0.0048); });
      f.pipe([[0, 1.474, 0.336], [0, 1.5, 0.318], [0, 1.53, 0.303], [0, 1.556, 0.2935]], (u) => 0.0065 * (1 - 0.55 * u), M.brass, { sides: 8, segs: 10 });
    });
  }
}

// Where its little lamps are: which trumpet, how far along it, how many, how large. light.js lights the metal by them (RINGS).
const BULBS = [[2, 0.5, 24, 0.0095], [0, 0.55, 12, 0.0075]];
// The housing: from the glass's head up to the canopy's collar, turned in worn bronze and steel. Each band
// flares out to the next in a ribbed trumpet, so that from below it is all lips and hollows; its flange closes
// on the canopy. Under it the lit grille round the glass's head, and the six lamps on their brackets.
export function housing(f, foot, crown, sides = 72) {
  const high = (crown - foot) / 0.75;
  const y = (h) => foot + h * high;
  // A trumpet from (r0, h0) up and out to (r1, h1): the metal's worn pale toward its lip.
  const FLARE = 7;
  const flare = (r0, h0, r1, h1, u) => [r0 + (r1 - r0) * (1 - Math.cos((u * Math.PI) / 2)), y(h0 + (h1 - h0) * Math.sin((u * Math.PI) / 2))];
  const trumpet = (r0, h0, r1, h1, metal) => Array.from({ length: FLARE + 1 }, (_, i) => [...flare(r0, h0, r1, h1, i / FLARE), metal, 0.72 + 0.28 * (i / FLARE)]);
  const bead = (r, h, b, metal) => Array.from({ length: 7 }, (_, i) => { const a = -1.35 + (2.7 * i) / 6; return [r + b * Math.cos(a), y(h) + b * Math.sin(a), metal]; });
  const FLARES = [[0.338, 0.095, 0.45, 0.155], [0.448, 0.272, 0.625, 0.365], [0.622, 0.476, 0.8, 0.57], [0.797, 0.66, 0.915, 0.705]];
  f.turned([
    [0.262, y(0.03), M.deep, 0.4], [0.266, y(-0.012), M.brass], [0.274, y(-0.018), M.gilt], [0.3, y(-0.016), M.bronze], [0.302, y(0), M.deep, 0.5], [0.331, y(0), M.deep, 0.5],
    ...bead(0.334, 0, 0.012, M.brass),
    [0.33, y(0.014), M.deep, 0.5], [0.338, y(0.018), M.steel], [0.338, y(0.05), M.steel], [0.331, y(0.053), M.deep, 0.5], [0.331, y(0.06), M.deep, 0.5], [0.338, y(0.063), M.steel], [0.338, y(0.092), M.steel],
    ...trumpet(...FLARES[0], M.bronze), ...bead(0.452, 0.168, 0.013, M.edge),
    [0.44, y(0.183), M.deep, 0.5], [0.44, y(0.264), M.steel, 0.7], [0.45, y(0.268), M.edge],
    ...trumpet(...FLARES[1], M.steel), ...bead(0.628, 0.38, 0.015, M.brass),
    [0.612, y(0.397), M.deep, 0.5], [0.62, y(0.402), M.edge], [0.62, y(0.47), M.bronze], [0.614, y(0.474), M.deep, 0.6],
    ...trumpet(...FLARES[2], M.bronze), ...bead(0.803, 0.585, 0.015, M.edge),
    [0.787, y(0.602), M.deep, 0.5], [0.787, y(0.652), M.steel, 0.7], [0.798, y(0.656), M.edge],
    ...trumpet(...FLARES[3], M.steel), [0.928, y(0.707), M.edge], [0.936, y(0.714), M.brass], [0.936, y(0.737), M.bronze], [0.92, y(0.745), M.deep, 0.4],
  ], M.bronze, sides, { soft: 0.5, girth: 0.62 });   // one width all the way up, or the wear on it is cut at every step
  // Ribs down the hollow of each trumpet, thinning toward the lip; half round flutes about the steel bands; rivets on the bronze.
  [[18, 0.0062, M.edge], [24, 0.0074, M.bronze], [30, 0.0074, M.edge], [36, 0.0058, M.bronze]].forEach(([n, r, metal], j) => {
    for (let i = 0; i < n; i += 1) { const a = ((i + 0.5) / n) * TAU; f.pipe([0.02, 0.3, 0.55, 0.78, 0.97].map((u) => { const [q, h] = flare(...FLARES[j], u); return polar(a, q, h - 0.0015); }), (u) => r * (1 - 0.45 * u), metal, { sides: 5, segs: 6, ends: false }); }
  });
  for (const [r, h0, h1, n, b] of [[0.441, 0.19, 0.258, 48, 0.0072], [0.788, 0.61, 0.647, 78, 0.0072]]) for (let i = 0; i < n; i += 1) { const a = ((i + 0.5) / n) * TAU; f.pipe([polar(a, r, y(h0)), polar(a, r, y(h1))], b, i % 11 === 6 ? M.dull : M.steel, { sides: 6, ends: false }); }
  for (let i = 0; i < 36; i += 1) { const a = ((i + 0.5) / 36) * TAU; f.at(...polar(a, 0.62, y(0.436)), [0, a, 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.ball(0.0088, i % 13 === 5 ? M.dull : M.edge, 9, { low: 0, tall: 0.65 }))); }
  // Little lamps in brass cups, a ring in the mouth of the third trumpet and one in the first, that light the metal round them.
  for (const [j, u, n, r] of BULBS) for (let i = 0; i < n; i += 1) {
    const [q, h] = flare(...FLARES[j], u);
    f.at(...polar((i / n) * TAU, q, h), [Math.PI, 0, 0], 1, () => { f.turned([[r * 1.9, -0.006, M.dull, 0.5], [r * 1.9, 0.002, M.edge], [r * 1.5, 0.006, M.brass], [r * 1.15, 0.0065, M.gilt]], M.brass, 14); f.at(0, 0.005, 0, null, 1, () => f.ball(r, lit('#FFE2B0', 1.9), 12, { low: -0.3 })); });
  }
  f.at(0, y(0) + 0.0015, 0, [Math.PI, 0, 0], 1, () => { for (let i = 0; i < 36; i += 1) f.at(0, 0, 0, [0, (i / 36) * TAU, 0], 1, () => f.at(0, 0, 0.3155, null, 1, () => f.plate(rect(0.018, 0.022, 0.006), 0, 0.003, lit('#7CFFD6', 0.8), { bevel: 0.001 }))); });
  for (let k = 0; k < 6; k += 1) {
    const a = k * SECTION;
    f.at(...polar(a, LAMPS.r, LAMPS.y), [0, a, 0], 1, () => {
      f.pipe([[0, 0.5, -0.03], [0, 0.32, 0.028], [0, 0.17, 0.02], [0, 0.085, 0]], 0.009, M.brass, { sides: 9, segs: 22 });
      f.at(0, 0.5, -0.03, null, 1, () => f.cyl(0.03, 0.026, -0.012, 0.02, M.bronze, 18, 0.003));
      f.at(0, 0.078, 0, null, 1, () => f.ball(0.017, M.gilt, 14));
      // The shade leans to its panel, open below; its bulb is what shines.
      f.at(0, 0.03, 0.002, [Math.PI + 0.08, 0, 0], 1, () => {
        f.turned([[0.012, -0.055, M.brass], [0.021, -0.045, M.brass], [0.024, -0.02, ribbed(M.brass, 0)], [0.04, 0.0, M.brass], [0.056, 0.032, M.brass], [0.06, 0.048, M.gilt], [0.0565, 0.049, M.gilt], [0.052, 0.034, look('#F4E6C0', 0, 0.6), 0.9], [0.034, 0.002, look('#F4E6C0', 0, 0.6), 0.8], [0, -0.006, M.deep, 0.5]], M.brass, 28);
        f.at(0, 0.02, 0, null, 1, () => f.ball(0.026, lit('#FFE2B0', 2.6), 14));
      });
    });
  }
}
