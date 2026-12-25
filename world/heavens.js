// The heavens, as the hangar's window and every ship's voyage show them: a sky baked once
// from a galaxy's band, its core and its nebulae; steady stars; suns with their glow; and
// worlds lit the way light really falls: a soft terminator, the limb darker than the middle,
// air glowing at the rim and brightest with the sun behind; rings round their world's
// equator, shadowed by it and throwing their own shadow across its clouds; moons that go dark
// in their world's shadow and lay a spot of shadow on it when they cross the sun; and rocks,
// each going round at the speed its distance gives it. space.js lays out the hangar's
// system from these, cosmos.js each voyage's.
import { THREE } from '../storyboard/rig.js';
import { has, piece } from './blender/models.js';

export const TAU = Math.PI * 2;

// Numbers that look like chance and are the same every time for one seed.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const NOISE = `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 7; i++) { s += a * noise(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
`;

// ---- the sky ----

// The sky along a direction: the galaxy's band round the plane whose normal is `band`, its
// core glowing toward `core`, dark dust down the band's middle, and up to four nebulae.
const SKY_SHADER = `
uniform vec3 band; uniform vec3 core; uniform vec3 cool; uniform vec3 warm; uniform vec3 deep; uniform float glow;
uniform vec4 nebula[4]; uniform vec3 nebulaColor[4];
varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = dot(d, band);
  float warp = fbm(d * 2.2) - 0.5;
  float width = 0.15 + 0.05 * warp;
  float along = exp(-pow((h + 0.05 * warp) / width, 2.0));
  float c = max(dot(d, core), 0.0);
  float bulge = pow(c, 6.0) * exp(-pow(h / 0.32, 2.0));
  float clouds = fbm(d * 5.0 + 11.0);
  float dust = smoothstep(0.42, 0.66, fbm(d * 9.0 + vec3(4.0, 1.0, 7.0))) * exp(-pow((h - 0.02 * warp) / 0.06, 2.0));
  float light = (along * (0.35 + 0.9 * clouds) * (0.55 + 0.9 * pow(c, 2.0)) + bulge * 1.6) * glow;
  light *= 1.0 - 0.85 * dust;
  vec3 col = deep + light * mix(cool, warm, pow(c, 1.5));
  for (int i = 0; i < 4; i++) {
    float m = smoothstep(1.0 - nebula[i].w, 1.0, dot(d, normalize(nebula[i].xyz))) * fbm(d * (3.6 + 0.8 * float(i)) + 2.0 + 7.0 * float(i));
    col += pow(m, 1.65) * nebulaColor[i];
  }
  col += (hash(d * 1700.0) - 0.5) / 255.0;                    // a grain of dither, so the dark never bands
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

// Draw the sky once into a cube and return it, for a scene's background. `look` gives band and
// core (directions), cool, warm and deep (colours), glow, and nebulae: [{ dir, size, color }].
export function bakeSky(renderer, look, size = 1024) {
  const nebulae = [...(look.nebulae ?? [])].slice(0, 4);
  while (nebulae.length < 4) nebulae.push({ dir: [0, 1, 0], size: 0.01, color: [0, 0, 0] });
  const material = new THREE.ShaderMaterial({
    uniforms: {
      band: { value: new THREE.Vector3(...look.band).normalize() },
      core: { value: new THREE.Vector3(...look.core).normalize() },
      cool: { value: new THREE.Vector3(...(look.cool ?? [0.04, 0.052, 0.078])) },
      warm: { value: new THREE.Vector3(...(look.warm ?? [0.11, 0.085, 0.058])) },
      deep: { value: new THREE.Vector3(...(look.deep ?? [0.0035, 0.005, 0.011])) },
      glow: { value: look.glow ?? 1 },
      nebula: { value: nebulae.map((item) => new THREE.Vector4(...item.dir, item.size)) },
      nebulaColor: { value: nebulae.map((item) => new THREE.Vector3(...item.color)) },
    },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SKY_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), material));
  const eye = new THREE.CubeCamera(0.1, 100, target);
  const tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  eye.update(renderer, room);
  renderer.toneMapping = tone;
  room.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  return target.texture;
}

// ---- weather ----

