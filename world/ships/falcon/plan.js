// The Millennium Falcon's measurements and floor plan: the hull's shape, how its rooms line up with
// it, where the owner stands outside, the doorway at the ramp, and every area and doorway of the
// inside. Every file in this folder reads its measurements from here and none changes them; each
// file that builds a part of the inside builds the areas AREAS[<part>] gives it and the doorways
// DOORWAYS[<part>] gives it, and falcon.js puts them together. design.md in the ship's scratch
// folder is the record of why each measurement is what it is, read from the films' frames.
//
// Two sets of coordinates. The hull's: metres at three quarters of true size, nose toward +z, port
// toward +x, the hangar deck at y = 0. The room's: metres at true size, the deck of the ring corridor
// at y = 0, the middle of the saucer at x = 0, z = 0, the nose toward +z, port toward +x. A point in
// the hull is a point in the room once it is moved so the corridor's deck and the saucer's middle
// are at the origin and grown by 4 / 3 (toRoom and toShip below). Bearings round the saucer are
// atan2(x, z): 0 the nose, PI / 2 port, -PI / 2 starboard. A facing is a yaw: 0 looks toward -z
// (aft), PI looks toward +z (forward).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

const TAU = Math.PI * 2;

///////////////
// The hull
///////////////

// The saucer: a flat slab, its upper and lower faces sloping gently from the turrets out to a deep
// upright rim of exposed machinery (frames 05, 08, 13). Its section is [radius, half thickness].
export const MID = 2.9;                                 // height of the saucer's middle plane: the belly a person's height off the deck (13, 14)
export const ZC = -2.6;                                 // the saucer's centre along the ship
export const RIM = 9.6;                                 // the saucer's radius
export const SECTION = [[0, 1.75], [2.2, 1.72], [3.2, 1.62], [5.8, 1.25], [8.4, 0.95], [9.25, 0.85], [9.6, 0.8]];
export const SIDEWALL = { plate: 0.18, recess: 0.28 };  // the rim: the upper and lower plates' edges, and how far the machinery band behind them sits in
export const NOTCH = 8.0;                               // the notch between the mandibles runs back to this radius
export const SLOT = Math.asin(1.0 / RIM);               // half the notch's angle at the rim: it is 2 m wide there

// The saucer's half thickness at radius r, read off SECTION.
export function halfAt(r) {
  if (r >= RIM) return SECTION[SECTION.length - 1][1];
  let i = 0;
  while (i < SECTION.length - 2 && r > SECTION[i + 1][0]) i += 1;
  const [[r0, h0], [r1, h1]] = [SECTION[i], SECTION[i + 1]];
  return h0 + ((h1 - h0) * (r - r0)) / (r1 - r0);
}

// A point on the saucer at angle a (0 is the nose, positive toward +x) and radius r: [x, z].
export function pol(a, r) {
  return [r * Math.sin(a), ZC + r * Math.cos(a)];
}

// The belly's height under the point [x, z].
export const bellyAt = (x, z) => MID - halfAt(Math.hypot(x, z - ZC));

// The mandibles: their tips, where they leave the saucer, the slot between them (inner faces at
// x = +-1) and their half depth, the same as the rim's, so their outer sides carry the same
// machinery trench (01, 02, 11).
export const JAW = { tip: 13.85, root: 4.9, inner: 1.0, half: 0.8 };

// The cockpit pod on the starboard side, and the tube that joins it to the saucer: one cylinder of
// one girth from the saucer to the pod, a banded collar, the cone of framed panes and the round
// pane at its tip (02, 03, 39). The tube runs along a line through the middle of the pod's back,
// 19.5 degrees off the ship's axis.
export const AX = -8.06;                                // the pod's axis: x
export const AY = MID + 0.2;                            // and its height
export const POD_R = 1.45;                              // the pod's and the tube's radius
export const POD_BACK = 5.6;                            // where the pod's cylinder starts
export const CONE = 8.3;                                // where the window cone starts
export const TIP = 9.45;                                // the round pane at the cone's tip: the cone a third shorter than it was (03)
export const NOSE = 0.62;                               // the round pane's radius
export const YAW = -0.34;                               // the tube's heading, in radians off +z
export const DIR = [Math.sin(YAW), Math.cos(YAW)];      // the tube's direction, toward the pod, in x and z
export const ACROSS = [Math.cos(YAW), -Math.sin(YAW)];  // square to it, toward the saucer's middle
export const TUBE = { from: 7.2, to: 0.85 };            // the tube along its line, s back from the pod's back: from inside the saucer to just behind the pod

// A point on the tube's line, s metres back from the middle of the pod's back toward the saucer.
export function along(s, y = AY, off = 0) {
  return [AX - s * DIR[0] + off * ACROSS[0], y, 6.0 - s * DIR[1] + off * ACROSS[1]];
}

// The dish to port forward of the turret, standing up on its yoke (01, 07, 08).
export const DISH = { a: 0.58, r: 4.3, radius: 1.65, tilt: 0.35 };  // its place round the saucer, its radius (an eighth of the ship's length) and how far it leans back from upright

// The sublight drive: one continuous band along the stern edge between these bearings either side
// of dead astern, the height of the rim's machinery band (44).
export const DRIVE = { half: 0.95, high: 0.5 };

// The landing gear: five short boxy struts in a ring round the middle of the belly, the forward
// pair under the saucer's forward quarter, clear of the mandibles (09, 11, 14).
export const LEGS = [pol(0.62, 6.2), pol(-0.62, 6.2), pol(2.15, 6.9), pol(-2.15, 6.9), pol(Math.PI, 6.4)];

// Inside: the ring corridor round the saucer and the floors the owner walks on, in the hull.
export const RING_IN = 4.85;                            // the ring corridor's inner wall
export const RING_OUT = 6.35;                           // its outer wall
export const RING_MID = 5.6;                            // the line walked along it
export const FLOOR = MID - 0.78;                        // its floor
export const ROOF = MID + 1.0;                          // its ceiling
export const DECK = MID - 0.62;                         // floor of the passage, the tube and the cockpit
export const ARC = [-2.18, -0.7];                       // the stretch of the ring that is built, aft to forward

// The boarding ramp swings down from a hinge at its top, in the belly under the ring corridor, to
// starboard aft of the cockpit tube. As it comes down its top end rises into the hull, level with
// a step up to the corridor. The hinge keeps its height over the corridor's deck, so the ramp in
// the room is where it always was; the lower hull makes it shorter outside.
export const RAMP_AT = -1.745;                                          // the hinge: its angle round the saucer
export const RAMP_R = 5.0;                                              // and its radius
export const RAMP_HEADING = -1.396;                                     // it points out to starboard and a little forward
export const DOWN = -0.584;                                             // its tilt when down, its foot on the deck
export const LIFT = 0.3;                                                // how far its top end rises as it comes down
export const OUT = [Math.sin(RAMP_HEADING), Math.cos(RAMP_HEADING)];    // down the ramp, seen from above
export const SIDE = [-Math.cos(RAMP_HEADING), Math.sin(RAMP_HEADING)];  // across it, toward the stern
export const HALF = 0.62;                                               // half the width of the way in, between its walls
export const HINGE = [RAMP_R * Math.sin(RAMP_AT), FLOOR - 0.5485, ZC + RAMP_R * Math.cos(RAMP_AT)];
// The board's length: from the hinge to where its foot meets the deck once it is down.
export const RAMP_LONG = (HINGE[1] + LIFT - 0.09 * Math.cos(DOWN)) / -Math.sin(DOWN);
// Its tilt when shut: along the belly's slope from the hinge to its foot, flush with the belly.
export const STOW = (() => {
  const end = [HINGE[0] + RAMP_LONG * OUT[0], HINGE[2] + RAMP_LONG * OUT[1]];
  return Math.atan2(bellyAt(...end) - bellyAt(HINGE[0], HINGE[2]), RAMP_LONG);
})();

