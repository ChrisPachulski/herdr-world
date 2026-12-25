// What the glass way (glass.js) is seen by: the space beyond its panes, drawn once into two pictures
// and then looked up along each line of sight, and the light within, worked out where each surface
// is drawn. The passage's own ironwork is known here as distances on its glass, so the sun's bars
// fall across the floor, and brass, panes and tiles throw back the windows, the lamps and the world
// outside from wherever one stands.
import { THREE } from './kit.js';
import { GREAT, clock, greatAt } from './orbits.js';

// The passage: "half" out to the glass, a round vault from "spring" up; from z "from" to "to", its
// ribs every "bay". The pavilion beyond it: a drum about z "at", its wall "drum" high, a dome on it.
export const WAY = { half: 2.5, spring: 3, bay: 3, bays: 5, from: -2, to: -17 };
export const ROUND = { at: -20, r: 2.5, drum: 4.2, step: (Math.PI * 2) / 9 };
export const NECK = { half: 1.55, spring: 2.45 };           // the arch between the two
export const DADO = 0.62;                                   // the cast panels under the glass
export const HEAD = 2.9;                                    // the windows' heads
export const WINDOW = { mid: 1.76, r: 0.93, inner: 0.64, mullion: 1.1, eye: [0.843, 0.905, 0.235] };
export const DRUMLIGHT = { r: 0.7, inner: 0.47, bar: 0.8, eye: [0.655, 0.64, 0.13], high: [3.59, 0.4] };
export const PURLINS = [0.5, 1.0];                          // the vault's long bars, up from the springing
export const HOOPS = [0.45, 0.9];                           // the dome's
export const CROWN = 1.35;                                  // where the dome's crowning boss begins
export const LAMPS = { hung: [[0, 3.62, -6.5], [0, 3.62, -12.5]], side: [2.13, 2.36], jet: [0, 1.5, -20] };

const n1 = (v) => (Number.isInteger(v) ? v + '.0' : String(+v.toFixed(5)));
const v3 = (v) => 'vec3(' + v.map(n1).join(', ') + ')';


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

const NOISE = `
uniform sampler2D grain;
float gNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 rg = textureLod(grain, (i.xy + vec2(37.0, 239.0) * i.z + f.xy + 0.5) / 256.0, 0.0).yx;
  return mix(rg.x, rg.y, f.z);
}
const mat3 G_TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
float gCloud(vec3 p, int octaves) {
  float sum = 0.0;
  float a = 0.5;
  float all = 0.0;
  for (int i = 0; i < octaves; i++) {
    sum += a * gNoise(p);
    all += a;
    p = G_TURN * p * 2.03 + 1.7;
    a *= 0.5;
  }
  return sum / all;
}
vec3 gWayOf(vec2 uv) {
  vec2 a = vec2((uv.x - 0.5) * 6.2831853, (uv.y - 0.5) * 3.1415927);
  return vec3(cos(a.y) * cos(a.x), sin(a.y), cos(a.y) * sin(a.x));
}
vec2 gSpotOf(vec3 d) { return vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5); }
`;

// The two pictures: the rift (folded cloud lit from within, rose and violet to a gold heart, dust
// across it) all round the eye, and the world's own face with its cloud, laid out flat.
const RIFT = NOISE + `
varying vec2 vUvG;
void main() {
  vec3 d = gWayOf(vUvG);
  vec3 q = d * 1.6 + vec3(4.0, 1.0, 7.0);
  float slow = gCloud(q, 6);
  float cloud = gCloud(q * 1.8 + vec3(slow * 2.6, -slow * 1.8, slow), 6);
  float fine = gCloud(q * 5.5 + cloud * 2.0, 6);
  float off = dot(d, normalize(vec3(0.55, 0.62, -0.42))) - 0.16 + (slow - 0.5) * 1.2;
  float band = exp(-off * off * 6.0);
  float heart = smoothstep(0.70, 1.0, dot(d, normalize(vec3(-0.40, 0.26, -0.88))));
  float lit = band * smoothstep(0.34, 0.72, cloud);
  vec3 night = vec3(0.003, 0.004, 0.014) + vec3(0.008, 0.012, 0.04) * slow;
  vec3 veil = mix(vec3(0.02, 0.09, 0.32), vec3(0.24, 0.015, 0.18), smoothstep(0.40, 0.60, slow));
  veil = mix(veil, vec3(0.32, 0.035, 0.03), heart * 0.85);
  night += veil * lit * (0.05 + 5.0 * fine * fine * fine);
  night += vec3(1.0, 0.46, 0.13) * lit * lit * heart * heart * (0.1 + 5.0 * fine * fine * fine);
  night += vec3(0.02, 0.16, 0.2) * band * smoothstep(0.5, 0.8, fine) * (1.0 - heart);
  float dust = smoothstep(0.48, 0.68, gCloud(q * 3.1 - slow * 2.0, 5)) * band;
  gl_FragColor = vec4(night * (1.0 - 0.82 * dust), dust);
}`;
const FACE = NOISE + `
varying vec2 vUvG;
void main() {
  vec3 own = gWayOf(vUvG);
  float shape = gCloud(own * 2.3 + 5.0, 6);
  float land = gCloud(own * 4.6 + shape * 2.4, 7);
  float rough = gCloud(own * 17.0 + land * 3.0, 6);
  float ridge = 1.0 - abs(gCloud(own * 11.0 + shape * 4.0, 6) * 2.0 - 1.0);
  float sea = smoothstep(0.49, 0.465, land);
  vec3 ground = mix(vec3(0.42, 0.10, 0.03), vec3(0.86, 0.36, 0.09), smoothstep(0.46, 0.66, land + 0.18 * (rough - 0.5)));
  ground = mix(ground, vec3(0.80, 0.66, 0.50), smoothstep(0.60, 0.72, shape + 0.25 * (rough - 0.5)) * 0.7);
  ground *= (0.45 + 0.8 * rough) * (0.55 + 0.6 * ridge);
  ground = mix(ground, vec3(0.10, 0.045, 0.028), sea);
  ground = mix(ground, vec3(0.95, 0.88, 0.80), smoothstep(0.80, 0.93, abs(own.y) + 0.12 * (land - 0.5)) * 0.8);
  gl_FragColor = vec4(sqrt(ground), sea);
}`;
const COVER = NOISE + `
varying vec2 vUvG;
void main() {
  vec3 own = gWayOf(vUvG);
  float shape = gCloud(own * 2.0 + 9.0, 5);
  float swirl = gCloud(own * vec3(3.0, 7.0, 3.0) + vec3(shape * 3.4, 0.0, shape * 1.4), 7);
  float wisps = gCloud(own * vec3(9.0, 19.0, 9.0) + swirl * 4.0, 7);
  float cover = smoothstep(0.46, 0.74, swirl * 0.70 + wisps * 0.36);
  gl_FragColor = vec4(cover, wisps, swirl, 1.0);
}`;

