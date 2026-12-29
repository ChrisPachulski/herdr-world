// What lies under the pool's water: its tiled sides and the floor that runs level through the shallow end
// and then falls away into the diving well, the steps, the ladders and the lamps, and what is worth
// diving for: a seal in gold on the well's floor, a lost piece of a sonic, a tin submarine that still
// winds, some wishes, whatever it is that lives in the drain, and through an arch under the
// springboard a round room that nobody has ever stood dry in, with a sky in its ceiling.
import { THREE, std, canvasTex, sign, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan } from '../kit.js';
import { LEVEL, POOL, BATH, GROTTO, LADDERS, bathY } from '../plan.js';
import { relief } from '../../../../storyboard/shipkit.js';
import { SUNK } from './water.js';
import { dice } from './library.js';

const X0 = POOL.water.at[0] - POOL.water.half[0];
const X1 = POOL.water.at[0] + POOL.water.half[0];
const Z0 = POOL.water.at[1] - POOL.water.half[1];
const Z1 = POOL.water.at[1] + POOL.water.half[1];
const CZ = POOL.water.at[1];
const SURFACE = BATH.surface;
const BAND = 0.46;                                  // metres down from the deck the gold and cobalt band runs
const CROWN = GROTTO.spring + GROTTO.half;          // the passage's height over the well's floor
export const DRAIN = [X1 - 0.5, BATH.deep, Z0 + 0.52];
const TOY = [X1 - 2.7, BATH.deep, Z1 - 1.15];
const LOST = [GROTTO.at[0] + 2.17 * Math.sin(2.2), BATH.deep + 0.47, GROTTO.at[1] + 2.17 * Math.cos(2.2)];

// The lamps under the water: three along each long side a little under the surface, two by the arch
// down in the well, and one in the round room.
export const SUNK_LAMPS = [
  ...[LADDERS[0] + 0.1, (X0 + X1) / 2, LADDERS[1] - 0.1].flatMap((x) => [[Z1, -1], [Z0, 1]].map(([z, n]) => ({ at: [x, SURFACE - 0.62, z + n * 0.06], n: [0, 0, n], color: '#9FE4FF', level: 1 }))),
  ...[-1, 1].map((s) => ({ at: [X1 - 0.06, BATH.deep + 1.7, CZ + s * 1.75], n: [-1, 0, 0], color: '#9FE4FF', level: 1.05 })),
  { at: [GROTTO.at[0], BATH.deep + 0.42, GROTTO.at[1]], n: [0, 1, 0], color: '#FFB45A', level: 1.5 },
];

///////////////
// Drawing
///////////////

