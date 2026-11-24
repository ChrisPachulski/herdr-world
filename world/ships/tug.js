// Tug: forge tug. An original design. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// A short, deep, heavy working craft: a flat dark deck on a deep hull on four splayed legs, the cab
// on the starboard bow, the deckhouse behind it, the long orange furnace tank along the port side
// with the grapple arm on its turret in front of it, holding a hot billet over the bow, and the
// towing winch on the working deck aft. It is walked into: up the stair on the bow, aft along the
// catwalk between the cab and the arm's turret, and in through the cab door, which swings open
// on its aft edge and lies back along the deckhouse wall. Boarding makes that climb without a
// stop, nothing asked: the owner arrives on the landing square before the door as it opens, and
// walks straight in; Esc sets them down on the hangar deck. Behind the cab are the mess, the bunk
// room and the companionway down to the engine room under the working deck. It is flown from the
// helm seat in the cab: the lift on its belly thrusters and the burn up to the work are seen
// through the cab's windows and on the arm camera (interior.flight).
//
// This file puts the ship together from the files in tug/ beside it; plan.js there is the floor
// plan every part is placed by, in the hull's own coordinates.
import { build, motion, doors } from './tug/outside.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, SCREEN } from './tug/plan.js';
import { PAINT, ACCENT } from './tug/kit.js';
import * as boarding from './tug/boarding.js';
import * as cab from './tug/cab.js';
import * as quarters from './tug/quarters.js';
import * as engines from './tug/engines.js';
import { create as flight } from './tug/flight.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['boarding', boarding],
  ['cab', cab],
  ['quarters', quarters],
  ['engines', engines],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

export default {
  id: 'tug',
  name: 'Tug',
  role: 'Forge tug',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#FFD8A8', intensity: 1.1 } },
  cockpit: (g, m, parts) => inside.cockpit(g, m, parts),
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The cab door on the hull, and the room's side of it with it.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      boarding.inner(ajar, room?.boarding);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    glass: true,                                    // the cab's windows show the hangar live through the open door from outside
    hullInView: true,
    reveal: false,
    flight: { view: 'windows', create: flight, hull: true, screen: SCREEN },
    monitor: { at: STATUS, reach: 4 },
  },
  // The engines, the arm and the hull's lamps with what the ship is doing; then each part of the
  // inside.
  idle(t, parts, fittings, inner, drive = {}) {
    motion(t, parts, inner, drive);
    inside.idle(t, inner, drive);
  },
};
