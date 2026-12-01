// The sublight run, as seen round the Arwing's canopy: what lies outside the ship from the moment
// it clears the hangar until it comes out at the planet, or back at the station (interior.flight,
// contract.md, "Flying from inside"). An Arwing has no hyperdrive, so there is no jump. It goes
// out on a boost: the near stars snap from rest to past cruise and streak, and a blue-white bloom
// runs round the edge of the view; then it cruises, the far stars still and the near ones sliding
// past, three wingmen holding a diamond about it (one off each side and one high ahead), the
// system's star brightening ahead and to the left. Over the last half the planet grows from a
// point to a world filling about 26 degrees of the windscreen, a little left of the nose line so the
// targeting squares never sit on it: banded and mottled, lit on the side toward its star with a thin
// haze at the limb, its night side dark; the wingmen peel away before the arrival. Coming home it boosts out the same way, and the station's dark flank rises ahead with
// the hangar mouth (the world's own, world/deck.js: a wide, low opening in a grey frame lined with
// pale blue lamps) growing in the middle of it, the hangar seen through it in depth.
//
// While the run is outside the windows there is no hull in the picture, so this file flies its own
// Arwing with the owner in it: the ship as hull.js builds it, canopy shut, at the effect's origin
// turned to fly toward -z, so it lines up with the hull seen round the canopy on the berth. The
// wingmen are the same ship from the same solids, seen from 30 m and more, a dark canopy no one is
// seen through and the outlet lit, merged by material.
//
// A boost (kit.js motion.boost) speeds the near stars up to 2.2 times and stretches them up to
// three times, flares the far stars and drops the wingmen back 6 m. A barrel roll (motion.roll)
// turns everything outside (the sky root: stars, near stars, planet, station, wingmen) once round
// the line ahead, the other way: the owner's own Arwing holds still round them.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. What lies outside
// is carried along with the eye that looks at it. Stars, near stars and lamps are placed by a hash
// of their number; each picture sets only a few numbers.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit, BURN } from '../../../storyboard/shipkit.js';
import { modelled, burnExterior } from './hull.js';
import { PAL, PAINT, hash, motion, smooth, batch } from './kit.js';
import { OUTLET, WALKER_RISE } from './plan.js';

export const SECONDS = { out: 12, home: 8 };
const SKY = 1500;                                   // the far stars' shell
const STARS = 1800;
const MOTES = 260;                                  // the near stars that slide past
const DEEP = 900;                                   // how far ahead the near stars reach
const NEAR = 6;                                     // and the nearest
const FADE = [450, 800];                            // a near star fades in from the second distance to the first
const TUBE = [24, 220];                             // the near stars' distance off the line ahead
const SPEED = 300;                                  // the run's cruising speed, m/s
const STREAK = 0.011;                               // seconds of travel each near star's line is long
const SURGE_LINES = 360;                            // a single batch for the short, bright launch streaks
const BERTH_DETAIL = 44;                            // keep live fleet hulls within this many metres of the seat's berth
const BURST = { peak: 1.8, rise: 0.02, hold: 0.06, ease: 0.15, stop: 0.85 };  // the boost out: the pace it snaps to, when it gets there, holds till, and is back at cruise by; when the run starts slowing
const BANK = { roll: 0.2, yaw: 0.08 };              // the ship rolls into its turn and out again, and comes round this far
const BOOST = { pace: 1.2, stretch: 2, back: 6 };   // a boost: the pace it adds, the stretch it adds to a near star's line, how far the wingmen fall back
// The planet: how far, which way (a little left of the nose line and below it), when it shows, and
// its width at the end; and the way to its star, ahead and up to the left, which lights its left.
const PLANET = { at: 1000, way: new THREE.Vector3(-0.2, -0.04, -1).normalize(), from: 0.55, wide: (26 * Math.PI) / 180 };
const SUN = new THREE.Vector3(-0.62, 0.3, -0.72).normalize();
// The station, coming home: when it shows, how far off the mouth is when the ship stops, and the
// mouth itself, as world/deck.js builds it: the opening 128 by 25 m, the frame round it 170 by 32,
// its foot a little under the line the ship comes in on. The flank is a great curved wall whose
// skyline stands this far over the mouth.
const STATION = { from: 0.4, close: 125, mouth: [128, 25], frame: [170, 32], below: 6, skyline: 300, round: 8000, deep: 170 };
const TILE = 64;                                    // metres of the flank's plating in one tile of its picture
// The wingmen, about the eye: where each holds formation, its bob's phase, and which way it peels.
const SLOTS = [
  { at: [-24, -2, -51], phase: 0.3, peel: [-1, 0.5] },
  { at: [26, -3, -58], phase: 1.7, peel: [1, 0.5] },
  { at: [1, 13, -72], phase: 2.9, peel: [0.2, 1.2] },
];

