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
// exhausts burning white-orange. The walking deck stays level while the pilot's station rises
// from its reclined attitude. Both motions reverse on landing (slave1/flight.js).
import { rooms } from './stock.js';
import { THRESHOLD, HELM, ROOM_PLAN, CAGE_DOOR } from './slave1/plan.js';
import * as hull from './slave1/hull.js';
import * as gear from './slave1/gear.js';
import * as hold from './slave1/hold.js';
import * as cockpit from './slave1/cockpit.js';
import { stance, create, afloat, hangar, flare, orbitPose, magazinePose, HANGAR_BOUNDS, GEAR_TIMING } from './slave1/flight.js';
import { doors } from './slave1/boarding.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['hold', hold],
  ['cockpit', cockpit],
], ROOM_PLAN);

// Where the pilot sits, and the one lamp that lights the cockpit: dim and cool, as the two white
// strips in its roof light it (frame 27).
const SEAT = { eye: HELM.eye, look: HELM.look, light: { color: '#DDE2EA', intensity: 0.7 } };

// The hull: the skin (hull.js), then what is fitted to it (gear.js), into the same group, and the
// jump's flare on the exhausts (flight.js). The parts the swing, the doors and the burn move are
// all of theirs together.
function build(g, m) {
  const skin = hull.build(g, m) ?? {};
  const fitted = gear.build(g, m, skin) ?? {};
  return afloat(g, { ...skin, ...fitted, body: g, jump: flare(g) });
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
  cockpit: inside.cockpit,
  interior: {
    build(scene, mats) {
      const parts = inside.inside(scene, mats);
      scene.userData.floorplan = {
        ...inside.plan,
        areas: inside.plan.areas.map((area) => area.id === 'hold' ? {
          ...area,
          blocks: area.blocks.map((block) => {
            if (block === CAGE_DOOR.shut) return parts.hold.cage.shut;
            if (block === CAGE_DOOR.open) return parts.hold.cage.open;
            return block;
          }),
        } : area),
      };
      scene.userData.controls = inside.controls.map((control) => {
        const seat = parts.cockpit.seats[control.id];
        return seat ? { ...control, seat } : control;
      });
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors,
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reuseBerthShadows: true,
    reveal: false,
    flight: { view: 'windows', create, hangar, orbitPose, orbitBurn: orbitPose, hangarBounds: HANGAR_BOUNDS, gearTiming: GEAR_TIMING, watchBurn: 'stern', stretch: false, burst: false },
    monitor: { at: HELM.eye, reach: 6 },
  },
  // The swing, kept by the room through the whole flight, then every part of the inside; each
  // part reads how far the hull has swung from the room's `stand`.
  idle(t, parts, fittings, inner, drive = {}, outsideParts) {
    const k = stance(t, parts, drive, inner ?? parts);
    if (inner) inner.stand = k;
    inside.idle(t, inner, drive);
    const inOrbit = drive.phase === 'orbit';
    const armed = !!inner?.cockpit?.seismic;
    magazinePose(parts, armed, t, inOrbit);
    if (outsideParts && outsideParts !== parts) magazinePose(outsideParts, armed, t, inOrbit);
  },
};