// Glass tesserae, `across` to the picture, each its own shade.
function tesserae(across, colors, grout, seed, gap = 0.07) {
  return (pen, w, h) => {
    const rand = dice(seed);
    const s = w / across;
    pen.fillStyle = grout;
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < Math.round(h / s); r += 1) {
      for (let c = 0; c < across; c += 1) {
        pen.fillStyle = colors[Math.floor(rand() ** 1.4 * colors.length)];
        pen.fillRect(c * s + s * gap, r * s + s * gap, s * (1 - 2 * gap), s * (1 - 2 * gap));
        const cloud = pen.createLinearGradient(c * s, r * s, c * s + s * (0.4 + rand() * 0.6), r * s + s);
        cloud.addColorStop(0, `rgba(255,255,255,${(rand() * 0.3).toFixed(2)})`);
        cloud.addColorStop(1, `rgba(0,40,50,${(rand() * 0.16).toFixed(2)})`);
        pen.fillStyle = cloud;
        pen.fillRect(c * s + s * gap, r * s + s * gap, s * (1 - 2 * gap), s * (1 - 2 * gap));
      }
    }
  };
}
// A picture already drawn, cut into small squares: a fine dark net with each square a little lighter or darker.
function cut(pen, w, h, s, seed) {
  const rand = dice(seed);
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const v = rand() - 0.5;
      pen.fillStyle = v > 0 ? `rgba(255,250,225,${(v * 0.34).toFixed(2)})` : `rgba(0,16,30,${(-v * 0.44).toFixed(2)})`;
      pen.fillRect(x, y, s, s);
    }
  }
  pen.fillStyle = 'rgba(4,20,30,0.42)';
  const g = Math.max(1, s * 0.13);
  for (let k = 0; k < w; k += s) pen.fillRect(k, 0, g, h);
  for (let k = 0; k < h; k += s) pen.fillRect(0, k, w, g);
}
// The band round the pool under its lip: cobalt, a silver wave between silver lines, a small Gallifreyan ring
// in every trough.
function drawBand(pen, w, h) {
  pen.fillStyle = '#123E86';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#0B2A62';
  pen.fillRect(0, h * 0.72, w, h * 0.28);
  pen.fillStyle = '#C4D8E6';
  for (const y of [0.05, 0.87]) pen.fillRect(0, h * y, w, h * 0.055);
  pen.lineWidth = h * 0.075;
  for (const [ink, lift] of [['#58B8DC', 0.05], ['#D6E6F0', 0]]) {
    pen.strokeStyle = ink;
    pen.beginPath();
    for (let x = -4; x <= w + 4; x += 4) pen.lineTo(x, h * (0.46 + lift * 2 + 0.17 * Math.sin((x / w) * TAU * 4)));
    pen.stroke();
  }
  for (let k = 0; k < 4; k += 1) gallifreyan(pen, ((k + 0.25) / 4) * w, h * 0.31, h * 0.145, '#E0ECF4', k * 5 + 3);
  cut(pen, w, h, h / 14, 11);
}
// The seal on the well's floor: silver on deep blue, a rope of silver round it.
function drawSeal(pen, w) {
  pen.clearRect(0, 0, w, w);
  const c = w / 2;
  const face = pen.createRadialGradient(c, c, 0, c, c, c);
  face.addColorStop(0, '#1F6BA8');
  face.addColorStop(0.7, '#123F7E');
  face.addColorStop(1, '#0A2450');
  pen.fillStyle = face;
  pen.beginPath();
  pen.arc(c, c, c * 0.985, 0, TAU);
  pen.fill();
  const rand = dice(71);
  for (let k = 0; k < 260; k += 1) {
    pen.fillStyle = `rgba(255,236,190,${(0.15 + rand() * 0.5).toFixed(2)})`;
    const a = rand() * TAU;
    const r = Math.sqrt(rand()) * c * 0.86;
    pen.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 3, 3);
  }
  gallifreyan(pen, c, c, c * 0.8, '#D2E4F0', 14);
  pen.strokeStyle = '#C2D8E6';
  pen.lineWidth = w * 0.022;
  pen.beginPath();
  pen.arc(c, c, c * 0.955, 0, TAU);
  pen.stroke();
  pen.lineWidth = w * 0.006;
  for (const r of [0.905, 0.87]) {
    pen.beginPath();
    pen.arc(c, c, c * r, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = '#E4F0F8';
  for (let k = 0; k < 48; k += 1) {
    pen.beginPath();
    pen.arc(c + Math.cos((k / 48) * TAU) * c * 0.888, c + Math.sin((k / 48) * TAU) * c * 0.888, w * (k % 4 ? 0.0035 : 0.007), 0, TAU);
    pen.fill();
  }
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  cut(pen, w, w, w / 128, 29);
  pen.restore();
}
// The ceiling of the round room, as seen lying on one's back in it: a burnt orange sky with two suns, the
// silver-leaved trees all round its foot, red hills behind them and a city under a dome of glass.
function drawSky(pen, w) {
  const c = w / 2;
  const rand = dice(1963);
  const sky = pen.createRadialGradient(c * 0.86, c * 0.8, 0, c, c, c);
  for (const [at, ink] of [[0, '#FFE7A2'], [0.14, '#FFC25A'], [0.4, '#F08A2C'], [0.68, '#C8481E'], [0.86, '#7E2420'], [1, '#3A1426']]) sky.addColorStop(at, ink);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, w);
  // Clouds drawn round in long thin bows.
  for (let k = 0; k < 90; k += 1) {
    const r = c * (0.24 + 0.5 * rand());
    const a = rand() * TAU;
    pen.strokeStyle = `rgba(${rand() < 0.5 ? '255,226,150' : '150,44,30'},${(0.10 + rand() * 0.22).toFixed(2)})`;
    pen.lineWidth = w * (0.002 + 0.007 * rand());
    pen.beginPath();
    pen.arc(c, c, r, a, a + 0.25 + rand() * 0.8);
    pen.stroke();
  }
  for (const [x, y, r] of [[0.86, 0.80, 0.135], [1.30, 1.08, 0.07]]) {
    const sun = pen.createRadialGradient(c * x, c * y, 0, c * x, c * y, c * r * 2.4);
    for (const [at, ink] of [[0, '#FFFFF4'], [0.38, '#FFF6D0'], [0.44, 'rgba(255,224,140,0.75)'], [1, 'rgba(255,190,80,0)']]) sun.addColorStop(at, ink);
    pen.fillStyle = sun;
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = '#FFF2BE';
    pen.lineWidth = w * 0.003;
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * TAU;
      pen.beginPath();
      pen.moveTo(c * x + Math.cos(a) * c * r * 1.15, c * y + Math.sin(a) * c * r * 1.15);
      pen.lineTo(c * x + Math.cos(a) * c * r * (k % 2 ? 1.45 : 1.8), c * y + Math.sin(a) * c * r * (k % 2 ? 1.45 : 1.8));
      pen.stroke();
    }
  }
  // The land stands round the edge with its feet outward, so there is a horizon wherever one looks.
  const round = (a, r) => [c + Math.cos(a) * r * c, c + Math.sin(a) * r * c];
  for (const [base, high, ink, k0] of [[0.80, 0.075, '#8E2A22', 1.3], [0.855, 0.06, '#5E1A22', 4.1], [0.905, 0.045, '#33101E', 2.2]]) {
    pen.fillStyle = ink;
    pen.beginPath();
    for (let k = 0; k <= 360; k += 1) {
      const a = (k / 360) * TAU;
      pen.lineTo(...round(a, base - high * (0.5 + 0.28 * Math.sin(a * 5 + k0) + 0.22 * Math.sin(a * 11 + k0 * 2))));
    }
    pen.arc(c, c, c * 1.5, TAU, 0, true);
    pen.fill();
  }
  const city = -0.55;
  pen.save();
  pen.translate(...round(city, 0.80));
  pen.rotate(city - Math.PI / 2);
  pen.scale(c, c);
  for (let k = -7; k <= 7; k += 1) {
    const high = 0.15 * Math.exp(-((k / 4) ** 2)) * (0.72 + 0.5 * rand()) + 0.02;
    pen.fillStyle = k % 2 ? '#F2C878' : '#C98838';
    pen.beginPath();
    pen.moveTo(k * 0.017 - 0.009, 0.01);
    pen.lineTo(k * 0.017 - 0.004, -high);
    pen.lineTo(k * 0.017 + 0.004, -high);
    pen.lineTo(k * 0.017 + 0.009, 0.01);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(214,242,246,0.95)';
  pen.fillStyle = 'rgba(190,232,240,0.26)';
  pen.lineWidth = 0.005;
  pen.beginPath();
  pen.arc(0, -0.01, 0.175, Math.PI, 0);
  pen.fill();
  pen.stroke();
  pen.lineWidth = 0.002;
  for (const s of [0.35, 0.7]) {
    pen.beginPath();
    pen.ellipse(0, -0.01, 0.175 * s, 0.175, 0, Math.PI, 0);
    pen.stroke();
  }
  pen.restore();
  for (let k = 0; k < 54; k += 1) {
    const a = (k / 54) * TAU + (rand() - 0.5) * 0.07;
    const near = rand();
    const [x, y] = round(a, 0.93 - 0.05 * near);
    const tall = c * (0.10 + 0.10 * near);
    const [dx, dy] = [-Math.cos(a), -Math.sin(a)];
    pen.strokeStyle = '#2A1420';
    pen.lineWidth = w * 0.004;
    pen.beginPath();
    pen.moveTo(...round(a, 1));
    pen.lineTo(x + dx * tall * 0.5, y + dy * tall * 0.5);
    pen.stroke();
    for (let i = 0; i < 46; i += 1) {
      const t = rand();
      const across = (rand() - 0.5) * tall * 0.75 * Math.sin(Math.PI * (0.12 + 0.85 * t));
      pen.fillStyle = ['#F4FAFA', '#C2D4D8', '#93AAB4', '#E2EEF0'][Math.floor(rand() * 4)];
      pen.beginPath();
      pen.arc(x + dx * tall * (0.2 + 0.85 * t) - dy * across, y + dy * tall * (0.2 + 0.85 * t) + dx * across, w * (0.0022 + 0.0034 * rand()), 0, TAU);
      pen.fill();
    }
  }
  cut(pen, w, w, w / 170, 83);
}
// The round room's wall: night blue going down to green, gold stars let into it.
function drawNight(pen, w, h) {
  const down = pen.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, '#3A1430');
  down.addColorStop(0.25, '#1C2A66');
  down.addColorStop(1, '#0E5A66');
  pen.fillStyle = down;
  pen.fillRect(0, 0, w, h);
  const rand = dice(17);
  for (let k = 0; k < 46; k += 1) {
    const [x, y, r] = [rand() * w, rand() * h * 0.85, h * (0.008 + 0.022 * rand() ** 2)];
    pen.fillStyle = k % 3 ? '#F2D27A' : '#CFF2EC';
    pen.beginPath();
    for (let i = 0; i < 16; i += 1) pen.lineTo(x + Math.cos((i / 16) * TAU) * r * (i % 2 ? 0.34 : 1), y + Math.sin((i / 16) * TAU) * r * (i % 2 ? 0.34 : 1));
    pen.fill();
  }
  pen.fillStyle = '#E3BC5E';
  pen.fillRect(0, 0, w, h * 0.018);
  cut(pen, w, h, h / 64, 37);
}

