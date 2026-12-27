// How the console is lit, worked out for each point as it is drawn, with no lamp of three's: the rotor's
// green column, the six brass lamps under its housing that shine one to a panel, the green that comes up
// through the panels' glass, and the roundels of the room's walls, which the brass mirrors. Where things
// stand is in the room's own metres.
import { THREE } from '../../../../storyboard/rig.js';
import { plain } from '../worn.js';

export const LAMPS = { r: 0.6, y: 3.36 };            // the lamps' ring under the housing
const f1 = (n) => n.toFixed(5);

// The shape of the panels' glass, for how far over it a point lies: its height at the console's middle, and its fall outward.
export const TOP = { level: 1.08 + 0.2, middle: 0.925 * Math.cos(Math.PI / 6) * 0.8, fall: (0.2 / (0.85 * Math.cos(Math.PI / 6))) / 0.8, at: 1.08, edge: 0.96 };

const SHARED = `
uniform float time;
uniform vec3 rotor;                                 // the column's light, the lamps', the walls' and the glass's, each as it burns now
uniform vec3 lamps;
uniform vec3 walls;
uniform vec3 under;
uniform float alarm;
uniform vec4 ripple[4];                             // where a control was last worked, and how long ago
uniform vec3 fogColor;
uniform float fogDensity;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec3 vTint;
float number(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mist(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(number(i), number(i + vec2(1.0, 0.0)), f.x), mix(number(i + vec2(0.0, 1.0)), number(i + 1.0), f.x), f.y); }
// Light gathered into narrow folds by the hammered glass. The outer bevel
// and the panes share the same ripples, measured in the room's metres.
vec3 water(vec2 p, float pulse) {
  float t = time * 0.065;
  vec2 q = p * vec2(18.0, 28.0);
  vec2 bend = vec2(mist(q * 0.52 + t), mist(q * 0.73 - t + 8.3));
  q += 2.8 * bend;
  float wave = mist(q + t);
  float fine = mist(q * 3.3 - t + 5.1);
  float crest = abs(wave + 0.44 * fine - 0.72);
  float line = 1.0 - smoothstep(0.0, 0.085, crest);
  float fleck = mist(p * 148.0 + bend * 4.0);
  float pool = smoothstep(0.18, 0.8, bend.x * 0.6 + bend.y * 0.4);
  float power = (0.16 + 1.24 * pool) * (0.17 + 1.34 * fine * fine + 0.78 * wave);
  vec3 light = vec3(0.004, 1.65, 1.0) * power * (0.35 + 1.5 * fleck);
  light += vec3(0.85, 1.9, 1.72) * line * (0.2 + fine);
  light += vec3(1.7, 2.1, 2.0) * smoothstep(0.82, 0.99, fleck);
  return light * (1.0 + pulse) + vec3(1.15, 2.5, 2.2) * pulse;
}
vec3 backlit(vec3 light, float level) {
  // Let the hot spots go dark with the rest of the pane at the mallet's knock.
  return mix(light, light.g * vec3(1.0, 0.16, 0.08), alarm) * level * smoothstep(0.0, 0.28, level);
}
// The filmic curve bleaches bright cyan. Keep the glass tinted until the
// crests turn white, leaving the red alarm and reflections alone.
vec3 turquoise(vec3 c) {
  float tint = smoothstep(0.0, 0.12, c.g - c.r);
  return c * mix(vec3(1.0), vec3(0.075 + 0.88 * smoothstep(0.64, 0.97, c.r), 1.17, 1.0), tint);
}
// The panel a place is over: its middle's bearing.
float bearing(vec3 p) { return floor(atan(p.x, p.z) / 1.0471976 + 0.5) * 1.0471976; }
float over(vec3 p) { float a = bearing(p); return p.y - (${f1(TOP.at)} - (dot(p.xz, vec2(sin(a), cos(a))) - ${f1(TOP.middle)}) * ${f1(TOP.fall)}); }
vec3 facing(vec3 p) { float a = bearing(p); return normalize(vec3(sin(a) * ${f1(TOP.fall)}, 1.0, cos(a) * ${f1(TOP.fall)})); }
vec3 lampAt(float a) { return vec3(sin(a) * ${f1(LAMPS.r)}, ${f1(LAMPS.y)}, cos(a) * ${f1(LAMPS.r)}); }
// How much of a lamp's cone falls on p: it is aimed at the middle of its own panel.
float cone(vec3 p, vec3 lamp, float a) {
  vec3 aim = normalize(vec3(sin(a) * 0.78, 1.05, cos(a) * 0.78) - lamp);
  return smoothstep(0.955, 0.995, dot(normalize(p - lamp), aim));
}
// The light that has gone out through the glass from where a control was worked.
float swell(vec3 p) {
  float got = 0.0;
  for (int i = 0; i < 4; i++) {
    float t = ripple[i].w;
    if (t > 1.6) continue;
    float d = distance(p, ripple[i].xyz);
    float front = d - t * 0.62;
    got += exp(-front * front * 420.0) * (1.0 - t / 1.6) * 1.1 + exp(-d * d * 60.0) * exp(-t * 3.2) * 0.9;
  }
  return got;
}
// The room as it is met by a look from p along r, spread by 'blur'.
vec3 around(vec3 p, vec3 r, float blur) {
  float a = max(dot(r.xz, r.xz), 1e-5), b = dot(p.xz, r.xz);
  float t = (-b + sqrt(max(b * b - a * (dot(p.xz, p.xz) - 50.0), 0.0))) / a;
  vec3 h = p + r * t;
  float up = h.y;
  if (up > 5.0) { t = (5.0 - p.y) / max(r.y, 1e-4); h = p + r * t; up = 5.0; }
  vec3 got = walls * (0.05 + 0.1 * smoothstep(-1.5, 0.4, up) * smoothstep(9.0, 3.0, h.y));
  #ifndef PLAIN
  vec2 g = up < 4.99 ? vec2(atan(h.x, h.z) * 10.5, up * 1.25) : h.xz * 1.1;
  g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 q = fract(g) - 0.5;
  float s = 0.19 + blur * 1.3;
  float on = number(floor(g)) > 0.22 ? 1.0 : 0.12;
  got += walls * vec3(1.6, 1.4, 1.1) * on * exp(-dot(q, q) / (s * s)) * smoothstep(0.5, 0.3, abs(q.x)) * smoothstep(0.5, 0.3, abs(q.y)) * (0.036 / (0.012 + s * s)) * 0.62 * smoothstep(-1.2, -0.4, h.y);
  #endif
  // The dark deck below, with a little of the glass's green on it.
  got = mix(got, under * 0.05 + walls * 0.02, smoothstep(0.0, -0.4 - blur, r.y) * 0.9);
  // From high up, the console itself: its lit glass and its cream collar round that.
  if (p.y > 2.2 && r.y < -0.05) {
    vec3 c = p + r * ((p.y - 1.05) / -r.y);
    float d = length(c.xz), s_ = 0.06 + blur * 0.9;
    got = mix(got, under * 0.5, smoothstep(0.88 + s_, 0.88 - s_, d) * 0.9);
    got += vec3(0.8, 0.66, 0.44) * lamps * 0.8 * smoothstep(0.86 - s_, 0.96, d) * smoothstep(1.16 + s_, 1.06, d);
  }
  // The canopy overhead: cream leaves lit from behind, and the housing dark in the middle of it.
  if (p.y < 4.3 && r.y > 0.05) {
    vec3 c = p + r * ((4.36 - p.y) / r.y);
    float d = length(c.xz), s_ = 0.08 + blur * 0.9;
    got = mix(got, vec3(0.8, 0.6, 0.34) * (lamps * 0.42 + walls * 0.16), smoothstep(2.3 + s_, 2.3 - s_, d) * smoothstep(0.86 - s_, 0.95 + s_, d) * 0.85);
  }
  // The column.
  if (b < 0.0) {
    float n = -b / a;
    vec3 c = p + r * n;
    float d = length(c.xz);
    float in_ = smoothstep(0.29 + blur * 0.55, 0.23 - blur * 0.2, d) * smoothstep(1.34 - blur * 0.3, 1.5 + blur * 0.3, c.y) * smoothstep(3.75 + blur, 3.5 - blur, c.y);
    got = mix(got, rotor * (0.38 + 0.9 * exp(-d * d * 260.0) + 0.2 * cos(d * 60.0) * (1.0 - blur)), in_ / (1.0 + blur * 4.0));
  }
  return got;
}
vec3 misted(vec3 c) { float d = distance(cameraPosition, vAt); return mix(fogColor, c, exp(-fogDensity * fogDensity * d * d)); }
`;

