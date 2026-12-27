// The USS Enterprise's floor plan: how its rooms line up with its hull, the transporter pads that
// take the owner aboard and back, and the areas, doorways and fixtures each part builds.
//
// The room's coordinates are the real ship's: metres, the saucer's leading edge at z = 0, its
// middle plane at y = 0, its centre at z = -63.5, the nose toward +z, port toward +x. A point of
// the hull is a point of the room once it is moved so the saucer's leading edge is at the origin
// and grown by 1 / SCALE (toRoom and toShip below). The rooms are stacked on decks, one above the
// other, and joined by the turbolift: they need not fit inside the hull, since nobody sees both.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap, within } from '../../floorplan.js';

export const SCALE = 0.09;
export const BOW = 13.65;
export const LEVEL = 7.8;
// The hull at rest and the departure escort holding off its bow, while it flies in the hall.
export const HANGAR_BOUNDS = { half: 6, below: 0.8, tall: LEVEL + 2.7, aft: 12.2, fore: BOW + 6.6 };
export const CORE = BOW - 63.5 * SCALE;
export const PAD = [8.2, 0, 11.4];
export const STAND = [10.1, 0, 12.4];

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
const TRANSPORTER_DAIS = { rise: 0.18, offset: -2, radius: 2.05, pitch: 1.1, lens: 0.33 };
export const PADS = {
  hangar: { at: [PAD[0], PAD_TOP, PAD[2]], r: 0.7, facing: Math.atan2(PAD[0], PAD[2] - (BOW - 6)) },
  room: {
    at: [LAYOUT.transporter.at[0], LAYOUT.transporter.at[1] + TRANSPORTER_DAIS.rise, LAYOUT.transporter.at[2] + TRANSPORTER_DAIS.offset + TRANSPORTER_DAIS.pitch],
    r: 0.7,
    facing: Math.PI,
  },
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

// The viewer's camera sits just ahead of the bridge dome, above the foredeck.
const VIEWER_SPAN = [7.7, 2.75];
const forward = { at: [0, LEVEL + 1.02, CORE + 1.25], fov: 40, size: [840, 300] };
const dockedView = { ...forward, look: [0, LEVEL - 1.8, BOW + 40] };
const orbitView = { ...forward, look: [5.5, LEVEL - 0.7, BOW + 32] };
export const SCREEN = {
  ...dockedView,
  views: { forward: dockedView },
  orbit: { ...orbitView, views: { forward: orbitView } },
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  transporter: 52500,
  bridge: 150000,                                   // its chairs, rails and consoles are rounded, not boxed
  turbolift: 140000,                                // the lift and the corridors of every deck
  quarters: 82000,                                  // the captain's quarters and the briefing room, their furniture padded and rounded
  engineering: 122000,                              // its pipes, rails, cabinets and wall panels are rounded too
  sickbay: 87500,                                   // its beds, cabinets and fittings are rounded, not boxed
  shuttlebay: 70000,                                // its ribs, columns, pipes and shuttles are rounded
  entry: 3000,                                      // what is built round the hull outside
  seen: 215000,
};

// The live decks and the dimensions their builders share.

export const TURBOLIFT = (() => {
  const [SX, SZ] = LAYOUT.lift.shaft;
  const CAR = LAYOUT.lift.car[0];                     // half the car's width and depth, to its walls
  const HALF = LAYOUT.corridors.half;                 // half a corridor's width, wall to wall
  const R = LAYOUT.corridors.r;                       // the ring's radius: inside every room LAYOUT puts on the deck
  const IN = R - HALF;                                // the ring's inner wall
  const OUT = R + HALF;                               // the ring's outer wall
  const TALL = 2.7;                                   // floor to ceiling in the corridors
  const COVE = 0.32;                                  // how far the cove at the top of a wall leans in
  const LINE = 2.08;                                  // the top of a wall's upright panels, under the red rule
  const KEEP = 0.3;                                   // how far the feet keep from a wall
  const SPUR = LAYOUT.corridors.spur;                 // a straight corridor's middle, either side of the ship's middle line
  const DOOR = 1.3;                                   // the width of a doorway
  const FACE = '"Eurostile", "Microgramma", "Arial Black", "Helvetica Neue", Arial, sans-serif';
  const TAU = Math.PI * 2;
  const ARCHES = 12;                                  // arches across each ring, evenly round it
  const LADDER = Math.PI / 2;                         // the bearing of the ladder's alcove in the inner wall
  const ROUND = 1.08;                                 // the radius of the car's round wall
  const BITE = 0.8;                                   // how far forward of its middle the round wall stops, at the doors

  // A point of a deck at bearing `b` (atan2(x, z) about the saucer's middle), `r` out, height y.
  const round = (b, r, y) => [r * Math.sin(b), y, MIDDLE + r * Math.cos(b)];

  // The straight corridors off each deck's ring, one to each room on it: which side of the ship
  // (`side`, the sign of x), whether forward or aft of the middle (`end`, the sign of z less the
  // middle's), where the room's doorway is along it, and whether this file builds that room.
  const ROOMS = {
    5: [
      { to: 'quarters', name: "Captain's quarters", plate: "CAPTAIN'S QUARTERS", mine: true },
      { to: 'briefing', name: 'Briefing room', plate: 'BRIEFING ROOM', mine: true },
    ],
    6: [
      { to: 'transporter', name: 'Transporter room', plate: 'TRANSPORTER ROOM', mine: false },
      { to: 'sickbay', name: 'Sickbay', plate: 'SICKBAY', mine: false },
    ],
  };
  const spurs = (deck) => ROOMS[deck].map((room) => {
    const [x, , z] = LAYOUT[room.to].at;
    const side = Math.sign(x);
    const end = Math.sign(z - MIDDLE);
    const door = (LAYOUT[room.to].door ?? z) - MIDDLE;   // the doorway's distance along z from the middle
    return { ...room, side, end, door, x: side * SPUR, far: door + end * 2.3 };
  });

  // Where a straight corridor's walls meet the ring's outer wall: the bearings of its gap in it.
  const gapOf = (spur) => {
    const near = Math.asin((SPUR - HALF) / OUT);
    const wide = Math.asin((SPUR + HALF) / OUT);
    const [a, b] = spur.end > 0 ? [near, wide] : [Math.PI - wide, Math.PI - near];
    return spur.side > 0 ? [a, b] : [-b, -a];
  };
  // The lift's corridor leaves the ring's inner wall straight aft, at bearing PI.
  const LOBBY = Math.asin(CAR / IN);
  const LOBBY_GAPS = [[Math.PI - LOBBY, Math.PI], [-Math.PI, -Math.PI + LOBBY]];

  // The bearings round a ring left once the gaps are cut out of it, as [from, to] spans.
  function spans(gaps) {
    const cuts = [...gaps].sort((a, b) => a[0] - b[0]);
    const out = [];
    let from = -Math.PI;
    for (const [a, b] of cuts) {
      if (a > from) out.push([from, a]);
      from = Math.max(from, b);
    }
    if (from < Math.PI) out.push([from, Math.PI]);
    return out;
  }

  // The lift's stops: the car's middle on its floor, which way it is turned (its doors are on the
  // side toward -z before turning), and the zone it is drawn in. At the bridge and in engineering a
  // short floor runs out of its doors to meet the room's. In engineering the car stands against the
  // room's forward wall, 6 m forward of its middle (engineering.js), its doors just inside the wall's.
  const E = LAYOUT.engineering.at;
  const STOPS = [
    { id: 'lift-1', deck: 1, name: 'Bridge', plate: 'BRIDGE', zone: 'bridge', at: [SX, DECKS[1], SZ], turn: Math.PI, apron: true },
    { id: 'lift-5', deck: 5, name: 'Deck 5', plate: 'DECK 5', zone: 'deck5', at: [SX, DECKS[5], SZ], turn: 0, apron: false },
    { id: 'lift-6', deck: 6, name: 'Deck 6', plate: 'DECK 6', zone: 'deck6', at: [SX, DECKS[6], SZ], turn: 0, apron: false },
    { id: 'lift-e', deck: 'engineering', name: 'Engineering', plate: 'ENGINEERING', zone: 'engineering', at: [E[0], E[1], E[2] + 7.4], turn: 0, apron: true },
  ];
  // A point of a car, from its own coordinates (doors toward -z) to the room's.
  const carPoint = (stop, x, y, z) => {
    const c = Math.cos(stop.turn);
    const s = Math.sin(stop.turn);
    return [stop.at[0] + x * c + z * s, stop.at[1] + y, stop.at[2] - x * s + z * c];
  };

  // Every door that slides: where its middle is on the floor, and the block that stops the feet
  // while it is shut. A block starts open, so that the plan as written can be walked through; the
  // doors shut it once the owner is aboard.
  const blockAt = (at) => ({ at: [at[0], at[2]], half: [DOOR / 2 + 0.1, 0.12], low: Infinity });
  const CAR_DOORS = Object.fromEntries(STOPS.map((stop) => {
    const at = carPoint(stop, 0, 0, -CAR);
    return [stop.id, { at, block: blockAt(at) }];
  }));

  ///////////////
  // The plan
  ///////////////

  function corridorArea(deck) {
    const y = DECKS[deck];
    const zone = `deck${deck}`;
    const from = MIDDLE - IN - 0.4;                   // the lift's corridor, from inside the ring
    const to = SZ - CAR + 0.4;                        // to just inside the car's doors
    const shapes = [
      { kind: 'ring', at: [0, MIDDLE], r0: IN + KEEP, r1: OUT - KEEP, y },
      { kind: 'rect', at: [SX, (from + to) / 2], half: [CAR - KEEP, (to - from) / 2], y },
    ];
    for (const spur of spurs(deck)) {
      shapes.push({ kind: 'path', points: [[spur.x, MIDDLE + spur.end * 8], [spur.x, MIDDLE + spur.far - spur.end * (KEEP + 1.0)]], half: HALF - KEEP, y });
      // The floor into the opening to a room this file does not build, as far as the room's wall,
      // where that room's own floor comes out to meet it.
      if (!spur.mine) shapes.push({ kind: 'rect', at: [spur.side * (SPUR + HALF - 0.15), MIDDLE + spur.door], half: [0.3, DOOR / 2 - 0.15], y });
    }
    return {
      id: zone,
      name: `Deck ${deck} corridor`,
      zone,
      origin: [0, y, MIDDLE],
      budget: 45500,
      lights: 8,
      spawn: { at: [0, y, MIDDLE - R], facing: Math.PI / 2 },
      shapes,
      // The lift's doors stand where the corridor's floor and the car's meet: the block is on both.
      blocks: [CAR_DOORS[`lift-${deck}`].block],
      anchors: Object.fromEntries(spurs(deck).map((spur) => [spur.to, { at: [spur.x, y, MIDDLE + spur.door], facing: -spur.side * Math.PI / 2 }])),
    };
  }

  function carArea(stop) {
    const shapes = [{ kind: 'rect', at: [stop.at[0], stop.at[2]], half: [CAR - KEEP, CAR - 0.25], y: stop.at[1] }];
    if (stop.apron) {
      const at = carPoint(stop, 0, 0, -CAR - 0.2);   // from 0.1 inside the car's floor to 0.75 out of its doors
      shapes.push({ kind: 'rect', at: [at[0], at[2]], half: [DOOR / 2 - 0.15, 0.55], y: stop.at[1] });
    }
    return {
      id: stop.id,
      name: `Turbolift, ${stop.name.toLowerCase() === 'bridge' ? 'the bridge' : stop.name}`,
      zone: stop.zone,
      origin: stop.at,
      budget: 9100,
      lights: stop.apron ? 0 : 1,
      spawn: { at: stop.at, facing: stop.turn },
      shapes,
      blocks: [CAR_DOORS[stop.id].block],
    };
  }

  // The shut crew doors round each deck: the bearing, which wall, the colour and the number.
  const SERVICE_DOORS = {
    5: [
      { b: 0.15, r: OUT, color: 'red', number: '5-12', name: 'MR. SPOCK' },
      { b: 1.55, r: OUT, color: 'red', number: '5-17', name: 'DR. McCOY' },
      { b: 2.05, r: OUT, color: 'grey', number: '5-19', name: 'STORES' },
      { b: -1.45, r: OUT, color: 'red', number: '5-41', name: 'MR. SCOTT' },
      { b: -0.55, r: OUT, color: 'red', number: '5-46', name: 'MR. SULU' },
      { b: 0.5, r: IN, color: 'red', number: '5-03', name: 'LT. UHURA' },
      { b: -1.9, r: IN, color: 'red', number: '5-31', name: 'ENS. CHEKOV' },
    ],
    6: [
      { b: 0.3, r: OUT, color: 'red', number: '6-11', name: 'YEOMAN RAND' },
      { b: 1.4, r: OUT, color: 'red', number: '6-15', name: 'NURSE CHAPEL' },
      { b: -1.6, r: OUT, color: 'red', number: '6-42', name: 'LT. RILEY' },
      { b: -2.1, r: OUT, color: 'grey', number: '6-38', name: 'LAUNDRY' },
      { b: -0.25, r: IN, color: 'red', number: '6-02', name: 'LT. KYLE' },
      { b: 1.9, r: IN, color: 'red', number: '6-24', name: 'DR. MBENGA' },
    ],
  };

  const AREAS = [corridorArea(5), corridorArea(6), ...STOPS.map(carArea)];
  const DOORWAYS = STOPS.filter((stop) => stop.deck !== 'engineering').map((stop) => ({
    id: `${stop.id}-doors`, between: [stop.zone, stop.id], at: CAR_DOORS[stop.id].at,
    span: [DOOR, 2.1], facing: stop.turn,
  }));
  return {
    AREAS, DOORWAYS, SX, SZ, CAR, HALF, R, IN, OUT, TALL, COVE, LINE, SPUR, DOOR, FACE, TAU, ARCHES, LADDER, ROUND, BITE, round, spurs, gapOf, LOBBY, LOBBY_GAPS, spans, STOPS, carPoint, CAR_DOORS, SERVICE_DOORS,
  };
})();

export const TRANSPORTER = (() => {
  const T = LAYOUT.transporter;
  const [X, Y, Z] = T.at;
  const [HX, HZ] = T.half;
  const PAD = PADS.room;
  const RISE = PAD.at[1] - Y;                                           // the platform's top above the floor
  const HIGH = 3.0;                                                     // the room's ceiling above the floor
  const NOOK_HIGH = 2.65;                                               // the emitter cups above the platform
  const DISC = TRANSPORTER_DAIS.lens;
  const RING = TRANSPORTER_DAIS.pitch;
  const HUB = PAD.at[2] - RING;                                         // z of the middle of the ring: the front pad is the room's pad
  const BAY = { r: 2.54, opening: 0.99, front: Z - 0.61 };
  const BOOTH = { at: [X + 2.85, Z + 3.05], half: [1.1, 1.25], window: [1.6, 0.95], entry: 1.06 };
  const DESK = [BOOTH.at[0], Z + 3.86];
  const DOOR = { z: T.door, wide: 1.5, high: 2.3 };                     // the doors in the inboard wall (+x), and their opening
  const POCKET = 0.45;                                                  // the wall's thickness round the doors, which they slide into: out to the corridor's wall
  const CHAIR = [BOOTH.at[0] + 0.34, DESK[1] - 1.04];                   // the operator's swing chair beside the console
  const LOCKER = { x: X + 0.78, w: 0.84, deep: 0.42, tall: 2.0 };       // equipment locker beside the booth
  const ARMED = 8;                                                      // seconds the console holds the beam ready for someone to step on
  const CIRCUITS = Z + 0.5;                                             // z of the pad circuits panel on the outboard wall, between its grilles
  const CASES = [X - HX + 0.42, Z + HZ - 0.4];                          // the landing party's cases, stacked in the corner behind the chair

  // The six pads, a ring round the platform's middle: the first is the front one, the room's pad.
  const SIX = [0, 1, 2, 3, 4, 5].map((k) => [X + RING * Math.sin((k * Math.PI) / 3), HUB + RING * Math.cos((k * Math.PI) / 3)]);

  // The corridor's area on deck 6 (turbolift.js): naming it here opens the doors onto it and joins
  // the room to it. While it is null the doors stay shut and lead nowhere.
  const CORRIDOR = 'deck6';

  // The doors, as a doorway of the plan: the middle of their sill, how wide and tall, and the way
  // from the corridor into the room.
  const DOORWAY = { at: [X + HX, Y, DOOR.z], span: [DOOR.wide, DOOR.high], facing: -Math.PI / 2 };

  const z1 = Z + HZ;                                  // the forward wall
  const dais = { kind: 'circle', at: [X, HUB], r: TRANSPORTER_DAIS.radius };
  const boothSide = BOOTH.at[0] - BOOTH.half[0];
  const boothFront = BOOTH.at[1] - BOOTH.half[1];
  const boothWall = DOOR.z + DOOR.wide / 2 + 0.04;
  const boothBack = BOOTH.at[1] + BOOTH.half[1];

  const AREAS = [
    {
      id: 'transporter',
      name: 'Transporter room',
      zone: 'transporter',
      origin: T.at,
      budget: 52500,
      lights: 3,
      spawn: { at: [PAD.at[0], PAD.at[1], PAD.at[2]], facing: PAD.facing },
      shapes: [
        { kind: 'rect', at: [X, (BAY.front + z1 - 0.25) / 2], half: [HX - 0.26, (z1 - 0.25 - BAY.front) / 2], y: Y, holes: [dais] },
        { kind: 'circle', at: dais.at, r: BAY.r - 0.21, y: Y, holes: [dais] },
        { ...dais, y: Y + RISE },
        // Through the doors, onto the corridor's floor, once there is one.
        ...(CORRIDOR ? [{ kind: 'rect', at: [X + HX, DOOR.z], half: [0.7, DOOR.wide / 2 - 0.25], y: Y }] : []),
      ],
      blocks: [
        { at: DESK, half: [0.75, 0.43] },                                                              // the console
        { at: [boothSide, BOOTH.at[1] + 0.22], half: [0.17, 1.12] },                                    // the booth's glazing
        { at: [BOOTH.at[0] + BOOTH.half[0], (boothWall + boothBack) / 2], half: [0.15, (boothBack - boothWall) / 2] },
        { at: [CHAIR[0], CHAIR[1]], half: [0.30, 0.21] },                                              // the operator's swing chair
        { at: [LOCKER.x, z1 - LOCKER.deep / 2], half: [LOCKER.w / 2 + 0.1, LOCKER.deep / 2 + 0.15] },  // the locker
        { at: [CASES[0] + 0.07, CASES[1] - 0.18], half: [0.48, 0.48] },                                 // the stacked cases
        { at: dais.at, r: 0.44, low: Y + RISE - 0.01 },                                                // the central lens
      ],
      anchors: {
        pad: { at: PAD.at, facing: PAD.facing },
        console: { at: [DESK[0], Y, DESK[1] - 0.8], facing: Math.PI },
        booth: { at: [DESK[0], Y, boothFront + 0.45], facing: Math.PI },
        doors: { at: [X + HX - 0.8, Y, DOOR.z], facing: -Math.PI / 2 },
        chair: { at: [CHAIR[0] - 0.68, Y, CHAIR[1]], facing: Math.PI },
      },
    },
  ];
  const DOORWAYS = CORRIDOR ? [{ id: 'transporter-doors', between: [CORRIDOR, 'transporter'], ...DOORWAY }] : [];
  return {
    AREAS, DOORWAYS, X, Y, Z, HX, PAD, RISE, HIGH, NOOK_HIGH, DISC, HUB, BAY, BOOTH, boothWall, DESK, DOOR, POCKET, CHAIR, LOCKER, ARMED, CIRCUITS, CASES, SIX, CORRIDOR, z1, DOORWAY,
  };
})();

export const BRIDGE = (() => {
  const TAU = Math.PI * 2;
  const [CX, CY, CZ] = LAYOUT.bridge.at;                 // the bridge's middle, on the floor of the outer ring
  const WALL = LAYOUT.bridge.r;                          // the round wall
  const WELL = CY - 0.4;                                 // the floor of the well round the captain's chair
  const TREAD = CY - 0.2;                                // the step between the well and the outer ring
  const RISER = 3.5;                                     // where the outer ring's floor ends at the well
  const RAIL = 3.68;                                     // the railing round the well
  const OPEN = [0.55, 0.83];                             // bearings of the step down on either side, port; starboard is the same negated
  const AFT = [Math.PI - 0.16, Math.PI + 0.16];          // bearings of the step down aft, from the turbolift to the chair
  const GAP = 0.18;                                      // half the bearing the railing leaves open aft
  const FRONT = 5.6;                                     // the forward wall with the main viewer, ahead of the middle
  const CHORD = Math.sqrt(WALL * WALL - FRONT * FRONT);  // half the forward wall's width
  const FORE = 1.7;                                      // half the width of the well where it runs forward to the viewer
  const CEILING = CY + 3.1;
  const SHAFT_Z = LAYOUT.lift.shaft[1];                  // the turbolift's shaft, aft
  const DOOR = { half: 0.75, tall: 2.3, z: CZ - WALL };  // the turbolift doors in the aft wall
  const SIDE = Math.asin(1.05 / WALL);                   // half the bearing the turbolift's alcove takes in the wall

  // The captain's chair, on its dais in the well; the owner's eye when seated there, looking at
  // the viewer; and the helm and navigation console before it.
  const CHAIR = [CX, CZ - 0.25];
  const DAIS = { r: 0.72, high: 0.12 };
  const VIEWER = { wide: 3.4, tall: 1.91, y: CY + 1.62 };
  const SEAT = {
    eye: [CX, WELL + DAIS.high + 1.2, CHAIR[1] + 0.05],
    look: [CX, VIEWER.y, CZ + FRONT],
    stand: [CX + 1.05, WELL, CHAIR[1] + 0.2],
  };
  const HELM = { z: CZ + 2.3, half: 1.2, deep: 0.62, back: 0.64, front: 0.78 };
  const HOUSING = { half: 0.25, low: WELL + 0.6, top: WELL + 0.9, deep: 0.56 };  // the raised unit in the middle of the helm
  const KEYS = 6;                                                                // the session keys in its face, two rows of three

  // The stations round the wall, by bearing. Port runs from the viewer aft to the turbolift,
  // starboard the same; Spock's science station is to the captain's right and aft, Uhura's
  // communications behind it beside the turbolift, Scott's engineering to the left and aft.
  // `reads` is how its middle screen reads the sessions; `sides` the graphics either side of it;
  // `upper` what its large display shows.
  const STATIONS = [
    { name: 'Weapons', a0: 0.62, a1: 1.15, reads: 'tally', sides: [1, 5], upper: 'target' },
    { name: 'Damage control', a0: 1.17, a1: 1.70, reads: 'trouble', sides: [4, 8], upper: 'ship' },
    { name: 'Engineering', a0: 1.72, a1: 2.25, stool: true, reads: 'working', sides: [0, 3], upper: 'power' },
    { name: 'Environmental', a0: 2.27, a1: Math.PI - SIDE - 0.02, reads: 'idle', sides: [6, 4], upper: 'decks' },
    { name: 'Communications', a0: -Math.PI + SIDE + 0.02, a1: -2.27, stool: true, reads: 'need', sides: [6, 3], upper: 'relays' },
    { name: 'Science', a0: -2.25, a1: -1.62, stool: true, hood: true, reads: 'ctx', sides: [7, 1], upper: 'planet' },
    { name: 'Sensors', a0: -1.60, a1: -1.12, reads: 'all', sides: [2, 5], upper: 'bands' },
    { name: 'Security', a0: -1.10, a1: -0.62, reads: 'done', sides: [8, 0], upper: 'grid' },
  ];
  const CONSOLE = { r0: 5.42, r1: 6.0, low: 0.76, high: 0.92 };
  const SCREEN = { r: WALL - 0.075, y0: CY + 1.22, y1: CY + 1.72 };
  const PANEL = { r: WALL - 0.02, y0: CY + 1.06, y1: CY + 1.9 };         // the black instrument panel the screens are set in
  const UPPER = { r: WALL - 0.22, y: CY + 2.33, tall: 0.6, cant: 0.3 };  // the large displays over it, canted down
  const PLATE = { y: CY + 1.97, tall: 0.1 };                             // the station's name, between the two

  // A point round the bridge's middle at a bearing and a distance.
  const round = (bearing, r, y) => [CX + r * Math.sin(bearing), y, CZ + r * Math.cos(bearing)];
  const midOf = (station) => (station.a0 + station.a1) / 2;
  const slug = (name) => name.toLowerCase().replace(/ /g, '-');

  ///////////////
  // The floor plan
  ///////////////

  // Six round blocks in a ring round a point, leaving the point itself clear: a seat the feet go
  // round, whose eye still lies over a floor of the plan.
  const ringed = ([x, z], out, r) => [0, 1, 2, 3, 4, 5].map((k) => ({ at: [x + out * Math.sin((k * TAU) / 6), z + out * Math.cos((k * TAU) / 6)], r }));
  const step = (a0, a1) => ({ kind: 'ring', at: [CX, CZ], r0: 3.0, r1: RISER - 0.05, a0, a1, y: TREAD });
  const steps = [step(OPEN[0], OPEN[1]), step(-OPEN[1], -OPEN[0]), step(AFT[0], AFT[1])];
  const landing = (a0, a1) => ({ kind: 'ring', at: [CX, CZ], r0: RISER - 0.05, r1: 3.9, a0, a1, y: CY });

  const AREAS = [
    {
      id: 'bridge',
      name: 'Bridge',
      zone: 'bridge',
      origin: LAYOUT.bridge.at,
      budget: 150000,
      lights: 5,
      spawn: { at: [CX, CY, CZ - 5.0], facing: Math.PI },
      shapes: [
        // The well floor continues beside the steps. Each tread owns its own footprint.
        { kind: 'circle', at: [CX, CZ], r: RISER - 0.35, y: WELL, holes: steps },
        { kind: 'rect', at: [CX, CZ + FRONT / 2 - 0.15], half: [1.55, FRONT / 2 - 0.15], y: WELL },
        ...steps,
        landing(OPEN[0], OPEN[1]),
        landing(-OPEN[1], -OPEN[0]),
        landing(AFT[0], AFT[1]),
        { kind: 'ring', at: [CX, CZ], r0: 3.9, r1: CONSOLE.r0 - 0.12, a0: 0.47, a1: TAU - 0.47, y: CY },
        { kind: 'rect', at: [CX, CZ - 5.92], half: [DOOR.half, 0.72], y: CY },  // the full sill between the turbolift jambs
      ],
      blocks: [
        ...ringed(CHAIR, 0.5, 0.31),                                           // the captain's chair on its dais, round the spot the seated eye is over
        { at: [CX, HELM.z], half: [HELM.half + 0.05, HELM.deep / 2 + 0.06] },  // the helm and navigation console
        { at: [CX + 0.62, HELM.z - 0.72], r: 0.3 },                            // the helmsman's chair
        { at: [CX - 0.62, HELM.z - 0.72], r: 0.3 },                            // the navigator's chair
        ...STATIONS.filter((s) => s.stool).map((s) => {
          const [x, , z] = round(midOf(s), 4.85, CY);
          return { at: [x, z], r: 0.3 };
        }),
      ],
      anchors: {
        chair: { at: [SEAT.stand[0], WELL, SEAT.stand[2]], facing: Math.PI },
        viewer: { at: [CX, WELL, CZ + 4.2], facing: Math.PI },
        science: { at: round(-1.93, 4.3, CY), facing: Math.PI - 1.93 },
        turbolift: { at: [CX, CY, CZ - 5.4], facing: 0 },
      },
    },
  ];
  const DOORWAYS = [];
  // The Kelvin bridge keeps the aft lift sill. Its command platform, continuous lower deck,
  // and raised station tier each own their footprint so a walk never rides under a deck panel.
  const platform = { at: [CX, CY + 0.22, CZ - 0.7], radius: 2.19, rail: [[2.12, Math.PI - 0.24], [Math.PI + 0.24, TAU - 2.12]] };
  const viewer = { at: [CX, CY + 1.65, CZ + 4.5], span: VIEWER_SPAN };
  const helm = { at: [CX, CY, CZ + 2.5], width: 4, seatAt: 1.12, seatZ: CZ + 1.38 };
  const tier = { inner: 3.8, y: CY + 0.19, start: 0.96 };
  const front = viewer.at[2] - CZ;
  const bearing = Math.acos(front / WALL);
  const chair = [CX, platform.at[2]];
  const seat = {
    eye: [CX, platform.at[1] + 1.20, chair[1] + 0.38],
    look: [CX, viewer.at[1] - 0.12, viewer.at[2]],
    stand: [CX + 0.94, platform.at[1], chair[1] + 0.28],
  };
  const stations = STATIONS.map((station, i) => ({
    ...station,
    bearing: [0.99, 1.34, 1.68, 2.02, -2.62, -2.15, -1.64, -1.11][i],
    width: [1.76, 1.82, 1.82, 1.72, 2.07, 2.35, 2.35, 2.28][i],
    stool: true,
  }));
  const planOutline = Array.from({ length: 45 }, (_, i) => {
    const a = bearing + (TAU - 2 * bearing) * i / 44;
    return [CX + Math.sin(a) * (WALL - 0.15), CZ + Math.min(front - 0.15, Math.cos(a) * (WALL - 0.15))];
  });
  const platformFloor = {
    kind: 'poly', y: platform.at[1],
    points: Array.from({ length: 96 }, (_, i) => {
      const a = i * TAU / 96;
      const r = platform.radius + 0.012;
      return [chair[0] + r * Math.sin(a), chair[1] + r * Math.cos(a)];
    }),
  };
  const stationFloor = { kind: 'ring', at: [CX, CZ], r0: tier.inner - 0.035, r1: WALL - 0.15, a0: tier.start, a1: TAU - tier.start, y: tier.y };
  const platformRails = platform.rail.map(([a0, a1]) => ({ kind: 'ring', at: chair, r0: platform.radius - 0.20, r1: platform.radius, a0, a1 }));
  const sill = { kind: 'rect', at: [CX, CZ - 6.06], half: [DOOR.half, 0.58], y: CY };
  const tierEdge = { ...stationFloor, r1: WALL };
  const refitAreas = [{
    ...AREAS[0],
    shapes: [
      { kind: 'poly', points: planOutline, y: CY, holes: [platformFloor, tierEdge, sill] },
      platformFloor,
      { ...stationFloor, holes: [sill] },
      sill,
    ],
    blocks: [
      { at: [chair[0], chair[1] - 0.04], half: [0.43, 0.39] },
      ...platformRails,
      { at: [CX, helm.at[2] - 0.06], half: [1.99, 0.47] },
      ...[-1, 1].flatMap((side) => {
        const x = CX + side * helm.seatAt;
        const [px, , pz] = round(side * 2.34, 3.42, CY);
        return [{ at: [x, helm.seatZ - 0.13], half: [0.37, 0.31] },
          { at: [px, pz + 0.03], r: 0.44 }];
      }),
      ...stations.flatMap(({ bearing: a, width }) => {
        const [x, , z] = round(a, 4.95, CY);
        const [u, , v] = round(a, 5.66, CY);
        return [{ at: [x, z], r: 0.47 }, { at: [u, v], half: [width / 2, 0.43], turn: a }];
      }),
      ...[-2.78, -1.89, -1.37, -0.88, 1.17, 1.51, 1.855, 2.22, 2.97].map((a) => {
        const [x, , z] = round(a, 5.79, CY);
        return { at: [x, z], r: 0.37 };
      }),
      ...[-2.4, -1.37, 1.175, 1.86].map((a) => {
        const [x, , z] = round(a, 5.48, CY);
        return { at: [x, z], half: [0.41, 0.12], turn: a + Math.PI / 2 };
      }),
      { kind: 'ring', at: [CX, CZ], r0: 5.48, r1: WALL, a0: 2.28, a1: Math.PI - SIDE },
      { at: [0.90, CZ - 5.54], half: [0.14, 0.15] },
    ],
    anchors: {
      chair: { at: seat.stand, facing: -Math.PI / 2 },
      viewer: { at: [CX, CY, CZ + 3.35], facing: Math.PI },
      science: { at: round(stations[5].bearing, 4.35, tier.y), facing: stations[5].bearing + Math.PI },
      turbolift: { at: [CX, tier.y, CZ - 5.4], facing: 0 },
    },
    spawn: { at: [CX, tier.y, CZ - 5], facing: Math.PI },
  }];
  const kelvin = { platform, viewer, helm, tier, bearing, stations, chair, seat };
  return {
    AREAS: refitAreas, DOORWAYS, TAU, CX, CY, CZ, WALL, WELL, TREAD, RISER, RAIL, OPEN, AFT, GAP, FRONT, CHORD, FORE, CEILING, SHAFT_Z, DOOR, SIDE, CHAIR, DAIS, VIEWER, SEAT: seat, HELM, HOUSING, KEYS, STATIONS, CONSOLE, SCREEN, PANEL, UPPER, PLATE, round, midOf, slug, step, steps, kelvin,
  };
})();

export const QUARTERS = (() => {
  const Y = DECKS[5];
  const QA = LAYOUT.quarters.at;
  const BA = LAYOUT.briefing.at;
  const HALF = LAYOUT.corridors.half;
  const SPUR = LAYOUT.corridors.spur;                 // the middle of the straight corridor outside
  const FRONT = SPUR + HALF;                          // the corridor's wall the doorway is cut in
  const WALL = FRONT + 0.4;                           // the room's own wall, the doorway's depth beyond it
  const DOOR = 1.3;                                   // the doorway's width
  const HEAD = 2.0;                                   // the doorway's height
  const TALL = 2.7;                                   // floor to ceiling
  const KEEP = 0.3;                                   // how far the feet keep from a wall
  const FACE = '"Eurostile", "Microgramma", "Arial Black", "Helvetica Neue", Arial, sans-serif';
  const TAU = Math.PI * 2;

  // A room is built round its middle, its doorway wall at WALL from the ship's middle line; `side` is
  // which side of the ship it is on, `u` how far out from the middle line, `half` half its depth
  // fore and aft.
  const roomOf = (at, half) => {
    const side = Math.sign(at[0]);
    const deep = Math.abs(at[0]) - WALL;              // from the doorway wall to the middle
    return { at, side, half: [deep, half], x: (u) => side * u, z: at[2], far: Math.abs(at[0]) + deep };
  };
  const QR = roomOf(QA, 3.4);
  const BR = roomOf(BA, 3.6);

  // The quarters' furniture, as distances out from the middle line (u) and along z.
  const DIVIDE = 17.3;                                // the grille and its low wall, across the room
  const GAP = QR.z + 0.3;                             // where the low wall ends, leaving the way into the alcove
  const DESK = { u: 14.4, z: QR.z + QR.half[1] - 0.42, w: 1.6, d: 0.7 };
  const CHAIR = { u: 14.4, z: DESK.z - 1.0 };
  const BED = { u0: DIVIDE + 0.15, u1: DIVIDE + 2.3, z0: QR.z - QR.half[1], z1: QR.z - QR.half[1] + 1.05 };

  // The briefing room's table and the chair at its head.
  const TABLE = { u: 16.5, z: BR.z, long: 4.4, wide: 1.3, top: 0.74 };
  const HEADCHAIR = { u: TABLE.u - TABLE.long / 2 - 0.55, z: BR.z };                    // at the doorway's end, looking down the table to the viewer
  const BKEYS = 4;                                                                      // the session keys at the head of the table
  const BUNK = { u: (DIVIDE + 0.15 + DIVIDE + 2.3) / 2, z: QR.z - QR.half[1] + 1.25 };  // where one sits on the bunk's edge, the eye over the floor before it
  const CHESS = { u: 12.9, z: QR.z - 2.3 };                                             // the table by the door, with the chess set on it
  const TRIBBLES = 8;                                                                   // how many the tribble can become

  // Every door here, and the block that stops the feet while it is shut (open as written, so the plan
  // can be walked; idle shuts them once the owner is aboard).
  const doorOf = (room) => {
    const at = [room.x((FRONT + WALL) / 2), Y, room.z];
    return { at, block: { at: [at[0], at[2]], half: [0.14, DOOR / 2 + 0.1], low: Infinity } };
  };
  const DOORS = { quarters: doorOf(QR), briefing: doorOf(BR) };

  ///////////////
  // The plan
  ///////////////

  function areaOf(id, name, room, blocks, lights, spawnFacing) {
    const [du, dz] = room.half;
    const mid = room.x(WALL + du);
    return {
      id,
      name,
      zone: id,
      origin: [mid, Y, room.z],
      budget: 43750,
      lights,
      spawn: { at: [room.x(WALL + 1.2), Y, room.z], facing: spawnFacing },
      shapes: [
        { kind: 'rect', at: [mid, room.z], half: [du - KEEP, dz - KEEP], y: Y },
        // Through the doorway, from the corridor's floor to the room's.
        { kind: 'rect', at: [room.x((SPUR + 0.9 + WALL + KEEP + 0.2) / 2), room.z], half: [(WALL + KEEP + 0.2 - SPUR - 0.9) / 2, DOOR / 2 - 0.15], y: Y },
      ],
      blocks: [DOORS[id].block, ...blocks],
    };
  }

  const rect = (room, u0, u1, z0, z1) => ({ at: [room.x((u0 + u1) / 2), (z0 + z1) / 2], half: [(u1 - u0) / 2, (z1 - z0) / 2] });

  const AREAS = [
    areaOf('quarters', "Captain's quarters", QR, [
      rect(QR, DESK.u - DESK.w / 2 - 0.05, DESK.u + DESK.w / 2 + 0.05, DESK.z - DESK.d / 2 - 0.05, DESK.z + DESK.d / 2),
      rect(QR, DIVIDE - 0.18, DIVIDE + 0.18, QR.z - QR.half[1], GAP + 0.1),
      rect(QR, BED.u0, BED.u1 + 0.1, BED.z0, BED.z1 + 0.1),
      rect(QR, QR.far - 0.55, QR.far, QR.z - 0.4, QR.z + 2.4),
      { at: [QR.x(12.9), QR.z - 2.3], r: 0.45 },
      { at: [QR.x(13.0), QR.z - 1.55], half: [0.30, 0.31] },
      { at: [QR.x(CHAIR.u), CHAIR.z - 0.04], half: [0.31, 0.28] },
    ], 3, -QR.side * Math.PI / 2),
    areaOf('briefing', 'Briefing room', BR, [
      rect(BR, TABLE.u - TABLE.long / 2 - 0.1, TABLE.u + TABLE.long / 2 + 0.1, TABLE.z - TABLE.wide / 2 - 0.1, TABLE.z + TABLE.wide / 2 + 0.1),
      rect(BR, BR.far - 0.6, BR.far, BR.z - 2.6, BR.z + 2.6),
      ...Array.from({ length: 4 }, (_, i) => [-1, 1].map((side) => ({
        at: [BR.x(TABLE.u - 1.65 + i * 1.1), TABLE.z + side * (TABLE.wide / 2 + 0.45)],
        half: [0.30, 0.32],
      }))).flat(),
      { at: [BR.x(HEADCHAIR.u - 0.005), HEADCHAIR.z], half: [0.29, 0.31] },
    ], 3, -BR.side * Math.PI / 2),
  ];

  const DOORWAYS = [
    { id: 'quarters-door', between: ['deck5', 'quarters'], at: DOORS.quarters.at, span: [DOOR, HEAD], facing: QR.side * Math.PI / 2 },
    { id: 'briefing-door', between: ['deck5', 'briefing'], at: DOORS.briefing.at, span: [DOOR, HEAD], facing: BR.side * Math.PI / 2 },
  ];
  return {
    AREAS, DOORWAYS, Y, FRONT, WALL, DOOR, HEAD, TALL, FACE, TAU, QR, BR, DIVIDE, GAP, DESK, CHAIR, BED, TABLE, HEADCHAIR, BKEYS, BUNK, CHESS, TRIBBLES, DOORS,
  };
})();

export const ENGINEERING = (() => {
  const [X, Y, Z] = LAYOUT.engineering.at;
  const HALF = [7, 6];                                // the room's half width (x) and half length (z), to the walls
  const TALL = 5;                                     // floor to ceiling
  const AFT = Z - HALF[1];                            // the aft wall, where the engine's chamber opens
  const FORE = Z + HALF[1];                           // the forward wall, with the turbolift's doors
  const PORT = X + HALF[0];
  const STARBOARD = X - HALF[0];
  const MOUTH = { half: 3.0, high: 4.2 };                          // the opening of the engine's chamber in the aft wall
  const DEEP = { z: AFT - 7, half: 0.5, low: 1.3, high: 2.2 };     // its far end: how far back, how wide, its floor and roof
  const RINGS = 12;                                                // frames of the chamber, mouth to far end
  const RAIL = AFT + 0.75;                                         // the railing in front of it
  const HATCH = { z: Z - 3.6, wide: 1.1, high: 2.2, sill: 0.15 };  // the Jefferies tube's hatch in the port wall
  const TUBE = { from: [PORT + 0.45, Y + HATCH.sill], to: [PORT + 4.5, Y + 3.6], wide: 1.5, high: 2.3 };
  const LANDING = { at: [PORT + 5.9, Y + 3.6, HATCH.z], half: [1.4, 1.0], tall: 2.3 };
  const DOOR = { at: [X, Y, FORE], wide: 1.4, high: 2.4 };                                // the turbolift's doors; its car's floor is to be just outside them
  const UNIT = { at: [X, Z + 0.4], half: [0.8, 0.5], high: 0.95 };                        // the dilithium unit in the middle of the floor
  const GALLERY = { x: STARBOARD + 0.75, z: [Z + 2.3, Z + 5.4], y: Y + 2.4, half: 0.6 };  // the gallery up on the starboard wall
  const LADDER = { x: GALLERY.x + GALLERY.half + 0.12, z: Z + 4.6 };                      // its red ladder, against its edge
  const PLANT = {
    half: 9, aft: Z - 10, height: 7.2,
    tanks: [{ at: [-3.8, Z - 7.4], r: 2.15 }, { at: [3.1, Z - 7.1], r: 1.76 }],
    filter: { at: [-3.35, Z - 2.1], r: 1.25, height: 4.4 },
    coolant: { at: [-0.1, Z - 2.05], half: [2.35, 0.53], diameter: 0.65, span: 3 },
    stair: { x: -5.25, z: [Z - 3.35, Z + 0.85], width: 1.05, steps: 12 },
  };
  const { stair } = PLANT;
  const run = stair.z[1] - stair.z[0];
  const pitch = run / stair.steps;
  const gap = { kind: 'rect', at: [stair.x, (stair.z[0] + stair.z[1]) / 2], half: [stair.width / 2, run / 2] };
  const galleries = [
    { x: [stair.x - stair.width / 2, stair.x + stair.width / 2], z: [stair.z[1] - 0.03, Z + 2.7] },
    { x: [STARBOARD + 0.16, 5.8], z: [Z + 2.3, Z + 3.5] },
    { x: [4.7, 5.8], z: [Z - 6.5, Z + 2.3] },
  ];
  const galleryFloor = ({ x, z }) => ({
    kind: 'rect', at: [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2],
    half: [(x[1] - x[0]) / 2, (z[1] - z[0]) / 2], y: GALLERY.y,
  });
  const floorOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y ?? 0);
  // The turbolift's area at this stop, if turbolift.js gives one: the one whose floor runs just
  // outside the doors, at this deck's height.
  const OUT = [DOOR.at[0], DOOR.at[2] + 0.45];
  const CAR = TURBOLIFT.AREAS.find((area) => area.shapes.some((shape) => within(shape, OUT[0], OUT[1]) && Math.abs(floorOf(shape, OUT[0], OUT[1]) - Y) < 0.5));
  const ALONE = TURBOLIFT.AREAS.length === 0;                    // no lift built yet: the stand-in panels carry the owner

  const UP = [LANDING.at[0] - 0.2, LANDING.at[1], LANDING.at[2]];
  const FOOT = [PORT - 0.95, Y, HATCH.z];             // where the ladder sets the owner down, before the hatch
  const T = LAYOUT.transporter;
  const STAND_IN = { call: [T.at[0] + T.half[0] - 0.06, T.at[1] + 1.4, T.at[2] + 2.6], back: [T.at[0] + 2.6, T.at[1], T.at[2] + 2.2] };

  const AREAS = [
    {
      id: 'engineering',
      name: 'Engineering',
      zone: 'engineering',
      origin: [X, Y, Z],
      budget: 108000,
      lights: 4,
      spawn: { at: [X, Y, FORE - 0.9], facing: 0 },
      shapes: [
        { kind: 'rect', at: [X, Z], half: [HALF[0] - 0.4, HALF[1] - 0.4], y: Y, holes: [gap] },
        { kind: 'rect', at: [DOOR.at[0], FORE + 0.05], half: [DOOR.wide / 2 - 0.1, 0.5], y: Y },   // through the turbolift's doors
        { kind: 'rect', at: [X, (PLANT.aft + FORE - 0.38) / 2], half: [PLANT.half - 0.35, (FORE - 0.38 - PLANT.aft) / 2 - 0.2], y: Y, holes: [gap] },
      ],
      blocks: [
        { at: [X, RAIL - 0.1], half: [MOUTH.half + 0.8, 0.45] },            // the railing before the engine
        { at: [PORT - 0.75, Z + 1.6], half: [0.75, 3.75] },                 // the bank of consoles, port
        { at: [STARBOARD + 0.5, Z], half: [0.5, 1.7] },                     // the chief engineer's station
        { at: UNIT.at, half: [UNIT.half[0] + 0.05, UNIT.half[1] + 0.05] },  // the dilithium unit
        { at: [LADDER.x, LADDER.z], half: [0.1, 0.32] },                    // the gallery's ladder
        ...PLANT.tanks.map(({ at, r }) => ({ at, r: r + 0.13 })),
        { at: PLANT.filter.at, r: PLANT.filter.r + 0.13 },
        { at: PLANT.coolant.at, half: PLANT.coolant.half },
        { at: [PORT, HATCH.z], half: [0.15, 1.42] },
        { at: [PORT + 0.57, HATCH.z], half: [0.43, 0.79], high: Y + 0.09 },
        { at: [-6.86, Z + 5.4], half: [0.15, 0.14], high: Y + 0.09 },
        { at: [5.80, Z - 6.54], half: [0.15, 0.17], high: Y + 0.09 },
        ...[-1, 1].flatMap((side) => Array.from({ length: 5 }, (_, i) => ({
          at: [side * (3.4 + 0.44 * i), PLANT.aft + 0.42 + 0.14 * (i % 2)], r: 0.20,
        }))),
        ...[-1, 1].map((side) => ({
          at: [stair.x + side * (stair.width / 2 + 0.02), stair.z[0] + 0.35],
          half: [0.06, 0.51], high: Y + 0.08,
        })),
        { at: [0, PLANT.aft + 0.65], half: [1.06, 0.4] },
        { at: [-2.55, Z - 3.14], half: [0.15, 0.17] },
        { at: [2.58, Z - 3.14], half: [0.15, 0.17] },
        { at: [1.27, Z - 4.95], half: [0.24, 0.17] },
      ],
      anchors: {
        railing: { at: [X, Y, RAIL + 0.6], facing: 0 },
        chief: { at: [STARBOARD + 2.6, Y, Z], facing: Math.PI / 2 },
        hatch: { at: FOOT, facing: -Math.PI / 2 },
      },
    },
    {
      id: 'jefferies',
      name: 'Jefferies tube',
      zone: 'engineering',
      origin: LANDING.at,
      budget: 14000,
      lights: 1,
      spawn: { at: UP, facing: -Math.PI / 2 },
      shapes: [{ kind: 'rect', at: [LANDING.at[0], LANDING.at[2]], half: LANDING.half, y: LANDING.at[1] }],
      blocks: [{ at: [LANDING.at[0] + 0.04, HATCH.z + 0.9], half: [0.57, 0.22] }],
      anchors: { junction: { at: UP, facing: -Math.PI / 2 } },
    },
    {
      id: 'engineering-gallery',
      name: 'Engineering gallery',
      zone: 'engineering',
      origin: [GALLERY.x, GALLERY.y, (GALLERY.z[0] + GALLERY.z[1]) / 2],
      budget: 5000,
      lights: 0,
      spawn: { at: [GALLERY.x, GALLERY.y, LADDER.z], facing: -Math.PI / 2 },
      shapes: [
        { kind: 'rect', at: [GALLERY.x, (GALLERY.z[0] + GALLERY.z[1]) / 2], half: [GALLERY.half - 0.2, (GALLERY.z[1] - GALLERY.z[0]) / 2 - 0.25], y: GALLERY.y },
        ...galleries.map(galleryFloor),
        ...Array.from({ length: stair.steps }, (_, i) => ({
          kind: 'rect', at: [stair.x, stair.z[0] + (i + 0.5) * pitch],
          half: [stair.width / 2, pitch / 2 + 0.00001],
          y: Y + ((i + 1) / stair.steps) * (GALLERY.y - Y),
        })),
      ],
      blocks: [],
    },
  ];

  const DOORWAYS = CAR ? [{ id: 'engineering-lift', between: [CAR.id, 'engineering'], at: DOOR.at, span: [DOOR.wide, DOOR.high], facing: 0 }] : [];
  return {
    AREAS, DOORWAYS, X, Y, Z, HALF, TALL, AFT, FORE, PORT, STARBOARD, MOUTH, DEEP, RINGS, RAIL, HATCH, TUBE, LANDING, DOOR, UNIT, GALLERY, LADDER, OUT, ALONE, UP, FOOT, STAND_IN, PLANT, galleries,
  };
})();

