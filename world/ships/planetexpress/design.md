# Planet Express Ship · second refit

The owner's first two checks are space to walk at eye level and finish at arm's length. Judge each set from its door, through its aisle and at its working position, with the camera 1.70 m above the floor. The fixed audit views come afterwards. Reference numbers below are the keys in the supplied board. The right halves of the pairs diagnose the previous build. A docked frame beside a flying reference is evidence about stance only when the gear states agree.

## Scale and continuity

I used 1.75 m for a standing adult. In 16, the pane door is roughly 1.2 times a standing figure high. Allow 2.1–2.2 m clear and a 0.44 m inset light. In 17 the ring fills roughly four fifths of a 2.5 m bulkhead. In 23 the shell back is about twice as tall as the headrest is wide. Allow an 0.85 m chair and 1.35 m to its crown. In 40 the table and both seats fill about half the panelled span. At 0.58 m per seat, 0.88 m across the board and 0.28 m for each knee gap the set occupies 2.60 m. Three bays either side of a 1.30 m opening at about 0.63 m per bay give 5.08 m. In 55 one drum is roughly 1.15 standing heights across. Allow Ø1.96 plus two 0.08 flanges, two drums and a 1.12 m gap. The boiler crown and elbows need 3.55 m. These are drawing estimates, with about 15% uncertainty from perspective.

Read the four deck diagrams, exterior blueprint and official dismantled frame with plans.md. The official cutaway is the higher-ranked image. It shows a through deck amid the ribs, a window row above and the cargo volume below. Use those two levels and the belly pod. The fan cross-section and decks 1–3 give the fore/aft sequence and the starboard pressure lock. Its three full-height decks would need more depth than the ship has. Retain the owner's route. Fold the fan middle level's mess and recreation into the window deck, where 39 needs a view through the skin. Put the high machinery at the stern in the space over the after belly, clear of cargo. Deck 3 suggests the engine aft of cargo. Their connection via stairs and passage is inferred. Put the occupied bunks starboard and the stores opposite as in the live build. No shot names the side. The main passage past the cabins, hatch landing and upper hallway make one continuous run. The closet is the working supply closet with the owner's keepsakes. The board sets aside the building kitchen. Leave the microwave set there. The fan's extra medical, laundry, vending, chute and brain areas have no accepted room frame here. Preserve the current ten areas. The generated front, underside, top and lock views help with hidden curvature and hinges. Use the drawn three panes in 13/50/51, the echoing sleeve in 17 and the powered nozzle face in 07/44 ahead of their concept equivalents.

## Builder coordinates

Use plan.js DECK.rooms, DECK.areas, DECK.doors, DECK.blocks and DECK.own.<piece>. Export AREAS and DOORWAYS from the same ownership line when replacing the corresponding geometry. The live files read LAYOUT and OWN until their walls, openings and blockers can move together. The refit is a coordinated swap of the rooms sharing changed walls. Never move a plan edge alone. The upper floor is y = 0, lower HOLD_Y = −2.85. +z goes to the nose, +x to port. Room metres × 0.75 plus [0,3.9,0] put fittings in hull metres. Hold the threshold, mounts, scale and pivot. The high shoulders and aft crown need the new skin. Check the corners at eye height against the final shape and taper upper lockers at the roof. The widening is shared with the exterior builder. The present body is too narrow for the new outboard corners.

The room joins in 18/19, 38/40 and 52 take precedence over the old blank end walls. Keep a minimum 0.9 m clear along the walking route, a 1.05 m turning place at each enterable door, a 0.2 m eye margin plus any projecting ribs, and head clearance 2.1 m through an opening. Measure at the real walking eye after rails, seat backs, pipes and leaf pockets have gone in.

