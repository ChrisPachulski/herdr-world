// Lancer: interceptor. An original design.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// A single-seat space interceptor: a needle nose, canards over two side intakes, forward-swept
// wings with a cannon at each tip, one fin in the Lancer's red and one big engine. It is walked
// into from beside it and climbed into, as a fighter is: a door in the port flank swings open on its
// aft edge, the boarding ladder slides out of its well, hooks its step plate over the sill and
// telescopes down to the deck, and the canopy swings up and over on its starboard hinge. The owner
// climbs the ladder, crosses the open side of the canopy onto the port sill, takes the grab handle
// on the windscreen arch and climbs down into the one seat; the canopy comes down over them. F, a
// click or B on it from the deck is a short dip to dark and the owner sits in the seat with the
// canopy shut over them (interior.boardingArea): standing on the sill, just inside the doorway,
// would put the head through the shut canopy.
//
// This file puts together the hull and the cockpit from the files in lancer/ beside it, each of
// which builds one part; plan.js there is the floor plan and the measurements every part is placed
// by, in the hull's own coordinates, and kit.js the materials and fittings they share. It is flown
// from the seat: the burner lights as it lifts off the berth, the hangar goes past the canopy bow,
// and the climb out to the planet is seen through the glass, the Lancer's own nose and wings in view
// all the way (interior.flight).
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, SCREEN, LAMP } from './lancer/plan.js';
import { PAL, PAINT, fill } from './lancer/kit.js';
import * as hull from './lancer/hull.js';
import * as bays from './lancer/bays.js';
import * as berth from './lancer/berth.js';
import * as boarding from './lancer/boarding.js';
import * as burn from './lancer/burn.js';
import * as cockpit from './lancer/cockpit.js';
import * as seat from './lancer/seat.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['cockpit', cockpit],
  ['seat', seat],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull: each file's share of it, kept under the file's own name so no two parts' names meet.
// What is seen of the cockpit through the shut glass from outside is the cockpit's and the seat's.
function build(g, m) {
  return {
    hull: hull.outside(g, m),
    bays: bays.outside(g, m),
    berth: berth.outside(g, m),
    boarding: boarding.outside(g, m),
    flight: burn.outside(g, m),
    cockpit: cockpit.outside?.(g, m) ?? {},
    seat: seat.outside?.(g, m) ?? {},
  };
}

export default {
  id: 'lancer',
  name: 'Lancer',
  role: 'Interceptor',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: LAMP.color, intensity: 0.8 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The door, the ladder and the canopy on the hull, and the room's canopy with them.
    doors: (ajar, parts, room) => {
      boarding.doors(ajar, parts?.boarding);
      cockpit.doors?.(ajar, room?.cockpit, parts);
    },
    // Boarded straight into the seat, the canopy shut: standing on the sill would put the head through it.
    boardingArea: () => 'helm',
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    glass: true,                           // the doorway shows the room's window live, so the hangar and the raised canopy show over the open cockpit
    reveal: false,
    flight: { view: 'windows', create: burn.create, hull: true, screen: SCREEN, dip: 0.1 },
    monitor: { at: STATUS, reach: 3 },
  },
  // The engine with what the ship is doing; each part of the hull that moves (the canards and
  // elevons, the gear doors, the lamps); then each part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    fill(drive.outside === 'orbit' ? 0 : 1);
    burn.engine(parts?.flight, drive);
    hull.idle?.(t, parts?.hull, drive);
    bays.idle?.(t, parts?.bays, drive);
    berth.idle?.(t, parts?.berth, drive);
    inside.idle(t, inner, drive);
  },
};
