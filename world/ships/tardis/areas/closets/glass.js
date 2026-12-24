// The glass way, behind its sonic door (kit.js has the room's coordinates): a Victorian passage of
// riveted brass arches and bevelled glass hung in open space, over a floor of pavement lights. The
// glass is drawn solid, and what is beyond it is worked out along each line of sight: a ringed
// amber world, its moon, the rift behind them. So nothing of the round corridor that runs on behind
// this door shows through, and all of it slides past the arches as one walks.
import { THREE, std, basic, canvasTex, lighting, tiling, panel, vista, heap, scatter } from './kit.js';
import { metal } from '../../worn.js';
import { gallifreyan, disc, ring, TAU } from '../../kit.js';

const HALF = 1.4;                                     // the glass, either side of the middle
const SPRING = 1.85;                                  // where the posts end and the arch begins
const RISE = 1.1;                                     // how far the arch climbs over that
const BAY = 1.375;                                    // from arch to arch
const START = -0.5;
const NEAR = 4;                                       // bays walked; the rest run on past the gate
const FAR = 16;
const GATE = START - NEAR * BAY;
const END = GATE - FAR * BAY;
const UP = 0.03;                                      // the floor, clear of the corridor's lamplight that lies on its own floor under this one
const RINGS = { y: 1.0, r: 0.55 };                    // the round light in each bay's side
const HUNG = 2.47;                                    // the lanterns' globes, one under each arch
const SUN = new THREE.Vector3(-0.52, 0.5, -0.34).normalize();
const WORLD = { at: new THREE.Vector3(37, 1.5, -36), r: 17 };

const wait = { value: 0 };                            // the time, for everything here that moves

// The arch's line at angle a over the springing, out from the glass by "out".
const over = (a, out = 0) => {
  const n = new THREE.Vector2(Math.cos(a) / HALF, Math.sin(a) / RISE).normalize();
  return [Math.cos(a) * HALF + n.x * out, SPRING + Math.sin(a) * RISE + n.y * out, n.x, n.y];
};

// Random grain for the noise the shaders make, each texel's red its neighbour slice's green.
function grain() {
  const N = 256;
  const base = new Uint8Array(N * N);
  let s = 90210;
  for (let i = 0; i < base.length; i += 1) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    base[i] = (s >> 12) & 255;
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4;
      data[i] = base[((y + 239) % N) * N + ((x + 37) % N)];
      data[i + 1] = base[y * N + x];
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, N, N);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const n1 = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
const v3 = (v) => 'vec3(' + [v.x, v.y, v.z].map((k) => n1(+k.toFixed(5))).join(', ') + ')';

