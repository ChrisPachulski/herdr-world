// The console room's ironwork: the metal its floors, stairs and rails are made of, cast as the
// corridors' pieces are (areas/halls/shapes.js) and lit for this room. Its light is worked out at each
// point as it is drawn, with no lamp of three's: the wall of roundels all round, which lies mirrored in
// whatever is worn smooth, the rotor's green down the middle, the small lamps on the ironwork itself
// (lamp()), and what each piece takes from the lights set in under it ('warm'). The gratings are bars
// standing on edge, worked out along the look through them, so one sees between them to what lies below
// from straight above, their lit sides from further off, and no shimmer from across the room.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { cast, inside, M as CAST } from './areas/halls/shapes.js';
import { WALL, EAVE, CANOPY, PIT, STRUTS, BENCH, GALLERY, PERCH } from './plan.js';
import { FOOT } from './shell-light.js';
import { plain } from './worn.js';
import { known, numbers, once, solid } from './once.js';

const TAU = Math.PI * 2;
export const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
export const look = (color, metal, gloss, glass = 0) => {
  const c = new THREE.Color(color);
  return { ink: [c.r, c.g, c.b], metal, gloss, glass };
};
// The corridors' metals, and this room's own: the rails' red-brown pipe, foam, enamel, wood.
export const M = {
  ...CAST,
  rail: look('#94795A', 0.8, 0.74),
  post: look('#76695A', 0.7, 0.52),
  pipe: look('#96654A', 0.7, 0.55),
  gun: look('#777166', 0.8, 0.62),                  // the frames, kerbs and stringers: gunmetal, not to be taken for timber in this light
  web: look('#313341', 0.75, 0.45),
  nickel: look('#787E90', 0.77, 0.7),
  mesh: look('#323746', 0.72, 0.54, 1),              // fine wire on the platform and walkway
  white: look('#FFF8F9', 0, 0, 3),
  diffuser: look('#FFEBD6', 0, 0, 4),
  slat: look('#6C675C', 0.6, 0.45),
  foam: look('#FFF2AE', 0, 0.1),
  string: look('#655033', 0, 0.12),
  lagging: look('#758CBD', 0, 0.18),
  tape: look('#C8D4E7', 0.7, 0.82),
  hand: look('#67636A', 0.76, 0.66, -3),
  oxide: look('#674D4B', 0.64, 0.45),
  strap: look('#4A2C18', 0, 0.36),
  red: look('#8E2A16', 0.25, 0.5),
  cream: look('#C8B78E', 0, 0.4),
  wood: look('#7A4C26', 0, 0.4),
  black: look('#1A1714', 0.2, 0.45),
  lens: look('#FFFFFF', 0, 0.9, 1),
  print: look('#FFFFFF', 0.1, 0.35, -2),
};
// A metal a little lighter or darker, so no two plates side by side are one.
export const shade = (m, k) => ({ ...m, ink: m.ink.map((v) => v * k) });

///////////////
// Light
///////////////

// The small lamps on the ironwork: [x, y, z, strength], gathered as they are built.
// Each piece carries the two that light it most, as the corridors' pieces do.
const REACH = 2.646;                                // how far one reaches, in metres
const spots = [];
export const lamp = (x, y, z, strength = 1) => { if (strength > 0) spots.push([x, y, z, strength]); };
export const dark = () => { spots.length = 0; };

export const air = { time: { value: 0 }, wash: { value: 0 }, shine: { value: 1 }, beat: { value: 0.5 } };

const come = {};
const pictures = {};
function picture(name) {
  come[name] ??= { value: 0 };
  if (new URL(import.meta.url).protocol === 'file:') return null;  // under node there is nothing to load one with
  pictures[name] ??= (() => {
    const texture = new THREE.TextureLoader().load(new URL(`./areas/halls/${name}.jpg`, import.meta.url).href, () => { come[name].value = 1; });
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  })();
  return pictures[name];
}

