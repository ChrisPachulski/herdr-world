// The Twinhull's floor plan: the hull's measures every file builds to, how the rooms line up with the
// hull, where the owner stands outside, the doorway on the airstair, and every area, doorway, block
// and fitting of the inside. Every file in this folder reads its measurements from here and none
// changes them. The areas and doorways are written here, each under the file that builds it
// (AREAS.ramp, DOORWAYS.cabin, ...); that file hands them on as its own AREAS and DOORWAYS, and
// twinhull.js puts them together. design.md beside the ship's scratch folder says why each is so.
//
// One set of coordinates for the hull and the rooms: metres at true size, the hangar deck at y = 0,
// the ship centred on x = 0, the nose toward +z, port toward +x (the pilot, facing +z, has -x on the
// right hand). The hull is built at true size, so a point of the hull is the same point of the room
// (the threshold's scale is 1 and its room point is its ship point).
//
// A facing is a yaw: 0 looks toward -z (aft), PI toward +z (forward), -PI / 2 toward +x (port),
// PI / 2 toward -x (starboard).
//
// The ship: two tall narrow hulls, each with a raked bow, joined over most of their length by the
// bridge, one box spanning both whose underside is the arched tunnel between them; a crew pod, a
// rounded nacelle under a glass canopy, stands on the bridge's roof forward. One deck runs through
// both hulls and the bridge: the passenger cabin down the port hull, the middeck down the starboard
// hull, the ramp bay between them in the bridge. The pod's floor is a storey up. The way aboard: in
// between the bows, up the airstair that swings down from the tunnel's roof into the bay, up the
// ladder through the floor hatch beside the pilot's seat.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

///////////////
// Heights
///////////////

export const KEEL = 1.15;    // the hulls' keels over the hangar deck, standing on their gear: legs long enough to see (frame 13)
export const HAUNCH = 2.2;   // the tunnel's roof where it meets the hulls' inner faces
export const BELLY = 2.75;   // the tunnel's roof on the middle line: the bridge's underside, its crown
export const MAIN = 3.0;     // the main deck: the bay, the cabin, the middeck
export const CEIL = 5.2;     // the main deck's ceiling
export const ROOF = 5.5;     // the hulls' decks and the bridge's roof, outside
export const POD = 5.55;     // the flight deck's floor in the pod
export const POD_CEIL = 7.4; // the pod's ceiling over the aft station, inside
export const EYE = 1.7;      // the owner's eye over the floor
export const CLIMB = 0.45;   // the highest step the feet take
export const OFF = 0.40;     // how far a floor stops short of a wall across it, so the eye keeps clear of it

///////////////
// The hull
///////////////

// The two hulls (demi-hulls), port at +x and starboard at -x. `x` is each hull's middle line, `half`
// its half beam at the waterline-like widest, `top` its deck edge; the stations run from the transom
// to the stem head: at each, `k` scales the section across and `low` is the bottom of the section
// there (the keel at 0.75 amidships, rising into the raked stem at the bow and to the boat-tailed
// stern under the engine). SECTION is the hull's section at k = 1, as [x from the middle line, y],
// round from the keel up the port side to the deck edge; the starboard side mirrors it.
export const HULL = {
  x: 3.8,
  half: 1.42,
  top: ROOF,
  stern: -8.2,
  stem: 9.15,
  stations: [
    { z: -8.2, k: 0.86, low: 1.35 },
    { z: -7.6, k: 0.98, low: 1.22 },
    { z: -6.8, k: 1.0, low: KEEL },
    { z: 5.0, k: 1.0, low: KEEL },
    { z: 6.2, k: 0.92, low: 1.3 },
    { z: 7.2, k: 0.74, low: 1.65 },
    { z: 8.1, k: 0.46, low: 2.3 },
    { z: 8.75, k: 0.22, low: 3.4 },
    { z: 9.15, k: 0.05, low: 4.6 },
  ],
  section: [[0.34, KEEL], [0.9, 1.31], [1.26, 1.67], [1.4, 2.2], [1.42, 3.58], [1.45, ROOF]],
};
// The station a hull has at z, between the two either side of it.
export function hullAt(z) {
  const s = HULL.stations;
  if (z <= s[0].z) return { ...s[0], z };
  for (let i = 0; i < s.length - 1; i += 1) {
    if (z <= s[i + 1].z) {
      const f = (z - s[i].z) / (s[i + 1].z - s[i].z);
      return { z, k: s[i].k + (s[i + 1].k - s[i].k) * f, low: s[i].low + (s[i + 1].low - s[i].low) * f };
    }
  }
  return { ...s[s.length - 1], z };
}
// A point of a hull's section at z: [x from its middle line, y], for the section point i, its bottom
// raised to the station's `low` and its width scaled by `k`.
export function hullPoint(z, i) {
  const { k, low } = hullAt(z);
  const [x, y] = HULL.section[i];
  return [x * k, low + ((y - KEEL) * (ROOF - low)) / (ROOF - KEEL)];
}
// Half the room inside a hull at z: the skin less its frames and lining. 0 where there is no room.
export const hullInside = (z) => Math.max(0, HULL.half * hullAt(z).k - 0.17);