// What lies beyond the glass, seen from o along d, both in the room's own metres.
const SPACE = `
uniform sampler2D grain;
uniform float time;
const vec3 SUN = ${v3(SUN)};
const vec3 WORLD = ${v3(WORLD.at)};
const float ROUND = ${n1(WORLD.r)};
const vec3 AXIS = vec3(-0.30151, 0.90453, 0.30151);
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 rg = texture2D(grain, (i.xy + vec2(37.0, 239.0) * i.z + f.xy + 0.5) / 256.0).yx;
  return mix(rg.x, rg.y, f.z);
}
const mat3 TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
float fbm(vec3 p) {
  float sum = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    sum += a * noise(p);
    p = TURN * p * 2.03 + 1.7;
    a *= 0.5;
  }
  return sum / (1.0 - a * 2.0);
}
vec4 four(vec3 p) {
  vec4 q = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
// Stars, one to a cell of a cube round the eye: most faint, a few bright and coloured.
vec3 stars(vec3 d, float n, float some) {
  vec3 a = abs(d);
  vec3 c = a.x > a.y && a.x > a.z ? vec3(d.yz / a.x, d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? vec3(d.xz / a.y, d.y > 0.0 ? 3.0 : 4.0) : vec3(d.xy / a.z, d.z > 0.0 ? 5.0 : 6.0);
  vec2 g = c.xy * n;
  vec4 h = four(vec3(floor(g), c.z * 71.0 + n));
  if (h.z > some) return vec3(0.0);
  float r = length(fract(g) - 0.25 - 0.5 * h.xy) / n;
  float big = pow(h.w, 14.0);
  float wide = 0.0007 + 0.0009 * big;
  float light = exp(-r * r / (wide * wide)) * (0.03 + 0.4 * h.w * h.w * h.w + 5.0 * big) + 0.10 * big * exp(-r / 0.005);
  light *= 0.82 + 0.18 * sin(time * (1.0 + 3.0 * h.x) + h.y * 40.0);
  return light * mix(vec3(1.0, 0.72, 0.45), vec3(0.62, 0.78, 1.0), smoothstep(0.2, 0.8, fract(h.w * 57.0)));
}
float ball(vec3 o, vec3 d, vec3 c, float r) {
  vec3 q = o - c;
  float b = dot(q, d);
  float h = b * b - dot(q, q) + r * r;
  return h < 0.0 ? -1.0 : -b - sqrt(h);
}
// How thick the rings are at a distance from the world's middle, in its own radii.
float rings(float k) {
  if (k < 1.32 || k > 2.3) return 0.0;
  float grooves = 0.6 * noise(vec3(k * 22.0, 3.5, 0.5)) + 0.4 * noise(vec3(k * 75.0, 8.5, 2.5));
  float gap = smoothstep(0.0, 0.012, abs(k - 1.93) - 0.022) * smoothstep(0.0, 0.01, abs(k - 1.52) - 0.008);
  return gap * smoothstep(1.32, 1.45, k) * smoothstep(2.3, 2.24, k) * clamp(0.06 + 1.5 * (grooves - 0.22), 0.04, 0.92);
}
vec3 space(vec3 o, vec3 d) {
  // The rift: folded cloud lit from within, rose and violet to a gold heart, with dust across it.
  vec3 q = d * 1.6 + vec3(4.0, 1.0, 7.0);
  float slow = fbm(q);
  float cloud = fbm(q * 1.8 + vec3(slow * 2.6, -slow * 1.8, slow));
  float fine = fbm(q * 5.5 + cloud * 2.0);
  float off = dot(d, vec3(0.45, 0.74, -0.5)) - 0.2 + (slow - 0.5) * 1.1;
  float band = exp(-off * off * 7.0);
  float heart = smoothstep(0.72, 1.0, dot(d, normalize(vec3(-0.74, 0.16, -0.66))));
  vec3 night = vec3(0.004, 0.006, 0.02) + vec3(0.012, 0.02, 0.06) * slow;
  float lit = band * smoothstep(0.34, 0.72, cloud);
  vec3 veil = mix(vec3(0.02, 0.09, 0.32), vec3(0.24, 0.015, 0.18), smoothstep(0.40, 0.60, slow));
  veil = mix(veil, vec3(0.32, 0.035, 0.03), heart * 0.85);
  night += veil * lit * (0.05 + 5.0 * fine * fine * fine);
  night += vec3(1.0, 0.46, 0.13) * lit * lit * heart * heart * (0.1 + 5.0 * fine * fine * fine);
  night += vec3(0.02, 0.16, 0.2) * band * smoothstep(0.5, 0.8, fine) * (1.0 - heart);
  float dust = smoothstep(0.48, 0.68, fbm(q * 3.1 - slow * 2.0)) * band;
  night *= 1.0 - 0.82 * dust;
  vec3 dots = stars(d, 22.0, 0.36) + stars(d, 60.0, 0.3) * 0.6;
#ifndef PLAIN
  dots += stars(d, 130.0, 0.5) * 0.45 * (0.3 + band);
#endif
  night += dots * (1.0 - 0.75 * dust);
  // The sun, small and white.
  float toSun = max(dot(d, SUN), 0.0);
  night += vec3(1.0, 0.86, 0.66) * (smoothstep(0.99975, 0.9999, toSun) * 30.0 + pow(toSun, 1500.0) * 1.6 + pow(toSun, 90.0) * 0.12);
  vec3 seen = night;
  // The moon.
  vec3 moon = vec3(31.0, 15.5, 4.0);
  float m = ball(o, d, moon, 2.5);
  if (m > 0.0) {
    vec3 n = (o + d * m - moon) / 2.5;
    float pits = fbm(n * 3.0) * 0.6 + 0.4 * noise(n * 11.0);
    vec3 lean = normalize(n + 0.35 * (vec3(noise(n * 9.0 + 3.0), noise(n * 9.0 + 13.0), noise(n * 9.0 + 23.0)) - 0.5));
    float day = max(dot(lean, SUN), 0.0);
    seen = mix(vec3(0.16, 0.13, 0.13), vec3(0.78, 0.70, 0.62), pits) * day * 1.5 + vec3(0.02, 0.008, 0.012);
  }
  // The world: burnt orange, its plains and dull gold seas under cream cloud, its cities lit where it is night.
  float w = ball(o, d, WORLD, ROUND);
  vec3 toward = WORLD - o;
  float along = dot(toward, d);
  vec3 nearest = o + d * along - WORLD;
  float miss = length(nearest);
  if (w > 0.0) {
    vec3 at = o + d * w;
    vec3 n = (at - WORLD) / ROUND;
    float spin = time * 0.004;
    vec3 side = normalize(cross(AXIS, vec3(0.0, 0.0, 1.0)));
    vec3 front = cross(side, AXIS);
    vec3 own = vec3(dot(n, side), dot(n, AXIS), dot(n, front));
    own.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * own.xz;
    float shape = fbm(own * 2.3 + 5.0);
    float land = fbm(own * 4.6 + shape * 2.4);
    float rough = fbm(own * 17.0 + land * 3.0);
    float sea = smoothstep(0.50, 0.46, land);
    vec3 ground = mix(vec3(0.50, 0.13, 0.035), vec3(0.86, 0.38, 0.10), smoothstep(0.46, 0.66, land + 0.18 * (rough - 0.5)));
    ground = mix(ground, vec3(0.80, 0.68, 0.54), smoothstep(0.60, 0.72, shape + 0.25 * (rough - 0.5)) * 0.7);
    ground *= 0.6 + 0.8 * rough;
    ground = mix(ground, vec3(0.16, 0.055, 0.025), sea);
    ground = mix(ground, vec3(0.95, 0.88, 0.80), smoothstep(0.80, 0.93, abs(own.y) + 0.12 * (land - 0.5)) * 0.8);
    float swirl = fbm(own * vec3(3.0, 7.0, 3.0) + vec3(shape * 3.0, 0.0, time * 0.006));
    float wisps = fbm(own * vec3(9.0, 19.0, 9.0) + swirl * 4.0);
    float cover = smoothstep(0.47, 0.72, swirl * 0.72 + wisps * 0.34);
    float up = dot(n, SUN);
    float day = smoothstep(-0.06, 0.45, up) * (0.25 + 0.75 * max(up, 0.0)) * 1.02;
    // The rings' shade across it.
    float s = -dot(at - WORLD, AXIS) / dot(SUN, AXIS);
    float shaded = s > 0.0 ? rings(length(at + SUN * s - WORLD) / ROUND) : 0.0;
    day *= 1.0 - 0.72 * shaded;
    vec3 mid = normalize(SUN - d);
    vec3 face = mix(ground, vec3(1.0, 0.90, 0.78), cover * 0.86) * day * mix(vec3(1.5, 0.62, 0.35), vec3(1.0), smoothstep(0.0, 0.4, up));
    face += vec3(1.0, 0.66, 0.34) * sea * (1.0 - cover) * pow(max(dot(n, mid), 0.0), 60.0) * 0.9 * step(0.0, up);
    float town = smoothstep(0.52, 0.85, noise(own * 9.0)) * (pow(noise(own * 210.0), 5.0) * 1.9 + 0.08 * smoothstep(0.5, 0.9, noise(own * 40.0))) * (1.0 - sea);
    face += vec3(1.0, 0.62, 0.22) * town * smoothstep(0.06, -0.12, up) * (1.0 - cover * 0.8) * 1.1;
    float rim = pow(1.0 - max(dot(n, -d), 0.0), 3.5);
    face += mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.70, 0.46), smoothstep(-0.1, 0.5, up)) * rim * smoothstep(-0.28, 0.35, up) * 1.1;
    seen = face;
  } else if (along > 0.0) {
    float air = exp(-(miss - ROUND) / 0.55) + 0.25 * exp(-(miss - ROUND) / 2.2);
    seen += vec3(1.0, 0.40, 0.16) * air * smoothstep(-0.35, 0.5, dot(nearest / miss, SUN)) * 0.8;
  }
  // Its rings.
  float r = dot(WORLD - o, AXIS) / dot(d, AXIS);
  if (r > 0.0 && (w < 0.0 || r < w)) {
    vec3 at = o + d * r;
    float k = length(at - WORLD) / ROUND;
    float thick = rings(k);
    if (thick > 0.0) {
      float dark = ball(at, SUN, WORLD, ROUND * 0.995) > 0.0 ? 0.03 : 1.0;
      vec3 ice = mix(vec3(0.50, 0.25, 0.13), vec3(0.95, 0.72, 0.50), noise(vec3(k * 14.0, 1.5, 4.5)));
      float glitter = 0.86 + 0.28 * noise(at * 5.0);
      seen = mix(seen, ice * (0.62 * dark + 0.015) * glitter, clamp(thick, 0.0, 0.93));
    }
  }
#ifndef PLAIN
  // Something small and blue, tumbling by a long way off, its lamp winking.
  float go = time * 0.02;
  vec3 mark = vec3(-15.0 + 2.5 * sin(go * 1.7), 2.4 + 1.1 * sin(go * 2.3 + 1.0), -5.0 - 8.0 * sin(go));
  vec3 rel = o - mark;
  if (length(cross(rel, d)) < 1.9 && dot(rel, d) < 0.0) {
    float a = time * 0.21;
    float b = 0.45 * sin(time * 0.13) + 0.35;
    mat3 spin = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)) * mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
    vec3 ro = rel * spin;
    vec3 rd = d * spin;
    vec3 size = vec3(0.6, 1.2, 0.6);
    vec3 t1 = (-sign(rd) * size - ro) / rd;
    vec3 t2 = (sign(rd) * size - ro) / rd;
    float tn = max(max(t1.x, t1.y), t1.z);
    float tf = min(min(t2.x, t2.y), t2.z);
    if (tn < tf) {
      vec3 p = ro + rd * tn;
      vec3 n = -sign(rd) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
      vec2 f = abs(n.x) > 0.5 ? p.zy : p.xy;
      vec3 paint = vec3(0.012, 0.045, 0.20);
      float light = 0.35 + 2.2 * max(dot(spin * n, SUN), 0.0) + 0.6 * max(dot(spin * n, normalize(WORLD - mark)), 0.0);
      vec3 box = paint * light;
      if (abs(n.y) < 0.5) {
        vec2 c = vec2(abs(f.x), f.y);
        float door = step(0.04, c.x) * step(c.x, 0.47);
        float row = fract((f.y + 1.1) / 0.5);
        box *= 1.0 - 0.45 * door * step(0.1, row) * step(row, 0.9);
        vec2 pane = abs(vec2(c.x - 0.255, f.y - 0.62)) - vec2(0.15, 0.17);
        if (max(pane.x, pane.y) < 0.0) box = vec3(1.0, 0.80, 0.48) * 1.5;
        if (f.y > 0.95 && f.y < 1.1 && c.x < 0.5) box = vec3(0.01) + vec3(0.8) * step(0.62, noise(vec3(f.x * 46.0, 2.5, 0.5))) * step(abs(f.y - 1.025), 0.035);
      }
      seen = box;
    }
    vec3 lamp = spin * vec3(0.0, 1.36, 0.0);
    float past = length(cross(rel - lamp, d));
    seen += vec3(0.75, 0.88, 1.0) * exp(-past * past / 0.012) * (0.35 + 2.2 * pow(0.5 + 0.5 * sin(time * 2.1), 6.0));
  }
#endif
  return seen;
}
`;

