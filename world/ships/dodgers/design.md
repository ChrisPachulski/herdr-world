# Duck Dodgers' ship · Round 2 design

The builders take their dimensions, connections, frame assignments and limits from this design and `plan.js`. The starting point is the live 2003-series cruiser. The five parts below own the visual work. The core wires their existing entry points through `rooms(pieces, base)`, supplies the transporter transition and blue cruise and keeps the ship usable as builders replace geometry.

Keep the scene to the player's ship, its fixtures and the existing world around it. Build no characters, foreground droids, sound or combat systems. Use ship-local materials, plan data and tests. Run the shared size writer only after an exterior hull change.

## Evidence and scale

- Use the owner's round-two decisions first. Replace the original laser-dominated 04 with `04-above-front.jpg` (forward underside) and the original obstructed 16 with `16-bridge-over-clear.jpg`. The working frame set already contains both replacements and the originals are archived in `cand/`. Keep the original frame numbers. Select readable angles of the same hero craft or space, with silhouettes or details unoccluded and a view the rig can match. The broadside and nose run additions 45 and 46 are strong exterior shape references.
- The frames establish appearance. `plans/plans.md` records no available deck plans. The production interview characterizes the ship as crew-of-400 scale, with no measured drawing or deck dimensions. Frame 18 directly shows one bridge-to-passage join. The other connections and one accessible deck are the live ship's staging choices. Keep them and label them inferred.
- Hull and room coordinates use +z forward, +y up and +x port. Hull dimensions are berth metres, with a 4:1 room-to-hull transform and origin under the forward ridge. It aligns the bridge window and heading. Total deck area and production-scale hull size are open.
- Measurements below are working metres. Projected ratios are approximate and rounded. Frames with foreshortening establish part order, landmarks and relative sizes. Silence about a dimension leaves the live footprint or passage clearance as the working value.

| Observation and on-screen calibration | Working dimensions |
| --- | --- |
| 02/12 profile, exclude the fin and engine flare. Body length is about six times its depth. 46's pale tip and collar together take about one-quarter to one-third of a body depth after allowing for the forward angle. | 22.4 m body by 3.7 m depth. Separate 0.8–1.0 m cap with about 0.15–0.22 m collar. Preserve tip z = 13.8 and fin extremity near z = −12.36. |
| 01 cluster, port diameter about 6% of depth. Slot spans about 30% of body length in 02/12. The access panel is about 1.5 times its height. | Ports Ø0.22 m, roughly 0.43–0.48 m between centers in each row, 0.31–0.35 m between rows and 1.3–1.5 m longitudinal stagger. Slot about 6.7 × 0.34 m. Panel about 0.54 × 0.36 m. |
| 02/45 same-flank comparison. Drum diameter about half body depth. Fin rises about three-quarters of a body depth over the roof. Aft housing in 45 runs from forward glazing to the fin root. | Nacelle Ø1.8 m by about 5.4 m long, axes x = ±4.3 m. Keep pylon clear span about 2.5 m. Fin rises about 2.8 m. Aft canopy about 3.8–4.4 m long and 0.5–0.65 m high. |
| 09/10, ball diameter reads roughly half the hatch's span along the less foreshortened edge. | Start with hatch 0.9 m and ball Ø0.65–0.8 m. Visible stalk plus collars about 0.45–0.55 m. Barrels project about 0.8–1.0 m. |
| 18, open arch about 245 × 370 px on the supplied 1067 px reference half. Use a nominal 2.65–2.8 m clear standing arch. | Visual width about 1.65–1.8 m. Preserve the live 1.50 m traversable throat, use a 2.70 m spring-and-arch envelope, and use surround thickness for apparent width. |
| 15/16, floor reads roughly 1.1–1.2 times as long as it is wide after allowing for the overhead angle. 17/21/41 chair back is roughly 1.2–1.35 times the back width high and the arm span wider than the back. | Bridge visual shell target ≈9.6 × 10.8 m, ceiling 4.6 m. Preserve rear plane z = −5 m and the current connected collision floor until shell and floor can move together. Chair target arm span 1.35–1.45 m, back top around 1.78 m, seat height 0.62 m, compact pedestal. Preserve the seated eye at 1.38 m and safe stand-up point. |
| 24–26, CRT face about 1.6:1 to 1.8:1, large across the middle of the glazing, wider than the chair. | Installed CRT 2.5 × 1.35 m at [0, 2.59, 3.25], with 0.32 rad down tilt. Behind-chair nearer camera can fill about half the reference frame with it. Judge seated reach and visibility independently. |
| 35, door opening about 2.4–2.6 m high by standing-scale calibration. Lectern rises to the torso, about half the height of the doorway. 34 sets recess height close to the door. | Room Ø8.2 × 3.6 m. Lectern approx. 1.15 m tall with a 0.95 × 0.55 m top. Recesses approx. 1.6–1.9 m wide, 2.4–2.6 m high and 0.15–0.25 m deep, subject to the entry clearance. |
| 36, bell measures about 1.5 times as tall as the skirt is wide. No person or door is on the bell plane, so use the traversable 1.5 m pad to calibrate. | Bell about 2.5 m high and 1.65–1.8 m across at the skirt. Plinth about 2.3–2.5 m across, treads at 0.18/0.36 m, wedge within existing pad step envelope. Room Ø7.2 × 4.0 m. |
| 37, capsule roughly 2.5 times as tall as wide, between holders of comparable width. No figure, door or independent scale in this crop. | Capsule about Ø0.65–0.7 × 1.65–1.75 m, centered about y = 2.05 m. Two dark collars above and below visibly meet its ends. Keep room Ø6.6 × 4.0 m. |
| 38, bay repeat about twice standing character height in side projection, with tall rounded bottoms. Crop establishes the sequence and four clear bays. 39's tall glass runs about twice its width. | Six bays in 17.2 × 2.4 m passage. Openings roughly 1.3 × 2.1 m on 2.3 m pitch. Cargo vestibule 5.8 × 3.8 m, ceiling 3.6 m, cargo-glass target ≈1.35 × 2.3 m within orange surround. Pens cartons ~0.5–0.8 m per visible face. |

