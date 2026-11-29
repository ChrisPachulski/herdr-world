// The Wasp's way aboard. F, a click or B on the Wasp is a short dip to dark and the owner sits in
// the seat, the canopy shut (interior.boardingArea in wasp.js). The climb kept here (plan.porch.aboard,
// ABOARD: to the ladder with the canopy rising, up the treads, over the sill and into the seat,
// the canopy coming down over them) is no longer played. On foot the same doors (interior.doors) are worked by walking up the ladder, by F or by
// the canopy lever. As they open (ajar 0 shut to 1 open), the small door at the RESCUE arrow on the port flank
// flips open and the T-handle behind it pulls out, the latch hooks along both sills turn free, and
// the canopy swings up on its back hinge, the gas struts either side of the headbox stretching with
// it (frames 15-19, 22, 32, 42). Shutting plays it the other way. The canopy in the room (the frame
// and glass seen from the seat) swings with the one on the hull.
//
// What it moves is what the hull's parts and the cockpit return by these names (design.md, "The
// way aboard"); any of them may be missing, and is then skipped:
//   parts.canopy                    a group hung at plan.HINGE: turned about x
//   parts.release                   { door, handle }: the door a group turned about y on its hinge, the handle slid out along +x
//   parts.latches                   groups turned about z, each its own hook
//   parts.struts                    [{ rod, foot, head }]: a rod (a mesh one metre long along +z, its middle at
//                                   its origin), the foot [x, y, z] in the hull, the head an Object3D in the canopy
//   room.cockpit.canopy             the room's canopy, a group hung at plan.HINGE in the room
import { THREE } from '../../../storyboard/rig.js';
import { between, shot } from '../stock.js';
import { OPEN, TIMING, PORCH, HELM, SEATED, THRESHOLD } from './plan.js';

const RELEASE = { door: 1.9, pull: 0.08 };          // how far the release door swings open (radians) and the handle pulls out (metres)
const LATCH = 1.1;                                  // how far each latch hook turns free, in radians

// From the ladder's foot, where the glide ends, into the seat: up the ladder between its
// stringers, over the sill in front of the raised canopy, and down before the headbox, the head
// coming round to the nose on the way. A climb, so never faster than a brisk walk (the test).
const CLIMB = [
  { t: 0, at: PORCH.stand, look: PORCH.look },
  { t: 1.0, at: [1.90, 2.00, 0.70], look: [-3.0, 1.75, 1.60] },
  { t: 1.8, at: [1.15, 2.70, 0.68], look: [-3.6, 1.30, 5.00] },
  { t: 2.6, at: [0.55, 2.80, 0.66], look: [-2.6, 1.00, 9.00] },
  { t: 3.4, at: [0.10, 2.40, 0.50], look: [-0.8, 0.90, 14.0] },
  { t: 4.2, at: HELM.eye, look: HELM.look },
];
const climb = shot(CLIMB);
// Over the sill the room is drawn, its cockpit still below the view, so the hull's own tub is never
// swapped for the room's in front of the owner. The room's coordinates are the hull's.
export const ABOARD = {
  seconds: CLIMB[CLIMB.length - 1].t,
  seat: SEATED,
  frame(t) {
    const pose = climb(t);
    return { ...pose, room: pose.at[0] < THRESHOLD.ship[0] };
  },
};

// How far along each stage of the way in is, eased, at `ajar`.
export function stages(ajar) {
  return {
    release: between(ajar, ...TIMING.release),
    latches: between(ajar, ...TIMING.latches),
    canopy: between(ajar, ...TIMING.canopy),
  };
}

const foot = new THREE.Vector3();
const head = new THREE.Vector3();
const ALONG = new THREE.Vector3(0, 0, 1);

// Stretch a strut's rod from its foot on the hull to its head on the canopy.
function stretch(strut, hull) {
  if (!strut?.rod || !strut.head || !strut.foot) return;
  strut.head.updateWorldMatrix(true, false);
  head.setFromMatrixPosition(strut.head.matrixWorld);
  hull.updateWorldMatrix(true, false);
  hull.worldToLocal(head);
  foot.set(...strut.foot);
  const long = Math.max(0.01, foot.distanceTo(head));
  strut.rod.position.copy(foot).lerp(head, 0.5);
  strut.rod.quaternion.setFromUnitVectors(ALONG, head.sub(foot).normalize());
  strut.rod.scale.set(1, 1, long);
}

export function doors(ajar, parts, room) {
  const k = stages(ajar);
  const swing = -OPEN * k.canopy;
  if (parts?.canopy) parts.canopy.rotation.x = swing;
  const inner = room?.cockpit?.canopy;
  if (inner) inner.rotation.x = swing;
  const release = parts?.release;
  if (release?.door) release.door.rotation.y = RELEASE.door * k.release;
  if (release?.handle) {
    release.handle.userData.rest ??= release.handle.position.x;
    release.handle.position.x = release.handle.userData.rest + RELEASE.pull * k.release;
  }
  for (const latch of parts?.latches ?? []) latch.rotation.z = LATCH * k.latches * (latch.userData.side ?? 1);
  const hull = parts?.canopy?.parent;
  if (hull) for (const strut of parts?.struts ?? []) stretch(strut, hull);
}
