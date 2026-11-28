// The Hail Mary's burn on its spin drives, as seen from its control room's forward camera and its aft
// camera down the long spine: what lies outside the ship from the moment the drives light until it
// coasts into its path round the planet (interior.flight, contract.md, "Flying from inside").
//
// The ship has no faster-than-light drive; it runs at a steady 1.5 g to near the speed of light, as
// in the novel, and the sky shows it as relativity does. The drives light and the stars hold still;
// as the ship gathers speed through most of the burn their light is pulled ever further forward
// toward the line of flight (aberration) and shifted, blue-white ahead and red toward the rim (the
// Doppler shift), each star drawn out along the way it is being pulled, so the crowd ahead of the
// nose tightens from one picture to the next and the sky abeam goes near dark; the turnover happens
// while the crew sleeps, as in the book, so it is not shown; the speed comes off, the sky spreads
// back out and its colours settle; and the system's sun brightens ahead as the drive cools. The readouts (1.5 g, v 0.92 c) are this world's, not the book's. Coming home it is the same
// with Sol's yellow sun ahead. The drive's own light is infrared in the novel and unseen; here the
// spin drives' glow shows as the film has it, an orange bloom under the plate seen from below.
//
// It is drawn in its own coordinates: the ship at the origin with its windows looking toward -z and
// its nose (the way it flies) toward +y, as the world places the hull (the hull's +z on the
// effect's -z). The sky is carried with the eye that looks at it. What it looks like depends on p
// alone: the stars are placed by a hash of their number, and each picture only sets a few numbers
// the shaders read.
//
// The ship itself is in it too, as the world places the hull, so the aft camera on its boom off the
// nose sees the spine, the tanks and the radiators down to the drive's bloom: the hull without its
// hangar ground (the gantry and the cradle), its drive lit with the burn (hull.js burn). It is built
// once and kept for every burn after, so a burn starts without the hull being built again.
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { hash } from './kit.js';
import { build as buildHull, burn, PAINT, ACCENT } from './hull.js';
import { DRIVE } from './plan.js';

// The hull as it flies, built on the first burn: the group, and its parts for lighting the drive.
let flown = null;
function flyingHull() {
  if (flown) return flown;
  const group = new THREE.Group();
  const parts = buildHull(group, kit(ACCENT, PAINT));
  for (const child of [...group.children]) if (child.userData.ground) child.removeFromParent();
  group.rotation.y = Math.PI;
  flown = { group, parts };
  return flown;
}

export const SECONDS = 12;
const FIELD = 2600;                    // the stars, over the whole sky
const SKY = 1500;                      // how far off they are: drawn first, behind everything
const BETA = 0.92;                     // the top speed, as a share of light's
const SUN = [0.28, 0.93, -0.24];       // the system's sun at the journey's end, a little off the nose
const HOME_SUN = [-0.2, 0.95, -0.24];  // and Sol's, coming home
const GLARE = 2400;                    // how far off the sun's disc is drawn
const FAR = 5000;                      // the deepest the effect is drawn
const BELL = DRIVE.face;               // the engine cluster's face, under the tail, where its light comes from
const PICTURE = 432;                   // the height of a camera's picture in pixels, for the streaks' length

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

const spill = new WeakMap();

// The same drive and short-range spill in the hangar, orbital hull and transit.
export function lightPropulsion(parts, level) {
  burn(parts, level);
  const drive = parts?.drive;
  if (!drive) return;
  const k = clamp(level);
  if (k > 0.02 && !spill.has(drive)) {
    const light = new THREE.PointLight('#FF9B42', 0, 10, 2);
    light.position.set(0, 0.25, 0);
    drive.group.add(light);
    spill.set(drive, light);
  }
  const light = spill.get(drive);
  if (!light) return;
  light.intensity = 67 * k * k;
}

// Where the burn is at p (0 to 1):
//   light    how far the drives have lit, 0 to 1
//   level    how bright the drive burns, 0 cold to 1 at full thrust, settling to the drop's half
//   beta     the ship's speed as a share of light's
//   g        the thrust, in g
//   sun      how bright the sun ahead is, 0 a star among the rest to 1 a sun
//   leg      which part of the journey: 'light', 'accelerate', 'run', 'decelerate', 'arrive'
// The speed climbs through most of the burn, quickly at first and then ever more slowly, to its top
// at 0.8, so a picture at 0.2, 0.5 and 0.8 each shows a tighter crowd ahead than the last.
export function stage(p) {
  const q = clamp(p);
  const light = ease(0, 0.1, q);
  const climb = clamp((q - 0.1) / 0.7);
  const beta = BETA * (1 - (1 - climb) ** 2 - ease(0.8, 0.92, q));
  const thrust = light * (1 - ease(0.88, 0.96, q));
  const leg = q < 0.1 ? 'light' : q < 0.45 ? 'accelerate' : q < 0.8 ? 'run' : q < 0.92 ? 'decelerate' : 'arrive';
  return {
    light,
    level: Math.max(0.5 * ease(0.88, 1, q), thrust),
    beta: Math.max(0, beta),
    g: 1.5 * thrust,
    sun: ease(0.8, 0.98, q),
    leg,
  };
}

