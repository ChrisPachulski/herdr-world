// What the finds are made of: one finish for every surface of every small thing, its light worked out as
// it is drawn, so a thing looks as good on a shelf in any room as held up before the eye; the
// glass, halos and motes that go with it; and shapes with real thickness and soft edges.
//
// No lamp of the ship is asked: a room's own rooms behind the sonic doors have none that reach. Each
// find carries a look (lookOf), filled each frame by finds.js: where the key light falls from and its
// tint, how light the room is, and how far the thing is on its way to the hand.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';

export const TAU = Math.PI * 2;
export const MM = 0.001;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (p) => p * p * (3 - 2 * p);
export const lerp = (a, b, k) => a + (b - a) * k;
// A number from 0 to 1 that is always the same for the same n.
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

///////////////
// The finish
///////////////

// What every material of one find shares.
export const lookOf = () => ({
  uStudio: { value: new THREE.Matrix3() },          // from the world to where the lights stand still
  uKey: { value: new THREE.Color(1, 0.82, 0.6) },   // the key light's tint and strength
  uAir: { value: new THREE.Color(0.5, 0.42, 0.34) },  // what comes from all round
  uHand: { value: 0 },                              // 0 lying in its room, 1 held before the eye
  uFront: { value: 0 },                             // 1 drawn before everything in the room
  uWide: { value: 0.1 },                            // how large it is, metres
  uSweep: { value: -9 },                            // a glint passing over it, from -1.5 to 1.5
  uTime: { value: 0 },
});

// Held up, a thing is drawn before whatever stands nearer than the hand: its depth is pressed into the
// front of the view, keeping its own order.
export const FRONT = 'gl_Position.z = mix(gl_Position.z, -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.04, uFront);';

const VERTEX = /* glsl */ `
uniform float uFront;
varying vec3 vNormalV;
varying vec3 vPosV;
varying vec3 vOwn;
varying vec2 vUvs;
#ifdef TINTED
attribute vec3 tint;
varying vec3 vTint;
#endif
void main() {
  vec4 own = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
  own = instanceMatrix * own;
  n = mat3(instanceMatrix) * n;
  #endif
  #ifdef TINTED
  vTint = tint;
  #endif
  vOwn = position;
  vUvs = uv;
  vec4 seen = modelViewMatrix * own;
  vPosV = seen.xyz;
  vNormalV = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * seen;
  ${FRONT}
}
`;

