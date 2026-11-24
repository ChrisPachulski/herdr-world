// How Spindle flies (contract.md, "Flying from inside"; design.md, "Flight").
//
// The hull's levels. levels(drive, t) is called every frame the owner is aboard (spindle.js idle)
// and works out, from what the cabin is doing, how far each of the five platters has turned, how
// bright the core runs, and how hard the engines and the lift thrusters burn; hull.js look() shows
// them, and any part of the room that answers the core (the conduit, the column, the panel's glow)
// may read them too. On the berth the engines are dark, the core idles with a slow pulse and the
// platters index a notch now and then. Lifting off, the lift thrusters fire and the platters spin
// up together as the core brightens. The jump is the ship's own: the platters spin up one after
// another, I to V, the core runs white, and the snap. Settling into orbit and coming home, the
// same the other way.
//
// The jump as seen through the canopy (create): the stars draw into rings round the line ahead,
// the platters' tracks, white at the middle and blue-violet out to deep blue, rushing past faster
// and tighter, then a white snap, and a still field of stars. It is drawn in its own coordinates,
// the ship at the origin, nose toward -z, carried along with the eye. It depends on p alone.
import { THREE } from '../../../storyboard/rig.js';

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

///////////////
// The hull's levels
///////////////

const PLATTERS = 5;
const NOTCH = TAU / 24;                             // one index step of a platter on the berth
const INDEX = 7;                                    // seconds between a platter's index steps
const PICK = 3.5;                                   // how fast a platter's spin gathers, rad/s a second
const LONGEST = 0.1;                                // the longest a frame is taken to be, seconds
const SEQUENCE = 0.35;                              // seconds between one platter's spin-up and the next in the jump

// What the room's parts have asked of the hull: a platter spun up by its reader (nudge) and the
// core pulsed (pulse), each stamped with when. The archive's readers and the core room's keys
// write here; levels() reads it.
export const ASKED = { nudged: Array(PLATTERS).fill(-1e9), pulsed: -1e9 };
export const nudge = (i, t) => {
  if (i >= 0 && i < PLATTERS) ASKED.nudged[i] = t;
};
export const pulse = (t) => {
  ASKED.pulsed = t;
};

// Where the spin is kept from frame to frame.
const RUN = { t: null, angle: Array(PLATTERS).fill(0), speed: Array(PLATTERS).fill(0), phase: 'docked', since: 0 };

// How fast platter i wants to turn, in radians a second, in this phase.
function want(i, phase, f, since, t) {
  const asked = t - ASKED.nudged[i] < 2.5 ? 2.4 : 0;
  switch (phase) {
    case 'lift': return Math.max(asked, 1.6 * f);
    case 'jump': return since > i * SEQUENCE ? 9 : 1.6;
    case 'drop': return 3.0 * (1 - 0.6 * f);
    case 'orbit': return 0.7;
    case 'land': return 1.6 * f;
    default: return asked;
  }
}

// The levels at time t: { spin: [angle of each platter], core: 0 (cold) to 1 (white), engines,
// lifters: 0 to 1 }. drive is what the cabin is doing (contract.md, "drive").
export function levels(drive = {}, t = 0) {
  const phase = drive.phase ?? 'docked';
  const f = clamp(drive.flight ?? 0);
  const dt = RUN.t === null ? 0 : clamp(t - RUN.t, 0, LONGEST);
  RUN.t = t;
  if (phase !== RUN.phase) {
    RUN.phase = phase;
    RUN.since = t;
  }
  const since = t - RUN.since;
  for (let i = 0; i < PLATTERS; i += 1) {
    const target = want(i, phase, f, since, t);
    RUN.speed[i] += clamp(target - RUN.speed[i], -PICK * dt, PICK * dt);
    RUN.angle[i] = (RUN.angle[i] + RUN.speed[i] * dt) % TAU;
  }
  // On the berth each platter steps a notch every INDEX seconds, each a little after the last.
  const step = (i) => {
    const k = t / INDEX + i * 0.37;
    return (Math.floor(k) + ease(0, 0.12, k - Math.floor(k))) * NOTCH;
  };
  const spin = RUN.angle.map((a, i) => (phase === 'docked' ? a + step(i) : a));
  const kick = bump(0, 0.25, 1.6, t - ASKED.pulsed);
  let core = 0.3 + 0.04 * Math.sin(t * 1.3) + 0.5 * kick;
  let engines = 0;
  let lifters = 0;
  switch (phase) {
    case 'lift':
      core = 0.3 + 0.45 * f;
      engines = 0.25 * f;
      lifters = Math.min(1, f * 4) * (1 - 0.4 * f);
      break;
    case 'jump':
      core = 0.75 + 0.25 * ease(0, 1.2, since);
      engines = 1;
      break;
    case 'drop':
      core = 1 - 0.55 * f;
      engines = 0.7 - 0.5 * f;
      break;
    case 'orbit':
      core = 0.45 + 0.04 * Math.sin(t * 1.1);
      engines = 0.08;
      break;
    case 'land':
      core = 0.3 + 0.3 * f;
      engines = 0.15 * f;
      lifters = Math.min(1, f * 4) * (1 - 0.3 * f);
      break;
    default:
      break;
  }
  return { spin, core: clamp(core), engines: clamp(engines), lifters: clamp(lifters) };
}

