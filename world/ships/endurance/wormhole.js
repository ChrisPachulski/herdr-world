// The run to the wormhole, as seen through the Endurance's windows and on its outside-camera monitor:
// what lies outside the ship from the moment it leaves the hangar until it comes out into its path
// round the planet (interior.flight, contract.md, "Flying from inside"). As the film has it:
//
// - The ring spins up for gravity, 5.6 turns a minute at full spin, so the stars wheel slowly past
//   every window; the outside camera, on a mount that does not turn, sees the ring turn instead.
// - Saturn slides past to the right, pale gold and banded, its rings tilted, lit from one side.
// - Leaving, the four engine blocks on the plain modules burn: their round nozzles glow white-violet (12).
// - Ahead, a small sphere grows until it fills the forward windows. It is a sphere, not a hole, and
//   dark (39, 40): its face is a fisheye view of another galaxy's sky, lensed and distorted, its
//   stars, a galaxy and clouds of warm pink-orange nebula, the whole of that sky squeezed into the
//   disc; a thin rim of bent light runs round its edge, and round it the stars behind it are bent
//   into arcs.
// - Through it: the sky opens round the ship into a tube of bent starlight streaming past, washing
//   the rooms blue-white.
// - Out the other side, under the far galaxy's stars, Gargantua lies ahead: a black disc in a bright
//   ring, its flat glowing accretion disc across it and the far side of the disc lensed up over it
//   and down under it (42, 44, 45). The sphere shrinks behind, and the ring spins down so the
//   orbit's still sky takes over without a jump.
//
// Coming home it plays the other way: the far sky, the sphere ahead with the home sky in it, the tube,
// then Saturn sliding away to the left.
//
// It is drawn in its own coordinates: the ship at the origin, her nose toward -z, lit by one hard key
// light, the sun, with the faces away from it near black (01, 02, 09, 11). Her hull is there too, so
// the outside camera on its mast sees the wheel and her own windows show her frames. The sky
// is one sphere carried along with the eye that looks at it, drawn by a shader, so the sphere can bend
// the stars round it. What it looks like depends on p alone: the stars are placed by a hash of their
// cell, and each picture only sets a few numbers the shaders read.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { build, burn, PAINT, ACCENT } from './hull.js';
import { build as aboard, doors } from './boarding.js';
import { HUB, SCREEN, inRooms } from './plan.js';
import { hash, LAMPS } from './kit.js';

export const SECONDS = 15;
export const RPM = 5.6;                 // the ring's spin for one g, turns a minute
const RATE = (RPM * Math.PI * 2) / 60;  // and in radians a second
const SKY = 9000;                       // the sky sphere's radius
const HOLE = 400;                       // the wormhole's radius
const SATURN = { r: 380, far: 2400 };   // Saturn's radius and how far off it passes
const SUN = [0.85, 0.25, 0.45];         // where the sun lies: off to the right and behind
const FRONT = [-1, -0.025, 0];          // where the pilot looks, out of the docked Ranger's nose

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// How hard the ring is spinning at p, 0 to 1: up over the first stretch, down again as it comes out.
const spinning = (p) => ease(0, 0.12, p) * (1 - ease(0.82, 0.97, p));

// How hard the engine burns at p, 0 to 1: at full as the run sets off, out once she is on her way.
export const burning = (p) => 1 - ease(0.05, 0.16, clamp(p));