// The glass: what is beyond, bent at the bevels, and on it the passage's own brass and lanterns
// thrown back, stronger the more aslant it is seen. Past the gate it draws its round lights too.
function glazing(ctx, random) {
  return new THREE.ShaderMaterial({
    defines: { OCTAVES: ctx.plain ? 3 : 5, ...(ctx.plain ? { PLAIN: 1 } : {}) },
    uniforms: { grain: { value: random }, time: wait, toRoom: { value: ctx.toRoom } },
    vertexShader: 'varying vec3 vAt; varying vec3 vOut; varying vec3 vEye; uniform mat4 toRoom; void main() { vAt = position; vOut = normal; vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SPACE + `
varying vec3 vAt;
varying vec3 vOut;
varying vec3 vEye;
const float BAY = ${n1(BAY)};
const float START = ${n1(START)};
const float SPRING = ${n1(SPRING)};
// How far a point on the passage's side or vault is from the brass nearest it, and the way there.
vec3 brass(vec3 p) {
  float z = mod(START - p.z, BAY);
  vec3 best = z < BAY * 0.5 ? vec3(z - 0.045, -1.0, 0.0) : vec3(BAY - z - 0.045, 1.0, 0.0);
  if (p.y < SPRING) {
    if (p.y - 0.14 < best.x) best = vec3(p.y - 0.14, 0.0, -1.0);
    if (SPRING - 0.02 - p.y < best.x) best = vec3(SPRING - 0.02 - p.y, 0.0, 1.0);
    vec2 c = vec2(z - BAY * 0.5, p.y - ${n1(RINGS.y)});
    float r = length(c);
    float k = abs(r - ${n1(RINGS.r)}) - 0.014;
    vec2 away = c / max(r, 1e-3) * sign(${n1(RINGS.r)} - r);
    if (k < best.x) best = vec3(k, away);
    if (r > ${n1(RINGS.r)}) {
      if (abs(c.x) - 0.008 < best.x) best = vec3(abs(c.x) - 0.008, -sign(c.x), 0.0);
      if (abs(c.y) - 0.008 < best.x) best = vec3(abs(c.y) - 0.008, 0.0, -sign(c.y));
    }
  } else {
    float a = atan((p.y - SPRING) / ${n1(RISE)}, abs(p.x) / ${n1(HALF)});
    float bar = a < 0.32 ? 0.0 : a < 0.95 ? 0.63 : a < 1.42 ? 1.26 : 1.5708;
    float k = abs(a - bar) * 1.28 - 0.014;
    if (k < best.x) best = vec3(k, 0.0, sign(bar - a));
  }
  return best;
}
void main() {
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  vec3 edge = brass(vAt);
  float px = fwidth(vAt.y) + fwidth(vAt.z);
  // The bevel, ground 3 cm in from the brass, and the least ripple in old glass.
  float bevel = smoothstep(0.036, 0.031, edge.x) * step(0.0, edge.x);
  vec3 rise = vAt.y < SPRING ? vec3(0.0, 1.0, 0.0) : normalize(cross(n, vec3(0.0, 0.0, 1.0))) * -sign(vAt.x);
  vec3 tip = vec3(0.0, 0.0, -1.0) * edge.y + rise * edge.z;
  vec3 ripple = vec3(0.0, noise(vAt * vec3(2.0, 1.3, 2.0)) - 0.5, noise(vAt * vec3(2.0, 1.3, 2.0) + 9.0) - 0.5) * 0.012;
  vec3 seen = space(vEye, normalize(way + ripple + tip * bevel * 0.16)) * mix(vec3(0.93, 0.98, 0.97), vec3(0.72, 0.86, 0.84), bevel);
  float corner = vAt.y < SPRING && length(vec2(mod(START - vAt.z, BAY) - BAY * 0.5, vAt.y - ${n1(RINGS.y)})) > ${n1(RINGS.r)} ? 1.0 : 0.0;
  float warm = step(vAt.y, ${n1(RINGS.y)});
  vec3 stain = mix(vec3(0.66, 0.86, 1.0), vec3(1.0, 0.74, 0.40), warm);
  seen = mix(seen, seen * stain + stain * 0.012, corner * 0.55);
  // Breath and dust gathered along the brass.
  float dust = exp(-max(edge.x, 0.0) / 0.03) * (0.3 + 0.7 * noise(vAt * 40.0));
  seen += vec3(0.05, 0.04, 0.03) * dust;
#ifndef PLAIN
  vec3 tilt = normalize(n + tip * bevel * 0.35 + ripple);
  vec3 back = reflect(way, tilt);
  float shine = 0.03 + 0.55 * pow(1.0 - abs(dot(way, n)), 4.0);
  float floorAt = back.y < 0.0 ? (${n1(UP)} - vAt.y) / back.y : 1e3;
  float wallAt = abs(back.x) > 1e-3 ? (sign(back.x) * ${n1(HALF)} - vAt.x) / back.x : 1e3;
  if (wallAt < 0.02) wallAt = 1e3;
  float far = min(floorAt, min(wallAt, 30.0));
  vec3 hit = vAt + back * far;
  vec3 got = vec3(0.0);
  if (floorAt < wallAt) {
    vec2 cell = fract(vec2(hit.x + 0.0859, START - hit.z) / 0.1719) - 0.5;
    vec2 step2 = fwidth(hit.xz) / 0.1719;
    float dots = mix(smoothstep(0.46, 0.3, length(cell)), 0.42, smoothstep(0.15, 0.5, max(step2.x, step2.y)));
    got = vec3(0.24, 0.56, 0.50) * dots * step(abs(hit.x), 0.96) * (vAt.y < SPRING ? 0.8 : 0.4) + vec3(0.03, 0.02, 0.012);
  } else if (wallAt < 30.0) {
    float k = brass(hit).x;
    got = vec3(0.46, 0.25, 0.09) * smoothstep(0.012, -0.004, k);
  }
  float hung = START - BAY * max(1.0, floor((START - (vAt.z + back.z * min(far, 1.4 / max(length(back.xy), 0.05)))) / BAY + 0.5));
  vec3 lamp = vec3(0.0, ${n1(HUNG)}, hung) - vAt;
  float closest = length(cross(lamp, back));
  got += vec3(1.0, 0.62, 0.28) * step(0.0, dot(lamp, back)) * (exp(-closest * closest / 0.006) * 4.0 + 0.12 * exp(-closest / 0.14));
  seen += got * shine;
  seen += vec3(1.0, 0.62, 0.30) * bevel * (0.03 + 0.5 * pow(max(dot(normalize(n + tip * 0.6), normalize(normalize(lamp) - way)), 0.0), 60.0));
#endif
  // Past the gate the brass between the arches is drawn on the glass itself.
  if (vAt.z < ${n1(GATE)}) seen = mix(seen, vec3(0.34, 0.19, 0.075) * (0.55 + 0.6 * smoothstep(0.4, 2.4, vAt.y)), smoothstep(0.006 + px, 0.004, edge.x));
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

// The lanterns' light on whatever stands in the passage: the three nearest of the row, on top of
// what light() gives. "glow" is how high the floor's own light stands and moves along it.
const LANTERNS = `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
  float sharp = clamp(1.0 - roughnessFactor, 0.0, 1.0);
  vec3 body = diffuseColor.rgb * (1.0 - 0.75 * metalnessFactor);
  vec3 gloss = mix(vec3(0.05), diffuseColor.rgb, metalnessFactor);
  // Polished brass throws back the passage: the lit floor below, a dark sky with the row of lamps along it above, the world's glow to the right.
  vec3 back = reflect(-eye, n);
  vec3 round = back.y < 0.0 ? vec3(0.20, 0.27, 0.22) * smoothstep(0.0, -0.5, back.y) : vec3(0.02, 0.02, 0.05);
  round += vec3(1.0, 0.66, 0.34) * 1.5 * smoothstep(0.10, 0.03, abs(back.x)) * smoothstep(0.25, 0.7, back.y);
  round += vec3(1.0, 0.42, 0.16) * 0.55 * smoothstep(0.45, 0.95, back.x) + vec3(0.42, 0.24, 0.62) * 0.35 * smoothstep(0.5, 0.95, -back.x);
  round *= 0.72 + 0.5 * sin(vInRoom.y * 7.0 + back.z * 5.0) * sin(vInRoom.z * 5.3 + back.y * 6.0);   // old hand-beaten brass, never one flat tone
  outgoingLight += round * gloss * metalnessFactor * sharp * 1.7;
  float k0 = floor((${n1(START)} - vInRoom.z) / ${n1(BAY)} + 0.5);
  for (int i = -1; i <= 1; i++) {
    float k = max(k0 + float(i), 1.0);
    vec3 way = vec3(0.0, ${n1(HUNG)}, ${n1(START)} - k * ${n1(BAY)}) - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float fall = 1.0 / (1.0 + d * d * 2.6);
    float on = max(dot(n, way), 0.0);
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), exp2(2.0 + 8.0 * sharp)) * (0.1 + 1.8 * sharp * sharp) * step(0.001, on);
    outgoingLight += vec3(1.0, 0.68, 0.38) * hung * fall * (body * (0.35 + 0.65 * on) + gloss * glint);
  }
}
#include <opaque_fragment>`;
const flame = { value: 1.9 };
function lanternlit(material, more = null) {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    was.call(material, shader, renderer);
    shader.uniforms.hung = flame;
    shader.fragmentShader = 'uniform float hung;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', LANTERNS);
    more?.(shader);
  };
  material.customProgramCacheKey = () => key + ' lanterns' + (more ? ' floor' : '');
  return material;
}

// Pavement lights: round prisms of old glass set in an iron tray, 11 across and 8 along, clear and
// sea green, some gone violet with age and a few long dark. Returns { map, glow, bump }.
const TRAY = [1.89, BAY];
function lenses() {
  const across = 11;
  const long = 8;
  const paint = (draw, back) => canvasTex(1023, 744, (pen, w, h) => {
    back(pen, w, h);
    const s = w / across;
    for (let i = 0; i < across; i += 1) for (let j = 0; j < long; j += 1) draw(pen, (i + 0.5) * s, (j + 0.5) * s, s, i * 31 + j * 7 + 1);
  });
  const kind = (k) => (scatter(k) < 0.05 ? 'dead' : scatter(k + 0.5) < 0.17 ? 'violet' : scatter(k + 0.7) < 0.3 ? 'pale' : 'sea');
  const tones = { sea: ['#E8FFF4', '#7FDCC4', '#1E6A62'], pale: ['#FFFFF6', '#C8F0DC', '#4A8A78'], violet: ['#F6E8FF', '#B48CE0', '#4A2C78'], dead: ['#22403C', '#14302C', '#081412'] };
  const map = paint((pen, x, y, s, k) => {
    pen.fillStyle = '#0C0A09';
    disc(pen, x, y, s * 0.44);
    pen.fillStyle = '#26403C';
    disc(pen, x, y, s * 0.4);
    pen.strokeStyle = '#6A5236';
    pen.lineWidth = 2.5;
    ring(pen, x, y, s * 0.43);
    pen.fillStyle = scatter(k * 3.3) < 0.8 ? '#8A6A3C' : '#3A2C20';
    disc(pen, x + s / 2, y + s / 2, s * 0.055);
  }, (pen, w, h) => {
    pen.fillStyle = '#2C2622';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k += 1) {
      pen.fillStyle = k % 3 ? 'rgba(10,8,6,0.35)' : 'rgba(120,86,52,0.25)';
      pen.fillRect(scatter(k) * w, scatter(k + 0.3) * h, 2 + scatter(k + 0.6) * 14, 1.5);
    }
  });
  const glow = paint((pen, x, y, s, k) => {
    const [hot, mid, low] = tones[kind(k)];
    const g = pen.createRadialGradient(x, y, 0, x, y, s * 0.4);
    g.addColorStop(0, hot);
    g.addColorStop(0.35, mid);
    g.addColorStop(0.82, low);
    g.addColorStop(1, '#000000');
    pen.globalAlpha = 0.72 + 0.28 * scatter(k * 1.7);
    pen.fillStyle = g;
    disc(pen, x, y, s * 0.4);
    pen.globalAlpha = 0.5;
    pen.strokeStyle = low;
    pen.lineWidth = 1.6;
    for (const r of [0.13, 0.22, 0.31]) ring(pen, x, y, s * r);
    pen.globalAlpha = 1;
  }, (pen, w, h) => {
    pen.fillStyle = '#060A09';
    pen.fillRect(0, 0, w, h);
  });
  const bump = paint((pen, x, y, s) => {
    pen.fillStyle = '#303030';
    disc(pen, x, y, s * 0.445);
    const g = pen.createRadialGradient(x, y, 0, x, y, s * 0.4);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.7, '#D0D0D0');
    g.addColorStop(1, '#404040');
    pen.fillStyle = g;
    disc(pen, x, y, s * 0.4);
    pen.fillStyle = '#E0E0E0';
    disc(pen, x + s / 2, y + s / 2, s * 0.055);
  }, (pen, w, h) => {
    pen.fillStyle = '#909090';
    pen.fillRect(0, 0, w, h);
  });
  return { map, glow, bump };
}