///////////////
// Shapes
///////////////

// A sheet of `nu` by `nv` pieces through at(u, v), u and v from 0 to 1, its texture per(u, v), its faces
// turned toward `toward(point)`.
function sheet(nu, nv, at, per, toward) {
  const position = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      position.push(...at(i / nu, j / nv));
      uv.push(...per(i / nu, j / nv));
    }
  }
  const n = nu + 1;
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) index.push(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, j * n + i, (j + 1) * n + i + 1, (j + 1) * n + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  let sum = 0;
  for (let i = 0; i < normal.count; i += 1) {
    const p = [0, 1, 2].map((k) => position[i * 3 + k]);
    const way = toward(p);
    sum += normal.getX(i) * way[0] + normal.getY(i) * way[1] + normal.getZ(i) * way[2];
  }
  if (sum < 0) {
    geometry.setIndex(index.map((_, k) => index[k - (k % 3) + [0, 2, 1][k % 3]]));
    geometry.computeVertexNormals();
  }
  return geometry;
}
const TILE = 0.5;                                   // metres to a repeat of the tesserae
const inward = (p) => [POOL.water.at[0] - p[0], 0, CZ - p[2]];
const upward = () => [0, 1, 0];
const archTop = (z) => BATH.deep + GROTTO.spring + Math.sqrt(Math.max(0, GROTTO.half ** 2 - (z - CZ) ** 2));
const intoRoom = (z) => GROTTO.at[0] - Math.sqrt(GROTTO.r ** 2 - (z - CZ) ** 2);

function basin(pile, m, parts) {
  const low = LEVEL - BAND;
  const per = (a, b) => [a / TILE, b / TILE];
  // Its floor, finer where it bends.
  pile.put(m.tile, sheet(80, 16, (u, v) => [X0 + (X1 - X0) * u, bathY(X0 + (X1 - X0) * u), Z0 + (Z1 - Z0) * v], (u, v) => per((X1 - X0) * u * 1.06, (Z1 - Z0) * v), upward), [0, 0, 0]);
  // Its sides, from the floor to the band, and the band up to the deck.
  const side = (length, place, floor, nu, nv) => {
    pile.put(m.tile, sheet(nu, nv, (u, v) => { const [x, z] = place(u); const f = floor(x, z); return [x, f + (low - f) * v, z]; }, (u, v) => { const [x, z] = place(u); const f = floor(x, z); return per(length * u, f + (low - f) * v); }, inward), [0, 0, 0]);
    parts.rim.push(sheet(nu, 2, (u, v) => { const [x, z] = place(u); return [x, low + BAND * v, z]; }, (u, v) => [(length * u) / 2, v], inward));
  };
  const bed = (x) => bathY(x);
  for (const z of [Z0, Z1]) side(X1 - X0, (u) => [X0 + (X1 - X0) * u, z], bed, 60, 12);
  side(Z1 - Z0, (u) => [X0, Z0 + (Z1 - Z0) * u], bed, 24, 4);
  // The east side opens in the arch: whole either side of it, and over it from its head up.
  for (const [a, b, n, floor] of [[Z0, CZ - GROTTO.half, 14, bed], [CZ - GROTTO.half, CZ + GROTTO.half, 24, (x, z) => archTop(z)], [CZ + GROTTO.half, Z1, 14, bed]]) side(b - a, (u) => [X1, a + (b - a) * u], floor, n, 12);
  // The lines along the floor, navy edged in silver, and the bar across each end of them.
  for (const dz of [-2.8, 2.8]) {
    const line = (x0, x1, half, lift, material, n = 96) => pile.put(material, sheet(n, 1, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, bathY(x) + lift, CZ + dz + (v * 2 - 1) * half]; }, (u, v) => per((x1 - x0) * u, v * 2 * half), upward), [0, 0, 0]);
    line(X0 + 1, X1 - 1, 0.155, 0.010, m.silver);
    line(X0 + 1, X1 - 1, 0.115, 0.017, m.navy);
    for (const x of [X0 + 0.9, X1 - 1.1]) line(x, x + 0.22, 0.42, 0.018, m.navy, 1);
  }
  // Silver stars let into the shallow end.
  const star = new THREE.Shape();
  for (let k = 0; k < 16; k += 1) star.lineTo(Math.cos((k / 16) * TAU) * (k % 2 ? 0.055 : 0.16), Math.sin((k / 16) * TAU) * (k % 2 ? 0.055 : 0.16));
  for (const [u, dz] of [[1.3, -1.4], [2.9, -0.2], [3.2, 1.7], [1.5, -3.3], [3.3, -2.0], [1.2, 0.6]]) pile.put(m.silver, new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2), [X0 + u, bathY(X0 + u) + 0.006, CZ + dz], [0, u * 3, -0.07]);
  // The seal in the well.
  const seal = new THREE.Mesh(new THREE.CircleGeometry(1.42, 64).rotateX(-Math.PI / 2), m.seal);
  seal.position.set(X1 - 1.75, BATH.deep + 0.007, CZ);
  parts.group.add(seal);
  // The lamps, each a pale glass in a chrome rim.
  for (const { at, n } of SUNK_LAMPS.slice(0, -1)) {
    const turn = n[2] ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
    const back = at.map((v, k) => v - n[k] * 0.045);
    pile.put(m.lens, new THREE.SphereGeometry(0.125, 24, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.32, 1), back, n[2] ? [(n[2] * Math.PI) / 2, 0, 0] : [0, 0, (-n[0] * Math.PI) / 2]);
    pile.put(m.chrome, new THREE.TorusGeometry(0.15, 0.028, 10, 32).rotateX(Math.PI / 2), back, turn);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU;
      const off = n[2] ? [Math.cos(a) * 0.15, Math.sin(a) * 0.15, n[2] * 0.028] : [n[0] * 0.028, Math.sin(a) * 0.15, Math.cos(a) * 0.15];
      pile.put(m.chrome, new THREE.SphereGeometry(0.011, 6, 4), back.map((v, i) => v + off[i]));
    }
  }
}