| Area and frame | Shell and floor in metres | Door centres [x,z] and clear width | Triangles / local lamps |
|---|---|---|---|
| Cargo 15,36,37 | lower curved bay, z −1..7.067, up to 4.6 across on the floor, 2.65 high | stair [0,7.067] 1.6, companion foot [0,1.5] 0.9 | 37,500 / 2 incl. stair |
| Hatch and airlock 16–18,53 | x ±3.55, z −3.05..0.85, 2.55 high | head [0,−2.505], hall [−1.85,0.85] 1.18, passage [0,−3.05] 1.45 | 27,000 / 1 |
| Hall 16,30,31 | starboard x −4.05..−1.05, z 0.85..6.6, 2.55 crown, return to x 0.85 above z 5.2 | windowed hatch leaf aft, game and galley to port, bridge ahead | 19,500 / 2 |
| Bridge 20–25,27–29 | x ±3.2, z 6.6..12.4 under nose, ring at 2.51, crown 2.65 | hall [0,6.6] 1.4, arch leaf on that centre | 72,000 / 2 incl. helm |
| Game room 38,40,54 | x −1.05..4.05, z 0.85..4.05, plus 1.3 deep alcove aft | hall [−1.05,2.45] 1.3, inner opening [1.58,0.85] 1.3 | 43,000 / 2 |
| Mess 39 | port x −1.05..3.55, z 4.05..6.6 less the hall return | hall [0.85,5.88] 1.05 | 17,500 / 1 |
| Passage 19,31,52 | full 3.7 between uprights x ±1.85, z −5.4..−3.05, height 2.6 | fore and aft open onto hatch and engine, side leaves opposite | 11,500 / 1 |
| Quarters 32 | starboard x −4.05..−1.85, z −5.4..−3.05 | passage [−1.85,−4.17] 1 | 19,500 / 1 |
| Supply 33 | port x 1.85..3.92, z −5.4..−3.05 | passage [1.85,−4.17] 0.98 | 18,000 / 1 |
| Machinery 34,55 | x ±3.12, z −7.92..−5.4, 3.55 crown | passage [0,−5.4] 1.35 | 21,000 / 1 |

The cross route in 52 runs 8 m from the quarters to the supply wall. Its two side leaves are the cross passage exits. Continue the chamfers and lit ceiling through the hatch approach to lengthen the view from 19. A 1.3 m deep blue-room alcove borrows the port front corner of the hatch room. Leave its back closed. Give the hall, bridge and aft passage returns actual floors across their full widths. In the engine aisle the drum centres lie at x ±1.62, z −6.78. The 1.06 m flanges leave 1.12 m between them. Run the controls down the inward shoulders. The rear ladder occupies the last 0.52 m of the central aisle.

Each opening is owned once. Read spans, bearings and heights directly from DECK.doors. DOOR_BLOCKS or their DECK.blocks successors are the same objects on both sides of a leaf. Low is Infinity until the first tick, allowing both-way join probes. At runtime block until the leaf clears. A door needs a hall-facing copy or a shared reveal in the adjacent zone when its parent is culled. Keep the previous storey filters, approach and return triggers, close behind, and stay open across the threshold. Only the owner's area and visible neighbours draw. Cap the sum seen through doors at 177,000 and the nearby lamp pool at ten. Use the existing closed-room visibility logic. Keep stair.js and flight.js with the core. Keep the zone ids and original control ids, names and moving groups for the live session list, guard, gauges and buttons.

## Builder interface

Read AREAS and DOORWAYS from the corresponding entry of DECK.own. Read fittings from DECK.rooms and moving leaves from DECK.blocks. For example, corridor.js supplies both the wall at z 0.85 and the windowed sliding leaf at x −1.85. Hold.js supplies the pressure lining and sleeve at x −3.55 and the aft leaf at z −3.05. The stable exported DECK.plan is the assembled walk graph. The old functions in the existing pieces use the current layout until the adjoining shells change together. Helm and bridge share one budget. The entry runs stair, helm, hold, bridge, corridor and lounge in that order through rooms(pieces, base). The pressure-door builder draws a second hall-side face and owns its movement. Cabin costs include the geometry sitting in a neighbour. Count it against the emitting piece and the receiving zone.

