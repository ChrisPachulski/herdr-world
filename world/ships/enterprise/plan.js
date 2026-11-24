// The USS Enterprise's floor plan: how its rooms line up with its hull, the transporter pads that
// take the owner aboard and back, and where each part of the inside goes. Every file in this
// folder reads its measurements from here and none changes them; the areas of the plan are given
// by the files that build them (each exports AREAS and DOORWAYS), and enterprise.js puts them
// together.
//
// The room's coordinates are the real ship's: metres, the saucer's leading edge at z = 0, its
// middle plane at y = 0, its centre at z = -63.5, the nose toward +z, port toward +x. A point of
// the hull is a point of the room once it is moved so the saucer's leading edge is at the origin
// and grown by 1 / SCALE (toRoom and toShip below). The rooms are stacked on decks, one above the
// other, and joined by the turbolift: they need not fit inside the hull, since nobody sees both.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { SCALE, BOW, LEVEL, PAD, STAND, CORE } from './hull.js';

export const GROW = 1 / SCALE;                      // room metres to one hull metre
export const HULL = { ship: [0, LEVEL, BOW], room: [0, 0, 0], turn: 0, scale: GROW };
export const MAP = hullMap({ hull: HULL });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;
export const MIDDLE = (CORE - BOW) * GROW;          // z of the saucer's centre in the room, -63.5

// The decks, by number, as heights of their floors. Deck 1 is the bridge, under the dome on top of
// the saucer; each deck below is 3.6 m lower. The engineering hull's main deck is far below.
export const DECKS = { 1: 12.6, 2: 9.0, 3: 5.4, 4: 1.8, 5: -1.8, 6: -5.4, 7: -9.0, engineering: -44 };

// Where each part of the inside goes. These are the joints between the files: each room is built
// round its `at` (the middle of its floor). On decks 5 and 6 the corridor is a ring round the
// saucer's middle, inboard of every room, with a straight corridor off it at x = +-spur to each
// room's doors. The doors are level with the room's `at`, or at the z its `door` gives. Sickbay's
// `at` is its doors', far enough aft that its ward clears the ring.
export const LAYOUT = {
  transporter: { at: [-16, DECKS[6], MIDDLE + 14], half: [4.2, 4.6], door: MIDDLE + 16.2 },  // transporter.js
  bridge: { at: [0, DECKS[1], MIDDLE], r: 6.2 },                                             // bridge.js: the bridge, round its middle
  corridors: { deck: [5, 6], r: 12.5, half: 1.3, spur: 10 },                                 // turbolift.js: the corridors of each deck, and the lift
  lift: { shaft: [0, MIDDLE - 7.5], car: [1.0, 1.0] },                                       // turbolift.js: the car's shaft, aft of the bridge's middle
  quarters: { at: [16, DECKS[5], MIDDLE + 14] },                                             // quarters.js: the captain's quarters
  briefing: { at: [-16, DECKS[5], MIDDLE - 14] },                                            // quarters.js: the briefing room
  sickbay: { at: [16, DECKS[6], MIDDLE - 22] },                                              // sickbay.js: sickbay and the doctor's office
  engineering: { at: [0, DECKS.engineering, -150] },                                         // engineering.js
};

// The transporter pads: one on the hangar deck beside the ship, in the hull's coordinates, and
// one in the transporter room, in the room's. Standing still on one beams the owner to the
// other, as does F there or a click on the pad; `facing` is which way they look on arrival.
// The owner beamed down to the hangar faces the same way as boarding brings them, toward the
// engineering hull and the cradle, not along the bow under the saucer's rim. The pad in the room is
// the front one of the six on the platform, two steps up from the floor.
const PAD_TOP = 0.15;
export const PADS = {
  hangar: { at: [PAD[0], PAD_TOP, PAD[2]], r: 0.7, facing: Math.atan2(PAD[0], PAD[2] - (BOW - 6)) },
  room: { at: [LAYOUT.transporter.at[0], LAYOUT.transporter.at[1] + 0.4, LAYOUT.transporter.at[2] - 2.6], r: 0.7, facing: Math.PI },
};

// Outside, in the hull's coordinates: the deck and the pad's top; the cradle and the pad's stand,
// which the feet go round; where boarding brings the owner, on the pad facing the ship; and how
// far away walking gets them out.
export const PORCH = {
  stand: [PAD[0], PAD_TOP + 1.7, PAD[2]],
  look: [0, LEVEL, BOW - 6],
  floor: (x, z) => (Math.hypot(x - PAD[0], z - PAD[2]) < 0.84 ? PAD_TOP : 0),
  blocks: [
    { at: [0, -0.3], half: [1.8, 4.4] },            // the cradle's footing and its struts
    { at: [STAND[0], STAND[2]], r: 0.4 },           // the pad's control stand
  ],
  via: [],
  away: 22,
  hint: 'Step onto the pad and stand still, or press F, to beam aboard',
};

// The seat at the helm, in the room: the captain's chair on its dais in the middle of the bridge,
// facing the main viewer (bridge.js, SEAT).
export const HELM = { eye: [0, DECKS[1] + 0.92, MIDDLE - 0.2], look: [0, DECKS[1] + 1.62, MIDDLE + 5.6] };

// What the ship's screens show: the view from its bow, in the hull's coordinates. In orbit the
// planet lies off the ship's port side, so the screens look 40 degrees to port and 8 degrees up,
// where its edge is.
export const SCREEN = {
  at: [0, LEVEL + 0.25, BOW + 0.4],
  look: [0, LEVEL + 0.25, BOW + 40],
  fov: 46,
  orbit: { at: [0, LEVEL + 0.25, BOW + 0.4], look: [25.46, LEVEL + 5.82, BOW + 30.74], fov: 46 },
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  transporter: 15000,
  bridge: 45000,
  turbolift: 40000,                                 // the lift and the corridors of every deck
  quarters: 25000,                                  // the captain's quarters and the briefing room
  engineering: 35000,
  sickbay: 25000,
  entry: 3000,                                      // what is built round the hull outside
  seen: 110000,
};
