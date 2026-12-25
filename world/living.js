// The solid worlds, seen from orbit: real ground under real weather. The ground is cut from
// satellite pictures and height maps (living/NOTICE says whose) as squares, places, in four sets:
// Earth's coasts for worlds with seas, Mars for deserts and for the crust of lava worlds, the Moon
// and Mercury for bare rock, and three icy moons for ice. An Earth place ends in open sea, so any
// one lies beside any other; the rest are cut wider than the ground they cover and melt into their
// neighbours. Gas worlds are cut from Jupiter's clouds, its storms, plumes and folds with its own
// belts taken out: each lays belts and colours of its own over them, by its own latitudes, torn where
// the clouds are. A world's seed says which places lie where and which way over, its colours, its air,
// its weather and how much of it there is, so there are as many worlds as there are seeds.
//
// The whole world is drawn in one pass on the shell of its air. Each line of sight is met with the
// clouds and the ground, lit, and then followed through the air, which scatters its own colour and
// stands thickest at the ground: so the horizon, the haze over far land and the colours of dusk all
// come of the one rule. The ship's own path runs down the middle of the band the places lie along,
// and only the places near it are held at full size.
import { THREE } from '../storyboard/rig.js';
import { LEVEL } from './graphics.js';
import { dice, seedOf } from './systems.js';
import { SHADE, lightOf } from './heavens.js';

// The sets of places, how wide each is cut (radians), and the set each kind of world is made of.
export const SETS = {
  coast: { places: ['coral', 'isles', 'gulf', 'fjord', 'spine', 'arc'], wide: Math.PI / 4 },
  mars: { places: ['canyon', 'shield', 'outflow', 'basin', 'scarp'], wide: (Math.PI / 4) * (8 / 7) },
  bare: { places: ['seas', 'highland', 'bullseye', 'rays', 'pocked', 'plains'], wide: (Math.PI / 4) * (8 / 7) },
  icy: { places: ['lines', 'chaos', 'furrows', 'grooves', 'stripes', 'folds'], wide: (Math.PI / 4) * (8 / 7) },
  jove: { places: ['redspot', 'wake', 'plumes', 'pearls', 'folded', 'churn', 'barges', 'tongues'], wide: (Math.PI / 4) * (8 / 7) },
};
export const MADE_OF = { ocean: 'coast', garden: 'coast', desert: 'mars', lava: 'mars', rocky: 'bare', ice: 'icy', banded: 'jove', storm: 'jove', haze: 'jove' };
const ROUND = 8;                                    // places along the ship's path, once round the world
const BESIDE = 6;                                   // and round the world to either side of them
const HELD = 4;                                     // places held at full size: the one below, the ones on either side, and the one after
const SMALL = { low: 512, medium: 512, high: 1024, ultra: 1024 }[LEVEL];                                  // pixels a side of the small copy of every place, always held
const WIDE = { low: 1024, medium: 2048, high: 3072, ultra: 4096 }[LEVEL];          // pixels a side of a place
const SKY_HIGH = { low: 1024, medium: 2048, high: 4096, ultra: 4096 }[LEVEL];      // and of the band of weather, four times as long
const AIR_STEPS = { low: 8, medium: 10, high: 14, ultra: 18 }[LEVEL];
const CLOUD_STEPS = { low: 3, medium: 5, high: 8, ultra: 10 }[LEVEL];
export const AIR_TOP = 1.025;                       // how far out the air reaches, in radii of the world
export const LOW_PATH = { far: 1.04, clear: 1.03, rate: 0.011 };   // how the ship goes round: close in, so the horizon lies nearly flat
export const GAS_PATH = { far: 1.09, clear: 1.05, rate: 0.011 };   // and round a gas world, whose storms are far bigger than any ground
const WINDOW_DIM = 0.62;                             // how much dimmer a world is drawn into a picture than onto the screen
const PAGE = typeof document !== 'undefined' && typeof document.createElementNS === 'function' && typeof OffscreenCanvas === 'function' && typeof Worker === 'function';

// Which place lies in each of a world's cells, and how it is turned over: the eight along the
// path first, then the six to one side of them, then the six to the other. No place lies beside
// itself along the path.
export function layOut(seed, many = SETS.coast.places.length) {
  const rand = dice(seedOf(`living/${seed}`));
  const cells = [];
  for (const count of [ROUND, BESIDE, BESIDE]) {
    const row = [];
    for (let i = 0; i < count; i += 1) {
      const free = Array.from({ length: many }, (_, k) => k).filter((k) => k !== row[i - 1]?.place && (i < count - 1 || k !== row[0].place));
      row.push({ place: free[Math.floor(rand() * free.length)], flipX: rand() < 0.5, flipY: rand() < 0.5 });
    }
    cells.push(...row);
  }
  return cells;
}

