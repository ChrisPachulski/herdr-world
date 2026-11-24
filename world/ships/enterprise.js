// USS Enterprise: Constitution-class heavy cruiser. Modelled on the USS Enterprise NCC-1701
// (Star Trek, 1966-69). The contract every ship module keeps is written out in contract.md
// beside this file.
//
// Nobody walks aboard: the owner steps onto the transporter pad on the deck beside the ship and
// is beamed to the transporter room. This file puts together the hull and the inside from the
// files in enterprise/ beside it, each of which builds one part; plan.js there is the floor plan
// every part is placed by and how the rooms, built at true size, line up with the hull. It is
// flown from inside: the owner stays in the room, and warp and the system are seen on its screens
// (interior.flight).
import { build } from './enterprise/hull.js';
import { rooms } from './stock.js';
import { HULL, PADS, PORCH, HELM, SCREEN, BUDGET } from './enterprise/plan.js';
import * as transporter from './enterprise/transporter.js';
import * as bridge from './enterprise/bridge.js';
import * as turbolift from './enterprise/turbolift.js';
import * as quarters from './enterprise/quarters.js';
import * as engineering from './enterprise/engineering.js';
import * as sickbay from './enterprise/sickbay.js';
import { create as warp } from './enterprise/warp.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['transporter', transporter],
  ['bridge', bridge],
  ['turbolift', turbolift],
  ['quarters', quarters],
  ['engineering', engineering],
  ['sickbay', sickbay],
], { climb: 0.45, eye: 1.7, hull: HULL, pads: PADS, porch: PORCH, budget: BUDGET });

export default {
  id: 'enterprise',
  name: 'USS Enterprise',
  role: 'Constitution-class heavy cruiser',
  after: 'the USS Enterprise NCC-1701 (Star Trek)',
  accent: '#D5433A',
  paint: { hull: '#CDD1CC', plate: '#B3B8B4', dark: '#4A4F55', rough: 0.55 },
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#FFF0DA', intensity: 1.1 } },
  cockpit: transporter.cockpit,
  interior: {
    build: inside.inside,
    entry: 'beam',
    plan: inside.plan,
    controls: inside.controls,
    beam: transporter.beam,
    helm: { at: HELM.eye },
    door: { at: PADS.room.at },
    flight: { view: 'windows', create: warp, screen: SCREEN },
  },
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
  },
};
