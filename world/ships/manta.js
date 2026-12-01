// Manta: flying-wing trader. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// A boarding ladder slides out of the wing's leading edge beside the nose and swings down to the
// deck; the owner climbs onto the wing, walks aft up the painted walkway along the root while the
// canopy tips up on its back hinge, steps over the sill onto the console's step plate and down
// into the cockpit well, and sits low in the hump with the wing spreading out on both sides.
// Behind the seat a hatch and a steep companion lead down to the quarters (bunk, lockers, galley),
// aft through the airlock into the hold, and the hold's ramp lowers between the engine pairs.
//
// This file puts together the hull and the inside from the files in manta/ beside it, each of which
// builds one part; plan.js there is the floor plan every part is placed by and the measures of the
// hull. The rooms are in the hull's own coordinates. It is flown from the seat: the hangar, the
// burn to the planet and the system are seen through the canopy, the Manta's own wing with them
// (interior.flight); its four engines spool up as it lifts nose first off the berth.
import { hinge, rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, STATUS, BUDGET, PIVOT_Z, DOOR } from './manta/plan.js';
import { PAL, PAINT, LAMPS } from './manta/kit.js';
import * as hull from './manta/hull.js';
import * as gear from './manta/gear.js';
import * as boarding from './manta/boarding.js';
import * as cockpit from './manta/cockpit.js';
import * as quarters from './manta/quarters.js';
import * as hold from './manta/hold.js';
import * as flight from './manta/flight.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['boarding', boarding],
  ['cockpit', cockpit],
  ['quarters', quarters],
  ['hold', hold],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull, its gear, the way in and the burn, in a body that pitches about the main wheels as the
// ship lifts.
function build(g, m) {
  const pivot = hinge(g, 0, 0, PIVOT_Z);
  const body = hinge(pivot, 0, 0, -PIVOT_Z);
  const { made, ...outside } = hull.build(body, m);    // the hull as Blender models it, and what is drawn on it
  return { pivot, body, ...outside, ...gear.build(body, made), ...boarding.buildHull(body, made), ...flight.build(body, g) };
}

export default {
  id: 'manta',
  name: 'Manta',
  role: 'Flying-wing trader',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: LAMPS.flood, intensity: 0.8 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The ladder out and down and the canopy up, on the hull and in the room.
    doors: (ajar, parts, room) => boarding.doors(ajar, parts, room),
    helm: { at: HELM.eye },
    door: { at: DOOR },
    keepHull: true,
    hullInView: true,
    reveal: false,
    flight: { view: 'windows', create: flight.create, hull: true },
    monitor: { at: STATUS, reach: 4 },
  },
  // The burn and the nose coming up with what the ship is doing; the ramp lowered as the hold has
  // it, and shut in flight; the well and hold as seen from outside put away while the owner is in
  // the rooms; then every part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    flight.engines(drive);
    flight.pose(parts, drive);
    const docked = (drive.phase ?? 'docked') === 'docked';
    hull.rampTo(parts, docked ? inner?.hold?.ramp ?? 0 : 0);
    if (parts?.well) parts.well.visible = !drive.zone;
    inside.idle(t, inner, drive);
  },
};