// What sets one world apart from another, by its kind, hue and seed.
//   leaf, sea     what the land and the water of a coast world are multiplied by
//   turn          how far round the wheel its plants' colour is turned, radians: 0 as on Earth
//   ramp          the colours bare ground runs through, dark to pale, and how far it is held to them
//   air           how much of each colour its air turns aside; clouds, what colour they are
//   cover         where the weather shows at all: more, clearer skies, over 2 none
//   melt          the share of the ground under molten rock; cap, how much of the poles is white
// For a gas world the ramp is its darkest cloud, its great spots and its palest cloud, `hold` how
// strongly its clouds stand out, `tear` how far they tear its belts, `bolts` its lightning by night.
const rgb = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l).toArray();
export function looksOf(kind, hue, seed) {
  const rand = dice(seedOf(`living looks/${seed}`));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const about = (x, by) => x + (rand() - 0.5) * 2 * by;
  const looks = {
    leaf: [1, 1, 1], sea: [1, 1, 1], turn: 0, ramp: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], hold: 0, air: [6, 15, 38], clouds: [1, 1, 1],
    cover: 9, melt: 0, cap: 0, tear: 0, bolts: 0, along: rand(), upside: rand() < 0.5,
  };
  if (MADE_OF[kind] === 'jove') {
    const { dark, spot, pale, belts } = cloudsOf(kind, hue, seed);
    looks.ramp = [dark, spot, pale];
    looks.hold = kind === 'haze' ? about(0.6, 0.2) : kind === 'storm' ? about(1.9, 0.4) : about(1.4, 0.35);
    looks.tear = kind === 'haze' ? 0.04 : about(0.08, 0.035);
    looks.bolts = kind === 'storm' ? 1 : kind === 'banded' ? 0.35 : 0;
    const tint = Math.max(...belts[1]);
    const air = belts[1].map((x) => (0.25 + 0.75 * x) / (0.25 + 0.75 * tint) * 0.8);
    looks.air = kind === 'haze' ? air.map((x) => 5 + x * about(30, 8)) : pick([[4, 7, 14], [6, 8, 12], [9, 8, 9], air.map((x) => 3 + x * 14)]).map((x) => about(x, x * 0.2));
  } else if (kind === 'ocean' || kind === 'garden') {
    const strange = rand();                          // most are green and blue; some have plants, seas and skies of their own
    looks.turn = strange < 0.55 ? about(0, 0.25) : pick([-1.5, -1.05, -0.6, 0.7, 1.4, 2.6, 3.6]) + about(0, 0.2);
    looks.leaf = [about(1, 0.2), about(1, 0.12), about(1, 0.2)];
    looks.sea = pick([[0.7, 0.95, 1.1], [0.9, 1.05, 1], [0.6, 1.5, 0.75], [1.4, 1.9, 0.6], [3.2, 0.7, 1.1], [0.5, 0.5, 1.0], [5, 1.3, 0.5], [0.8, 0.8, 0.45], [1.2, 1.7, 1.25]]).map((x) => about(x, 0.12));
    looks.air = pick([[6, 15, 38], [6, 15, 38], [6, 15, 38], [5, 20, 32], [11, 14, 36], [16, 15, 26], [7, 24, 24]]).map((x) => about(x, x * 0.15));
    looks.cover = (kind === 'garden' ? 0.42 : 0.38) + 0.24 * rand();
  } else if (kind === 'desert') {
    const h = hue + about(0, 8);
    looks.ramp = [rgb(h - 10, 0.55, about(0.07, 0.03)), rgb(h, about(0.6, 0.15), about(0.3, 0.05)), rgb(h + 14, about(0.5, 0.2), about(0.62, 0.08))];
    looks.hold = 0.35 + 0.6 * rand();
    looks.air = pick([[13, 9, 5], [18, 11, 5], [7, 8, 11], [5, 9, 16], [12, 7, 9]]).map((x) => about(x, x * 0.2));
    looks.clouds = [1, 0.93, 0.84];
    looks.cover = rand() < 0.55 ? 0.62 + 0.14 * rand() : 9;
    looks.cap = rand() < 0.6 ? 0.4 + 0.6 * rand() : 0;
  } else if (kind === 'lava') {
    looks.ramp = [rgb(hue * 0.5, 0.3, 0.01), rgb(hue * 0.5, about(0.28, 0.18), about(0.045, 0.02)), rgb(hue * 0.5 + 6, about(0.25, 0.18), about(0.13, 0.04))];
    looks.hold = 1;
    looks.air = pick([[14, 6, 3], [20, 10, 4], [9, 8, 8], [16, 12, 3]]).map((x) => about(x, x * 0.2));
    looks.clouds = [0.12, 0.1, 0.095];
    looks.cover = rand() < 0.6 ? 0.62 + 0.14 * rand() : 9;
    looks.melt = 0.13 + 0.3 * rand() * rand() + 0.06 * rand();
  } else if (kind === 'ice') {
    const h = hue + about(0, 12);
    looks.ramp = [rgb(h, about(0.55, 0.2), about(0.1, 0.05)), rgb(h - 8, about(0.24, 0.16), about(0.52, 0.08)), rgb(h - 20, 0.2, 0.86)];
    looks.hold = 0.55 + 0.4 * rand();
    looks.air = pick([[3, 7, 13], [4, 8, 10], [6, 6, 12], [1, 2, 4], [0.4, 0.8, 1.5]]).map((x) => about(x, x * 0.2));
    looks.cover = rand() < 0.6 ? 0.5 + 0.2 * rand() : 9;
  } else {
    const h = hue + about(0, 15);
    const s = 0.04 + 0.3 * rand() * rand();
    looks.ramp = [rgb(h, s, about(0.035, 0.015)), rgb(h + 8, s, about(0.2, 0.09)), rgb(h + 20, s * 0.8, about(0.6, 0.08))];
    looks.hold = 0.75 + 0.25 * rand();
    looks.air = rand() < 0.7 ? [0.02, 0.03, 0.05] : [about(2, 0.8), about(2, 0.8), about(3, 1.2)];
  }
  return looks;
}

// The clouds of a gas world: a few colours that belong together, and the belts laid in them from its
// south pole to its north, as a strip of colours (square roots, so the dark ones keep their steps).
const STRIP_LONG = 512;
function cloudsOf(kind, hue, seed) {
  const rand = dice(seedOf(`clouds/${seed}`));
  const about = (x, by) => x + (rand() - 0.5) * 2 * by;
  const sort = rand();
  const other = hue + (rand() < 0.5 ? about(28, 14) : about(180, 25));
  if (kind === 'haze') {
    hue = 26 + (hue - 45) * (rand() < 0.7 ? 0.22 : 1.5);   // most as Titan's smog, some green and blue as methane is
    const s = about(0.32, 0.1);
    return { belts: [rgb(hue, s, 0.26), rgb(hue + 8, s, 0.36), rgb(hue - 8, s * 0.8, 0.46)], dark: rgb(hue, s, 0.16), spot: rgb(hue + 14, s, 0.62), pale: rgb(hue - 6, s * 0.7, 0.66) };
  }
  if (kind === 'storm') {
    const s = about(0.55, 0.2);
    return { belts: [rgb(hue, s, 0.035), rgb(hue + 10, s, 0.08), rgb(hue - 12, s * 0.8, 0.17), rgb(other, s * 0.6, 0.11), rgb(hue + 4, s, 0.05)], dark: rgb(hue + 6, s, 0.025), spot: rand() < 0.5 ? rgb(hue, s, 0.03) : rgb(other, 0.4, 0.62), pale: rgb(hue + 6, 0.25, 0.6) };
  }
  // As Jupiter; as Saturn; or in the world's own hue and one that goes with it.
  if (sort < 0.3) return { belts: [rgb(18, about(0.5, 0.1), 0.17), rgb(24, about(0.42, 0.1), 0.3), rgb(34, 0.3, 0.55), rgb(210, 0.08, 0.62), rgb(26, 0.2, 0.42)], dark: rgb(14, 0.5, 0.06), spot: rgb(about(14, 5), 0.66, 0.3), pale: rgb(38, 0.3, 0.8) };
  if (sort < 0.48) return { belts: [rgb(about(38, 6), 0.42, 0.34), rgb(42, 0.45, 0.46), rgb(46, 0.45, 0.58), rgb(34, 0.3, 0.4)], dark: rgb(30, 0.4, 0.17), spot: rgb(30, 0.45, 0.66), pale: rgb(48, 0.4, 0.78) };
  const s = about(0.36, 0.14);
  return { belts: [rgb(hue, s, 0.13), rgb(hue + 12, s, 0.28), rgb(other, s * 0.45, 0.48), rgb(hue - 14, s * 0.7, 0.38), rgb(other, s * 0.3, 0.62)], dark: rgb(hue, s, 0.05), spot: rgb(rand() < 0.5 ? other : hue + 180, about(0.34, 0.1), 0.34), pale: rgb(other + 8, 0.25, 0.8) };
}
export function beltsOf(kind, hue, seed) {
  const rand = dice(seedOf(`belts/${seed}`));
  const { belts } = cloudsOf(kind, hue, seed);
  const many = kind === 'haze' ? 9 + Math.floor(rand() * 8) : 17 + Math.floor(rand() * 17);
  const cuts = [];                                  // where each belt ends, narrower toward the poles
  let sum = 0;
  for (let i = 0; i < many; i += 1) cuts.push(sum += (0.35 + rand() * rand() * 1.6) * (0.55 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / many)));
  let was = -1;
  const colors = cuts.map(() => {
    let now = Math.floor(rand() * belts.length);
    if (now === was) now = (now + 1) % belts.length;
    was = now;
    const shade = 0.82 + rand() * 0.36;
    return belts[now].map((x) => x * shade);
  });
  const soft = cuts.map(() => (kind === 'haze' ? 0.02 : 0.002 + 0.01 * rand() * rand()));
  const lines = Array.from({ length: 5 }, () => [30 + rand() * 170, rand() * 7, (kind === 'haze' ? 0.015 : 0.05) * rand()]);   // thin stripes within the belts
  const bytes = new Uint8Array(STRIP_LONG * 4);
  for (let y = 0; y < STRIP_LONG; y += 1) {
    const at = (y + 0.5) / STRIP_LONG;
    const color = [...colors[0]];
    for (let i = 1; i < many; i += 1) {
      const k = 1 / (1 + Math.exp((cuts[i - 1] / sum - at) / soft[i] * 2));
      for (let c = 0; c < 3; c += 1) color[c] += (colors[i][c] - color[c]) * k;
    }
    const stripe = 1 + lines.reduce((all, [often, from, by]) => all + by * Math.sin(at * often + from), 0);
    const pole = 1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(at - 0.5) - 0.32) / 0.16));
    for (let c = 0; c < 3; c += 1) bytes[y * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, color[c] * stripe * pole))));
    bytes[y * 4 + 3] = 255;
  }
  return bytes;
}

