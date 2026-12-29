// Planet Express Ship: crew delivery ship. Modelled on the Planet Express ship (Futurama).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its nose stair, as the ship's front landing leg doubles as a stair: the
// owner climbs it from under the nose, up through the belly into a lit shaft, through the sliding
// doors at its head into the cargo hold, up the companionway into the hatch room on the main deck,
// along the hall past the game room and the galley, and through the bridge's arched door to the
// captain's chair under the window strip. Aft of the hatch room the passage runs past the crew
// quarters and the supply closet to the engine room. This file puts together the hull and the
// inside from the files in planetexpress/ beside it, each of which builds one part; shape.js there
// is the hull's shape and plan.js the floor plan every part is placed by, and how the rooms, built
// at true size, line up with the hull, built at three quarters. It is flown from inside: the owner
// stays in the room, and the hangar, the dark matter engine's burn (the ship stays still and the
// universe moves) and the system are seen through the window strip and the portholes
// (interior.flight).
import { build as hull, doors, engine } from './planetexpress/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, HELM, MONITOR, HULL_SEAT, ROOM_PLAN } from './planetexpress/plan.js';
import { HULL_PAINT, PAL, finishCabin } from './planetexpress/kit.js';
import { buildLaunch, FLIGHT } from './planetexpress/flight.js';
import { RESTS } from './planetexpress/shape.js';
import * as stair from './planetexpress/stair.js';
import * as helm from './planetexpress/helm.js';
import * as hold from './planetexpress/hold.js';
import * as bridge from './planetexpress/bridge.js';
import * as corridor from './planetexpress/corridor.js';
import * as lounge from './planetexpress/lounge.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['stair', stair],
  ['helm', helm],
  ['hold', hold],
  ['bridge', bridge],
  ['corridor', corridor],
  ['lounge', lounge],
], ROOM_PLAN);

export default {
  id: 'planetexpress',
  name: 'Planet Express Ship',
  role: 'Crew delivery ship',
  after: 'the Planet Express ship (Futurama)',
  accent: PAL.bumper,
  paint: HULL_PAINT,
  build: (g, m) => buildLaunch(g, hull(g, m)),
  // The two lower fins are part of the hull and stand on the deck beside the struts and the stair.
  rests: RESTS,
  // Where the captain sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: HULL_SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: HULL_SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, mats) {
      const parts = inside.inside(scene, mats);
      finishCabin(scene);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The doors on the hull, at the stair's head, and their leaves seen from the hold.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      stair.doors(ajar, room?.stair);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: FLIGHT,
    monitor: { at: MONITOR, reach: 6 },
  },
  idle(t, parts, fittings, inner, drive = {}, outsideParts) {
    if (!parts?.sortie) engine(parts, drive);
    if (outsideParts && outsideParts !== parts) engine(outsideParts, drive);
    inside.idle(t, inner, drive);
  },
};