## Main deck and connections

All walking floors are at y = 0 except the transporter steps. An area can be reached from the pad and can return to it. The cargo cartons sit behind the sealed orange glass door. The visible cargo vestibule and its wheel stay operable. The turret has exterior geometry only.

| Area | Center [x, z] or extent | Doorways and facing |
| --- | --- | --- |
| Bridge | [0, 0], forward glazing +z | Rear `bridge-door` at [0, 0, −5], 1.5 × 2.70 m, leads aft into the short teal vestibule, directly evidenced in 18. |
| Aft passage | Vestibule [0, −5.7], 1.5 × 2.3 m. Cross passage [−0.1, −7.95], 15.4 × 2.2 m, ceiling 2.9 m. | West in plan, starboard `transporter-door` at [−7.45, 0, −7.95], 1.6 × 2.4 m. East in plan, port `portbay-arch` at [7.45, 0, −7.95], 2.2 × 2.6 m. |
| Transporter | [−11, −7.95], inner pad [−13, 0.36, −7.95] | Enters from cross passage at the port edge of the room and looks opposite the pad. |
| Port Bay passage | [8.5, −15.45], outboard bays +x | Inboard `briefing-doors` at [7.25, 0, −16.5], 1.6 × 2.4 m. Aft `core-door` at [8.5, 0, −24.05], 1.6 × 2.4 m. |
| Briefing | [3, −16.5], lectern at center | From Port Bay through a single shared arch. Coordinate the jamb closure with the Port Bay builder. |
| Energy core | [8.5, −27] | From Port Bay at the fore edge. `cargo-door` at [5.3, 0, −27], 1.6 × 2.3 m, leads starboard to the cargo vestibule. |
| Cargo vestibule | [2.7, −27], approach from +x | Recess the orange viewing door on the far wall. The crate bay behind it is scenery. |

## Core interfaces

