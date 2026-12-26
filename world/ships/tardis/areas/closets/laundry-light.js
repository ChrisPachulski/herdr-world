// The laundry's light, its reflections and its steam (laundry.js has the room). No real lamp reaches
// the room: as each material is drawn, washLight() works out on it the sun that comes slanting in
// through the rose window, tracery, landing, sheets and all; the lamps and the fires; and what a
// polished thing shows of the room, from two pictures of it taken all round, one in the well by the
// door and one in the hall below. The wet floor shows the room itself, drawn again from under it.
import { THREE, basic, scatter } from './kit.js';
import { selfIn } from '../../self.js';

// The room's measures, in its own coordinates (kit.js), z in from the door being negative: the well the
// landing hangs in, and the vaulted hall under it, whose columns stand where the lines cross.
export const WELL = { x0: -4.5, x1: 3.5, z0: -0.5, z1: -4.5, mid: -0.5, spring: 2.0, rise: 4.2 };
export const HALL = { x0: -7, x1: 6, z0: -0.5, z1: -13.5, floor: -5, lid: -0.6, spring: -2.65, crown: -0.64 };
export const AISLES = [-7, -4.5, -1.9, 0.9, 3.5, 6];
export const BAYS = [-0.5, -4.5, -7.5, -10.5, -13.5];
export const SHAFTS = [-4.5, -1.9, 0.9, 3.5].flatMap((x) => [-4.5, -7.5, -10.5].map((z) => [x, z]));
export const LANDING = { x0: -1.0, x1: 3.5, edge: -2.3 };
export const GALLERY = { x0: 1.9, z1: -4.5 };
export const COPPER = { x: -0.5, z: -2.75, r: 1.1 };

// The rose window in the wall across the well: its rings [x, y, r, half as thick] from its middle, the
// bars that tie them, and the few that are glazed in colour [x, y, r, colour].
export const ROSE = { x: -0.5, y: 2.95, r: 2.05 };
export const RINGS = [
  [0, 0, 1.72, 0.035], [-0.5, 0.36, 0.98, 0.045], [-0.5, 0.36, 0.44, 0.035], [0.86, -0.46, 0.66, 0.04], [0.86, -0.46, 0.27, 0.025],
  [0.78, 0.84, 0.43, 0.035], [-0.52, -1.06, 0.4, 0.035], [0.16, -1.36, 0.23, 0.025], [1.4, 0.32, 0.22, 0.025], [-1.4, -0.42, 0.24, 0.025], [0.1, 1.45, 0.2, 0.025],
];
export const BARS = [[-0.5, 0.8, -0.72, 1.92], [-0.94, 0.36, -2.03, 0.3], [0.86, -0.73, 1.1, -1.72], [0.78, 1.27, 0.94, 1.8], [-0.52, -1.46, -0.6, -1.94], [1.52, -0.46, 1.98, -0.55], [-0.06, 0.36, 0.37, 0.74], [-0.17, -0.85, 0.32, -0.83]];
export const PANES = [[-0.5, 0.36, 0.44, '#FFC468'], [0.86, -0.46, 0.27, '#6FD0C0'], [0.16, -1.36, 0.23, '#F08A4A'], [1.4, 0.32, 0.22, '#6FD0C0'], [-1.4, -0.42, 0.24, '#F0A050'], [0.1, 1.45, 0.2, '#F08A4A']];

export const SUN = new THREE.Vector3(0.52, 0.62, -0.46).normalize();         // toward the sun: high, through the window and to the right
const LAMPS = [
  { at: [-0.5, 2.7, -3.75], color: '#FFE9CC', power: 1.5, reach: 2.7 },      // the sky in the rose window
  { at: [-1.0, -0.9, -3.4], color: '#DCE4EE', power: 1.9, reach: 2.3 },     // the day that falls down the well
  { at: [-0.5, -4.45, -4.45], color: '#FF7A32', power: 4.6, reach: 1.15 },   // the great copper's fire
  { at: [-5.35, -4.45, -2.9], color: '#FF7630', power: 3.4, reach: 0.9 },   // the fires along the range
  { at: [-5.35, -4.45, -5.7], color: '#FF7630', power: 3.4, reach: 0.9 },
  { at: [-5.35, -4.45, -8.6], color: '#FF7630', power: 3.4, reach: 0.9 },
  { at: [-0.5, -1.95, -9.0], color: '#FFCB8E', power: 2.7, reach: 1.4 },    // the globes that hang in the hall
  { at: [4.75, -1.95, -6.0], color: '#FFCB8E', power: 2.8, reach: 1.6 },
  { at: [3.0, -1.95, -12.0], color: '#FFCB8E', power: 2.5, reach: 1.35 },
  { at: [-0.5, -3.45, -11.75], color: '#8FE4D6', power: 2.7, reach: 1.3 },  // the light inside the great drum
  { at: [-5.0, -2.6, -11.2], color: '#FFB765', power: 2.7, reach: 1.75 },    // the roundels of the far left corner, as one
  { at: [0.95, 2.35, -0.95], color: '#FFB868', power: 1.7, reach: 0.95 },    // the globe by the door
];
export const FIRES = [2, 3, 4, 5];
const OWN = 6;                                                               // the layer the room's own things are on, for its pictures of itself
const f = (n) => n.toFixed(4);
const v2 = (x, y) => 'vec2(' + f(x) + ', ' + f(y) + ')';

