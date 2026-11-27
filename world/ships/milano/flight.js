// How the Milano flies: the wings' pose through take-off, the jump and landing, the pods' swivel
// and their burn, kept frame by frame. The hull (hull.js) only builds the shapes that move; it hands
// them over on its body as `body.userData.milano`:
//
//   { pose(k, s) {}, burn(level) {}, k, s }
//
// pose(k, s) turns the wings and blades to plan.js pose(k) (k 0 on the berth, LIFT_K the high V of
// lifting off, 1 flat in cruise) and the pods s of the way nozzle-down (0 level, 1 SWIVEL); burn(level)
// lights the pods, 0 dark to 1 full. Every hull of the Milano built while it is out flying (the one
// the world shows in orbit) follows the one being flown; one built on its berth stands as on the
// berth. The jump is the Milano's own (jump.js).
import { RATE, OPEN, LIFT_K, poseTarget, swivel } from './plan.js';
import { between } from '../stock.js';

export { create, shine, stage, SECONDS } from './jump.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

// Pose a hull k of the way through its flight pose and its pods s of the way down.
export function posed(body, k, s = 0) {
  const kit = body?.userData?.milano;
  if (!kit) return;
  kit.pose?.(k, s);
  kit.k = k;
  kit.s = s;
}

// Light a hull's pods.
export function burn(body, level) {
  const kit = body?.userData?.milano;
  if (!kit) return;
  kit.burn?.(level);
  kit.level = level;
}

// How far the Milano being flown is through its pose, and the hulls built while it is off its berth.
// The pose itself is kept by the room the owner is in (pose); a hull built in the meantime follows
// it only while its own landing gear is up, which is the one the world builds to show the ship in
// orbit. A Milano built on a berth, its gear down, stands as on the berth.
export const POSED = { body: null, k: 0, built: new Set() };

// Whether a hull's landing gear is folded away.
export const gearUp = (body) => body.children.some((child) => child.userData.gear && !child.visible);

// A hull just built: posed as the ship being flown is, if it is out, and kept to follow it.
export function adopt(body) {
  posed(body, 0, 0);
  burn(body, 0);
  if (POSED.body) POSED.built.add(body);
}

// Put a hull back as on its berth and forget its pose.
export function settle(parts = {}, room = null) {
  posed(parts.body, 0, 0);
  burn(parts.body, 0);
  parts.pose = null;
  if (room) room.pose = null;
  if (POSED.body === parts.body) {
    POSED.body = null;
    POSED.k = 0;
    POSED.built.clear();
  }
}

// The hangar poses its own craft through the real sortie, including the exterior camera cuts.
export function hangar(parts, level, { state, progress = 0, clearance = 0 }) {
  const body = parts?.body;
  const kit = body?.userData?.milano;
  if (!kit) return;
  kit.hangar = state;
  if (state === 'docked') {
    settle(parts);
    return;
  }
  let k = 1;
  let s = 0;
  if (state === 'winding') {
    k = LIFT_K * between(progress, 0.08, 0.96);
  } else if (state === 'lifting') {
    k = LIFT_K + (1 - LIFT_K) * between(progress, 0.48, 1);
    s = between(progress, 0.2, 0.37) * (1 - between(progress, 0.44, 0.88));
  } else if (state === 'outbound' || state === 'inbound') {
    k = 1 + (OPEN - 1) * between(clearance, 0, 26);
  } else if (['charging', 'arriving', 'jumping', 'away'].includes(state)) {
    k = OPEN;
  } else if (state === 'landing') {
    k = 1 + (LIFT_K - 1) * between(progress, 0, 0.55) - LIFT_K * between(progress, 0.68, 1);
    s = between(progress, 0, 0.3) * (1 - between(progress, 0.58, 0.72));
  }
  if (kit.k !== k || kit.s !== s) posed(body, k, s);
  const power = clamp(level);
  if (kit.level !== power) burn(body, power);
}

const GAIN = 4;                                     // how hard the pose closes on where it is going, a second
const PICK = 1.2;                                   // how fast the pose gathers pace, a second
const LONGEST = 0.1;                                // the longest a frame is taken to be, seconds
const NEAR = 0.002;                                 // close enough to where it is going to stop there

// Ease the pose on by one frame: t is the time in seconds, parts what the hull's build returned,
// drive what the cabin is doing, and `keep` where the pose is kept from frame to frame: the room the
// owner is in, which lasts the whole flight while the hull seen from outside is built again for
// orbit and for home. Poses that hull to match, swivels and lights its pods while it is off its
// berth, and returns how far through the pose it is.
export function pose(t, parts, drive = {}, keep = parts) {
  if (!parts?.body) return 0;
  const body = parts.body;
  const kit = body.userData.milano;
  const phase = drive.phase ?? 'docked';
  if (phase !== 'docked') POSED.body = body;
  if (kit?.hangar && (drive.outside ?? 'hangar') === 'hangar') {
    keep.pose = { k: kit.k, v: 0, t };
    POSED.k = kit.k;
    return kit.k;
  }
  const was = keep.pose ?? { k: kit?.k ?? 0, v: 0, t };
  const dt = clamp(t - was.t, 0, LONGEST);
  const step = RATE * dt;
  const target = poseTarget(drive);
  const want = clamp((target - was.k) * GAIN, -RATE, RATE);
  let v = was.v + clamp(want - was.v, -PICK * dt, PICK * dt);
  let k = was.k + clamp(v * dt, -step, step);
  if (Math.abs(target - k) < NEAR && Math.abs(v) < 0.02 && Math.abs(target - was.k) <= step) {
    k = target;
    v = 0;
  }
  if (phase === 'orbit' && kit?.hangar) {
    k = OPEN;
    v = 0;
  } else if (k <= 0 || k >= OPEN) {
    k = clamp(k, 0, OPEN);
    v = 0;
  }
  keep.pose = { k, v, t };
  const s = swivel(drive);
  const level = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? clamp(drive.flight ?? 0) : 1;
  if (kit && !kit.hangar) {
    if (kit.k !== k || kit.s !== s) posed(body, k, s);
    if (kit.level !== level) burn(body, level);
  }
  // The hulls built while it is out: the one showing it in orbit follows it, any other stands as on
  // its berth.
  for (const copy of POSED.built) {
    if (copy === body || copy.userData.milano?.hangar) continue;
    const up = gearUp(copy);
    const kk = up ? k : 0;
    if (copy.userData.milano?.k !== kk) posed(copy, kk, 0);
    const lit = up ? level : 0;
    if (copy.userData.milano?.level !== lit) burn(copy, lit);
  }
  POSED.k = k;
  if (k === 0 && target === 0 && POSED.body === body) {
    POSED.body = null;
    POSED.built.clear();
  }
  return k;
}
