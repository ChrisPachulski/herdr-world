// Hail Mary: interstellar probe ship. Modelled on the Hail Mary (Project Hail Mary).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// She stands on her tail in her hangar cradle, nose up: the dark engine cluster under her, the three
// long tanks pulled in round her thin spine, the spine running on past their noses to the docking
// ring, and her two radiator lattices spread either side (design.md, beside the ship's scratch
// files, is the source of record for what the film shows). She is walked into: into the lift car at
// the foot of the gantry, up the gantry with the hull sliding past the car's open sides, over the
// sill into the airlock tube, and through its round inner hatch into the control room, a drum of
// dark consoles where the pilot's chair faces the main bank. Under it, down one ladder through a
// round hatch in each floor, lie the lab with the xenonite wall across its far end, the Medical Bay
// with its three round berths, and the observation room with the octagonal window. This file puts
// together the hull and the inside from the files in hailmary/ beside it, each of which builds one
// part; plan.js there is the floor plan every part is placed by and how the rooms, built at GROW
// times the hull, line up with it. She is flown from inside: the owner stays aboard, and the burn is
// seen on the forward camera and on the aft camera down her long spine (interior.flight).
import * as hull from './hailmary/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, SCREEN, MONITOR, EYE, CLIMB, toShip } from './hailmary/plan.js';
import { surfaces, merge } from './hailmary/kit.js';
import { create as burnFlight, lightPropulsion } from './hailmary/burn.js';
import * as lift from './hailmary/lift.js';
import * as control from './hailmary/control.js';
import * as lab from './hailmary/lab.js';
import * as dorm from './hailmary/dorm.js';
import * as observation from './hailmary/observation.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['lift', lift],
  ['control', control],
  ['lab', lab],
  ['dorm', dorm],
  ['observation', observation],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The lamp that lights the control room from the chair: dim and warm, the room lit by its screens.
const LIGHT = { color: '#FFE9CC', intensity: 0.7 };

// Where the pilot sits in the hull, for the view from the seat before anyone is inside.
const SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), light: LIGHT };

const isAdrian = (name) => typeof name === 'string' && name.trim().toLowerCase() === 'adrian';

// A workspace can name Adrian in its system settings or take the green default by name.
function prepareSystem(system, { label, custom }) {
  if (system.planet.name || !(isAdrian(system.seed.split('/').at(-1)) || isAdrian(label))) return system;
  return {
    ...system,
    planet: { ...system.planet, kind: 'haze', hue: 108, ring: null, ...custom?.planet, name: 'Adrian' },
    sky: { ...system.sky, hue: 108, ...custom?.sky },
    features: custom ? system.features : system.features.filter(({ id }) => id !== 'belt'),
  };
}

// How the drive glows as the ship is flown: cold on her berth, lighting as she lifts, full through
// the burn, settling as she comes into her path, banked as she coasts.
function driveLevel(drive, t) {
  const flight = Math.min(1, Math.max(0, drive.flight ?? 0));
  switch (drive.phase) {
    case 'lift': return 0.88 * flight;
    case 'jump': return 1;
    case 'drop': return 0.5 + 0.5 * flight;
    case 'orbit': return 0.08 + 0.02 * Math.sin(t * 1.1);
    case 'land': return 0.5 * Math.min(1, flight / 0.6);
    default: return 0;
  }
}

function placePods(inner) {
  if (!inner?.lab || !inner?.control || !inner?.dorm) return;
  const { lab, control, dorm } = inner;
  const story = lab.room.userData.hailmaryStory;
  const inLab = lab.shown === 'pod';
  const inMedical = story ? story === 'medical' : !inLab && dorm.coma.word === 'ask';
  lab.shell.visible = inLab;
  dorm.medicalPod.visible = inMedical;
  control.podAssembly.visible = story ? ['control', 'control-flight'].includes(story) : !inMedical && lab.shown === 'open';
}

export default {
  id: 'hailmary',
  name: 'Hail Mary',
  role: 'Interstellar probe ship',
  after: 'the Hail Mary (Project Hail Mary)',
  accent: hull.ACCENT,
  paint: hull.PAINT,
  build: hull.build,
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: LIGHT },
  cockpit: inside.cockpit,
  gear: 'none',
  interior: {
    // Every file builds in the shared materials of kit.js; those that never change are joined zone
    // by zone, so each deck is drawn in a few calls.
    build(scene, m) {
      const parts = inside.inside(scene, m);
      scene.userData.floorplan = lab.roomPlan(inside.plan, parts.lab);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The gate of the hull's car, and the room's car's with it.
    doors(ajar, parts, room) {
      hull.doors(ajar, parts);
      lift.doors(ajar, room?.lift ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the lift's glass and the forward camera show: the tanks, the
    // Beetles and the radiators sliding past the car, the hull round the control room; the car and
    // the crew module are left out of pictures taken from inside them (hull.js).
    hullInView: true,
    // The car's open sides show the hangar live through its gate from outside.
    glass: true,
    reveal: false,
    // The list of sessions is shown on the MISSION screen, and put away once the owner walks off.
    monitor: { at: MONITOR, reach: 6 },
    // Flown on the forward camera and the aft camera down the spine, the hull in what they show, and
    // nosed down over the planet as she coasts.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: true, dip: 0.1, prepareSystem },
  },
  // The inside's own motion; and the hull's: the drive's glow by what the ship is doing.
  idle(t, parts, fittings, inner, drive = {}, orbitalParts) {
    inside.idle(t, inner, drive);
    placePods(inner);
    const phase = drive.phase ?? 'docked';
    const control = inner?.control;
    hull.setExteriorState(parts);
    hull.setExteriorState(orbitalParts, {
      phase,
      separation: control?.fuge?.k ?? 0,
      beetleAges: control?.beetle?.ages,
      adrian: isAdrian(drive.planet?.name),
      tankCut: inner?.lab?.room.userData.hailmaryStory === 'tank-cut',
      seconds: t,
    });
    const level = driveLevel(drive, t);
    lightPropulsion(parts, level);
    lightPropulsion(orbitalParts, level);
  },
};