// How much of the sun comes through the window at p on its wall, and in what colour; soft is how far the
// edges have spread by the time it lands.
const THROUGH = `uniform vec4 rings[${RINGS.length}];
uniform vec4 bars[${BARS.length}];
uniform vec3 panes[${PANES.length}];
uniform vec3 paneInk[${PANES.length}];
vec3 throughRose(vec2 at, float soft) {
  vec2 p = at - ${v2(ROSE.x, ROSE.y)};
  float g = 1.0 - smoothstep(-soft, soft, length(p) - ${f(ROSE.r - 0.04)});
  if (g <= 0.0) return vec3(0.0);
  float bar = 9.0;
  for (int i = 0; i < ${RINGS.length} * once; i++) bar = min(bar, abs(length(p - rings[i].xy) - rings[i].z) - rings[i].w);
  for (int i = 0; i < ${BARS.length} * once; i++) { vec2 a = p - bars[i].xy; bar = min(bar, length(a - bars[i].zw * clamp(dot(a, bars[i].zw) / dot(bars[i].zw, bars[i].zw), 0.0, 1.0)) - 0.03); }
  vec3 tint = vec3(1.0);
  for (int i = 0; i < ${PANES.length} * once; i++) tint = mix(tint, paneInk[i], 1.0 - smoothstep(-soft, soft, length(p - panes[i].xy) - panes[i].z));
  return tint * g * mix(smoothstep(-soft * 0.6, soft * 0.9, bar), 0.86, clamp(soft * 2.0 - 0.1, 0.0, 0.8));
}`;
// The sun at a point of the room: back up its way to the window, past the well's edges, the landing and
// the sheets that hang in it.
const SUNLIT = `uniform vec3 sunWay;
uniform vec4 sheets[8];
uniform float sheetAt[8];
${THROUGH}
vec3 sunAt(vec3 p, float blur) {
  float go = (p.z - ${f(WELL.z1)}) / -sunWay.z;
  if (go <= 0.0) return vec3(0.0);
  vec2 hit = p.xy + sunWay.xy * go;
  if (distance(hit, ${v2(ROSE.x, ROSE.y)}) > ${f(ROSE.r + 0.3)}) return vec3(0.0);
  float soft = 0.012 + 0.016 * go + blur;
  float open = 1.0;
  if (p.y < ${f(HALL.lid)}) {
    vec3 q = p + sunWay * ((${f(HALL.lid)} - p.y) / sunWay.y);
    open *= smoothstep(-0.03, 0.05, min(q.x - ${f(WELL.x0)}, ${f(WELL.x1)} - q.x));
  }
  if (p.y < -0.02) {
    vec3 q = p + sunWay * (-p.y / sunWay.y);
    float over = max(min(q.z - ${f(LANDING.edge)}, q.x - ${f(LANDING.x0)}), q.x - ${f(GALLERY.x0)});
    open *= 1.0 - smoothstep(-0.03, 0.03, over);
  }
  for (int i = 0; i < 8 * once; i++) {
    float t = (p.z - sheetAt[i]) / -sunWay.z;
    vec2 q = p.xy + sunWay.xy * t;
    float in4 = min(min(q.x - sheets[i].x, sheets[i].y - q.x), min(q.y - sheets[i].z, sheets[i].w - q.y));
    open *= 1.0 - 0.82 * step(0.06, t) * smoothstep(-0.02 - 0.03 * t, 0.02 + 0.03 * t, in4);
  }
  return throughRose(hit, soft) * open;
}`;

const N = LAMPS.length;
// The colour of steam so thick that nothing shows through it, down in the hall and up in the light.
const THICK = ['vec3(0.1, 0.07, 0.05)', 'vec3(0.5, 0.42, 0.34)'];
// What stands between a point and a lamp down in the hall: the columns and the great copper. Only the floor asks.
const STOOD = [...SHAFTS.map(([x, z]) => [x, z, 0.2]), [COPPER.x, COPPER.z, COPPER.r]];
const POSTS = `#ifdef WASH_WET
uniform vec3 stood[${STOOD.length}];
float pastShafts(vec2 p, vec2 lamp) {
  float s = 1.0;
  vec2 way = lamp - p;
  float far2 = dot(way, way);
  float far = sqrt(far2);
  for (int i = 0; i < ${STOOD.length} * once; i++) {
    vec2 c = stood[i].xy - p;
    float t = dot(c, way) / far2;
    if (t > 0.0 && t < 0.97) s *= smoothstep(stood[i].z * 0.5, stood[i].z * 1.25 + 0.12 * far * t, length(c - way * t));
  }
  return s;
}
#endif`;
const HEAD = `uniform mat4 toRoom;
uniform vec3 lampAt[${N}];
uniform vec3 lampTint[${N}];
uniform float lampReach[${N}];
uniform vec3 sunTint;
uniform samplerCube seenHigh;
uniform samplerCube seenLow;
uniform float seenOn;
uniform float breath;
uniform float steamed;
uniform int once;
varying vec3 vInRoom;
${SUNLIT}
${POSTS}
// A picture's own tones opened out again, so a window or a fire in it is bright.
vec3 opened(vec3 c) { c = pow(max(c, 0.0), vec3(2.2)); return c * (0.75 + 2.4 * c * c); }
// The room seen from p along a way, in the picture taken from near it, its walls where they stand.
vec3 roomSeen(vec3 p, vec3 way, float rough) {
  vec3 d = way + vec3(1e-4);
  float under = smoothstep(-0.2, -1.6, p.y);
  float lod = max(rough * 6.5, log2(max(1e-4, length(fwidth(way))) * 160.0));   // no finer than a pixel can hold, or it sparkles
  vec3 got = vec3(0.0);
  mat3 back = transpose(mat3(toRoom));
  if (under < 1.0) {
    vec3 t = max((mix(vec3(${f(WELL.x0)}, -5.0, ${f(WELL.z1)}), vec3(${f(WELL.x1)}, 6.0, ${f(WELL.z0)}), step(vec3(0.0), d)) - p) / d, 0.0);
    got += (1.0 - under) * opened(textureLod(seenHigh, back * (p + d * min(min(t.x, t.y), t.z) - vec3(-0.5, 1.5, -2.5)), lod).rgb);
  }
  if (under > 0.0) {
    vec3 t = max((mix(vec3(${f(HALL.x0)}, ${f(HALL.floor)}, ${f(HALL.z1)}), vec3(${f(HALL.x1)}, ${f(HALL.lid)}, ${f(HALL.z0)}), step(vec3(0.0), d)) - p) / d, 0.0);
    got += under * opened(textureLod(seenLow, back * (p + d * min(min(t.x, t.y), t.z) - vec3(-0.6, -3.1, -7.0)), lod).rgb);
  }
  return got * seenOn;
}
`;

