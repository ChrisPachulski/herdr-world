// A garden angel of weathered limestone, as tall as a jug, on its own small plinth: a shy one. It never
// moves while it is looked at. Look away and it has changed its mind: it hides its eyes, peeps, hushes,
// offers a jelly baby, sulks. First click: a knock, and a little dust. Second: something knocks back from
// inside. Third: the light goes for a sixth of a second, and it stands nearer, very nearly smiling.
import { THREE, clamp, mix, ease, mat, bar, crew, sheet, group, shade, halo, motes, clockwork, sounds, canvasTex, tiled, reliefOf, cloud, disc, hash, TAU, LOW, chance } from './craft.js';

const NECK = 0.1935;                                 // where the head turns
const [UPPER, FORE] = [0.037, 0.032];
const bell = (x, wide) => Math.exp(-((x / wide) ** 2));
const step = (a, b, x) => ease(clamp((x - a) / (b - a)));
// A line through [at, value] points, smoothly.
const along = (list, x) => {
  for (let k = 1; k < list.length; k += 1) if (x <= list[k][0]) return mix(list[k - 1][1], list[k][1], ease(clamp((x - list[k - 1][0]) / (list[k][0] - list[k - 1][0]))));
  return list[list.length - 1][1];
};
// The same with no flats at the points: a curve a hand would draw.
const flow = (list, x) => {
  let k = 1;
  while (k < list.length - 1 && x > list[k][0]) k += 1;
  const slope = (i) => { const [a, b] = [list[Math.max(0, i - 1)], list[Math.min(list.length - 1, i + 1)]]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [[x0, y0], [x1, y1]] = [list[k - 1], list[k]];
  const [w, t] = [x1 - x0, clamp((x - x0) / (x1 - x0))];
  return y0 * (1 + 2 * t) * (1 - t) ** 2 + slope(k - 1) * w * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + slope(k) * w * t * t * (t - 1);
};
const noise = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 310 + y * 170 + 1.3) + 0.25 * Math.sin(z * 290 - y * 230 + x * 90);

// Stone: every vertex is tinted by how deep it lies, with soot in the hollows and moss in the wet ones.
const tint = new THREE.Color();
function dress(g, deep = null, dry = false) {
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
  const ink = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const d = clamp(deep ? deep[i] : 0.12);
    const stain = noise(x, y, z);
    const wet = dry ? 0 : clamp(d * 2.2 - 0.35) * step(0.32, 0.7, stain);
    const light = (0.81 + 0.19 * n.getY(i)) * (0.53 + 0.72 * stain) * (1 - 0.96 * d) ** 2;
    tint.setRGB(1 - 0.48 * wet, 1 - 0.24 * wet, 1 - 0.54 * wet).multiplyScalar(light);
    tint.toArray(ink, i * 3);
    uv.setXY(i, (x * 0.8 + z * 0.6) * 17, (y + z * 0.35) * 17);
  }
  g.setAttribute('color', new THREE.BufferAttribute(ink, 3));
  return g;
}
// A carved sheet: at(u, v) gives x, y, z and how deep the place lies, 0 to 1.
function carved(cols, rows, at, wrap = false, dry = false) {
  const deep = [];
  const g = sheet(cols, rows, (u, v) => { const [x, y, z, d = 0.1] = at(u, v); deep.push(d); return [x, y, z]; }, undefined, wrap);
  return dress(g, deep, dry);
}

