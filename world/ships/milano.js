// Milano: Star-Lord's M-ship. Modelled on the Milano (Guardians of the Galaxy), as the films show it.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is boarded through its belly: the owner walks in under the nose to the round hatch beneath the
// cockpit, the hatch's door swings down and a ladder slides out of the lit tube, and they climb it
// up into the hatch bay (frame 18). Through the blue hexagonal door aft lies the lounge, the length
// of the body: the table and its chairs, the drums and the window of triangles at the far end
// (frames 30 to 36). Through the round arch beside the ladder are Quill's quarters, the stereo wall
// and its tape (37 to 39). The ladder up the middle of the lounge's forward wall climbs through the
// floor hatch into the cockpit under the canopy (20 to 28), and Quill's seat at the helm to port.
// This file puts together the hull and the inside from the files in milano/ beside it, each of which
// builds one part; plan.js there is the floor plan every part is placed by, and design.md in the
// ship's design notes says which frame each follows. The rooms are built at true size in the hull's
// own coordinates.
//
// It is flown from inside: the owner stays in the cockpit, and the hangar, the jump point and the
// system are seen through the canopy, the hull's own nose and wings with them (interior.flight).
// Taking off, the four pods turn nozzle-down to hold the hop and the wings rise to a high V, then
// flatten as it flies out, the blades fanning past their tips; landing, they come back
// (milano/flight.js). The jump is the Milano's own (milano/jump.js).
import * as hull from './milano/hull.js';
import * as ways from './milano/ways.js';
import * as deck from './milano/deck.js';
import * as quarters from './milano/quarters.js';
import * as cockpit from './milano/cockpit.js';
import { pose, adopt, create, settle } from './milano/flight.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET } from './milano/plan.js';

// The pilot's lamp over the helm, for the view from the cockpit before anyone is inside.
const SEAT = { eye: HELM.eye, look: HELM.look, light: { color: '#FFD9B0', intensity: 1.15 } };

// Every part of the inside, built in this order: the ways in first, whose forward wall the lounge
// and the quarters stand against; the lounge's tape before the cockpit, which reads it.
const inside = rooms([
  ['ways', ways],
  ['deck', deck],
  ['quarters', quarters],
  ['cockpit', cockpit],
], { climb: 0.5, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull, the belly hatch and its ladder built into it, and the hull kept to follow the flight.
// A hull built before its rework against the films hands over its own pose and burn.
function build(g, m) {
  const parts = hull.build(g, m);
  const way = ways.outer(g, m);
  const kit = g.userData.milano;
  if (kit && !kit.pose && hull.posed) kit.pose = (k, s) => hull.posed(g, k, s);
  if (kit && !kit.burn && hull.burn) kit.burn = (level) => hull.burn(g, level);
  adopt(g);
  return { ...parts, ...way, body: g };
}

export default {
  id: 'milano',
  name: 'Milano',
  role: 'Ravager M-ship',
  after: 'the Milano (Guardians of the Galaxy)',
  accent: '#C9CFD8',
  paint: { hull: '#5E6E80', plate: '#B98A4E', dark: '#25292E', rough: 0.55, metal: 0.2 },
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The belly hatch opens; a hull is never left posed on its berth.
    doors: (ajar, parts, room) => {
      ways.doors(ajar, parts, room);
      if (ajar > 0) settle(parts, room);
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    reveal: false,
    flight: { view: 'windows', create, hull: true },
    monitor: { at: HELM.eye, reach: 6 },
  },
  // The wings, the blades and the pods, kept by the room through the whole flight, then every part
  // of the inside; the cockpit reads how far through its pose the hull is.
  idle(t, parts, fittings, inner, drive = {}) {
    const k = pose(t, parts, drive, inner ?? parts);
    if (inner) inner.spread = k;
    inside.idle(t, inner, drive);
  },
};