const FRAGMENT = (moons, melts) => `
precision highp int; precision highp sampler2DArray;
uniform sampler2D skinA; uniform sampler2D skinB; uniform sampler2D skinC; uniform sampler2D skinD;
uniform sampler2D lieA; uniform sampler2D lieB; uniform sampler2D lieC; uniform sampler2D lieD;
uniform sampler2DArray skins; uniform sampler2DArray lies;
uniform vec4 held; uniform vec4 shown;               // which cell of the path each full-sized place lies in, and how far it has come up
uniform vec3 cells[${ROUND + 2 * BESIDE}];           // place, and which way over
uniform sampler2D weather; uniform float weathered; uniform float drift; uniform float upside; uniform float cover;
uniform vec3 leaf; uniform vec3 seaTint; uniform vec3 scatter; uniform vec3 cloudTint; uniform float cities; uniform float radius; uniform float leafTurn; uniform float seconds;
uniform vec3 ramp[3]; uniform float hold; uniform float melt; uniform float cap; uniform float relief; uniform float moon;
uniform sampler2D belts; uniform float tear; uniform float bolts;
varying vec3 vAt; varying vec3 vEye; varying mat3 vTurn; varying vec3 vMiddle;
${SHADE(moons)}
const float PI = 3.14159265; const float SPAN = 0.78539816;
const float HAZE = 0.0028;                           // how high the air thins to about a third, in radii
#define SCATTER scatter                              // how much of each colour it turns aside, a radius of it at the ground
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec4 sloped(vec3 x) {
  vec3 i = floor(x); vec3 w = fract(x);
  vec3 u = w * w * (3.0 - 2.0 * w); vec3 du = 6.0 * w * (1.0 - w);
  float a = hash(i); float b = hash(i + vec3(1, 0, 0)); float c = hash(i + vec3(0, 1, 0)); float d = hash(i + vec3(1, 1, 0));
  float e = hash(i + vec3(0, 0, 1)); float f = hash(i + vec3(1, 0, 1)); float g = hash(i + vec3(0, 1, 1)); float h = hash(i + vec3(1, 1, 1));
  float k1 = b - a; float k2 = c - a; float k3 = e - a; float k4 = a - b - c + d; float k5 = a - c - e + g; float k6 = a - b - e + f; float k7 = -a + b + c - d + e - f - g + h;
  return vec4(2.0 * (a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z) - 1.0,
    2.0 * du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
// The place at o: its colours in skin, and in lie its slopes, and land and lamps.
void place(vec3 o, vec3 ox, vec3 oy, out vec4 skin, out vec4 lie) {
  float the = asin(clamp(o.y, -1.0, 1.0)); float phi = atan(-o.z, o.x); if (phi < 0.0) phi += 2.0 * PI;
  float across = max(sqrt(1.0 - o.y * o.y), 0.05);
  vec3 east = vec3(-o.z, 0.0, 0.0) + vec3(0.0, 0.0, -o.x); east = vec3(o.z, 0.0, -o.x) / across;
  vec3 north = cross(o, east);
  vec2 dx = vec2(dot(ox, east) / across, dot(ox, north)); vec2 dy = vec2(dot(oy, east) / across, dot(oy, north));
  float row = abs(the) < 0.5 * SPAN ? 0.0 : the > 0.0 ? 1.0 : 2.0;
  float many = row == 0.0 ? ${ROUND}.0 : ${BESIDE}.0;
  float k = min(floor(phi / (2.0 * PI) * many), many - 1.0);
  vec3 cell = cells[int(k) + (row == 0.0 ? 0 : row == 1.0 ? ${ROUND} : ${ROUND + BESIDE})];
  float up = row == 0.0 ? the : row == 1.0 ? the - SPAN : the + SPAN;
  vec2 uv = vec2(fract(phi / (2.0 * PI) * many), 0.5 - up / SPAN);
  vec2 rate = vec2(many / (2.0 * PI), -1.0 / SPAN);
  dx *= rate; dy *= rate;
  vec2 turned = 1.0 - 2.0 * cell.yz;
  uv = 0.5 + (uv - 0.5) * turned; dx *= turned; dy *= turned;
  if (abs(the) > 1.5 * SPAN - 0.002) { skin = vec4(0.05, 0.27, 0.47, 1.0); lie = vec4(0.0, 0.5, 0.5, 1.0); return; }       // open sea at the poles
  skin = textureGrad(skins, vec3(uv, cell.x), dx, dy); lie = textureGrad(lies, vec3(uv, cell.x), dx, dy);
  if (row == 0.0) {
    vec4 s; vec4 l; float f = 0.0;
    if (k == held.x) { f = shown.x; if (f > 0.0) { s = textureGrad(skinA, uv, dx, dy); l = textureGrad(lieA, uv, dx, dy); } }
    else if (k == held.y) { f = shown.y; if (f > 0.0) { s = textureGrad(skinB, uv, dx, dy); l = textureGrad(lieB, uv, dx, dy); } }
    else if (k == held.z) { f = shown.z; if (f > 0.0) { s = textureGrad(skinC, uv, dx, dy); l = textureGrad(lieC, uv, dx, dy); } }
    else if (k == held.w) { f = shown.w; if (f > 0.0) { s = textureGrad(skinD, uv, dx, dy); l = textureGrad(lieD, uv, dx, dy); } }
    if (f > 0.0) { skin = mix(skin, s, f); lie = mix(lie, l, f); }
  }
  lie = lie.bgra;                                     // land and lamps first, then the slope up, then across
  lie.yz = 0.5 + (lie.yz - 0.5) * vec2(turned.y, turned.x);     // turned over, a slope runs the other way
}
// The same for places that melt into one another: the ground is shared, near the edge of a cell,
// among the cells that meet there, along edges that wander. lie.x is how high it stands.
void full(float k, vec2 uv, vec2 dx, vec2 dy, inout vec4 skin, inout vec4 lie) {
  vec4 s; vec4 l; float f = 0.0;
  if (k == held.x) { f = shown.x; if (f > 0.0) { s = textureGrad(skinA, uv, dx, dy); l = textureGrad(lieA, uv, dx, dy); } }
  else if (k == held.y) { f = shown.y; if (f > 0.0) { s = textureGrad(skinB, uv, dx, dy); l = textureGrad(lieB, uv, dx, dy); } }
  else if (k == held.z) { f = shown.z; if (f > 0.0) { s = textureGrad(skinC, uv, dx, dy); l = textureGrad(lieC, uv, dx, dy); } }
  else if (k == held.w) { f = shown.w; if (f > 0.0) { s = textureGrad(skinD, uv, dx, dy); l = textureGrad(lieD, uv, dx, dy); } }
  if (f > 0.0) { skin = mix(skin, s, f); lie = mix(lie, l, f); }
}
void meltedPlace(vec3 o, vec3 ox, vec3 oy, out vec4 skin, out vec4 lie) {
  const float WIDE = SPAN * 8.0 / 7.0;
#ifdef GASSY
  const float LAP = 0.15;                             // clouds melt into one another over a wide stretch
#else
  const float LAP = 0.036;
#endif
  float the = asin(clamp(o.y, -1.0, 1.0)); float phi = atan(-o.z, o.x); if (phi < 0.0) phi += 2.0 * PI;
  float across = max(sqrt(1.0 - o.y * o.y), 0.05);
  vec3 east = vec3(o.z, 0.0, -o.x) / across; vec3 north = cross(o, east);
  vec2 dx = vec2(dot(ox, east) / across, dot(ox, north)); vec2 dy = vec2(dot(oy, east) / across, dot(oy, north));
  vec4 stray = 0.011 * sloped(o * 14.0) + 0.006 * sloped(o * 47.0);
  float theW = the + stray.x; float phiW = phi + stray.y * 0.4;
  float row = clamp(floor(theW / SPAN + 0.5), -1.0, 1.0); float up = theW - row * SPAN;
  float besideRow = clamp(row + sign(up), -1.0, 1.0);
  float shareRow = besideRow == row ? 0.0 : 0.5 * smoothstep(0.5 * SPAN - LAP, 0.5 * SPAN, abs(up));
  skin = vec4(0.0); lie = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float r = i == 0 ? row : besideRow; float wr = i == 0 ? 1.0 - shareRow : shareRow;
    if (wr <= 0.0) continue;
    float many = r == 0.0 ? ${ROUND}.0 : ${BESIDE}.0; float pitch = 2.0 * PI / many; float squeeze = r == 0.0 ? 1.0 : 0.75;
    float at = phiW / pitch; float k = floor(at); float in1 = (at - k - 0.5) * SPAN;
    float share = 0.5 * smoothstep(0.5 * SPAN - LAP, 0.5 * SPAN, abs(in1));
    for (int j = 0; j < 2; j++) {
      float w = wr * (j == 0 ? 1.0 - share : share);
      if (w <= 0.0) continue;
      float kk = j == 0 ? k : k + sign(in1);
      vec2 a = vec2((phi - (kk + 0.5) * pitch) * squeeze, the - r * SPAN);
      kk = mod(kk + many, many);
      vec3 cell = cells[int(kk) + (r == 0.0 ? 0 : r > 0.0 ? ${ROUND} : ${ROUND + BESIDE})];
      vec2 turned = 1.0 - 2.0 * cell.yz; vec2 rate = vec2(squeeze, -1.0) / WIDE * turned;
      vec2 uv = 0.5 + vec2(a.x, -a.y) / WIDE * turned;
      vec4 s = textureGrad(skins, vec3(uv, cell.x), dx * rate, dy * rate); vec4 l = textureGrad(lies, vec3(uv, cell.x), dx * rate, dy * rate);
      if (r == 0.0) full(kk, uv, dx * rate, dy * rate, s, l);
      l.xy = 0.5 + (l.xy - 0.5) * turned;
      skin += w * s; lie += w * l;
    }
  }
  float pole = smoothstep(1.02, 1.2, abs(the));
#ifdef GASSY
  skin = mix(skin, vec4(0.5), pole); lie = mix(lie, vec4(0.5, 0.5, 0.4, 1.0), pole).bgra;
#else
  skin = mix(skin, vec4(0.52, 0.52, 0.52, 1.0), pole); lie = mix(lie, vec4(0.5, 0.5, 0.6, 1.0), pole).bgra;
#endif
}
vec2 skyAt(vec3 o) {
  float the = asin(clamp(o.y, -1.0, 1.0));
  return vec2(atan(-o.z, o.x) / PI + drift, 0.5 + (upside > 0.5 ? the : -the) / SPAN);
}
float cloudAt(vec3 o, float lod) { vec2 at = skyAt(o);
  float fair = textureLod(weather, at * vec2(1.5, 1.0) + vec2(0.37, 0.21), 7.0).r;       // wide fair stretches between the fronts
  float least = mix(0.66, 0.16, smoothstep(cover - 0.14, cover + 0.36, fair));           // only the tallest heads stand in the fair ones
  float w = clamp((textureLod(weather, at, lod).r - least) / (1.02 - least), 0.0, 1.0);
  return w * sqrt(w) * weathered;
}
// How much air lies between p and the sun, in radii of it at the ground, and whether the world is in the way.
float sunward(vec3 p, vec3 s, out float clear) {
  float far = length(p); float mu = dot(p, s) / far; float h = max(far - 1.0, 0.0);
  float dip = -sqrt(2.0 * h);
  clear = smoothstep(dip - 0.012, dip + 0.012, mu);
  return HAZE * exp(-h / HAZE) / (max(mu, 0.0) + 0.15 * pow(max(93.885 - degrees(acos(clamp(mu, -1.0, 1.0))), 0.6), -1.253) + 0.002);
}
// Light to what the screen can show: filmic, its brightest going to white, its colours held (AgX).
vec3 film(vec3 c) {
  const mat3 into = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 back = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = clamp((log2(max(into * c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 x2 = c * c; vec3 x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, 0.0), vec3(1.18)); c = grey + 1.22 * (c - grey);
  return clamp(back * c, 0.0, 1.0);
}
void main() {
  vec3 rd = normalize(vAt - vEye); vec3 ro = vEye;
  vec3 s = normalize(transpose(vTurn) * sun);
  float b = dot(ro, rd); float c = dot(ro, ro);
  float dTop = b * b - c + ${(AIR_TOP * AIR_TOP).toFixed(6)};
  if (dTop <= 0.0) discard;
  float t0 = max(-b - sqrt(dTop), 0.0); float t1 = -b + sqrt(dTop);
  float dGround = b * b - c + 1.0;
  bool hit = dGround > 0.0 && b < 0.0;
  float tg = -b - sqrt(max(dGround, 0.0));            // where it meets the ground, or passes closest to it
  vec3 o = normalize(ro + rd * tg);
  vec3 ox = dFdx(o); vec3 oy = dFdy(o);
  vec3 col = vec3(0.0); float solid = 0.0;
  vec3 light = sunColor * 3.0;
  vec3 there = vTurn * o * radius + vMiddle;
  float shade = ringShade(there) * (moon > 0.5 ? sphereShade(there, centre, planet) : moonsShade(there));
  if (hit) {
    vec4 skin; vec4 lie; float high = 0.0;
#ifdef MELTED
    meltedPlace(o, ox, oy, skin, lie);
    high = lie.x; float land = 1.0; float lamp = 0.0;
#ifdef GASSY
    // This world's belts by its own latitudes, pushed aside where its clouds stand bright or dark,
    // then the clouds themselves over them, and its great spots, which the picture's red marks.
    float cloud = skin.g - 0.5;
    float lat = asin(clamp(o.y, -1.0, 1.0)) + tear * cloud + 0.018 * sloped(o * vec3(3.0, 5.0, 3.0)).x + 0.005 * sloped(o * vec3(14.0, 30.0, 14.0)).x;
    vec3 ground = texture2D(belts, vec2(0.5, 0.5 + lat / PI)).rgb; ground *= ground;
    ground = max(mix(vec3(dot(ground, vec3(0.2126, 0.7152, 0.0722))), ground, 1.12), 0.0) * 0.82 * exp(cloud * hold * 1.5);
    ground = mix(ground, ramp[0], smoothstep(0.12, 0.5, -cloud) * 0.4 * min(hold, 1.0));
    ground = mix(ground, ramp[2], smoothstep(0.06, 0.55, cloud) * 0.75 * min(hold, 1.0));
    ground = mix(ground, ramp[1] * exp(cloud * 1.3), smoothstep(0.5, 0.92, high) * 0.9 * min(hold, 1.0));
#else
    vec3 ground = pow(skin.rgb, vec3(2.2));
    // Its own colours: the picture's light and dark run through this world's three.
    float tone = clamp(0.47 + (sqrt(dot(ground, vec3(0.3, 0.59, 0.11))) * 1.12 - 0.53) * 1.9, 0.0, 1.0);
    vec3 own = tone < 0.5 ? mix(ramp[0], ramp[1], smoothstep(0.12, 0.5, tone)) : mix(ramp[1], ramp[2], smoothstep(0.5, 0.9, tone));
    ground = mix(ground * (0.35 + 1.5 * ramp[1] / max(dot(ramp[1], vec3(0.3333)), 0.02) * 0.45), own, hold);
    ground = mix(ground, vec3(0.80, 0.82, 0.86), cap * smoothstep(0.90, 0.96, abs(o.y) + 0.03 * (high - 0.5)));
#endif
#else
    place(o, ox, oy, skin, lie);
    float land = smoothstep(0.06, 0.2, lie.x); float lamp = clamp((lie.x - 0.27) / 0.73, 0.0, 1.0);
    vec3 ground = pow(skin.rgb, vec3(2.2));
    // Its plants: what is green in the picture turned round the wheel, its sand and rock let be.
    float green = land * smoothstep(0.0, 0.35, (ground.g - max(ground.b, ground.r * 0.82)) / max(ground.g, 0.01));
    vec3 grey = vec3(0.57735); float ct = cos(leafTurn); float st = sin(leafTurn);
    vec3 other = max(ground * ct + cross(grey, ground) * st + grey * dot(grey, ground) * (1.0 - ct), 0.0);
    ground = mix(ground, other, green);
    ground *= mix(seaTint, leaf * 1.08, land);
#endif
    float foot = length(max(abs(ox), abs(oy)));
    // Finer ground than the pictures hold, each scale let in only where a pixel can show it.
    vec3 slope = vec3(0.0); float grain = 0.0; float a = 0.5; float f = 1900.0;
    for (int i = 0; i < 4; i++) {
      float seen = a * (1.0 - smoothstep(0.2, 0.6, foot * f));
      if (seen > 0.0) { vec4 n = sloped(o * f + float(i) * 7.3); grain += seen * n.x; slope += seen * n.yzw; }
      f *= 2.17; a *= 0.72;
    }
    slope -= o * dot(slope, o);
    vec3 east = normalize(vec3(o.z, 0.0, -o.x)); vec3 north = cross(o, east);
    vec2 g = (lie.zy - 0.5) * 2.0; g = sign(g) * g * g * 2.1 * relief;
    float steep = min(length(g) * 3.0, 1.0);
    vec3 n = normalize(o - land * (east * g.x + north * g.y) - land * (0.02 + 0.09 * steep) * slope);
#ifdef GASSY
    slope *= 0.15; grain *= 0.35;
#endif
    ground *= 1.0 + grain * mix(0.03, 0.13, land);
    float up = dot(o, s); float clear;
    float road = sunward(o, s, clear);
    vec3 sunlight = light * exp(-SCATTER * road) * clear * shade;
    // The clouds' shadow, thrown as far as they stand high and the sun stands low.
    vec3 above = normalize(o + (s - o * up) * 0.0013 / max(up, 0.12));
    float lod = max(log2(foot * ${(SKY_HIGH / 0.785398).toFixed(1)}), 0.0);
    float veil = cover < 2.0 ? cloudAt(above, lod + 0.7) : 0.0;
    float direct = max(dot(n, s), 0.0) * (1.0 - 0.9 * min(veil * 1.5, 1.0));
    vec3 dome = light * (0.011 + scatter * 0.0033) * smoothstep(-0.12, 0.35, up) * shade;
    col = ground * (sunlight * direct * 0.95 + dome);
    // The sun on the sea, spread by the swell, and the sky it mirrors near the edge.
    vec3 h = normalize(s - rd); vec3 wave = normalize(o + 0.03 * slope);
    float gloss = pow(max(dot(wave, h), 0.0), 160.0) * 1.1 + pow(max(dot(wave, h), 0.0), 26.0) * 0.06;
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(-dot(rd, o), 0.0), 5.0);
    col += (1.0 - land) * (sunlight * gloss * (1.0 - 0.9 * veil) * min(fresnel * 8.0, 1.0) + dome * fresnel * 0.7);
    // Towns once the sun is down, broken into single lamps where the eye can part them.
    float dark = 1.0 - smoothstep(-0.16, 0.03, up);
    if (dark * lamp * cities > 0.0) {
      float spark = mix(1.0, 0.35 + 1.5 * smoothstep(-0.1, 0.8, sloped(o * 5200.0).x), 1.0 - smoothstep(0.2, 0.8, foot * 5200.0));
      col += dark * cities * mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.78, 0.46), smoothstep(0.2, 0.9, lamp)) * lamp * (0.35 + lamp) * spark * 2.4 * land * (1.0 - 0.8 * cloudAt(o, lod));
    }
    col += ground * vec3(0.022, 0.028, 0.050);
#ifdef GASSY
    // Lightning on the night side, lighting the clouds from within, each flash in a place and a moment of its own.
    if (dark * bolts > 0.0) for (int i = 0; i < 2; i++) {
      float when = seconds * 2.2 + float(i) * 0.5; float beat = floor(when);
      vec3 q = o * 9.0 + float(i) * 3.7; vec3 cell = floor(q); vec3 w = fract(q) - 0.5;
      float odds = hash(cell + beat * 0.713);
      if (odds > 1.0 - 0.09 * bolts) col += dark * exp(-dot(w, w) * 70.0) * exp(-6.0 * fract(when)) * (0.25 + 1.6 * skin.g * skin.g) * vec3(0.55, 0.62, 1.0) * 0.9;
    }
#endif
${melts ? `    // Molten rock in the low ground, white in the middle, crusting red toward its shores.
    float crust = 0.5 + 0.45 * sloped(o * 260.0 + 1.6 * sloped(o * 110.0).yzw * 0.2 + vec3(seconds * 0.02)).x + 0.3 * sloped(o * 900.0).x + 0.22 * sloped(o * 3100.0).x * (1.0 - smoothstep(0.2, 0.7, foot * 3100.0));
    float deepness = (melt - high) / max(melt, 0.02) + 0.22 * (crust - 0.5);
    float heat = smoothstep(-0.03, 0.10, deepness);
    float ember = heat * (0.35 + 0.65 * smoothstep(0.1, 0.8, deepness)) * (0.45 + 0.75 * smoothstep(0.25, 0.75, crust));
    float near1 = exp(-max(high - melt, 0.0) * 26.0) * (1.0 - heat);
    col = mix(col, col * 0.2, heat) + vec3(1.0, 0.10, 0.008) * (1.1 * ember + 0.12 * near1) + vec3(1.0, 0.36, 0.04) * 1.2 * smoothstep(0.4, 1.0, ember) + vec3(0.7, 0.6, 0.25) * smoothstep(0.92, 1.2, ember);