///////////////
// The jump
///////////////

export const SECONDS = 6;
const RINGS = 72;                                   // the tracks
const DEEP = 600;                                   // how far ahead they reach
const FIELD = 1400;                                 // the still stars
const SKY = 600;                                    // and how far off they are
const RUN_LENGTH = 4200;                            // how far the tracks come over the jump

// Where the jump is at p: how far the tracks have come, how much they show, how tight they draw
// (1 their widest), how bright the core ahead runs, and how white the snap washes the view.
export function stage(p) {
  const show = ease(0.08, 0.26, p) * (1 - ease(0.8, 0.84, p));
  const come = RUN_LENGTH * (ease(0.06, 0.84, p) * 0.4 + ease(0.3, 0.84, p) * 0.6);
  const tight = 1 - 0.55 * ease(0.2, 0.8, p);
  const heart = ease(0.12, 0.6, p) * (1 - ease(0.84, 0.9, p));
  const snap = bump(0.8, 0.835, 0.9, p);
  return { show, come, tight, heart, snap };
}

// How the jump lights a room that looks out on it: how bright, and in what colour.
export function shine(p) {
  const { show, heart, snap } = stage(p);
  return { amount: Math.min(1, 0.25 * show + 0.35 * heart + snap), color: '#C9C2FF' };
}

// A track's colour by how far it lies off the line ahead: white at the middle, blue-violet, deep
// blue at the edge (13).
const GRADE = [new THREE.Color('#FFFFFF'), new THREE.Color('#B7A8FF'), new THREE.Color('#5A4BE0'), new THREE.Color('#22308F')];
function graded(k) {
  const at = clamp(k) * (GRADE.length - 1);
  const i = Math.min(GRADE.length - 2, Math.floor(at));
  return GRADE[i].clone().lerp(GRADE[i + 1], at - i);
}

export function create() {
  const scene = new THREE.Scene();
  const carried = new THREE.Group();
  scene.add(carried);

  // The tracks: thin rings round the line ahead, each at its own radius and depth.
  const tracks = [];
  const shapes = [];
  for (let i = 0; i < RINGS; i += 1) {
    const k = hash(i * 5 + 11);
    const r = 2 + 46 * k * k;
    const shape = new THREE.RingGeometry(r * 0.985, r, 72);
    shapes.push(shape);
    const material = new THREE.MeshBasicMaterial({ color: graded(k * 1.1), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const ring = new THREE.Mesh(shape, material);
    ring.userData = { r, depth: hash(i * 5 + 12) * DEEP, light: 0.45 + 0.55 * hash(i * 5 + 13) };
    ring.frustumCulled = false;
    carried.add(ring);
    tracks.push(ring);
  }

  // The core ahead: a white heart at the end of the line, its blue-violet bloom round it.
  const heart = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshBasicMaterial({ color: '#F4F0FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  heart.position.z = -DEEP;
  const bloom = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshBasicMaterial({ color: '#7564FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  bloom.position.z = -DEEP - 1;
  carried.add(bloom, heart);

  // The snap: the whole view washed white for a moment.
  const snap = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  snap.position.z = -5;
  snap.renderOrder = 3;
  carried.add(snap);

  // The still sky, over the half ahead.
  const spread = new Float32Array(FIELD * 3);
  const shades = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const ahead = 0.04 + 0.96 * hash(i * 3 + 7001);
    const round = hash(i * 3 + 7002) * TAU;
    const off = Math.sqrt(1 - ahead * ahead);
    spread.set([off * Math.cos(round) * SKY, off * Math.sin(round) * SKY, -ahead * SKY], i * 3);
    const k = 0.35 + 0.65 * hash(i * 3 + 7003) ** 2;
    shades.set([k * 0.92, k * 0.94, k], i * 3);
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const still = new THREE.Points(field, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  still.frustumCulled = false;
  carried.add(still);

  const at = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: DEEP + 200 },
    frame(p, camera) {
      const now = stage(clamp(p));
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      for (const ring of tracks) {
        const { r, depth, light } = ring.userData;
        const z = -(((depth - now.come) % DEEP) + DEEP) % DEEP - 2;
        ring.position.z = z;
        const s = now.tight + (1 - now.tight) * (r / 48);
        ring.scale.set(s, s, 1);
        const near = ease(0, 40, -z) * (1 - ease(DEEP * 0.7, DEEP, -z));
        ring.material.opacity = now.show * light * near;
        ring.visible = ring.material.opacity > 0.002;
      }
      heart.material.opacity = now.heart;
      bloom.material.opacity = 0.35 * now.heart;
      heart.visible = bloom.visible = now.heart > 0.002;
      snap.material.opacity = now.snap;
      snap.visible = now.snap > 0.002;
      still.material.opacity = 1 - Math.min(1, now.show / 0.4);
      still.visible = still.material.opacity > 0.002;
    },
    dispose() {
      for (const shape of shapes) shape.dispose();
      for (const ring of tracks) ring.material.dispose();
      for (const made of [heart, bloom, snap]) {
        made.geometry.dispose();
        made.material.dispose();
      }
      field.dispose();
      still.material.dispose();
    },
  };
}
