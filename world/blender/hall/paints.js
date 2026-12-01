// The paints of hall.glb's things (measures.py PAINTS), as the page paints them: the hall's
// plating, frames and bare steel lit as real surfaces with the hangar mirrored in the metal, and
// the lit trims, lamps, repulsors and beacons glowing in their own colour whatever the light.
// The colours are Blender's (linear), so they are read as such.
import { THREE } from '../../../storyboard/rig.js';
import { finish, lamp } from '../models.js';

const linear = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);

// One set of paints for each reflection map and each grain of wear (`tile` metres of surface to one
// tile of scuffs: fine on a lifter, coarse on the stores' great plates, where a fine grain reads
// as mottle), made once and shared by every copy painted with it.
const MADE = new Map();
export function hallPaints(shine, tile = 1.5) {
  if (!MADE.has(shine)) MADE.set(shine, new Map());
  const made = MADE.get(shine);
  if (!made.has(tile)) {
    made.set(tile, {
      plate: finish(linear(0.07, 0.09, 0.12), shine, { rough: 0.42, metal: 0.55, mirror: 0.55, glow: 0.04, tile }),
      plate_light: finish(linear(0.3, 0.34, 0.4), shine, { rough: 0.36, metal: 0.6, mirror: 0.6, glow: 0.03, tile }),
      frame: finish(linear(0.16, 0.19, 0.24), shine, { rough: 0.48, metal: 0.65, mirror: 0.55, glow: 0.04, tile }),
      steel: finish(linear(0.62, 0.64, 0.67), shine, { rough: 0.28, metal: 1, mirror: 1.2 }),
      dark: finish(linear(0.015, 0.02, 0.025), shine, { rough: 0.8, plain: true }),
      glass: finish(linear(0.01, 0.012, 0.016), shine, { rough: 0.05, mirror: 1.5, plain: true }),
      yellow: finish(linear(0.8, 0.6, 0.08), shine, { rough: 0.5, metal: 0.2, glow: 0.06 }),
      rubber: finish(linear(0.03, 0.03, 0.035), shine, { rough: 0.9, plain: true }),
      lamp: lamp('#F2F6FF'),
      trim: lamp('#BFE0FF'),
      repulsor: lamp('#7CCBFF'),
      beacon: lamp('#FF5A36'),
    });
  }
  return made.get(tile);
}