// The way through under the springboard and the round room behind it.
function grotto(pile, m, parts) {
  const profile = [];                               // up one side of the arch, over and down the other
  for (let k = 0; k <= 4; k += 1) profile.push([-GROTTO.half, BATH.deep + (GROTTO.spring * k) / 4]);
  for (let k = 1; k < 16; k += 1) profile.push([-GROTTO.half * Math.cos((k / 16) * Math.PI), BATH.deep + GROTTO.spring + GROTTO.half * Math.sin((k / 16) * Math.PI)]);
  for (let k = 4; k >= 0; k -= 1) profile.push([GROTTO.half, BATH.deep + (GROTTO.spring * k) / 4]);
  const n = profile.length - 1;
  const at = (u) => profile[Math.round(u * n)];
  pile.put(m.tile, sheet(n, 5, (u, v) => { const [dz, y] = at(u); return [X1 - 0.004 + (intoRoom(CZ + dz) + 0.012 - X1) * v, y, CZ + dz]; }, (u, v) => [(u * 6.2) / TILE, (v * 0.9) / TILE], (p) => [0, BATH.deep + 1 - p[1], CZ - p[2]]), [0, 0, 0]);
  pile.put(m.tile, sheet(4, 12, (u, v) => { const z = CZ - GROTTO.half + 2 * GROTTO.half * v; return [X1 - 0.03 + (intoRoom(z) + 0.06 - X1) * u, BATH.deep - 0.001, z]; }, (u, v) => [u * 2, (v * 2.2) / TILE], upward), [0, 0, 0]);
  // A gold moulding round the arch, in the well, and a keystone with the sea-shell the ship seems fond of.
  const line = new THREE.CatmullRomCurve3(profile.map(([dz, y]) => new THREE.Vector3(X1 - 0.02, y, CZ + dz * 1.06)), false, 'catmullrom', 0.05);
  pile.put(m.chrome, new THREE.TubeGeometry(line, 52, 0.05, 10, false), [0, 0, 0]);
  const over = new THREE.CatmullRomCurve3(profile.map(([dz, y]) => new THREE.Vector3(X1 - 0.012, y + (y > BATH.deep + GROTTO.spring ? 0.10 : 0), CZ + dz * 1.17)), false, 'catmullrom', 0.05);
  pile.put(m.chrome, new THREE.TubeGeometry(over, 52, 0.018, 6, false), [0, 0, 0]);
  for (let k = -3; k <= 3; k += 1) pile.put(m.shell, new THREE.SphereGeometry(0.16, 12, 8).scale(0.4, 1, 0.24), [X1 - 0.05, BATH.deep + CROWN + 0.12 + 0.05 * Math.cos(k * 0.5), CZ + Math.sin(k * 0.36) * 0.13], [k * 0.36, 0, 0]);
  // The round room: its floor, its wall with the arch cut in it, the bench round it, and its ceiling.
  const [cx, cz] = GROTTO.at;
  pile.put(m.tile, sheet(40, 6, (u, v) => [cx + Math.sin(u * TAU) * (GROTTO.r + 0.04) * v, BATH.deep, cz + Math.cos(u * TAU) * (GROTTO.r + 0.04) * v], (u, v) => [(Math.sin(u * TAU) * GROTTO.r * v) / TILE, (Math.cos(u * TAU) * GROTTO.r * v) / TILE], upward), [0, 0, 0]);
  const gate = Math.asin(GROTTO.half / GROTTO.r);
  const wall = (from, to, nu, floor) => pile.put(m.night, sheet(nu, 8, (u, v) => {
    const a = from + (to - from) * u;
    const [x, z] = [cx + Math.sin(a) * GROTTO.r, cz + Math.cos(a) * GROTTO.r];
    const f = floor(z);
    return [x, f + (BATH.deep + GROTTO.wall - f) * v, z];
  }, (u, v) => { const a = from + (to - from) * u; const f = floor(cz + Math.cos(a) * GROTTO.r); return [(a / TAU) * 4, (f + (BATH.deep + GROTTO.wall - f) * v - BATH.deep) / GROTTO.wall]; }, (p) => [cx - p[0], 0, cz - p[2]]), [0, 0, 0]);
  wall(-Math.PI / 2 + gate, 1.5 * Math.PI - gate, 72, () => BATH.deep);
  wall(-Math.PI / 2 - gate, -Math.PI / 2 + gate, 20, archTop);
  const dome = new THREE.Mesh(sheet(64, 14, (u, v) => {
    const r = Math.sin(v * Math.PI / 2);
    return [cx + Math.sin(u * TAU) * GROTTO.r * r, BATH.deep + GROTTO.wall + GROTTO.rise * Math.cos(v * Math.PI / 2), cz + Math.cos(u * TAU) * GROTTO.r * r];
  }, (u, v) => [0.5 + Math.sin(u * TAU) * v * 0.5, 0.5 + Math.cos(u * TAU) * v * 0.5], (p) => [cx - p[0], -1, cz - p[2]]), m.sky);
  dome.name = 'tardis-pool-sky';
  parts.group.add(dome);
  pile.put(m.chrome, new THREE.TorusGeometry(GROTTO.r - 0.03, 0.045, 8, 60).rotateX(Math.PI / 2), [cx, BATH.deep + GROTTO.wall, cz]);
  // The bench, open at the arch.
  const seat = [[2.4, 0.46], [2.02, 0.455], [1.99, 0.43], [2.0, 0.38], [2.06, 0.34], [2.03, 0.05], [2.06, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const bench = new THREE.LatheGeometry(seat, 72, -Math.PI / 2 + gate + 0.12, TAU - 2 * gate - 0.24);
  for (let i = 0, uv = bench.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 22, uv.getY(i) * 1.6);   // in the same small glass as the floor
  pile.put(m.tile, bench, [cx, BATH.deep, cz]);
  pile.put(m.chrome, new THREE.TorusGeometry(1.995, 0.012, 6, 72, TAU - 2 * gate - 0.24).rotateX(Math.PI / 2).rotateY(Math.PI - gate - 0.12), [cx, BATH.deep + 0.43, cz]);
  for (const s of [-1, 1]) {
    const a = -Math.PI / 2 + s * (gate + 0.12);
    const end = new THREE.Shape([[2.42, 0], ...seat.slice().reverse().map((p) => [p.x, p.y]), [2.42, 0.46]].map(([r, y]) => new THREE.Vector2(r, y)));
    pile.put(m.stone, new THREE.ExtrudeGeometry(end, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(0, 0, -0.025), [cx, BATH.deep, cz], [0, a - Math.PI / 2, 0]);
  }
  // The lamp in the middle of its floor: a shell of brass with a warm glass in it.
  pile.put(m.chrome, new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.22, 0.03], [0.10, 0.08], [0.07, 0.18], [0.12, 0.26], [0.17, 0.30], [0.155, 0.32]].map(([r, y]) => new THREE.Vector2(r, y)), 28), [cx, BATH.deep, cz]);
  pile.put(m.lens, new THREE.SphereGeometry(0.14, 24, 16), [cx, BATH.deep + 0.42, cz]);
}

