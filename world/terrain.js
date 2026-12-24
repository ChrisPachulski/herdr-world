// The solid worlds' ground, seen from orbit. Each world is drawn once, as the ship arrives, into
// two cubes: `skin`, its colours (their square root, so eight bits hold the dark ones) with, in
// alpha, how much of the point is water, or on a lava world how hot it is; and `lie`, the way its
// ground faces (a unit vector in its own frame) with its height in alpha. worldMaterial() lights
// them and works in finer ground still where the ship is near enough to see it.
//
// heavens.js draws everything else out there: skies, suns, gas worlds, clouds, air and rings.
import { THREE } from '../storyboard/rig.js';
import { dice } from './systems.js';
import { BODY_VERTEX, SHADE, DAYLIGHT } from './heavens.js';

const KINDS = ['ocean', 'garden', 'desert', 'rocky', 'ice', 'lava'];
export const solid = (kind) => KINDS.includes(kind);

// Noise that runs smoothly each way, about -1 to 1, and its sums: `fb` rolling, `ridge` drawn up
// into crests that branch, both turned a little at every step so no grain of the lattice shows.
const GRADIENT = `
uniform highp sampler3D chance;
vec3 hash3(vec3 p) { return texelFetch(chance, ivec3(p) & 31, 0).xyz * 2.0 - 1.0; }
float gn(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return 1.25 * mix(mix(mix(dot(hash3(i), f), dot(hash3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
                 mix(dot(hash3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(hash3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
             mix(mix(dot(hash3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(hash3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
                 mix(dot(hash3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(hash3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
}
const mat3 TURN = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
uniform int most;                                    // more than any sum asks for: a count the driver cannot know, so it keeps the loops as loops and compiles in a fraction of the time
float fb(vec3 p, int n) { float a = 0.5; float s = 0.0; int top = min(n, most); for (int i = 0; i < top; i++) { s += a * gn(p); p = TURN * p * 2.03 + 7.7; a *= 0.5; } return s; }
float ridge(vec3 p, int n) {
  float a = 0.5; float s = 0.0; float w = 1.0; int top = min(n, most);
  for (int i = 0; i < top; i++) { float k = 1.0 - abs(gn(p)); k *= k * w; s += a * k; w = clamp(k * 1.6, 0.0, 1.0); p = TURN * p * 2.07 + 3.1; a *= 0.5; }
  return s;
}
vec3 warp(vec3 p, int n) { return vec3(fb(p + 1.7, n), fb(p + 9.2, n), fb(p + 17.3, n)); }
`;