const TAU = Math.PI * 2;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => smooth((x - a) / (b - a));
const flightEye = new THREE.Object3D();
flightEye.matrixWorldAutoUpdate = false;
const roomOffset = new THREE.Matrix4().makeTranslation(0, -WALKER_RISE, 0);

// The room supplies its own canopy frame. From the seated berth view, keep the nearby fleet
// and the actual hangar but leave distant ships' detailed hull groups out of the window pass.
export function prepareWindows(outside, drive) {
  if (!drive.seated) return;
  const { scene, craft, kind } = outside;
  const parts = craft.userData.parts;
  if (kind === 'orbit') burnExterior(craft.userData.parts, 0.55);
  const hidden = [];
  const hide = (object) => {
    if (!object?.visible) return;
    hidden.push(object);
    object.visible = false;
  };
  hide(kind === 'flight' ? scene.userData.arwingCanopy : craft.userData.parts?.canopy);
  if (kind === 'hangar' && drive.phase === 'docked') {
    const fleet = craft.parent?.parent;
    if (fleet && !fleet.isScene) {
      const origin = craft.getWorldPosition(new THREE.Vector3());
      const at = new THREE.Vector3();
      for (const anchor of fleet.children) {
        if (anchor === craft.parent) continue;
        for (const other of anchor.children) {
          if (other.userData.hull && other.getWorldPosition(at).distanceToSquared(origin) > BERTH_DETAIL ** 2) hide(other.userData.hull);
        }
      }
    }
  }
  // The room maps to the raised boarding sill. After lift-off the window camera follows
  // the moving pod, with the berth-only offset removed from that mapping.
  const followPod = kind === 'flight' || parts?.fold > 0;
  if (followPod) {
    const pod = parts?.frame?.body ?? craft;
    pod.updateWorldMatrix(true, false);
    flightEye.matrixWorld.multiplyMatrices(pod.matrixWorld, roomOffset);
    flightEye.userData = craft.userData;
    outside.craft = flightEye;
  }
  if (!hidden.length && !followPod) return;
  return () => {
    if (followPod) {
      outside.craft = craft;
      flightEye.userData = {};
    }
    for (const object of hidden) object.visible = true;
  };
}

export function sizeFlare(parts, surge) {
  parts?.burner?.flame.scale.setScalar(3.2 + 2.0 * surge);
}

// The pace at p, as a share of cruising speed: from rest it snaps up past cruise as the ship boosts
// out, holds, eases back to cruise, and slows to a stop over the end of the run.
export function pace(p) {
  const q = clamp(p);
  let v = BURST.peak;
  if (q < BURST.rise) v = BURST.peak * smooth(q / BURST.rise);
  else if (q > BURST.hold) v = BURST.peak - (BURST.peak - 1) * ease(BURST.hold, BURST.ease, q);
  if (q > BURST.stop) v *= 1 - ease(BURST.stop, 1, q);
  return v;
}

// The distance covered by p, as a share of a run at cruising speed throughout, summed once.
const STEPS = 1024;
const RUN = new Float64Array(STEPS + 1);
for (let i = 1; i <= STEPS; i += 1) RUN[i] = RUN[i - 1] + (pace((i - 1) / STEPS) + pace(i / STEPS)) / (2 * STEPS);

