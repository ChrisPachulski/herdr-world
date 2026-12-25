// The living worlds, seen from orbit: real ground under real weather. The ground is cut from
// satellite pictures and height maps of six places on Earth (living/NOTICE says whose), each a
// square 45 degrees across that ends in open sea, so any one lies beside any other, turned over
// or not. A world's seed says which lie where, how each is turned, its colours, its weather and
// how much of it there is: six places make as many worlds as there are seeds.
//
// The whole world is drawn in one pass on the shell of its air. Each line of sight is met with the
// clouds and the ground, lit, and then followed through the air, which scatters blue and stands
// thickest at the ground: so the horizon, the haze over far land and the colours of dusk all come
// of the one rule. The ship's own path runs down the middle of the band the places lie along, and
// only the places near it are held at full size.
import { THREE } from '../storyboard/rig.js';
import { LEVEL } from './graphics.js';
import { dice, seedOf } from './systems.js';
import { SHADE, lightOf } from './heavens.js';

export const PLACES = ['coral', 'isles', 'gulf', 'fjord', 'spine', 'arc'];
const ROUND = 8;                                    // places along the ship's path, once round the world
const BESIDE = 6;                                   // and round the world to either side of them
const HELD = 4;                                     // places held at full size: the one below, the ones on either side, and the one after
const SMALL = 512;                                  // pixels a side of the small copy of every place, always held
const WIDE = { low: 1024, medium: 2048, high: 3072, ultra: 4096 }[LEVEL];          // pixels a side of a place
const SKY_HIGH = { low: 1024, medium: 2048, high: 4096, ultra: 4096 }[LEVEL];      // and of the band of weather, four times as long
const AIR_STEPS = { low: 8, medium: 10, high: 14, ultra: 18 }[LEVEL];
const CLOUD_STEPS = { low: 3, medium: 5, high: 8, ultra: 10 }[LEVEL];
export const AIR_TOP = 1.025;                       // how far out the air reaches, in radii of the world
export const LOW_PATH = { far: 1.04, clear: 1.03, rate: 0.011 };   // how the ship goes round: close in, so the horizon lies nearly flat
const PAGE = typeof document !== 'undefined' && typeof document.createElementNS === 'function' && typeof createImageBitmap === 'function';

// Which place lies in each of a world's cells, and how it is turned over: the eight along the
// path first, then the six to one side of them, then the six to the other. No place lies beside
// itself along the path.
export function layOut(seed) {
  const rand = dice(seedOf(`living/${seed}`));
  const cells = [];
  for (const count of [ROUND, BESIDE, BESIDE]) {
    const row = [];
    for (let i = 0; i < count; i += 1) {
      const free = PLACES.map((_, k) => k).filter((k) => k !== row[i - 1]?.place && (i < count - 1 || k !== row[0].place));
      row.push({ place: free[Math.floor(rand() * free.length)], flipX: rand() < 0.5, flipY: rand() < 0.5 });
    }
    cells.push(...row);
  }
  return cells;
}

// What sets one living world apart from another, by its kind and seed.
export function looksOf(kind, hue, seed) {
  const rand = dice(seedOf(`living looks/${seed}`));
  const garden = kind === 'garden';
  const lean = rand();
  return {
    leaf: garden ? [0.85 + 0.5 * rand(), 0.95 + 0.2 * rand(), 0.75 + 0.5 * rand()] : [0.9 + 0.25 * rand(), 0.95 + 0.15 * rand(), 0.85 + 0.3 * rand()],
    sea: [0.6 + 0.8 * rand(), 0.8 + 0.4 * lean, 1.15 - 0.3 * lean],
    cover: (garden ? 0.42 : 0.38) + 0.2 * rand(),    // where the weather shows at all: more, clearer skies
    along: rand(), upside: rand() < 0.5,            // where in the band of weather it starts, and which way up
  };
}

