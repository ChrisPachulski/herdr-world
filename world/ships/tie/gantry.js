// What the TIE/ln stands in and is boarded from on its berth, all of it ground equipment that stays
// behind when the ship flies: the two cradles its wings stand in, and the Imperial boarding gantry
// on the starboard quarter. No frame shows a TIE/ln landed or boarded; the gantry and the top hatch
// are the direction already built, dressed as the films' Imperial structure (31; the Andor hangar,
// 32, for mood only): solid panelled sides, white light strips, dark grey plate, no scaffold.
//
// The cradles: a low steel rail under each wing's flat bottom edge, the wing's rim resting in it.
// The gantry: a stair up its side with solid stringers and a light strip along each, a platform
// level with the hatch on a solid panelled tower, the fixed boarding tube (the housing) on the
// platform with its door at the after end, carried forward on a panelled column, and the arm that
// telescopes out of the housing over the ball, its rounded head (the cupola) over the hatch, and
// lowers a seal onto the hatch rim. doors(ajar) runs the arm out, slides the door down and swings
// the hull's hatch lid open to rest against the cupola's front wall.
import { THREE, glow } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { PAL } from './kit.js';
import { model } from './hull.js';
import { HATCH, DECK, PLATFORM, ARM, DOOR, TIMING } from './plan.js';

// The gantry and the cradles, each in a ground group of its own straight under g, taken from the
// Blender model (hull.js model(); blender/gantry.py builds them): `made` is the model the hull
// was read from, or, alone, one read here for them. The door, the arm and its seal ride inside the
// gantry's node, each on its own: the arm modelled drawn back into the housing, the door up and
// the seal up. A red glow hangs over each lamp on the parapet's after corners. Returns the parts
// the way in moves: the arm, its seal and the door.
export function gantry(g, made = model(new THREE.Group())) {
  for (const name of ['gantry', 'cradles']) ground(g).add(made.nodes[name]);
  const stand = made.nodes.gantry.parent;
  for (const x of [-PLATFORM.x, PLATFORM.x]) glow(stand, PAL.red, 0.4, x, DECK + 1.1, PLATFORM.z0, 0.6);
  return { arm: made.nodes.arm, seal: made.nodes.seal, door: made.nodes.door };
}

// How far one part of the way in has moved, at ajar, by its span of TIMING.
const span = (ajar, [start, end]) => between(ajar, start, end);

// How far the hull's hatch lid swings open: HATCH.open, or as far short of it as keeps the lid out
// of the cupola's front wall, against which it then rests. The lid's furthest corners from its
// hinge, as [up, along] in the lid's own frame: its outer face's far edge and the top of its dome.
// Fitted once, by narrowing the turn until every corner is inside the wall.
function lean() {
  const corners = [
    [0.08, -HATCH.hinge - HATCH.lid],               // the far edge of the lid's outer face
    [0.14, -HATCH.hinge - 0.30],                    // the dome's top, over its far half
  ];
  const room = ARM.out[1] - 0.05 - HATCH.hinge;     // from the hinge to the front wall's inside face, less a hair
  const reach = (turn) => Math.max(...corners.map(([up, along]) => up * Math.sin(turn) + along * Math.cos(turn)));
  let turn = HATCH.open;
  while (turn > Math.PI / 2 && reach(turn) > room) turn -= 0.005;
  return turn;
}
export const LEAN = lean();

// The way in, as the doors open (ajar 0 shut to 1 open) or shut: the arm runs out of the housing
// over the ball, its seal lowers onto the hatch rim, the door slides down into the sill box, and
// the hull's hatch lid swings up and forward to stand open inside the arm. The arm is modelled
// drawn back into the housing, so it runs out by ARM.back.
export function doors(ajar, parts) {
  if (parts.arm) parts.arm.position.z = ARM.back * span(ajar, TIMING.arm);
  if (parts.seal) parts.seal.position.y = -0.08 * span(ajar, TIMING.seal);
  if (parts.door) parts.door.position.y = DOOR.travel * span(ajar, TIMING.door);
  if (parts.lid) parts.lid.rotation.x = LEAN * span(ajar, TIMING.lid);
}
