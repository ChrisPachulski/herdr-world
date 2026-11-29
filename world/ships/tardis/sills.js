// The sills of the doorways between the areas: a thin iron threshold plate in each opening, level
// with the floor on both sides, so that the strip where one area's floor stops and the next one's
// begins is never left undrawn. The console room's doorway into the box has one too.
import { THREE } from '../../../storyboard/rig.js';
import { heap } from './kit.js';
import { CORRIDOR, DOORWAYS, THRESHOLD, LANDING } from './plan.js';

const DEPTH = 0.5;                                  // how far along the way through a doorway the plate runs
const THICK = 0.03;                                 // the plate's thickness, its top level with the floor
// Doorways between areas that stand at one level; the stairs' and the well's are not.
const FLAT = ['corridor', 'hall-west', 'hall-east', 'west-loop', 'east-loop', 'loop-south-west', 'loop-south-east', 'wardrobe', 'library', 'pool', 'zero'];

export function build({ zones, mats }) {
  const piles = new Map();
  const pileOf = (zone) => {
    if (!piles.has(zone)) piles.set(zone, heap(zones[zone]));
    return piles.get(zone);
  };
  for (const way of DOORWAYS.filter((entry) => FLAT.includes(entry.id))) {
    const turn = way.facing + Math.PI;
    pileOf(way.between[0]).put(mats.iron, new THREE.BoxGeometry(Math.min(way.span[0], CORRIDOR.half * 2), THICK, DEPTH), [way.at[0], way.at[1] - THICK / 2, way.at[2]], [0, turn, 0]);
  }
  pileOf('console').put(mats.iron, new THREE.BoxGeometry(THRESHOLD.half * 2 - 0.5, THICK, 0.8), [THRESHOLD.ship[0], LANDING - THICK / 2, 9.85]);
  for (const pile of piles.values()) pile.done();
  return {};
}