// A point on the ramp's top face with the ramp tilted by `tilt` and its top end raised by
// `lift`: u metres from the hinge down its length, v across it (toward the stern is +).
export function rampPoint(u, v, tilt, lift = 0) {
  const run = u * Math.cos(tilt) + 0.09 * Math.sin(tilt);
  const up = u * Math.sin(tilt) - 0.09 * Math.cos(tilt);
  return [HINGE[0] + run * OUT[0] + v * SIDE[0], HINGE[1] + lift + up, HINGE[2] + run * OUT[1] + v * SIDE[1]];
}

// A point h metres out from the hinge (seen from above) and v across the ramp, at height y.
export function overRamp(h, v, y) {
  return [HINGE[0] + h * OUT[0] + v * SIDE[0], y, HINGE[2] + h * OUT[1] + v * SIDE[1]];
}

// How far out from the hinge the line v across the ramp crosses the circle of radius r.
export function rampCross(v, r) {
  let [lo, hi] = [-1, 6];
  for (let i = 0; i < 40; i += 1) {
    const h = (lo + hi) / 2;
    const [x, , z] = overRamp(h, v, 0);
    if (Math.hypot(x, z - ZC) < r) lo = h;
    else hi = h;
  }
  return lo;
}

// The way in through the belly: where the ramp lies when it is shut, seen from above, as [x, z]
// corners. The ramp covers it then; once the ramp is down it is open.
export const HOLE = [[0.05, -0.6], [RAMP_LONG - 0.05, -0.6], [RAMP_LONG - 0.05, 0.6], [0.05, 0.6]].map(([u, v]) => {
  const [x, , z] = rampPoint(u, v, STOW);
  return [x, z];
});

// Whether [x, z] is inside HOLE.
export function inHole(x, z) {
  const turns = HOLE.map(([ax, az], i) => {
    const [bx, bz] = HOLE[(i + 1) % HOLE.length];
    return (bx - ax) * (z - az) - (bz - az) * (x - ax);
  });
  return turns.every((k) => k > 0) || turns.every((k) => k < 0);
}

// The pilot sits front left in the pod, half a metre inboard of its axis: the view from the pod
// before anyone is inside.
export const SEAT = { eye: [AX + 0.52, MID + 0.72, 7.75], look: [AX + 0.52, MID + 0.55, 27.75], light: { color: '#FFE2B6', intensity: 1.0 } };

///////////////
// The hull and the room lined up
///////////////

export const GROW = 4 / 3;                              // room metres to one hull metre
export const ORIGIN = [0, FLOOR, ZC];                   // the point of the hull that is the room's origin

// The ring corridor at true size, round the saucer's middle.
export const RING = { r0: RING_IN * GROW, r1: RING_OUT * GROW, mid: ((RING_IN + RING_OUT) / 2) * GROW, roof: (ROOF - FLOOR) * GROW };

// The ramp's tread is at height rampY(h) at h metres out from the hinge, seen from above, once it
// is down, and on the deck past its foot. The doorway is across it where the owner's eye, walking
// up, reaches the belly: everything above the ramp from there in is the room, drawn through the
// doorway.
const TILT = Math.cos(DOWN);
const tread = (h) => HINGE[1] + LIFT + ((h - 0.09 * Math.sin(DOWN)) / TILT) * Math.sin(DOWN) - 0.09 * Math.cos(DOWN);
export const rampY = (h) => Math.max(0, tread(h));
// h and across for a point [x, z] of the hull, measured from the hinge.
export const rampAt = (x, z) => {
  const dx = x - HINGE[0];
  const dz = z - HINGE[2];
  return { h: dx * OUT[0] + dz * OUT[1], across: dx * -OUT[1] + dz * OUT[0] };
};
const onRamp = (h, y) => [HINGE[0] + h * OUT[0], y, HINGE[2] + h * OUT[1]];
const CLEAR = 1.82;                                     // the owner's eye on the porch and a margin: the belly is this high over the feet wherever they go outside
const FOOT = (() => {
  let [lo, hi] = [0, 6];
  for (let i = 0; i < 40; i += 1) {
    const h = (lo + hi) / 2;
    if (tread(h) > 0) lo = h;
    else hi = h;
  }
  return lo;
})();
// Walking up from the foot, the first place the belly comes nearer the tread than CLEAR.
const DOOR = (() => {
  let h = Math.floor(FOOT * 100) / 100;
  for (;;) {
    const [x, , z] = onRamp(h - 0.01, 0);
    if (h < 1 || bellyAt(x, z) - rampY(h - 0.01) < CLEAR) return h;
    h = Math.round((h - 0.01) * 100) / 100;
  }
})();
export const RAMP = {
  half: 0.6,                                            // half the tread's width, between its sides
  head: -0.05,                                          // h at its top end
  foot: FOOT,                                           // h at its foot, on the deck
  door: DOOR,                                           // h at the doorway
};

// The doorway at the ramp, in both coordinates, and how the room lines up with the hull: it faces
// down the ramp (`out`, a bearing in the hull). `half` and `high` are the opening's half width and
// height in hull metres. `hollow` is the space behind it, up through the hole in the belly, that
// shows the room from outside: it stays inside the hull and under its upper face.
const SILL = onRamp(RAMP.door, rampY(RAMP.door));
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, 0],
  out: RAMP_HEADING,
  turn: 0,
  scale: GROW,
  half: 0.66,
  high: 3.5,
  hollow: { wide: 1.4, high: 3.5, deep: RAMP.door + 0.15 },
};
THRESHOLD.room = hullMap({ hull: { ship: ORIGIN, room: [0, 0, 0], scale: GROW } }).toRoom(SILL);
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// Outside, in the hull's coordinates. The deck, and the ramp's tread while it is down (nothing
// while it moves); not under the belly where it comes lower than CLEAR over the deck, nor under the
// cockpit tube and pod; the landing legs, which the feet go round; where boarding brings the owner
// to stand, 3.3 m out from the doorway at the foot of the ramp, looking up it; the way round to
// there from the aisle; and how far away walking gets them out. Whatever the hull hangs under the
// belly keeps CLEAR over the deck outside LOW of the saucer's middle.
export const LOW = (() => {
  let r = RIM;
  while (r > 0 && MID - halfAt(r) >= CLEAR) r -= 0.01;
  return Math.round((r + 0.1) * 100) / 100;
})();
const TUBE_LINE = [[AX, TIP + 0.2], [AX, POD_BACK], [along(TUBE.from)[0], along(TUBE.from)[2]]];
const nearTube = (x, z) => TUBE_LINE.slice(1).some(([bx, bz], i) => {
  const [ax, az] = TUBE_LINE[i];
  const k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(x - ax - k * (bx - ax), z - az - k * (bz - az)) < POD_R + 0.25;
});
export const PORCH = {
  stand: onRamp(RAMP.door + 3.3, 1.7),
  look: onRamp(0.4, MID - 1.2),
  floor(x, z, open = 0) {
    const { h, across } = rampAt(x, z);
    if (Math.abs(across) <= RAMP.half && h >= RAMP.head && h <= RAMP.foot) {
      if (open >= 0.97) return rampY(h);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (rampY(h) > 0.45) return null;
    }
    if (Math.hypot(x, z - ZC) < LOW || nearTube(x, z)) return null;
    return 0;
  },
  blocks: LEGS.map((at) => ({ at, r: 1.0 })),          // the landing legs' feet
  via: [[-14, 1.7, 7], [-13.5, 1.7, -0.6]],
  away: 16,
  hint: 'Walk up the ramp, or press F to lower it',
};

// The seat at the helm, in the room: the pilot's seat in the cockpit (SEATS below), looking out
// through the canopy. `bearing` and `r` say where the seat stands; `eye` and `look` are what the
// cabin sits the owner at.
const HELM_EYE = [AX * GROW + 0.66, 1.22, 13.22];
export const HELM = {
  bearing: Math.atan2(HELM_EYE[0], HELM_EYE[2]),
  r: Math.hypot(HELM_EYE[0], HELM_EYE[2]),
  eye: HELM_EYE,
  look: [HELM_EYE[0], 0.2, HELM_EYE[2] + 20],
};