// The bridge: one box over the tunnel joining the hulls, from its aft face to its front face, its
// sides the hulls' inner faces. The tunnel's roof is an arch across it, HAUNCH at the hulls and BELLY
// on the middle line (tunnelY); forward of the bridge the arch runs on under the foredeck, a deck at
// MAIN between the bows, to its own front edge.
export const BRIDGE = { aft: -6.6, fore: 4.8, inner: HULL.x - HULL.half + 0.02, foredeck: 7.6 };
export const tunnelY = (x) => HAUNCH + (BELLY - HAUNCH) * Math.cos((Math.min(1, Math.abs(x) / BRIDGE.inner) * Math.PI) / 2);

// The crew pod on the bridge's roof: a rounded nacelle, its stations from its aft face to its nose,
// each with its half width `half`, its top `top` and its floor at ROOF; its section rounds over with
// `round` (0 a box, 1 an ellipse). Forward of CANOPY.aft and above CANOPY.sill it is glass: the canopy,
// one bubble from the sill up and over, framed by CANOPY.bows (z of its frames: its aft arch, and
// one bow ahead of the pilot, so nothing nests across the view between the two hulls' bows). There is
// no centre post: `post` is the bow ahead of which the bubble is one piece, the one seat being on the
// middle line.
export const PODHULL = {
  stations: [
    { z: -2.0, half: 1.42, top: 7.3 },
    { z: -1.6, half: 1.6, top: 7.55 },
    { z: 2.0, half: 1.6, top: 7.62 },
    { z: 3.6, half: 1.55, top: 7.7 },
    { z: 4.8, half: 1.36, top: 7.48 },
    { z: 5.7, half: 0.98, top: 7.0 },
    { z: 6.3, half: 0.5, top: 6.48 },
    { z: 6.45, half: 0.08, top: 6.12 },
  ],
  round: 0.7,
};
export const CANOPY = { aft: 2.3, sill: 6.25, bows: [2.3, 4.8], post: 4.8 };
// The pod's half width and its top at z, outside.
export function podAt(z) {
  const s = PODHULL.stations;
  if (z <= s[0].z) return { ...s[0], z };
  for (let i = 0; i < s.length - 1; i += 1) {
    if (z <= s[i + 1].z) {
      const f = (z - s[i].z) / (s[i + 1].z - s[i].z);
      return { z, half: s[i].half + (s[i + 1].half - s[i].half) * f, top: s[i].top + (s[i + 1].top - s[i].top) * f };
    }
  }
  return { ...s[s.length - 1], z };
}
// A point of the pod's outer skin at z, `a` of the way round from the floor's port edge (0) over the
// top (0.5) to the floor's starboard edge (1): a superellipse between the floor and the top.
export function podPoint(z, a) {
  const { half, top } = podAt(z);
  const t = Math.PI * a;
  const e = 2 / (1 + PODHULL.round * 3);
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [half * Math.sign(c) * Math.abs(c) ** e, ROOF + (top - ROOF) * Math.abs(s) ** e, z];
}
// Half the room inside the pod at z and height y over its floor: the skin less 0.14.
export function podInside(z, y = 1.0) {
  const { half, top } = podAt(z);
  const rise = Math.min(0.999, Math.max(0, (POD + y - ROOF) / (top - ROOF)));
  const e = 2 / (1 + PODHULL.round * 3);
  const c = Math.sqrt(Math.max(0, 1 - rise ** (2 / e))) ** e;
  return Math.max(0, half * c - 0.14);
}

// The engines. Each hull ends in a big drive nacelle on its middle line; two small ones stand on
// pylons on the bridge's roof aft of the pod. `at` is the middle of the nozzle's exit, `r` its radius,
// `long` the nacelle's length forward of the exit. Each hull has two lift nozzles in its keel, which
// light as the ship lifts off and blow their column down onto the deck.
export const ENGINES = {
  hull: { at: [HULL.x, 2.55, -9.9], r: 0.72, long: 2.4 },
  bridge: { at: [1.35, 6.45, -6.4], r: 0.42, long: 2.5, pylon: 0.55 },
  lift: [4.0, -4.6].map((z) => ({ at: [HULL.x, KEEL, z], r: 0.42 })),
};

// The landing legs: two to a hull, each folding up into a well in the keel behind its doors.
export const GEAR = { legs: [[HULL.x, 4.3], [HULL.x, -5.4], [-HULL.x, 4.3], [-HULL.x, -5.4]], well: [0.62, 1.5] };

// The fins: one on the outboard side of each hull's stern, standing well over the pod.
export const FIN = { root: [-8.0, -5.4], tip: [-8.25, -7.1], low: ROOF, high: 8.8, x: HULL.x + HULL.half - 0.2, thick: 0.22 };

