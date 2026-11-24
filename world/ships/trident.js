// Trident: survey ship. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// The owner walks into the fork between the port and middle prongs, where a hatch in the bulkhead
// swings open, a porch slides out under its sill and a ladder runs down from the porch to the deck.
// They climb it and step through the hatch into the airlock, and through its inner hatch into the
// survey bay; from the bay's forward end the ladder climbs through a square hatch into the survey
// dome on the bridge roof: a low glass drum with the chart table under the forward windows and the
// three prongs out ahead. The galley is off the bay's forward end, the crew quarters behind its aft
// hatch. This file puts together the hull and the inside from the files in trident/ beside it;
// plan.js there is the floor plan every part is placed by, in the hull's own coordinates. It is
// flown from inside: the lift on its belly jets, the burn and the survey of the ground below are
// seen through the dome and on the bay's screens (interior.flight).
import { build, burn, idle as hullIdle } from './trident/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, SCREEN, MONITOR, EYE, CLIMB, STATE } from './trident/plan.js';
import { PAINT, ACCENT } from './trident/kit.js';
import * as hatch from './trident/hatch.js';
import * as bay from './trident/bay.js';
import * as quarters from './trident/quarters.js';
import * as dome from './trident/dome.js';
import { create, thrust } from './trident/flight.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['hatch', hatch],
  ['bay', bay],
  ['quarters', quarters],
  ['dome', dome],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

export default {
  id: 'trident',
  name: 'Trident',
  role: 'Survey ship',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#D8E8FF', intensity: 0.9 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The hatch, the porch and the ladder on the hull, and the room's side of the hatch with them.
    doors: (ajar, parts, room) => hatch.doors(ajar, parts, room?.hatch),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The prongs, the dish and the hull round the dome are drawn in what its windows show.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown on the chart table, and put away once the owner walks off.
    monitor: { at: MONITOR, reach: 4 },
    flight: { view: 'windows', create, screen: SCREEN, hull: true, dip: 0.1 },
  },
  // The jets and the engines by what the ship is doing, the hull's own motion, then each part of
  // the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    STATE.afloat = (drive.phase ?? 'docked') !== 'docked';
    burn(parts, thrust(drive));
    hullIdle(t, parts, drive);
    if (inner && parts.lounge) parts.lounge.userData.seen = performance.now();  // aboard, the room itself is drawn: the deck behind the glass gives way
    inside.idle(t, inner, drive);
  },
};