function limestone() {
  const draw = (pen, w, h, tall) => {
    pen.fillStyle = tall ? '#A0A0A0' : '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    cloud(pen, w, h, 50, tall ? 'rgba(60,60,60,' : 'rgba(42,54,56,', 0.36, 4);
    cloud(pen, w, h, 30, tall ? 'rgba(220,220,220,' : 'rgba(212,224,230,', 0.22, 9);
    for (let k = 0; k < 1300; k += 1) {
      pen.fillStyle = tall ? 'rgba(30,30,30,' + 0.5 * hash(k) + ')' : (k % 3 ? 'rgba(70,62,48,' : 'rgba(255,252,240,') + 0.3 * hash(k) + ')';
      disc(pen, hash(k * 3.3) * w, hash(k * 5.9) * h, 0.4 + 1.3 * hash(k * 7.7) ** 3);
    }
    // Lichen: ash and olive rosettes, each a ring of small lobes.
    for (let k = 0; k < 15; k += 1) {
      const [x, y, r] = [hash(k * 9.1 + 2) * w, hash(k * 4.7 + 5) * h, 3 + 8 * hash(k * 6.3)];
      for (let i = 0; i < 26; i += 1) {
        const [a, q] = [hash(k * 31 + i) * TAU, r * Math.sqrt(hash(k * 17 + i * 3))];
        pen.fillStyle = tall ? 'rgba(210,210,210,0.35)' : (k % 3 ? 'rgba(145,161,134,0.5)' : 'rgba(91,105,79,0.45)');
        disc(pen, x + Math.cos(a) * q, y + Math.sin(a) * q, 1 + r * 0.16);
      }
    }
  };
  const map = tiled(canvasTex(256, 256, (pen, w, h) => draw(pen, w, h, false)));
  const relief = reliefOf(256, 256, (pen, w, h) => draw(pen, w, h, true), 1.6);
  if (relief) tiled(relief);
  const stone = mat('#576874', { rough: 0.56, map, relief, deep: 0.85, tinted: true, shine: 0.73 });
  if (LOW) stone.emissive.copy(stone.color).multiplyScalar(0.08);
  return stone;
}

// The robe: a long gown, girdled high, its overfold hanging to the hip, the skirt in deep pleats.
const WIDE = [[0.024, 0.0385], [0.05, 0.0335], [0.09, 0.0285], [0.118, 0.0262], [0.134, 0.0205], [0.1445, 0.0176], [0.155, 0.0196], [0.165, 0.0203], [0.172, 0.0194], [0.1772, 0.0177], [0.1812, 0.0148], [0.1848, 0.0098], [0.189, 0.0066], [0.194, 0.0056], [0.201, 0.0055]];
const DEEP = [[0.024, 0.035], [0.05, 0.029], [0.09, 0.0245], [0.118, 0.0222], [0.134, 0.0172], [0.1445, 0.0146], [0.155, 0.0158], [0.165, 0.0156], [0.172, 0.0142], [0.1772, 0.0122], [0.1812, 0.0102], [0.1848, 0.0082], [0.189, 0.0064], [0.194, 0.0056], [0.201, 0.0055]];
const GIRD = 0.1445;
function robeAt(a, y) {
  const [w, d] = [flow(WIDE, y), flow(DEEP, y)];
  const low = 1 - step(0.06, 0.145, y);
  const hem = 0.117 + 0.0045 * Math.sin(a * 7 + 0.6) + 0.007 * Math.cos(a * 2 + 0.8);
  const over = step(hem - 0.0012, hem + 0.0012, y) * (1 - step(0.136, 0.144, y));
  // Pleats that wander a little, sharp in the hollow and round on the ridge.
  const s = a * 7 + 0.7 * Math.sin(a * 2 + 1) + 7 * (y - 0.1) * Math.sin(a + 0.5);
  const fold = Math.abs(Math.sin(s)) ** 0.75;
  const [x, z] = [Math.sin(a), Math.cos(a)];
  const high = step(GIRD - 0.001, GIRD + 0.004, y);
  let out = (fold - 0.55) * (0.0021 + 0.0051 * low) * (1 - over * 0.45) * (1 - high) + over * 0.0028;
  let sag = 0.55 * (1 - fold) * (0.4 + low) * (1 - high) + 0.55 * bell(y - hem + 0.002, 0.0022) * (y < hem ? 1 : 0.2);
  if (z > 0) out += 0.0036 * bell(Math.abs(x) - 0.43, 0.25) * bell(y - 0.1645, 0.0085) + 0.0042 * bell(x - 0.36, 0.3) * bell(y - 0.076, 0.024);
  if (high > 0) {
    // The bodice: two cloths drawn from the shoulders and crossed over the bosom, the left one uppermost.
    const px = x * w;
    const front = step(-0.1, 0.35, z);
    const [one, two] = [(0.1685 - 1.55 * px - y) / 1.84, (0.1685 + 1.55 * px - y) / 1.84];
    const by = one > 0 ? one : two;
    const cloth = step(-0.0004, 0.0009, Math.max(one, two));
    const ply = 0.5 + 0.5 * Math.cos((by / 0.0076) * TAU + 0.4 * Math.sin(px * 190));
    const soft = 1 - 0.6 * step(0.012, 0.03, by);
    const back = 0.5 + 0.5 * Math.cos(a * 12 + y * 60);
    const bare = 1 - step(0.18, 0.187, y);
    out += high * (front * cloth * (0.0004 + 0.0014 * ply * soft * (1 - 0.8 * step(0.72, 0.95, Math.abs(x))) + (one > 0 ? 0.0006 : 0)) + (1 - front) * 0.0011 * back * bare) * mix(1, bare, 0.8);
    sag += high * (front * (0.42 * (1 - ply) ** 2 * soft * cloth * (1 - 0.7 * step(0.72, 0.95, Math.abs(x))) + 0.45 * bell(one, 0.0011) + 0.35 * (one < 0 ? bell(two, 0.0011) : 0)) + (1 - front) * 0.4 * (1 - back) * bare);
  }
  return [x * (w + out), y, z * (d + out) - 0.001 * step(0.182, 0.194, y), 0.08 + sag + 0.3 * bell(y - 0.024, 0.012)];
}

const RX = 0.0112; const RY = 0.0152; const RZ = 0.0128; const MID = 0.0165;
// The head from the neck up: an oval face, lids lowered; "smile" lifts the corners of its mouth.
function face(smile) {
  return carved(36, 34, (u, v) => {
    const t = Math.abs(u * 2 - 1);
    const a = Math.sign(u - 0.5) * (t < 0.8 ? 1.35 * (t / 0.8) ** 1.2 : mix(1.35, Math.PI, (t - 0.8) / 0.2));
    const l = v < 0.09 ? mix(-Math.PI / 2, -1.08, v / 0.09) : v < 0.9 ? mix(-1.08, 0.42, (v - 0.09) / 0.81) : mix(0.42, Math.PI / 2, (v - 0.9) / 0.1);
    const [x, y, z] = [Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l)];
    const f = step(0.05, 0.5, z);
    const side = Math.abs(x);
    const jaw = 1 - 0.1 * clamp(-y) ** 1.5 + 0.03 * bell(y + 0.25, 0.25);
    // Sockets, the round of the eye under its lid, the brow running down into the nose.
    let out = -0.0013 * bell(side - 0.33, 0.17) * bell(y - 0.06, 0.12) + 0.0013 * bell(side - 0.37, 0.14) * bell(y - 0.01, 0.085);
    const brow = y - 0.2 - 0.05 * bell(side - 0.42, 0.22);
    out += 0.0005 * bell(brow, 0.06) * bell(side - 0.34, 0.26);
    const ridge = step(0.26, -0.26, y) * step(-0.35, -0.27, y);
    out += (0.0005 + 0.0025 * ridge) * bell(x, 0.075 + 0.035 * ridge) * step(0.3, 0.14, y) * step(-0.36, -0.28, y) + 0.0007 * bell(side - 0.1, 0.045) * bell(y + 0.27, 0.05);
    // The mouth: a bow above, fuller below.
    const lip = y + 0.505 - (0.1 + smile * 1.5) * x * x;
    const mouth = bell(x, 0.2 + smile * 0.05);
    out += mouth * (0.0009 * bell(lip - 0.06, 0.045) + 0.0012 * bell(lip + 0.065, 0.055)) - 0.0004 * bell(x, 0.24) * bell(lip, 0.03) - 0.0004 * bell(x, 0.16) * bell(y + 0.66, 0.05);
    out += 0.0026 * bell(y + 0.82, 0.24) * bell(x, 0.34) + (0.0004 + smile * 0.0006) * bell(side - 0.46, 0.2) * bell(y + 0.24, 0.17);
    const lid = y + 0.05 - 0.9 * (side - 0.37) ** 2;
    const deep = 0.85 * bell(lid, 0.028) * bell(side - 0.37, 0.15) + 0.2 * bell(y - 0.115, 0.035) * bell(side - 0.36, 0.17) + 0.65 * bell(x, 0.21 + smile * 0.06) * bell(lip, 0.03) + 0.25 * bell(side - 0.1, 0.05) * bell(y + 0.335, 0.03);
    const tuck = 1 - 0.07 * step(1.3, 1.7, Math.abs(a)) * step(-0.75, -0.4, y);                 // under the hair
    return [x * RX * jaw * tuck, MID + y * RY, z * RZ * tuck + out * f, deep * f + 0.07 + 0.3 * step(-0.86, -0.98, y)];
  }, true, true);
}
// Its hair, by the way it is combed: q runs over the head from the parting to the ears and nape, p from
// the brow to the knot, so every lock follows the comb.
const brink = (q) => flow([[0, 0.62], [0.5, 0.76], [1, 1.02], [1.5, 1.27], [2.2, 1.6], [3.15, 2.15]], Math.abs(q));
function tress(q, p) {
  const from = brink(q);
  const on = step(from - 0.02, from + 0.2, p);
  const near = 1 - 0.75 * step(2.1, 2.9, p);
  const lock = Math.sin(Math.abs(q) * 11 + 1.1 * Math.sin(p * 5.5 + Math.abs(q)) + 0.2);
  const r = 0.965 + 0.165 * on + 0.056 * lock * on * near * (0.55 + 0.45 * step(0.5, 1.2, Math.abs(q))) + 0.022 * on * near * Math.sin(p * 11 + Math.abs(q) * 2) - 0.012 * bell(q, 0.09) * on * near;
  return [Math.sin(p) * Math.sin(q) * RX * r * 1.03, MID + Math.sin(p) * Math.cos(q) * RY * r, Math.cos(p) * RZ * r - 0.0004, 0.08 + 0.62 * clamp(0.4 - lock * 0.6) * on + 0.3 * (1 - on)];
}
function hair(pile, stone) {
  pile.put(stone, carved(50, 12, (u, v) => { const q = (u - 0.5) * TAU; return tress(q, mix(brink(q) - 0.03, Math.PI - 0.01, v ** 1.15)); }, true));
  // The knot, wound like a shell.
  pile.put(stone, carved(14, 9, (u, v) => {
    const [a, l] = [u * TAU, v * Math.PI];
    const w = Math.sin(a * 2 + l * 4.5);
    const r = 0.0068 * (1 + 0.11 * w * Math.sin(l));
    return [Math.sin(a) * Math.sin(l) * r, Math.cos(a) * Math.sin(l) * r, 0.8 * Math.cos(l) * r, 0.25 - 0.25 * w];
  }, true), [0, MID + 0.0015, -0.0168], [0, Math.PI, 0]);
  // A fillet round the head, lying on the hair.
  const band = Array.from({ length: 20 }, (_, k) => {
    const a = (k / 20) * TAU;
    const l = 0.62 + 0.33 * Math.cos(a);
    const [x, y, z] = [Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l)];
    // Over a lock and a hollow together, so that it lies even.
    const rise = [-0.215, -0.07, 0.07, 0.215].reduce((sum, off) => { const [hx, hy, hz] = tress(Math.atan2(x, y) + off, Math.acos(z)); return sum + Math.hypot(hx / RX / 1.03, (hy - MID) / RY, (hz + 0.0004) / RZ) / 4; }, 0) + 0.035;
    return [x * RX * rise * 1.03, MID + y * RY * rise, z * RZ * rise - 0.0004];
  });
  pile.put(stone, dress(bar(band, 0.0009, 30, 5, { closed: true })));
  // A few curls that got away: at the temples and the nape.
  for (const s of [-1, 1]) for (const [x, y, z, long, wide] of [[0.0101, 0.0178, 0.0012, 0.0118, 0.0011], [0.0076, 0.0068, -0.0086, 0.0085, 0.0012]]) {
    const curl = Array.from({ length: 11 }, (_, i) => { const [c, r] = [i * 1.25 * s, wide * (0.5 + 0.5 * Math.sin(i * 0.3))]; return [s * x + Math.cos(c) * r, y - (i / 10) * long, z + Math.sin(c) * r]; });
    pile.put(stone, dress(bar(curl, (t) => 0.00105 * (1 - 0.65 * t), 16, 4)));
  }
}

