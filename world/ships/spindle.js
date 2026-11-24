// Spindle: archive ship. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// A needle-nosed spine threaded through five platters on a lit core, three engines at the tail,
// two skids. A lift pad drops from the belly on three lit threads, just forward of the first
// platter. The owner steps onto it and rides it up, the eye open all the way, into the vestibule
// at the head of the lift: three steps up forward to the cockpit under the canopy, where the
// pilot's seat faces the panel; aft through a ring frame, the archive, one bay to each platter;
// and at the tail, behind a hatch, the core room. This file puts together the hull and the inside
// from the files in spindle/ beside it, each of which builds one part; plan.js there is the floor
// plan every part is placed by and how the rooms, built at true size, line up with the hull, built
// at three quarters. It is flown from inside: the owner stays aboard, and the hangar, the jump and
// the system are seen through the canopy (interior.flight); the hull answers the flight with its
// platters, its core, its engines and its lift thrusters (flight.js levels).
import { build, hang, look, PAINT, ACCENT } from './spindle/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, SCREEN, MONITOR, EYE, CLIMB, DROP, F, toShip } from './spindle/plan.js';
import { surfaces, merge } from './spindle/kit.js';
import { create as jump, levels } from './spindle/flight.js';
import * as lift from './spindle/lift.js';
import * as vestibule from './spindle/vestibule.js';
import * as cockpit from './spindle/cockpit.js';
import * as archive from './spindle/archive.js';
import * as core from './spindle/core.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['lift', lift],
  ['vestibule', vestibule],
  ['cockpit', cockpit],
  ['archive', archive],
  ['core', core],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The lamp that lights the cockpit from the seat.
const LIGHT = { color: '#FFE9C8', intensity: 0.9 };

// Where the pilot sits in the hull, for the view from the seat before anyone is inside.
const SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), light: LIGHT };

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => p * p * (3 - 2 * p);

// The hull's pad: lowered to the deck as the doors open, and carried up and down with the room's
// pad, so from outside it is stowed while the owner is up in the ship and down while they ride it
// down or stand on it.
function settle(parts, room) {
  const up = room?.lift?.pad ? clamp(room.lift.pad.position.y / F) : 0;
  hang(parts, DROP * smooth(clamp(parts.ajar ?? 0)) * (1 - up));
}

export default {
  id: 'spindle',
  name: 'Spindle',
  role: 'Archive ship',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: LIGHT },
  cockpit: inside.cockpit,
  interior: {
    // Every file builds in the shared materials of kit.js; those that never change are joined zone
    // by zone, so each zone is drawn in a few calls.
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The pad: the hull's lowered or stowed, and the room's told.
    doors(ajar, parts, room) {
      if (!parts) return;
      parts.ajar = ajar;
      lift.doors(ajar, room?.lift);
      settle(parts, room);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the lift's window planes and the canopy show: the belly, the
    // platters and the nose; the hull's own pad and threads are left out of pictures taken from
    // the lift's column (hull.js).
    hullInView: true,
    // The pad's open sides show the hangar live through the doorway from outside.
    glass: true,
    reveal: false,
    // The list of sessions is shown on the cockpit's centre screen, and put away once the owner
    // walks off.
    monitor: { at: MONITOR, reach: 6 },
    flight: { view: 'windows', create: jump, screen: SCREEN, hull: true, dip: 0.08 },
  },
  // The inside's own motion; the hull's pad with the room's; and the hull's platters, core,
  // engines and lift thrusters by what the ship is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    settle(parts, inner);
    look(parts, levels(drive, t));
  },
};
