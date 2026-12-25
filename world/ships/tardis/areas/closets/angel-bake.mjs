// Carves the art gallery's angel and writes her to angel.bin (angel.js reads it):
//   node world/ships/tardis/areas/closets/angel-bake.mjs
// Weathered limestone: a woman in a belted gown, her wings folded high, her hands over her eyes;
// and as she stands when no one has been looking. Each part is a distance to its skin, carved by
// art-statues.js's chisel; every feather is a blade of its own. Metres, on y = 0, facing +z.
import { writeFileSync } from 'node:fs';
import { sculpt, drawn } from './art-statues.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math;
const TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const cut = (a, b, k) => -join(-a, b, k);
const hash = (n) => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
const along = (run) => (v) => { if (v <= run[0][0]) return run[0][1]; for (let i = 1; i < run.length; i += 1) if (v <= run[i][0]) return mix(run[i - 1][1], run[i][1], smooth(run[i - 1][0], run[i][0], v)); return run[run.length - 1][1]; };
const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const [a, b, c] = [x - cx, y - cy, z - cz]; const k0 = hypot(a / rx, b / ry, c / rz); const k1 = hypot(a / (rx * rx), b / (ry * ry), c / (rz * rz)); return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
const limb = (x, y, z, a, b, r0, r1) => { const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r0, r1, t); };
const wrap = (a) => a - TAU * Math.round(a / TAU);


///////////////
// The gown
///////////////

const RX = along([[0, 0.300], [0.10, 0.268], [0.40, 0.230], [0.72, 0.208], [0.92, 0.190], [1.05, 0.143], [1.10, 0.140]]);
const RZ = along([[0, 0.268], [0.10, 0.232], [0.40, 0.198], [0.72, 0.174], [0.92, 0.156], [1.05, 0.118], [1.10, 0.114]]);
// Each fold is its own: where it starts, how it wanders, how wide, how deep, which way it leans over.
const pleats = (many, seed, top, deep, wide) => Array.from({ length: many }, (_, k) => ({ a: (k + 0.7 * (hash(k + seed) - 0.5)) * TAU / many, top: mix(top[0], top[1], hash(k + seed + 40) ** 0.5), drift: (hash(k + seed + 80) - 0.5) * 0.30, wide: mix(wide[0], wide[1], hash(k + seed + 120)), deep: mix(deep[0], deep[1], hash(k + seed + 160)), lean: (hash(k + seed + 200) - 0.5) * 1.4, wave: hash(k + seed + 240) * TAU }));
const SKIRT = pleats(27, 0, [0.80, 1.06], [0.028, 0.062], [0.066, 0.108]);
const OVER = pleats(33, 500, [1.06, 1.10], [0.010, 0.026], [0.050, 0.085]);
const folds = (list, a, y, out, run) => {
  let most = 0;                                       // the folds run into one another, sharp only in the valleys
  for (const f of list) {
    const grown = smooth(f.top, f.top - run, y);
    if (grown <= 0) continue;
    const da = wrap(a - f.a - f.drift * (1.05 - y) - 0.05 * sin(y * 5 + f.wave) - f.lean * clamp(out, 0, 0.05) * grown);
    const w = f.wide * mix(0.55, 1.10, grown);
    if (abs(da) > w * 2.6) continue;
    most += (f.deep * grown * exp(-((da / w) ** 2) * 1.5)) ** 5;
  }
  return most ** 0.2;
};
const gathers = (a, y) => 0.0060 * exp(-(((y - 1.06) / 0.12) ** 2)) * (abs(cos(a * 21 + 1.5 * sin(a * 3) + y * 6)) ** 0.7 - 0.5);
const HEM = (a) => 0.012 + 0.014 * sin(a * 3 + 0.6) + 0.007 * sin(a * 7 + 2) + 0.030 * exp(-((wrap(a - 0.35) / 0.35) ** 2)) + 0.024 * exp(-((wrap(a + 0.42) / 0.30) ** 2));
function skirt(x, y, z) {
  const a = atan2(x, z);
  const [rx, rz] = [RX(y), RZ(y) + 0.11 * max(0, -cos(a)) ** 2 * clamp(1 - y / 0.5) ** 2];
  const ring = (hypot(x / rx, z / rz) - 1) * min(rx, rz);
  const f = folds(SKIRT, a, y, ring, 0.50);
  let d = ring - f - gathers(a, y);
  // The knee she stands easy on, the shin under it, and the cloth drawn tight over both, creased from the hip.
  const leg = min(limb(x, y, z, [0.078, 0.95, 0.02], [0.092, 0.54, 0.148], 0.072, 0.063), limb(x, y, z, [0.092, 0.54, 0.148], [0.097, 0.08, 0.120], 0.059, 0.046));
  d = join(d, leg - 0.0042 * sin((y + abs(x - 0.090) * 1.7) * 60) * smooth(0.97, 0.6, y) * smooth(0.25, 0.45, y), 0.045);
  d = max(d, HEM(a) - y, y - 1.09);
  // The hem stands off the stone, and one can see under it.
  return cut(d, max(ring + 0.030 - f * 0.80, y - 0.095), 0.008);
}
// The overfall from the belt: a second skin of cloth, thin at its edge, dipping in points.
function overfall(x, y, z) {
  if (y < 0.66 || y > 1.12) return 9;
  const a = atan2(x, z);
  const back = max(0, -cos(a));
  const fall = clamp((1.085 - y) / 0.30);
  const [rx, rz] = [RX(y), RZ(y)];
  const ring = (hypot(x / (rx + 0.030 * fall + 0.006), z / (rz + 0.030 * fall + 0.006)) - 1) * (min(rx, rz) + 0.03 * fall);
  const f = folds(OVER, a + 0.1, y, ring, 0.26) + 0.007 * fall * (abs(cos(a * 9.5 + 0.8 * sin(y * 9))) ** 0.6 - 0.4);
  const zig = 0.5 - 0.5 * cos(a * 9 + 1.6 * sin(a * 2 + 1));
  const hem = 0.770 + 0.040 * back + 0.052 * zig ** 1.6 - 0.030 * exp(-((wrap(a - 0.9) / 0.5) ** 2));
  const outer = ring - f - gathers(a, y);
  // Hollow under its edge, a finger deep.
  return cut(max(cut(outer, y - hem, 0.012), y - 1.085), max(outer + 0.0175, y - hem - 0.060), 0.010);
}
// Two bare feet under the hem, the toes over the edge of their slab.
const foot = (x, y, z, cx, cz, turn) => {
  const [c, s] = [cos(turn), sin(turn)];
  const [u, w] = [(x - cx) * c - (z - cz) * s, (x - cx) * s + (z - cz) * c];
  let d = limb(u, y, w, [0, 0.045, 0], [0.002, 0.026, 0.115], 0.036, 0.029);
  d = join(d, limb(u, y, w, [0, 0.105, -0.02], [0, 0.040, 0.02], 0.034, 0.034), 0.03);
  [[-0.024, 0.176, 0.0125], [-0.007, 0.180, 0.0095], [0.007, 0.174, 0.0088], [0.019, 0.164, 0.0082], [0.030, 0.150, 0.0078]].forEach(([o, l, r]) => { d = join(d, limb(u, y, w, [o * 0.8, 0.018, 0.115], [o, r + 0.001, l], r * 1.05, r), 0.006); d = join(d, egg(u, y, w, o, r + 0.0015, l + 0.002, r * 1.05, r, r * 1.2), 0.002); });
  return max(d, -y);
};
const twist = (a, r, many) => 0.0032 * abs(sin(a * many + atan2(r[1], r[0])));
const cord = (x, y, z) => {
  const a = atan2(x, z);
  let d = 9;
  for (const [h, o] of [[1.052, 0], [1.074, 0.003]]) { const q = [(hypot(x / 0.151, z / 0.125) - 1) * 0.133 - o, y - h - 0.007 * cos(a)]; d = min(d, hypot(...q) - 0.0120 + twist(a, q, 26)); }
  d = min(d, egg(x, y, z, -0.040, 1.060, 0.137, 0.021, 0.019, 0.016) + 0.002 * sin(x * 500 + y * 300));
  for (const [x0, x1, y1] of [[-0.034, -0.030, 0.66], [-0.050, -0.074, 0.58]]) {
    const t = clamp((1.05 - y) / (1.05 - y1));
    const [cx, cz] = [mix(x0, x1, t) + 0.005 * sin(t * 6), 0.150 + 0.098 * t + 0.030 * sin(t * PI)];
    const r = [x - cx, z - cz];
    const tassel = smooth(y1 + 0.085, y1 + 0.068, y);
    d = min(d, max(hypot(...r) - mix(0.0118, 0.0185, tassel) + 0.0022 * abs(sin(tassel ? atan2(r[1], r[0]) * 5 : y * 105 + atan2(r[1], r[0]))), y - 1.055, y1 - y));
  }
  return d;
};
const waist = (x, y, z) => min(overfall(x, y, z), cord(x, y, z));
const hems = (x, y, z) => min(skirt(x, y, z), y < 0.2 ? min(foot(x, y, z, 0.098, 0.175, 0.16), foot(x, y, z, -0.105, 0.130, -0.22)) : 9);