// What each kind of world is made of: `lay(d)` gives the height at the direction d and leaves
// what it learned on the way in globals, for `dye(d, h)` to colour it by.
const MAKE = {
  living: `
float shore; float peak;
float lay(vec3 d) {
  vec3 p = d * 1.35 + seed;
  p += 0.55 * warp(p * 0.9, 4);
  shore = fb(p, 10) + 0.05 * fb(d * 21.0 + seed, 6) - sea;
  float inland = smoothstep(0.0, 0.16, shore);
  peak = ridge(d * 7.0 + seed + 0.3 * warp(d * 3.0 + seed, 3), 8) * smoothstep(-0.25, 0.2, fb(d * 2.6 + seed + 4.0, 4)) * inland;
  float hills = 0.2 * ridge(d * 34.0 + seed, 6) * inland;
  return shore > 0.0 ? 0.02 + 0.12 * inland + 0.75 * peak + hills : 0.0;
}
vec4 dye(vec3 d, float h) {
  float lat = abs(d.y + 0.08 * fb(d * 5.0 + seed, 5));
  float wet = 0.7 + 1.3 * fb(d * 3.1 + seed + 20.0, 7) - 0.28 * smoothstep(0.2, 0.05, abs(lat - 0.4));
  float mottle = fb(d * 90.0 + seed, 6);
  float patchy = fb(d * 24.0 + seed + 3.0, 6);
  // The sea: near black where it is deep, turquoise over the shelves, with banks and reefs in it.
  float shelf = exp(min(shore, 0.0) * (26.0 + 14.0 * patchy)) * (0.75 + 0.6 * patchy);
  vec3 water = mix(deep, shoal, clamp(shelf, 0.0, 1.0)) * (1.0 + 0.25 * fb(d * 9.0 + seed, 5));
  // The land: forest where it is wet, grass, then bare dry ground; rock and snow with height.
  vec3 land = mix(dry, grass, smoothstep(0.22, 0.52, wet + 0.3 * patchy));
  land = mix(land, forest, smoothstep(0.42, 0.72, wet + 0.45 * patchy + 0.25 * mottle));
  land = mix(land, mix(dry, grass, 0.4), 0.55 * smoothstep(0.02, 0.3, fb(d * 13.0 + seed + 40.0, 7)));     // clearings and steppe
  land *= 1.0 + 0.6 * mottle + 0.45 * patchy;
  land = mix(land, dry * 1.25, 0.8 * smoothstep(0.012, 0.0, shore) );
  land = mix(land, vec3(0.20, 0.17, 0.145) * (1.0 + 0.6 * mottle), smoothstep(0.24, 0.44, peak + 0.1 * patchy));
  float snow = smoothstep(0.42, 0.52, peak + 0.35 * smoothstep(0.5, 0.95, lat) + 0.12 * patchy);
  snow = max(snow, smoothstep(0.86, 0.9, lat + 0.06 * patchy));
  land = mix(land, vec3(0.80, 0.85, 0.90), snow);
  float isLand = smoothstep(-0.0015, 0.0015, shore);
  float floe = smoothstep(0.9, 0.93, lat + 0.09 * patchy);
  vec3 c = mix(mix(water, vec3(0.78, 0.85, 0.9), floe), land, isLand);
  return vec4(c, (1.0 - isLand) * (1.0 - floe));
}`,
  desert: `
float mesa; float rift; float sand;
float lay(vec3 d) {
  vec3 p = d * 1.9 + seed + 0.4 * warp(d * 1.4 + seed, 4);
  float broad = fb(p, 9);
  float step1 = broad * 7.0 + 0.5 * fb(d * 16.0 + seed, 5);
  mesa = (floor(step1) + smoothstep(0.35, 0.65, fract(step1))) / 7.0;      // tablelands with sharp scarps
  float r = 1.0 - abs(gn(d * 2.4 + seed + 0.5 * warp(d * 5.0 + seed, 6)));
  rift = smoothstep(0.955, 0.995, r) * smoothstep(-0.05, 0.2, fb(d * 1.7 + seed + 8.0, 3));   // a few great canyons
  sand = smoothstep(0.02, 0.2, fb(d * 2.7 + seed + 30.0, 5));
  float dunes = pow(0.5 + 0.5 * sin(dot(d, vec3(0.5, 1.0, 0.3)) * 420.0 + 16.0 * fb(d * 11.0 + seed, 4)), 2.0);
  return 0.45 + 0.42 * mesa + 0.16 * ridge(d * 22.0 + seed, 7) * (1.0 - sand) - 0.3 * rift + 0.016 * dunes * sand;
}
vec4 dye(vec3 d, float h) {
  float grain = fb(d * 80.0 + seed, 6);
  float blow = fb(vec3(d.x * 5.0, d.y * 26.0, d.z * 5.0) + seed + 0.8 * warp(d * 4.0 + seed, 4), 7);   // dust drawn out by the wind
  float beds = 0.5 + 0.5 * sin(h * 95.0 + 5.0 * fb(d * 13.0 + seed, 4));
  vec3 c = mix(dry, grass, smoothstep(-0.25, 0.3, mesa + 0.5 * blow));
  c = mix(c, deep, 0.75 * smoothstep(0.1, 0.34, fb(d * 2.2 + seed + 50.0, 8) + 0.3 * blow));   // dark old lava plains
  c = mix(c, c * (0.7 + 0.5 * beds), 0.55 * (1.0 - sand));
  c = mix(c, shoal, 0.5 * sand + 0.35 * smoothstep(0.1, 0.35, blow));
  c *= 1.0 + 0.4 * grain + 0.35 * blow;
  c = mix(c, deep * 0.6, 0.65 * rift);
  float pole = smoothstep(0.9, 0.94, abs(d.y) + 0.07 * blow);
  return vec4(mix(c, vec3(0.82, 0.78, 0.74), pole), 0.0);
}`,
  rocky: `
float young; float mare;
// Craters of one size: bowls with raised rims, some with a peak, the freshest ringed by bright dust.
float pock(vec3 p, float odds, inout float dust) {
  vec3 i = floor(p); vec3 f = fract(p); float h = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 a = hash3(i + g); vec3 b = hash3(i + g + 41.0);
    if (b.x * 0.5 + 0.5 > odds) continue;
    float r = 0.12 + 0.3 * pow(b.y * 0.5 + 0.5, 2.0);
    vec3 q = f - g - 0.5 - 0.42 * a;
    float k = length(q) / r;
    if (k > 3.0) continue;
    float worn = 0.35 + 0.65 * (b.z * 0.5 + 0.5);
    float bowl = k < 1.0 ? (k * k - 1.0) * 0.8 + 0.25 : 0.25 * exp(-(k - 1.0) * 4.5);
    h += r * worn * (bowl + 0.22 * exp(-k * k * 22.0));
    if (worn > 0.88) dust += exp(-max(k - 0.8, 0.0) * 1.6) * smoothstep(-0.5, 0.4, gn(normalize(q) * 5.0 + a * 9.0));
  }
  return h;
}
float lay(vec3 d) {
  vec3 p = d + 0.012 * warp(d * 12.0 + seed, 3);
  young = 0.0; float none = 0.0;
  mare = smoothstep(0.02, 0.14, fb(d * 1.5 + seed + 0.4 * warp(d * 2.0 + seed, 4), 7));
  float h = 0.34 * pock(p * 3.1 + seed, 0.35, young) + 0.17 * pock(p * 7.3 + seed, 0.4, young);
  h += 0.085 * pock(p * 17.0 + seed, 0.42, young) * (1.0 - 0.5 * mare) + 0.036 * pock(p * 41.0 + seed, 0.42, none) + 0.016 * pock(p * 96.0 + seed, 0.42, none);
  return 0.55 + 4.2 * h + (0.09 * ridge(d * 6.0 + seed, 8) + 0.025 * ridge(d * 40.0 + seed, 5)) * (1.0 - 0.85 * mare) - 0.06 * mare;
}
vec4 dye(vec3 d, float h) {
  float grain = fb(d * 70.0 + seed, 6);
  vec3 c = mix(dry, grass, smoothstep(-0.2, 0.25, fb(d * 4.0 + seed + 12.0, 7)));
  c = mix(c, deep, 0.8 * mare);
  c *= 0.72 + 0.56 * smoothstep(0.25, 0.85, h);       // dust gone from the rims, gathered dark in the bowls
  c *= 1.0 + 0.45 * grain + 0.35 * fb(d * 14.0 + seed, 6);
  return vec4(mix(c, shoal, clamp(young, 0.0, 1.0) * 0.55), 0.0);
}`,
  ice: `
float crack; float veil;
float seam(vec3 p, float wide) { return 1.0 - smoothstep(0.0, wide, abs(gn(p))); }
float lay(vec3 d) {
  vec3 w = 0.3 * warp(d * 3.0 + seed, 6) + 0.07 * warp(d * 17.0 + seed, 5);
  crack = seam(d * 2.6 + w + seed, 0.009) + 0.8 * seam(d * 7.1 + w * 2.2 + seed + 5.0, 0.014) * smoothstep(-0.1, 0.2, fb(d * 2.0 + seed, 3)) + 0.6 * seam(d * 19.0 + w * 5.0 + seed + 9.0, 0.028) * smoothstep(0.0, 0.25, fb(d * 3.0 + seed + 2.0, 3));
  crack = min(crack, 1.0);
  veil = fb(d * 2.2 + seed + 0.6 * warp(d * 1.8 + seed, 4), 9);
  return 0.5 + 0.22 * ridge(d * 9.0 + seed, 8) * smoothstep(-0.15, 0.25, veil) + 0.06 * ridge(d * 46.0 + seed, 5) - 0.16 * crack;
}
vec4 dye(vec3 d, float h) {
  float grain = fb(d * 75.0 + seed, 6);
  vec3 c = mix(shoal, dry, smoothstep(-0.2, 0.22, veil));
  c = mix(c, grass, 0.7 * smoothstep(0.08, 0.3, fb(d * 5.0 + seed + 14.0, 7)));   // old blue ice swept bare
  c *= 1.0 + 0.16 * grain;
  return vec4(mix(c, deep, 0.85 * crack), 0.0);
}`,
  lava: `
float heat; float slag;
float lay(vec3 d) {
  vec3 p = d * 2.3 + seed + 0.5 * warp(d * 2.0 + seed, 5);
  float n = fb(p, 10);
  slag = fb(d * 3.4 + seed + 11.0, 8);
  float open = smoothstep(-0.32, 0.04, fb(d * 3.1 + seed + 23.0, 5) + 0.35 * slag);
  // Molten rivers run along the shores of the crust's plates, wider where the plates are parting.
  float wide = 0.0035 + 0.012 * open * smoothstep(0.0, 0.3, fb(d * 9.0 + seed, 4));
  float river = 1.0 - smoothstep(wide * 0.35, wide, abs(n - 0.02));
  float m = fb(d * 6.5 + seed + 3.0 + 0.6 * warp(d * 5.0 + seed, 5), 9);
  river = max(river, 0.85 * open * (1.0 - smoothstep(wide * 0.2, wide * 0.7, abs(n - 0.13))));
  river = max(river, 0.9 * open * (1.0 - smoothstep(0.004, 0.016, abs(m - 0.03))));
  river = max(river, 0.6 * open * (1.0 - smoothstep(0.003, 0.014, abs(m + 0.1))));
  river = max(river, 0.7 * (1.0 - smoothstep(0.0, 0.012, abs(gn(d * 11.0 + seed + 1.2 * warp(d * 6.0 + seed, 5))))) * smoothstep(0.05, 0.3, open * slag * 3.0));
  float pool = smoothstep(0.31, 0.325, m + 0.06 * fb(d * 40.0 + seed, 5)) * open;
  heat = clamp(max(river * (0.35 + 0.65 * open), pool * (0.75 + 0.5 * fb(d * 30.0 + seed, 5))), 0.0, 1.0);
  float glow = exp(-abs(n - 0.02) * 26.0) * open;
  heat = max(heat, 0.2 * glow);                       // the ground beside them still red
  return 0.45 + 0.3 * ridge(d * 8.0 + seed, 8) * smoothstep(-0.1, 0.3, slag) + 0.1 * ridge(d * 38.0 + seed, 6) - 0.2 * smoothstep(0.3, 1.0, heat);
}
vec4 dye(vec3 d, float h) {
  float grain = fb(d * 60.0 + seed, 6);
  vec3 c = mix(grass, dry, smoothstep(-0.25, 0.2, slag));
  c = mix(c, deep, smoothstep(-0.12, 0.2, fb(d * 6.0 + seed + 31.0, 8)));   // cold black crust
  return vec4(c * (1.0 + 0.5 * grain), heat);
}`,
};
const MAKER = { ocean: 'living', garden: 'living', desert: 'desert', rocky: 'rocky', ice: 'ice', lava: 'lava' };