// Where the run is at p (0 to 1): how far round the sky has wheeled (spin, radians) and how fast it
// turns (rpm); where Saturn is (saturn, 0 to 1 across its pass, and whether it is on show); the
// wormhole's apparent radius (alpha, radians), whether it lies ahead or behind (ahead), how much of it
// shows (hole); the tube of bent light (tube); and which sky lies outside the sphere and which through
// it (0 the home sky, 1 the far galaxy's).
export function stage(p, outbound = true) {
  const q = clamp(p);
  // How far round the ring has turned: its spin summed on a fixed grid, so it only ever grows.
  const steps = 256;
  const whole = Math.floor(q * steps);
  let spin = 0;
  for (let i = 0; i < whole; i += 1) spin += spinning((i + 0.5) / steps) / steps;
  spin += spinning((whole + 0.5) / steps) * (q - whole / steps);
  const before = q < 0.71;
  // Going in it swells from a point to a sphere of mid size by 0.3, is held there, slowly growing,
  // with its lensed face and bright rim in the forward windows until 0.58, then fills the view.
  const shrink = (q - 0.82) / 0.18;
  const grown = q < 0.3 ? 0.006 * Math.exp(Math.log(0.3 / 0.006) * clamp((q - 0.13) / 0.17) ** 1.15)
    : q < 0.58 ? 0.3 + 0.28 * ease(0.3, 0.58, q) : 0.58 * Math.exp(Math.log(1.25 / 0.58) * ease(0.58, 0.7, q));
  const alpha = before ? grown : 1.25 * Math.exp(Math.log(0.008 / 1.25) * clamp(shrink) ** 0.7);
  const home = outbound ? 0 : 1;
  const away = 1 - home;
  return {
    spin: spin * RATE * SECONDS,
    rpm: RPM * spinning(q),
    saturn: outbound ? ease(0.03, 0.5, q) : ease(0.82, 1, q),
    saturnShown: outbound ? q > 0.02 && q < 0.52 : q > 0.8,
    alpha,
    ahead: before,
    hole: before ? ease(0.12, 0.2, q) : 1 - ease(0.96, 1, q),
    tube: ease(0.57, 0.64, q) * (1 - ease(0.76, 0.84, q)),
    outside: before ? home : away,
    through: before ? away : home,
  };
}

// How the run lights a room that looks out on it: how bright, and in what colour.
export function shine(p) {
  const { tube, alpha, hole } = stage(p);
  return { amount: Math.min(1, 0.8 * tube + 0.25 * hole * clamp(alpha / 1.25)), color: LAMPS.transit };
}