// Where each part of the inside goes, round the saucer. These are the joints between the files:
// each doorway off the ring corridor is at a bearing on its outer wall (r = RING.r1) or its inner
// wall (r = RING.r0), and the file on the far side builds that doorway and everything beyond it.
export const LAYOUT = {
  ramp: { bearing: RAMP_HEADING, wall: 'outer' },     // ramp.js: the ramp, the way in, the ring corridor
  cockpit: { bearing: -1.4, wall: 'outer' },          // cockpit.js: the access tube and the cockpit
  hold: { bearing: 0.55, wall: 'inner', span: [0.25, 2.3] },  // hold.js: the main hold, inside the ring to port
  well: { bearing: -0.35, wall: 'inner' },            // turrets.js: the passage in to the ladder well at the middle
  turrets: { well: [0, 0], r: 0.9, top: 3.4, bottom: -2.3 },  // the ladder well, which is the top hatch's padded shaft, and the decks of the two turrets
  smuggling: { from: -1.03, to: -0.57 },              // smuggling.js: the floor panels, a stretch of the corridor's floor
  bunks: { bearing: 2.35, wall: 'outer' },            // quarters.js: the crew bunks, outside the ring to port aft
  engine: { bearing: Math.PI, wall: 'outer' },        // quarters.js: the engine room and the hyperdrive access bay, astern
};
// A point on the ring at a bearing and radius, and the deck height there.
export const ring = (bearing, r, y = 0) => [r * Math.sin(bearing), y, r * Math.cos(bearing)];
// How high the room can be at a radius before it meets the hull: the hull's upper face over it
// and its lower face under it, in the room's heights.
export const headroom = (r) => {
  const half = halfAt(r / GROW);
  return { over: (MID + half - FLOOR) * GROW, under: (MID - half - FLOOR) * GROW };
};

// The doorways off the ring corridor: every one a round arch of padded blocks with five lamps over
// it, in one colour throughout (kit.js DOOR_LAMP; 17, 19, 25). The opening's width and height.
export const ARCH = { open: 1.6, high: 2.0, lamps: 5 };

///////////////
// The ramp and the ring corridor (ramp.js)
///////////////

// The ring: ribs round it and the bay between each two, the reach the feet keep from its walls.
export const CORRIDOR = {
  bays: 36,                                             // ribs round the ring, one bay of wall and deck between each two
  inset: 0.34,                                          // how near the feet come to the inner wall
  outset: 0.3,                                          // and to the outer wall
  clear: 0.52,                                          // how near they come to the inner wall's hoses and hoops off the ramp's head: the eye stays 15 cm off them
  wall: 2.0,                                            // where the round section's sides give way to its ceiling arch
  edge: 0.66,                                           // the ramp's sides and the passage's walls, across in the hull
};
const BAY = TAU / CORRIDOR.bays;
const RAMP_ACROSS = [-OUT[1], OUT[0]];                  // square to the ramp, seen from above; negative across is forward
const RAMP_END = RAMP.door + 0.45;                      // the room's ramp runs this far out, h in the hull, past the doorway
const EDGE = CORRIDOR.edge;
// The ramp's tread in the room: a point h out from the hinge and `a` across, both in the hull's
// metres, seen from above; and the tread's height over the deck at h on the straight ramp.
const Q = toRoom([HINGE[0], 0, HINGE[2]]);
export const rampSpot = (h, a) => [Q[0] + GROW * (h * OUT[0] + a * RAMP_ACROSS[0]), Q[2] + GROW * (h * OUT[1] + a * RAMP_ACROSS[1])];
const slope = (h) => (rampY(h) - ORIGIN[1]) * GROW;
// h and across for a point of the room.
export const rampMeasure = (x, z) => {
  const dx = (x - Q[0]) / GROW;
  const dz = (z - Q[2]) / GROW;
  return { h: dx * OUT[0] + dz * OUT[1], a: dx * RAMP_ACROSS[0] + dz * RAMP_ACROSS[1] };
};
// Where the line `a` across the ramp meets the circle of radius r, going out: its h.
const hAt = (a, r) => {
  const [px, pz] = rampSpot(0, a);
  const run = px * OUT[0] + pz * OUT[1];
  return (-run + Math.sqrt(run * run - (px * px + pz * pz - r * r))) / GROW;
};
const bearingOf = ([x, z]) => Math.atan2(x, z);

// The ramp's floor. Out to the corridor's outer wall it is the hull's ramp carried on in a straight
// line. Inside the corridor it is lifted, more toward its forward side, so that its whole head
// meets the deck along the line the feet keep to by the inner wall. Between that line and the wall
// it lies level with the deck. The line it takes is held by the shared floor-join test
// (ships.test.mjs, 'boarding ramp passage'), so the ramp's head is dressed as a passage between
// padded side walls under an arch, not moved.
const NEAR = RING.r0 + CORRIDOR.inset;
export function rampFloor(x, z) {
  const { h, a } = rampMeasure(x, z);
  const base = slope(Math.min(RAMP_END, h));
  const r = Math.hypot(x, z);
  if (r >= RING.r1) return base;
  const t = Math.min(1, (RING.r1 - r) / (RING.r1 - NEAR));
  return Math.min(0, base - slope(hAt(a, NEAR)) * t);
}

// The ramp's head on the inner wall and its foot at the outer wall, for either side.
export const RAMP_HEAD = { fore: hAt(-EDGE, RING.r0 + 0.15), aft: hAt(EDGE, RING.r0 + 0.15) };
export const RAMP_WALL = { fore: hAt(-EDGE, RING.r1), aft: hAt(EDGE, RING.r1) };
// A rect along the ramp from h0 to h1 (h1 the further out) and `half` across, in the hull's metres.
export const rampLane = (h0, h1, half) => {
  const [x, z] = rampSpot((h0 + h1) / 2, 0);
  return { kind: 'rect', at: [x, z], half: [half * GROW, ((h1 - h0) * GROW) / 2], turn: RAMP_HEADING };
};
export const PIT = rampLane(Math.min(RAMP_HEAD.fore, RAMP_HEAD.aft) - 0.15, Math.max(RAMP_WALL.fore, RAMP_WALL.aft) + 0.08, EDGE);
export const PASSAGE = rampLane(Math.min(RAMP_WALL.fore, RAMP_WALL.aft) - 0.1, RAMP.door, EDGE);

// The stretch of the ring the ramp comes up through, between two of the bearings ribs stand at.
export const B0 = LAYOUT.cockpit.bearing - BAY / 2;    // where the first bay starts: the cockpit's opening is in the middle of one
export const PITB = [bearingOf(rampSpot(RAMP_HEAD.aft, EDGE)) - 0.05, bearingOf(rampSpot(RAMP_WALL.fore, -EDGE)) + 0.04];
// A bearing brought round to lie at or after B0.
export const roundRing = (b) => B0 + ((((b - B0) % TAU) + TAU) % TAU);

// The openings off the corridor, each where LAYOUT puts the file that builds the room beyond it.
export const OPENINGS = ['cockpit', 'hold', 'well', 'bunks', 'engine'].map((id) => {
  const r = LAYOUT[id].wall === 'outer' ? RING.r1 : RING.r0;
  // The sill's half width: the eye kept 15 cm inside the hoop's cushions where the arch comes down
  // to its height, or inside the jambs of the bunks' narrower door (QUARTERS.bunks.door).
  const sill = id === 'bunks' ? 0.55 - 0.17 : ARCH.open / 2 - 0.41;
  return { id, b: roundRing(LAYOUT[id].bearing), wall: LAYOUT[id].wall, r, half: Math.asin(ARCH.open / 2 / r), sill };
});

