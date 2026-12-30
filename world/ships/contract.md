# The ship contract

Every ship in the stable has an entry file in this folder. `index.js` loads them, `cabin.js`
(one folder up) takes the owner aboard, and `check.mjs` tests that a file keeps
this contract:

    node world/ships/check.mjs <id>

Add the ship's `id`, `name`, `role` and `after` to `catalog.js` in fleet order.
The bridge, session list and launch sheet read these fields without loading a model.
The browser calls `loadShip(id)` before building a ship. The Node checks load every
entry and verify that the catalog and the ships agree.

Two finished ships show the two common shapes. Read both before writing one. Neither plays
a boarding scene: F on either is a 0.2 s dip to dark and the owner stands just inside (see
"Walking in").

- `wasp.js`: a small ship boarded in the open. A ladder, a canopy on a hinge that is its
  doors, and the hull left on show from the cockpit.
- `mule.js`: a big ship boarded through a hatch. A stair swings down from the cab's belly as
  its doors, the owner on foot climbs it through the hatch, and the cab is built from scratch
  inside as a room.

## Coordinates

One set of coordinates is used for everything in a ship's file: the hull, the boarding
scene, the seat and the cockpit. A ship with a room is the exception: the room, and the seat in
it, have the room's own coordinates (see `interior` below).

- Metres. `+z` is the nose, `+y` is up, the ship is centred on `x = 0`.
- The hangar deck is `y = 0`. The landing gear stands on it.
- A ship that stands on its tail has its nose toward `+y` instead.
- The hull must fit its berth: no wider than 11 m either side of the middle, between
  `z = -12.5` and `z = 14`, no taller than 20 m. Other ships stand beside it, each placed by its
  own width with 3 m to the next (world/bowl.js).
- The owner's eye is 2.3 m above the deck when they walk.

## What a ship's file exports

```js
export default {
  id: 'falcon',                        // the file's name
  name: 'Millennium Falcon',           // shown on the berth sign and on screen
  role: 'YT-1300 light freighter',     // a few words
  after: 'the Millennium Falcon (Star Wars)',   // what it is modelled on; '' for an original
  accent: '#A6452E',                   // trim colour
  paint: { hull: '#C9C6BC', plate: '#A29F96', dark: '#3C3E42', rough: 0.6 },  // optional: hull, plate, dark, rough, metal
  build,                               // the hull
  seat,                                // where the owner ends up
  interior,                            // the room inside and the way in; a ship with none gives `boarding`
  cockpit,                             // what they see from there
  idle,                                // optional: small motion while aboard
  gear: 'none',                        // only for a ship with no landing gear to fold away
  rests,                               // only for a ship that stands on its own hull beside gear that folds
  version: 'tardis',                   // only for a second version of a ship: it may import the first's file and folder
};
```

### build(g, m)

Fill the group `g` with the hull. `m` holds the ship's materials: `m.hull`, `m.plate`,
`m.dark`, `m.accent`, `m.glass`. Make more with `std(color, { rough, metal })` for lit
surfaces and `basic(color, { fog: false })` for things that glow.

Return the parts that move, by name: `return { ramp, canopy };`; `doors` and `idle` are
handed them. Anything that moves must be at rest when `interior.doors(0, parts)` has run
(for a ship with no `interior`, `boarding.frame(0, parts)`), because that call is also how
the ship is put back after the owner leaves.

A model of a real ship is to be as faithful as these simple shapes allow: the right
silhouette from the front, the side and above, the right proportions, the parts that make
it that ship and no other, its true colours and its markings (a registry number, a name
on the hull, a painted stripe). Spend triangles where the eye goes. The hull may have up
to 12,000 triangles; most ships are right at 2,000 to 6,000.

### What it stands on

When a ship flies, its landing gear folds away, and whatever it stood on that is not part
of it stays behind on the berth. The file marks both; the engine does the rest.

- Landing gear (legs, skids, wheels, foot pads, gear doors): build each leg in a group of
  its own, made with `leg(g)` from `./stock.js`. `gear(...)` from the ship kit does this
  already. As the ship lifts, a leg shrinks up into the middle of its own top;
  `leg(g, [x, y, z])` names the point in the hull it folds into instead.
- Ground equipment (a cradle, a stand, a gantry, chocks, a pad on the deck, a ladder left
  leaning on the hull): build it in a group made with `ground(g)`. It stays on the berth
  while the ship is away. The boarding scene may still move parts that live inside it.
- A ship that stands on its own hull and has nothing to fold (a rocket on its fins, a
  robot on its feet, a box) says so in what it exports: `gear: 'none'`. It may still have
  ground equipment.
- A ship that stands partly on its own hull beside gear that folds (the Planet Express
  ship: two fixed lower fins, with two struts and the nose stair) names where the hull
  itself is on the deck: `rests: [shape, ...]`, each a shape as the floor plan has them
  (`{ kind: 'rect', at: [x, z], half: [x, z] }` or `{ at: [x, z], r }`), in the hull's
  coordinates. The check fails a rest the hull does not stand on, and still warns about
  anything that reaches the deck off them.
- Nothing about the ship at rest changes: the same shapes in the same places, now inside
  those groups. With the gear up and the ground equipment left behind, nothing should
  hang down to the deck but the hull at its `rests`; the check warns when something does.

### seat

```js
const SEAT = { eye: [x, y, z], look: [x, y, z], keepHull: false, light: { color: '#FFE9C8', intensity: 1 } };
```

`eye` is where the owner's eye rests once seated; `look` is a point well ahead that they
face. Put the seat where this ship is really flown from. `light` tints and scales the one
lamp that lights the cockpit.

`keepHull: true` leaves the hull on show while the owner is aboard, for a ship whose own
nose, wings or engines belong in the view from the seat (see `wasp.js`). A surface is
only drawn from its outer side, so from inside a closed hull shape the owner sees straight
through it; the hull's outer parts further off are what show. Without `keepHull` the hull
is hidden while aboard, and the cockpit has to build everything seen from the seat.