// The nav lamps: red to port (+x), green to starboard, on the fin tips and the hull shoulders; white
// at each stern and on each bow's stem head.
export const NAV = {
  port: [[FIN.x + 0.12, FIN.high - 0.1, -7.7], [HULL.x + HULL.half, ROOF - 0.35, 5.6]],
  starboard: [[-FIN.x - 0.12, FIN.high - 0.1, -7.7], [-HULL.x - HULL.half, ROOF - 0.35, 5.6]],
  stern: [[HULL.x, ROOF - 0.5, HULL.stern - 0.05], [-HULL.x, ROOF - 0.5, HULL.stern - 0.05]],
  stem: [[HULL.x, ROOF + 0.35, HULL.stem - 0.05], [-HULL.x, ROOF + 0.35, HULL.stem - 0.05]],
};

///////////////
// The airstair
///////////////

// The way aboard: a stair in a door in the tunnel's roof, hinged at its aft end on the bay floor's
// edge, that swings down until its foot rests on the deck. It is two sections: the door itself, UPPER
// steps long, and the lower flight nested inside it, which runs out of it once the door is down
// (as a belly hatch with built-in steps does, B-52H frame 21; a ramp to the ground, Chinook frame
// 19). Its steps are `rise` high and `going` deep, `steps` of them from the deck to the bay floor,
// a stair of THETA (35.8 degrees). Its treads are `half` either side of the middle; the well in the
// floor it stows in is `well` either side and runs from the hinge forward as far as the door is long.
const RISE = MAIN / 16;
const GOING = 0.26;
export const STAIR = {
  hinge: [0, MAIN, -1.2],
  rise: RISE,
  going: GOING,
  steps: 16,
  upper: 9,
  lower: 7,
  half: 0.5,
  skirt: 0.62,
  well: 0.7,
};
export const THETA = Math.atan2(RISE, GOING);
export const STEP = Math.hypot(RISE, GOING);                                   // one step along the stair's slope
STAIR.foot = STAIR.hinge[2] + STAIR.steps * GOING;                             // where its foot rests on the deck
STAIR.end = STAIR.hinge[2] + STAIR.upper * STEP;                               // the well's forward edge: the door's length, stowed
// The drawn edges are float32 vertices measured from the hinge, before its world translation.
const treadEnds = Array.from({ length: STAIR.steps }, (_, i) => Math.fround((i + 1) * GOING));
// The height of the tread underfoot at z once the stair is down: tread k covers the going from
// (k - 1) to k steps forward of the hinge and stands k rises under the bay floor; the bay floor aft
// of the hinge, the deck past the foot.
export function stepY(z) {
  const d = z - STAIR.hinge[2];
  if (d <= 0) return MAIN;
  const tread = treadEnds.findIndex(end => d <= end);
  return tread < 0 ? 0 : MAIN - (tread + 1) * RISE;
}
// How far the door has swung down (0 stowed to THETA down) and how far the lower flight has run out
// of it (0 nested to its full length along the slope), with the doors `ajar` open. doors() and the
// porch's floor are told that eased as world/cabin.js eases it, fast through its middle, so the
// motion is written in the share of the time it takes (`timeOf` undoes the easing): the door swings
// over the first SWUNG of it, the flight runs out along the slope only once the door is at rest (so
// nothing of it swings out over someone walking up), and by STILL all of it stands still with the
// rails up, just before the cabin lets the feet through the doorway (0.6). DOWN is STILL as they are
// told it: from there on the treads take the feet, so boarding is walking straight on and up.
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v) => Math.min(1, Math.max(0, v));
const easeOf = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const timeOf = (e) => (e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2);
const span = (from, to, ajar) => smooth(clamp((timeOf(clamp(ajar)) - from) / (to - from)));
const SWUNG = 0.34;
const STILL = 0.56;
export const DOWN = easeOf(STILL);
export const swingOf = (ajar) => THETA * span(0, SWUNG, ajar);
export const runOf = (ajar) => STAIR.lower * STEP * span(SWUNG, STILL, ajar);
export const railsOf = (ajar) => span(0.42, STILL, ajar);  // the handrails, 0 folded flat to 1 standing

///////////////
// The doorway on the stair, and how the room lines up with the hull
///////////////