// The pictures, as steps to be run once each with the page's own renderer.
function pictures(shared, plain) {
  const make = (w, h, type, mips) => {
    const target = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
    target.texture.wrapS = THREE.RepeatWrapping;
    return target;
  };
  const k = plain ? 0.5 : 1;
  const list = [
    [make(2048 * k, 1024 * k, THREE.HalfFloatType, true), RIFT, 'rift'],
    [make(4096 * k, 2048 * k, THREE.UnsignedByteType, false), FACE, 'face'],
    [make(2048 * k, 1024 * k, THREE.UnsignedByteType, false), COVER, 'cover'],
  ];
  for (const [target, , name] of list) shared[name].value = target.texture;
  return list.map(([target, fragmentShader]) => (renderer) => {
    const [before, xr, shade] = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.shadowMap.autoUpdate];
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    const material = new THREE.ShaderMaterial({ uniforms: { grain: shared.grain }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUvG; void main() { vUvG = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(sheet);
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.Camera());
    sheet.geometry.dispose();
    material.dispose();
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shade;
    renderer.setRenderTarget(before);
  });
}

const [EX, EY, ER] = WINDOW.eye;
const [DX, DY, DR] = DRUMLIGHT.eye;

// The light within. Points and ways are in the room's own metres.
const LIGHT = NOISE + `
uniform float time;
uniform float burn;
uniform int most;                                     // 10: loops are counted by it, so that no driver writes each out in full
uniform vec3 sunWay;
uniform sampler2D rift;
// The world the way goes round, its moon and its axis, and how far the stars have turned past (orbits.js).
uniform vec3 G_WORLD;
uniform vec3 G_MOON;
uniform vec3 G_AXIS;
uniform vec3 G_SIDE;
uniform float G_SKY;
const float G_ROUND = ${n1(GREAT.r)};
vec3 gStill(vec3 d) { float c = cos(G_SKY), s = sin(G_SKY); return vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z); }

// How far a point of the glass is from the iron nearest it, less than nothing on it: q is how far
// along from the middle of its bay, and how high; or, on the vault and the dome, the angle up.
float gWall(vec2 q) {
  float a = abs(q.x);
  float k = min(1.39 - a, min(q.y - ${n1(DADO)}, ${n1(HEAD)} - q.y));
  vec2 c = vec2(a, abs(q.y - ${n1(WINDOW.mid)}));
  k = min(k, abs(a - ${n1(WINDOW.mullion)}) - 0.024);
  if (a > ${n1(WINDOW.mullion)}) return min(k, abs(c.y - 0.56) - 0.012);
  float r = length(c);
  k = min(k, abs(r - ${n1(WINDOW.r)}) - 0.056);
  if (r > ${n1(WINDOW.r)}) return min(k, min(abs(length(c - vec2(${n1(EX)}, ${n1(EY)})) - ${n1(ER)}) - 0.014, min(c.x, c.y) - 0.016));
  k = min(k, abs(r - ${n1(WINDOW.inner)}) - 0.014);
  if (r > ${n1(WINDOW.inner)}) k = min(k, abs(mod(atan(c.y, c.x) + 0.2618, 0.5236) - 0.2618) * r - 0.009);
  return k;
}
float gVault(vec2 q) {
  float r = q.y * 2.5;
  float k = min(1.41 - abs(q.x), abs(abs(q.x) - 0.5) - 0.015);
  k = min(k, min(r - 0.1, 3.927 - r - 0.07));
  return min(k, min(abs(r - ${n1(PURLINS[0] * 2.5)}) - 0.032, abs(r - ${n1(PURLINS[1] * 2.5)}) - 0.032));
}
float gDrum(vec2 q) {
  float a = abs(q.x);
  if (q.y > 2.99) {
    float k = min(${n1(DRUMLIGHT.bar)} - a, min(q.y - 3.09, 4.08 - q.y));
    float r = length(vec2(a, q.y - ${n1(DRUMLIGHT.high[0])}));
    k = min(k, abs(r - ${n1(DRUMLIGHT.high[1])}) - 0.026);
    return r > ${n1(DRUMLIGHT.high[1])} ? min(k, abs(q.y - ${n1(DRUMLIGHT.high[0])}) - 0.011) : k;
  }
  float k = min(${n1(DRUMLIGHT.bar)} - a, min(q.y - ${n1(DADO)}, ${n1(HEAD)} - q.y));
  vec2 c = vec2(a, abs(q.y - ${n1(WINDOW.mid)}));
  k = min(k, abs(c.y - ${n1(DRUMLIGHT.bar)}) - 0.02);
  if (c.y > ${n1(DRUMLIGHT.bar)}) return min(k, abs(a - 0.27) - 0.01);
  float r = length(c);
  k = min(k, abs(r - ${n1(DRUMLIGHT.r)}) - 0.044);
  if (r > ${n1(DRUMLIGHT.r)}) return min(k, min(abs(length(c - vec2(${n1(DX)}, ${n1(DY)})) - ${n1(DR)}) - 0.011, min(c.x, c.y) - 0.014));
  k = min(k, abs(r - ${n1(DRUMLIGHT.inner)}) - 0.012);
  if (r > ${n1(DRUMLIGHT.inner)}) k = min(k, abs(mod(atan(c.y, c.x) + 0.2618, 0.5236) - 0.2618) * r - 0.008);
  return k;
}
float gDome(vec2 q) {
  float w = cos(q.y) * 2.5;
  float k = min((${n1(ROUND.step / 2)} - abs(q.x)) * w - 0.05, abs(q.x) * w - 0.014);
  k = min(k, min(q.y * 2.5 - 0.1, (${n1(CROWN)} - q.y) * 2.5));
  return min(k, min(abs(q.y - ${n1(HOOPS[0])}), abs(q.y - ${n1(HOOPS[1])})) * 2.5 - 0.028);
}

// Where a line from o along d meets the room: how far off, at what point, what that is (0 the floor,
// 1 the passage's wall, 2 its vault, 3 the drum, 4 the dome, 5 solid bronze) and where on it.
struct GHit { float t; vec3 p; int on; vec2 q; float bay; };
GHit gTrace(vec3 o, vec3 d) {
  GHit h;
  h.on = 1;
  h.bay = 0.0;
  if (o.z > -17.3) {
    float dx = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    h.t = max(((dx > 0.0 ? 2.5 : -2.5) - o.x) / dx, 0.0);
    if (o.y + d.y * h.t > 3.0) {
      vec2 a = vec2(o.x, o.y - 3.0);
      float A = max(dot(d.xy, d.xy), 1e-6);
      float B = dot(a, d.xy);
      h.t = (-B + sqrt(max(B * B - A * (dot(a, a) - 6.25), 0.0))) / A;
      h.on = 2;
    }
    if (d.y < -1e-4 && -o.y / d.y < h.t) { h.t = -o.y / d.y; h.on = 0; }
    float dz = abs(d.z) < 1e-4 ? 1e-4 : d.z;
    float te = ((dz > 0.0 ? -2.0 : -17.0) - o.z) / dz;
    if (te > 0.0 && te < h.t) { h.t = te; h.on = 5; }
    h.p = o + d * h.t;
    float along = -2.0 - h.p.z;
    h.bay = floor(along / 3.0);
    h.q = vec2(mod(along, 3.0) - 1.5, h.on == 2 ? atan(h.p.y - 3.0, abs(h.p.x)) : h.p.y);
    return h;
  }
  vec3 c = o - vec3(0.0, 0.0, -20.0);
  float A = max(dot(d.xz, d.xz), 1e-6);
  float B = dot(c.xz, d.xz);
  h.t = (-B + sqrt(max(B * B - A * (dot(c.xz, c.xz) - 6.25), 0.0))) / A;
  h.on = 3;
  if (o.y + d.y * h.t > 4.2) {
    c.y -= 4.2;
    B = dot(c, d);
    h.t = -B + sqrt(max(B * B - dot(c, c) + 6.25, 0.0));
    h.on = 4;
  }
  if (d.y < -1e-4 && -o.y / d.y < h.t) { h.t = -o.y / d.y; h.on = 0; }
  h.p = o + d * h.t;
  float turn = atan(h.p.x, h.p.z + 20.0);
  h.bay = floor(turn / ${n1(ROUND.step)}) + 10.0;
  float in9 = mod(turn, ${n1(ROUND.step)}) - ${n1(ROUND.step / 2)};
  if (h.on == 3) {
    h.q = vec2(in9 * 2.5, h.p.y);
    if (abs(turn) < ${n1(ROUND.step)}) h.on = 5;
  } else h.q = vec2(in9, asin(clamp((h.p.y - 4.2) / 2.5, 0.0, 1.0)));
  return h;
}
// From the low passage in, only what is seen through its mouth: "o" is moved on to there, or nothing is.
float gMouth(inout vec3 o, vec3 d, float blur) {
  if (o.z < -1.99) return 1.0;
  if (d.z > -0.02) return 0.0;
  float t = (-2.01 - o.z) / d.z;
  vec3 m = o + d * t;
  float past = m.y > 1.8 ? length(vec2(m.x, m.y - 1.8)) - 1.1 : max(abs(m.x) - 1.1, -m.y);
  float soft = 0.01 + blur * t;
  o = vec3(clamp(m.x, -1.1, 1.1), clamp(m.y, 0.01, 2.9), m.z);
  return smoothstep(soft, -soft, past);
}
float gIron(int on, vec2 q) {
  return on == 1 ? gWall(q) : on == 2 ? gVault(q) : on == 3 ? gDrum(q) : on == 4 ? gDome(q) : -1.0;
}
float gHash(float n) { return fract(sin(n * 12.9898 + 78.233) * 43758.5453); }

// A pane's own glass: what it lets through, and how far it is frosted.
vec4 gPane(int on, vec2 q, float bay) {
  float a = abs(q.x);
  float up = q.y - ${n1(WINDOW.mid)};
  vec3 ruby = vec3(0.95, 0.10, 0.07);
  vec3 amber = vec3(1.0, 0.62, 0.14);
  vec3 sea = vec3(0.20, 0.78, 0.62);
  vec3 deep = vec3(0.12, 0.26, 0.95);
  if (on == 1) {
    if (a > ${n1(WINDOW.mullion)}) {
      float cut = min(fract((q.y + a) * 5.6), fract((q.y - a) * 5.6));
      return vec4(mix(mix(deep, vec3(0.35, 0.16, 0.78), smoothstep(0.7, 2.8, q.y)), sea, abs(up) < 0.56 ? 0.0 : 0.8) * (0.75 + 0.25 * smoothstep(0.0, 0.08, cut)), 0.62);
    }
    float r = length(vec2(a, up));
    if (r > ${n1(WINDOW.r)}) {
      if (length(vec2(a, abs(up)) - vec2(${n1(EX)}, ${n1(EY)})) < ${n1(ER)}) return vec4(gHash(bay * 3.0 + step(0.0, q.x) + 2.0 * step(0.0, up)) < 0.5 ? ruby : amber, 0.60);
      return vec4(sea * 0.6 + 0.4, 0.62);
    }
    if (r > ${n1(WINDOW.inner)}) return vec4(mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.76, 0.42), step(0.5, fract(atan(up, q.x) / 1.0472))), 0.30);
    return vec4(0.94, 0.98, 0.97, 0.0);
  }
  if (on == 3) {
    if (q.y > 2.99) {
      float r = length(vec2(a, q.y - ${n1(DRUMLIGHT.high[0])}));
      return r < ${n1(DRUMLIGHT.high[1])} ? vec4(mix(amber, vec3(1.0, 0.86, 0.60), smoothstep(0.1, 0.3, r)), 0.55) : vec4(mix(deep, sea, 0.35), 0.5);
    }
    if (abs(up) > ${n1(DRUMLIGHT.bar)}) return vec4(a < 0.27 ? amber : sea, 0.62);
    float r = length(vec2(a, up));
    if (r > ${n1(DRUMLIGHT.r)}) return vec4(length(vec2(a, abs(up)) - vec2(${n1(DX)}, ${n1(DY)})) < ${n1(DR)} ? ruby : sea * 0.6 + 0.4, 0.62);
    if (r > ${n1(DRUMLIGHT.inner)}) return vec4(1.0, 0.86, 0.60, 0.30);
    return vec4(0.94, 0.98, 0.97, 0.0);
  }
  if (on == 2 && q.y < ${n1(PURLINS[0])}) return vec4(0.72, 0.92, 0.90, 0.10);
  return vec4(0.92, 0.97, 0.98, 0.0);
}

// The sun's light where it reaches p, through whatever glass is in its way, barred by the iron.
vec3 gSun(vec3 p) {
  float open = gMouth(p, sunWay, 0.01);
  if (open <= 0.0) return vec3(0.0);
  GHit h = gTrace(p, sunWay);
  if (h.on == 5 || h.on == 0) return vec3(0.0);
  float soft = 0.008 + 0.007 * h.t;
  vec4 pane = gPane(h.on, h.q, h.bay);
  return open * pane.rgb * (1.0 - 0.4 * pane.a) * smoothstep(-soft, soft, gIron(h.on, h.q));
}

// Space without its detail: the rift, and the world as a warm round light, for what throws it back.
vec3 gFar(vec3 o, vec3 d, float blur) {
  vec3 c = textureLod(rift, gSpotOf(gStill(d)), 1.5 + blur * 5.0).rgb;
  vec3 to = G_WORLD - o;
  float along = dot(to, d);
  if (along > 0.0) {
    vec3 miss = (d * along - to) / G_ROUND;
    float m = length(miss);
    float edge = smoothstep(1.03 + blur * 0.4, 0.97 - blur * 0.5, m);
    vec3 n = miss - d * sqrt(max(1.0 - m * m, 0.0));
    c = mix(c, vec3(1.0, 0.50, 0.21) * (0.04 + 0.85 * max(dot(n, sunWay), 0.0)), edge);
    c += vec3(1.0, 0.4, 0.15) * 0.12 * exp(-max(m - 1.0, 0.0) * 9.0) * (1.0 - edge);
  }
  c += vec3(1.0, 0.88, 0.70) * pow(max(dot(d, sunWay), 0.0), mix(2400.0, 60.0, blur)) * mix(12.0, 1.2, blur);
  return c;
}

// The lamps: two gasoliers down the middle, a globe on each column, the light under the fountain.
const vec3 G_FLAME = vec3(1.0, 0.60, 0.27);
vec3 gLamp(int i, vec3 p, out vec3 tint) {
  tint = G_FLAME * burn;
  if (i < 2) { tint *= 1.5; return vec3(0.0, ${n1(LAMPS.hung[0][1])}, i == 0 ? ${n1(LAMPS.hung[0][2])} : ${n1(LAMPS.hung[1][2])}); }
  if (i < 6) {
    float k = floor((-2.0 - p.z) / 3.0) + float((i - 2) / 2);
    tint *= step(0.5, k) * step(k, 4.5) * 0.62;
    return vec3((i & 1) == 0 ? -${n1(LAMPS.side[0])} : ${n1(LAMPS.side[0])}, ${n1(LAMPS.side[1])}, -2.0 - 3.0 * k);
  }
  tint = vec3(0.42, 0.95, 0.86) * 1.1;
  return ${v3(LAMPS.jet)};
}

// The room as seen from p along d: its floor, its lit iron and the space between it, its lamps.
// "blur" runs from 0, a clean pane, to 1.
vec3 gAround(vec3 p, vec3 d, float blur) {
  vec3 within = vec3(0.045, 0.026, 0.013) * (1.0 + smoothstep(-0.2, 0.9, d.y)) + vec3(0.30, 0.13, 0.04) * exp(-abs(p.z + 1.5) * 2.0) * smoothstep(0.5, 0.95, abs(d.x));
  float open = gMouth(p, d, 0.15 + 1.2 * blur);
  if (open <= 0.0) return within;
  GHit h = gTrace(p, d);
  float soft = 0.004 + blur * (0.05 + 0.10 * h.t) + 0.0012 * h.t;
  vec3 warm = G_FLAME * burn * (0.10 + 0.30 * exp(-abs(h.p.y - 2.5) * 1.1));
  vec3 iron = vec3(0.30, 0.17, 0.075) * (warm + vec3(1.0, 0.45, 0.18) * 0.35 * step(h.p.x, 0.0) + 0.05);
  vec3 c;
  if (h.on == 0) {
    float mid = smoothstep(1.37 + soft, 1.33 - soft, abs(h.p.x));
    c = mix(vec3(0.20, 0.13, 0.09), vec3(0.05, 0.08, 0.10), mid) * (warm * 2.2 + vec3(1.0, 0.45, 0.18) * 0.10) + gSun(h.p) * vec3(0.7, 0.62, 0.52) * (1.0 - 0.7 * mid);
  } else if (h.on == 5) {
    // The round lights in it, where they are.
    float row = clamp(floor((h.p.y - 1.0) / 0.55 + 0.5), 0.0, 3.0);
    vec2 off = vec2(abs(h.p.x) - (h.p.z > -5.0 ? 1.62 + 0.36 * mod(row, 2.0) : 2.02), h.p.y - 1.0 - 0.55 * row);
    c = iron + vec3(1.0, 0.50, 0.16) * 0.45 * smoothstep(0.13 + soft, 0.12 - soft, length(off)) / (1.0 + 60.0 * soft * soft);
  } else {
    float k = smoothstep(soft, -soft, gIron(h.on, h.q));
    c = mix(gFar(p, d, blur) * mix(vec3(1.0), gPane(h.on, h.q, h.bay).rgb, 0.8), iron * (0.8 + 0.5 * smoothstep(-0.05, 0.0, gIron(h.on, h.q))), k);
  }
#ifndef G_PLAIN
  for (int i = 0; i < most; i++) {
    float k = float((i - 2) / 2 + 1);
    vec3 at = i < 2 ? vec3(0.0, ${n1(LAMPS.hung[0][1])}, i == 0 ? ${n1(LAMPS.hung[0][2])} : ${n1(LAMPS.hung[1][2])}) : vec3((i & 1) == 0 ? -${n1(LAMPS.side[0])} : ${n1(LAMPS.side[0])}, ${n1(LAMPS.side[1])}, -2.0 - 3.0 * k);
    vec3 to = at - p;
    float along = dot(to, d);
    if (along < 0.0 || along > h.t + 0.3) continue;
    float m = length(to - d * along);
    float w = (i < 2 ? 0.20 : 0.075) + blur * (0.05 + 0.45 * along);
    float full = i < 2 ? 0.20 : 0.075;
    c += G_FLAME * burn * (i < 2 ? 1.6 : 2.4) * exp(-m * m / (w * w)) * (full * full) / (w * w) * mix(1.0, 2.2, blur);
  }
#endif
  return mix(within, c, open);
}

// The light on a surface at p facing n, seen from the way e: "body" its colour, "sheen" how much it
// throws back looked at squarely, "shut" how deep in a hollow it lies.
// "back" is given what share of the room it throws back, for the reflection laid on after.
vec3 gGlow(vec3 p, vec3 n, vec3 e, vec3 body, vec3 sheen, float rough, float shut, out vec3 back) {
  float sharp = clamp(1.0 - rough, 0.0, 1.0);
  float power = exp2(2.0 + 8.0 * sharp);
  float strong = 0.05 + 1.9 * sharp * sharp;
  float open = 1.0 - 0.8 * clamp(shut, 0.0, 1.0);
  // The foot of the walls, the corners of the arches, are never quite reached.
  float edge = p.z > -17.0 ? min(2.5 - abs(p.x), 9.0) : 2.5 - length(vec2(p.x, p.z + 20.0));
  open *= 1.0 - 0.55 * exp(-max(edge, 0.0) / 0.16) * exp(-p.y / 0.5);
  vec3 toWorld = normalize(G_WORLD - p);
  float facing = 0.5 + 0.5 * dot(n, toWorld);
  vec3 got = body * (vec3(0.030, 0.034, 0.072) + vec3(1.0, 0.43, 0.17) * 0.34 * facing * facing * smoothstep(-0.2, 1.4, p.y + 0.4 * step(0.5, n.y)) + vec3(0.32, 0.16, 0.55) * 0.09 * max(0.4 - 0.6 * n.x, 0.0) + vec3(0.20, 0.12, 0.07) * 0.16 * max(-n.y, 0.0)) * open;
  float day = dot(n, sunWay);
  if (day > 0.0) {
    vec3 beam = gSun(p + n * 0.012) * vec3(1.0, 0.90, 0.74) * 5.0;
    got += beam * open * (body * day + sheen * pow(max(dot(n, normalize(sunWay + e)), 0.0), power) * strong);
  }
  for (int i = 0; i < most - 3; i++) {
    if (i == 6 && p.z > -15.0) break;
    vec3 tint;
    vec3 way = gLamp(i, p, tint) - p;
    float d2 = dot(way, way);
    if (d2 > 60.0) continue;
    way /= sqrt(max(d2, 1e-4));
    float on = max(dot(n, way), 0.0);
    float wrap = max((dot(n, way) + 0.3) / 1.3, 0.0);
    got += tint * open / (1.0 + d2 * (i < 2 ? 0.9 : 2.0)) * (body * mix(wrap, on, 0.7) + sheen * pow(max(dot(n, normalize(way + e)), 0.0), power) * strong * step(0.0, dot(n, way)));
  }
  // Amber from the round lights in the bronze at either end.
  float lit = exp(-abs(p.z + 2.0) / 0.9) * max(-n.z * 0.7 + 0.3, 0.0) + exp(-abs(p.z + 17.0) / 0.9) * max(n.z * 0.7 + 0.3, 0.0) * step(-17.0, p.z);
  got += body * vec3(1.0, 0.55, 0.2) * 0.35 * lit * open;
  // The water's light, playing on what is near it.
  if (p.z < -16.5) {
    vec3 off = p - vec3(0.0, 0.4, -20.0);
    float net = 1.0 - abs(gNoise(vec3(p.xz * 4.0 + p.y * 2.5, time * 0.7)) * 2.0 - 1.0);
    net *= 1.0 - abs(gNoise(vec3(p.zx * 5.0 - p.y * 3.0, time * 0.9 + 7.0)) * 2.0 - 1.0);
    got += (body + sheen * 0.3) * vec3(0.35, 1.0, 0.86) * 1.6 * net * net * net * exp(-dot(off, off) / 14.0) * max(0.2 - dot(n, normalize(off)), 0.0) * open;
  }
  float graze = pow(1.0 - max(dot(n, e), 0.0), 5.0);
  back = (sheen + (1.0 - sheen) * graze * sharp * sharp) * open;
  return got;
}
vec3 gLit(vec3 p, vec3 n, vec3 e, vec3 body, vec3 sheen, float rough, float shut) {
  vec3 back;
  vec3 got = gGlow(p, n, e, body, sheen, rough, shut, back);
#ifdef G_PLAIN
  return got + back * gFar(p, reflect(-e, n), 0.8);
#else
  vec3 there = gAround(p + n * 0.01, reflect(-e, n), clamp(rough * 1.1, 0.0, 1.0));
  // Metal keeps its darks: what is dim in it falls away, what is bright flares.
  float metal = smoothstep(0.1, 0.5, max(sheen.r, sheen.g));
  there *= mix(1.0, 0.22 + 1.55 * smoothstep(0.04, 0.62, dot(there, vec3(0.4, 0.4, 0.2))), metal);
  return got + back * there;
#endif
}
`;

// What lies beyond the glass, seen from o along d.
const SPACE = `
uniform sampler2D face;
uniform sampler2D cover;
vec4 gFour(vec3 p) {
  vec4 q = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
// Stars, one to a cell of a cube round the eye: most faint, a few bright and coloured.
vec3 gStars(vec3 d, float n, float some) {
  vec3 a = abs(d);
  vec3 c = a.x > a.y && a.x > a.z ? vec3(d.yz / a.x, d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? vec3(d.xz / a.y, d.y > 0.0 ? 3.0 : 4.0) : vec3(d.xy / a.z, d.z > 0.0 ? 5.0 : 6.0);
  vec2 g = c.xy * n;
  vec4 h = gFour(vec3(floor(g), c.z * 71.0 + n));
  if (h.z > some) return vec3(0.0);
  float r = length(fract(g) - 0.25 - 0.5 * h.xy) / n;
  float big = pow(h.w, 14.0);
  float wide = 0.0006 + 0.0009 * big;
  float light = exp(-r * r / (wide * wide)) * (0.03 + 0.4 * h.w * h.w * h.w + 5.0 * big) + 0.10 * big * exp(-r / 0.005);
  light *= 0.82 + 0.18 * sin(time * (1.0 + 3.0 * h.x) + h.y * 40.0);
  return light * mix(vec3(1.0, 0.72, 0.45), vec3(0.62, 0.78, 1.0), smoothstep(0.2, 0.8, fract(h.w * 57.0)));
}
float gBall(vec3 o, vec3 d, vec3 c, float r) {
  vec3 q = o - c;
  float b = dot(q, d);
  float h = b * b - dot(q, q) + r * r;
  return h < 0.0 ? -1.0 : -b - sqrt(h);
}
// How thick the rings are at a distance from the world's middle, in its own radii.
float gRings(float k) {
  if (k < 1.32 || k > 2.3) return 0.0;
  float grooves = 0.5 * gNoise(vec3(k * 22.0, 3.5, 0.5)) + 0.3 * gNoise(vec3(k * 75.0, 8.5, 2.5)) + 0.2 * gNoise(vec3(k * 260.0, 1.5, 6.5));
  float gap = smoothstep(0.0, 0.012, abs(k - 1.93) - 0.022) * smoothstep(0.0, 0.01, abs(k - 1.52) - 0.008);
  return gap * smoothstep(1.32, 1.45, k) * smoothstep(2.3, 2.24, k) * clamp(0.06 + 1.5 * (grooves - 0.22), 0.04, 0.92);
}
vec3 gWorldFace(vec3 at, vec3 n, vec3 d) {
  vec3 side = G_SIDE;
  vec3 fore = cross(side, G_AXIS);
  vec3 own = vec3(dot(n, side), dot(n, G_AXIS), dot(n, fore));
  float spin = time * 0.004;
  mat2 turn = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
  mat2 drift = mat2(cos(spin * 1.5), sin(spin * 1.5), -sin(spin * 1.5), cos(spin * 1.5));
  vec3 g = own;
  g.xz = turn * own.xz;
  vec3 w = own;
  w.xz = drift * own.xz;
  vec4 land = textureLod(face, gSpotOf(g), 0.0);
  vec3 ground = land.rgb * land.rgb * (0.82 + 0.36 * gNoise(g * 190.0));
  float sea = land.a;
  float high = textureLod(cover, gSpotOf(w), 0.0).r * (0.86 + 0.28 * gNoise(w * 150.0));
  // The cloud's own shade on the ground beside it, and on itself.
  vec3 sunOwn = vec3(dot(sunWay, side), dot(sunWay, G_AXIS), dot(sunWay, fore));
  vec3 lean = w + (sunOwn - own * dot(sunOwn, own)) * 0.012;
  float beside = textureLod(cover, gSpotOf(normalize(lean)), 0.0).r;
  float up = dot(n, sunWay);
  float day = smoothstep(-0.06, 0.45, up) * (0.25 + 0.75 * max(up, 0.0));
  float s = -dot(at - G_WORLD, G_AXIS) / dot(sunWay, G_AXIS);
  if (s > 0.0) day *= 1.0 - 0.72 * gRings(length(at + sunWay * s - G_WORLD) / G_ROUND);
  vec3 toMoon = G_MOON - at;
  float past = dot(toMoon, sunWay);
  if (past > 0.0) day *= smoothstep(${n1(GREAT.moon.r * 0.8)}, ${n1(GREAT.moon.r * 1.15)}, length(toMoon - sunWay * past));
  ground *= 1.0 - 0.55 * beside * (1.0 - high);
  vec3 cloud = vec3(1.0, 0.90, 0.78) * (0.74 + 0.55 * clamp(high - beside + 0.3, 0.0, 1.0));
  vec3 seen = mix(ground, cloud, high * 0.9) * day * mix(vec3(1.5, 0.62, 0.35), vec3(1.0), smoothstep(0.0, 0.4, up));
  seen += vec3(1.0, 0.66, 0.34) * sea * (1.0 - high) * pow(max(dot(n, normalize(sunWay - d)), 0.0), 60.0) * 0.9 * step(0.0, up);
  float town = smoothstep(0.62, 0.92, gNoise(g * 9.0)) * (pow(gNoise(g * 90.0), 5.0) * 0.30 + 0.06 * smoothstep(0.5, 0.9, gNoise(g * 60.0))) * (1.0 - sea);
  seen += vec3(1.0, 0.62, 0.22) * town * smoothstep(0.06, -0.12, up) * (1.0 - high * 0.8);
  float rim = pow(1.0 - max(dot(n, -d), 0.0), 3.5);
  return seen + mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.70, 0.46), smoothstep(-0.1, 0.5, up)) * rim * smoothstep(-0.28, 0.35, up);
}
vec3 gSpace(vec3 o, vec3 d) {
  vec3 far = gStill(d);
  vec4 rifted = textureLod(rift, gSpotOf(far), 0.0);
  vec3 seen = rifted.rgb;
  vec3 dots = gStars(far, 24.0, 0.2) + gStars(far, 70.0, 0.2) * 0.6;
#ifndef G_PLAIN
  dots += gStars(far, 150.0, 0.45) * 0.4;
#endif
  seen += dots * (1.0 - 0.75 * rifted.a);
  float toSun = max(dot(d, sunWay), 0.0);
  seen += vec3(1.0, 0.86, 0.66) * (smoothstep(0.99965, 0.9999, toSun) * 30.0 + pow(toSun, 1500.0) * 1.6 + pow(toSun, 90.0) * 0.12);
  float w = gBall(o, d, G_WORLD, G_ROUND);
  // The moon, one face always to its world, and dark in its shadow. It may cross the world's face.
  float m = gBall(o, d, G_MOON, ${n1(GREAT.moon.r)});
  vec3 lune = vec3(0.0);
  if (m > 0.0) {
    vec3 n = (o + d * m - G_MOON) / ${n1(GREAT.moon.r)};
    vec3 face = normalize(G_WORLD - G_MOON);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), face));
    vec3 k = vec3(dot(n, side), dot(n, cross(face, side)), dot(n, face));
    float pits = gCloud(k * 3.0, 4) * 0.6 + 0.4 * gNoise(k * 11.0);
    vec3 lean = normalize(n + 0.35 * (vec3(gNoise(k * 9.0 + 3.0), gNoise(k * 9.0 + 13.0), gNoise(k * 9.0 + 23.0)) - 0.5));
    float lit = gBall(o + d * m, sunWay, G_WORLD, G_ROUND * 0.995) > 0.0 ? 0.03 : 1.0;
    lune = mix(vec3(0.16, 0.13, 0.13), vec3(0.78, 0.70, 0.62), pits) * max(dot(lean, sunWay), 0.0) * 1.5 * lit + vec3(0.02, 0.008, 0.012);
    seen = lune;
  }
  vec3 toward = G_WORLD - o;
  float along = dot(toward, d);
  if (w > 0.0) {
    vec3 at = o + d * w;
    seen = gWorldFace(at, (at - G_WORLD) / G_ROUND, d);
  } else if (along > 0.0) {
    vec3 nearest = o + d * along - G_WORLD;
    float miss = length(nearest);
    float air = exp(-(miss - G_ROUND) / 0.55) + 0.25 * exp(-(miss - G_ROUND) / 2.2);
    seen += vec3(1.0, 0.40, 0.16) * air * smoothstep(-0.35, 0.5, dot(nearest / miss, sunWay)) * 0.8;
  }
  float r = dot(G_WORLD - o, G_AXIS) / dot(d, G_AXIS);
  if (r > 0.0 && (w < 0.0 || r < w)) {
    vec3 at = o + d * r;
    float k = length(at - G_WORLD) / G_ROUND;
    float thick = gRings(k);
    if (thick > 0.0) {
      float dark = gBall(at, sunWay, G_WORLD, G_ROUND * 0.995) > 0.0 ? 0.03 : 1.0;
      vec3 ice = mix(vec3(0.50, 0.25, 0.13), vec3(0.95, 0.72, 0.50), gNoise(vec3(k * 14.0, 1.5, 4.5)));
      if (!(m > 0.0 && m < r)) seen = mix(seen, ice * (0.46 * dark + 0.012) * (0.78 + 0.44 * gNoise(at * 2.6)), clamp(thick, 0.0, 0.93));
    }
  }
  if (m > 0.0 && (w < 0.0 || m < w) && (r < 0.0 || m < r)) seen = lune;
#ifndef G_PLAIN
  // Something small and blue, tumbling by a long way off, its lamp winking.
  float go = time * 0.02;
  vec3 mark = vec3(-15.0 + 2.5 * sin(go * 1.7), 2.6 + 1.1 * sin(go * 2.3 + 1.0), -11.0 - 8.0 * sin(go));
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
      float light = 0.35 + 2.2 * max(dot(spin * n, sunWay), 0.0) + 0.6 * max(dot(spin * n, normalize(G_WORLD - mark)), 0.0);
      vec3 box = vec3(0.012, 0.045, 0.20) * light;
      if (abs(n.y) < 0.5) {
        vec2 c = vec2(abs(f.x), f.y);
        float door = step(0.04, c.x) * step(c.x, 0.47);
        float row = fract((f.y + 1.1) / 0.5);
        box *= 1.0 - 0.45 * door * step(0.1, row) * step(row, 0.9);
        vec2 pane = abs(vec2(c.x - 0.255, f.y - 0.62)) - vec2(0.15, 0.17);
        if (max(pane.x, pane.y) < 0.0) box = vec3(1.0, 0.80, 0.48) * 1.5;
        if (f.y > 0.95 && f.y < 1.1 && c.x < 0.5) box = vec3(0.01) + vec3(0.8) * step(0.62, gNoise(vec3(f.x * 46.0, 2.5, 0.5))) * step(abs(f.y - 1.025), 0.035);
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
// The rest of the way itself, seen from a window of it: the pavilion's dome from the passage, the
// passage's side and vault from the pavilion, sunlit iron with the lamps' warmth behind its panes.
vec3 gOutside(vec3 p, vec3 d, vec3 seen) {
  float t = 1e4;
  vec2 q;
  int on = 0;
  vec3 n;
  if (p.z > -17.2) {
    vec3 c = p - vec3(0.0, 0.0, -20.0);
    float A = max(dot(d.xz, d.xz), 1e-6);
    float B = dot(c.xz, d.xz);
    float D = B * B - A * (dot(c.xz, c.xz) - 6.35);
    if (D > 0.0) {
      float s = (-B - sqrt(D)) / A;
      float y = p.y + d.y * s;
      if (s > 0.02 && y < 4.2 && y > -0.3) { t = s; on = 3; }
    }
    c.y -= 4.2;
    B = dot(c, d);
    D = B * B - dot(c, c) + 6.35;
    if (D > 0.0) {
      float s = -B - sqrt(D);
      if (s > 0.02 && s < t && c.y + d.y * s > 0.0) { t = s; on = 4; }
    }
    if (on == 0) return seen;
    vec3 h = p + d * t;
    float turn = atan(h.x, h.z + 20.0);
    float in9 = mod(turn, ${n1(ROUND.step)}) - ${n1(ROUND.step / 2)};
    q = on == 3 ? vec2(in9 * 2.5, h.y) : vec2(in9, asin(clamp((h.y - 4.2) / 2.5, 0.0, 1.0)));
    n = normalize(on == 3 ? vec3(h.x, 0.0, h.z + 20.0) : h - vec3(0.0, 4.2, -20.0));
  } else {
    if (d.z < 0.02) return seen;
    float dx = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    float s = ((p.x > 0.0 ? 2.52 : -2.52) - p.x) / dx;
    vec3 h = p + d * s;
    if (s > 0.02 && h.z > -17.0 && h.z < -2.0 && h.y < 3.0 && h.y > -0.3) { t = s; on = 1; n = vec3(sign(h.x), 0.0, 0.0); }
    vec2 a = vec2(p.x, p.y - 3.0);
    float A = max(dot(d.xy, d.xy), 1e-6);
    float B = dot(a, d.xy);
    float D = B * B - A * (dot(a, a) - 6.35);
    if (D > 0.0) {
      s = (-B - sqrt(D)) / A;
      h = p + d * s;
      if (s > 0.02 && s < t && h.z > -17.0 && h.z < -2.0 && h.y > 3.0) { t = s; on = 2; n = normalize(vec3(h.x, h.y - 3.0, 0.0)); }
    }
    if (on == 0) return seen;
    h = p + d * t;
    q = vec2(mod(-2.0 - h.z, 3.0) - 1.5, on == 2 ? atan(h.y - 3.0, abs(h.x)) : h.y);
  }
  float iron = smoothstep(0.012, -0.004, gIron(on, q));
  vec3 cast3 = vec3(0.16, 0.10, 0.055) * (0.12 + 2.0 * max(dot(n, sunWay), 0.0) + 0.5 * max(dot(n, normalize(G_WORLD - p)), 0.0));
  vec3 lamp = vec3(1.0, 0.60, 0.27) * burn * (0.05 + 0.10 * exp(-abs(q.y - 2.4))) * gPane(on, q, 1.0).rgb + 0.35 * gFar(p, reflect(d, n), 0.1);
  return mix(lamp, cast3, iron);
}
`;

const SEEN_FROM = 'varying vec3 vAt; varying vec3 vOut; varying vec3 vEye; varying vec2 vUvG; uniform mat4 toRoom; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = (toRoom * at).xyz; vOut = mat3(toRoom) * mat3(modelMatrix) * normal; vUvG = uv; vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * at; }';
const VARYINGS = 'varying vec3 vAt;\nvarying vec3 vOut;\nvarying vec3 vEye;\nvarying vec2 vUvG;\n';

// The light of the way, for one room: lit(material) gives a surface of a MeshStandardMaterial's
// colour, roughness, metal and maps lit by it, seen(...) one drawn wholly by its own few lines;
// "ready" makes all of a room ready to be drawn, a little a frame, and "move" is run by idle.
export function glasslight(ctx) {
  const shared = {
    grain: { value: grain() }, time: { value: 0 }, burn: { value: 1 }, most: { value: 10 }, sunWay: { value: new THREE.Vector3(-0.78, 0.5, -0.37).normalize() },
    rift: { value: null }, face: { value: null }, cover: { value: null }, toRoom: { value: ctx.toRoom },
    G_WORLD: { value: new THREE.Vector3() }, G_MOON: { value: new THREE.Vector3() }, G_AXIS: { value: new THREE.Vector3(0, 1, 0) }, G_SIDE: { value: new THREE.Vector3(1, 0, 0) }, G_SKY: { value: 0 },
  };
  const draw = pictures(shared, ctx.plain);
  const defines = ctx.plain ? { G_PLAIN: 1 } : {};
  const seen = (main, { uniforms = {}, space = false, more = {}, head = '', set = {} } = {}) => new THREE.ShaderMaterial({
    defines: { ...defines, ...set },
    uniforms: { ...shared, ...uniforms },
    vertexShader: SEEN_FROM,
    fragmentShader: LIGHT + (space ? SPACE : '') + VARYINGS + head + 'void main() {\n' + main + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    ...more,
  });
  return {
    shared,
    seen,
    // "wear" is what age has done to it: lines that may change tone, rough, metal, n and shut (how
    // deep in a hollow it lies), given "hollow", which the shapes carry in their uv.
    lit(from, { own = '', wear = '', uniforms = {} } = {}) {
      const map = from.map ?? null;
      const tile = map ? map.repeat : new THREE.Vector2(1, 1);
      return seen(`
  vec3 tone = tint;
  vec3 n = normalize(vOut) * (gl_FrontFacing ? 1.0 : -1.0);
  float rough = roughness;
  float metal = metalness;
  float shut = 0.0;
  float hollow = vUvG.x;
  vec3 vInWay = vAt;
#ifdef G_MAPPED
  hollow = 0.0;
  vec2 at = vUvG * tile;
  tone *= texture2D(map, at).rgb;
  #ifdef G_RAISED
    vec3 lean = texture2D(raised, at).xyz * 2.0 - 1.0;
    vec3 px = dFdx(vAt);
    vec3 py = dFdy(vAt);
    vec2 ux = dFdx(at);
    vec2 uy = dFdy(at);
    vec3 a = cross(py, n);
    vec3 b = cross(n, px);
    vec3 T = a * ux.x + b * uy.x;
    vec3 B = a * ux.y + b * uy.y;
    float much = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    n = normalize(T * lean.x * much + B * lean.y * much + n * lean.z);
  #endif
#endif
${wear}
  // Where it turns away within a pixel its gloss is spread as wide as that, or it would glitter.
  vec3 nx = dFdx(n);
  vec3 ny = dFdy(n);
  float spread = min(dot(nx, nx) + dot(ny, ny), 0.35);
  rough = min(sqrt(rough * rough + 1.6 * spread), 1.0);
  vec3 e = normalize(vEye - vAt);
  n = normalize(n + e * min(4.0 * spread, 1.0));         // and it is lit by the way it faces on the whole
  gl_FragColor = vec4(gLit(vAt, n, e, tone * (1.0 - 0.93 * metal), mix(vec3(0.045), tone, metal), rough, shut), 1.0);
`, {
        head: 'uniform vec3 tint;\nuniform float roughness;\nuniform float metalness;\nuniform sampler2D map;\nuniform sampler2D raised;\nuniform vec2 tile;\n' + own,
        set: map ? { G_MAPPED: 1, ...(from.normalMap ? { G_RAISED: 1 } : {}) } : {},
        uniforms: { tint: { value: from.color }, roughness: { value: from.roughness }, metalness: { value: from.metalness }, map: { value: map }, raised: { value: from.normalMap ?? null }, tile: { value: tile }, ...uniforms },
        more: { side: from.side },
      });
    },
    // Nothing of a room on this ship is made ready before it is first looked at, and all this at
    // once would hold the page up. So from the first time anything near its door is drawn its programs are
    // made off the page's thread, then its pictures drawn and sent up, one a frame, and last its
    // parts first drawn, one a frame. Until those "holding" is true, and the room is not to be shown.
    ready(room) {
      const state = { holding: false };
      const spark = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
      spark.name = 'glass-way-spark';
      spark.frustumCulled = false;
      let list = null;
      let since = 0;
      spark.onBeforeRender = (renderer, scene, camera) => {
        if (renderer.getRenderTarget()) return;
        if (!since) {
          since = performance.now();
          state.holding = true;
          const go = () => {
            const textures = new Set();
            room.traverse((o) => { for (const u of Object.values(o.material?.uniforms ?? {})) if (u.value?.isTexture && !u.value.isRenderTargetTexture) textures.add(u.value); });
            const all = [];
            room.traverse((o) => { if (o.isMesh) all.push(o); });
            list = [
              ...[...textures].map((texture) => () => renderer.initTexture(texture)),
              ...draw.map((one) => () => one(renderer)),
              ...new Set(all.map((o) => o.material)),
              () => { for (const o of all) o.visible = false; state.holding = false; },
              ...all.map((o) => () => { o.visible = true; }),
            ].map((one) => (one.isMaterial ? () => renderer.properties.get(one).currentProgram?.getUniforms() : one));
          };
          renderer.compileAsync(room, camera, scene).then(go, go);
          return;
        }
        if (list?.length) list.shift()();
        else if (list) {
          spark.onBeforeRender = () => {};
          spark.visible = false;
        }
      };
      room.parent?.add(spark);
      return state;
    },
    // The way goes round its world and turns as it goes, slower: the world passes the windows one
    // way, the sun and the stars the other, and the bars of light go round the floor with the sun.
    move(t, drive) {
      const now = clock(t, drive);
      shared.time.value = now;
      shared.G_SKY.value = greatAt(now, { world: shared.G_WORLD.value, moon: shared.G_MOON.value, sun: shared.sunWay.value, axis: shared.G_AXIS.value, side: shared.G_SIDE.value });
      shared.burn.value = 0.97 + 0.03 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
    },
  };
}
