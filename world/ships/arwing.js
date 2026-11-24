// Arwing: Star Fox fighter. Modelled on the Arwing (Star Fox), the Star Fox Zero design.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It lies flat on its berth on the keels of its two blades, and is walked into from beside it and
// climbed into, as a fighter is: the owner climbs the green work platform on the pilot's left, the
// canopy lifts about its back edge, they walk through the gate onto the padded lip over the nose's
// shoulder, climb over the rim into the seat, and the canopy comes down over them. This file puts
// together the hull, the berth and the cockpit from the files in arwing/ beside it; plan.js there
// is the floor plan every part is placed by, in the hull's own coordinates. It is flown from the
// seat: an Arwing has no hyperdrive, so the throttle boosts it out of the hangar and the sublight
// run to the planet is seen round the canopy (interior.flight), the Arwing's own nose, blades and
// wings in view all the way.
import { build as hull, doors, canopy, diffusers } from './arwing/hull.js';
import { berth } from './arwing/berth.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS } from './arwing/plan.js';
import { PAL, PAINT, track } from './arwing/kit.js';
import * as cockpit from './arwing/cockpit.js';
import { create as burn } from './arwing/burn.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['cockpit', cockpit],
], { climb: 0.45, eye: 1.58, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The ship and its berth: the work platform and the hangar's dressing round it stay behind when it
// flies (berth.js), and are handed on as the hull's parts `stand` and `gate`.
function build(g, m) {
  const parts = hull(g, m);
  const { base, leaf } = berth(g, m);
  parts.stand = base;
  parts.gate = leaf;
  doors(0, parts);
  return parts;
}

export default {
  id: 'arwing',
  name: 'Arwing',
  role: 'Star Fox fighter',
  after: 'the Arwing (Star Fox)',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: '#FFD9A8', intensity: 0.9 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The canopy lifts as the engine opens the way in, and comes down as it shuts it.
    doors: (ajar, parts) => doors(ajar, parts),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    reveal: false,
    flight: { view: 'windows', create: burn },
    monitor: { at: STATUS, reach: 3 },
  },
  // What the canopy, the boost and the roll are doing; the canopy at its turn; the engine with
  // what the ship is doing; then the cockpit.
  idle(t, parts, fittings, inner, drive = {}) {
    track(t, drive);
    canopy(parts);
    diffusers(parts, drive);
    inside.idle(t, inner, drive);
  },
};