// Five treads down into the shallow end with a gold line along each nose, and a brass rail beside them;
// and the two ladders over the side.
function ways(pile, m) {
  const [x0, x1] = BATH.steps.x;
  const tread = (Z1 - BATH.steps.z[1]) / 5;
  const foot = bathY(x1);
  const rise = (LEVEL - foot) / 6;
  for (let k = 1; k <= 5; k += 1) {
    const top = LEVEL - rise * k;
    const z = Z1 - tread * (k - 0.5);
    const block = new THREE.BoxGeometry(x1 - x0, top - foot + 0.1, tread, 10, 3, 1).translate((x0 + x1) / 2, (top + foot - 0.1) / 2, z);
    const { position, normal, uv } = block.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      const flat = Math.abs(normal.getY(i)) > 0.5 ? [p[0], p[2]] : Math.abs(normal.getX(i)) > 0.5 ? [p[2], p[1]] : [p[0], p[1]];
      uv.setXY(i, flat[0] / TILE, flat[1] / TILE);
    }
    pile.put(m.tile, block, [0, 0, 0]);
    pile.put(m.navy, new THREE.BoxGeometry(x1 - x0, 0.008, 0.055, 10, 1, 1), [(x0 + x1) / 2, top + 0.002, z - tread / 2 + 0.05]);
  }
  const x = x1 + 0.05;
  const rail = [[x, LEVEL, BATH.steps.z[0] + 0.15], [x, LEVEL + 0.9, BATH.steps.z[0] - 0.05], [x, LEVEL + 0.9 - rise, Z1 - tread * 0.5], [x, bathY(x) + 0.95, BATH.steps.z[1] + tread * 0.5], [x, bathY(x) + 0.95, BATH.steps.z[1] - 0.1], [x, bathY(x), BATH.steps.z[1] - 0.15]];
  pile.put(m.rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), 44, 0.024, 10, false), [0, 0, 0]);
  for (const lx of LADDERS) {
    const bottom = Math.max(bathY(lx) + 0.25, SURFACE - 1.5);
    for (const s of [-1, 1]) {
      const px = lx + s * 0.26;
      const arch = [[px, LEVEL, Z1 + 0.42], [px, LEVEL + 0.5, Z1 + 0.42]];
      for (let k = 1; k < 8; k += 1) arch.push([px, LEVEL + 0.58 + Math.sin((k / 8) * Math.PI) * 0.3, Z1 + 0.13 + Math.cos((k / 8) * Math.PI) * 0.29]);
      arch.push([px, LEVEL + 0.5, Z1 - 0.16], [px, LEVEL - 0.1, Z1 - 0.16], [px, SURFACE - 0.5, Z1 - 0.16], [px, bottom, Z1 - 0.16]);
      pile.put(m.rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 46, 0.027, 10, false), [0, 0, 0]);
      pile.put(m.rail, new THREE.CylinderGeometry(0.05, 0.055, 0.02, 20), [px, LEVEL + 0.01, Z1 + 0.42]);
      pile.put(m.rail, new THREE.SphereGeometry(0.034, 12, 8), [px, bottom, Z1 - 0.16]);
    }
    for (let y = SURFACE - 0.28; y > bottom; y -= 0.3) pile.put(m.rail, new THREE.BoxGeometry(0.5, 0.028, 0.11, 4, 1, 1), [lx, y, Z1 - 0.16]);
  }
}

///////////////
// Worth a dive
///////////////

// The thing in the drain. It comes up to look when all is quiet, a hand's breadth at a time, and is
// gone at the first sudden move, or when one comes too near. `eye` is { far, pace }: metres from it, metres
// a second. Returns how far out it is, 0 to 1.
export function shyness(it, dt, { far, pace }) {
  const scared = pace > 1.1 && far < 4 ? 1 : far < 0.85 ? 1 : 0;
  it.calm = scared ? 0 : far < 6 && pace < 0.6 ? it.calm + dt : Math.max(0, it.calm - dt);
  const want = scared ? 0 : it.calm > 2.5 ? Math.min(1, 0.35 + (it.calm - 2.5) * 0.12) : 0;
  it.out += (want - it.out) * (1 - Math.exp(-dt * (want < it.out ? 9 : 0.9)));
  return it.out;
}

