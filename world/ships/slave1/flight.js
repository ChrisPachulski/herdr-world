// How Slave I flies: the swing from lying to standing as it takes off, and back as it lands, the
// engines' burn, and the jump to hyperspace as it is seen through the canopy (interior.flight,
// contract.md, "Flying from inside").
//
// The hull lifts level. Then its broad end rises as the ship banks and turns, showing the three
// exhausts through the swing (22-25). The berth's sortie moves the hull. The cabin reads its
// progress and keeps the walking deck level through the flight.
//
// The burn. White-hot at the core and orange in the bloom (frames 17, 19, 20, 25), blooming
// larger as it lifts, and throwing a warm wash over the deck under the hull while it is near it
// (frames 03, 06).
//
// The jump. No frame shows this ship jump; it makes the one every Star Wars ship with a hyperdrive
// makes, The Phantom Menace's (falcon/lightspeed.js, read and never edited), so the whole universe
// has one hyperspace: through the canopy, and from outside the three exhausts flaring blue-white as
// it streaks away (flare, and hangar below).
import { THREE } from '../../../storyboard/rig.js';
import { SWING, RAMP, ENGINES, swingTarget, standing, pitchOf, bankOf, zAt } from './plan.js';
import { ENGINE } from './kit.js';
import { create as lightspeed, shine, stage, SECONDS, jumpFlare, lightJump } from '../falcon/lightspeed.js';

export { shine, stage, SECONDS };

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

///////////////
// The hull through the swing
///////////////

const WINGS = Math.PI / 2;                          // how far the wings turn on their pivots, lying to standing

// How far the Slave I being flown has swung, for the console and the rig to read.
export const SWUNG = { k: 0 };

// The standalone gear pose also closes the boarding plate. The timed hangar pose can keep the
// plate out independently during the first stage of lift.
export function afloat(g, parts) {
  const poseGear = parts.poseGear;
  const legs = poseGear ? [] : g.children.filter((child) => child.userData.gear).map((object) => ({
    object,
    root: object.userData.gear.into ? new THREE.Vector3(...object.userData.gear.into) : object.position.clone(),
    start: object.position.clone(),
    scale: object.scale.clone(),
  }));
  parts.poseGear = (k) => {
    if (poseGear) poseGear(k);
    else {
      const up = smooth(0, 1, k);
      for (const { object, root, start, scale } of legs) {
        const fold = object.userData.gear.fold;
        if (fold) fold(up);
        else {
          object.visible = up < 0.97;
          object.position.copy(start).lerp(root, up);
          object.scale.copy(scale).multiplyScalar(Math.max(1 - up, 0.001));
        }
      }
    }
    stow(parts, smooth(0.15, 0.85, k));
  };
  return parts;
}

// Turn a hull `k` of the way through the swing, 0 lying to 1 standing: the hull pitched up about
// its beam and turned to face forward (plan.js, standing). The wings turn on their pivots to
// counter the hull's pitch, then finish level. The wings are what the hull's build left in
// g.userData.wings: groups whose origin is the pivot, built lying flat.
export function upright(body, k) {
  if (!body) return;
  const pose = standing(k, bankOf(k), smooth(0.12, 0.76, k));
  const { quaternion, position } = pose;
  body.quaternion.copy(quaternion);
  body.position.copy(position);
  body.userData.swung = k;
  for (const wing of body.userData.wings ?? []) wing.rotation.x = WINGS * pitchOf(k);
  body.userData.poseCanopy?.(k, pose);
}

// Lay a hull flat again and forget its swing.
export function settle(parts = {}, room = null) {
  upright(parts.body, 0);
  stow(parts, 0);
  parts.stance = null;
  if (room) room.stance = null;
}

///////////////
// The ramp and the burn
///////////////

// The ramp, `level` of the way from resting on the deck (0) to closed up in its channel (1).
// `parts.ramp` is a group whose origin is the hinge at the doorway's sill, the plate along -z.
export function stow(parts, level) {
  if (!parts?.ramp) return;
  const k = clamp(level);
  parts.ramp.rotation.x = -(RAMP.down + (RAMP.stow - RAMP.down) * k);
  parts.ramp.scale.z = 1 - STOWED * k;
  const lamps = parts.ramp.getObjectByName('ramp-lamps');
  if (lamps) lamps.visible = k < 0.05;
}
const STOWED = 0.039;                               // how much shorter the plate draws closed up, so its foot meets the tail's rim