const TOP = rampSpot((RAMP_HEAD.fore + RAMP_HEAD.aft) / 2 + 0.25, 0);
const RAMP_AREAS = [
  {
    id: 'ramp',
    name: 'The ramp',
    zone: 'ring',
    origin: THRESHOLD.room,
    budget: 8000,
    lights: 1,
    spawn: { at: (() => { const [x, z] = rampSpot(RAMP.door - 0.45, 0); return [x, rampFloor(x, z), z]; })(), facing: RAMP_HEADING },
    shapes: [
      // The tread keeps its full width from the pit through the passage. Beyond the doorway it
      // narrows to the hull's ramp between its sides.
      { ...PASSAGE, floor: rampFloor },
      { ...PIT, floor: rampFloor, holes: [{ kind: 'circle', at: [0, 0], r: NEAR }, { kind: 'ring', at: [0, 0], r0: RING.r1, r1: RING.r1 + 6 }] },
      { ...rampLane(RAMP.door, RAMP_END, RAMP.half), floor: rampFloor, door: true },
    ],
    anchors: {
      door: { at: THRESHOLD.room, facing: RAMP_HEADING + Math.PI },
      head: { at: [TOP[0], rampFloor(...TOP), TOP[1]], facing: RAMP_HEADING + Math.PI },
    },
  },
  {
    id: 'corridor',
    name: 'Ring corridor',
    zone: 'ring',
    origin: [0, 0, 0],
    budget: 26000,
    lights: 5,
    spawn: { at: ring(LAYOUT.cockpit.bearing - 0.05, RING.mid), facing: LAYOUT.cockpit.bearing - 0.05 - Math.PI / 2 },
    shapes: [
      // The deck all the way round, with the ramp's way up and the smuggling holds' stretch cut out
      // of it (that stretch's floor is SMUGGLING_FLOOR, less a plate's hole while it is up); and at
      // each opening a sill out to the wall line and a little past it, to meet the floor beyond.
      { kind: 'ring', at: [0, 0], r0: RING.r0 + CORRIDOR.clear, r1: RING.r1 - CORRIDOR.outset, y: 0, holes: [PIT, { kind: 'ring', at: [0, 0], r0: 0, r1: RING.r1 + 1, a0: LAYOUT.smuggling.from, a1: LAYOUT.smuggling.to }] },
      ...OPENINGS.map((o) => ({ kind: 'rect', at: [o.r * Math.sin(o.b), o.r * Math.cos(o.b)], half: [o.sill, 0.6], turn: o.b, y: 0 })),
      // Round the ramp's head the feet come as near the inner wall as the ramp's floor does (NEAR),
      // to reach the ramp control and to cross from the ramp onto the deck.
      { kind: 'ring', at: [0, 0], r0: RING.r0 + CORRIDOR.inset, r1: RING.r0 + CORRIDOR.clear + 0.05, a0: -2.2, a1: -1.15, y: 0, holes: [PIT] },
    ],
    anchors: {
      head: { at: ring(PITB[1] + 0.12, RING.r0 + 0.5), facing: PITB[1] + 0.12 - Math.PI / 2 },
    },
  },
];

///////////////
// The cockpit tube and the cockpit (cockpit.js)
///////////////

// The pod in the room: its axis runs toward the nose at x = cx, `up` over the floor; its round wall
// is `pod` from the axis; the back bulkhead is at z = back, flat, with a doorway a person wide in
// its middle (34); the cone of windows runs from z = cone, `pod` across, to the round pane at tip,
// `nose` across.
export const COCKPIT = {
  cx: AX * GROW,
  up: 1.15,                                             // the pod's axis over the cockpit's floor
  pod: 1.95,                                            // its round wall, inside
  back: (POD_BACK - ORIGIN[2]) * GROW,                  // the back bulkhead
  cone: (CONE - ORIGIN[2]) * GROW,
  tip: (TIP - ORIGIN[2]) * GROW,
  nose: NOSE * GROW,
  dash: 14.2,                                           // the front console's face, z
  door: { half: 0.45, high: 1.95 },                     // the doorway in the back bulkhead
  pipe: { r: 1.15, up: 0.92 },                          // the tube: round, r across its middle, which runs `up` over its floor
};
const CX = COCKPIT.cx;
const WALK = { from: COCKPIT.back + 0.3, to: COCKPIT.dash - 0.05, half: 1.22 };  // the cockpit's floor the feet keep to

