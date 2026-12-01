// Endurance: ring ship. Modelled on the Endurance (Interstellar).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into as the film's crew come aboard, from the craft in: up the gantry stair behind
// the ring to the Ranger docked across the hub's aft face, through the hatch in its top into its
// airlock, with its cockpit forward and the pilot's seat facing the wide low window; through the
// docking hatch into the hub's white-tiled tube, down the ladder in the spoke to the habitat module at
// the bottom of the wheel, and round the ring on the level through round hatchways in the order the
// deck plans give: the crew quarters beside the ladder's foot one way; the other way the tunnel past
// an engine and a landing pod to the cryo-lab, and the corridor past the next pod and engine to the
// command module opposite the spoke, its flight deck and its comms room. This file puts together
// the hull and the inside from the files in endurance/ beside it, each of which builds one part;
// plan.js there is the floor plan every part is placed by and how the rooms, built at GROW times the
// hull, line up with it. design.md records the frame measurements and builder handoff. It is
// flown from inside: the owner stays aboard, and the hangar, the run through the wormhole and the
// system are seen through the cockpit's window (interior.flight).
import { build as hull, turn, PAINT, ACCENT } from './endurance/hull.js';
import * as boarding from './endurance/boarding.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, HULL_SEAT, BUDGET, LAYOUT, SCREEN, CLIMB, EYE, inRooms } from './endurance/plan.js';
import * as command from './endurance/command.js';
import * as dock from './endurance/dock.js';
import * as habitat from './endurance/habitat.js';
import * as lab from './endurance/lab.js';
import { create as wormhole } from './endurance/wormhole.js';
import { surfaces, merge } from './endurance/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['command', command],
  ['dock', dock],
  ['hab', habitat],
  ['lab', lab],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The materials used to batch the static fittings in each room.
let fixedMaterials;

// The hull, told where the rooms lie in it, so that from inside them its walked modules are left
// out of what the windows show; and the gantry and the Ranger's hatch.
function build(g, m) {
  const parts = hull(g, m);
  parts.view.within = inRooms;
  Object.assign(parts, boarding.build(g, parts.body, parts.hatch));
  return parts;
}

export default {
  id: 'endurance',
  name: 'Endurance',
  role: 'Interstellar ring ship',
  after: 'the Endurance (Interstellar)',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: HULL_SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: HULL_SEAT.light },
  cockpit: boarding.cockpit,
  gear: 'none',
  interior: {
    // Every file builds in the shared materials of kit.js; those that never change are joined zone
    // by zone, so each room is drawn in a few calls.
    build(scene, m) {
      const parts = inside.inside(scene, m);
      fixedMaterials ??= new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, fixedMaterials);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The hatch on the Ranger's top, and whatever the airlock hangs on its side of it.
    doors(ajar, parts, room) {
      boarding.doors(parts, ajar);
      command.doors?.(ajar, room?.command ?? {}, parts);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the hatch and the windows show from inside: the platform past the
    // sill, the ring and the hub through the cockpit's and the modules' windows.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown by the comms room's monitor, and put away once the owner walks
    // away from it.
    monitor: { at: LAYOUT.monitor, reach: 6 },
    // Flown through the cockpit's window: the hull in what it shows, and on the flight deck's
    // screen the wheel from the outside camera. In orbit it flies top away from the planet, nose
    // down, so the planet's edge stands in the window.
    flight: { view: 'windows', create: wormhole, screen: SCREEN, hull: true, dip: 0.1 },
  },
  // The ring turns at the spin readout's rate while she is in orbit, seen from outside and on the
  // flight deck's screen: this hull and the one the world builds to show her in orbit. The rooms
  // turn with it, so from inside the hull stays still. The engines burn as she lifts away (the
  // flight's phase).
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    turn(parts, t, inner?.command?.rpm ?? 0, drive.outside === 'orbit', (drive.phase ?? 'docked') !== 'docked', drive.phase);
    if (fittings?.spinner && parts?.view) fittings.spinner.rotation.z = parts.view.angle;
  },
};
