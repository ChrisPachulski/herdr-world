// Twinhull: catamaran shuttle. An original design.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// Two tall hulls side by side, each with its painted stripe, joined over most of their length by the
// bridge, whose underside is the tall arched tunnel between them; the pilot flies from a pod on the
// bridge under a glass canopy. The owner walks in between the two bows, into the tunnel, where the
// airstair swings down from the bridge's belly (hinged at its aft end, its foot coming to rest on the
// deck); they climb it into the lit ramp bay, climb the ladder up through the floor hatch beside the
// pilot's seat, and sit down under the bubble. This file puts together the hull and the inside from
// the files in twinhull/ beside it, each of which builds one part; plan.js there is the floor plan
// every part is placed by, at true size, so a point of the hull is the same point of the room. She is
// flown from inside: the owner stays aboard, and the hangar, the lift-off on her keels' nozzles, the
// burn and the system are seen through the canopy and the aft windows (interior.flight).
import { build, burn, thrust, doors, idle as hullIdle, IDLE, SEAT } from './twinhull/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, LAYOUT, SCREEN, CLIMB, EYE, seesInto } from './twinhull/plan.js';
import { PAINT, ACCENT, surfaces, join } from './twinhull/kit.js';
import * as ramp from './twinhull/ramp.js';
import * as cockpit from './twinhull/cockpit.js';
import * as cabin from './twinhull/cabin.js';
import * as middeck from './twinhull/middeck.js';
import { create as burnFlight } from './twinhull/burn.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['ramp', ramp],
  ['cockpit', cockpit],
  ['cabin', cabin],
  ['middeck', middeck],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// How the drives glow as she is flown: banked low on her berth, warming as she lifts, full through
// the burn (the effect's own hull shows that; this is her hull seen from outside), warm as she coasts.
export function driveLevel(drive = {}, t = 0) {
  const flight = clamp(drive.flight ?? 0);
  switch (drive.phase) {
    case 'lift': return IDLE + (0.45 - IDLE) * ease(0.3, 1, flight);
    case 'jump': return 1;
    case 'drop': return 0.4 + 0.6 * flight;
    case 'orbit': return 0.3 + 0.02 * Math.sin(t * 1.3);
    case 'land': return IDLE + (0.45 - IDLE) * ease(0.3, 1, flight);
    default: return IDLE;
  }
}

// How hard the lift nozzles under the keels blow: full as she leaves the deck and over the last of
// her settling onto it, off once she is clear of the hangar and in space.
export function liftLevel(drive = {}) {
  const flight = clamp(drive.flight ?? 0);
  if (drive.phase === 'lift' || drive.phase === 'land') return 1 - ease(0.55, 0.95, flight);
  return 0;
}

// The windows and screens of each zone. Each shows the outside, and any one of them in the camera's
// frustum has the whole hangar drawn again, walls between or not (the bay's view cost 1,950 calls for
// 53 of its own). So each is drawn only while the owner can see into its zone (plan.js seesInto).
function openings(scene) {
  const found = [];
  for (const zone of scene.children) {
    if (!zone.userData.zone) continue;
    zone.traverse((mesh) => {
      if (mesh.userData.outside) found.push({ zone: zone.userData.zone, mesh });
    });
  }
  return found;
}
export function showOpenings(found, drive = {}) {
  for (const { zone, mesh } of found ?? []) mesh.visible = seesInto(zone, drive.zone, drive.feet);
}

export default {
  id: 'twinhull',
  name: 'Twinhull',
  role: 'Catamaran shuttle',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the pod before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: ramp.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) join(zone, statics);
      parts.openings = openings(scene);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The airstair on the hull, and its upper flight in the bay with it.
    doors(ajar, parts, room) {
      doors(parts, ajar);
      ramp.doors(ajar, room?.ramp ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway and the windows show from inside: the stair below the
    // sill, the bows ahead of the canopy, the drives aft of the aft windows.
    hullInView: true,
    reveal: false,
    // The sessions are shown on the middle display of the flight deck, and put away once the owner
    // walks back into the aft station or down the ladder.
    monitor: { at: LAYOUT.monitor, reach: 5 },
    // Flown through the canopy and the aft windows: her hull in what they show, and on the aft
    // monitor her two hull drives lighting together.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: true },
  },
  // The inside's own motion; and the hull's: the drives' glow and the lift nozzles, by what the ship
  // is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    showOpenings(inner?.openings, drive);
    burn(parts, driveLevel(drive, t));
    thrust(parts, liftLevel(drive));
    hullIdle(t, parts, drive);
  },
};
