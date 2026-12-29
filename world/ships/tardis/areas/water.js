// The pool's water: a height field run on the graphics card, answering whoever is in it and whatever
// falls in it, laid over a slow swell; the light those very waves gather, thrown on the floor, the walls
// and the vault; the surface from above, clear and deepening with depth, the hall and its lamps in it;
// the surface from below, a mirror with a bright round window; the shafts of light, the motes, the
// bubbles and the spray; and what it does to the view as the eye goes through it.
//
// Everything under the water is drawn on a layer of its own (SUNK), with soak() worked into its
// materials: there the light falls through the waves and the water takes the red first, by the metre.
// With the eye above, that layer is drawn into a picture as bent by a flat surface (so the floor stands
// higher than it is and a ladder's legs break at the waterline), and the surface looks that picture up
// through its own ripples. The work is done once a frame, before anything of the room is drawn.
import { THREE } from '../../../../storyboard/rig.js';
import { SPACE_LOOK } from '../openspace.js';
import { glimpse, GLIMPSE, onWater } from '../self.js';

export const SUNK = 5;                              // the layer of what is under the water (6 is the crew's, 2 the hall's labels)
const HALF = THREE.HalfFloatType;
const f = (value) => Number(value).toFixed(4);

// The swell: which way each wave goes, metres from crest to crest, metres high, and where it starts.
// Crests a little sharper than troughs.
const WAVES = [
  [[0.92, 0.39], 3.4, 0.0125, 0.3], [[-0.48, 0.88], 2.3, 0.0095, 2.1], [[0.62, -0.78], 1.45, 0.0062, 4.0],
  [[-0.97, -0.24], 0.92, 0.0036, 1.2], [[0.17, 0.98], 0.58, 0.0021, 5.2], [[-0.71, 0.70], 0.36, 0.00105, 3.3],
].map(([d, long, high, from]) => ({ d, k: (Math.PI * 2) / long, a: high, w: 0.82 * Math.sqrt((9.81 * Math.PI * 2) / long), from }));
export const swellAt = (x, z, t, stir = 1) => WAVES.reduce((sum, { d, k, a, w, from }) => sum + a * (2 * (0.5 + 0.5 * Math.sin((d[0] * x + d[1] * z) * k - w * t + from)) ** 1.5 - 0.85), 0) * stir;
const SWELL = `
float crest(float s) { return 2.0 * pow(0.5 + 0.5 * s, 1.5) - 0.85; }
float swell(vec2 p, float t) {
  return ${WAVES.map(({ d, k, a, w, from }) => `${a.toFixed(5)} * crest(sin(dot(p, vec2(${f(d[0])}, ${f(d[1])})) * ${f(k)} - ${f(w)} * t + ${f(from)}))`).join('\n    + ')};
}`;

const climb = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const DROPS = 10;                                   // rings and splashes let into the water in one step, at most
const DEPTHS = [0.9, 2.2, 4.4];                     // metres down at which the waves' light is worked out; the fourth picture is the light thrown up
const THROW = 5.5;                                  // metres up to the vault that light is thrown
const FOCUS = 1.15;                                 // how strongly a wave gathers the light: more than water does, as a painter would have it
const ETA = 1.33;