// A world's clouds, drawn once into a cube as one height a direction, 0 clear to 1 the tallest:
// fronts drawn out by the turning and curled by the wind, broken finer and finer. `cover` is how
// much of the world they hide, `streak` how far they are drawn out along its latitudes. The
// shell (cloudShell) stands them up from it and the ground takes their shadow from it.
export function bakeWeather(renderer, { seed = 0, cover = 0.7, streak = 1.6 }, size = 1024) {
  const material = new THREE.ShaderMaterial({
    uniforms: { seed: { value: seed }, cover: { value: cover }, streak: { value: streak } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
uniform float seed; uniform float cover; uniform float streak; varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  vec3 s = d + seed;
  vec3 wind = vec3(fbm(s * 2.3), fbm(s * 2.3 + 5.2), fbm(s * 2.3 + 9.7)) - 0.5;
  vec3 curl = vec3(fbm(s * 9.0 + 1.7), fbm(s * 9.0 + 6.1), fbm(s * 9.0 + 3.3)) - 0.5;
  vec3 q = s + 0.55 * wind + 0.07 * curl;
  q.y *= streak;
  float f = 0.42 * fbm(q * 3.4) + 0.33 * fbm(q * 11.0 + 4.0) + 0.25 * fbm(q * 43.0 + 8.0);
  float low = mix(0.62, 0.36, cover);
  gl_FragColor = vec4(smoothstep(low, low + 0.26, f), 0.0, 0.0, 1.0);
}`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const room = new THREE.Scene();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), material);
  room.add(ball);
  const tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  new THREE.CubeCamera(0.1, 100, target).update(renderer, room);
  renderer.toneMapping = tone;
  ball.geometry.dispose();
  material.dispose();
  return target;
}

// ---- stars and suns ----

// Steady stars (nothing out here makes them twinkle), each its own size, brightness and
// warmth: most faint, a few bright, many more along the band than away from it. `lean` tints
// them toward a colour by that much.
export function steadyStars({ count, radius, band, seed, lean = null, leanBy = 0 }) {
  const rand = seeded(seed);
  const axis = new THREE.Vector3(...band).normalize();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const d = new THREE.Vector3();
  const warm = [new THREE.Color('#9DB8FF'), new THREE.Color('#DDE8FF'), new THREE.Color('#FFF4E2'), new THREE.Color('#FFD7A8')];
  const toward = lean ? new THREE.Color(lean) : null;
  const tint = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    for (;;) {
      d.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      const l = d.length();
      if (l < 0.05 || l > 1) continue;
      d.divideScalar(l);
      if (i % 2 === 0 || rand() < Math.exp(-((d.dot(axis) / 0.22) ** 2))) break;
    }
    d.multiplyScalar(radius);
    pos.set([d.x, d.y, d.z], i * 3);
    const bright = rand() ** 7;
    tint.copy(warm[Math.min(3, Math.floor(rand() ** 1.6 * 4))]);
    if (toward) tint.lerp(toward, leanBy * rand());
    const light = 0.22 + 1.3 * bright;
    col.set([tint.r * light, tint.g * light, tint.b * light], i * 3);
    size[i] = 1.1 + 4.6 * bright;
    rand();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { scale: { value: 1 } },
    vertexShader: `
uniform float scale;
attribute vec3 color; attribute float size;
varying vec3 vColor;
void main() {
  vColor = color;
  gl_PointSize = size * scale;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
varying vec3 vColor;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p) * 2.0;
  float a = exp(-r * r * 4.5) + 0.35 * exp(-r * r * 40.0);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * a, a);
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = -10;
  return points;
}

const glows = new Map();
// A round glow, `light(r)` as bright `r` of the way out from its middle, 0 at its edge. The light is
// kept in the colour, not the alpha, whose faintest step would already show as a grey disc.
function glowTexture(key, light) {
  if (glows.has(key)) return glows.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  const shade = new THREE.Color();
  for (let i = 0; i <= 64; i += 1) grad.addColorStop(i / 64, `#${shade.setScalar(Math.min(1, Math.max(0, light(i / 64)))).getHexString()}`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  glows.set(key, texture);
  return texture;
}

// A sun: a white-hot disc in a glow of its own colour that falls away as light does, to nothing,
// `size` across. Returns the group, to be placed where it hangs.
export function sunGlow(color = '#FFE6CC', size = 150) {
  const group = new THREE.Group();
  const halo = glowTexture('halo', (r) => (0.5 * (1 - r * r) ** 2) / (1 + (r / 0.07) ** 2));
  const disc = glowTexture('disc', (r) => (r < 0.24 ? 1 : Math.exp(-(((r - 0.24) / 0.24) ** 2)) * (1 - r ** 4)));
  for (const [map, scale, tint] of [[halo, size * 6, color], [disc, size, '#FFFFFF']]) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    sprite.scale.setScalar(scale);
    sprite.renderOrder = -9;
    group.add(sprite);
  }
  return group;
}

// A comet's tail on the sky, one soft ribbon of light: a thin straight blue strand of gas, and a pale
// fan of dust that opens and falls a little behind it, both brightest at the head and gone at the end.
// `lay(at, wide, bright)` lays it out, `at(k, into)` the point a share k down it and `wide` half its
// width at its end.
const TAIL = 32;
export function cometTail(blue = '#8FC4FF', pale = '#FFF1DC') {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((TAIL + 1) * 6), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: TAIL + 1 }, (_, i) => [-1, i / TAIL, 1, i / TAIL]).flat(), 2));
  geometry.setIndex(Array.from({ length: TAIL }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat());
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { blue: { value: new THREE.Color(blue) }, pale: { value: new THREE.Color(pale) }, bright: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 blue; uniform vec3 pale; uniform float bright; varying vec2 vAt;
      void main() {
        float k = clamp(vAt.y, 0.0, 1.0), wide = 0.09 + 0.91 * pow(k, 0.8);
        float edge = (1.0 - vAt.x * vAt.x) * (1.0 - vAt.x * vAt.x), down = (1.0 - k) * (1.0 - k);
        float gas = vAt.x * wide / (0.03 + 0.05 * k), dust = (vAt.x - 0.34 * k) / 0.42;
        vec3 light = blue * exp(-gas * gas) * down * (0.1 + 0.3 * exp(-k * 4.0));
        light += pale * exp(-dust * dust) * edge * down * (0.05 + 0.2 * exp(-k * 3.5) + 0.45 * exp(-k * 16.0));
        gl_FragColor = vec4(light * bright, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  }));
  mesh.name = 'comet tail';
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  const [head, end, side, spot] = Array.from({ length: 4 }, () => new THREE.Vector3());
  return {
    mesh,
    lay(at, wide, bright = 1) {
      mesh.material.uniforms.bright.value = bright;
      at(0, head);
      at(1, end);
      side.crossVectors(head, end.sub(head));
      if (side.lengthSq() < 1e-6 * head.lengthSq()) side.set(head.y, -head.x, 0);   // pointing straight at the eye
      side.normalize();
      const { position } = geometry.attributes;
      for (let i = 0; i <= TAIL; i += 1) {
        const k = i / TAIL;
        at(k, spot);
        const w = wide * (0.09 + 0.91 * k ** 0.8);
        position.setXYZ(2 * i, spot.x - side.x * w, spot.y - side.y * w, spot.z - side.z * w);
        position.setXYZ(2 * i + 1, spot.x + side.x * w, spot.y + side.y * w, spot.z + side.z * w);
      }
      position.needsUpdate = true;
    },
  };
}

// ---- light and shadow between bodies ----

// What every lit body knows: where the sun is and its colour (and a second's, dark when there
// is none), its world's middle, axis and size, the ring's edges and make-up, and the moons,
// each as its middle and radius (radius 0 for none).
export function lightOf({ sun, sunColor = '#FFFFFF', sun2 = null, sun2Color = '#000000', centre, axis, planet, ringIn = 0, ringOut = 0, ringMap = null, moons = 2 }) {
  return {
    sun: { value: sun.clone().normalize() },
    sunColor: { value: new THREE.Color(sunColor) },
    sun2: { value: (sun2 ?? sun).clone().normalize() },
    sun2Color: { value: new THREE.Color(sun2 ? sun2Color : '#000000') },
    centre: { value: centre.clone() },
    axis: { value: axis.clone().normalize() },
    planet: { value: planet },
    ringIn: { value: ringIn },
    ringOut: { value: ringOut },
    ringMap: { value: ringMap ?? blank() },
    moons: { value: Array.from({ length: moons }, () => new THREE.Vector4(0, 0, 0, 0)) },
  };
}

let none = null;
function blank() {
  none ??= new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  none.needsUpdate = true;
  return none;
}

export const SHADE = (moons) => `
#define MOONS ${moons}
uniform vec3 sun; uniform vec3 sunColor; uniform vec3 sun2; uniform vec3 sun2Color;
uniform vec3 centre; uniform vec3 axis; uniform float planet;
uniform float ringIn; uniform float ringOut; uniform sampler2D ringMap; uniform vec4 moons[MOONS];
// How much of the sun a sphere at c, radius r, leaves to p: a soft-edged disc of shadow.
float sphereShade(vec3 p, vec3 c, float r) {
  if (r <= 0.0) return 1.0;
  vec3 m = c - p;
  float along = dot(m, sun);
  if (along <= 0.0) return 1.0;
  return smoothstep(r * 0.9, r * 1.08, length(m - along * sun));
}
float moonsShade(vec3 p) {
  float s = 1.0;
  for (int i = 0; i < MOONS; i++) s *= sphereShade(p, moons[i].xyz, moons[i].w);
  return s;
}
// How much the ring lets through toward the sun from p.
float ringShade(vec3 p) {
  if (ringOut <= 0.0) return 1.0;
  float den = dot(sun, axis);
  if (abs(den) < 1e-4) return 1.0;
  float t = -dot(p - centre, axis) / den;
  if (t <= 0.0) return 1.0;
  float u = (length(p + t * sun - centre) - ringIn) / (ringOut - ringIn);
  if (u < 0.0 || u > 1.0) return 1.0;
  return 1.0 - 0.82 * texture2D(ringMap, vec2(u, 0.5)).a;
}
`;

