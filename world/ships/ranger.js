// Ranger: single-stage lander. Modelled on the Ranger (Interstellar). The contract every ship
// module keeps is written out in contract.md beside this file.
//
// It is walked into through the side hatch, as the film has it: the hatch cracks and swings out
// and forward, a short ladder drops from its sill, and the owner climbs it and steps across the
// sill into the crew cabin behind the rear seats; forward is the cockpit, aft through the
// bulkhead the rear airlock under the docking collar. This file puts together the hull and the
// inside from the files in ranger/ beside it; plan.js there is the floor plan every part is
// placed by, in the hull's own coordinates. It is flown from inside: the lift-off on its landing
// jets and the burn up to the planet are seen through the window band and on the hull camera
// (interior.flight).
import { build, doors, engines, vestibule } from './ranger/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, SCREEN } from './ranger/plan.js';
import { PAINT, ACCENT } from './ranger/kit.js';
import * as cockpit from './ranger/cockpit.js';
import * as cabin from './ranger/cabin.js';
import { create as burn } from './ranger/burn.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['cockpit', cockpit],
  ['cabin', cabin],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

export default {
  id: 'ranger',
  name: 'Ranger',
  role: 'Single-stage lander',
  after: 'the Ranger (Interstellar)',
  accent: ACCENT,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#E2EAF4', intensity: 1.1 } },
  // Outside, round the hull while boarding: the hatch well between the open hatch and the doorway.
  cockpit: (g, m, parts) => {
    vestibule(g, m, parts);
    return inside.cockpit(g, m, parts);
  },
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The hatch, its seal and the ladder on the hull, and the room side of the hatch with them.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      cabin.doors(ajar, room?.cabin);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    reveal: false,
    flight: { view: 'windows', create: burn, hull: true, screen: SCREEN, dip: 0.12 },
    monitor: { at: STATUS, reach: 4 },
  },
  // The landing jets and the main engines with what the ship is doing; then each part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    engines(parts, drive);
    inside.idle(t, inner, drive);
  },
};