const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);

// The colours a world is laid out in, by its kind and hue, and how high its seas stand.
function palette(kind, hue) {
  if (kind === 'ocean') return { deep: hsl(hue * 0.35 + 137, 0.78, 0.13), shoal: hsl(hue * 0.4 + 98, 0.7, 0.3), forest: hsl(140, 0.5, 0.11), grass: hsl(112, 0.34, 0.2), dry: hsl(38, 0.34, 0.36), sea: 0.24 };
  if (kind === 'garden') return { deep: hsl(210, 0.78, 0.1), shoal: hsl(180, 0.6, 0.28), forest: hsl(hue * 0.5 + 72, 0.5, 0.1), grass: hsl(hue * 0.5 + 46, 0.4, 0.2), dry: hsl(38, 0.36, 0.36), sea: 0.05 };
  if (kind === 'desert') return { deep: hsl(hue * 0.6 + 4, 0.4, 0.13), shoal: hsl(hue * 0.6 + 18, 0.52, 0.54), forest: hsl(hue, 0.4, 0.3), grass: hsl(hue * 0.6 + 12, 0.6, 0.35), dry: hsl(hue * 0.6 + 6, 0.62, 0.25), sea: 0 };
  if (kind === 'ice') return { deep: hsl(hue * 0.2 + 168, 0.6, 0.24), shoal: hsl(hue * 0.2 + 166, 0.3, 0.6), forest: hsl(200, 0.3, 0.6), grass: hsl(hue * 0.2 + 164, 0.5, 0.42), dry: hsl(208, 0.18, 0.84), sea: 0 };
  if (kind === 'lava') return { deep: hsl(8, 0.35, 0.04), shoal: hsl(20, 0.8, 0.5), forest: hsl(10, 0.4, 0.1), grass: hsl(hue * 0.1, 0.8, 0.09), dry: hsl(hue * 0.1 + 2, 0.72, 0.15), sea: 0 };
  return { deep: hsl(hue, 0.07, 0.12), shoal: hsl(hue + 10, 0.06, 0.6), forest: hsl(hue, 0.08, 0.2), grass: hsl(hue + 14, 0.09, 0.34), dry: hsl(hue - 10, 0.1, 0.25), sea: 0 };
}