export const BODY_VERTEX = `
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
void main() {
  vObj = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// The light on a body at a point: the sun's (soft at the terminator, darker toward the limb,
// shaded by the ring and the moons, and by the world itself for a moon) and the second sun's.
export const DAYLIGHT = `
vec3 daylight(vec3 n, vec3 v, vec3 p, float soft, float limb, bool moon) {
  float day = smoothstep(-soft * 0.3, soft, dot(n, sun)) * pow(max(dot(n, v), 0.0), limb);
  day *= ringShade(p) * moonsShade(p);
  if (moon) day *= sphereShade(p, centre, planet);
  float day2 = max(dot(n, sun2), 0.0) * pow(max(dot(n, v), 0.0), limb);
  return sunColor * day + sun2Color * day2;
}
`;

// The height of the ground at p on a unit sphere (0 low, about 1 high): ridged mountains as
// tall as `rough` says, and craters, bowls with a raised rim, as many as `pits` says.
const RELIEF = `
float ridged(vec3 p) {
  float a = 0.5; float s = 0.0;
  for (int i = 0; i < 5; i++) { float k = 1.0 - abs(2.0 * noise(p) - 1.0); s += a * k * k; p = p * 2.07 + 1.7; a *= 0.5; }
  return s;
}
float craters(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); float h = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 c = g + vec3(hash(i + g), hash(i + g + 7.1), hash(i + g + 3.3)) - f;
    float r = 0.18 + 0.22 * hash(i + g + 1.9);
    float d = length(c) / r;
    if (hash(i + g + 5.7) < 0.3) h += d < 1.0 ? (d * d - 1.0) * 0.7 + 0.35 * d * d * d * d : 0.35 * exp(-pow((d - 1.0) / 0.25, 2.0));
  }
  return h;
}
float height(vec3 p, float rough, float pits) {
  float m = smoothstep(0.35, 0.65, fbm(p * 2.2));
  return rough * ridged(p * 7.0) * (0.35 + 0.65 * m) + pits * (0.7 * craters(p * 6.0) + 0.3 * craters(p * 17.0)) + 0.25 * fbm(p * 30.0);
}
`;

// ---- the ground's baked structure ----

// Craters, basins and lines baked in Blender by world/blender/worlds/ground.py, as two maps:
// ground-height.webp the height alone (GROUND_SPAN radians of the unit sphere from black to
// white), so the slope taken from it carries nothing else (packed beside the lines, lossy WebP
// leaked them into it as relief); ground-marks.webp R the albedo (maria dark, fresh rims and rays
// bright) and G the lines (lineae, chaos, fissures, rilles). One pair serves every solid world and
// moon; like the gas map, the uniforms are shared, so the maps reach every material when both
// have loaded. Until then, and under node, `groundMapped` is 0 and the ground is drawn from
// noise alone.
const GROUND_SPAN = 0.04;
const GROUND_MAP = {
  groundHeight: { value: null },
  groundMarks: { value: null },
  groundMapped: { value: 0 },
};
// Whether there is a page to load pictures into: not under node, and not under a test's stand-in
// document, which has a canvas to offer but no image.
const PAGE = typeof document !== 'undefined' && typeof document.createElementNS === 'function';

function groundMap() {
  if (GROUND_MAP.groundHeight.value) return GROUND_MAP;
  const blank = (rgb) => {
    const texture = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
  };
  GROUND_MAP.groundHeight.value = blank([128, 128, 128]);
  GROUND_MAP.groundMarks.value = blank([128, 0, 0]);
  if (!PAGE) return GROUND_MAP;
  let loaded = 0;
  for (const [name, key] of [['ground-height', 'groundHeight'], ['ground-marks', 'groundMarks']]) {
    new THREE.TextureLoader().load(new URL('./blender/' + name + '.webp', import.meta.url).href, (texture) => {
      texture.colorSpace = THREE.NoColorSpace;  // structure, not colour
      texture.wrapS = THREE.RepeatWrapping;     // a world's face is turned round in longitude
      texture.anisotropy = 8;
      GROUND_MAP[key].value = texture;
      loaded += 1;
      if (loaded === 2) GROUND_MAP.groundMapped.value = 1;
    });
  }
  return GROUND_MAP;
}

// The sphere's east and north at a vertex, in the world, for the baked height's slope.
const GROUND_VERTEX = `
  vec3 eo = normalize(vec3(normalize(position).z, 0.0, -normalize(position).x) + vec3(1e-5, 0.0, 0.0));
  vEast = normalize(mat3(modelMatrix) * eo);
  vNorth = normalize(mat3(modelMatrix) * cross(normalize(position), eo));`;

// Each world's own face of the one picture, from its seed: turned in longitude, flipped north
// for south, its latitudes stretched.
function faceOf(seed) {
  const frac = (x) => x - Math.floor(x);
  return [frac(seed * 0.618 + 0.21), frac(seed * 0.37 + 0.5) > 0.5 ? 1 : 0, 0.85 + 0.3 * frac(seed * 0.73)];
}

// The baked ground at the point o (unit, the body's own frame) whose sphere uv is uvIn: its rgb,
// and in `grad` the height's slope in the world, from three samples a texel or a pixel apart.
const GROUND = `
uniform sampler2D groundHeight; uniform sampler2D groundMarks; uniform float groundMapped; uniform vec3 face;
varying vec3 vEast; varying vec3 vNorth;
vec2 groundUv(vec2 uvIn) {
  vec2 uv = vec2(uvIn.x + face.x, clamp(0.5 + (uvIn.y - 0.5) * face.z, 0.001, 0.999));
  if (face.y > 0.5) uv.y = 1.0 - uv.y;
  return uv;
}
vec3 groundAt(vec2 uvIn, vec3 o, out vec3 grad) {
  vec2 uv = groundUv(uvIn);
  vec2 px = clamp(fwidth(uvIn), vec2(2.5 / 4096.0, 2.5 / 2048.0), vec2(0.004));
  vec2 marks = texture2D(groundMarks, uv).rg;
  vec3 g0 = vec3(texture2D(groundHeight, uv).r, marks);
  float he = texture2D(groundHeight, uv + vec2(px.x, 0.0)).r;
  float hn = texture2D(groundHeight, groundUv(uvIn + vec2(0.0, px.y))).r;
  float across = max(sqrt(max(1.0 - o.y * o.y, 0.0)), 0.05);
  float ge = (he - g0.r) * ${GROUND_SPAN.toFixed(3)} / (px.x * 6.2831853 * across);
  float gn = (hn - g0.r) * ${GROUND_SPAN.toFixed(3)} / (px.y * 3.1415927);
  grad = (ge * normalize(vEast) + gn * normalize(vNorth)) * groundMapped;
  return mix(vec3(0.5, 0.5, 0.0), g0, groundMapped);
}
`;

// ---- worlds ----

// The cloud tops' structure, baked in Blender by world/blender/worlds/gas.py: R the belts and
// zones, torn at their edges; G fine detail drawn out along the flow; B storms and vortices.
// One picture serves every gas world; these two uniforms are shared by all their materials, so
// the picture reaches every one when it loads. Until then, and under node's tests where there
// is nothing to decode it, `mapped` is 0 and the clouds are drawn as before from noise alone.
const GAS_MAP = {
  gasMap: { value: null },
  mapped: { value: 0 },
};
function gasMap() {
  if (GAS_MAP.gasMap.value) return GAS_MAP;
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  GAS_MAP.gasMap.value = blank;
  if (!PAGE) return GAS_MAP;
  new THREE.TextureLoader().load(new URL('./blender/gas.webp', import.meta.url).href, (texture) => {
    texture.colorSpace = THREE.NoColorSpace;  // structure, not colour
    texture.wrapS = THREE.RepeatWrapping;     // a world's face is turned round in longitude
    texture.anisotropy = 8;
    GAS_MAP.gasMap.value = texture;
    GAS_MAP.mapped.value = 1;
  });
  return GAS_MAP;
}

// A gas world's clouds drawn on the sphere: belts and zones torn into festoons, filaments, a
// great storm with its wake and chains of ovals, all read from the baked structure and coloured
// with this world's own `deep`, `mid` and `pale` and `storm`; darker poles; noise finer still
// for a ship close over it. `seed` gives each world its own face of the one picture: turned in
// longitude, flipped north for south, its latitudes stretched. `turb` how wild the belts are;
// `air` its rim glow, `edge` how much of it, for a world whose air is a shell of its own.
export function gasMaterial(light, { deep, mid, pale, storm, air, turb = 1, seed = 0, moons = 2, edge = 1 }) {
  const frac = (x) => x - Math.floor(x);
  const face = seed === 0 ? [0, 0, 1] : [frac(seed * 0.618), frac(seed * 0.37) > 0.5 ? 1 : 0, 0.8 + 0.45 * frac(seed * 0.73)];
  return new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      ...gasMap(),
      face: { value: new THREE.Vector3(...face) },
      deep: { value: new THREE.Color(deep) },
      mid: { value: new THREE.Color(mid) },
      pale: { value: new THREE.Color(pale) },
      stormColor: { value: new THREE.Color(storm) },
      air: { value: new THREE.Color(air) },
      turb: { value: turb },
      edge: { value: edge },
      seed: { value: seed },
    },
    vertexShader: `
