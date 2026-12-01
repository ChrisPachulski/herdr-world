# The Falcon's Blender hull: a backup, not the hull on the berth

The Millennium Falcon stands in the hangar on its coded hull (`../hull.js`). This folder holds the
hull modelled in Blender in the fleet's Blender pass of 2026-12-01, kept to work on later. Nothing
loads it.

- `measures.py`, `saucer.py`, `rim.py`, `mandibles.py`, `cockpit.py`, `fittings.py`, `trim.py`: the
  model's scripts, built with the kit in `../../blender` (see its README).
- `hull.glb`: the model as last built (40272 triangles).
- `../hull-blender.js`: the page side, which reads `hull.glb` from this folder. Its first lines say
  how to put it on the berth.

Build it again, to this folder and not over a hull the page reads:

    Blender --background --factory-startup --python world/ships/blender/build.py -- falcon \
      --out world/ships/falcon/blender/hull.glb

## Why it was not taken

A strict judge scored the coded hull 5 and this one 4 after four rounds. It wins on the cockpit
pod, the dish, the gear, the docking ring and the stern grille. It loses on what is seen first:

- **Mandibles:** from the front they read as two tall crates faced with flat slabs; their side
  walls are near-blank where the film ship has a dense machinery trench. They want a wedge section
  that slopes to the tip, the tip notch, and shallow relief at 0.3 to 0.5 m pitch.
- **Rim:** open bays of boxes on shelves behind a rail-like pipe, where the film ship has a closed,
  continuous machinery band.
- **Top:** a regular square panel grid against the coded hull's irregular weathered patchwork.
- **Open faults:** four round wells on the mandible tops show back faces in the Blender previews;
  the hull is 272 triangles over the 40000 the kit asks for.