// How far the ship has come at p, in metres, over a run of `seconds`.
export function travelled(p, seconds) {
  const k = clamp(p) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(k));
  return SPEED * seconds * (RUN[i] + (RUN[i + 1] - RUN[i]) * (k - i));
}

// The boost out, 0 to 1: up at once, held, and gone soon after.
export function burst(p) {
  const q = clamp(p);
  if (q < 0.01) return smooth(q / 0.01);
  return 1 - ease(0.04, 0.08, q);
}

// How the ship lies against the sky at p: the roll in and out of the bank, and the heading it has
// still to come round, which is none at the end, so the planet or the hangar is dead ahead.
export function bank(p) {
  const q = clamp(p);
  return { roll: BANK.roll * Math.sin(Math.PI * q), yaw: BANK.yaw * (ease(0, 1, q) - 1) };
}

// How the run lights a cockpit that looks out on it: a cool starlight, warming to the hangar's glow
// as the mouth fills the view on the way home.
export function shine(p, outbound = true) {
  if (outbound) return { amount: 0.08 + 0.12 * ease(0.55, 1, p), color: '#E8E2D0' };
  return { amount: 0.08 + 0.5 * ease(0.6, 1, p), color: '#FFD7A0' };
}

// A near star is one short line from its point back toward the eye. It fades in far off and out
// again before it comes close, and it is dimmer the slower the ship goes (`pace`), so at rest it is
// no star on the planet's night side. `wall` is how far ahead the station's flank stands.
const moteVertex = `
attribute vec4 seed;
attribute float tail;
uniform float travel;
uniform float reach;
uniform float wall;
uniform float pace;
varying float vLight;
void main() {
  float ahead = mod(seed.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float z = -(${NEAR.toFixed(1)} + ahead) + tail * reach;
  vec2 out_ = vec2(cos(seed.x), sin(seed.x)) * seed.y;
  vLight = (0.45 + 0.55 * seed.w) * (1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, ahead)) * smoothstep(10.0, 70.0, ahead) * (1.0 - 0.8 * tail) * (0.15 + 0.85 * pace);
  vLight *= 1.0 - smoothstep(wall - 40.0, wall, -z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(out_, z, 1.0);
}`;

const moteFragment = `
varying float vLight;
void main() {
  gl_FragColor = vec4(vec3(0.88, 0.93, 1.0) * vLight, 1.0);
}`;

// The planet, lit by its own star: the day side its picture, the night side nearly black, a thin
// pale haze at the limb on the lit side; `fade` brings it in from nothing as it first shows.
const planetVertex = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const planetFragment = `
uniform sampler2D map;
uniform vec3 sun;
uniform float fade;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec3 n = normalize(vNormal);
  float day = clamp(dot(n, sun) * 1.1 + 0.08, 0.0, 1.0);
  vec3 ground = texture2D(map, vUv).rgb;
  float limb = pow(1.0 - clamp(dot(n, normalize(vView)), 0.0, 1.0), 3.0);
  vec3 colour = ground * (0.03 + 0.97 * day) + vec3(0.62, 0.74, 0.95) * limb * day * 0.9;
  gl_FragColor = vec4(colour * fade, fade);
}`;

///////////////
// Pictures
///////////////