The airframe can take at most 45,000 triangles. Hold the hull, engine and gear below 42,000 combined to leave room for the rig and the plumes. Add no outside dynamic point lights. Interior whole-part caps are stair 2,500, helm 2,000, bridge 70,500, hold 63,000, corridor 51,000, lounge 97,000. Entry can spend 1,500, with at most 177,000 visible. The visibility test counts all neighbours one doorway away. Spend detail on silhouettes, reach surfaces and lamp rims. Card art, signs and shader effects share the same budgets.

### Handoff sequence

1. Hull establishes the standing envelope and the glazing stations. Give each room builder the skin intersection at floor, shoulder and ceiling. Retain 0.08 hull metres beyond the 1.80 m test height over the furthest walk points.
2. Each part builds to the coordinates below. Use the same id for a wall, leaf, trigger and its walk block on the two sides of each boundary. The projected deck has its own gate objects. Avoid mixing them with those driven by the installed leaves.
3. After all four interior groups have adopted the cuts, activate their area and doorway exports together. Recheck the headroom samples against the exported body, line up the port frames with the hull stations and remove the superseded layout after its last consumer moves.
4. Compare the bridge from each eye, the service door from the hall, the lounge from its return, and the boilers from their gap. Use a ground-level exterior shot to check the pad contacts in 06 and 47. Leave the builder’s raw comparisons accessible for Verify.

### Shared measurements at the joins

At the stair, keep the 1.10 m clear exterior width in hull units, seven 0.30 m treads up to y 1.7625, two outside leaves and an unobstructed top landing. Convert the clear width into room units before cutting the hold doors. Coordinate the step lamp and switch from both sides. The lower deck starts under the bridge and runs aft. From there climb to the hatch room. The starboard window hall leads forward to the bridge. The lit passage leads aft through the transverse junction to the engine aisle. Each cabin opens off one of those runs. The game-room recess has its own solid back.

The stair cut is 1.24 m across including its two rails. At a rise of 0.19 m the fourth tread stands 0.76 m above the hold. Leave the drawn main deck open from about z 0.43 aft to the head at −2.505, with a dark undercut and the rail turning at the new edge. Keep the walk mask over the stair continuous. The service well is 1.35 m across, centred on [−1.65,−1.9]. Keep the 1 m route around the climb open to port past the well. The separate round well and its shutter share one axis. The starboard pressure ring centres at [−3.55,1.04,−0.267]. Face the sleeve into the hull at that station.

The game group occupies 2.6 by 1.25 m. The 3.2 m room depth leaves 0.975 m behind either end. Place the two benches at x 0.57 and 2.59, facing each other. Keep the screen off the board on the outer wall, with its face above the player's hands. The galley bench at x 2.94 looks over the 1.06 by 1.26 m table toward the door. The two sets of live panes must still line up one for one with the exterior. The panoramic surround in 39 must read as one opening from seated height.

Keep the tall parts of each curved room inside the skin. Across the bridge floor give the arc 5 m clear between faces (20), 1.15 m of aisle behind the backs and at least 1.5 m from the captain to each crew centre (21,23). The crew centres are [±1.78,8.93]. The desk centres are [±1.81,9.86]. Use the side-chair eye offset [0.03,1.20,0.04] and get-up offset [0,0,−0.62]. Keep the captain eye [0,1.30,8.72] and stand [0,0,7.85]. Centre the physical arch and its trigger at [0,6.6]. Offset the apparent door within the rear composition by curving the wall to starboard and framing the eye with the grey service panel. For 24 shoot from inside the bridge looking aft with the red eye to the right of the seam. At 21 include the red tanks and the opposite leaf.

The refit main deck needs a height of 2.1 m over the clear floor even at the outer edges. Give the boiler crowns a raised local roof, 3.55 m at centre, lowering toward the side pipes. The aft quarters need 1.9 m between hooks inside their 2.35 m bay. Reserve 0.34 m for supplies along the port wall. Fit the side shelves outside the opening envelope. Assemble the galley and hall return from the same two edges. Use the hall return in the galley as a cutout. Preserve the keyed quarters leaf and the closet hinge. Size the inset panels in 52 from the standing door beside them, three horizontal courses per bay, with blue kick and head rows 0.45 m deep.

