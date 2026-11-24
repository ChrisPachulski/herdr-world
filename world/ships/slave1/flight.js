// How Slave I flies: the swing from lying to standing as it takes off, and back as it lands, the
// engines' burn, and the jump to hyperspace as it is seen through the canopy (interior.flight,
// contract.md, "Flying from inside").
//
// The swing. Taking off, the hull lifts level, then pitches up about its beam, the broad end
// rising first and the back face with its three lit exhausts swinging toward the aisle, until it
// stands on its tip; then, upright, it turns half round on itself to face the way it flies
// (plan.js, "The swing", frames 22-25). The cockpit is a level room the hull turns about, so the
// owner in it stays level: the craft flies level, as every ship does, and only the hull turns
// round it. stance() is called every frame the owner is aboard (slave1.js idle); it eases the
// swing toward where the cabin's phase wants it, never faster than SWING.rate a second, turns the
// hull and its wings to match, closes the ramp up into its channel off the berth, and lights the
// engines.
//
// The burn. White-hot at the core and orange in the bloom (frames 17, 19, 20, 25), blooming
// larger as it lifts, and throwing a warm wash over the deck under the hull while it is near it
// (frames 03, 06).
//
// The jump. No frame shows this ship jump; it borrows the Falcon's (falcon/lightspeed.js, read and
// never edited), so two ships in one universe make one hyperspace. Before and after it the burn
// is the white-orange three-engine burn.
import { THREE } from '../../../storyboard/rig.js';
import { SWING, RAMP, swingTarget, standing, pitchOf } from './plan.js';
import { ENGINE } from './kit.js';
import { create as lightspeed, shine, stage, SECONDS } from '../falcon/lightspeed.js';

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

// How far the Slave I being flown has swung, for the console and the rig to read; and the hulls
// built while it is off its berth. The swing itself is kept by the craft being flown; a hull
// built in the meantime follows it only while its own landing gear is up, which is the one the
// world builds to show that craft in orbit. A Slave I built on a berth, its gear down, lies.
export const SWUNG = { k: 0, built: new Set() };

// Whether a hull's landing gear is folded away.
export const gearUp = (body) => body.children.some((child) => child.userData.gear && !child.visible);

// The end of building a hull (slave1.js): keep its parts on it for the swing, and note it if it
// is built while the ship is off its berth. Returns the parts.
export function afloat(g, parts) {
  g.userData.thrust = parts;
  if (SWUNG.k > 0) SWUNG.built.add(g);
  return parts;
}

// Turn a hull `k` of the way through the swing, 0 lying to 1 standing: the hull pitched up about
// its beam and turned to face forward (plan.js, standing), and the wings on their pivots as it
// pitches, so they stay level all the way. The wings are what the hull's build left in
// g.userData.wings: groups whose origin is the pivot, built lying flat.
export function upright(body, k) {
  if (!body) return;
  const { quaternion, position } = standing(k);
  body.quaternion.copy(quaternion);
  body.position.copy(position);
  body.userData.swung = k;
  for (const wing of body.userData.wings ?? []) wing.rotation.x = WINGS * pitchOf(k);
}

// Lay a hull flat again and forget its swing.
export function settle(parts = {}, room = null) {
  upright(parts.body, 0);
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
const STOWED = 0.07;                                // how much shorter the plate draws closed up, so its foot meets the tail's rim

const COLD = new THREE.Color(ENGINE.cold);
const HOT = new THREE.Color(ENGINE.hot);

// The engines lit by `level` (0 cold to 1 full burn), and the wash on the deck by `wash`. The
// hull's build gives what it lights: `flame`, the throats' mesh, whose colour runs from cold to
// hot; `plumes`, a group of glow sprites, shown and grown with the burn (each keeps the size it
// was built at as its smallest); `wash`, an object on the deck under the engines whose children's
// opacity is the wash's.
export function burn(parts, level, wash = 0) {
  if (!parts) return;
  const on = level > 0.02;
  if (parts.flame?.material?.color) parts.flame.material.color.copy(COLD).lerp(HOT, clamp(level * 1.4));
  if (parts.plumes) {
    parts.plumes.visible = on;
    if (on) parts.plumes.children.forEach((sprite, i) => {
      sprite.userData.size ??= sprite.scale.x;
      sprite.scale.setScalar(sprite.userData.size * (0.7 + 0.9 * level));
      if (sprite.material) sprite.material.opacity = sprite.userData.lit = (0.5 + 0.45 * level) * (0.92 + 0.08 * Math.sin(i * 2.3));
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
  stow(parts, clamp(level * 4));
  burn(parts, level, wash);
  // The hulls built while it is out: the one showing it in orbit follows it, any other lies.
  for (const body of SWUNG.built) {
    if (body === parts.body) continue;
    const up = gearUp(body);
    if ((body.userData.swung ?? 0) !== (up ? k : 0)) upright(body, up ? k : 0);
    stow(body.userData.thrust, up ? clamp(level * 4) : 0);
    burn(body.userData.thrust, up ? level : 0);
  }
  SWUNG.k = k;
  if (k === 0 && target === 0) SWUNG.built.clear();
  return k;
}

///////////////
// The jump
///////////////

// What is seen through the canopy from the jump to the drop: the Falcon's lightspeed, as it is.
export const create = (options) => lightspeed(options);