const FRAGMENT = /* glsl */ `
uniform mat3 uStudio;
uniform vec3 uKey;
uniform vec3 uAir;
uniform float uHand;
uniform float uSweep;
uniform float uWide;
uniform float uTime;
uniform vec3 uInk;
uniform float uRough;
uniform float uMetal;
uniform float uCoat;
uniform float uWorn;
uniform vec3 uDirt;
uniform vec3 uGlow;
uniform float uAlpha;
uniform float uOver;
uniform float uSoft;
varying vec3 vNormalV;
varying vec3 vPosV;
varying vec3 vOwn;
varying vec2 vUvs;
#ifdef TINTED
varying vec3 vTint;
#endif
#ifdef MAPPED
uniform sampler2D uMap;
#endif
#ifdef GLOWS
uniform sampler2D uGlowMap;
#endif
#ifdef RELIEF
uniform sampler2D uHeight;
uniform float uDeep;
#endif

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float grain(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.7 + 7.1) * 0.3 + noise3(p * 6.9 + 3.3) * 0.15; }

const vec3 KEY = vec3(-0.42, 0.58, 0.7);
// A lit window or lamp seen in direction d: a soft-edged oblong w by h about the direction at.
float pane(vec3 d, vec3 at, float w, float h, float blur) {
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), at));
  vec3 y = cross(at, x);
  float f = dot(d, at);
  vec2 q = vec2(dot(d, x), dot(d, y)) / max(f, 0.001);
  float inside = smoothstep(w + blur, w - blur, abs(q.x)) * smoothstep(h + blur, h - blur, abs(q.y));
  return f > 0.0 ? inside : 0.0;
}
// What a polished thing would see in direction d, blurred by roughness r: a dim warm room, dark at
// the height of its furniture, a tall window to the left, a lamp far off to the right and a pale ceiling.
vec3 around(vec3 d, float r) {
  float up = smoothstep(-0.7, 0.95, d.y);
  vec3 c = uAir * mix(0.1, 0.62, up);
  c *= mix(0.4, 1.75, smoothstep(-0.8, 0.85, dot(d, vec3(-0.62, 0.6, 0.3))));
  c *= 1.0 - 0.72 * (1.0 - r) * exp(-pow((d.y + 0.05) / 0.2, 2.0));
  float blur = 0.03 + r * 0.9;
  vec3 at = normalize(KEY);
  float bars = 1.0;
  if (r < 0.35) {
    vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), at));
    vec2 q = vec2(dot(d, x), dot(d, cross(at, x))) / max(dot(d, at), 0.001);
    bars = 1.0 - 0.75 * (1.0 - r / 0.35) * max(smoothstep(0.035, 0.015, abs(q.x)), smoothstep(0.035, 0.015, abs(q.y - 0.08)));
  }
  c += uKey * pane(d, at, 0.32, 0.5, blur) * bars * mix(4.6, 1.1, sqrt(r)) * mix(0.3, 1.0, uHand);   // full only in the hand: lying, it would burn a small thing white
  c += uKey * vec3(1.0, 0.72, 0.42) * pane(d, normalize(vec3(0.85, 0.16, 0.42)), 0.1, 0.34, blur * 0.8) * mix(1.9, 0.35, sqrt(r));
  c += uAir * vec3(0.7, 0.85, 1.15) * pane(d, normalize(vec3(0.3, 0.45, -0.85)), 0.6, 0.3, blur) * mix(1.6, 0.5, r);
  return c;
}

void main() {
  vec3 n = normalize(vNormalV);
  #ifdef DOUBLE_SIDED
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 v = normalize(-vPosV);
  float cavity = 0.0;
  #ifdef RELIEF
  {
    vec2 dx = dFdx(vUvs), dy = dFdy(vUvs);
    float h = texture2D(uHeight, vUvs).r;
    vec2 dh = vec2(texture2D(uHeight, vUvs + dx).r - h, texture2D(uHeight, vUvs + dy).r - h) * uDeep;
    vec3 sx = dFdx(vPosV), sy = dFdy(vPosV);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
    n = normalize(abs(det) * n - grad);
    cavity = h - texture2D(uHeight, vUvs, 3.0).r;
  }
  #endif
  vec3 ink = uInk;
  float alpha = uAlpha;
  #ifdef MAPPED
  vec4 drawn = texture2D(uMap, vUvs);
  ink *= drawn.rgb;
  alpha *= drawn.a;
  #ifdef CUT
  if (drawn.a < 0.5) discard;
  alpha = uAlpha;
  #endif
  #endif
  #ifdef TINTED
  ink *= vTint;
  #endif
  // Years of hands: a cloud of tarnish and grease, dirt lying in what is cut deep, what stands proud
  // rubbed bright.
  float cloud = grain(vOwn * 34.0) * 0.62 + grain(vOwn * 150.0) * 0.38;
  float fine = grain(vOwn * 620.0);
  float dirt = clamp(uWorn * (smoothstep(0.4, 0.86, cloud) * 0.5 - cavity * 2.6), 0.0, 0.92);
  ink = mix(ink, uDirt * (0.4 + 0.6 * ink), dirt);
  ink *= 1.0 + uWorn * (clamp(cavity, 0.0, 0.3) * 0.7 + (fine - 0.5) * 0.12);
  float rough = clamp(uRough + uWorn * ((cloud - 0.45) * 0.34 + (fine - 0.5) * 0.16) + dirt * 0.4, 0.04, 1.0);
  float metal = uMetal * (1.0 - dirt * 0.7);

  vec3 N = normalize(uStudio * (vec4(n, 0.0) * viewMatrix).xyz);
  vec3 V = normalize(uStudio * (vec4(v, 0.0) * viewMatrix).xyz);
  vec3 R = reflect(-V, N);
  float nv = clamp(dot(N, V), 0.0, 1.0);
  float shade = clamp(1.0 + cavity * 1.8, 0.35, 1.0);

  vec3 f0 = mix(vec3(0.04), ink, metal);
  vec3 f = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
  float lit = clamp((dot(N, normalize(KEY)) + uSoft) / (1.0 + uSoft), 0.0, 1.0);
  vec3 falls = uKey * lit * 1.15 + uAir * (0.42 + 0.4 * N.y) + uKey * vec3(1.0, 0.7, 0.4) * clamp(dot(N, vec3(0.85, 0.16, 0.42)), 0.0, 1.0) * 0.22;
  // Held up, the light falls in a pool a little up and to the left of the middle, and dims from there.
  float pool = mix(1.0, 1.28 - 1.5 * length(vPosV.xy / max(-vPosV.z, 0.01) - vec2(-0.07, 0.08)), uHand);
  pool = max(pool, 0.45);
  vec3 color = ink * (1.0 - metal) * (1.0 - f) * falls * shade * pool;
  vec3 seen = around(R, rough) * f * shade * mix(1.0, pool, 0.5) * mix(1.0 - 0.3 * metal, 1.0, uHand);
  // Lying, seen small, a polished thing must not burn out to a white spot.
  seen /= 1.0 + 0.55 * (1.0 - uHand) * max(seen.r, max(seen.g, seen.b));
  #ifdef GLASSY
  // Clear: only what its faces throw back, and its own faint tint.
  float edge = pow(1.0 - nv, 3.0);
  color = around(R, rough) * (0.05 + 0.95 * pow(1.0 - nv, 4.0)) + ink * falls * alpha * (0.35 + edge);
  alpha = clamp(alpha + edge * 0.35, 0.0, 1.0);
  seen = vec3(0.0);
  #endif
  color += seen;
  if (uCoat > 0.0) color = color * (1.0 - 0.12 * uCoat) + around(R, 0.05 + 0.12 * uWorn * cloud) * uCoat * (0.04 + 0.96 * pow(1.0 - nv, 5.0));
  // A cool light behind it, that draws its edges.
  color += vec3(0.62, 0.74, 1.0) * uHand * pow(1.0 - nv, 3.0) * smoothstep(0.0, 0.7, dot(N, normalize(vec3(0.75, 0.45, -0.5)))) * (0.25 + 0.75 * (1.0 - rough)) * 0.9;
  // The glint that gives it away, and the light it takes when it is pointed at.
  float gloss = 1.0 - rough;
  // It crosses in a narrow band, so that a flat thing is never lit white from end to end.
  float band = dot(R, normalize(vec3(0.8, 0.5, 0.3))) + clamp(dot(vOwn, vec3(0.8, 0.3, 0.5)) / uWide, -1.0, 1.0) * 1.1 - uSweep;
  color += (uKey + 0.25) * exp(-pow(band * 11.0, 2.0)) * (0.06 + 1.1 * gloss * gloss);
  color += uOver * (0.05 + 0.6 * pow(1.0 - nv, 2.0)) * vec3(1.0, 0.86, 0.6);
  vec3 burns = uGlow;
  #ifdef GLOWS
  burns *= texture2D(uGlowMap, vUvs).rgb;
  #endif
  color += burns;
  #ifdef GLASSY
  gl_FragColor = vec4(color, alpha);
  #else
  gl_FragColor = vec4(color * alpha, alpha);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const flatMap = (texture) => {
  if (texture) texture.colorSpace = THREE.NoColorSpace;
  return texture;
};

// A surface: its colour; rough 0 to 1; metal 0 to 1; coat, a clear varnish or glaze over it; worn, how
// long hands have had it; a drawn map; a height map standing or cut deep metres (light raised, dark
// sunk); glow, what it gives off, and glowMap, where; soft, how far the light goes round it (wax,
// skin, wool); alpha for what is seen through; cut, to cut a drawing out by its own alpha; tinted,
// for geometry that carries its own colours (tint below).
export function finish(look, o = {}) {
  const defines = {};
  if (o.map) defines.MAPPED = '';
  if (o.height) defines.RELIEF = '';
  if (o.glowMap) defines.GLOWS = '';
  if (o.tinted) defines.TINTED = '';
  if (o.cut) defines.CUT = '';
  if (o.glass) defines.GLASSY = '';
  const clear = !!o.glass || !!o.clear || (o.alpha ?? 1) < 1;
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find',
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines,
    side: o.side ?? THREE.FrontSide,
    transparent: clear,
    depthWrite: !clear,
    premultipliedAlpha: true,
    uniforms: {
      ...look,
      uInk: { value: new THREE.Color(o.ink ?? '#FFFFFF') },
      uRough: { value: o.rough ?? 0.5 },
      uMetal: { value: o.metal ?? 0 },
      uCoat: { value: o.coat ?? 0 },
      uWorn: { value: o.worn ?? 0.35 },
      uDirt: { value: new THREE.Color(o.dirt ?? '#1C140C') },
      uGlow: { value: new THREE.Color(o.glow ?? '#000000').multiplyScalar(o.bright ?? 1) },
      uAlpha: { value: o.alpha ?? 1 },
      uOver: { value: 0 },
      uSoft: { value: o.soft ?? 0.12 },
      uMap: { value: o.map ?? null },
      uGlowMap: { value: flatMap(o.glowMap ?? null) },
      uHeight: { value: flatMap(o.height ?? null) },
      uDeep: { value: o.deep ?? 0.0003 },
    },
  });
  if (o.side === THREE.DoubleSide) material.defines.DOUBLE_SIDED = '';
  return material;
}

// Set what a finish gives off.
export const burn = (material, color, bright = 1) => material.uniforms.uGlow.value.set(color).multiplyScalar(bright);

///////////////
// Light in the air
///////////////

// A soft round light facing whoever looks: halo.set(brightness, size).
export function halo(look, color = '#FFC860', size = 0.1) {
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find-halo',
    vertexShader: `uniform float uFront; uniform float uSize; varying vec2 vAt;