### Controls at the working position

- stair.js owns `stair-door`.
- helm.js owns `bridge-helm`, `bridge-throttle`, `bridge-home`.
- bridge.js owns `bridge-display`, `bridge-caution`, `bridge-seat-stbd`, `bridge-seat-port`.
- hold.js owns `hold-package`, `hatch-airlock`.
- corridor.js owns `engine-valve`, `engine-pilot`.
- lounge.js owns `lounge-tv`, `lounge-couch`, `closet-door`.

Keep the existing handles and action types. Attach a moving pick group to the working face as the surface shifts. Watch engine valve and pilot from the 1.12 m walk gap, reach the lounge screen standing and sitting and check both crew stands after turning away. Cross the lounge, berth and closet doors with their leaves closing to test the reverse triggers. The nose threshold must work from both sides at each permitted walking stride.

## Five builders

### 1. Hull and gear | hull.js, shape.js, blender/, hull.glb and far.glb

Frames 01–13, 15, 42, 44, 46–51. Limit 45,000 triangles including the hull additions, gear, ground rig and visible burn. No point lamps. Keep the existing kit length of about 30.5 m, the berth feet and threshold. Scale 02 and 05 to the same stripe and body height, remove camera roll. Disc to lip about 19.5 m in hull space, target body depth 5.55 m (3.51:1). Broaden the midsection across the hall and game room to at least 6.35 hull metres clear at room eye level and keep enough aft headroom for both boilers. Bring the broadest section aft. Carry the bottom almost level through the middle, a short pinch at the cream collar, an early sweep into a thin red lip. Match 03/04 at low pitch and 08 at matched yaw. Keep the bumper all the way into the collar, shadow under its lower edge, no floating stern tab.

One broad dorsal fin with straight upper sweep, green end, large correctly reading roundel on each side and forward rocket. Two low broad blades with a tight elbow, long nearly level run to the two red tips, planted at rest. Model cream sockets with eight dark bolts, collars, distinct lit and underside faces. It stands forward on the one curved ski of 05, cream sole and green spring, let down with the stair, and on no other leg. Preserve RESTS and porch clearances. Use 12/47 for a shallow dark trapezoid with two oval plates and fasteners, 04 for the separate square mint fairing and thin dark base. Leave a dark lined recess over the seven broad grey treads. Give the stair green stringers, backing and two rails. Keep the belly leaves flush in flight. Maintain contact with the saddles where the stripe is level. Bind the new profile in both shape.js and the Blender measures before exporting.

The narrow visor in its dark green frame, two panes a side of its middle bar, follows the nose shoulder. Centre about 60% of the 4.3 m interior strip. From each side a small and medium section sweep into the wide front in 50. Let the frame turn at the two main mullions seen in 51. The reflected streaks are short and weak. Match the fall of the lower rim in 13. Read 50 as the stepped turn, 15 as the low-angle limit. Retain 13's separate pin-size bow port. Coordinate the skin with living glass via winAt and portAt. Set five fixed ports plus one high in the forward leaf on the door side, with a six-port row opposite. Keep the four cabin window connections on each side behind the bridge. Frame 06 shows six openings. Frame 11 places the leaf forward of the row. The extra five service marks split two above the stripe and three below. The tall sealed door of 11/48 is flush with a 2.3:1 rounded continuous seam, upper-third port and short right bar. Show the smaller cream service panel and twin tail ticks with dark ink at full ship scale. One cream grille with eleven dark slats per side, one short barrel and antenna on the stepped top mount. The spine has five raised black slats, three hooked tabs, slotted cream hatch, red transverse stripe and one round well. Line the throat, wrap two hinge loops around the blue-edged bubble. The lid opens on the pad.

