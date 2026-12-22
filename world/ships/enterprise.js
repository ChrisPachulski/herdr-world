// USS Enterprise NCC-1701, as seen in Star Trek (2009). The transporter is the berth's
// default way aboard. The captain's chair flies the ship from the bridge.
import { build as hull } from './enterprise/hull.js';
import { rooms } from './stock.js';
import { keptRooms } from './fixed.js';
import {
  BRIDGE, ENGINEERING, HANGAR_BOUNDS, HELM, PADS, QUARTERS, ROOM_PLAN, SCREEN, SHUTTLEBAY, SICKBAY, TRANSPORTER, TURBOLIFT,
} from './enterprise/plan.js';
import { HULL_PAINT, kelvinMaterials } from './enterprise/kit.js';
import { beam, cockpit, shuttleBoarding } from './enterprise/boarding.js';
import { buildDrive, burn, hangar, shuttleApproach } from './enterprise/flight.js';
import * as transporter from './enterprise/transporter.js';
import * as bridge from './enterprise/bridge.js';
import * as turbolift from './enterprise/turbolift.js';
import * as quarters from './enterprise/quarters.js';
import * as engineering from './enterprise/engineering.js';
import * as sickbay from './enterprise/sickbay.js';
import * as shuttlebay from './enterprise/shuttlebay.js';
import { create as warp } from './enterprise/warp.js';

const part = (name, builder, { AREAS, DOORWAYS }) => [name, { ...builder, AREAS, DOORWAYS }];
const inside = rooms([
  part('transporter', transporter, TRANSPORTER),
  part('bridge', bridge, BRIDGE),
  part('turbolift', turbolift, TURBOLIFT),
  part('quarters', quarters, QUARTERS),
  part('engineering', engineering, ENGINEERING),
  part('sickbay', sickbay, SICKBAY),
  part('shuttlebay', shuttlebay, shuttlebay.ready ? SHUTTLEBAY : {}),
], ROOM_PLAN);

const kept = keptRooms(new URL('./enterprise/rooms.glb', import.meta.url));   // their fixed parts, joined ahead of time

function build(g, m) {
  const parts = hull(g, m);
  buildDrive(g, parts);
  return parts;
}

export default {
  id: 'enterprise',
  name: 'USS Enterprise',
  role: 'Constitution-class heavy cruiser',
  after: 'the USS Enterprise NCC-1701 (Star Trek, 2009)',
  accent: '#70C6DF',
  paint: HULL_PAINT,
  build,
  gear: 'none',
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#E1EFFF', intensity: 1.1 } },
  cockpit,
  interior: {
    build: (scene, mats) => kept.build(() => inside.inside(scene, { ...mats, kelvin: kelvinMaterials() })),
    kept,
    entry: 'beam',
    plan: inside.plan,
    controls: inside.controls,
    beam,
    boardingArea: shuttlebay.ready ? shuttleBoarding : undefined,
    helm: { at: HELM.eye },
    door: { at: PADS.room.at },
    hullInView: true,
    reuseBerthShadows: true,
    flight: {
      view: 'windows', create: warp, screen: SCREEN, hull: true,
      chase: true, bridgeDeparture: true, burn, hangar, hangarBounds: HANGAR_BOUNDS, orbitBurn: (parts) => burn(parts, 0.5),
    },
  },
  idle(t, parts, fittings, inner, drive) {
    shuttleApproach(parts, t, drive?.phase);
    inside.idle(t, inner, drive);
  },
};