// Round the blade over its shaft, curling the tip back into the next rank.
function feather(long, wide, s) {
  return carved(10, 7, (u, down) => {
    const a = -u * TAU;
    const v = [0, 0.15, 0.34, 0.58, 0.78, 0.9, 0.97, 1][Math.round(down * 7)];
    const side = Math.sin(a);
    const out = Math.cos(a);
    const r = Math.sqrt(1 - (v * 2 - 1) ** 4);
    const w = wide * r * (0.34 + 0.23 * v);
    const ridge = bell(side, 0.22);
    const x = side * w + s * long * (0.08 * v - 0.16 * v * v);
    const z = out * w * (0.48 + 0.19 * ridge) + s * side * w * 0.24 - 0.003 * v * v;
    const hollow = 0.07 + 0.5 * (1 - r) + 0.58 * side ** 4 + 0.08 * (1 - ridge);
    return [x, -v * long, z, hollow];
  }, true);
}
// The high shoulder of each wing curves forward over four overlapping ranks.
// The small coverts lie nearest the viewer, hiding the roots of the primaries.
function wing(pile, stone, s) {
  const rows = [[8, 0.127, 0.014, 0.174], [7, 0.085, 0.016, 0.19],
    [7, 0.057, 0.015, 0.203], [6, 0.035, 0.017, 0.21]];
  const place = (q, top, rank) => [
    s * (0.009 + q * 0.05),
    top + 0.028 * Math.sin(q * 2.84) - 0.019 * q,
    -0.033 - 0.007 * Math.sin(q * Math.PI) + rank * 0.005 + 0.013 * q * q + 0.009 * bell(q, 0.15),
  ];
  rows.forEach(([n, long, wide, top], rank) => {
    for (let k = 0; k < n; k += 1) {
      const q = (k + 0.35 * (rank % 2)) / (n - 0.5);
      const l = long * (0.78 + 0.28 * Math.sin(q * 2.8)) * (0.93 + 0.14 * hash(k * 3 + rank));
      pile.put(stone, feather(l, wide, s), place(q, top, rank), [0.035, -s * 0.2, s * (q * 0.12 - 0.07)]);
    }
  });
  const edge = [[0, 0.17], [0, 0.199], [0.19, 0.211], [0.48, 0.212], [0.71, 0.211], [0.93, 0.205], [1, 0.176]]
    .map(([q, y]) => place(q, y, 2));
  pile.put(stone, dress(bar(edge, (t) => 0.0068 * (1 - 0.84 * t ** 3), 28, 10)));
  // A fringe of short, blunt feathers follows the bend over the shoulder.
  for (let k = 0; k < 7; k += 1) {
    const q = (k + 0.6) / 8;
    const at = place(q, 0.213, 3.25);
    pile.put(stone, feather(0.02 + 0.006 * hash(k), 0.012, s), at, [0.03, -s * 0.2, s * (0.4 - q * 0.83)]);
  }
}

