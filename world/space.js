// The space outside the hangar's glass: the scale of it, not clutter. A sky drawn once at start
// into the background (the galaxy's band with its dust lanes and glowing core, two faint
// nebulae far apart, the rest near black); stars of every brightness and warmth, thickest
// along the band; a far sun where the hangar's key light comes from; and a gas giant lit by it,
// with its air glowing at the rim, a faint ring and a small moon. Nothing moves but the stars'
// slow shimmer, so the hall's own lights and signs stay what the eye goes to.
import { THREE } from '../storyboard/rig.js';

const TAU = Math.PI * 2;
const BAND = new THREE.Vector3(0.42, 0.62, 0.66).normalize();   // the galaxy's plane, by its normal: the band arcs over the dome and down past the mouth
const CORE = new THREE.Vector3(-0.78, 0.18, -0.6).normalize();  // where along the band its core glows
const SKY_SIZE = 1024;                                          // pixels a side of each of the sky's six faces

// Seeded, so every page and every machine shows the same sky.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOISE = `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 7; i++) { s += a * noise(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
`;

// The sky, as seen along `dir`: drawn into a cube once, then the scene's background.
const skyShader = {
  uniforms: { band: { value: BAND }, core: { value: CORE } },
  vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
uniform vec3 band; uniform vec3 core; varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = dot(d, band);                                     // height off the galaxy's plane
  float warp = fbm(d * 2.2) - 0.5;
  float width = 0.15 + 0.05 * warp;
  float along = exp(-pow((h + 0.05 * warp) / width, 2.0));
  float c = max(dot(d, core), 0.0);
  float bulge = pow(c, 6.0) * exp(-pow(h / 0.32, 2.0));
  float clouds = fbm(d * 5.0 + 11.0);
  float dust = smoothstep(0.42, 0.66, fbm(d * 9.0 + vec3(4.0, 1.0, 7.0))) * exp(-pow((h - 0.02 * warp) / 0.06, 2.0));
  float glow = along * (0.35 + 0.9 * clouds) * (0.55 + 0.9 * pow(c, 2.0)) + bulge * 1.6;
  glow *= 1.0 - 0.85 * dust;
  vec3 col = vec3(0.0035, 0.005, 0.011);                      // space itself: near black, a little blue
  col += glow * mix(vec3(0.040, 0.052, 0.078), vec3(0.110, 0.085, 0.058), pow(c, 1.5));
  // Two nebulae far apart and faint: a teal veil over the mouth, a violet one behind the planet.
  vec3 n1 = normalize(vec3(-0.25, 0.25, -1.0));
  vec3 n2 = normalize(vec3(0.85, 0.42, -0.32));
  float m1 = smoothstep(0.55, 1.0, dot(d, n1)) * fbm(d * 3.6 + 2.0);
  float m2 = smoothstep(0.62, 1.0, dot(d, n2)) * fbm(d * 4.4 + 9.0);
  col += pow(m1, 1.6) * vec3(0.010, 0.050, 0.060);
  col += pow(m2, 1.7) * vec3(0.045, 0.018, 0.060);
  col += (hash(d * 1700.0) - 0.5) / 255.0;                    // a grain of dither, so the dark never bands
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`,
};

function bakeSky(scene, renderer) {
  const target = new THREE.WebGLCubeRenderTarget(SKY_SIZE, { type: THREE.HalfFloatType, generateMipmaps: false });
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.ShaderMaterial({ ...skyShader, side: THREE.BackSide, depthWrite: false })));
  const eye = new THREE.CubeCamera(0.1, 100, target);
  const tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  eye.update(renderer, room);
  renderer.toneMapping = tone;
  room.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  scene.background = target.texture;
  scene.backgroundIntensity = 1;
}

