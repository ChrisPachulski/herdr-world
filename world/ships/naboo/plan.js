// The Naboo royal starship's floor plan: how its rooms line up with its hull, where the owner stands
// outside, the doorway on the ramp, and where each part of the inside goes. Every file in this
// folder reads its measurements from here and none changes them; the areas of the plan are given
// by the files that build them (each exports AREAS and DOORWAYS), and naboo.js puts them together.
// design.md (herdr-ships/naboo) is the record these numbers were read for, frame by frame.
//
// The room's coordinates: metres at true human measure, the main deck (the hold, the passage, the
// corridor, the storage bay and the throne room) at y = 0, the ship's middle line at x = 0, the nose
// toward +z, port toward +x, as the hull has them. The hull is built at about 0.35 of the true 76 m,
// so its rooms are laid out at GROW room metres to one hull metre: a point in the hull is a point in
// the room once it is moved so the ramp's hinge is at the main deck's height and grown by GROW
// (toRoom and toShip below). The rooms are the rooms the film shows at their true size, set closer
// together than the 76 m ship spaces them; where nobody can see hull and room together (the throne
// room aft, the corridor and the storage bay outboard, the cockpit's deck) the rooms may run outside
// the hull's skin.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 toward -x.
//
// The rooms, as the film shows them (frames in refs/naboo): up the ramp into the main hold, a dim
// working room of console desks on a dark slate floor, with the lit closet that is the lift's car
// and the astromech shaft in its forward wall either side of the ramp's well, the hyperdrive bay off
// its starboard side; a big round-headed arch in its starboard wall into the curved, ribbed corridor
// and on to the storage bay; aft through the round-headed doorway into the dim passage and its oval
// door into the throne room; up the lift to the cockpit, under red light, through the arched doorway
// in its back wall. Every opening is round-headed: that is the ship's door language.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { HOLE, HINGE_Y, DOWN, FOOT, TREAD_HALF, RAMP_HALF, tread, belly, roof } from './hull.js';
import { FEET, FOOT_R } from './lines.js';

export const GROW = 1.5;                            // room metres to one hull metre
export const DECK_HULL = HINGE_Y;                   // the main deck's height in the hull: level with the ramp's head
export const ORIGIN = [0, DECK_HULL, 0];            // the point of the hull that is the room's origin
export const CAB_FLOOR = 2.1;                       // the cockpit's floor, over the main deck
export const HOLD_ROOF = 3.0;                       // the main hold's ceiling
export const THRONE_ROOF = 3.6;                     // the old throne room's cornice (LAYOUT below)
export const EYE = 1.7;                             // the owner's eye over the floor

const GROWN = hullMap({ hull: { ship: ORIGIN, room: [0, 0, 0], scale: GROW } });

///////////////
// The ramp, and the doorway on it
///////////////

