// How the Manta flies: its four engines cold and dark on the berth, spooling up as it lifts, a
// white-hot core in each jet pipe blooming into a pale plume as long as the throttle is open; the
// nose coming up a few degrees as it lifts off, nose wheel first, and level again before it flies
// out; the scorch its burns have left on the deck behind the berth; and the burn to the planet seen
// through the canopy (interior.flight). A trader has no jump drive: it is a long hard burn, the
// stars streaming past and the planet rising over the nose.
//
// Frames: 43 (a flying wing rotating off the runway, nose up a few degrees, the nose wheel off
// first), 44 (the burn: a white-hot core blooming to a bright disc, white rather than orange, the
// nozzle itself staying dark), 45 (a dark bell of fine tubes ringed by white hoops), 05 (exhausts
// stain the skin and the deck behind them).
//
// The cores, plumes and halos of every Manta built share their materials, so lighting them once a
// frame lights the hull seen from the seat and the one seen from outside in orbit alike.
import { THREE, std, basic, glow, sign } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { ENGINES, TAIL } from './plan.js';
import { LAMPS } from './kit.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};

///////////////
// The burn on the hull
///////////////

const PLUME = 3.2;                                  // a plume's length at full throttle, metres
const PITCH = 0.06;                                 // how far the nose comes up lifting off, radians (3.4 degrees)
const CRUISE = 0.55;                                // the throttle in orbit

const plumeVertex = `
uniform float level;
varying float vAlong;
varying vec2 vUv;
void main() {
  vAlong = clamp(-position.z, 0.0, 1.0);
  vUv = uv;
  vec3 p = position;
  p.z *= ${PLUME.toFixed(2)} * mix(0.3, 1.0, level);
  p.xy *= mix(0.8, 1.0, level);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const plumeFragment = `
