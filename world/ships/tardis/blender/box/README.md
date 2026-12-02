# The second TARDIS's Blender police box: a backup, not a ship

The TARDIS stands in the hangar on its coded police box (`../../box.js`). This folder holds the
box modelled in Blender, which flew as a second ship, "TARDIS (Blender)" (id `tardis2`), with the
first TARDIS's inside. The owner looked at both on 2026-12-01 and kept the coded box, so the
fleet stays at 32 ships. Nothing loads this folder or `../../box-blender.js`.

- `measures.py`, `frame.py`, `leaves.py`, `roof.py`, `fittings.py`: the model's parts, built
  with the kit in `world/ships/blender` (see its README) into `hull.glb` (26424 triangles as the
  page draws it).
- `box.py`: the first, single-script model; it writes `box.glb` beside it.
  `world/ships/hullglb.test.mjs` reads that `box.glb` as its sample model.
- `../../box-blender.js`: the page side, which reads `hull.glb` from this folder and paints it
  with the coded box's paint, signs and lamp.

Build `hull.glb` again, to this folder:

    Blender --background --factory-startup --python world/ships/blender/build.py -- tardis \
      --dir world/ships/tardis/blender/box --out world/ships/tardis/blender/box/hull.glb

## Putting it back

1. The ship file, `world/ships/tardis2.js`, as it was:

       import tardis from './tardis.js';
       import { build } from './tardis/box-blender.js';

       export default {
         ...tardis,
         id: 'tardis2',
         name: 'TARDIS (Blender)',
         version: 'tardis',
         after: 'the TARDIS of the tenth Doctor (Doctor Who)',
         build,
       };

   `after` stays written out: the bridge reads each ship file for it.
2. In `world/ships/index.js`, `import tardis2 from './tardis2.js';` and `tardis2` at the end of
   `SHIPS`.
3. Sizes: `node world/ships/sizes.mjs --write`, which gives tardis2 fore, aft and half 1.5, tall
   6.48, below 0.
4. The ship check allows a modelled hull 45000 triangles only when `world/ships/<id>/hull.glb`
   exists, a coded hull 12000. So move `hull.glb` to `world/ships/tardis2/hull.glb` and change the
   address at the top of `box-blender.js`, then `node world/ships/check.mjs tardis2` must PASS.