const VERTEX = `
attribute vec4 ink;
attribute vec4 trait;
attribute vec4 lampA;
attribute vec4 lampB;
varying vec4 vLampA;
varying vec4 vLampB;
invariant gl_Position;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vAt = world.xyz;
  vFace = mat3(modelMatrix) * normal;
  vLaid = uv;
  vInk = ink;
  vTrait = trait;
  vLampA = lampA;
  vLampB = lampB;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const f = (v) => Number(v).toFixed(4);
const ROOM = `
uniform sampler2D wear;
uniform sampler2D slope;
uniform float worn;
uniform float leant;
uniform float airTime;
uniform float airWash;
uniform float airShine;
uniform float airBeat;
varying vec4 vLampA;
varying vec4 vLampB;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
#include <fog_pars_fragment>
vec3 AMBER, GREEN, LAMP;
void tones() {
  AMBER = mix(vec3(1.0, 0.53, 0.18), vec3(0.12, 0.56, 0.62), airWash) * airShine * mix(1.0, 0.5, airWash);   // the wall's own (shell-light.js)
  GREEN = vec3(0.1, 0.85, 0.55) * mix(0.8 + 0.2 * airBeat, 1.5, airWash);
  LAMP = mix(vec3(1.0, 0.7, 0.38), vec3(0.5, 0.75, 0.55), 0.6 * airWash) * mix(1.0, airShine, 0.6);
}
// What the wall of roundels and the dome over it throw on a face: most near the wall and turned to it.
vec3 fromWall(vec3 p, vec3 n) {
  float r = length(p.xz);
  vec3 o = vec3(p.x, 0.0, p.z) / max(r, 1e-3);
  float off = max(${f(WALL)} - r, 0.1);
  float out1 = dot(n, o);
  return AMBER * ((0.5 + 0.5 * out1) * 0.62 / (0.75 + off * 0.5) + 0.14 * (0.7 + 0.3 * n.y) + 0.13 * max(-out1, 0.0));   // and what faces in has the whole far side of the room before it
}
// What a look off a smooth face meets: the rotor, and the roundels in their panels, spread by how rough it is.
vec3 mirrored(vec3 p, vec3 R, float blur, float keen) {
  vec3 got = vec3(0.0);
  float q = dot(R.xz, R.xz) + 1e-4;
  float b = dot(p.xz, R.xz) / q;
  if (b < 0.0) {
    vec3 c = p - R * b;
    float s = 0.17 + blur * -b * 0.4;
    float tall = smoothstep(0.75 - s, 1.15 + s, c.y) * (1.0 - smoothstep(4.1 - s, 4.5 + s, c.y));
    got += GREEN * tall * exp(-dot(c.xz, c.xz) / (s * s)) * 0.55 * keen * pow(0.17 / s, 1.4);
  }
  float rad = ${f(WALL)};
  float t = 1.0;
  vec3 h = p;
  for (int i = 0; i < 2; i++) {
    t = -b + sqrt(max(b * b - (dot(p.xz, p.xz) - rad * rad) / q, 0.0));
    h = p + R * t;
    rad = clamp(${f(WALL)} - max(h.y - ${f(EAVE)}, 0.0) * ${f((WALL - CANOPY.r) / (CANOPY.y - EAVE))}, 1.1, ${f(WALL)});
  }
  if (h.y < ${f(PIT)}) return got;
  float turn = atan(h.x, h.z) * ${f(24 / TAU)};
  float across = (fract(turn + 0.5) - 0.5) * ${f(TAU / 24)} * max(rad, 3.0);
  float up = (fract((h.y + 0.545) / 0.57 + 0.5) - 0.5) * 0.57;
  float wide = 0.011 + pow(blur * min(t, 9.0) * 0.3, 2.0);
  float side = abs(across) - 0.36;
  float own = fract(sin(floor(turn + 0.5) * 7.7 + floor((h.y + 0.545) / 0.57 + 0.5) * 3.1 + step(0.0, across)) * 437.5);
  float lens = exp(-(side * side + up * up) / wide) * 0.011 / wide * (0.55 + 0.75 * own);
  float shelf = 1.0 - 0.8 * smoothstep(0.24, 0.1, abs(h.y - 1.35));
  got += AMBER * (lens * 4.2 * shelf + 0.1 + 0.07 * exp(-side * side * 9.0)) * smoothstep(${f(PIT)}, ${f(PIT + 0.3)}, h.y);
  return got;
}
// Shade where things stand on the floors: round the struts' feet, the console and the seat, under the gallery.
float stood(vec3 p, float up) {
  float open = 1.0;
  if (up > 0.5 && p.y < ${f(PIT + 0.1)}) {
${STRUTS.map(({ a, r }) => `    open *= mix(0.3, 1.0, smoothstep(0.3, 1.05, distance(p.xz, vec2(${f(r * Math.sin(a))}, ${f(r * Math.cos(a))}))));`).join('\n')}
    float r = length(p.xz);
    float a = atan(p.x, p.z);
    open *= mix(1.0, 0.62, smoothstep(${f(PERCH.r0 - 0.5)}, ${f(PERCH.r0 + 0.6)}, r) * smoothstep(${f(PERCH.end - 0.12)}, ${f(PERCH.end + 0.12)}, a) * smoothstep(${f(GALLERY.end + 0.12)}, ${f(GALLERY.end - 0.12)}, a));
  } else if (up > 0.5 && abs(p.y) < 0.08) {
    open *= mix(0.3, 1.0, smoothstep(0.75, 1.75, length(p.xz)));
    open *= mix(0.45, 1.0, smoothstep(0.2, 0.62, distance(p.xz, vec2(${f(BENCH[0])}, ${f(BENCH[1])}))));
  }
  return open;
}
// Where feet have gone these nine hundred years.
float trodden(vec3 p) {
  float r = length(p.xz);
  float way = exp(-p.x * p.x / 0.16) * step(1.0, p.z);
  if (p.y < ${f(PIT + 0.1)}) return max(exp(-pow((r - 5.5) / 0.5, 2.0)), exp(-p.x * p.x / 0.3) * step(p.z, -4.5));
  if (p.y > 1.5) return exp(-pow((r - 5.7) / 0.5, 2.0));
  return max(way, exp(-pow((r - 1.95) / 0.42, 2.0)));
}
vec3 lightOn(vec3 p, vec3 N, vec3 G, vec3 V, vec3 base, float metal, float gloss, float open, vec3 near, float dirt) {
  vec3 body = base * (1.0 - 0.45 * metal);
  vec3 shine = mix(vec3(0.04), base, metal);
  float power = exp2(1.5 + 7.5 * gloss);
  float hard = 0.25 + 2.6 * gloss * gloss;
  vec3 got = body * fromWall(p, N) * open * mix(1.55, 2.3, step(0.8, G.y));
  // The rotor and the lit desk under it.
  vec3 L = vec3(0.0, clamp(p.y + 0.8, 1.15, 3.6), 0.0) - p;
  float d = length(L);
  L /= d;
  float on = max(dot(N, L), 0.0);
  float glint = pow(max(dot(N, normalize(L + V)), 0.0), power) * hard;
  got += GREEN * (0.62 / (0.6 + 0.55 * d * d)) * (body * on * mix(0.55, 1.5, smoothstep(0.05, 0.4, metal)) + shine * glint * 0.5) * open;
  // The canopy's rings of small lamps overhead, and on the pit's floor and what lies by its wall the hooded
  // lamps at the feet of the two ribs either side (shell-light.js).
  vec3 o = vec3(p.x, 0.0, p.z) / max(length(p.xz), 1e-3);
  L = vec3(0.0, 4.3, 0.0) + o * 1.5 - p;
  d = length(L);
  L /= d;
  on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.25, dot(G, L));
  got += LAMP * (1.7 / (1.6 + 0.5 * d * d)) * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.4 * step(0.001, on)) * open;
  if (p.y < ${f(PIT + 0.9)} && p.y > ${f(PIT - 0.02)} && dot(p.xz, p.xz) > 26.0) {
    float turn = atan(p.x, p.z) / ${f(FOOT.every)} - 0.5;
    for (int i = 0; i < 2; i++) {
      float a = (floor(turn) + float(i) + 0.5) * ${f(FOOT.every)};
      if (abs(mod(a + 3.14159, 6.28318) - 3.14159) < ${f(FOOT.clear)}) continue;
      L = vec3(sin(a) * ${f(FOOT.r)}, ${f(FOOT.y)}, cos(a) * ${f(FOOT.r)}) - p;
      d = length(L);
      L /= d;
      on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.2, dot(G, L));
      got += LAMP * vec3(1.0, 0.82, 0.62) * (0.3 / (0.06 + d * d) * smoothstep(2.6, 0.3, d)) * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.4 * step(0.001, on)) * mix(open, 1.0, 0.25);
    }
  }
  for (int i = 0; i < 2; i++) {
    vec4 one = i == 0 ? vLampA : vLampB;
    if (one.w <= 0.0) continue;
    vec3 to = one.xyz - p;
    float away = dot(to, to);
    if (away > 7.0) continue;
    float l = sqrt(away);
    to /= l;
    float fall = 1.0 - l / ${f(REACH)};
    fall = fall * fall * one.w * 0.62 / (0.05 + away);
    float face = max(dot(N, to), 0.0) * smoothstep(-0.05, 0.2, dot(G, to));
    float spark = pow(max(dot(N, normalize(to + V)), 0.0), power) * hard * step(0.001, face);
    got += LAMP * fall * (body * face + shine * spark * 0.5) * mix(open, 1.0, 0.25);
  }
  got += near * (body * 1.5 + shine * (0.25 + 0.5 * gloss)) * mix(open, 1.0, 0.5);
  float skim = pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 sheen = shine + (1.0 - shine) * skim * gloss * 0.8;
  // A floor trodden flat gives its look back truer than its every dent would.
  vec3 M1 = G.y > 0.8 ? normalize(mix(G, N, 0.45)) : N;
  got += mirrored(p, reflect(-V, M1), 0.06 + 0.55 * (1.0 - gloss) + 0.15 * dirt, G.y > 0.8 ? 3.0 : 1.0) * (sheen * 1.5 + 0.03) * open * (0.3 + 1.1 * gloss) * (1.0 - 0.6 * dirt) * mix(0.3, 1.0, smoothstep(0.05, 0.4, metal));
  return got;
}
vec3 under(float warm) { return warm < 0.0 ? mix(vec3(0.3, 0.74, 0.56), GREEN, airWash) * -warm : AMBER * mix(1.0, 1.8, airWash) * warm; }
`;

// Metal, tread plate, foam, print, and what burns.
const FRAGMENT = ROOM + `
uniform sampler2D print;
void main() {
  tones();
  vec3 N = normalize(vFace);
  vec3 way = cameraPosition - vAt;
  float far = length(way);
  vec3 V = way / far;
  vec3 dx = dFdx(vAt), dy = dFdy(vAt);
  vec2 ux = dFdx(vLaid), uy = dFdy(vLaid);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  vec3 T = r1 * ux.x + r2 * uy.x;
  vec3 B = r1 * ux.y + r2 * uy.y;
  float size = max(dot(T, T), dot(B, B));
  T *= inversesqrt(max(size, 1e-20));
  B *= inversesqrt(max(size, 1e-20));
  float glass = vTrait.z;
  vec3 got;
  if (glass > 3.5) {
    // Frosted covers over the lamps. Falloff toward the frame, green in flight.
    vec2 uv = abs(vLaid);
    float core = 1.0 - smoothstep(0.12, 0.98, length(uv));
    got = vInk.rgb * mix(vec3(1.0), GREEN, 0.65 * airWash) * (0.05 + 10.0 * core * core) * airShine;
  } else if (glass > 2.5) {
    got = mix(vInk.rgb * vInk.rgb, vInk.rgb * GREEN, 0.7 * airWash) * 1.5 * mix(1.0, airShine, 0.7);
  } else if (glass > 0.5) {
    // Glass pressed in rings over a light set behind it.
    float d = length(vLaid);
    vec2 slid = vLaid + vec2(dot(V, T), dot(V, B)) * 0.42;
    float core = exp(-dot(slid, slid) * 2.4);
    float ring = 0.5 + 0.5 * cos(d * 30.0);
    got = LAMP * LAMP * (0.8 + 2.6 * core) * mix(0.35, 1.0, smoothstep(1.02, 0.7, d)) * mix(1.0, 0.78 + 0.34 * ring, 0.3) * vInk.rgb;
    got += pow(1.0 - max(dot(N, V), 0.0), 4.0) * LAMP * 0.15;
  } else {
    float open = clamp(vTrait.w, 0.0, 1.0);
    vec3 base = vInk.rgb;
    float metal = vTrait.x;
    float gloss = vTrait.y;
    vec3 G = N;
      vec3 marks = mix(vec3(0.0, 0.25, 0.1), texture2D(wear, vLaid / 1.6).rgb, worn);
      vec3 lean = mix(vec3(0.0, 0.0, 1.0), texture2D(slope, vLaid / 1.6).xyz * 2.0 - 1.0, leant);
      float trod = G.y > 0.8 ? trodden(vAt) * (0.75 + 0.5 * marks.b) : 0.0;
      float grime = 0.0;
      if (glass < -3.5) {
        // Old vinyl: soiled where the cover folds and where hands and coats rub, its colour gone in patches, creased all over.
        vec3 stain = mix(vec3(0.0, 0.25, 0.1), texture2D(wear, vLaid * 0.9 + 0.31).rgb, worn);
        vec3 rub = mix(vec3(0.0, 0.25, 0.1), texture2D(wear, vLaid * 3.1).rgb, worn);
        lean = mix(vec3(0.0, 0.0, 1.0), texture2D(slope, vLaid * 1.3).xyz * 2.0 - 1.0, leant);
        lean.xy *= 0.7;
        trod = 0.0;
        grime = clamp(0.75 * smoothstep(0.2, 0.75, stain.g) + 0.45 * smoothstep(0.35, 0.8, rub.g) + 0.9 * (1.0 - open), 0.0, 1.0);
        base = mix(base, base * vec3(0.42, 0.37, 0.3), grime * 0.72);
        base = mix(base, base * 1.15 + 0.03, rub.b * 0.5);
        marks = vec3(0.0);
      } else if (glass < -2.5) {
        // The handrails have been rubbed smooth.
        lean.xy *= 0.25;
        marks.g *= 0.6;
        trod = 0.0;
      } else if (glass < -1.5) {
        base = texture2D(print, vLaid).rgb;
        lean = vec3(0.0, 0.0, 1.0);
        trod = 0.0;
      } else if (glass < -0.5) {
        // Raised lozenges, each lying across its neighbours.
        vec2 at = vLaid * 21.0;
        vec2 cell = fract(at) - 0.5;
        float turn = mod(floor(at.x) + floor(at.y), 2.0) * 2.0 - 1.0;
        vec2 q = vec2(cell.x + turn * cell.y, cell.y - turn * cell.x) * 0.7071;
        float e = length(q * vec2(2.1, 7.2));
        float up = 1.0 - smoothstep(0.78, 1.0, e);
        float fade = exp(-far * 0.2);
        vec2 grad = q * vec2(4.4, 51.0) / max(e, 0.05) * smoothstep(0.6, 0.85, e) * (1.0 - smoothstep(0.95, 1.12, e));
        grad = vec2(grad.x - turn * grad.y, grad.y + turn * grad.x) * 0.7071;
        lean.xy += grad * 0.022 * fade * (1.0 - 0.45 * trod);
        base *= mix(1.0, mix(0.55, 1.5, up), fade * (1.0 - 0.3 * trod));
        open *= mix(1.0, 0.75 + 0.25 * up, fade);
        gloss += 0.16 * up * fade;
      }
      gloss = mix(gloss, 0.8, trod * 0.6);
      base = mix(base, base * 1.5 + 0.02, trod * 0.5);
      float dirt = clamp(marks.g * 0.72 + (1.0 - open) * 0.5 - trod * 0.6, 0.0, 1.0);
      if (metal < 0.2) dirt *= 0.25;
      gloss -= 0.3 * grime;
      float green = smoothstep(0.3, 0.9, marks.r * 0.8 + (1.0 - open) * 0.3) * smoothstep(0.4, 0.75, metal) * (1.0 - trod);
      base = mix(base, vec3(0.1, 0.17, 0.13), green * 0.25);
      base = mix(base, vec3(0.03, 0.021, 0.014), dirt * 0.66);
      base = mix(base, base * 1.7 + 0.025, marks.b * 0.45 * open);
      metal *= 1.0 - 0.6 * dirt - 0.35 * green;
      gloss = clamp(gloss + 0.14 * marks.b - 0.34 * dirt - 0.25 * green, 0.04, 0.95);
      lean.xy *= mix(1.0, 0.4, smoothstep(0.5, 0.78, vTrait.y));
    #ifdef PLAIN
      lean = vec3(0.0, 0.0, 1.0);
    #endif
    lean.xy *= clamp(5.0 / far, 0.0, 1.0);
    gloss *= 1.0 - 0.5 * clamp(length(fwidth(lean.xy)) * 1.6 - 0.2, 0.0, 1.0);   // where its dents are finer than a pixel they are a dullness, not a glitter
    N = normalize(T * lean.x + B * lean.y + N * max(lean.z, 0.2));
    open *= stood(vAt, G.y);
    got = lightOn(vAt, N, G, V, base, metal, gloss, open, under(vInk.a), dirt);
    if (glass < -3.5) {
      // Pale vinyl takes up the console's green on whatever is turned to it.
      vec3 desk = vec3(0.0, 1.6, 0.0) - vAt;
      float off = length(desk);
      got += base * GREEN * (1.5 / (0.6 + off * off)) * max(dot(N, desk / off) + 0.1, 0.0) * open;
    } else if (glass < -2.5) {
      // The canopy's light, a long pale line on the upper side of the pipe.
      float streak = reflect(-V, N).y - 0.5;
      got += vec3(0.15, 0.139, 0.137) * exp(-streak * streak * 15.0) * airShine;
    }
  }
  gl_FragColor = vec4(max(got, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// A grating: bearing bars standing on edge along v, thinner bars across them.
const GRATE = ROOM + `
// One set of bars along the look: x how much of the pixel is the bars' tops, y their sides, z how deep the side is met.
vec3 barred(float at, float slant, float pitch, float wide, float deep) {
  float x = at / pitch;
  float w = max(fwidth(x), 1e-4);
  float c = x - floor(x + 0.5);
  float hw = 0.5 * wide / pitch;
  float a = abs(c);
  float s = max(abs(slant), 1e-3);
  float gap = c * slant < 0.0 ? a - hw : 1.0 - a - hw;
  float t = max(gap, 0.0) * pitch / s;
  vec3 near = vec3(clamp((hw - a) / w + 0.5, 0.0, 1.0), clamp((deep - t) * s / (pitch * w) + 0.5, 0.0, 1.0), min(t / deep, 1.0));
  float full = 2.0 * hw;
  vec3 all = vec3(full, min(1.0, s * deep / pitch), min(0.5, 0.5 * pitch / (s * deep)));   // the lower one looks the less far down their sides one sees
  return mix(near, all, smoothstep(0.35, 0.9, w));
}
void main() {
  tones();
  vec3 N = normalize(vFace);
  vec3 way = cameraPosition - vAt;
  float far = length(way);
  vec3 V = way / far;
  bool below = dot(V, N) < 0.0;
  vec3 dx = dFdx(vAt), dy = dFdy(vAt);
  vec2 ux = dFdx(vLaid), uy = dFdy(vLaid);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  vec3 T = normalize(r1 * ux.x + r2 * uy.x);
  vec3 B = normalize(r1 * ux.y + r2 * uy.y);
  float steep = max(abs(dot(V, N)), 0.02);
  vec2 slant = -vec2(dot(V, T), dot(V, B)) / steep;
  // Shallow welded wire stays open at an angle where deep stair grating closes up.
  // The stair's net is thinner and wider still, so from under it the wall behind shows through.
  bool fine = vTrait.z > 0.5;
  bool net = vTrait.z > 1.5;
  vec3 along = net ? vec3(0.05, 0.0024, 0.0016) : fine ? vec3(0.022, 0.0036, 0.005) : vec3(0.046, 0.0095, 0.036);
  vec3 across = net ? vec3(0.1, 0.0024, 0.0016) : fine ? vec3(0.068, 0.004, 0.003) : vec3(0.138, 0.0105, 0.014);
  vec3 u = barred(vLaid.x, slant.x, along.x, along.y, along.z);
  vec3 v = barred(vLaid.y, slant.y, across.x, across.y, across.z);
  float top = max(u.x, v.x);
  float side = max(u.y, v.y);
  float deep = u.y > v.y ? u.z : v.z * across.z / along.z;
  float cover = top + (1.0 - top) * side;
  if (cover < 0.01) discard;
  vec3 marks = mix(vec3(0.0, 0.25, 0.1), texture2D(wear, vLaid / 1.6).rgb, worn);
  vec3 face = below ? -N : N;
  float trod = N.y > 0.8 && !below ? trodden(vAt) : 0.0;
  float dirt = clamp(marks.g * 0.7 - trod * 0.5, 0.0, 1.0);
  vec3 base = mix(vInk.rgb, vec3(0.03, 0.021, 0.014), dirt * 0.6);
  base = mix(base, base * 1.6 + 0.03, clamp(trod * 0.6 + marks.b * 0.4, 0.0, 1.0));
  float open = vTrait.w * stood(vAt, below ? 0.0 : N.y);
  vec3 glow = fine ? vec3(0.0) : under(vInk.a);
  vec3 lip = lightOn(vAt, face, face, V, base, vTrait.x, clamp(vTrait.y + 0.2 * trod - 0.3 * dirt, 0.05, 0.95), open, below ? glow * 0.5 : vec3(0.0), dirt);
  float low = below ? 1.0 - deep : deep;
  vec3 wall = base * (fromWall(vAt, normalize(T * -sign(slant.x) + face * 0.5)) * (1.0 - low) * 0.9 * open + glow * (0.2 + 1.3 * low * low)) ;
  vec3 got = (lip * top + wall * (1.0 - top) * side) / cover;
  if (fine) {
    // Light scattered off the edges of the wires over the white boxes.
    float bloom = 1.0 - smoothstep(0.04, 0.37, abs(length(vAt.xz) - 2.50));
    got += vec3(1.0, 0.88, 0.82) * bloom * bloom * vInk.a * airShine;
    got += vec3(0.018, 0.02, 0.03) * top * open * airShine;
  }
  gl_FragColor = vec4(max(got, vec3(0.0)), cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

let made = null;
export function finishes() {
  if (made) return made;
  const one = (name, maps, fragment, defines = {}, more = {}) => {
    const material = new THREE.ShaderMaterial({
      name: `tardis-iron-${name}`,
      defines: plain ? { ...defines, PLAIN: '' } : defines,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        wear: { value: picture(`${maps}-wear`) }, slope: { value: picture(`${maps}-slope`) }, worn: come[`${maps}-wear`], leant: come[`${maps}-slope`],
        airTime: air.time, airWash: air.wash, airShine: air.shine, airBeat: air.beat, print: { value: null },
      },
      vertexShader: VERTEX,
      fragmentShader: fragment,
      fog: true,
      ...more,
    });
    return material;
  };
  made = {
    // The depth of all of it, drawn before its look, so what a plate hides is never worked out.
    first: new THREE.ShaderMaterial({ name: 'tardis-iron-first', vertexShader: 'invariant gl_Position; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vec4 mvPosition = viewMatrix * world; gl_Position = projectionMatrix * mvPosition; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false }),
    metal: one('metal', 'metal', FRAGMENT),
    grate: one('grate', 'metal', GRATE, {}, { transparent: true, side: THREE.DoubleSide }),
  };
  return made;
}

///////////////
// Building
///////////////

// The floors' own frame, x and y along the floor and z up, turned into the room.
export const FLAT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
export const flat = ([x, y, z]) => [x, -z, y];       // a point of the room in that frame
// The frame at bearing 'a', 'r' out from the middle and 'y' up: its y outward, z up, x across.
export function sector(a, r = 0, y = 0) {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(-c, 0, s), new THREE.Vector3(s, 0, c), new THREE.Vector3(0, 1, 0)).setPosition(r * s, y, r * c);
}
// The frame of a face: z the way it looks out, y as near up as can be, its middle at 'at'.
export function facing(at, out, upward = [0, 1, 0]) {
  const z = new THREE.Vector3(...out).normalize();
  const x = new THREE.Vector3(...upward).cross(z).normalize();
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(...at);
}
// The frame running from a to b: y along it, z as near up as can be.
export function between(a, b, upward = [0, 1, 0]) {
  const y = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
  const x = y.clone().cross(new THREE.Vector3(...upward)).normalize();
  return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(...a);
}

// Give each piece of a pile its two lamps. A long one, a pipe or a rim that passes many, takes instead what
// all of them throw on each of its points, added to what it has from the lights under it.
const [here, over] = [new THREE.Vector3(), new THREE.Box3()];
function light(geometry, all, parent) {
  const count = all.position.length / 3;
  const [a, b] = [new Float32Array(count * 4), new Float32Array(count * 4)];
  parent.updateWorldMatrix(true, false);
  const near = spots.map(([x, y, z, k]) => [...here.set(x, y, z).applyMatrix4(parent.matrixWorld.clone().invert()).toArray(), k, x, y, z]);
  const ink = geometry.attributes.ink;
  for (const [from, to] of all.pieces) {
    over.makeEmpty();
    for (let i = from; i < to; i += 1) over.expandByPoint(here.fromArray(all.position, i * 3));
    const long = over.getSize(here).length();
    const apart = ([x, y, z]) => over.distanceToPoint(here.set(x, y, z));
    if (long > 3.2) {
      for (let i = from; i < to; i += 1) for (const [x, y, z, k] of near) {
        const [dx, dy, dz] = [x - all.position[i * 3], y - all.position[i * 3 + 1], z - all.position[i * 3 + 2]];
        const d = Math.hypot(dx, dy, dz);
        if (d > REACH || ink.getW(i) < 0) continue;
        const on = Math.max(0, (dx * all.normal[i * 3] + dy * all.normal[i * 3 + 1] + dz * all.normal[i * 3 + 2]) / d);
        ink.setW(i, Math.min(2.5, ink.getW(i) + ((1 - d / REACH) ** 2 * k * 0.5 * on) / (0.05 + d * d)));
      }
      continue;
    }
    const best = near.map((one) => [one, apart(one)]).filter(([, d]) => d < REACH).sort((p, q) => q[0][3] / (0.1 + q[1] ** 2) - p[0][3] / (0.1 + p[1] ** 2)).slice(0, 2);
    best.forEach(([[, , , k, x, y, z]], n) => { for (let i = from; i < to; i += 1) (n ? b : a).set([x, y, z, k], i * 4); });
  }
  geometry.setAttribute('lampA', new THREE.BufferAttribute(a, 4));
  geometry.setAttribute('lampB', new THREE.BufferAttribute(b, 4));
}

// Everything cast is gathered here by its finish and drawn as one mesh to each. 'glows' are the lights a
// piece stands by, [x0, y0, z0, x1, y1, z1, strength] in its own frame (under nought a cold one): what each
// point takes from them is worked out as it is laid. With 'keep' what it comes to is kept by its name, which must
// then be this yard's alone: a second build lays nothing again and draws the first one's (once.js).
export function yard(parent, name, { keep = false } = {}) {
  const held = keep ? known(name) : null;
  const piles = {};
  let laid = 0;
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const out = {
    put(kind, matrix, build, glows = [], more = 0) {
      if (held) return;
      const c = cast(99, false);
      build(c);
      const geometry = c.done(false);
      const { position, normal, uv, ink, trait } = geometry.attributes;
      const into = (piles[kind] ??= { pieces: [], position: [], normal: [], uv: [], ink: [], trait: [], index: [] });
      const base = into.position.length / 3;
      const turn = new THREE.Matrix3().getNormalMatrix(matrix);
      laid += 1;
      const [du, dv] = [Math.floor(hash(laid * 1.7) * 40) * (2 / 21), Math.floor(hash(laid * 2.9) * 40) * (2 / 21)];
      for (let i = 0; i < position.count; i += 1) {
        p.fromBufferAttribute(position, i);
        n.fromBufferAttribute(normal, i);
        let warm = ink.getW(i) + more;
        for (const [x0, y0, z0, x1, y1, z1, k] of glows) {
          const [ex, ey, ez] = [x1 - x0, y1 - y0, z1 - z0];
          const u = Math.min(1, Math.max(0, ((p.x - x0) * ex + (p.y - y0) * ey + (p.z - z0) * ez) / (ex * ex + ey * ey + ez * ez || 1)));
          const [lx, ly, lz] = [x0 + ex * u - p.x, y0 + ey * u - p.y, z0 + ez * u - p.z];
          const d = Math.hypot(lx, ly, lz) + 1e-4;
          warm += (k * (0.18 + 0.82 * Math.max(0, (n.x * lx + n.y * ly + n.z * lz) / d))) / (1 + (d / 0.16) ** 2);
        }
        p.applyMatrix4(matrix);
        n.applyMatrix3(turn).normalize();
        into.position.push(p.x, p.y, p.z);
        into.normal.push(n.x, n.y, n.z);
        const own = trait.getZ(i) > 0.5 || trait.getZ(i) < -1.5;
        into.uv.push(uv.getX(i) + (own ? 0 : du), uv.getY(i) + (own ? 0 : dv));
        into.ink.push(ink.getX(i), ink.getY(i), ink.getZ(i), Math.min(2.5, Math.max(-2.5, warm)));
        into.trait.push(trait.getX(i), trait.getY(i), trait.getZ(i), trait.getW(i));
      }
      for (let i = 0; i < geometry.index.count; i += 1) into.index.push(base + geometry.index.getX(i));
      into.pieces.push([base, into.position.length / 3]);
      geometry.dispose();
    },
    metal(matrix, build, glows) { out.put('metal', matrix, build, glows); },
    // A stretch of grating over the outline 'points' of a floor's frame, its bars along y ('turned': along x);
    // 'glow' how hard the light under it burns.
    grate(matrix, points, { glow = 0.8, turned = false, m = M.slat, open = 1, z = 0 } = {}) {
      out.put('grate', matrix, (c) => {
        const ids = points.map(([x, y]) => c.vertex([x, y, z], [0, 0, 1], turned ? [y, x] : [x, y], m, open));
        for (let i = 1; i < ids.length - 1; i += 1) c.tri(ids[0], ids[i], ids[i + 1]);
      }, [], glow);
    },
    // Drawn: each finish as one mesh; 'more' names finishes of a builder's own.
    done(more = {}) {
      const finish = { ...finishes(), ...more };
      const meshes = {};
      const cast = Object.entries(piles).map(([kind, all]) => {
        const geometry = new THREE.BufferGeometry();
        for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4], ['trait', 4]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(all[key], size));
        light(geometry, all, parent);
        geometry.setIndex(all.index);
        if (kind === 'metal' && !plain) for (const k of [0, 1]) geometry.addGroup(0, all.index.length, k);
        return [kind, geometry];
      });
      if (held) parent.updateWorldMatrix(true, false);
      else if (keep) once(name, () => cast.map(([kind, geometry]) => [kind, numbers(geometry)]));
      for (const [kind, geometry] of held ? held.map(([kind, all]) => [kind, solid(all)]) : cast) {
        const twice = kind === 'metal' && !plain;   // a builder's own finish is drawn at one go
        const mesh = new THREE.Mesh(geometry, twice ? [finish.first, finish[kind]] : finish[kind]);
        mesh.name = `${name}-${kind}`;
        if (kind === 'grate') mesh.renderOrder = -1;    // before whatever else is seen through, so a glow this side of it stays
        parent.add(mesh);
        meshes[kind] = mesh;
      }
      return meshes;
    },
  };
  return out;
}

///////////////
// Outlines
///////////////

const area = (points) => points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0) / 2;
// The part of an outline on the left of the line from a to b.
function left(points, a, b) {
  const side = ([x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const got = [];
  points.forEach((q, i) => {
    const r = points[(i + 1) % points.length];
    const [s, t] = [side(q), side(r)];
    if (s >= 0) got.push(q);
    if ((s > 0 && t < 0) || (s < 0 && t > 0)) { const u = s / (s - t); got.push([q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u]); }
  });
  return got.filter((q, i) => { const r = got[(i + 1) % got.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });
}
// An outline with another cut out of it, as outlines that bulge everywhere (both anticlockwise).
export function minus(points, hole, least = 1e-5) {
  const got = [];
  let rest = points;
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length];
    const out = left(rest, b, a);
    if (out.length > 2 && area(out) > least) got.push(out);
    rest = left(rest, a, b);
  });
  return got;
}
export const cutAll = (points, holes) => holes.reduce((parts, hole) => parts.flatMap((part) => minus(part, hole)), [points]);
// Whether an outline is wide enough everywhere to bevel by d.
const broad = (points, d) => area(points) > 0.01 && area(inside(points)(d)) > 0.3 * area(points);

///////////////
// Pieces
///////////////

// A plate of the deck let in with its neighbours, a hair's gap round it, bolted at its corners.
export function plate(c, points, m = CAST.tread, { bolts = true, z = 0, gap = 0.004, tone = null } = {}) {
  if (!broad(points, gap + 0.012)) {                 // a sliver, too thin to bevel: a flat strip
    const ids = points.map(([x, y]) => c.vertex([x, y, z - 0.002], [0, 0, 1], [x, y], CAST.iron, 0.6));
    for (let i = 1; i < ids.length - 1; i += 1) c.tri(ids[0], ids[i], ids[i + 1]);
    return;
  }
  const own = shade(m, tone ?? 0.86 + 0.28 * hash(points[0][0] * 7.1 + points[0][1] * 3.3 + points[1][0]));
  c.slab(inside(points)(gap), z - 0.03, z, own, 0.008, CAST.steel);
  const bed = inside(points)(-0.004).map(([x, y]) => c.vertex([x, y, z - 0.028], [0, 0, 1], [x, y], CAST.deep, 0.12));   // the bed it lies on, lapping under its neighbours', dark in the gaps
  for (let i = 1; i < bed.length - 1; i += 1) c.tri(bed[0], bed[i], bed[i + 1]);
  if (!bolts || plain) return;
  const in5 = inside(points)(0.052);
  in5.forEach(([x, y], i) => {
    const [u, v] = in5[(i + 1) % in5.length];
    if (Math.hypot(u - x, v - y) < 0.12) return;
    c.turned(x, y, [[0.015, z + 0.0006, CAST.deep, 0.4], [0.012, z + 0.003, CAST.steel, 1], [0, z + 0.0034, CAST.steel, 1]], 7);
  });
}
// The frame a grating lies in; gives the outline inside it.
export function framed(c, points, w = 0.035, m = CAST.iron, z = 0) {
  const shape = inside(points);
  c.steps(shape, [[-0.007, z - 0.032, CAST.deep, 0.12], [0.003, z - 0.032, CAST.deep, 0.12], [0.003, z - 0.006, m, 0.6], [0.009, z, CAST.edge, 1], [w, z, m, 1], [w + 0.004, z - 0.004, CAST.edge, 1], [w + 0.004, z - 0.045, CAST.deep, 0.4]], false);
  return shape(w + 0.004);
}
// A square-edged girder from a to b, two flanges and a web between, 'w' wide and 'h' deep, its top flange up.
export function girder(at, a, b, w, h, m = CAST.iron, glows) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  at.metal(between(a, b), (c) => {
    const t = Math.min(0.014, h * 0.2);
    const slab = (x0, x1, z0, z1, top) => {
      c.quad([x0, 0, z1], [x1, 0, z1], [x1, long, z1], [x0, long, z1], top ? CAST.edge : m, top ? 0.8 : 0.5);
      c.quad([x0, long, z0], [x1, long, z0], [x1, 0, z0], [x0, 0, z0], m, 0.7);
      c.quad([x1, 0, z0], [x1, long, z0], [x1, long, z1], [x1, 0, z1], m, 0.9);
      c.quad([x0, long, z0], [x0, 0, z0], [x0, 0, z1], [x0, long, z1], m, 0.9);
    };
    slab(-w / 2, w / 2, h / 2 - t, h / 2, true);
    slab(-w / 2, w / 2, -h / 2, -h / 2 + t, false);
    slab(-0.006, 0.006, -h / 2 + t, h / 2 - t, false);
    for (const s of [0, 1]) {                         // its ends
      const y = s * long;
      const cap = (x0, x1, z0, z1) => (s ? c.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], m, 0.8) : c.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, 0.8));
      cap(-w / 2, w / 2, h / 2 - t, h / 2);
      cap(-w / 2, w / 2, -h / 2, -h / 2 + t);
      cap(-0.006, 0.006, -h / 2 + t, h / 2 - t);
    }
  }, glows);
}
// A caged lamp on a face: its cast ring, its domed glass and two bars over it; burns on what is round it.
export function bulkhead(at, matrix, r = 0.055, strength = 1, reach = 0.07) {
  const k = r / 0.055;
  at.metal(matrix, (c) => {
    const round = plain ? 10 : 15;
    c.turned(0, 0, [[r * 1.5, 0, CAST.dull, 0.5], [r * 1.5, 0.012 * k, CAST.bronze, 0.9], [r * 1.38, 0.018 * k, CAST.edge, 1], [r * 1.2, 0.018 * k, CAST.bronze, 1], [r * 1.12, 0.03 * k, CAST.brass, 1], [r, 0.03 * k, CAST.brass, 1]], round, 0);
    c.turned(0, 0, [[r, 0.028 * k, M.lens, 1, 0, r], [r * 0.8, 0.05 * k, M.lens, 1, 0, r], [r * 0.4, 0.066 * k, M.lens, 1, 0, r], [0, 0.07 * k, M.lens, 1, 0, r]], round, 0);
    if (plain) return;
    for (const s of [-1, 1]) c.pipe([[s * r * 0.42, -r * 1.25, 0.02 * k], [s * r * 0.42, -r * 0.8, 0.066 * k], [s * r * 0.42, 0, 0.082 * k], [s * r * 0.42, r * 0.8, 0.066 * k], [s * r * 0.42, r * 1.25, 0.02 * k]], 0.0045 * k, CAST.brass, 5, 8);
  });
  if (strength > 0) {
    const e = matrix.elements;
    lamp(e[12] + e[8] * reach * 2, e[13] + e[9] * reach * 2, e[14] + e[10] * reach * 2, strength);
  }
}
// A round ball, a flange, and other things turned about z, at (x, y, z).
export const ball = (c, x, y, z, r, m, sides = 10) => c.turned(x, y, [0, 0.3, 0.55, 0.78, 0.93, 1].map((u) => { const q = -Math.PI / 2 + u * Math.PI; return [Math.max(0, Math.cos(q) * r), z + Math.sin(q) * r, m, 0.55 + 0.45 * u]; }), sides);

// Small print, one picture for all of it: each 'word' drawn in its own place, and where that is.
const PRINTS = {};
export function prints(list) {
  const [w, h] = [1024, 1024];
  let [x, y, row] = [0, 0, 0];
  for (const [name, pw, ph, draw] of list) {
    if (x + pw > w) { x = 0; y += row; row = 0; }
    PRINTS[name] = { x, y, pw, ph, draw };
    x += pw;
    row = Math.max(row, ph);
  }
  finishes().metal.uniforms.print.value = canvasTex(w, h, (pen) => {
    for (const { x: px, y: py, pw, ph, draw } of Object.values(PRINTS)) {
      pen.save();
      pen.beginPath();
      pen.rect(px, py, pw, ph);
      pen.clip();
      pen.translate(px, py);
      draw(pen, pw, ph);
      pen.restore();
    }
  });
  for (const name of Object.keys(PRINTS)) PRINTS[name].at = [PRINTS[name].x / w, 1 - (PRINTS[name].y + PRINTS[name].ph) / h, PRINTS[name].pw / w, PRINTS[name].ph / h];
}
// A printed plate over x0..x1, y0..y1 of a face at height z.
export function printed(c, name, x0, x1, y0, y1, z) {
  if (!PRINTS[name]?.at) return;                     // the doors by themselves, with no floors built: no lettering yet
  const [u, v, du, dv] = PRINTS[name].at;
  const ids = [[x0, y0, u, v], [x1, y0, u + du, v], [x1, y1, u + du, v + dv], [x0, y1, u, v + dv]].map(([x, y, s, t]) => c.vertex([x, y, z], [0, 0, 1], [s, t], M.print));
  c.tri(ids[0], ids[1], ids[2]);
  c.tri(ids[0], ids[2], ids[3]);
}
export { inside };