void main() { vAt = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; vec4 q = projectionMatrix * (p + vec4(0.0, 0.0, min(uSize * 0.55, -p.z * 0.8), 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; ${FRONT} }`,
    fragmentShader: `uniform vec3 uColor; uniform float uBright; varying vec2 vAt;
void main() { float r = length(vAt) * 2.0; float g = exp(-r * r * 5.0) * 0.75 + exp(-r * r * 60.0); g *= smoothstep(1.0, 0.7, r); gl_FragColor = vec4(uColor * uBright * g, 0.0);
#include <colorspace_fragment>
gl_FragColor.a = 0.0; }`,
    uniforms: { uFront: look.uFront, uColor: { value: new THREE.Color(color) }, uBright: { value: 0 }, uSize: { value: size } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.unpointed = true;
  mesh.set = (bright, wide = null, tint = null) => {
    mesh.visible = bright > 0.002;
    material.uniforms.uBright.value = bright;
    if (wide !== null) material.uniforms.uSize.value = wide;
    if (tint) material.uniforms.uColor.value.set(tint);
    return mesh;
  };
  return mesh;
}

// Motes of light that rise from a point, winding up; with to, a list of [x, y, z] they can gather
// into. motes.set({ bright, rise, gather, tint }): how bright, how far up they are carried (metres),
// and 0 to 1 how far they have gathered into the shape.
export function motes(look, { count = 90, color = '#FFD27A', size = 0.004, spread = 0.02, to = null } = {}) {
  const seed = new Float32Array(count * 4);
  const goal = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    for (let k = 0; k < 4; k += 1) seed[i * 4 + k] = hash(i * 4.7 + k * 13.1);
    const at = to?.[Math.floor((i / count) * to.length)] ?? [0, 0, 0];
    goal.set(at, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(goal, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const uniforms = { uFront: look.uFront, uTime: look.uTime, uColor: { value: new THREE.Color(color) }, uBright: { value: 0 }, uRise: { value: 0.1 }, uGather: { value: 0 }, uSize: { value: size }, uSpread: { value: spread }, uHigh: { value: 900 } };
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find-motes',
    vertexShader: `uniform float uFront, uTime, uRise, uGather, uSize, uSpread, uHigh; attribute vec4 seed; varying float vLife;
void main() {
  float life = fract(seed.x + uTime * (0.12 + 0.16 * seed.y));
  float a = seed.z * 6.2832 + life * (3.0 + 4.0 * seed.w) + uTime * 0.3;
  float r = uSpread * (0.25 + 0.75 * seed.w) * (0.4 + 1.5 * life);
  vec3 up = vec3(cos(a) * r, life * uRise, sin(a) * r);
  vec3 at = mix(up, position + 0.0012 * vec3(sin(uTime * 2.0 + seed.x * 40.0), cos(uTime * 1.7 + seed.y * 40.0), sin(uTime * 1.3 + seed.z * 40.0)), uGather);
  vLife = mix(smoothstep(0.0, 0.12, life) * (1.0 - life), 0.75 + 0.25 * sin(uTime * 3.0 + seed.x * 50.0), uGather);
  vec4 p = modelViewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * p;
  ${FRONT}
  gl_PointSize = clamp(uSize * (0.5 + seed.w) * uHigh * projectionMatrix[1][1] / max(0.05, -p.z) * 0.5, 1.0, 64.0);
}`,
    fragmentShader: `uniform vec3 uColor; uniform float uBright; varying float vLife;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float g = exp(-r * r * 4.0) * smoothstep(1.0, 0.7, r); gl_FragColor = vec4((uColor + 0.25 * g) * g * vLife * uBright, 0.0);
#include <colorspace_fragment>
gl_FragColor.a = 0.0; }`,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.userData.unpointed = true;
  points.onBeforeRender = (renderer) => { uniforms.uHigh.value = renderer.domElement?.height ?? 900; };
  points.set = ({ bright, rise, gather, tint, spread: wide } = {}) => {
    if (bright !== undefined) { uniforms.uBright.value = bright; points.visible = bright > 0.002; }
    if (rise !== undefined) uniforms.uRise.value = rise;
    if (gather !== undefined) uniforms.uGather.value = gather;
    if (wide !== undefined) uniforms.uSpread.value = wide;
    if (tint) uniforms.uColor.value.set(tint);
    return points;
  };
  // Another shape to gather into.
  points.shape = (list) => {
    for (let i = 0; i < count; i += 1) goal.set(list[Math.floor((i / count) * list.length)], i * 3);
    geometry.attributes.position.needsUpdate = true;
  };
  return points;
}

///////////////
// Shapes
///////////////

const geometryOf = (position, normal, uv, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (!normal) g.computeVertexNormals();
  return g;
};

// Turned on a lathe about +y: rows of [radius, height, hard]. The profile is smooth where it runs on
// and keeps a crisp edge at a row marked hard. wave(angle, row) scales the radius, for milling and
// lobes. The uv is the plan seen from above (0.5 at the axis, the widest row at the rim), or with
// flat: false round and along.
export function turned(rows, { sides = 48, wave = null, flat = true } = {}) {
  const position = [], normal = [], uv = [], index = [];
  const far = Math.max(...rows.map(([r]) => r));
  let long = 0;
  const run = [0];
  for (let i = 1; i < rows.length; i += 1) run.push(long += Math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]));
  const slope = (i) => {
    const [a, b] = [rows[i], rows[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  const slopes = rows.slice(1).map((_, i) => slope(i));
  const ring = (i, n) => {
    const from = position.length / 3;
    const l = Math.hypot(...n) || 1;
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const r = rows[i][0] * (wave ? wave(a, i) : 1);
      position.push(r * s, rows[i][1], r * c);
      normal.push((n[0] / l) * s, n[1] / l, (n[0] / l) * c);
      if (flat) uv.push(0.5 + (r * s) / (2 * far), 0.5 - (r * c) / (2 * far));
      else uv.push(j / sides, run[i] / (long || 1));
    }
    return from;
  };
  const sum = (a, b) => [a[0] + b[0], a[1] + b[1]];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const before = i > 0 && !rows[i][2] ? sum(slopes[i - 1], slopes[i]) : slopes[i];
    const after = i < rows.length - 2 && !rows[i + 1][2] ? sum(slopes[i], slopes[i + 1]) : slopes[i];
    const a = ring(i, before);
    const b = ring(i + 1, after);
    for (let j = 0; j < sides; j += 1) {
      if (rows[i][0] > 1e-7) index.push(a + j, a + j + 1, b + j);
      if (rows[i + 1][0] > 1e-7) index.push(a + j + 1, b + j + 1, b + j);
    }
  }
  const g = geometryOf(position, normal, uv, index);
  if (wave) g.computeVertexNormals();
  return g;
}

// A slab w across, h up and d thick with round corners and soft edges, standing on nothing: its middle at
// the origin, its face toward +z, its uv 0 to 1 over the face.
export function slab(w, h, d, { round = Math.min(w, h) * 0.08, edge = Math.min(d * 0.35, round), steps = 5 } = {}) {
  const shape = new THREE.Shape();
  const [a, b, r] = [w / 2 - edge, h / 2 - edge, Math.max(1e-6, round - edge)];
  shape.moveTo(-a + r, -b).lineTo(a - r, -b).absarc(a - r, -b + r, r, -Math.PI / 2, 0).lineTo(a, b - r).absarc(a - r, b - r, r, 0, Math.PI / 2).lineTo(-a + r, b).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI).lineTo(-a, -b + r).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-6, d - 2 * edge), bevelEnabled: edge > 0, bevelSize: edge, bevelThickness: edge, bevelSegments: 3, curveSegments: steps });
  g.translate(0, 0, -(d / 2 - edge));
  const at = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < at.count; i += 1) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  return g;
}

// A sheet w by h of n by m quads, bent by at(u, v) => [x, y, z], u and v from 0 to 1.
export function sheet(at, n = 24, m = 24) {
  const position = [], uv = [], index = [];
  for (let j = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1) {
    position.push(...at(i / n, j / m));
    uv.push(i / n, j / m);
  }
  for (let j = 0; j < m; j += 1) for (let i = 0; i < n; i += 1) {
    const a = j * (n + 1) + i;
    index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
  }
  return geometryOf(position, null, uv, index);
}
// Bend one again.
export function bend(geometry, at, n, m) {
  const p = geometry.attributes.position;
  for (let j = 0, k = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1, k += 1) p.setXYZ(k, ...at(i / n, j / m));
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

// A tube along points, its radius r a number or r(u) from 0 to 1, squashed by flat across its
// side, its ends rounded shut.
export function rope(points, r, { segs = 40, sides = 12, flat = 1, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const frames = curve.computeFrenetFrames(segs, closed);
  const at = typeof r === 'function' ? r : () => r;
  const position = [], uv = [], index = [];
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, c);
    const k = at(u);
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const [x, y] = [Math.cos(a) * k, Math.sin(a) * k * flat];
      const [n, b] = [frames.normals[i], frames.binormals[i]];
      position.push(c.x + n.x * x + b.x * y, c.y + n.y * x + b.y * y, c.z + n.z * x + b.z * y);
      uv.push(j / sides, u);
    }
  }
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) {
    const a = i * (sides + 1) + j;
    index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
  }
  if (!closed) for (const [ring, way] of [[0, 1], [segs, -1]]) {
    curve.getPointAt(ring / segs, c);
    const middle = position.length / 3;
    position.push(c.x, c.y, c.z);
    uv.push(0.5, ring / segs);
    for (let j = 0; j < sides; j += 1) {
      const a = ring * (sides + 1) + j;
      if (way > 0) index.push(middle, a + 1, a);
      else index.push(middle, a, a + 1);
    }
  }
  return geometryOf(position, null, uv, index);
}

// Give a geometry one colour of its own, so that parts of many colours can be joined (finish tinted).
export function tint(geometry, color) {
  const c = new THREE.Color(color);
  const n = geometry.attributes.position.count;
  const own = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) own.set([c.r, c.g, c.b], i * 3);
  geometry.setAttribute('tint', new THREE.BufferAttribute(own, 3));
  return geometry;
}

const spot = new THREE.Object3D();
// Pieces [geometry, at, turn, size] joined into one geometry.
export function weld(pieces) {
  const made = pieces.map((piece) => {
    const [geometry, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]] = Array.isArray(piece) ? piece : [piece];
    spot.position.set(...at);
    spot.rotation.set(...turn);
    spot.scale.set(...(typeof size === 'number' ? [size, size, size] : size));
    spot.updateMatrix();
    return (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(spot.matrix);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3]]) {
    if (!made.every((piece) => piece.attributes[name])) continue;
    const all = new Float32Array(made.reduce((sum, piece) => sum + piece.attributes[name].count * n, 0));
    let from = 0;
    for (const piece of made) {
      all.set(piece.attributes[name].array, from);
      from += piece.attributes[name].array.length;
    }
    g.setAttribute(name, new THREE.BufferAttribute(all, n));
  }
  return g;
}

// Something soft or moulded, from a rule: inside(x, y, z) gives how far a point is outside it (less than
// 0 within), in the box from low to high; n is how many cells along its longest side. Smooth all over.
// ball and blend make such rules: a stretched ball, and two things run together over k.
export const ball = (x, y, z, [cx, cy, cz], [rx, ry = rx, rz = rx]) => {
  const [a, b, c] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
  const l = Math.sqrt(a * a + b * b + c * c);
  const g = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2) || 1e-9;
  return (l * (l - 1)) / g;
};
export const blend = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};
export function moulded(inside, low, high, n = 36) {
  const cell = Math.max(...high.map((v, i) => v - low[i])) / n;
  const [nx, ny, nz] = high.map((v, i) => Math.ceil((v - low[i]) / cell) + 1);
  const at = (i, j, k) => (k * ny + j) * nx + i;
  const field = new Float32Array(nx * ny * nz);
  // Asked at every fourth point first: where that is far from the surface the points about it are not asked.
  const point = (i, j, k) => inside(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) {
    const [ck, cj, ci] = [Math.min(nz - 1, k + 2), Math.min(ny - 1, j + 2), Math.min(nx - 1, i + 2)];
    const middle = point(ci, cj, ck);
    const far = Math.abs(middle) > cell * 5;
    for (let kk = k; kk < Math.min(nz, k + 4); kk += 1) for (let jj = j; jj < Math.min(ny, j + 4); jj += 1) for (let ii = i; ii < Math.min(nx, i + 4); ii += 1) field[at(ii, jj, kk)] = far ? middle : point(ii, jj, kk);
  }
  const position = [], normal = [], uv = [], index = [];
  const own = new Int32Array(nx * ny * nz).fill(-1);
  const e = cell * 0.1;
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    // Most lie wholly within or without.
    let within = 0;
    for (let c = 0; c < 8; c += 1) if (field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0) within += 1;
    if (within === 0 || within === 8) continue;
    let [x, y, z, count] = [0, 0, 0, 0];
    for (let c = 0; c < 8; c += 1) for (const axis of [1, 2, 4]) {
      if (c & axis) continue;
      const [a, b] = [c, c | axis].map((q) => field[at(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1))]);
      if (a < 0 === b < 0) continue;
      const u = a / (a - b);
      x += (c & 1) + (axis === 1 ? u : 0);
      y += ((c >> 1) & 1) + (axis === 2 ? u : 0);
      z += ((c >> 2) & 1) + (axis === 4 ? u : 0);
      count += 1;
    }
    if (!count) continue;
    own[at(i, j, k)] = position.length / 3;
    let p = [low[0] + (i + x / count) * cell, low[1] + (j + y / count) * cell, low[2] + (k + z / count) * cell];
    let g = null;
    for (let pass = 0; pass < 2; pass += 1) {
      const v = inside(...p);
      g = [inside(p[0] + e, p[1], p[2]) - v, inside(p[0], p[1] + e, p[2]) - v, inside(p[0], p[1], p[2] + e) - v];
      const l = Math.hypot(...g) || 1;
      g = g.map((q) => q / l);
      const step = clamp((v * e) / l, -cell * 0.5, cell * 0.5);
      p = p.map((q, axis) => q - g[axis] * step);
    }
    position.push(...p);
    normal.push(...g);
    uv.push((p[0] - low[0]) / (high[0] - low[0]), (p[1] - low[1]) / (high[1] - low[1]));
  }
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const here = field[at(i, j, k)] < 0;
    if (here === field[at(i + 1, j, k)] < 0 && here === field[at(i, j + 1, k)] < 0 && here === field[at(i, j, k + 1)] < 0) continue;
    for (const [there, q] of [[field[at(i + 1, j, k)] < 0, [at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)]], [field[at(i, j + 1, k)] < 0, [at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)]], [field[at(i, j, k + 1)] < 0, [at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)]]]) {
      if (here === there) continue;
      const v = q.map((id) => own[id]);
      if (v.some((id) => id < 0)) continue;
      const [a, b, c, d] = here ? v : [v[0], v[3], v[2], v[1]];
      index.push(a, b, c, a, c, d);
    }
  }
  const g = geometryOf(position, normal, uv, index);
  return g;
}

///////////////
// Drawing
///////////////

export { canvasTex };
// A height map: drawn light for what stands proud and dark for what is cut in, on a middle grey.
export const heightTex = (w, h, draw, ground = '#808080') => flatMap(canvasTex(w, h, (pen) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  draw(pen, w, h);
}));

// Circular Gallifreyan as an engraver cuts it: a ring of words round a sentence, each word a circle
// bitten by its letters, with dots, arcs and the lines that carry the sense from one to the next.
export function script(pen, x, y, r, seed = 1, { ink = '#000000', weight = 1, words = 5, rim = true } = {}) {
  const line = (k) => { pen.lineWidth = Math.max(0.6, r * 0.018 * weight * k); };
  const circle = (cx, cy, cr, a0 = 0, a1 = TAU) => { pen.beginPath(); pen.arc(cx, cy, Math.max(0.1, cr), a0, a1); pen.stroke(); };
  const dot = (cx, cy, cr) => { pen.beginPath(); pen.arc(cx, cy, Math.max(0.1, cr), 0, TAU); pen.fill(); };
  const is = (k) => hash(seed * 7.31 + k * 1.93);
  pen.save();
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  pen.lineCap = 'round';
  if (rim) {
    line(2.2);
    circle(x, y, r);
    line(0.8);
    circle(x, y, r * 0.93, is(1) * TAU, is(1) * TAU + TAU * 0.86);
  }
  const placed = [];
  for (let i = 0; i < words; i += 1) {
    const a = is(2) * TAU + ((i + 0.18 * (is(i + 3) - 0.5)) / words) * TAU;
    const wr = r * (0.17 + 0.1 * is(i + 11)) * Math.min(1, 5.4 / words);
    const d = r * 0.86 - wr;
    const [cx, cy] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    placed.push([cx, cy, wr, a]);
    const gap = is(i + 21) * TAU;
    line(1.5);
    circle(cx, cy, wr, gap, gap + TAU * 0.88);
    line(0.7);
    circle(cx, cy, wr * 0.8, gap + 2, gap + 2 + TAU * (0.5 + 0.4 * is(i + 31)));
    // Its letters: small rings on, in and biting into the word's edge.
    const letters = 2 + Math.floor(is(i + 41) * 3);
    for (let k = 0; k < letters; k += 1) {
      const b = gap + ((k + 0.5) / letters) * TAU;
      const sr = wr * (0.17 + 0.16 * is(i * 5 + k + 51));
      const out = wr * [1, 0.62, 0.86][Math.floor(is(i * 7 + k + 61) * 3)];
      const [lx, ly] = [cx + Math.cos(b) * out, cy + Math.sin(b) * out];
      line(0.9);
      circle(lx, ly, sr);
      if (is(i * 9 + k + 71) > 0.45) dot(lx, ly, sr * 0.36);
      if (is(i * 11 + k + 81) > 0.6) for (let q = 0; q < 3; q += 1) dot(cx + Math.cos(b + 0.5 + q * 0.2) * wr * 0.42, cy + Math.sin(b + 0.5 + q * 0.2) * wr * 0.42, wr * 0.045);
    }
  }
  line(0.8);
  placed.forEach(([cx, cy, wr], i) => {
    const [nx, ny, nr] = placed[(i + 2) % placed.length];
    const l = Math.hypot(nx - cx, ny - cy) || 1;
    if (is(i + 91) > 0.25) {
      pen.beginPath();
      pen.moveTo(cx + ((nx - cx) / l) * wr, cy + ((ny - cy) / l) * wr);
      pen.lineTo(nx - ((nx - cx) / l) * nr, ny - ((ny - cy) / l) * nr);
      pen.stroke();
    }
  });
  line(1.1);
  circle(x + r * 0.06 * (is(5) - 0.5), y, r * (0.2 + 0.08 * is(6)));
  circle(x, y, r * 0.1, is(7) * TAU, is(7) * TAU + 4.4);
  dot(x + r * 0.13, y - r * 0.06, r * 0.028);
  pen.restore();
}

// Paper that has been about: a tone with faint fibres, stains and darker edges.
export function paper(pen, w, h, { ink = '#EDE3CB', age = 0.5, seed = 1 } = {}) {
  pen.fillStyle = ink;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k += 1) {
    pen.strokeStyle = hash(seed + k * 1.7) > 0.5 ? 'rgba(255,250,235,0.16)' : 'rgba(110,84,48,0.08)';
    pen.lineWidth = 0.7;
    const [x, y, a] = [hash(seed + k * 3.1) * w, hash(seed + k * 5.3) * h, hash(seed + k * 7.7) * TAU];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a + 0.7) * 13, y + Math.sin(a + 0.7) * 13);
    pen.stroke();
  }
  const blot = (x, y, r, stops) => {
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color] of stops) g.addColorStop(at, color);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  };
  for (let k = 0; k < 7 * age * 2; k += 1) blot(hash(seed + k * 9.1) * w, hash(seed + k * 11.3) * h, (0.08 + 0.25 * hash(seed + k * 2.9)) * w, [[0, 'rgba(140,98,44,' + (0.1 * age).toFixed(3) + ')'], [0.8, 'rgba(140,98,44,' + (0.06 * age).toFixed(3) + ')'], [1, 'rgba(140,98,44,0)']]);
  blot(w / 2, h / 2, Math.hypot(w, h) / 2, [[0, 'rgba(96,62,24,0)'], [0.68, 'rgba(96,62,24,0)'], [1, 'rgba(96,62,24,' + (0.42 * age).toFixed(3) + ')']]);
}

// A pencil or pen that is held in a hand: strokes wander a little and are gone over twice. hand(pen,
// { ink, wide }) gives line, curve, loop, box, shade and write.
export function hand(pen, { ink = 'rgba(48,40,34,0.82)', wide = 1.6, seed = 1, wobble = 1 } = {}) {
  let n = seed * 17;
  const off = (k = 1) => (hash(n += 1) - 0.5) * 2 * wobble * k;
  const stroke = (points, closed = false, w = wide) => {
    for (let pass = 0; pass < 2; pass += 1) {
      pen.strokeStyle = ink;
      pen.lineWidth = w * (pass ? 0.55 : 1);
      pen.lineCap = pen.lineJoin = 'round';
      pen.beginPath();
      points.forEach(([x, y], i) => {
        const [px, py] = [x + off(w * 0.45), y + off(w * 0.45)];
        if (!i) pen.moveTo(px, py);
        else {
          const [qx, qy] = points[i - 1];
          pen.quadraticCurveTo((qx + x) / 2 + off(w * 0.5), (qy + y) / 2 + off(w * 0.5), px, py);
        }
      });
      if (closed) pen.closePath();
      pen.stroke();
    }
  };
  return {
    line: (a, b, w) => stroke([a, b], false, w),
    curve: (points, w) => stroke(points, false, w),
    loop: (x, y, r, ry = r, turn = 0, w = wide, a0 = 0, a1 = TAU) => {
      const count = 18;
      stroke(Array.from({ length: count + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / count;
        const [px, py] = [Math.cos(a) * r, Math.sin(a) * ry];
        return [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn)];
      }), false, w);
    },
    box: (x, y, w, h, wideness) => stroke([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], false, wideness),
    // Hatching over a box, slanted.
    shade: (x, y, w, h, gap = 4, slant = 0.5) => {
      pen.save();
      pen.beginPath();
      pen.rect(x, y, w, h);
      pen.clip();
      for (let k = -h; k < w + h; k += gap) stroke([[x + k, y + h], [x + k + h * slant, y]], false, wide * 0.45);
      pen.restore();
    },
    dot: (x, y, r) => { pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); },
    write: (words, x, y, size, o = {}) => {
      pen.save();
      pen.translate(x, y);
      pen.rotate(o.turn ?? 0);
      pen.fillStyle = o.ink ?? ink;
      pen.textAlign = o.align ?? 'center';
      pen.font = (o.style ?? 'italic') + ' ' + size + 'px "Bradley Hand", "Snell Roundhand", "Segoe Script", "Comic Sans MS", cursive';
      pen.fillText(words, 0, 0, o.width);
      pen.restore();
    },
    // Handwriting too small or too far off to read.
    scrawl: (x, y, width, size) => {
      pen.strokeStyle = ink;
      pen.lineWidth = Math.max(0.7, size * 0.09);
      pen.beginPath();
      pen.moveTo(x, y);
      for (let u = 0; u < width; u += size * 0.16) {
        const k = hash(n += 1);
        if (k > 0.88) { u += size * 0.5; pen.moveTo(x + u, y); } else pen.lineTo(x + u, y - k * size * (k > 0.7 ? 1 : 0.55));
      }
      pen.stroke();
    },
  };
}
