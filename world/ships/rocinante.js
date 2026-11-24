// Rocinante: Corvette-class light frigate, once the MCRN Tachi. Modelled on the Rocinante (The
// Expanse). The contract every ship module keeps is written out in contract.md beside this file.
//
// She stands on her tail on her berth, drive down and nose up, her decks stacked like a tower, the
// dock's gantry stair beside her port flank up to the crew airlock. The owner climbs the gantry, the
// airlock cycles, its doors part, and they walk through the chamber into the locker room; from there
// the ladder in the keel spine climbs through a hatch in every deck (the galley, the crew deck, the
// medical bay, ops) to the cockpit in the nose, and the crew lift beside it runs from the airlock
// deck to ops. The Tachi has no windows: Alex's crash couch faces the wall of displays in the
// sloping dorsal face, which carry the hull cameras' picture of what lies outside. This file
// puts together the hull and the inside from the files in rocinante/ beside it, each of which
// builds one part; plan.js there is the floor plan every part is placed by and how the rooms, built
// at GROW times the hull, line up with it. She is flown from inside: the owner stays aboard, and the
// Epstein burn with its flip and burn is seen on the cockpit's displays (interior.flight).
import { build, doors, burn, SEAT, PAINT, ACCENT } from './rocinante/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, SCREEN, MONITOR, EYE, CLIMB } from './rocinante/plan.js';
import { surfaces, merge } from './rocinante/kit.js';
import { create as burnFlight } from './rocinante/burn.js';
import * as spine from './rocinante/spine.js';
import * as hatch from './rocinante/hatch.js';
import * as helm from './rocinante/helm.js';
import * as lower from './rocinante/lower.js';
import * as mid from './rocinante/mid.js';
import * as cockpit from './rocinante/cockpit.js';

// Every part of the inside, built in this order: the decks' shared structure first, then what is
// built on them.
const inside = rooms([
  ['spine', spine],
  ['hatch', hatch],
  ['helm', helm],
  ['lower', lower],
  ['mid', mid],
  ['cockpit', cockpit],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// How the drive glows as the ship is flown: cold on her berth, lighting as she lifts on a low burn,
// white through the burn, banked as she coasts.
function driveLevel(drive, t) {
  const flight = Math.min(1, Math.max(0, drive.flight ?? 0));
  switch (drive.phase) {
    case 'lift': return 0.5 * flight;
    case 'jump': return 1;
    case 'drop': return 0.5 + 0.5 * flight;
    case 'orbit': return 0.08 + 0.02 * Math.sin(t * 1.1);
    case 'land': return 0.5 * Math.min(1, flight / 0.6);
    default: return 0;
  }
}

export default {
  id: 'rocinante',
  name: 'Rocinante',
  role: 'Corvette-class light frigate',
  after: 'the Rocinante (The Expanse)',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The airlock's outer doors on the hull, and both pairs inside with them.
    doors(ajar, parts, room) {
      doors(ajar, parts);
      hatch.doors(ajar, room?.hatch ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // Nothing of the hull is seen from inside: the airlock looks out over the dock, and the
    // cockpit's displays show what the hull cameras see, as if the hull were not there.
    hullInView: false,
    reveal: false,
    // The list of sessions is shown on the plot in ops, and put away once the owner walks off.
    monitor: { at: MONITOR, reach: 7 },
    // Flown on the cockpit's displays (the world's 'windows' view: each display carries what the
    // eye would see through the hull there, the hull cameras' picture), the forward telescope on
    // the dash and the plot table in ops, and nosed down over the planet as she coasts so its limb
    // curves across the displays.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: false, dip: 0.12 },
  },
  // The inside's own motion; and the hull's: the drive's glow by what the ship is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    burn(parts, driveLevel(drive, t));
  },
};
