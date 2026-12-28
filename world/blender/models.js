// Models made in Blender, as the page reads them. build.py beside this file writes one .glb for
// each set of things (bay.glb: what stands in a crew bay; hall.glb: the podium and the stores'
// face; station.glb: the station outside the glass; craft.glb: its shuttle and the rocks of a
// belt), each a tree of named nodes whose meshes carry only their material's name. This file
// reads them once as it loads, hands out copies that share their geometry, and holds what every
// such model is painted with: surfaces lit as real ones are, with the hangar mirrored in the
// metal, a grain of scuffs and grime over the paint, and the shade a thing casts on itself, which
// Blender bakes onto every vertex (world/droids/kit.py shade_in). The droids' own two models are
// read by world/droids/model.js, with the paints from here.
import { bytesOf, modelOf, photograph, BAY_SURFACES } from './materials.js';
export { seeded, bytesOf, modelOf, wear, finish, lamp } from './materials.js';

// The sets, read as this module loads. One that is not there yet reads as null, and asking for
// a piece of it says so.
const SETS = {};
await Promise.all(['bay', 'hall', 'station', 'craft'].map(async (name) => {
  SETS[name] = await bytesOf(new URL('./' + name + '.glb', import.meta.url)).then(modelOf, () => null);
}));

export const has = (set) => !!SETS[set];

function setOf(set) {
  if (!SETS[set]) throw new Error('no ' + set + '.glb beside world/blender/models.js: build it with build.py');
  return SETS[set];
}

// A copy of a whole set, every node where Blender left it, sharing the set's geometry.
export function whole(set) {
  return setOf(set).clone(true);
}

// A copy of one named thing of a set, standing on its own origin.
export function piece(set, name) {
  const found = setOf(set).getObjectByName(name);
  if (!found) throw new Error(set + '.glb has no ' + name);
  const copy = found.clone(true);
  copy.position.set(0, 0, 0);
  copy.userData.set = set;
  return copy;
}

// Paints every mesh under root by its material's name; `other` paints a name that is not in paints.
// The crew bays' things take the photographed surface their paint has (materials.js BAY_SURFACES).
export function paint(root, paints, other = null) {
  const surfaces = root.userData.set === 'bay' ? BAY_SURFACES : {};
  root.traverse((child) => {
    if (!child.isMesh) return;
    const name = child.material.name;
    const material = paints[name] ?? other;
    if (!material) throw new Error('no paint for ' + name);
    child.material = paints[name] && surfaces[name] ? photograph(material, surfaces[name]) : material;
  });
  return root;
}
