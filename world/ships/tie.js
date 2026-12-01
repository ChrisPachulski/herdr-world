// TIE Fighter: TIE/ln space superiority starfighter. Modelled on the TIE fighter (Star Wars).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into from above: the owner climbs the boarding gantry on the starboard quarter,
// the arm runs out of the boarding tube over the ball and the hatch lid swings open, they walk
// down the tube, climb down the ladder through the top hatch into the ball and take the single
// seat facing the octagon window. This file puts together the hull, the gantry it stands in and
// the inside from the files in tie/ beside it; plan.js there is the floor plan every part is
// placed by, in the hull's own coordinates. It is flown from inside: a TIE has no hyperdrive, so
// the throttle lights the ion engines, the ship flies out of the hangar, and the sublight run to
// the planet is seen through the window (interior.flight); in orbit it flies nose down toward the
// planet, its limb across the lower panes (29).
import * as hull from './tie/hull.js';
import { gantry } from './tie/gantry.js';
import { rooms } from './stock.js';
import { THRESHOLD, HELM, STATUS, AREAS, DOORWAYS, PLAN } from './tie/plan.js';
import { PAINT } from './tie/kit.js';
import * as boarding from './tie/boarding.js';
import * as cockpit from './tie/cockpit.js';
import * as fittings from './tie/fittings.js';
import { create as sublight } from './tie/sublight.js';

// Every part of the inside, using the area and doorway ownership in plan.js.
const part = (name, piece) => [name, { ...piece, AREAS: AREAS[name], DOORWAYS: DOORWAYS[name] }];
const inside = rooms([
  part('boarding', boarding),
  part('cockpit', cockpit),
  part('fittings', fittings),
], PLAN);

// The hull as Blender models it (tie/hull.glb), and the gantry and cradles it stands in taken
// from the same model as ground equipment, with the way in shut.
function build(g) {
  const { made, ...flying } = hull.build(g);
  const parts = { ...flying, ...gantry(g, made) };
  boarding.doors(0, parts);
  return parts;
}

export default {
  id: 'tie',
  name: 'TIE Fighter',
  role: 'TIE/ln starfighter',
  after: 'the TIE fighter (Star Wars)',
  accent: '#C8302A',
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#FF6A5A', intensity: 0.5 } },
  cockpit: inside.cockpit,
  gear: 'none',
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The arm, the door and the hatch lid on the hull, and the inside of the door in the tube.
    doors: boarding.doors,
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: {
      view: 'windows',
      create: sublight,
      dip: -0.30,
      hangarStyle: 'sublight',
      hangar: boarding.flightDoors,
      burn: hullBurn,
      orbitBurn: (parts) => hullBurn(parts, 1),
    },
    monitor: { at: STATUS, reach: 3 },
  },
  // The cockpit records the shot before the hull draws it. In orbit the outside view has its own hull.
  idle(t, parts, fitted, inner, drive = {}, orbitParts) {
    const hangarFlight = drive.outside === 'hangar' && ['lift', 'drop', 'land'].includes(drive.phase);
    if (!hangarFlight) hull.engines(parts, drive);
    inside.idle(t, inner, drive);
    const volley = inner?.cockpit?.game?.volley;
    const age = volley ? t - volley.at : Infinity;
    hull.guns(parts, age, volley?.point);
    if (orbitParts && orbitParts !== parts) hull.guns(orbitParts, age, volley?.point);
  },
};

// The hangar sortie supplies power on the same scale as the two in-flight ion lamps.
function hullBurn(parts, level) {
  hull.engines(parts, level > 0 ? { phase: 'lift', flight: (level - 0.2) / 0.8 } : { phase: 'docked' });
}
