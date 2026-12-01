// Serenity's cargo ramp: the way aboard. It stands shut in the cargo door in the mid-body's face
// under the neck, swings down from its foot on two rams, and runs its tread out to the deck (frames
// 12, 13: the tall opening full of daylight, the grating runner leading in). The leaf and tread are
// hull.glb's; build() lays the runners on them and adds the rams; the ship's doors() lowers it with lower(). Its measures are in lines.js.
import { THREE, std, cyl } from '../../../storyboard/rig.js';
import { SILL, DOOR, RAMP, GROW, swingOf, runOf } from './lines.js';
import { rampGrating } from './kit.js';
import { LAYOUT } from './plan.js';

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

function runner(parent, length, offset, scale, material) {
  const [inner, outer] = LAYOUT.runner.edges.map((edge) => edge * scale);
  const width = outer - inner;
  for (const side of [-1, 1]) {
    const geometry = new THREE.PlaneGeometry(width, length);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, (uv.getY(i) * length) / width);
    const strip = new THREE.Mesh(geometry, material);
    strip.name = 'serenity-ramp-grate';
    strip.position.set(side * (inner + width / 2), length / 2, offset);
    strip.rotation.y = Math.PI;
    parent.add(strip);
  }
}

// The two runners pass across the vestibule between the ramp hinge and the inner leaves.
export function landRunner(zone) {
  const runnerDeck = new THREE.Group();
  runnerDeck.rotation.x = Math.PI / 2;
  runnerDeck.position.z = LAYOUT.runner.landing;
  runner(runnerDeck, -LAYOUT.runner.landing, -0.016, 1, rampGrating());
  zone.add(runnerDeck);
}

// The ramp in the door: the model's leaf (the node ramp, on its hinge) and the tread inside it that
// runs out to reach the deck (the node tread), with the grating runners laid on both, and the two
// rams from the lugs on the door's frame to those on the leaf's edge. Shut, the tread lies wholly
// inside the leaf; the face walked on is the hinge's own plane (local z = 0). `rib` is the rams'
// barrels. Returns { ramp, tread, rams }, shut.
export function build(g, ramp, tread, rib) {
  const grating = rampGrating();
  const rod = std('#b2aea7', { rough: 0.51, metal: 0.24 });
  runner(ramp, RAMP.leaf, -0.003, 1 / GROW, grating);
  runner(tread, RAMP.leaf, 0.011, 1 / GROW, grating);
  const rams = [-1, 1].map((side) => ({
    side,
    barrel: cyl(g, 0.085, 0.085, 1, rib, 0, 0, 0, 8, false),
    rod: cyl(g, 0.04, 0.04, 1, rod, 0, 0, 0, 6, false),
  }));
  const parts = { ramp, tread, rams };
  lower(parts, 0);
  return parts;
}
