// Millennium Falcon: YT-1300 light freighter. Modelled on the Millennium Falcon (Star Wars).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its ramp. This file puts together the hull and the inside from the files
// in falcon/ beside it, each of which builds one part; plan.js there is the floor plan every part
// is placed by, every area and doorway of it, and how the rooms, built at true size, line up with
// the hull, built at three quarters. It is flown from inside: the owner stays in the room, and the
// hangar, the jump to lightspeed and the system are seen through the canopy (interior.flight).
// flight.js lights the sublight drive and vents the steam as the ship lifts and lands, and flares
// the drive for the jump seen from outside. The jump is the one every Star Wars ship makes, The
// Phantom Menace's, which lightspeed.js holds for all of them.
import { build as hull } from './falcon/hull.js';
import * as flight from './falcon/flight.js';
import { rooms } from './stock.js';
import { ROOM_PLAN, HELM, SEAT, AREAS, DOORWAYS } from './falcon/plan.js';
import { HULL_PAINT } from './falcon/kit.js';
import * as ramp from './falcon/ramp.js';
import * as cockpit from './falcon/cockpit.js';
import * as hold from './falcon/hold.js';
import * as turrets from './falcon/turrets.js';
import * as smuggling from './falcon/smuggling.js';
import * as quarters from './falcon/quarters.js';
import { create as lightspeed } from './falcon/lightspeed.js';

// Every part of the inside, built in this order, each with the areas and doorways the plan gives
// it.
const part = (name, piece) => [name, { ...piece, AREAS: AREAS[name], DOORWAYS: DOORWAYS[name] }];
const inside = rooms([
  part('ramp', ramp),
  part('cockpit', cockpit),
  part('hold', hold),
  part('turrets', turrets),
  part('smuggling', smuggling),
  part('quarters', quarters),
], ROOM_PLAN);

// The hull, and the drive's burn and the steam built onto it.
function build(g, m) {
  const parts = hull(g, m);
  ramp.buildBoardSides(parts.ramp, m);
  Object.assign(parts, flight.build(g, parts, ramp.doors));
  return parts;
}

export default {
  id: 'falcon',
  name: 'Millennium Falcon',
  role: 'YT-1300 light freighter',
  after: 'the Millennium Falcon (Star Wars)',
  accent: '#A6452E',
  paint: HULL_PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the cockpit pod before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors: flight.requestRamp,
    helm: { at: HELM.eye },
    door: { at: ROOM_PLAN.threshold.room },
    keepHull: true,
    reveal: false,
    flight: { view: 'windows', create: lightspeed, burn: flight.burn, watchBurn: 'stern', stretch: false, burst: false },
  },
  idle(t, parts, fittings, inner, drive = {}) {
    flight.idle(t, parts, drive);
    inside.idle(t, inner, drive);
  },
};