export function washLight(ctx) {
  const blank = new THREE.CubeTexture();
  const uniforms = {
    toRoom: { value: ctx.toRoom },
    lampAt: { value: LAMPS.map(({ at }) => new THREE.Vector3(...at)) },
    lampTint: { value: LAMPS.map(({ color, power }) => new THREE.Color(color).multiplyScalar(power)) },
    lampReach: { value: LAMPS.map(({ reach }) => reach) },
    sunWay: { value: SUN },
    sunTint: { value: new THREE.Color('#FFD9A0').multiplyScalar(3.6) },
    rings: { value: RINGS.map((ring) => new THREE.Vector4(...ring)) },
    bars: { value: BARS.map(([x0, y0, x1, y1]) => new THREE.Vector4(x0, y0, x1 - x0, y1 - y0)) },
    panes: { value: PANES.map(([x, y, r]) => new THREE.Vector3(x, y, r)) },
    paneInk: { value: PANES.map(([, , , ink]) => new THREE.Color(ink)) },
    stood: { value: STOOD.map((post) => new THREE.Vector3(...post)) },
    sheets: { value: Array.from({ length: 8 }, () => new THREE.Vector4(99, 98, 99, 98)) },
    sheetAt: { value: Array.from({ length: 8 }, () => 99) },
    seenHigh: { value: blank },
    seenLow: { value: blank },
    seenOn: { value: 0 },
    breath: { value: 0 },
    steamed: { value: 1 },
    once: { value: 1 },                                // a loop counted by this is not written out in full by the driver, and is made several times sooner
    wetPicture: { value: null },
    wetPlace: { value: new THREE.Matrix4() },
    wetOn: { value: 0 },
  };
  // Lays the room's light on a material and hands it back. `mirror`: how strongly it shows the room;
  // `tarnish`: how far it has dulled in patches; `patina`: green on copper is dull; `through`: how much
  // light its cloth lets through; `thread`: its weave shows close to; `sway`: 'cloth' for the merged washing (its
  // `hung` attribute), 'coat' for a hung model; `wet`: the hall's floor. The first five are values that
  // one program reads, so the whole room is drawn with few programs and opens without a wait.
  const lit = (material, { through = 0, sway = '', patina = false, mirror = 1, wet = false, thread = false, tarnish = 0 } = {}) => {
    const cloth = through > 0;
    const own = { mirrorBy: { value: mirror }, tarnishBy: { value: tarnish }, patinaBy: { value: patina ? 1 : 0 }, throughBy: { value: through }, threadBy: { value: thread ? 0.13 : 0 } };
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    const BODY = `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 p = vInRoom;
  vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz - p;
  float eyeFar = length(eye);
  eye /= eyeFar;
  float rough = clamp(roughnessFactor, 0.03, 1.0);
  float metal = metalnessFactor;
  vec3 skin = diffuseColor.rgb;
  { float green = smoothstep(0.0, 0.12, skin.g - skin.r * 0.82); rough = mix(rough, mix(rough + 0.16 * (1.0 - smoothstep(0.1, 0.5, skin.r)), 0.85, green), patinaBy); metal *= 1.0 - 0.85 * green * patinaBy; }
  { float t = 0.5 + 0.5 * sin(p.x * 2.3 + 1.2 * sin(p.y * 2.9 + p.z * 1.7)) * sin(p.y * 2.1 + 1.3 * sin(p.z * 3.1 + p.x * 1.3)); t = 0.7 * t + 0.3 * (0.5 + 0.5 * sin(p.x * 19.0 + 2.0 * sin(p.z * 13.0)) * sin(p.y * 17.0 + 2.0 * sin(p.x * 11.0))); t = smoothstep(0.2, 1.0, t) * tarnishBy; skin *= mix(vec3(1.0), vec3(0.42, 0.3, 0.2), t); rough = min(1.0, rough + 0.3 * t); }
${cloth ? '  { vec2 t = vMapUv * vec2(9000.0, 6400.0); float near = 1.0 - smoothstep(0.35, 1.4, max(fwidth(t.x), fwidth(t.y))); skin *= 1.0 + threadBy * near * sin(t.x) * sin(t.y); }' : ''}
${wet ? `  // Water lies in the worn places and along the drain; the rest is damp, and dries toward the fires.
  float pool = 0.0;
  {
    vec2 q = p.xz * 0.62;
    float lie = 0.5 * sin(q.x * 2.1 + 1.3 * sin(q.y * 1.7 + 0.6)) * sin(q.y * 2.6 + 1.1 * sin(q.x * 1.3)) + 0.27 * sin(q.x * 5.3 + q.y * 2.1 + 1.0) * sin(q.y * 4.7 - q.x * 1.9) + 0.13 * sin(q.x * 11.0 + 2.0 * q.y) * sin(q.y * 9.7);
    lie += 0.5 * exp(-pow((p.x + 0.5) / 0.9, 2.0)) * step(p.z, -3.9);
    lie += (0.35 - dot(skin, vec3(0.8))) * 0.5;
    pool = smoothstep(0.1, 0.24, lie);
  }
  vec3 still = normalize(vec3(0.012 * sin(p.x * 31.0 + breath * 1.3) * sin(p.z * 23.0 - breath) + 0.008 * sin(p.z * 61.0 + breath * 2.1), 1.0, 0.012 * sin(p.z * 29.0 + breath * 1.1) * sin(p.x * 19.0 + breath * 0.7)));
  n = normalize(mix(n, still, pool * 0.97));
  rough = mix(0.34, 0.035, pool);
  skin *= mix(1.05, 0.62, pool);` : ''}
  // A century of smoke on the vaults and the tops of the walls under them.
  if (p.y < -0.62) skin = pow(max(skin, 0.0), vec3(0.9)) * mix(1.0, 0.58, smoothstep(-3.3, -0.9, p.y) * (0.75 + 0.25 * sin(p.x * 1.9 + sin(p.z * 1.3))) * step(metal, 0.4));
  float sharp = 1.0 - rough;
  float power = exp2(2.0 + 8.5 * sharp);
  vec3 body = skin * (1.0 - 0.8 * metal);
  vec3 gloss = mix(vec3(0.045), skin, metal);
  float facing = max(dot(n, eye), 0.0);
  // Day above, dusk below; and the dark that gathers where walls, floors and vaults meet.
  float day = smoothstep(-3.2, 0.6, p.y);
  vec3 flatness = 1.0 - abs(n);
  vec3 low = p - vec3(${f(WELL.x0)}, 0.0, ${f(WELL.z1)});
  vec3 high = vec3(${f(WELL.x1)}, 0.0, ${f(WELL.z0)}) - p;
  vec3 low2 = p - vec3(${f(HALL.x0)}, ${f(HALL.floor)}, ${f(HALL.z1)});
  vec3 high2 = vec3(${f(HALL.x1)}, ${f(HALL.lid)}, ${f(HALL.z0)}) - p;
  vec2 up = 1.0 - 0.45 * (exp(-max(low.xz, 0.0) / 0.3) + exp(-max(high.xz, 0.0) / 0.3)) * flatness.xz;
  vec3 down = 1.0 - 0.5 * (exp(-max(low2, 0.0) / 0.34) + vec3(1.0, 0.0, 1.0) * exp(-max(high2, 0.0) / 0.34)) * flatness;
  float shade = mix(down.x * down.y * down.z, up.x * up.y, smoothstep(-0.7, -0.5, p.y));
  vec3 got = mix(mix(vec3(0.132, 0.09, 0.064), vec3(0.135, 0.107, 0.092), 0.5 + 0.5 * n.y), mix(vec3(0.075, 0.052, 0.036), vec3(0.125, 0.115, 0.115), 0.5 + 0.5 * n.y), day) * shade * body;
  for (int i = 0; i < ${N} * once; i++) {
    vec3 way = lampAt[i] - p;
    float d = length(way);
    way /= max(d, 1e-3);
    float fall = d / lampReach[i];
    fall = 1.0 / (1.0 + fall * fall * 2.6) * (1.0 - smoothstep(4.2, 6.4, fall));
    if (fall < 0.004) continue;
    // What lights the well does not reach far under the vaults, nor the hall's lamps up into the well.
    fall *= i == 0 || i == ${N - 1} ? smoothstep(-2.2, -0.1, p.y) : i == 1 ? 1.0 - 0.9 * smoothstep(-0.9, 0.0, p.y) : 1.0 - smoothstep(-1.0, 0.2, p.y) * 0.9;
    float raw = dot(n, way);
    float on = max(raw, 0.0);
    float wrap = max((raw + 0.3) / 1.3, 0.0);
${wet ? '    if (i > 1 && i < 9) { float past = pastShafts(p.xz, lampAt[i].xz); on *= past; wrap *= mix(0.25, 1.0, past); }' : ''}
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.08 + 2.2 * sharp * sharp) * step(0.001, on);
    got += lampTint[i] * fall * shade * (body * mix(wrap, on, 0.65) + gloss * glint);
${cloth ? '    got += lampTint[i] * fall * body * throughBy * 0.75 * max(-raw, 0.0);' : ''}
  }
  vec3 sun = sunAt(p, 0.0) * sunTint;
  if (sun.r > 0.001) {
    float raw = dot(n, sunWay);
    float on = max(raw, 0.0);
    got += sun * (body * on + gloss * pow(max(dot(n, normalize(sunWay + eye)), 0.0), power) * (0.08 + 2.2 * sharp * sharp) * step(0.0, raw));
${cloth ? '    got += sun * body * (0.25 + skin) * throughBy * max(-raw, 0.0);' : ''}
  }
${wet ? `  if (wetOn > 0.0) {
    vec2 at = vWet.xy / vWet.w + n.xz * vec2(0.06, 0.1);
    vec3 shown = opened(textureLod(wetPicture, clamp(at, 0.002, 0.998), mix(3.6, 0.0, pool)).rgb);
    got += shown * mix(0.12 + 0.5 * pow(1.0 - facing, 3.0), 0.2 + 0.8 * pow(1.0 - facing, 3.5), pool) * wetOn;
  } else got += roomSeen(p, reflect(-eye, n), rough) * (0.1 + 0.6 * pow(1.0 - facing, 4.0));`
      : `  float show = mirrorBy * sharp * smoothstep(0.75, 0.3, rough);
  if (show > 0.02) {
    vec3 rim = gloss + (1.0 - gloss) * pow(1.0 - facing, 5.0) * 0.8;
    got += roomSeen(p, reflect(-eye, n), rough) * rim * show * mix(1.0, shade, 0.5) * mix(1.0, 1.5, metal);
  }`}
  outgoingLight += got;
  if (steamed > 0.0) outgoingLight = mix(outgoingLight, mix(${THICK[0]}, ${THICK[1]}, clamp((p.y + 5.0) / 9.0, 0.0, 1.0)), 1.0 - exp(-eyeFar * 1.2 * steamed / max(1.0 - steamed, 1e-4)));
}
#include <opaque_fragment>`;
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms, own);
      const moved = sway === 'cloth' ? `  { float drop = hung.x; float a = breath * 0.9 + hung.y * 6.28; transformed.z += drop * (0.035 * sin(a) + 0.014 * sin(a * 2.3 + position.x * 3.0)); transformed.x += drop * 0.016 * sin(a * 0.7 + 1.0); }`
        : sway === 'coat' ? `  { float drop = max(-position.y, 0.0); float a = breath * 0.8 + instanceMatrix[3].x * 2.1 + instanceMatrix[3].z; transformed.z += drop * 0.03 * sin(a); transformed.x += drop * 0.02 * sin(a * 0.7 + 1.0); }` : '';
      // None of the ship's lamps reaches in here, and working them out all the same is most of what a program costs to make.
      for (const each of ['lights_pars_begin', 'lights_physical_pars_fragment', 'shadowmap_pars_fragment', 'lights_physical_fragment', 'lights_fragment_begin', 'lights_fragment_maps', 'lights_fragment_end']) shader.fragmentShader = shader.fragmentShader.replace(`#include <${each}>`, '');
      for (const each of ['shadowmap_pars_vertex', 'shadowmap_vertex']) shader.vertexShader = shader.vertexShader.replace(`#include <${each}>`, '');
      shader.vertexShader = 'uniform mat4 toRoom;\nuniform float breath;\nvarying vec3 vInRoom;\n' + (sway === 'cloth' ? 'attribute vec2 hung;\n' : '') + (wet ? 'uniform mat4 wetPlace;\nvarying vec4 vWet;\n' : '')
        + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + moved).replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 spot = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vInRoom = (toRoom * modelMatrix * spot).xyz;