` : ''}    solid = 1.0;
  }
  // The clouds: a thin layer with a height of its own, met step by step from above.
  {
    float high = 1.0015; float low = 1.0009;
    float dh = b * b - c + high * high; float dl = b * b - c + low * low;
    if (dh > 0.0 && b < 0.0 && weathered > 0.0 && cover < 2.0) {
      float ta = -b - sqrt(dh); float tb = dl > 0.0 ? -b - sqrt(dl) : -b;
      vec3 first = normalize(ro + rd * ta);
      float flat1 = max(-dot(rd, first), 0.03);
      float foot = ta * ${(1 / 1000).toFixed(4)} / sqrt(flat1);
      float lod = clamp(log2(foot * ${(SKY_HIGH / 0.785398).toFixed(1)}) - 0.2, 0.0, 9.0);
      float step1 = (tb - ta) / float(${CLOUD_STEPS});
      float jit = hash(vec3(gl_FragCoord.xy, 3.0));
      float open = 1.0; vec3 sum = vec3(0.0);
      for (int i = 0; i < ${CLOUD_STEPS}; i++) {
        vec3 p = ro + rd * (ta + step1 * (float(i) + 0.35 + 0.3 * jit)); float far = length(p); vec3 q = p / far;
        float hgt = (far - low) / (high - low);
        float tall = cloudAt(q, lod);
        if (tall <= 0.003) continue;
        float fray = lod < 2.5 ? sloped(q * 5200.0).x * 0.6 + sloped(q * 13000.0).x * 0.4 : 0.0;
        float body = clamp((tall * (1.0 + 0.5 * fray * (1.0 - tall)) - hgt * 0.8) * 2.2, 0.0, 1.0) * smoothstep(0.0, 0.4, tall);
        if (body <= 0.0) continue;
        float take = 1.0 - exp(-body * 5.0 / float(${CLOUD_STEPS}) / max(flat1, 0.25));
        float up = dot(q, s); float clear; float road = sunward(p, s, clear);
        vec3 way = (s - q * up);
        float behind = max(cloudAt(normalize(q + way * 0.0009), lod + 0.3) - hgt * 0.8, 0.0) + 0.6 * max(cloudAt(normalize(q + way * 0.0024), lod + 1.0) - hgt * 0.8 - 0.05, 0.0);
        float lift = exp(-1.5 * behind / max(up + 0.25, 0.3));
        vec3 sunlight = light * exp(-SCATTER * road) * clear * shade;
        vec3 lit = sunlight * smoothstep(-0.05, 0.45, up) * lift * (0.55 + 0.45 * hgt) * 0.86 + light * (0.10 + scatter * 0.0028) * smoothstep(-0.12, 0.4, up) * shade + vec3(0.004, 0.005, 0.009);
        sum += open * take * lit * cloudTint; open *= 1.0 - take;
        if (open < 0.02) break;
      }
      col = col * open + sum; solid = max(solid, 1.0 - open);
    }
  }
  // The air, from its top to whatever stops the eye, its samples gathered where it is thickest.
  float mid = hit ? tg : -b;
  float mu = dot(rd, s); float phase = 0.1875 * (1.0 + mu * mu) + 0.05 * pow(max(mu, 0.0), 12.0);
  vec3 thick = vec3(0.0); vec3 glow = vec3(0.0);
  float grit = hash(vec3(gl_FragCoord.yx, 9.0)) - 0.5;
  float from = -1.0; float to = hit ? 0.0 : 1.0; float dk = (to - from) / float(${AIR_STEPS});
  for (int i = 0; i < ${AIR_STEPS}; i++) {
    float k = from + dk * (float(i) + 0.5 + 0.35 * grit);
    float reach = k < 0.0 ? mid - t0 : t1 - mid;
    float t = mid + sign(k) * k * k * reach; float dt = 2.0 * abs(k) * reach * dk;
    vec3 p = ro + rd * t; float h = max(length(p) - 1.0, 0.0);
    vec3 dens = SCATTER * exp(-h / HAZE) * dt;
    thick += 0.5 * dens;
    float clear; float road = sunward(p, s, clear);
    glow += exp(-thick - SCATTER * road) * dens * clear + exp(-thick) * dens * vec3(0.10, 0.09, 0.07) * smoothstep(-0.2, 0.3, dot(p, s));
    thick += 0.5 * dens;
  }
  vec3 through = exp(-thick);
  col = col * through + glow * phase * light * shade;
  float hides = hit ? 1.0 : clamp(1.0 - dot(through, vec3(0.3333)) * (1.0 - solid), 0.0, 1.0);
  col = film(col) + (hash(vec3(gl_FragCoord.xy, 5.0)) - 0.5) / 255.0;
  col = mix(pow(max(col, 0.0) * 0.9478672986 + 0.0521327014, vec3(2.4)), col * 0.0773993808, vec3(lessThanEqual(col, vec3(0.04045))));
  if (linearToOutputTexel(vec4(0.5)).r < 0.51) col *= ${WINDOW_DIM};            // drawn for a ship's window, whose own picture brightens it again
  gl_FragColor = vec4(col, hides);
  #include <colorspace_fragment>
}`;