function treasures(group, m) {
  // The drain: a brass ring and a dark well in it, its grating pushed aside.
  const drain = heap(group);
  drain.put(m.dark, new THREE.CircleGeometry(0.24, 32).rotateX(-Math.PI / 2), [DRAIN[0], DRAIN[1] + 0.006, DRAIN[2]]);
  drain.put(m.chrome, new THREE.TorusGeometry(0.25, 0.026, 10, 40).rotateX(Math.PI / 2), [DRAIN[0], DRAIN[1] + 0.012, DRAIN[2]]);
  const lid = [DRAIN[0] - 0.36, DRAIN[1] + 0.045, DRAIN[2] + 0.10];
  drain.put(m.chrome, new THREE.TorusGeometry(0.225, 0.015, 8, 36).rotateX(Math.PI / 2), lid, [0.02, 0, 0.13]);
  for (let k = -4; k <= 4; k += 1) drain.put(m.chrome, new THREE.BoxGeometry(0.014, 0.014, 2 * Math.sqrt(0.225 ** 2 - (k * 0.048) ** 2)), [lid[0] + k * 0.048, lid[1] + k * 0.0063, lid[2]], [0, 0, 0.13]);
  drain.done();
  // What lives there: a soft round head, two gold eyes, and arms over the edge.
  const shy = new THREE.Group();
  shy.name = 'tardis-pool-shy';
  shy.position.set(...DRAIN);
  group.add(shy);
  const body = new THREE.Group();
  shy.add(body);
  const skin = heap(body);
  const head = new THREE.SphereGeometry(0.1, 32, 24);
  for (let i = 0, p = head.attributes.position; i < p.count; i += 1) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * (1 + p.getY(i) * 2.2), p.getY(i) * 0.7, p.getZ(i) * (1 + p.getY(i) * 2.2));
  head.scale(1, 1.18, 0.95).computeVertexNormals();
  skin.put(m.skin, head, [0, 0, 0]);
  for (let k = 0; k < 9; k += 1) skin.put(m.spot, new THREE.SphereGeometry(0.012 + 0.006 * (k % 3), 10, 8), [Math.cos(k * 2.4) * 0.075, 0.05 + 0.055 * ((k * 0.37) % 1), Math.sin(k * 2.4) * 0.072]);
  skin.done();
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.047, 0.035, 0.078);
    const parts = heap(eye);
    parts.put(m.eye, new THREE.SphereGeometry(0.028, 20, 14), [0, 0, 0]);
    parts.put(m.pupil, new THREE.SphereGeometry(0.0145, 16, 10).scale(1.5, 0.75, 0.5), [0, 0, 0.0245]);
    parts.done();
    body.add(eye);
    return eye;
  });
  const arms = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * TAU + 0.3;
    const long = 0.24 + 0.07 * ((k * 0.53) % 1);
    const curve = new THREE.CatmullRomCurve3([[0.05, -0.06, 0], [0.12, 0.02, 0], [0.2, 0.05, 0.01], [long, 0.012, 0.04], [long + 0.05, 0.02, 0.09]].map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.TubeGeometry(curve, 22, 0.017, 10, false);
    const p = tube.attributes.position;
    const mid = new THREE.Vector3();
    for (let i = 0; i <= 22; i += 1) {
      curve.getPointAt(i / 22, mid);
      const thin = 1.15 - 0.95 * (i / 22);
      for (let j = 0; j <= 10; j += 1) {
        const at = i * 11 + j;
        p.setXYZ(at, mid.x + (p.getX(at) - mid.x) * thin, mid.y + (p.getY(at) - mid.y) * thin, mid.z + (p.getZ(at) - mid.z) * thin);
      }
    }
    const arm = new THREE.Mesh(tube, m.skin);
    arm.rotation.y = a;
    body.add(arm);
    return arm;
  });
  // The tin submarine: red and cream, a brass key in its side.
  const toy = new THREE.Group();
  toy.name = 'tardis-pool-toy';
  toy.position.set(TOY[0], TOY[1] + 0.075, TOY[2]);
  toy.rotation.set(0.22, 0.7, 0.05);
  group.add(toy);
  const tin = heap(toy);
  const hull = [[0, -0.2], [0.02, -0.19], [0.042, -0.15], [0.058, -0.08], [0.062, 0], [0.058, 0.09], [0.042, 0.16], [0.02, 0.195], [0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  tin.put(m.tin, new THREE.LatheGeometry(hull, 32).rotateX(Math.PI / 2), [0, 0, 0]);
  tin.put(m.cream, new THREE.TorusGeometry(0.0615, 0.004, 8, 36), [0, 0, 0.02]);
  tin.put(m.cream, new THREE.TorusGeometry(0.0545, 0.004, 8, 36), [0, 0, -0.1]);
  tin.put(m.cream, new THREE.CylinderGeometry(0.022, 0.026, 0.055, 24).scale(1, 1, 1.5), [0, 0.075, 0.015]);
  tin.put(m.brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.1, 0.01], [0, 0.145, 0.01], [0, 0.155, 0.03]].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 10, 0.0045, 8), [0, 0, 0]);
  for (let k = -1; k <= 1; k += 1) for (const s of [-1, 1]) {
    tin.put(m.brass, new THREE.TorusGeometry(0.0125, 0.0032, 8, 20).rotateY(Math.PI / 2), [s * 0.059, 0.012, 0.045 + k * 0.046 - 0.02]);
    tin.put(m.eye, new THREE.SphereGeometry(0.011, 12, 8), [s * 0.054, 0.012, 0.045 + k * 0.046 - 0.02]);
  }
  for (const [turn, reach] of [[0, 0.075], [Math.PI / 2, 0.06]]) tin.put(m.cream, new THREE.BoxGeometry(reach * 2, 0.005, 0.045), [0, 0, -0.165], [0, 0, turn]);
  tin.done();
  const screw = new THREE.Group();
  screw.position.z = -0.205;
  toy.add(screw);
  const blades = heap(screw);
  for (let k = 0; k < 3; k += 1) blades.put(m.brass, new THREE.SphereGeometry(0.03, 12, 8).scale(0.42, 1, 0.12), [Math.sin((k / 3) * TAU) * 0.026, Math.cos((k / 3) * TAU) * 0.026, 0], [0, 0.5, -(k / 3) * TAU]);
  blades.put(m.brass, new THREE.SphereGeometry(0.009, 10, 8), [0, 0, 0]);
  blades.done();
  const key = new THREE.Group();
  key.position.set(0.062, 0, -0.045);
  toy.add(key);
  const bow = heap(key);
  bow.put(m.brass, new THREE.CylinderGeometry(0.005, 0.005, 0.04, 10).rotateZ(Math.PI / 2), [0.02, 0, 0]);
  for (const s of [-1, 1]) bow.put(m.brass, new THREE.TorusGeometry(0.014, 0.004, 8, 20).rotateY(Math.PI / 2), [0.043, s * 0.016, 0]);
  bow.done();
  // The lost piece: a sonic's emitter, its glass still alight, on the bench in the round room.
  const lost = new THREE.Group();
  lost.name = 'tardis-pool-lost';
  lost.position.set(...LOST);
  lost.rotation.set(0, 0.9, Math.PI / 2 - 0.12);
  group.add(lost);
  const piece = heap(lost);
  piece.put(m.brass, new THREE.LatheGeometry([[0, -0.05], [0.013, -0.05], [0.014, -0.03], [0.010, -0.026], [0.010, -0.012], [0.017, -0.006], [0.018, 0.006], [0.0135, 0.012], [0.0135, 0.03], [0.016, 0.034], [0.015, 0.04], [0.011, 0.041]].map(([r, y]) => new THREE.Vector2(r, y)), 28), [0, 0, 0]);
  for (let k = 0; k < 4; k += 1) piece.put(m.brass, new THREE.CapsuleGeometry(0.0028, 0.034, 4, 8), [Math.cos((k / 4) * TAU) * 0.0145, 0.052, Math.sin((k / 4) * TAU) * 0.0145], [Math.sin((k / 4) * TAU) * 0.2, 0, -Math.cos((k / 4) * TAU) * 0.2]);
  piece.put(m.spark, new THREE.SphereGeometry(0.0125, 20, 14).scale(1, 1.5, 1), [0, 0.052, 0]);
  piece.put(m.wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.05, 0], [0.004, -0.075, 0.004], [-0.006, -0.09, 0.01], [0.004, -0.105, 0.004]].map((p) => new THREE.Vector3(...p))), 16, 0.0016, 6), [0, 0, 0]);
  piece.done();
  // A diver's helmet of the old brass kind, set down on the bench by someone who had no more use for it.
  const helm = new THREE.Group();
  helm.name = 'tardis-pool-helm';
  const at = -0.55;
  helm.position.set(GROTTO.at[0] + 2.2 * Math.sin(at), BATH.deep + 0.455, GROTTO.at[1] + 2.2 * Math.cos(at));
  helm.rotation.y = at + Math.PI + 0.35;
  group.add(helm);
  const brass = heap(helm);
  brass.put(m.copper, new THREE.SphereGeometry(0.142, 48, 32), [0, 0.188, 0]);
  brass.put(m.brass, new THREE.LatheGeometry([[0.205, 0], [0.21, 0.012], [0.19, 0.035], [0.155, 0.06], [0.125, 0.085], [0.128, 0.115], [0.118, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 48), [0, 0, 0]);
  for (let k = 0; k < 12; k += 1) brass.put(m.brass, new THREE.SphereGeometry(0.0095, 10, 6), [Math.cos((k / 12) * TAU) * 0.186, 0.042, Math.sin((k / 12) * TAU) * 0.186]);
  for (const [turn, tip, r] of [[0, 0, 0.062], [Math.PI / 2, 0, 0.05], [-Math.PI / 2, 0, 0.05], [0, -0.95, 0.044]]) {
    const way = new THREE.Euler(tip, turn, 0, 'YXZ');
    const put = (geometry, material, out) => brass.put(material, geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(way)), new THREE.Vector3(0, 0, out).applyEuler(way).add(new THREE.Vector3(0, 0.188, 0)).toArray());
    put(new THREE.CylinderGeometry(r, r * 1.08, 0.045, 32, 1, true).rotateX(Math.PI / 2), m.brass, 0.138);
    put(new THREE.TorusGeometry(r, 0.008, 10, 36), m.brass, 0.16);
    put(new THREE.CircleGeometry(r, 28), m.pane, 0.146);
    for (const s of [-1, 0, 1]) {
      put(new THREE.CylinderGeometry(0.0028, 0.0028, 2 * Math.sqrt(r * r - (s * r * 0.5) ** 2), 8).translate(s * r * 0.5, 0, 0), m.brass, 0.162);
      put(new THREE.CylinderGeometry(0.0028, 0.0028, 2 * Math.sqrt(r * r - (s * r * 0.5) ** 2), 8).rotateZ(Math.PI / 2).translate(0, s * r * 0.5, 0), m.brass, 0.162);
    }
  }
  brass.done();
  // Wishes: coins of several worlds under the end of the board.
  const wishes = new THREE.Group();
  wishes.name = 'tardis-pool-wishes';
  wishes.position.set(X1 - 1.9, BATH.deep + 0.016, CZ + 1.75);
  group.add(wishes);
  const coins = heap(wishes);
  const rand = dice(23);
  for (let k = 0; k < 26; k += 1) {
    const [a, r] = [rand() * TAU, 0.06 + 0.42 * rand()];
    const size = 0.011 + 0.008 * rand();
    const lies = [(rand() - 0.5) * 0.3, rand() * TAU, (rand() - 0.5) * 0.3];
    const coin = k % 5 === 0 ? new THREE.TorusGeometry(size, size * 0.3, 6, 16).rotateX(Math.PI / 2).scale(1, 0.5, 1) : new THREE.CylinderGeometry(size, size, 0.0025, k % 4 === 1 ? 8 : 16);
    coins.put([m.gold, m.silver, m.brass][k % 3], coin, [Math.cos(a) * r, 0.002 + 0.004 * rand(), Math.sin(a) * r], lies);
  }
  coins.done();
  return { shy, body, eyes, arms, toy, screw, key, lost };
}

