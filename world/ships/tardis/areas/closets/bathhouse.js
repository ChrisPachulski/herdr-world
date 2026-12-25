// What the bath house is lit and skinned with. Its light: lamps with the columns' shadows behind them,
// the sun through the great window falling in the window's own colours, a net of light off the water,
// and the room itself caught in everything polished, from a picture taken of it once from its middle.
// Its skins are worked out as they are drawn, so no two tiles, stones or hammer marks are the same.
import { THREE } from './kit.js';
import { LOW, PAGE } from './glazed.js';
import { glimpse, GLIMPSE } from '../../self.js';

const LAMPS = 13;
const PILLARS = 8;

const HEAD = `
uniform mat4 toRoom;
uniform float now;
uniform vec3 lampAt[${LAMPS}];
uniform vec3 lampTint[${LAMPS}];
uniform float lampReach[${LAMPS}];
uniform vec3 pillar[${PILLARS}];
uniform vec3 roomLow;
uniform vec3 roomHigh;
uniform vec3 sky;
uniform vec3 bounce;
uniform sampler2D glassMap;
uniform vec3 glassLow;
uniform vec2 glassSize;
uniform vec3 sunWay;
uniform vec3 sunPower;
uniform vec3 boxLow;
uniform vec3 boxHigh;
uniform vec4 pond;
uniform vec2 pondY;
uniform samplerCube roomCube;
uniform vec4 cubeAt;
uniform vec3 ink;
uniform vec3 ink2;
uniform vec3 ink3;
uniform vec4 grain;
varying vec3 vInRoom;
varying vec2 vMetre;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// A soft noise from 0 to 1 and its slope.
vec4 cloud(vec3 x) {
  vec3 p = floor(x); vec3 w = fract(x);
  vec3 u = w * w * (3.0 - 2.0 * w); vec3 du = 6.0 * w * (1.0 - w);
  float a = h3(p), b = h3(p + vec3(1, 0, 0)), c = h3(p + vec3(0, 1, 0)), d = h3(p + vec3(1, 1, 0));
  float e = h3(p + vec3(0, 0, 1)), f = h3(p + vec3(1, 0, 1)), g = h3(p + vec3(0, 1, 1)), h = h3(p + vec3(1, 1, 1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
float clouds(vec3 x) { return cloud(x).x * 0.52 + cloud(x * 2.03 + 7.1).x * 0.27 + cloud(x * 4.1 + 3.7).x * 0.14 + cloud(x * 8.3 + 1.3).x * 0.07; }
// How the water's face slopes at a point of it.
vec2 swell(vec2 q, float t) {
  vec2 s = vec2(0.0);
  s += vec2(0.8, 0.6) * cos(dot(q, vec2(0.8, 0.6)) * 5.1 + t * 1.3) * 0.05;
  s += vec2(-0.55, 0.83) * cos(dot(q, vec2(-0.55, 0.83)) * 8.3 + t * 1.7) * 0.045;
  s += vec2(0.98, -0.2) * cos(dot(q, vec2(0.98, -0.2)) * 13.0 - t * 2.1 + sin(q.y * 3.0)) * 0.035;
  s += vec2(0.3, 0.95) * cos(dot(q, vec2(0.3, 0.95)) * 21.0 + t * 2.9 + sin(q.x * 4.0)) * 0.026;
  return s;
}
// The closed net of light that moving water throws.
float net(vec2 q, float t) {
  vec2 p = mod(q * 6.28318, 6.28318) - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}
// How much of the way from a along d the columns leave open, each edge soft by its distance.
float open(vec3 a, vec3 d, float soft) {
  float s = 1.0;
  float l = max(dot(d.xz, d.xz), 1e-4);
  for (int i = 0; i < ${PILLARS}; i++) {
    vec2 o = pillar[i].xy - a.xz;
    float t = dot(o, d.xz) / l;
    if (t <= 0.0 || t >= 1.0) continue;
    float w = 0.02 + soft * t * sqrt(l);
    if (a.y + d.y * t > 3.62) continue;
    s *= smoothstep(pillar[i].z - w, pillar[i].z + w, length(o - d.xz * t));
  }
  return s;
}
// The great window seen from a point the way given.
vec4 through(vec3 at, vec3 way, float blur, float soft) {
  if (way.z > -0.02) return vec4(0.0);
  float k = (glassLow.z - at.z) / way.z;
  vec2 uv = (at.xy + way.xy * k - glassLow.xy) / glassSize;
  if (k < 0.04 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return vec4(textureLod(glassMap, uv, blur).rgb, 1.0) * open(at, way * k, soft);
}
vec3 mirrored(vec3 d, float blur) {
  vec3 c = textureLod(roomCube, d * mat3(toRoom), blur).rgb;
  c = pow(max(c, 0.0), vec3(2.2));
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.82);
  return c / (1.1 - min(c, vec3(1.0)));
}
float glint(float nh, float a) { float a2 = a * a; float d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d); }
// The ways across and up a face, from how its place and its metres run over the picture.
void ways(vec3 n, vec3 p, vec2 m, out vec3 t, out vec3 b) {
  vec3 px = dFdx(p), py = dFdy(p);
  vec2 mx = dFdx(m), my = dFdy(m);
  float s = sign(mx.x * my.y - mx.y * my.x);
  t = (px * my.y - py * mx.y) * s;
  b = (py * mx.x - px * my.x) * s;
  t = normalize(t - n * dot(n, t) + 1e-9);
  b = normalize(b - n * dot(n, b) + 1e-9);
}
// One tile of a wall laid in courses: which it is, how its face leans, and the grout about it.
float laid(vec2 q, vec2 size, float shift, float gap, float bevel, out vec2 id, out vec2 lean, out float rim) {
  vec2 g = q / size;
  g.x += shift * mod(floor(g.y), 2.0);
  id = floor(g);
  vec2 f = (fract(g) - 0.5) * size;
  vec2 e = size * 0.5 - abs(f);
  float d = min(e.x, e.y);
  vec2 fw = fwidth(q);
  float px = max(fw.x, fw.y);
  float far = clamp(1.25 - px / (min(size.x, size.y) * 0.2), 0.0, 1.0);
  rim = clamp(1.0 - (d - gap * 0.5) / bevel, 0.0, 1.0);
  vec2 way = e.x < e.y ? vec2(sign(f.x), 0.0) : vec2(0.0, sign(f.y));
  lean = (way * rim * rim * 0.85 + (h22(id + 3.7) - 0.5) * 0.07 + f / size * 0.09) * far;
  rim *= far;
  return (1.0 - smoothstep(gap * 0.5 - px * 0.5, gap * 0.5 + px * 0.6 + 0.0004, d)) * clamp(1.6 - px / (min(size.x, size.y) * 0.5), 0.35, 1.0);
}
`;

