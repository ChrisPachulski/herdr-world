// TARDIS, the Blender build: the same type 40 as tardis.js, inside and out, but its police box
// is modelled in Blender (tardis2/box.py, which writes tardis2/box.glb) rather than put together
// from boxes in code. The pilot for building ships in Blender; the inside is the first TARDIS's.
import tardis from './tardis.js';
import { build } from './tardis2/box.js';

export default {
  ...tardis,
  id: 'tardis2',
  name: 'TARDIS (Blender)',
  version: 'tardis',
  build,
};
