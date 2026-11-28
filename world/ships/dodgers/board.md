# Duck Dodgers' ship -- reference board

Source: the TV series Duck Dodgers (2003-2005). Episode keys used below (each file is a double episode
unless noted):

| key    | file (in its season folder)                                                   |
|--------|-------------------------------------------------------------------------------|
| s01e01 | Duck.Dodgers.S01E01-E02.Duck.Deception.&.The.Spy.Who.Didn't.Love.Me     |
| s01e14 | Duck.Dodgers.S01E14-E15.The.Wrath.of.Canasta.&.They.Stole.Dodgers'.Brain |
| s01e22 | Duck.Dodgers.S01E22-E23.Enemy.Yours.&.Duck.Departure                     |
| s02e21 | Duck.Dodgers.S02E21.Of.Course.You.Know.This.Means.War.and.Peace.Part.1 (single) |
| s02e22 | Duck.Dodgers.S02E22.Of.Course.You.Know.This.Means.War.and.Peace.Part.2 (single) |
| s03e01 | Duck.Dodgers.S03E01.Till.Doom.Do.Us.Part (single)                       |

Also sheeted and scanned, no frame kept: s01e09 (I'm Going to Get You Fat Sucka / Detained Duck),
s01e13 (Shiver Me Dodgers). Contact sheets for all eight are in `tv/<key>/sheet-NNN.jpg`.
`tv/<key>/times.tsv` holds the keyframe times. `strip/` holds dense small-frame strips round the
hull shots. `cand/` holds the 70-odd candidates, and `cand/times.tsv` the time each one was pulled at.

Round 2: the owner set aside frames 04 (the laser-beam shot) and 16 (the bridge overhead, shot through blurred foreground silhouettes). Both are replaced in place under the same numbers (old files kept as `cand/old04-fire-rear.jpg`, `cand/old16-bridge-top2.jpg`), and 45 and 46 are added from the same strips. The beams still show in 10.

The frames are 1600 px wide, in `frames/`. `board.jpg` is a labelled montage of all 46, and
`frames/index.tsv` lists number, file, episode and time in seconds. The time below is the exact time
each frame was pulled at: a sheet keyframe time plus 0.2 s, or a strip time. Each frame was read after
it was pulled.

The 2003-series ship is a silver-grey Protectorate cruiser with teal trim, a swept dorsal fin,
two pylon-mounted nacelles and a retractable belly turret. Use the frames for appearance and
[plans/plans.md](../../../../../refs/dodgers/plans/plans.md) for the layout evidence. The footage establishes the bridge rear
arch into a short teal passage. The other rooms' joins and their common deck height come from the
walkable ship. The generated fill-ins cover unshown views and details, with priority given to the
source frames. See [generated/concepts.md](../../../../../refs/dodgers/generated/concepts.md).

The live model has a beaming route from the starboard deck pad to the transporter room, then a
walk to the bridge. Its exterior pad, landing legs and cross-passage connections fill gaps in
the footage. The visible rooms are the bridge, passage, transporter, briefing room, energy core,
Port Bay passage and cargo vestibule with a crate bay seen through glass.

Reference selection keeps the same hero craft or onboard space, a plainly visible target and an
angle that can be matched. The two original rejected shots remain in `cand/` for provenance.
Use the revised 04 and 16 in `frames/`; 45 and 46 clarify the aft flank and the bow.
Both flanks appear. The frames leave nautical handedness open. The model uses red on port and
green on starboard.

## Frames

### Hull, outside

| #  | file | source, time | what it shows | informs |
|----|------|--------------|---------------|---------|
| 01 | frames/01-side-long.jpg | s01e01 00:00:56.0 (cold open) | Long flank close up, the nose running off to the right: a pale silver-grey body under a teal band along the top. The broad teal field wraps a pointed silver inset with three dark oval ports. A long black slot low on the flank holds a grey cylinder, probably a gun or tube. Beside it are a small square outlined panel, two staggered rows of three cream round portholes and one green light. Low at the rear is a teal panel with two big round cream lamps, and a small teal oval flush near the nose. Dark blue ink outlines throughout. | hull |
| 02 | frames/02-low-side.jpg | s02e21 00:20:14.0 | The whole ship in near-true profile, low over a junkyard conveyor, nose left. A long cigar with a rounded-pointed nose. A thin teal stripe runs the full length of the top, stepping up into a raised dorsal canopy. Midships is the black slot with its tube, and below it the teal panel with two round lamps. Round lit ports sit near the nose. A big swept tail fin rises from the rear top, grey with teal stripes, raked back past the tail. A nacelle hugs the rear flank, with a white body, purple-blue square windows and a teal ring. Length is about 6 to 1. | hull |
| 03 | frames/03-low-side-burn.jpg | s02e21 00:20:18.0 | Four seconds later, rear three-quarter from the flank: the nacelle lit, a yellow glow at its front ring and a violet-white plasma flame streaming from its tail. The tail fin is above, and the lamp panel and lit ports are along the flank. | hull, flight |
| 04 | frames/04-above-front.jpg | s02e21 00:06:03.2 | The whole ship large in frame from forward and below, nose to the upper left, in near-daylight blue space (replaces the old 04, a small ship with laser beams, set aside because the beams filled the frame). A long pale silver-grey cigar with a pointed teal cone nose cap behind a teal collar band, a small oval teal window and a red light near the nose, six small cream ports, then on the belly a stepped run of teal panels (one near the bow, a stepped larger one at midships) and a wide teal band with two big round cream lamps and three small lamps. A pale teal swept pylon plank at the rear carries a nacelle each side, each with an orange-yellow lit front bowl and a violet exhaust; the dark tail fin with teal root spikes sits between them. | hull |
| 05 | frames/05-two-ships.jpg | s01e22 00:13:48.6 | Space, three-quarter from below the flank and behind (the yellow-and-black saucer at left is the Martian ship): the cigar body with teal trim, the tall swept tail fin, and two nacelles low on the flanks, each with a white-violet exhaust. | hull |
| 06 | frames/06-nacelle.jpg | s01e22 00:13:40.0 | Close from below and behind: the rear of the body, with its teal-striped dorsal and the canopy's three lit oval windows (upper left). A long flat teal pylon runs out to a nacelle: a white drum with pale teal panels, a green light on its face, and a violet-white glow at its mouth. | hull |
| 07 | frames/07-nacelle-rear.jpg | s01e22 00:13:55.0 | The forward bowl of a nacelle: a white drum with two blue-purple square windows, a pink rim round a big glowing yellow-orange nozzle, and a pale teal pylon. At upper left are the tail fin's root with its teal stripes and small spikes, and the canopy's lit windows. | hull |
| 08 | frames/08-ship-over.jpg | s02e21 00:19:41.8 | Junkyard by night: the ship seen from below, held by a crane's claw. The underside is pale grey with teal panels, the tail fin is above, a nacelle hangs below the body, and the nose points down-left. | hull |
| 09 | frames/09-turret-under.jpg | s02e22 00:17:36.7 | The belly close up: pale grey panels with blue ink seams and small rivet dots. Out of a square dark hatch hangs a teal stalk with a collar, holding a white ball turret with a teal nose cap and twin teal-and-white barrels. | hull |
| 10 | frames/10-hull-turret.jpg | s01e01 00:01:25.0 | The same ball turret firing twin cyan beams, seen under the curve of the grey hull. It hangs from the square hatch on a forked mount. | hull |
| 11 | frames/11-hull-fin.jpg | s01e01 00:03:43.9 | Close: a flat steel-blue swept fin standing off the white hull, drawn in two tones with one ink seam. It looks like one of the small fins or pylons seen from below; which part is not clear from the frame. | hull |
| 12 | frames/12-beam.jpg | s02e21 00:20:50.0 | Junkyard: the ship facing right, drawn up a blue rippling tractor beam (the junkyard's beam device, sheet 00:20:42) with its nacelle flame lit. Shows the profile from the other flank: the tail fin at left, the nacelle, the slot and the lamp panel. | hull, flight |
| 13 | frames/13-fleet.jpg | s02e22 00:17:57.0 | The Protectorate fleet in formation: ships of the same family, each a silver cigar with a swept dorsal fin, a dark slot and blue-white exhaust, in green, purple, blue and gold trims. The flagship's bow (big round lit ports, teal stripes) is at lower left. Supports the silhouette, and shows teal as Dodgers' trim colour. | hull |

### Bridge (the series' cockpit)

| #  | file | source, time | what it shows | informs |
|----|------|--------------|---------------|---------|
| 14 | frames/14-bridge-top.jpg | s02e22 00:09:10.8 | Wide from high at the back: a round room. The floor is pale teal, with a dark inlaid outline and a thin line running back. A curved console runs right round the front arc under the window. The captain's chair is at the centre on a dark plinth. Left of it stands a small angled green screen on an L-shaped post with a teal mushroom-cap lamp. The cadet's stand is at the console's left-centre. Pink, green and orange lights and green domes run along the console top. | cockpit |
| 15 | frames/15-bridge-top.jpg | s02e21 00:06:04.1 | Straight down from the ceiling: an oval floor with an inlaid outline. The captain's chair is at the centre facing the window arc, with one angled green screen on a post each side of it, a little forward. The console ring runs round about two-thirds of the wall. Dark ceiling members cross the frame. | cockpit |
| 16 | frames/16-bridge-over-clear.jpg | s02e22 00:16:21.2 | Replaces the old 16 (an overhead taken through dark blurred foreground silhouettes, set aside). The same high overhead three seconds on, with the foreground clear and closer: the console ring curving round the left wall in dark blue-teal, its panels packed with green round and oval screens, red and orange lamp blocks, rows of tiny dots, a grille and a lever; the pale teal speckled floor with the dark inlaid outline and the thin line running to the chair; the teal chair on a low dark plinth; one angled green screen on an L-post with a teal mushroom-cap lamp at right; the cadet's station (a tilted panel on a stool) at upper left. Two characters sit in it (read the room, not them). | cockpit |
| 17 | frames/17-bridge-wide.jpg | s01e22 00:03:18.3 | From the front, looking aft at the chair: the high-backed teal chair on its pedestal. Behind it is an arched dark doorway in the rear wall. Either side stands a tapering green column, round in section with three teal rings, narrowing downward like a cone. At the left and right edges are arched window bays with console wings (red-orange round button, small lights). | cockpit |
| 18 | frames/18-bridge-rear.jpg | s01e22 00:16:23.4 | The rear wall straight on: a tall arched doorway open to a teal passage, the two green ringed cones either side, and the floor line running from the door to the chair. The console wings sit under the side windows, a green dome at right. | cockpit |
| 19 | frames/19-bridge-door.jpg | s01e01 00:15:21.7 | The rear door shut: a tall round-topped door split down the middle, a big dark round disc across the split. The green ringed cones are at both sides, with a console end with a green dome and red lights at lower left. | cockpit |
| 20 | frames/20-bridge-rear.jpg | s02e21 00:07:48.2 | Low angle on the same shut door and the cones. The cones taper downward and end well above the floor. | cockpit |
| 21 | frames/21-bridge-chairs.jpg | s01e01 00:15:32.0 | Forward-right of the bridge: the captain's chair, empty, from the side (teal, upholstered, wide arms on a dark pedestal). A small stool and the angled screen post stand beside it. The forward console carries round green screens with crosshairs, red and orange buttons, a row of lights and a bank of small cylinders. Overhead is the window's ribbed frame, a cone at upper right. The cadet's stand panel is in the foreground. | cockpit |
| 22 | frames/22-bridge-wide.jpg | s01e14 00:17:44.6 | Beside the chair, facing forward: the chair's speckled teal back and arm (a small panel set in the arm). Ahead is the wide window, its frame slanting up to the ceiling, and the console under it with a green dome, levers and buttons. A cone is at the top right edge. | cockpit |
| 23 | frames/23-chair-window.jpg | s01e22 00:02:49.1 | From beside the chair looking forward-left: the console under the window. A large green ribbed glass dome on a dark round base with a ring of orange lights, a T-handled lever, a red button, and a row of green and red lights. Stars through the glass. | cockpit |
| 24 | frames/24-behind-chair.jpg | s01e22 00:14:24.6 | From behind the chair, the pilot's view forward: the wraparound window divided by two slanting struts. The viewscreen hangs over the middle from the ceiling on two dark arms, each with a coil spring and a round knob. The chair back's top is in the foreground. | cockpit |
| 25 | frames/25-viewscreen.jpg | s01e01 00:13:41.4 | The viewscreen showing a grey picture, from behind the console. A dark-framed screen with a cyan rim, tilted down, on two arms with knobs. Below it on the console: two orange round domes with a cross, a round dial with a needle and bar meter, green strip screens, and small red domes. | cockpit |
| 26 | frames/26-viewscreen.jpg | s02e21 00:06:15.7 | The viewscreen close: a heavy dark frame and the two hanger arms with coil springs and ball knobs. The picture is black and white with scan lines. | cockpit |
| 27 | frames/27-bridge-pilot.jpg | s01e01 00:01:50.0 | Beside the seated pilot, whose two dark upright grips have purple tips. The console under the window has round green screens, a small green-lit box screen, rows of red and orange lights, pink and red tabs, and small T-handles. The window frame's struts and the ribbed ceiling are above, a cone at top right. | cockpit |
| 28 | frames/28-console-cadet.jpg | s01e01 00:10:52.1 | The cadet's station: a stand-up console panel facing him, teal with a dark recessed angular stepped relief. Behind it is the main console: a big green ribbed dome, a joystick on a round base, a green round screen, small red and yellow lights. The window strut slants behind. | cockpit |
| 29 | frames/29-console-bank.jpg | s02e21 00:07:10.4 | The forward console bank straight on: a red button, a green strip screen, three pink lights, a big green grid screen with a pair of black joysticks behind it, and small boxes. At left are the cadet's stand panel and a teal mushroom-cap lamp on its L-post. | cockpit |
| 30 | frames/30-console.jpg | s01e22 00:15:59.0 | Console close: a green glass dome lit by a yellow starburst (a radar), magenta triangle lamps and a blue square on its base, a red domed light, a teal box with a grille, a red strip. | cockpit |
| 31 | frames/31-radar.jpg | s01e01 00:03:19.2 | Insert shot of a console screen: a glowing green rectangular screen with a radar sweep and circuit lines, a pink triangle lamp above it, rows of pink and magenta lights on the bezels each side. | cockpit |
| 32 | frames/32-console-domes.jpg | s03e01 00:07:10.9 | The forward console under the window: two green ribbed domes on bases with red lights, a T-handled lever, black knobs, purple and green lights. The window frame arches overhead. | cockpit |
| 33 | frames/33-bridge-log.jpg | s03e01 00:02:27.7 | The captain's chair from the side, close: a high teal back with a speckled upholstered panel and a wide armrest block. Behind it is the console with a green strip screen and small lights. | cockpit |

### Other rooms

| #  | file | source, time | what it shows | informs |
|----|------|--------------|---------------|---------|
| 34 | frames/34-room-arches.jpg | s01e01 00:14:08.9 | A green round room with deep arched recesses all round its wall, a double door with a curved relief at left, small grilles low on the wall, and a lectern in front. | new |
| 35 | frames/35-room-arches.jpg | s02e22 00:05:02.4 | The same green room: arched recesses lined with horizontal slats, the double door with its relief, a grille above it, and the lectern (a slanted top on a column). | new |
| 36 | frames/36-transporter.jpg | s01e01 00:13:58.8 | A transporter room, green-lit: a tall glass bell over a round lit pad on a stepped plinth, a lamp hanging inside its top. Either side stands a glass capsule column of round and oval bulbs with lit beads, pipes overhead, two levers hanging from the ceiling, and small posts round the floor. | new |
| 37 | frames/37-core.jpg | s01e01 00:01:37.0 | The energy core: a glowing yellow-green crystal capsule held between two dark green column ends, in a green wash of light, with circuit lines on the wall behind. | new |
| 38 | frames/38-port.jpg | s01e01 00:17:23.8 | A blue passage with a sign reading "PORT BA..." (cut off by the frame) at top right, a row of arched window bays along the wall, and a slatted floor. | new |
| 39 | frames/39-cargo-hold.jpg | s02e21 00:04:33.1 | A cargo hold, yellow-lit: a riveted wall, a tall oval door with an orange frame and a riveted rim (crates of pens behind its glass), a "CARGO HOLD" sign with a red light, and pipes and fittings. Presumed aboard (the episode cuts to it from the bridge); not shown connected. | new |

### Added frames (40-46)

Added by a second board run working in the same folder, from the same candidates. Each one was
read at full size before it was added.

| #  | file | source, time | what it shows | informs |
|----|------|--------------|---------------|---------|
| 40 | frames/40-rear34-title.jpg | s01e01 00:00:59.5 (cold open, under the opening titles) | Deep space, the ship running right toward a dark planet, seen from the rear three-quarter of one flank and a little above: the whole body from bow (out of frame left) to stern. It shows the teal band along the top, the raised dorsal canopy with lit windows, the long flank slot, the lamp panel, the swept tail fin, and the near nacelle with a lit yellow-orange glow and purple-blue windows. Three Martian ships ahead. This is the only frame that shows the whole upper line and the fin together from above the flank. | hull |
| 41 | frames/41-chair-front.jpg | s01e22 00:14:03.2 | The captain's chair straight on from the window, occupied, close: the high square back with its speckled panel, both block armrests. Behind are the two green cones with their teal rings, the rear arch between them, and the console wings with green domes and pink lights at left and right. Fixes the chair's width against the cones. | cockpit |
| 42 | frames/42-bridge-fore.jpg | s02e22 00:18:21.3 | From the console's right end looking forward-left past the chair: the empty chair's teal back at left, the forward console's front with a row of magenta round buttons in the foreground, and above it the window's ribbed frame, a ceiling panel lit pale cyan, and a viewscreen arm with its coil spring. | cockpit |
| 43 | frames/43-bridge-window.jpg | s01e01 00:11:03.6 | From the chair's right looking forward: the window frame curving overhead (dark ribs, a lit cyan ceiling panel at top), a slanted strut, and the forward console with the cadet's stand and stool at left of centre, a green dome and lever banks along it. The chair's speckled back at right edge. | cockpit |
| 44 | frames/44-console2.jpg | s01e01 00:13:29.7 | The cadet at his stand (its stepped-relief panel facing him), and behind him the console's top: a big green ribbed dome with a ring of red lights, a green strip screen on a raised box, rectangular red lamps, rows of red and green dot lights, two small T-handle posts at right. A window strut slants up at left. | cockpit |
| 45 | frames/45-flank-close.jpg | s02e22 00:16:18.2 | Close on the rear half of one flank in daylight blue space: the white-silver body with a teal band along the top, the raised teal dorsal canopy (pale slatted windscreen panel at its front, three round lit windows behind), the grey tail fin with a teal trailing strip carrying three slender swept spikes and a teal pod with two lights along its leading edge, a small pale-teal swept strake below the fin, the long black flank slot holding a grey pipe on brackets, and a teal panel with two big round lamps and three small ones. A long flat pale-teal pylon runs to the nacelle: a white drum with purple-blue square windows, a teal side panel with round ports, and a bright yellow-orange glowing bowl. | hull |
| 46 | frames/46-run-side.jpg | s02e22 00:09:10.2 | The whole ship in profile at speed, nose right, streak lines in the blue: the teal conical nose cap with a bolted collar, a teal band rising from the nose over the top to the canopy, 6 cream ports in two rows of three plus 1 green light, the small teal oval near the nose, a red beacon above the canopy, the grey tail fin, the black flank slot with its pipe, and one nacelle on its pylon with an orange glowing bowl and a violet exhaust behind. The only frame that shows the burn at cruise speed. | hull, flight |

## FEATURES (read from the frames)

### Hull

- Body: one long cigar, pale silver-grey with blue-black ink outlines, about 6:1 length to depth (02).
  The nose in profile looks like a soft point (02) but ends in a pointed teal cone cap (04, 46). The tail narrows to a rounded end with no big nozzle of its
  own that any frame shows (02, 05). The pale grey belly has inked panel seams and rivet dots (09, 10).
- Teal trim: a thin teal stripe along the whole top line (02). A wider teal band runs high on the flank
  (01). A raised dorsal canopy or ridge forward of midships is teal-trimmed, with three small dark ovals in 01. The separate aft housing carries three lit side ovals in 06 and 07. Teal patches recur along the keel (04, 08).
- Flank, per side (01, 02, 12): 1 long black slot low midships holding a grey cylinder; 1 small outlined access panel forward of the slot, with two pin lights below the lip; 6 round cream portholes in two staggered rows of three, plus 1 red or green navigation
  light; 1 teal panel low and aft with 2 large round cream lamps; 1 small teal oval near the nose.
- Tail fin: 1, dorsal, at the rear: large, swept and raked back past the tail. Grey with teal stripes
  near its root and small spikes along its root (02, 05, 07).
- Small fins: 1 flat steel-blue swept fin is seen close (11). Its place on the hull is unverified.
- Engines: 2 nacelles, one each side at the rear, each on a long flat teal pylon (04, 05, 06). Each is a
  white drum with pale teal panels, two clearly visible blue-purple squares in 07, with additional partial squares in 45, a green light on its face (06), a
  teal ring, and a pink rim round a big glowing yellow-orange nozzle (07). Exhaust is violet-white plasma
  (03, 05). 04 shows the glow orange.
- Weapons: 1 ball turret under the belly. It hangs on a teal stalk with a collar from a square dark
  hatch: a white sphere, a teal nose cap, twin teal-and-white barrels (09, 10). Beams are thin and cyan,
  in pairs (10). (The set-aside old 04 showed them leaving the forward underside.)
- Lights: lit portholes cream; the canopy windows lit pale yellow; 1 red or green nav light per flank (01, 04), a red roof beacon (46) and 1 green indicator per nacelle (06).
- Colours: silver-grey body, teal trim (from turquoise to deep teal), cream lamps and ports, steel-blue
  fin panels, white nacelles with a pink rim and a purple-blue window. Red appears on one flank navigation lamp and on the dorsal beacon.
  Sampled from the frames (10 px averages, so shading shifts them): lit hull #E0E0DE (11), cream
  porthole #BECDA7 (01), flank green light #17761E (01), nacelle window #5C53D4 (07), pylon pale teal
  #78B3B6 (07); on the bridge, lime dome #67D554 and console blue #204D76 (32), space through the
  window #24569B (32).
- Whole upper line from above the flank: bow, teal band, canopy, fin and near nacelle in one view (40).
- Legs and landed stance: never shown. It is seen only in space, over the junkyard, or held by a
  crane (08, 12). No frame shows a landing gear or a pad.
- Way aboard: no frame shows a hatch, ramp or door into the ship from outside. Inside, the bridge's only
  door is the arched rear door (17-20). The live build's starboard pad beams to the transporter room (36). The exterior pad and beam transition fill a footage gap.

### Bridge layout (14-33, 41-44)

- Plan: a round to oval room (14, 15, 16). The front arc, about two-thirds of the wall, is one curved
  console under a wraparound window. The window rises into a ceiling of dark ribbed panels and is split
  by slanting struts, two in the middle span (24). At the left and right are arched window bays with
  console wings (17, 18).
- Centre: the captain's chair on a dark plinth, facing the window (14, 15, 17). The chair is teal,
  high-backed, with a speckled upholstered back panel and wide block armrests, each with a small
  inset panel (22, 33).
- Either side of the chair and a little forward: 1 small angled green screen on an L-shaped post, 2 in
  all (15, 16). At least one carries a teal mushroom-cap lamp on a second post (14, 29).
- The cadet's station: forward-left, at the console's left-centre. A stand-up panel faces him, teal with
  a recessed angular stepped relief, with a small stool (28, 29, 21). It is left of the chair as one faces
  forward (frames from the chair: 22, 28).
- Floor: pale teal, speckled, with a dark inlaid outline and a thin line running from the rear door to
  the chair (14, 15, 18).
- Rear wall: 1 tall round-topped door, split down the middle, with a big round disc across the split, darker in 19 and lighter under the blue light in 20. It opens onto a teal passage (18). Either side stands a tall green column, round, tapering
  downward like a cone, with 3 teal rings (17-20).
- Viewscreen: 1, hung over the centre of the window on 2 dark arms from the ceiling, each with a coil
  spring and a ball knob. A dark heavy frame with a cyan rim, tilted down; the picture is black and white
  with scan lines (24, 25, 26).
- Console props: green ribbed glass domes on dark round bases with rings of red or orange lights,
  2 or more along the front (23, 28, 32). One dome lit by a yellow starburst sits forward-left (30). There
  are 2 orange round domes with a cross under the viewscreen (25), a round dial with a needle and bar
  meter (25), round green crosshair screens (21, 27), green strip and grid screens (29), a radar screen with
  a sweep (31), a pair of black joysticks (29), T-handled levers (23, 32), red buttons, rows of red, pink,
  green and orange lights, and magenta triangle lamps (30, 31).
- Palette: teal and blue-green walls and consoles, deep blue shadow, green-lit glass, pink, red and
  orange accents; stars through the glass.

### Other rooms (34-39)

- Briefing room: green, round, with deep arched recesses lined in slats all round, a double door with a
  curved relief, grilles, and a lectern (34, 35).
- Transporter room: a glass bell over a lit round pad on a stepped plinth, a glass capsule column of
  bulbs at each side, and 2 hanging levers (36).
- Energy core: a glowing yellow-green crystal capsule between two dark green column ends (37).
- Port bay passage: blue, with a row of arched window bays and a "PORT BA..." sign (38).
- Cargo hold: a riveted yellow wall, a tall oval door with an orange frame, a "CARGO HOLD" sign (39).
- Connections: none of these rooms is shown joined to another or to the bridge. Only the bridge's rear
  door is shown opening onto a passage aft (18). Where they lie relative to each other is not in the
  frames.

### Round 2 additions (read from frames 04, 45, 46)

- Nose: a pointed teal cone cap behind a teal collar band with bolt dots (04, 46), not a soft point. A teal band rises from the nose up and back over the top to the dorsal canopy (46). One small teal oval window sits on the flank near the nose (04, 46) and a small red light above it (04).
- Canopy: a deep teal raised housing with a pale grey-teal top; a pale slatted windscreen panel faces forward and 3 round cream windows sit behind it, lit in 45 (45, 46).
- Tail fin: 1 grey swept fin, tip raked back; its trailing strip is teal with 3 slender swept spikes on it; a teal pod with 2 lights lies along its leading edge (45, 46). A small pale-teal swept strake sits low under the fin root (45).
- Flank slot: black, holding a grey pipe on brackets (45, 46). Below and aft of it a teal panel carries 2 big round cream lamps and 3 small ones (45, 04).
- Belly teal (04): a teal square panel behind the nose, a stepped larger teal panel at midships, and a wide teal band with the 2 big lamps; the rest is plain silver-grey.
- Nacelle (04, 45, 46): a white drum on a long flat pale-teal pylon plank; purple-blue square windows and a teal side panel with round ports; the front bowl glows yellow-orange and the exhaust behind is violet. A nacelle on each side (04).
- Cruise: in 46 the ship flies on streak lines in plain blue space (#24569B-like), nacelle glowing; no take-off from a pad is shown.

### Take-off and flight

- The frames show no take-off from a pad. The ship is seen leaving the junkyard's conveyor on its
  nacelle flames (03), drawn up a tractor beam (12), and cruising in space (04, 05).
- Frame 46 establishes short cyan-blue speed streaks against steady deep blue, with both nacelles
  powering the run. The junkyard ripples and bow wash in 12 come from the external tractor beam.

### Taken from outside the frames (unverified)

- The name "Protector" for the ship comes from memory; neither the frames nor the web pages found name it.
- Calling 37 the energy core comes from the s01e01 synopsis on Wikipedia ("accidentally explodes the
  ship's energy core") together with the "ENERGY CORE STATUS CRITICAL" display on the strip at 00:01:16.
- That 34-39 are aboard this ship is inferred from the episodes' cutting, not shown.
- The 1953 short (Duck Dodgers in the 24th and a Half Century) is not among the sources. The 1953 rocket is outside the 2003 series reference set.

### Pulling note

- frame.sh given an HH:MM:SS time was seen to land on a different shot than the same time in seconds
  (s01e01: 84.8 gave the turret shot of sheet 00:01:24; 00:01:24 gave a later bridge shot). Every frame
  here was pulled by seconds. The cause is not verified.

### Not this ship (rejected, kept in cand/)

- s01e22 00:01:24-00:01:50 (cand/e22-flyby, e22-hull-side, e22-under): a bulbous red-and-white ship
  with ring nacelles.
- s02e21 00:03:04 (cand/w21-hull-close): an orange-and-grey ship.
- s02e22 00:01:06, 00:02:43 (cand/w22-pod-flying, w22-pilot-pov): a white-and-teal pod and its cockpit.
- s01e09 00:01:24, 00:01:35 (cand/e09-pod-seat, e09-small-cockpit): a small craft's two-seat cockpit.
- p01-desk (an office with a "4" emblem, likely Protectorate HQ), and the s01e09 prison and the s01e14
  washroom frames: not shown to be aboard.