${wet ? '  vWet = wetPlace * modelMatrix * spot;' : ''}
}`);
      shader.fragmentShader = (wet ? '#define WASH_WET\n' : '') + 'uniform float mirrorBy;\nuniform float tarnishBy;\nuniform float patinaBy;\nuniform float throughBy;\nuniform float threadBy;\n' + HEAD + (wet ? 'uniform sampler2D wetPicture;\nuniform float wetOn;\nvarying vec4 vWet;\n' : '') + shader.fragmentShader.replace('#include <opaque_fragment>', BODY);
    };
    material.customProgramCacheKey = () => 'tardis-wash ' + [cloth, sway, wet].join(' ') + ' ' + key;
    return material;
  };
  lit.uniforms = uniforms;
  lit.lamps = uniforms.lampTint.value;
  lit.blank = blank;
  return lit;
}

///////////////
// What the room shows of itself
///////////////

// Takes the two pictures of the room all round, a face a frame once it is first seen, and again when
// `again` is called (its hung models having come); and draws the wet floor's picture while the floor is in
// sight, every other frame as the eye moves. Each is toned and coded as the page is, so every material
// is drawn into it with the program it already has.
export function selfSeen(room, lit, floor) {
  const { uniforms } = lit;
  const own = (target) => { target.isXRRenderTarget = true; target.texture.colorSpace = THREE.SRGBColorSpace; return target; };
  const around = [[-0.5, 1.5, -2.5], [-0.6, -3.1, -7.0]].map((at) => {
    const cube = new THREE.CubeCamera(0.12, 40, own(new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })));
    cube.position.set(...at);
    cube.children.forEach((eye) => eye.layers.set(OWN));
    room.add(cube);
    return cube;
  });
  const flat = own(new THREE.WebGLRenderTarget(1024, 640, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const virtual = new THREE.PerspectiveCamera();
  virtual.layers.set(OWN);
  const hidden = [floor];
  const [plane, normal, where, eye, look, aim, view] = [new THREE.Plane(), ...Array.from({ length: 6 }, () => new THREE.Vector3())];
  const [turn, clip, q] = [new THREE.Matrix4(), new THREE.Vector4(), new THREE.Vector4()];
  let busy = false;
  let faces = 0;
  let since = 9;
  let last = [];
  const share = (scene) => {
    scene.traverse((o) => { if (o.isLight) o.layers.enable(OWN); });
    room.traverse((o) => { if (o.isMesh && !o.userData.unseen && o.layers.mask) o.layers.enable(OWN); });
  };
  const paint = (renderer, scene, target, face, camera) => {
    const before = renderer.getRenderTarget();
    const [xr, shadows] = [renderer.xr.enabled, renderer.shadowMap.autoUpdate];
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    const thick = uniforms.steamed.value;
    uniforms.steamed.value = 0;
    busy = true;
    renderer.setRenderTarget(target, face);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, camera);
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    uniforms.steamed.value = thick;
    busy = false;
  };
  const watch = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), basic('#000000'));
  watch.position.set(0, HALL.floor - 0.5, -3);
  watch.frustumCulled = false;
  watch.userData.unseen = true;
  watch.renderOrder = -1;
  watch.onBeforeRender = (renderer, scene) => {
    const warming = uniforms.steamed.value === 1;       // behind the steam only one picture is taken over and over, so each thing's first drawing for it is over with
    if (busy || (faces >= 12 && !warming)) return;
    if (warming) faces = 0;
    if (faces === 0) share(scene);
    const k = Math.floor(faces / 6);
    const face = faces % 6;
    const cube = around[k];
    if (face === 0) { cube.coordinateSystem = renderer.coordinateSystem; cube.updateCoordinateSystem(); }
    cube.updateMatrixWorld(true);
    const target = cube.renderTarget;
    target.texture.generateMipmaps = face === 5;
    const kept = [uniforms.seenHigh.value, uniforms.seenLow.value, uniforms.seenOn.value, uniforms.wetOn.value];
    [uniforms.seenHigh.value, uniforms.seenLow.value, uniforms.seenOn.value, uniforms.wetOn.value] = [lit.blank, lit.blank, 0, 0];
    paint(renderer, scene, target, face, cube.children[face]);
    [uniforms.seenHigh.value, uniforms.seenLow.value, uniforms.seenOn.value, uniforms.wetOn.value] = kept;
    if (warming) return;
    faces += 1;
    if (faces === 12) [uniforms.seenHigh.value, uniforms.seenLow.value, uniforms.seenOn.value] = [around[0].renderTarget.texture, around[1].renderTarget.texture, 1];
  };
  room.add(watch);
  floor.onBeforeRender = (renderer, scene, camera) => {
    if (busy || faces === 0) return;
    const moved = last.some((v, i) => Math.abs(v - camera.matrixWorld.elements[i]) > 1e-4);
    since += 1;
    if (since < (moved ? 2 : 6)) return;
    since = 0;
    last = camera.matrixWorld.elements.slice();
    where.setFromMatrixPosition(floor.matrixWorld);
    eye.setFromMatrixPosition(camera.matrixWorld);
    normal.set(0, 1, 0);
    view.subVectors(where, eye);
    if (view.y > 0) return;
    view.reflect(normal).negate().add(where);
    turn.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(turn).add(eye);
    aim.subVectors(where, look).reflect(normal).negate().add(where);
    virtual.position.copy(view);
    virtual.up.set(0, 1, 0).applyMatrix4(turn).reflect(normal);
    virtual.lookAt(aim);
    virtual.near = camera.near;
    virtual.far = camera.far;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.wetPlace.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(normal, where).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    [e[2], e[6], e[10], e[14]] = [clip.x, clip.y, clip.z + 1, clip.w];
    hidden.forEach((mesh) => { mesh.visible = false; });
    selfIn(scene).seen(renderer, virtual, { at: where, normal, coded: true, survey: false }, () => paint(renderer, scene, flat, 0, virtual));
    hidden.forEach((mesh) => { mesh.visible = true; });
    uniforms.wetPicture.value = flat.texture;
    uniforms.wetOn.value = 1;
  };
  return { again() { faces = 0; } };
}

///////////////
// The door opening on steam
///////////////

// The room is not ready the moment its door opens: its programs are still to be made, and made all in
// one frame they hold the page still for seconds. So the door opens on a bank of steam; behind it a few
// things a frame are made ready, off the page's own thread where the browser can, and then the steam
// clears from the near end to the far. hold(things) keeps things unseen until they are ready; tick() is
// called once a frame. Where nothing draws (the tests) nothing is ever waited for.
export function steamBank(room, lit, ready) {
  const { uniforms } = lit;
  const [deep, light] = THICK.map((ink) => new THREE.Vector3(...ink.slice(5, -1).split(',').map(Number)));
  const [e, lid, top] = [0.06, -0.58, WELL.spring + WELL.rise + 0.3];
  const [w0, w1, w2, w3] = [WELL.x0 - e, WELL.x1 + e, WELL.z1 - 0.9, WELL.z0 + e];
  const [h0, h1, h2, h3, low] = [HALL.x0 - e, HALL.x1 + e, HALL.z1 - e, HALL.z0 + e, HALL.floor - e];
  // Upright from a to b in plan, and flat, just outside the room's own walls, the doorway left open.
  const up = (x0, z0, x1, z1, y0, y1) => [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]];
  const lying = (x0, x1, z0, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  const sheets = [
    up(w0, w3, w0, w2, lid, top), up(w1, w3, w1, w2, lid, top), up(w0, w2, w1, w2, lid, top), lying(w0, w1, w2, w3, top),
    up(w0, w3, -0.95, w3, lid, top), up(0.95, w3, w1, w3, lid, top), up(-0.95, w3, 0.95, w3, 2.7, top),
    up(h0, h3, h0, h2, low, lid), up(h1, h3, h1, h2, low, lid), up(h0, h2, h1, h2, low, lid), up(h0, h3, h1, h3, low, lid), lying(h0, h1, h2, h3, low),
    lying(h0, w0, h2, h3, lid), lying(w1, h1, h2, h3, lid), lying(w0, w1, h2, WELL.z1, lid),
  ];
  const at = sheets.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(at.flatMap(([, y]) => deep.clone().lerp(light, Math.min(1, Math.max(0, (y + 5) / 9))).toArray()), 3));
  const bank = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  bank.name = 'laundry-steam-bank';
  bank.userData.unseen = true;
  bank.frustumCulled = false;
  room.add(bank);
  // What carries its own light is lost in the steam too: what is clear fades out, the rest takes the steam's colour.
  const misted = (material) => {
    const [was, key] = [material.onBeforeCompile, material.customProgramCacheKey?.() ?? ''];
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      shader.uniforms.steamed = uniforms.steamed;
      shader.uniforms.intoRoom = uniforms.toRoom;
      shader.vertexShader = 'uniform mat4 intoRoom;\nvarying float vThick;\n' + shader.vertexShader.replace(/\}\s*$/, '  vThick = clamp(((intoRoom * modelMatrix * vec4(position, 1.0)).y + 5.0) / 9.0, 0.0, 1.0);\n}');
      shader.fragmentShader = 'uniform float steamed;\nvarying float vThick;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>', (material.blending === THREE.CustomBlending ? 'gl_FragColor *= 1.0 - steamed;' : material.transparent ? 'gl_FragColor.a *= 1.0 - steamed;' : `gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(${THICK[0]}, ${THICK[1]}, vThick), steamed);`) + '\n#include <tonemapping_fragment>');
    };
    material.customProgramCacheKey = () => 'laundry-misted ' + material.transparent + ' ' + material.blending + ' ' + key;
  };
  let by = null;                                       // what draws the room, known from the first frame it draws
  bank.onBeforeRender = (renderer, scene, camera) => { by ??= { renderer, scene, camera, target: renderer.getRenderTarget() }; };
  const [queue, held, firsts] = [[], [], []];
  const known = new Set();
  const dimmed = new Set();
  let [waits, late, owed, fresh, settled] = [0, 0, 0, null, false];
  const hold = (things) => [...things].sort((a, b) => (b.userData.unseen ? 1 : 0) - (a.userData.unseen ? 1 : 0)).forEach((o) => {
    if (o === bank) return;
    if (!o.material.isMeshStandardMaterial && !dimmed.has(o.material)) { dimmed.add(o.material); misted(o.material); }
    o.userData.kept = o.layers.mask; o.layers.mask = 0;
    queue.push(o);
  });
  const tick = () => {
    if (!by) return;
    const { renderer, scene, camera, target } = by;
    if (queue.length) {
      const some = queue.splice(0, 3);
      const before = renderer.getRenderTarget();
      const done = () => { waits -= 1; };
      waits += 1;
      late = 0;
      renderer.setRenderTarget(target);
      renderer.compileAsync({ traverse: (fn) => some.forEach(fn), traverseVisible() {} }, camera, scene).then(done, done);
      renderer.setRenderTarget(before);
      held.push(...some);
      for (const { material } of some) {
        if (known.has(material)) continue;
        known.add(material);
        firsts.push(() => renderer.properties.get(material).currentProgram?.getUniforms());
        for (const each of Object.values(material)) if (each?.isTexture && !each.isRenderTargetTexture && !known.has(each)) { known.add(each); firsts.push(() => renderer.initTexture(each)); }
      }
      return;
    }
    if (waits > 0 && (late += 1) < 3600) return;
    if (firsts.length) { firsts.shift()(); return; }
    // The first drawing of each is slow too, so one thing more a frame, wherever it stands; what the steam cannot hide comes last.
    if (fresh) { fresh.frustumCulled = fresh.userData.culled; fresh = null; }
    if (held.length) {
      const next = Math.max(0, held.findIndex((o) => o.userData.unseen || o.material.isMeshStandardMaterial));
      fresh = held.splice(next, 1)[0];
      fresh.layers.mask = fresh.userData.kept;
      fresh.userData.culled = fresh.frustumCulled;
      fresh.frustumCulled = false;
      if (!held.length) settled = false;
      return;
    }
    if (owed > 0 && (late += 1) < 3600) return;
    if (!settled) { settled = true; ready(); }
    if (uniforms.steamed.value === 0) return;
    uniforms.steamed.value = Math.max(0, uniforms.steamed.value - 1 / 55);
    if (uniforms.steamed.value === 0) bank.visible = false;
  };
  // The steam stays until `coming` has come, or failed to.
  const until = (coming) => { const come = () => { owed -= 1; }; owed += 1; coming.then(come, come); };
  return { hold, tick, until };
}

///////////////
// Steam
///////////////

// Steam drawn as soft leaves that face the eye, each torn by a drifting noise and lit where it hangs: gold
// where the sun crosses it, tracery and all, red over the fires, grey in the dusk. `vents` are
// [x, y, z, rise, spread, how many, how thick]; and thin leaves stand along the sun's own way, so that
// it is seen in the air wherever steam has got to.
export function steam(room, lit, vents) {
  const puffs = [];
  vents.forEach(([x, y, z, rise, spread, count, thick], v) => {
    for (let k = 0; k < count; k += 1) puffs.push([x, y, z, rise, spread, k / count + scatter(v * 7 + k) * 0.1, thick, scatter(v * 3 + k * 5.7)]);
  });
  // Down the sun's way from the window's middle: rise 0 says a leaf stays where it is.
  for (let k = 0; k < 13; k += 1) {
    const go = 0.5 + k * 0.62;
    puffs.push([ROSE.x - SUN.x * go + (scatter(k) - 0.5) * 0.5, ROSE.y - SUN.y * go, WELL.z1 - SUN.z * go, 0, 2.0, scatter(k + 4), 0.3, scatter(k + 9)]);
  }
  const made = new THREE.InstancedBufferGeometry();
  const leaf = new THREE.PlaneGeometry(2, 2);
  made.setAttribute('position', leaf.attributes.position);
  made.setIndex(leaf.index);
  made.instanceCount = puffs.length;
  made.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((p) => p.slice(0, 4))), 4));
  made.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((p) => p.slice(4, 8))), 4));
  const { uniforms } = lit;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { toRoom: uniforms.toRoom, breath: uniforms.breath, once: uniforms.once, sunWay: uniforms.sunWay, sunTint: uniforms.sunTint, sheets: uniforms.sheets, sheetAt: uniforms.sheetAt, rings: uniforms.rings, bars: uniforms.bars, panes: uniforms.panes, paneInk: uniforms.paneInk, lampAt: uniforms.lampAt, lampTint: uniforms.lampTint, lampReach: uniforms.lampReach },
    vertexShader: `uniform mat4 toRoom; uniform float breath; attribute vec4 from; attribute vec4 kind;
      varying vec2 vLeaf; varying vec3 vInRoom; varying vec4 vKind;
      void main() {
        float p = from.w > 0.0 ? fract(kind.y + breath * 0.055 * (0.8 + 0.4 * kind.w)) : 0.5;
        vec3 at = from.xyz;
        float size = kind.x;
        if (from.w > 0.0) {
          at.y += from.w * (1.0 - pow(1.0 - p, 1.5));
          at.x += (0.35 * sin(p * 5.0 + kind.w * 40.0) + 0.25 * sin(breath * 0.2 + kind.w * 17.0)) * p * kind.x;
          at.z += 0.3 * sin(p * 4.0 + kind.w * 63.0) * p * kind.x;
          size *= 0.22 + 0.95 * pow(p, 0.7);
        }
        vec4 eye = modelViewMatrix * vec4(at, 1.0);
        eye.xy += position.xy * size;
        vLeaf = position.xy;
        vKind = vec4(p, from.w, kind.z, kind.w);
        vInRoom = (toRoom * inverse(viewMatrix) * eye).xyz;
        vKind.z *= smoothstep(0.5, 1.7, -eye.z);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `uniform float breath; uniform int once; uniform vec3 sunTint; uniform vec3 lampAt[${N}]; uniform vec3 lampTint[${N}]; uniform float lampReach[${N}];
      varying vec2 vLeaf; varying vec3 vInRoom; varying vec4 vKind;
      ${SUNLIT}
      float hashed(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float cloud(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); return mix(mix(hashed(i), hashed(i + vec2(1, 0)), g.x), mix(hashed(i + vec2(0, 1)), hashed(i + vec2(1, 1)), g.x), g.y); }
      void main() {
        float r = length(vLeaf);
        if (r > 1.0) discard;
        vec2 q = vLeaf * 1.7 + vKind.w * 31.0 - vec2(0.0, breath * (vKind.y > 0.0 ? 0.16 : 0.05));
        q += 0.55 * vec2(cloud(q * 1.3 + breath * 0.05), cloud(q * 1.3 + 9.0));
        float torn = 0.55 * cloud(q * 1.6) + 0.3 * cloud(q * 3.4 + 3.0) + 0.15 * cloud(q * 7.0);
        float soft = 1.0 - smoothstep(0.15, 1.0, r);
        vec3 sun = sunAt(vInRoom, 0.05);
        float lit = max(sun.r, max(sun.g, sun.b));
        vec3 glow;
        float thick;
        if (vKind.y > 0.0) {
          thick = vKind.z * soft * smoothstep(0.26, 0.74, torn) * smoothstep(0.0, 0.1, vKind.x) * pow(1.0 - vKind.x, 0.9);
          float day = smoothstep(-3.6, 0.8, vInRoom.y);
          glow = mix(vec3(0.12, 0.1, 0.092), vec3(0.24, 0.215, 0.2), day);
          for (int i = 0; i < ${N} * once; i++) { float d = distance(lampAt[i], vInRoom) / lampReach[i]; glow += lampTint[i] * (i > 1 ? 0.42 : 0.18) / (1.0 + d * d * 2.6) * (1.0 - smoothstep(3.0, 6.0, d)) * (i > 1 ? 1.0 - 0.9 * smoothstep(-1.2, 0.2, vInRoom.y) : 1.0); }
          glow += sun * sunTint * 0.36;
        } else {
          thick = vKind.z * soft * lit * (0.25 + 0.75 * smoothstep(0.2, 0.75, torn));
          glow = sun / max(lit, 1e-3) * sunTint * 0.3;
        }
        if (thick < 0.003) discard;
        gl_FragColor = vec4(glow, thick);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(made, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.userData.unseen = true;
  mesh.raycast = () => {};                                                  // nothing to point at
  mesh.name = 'laundry-steam';
  room.add(mesh);
  return mesh;
}