// Stars, each its own size, brightness and warmth: most faint, a few bright, many more within
// the band than away from it.
function starField(scene, count, radius) {
  const rand = seeded(7);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  const d = new THREE.Vector3();
  const warm = [new THREE.Color('#9DB8FF'), new THREE.Color('#DDE8FF'), new THREE.Color('#FFF4E2'), new THREE.Color('#FFD7A8')];
  for (let i = 0; i < count; i += 1) {
    // Half pulled toward the band's plane, the rest anywhere.
    for (;;) {
      d.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      const l = d.length();
      if (l < 0.05 || l > 1) continue;
      d.divideScalar(l);
      if (i % 2 === 0 || rand() < Math.exp(-((d.dot(BAND) / 0.22) ** 2))) break;
    }
    d.multiplyScalar(radius);
    pos.set([d.x, d.y, d.z], i * 3);
    const bright = rand() ** 7;                     // most stars faint, a handful bright
    const tint = warm[Math.min(3, Math.floor(rand() ** 1.6 * 4))];
    const light = 0.22 + 1.3 * bright;
    col.set([tint.r * light, tint.g * light, tint.b * light], i * 3);
    size[i] = 1.1 + 4.6 * bright;
    phase[i] = rand() * TAU;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
uniform float time; uniform float scale;
attribute vec3 color; attribute float size; attribute float phase;
varying vec3 vColor;
void main() {
  vColor = color * (0.86 + 0.14 * sin(time * (0.6 + 0.5 * fract(phase)) + phase));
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
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = -10;
  scene.add(points);
  return material;
}

// A soft round glow, drawn once: the sun's light round its disc.
function glowTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sunAt(scene, dir, distance) {
  const at = dir.clone().multiplyScalar(distance);
  const sprite = (size, stops, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(stops), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, opacity }));
    s.position.copy(at);
    s.scale.setScalar(size);
    s.renderOrder = -9;
    scene.add(s);
  };
  sprite(900, [[0, 'rgba(255,236,210,0.55)'], [0.25, 'rgba(255,214,170,0.12)'], [1, 'rgba(255,200,150,0)']], 0.9);
  sprite(150, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,246,228,0.9)'], [1, 'rgba(255,230,200,0)']], 1);
}