### boarding

Only a ship that is not walked or beamed into gives `boarding`: one with no `interior`, or an
older room with `walk.radius`. A ship walked or beamed into must not (the
check fails it), and every ship in the stable is walked or beamed into. Nor is the scene
played on boarding: F is a 0.2 s dip to dark and the owner is in the seat.
`herdrWorld.voyage.hold(seconds)` stands still at one moment of it, for looking at it. The
check still measures a scene by the rules below.

```js
const boarding = {
  seconds: 8,
  frame(t, parts) {
    return { at: [x, y, z], look: [x, y, z], fov: 62, fade: 0, inside: false };
  },
};
```

`frame` is called for every picture of the scene with `t` running from 0 to `seconds`,
and may be called for any `t` in any order. It moves the ship's own parts (lower the
ramp, lift the canopy) and returns where the eye is and what it looks at.

- The scene opens outside the hull at standing height, 1.2 to 3.6 m, within 34 m of the
  ship, looking at it.
- It ends exactly at `seat.eye`, looking at `seat.look`, with `inside: true`.
- `inside` turns true at the moment the eye passes into the ship and stays true. It is
  what hides the hull (unless `keepHull`) and lights the cockpit.
- `fade` is how dark the screen is, 0 to 1. The eye must not jump more than 0.9 m in one
  thirtieth of a second unless `fade` is above 0.9. Going through a hatch is done as a
  dip to black: flip `inside` at the darkest moment.
- 5 to 20 seconds.

The scene is this ship's own: how this ship is really boarded. A ramp under the hull, a
ladder and a canopy, a lift, a hatch in the side, a door. Show the ship first, then the
way in, then the way to the seat, then sitting down: the eye lowers, the head comes level,
the view settles on the windscreen.

A ship modelled on a real one (its `after` is not '') is boarded the way its film, show or
book boards it, as far as one person's walk can show it: the Falcon's ramp and its curved
corridor, the Enterprise's transporter, Serenity's cargo ramp and the stairs up to the
bridge, the Iron Giant's hand. Someone who knows the ship should recognise the way in, the
way through and the seat. What is seen inside on the way to the seat (a corridor, a hold,
a ladder well) is built in `cockpit`, which is shown from the moment `inside` turns true.

### How it feels

The owner is a person walking aboard, not a camera flying round the ship. The check
measures each scene's pace, change of pace, turn rate and time in the dark, and warns when
one is outside these. How much of it is at a walk, and whether anything solid passes
through the eye, it does not test.

- The eye moves at no more than 3 m/s, and mostly at a walk, 1.2 to 1.8 m/s. A lift or a
  transporter may carry it, at the same pace.
- Its speed changes by no more than 4 m/s each second. `shot` already starts and ends at
  rest and never jumps in speed; stops spaced evenly along the path at even times keep
  the pace even.
- The view swings at no more than 70 degrees a second. Turn the head before or after a
  move, not in a snap, and keep `look` points well ahead of the eye: a point close to the
  eye swings the view as the eye passes it.
- The screen goes dark at most once, for at most 1 s. Better not at all: walk through the
  opening into the interior built in `cockpit`. A transporter or a dissolve may stand in
  for the dark.
- Nothing solid passes through the eye: open the door before walking through it.

### cockpit(g, m, parts)

Fill the group `g` with what is seen from the seat, in the ship's coordinates, around
`seat.eye`. It is built when the owner boards and thrown away when they leave. `parts`
is what `build` returned. Return what `idle` moves.

- The view ahead must be open. The hangar is seen through the windscreen now, and space
  later. Leave an opening, not a painted picture. A pane of glass has to be clear:
  `basic(color, { opacity: 0.12 })`.