// What the pool's materials share: the pictures of the water, where it lies, and where the eye is.
// `bed` is the floor's height as GLSL, a function of x.
export function createWater({ rect, level, plain, lamps, bed, hall, chamber }) {
  const wide = rect.x1 - rect.x0;
  const deep = rect.z1 - rect.z0;
  const size = plain ? { sim: [128, 104], surf: [256, 208], net: 256, mesh: [120, 96], rays: 7, face: [90, 72], cube: 256, sunk: 0.75, steps: 60 } : { sim: [320, 256], surf: [640, 512], net: 768, mesh: [184, 148], rays: 30, face: [144, 116], cube: 512, sunk: 1, steps: 120 };
  const target = (w, h, more = {}) => new THREE.WebGLRenderTarget(w, h, { type: HALF, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...more });
  let state = [target(...size.sim), target(...size.sim)];
  const surf = target(...size.surf);
  const net = target(size.net * 2, size.net * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sunk = target(4, 4, { depthBuffer: true, samples: plain ? 0 : 4 });
  const cube = new THREE.WebGLCubeRenderTarget(size.cube, { type: HALF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eyeOf = new THREE.CubeCamera(0.1, 60, cube);
  eyeOf.position.set(...hall.at);

  const shared = {
    tSurf: { value: surf.texture }, tNet: { value: net.texture }, tState: { value: state[0].texture },
    uPool: { value: new THREE.Vector4(rect.x0, rect.z0, wide, deep) },
    uLevel: { value: level }, uTime: { value: 0 },
    uEyeWet: { value: 0 },                          // 1 with the eye under the water
    uEyeLevel: { value: level },                    // the surface's height over the eye
    uBent: { value: 0 },                            // 1 while the layer is drawn as seen through the surface
    uBell: { value: 0 },
    uFall: { value: new THREE.Color(1, 1, 1) },     // the light that falls in from space, on the whole 1
    uLamps: { value: lamps.map((lamp) => new THREE.Vector3(...lamp.at)) },
    uWarm: { value: lamps.map((lamp) => new THREE.Color(lamp.color).multiplyScalar(lamp.level)) },
  };

  ///////////////
  // What every shader under the water knows
  ///////////////

  const LIGHT = `
uniform sampler2D tSurf;
uniform sampler2D tNet;
uniform vec4 uPool;
uniform float uLevel;
uniform float uTime;
uniform float uEyeWet;
uniform float uEyeLevel;
uniform vec3 uFall;
uniform vec3 uLamps[${lamps.length}];
uniform vec3 uWarm[${lamps.length}];
const vec3 TAKES = vec3(0.44, 0.115, 0.040);        // of each colour, a metre: the red goes first
float netAt(vec2 p, float tile, float lod) {
  vec2 t = clamp((p - uPool.xy) / uPool.zw, 0.004, 0.996);
  return textureLod(tNet, (vec2(mod(tile, 2.0), floor(tile * 0.5)) + t) * 0.5, lod).r;
}
// The light come down through the waves to depth d under p, 1 on the whole.
float lightAt(vec2 p, float d, float lod) {
  float c = d < ${f(DEPTHS[1])}
    ? mix(netAt(p, 0.0, lod), netAt(p, 1.0, lod), clamp((d - ${f(DEPTHS[0])}) / ${f(DEPTHS[1] - DEPTHS[0])}, 0.0, 1.0))
    : mix(netAt(p, 1.0, lod), netAt(p, 2.0, lod), clamp((d - ${f(DEPTHS[1])}) / ${f(DEPTHS[2] - DEPTHS[1])}, 0.0, 1.0));
  c = mix(1.0, c, smoothstep(0.02, 0.6, d));
  vec2 in2 = min(p - uPool.xy, uPool.xy + uPool.zw - p);
  return c * smoothstep(-0.25, 0.12, min(in2.x, in2.y));
}
float bedAt(float x) { ${bed} }
// The water's own light at a depth: cyan under the surface, blue below.
vec3 seaAt(float d) { return mix(vec3(0.007, 0.240, 0.375), vec3(0.001, 0.045, 0.165), smoothstep(0.0, 4.2, d)); }
// Seen through a length of it.
vec3 through(vec3 c, float path, float d) { return c * exp(-TAKES * path) + seaAt(d) * (1.0 - exp(-0.20 * path)); }
// The glow a lamp has in the water, gathered along the way from ro for \`far\` metres.
vec3 lampGlow(vec3 ro, vec3 rd, float far) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${lamps.length}; i++) {
    vec3 to = uLamps[i] - ro;
    float b = dot(to, rd);
    float h = sqrt(max(dot(to, to) - b * b, 0.0)) + 0.05;
    sum += uWarm[i] * (atan((far - b) / h) + atan(b / h)) / h * exp(-0.25 * max(b, 0.0) - 1.9 * h);
  }
  return sum * 0.060;
}
`;

  // The tiles over the water's edge: dark and shining as high as it has lately stood, with a bright
  // thread where it touches them now.
  const RIM = ` else {
  vec2 on = clamp((vSoak.xz - uPool.xy) / uPool.zw, 0.002, 0.998);
  float high = -soakD;
  float stood = texture2D(tState, on).a;
  float wet1 = 1.0 - smoothstep(stood, stood + 0.010, high);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.50, 0.58, 0.60) + vec3(0.012, 0.030, 0.030), wet1);
  gl_FragColor.rgb += vec3(0.30, 0.42, 0.40) * (exp(-pow((high - stood) / 0.0025, 2.0)) * 0.35 + exp(-pow((high - texture2D(tSurf, on).r) / 0.004, 2.0)) * 0.6);
}`;

  // Works the water into a material drawn on the SUNK layer: bent as it is seen through the surface,
  // lit by the waves' light, warmed by the lamps, and seen through the water between it and the eye.
  // `shine` is how much of the waves' light it gives back; `polish` gives brass its bright edges and the
  // hard line down its middle, and 'cold' chrome the same.
  function soak(material, { shine = 1, key = '', rim = false, polish = false } = {}) {
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
varying vec3 vSoak;
varying vec3 vSoakN;
uniform float uBent;
uniform float uLevel;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
vSoak = (modelMatrix * vec4(transformed, 1.0)).xyz;
vSoakN = normalize(mat3(modelMatrix) * objectNormal);
if (uBent > 0.5 && vSoak.y < uLevel) {
  // Where the way from the eye to this point meets the flat surface (Snell, by halving), and the
  // point set as far beyond it, straight on: where the eye takes it to be.
  float a = max(cameraPosition.y - uLevel, 0.004);
  float b = uLevel - vSoak.y;
  vec2 flat2 = vSoak.xz - cameraPosition.xz;
  float along = length(flat2);
  float lo = 0.0;
  float hi = along;
  for (int i = 0; i < 12; i++) {
    float x = 0.5 * (lo + hi);
    float over = x / sqrt(x * x + a * a) - ${ETA} * (along - x) / sqrt((along - x) * (along - x) + b * b);
    if (over > 0.0) hi = x; else lo = x;
  }
  vec3 meets = vec3(cameraPosition.x, uLevel, cameraPosition.z);
  meets.xz += flat2 * (0.5 * (lo + hi) / max(along, 1e-4));
  vec3 seenAt = meets + normalize(meets - cameraPosition) * distance(vSoak, meets);
  mvPosition = viewMatrix * vec4(seenAt, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vSoak;
varying vec3 vSoakN;
uniform float uBent;
uniform sampler2D tState;
${LIGHT}`)
        .replace('#include <emissivemap_fragment>', polish ? `#include <emissivemap_fragment>
float turned = abs(dot(normalize(vNormal), normalize(vViewPosition)));
totalEmissiveRadiance += ${polish === 'cold' ? 'vec3(0.62, 0.76, 0.86)' : 'vec3(0.95, 0.72, 0.34)'} * (0.30 * pow(1.0 - turned, 2.0) + 0.55 * pow(turned, 26.0));` : '#include <emissivemap_fragment>')
        .replace('#include <opaque_fragment>', `
float soakD = uLevel - vSoak.y;
if (uEyeWet > 0.5 && uBent < 0.5) soakD = max(soakD, 0.01);   // no gap over the mirror's edge
if (uBent > 0.5 && soakD < -0.004) discard;
#include <opaque_fragment>
if (soakD > 0.0) {
  vec3 n = normalize(vSoakN) * (gl_FrontFacing ? 1.0 : -1.0);
  // On a wall the net is read a little way out from it, further the deeper: so it runs down the wall in
  // long wavering lines, as light coming in aslant does.
  vec2 at = vSoak.xz + n.xz * (0.12 + 0.42 * soakD);
  float net1 = lightAt(at, soakD, ${plain ? '0.0' : '0.6'});
  float open = max(0.0, n.y) + 0.62 * length(n.xz);
  vec3 falls = uFall * vec3(0.86, 0.98, 1.05) * exp(-vec3(0.24, 0.115, 0.050) * soakD);
  gl_FragColor.rgb += diffuseColor.rgb * falls * (0.03 + 0.27 * net1 + 0.050 * net1 * net1) * open * ${f(shine)};
  vec3 warm = vec3(0.0);
  for (int i = 0; i < ${lamps.length}; i++) {
    vec3 to = uLamps[i] - vSoak;
    float r2 = dot(to, to);
    warm += uWarm[i] * (0.35 + 0.65 * max(dot(n, to) / sqrt(r2), 0.0)) * exp(-0.3 * sqrt(r2)) / (0.35 + r2);
  }
  gl_FragColor.rgb += diffuseColor.rgb * warm * 0.42;
  vec3 look = vSoak - cameraPosition;
  float far = length(look);
  vec3 rd = look / far;
  float path = far;
  vec3 ro = cameraPosition;
  bool wetEye = cameraPosition.y + rd.y * 0.12 < uEyeLevel && uBent < 0.5;
  if (!wetEye) {
    float s2 = (1.0 - rd.y * rd.y) / ${f(ETA * ETA)};
    path = soakD / sqrt(1.0 - s2);
    ro = vSoak - normalize(vec3(rd.x / ${f(ETA)}, -sqrt(1.0 - s2), rd.z / ${f(ETA)})) * path;
    rd = normalize(vSoak - ro);
  }
  // In the round room it has stood still so long that it is clearer.
  path *= mix(1.0, 0.42, smoothstep(0.0, 1.5, vSoak.x - uPool.x - uPool.z));
  gl_FragColor.rgb = through(gl_FragColor.rgb, path, 0.5 * (soakD + max(0.0, uLevel - ro.y))) + lampGlow(ro, rd, path);
  if (uBent > 0.5) gl_FragColor.a = clamp(soakD / 5.0, 0.02, 1.0);
}${rim ? RIM : ''}`);
    };
    const was = material.customProgramCacheKey?.() ?? '';
    material.customProgramCacheKey = () => `tardis-pool-soak:${key}:${shine}:${was}`;
    return material;
  }

  ///////////////
  // The waves
  ///////////////

  const flat = new THREE.Scene();
  const square = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  flat.add(quad);
  const OVER = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: OVER, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  // One step of the waves: each spot drawn toward its neighbours' mean, losing a little; what fell in
  // and whoever moves through let into it. Kept beside the height and its speed: the foam, and how
  // high the water has stood there lately, for the wet line on the tiles.
  const waves = pass(`
uniform sampler2D tWas;
uniform vec2 uCell;
uniform vec4 uPool;
uniform vec4 uDrops[${DROPS}];
uniform vec4 uBody[2];
uniform float uKeep;
uniform float uDt;
uniform float uT;
uniform float uStir;
varying vec2 vUv;
${SWELL}
void main() {
  vec4 s = texture2D(tWas, vUv);
  float l = texture2D(tWas, vUv - vec2(uCell.x, 0.0)).r;
  float r = texture2D(tWas, vUv + vec2(uCell.x, 0.0)).r;
  float d = texture2D(tWas, vUv - vec2(0.0, uCell.y)).r;
  float u = texture2D(tWas, vUv + vec2(0.0, uCell.y)).r;
  float lap = 0.25 * (l + r + d + u) - s.r;
  s.g += lap * 0.80;
  s.g *= uKeep;
  s.r = (s.r + s.g + lap * 0.05) * 0.9997;
  vec2 p = uPool.xy + vUv * uPool.zw;
  float foam = 0.0;
  for (int i = 0; i < ${DROPS}; i++) {
    vec4 drop = uDrops[i];
    if (drop.z <= 0.0) continue;
    vec2 off = (p - drop.xy) / drop.z;
    float q = dot(off, off);
    if (q > 9.0) continue;
    s.r += drop.w * (1.0 - q) * exp(-q);
    foam += min(1.2, abs(drop.w) * 9.0) * exp(-q * 0.7);
  }
  for (int i = 0; i < 2; i++) {
    vec4 b = uBody[i];
    float pace = length(b.zw);
    if (pace < 0.02) continue;
    vec2 off = (p - b.xy) / 0.27;
    float q = dot(off, off);
    if (q > 9.0) continue;
    // Heaped before whoever moves and drawn down behind them.
    s.r += dot(off, b.zw) * exp(-q) * uDt * 0.23;
    foam += smoothstep(1.0, 3.0, pace) * exp(-q * 0.8) * uDt * 5.0;
  }
  vec2 slope = vec2(r - l, u - d) / (2.0 * uCell * uPool.zw);
  foam += smoothstep(0.42, 1.0, length(slope)) * uDt * 7.0;
  vec2 rim = min(vUv, 1.0 - vUv) * uPool.zw;
  float edge = 1.0 - smoothstep(0.0, 0.10, min(rim.x, rim.y));
  float stands = s.r + swell(p, uT) * uStir;
  foam += edge * smoothstep(0.026, 0.075, stands) * uDt * 3.2;
  s.b = min(1.0, (s.b + foam) * exp(-uDt * (s.b > 0.5 ? 1.5 : 0.75)));
  s.b = mix(s.b, 0.25 * (texture2D(tWas, vUv - uCell).b + texture2D(tWas, vUv + uCell).b + texture2D(tWas, vUv + vec2(uCell.x, -uCell.y)).b + texture2D(tWas, vUv + vec2(-uCell.x, uCell.y)).b), 0.03);
  s.a = max(s.a - uDt * 0.008, stands);
  s.r = clamp(s.r, -0.32, 0.32);
  gl_FragColor = s;
}`, {
    tWas: { value: null }, uCell: { value: new THREE.Vector2(1 / size.sim[0], 1 / size.sim[1]) }, uPool: shared.uPool,
    uDrops: { value: Array.from({ length: DROPS }, () => new THREE.Vector4()) }, uBody: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uKeep: { value: plain ? 0.9925 : 0.9962 }, uDt: { value: 1 / size.steps }, uT: { value: 0 }, uStir: { value: 1 },
  });
  // The surface as it stands: its height, its two slopes and its foam, the waves over the swell, and the
  // little rise with which it leans to whoever stands at its edge.
  const laying = pass(`
uniform sampler2D tWas;
uniform vec2 uCell;
uniform vec4 uPool;
uniform vec4 uGuest;
uniform float uT;
uniform float uStir;
varying vec2 vUv;
${SWELL}
float up(vec2 uv) {
  vec2 p = uPool.xy + uv * uPool.zw;
  vec2 off = (p - uGuest.xy) / uGuest.z;
  float q = dot(off, off);
  float guest = uGuest.w * (exp(-q) + 0.16 * exp(-q * 0.25) * cos(q * 1.6 - uT * 3.0) );
  return texture2D(tWas, uv).r + swell(p, uT) * uStir + guest;
}
void main() {
  float h = up(vUv);
  vec2 e = uCell;
  vec2 slope = vec2(up(vUv + vec2(e.x, 0.0)) - up(vUv - vec2(e.x, 0.0)), up(vUv + vec2(0.0, e.y)) - up(vUv - vec2(0.0, e.y))) / (2.0 * e * uPool.zw);
  gl_FragColor = vec4(h, slope, texture2D(tWas, vUv).b);
}`, { tWas: { value: null }, uCell: { value: new THREE.Vector2(1 / size.sim[0], 1 / size.sim[1]) }, uPool: shared.uPool, uGuest: { value: new THREE.Vector4(0, 0, 0.5, 0) }, uT: waves.uniforms.uT, uStir: waves.uniforms.uStir });

  ///////////////
  // The light they gather
  ///////////////

  // The surface as a sheet of light: each piece of it goes where the slope there bends its light, and is
  // as much brighter as it has shrunk. Sheets that fold over themselves add up, which is what draws
  // the bright lines. Four pictures at once: three depths, and the light thrown up on the vault.
  const sheet = new THREE.InstancedBufferGeometry();
  {
    const plane = new THREE.PlaneGeometry(1, 1, ...size.mesh).translate(0.5, 0.5, 0);
    sheet.setAttribute('position', plane.attributes.position);
    sheet.setIndex(plane.index);
    sheet.instanceCount = 4;
  }
  const gather = new THREE.ShaderMaterial({
    uniforms: { tSurf: shared.tSurf, uPool: shared.uPool },
    vertexShader: `
uniform sampler2D tSurf;
uniform vec4 uPool;
varying vec2 vFrom;
varying vec2 vTile;
void main() {
  float k = float(gl_InstanceID);
  float d = k < 0.5 ? ${f(DEPTHS[0])} : k < 1.5 ? ${f(DEPTHS[1])} : k < 2.5 ? ${f(DEPTHS[2])} : ${f(-THROW)};
  vec2 slope = textureLod(tSurf, position.xy, 0.0).yz;
  vec2 p = position.xy * uPool.zw;
  vFrom = p;
  float bend = k < 2.5 ? ${f(FOCUS)} * d * pow(d, -0.5) : ${f(-THROW * 0.55)};
  vec2 to = (p + clamp(slope, -0.6, 0.6) * bend) / uPool.zw;
  vTile = to;
  gl_Position = vec4((vec2(mod(k, 2.0), floor(k * 0.5)) + to) - 1.0, 0.0, 1.0);
}`,
    fragmentShader: `
varying vec2 vFrom;
varying vec2 vTile;
void main() {
  if (vTile.x < 0.0 || vTile.x > 1.0 || vTile.y < 0.0 || vTile.y > 1.0) discard;
  vec2 a = dFdx(vFrom);
  vec2 b = dFdy(vFrom);
  float light = abs(a.x * b.y - a.y * b.x) / ${(wide * deep / (size.net * size.net)).toExponential(6)};
  gl_FragColor = vec4(vec3(min(light, 7.0)), 1.0);
}`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
  });
  const lightScene = new THREE.Scene();
  const light = new THREE.Mesh(sheet, gather);
  light.frustumCulled = false;
  lightScene.add(light);

  ///////////////
  // The surface
  ///////////////

  const HALL = `
${SPACE_LOOK}
${hall.open}
uniform samplerCube tHall;
const vec4 ROOM = vec4(${hall.room.map(f).join(', ')});
const vec3 HALL_AT = vec3(${hall.at.map(f).join(', ')});
float vaultAt(float z) { return ${f(hall.spring)} + sqrt(max(0.0, ${f(hall.bend * hall.bend)} - (z - ${f(hall.midz)}) * (z - ${f(hall.midz)}))) - ${f(hall.bend - hall.rise)}; }
// What stands in the hall that way from p: where the way meets its walls or its vault, looked up in the
// picture taken of the hall from over the water's middle. Lamps are kept hotter than a picture holds them.
vec3 fromSpace;                                     // how much of what hallAt last gave came from space
vec3 hallAt(vec3 p, vec3 d, float lod) {
  d.y = max(d.y, 0.012);
  d = normalize(d);
  float tx = d.x > 0.0 ? (ROOM.z - p.x) / d.x : (ROOM.x - p.x) / min(d.x, -1e-4);
  float tz = d.z > 0.0 ? (ROOM.w - p.z) / d.z : (ROOM.y - p.z) / min(d.z, -1e-4);
  float tc = (${f(hall.spring + hall.rise * 0.7)} - p.y) / d.y;
  for (int i = 0; i < 3; i++) tc = (vaultAt(clamp(p.z + d.z * tc, ROOM.y, ROOM.w)) - p.y) / d.y;
  vec3 h = p + d * min(tc, min(tx, tz)) - HALL_AT;
  vec4 seen = textureLod(tHall, h, lod);
  vec3 c = seen.rgb;
  float top = max(c.r, max(c.g, c.b));
  c *= (1.0 + 1.3 * smoothstep(0.75, 1.25, top)) * mix(vec3(1.0), vec3(1.0, 0.90, 0.72), smoothstep(0.75, 1.25, top));
  // Where the picture of the hall is open there is space, as it stands now.
  fromSpace = clamp(1.0 - seen.a, 0.0, 1.0) * min(spaceFrom(d, lod / ${plain ? '8.0' : '9.0'}), vec3(6.0));
  return c + fromSpace;
}`;
  const face = new THREE.ShaderMaterial({
    uniforms: { ...shared, tHall: { value: cube.texture }, tSunk: { value: sunk.texture }, uSize: { value: new THREE.Vector2(1, 1) }, uFocal: { value: 1.66 }, ...hall.space.uniforms },
    vertexShader: `
uniform sampler2D tSurf;
uniform vec4 uPool;
varying vec3 vAt;
varying vec2 vOn;
void main() {
  vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
  vOn = (p.xz - uPool.xy) / uPool.zw;
  p.y += textureLod(tSurf, vOn, 0.0).r;
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `
varying vec3 vAt;
varying vec2 vOn;
uniform sampler2D tSunk;
uniform vec2 uSize;
uniform float uFocal;
uniform float uBell;
uniform vec4 spaceSun;
uniform vec3 spaceSunTint;
uniform vec4 spaceBody;
${LIGHT}
${HALL}
${GLIMPSE}
float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 q = fract(p);
  q = q * q * (3.0 - 2.0 * q);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), q.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), q.x), q.y);
}
// The finest ripples, too small for the sheet of heights: two sets crossing.
vec2 fine(vec2 p) {
  vec2 a = vec2(sin(dot(p, vec2(21.0, 9.0)) - uTime * 4.1 + 1.6 * sin(p.y * 3.1 + uTime * 0.5)), sin(dot(p, vec2(-8.0, 23.0)) - uTime * 4.4 + 1.4 * sin(p.x * 2.7 - uTime * 0.4)));
  vec2 b = vec2(sin(dot(p, vec2(-34.0, 17.0)) - uTime * 5.6 + 1.3 * sin(p.x * 5.3)), sin(dot(p, vec2(15.0, 37.0)) - uTime * 5.9 + 1.5 * sin(p.y * 4.7)));
  return a * 0.011 + b * 0.007;
}
void main() {
  vec4 s = texture2D(tSurf, vOn);
  vec3 out3 = cameraPosition - vAt;
  float far = length(out3);
  vec3 v = out3 / far;
  float near = exp(-far * 0.12);
  vec2 g = s.yz + fine(vAt.xz) * (0.35 + 0.65 * near) * (0.6 + 0.8 * noise(vAt.xz * 0.7 + uTime * 0.05));
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 color;
  vec2 rim2 = min(vAt.xz - uPool.xy, uPool.xy + uPool.zw - vAt.xz);
  float rim = min(rim2.x, rim2.y);
  if (gl_FrontFacing) {
    // From above.
    if (dot(n, v) < 0.02) n = normalize(n + v * (0.03 - dot(n, v)));
    float facing = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
    vec2 uv = gl_FragCoord.xy / uSize;
    vec4 clear = texture2D(tSunk, uv);
    float d = clear.a * 5.0;
    vec3 shift = (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz;
    vec2 off = shift.xy * vec2(uSize.y / uSize.x, 1.0) * uFocal * 0.5 * 0.36 * min(d, 2.6) / max(far, 1.3);
    off *= 1.0 / (1.0 + length(off) * 9.0);          // a steep wave close by bends no more than a glass does
    float drawn = smoothstep(0.015, 0.06, length(off));
    vec4 bent = texture2D(tSunk, uv + off);
    ${plain ? '' : `bent.r = texture2D(tSunk, uv + off * 0.955).r;
    bent.b = texture2D(tSunk, uv + off * 1.05).b;`}
    vec3 under = bent.a < 0.012 ? (clear.a < 0.012 ? seaAt(1.2) * 0.8 : clear.rgb) : bent.rgb;
    // Light through the crests: a wave's back lit from behind glows from inside.
    vec3 toLamp = normalize(spaceSun.xyz * spaceSun.w + spaceBody.xyz * spaceBody.w * 0.5 + vec3(0.0, 0.05, 0.0));
    float back = pow(clamp(dot(-v, normalize(toLamp + n * 0.6)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
    float high = smoothstep(-0.005, 0.085, s.x);
    under += vec3(0.02, 0.40, 0.52) * high * (0.12 + 0.60 * back) * (0.35 + 0.65 * (1.0 - facing));
    vec3 way = reflect(-v, n);
    float rough = clamp(length(fwidth(g)) * 5.0, 0.0, 1.0);
    vec3 shown = hallAt(vAt, way, 0.4 + 3.2 * rough);
    vec3 night = fromSpace / (1.0 + fromSpace);     // the sun itself no brighter in it than a lit sheet
    // Its softer part, as a lamp's path lies broken and drawn out toward the eye.
    vec3 soft = hallAt(vAt, normalize(way + vec3(0.0, 0.10, 0.0) + vec3(g.x, 0.0, g.y) * 0.8), 3.4);
    shown = mix(shown, soft, 0.22);
    // The sun on it: a hard spark off each ripple that turns it to the eye, where it gets in.
    float sunny = spaceSun.w > 0.0 ? spaceSun.w * skyOpen(vAt, spaceSun.xyz, 0.009) : 0.0;
    float spark = max(dot(way, spaceSun.xyz), 0.0);
    float glint = (pow(spark, 5200.0) * 9.0 + pow(spark, 260.0) * 0.20) * sunny;
    under = max(vec3(0.0), mix(vec3(dot(under, vec3(0.25, 0.60, 0.15))), under, 1.32 - 0.42 * drawn));
    // Space lies plainer in it than true water would have it: the great world broken by the waves, and stars.
    color = mix(under, shown, min(fresnel, 0.80)) + night * max(0.0, 0.26 + 0.55 * pow(1.0 - facing, 2.5) - fresnel) * 2.6 + spaceSunTint * glint * (0.25 + 0.75 * fresnel);
    // Whoever looks into it, as every glass in the ship has them, broken by the waves: plainest at a slant, and
    // straight down the floor shows through them.
    vec2 g2 = g * 0.42 / (1.0 + 6.0 * length(g));   // a steep wave breaks them no more than a small one: they are to be known
    vec3 calmer = normalize(vec3(-g2.x, 1.0, -g2.y));
    vec4 me = met(vAt, reflect(-v, calmer), 1.5 * rough);
    color = mix(color, me.rgb / max(me.a, 1e-3) * vec3(0.90, 1.0, 0.98) + under * 0.06, me.a * metMuch(-v, calmer));
    // Foam: a lace that thins as it fades, and a bright bead where the water meets the tiles.
    vec2 q = vAt.xz * 9.0 + g * 5.0;
    float lace = 1.0 - abs(noise(q + uTime * 0.15) * 2.0 - 1.0);
    lace = max(lace, 1.0 - abs(noise(q * 2.3 - uTime * 0.2) * 2.0 - 1.0) * 1.15);
    float foam = smoothstep(1.0 - 0.75 * s.w, 1.06 - 0.35 * s.w, lace) * smoothstep(0.03, 0.22, s.w);
    float bead = (1.0 - smoothstep(0.0, 0.014, rim)) * 0.35 + (1.0 - smoothstep(0.0, 0.05, abs(rim - 0.03 - 0.02 * noise(vAt.xz * 6.0 + uTime * 0.4)))) * 0.10 * smoothstep(-0.01, 0.03, s.x);
    color = mix(color, vec3(0.82, 0.94, 0.98) * (0.55 + 0.45 * n.y), clamp(foam * 0.85 + bead, 0.0, 0.92));
  } else {
    // From below: over the head a window with the whole hall in it, and beyond its rim a mirror.
    vec3 nd = -n;
    vec3 way = refract(-v, nd, ${ETA});
    float c1 = clamp(dot(v, nd), 0.0, 1.0);
    vec3 back = reflect(-v, nd);
    back.y = min(back.y, -0.02);
    // The mirror: the way down again to the walls or the floor, the tiles there and the light on them.
    float tx = back.x > 0.0 ? (uPool.x + uPool.z - vAt.x) / back.x : (uPool.x - vAt.x) / min(back.x, -1e-4);
    float tz = back.z > 0.0 ? (uPool.y + uPool.w - vAt.z) / back.z : (uPool.y - vAt.z) / min(back.z, -1e-4);
    float ty = (bedAt(vAt.x) - vAt.y) / back.y;
    ty = (bedAt(clamp(vAt.x + back.x * ty, uPool.x, uPool.x + uPool.z)) - vAt.y) / back.y;
    float t = min(ty, min(tx, tz));
    vec3 h = vAt + back * t;
    float hd = uLevel - h.y;
    vec2 tile = t == ty ? h.xz : t == tx ? h.zy : h.xy;
    vec2 grid = abs(fract(tile * 16.0) - 0.5);
    // The joints are drawn no finer than the picture can hold: soft as they near a pixel, then none.
    vec2 fine2 = fwidth(tile * 16.0);
    float thin = clamp(max(fine2.x, fine2.y), 0.0, 1.0);
    float grout = smoothstep(0.45 - 0.03 - thin, 0.45 + 0.03 + thin, max(grid.x, grid.y)) * exp(-t * 0.5) * (1.0 - smoothstep(0.10, 0.34, thin));
    vec3 told = mix(vec3(0.30, 0.50, 0.57), vec3(0.10, 0.21, 0.26), grout) * exp(-vec3(0.20, 0.045, 0.04) * hd) * (0.16 + 0.55 * lightAt(h.xz, hd, 1.5)) * (t == ty ? 1.0 : 0.7);
    // Whoever swims under it hangs from it, head down.
    vec4 me = met(vAt, reflect(-v, normalize(vec3(g.x * 0.6, -1.0, g.y * 0.6))), 0.5);
    float gone = distance(vAt.xz, selfStood.xy);
    told = mix(told, me.rgb / max(me.a, 1e-3), me.a);
    vec3 mirror = through(told, mix(t, min(t, gone) * 0.6, me.a), 0.5 * hd) + lampGlow(vAt, back, t);
    float clearer = 0.0;                             // the window is looked through plainer than the mirror
    if (dot(way, way) < 0.01) color = mirror;
    else {
      float c2 = clamp(way.y, 0.0, 1.0);
      float fresnel = 0.02 + 0.98 * pow(1.0 - c2, 4.0);
      vec3 above = hallAt(vAt, way, 0.5) * 1.9 + vec3(0.02, 0.05, 0.05);
      color = mix(above, mirror, fresnel);
      clearer = 1.0 - fresnel;
      color += vec3(0.30, 0.55, 0.62) * exp(-pow((c2 - 0.14) / 0.11, 2.0)) * 0.40;   // the window's rim, where all the horizon is pressed together
    }
    color += vec3(0.35, 0.76, 0.86) * max(0.0, netAt(vAt.xz, 0.0, 1.0) - 1.0) * 0.05;
    color = mix(color, vec3(0.63, 0.85, 0.91), smoothstep(0.12, 0.8, s.w) * 0.6);
    color = through(color, far * mix(0.55, 0.34, clearer), 0.5 * (uLevel - cameraPosition.y)) + lampGlow(cameraPosition, -v, far);
  }
  color += vec3(0.5, 0.02, 0.0) * uBell * 0.10;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const sheetOf = new THREE.PlaneGeometry(wide, deep, ...size.face).rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(sheetOf, face);
  top.name = 'tardis-pool-water';
  top.position.set((rect.x0 + rect.x1) / 2, level, (rect.z0 + rect.z1) / 2);
  top.renderOrder = 2;
  top.frustumCulled = false;
  // It hides what is drawn after it on its far side (the washes of light on the hall's walls).
  top.onBeforeRender = () => { face.depthWrite = true; };
  // Nothing can lie on it: what looks for a floor (eggs/finds.js) takes what is under half there for no floor, drawn
  // yet or not. Its shader does not read this.
  face.opacity = 0.5;
  // Whoever is by it, or under it, stands before them in it (self.js), as in all the ship's water.
  const stood = { sky: '#C4D4E4', side: '#62768C', ground: '#566E7E', strong: 1.2 };      // the hall's lamps over them and the water's own light under
  const sunkIn = { sky: '#BFE8F6', side: '#4F8EAC', ground: '#1C5270', strong: 1.3 };
  Object.assign(face.uniforms, glimpse(top, { normal: [0, 1, 0], at: [(rect.x0 + rect.x1) / 2, level, (rect.z0 + rect.z1) / 2], reach: 5, px: 640, ahead: onWater(top, { under: true }), light: (eye) => (eye.y > level ? stood : sunkIn) }).uniforms);

  ///////////////
  // What hangs and flies in it
  ///////////////

  const points = (count, attributes, vertexShader, fragmentShader, uniforms = {}, blending = THREE.AdditiveBlending) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    for (const [name, n] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * n), n));
    const made = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms: { ...shared, uTall: { value: 800 }, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending, toneMapped: false }));
    made.frustumCulled = false;
    made.renderOrder = 4;
    made.visible = false;
    return made;
  };
  const INSIDE = `float inWater(vec3 p) {
  vec2 in2 = min(p.xz - uPool.xy, uPool.xy + uPool.zw - p.xz);
  float pool = step(0.0, min(in2.x, in2.y)) * step(bedAt(p.x), p.y);
  float room = step(length(p.xz - vec2(${f(chamber.at[0])}, ${f(chamber.at[1])})), ${f(chamber.r)}) * step(${f(chamber.floor)}, p.y) * step(p.y, ${f(chamber.top)});
  return max(pool, room) * step(p.y, uLevel);
}`;
  // Motes: always the same few hundred about the eye, wherever it goes, bright where a shaft takes them.
  const motes = points(plain ? 120 : 340, { aSeed: 4 }, `
attribute vec4 aSeed;
uniform float uTall;
varying float vLit;
${LIGHT}
${INSIDE}
void main() {
  vec3 box = vec3(5.0);
  vec3 drift = vec3(sin(uTime * 0.11 + aSeed.w * 40.0) * 0.4, uTime * 0.012 * (aSeed.w - 0.3), cos(uTime * 0.09 + aSeed.w * 70.0) * 0.4);
  vec3 p = cameraPosition + (fract(aSeed.xyz + (drift - cameraPosition) / box) - 0.5) * box;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = uLevel - p.y;
  float c = lightAt(p.xz, d, 1.0);
  vLit = inWater(p) * uEyeWet * smoothstep(0.25, 0.7, -mv.z) * (1.0 - smoothstep(1.8, 2.5, -mv.z)) * (0.05 + 0.30 * c * c * exp(-d * 0.2));
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uTall * (0.0035 + 0.005 * aSeed.w * aSeed.w) / max(-mv.z, 0.1), 1.0, 11.0);
}`, `
varying float vLit;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  gl_FragColor = vec4(vec3(0.74, 0.97, 1.0) * vLit * (1.0 - r), 1.0);
}`);
  {
    const seed = motes.geometry.attributes.aSeed.array;
    for (let i = 0; i < seed.length; i += 1) seed[i] = (Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1 + (Math.sin(i * 12.9898 + 4.1) < 0 ? 1 : 0);
  }
  // Bubbles: each let go somewhere at some time, rising as it wavers until the surface or a ceiling.
  const BUBBLES = plain ? 140 : 360;
  const bubbles = points(BUBBLES, { aFrom: 3, aMade: 4 }, `
attribute vec3 aFrom;
attribute vec4 aMade;
uniform float uTall;
varying float vShow;
varying float vSeed;
${LIGHT}
void main() {
  float age = uTime - aMade.x;
  float speed = 0.24 + 7.0 * aMade.y;
  float rise = speed * (age - 0.35 * (1.0 - exp(-age * 2.8)));
  vec3 p = aFrom + vec3(0.0, rise, 0.0);
  float sway = min(1.0, age) * (0.02 + 1.4 * aMade.y);
  p.x += sin(age * (5.0 + 3.0 * aMade.z) + aMade.z * 40.0) * sway;
  p.z += cos(age * (4.4 + 3.0 * aMade.z) + aMade.z * 70.0) * sway;
  vShow = step(0.0, age) * step(age, 14.0) * step(p.y, aMade.w) * step(0.0001, aMade.y);
  vSeed = aMade.z;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = vShow > 0.5 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = clamp(uTall * aMade.y * 2.0 * 0.83 / max(-mv.z, 0.05), 1.0, 90.0);
  vShow *= mix(0.35, 1.0, uEyeWet) * exp(-max(-mv.z, 0.0) * 0.14);
}`, `
varying float vShow;
varying float vSeed;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y *= 1.15 + 0.15 * sin(vSeed * 30.0);           // flattened a little, never past its square
  float r = length(p);
  if (r > 1.0) discard;
  // A shell of light: dark in the middle, silver at the rim, the window on its crown and a spark below.
  float rim = smoothstep(0.62, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
  float crown = 1.0 - smoothstep(0.10, 0.30, length(p - vec2(-0.22, -0.46)));
  float foot = (1.0 - smoothstep(0.05, 0.34, length((p - vec2(0.15, 0.62)) * vec2(0.6, 1.4)))) * 0.45;
  gl_FragColor = vec4((vec3(0.50, 0.82, 0.92) * rim * 0.75 + vec3(0.95, 1.0, 0.98) * (crown * 0.85 + foot) + vec3(0.03, 0.09, 0.09)) * vShow, 1.0);
}`);
  bubbles.layers.enable(SUNK);                      // seen through the surface as well
  // Spray: thrown up and falling back.
  const SPRAY = plain ? 120 : 420;
  const spray = points(SPRAY, { aFrom: 3, aGoes: 3, aMade: 2 }, `
attribute vec3 aFrom;
attribute vec3 aGoes;
attribute vec2 aMade;
uniform float uTall;
varying float vShow;
${LIGHT}
void main() {
  float age = uTime - aMade.x;
  vec3 p = aFrom + aGoes * age + vec3(0.0, -4.9 * age * age, 0.0);
  vShow = step(0.0, age) * step(age, 2.5) * step(uLevel - 0.03, p.y) * step(0.0001, aMade.y);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = vShow > 0.5 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = clamp(uTall * aMade.y * 1.7 / max(-mv.z, 0.05), 1.0, 46.0);
}`, `
varying float vShow;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float lit = 0.22 + 0.5 * smoothstep(0.5, 1.0, r) + 1.2 * (1.0 - smoothstep(0.1, 0.38, length(p + vec2(0.3, 0.4))));
  gl_FragColor = vec4(vec3(0.72, 0.93, 0.92) * lit, 0.75 * vShow * (1.0 - smoothstep(0.8, 1.0, r)));
}`, {}, THREE.NormalBlending);

  ///////////////
  // The view itself
  ///////////////

  // Laid over the whole picture while the eye is in the water or has just come out of it: the shafts of
  // light, the water's edge across the view with its lens, the drops that run off, and the last of a breath.
  let frame = null;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...shared, tFrame: { value: null }, uTan: { value: new THREE.Vector2(1, 1) }, uDrip: { value: 0 }, uFaint: { value: 0 }, uHeart: { value: 0 }, uCalm: { value: 0 }, uNear: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
varying vec2 vUv;
uniform sampler2D tFrame;
uniform vec2 uTan;
uniform float uDrip;
uniform float uFaint;
uniform float uHeart;
uniform float uCalm;
uniform float uNear;
${LIGHT}
float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float stands(vec2 p) { return uLevel + textureLod(tSurf, clamp((p - uPool.xy) / uPool.zw, 0.0, 1.0), 0.0).r; }
// A drop's lens on the glass of the view: how far it throws the picture aside, and its edge. Each cell
// has one, running down by fits and starts with a trail of beads behind it.
vec3 drops(vec2 uv, float t, float share) {
  vec2 cells = vec2(6.0 * uTan.x / uTan.y, 2.0);
  uv.y += t * 0.22;
  vec2 g = uv * cells;
  float col = floor(g.x);
  g.y += hash(vec2(col, 3.0)) * 7.0;
  vec2 id = floor(g);
  vec2 q = fract(g) - 0.5;
  float own = hash(id + 0.7);
  if (own > share) return vec3(0.0);
  float s = fract(t * 0.45 + own * 9.0);
  float x = (hash(id + 2.3) - 0.5) * 0.6 + 0.06 * sin(uv.y * 40.0 + own * 6.0);
  float y = 0.42 - smoothstep(0.0, 1.0, s) * 0.84;
  vec2 to = (q - vec2(x, y)) * vec2(1.0, cells.x / cells.y);
  float big = 0.13 + 0.15 * hash(id + 5.1);
  float r = length(to * vec2(1.0, 0.86 + 0.14 * step(0.0, to.y)));
  float in1 = 1.0 - smoothstep(big * 0.72, big, r);
  vec2 bead = vec2(q.x - x, (fract(q.y * 9.0) - 0.5) / 9.0) * vec2(1.0, cells.x / cells.y);
  float in2 = (1.0 - smoothstep(0.02, 0.045, length(bead))) * step(y, q.y) * (1.0 - smoothstep(0.0, 0.6, q.y - y));
  return vec3((to * in1 / big + bead * in2 * 14.0) * -0.045, in1 * (0.35 + 0.65 * r / big));
}
void main() {
  vec3 ray = transpose(mat3(viewMatrix)) * vec3((vUv * 2.0 - 1.0) * uTan, -1.0);
  vec3 at = cameraPosition + ray * 0.11;
  float over = (at.y - stands(at.xz)) * uNear + (1.0 - uNear) * (uEyeWet > 0.5 ? -1.0 : 1.0);
  float under = 1.0 - smoothstep(-0.0004, 0.0004, over);
  float moves = 1.0 - uCalm;
  vec2 off = vec2(0.0);
  // Under the water the picture itself sways a little.
  off += under * moves * vec2(sin(vUv.y * 17.0 + uTime * 1.3), cos(vUv.x * 13.0 - uTime * 1.1)) * 0.0022;
  // The lens of water along its edge, drawn up the glass.
  float lip = exp(-abs(over) / 0.0030) * uNear;
  off.y += sign(over) * lip * 0.055;
  off.x += sin(vUv.x * 60.0 + uTime * 2.0) * lip * 0.006;
  float edge = 0.0;
  if (uDrip > 0.0) {
    // First a sheet of water sliding down off the whole view, then drops.
    float sheet = smoothstep(0.55, 1.0, uDrip) * moves * (1.0 - under);
    float runs = sin(vUv.x * 23.0 + 4.0 * sin(vUv.x * 9.0) + uTime) * 0.5 + 0.5;
    float line = smoothstep(0.0, 0.5, (1.0 - uDrip) * 2.6 + runs * 0.35 - (1.0 - vUv.y) );
    off += sheet * (1.0 - line) * vec2(sin(vUv.y * 9.0 + runs * 5.0) * 0.018, cos(vUv.x * 31.0 + vUv.y * 6.0) * 0.022);
    vec3 a = drops(vUv, uTime * moves, uDrip * 0.85);
    vec3 b = drops(vUv * 1.9 + 3.7, uTime * 0.8 * moves + 2.0, uDrip * 0.6);
    off += (a.xy + b.xy * 0.6) * (1.0 - under);
    edge = (a.z + b.z * 0.7) * (1.0 - under);
  }
  vec2 uv = clamp(vUv + off, 0.001, 0.999);
  vec3 c = texture2D(tFrame, uv).rgb;
  // The edge of the view softens as the breath runs out.
  float out1 = smoothstep(0.42, 1.05, length((vUv - 0.5) * vec2(1.7, 1.5)));
  float faint = uFaint * out1;
  if (faint > 0.01) {
    vec3 sum = c;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.3999;
      sum += texture2D(tFrame, clamp(uv + vec2(cos(a), sin(a) * uTan.x / uTan.y) * 0.0065 * sqrt(float(i) + 1.0) * faint * (1.0 + 0.3 * uHeart * moves), 0.001, 0.999)).rgb;
    }
    c = mix(sum / 13.0, vec3(0.008, 0.07, 0.10), faint * (0.62 + 0.14 * uHeart * moves));
  }
  c += edge * vec3(0.05, 0.09, 0.09) * smoothstep(0.2, 0.9, edge);
  if (under > 0.0) {
    // The shafts: the waves' light met along the way from the eye, brighter looking up into them.
    vec3 rd = normalize(ray);
    float far = 7.5;
    if (rd.y > 0.001) far = min(far, (uLevel - cameraPosition.y) / rd.y);
    float tx = rd.x > 0.0 ? (uPool.x + uPool.z - cameraPosition.x) / rd.x : (uPool.x - cameraPosition.x) / min(rd.x, -1e-4);
    float tz = rd.z > 0.0 ? (uPool.y + uPool.w - cameraPosition.z) / rd.z : (uPool.y - cameraPosition.z) / min(rd.z, -1e-4);
    vec2 in2 = min(cameraPosition.xz - uPool.xy, uPool.xy + uPool.zw - cameraPosition.xz);
    if (min(in2.x, in2.y) > 0.0) far = min(far, min(tx, tz));
    float step1 = max(far, 0.0) / ${f(size.rays)};
    float t = step1 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sum = 0.0;
    for (int i = 0; i < ${size.rays}; i++) {
      vec3 p = cameraPosition + rd * t;
      float d = uLevel - p.y;
      if (d < 0.0 || p.y < bedAt(p.x)) break;
      vec2 from = p.xz + vec2(0.24, 0.13) * d;      // the light comes in a little aslant
      float c1 = netAt(from, 1.0, 3.8);
      vec2 in3 = min(from - uPool.xy, uPool.xy + uPool.zw - from);
      sum += smoothstep(0.95, 1.75, c1) * exp(-0.30 * d - 0.14 * t) * smoothstep(0.0, 0.3, min(in3.x, in3.y)) * step1;
      t += step1;
    }
    float up = 0.55 + 0.9 * smoothstep(-0.3, 0.9, rd.y);
    c += uFall * vec3(0.34, 0.58, 0.62) * (1.0 - exp(-sum * 0.55)) * up * under * (1.0 - 0.6 * c);
    c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.28, 0.58, 0.14))), c, 1.0 + 0.30 * under));
    c *= 1.0 - 0.28 * under * smoothstep(0.35, 1.1, length((vUv - 0.5) * vec2(1.6, 1.4)));
  }
  // The edge itself: a dark line where the light is thrown aside, a bright one above it.
  c = mix(c, vec3(0.02, 0.18, 0.26), exp(-pow((over + 0.0011) / 0.0010, 2.0)) * 0.55 * uNear);
  c += vec3(0.57, 0.83, 0.90) * exp(-pow((over - 0.0004) / 0.0005, 2.0)) * 0.55 * uNear;
  gl_FragColor = vec4(c, 1.0);
}`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  veil.name = 'tardis-pool-veil';
  veil.frustumCulled = false;
  veil.renderOrder = 1000;
  veil.visible = false;
  const buffer = new THREE.Vector2();
  veil.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(buffer);
    if (!frame || frame.image.width !== buffer.x || frame.image.height !== buffer.y) {
      frame?.dispose();
      frame = new THREE.FramebufferTexture(buffer.x, buffer.y);
      frame.minFilter = frame.magFilter = THREE.LinearFilter;
      veil.material.uniforms.tFrame.value = frame;
    }
    if (!renderer.getRenderTarget()) renderer.copyFramebufferToTexture(frame);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    veil.material.uniforms.uTan.value.set(tan * camera.aspect, tan);
  };

  ///////////////
  // A frame's work
  ///////////////

  const falling = [];                               // what is still to be let into the water: [x, z, radius, height]
  const drop = (x, z, r, h) => { if (falling.length < 90) falling.push([x, z, r, h]); };
  let nearby = true;
  const sight = new THREE.Frustum();
  const viewing = new THREE.Matrix4();
  const whole = new THREE.Box3(new THREE.Vector3(rect.x0, level - 0.4, rect.z0), new THREE.Vector3(rect.x1, level + 0.4, rect.z1));
  let owed = 0;                                     // seconds of waves still to be run
  let fresh = false;
  let odd = 0;
  let gathered = false;                                 // whether the light has been gathered at all
  let since = 0;                                    // seconds since it last was
  let passed = 0;                                   // and since the last frame's work
  let takeHall = 0;                                 // seconds until the hall is taken again, from a list of times
  const takes = [0, 1.5, 4, 9, 20];
  let turnTo = 0;                                   // the side of it taken next
  let turned = 0;                                   // seconds since one was
  let lit = false;

  function work(renderer, scene, camera) {
    if (!fresh) return;
    fresh = false;
    if (!lit) {
      scene.traverse((o) => o.isLight && o.layers.enable(SUNK));
      lit = true;
    }
    const was = { target: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(), clear: renderer.autoClear, alpha: renderer.getClearAlpha(), color: renderer.getClearColor(new THREE.Color()), auto: scene.matrixWorldAutoUpdate, back: scene.background, shadows: renderer.shadowMap.autoUpdate };
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    const paint = (material, to) => {
      quad.material = material;
      renderer.setRenderTarget(to);
      renderer.render(flat, square);
    };
    const step = 1 / size.steps;
    // Seen only from the next room the waves are run every third frame; a pool out of view asks no picture
    // of what is in it.
    odd += 1;
    const full = nearby || odd % 3 === 0;
    let n = 0;
    while (full && owed >= step && n < size.steps / 15) {
      for (const at of waves.uniforms.uDrops.value) {
        const next = falling.shift();
        if (next) at.set(...next);
        else at.set(0, 0, 0, 0);
      }
      waves.uniforms.tWas.value = state[0].texture;
      paint(waves, state[1]);
      state = [state[1], state[0]];
      owed -= step;
      n += 1;
    }
    if (owed > step) owed = 0;
    shared.tState.value = state[0].texture;
    // The sheet of light is gathered no more than sixty times a second, however fast the picture is drawn;
    // at the lowest level, thirty.
    if (n || !gathered) {
      laying.uniforms.tWas.value = state[0].texture;
      paint(laying, surf);
    }
    since += passed;
    passed = 0;
    if (!gathered || (n && since > (plain ? 0.03 : 0.0145))) {
      gathered = true;
      since = 0;
      renderer.setRenderTarget(net);
      renderer.render(lightScene, square);
    }
    scene.matrixWorldAutoUpdate = false;
    const all = takes.length > 0 && takeHall >= takes[0];
    if (all || (!takes.length && nearby && turned > 2)) {
      if (all) takes.shift();
      const hidden = [top, veil, motes, bubbles, spray, ...hall.leave].filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
      scene.background = null;
      eyeOf.updateMatrixWorld(true);
      if (all) eyeOf.update(renderer, scene);
      else {
        // Then a side at a time, as the light in the hall goes on.
        cube.texture.generateMipmaps = turnTo === 5;
        renderer.setRenderTarget(cube, turnTo);
        renderer.render(scene, eyeOf.children[turnTo]);
        cube.texture.generateMipmaps = true;
        turnTo = (turnTo + 1) % 6;
        turned = 0;
      }
      scene.background = was.back;
      for (const o of hidden) o.visible = true;
    }
    // What is under the water, as it is seen from over it.
    renderer.getDrawingBufferSize(buffer);
    face.uniforms.uSize.value.copy(buffer);
    face.uniforms.uFocal.value = camera.projectionMatrix.elements[5];
    for (const each of [motes, bubbles, spray]) each.material.uniforms.uTall.value = buffer.y;
    sight.setFromProjectionMatrix(viewing.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (camera.position.y > shared.uEyeLevel.value - 0.02 && sight.intersectsBox(whole)) {
      const [w, h] = [Math.max(4, Math.round(buffer.x * size.sunk)), Math.max(4, Math.round(buffer.y * size.sunk))];
      if (sunk.width !== w || sunk.height !== h) sunk.setSize(w, h);
      const layers = camera.layers.mask;
      camera.layers.set(SUNK);
      scene.background = null;
      shared.uBent.value = 1;
      renderer.setRenderTarget(sunk);
      renderer.render(scene, camera);
      shared.uBent.value = 0;
      scene.background = was.back;
      camera.layers.mask = layers;
    }
    scene.matrixWorldAutoUpdate = was.auto;
    renderer.shadowMap.autoUpdate = was.shadows;
    renderer.setClearColor(was.color, was.alpha);
    renderer.autoClear = was.clear;
    renderer.setRenderTarget(was.target, was.face, was.mip);
  }
  // Drawn before anything else of the room, and nothing itself: it is where the frame's work is done.
  const pump = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  pump.name = 'tardis-pool-pump';
  pump.frustumCulled = false;
  pump.renderOrder = -1000;
  pump.onBeforeRender = work;

  // Bubbles and spray are kept in rings: the oldest makes way.
  let bubbleAt = 0;
  let sprayAt = 0;
  const give = (points3, name, i, values) => {
    const attribute = points3.geometry.attributes[name];
    attribute.array.set(values, i * attribute.itemSize);
    attribute.needsUpdate = true;
  };
  let seed = 20051;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };   // the same luck every time
  function puff(count, [x, y, z], { spread = 0.06, small = 0.002, big = 0.009, over = 0.3, ceil = level - 0.01 } = {}) {
    for (let k = 0; k < count; k += 1) {
      const i = bubbleAt;
      bubbleAt = (bubbleAt + 1) % BUBBLES;
      give(bubbles, 'aFrom', i, [x + (rand() - 0.5) * 2 * spread, y + (rand() - 0.5) * 2 * spread, z + (rand() - 0.5) * 2 * spread]);
      give(bubbles, 'aMade', i, [shared.uTime.value + rand() * over, small + (big - small) * rand() ** 2.2, rand(), ceil]);
    }
  }
  function throwUp(count, [x, z], speed, wideness = 0.6) {
    for (let k = 0; k < count; k += 1) {
      const i = sprayAt;
      sprayAt = (sprayAt + 1) % SPRAY;
      const a = rand() * Math.PI * 2;
      const lean = wideness * (0.3 + 0.7 * rand());
      const v = speed * (0.35 + 0.65 * rand());
      const r = 0.05 + 0.22 * rand();
      give(spray, 'aFrom', i, [x + Math.sin(a) * r, level + 0.01, z + Math.cos(a) * r]);
      give(spray, 'aGoes', i, [Math.sin(a) * v * lean, v, Math.cos(a) * v * lean]);
      give(spray, 'aMade', i, [shared.uTime.value + rand() * 0.07, 0.003 + 0.011 * rand() ** 3]);
      // A few of them ring where they come down.
      if (k % 7 === 0) landing.push([shared.uTime.value + (2 * v) / 9.8, x + (Math.sin(a) * v * lean * 2 * v) / 9.8, z + (Math.cos(a) * v * lean * 2 * v) / 9.8]);
    }
  }
  const landing = [];

  return {
    shared, soak, LIGHT, drop, puff, throwUp, swellAt, rand,
    meshes: [pump, top, motes, bubbles, spray, veil],
    top, veil, waves, laying, face, motes, bubbles, spray,
    // A frame on: `t` the room's time, `eye` { x, y, z }, `body` who moves through the water:
    // [x, z, vx, vz], `guest` who the water leans to: [x, z, r, height],
    // `here` whether the owner is in the hall itself.
    tick(t, dt, { eye, body = null, second = null, guest = null, stir = 1, here = true }) {
      nearby = here;
      shared.uTime.value = t;
      waves.uniforms.uT.value = t;
      waves.uniforms.uStir.value = stir;
      owed = Math.min(0.2, owed + dt);
      passed += dt;
      takeHall += dt;
      turned += dt;
      // The sun over the hall whitens and warms what the waves throw about, the great world cools it, and with
      // neither up it is the lamps' alone.
      const { sun, sunTint, body: world, bodyTint } = hall.space.light;
      const [day, night] = [sun.w * climb(0.05, 0.6, sun.y), world.w * climb(-0.1, 0.7, world.y)];
      shared.uFall.value.setRGB(0.70, 0.74, 0.78);
      for (const c of ['r', 'g', 'b']) shared.uFall.value[c] += sunTint[c] * 0.75 * day + bodyTint[c] * 0.40 * night;
      waves.uniforms.uBody.value[0].set(...(body ?? [0, 0, 0, 0]));
      waves.uniforms.uBody.value[1].set(...(second ?? [0, 0, 0, 0]));
      if (guest) laying.uniforms.uGuest.value.set(...guest);
      for (let i = landing.length - 1; i >= 0; i -= 1) {
        if (landing[i][0] > t) continue;
        drop(landing[i][1], landing[i][2], 0.07, -0.012);
        landing.splice(i, 1);
      }
      fresh = true;
      const inside = eye.x > rect.x0 && eye.x < rect.x1 && eye.z > rect.z0 && eye.z < rect.z1;
      const lap = inside ? swellAt(eye.x, eye.z, t, stir) : 0;
      shared.uEyeLevel.value = level + lap;
    },
  };
}