///////////////
// The head
///////////////

const NECK = [0, 1.475, -0.005];
const turner = (nod, yaw, tilt) => {
  const [cn, sn, cy, sy, ct, st] = [cos(nod), sin(nod), cos(yaw), sin(yaw), cos(tilt), sin(tilt)];
  return (x, y, z) => { let [a, b, c] = [x - NECK[0], y - NECK[1], z - NECK[2]]; [a, c] = [a * cy - c * sy, a * sy + c * cy]; [a, b] = [a * ct + b * st, b * ct - a * st]; [b, c] = [b * cn - c * sn, b * sn + c * cn]; return [a, b - 0.135, c - 0.012]; };
};
// The face, in the head's own measure: its middle at nought, looking along +z. fury is from 0, calm, to 1.
function face(x, y, z, open, fury = 0) {
  const s = abs(x);
  const drop = 0.020 * fury;                          // how far the jaw hangs
  let d = egg(x, y, z, 0, 0.030, -0.014, 0.073, 0.098, 0.090);
  d = join(d, egg(x, y + drop * 0.5, z, 0, -0.022, 0.022, 0.058, 0.086, 0.064), 0.030);
  d = join(d, limb(s, y, z, [0.0455, -0.043, 0.008], [0.007, -0.094 - drop, 0.058], 0.0150, 0.0138), 0.026);
  d = join(d, egg(x, y, z, 0, -0.095 - drop, 0.065, 0.017, 0.013, 0.014), 0.014);
  d = join(d, egg(s, y, z, 0.039, -0.010 + 0.004 * fury, 0.052, 0.022, 0.019 + 0.002 * fury, 0.022), 0.028);
  // The brow: level when calm; drawn down and together, and knotted, when not.
  d = join(d, limb(s, y, z, [0.010, 0.031 - 0.015 * fury, 0.082 + 0.005 * fury], [0.047, 0.032 + 0.013 * fury, 0.061], 0.0045 + 0.0022 * fury, 0.0035), 0.016);
  d = cut(d, egg(s, y, z, 0.0305, 0.012, 0.094, 0.0190, 0.0128, 0.0185), 0.011);
  const ball = egg(s, y, z, 0.0305, 0.010, 0.0662, 0.0152, 0.0147, 0.0147);
  const bow = (s - 0.0305) ** 2;
  if (open) {
    // Blind stone eyes, wide, between lids as thick as a chisel leaves them.
    const slant = fury * (s - 0.030) * 0.30;
    d = join(d, ball, 0.0016);
    d = join(d, max(ball - 0.0042, 0.0165 + slant - bow * 24 - y), 0.0030);
    d = join(d, max(ball - 0.0034, y - 0.0016 - bow * 10), 0.0030);
    if (!fury) d = cut(d, limb(s, y, z, [0.0165, 0.0225, 0.0830], [0.0440, 0.0215, 0.0700], 0.0008, 0.0006), 0.005);
  } else {
    d = join(d, ball - 0.0016, 0.003);
    d = cut(d, max(abs(y - 0.0045 + bow * 14) - 0.0007, abs(ball) - 0.0022), 0.0012);
  }
  d = join(d, limb(x, y, z, [0, 0.031, 0.0815], [0, -0.016, 0.0995], 0.0047, 0.0060), 0.011);
  d = join(d, egg(x, y, z, 0, -0.019, 0.0992, 0.0072, 0.0066, 0.0080), 0.006);
  d = join(d, egg(s, y, z, 0.0086 + 0.002 * fury, -0.0210 + 0.002 * fury, 0.0900, 0.0056, 0.0052, 0.0080), 0.005);
  d = cut(d, egg(s, y, z, 0.0048, -0.0270, 0.0935, 0.0027, 0.0027, 0.0050), 0.002);
  if (!fury) {
    d = cut(d, limb(x, y, z, [0, -0.034, 0.0925], [0, -0.043, 0.0930], 0.0022, 0.0030), 0.004);
    d = join(d, limb(s, y, z, [0.0033, -0.0465, 0.0872], [0.0225, -0.0512, 0.0745], 0.0044, 0.0024), 0.006);
    d = join(d, limb(s, y, z, [0, -0.0578, 0.0852], [0.0180, -0.0535, 0.0750], 0.0062, 0.0024), 0.004);
    return cut(d, max(abs(y + 0.0520 + s * 0.02) - 0.0006, s - 0.020, 0.066 - z), 0.0014);
  }
  // Furrows from the nose, between the brows and across it, the lips drawn back off the dark of the mouth.
  d = cut(d, limb(s, y, z, [0.0165, -0.020, 0.088], [0.0350, -0.058, 0.068], 0.0020, 0.0030), 0.006);
  d = cut(d, limb(s, y, z, [0.0045, 0.040, 0.092], [0.0060, 0.020, 0.095], 0.0012, 0.0016), 0.004);
  for (const h of [0.004, 0.012]) d = cut(d, limb(s, y, z, [0, h, 0.099], [0.011, h + 0.006, 0.088], 0.0009, 0.0006), 0.003);
  // The mouth is wider below than above, its corners dragged down, the upper lip lifted off the long teeth.
  const v = y + 0.0660;
  const mouth = (g) => (hypot(x / (0.0225 + g - 0.22 * v), v / ((v > 0 ? 0.0175 : 0.0245) + g + 0.10 * s * (v > 0 ? 1 : -0.6))) - 1) * (0.021 + g);
  d = join(d, max(abs(mouth(0.0032)) - 0.0034, abs(d) - 0.0034, 0.045 - z), 0.006);
  d = cut(d, max(mouth(-0.0002), 0.012 - z), 0.0030);
  // A tongue of stone drawn back in the dark.
  d = min(d, egg(x, y, z, 0, -0.0800, 0.040, 0.0125, 0.0060, 0.0260));
  return d;
}
// The teeth: small ones, and four long.
const teeth = (x, y, z) => {
  let d = 9;
  const s = abs(x);
  [[0.0030, 0.0085, 0.0026], [0.0082, 0.0090, 0.0025], [0.0132, 0.0190, 0.0030], [0.0178, 0.0080, 0.0022]].forEach(([o, l, r]) => {
    const w = 0.0800 - 12 * o * o;
    d = min(d, limb(s, y, z, [o, -0.0465 - 14 * o * o, w], [o * 0.97, -0.0465 - 14 * o * o - l, w + 0.0010], r, 0.0006));
    d = min(d, limb(s, y, z, [o, -0.0905 + 16 * o * o, w - 0.007], [o * 0.97, -0.0905 + 16 * o * o + l * 0.80, w - 0.004], r, 0.0006));
  });
  return d;
};
// Hair waved back off a parting under a band, over the ears to a knot; each lock cut in fine strands.
// A row of rounds with soft valleys between, 0 to 1: what the chisel can follow.
const valley = (a) => sqrt(sin(a) ** 2 + 0.035) - 0.08;
const hair = (x, y, z) => {
  const s = abs(x);
  const run = atan2(s, y + 0.07);
  // Its strands lie along the line of the brow and follow it round and back, waved.
  const off = egg(x, y, z, 0, -0.038, 0.096, 0.0660, 0.108, 0.070);
  const wave = off * 215 + 1.15 * sin(run * 9 + off * 40);
  const lock = 0.0050 * (valley(wave) - 0.55) + 0.0013 * sin(wave * 3 + 0.8);
  let d = egg(x, y, z, 0, 0.032, -0.016, 0.0815, 0.1015, 0.0965) - lock * smooth(0.002, 0.014, s) + 0.0030 * exp(-((s / 0.0035) ** 2)) * smooth(-0.09, -0.02, z);
  // Over the ears it is fuller, and turns under.
  d = join(d, egg(s, y, z, 0.066, -0.014, -0.010, 0.0185, 0.034, 0.042) - lock * 0.8, 0.016);
  d = cut(d, egg(x, y, z, 0, -0.038, 0.096, 0.0660 - 0.16 * clamp(y - 0.015, 0, 0.3), 0.108, 0.070), 0.010);
  d = max(d, -0.062 - y + 0.5 * (z + 0.02));
  // The knot, wound on itself, and what has come loose from it on her neck.
  const q = atan2(x, y - 0.030);
  d = join(d, egg(x, y, z, 0, 0.022, -0.124, 0.046, 0.044, 0.036) - 0.0045 * abs(sin(q * 1.5 + hypot(x, y - 0.03) * 150)) - 0.0010 * sin(q * 30), 0.010);
  for (const k of [-1, 1]) d = min(d, limb(x, y, z, [k * 0.030, -0.050, -0.066], [k * 0.044 + 0.006 * sin(y * 60), -0.118, -0.050], 0.0085, 0.0028) - 0.0010 * sin(y * 330));
  // The band, a plain fillet a finger wide.
  const lie = y - 0.082 - 0.55 * (z - 0.03);
  return join(d, max(egg(x, y, z, 0, 0.032, -0.016, 0.0860, 0.1060, 0.1010), abs(lie) - 0.0062), 0.003);
};