// How steep a kind's ground is lit: what its height is worth, in radii of the world.
const STEEP = { ocean: 0.026, garden: 0.026, desert: 0.035, rocky: 0.2, ice: 0.022, lava: 0.022 };

// The chance the noise is made of: a block of random directions, 32 a side.
let block = null;
function chances() {
  if (block) return block;
  const rand = dice(7);
  block = new THREE.Data3DTexture(Uint8Array.from({ length: 32 ** 3 * 4 }, () => Math.floor(rand() * 256)), 32, 32, 32);
  block.needsUpdate = true;
  return block;
}

// What draws a kind of world, kept once made: two shaders that take the driver a second or two to
// build, so warmGround() can have it done while the ship is still on its way.
const BAKERS = new Map();
function bakerOf(kind) {
  const made = MAKER[kind];
  if (BAKERS.has(made)) return BAKERS.get(made);
  const uniforms = {
    chance: { value: chances() },
    most: { value: 16 },
    seed: { value: new THREE.Vector3() },
    sea: { value: 0 },
    steep: { value: 0 },
    reach: { value: 0 },                             // how far apart the ground is felt for its slope: about a pixel of the cube
    ...Object.fromEntries(['deep', 'shoal', 'forest', 'grass', 'dry'].map((name) => [name, { value: new THREE.Color() }])),
  };
  const draw = (last) => new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
precision highp int;
uniform vec3 seed; uniform float sea; uniform float steep; uniform float reach; uniform vec3 deep; uniform vec3 shoal; uniform vec3 forest; uniform vec3 grass; uniform vec3 dry; varying vec3 vDir;
${GRADIENT}
${MAKE[made]}
void main() {
  vec3 d = normalize(vDir);
  ${last}
}`,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  const room = new THREE.Scene();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32));
  room.add(ball);
  const skin = draw('float h = lay(d); vec4 c = dye(d, h); gl_FragColor = vec4(sqrt(clamp(c.rgb, 0.0, 1.0)), c.a);');
  const lie = draw(`
  vec3 a = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(d, a);
  vec3 h = vec3(0.0);
  for (int i = 0; i < 3; i++) h[i] = lay(normalize(d + (i == 1 ? reach * a : i == 2 ? reach * b : vec3(0.0))));   // in a loop: written out three times it takes the driver seconds to build
  vec3 n = normalize(d - steep * ((h.y - h.x) * a + (h.z - h.x) * b) / reach);
  gl_FragColor = vec4(n * 0.5 + 0.5, clamp(h.x, 0.0, 1.0));`);
  const baker = { uniforms, room, ball, skin, lie, ready: false, asked: false };
  BAKERS.set(made, baker);
  return baker;
}

// Have the driver build what draws a kind of world, off to the side. True once it is done.
export function warmGround(renderer, kind) {
  if (!solid(kind)) return true;
  const baker = bakerOf(kind);
  if (baker.asked) return baker.ready;
  baker.asked = true;
  const target = new THREE.WebGLCubeRenderTarget(4);
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);                  // a shader is built for where it draws: a cube, not the screen
  const waits = [baker.skin, baker.lie].map((material) => {
    baker.ball.material = material;
    return renderer.compileAsync(baker.room, new THREE.PerspectiveCamera());
  });
  renderer.setRenderTarget(was);
  Promise.all(waits).catch((error) => console.error('FAILED: a world did not compile.', error)).finally(() => {
    target.dispose();
    baker.ready = true;
  });
  return false;
}

// Draw a world's two cubes, `size` pixels a side of each face. `seed` is any number; the same one
// gives the same world. Returns { skin, lie, dispose }.
export function bakeGround(renderer, { kind, hue, seed }, size = 1536) {
  const { uniforms, room, ball, ...materials } = bakerOf(kind);
  const colours = palette(kind, hue);
  uniforms.seed.value.set(seed % 17, (seed * 1.7) % 23, (seed * 2.3) % 19);
  uniforms.sea.value = colours.sea;
  uniforms.steep.value = STEEP[kind] ?? 0.015;
  uniforms.reach.value = 1.6 / size;
  for (const name of ['deep', 'shoal', 'forest', 'grass', 'dry']) uniforms[name].value.copy(colours[name]);
  const draw = (material) => {
    ball.material = material;
    const target = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    new THREE.CubeCamera(0.1, 100, target).update(renderer, room);
    return target;
  };
  const skin = draw(materials.skin);
  const lie = draw(materials.lie);
  return { skin: skin.texture, lie: lie.texture, dispose() { skin.dispose(); lie.dispose(); } };
}

// A solid world under its suns: its two cubes lit, finer ground worked in as the eye comes near,
// seas that catch the sun, the clouds' shadow, its towns by night, and the haze of its own air
// lying over everything toward the horizon. `air` is that air's colour, `thick` how much of it.
export function worldMaterial(light, { air, thick = 0.5, cities = 0, molten = 0, grainy = 1, moon = false, moons = 2 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      skin: { value: null },
      lie: { value: null },
      air: { value: new THREE.Color(air) },
      thick: { value: thick },
      cities: { value: cities },
      molten: { value: molten },
      grainy: { value: grainy },
      overhead: { value: null },                     // the clouds standing over it (bakeWeather), whose shadow it takes
      overcast: { value: 0 },                        // 1 when it has them
      drift: { value: 0 },                           // how far they have turned past the ground, radians
      streets: { value: null },                      // its towns' lights (towns.js bakeTowns)
      charted: { value: 0 },                         // 1 when it has them
      seconds: { value: 0 },
    },
    vertexShader: `
uniform vec3 sun; varying vec3 vSun; varying mat3 vTurn;
${BODY_VERTEX.replace('void main() {', `void main() {
  vTurn = mat3(modelMatrix);
  vSun = transpose(mat3(modelMatrix)) * sun;`)}`,
    fragmentShader: `
uniform samplerCube skin; uniform samplerCube lie; uniform vec3 air; uniform float thick; uniform float cities; uniform float molten; uniform float grainy; uniform float seconds;
uniform samplerCube overhead; uniform float overcast; uniform float drift; uniform samplerCube streets; uniform float charted;
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld; varying vec3 vSun; varying mat3 vTurn;
${SHADE(moons)}
${DAYLIGHT}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// Noise and the way it slopes, worked out together: x the value (-1 to 1), yzw the slope.
vec4 sloped(vec3 x) {
  vec3 i = floor(x); vec3 w = fract(x);
  vec3 u = w * w * (3.0 - 2.0 * w); vec3 du = 6.0 * w * (1.0 - w);
  float a = hash(i); float b = hash(i + vec3(1, 0, 0)); float c = hash(i + vec3(0, 1, 0)); float d = hash(i + vec3(1, 1, 0));
  float e = hash(i + vec3(0, 0, 1)); float f = hash(i + vec3(1, 0, 1)); float g = hash(i + vec3(0, 1, 1)); float h = hash(i + vec3(1, 1, 1));
  float k1 = b - a; float k2 = c - a; float k3 = e - a; float k4 = a - b - c + d; float k5 = a - c - e + g; float k6 = a - b - e + f; float k7 = -a + b + c - d + e - f - g + h;
  return vec4(2.0 * (a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z) - 1.0,
    2.0 * du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
void main() {
  vec3 o = normalize(vObj);
  vec4 face = textureCube(skin, o);
  vec3 ground = face.rgb * face.rgb;
  vec4 set = textureCube(lie, o);
  vec3 no = normalize(set.xyz * 2.0 - 1.0);
  float sea = face.a * (1.0 - molten);
  float hot = face.a * molten;
  // Finer ground than the cubes hold, each scale of it let in only where a pixel can show it.
  float foot = length(fwidth(o));
  vec3 slope = vec3(0.0); float grain = 0.0; float a = 0.7;
  mat3 m = mat3(1.0);
  const mat3 R = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
  vec3 q = o * 330.0; float f = 330.0;
  for (int i = 0; i < 4; i++) {
    float seen = a * (1.0 - smoothstep(0.25, 0.7, foot * f));
    if (seen > 0.0) { vec4 s = sloped(q); grain += seen * s.x; slope += seen * (transpose(m) * s.yzw); }
    m = R * m; q = R * q * 2.13 + 4.1; f *= 2.13; a *= 0.62;
  }
  float land = 1.0 - sea;
  slope -= o * dot(slope, o);
  float coarse = grainy * land * (0.35 + 0.9 * smoothstep(0.1, 0.6, length(no - o) * 6.0));     // rough where the land is, smooth on the plains
  no = normalize(no - 0.12 * coarse * slope);
  ground *= 1.0 + 0.24 * coarse * grain;
  vec3 n = normalize(vNormal);
  vec3 nb = normalize(vTurn * no);
  vec3 v = normalize(cameraPosition - vWorld);
  float up = dot(n, sun);
  // Day by the ground's own facing, dying away with the globe's own turn from the sun.
  float shade = ringShade(vWorld) * moonsShade(vWorld)${moon ? ' * sphereShade(vWorld, centre, planet)' : ''};
  float day = max(dot(nb, sun), 0.0) * smoothstep(-0.06, 0.14, up) * shade;
  vec3 above = normalize(o + vSun * 0.012 / max(dot(o, normalize(vSun)), 0.25));
  above.xz = vec2(cos(drift) * above.x - sin(drift) * above.z, sin(drift) * above.x + cos(drift) * above.z);
  day *= 1.0 - 0.6 * overcast * smoothstep(0.05, 0.7, textureLod(overhead, above, 1.5).r);
  vec3 skylight = air * thick * 0.10 * smoothstep(-0.12, 0.4, up) * shade;     // what its own sky throws into its shadows
  vec3 lit = sunColor * day * 0.92 + sun2Color * max(dot(nb, sun2), 0.0) + skylight;
  vec3 col = ground * (lit + 0.016) + air * thick * 0.007 * (1.0 - smoothstep(-0.2, 0.1, up));     // by night, the faint glow of its own air
  // The sun on the sea: a broad sheen broken by the swell, and the sky it mirrors toward the edge.
  float facing = max(dot(n, v), 0.0);
  vec3 swell = normalize(n + 0.02 * (vTurn * sloped(o * 900.0).yzw) * (1.0 - smoothstep(0.2, 0.7, foot * 900.0)));
  float glint = pow(max(dot(reflect(-sun, swell), v), 0.0), 90.0);
  col += sea * day * sunColor * (0.2 * glint + 0.06 * pow(1.0 - facing, 3.0));
  // Molten rock by its own light: red, then orange, then nearly white.
  float ember = hot * (0.92 + 0.08 * sin(seconds * 0.7 + 40.0 * o.x + 30.0 * o.y));
  col += vec3(1.0, 0.10, 0.015) * 0.55 * smoothstep(0.02, 0.35, ember) + vec3(1.0, 0.42, 0.05) * smoothstep(0.25, 0.75, ember) + vec3(0.5, 0.55, 0.25) * smoothstep(0.7, 1.0, ember);
  // Towns once the sun is down, their streets broken into single lamps as near as the eye can part them.
  float dark = 1.0 - smoothstep(-0.15, 0.05, up);
  if (cities * dark * charted > 0.0) {
    float apart = 1.0 - smoothstep(0.25, 1.0, foot * 2600.0);
    float spark = mix(0.6, 1.9 * smoothstep(-0.2, 0.7, sloped(o * 2600.0).x), apart);
    float lamps = min(1.0, 1.5 * textureCube(streets, o).r);
    col += mix(vec3(1.0, 0.24, 0.04), vec3(1.0, 0.70, 0.34), smoothstep(0.35, 1.0, lamps)) * lamps * (0.15 + spark) * 1.9 * dark * smoothstep(0.4, 0.9, land) * min(1.0, cities * 1.25);
  }
  // Night air, violet over the dark ground and thickening toward the edge.
  vec3 nightfall = mix(air, vec3(0.42, 0.24, 0.95), 0.75) * dot(sunColor, vec3(0.3, 0.59, 0.11)) * thick;
  col += nightfall * (0.011 + 0.16 * pow(1.0 - facing, 3.0)) * (1.0 - smoothstep(-0.2, 0.12, up));
  // The air between: thin looking down, thick along the ground to the horizon.
  float path = thick * (0.02 + 0.98 * pow(1.0 - facing, 4.5));
  vec3 sky = air * mix(sunColor, vec3(dot(sunColor, vec3(0.3, 0.59, 0.11))), 0.65) * smoothstep(-0.18, 0.4, up) * shade;
  col = mix(col, sky, clamp(path * 0.6, 0.0, 0.8));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}