const COLD = new THREE.Color(ENGINE.cold);
const HOT = new THREE.Color(ENGINE.hot);
const COOL = new THREE.Color(ENGINE.cool);

// The engines lit by `level` (0 cold to 1 full burn), and the wash on the deck by `wash`. The
// hull's build gives what it lights: `flame`, the throats' mesh, whose colour runs from cold to
// hot; `plumes`, a group of glow sprites, shown and grown with the burn (each keeps the size it
// was built at as its smallest); `wash`, an object on the deck under the engines whose children's
// opacity is the wash's.
export function burn(parts, level, wash = 0, tone = 'warm') {
  if (!parts) return;
  const on = level > 0.02;
  const cool = tone === 'cool';
  if (parts.flame?.material?.color) parts.flame.material.color.copy(COLD).lerp(cool ? COOL : HOT, clamp(level * 1.4));
  if (parts.plumes) {
    parts.plumes.visible = on;
    if (on) parts.plumes.children.forEach((sprite, i) => {
      sprite.userData.size ??= sprite.scale.x;
      sprite.scale.setScalar(sprite.userData.size * (0.76 + 0.94 * level));
      if (sprite.material) {
        sprite.userData.warm ??= sprite.material.color.clone();
        sprite.material.color.copy(cool ? COOL : sprite.userData.warm);
        sprite.material.opacity = sprite.userData.lit = sprite.userData.opacity * (0.36 + 0.64 * level) * (0.92 + 0.08 * Math.sin(i * 2.3));
      }
    });
  }
  if (parts.wash) {
    parts.wash.visible = wash > 0.01;
    parts.wash.traverse((child) => {
      if (child.material) {
        child.userData.opacity ??= child.material.opacity;
        child.material.opacity = child.userData.opacity * clamp(wash);
      }
    });
  }
  if (parts.lowLiftExhaust) {
    const swing = parts.body.userData.swung ?? 0;
    const clear = 1 - smooth(0.45, 0.94, swing);
    const hot = clamp(Math.max(wash, 0.78 * smooth(0, 0.18, swing)) * level * clear);
    parts.lowLiftExhaust.visible = hot > 0.02;
    for (const sprite of parts.lowLiftExhaust.children) {
      sprite.scale.copy(sprite.userData.extent).multiplyScalar(parts.lowLiftExhaust.visible ? 1 : 0);
      sprite.material.opacity = sprite.userData.opacity * hot * (sprite.userData.nearDeck ? wash : 1);
    }
  }
}

// The berth's actual phase drives its hull. The block under the tip is included in the clearance
// the sortie planner reserves for the upright shape.
export const HANGAR_BOUNDS = { fore: 11.5, aft: 11.5, half: 10.5, tall: 12, below: 10.2 };
export const GEAR_TIMING = { retract: [0.24, 0.75], deploy: [0.22, 0.92] };

export function hangar(parts, brightness, { state, progress = 0 }) {
  const p = clamp(progress);
  let swing = 1;
  let ramp = 1;
  let level = Math.max(0.55, clamp(brightness));
  let wash = 0;
  switch (state) {
    case 'docked':
      swing = ramp = level = 0;
      break;
    case 'winding':
      swing = ramp = 0;
      level = smooth(0, 1, p) * 0.72;
      wash = level;
      break;
    case 'lifting':
      swing = smooth(0.40, 1, p);
      ramp = smooth(0.12, 0.34, p);
      level = 0.72 + 0.28 * smooth(0, 0.7, p);
      wash = 1 - smooth(0.33, 0.72, p);
      break;
    case 'landing':
      swing = 1 - smooth(0.03, 0.6, p);
      ramp = 1 - smooth(0.8, 1, p);
      level = 0.72 * (1 - smooth(0.62, 1, p));
      wash = level * smooth(0.26, 0.76, p);
      break;
    case 'away':
      level = 0;
      break;
  }
  parts.hangarPhase = state;
  upright(parts.body, swing);
  stow(parts, ramp);
  burn(parts, level, wash);
  lightJump(parts.jump, state, p);
  if (parts.magazine?.level) magazinePose(parts, false, 0);
}

export function magazinePose(parts, armed, t, inOrbit = false) {
  if (!parts?.poseChargeBay) return;
  const before = parts.magazine ??= { level: 0, t: t - 0.1 };
  const stride = clamp(t - before.t, 0, 0.1) / 0.8;
  const level = inOrbit ? clamp(before.level + (armed ? stride : -stride)) : 0;
  before.t = t;
  if (before.level === level) return;
  before.level = level;
  parts.poseChargeBay(smooth(0, 1, level));
}