// Each skin, laid on (C its colour, ro and me its gloss, N its face, cav how open its hollows are)
// from p its place in the room and m its place on its own face, in metres.
const SKINS = {
  plain: '',
  // Metal handled and steamed for years: tarnish in soft clouds, bright where it is rubbed.
  metal: `
  { vec4 a = cloud(p * 7.0); float b = clouds(p * 23.0);
    float dull = smoothstep(0.42, 0.75, a.x * 0.6 + b * 0.5);
    C = mix(C, C * ink, dull * grain.x); ro = clamp(ro + 0.28 * dull * grain.x + 0.1 * (b - 0.5), 0.05, 1.0);
    N = normalize(N + (cloud(p * 60.0).yzw) * grain.y); }`,
  // Clear glass: seen through where it is dark, solid where it shines or is seen edge on (house, below).
  glass: '',
  // The lanterns' glass, its three edges leaded: m is how near a point is to two of a pane's corners.
  lantern: `
  float lead = 1.0 - smoothstep(0.018, 0.034, min(min(m.x, m.y), 1.0 - m.x - m.y));
  C = mix(C, ink, lead); me = lead * 0.9; ro = mix(ro, 0.25, lead);
  totalEmissiveRadiance *= (1.0 - lead) * (0.75 + 0.6 * cloud(p * 23.0).x);`,
  // A bottle with a lamp behind it: its colour burns where one looks through its middle, and goes dark at its rim.
  phial: `
  { float core = pow(max(dot(N, E), 0.0), 1.4); vec4 a = cloud(p * vec3(19.0, 8.0, 19.0));
    totalEmissiveRadiance += pow(C, vec3(1.25)) * (0.02 + 0.85 * core * (0.25 + 0.95 * a.x)); C *= 0.05; N = normalize(N - a.yzw * 0.008); diffuseColor.a = mix(0.98, 0.5, core); }`,
  // Glaze over clay, its faces a little uneven, its colour pooling.
  glaze: `
  { vec4 a = cloud(p * 5.0); N = normalize(N - a.yzw * grain.x); C *= 0.94 + 0.12 * cloud(p * 2.3).x; ro += 0.05 * cloud(p * 31.0).x * grain.y; }`,
  // The walls: bottle-green tile below, a band of glass mosaic, cream brick tile above.
  wall: `
  { vec3 T, B; ways(N, p, m, T, B);
    vec2 id, lean; float rim, gone;
    float w = clouds(vec3(m * 1.7, 2.0));
    if (p.y < grain.x || (p.y > grain.y && p.y < grain.y + 0.075)) {
      gone = laid(m, vec2(0.1125), 0.0, 0.004, 0.013, id, lean, rim);
      float k = h2(id), k2 = h2(id + 17.0);
      C = mix(vec3(0.006, 0.075, 0.062), vec3(0.012, 0.13, 0.115), k);
      C = mix(C, vec3(0.012, 0.085, 0.15), step(0.8, k2) * 0.8);
      C *= (0.6 + 0.8 * k2) * (1.0 + 1.1 * rim) * (0.75 + 0.5 * cloud(vec3(m * 19.0, k * 40.0)).x);
      C = mix(C, vec3(0.016, 0.017, 0.015), gone);
    } else if (p.y < grain.y) {
      gone = laid(m, vec2(0.0125), 0.0, 0.0016, 0.003, id, lean, rim);
      vec2 fw = fwidth(m); float px = max(fw.x, fw.y);
      vec2 at = mix((id + 0.5) * 0.0125, m, smoothstep(0.003, 0.009, px));
      C = textureLod(map, vec2(at.x / grain.z, (at.y - grain.x) / (grain.y - grain.x)), clamp(log2(px * 470.0), 0.0, 5.0)).rgb * (0.7 + 0.6 * h2(id));
      float gold = smoothstep(0.12, 0.3, C.r - C.b * 1.5) * step(C.b, C.g * 0.62) * step(0.45, C.g / max(C.r, 1e-3));
      me = gold * 0.85; lean *= 1.7;
      C = mix(C, vec3(0.05, 0.045, 0.036), gone);
    } else {
      gone = laid(m, vec2(0.2, 0.1), 0.5, 0.0035, 0.015, id, lean, rim);
      float k = h2(id), k2 = h2(id + 9.0);
      C = mix(vec3(0.64, 0.585, 0.47), vec3(0.77, 0.72, 0.6), k) * (0.82 + 0.28 * k2) * (1.0 - 0.1 * rim);
      C *= 0.88 + 0.24 * cloud(vec3(m * 13.0, k * 30.0)).x;
      C = mix(C, vec3(0.2, 0.16, 0.11), gone);
    }
    // Fine cracks in the glaze, damp and grime toward the floor and in runs down the wall.
    float craze = smoothstep(0.035, 0.0, abs(cloud(vec3(m * 42.0, h2(id) * 9.0)).x - 0.5)) * clamp(1.4 - fwidth(m.x) * 700.0, 0.0, 1.0);
    C *= 1.0 - 0.22 * craze;
    float runs = smoothstep(0.62, 0.9, clouds(vec3(m.x * 6.0, m.y * 0.7, 4.0)));
    float low = smoothstep(0.55, 0.0, p.y) * smoothstep(0.3, 0.7, w);
    C *= 1.0 - 0.45 * max(runs * 0.6, low);
    ro = mix(0.07 + 0.07 * h2(id + 5.0) + 0.3 * max(runs * 0.5, low), 0.85, gone);
    cav = 1.0 - 0.45 * gone;
    N = normalize(N + T * lean.x + B * lean.y); }`,
  // Glass mosaic after a drawing: each stone takes the drawing's colour at its middle and its own lean.
  mosaic: `
  { vec3 T, B; ways(N, p, m, T, B);
    vec2 id, lean; float rim;
    float gone = laid(m, vec2(grain.x), 0.0, grain.x * 0.13, grain.x * 0.24, id, lean, rim);
    vec2 fw = fwidth(m); float px = max(fw.x, fw.y);
    vec2 at = mix((id + 0.5) * grain.x, m, smoothstep(grain.x * 0.25, grain.x * 0.8, px));
    C = textureLod(map, at / grain.yz, clamp(log2(px * float(textureSize(map, 0).x) / grain.y), 0.0, 6.0)).rgb * ink * (0.68 + 0.64 * h2(id));
    float gold = smoothstep(0.1, 0.28, C.r - C.b * 1.5) * step(C.b, C.g * 0.62) * step(0.45, C.g / max(C.r, 1e-3));
    me = gold * 0.85; ro = mix(0.1 + 0.12 * h2(id + 2.0), 0.8, gone); lean *= 1.5;
    C = mix(C, ink2, gone * 0.85);
    C *= 0.8 + 0.35 * clouds(p * 2.1);
    N = normalize(N + T * lean.x + B * lean.y); }`,
  // The floor: eight-sided slabs of veined white marble with small dark stones between, worn, and
  // wet round the pool where the water levels every joint and lies like glass.
  floor: `
  { vec2 g = m / 0.26; vec2 id = floor(g); vec2 f = fract(g) - 0.5; vec2 k = abs(f);
    float c = 1.0 - k.x - k.y; float t = 0.27;
    vec2 fw = fwidth(m); float px = max(fw.x, fw.y) / 0.26;
    float dot_ = 1.0 - smoothstep(-px * 0.5, px * 0.5, c - t);
    float d = mix(min(0.5 - max(k.x, k.y), (c - t) * 0.707), (t - c) * 0.707, step(c, t));
    vec2 which = c < t ? floor(g + 0.5) + 91.0 : id;
    float r1 = h2(which), r2 = h2(which + 7.0);
    vec3 q = vec3(m, 0.0) * 2.2 + vec3(r1, r2, r1 + r2) * 37.0;
    vec4 warp = cloud(q * 1.3);
    float v = clouds(q * vec3(1.0, 2.1, 1.0) + warp.yzw * 0.35);
    float vein = pow(1.0 - abs(2.0 * v - 1.0), 12.0);
    vec3 pale = mix(vec3(0.7, 0.68, 0.63), vec3(0.84, 0.82, 0.77), r1) * (0.86 + 0.2 * v) * (1.0 - 0.55 * vein);
    vec3 deep = mix(vec3(0.012, 0.022, 0.02), vec3(0.02, 0.05, 0.042), r1) + vec3(0.14, 0.15, 0.12) * vein;
    C = mix(pale, deep, dot_);
    float gone = (1.0 - smoothstep(0.004, 0.008 + px, d)) * clamp(1.5 - px * 6.0, 0.3, 1.0);
    vec2 from = max(max(pond.xy - p.xz, p.xz - pond.zw), 0.0);
    float near = length(from);
    float spill = clouds(vec3(p.xz * 1.5, 1.0));
    float wet = smoothstep(0.5, 0.56, spill + 0.34 * exp(-near / 0.42) - 0.05);
    float scuff = clouds(vec3(p.xz * 3.1, 8.0));
    // Somebody barefoot got out not long ago.
    float foot = 0.0;
    for (int i = 0; i < 9; i++) {
      float s = float(i); float side = mod(s, 2.0) * 2.0 - 1.0;
      vec2 at = vec2(4.55 + 0.23 * s + 0.1 * sin(s), -3.75 + 0.05 * s + 0.12 * sin(s * 0.7)) ;
      vec2 u = p.xz - at; u = vec2(u.x * 0.985 + u.y * 0.17, -u.x * 0.17 + u.y * 0.985); u.y -= side * 0.085;
      if (dot(u, u) > 0.04) continue;
      float a = length((u - vec2(0.055, side * 0.008)) / vec2(0.062, 0.043)); a = min(a, length((u + vec2(0.075, 0.0)) / vec2(0.037, 0.031)));
      a = min(a, length((u - vec2(0.0, side * 0.021)) / vec2(0.09, 0.02)));
      for (int j = 0; j < 5; j++) a = min(a, length(u - vec2(0.13 - 0.009 * float(j) , side * (-0.03 + 0.016 * float(j)))) / (0.0125 - 0.0012 * float(j)));
      foot = max(foot, (1.0 - smoothstep(0.85, 1.1, a)) * (1.0 - 0.075 * s));
    }
    wet = max(wet, foot);
    C = mix(C, vec3(0.09, 0.075, 0.055), gone);
    C *= 1.0 - 0.3 * smoothstep(0.5, 0.75, scuff) * (1.0 - wet);
    C *= mix(1.0, 0.62, wet);
    ro = mix(0.13 + 0.2 * smoothstep(0.42, 0.72, scuff) + 0.45 * gone, 0.035, wet);
    vec2 lean = (h22(which) - 0.5) * 0.012 * (1.0 - wet) + (cloud(vec3(p.xz * 7.0, 2.0)).yz) * mix(0.0035, 0.006, wet);
    N = normalize(N + vec3(lean.x, 0.0, lean.y)); }`,
  // Stone cut from the block: veins that run on through it, whatever its shape.
  marble: `
  { vec3 q = p * grain.x; vec4 warp = cloud(q * 0.9 + 5.0); vec3 z = q + warp.yzw * 0.45;
    float v = clouds(z); float vein = pow(1.0 - abs(2.0 * v - 1.0), grain.y);
    float fine = pow(1.0 - abs(2.0 * clouds(z * 2.3 + 11.0) - 1.0), 14.0);
    float patch_ = smoothstep(0.35, 0.7, cloud(q * 1.7 + 2.0).x);
    C = mix(ink, ink2, patch_ * 0.75) ; C = mix(C, ink3, clamp(vein * 0.85 + fine * 0.35, 0.0, 1.0));
    float wear = clouds(p * 6.0);
    ro = grain.z + 0.16 * smoothstep(0.5, 0.75, wear);
    float low = smoothstep(0.3, 0.0, p.y) * smoothstep(0.35, 0.7, clouds(p * 4.0)) * step(-0.02, p.y);
    C *= 1.0 - 0.35 * low; ro += 0.2 * low;
    N = normalize(N - cloud(p * 9.0).yzw * 0.006); }`,
  // Copper beaten by hand in riveted sheets, green where the steam has lain.
  copper: `
  { vec3 T, B; ways(N, p, m, T, B);
    vec2 g = m / grain.x; vec2 id = floor(g); vec2 best = vec2(0.0); float least = 9.0, k = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)); vec2 r = o + 0.5 + (h22(id + o) - 0.5) * 0.85 - fract(g); float d = dot(r, r);
      if (d < least) { least = d; best = r; k = h2(id + o + 5.0); }
    }
    vec2 fw = fwidth(m); float px = max(fw.x, fw.y);
    float far = clamp(1.15 - px / (grain.x * 0.2), 0.0, 1.0);
    vec2 lean = -best * (0.5 + 0.4 * k) * smoothstep(0.42, 0.12, least) * far * grain.w;
    float seam = 9.0; float rivet = 0.0;
    if (grain.y > 0.0) {
      vec2 s = vec2(grain.y, grain.z); vec2 u = (fract(m / s) - 0.5) * s; vec2 e = s * 0.5 - abs(u);
      seam = min(e.x, e.y);
      vec2 way = e.x < e.y ? vec2(sign(u.x), 0.0) : vec2(0.0, sign(u.y));
      lean = mix(lean, way * 0.7 * smoothstep(0.02, 0.012, abs(seam - 0.014) ), smoothstep(0.026, 0.018, seam) * clamp(1.4 - px * 90.0, 0.0, 1.0));
      float along = e.x < e.y ? m.y : m.x; vec2 v = vec2((fract(along / 0.075) - 0.5) * 0.075, seam - 0.036);
      float r = length(v) / 0.0085; float up = clamp(1.4 - px * 260.0, 0.0, 1.0);
      if (r < 1.0) { lean = (e.x < e.y ? vec2(-way.x * v.y, v.x) : vec2(v.x, -way.y * v.y)) / 0.0085 * 0.9 * up; }
      rivet = smoothstep(1.7, 1.0, r) * up;
    }
    float green = clouds(p * 1.35 + 3.0) + 0.16 * smoothstep(0.16, 0.0, seam) + 0.12 * (cloud(vec3(m.x * 9.0, m.y * 1.6, 3.0)).x - 0.5) + 0.05 * (1.0 - least);
    float skin = smoothstep(ink3.x, ink3.x + 0.17, green);
    float brown = smoothstep(0.35, 0.65, clouds(p * 3.3 + 8.0));
    vec3 bare = mix(ink, ink * vec3(0.42, 0.3, 0.26), brown * 0.75) * (0.8 + 0.4 * k);
    vec3 bloom = mix(vec3(0.05, 0.2, 0.165), vec3(0.17, 0.42, 0.34), cloud(p * 17.0).x);
    C = mix(bare, bloom, skin * 0.9);
    me = mix(0.95, 0.12, skin); ro = mix(ro + 0.16 * brown + 0.3 * (1.0 - far), 0.72, skin);
    C *= 1.0 - 0.5 * smoothstep(0.012, 0.0, seam); cav = 1.0 - 0.4 * smoothstep(0.02, 0.0, seam);
    N = normalize(N + T * lean.x + B * lean.y); }`,
  // The ship's coral: bone pale, lumped, eaten full of holes, stained in its hollows.
  coral: `
  { float pit = 0.0; vec3 lean = vec3(0.0);
    for (int s = 0; s < 2; s++) {
      vec3 g = p * (s == 0 ? 24.0 : 63.0) + cloud(p * 5.0).yzw * 0.5; vec3 c = floor(g - 0.5);
      for (int i = 0; i < 8; i++) {
        vec3 o = c + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)); vec3 r = h33(o + float(s) * 51.0);
        float size = 0.13 + 0.27 * r.x * r.x; if (r.y > 0.72) continue;
        vec3 u = g - (o + 0.5 + (r - 0.5) * 0.5); float d = length(u) / size;
        float in_ = smoothstep(1.0, 0.55, d); pit = max(pit, in_); lean += (u / size) * smoothstep(1.25, 0.8, d) * smoothstep(0.35, 0.8, d) * -0.9;
      }
    }
    float px = length(fwidth(p)); float far = clamp(1.4 - px * 60.0, 0.0, 1.0);
    vec4 lump = cloud(p * 11.0); float stain = clouds(p * 2.6 + 4.0);
    C = mix(ink, ink2, smoothstep(0.4, 0.72, stain)); C *= 0.8 + 0.35 * lump.x;
    C *= mix(vec3(1.0), vec3(0.4, 0.3, 0.22), pit * 0.85); cav = 1.0 - 0.35 * pit; ro = 0.62 + 0.2 * stain;
    N = normalize(N + lean * far * 0.7 - lump.yzw * 0.16 - cloud(p * 34.0).yzw * 0.1 * far); }`,
  // The bath's own water: dark, breathing, a raft of froth on it.
  tub: `
  { vec2 s = swell(p.xz * 2.3, now * 0.6) * 0.16; N = normalize(vec3(-s.x, 1.0, -s.y));
vec3 q = vec3(p.xz * 3.6 + vec2(now * 0.006, 0.0), now * 0.012);
    float raft = clouds(q) + 0.22 * smoothstep(0.25, 0.95, abs(p.x - grain.x)); vec4 heap = cloud(vec3(p.xz * 15.0, 3.0));
    float froth = smoothstep(0.585, 0.625, raft + 0.05 * (heap.x - 0.5)); float thick = smoothstep(0.6, 0.75, raft);
    vec2 dome = vec2(0.0); float rim = 0.0;
    for (int o = 0; o < 2; o++) {
      float size = o == 0 ? 0.016 : 0.0065; vec2 g = p.xz / size + float(o) * 7.3; vec2 c = floor(g); float least = 9.0; vec2 b = vec2(0.0); float big = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 r0 = c + vec2(float(x), float(y)); vec2 r = r0 + 0.5 + (h22(r0) - 0.5) * 0.8 - g; float d = dot(r, r); if (d < least) { least = d; b = r; big = h2(r0 + 3.0); } }
      dome -= b * (o == 0 ? 0.7 : 0.5) * big; rim = max(rim, smoothstep(0.3, 0.6, least) * (o == 0 ? 0.7 : 0.4));
    }
    float px = length(fwidth(p.xz)); float near = clamp(1.4 - px * 170.0, 0.0, 1.0);
    vec3 suds = mix(vec3(0.62, 0.78, 0.76), vec3(0.97, 0.97, 0.95), max(thick, 0.45)) * (1.0 - 0.14 * rim * near) * (0.86 + 0.22 * heap.x);
    C = mix(ink, suds, froth * mix(0.8, 1.0, thick)); ro = mix(0.03, 0.2, froth);
    totalEmissiveRadiance += suds * froth * 0.06;
    N = normalize(mix(N, normalize(vec3(-heap.y * 0.16 + dome.x * near, 1.5, -heap.w * 0.16 + dome.y * near)), froth)); }`,
};