export const SICKBAY = (() => {
  const [SX, Y, SZ] = LAYOUT.sickbay.at;
  const SIDE = Math.sign(SX);                         // the side of the ship the rooms are on
  const BEARING = SIDE * Math.PI / 2;                 // the way the rooms lie from the corridor, outboard
  const SPUR = LAYOUT.corridors.spur;                 // the corridor's middle line, its x
  const WALL = SPUR + LAYOUT.corridors.half + 0.18;   // the rooms' inboard wall, its outer face just behind the corridor's
  const DEEP = 8;                                     // the rooms' depth, out from the corridor
  const OUT = WALL + DEEP / 2;                        // how far out the rooms' middle line is
  const C = [SIDE * OUT, SZ];                         // the middle of the examination room
  const TALL = 3.0;
  const EXAM = [-2.5, 2.5];                           // the examination room, across (u), its doors from the corridor at u 0
  const WARD = [-10, -2.5];
  const OFFICE = [2.5, 6.5];
  const V = [-DEEP / 2, DEEP / 2];                    // in (v, toward the corridor) to out
  const DOOR = { wide: 1.4, high: 2.3 };
  const INNER = { v: -1.6, wide: 1.3, high: 2.3 };    // the doors from the examination room to the ward and the office
  const BEDS = [-3.9, -5.6, -7.3, -9.0];              // the biobeds, across the ward, the first nearest the doors
  const PANEL = { w: 1.3, h: 0.72, y: 1.95 };         // a biobed's readout, its middle this high over the floor
  const BARS = 5;
  const FRAME = { shut: 1.15, back: 0.4 };            // where the surgical frame stands along the table: over the patient, drawn back to the foot
  // A point of the rooms, from across (u) and out (v), to [x, z] on the deck.
  const cos = Math.cos(BEARING);
  const sin = Math.sin(BEARING);
  const at = (u, v) => [C[0] + u * cos + v * sin, C[1] - u * sin + v * cos];
  const point = (u, y, v) => {
    const [x, z] = at(u, v);
    return [x, y, z];
  };
  const rect = (u0, u1, v0, v1, y = Y) => ({ kind: 'rect', at: at((u0 + u1) / 2, (v0 + v1) / 2), half: [(u1 - u0) / 2, (v1 - v0) / 2], turn: BEARING, y });
  const block = (u, v, hu, hv) => ({ at: at(u, v), half: [hu, hv], turn: BEARING });
  const IN = BEARING + Math.PI;                       // the facing that looks out, away from the corridor
  const OUTWARD = BEARING;                            // the facing that looks back toward the corridor

  ///////////////
  // The floor plan
  ///////////////

  const floorOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y ?? 0);
  // The corridor's area, if turbolift.js gives one: the one whose floor runs where this floor ends,
  // at the corridor's middle line, on this deck.
  const REACH = -(OUT - SPUR);                        // v of the corridor's middle line
  const MEET = at(0, REACH + 0.3);
  const HALL = TURBOLIFT.AREAS.find((area) => area.shapes.some((shape) => within(shape, MEET[0], MEET[1]) && Math.abs(floorOf(shape, MEET[0], MEET[1]) - Y) < 0.5));
  const ALONE = TURBOLIFT.AREAS.length === 0;                    // no corridor built yet: the stand-in panels carry the owner
  const T = LAYOUT.transporter;
  const STAND_IN = { call: [T.at[0] + T.half[0] - 0.09, T.at[1] + 1.4, T.at[2] + 1.6], back: [T.at[0] + 2.6, T.at[1], T.at[2] + 1.4] };
  const SPAWN = point(0, Y, V[0] + 0.9);
  const M = 0.35;                                     // how near a wall the feet come

  const AREAS = [
    {
      id: 'sickbay',
      name: 'Sickbay',
      zone: 'sickbay',
      origin: point(0, Y, 0),
      budget: 38500,
      lights: 1,
      spawn: { at: SPAWN, facing: IN },
      shapes: [
        rect(EXAM[0] + M, EXAM[1] - M, V[0] + M, V[1] - M),
        rect(-DOOR.wide / 2 + 0.1, DOOR.wide / 2 - 0.1, REACH, V[0] + M + 0.1),     // out through the doors to the corridor's middle
      ],
      blocks: [
        block(0, 0.9, 0.8, 1.1),                      // the examination table but its head, where the eye of whoever lies on it is
        block(0, V[1] - 0.55, EXAM[1] - 0.2, 0.55),   // the cabinets
        block(EXAM[0] + 0.32, 1.6, 0.55, 0.95),       // the tall cabinet
      ],
      anchors: {
        table: { at: point(0, Y, -0.8), facing: IN },
        doors: { at: SPAWN, facing: IN },
      },
    },
    {
      id: 'sickbay-ward',
      name: 'Sickbay ward',
      zone: 'sickbay',
      origin: point((WARD[0] + WARD[1]) / 2, Y, 0),
      budget: 31500,
      lights: 1,
      spawn: { at: point(WARD[1] - 1.4, Y, INNER.v), facing: BEARING + Math.PI / 2 },
      shapes: [
        rect(WARD[0] + M, WARD[1] - M, V[0] + M, V[1] - M),
        rect(WARD[1] - 0.6, WARD[1] + 0.6, INNER.v - INNER.wide / 2 + 0.1, INNER.v + INNER.wide / 2 - 0.1),   // through the doors
        rect(WARD[1] - 0.6, WARD[1] + 0.6, V[0] + M, V[1] - M),                                        // open treatment ward
      ],
      blocks: [
        ...BEDS.map((u) => block(u, V[1] - 1.45, 0.72, 0.95)),  // leave the head clear for the seated eye
        block(-3.65, -3.64, 0.77, 0.28),                        // the ward console
        block(-3.68, -2.83, 0.28, 0.29),                        // its swivel chair
        block(-7.25, -3.72, 1.98, 0.27),                        // the cabinet bank against the wall
        block(WARD[1] + 0.08, 1.66, 0.29, 0.59),                 // the ward divider's plinth
      ],
      anchors: { beds: { at: point(-6.5, Y, -1.5), facing: IN } },
    },
    {
      id: 'sickbay-office',
      name: "Doctor's office",
      zone: 'sickbay',
      origin: point((OFFICE[0] + OFFICE[1]) / 2, Y, 0),
      budget: 17500,
      lights: 1,
      spawn: { at: point(OFFICE[0] + 1.1, Y, INNER.v), facing: BEARING - Math.PI / 2 },
      shapes: [
        rect(OFFICE[0] + M, OFFICE[1] - M, V[0] + M, V[1] - M),
        rect(OFFICE[0] - 0.6, OFFICE[0] + 0.6, INNER.v - INNER.wide / 2 + 0.1, INNER.v + INNER.wide / 2 - 0.1),
      ],
      blocks: [
        block(4.6, 0.95, 1.2, 0.55),
        block(4.6, -0.25, 0.31, 0.30),
        block(4.6, 2, 0.31, 0.30),
        block(OFFICE[1] - 0.35, V[1] - 0.45, 0.21, 0.21),
      ],
      anchors: { desk: { at: point(4.6, Y, -0.6), facing: IN } },
    },
  ];

  const DOORWAYS = [
    { id: 'sickbay-ward-doors', between: ['sickbay', 'sickbay-ward'], at: point(WARD[1], Y, INNER.v), span: [INNER.wide, INNER.high], facing: BEARING + Math.PI / 2 },
    { id: 'sickbay-office-doors', between: ['sickbay', 'sickbay-office'], at: point(OFFICE[0], Y, INNER.v), span: [INNER.wide, INNER.high], facing: BEARING - Math.PI / 2 },
    ...(HALL ? [{ id: 'sickbay-doors', between: [HALL.id, 'sickbay'], at: point(0, Y, V[0]), span: [DOOR.wide, DOOR.high], facing: IN }] : []),
  ];
  return {
    AREAS, DOORWAYS, Y, BEARING, DEEP, C, TALL, EXAM, WARD, OFFICE, V, DOOR, INNER, BEDS, PANEL, BARS, FRAME, cos, sin, at, point, IN, ALONE, STAND_IN, SPAWN,
  };
})();
// Refit measurements. Builders install a room's geometry and its matching floor together.
const [tx, ty, tz] = LAYOUT.transporter.at;
const [bx, by, bz] = LAYOUT.bridge.at;
const [ex, ey, ez] = LAYOUT.engineering.at;

