// Serenity: Firefly-class transport. Modelled on Serenity (Firefly).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// She is walked into up her cargo ramp, as the show has it: the ramp drops from the face of the
// belly under the neck and runs its tread out to the deck; the owner walks up it into the bay,
// through the small oval door under the aft catwalk into the common area, up the steep port stair
// to the aft hall, up the stair into the galley, through its fore door and up five steps into the
// foredeck hall, up three more onto the bridge and into the pilot's seat, the right-hand one of the
// two, where the toy dinosaurs stand on the console. This file puts together the hull and the
// inside from the files in serenity/ beside it, each of which builds one part; plan.js there is
// the floor plan every part is placed by and how the rooms, built at GROW times the hull, line up
// with it, and lines.js the hull's lines the rooms are fitted to. She is flown from inside: the
// owner stays aboard, and the hangar, the full burn and the system are seen through the bridge's
// glass (interior.flight).
import { build as hull, PAINT, ACCENT } from './serenity/hull.js';
import { SEAT } from './serenity/lines.js';
import { landRunner, lower } from './serenity/ramp.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, LAYOUT, SCREEN, CLIMB, EYE, fittedPlan } from './serenity/plan.js';
import * as cargo from './serenity/cargo.js';
import * as galley from './serenity/galley.js';
import * as infirmary from './serenity/infirmary.js';
import * as bridge from './serenity/bridge.js';
import { create as burnFlight, fitCoast, idle as flightIdle, watchedBurn } from './serenity/burn.js';
import { mergeSurfaces } from './serenity/kit.js';

function buildCargo(context) {
  const parts = cargo.build(context);
  landRunner(context.zones.bay);
  return parts;
}

const builders = [['cargo', { ...cargo, build: buildCargo }], ['galley', galley], ['infirmary', infirmary], ['bridge', bridge]];
const fitted = new Set(builders.flatMap(([, piece]) => piece.FITTED ?? []));
const pieces = builders.map(([name, piece]) => [name, { ...piece, ...fittedPlan(name, fitted) }]);
const inside = rooms(pieces, { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

function build(group, materials) {
  const parts = hull(group, materials);
  fitCoast(group, parts);
  return parts;
}

export default {
  id: 'serenity',
  name: 'Serenity',
  role: 'Firefly-class transport',
  after: 'Serenity (Firefly)',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      mergeSurfaces(scene);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The ramp on the hull, and the inner doors in the bay with it.
    doors(ajar, parts, room) {
      lower(parts, ajar);
      cargo.doors(ajar, room?.cargo ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway and the glass show from inside: the ramp and its rams
    // past the sill, the struts round the bridge's panes.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown by the console on the bridge, and put away once the owner walks
    // back down the hall.
    monitor: { at: LAYOUT.monitor, reach: 6 },
    // Flown through the bridge's glass: her hull in what it shows, and on the aft monitor her spine
    // and the drive behind it.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: true, burn: watchedBurn, watchBurn: 'stern', orbitEffects: flightIdle,
      dockedPicture: { interval: 140, scale: 0.82, portalZone: 'bay' } },
  },
  // The inside's own motion; and the hull's: the drive's glow and the engine pods' turn, by what the
  // ship is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    if (!parts?.sortieOwnsDrive) flightIdle(t, parts, drive);
  },
};
