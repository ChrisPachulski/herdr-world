// TIE Fighter: TIE/ln space superiority starfighter. Modelled on the TIE fighter (Star Wars).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into from above: the owner climbs the boarding gantry on the starboard quarter,
// the arm runs out of the boarding tube over the ball and the hatch lid swings open, they walk
// down the tube, climb down the ladder through the top hatch into the ball and take the single
// seat facing the octagon window. This file puts together the hull, the gantry it stands in and
// the inside from the files in tie/ beside it; plan.js there is the floor plan every part is
// placed by, in the hull's own coordinates. It is flown from inside: a TIE has no hyperdrive, so
// the throttle lights the ion engines, the ship flies out of the hangar, and the sublight run to
// the planet is seen through the window (interior.flight); in orbit it flies nose down toward the
// planet, its limb across the lower panes (29).
import * as hull from './tie/hull.js';
import { gantry, doors } from './tie/gantry.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS } from './tie/plan.js';
import * as boarding from './tie/boarding.js';
import * as cockpit from './tie/cockpit.js';
import * as fittings from './tie/fittings.js';
import { create as sublight } from './tie/sublight.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['boarding', boarding],
  ['cockpit', cockpit],
  ['fittings', fittings],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull, and the gantry and cradles it stands in, with the way in shut.
function build(g, m) {
  const parts = { ...hull.build(g, m), ...gantry(g, m) };
  doors(0, parts);
  return parts;
}

export default {
  id: 'tie',
  name: 'TIE Fighter',
  role: 'TIE/ln starfighter',
  after: 'the TIE fighter (Star Wars)',
  accent: '#C8302A',
  paint: { hull: '#C7C9CE', plate: '#D9DBDF', dark: '#1B2028', rough: 0.55, metal: 0.05 },
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#FF6A5A', intensity: 0.5 } },
  cockpit: inside.cockpit,
  gear: 'none',
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The arm, the door and the hatch lid on the hull, and the inside of the door in the tube.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      boarding.doors(ajar, room?.boarding);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: { view: 'windows', create: sublight, dip: -0.30 },
    monitor: { at: STATUS, reach: 3 },
  },
  // The hull's lamps glow with what the ship is doing, its cannons show their bolts when the pilot
  // fires (hull.guns, given the seconds since the last shot), then each part of the inside moves.
  idle(t, parts, fitted, inner, drive = {}) {
    hull.engines(parts, drive);
    const fired = inner?.cockpit?.game?.fired;
    hull.guns?.(parts, fired === undefined ? Infinity : t - fired);
    inside.idle(t, inner, drive);
  },
};