export const KELVIN = {
  hull: {
    saucer: { at: [0, LEVEL, CORE], diameter: 11.7, rim: 0.42 },
    nacelles: { x: 3, y: 9.2, length: 13.8, shoulder: 1.8, tail: 1.05, aft: -12.1 },
    secondary: { axis: 4.6, length: 7.6, beam: 2.9, stern: toShip([0, 0, -222])[2], deflector: 1.9 },
  },
  bridge: {
    at: LAYOUT.bridge.at, radius: 6.2, height: 3.1,
    viewer: { at: [bx, by + 1.65, bz + 4.5], span: [7.2, 2.75] },
    platform: { at: [bx, by + 0.22, bz - 0.7], radius: 2.05 },
    helm: { at: [bx, by, bz + 2.5], width: 4 },
    lift: { bearing: -Math.PI + 0.62, span: [1.5, 2.3], side: 'starboard' },
  },
  transporter: {
    at: LAYOUT.transporter.at, half: LAYOUT.transporter.half,
    doorway: TRANSPORTER.DOORWAY,
    dais: { at: [tx, ty + TRANSPORTER_DAIS.rise, tz + TRANSPORTER_DAIS.offset], radius: TRANSPORTER_DAIS.radius },
    booth: { at: [TRANSPORTER.BOOTH.at[0], ty, TRANSPORTER.BOOTH.at[1]], half: TRANSPORTER.BOOTH.half },
    pads: { radius: TRANSPORTER_DAIS.lens, pitchRadius: TRANSPORTER_DAIS.pitch, crownY: ty + TRANSPORTER.NOOK_HIGH },
  },
  corridors: { ...LAYOUT.corridors, height: 2.7 },
  lift: { diameter: 2.16, height: 2.3, stops: TURBOLIFT.STOPS },
  quarters: { at: LAYOUT.quarters.at, half: [4.3, 3.4], height: 2.7 },
  briefing: { at: LAYOUT.briefing.at, half: [4.3, 3.6], height: 2.7 },
  sickbay: {
    at: SICKBAY.AREAS[0].origin, height: 3,
    ward: { at: SICKBAY.AREAS[1].origin, half: [3.75, 4] },
    office: { at: SICKBAY.AREAS[2].origin, half: [2, 4] },
    bed: { length: 2.15, width: 0.82, height: 0.9 },
  },
  engineering: {
    at: [ex, ey, ez - 2], half: [9, 8], height: 7.2,
    lift: ENGINEERING.DOOR.at, galleryY: ey + 2.4, stairWidth: 1.05,
    tank: { height: 4.4, diameter: 2.5 },
    water: { diameter: 0.65, span: 3 },
  },
};