export function orbitPose(parts) {
  if (!parts || parts.body.userData.swung === 1) return;
  upright(parts.body, 1);
  stow(parts, 1);
  burn(parts, 1, 0, 'cool');
}

///////////////
// The swing, frame by frame
///////////////

const GAIN = 4;                                     // how hard the swing closes on where it is going, a second
const LONGEST = 0.1;                                // the longest a frame is taken to be, seconds
const NEAR = 0.002;                                 // close enough to where it is going to stop there

// How lit the engines are, and how bright the wash on the deck, for what the cabin is doing: cold
// on the berth; lighting through lifting off and landing; full burn off the berth. The wash is
// brightest just off the deck and gone by the time it is well up.
function thrust(drive) {
  const phase = drive.phase ?? 'docked';
  if (phase === 'docked') return { level: 0, wash: 0 };
  const near = (drive.outside ?? 'hangar') === 'hangar' && (phase === 'lift' || phase === 'land');
  const f = clamp(drive.flight ?? 0);
  const level = near ? smooth(0, 0.3, f) : 1;
  return { level, wash: near ? smooth(0, 0.1, f) * (1 - smooth(0.35, 0.8, f)) : 0 };
}

// Ease the swing on by one frame: t is the time in seconds, parts what the hull's build returned,
// drive what the cabin is doing, and `keep` where the swing is kept from frame to frame: the room
// the owner is in, which lasts the whole flight while the hull seen from outside is built again
// for orbit and for home. Turns that hull to match, closes the ramp and lights the engines while
// it is off its berth, and returns how far through the swing it is, 0 lying to 1 standing.
export function stance(t, parts, drive = {}, keep = parts) {
  if (!parts?.body) return 0;
  if (parts.hangarPhase) {
    const k = (drive.outside ?? 'hangar') === 'hangar' ? (parts.body.userData.swung ?? 0) : 1;
    keep.stance = { k, v: 0, t };
    SWUNG.k = k;
    return k;
  }
  const was = keep.stance ?? { k: parts.body.userData.swung ?? 0, v: 0, t };
  const dt = clamp(t - was.t, 0, LONGEST);
  const step = SWING.rate * dt;
  const target = swingTarget(drive);
  // The pace it wants: toward the target, slowing as it nears it, never past the rate. The pace
  // it has gathers toward that, so the hull starts and stops turning gently.
  const want = clamp((target - was.k) * GAIN, -SWING.rate, SWING.rate);
  let v = was.v + clamp(want - was.v, -SWING.pick * dt, SWING.pick * dt);
  let k = was.k + clamp(v * dt, -step, step);
  // Close and nearly still: settle on the target, if that is within this frame's turn.
  if (Math.abs(target - k) < NEAR && Math.abs(v) < 0.02 && Math.abs(target - was.k) <= step) {
    k = target;
    v = 0;
  }
  if (k <= 0 || k >= 1) {
    k = clamp(k);
    v = 0;
  }
  keep.stance = { k, v, t };
  if ((parts.body.userData.swung ?? 0) !== k) upright(parts.body, k);
  const { level, wash } = thrust(drive);
  const f = drive.flight ?? 0;
  const ramp = {
    docked: 0,
    lift: (drive.outside ?? 'hangar') === 'hangar' ? smooth(0.18, 0.33, f) : 1,
    land: smooth(0.05, 0.22, f),
  }[drive.phase ?? 'docked'] ?? 1;
  stow(parts, ramp);
  burn(parts, level, wash);
  SWUNG.k = k;
  return k;
}

///////////////
// The jump
///////////////

// What is seen through the canopy from the jump to the drop: every Star Wars ship's jump, as it is.
export const create = (options) => lightspeed(options);

// The jump's flare on the back face, in the hull's own coordinates, facing out of it as the
// exhausts do: a ring at each round nozzle, halos along the slot, the flash over the hull's middle.
export function flare(g) {
  const { slot, nozzles } = ENGINES;
  const engines = [
    ...[-1, 1].map((side) => [side * nozzles.x, 0.14, zAt(nozzles.u), nozzles.r]),
    ...[-0.6, 0, 0.6].map((k) => [k * slot.half, 0.085, zAt(slot.u), slot.wide, false]),
  ];
  return jumpFlare(g, { engines, aft: [0, -1, 0], centre: [0, 2.5, zAt(9)], span: 21 });
}