const VERTEX = `
attribute vec4 ink;
attribute vec4 trait;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec3 vTint;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  vec4 world = modelMatrix * p;
  vAt = world.xyz;
  vFace = mat3(modelMatrix) * n;
  vLaid = uv;
  vInk = ink;
  vTrait = trait;
  // A letter set in a key that is one of many: its copy's colour says where in the atlas it is.
  if (trait.z == 3.0 && trait.w < 0.0) { vLaid = vTint.xy + uv * vTint.z; vTrait.w = 0.25; }
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

// What lies in the foot of a solid glass: q across it, 1 at its rim.
const HEARTS = `
vec3 heart(vec2 q, float kind, float seed, vec3 tone) {
  float r = length(q), a = atan(q.y, q.x);
  if (kind < 0.5) return tone * (0.35 + 0.65 * smoothstep(1.0, 0.1, r));
  if (kind < 1.5) {
    // Millefiori: canes packed in rings, each cut across, every ring its own colours.
    float ring = floor(r * 3.6 + 0.5), n = max(1.0, ring * 6.0), cell = floor(a / 6.28318 * n + 0.5 + seed * ring);
    float ca = (cell - seed * ring) / n * 6.28318;
    vec2 c = vec2(cos(ca), sin(ca)) * ring / 3.6;
    vec2 d = (q - c) * 3.6;
    float e = length(d) * 2.0, petal = 0.78 + 0.16 * cos(atan(d.y, d.x) * 6.0);
    vec3 one = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + seed + ring * 0.29));
    vec3 two = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + seed * 2.0 + ring * 0.29 + 0.45));
    vec3 c3 = e < 0.22 ? vec3(0.95, 0.75, 0.2) : e < 0.42 ? one * one : e < petal ? vec3(0.93, 0.92, 0.86) : e < 0.95 ? two * two : tone * 0.25;
    return c3 * (r > 0.96 ? 0.2 : 1.0);
  }
  if (kind < 2.5) {
    // Threads twisted out from the middle.
    float t = sin(a * 9.0 + r * 9.0 + seed * 20.0), u = sin(a * 9.0 - r * 5.0 + 1.6);
    return mix(tone * 0.5, vec3(0.95, 0.92, 0.85), smoothstep(0.55, 0.9, t)) + vec3(0.8, 0.12, 0.08) * smoothstep(0.75, 0.95, u) * 0.8;
  }
  if (kind < 3.5) {
    // A spiral of stars.
    float arm = pow(0.5 + 0.5 * cos(a * 2.0 - log(r + 0.05) * 4.2 + seed * 6.0), 3.0) * exp(-r * 2.0);
    float star = step(0.985, number(floor(q * 26.0) + seed)) * (1.0 - r);
    return vec3(0.01, 0.02, 0.07) + vec3(0.55, 0.65, 1.0) * arm * 1.5 + vec3(1.0, 0.8, 0.5) * exp(-r * r * 30.0) * 1.6 + star * 1.6;
  }
  if (kind < 4.5) {
    // A flower pressed in it.
    float petal = smoothstep(0.05, 0.0, r - 0.62 * (0.55 + 0.45 * abs(cos(a * 2.5 + seed))));
    return mix(tone * 0.3, mix(vec3(0.95, 0.85, 0.3), vec3(0.75, 0.12, 0.3), smoothstep(0.05, 0.5, r)), petal) + vec3(1.0, 0.8, 0.2) * smoothstep(0.13, 0.09, r);
  }
  return tone * (0.7 + 0.5 * mist(q * 5.0 + seed * 40.0));
}
`;

const FRAGMENT = `
uniform sampler2D wear;
uniform sampler2D slope;
uniform sampler2D faces;
uniform float per;
uniform float worn;
uniform float leant;
${SHARED}
${HEARTS}
#ifndef CLEAR
// Paint gone to crackle: how near its nearest crack is, in its own cells, and which cell.
vec3 crazed(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0, id = 0.0;
  vec2 one = vec2(0.0), two = vec2(9.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(number(i + g), number(i + g + 17.3)) * 0.86 + 0.07;
    vec2 v = g + o - f;
    float d = length(v);
    if (d < a) { b = a; two = one; a = d; one = v; id = number(i + g + 5.1); } else if (d < b) { b = d; two = v; }
  }
  // As far as the line half way between the two nearest, so a crack is as wide all along.
  return vec3(dot(0.5 * (one + two), normalize(two - one)), a, id);
}
#endif
void main() {
  vec3 N = normalize(vFace);
  vec3 way = cameraPosition - vAt;
  float far = length(way);
  vec3 V = way / far;
  float kind = floor(vTrait.z + 0.5);
  float high = over(vAt);
  float out_ = length(vAt.xz);
  float onTop = (1.0 - smoothstep(${f1(TOP.edge - 0.02)}, ${f1(TOP.edge + 0.05)}, out_)) * step(-0.05, high);
  float glowing = onTop * exp(-max(high, 0.0) / 0.13) * smoothstep(0.23, 0.46, out_);
  float pulse = onTop > 0.0 ? swell(vAt) : 0.0;
  vec3 got = vec3(0.0);
  #ifdef CLEAR
    // Thin clear glass: seen by what it mirrors and by its rim.
    if (dot(N, V) < 0.0) N = -N;
    float rim = 1.0 - max(dot(N, V), 0.0);
    float skim = 0.05 + 0.95 * pow(rim, 4.0);
    vec3 R = reflect(-V, N);
    got = around(vAt, R, 0.03) * skim * 0.9;
    float a = bearing(vAt);
    for (int i = -1; i <= 1; i++) {
      float b = a + float(i) * 1.0471976;
      vec3 L = lampAt(b) - vAt;
      got += lamps * pow(max(dot(N, normalize(normalize(L) + V)), 0.0), 9000.0) * (i == 0 ? 1.5 : 0.4) * step(out_, 1.3);
    }
    vec3 tone = vInk.rgb * vTint;
    got += tone * (0.02 + 0.3 * pow(rim, 3.0)) * (lamps * 0.35 + rotor * 0.3 + under * glowing + 0.04) + tone * pow(rim, 2.5) * vTrait.w;
    float veil = clamp(vTrait.x + 0.5 * pow(rim, 3.0), 0.0, 1.0);
    gl_FragColor = vec4(misted(got), veil);
  #else
  vec3 base = vInk.rgb;
  float open = clamp(vInk.a, 0.0, 1.0);
  float metal = vTrait.x;
  float gloss = vTrait.y;
  // The glass bevel, enamel and porcelain have their own lamp strengths in case.js.
  bool bevel = kind == 0.0 && abs(vTrait.w - 0.48) < 0.001;
  bool enamel = kind == 0.0 && abs(vTrait.w - 0.12) < 0.001;
  bool porcelain = kind == 0.0 && abs(vTrait.w - 0.3) < 0.001;
  if (kind < 0.5) base *= vTint;
  if (kind == 2.0) {
    got = base * vTint;
  } else if (kind == 1.0) {
    // A jewel over a lamp: pressed in facets, hot in its middle while it burns, dark coloured glass when it does not.
    vec3 tone = base * vTint;
    float power = max(tone.r, max(tone.g, tone.b));
    float edge = max(dot(N, V), 0.0);
    vec2 cut = N.xz * 9.0;
    float facet = 0.72 + 0.28 * sin(cut.x) * sin(cut.y);
    got = tone * (0.25 + 1.5 * edge * edge * facet) + vec3(1.0, 0.95, 0.85) * power * pow(edge, 7.0) * 0.8;
    got += around(vAt, reflect(-V, N), 0.03) * (0.04 + 0.7 * pow(1.0 - edge, 4.0));
    vec3 L = lampAt(bearing(vAt)) - vAt;
    got += lamps * pow(max(dot(N, normalize(normalize(L) + V)), 0.0), 400.0) * 2.5;
  } else if (bevel) {
    // The bevel's ink records the irregular falloff between the clips.
    vec2 at = vAt.xz * (1.0 + (0.97 - vAt.y) * 1.7);
    vec3 bed = water(at, swell(vAt));
    got = backlit(bed, under.g * 3.5 + under.r * 1.4) * base.g * (0.24 + 1.25 * mist(at * 47.0));
    got += around(vAt, reflect(-V, N), 0.08) * 0.06;
  } else if (kind == 4.0) {
    // Solid glass: the look bends in, and is met by the picture in its foot or by the far side.
    float pattern = floor(vTrait.w), R_ = fract(vTrait.w) , seed = gloss;
    vec3 U = facing(vAt), X = normalize(cross(U, vec3(0.31, 0.2, 0.93))), Z = cross(X, U);
    vec3 c = vAt - N * R_;                          // its middle, on the glass it stands on
    vec3 d = refract(-V, N, 0.66);
    float down = dot(vAt - c, U) / max(-dot(d, U), 1e-3);
    vec3 hit = vAt + d * down - c;
    vec2 q = vec2(dot(hit, X), dot(hit, Z)) / R_;
    vec3 tone = base * vTint;
    vec3 light = under * 1.25 + lamps * 0.5 + rotor * 0.12;
    vec3 seen;
    if (pattern == 6.0) {
      // Fractures in a green glass ball, with a second layer seen through it.
      vec2 front = vec2(dot(N, X), dot(N, Z)) + dot(N, U) * vec2(0.55, -0.8);
      vec2 back = front + vec2(dot(d, X), dot(d, Z)) * (-2.0 * dot(N, d));
      vec3 shard = crazed(front * 7.5 + seed * 41.0 + 0.32 * mist(front * 22.0));
      vec3 farShard = crazed(back * 8.5 - seed * 31.0);
      float fire = (1.0 - smoothstep(0.0, 0.1, shard.x)) * shard.z
                 + (1.0 - smoothstep(0.0, 0.08, farShard.x)) * farShard.z;
      seen = tone * light * (0.085 + 0.56 * shard.z * farShard.z + 0.68 * fire);
      seen += vec3(1.6, 2.0, 0.8) * light * fire * fire * fire;
      seen *= 0.53 + 0.76 * max(dot(N, V), 0.0);
      seen += 0.17 * around(vAt, reflect(-V, N), 0.05);
    } else {
      seen = dot(d, U) < 0.0 && dot(q, q) < 1.0 ? heart(q, pattern, seed, tone) * light : around(vAt, d, 0.12) * 0.5 + tone * light * 0.35;
    }
    // Bubbles hung in it, in a ring about its middle.
    if (pattern == 0.0 || pattern == 5.0) for (int i = 0; i < 7; i++) {
      float b = float(i) * 1.0472 + seed * 6.0;
      vec3 m = c + (i == 6 ? U * 0.55 : X * cos(b) * 0.46 + Z * sin(b) * 0.46 + U * 0.34) * R_;
      vec3 e = vAt - m; float br = R_ * (i == 6 ? 0.2 : 0.12), bb = dot(e, d), cc = dot(e, e) - br * br, disc = bb * bb - cc;
      if (disc > 0.0) { vec3 bn = normalize(e + d * (-bb - sqrt(disc))); float g = 1.0 - max(dot(bn, -d), 0.0); seen = mix(seen, tone * light * 0.2 + vec3(0.9, 1.0, 0.95) * light * 1.3 * pow(max(dot(bn, U), 0.0), 3.0), 0.75) + light * pow(g, 3.0) * 0.6; }
    }
    float edge = max(dot(N, V), 0.0), skim = 0.04 + 0.96 * pow(1.0 - edge, 5.0);
    got = seen * mix(vec3(1.0), tone, 0.35) + around(vAt, reflect(-V, N), 0.015) * skim * 1.6;
    got += tone * under * glowing * pow(1.0 - edge, 2.0) * 0.8;
    for (int i = -1; i <= 1; i++) { vec3 L = lampAt(bearing(vAt) + float(i) * 1.0471976) - vAt; got += lamps * pow(max(dot(N, normalize(normalize(L) + V)), 0.0), 900.0) * (i == 0 ? 9.0 : 3.0); }
    got *= 0.9 + 0.9 * pulse;
  } else {
    vec3 dx = dFdx(vAt), dy = dFdy(vAt);
    vec2 ux = dFdx(vLaid), uy = dFdy(vLaid);
    vec3 r1 = cross(dy, N), r2 = cross(N, dx);
    vec3 T = r1 * ux.x + r2 * uy.x, B = r1 * ux.y + r2 * uy.y;
    float size = max(dot(T, T), dot(B, B));
    T *= inversesqrt(max(size, 1e-20));
    B *= inversesqrt(max(size, 1e-20));
    float glowOwn = 0.0;
    vec2 laid = vLaid;
    if (kind == 3.0) { base = texture2D(faces, vLaid).rgb; glowOwn = vTrait.w; laid = vAt.xz + vAt.y; }
    #ifdef PIERCED
      // Sheet pierced in rows, what burns behind it seen through every hole.
      vec2 cell = vLaid * 74.0; cell.x += 0.5 * mod(floor(cell.y), 2.0);
      if (length(fract(cell) - 0.5) < 0.34) discard;
    #endif
    #ifdef CORAL
      const vec3 clean = vec3(0.5, 1.0, 0.0);
    #else
      const vec3 clean = vec3(0.0, 0.25, 0.1);
    #endif
    vec3 marks = mix(clean, texture2D(wear, laid / per).rgb, worn);
    #ifndef CORAL
      // Small bright brass is kept polished: little of the wear is left on it.
      if (kind == 0.0) marks = mix(marks, clean, 0.75 * smoothstep(0.7, 0.86, vTrait.y));
    #endif
    vec3 lean = vec3(0.0, 0.0, 1.0);
    #ifndef PLAIN
      lean = mix(lean, texture2D(slope, laid / per).xyz * 2.0 - 1.0, leant * (kind == 3.0 ? 0.25 : 1.0));
    #endif
    // Ribs along it.
    float rib = 0.0;
    if (kind == 0.0 && vTrait.w > 0.5) {
      float ph = vLaid.y * vTrait.w * 6.28318, fine = clamp(1.6 - fwidth(ph) * 0.5, 0.0, 1.0);
      rib = cos(ph) * 0.95 * fine;
      open *= 1.0 - 0.45 * fine * (0.5 - 0.5 * sin(ph));
    }
    #ifdef CORAL
      base *= 0.52 + 0.96 * marks.r;
      base = mix(base, base * vec3(0.6, 0.44, 0.28), marks.b * 0.75);
      base = mix(base * vec3(0.62, 0.5, 0.38), base, marks.g);
      open *= 0.68 + 0.32 * marks.g;
      lean.xy *= 0.9;
    #else
      if (kind == 5.0 || enamel) {
        // Cream paint, nine hundred years old: crazed in two sizes, lifted at the cracks, grimed, gone to bronze at its worst.
        vec2 warp = vLaid + 0.012 * vec2(mist(vLaid * 34.0), mist(vLaid * 34.0 + 9.0));
        if (enamel) warp += 0.004 * vec2(mist(vLaid * 118.0), mist(vLaid * 101.0));
        vec3 big = crazed(warp * 24.0), small = crazed(warp * 62.0 + 4.0);
        vec2 px = fwidth(vLaid); float pw = min(px.x + px.y, 0.004); float w1 = 0.016 + pw * 14.0, w2 = 0.02 + pw * 36.0;
        float c1 = (1.0 - smoothstep(0.0, w1, big.x)) * (0.55 + 0.45 * mist(vLaid * 31.0)), c2 = 1.0 - smoothstep(0.0, w2, small.x);
        float fade = clamp(1.3 - far * 0.24, 0.0, 1.0);
        float dirt = mist(vLaid * 5.0) * 0.55 + 0.45 * mist(vLaid * 19.0 + 7.0);
        float gone = smoothstep(0.74, 0.8, mist(vLaid * 14.0 + 31.0) * 0.55 + 0.5 * big.z * mist(vLaid * 5.5 + 2.0) + (1.0 - open) * 0.12);
        base *= enamel ? 0.91 + 0.12 * marks.r : 0.86 + 0.2 * big.z;
        if (enamel) {
          // The thumb marks in the roll collect grime. Only the lips polish bright.
          float lip = smoothstep(0.52, 0.8, open);
          float dent = smoothstep(0.823, 0.835, vAt.y) * (1.0 - lip);
          base *= vec3(1.26, 1.14, 1.41) * (1.23 - 0.84 * dent);
          open += 0.13 * (1.0 - open);
          float chip = smoothstep(0.38, 0.84, mist(vLaid * 19.0 + 32.0));
          c1 *= (0.24 + 0.64 * chip) * smoothstep(0.6, 1.0, open);
          // A split follows the grain just below the row of dents.
          float split = vAt.y - 0.798 + 0.01 * mist(vLaid * 18.0) + 0.005 * mist(vLaid * 130.0);
          c1 = max(c1, (1.0 - smoothstep(0.0, 0.0028, abs(split))) * (0.58 + 0.42 * chip));
          fade *= 1.0 - smoothstep(1.25, 2.7, far);
          dirt *= 0.76;
          gone *= 0.22;
        }
        base = mix(base, base * vec3(0.66, 0.5, 0.33), smoothstep(0.35, 0.85, dirt + (1.0 - open) * 0.45) * 0.8);
        base = mix(base, vec3(0.05, 0.032, 0.018), max(c1 * 0.82, c2 * 0.24 * clamp(1.9 - far * 1.5, 0.0, 1.0)) * fade);
        base = mix(base, vec3(0.2, 0.13, 0.07), gone * 0.85);
        gloss = mix((enamel ? 0.76 : 0.5) - 0.3 * dirt, 0.4, gone);
        metal = gone * 0.5;
        lean.xy = mix(lean.xy * 0.35, vec2(dFdx(big.x), dFdy(big.x)) * 3.0 * fade, c1 * 0.4);
      } else if (kind == 0.0) {
        float dirt = clamp(marks.g * 0.6 + (1.0 - open) * 0.55, 0.0, 1.0);
        float green = smoothstep(0.3, 0.9, marks.r * 0.8 + (1.0 - open) * 0.3) * smoothstep(0.45, 0.8, metal) * (1.0 - smoothstep(0.7, 0.9, gloss));
        base = mix(base, vec3(0.1, 0.2, 0.155), green * 0.42);
        base = mix(base, vec3(0.03, 0.021, 0.014), dirt * mix(0.66, 0.09, smoothstep(0.45, 0.85, gloss)));
        base = mix(base, base * 1.6 + 0.02, marks.b * mix(0.45, 0.08, smoothstep(0.55, 0.85, gloss)) * open);
        metal *= 1.0 - 0.4 * dirt - 0.3 * green;
        gloss = clamp(gloss + 0.04 * marks.b - 0.28 * dirt * max(0.0, 1.06 - gloss) * 1.6 - 0.2 * green, 0.04, 0.97);
      } else {
        float dirt = clamp(marks.g * 0.6 + (1.0 - open) * 0.4, 0.0, 1.0);
        base = mix(base, base * vec3(0.55, 0.45, 0.34), dirt * 0.42);
        gloss = clamp(gloss - 0.2 * dirt, 0.04, 0.95);
      }
    #endif
    // What is turned, polished or painted is smoother than what is cast.
    #ifndef CORAL
      if (kind == 0.0 || kind == 3.0) lean.xy *= mix(0.5, 0.07, smoothstep(0.42, 0.78, vTrait.y));
    #endif
    lean.xy *= clamp(5.0 / far, 0.0, 1.0);
    vec3 G = N;
    N = normalize(T * lean.x + B * (lean.y + rib) + N * max(lean.z, 0.2));
    vec3 body = base * (1.0 - 0.82 * metal);
    vec3 shine = mix(vec3(0.045), base, metal);
    float power = exp2(2.0 + 8.0 * gloss), hard = 0.2 + 3.0 * gloss * gloss;
    vec2 off = vAt.xz / max(out_, 1e-3);
    // From all round: the walls' amber, more of it on what faces them.
    vec3 soft = mix(walls, vec3(dot(walls, vec3(0.42, 0.4, 0.18))), 0.42);
    got = body * soft * (0.12 + 0.13 * (0.5 + 0.5 * dot(N.xz, off)) * (1.0 - 0.45 * abs(N.y)) + 0.05 * max(N.y, 0.0) + 0.09 * max(-N.y, 0.0)) * open;
    // The column.
    vec3 q = vec3(0.0, clamp(vAt.y + out_ * 0.8, 1.6, 3.4), 0.0) - vAt;
    float d = length(q);
    float reach = 1.0 / (0.5 + 1.5 * d * d);
    got += body * rotor * reach * max(0.0, (dot(N, q / d) + 0.2) / 1.2) * 0.4 * mix(open, 1.0, 0.3);
    // The lamps, one to a panel, and what spills from its neighbours'.
    float a0 = bearing(vAt);
    for (int i = -1; i <= 1; i++) {
      float a = a0 + float(i) * 1.0471976;
      vec3 at = lampAt(a), L = normalize(at - vAt);
      // On the housing over it a lamp's own bulb falls, close by.
      vec3 near_ = at + vec3(0.0, 0.06, 0.0) - vAt;
      float c = cone(vAt, at, a) + 0.05 + smoothstep(3.42, 3.55, vAt.y) * 0.13 / (0.05 + dot(near_, near_));
      float on = max(dot(N, L), 0.0) * smoothstep(-0.05, 0.15, dot(G, L));
      float glint = pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * step(0.001, on);
      got += lamps * c * (body * on * 1.05 + shine * glint) * mix(open, 1.0, 0.35);
    }
    // High up, the canopy's little lamps from beyond, and what the lit console sends back up.
    float aloft = smoothstep(1.7, 3.4, vAt.y);
    if (vAt.y > 3.4) {
      // The housing's own two rings of little lamps, and the rotor's green on whatever looks down at it.
      vec2 at = vec2(out_, vAt.y);
      vec2 one = vec2(0.674, 4.080) - at, two = vec2(0.377, 3.679) - at;
      vec2 leant2 = vec2(dot(N.xz, off), N.y);
      float lit_ = 0.011 / (0.006 + dot(one, one)) * (0.35 + 0.65 * max(dot(leant2, normalize(one)), 0.0)) + 0.006 / (0.006 + dot(two, two)) * (0.35 + 0.65 * max(dot(leant2, normalize(two)), 0.0));
      got += lamps * lit_ * (body + shine * 0.5) * (0.4 + 0.6 * open);
      got += rotor * (body + shine * 0.35) * max(-N.y, 0.0) * 0.34 * exp(-max(out_ - 0.33, 0.0) * 5.5);
    }
    if (aloft > 0.0) got += body * aloft * (lamps * (0.12 + 0.34 * (0.5 + 0.5 * dot(N.xz, off)) + 0.3 * max(-N.y, 0.0)) + walls * 0.12 + under * 0.1 * max(-N.y, 0.0)) * open;
    // Up through the glass, on whatever hangs over it.
    vec3 U = facing(vAt);
    float up = dot(N, U);
    // Cool reflected light wraps the sides of the fittings, strongest under a lip.
    vec3 pale = under * vec3(1.0, 1.0, 1.72);
    got *= 1.0 - glowing * mix(vec3(0.72, 0.28, 0.18), vec3(0.12, 0.42, 0.48), alarm);
    got += pale * glowing * (1.25 - 0.76 * up) * (body * 3.2 + shine * 1.05) * (1.0 + 2.5 * pulse);
    // What it mirrors.
    vec3 R = reflect(-V, N);
    float skim = pow(1.0 - max(dot(N, V), 0.0), 5.0), blur = (1.0 - gloss) * 0.55;
    vec3 sheen = shine + (1.0 - shine) * skim * gloss * gloss;
    vec3 seen = around(vAt, R, blur);
    if (onTop > 0.0) { float dn = -dot(R, U); if (dn > 0.0) {
      // The panel itself, where the look comes down on it: its bright and dark glass, the cream of the collar beyond and of the saucers within.
      vec3 h = vAt + R * (max(high, 0.0) / max(dn, 0.05));
      float at = length(h.xz), soft2 = 0.03 + blur * 0.4;
      float pat = mist(h.xz * 19.0) * 0.65 + mist(h.xz * 47.0) * 0.35;
      vec3 there = mix(pale * (0.55 + 4.0 * mix(pat * pat, 0.25, clamp(blur * 2.0, 0.0, 1.0))), vec3(0.8, 0.68, 0.48) * (lamps * 0.8 + walls * 0.1), max(smoothstep(0.95 - soft2, 0.95 + soft2, at), smoothstep(0.47 + soft2, 0.47 - soft2, at)) * 0.75);
      seen = mix(seen, there * exp(-max(high, 0.0) * 1.6), smoothstep(0.0, 0.2, dn));
    } }
    got += seen * sheen * mix(open, 1.0, 0.15) * (0.3 + 1.7 * gloss);
    // Light comes through on both sides of the narrow frame next to the bevel.
    float frame = glowing * metal * smoothstep(0.875, 0.924, out_);
    got = mix(got, got * 0.43 + pale * (0.32 + 0.45 * gloss), frame);
    // What has a light of its own on it: a face with a lamp behind it, or a thing in a lit jar.
    if (kind == 0.0 && vTrait.w > 0.0 && vTrait.w < 0.5) glowOwn = vTrait.w * 3.0;
    got += base * glowOwn * (under * 0.2 + 0.16);
    if (porcelain) got += pale * base * (0.08 + 1.65 * (1.0 - smoothstep(0.29, 0.46, out_)));
    if (enamel) {
      // Grazing streaks on the rolled edge and the sides of the pressed slots.
      float side = dot(N.xz, vec2(-off.y, off.x));
      float slot = smoothstep(0.16, 0.42, side) * smoothstep(0.56, 0.86, open);
      got += (lamps + 0.35 * rotor) * (0.41 * slot + 0.26 * pow(max(0.0, N.y), 6.0)) * open;
    }
  }
  gl_FragColor = vec4(misted(max(got, vec3(0.0))), 1.0);
  #endif
  #include <tonemapping_fragment>
  #ifndef CLEAR
    if (bevel || porcelain) gl_FragColor.rgb = turquoise(gl_FragColor.rgb);
  #endif
  #include <colorspace_fragment>
}`;

///////////////
// The panels' glass
///////////////

const PANE_VERTEX = `
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec3 vTint;
varying vec2 vOn;
varying vec3 vSide;
varying vec3 vDown;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vAt = world.xyz;
  vFace = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0);
  vSide = mat3(modelMatrix) * vec3(1.0, 0.0, 0.0);
  vDown = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0);
  vLaid = uv;
  vOn = position.xz;
  vInk = vec4(1.0); vTrait = vec4(0.0); vTint = vec3(1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const PANE = `
uniform sampler2D works;                            // what lies under the glass: red the cast tracery, green the roots under that, blue scratches
uniform sampler2D cover;                            // what stands on it, soft
uniform float own;
uniform float level;
${SHARED}
varying vec2 vOn;
varying vec3 vSide;
varying vec3 vDown;
float roots(vec2 p) { return texture2D(works, p).g; }
void main() {
  vec3 N = normalize(vFace), way = cameraPosition - vAt, V = normalize(way);
  vec3 X = normalize(vSide), Z = normalize(vDown);
  // The look bends as it goes into the glass; how far it has gone aside for each metre down.
  vec3 d = refract(-V, N, 0.68);
  vec2 aside = vec2(dot(d, X), dot(d, Z)) / max(-dot(d, N), 0.2);
  float turn = own * 1.0472, c = cos(turn), s = sin(turn);
  mat2 spin = mat2(c, -s, s, c);
  vec2 shift = vec2(own * 0.37, own * 0.21);
  float standing = texture2D(cover, vLaid).r;
  vec2 p1 = vOn + aside * 0.014, p2 = vOn + aside * 0.042;
  float web = texture2D(works, spin * p1 * 1.15 + shift).r;
  float webEdge = web - texture2D(works, spin * (p1 + vec2(0.0, 0.004)) * 1.15 + shift).r;
  float deep = roots(spin * p2 * 0.95 + shift.yx);
  // The moving light sits well below the face, behind the branches and the motes.
  vec3 tone = water(vAt.xz + (X.xz * aside.x + Z.xz * aside.y) * 0.064, swell(vAt));
  vec2 cell = p2 * 46.0 + vec2(0.0, time * 0.22 + own * 3.0), in_ = fract(cell) - 0.5;
  float id = number(floor(cell));
  float mote = step(0.9, id) * smoothstep(0.13, 0.03, length(in_ + 0.25 * vec2(sin(time * 0.7 + id * 40.0), 0.0))) * (0.4 + 0.6 * sin(time + id * 60.0));
  tone += vec3(1.2, 2.0, 1.9) * mote;
  vec3 got = backlit(tone, level) * (1.0 - 0.62 * deep);
  // The tracery catches the light from below on its edges and the lamps' on its face.
  vec3 cast_ = vec3(0.40, 0.23, 0.09) * (lamps * 0.32 + walls * 0.08) + vec3(0.2, 0.7, 0.5) * level * 0.05;
  got = mix(got, cast_ * (0.75 + 2.2 * webEdge), web * 0.45);
  // Under what stands on it the glass is dark, and a little beyond.
  got *= 1.0 - 0.72 * standing;
  // Its own face: dust, scratches where sleeves have gone, and what it mirrors.
  float scratch = texture2D(works, vOn * 1.7 + own * 0.31).b;
  float dust = mist(vOn * 90.0) * mist(vOn * 9.0 + own);
  float skim = 0.045 + 0.9 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 wavy = normalize(N + 0.012 * vec3(mist(vOn * 21.0) - 0.5, 0.0, mist(vOn * 21.0 + 5.0) - 0.5));
  got += around(vAt, reflect(-V, wavy), 0.012 + 0.05 * dust) * skim * (1.0 - 0.6 * standing);
  float a = bearing(vAt);
  vec3 L = normalize(lampAt(a) - vAt), H = normalize(L + V);
  float on = cone(vAt, lampAt(a), a) * (1.0 - 0.8 * standing);
  float cut = dot(wavy, H);
  got += lamps * on * (smoothstep(0.999962, 0.999982, cut) * 7.0 + pow(max(cut, 0.0), 5000.0) * 0.5 + pow(max(cut, 0.0), 420.0) * 0.07 + scratch * pow(max(cut, 0.0), 60.0) * 0.4 + dust * 0.02 + scratch * 0.012);
  gl_FragColor = vec4(misted(got), 1.0);
  #include <tonemapping_fragment>
  gl_FragColor.rgb = turquoise(gl_FragColor.rgb);
  #include <colorspace_fragment>
}`;

///////////////
// The materials
///////////////

const come = {};
const pictures = {};
// The corridors' own wear: verdigris, grime and rubbed places, and how the face leans (areas/halls).
function picture(name) {
  come[name] ??= { value: 0 };
  if (new URL(import.meta.url).protocol === 'file:' || typeof globalThis.document?.createElementNS !== 'function') return null;
  pictures[name] ??= (() => {
    const texture = new THREE.TextureLoader().load(new URL(`../areas/halls/${name}.jpg`, import.meta.url).href, () => { come[name].value = 1; });
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  })();
  return pictures[name];
}

// Every material of the console, sharing one set of lights. 'faces' the atlas (faces.js), 'works' what lies under the glass.
export function finishes(faces, works) {
  const air = {
    time: { value: 0 }, alarm: { value: 0 },
    rotor: { value: new THREE.Color() }, lamps: { value: new THREE.Color() }, walls: { value: new THREE.Color() }, under: { value: new THREE.Color() },
    ripple: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 9)) },
    fogColor: { value: new THREE.Color('#140A04') }, fogDensity: { value: 0.018 },
  };
  const base = plain ? { PLAIN: '' } : {};
  const one = (name, wear, per, defines = {}, more = {}) => new THREE.ShaderMaterial({
    name, defines: { ...base, ...defines }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { ...air, faces: { value: faces }, wear: { value: picture(`${wear}-wear`) }, slope: { value: picture(`${wear}-slope`) }, per: { value: per }, worn: come[`${wear}-wear`], leant: come[`${wear}-slope`] },
    ...more,
  });
  return {
    air,
    works: one('tardis-console', 'metal', 0.55),
    coral: one('tardis-console-coral', 'coral', 0.33, { CORAL: '' }),
    pierced: one('tardis-console-pierced', 'metal', 0.55, { PIERCED: '' }, { side: THREE.DoubleSide }),
    clear: one('tardis-console-clear', 'metal', 0.55, { CLEAR: '' }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
    pane: (own, cover) => new THREE.ShaderMaterial({
      name: 'tardis-console-pane', defines: base, vertexShader: PANE_VERTEX, fragmentShader: PANE,
      uniforms: { ...air, works: { value: works }, cover: { value: cover }, own: { value: own }, level: { value: 1 } },
    }),
  };
}