// The doorway is across the ramp where the owner's eye, walking up it, meets the belly: from there
// in, everything over the ramp is the room, drawn through the doorway. Found from the hull's own
// curves: the z where the tread, plus the eye, reaches the belly. With the keel at the film's line
// (lines.js) that is a step or two up from the ramp's foot.
function sillZ() {
  let lo = HOLE[0];
  let hi = FOOT;
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    if (tread(mid) + EYE > belly(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
const SILL = [0, tread(sillZ()), sillZ()];
const SILL_ROOM = GROWN.toRoom(SILL);
const STEP = 0.45;                                  // the highest step the feet take (climb in naboo.js)
// The lowest the hull's roof comes over the ramp, from the hinge to the sill.
const LID = Math.min(...Array.from({ length: 21 }, (_, i) => roof(HOLE[0] + ((SILL[2] - HOLE[0]) * i) / 20)));

// The doorway, in both coordinates, and how the room lines up with the hull. It faces down the
// ramp, toward the bow (`out`, a bearing in the hull). `half` and `high` are the opening's half
// width and height in hull metres. `hollow` is the space behind it, up through the opening in the
// belly, that shows the room from outside: as wide as the ramp's slab, back to the hinge, and up to
// a hand under the lowest of the hull's roof over the ramp (no more than 3.3), so it stays inside the
// skin above the belly. Under the belly its sides are seen from beside the ship, showing the room's
// ramp tunnel: that tunnel is dark and unlit, so they read as the film's dark bay (frames 03, 04).
// `storey`: the main deck runs on over the doorway beside the ramp's tunnel, and the lift and the
// cockpit stand over it; only the tread, up to a step under the main deck, is the doorway's storey,
// so standing by the lift or at the helm never lowers the ramp. `far`: the ramp control stands at the
// ramp's head, about 8.4 m up the tread from the doorway, so the ramp it lowers stays down while the
// owner is anywhere in the forward hold, and swings shut only once they go aft past the desks.
export const THRESHOLD = {
  ship: SILL,
  room: SILL_ROOM,
  out: 0,
  turn: 0,
  scale: GROW,
  half: TREAD_HALF + 0.1,
  high: 2.3,
  storey: -SILL_ROOM[1] - STEP,
  far: 10,
  hollow: { wide: 2 * RAMP_HALF, high: Math.min(3.3, Math.max(2.3, LID - SILL[1] - 0.12)), deep: SILL[2] - HOLE[0] },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// The ramp in the room: its head on the main deck, where it meets the hold's floor, its tread's
// height at z once it is down (the hull's tread, grown), and its half width between its edges.
export const RAMP_ROOM = {
  head: toRoom([0, HINGE_Y, HOLE[0]])[2],           // z of the hinge, the tread's top end
  door: THRESHOLD.room[2],                          // z of the doorway
  outer: THRESHOLD.room[2] + 0.68,                  // how far past the doorway the room keeps the tread
  half: TREAD_HALF * GROW,
  slope: Math.tan(DOWN),
};
export const rampY = (z) => Math.min(0, -(z - RAMP_ROOM.head) * RAMP_ROOM.slope);

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the landing legs' feet and the ramp's high end, too low over the deck to walk under,
// which the feet go round; where boarding brings the owner to stand, under the forward body 3.3 m
// forward of the doorway on the ramp's line, between the forward legs, looking aft up it into the
// dark bay; the way round there from the aisle, round the bow; and how far away walking gets them out.
const HIGH_END = HOLE[0] + (HINGE_Y - 0.45) / Math.tan(DOWN);   // where the tread, down, comes within a step of the deck
export const PORCH = {
  stand: [0, EYE, SILL[2] + 3.3],
  look: [0, 1.6, HOLE[0] + 1.5],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= TREAD_HALF && z >= HOLE[0] && z <= FOOT) {
      if (open >= 0.97) return tread(z);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (tread(z) > 0.45) return null;
    }
    return 0;
  },
  blocks: [
    ...FEET.map((at) => ({ at, r: FOOT_R })),                                                                            // the landing legs' feet
    { kind: 'rect', at: [0, (HOLE[0] + HIGH_END) / 2], half: [RAMP_HALF + 0.2, (HIGH_END - HOLE[0]) / 2], high: 0.4 },  // the ramp's high end, from the deck
  ],
  via: [[8.5, EYE, 15.5], [2.2, EYE, 12.0]],
  away: 20,
  hint: 'Walk up the ramp, or press F to lower it',
};

///////////////
// The helm
///////////////

// The pilot's seat, the left (port) one of the two forward seats in the cockpit, in the room:
// looking out through the slanted panes, the dash's orange displays filling the bottom third of the
// view. Set in the room, not carried from the hull: the film's cockpit sits under the bridge dome at
// mid-length (lines.js, DOME), well aft of where the rooms put it over the ramp's tunnel, so the
// hull's SEAT (hull.js, the view before anyone is aboard) is the hull's to place under the dome.
export const HELM = {
  eye: [0.75, CAB_FLOOR + 1.2, 11.0],
  look: [0.75, CAB_FLOOR + 0.9, 31.0],
  stand: [0.75, CAB_FLOOR, 10.3],
};

///////////////
// The rooms
///////////////

// Each room's measurements, read from the frames (design.md says which frame and what was scaled
// from: a doorway, a seat, a person). These are the joints between the files: each file builds what
// is named for it and places it here, and the controls and blocks of the plan are placed by the same
// numbers. [x, z] pairs are on the floor; [x, y, z] are points in the room.

// ramp.js (the hull part): the ramp's tread carried up through its tunnel and its well in the hold's
// floor, the round-headed arch in the hold's forward wall over it, and the ramp control at its head.
// The tunnel runs from the hold's forward wall on down to the doorway, under the cockpit and the lift.
export const RAMP_WAY = {
  head: RAMP_ROOM.head,
  door: RAMP_ROOM.door,
  half: RAMP_ROOM.half,
  slot: { at: [0, 3.9], half: [1.35, 2.3] },        // the well cut in the hold's floor, from the ramp's head to the forward wall
  arch: { z: 6.2, half: 1.3, spring: 1.25, rise: 1.3 },  // the opening in the forward wall over the well, round-headed
  tunnel: { half: 1.35, roof: 1.95 },               // the tunnel under the cockpit's deck: its walls, and its ceiling's height
  control: [1.45, 1.0, 1.9],                        // the ramp control's panel, on its post at the port side of the head
  lamp: [0, 2.6, 3.6],                              // the one lamp over the ramp's head
  lamps: 5,                                         // round white lamps along each edge of the tread (frames 15, 16)
};

// hold.js: the main hold, a dim working room (frames 31, 32, 33), and the bays opening off it.
// People in 32 and 33 put its ceiling at 3.0 and its doorways at about 1.2 wide and 2.4 tall.
export const HOLD = {
  aft: -4.6,                                        // the aft wall, round the doorway to the passage
  fore: 6.2,                                        // the forward wall, round the ramp's arch, the closet and the shaft
  wall: 3.4,                                        // the side walls, either side of the middle
  roof: HOLD_ROOF,
  cove: 2.4,                                        // where the moulded bulkheads curve over into the ceiling
  clear: 0.3,                                       // how near the walls the feet go
  // The round lamp disc in the ceiling over the middle (31), and the pool of light under it.
  disc: { at: [0, 2.98, -1.0], r: 0.5 },
  // The console desks along the port wall under the lit panel of screens (31, 32, 33): two desks,
  // each with lit keys and a stalk microphone, a black office chair before each.
  desks: { x: 3.4, depth: 0.75, top: 0.76, from: -3.9, to: -1.1 },
  chairs: [[2.3, -3.2], [2.3, -1.8]],
  screens: { at: [3.38, 1.75, -2.5], size: [2.4, 0.7] },
  // The jointed ceiling arm with its red lamps, hung over the desks (33); the red lamps and pipes on
  // the bulkhead above the screens (32).
  arm: { root: [2.2, 3.0, -2.5], reach: 1.1 },
  pipes: { x: 3.36, y: [2.25, 2.55], from: -4.3, to: -0.6 },
  // Sat in at the aft desk's chair: the plan's hold-bench control (its id kept).
  chairSeat: { eye: [2.35, 1.15, -1.8], look: [4.6, 1.0, -1.8], stand: [1.6, 0, -1.8] },
  // The lit cylindrical closet in the forward wall to port, its round-headed door and its door leaf
  // curved like its wall (32): it is the lift's car (cockpit.js builds the car; hold.js its doorway).
  closet: { at: [2.3, 6.95], r: 0.73, door: { half: 0.5, high: 2.35 } },
  // The astromech shaft in the forward wall to starboard (39): a round-headed opening, the shaft lit
  // white and ribbed with vertical slats, one empty lift platform at its foot, a jointed arm at its
  // left. The platform rises `rise` up the shaft, under the iris at its head.
  shaft: { at: [-2.3, 6.95], r: 0.7, door: { half: 0.6, high: 2.4 }, rise: 2.75, head: 3.6 },
  // The hyperdrive bay off the starboard wall forward (34): rows of angular white housings lit blue
  // from inside down both its sides, a white round-headed door shut at its back, a light strip along
  // its ceiling, and the service hatch in its floor the generator unit is raised through.
  hyperdrive: {
    at: [-4.75, 2.5], half: [1.35, 1.6], roof: 2.8,
    opening: { x: -3.4, z: 2.5, half: 1.2, high: 2.6 },
    hatch: { at: [-4.7, 2.5], half: [0.5, 0.75], pit: 0.95 },
    housings: { depth: 0.55, high: 2.1, each: 0.8 },
    lamp: [-4.7, 0.9, 2.5],
  },
  // The big round-headed arch in the starboard wall into the curved corridor (31).
  corridorArch: { x: -3.4, z: -2.4, half: 1.2, high: 2.8 },
  // The round-headed doorway in the aft wall into the passage (38, seen from its far side).
  aftArch: { z: -4.6, half: 1.1, high: 2.7 },
};

// corridor.js: the dim passage from the hold aft to the throne room's door (38), the curved, ribbed
// corridor from the hold's starboard arch (31), and the storage bay at its end (35, 36, 37).
export const PASSAGE = {
  aft: -8.0,                                        // the throne room's doorway, its oval door
  fore: HOLD.aft,
  half: 1.1,
  roof: 2.7,
  // Three tall white lit panels low in the starboard wall, and the round ceiling lamp over the door.
  panels: { x: -1.08, at: [-6.9, -6.45, -6.0], size: [0.3, 1.1], foot: 0.2 },
  lamp: [0, 2.66, -7.4],
};
export const CORRIDOR = {
  // Along its middle line, from the hold's starboard arch curving aft and outboard to the bay's doorway.
  path: [[-3.3, -2.4], [-4.6, -2.75], [-5.6, -3.6], [-6.1, -4.9], [-6.2, -5.85]],
  half: 1.05,
  roof: 2.6,
  ribs: 0.9,                                        // the ribs curving over it, this far apart along its line
};
export const STORAGE = {
  at: [-6.4, -8.1],
  half: [2.2, 2.3],
  roof: 2.8,
  door: { at: [-6.2, -5.8], half: 1.3, high: 2.5 },  // the wide doorway from the corridor, in the bay's forward wall
  // At its back (aft) wall the grey spheres behind black cargo nets in a frame, tall white pilasters
  // either side; the silver tank lying along its port wall; black and silver cases, rows of grey
  // half-sphere pods and black-and-red pod bags round the walls (35, 36, 37).
  net: { z: -10.4, half: 1.2, high: 2.1, spheres: 0.45 },
  tank: { at: [-4.75, -8.3], r: 0.32, half: 0.95 },
  pods: { r: 0.36 },
};

// throne.js: the throne room, aft of the passage behind its arched doorway (27, 28, 29, 30). Its
// width is read from the white disc (1.9 m across, under twice the astromech's height beside it in
// 27) and the doorway (2.2 m wide, the people in 27 reaching two thirds of its 2.95 m height).
export const THRONE = {
  aft: -17.0,
  fore: PASSAGE.aft,
  wall: 3.0,                                        // the side walls, either side of the middle
  cornice: 2.5,                                     // where the swept ribs leave the walls
  crown: 3.4,                                       // the ceiling's height along its middle
  skylights: { z: [-10.3, -12.5, -14.7], half: [0.75, 0.38] },   // three in a line down the middle (30)
  disc: { at: [0, -12.2], r: 0.95 },                // the white disc in the grey floor, the hologram's place
  dais: { at: [0, -15.75], r: 1.35, y: 0.2 },       // the low round dark dais (28)
  queen: [0, -16.1],                                // the throne, [x, z] of the seated eye
  queenSeat: { eye: [0, 1.6, -16.05], look: [0, 1.4, -6.0], stand: [0, 0.2, -15.0] },
  // The built-in benches along both long walls: maroon cushions, a lit strip over their backs, three
  // small lamps on each back panel (27, 28, 30).
  benches: { from: -14.4, to: -8.9, depth: 0.55, seat: 0.45, back: 1.0, strip: 1.12, panel: 1.83 },
  doors: { at: [0, 0, PASSAGE.aft], span: [2.0, 2.9] },  // the oval door's leaves, in the doorway
  arch: { half: 1.1, high: 2.95, slots: 3 },        // the round-headed arch round it, three slanted lit slots on each jamb
};

// cockpit.js: the lift, and the cockpit over the ramp's tunnel (18 to 26). The car stands in the
// closet in the hold's forward wall and rises CAB_FLOOR to the cockpit's deck; there it opens forward
// through the big round-headed arch in the cockpit's back wall, which shows the car's white-lit
// inside behind the pilots as the film's doorway does (18, 19). The seats in 18 and 23 put the
// forward pair 1.5 m apart, the arch 1.9 m wide and 2.45 m tall.
export const COCKPIT = {
  aft: 7.7,                                         // the back wall
  fore: 13.4,
  floor: CAB_FLOOR,
  wide: 2.6,                                        // the half width at its widest
  pilot: [0.75, 11.0],                              // the pilot's seat, [x, z] of the seated eye
  copilot: [-0.75, 11.0],
  stations: [[2.05, 9.2], [-2.05, 9.2]],            // the side stations, white consoles with black seats, port and starboard
  arch: { x: 2.0, half: 0.95, high: 2.45 },         // the arched doorway in the back wall, round the car's forward doors
  slots: { x: -2.45, z: [8.6, 10.0], low: 1.0, high: 1.9, count: 7 },   // the fan of white slot lamps on the starboard wall, over the deck
  gauge: { at: [-2.4, CAB_FLOOR + 2.05, 9.3], r: 0.13 },               // the round orange gauge over them
  panes: 6,                                         // the slanted panes in broad white frames over the dash
  levers: [0, 11.9],                                // the hyperdrive levers on the centre console between the seats
};

// The old layout, kept only while a part file still reads it: each part moves to its room's export
// above when it is rebuilt, and this goes once nothing reads it (design.md, "To prune").
export const LAYOUT = {
  ramp: { head: RAMP_ROOM.head, door: RAMP_ROOM.door, half: RAMP_ROOM.half },
  slot: RAMP_WAY.slot,
  arch: { z: 6.2, half: 1.275, top: THRESHOLD.room[1] + THRESHOLD.high * GROW },
  rampControl: RAMP_WAY.control,
  rampLamp: RAMP_WAY.lamp,
  hold: { aft: -8.0, fore: 6.2, wall: 3.4, roof: HOLD_ROOF, cove: 2.35, clear: 0.3 },
  rails: { x: 1.38, from: 2.2, to: 6.2 },
  droidBay: { at: [0, -3.0], half: [0.75, 2.15], sockets: [-1.2, -2.4, -3.6, -4.8] },
  benches: { at: [3.05, -3.6], half: [0.4, 1.7] },
  techStation: { at: [-3.15, -4.2], half: [0.3, 1.2] },
  hyperHatch: { at: [-2.15, -4.2], half: [0.5, 0.75], pit: 0.95 },
  cases: { at: [-2.8, -7.2], half: [0.6, 0.6] },
  benchSeat: { eye: [2.75, 1.15, -3.4], look: [0, 1.0, -3.4], stand: [2.3, 0, -3.4] },
  holdLamps: [[0, 2.5, 3.0], [0, 2.5, -5.0]],
  bayLamp: [0, 2.6, -3.0],
  hyperdriveLamp: [-2.15, 0.9, -4.2],
  throne: { aft: -17.0, fore: -8.0, wall: 3.6, roof: THRONE_ROOF, crown: 4.0 },
  throneDoors: { at: [0, 0, -8.0], span: [2.0, 2.7] },
  dais: [{ at: [0, -15.9], half: [1.9, 1.0], y: 0.18 }, { at: [0, -16.25], half: [1.5, 0.65], y: 0.36 }],
  holo: { at: [0, -12.2], r: 0.65 },
  queen: [0, -16.3],
  queenSeat: { eye: [0, 1.6, -16.25], look: [0, 1.4, -6.0], stand: [0, 0.36, -15.6] },
  handmaidens: [[3.1, -11.5], [-3.1, -11.5]],
  columns: [[1.9, -15.4], [-1.9, -15.4]],
  lift: { at: [2.3, 6.95], half: 0.6, call: [3.1, 1.2, 6.15], panel: [1.45, CAB_FLOOR + 1.2, 7.6], seconds: 3.0 },
  cockpit: { aft: 6.2, fore: 13.4, floor: CAB_FLOOR, wide: 2.6, dash: 1.8, sill: 13.2, brow: [4.4, 12.0] },
  pilot: COCKPIT.pilot,
  copilot: COCKPIT.copilot,
  pedestal: { at: [0, 11.3], half: [0.2, 0.45] },
  stations: COCKPIT.stations,
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold. Each area's own budget and lamps are in design.md's table.
export const BUDGET = {
  ramp: 6000,                                       // the ramp's tread, tunnel and well, the arch, the ramp control
  hold: 32000,                                      // the hold and the hyperdrive bay
  corridor: 27000,                                  // the passage, the curved corridor and the storage bay
  throne: 26000,
  cockpit: 32000,                                   // the cockpit, and the lift car in the hold
  entry: 3000,                                      // the opening's lining and the rams round the hull outside
  seen: 90000,
};
