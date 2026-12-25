// How the console room's shell is lit (shell.js, coral.js): each point worked out as it is drawn, as the
// corridors' pieces are (areas/halls/light.js), in the same metal, patina and coral and with the same worn
// surfaces, but by this room's own lamps: the roundels, whose light on the plates is painted round the room
// once (shell.js washes) and falls across the metal's grain from where each stands; the hooded lamps at the
// foot of every rib; the bars of bulbs on the band; and the rotor, a tall green lamp in the middle that lies
// mirrored in whatever is polished. In flight the amber sinks and the green takes the room.
import { THREE } from '../../../storyboard/rig.js';
import { finishes } from './areas/halls/light.js';
import { plain } from './worn.js';

// What idle turns: 'amber' the roundels' and the ribs' lamps, 'rotor' the green, 'wash' how far the room is
// given over to flight, 'ring' the bell's band of light up the wall, 'time' the frame's own seconds.
export const tone = {
  time: { value: 0 }, amber: { value: 1 }, rotor: { value: 1 }, wash: { value: 0 }, ring: { value: -9 },
  haze: { value: new THREE.Color('#140A04') }, thick: { value: 0.018 }, washes: { value: null },
};
export const FOOT = { r: 7.5, y: -0.86, every: Math.PI / 12, clear: 0.2 };   // the ribs' lamps: how far out, how high, one to a rib, none this near the doors' bearing
export const ATLAS = { long: 48.4, tall: 19 };      // metres of wall the painted light covers, round and up

const VERTEX = `
attribute vec4 ink;
attribute vec4 trait;
#ifdef USE_INSTANCING
  attribute vec4 own;                                 // its number, how brightly it burns, and where it stands on the painted light
#else
  attribute vec4 pan;                                 // where it stands on the painted light, how much of it it takes, and its number
#endif
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec4 vPan;
varying float vBurn;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
    vPan = vec4(own.zw, 0.0, own.x);
    vBurn = own.y;
    vLaid = trait.z > 0.5 || trait.z < -1.5 ? uv : uv + vec2(fract(own.x * 7.31), fract(own.x * 3.17));
  #else
    vPan = pan;
    vBurn = 1.0;
    vLaid = uv;
  #endif
  vec4 world = modelMatrix * p;
  vAt = world.xyz;
  vFace = mat3(modelMatrix) * n;
  vInk = ink;
  vTrait = trait;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = `
uniform sampler2D wear;
uniform sampler2D slope;
uniform sampler2D washes;
uniform float per;
uniform float worn;
uniform float leant;
uniform float time;
uniform float amber;
uniform float rotor;
uniform float wash;
uniform float ring;
uniform vec3 haze;
uniform float thick;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec4 vPan;
varying float vBurn;
const vec3 AMBER = vec3(1.0, 0.52, 0.17);
const vec3 GOLD = vec3(1.0, 0.63, 0.26);
const vec3 WARM = vec3(1.0, 0.72, 0.42);
const vec3 GREEN = vec3(0.16, 0.8, 0.6);
float number(float n) { return fract(sin(n * 91.7) * 4375.85); }

