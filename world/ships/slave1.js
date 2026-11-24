// Slave I: Firespray-31 patrol and attack craft. Modelled on Slave I (Star Wars).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It lies on its berth as it lands in the films, on its back face, the broad red end toward the
// aisle and the narrow tip toward the hangar wall. It is walked into up the long lit ramp that
// runs down the tail between the skirt's two lobes, through the lit doorway at its head under the
// fuselage, along the passage of dark machinery into the hold in the broad end, past the cages
// and the captive in carbonite, and up the ladder into the cockpit pod, where two seats sit side
// by side under the canopy's arch. This file puts together the hull and the inside from the files
// in slave1/ beside it, each of which builds one part; plan.js there is the floor plan and the
// envelope every part is placed by. The rooms are built at true size in the hull's own
// coordinates.
//
// It is flown from inside: the owner stays in the cockpit, and the hangar, the jump to hyperspace
// and the system are seen through the canopy (interior.flight). Taking off, the hull swings up
// from lying on its back face to standing on its tip, the broad end leading and its three
// exhausts burning white-orange, while the cockpit, a level room the hull turns about, stays
// level; landing, it swings back (slave1/flight.js).
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET } from './slave1/plan.js';
import * as hull from './slave1/hull.js';
import * as gear from './slave1/gear.js';
import * as hold from './slave1/hold.js';
import * as cockpit from './slave1/cockpit.js';
import { stance, create, afloat } from './slave1/flight.js';
import { doors } from './slave1/boarding.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['hold', hold],
  ['cockpit', cockpit],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// Where the pilot sits, and the one lamp that lights the cockpit: dim and cool, as the two white
// strips in its roof light it (frame 27).
const SEAT = { eye: HELM.eye, look: HELM.look, light: { color: '#DDE2EA', intensity: 0.7 } };

// The hull: the skin (hull.js), then what is fitted to it (gear.js), into the same group. The
// parts the swing, the doors and the burn move are both files' together.
function build(g, m) {
  const skin = hull.build(g, m) ?? {};
  const fitted = gear.build(g, m, skin) ?? {};
  return afloat(g, { ...skin, ...fitted, body: g });
}

export default {
  id: 'slave1',
  name: 'Slave I',
  role: 'Firespray-31 patrol and attack craft',
  after: 'Slave I, the Firespray-31 (Star Wars)',
  accent: '#5A2219',
  paint: { hull: '#5F6B52', plate: '#4A5640', dark: '#2A2C29', rough: 0.85, metal: 0.05 },
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: hold.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors: (ajar, parts, room) => doors(ajar, parts, room),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: { view: 'windows', create },
    monitor: { at: HELM.eye, reach: 6 },
  },
  // The swing, kept by the room through the whole flight, then every part of the inside; each
  // part reads how far the hull has swung from the room's `stand`.
  idle(t, parts, fittings, inner, drive = {}) {
    const k = stance(t, parts, drive, inner ?? parts);
    if (inner) inner.stand = k;
    inside.idle(t, inner, drive);
  },
};
