# Ship hulls built in Blender

A ship's hull can be modelled by headless Blender Python, the way the droids (world/droids) and
the second TARDIS's police box, kept unloaded (world/ships/tardis/blender/box/box.py), are: a
script builds closed solids, bakes a soft shade into them and writes a .glb the page reads.
build.py here is the driver; shipkit.py has the ship-scale shapes; the droid kit
(world/droids/kit.py) has the small ones (box, cylinder, ball, lathe, loft, extrude, tube, shell,
wrap) and the ways of changing a shape (move, turn, scale, mirror, join, bevel, carve).

## Budget first

Decide what each part may spend before modelling it; a part over its share is not finished,
however good it looks. A 40000-triangle ship (BUDGET) affords about:

| share | triangles | what |
|---|---|---|
| skin | 8000 | the hull's surface and its seams |
| main forms | 12000 | wings, nacelles, pods, fins, the big masses |
| openings and machinery | 10000 | intakes, nozzles, vents, hatches, the cockpit |
| fittings | 6000 | antennas, lamps, pipes, blisters, rivets |
| gear | 4000 | the landing legs, all of them |

What things cost (shipkit's own shapes at their defaults):

| shape | triangles |
|---|---|
| fuselage(), 12 m at 48 segments, rings 0.4 m apart | 3200 |
| seamed() seams on that fuselage, all round | 1300 (tones 2 a grid cell, rivets 4 each) |
| plated() on that fuselage, all round | 14600 |
| plated() per square metre, flat / cylinder R 5, 2, 1 m | 17 / 22 / 28 / 33 |
| plated() per square metre on a sphere of R 5, 2, 1 m | 29 / 44 / 63 |
| nozzle() | 1300 |
| oleo() (one leg) | 600 to 1100 |
| flange() | 480 |
| blister() / hatch() / grille() / antenna() | 280 / 200 / 150 / 120 |

The .glb costs about 42 bytes a triangle as Blender writes it and about 14 once it is packed, so
40000 triangles is about 550 KB.

## Packed

The last thing an export does is hand the .glb to world/blender/pack.py, which compresses it by
meshopt (EXT_meshopt_compression) with the meshoptimizer library Blender 5.2 carries: nothing to
install or fetch. The page decodes it as it reads it (world/ships/glb.js). Where that library is
not found the file is left plain and a `WARNING:` line says so; the page reads it all the same,
but world/blender/pack.test.mjs refuses to let it in. A plain .glb is packed by hand with
`python3 world/blender/pack.py FILE.glb`. Nothing here simplifies: that tears plates. The lighter
model for a ship far off is built, not reduced ("Far versions", below).

Packing moves no corner by more than an eighth of a millimetre along an axis, no normal by more than
a few hundredths of a degree, no UV by more than a 16384th and no shade by more than a 512th; a
node's surfaces are rounded on one grid, so a seam between two stays shut. Where a ship's code
lays its own pictures over the model by comparing a corner's place or normal (`x >= 0`), a corner
on the very line can fall the other way once rounded; such a ship names what must stay as it was in
measures.py, `EXACT = ('POSITION',)` (`--exact=POSITION` by hand). It shares vertices that
are the same and drops triangles that have no width. Names, tree, pivots and materials stay. `node world/blender/survives.mjs --was <commit>`
compares every model with what it was at a commit, corner by corner, and says how far each moved.

## The skin: seamed first

Most hulls want seamed(): one continuous smooth skin (fuselage() or your own solid, in the
hull's paint) with the panel seams laid on it as thin ribbons, 7 mm wide and 2.5 mm proud, in a
paint about 0.6 of the hull's colour, never black: a joint seen as a hairline, not an outline.
A few panels can take a second tone (tones=) and rows of flush fasteners can follow the seams
where the eye comes close (rivets=). It costs a tenth of plated() and can never show a core,
because there is none. Give it the skin's own vertex lines (grid=fuselage_lines(...)) so the
seams follow the skin's facets:

    skin = shipkit.on_fuselage(M.STATIONS)
    stand.add('body', 'hull', shipkit.fuselage(M.STATIONS))
    stand.add('body', {'seams': 'seam', 'tones': 'plate2', 'rivets': 'metal'},
              shipkit.seamed(skin, 0.0, shipkit.TAU, -5.4, 5.0, grid=shipkit.fuselage_lines(M.STATIONS),
                             seed=7, tones=0.12, rivets=lambda p: 1.8 < p.y < 2.8))

with PAINTS 'seam' at 0.6 of 'hull' (hull (0.78, 0.77, 0.72): seam (0.47, 0.46, 0.43)) and
'plate2' a little off the hull. Use plated() only for flat or gently curved armour where real
gaps between separate plates are meant to show; lay it on a core sunk inset under the surface
(fuselage(..., inset=0.006)), pass plated() the same inset, and paint the core about 0.6 of the
plates' colour, never black. plated() never lets a plate dip under that core: it fits each plate
within depth + inset - 2 mm of the curve whatever tol asks, and prints a WARNING: line when
asked for a looser fit than that. To spend less on plated(), sink the core deeper (inset) or
make the plates prouder (depth), not tol.

## Coordinates

The contract's (world/ships/contract.md): metres, +z the nose, +y up, the deck at y = 0, the
ship centred on x = 0, +x the ship's own left. The hull fits its berth: |x| <= 11, -12.5 <= z <= 14,
no taller than 20. The owner's eye is 2.3 m above the deck.

## Declaring a ship

A ship's Blender files live in world/ships/<id>/blender/: measures.py and one file per part.

    # world/ships/courier/blender/measures.py
    PAINTS = {                                              # name: ((r, g, b), roughness, metalness)
        'hull': ((0.78, 0.77, 0.72), 0.5, 0.0),
        'plate2': ((0.60, 0.60, 0.58), 0.55, 0.0),
        'seam': ((0.10, 0.10, 0.11), 0.7, 0.0),             # the hull under the plates, seen in the seams
        'metal': ((0.60, 0.61, 0.63), 0.35, 1.0),
        'bright': ((0.88, 0.89, 0.90), 0.12, 1.0),
        'dark': ((0.02, 0.02, 0.025), 0.8, 0.0),
        'lamp': ((0.9, 0.95, 1.0), 0.3, 0.0),               # lit: the name starts with "lamp" or "lit"
    }
    CY = 2.65
    STATIONS = [
        {'z': 6.4, 'rx': 0.12, 'ry': 0.10, 'cy': 2.75},
        {'z': 3.0, 'rx': 1.45, 'ry': 1.00, 'cy': CY, 'n': 2.6, 'bottom': 0.9},
        {'z': -5.5, 'rx': 1.20, 'ry': 0.80, 'cy': CY, 'n': 3.0},
    ]
    NOSE_GEAR = (0.0, 1.95, 3.6)
    NODES = [                                               # (name, pivot, parent): parents first
        ('body', (0, 0, 0), None),
        ('gear_n', NOSE_GEAR, 'body'),                      # a leg turns about the top of its sleeve
    ]
    PARTS = ['hull', 'gear']                                # blender/hull.py, blender/gear.py
    POSES = {'gear-up': {'gear_n': ('x', 90)}}              # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    VIEWS = {'engines': ((3.0, 2.4, -11.0), (0.0, 2.6, -5.5), 45)}   # {name: (camera, target, fov degrees)}
    EXACT = ('POSITION',)                                   # optional: what packing must not round ("Packed", above)
    FAR = 0.06                                              # optional: metres the far version may be off ("Far versions", below)
    SHADE = {}                                              # optional: rays, reach (m), floor (m); defaults scale with the hull; {'rays': 0} is no shade
    BUDGET = 40000                                          # triangles; default 40000

Only PAINTS, NODES and PARTS are required. POSES are for previews only: the .glb is always
written at rest and the page turns the nodes itself. A part is a file with build(stand):

    # world/ships/courier/blender/gear.py
    import shipkit
    import measures as M

    def build(stand):
        legs = shipkit.oleo(M.NOSE_GEAR, 0.08, links='-z')
        stand.add('gear_n', {'sleeve': 'metal', 'piston': 'bright', 'links': 'metal', 'pad': 'dark'}, legs)

stand.add(node, material, shape, smooth=35) takes one bmesh and one paint, or a shipkit shape's
{role: bmesh} with {role: paint} (or one paint for all of them). Faces meeting at under smooth
degrees shade as one curved surface. stand.measures is the ship's measures module. A part may
"import kit", "import shipkit" and "import measures as M"; build.py puts all three on the path.

## Far versions

A docked ship some way off is drawn as its far version, world/ships/<id>/far.glb: the same part
scripts run with `--far`, where every shape takes only the sides, rings and bevels it needs to stay
within FAR metres of itself, about half the triangles. Seams, rivets and bits under 2 FAR across are
left out, panels stand FAR / 2 prouder so that what is under them never shows through their flatter
faces, and no thin rod or plate is merged away. Lit paints keep their smallest bits. A small piece
that catches the eye from afar (lettering, the TIE's hub) is kept as it is made with
`stand.add(..., near=True)`; a part that works out its own rings asks `kit.around` and
`kit.thinned` for how many, and may read `kit.FAR`, which is None in a full build.

The page swaps the two at the ship's distance in world/ships/far.js (SWAP: 900 * FAR metres, where
FAR is about a pixel on a view 1080 high, and 25 at the least). After any change to a hull, build both and compare:

    $B --background --factory-startup --python world/ships/blender/build.py -- <id>
    $B --background --factory-startup --python world/ships/blender/build.py -- <id> --far
    node world/ships/outline.mjs <id>

It passes when the outlines overlap by 0.98 and the colours differ by no more than 0.015 from all
twelve sides; world/ships/far.test.mjs asks the same of every ship. If it does not, take a smaller FAR.
`?far=0` in the page's address draws every ship in full, to compare by eye.

## Commands

Run from the repo's root (every path below is relative to it):

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B --background --factory-startup --python world/ships/blender/build.py -- <id>
    $B --background --factory-startup --python world/ships/blender/build.py -- <id> --preview DIR
    $B --background --factory-startup --python world/ships/blender/build.py -- <id> --only PART --preview DIR
    $B --background --factory-startup --python world/ships/blender/build.py -- <id> --no-write --pose gear-up --preview DIR
    $B --background --factory-startup --python world/ships/blender/build.py -- <id> --preview DIR --compare side=/path/ref.jpg --compare walk-front=/path/ref2.jpg

- <id>: the folder under world/ships. Writes world/ships/<id>/hull.glb.
- --preview DIR: renders every view into DIR as <id>-<view>.png and tiles them as <id>-sheet.png.
- --only PART: builds that part alone (files are <id>-<PART>-<view>.png); never writes.
- --no-write: renders without writing; a part that fails is a WARNING and the rest still render.
- --pose NAME: turns the nodes as POSES[NAME] says before rendering; files are <id>-<NAME>-<view>.png.
- --compare VIEW=FILE (repeatable, needs --preview): DIR/<id>-compare-<VIEW>.jpg, the reference
  on the left and that view's render on the right at the same height.
- --dir PATH: take the ship's blender folder from PATH instead of world/ships/<id>/blender.
- --out FILE: write the .glb to FILE instead of hull.glb in the folder above the blender folder.
- --far: builds the far version, far.glb, by the measures' FAR; --by METRES tries another.
- --views V1,V2: render only those views (and any --compare view), for a quick look.
- --size PX (720) and --samples N (16): the previews' size and Cycles samples.

Views: front, side, top, back (flat, fitted to the hull), quarter (perspective from high on the
front left), walk-front and walk-rear (on foot, eye 2.3 m above the deck, from the front-left and
rear-right quarters), walk-close (arm's reach off the left side, looking aft along the hull), then
every VIEWS entry. Previews stand the ship on a plain deck plane at y = 0 (never in the .glb),
under hangar light: a soft overhead key, a cool fill, a rim from behind. The baked shade is
multiplied in as the page does. Paints named "lamp..." or "lit..." glow. Faces seen from behind
show hot pink: a face wound inside out or a hole in a solid.

## What it prints

- TRIS {node: triangles} total N: triangles per node and in all.
- SHADE {rays, reach, floor}: the shade bake's settings as used.
- WARNING: over budget: N triangles against BUDGET.
- WROTE FILE BYTES n: the .glb written and its size.
- BYTES {attribute: bytes}: what the .glb's size is spent on. The .glb is repacked after
  Blender writes it: the shade (COLOR_0) as normalized bytes, every accessor in a plain view.
- WARNING: the .glb is n bytes, over 2621440: too heavy for the page; cut triangles.
- BUILT in s: building, baking and writing.
- DEVICE GPU or CPU: what Cycles rendered on.
- SHEET FILE: the contact sheet (None, with a WARNING, when ImageMagick is missing).
- COMPARE FILE: a side-by-side written.
- RENDERED n views in s: the time the previews took.
- FAILED: message: nothing was written and Blender exits 1 (a part that did not build while
  writing, an unknown option, part, pose or view, a missing measures.py or reference).
- WARNING: part X did not build: error (with --no-write or --only): the rest still render;
  the traceback's last lines follow.

Timings measured on the demo courier (30000 triangles, 9 views at 720 px, 16 samples, Metal
GPU): build and bake 1 to 5 s, previews 13 to 55 s (other lanes rendering at once slow it).
Size: about 42 bytes a triangle (1.26 MB for 30000); normals and positions are 28 % each.

## Rules of the geometry

- Every piece is a closed solid. A sheet or an open tube shows hot pink from behind.
- No two faces in one plane on top of each other: they flicker in the page. Stand a plate at
  least a centimetre proud, or sink it; never flush.
- Parts sink a little into what they sit on (shipkit's shapes sink themselves): a plate's sides go
  below the skin, a foot pad goes 1 cm under the deck.
- Bevels sized to the thing: a 2 m panel takes a 1 to 2 cm chamfer, a bolt a few millimetres.
  kit.box's default 3 mm bevel is droid-sized; pass bevel= at ship scale.
- One paint per piece. A shape of several paints is several pieces ({role: bmesh}).
- Lit things use paints whose names start with "lamp" or "lit"; nothing else glows.
- Exceptions: plated()'s plates are open underneath, their sides going down into the core, and
  seamed()'s seams, tones and rivets are thin sheets lying on the skin; nothing sees their
  backs. The previews mark a back face pink only where the camera looks straight at it.
- Paint joints and cores about 0.6 of the colour they sit in, never black.
- Seed everything random (shipkit.plated takes seed=); the same files build the same hull.
- Stay under BUDGET (40000 triangles) and 2.5 MB of .glb.

## shipkit shapes

Placing:
- aim(bm, axis): turns a shape built along +y onto '+x' '-x' '+y' '-y' '+z' '-z'.
- along(bm, direction): turns a shape built along +y onto any direction.
- frame(normal, up): the (across, up, out) vectors on a surface facing normal.
- place(bm, at, normal, up) / place_all(shapes, ...): puts a shape built in the local frame
  (x across, y up, z out, z = 0 on the surface) on a surface.
- beam(p0, p1, r, square=False): a rod or square bar between two points (about 40 triangles).

Hull:
- fuselage(stations, segments=48, ring=0.4, inset=0.0): a loft along z through superellipse
  sections {z, rx, ry, cx, cy, n, top, bottom}, rings about ring metres apart; inset sinks it
  under the stations' surface (0.006 under plated()). About 2 * segments * length / ring
  triangles (12 m: 2900).
- station_at(stations, z), section_point(section, u, off): the section at z, a point on it at
  angle u from the top toward +x, raised off along its normal.
- fuselage_lines(stations, segments=48, ring=0.4): (us, zs), the lines fuselage() puts its
  vertices on; seamed()'s grid.
- on_fuselage(stations): the fuselage's skin as a surface(u, v=z, off) for seamed(), plated()
  and kit.shell().
- seamed(surface, u0, u1, v0, v1, grid=None, panel_size=(1.2, 1.2), width=0.007,
  height=0.0025, seed=1, stagger=0.5, jitter=0.25, tones=0.0, rivets=None, pitch=0.1,
  rivet_r=0.005): the skin most hulls want (see "The skin: seamed first"). Seams as thin
  ribbons on the skin in plated()'s panel layout; tones a share of panels in a second paint;
  rivets a test of a point, true where flush fasteners go. {'seams', 'tones', 'rivets'}, thin
  sheets seen only from outside. The demo's 12 m fuselage all round: 1270 triangles of seams.
- plated(surface, u0, u1, v0, v1, panel_size=(1.2, 1.2), gap=0.008, depth=0.004,
  inset=0.006, seed=1, stagger=0.5, jitter=0.25, odd=0.12, tol=None): armour of separate plates
  with real gaps, over a core sunk inset; never dips under it (see above). {'plates', 'odd'}.
  Per square metre: 17 flat, 22 / 28 / 33 on a cylinder of R 5 / 2 / 1 m, 29 / 44 / 63 on a
  sphere. The demo's 12 m fuselage all round: about 14600 triangles.
- panel(surface, u0, u1, v0, v1, depth, sink, nu, nv, closed, inset=None): one such plate;
  given inset it takes as many faces as keep it over that core.
- blister(r, h): a sensor blister or canopy bubble in the local frame (about 280).
- antenna(length, r): a whip on a boss with a ball tip, along local z (about 120).

Machinery:
- nozzle(r_exit, length, r_throat, wall, hoops, at, axis): chamber, throat, bell, lip, hoops,
  dark liner; {'bell', 'inside', 'hoops'} (about 1300).
- flange(r_out, r_in, thick, bolts, at, axis): a ring with hex bolt heads (about 480).
- grille(w, h, slats, tilt): a vent with tilted slats over a dark back; {'frame', 'slats',
  'back'}, local frame (about 150).
- pipe_run(points, r, clamp_every): a pipe through points with clamp bands; {'pipe', 'clamps'}.
- oleo(top, r, foot_y, links): a landing leg from top down to the deck: sleeve, bright piston,
  torque links, pad sunk 1 cm; {'sleeve', 'piston', 'links', 'pad'} (about 600 at r 0.1).
- hatch(w, h, latches): frame, door just below the frame's top, hinge and latches; {'frame',
  'door', 'hardware'}, local frame (about 200).

Model:
- ShipModel: kit.Model whose shade bake scales with the hull (reach 5 % of its largest measure,
  0.25 to 3.5 m; floor 12 % of its height, 0.3 to 1.2 m; 16 rays) unless SHADE says otherwise,
  and whose previews are the ship views above. lit(name) says whether a paint glows.
- side_by_side(reference, render, out, height): the --compare image (ImageMagick, or Blender's
  own image functions when magick is not on the PATH).