// The doorway is across the stair where the eye of someone climbing it passes the tunnel's roof: the
// riser between tread 11 and tread 12, eleven goings forward of the hinge, its sill the height of
// tread 11. Everything above the stair from there in is the room, drawn through the doorway; the hull
// keeps the stair below it. It faces forward and down the stair (`out` 0). The hollow behind it is
// the well and the bay over it, up to the bay's ceiling and back past the hinge. The bay floor, 2.06 m
// over the sill, is not on the doorway's storey: walking about the bay never lowers the stair.
export const SILL = [0, MAIN - 11 * RISE, STAIR.hinge[2] + 11 * GOING];
export const THRESHOLD = {
  ship: SILL,
  room: SILL,
  out: 0,
  turn: 0,
  scale: 1,
  half: 0.6,
  high: 2.4,
  hollow: { wide: 2 * STAIR.well, high: CEIL + 0.35 - SILL[1], deep: SILL[2] - STAIR.hinge[2] + 1.0 },
  storey: 1.9,
  far: 40,      // past any room of hers: the stair stays down behind the owner on the berth, so it is the way out
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the stair's treads once it is DOWN (until then the deck
// runs on to its foot plate, and no further); the hulls with
// their engines, which the feet go round (the gear stands under them); where boarding brings the
// owner to stand, in the tunnel facing up the stair, as far back as the cabin still lowers it by
// itself for someone facing it (4.2 m from the sill), so it is down as they get to it; the one point
// they come round by, between the bows (one, so that the walk in never goes out and doubles back);
// and how far away walking gets them out. Boarding asks nothing: the hint names no key, since F on
// the porch would send the stair that is coming down back up.
const STAND = [0, EYE, SILL[2] + 4.1];
// Out of a room the owner is set down on the berth astern of her, on the tunnel's line, facing (as
// every way out faces, forward) up the tunnel at her own stern and the stair: the ship in front of
// them is the one the prompt names, never one berthed ahead, and the walk back in is straight on.
const EXIT = [0, EYE, ENGINES.hull.at[2] - 2.2];
// The glide in from where the owner starts, [x, y, z] in the hull: from ahead, in between the bows;
// from astern on the tunnel's line, straight up the tunnel; from anywhere else, out round the stern
// on that side if they start behind it, up that side clear of the hull, round its stem and in
// between the bows. Every point is clear of the hulls, their engines and the gear by a metre.
const WIDE = HULL.x + HULL.half + 1.8;  // the line up each side, clear of the hull's flank
function wayRound([x, , z]) {
  const side = Math.sign(x) || 1;
  const ahead = [[side * 0.6, EYE, HULL.stem + 1.6]];
  if (z > HULL.stem + 1) return Math.abs(x) > HULL.x - 1 ? ahead : [];
  if (Math.abs(x) < 1.4 && z < 0) return [];
  const out = Math.max(Math.abs(x), WIDE) * side;
  const points = [];
  if (z < HULL.stern - 0.5 && Math.abs(x) < WIDE) {
    const back = Math.min(z, ENGINES.hull.at[2] - 2);  // astern of the engines, before turning out
    if (z > back + 0.4) points.push([x, EYE, back]);
    points.push([out, EYE, back]);
  }
  points.push([out, EYE, HULL.stem + 0.4], [side * (HULL.x + 0.4), EYE, HULL.stem + 2.0], ...ahead);
  return points;
}
export const PORCH = {
  stand: STAND,
  look: [0, MAIN + 0.4, STAIR.hinge[2] - 0.6],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= STAIR.skirt + 0.04) {
      // Behind the doorway, under the stair's high end: never walked, but for the treads a stride
      // past the sill within the doorway once the stair is down. A stride up the stair is set down
      // on them past the sill for the doorway to take the feet into the room: whole, or cut just
      // past the sill (walkThrough in world/floorplan.js).
      const past = open >= DOWN && Math.abs(x) < THRESHOLD.half && z >= SILL[2] - 2 * STAIR.going;
      if (z >= STAIR.hinge[2] - 0.3 && z < SILL[2] - 0.01) return past ? stepY(z) : null;
      if (z >= SILL[2] - 0.01 && z <= STAIR.foot + 0.05) {
        if (open >= DOWN) return stepY(z);
        // Shut or moving, the deck runs on only to the foot plate: further in, the feet would be left
        // under treads they stand lower than, a riser more than a stride can climb once it is down.
        if (stepY(z) > 0) return null;
      }
    }
    return 0;
  },
  blocks: [-1, 1].map((side) => ({ kind: 'rect', at: [side * HULL.x, (ENGINES.hull.at[2] - 0.2 + HULL.stem + 0.1) / 2], half: [HULL.half + 0.1, (HULL.stem + 0.1 - ENGINES.hull.at[2] + 0.2) / 2] })),
  via: wayRound,
  away: 18,
  hint: false,      // nothing said: the stair coming down before them says it
  opensOnly: true,  // F here only lowers the stair, never raises one coming down (the bay lever raises it)
  exit: EXIT,                                       // where Esc sets the owner down on the deck, astern (cabin.js exitPose)
  exitLook: [0, EYE + 0.9, SILL[2]],                // and what they face from there, whichever way they came: up the tunnel, the stair's head
};

///////////////
// The helm
///////////////