///////////////
// The upper body
///////////////

const V = { sub: (a, b) => a.map((v, i) => v - b[i]), add: (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit: (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
// A hand: the wrist, the way the fingers run, the way the palm looks, the thumb's side (1 or -1), and each finger's bend.
function hand({ wrist, way, palm, side, bend, thumb = 0.5, claw = 0, fan = 0.10 }) {
  const w = V.unit(way);
  const across = V.unit(V.cross(w, palm));
  const p = V.cross(across, w);
  const at = (l, s, o) => V.add(V.add(V.add(wrist, w, l), across, s * side), p, o);
  const bones = [];
  const nails = [];
  bend.forEach((b, k) => {
    const s = (1.5 - k) * 0.0185;
    const long = [0.074, 0.082, 0.077, 0.062][k] * (1 + claw * 0.12);
    let [l, o, turn] = [0.082 - abs(k - 1) * 0.004, 0, 0];
    let from = at(l, s, o);
    [0.44, 0.32, 0.24].forEach((part, j) => {
      turn += b * [0.8, 1.15, 0.7][j];
      l += cos(turn) * long * part;
      o += sin(turn) * long * part;
      const to = at(l, s * (1 + fan * (j + 1) * (1 - b * 0.5)), o);
      bones.push([from, to, 0.0084 - j * 0.0010, (0.0076 - j * 0.0010) * (claw && j === 2 ? 1 - 0.80 * claw : 1)]);
      bones.push([from, V.add(from, w, 0.001), 0.0089 - j * 0.0011, 0.0089 - j * 0.0011]);
      from = to;
    });
    nails.push([V.add(from, V.add(p.map((v) => v * cos(turn)), w, -sin(turn)), -0.0062), 0.0042]);
  });
  const t0 = at(0.024, 0.030, 0.006);
  const t1 = at(0.052, 0.046 - thumb * 0.012, 0.014 + thumb * 0.022);
  const t2 = at(0.078, 0.044 - thumb * 0.030, 0.018 + thumb * 0.036);
  bones.push([t0, t1, 0.0120, 0.0098], [t1, t2, 0.0098, 0.0080]);
  const tendons = [0, 1, 2, 3].map((k) => [at(0.012, (1.5 - k) * 0.008, -0.0125), at(0.080, (1.5 - k) * 0.0185, -0.0105)]);
  const pads = [[at(0.018, 0.010, 0), at(0.074, 0.021, 0)], [at(0.018, -0.010, 0), at(0.070, -0.022, 0)], [at(0.018, 0, 0), at(0.076, 0, 0)]];
  const f = (x, y, z) => {
    let d = 9;
    for (const [a, b] of pads) d = join(d, limb(x, y, z, a, b, 0.0165, 0.0135), 0.012);
    let fingers = 9;
    for (const [a, b, r0, r1] of bones) fingers = join(fingers, limb(x, y, z, a, b, r0, r1), 0.0022);
    d = join(d, fingers, 0.007);
    for (const [a, b] of tendons) d = join(d, limb(x, y, z, a, b, 0.0022, 0.0026), 0.004);
    if (!claw) for (const [n, r] of nails) d = cut(d, hypot(x - n[0], y - n[1], z - n[2]) - r * 0.62, 0.0012);
    return d;
  };
  const all = [wrist, ...bones.flatMap(([a, b]) => [a, b])];
  return { f, low: [0, 1, 2].map((k) => min(...all.map((q) => q[k])) - 0.024), high: [0, 1, 2].map((k) => max(...all.map((q) => q[k])) + 0.024) };
}
// A bare arm: the shoulder's round, the arm's two muscles, the elbow's point, the forearm's swell, the wrist's two bones.
const mixed = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function bare(x, y, z, { shoulder, elbow, wrist }) {
  const [up, fore] = [V.unit(V.sub(elbow, shoulder)), V.unit(V.sub(wrist, elbow))];
  const bend = V.unit(V.sub(V.unit(V.sub(shoulder, elbow)), fore));                       // out of the crook, behind the elbow
  const inner = V.add([0, 0, 0], V.unit(V.sub(fore, V.add([0, 0, 0], up, up[0] * fore[0] + up[1] * fore[1] + up[2] * fore[2]))), 1);
  let d = limb(x, y, z, shoulder, elbow, 0.044, 0.032);
  d = join(d, limb(x, y, z, V.add(mixed(shoulder, elbow, 0.30), inner, 0.012), V.add(mixed(shoulder, elbow, 0.72), inner, 0.012), 0.033, 0.026), 0.02);
  d = join(d, limb(x, y, z, V.add(mixed(shoulder, elbow, 0.22), inner, -0.014), V.add(mixed(shoulder, elbow, 0.62), inner, -0.012), 0.032, 0.024), 0.02);
  d = join(d, limb(x, y, z, elbow, wrist, 0.030, 0.0205), 0.018);
  d = join(d, limb(x, y, z, mixed(elbow, wrist, 0.10), mixed(elbow, wrist, 0.46), 0.036, 0.026), 0.024);
  d = join(d, limb(x, y, z, elbow, V.add(elbow, V.unit(V.add(up, fore, -1)), 0.012), 0.022, 0.017), 0.012);
  const side = V.unit(V.cross(fore, bend));
  for (const k of [-1, 1]) d = join(d, egg(x, y, z, ...V.add(mixed(elbow, wrist, 0.95), side, k * 0.0165), 0.0075, 0.0085, 0.0075), 0.008);
  return d;
}
// A short sleeve caught along the arm: thin cloth standing off it, open at the end, in ringed folds.
function sleeve(x, y, z, { shoulder, elbow }) {
  const up = V.unit(V.sub(elbow, shoulder));
  const end = mixed(shoulder, elbow, 0.60);
  const past = (x - end[0]) * up[0] + (y - end[1]) * up[1] + (z - end[2]) * up[2];
  const t = clamp(1 + past / 0.16, 0, 1.2);
  const q = atan2(z - shoulder[2], y - mix(shoulder[1], elbow[1], t * 0.6));
  const ripple = 0.0075 * sin(t * 9 + q * 1.5 + 0.9 * sin(q * 2)) * (1 - 0.6 * t) + 0.0090 * t * cos(q * 5 + 1);
  const low = V.add(end, [0, -1, 0], 0.030);
  let d = join(limb(x, y, z, shoulder, end, 0.056, 0.061), limb(x, y, z, mixed(shoulder, end, 0.4), low, 0.050, 0.050), 0.03) - ripple;
  d = cut(d, -(past + 0.008 * sin(q * 3 + 1)), 0.012);
  const inside = max(join(limb(x, y, z, shoulder, V.add(end, up, 0.04), 0.040, 0.043), limb(x, y, z, mixed(shoulder, end, 0.6), V.add(low, up, 0.03), 0.031, 0.031), 0.03) - ripple * 0.8, -past - 0.045);
  return cut(d, inside, 0.012);
}
const trunk = (x, y, z) => {
  const s = abs(x);
  const a = atan2(x, z);
  let d = egg(x, y, z, 0, 1.245, -0.004, 0.147, 0.225, 0.104);
  d = join(d, egg(x, y, z, 0, 1.095, 0, 0.128, 0.12, 0.100), 0.06);
  d = join(d, egg(s, y, z, 0.066, 1.285, 0.070, 0.060, 0.060, 0.050), 0.034);
  d = join(d, limb(s, y, z, [0, 1.418, -0.018], [0.160, 1.402, -0.012], 0.050, 0.048), 0.055);
  // Shoulder blades and the long hollow of the back.
  d = join(d, egg(s, y, z, 0.078, 1.315, -0.078, 0.044, 0.070, 0.026), 0.03);
  // The bodice hangs in swags from shoulder to shoulder, deeper toward the breast, and gathers to the cord.
  const front = smooth(-0.03, 0.05, z);
  const hang = y + 4.6 * x * x + 0.20 * x * smooth(1.2, 1.4, y);
  const swag = 0.0098 * (0.75 + 0.25 * sin(hang * 23 + 1)) * (valley(hang * 70 + 0.9 * sin(x * 17 + 0.6)) - 0.55) * smooth(1.17, 1.29, y) * smooth(1.425, 1.365, y) * front;
  const pull = 0.0078 * (valley(a * 11 + 1.2 * sin(y * 11)) - 0.55) * smooth(1.32, 1.13, y);
  const spine = 0.0070 * (valley(x * 62 + 0.8 * sin(y * 11)) - 0.55) * (1 - front) * smooth(1.42, 1.34, y);
  d -= swag + pull + spine + gathers(a, y);
  // The neck of the gown: cloth stops at a rolled edge, and skin goes on over the collar bones.
  const edge = y - (1.372 + 0.9 * x * x + 0.05 * smooth(0.02, -0.06, z));
  let skin = join(limb(s, y, z, [0, 1.415, -0.014], [0.160, 1.402, -0.012], 0.047, 0.046), egg(x, y, z, 0, 1.330, 0.004, 0.120, 0.120, 0.082), 0.05);
  skin = join(skin, limb(s, y, z, [0.012, 1.418, 0.036], [0.130, 1.440, 0.012], 0.0068, 0.0058), 0.012);
  skin = cut(skin, egg(x, y, z, 0, 1.446, 0.062, 0.016, 0.016, 0.020), 0.022);
  skin = join(skin, limb(s, y, z, [0.010, 1.424, 0.030], [0.044, 1.545, -0.010], 0.0075, 0.0090), 0.014);
  d = join(max(d, edge), max(abs(d + 0.002) - 0.0062, abs(edge) - 0.0050), 0.004);
  return max(min(d, skin), 1.03 - y);
};

///////////////
// How she stands
///////////////

const flip = ([x, y, z]) => [-x, y, z];
const mirror = (arm) => ({ shoulder: flip(arm.shoulder), elbow: flip(arm.elbow), wrist: flip(arm.wrist) });
const shoulders = [0.172, 1.396, -0.010];
export const POSES = {
  // Her hands over her eyes, her head bowed into them.
  weeping: { head: [0.42, 0, 0], fury: 0, open: false, arms: [], hands: [] },
  // Her hands come down from her face, her eyes on whoever has looked away.
  watching: {
    head: [0.06, 0.10, 0.05], fury: 0, open: true,
    arms: [{ shoulder: shoulders, elbow: [0.262, 1.175, 0.105], wrist: [0.158, 1.330, 0.268] }, { shoulder: flip(shoulders), elbow: [-0.265, 1.165, 0.090], wrist: [-0.150, 1.290, 0.272] }],
    hands: [{ wrist: [0.158, 1.330, 0.268], way: [-0.34, 0.78, 0.36], palm: [-0.20, 0.30, -0.93], side: -1, bend: [0.24, 0.28, 0.34, 0.42], thumb: 0.3 }, { wrist: [-0.150, 1.290, 0.272], way: [0.38, 0.72, 0.42], palm: [0.22, 0.36, -0.90], side: 1, bend: [0.30, 0.34, 0.40, 0.48], thumb: 0.3 }],
  },
  // What one sees too late.
  reaching: {
    head: [-0.02, 0, 0], fury: 1, open: true,
    arms: [{ shoulder: shoulders, elbow: [0.292, 1.262, 0.150], wrist: [0.214, 1.420, 0.352] }, { shoulder: flip(shoulders), elbow: [-0.300, 1.215, 0.120], wrist: [-0.232, 1.262, 0.372] }],
    hands: [{ wrist: [0.214, 1.420, 0.352], way: [-0.14, 0.42, 0.88], palm: [-0.06, -0.86, 0.45], side: -1, bend: [0.50, 0.46, 0.48, 0.56], thumb: 0.7, claw: 1, fan: 0.24 }, { wrist: [-0.232, 1.262, 0.372], way: [0.10, 0.30, 0.94], palm: [0.06, -0.92, 0.32], side: 1, bend: [0.52, 0.48, 0.50, 0.58], thumb: 0.7, claw: 1, fan: 0.24 }],
  },
};
// Where a point of the face stands once her head is turned.
const faced = (pose, [u, v, w]) => { const f = turner(...pose.head); let q = [0, 1.55, 0.12]; for (let k = 0; k < 60; k += 1) { const p = f(...q); const e = [u - p[0], v - p[1], w - p[2]]; const h = 1e-4; const J = [0, 1, 2].map((i) => { const r = [...q]; r[i] += h; const g = f(...r); return g.map((t, m) => (t - p[m]) / h); }); q = q.map((t, i) => t + J[i][0] * e[0] + J[i][1] * e[1] + J[i][2] * e[2]); } return q; };
// The weeping hands are laid where her eyes are.
{
  const p = POSES.weeping;
  const o = faced(p, [0, 0, 0]);
  const dir = (v) => V.unit(V.sub(faced(p, v), o));
  for (const s of [1, -1]) {
    const over = faced(p, [s * 0.0335, 0.004, 0.1140]);
    const way = V.unit(V.add(dir([0, 1, 0]), dir([1, 0, 0]), -s * 0.16));
    const wrist = V.add(over, way, -0.086);
    p.hands.push({ wrist, way, palm: V.add([0, 0, 0], dir([0, 0, 1]), -1), side: -s, bend: s > 0 ? [0.13, 0.12, 0.15, 0.20] : [0.17, 0.14, 0.16, 0.22], thumb: 0.05, fan: 0.05 });
    p.arms.push({ shoulder: s > 0 ? shoulders : flip(shoulders), elbow: [s * 0.226, 1.205, 0.168], wrist });
  }
}
// The sleeves, the arms and the breast run together where they meet.
const upper = (pose) => (x, y, z) => {
  let d = trunk(x, y, z);
  for (const each of pose.arms) d = min(join(d, sleeve(x, y, z, each), 0.016), bare(x, y, z, each));
  return d;
};
const REGION = [0.062, 0.022, 0.092, 0.034];
const regionOf = (p, fury) => max(abs(p[0]) - REGION[0], abs(p[1] + REGION[1] + 0.012 * fury) - REGION[2] - 0.010 * fury, REGION[3] - p[2]);
const top = (pose, part) => {
  const local = turner(...pose.head);
  return (x, y, z) => {
    const p = local(x, y, z);
    // The neck, its two cords, and its set on the shoulders.
    let neck = limb(x, y, z, [0, 1.40, -0.014], [0, 1.545, -0.002], 0.048, 0.043);
    for (const s of [-1, 1]) neck = join(neck, limb(x, y, z, [s * 0.012, 1.425, 0.028], [s * 0.047, 1.560, -0.012], 0.0080, 0.0100), 0.014);
    let d = join(face(...p, pose.open, pose.fury), neck, 0.016);
    d = min(d, hair(...p));
    if (pose.fury) d = min(d, teeth(...p));
    d = max(d, 1.415 - y);
    // Her features are cut with a finer chisel than the rest of her head.
    return part === 'mask' ? max(d, regionOf(p, pose.fury) - 0.016) : d;
  };
};

///////////////
// The wings
///////////////

const tubed = (points, radii, sides, segs, tint) => { const g = drawn(points, radii, sides, segs); return { position: Array.from(g.attributes.position.array), normal: Array.from(g.attributes.normal.array), color: Array.from({ length: g.attributes.position.count }, () => tint), index: Array.from(g.index.array) }; };
// One feather: a blade with two faces, its quill raised, its barbs combed slantwise to it, its edge
// split where years have parted them. at is its root, lean its turn in the wing's plane, l its length.
function feather(out, s, { at, lean, l, w, lift, seed, ni, nj, front }) {
  const [c, n] = [cos(lean), sin(lean)];
  const splits = Array.from({ length: l > 0.25 ? 3 : 1 }, (_, k) => [mix(0.35, 0.93, hash(seed * 3 + k)), hash(seed * 5 + k) > 0.5 ? 1 : -1, mix(0.12, 0.42, hash(seed * 7 + k)), 0.012 + 0.012 * hash(seed * 11 + k)]);
  const curl = mix(0.7, 1.3, hash(seed * 13));
  const point = (i, j, f) => {
    const t = i / ni;
    const e = j / nj * 2 - 1;
    let wide = w * (t < 0.70 ? mix(0.30, 1, smooth(0, 0.34, t)) : sqrt(max(0, 1 - ((t - 0.70) / 0.302) ** 2)));
    wide *= e > 0 ? 1.12 : 0.88;                      // a broad vane and a narrow
    for (const [where, side, depth, span] of splits) if (Math.sign(e) === side) wide *= 1 - depth * abs(e) ** 3 * exp(-(((t - where) / span) ** 2));
    const y = -t * l - abs(e) * wide * 0.22 * smooth(0, 0.1, t);
    const x = e * wide + 0.05 * l * t * t;
    const quill = 0.0030 * exp(-((e / 0.13) ** 2)) * (1 - t * 0.75);
    const barb = 0.00075 * sin((t * l + abs(e) * wide * 1.2) * 520) * smooth(0.1, 0.3, abs(e));
    const vane = -e * e * wide * 0.26 - 0.055 * l * sin(t * PI) * curl * 0.55 + 0.045 * l * t * t * curl;
    const thick = mix(0.0062, 0.0020, t) * (1 - 0.55 * abs(e));
    const rim = i === ni || j === 0 || j === nj;
    const z = lift * mix(0.62, 1, smooth(0, 0.35, t)) + vane + (rim ? 0 : f * (thick + quill + barb));
    return [at[0] + s * (x * c - y * n), at[1] + x * n + y * c, at[2] + z * (front ? 1 : -1), clamp((0.50 + 0.47 * smooth(0, 0.42, t)) * (1 - 0.30 * abs(e) ** 3) + (quill + barb) * 60, 0.22, 1)];
  };
  for (const f of front === null ? [1, -1] : [1, -1]) {
    const base = out.position.length / 3;
    for (let i = 0; i <= ni; i += 1) for (let j = 0; j <= nj; j += 1) { const [x, y, z, o] = point(i, j, f); out.position.push(x, y, z); out.tint.push(o); }
    for (let i = 0; i < ni; i += 1) for (let j = 0; j < nj; j += 1) {
      const [a, b, q, r] = [base + i * (nj + 1) + j, base + (i + 1) * (nj + 1) + j, base + (i + 1) * (nj + 1) + j + 1, base + i * (nj + 1) + j + 1];
      if (f * s * (front ? 1 : -1) > 0) out.index.push(a, b, q, a, q, r); else out.index.push(a, q, b, a, r, q);
    }
  }
}
// One wing: flight feathers, then rows of coverts lapped over them before and behind, down to scales on the bone.
function wing(s, fine) {
  const bones = [[0.050, 1.300, -0.098], [0.105, 1.530, -0.190], [0.205, 1.800, -0.262], [0.310, 1.985, -0.262], [0.415, 1.945, -0.226], [0.485, 1.800, -0.200], [0.505, 1.690, -0.196]];
  const line = bones.map(([x, y, z]) => [s * x, y, z]);
  const at = (t) => { const q = clamp(t, 0, 0.9999) * (bones.length - 1); const k = floor(q); const u = q - k; const P = (i) => bones[clamp(i, 0, bones.length - 1)]; const [a, b, c, d] = [P(k - 1), P(k), P(k + 1), P(k + 2)]; return [0, 1, 2].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u ** 3)); };
  const out = { position: [], tint: [], index: [] };
  const row = (many, [from, to], [l0, l1], w, lift, front, [ni, nj], drop, seed) => {
    for (let k = 0; k < many; k += 1) {
      const t = mix(from, to, k / (many - 1)) + 0.010 * (hash(seed + k) - 0.5);
      const p = at(t);
      const own = seed + k * 17 + (s > 0 ? 0 : 900);
      feather(out, s, { at: [s * p[0], p[1] - drop, p[2]], lean: mix(-0.20, 0.10, t) + 0.045 * (hash(own) - 0.5), l: mix(l0, l1, sin(clamp(t) * 2.5)) * (0.93 + 0.14 * hash(own + 1)), w: w * (0.9 + 0.2 * hash(own + 2)), lift: lift + 0.0042 * (k % 2), seed: own, ni: Math.max(3, Math.round(ni * fine)), nj: Math.max(2, Math.round(nj * fine / 2) * 2), front });
    }
  };
  row(16, [0.18, 1.0], [0.86, 1.10], 0.048, 0.000, true, [15, 6], 0.012, 1);
  for (const front of [true, false]) {
    const b = front ? 0 : 4000;
    row(14, [0.13, 0.99], [0.52, 0.62], 0.046, 0.014, front, [10, 6], 0.010, 100 + b);
    row(16, [0.08, 0.98], [0.31, 0.36], 0.041, 0.023, front, [7, 6], 0.004, 200 + b);
    row(18, [0.05, 0.98], [0.185, 0.21], 0.036, 0.030, front, [7, 6], -0.004, 300 + b);
    row(21, [0.02, 0.98], [0.108, 0.120], 0.031, 0.034, front, [7, 6], -0.016, 400 + b);
    row(25, [0.0, 0.98], [0.066, 0.072], 0.026, 0.037, front, [6, 6], -0.030, 500 + b);
  }
  const bone = tubed(line, [0.034, 0.031, 0.028, 0.029, 0.026, 0.018, 0.006], Math.round(10 * fine) + 4, Math.round(44 * fine) + 6, 0.72);
  return [shaded(out.position, out.index, out.tint), bone];
}
function shaded(position, index, tint) {
  const normal = new Float64Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((k) => [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]]);
    const n = V.cross(V.sub(b, a), V.sub(c, a));
    for (let k = 0; k < 3; k += 1) for (let j = 0; j < 3; j += 1) normal[index[i + k] * 3 + j] += n[j];
  }
  const color = [];
  for (let i = 0; i < position.length; i += 3) { const n = V.unit([normal[i], normal[i + 1], normal[i + 2]]); normal.set(n, i); color.push(tint[i / 3]); }
  return { position, normal, color, index };
}