// The worker that reads pictures (livingworker.js), and what is waited for from it.
let reader = null;
const waits = new Map();
let asked = 0;
function read(names, wide, high, strip) {
  if (!reader) {
    reader = new Worker(new URL('./livingworker.js', import.meta.url), { type: 'module' });
    reader.onmessage = ({ data }) => {
      const wait = waits.get(data.id);
      waits.delete(data.id);
      if (data.error) wait.no(new Error(data.error));
      else wait.ok(data);
    };
    reader.onerror = (event) => { for (const { no } of waits.values()) no(new Error(event.message || 'the reader did not start')); waits.clear(); };
  }
  return new Promise((ok, no) => {
    const id = (asked += 1);
    waits.set(id, { ok, no });
    reader.postMessage({ id, urls: names.map((name) => new URL('./living/' + name + '.webp', import.meta.url).href), wide, high, strip });
  });
}
const plain = (texture) => Object.assign(texture, { colorSpace: THREE.NoColorSpace, flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 16 });

// The small copies of a set's places, as two stacks of pictures: read once and kept.
const small = new Map();
function smallCopies(set) {
  if (!small.has(set)) small.set(set, (async () => {
    const { places } = SETS[set];
    const stacks = [];
    for (const tail of ['', '-lie']) {
      const { bytes } = await read([set + '-small' + tail], SMALL, SMALL * places.length, 0);
      const stack = plain(new THREE.DataArrayTexture(bytes, SMALL, SMALL, places.length));
      stack.needsUpdate = true;
      stacks.push(stack);
    }
    return stacks;
  })());
  return small.get(set);
}