// The planet's face, wrapped round it: broad warm bands of ochre and rust, mottled with darker
// ground and pale cloud, the same every time (hash).
function surface(pen, w, h) {
  const bands = ['#B9844E', '#A66E3C', '#C9975E', '#8F5A30', '#B57F4A', '#D2A56C', '#9C6436', '#BE8A52'];
  for (let k = 0; k < 24; k += 1) {
    pen.fillStyle = bands[Math.floor(hash(k + 61) * bands.length)];
    const y = (k / 24) * h;
    pen.fillRect(0, y, w, h / 24 + 1);
  }
  for (let k = 0; k < 140; k += 1) {
    const x = hash(k * 3 + 201) * w;
    const y = (0.12 + 0.76 * hash(k * 3 + 202)) * h;
    const r = (0.01 + 0.05 * hash(k * 3 + 203) ** 2) * w;
    pen.fillStyle = hash(k + 777) > 0.6 ? 'rgba(236, 222, 200, 0.22)' : 'rgba(70, 40, 22, 0.22)';
    pen.beginPath();
    pen.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (const [y, tint] of [[0.04, 'rgba(240, 236, 228, 0.7)'], [0.96, 'rgba(240, 236, 228, 0.6)']]) {
    pen.fillStyle = tint;
    pen.fillRect(0, (y - 0.04) * h, w, 0.08 * h);
  }
}

// One tile of the station's plating, TILE metres a side: dark greys, some plates split in four,
// darker seams and a few recessed slots, so the mouth's frame stands out against it.
function plating(pen, w, h) {
  pen.fillStyle = '#0D0F12';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  const s = w / n;
  const plate = (x, y, size, seed) => {
    const k = Math.round(22 + 6 * hash(seed));
    pen.fillStyle = `rgb(${k}, ${k + 2}, ${k + 5})`;
    pen.fillRect(x + 1, y + 1, size - 2, size - 2);
  };
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const seed = i * 13 + j * 7 + 901;
      if (hash(seed + 3) > 0.7) {
        for (let k = 0; k < 4; k += 1) plate(i * s + (k % 2) * (s / 2), j * s + Math.floor(k / 2) * (s / 2), s / 2, seed + k * 17);
      } else {
        plate(i * s, j * s, s, seed);
      }
      if (hash(i * 5 + j * 11 + 907) > 0.75) {
        pen.fillStyle = '#101215';
        pen.fillRect(i * s + s * 0.15, j * s + s * 0.44, s * 0.7, s * 0.06);
      }
    }
  }
}

// The hangar's deck seen from the mouth, its far end at the top: the warm floor under the floods,
// the lane lines running in, the pools of the bay floods along its sides and the dais's pale holo.
function hangarDeck(pen, w, h) {
  const floor = pen.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#8A6C48');
  floor.addColorStop(1, '#E2BE88');
  pen.fillStyle = floor;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 236, 190, 0.85)';
  for (const x of [0.3, 0.7]) for (let y = 0; y < h; y += 26) pen.fillRect(w * x - 2, y, 4, 14);
  for (const side of [0.06, 0.94]) {
    for (let k = 0; k < 5; k += 1) {
      const y = h * (0.1 + 0.2 * k);
      const pool = pen.createRadialGradient(w * side, y, 0, w * side, y, w * 0.14);
      pool.addColorStop(0, 'rgba(255, 238, 205, 0.55)');
      pool.addColorStop(1, 'rgba(255, 238, 205, 0)');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
  }
  const holo = pen.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.06);
  holo.addColorStop(0, 'rgba(159, 216, 255, 0.95)');
  holo.addColorStop(1, 'rgba(159, 216, 255, 0)');
  pen.fillStyle = holo;
  pen.fillRect(0, 0, w, h);
}

// A side of the hangar, the mouth at the left: the bays' lit openings in a row under a dark wall.
function hangarSide(pen, w, h) {
  pen.fillStyle = '#4A3C2E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 5; k += 1) {
    const x = w * (0.06 + 0.19 * k);
    const bay = pen.createLinearGradient(0, h * 0.3, 0, h);
    bay.addColorStop(0, '#7A6248');
    bay.addColorStop(1, '#D8B888');
    pen.fillStyle = bay;
    pen.fillRect(x, h * 0.32, w * 0.14, h * 0.68);
    pen.fillStyle = '#FFF2DA';
    pen.fillRect(x, h * 0.3, w * 0.14, h * 0.025);
  }
}

// The roof: dark plating crossed by the lamp troughs.
function hangarRoof(pen, w, h) {
  pen.fillStyle = '#231E19';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3128';
  for (let k = 1; k < 8; k += 1) pen.fillRect(0, (h * k) / 8 - 2, w, 4);
}

// The far wall: plates in the floods' light and the lit doorway of the stores in its middle.
function hangarEnd(pen, w, h) {
  pen.fillStyle = '#8C7253';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7A6248';
  for (let k = 1; k < 6; k += 1) pen.fillRect((w * k) / 6 - 1, 0, 2, h);
  pen.fillStyle = '#FFE4B8';
  pen.fillRect(w * 0.44, h * 0.35, w * 0.12, h * 0.65);
}

