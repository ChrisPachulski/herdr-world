// The galley (39): modelled in Blender over its still (blender/galley.py, galley.glb) and put into the
// ship here. The green mess table laid for dinner under the raked window, its lamps and its seats.
//
// What this file adds: the live glass of the window's two lights, and the door from the side passage.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, and idle, which works the door.
import { THREE } from '../../../storyboard/rig.js';
import { roomModel, read, windowPane } from './model.js';
import { door, slide } from './doors.js';
import { OWN, PLACES } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.galley;

const BYTES = await read(new URL('./galley.glb', import.meta.url));
// The two arrows on the door's buttons, which lie in the buttons' own faces: stood a millimetre proud,
// as the square between them is.
const ARROWS = { box: [[-1.06, -1.015], [1.16, 1.4], [0.0928, 0.0932]], of: ['cream'] };
const GLASS = { z: 6.69, y: [0.38, 1.92], lights: [[-1.0, -0.15], [-0.15, 2.5]] };

export function build({ scene, zones }) {
  const model = roomModel(zones.galley, BYTES, { place: PLACES.galley, name: 'galley', apart: ['aqua'], loose: { arrows: ARROWS } });
  Object.assign(model.lamps.aqua ?? {}, { transparent: true, opacity: 0.23, depthWrite: false });   // the tumblers are glass, as thin as the model has it
  const { nodes, root } = model;
  nodes.arrows.position.z = 0.001;
  const panes = new THREE.Group();
  panes.name = 'pe-galley-ports';
  root.add(panes);
  for (const [x0, x1] of GLASS.lights) windowPane(panes, 'pe-galley-window', GLASS.y.map((y) => [[x0, y, GLASS.z], [x1, y, GLASS.z]]));
  // The leaf stands apart from the room, to be drawn from the side passage while the room is not.
  const leaf = new THREE.Group();
  leaf.name = 'pe-galley-door';
  leaf.position.copy(root.position);
  leaf.add(nodes.door_galley);
  scene.add(leaf);
  return { model, doors: [door('galley', [{ node: nodes.door_galley, run: [-1.45, 0] }])], last: null };
}

export const controls = [];

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive.feet, dt);
}
