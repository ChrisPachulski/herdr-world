// Ranger, the single-stage lander from Interstellar. The rooms are joined on one deck
// and fly through their own windows, with the hull camera live away from the berth.
import * as hull from './ranger/hull.js';
import { rooms } from './stock.js';
import { LAYOUT } from './ranger/plan.js';
import { ACCENT, FINISH } from './ranger/kit.js';
import { poseSternHatch, STERN_ENTRY } from './ranger/boarding.js';
import * as airlock from './ranger/airlock.js';
import * as cockpit from './ranger/cockpit.js';
import * as cabin from './ranger/cabin.js';
import { create as burn, hangarBurn } from './ranger/burn.js';

const helm = LAYOUT.seats.cooper;
const inside = rooms([['airlock', airlock], ['cabin', cabin], ['cockpit', cockpit]], {
  climb: LAYOUT.climb, eye: LAYOUT.eye, sightDepth: 3, ...STERN_ENTRY,
});
let dockContact = null;
const flight = {
  view: 'windows',
  create: (options) => burn({
    ...options,
    buildHull: hull.build,
    runEngines: hull.engines,
    collar: LAYOUT.collar,
    outlets: LAYOUT.engines.map(({ at }) => at),
    thrusters: LAYOUT.thrusters,
    surfaceBeats: true,
    onDock: (contact) => { dockContact = contact; },
  }),
  hull: true,
  screen: LAYOUT.screen,
  dockedPicture: { scale: 0.76, interval: 100 },
  dip: 0.12,
  hangarStyle: 'sublight',
  stretch: false,
  burst: false,
  watchBurn: 'stern',
  burn: hangarBurn.bind(null, hull.engines),
};

export default {
  id: 'ranger',
  name: 'Ranger',
  role: 'Single-stage lander',
  after: 'the Ranger (Interstellar)',
  accent: ACCENT,
  paint: { hull: FINISH.ceramic, plate: FINISH.belly, dark: FINISH.edge, rough: 0.65 },
  build: hull.build,
  seat: { eye: helm.eye, look: helm.look, light: { color: '#E2EAF4', intensity: 1.1 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors(ajar, parts, room) {
      poseSternHatch(ajar, parts?.sternHatch);
      airlock.doors(ajar, room?.airlock);
    },
    helm: { at: helm.eye },
    door: { at: STERN_ENTRY.threshold.room },
    keepHull: true,
    hullInView: true,
    reuseBerthShadows: true,
    reveal: false,
    flight,
    monitor: { at: LAYOUT.status, reach: 4 },
  },
  idle(t, parts, fittings, inner, drive = {}) {
    hull.engines(parts, drive);
    inside.idle(t, inner, { ...drive, dockContact });
  },
};
