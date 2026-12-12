// Bebop: a converted interplanetary fishing trawler. Modelled on the Bebop (Cowboy Bebop).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// She is walked into as the series has it: up the dock stair beside her port bow to the flight
// deck, across the lilac planking to the hangar gate in the face of the head, and in under its
// rolled-up slats to the hangar's ribbed vault where the Swordfish II, the Hammerhead and the
// Redtail stand; up the stair on the port side to the catwalk and along it to the bridge in the
// crown of the head, and into Jet's seat at the helm behind its three wheel-framed panes; or aft
// through the pathway tube to the living room, its couches, the TV and the bonsai, the kitchen off
// the tube. This file puts together the hull and the inside from the files in bebop/ beside it, each
// of which builds one part; plan.js there is the floor plan every part is placed by and how the
// rooms, built at GROW times the hull, line up with it. She is flown from inside: the owner stays
// aboard, and the hangar, the hyperspace gate jump and the system are seen through the bridge's
// glass (interior.flight).
import { build, doors as gateDoors, drive as driveHull, driveLevel, burn, PAINT, ACCENT } from './bebop/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, HULL_SEAT, BUDGET, MONITOR, CLIMB, EYE } from './bebop/plan.js';
import * as hangar from './bebop/hangar.js';
import * as living from './bebop/living.js';
import * as bridge from './bebop/bridge.js';
import { create as gateJump, shine } from './bebop/gate.js';
import { surfaces, merge, gateLight } from './bebop/kit.js';

// The steady burn in orbit (hull.js driveLevel), where the arrival's braking burn ends.
const ORBIT_BURN = driveLevel({ phase: 'orbit' }, 0);

// Every part of the inside, built in this order.
const inside = rooms([
  ['hangar', hangar],
  ['living', living],
  ['bridge', bridge],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// Only the bridge of the ship being flown receives the gate scene's light.
let lightInFlight;
function createJump(options = {}) {
  const effect = gateJump(options);
  return {
    ...effect,
    frame(p, camera, outbound = options.outbound ?? true) {
      effect.frame(p, camera, outbound);
      lightInFlight?.(shine(p, outbound));
    },
    get arrival() {
      return effect.arrival;
    },
    dispose() {
      lightInFlight?.();
      lightInFlight = undefined;
      effect.dispose();
    },
  };
}

export default {
  id: 'bebop',
  name: 'Bebop',
  role: 'Converted fishing trawler',
  after: 'the Bebop (Cowboy Bebop)',
  accent: ACCENT,
  paint: PAINT,
  build,
  gear: 'none',                                     // the dock and cradles stay behind, the keel is fixed
  // Where Jet sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: HULL_SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: HULL_SEAT.light },
  cockpit: hangar.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      parts.gateLight = gateLight(scene.getObjectByName('zone:bridge'));
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The hangar gate on the hull, and the same gate seen from inside with it.
    doors(ajar, parts, room) {
      gateDoors(ajar, parts);
      hangar.doors(ajar, room?.hangar ?? {}, parts);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the gate and the glass show from inside: the flight deck and the
    // bow past the sill, the bay's frames and the hood over the bridge.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown on the middle of the three blue screens hung over the bridge's
    // grid console.
    monitor: { at: MONITOR, reach: 6 },
    // Flown through the bridge's glass: her own flight deck and bow in what it shows, and the
    // hyperspace gate ahead, its lane and the far side.
    // Out of the gate and steadying on her path: her four nozzles' braking burn dying away from the
    // jump's full burn to orbit's steady one.
    flight: { view: 'windows', create: createJump, hull: true, dip: 0.08, arrivalBurn: (parts, progress) => burn(parts, ORBIT_BURN + (1 - ORBIT_BURN) * (1 - Math.min(1, Math.max(0, progress))) ** 2) },
  },
  // The inside's own motion; and the hull's, by what the ship is doing: the gate, the nozzles' glow
  // and the exhaust beams at a burn, the fin-tip lamps.
  idle(t, parts, fittings, inner, drive = {}) {
    driveHull(parts, drive, t);
    inside.idle(t, inner, drive);
    if (inner && drive.phase === 'jump') lightInFlight = inner.gateLight;
    else if (lightInFlight && lightInFlight === inner?.gateLight) {
      lightInFlight();
      lightInFlight = undefined;
    }
  },
};
