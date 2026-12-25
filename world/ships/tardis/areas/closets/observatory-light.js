// The observatory's own light, worked out on each material as it is drawn: warm lamps that the
// gallery throws a shadow from, the glow of the lamps along the cornice, the moon through the dome's
// slit with the telescope's shadow in it, the dark where things meet, and the whole drum mirrored in
// whatever is polished. No lamp of the ship's reaches the room, and it adds none.
import { THREE } from './kit.js';
import { HEAVEN } from './starry.js';
import { circling } from './orbits.js';
import { DRUM, LOFT, FLIGHT, WINDOW } from './observatory-plan.js';

const RAD = Math.PI / 180;
export const LAMPS = 11;
export const DOME = (() => { const rise = DRUM.tall - DRUM.spring, r = (DRUM.r ** 2 + rise ** 2) / (2 * rise); return { r, y: DRUM.tall - r }; })();
export const SLIT = { half: 0.9, over: 1.15, low: DRUM.spring + 0.34, bars: 0.3 };   // half its width, how far past the crown it runs, its foot, and how far apart its bars are (radians up the dome)
// The way to the moon that lights the room, from anywhere in it: it goes round a point high over the
// slit and never sets, and its light goes round the floor with it.
export const MOON = new THREE.Vector3(0.27, 0.8, -0.535).normalize();
const goes = circling([0, 0.9063, -0.4226], MOON.toArray(), 360);
export const moonAt = (seconds) => goes(seconds, MOON);
const n = (v) => v.toFixed(4);
const vec = (...v) => 'vec3(' + v.map(n).join(', ') + ')';

