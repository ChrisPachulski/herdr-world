// Rocinante: Corvette-class light frigate, once the MCRN Tachi. Modelled on the Rocinante (The
// Expanse). The contract every ship module keeps is written out in contract.md beside this file.
//
// She stands on her tail on her berth, drive down and nose up, her decks stacked like a tower, the
// berth stair and level truss gangway beside her port flank. The owner crosses the gangway, the
// airlock cycles, its doors part, and they walk through the lock into the suit store; from there the
// ladder goes up by every deck (the galley, the crew deck, the medical bay, ops) to the cockpit in
// the nose, and the crew lift beside it runs from the airlock deck to ops. The Tachi has no windows: Alex's crash couch faces the wall of displays at the
// head of the cockpit, which carry the hull cameras' pictures of what lies outside. This file
// puts together the hull and the inside from the files in rocinante/ beside it, each of which
// builds one part; plan.js there is the floor plan every part is placed by and how the rooms, built
// at GROW times the hull, line up with it. She is flown from inside: the owner stays aboard, and the
// Epstein burn with its flip and burn is seen on the cockpit's displays (interior.flight).
import { build, doors, burn, cargoHatch, torpedoAt, SEAT, PAINT, ACCENT } from './rocinante/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, AREAS, DOORWAYS, SCREEN, MONITOR, EYE, CLIMB } from './rocinante/plan.js';
import { surfaces, merge } from './rocinante/kit.js';
import { create as burnFlight, SECONDS as BURN_SECONDS, stage } from './rocinante/burn.js';
import { vent } from './rocinante/drive.js';
import * as spine from './rocinante/spine.js';
import * as lockers from './rocinante/lockers.js';
import * as galley from './rocinante/galley.js';
import * as cabins from './rocinante/cabins.js';
import * as medbay from './rocinante/medbay.js';
import * as cockpit from './rocinante/cockpit.js';
import * as ops from './rocinante/ops.js';
import * as service from './rocinante/service.js';
import * as shop from './rocinante/shop.js';
import * as engineering from './rocinante/engineering.js';
import * as airlock from './rocinante/airlock.js';
import { ahead } from './rocinante/ahead.js';

// Every part of the inside, built in this order: the decks' shared structure first, then what is
// built on them.
const inside = rooms([
  ['spine', spine],
  ['airlock', lockers],
  ['galley', galley],
  ['cabins', cabins],
  ['medbay', medbay],
  ['ops', ops],
  ['cockpit', cockpit],
  ['service', service],
  ['shop', shop],
  ['engineering', engineering],
].map(([name, piece]) => [name, { ...piece, AREAS: AREAS[name], DOORWAYS: DOORWAYS[name] }]),
{ climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// How the drive glows as the ship is flown: cold on her berth, lighting as she lifts on a low burn,
// white through the burn, banked as she coasts.
function driveLevel(drive, t, jump) {
  const flight = Math.min(1, Math.max(0, drive.flight ?? 0));
  switch (drive.phase) {
    case 'lift': return 0.5 * flight;
    case 'jump': return stage(jump).level;
    case 'drop': return 0.5 + 0.5 * flight;
    case 'orbit': return 0.08 + 0.02 * Math.sin(t * 1.1);
    case 'land': return 0.5 * Math.min(1, flight / 0.6);
    default: return 0;
  }
}

function sortieBurn(parts, strength) {
  burn(parts, strength);
  vent(parts, 0.24 * Math.sin(Math.PI * strength));
}

function exteriorFittings(parts, inner) {
  cargoHatch(parts, inner?.service?.cargo.progress ?? 0);
  const pdc = inner?.ops?.pdc;
  torpedoAt(parts, pdc?.running ? Math.max(0, (pdc.p - 0.15) / 0.36) : 0);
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
      parts.ahead = ahead(scene, inside.plan.areas);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    airlock: {
      advance(dt, room, state) {
        const { lock } = room.airlock;
        airlock.advance(lock, dt, state);
        lockers.doors(lock.inner, room.airlock, 'inner');
        return lock.outer;
      },
      allows: (room, x, y, z) => airlock.allows(room.airlock.lock, x, y, z) && cabins.allows(room.cabins, x, y, z),
    },
    doors(ajar, parts, room) {
      doors(ajar, parts);
      lockers.doors(ajar, room?.airlock);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // Nothing of the hull is seen from inside: the airlock looks out over the dock, and the
    // cockpit's displays show what the hull cameras see, as if the hull were not there.
    hullInView: false,
    // The hangar's shadows are kept from one of the telescope's pictures to the next.
    reuseBerthShadows: true,
    reveal: false,
    // The list of sessions is shown on the plot in ops, and put away once the owner walks off.
    monitor: { at: MONITOR, reach: 7 },
    // Flown on the cockpit's displays (the world's 'windows' view: each display carries what the
    // eye would see through the hull there, the hull cameras' picture), the forward telescope on
    // the dash and the plot table in ops, and nosed down over the planet as she coasts so its limb
    // curves across the displays.
    flight: {
      view: 'windows',
      create: burnFlight,
      screen: SCREEN,
      hull: false,
      dip: 0.12,
      stretch: false,
      burst: false,
      burn: sortieBurn,
      mirror: exteriorFittings,
      arrivalBurn: (parts, progress) => burn(parts, 0.7 * (1 - progress) ** 2),
    },
  },
  // The inside's own motion; and the hull's: the drive's glow by what the ship is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    inner?.ahead?.(drive);
    exteriorFittings(parts, inner);
    const jump = (t - (inner?.spine?.burnAt ?? t)) / BURN_SECONDS;
    burn(parts, driveLevel(drive, t, jump));
    vent(parts, drive.phase === 'jump' ? Math.sin(Math.PI * Math.min(1, Math.max(0, (jump - 0.48) / 0.12))) : 0);
  },
};