// The pilot's seat, alone on the middle line under the canopy, its eye 1.2 m over the flight deck,
// looking out over the panel between the two bows.
export const HELM = {
  eye: [0, POD + 1.2, 3.65],
  look: [0, POD + 0.75, 23.65],
  stand: [-0.75, POD, 2.95],
};
// The fold-down jump seat on the starboard wall of the aft station, facing across to port.
export const JUMP = { eye: [-1.0, POD + 1.15, 0.6], look: [9.0, POD + 0.9, 0.6], stand: [-0.4, POD, 0.6] };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the eye
// is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; `facing`
// 1 for a seat looking forward, -1 for one looking aft.
export const seatBlocks = ([x, z], wide = 0.6, facing = 1) => [
  { at: [x, z - facing * 0.32], half: [wide / 2 + 0.1, 0.30] },    // raked back and headrest, with 0.12 m behind
  { at: [x, z + facing * 0.21], half: [wide / 2 + 0.1, 0.19] },     // the cushion, from 2 cm ahead of it to the pedestal
  { at: [x - wide / 2 + 0.03, z], half: [0.15, 0.07] },
  { at: [x + wide / 2 - 0.03, z], half: [0.15, 0.07] },
];

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
const PI = Math.PI;
export const LAYOUT = {
  // ramp.js: the stair's upper flight inside the doorway, the bay, the ladder up to the pod.
  bay: { x: BRIDGE.inner - 0.17, aft: -3.5, fore: 4.6 },          // its walls' inner faces: either side, aft and forward
  well: { half: STAIR.well, aft: STAIR.hinge[2], fore: STAIR.end, railOffset: 0.16 },
  rampLever: [0.95, MAIN + 1.0, STAIR.hinge[2] - 0.45],              // the stair's lever, on a post at the port side of the well's head
  ladder: { at: [0.875, 3.625], half: 0.24 },                         // the ladder's foot under the hatch, its rails `half` either side
  hatch: { at: [0.875, 3.625], half: 0.38 },                          // the floor hatch in the pod over it, square, beside the pilot's seat
  bayLamps: [[0, CEIL - 0.06, -2.4], [-1.4, CEIL - 0.06, 1.4], [1.4, CEIL - 0.06, 1.4]],  // strip lamps along the ceiling
  stairLamp: [0, CEIL - 0.06, 0.2],                                   // warm, over the well, down the stair
  doors: { z: -2.4, half: 0.42, high: 2.0 },                          // the doors through the hulls' inner walls, port and starboard
  // cockpit.js: the flight deck and the aft station in the pod.
  pilot: [HELM.eye[0], HELM.eye[2]],                                  // the pilot's seat, [x, z] of the seated eye
  jump: [JUMP.eye[0], JUMP.eye[2]],
  panel: { at: [0, 4.72], half: [1.05, 0.38], top: POD + 0.95 },     // the main panel and glare shield across the nose
  pedestal: { at: [0, 4.2], half: [0.15, 0.17] },                     // the stack of round dials between the knees
  throttles: [-0.48, POD + 0.85, 3.92],                               // the throttle quadrant at the pilot's right hand
  lift: [0.48, POD + 0.85, 3.92],                                     // the lift lever at the left
  overhead: { at: [0, 3.55], y: POD + 1.88 },                         // the overhead console over the pilot's head
  monitor: [0, POD + 1.0, 4.62],                                      // the middle display, which shows the sessions
  aftWall: -1.75,                                                     // the aft station's back wall, inside
  aftDesk: { at: [0, -1.42], half: [0.9, 0.25] },                     // its desk under the aft windows, facing aft
  aftScreen: [0.55, POD + 1.35, -1.68],                               // the monitor that shows flight.screen
  aftDoor: { x: -0.85, half: 0.38, high: 1.85 },                      // the door out onto the bridge-top walkway, kept shut
  lockers: [{ at: [1.2, -0.6], half: [0.16, 0.85] }, { at: [-1.2, -0.6], half: [0.16, 0.85] }],
  podLamps: [[0, POD_CEIL - 0.05, 0.3], [0, POD + 0.9, 4.3]],         // the aft station's dome lamp; the instruments' glow
  // cabin.js: the passenger cabin down the port hull.
  cabin: { x: HULL.x, aft: -6.4, fore: 5.6, aisle: 0.45 },            // its middle line, its bulkheads, half its aisle
  rows: [-5.4, -4.5, -3.6, -1.2, -0.3, 0.6, 1.5, 2.4, 3.3, 4.2],      // z of each row of two seats, one each side of the aisle
  seat: { half: [0.29, 0.3], at: [HULL.x - 0.75, HULL.x + 0.75] },    // a seat's footprint, and x of the inboard and outboard seats
  cabinWindows: [-5.85, -4.95, -4.05, -3.15, -0.75, 0.15, 1.05, 1.95, 2.85, 3.75, 4.65],  // z of the windows down the flank, between the rows
  windowBand: [MAIN + 0.85, MAIN + 1.4],                              // their sill and head, inside and out
  cabinLamps: [[HULL.x, CEIL - 0.08, -3.6], [HULL.x, CEIL - 0.08, 2.0]],
  // middeck.js: the middeck down the starboard hull.
  middeck: { x: -HULL.x, aft: -6.4, fore: 4.4 },                      // its middle line and its bulkheads
  lockers2: { x: -HULL.x - hullInside(0) - 0.02, z: [-1.4, 3.6] },    // the wall of square locker doors, outboard
  galley: { at: [-HULL.x - 0.85, -5.35], half: [0.42, 0.75] },        // the galley unit across the aft outboard corner
  rack: { at: [-HULL.x + 0.95, 1.4], half: [0.12, 0.9] },             // the mesh rack, inboard
  airlock: { at: [-HULL.x, MAIN + 1.05, 4.4], r: 0.55 },              // the round hatch in the forward bulkhead
  sideHatch: { at: [-HULL.x - HULL.half, MAIN + 1.05, 5.1], r: 0.5 }, // the round side hatch on the flank, outside the airlock
  ports: [-5.6, -4.0, -2.4, -0.8, 0.8, 2.4],                          // z of the round ports down the middeck's flank
  middeckLamps: [[-HULL.x, CEIL - 0.08, -3.8], [-HULL.x, CEIL - 0.08, 1.8]],
};

