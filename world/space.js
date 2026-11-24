// The space outside the hangar's glass: the scale of it, not clutter. A sky drawn once at start
// into the background (the galaxy's band with its dust lanes and glowing core, two faint
// nebulae far apart, the rest near black); steady stars of every brightness and warmth,
// thickest along the band; one far sun, the light the hangar is lit by; and a ringed gas giant
// it lights, as a real one would be: tilted on its axis, its ring round its equator, turning
// once in a quarter hour, with two moons going round in its equator's plane, the farther the
// slower as orbits go, each with one face to it. The ring throws its shadow across the giant's
// clouds, the giant shadows the ring and swallows a moon that passes behind it, and a moon
// that crosses the sun puts a dark spot on the cloud tops. All of it set by the clock, so
// every machine shows the same sky at the same moment.
import { THREE } from '../storyboard/rig.js';

const TAU = Math.PI * 2;
const BAND = new THREE.Vector3(0.42, 0.62, 0.66).normalize();   // the galaxy's plane, by its normal: the band arcs over the dome and down past the mouth
const CORE = new THREE.Vector3(-0.78, 0.18, -0.6).normalize();  // where along the band its core glows
const SKY_SIZE = 1024;
                                          // pixels a side of each of the sky's six faces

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
    rand();                                         // the draw a twinkle's phase took, so every star keeps its place
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 1 } },
    vertexShader: `
uniform float scale;
attribute vec3 color; attribute float size;
varying vec3 vColor;
void main() {
  vColor = color;                                             // steady: with no air between, nothing makes a star twinkle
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

// Shared by the giant, its ring and its moons: what lies between a point and the sun.
const SHADE = `
uniform vec3 sun; uniform vec3 centre; uniform vec3 axis; uniform float planet;
uniform float ringIn; uniform float ringOut; uniform sampler2D ringMap; uniform vec4 moons[2];
// How much of the sun a sphere at c, radius r, leaves to p: a soft-edged disc of shadow.
float sphereShade(vec3 p, vec3 c, float r) {
  vec3 m = c - p;
  float along = dot(m, sun);
  if (along <= 0.0) return 1.0;
  return smoothstep(r * 0.9, r * 1.08, length(m - along * sun));
}
// How much the ring lets through toward the sun from p.
float ringShade(vec3 p) {
  float den = dot(sun, axis);
  if (abs(den) < 1e-4) return 1.0;
  float t = -dot(p - centre, axis) / den;
  if (t <= 0.0) return 1.0;
  float u = (length(p + t * sun - centre) - ringIn) / (ringOut - ringIn);
  if (u < 0.0 || u > 1.0) return 1.0;
  return 1.0 - 0.82 * texture2D(ringMap, vec2(u, 0.5)).a;
}
`;

// The ring's make-up from its inner edge out: a faint inner ring, a dense broad one, a dark
// gap, an outer ring with a narrow gap of its own, and a thin bright strand beyond. Its alpha
// is how much of the light it stops.
function ringTexture() {
  const w = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = 2;
  const g = canvas.getContext('2d');
  const rand = seeded(53);
  let ripple = 0;
  for (let x = 0; x < w; x += 1) {
    const u = x / w;
    ripple = ripple * 0.82 + (rand() - 0.5) * 0.18;              // ringlets: fine, correlated changes of density
    let dense = u < 0.17 ? 0.08 + 0.18 * (u / 0.17)              // the faint inner ring
      : u < 0.55 ? 0.72 + 0.2 * Math.sin(u * 61) * 0.5           // the dense broad ring
        : u < 0.6 ? 0.04                                         // the dark gap
          : u < 0.9 ? 0.5 - 0.12 * ((u - 0.6) / 0.3)             // the outer ring, thinning outward
            : 0;
    if (u > 0.845 && u < 0.852) dense = 0.02;                    // the outer ring's own narrow gap
    if (u > 0.958 && u < 0.964) dense = 0.55;                    // the thin strand beyond
    dense = Math.max(0, Math.min(1, dense + (dense > 0.03 ? ripple : 0)));
    const warm = 200 + Math.round(30 * (u < 0.6 ? 1 : 0.6));
    g.fillStyle = `rgba(${warm},${warm - 6},${warm - 18},${dense.toFixed(3)})`;
    g.fillRect(x, 0, 1, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The giant: its clouds drawn on the sphere itself, in bands by latitude that the turning
// combs into eddies, with one great pale storm; lit by the sun with a soft terminator and
// darkened at the limb, its air glowing at the rim (brightest where the sun is behind it),
// and shaded by its ring and by any moon between it and the sun.
function giantMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, air: { value: new THREE.Color('#7FC2FF') } },
    vertexShader: `
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
void main() {
  vObj = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform vec3 air;
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
${NOISE}
${SHADE}
void main() {
  vec3 o = vObj;
  float lat = o.y;
  // Bands by latitude, bent by turbulence that is long along them and short across.
  float f = lat + 0.035 * (fbm(o * vec3(1.4, 8.0, 1.4) + 3.0) - 0.5) + 0.012 * (fbm(o * vec3(6.0, 48.0, 6.0)) - 0.5);
  float broad = 0.5 + 0.5 * sin(f * 13.0 + 0.8 * sin(f * 5.0));                  // a few wide belts and zones
  float fine = 0.5 + 0.5 * sin(f * 47.0 + 1.7 * sin(f * 11.0));                  // and many narrow ones within them
  float belts = 0.65 * broad + 0.35 * fine;
  float hue = 0.5 + 0.5 * sin(f * 7.0 + 1.3);
  vec3 deep = vec3(0.21, 0.33, 0.50);
  vec3 mid = vec3(0.33, 0.47, 0.63);
  vec3 pale = vec3(0.62, 0.72, 0.82);
  vec3 cloud = mix(mix(deep, mid, hue), pale, smoothstep(0.25, 1.0, belts));
  cloud *= 0.9 + 0.2 * fbm(o * vec3(4.0, 30.0, 4.0) + 7.0);                      // streaks drawn out along the bands
  // The great storm: a pale oval long in longitude, in the southern belts.
  vec3 at = normalize(vec3(0.8, -0.34, 0.5));
  vec3 q = o - at * dot(o, at);
  float storm = exp(-(pow(dot(q, vec3(0.0, 1.0, 0.0)) / 0.05, 2.0) + pow(length(q - vec3(0.0, q.y, 0.0)) / 0.12, 2.0))) * step(0.0, dot(o, at));
  cloud = mix(cloud, vec3(0.86, 0.90, 0.94), storm * 0.8);
  cloud = mix(cloud, vec3(0.10, 0.18, 0.32), smoothstep(0.78, 0.97, abs(lat)));   // the darker poles
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  float ndl = dot(n, sun);
  float day = smoothstep(-0.06, 0.3, ndl) * pow(max(dot(n, v), 0.0), 0.18);      // a soft terminator, darker at the limb
  day *= ringShade(vWorld) * sphereShade(vWorld, moons[0].xyz, moons[0].w) * sphereShade(vWorld, moons[1].xyz, moons[1].w);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float behind = pow(max(dot(-v, sun), 0.0), 3.0);                               // the sun behind the giant lights its air from within
  vec3 col = cloud * (0.012 + 1.05 * day) + air * rim * (0.06 + 1.3 * smoothstep(-0.25, 0.6, ndl) + 1.6 * behind);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}

// The ring: lit from the side the sun is on; from the other side only what the thin parts
// let through. The giant's shadow falls across it.
function ringMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
varying vec2 vUv; varying vec3 vWorld;
${SHADE}
void main() {
  vec4 t = texture2D(ringMap, vUv);
  float shade = sphereShade(vWorld, centre, planet);
  float sunSide = dot(sun, axis);
  float eyeSide = dot(cameraPosition - centre, axis);
  float light = sunSide * eyeSide > 0.0 ? 1.0 : 0.08 + 0.5 * (1.0 - t.a);
  gl_FragColor = vec4(t.rgb * light * (0.05 + 0.95 * shade), t.a * 0.92);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

// A moon: grey rock with dark plains and bright crater speckle, drawn on the sphere; dark
// when it passes into the giant's shadow.
function moonMaterial(shared, tint, seed) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, tint: { value: new THREE.Color(tint) }, seed: { value: seed } },
    vertexShader: `
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
void main() {
  vObj = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform vec3 tint; uniform float seed;
varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld;
${NOISE}
${SHADE}
void main() {
  vec3 o = vObj * 3.0 + seed;
  float plains = smoothstep(0.46, 0.6, fbm(o));
  float speckle = smoothstep(0.62, 0.8, noise(o * 9.0)) * 0.5 + smoothstep(0.7, 0.9, noise(o * 23.0)) * 0.35;
  vec3 rock = tint * (0.92 - 0.38 * plains + 0.3 * speckle);
  vec3 n = normalize(vNormal);
  float day = smoothstep(-0.03, 0.2, dot(n, sun)) * sphereShade(vWorld, centre, planet);
  gl_FragColor = vec4(rock * (0.01 + 1.1 * day), 1.0);
  #include <colorspace_fragment>
}`,
    fog: false,
  });
}

