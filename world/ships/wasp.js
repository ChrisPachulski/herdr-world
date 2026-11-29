// Wasp: one-seat runabout. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// A slim pod deepest at the one seat, a waist behind the cockpit narrowing into a tail boom with
// one fin, a one-piece canopy hinged along its back edge, and a cross beam behind the cockpit
// swept forward to an engine nacelle at each end, the yellow on its cowls and fin earning the name.
// F, a click or B on it is a short dip to dark and the owner sits in the one seat with the canopy
// shut over them (interior.boardingArea): standing anywhere in the tub with the canopy down would
// put the head through it. The climb up the short hook-on ladder on the port side, canopy lifting
// on its back hinge, is kept in wasp/boarding.js but no longer played.
// Aft of the sill a step down leads onto the wing walk, where the avionics hatch behind the seat
// opens, and out along the beam to the port engine, whose cowl lifts. This file puts together the hull and the inside from the files in wasp/ beside it;
// plan.js there is the floor plan every part is placed by, in the hull's own coordinates. It is
// flown from the seat: the throttles light both engines, and the burn to the planet is seen round
// the canopy with the nacelles in its corners (interior.flight).
import { build as hull } from './wasp/hull.js';
import { build as aboard } from './wasp/aboard.js';
import { build as markings } from './wasp/markings.js';
import * as cockpit from './wasp/cockpit.js';
import * as bays from './wasp/bays.js';
import { doors, ABOARD } from './wasp/boarding.js';
import { create as burn, plumes, engines } from './wasp/burn.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS } from './wasp/plan.js';
import { PAL, PAINT } from './wasp/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['cockpit', cockpit],
  ['bays', bays],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: { ...PORCH, aboard: ABOARD }, budget: BUDGET });

// The hull and everything on it: the shape, the way aboard, the markings, the bays' lids and the
// nose bay, the plumes. Each gives its own moving parts by name (design.md).
function build(g, m) {
  return { ...hull(g, m), ...aboard(g, m), ...markings(g, m), ...bays.outside(g, m), ...plumes(g, m) };
}

export default {
  id: 'wasp',
  name: 'Wasp',
  role: 'One-seat runabout',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: '#FFE2A8', intensity: 0.8 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The release, the latches and the canopy on the hull, and the canopy in the room with them.
    doors: (ajar, parts, room) => doors(ajar, parts, room),
    // Boarded straight into the seat, the canopy shut: standing on the seat pan would put the head through it.
    boardingArea: () => 'helm',
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    // The cockpit is open to the hangar all round: from the ladder, the doorway shows the room's
    // window live, so it never stands out as a dark slab against the hangar behind the canopy.
    glass: true,
    // From the wing walk and the beam the eye is out past the doorway: nothing is drawn in it there.
    openAir: true,
    reveal: false,
    flight: { view: 'windows', create: burn },
    monitor: { at: STATUS, reach: 3 },
  },
  // The engines, lamps and ground kit with what the ship is doing; the hull's lid and cowl with
  // the bays'; then each part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    engines(parts, drive, inner);
    bays.follow(parts, inner?.bays, drive);
    inside.idle(t, inner, drive);
  },
};
