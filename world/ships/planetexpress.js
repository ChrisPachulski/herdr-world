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
import { build, doors, engine } from './planetexpress/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, MONITOR, HULL_SEAT } from './planetexpress/plan.js';
import * as stair from './planetexpress/stair.js';
import * as helm from './planetexpress/helm.js';
import * as hold from './planetexpress/hold.js';
import * as bridge from './planetexpress/bridge.js';
import * as corridor from './planetexpress/corridor.js';
import * as lounge from './planetexpress/lounge.js';
import { create as darkMatter } from './planetexpress/darkmatter.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['stair', stair],
  ['helm', helm],
  ['hold', hold],
  ['bridge', bridge],
  ['corridor', corridor],
  ['lounge', lounge],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

export default {
  id: 'planetexpress',
  name: 'Planet Express Ship',
  role: 'Crew delivery ship',
  after: 'the Planet Express ship (Futurama)',
  accent: '#D5432F',
  paint: { hull: '#58D68A', plate: '#4FB57E', dark: '#34423B', rough: 0.45 },
  build,
  // Where the captain sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: HULL_SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: HULL_SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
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
    // In orbit it flies nose down toward the planet, so the planet's edge is in the window strip.
    flight: { view: 'windows', create: darkMatter, dip: 0.08 },
    monitor: { at: MONITOR, reach: 6 },
  },
  // The engine burns and the belly closes with what the ship is doing; then each part of the
  // inside moves.
  idle(t, parts, fittings, inner, drive = {}) {
    engine(parts, drive);
    inside.idle(t, inner, drive);
  },
};