// A hand, fingers up +y, its palm to +z, its thumb on the side k: flat, spread, point or cup.
function hand(k, kind) {
  const pile = [];
  pile.push(carved(10, 6, (u, v) => {
    const a = u * TAU;
    const r = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 3.2));
    return [Math.sin(a) * mix(0.0028, 0.0045, v) * r, -0.0012 + v * 0.0115, Math.cos(a) * 0.0021 * r, 0.12];
  }, true));
  for (let i = 0; i < 4; i += 1) {
    const x = k * (1.5 - i) * 0.00195;
    const long = [0.0086, 0.0096, 0.009, 0.0072][i];
    const fan = kind === 'spread' ? k * [0.34, -0.06, -0.2, -0.36][i] : k * (1.5 - i) * -0.012;
    const curl = kind === 'point' && i ? 1 : 0;
    const bend = kind === 'cup' ? 0.0035 : 0.0009;
    const path = curl ? [[x, 0.0085, 0], [x, 0.0122, 0.0008], [x, 0.0128, 0.0033], [x, 0.0098, 0.0042], [x, 0.0078, 0.003]]
      : [0, 0.35, 0.7, 1].map((t) => [x + Math.sin(fan) * long * t, 0.0076 + long * t * Math.cos(fan), bend * t * t]);
    pile.push(dress(bar(path, (t) => 0.00142 * (1 - 0.19 * t + 0.08 * bell(t - 0.4, 0.12)) * Math.sqrt(Math.max(0, 1 - clamp((t - 0.81) / 0.19) ** 2)), 9, 7)));
  }
  const thumb = kind === 'point' ? [[0.0026, 0.002, 0.0006], [0.0042, 0.006, 0.0026], [0.0022, 0.0092, 0.0046]] : [[0.0026, 0.0015, 0.0004], [0.005, 0.0052, 0.0014], [0.006, 0.0094, 0.0016]];
  pile.push(dress(bar(thumb.map(([x, y, z]) => [x * k, y, z]), (t) => 0.00135 * (1 - 0.25 * t) * Math.sqrt(Math.max(0.24, 1 - clamp((t - 0.8) / 0.2) ** 2)), 5, 5)));
  return pile;
}