// Pictures as big as these stop the page when they go to the graphics card whole, so they go a
// strip at a time, one a frame. pour() queues strips into `target`; drip() sends the next.
const STRIP = 512;
const pours = [];
const pour = (strips, target, done, wanted) => pours.push({ strips, target, done, wanted, begun: false });
function drip(renderer) {
  const next = pours[0];
  if (!next) return;
  const over = !next.wanted();
  const strip = next.strips.shift();
  if (strip && !over) {
    if (!next.begun) renderer.initRenderTarget(next.target);
    next.begun = true;
    const piece = Object.assign(new THREE.Texture(strip.picture), { format: next.target.texture.format, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, needsUpdate: true });
    next.target.texture.generateMipmaps = next.strips.length === 0;                       // its smaller copies are made once, from the whole
    renderer.copyTextureToTexture(piece, next.target.texture, null, new THREE.Vector2(strip.x, 0));
    piece.dispose();
  }
  strip?.picture.close();
  if (over) next.strips.splice(0).forEach(({ picture }) => picture.close());
  if (next.strips.length) return;
  pours.shift();
  if (!over) next.done();
}
const sheet = (wide, high, format = THREE.RGBAFormat) => {
  const target = new THREE.WebGLRenderTarget(wide, high, { format, depthBuffer: false });
  plain(target.texture);
  return target;
};