varying vec2 vUv;
${BODY_VERTEX.replace('void main() {', 'void main() {\n  vUv = uv;')}`,
    fragmentShader: `
uniform vec3 deep; uniform vec3 mid; uniform vec3 pale; uniform vec3 stormColor; uniform vec3 air; uniform float turb; uniform float seed; uniform float edge;
uniform sampler2D gasMap; uniform float mapped; uniform vec3 face;
varying vec2 vUv; varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
${NOISE}
${SHADE(moons)}
${DAYLIGHT}
void main() {
  vec3 o = vObj;
  float lat = o.y;
  vec3 s = o + seed;
  float f = lat + turb * 0.035 * (fbm(s * vec3(1.4, 8.0, 1.4) + 3.0) - 0.5) + turb * 0.012 * (fbm(s * vec3(6.0, 48.0, 6.0)) - 0.5);
  float broad = 0.5 + 0.5 * sin(f * 13.0 + 0.8 * sin(f * 5.0) + seed);
  float fine = 0.5 + 0.5 * sin(f * 47.0 + 1.7 * sin(f * 11.0) + seed * 2.0);
  float belts = 0.65 * broad + 0.35 * fine;
  float hue = 0.5 + 0.5 * sin(f * 7.0 + 1.3 + seed);
  // This world's face of the baked structure (x turns it, y flips it, z stretches its latitudes).
  vec2 uv = vec2(vUv.x + face.x, clamp(0.5 + (vUv.y - 0.5) * face.z, 0.0, 1.0));
  if (face.y > 0.5) uv.y = 1.0 - uv.y;
  vec3 baked = texture2D(gasMap, uv).rgb;
  float wild = clamp(turb, 0.0, 1.0);                                              // a calm world keeps its smooth belts
  belts = mix(belts, mix(belts, baked.r, wild), mapped);
  hue = mix(hue, clamp(hue + 0.6 * (baked.g - 0.5), 0.0, 1.0), mapped);
  vec3 cloud = mix(mix(deep, mid, hue), pale, smoothstep(mix(0.25, 0.1, mapped), 1.0, belts));
  cloud *= mix(0.9 + 0.2 * fbm(s * vec3(4.0, 30.0, 4.0) + 7.0), 0.72 + 0.5 * baked.g, mapped);
  cloud *= 0.94 + 0.12 * fbm(s * vec3(16.0, 120.0, 16.0));                       // finer still, for a ship close over it
  vec3 at = normalize(vec3(0.8, -0.34, 0.5));
  vec3 q = o - at * dot(o, at);
  float eddy = fbm(o * 30.0 + seed) * 0.4;
  float storm = exp(-(pow(q.y / 0.05, 2.0) + pow(length(q - vec3(0.0, q.y, 0.0)) / 0.12, 2.0)) * (1.0 - eddy)) * step(0.0, dot(o, at));
  float keep = smoothstep(0.42, 0.62, noise(o * 2.6 + seed * 13.0));            // which of the baked storms this world has: its own few
  storm = mix(storm, baked.b * clamp(0.45 + 0.7 * baked.g, 0.0, 1.0) * keep * wild, mapped);   // the fine threads run through the storms too
  cloud = mix(cloud, stormColor, storm * 0.8);
  cloud = mix(cloud, deep * 0.6, smoothstep(0.78, 0.97, abs(lat)));
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 lit = daylight(n, v, vWorld, 0.3, 0.18, false);
  float ndl = dot(n, sun);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float behind = pow(max(dot(-v, sun), 0.0), 3.0);
  vec3 col = cloud * (0.012 + 1.05 * lit) + air * sunColor * rim * edge * (0.06 + 1.3 * smoothstep(-0.25, 0.6, ndl) + 1.6 * behind);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}

// How each kind of world wears the baked ground: use = (relief, albedo, lines, glow), the lines'
// tint, mountain ranges along the lines (living worlds), how far the painted map's own scrawl
// is smoothed away (ice, whose cracks are the baked lineae instead), and seas of dunes (desert).
const TERRAIN = {
  rocky: { use: [1, 1, 0.2, 0], line: [0.85, 0.85, 0.85], belts: 0, calm: 0, dunes: 0 },
  ice: { use: [0.15, 0.1, 1, 0], line: [0.6, 0.4, 0.3], belts: 0, calm: 1, dunes: 0 },
  lava: { use: [0.35, 0.3, 1, 1], line: [0.18, 0.12, 0.08], belts: 0, calm: 0, dunes: 0 },
  desert: { use: [0.5, 0.45, 0.12, 0], line: [0.8, 0.74, 0.68], belts: 0, calm: 0, dunes: 1 },
  ocean: { use: [0, 0, 0, 0], line: [1, 1, 1], belts: 1, calm: 0, dunes: 0 },
  garden: { use: [0, 0, 0, 0], line: [1, 1, 1], belts: 1, calm: 0, dunes: 0 },
};