- The owner looks out through a window, not over the edge of an open box. From the seat,
  the frame of the windscreen or canopy is in view all round: its pillars and bars, the
  edge of the roof or the canopy above, the sill below. Model the ship's real window
  shape (the Falcon's ribbed cone, the TIE fighter's octagon, Serenity's wide band).
- Model the real cockpit, bridge or flight deck: the shape of its windows and their
  frames, the panel, the controls, the seats, what hangs overhead.
- From the seat, the bottom third of the view should be the panel: dials and screens the
  owner can make out, drawn with `sign(...)`, and lit switches made with `basic`.
  Avoid large blank surfaces in view.
- Keep the lower left of the view calm. The list of sessions is drawn over it.
- Nothing solid within 18 cm of the eye. Up to 10,000 triangles.

### idle(t, parts, fittings)

Optional. Called for every picture while the owner is aboard, with the time in seconds,
what `build` returned and what `cockpit` returned. Blink a lamp, rock a yoke, turn a
radar sweep. Keep it small. A ship with a room is also handed the room's parts and what
the cabin is doing; see below.

## Helpers

From `../../storyboard/rig.js`:

- `THREE`: three.js itself, for any shape the helpers below do not cover.
- `std(color, { rough, metal })`, `basic(color, { opacity, additive, fog, side })`.
- `box(parent, w, h, d, material, x, y, z, shadow)`.
- `cyl(parent, rTop, rBottom, h, material, x, y, z, segments, shadow)`: stands along `y`;
  turn the mesh it returns to lay it down (`.rotation.x = Math.PI / 2` points it along `z`).
- `ball(parent, r, material, x, y, z, widthSegments, heightSegments, shadow)`.
- `glow(parent, color, size, x, y, z, opacity)`: a soft halo for a lamp or an engine.
- `sign(parent, w, h, draw, { x, y, z, rx, ry, rz, ppm, transparent, fog, double })`: a
  flat panel `w` by `h` metres drawn on a canvas by `draw(pen, width, height)`. It faces
  `+z`; `ry: Math.PI` turns it to face the pilot. `ppm` is pixels a metre: 300 to 400 for
  a panel read from a seat.
- `text(pen, string, x, y, { font, color, align, base, track })`, `fitFont(pen, string,
  maxWidth, size, family, weight, track)`.

Every helper above that makes a mesh returns it, so it can be turned or kept. Pass `false` as
`shadow` for small parts and for everything in a cockpit.

From `../../storyboard/shipkit.js`: `taper`, `slab`, `wings`, `fin`, `strut`, `engine`,
`gear`, `nav`, `mark`, `vent`, `dish`, `barrel`, `outline`, `BURN`. Most have a line above
them in that file saying what they draw; `wings`, `strut`, `gear` and `nav` do not, and
`BURN` is the colour of an engine's burn. `wings`, `engine`, `gear`, `nav`, `vent` and
`dish` return nothing; the rest return what they make.

From `./stock.js`:

- `shot(stops)`: a camera move through timed stops, `[{ t, at, look, fov? }, ...]`. It
  gives back `frame(t)`. The eye follows a smooth curve, sets off and arrives gently.
- `between(t, start, end)`: 0 to 1, eased, as `t` goes from `start` to `end`.
- `fade(t, start, peak, end)`: 0, up to 1 at `peak`, back to 0.
- `hinge(parent, x, y, z)`: a group to hang a door, ramp or canopy on; build the part in
  coordinates measured from the hinge, then turn the group.
- `leg(parent, into)`, `ground(parent)`: groups for landing gear and for ground equipment;
  see "What it stands on".
- `turn(part, axis, from, to, t, start, end)`, `slide(...)`: move one part over a span of
  the scene.

A file imports only from those three places, `../../storyboard/looks/kit.js`,
`../floorplan.js`, the two .glb readers `./glb.js` and `./hullglb.js` (see "A hull modelled
in Blender") and its own folder, with one exception: a Star Wars ship with a hyperdrive
takes its hyperdrive from `../hyperdrive.js`, the one module no ship owns. It holds the jump seen
through the windows (`create`, `stage`, `SECONDS`), the light the jump throws into a room
(`shine`), the cockpit's hyperdrive readout (`reading`, `readout`, `word`, `FACE`) and the same
jump seen from outside (`jumpFlare`, `lightJump`), so ships in one universe jump, are lit and
read the same way. A ship places them: which panes are windows, which lamps the light reaches,
which screen the readout is drawn on. It builds none of its own: no jump, no colour for
hyperspace and no table of the readout's words in its file or folder (`world/hyperdrive.test.mjs`
refuses one). It borrows the file as it is and never edits it.

## Rules

- No chance and no clock: the check refuses `Math.random`, `Date.now` and `new Date(`. A
  ship looks the same every time.
- No emoji. Comments say what a thing is, not how it was arrived at.
- Comments at the ends of lines in one block start in the same column.
- Touch only the ship's own file, and the folder of the same name beside it when it has one.
- A ship's own tests go in `<id>/<id>.test.mjs` in that folder, not in `ships.test.mjs`, so
  two ships built at once never edit the same test file. Floor joins are checked there with
  `missedJoins(joins)` from `testkit.mjs` (rows as in the joins test of `ships.test.mjs`;
  it returns the joins a stride failed to cross, empty when all pass).

## A hull modelled in Blender

A ship's hull may be modelled in Blender instead of put together in code: a Python script in
the ship's folder writes `<id>/hull.glb`, and the ship's `build(g, m)` reads it with
`./hullglb.js`. How to write the script, and what the model must hold, is in
`world/ships/blender/README.md`. In short: a tree of named nodes, each on the pivot it turns
about (ramp, canopy, doors and each landing leg its own node), one material name for each piece,
UVs in metres, and the shade the hull casts on itself baked onto its vertices.

    import { read, hull, legs, grounded } from './hullglb.js';

    const BYTES = await read(new URL('./<id>/hull.glb', import.meta.url));

    function build(g, m) {
      const made = hull(g, BYTES, {
        hull: m.hull,                                   // a material the ship has: drawn as it is
        trim: m.accent,
        steel: { color: '#8A9099', kind: 'metal' },     // or a short description
        canopy: { color: '#0B1118', kind: 'glass' },
        nav: { color: '#FF3B30', kind: 'lamp' },
      });
      legs(made, { gear_nose: [0, 1.2, 4.0], gear_main: null });
      grounded(made, ['chocks']);
      return { ramp: made.nodes.ramp, canopy: made.nodes.canopy };
    }

- `read(url)` gives the bytes, once, as the ship's module loads (fetched in the browser,
  from disk under node).
- `hull(g, bytes, paints, { scale, tile, wear })` fills `g` and gives back
  `{ root, nodes }`, every named node by its name. Each material name in the model is drawn
  as `paints` says: one of the ship's materials (`m.hull`, `m.plate`, `m.dark`,
  `m.accent`, `m.glass`), or `{ color, rough, metal, kind }` with `kind` one of
  `paint`, `metal` (satin), `glass` (dark, a soft sheen), `lamp` and `dark`, with the
  hangar in its shine. A plain lit material of the ship's is drawn in its own colour,
  roughness and metal the same way; a see-through, pictured or unlit one (a lamp) is drawn
  exactly as it is. A name with no paint is drawn as `paints.other` (plain grey if there is
  none) and is reported once in the browser's console. Lamps and glass cast no shadow;
  everything else casts and takes them.