const skyVertex = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFragment = `
uniform vec3 centre;
uniform vec3 front;
uniform float alpha;
uniform float hole;
uniform float outside;
uniform float through;
uniform float spin;
uniform float tube;
uniform float run;
varying vec3 vDir;
const float TAU = 6.2831853;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

// Smooth noise: the hash of the corners of a cell, blended across it; and three octaves of it.
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float e = mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, e, f.y), f.z);
}

float cloud(vec3 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 3.7) + 0.15 * noise(p * 4.3 + 7.1);
}

vec3 roll(vec3 d, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * d.x - s * d.y, s * d.x + c * d.y, d.z);
}

// A field of stars: on each face of a cube round the eye, a grid of n cells, a star in some of them.
vec3 stars(vec3 d, float n, float seed, float keep, vec3 warm, vec3 cool) {
  vec3 a = abs(d);
  vec2 uv;
  float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = sign(d.x); }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = 2.0 * sign(d.y); }
  else { uv = d.xy / a.z; face = 3.0 * sign(d.z); }
  vec2 g = (uv * 0.5 + 0.5) * n;
  vec2 cell = floor(g);
  float h = hash(vec3(cell, face * 17.0 + seed));
  if (h < keep) return vec3(0.0);
  vec2 at = vec2(hash(vec3(cell, face * 17.0 + seed + 3.1)), hash(vec3(cell, face * 17.0 + seed + 5.7))) * 0.6 + 0.2;
  float pixel = max(fwidth(g.x), fwidth(g.y));
  float size = 0.035 + 0.05 * hash(vec3(cell, seed + 9.3));
  float r = max(size, pixel * 0.9);
  float lit = pow((h - keep) / (1.0 - keep), 2.0) * (size * size) / (r * r);
  float k = 1.0 - smoothstep(0.0, r, length(g - cell - at));
  return mix(cool, warm, hash(vec3(cell, seed + 11.0))) * lit * k * 3.0;
}

// The home sky: its stars and the faint band of the galaxy across it.
vec3 home(vec3 d) {
  vec3 c = stars(d, 260.0, 1.0, 0.86, vec3(1.0, 0.92, 0.8), vec3(0.8, 0.88, 1.0));
  c += stars(d, 90.0, 4.0, 0.93, vec3(1.0, 0.95, 0.85), vec3(0.85, 0.9, 1.0)) * 1.6;
  float across = dot(d, normalize(vec3(0.25, 0.92, 0.3)));
  float band = exp(-across * across / 0.012);
  float dust = smoothstep(0.45, 0.75, cloud(d * 9.0 + 2.0)) * exp(-across * across / 0.002);
  c += vec3(0.05, 0.053, 0.066) * band * smoothstep(0.35, 0.85, cloud(d * 6.0)) * (1.0 - 0.7 * dust);
  return c;
}

// Gargantua over the sky behind it (42, 44, 45): a black disc in a thin bright ring; the far side of
// its accretion disc lensed into a glow over and under the disc, brightest above and below; and the
// near side of the disc, flat and streaked, across the middle and in front of the black.
vec3 gargantua(vec3 d, vec3 c) {
  vec3 gz = normalize(front + vec3(0.0, -0.06, -0.22));
  float lift = dot(d, gz);
  if (lift < 0.7) return c;
  vec3 gx = normalize(cross(vec3(0.0, 1.0, 0.0), gz));
  vec3 gy = cross(gz, gx);
  vec2 p = vec2(dot(d, gx), dot(d, gy)) / lift;
  float tilt = 0.07;
  p = vec2(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt));
  float a = 0.05;
  float r = length(p);
  vec3 hot = vec3(1.0, 0.86, 0.66);
  c *= smoothstep(a * 0.97, a * 1.03, r);
  c += hot * 2.4 * exp(-pow((r - a * 1.05) / (a * 0.035), 2.0));
  float above = abs(p.y) / max(r, 1e-4);
  c += hot * 1.4 * exp(-pow((r - a * 1.3) / (a * 0.2), 2.0)) * (0.25 + 0.75 * above) * (0.8 + 0.4 * noise(vec3(atan(p.y, p.x) * 9.0, r * 300.0, 5.0)));
  float thick = a * (0.05 + 0.06 * smoothstep(a, 4.0 * a, abs(p.x)));
  float streak = 0.7 + 0.6 * noise(vec3(p.x * 260.0, p.y * 30.0, 1.0));
  c += hot * 2.0 * exp(-pow(p.y / thick, 2.0)) * exp(-max(abs(p.x) - a, 0.0) / (1.4 * a)) * streak;
  c += vec3(0.85, 0.82, 0.76) * 0.12 * exp(-r / (2.2 * a));
  return c;
}

// The far galaxy's sky: denser, warmer stars, clouds of pink-orange nebula with bright knots (40), the
// galaxy itself, a dusty spiral with a bright core, and Gargantua.
vec3 far(vec3 d) {
  vec3 c = stars(d, 300.0, 21.0, 0.8, vec3(1.0, 0.82, 0.62), vec3(0.75, 0.85, 1.0));
  c += stars(d, 110.0, 27.0, 0.9, vec3(1.0, 0.86, 0.7), vec3(0.8, 0.88, 1.0)) * 1.6;
  float across = dot(d, normalize(vec3(0.35, 0.85, -0.4)));
  float lane = exp(-across * across / 0.18);
  float n1 = cloud(d * 2.4 + 11.0);
  float n2 = cloud(d * 7.5 + 3.0);
  float neb = smoothstep(0.5, 0.78, n1) * (0.35 + 0.9 * n2) * lane;
  vec3 dust = mix(vec3(0.2, 0.08, 0.05), vec3(1.0, 0.56, 0.4), smoothstep(0.55, 0.9, n2));
  c += dust * neb * 0.6 + vec3(1.0, 0.85, 0.75) * pow(max(n2 - 0.72, 0.0) * 4.0, 2.0) * neb * 0.8;
  vec3 g = normalize(vec3(-0.25, 0.18, -1.0));
  vec3 gx = normalize(cross(g, vec3(0.0, 1.0, 0.0)));
  vec3 gy = cross(gx, g);
  float lift = dot(d, g);
  if (lift > 0.2) {
    vec2 p = 2.4 * vec2(dot(d, gx), dot(d, gy)) / lift;
    p = vec2(p.x * cos(0.5) - p.y * sin(0.5), (p.x * sin(0.5) + p.y * cos(0.5)) / 0.42);
    float r = length(p);
    float a = atan(p.y, p.x);
    float arms = pow(0.5 + 0.5 * cos(2.0 * a - 7.0 * log(r + 0.02)), 3.0) * exp(-r / 0.2) * smoothstep(0.01, 0.05, r);
    float lane = 1.0 - 0.6 * pow(0.5 + 0.5 * cos(2.0 * a - 7.0 * log(r + 0.02) + 1.1), 6.0) * exp(-r / 0.25);
    float smear = exp(-r / 0.28) * (0.6 + 0.4 * cloud(vec3(p * 9.0, 1.0)));
    c += (vec3(1.0, 0.86, 0.62) * exp(-r * r / 0.0016) * 2.2 + vec3(0.55, 0.68, 1.0) * arms * 0.9 + vec3(0.35, 0.38, 0.5) * smear * 0.35) * lane;
  }
  return gargantua(d, c);
}

vec3 sky(vec3 d, float which) {
  return which < 0.5 ? home(d) : far(d);
}

// The tube through the wormhole: lanes of bent starlight wound round its wall as they stream past,
// as the film shows the far side's light smeared round the throat, brightest toward the far mouth
// ahead. No light burns at the mouth itself: the far sky shows there only lensed round the sphere.
vec3 bent(vec3 d) {
  float along = d.z / sqrt(max(1e-4, 1.0 - d.z * d.z));
  float side = fract(atan(d.y, d.x) / TAU + 0.5 + 0.16 * along + 0.03 * sin(along * 0.9 - run * 5.0) + 0.08 * run);
  float lane = floor(side * 160.0);
  float lf = fract(side * 160.0);
  float h = hash(vec3(lane, 3.0, 7.0));
  float dash = fract(along * 0.35 + h * 9.0 + run * 16.0);
  float line = exp(-pow((lf - 0.5) / 0.14, 2.0)) * smoothstep(0.0, 0.08, dash) * (1.0 - smoothstep(0.35, 0.7, dash)) * step(0.35, h);
  vec3 glow = vec3(0.06, 0.1, 0.2) * (0.4 + 0.6 * pow(abs(d.z), 3.0)) * (0.6 + 0.8 * cloud(vec3(side * 24.0, along * 0.4 - run * 6.0, 2.0)));
  vec3 tint = mix(vec3(0.7, 0.84, 1.0), vec3(1.0, 0.86, 0.66), step(0.8, hash(vec3(lane, 9.0, 1.0))));
  return glow + tint * line * (0.45 + 0.75 * h);
}

void main() {
  vec3 d = roll(normalize(vDir), spin);
  float th = acos(clamp(dot(d, centre), -1.0, 1.0));
  vec3 e = d - centre * cos(th);
  float el = length(e);
  e = el > 1e-5 ? e / el : vec3(1.0, 0.0, 0.0);
  float a = max(alpha, 1e-4);
  vec3 c;
  if (hole > 0.01 && th < a) {
    // Through the sphere: the whole of the other sky, squeezed into the disc.
    float k = th / a;
    float phi = 3.14159 * pow(k, 1.25);
    vec3 dd = centre * cos(phi) + e * sin(phi);
    vec3 inner = sky(dd, through) * 1.3;
    // The other sky crowds toward the rim, its stars and clouds drawn round into arcs there, and the
    // face darkens toward its edge: a dark sphere with a sky in it, not a disc of light.
    float az = atan(e.y, e.x);
    float rings = 0.5 + 0.5 * sin(k * 46.0 + 7.0 * noise(vec3(az * 2.5, k * 5.0, 3.0)));
    inner *= 1.0 - 0.45 * smoothstep(0.55, 1.0, k);
    inner += vec3(0.55, 0.42, 0.36) * pow(k, 8.0) * 0.25 * rings;
    c = mix(sky(d, outside), inner, hole);
  } else {
    // Round it: the sky behind bent toward the rim, into arcs.
    float beta = th - hole * a * a / max(th, 1e-4);
    c = sky(centre * cos(beta) + e * sin(beta), outside);
  }
  float w = 0.007 * a + 0.0006;
  c += hole * vec3(0.95, 0.93, 0.9) * exp(-pow((th - a) / w, 2.0)) * 1.1;
  c += hole * vec3(0.5, 0.48, 0.46) * 0.05 * exp(-max(0.0, th - a) / (0.3 * a + 0.002)) * step(a, th);
  c = mix(c, bent(d), tube);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Saturn's face: pale gold bands, fixed by hash.
function saturnFace(pen, w, h) {
  const band = pen.createLinearGradient(0, 0, 0, h);
  const stops = [[0, '#B8A88A'], [0.18, '#CDBB92'], [0.32, '#D8C9A0'], [0.42, '#BFA77A'], [0.5, '#E2D3AA'], [0.58, '#BFA77A'], [0.68, '#D8C9A0'], [0.82, '#C9B58C'], [1, '#A89878']];
  for (const [at, colour] of stops) band.addColorStop(at, colour);
  pen.fillStyle = band;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(${hash(i + 5) > 0.5 ? '120, 96, 60' : '240, 228, 196'}, ${0.06 + 0.1 * hash(i + 11)})`;
    pen.fillRect(0, h * (0.1 + 0.8 * hash(i + 31)), w, h * (0.004 + 0.012 * hash(i + 47)));
  }
}

