// Planet Express Ship: crew delivery ship. Modelled on the Planet Express ship (Futurama).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its nose stair, as the ship's front landing leg doubles as a stair: the
// owner climbs it from under the nose, up through the belly into a lit shaft, through the sliding
// doors at its head into the cargo hold, up the companionway's ladder into the hatch room on the main
// deck, along the hall past the blue room and the galley, and through the arched door to the captain's
// chair on the bridge. Off the hatch room the service passage runs to the crew quarters, the supply
// closet and the engine room. This file puts together the hull and the inside from the files in
// planetexpress/ beside it; shape.js there is the hull's shape, plan.js the floor plan, and model.js
// how a room is read from its Blender model. The rooms are the show's, at the size its stills give
// them, and are bigger than the hull: the two are joined at the stair's doors. It is flown from inside:
// the owner stays in the room, and the hangar, the dark matter engine's burn (the ship stays still and
// the universe moves) and the system are seen through the bridge's window, the portholes and the
// galley's window (interior.flight).
import { THREE } from '../../storyboard/rig.js';
import { build as hull, doors, engine } from './planetexpress/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, HELM, MONITOR, HULL_SEAT, ROOM_PLAN } from './planetexpress/plan.js';
import { HULL_PAINT, PAL } from './planetexpress/kit.js';
import { buildLaunch, FLIGHT } from './planetexpress/flight.js';
import { RESTS } from './planetexpress/shape.js';
import { lookouts } from './planetexpress/lookout.js';
import * as hold from './planetexpress/hold.js';
import * as stair from './planetexpress/stair.js';
import * as hatch from './planetexpress/hatch.js';
import * as corridor from './planetexpress/corridor.js';
import * as bridge from './planetexpress/bridge.js';
import * as helm from './planetexpress/helm.js';
import * as lounge from './planetexpress/lounge.js';
import * as galley from './planetexpress/galley.js';
import * as passage from './planetexpress/passage.js';
import * as quarters from './planetexpress/quarters.js';
import * as engineRoom from './planetexpress/engine.js';

// Every part of the inside, built in this order: a part that works another's model comes after it.
const inside = rooms([
  ['hold', hold],
  ['stair', stair],
  ['hatch', hatch],
  ['corridor', corridor],
  ['bridge', bridge],
  ['helm', helm],
  ['lounge', lounge],
  ['galley', galley],
  ['passage', passage],
  ['quarters', quarters],
  ['engine', engineRoom],
], ROOM_PLAN);
let look = null;                                    // draws what the rooms' windows show, once there are rooms

export default {
  id: 'planetexpress',
  name: 'Planet Express Ship',
  role: 'Crew delivery ship',
  after: 'the Planet Express ship (Futurama)',
  accent: PAL.bumper,
  paint: HULL_PAINT,
  build: (g, m) => buildLaunch(g, hull(g, m)),
  // The two lower fins are part of the hull and stand on the deck beside the struts and the stair.
  rests: RESTS,
  // Where the captain sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: HULL_SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: HULL_SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, mats) {
      // The rooms are drawn in flat colour and take no light: this is for whoever walks about in them.
      scene.add(new THREE.HemisphereLight('#F3F6EC', '#8D917F', 2.2));
      const parts = inside.inside(scene, mats);
      look = lookouts(scene);
      return parts;
    },
    prepareWindows: (outside, drive) => look?.(outside, drive),
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The doors on the hull, at the stair's head, and their leaves seen from the hold.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      stair.doors(ajar, room?.stair);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: FLIGHT,
    monitor: { at: MONITOR, reach: 6 },
  },
  idle(t, parts, fittings, inner, drive = {}, outsideParts) {
    if (!parts?.sortie) engine(parts, drive);
    if (outsideParts && outsideParts !== parts) engine(outsideParts, drive);
    inside.idle(t, inner, drive);
  },
};