Give the stern a compact flared cream bell, dark olive backing, tan collars and twenty projecting charcoal bores (13/6/1). Keep the sign and flame in the pilot bore. Powered, give all twenty white rounded roots, cyan shoulders, cobalt tails and a common soft disc halo. Keep cold and orbit states distinct. Keep the existing build/doors/engine/hatch exports and the gear, door, pilot, plumes and ground interfaces. Update sizes only with the prescribed writer after the silhouette changes.

### 2. Bridge | bridge.js and helm.js together

Frames 20–29. The 70,500 shell allowance plus 2,000 for the helm must also meet the 72,000 zone limit. The first bridge supplies the circular header, panoramic sightline, lamp ring, hose camera, twin suspended CRTs and continuous curved banks. Later shots supply the olive chair on a round pedestal, brown stitched back, low blue strip, arched leaves, small triangle, red tanks, grey eye and lower grille, fuse box and pipes. Keep the crew on the same arc. Port has the scope and red keys. Starboard has screen, paired levers and keyboard. Recess the displays into desks tilted toward the seated eye. Max front lip 0.98 m, deck top 0.79, controls facing back, clear sight out at y 1.20. Give the 1.30 m captain eye a view past the grips and over the scalloped bench. Keep the hangar and orbit live through the same strip. The stand point behind the chair stays accessible from both sides. Use the real crew seat controls for 25port and 25stbd. Check 23 at the rear floor mark at standing height, with the base and column both in frame.

Retain the dark hood, round green instrument, two red grips, lamps, switches and guarded home control clear of the yoke. The twin black throttles have curved red inlays, scale and pointer above, red/blue/yellow down the right. Retain helm, crew seats, sessions, response, take-off and home. Use the shared finish on moving grips and hide on seat flutes. Leave the display canvases readable.

### 3. Cargo and pressure doors | hold.js

Frames 15–18, 36, 37, 53. Budget 63,000 for hold.js, 2,500 for the stair at the forward wall. Keep the climb clear through all 15 steps of 0.19 m rise by 0.267 run. Cargo has deck planks, contact shadows, pierced lilac webs, thin cargo lift seams, complete banded domes, boxes and lowered blue tray. Keep the package and its moving universe reachable. The upper landing needs a clear tiled centre. Place the service well on the side, dark lining into the floor and ladder, cables seated into sockets, round glass, vent bank and lit header. Keep the real stair behind a low coaming. Narrow the visible hole to the required headroom envelope. The run up from the hold must clear 1.90 m under the uncut deck. A sealed airlock has a heavy circular 2 m ring, slate offset leaf, twelve bolts, curved pull, inset dark sleeve, keypad and red telltale. At right angles, the grey-green wall has blue seam, cove, dark waist strip, single pipe, low grille and splayed plinth. Keep the sealed-door action. The maroon hall's windowed sliding door must read from zone corridor when shut and open onto the hatch deck. The aft leaf must show the lit passage behind it.

### 4. Circulation and machinery | corridor.js

Frames 16, 19, 30, 31, 34, 52, 55. Budget 51,000. Keep the long maroon hall clear for the crowd. Form the curved shell round four ports, dark sea green ribs, recessed ochre panels, low rail, red bank, hoses and recessed wires in the foot box. The other passage opens to 3.7 m and meets the cross route to the hammocks and supplies. Use three to four full repeated ribs across the vault and extend the grey deck sightline into the approach behind the lit portal. Frame 19 gives mint panels and hanging leads. Frame 52 gives the two chamfers, recessed maroon horizontal slots both sides, blue base and shoulder rows, keyed olive door, paired pipe collars, green header and countersunk floor rivets. Keep the closet shut while framing the wall. Aft, paired red drums have 1.12 m clear between flanges. Repeat the bolted base, two gauges, hazard band, twin handles and six amber slits on each. Leave the ladder and round scuttle in the gap. Put the pillar and control box off the walking axis. Run stained elbows across the drums. One warm lamp with emissive slots. Retain pilot and wheel.