uniform float level;
uniform vec3 hot;
uniform vec3 cool;
varying float vAlong;
varying vec2 vUv;
void main() {
  float fall = pow(1.0 - vAlong, 1.6);
  float shimmer = 0.85 + 0.15 * sin(vUv.x * 37.0 + vAlong * 18.0);
  vec3 color = mix(cool, hot, pow(1.0 - vAlong, 3.0));
  gl_FragColor = vec4(color * fall * shimmer * level, 1.0);
}`;

// The shared materials, made once: the core in each jet pipe, the plume, and the halo.
let SHARED = null;
function shared() {
  if (SHARED) return SHARED;
  const core = basic(LAMPS.burn, { additive: true, fog: false, side: THREE.DoubleSide });
  core.opacity = 0;
  core.visible = false;
  const plume = new THREE.ShaderMaterial({
    uniforms: { level: { value: 0 }, hot: { value: new THREE.Color(LAMPS.burn) }, cool: { value: new THREE.Color(LAMPS.plume) } },
    vertexShader: plumeVertex,
    fragmentShader: plumeFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  plume.visible = false;
  SHARED = { core, plume, halo: null, level: -1 };
  return SHARED;
}

// The burn on the hull: a core disc just inside each jet pipe's mouth, a plume streaming aft from
// it, and a halo over both; unlit until the engines spool up. And the scorch on the berth behind the
// pipes, which stays there while the ship is away. `body` is the hull's group (it pitches); `g`
// the craft's.
export function build(body, g) {
  const mats = shared();
  const disc = new THREE.CircleGeometry(1, 18);
  // A unit cone, stretched to the plume's length in the shader, so the ship's measured size (the
  // tow berths it by its bounds) is not stretched by a plume that is out on the berth.
  const cone = new THREE.CylinderGeometry(0.85, 0.12, 1, 14, 1, true);
  cone.translate(0, -0.5, 0);
  cone.rotateX(Math.PI / 2);
  const cores = [];
  for (const { at, r } of ENGINES) {
    const core = new THREE.Mesh(disc, mats.core);
    core.scale.setScalar(r * 0.78);
    core.position.set(at[0], at[1], at[2] + 0.06);
    core.rotation.y = Math.PI;
    body.add(core);
    const plume = new THREE.Mesh(cone, mats.plume);
    plume.scale.set(r, r, 1);
    plume.position.set(at[0], at[1], at[2]);
    plume.frustumCulled = false;
    body.add(plume);
    const halo = glow(body, LAMPS.plume, 2.4, at[0], at[1], at[2] - 0.5, 0);
    if (!mats.halo) mats.halo = halo.material;
    else halo.material = mats.halo;
    cores.push(core);
  }
  // The scorch the burns have left on the deck behind the berth.
  const berth = ground(g);
  const scorch = sign(berth, 8.6, 2.2, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (const { at } of ENGINES) {
      const cx = w / 2 - (at[0] / 8.6) * w;
      const r = pen.createRadialGradient(cx, h * 0.1, 0, cx, h * 0.35, h * 0.75);
      r.addColorStop(0, 'rgba(24, 20, 17, 0.55)');
      r.addColorStop(0.5, 'rgba(24, 20, 17, 0.22)');
      r.addColorStop(1, 'rgba(24, 20, 17, 0)');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
    }
  }, { x: 0, y: 0.012, z: TAIL - 1.0, rx: -Math.PI / 2, ppm: 40, transparent: true });
  scorch.material.depthWrite = false;
  scorch.material.polygonOffset = true;
  scorch.material.polygonOffsetFactor = -1;
  return { cores };
}

// How open the throttle is for what the ship is doing: shut on the berth, spooling up with the
// lift, full through the burn, cruising in orbit, and closing as it settles.
export function throttle(drive = {}) {
  const phase = drive.phase ?? 'docked';
  if (phase === 'docked') return 0;
  if (phase === 'lift' || phase === 'land') return smooth((drive.flight ?? 0) * 1.25);
  if (phase === 'orbit') return CRUISE;
  return 1;
}

// Light every Manta's burn for the throttle.
export function engines(drive = {}) {
  const mats = shared();
  const level = throttle(drive);
  if (Math.abs(level - mats.level) < 1e-4) return;
  mats.level = level;
  const on = level > 0.01;
  mats.core.visible = on;
  mats.core.opacity = on ? 0.55 + 0.45 * level : 0;
  mats.plume.visible = on;
  mats.plume.uniforms.level.value = level;
  if (mats.halo) {
    mats.halo.visible = on;
    mats.halo.opacity = 0.75 * level;
  }
}

// The nose comes up as the ship lifts off its berth, pitching about its main wheels so the nose
// wheel leaves the deck first, and is level again before it flies out; the same the other way as
// it settles. `parts.pivot` is the group the hull pitches in.
export function pose(parts, drive = {}) {
  if (!parts?.pivot) return;
  const phase = drive.phase ?? 'docked';
  const flight = phase === 'lift' || phase === 'land' ? clamp(drive.flight ?? 0) : 0;
  const k = flight > 0 && flight < 0.85 ? Math.sin((Math.PI * flight) / 0.85) : 0;
  parts.pivot.rotation.x = -PITCH * k;
}

///////////////
// The burn to the planet
///////////////

// Drawn in its own coordinates: the ship at the origin, its nose toward -z, everything carried with
// the eye. What it looks like depends on p alone.
export const SECONDS = { out: 7.5, home: 6.0 };
const SKY = 6000;
const STARS = 1800;
const MOTES = 260;
const DEEP = 900;
const BEHIND = 200;
const TUBE = [10, 150];                             // how far off the line of flight the motes pass
const SPEED = 280;
const RAMP = 0.18;
const STREAK = 0.03;
const PLANET = { r: 520, far: 6000, near: 820, drop: 0.24 };  // its radius, how far off at the start and end, and how far below the nose

const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pace = (p) => clamp(Math.min(p / RAMP, (1 - p) / RAMP, 1));
function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < RAMP) return (v * q * q) / (2 * RAMP);
  if (q <= 1 - RAMP) return v * (RAMP / 2 + q - RAMP);
  return v * (1 - RAMP) - (v * (1 - q) * (1 - q)) / (2 * RAMP);
}

const moteVertex = `
attribute vec4 seed;
attribute float tail;
uniform float travel;
uniform float reach;
uniform float pace;
varying float vLight;
void main() {
  float along = mod(seed.z * ${(DEEP + BEHIND).toFixed(1)} + travel, ${(DEEP + BEHIND).toFixed(1)});
  float ahead = ${DEEP.toFixed(1)} - along;
  float z = -ahead - tail * reach;
  vec2 off = vec2(cos(seed.x), sin(seed.x)) * seed.y;
  float far = (1.0 - smoothstep(450.0, 820.0, ahead)) * (1.0 - smoothstep(${(BEHIND * 0.4).toFixed(1)}, ${(BEHIND * 0.95).toFixed(1)}, -ahead));
  vLight = (0.45 + 0.55 * seed.w) * far * (1.0 - 0.8 * tail) * (0.1 + 0.9 * pace);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(off, z, 1.0);
}`;
const moteFragment = `
varying float vLight;
void main() {
  gl_FragColor = vec4(vec3(0.86, 1.0, 0.95) * vLight, 1.0);
}`;

// The planet's face: a dry trading world, ochre and rust land, a few shallow seas, thin cloud.
function planetFace(pen, w, h) {
  pen.fillStyle = '#8A6A44';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    const x = hash(i * 3 + 1) * w;
    const y = (0.15 + 0.7 * hash(i * 3 + 2)) * h;
    const r = (0.02 + 0.09 * hash(i * 3 + 3)) * w;
    pen.fillStyle = i % 5 === 0 ? 'rgba(46, 92, 112, 0.85)' : i % 3 === 0 ? 'rgba(160, 98, 58, 0.6)' : 'rgba(196, 168, 120, 0.45)';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(240, 240, 236, 0.35)';
  for (let i = 0; i < 24; i += 1) pen.fillRect(hash(i + 400) * w, hash(i + 500) * h, w * (0.08 + 0.2 * hash(i + 600)), h * 0.012);
  pen.fillStyle = 'rgba(236, 240, 244, 0.8)';
  pen.fillRect(0, 0, w, h * 0.06);
  pen.fillRect(0, h * 0.94, w, h * 0.06);
}

// How the burn lights a room that looks out on it: starlight, then the planet's ochre going out.
export function shine(p, outbound = true) {
  const k = outbound ? smooth((p - 0.4) / 0.6) : 1 - smooth(p / 0.6);
  return { amount: 0.1 + 0.25 * k, color: '#FFE2B8' };
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000003');
  const carried = new THREE.Group();
  scene.add(carried);
  const owned = [];
  const keep = (thing) => {
    owned.push(thing);
    return thing;
  };

  const sunDir = new THREE.Vector3(0.5, 0.45, -0.75).normalize();
  const sun = new THREE.DirectionalLight('#FFF1DC', 2.2);
  sun.position.copy(sunDir).multiplyScalar(100);
  carried.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#2A2E3A', '#06070A', 0.35));
  const disc = glow(carried, '#FFF0D0', 200, sunDir.x * 5000, sunDir.y * 5000, sunDir.z * 5000, 0.9);
  disc.material.depthTest = true;

  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.95, k * 0.97, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  carried.add(stars);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  planetFace(canvas.getContext('2d'), 512, 256);
  const face = keep(new THREE.CanvasTexture(canvas));
  face.colorSpace = THREE.SRGBColorSpace;
  const surface = keep(std('#FFFFFF', { rough: 0.9, flat: false }));
  surface.map = face;
  const planet = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 56, 28)), surface);
  carried.add(planet);
  const air = glow(carried, '#F2C890', PLANET.r * 2.6, 0, 0, 0, 0.35);

  const seeds = new Float32Array(MOTES * 2 * 4);
  const tails = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i += 1) {
    const seed = [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 2, hash(i * 5 + 103), hash(i * 5 + 104)];
    seeds.set(seed, i * 8);
    seeds.set(seed, i * 8 + 4);
    tails.set([0, 1], i * 2);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 2 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  const motes = new THREE.LineSegments(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0 }, pace: { value: 0 } },
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  motes.frustumCulled = false;
  carried.add(motes);

  const eye = new THREE.Vector3();
  // The planet closes from far ahead to near, by shares of what is left so it grows steadily, and
  // sinks from on the line of flight to under the nose.
  const place = (q) => {
    const k = smooth(q);
    const off = PLANET.far * (PLANET.near / PLANET.far) ** k;
    const drop = PLANET.drop * k;
    planet.position.set(0, -Math.sin(drop) * off - PLANET.r * 0.6 * k, -Math.cos(drop) * off);
    planet.rotation.y = q * 0.3;
    air.position.copy(planet.position);
  };
  place(outbound ? 0 : 1);
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 9000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(out ? q : 1 - q);
      motes.material.uniforms.travel.value = travelled(q, seconds);
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * pace(q) * STREAK);
      motes.material.uniforms.pace.value = pace(q);
    },
    dispose() {
      for (const thing of owned) thing.dispose();
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
