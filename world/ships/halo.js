// Halo: ring scout. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// A long slim spine with a one-seat canopy on it, ahead of one big ring of airfoil section
// standing round the spine like a halo, held on four spokes, with a thruster pod on the ring's
// outside at the top, bottom and either side, a ring engine at each diagonal on its trailing edge,
// and the main engine at the end of the spine. It stands on a nose leg under the spine and two
// splayed legs off the ring's lower arc.
//
// It is walked into and climbed into, as a fighter is. The owner walks down the port side as the
// ring towers over the spine; a ladder slides out of a bay in the spine's port flank and its six
// nested sections telescope down to the deck. They climb it, look back over the spine through the
// ring from the top rung, the canopy (hinged on its back lower edge) lifts, and they step across
// the sill step, in over the sill and down into the seat; the canopy closes over them. F, a click
// or B on it from the deck is a short dip to dark and the owner sits in the seat with the canopy
// shut over them (interior.boardingArea): standing on the ledge or the seat cushion, the only floors
// inside, would put the head through the shut canopy. This file puts together the hull and the
// cockpit from the files in halo/ beside it; plan.js there is the floor plan every part is placed
// by, in the hull's own coordinates. It is flown from the seat: the lift jets under the ring's pods
// raise it off the berth, its ring engines and main engine burn it out of the hangar, and the run
// to the planet is seen through the canopy (interior.flight), the Halo's own nose in view all the
// way.
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS } from './halo/plan.js';
import { PAL, PAINT } from './halo/kit.js';
import * as model from './halo/model.js';
import * as boarding from './halo/boarding.js';
import * as hull from './halo/hull.js';
import * as ring from './halo/ring.js';
import * as engines from './halo/engines.js';
import * as canopy from './halo/canopy.js';
import * as cockpit from './halo/cockpit.js';
import { create as flight } from './halo/flight.js';

// The parts of the hull, built in this order: the Blender model first, since its nodes are the
// canopy's and the bay door's hinges, the vanes and the legs the parts after it move.
const OUTSIDE = [model, boarding, hull, ring, engines, canopy];

// Every part of the inside, built in this order.
const inside = rooms([
  ['boarding', boarding],
  ['cockpit', cockpit],
  ['canopy', canopy],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

function build(g, m) {
  const parts = {};
  for (const part of OUTSIDE) Object.assign(parts, part.outside(g, m, parts) ?? {});
  return parts;
}

export default {
  id: 'halo',
  name: 'Halo',
  role: 'Ring scout',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: '#D6ECFF', intensity: 0.9 } },
  // Outside, round the hull while boarding: the cockpit's light in the doorway.
  cockpit: (g, m, parts) => {
    boarding.entry(g, m, parts);
    return inside.cockpit(g, m, parts);
  },
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The ladder, the sill step and the canopy on the hull, the room's canopy with it, and
    // whatever else each part moves with the doors.
    doors: (ajar, parts, room) => {
      boarding.doors(ajar, parts, room);
      boarding.shine(ajar, parts);
      for (const part of OUTSIDE) part.swing?.(ajar, parts, room);
    },
    // Boarded straight into the seat, the canopy shut: standing on the ledge or the cushion would put the head through it.
    boardingArea: () => 'helm',
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    // The canopy is all glass: from the porch, the room's canopy panes in the doorway show the
    // hangar live, not a stale picture.
    glass: true,
    reveal: false,
    flight: { view: 'windows', create: flight, hull: true, dip: 0.1 },
    monitor: { at: STATUS, reach: 3 },
  },
  // Each part of the hull with what the ship is doing (the engines dark on the berth, lit as it
  // flies); then each part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    for (const part of OUTSIDE) part.motion?.(t, parts, drive);
    inside.idle(t, inner, drive);
  },
};