const FRAGMENT = (moons) => `
precision highp int; precision highp sampler2DArray;
uniform sampler2D skinA; uniform sampler2D skinB; uniform sampler2D skinC; uniform sampler2D skinD;
uniform sampler2D lieA; uniform sampler2D lieB; uniform sampler2D lieC; uniform sampler2D lieD;
uniform sampler2DArray skins; uniform sampler2DArray lies;
uniform vec4 held; uniform vec4 shown;               // which cell of the path each full-sized place lies in, and how far it has come up
uniform vec3 cells[${ROUND + 2 * BESIDE}];           // place, and which way over
uniform sampler2D weather; uniform float weathered; uniform float drift; uniform float upside; uniform float cover;
uniform vec3 leaf; uniform vec3 seaTint; uniform vec3 airTint; uniform float cities; uniform float ready; uniform float radius;
varying vec3 vAt; varying vec3 vEye; varying mat3 vTurn;
${SHADE(moons)}
const float PI = 3.14159265; const float SPAN = 0.78539816;
const float HAZE = 0.0028;                           // how high the air thins to about a third, in radii
const vec3 SCATTER = vec3(6.0, 15.0, 38.0);          // how much of each colour it turns aside, a radius of it at the ground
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
  float shade = ringShade(vTurn * o * radius + centre) * moonsShade(vTurn * o * radius + centre);
  if (hit) {
    vec4 skin; vec4 lie; place(o, ox, oy, skin, lie);
    float land = smoothstep(0.06, 0.2, lie.x); float lamp = clamp((lie.x - 0.27) / 0.73, 0.0, 1.0);
    vec3 ground = pow(skin.rgb, vec3(2.2));
    ground *= mix(seaTint, leaf * 1.08, land);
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
    vec2 g = (lie.zy - 0.5) * 2.0; g = sign(g) * g * g * 2.1;
    float steep = min(length(g) * 3.0, 1.0);
    vec3 n = normalize(o - land * (east * g.x + north * g.y) - land * (0.02 + 0.09 * steep) * slope);
    ground *= 1.0 + grain * mix(0.03, 0.13, land);
    float up = dot(o, s); float clear;
    float road = sunward(o, s, clear);
    vec3 sunlight = light * exp(-SCATTER * road) * clear * shade;
    // The clouds' shadow, thrown as far as they stand high and the sun stands low.
    vec3 above = normalize(o + (s - o * up) * 0.0013 / max(up, 0.12));
    float lod = max(log2(foot * ${(SKY_HIGH / 0.785398).toFixed(1)}), 0.0);
    float veil = cloudAt(above, lod + 0.7);
    float direct = max(dot(n, s), 0.0) * (1.0 - 0.9 * min(veil * 1.5, 1.0));
    vec3 dome = light * vec3(0.055, 0.085, 0.13) * smoothstep(-0.12, 0.35, up) * shade;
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
    solid = 1.0;
  }
  // The clouds: a thin layer with a height of its own, met step by step from above.
  {
    float high = 1.0015; float low = 1.0009;
    float dh = b * b - c + high * high; float dl = b * b - c + low * low;
    if (dh > 0.0 && b < 0.0 && weathered > 0.0) {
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
        vec3 lit = sunlight * smoothstep(-0.05, 0.45, up) * lift * (0.55 + 0.45 * hgt) * 0.86 + light * vec3(0.12, 0.155, 0.21) * smoothstep(-0.12, 0.4, up) * shade + vec3(0.004, 0.005, 0.009);
        sum += open * take * lit; open *= 1.0 - take;
        if (open < 0.02) break;
      }
      col = col * open + sum; solid = max(solid, 1.0 - open);
    }
  }
  // The air, from its top to whatever stops the eye, its samples gathered where it is thickest.
  float mid = hit ? tg : -b;
  float mu = dot(rd, s); float phase = 0.1875 * (1.0 + mu * mu) + 0.05 * pow(max(mu, 0.0), 12.0);
  vec3 thick = vec3(0.0); vec3 glow = vec3(0.0);
  float fine = hash(vec3(gl_FragCoord.yx, 9.0)) - 0.5;
  float from = -1.0; float to = hit ? 0.0 : 1.0; float dk = (to - from) / float(${AIR_STEPS});
  for (int i = 0; i < ${AIR_STEPS}; i++) {
    float k = from + dk * (float(i) + 0.5 + 0.35 * fine);
    float reach = k < 0.0 ? mid - t0 : t1 - mid;
    float t = mid + sign(k) * k * k * reach; float dt = 2.0 * abs(k) * reach * dk;
    vec3 p = ro + rd * t; float h = max(length(p) - 1.0, 0.0);
    vec3 dens = SCATTER * airTint * exp(-h / HAZE) * dt;
    thick += 0.5 * dens;
    float clear; float road = sunward(p, s, clear);
    glow += exp(-thick - SCATTER * airTint * road) * dens * clear + exp(-thick) * dens * vec3(0.10, 0.09, 0.07) * smoothstep(-0.2, 0.3, dot(p, s));
    thick += 0.5 * dens;
  }
  vec3 through = exp(-thick);
  col = col * through + glow * phase * light * shade;
  float hides = hit ? 1.0 : clamp(1.0 - dot(through, vec3(0.3333)) * (1.0 - solid), 0.0, 1.0);
  col = film(col) + (hash(vec3(gl_FragCoord.xy, 5.0)) - 0.5) / 255.0;
  col = mix(pow(max(col, 0.0) * 0.9478672986 + 0.0521327014, vec3(2.4)), col * 0.0773993808, vec3(lessThanEqual(col, vec3(0.04045))));
  if (linearToOutputTexel(vec4(0.5)).r < 0.51) col *= 0.62;            // drawn for a ship's window, whose own picture brightens it again
  gl_FragColor = vec4(col, hides);
  #include <colorspace_fragment>
}`;