// Poses. Wrists of its left (x +) and right hands, the way the fingers point, where the palm looks and
// what the hand does; "h" is measured from the neck and goes with the head.
const veil = (s, kind = 'flat', low = 0) => ({ h: 1, at: [s * 0.0076, 0.0048 - low, 0.016], to: [-s * 0.19, 0.97, -0.14], palm: [0, -0.05, -1], kind });
const rest = (s) => ({ at: [s * 0.033, 0.123, 0.0135], to: [-s * 0.2, -1, 0.28], palm: [-s, 0, 0], kind: 'flat' });
const POSES = [
  { head: [-0.54, 0, 0], arms: [veil(1), veil(-1)] },
  { head: [-0.35, 0.1, 0.1], arms: [veil(1, 'spread', 0.001), veil(-1, 'spread', 0.0025)] },
  { head: [0.1, -0.06, -0.1], arms: [rest(1), { h: 1, at: [-0.0012, -0.0068, 0.0212], to: [0.02, 1, -0.12], palm: [1, 0, 0.1], kind: 'point' }] },
  { head: [0.22, 0.12, 0.12], arms: [rest(1), { at: [-0.0165, 0.157, 0.043], to: [0.12, 0.08, 1], palm: [0, 1, -0.05], kind: 'cup' }] },
  { head: [-0.14, -1.05, 0.06], arms: [{ at: [-0.006, 0.158, 0.0285], to: [-1, 0.12, -0.35], palm: [-0.3, 0, -1], kind: 'flat' }, { at: [0.008, 0.151, 0.025], to: [1, 0.1, -0.35], palm: [0.3, 0, -1], kind: 'flat' }] },
  { head: [0.24, 0.05, -0.08], arms: [veil(1), veil(-1, 'flat', 0.0012)] },
];
const ears = (s) => ({ h: 1, at: [s * 0.0162, 0.0062, 0.003], to: [-s * 0.08, 1, -0.12], palm: [-s, 0, 0], kind: 'flat' });
const DEAF = { head: [0.24, 0, 0.05], arms: [ears(1), ears(-1)] };
const LINES = ['It did not move', 'It is not peeping', 'You blinked', 'It moved. It brought a sweet', 'It is not speaking to you', 'Your turn to hide'];

