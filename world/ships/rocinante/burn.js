// The Epstein burn with a flip and burn, as seen through the Rocinante's armoured windows and on
// the forward telescope: what lies outside the ship from the moment it lights its drive until it
// coasts into its path round the planet (interior.flight, contract.md, "Flying from inside"). The
// ship has no faster-than-light drive, and the show keeps the stars still under thrust: it is the
// dust and ice specks streaming past the glass that carry the speed. A warm glow rises under the
// sill as the drive spools; the kick floods the cockpit white; the hard burn holds, the specks
// stream down past the windows and the planet grows on the telescope; the drive cuts and the specks
// drift; the ship flips end over end, the whole sky wheeling up past the windows and the sun
// crossing them; the drive lights again and brakes, the specks stream the other way and slow, and
// the planet's limb rises into the lower windows; the drive cuts and the ship coasts. Coming home
// there is no planet, and the sun swings aside.
//
// It is drawn in its own coordinates: the ship at the origin with its windows looking toward -z and
// its nose toward +y, as voyage.js places the hull (the hull's +z on the effect's -z). The sky is
// carried with the eye that looks at it and turned about x by the flip; the dust fills a box round
// the eye that is part of the sky, streaming down it the way the ship flies, so the flip wheels the
// specks round with the stars and turns their stream about with them. What it looks like depends on
// p alone: the stars and specks are placed by a hash of their number, and each picture only sets a
// few numbers the shaders read.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { hash } from './kit.js';
import { disposeScenery, gate, landingSite, overcast, terrainAt } from './approach.js';
import { approachGear, build as buildHull, burn } from './hull.js';
import { descentWake } from './drive.js';

export const SECONDS = 11;
const FIELD = 1500;                    // the still stars, over the whole sky
const SKY = 1500;                      // and how far off they are: drawn first, behind everything
const DUST = 320;                      // the specks round the eye, sparse
const BOX = 50;                        // the side of the box of space round the eye they fill
const RUN = 640;                       // how far they come over the whole burn, metres
const EXPOSE = 0.006;                  // how long a speck's streak is, in seconds of its run: a short dash, not a streak
const PLANET = 300;                    // the planet's radius
const AWAY = 25800;                    // how far ahead of the nose it lies at the start
const CLOSE = 285;                     // and at the end, along the ship's line
const ASIDE = 186;                     // how far off that line it lies, toward the keel at the start
const SUN = [-0.35, 0.04, -0.94];      // the system's sun at the start, low in the windows
const HOME_SUN = [-0.22, 0.12, -0.97]; // coming home, where it lies before it swings aside
const SWING = 1.2;                     // how far it swings, radians about the nose
const FAR = 30000;                     // the deepest the effect is drawn
const GLARE = 28000;                   // how far off the sun's disc is drawn

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// The drive's push through the two burns: the hard burn from the kick at 0.06 to the cut at 0.42,
// and the braking burn from the relight at 0.60 to the cut at 0.92.
const first = (p) => ease(0.06, 0.1, p) * (1 - ease(0.4, 0.42, p));
const second = (p) => ease(0.6, 0.625, p) * (1 - ease(0.9, 0.92, p));

// How fast the specks stream, 0 to 1, for the drive's push and the ship's speed: they run with the
// drive the moment it kicks, faster as the speed builds, slow to a drift once it cuts, and stop
// as the braking burn takes the last of the speed off.
const flowOf = (push, speed) => 0.3 * push + 0.7 * speed * (0.25 + 0.75 * push);

// The speed, the ground covered and the specks' run at every p, worked out once: the first burn
// brings the ship up to speed, the second takes it all off again.
const STEPS = 1024;
const SPEED = new Float32Array(STEPS + 1);
const COVERED = new Float32Array(STEPS + 1);
const STREAM = new Float32Array(STEPS + 1);
{
  let [a, b] = [0, 0];
  for (let i = 1; i <= STEPS; i += 1) {
    const p = (i - 0.5) / STEPS;
    a += first(p) / STEPS;
    b += second(p) / STEPS;
    SPEED[i] = a;
    COVERED[i] = b;
  }
  const [up, down] = [a, b];
  for (let i = 0; i <= STEPS; i += 1) SPEED[i] = Math.max(0, SPEED[i] / up - COVERED[i] / down);
  let [gone, run] = [0, 0];
  COVERED[0] = 0;
  for (let i = 1; i <= STEPS; i += 1) {
    const p = (i - 0.5) / STEPS;
    const v = (SPEED[i] + SPEED[i - 1]) / 2;
    gone += v / STEPS;
    run += flowOf(first(p) + second(p), v) / STEPS;
    COVERED[i] = gone;
    STREAM[i] = run;
  }
}
const at = (table, p) => {
  const x = clamp(p) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(x));
  return table[i] + (table[i + 1] - table[i]) * (x - i);
};
const RATE = RUN / STREAM[STEPS] / SECONDS;   // the specks' speed at a flow of 1, metres a second