///////////////
// Floors
///////////////

const box = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2] });
const rect = (at, half) => ({ kind: 'rect', at, half });
const round = (v) => Math.round(v * 1000) / 1000;

// A block from x0 to x1 and z0 to z1 with a hole `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the hole: the eye is over the floor though the feet cannot reach it.
export function pierced(x0, x1, z0, z1, [ex, ez], g = 0.06) {
  const [xa, xb, za, zb] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)];
  return [box(xa, xb, za, ez - g), box(xa, xb, ez + g, zb), box(xa, ex - g, ez - g, ez + g), box(ex + g, xb, ez - g, ez + g)];
}

// The floor down a hull from z0 to z1 (z0 the aft), kept `clear` off its skin.
function down(side, z0, z1, clear = OFF, steps = 10) {
  const edge = [];
  for (let i = 0; i <= steps; i += 1) {
    const z = z0 + ((z1 - z0) * i) / steps;
    edge.push([round(Math.max(0.3, hullInside(z) - clear)), round(z)]);
  }
  const x = side * HULL.x;
  return { kind: 'poly', points: [...edge.map(([h, z]) => [x + h, z]), ...edge.slice().reverse().map(([h, z]) => [x - h, z])] };
}

// The pod's floor from z0 to z1, kept `clear` off its walls a metre up and no wider than `cap(z)`
// either side: the lining curves in over the eye, so a floor out to the walls a metre up puts the eye
// inside them.
function podFloor(z0, z1, clear = 0.3, steps = 8, cap = () => Infinity) {
  const edge = [];
  for (let i = 0; i <= steps; i += 1) {
    const z = z0 + ((z1 - z0) * i) / steps;
    edge.push([round(Math.max(0.3, Math.min(cap(z), podInside(z, 1.0) - clear))), round(z)]);
  }
  return { kind: 'poly', points: [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])] };
}