- `plan.js` owns the live areas, walk shapes, six doorway entries, anchors, porch, pad positions, helm, dimensions and budgets. It assigns triangle budgets by part and lights by zone. The bridge shell and walk outline are coupled. The bridge builder owns converting the shell, desk and floor to the oval target with the console builder. Keep the aft join fixed. Fix geometry and collision together, including jamb coverage on either side of the briefing doors.
- `kit.js` owns the ship's cel palette, the clean silver profile ramp, light colors, thin navy outlines and shared fittings. Use soft silver-grey rolloff on broad hull surfaces, subdued blue ink for sparse seams, vivid teal trim and soft, local emissive halos. Use fine low-contrast grain, blue-teal bridge ambient light with a broad chair pool, olive cargo shadows and local yellow light, and light from the transporter/core apparatus. Keep repeated static pieces batched by material. Use geometry where it changes the silhouette or receives interaction, and textures for fine inset art.
- `dodgers.js` registers hull, ship's own burn, pad, seat, optics and the original part modules. The entry takes `AREAS` and `DOORWAYS` from the plan’s `PIECES` mapping. The modules keep their `build`, `controls` and `idle` exports. The hull continues to return nacelle parts understood by its `engines(parts, drive, t)` function. If the hull replaces those parts, keep the function contract. `ground(g)` owns the exterior pad and `leg(g)` owns each of the three landing legs.
- `beam.js` retains the starboard deck pad at [−6.2, 0.05, 7.4]. The 3.6 s lime transition crosses at 50%. Five rising rings, a brief wash and synchronized interior light/bell carry the owner between pads. Keep the passage, seat click and H shortcut, sit/stand, reachable take-off/Home/scanner arm controls, and all current door, session and room props. Boarding is available at the berth and the transporter room remains walkable in flight. No independent boarding cinematics or hatch model.
- `flight.js` keeps the 9 s outbound/7 s home run, dark outbound planet and the standard fly-out/orbit/return controls. Replace square flecks in the blue ribbons with feathered grain. Use one batched near-star point cloud and one batch of short cyan-blue streaks strongest at cruise, fading toward both ends. Shared sortie hands off to the two nacelles through `flight.burn` and handles gear retraction. Frame 03 establishes low lift, 05 and 45 powered engine features, 46 the streaks, and 40 the outbound planet. Frame 12 is the junkyard tractor beam. The blue treatment applies to the ship-specific window run. The stable orbit system uses the shared world sky. A separate orbit backdrop would need a ship-specific hook in `world/voyage.js`.

## Part 1 · `hull.js` · exterior and turret

Owner references 01–13 and 40, with 45/46 as decisive close-ups. Covers the hull, nacelle, gear and turret audit findings and fix ledger entries 45 and 47–50 (one-based).

- Keep the cigar, separate pale-teal projecting cone with deep segmented turquoise collar and sparse fasteners, rounded crown on the swept grey tail fin and a softened belly upsweep into a restrained stern cap. Paint a broad wrapped dorsal field around the long pointed silver inset with three dark ovals per flank, three aft roof lights, small roof fitting and red beacon (01, 04, 40, 45, 46). Use a continuous fin trailing strip clear to its edge, three pale spikes over it and a teal leading pod with two lit points. Close-fair two swept pale/steel-blue strakes. Use 11 for finish and 45/46 for mounting.
- Per flank keep two rows of three cream ports, single red port/green starboard navigation light, a low teal oval, a 1.5:1 access rectangle forward of the slot, two pin lights below the forward lip and a proud segmented pipe on several brackets. Bring the navigation light closer. Curve the aft teal panel around the belly, with two large and three small adjacent glowing lights. Put back the forward teal patch, stepped mid-keel patch with one lamp, the wide aft band and pale lozenge on the aft assembly. Leave sparse large access seams and rivets around the turret (01, 04, 08–10, 45).
- Sweep the deep teal canopy into the hull under the fin. Use a pale crown, broad slatted front glass and three round side ovals on each vertical face. Retain two long softly faired pylons, pale cyan with two separated teal inserts at the rounded edge (06/07). Keep two white drums with pink-rimmed amber bowls on the front, purple square panels around those shoulders, dark teal strip with three cream ports when powered, pale upper panels and one green indication. Give the rear nozzle a soft, rounded white-violet plume and keep the off state suitably subdued. Tighten the jointed three-leg inference only within the cleared berth pose. Match front bowl and exhaust as separate shots.
- Deploy the full stylized turret in orbit so V exposes it. Stow it at the berth and through lift and landing. Use a recessed square well, teal tapered stalk and stacked collar, silver-white ball with center join and cyan face, curved support and cables, two side pods and two pale barrels. Provide a hull-local `turretPose(parts, { deploy, flash })` for the drive and the comparison rig. Use fractions from zero to one for both. The regular orbit pose deploys the turret and frame 10 uses a short visual flash with two parallel cyan trails (09/10). Keep play and session controls intact. Budget the stowed and deployed meshes together and keep effects out of the berth bounds.
- Use 04 from forward and below, 05 gear-up rear three-quarter, 06 along the pylon from the exhaust side, 07 on the bowl side, 08 oblique from beneath, 09/10 deployed with the second firing, 12 opposite-flank under powered lift. 13/40 include other craft as context. Verify capture 46 in a powered pose. If the hull changes, refresh the berth manifest with `node world/ships/sizes.mjs --write`.

## Part 2 · `cockpit.js` · bridge shell, seat, stands and CRT

