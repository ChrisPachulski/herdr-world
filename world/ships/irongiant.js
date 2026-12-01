// The Iron Giant: the fifty-foot robot from space in the 1999 film, standing 15.24 m to the crown
// of his head in his berth. He faces +z with his feet on y = 0, his left side toward +x. The
// contract every ship module keeps is written out in contract.md beside this file.
//
// Nobody goes inside him. He is boarded as Hogarth is carried: he kneels and lays his right hand
// open on the deck, the owner walks up his fingers into the palm, his fingers close round them,
// and the hand lifts them up beside his head. They step across onto his right shoulder, and he
// lets the hand drop to hang at his side. The seat is that shoulder, in the open, and the flight
// is his own, on the rockets in his feet. The "room" is the carry: the hand and the shoulder, the
// two places the owner stands on him (irongiant/giant.js); plan.js there places everything, in
// the hull's own coordinates, which are the room's. The design behind every part of him, and the
// frames of the film it follows, is written out for the builders outside the repo (design.md).
import { build, pose, rest, elsewhere, riding } from './irongiant/hull.js';
import { rooms } from './stock.js';
import { HULL, PADS, PORCH, SEAT, STATUS, BUDGET } from './irongiant/plan.js';
import { PAINT, ACCENT } from './irongiant/kit.js';
import * as giant from './irongiant/giant.js';
import * as scrap from './irongiant/scrap.js';
import { create as burn, live, ready, warm } from './irongiant/flight.js';

// Every part of the carry, built in this order.
const inside = rooms([
  ['giant', giant],
  ['scrap', scrap],
], { climb: 0.45, eye: 1.7, hull: HULL, pads: PADS, porch: PORCH, budget: BUDGET });

export default {
  id: 'irongiant',
  name: 'The Iron Giant',
  role: 'Not a ship',
  after: 'the Iron Giant (The Iron Giant, 1999)',
  accent: ACCENT,
  paint: PAINT,
  build,
  seat: { eye: SEAT.eye, look: SEAT.look, light: { color: '#F1ECE4', intensity: 0.25 } },
  // Nothing is added round him from the deck: all of him is the hull. The burn's Giant is built
  // now, as the owner comes to him, so the jump does not stall to build him. When the owner
  // leaves, the cabin group is taken off the ship: he stands up again, and the burn forgets what
  // he was doing.
  cockpit(g, m, parts) {
    ready();
    g.addEventListener('removed', () => {
      if (parts?.root) rest(parts);
      riding(null);
      live.state = null;
    });
    return inside.cockpit(g, m, parts);
  },
  gear: 'none',
  interior: {
    build: inside.inside,
    entry: 'beam',
    plan: inside.plan,
    controls: inside.controls,
    beam: giant.beam,
    helm: { at: SEAT.eye },
    door: { at: PADS.room.at },
    keepHull: true,
    hullInView: true,
    reveal: false,
    // He flies out of the hall and back on his own rockets, with no jump at its mouth: out of sight
    // past it he is in the burn, and home he comes in from there (sorties.js, sublight).
    // The owner rides on his shoulder out of the hall and home again, seen from level (cabin.js,
    // voyage.js, ride), as he rose upright off the sea on his foot rockets in the film (36).
    flight: { view: 'windows', create: burn, hull: true, dip: 0.08, hangarStyle: 'sublight', ride: true },
    monitor: { at: STATUS, reach: 3 },
  },
  // What he does with the owner on him is worked out by the carry; on his own he stands, breathes,
  // blinks and looks about. Then he is posed: the hull in the hangar the cabin hands here, and the
  // one drawn at the planet in orbit, built there afresh for this one while the owner rides it,
  // from the one state, so the Giant seen is always the one posed and lit. What is pointed at on him
  // follows the Giant drawn.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const own = inner?.giant;
    const state = own?.state ?? { t };
    if (parts?.root) riding(parts);
    pose(parts, state);
    const drawn = parts?.root ? elsewhere(parts) : [];
    for (const other of drawn) pose(other, state);
    live.state = own?.state ?? null;
    giant.follow(own, drawn[0] ?? parts, fittings?.giant);
    // Sitting on his shoulder in the bay, the first burn is made and its shaders compiled.
    if (own?.seen?.renderer && drive.zone === 'shoulder' && (drive.phase ?? 'docked') === 'docked') warm(own.seen.renderer, own.seen.camera);
  },
};