// Where the burn is at p (0 to 1):
//   push     how hard the drive pushes, 0 to 1
//   kick     the flash of each kick
//   spool    the warm glow of the drive spooling, before each burn
//   level    how bright the drive burns, 0 cold to 1 white
//   speed    how fast the ship is going, 0 to 1 at the cut
//   travel   how far it has come, 0 to 1 at the end
//   flow     how fast the specks stream, 0 to 1
//   stream   how far they have come, metres
//   dust     how bright they are, 0 to 1
//   flip     the flip's turn of the sky about x: 0, then PI once it has flipped
//   planet   how far off the planet lies along the ship's line, metres
//   swing    how far the sun has swung aside on the way home, 0 to 1
//   battle   whether the decks are at battle stations
export function stage(p) {
  const q = clamp(p);
  const push = first(q) + second(q);
  const kick = bump(0.06, 0.068, 0.095, q) + bump(0.6, 0.607, 0.63, q);
  const spool = ease(0, 0.06, q) * (1 - ease(0.06, 0.12, q)) + 0.6 * ease(0.585, 0.6, q) * (1 - ease(0.6, 0.64, q));
  const speed = at(SPEED, q);
  const travel = at(COVERED, q) / COVERED[STEPS];
  const flow = flowOf(push, speed);
  return {
    push,
    kick,
    spool,
    level: Math.min(1, 0.35 * spool + push + kick),
    speed,
    travel,
    flow,
    stream: (at(STREAM, q) / STREAM[STEPS]) * RUN,
    dust: Math.min(1, 4 * flow),
    flip: Math.PI * ease(0.48, 0.6, q),
    planet: CLOSE * (AWAY / CLOSE) ** (1 - travel),
    swing: ease(0.1, 0.48, q),
    battle: push > 0.5,
  };
}

// How the burn lights a room that looks out on it: white-blue from the drive on the kicks and
// through each burn, warm while it spools, nothing in the cut and the flip.
export function shine(p) {
  const { push, kick, spool } = stage(p);
  return { amount: Math.min(1, 0.3 * push + 0.9 * kick + 0.2 * spool), color: kick > 0.3 || push > 0.3 ? '#D6E8FF' : '#FFC27A' };
}

// A speck: a short quad from where it is back along the way it streams, as long as its run over
// the exposure, a few pixels wide however far off it is. It is faded close to the glass and toward
// the edges of the box, where it wraps round to the other side. The box is the sky's, so the specks
// always stream down it, toward where the ship came from; the flip turns that about the windows.
const dustVertex = `
attribute vec4 seed;
attribute vec2 corner;
uniform float run;
uniform float tail;
const vec3 way = vec3(0.0, -1.0, 0.0);
varying float vLight;
varying float vEnd;
void main() {
  vec3 at = mod(seed.xyz * ${BOX.toFixed(1)} + way * run, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
  vec3 head = (modelViewMatrix * vec4(at, 1.0)).xyz;
  vec3 back = (modelViewMatrix * vec4(at - way * tail * (0.6 + 0.4 * seed.w), 1.0)).xyz;
  vec3 span = back - head;
  float long_ = length(span);
  vec3 along = long_ > 0.0001 ? span / long_ : vec3(0.0, 1.0, 0.0);
  vec3 side = normalize(cross(along, head) + vec3(0.000001, 0.0, 0.0));
  float wide = max(0.0035 * max(0.5, -head.z) / projectionMatrix[1][1], 0.012);
  vec3 to = mix(head - along * wide, back, corner.y) + side * corner.x * wide;
  float r = length(at);
  vLight = seed.w * smoothstep(2.5, 5.0, r) * (1.0 - smoothstep(${(BOX * 0.3).toFixed(1)}, ${(BOX * 0.48).toFixed(1)}, r)) / (1.0 + long_ / (wide * 8.0));
  vEnd = corner.y;
  gl_Position = projectionMatrix * vec4(to, 1.0);
}`;