// The light laid on whatever a skin has made of it.
const LIGHT = `
  ro = clamp(ro, 0.03, 1.0);
  vec3 body = C * (1.0 - me);
  vec3 F0 = mix(vec3(0.045), C, me);
  float nv = max(dot(N, E), 0.0);
  vec3 F = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - nv, 5.0);
  // The shade that gathers where walls, floor and ceiling meet, and round each column's foot and head.
  vec3 low = max(p - roomLow, 0.0);
  vec3 high = max(roomHigh - p, 0.0);
  vec3 shut = 1.0 - 0.6 * (exp(-low / 0.42) * (1.0 - abs(N)) + exp(-high / 0.42) * (1.0 - abs(N)));
  float shade = shut.x * shut.y * shut.z * cav;
  for (int i = 0; i < ${PILLARS}; i++) {
    float d = max(length(p.xz - pillar[i].xy) - pillar[i].z, 0.0);
    shade *= 1.0 - 0.6 * exp(-d / 0.16) * abs(N.y) * (p.y < 0.4 || p.y > 3.4 ? 1.0 : 0.0);
  }
  vec3 soft = mix(bounce, sky, 0.5 + 0.5 * N.y);
  vec3 got = vec3(0.0);
  #ifdef ROOM_FULL
    soft = mix(soft, mirrored(N, 6.0) * 0.42 + soft * 0.6, cubeAt.w);
  #endif
  got += soft * shade * body;
  float a = max(ro * ro, 0.011);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 way = lampAt[i] - p;
    float d = length(way);
    float fall = 1.0 / (1.0 + 3.0 * (d * d) / (lampReach[i] * lampReach[i]));
    fall *= smoothstep(6.5, 3.5, d / lampReach[i]);
    if (fall < 0.003) continue;
    #ifdef ROOM_FULL
      fall *= open(p, way, 0.07);
    #endif
    way /= max(d, 1e-3);
    float on = max(dot(N, way), 0.0);
    float wrap = max((dot(N, way) + 0.3) / 1.3, 0.0);
    vec3 mid = normalize(way + E);
    got += lampTint[i] * fall * shade * (body * mix(wrap, on, 0.7) + F * min(glint(max(dot(N, mid), 0.0), a) * 0.25, 16.0) * smoothstep(0.0, 0.12, on));
  }
  #ifdef ROOM_FULL
    bool under = p.y < pondY.x && p.x > pond.x - 0.02 && p.x < pond.z + 0.02 && p.z > pond.y - 0.02 && p.z < pond.w + 0.02;
    // The sun, through the window's own colours.
    float on = max(dot(N, sunWay), 0.0);
    if (on > 0.0) {
      vec3 sun = through(p, sunWay, sunPower.z, 0.012).rgb;
      vec3 x0 = (boxLow - p) / sunWay, x1 = (boxHigh - p) / sunWay;
      vec3 n0 = min(x0, x1), f0 = max(x0, x1);
      float in0 = max(max(n0.x, n0.y), n0.z), out0 = min(min(f0.x, f0.y), f0.z);
      sun *= 1.0 - smoothstep(0.0, 0.12, out0 - max(in0, 0.0)) * step(0.05, in0);
      if (p.y < -0.004) {
        vec2 q = p.xz + sunWay.xz * (-p.y / sunWay.y);
        vec2 e = min(q - pond.xy, pond.zw - q);
        sun *= smoothstep(-0.05, 0.05, min(e.x, e.y));
        if (under) sun *= 0.55 + 2.2 * net(p.xz * 0.62 + sunWay.xz * 0.2, now * 0.45 + 23.0);
      }
      got += body * sun * on * sunPower.x + F0 * me * sun * on * sunPower.x * 0.3;
    }
    // Light thrown up off the water, on whatever looks down on it or stands about it.
    if (p.y > 0.05) {
      vec2 q = clamp(p.xz, pond.xy + 0.3, pond.zw - 0.3);
      vec3 to = vec3(q.x, 0.0, q.y) - p; float d = length(to);
      float up = max(dot(N, to / d), 0.0) / (1.0 + 0.09 * d * d);
      if (up > 0.02) got += (body + F0 * 0.6) * up * shade * vec3(0.5, 0.85, 0.72) * (0.05 + 0.75 * net((p.xz + p.y * vec2(0.35, 0.21)) * 0.42, now * 0.4 + 7.0)) * sunPower.x * 0.3;
    }
    // What a polished face shows: the window from where it really stands, or the room.
    vec3 back = reflect(-E, N);
    vec4 pane = through(p + N * 0.01, back, 0.4 + 7.5 * sqrt(ro) * ro + ro * 2.0, 0.02 + ro * 0.2);
    vec3 wide = (mix(roomLow, roomHigh, step(0.0, back)) - p) / (back + sign(back) * 1e-4 + 1e-5);
    vec3 hit = p + back * max(min(min(wide.x, wide.y), wide.z), 0.0);
    vec3 seen = mix(mix(bounce, sky, 0.5 + 0.5 * back.y) * 1.3, mirrored(hit - cubeAt.xyz, ro * 9.0), cubeAt.w);
    seen = mix(seen, pane.rgb * sunPower.y, pane.a);
    got += seen * F * mix(1.0, shade, 0.65) * (1.0 - 0.45 * ro);
    // Under the water everything is seen through it, and a net of light plays on it.
    if (under) {
      float deep = (pondY.x - p.y) * (1.0 + 0.8 * (1.0 - abs(E.y)));
      got += body * net(p.xz * 0.7 + p.y * 0.3, now * 0.5 + 40.0) * vec3(0.4, 0.95, 0.85) * 1.5 + body * vec3(0.16, 0.42, 0.38);
      // Each of the pool's lamps lights the stones about it.
      for (int i = 0; i < 6; i++) { vec3 at = vec3(i < 3 ? pond.x : pond.z, -0.56, -6.05 - 0.95 * float(i % 3)); float d = distance(at, p); got += body * vec3(1.0, 1.0, 0.72) * 0.9 / (1.0 + 26.0 * d * d); }
      got = got * exp(-deep * vec3(0.75, 0.13, 0.16));
    }
  #else
    got += mix(bounce, sky * 1.5, smoothstep(-0.4, 0.9, reflect(-E, N).y)) * F * (1.0 - ro) * 1.6;
  #endif
  outgoingLight = totalEmissiveRadiance + got;
`;

