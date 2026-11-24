// Serenity's cargo ramp: the way aboard. It stands shut in the cargo door in the mid-body's face
// under the neck, swings down from its foot on two rams, and runs its tread out to the deck (frames
// 12, 13: the tall opening full of daylight, the grating runner leading in). hull.js hangs it in
// the door with build(); the ship's doors() lowers it with lower(). Its measures are in lines.js.
import { THREE, cyl, box } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { SILL, DOOR, RAMP, swingOf, runOf } from './lines.js';

// The two rams that lower the ramp: each from a lug on the door's frame over the opening, outside
// its jamb, to one on the leaf's edge. A barrel at the frame's end and a rod the rest of the way,
// fitted to the leaf wherever it is.
const RAM = { across: 1.62, anchor: [SILL[1] + DOOR.high - 0.2, SILL[2] + 0.1], lug: [1.9, 0.06] };
const UP = new THREE.Vector3(0, 1, 0);
function fitRams(set, swing) {
  const [ly, lz] = RAM.lug;
  for (const { side, barrel, rod } of set ?? []) {
    const from = new THREE.Vector3(side * RAM.across, RAM.anchor[0], RAM.anchor[1]);
    const to = new THREE.Vector3(side * RAM.across, SILL[1] + ly * Math.cos(swing) - lz * Math.sin(swing), SILL[2] + ly * Math.sin(swing) + lz * Math.cos(swing));
    const way = to.clone().sub(from);
    const long = Math.max(0.05, way.length());
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize());
    const sleeve = Math.min(long, Math.max(0.35, long * 0.45));
    barrel.quaternion.copy(turn);
    barrel.scale.set(1, sleeve, 1);
    barrel.position.copy(from).addScaledVector(way, sleeve / long / 2);
    rod.quaternion.copy(turn);
    rod.scale.set(1, long, 1);
    rod.position.copy(from).addScaledVector(way, 0.5);
  }
}

// Lower or raise the ramp: `ajar` from 0, shut in the door, to 1, down with its tread on the deck.
export function lower(parts, ajar) {
  const swing = swingOf(ajar);
  if (parts?.ramp) parts.ramp.rotation.x = swing;
  if (parts?.tread) parts.tread.position.y = runOf(ajar);
  fitRams(parts?.rams, swing);
}

// The ramp in the door, built from its hinge: the leaf with its cleats and kerbs, and inside it the
// tread that runs out to reach the deck. Shut, the tread lies wholly inside the leaf; the face walked
// on is the hinge's own plane (local z = 0), its cleats standing up from it once it is down. Then the
// rams and their lugs on the door's frame. `face` is the leaf's plate, `rib` its cleats and kerbs.
// Returns { ramp, tread, rams }, shut.
export function build(g, face, rib) {
  const ramp = hinge(g, ...SILL);
  const width = DOOR.half * 2 - 0.1;
  box(ramp, width, RAMP.leaf, 0.12, face, 0, RAMP.leaf / 2, 0.06);
  for (let i = 0; i < 8; i += 1) box(ramp, width - 0.4, 0.04, 0.04, rib, 0, 0.2 + i * 0.3, -0.02, false);
  for (const side of [-1, 1]) box(ramp, 0.1, RAMP.leaf, 0.16, rib, side * (width / 2 - 0.05), RAMP.leaf / 2, 0.04, false);
  for (let i = 0; i < 4; i += 1) box(ramp, width - 0.2, 0.08, 0.05, rib, 0, 0.35 + i * 0.62, 0.145, false);
  for (const side of [-1, 1]) box(ramp, 0.12, 0.2, 0.16, rib, side * (width / 2 + 0.1), RAM.lug[0], 0.06, false);
  const tread = new THREE.Group();
  ramp.add(tread);
  box(tread, width - 0.2, RAMP.leaf - 0.05, 0.07, face, 0, RAMP.leaf / 2, 0.06, false);
  for (let i = 0; i < 8; i += 1) box(tread, width - 0.4, 0.04, 0.02, rib, 0, 0.12 + i * 0.32, 0.015, false);
  const rams = [-1, 1].map((side) => {
    const barrel = cyl(g, 0.085, 0.085, 1, rib, 0, 0, 0, 8, false);
    const rod = cyl(g, 0.04, 0.04, 1, face, 0, 0, 0, 6, false);
    box(g, 0.2, 0.26, 0.16, rib, side * RAM.across, RAM.anchor[0], RAM.anchor[1] - 0.04, false);
    return { side, barrel, rod };
  });
  const parts = { ramp, tread, rams };
  lower(parts, 0);
  return parts;
}
