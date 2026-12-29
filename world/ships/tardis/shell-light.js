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
uniform sampler2D beaten;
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

// Thin dark fractures in the cloudy glass. The two nearest seeds meet at a crack.
float crackle(vec2 p) {
  vec2 cell = floor(p);
  vec2 closest = vec2(10.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 offset = vec2(float(x), float(y));
    float seed = dot(cell + offset, vec2(31.0, 71.0));
    vec2 delta = offset + 0.1 + 0.8 * vec2(number(seed), number(seed + 5.2)) - fract(p);
    float d = dot(delta, delta);
    closest = vec2(min(closest.x, d), min(closest.y, max(closest.x, d)));
  }
  return 1.0 - smoothstep(0.015, 0.095, closest.y - closest.x);
}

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

  if (glass > 6.5) {
    // Frosted bulbs show the heat low in the glass and a peach tint round the shoulders.
    float front = max(0.0, dot(N, V));
    float heat = 0.35 + 1.08 * front - 0.32 * N.y;
    vec3 milk = mix(vec3(1.0, 0.22, 0.14), vec3(1.0, 0.82, 0.29), front);
    got = mix(milk, vec3(0.32, 0.95, 0.8), wash) * heat * (1.58 * amber * beat + rung);
  } else if (glass > 5.5) {
    // Warm opal at the eave, thinning to cream where the backlight is strongest.
    // The stays shade the whole curve of each leaf, with a deeper shadow at contact.
    float across = max(0.0, 1.0 - vLaid.x * vLaid.x);
    float up = vLaid.y;
    float light = 0.17 + 2.35 * smoothstep(0.04, 0.82, up) + 0.14 * up;
    light *= (0.23 + 0.77 * across) * (0.76 + 0.48 * vPan.w);
    light *= 1.0 - 0.38 * exp(-across * 18.0);
    vec3 cream = vInk.rgb * mix(vec3(1.0, 0.76, 0.72), vec3(1.0), smoothstep(0.0, 0.62, up));
    got = mix(cream, vec3(0.3, 0.78, 0.88), wash) * light * (amber * beat * (1.0 - 0.52 * wash) + rung);
  } else if (glass > 4.5) {
    // The smoky shoulder transmits the dark socket and a little of the disc's light.
    float d = length(vLaid);
    float fine = 1.0 - smoothstep(0.022, 0.086, length(ux) + length(uy));
    vec2 p = vLaid * 4.3 + vPan.w * 17.0;
    float cracks = 0.0;
    if (fine > 0.0) cracks = crackle(p + 0.08 * sin(p.yx * 5.0)) * fine;
    float rim = smoothstep(1.29, 1.39, d) + 1.0 - smoothstep(1.0, 1.08, d);
    float sky = max(0.0, dot(N, normalize(vec3(-0.4, 0.9, 0.25) + V)));
    float light = (0.03 + 0.09 * sky + 0.28 * pow(sky, 24.0) + 0.055 * rim) * (1.0 - 0.55 * cracks);
    float cloud = texture2D(beaten, vLaid * 0.24 + vPan.w).b;
    got = mix(vec3(1.0, 0.54, 0.32), vec3(0.81, 0.83, 0.96), fine) * light
      * (0.1 + 0.9 * fine) * (0.34 + 0.66 * burnt) * (0.44 + 1.1 * cloud);
    got += glow * vBurn * 0.038 * (1.0 - smoothstep(1.0, 1.33, d)) + green * 0.014;
  } else if (glass > 3.5) {
    // Six annular beads pressed into otherwise flat glass. Filter their relief down to
    // a uniform amber disc when a pixel covers more than half the pitch.
    float d = length(vLaid);
    float phase = (d - 0.88) / 0.13;
    float fine = 1.0 - smoothstep(0.14, 0.42, fwidth(phase));
    float rings = smoothstep(0.16, 0.21, d) * (1.0 - smoothstep(0.92, 0.95, d)) * fine;
    float wave = 6.283185 * phase;
    float slope = sin(wave) * (0.72 + 0.28 * cos(wave));
    vec3 radial = (T * vLaid.x + B * vLaid.y) / max(d, 0.01);
    vec3 key = normalize(V + vec3(-0.72, 1.3, 0.22));
    float up = dot(radial, key);
    float ridge = rings * (0.81 * up * slope + 0.145 * cos(wave));
    float shade = 0.54 + 0.46 * smoothstep(-0.37, 0.48, up * d);
    float flash = pow(max(0.0, up * slope), 4.0) * rings;
    // A narrow image of the canopy catches the turned lip as the viewer passes.
    vec3 highlight = normalize(vec3(0.0, 0.81, 0.0) - cross(vec3(0.0, 1.0, 0.0), V));
    float reflection = dot(radial, highlight);
    float glint = pow(max(reflection, 0.0), 24.0) * exp(-pow(abs(d - 0.96) / 0.024, 2.0)) * fine;
    float rim = smoothstep(0.85, 0.98, d);
    float own = number(vPan.w * 13.7);
    float burn = vBurn * (0.64 + 0.42 * own) * (0.96 + 0.04 * sin(time * (0.5 + own) + own * 40.0));
    float lit = amber * beat * mix(1.0, 0.85, wash) + rung;
    // Nearly all of them burn through their glass to a pale yellow; only one turned low is still amber.
    float hot = smoothstep(0.44, 0.86, burn);
    vec3 honey = mix(vec3(0.88, 0.39, 0.096), vec3(1.0, 0.58, 0.135), hot);
    vec3 self = mix(honey, vec3(0.12, 0.62, 0.48), wash);
    got = self * burn * lit * (shade * (0.7 + 0.2 * d + ridge) + 0.31 * rim + 0.3 * hot + 0.6 * smoothstep(0.94, 1.1, burn));
    got += lamp * burn * (0.13 * rim + 1.45 * flash + 1.85 * glint);
    got += vec3(0.019, 0.009, 0.004) * (1.0 + ridge) + green * 0.04 * rim;
  } else if (glass < -1.5 && glass > -2.5) {
    // Burnished ridges on the casting die away into shadow under the glass.
    float r = length(vLaid);
    vec2 axis = vLaid / max(r, 0.001);
    float fine = 1.0 - smoothstep(0.012, 0.054, length(ux) + length(uy));
    float turn = atan(vLaid.y, vLaid.x) * 36.0;
    float rib = smoothstep(-0.8, 0.0, cos(turn));
    float light = 0.22 + 0.78 * smoothstep(0.57, 0.92, r);
    light *= 0.87 + 0.25 * dot(T * axis.x + B * axis.y, vec3(-0.5, 0.8, 0.0));
    light *= 0.68 + 0.38 * texture2D(beaten, vLaid * 0.19 + vPan.w).b + fine * (rib - 0.64) * 0.17;
    got = mix(vec3(0.078, 0.042, 0.019), vec3(0.05, 0.042, 0.046), fine) * light * burnt + green * 0.012;
  } else if (glass > 2.5) {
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
    bool sheet = abs(glass + 0.5) < 0.1;
    bool rib = sheet && vTrait.x < 0.2;
    vec4 skin = vec4(0.5);
    // Painted light from the discs and globes in red and green, grime and contact shadows in blue.
    vec3 laid = vPan.z > 0.0 ? texture2D(washes, vPan.xy).rgb * vPan.z : vec3(0.0);
    vec3 lean;
    if (sheet) {
      skin = texture2D(beaten, vLaid / 1.45);
      float detail = 1.0 - smoothstep(0.0015, 0.007, max(length(ux), length(uy)));
      skin.a *= detail;
      lean = vec3((skin.rg - 0.5) * (rib ? 0.24 : 1.55), 1.0);
      base *= (0.45 + 1.07 * skin.b) * (1.0 - 0.65 * laid.b);
      if (!rib) base = mix(base, vec3(0.8, 0.52, 0.18), skin.a * 0.26);
      gloss += skin.a * 0.22;
    } else {
      #ifdef CORAL
        const vec3 clean = vec3(0.5, 1.0, 0.0);
      #else
        const vec3 clean = vec3(0.0, 0.25, 0.1);
      #endif
      vec3 marks = mix(clean, texture2D(wear, vLaid / per).rgb, worn);
      #ifdef PLAIN
        lean = vec3(0.0, 0.0, 1.0);
      #else
        lean = mix(vec3(0.0, 0.0, 1.0), texture2D(slope, vLaid / per).xyz * 2.0 - 1.0, leant);
      #endif
      if (glass < -2.5) {
        // A ribbed hose: rings round it, along it.
        float turn = vLaid.y * 46.0;
        float fine = clamp(1.6 - fwidth(turn) * 1.4, 0.0, 1.0);
        float c = cos(turn * 6.28318);
        lean = vec3(0.0, -sin(turn * 6.28318) * 0.75 * fine, 1.0);
        open *= mix(0.72, 0.5 + 0.5 * smoothstep(-0.9, 0.5, c), fine);
        marks = clean;
      }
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
    }
    lean.xy *= clamp(9.0 / far, 0.0, 1.0);
    vec3 G = N;
    N = normalize(T * lean.x + B * lean.y + N * max(lean.z, 0.2));

    vec3 body = base * (1.0 - 0.45 * metal);
    vec3 shine = mix(vec3(0.04), base, metal);
    float power = exp2(1.5 + 7.5 * gloss);
    float hard = 0.25 + 2.6 * gloss * gloss;
    float out1 = length(vAt.xz);
    vec3 outward = vec3(vAt.xz / max(out1, 0.01), 0.0).xzy;

    #ifdef CORAL
      // The canopy's milk-white leaves light the coral more than the amber lamps do.
      vec3 day = mix(vec3(1.0, 0.87, 0.66), vec3(0.16, 0.7, 0.8), wash) * burnt;
      vec3 hooded = day * vec3(1.0, 0.92, 0.78);
    #else
      vec3 day = lamp;
      vec3 hooded = lamp * vec3(1.0, 0.82, 0.62);
    #endif

    // From all round: the wall's own glow, and the green off the console.
    vec3 round = glow * (0.06 + 0.03 * N.y) + green * (0.01 + 0.018 * max(-dot(N, outward), 0.0));
    #ifdef CORAL
      // The coral stands in the middle of it: the gold wall behind it, on the side turned to the wall.
      float back = 0.5 + 0.5 * dot(N, outward);
      vec3 pale = mix(glow, day, 0.86);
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
        lit += hooded * fall * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.6) * mix(open, 1.0, 0.25);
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
    // The backlit canopy overhead gives everything under it its shape.
    {
      vec3 L = vec3(0.0, 4.3, 0.0) + vec3(outward * 1.5) - vAt;
      float d = length(L);
      L /= d;
      #ifdef CORAL
        // It is a wide light, a ceiling of it, and reaches round the limbs that run beneath.
        float on = max(dot(N, L) + 0.3, 0.0) / 1.3 * smoothstep(-0.35, 0.35, dot(G, L));
        const float much = 4.6;
      #else
        float on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.25, dot(G, L));
        const float much = 1.1;
      #endif
      lit += day * much / (1.6 + 0.5 * d * d) * (body * on + shine * pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * 0.5) * open;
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
    if (rib) {
      // A broad streak of reflected canopy light follows the crown of the rib.
      float roll = pow(max(0.0, dot(G, normalize(V + vec3(-0.34, 0.32, 0.12)))), 8.0);
      lit = lit * 0.87 + base * lamp * open * (0.16 + 0.4 * roll) + lamp * 0.016 * roll;
    } else if (sheet) {
      // Green bronze in the sheltered folds, rubbed gold where the light grazes a crest.
      vec3 fill = mix(vec3(0.36, 0.87, 0.9), vec3(0.16, 0.66, 0.9), wash);
      float crest = max(0.0, 0.5 - skin.g);
      lit = lit * 0.58 + base * fill * (0.1 + 0.18 * crest) * open * burnt;
      // Pick up the amber close to a lit socket, especially on the hammered peaks.
      lit += glow * (0.28 * skin.a + 0.95 * laid.g + 0.85 * laid.r) * crest * open;
      lit *= 1.0 - 0.36 * laid.b;
    }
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

