# The pilots

A pilot stands by each ship that holds a space with a session, while the ship is home on its
berth (pilots.js), when the ship has one: each of the twelve original-design ships (the first
twelve of ../ships/index.js) has a copy of one figure, `pilot.glb` in this folder, read once by
three's own reader (figure.js); a guest ship, modelled on a film, show or game, has only the
pilots the cast names for it (below), and nobody otherwise (the owner, 2026-12-07). Any figure that meets what follows works with no change to the
code: replace `pilot.glb` and reload. `node --test world/people/people.test.mjs` checks the
figures in this folder against it. When `pilot.glb` is not there the page reads the stand-in,
`standin.glb`, and says so in the console.

## What a pilot file must be

- **One .glb** (glTF 2.0, binary), everything inside it. Plain, or compressed by meshopt as
  `world/blender/pack.py --exact=POSITION,NORMAL,WEIGHTS_0,KEY,ORDER` does it to the two here
  (nothing rounded or reordered, so the room each clip needs stays as it was); no Draco or KTX2,
  since the page carries no decoder for them. A generator that uses those must be asked not to, or
  the file written again without (Blender reads and writes both).
- **Metres, at true size.** A person 1.6 to 2.0 m to the top of the head or helmet, standing on
  y = 0, +y up, facing +z (glTF's own axes). The page scales every pilot by the hall's measure,
  2.3 / 1.7 (the hall is built to an eye 2.3 m up, as the droids' SCALE in crew.js says), so a
  1.85 m figure stands 2.5 m in the hall beside the owner's 2.3 m eye.
- **One skinned mesh**, at most two materials. Each material is a draw and a bone texture for
  every pilot out, and there may be 32.
- **A humanoid skeleton with the Mixamo bone names**: Hips, Spine, Spine1, Spine2, Neck, Head,
  LeftShoulder, LeftArm, LeftForeArm, LeftHand, the same on the right, LeftUpLeg, LeftLeg,
  LeftFoot, LeftToeBase and the same on the right. A `mixamorig` prefix (`mixamorig:Hips`,
  `mixamorigHips`, `mixamorig1_Hips`) is taken off as the file is read. More bones (fingers,
  HeadTop_End) are welcome and left alone.
- **Clips**, by these names (any case), each a loop whose last pose meets its first:
  - `idle`: standing at ease, breathing, a little weight shift.
  - `walk`: **in place**. The hips do not travel; each planted foot goes back under the body at
    one steady speed. The page measures that speed from LeftFoot and RightFoot as the file is
    read (figure.js gait, a foot counting as planted within 4 mm of its lowest) and moves the
    pilot at exactly it, times the hall's measure; the clip plays faster or slower as the pilot
    speeds up and slows down. A planted foot must not drift more than a centimetre over the
    floor at that speed (the test checks it). Without a walk clip a pilot stands where it is
    put.
  - `look`: standing and looking up and about at a ship.
  - `work`: busy with the hands before the chest, as at a panel.
  - `salute`: facing ahead, the right hand to the brow and down again, played once (not a
    loop). Made for each figure by salute.py, never taken from a clip made for another build.
  - `ease`: standing easy, square to where the figure faces, feet side by side, arms down: what a
    pilot facing the owner stands in. Made by salute.py too.
  A missing `look`, `work`, `salute` or `ease` is played as `idle`.
- **More clips**, if the figure has them, so its pilots do not all move alike (none is needed):
  - `idle-2`, `idle-3` ...: other idles, loops as `idle` is. A pilot that starts idling picks
    one of the figure's idles at random, never the one it played last when there are two or more.
  - `look-2`, `look-3` ...: other looks, picked the same way.
  - `habit-1`, `habit-2` ...: short gestures (a stretch, a glance at a wrist), played once while
    the pilot idles and back to its idle after, so each starts and ends in the idle's stance.
  - `greet`: the figure's own greeting, played once in place of the salute when it notices the
    owner; a pilot whose ship needs the owner salutes and greets by turns. Without it the salute is played.
  A habit or greeting from a motion library often ends away from where it began (one of the
  astronaut's ended with the hips 14 cm forward and an arm 25 degrees off), so the figure would
  slide or pop back to its idle. pilot.py closes each one-shot (`habit-N`, `greet`): it takes the
  hips' drift over the floor out evenly along the whole clip, then eases every curve over the last
  0.35 seconds back onto the clip's first frame, so it starts and ends on one pose and the
  cross-fade to the idle has nothing to hide. An `idle-N` or `look-N` is closed the same way only
  when its last pose is off its first by more than the loop test allows (0.5 degrees, 2 mm). The
  build prints a CLOSED line for each, with its seam before and after.
- **7,000 to 20,000 triangles**, and up to 150,000 for a ship's own figure (cast/, below), whose
  bare face is looked at from arm's length; its two materials (a body and a head made apart, say)
  each keep their own map at 2048.
- **Textures**: none needed. At most one base colour map and one normal map, 1024 by 1024 each
  (2048 by 2048 for a ship's own figure: a bare face at arm's length goes soft at 1024), PNG or
  JPEG inside the file. A map's empty texels between its patches hold the patches' own colour
  grown into them, never black: when a map is drawn smaller, or its smaller copies are made, black
  there bleeds into each patch's edge and shows as dark lines along every seam. pilot.py grows
  them 16 texels at the source size (the rest takes the patches' mean), halves with a box filter,
  and refuses a build whose map still shows the dark edge. Each map is grown and checked by the
  triangles of its own materials; a map whose generator already filled between its patches (under
  one in a hundred black texels next to them) has nothing to grow out and passes. In the page each
  map is also laid on as a soft light of its own (figure.js `FILL`, 0.35), so a face lit from
  behind by the hall still reads at arm's length.
- **Up to 3 MB** (8 MB for a ship's own figure). The stand-in is 0.6 MB, most of it its clips sampled every thirtieth of a second.
- **No state colour** anywhere on it: nothing red, amber or green that glows, and no lamp. A
  pilot is scenery; the ship's banner says what its sessions are doing.
- **A licence that lets the repository publish it**, CC0 or as free, with where it came from
  written beside it.

Clips are bound to bones by name, so one figure's clips play on another **only if both have the
same rest pose and bone axes**, as two figures from the same auto-rigger do. A figure from
anywhere else brings its own clips. Where a file came from (an image-to-3D generator and an
auto-rigger, Blender, a hand) does not matter to the reader.

## The figures here

`pilot.glb` is the helmeted astronaut: since 2026-12-07 (the owner's decision) the pilot of the
twelve original-design ships, and of no other. It was made by an image-to-3D generator
and rigged by its auto-rigger, with the rig's own walk and clips from its motion library
(PROVENANCE says which and when, and that the owner confirmed its licence to publish). `pilot.py`
writes it again from the generator's files (15,802 triangles, 24 bones, one material, a 1024
colour map, 1.5 MB): the auto-rigger's spine and neck (`Spine02`, `Spine01`, `Spine`, `neck`)
are renamed to the Mixamo names there rather than the page taking a name map, so every figure the
page reads has one set of names and a clip made for one binds to another. Clips are taken from the
other files by a word of their names, or of the file's name when it holds one clip (walk, idle,
look, work; a run, the library's wave and a salute.glb are left out), and a clip named, or alone in a
file named, `idle-2`, `look-2`, `habit-1`, `greet` and so on (`idle-2.glb`, `habit-1.glb`,
`greet.glb`) under that name, with the same checks; this one has `idle`, `walk`
and `look` (the library's breathe and look around), `idle-2`, `idle-3`, `habit-1` and `habit-2`
(the two habits closed as above), and no `work`, so the page plays `idle` for it. `salute.py` then makes `ease` and `salute` for the figure from its own measures (the right
temple from the head's vertices at brow height, the fingertips from the hand's, the arm by two
bones from its own lengths) and adds two marks to the skeleton, `RightTemple` and
`RightFingertip`, that the test measures: at the held salute they meet on this figure and on the
stand-in. A generated salute played on another build left an open palm a hand's width off the
head, which read as a wave; and the library's idle stands with one foot half a metre ahead of the
other and turns the shoulders 30 to 60 degrees each way, so a pilot facing the owner in it looked
mid-stride and turned away. Its walk came in place from the generator: a planted foot goes back at 1.45 m a second (1.96 m
a second in the hall) and drifts under 8 mm, and the hips sway 5 cm forward and back with the steps
and end where they start. A later figure from the generator is its folder of files (the rigged
figure saved as `character.glb`, the walk and any library clips as other .glb files beside it)
and one command, which writes `pilot.glb` here; then run the test:

    Blender --background --factory-startup --python world/people/pilot.py -- <that folder>
    node --test world/people/people.test.mjs

`standin.glb` is a plain figure in an olive flight suit and a white helmet with a dark visor,
made here from simple shapes by `standin.py` (12,980 triangles, 22 bones, two materials, the five
clips). It is this repository's own work under its licence, so it needs no other. Its walk is
worked out with each leg reaching for its foot, so a planted foot goes back at exactly 0.92 m a
second (1.25 m a second in the hall). To build it again:

    Blender --background --factory-startup --python world/people/standin.py

## A ship's own pilots

A ship may have its own one or two pilots; a guest ship has a pilot only so. They live in `cast/`
here, which `world/people/.gitignore` keeps out of git, so a public checkout has none: the
original-design ships have `pilot.glb` (or the stand-in) and the guest ships nobody. `cast/cast.json` names each ship's files by the ship's id:

    { "<ship id>": ["<first>.glb", "<second>.glb"] }

Each file meets the contract above and is built from the generator's folder as `pilot.glb` is,
by naming where it goes:

    Blender --background --factory-startup --python world/people/pilot.py -- <folder> world/people/cast/<name>.glb

A file named there that does not load is left out with a warning in the console; a ship left with
none has nobody, never the astronaut, and a page without `cast.json` reads no cast at all. Each pilot stands as
tall as its own file makes it (times the hall's measure, so a 2.2 m figure stands 3 m in the hall)
and walks at its own walk's pace. Two by one ship keep off the spots where the other stands or is
going and hold for each other as for a droid.

## Where a pilot stands

Never anywhere its figure would reach into its own ship, for any ship and any figure. A pilot once
stood inside the TARDIS's front door (2026-12-09): its places were found by five rays down within
0.3 m, a figure reaches 0.4 to 1.8 m from its upright axis, and a pilot made in the frame its ship
was berthed took the whole footprint for clear floor and kept it so.

**The ship's solid** (solid.js) is a map of its own for each ship with a pilot out: the floor round
the hull in squares of 0.1 m, each holding which slabs of 0.25 m over it, from the floor up, any
part of the hull reaches into (the last is everything over 3.75 m). It is made from the hull's own
triangles in the hull's own frame, each part's matrix composed up to the hull from the parts'
own, so it never leans on a world matrix last worked out for a frame, nor on the hull being shown:
cabin.js hides the whole hull while the owner sits inside it. A part hidden below the hull is left
out until it is shown, as are light (a glow, a flame) and skinned figures, and hull within 3 cm of
the floor (the plate a ship stands on) is no obstacle. Each triangle is cut into the squares it
crosses, so every square it touches is marked with the slabs it spans there, and none it misses.
The pilots look at it twice a second against the pose of every part relative to the hull, its
being shown and the floor's height in the hull's frame: a part that has moved, appeared or been
shown is drawn in where it is now, and nothing is rubbed out, so a ramp that came down stays
blocked. A ship's solid is made 3,000 triangles a frame, one ship at a time, so a hall of pilots coming out
at once holds up no frame (Cost, below).

**The figure's room** (figure.js `workOnFigure`) is worked out clip by clip from the figure's own
posed skin: up to 800 of its vertices, posed every twentieth of a second through each clip, each
read as the level line from the figure's upright axis out to it. Per slab, and per bearing round
the axis in 3-degree steps, it keeps how far any such line reaches: so how far a clip reaches by
height at any heading, and where it reaches at one. It is worked out eight poses a frame: standing
easy, walking and idling for every figure out before any figure's other clips, so the last pilot
to come out waits behind nobody's habits; and kept on the figure for every copy of it.

**Its room is kept between visits** (reach.js): a finished room depends only on the figure's file,
the scale and this code, so the page keeps each one in the browser's IndexedDB, in the database
`herdr-world-reach`, under its figure's key (`REACH_VERSION`, three's revision, the SHA-256 of
the figure file's bytes, or a plain hash of them where the page has no `crypto.subtle`, and the
constants a room is worked out with), its scale and its clip's name. Reading a figure asks for its
kept rooms and waits for them 300 ms at the most: a missing, slow or failing database is nothing
kept, and an answer that comes later fills only the rooms not finished by then. A kept room is
used only when its arrays have the right lengths and hold finite values not under nought, each
slab's reach is the most of its sectors and its most the most of its reach, and the figure, posed
once in the middle of each kept clip, lies within it to 0.1 mm; one that fails throws away every
kept room of its figure (deleted, worked out afresh, said once in the console). To throw them all
away, raise `REACH_VERSION` in figure.js (rooms of an older version are deleted when the database
is opened; `reach.test.mjs` pins the committed figures' rooms to it by checksum, and fails when
they change without it), or delete the database `herdr-world-reach` in the browser's storage.

**Its places** (`spotsOf`) are inside its ship's painted box (bowl.js `paintedOf`, the box
deck.js draws: the hull's footprint and 1.2 m more, 1.45 m for the TARDIS, whose walls fill its footprint), `LINE` (0.65 m) in from the line: a ring round
the footprint half a metre out, or, where the figure does not fit there or its walk does not fit
along the ring there (both ways, as on a tight way), the same place moved out to the line less
`LINE`, and places under the footprint, within 3 m of its edge. A place is one
only where nothing of the hull, at any height, stands within 0.3 m of it, and the figure standing
easy (its `ease`, or its `idle` when it has none) fits at every heading, its reach in each slab
plus 0.08 m clear of every square the hull marks in that slab (`clearanceOf`). A pilot has no
places, and is not shown, until its ship is listed, its solid made and its figure's room for
standing easy worked out: nothing is taken for clear. Its places, and every answer about a place,
are worked out again whenever the berth, the floor, the hull itself, its solid or where the hull
stands changes: the answers at once, the places a share a frame beside the pilots (`spotsJob`,
Cost), and the old places are never used again. Meanwhile a pilot already out whose own place
still fits stands on there, shown, with no walk and no decision, each clip it plays fitted to the
new answers; one whose place no longer fits is not shown till its places are made, then goes to
the nearest that does, walking when the way there is known clear, else put there. A pilot walking
when they change stops where it is. Shown again, or put at a place, a pilot starts its clip there
at once: a clip it played elsewhere, faded out over the new place, once put its skin 2 cm into the
TARDIS in the first frame its pilot was shown (2026-12-09).

**Its ways** (`clearWay`, `wayOf`) are clear when every quarter metre is a place as above and its
walk fits at the middle of every eighth of a metre, along the way and 0.3 radians either side, its
stride's reach by bearing clear of the hull's squares. A way that fits so only 0.1 radians either
side (two of the room's 3-degree bearings) is a tight way: the pilot turns on the spot, in whatever
standing clip fits there, until it faces along it within 0.08 radians, and only then steps off,
along the line found clear.

**Its clips** are each played only where they fit. One that loops while it stands (its idles,
looks and work) fits by its reach at every heading where it stands, or, while the pilot is turned
to where it turns to (within 0.15 radians), by its reach along each bearing at its heading, 0.15
either side. The moment a pilot playing such a clip is no longer so turned (the owner comes, its
ship calls, it sets off) it goes to standing easy, and neither turns nor steps until the clip has
faded out, 0.4 seconds. When the clip picked does not fit, it plays another of that kind that
does, and with none, it stands easy. A one-shot (a salute, a greeting, a habit) starts only once
the pilot is turned to within 0.15 radians of where it turns to, standing easy till then, and only
when it fits at its heading, 0.15 either side, by its reach along each bearing; else another of its
kind that fits (the salute for the greeting and the other way round), and with none, a greeting is
stood through easy, turned to the owner, and a habit is let go until another falls due. One that
has come to not fit (the pilot turned on with the owner past that, or a part of its ship moved) is
let go, back to standing easy. Every answer is only ever too strict: a square counts from its
nearest point and over every bearing it spans.

**Crossing from one clip to another** mixes them, and a mixed pose is neither clip's: by the
TARDIS the Doctor, its walk fading out where its walk and its idle each fitted, half one and half
the other put a foot 3.5 cm into the hull (2026-12-12, 21 times in 6,000 s of a node scan on main,
up to 6.9 cm; once in the page). So a pilot crosses with a fade only from one clip played alone,
and only where the fade's own poses fit: figure.js `fadeRoomOf` poses the figure as three mixes
the two over the fade (the one clip's weight going down as the other's comes up, each clip going on
at its rate), every twentieth of a second, into a room as a clip's poses are, and the clearance's
`fades` fits that room at the pilot's place and heading. While a fade plays the pilot neither
turns nor steps (it may still drift 1 cm, stopping); setting off, its walk fades in where it stands
before its first step, as it fades out where it stops. Where the fade does not fit, or another fade
is still playing, it goes to the new clip at once, whose own room fits there.

**Where it works and idles.** A pilot works at the first of its places, in their order (the middle
of the nose first), where one of its idles, looks or work clips fits, by either rule above, and at
the first of all only where none fits anywhere. That is found beside the pilots, a fit at a time
(below), once its places are made: till then a pilot not yet out is not put out, and one out with
work or a call stands where it is and decides again a second later. Strolling, it tries places
where one fits before the others, and, when twelve tries anywhere find no way, its twelve nearest places past 1.2 m,
nearest first: by a big hull most ways across it are shut, and the Falcon's second pilot, put out
where short ways were open, found none in its tries anywhere and never walked (2026-12-09). It
strolls only to a place it has a way on from: a way is not always clear back, the walk reaching
further ahead than behind, and the TARDIS's pilot once walked into such a place and stood there
for good. A pilot whose place no longer fits (its berth laid out again) and has only strolling to
do is put at the nearest of its twelve nearest places it can set off on a stroll from, else the nearest. So it is not parked where it can do nothing but stand easy. A pilot with nothing to do
but stroll is put out, the first time, at the first of its places (where it works first) from which
it can set off on a stroll (`strollOut`): a way, clear or tight, to one of its twelve nearest other
places more than 1.2 m off that itself has a way on, which is what a stroll asks of where it goes;
once its walk is worked out; with none such among its first thirty places, where it works. A way
to a place with no way on is no start: the stand-in by the TARDIS was put where its two ways led
only to such places and never walked, and the pilot of slave1, its figure's rooms all kept from an
earlier visit, was put at another place than when they came a few poses a frame (where it works
was found otherwise, all its loops known) and stood there for good (2026-12-12). A pilot already
out is never moved for this, and one moved on anyway is put by the same rule.

**Ways are worked out beside the pilots, never by them.** No decision fits a way: a pilot uses only
the ways already worked out, and a place whose ways are not yet known is not one it goes to this
time (it stands on and looks again, as when it has no room). The ways are worked out twelve units
a frame over all pilots (a quarter metre stood on costs four, an eighth of a metre walked one), in a
steady order: first the pilots not yet out, the ways from their first places; then the others in
turn, a way each, the turn going round them (taken in a fixed order, the first pilots, always with
more to ask, kept the last ten from walking in five minutes): working or called, the way to where
it works; strolling, the ways from where it stands to
its twelve nearest places past 1.2 m, nearest first, and from each it can reach, the ways on.
Whether a clip fits at a place is worked out the same way, three fits a frame: first where each
pilot works, the pilots not yet out before the others, then the places nearest each strolling
pilot. A pilot just stopped turns only once its walk has faded out: its
stride was fitted along the way, not turned (the TARDIS's pilot, turning as it arrived, once put a
foot 5 cm into the plinth).

With all 32 ships out, the TARDIS keeps 19 places and every other ship over 150. At the TARDIS
(2026-12-09) the astronaut has 1 clear way and 52 tight ones among its 19 places, the ship's own
pilot 1 and 45: its stride, swung 0.3 radians either side, reaches the plinth from nearly every one.
The place where it works, before the nose, has neither, so a pilot with only strolling to do is
put out at another, and walks. There the ship's own pilot plays its look and its second idle,
each at its heading, and the astronaut its look and its second and third idles at every heading.
The test holds every ship of the stable to three places or more, builds every ship for real and
measures, apart from the map and the rooms, with level lines from the figure's axis to its posed
vertices against the hull's own triangles, that no clip it allows at the places nearest the hull,
at every heading or at a heading alone, nor its walk along their ways, tight ones too, puts skin
inside the ship; with the cast in this checkout, each ship's own figures as well.

## Meeting a pilot

A pilot notices the owner within 12 m on its floor (let go at 15 m): it stops, turns to them at
once (after a loop that fitted only at its heading has faded, 0.4 seconds), plays `greet` (or `salute` when its figure has none) once after a delay of its own, 0.2 to
1.4 seconds, and once turned to them, a second pilot of the same ship at least 0.5 seconds after
the first, then `ease`, turned to them, and takes up what it was doing when they go; where the
greeting does not fit beside its ship (above), it stands easy through it. One whose ship needs the owner
calls them, standing easy between, with a gap of its own between calls, 8 to 14 seconds: each call
the salute, or, when its figure has its own `greet`, the salute and the greet by turns, never the
same twice running; between calls, a habit now and then (below). It is faced by the dot
from as far as a ship is (110 m: `aimed`, struck as an upright cylinder 0.4 m round its feet and
as tall as its figure, or the dot within 2.5 degrees of it when that strikes nothing plainer:
`takesAim`), and hud.js opens its ship's session on F, a click or N (`pilotOpens`: the
first pilot the ship's lead session, a second the one after it); `attend` keeps it turned to the
owner and idle while that window is open.

## No two alike

Every pilot has its own steady random stream, seeded from its key (pilots.js `streamOf`: the
berth's key, `#2` after it for a ship's second pilot), so two pilots never share their timings and
the same pilot does the same on every load. It plays its standing clips (`idle`, `look`, `work`,
`ease` and their kin) at a rate of its own, 0.9 to 1.1 of normal, and starts each at a point of
its length drawn from its stream; the walk keeps its rate from the pilot's speed. It picks among its
figure's idles and looks as above, and while it idles or works, or stands easy between calls when
its ship needs the owner, a figure with habits plays one now and then (first after 6 to 20 seconds
of idling, working or waiting, then again after another 6 to 20), back to what it was doing after;
never while the owner is greeted or attended, never in a call, and none in the second before a call
falls due (one playing then is let go, back to `ease`), nor started with under two seconds before
that. A pilot with no spot it can walk to picks its idle again each time it idles on where it
stands, and one time in three looks the ship over instead (6 to 10 seconds), then tries for a spot
again. At its work place, a working pilot plays one of
its figure's looks, idles and `work` clips (whichever it has) for a turn of its own length, 6 to 12
seconds, then another, never the one of the turn before when there are two or more; it keeps its
place and keeps facing the ship. A figure with none of the more clips varies by its rate, its starts,
its delays and its working turns between `idle` and `look`.

## A heavy figure

A figure over `HEAVY` (40,000) triangles, as a ship's own figure from a scan can be, is drawn in the
owner's view alone: on layer `PEOPLE` (6), which the owner's camera sees and the curved glass's
probes (layers 0 and 2) do not, and marked `userData.viewOnly`, which transmission.js leaves out of
the picture three draws for a glass hull. Measured at ultra with a 142,000-triangle two-map figure
(the astronaut cut finer): it put about 1,000,000 triangles a frame on the GPU before and puts
about 140,000 now, one draw of each of its meshes, so it costs about what it would cost seen once.
Its mesh is not thinned in the page or the build: a thinned scan tears its many small UV patches.

## Cost

Each pilot is a copy of the read figure that shares its geometry, materials and clips and owns
only its bones and an animation mixer. Pilots cast no shadow (the deck's shadows are drawn only
when a bay changes, so whatever moves carries a dark disc instead, as the droids do), and the
curved glass shows them as it shows the droids: drawn by themselves in its pass, never gathered,
never cut finer (gather.js and mirror.js leave skinned meshes so). They come and go with the
crew's graphics setting: out at medium, high and ultra, not at low; `?pilots=0` leaves them out
to compare.

Keeping them off their ships costs, measured in the page with 29 pilots out by 26 ships
(2026-12-09, three runs): each ship's solid 5 to 85 ms in all, then made 4 ms a frame over 2 to 15
frames; each figure's room 0.2 to 0.65 s of work, then about 3 ms a frame while there is any; each look
at whether a ship's parts have moved 0.2 to 0.4 ms on average, twice a second a ship; a pilot's
places worked out again in one frame 35 to 130 ms at the most, and a way asked once for each place
it starts from, 0.6 to 1.1 ms on average. While the page loads, single frames of that work ran to 38 ms (a
share of a solid) and 76 ms (a figure's poses), the page busy with everything else it loads.
Both shares are now counted in work, 3,000 triangles and eight poses a frame, not in time: counted
in time, what a pilot knew after so many frames, and so where it was first put, hung on how fast
the machine was, and the tests failed now and then under load (2026-12-09). The ways were no
better: asked for when a pilot decided, up to twelve fitted at once, a frame ran to 130 ms (p95 23 ms,
28 pilots, 2026-12-09); worked out beside the pilots, the pilots' whole tick takes, with every
session idle and 30 pilots out after 70 s, 2.1 ms (median), 4 ms (p95) and 10 ms at the most
(2,184 frames, load 3.5). The places were no better either: made in the frame a berth, its ship
or its solid changed, a frame spent up to 45 ms on them with ships berthed late and the hall laid
out again (`w-rebuild`, 2026-12-09). They are now made 60 candidates a frame over all pilots
(`PLACES`, `spotsJob`), the pilots not yet out first, and where a pilot works is found after,
within the three fits a frame: in the same run no frame spent over 4.7 ms on places, and the
pilots' whole tick stayed under 9.2 ms through both layouts (load 6 to 7). Put out, a pilot comes
5 to 15 frames later than when its places were made at once (the 32 ships of the tests' hall, the
last out at frame 485 against 471); at 40 a frame the places fall behind the solids and the last
comes 87 frames later. `report().costs` gives them (`spotsMost` the most a frame spent on places,
`spotsAsked` the most candidates a frame asked, `wayUnits` the most units of ways a frame worked out); `resetCosts()` starts them over.
Each of these budgets (eight poses, 3,000 triangles, 60 candidates, twelve units of ways, three clip
fits) is a tick's at 60 ticks a second (`PACE`); a slower tick does as many ticks' worth as its
length stands for, up to four (`CATCH_UP`), so the work a second stays what it was set for when the
page ticks 30 times a second or fewer.

## The crew aboard a ship

`cast/aboard.json` (git-ignored with the rest of `cast/`) names, by ship id, the figures that live inside that ship: `{ "planetexpress": ["bender.glb", "amy.glb", "farnsworth.glb", "hermes.glb", "zoidberg.glb"] }`. A checkout without it, or a file that does not load, has nobody aboard and throws nothing. `aboard.js` puts them in the ship's room when the owner boards (`cabin.js`), moves them each frame while the owner is aboard and takes them away when the owner leaves.

- Each figure has a home room by its file name (`HOME` in `aboard.js`). Where its home has no spot it can stand in clear (the Planet Express ship's game room and passage are too small and too full of doorways), it lives in the room through a doorway from it with the most floor. A file not named there gets the emptiest room: every room has somebody before any has two, and after that the most floor to each decides.
- A ship's doors are mostly shut until the owner comes up to them. Each room keeps its own floor for the figures all the same, and nobody goes through a door while it is shut. A door is a block of the plan with `low` at `Infinity` (open) or `-Infinity` (shut); while a figure is in an open one the block has `held` true, and the ship should not shut it.
- A plan may give a figure a station by its file name: `stations: { "amy.glb": { room: 'corridor', at: [x, z], facing, wander: 0.5 } }`, with the zone, the place, the facing as a spawn has it, and how many metres it may stray (0 or none: it stays put). Figures with stations may stand 0.6 m apart, so a group can hold together; the others keep 1.1 m off every station. One that cannot stand at its station is said in the console and given a room.
- The room is at true size, so a figure stands at its file's own height and walks at its walk clip's measured pace (`gait`), the clip played faster or slower with its speed.
- A spot is taken only where a ring of 0.3 m round the feet is all floor the plan lets feet stand on (the plan's floors already stop short of the drawn walls); greeting and habits, which put the arms out, are played only at spots where the ring of 0.45 m (the hall's saluting elbow at true size) is clear. No spot is in a doorway's way, by where the owner arrives in a room, by an anchor, or by a control.
- Ways are found over a 0.1 m grid of the deck's floor clear by 0.15 m round the feet, and pulled straight wherever every 5 cm of the line is clear. Only the deck's largest joined stretch is used, so no one stands where it cannot walk to the rest.
- Figures keep 1.1 m between their spots and goals, one walks through a doorway at a time, a walker holds while the owner or another figure is close ahead and turns back after 5 s, and the crew are no obstacle to the owner's feet.
