# Planet Express Ship

The reference board lives under `refs/planetexpress` in the ship workspace. The source frames establish proportions, room finishes and fittings. The generated views fill gaps in camera coverage. The floor plan joins sets shown in different episodes into one walkable ship.

## Hull and boarding

`shape.js` sets the centreline, the deck heights and the boarding datum. `hull.js` shapes the render skin around those fixed points. The deeper aft belly eases upward into the nose lip. The fixed lower fins seat into curved cream flanges and double as the aft points of contact. Two telescoping struts and the forward stair skid support the landed hull.

The underside stair climbs into the hold through the lit shaft. A companionway leads aft and up into the hatch room. Its rectangular stair opening and round service well serve different purposes. The hall leads past the game room and galley to the bridge. The aft passage leads past the quarters and supply closet to the engine room. `plan.js` supplies the dimensions, floor joins and collision blocks.

## Bridge and flight

The continuous bench and tall, curved front glazing draw on frames 20 and 28. A lower band on the sides serves the two forward-facing crew stations. The arched rear door, wall fittings, captain's pedestal and hooded control column draw on frames 21 through 27. The arched door stands at the back left, forward of the bulkhead's open arch. It is the bridge's one door that shuts, and its block in `plan.js` (DOOR_BLOCKS.bridge) is the one it drives. The bridge uses a single layout for the existing controls.

The bubble hatch rests open on the berth and closes at spool-up. `flight.js` holds the airframe at the berth pivot while the gear stows and the cradle tips. The cradle and grate stay on the berth during release. The bridge's windows and the portholes of the hall, the game room and the galley are live outside views. Each porthole inside stands straight inboard of the hull's own, at its height and station (06 and 15 show the full row on the port flank). The game room's two sit in its outboard banks either side of the passage. The galley's two sit over the mess table, in place of the single wide window of frame 39. `darkmatter.js` stages the ignition glare, the orange and magenta fields, the teal streaks and the destination reveal.

## Verification

Run `node world/ships/check.mjs planetexpress` and `node --test world/ships/planetexpress/planetexpress.test.mjs` from the worktree. The matching and walking scripts are under `.claude/walks`. The shot script captures the normal throttle launch and the three stages of the jump from the helm.