// The band of weather every world takes its own from, read once and kept.
let sky = null;
function weatherOf() {
  sky ??= read(['weather-0', 'weather-1'], SKY_HIGH * 2, SKY_HIGH, STRIP).then(({ strips }) => new Promise((ok) => {
    const band = sheet(SKY_HIGH * 4, SKY_HIGH, THREE.RedFormat);
    band.texture.wrapS = THREE.RepeatWrapping;
    band.texture.wrapT = THREE.MirroredRepeatWrapping;
    pour(strips, band, () => ok(band.texture), () => true);
  }));
  return sky;
}

// Fetch what a kind of world needs, and have the driver build what draws it, while the ship is
// still on its way.
const built = new Map();
export function warmLiving(renderer, kind) {
  if (!PAGE) return Promise.resolve();
  for (const each of [kind, 'rocky', 'lava']) {      // what draws its moons too: every moon is drawn as one of these two
    const sort = each === 'lava' ? each : { coast: 'coast', jove: 'gas' }[MADE_OF[each]] ?? 'dry';
    if (built.has(sort)) continue;
    const light = lightOf({ sun: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 1, moons: 8 });
    const window1 = new THREE.WebGLRenderTarget(4, 4);
    const was = renderer.getRenderTarget();
    // Built twice, for the screen and for a picture: a ship's windows show one, and the driver holds them apart.
    built.set(sort, [null, window1].map((target) => {
      const stage = new THREE.Scene();
      stage.add(createLiving(light, { kind: each, hue: 200, seed: 'warm', radius: 1, turn: new THREE.Quaternion() }).mesh);
      renderer.setRenderTarget(target);
      renderer.compileAsync(stage, new THREE.PerspectiveCamera()).catch((error) => console.error('FAILED: a living world did not compile.', error));
      return stage;                                  // kept, so what was built for it is kept
    }));
    renderer.setRenderTarget(was);
  }
  return smallCopies(MADE_OF[kind]).catch((error) => console.error('FAILED: the living worlds did not load.', error));
}

// A planet's little globe for the galaxy map, on a canvas `side` across: drawn as every globe on the
// map's sheet was, by the world itself from afar under one sun.
const GLOBE_WAIT = 60000;                            // ms its pictures may take to come
export async function globeOf(renderer, planet, side = 128) {
  const rand = dice(seedOf(`globe/${planet.seed}`));
  const camera = new THREE.PerspectiveCamera(29.4, 1, 0.1, 50);
  camera.position.set(0, 0, 4.1);
  const light = lightOf({ sun: new THREE.Vector3(-0.55, 0.42, 0.72).normalize(), sunColor: '#FFF8EE', centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 1, moons: 8 });
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25 - 0.5 * rand(), rand() * 6.28, (rand() - 0.5) * 0.7, 'ZXY'));
  const world = createLiving(light, { kind: planet.kind, hue: planet.hue, seed: planet.seed, radius: 1, turn, cities: 1 });
  const stage = new THREE.Scene();
  stage.add(world.mesh);
  const fine = side * 2;
  const target = new THREE.WebGLRenderTarget(fine, fine, { type: THREE.FloatType });
  const into = (work) => {
    const was = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0);
    const made = work();
    renderer.setClearAlpha(alpha);
    renderer.setRenderTarget(was);
    return made;
  };
  try {
    await into(() => renderer.compileAsync(stage, camera));
    world.load(renderer);
    for (const by = performance.now() + GLOBE_WAIT; !world.whole();) {
      if (performance.now() > by) throw new Error('its pictures did not come');
      await new Promise((ok) => { setTimeout(ok, 16); });
      world.tick(1, camera);
    }
    into(() => {
      renderer.clear();
      renderer.render(stage, camera);
    });
    const light4 = new Float32Array(fine * fine * 4);
    await renderer.readRenderTargetPixelsAsync(target, 0, 0, fine, fine, light4);
    // Four points to one, upright, out of the dimmer light a picture is drawn in (FRAGMENT's end).
    const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
    const pen = canvas.getContext('2d');
    const image = pen.createImageData(side, side);
    for (let y = 0; y < side; y += 1) {
      for (let x = 0; x < side; x += 1) {
        const from = ((side - 1 - y) * 2 * fine + x * 2) * 4;
        const sum = (c) => light4[from + c] + light4[from + 4 + c] + light4[from + fine * 4 + c] + light4[from + fine * 4 + 4 + c];
        const cover = sum(3) / 4;
        const to = (y * side + x) * 4;
        for (let c = 0; c < 3; c += 1) {
          const v = Math.min(1, Math.max(0, cover > 0 ? sum(c) / 4 / WINDOW_DIM / cover : 0));
          image.data[to + c] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
        }
        image.data[to + 3] = 255 * cover;
      }
    }
    pen.putImageData(image, 0, 0);
    return canvas;
  } finally {
    target.dispose();
    world.dispose();
    world.mesh.geometry.dispose();
    world.mesh.material.dispose();
  }
}