- Wear: `clean` by default, an even paint with faint tone shifts and fine specks at a ship's
  scale (`tile` metres a tile, 1 unless given); the shade baked in Blender is the grime.
  `wear: 'worn'` (on `hull()`'s options or on one paint) gives the droids' heavier grime
  and chips; `'none'` none at all.
- Glass the owner sees through (a canopy over the seats): `{ kind: 'glass', clear: true,
  color, opacity }`, a tint, 0.15 opaque unless given; or pass the ship's own see-through
  material (`m.glass`, or `basic(color, { opacity })`), which is kept as it is.
- Lamps: `{ kind: 'lamp', color, bright }`, toned as the rest of the scene is; `bright` is
  0.75 unless given, lower to dim it. A lamp that must burn untoned is the ship's own
  material (`basic(color, { fog: false })` with `toneMapped = false`), passed as it is.
- Moving parts are the nodes themselves: turn and move them about their own pivots, as a
  part hung on `hinge()` is.
- `legs(made, names or { name: into })` puts each landing leg's node in a `leg()` group,
  `into` the point in the ship's coordinates it folds into; `grounded(made, names)` puts
  each node of ground equipment in a `ground()` group (see "What it stands on").
- Such a hull may have up to 45,000 triangles: the check gives it that limit when the ship's
  folder holds `hull.glb`. Everything else in this contract holds as for any hull.

## A ship with a room inside

A ship may be bigger on the inside. Instead of a seat it has a room the owner walks about
in, drawn in place of the hangar. Every ship in the stable has one now, laid out on a floor
plan (the next section). It adds two things to its file.

```js
interior: {
  build(scene, m) { ...; return { rotor }; },   // fill a scene of its own; return what idle moves
  walk: { radius: 9, centre: [0, 0], blocks: [{ at: [0, 0], r: 2.4 }], floor: (x, z) => 0 },
  helm: { at: [x, y, z] },                      // where the ship is flown from
  door: { at: [x, y, z] },                      // the way back out
},
depart: { style: 'vanish', seconds: 4, frame(p, parts) {} },
```

- The room has its own coordinates, with its floor at `y = 0` wherever `floor` does not
  say otherwise, and its own lights: add them to `scene` in `build`. It may have up to
  90,000 triangles, or the sum of its plan's piece budgets when the plan sets them.
- A boarding frame that returns `room: true` is in the room's coordinates, not the
  ship's. The change from hangar to room happens under a `fade` above 0.9.
- `seat.eye` and `seat.look` are in the room's coordinates: standing at the helm, eye
  1.7 m above the floor there. Once the scene ends the owner walks freely: inside
  `walk.radius` of `walk.centre`, outside every circle in `walk.blocks`, with their eye
  1.7 m above `walk.floor(x, z)`.
- `cockpit` still has to exist; for this ship it builds whatever of the inside is seen
  through the open door from the hangar during the boarding scene.
- `idle(t, parts, fittings, room, drive)` gets what `interior.build` returned as its fourth
  argument, and what the cabin is doing as its fifth (see "Flying from inside" below).
- `depart` replaces flying out of the hangar. `frame(p, parts)` is called with `p` going
  from 0 (standing on its berth) to 1 (gone) as it leaves, and from 1 back to 0 as it
  returns. It changes the hull's own materials and lamps to make it fade from sight.

## A room with a floor plan, walked or beamed into

Every ship in the stable goes further: its room is laid out on a
floor plan, the owner walks in through a doorway or is beamed in from a pad with no scene and
no cut, works the room by pointing and clicking, and flies the ship without leaving the room.
A ship does this by giving `interior` these, in place of `walk` and of `boarding`:

```js
interior: {
  build(scene, m) { ...; return parts; },  // one group per zone: name 'zone:<id>', userData.zone = id
  entry: 'walk',                           // 'walk': through a doorway; 'beam': from a pad. No boarding scene
  plan: PLAN,                              // the floor plan, below
  controls: [ ... ],                       // what can be worked, below
  doors(ajar, parts, room) {},             // walked into: open the doors or lower the ramp, 0 shut to 1 open
  beam: { seconds, cut, frame(p, state) }, // beamed into: the look of the beam, below
  helm: { at: [x, y, z] },
  door: { at: [x, y, z] },                 // the doorway in the room, or the pad in the room
  keepHull: false,                         // true: the hull stays on show in what the doorway shows
  hullInView: false,                       // true: from inside, the hull is drawn in what the doorway and windows show
  slow: false,                             // true: build takes seconds, so at the lower graphics levels it waits until the owner boards
  glass: false,                            // true: a hull that is all glass; from outside, the doorway shows the room's windows live
  reveal: true,                            // false: no light sweeps the room as the owner first comes in
  flight: { view, create, screen, hull },  // how it flies, below; leave out for the TARDIS's way
  monitor: { at: [x, y, z], reach: 6 },    // walking further than reach from here puts away the list it shows
},
cockpit(g, m, parts) {},                   // only what is seen round the hull from outside while boarding
```

A ship with many parts to its inside builds it with `rooms(pieces, base)` from stock.js, which
puts together the plan and the scene from files that each build one part (each gives `AREAS`,
`DOORWAYS`, `build`, `controls`, `idle` and `cockpit`). Each piece's `build` is handed the
parts of the pieces built before it, and pieces may import one another and share the ship's
own files, such as its `plan.js` and `kit.js`. Every ship in the stable is built this way.

### Rooms joined ahead of time

Most of the work of building rooms is making the pieces that never move and joining each finish's
into one mesh. A ship can have that done ahead of time, as the Enterprise does (fixed.js):

- its joins (a `pile`'s `done()`, a `bake()`) take their geometry from `join(like, make)`, and pieces
  are given as functions that make them, so that none is made for a join that is stored;
- its file gives `interior.kept = keptRooms(new URL('./<id>/rooms.glb', import.meta.url))` and builds
  its rooms inside `kept.build(() => ...)`;
- `node world/ships/rooms.mjs <id>` stores the joins, and is run again after any change to the rooms:
  world/ships/fixed.test.mjs fails until it is.

Everything that moves, lights up or is written on is still made by the room's code, in the reader's
own fonts. The page reads the file once the hall is up. A ship boarded before that, or a join that
is not as it was stored, is made in code.

### The plan

```js
{
  climb: 0.45,                             // the highest step the feet take, metres
  eye: 1.7,                                // eye height above the floor
  areas: [{
    id, name, zone,                        // zone: the group it is drawn in, usually its own id
    budget, lights,                        // the most triangles and point lights its zone may hold
    spawn: { at: [x, y, z], facing },      // y the floor; facing 0 looks toward -z
    shapes: [ ... ],                       // where the floor is
    blocks: [ ... ],                       // where the feet may not go
    anchors: { name: { at: [x, y, z], facing } },
    water,                                 // left out, or water to wade and swim in (see Water)
  }],
  doorways: [{ id, between: [a, b], at: [x, y, z], span: [wide, tall], facing, seen(from, to) }],
  links: [{ at: [x, y, z], reach, to: [x, y, z] }],
  threshold: { ship, room, half, high, walk, out, turn, scale, hollow, storey, far, near, swing },  // walked into
  hull: { ship, room, turn, scale },                                                          // beamed into
  pads: { hangar: { at, r, facing }, room: { at, r, facing } },                               // beamed into
  porch: { stand, look, floor(x, z, open), body: { half, sill }, blocks, via, away, hint },
  budget: { <piece>: triangles, ..., seen },
}
```

- A shape is `{ kind: 'circle', at, r }`, `{ kind: 'ring', at, r0, r1, a0, a1 }`,
  `{ kind: 'rect', at, half, turn }`, `{ kind: 'path', points, half }` (a corridor along a
  line) or `{ kind: 'poly', points }`. Each has a floor height `y`, or `floor(x, z)` for a
  slope or a stair, and may have `holes` (shapes cut out of it) and `door: true` (walkable
  only while the doors are open). Floors may lie over one another: the feet keep to the
  one nearest their height, so a gallery runs over a room and a stair climbs between them.
- A stair or a ramp with a flat floor running on under it can be walked down but never up:
  cut the flat floor away under it down to where the stair is 0.2 m above it.
- A block is a circle (`r`) or a rect (`half`), with `low` and `high` when it stops the
  feet only on some floors.
- Only the zone the owner is in, and the zones seen through its doorways in view (two
  deep), are drawn. Where two areas' floors overlap, as they do across a doorway, the owner
  is in every zone whose floor is under the feet (zonesAt in world/floorplan.js). The point
  lights of the zones drawn share a pool of 10: every lamp of the zone the owner is in
  first, then the nearest of the rest. So a zone's lights are kept few and placed where
  they count. A doorway may carry `seen(from, to)`, its own word on whether zone `to` shows
  through it from zone `from` just now: a way that is shut and hidden shows nothing, so
  nothing behind it is drawn or lit (the TARDIS's hidden way into its corridors).
- `links` are ways from one place to another that are not floors walked with the doors
  open: when a walk reaches a floor within `reach` of `at` it goes on from `to`. The check
  that every area can be walked to from the doors, and the doors back from every area,
  takes them with each lift and ladder (`reachable` in world/floorplan.js).
- The hull and the room line up by `threshold` (walked into) or `hull` (beamed into): a
  point `p` of the hull is the point `room + scale * Ry(turn) * (p - ship)` of the room
  (`hullMap` in world/floorplan.js). `scale` is 1 and `turn` 0 when left out. With both so
  (the Mule's), the room is the hull moved by `room - ship`. The Falcon's hull is built at three
  quarters of true size and its rooms at true size, so its `scale` is 4 / 3.
- `threshold.ship` is the middle of the doorway's sill outside, in the hull, and
  `threshold.room` the same point in the room. `out` is the bearing the doorway faces out
  of the hull (atan2(x, z): 0 toward +z, the TARDIS's doors; the Falcon's faces down its
  ramp). `half` and `high` are the opening's half width and height in the hull's metres.
  `walk`, where the floor outside is narrower than the opening over it, is half the width of
  the part the feet go through, about the same middle (the Wasp's 0.60 m ladder under the
  0.84 m open side of its canopy); past it the doorway's plane is nothing to the feet, which
  keep to the floor they are on. Left out, the whole opening is walked through.
  `hollow: { wide, high, deep, rise }` is the space behind the doorway that shows the room from
  outside, when the hull is not a box the doorway is cut in the front of. An optional
  `rise` lifts the back of the hollow's floor to follow a ramp. `mouth: { wide, high, deep }`
  is the box past the doorway that shows the hangar from inside the room, when the way out is
  not an upright opening in a wall: left out, it is the opening itself, half a metre deep. The
  Mule's doorway stands across the head of its stair inside a shaft the room builds too, and
  its way out is the hatch in the belly, so its mouth is that hatch at the level of the top
  tread; without it the doorway's picture stood over the room's own shaft. `storey: true`
  says a floor of the plan runs on over or under the doorway (the Planet Express ship's
  main deck over its hold's doors): only feet within `high`, grown by `scale`, of the
  doorway's own floor go out through it or open its doors by walking up. Where a floor over
  it lies nearer than that (the Naboo starship's main deck, 2.7 m over the sill of a 3.45 m
  opening at the foot of its ramp), `storey` is instead that reach in room metres, under the
  floor over it, and the owner standing on that floor never opens the doors by walking up.
  `onStorey` in world/floorplan.js is the test. `far` is how far from the doorway in plan
  the owner walks before the doors swing shut behind them, 7 m when left out; a ship whose
  door control stands further off than that (the Naboo starship's, at the head of its ramp)
  sets it past the control, or the doors the control opens shut again at once. `near` is how far
  from the doorway in plan walking up toward it, facing it, opens the doors, 2.8 m when left
  out, and `swing` the seconds they take to swing fully open or shut, 1.6 when left out; a
  ship whose doors are walked at from further off, or faster than they swing (the TARDIS's, up
  the ramp from the platform), sets them so the doors stand open before the feet reach them. A
  doorway whose room must never be seen from outside (the Arwing's open-air cockpit) may set
  its frame down inside the hull or a stand, below the floor the feet cross it on; they still
  cross it there, and the check walks in from the porch's floor at its sill. A rising shutter
  over a fixed floor can give `shutter: { depth, headroom }`. In hull metres, `depth` is the
  distance either side of the sill where the shutter blocks walking and holds when occupied. The
  shutter rises by `high` times the eased door progress. It clears the standing camera by
  `headroom` before admitting a step.
- Crossing a doorway of a hull built smaller than its rooms is seamless: just inside, the
  eye is as high and the pace as quick as just outside, both grown by `scale`, and over the
  first 2.5 m in they ease to the room's own.
- Through a doorway. The owner changes floors when a stride sets the feet down past the
  doorway's plane, within its width: out of the room onto the porch, in from the porch onto the
  room. So the room's floor (its door strip, with the doors open) runs on past the plane going
  out, the porch's runs on past it coming in, and each has the other's under it there. A
  millimetre past is enough, and nothing need be as deep as a stride: a frame's walk is taken in
  strides of at most 0.1 m, and a stride that passes a doorway is cut just past its plane
  (`walkThrough` in world/floorplan.js), where a whole stride with no floor under its end was
  once refused and stopped the owner at an open door on a slow frame (the Heron's gate, the
  Planet Express ship's stair doors, the Twinhull's stair). No stride goes through a doorway to
  where no floor comes even with the doors fully open: where the porch's floor is narrower than
  the doorway (a ladder's head under a canopy), the rest of the doorway is a wall. Ahead of a
  ramp still coming down the owner steps out as before and waits on it. The check walks out and in through the doors and
  any way in at the side, doors open (`doorStrides` in world/ships/doorways.mjs), at frames from
  the slowest the world moves by (0.05 s, a 0.275 m stride) down to a thousandth of a second,
  from places across the doorway's width. It fails a ship no walk gets through, a walk refused
  where another from the same place got through, and a walk that leaves the owner where no step
  can be taken.
- `porch` is the hull from outside: where getting out sets the owner down (`stand`, eye
  height included, about 3 m before the doors, or on the pad); what they look at; the
  floor round the hull, told how far open the doors are (`open`, 0 to 1), which returns
  null where the feet may not go (the Falcon's ramp while it moves, its tread once down);
  and how far away walking gets them out. `body` is the box's footprint for a hull the
  feet go round as a box; a hull they walk under gives `blocks` instead (circles and rects,
  such as the landing legs). `via` is no longer used (it led the walk up), as points
  in the hull. `exit` is where Esc sets the owner down on the deck,
  if not `stand`. From either they face back the way they came, or out from the doors when
  that was right there; `exitLook`, a point of the hull, is what they face instead from a spot
  with no doors to look out from (the Tug's, off its bow; the Twinhull's, astern), whichever
  way they came. The spot may be inside the hull's own box (it is on nearly every ship): the
  ship is offered for F there when the dot is on its hull (world/facing.js). `hint` is no longer shown: boarding says nothing.
- `pads` (beamed into): the pad on the hangar deck, in the hull's coordinates, with `at`
  on the porch's floor; and the pad in the room, on a floor of the plan. `r` is how near
  its middle the feet must be to stand on it; `facing` is which way the owner looks when
  the beam sets them down there.
- `budget` holds each piece of the room (as `scene.userData.spent` counts them) to its
  triangles; every zone is held to its areas' budgets, and every zone together with the
  zones through its doorways to `seen`. `entry` holds what `cockpit` adds outside.
  `check.mjs` checks all of it, that every area can be walked to from just inside the doors
  or from the pad in the room, and that the doors or the pad can be walked back to from
  every area.

### Controls

```js
{ id, part, kind, act, label, tip(parts), seconds, move(p, parts, state), seat, to }
```

- `part` names an object in the room (its `name`); pointing at it within about 3.4 m shows
  `label` and a click, or F, works it. `move` is called with `p` from 0 to 1 over
  `seconds` (0.9 if not given), with what `build` returned and `{ on, count }`, which a
  click flips and counts.
- `tip(parts)`, when given, is shown in place of `label` and says what the control holds now
  (the TV's programme, how many sprigs are left); `parts` is what `build` returned.
- `act` is what it does besides moving: `'depart'` takes off (asking which space when
  several are berthed; a ship flown from its room first shuts whatever stands open with its
  doors, the canopy, the ramp and the ladder, and leaves its berth once they are shut, waiting
  12 s at most), `'home'` flies home, `'sessions'` shows the list of sessions (up while the owner is in the room within
  `monitor.reach` of `monitor.at`, and put away on the porch),
  `'reply'` opens the reply box of the open or latest session (nothing is sent until the
  owner sends it), `'scanner'` looks outside in orbit, `'doors'` opens or shuts them,
  `'beam'` beams the owner from the pad in the room back to the hangar, `'sit'` sits them
  in `seat`, `'go'` carries them to `to`, or nothing. A ship walked or beamed into has a
  control that departs and one that goes home; one beamed into has one that beams.
- `seat: { eye, look, helm, stand, open }` (act `'sit'`): the eye and what it looks at, in the
  room; the owner looks round from there as from any seat, and Esc or working the seat
  again stands them up, at `stand` if given or where they stood. `open: true` is a seat under
  a canopy: standing up opens the doors on the berth, and is refused in flight and in orbit;
  sitting down in it shuts them over the owner.
  `helm: true` makes it the seat the ship is flown from: sitting there shows the seat's card (the spaces and their
  sessions, Take off, New session here, or New space for a ship with none), and a ship with
  such a seat takes off with T only from it.
- `to: { at: [x, y, z], facing, seconds, how }` (act `'go'`): a lift or a ladder. `'dip'`
  (the default) goes dark for a moment and moves the owner at the darkest, a turbolift;
  `'climb'` carries them along a straight line at an even pace, a ladder; with `from: [x, y, z]`
  it goes by way of that point first (the ladder's head), so a climb through a hatch keeps to
  the hatch from wherever it was worked; with `pitch` the head comes round to that pitch over
  the last of a climb (0 is level), so it arrives looking where it should; with `turn: true`
  the body comes round to `facing` over the middle of a climb instead of on arrival. With
  `sit: seat` (a seat as for act `'sit'`) it ends sitting in that seat, for a cockpit too low to
  stand in; that seat's `up: to` makes getting up from it on the berth that climb out. `at` is on a floor
  of the plan; the check counts the floor near the control as joined to it.

### Walking in

Boarding never stops outside: F on the ship is a 0.2 s dip to dark and the owner stands just
inside, at the first area's `spawn` when that is within 4 m of the doors, else a step in from
the sill, else at the spawn nearest the doors, each only where there is floor with the doors
shut; failing all of those, at the first area's spawn (`boardingSpot` in floorplan.js). So
put that spawn just inside, facing in, on a floor. A ship where standing just inside would put
the head through something shut over it, as a canopy is, gives `interior.boardingArea(at)`:
called with where the owner stood outside, in the hull's coordinates, it returns `'helm'` to
seat them in the helm seat with the doors shut, or an area's id to stand them at its spawn
(the Wasp, the Halo, the Lancer and the Invisible Jet board into the helm; world/canopy.test.mjs
holds every canopy ship to it).
Nothing may wait, prompt or ask on the way in, and one Esc gets out. From the porch (reached
by walking out, or `?drop=<ship>:porch`), F, a click or walking up to the doors opens
them, and the room is drawn live through the doorway (world/portal.js); the owner walks
through and is inside, and back out the same way. In orbit the doors show the system and
cannot be walked through. `doors(ajar)` swings the leaves outside and in, or lowers the
ramp, every frame they move.

On foot, in the room or on the porch, Space jumps (cabin.js): the eye goes up about 0.9 m and
the feet walk on over the plan below it. No room has to say how high it is: the head is kept
under the faces the room draws (or the hull's, on the porch), measured as it goes
(world/headroom.js), so a ceiling, a hatch frame or a lintel lower than a jump stops it there.
A part that should stop the head must be drawn as a face; a glow (added light) does not.

### Water

An area whose `water` is given can be waded into and swum in (world/swim.js, driven by cabin.js; the
TARDIS's pool is the one there is). W A S D swim the way the owner looks, Space goes up and hauls out over
the side they face, C or Ctrl goes down, and walking at a ladder climbs it.

```js
water: {
  surface, deck,                           // heights: the water's, and the floor's round it
  basin: { at: [x, z], half: [x, z] },     // the open water, seen from above
  cells: [{ kind, at, half or r, floor(x, z), ceil(x, z), open }],   // where a swimmer may be; open: up to the air
  blocks: [ ... ],                         // as the plan's own, for what stands in it
  ladders: [{ at: [x, z], out: [x, z] }],  // at the edge, and which way is out
  board: { half },                         // a springboard over it, or left out
  rise: [x, z],                            // where whoever is out of breath is carried up
}
```

- The area's floor runs on under the water as far as one can stand; past that one floats. Cells must
  overlap where one swims from one to the next.
- A breath lasts 210 seconds (`AIR` in world/swim.js), shows from the first minute on, and gives out
  gently: the swimmer is carried to `rise` and the air. It stands still while the owner reads or types.
- The room is told of it in `drive.water`: `how` ('dry', 'wade', 'fall', 'swim'), `under`, where the eye is and
  how it goes, `air`, and `events` of this frame (splash, in, out, stroke, puff, climb, gasp). The room may set
  `lap(x, z)`, how far its surface stands over its level there, `afloat(x, z)`, where its waves have a light
  thing and how they tip it, and `dropped(x, z, { r, h, spray })`, for what falls in it or rings it.

### Beaming in

Boarding never stops on the hangar's pad: F on the ship is the same 0.2 s dip to dark, then
only the beam's arrival, in a second at most, onto the pad in the room. After that, standing still on
a pad for a moment, F, or a click on the room's control with act `'beam'` beams them to the
other pad. The ship's own look plays: `interior.beam.frame(p, state)` is called every frame of
the beam, with `p` from 0 to 1 over `seconds` (4 if not given). Before `cut` (0.5 if not
given) the owner stands on the pad they are leaving; at `cut` they are moved to the other.
`state` is `{ leaving, arrived, parts, room, where, done }`: whether they are going back to
the hangar, whether they have been moved yet, the hull's parts and the room's, which side
they are on now (`'porch'` or `'room'`), and `done` on the last call. It returns `{ fade,
tint }`: how far the view is washed toward `tint`, a CSS colour, from 0 to 1. A pad works
only once the owner has stepped onto it, so arriving on one does not send them back. In
orbit there is nothing to beam down to.

### Flying from inside

`interior.flight` says how:

```js
flight: {
  view: 'windows',                         // 'outside': the TARDIS's way; 'windows': seen from the room
  create({ credits, title, outbound,       // the ship's own flight effect, below; system: the system
          system, home }),                 // flown to or from (systems.js systemOf) or null; home: the
                                           // world's kit: buildStation, hall (the mouth's measures),
                                           // paintWorld, fly(craft) (gear up, nothing of the berth)
  screen: { at, look, fov, orbit },        // what its screens show: a camera on the hull, in its coordinates;
                                           // orbit, optional: { at, look, fov } used instead while in orbit
  hull: false,                             // true: the hull shows in what the windows see
  dip: 0.08,                               // optional: in orbit, fly top away from the planet, nose down
                                           // until its edge stands this many radians over the line ahead
}
```

The flight effect is a module of the ship's own (enterprise/warp.js) or, for a Star Wars ship
with a hyperdrive, the shared one (`../hyperdrive.js`, which no ship owns):
`create()` returns `{ scene, seconds, depth: { near, far }, frame(p, camera, outbound),
dispose() }`. `scene` is drawn in its own coordinates, the ship at the origin with its nose
toward -z; `frame` is called with `p` from 0 to 1 over `seconds`, before each picture taken of
it, with the camera it is taken from.

A Star Wars ship with a hyperdrive takes what its cockpit shows of the flight from the shared
module too, so every one of them reads and is lit alike. Each frame, in its idle, the cockpit asks

```js
const now = reading(own, drive, t, hyperdrive);   // own: the cockpit's record (the jump's start is kept on it as jumpAt);
                                                  // drive: as handed to idle; hyperdrive, optional: the ship's own drive,
                                                  // { seconds, stutter: { at: [p, ...], long } }, if it is not a sound one
```

and gets `{ phase, p, flight, word, sky, key, drive }`: how far through the jump it is (`p`, the
engine's own `drive.jump`, so the cockpit keeps step with what its windows show), the
readout's word for what the drive is doing (DOCKED, LIFTING OFF, HYPERSPACE, REALSPACE, LANDING,
IN ORBIT), and the jump's light, `sky: { amount, color }`, which the ship lays on its own lamps.
`readout(pen, x, y, w, h, now, note)` draws the hyperdrive's readout into the part of one of the
ship's own screens it is given; the ship draws it again whenever `now.key` changes, and may add a
few words of its own as `note` (COURSE: HOME). `create(hyperdrive)` is the same jump for the
windows. The ship's part is where the screen sits, its frame and its glass, and which lamps the
light reaches.

With `'outside'` (the TARDIS, and any ship that gives no `flight`) the room stays on screen:
it heaves for 2 s (`drive.phase` `'lift'`), the view goes out to the time vortex
(world/vortex.js, `'vortex'`), and comes back to the room as it settles (`'land'`), in orbit
(`'orbit'`). Home is the same the other way, back to `'docked'`.

With `'windows'` the owner stays in the room the whole way, free to walk or sit, and sees
the flight through the room's windows and on its screens:

- Going out: the ship flies out of the hangar as any ship does (`'lift'`), the hangar seen
  through the windows; its effect is what lies outside (`'jump'`); it comes out of the
  effect into its path round the planet (`'drop'`), and is in orbit (`'orbit'`).
- Going home: it spools up (`'lift'`), the effect the other way (`'jump'`), the hangar as
  it flies in (`'drop'`), and settles on its berth (`'land'`), back to `'docked'`.
- In orbit its way in (the ramp, the pad) cannot be used.

A room names its windows and screens on the meshes it builds (world/outside.js):

```js
mesh.userData.outside = 'window';          // a real opening: the canopy, a porthole, a viewport
mesh.userData.outside = 'screen';          // a picture of what lies ahead, from flight.screen
```

A window shows, at each pixel it covers, what the eye would see there if the hull were glass;
a screen is mapped with the picture, its uv from (0, 0) at the lower left to (1, 1) at the
upper right. Their materials are replaced. V or the scanner shows the ship from outside, as
any other ship is shown.

`drive`, handed to `idle`:

```js
{
  t,                                       // seconds
  clock,                                   // the time of day in seconds, the same on every machine: what moves in the sky outside a window goes by it
  phase,                                   // 'docked', 'lift', 'vortex' or 'jump', 'drop', 'land' or 'orbit'
  flight,                                  // 0 at rest to 1 in flight, rising in lift and falling in land
  jump,                                    // through a jump seen from the room: how far the flight effect has run, 0 to 1; else null
  shake,                                   // how hard the room shakes, 0 to 1
  kick,                                    // seconds since a control was last worked
  ajar,                                    // how open the doors are, 0 to 1
  ajarShown,                               // eased opening for the drawn doors on a walk-in ship
  zone,                                    // the zone the owner is in
  feet,                                    // { x, y, z, yaw, pitch }: where the owner stands, y the floor
  seated,                                  // true while the owner sits in a seat of the room (act 'sit')
  outside,                                 // 'hangar', 'orbit', or 'flight' during a windowed jump
  screen,                                  // 'idle', 'sessions' or 'flight': what the monitor shows
  sessions,                                // [{ key, name, status, ctx }] of the spaces berthed, or the one visited; ctx: context used, percent, or null
  empty,                                   // true when no space is berthed with the ship: "No space yet: press Shift N"
  cloister,                                // true while any of them is blocked
  sky,                                     // in orbit, the colour of the system's sun
}
```

### Looking at a room

- `?drop=tardis:library` boards the first docked TARDIS straight into the library;
  `?drop=falcon:corridor` and `?drop=enterprise:transporter` do the same for the others.
- `herdrWorld.voyage.drop('tardis', 'pool')` does the same from the console, and
  `herdrWorld.voyage.goTo('wardrobe')` or `goTo([x, y, z], facing)` moves the owner once
  inside. `herdrWorld.voyage.press('flight')` works a control by its id.

## What it sounds like

A ship may have a folder `sound/` in its own folder with up to five mp3 files, 44.1 kHz at a
constant rate, and no two ships share one: `cabin` (all round while aboard), `engine` (from the
ship itself), `launch`, `jump` and `board` (the way in and out). `SOUNDS` in `world/sound.js`
lists the ones there are; a sound goes in only once the owner has heard it against the ship's
film or show and kept it, and a ship or kind not listed is silent. `world/sound.js` plays them; a
ship's own files never do. `cabin` and `engine` run on without a seam: the file holds the sound
once round (`ROUND` in `world/sound.js`) with `MARGIN` more of it before and after. A ship that
fades from its berth is heard by its `launch` alone, both ways. `world/sound.test.mjs` checks that
every listed file is there and its own, and that no file is there unlisted.

The twelve original designs' sounds can be made from numbers (each ship's engines as its
`blender/measures.py` gives them, and its size): `node world/ships/synth/make.mjs --out <folder>
[ship ...]` writes four takes of each sound, for the owner to hear, and says what the screens
(`synth/screens.mjs`: seams, loudness, likeness to other ships' engines, likeness to a car, file size) made
of them. It needs ffmpeg. It writes nothing into the repository.