// How the burn lights a room that looks out on it: the drives' warm glow from below while they burn,
// and the sun's white as it brightens ahead.
export function shine(p) {
  const { level, sun, light } = stage(p);
  return { amount: Math.min(1, 0.25 * light * level + 0.35 * sun), color: sun > 0.5 ? '#FFF4DE' : '#FFB070' };
}

// A star: its rest direction carried to where it is seen from a ship at `beta` along +y (the
// relativistic aberration of light), its colour shifted and its light scaled by the Doppler factor:
// bluer and brighter ahead, redder and dimmer behind. On top of the shift the crowd is tinted by
// where it lies as the speed builds, its middle a clear blue and its rim red, so the shift reads on
// a small screen. Each star has its own size and brightness, a few large and bright among many
// faint, and is drawn out along the way the aberration pulls it, toward the middle of the crowd, the
// longer the faster the ship goes: `way` and `streak` carry that to the point's own pixels.
const aberrate = `
vec3 aberrate(vec3 d, float b) {
  float c2 = (d.y + b) / (1.0 + b * d.y);
  vec2 side = d.xz;
  float s = length(side);
  vec2 way = s > 0.00001 ? side / s : vec2(1.0, 0.0);
  float s2 = sqrt(max(0.0, 1.0 - c2 * c2));
  return vec3(way.x * s2, c2, way.y * s2);
}`;
const starVertex = `
attribute vec3 tint;
attribute float bright;
attribute float size;
uniform float beta;
uniform float scale;
varying vec3 vColor;
varying vec2 vWay;
varying float vLength;
varying float vCore;
varying float vSize;
${aberrate}
void main() {
  vec3 d = normalize(position);
  vec3 seen = aberrate(d, beta);
  float c2 = seen.y;
  float g = 1.0 / sqrt(1.0 - beta * beta);
  float doppler = 1.0 / (g * (1.0 - beta * c2));
  float k = beta / ${BETA.toFixed(2)};
  float shift = 0.6 * log(doppler) / 0.9 + k * (1.5 * smoothstep(0.88, 0.99, c2) - 1.7 * (1.0 - smoothstep(0.72, 0.9, c2)));
  shift = clamp(shift, -1.0, 1.0);
  vec3 blue = vec3(0.42, 0.62, 1.0);
  vec3 red = vec3(1.0, 0.3, 0.16);
  vec3 colour = shift > 0.0 ? mix(tint, blue, shift) : mix(tint, red, -shift);
  float light = bright * clamp(pow(doppler, 1.6), 0.0, 3.0);
  vColor = colour * min(1.4, light);
  vec4 here = projectionMatrix * modelViewMatrix * vec4(seen * ${SKY.toFixed(1)}, 1.0);
  vec4 back = projectionMatrix * modelViewMatrix * vec4(aberrate(d, beta * 0.8) * ${SKY.toFixed(1)}, 1.0);
  vec2 run = (here.xy / here.w - back.xy / back.w) * ${(PICTURE / 2).toFixed(1)};
  float reach = here.w > 0.0 && back.w > 0.0 ? length(run) : 0.0;
  vLength = min(8.0, reach * 0.5 * k);
  vWay = vLength > 0.01 ? normalize(vec2(run.x, -run.y)) : vec2(1.0, 0.0);
  vCore = clamp(scale * size * (0.8 + 0.7 * min(light, 2.0)), 1.0, 7.0);
  vSize = vCore + vLength + 1.0;
  gl_PointSize = vSize;
  gl_Position = here;
}`;

const starFragment = `
varying vec3 vColor;
varying vec2 vWay;
varying float vLength;
varying float vCore;
varying float vSize;
void main() {
  vec2 at = (gl_PointCoord - 0.5) * vSize;
  float along = dot(at, vWay);
  float across = dot(at, vec2(-vWay.y, vWay.x));
  float reach = vLength * 0.5;
  float d = length(vec2(max(abs(along) - reach, 0.0), across)) / (vCore * 0.5);
  if (d > 1.0) discard;
  float fade = 1.0 - 0.55 * clamp(abs(along) / (reach + vCore * 0.5), 0.0, 1.0);
  gl_FragColor = vec4(vColor * (1.0 - d * d) * fade, 1.0);
}`;