const bayY = -43.8;
const bayFloor = (depth, z) => ({ kind: 'rect', at: [0, z], half: depth, y: bayY });
export const SHUTTLEBAY = {
  deck: { at: [0, bayY, -210.5], half: [13, 11.5], height: 9 },
  hall: { at: [0, bayY, -190], half: [4.5, 9], height: 5.6 },
  transfer: { at: [0, bayY, -182.2], facing: 0 },
  engineering: { at: [0, ey, ez - 4], facing: Math.PI },
  arrival: { at: [0, bayY, -226.2], facing: Math.PI },
  stern: { at: [0, bayY, -222], span: [19, 8] },
  berth: { at: [0, 0, -10.6], radius: 1.25 },
  AREAS: [
    {
      id: 'shuttlebay', name: 'Aft shuttlebay', zone: 'shuttlebay', budget: 42000, lights: 3,
      origin: [0, bayY, -210.5],
      spawn: { at: [0, bayY, -226.2], facing: Math.PI },
      shapes: [{
        kind: 'poly', y: bayY,
        points: [[-9.15, -221.7], [9.15, -221.7], [11.40, -216.1], [11.40, -199.3], [-11.40, -199.3], [-11.40, -216.1]],
      }, bayFloor([1.65, 0.6], -199), bayFloor([1.3, 2.95], -224.35)],
      blocks: [
        { at: [-7.6, -212], half: [2, 3.2] },
        { at: [7.6, -209], half: [2, 3.2] },
      ],
    },
    {
      id: 'shuttle-hall', name: 'Shuttle arrival hall', zone: 'shuttle-hall', budget: 28000, lights: 2,
      origin: [0, bayY, -190],
      spawn: { at: [0, bayY, -196.8], facing: Math.PI },
      shapes: [bayFloor([4.15, 8.65], -190), bayFloor([1.65, 0.6], -199)],
      anchors: { transfer: { at: [0, bayY, -182.2], facing: 0 } },
      blocks: [
        { at: [-3.89, -190], half: [0.43, 8.65] },
        { at: [3.89, -190], half: [0.43, 8.65] },
        { at: [1.12, -181.68], half: [0.24, 0.22] },
      ],
    },
  ],
  DOORWAYS: [
    { id: 'shuttle-bulkhead', between: ['shuttlebay', 'shuttle-hall'], at: [0, bayY, -199], span: [3.6, 3], facing: Math.PI },
  ],
};

export const HELM = BRIDGE.SEAT;
export const ROOM_PLAN = { climb: 0.45, eye: 1.7, hull: HULL, pads: PADS, porch: PORCH, budget: BUDGET };