export const DRAWN = `
const vec3 MID = ${vec(DRUM.x, 0, -DRUM.d)};
const vec3 CROWN = ${vec(DRUM.x, DOME.y, -DRUM.d)};
uniform vec3 MOON;
uniform float domeTurn;
// How far open the slit is to a line from p along w: 1 inside it, 0 outside, soft across.
float slitAt(vec3 p, vec3 w, float soft) {
  vec3 o = p - CROWN;
  float b = dot(o, w);
  float t = -b + sqrt(max(b * b - dot(o, o) + ${n(DOME.r ** 2)}, 0.0));
  vec3 q = o + w * t;
  float c = cos(domeTurn), s = sin(domeTurn);
  q.xz = vec2(c * q.x - s * q.z, s * q.x + c * q.z);
  float up = atan(-q.z, q.y);
  float bar = abs(fract(up / ${n(SLIT.bars)} + 0.5) - 0.5) * ${n(SLIT.bars * DOME.r)};
  return (1.0 - smoothstep(${n(SLIT.half)} - soft, ${n(SLIT.half)} + soft, abs(q.x)))
    * (1.0 - smoothstep(${n(SLIT.over)} - soft, ${n(SLIT.over)} + soft, q.z))
    * smoothstep(${n(SLIT.low - DOME.y)} - soft, ${n(SLIT.low - DOME.y)} + soft, q.y)
    * mix(1.0, smoothstep(0.0, 0.05 + soft, bar), 0.85 / (1.0 + soft * 6.0));
}
`;
const SPACE = `
uniform mat4 toRoom;
uniform vec3 lampAt[${LAMPS}];
uniform vec3 lampTint[${LAMPS}];
uniform float lampReach[${LAMPS}];
uniform vec3 barrel[6];
uniform vec3 moonlight;
uniform vec3 cove;
uniform vec3 above;
uniform vec3 below;
varying vec3 vInRoom;
${DRAWN}
// Whether the gallery lies between two points: 1 clear, 0 behind it.
float clearOf(vec3 p, vec3 l) {
  float a = p.y - ${n(LOFT.y - 0.05)}, b = l.y - ${n(LOFT.y - 0.05)};
  if (a * b >= 0.0) return 1.0;
  vec2 q = mix(p.xz, l.xz, a / (a - b)) - MID.xz;
  float g = atan(q.x, q.y);
  float gone = step(${n(FLIGHT.head * RAD)}, g) * step(g, ${n(LOFT.from * RAD)});
  return 1.0 - smoothstep(${n(LOFT.r - 0.1)}, ${n(LOFT.r + 0.1)}, length(q)) * (1.0 - gone);
}
// The shade of a round bar from a to b, r thick, on a line from p along w.
float shadeOf(vec3 p, vec3 w, vec3 a, vec3 b, float r) {
  vec3 ba = b - a, pa = p - a;
  float along = dot(ba, w), base = dot(ba, pa), ray = dot(w, pa);
  float s = clamp((base - along * ray) / max(dot(ba, ba) - along * along, 1e-4), 0.0, 1.0);
  vec3 q = a + ba * s - p;
  float t = dot(q, w);
  if (t < r * 1.8) return 1.0;
  float soft = 0.012 * t + 0.01;
  return smoothstep(r - soft, r + soft, length(q - w * t));
}
// The sky in the round window is the sky at the drum's far side, brought round to where the window is.
vec3 windowSky(vec3 w) { float c = ${n(Math.cos((180 - WINDOW.a) * RAD))}, s = ${n(Math.sin((180 - WINDOW.a) * RAD))}; return vec3(c * w.x + s * w.z, w.y, c * w.z - s * w.x); }
float paneSeen = 0.0;
// The drum as it is seen in something polished, from p along w, blurred by its roughness.
vec3 drumSeen(vec3 p, vec3 w, float blur) {
  vec2 o = p.xz - MID.xz;
  float a = max(dot(w.xz, w.xz), 1e-4), b = dot(o, w.xz);
  float t = (-b + sqrt(max(b * b - a * (dot(o, o) - ${n((DRUM.r - 0.2) ** 2)}), 0.0))) / a;
  float y = p.y + w.y * t;
  vec2 q = o + w.xz * t;
  float g = atan(q.x, q.y), far = 0.06 + blur * 1.4;
  // The wall: dark wood, the books lit under the gallery, the gallery's bright edge, the lamps over it.
  float bay = 0.5 + 0.5 * cos(g * 13.0);
  vec3 wall = vec3(0.1, 0.062, 0.038) + vec3(0.6, 0.34, 0.15) * exp(-pow((y - 2.1) / (0.55 + blur), 2.0)) * (0.35 + 0.65 * bay);
  float loft = step(${n(LOFT.from * RAD)}, g) + step(g, ${n(FLIGHT.head * RAD)});
  wall += vec3(0.95, 0.55, 0.2) * loft * (0.05 / far) * exp(-pow((y - ${n(LOFT.y)}) / far, 2.0)) * 0.55;
  float k = (fract((g - ${n(1.5 * RAD)}) * ${n(40 / (2 * Math.PI))} + 0.5) - 0.5) * ${n((2 * Math.PI * DRUM.r) / 40)};
  float lens = 0.16 + blur * 0.9;
  wall += vec3(1.0, 0.56, 0.2) * 2.6 * (0.0256 / (lens * lens)) * exp(-(k * k + pow(y - 4.42, 2.0)) / (lens * lens));
  // The round window.
  vec2 to = vec2(${n(Math.sin(WINDOW.a * RAD))}, ${n(Math.cos(WINDOW.a * RAD))});
  float pane = 1.0 - smoothstep(${n(WINDOW.r - 0.05)} - blur, ${n(WINDOW.r + 0.05)} + blur, length(vec2(q.x * to.y - q.y * to.x, y - ${n(WINDOW.y)})) + step(dot(q, to), 0.0) * 9.0);
  paneSeen = pane;
  wall = mix(wall, vec3(0.42, 0.34, 0.4), pane * 0.9);
  // The floor, and the moon lying on it.
  float tf = p.y / max(-w.y, 1e-3);
  vec3 at = p + w * tf;
  vec3 ground = vec3(0.13, 0.075, 0.042) + moonlight * 0.22 * slitAt(at, MOON, 0.12 + blur);
  // The dome: night blue, gold where the lamps under it reach, and the slit.
  vec3 roof = vec3(0.03, 0.045, 0.1) + vec3(0.6, 0.4, 0.2) * exp(-max(y - 5.0, 0.0) / (0.9 + blur)) * 0.55;
  roof += vec3(0.24, 0.32, 0.72) * slitAt(p, w, 0.1 + blur * 1.6);
  roof += moonlight * pow(max(dot(w, MOON), 0.0), mix(900.0, 20.0, sqrt(blur))) * mix(1.6, 0.25, blur) * slitAt(p, MOON, 0.1);
  vec3 seen = mix(wall, roof, smoothstep(${n(DRUM.spring - 0.1)} - blur, ${n(DRUM.spring + 0.1)} + blur, y));
  return mix(ground, seen, smoothstep(-0.05 - blur, 0.05 + blur, y));
}
`;
const LIT = ({ deep, mirror, dim = 1 }) => `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 seat = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  vec3 eye = normalize(seat - vInRoom);
  float rough = clamp(roughnessFactor, 0.04, 1.0), sharp = 1.0 - rough;
  float power = exp2(2.0 + 9.0 * sharp);
  vec3 body = diffuseColor.rgb * (1.0 - 0.8 * metalnessFactor);
  vec3 gloss = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor);
  vec2 out2 = vInRoom.xz - MID.xz;
  float r = length(out2), y = vInRoom.y;
  float g = atan(out2.x, out2.y);
  bool inside = r < ${n(DRUM.r + 0.12)};
  float loft = inside && !(g > ${n(FLIGHT.head * RAD)} && g < ${n(LOFT.from * RAD)}) ? smoothstep(${n(LOFT.r - 0.5)}, ${n(LOFT.r + 0.5)}, r) : 0.0;
  bool under = y < ${n(LOFT.y - 0.02)};
  // The dark where faces meet: at the floor's edge, the wall's foot, under the gallery.
  vec3 outward = vec3(out2.x, 0.0, out2.y) / max(r, 1e-3);
  float shut = 1.0;
  shut *= 1.0 - 0.5 * exp(-max(y, 0.0) / 0.2) * (1.0 - abs(n.y));
  if (inside) shut *= 1.0 - 0.45 * exp(-max(${n(DRUM.r)} - r, 0.0) / 0.28) * (1.0 - abs(dot(n, outward)));
  if (under) shut *= 1.0 - 0.45 * loft * exp(-max(${n(LOFT.y - LOFT.thick)} - y, 0.0) / 0.22);
  else shut *= 1.0 - 0.4 * loft * exp(-max(y - ${n(LOFT.y)}, 0.0) / 0.16) * (1.0 - abs(n.y));
  ${deep ? `shut *= mix(1.0, 0.2, smoothstep(0.0, 0.2, r - ${n(deep)}));` : ''}
  vec3 got = mix(below, above, 0.5 + 0.5 * n.y) * shut * body * (under ? mix(1.0, 0.4, loft) : 1.0) * (inside ? 1.0 : 0.5);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 way = lampAt[i] - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float fall = 1.0 / (1.0 + pow(d / max(lampReach[i], 1e-3), 2.0) * 3.0);
    fall *= smoothstep(0.0025, 0.02, fall);
    float on = max(dot(n, way), 0.0), wrap = max((dot(n, way) + 0.3) / 1.3, 0.0);
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.06 + 2.0 * sharp * sharp) * step(0.001, on);
    got += lampTint[i] * fall * shut * clearOf(vInRoom, lampAt[i]) * (body * mix(wrap, on, 0.65) + gloss * glint);
  }
  // The lamps all along the cornice, as one ring: the nearest of it, and a little from all round.
  if (inside) {
    vec3 rim = vec3(MID.x + outward.x * 5.15, 4.5, MID.z + outward.z * 5.15);
    vec3 way = rim - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float hid = under ? mix(1.0, 0.05, loft) : 1.0;
    float waves = 0.72 + 0.28 * cos((g - ${n(1.5 * RAD)}) * 40.0) * smoothstep(1.6, 0.2, d);
    got += cove * hid * shut * waves * (body * (max((dot(n, way) + 0.45) / 1.45, 0.0) / (1.0 + d * d * 0.2) + 0.05) + gloss * 0.6 * sharp * pow(max(dot(n, normalize(way + eye)), 0.0), power * 0.5) / (1.0 + d * d * 0.5));
  }
  // The moon through the slit.
  float facing = dot(n, MOON);
  if (facing > 0.0 && inside) {
    float open = slitAt(vInRoom, MOON, 0.035) * clearOf(vInRoom, vInRoom + MOON * 7.0);
    if (open > 0.002) {
      open *= shadeOf(vInRoom, MOON, barrel[0], barrel[1], 0.235) * shadeOf(vInRoom, MOON, barrel[2], barrel[3], 0.13) * shadeOf(vInRoom, MOON, barrel[4], barrel[5], 0.24);
      float glint = pow(max(dot(n, normalize(MOON + eye)), 0.0), power) * (0.05 + 2.4 * sharp * sharp);
      got += moonlight * ${n(dim)} * open * (body * facing + gloss * glint);
    }
  }
  // Polished things show the drum itself.
  vec3 back = reflect(-eye, n);
  float graze = pow(1.0 - max(dot(n, eye), 0.0), 5.0);
  vec3 shine = (gloss + (1.0 - gloss) * graze * sharp) * mix(sharp * sharp, 1.0, metalnessFactor * 0.75);
  vec3 seen = drumSeen(vInRoom, back, min(rough * rough * 1.6, 0.9));
  ${mirror ? `{
    // The floor has the sky itself in it, through the round window and through the slit.
    vec3 down = reflect(-eye, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.4)));
    drumSeen(vInRoom, down, 0.05);
    float pane = paneSeen;
    float gap = slitAt(vInRoom, down, 0.12) * (1.0 - pane);
    if (pane + gap > 0.01) seen += pane > gap ? heaven(MID + windowSky(vInRoom - MID), windowSky(down), clockNow, 0.0) * pane * 2.4 : heaven(vInRoom, down, clockNow, 0.0) * gap * 1.5;
  }` : ''}
  got += seen * shine * mix(0.4, 1.0, shut) * (inside ? 1.0 : 0.35);
  outgoingLight += got;
}
#include <opaque_fragment>`;