// A living world's towns from above, as light on black, laid out as its map is: hubs with ring
// roads and avenues, thick with lamps at the heart, strung together along highways. The ground
// shows them only on land and only by night.
export function drawTowns(seed, wide = 4096) {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = wide / 2;
  const g = canvas.getContext('2d');
  const rand = seeded(seed);
  const px = wide / TAU;                             // pixels a radian
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'lighter';
  const grey = (a) => `rgba(255,255,255,${a})`;
  const hubs = [];
  for (let k = 0; k < 420; k += 1) {                  // regions, each a city and its satellites
    const x = rand() * TAU;
    const y = Math.asin((rand() * 2 - 1) * 0.95);     // as thick near the poles as at the equator
    const count = 2 + Math.floor(rand() * 6);
    for (let i = 0; i < count; i += 1) hubs.push({ x: x + (i ? (rand() - 0.5) * 0.5 : 0), y: y + (i ? (rand() - 0.5) * 0.36 : 0), r: i ? 0.005 + rand() * 0.009 : 0.012 + rand() ** 2 * 0.03 });
  }
  // Draw round a place, its circles true on the globe, and again across the map's seam.
  const at = (hub, draw) => {
    for (const turn of [-TAU, 0, TAU]) {
      const x = (hub.x + turn) * px;
      if (x < -200 || x > wide + 200) continue;
      g.save();
      g.translate(x, canvas.height / 2 - hub.y * px);
      g.scale(1 / Math.cos(hub.y), 1);
      draw();
      g.restore();
    }
  };
  const roads = new Set();
  hubs.forEach((hub, i) => {
    const near = [];                                 // the two nearest it
    hubs.forEach((other, j) => {
      if (j === i) return;
      const d = Math.hypot((other.x - hub.x) * Math.cos(hub.y), other.y - hub.y);
      if (near.length === 2 && d >= near[1].d) return;
      near.push({ j, d });
      near.sort((a, b) => a.d - b.d);
      near.length = Math.min(near.length, 2);
    });
    for (const { j, d } of near) {
      const key = Math.min(i, j) + '/' + Math.max(i, j);
      if (d > 0.5 || roads.has(key)) continue;
      roads.add(key);
      const to = hubs[j];
      const bend = (rand() - 0.5) * d * 0.4;
      at(hub, () => {
        g.strokeStyle = grey(0.3);
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(0, 0);
        const x = (to.x - hub.x) * px * Math.cos(hub.y);
        const y = -(to.y - hub.y) * px;
        g.quadraticCurveTo(x / 2 - (y / Math.hypot(x, y)) * bend * px, y / 2 + (x / Math.hypot(x, y)) * bend * px, x, y);
        g.stroke();
      });
    }
    const r = hub.r * px;
    const turn = rand() * TAU;
    const spokes = 5 + Math.floor(rand() * 6);
    const rings = 1 + Math.round(r / 9);
    const lamps = Array.from({ length: Math.round(r * r * 0.5) }, () => [rand() * TAU, rand() ** 1.7 * 1.15, 0.25 + rand() * 0.6]);
    const gaps = Array.from({ length: rings }, () => [rand() * TAU, 3.4 + rand() * 2.9]);
    at(hub, () => {
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.2);
      glow.addColorStop(0, grey(0.4));
      glow.addColorStop(0.3, grey(0.1));
      glow.addColorStop(1, grey(0));
      g.fillStyle = glow;
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
      g.lineWidth = 1.2;
      gaps.forEach(([from, long], k) => {
        g.strokeStyle = grey(0.62 - 0.3 * (k / rings));
        g.beginPath();
        g.arc(0, 0, (r * (k + 1)) / rings, from, from + long);
        g.stroke();
      });
      g.strokeStyle = grey(0.4);
      for (let k = 0; k < spokes; k += 1) {
        const a = turn + (k * TAU) / spokes;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
        g.stroke();
      }
      for (const [a, far, bright] of lamps) {
        g.fillStyle = grey(bright);
        g.fillRect(Math.cos(a) * far * r, Math.sin(a) * far * r, 1.2, 1.2);
      }
    });
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;           // how much light, not a colour
  texture.anisotropy = 8;
  return texture;
}

// A solid world drawn from its painted map, its shapes roughened into coasts and its ground
// worked over with relief so it holds up close: seas that catch the sun, weather over them as
// heavy as `clouds` says, lava that glows on the night side, air at the rim as thick as
// `thick` says. `moon` marks a moon, which the world it goes round can shadow. `terrain` (the
// world's kind: rocky, ice, lava, desert, ocean, garden) says how it wears the baked ground:
// a rocky world its craters and maria, an ice world smooth plains cut by lineae, a lava world
// few craters and fissures that glow, a desert old worn craters, a living world mountain ranges
// on its land only, its own painted continents and seas kept as they are.
export function groundMaterial(light, { map, air = '#88AACC', thick = 0.5, wet = 0, molten = 0, clouds = 0, seed = 0, rough = 0.6, pits = 0.4, cities = 0, moon = false, moons = 2, terrain = null }) {
  map.wrapS = THREE.RepeatWrapping;                  // the coasts are pushed across the map's seam too
  map.needsUpdate = true;
  const kind = TERRAIN[terrain] ? terrain : molten > 0 ? 'lava' : wet > 0 ? 'garden' : 'rocky';
  const wear = TERRAIN[kind];
  return new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      map: { value: map },
      air: { value: new THREE.Color(air) },
      thick: { value: thick },
      wet: { value: wet },
      molten: { value: molten },
      clouds: { value: clouds },
      seed: { value: seed },
      rough: { value: rough },
      pits: { value: pits },
      cities: { value: cities },
      ...groundMap(),
      face: { value: new THREE.Vector3(...faceOf(seed)) },
      wear: { value: new THREE.Vector4(...wear.use) },
      lineTint: { value: new THREE.Color(...wear.line) },
      belts: { value: wear.belts },
      calm: { value: wear.calm },
      dunes: { value: wear.dunes },
    },
    vertexShader: `
varying vec2 vUv; varying vec3 vT1; varying vec3 vT2; varying vec3 vEast; varying vec3 vNorth;
${BODY_VERTEX.replace('void main() {', `void main() {
  vUv = uv;${GROUND_VERTEX}
  vec3 o1 = normalize(cross(normalize(position), vec3(0.0, 1.0, 0.0) + 0.0001));
  vT1 = normalize(mat3(modelMatrix) * o1);
  vT2 = normalize(mat3(modelMatrix) * cross(normalize(position), o1));`)}`,
    fragmentShader: `
uniform sampler2D map; uniform vec3 air; uniform float thick; uniform float wet; uniform float molten; uniform float clouds; uniform float seed;
uniform float rough; uniform float pits; uniform float cities;
uniform vec4 wear; uniform vec3 lineTint; uniform float belts; uniform float calm; uniform float dunes;
varying vec2 vUv; varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld; varying vec3 vT1; varying vec3 vT2;
${NOISE}
${SHADE(moons)}
${DAYLIGHT}
${RELIEF}
${GROUND}
void main() {
  vec3 o = vObj + seed;
  // The painted shapes pushed about by noise, coarse and fine, so every edge is a coast.
  vec2 warp = vec2(fbm(o * 5.0), fbm(o * 5.0 + 7.3)) - 0.5;
  vec2 ripple = vec2(fbm(o * 26.0 + 2.0), fbm(o * 26.0 + 9.1)) - 0.5;
  float squeeze = max(0.25, sqrt(max(0.0, 1.0 - vObj.y * vObj.y)));
  vec2 uv = vUv + vec2((warp.x * 0.05 + ripple.x * 0.012) / squeeze, warp.y * 0.05 + ripple.y * 0.012);
  uv.y = clamp(uv.y, 0.002, 0.998);
  vec3 ground = texture2D(map, uv).rgb;
  ground = mix(ground, texture2D(map, uv, 6.0).rgb, calm * groundMapped);   // an ice world's painted scrawl smoothed away: its cracks are the baked lineae
  float fine = fbm(o * 90.0) - 0.5;
  float sea0 = wet * smoothstep(0.02, 0.12, ground.b - max(ground.r, ground.g * 0.9));
  // The ground's height: mountains and craters, flat under the sea. Its slope tips the light.
  float land = 1.0 - sea0;
  // The baked ground: its slope, its albedo, its lines; on a living world, mountain ranges
  // gathered along the old sutures the lines mark, the plains between them lower.
  vec3 grad;
  vec3 gm = groundAt(vUv, vObj, grad);
  float range = mix(1.0, 0.35 + 1.8 * smoothstep(0.01, 0.1, texture2D(groundMarks, groundUv(vUv), 4.0).g), belts * groundMapped);
  float e = 0.0016;
  float h0 = height(o, rough, pits) * land * range;
  float h1 = height(o + e * vT1, rough, pits) * land * range;
  float h2 = height(o + e * vT2, rough, pits) * land * range;
  vec3 slope = ((h1 - h0) * vT1 + (h2 - h0) * vT2) / e;
  ground *= mix(0.72 + 0.6 * h0 + 0.2 * fine, 0.9 + 0.1 * fine, sea0);
  ground *= mix(1.0, 0.15 + 1.7 * gm.g, wear.y * land);
  // A desert's seas of dunes: long crests across the wind, bent by it, in the lowlands.
  float erg = dunes * smoothstep(0.5, 0.62, fbm(o * 2.4 + 6.0)) * smoothstep(0.56, 0.44, gm.r);
  float crest = pow(0.5 + 0.5 * sin(dot(o, vec3(0.35, 1.0, 0.25)) * 260.0 + 7.0 * fbm(o * 6.0)), 3.0);
  ground *= 1.0 - erg * (0.1 - 0.22 * crest);
  // A lava world's calderas: the floors of its craters, where the ground stands below its
  // surroundings, hold lava lakes that glow.
  float sunk = texture2D(groundHeight, groundUv(vUv), 5.0).r - gm.r;
  float caldera = wear.w * molten * groundMapped * smoothstep(0.025, 0.06, sunk) * smoothstep(0.45, 0.6, noise(o * 9.0 + 3.0));   // only some craters are live
  ground = mix(ground, ground * lineTint, clamp(gm.b * wear.z * land, 0.0, 1.0));
  vec3 n = normalize(vNormal);
  vec3 nb = normalize(n - 0.05 * slope * mix(1.0, 0.6, wear.x * groundMapped) * (1.0 - 0.75 * calm * groundMapped) - wear.x * land * grad);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 lit = daylight(n, v, vWorld, 0.22, 0.12, ${moon ? 'true' : 'false'});
  // The slope's own light against the smooth sphere's: low sun draws long relief.
  lit *= clamp((0.08 + max(dot(nb, sun), 0.0)) / (0.08 + max(dot(n, sun), 0.0)), 0.0, 2.2);
  float sea = sea0;
  // Weather: long bands of cloud drawn out by the turning, with knots of storm.
  vec3 c = vec3(o.x, o.y * 2.6, o.z);
  float weather = fbm(c * 3.2 + vec3(fbm(o * 2.0) * 2.0));
  float cover = clouds * smoothstep(0.5, 0.72, weather) * (0.75 + 0.5 * fbm(o * 20.0));
  float glint = pow(max(dot(reflect(-sun, n), v), 0.0), 70.0) * sea * (1.0 - cover);
  lit = mix(lit, lit / max(0.001, clamp((0.08 + max(dot(nb, sun), 0.0)) / (0.08 + max(dot(n, sun), 0.0)), 0.0, 2.2)), cover);   // cloud tops are smooth
  ground = mix(ground, vec3(0.92, 0.94, 0.97), clamp(cover, 0.0, 0.92));
  float ndl = dot(n, sun);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  float behind = pow(max(dot(-v, sun), 0.0), 3.0);
  float hot = molten * smoothstep(0.35, 0.75, max(ground.r, ground.g));
  // Lights on the land once the sun is down: towns gathered in the lowlands and along coasts,
  // strung together, brightest at their hearts, dimmed by cloud over them.
  float dark = 1.0 - smoothstep(-0.15, 0.05, dot(n, sun));
  float coast = smoothstep(0.0, 0.5, land) * (1.0 - smoothstep(0.55, 1.0, h0));
  float region = smoothstep(0.48, 0.62, fbm(o * 5.0 + 4.0));
  float towns = smoothstep(0.56, 0.74, fbm(o * 70.0 + 9.0)) * (0.35 + 1.4 * smoothstep(0.62, 0.86, noise(o * 420.0)));
  vec3 night = vec3(1.0, 0.68, 0.34) * cities * dark * coast * region * towns * (1.0 - 0.85 * cover) * 0.9;
  float starlight = 0.018 * (0.6 + 0.4 * max(dot(nb, normalize(v + vec3(0.0, 0.6, 0.0))), 0.0));   // the sky's own faint light on the night side
  vec3 col = ground * (starlight + 1.05 * lit) + sunColor * glint * 1.4 * length(lit)
    + air * sunColor * rim * thick * 0.35 * (0.05 + 1.2 * smoothstep(-0.25, 0.6, ndl) + 1.5 * behind)
    + ground * hot * 1.3 * (1.0 - 0.7 * clamp(length(lit), 0.0, 1.0))
    + vec3(1.0, 0.42, 0.1) * (smoothstep(0.6, 0.95, gm.b) * wear.w * molten * 0.7 + caldera) * (1.0 - smoothstep(0.0, 0.35, length(lit)))   // the fissures' and calderas' own glow, plainest on the night side
    + night;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}

// A bare moon drawn on the sphere from the baked ground: dark maria in old basins, bright
// highlands, craters of every size and age with their rims, peaks and rays, the light raking
// across their slopes; noise finer still for a ship close over it.
export function rockMaterial(light, { tint, seed, moons = 2 }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...light, ...groundMap(), face: { value: new THREE.Vector3(...faceOf(seed)) }, tint: { value: new THREE.Color(tint) }, seed: { value: seed } },
    vertexShader: `
varying vec2 vUv; varying vec3 vEast; varying vec3 vNorth;
${BODY_VERTEX.replace('void main() {', 'void main() {\n  vUv = uv;' + GROUND_VERTEX)}`,
    fragmentShader: `
uniform vec3 tint; uniform float seed;
varying vec2 vUv; varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
${NOISE}
${SHADE(moons)}
${DAYLIGHT}
${GROUND}
void main() {
  vec3 o = vObj * 3.0 + seed;
  float plains = smoothstep(0.46, 0.6, fbm(o));
  float speckle = smoothstep(0.62, 0.8, noise(o * 9.0)) * 0.5 + smoothstep(0.7, 0.9, noise(o * 23.0)) * 0.35;
  vec3 grad;
  vec3 g = groundAt(vUv, vObj, grad);
  float fine = noise(vObj * 180.0 + seed) - 0.5;
  float shade = mix(0.92 - 0.38 * plains + 0.3 * speckle, (0.15 + 1.7 * g.g) * (1.0 + 0.12 * fine) * (1.0 - 0.15 * g.b), groundMapped);
  vec3 rock = tint * shade;
  vec3 n = normalize(vNormal);
  vec3 nb = normalize(n - grad);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 lit = daylight(n, v, vWorld, 0.2, 0.05, true);
  // The slope's own light against the smooth sphere's: low sun draws crater walls and rims.
  lit *= clamp((0.04 + max(dot(nb, sun), 0.0)) / (0.04 + max(dot(n, sun), 0.0)), 0.0, 3.0);
  gl_FragColor = vec4(rock * (0.01 + 1.1 * lit), 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}

// ---- clouds ----

// A world's clouds as a layer with depth: a shell from `inner` to `outer` (world units; `radius`
// is the ground's), each line of sight followed through it in steps, cloud wherever the weather
// (bakeWeather) stands taller than the step. So they hide one another, stand off the ground as
// the ship goes over, and shade themselves away from the sun. Returns the mesh; give it its
// weather with `material.uniforms.weather`.
export function cloudShell(light, { radius, inner, outer, tint = '#F4F7FC', shade = '#6E7E98', thick = 1, moons = 2, steps = 18 }) {
  const toSun = new THREE.Vector3();
  const back = new THREE.Quaternion();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      weather: { value: null },
      toSun: { value: toSun },
      radius: { value: radius },
      inner: { value: inner },
      outer: { value: outer },
      tint: { value: new THREE.Color(tint) },
      shadeTint: { value: new THREE.Color(shade) },
      thick: { value: thick },
    },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; varying vec3 vWorld; varying mat3 vTurn; void main() { vAt = position; vTurn = mat3(modelMatrix); vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
uniform samplerCube weather; uniform vec3 toSun; uniform float radius; uniform float inner; uniform float outer; uniform vec3 tint; uniform vec3 shadeTint; uniform float thick;
varying vec3 vAt; varying vec3 vEye; varying vec3 vWorld; varying mat3 vTurn;
${NOISE}
${SHADE(moons)}
void main() {
  vec3 rd = normalize(vAt - vEye);
  float b = dot(vEye, rd);
  float c = dot(vEye, vEye);
  float d = b * b - (c - outer * outer);
  if (d <= 0.0) discard;
  float t0 = max(-b - sqrt(d), 0.0);
  float di = b * b - (c - inner * inner);
  float t1 = di > 0.0 ? -b - sqrt(di) : -b + sqrt(d);
  if (t1 <= t0) discard;
  float ds = (t1 - t0) / float(${steps});
  vec3 first = normalize(vEye + rd * t0);
  float slant = max(-dot(rd, first), 0.05);
  float lod = clamp(log2(t0 / radius / slant) + 1.0, 0.0, 6.0);
  float fray = lod > 4.0 ? 0.0 : (0.45 * noise(first * 190.0) + 0.3 * noise(first * 430.0 + 3.0) + 0.25 * noise(first * 980.0 + 7.0) - 0.5) * exp(-0.6 * lod);     // the finest wisps, near by only
  float start = 0.5 + 0.5 * (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5);
  float open = 1.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < ${steps}; i++) {
    vec3 p = vEye + rd * (t0 + ds * (float(i) + start));
    float far = length(p);
    vec3 o = p / far;
    float h = (far - inner) / (outer - inner);
    float tall = textureLod(weather, o, lod).r;
    float body = clamp((tall + 0.75 * fray * smoothstep(0.0, 0.12, tall) - h) * 3.0, 0.0, 1.0);
    if (body <= 0.0) continue;
    float held = 1.0 - exp(-body * thick * ds / (outer - inner) * 5.0);
    // Cloud between here and the sun, near by and further off.
    float veiled = max(textureLod(weather, o + toSun * 0.009, lod + 0.5).r - h, 0.0) + 0.7 * max(textureLod(weather, o + toSun * 0.024, lod + 1.5).r - h - 0.15, 0.0);
    float lift = exp(-1.7 * veiled) * (0.72 + 0.28 * h);
    sum += open * held * mix(shadeTint, tint, lift);
    open *= 1.0 - held;
    if (open < 0.02) break;
  }
  float cover = 1.0 - open;
  if (cover < 0.004) discard;
  vec3 at = vTurn * first;
  float up = dot(at, sun);
  float edge = clamp((outer - sqrt(max(c - b * b, 0.0))) / (outer - inner), 0.0, 1.0);
  float grazed = 1.0 - smoothstep(0.9955, 0.9995, sqrt(max(c - b * b, 0.0)) / radius) * step(b, 0.0);   // gone into the haze before the ground's own edge, so the horizon stays a clean line
  float seen = cover * edge * edge * grazed * mix(0.45, 1.0, smoothstep(-0.2, 0.05, up));     // melting into the air at the world's edge; by night the towns show through
  float day = smoothstep(-0.1, 0.3, up) * ringShade(vWorld) * moonsShade(vWorld);
  float dusk = exp(-pow((up - 0.05) / 0.13, 2.0));
  vec3 lit = sunColor * day * mix(vec3(1.0), vec3(1.15, 0.72, 0.5), dusk) + sun2Color * max(dot(at, sun2), 0.0) + 0.012;
  gl_FragColor = vec4(sum / cover * lit * 1.05, seen);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(outer * 1.003, 128, 64), material);   // a little over, so its flat facets never cut into the layer
  mesh.renderOrder = -1;                             // under the air and the ring
  mesh.onBeforeRender = () => toSun.copy(light.sun.value).applyQuaternion(mesh.getWorldQuaternion(back).invert());
  return mesh;
}

// ---- air ----

// A world's air: a shell from `inner` (the ground) to `outer`, lit where the sun reaches it and
// thicker toward the ground, so the limb glows thin and blue above the day side, burns warm at
// the terminator and blazes when the sun is behind the world. The glow is worked out along each
// line of sight through the shell, so it fades smoothly outward with no edge of its own.
export function airShell(light, { inner, outer, color, power = 1 }) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sun: light.sun,
      sunColor: light.sunColor,
      tint: { value: new THREE.Color(color) },
      inner: { value: inner },
      outer: { value: outer },
      power: { value: power },
    },
    vertexShader: 'varying vec3 vWorld; varying vec3 vCentre; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vCentre = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
uniform vec3 sun; uniform vec3 sunColor; uniform vec3 tint; uniform float inner; uniform float outer; uniform float power;
varying vec3 vWorld; varying vec3 vCentre;
void main() {
  vec3 ro = cameraPosition - vCentre;
  vec3 rd = normalize(vWorld - cameraPosition);
  float b = dot(ro, rd);
  float d = b * b - (dot(ro, ro) - outer * outer);
  if (d <= 0.0) discard;
  float s = sqrt(d);
  float t0 = max(-b - s, 0.0);
  float t1 = -b + s;
  float di = b * b - (dot(ro, ro) - inner * inner);
  if (di > 0.0) { float hit = -b - sqrt(di); if (hit > 0.0) t1 = min(t1, hit); }
  if (t1 <= t0) discard;
  float over = di > 0.0 && b < 0.0 ? mix(1.0, 0.45, smoothstep(0.0, 0.35, sqrt(di) / inner)) : 1.0;     // thinner over the ground, whose own haze worldMaterial and the clouds draw
  float ds = (t1 - t0) / 18.0;
  float day = 0.0; float dusk = 0.0;
  for (int i = 0; i < 18; i++) {
    vec3 p = ro + rd * (t0 + ds * (float(i) + 0.5));
    float x = clamp((length(p) - inner) / (outer - inner), 0.0, 1.0);
    float dens = (0.13 * exp(-x / 0.1) + 0.27 * exp(-x / 0.34)) * (1.0 - x) * (1.0 - x);   // a bright skin on the ground, and a haze thinning a long way out to nothing
    float l = dot(normalize(p), sun);
    day += dens * smoothstep(-0.22, 0.35, l);
    dusk += dens * exp(-pow(l / 0.16, 2.0));
  }
  day *= ds / (outer - inner);
  dusk *= ds / (outer - inner);
  float mu = dot(rd, sun);
  float phase = 0.7 * (1.0 + mu * mu) + 2.2 * pow(max(mu, 0.0), 10.0);
  vec3 white = mix(sunColor, vec3(dot(sunColor, vec3(0.3, 0.59, 0.11))), 0.65);     // the air keeps its own colour under a red sun
  vec3 col = over * (tint * white * day + vec3(1.0, 0.42, 0.16) * sunColor * dusk * 0.35) * phase * power;
  col = 1.0 - exp(-col);                            // bright where the path is long, never past white
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(outer, 128, 64), material);
}

