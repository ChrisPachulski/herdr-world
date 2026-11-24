// Heron: tail-sitter lander. An original design.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It stands on its tail on three fins that are its legs, nose up, a four-faced body with chamfered
// corners in four sections: the dark thrust section over the engine, the bare metal tank section,
// the white crew section with its faceted canopy on the +z face, and the nose cap with its
// antennas. The crew hatch is on the -x (port) face at the mid deck.
//
// It is walked into. Two booms stand out from beside the hatch over a lift cage let down on four
// falls to the deck; the owner steps in through the cage's gate, rides it up the side, crosses the
// gangway the hatch door makes as it drops, and steps through the hatch into the airlock. Inside, a
// ladder in one column aft joins three decks: the mid deck at the hatch, the equipment bay under it
// and the flight deck over it, where the pilot sits upright in a gimballed seat facing the canopy,
// the way a lunar lander's crew stood at their windows. It is flown from there: the owner stays
// aboard, and the climb, the pitch over, the flip and the braking burn are seen through the canopy
// (interior.flight).
//
// This file puts together the hull and the inside from the files in heron/ beside it, each of which
// builds one part; plan.js there is the floor plan every part is placed by, and how the rooms, built
// at GROW times the hull, line up with it.
import { rooms } from './stock.js';
import { build, look } from './heron/body.js';
import { THRESHOLD, PORCH, HELM, BUDGET, SCREEN, MONITOR, EYE, CLIMB, FLIGHT, STATE, toShip, flightState } from './heron/plan.js';
import { surfaces, merge, PAINT, ACCENT } from './heron/kit.js';
import { create as burnFlight } from './heron/burn.js';
import * as lift from './heron/lift.js';
import * as cockpit from './heron/cockpit.js';
import * as deck from './heron/deck.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['lift', lift],
  ['cockpit', cockpit],
  ['deck', deck],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The lamp that lights the flight deck from the seat.
const LIGHT = { color: '#F2F0E8', intensity: 1.0 };

// Where the pilot sits in the hull, for the view from the seat before anyone is inside.
const SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), light: LIGHT };

// How far into the flight effect the ship is, kept from the moment its phase turns to 'jump'.
const clock = { phase: 'docked', jumpAt: 0 };
function jumped(drive, t) {
  if (drive.phase === 'jump' && clock.phase !== 'jump') clock.jumpAt = t;
  clock.phase = drive.phase;
  return drive.phase === 'jump' ? Math.min(1, Math.max(0, (t - clock.jumpAt) / FLIGHT.seconds)) : null;
}

export default {
  id: 'heron',
  name: 'Heron',
  role: 'Tail-sitter lander',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: LIGHT },
  cockpit: inside.cockpit,
  gear: 'none',                                     // it stands on its three tail fins, which are the hull
  interior: {
    // Every file builds in the shared materials of kit.js; those that never change are joined zone
    // by zone, so each deck is drawn in a few calls.
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The cage's gate, on the hull and in the room.
    doors(ajar, parts, room) {
      lift.doors(ajar, parts?.lift, room?.lift);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the cage's sides and the windows show: the face sliding past the
    // cage, the nose, quads and fins round the canopy; what the eye is inside of is left out of
    // pictures taken from in there (plan.js inCrew, inColumn).
    hullInView: true,
    // The cage's open sides show the hangar live through its gate from outside.
    glass: true,
    reveal: false,
    monitor: { at: MONITOR, reach: 6 },
    // Flown through the canopy: the climb, the pitch over, the flip and the braking burn (burn.js),
    // the hull in what the windows show, and the flank camera on the panel's screen.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: true },
  },
  // What the ship is doing, once a frame, for every part (plan.js STATE.now); the inside's own
  // motion; the hull's burn, quads and legs; and the lift let down or stowed.
  idle(t, parts, fittings, inner, drive = {}) {
    STATE.now = flightState(drive, t, jumped(drive, t));
    inside.idle(t, inner, drive);
    look(parts, STATE.now, t, drive.zone);
    lift.stow(t, parts?.lift, drive);
  },
};