// The bloom round the edge of the view as the ship boosts: clear in the middle, blue-white at the
// rim.
function bloomRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
  r.addColorStop(0, 'rgba(200, 228, 255, 0)');
  r.addColorStop(0.55, 'rgba(200, 228, 255, 0.08)');
  r.addColorStop(1, 'rgba(225, 240, 255, 0.9)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

///////////////
// The Arwings
///////////////

// An Arwing as hull.js draws it (the Blender model), in a group turned to fly toward -z, its canopy shut, its engine
// lit. `glass` is its canopy's.
function arwing(m, glass) {
  const ship = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.y = Math.PI;
  ship.add(body);
  const parts = modelled(body, m, { glass });
  parts.canopy.rotation.x = 0;
  burnExterior(parts, 1);
  ship.traverse((child) => {
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });
  return { ship, parts };
}

// A wingman: the same ship as hull.js builds it, its canopy closed and dark, then merged into one
// mesh for each material under a group turned to fly toward -z, and the outlet's blue-white
// bloom, a sprite.
function wingman(m) {
  const tint = std('#14304E', { rough: 0.1, metal: 0.6 });
  const rough = new THREE.Group();                  // built here, then baked into the batch
  const parts = modelled(rough, m, { glass: tint });
  parts.burner.disc.material.color.set(BURN);
  rough.updateMatrixWorld(true);
  const kit = batch();
  rough.traverse((child) => {
    if (child.isMesh) kit.put(child.geometry.clone(), child.material, child.matrixWorld);
  });
  const ship = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.y = Math.PI;
  ship.add(body);
  kit.done(body, false);
  const [ox, oy, oz] = OUTLET.at;
  glow(body, BURN, 3.2, ox, oy, oz - OUTLET.deep - 0.34, 0.75);
  return ship;
}

// Where each wingman flies at p, and how it is turned: formation about the eye, bobbing a little,
// falling back with a boost; from p 0.8 they roll outward and climb away, before the planet fills
// the view or the hangar mouth comes close.
function fly(ship, slot, p, seconds, back) {
  const t = p * seconds;
  const off = ease(0.78, 0.92, p);
  const [px, py] = slot.peel;
  ship.position.set(
    slot.at[0] + px * 90 * off * off,
    slot.at[1] + 0.6 * Math.sin(t * 1.3 + slot.phase) + py * 60 * off * off,
    slot.at[2] + 0.8 * Math.sin(t * 0.7 + slot.phase * 2) - 30 * off + back,
  );
  ship.rotation.set(0.2 * off * py, -Math.sign(px) * 0.25 * off, -Math.sign(px || 1) * (0.06 * Math.sin(t * 0.9 + slot.phase) + 1.3 * off));
  ship.visible = off < 0.999;
}

function launchStreaks(sky) {
  const positions = new Float32Array(SURGE_LINES * 6);
  const colors = new Float32Array(positions.length);
  for (let i = 0; i < SURGE_LINES; i += 1) {
    const angle = TAU * hash(i + 700);
    const radius = 6 + 160 * hash(i + 1100) ** 1.5;
    const length = 2 + radius * (0.09 + 0.31 * hash(i + 1500));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const offset = i * 6;
    positions.set([radius * cos, radius * sin, -88, (radius + length) * cos, (radius + length) * sin, -88], offset);
    const tint = hash(i + 1900);
    colors.set([0.35 + 0.14 * tint, 0.44 + 0.21 * tint, 0.95, 0.06, 0.09, 0.28], offset);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const rays = new THREE.LineSegments(geometry, material);
  rays.name = 'arwing-surge-lines';
  rays.visible = false;
  sky.add(rays);
  return rays;
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000004');
  scene.add(new THREE.HemisphereLight('#C8D2E0', '#1A1E24', 1.1));
  const key = new THREE.DirectionalLight('#FFF2DC', 1.6);   // high over the left shoulder
  key.position.set(-60, 80, 30);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#B8C4D4', 0.7);  // low from the right
  fill.position.set(70, -20, 40);
  scene.add(fill);
  const textures = [];
  const keep = (texture) => {
    textures.push(texture);
    return texture;
  };

  // What is carried with the eye, and in it the sky root the barrel roll turns.
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();
  sky.name = 'arwing-sky';
  sky.rotation.order = 'ZYX';
  carried.add(sky);

  // The far stars: points on a shell all round, a pixel or two across.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * TAU;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.92, k * 0.95, k], i * 3);
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false }));
  stars.frustumCulled = false;
  sky.add(stars);

  // The near stars: short lines along the way ahead, from each back toward the eye.
  const seeds = new Float32Array(MOTES * 2 * 4);
  const tails = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i += 1) {
    const seed = [hash(i * 5 + 101) * TAU, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 1.4, hash(i * 5 + 103), hash(i * 5 + 104)];
    seeds.set(seed, i * 8);
    seeds.set(seed, i * 8 + 4);
    tails.set([0, 1], i * 2);
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 2 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  const motes = new THREE.LineSegments(lines, new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0 }, wall: { value: 1e6 }, pace: { value: 0 } },
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  motes.frustumCulled = false;
  motes.renderOrder = 6;                            // over the station, which is further off
  sky.add(motes);
  const rays = launchStreaks(sky);
  const surgeHalo = glow(sky, '#7D92FF', 32, 0, 0, -90, 0);
  const surgeCore = glow(sky, '#FFFFFF', 13, 0, 0, -89, 0);
  surgeHalo.name = 'arwing-surge-halo';

  // Ahead, outbound: the system's star, and the planet: a world lit from its star's side, drawn
  // with its own light (planetVertex), so the run's lights on the ships do not touch it.
  const ahead = new THREE.Group();
  sky.add(ahead);
  const star = glow(ahead, '#FFF1D2', 60, SUN.x * 2000, SUN.y * 2000, SUN.z * 2000, 0);
  star.material.depthTest = true;
  const world = keep(canvasTex(512, 256, surface));
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    uniforms: { map: { value: world }, sun: { value: SUN.clone() }, fade: { value: 0 } },
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    transparent: true,
  }));
  disc.name = 'arwing-planet';
  disc.rotation.set(0.35, 0.8, 0.12);
  disc.position.copy(PLANET.way).multiplyScalar(PLANET.at);
  ahead.add(disc);
  ahead.visible = outbound;

  // Ahead, coming home: the station's flank, a great curved wall of dark plating whose skyline
  // stands over the mouth, lit points in rows across it, and the hangar mouth with its frame, its
  // lamp lines and its faint field. They lie too close together for the depth buffer this far
  // off, so they are drawn in order, none writing depth, and the near stars stop at the flank.
  const home = new THREE.Group();
  sky.add(home);
  const fading = [];
  const flat = (color, o = {}) => {
    const made = new THREE.MeshBasicMaterial({ color, map: o.map ?? null, transparent: true, opacity: 0, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    fading.push([made, o.opacity ?? 1]);
    return made;
  };
  const sheet = (w, h, material, x, y, z, order) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.renderOrder = order;
    home.add(mesh);
    return mesh;
  };
  const [mw, mh] = STATION.mouth;
  const [fw, fh] = STATION.frame;
  const foot = -STATION.below - mh / 2;
  const plates = keep(canvasTex(256, 256, plating));
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  plates.repeat.set((2 * STATION.round) / TILE, (2 * STATION.round) / TILE);
  const flank = new THREE.Mesh(new THREE.CircleGeometry(STATION.round, 96), flat('#FFFFFF', { map: plates }));
  flank.position.set(0, foot + STATION.skyline - STATION.round, 0);
  flank.renderOrder = 1;
  home.add(flank);
  sheet(fw, fh, flat('#30353D'), 0, foot + fh / 2, 0.5, 2);
  const deep = STATION.deep;
  const inner = (geometry, picture, px, x, y, z, order) => {
    const mesh = new THREE.Mesh(geometry, flat('#FFFFFF', { map: keep(canvasTex(px[0], px[1], picture)) }));
    mesh.position.set(x, y, z);
    mesh.renderOrder = order;
    home.add(mesh);
    return mesh;
  };
  inner(new THREE.PlaneGeometry(mw, mh), hangarEnd, [512, 100], 0, foot + mh / 2, 1 - deep, 3);
  inner(new THREE.PlaneGeometry(mw, deep).rotateX(-Math.PI / 2), hangarDeck, [256, 340], 0, foot, 1 - deep / 2, 3.1);
  inner(new THREE.PlaneGeometry(mw, deep).rotateX(Math.PI / 2), hangarRoof, [128, 170], 0, foot + mh, 1 - deep / 2, 3.1);
  for (const side of [-1, 1]) inner(new THREE.PlaneGeometry(deep, mh).rotateY((-side * Math.PI) / 2), hangarSide, [340, 50], (side * mw) / 2, foot + mh / 2, 1 - deep / 2, 3.1);
  const roofLamps = [];
  for (let z = 1 - 8; z > 1 - deep; z -= 14) for (let x = -mw / 2 + 10; x <= mw / 2 - 10; x += 12) roofLamps.push(x, foot + mh - 0.6, z);
  const lampRows = new THREE.BufferGeometry();
  lampRows.setAttribute('position', new THREE.Float32BufferAttribute(roofLamps, 3));
  sheet(mw, mh, flat('#6FBFFF', { add: true, opacity: 0.06 }), 0, foot + mh / 2, 1.5, 4);
  const strip = flat('#9FD8FF', { add: true });
  sheet(mw, 0.5, strip, 0, foot + mh - 0.2, 2, 4);
  for (const side of [-1, 1]) sheet(0.5, mh, strip, side * (mw / 2 - 0.2), foot + mh / 2, 2, 4);
  const lampsAt = [];
  for (let x = -mw / 2 + 6; x <= mw / 2 - 6; x += 9) lampsAt.push([x, foot + mh - 0.2]);
  for (const side of [-1, 1]) for (let y = 2; y < mh; y += 5) lampsAt.push([side * (mw / 2 - 0.2), foot + y]);
  const frameLamps = new THREE.BufferGeometry();
  frameLamps.setAttribute('position', new THREE.Float32BufferAttribute(lampsAt.flatMap(([x, y]) => [x, y, 2.5]), 3));
  const lamps = (shape, color, size, add) => {
    const made = new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    fading.push([made, 1]);
    const points = new THREE.Points(shape, made);
    points.renderOrder = 5;
    points.frustumCulled = false;
    home.add(points);
    return points;
  };
  lamps(frameLamps, '#9FD8FF', 5, true);
  lamps(lampRows, '#FFF2DA', 3, true).renderOrder = 3.2;
  const TIERS = [                                   // how many, how far either side, rows, row spacing, top row under the skyline
    { count: 80, wide: 150, rows: 22, step: 8, top: 160 },
    { count: 80, wide: 600, rows: 30, step: 18, top: 14 },
    { count: 80, wide: 4200, rows: 60, step: 40, top: 14 },
  ];
  const dots = [];
  let n = 0;
  for (const tier of TIERS) {
    for (let k = 0; k < tier.count; k += 1, n += 1) {
      const x = (hash(n * 7 + 502) - 0.5) * 2 * tier.wide;
      const y = foot + STATION.skyline - tier.top - Math.floor(hash(n * 7 + 501) * tier.rows) * tier.step;
      if (Math.abs(x) < fw / 2 + 4 && y > foot - 6 && y < foot + fh + 4) continue;  // not on the mouth or its frame
      dots.push(x, y, 0.3);
    }
  }
  const flankLamps = new THREE.BufferGeometry();
  flankLamps.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  lamps(flankLamps, '#FFE2B0', 2, false);
  home.visible = false;

  // The owner's own Arwing at the origin, and the three wingmen in the sky root, with dark canopies.
  const paint = paintKit(PAL.accent, PAINT);
  const own = arwing(paint, null);
  own.ship.name = 'arwing-standin';
  scene.add(own.ship);
  scene.userData.arwingCanopy = own.parts.canopy;
  const lead = wingman(paint);
  const formation = SLOTS.map((slot, i) => {
    const ship = i ? lead.clone(true) : lead;
    ship.name = `arwing-wingman-${i + 1}`;
    ship.rotation.order = 'YXZ';
    sky.add(ship);
    return ship;
  });

  // The bloom round the edge of the view, held in front of the eye.
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: keep(canvasTex(256, 256, bloomRing)), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  bloom.renderOrder = 9;
  bloom.frustumCulled = false;
  scene.add(bloom);

  const eye = new THREE.Vector3();
  const forward = new THREE.Vector3();
  let extra = 0;                                    // metres the boosts have added
  let last = 0;
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 3000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const boost = motion.boost ?? 0;
      if (camera) {
        carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
        forward.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(bloom.quaternion));
        bloom.position.copy(eye).addScaledVector(forward, 1);
      }
      // The bank, and the barrel roll: everything outside turns the other way about the line ahead.
      const lie = bank(q);
      sky.rotation.set(0, lie.yaw, lie.roll - (motion.roll ?? 0));
      const now = pace(q);
      if (q < last) extra = 0;                      // the run started again
      if (q > last) extra += SPEED * now * BOOST.pace * boost * (q - last) * seconds;
      last = q;
      motes.material.uniforms.travel.value = travelled(q, seconds) + extra;
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * now * (1 + BOOST.pace * boost) * STREAK) * (1 + 2 * burst(q)) * (1 + BOOST.stretch * boost);
      motes.material.uniforms.pace.value = Math.min(1, now + boost);
      stars.material.size = 1.6 + 0.8 * boost;
      const surge = Math.max(burst(q), boost * 0.8);
      rays.visible = surge > 0.01;
      rays.material.opacity = surge * 0.87;
      rays.scale.set(1 + surge * 0.22, 1 + surge * 0.22, 1);
      surgeHalo.visible = surgeCore.visible = rays.visible;
      surgeHalo.material.opacity = surge * 0.83;
      surgeCore.material.opacity = surge;
      bloom.material.opacity = 0.6 * burst(q) + 0.35 * boost;
      sizeFlare(own.parts, surge);
      own.parts.burner.flame.material.opacity = 0.75 + 0.25 * surge;
      formation.forEach((ship, i) => fly(ship, SLOTS[i], q, seconds, BOOST.back * boost));
      ahead.visible = out;
      if (out) {
        home.visible = false;
        motes.material.uniforms.wall.value = 1e6;
        star.material.opacity = 0.35 + 0.65 * ease(0, 0.6, q);
        star.scale.setScalar(60 + 50 * ease(0, 0.6, q));
        const k = clamp((q - PLANET.from) / (1 - PLANET.from));
        const half = Math.atan(Math.tan(0.005) + (Math.tan(PLANET.wide / 2) - Math.tan(0.005)) * k * k);
        const size = PLANET.at * Math.tan(half);
        disc.scale.setScalar(size);
        disc.visible = q > PLANET.from;
        disc.material.uniforms.fade.value = ease(0, 0.15, k);
      } else {
        // The station comes on at the ship's own pace, so it closes as the near stars pass, and
        // stops with the ship, the mouth STATION.close ahead.
        const k = clamp((q - STATION.from) / (1 - STATION.from));
        const far = STATION.close + travelled(1, seconds) - travelled(q, seconds);
        home.position.set(0, 0, -far);
        home.visible = k > 0;
        const seen = ease(0, 0.15, k);
        for (const [material, most] of fading) material.opacity = most * seen;
        motes.material.uniforms.wall.value = home.visible ? far : 1e6;
      }
    },
    dispose() {
      // The glow sprites' picture is rig.js's own, shared by every sprite: only their materials go.
      scene.traverse((child) => {
        if (child.isSprite) {
          child.material.dispose();
          return;
        }
        if (child.geometry) child.geometry.dispose();
        for (const material of [child.material ?? []].flat()) material.dispose();
      });
      for (const texture of textures) texture.dispose();
    },
  };
}