// A tiled relief for the beaten sheets. Broad dents buckle into short, raised creases.
// RG stores the slopes, B the tarnish and A the rubbed peaks. Made once for the room.
function beatenMetal() {
  const n = 512;
  const height = new Float32Array(n * n);
  const bytes = new Uint8ClampedArray(n * n * 4);
  let seed = 9137;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  const noise = (count) => {
    const grid = Float32Array.from({ length: count * count }, random);
    const at = (x, y) => grid[((x + count) % count) + ((y + count) % count) * count];
    return (x, y) => {
      const u = x * count / n, v = y * count / n;
      const i = Math.floor(u), j = Math.floor(v);
      return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
    };
  };
  const [dent, fold, grain, fine] = [6, 21, 57, 151].map(noise);
  for (let y = 0, i = 0; y < n; y += 1) for (let x = 0; x < n; x += 1, i += 1) {
    const a = dent(x, y), b = grain(x, y), c = fine(x, y);
    const f = fold(x + 9 * b + 2.2 * c, y + 13 * a + 4 * b + c);
    height[i] = 3.5 * a + 1.2 * f + 0.67 * b + 0.25 * c + 0.28 * random();
    bytes[i * 4 + 2] = 255 * (0.34 * a + 0.24 * f + 0.22 * b + 0.2 * random());
  }
  // Short, tapering ripples where the metal has buckled. Some folds run in pairs.
  for (let k = 0; k < 116; k += 1) {
    const x = random() * n, y = random() * n;
    const a = random() * Math.PI, dx = Math.cos(a), dy = Math.sin(a);
    const length = 9 + random() * 36, bend = 7 * random() - 3.5;
    const twin = random() < 0.3;
    const strength = 100 + 130 * random();
    for (let j = 0; j < length; j += 0.5) {
      const t = j / length;
      const offset = bend * Math.sin(t * Math.PI) + 0.65 * Math.sin(j * 0.42) + random() * 0.5;
      for (let d = -3; d <= (twin ? 8 : 3); d += 0.5) {
        const u = Math.round(x + j * dx - (offset + d) * dy);
        const v = Math.round(y + j * dy + (offset + d) * dx);
        const at = ((v + n) % n * n + (u + n) % n) * 4 + 3;
        const ridge = Math.exp(-d * d * 0.45) + (twin ? 0.64 * Math.exp(-((d - 4 - 2 * t) ** 2) * 0.6) : 0);
        bytes[at] = Math.max(bytes[at], strength * ridge * Math.sin(t * Math.PI));
      }
    }
  }
  for (let i = 0; i < height.length; i += 1) height[i] += bytes[i * 4 + 3] / 165;
  for (let i = 0; i < height.length; i += 1) {
    const row = i - i % n;
    bytes[i * 4] = 128 + 200 * (height[row + (i + n - 1) % n] - height[row + (i + 1) % n]);
    bytes[i * 4 + 1] = 128 + 200 * (height[(i + height.length - n) % height.length] - height[(i + n) % height.length]);
  }
  const map = new THREE.DataTexture(new Uint8Array(bytes.buffer), n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// The room's two finishes, its metal and its coral, made once: the corridors' own worn surfaces, in this light.
let made = null;
export function dressed() {
  if (made) return made;
  const theirs = finishes({ time: tone.time, surge: { value: 0 }, alarm: { value: 0 }, front: { value: new THREE.Vector3(0, 0, 1) } }, plain);
  const beaten = { value: beatenMetal() };
  const make = (from, defines) => new THREE.ShaderMaterial({
    name: 'tardis-shell',
    defines: plain ? { ...defines, PLAIN: '' } : defines,
    uniforms: { ...Object.fromEntries(['wear', 'slope', 'per', 'worn', 'leant'].map((name) => [name, from.uniforms[name]])), ...tone, beaten },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  made = { metal: make(theirs.metal, {}), coral: make(theirs.coral, { CORAL: '' }) };
  return made;
}