### 5. Crew spaces | lounge.js

Frames 32, 33, 38–40, 54. Budget 97,000. From the entry, see the full set and its backing wall. Show the real walk-in return and the outside detail at the end of each painted bank. Three blue lower, upright and sloping banks either side of a central recessed walk-in opening, lit toe strip, red pillar dots and one green indicator. Keep the figure-eight board on the low table, opposing benches on a dark mat, aisle around it, boxes and the oxygen locker. Across from the seated owner, a 1.72 × 1.08 m blue monitor on a neck and rounded green console over a grey pedestal takes the existing channel action. Six green buttons, two arrows, red button and two red grips. Keep the lounge seat and board. In the mess use one panoramic recess behind the pale green table. Retain both live panes within the single frame at the hull's window stations. Cool mint spill, two settings and three cyan glasses. Stack the 1.8 m hammocks against one wall in the dark blue cabin with a 0.26 m sag, readable knots, ladder, open hatch lip, pennant, poster, lamp, desk and discarded shirt. Keep the swing closet operable with its light, belongings and densely stacked towels, hollow rolls, varied cleaners, bucket and mop.

## Material and light by area

The frame colours belong on fitted surfaces. Set the pattern size before adjusting its strength. Sample at one metre from the surface, again from across the room. Use 0.15–0.35 colour strength for painted metal, up to 0.6 for fibres and worn seat normals. Keep the brightest value on the working light or window.

| Set | At hand | Light placement |
|---|---|---|
| Nose and hold | dark rubber step ends, worn stair noses, wood end grain, scratched package corners, rivets at plank seams | spill over the button, two caged pools down the hold centre |
| Hatch | pale jointed tile, slate door enamel, knurled steel pull and ribbed seal | cool light above the opening between the vents |
| Hall and passage | dull painted ribs, narrow deck plate seams, countersunk fasteners and pipe clips over the slots | two pools on the main run, one mint pool at the aft crossing |
| Bridge | quilted hide, powder-coated green panels, brushed yoke and worn red rubber | two warm overhead pools clear of the three live sightlines |
| Lounge and galley | blue recessed enamel, grey-blue pile, bench seams, satin green tabletop, glass with pale rims | overhead board light, soft wall wash at console, mint galley soffit |
| Quarters and closet | rope twist, chipped ladder, frayed canvas, hollow cores, paper bands, cleaner labels | one hood at the bunks and one switched service lamp in the cupboard |
| Engine | rough red plating, dark pipe joints, grime under elbows, brass needle rims | one amber light between the drums plus self-lit slits |

## Core, flight and verification

The nose stair of 15 gives the walking entry, paired leaves and the route out. Its outer slot, pivot and backing belong to the hull builder. stair.js supplies the corresponding inner doors, button and spill light. The upper hatch and flank panel keep their functions. Preserve the box, TV, crew seats, bench, locker, pilot, valve, captain's controls, screen and warning lamp. Walking eye 1.70, sitting eyes 1.15–1.30. Keep 0.18 m clear of every seated eye. No crew figures or sound additions.

Use the real shared berth in 41. Ground equipment in 42 stays behind. Fold gear before pitch, close the bubble and stair doors, ride the toothed rails 50 degrees about the tail contact, put the exhaust over the grate, drop the track as support releases and return level. Use the live outside view. Burn outbound 7 s and home 6 s with a short flash, a moving universe in four hues, a darker vanishing area and a clean arrival crescent (28). Inspect 28b after the burn stops and settled orbit separately. No shared hangar change.