// Everything beyond the glass. `sun` is the direction the far sun lies in, which lights the
// giant, its ring and its moons, and the hangar too; `planetAt` where the giant hangs, seen from
// `from`. Returns what moves with time.
export function buildSpace(scene, renderer, { sun, planetAt, from = new THREE.Vector3() }) {
  const toSun = sun.clone().normalize();
  if (renderer) bakeSky(scene, renderer);
  else scene.background = new THREE.Color('#02040A');
  const stars = starField(scene, 9000, 3200);
  sunAt(scene, toSun, 3100);

  const R = 400;
  // The giant's axis: tipped toward the hangar so its ring opens about 17 degrees to
  // the eye, its north side (the side the sun is on) the one seen, and leaned off the vertical.
  const sight = planetAt.clone().sub(from).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(sight, -sight.y).normalize();
  const axis = up.clone().applyAxisAngle(new THREE.Vector3().crossVectors(up, sight).normalize(), -0.3).applyAxisAngle(sight, 0.36).normalize();
  const system = new THREE.Group();
  system.position.copy(planetAt);
  system.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  scene.add(system);

  const ringIn = R * 1.24;
  const ringOut = R * 2.28;
  const shared = {
    sun: { value: toSun },
    centre: { value: planetAt.clone() },
    axis: { value: axis },
    planet: { value: R },
    ringIn: { value: ringIn },
    ringOut: { value: ringOut },
    ringMap: { value: ringTexture() },
    moons: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] },
  };

  const spin = new THREE.Group();                    // the giant turns within its tilt
  system.add(spin);
  const giant = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), giantMaterial(shared));
  giant.renderOrder = -8;
  spin.add(giant);

  const ringGeometry = new THREE.RingGeometry(ringIn, ringOut, 384, 1);
  const pos = ringGeometry.attributes.position;
  const uv = ringGeometry.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - ringIn) / (ringOut - ringIn), 0.5);
  const ring = new THREE.Mesh(ringGeometry, ringMaterial(shared));
  ring.rotation.x = -Math.PI / 2;                    // in the equator's plane
  ring.renderOrder = -7;
  system.add(ring);

  // Two moons in the equator's plane, outside the ring. Their periods follow Kepler's third
  // law, the square of the period as the cube of the distance; both go round the way the
  // giant turns.
  const SPIN = 900;                                  // seconds the giant takes to turn once
  const INNER = 300;                                 // seconds the inner moon takes to go round
  const moons = [
    { a: R * 2.7, r: 62, tint: '#9A9EA6', seed: 4.1, start: 0.6, tilt: 0 },
    { a: R * 3.45, r: 34, tint: '#B5A894', seed: 9.7, start: 3.4, tilt: 0.035 },
  ].map((moon) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(moon.r, 64, 32), moonMaterial(shared, moon.tint, moon.seed));
    mesh.renderOrder = -8;
    scene.add(mesh);
    return { ...moon, mesh, period: INNER * (moon.a / (R * 2.7)) ** 1.5 };
  });
  const local = new THREE.Vector3();
  const tipped = new THREE.Vector3(1, 0, 0);

  // Where everything is at `when` seconds of the clock.
  function place(when) {
    spin.rotation.y = (TAU * when) / SPIN;
    moons.forEach((moon, i) => {
      const angle = moon.start + (TAU * when) / moon.period;
      local.set(Math.cos(angle) * moon.a, 0, -Math.sin(angle) * moon.a).applyAxisAngle(tipped, moon.tilt);
      moon.mesh.position.copy(local).applyQuaternion(system.quaternion).add(planetAt);
      moon.mesh.lookAt(planetAt);                    // one face always to the giant
      shared.moons.value[i].set(moon.mesh.position.x, moon.mesh.position.y, moon.mesh.position.z, moon.r);
    });
  }
  place((Date.now() / 1000) % 86400);
  return {
    tick(seconds, pixelRatio) {
      stars.uniforms.scale.value = pixelRatio;
      place((Date.now() / 1000) % 86400);
    },
  };
}