const VERTEX = `#include <project_vertex>
{
  vec4 spot = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vInRoom = (toRoom * modelMatrix * spot).xyz;
  vMetre = uv;
}`;

// The light and the skins of one room. lamps: up to thirteen { at, color, power, reach }; pillars: up to
// eight [x, z, r]; glass: the window's { map, low: [x, y, z], size, way, sun, shine, soft }; pool:
// { low: [x, z], high: [x, z], y, floor }; block: a box that stands in the sun's way. Returns
// light(material, skin, { ink, ink2, ink3, grain }).
export function house(ctx, { lamps, pillars, glass, pool, block, sky, bounce, low, high, middle }) {
  const at = (n, make) => Array.from({ length: n }, (_, k) => make(k));
  const blank = new THREE.CubeTexture();
  const shared = {
    toRoom: { value: ctx.toRoom }, now: { value: 0 },
    lampAt: { value: at(LAMPS, (k) => new THREE.Vector3(...(lamps[k]?.at ?? [0, -99, 0]))) },
    lampTint: { value: at(LAMPS, (k) => new THREE.Color(lamps[k]?.color ?? '#000000').multiplyScalar(lamps[k]?.power ?? 0)) },
    lampReach: { value: at(LAMPS, (k) => lamps[k]?.reach ?? 0.01) },
    pillar: { value: at(PILLARS, (k) => new THREE.Vector3(...(pillars[k] ?? [0, 99, 0.01]))) },
    roomLow: { value: new THREE.Vector3(...low) }, roomHigh: { value: new THREE.Vector3(...high) },
    sky: { value: new THREE.Color(sky) }, bounce: { value: new THREE.Color(bounce) },
    glassMap: { value: glass.map }, glassLow: { value: new THREE.Vector3(...glass.low) }, glassSize: { value: new THREE.Vector2(...glass.size) },
    sunWay: { value: new THREE.Vector3(...glass.way).normalize() }, sunPower: { value: new THREE.Vector3(glass.sun, glass.shine, glass.soft) },
    boxLow: { value: new THREE.Vector3(...block[0]) }, boxHigh: { value: new THREE.Vector3(...block[1]) },
    pond: { value: new THREE.Vector4(pool.low[0], pool.low[1], pool.high[0], pool.high[1]) }, pondY: { value: new THREE.Vector2(pool.y, pool.floor) },
    roomCube: { value: blank }, cubeAt: { value: new THREE.Vector4(...middle, 0) },
  };
  const three = (v) => ({ value: v instanceof THREE.Color ? v : new THREE.Color(v ?? '#FFFFFF') });
  const light = (material, skin = 'plain', { ink, ink2, ink3, grain = [0, 0, 0, 0] } = {}) => {
    const own = { ink: three(ink), ink2: three(ink2), ink3: Array.isArray(ink3) ? { value: new THREE.Color(...ink3) } : three(ink3), grain: { value: new THREE.Vector4(...grain) } };
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared, own);
      shader.vertexShader = 'uniform mat4 toRoom;\nvarying vec3 vInRoom;\nvarying vec2 vMetre;\n' + shader.vertexShader.replace('#include <project_vertex>', VERTEX);
      shader.fragmentShader = (LOW ? '' : '#define ROOM_FULL\n') + shader.fragmentShader
        .replace('void main() {', HEAD + 'void main() {')
        // A skin that reads its own drawing reads it a stone at a time.
        .replace('#include <map_fragment>', skin === 'wall' || skin === 'mosaic' ? '' : '#include <map_fragment>')
        .replace('#include <opaque_fragment>', `{
  vec3 p = vInRoom;
  vec2 m = vMetre;
  vec3 N = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eyeAt = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  vec3 E = normalize(eyeAt - p);
  vec3 C = diffuseColor.rgb;
  float ro = roughnessFactor;
  float me = metalnessFactor;
  float cav = 1.0;
  #ifdef ROOM_FULL
    // Seen through the water's moving face, what is under it wavers.
    if (p.y < pondY.x && eyeAt.y > pondY.x && p.x > pond.x - 0.02 && p.x < pond.z + 0.02 && p.z > pond.y - 0.02 && p.z < pond.w + 0.02) {
      vec3 q = mix(p, eyeAt, (pondY.x - p.y) / max(eyeAt.y - p.y, 1e-3));
      vec2 s = swell(q.xz, now) * (pondY.x - p.y) * 0.42;
      m += vec2(s.x, -s.y); p.xz += s * 0.6;
    }
  #endif
  ${SKINS[skin]}
  ${LIGHT}
  ${skin === 'lantern' ? 'diffuseColor.a = mix(0.72, 1.0, lead);' : ''}
  ${skin === 'glass' ? 'float lit = dot(max(outgoingLight, 0.0), vec3(0.3)); diffuseColor.a = clamp(diffuseColor.a * (0.5 + 3.0 * pow(1.0 - nv, 2.5)) + lit * lit * 0.8, 0.0, 1.0);' : ''}
}
#include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => 'tardis-bath ' + skin + ' ' + key;
    return material;
  };
  light.shared = shared;
  light.lamps = shared.lampTint.value;
  // The room pictured all round from its middle, for everything polished to show. Taken as the page
  // draws, so each skin keeps the program it already has; twice, so the shine is in the shine.
  let shots = 0;
  let wait = 0;
  light.busy = false;
  light.picture = (renderer, scene, room) => {
    if (LOW || !PAGE || light.busy || shots > 1) return;
    wait += 1;
    if (wait < (shots ? 20 : 3)) return;
    wait = 0;
    light.busy = true;
    const target = new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    target.isXRRenderTarget = true;
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const camera = new THREE.CubeCamera(0.1, 40, target);
    camera.position.set(...middle).applyMatrix4(room.matrixWorld);
    camera.updateMatrixWorld(true);
    camera.traverse((o) => o.layers.set(OWN));
    scene.traverse((o) => { if (o.isLight) o.layers.enable(OWN); });
    room.traverse((o) => { if (o.isMesh && !o.userData.unpictured) o.layers.enable(OWN); });
    const [xr, dark, clear] = [renderer.xr.enabled, renderer.shadowMap.autoUpdate, renderer.autoClear];
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    camera.update(renderer, scene);
    renderer.autoClear = clear;
    renderer.shadowMap.autoUpdate = dark;
    renderer.xr.enabled = xr;
    const old = shared.roomCube.value;
    shared.roomCube.value = target.texture;
    shared.cubeAt.value.w = 1;
    if (old !== blank) light.last?.dispose();
    light.last = target;
    shots += 1;
    light.busy = false;
  };
  return light;
}
const OWN = 5;                                      // the layer a room's looking glass draws (glazed.js looking)

///////////////
// Water
///////////////

// The pool's face, on the mesh that looking() (glazed.js) makes: the room mirrored in it as the eye
// moves, shaken by its ripples, giving way to the mosaic under it where one looks straight down.
// rings: where something falls or wades in it, [x, z, how hard]. Whoever leans over it is in it too, broken by the
// same ripples (self.js), in the light 'stood'.
export function face(light, mirror, stood) {
  const { picture, textureMatrix } = mirror.material.uniforms;
  const { toRoom, now, pond, pondY, glassMap, glassLow, glassSize, pillar, roomCube, cubeAt } = light.shared;
  const uniforms = { picture, textureMatrix, toRoom, now, pond, pondY, glassMap, glassLow, glassSize, pillar, roomCube, cubeAt, rings: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 99, 0)) }, nested: { value: 0 }, ...glimpse(mirror, { reach: 4, px: 512, light: stood }).uniforms };
  const head = HEAD.replace(/uniform (vec3|vec2|vec4|float) (lamp\w+|room(Low|High)|sky|bounce|sun\w+|box\w+|ink\d?|grain)(\[\d+\])?;\n/g, '');
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'uniform mat4 textureMatrix; uniform mat4 toRoom; varying vec4 vSeen; varying vec3 vInRoom; varying vec2 vMetre; varying vec3 vInShip; void main() { vSeen = textureMatrix * vec4(position, 1.0); vMetre = uv; vInShip = (modelMatrix * vec4(position, 1.0)).xyz; vInRoom = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D picture; uniform vec3 rings[4]; uniform float nested; varying vec4 vSeen; varying vec3 vInShip;\n' + GLIMPSE + head + `
      vec3 coded(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
      void main() {
        vec3 p = vInRoom;
        vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;
        vec3 E = normalize(eye - p);
        vec2 s = swell(p.xz, now) * 0.8;
        float froth = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 d = p.xz - rings[i].xy; float l = length(d) + 1e-3; float k = rings[i].z * exp(-l * 2.6);
          s += d / l * k * (0.16 * sin(l * 38.0 - now * 9.0) + 0.1 * sin(l * 61.0 - now * 13.0));
          froth += rings[i].z * smoothstep(0.2, 0.03, l + 0.12 * cloud(vec3(p.xz * 26.0, now * 3.0)).x);
        }
        // Finer ripples nearer the eye.
        float near = clamp(1.3 - length(eye - p) * 0.16, 0.0, 1.0);
        s += (cloud(vec3(p.xz * 9.0 + vec2(now * 0.3, -now * 0.2), now * 0.5)).yz) * 0.028 * near;
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
        float nv = max(dot(N, E), 0.02);
        float F = 0.05 + 0.92 * pow(1.0 - nv, 2.3);
        vec3 show = texture2D(picture, vSeen.xy / vSeen.w + s * vec2(0.26, 0.2) * min(1.0, 2.4 / length(eye - p))).rgb;
        if (nested > 0.5) show = coded(vec3(0.03, 0.05, 0.05));
        vec3 back = reflect(-E, N);
        vec4 sun = through(p, back, 1.2, 0.02);
        show += coded(sun.rgb * sun.rgb) * 0.4 * sun.a;
        // How far the look goes down through it before it meets the floor or a wall.
        float path = min((pondY.x - pondY.y) / max(E.y, 0.12), 2.6);
        vec2 e = min(p.xz - pond.xy, pond.zw - p.xz); float edge = min(e.x, e.y);
        float T = exp(-path * 0.24);
        float A = 1.0 - (1.0 - F) * T;
        vec3 deep = vec3(0.07, 0.54, 0.51);
        vec3 col = (show * F + deep * (1.0 - F) * (1.0 - T)) / max(A, 1e-3);
        froth = clamp(froth, 0.0, 1.0) * (0.5 + 0.5 * cloud(vec3(p.xz * 60.0, now * 5.0)).x);
        // The bright line where the water meets the stone.
        float lip = smoothstep(0.02, 0.0, edge - 0.004 * sin(now * 1.3 + p.x * 9.0 + p.z * 7.0));
        col = mix(col, vec3(0.86, 0.95, 0.92), froth * 0.8 + lip * 0.25);
        A = max(A, max(froth * 0.75, lip * 0.4));
        if (nested < 0.5) {
          vec4 me = glimpsed(vInShip, s * vec2(1.1, 0.8), 0.012);
          float k = mix(0.6, 0.95, F) * (1.0 - 0.6 * froth);
          float B = A + (1.0 - A) * k * me.a;
          col = (col * A * (1.0 - k * me.a) + coded(me.rgb / max(me.a, 1e-3)) * me.a * k) / max(B, 1e-3);
          A = B;
        }
        gl_FragColor = vec4(col, A);
      }`,
  });
  mirror.material.dispose();
  mirror.material = material;
  return uniforms;
}

// The looking glass's own face, on the mesh that looking() makes: near it the room as it is seen in it,
// from further than "reach" the room's picture, so it is never blind; its silver gone at the edges.
export function silvered(light, mirror, [w, h], reach) {
  const { picture, textureMatrix } = mirror.material.uniforms;
  const { toRoom, roomCube, cubeAt, roomLow, roomHigh } = light.shared;
  const uniforms = { picture, textureMatrix, toRoom, roomCube, cubeAt, roomLow, roomHigh, reach: { value: reach }, size: { value: new THREE.Vector2(w / 2, h / 2) } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'uniform mat4 textureMatrix; uniform mat4 toRoom; varying vec4 vSeen; varying vec2 vFlat; varying vec3 vRoom; varying vec3 vN; varying vec3 vMid; void main() { vSeen = textureMatrix * vec4(position, 1.0); vFlat = position.xy; vRoom = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vMid = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vN = mat3(toRoom) * mat3(modelMatrix) * vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D picture; uniform samplerCube roomCube; uniform mat4 toRoom; uniform vec4 cubeAt; uniform vec3 roomLow; uniform vec3 roomHigh; uniform vec2 size; uniform float reach;
      varying vec4 vSeen; varying vec2 vFlat; varying vec3 vRoom; varying vec3 vN; varying vec3 vMid;
      void main() {
        vec3 E = normalize(vRoom - (toRoom * vec4(cameraPosition, 1.0)).xyz);
        vec3 back = reflect(E, normalize(vN));
        vec3 wide = (mix(roomLow, roomHigh, step(0.0, back)) - vRoom) / (back + sign(back) * 1e-4 + 1e-5);
        vec3 hit = vRoom + back * max(min(min(wide.x, wide.y), wide.z), 0.0);
        vec3 far = textureLod(roomCube, (hit - cubeAt.xyz) * mat3(toRoom), 0.0).rgb * cubeAt.w;
        vec3 seen = mix(texture2DProj(picture, vSeen).rgb, far, smoothstep(reach - 0.9, reach - 0.2, distance(cameraPosition, vMid)));
        vec2 q = abs(vFlat) / size;
        float edge = smoothstep(0.78, 1.0, max(q.x, q.y));
        float spots = smoothstep(0.55, 1.0, sin(vFlat.x * 91.0 + sin(vFlat.y * 63.0) * 2.0) * sin(vFlat.y * 87.0 + sin(vFlat.x * 71.0) * 2.0)) * edge;
        gl_FragColor = vec4(seen * vec3(0.95, 0.94, 0.88) * (1.0 - 0.35 * edge) * (1.0 - 0.6 * spots) + vec3(0.03, 0.03, 0.026), 1.0);
      }`,
  });
  mirror.material.dispose();
  mirror.material = material;
}