// Everything under the water, in a group of its own on the water's layer. `water` is createWater's.
export function build(room, { water, plain, tileRelief }) {
  const group = new THREE.Group();
  group.name = 'tardis-pool-depths';
  room.add(group);
  const wrap = (map, x = 1, y = 1) => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(x, y);
    map.anisotropy = 8;
    return map;
  };
  const wet = (material, how) => water.soak(material, how);
  const tesse = new THREE.MeshStandardMaterial({ map: wrap(canvasTex(512, 512, tesserae(8, ['#D8EBF4', '#C2DEEC', '#E8F2F8', '#B0D4E6', '#CEE4F0', '#9AC6DE', '#F0F5F9', '#7EB6D4'], '#8DAEC2', 9))), roughness: 0.32, color: '#B2D8EC' });
  if (!plain) tesse.normalMap = tileRelief(8, 512, 31, 1.6);
  const solid = (color, more = {}) => std(color, { flat: false, rough: 0.4, ...more });
  const pictured = (map, glow = 0.3, more = {}) => new THREE.MeshStandardMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: glow, roughness: 0.35, ...more });
  const m = {
    tile: wet(tesse, { key: 'tile' }),
    band: wet(pictured(wrap(canvasTex(1024, 236, drawBand)), 0.10, { roughness: 0.2 }), { key: 'band', rim: true }),
    gold: wet(solid('#E8BE5C', { rough: 0.25, metal: 0.35, emissive: '#5A3E10', ei: 0.7 }), { key: 'gold', shine: 1.2 }),
    silver: wet(solid('#D6E2EA', { rough: 0.25, metal: 0.4, emissive: '#2C3A44', ei: 0.6 }), { key: 'gold', shine: 1.2 }),
    navy: wet(solid('#1C3F86', { rough: 0.35 }), { key: 'plain' }),
    seal: wet(pictured(canvasTex(1024, 1024, drawSeal), 0.12, { alphaTest: 0.5 }), { key: 'seal', shine: 1.15 }),
    brass: wet(solid('#C2944A', { rough: 0.25, metal: 0.55, emissive: '#2A200A', ei: 0.9 }), { key: 'rail', shine: 0.9, polish: !plain }),
    chrome: wet(solid('#B4BEC6', { rough: 0.18, metal: 0.55, emissive: '#161C22', ei: 0.9 }), { key: 'chrome', shine: 0.9, polish: plain ? false : 'cold' }),   // the pool's own fittings; brass is only what has been dropped in it
    rail: wet(solid('#B88E44', { rough: 0.18, metal: 0.65, emissive: '#2A200A', ei: 1 }), { key: 'rail', polish: !plain }),
    copper: wet(solid('#C07A48', { rough: 0.28, metal: 0.55, emissive: '#2A1408', ei: 0.9 }), { key: 'rail', polish: !plain }),
    pane: wet(solid('#0E2A30', { rough: 0.05, emissive: '#0A2A30', ei: 0.8 }), { key: 'plain', shine: 0.4 }),
    lens: wet(solid('#FFE2B0', { emissive: '#FF9438', ei: 4.2 }), { key: 'plain', shine: 0.2 }),
    shell: wet(solid('#F2D8C2', { rough: 0.35, emissive: '#3A2A20', ei: 0.6 }), { key: 'plain' }),
    stone: wet(solid('#D6E6DC', { rough: 0.5 }), { key: 'plain' }),
    night: wet(pictured(wrap(canvasTex(1024, 512, drawNight)), 0.32), { key: 'pictured' }),
    sky: wet(pictured(canvasTex(1024, 1024, drawSky), 1.25), { key: 'pictured', shine: 0.25 }),
    dark: wet(new THREE.MeshStandardMaterial({ color: '#02080A', roughness: 1 }), { key: 'plain', shine: 0 }),
    skin: wet(solid('#7A4E8E', { rough: 0.3, emissive: '#2A6A78', ei: 0.55 }), { key: 'plain' }),
    spot: wet(solid('#7FE8DC', { emissive: '#4FE0D0', ei: 0.9 }), { key: 'plain', shine: 0.4 }),
    eye: wet(solid('#FFE08A', { rough: 0.12, emissive: '#E8A030', ei: 0.9 }), { key: 'plain', shine: 0.5 }),
    pupil: wet(solid('#0A0608', { rough: 0.1 }), { key: 'plain', shine: 0.1 }),
    tin: wet(solid('#C8352A', { rough: 0.22, metal: 0.2, emissive: '#4A0E08', ei: 0.7 }), { key: 'gold' }),
    cream: wet(solid('#F0E6CC', { rough: 0.3, emissive: '#3A3424', ei: 0.5 }), { key: 'plain' }),
    spark: wet(solid('#9FF0FF', { rough: 0.1, emissive: '#48D0FF', ei: 2.2 }), { key: 'plain', shine: 0.3 }),
    wire: wet(solid('#B0482A'), { key: 'plain' }),
  };
  const pile = heap(group);
  const parts = { group, rim: [] };
  basin(pile, m, parts);
  grotto(pile, m, parts);
  pile.done();
  // The band and the rails stand partly out of the water, so they are drawn with the hall as well.
  const both = new THREE.Group();
  both.name = 'tardis-pool-edge';
  group.add(both);
  const edge = heap(both);
  for (const piece of parts.rim) edge.put(m.band, piece, [0, 0, 0]);
  ways(edge, m);
  edge.done();
  const finds = treasures(group, m);
  // Over the arch, a brass plate.
  const plate = sign(group, 0.9, 0.15, (pen, w, h) => {
    const brass = pen.createLinearGradient(0, 0, 0, h);
    brass.addColorStop(0, '#E2C078');
    brass.addColorStop(1, '#96722F');
    pen.fillStyle = brass;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#4A3414';
    pen.lineWidth = h * 0.05;
    pen.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h - h * 0.2);
    text(pen, 'THE DEEPER END', w / 2, h * 0.69, { font: fitFont(pen, 'THE DEEPER END', w * 0.84, Math.round(h * 0.52), FACE, 600, 3), color: '#2A1A08', align: 'center', track: '3px' });
  }, { ppm: 320 });
  const plateMesh = plate?.isObject3D ? plate : group.children[group.children.length - 1];
  plateMesh.position.set(X1 - 0.03, BATH.deep + CROWN + 0.52, CZ);
  plateMesh.rotation.y = -Math.PI / 2;
  plateMesh.traverse((o) => {
    if (o.isMesh) o.material = wet(new THREE.MeshStandardMaterial({ map: o.material.map, roughness: 0.3, metalness: 0.3, emissive: '#FFFFFF', emissiveMap: o.material.map, emissiveIntensity: 0.25 }), { key: 'pictured' });
  });
  const sunk = [];
  const edges = new Set(both.children);
  group.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;                        // drawn bent, it stands elsewhere than its box says
    if (edges.has(o)) o.layers.enable(SUNK);
    else {
      o.layers.set(SUNK);
      sunk.push(o);
    }
  });
  return { ...finds, sunk, m, it: { calm: 0, out: 0 }, wound: -1, hum: 0, home: finds.toy.position.clone(), near: false };
}