const B = LAYOUT.bay;
const D = LAYOUT.doors;
const W = LAYOUT.well;
const C = LAYOUT.cabin;
const M = LAYOUT.middeck;
const G = LAYOUT.galley;
const BAY_X = B.x - OFF;                                    // how far the bay floor reaches either side
const WALL_X = BRIDGE.inner;                                // the hulls' inner walls, between the bay and the hull rooms
// The jump seat's footprint, folded down: x0, x1, z0, z1.
const JUMP_SEAT = [JUMP.eye[0] - 0.35, JUMP.eye[0] + 0.15, JUMP.eye[2] - 0.3, JUMP.eye[2] + 0.3];
const EYE_CLEAR = 0.75;                                     // the pod's floors stop here either side under its lining: the wall panels stand 1.0 out at eye height
const BINS = 0.62;                                          // the hull rooms' floors stop this far off the skin: the bins and lockers stand 0.42 out at eye height
const BODY = 0.12;                                          // clearance for a walker's centre around projecting fittings
const wellMargin = W.railOffset + 0.034 + BODY;             // rail centreline, grab sleeve and room for the walker

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  ramp: [
    {
      id: 'stair',
      name: 'The airstair',
      zone: 'bay',
      budget: 6000,
      lights: 1,
      spawn: { at: [0, stepY(-0.9), -0.9], facing: 0 },
      // The stair's treads from just aft of the hinge (level with the bay floor there) out through
      // the doorway and a little past it, walked only while it is down.
      shapes: [{ ...box(-STAIR.half + 0.06, STAIR.half - 0.06, STAIR.hinge[2] - 0.12, SILL[2] + 0.45), floor: (x, z) => stepY(z), door: true }],
      anchors: {
        door: { at: SILL, facing: PI },
        head: { at: [0, MAIN, STAIR.hinge[2] - 0.05], facing: 0 },
      },
    },
    {
      id: 'bay',
      name: 'The ramp bay',
      zone: 'bay',
      budget: 18000,
      lights: 3,
      spawn: { at: [0, MAIN, -2.4], facing: PI },
      shapes: [
        // The bay floor round the well, and through each door in the hulls' inner walls.
        { ...box(-BAY_X, BAY_X, B.aft + OFF, B.fore - OFF), y: MAIN, holes: [box(-W.half - wellMargin, W.half + wellMargin, W.aft, W.fore + wellMargin)] },
        { ...box(BAY_X - 0.05, WALL_X + 0.12, D.z - D.half + 0.17, D.z + D.half - 0.17), y: MAIN },
        { ...box(-WALL_X - 0.12, -BAY_X + 0.05, D.z - D.half + 0.17, D.z + D.half - 0.17), y: MAIN },
      ],
      blocks: [
        rect([LAYOUT.ladder.at[0], LAYOUT.ladder.at[1] + 0.07], [LAYOUT.ladder.half + 0.19, 0.29]),  // the ladder's rails, rungs and braces, an eye's clearance round them
        // Include the box, its footplate and the knob throughout the lever's swing.
        box(LAYOUT.rampLever[0] - 0.12 - BODY, LAYOUT.rampLever[0] + 0.12 + BODY,
          LAYOUT.rampLever[2] - 0.285 - BODY, LAYOUT.rampLever[2] + 0.09 + BODY),
      ],
      anchors: {
        head: { at: [0, MAIN, STAIR.hinge[2] - 0.5], facing: 0 },
        ladder: { at: [LAYOUT.ladder.at[0], MAIN, LAYOUT.ladder.at[1] - 0.55], facing: PI },
        lever: { at: [LAYOUT.rampLever[0] + 0.1, MAIN, LAYOUT.rampLever[2] - 0.6], facing: PI },
        portDoor: { at: [BAY_X - 0.2, MAIN, D.z], facing: -PI / 2 },
        starboardDoor: { at: [-BAY_X + 0.2, MAIN, D.z], facing: PI / 2 },
      },
    },
  ],
  cockpit: [
    {
      id: 'flightdeck',
      name: 'The flight deck',
      zone: 'pod',
      budget: 22000,
      lights: 2,
      spawn: { at: [-0.7, POD, 2.6], facing: PI },
      shapes: [{ ...podFloor(1.2, 4.55, 0.3, 8, (z) => (z < CANOPY.aft + 0.3 ? EYE_CLEAR : 0.95)), y: POD }],
      blocks: [
        ...seatBlocks(LAYOUT.pilot),
        rect(LAYOUT.panel.at, LAYOUT.panel.half),
        rect(LAYOUT.pedestal.at, LAYOUT.pedestal.half),
        rect(LAYOUT.hatch.at, [LAYOUT.hatch.half + 0.05, LAYOUT.hatch.half + 0.05]),  // the hatch's coaming, round the opening
        rect([LAYOUT.throttles[0] - 0.08, LAYOUT.throttles[2] - 0.05], [0.12, 0.22]),  // the throttle quadrant at the seat's right
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        hatch: { at: [LAYOUT.hatch.at[0], POD, LAYOUT.hatch.at[1] - 0.7], facing: PI },
      },
    },
    {
      id: 'aftstation',
      name: 'The aft station',
      zone: 'pod',
      budget: 10000,
      lights: 0,
      spawn: { at: [0, POD, -0.6], facing: 0 },
      // The pod's floor runs on out to the wall under the jump seat, where its seated eye is. That
      // part is sat over, never walked (`seat: true`): the seat's blocks cover all of it but the hole
      // round the eye, reaching 1 cm past it on every side, and the walked floor stops 0.1 m short.
      shapes: [
        { ...podFloor(LAYOUT.aftWall + OFF, 1.25, 0.3, 8, () => EYE_CLEAR), y: POD },
        { ...box(JUMP_SEAT[0] + 0.01, JUMP_SEAT[1] - 0.01, JUMP_SEAT[2] + 0.01, JUMP_SEAT[3] - 0.01), y: POD, seat: true },
      ],
      blocks: [
        rect(LAYOUT.aftDesk.at, LAYOUT.aftDesk.half),
        ...LAYOUT.lockers.map((locker) => rect(locker.at, locker.half)),
        ...pierced(...JUMP_SEAT, [JUMP.eye[0], JUMP.eye[2]]),  // the jump seat, folded down, round where its eye is
      ],
      anchors: {
        desk: { at: [0, POD, -0.85], facing: 0 },
        jump: { at: JUMP.stand, facing: PI / 2 },
      },
    },
  ],
  cabin: [
    {
      id: 'cabin',
      name: 'The passenger cabin',
      zone: 'cabin',
      budget: 20000,
      lights: 2,
      spawn: { at: [C.x, MAIN, D.z], facing: PI },
      shapes: [
        { ...down(1, C.aft + OFF, C.fore - OFF, BINS), y: MAIN },
        { ...box(WALL_X - 0.12, C.x, D.z - D.half + 0.17, D.z + D.half - 0.17), y: MAIN },
      ],
      // The raked back, tray and grab handle reach 0.41 m aft of the seat centre.
      blocks: LAYOUT.rows.flatMap(z => LAYOUT.seat.at.map(x => {
        const [half, front] = LAYOUT.seat.half;
        return box(x - half - BODY, x + half + BODY, z - 0.41 - BODY, z + front + BODY);
      })),
      anchors: {
        door: { at: [WALL_X + 0.5, MAIN, D.z], facing: -PI / 2 },
        fore: { at: [C.x, MAIN, C.fore - 0.6], facing: PI },
        aft: { at: [C.x, MAIN, C.aft + 0.6], facing: 0 },
      },
    },
  ],
  middeck: [
    {
      id: 'middeck',
      name: 'The middeck',
      zone: 'middeck',
      budget: 20000,
      lights: 2,
      spawn: { at: [M.x, MAIN, D.z], facing: PI },
      shapes: [
        { ...down(-1, M.aft + OFF, M.fore - OFF, BINS), y: MAIN },
        { ...box(-C.x, -WALL_X + 0.12, D.z - D.half + 0.17, D.z + D.half - 0.17), y: MAIN },
      ],
      blocks: [
        // The galley runs to the aft bulkhead. Leave room around the oven handles and counter lip.
        box(G.at[0] - G.half[0], G.at[0] + G.half[0] + 0.05 + BODY, M.aft, G.at[1] + G.half[1] + 0.01 + BODY),
        rect(LAYOUT.rack.at, LAYOUT.rack.half),
      ],
      anchors: {
        door: { at: [-WALL_X - 0.5, MAIN, D.z], facing: PI / 2 },
        airlock: { at: [M.x, MAIN, M.fore - 0.75], facing: PI },
        galley: { at: [M.x + 0.2, MAIN, -4.4], facing: 0 },
      },
    },
  ],
};