Use kit.js finish(material, grain, options) or cel(color, { grain }). Ship fill and sampled pigments keep the ink, mint #5FE886, belly #219A60, fin #087A4E, warm cream #D7E6A9 and deep red underside. Outside the skin is flat tones parted by one drawn edge, with no seams or bolts in it. Inside use enamel for housings, plating for shells, tread for stairs, tiles for decks, metal at collars, hide on chair backs, cloth for rope, wood for crates and pile on rugs. The shared wear layer projects photographed colour, normal and roughness in metres. Break up reflected light among rivets, at feet, on the arms and about handles. Paint sparse drips and joins in local maps. Keep glass portals, screen text and lamps clear. Batch static fittings by finish, share textures across rooms, ease handles and trim. Keep the hall subdued, green light on passage ribs, the engine red with hot vents and a dim closet. The ten zones share 14 installed lamps and a pool of ten in view.

Keep all room builders on their existing imports until adopting a complete shell. Switch at a common join in integration, including the hatch-room return and both sides of the main hall. Each builder uses the shared sill, fits floor and jamb through it, then uses missedJoins for the new walk edges. Keep exact tests for stair crossings, flight, reach, floor clearance and seated controls. Verify from both sides of each closed and moving door, the actual seat eyes, the companionway both ways, all rooms, projected nozzle axis and cradle motion. Read every capture. Check the live bridge separately. Measure frame time in the same rig as Falcon during Verify.

## Departure and integration shots

Use 42a for the load on the shoes, 42b for the first teeth past the folded gear, 42 for the hot face and grate in the same view and 42c for the whole outline clear of the support. Aim from slightly aft, across the near fin. Pair the controlled opening of the hatch room with two views in the window hall, one door shut and one looking through. Keep the actual track phase in the caption. The shared station roof and central landing pad belong to the common berth. Leave them outside the ship meshes. The short translucent flash and the destination image live entirely in darkmatter.js.

---

## Prior build record

Use the new measurements above for the refit. The notes below describe the installed parts.


The reference board lives under `refs/planetexpress` in the ship workspace. The source frames establish proportions, room finishes and fittings. The generated views fill gaps in camera coverage. The floor plan joins sets shown in different episodes into one walkable ship.

## Hull and boarding

`shape.js` sets the centreline, the deck heights and the boarding datum. `hull.js` shapes the render skin around those fixed points. The deeper aft belly eases upward into the nose lip. The fixed lower fins seat into curved cream flanges and double as the aft points of contact. The ski under the nose stair, on the stair's own hinge, is the forward one. There are no struts.

The underside stair climbs into the hold through the lit shaft. A companionway leads aft and up into the hatch room. Its rectangular stair opening and round service well serve different purposes. The hall leads past the game room and galley to the bridge. The aft passage leads past the quarters and supply closet to the engine room. `plan.js` supplies the dimensions, floor joins and collision blocks.

## Bridge and flight

The continuous bench and tall, curved front glazing draw on frames 20 and 28. A lower band on the sides serves the two forward-facing crew stations. The arched rear door, wall fittings, captain's pedestal and hooded control column draw on frames 21 through 27. The arched door stands at the back left, forward of the bulkhead's open arch. It is the bridge's one door that shuts, and its block in `plan.js` (DOOR_BLOCKS.bridge) is the one it drives. The bridge uses a single layout for the existing controls.

The bubble hatch rests open on the berth and closes at spool-up. `flight.js` holds the airframe at the berth pivot while the gear stows and the cradle tips. The cradle and grate stay on the berth during release. The bridge's windows and the portholes of the hall, the game room and the galley are live outside views. Each porthole inside stands straight inboard of the hull's own, at its height and station (06 and 15 show the full row on the port flank). The game room's two sit in its outboard banks either side of the passage. The galley used two round windows behind the table before the single surround specified above. `darkmatter.js` stages the ignition glare, the orange and magenta fields, the teal streaks and the destination reveal.

## Verification

Run `node world/ships/check.mjs planetexpress` from the worktree. The targeted suite uses the Planet Express lane.

```sh
bash ~/.claude/tools/heavy/heavy suite --lane planetexpress --no-stream -- world/ships/ships.test.mjs world/ships/planetexpress/planetexpress.test.mjs
```
The matching and walking scripts are under `.claude/walks`. The shot script captures the normal throttle launch and the three stages of the jump from the helm.