// Saturn's rings, from the inside edge (left) to the outside (right): the C, B and A rings and the
// Cassini division between B and A.
function ringFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x += 1) {
    const f = x / w;
    let a = 0.25 + 0.15 * hash(x * 0.37);
    if (f > 0.18 && f < 0.55) a = 0.75 + 0.2 * hash(x * 0.53);
    if (f > 0.55 && f < 0.6) a = 0.06;
    if (f > 0.6 && f < 0.92) a = 0.55 + 0.15 * hash(x * 0.71);
    if (f > 0.84 && f < 0.85) a = 0.1;
    if (f > 0.97) a *= 1 - (f - 0.97) / 0.03;
    pen.fillStyle = `rgba(205, 191, 156, ${a.toFixed(3)})`;
    pen.fillRect(x, 0, 1, h);
  }
}

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };

  // The sun, one hard key light, and almost nothing from the stars: the faces away from it near black.
  const sunWay = new THREE.Vector3(...SUN).normalize();
  const sunlight = new THREE.DirectionalLight('#FFF4E0', 2.8);
  sunlight.position.copy(sunWay).multiplyScalar(100);
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight('#2A2E36', 0.08));

  // The sky, carried with the eye.
  const carried = new THREE.Group();
  scene.add(carried);
  const uniforms = {
    centre: { value: new THREE.Vector3(0, 0, -1) },
    front: { value: new THREE.Vector3(...FRONT).normalize() },
    alpha: { value: 0.006 },
    hole: { value: 0 },
    outside: { value: 0 },
    through: { value: 1 },
    spin: { value: 0 },
    tube: { value: 0 },
    run: { value: 0 },
  };
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(SKY, 64, 32)), keep(new THREE.ShaderMaterial({
    uniforms,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
  })));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  carried.add(dome);

  // Saturn: its banded face and its rings, the rings in its equator, tilted toward the eye.
  const saturn = new THREE.Group();
  carried.add(saturn);
  const body = new THREE.Mesh(keep(new THREE.SphereGeometry(SATURN.r, 48, 24)), keep(new THREE.MeshStandardMaterial({ map: keep(canvasTex(256, 128, saturnFace)), roughness: 1, metalness: 0 })));
  body.scale.y = 0.9;
  saturn.add(body);
  const ringShape = keep(new THREE.RingGeometry(SATURN.r * 1.24, SATURN.r * 2.27, 120, 1));
  const uv = ringShape.attributes.uv;
  const at = ringShape.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (Math.hypot(at.getX(i), at.getY(i)) - SATURN.r * 1.24) / (SATURN.r * 1.03), 0.5);
  const rings = new THREE.Mesh(ringShape, keep(new THREE.MeshBasicMaterial({ map: keep(canvasTex(512, 4, ringFace)), color: '#B8AC8C', transparent: true, side: THREE.DoubleSide, depthWrite: false })));
  rings.rotation.x = -Math.PI / 2;
  saturn.add(rings);
  saturn.rotation.set(0.32, 0, 0.42);

  // The ship herself, nose toward -z, the Ranger's hatch shut and nothing left of the berth, about a
  // mount at the hub that the outside camera turns her on as the ring spins.
  const hub = new THREE.Group();
  hub.position.set(-HUB[0], HUB[1], -HUB[2]);
  scene.add(hub);
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  ship.position.set(HUB[0], -HUB[1], HUB[2]);
  hub.add(ship);
  const parts = build(ship, kit(ACCENT, PAINT));
  parts.view.within = inRooms;
  Object.assign(parts, aboard(ship, parts.body));
  doors(parts, 0);
  ship.traverse((child) => {
    if (child.userData.gear || child.userData.ground) child.visible = false;
  });
  // The ring's modules, kept out of the pilot's windows so the sphere ahead is not hidden behind one;
  // the outside camera still shows the whole wheel.
  const wheel = ship.getObjectByName('endurance-ring');
  const far = ship.getObjectByName('endurance-gargantua');  // the orbit's Gargantua: the run draws its own
  if (far) far.visible = false;

  const eye = new THREE.Vector3();
  const lens = new THREE.Vector3(-SCREEN.at[0], SCREEN.at[1], -SCREEN.at[2]);  // the outside camera, in the effect's coordinates
  const way = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: 20000 },
    // p runs 0 to 1 through the run. Only numbers are set here; the shaders draw the rest.
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const now = stage(q, out);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      // The windows turn with the ring, so the sky wheels past them; the outside camera does not, so
      // it is the ship that turns in its picture.
      const outsideCamera = !!camera && eye.distanceTo(lens) < 1.5;
      if (wheel) wheel.visible = !camera || outsideCamera;
      const roll = outsideCamera ? 0 : now.spin;
      hub.rotation.z = outsideCamera ? -now.spin : 0;
      uniforms.spin.value = roll;
      // Ahead is out of the cockpit's windows: the pilot's line, turned into the sky's frame as it
      // wheels, so the sphere grows in the forward windows and Gargantua lies beyond it.
      const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
      uniforms.front.value.set(cr * FRONT[0] - sr * FRONT[1], sr * FRONT[0] + cr * FRONT[1], FRONT[2]).normalize();
      uniforms.centre.value.copy(uniforms.front.value).multiplyScalar(now.ahead ? 1 : -1);
      uniforms.alpha.value = now.alpha;
      uniforms.hole.value = now.hole;
      uniforms.outside.value = now.outside;
      uniforms.through.value = now.through;
      uniforms.tube.value = now.tube;
      uniforms.run.value = q;
      burn(parts, burning(q));
      // Saturn: going out, from ahead on the right round past the right-hand windows; coming home,
      // sliding away behind to the left. It wheels with the rest of the sky.
      saturn.visible = now.saturnShown;
      if (saturn.visible) {
        const bearing = out ? -1.2 + 1.5 * now.saturn : 2.9 - 1.1 * now.saturn;
        way.set(Math.sin(bearing), -0.12, -Math.cos(bearing)).normalize();
        const c = Math.cos(-roll);
        const s = Math.sin(-roll);
        way.set(c * way.x - s * way.y, s * way.x + c * way.y, way.z);
        saturn.position.copy(way).multiplyScalar(SATURN.far);
        body.rotation.y = 0.4 + 0.2 * q;
      }
    },
    dispose() {
      for (const thing of made) thing.dispose();
      ship.traverse((child) => {
        if (!child.isMesh && !child.isSprite) return;
        if (child.isMesh) child.geometry.dispose();
        for (const material of [child.material].flat()) {
          if (child.isMesh && !material.map?.userData.shared) material.map?.dispose();
          material.dispose();
        }
      });
    },
  };
}
