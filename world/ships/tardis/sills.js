// The sills of the doorways between the areas: a thin iron threshold plate in each opening, level
// with the floor on both sides, so that the strip where one area's floor stops and the next one's
// begins is never left undrawn. The console room's doorway into the box has one of ribbed brass,
// worn down in its middle.
import { THREE } from '../../../storyboard/rig.js';
import { heap } from './kit.js';
import { M, yard, sector } from './ironwork.js';
import { CORRIDOR, DOORWAYS, LANDING, DOORS_Z } from './plan.js';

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
  const brass = yard(zones.console, 'tardis-sill', { keep: true });
  brass.metal(sector(0, 0, LANDING), (c) => {
    c.plate(-0.56, 0.56, DOORS_Z - 0.03, DOORS_Z + 0.3, -0.05, 0.004, M.brass, 0.004);
    for (let k = 0; k < 9; k += 1) c.plate(-0.53, 0.53, DOORS_Z + 0.0 + k * 0.031, DOORS_Z + 0.014 + k * 0.031, 0.003, 0.009, M.brass, 0.003);
    for (const x of [-0.545, 0.545]) for (const y of [0.02, 0.24]) c.bolt(x, DOORS_Z + y, 0.004, 0.008);
  });
  brass.done();
  for (const pile of piles.values()) pile.done();
  return {};
}
