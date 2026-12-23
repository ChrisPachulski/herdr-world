// The parts of the inside Blender builds over the first ones (each folder's .py writes its model
// and maps): the coral struts and the console's legs (coral/), the console's collar and the
// rotor's two saucers (console/), and the doors at the corridors' ends (doors/). The corridors' board, frames, bone, floor and doors are surfaces
// their own files lay (hall/relief.js). Each part here takes the place of the part the inside's own files built,
// keeping that part's material and what idle does to it, and each keeps the room inside its
// triangle budget (plan.js). Their .py files read the first parts as the game builds them, exported
// by the rig with this file's grow() left out.
import { collar } from './console/collar.js';
import { saucers } from './console/saucers.js';
import { coral } from './coral/coral.js';
import { doors } from './doors/doors.js';

export function grow(scene) {
  collar(scene);
  coral(scene);
  saucers(scene);
  doors(scene);
}