// The layer shown to the owner's own eye too, or only through the surface.
export function show(depths, on) {
  if (depths.near === on) return;
  depths.near = on;
  for (const mesh of depths.sunk) {
    if (on) mesh.layers.enable(0);
    else mesh.layers.disable(0);
  }
}

const WIND = 11;                                    // seconds the submarine runs on one winding
export function idle(t, dt, depths, { eye, pace, water }) {
  const { shy, body, eyes, arms, toy, screw, key, it, home } = depths;
  const far = Math.hypot(eye.x - DRAIN[0], eye.y - DRAIN[1], eye.z - DRAIN[2]);
  const out = shyness(it, dt, { far, pace });
  body.visible = out > 0.01;
  body.position.y = -0.2 + 0.3 * out + 0.008 * Math.sin(t * 1.7);
  const breath1 = 1 + 0.035 * Math.sin(t * 1.7);
  body.scale.set(breath1, 2 - breath1, breath1);
  shy.rotation.y += Math.atan2(Math.sin(Math.atan2(eye.x - DRAIN[0], eye.z - DRAIN[2]) - shy.rotation.y), Math.cos(Math.atan2(eye.x - DRAIN[0], eye.z - DRAIN[2]) - shy.rotation.y)) * Math.min(1, dt * 1.6);
  const blink = Math.abs(((t * 0.31) % 1) - 0.5) < 0.018 ? 0.08 : 1;
  for (const each of eyes) {
    each.scale.y = blink;
    each.rotation.x = -Math.max(-0.5, Math.min(0.9, Math.atan2(eye.y - DRAIN[1], Math.max(0.3, Math.hypot(eye.x - DRAIN[0], eye.z - DRAIN[2])))));
  }
  arms.forEach((arm, k) => {
    arm.rotation.z = 0.16 * Math.sin(t * 0.9 + k * 1.7) * out - (1 - out) * 0.7;
    arm.rotation.y = (k / 7) * TAU + 0.3 + 0.1 * Math.sin(t * 0.6 + k * 2.3);
  });
  // The submarine: round in a lazy ring and back to where it lay.
  if (depths.wound >= 0) {
    depths.wound += dt;
    const p = Math.min(1, depths.wound / WIND);
    const run = Math.min(1, Math.min(p, 1 - p) * 6);
    const lift = run * run * (3 - 2 * run);
    const a = p * TAU * 2;
    const r = 0.62;
    const was = [toy.position.x, toy.position.z];
    toy.position.set(home.x - lift * r + lift * r * Math.cos(a), home.y + lift * (0.62 + 0.16 * Math.sin(a * 0.5)), home.z + lift * r * Math.sin(a));
    const head = Math.atan2(toy.position.x - was[0], toy.position.z - was[1]);
    if (Math.hypot(toy.position.x - was[0], toy.position.z - was[1]) > 1e-4) toy.rotation.set(-0.12 * Math.cos(a * 0.5) * lift, head, 0.18 * lift);
    screw.rotation.z += dt * 26 * Math.max(0.1, lift);
    key.rotation.x -= dt * 3.2;
    depths.trail = (depths.trail ?? 0) + dt;
    if (depths.trail > 0.13 && lift > 0.2) {
      depths.trail = 0;
      water.puff(1, [toy.position.x - Math.sin(head) * 0.22, toy.position.y, toy.position.z - Math.cos(head) * 0.22], { spread: 0.01, small: 0.002, big: 0.005, over: 0.05 });
    }
    if (p === 1) {
      depths.wound = -1;
      toy.position.copy(home);
      toy.rotation.set(0.22, 0.7, 0.05);
    }
  }
  depths.hum = Math.max(0, depths.hum - dt * 0.5);
  depths.m.spark.emissiveIntensity = 1.6 + 0.5 * Math.sin(t * 2.1) + 7 * depths.hum * (0.6 + 0.4 * Math.sin(t * 60));
  depths.lost.rotation.x = depths.hum * 0.04 * Math.sin(t * 90);
}

export const controls = [
  { id: 'pool-toy', part: 'tardis-pool-toy', label: 'Tin submarine. Wind it up', seconds: 0.5, move(p, parts) { if (p === 1 && parts?.depths && parts.depths.wound < 0) parts.depths.wound = 0; } },
  { id: 'pool-lost', part: 'tardis-pool-lost', label: 'Somebody\'s sonic, or the best part of it', seconds: 0.4, move(p, parts) { if (parts?.depths) parts.depths.hum = 1; } },
  { id: 'pool-helm', part: 'tardis-pool-helm', label: 'Diving helmet. Nobody has asked for it back' },
  { id: 'pool-wishes', part: 'tardis-pool-wishes', label: 'Wishes. Granted, mostly, though not in order' },
  { id: 'pool-shy', part: 'tardis-pool-shy', label: 'It came with the drain. Do not stare' },
];