// The passage's line, seen from above: out through the corridor's outer wall square to it, round
// to the forward heading, and on to the middle of the pod's bulkhead. Sampled evenly along it.
const CB = LAYOUT.cockpit.bearing;
const COUT = [Math.sin(CB), Math.cos(CB)];
const MOUTH = [RING.r1 * COUT[0], RING.r1 * COUT[1]];
export const TUBE_PATH = (() => {
  const knots = [MOUTH, [MOUTH[0] + 2.2 * COUT[0], MOUTH[1] + 2.2 * COUT[1]], [CX, COCKPIT.back - 4.2], [CX, COCKPIT.back]];
  const bend = (s) => {
    const k = [(1 - s) ** 3, 3 * s * (1 - s) ** 2, 3 * s * s * (1 - s), s ** 3];
    return [0, 1].map((axis) => knots.reduce((sum, knot, i) => sum + k[i] * knot[axis], 0));
  };
  const raw = Array.from({ length: 801 }, (_, i) => bend(i / 800));
  const length = [0];
  for (let i = 1; i < raw.length; i += 1) length.push(length[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const total = length[length.length - 1];
  const count = Math.ceil(total / 0.25);
  const points = [];
  let j = 0;
  for (let i = 0; i <= count; i += 1) {
    const want = (total * i) / count;
    while (j < raw.length - 2 && length[j + 1] < want) j += 1;
    const k = (want - length[j]) / (length[j + 1] - length[j] || 1);
    const at = [raw[j][0] + k * (raw[j + 1][0] - raw[j][0]), raw[j][1] + k * (raw[j + 1][1] - raw[j][1])];
    const a = raw[Math.max(0, j - 1)];
    const b = raw[Math.min(raw.length - 1, j + 2)];
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
    points.push({ at, dir: [(b[0] - a[0]) / run, (b[1] - a[1]) / run], s: want });
  }
  return { points, total, mouth: MOUTH, out: COUT };
})();
const yawOf = ([dx, dz]) => Math.atan2(-dx, -dz);
const pathAt = (s) => TUBE_PATH.points[Math.min(TUBE_PATH.points.length - 1, Math.max(0, Math.round(s / (TUBE_PATH.total / (TUBE_PATH.points.length - 1)))))];

// The four seats, two forward and two behind (36): where each stands, seen from above, and where a
// seated owner's eye is. The pilot's is HELM.
export const SEATS = [
  { id: 'cockpit-helm', name: 'falcon-helm', u: 0.66, z: 13.3, label: "Pilot's seat: sit at the helm", helm: true },
  { id: 'cockpit-copilot', name: 'falcon-copilot', u: -0.66, z: 13.3, label: "Co-pilot's seat: sit" },
  { id: 'cockpit-aft-port', name: 'falcon-seat-port', u: 0.8, z: 11.95, label: 'Seat behind the pilot: sit' },
  { id: 'cockpit-aft-starboard', name: 'falcon-seat-starboard', u: -0.8, z: 11.95, label: 'Seat behind the co-pilot: sit' },
];
export const SEATED_EYE = 1.22;                         // a seated eye over the floor
// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the
// eye is over the floor though the feet cannot walk into the seat. Each is thicker than the longest
// step a slow frame takes (the frame's time is held to 0.05 s, at 5.5 m/s), so no step jumps one.
const seatBlocks = (seat) => {
  const x = CX + seat.u;
  return [
    { at: [x, seat.z - 0.26], half: [0.42, 0.15] },
    { at: [x, seat.z + 0.135], half: [0.42, 0.145] },
    { at: [x - 0.27, seat.z - 0.06], half: [0.15, 0.07] },
    { at: [x + 0.27, seat.z - 0.06], half: [0.15, 0.07] },
  ];
};
const middle = pathAt(TUBE_PATH.total / 2);
const COCKPIT_AREAS = [
  {
    id: 'tube',
    name: 'Cockpit passage',
    zone: 'tube',
    origin: [MOUTH[0], 0, MOUTH[1]],
    budget: 9000,
    lights: 2,
    spawn: { at: [middle.at[0], 0, middle.at[1]], facing: yawOf(middle.dir) },
    shapes: [{
      kind: 'path',
      points: [ring(CB, RING.r1 - 0.55), ...TUBE_PATH.points.filter((point, i) => i % 4 === 0).map((point) => [point.at[0], 0, point.at[1]]), [CX, 0, COCKPIT.back + 0.5]].map(([x, , z]) => [x, z]),
      half: 0.45,
      y: 0,
    }],
    anchors: {
      mouth: { at: [MOUTH[0] + 0.4 * COUT[0], 0, MOUTH[1] + 0.4 * COUT[1]], facing: yawOf(COUT) },
      end: { at: [CX, 0, COCKPIT.back - 0.6], facing: Math.PI },
    },
  },
  {
    id: 'cockpit',
    name: 'Cockpit',
    zone: 'cockpit',
    origin: [CX, 0, COCKPIT.back],
    budget: 26000,
    lights: 4,
    spawn: { at: [CX, 0, 12.65], facing: Math.PI },
    shapes: [{ kind: 'rect', at: [CX, (WALK.from + WALK.to) / 2], half: [WALK.half, (WALK.to - WALK.from) / 2], y: 0 }],
    blocks: [
      ...SEATS.flatMap(seatBlocks),
      { at: [CX, 13.78], half: [0.21, 0.46] },          // the pedestal between the front seats
      { at: [CX + 0.66, 14.0], half: [0.2, 0.16] },     // the yokes
      { at: [CX - 0.66, 14.0], half: [0.2, 0.16] },
      { at: [CX + 1.2, 13.35], half: [0.14, 0.86] },    // the tall consoles along the walls
      { at: [CX - 1.2, 13.35], half: [0.14, 0.86] },
    ],
    anchors: {
      helm: { at: [CX + 0.3, 0, 12.72], facing: Math.PI },
      door: { at: [CX, 0, COCKPIT.back + 0.5], facing: Math.PI },
    },
  },
];
const COCKPIT_DOORWAYS = [
  { id: 'cockpit-passage', between: ['corridor', 'tube'], at: [MOUTH[0], 0, MOUTH[1]], span: [ARCH.open, ARCH.high], facing: CB },
  { id: 'cockpit-door', between: ['tube', 'cockpit'], at: [CX, 0, COCKPIT.back], span: [COCKPIT.door.half * 2, COCKPIT.door.high], facing: 0 },
];

///////////////
// The main hold (hold.js)
///////////////

// A wedge of the saucer between the ring corridor's inner wall and the ladder well, from bearing
// a0 forward to a1 aft; its doorway a round padded arch in the corridor's inner wall (25, 28).
const [HA0, HA1] = LAYOUT.hold.span;
const pt = (b, r) => [r * Math.sin(b), r * Math.cos(b)];
export const HOLD = {
  a0: HA0,                                              // the forward wall, a bearing
  a1: HA1,                                              // the aft wall
  door: LAYOUT.hold.bearing,                            // the doorway in the corridor's inner wall
  rIn: 2.3,                                             // the inner wall, toward the ladder well
  rOut: RING.r0 - 0.07,                                 // the outer wall, just inside the corridor's
  high: 2.55,                                           // the ceiling
  gap: 0.3,                                             // how far the feet keep from a wall
  gapOut: 0.56,                                         // and from the outer wall, whose pipes and hoses stand 30 cm proud of it
  doorHalf: ARCH.open / 2,
  doorHigh: 2.2,
  table: { at: pt(1.62, 4.75), face: 1.62, r: 0.62 },   // the dejarik table: its middle, the bearing about it the couch wraps round on, its rim (26)
  couch: { half: 1.62, front: 0.94, seat: 1.32, back: 1.5, alcove: 1.6 },  // half its sweep round the table, radians, and its radii from the table's middle
  bench: { a0: 0.78, a1: 1.32, deep: 0.5 },             // the padded bench on the inner wall (25)
  shelves: { a0: 1.45, a1: 2.15, deep: 0.45 },          // shelves of sacks, barrels and coils on the inner wall, under three strip lamps (29)
  console: { a: 0.92, r: 5.95, half: [0.7, 0.28] },     // the console with green screens and lit keys by the outer wall, aft of the door (25)
  cargo: { a: 0.4, r: 3.0, size: 0.75 },                // crates and dull grey-brown drums stowed in the forward corner by the inner wall (25, 26)
  crate: { a: 0.36, r: 5.3, size: 0.45 },               // the silver ribbed crate in the forward corner by the outer wall (30)
  remote: pt(0.98, 3.85),                               // where the training remote drifts about (29)
  station: 3.75,                                        // the engineering station's middle on the aft wall, in its bay (31)
};
// Sitting at the engineering station: in its chair, out from the aft bulkhead, facing the panel.
export const STATION_CHAIR = (() => {
  const b = HOLD.a1 - 0.02 / HOLD.station;
  const [sx, sz] = pt(b, HOLD.station);
  const out = [-Math.cos(b), Math.sin(b)];              // from the aft bulkhead into the room
  const at = (d, y) => [sx + out[0] * d, y, sz + out[1] * d];
  const ground = (d) => {
    const [x, , z] = at(d, 0);
    return [x, z];
  };
  return { eye: at(1.0, 1.28), look: at(-2, 2.55), stand: at(1.75, 0), desk: ground(0.4), back: ground(1.42), turn: Math.atan2(out[0], out[1]) };
})();
// Sitting on the couch: the eye over the front of the seat at its middle, leaning over the board.
export const COUCH_SEAT = {
  eye: [HOLD.table.at[0] + 0.89 * Math.sin(HOLD.table.face), 1.17, HOLD.table.at[1] + 0.89 * Math.cos(HOLD.table.face)],
  look: [HOLD.table.at[0] - 3 * Math.sin(HOLD.table.face), 0.55, HOLD.table.at[1] - 3 * Math.cos(HOLD.table.face)],
};
const wallBlock = ({ a0, a1, deep }) => ({ kind: 'ring', at: [0, 0], r0: 0, r1: HOLD.rIn + deep + HOLD.gap, a0: a0 - 0.12, a1: a1 + 0.12 });
const HOLD_AREAS = [
  {
    id: 'hold',
    name: 'Main hold',
    zone: 'hold',
    origin: [0, 0, 0],
    budget: 32000,
    lights: 4,
    spawn: { at: ring(HOLD.door, HOLD.rOut - 1.4), facing: HOLD.door },
    shapes: [
      // The floor of the wedge, kept off its walls, and the throat out through the doorway onto
      // the corridor's floor.
      {
        kind: 'poly',
        y: 0,
        points: [
          ...Array.from({ length: 13 }, (_, i) => pt(HA0 + HOLD.gap / (HOLD.rOut - HOLD.gapOut) + ((HA1 - HA0 - (2 * HOLD.gap) / (HOLD.rOut - HOLD.gapOut)) * i) / 12, HOLD.rOut - HOLD.gapOut)),
          ...Array.from({ length: 7 }, (_, i) => pt(HA1 - HOLD.gap / (HOLD.rIn + HOLD.gap) - ((HA1 - HA0 - (2 * HOLD.gap) / (HOLD.rIn + HOLD.gap)) * i) / 6, HOLD.rIn + HOLD.gap)),
        ],
      },
      { kind: 'rect', at: pt(HOLD.door, RING.r0), half: [HOLD.doorHalf - 0.41, 0.8], turn: HOLD.door, y: 0 },
    ],
    blocks: [
      { at: HOLD.table.at, r: 0.85 },                   // the table on its drum pedestal
      { kind: 'ring', at: HOLD.table.at, r0: HOLD.couch.front, r1: 3.2, a0: HOLD.table.face - HOLD.couch.half - 0.12, a1: HOLD.table.face + HOLD.couch.half + 0.12 },  // the couch in its alcove
      ...[-1, 1].map((side) => {
        const [x, z] = pt(HOLD.table.face + side * HOLD.couch.half, HOLD.couch.front);
        return { at: [HOLD.table.at[0] + x, HOLD.table.at[1] + z], r: 0.3 };  // the couch's ends
      }),
      wallBlock(HOLD.bench),                            // the bench
      wallBlock(HOLD.shelves),                          // the shelves
      { at: pt(HOLD.console.a, HOLD.console.r), half: [HOLD.console.half[0] + 0.16, HOLD.console.half[1] + 0.12], turn: HOLD.console.a },  // its keys and pipes overhang it  // the green-screen console
      { at: STATION_CHAIR.desk, half: [1.1, 0.45], turn: STATION_CHAIR.turn },  // the engineering station's desk
      { at: STATION_CHAIR.back, r: 0.22 },              // the back of its chair
      { at: pt(HOLD.cargo.a, HOLD.cargo.r), r: HOLD.cargo.size },  // the cargo
      { at: pt(HOLD.crate.a, HOLD.crate.r), r: HOLD.crate.size },  // the silver crate
    ],
    anchors: {
      door: { at: ring(HOLD.door, HOLD.rOut - 0.8), facing: HOLD.door },
      table: { at: [HOLD.table.at[0] - 1.6 * Math.sin(HOLD.table.face), 0, HOLD.table.at[1] - 1.6 * Math.cos(HOLD.table.face)], facing: HOLD.table.face + Math.PI },
      shelves: { at: ring((HOLD.shelves.a0 + HOLD.shelves.a1) / 2, HOLD.rIn + 1.6), facing: (HOLD.shelves.a0 + HOLD.shelves.a1) / 2 },
      console: { at: ring(HOLD.console.a, HOLD.console.r - 1.2), facing: HOLD.console.a + Math.PI },
    },
  },
];
const HOLD_DOORWAYS = [
  { id: 'hold-door', between: ['corridor', 'hold'], at: ring(HOLD.door, RING.r0), span: [HOLD.doorHalf * 2, HOLD.doorHigh], facing: HOLD.door + Math.PI },
];

///////////////
// The gun well and the two turrets (turrets.js)
///////////////

// The passage in from the corridor's inner wall to the round ladder well at the saucer's middle,
// lined as the top hatch's shaft is with large beige padded blocks and lit seams (42); the ladder up
// and down it; and the two cramped dark turret pods at its ends (40, 41).
const WIN = LAYOUT.well.bearing;
const WFACE = WIN + Math.PI;
const [OX, OZ] = LAYOUT.turrets.well;
const WD = [Math.sin(WFACE), Math.cos(WFACE)];
const WE = [Math.cos(WFACE), -Math.sin(WFACE)];
// A point [x, z] `out` along the way the turrets look and `across` it from the ladder's middle.
export const wellAt = (out, across = 0) => [OX + out * WD[0] + across * WE[0], OZ + out * WD[1] + across * WE[1]];
export const TURRETS = {
  in: WIN,                                              // the bearing the passage comes in along
  face: WFACE,                                          // the way the turrets look out, a bearing
  top: LAYOUT.turrets.top,                              // the upper turret's deck
  bottom: LAYOUT.turrets.bottom,                        // the lower turret's deck
  hatch: 0.45,                                          // the hatches' radius, round the ladder
  well: 0.9,                                            // the well's padded wall round the ladder, at the deck
  pass: { half: 0.75, high: 2.3 },                      // the passage's half width and its ceiling
  gap: 0.3,                                             // how far the feet keep from a wall
  pod: { at: 0.6, r: 1.25 },                            // a pod: its middle out along the turrets' bearing, and its wall's radius: cramped (40)
  seat: 0.9,                                            // the gunner's seat post, out from the ladder
  eye: 1.06,                                            // the seated eye, out from the ladder
  breech: 1.68,                                         // the white curved breech housing beside the gunner, out from the ladder (40, 41)
};
const lookOut = Math.atan2(-WD[0], -WD[1]);
const STEP_OFF = (y) => [wellAt(0.2, 0.62)[0], y, wellAt(0.2, 0.62)[1]];
const LANDING = [wellAt(-0.7)[0], 0, wellAt(-0.7)[1]];
const TURRET_AREAS = [
  {
    id: 'well',
    name: 'Gun well',
    zone: 'well',
    origin: [OX, 0, OZ],
    budget: 7000,
    lights: 2,
    spawn: { at: LANDING, facing: lookOut },
    shapes: [{ kind: 'path', points: [ring(WIN, RING.r0 + 0.55), ring(WIN, TURRETS.hatch + TURRETS.pass.half - TURRETS.gap)].map(([x, , z]) => [x, z]), half: TURRETS.pass.half - TURRETS.gap - 0.07, y: 0, holes: [{ kind: 'circle', at: [OX, OZ], r: TURRETS.hatch }] }],
  },
  ...['top', 'bottom'].map((which) => {
    const deck = which === 'top' ? TURRETS.top : TURRETS.bottom;
    return {
      id: `turret-${which}`,
      name: which === 'top' ? 'Upper gun turret' : 'Lower gun turret',
      zone: which === 'top' ? 'turretTop' : 'turretBottom',
      origin: [OX, deck, OZ],
      budget: 8000,
      lights: 1,
      spawn: { at: STEP_OFF(deck), facing: lookOut },
      shapes: [{ kind: 'circle', at: wellAt(TURRETS.pod.at), r: TURRETS.pod.r - TURRETS.gap, y: deck, holes: which === 'top' ? [{ kind: 'circle', at: [OX, OZ], r: TURRETS.hatch }] : [] }],
      blocks: [{ at: wellAt(TURRETS.seat), r: 0.14 }, { at: wellAt(TURRETS.breech), r: 0.3 }, ...(which === 'bottom' ? [{ at: wellAt(0.3), half: [0.3, 0.2], turn: Math.atan2(wellAt(1)[0] - wellAt(0)[0], wellAt(1)[1] - wellAt(0)[1]) }] : [])],  // the seat, the breech, the ladder's foot
    };
  }),
];
const TURRET_DOORWAYS = [
  { id: 'well-door', between: ['corridor', 'well'], at: ring(WIN, RING.r0), span: [TURRETS.pass.half * 2, TURRETS.pass.high], facing: WIN + Math.PI },
  { id: 'well-top', between: ['well', 'turret-top'], at: [OX, TURRETS.pass.high - 0.2, OZ], span: [TURRETS.hatch * 2, 1.4], facing: lookOut },
  { id: 'well-bottom', between: ['well', 'turret-bottom'], at: [OX, -1.2, OZ], span: [TURRETS.hatch * 2, 1.4], facing: lookOut },
];

///////////////
// The smuggling holds (smuggling.js)
///////////////

// Two compartments under the corridor's deck, side by side along it, each under a wide deck plate;
// the plates tilt up together at a shallow angle on hinges by the inner wall, and the crew stand in
// them with heads and shoulders above the deck, the opening's rim lit from below (21, 22, 24). No
// ladder: the owner steps down in and climbs out (act 'go'), and crouches to hide with the plate
// pulled shut overhead (a seat, act 'sit', its eye under the deck).
const SM_FROM = LAYOUT.smuggling.from;
const SM_TO = LAYOUT.smuggling.to;
const SM_MID = (SM_FROM + SM_TO) / 2;
export const SMUGGLING = {
  from: SM_FROM,                                        // the stretch of deck the file lays, aft end
  to: SM_TO,                                            // and forward end
  mid: SM_MID,
  along: 1.5,                                           // a plate's length along the corridor
  across: 1.0,                                          // and its width across it
  deep: 1.2,                                            // how far a compartment goes down: standing in it, head and shoulders are above the deck (22)
  rc: RING.r0 + 0.28 + 0.5,                             // the plates' middle line: nearer the inner wall, leaving a way past by the outer
  gap: 0.12,                                            // deck between the two plates
  keep: 0.12,                                           // how far round an open plate's hole the feet keep off
  swing: 0.62,                                          // how far a plate tilts up, radians: a shallow angle (21, 22)
  hide: 0.85,                                           // a crouching eye over the compartment's floor
  below: -0.6,                                          // feet lower than this are down in a compartment
};
SMUGGLING.span = (SMUGGLING.along + SMUGGLING.gap) / 2 / SMUGGLING.rc;  // each plate's middle off `mid`, as a bearing
// A point [x, z] of the room `u` along a plate (toward the bow) and `v` across it (toward the outer
// wall) from its middle.
export const plateSpot = (plate, u, v) => {
  const [c, s] = [Math.cos(plate.bearing), Math.sin(plate.bearing)];
  return [plate.at[0] + u * c + v * s, plate.at[1] - u * s + v * c];
};
// The two plates, aft and forward, and the hole each leaves in the floor while it is up.
export const PLATES = [
  { id: 'aft', name: 'aft', bearing: SM_MID - SMUGGLING.span, holds: 'spice' },
  { id: 'fore', name: 'forward', bearing: SM_MID + SMUGGLING.span, holds: 'blaster' },
].map((plate) => {
  const [x, , z] = ring(plate.bearing, SMUGGLING.rc);
  return { ...plate, at: [x, z], hole: { kind: 'rect', at: [x, z], half: [SMUGGLING.along / 2 + SMUGGLING.keep, SMUGGLING.across / 2 + SMUGGLING.keep], turn: plate.bearing } };
});
// The stretch of floor, wall to wall less the room the walls' padding takes. A plate that is up
// puts its hole in `holes` (smuggling.js idle); the plan reads it as the owner walks. The plan holds
// this one object, so the file that lifts the plates edits it and no copy.
export const SMUGGLING_FLOOR = { kind: 'ring', at: [0, 0], r0: RING.r0 + 0.25, r1: RING.r1 - 0.3, a0: SM_FROM - 0.02, a1: SM_TO + 0.02, y: 0, holes: [] };
// The floor down in each compartment; where stepping down sets the owner, and where climbing out
// sets them back on the deck, beside the hole on the corridor's open side; and the crouching eye,
// with the plate shut over it.
export const compartmentFloor = (plate) => ({ kind: 'rect', at: plate.at, half: [SMUGGLING.along / 2 - 0.12, SMUGGLING.across / 2 - 0.12], turn: plate.bearing, y: -SMUGGLING.deep });
export const downAt = (plate) => {
  const [x, z] = plateSpot(plate, 0, 0);
  return [x, -SMUGGLING.deep, z];
};
export const upAt = (plate) => {
  const [x, z] = plateSpot(plate, 0, SMUGGLING.across / 2 + SMUGGLING.keep + 0.24);
  return [x, 0, z];
};
export const hideAt = (plate) => {
  const [x, z] = plateSpot(plate, -0.25, 0);
  const [lx, lz] = plateSpot(plate, 3, 0);
  return { eye: [x, -SMUGGLING.deep + SMUGGLING.hide, z], look: [lx, -SMUGGLING.deep + 0.6, lz] };
};
const SMUGGLING_AREAS = [
  {
    id: 'smuggling',
    name: 'Smuggling holds',
    zone: 'ring',
    origin: ring(SM_MID, RING.mid),
    budget: 3500,
    lights: 1,
    spawn: { at: ring(SM_MID, RING.r1 - 0.4), facing: SM_MID - 0.5 },
    shapes: [SMUGGLING_FLOOR],
    anchors: Object.fromEntries(PLATES.map((plate) => [plate.id, { at: ring(plate.bearing, RING.r1 - 0.4), facing: plate.bearing }])),
  },
  ...PLATES.map((plate) => ({
    id: `smuggling-${plate.id}`,
    name: `Smuggling hold, ${plate.name}`,
    zone: 'ring',
    origin: downAt(plate),
    budget: 250,
    lights: 0,
    spawn: { at: downAt(plate), facing: plate.bearing - Math.PI / 2 },
    shapes: [compartmentFloor(plate)],
  })),
];

///////////////
// The crew bunks, the engine room and the hyperdrive access bay (quarters.js)
///////////////

// Each room is built in a frame of its own: its origin on the corridor's outer wall at the room's
// bearing, +z straight out from the saucer's middle, +x along the wall toward a higher bearing,
// the deck at y = 0.
const R1 = RING.r1;
export const QUARTERS = {
  front: 0.15,                                          // the wall's thickness: each room starts this far out from it
  bunks: { bearing: LAYOUT.bunks.bearing, deep: 2.9, half: 2.0, high: 2.15, low: 1.85, door: 0.55, lintel: 2.0 },  // dim, the berths recessed in the back wall (33)
  engine: { bearing: LAYOUT.engine.bearing, deep: 3.4, half: 2.6, high: 2.3, door: 0.65, lintel: 2.1 },
  core: [0, 3.4 - 0.75],                                // the hyperdrive's drum, in the engine room's frame
  tanks: [[-1.55, 3.4 - 0.5], [1.55, 3.4 - 0.5]],
};
QUARTERS.bay = { x0: -QUARTERS.engine.half, x1: -QUARTERS.engine.half - 1.2, z0: 1.0, z1: 2.4, high: 2.0 };  // the access bay off the engine room's port wall: crowded machinery (32)
// A room's frame: a point [x, z] in it as a point of the room, and the yaw that looks along a way
// [dx, dz] in it.
export const roomFlat = (bearing, x, z) => [x * Math.cos(bearing) + (R1 + z) * Math.sin(bearing), -x * Math.sin(bearing) + (R1 + z) * Math.cos(bearing)];
export const roomPoint = (bearing, x, y, z) => {
  const [px, pz] = roomFlat(bearing, x, z);
  return [px, y, pz];
};
export const roomYaw = (bearing, dx, dz) => Math.atan2(-(dx * Math.cos(bearing) + dz * Math.sin(bearing)), -(-dx * Math.sin(bearing) + dz * Math.cos(bearing)));
const roomRect = (bearing, x0, x1, z0, z1) => ({ kind: 'rect', at: roomFlat(bearing, (x0 + x1) / 2, (z0 + z1) / 2), half: [(x1 - x0) / 2, (z1 - z0) / 2], turn: bearing, y: 0 });
const roomRound = (bearing, x, z, r) => ({ at: roomFlat(bearing, x, z), r });
const QB = QUARTERS.bunks.bearing;
const QE = QUARTERS.engine.bearing;
const BAYQ = QUARTERS.bay;
const QUARTERS_AREAS = [
  {
    id: 'bunks',
    name: 'Crew bunks',
    zone: 'bunks',
    origin: roomPoint(QB, 0, 0, QUARTERS.bunks.deep / 2),
    budget: 12000,
    lights: 2,
    spawn: { at: roomPoint(QB, 0, 0, 0.8), facing: roomYaw(QB, 0, 1) },
    shapes: [
      roomRect(QB, -0.35, 0.35, -0.5, 0.6),             // through the door
      roomRect(QB, -1.2, 1.3, 0.45, 1.75),              // between the lockers, the table and the berths
    ],
    anchors: {
      door: { at: roomPoint(QB, 0, 0, 0.5), facing: roomYaw(QB, 0, 1) },
      locker: { at: roomPoint(QB, -0.9, 0, 1.2), facing: roomYaw(QB, -1, 0) },
    },
  },
  {
    id: 'engine',
    name: 'Engine room',
    zone: 'engine',
    origin: roomPoint(QE, 0, 0, QUARTERS.engine.deep / 2),
    budget: 13000,
    lights: 3,
    spawn: { at: roomPoint(QE, 0, 0, 0.8), facing: roomYaw(QE, 0, 1) },
    shapes: [
      roomRect(QE, -0.45, 0.45, -0.5, 0.6),             // through the door
      roomRect(QE, -2.25, 1.85, 0.45, QUARTERS.engine.deep - 0.35),  // the floor round the core, short of the gauge desk
    ],
    blocks: [
      roomRound(QE, QUARTERS.core[0], QUARTERS.core[1], 0.95),  // the drum on its cradles
      ...QUARTERS.tanks.map(([x, z]) => roomRound(QE, x, z, 0.68)),
    ],
    anchors: {
      core: { at: roomPoint(QE, 0, 0, 1.4), facing: roomYaw(QE, 0, 1) },
    },
  },
  {
    id: 'hyperdrive',
    name: 'Hyperdrive access bay',
    zone: 'engine',
    origin: roomPoint(QE, (BAYQ.x0 + BAYQ.x1) / 2, 0, (BAYQ.z0 + BAYQ.z1) / 2),
    budget: 4000,
    lights: 1,
    spawn: { at: roomPoint(QE, -2.95, 0, 1.7), facing: roomYaw(QE, -1, 0) },
    shapes: [roomRect(QE, BAYQ.x1 + 0.35, BAYQ.x0 + 0.5, BAYQ.z0 + 0.3, BAYQ.z1 - 0.3)],
  },
];
const QUARTERS_DOORWAYS = [
  { id: 'quarters-bunks-door', between: ['corridor', 'bunks'], at: ring(QB, R1), span: [QUARTERS.bunks.door * 2, QUARTERS.bunks.lintel], facing: QB + Math.PI },
  { id: 'quarters-engine-door', between: ['corridor', 'engine'], at: ring(QE, R1), span: [QUARTERS.engine.door * 2, QUARTERS.engine.lintel], facing: QE + Math.PI },
];

///////////////
// The whole plan
///////////////

// Each part's areas and doorways, by the name falcon.js builds it under. The order of the parts is
// the plan's order: the ramp's areas first, so the ship's card lists the cockpit, the ramp and the
// ring corridor (world/holofacts.js).
// Where something drawn stands on the deck higher than a step or lies short of it: the gutter and
// rams at the ramp's sides, the seats and chairs, a pile, a hose, the rim of a hole. The feet keep
// out of each, so that every cell they can stand on has its floor drawn under it (falcon.test.mjs).
const PROPS = {
  'ramp': [
    { at: [-10.05, -1.35], half: [0.11, 0.11] },
    { at: [-10, -0.75], half: [0.06, 0.11] },
    { at: [-9.85, -1.4], half: [0.11, 0.06] },
    { at: [-9.9, -0.25], half: [0.06, 0.11] },
    { at: [-9.8, 0.3], half: [0.06, 0.06] },
    { at: [-9.45, -1.5], half: [0.21, 0.06] },
    { at: [-9.45, 0.2], half: [0.21, 0.06] },
    { at: [-9.2, -1.5], half: [0.06, 0.06] },
    { at: [-9.15, 0.15], half: [0.11, 0.11] },
    { at: [-9.1, -1.6], half: [0.06, 0.06] },
    { at: [-8.9, -1.6], half: [0.16, 0.06] },
    { at: [-8.9, 0.1], half: [0.16, 0.06] },
    { at: [-8.55, -1.65], half: [0.21, 0.11] },
    { at: [-8.3, -1.7], half: [0.06, 0.06] },
    { at: [-8.1, 0], half: [0.06, 0.06] },
  ],
  'corridor': [
    { at: [8.27 * Math.sin(-0.428), 8.27 * Math.cos(-0.428)], half: [0.9, 0.4], turn: -0.428 },  // the hoop of the niche in the outer wall (ramp.js NICHE)
    { at: [-8.05, 0.05], half: [0.11, 0.11] },
    { at: [-6.45, 1.97], r: 0.2 },                      // a hose low on the inner wall by the ramp's head
    { at: [-8.4, 1.1], half: [0.06, 0.06] },
    { at: [3.2, 5.6], half: [0.06, 0.06] },
  ],
  'hold': [
    { at: [4.36, -1.84], half: [0.18, 0.18] },
    { at: [1.6, 3.4], half: [0.06, 0.06] },
    { at: [1.95, 3.05], half: [0.11, 0.11] },
    { at: [2, 2.85], half: [0.06, 0.11] },
  ],
  'well': [
    { at: [-0.2, 0.45], half: [0.16, 0.11] },
  ],
  'smuggling': [
    { at: [-5.7, 5.3], half: [0.06, 0.06] },
    { at: [-5.6, 4.95], half: [0.06, 0.11] },
    { at: [-5.5, 5.5], half: [0.06, 0.06] },
    { at: [-5.2, 4.3], half: [0.06, 0.06] },
    { at: [-5.05, 4.9], half: [0.11, 0.06] },
    { at: [-4.9, 6], half: [0.06, 0.06] },
  ],
  'smuggling-aft': [
    { at: [-6.2, 4.1], half: [0.16, 0.06] },
    { at: [-6.2, 4.25], half: [0.16, 0.11] },
    { at: [-6, 4.2], half: [0.06, 0.06] },
    { at: [-5.8, 4.9], half: [0.06, 0.06] },
    { at: [-5.55, 4.9], half: [0.21, 0.16] },
    { at: [-5.5, 4.65], half: [0.16, 0.11] },
    { at: [-5.6, 5.1], half: [0.06, 0.06] },
    { at: [-5.25, 4.6], half: [0.11, 0.16] },
    { at: [-5.25, 4.85], half: [0.11, 0.11] },
    { at: [-5.1, 4.7], half: [0.06, 0.06] },
    { at: [-5.4, 4.5], half: [0.08, 0.08] },
  ],
  'turret-bottom': [
    { at: [1.12, -0.28], r: 0.2 },                      // a hose hanging from the pod's roof
  ],
  'smuggling-fore': [
    { at: [-4.7, 5.8], half: [0.06, 0.06] },
  ],
  'engine': [
    { at: [0, -11.2], half: [2.3, 0.7] },               // the drum's cradles and the pipes round them
    { at: [-1, -10.2], half: [0.06, 0.06] },
    { at: [1, -10.2], half: [0.06, 0.06] },
  ],
  'hyperdrive': [
    { at: [2.9, -9.8], half: [0.06, 0.06] },
    { at: [2.85, -10.55], half: [0.95, 0.2] },           // the bay's lower frame and the gear along its back
  ],
};
for (const list of [RAMP_AREAS, COCKPIT_AREAS, HOLD_AREAS, TURRET_AREAS, SMUGGLING_AREAS, QUARTERS_AREAS]) {
  for (const area of list) area.blocks = [...(area.blocks ?? []), ...(PROPS[area.id] ?? [])];
}

export const AREAS = {
  ramp: RAMP_AREAS,
  cockpit: COCKPIT_AREAS,
  hold: HOLD_AREAS,
  turrets: TURRET_AREAS,
  smuggling: SMUGGLING_AREAS,
  quarters: QUARTERS_AREAS,
};
export const DOORWAYS = {
  ramp: [],
  cockpit: COCKPIT_DOORWAYS,
  hold: HOLD_DOORWAYS,
  turrets: TURRET_DOORWAYS,
  smuggling: [],
  quarters: QUARTERS_DOORWAYS,
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  ramp: 36000,                                          // the ramp, the way in and the whole ring corridor with its arches
  cockpit: 35000,                                       // the tube and the cockpit
  hold: 32000,
  turrets: 23000,                                       // the well, its padded shaft and the two pods
  smuggling: 4000,
  quarters: 29000,                                      // the bunks, the engine room and the access bay
  entry: 3000,                                          // what is built round the hull outside while boarding
  seen: 120000,
};
