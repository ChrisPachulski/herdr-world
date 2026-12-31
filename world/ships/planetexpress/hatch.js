// The hatch room and its airlock (17, 18, 53): modelled in Blender over their stills
// (blender/hatch.py, hatch.glb) and put into the ship here. The tiled room round the companionway's
// well, the hall's door with the console in its recess, the big round airlock and the service wall.
//
// What this file adds: the way down the well (its ladder is hold.js's), the airlock's keypad, which
// tries the round door and finds it sealed, the dark at the end of the airlock's sleeve, and the lining
// of the slot its door runs in.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS (plan.js OWN), build,
// the two controls, and idle, which runs the keypad's red lamp. The hall's door is corridor.js's and
// the passage's passage.js's.
import { THREE, basic } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { roomModel, read, hitBox } from './model.js';
import { OWN, PLACES, LADDER } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.hatch;

const BYTES = await read(new URL('./hatch.glb', import.meta.url));

// The hall's door stands part open in the still, its leaf drawn aside and the panel behind it, with the
// console, across the rest of the way: the panel by itself, which the hall's door slides away with its
// leaf, and how far along the leaf moves to stand shut.
const PANEL = [[-0.62, 0.86], [-0.1, 2.44], [-0.8, -0.55]];
const SHUT = 0.83;
const TRIED = 0.16;                                 // how far the airlock's door gives when its keypad is tried
const LIT = new THREE.Color('#F0323C');

export function build({ zones }) {
  const zone = zones.hatch;
  const model = roomModel(zone, BYTES, { place: PLACES.hatch, name: 'hatch', apart: ['lampRuby'], loose: { hall_panel: PANEL } });
  const { nodes, root } = model;
  nodes.door_hall.position.x = SHUT;
  // The sleeve's far end, shut, behind the ribbed backing the round door carries with it.
  const end = new THREE.Mesh(new THREE.CircleGeometry(1.14, 40).rotateY(Math.PI / 2), basic('#11242A', { fog: false, side: THREE.DoubleSide }));
  end.name = 'pe-airlock-end';
  end.position.set(-5.036, 1.29, 2.48);
  root.add(end);
  // The slot the door's edge runs in, all round the sleeve behind the coaming: open in the model to the
  // dark behind the wall on the keypad's side.
  const slot = new THREE.Mesh(new THREE.CylinderGeometry(1.087, 1.087, 0.19, 96, 1, true).rotateZ(Math.PI / 2), basic('#0C1B1F', { fog: false, side: THREE.DoubleSide }));
  slot.name = 'pe-airlock-slot';
  slot.position.set(-3.602, 1.29, 2.48);
  root.add(slot);
  hitBox(root, 'pe-airlock-keypad', [0.2, 0.86, 0.34], [-3.3, 1.39, 0.926]);
  hitBox(root, 'pe-well-down', [1.5, 0.5, 1.5], [3.24, 0.12, 0.86]);
  return { model, airlock: { door: nodes.door_airlock, lamp: model.lamps.lampRuby, rest: model.lamps.lampRuby.color.clone(), flash: 0 } };
}

export const controls = [
  {
    id: 'hatch-airlock',
    part: 'pe-airlock-keypad',
    kind: 'button',
    label: 'Airlock: sealed while the ship is aboard',
    seconds: 1.2,
    // The round door tries to roll shut and springs back; the pressure door beyond stays sealed.
    move: (p, own) => {
      if (!own?.airlock) return;
      own.airlock.door.position.z = -TRIED * Math.sin(Math.PI * between(p, 0, 0.82));
      own.airlock.flash = p < 1 ? p : 0;
    },
  },
  { id: 'well-down', part: 'pe-well-down', kind: 'ladder', act: 'go', label: 'Companionway: climb down to the cargo hold', to: LADDER.down },
];

// The airlock's red lamp is dark, as in the still, and flashes while its keypad is tried.
export function idle(t, own) {
  if (!own?.airlock) return;
  const { lamp, rest, flash } = own.airlock;
  lamp.color.copy(flash && Math.floor(t * 8) % 2 === 0 ? LIT : rest);
}