// The light of the room: `lamps` up to eleven of { at, color, power, reach }. Returns light(material,
// { deep, mirror }): `deep` how far out the front of the shelves it stands in is, for books and the
// insides of cases; `mirror` for the floor, that has the sky in it; `dim` how much of the moon it takes. `light.lamps` are the lamps' own
// colours, `light.barrel` the ends of the three round things that shade the moon (the telescope, its
// other axis, the pier), `light.turn` how far the dome has turned.
export function lighting(ctx, { lamps, moonlight, cove, above, below, now, swirl }) {
  const shared = {
    toRoom: { value: ctx.toRoom },
    lampAt: { value: Array.from({ length: LAMPS }, (_, k) => new THREE.Vector3(...(lamps[k]?.at ?? [0, -99, 0]))) },
    lampTint: { value: Array.from({ length: LAMPS }, (_, k) => new THREE.Color(lamps[k]?.color ?? '#000000').multiplyScalar(lamps[k]?.power ?? 0)) },
    lampReach: { value: Array.from({ length: LAMPS }, (_, k) => lamps[k]?.reach ?? 1) },
    barrel: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, -50, 0)) },
    MOON: { value: MOON },
    moonlight: { value: moonlight },
    cove: { value: cove },
    above: { value: new THREE.Color(above) },
    below: { value: new THREE.Color(below) },
    domeTurn: { value: 0 },
  };
  const light = (material, how = {}) => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared, how.mirror ? { clockNow: now, swirl } : {});
      shader.vertexShader = 'uniform mat4 toRoom;\nvarying vec3 vInRoom;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nvInRoom = (toRoom * modelMatrix * spot).xyz; }');
      shader.fragmentShader = SPACE + (how.mirror ? 'uniform float clockNow;\n' + HEAVEN : '') + shader.fragmentShader.replace('#include <opaque_fragment>', LIT(how));
    };
    material.customProgramCacheKey = () => 'observatory-lit ' + (how.deep ?? '') + ' ' + (how.dim ?? '') + (how.mirror ? ' mirror' : '') + ' ' + key;
    return material;
  };
  light.lamps = shared.lampTint.value;
  light.barrel = shared.barrel.value;
  light.turn = shared.domeTurn;
  light.shared = shared;
  return light;
}