// A bar swept along the arch from post foot to post foot: "section" is its outline, each point how
// far along the passage and how far in from the glass, hard at its corners and smooth along its run.
function swept(line, section) {
  const position = [];
  const normal = [];
  const uv = [];
  for (let j = 0; j + 1 < section.length; j += 1) {
    const [z0, d0] = section[j];
    const [z1, d1] = section[j + 1];
    const long = Math.hypot(z1 - z0, d1 - d0);
    const nz = -(d1 - d0) / long;
    const nd = (z1 - z0) / long;
    for (let i = 0; i + 1 < line.length; i += 1) {
      const corner = (p, z, d) => [[p[0] - p[2] * d, p[1] - p[3] * d, z], [-p[2] * nd, -p[3] * nd, nz], [p[4], z + d]];
      const a = corner(line[i], z0, d0);
      const b = corner(line[i + 1], z0, d0);
      const c = corner(line[i + 1], z1, d1);
      const e = corner(line[i], z1, d1);
      for (const [p, n, t] of [a, c, b, a, e, c]) {
        position.push(...p);
        normal.push(...n);
        uv.push(...t);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}
// The arch's own line, from the right post's foot over to the left's: [x, y, out x, out y, run].
function archLine(parts, foot = 0) {
  const line = [[HALF, foot, 1, 0, 0], [HALF, SPRING, 1, 0, SPRING]];
  for (let i = 1; i <= parts; i += 1) {
    const a = (i / parts) * Math.PI;
    line.push([...over(a), SPRING + a * 1.25]);
  }
  line.push([-HALF, foot, -1, 0, SPRING * 2 + 3.9]);
  return line;
}

const lathe = (points, round = 12) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);
const bent = (points, r, segs, sides = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, r, sides, false);
const hoop = (r, thick, sides, round) => new THREE.TorusGeometry(r, thick, sides, round);

export function build(ctx) {
  const { room, c, plain } = ctx;
  const inside = { ...ctx, half: HALF, tall: SPRING + RISE + 0.05, deep: -END };
  // The sun through the roof, the world's glow from the right, the rift's from the left.
  const light = lighting(inside, {
    lamps: [
      { at: [-9, 9, -8], color: '#FFE9CC', power: 1.5, reach: 14 },
      { at: [8, 0.6, -9], color: '#FF8A3C', power: 1.5, reach: 9 },
      { at: [-7, 1.6, -9], color: '#A860D8', power: 1.0, reach: 8 },
    ],
    sky: '#2A2A40',
    bounce: '#5E6A5C',
  });
  const lit = (material) => lanternlit(light(material));
  const brass = lit(metal(std('#C9A56C', { rough: 0.2, metal: 0.92, flat: false }), { bare: '#FFE8B4', grime: 0.5 }));
  const old = lit(metal(std('#94744A', { rough: 0.32, metal: 0.8, flat: false }), { bare: '#D8B070', grime: 0.55 }));
  const bronze = lit(metal(std('#6E5236', { rough: 0.38, metal: 0.5, flat: false }), { bare: '#B08850', grime: 0.7 }));
  const pile = heap(room);

  // The glass, sides and vault, on past the gate to the far end.
  const random = grain();
  const glass = glazing(ctx, random);
  const panes = heap(room);
  const run = START - END;
  const mid = (START + END) / 2;
  for (const s of [-1, 1]) panes.put(glass, new THREE.PlaneGeometry(run, SPRING).rotateY((-s * Math.PI) / 2), [s * HALF, SPRING / 2, mid]);
  const vault = [];
  const turned = [];
  const parts = 28;
  for (let i = 0; i < parts; i += 1) {
    const [p, q] = [over((i / parts) * Math.PI), over(((i + 1) / parts) * Math.PI)];
    for (const [e, z] of [[p, START], [q, END], [p, END], [p, START], [q, START], [q, END]]) {
      vault.push(e[0], e[1], z);
      turned.push(-e[2], -e[3], 0);
    }
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(vault, 3));
  roof.setAttribute('normal', new THREE.Float32BufferAttribute(turned, 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((vault.length / 3) * 2), 2));
  panes.put(glass, roof, [0, 0, 0]);
  panes.done();

  // The arches: a stepped and fluted rib, riveted, those past the gate plainer.
  const rib = [[-0.055, -0.03], [-0.055, 0.016], [-0.04, 0.022], [-0.034, 0.04], [-0.02, 0.05], [-0.012, 0.038], [0.012, 0.038], [0.02, 0.05], [0.034, 0.04], [0.04, 0.022], [0.055, 0.016], [0.055, -0.03]];
  const near = swept(archLine(plain ? 14 : 16), rib);
  const distant = swept(archLine(9), [[-0.055, -0.02], [-0.03, 0.045], [0.03, 0.045], [0.055, -0.02]]);
  const rivet = new THREE.ConeGeometry(0.011, 0.007, 5, 1, true);
  for (let k = 0; k <= NEAR + FAR; k += 1) {
    const z = START - k * BAY;
    pile.put(brass, k <= NEAR ? near : distant, [0, 0, z]);
    if (k > NEAR || plain) continue;
    // Rivets either side of the flutes, up the posts and over.
    for (const side of [-0.047, 0.047]) {
      for (let y = 0.24; y < SPRING; y += 0.27) for (const s of [-1, 1]) pile.put(old, rivet, [s * (HALF - 0.02), y, z + side], [0, 0, (s * Math.PI) / 2]);
      for (let i = 1; i < 11; i += 1) {
        const [x, y, nx, ny] = over((i / 11) * Math.PI, -0.02);
        pile.put(old, rivet, [x, y, z + side], [0, 0, Math.atan2(nx, -ny)]);
      }
    }
  }
  // Lace of brass rings under each arch, a slim hoop holding them.
  for (let k = 1; k <= NEAR; k += 1) {
    const z = START - k * BAY;
    const from = 0.36;
    const count = 9;
    const line = [];
    for (let i = 0; i <= 22; i += 1) line.push(new THREE.Vector3(...over(from + (i / 22) * (Math.PI - 2 * from), -0.2).slice(0, 2), z));
    pile.put(brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 20, 0.01, 3, false), [0, 0, 0]);
    for (let i = 0; i < count; i += 1) {
      const a = from + 0.1 + (i / (count - 1)) * (Math.PI - 2 * from - 0.2);
      const [x, y] = over(a, -0.12);
      const big = i % 2 ? 0.055 : 0.088;
      pile.put(brass, hoop(big, 0.0075, 3, plain ? 9 : 12), [x, y, z]);
    }
    // Where the lace springs from the rib, a scroll.
    for (const s of [-1, 1]) {
      const [x, y] = over(from, -0.2);
      pile.put(brass, bent([[s * (HALF - 0.045), 1.98, z], [s * (x + 0.1), 2.03, z], [s * (x + 0.02), 2.13, z], [s * x, y, z]], 0.009, 7, 3), [0, 0, 0]);
    }
  }
  // The long bars: a moulded kerb, the rail at the springing, the purlins and the ridge.
  const bar = (x, y, w, h, material = brass) => pile.put(material, new THREE.BoxGeometry(w, h, run), [x, y, mid]);
  for (const s of [-1, 1]) {
    bar(s * (HALF - 0.012), 0.075, 0.1, 0.11, old);
    bar(s * (HALF - 0.02), 0.135, 0.07, 0.022);
    bar(s * (HALF - 0.012), SPRING, 0.05, 0.05);
    bar(s * (HALF - 0.03), SPRING, 0.03, 0.022);
    for (const a of [0.63, 1.26]) {
      const [x, y] = over(a, -0.004);
      pile.put(brass, new THREE.CylinderGeometry(0.017, 0.017, run, 6, 1, true).rotateX(Math.PI / 2), [s * x, y, mid]);
    }
  }
  pile.put(brass, new THREE.CylinderGeometry(0.026, 0.026, run, 8, 1, true).rotateX(Math.PI / 2), [0, SPRING + RISE - 0.004, mid]);
  // The round light in each side of each bay, its four stays, and a boss where they meet the ring.
  for (let k = 0; k < NEAR; k += 1) {
    const z = START - (k + 0.5) * BAY;
    for (const s of [-1, 1]) {
      const x = s * (HALF - 0.012);
      pile.put(brass, hoop(RINGS.r, 0.02, 4, plain ? 22 : 26), [x, RINGS.y, z], [0, Math.PI / 2, 0]);
      const stay = (len, y, dz, flat) => pile.put(brass, new THREE.BoxGeometry(0.018, flat ? 0.016 : len, flat ? len : 0.016), [x, y, z + dz]);
      stay(SPRING - RINGS.y - RINGS.r, (SPRING + RINGS.y + RINGS.r) / 2, 0, false);
      stay(RINGS.y - RINGS.r - 0.14, (RINGS.y - RINGS.r + 0.14) / 2, 0, false);
      for (const e of [-1, 1]) stay(BAY / 2 - RINGS.r, RINGS.y, (e * (BAY / 2 + RINGS.r)) / 2, true);
      if (!plain) for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pile.put(old, new THREE.SphereGeometry(0.03, 6, 4), [x - s * 0.006, RINGS.y + dy * RINGS.r, z + dz * RINGS.r]);
    }
  }

  // The floor: the pavement lights down the middle, bronze plates and a brass strip either side.
  const tray = lenses();
  const lights = lanternlit(light(std('#FFFFFF', { rough: 0.24, metal: 0.25, flat: false, emissive: '#FFFFFF', ei: 1.15 })), (shader) => {
    shader.uniforms.time = wait;
    shader.fragmentShader = 'uniform float time;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `{
      // The light lies well under the glass, so it shifts in each prism as one goes by, and swells slowly along the way.
      vec3 way = vInRoom - (toRoom * vec4(cameraPosition, 1.0)).xyz;
      vec2 slip = way.xz / max(-way.y, 0.3) * 0.02;
      slip *= min(1.0, 0.03 / max(length(slip), 1e-4));
      vec3 deep = texture2D(emissiveMap, vEmissiveMapUv + vec2(slip.x / ${n1(TRAY[0])}, -slip.y / ${n1(TRAY[1])})).rgb;
      vec3 top = texture2D(emissiveMap, vEmissiveMapUv).rgb;
      float swell = 0.86 + 0.2 * sin(vInRoom.z * 1.1 + time * 0.7) * sin(vInRoom.z * 0.37 - time * 0.31);
      totalEmissiveRadiance *= (deep * 0.75 + top * 0.35) * smoothstep(0.0, 0.05, top.g) * swell;
    }`);
  });
  lights.map = tiling(tray.map, ...TRAY);
  lights.emissiveMap = tiling(tray.glow, ...TRAY);
  lights.bumpMap = tiling(tray.bump, ...TRAY);
  lights.bumpScale = 2;
  for (const texture of Object.values(tray)) texture.anisotropy = 8;
  const wide = TRAY[0];
  const lay = panel(wide, run).rotateX(-Math.PI / 2);
    pile.put(lights, lay, [0, UP, mid]);
  const edge = (HALF * 2 - wide) / 2;
  for (const s of [-1, 1]) {
    pile.put(bronze, panel(edge, run).rotateX(-Math.PI / 2), [s * (HALF - edge / 2), UP, mid]);
    pile.put(brass, new THREE.BoxGeometry(0.03, 0.012, run), [s * (wide / 2 + 0.01), UP + 0.002, mid]);
    pile.put(brass, new THREE.BoxGeometry(0.014, 0.01, run), [s * (HALF - 0.12), UP + 0.002, mid]);
  }
  for (let k = 0; k <= NEAR; k += 1) pile.put(brass, new THREE.BoxGeometry(HALF * 2, 0.012, 0.035), [0, UP + 0.002, START - k * BAY]);
  pile.put(bronze, panel(c.w, -START).rotateX(-Math.PI / 2), [0, UP, START / 2]);

  // The throat, and the bulkhead the door is in: riveted bronze, a brass architrave round the doorway.
  for (const s of [-1, 1]) pile.put(bronze, panel(-START, c.t).rotateY((-s * Math.PI) / 2), [(s * c.w) / 2, c.t / 2, START / 2]);
  pile.put(bronze, panel(c.w, -START).rotateX(Math.PI / 2), [0, c.t, START / 2]);
  const wall = new THREE.Shape();
  wall.moveTo(-HALF, 0).lineTo(HALF, 0).lineTo(HALF, SPRING);
  for (let i = 1; i <= 24; i += 1) wall.lineTo(...over((i / 24) * Math.PI).slice(0, 2));
  wall.lineTo(-HALF, 0);
  wall.holes.push(new THREE.Path([[-c.w / 2, 0], [-c.w / 2, c.t], [c.w / 2, c.t], [c.w / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y))));
  pile.put(bulkhead(lit), new THREE.ShapeGeometry(wall, 2).rotateY(Math.PI), [0, 0, START]);
  for (const s of [-1, 1]) {
    pile.put(brass, new THREE.BoxGeometry(0.07, c.t + 0.07, 0.03), [s * (c.w / 2 + 0.035), (c.t + 0.07) / 2, START - 0.012]);
    pile.put(old, new THREE.BoxGeometry(0.02, c.t + 0.02, 0.045), [s * (c.w / 2 + 0.02), (c.t + 0.02) / 2, START - 0.016]);
  }
  pile.put(brass, new THREE.BoxGeometry(c.w + 0.14, 0.07, 0.03), [0, c.t + 0.035, START - 0.012]);
  // Over the door, a brass plate of circular writing; down each side, small amber lights.
  const writing = lit(std('#FFFFFF', { rough: 0.3, metal: 0.7, flat: false }));
  writing.map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#B88A44';
    pen.fillRect(0, 0, w, h);
    gallifreyan(pen, w / 2, h / 2, w * 0.4, '#2A1A0C', 7);
  });
  pile.put(writing, new THREE.CircleGeometry(0.19, 32).rotateY(Math.PI), [0, 2.68, START - 0.03]);
  pile.put(brass, hoop(0.195, 0.018, 5, 24), [0, 2.68, START - 0.03]);
  const amber = basic('#FFB45C');
  for (const s of [-1, 1]) {
    for (const y of [0.55, 1.05, 1.55]) {
      pile.put(amber, new THREE.CircleGeometry(0.085, 14).rotateY(Math.PI), [s * 1.17, y, START - 0.02]);
      pile.put(brass, hoop(0.095, 0.018, 4, 18), [s * 1.17, y, START - 0.02]);
      pile.put(old, hoop(0.045, 0.005, 3, 12), [s * 1.17, y, START - 0.024]);
    }
  }

  // The lanterns, one under each arch's crown, a frosted globe in a brass cage.
  // A frosted globe, white at its heart and amber at its rim.
  const globe = new THREE.ShaderMaterial({
    uniforms: { burn: flame },
    vertexShader: 'varying float vFace; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(at.xyz))); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'uniform float burn; varying float vFace; void main() { gl_FragColor = vec4(mix(vec3(0.85, 0.30, 0.07), vec3(1.6, 1.2, 0.72), smoothstep(0.1, 0.95, vFace)) * burn * 0.6, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const crown = SPRING + RISE;
  const stem = lathe([[0.006, crown - 0.02 - HUNG], [0.006, 0.2], [0.02, 0.19], [0.006, 0.18], [0.006, 0.15], [0.055, 0.12], [0.07, 0.085], [0.05, 0.08]], plain ? 6 : 8);
  const tail = lathe([[0.045, -0.075], [0.05, -0.09], [0.02, -0.105], [0.012, -0.125], [0.02, -0.14], [0, -0.165]], plain ? 6 : 8);
  for (let k = 1; k <= NEAR + FAR; k += 1) {
    const at = [0, HUNG, START - k * BAY];
    const close = k <= NEAR + 1;
    pile.put(globe, new THREE.SphereGeometry(0.078, close ? 10 : 5, close ? 7 : 3), at);
    if (!close) {
      pile.put(brass, new THREE.CylinderGeometry(0.01, 0.06, 0.4, 5, 1, true), [0, HUNG + 0.26, at[2]]);
      continue;
    }
    pile.put(brass, stem, at);
    pile.put(brass, tail, at);
    for (let i = 0; i < 4; i += 1) pile.put(brass, new THREE.TorusGeometry(0.086, 0.0045, 3, 5, Math.PI * 0.84).rotateZ(-Math.PI * 0.42), at, [0, (i * Math.PI) / 2 + 0.4, 0]);
  }

  gate(pile, { brass, old, z: GATE - 0.03 });
  telescope(pile, { brass, old, bronze, dark: lit(std('#1A1614', { rough: 0.35, flat: false })) });
  umbrella(pile, { cloth: lit(std('#1C1A22', { rough: 0.7, flat: false, emissive: '#08080C', ei: 1 })), red: lit(std('#A81C14', { rough: 0.25, flat: false, emissive: '#300604', ei: 1 })), steel: brass, z: GATE });
  pile.done();

  // The way's far end: the arch into the ship's heart again, coral and amber round a green column.
  const heart = canvasTex(256, 256, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h * 0.5, 4, w / 2, h * 0.5, w * 0.6);
    g.addColorStop(0, '#FFD890');
    g.addColorStop(0.4, '#C87A2C');
    g.addColorStop(1, '#3A1C0A');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let y = 0; y < 9; y += 1) {
      for (let x = 0; x < 10; x += 1) {
        pen.fillStyle = '#2A160A';
        disc(pen, x * 28 + (y % 2) * 14, y * 26 + 12, 11);
        pen.fillStyle = '#FFE8B4';
        disc(pen, x * 28 + (y % 2) * 14, y * 26 + 12, 6.5);
      }
    }
    pen.fillStyle = '#30180A';
    pen.fillRect(0, h * 0.84, w, h * 0.16);
    const beam = pen.createLinearGradient(w * 0.43, 0, w * 0.57, 0);
    beam.addColorStop(0, '#1E8A6C');
    beam.addColorStop(0.5, '#E8FFF4');
    beam.addColorStop(1, '#1E8A6C');
    pen.fillStyle = beam;
    pen.fillRect(w * 0.43, 0, w * 0.14, h * 0.74);
    pen.fillStyle = '#7A5A34';
    pen.beginPath();
    pen.ellipse(w / 2, h * 0.77, w * 0.19, h * 0.07, 0, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#6A4826';
    pen.lineCap = 'round';
    for (const s of [-1, 1]) {
      pen.lineWidth = 20;
      pen.beginPath();
      pen.moveTo(w / 2 + s * w * 0.34, h);
      pen.quadraticCurveTo(w / 2 + s * w * 0.2, h * 0.5, w / 2 + s * w * 0.42, 0);
      pen.stroke();
    }
  });
  const onward = vista(HALF * 2, crown, heart, { beyond: 5, size: [4.4, 4.4], at: [0, 0.2], tint: '#FFFFFF' });
  onward.position.set(0, crown / 2, END + 0.02);
  room.add(onward);

  return {
    idle(t) {
      wait.value = t;
      flame.value = 1.9 * (0.97 + 0.03 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
    },
  };
}

// The bulkhead's plates: seams and rows of bolts, and great rings of old writing cut lightly in it.
function bulkhead(lit) {
  const draw = (back, dark, light, faint) => canvasTex(512, 544, (pen, w, h) => {
    const at = (x, y) => [((x + 1.4) / 2.8) * w, h - (y / 2.975) * h];
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 260; k += 1) {
      pen.fillStyle = k % 2 ? faint : 'rgba(0,0,0,0.05)';
      pen.fillRect(scatter(k) * w, scatter(k + 0.4) * h, 3 + 26 * scatter(k + 0.7), 1 + 3 * scatter(k + 0.2));
    }
    for (const s of [-1, 1]) gallifreyan(pen, ...at(s * 1.06, 2.05), 58, faint, 3 + s);
    pen.lineWidth = 3;
    const bolts = [];
    for (const y of [0.3, 0.8, 1.3, 1.8, 2.5]) {
      pen.strokeStyle = dark;
      pen.beginPath();
      pen.moveTo(...at(-1.4, y));
      pen.lineTo(...at(1.4, y));
      pen.stroke();
      for (let x = -1.35; x < 1.4; x += 0.1) bolts.push([x, y + 0.045]);
    }
    for (const [x, y] of bolts) {
      pen.fillStyle = dark;
      disc(pen, at(x, y)[0] + 0.8, at(x, y)[1] + 1, 3.6);
      pen.fillStyle = light;
      disc(pen, ...at(x, y), 2.8);
    }
  });
  const material = std('#FFFFFF', { rough: 0.36, metal: 0.55, flat: false });
  material.map = tiling(draw('#7A5A3A', '#2A1A0E', '#C09A62', 'rgba(210,168,104,0.35)'), 2.8, 2.975);
  material.bumpMap = tiling(draw('#808080', '#101010', '#FFFFFF', 'rgba(20,20,20,0.6)'), 2.8, 2.975);
  material.bumpScale = 2;
  for (const map of [material.map, material.bumpMap]) map.offset.x = 0.5;
  return lit(material);
}

// The gate across the way where the walk ends: two low leaves of brass scrollwork, a ring in each.
function gate(pile, { brass, old, z }) {
  for (const s of [-1, 1]) {
    pile.put(brass, lathe([[0.05, 0], [0.05, 0.1], [0.032, 0.13], [0.026, 0.9], [0.045, 0.94], [0.045, 0.98], [0.02, 1.0], [0.045, 1.05], [0.05, 1.085], [0.03, 1.125], [0, 1.14]], 10), [s * 1.27, UP, z]);
    const from = 0.015;
    const to = 1.22;
    const mid = (from + to) / 2;
    for (const y of [0.14, 0.24, 0.78]) pile.put(y === 0.78 ? old : brass, new THREE.CylinderGeometry(0.012, 0.012, to - from, 6).rotateZ(Math.PI / 2), [s * mid, UP + y, z]);
    // The top rail sweeps down to where the leaves meet.
    pile.put(brass, bent([[s * to, UP + 0.93, z], [s * 0.95, UP + 0.99, z], [s * 0.55, UP + 0.93, z], [s * from, UP + 0.84, z]], 0.017, 14, 6), [0, 0, 0]);
    for (const x of [from + 0.01, to]) pile.put(brass, new THREE.CylinderGeometry(0.013, 0.013, x === to ? 0.8 : 0.74, 7), [s * x, UP + (x === to ? 0.52 : 0.48), z]);
    pile.put(brass, hoop(0.2, 0.013, 4, 24), [s * mid, UP + 0.51, z]);
    pile.put(brass, hoop(0.15, 0.008, 3, 20), [s * mid, UP + 0.51, z]);
    for (const [dx, dy, r] of [[0.05, 0.06, 0.06], [-0.07, 0.03, 0.045], [0.01, -0.08, 0.05]]) pile.put(old, hoop(r, 0.007, 3, 12), [s * (mid + dx), UP + 0.51 + dy, z]);
    // Scrolls either side of the ring, each turned its own way.
    for (const e of [-1, 1]) {
      for (const v of [-1, 1]) {
        const points = [];
        for (let i = 0; i <= 16; i += 1) {
          const a = (i / 16) * TAU * 1.35;
          const r = 0.105 * (1 - i / 21);
          points.push([s * (mid + e * (0.36 + (0.105 - r) * 0.2 - Math.cos(a) * r * 0.9)), UP + 0.51 + v * (0.13 + Math.sin(a) * r), z]);
        }
        pile.put(brass, bent(points, 0.0095, 14, 3), [0, 0, 0]);
      }
    }
    for (let i = 0; i < 9; i += 1) pile.put(old, new THREE.SphereGeometry(0.014, 5, 3), [s * (0.1 + i * 0.13), UP + 0.19, z]);
  }
}

// A brass spyglass on a cast pillar by the gate, turned on the world.
function telescope(pile, { brass, old, bronze, dark }) {
  const at = [-1.02, 0, GATE + 0.42];
  pile.put(bronze, lathe([[0.15, 0], [0.15, 0.03], [0.11, 0.05], [0.07, 0.09], [0.045, 0.16], [0.04, 0.5], [0.055, 0.54], [0.04, 0.58], [0.034, 0.98], [0.06, 1.02], [0.06, 1.05], [0, 1.06]], 12), [at[0], UP, at[2]]);
  for (const y of [0.16, 0.54, 0.98]) pile.put(brass, hoop(0.05, 0.009, 4, 14).rotateX(Math.PI / 2), [at[0], UP + y, at[2]]);
  const look = new THREE.Matrix4().makeTranslation(at[0], 1.24, at[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.16, -0.62, 0, 'YXZ')));
  const put = (material, geometry, z) => pile.put(material, geometry.rotateX(-Math.PI / 2).translate(0, 0, z).applyMatrix4(look), [0, 0, 0]);
  put(old, lathe([[0.05, 0], [0.052, 0.02], [0.05, 0.03], [0.05, 0.3], [0.056, 0.31], [0.056, 0.34], [0.05, 0.345]], 13), 0.02);
  put(brass, lathe([[0.022, 0], [0.034, 0.004], [0.034, 0.02], [0.024, 0.03], [0.026, 0.12], [0.034, 0.125], [0.034, 0.14], [0.034, 0.25], [0.042, 0.255], [0.042, 0.29]], 11), 0.28);
  put(dark, new THREE.CircleGeometry(0.047, 18).rotateX(Math.PI / 2), -0.322);
  pile.put(brass, hoop(0.075, 0.012, 4, 18).rotateX(Math.PI / 2).applyMatrix4(look), [0, 0, 0]);
  pile.put(brass, new THREE.CylinderGeometry(0.014, 0.02, 0.16, 8), [at[0], UP + 1.12, at[2]]);
}

// Someone's umbrella, left hooked over the gate by its red handle.
function umbrella(pile, { cloth, red, steel, z }) {
  const x = 0.62;
  const front = z - 0.1;                             // on the far side, its handle over the rail
  const folds = lathe([[0.004, 0], [0.012, 0.03], [0.03, 0.3], [0.036, 0.5], [0.022, 0.6], [0.008, 0.62]], 10);
  const p = folds.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.22 * Math.sin(a * 6 + p.getY(i) * 7);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  folds.computeVertexNormals();
  pile.put(cloth, folds, [x, UP + 0.13, front + 0.02], [0.02, 0, 0.05]);
  pile.put(steel, new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6), [x - 0.035, UP + 0.84, front + 0.018], [0.02, 0, 0.05]);
  pile.put(red, bent([[x - 0.035, UP + 0.86, front + 0.018], [x - 0.04, UP + 0.93, front + 0.016], [x - 0.01, UP + 0.97, front + 0.03], [x + 0.03, UP + 1.02, front + 0.05], [x + 0.01, UP + 1.08, front + 0.06], [x - 0.05, UP + 1.07, front + 0.07], [x - 0.075, UP + 1.01, front + 0.075]], 0.013, 16, 5), [0, 0, 0]);
}