// The doorways, under the file that builds each; `at` is the middle of the sill, `facing` the way
// through from the first area to the second. The pod's is the floor hatch, seen up the ladder.
export const DOORWAYS = {
  ramp: [],
  cockpit: [{ id: 'bay-pod', between: ['bay', 'flightdeck'], at: [LAYOUT.hatch.at[0], CEIL, LAYOUT.hatch.at[1]], span: [0.76, 0.76], facing: PI }],
  cabin: [{ id: 'bay-cabin', between: ['bay', 'cabin'], at: [WALL_X, MAIN, D.z], span: [2 * D.half, D.high], facing: -PI / 2 }],
  middeck: [{ id: 'bay-middeck', between: ['bay', 'middeck'], at: [-WALL_X, MAIN, D.z], span: [2 * D.half, D.high], facing: PI / 2 }],
};

///////////////
// The ladder
///////////////

// The ladder from the bay up through the floor hatch into the pod, and back down: where each climb
// sets the owner down, and the point in the hatch it goes by.
const [HX, HZ] = LAYOUT.hatch.at;
export const LADDER = {
  up: { at: [HX, POD, HZ - 0.75], facing: PI, seconds: 3.4, how: 'climb', from: [HX, POD - 0.25, HZ], pitch: 0 },
  down: { at: [HX, MAIN, HZ - 0.6], facing: 0, seconds: 3.4, how: 'climb', from: [HX, POD, HZ], turn: true },
};

///////////////
// What can be seen from where
///////////////

// Whether the owner standing in zone `here` at `feet` ({ x, z, yaw }) can see into zone `there`, for
// drawing its windows and screens. It errs toward yes. Into the pod from elsewhere: only up the floor
// hatch, from within HATCH_SIGHT of it in plan (the climb keeps inside that). Into a hull from the bay:
// looking toward its door, wide enough for a wide screen, or standing in it. Into one hull from the
// other: only level with the two doors, which face each other across the bay. Not aboard yet: yes.
const HATCH_SIGHT = 2.2;
const DOOR_SIGHT = { near: 1.6, wide: 1.2, level: 1.3 };
export function seesInto(there, here, feet) {
  if (!here || !feet || there === here) return true;
  if (there === 'pod') return here === 'bay' && Math.hypot(feet.x - HX, feet.z - HZ) < HATCH_SIGHT;
  if (there === 'bay') return true;
  if (here === 'pod') return false;
  if (here !== 'bay') return Math.abs(feet.z - D.z) < DOOR_SIGHT.level;
  const dx = (there === 'cabin' ? WALL_X : -WALL_X) - feet.x;
  const dz = D.z - feet.z;
  const far = Math.hypot(dx, dz);
  if (far < DOOR_SIGHT.near) return true;
  const ahead = (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far;
  return Math.acos(Math.min(1, Math.max(-1, ahead))) < DOOR_SIGHT.wide + Math.atan(D.half / far);
}

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold. The hull, built by hull.js, is held to 12,000 by the check.
export const BUDGET = {
  ramp: 24000,     // the stair inside, the bay and the ladder
  cockpit: 32000,  // the flight deck and the aft station
  cabin: 20000,
  middeck: 20000,
  entry: 3000,     // what is hung round the hull outside while boarding
  seen: 100000,
};

// The aft monitor's camera, on the pod's roof looking back over the bridge engines to the hull
// engines: the two hull drives lighting together fill the picture.
export const SCREEN = { at: [0, 8.2, -1.7], look: [0, 4.6, -15.0], fov: 58 };