// Water falling: a clear rope of it along its own uv, v running with the fall.
export const falling = (shared) => new THREE.ShaderMaterial({
  uniforms: { now: shared.now }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vAt; varying vec3 vN; varying vec3 vE; void main() { vAt = uv; vec4 q = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -q.xyz; gl_Position = projectionMatrix * q; }',
  fragmentShader: `uniform float now; varying vec2 vAt; varying vec3 vN; varying vec3 vE;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() {
      float rim = 1.0 - abs(dot(normalize(vN), normalize(vE)));
      float run = n(vec2(vAt.x * 14.0, vAt.y * 5.0 - now * 7.0)) * 0.6 + n(vec2(vAt.x * 31.0, vAt.y * 13.0 - now * 12.0)) * 0.4;
      float a = 0.16 + 0.5 * pow(rim, 2.0) + 0.5 * smoothstep(0.55, 0.85, run);
      gl_FragColor = vec4(mix(vec3(0.42, 0.62, 0.6), vec3(0.98, 0.97, 0.9), smoothstep(0.4, 0.9, run + rim * 0.3)), a * (0.75 + 0.25 * vAt.y));
    }`,
});

// Steam: a lit breath of it, thin, thick where it curls, drawn on a face that turns to the eye.
export const vapour = (shared, tint = '#FFE8D2') => new THREE.ShaderMaterial({
  uniforms: { now: shared.now, tint: { value: new THREE.Color(tint) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vAt; varying float vK; varying float vFar; void main() { vAt = uv; vec4 o = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); o.x += position.x; vK = position.z; vFar = -o.z; gl_Position = projectionMatrix * o; }',
  fragmentShader: `uniform float now; uniform vec3 tint; varying vec2 vAt; varying float vK; varying float vFar;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
    float f(vec2 p) { return n(p) * 0.55 + n(p * 2.1 + 3.0) * 0.29 + n(p * 4.3 + 7.0) * 0.16; }
    void main() {
      float y = vAt.y; float t = now * 0.13;
      vec2 q = vec2(vAt.x * 2.6 + vK * 5.0, y * 2.4 - t * 2.2);
      q += (vec2(f(q * 1.3 + t), f(q * 1.3 + 9.0 - t)) - 0.5) * 1.7;
      float x = vAt.x - 0.5 - (f(vec2(y * 1.7 - t * 1.6, vK * 7.0)) - 0.5) * 0.7 * y;
      float wide = mix(0.13, 0.27, y);
      float a = exp(-x * x / (wide * wide)) * smoothstep(0.0, 0.18, y) * (1.0 - smoothstep(0.3, 1.0, y)) * smoothstep(0.42, 0.85, f(q));
      gl_FragColor = vec4(tint, a * 0.42 * smoothstep(0.5, 2.0, vFar));
      #include <colorspace_fragment>
    }`,
});