// The gas giant's face: bands of blue and pale cloud, combed by eddies, drawn once.
function bandsTexture() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rand = seeded(31);
  const colors = ['#36577F', '#456A94', '#5A7FA6', '#7E9DBD', '#A9BED3', '#4C6F98', '#93ADC8', '#3F628B', '#6488AE', '#B7C9DA'];
  let y = 0;
  while (y < h) {
    const tall = 6 + rand() * 34;
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.globalAlpha = 0.45 + rand() * 0.35;
    g.fillRect(0, y, w, tall + 2);
    y += tall;
  }
  // Eddies: thin streaks dragged along the bands, and a few pale storm ovals.
  for (let i = 0; i < 900; i += 1) {
    g.globalAlpha = 0.08 + rand() * 0.14;
    g.fillStyle = rand() < 0.5 ? '#E8F1FA' : '#12305A';
    const sy = rand() * h;
    g.beginPath();
    g.ellipse(rand() * w, sy, 20 + rand() * 120, 0.6 + rand() * 2.5, 0, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 5; i += 1) {
    g.globalAlpha = 0.5;
    g.fillStyle = '#E4EEF8';
    g.beginPath();
    g.ellipse(rand() * w, h * (0.25 + rand() * 0.5), 14 + rand() * 22, 6 + rand() * 6, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // Softened, so the bands read as cloud seen from far off, not paint.
  const soft = document.createElement('canvas');
  soft.width = w;
  soft.height = h;
  const sg = soft.getContext('2d');
  sg.filter = 'blur(3px)';
  sg.drawImage(canvas, 0, 0);
  const texture = new THREE.CanvasTexture(soft);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// A world lit by the sun from `sun`: the dark side truly dark, a soft terminator, and its air
// glowing at the rim, brightest on the lit side.
function world(map, sun, air, radius, segments = 96) {
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sun: { value: sun }, air: { value: new THREE.Color(air) } },
    vertexShader: `
varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform sampler2D map; uniform vec3 sun; uniform vec3 air;
varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
void main() {
  vec3 n = normalize(vNormal);
  float lit = dot(n, sun);
  float day = smoothstep(-0.12, 0.35, lit);
  day = max(day, 0.025);                                     // the night side faintly there, so the globe reads against space
  vec3 surface = texture2D(map, vUv).rgb;
  float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 3.0);
  vec3 col = surface * (0.012 + 1.05 * day) + air * rim * (0.08 + 1.4 * smoothstep(-0.3, 0.6, lit));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments / 2), material);
}

// The ring round the giant: fine bands, see-through, shaded where the planet hides the sun.
function ringOf(inner, outer, sun, centre, planet) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 4;
  const g = canvas.getContext('2d');
  const rand = seeded(53);
  for (let x = 0; x < 1024; x += 1) {
    const a = (0.25 + 0.75 * rand()) * (x > 620 && x < 690 ? 0.08 : 1) * Math.min(1, x / 60, (1024 - x) / 90);
    g.fillStyle = `rgba(214,226,240,${(a * 0.55).toFixed(3)})`;
    g.fillRect(x, 0, 1, 4);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.RingGeometry(inner, outer, 256, 1);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sun: { value: sun }, centre: { value: centre }, planet: { value: planet } },
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
uniform sampler2D map; uniform vec3 sun; uniform vec3 centre; uniform float planet;
varying vec2 vUv; varying vec3 vWorld;
void main() {
  vec4 t = texture2D(map, vUv);
  vec3 p = vWorld - centre;
  float along = dot(p, sun);
  float off = length(p - along * sun);
  float shade = along < 0.0 ? smoothstep(planet * 0.96, planet * 1.04, off) : 1.0;
  gl_FragColor = vec4(t.rgb * (0.06 + 0.94 * shade), t.a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  return new THREE.Mesh(geometry, material);
}

// Everything beyond the glass. `sun` is the direction the far sun lies in, which lights the
// giant and its moon; `planetAt` where the giant hangs. Returns what moves with time.
export function buildSpace(scene, renderer, { sun, planetAt }) {
  const toSun = sun.clone().normalize();
  if (renderer) bakeSky(scene, renderer);
  else scene.background = new THREE.Color('#02040A');
  const stars = starField(scene, 9000, 3200);
  sunAt(scene, toSun, 3100);
  const R = 400;
  const giant = world(bandsTexture(), toSun, '#7FC2FF', R);
  giant.position.copy(planetAt);
  giant.rotation.set(0.32, 0.9, -0.42);
  giant.renderOrder = -8;
  scene.add(giant);
  const ring = ringOf(R * 1.32, R * 2.2, toSun, planetAt, R);
  ring.position.copy(planetAt);
  ring.rotation.set(-Math.PI / 2 + 0.38, 0, -0.42);
  ring.renderOrder = -7;
  scene.add(ring);
  // A small grey moon, off the giant's dark limb.
  const moonFace = document.createElement('canvas');
  moonFace.width = 256;
  moonFace.height = 128;
  const mg = moonFace.getContext('2d');
  const rand = seeded(91);
  mg.fillStyle = '#8A8F98';
  mg.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 160; i += 1) {
    mg.fillStyle = rand() < 0.5 ? 'rgba(40,44,52,0.35)' : 'rgba(200,205,214,0.25)';
    mg.beginPath();
    mg.arc(rand() * 256, rand() * 128, 1 + rand() * 9, 0, TAU);
    mg.fill();
  }
  const moonMap = new THREE.CanvasTexture(moonFace);
  moonMap.colorSpace = THREE.SRGBColorSpace;
  const moon = world(moonMap, toSun, '#9AA6B8', 46, 48);
  moon.position.copy(planetAt).add(new THREE.Vector3(-760, -230, 420));
  moon.renderOrder = -8;
  scene.add(moon);
  return {
    tick(seconds, pixelRatio) {
      stars.uniforms.time.value = seconds;
      stars.uniforms.scale.value = pixelRatio;
    },
  };
}