export default {
  id: 'angel', line: 'A garden angel. A shy one',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const fig = group(g);
    shade(fig, 0.047, 0.047, 0.7);
    const stone = limestone();
    const still = crew(fig);
    // The plinth: a turned drum with a moulded foot and lip, two chips out of its edge.
    const PLINTH = [[0, 0.0005], [0.0465, 0.0005], [0.0475, 0.002], [0.0475, 0.006], [0.0462, 0.0075], [0.0438, 0.0085], [0.0424, 0.0105], [0.0418, 0.014], [0.0422, 0.0175], [0.044, 0.0195], [0.0452, 0.0205], [0.0452, 0.0238], [0.0442, 0.025], [0.03, 0.0256], [0, 0.0256]];
    still.put(stone, carved(36, PLINTH.length - 1, (u, v) => {
      const k = Math.round(v * (PLINTH.length - 1));
      const [r, y] = PLINTH[k];
      const a = u * TAU;
      const chip = bell(a - 0.75, 0.09) * bell(y - 0.024, 0.004) + 0.8 * bell(a - 5.3, 0.13) * bell(y - 0.003, 0.004);
      const q = r - chip * 0.0045 + 0.0002 * Math.sin(a * 13) * Math.sin(a * 5 + k);
      return [Math.sin(a) * q, y - chip * 0.001, Math.cos(a) * q, 0.12 + 0.6 * bell(y - 0.0095, 0.003) + 0.5 * bell(y - 0.0185, 0.002) + (y > 0.0252 && r > 0.02 ? 0.5 : 0) - chip * 0.2];
    }, true));
    still.put(stone, carved(52, 15, (u, v) => robeAt(u * TAU, mix(0.0245, GIRD, v)), true));
    // The bodice is cut finer, finest in front.
    still.put(stone, carved(60, 21, (u, v) => { const t = u * 2 - 1; return robeAt(Math.PI * (0.5 * t + 0.5 * t ** 3), mix(GIRD, 0.201, v)); }, true));
    // Its girdle, tied, two ends hanging; and its toes.
    const girdle = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * TAU; const y = GIRD + 0.0004 - 0.0015 * Math.cos(a); const [x, , z] = robeAt(a, y); return [x * 1.03, y, z * 1.03]; });
    still.put(stone, dress(bar(girdle, 0.0013, 30, 5, { closed: true })));
    for (const s of [-1, 1]) {
      still.put(stone, dress(bar([[0, 0.1445, 0.0172], [s * 0.0015, 0.138, 0.0198], [s * 0.003, 0.127, 0.0252], [s * 0.0024, 0.116 - s * 0.003, 0.0274]], (t) => 0.00095 + 0.0006 * bell(t - 0.96, 0.05), 9, 5)));
      still.put(stone, carved(8, 5, (u, v) => { const [a, l] = [u * TAU, (v - 0.5) * Math.PI]; return [Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l), 0.2]; }, true), [s * 0.0105, 0.0275, 0.036], [0, s * 0.2, 0], [0.0042, 0.0026, 0.0062]);
      wing(still, stone, s);
    }
    still.done();

    const head = group(fig, [0, NECK, 0]);
    const skull = new THREE.Mesh(face(0), stone);
    head.add(skull);
    const faces = [skull.geometry, face(1)];
    const locks = crew(head);
    hair(locks, stone);
    locks.done();
    // Arms: a short sleeve hanging in folds from the shoulder, open at its hem, the arm bare below it.
    const ARM = [[0.0004, -0.0078], [0.0045, -0.0066], [0.007, -0.0038], [0.008, 0.0003], [0.0081, 0.006], [0.0082, 0.0115], [0.0089, 0.017], [0.0095, 0.0212], [0.0092, 0.0223], [0.0062, 0.0212], [0.0051, 0.0225], [0.005, 0.028], [0.0045, 0.0325], [0.0038, 0.0365], [0.0025, 0.0385], [0.0003, 0.0395]];
    const sleeve = carved(20, ARM.length - 1, (u, v) => {
      const k = Math.round(v * (ARM.length - 1));
      const [r, y] = ARM[k];
      const a = u * TAU;
      const cloth = k < 9 ? step(-0.002, 0.018, y) : 0;
      const f = Math.sin(a * 4 + y * 90);
      const q = r + cloth * 0.0011 * f;
      return [Math.sin(a) * q, y + cloth * 0.0009 * Math.sin(a * 4 + 1.2), Math.cos(a) * q, k === 9 || k === 10 ? 0.75 : 0.12 + cloth * (0.2 - 0.26 * f)];
    }, true);
    const BARE = [[0.0003, -0.0049], [0.0027, -0.004], [0.0042, -0.0021], [0.0047, 0.001], [0.0047, 0.007], [0.0042, 0.014], [0.0034, 0.0215], [0.0027, 0.0275], [0.0024, 0.0312], [0.0015, 0.0332], [0.0003, 0.0338]];
    const lower = carved(12, BARE.length - 1, (u, v) => {
      const [r, y] = BARE[Math.round(v * (BARE.length - 1))];
      return [Math.sin(u * TAU) * r, y, Math.cos(u * TAU) * r, 0.1];
    }, true);
    const arms = [1, -1].map((s) => {
      const limb = (geometry) => { const m = new THREE.Mesh(geometry, stone); fig.add(m); return m; };
      const hands = {};
      for (const kind of ['flat', 'spread', 'point', 'cup']) {
        const pile = crew(new THREE.Group());
        for (const piece of hand(-s, kind)) pile.put(stone, piece);
        hands[kind] = pile.done()[0].geometry;
      }
      return { s, upper: limb(sleeve), fore: limb(lower), hand: limb(hands.flat), hands };
    });
    // A jelly baby of its own size.
    const sweet = group(fig);
    const jelly = mat('#E2542C', { rough: 0.24, glow: '#7A1206', power: 0.55, shine: 1.2 });
    const babies = crew(sweet);
    const drop = new THREE.SphereGeometry(1, 10, 6);
    for (const [x, y, z, a, b, c] of [[0, 0.0038, 0, 0.0024, 0.0032, 0.0018], [0, 0.0083, 0, 0.0021, 0.0021, 0.0018], [0.0022, 0.0046, 0.0006, 0.0009, 0.0016, 0.0009], [-0.0022, 0.0046, 0.0006, 0.0009, 0.0016, 0.0009], [0.0012, 0.0011, 0.0004, 0.0012, 0.0013, 0.0014], [-0.0012, 0.0011, 0.0004, 0.0012, 0.0013, 0.0014]]) babies.put(jelly, drop, [x, y, z], [0, 0, 0], [a, b, c]);
    babies.done();

    const [X, Y, Z, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
    const aim = (o, from, to, face3) => {
      Y.copy(to).normalize();
      Z.copy(face3).addScaledVector(Y, -face3.dot(Y)).normalize();
      X.crossVectors(Y, Z);
      o.position.copy(from);
      o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    };
    const [wrist, way, palm, elbow, line, pole] = Array.from({ length: 6 }, () => new THREE.Vector3());
    const strike = ({ head: [a, b, c], arms: want }, smile) => {
      head.rotation.set(a, b, c, 'YXZ');
      skull.geometry = faces[smile ? 1 : 0];
      arms.forEach((arm, k) => {
        const p = want[k];
        const shoulder = new THREE.Vector3(arm.s * 0.0188, 0.1715, -0.0005);
        wrist.set(...p.at); way.set(...p.to); palm.set(...p.palm);
        if (p.h) { wrist.applyEuler(head.rotation); way.applyEuler(head.rotation); palm.applyEuler(head.rotation); wrist.y += NECK; }
        line.subVectors(wrist, shoulder);
        const far = Math.min(line.length(), (UPPER + FORE) * 0.995);
        line.normalize();
        const near = (UPPER * UPPER - FORE * FORE + far * far) / (2 * far);
        pole.set(arm.s * 0.34, -1, 0.05).addScaledVector(line, -pole.dot(line)).normalize();
        elbow.copy(shoulder).addScaledVector(line, near).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER * UPPER - near * near)));
        wrist.copy(shoulder).addScaledVector(line, far);
        aim(arm.upper, shoulder, line.subVectors(elbow, shoulder), pole.set(0, 0.01, 1));
        aim(arm.fore, elbow, line.subVectors(wrist, elbow), pole);
        aim(arm.hand, wrist, way, palm);
        arm.hand.geometry = arm.hands[p.kind];
        arm.hand.scale.setScalar(p.kind === 'flat' && p.h ? 1.22 : 1);
        if (p.kind === 'cup') sweet.position.copy(wrist).addScaledVector(way, 0.0085).add(pole.set(0, 0.002, 0));
      });
      sweet.visible = want.some((p) => p.kind === 'cup');
      sweet.rotation.y = -0.3;
    };

    const dark = halo(g, '#000000', 0.62, [0, 0.12, 0], 0);
    dark.material.blending = THREE.NormalBlending;
    dark.material.depthTest = false;
    dark.renderOrder = 8;
    dark.visible = false;
    dark.scale.setScalar(0.01);
    const N = 34;
    const dust = motes(fig, N, '#CDC3AE', { additive: false });
    const grains = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, life: 0 }));
    const puff = (x, y, z, n) => {
      for (const p of grains) if (n > 0 && p.life <= 0) {
        n -= 1;
        const [a, b] = [chance() * TAU, chance()];
        Object.assign(p, { x, y, z, u: Math.cos(a) * 0.03 * b, v: 0.012 + 0.03 * chance(), w: Math.sin(a) * 0.03 * b + 0.018, life: 0.7 + 0.6 * chance() });
      }
    };
    const grit = (level = 1) => { sounds.air(1900, { to: 700, len: 0.13, level: 0.035 * level, q: 0.9 }); sounds.air(3600, { at: 0.05, to: 2200, len: 0.07, level: 0.02 * level, q: 2 }); sounds.thud(0.11, 0.035 * level, 150); };
    const knock = (at = 0, level = 1, f = 520) => { sounds.struck(f, { at, of: 'wood', level: 0.12 * level, len: 0.8 }); sounds.air(2600, { at, len: 0.03, level: 0.05 * level, q: 1.5 }); };

    const state = { pose: 0, moved: false, hidden: 0, seen: new Set(), turn: Math.PI / 2 + 0.12, near: 0, clicks: 0, smile: false, deaf: false, owner: 0, black: false };
    const hold = () => { strike(state.deaf ? DEAF : POSES[state.pose], state.smile); fig.rotation.y = state.turn; fig.position.set(Math.sin(state.owner) * state.near, 0, Math.cos(state.owner) * state.near); };
    const next = (share) => {
      state.moved = true;
      state.pose = (state.pose + 1) % POSES.length;
      const off = Math.atan2(Math.sin(state.owner - state.turn), Math.cos(state.owner - state.turn));
      state.turn += off * (state.pose === 5 ? 1 : share);
    };
    hold();
    return {
      group: g,
      line: () => (state.deaf ? 'It does not care for the bell' : state.smile ? 'It was always that close' : state.clicks % 3 === 2 ? 'Knock again. Try not to blink' : state.clicks % 3 === 1 ? 'Solid stone. Probably' : state.moved ? LINES[state.pose] : 'A garden angel. A shy one'),
      click(part, ctx) {
        if (play.busy) return;
        state.clicks += 1;
        const n = (state.clicks - 1) % 3;
        if (n === 0) { knock(0, 1); knock(0.17, 0.7, 500); puff(0.012, 0.165, 0.022, 14); play.at(0.17, () => puff(0.012, 0.165, 0.022, 9)); play.go(0.5, () => {}); }
        if (n === 1) {
          knock(0, 0.9);
          puff(-0.01, 0.16, 0.022, 9);
          // A small dry tick from inside, a wait, then the same knock given back.
          for (const [at, l] of [[0.75, 0.6], [1.15, 0.5], [1.32, 0.8]]) { sounds.click(at, 0.05 * l, 2300); sounds.struck(940, { at, of: 'wood', level: 0.05 * l, len: 0.5 }); play.at(at, () => puff(0.004, 0.15, 0.022, 3)); }
          play.at(1.4, () => ctx?.say?.('Something knocked back'));
        }
        if (n === 2) {
          knock(0, 0.8);
          play.at(0.28, () => {
            state.black = true;
            sounds.click(0, 0.05, 1500);
            next(1);
            state.pose = state.pose === 4 ? 2 : 3;
            state.near = state.near > 0.02 ? 0 : 0.04;
            state.smile = true;
            hold();
            grit(1.2);
          });
          play.at(0.28 + 1 / 6, () => { state.black = false; sounds.click(0, 0.04, 1900); puff(0, 0.03, 0.045, 10); ctx?.say?.(state.near ? 'You blinked' : 'It moved. Politely'); });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const d = Math.min(dt, 0.1);
        const [e, f] = [ctx.eye, ctx.facing];
        let seen = true;
        if (e) {
          state.owner = Math.atan2(e.x, e.z);
          const [x, y, z] = [fig.position.x - e.x, 0.13 - e.y, fig.position.z - e.z];
          if (f) seen = (x * f.x + y * f.y + z * f.z) / (Math.hypot(x, y, z) * Math.hypot(f.x, f.y, f.z) || 1) > Math.cos((38 * Math.PI) / 180);
        }
        // Let the first visitor see the veiled face before the first change.
        if (seen) { state.hidden = 0; if (!state.black) state.seen.add(state.pose); } else if (!play.busy && (state.seen.size || state.moved || ctx.cloister)) {
          const was = state.hidden;
          state.hidden += d;
          if (was < 0.7 && state.hidden >= 0.7) {
            state.deaf = !!ctx.cloister;
            state.smile = false;
            state.near = 0;
            next(0.45);
            hold();
            grit();
          }
          if (was < 2.5 && state.hidden >= 2.5 && state.seen.size >= 3) { state.seen.clear(); ctx.flit?.(); }
        }
        dark.visible = state.black;
        dark.scale.setScalar(state.black ? 0.62 : 0.01);
        dark.material.opacity = state.black ? 1 : 0;
        stone.envMapIntensity = state.black ? 0.02 : 0.73;
        grains.forEach((p, k) => {
          if (p.life > 0) {
            p.life -= d;
            p.v -= 0.09 * d;
            const slow = Math.exp(-d * 2.4);
            p.u *= slow; p.w *= slow;
            p.x += p.u * d; p.y = Math.max(0.002, p.y + p.v * d); p.z += p.w * d;
          }
          dust.set(k, p.x, p.y, p.z, 0.002 + 0.0035 * hash(k), clamp(p.life) * 0.75);
        });
        dust.done();
      },
    };
  },
};