const file = (name) => new URL('./living/' + name + '.webp', import.meta.url).href;
const pictures = new Map();                          // every picture asked for, by name and size, while a world wants it
async function pictureOf(name, wide, high = wide) {
  const answer = await fetch(file(name));
  if (!answer.ok) throw new Error(`${name}.webp did not come (${answer.status})`);
  return createImageBitmap(await answer.blob(), { resizeWidth: wide, resizeHeight: high, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}
const asked = (name, wide, high) => {
  const key = `${name}/${wide}`;
  if (!pictures.has(key)) pictures.set(key, pictureOf(name, wide, high).catch((error) => { pictures.delete(key); throw error; }));
  return pictures.get(key);
};
const plain = (texture) => Object.assign(texture, { colorSpace: THREE.NoColorSpace, flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 16 });

// The small copies of every place, as two stacks of pictures: read once and kept.
let small = null;
function smallCopies() {
  small ??= (async () => {
    const stacks = [];
    for (const tail of ['', '-lie']) {
      const all = new Uint8Array(SMALL * SMALL * 4 * PLACES.length);
      const canvas = Object.assign(document.createElement('canvas'), { width: SMALL, height: SMALL });
      const g = canvas.getContext('2d', { willReadFrequently: true });
      for (const [i, name] of PLACES.entries()) {
        const picture = await pictureOf(name + tail, SMALL);
        g.drawImage(picture, 0, 0);
        picture.close();
        all.set(g.getImageData(0, 0, SMALL, SMALL).data, i * SMALL * SMALL * 4);
      }
      const stack = plain(new THREE.DataArrayTexture(all, SMALL, SMALL, PLACES.length));
      stack.needsUpdate = true;
      stacks.push(stack);
    }
    return stacks;
  })();
  return small;
}

// Pictures as big as these stop the page when they go to the graphics card whole, so they go a
// strip at a time, one a frame. pour() queues one or more pictures, side by side, into `target`;
// drip() sends the next strip.
const STRIP = 512;
const pours = [];
async function pour(pictures, target, done, wanted) {
  const strips = [];
  let across = 0;
  for (const picture of pictures) {
    for (let x = 0; x < picture.width; x += STRIP) strips.push({ x: across + x, picture: await createImageBitmap(picture, x, 0, Math.min(STRIP, picture.width - x), picture.height, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) });
    across += picture.width;
  }
  pours.push({ strips, target, done, wanted, begun: false });
}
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

// Fetch what every living world needs, and have the driver build what draws them, while the ship
// is still on its way.
let built = null;
export function warmLiving(renderer) {
  if (!PAGE) return Promise.resolve();
  if (!built) {
    const light = lightOf({ sun: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 1, moons: 8 });
    built = new THREE.Scene();                       // kept, so what was built for it is kept
    built.add(createLiving(light, { kind: 'ocean', hue: 200, seed: 'warm', radius: 1, turn: new THREE.Quaternion() }).mesh);
    renderer.compileAsync(built, new THREE.PerspectiveCamera()).catch((error) => console.error('FAILED: the living worlds did not compile.', error));
  }
  return Promise.all([smallCopies(), asked('weather-0', SKY_HIGH * 2, SKY_HIGH), asked('weather-1', SKY_HIGH * 2, SKY_HIGH)]).catch((error) => console.error('FAILED: the living worlds did not load.', error));
}

let blankPicture = null;
let blankStack = null;
const blank = () => (blankPicture ??= Object.assign(new THREE.DataTexture(new Uint8Array([20, 60, 110, 255]), 1, 1), { needsUpdate: true }));
const blanks = () => (blankStack ??= Object.assign(new THREE.DataArrayTexture(new Uint8Array(PLACES.length * 4), 1, 1, PLACES.length), { needsUpdate: true }));

// A living world. `light` is lightOf()'s, `turn` the plane the ship circles in, as a rotation.
// Returns the mesh; load(renderer), once; and tick(dt, camera), every frame.
export function createLiving(light, { kind, hue, seed, radius, turn, cities = 1, moons = 8 }) {
  const cells = layOut(seed);
  const looks = looksOf(kind, hue, seed);
  const uniforms = {
    ...light,
    ...Object.fromEntries(['skinA', 'skinB', 'skinC', 'skinD', 'lieA', 'lieB', 'lieC', 'lieD'].map((name) => [name, { value: blank() }])),
    skins: { value: blanks() }, lies: { value: blanks() },
    held: { value: new THREE.Vector4(-1, -1, -1, -1) }, shown: { value: new THREE.Vector4(0, 0, 0, 0) },
    cells: { value: cells.map((cell) => new THREE.Vector3(cell.place, cell.flipX ? 1 : 0, cell.flipY ? 1 : 0)) },
    weather: { value: blank() }, weathered: { value: 0 }, drift: { value: looks.along * 2 }, upside: { value: looks.upside ? 1 : 0 }, cover: { value: looks.cover },
    leaf: { value: new THREE.Vector3(...looks.leaf) }, seaTint: { value: new THREE.Vector3(...looks.sea) }, airTint: { value: new THREE.Vector3(1, 1, 1) },
    cities: { value: cities }, ready: { value: 0 }, radius: { value: radius },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; varying mat3 vTurn; void main() { vAt = position; vTurn = mat3(modelMatrix); vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vTurn = mat3(normalize(vTurn[0]), normalize(vTurn[1]), normalize(vTurn[2])); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FRAGMENT(moons),
    transparent: true, depthWrite: false, fog: false, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(AIR_TOP * 1.002, 128, 64), material);
  mesh.scale.setScalar(radius);
  mesh.quaternion.copy(turn);
  mesh.renderOrder = -1;
  const slots = Array.from({ length: HELD }, () => ({ cell: -1, textures: null }));
  const names = ['A', 'B', 'C', 'D'];
  let gone = false;
  let sky = null;
  let engine = null;
  const failed = (error) => console.error('FAILED: a living world is missing its ground or its weather.', error);

  // Lay the place of cell k in its slot, at full size, once its pictures have come.
  function hold(k) {
    const at = k % HELD;
    const slot = slots[at];
    if (slot.cell === k) return;
    slot.textures?.forEach((target) => target.dispose());
    Object.assign(slot, { cell: k, textures: null });
    uniforms.held.value.setComponent(at, k);
    uniforms.shown.value.setComponent(at, 0);
    const name = PLACES[cells[k].place];
    Promise.all([pictureOf(name, WIDE), pictureOf(name + '-lie', WIDE / 2)]).then((both) => {
      if (gone || slot.cell !== k) return both.forEach((picture) => picture.close());
      const wanted = () => !gone && slot.cell === k;
      const targets = [sheet(WIDE, WIDE), sheet(WIDE / 2, WIDE / 2)];
      return both.reduce((before, picture, i) => before.then(() => pour([picture], targets[i], () => {
        if (i === 0) return;
        slot.textures = targets;
        uniforms['skin' + names[at]].value = targets[0].texture;
        uniforms['lie' + names[at]].value = targets[1].texture;
      }, () => wanted() || (targets.forEach((target) => target.dispose()), false))).then(() => picture.close()), Promise.resolve());
    }).catch(failed);
  }

  const local = new THREE.Vector3();
  const back = turn.clone().invert();
  return {
    mesh,
    load(renderer) {
      if (engine || !PAGE) return;
      engine = renderer;
      smallCopies().then(([skins, lies]) => {
        uniforms.skins.value = skins;
        uniforms.lies.value = lies;
        uniforms.ready.value = 1;
      }).catch(failed);
      Promise.all([asked('weather-0', SKY_HIGH * 2, SKY_HIGH), asked('weather-1', SKY_HIGH * 2, SKY_HIGH)]).then((halves) => {
        if (gone) return;
        sky = sheet(SKY_HIGH * 4, SKY_HIGH, THREE.RedFormat);
        sky.texture.wrapS = THREE.RepeatWrapping;
        sky.texture.wrapT = THREE.MirroredRepeatWrapping;
        pour(halves, sky, () => { uniforms.weather.value = sky.texture; }, () => !gone).catch(failed);
      }).catch(failed);
    },
    tick(dt, camera) {
      uniforms.drift.value += dt * 0.00012;
      if (sky && uniforms.weather.value === sky.texture) uniforms.weathered.value = Math.min(1, uniforms.weathered.value + dt * 1.5);
      slots.forEach((slot, i) => { if (slot.textures) uniforms.shown.value.setComponent(i, Math.min(1, uniforms.shown.value.getComponent(i) + dt * 1.5)); });
      if (!engine) return;
      drip(engine);
      local.copy(camera.position).applyQuaternion(back);
      if (local.length() > radius * 1.6) return;    // too far off for any place to need its full size
      const under = ((Math.atan2(-local.z, local.x) / (Math.PI * 2)) * ROUND + ROUND) % ROUND;
      const first = Math.floor(under);
      for (const step of [0, 1, -1, under - first > 0.5 ? 2 : -2]) hold((first + step + ROUND) % ROUND);
    },
    dispose() {
      gone = true;
      for (const slot of slots) slot.textures?.forEach((target) => target.dispose());
      sky?.dispose();
    },
  };
}