///////////////
// The file
///////////////

const plainly = (g) => ({ position: g.attributes.position.array, normal: g.attributes.normal.array, color: Array.from(g.attributes.color.array).filter((_, i) => i % 3 === 0), index: g.index.array });
const carve = (f, low, high, cell, shade) => plainly(sculpt(f, low, high, Array.isArray(cell) ? cell : [cell, cell, cell], shade));
// Only the faces some corner of which keep(x, y, z) holds, and the corners they use.
const kept = (g, keep) => {
  const id = new Map();
  const out = { position: [], normal: [], color: [], index: [] };
  const ok = g.color.map((_, i) => keep(g.position[i * 3], g.position[i * 3 + 1], g.position[i * 3 + 2]));
  for (let i = 0; i < g.index.length; i += 3) {
    const three = [g.index[i], g.index[i + 1], g.index[i + 2]];
    if (!three.some((k) => ok[k])) continue;
    for (const k of three) {
      if (!id.has(k)) { id.set(k, id.size); for (let j = 0; j < 3; j += 1) { out.position.push(g.position[k * 3 + j]); out.normal.push(g.normal[k * 3 + j]); } out.color.push(g.color[k]); }
      out.index.push(id.get(k));
    }
  }
  return out;
};
const LEVELS = [{ name: 'near', robe: 0.0120, waist: 0.0105, body: 0.0082, mask: 0.0022, head: 0.0050, hand: 0.0038, wing: 1 }, { name: 'far', robe: 0.0180, waist: 0.0125, body: 0.0165, mask: 0.0058, head: 0.0110, hand: 0.0072, wing: 0.55 }, { name: 'shade', robe: 0.045, waist: 0.045, body: 0.040, mask: 0.025, head: 0.030, hand: 0, wing: 0.34 }];
const only = process.argv[2]?.split(',');
const pieces = [];
const put = (level, pose, part, g) => { pieces.push({ level, pose, part, ...g }); console.log(level, pose ?? '-', part, g.index.length / 3); };
for (const l of LEVELS) {
  if (only && !only.includes(l.name)) continue;
  put(l.name, null, 'skirt', carve(hems, [-0.44, -0.004, -0.52], [0.44, 0.86, 0.46], [l.robe, l.robe * 1.7, l.robe], 0.110));
  put(l.name, null, 'waist', carve(waist, [-0.34, 0.56, -0.34], [0.34, 1.13, 0.34], l.waist, 0.060));
  for (const s of [-1, 1]) for (const g of wing(s, l.wing)) put(l.name, null, 'wing', g);
  for (const [name, pose] of Object.entries(POSES)) {
    const local = turner(...pose.head);
    const region = (x, y, z) => regionOf(local(x, y, z), pose.fury);
    put(l.name, name, 'body', carve(upper(pose), [-0.42, 1.02, -0.20], [0.42, 1.60, 0.42], l.body, 0.070));
    put(l.name, name, 'mask', kept(carve(top(pose, 'mask'), [-0.16, 1.36, -0.22], [0.16, 1.80, 0.24], l.mask, 0.020), (...q) => region(...q) < 0.001));
    put(l.name, name, 'head', kept(carve(top(pose, 'head'), [-0.16, 1.40, -0.24], [0.16, 1.82, 0.24], l.head, 0.036), (...q) => region(...q) > -0.001));
    if (l.hand) for (const each of pose.hands) { const h = hand(each); put(l.name, name, 'hand', carve(h.f, h.low, h.high, l.hand, 0.020)); }
  }
}
// The header's length, the header, then each piece: places to a tenth of a millimetre, normals and shade in bytes, corners.
const list = [];
const chunks = [];
let at = 0;
const add = (array) => { const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength); const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]); chunks.push(padded); const was = at; at += padded.length; return was; };
for (const p of pieces) {
  const count = p.position.length / 3;
  if (count > 65535) throw new Error(p.part + ' has too many corners: ' + count);
  const skin = new Int8Array(count * 4);
  for (let i = 0; i < count; i += 1) { for (let k = 0; k < 3; k += 1) skin[i * 4 + k] = Math.round(clamp(p.normal[i * 3 + k], -1, 1) * 127); skin[i * 4 + 3] = Math.round(clamp(p.color[i]) * 127); }
  list.push({ level: p.level, pose: p.pose, part: p.part, count, corners: p.index.length, position: add(Int16Array.from(p.position, (v) => Math.round(v * 10000))), skin: add(skin), index: add(Uint16Array.from(p.index)) });
}
let head = Buffer.from(JSON.stringify({ pieces: list, poses: Object.keys(POSES) }));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
const out = Buffer.concat([size, head, ...chunks]);
const to = process.argv[3] ?? new URL('./angel.bin', import.meta.url);
writeFileSync(to, out);
console.log('angel.bin', (out.length / 1e6).toFixed(2), 'MB');