void main() {
  vec3 N = normalize(vFace);
  vec3 way = cameraPosition - vAt;
  float far = length(way);
  vec3 V = way / far;
  float beat = 0.96 + 0.04 * sin(time * 0.55 - floor((vAt.y + 0.9) / 0.85) * 0.8);
  float rung = 0.9 * exp(-pow((ring - (vAt.y + 0.9) / 0.85) / 0.7, 2.0));
  float burnt = amber * beat * (1.0 - 0.6 * wash) + rung;
  vec3 glow = mix(AMBER, vec3(0.12, 0.6, 0.85), wash) * burnt;          // the roundels' light
  vec3 lamp = mix(WARM, vec3(0.16, 0.7, 0.8), wash) * burnt;            // the bulbs' and the foot lamps'
  vec3 green = mix(GREEN, vec3(0.14, 0.8, 0.78), wash) * rotor * (0.42 + 0.9 * wash);
  vec3 got;
  float glass = vTrait.z;
  vec3 dx = dFdx(vAt), dy = dFdy(vAt);
  vec2 ux = dFdx(vLaid), uy = dFdy(vLaid);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  vec3 T = r1 * ux.x + r2 * uy.x;
  vec3 B = r1 * ux.y + r2 * uy.y;
  float size = max(dot(T, T), dot(B, B));
  T *= inversesqrt(max(size, 1e-20));
  B *= inversesqrt(max(size, 1e-20));

  if (glass > 2.5) {
    got = vInk.rgb * vInk.rgb * 1.5 * beat * mix(1.0, 0.5, wash);
  } else if (glass > 0.5) {
    // Glass pressed in rings over a light set well behind it: the bright place slides under the rings as
    // one walks by, and dies away toward the rim (areas/halls/light.js).
    bool bulb = glass > 1.5;
    float d = length(vLaid);
    vec2 slid = vLaid + vec2(dot(V, T), dot(V, B)) * 0.42;
    float own = number(vPan.w * 13.7 + vInk.a * 5.3);
    float burn = bulb ? 1.15 : vBurn * (0.62 + 0.5 * own) * (0.96 + 0.04 * sin(time * (0.5 + own) + own * 40.0));
    float core = exp(-dot(slid, slid) * (bulb ? 1.5 : 3.2));
    float rings = 0.5 + 0.5 * cos(d * (bulb ? 12.0 : 27.0));
    float rim = smoothstep(1.02, 0.7, d);
    vec3 self = bulb ? mix(vec3(1.0, 0.66, 0.3), vec3(0.3, 0.9, 0.7), wash) : mix(AMBER, vec3(0.12, 0.62, 0.48), wash);
    float lit = amber * beat * mix(1.0, 0.85, wash) + rung;
    got = mix(self * self * vec3(1.0, 0.95, 0.75), self * vec3(1.4, 1.42, 1.15), core) * (0.5 + 0.5 * core) + self * vec3(0.7, 1.0, 1.2) * pow(core, 4.0) * 0.6;
    got *= burn * lit * mix(0.32, 1.0, rim) * mix(1.0, 0.78 + 0.34 * rings, bulb ? 0.2 : 0.55) * (bulb ? 0.72 : 1.3);
    got += vec3(0.012, 0.008, 0.005);                                    // one that is out is still brown glass
    float skim = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 R = reflect(-V, N);
    float by = abs(vAt.x * R.z - vAt.z * R.x) / max(length(R.xz), 1e-3);
    got += (skim * 0.35 + 0.05) * green * exp(-by * by * 6.0) * step(0.0, -dot(vAt.xz, R.xz));
    got += skim * lamp * 0.1;
  } else {
    float open = clamp(vTrait.w, 0.0, 1.0);
    vec3 base = vInk.rgb;
    float metal = vTrait.x;
    float gloss = vTrait.y;
    #ifdef CORAL
      const vec3 clean = vec3(0.5, 1.0, 0.0);
    #else
      const vec3 clean = vec3(0.0, 0.25, 0.1);
    #endif
    vec3 marks = mix(clean, texture2D(wear, vLaid / per).rgb, worn);
    #ifdef PLAIN
      vec3 lean = vec3(0.0, 0.0, 1.0);
    #else
      vec3 lean = mix(vec3(0.0, 0.0, 1.0), texture2D(slope, vLaid / per).xyz * 2.0 - 1.0, leant);
    #endif
    if (glass < -2.5) {
      // A ribbed hose: rings round it, along it.
      float turn = vLaid.y * 46.0;
      float fine = clamp(1.6 - fwidth(turn) * 1.4, 0.0, 1.0);
      float c = cos(turn * 6.28318);
      lean = vec3(0.0, -sin(turn * 6.28318) * 0.75 * fine, 1.0);
      open *= mix(0.72, 0.5 + 0.5 * smoothstep(-0.9, 0.5, c), fine);
      marks = clean;
    } else if (glass < -1.5) {
      // A roundel's face, cut in fins like a heat sink's all round (40, 41): the marks run from its middle.
      float r = length(vLaid);
      float turn = atan(vLaid.y, vLaid.x) * 5.72958;                       // thirty-six of them
      float px = (length(dFdx(vLaid)) + length(dFdy(vLaid))) * 0.5 * 5.73 / max(r, 0.1);
      float fine = clamp(1.5 - px * 2.2, 0.0, 1.0);
      float c = fract(turn) - 0.5;
      float up = smoothstep(0.36, 0.2, abs(c));
      vec2 round = vec2(-vLaid.y, vLaid.x) / max(r, 1e-3);
      lean = vec3(round * sign(c) * smoothstep(0.12, 0.26, abs(c)) * smoothstep(0.42, 0.3, abs(c)) * 0.9 * fine, 1.0);
      base *= mix(0.72, mix(0.22, 1.25, up), fine);
      open *= mix(0.75, mix(0.35, 1.0, up), fine);
      marks = mix(clean, texture2D(wear, vLaid * 0.21 + vPan.w * 3.7).rgb, worn);
    }
    // The painted light here: the roundels' (red), the bulbs' (green), and the grime that has run down (blue).
    vec3 laid = vPan.z > 0.0 ? texture2D(washes, vPan.xy).rgb * vPan.z : vec3(0.0);
    #ifdef CORAL
      // On limbs this thick the pores lie shallower than in the corridors' coral, and the grain runs finer between.
      base *= 0.62 + 0.76 * marks.r;
      base = mix(base, base * vec3(0.66, 0.52, 0.38), marks.b * 0.6);
      base = mix(base * vec3(0.62, 0.51, 0.41), base, marks.g);
      base *= 0.86 + 0.28 * texture2D(wear, vLaid * 3.7 / per).r;
      open *= 0.6 + 0.4 * marks.g;
      lean.xy *= 1.35;
    #else
      float dirt = clamp(marks.g * 0.68 + (1.0 - open) * 0.5 + laid.b * 0.75, 0.0, 1.0);
      float verd = smoothstep(0.3, 0.9, marks.r * 0.8 + (1.0 - open) * 0.3 + laid.b * 0.45) * smoothstep(0.4, 0.75, metal);
      base = mix(base, vec3(0.1, 0.2, 0.155), verd * 0.5);
      base = mix(base, vec3(0.03, 0.021, 0.014), dirt * 0.72);
      base = mix(base, base * 1.7 + 0.025, marks.b * 0.45 * open);
      metal *= 1.0 - 0.6 * dirt - 0.35 * verd;
      gloss = clamp(gloss + 0.14 * marks.b - 0.34 * dirt - 0.25 * verd, 0.04, 0.95);
      lean.xy *= mix(1.0, 0.4, smoothstep(0.5, 0.78, vTrait.y));
    #endif
    lean.xy *= clamp(9.0 / far, 0.0, 1.0);
    vec3 G = N;
    N = normalize(T * lean.x + B * lean.y + N * max(lean.z, 0.2));

    vec3 body = base * (1.0 - 0.45 * metal);
    vec3 shine = mix(vec3(0.04), base, metal);
    float power = exp2(1.5 + 7.5 * gloss);
    float hard = 0.25 + 2.6 * gloss * gloss;
    float out1 = length(vAt.xz);
    vec3 outward = vec3(vAt.xz / max(out1, 0.01), 0.0).xzy;

    // From all round: the wall's own glow, and the green off the console.
    vec3 round = glow * (0.06 + 0.03 * N.y) + green * (0.01 + 0.018 * max(-dot(N, outward), 0.0));
    #ifdef CORAL
      // The coral stands in the middle of it: the gold wall behind it, on the side turned to the wall.
      float back = 0.5 + 0.5 * dot(N, outward);
      vec3 pale = mix(glow, lamp * vec3(1.0, 1.02, 1.12), 0.72);
      round = pale * (0.13 + 0.3 * back * back + 0.07 * N.y) + green * 0.008;
    #endif
    vec3 lit = body * round * open;

    // The roundels' light on the plate, across its grain from where they stand.
    if (laid.r + laid.g > 0.001) {
      float even = 1.0;
      #ifndef PLAIN
        const float e = 0.0011;
        vec2 grad = vec2(texture2D(washes, vPan.xy + vec2(e, 0.0)).r - texture2D(washes, vPan.xy - vec2(e, 0.0)).r, (texture2D(washes, vPan.xy + vec2(0.0, e * 2.547)).r - texture2D(washes, vPan.xy - vec2(0.0, e * 2.547)).r));
        vec3 px = vec3(-G.z, 0.0, G.x) + outward.zyx * vec3(1.0, 0.0, -1.0) * 0.02;
        px = normalize(px);
        vec3 py = cross(px, G);
        vec3 from = normalize((px * grad.x + py * grad.y) * 9.0 + G * 0.55);
        even = 0.35 + 1.05 * max(dot(N, from), 0.0);
        lit += shine * glow * laid.r * pow(max(dot(N, normalize(from + V)), 0.0), power * 0.5) * hard * 0.4 * open;
      #endif
      vec3 thickest = mix(glow, mix(GOLD, vec3(0.16, 0.66, 0.9), wash) * burnt, clamp(laid.r * 1.1, 0.0, 1.0));
      lit += (body * 1.5 + shine * 0.35) * (thickest * laid.r * (1.15 + 1.7 * laid.r) + lamp * laid.g * 1.1) * even * mix(open, 1.0, 0.3);
    }
    // A piece's own roundels on it.
    lit += glow * vInk.a * (0.62 + 0.3 * number(vPan.w * 3.3)) * (body * 1.35 + shine * (0.2 + 0.5 * gloss)) * mix(open, 1.0, 0.4);

    // The lamps at the feet of the two ribs either side, up the wall.
    if (vAt.y < 3.2 && out1 > 3.0) {
      float turn = atan(vAt.x, vAt.z) / ${FOOT.every.toFixed(6)} - 0.5;
      for (int i = 0; i < 2; i++) {
        float a = (floor(turn) + float(i) + 0.5) * ${FOOT.every.toFixed(6)};
        if (abs(mod(a + 3.14159, 6.28318) - 3.14159) < ${FOOT.clear.toFixed(2)}) continue;
        vec3 L = vec3(sin(a) * ${FOOT.r.toFixed(2)}, ${FOOT.y.toFixed(2)}, cos(a) * ${FOOT.r.toFixed(2)}) - vAt;
        float d = length(L);
        L /= d;
        float fall = 0.36 / (0.05 + d * d) * smoothstep(3.6, 0.4, d);
        float on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.2, dot(G, L));
        // A lamp this near a face skims it: what it lacks square on, the grain gives back.
        on = on * 0.8 + 0.16;
        lit += lamp * vec3(1.0, 0.82, 0.62) * fall * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.6) * mix(open, 1.0, 0.25);
      }
    }

    // The rotor: the nearest of it to this point, a tall soft lamp.
    {
      vec3 L = vec3(0.0, clamp(vAt.y, 1.4, 4.1), 0.0) - vAt;
      float d = length(L);
      L /= d;
      float on = max(dot(N, L), 0.0) * smoothstep(-0.1, 0.25, dot(G, L));
      #ifdef CORAL
        vec3 cool = mix(vec3(0.34, 0.72, 0.66) * rotor * 0.2, green, wash);
      #else
        vec3 cool = green;
      #endif
      lit += cool * body * on * open * 1.4 / (0.6 + 0.22 * d * d) * mix(1.0, 1.9, wash);
    }
    // The canopy's two rings of small lamps, overhead: what gives everything under them its shape.
    {
      vec3 L = vec3(0.0, 4.3, 0.0) + vec3(outward * 1.5) - vAt;
      float d = length(L);
      L /= d;
      float on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.25, dot(G, L));
      #ifdef CORAL
        const float much = 3.4;
      #else
        const float much = 1.1;
      #endif
      lit += lamp * much / (1.6 + 0.5 * d * d) * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.5) * open;
    }
    // Polished metal catches the room: the far wall's gold, and the rotor drawn out in it.
    vec3 R = reflect(-V, N);
    float skim = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 sheen = shine + (1.0 - shine) * skim * gloss;
    #ifndef CORAL
      float level = exp(-pow((R.y - 0.12) / 0.42, 2.0));
      vec3 seen = glow * (0.05 + level * (0.12 + 0.2 * pow(0.5 + 0.5 * sin(dot(vAt.xz, vec2(4.1, 4.7)) + R.x * 5.0 + R.z * 6.0), 2.0)));
      float flat1 = max(length(R.xz), 1e-3);
      float by = (vAt.x * R.z - vAt.z * R.x) / flat1;
      float to = -dot(vAt.xz, R.xz) / flat1;
      float up = vAt.y + R.y / flat1 * to;
      float wide = 0.34 + (1.0 - gloss) * 1.5;
      seen += green * 1.7 * step(0.0, to) * exp(-by * by / (wide * wide)) * smoothstep(0.9 - wide, 1.5 + wide, up) * smoothstep(4.6 + wide, 3.8 - wide, up) * (0.3 / wide);
      lit += seen * sheen * open * (0.3 + 1.2 * gloss);
    #else
      lit += (glow * 0.08 + green * 0.1 * max(-dot(R, outward), 0.0)) * skim * open;
    #endif
    got = lit;
  }
  float mist = 1.0 - exp(-thick * thick * far * far);
  // In flight the lamps burn on through the haze, and the wall is never lost in it (25).
  mist *= glass > 0.5 ? 1.0 - 0.72 * wash : 1.0 - 0.4 * wash;
  got = mix(got, haze, mist);
  gl_FragColor = vec4(max(got, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The room's two finishes, its metal and its coral, made once: the corridors' own worn surfaces, in this light.
let made = null;
export function dressed() {
  if (made) return made;
  const theirs = finishes({ time: tone.time, surge: { value: 0 }, alarm: { value: 0 }, front: { value: new THREE.Vector3(0, 0, 1) } }, plain);
  const make = (from, defines) => new THREE.ShaderMaterial({
    name: 'tardis-shell',
    defines: plain ? { ...defines, PLAIN: '' } : defines,
    uniforms: { ...Object.fromEntries(['wear', 'slope', 'per', 'worn', 'leant'].map((name) => [name, from.uniforms[name]])), ...tone },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  made = { metal: make(theirs.metal, {}), coral: make(theirs.coral, { CORAL: '' }) };
  return made;
}