// ---- rings ----

// A ring's make-up from its inner edge out, from `rand`: a faint inner ring, a dense broad one,
// a dark gap, an outer ring thinning outward with a narrow gap of its own, and a thin strand
// beyond, each edge and density a little different from ring to ring. Alpha is how much of
// the light it stops; the colour leans toward `tint`.
export function ringTexture(rand, tint = '#E6E0D2') {
  const w = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = 2;
  const g = canvas.getContext('2d');
  const inner = 0.12 + rand() * 0.1;
  const gapAt = 0.5 + rand() * 0.12;
  const gapWide = 0.03 + rand() * 0.04;
  const notch = gapAt + gapWide + 0.18 + rand() * 0.1;
  const strand = 0.95 + rand() * 0.03;
  const dense = 0.65 + rand() * 0.25;
  const base = new THREE.Color(tint);
  let ripple = 0;
  for (let x = 0; x < w; x += 1) {
    const u = x / w;
    ripple = ripple * 0.82 + (rand() - 0.5) * 0.18;
    let a = u < inner ? 0.08 + 0.18 * (u / inner)
      : u < gapAt ? dense + 0.1 * Math.sin(u * 61)
        : u < gapAt + gapWide ? 0.04
          : u < 0.9 ? 0.5 - 0.12 * ((u - gapAt - gapWide) / (0.9 - gapAt - gapWide))
            : 0;
    if (Math.abs(u - notch) < 0.0035) a = 0.02;
    if (Math.abs(u - strand) < 0.003) a = 0.55;
    a = Math.max(0, Math.min(1, a + (a > 0.03 ? ripple : 0)));
    const k = u < gapAt ? 1 : 0.86;
    g.fillStyle = `rgba(${Math.round(base.r * 255 * k)},${Math.round(base.g * 255 * k)},${Math.round(base.b * 255 * k)},${a.toFixed(3)})`;
    g.fillRect(x, 0, 1, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A flat ring from `inner` to `outer` in its own XY plane, its texture laid across it.
export function ringGeometry(inner, outer, segments = 384) {
  const geometry = new THREE.RingGeometry(inner, outer, segments, 1);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
  return geometry;
}

// The ring: lit from the side the sun is on; from the other side only what the thin parts let
// through. Its world's shadow and its moons' fall across it.
export function ringMaterial(light, moons = 2) {
  return new THREE.ShaderMaterial({
    uniforms: { ...light },
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
varying vec2 vUv; varying vec3 vWorld;
${SHADE(moons)}
void main() {
  vec4 t = texture2D(ringMap, vUv);
  float shade = sphereShade(vWorld, centre, planet) * moonsShade(vWorld);
  float sunSide = dot(sun, axis);
  float eyeSide = dot(cameraPosition - centre, axis);
  float light = sunSide * eyeSide > 0.0 ? 1.0 : 0.08 + 0.5 * (1.0 - t.a);
  gl_FragColor = vec4(t.rgb * sunColor * light * (0.05 + 0.95 * shade), t.a * 0.92);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

// ---- rocks ----

// A rock: a ball pushed in and out by noise until it is lumpy and angular, never round.
export function rockGeometry(rand, detail = 2) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const pos = geometry.attributes.position;
  const lumps = Array.from({ length: 7 }, () => [new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), 0.1 + rand() * 0.3, 1.5 + rand() * 3]);
  const stretch = new THREE.Vector3(0.7 + rand() * 0.6, 0.55 + rand() * 0.4, 0.75 + rand() * 0.5);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    p.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    for (const [dir, depth, sharp] of lumps) r -= depth * Math.max(0, p.dot(dir)) ** sharp;
    r += (Math.sin(p.x * 9.1 + p.y * 3.7) * Math.cos(p.z * 7.3 - p.x * 2.1)) * 0.06;
    p.multiplyScalar(r).multiply(stretch);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The six rocks modelled in Blender (world/blender/craft/rocks.py: rock_1 .. rock_6 of craft.glb,
// each about a unit ball, the shade of its hollows baked onto its vertices), as geometry in the
// rock's own frame, read once and shared by every swarm. Null when craft.glb is not built.
let ROCKS;
function blenderRocks() {
  if (ROCKS !== undefined) return ROCKS;
  ROCKS = null;
  if (!has('craft')) return ROCKS;
  ROCKS = [1, 2, 3, 4, 5, 6].map((k) => {
    const node = piece('craft', 'rock_' + k);
    node.updateMatrixWorld(true);
    let shape = null;
    node.traverse((child) => { if (child.isMesh && !shape) shape = child.geometry.clone().applyMatrix4(child.matrixWorld); });
    return shape;
  });
  if (ROCKS.some((shape) => !shape)) ROCKS = null;
  return ROCKS;
}

// A swarm of rocks round a world's middle, each on its own circle: `ring(rand)` says where a
// rock goes round ({ far, lift, tilt }) and `size(rand)` how big it is; each goes round at the
// speed its distance gives it (Kepler: the period as the distance to the power 1.5, so `rate`
// radians a second at distance `at`), and tumbles slowly. The rocks are Blender's six, taken in
// turn, each instanced once per shape, their baked shade multiplied into each rock's colour;
// without craft.glb, `variants` noise-pushed balls. Returns the group and its tick.
export function rockSwarm({ count, seed, ring, size, rate, at, colors, variants = 4 }) {
  const rand = seeded(seed);
  const group = new THREE.Group();
  const modelled = blenderRocks();
  const own = modelled ? [] : Array.from({ length: variants }, () => rockGeometry(rand, 3));
  if (modelled) for (let k = 0; k < variants * 38; k += 1) rand();   // the draws rockGeometry would have made, so every orbit stays where it was
  const shapes = modelled ?? own;
  const material = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.96, metalness: 0, fog: false, vertexColors: !!modelled });
  const per = Math.ceil(count / shapes.length);
  const meshes = shapes.map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, material, per);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const color = new THREE.Color();
  const rocks = [];
  for (let i = 0; i < count; i += 1) {
    const where = ring(rand);
    const mesh = meshes[i % shapes.length];
    const slot = Math.floor(i / shapes.length);
    const big = size(rand);
    color.set(colors[Math.floor(rand() * colors.length)]).multiplyScalar(0.75 + rand() * 0.45);
    mesh.setColorAt(slot, color);
    rocks.push({
      mesh, slot, far: where.far, lift: where.lift, tilt: where.tilt ?? 0,
      phase: rand() * TAU, rate: rate * (at / where.far) ** 1.5,
      spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), turn: (0.05 + rand() * 0.3) * (rand() < 0.5 ? -1 : 1),
      start: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)),
      scale: new THREE.Vector3(big, big * (0.7 + rand() * 0.5), big * (0.75 + rand() * 0.5)),
    });
  }
  for (const mesh of meshes) {
    mesh.count = Math.ceil((rocks.filter((rock) => rock.mesh === mesh).length));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  const spot = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  const p = new THREE.Vector3();
  function tick(seconds) {
    for (const rock of rocks) {
      const a = rock.phase + rock.rate * seconds;
      p.set(Math.cos(a) * rock.far, rock.lift + Math.sin(a + rock.phase) * rock.tilt * rock.far, -Math.sin(a) * rock.far);
      twist.setFromAxisAngle(rock.spin, rock.turn * seconds);
      q.copy(rock.start).premultiply(twist);
      spot.compose(p, q, rock.scale);
      rock.mesh.setMatrixAt(rock.slot, spot);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }
  tick(0);
  return {
    group,
    tick,
    dispose() {
      for (const shape of own) shape.dispose();                 // Blender's rocks are shared by every swarm: kept
      material.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
