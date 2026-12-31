// The crew quarters (32) and the supply closet (33): modelled in Blender over their stills
// (blender/quarters.py, quarters.glb, one file for the two) and put into the ship here, each off the
// service passage: the hammocks, the ladder and the desk; the shelves of bottles, boxes and paper.
//
// What this file adds: the quarters' door, the hammocks' slight swing, and the closet's door, which is
// two leaves on one control: the passage's chamfered hatch and the closet's own behind it. The closet
// is dark until it is opened.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, the closet door's control, and idle.
import { THREE } from '../../../storyboard/rig.js';
import { roomModel, read, sketch, hitBox, turnAbout } from './model.js';
import { door, slide, set } from './doors.js';
import { OWN, PLACES, CLOSET_DOOR } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.quarters;

const BYTES = await read(new URL('./quarters.glb', import.meta.url));
const HUNG = { hammock_1: [0, 1.06, 0.65], hammock_2: [0, 2.66, 0.65] };  // the hammocks' eyes on the wall, which they swing from
const DARK = 0.35;                                  // how light the closet is with its door shut

const smooth = (p) => p * p * (3 - 2 * p);

// A room's leaf in a group of its own, to be drawn from the passage while the room behind it is not.
function apart(scene, name, model, node) {
  const leaf = new THREE.Group();
  leaf.name = name;
  leaf.position.copy(model.root.position);
  leaf.rotation.copy(model.root.rotation);
  leaf.add(node);
  scene.add(leaf);
  return leaf;
}

export function build({ scene, zones, parts }) {
  const bunks = roomModel(zones.quarters, BYTES, { place: PLACES.quarters, name: 'quarters', only: ['quarters', 'door_quarters', 'hammock_1', 'hammock_2'] });
  const closet = roomModel(zones.closet, BYTES, { place: PLACES.closet, name: 'closet', only: ['closet', 'door_closet'] });
  apart(scene, 'pe-quarters-door', bunks, bunks.nodes.door_quarters);
  apart(scene, 'pe-closet-door', closet, closet.nodes.door_closet);
  // The lining between the passage's hatch and the closet's doorway, drawn 7 mm back from the faces
  // of the closet's own casing and clear of its rounded edge.
  const kit = sketch();
  for (const side of [-1, 1]) kit.box([6 + side * 0.617, 0, -0.196], [6 + side * 0.76, 2.36, -0.02], '#181C1D');
  kit.box([5.24, 2.207, -0.196], [6.76, 2.36, -0.02], '#181C1D');
  kit.box([5.24, -0.04, -0.24], [6.76, -0.002, 0.02], '#243540');
  kit.done(closet.root, 'pe-closet-lining', closet.paint);
  hitBox(scene, 'closet-door', [1.3, 2.1, 0.3], [CLOSET_DOOR.at[0], 1.1, CLOSET_DOOR.at[2]], PLACES.closet.turn);
  const hatch = parts.passage.model.nodes.door_side;
  return {
    doors: [door('quarters', [{ node: bunks.nodes.door_quarters, run: [1.24, 0] }])],
    hammocks: Object.entries(HUNG).map(([name, pivot]) => ({ node: bunks.nodes[name], pivot })),
    closet: Object.assign(door('closet', [{ node: hatch, run: [0.326 * 1.5, 0.945 * 1.5] }, { node: closet.nodes.door_closet, run: [-1.26, 0] }]), { paint: closet.paint, from: 0, count: 0 }),
    started: false,
    last: null,
  };
}

// The closet's door at `ajar`, and the light that comes in with it.
function open(own, ajar) {
  set(own, ajar);
  own.paint.color.setScalar(DARK + (1 - DARK) * Math.min(1, ajar * 2));
}

export const controls = [
  {
    id: 'closet-door',
    part: 'closet-door',
    kind: 'button',
    label: 'Supply closet: open the door',
    tip: (own) => ((own?.closet?.ajar ?? 0) > 0.5 ? 'Supply closet: shut the door' : 'Supply closet: open the door'),
    seconds: 0.9,
    // It slides from wherever it is toward open or shut.
    move: (p, own, state) => {
      const leaf = own?.closet;
      if (!leaf) return;
      if (leaf.count !== state?.count) {
        leaf.count = state?.count;
        leaf.from = leaf.ajar;
      }
      open(leaf, leaf.from + ((state?.on ? 1 : 0) - leaf.from) * smooth(p));
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  // Aboard, the closet is shut until it is worked.
  if (!own.started) {
    own.started = true;
    open(own.closet, 0);
  }
  slide(own.doors, drive.feet, dt);
  // The hammocks sway a little on their eyes, more as the ship shakes.
  const sway = 0.012 + 0.05 * (drive.shake ?? 0);
  own.hammocks.forEach(({ node, pivot }, k) => turnAbout(node, pivot, 'x', sway * Math.sin(t * 0.9 + k * 1.7)));
}