const veilVertex = `
varying vec3 vWay;
void main() {
  vWay = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The drives' light, as an eye at `eye` sees it round the hull: a bloom centred on the bell's
// mouth, whitest at its middle and spreading wider as the burn builds (`spread`, 0 to 1), the plume
// down the drive's axis under the plate, `reach` metres long, and a faint warmth over the whole
// sky under the ship; and ahead of the nose (+y) the blue-white haze of the crowded stars (`haze`).
// The drive's light covers the stars behind it (its alpha), where the haze only adds to them.
const veilFragment = `
uniform float glow;
uniform float spread;
uniform float reach;
uniform float haze;
uniform vec3 eye;
uniform vec3 tint;
varying vec3 vWay;
void main() {
  vec3 d = normalize(vWay);
  vec3 toBell = normalize(vec3(${BELL.join(', ')}) - eye);
  float k = max(0.0, dot(d, toBell));
  float wide = mix(60.0, 9.0, spread);
  float bloom = pow(k, 260.0) * 0.6 + pow(k, wide * 4.0) * 0.55 + pow(k, wide) * 0.3;
  vec2 w = d.xz;
  float t = max(0.0, -dot(eye.xz, w) / max(dot(w, w), 0.000001));
  float across = length(eye.xz + w * t);
  float below = ${BELL[1].toFixed(2)} - (eye.y + d.y * t);
  float width = 0.7 + 0.22 * max(0.0, below);
  float plume = exp(-across * across / (width * width)) * smoothstep(-0.2, 1.0, below) * (1.0 - smoothstep(0.35 * reach, reach, below));
  float under = smoothstep(0.1, -0.9, d.y) * 0.06;
  float core = clamp(0.6 * pow(k, 260.0) + 0.4 * plume, 0.0, 1.0);
  vec3 hot = mix(tint, vec3(1.0, 0.9, 0.72), core);
  float drive = glow * (bloom + 0.8 * plume + under);
  vec3 colour = hot * drive;
  float ahead = max(0.0, d.y);
  colour += vec3(0.5, 0.66, 1.0) * haze * (0.55 * pow(ahead, 700.0) + 0.22 * pow(ahead, 90.0) + 0.06 * pow(ahead, 12.0));
  float cover = clamp(drive * 3.0, 0.0, 1.0);
  gl_FragColor = vec4(colour, cover);
}`;

// The sun: a round disc with a soft rim, and its halo falling away smoothly round it.
const sunVertex = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const sunFragment = `
uniform float power;
uniform float disc;
uniform vec3 tint;
uniform vec3 core;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float body = 1.0 - smoothstep(disc * 0.82, disc, r);
  float x = r / disc;
  float fall = max(0.0, 1.0 - r);
  float halo = 0.6 * exp(-x * 1.2) + 0.22 * fall * fall * fall;
  gl_FragColor = vec4(core * body * min(1.0, power * 1.2) + tint * halo * power, 1.0);
}`;

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010103');
  const carried = new THREE.Group();
  scene.add(carried);
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };

  // A little light, so the hull drawn in the effect is not black, and the sun's.
  const sunlight = new THREE.DirectionalLight('#FFF2DC', 1.6);
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight('#5A6274', 0.45));
  // A cool fill from the side the aft camera's boom stands out on (the hull's bearing 120 degrees,
  // turned as the effect turns the hull), so the tanks' flanks show down the length of the ship.
  const fill = new THREE.DirectionalLight('#C9D3E6', 0.9);
  fill.position.set(-0.87, 0.35, 0.5);
  scene.add(fill);

  // The stars, over the whole sky, drawn before anything else, adding their light and leaving no
  // depth, so the hull and the sun stand in front of them.
  // Each star's colour by its kind (blue-white, white, yellow, orange, red, the faint ones mostly
  // white and yellow), its brightness (many faint, a few bright) and its size (most a pixel or two,
  // the brightest several).
  const KINDS = [[0.72, 0.82, 1.0], [1.0, 1.0, 1.0], [1.0, 0.94, 0.78], [1.0, 0.8, 0.56], [1.0, 0.64, 0.48]];
  const spread = new Float32Array(FIELD * 3);
  const tints = new Float32Array(FIELD * 3);
  const brights = new Float32Array(FIELD);
  const sizes = new Float32Array(FIELD);
  for (let i = 0; i < FIELD; i += 1) {
    const up = 2 * hash(i * 3 + 7001) - 1;
    const round = hash(i * 3 + 7002) * Math.PI * 2;
    const off = Math.sqrt(1 - up * up);
    spread.set([off * Math.cos(round), up, off * Math.sin(round)], i * 3);
    tints.set(KINDS[Math.min(4, Math.floor(hash(i * 3 + 7003) ** 1.3 * 5))], i * 3);
    const b = hash(i * 3 + 7004);
    brights[i] = 0.18 + 0.82 * b ** 3;
    sizes[i] = 0.6 + 2.6 * b ** 5;
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  field.setAttribute('bright', new THREE.BufferAttribute(brights, 1));
  field.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const starMaterial = keep(new THREE.ShaderMaterial({
    uniforms: { beta: { value: 0 }, scale: { value: 1.6 } },
    vertexShader: starVertex,
    fragmentShader: starFragment,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const stars = new THREE.Points(field, starMaterial);
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  carried.add(stars);

  // The sun ahead: one square facing the eye, drawn as a round disc with a soft rim and a halo
  // falling away round it (its own measure: the halo's reach is 1, the disc's radius `disc`), a
  // star at first and a sun at the end.
  const sunWay = new THREE.Vector3(...(outbound ? SUN : HOME_SUN)).normalize();
  const glare = new THREE.Group();
  carried.add(glare);
  const sun = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({
    uniforms: {
      power: { value: 0 },
      disc: { value: 0.13 },
      tint: { value: new THREE.Color(outbound ? '#FFC98A' : '#FFC860') },
      core: { value: new THREE.Color(outbound ? '#FFF8EC' : '#FFF0C0') },
    },
    vertexShader: sunVertex,
    fragmentShader: sunFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  sun.scale.setScalar(GLARE * 0.09);
  glare.add(sun);

  // The drives' glow: a sphere round the eye, seen from inside, behind the hull (it is tested
  // against the hull's depth, so the aft camera sees the spine clean against it); and the drives'
  // light thrown up the spine from the tail.
  const drivelight = new THREE.DirectionalLight('#FF9A4A', 0);
  drivelight.position.set(0, -100, 0);
  scene.add(drivelight);
  const veil = new THREE.Mesh(keep(new THREE.SphereGeometry(40, 32, 16)), keep(new THREE.ShaderMaterial({
    uniforms: {
      glow: { value: 0 },
      spread: { value: 0 },
      reach: { value: 0 },
      haze: { value: 0 },
      eye: { value: new THREE.Vector3() },
      tint: { value: new THREE.Color('#FF7A2A') },
    },
    vertexShader: veilVertex,
    fragmentShader: veilFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.BackSide,
  })));
  veil.frustumCulled = false;
  veil.renderOrder = 5;
  carried.add(veil);
  const ship = flyingHull();
  scene.add(ship.group);

  const eye = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: FAR },
    // p runs 0 to 1 through the burn. Only numbers are set here; the shaders draw the rest.
    frame(p, camera) {
      const now = stage(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      starMaterial.uniforms.beta.value = now.beta;
      const burning = now.level * now.light;
      const built = ease(0.02, 0.5, p) * (1 - ease(0.86, 1, p));
      const lit = veil.material.uniforms;
      lit.glow.value = burning * (0.55 + 0.45 * built);
      lit.spread.value = built;
      lit.reach.value = 4 + 36 * built;
      lit.haze.value = now.beta / BETA;
      lit.eye.value.copy(eye);
      drivelight.intensity = 1.4 * burning;
      lightPropulsion(ship.parts, burning);
      veil.visible = burning > 0.002 || now.beta > 0.01;
      // The sun: where it lies, seen through the same aberration as the stars, a point till the end.
      const c = sunWay.y;
      const c2 = (c + now.beta) / (1 + now.beta * c);
      const side = Math.hypot(sunWay.x, sunWay.z) || 1;
      const s2 = Math.sqrt(Math.max(0, 1 - c2 * c2));
      glare.position.set((sunWay.x / side) * s2, c2, (sunWay.z / side) * s2).multiplyScalar(GLARE);
      if (camera) glare.lookAt(eye);
      const k = 0.55 + 0.45 * now.sun;
      glare.scale.setScalar(0.35 + 0.65 * now.sun);
      sun.material.uniforms.power.value = 0.9 * k;
      sunlight.position.copy(sunWay).multiplyScalar(100);
      sunlight.intensity = 0.6 + 1.6 * now.sun;
    },
    dispose() {
      ship.group.removeFromParent();
      for (const thing of made) thing.dispose();
    },
  };
}