Owner references 14–28, 33 and 41–44. Takes the shell, glazing, chair, cone, door, rear light and CRT musts and fix ledger entry 51.

- Build a slightly elongated visual oval centered around z = 0.4 m, with a broadly lit speckled blue-teal floor, heavy dark stepped border, fine less regular inner oval and centerline ending at the rear door with its dot. Frame 16 controls spacing and lighting. Keep an unobstructed route round both sides of the helm. Make the aft seam and main tall arch legible, with two long green tapers ending above the floor and three thinner blue-teal bands each. Raise the door arch toward the middle band, preserve the grille above, and use frame 19 teal leaves with a darker blue disc and substantial inked arch. Frame 20 shows a bluer light state. 18 needs an open-state shot in front of the chair down the stripe into the passage.
- Deepen the curved side-bay surrounds and overhead window crown. Shape broad dark recessed header panels and two thicker splayed teal ribs over open glazing (22, 24, 42, 43). Use controlled pale-cyan overhead fixtures and blue-teal local fill. The view through the glass stays live at berth and in flight.
- Broaden the chair and shaped arms, keep compact dark plinth and swept contoured speckled inset. Fit flush buttons and two upright dark pilot grips with purple tips (27) without blocking the pilot's aim at take-off, home or scanner. Keep two green auxiliary displays on broad bent support assemblies with lamp/cap details and the separate port Cadet station with a darker angular recessed relief in a thick casting. Place the handheld log as a loose chair-area prop if its scale reads and it does not obstruct a control (33).
- Build one wider bowed CRT with a deep beveled teal case, cyan rim, thick glass, a pair of slimmer spring/ball hangers and room for both center instrument domes to read under it. Give its picture irregular interference and a readable scan-lined in-world communication state (24–26), using original graphics or the ship's status. Keep the click through to sessions. Shoot actual seated and behind-chair views during flight and check the room at standing height under the screen. Coordinate with the console builder on prop sight lines.

## Part 3 · `panel.js` · console arc, wings and instruments

Owner references 21–32, 42 and 44, plus the console edge in 14/16. Takes the radar must and fix ledger entry 52.

- Pack the curved/sloped desk into clear banks with dark kick and substantive fascia lamps. Fit larger lamp collars and translucent lime domes with soft dark ribs, orange crossed pair and needle/bar dial together at center, paired round green crosshairs, raised strip and grid modules, short cylinder bank, joysticks on a shared housing behind the wide grid, nearby three pink points, red dome and T-handles. Carry the wing dome and colored dots into each side bay. Keep the starburst radar's six yellow tipped rays and stem, two magenta triangles and one blue indicator square, with readable red dome and grille next to it (30).
- Set the radar insert flush in a rounded teal luminous housing. Draw a dark-centered plot with yellow bearing marks and rings, a thin animated sweep and a bright contact, surrounding circuit traces, a pink outline triangle above, six pink points along the left tube and a separate right magenta indicator bar (31). Preserve sweep, existing actions and click targets.
- The owner's old brief calls for the dial-spin lever and an Earth flag button. The live ship already spins the dials and has a pressable red button without a flag. Preserve both controls and add the brief's feedback as a small deployable Earth pennant from that button without changing the function of other controls. The live test explicitly expects a plain button and will need to assert the owner-requested effect when this part lands. Keep the seated arm controls in the cockpit part. Shot 29 targets the paired black sticks and grid. Shot 32 shows the green dome bank and T-handle.

## Part 4 · `decks.js` · aft passage, Port Bay and cargo vestibule

Owner references 18, 38 and 39 and the passage-side portion of fix ledger entry 46.

- Behind the bridge show a close teal wall/panel and a clean seam at the bridge opening (18). Keep the cross passage, low-key finishes and all active connections.
- Port Bay gets a pale lateral stripe, muted continuous blue backing across the inset U-bottom bays, dark bolt rail, blue slats and a clearly legible hand-lettered PORT BAY sign. Subdue ceiling strip, white rims and grain. Close the briefing jambs and terminate the housing at its arch without stray vertical faces. Capture 38 from near the sign with several bays and the floor stripe visible.
- Put a concentrated yellow pool in an olive room and let the near valves, hose, maroon trim and riveted frame darken the foreground. Enlarge the tall blue glass visually within the orange door with gray riveted frame. Use soft broad reflections and an irregular staggered stack of larger crooked PENS cartons with folded seams and varied hand lettering. Retain the existing wheel action, integrate its shape into the wall, and make the sign's two hanging pipes, red lamp and brown unit's two pink lamps legible from the approach. Capture 39 deeper in shadow just inside the entry aperture.