const dustFragment = `
uniform float dust;
varying float vLight;
varying float vEnd;
void main() {
  gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vLight * dust * mix(1.0, 0.35, vEnd), 1.0);
}`;

const veilVertex = `
varying vec3 vWay;
void main() {
  vWay = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The drive's light from under the sill, brightest toward the tail (-y) and gone by halfway up the
// windows, and the kick's white flood over everything.
const veilFragment = `
uniform float glow;
uniform float flash;
uniform vec3 tint;
varying vec3 vWay;
void main() {
  float under = smoothstep(0.35, -0.6, vWay.y);
  gl_FragColor = vec4(tint * glow * under * 0.6 + vec3(flash * 0.85), 1.0);
}`;

const airVertex = `
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
void main() {
  vec4 seen = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vWorld = normalize(mat3(modelMatrix) * normal);
  vView = -seen.xyz;
  gl_Position = projectionMatrix * seen;
}`;

// The thin dusty air at the planet's limb, on its sunlit side.
const airFragment = `
uniform vec3 sun;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 6.0);
  float lit = smoothstep(-0.25, 0.4, dot(vWorld, sun));
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.6) * rim * lit * 0.9, 1.0);
}`;

// A red world's face, fixed by hash: rust and ochre plains, dark basalt uplands, a long rift, a
// scatter of craters, a pale cap at each pole and a few thin dust clouds.
function planetFace(pen, w, h) {
  const band = pen.createLinearGradient(0, 0, 0, h);
  band.addColorStop(0, '#E4D8C8');
  band.addColorStop(0.07, '#C08A62');
  band.addColorStop(0.35, '#B0643C');
  band.addColorStop(0.5, '#A65A36');
  band.addColorStop(0.7, '#B86E44');
  band.addColorStop(0.93, '#C08A62');
  band.addColorStop(1, '#E8DED2');
  pen.fillStyle = band;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    pen.fillStyle = `rgba(${hash(i + 3101) > 0.5 ? '232, 190, 150' : '96, 52, 32'}, ${0.05 + 0.08 * hash(i + 3201)})`;
    pen.fillRect(w * hash(i + 3301), h * (0.06 + 0.88 * hash(i + 3401)), w * (0.004 + 0.02 * hash(i + 3501)), h * (0.004 + 0.012 * hash(i + 3601)));
  }
  for (let i = 0; i < 70; i += 1) {
    pen.fillStyle = `rgba(70, 38, 26, ${0.12 + 0.25 * hash(i + 1101)})`;
    pen.beginPath();
    pen.ellipse(w * hash(i + 1201), h * (0.2 + 0.6 * hash(i + 1301)), w * (0.01 + 0.06 * hash(i + 1401)), h * (0.01 + 0.06 * hash(i + 1501)), hash(i + 1601) * Math.PI, 0, Math.PI * 2);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(60, 30, 20, 0.55)';
  pen.lineWidth = h * 0.012;
  pen.beginPath();
  pen.moveTo(w * 0.28, h * 0.5);
  pen.bezierCurveTo(w * 0.36, h * 0.47, w * 0.44, h * 0.53, w * 0.55, h * 0.49);
  pen.stroke();
  for (let i = 0; i < 160; i += 1) {
    const [x, y, r] = [w * hash(i + 2201), h * (0.12 + 0.76 * hash(i + 2301)), h * (0.003 + 0.018 * hash(i + 2401) ** 2)];
    pen.strokeStyle = 'rgba(245, 214, 180, 0.28)';
    pen.lineWidth = Math.max(1, r * 0.35);
    pen.beginPath();
    pen.arc(x, y, r, Math.PI * 0.9, Math.PI * 1.9);
    pen.stroke();
    pen.strokeStyle = 'rgba(60, 32, 22, 0.3)';
    pen.beginPath();
    pen.arc(x, y, r, Math.PI * 1.9, Math.PI * 2.9);
    pen.stroke();
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(240, 214, 186, ${0.06 + 0.12 * hash(i + 1701)})`;
    pen.beginPath();
    pen.ellipse(w * hash(i + 1801), h * (0.15 + 0.7 * hash(i + 1901)), w * (0.02 + 0.08 * hash(i + 2001)), h * (0.004 + 0.012 * hash(i + 2101)), 0, 0, Math.PI * 2);
    pen.fill();
  }
}

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010103');
  const site = landingSite(scene);
  const clouds = outbound ? null : overcast(scene);
  let arrival = null;
  const ring = gate(scene);
  const space = new THREE.Color('#010103');
  const horizon = new THREE.Color('#7592A6');
  const haze = new THREE.FogExp2(horizon, 0.004);
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();
  carried.add(sky);
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };

  // The sun's light, and a little from the stars.
  const sunlight = new THREE.DirectionalLight('#FFF2DC', 2.2);
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight('#5A6274', 0.35));

  // The still stars: points over the whole sky, a pixel or two across, drawn before anything else
  // and leaving no depth, so the planet and the sun stand in front of them however near they are.
  const spread = new Float32Array(FIELD * 3);
  const shades = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const up = 2 * hash(i * 3 + 9001) - 1;
    const round = hash(i * 3 + 9002) * Math.PI * 2;
    const off = Math.sqrt(1 - up * up);
    spread.set([off * Math.cos(round) * SKY, up * SKY, off * Math.sin(round) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 9003) ** 2;
    const warm = hash(i * 3 + 9004);
    shades.set([k * (0.9 + 0.1 * warm), k * 0.95, k * (1 - 0.12 * warm)], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  sky.add(stars);

  // The sun: a white-gold disc and its halo, facing the eye.
  const sunWay = new THREE.Vector3(...(outbound ? SUN : HOME_SUN)).normalize();
  const glare = new THREE.Group();
  sky.add(glare);
  const disc = (GLARE * 16) / 1800;
  const spill = disc * 7;
  glare.add(new THREE.Mesh(keep(new THREE.CircleGeometry(disc, 24)), keep(new THREE.MeshBasicMaterial({ color: '#FFF6E0', toneMapped: false, depthWrite: false }))));
  const halo = new THREE.Mesh(keep(new THREE.CircleGeometry(spill, 32)), keep(new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vAt; void main() { vAt = position.xy / ${spill.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying vec2 vAt; void main() { float r = length(vAt); gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * pow(1.0 - r, 3.0) * 0.8, 1.0); }',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  halo.position.z = disc * 0.1;
  glare.add(halo);

  // The planet it is bound for, lit by the sun, with its thin air at the limb. It lies ahead of the
  // nose and a little toward the keel, off the line the ship flies so as to come into a path round
  // it: far off a point on the telescope, near enough at the end that, flipped and braking tail
  // first, its limb rises into the lower windows.
  const map = keep(canvasTex(1024, 512, planetFace));
  const planet = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET, 96, 48)), keep(new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0 })));
  const air = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET * 1.006, 96, 48)), keep(new THREE.ShaderMaterial({
    uniforms: { sun: { value: new THREE.Vector3() } },
    vertexShader: airVertex,
    fragmentShader: airFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  planet.add(air);
  planet.visible = false;
  sky.add(planet);

  // The dust and ice: a box of specks round the eye, wrapping round as they stream, turned with the
  // sky by the flip.
  const seeds = new Float32Array(DUST * 4 * 4);
  const corners = new Float32Array(DUST * 4 * 2);
  const index = new Uint32Array(DUST * 6);
  for (let i = 0; i < DUST; i += 1) {
    const seed = [hash(i * 5 + 3001), hash(i * 5 + 3002), hash(i * 5 + 3003), 0.3 + 0.7 * hash(i * 5 + 3004)];
    for (let k = 0; k < 4; k += 1) {
      seeds.set(seed, (i * 4 + k) * 4);
      corners.set([k % 2 ? 1 : -1, k < 2 ? 0 : 1], (i * 4 + k) * 2);
    }
    index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  }
  const specks = keep(new THREE.BufferGeometry());
  specks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 4 * 3), 3));
  specks.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  specks.setAttribute('corner', new THREE.BufferAttribute(corners, 2));
  specks.setIndex(new THREE.BufferAttribute(index, 1));
  const dust = new THREE.Mesh(specks, keep(new THREE.ShaderMaterial({
    uniforms: { run: { value: 0 }, tail: { value: 0 }, dust: { value: 0 } },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })));
  dust.frustumCulled = false;
  sky.add(dust);

  // The drive's glow and the kick's flood: a sphere round the eye, seen from inside.
  const veil = new THREE.Mesh(keep(new THREE.SphereGeometry(40, 32, 16)), keep(new THREE.ShaderMaterial({
    uniforms: { glow: { value: 0 }, flash: { value: 0 }, tint: { value: new THREE.Color('#FFB86A') } },
    vertexShader: veilVertex,
    fragmentShader: veilFragment,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  })));
  veil.frustumCulled = false;
  veil.renderOrder = 5;
  carried.add(veil);
  const warm = new THREE.Color('#FFB86A');
  const hot = new THREE.Color('#BFDFFF');

  const eye = new THREE.Vector3();
  const lit = new THREE.Vector3();
  const nose = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3(1, 0, 0);
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: FAR },
    // p runs 0 to 1 through the burn. Only numbers are set here; the shaders draw the rest.
    frame(p, camera, out = outbound) {
      const now = stage(p);
      const descent = out ? 0 : ease(0.63, 0.91, p);
      site.visible = descent > 0;
      site.position.set(0, -3 - 250 * (1 - descent) ** 3, 0);
      site.rotation.y = Math.PI;
      if (arrival) arrival.group.visible = false;
      if (clouds) clouds.visible = false;
      glare.visible = descent < 0.86;
      ring.visible = out && p < 0.42;
      ring.position.set(8, 110 - 550 * clamp(p), -24);
      ring.rotation.x = Math.PI / 2;
      stars.visible = descent < 0.5;
      scene.background.copy(space).lerp(horizon, descent);
      scene.fog = site.visible ? haze : null;
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      sky.rotation.x = now.flip;
      // The specks stream against the way the ship goes, and turn with the sky: down past the
      // windows while it speeds up, wheeling round with the stars in the flip, up past them once
      // it brakes tail first.
      const u = dust.material.uniforms;
      u.run.value = now.stream;
      u.tail.value = now.flow * RATE * EXPOSE;
      u.dust.value = now.dust;
      dust.visible = now.dust > 0.002;
      const v = veil.material.uniforms;
      v.glow.value = Math.min(1, now.spool + 0.25 * now.push + 0.6 * now.kick);
      v.flash.value = Math.min(1, now.kick);
      v.tint.value.copy(warm).lerp(hot, Math.min(1, now.push + now.kick));
      veil.visible = now.spool + now.push + now.kick > 0.002;
      // The sun: going out, where it lies; coming home, swinging aside.
      lit.copy(sunWay);
      if (!out) lit.applyAxisAngle(nose, SWING * now.swing);
      glare.position.copy(lit).multiplyScalar(GLARE);
      glare.lookAt(eye);
      lit.applyAxisAngle(across, now.flip);
      sunlight.position.copy(lit).multiplyScalar(100);
      // Going out, the planet comes from far off ahead of the nose to near, under the windows.
      planet.visible = out;
      if (out) {
        planet.position.set(0, now.planet, ASIDE);
        planet.rotation.y = 0.4 + 0.3 * clamp(p);
        air.material.uniforms.sun.value.copy(lit);
      }
    },
    observe(p, camera) {
      if (outbound || p < 0.83) return false;
      if (!arrival) {
        const group = new THREE.Group();
        const parts = buildHull(group);
        group.children.find((item) => item.userData.ground).visible = false;
        const wake = descentWake(group);
        scene.add(group);
        arrival = { group, parts, wake };
      }
      const approach = ease(0.83, 1, p);
      const tracking = ease(0.908, 0.99, p);
      const x = -43 + 29 * tracking;
      const z = 417 - 331 * tracking;
      const ground = -10;
      camera.position.set(x, ground + terrainAt(x, z) + 3.0, z);
      camera.lookAt(-22 + 20 * tracking, 62 - 61 * tracking, 0);
      camera.far = FAR;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      this.frame(p, camera, outbound);
      site.position.set(0, ground, 0);
      site.rotation.y = 0;
      clouds.visible = true;
      stars.visible = false;
      glare.visible = false;
      // The ground camera sees the braking trail from the earlier, higher part of the drop.
      arrival.group.visible = true;
      arrival.group.position.y = 82 - 96 * approach;
      arrival.wake.rotation.x = Math.PI;
      arrival.wake.position.y = 17 + 4 * approach;
      arrival.wake.scale.y = 0.86 - approach * 0.28;
      arrival.wake.material.uniforms.strength.value = 0.87 * (1 - approach ** 2);
      approachGear(arrival.group, ease(0.918, 0.987, p));
      burn(arrival.parts, 0.30 * (1 - approach));
      return true;
    },
    dispose() {
      for (const thing of made) thing.dispose();
      disposeScenery(site);
      disposeScenery(ring);
      if (clouds) disposeScenery(clouds);
      if (arrival) disposeScenery(arrival.group);
    },
  };
}
