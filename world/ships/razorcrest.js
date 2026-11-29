// Razor Crest: ST-70 assault ship. Modelled on the Razor Crest (The Mandalorian).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up the stern or port ramp. This file puts together the hull and the inside from the
// files in razorcrest/ beside it, each of which builds one part; plan.js there is the floor plan
// and the hull's lines every part is placed by, and how the rooms line up with the hull, both at
// true size. The way aboard is ramp.js's on both sides of the hull: the ramp, its rams and its
// steam outside, the doorway inside. It is flown from inside: the owner stays aboard, and the
// hangar, the jump to hyperspace and the system are seen through the canopy (interior.flight).
// The jump is the one every Star Wars ship with a hyperdrive makes, The Phantom Menace's
// (world/hyperdrive.js), played on the Crest's own tired drive, which stutters halfway through
// (HYPERDRIVE in plan.js); from outside its nozzles flare for it.
// The port hatch opens from the alcove lever or from the porch and both leaves follow it in idle.
import * as hull from './razorcrest/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, SIDE_ENTRY, PILOT, SEAT, FIT, BUDGET, AREAS, DOORWAYS, EYE, ENGINE, HYPERDRIVE } from './razorcrest/plan.js';
import * as ramp from './razorcrest/ramp.js';
import * as cockpit from './razorcrest/cockpit.js';
import * as hold from './razorcrest/hold.js';
import * as bunk from './razorcrest/bunk.js';
import { create as hyperspace, jumpFlare, lightJump } from '../hyperdrive.js';
import { HULL, mergeRooms } from './razorcrest/kit.js';

// Every part of the inside, built in this order.
const part = (name, piece) => [name, { ...piece, AREAS: AREAS[name], DOORWAYS: DOORWAYS[name] }];
const inside = rooms([
  part('ramp', ramp),
  part('cockpit', cockpit),
  part('hold', hold),
  part('bunk', bunk),
], { climb: 0.45, eye: EYE, threshold: THRESHOLD, porch: PORCH, sideEntry: SIDE_ENTRY, budget: BUDGET });

// The jump seen from outside, built onto the hull: the two nozzles flaring to blue-white rings as
// every Star Wars ship's drives do, the flash over the hull's middle (lightJump lights it).
function flare(g) {
  const engines = [-1, 1].map((side) => [side * ENGINE.x, ENGINE.y, ENGINE.exit, 1.19]);
  return jumpFlare(g, { engines, centre: [0, ENGINE.y - 1, 0], span: 22 });
}

// The hull, and the ramp, its rams and vents that ramp.js hangs on it, at rest, and the jump's
// flare on the nozzles.
function build(g, m) {
  const parts = hull.build(g, m);
  Object.assign(parts, ramp.outside(g, m));
  parts.jump = flare(g);
  return parts;
}

function sideEntry(open, inner, resetHull) {
  const hatch = inner?.bunk;
  if (!hatch) return;
  hatch.want = open;
  if (resetHull) {
    hatch.raw = 0;
    hatch.hatch = 0;
    hull.sideHatch(resetHull, 0);
  }
}

// The ramp lowered `ajar` open, the engines idling down as it opens.
function doors(ajar, parts) {
  ramp.doors(ajar, parts);
  hull.burn(parts, 0.12 * ramp.idling(ajar), 0);
}

export default {
  id: 'razorcrest',
  name: 'Razor Crest',
  role: 'ST-70 assault ship',
  after: 'the Razor Crest (The Mandalorian)',
  accent: HULL.accent,
  paint: { hull: HULL.hull, plate: HULL.plate, dark: HULL.dark, rough: 0.55, metal: 0.55 },
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: PILOT.eye, look: PILOT.look, light: SEAT.light },
  cockpit: ramp.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      mergeRooms(scene);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors: (ajar, parts) => doors(ajar, parts),
    sideEntry,
    helm: { at: PILOT.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway, the side hatch and the canopy show from inside: the
    // ramp's tread and its rams out past the sill, the side hatch's own ramp, the nose and its
    // cannons below the windscreen.
    hullInView: true,
    reuseBerthShadows: true,
    reveal: false,
    // The list of sessions is shown by the ladder's control box in the corridor and by the
    // cockpit's scope; it is put away once the owner walks aft into the hold, out of reach of both.
    monitor: { at: [FIT.ladderBox.at[0], 0, FIT.ladderBox.at[2]], reach: 4.5 },
    flight: {
      view: 'windows',
      create: () => hyperspace(HYPERDRIVE),
      // The engines' burn as the hangar's sortie hands it, and the jump's flare for what it is doing.
      burn: (parts, level, state, progress) => {
        hull.burn(parts, level, state);
        lightJump(parts.jump, state, progress);
      },
      watchBurn: 'stern',
      stretch: false,
      burst: false,
      orbitBurn: (parts) => hull.burn(parts, 0.66, 1),
      gearTiming: { retract: [0.28, 0.93], deploy: [0.04, 0.68] },
    },
  },
  // The inside's own motion; the engines idling while the ramp is down and burning full as the
  // ship flies; and the side hatch, as far open as the alcove's lever has it.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    ramp.vent(t, parts, drive);
    const rest = 0.12 * ramp.idling(drive.ajar ?? 0);
    if (!drive.phase || drive.phase === 'docked') hull.burn(parts, rest, 0);
    hull.sideHatch?.(parts, SIDE_ENTRY.level(inner));
  },
};