## Part 5 · `chambers.js` · transporter, core and briefing

Owner references 34–37 and the room-side portion of fix ledger entries 46 and 53.

- Transporter 36. Use a full tall glass bell with flared skirt and bright cyan inner edge, warm overhead lamp, closed horizontal manifold with three beads, bent pipe elbows and a stepped plinth with a broad wedge. Make the two companion columns contiguous clear green sculptures, each globe above a two-bead oval over a three-bead horizontal bulb. Keep both hanging levers and all four posts. Pool soft green around the apparatus and give glass varied highlights. Keep beam timing, pilot arrival, clearance and both controls through the existing return values. Fit ramp geometry to the actual floor plan steps or add the actual walkable ramp with joins checked in the ship suite.
- Core 37. Seat a compact translucent capsule between substantial dark-green column ends with collars, make the branching energy visible and trade hard rays for a mottled yellow-green halo. Keep circuit traces legible in the softer green wall. Existing guard/collision space is inferred. Use a framing and shielding treatment so cargo's orange entrance and the railing do not dominate the capsule shot. Keep a walkable path to Port Bay and cargo.
- Briefing 34/35. Broaden and shallow the arched recesses and give them a few subdued slats with wide green surrounds. Integrate the tall split door and riveted arch, oval grille and restrained mirrored double-lobe detail. Join one substantial slanted lectern top to the fluted pedestal by a solid wedge. Keep it interactive. Use quiet floor seams and localized green lighting. Close both fine jamb leaks in cooperation with Part 4.

## Limits and acceptance

| Area or part | Triangle cap | Point lights |
| --- | ---: | ---: |
| Exterior, all geometry including stowed/deployed assets and deck pad | 12,000 | 0 target |
| Exterior boarding overlay | 2,000 | 0 |
| Bridge shell, furniture and CRT | 26,000 | 2 |
| Bridge instruments and wings | 18,000 | Up to 1 of the bridge's 3 |
| Aft passage | 6,000 | 1 |
| Port Bay | 9,000 | 1 |
| Cargo vestibule and visible cartons | 8,000 | 1 |
| Transporter | 14,000 | 2 |
| Core | 7,000 | 2 |
| Briefing | 10,000 | 1 |
| Any zone through its doorway neighbors, check policy | 75,000 | Shared pool 10 |

The core baseline counts 10,826 bridge-shell triangles and 13,759 console triangles, with two
point lights across both. Passage, Port Bay and cargo use 1,162, 1,344 and 3,762 triangles with
one point light each. Transporter, core and briefing use 13,816, 5,612 and 4,652 triangles and
two, two and one point lights respectively. The exterior uses 11,960 triangles and the boarding
overlay 80. Collect the outline and fastener work into textures on the hull and reclaim mesh
segments before adding the deployed turret. The transporter has 184 triangles to spare. Reuse the
glass profiles and reduce tessellation outside the silhouette before adding manifold geometry.

Aim for draw calls comparable to the Falcon's corridor from the same rig when comparing interior geometry. The berth's hangar view and the shared system in orbit contribute different draw calls. Verify on the same machine and act only when a 10% frame-rate gap is supported by calls or triangles. Use frame IDs in the part descriptions for the source-matched shots, and additionally inspect the real seated aim, ship adrift in orbit, landing and return beam. Preserve all joins with `missedJoins`, drawn-floor coverage and eye-clearance checks. Run the Dodgers check and all test files. The Verify stage owns the actual walk, timing comparison, and final screenshots. Keep ship-specific shot and walk scripts under `.claude/walks/` with `dodgers` in the filename.

## Deviations and evidence limits

- The requested external document paths are read-only in this workspace. The design and rewritten board are saved in `world/ships/dodgers/`.
- The current product and ship expose the beam pads as boarding, while the earlier 1953 brief names a porthole hatch and ladder. This design preserves the live route and records the discrepancy. The 2003 sources show the transporter room and bridge door but leave exterior boarding hardware open.
- Orbit's shared system sky is separate from the blue run. Confirm whether to authorize a ship-specific shared-world hook if the blue treatment must extend to orbit. A matching show flight needs the short blue streaks and two powered engines, whereas the real orbit scene must continue to show its session planets and moons.
- The original numbered 04 and 16 remain in `cand/`. The supplied comparison images include berth frames where the reference is flying and an inferred rear fin placement in 11. Use the new poses and source combinations above to judge changes.