let blankPicture = null;
let blankStack = null;
const blank = () => (blankPicture ??= Object.assign(new THREE.DataTexture(new Uint8Array([20, 60, 110, 255]), 1, 1), { needsUpdate: true }));
const blanks = () => (blankStack ??= Object.assign(new THREE.DataArrayTexture(new Uint8Array(4 * 8), 1, 1, 8), { needsUpdate: true }));

// A world. `light` is lightOf()'s, `turn` how it is turned: a planet's first places lie along
// the plane the ship circles in. A `moon` can be moved and turned afterwards, by its mesh, and goes
// dark in its planet's shadow. Returns the mesh; load(renderer), once; tick(dt, camera), every frame.
export function createLiving(light, { kind, hue, seed, radius, turn, cities = 0, moons = 8, moon = false }) {
  const set = MADE_OF[kind];
  const { places } = SETS[set];
  const cells = layOut(seed, places.length);
  const looks = looksOf(kind, hue, seed);
  const gassy = set === 'jove';
  const belts = gassy ? Object.assign(new THREE.DataTexture(beltsOf(kind, hue, seed), 1, STRIP_LONG), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }) : null;
  const uniforms = {
    ...light,
    ...Object.fromEntries(['skinA', 'skinB', 'skinC', 'skinD', 'lieA', 'lieB', 'lieC', 'lieD'].map((name) => [name, { value: blank() }])),
    skins: { value: blanks() }, lies: { value: blanks() },
    held: { value: new THREE.Vector4(-1, -1, -1, -1) }, shown: { value: new THREE.Vector4(0, 0, 0, 0) },
    cells: { value: cells.map((cell) => new THREE.Vector3(cell.place, cell.flipX ? 1 : 0, cell.flipY ? 1 : 0)) },
    weather: { value: blank() }, weathered: { value: 0 }, drift: { value: looks.along * 2 }, upside: { value: looks.upside ? 1 : 0 }, cover: { value: looks.cover },
    leaf: { value: new THREE.Vector3(...looks.leaf) }, seaTint: { value: new THREE.Vector3(...looks.sea) }, leafTurn: { value: looks.turn },
    ramp: { value: looks.ramp.map((color) => new THREE.Vector3(...color)) }, hold: { value: looks.hold }, melt: { value: looks.melt }, cap: { value: looks.cap }, relief: { value: { coast: 1, mars: 0.8, bare: 0.26, icy: 0.8, jove: 0.75 }[set] }, moon: { value: moon ? 1 : 0 },
    scatter: { value: new THREE.Vector3(...looks.air) }, cloudTint: { value: new THREE.Vector3(...looks.clouds) },
    belts: { value: belts ?? blank() }, tear: { value: looks.tear }, bolts: { value: looks.bolts },
    cities: { value: cities }, radius: { value: radius }, seconds: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; varying mat3 vTurn; varying vec3 vMiddle; void main() { vAt = position; vMiddle = modelMatrix[3].xyz; vTurn = mat3(modelMatrix); vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vTurn = mat3(normalize(vTurn[0]), normalize(vTurn[1]), normalize(vTurn[2])); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    defines: set === 'coast' ? {} : gassy ? { MELTED: 1, GASSY: 1 } : { MELTED: 1 },
    fragmentShader: FRAGMENT(moons, kind === 'lava'),
    transparent: true, depthWrite: false, fog: false, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(AIR_TOP * 1.002, 128, 64), material);
  mesh.scale.setScalar(radius);
  mesh.quaternion.copy(turn);
  mesh.renderOrder = -1;
  // What is behind it is hidden by a plain ball a little within it.
  mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.998, 96, 48), new THREE.MeshBasicMaterial({ colorWrite: false, fog: false })));
  const slots = Array.from({ length: HELD }, () => ({ cell: -1, textures: null, ready: false }));
  const names = ['A', 'B', 'C', 'D'];
  let gone = false;
  let engine = null;
  const failed = (error) => console.error('FAILED: a living world is missing its ground or its weather.', error);

  // Lay the place of cell k in its slot, at full size, once its pictures have come.
  function hold(k) {
    const at = k % HELD;
    const slot = slots[at];
    if (slot.cell === k) return;
    slot.textures?.forEach((target) => target.dispose());
    Object.assign(slot, { cell: k, textures: null, ready: false });
    uniforms.held.value.setComponent(at, k);
    uniforms.shown.value.setComponent(at, 0);
    const name = places[cells[k].place];
    const wanted = () => !gone && slot.cell === k;
    Promise.all([read([name], WIDE, WIDE, STRIP), read([name + '-lie'], WIDE / 2, WIDE / 2, STRIP)]).then(([skin, lie]) => {
      if (!wanted()) return [...skin.strips, ...lie.strips].forEach(({ picture }) => picture.close());
      const targets = [sheet(WIDE, WIDE), sheet(WIDE / 2, WIDE / 2)];
      slot.textures = targets;                      // held from here, so letting the slot go lets them go
      pour(skin.strips, targets[0], () => { uniforms['skin' + names[at]].value = targets[0].texture; }, wanted);
      pour(lie.strips, targets[1], () => { uniforms['lie' + names[at]].value = targets[1].texture; slot.ready = true; }, wanted);
      return undefined;
    }).catch(failed);
  }

  const local = new THREE.Vector3();
  const back = new THREE.Quaternion();
  return {
    mesh,
    // Whether its ground and its weather have come, as far as it has any.
    whole: () => uniforms.skins.value !== blankStack && (looks.cover >= 2 || uniforms.weathered.value === 1),
    load(renderer) {
      if (engine || !PAGE) return;
      engine = renderer;
      smallCopies(set).then(([skins, lies]) => {
        uniforms.skins.value = skins;
        uniforms.lies.value = lies;
      }).catch(failed);
      if (looks.cover < 2) weatherOf().then((band) => { uniforms.weather.value = band; }).catch(failed);
    },
    tick(dt, camera) {
      uniforms.drift.value += dt * 0.00012;
      uniforms.seconds.value += dt;
      if (uniforms.weather.value !== blank()) uniforms.weathered.value = Math.min(1, uniforms.weathered.value + dt * 1.5);
      slots.forEach((slot, i) => { if (slot.ready) uniforms.shown.value.setComponent(i, Math.min(1, uniforms.shown.value.getComponent(i) + dt * 1.5)); });
      if (!engine) return;
      drip(engine);
      local.copy(camera.position).sub(mesh.position).applyQuaternion(back.copy(mesh.quaternion).invert());
      if (moon || local.length() > radius * 1.6) return;    // too far off for any place to need its full size
      const under = ((Math.atan2(-local.z, local.x) / (Math.PI * 2)) * ROUND + ROUND) % ROUND;
      const first = Math.floor(under);
      for (const step of [0, 1, -1, under - first > 0.5 ? 2 : -2]) hold((first + step + ROUND) % ROUND);
    },
    dispose() {
      gone = true;
      belts?.dispose();
      for (const slot of slots) slot.textures?.forEach((target) => target.dispose());
    },
  };
}
