// Mule: cargo hauler. An original design: a flying crane for space, a slim spine carried high on
// four splayed legs with six cargo pods hung under it in two rows, the cab forward and low at the
// spine's root. Nose toward +z, landing gear on y = 0. The contract every ship module keeps is
// written out in contract.md beside this file. The owner walks under the nose, the crew stair
// swings down from the cab's belly, they climb through the hatch and take the seat in the cab.
//
// This file puts together the hull and the inside from the files in mule/ beside it; plan.js
// there is the floor plan every part is placed by, in the hull's own coordinates, and kit.js the
// materials and fittings they share. It is flown from inside: the lift-off on its four lift
// thrusters and the long burn out to the planet are seen through the cab's windows and on the
// load station's hook camera (interior.flight).
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, SCREEN } from './mule/plan.js';
import { ACCENT, PAINT, bake } from './mule/kit.js';
import { build } from './mule/body.js';
import { create as burn, engines } from './mule/flight.js';
import { hoist } from './mule/cargo.js';
import * as stair from './mule/stair.js';
import * as cab from './mule/cab.js';
import * as crew from './mule/crew.js';
import * as hold from './mule/hold.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['stair', stair],
  ['cab', cab],
  ['crew', crew],
  ['hold', hold],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The inside, each zone's fixed meshes then joined by finish so a zone is drawn in a few calls.
function room(scene, m) {
  const parts = inside.inside(scene, m);
  for (const zone of scene.children) if (zone.userData.zone) bake(zone);
  return parts;
}

export default {
  id: 'mule',
  name: 'Mule',
  role: 'Cargo hauler',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#FFE6C4', intensity: 1.1 } },
  cockpit: (g, m, parts) => inside.cockpit(g, m, parts),
  interior: {
    build: room,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The crew stair on the hull and the same stair seen from the landing, moved together.
    doors: (ajar, parts, own) => stair.doors(ajar, parts, own?.stair),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    reveal: false,
    flight: { view: 'windows', create: burn, hull: true, screen: SCREEN, dip: 0.1 },
    monitor: { at: STATUS, reach: 6 },
  },
  // The lift thrusters, the engines, the beacon and the pods with what the ship is doing; then
  // each part of the inside; then P2 on the hoist, where the load station's lever has it.
  idle(t, parts, fittings, inner, drive = {}) {
    engines(parts, drive, t);
    inside.idle(t, inner, drive);
    hoist(parts, inner?.crew?.hoist?.p ?? 0);
  },
};
