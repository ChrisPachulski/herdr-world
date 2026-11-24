// The cargo hold, the companionway and the hatch room.
//
// The hold (36, 37): big, bare and grey. Its walls are the hull's own section just inside the skin,
// true size, a bowl narrow at the floor and wide under the deck, lined in grey riveted plate with a
// purple band along their foot; purple-grey ribs stand off them every 1.6 m, each a knee that
// deepens up to the deck beam over it and is cut with round lightening holes; a pale planked floor
// with the belly's bay door outlined in it; a dark underside of the deck for a ceiling, a teal pipe
// along the top of each wall, two dome lamps hung on stalks. Wooden crates stand against the walls,
// the pet's blue litter tray on its little legs beside them, and the package marked DO NOT OPEN on
// the floor to port, whose flaps open on a tiny universe that rises out of it and turns (after "The
// Farnsworth Parabox"). The forward bulkhead with the nose stair's doors and their button is
// stair.js's.
//
// The companionway climbs aft out of the hold through its after bulkhead and up into the hatch
// room's well, its treads between closed stringers and grey handrails.
//
// The hatch room (16, 17, 18): a square room on the main deck round the well, which has a rim at
// floor level and a rail on three sides, open aft where the stair comes up. Panelled green-grey
// walls with teal insets and a lit strip under the ceiling, a green tiled floor, round purple vents,
// corrugated hoses hanging in a corner, a red bar gauge and a hazard plate. In the starboard wall
// the round airlock door: a heavy ring round a circular door with a small round window and a
// handle, and beside it a keypad with a red light (17). Its fore door into the hall is a slate-blue
// leaf with a round window, set in the hall's cream-yellow wall with a keypad beside it (16); its
// aft door slides into the wall to open on the passage, under a lit green strip in a broad grey
// frame (18). Both open as the owner comes up to them and stop the feet while shut.
//
// Static parts are merged into one mesh for each material and zone.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the hold and the hatch room, with the blocks of what stands in them; the
//                          companionway and the passage door (plan.js OWN.hold)
//   build({ zones })       builds into zones.hold and zones.hatch, and the faces of the hatch room's
//                          end walls into zones.corridor and zones.passage
//   controls               the DO NOT OPEN package, the airlock's keypad
//   idle(t, own, drive)    the two doors, the package's universe, the airlock's light
import { THREE, glow, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { PAL, SOURCE, hash, lit, batch, cel, rivets, crate, domeLamp, hazard } from './kit.js';
import { OWN, GROW, MAIN, HOLD_Y, LAYOUT, COMPANION, WELL, DOOR_BLOCKS, within, roofAt } from './plan.js';

///////////////
// Measurements
///////////////

const H = HOLD_Y;                                   // the hold's floor
const TOP = LAYOUT.holdCeiling;                     // the underside of the main deck
const FORE = LAYOUT.hold.fore;                      // the forward bulkhead (stair.js)
const AFT = LAYOUT.hold.aft;                        // the after bulkhead the companionway climbs through
const SKIN = 0.06;                                  // how far inside the hull the hold's lining stands
const BAND = 0.3;                                   // the purple band along the foot of the walls (37)
// The well's opening in the main deck: its half width, the companionway's top riser aft, its
// forward edge; the rails just outside it.
const PIT = { half: WELL.half[0], aft: COMPANION.head, fore: WELL.at[1] + WELL.half[1] };
const RAIL = PIT.half + 0.05;
// The ribs along the hold, and how deep each knee stands off the lining at a share up the wall.
const RIBS = [0.9, 2.5, 4.1, 5.7];
const knee = (f) => 0.2 + 0.95 * f ** 1.6;
const LAMPS = [[0, 1.75], [0, 4.9]];                // the dome lamps, [x, z]
const HOLD_LAMP = { color: '#FFF0D2', power: 3.4, reach: 7.5, drop: 0.38, r: 0.3 };
const HOLD_AIR = { sky: '#E4E8EE', ground: '#3A3A44', power: 0.5 };
const BAY = LAYOUT.hold.bay;                        // the belly's bay door, outlined in the floor
const PARCEL = LAYOUT.hold.package;                 // the DO NOT OPEN package
const CARTON = { w: 0.6, h: 0.5, flap: 2.05 };      // its width and height, and how far its flaps swing open
const UNIVERSE = { count: 400, r: 0.3, rise: 0.62, turn: 0.32 };
// The crates, [x, z, size] each with its foot on the floor, or on the crate under it ([x, z, size,
// on]); the litter tray, [x, z] and its size.
const CRATES = [[1.45, 0.1, 0.72], [1.42, 0.12, 0.52, 0.72], [1.52, 1.55, 0.56], [-1.58, 3.3, 0.66], [-1.62, 4.12, 0.54], [-1.56, 3.32, 0.46, 0.66]];
const TRAY = { at: [-1.35, 1.0], w: 0.72, d: 0.5, h: 0.17, legs: 0.08 };

// The hatch room: its walls, its ceiling, its two end walls' faces (each wall is a slab between
// them), and its doors.
const R = LAYOUT.hatch;
const ROOF = 2.25;                                  // its flat ceiling, under the hull's top at the after corners
const WALL = { fore: [R.z1 - 0.08, R.z1 + 0.08], aft: [R.z0 + 0.02, R.z0 - 0.08] };  // each end wall's hatch-side and far-side faces
const FORE_DOOR = { x: R.fore[0], wide: 1.0, tall: 2.05, travel: 1.04 };            // into the hall: slides to port
const AFT_DOOR = { x: R.aft[0], wide: 1.2, tall: 2.0, travel: 1.24 };               // into the passage: slides to port
const AIRLOCK = { z: R.airlock[2], y: 1.08, r: 0.95, deep: 0.14 };                 // the round door in the starboard wall
const PAD = { z: AIRLOCK.z - 1.42, y: 1.2 };        // its keypad beside it, aft
const OPEN = 0.5;                                   // seconds for a door to slide open or shut
const HATCH_LAMP = { color: '#F2FFF4', power: 3.2, reach: 8.5, at: [1.0, ROOF - 0.2, -1.2] };
const HATCH_AIR = { sky: '#E6F2EC', ground: '#2E4A40', power: 0.45 };
const HALL_TOP = LAYOUT.ceiling;                    // how high the hall's face of the fore wall goes, at most

// The frames' colours (36, 37 the hold; 16, 17, 18 the hatch room and its doors).
const TONE = {
  band: '#4A4566',                                  // the purple band along the hold's walls
  rib: '#6D6A86',                                   // the ribs, purple-grey
  deck: '#3F3A42',                                  // the deck's underside over the hold
  pipe: '#2F7F7A',                                  // the teal pipe along the walls' tops
  plank: '#7E9095',                                 // the planks, blue-grey (37)
  seam: '#3C484C',                                  // between them
  shade: '#5E8A8C',                                 // the dome lamps' teal shades (36)
  shadeBand: '#2F4A4C',                             // their banded rims
  wood: SOURCE.crate,                               // the crates
  batten: '#6E4C2A',                                // their battens
  tray: '#1F6FAE',                                  // the litter tray (37)
  trayRim: '#2F8BCB',
  sand: '#B08D5E',
  legs: '#3CB6B2',
  tread: '#8E959A',                                 // the companionway's treads
  riser: '#5A6266',
  rail: '#7E8A8E',                                  // its handrails
  frameGrey: '#A9B4B2',                             // the hatch room's door frames (18)
  floorTile: '#3E8C72',                             // its green tiles
  grout: '#24584A',
  ceiling: '#8FA595',
  rim: '#7FA6B4',                                   // the well's rim (18)
  wellRail: '#8A3B2E',                              // its rail, red-brown
  slate: '#4D6172',                                 // the fore door's leaf (16)
  kick: '#4FA0A0',                                  // its teal kick plate
  passageLeaf: '#4E6E69',                           // the aft door's leaf
  ring: '#4A5562',                                  // the airlock's ring (17)
  hatch: '#5A6672',                                 // its door
  sleeve: '#2B333B',                                // the round tunnel behind the ring
  hoseRed: '#9A3052',                               // the hanging hoses (18)
  hosePurple: '#6A4C9A',
  ink: '#1E2B28',
};

// How far out from the middle the hull's inside stands at room height y and room z, `margin` in
// from its skin.
function wallX(z, y, margin = SKIN) {
  const at = [0, MAIN + y / GROW, z / GROW];
  const keep = margin / GROW;
  if (!within(at, keep)) return 0;
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 30; k += 1) {
    const x = (lo + hi) / 2;
    if (within([x, at[1], at[2]], keep)) lo = x;
    else hi = x;
  }
  return lo * GROW;
}

// The hull's top over the main deck at room x and z, less a lining.
const roomRoof = (x, z) => (roofAt(x / GROW, z / GROW) - MAIN) * GROW - 0.05;

///////////////
// The areas
///////////////

// What stands on the floors here and stops the feet, near the floor it stands on only.
const onHold = { low: H - 0.1, high: H + 0.5 };
const onDeck = { low: -0.1, high: 0.5 };
const STANDING = {
  hold: [
    { at: [PARCEL[0], PARCEL[2]], r: 0.45, ...onHold },                                  // the package
    { kind: 'rect', at: [1.47, 0.8], half: [0.42, 1.12], ...onHold },                    // the crates aft to port
    { kind: 'rect', at: [-1.6, 3.7], half: [0.4, 0.75], ...onHold },                     // and to starboard
    { kind: 'rect', at: TRAY.at, half: [TRAY.w / 2 + 0.06, TRAY.d / 2 + 0.06], ...onHold },  // the litter tray
  ],
  hatch: [
    { kind: 'rect', at: [2.25, -1.9], half: [0.2, 0.6], ...onDeck },                      // the hoses in the corner
  ],
};
// The plan's areas (OWN.hold), each with the blocks of what stands in it. The door blocks stay the
// plan's own objects, which idle opens and shuts.
export const AREAS = OWN.hold.areas.map((area) => ({ ...area, blocks: [...area.blocks, ...(STANDING[area.id] ?? [])] }));
export const DOORWAYS = OWN.hold.doorways;

///////////////
// Drawings
///////////////

// The planks of the hold's floor (37): pale grey boards along the hold, a dark seam between them
// and their ends staggered. Tiled every 1.6 m across and 2.4 m along.
function planks(pen, w, h) {
  pen.fillStyle = TONE.plank;
  pen.fillRect(0, 0, w, h);
  const boards = 8;
  const bw = w / boards;
  for (let k = 0; k < boards; k += 1) {
    pen.fillStyle = k % 2 ? '#7A8C91' : '#83959A';
    pen.fillRect(k * bw, 0, bw, h);
    pen.fillStyle = TONE.seam;
    pen.fillRect(k * bw, 0, 2, h);
    const end = ((k * 0.37) % 1) * h;
    pen.fillRect(k * bw, end, bw, 2);
  }
}

// One wooden crate's face (36): pale planks across a darker frame, a brace corner to corner, every
// edge inked.
function crateFace(pen, w, h) {
  pen.fillStyle = '#A97E4B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A3E22';
  pen.lineWidth = 2;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * k) / 6);
    pen.lineTo(w, (h * k) / 6);
    pen.stroke();
  }
  const e = w * 0.12;
  pen.fillStyle = '#7E5730';
  pen.fillRect(0, 0, w, e);
  pen.fillRect(0, h - e, w, e);
  pen.fillRect(0, 0, e, h);
  pen.fillRect(w - e, 0, e, h);
  pen.save();
  pen.beginPath();
  pen.rect(e, e, w - 2 * e, h - 2 * e);
  pen.clip();
  pen.translate(w / 2, h / 2);
  pen.rotate(-Math.atan2(h - 2 * e, w - 2 * e));
  pen.fillRect(-w, -e * 0.5, 2 * w, e);
  pen.strokeStyle = '#3A2614';
  pen.lineWidth = 3;
  pen.strokeRect(-w, -e * 0.5, 2 * w, e);
  pen.restore();
  pen.strokeStyle = '#3A2614';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.strokeRect(e, e, w - 2 * e, h - 2 * e);
  pen.fillStyle = '#3A2614';
  for (const [x, y] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) {
    pen.beginPath();
    pen.arc(w * x, h * y, w * 0.015, 0, Math.PI * 2);
    pen.fill();
  }
}

// The package's side: brown card, a band of tape, and DO NOT OPEN in black marker.
function doNotOpen(pen, w, h) {
  pen.fillStyle = PAL.cardboard;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9A271';
  pen.fillRect(0, 0, w, h * 0.1);
  pen.save();
  pen.translate(w / 2, h * 0.58);
  pen.rotate(-0.06);
  const font = fitFont(pen, 'DO NOT', w * 0.8, Math.round(h * 0.26), '"Marker Felt", "Comic Sans MS", sans-serif', 800);
  text(pen, 'DO NOT', 0, -h * 0.06, { font, color: '#151515', align: 'center' });
  text(pen, 'OPEN', 0, h * 0.24, { font, color: '#151515', align: 'center' });
  pen.restore();
}

// The hatch room's wall, one 1.3 m bay the full height (18): a pale green-grey frame, a darker
// band under the ceiling with a lit cyan slot in it, a tall teal inset and a short one under it,
// each inked round, and a dark kick strip.
function hatchBay(pen, w, h) {
  const y = (metres) => h * (1 - metres / ROOF);
  const m = w / 1.3;
  pen.fillStyle = '#93A894';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7A917C';
  pen.fillRect(0, 0, w, y(ROOF - 0.26));
  pen.fillStyle = '#7FD6D0';
  pen.fillRect(m * 0.35, y(ROOF - 0.06), m * 0.6, y(ROOF - 0.2) - y(ROOF - 0.06));
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 3;
  pen.strokeRect(m * 0.35, y(ROOF - 0.06), m * 0.6, y(ROOF - 0.2) - y(ROOF - 0.06));
  const inset = (x0, top, x1, bottom) => {
    const r = m * 0.06;
    pen.fillStyle = '#357A7C';
    pen.beginPath();
    pen.roundRect(x0, y(top), x1 - x0, y(bottom) - y(top), r);
    pen.fill();
    pen.strokeStyle = '#2A5250';
    pen.lineWidth = 4;
    pen.stroke();
    pen.strokeStyle = '#5FA8A4';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x0 + r, y(top) + 5);
    pen.lineTo(x1 - r, y(top) + 5);
    pen.stroke();
  };
  inset(m * 0.12, ROOF - 0.38, m * 1.18, 0.82);
  inset(m * 0.12, 0.7, m * 1.18, 0.24);
  pen.fillStyle = '#2F4A46';
  pen.fillRect(0, y(0.14), w, h - y(0.14));
  pen.fillStyle = TONE.ink;
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(w - 3, 0, 3, h);
  pen.fillRect(0, y(ROOF - 0.26) - 1, w, 3);
}

// The hall's face of the hatch room's fore wall (16): cream-yellow, big rounded panels a shade
// lighter, inked round. One 1.1 m bay, 2.5 m tall.
function creamBay(pen, w, h) {
  const m = w / 1.1;
  pen.fillStyle = '#A3964A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B2A553';
  pen.beginPath();
  pen.roundRect(m * 0.08, h * 0.06, m * 0.94, h * 0.84, m * 0.08);
  pen.fill();
  pen.strokeStyle = '#5E5428';
  pen.lineWidth = 4;
  pen.stroke();
  pen.fillStyle = '#4E8F8C';
  pen.fillRect(0, h * 0.95, w, h * 0.05);
  pen.fillStyle = '#5E5428';
  pen.fillRect(0, 0, 3, h);
}

// The green tiles of the hatch room's floor (18), 0.6 m square.
function tiles(pen, w, h) {
  pen.fillStyle = TONE.floorTile;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4A9A80';
  pen.fillRect(4, 4, w - 8, 3);
  pen.fillStyle = TONE.grout;
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
}

// A round vent (18): a lavender ring round dark slats.
function vent(pen, w, h) {
  pen.fillStyle = '#3C4A44';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9C86C0';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.48, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#4A3A66';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.36, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#B8A8D8';
  for (let k = -3; k <= 3; k += 1) pen.fillRect(w * 0.18, h / 2 + k * h * 0.09 - h * 0.02, w * 0.64, h * 0.035);
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.48, 0, Math.PI * 2);
  pen.stroke();
}

// The red bar gauge beside the aft door (18): a frame of short red bars, one lit pink.
function barGauge(pen, w, h) {
  pen.fillStyle = '#A9B4B2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2B3432';
  pen.fillRect(w * 0.15, h * 0.04, w * 0.7, h * 0.92);
  for (let k = 0; k < 12; k += 1) {
    pen.fillStyle = k === 4 ? '#FF9AA8' : '#D0485A';
    pen.fillRect(w * 0.24, h * (0.08 + k * 0.073), w * 0.52, h * 0.045);
  }
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 3;
  pen.strokeRect(1, 1, w - 2, h - 2);
}

// The airlock's keypad (17): a grey plate, a red light at the top, a speaker grille, a blue grid of
// keys.
function airlockPad(pen, w, h) {
  pen.fillStyle = '#7F8A90';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#2E3438';
  pen.beginPath();
  pen.arc(w / 2, h * 0.14, w * 0.26, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#3A4246';
  pen.fillRect(w * 0.2, h * 0.3, w * 0.6, h * 0.17);
  pen.fillStyle = '#7F8A90';
  for (let k = 0; k < 6; k += 1) pen.fillRect(w * 0.22, h * (0.31 + k * 0.027), w * 0.56, h * 0.009);
  pen.fillStyle = '#1C2C66';
  pen.fillRect(w * 0.18, h * 0.54, w * 0.64, h * 0.38);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      pen.fillStyle = '#4C6FD8';
      pen.fillRect(w * (0.22 + c * 0.2), h * (0.57 + r * 0.088), w * 0.15, h * 0.065);
    }
  }
}

// A door's keypad (16): a grey plate with two red keys and a red slot.
function doorPad(pen, w, h) {
  pen.fillStyle = '#9AA2A4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#C8303A';
  pen.fillRect(w * 0.18, h * 0.2, w * 0.24, h * 0.18);
  pen.fillRect(w * 0.18, h * 0.5, w * 0.24, h * 0.18);
  pen.fillRect(w * 0.58, h * 0.2, w * 0.18, h * 0.58);
  pen.strokeRect(w * 0.18, h * 0.2, w * 0.24, h * 0.18);
  pen.strokeRect(w * 0.18, h * 0.5, w * 0.24, h * 0.18);
  pen.strokeRect(w * 0.58, h * 0.2, w * 0.18, h * 0.58);
}

// The lit strip over the aft door (18): green panes in a dark frame.
function greenStrip(pen, w, h) {
  pen.fillStyle = '#2B3432';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = k === 0 ? '#5FD07A' : '#8CF0A0';
    pen.fillRect(w * (0.05 + k * 0.19), h * 0.18, w * 0.16, h * 0.64);
  }
}

// The glass of a door's round window (16): deep blue with two pale streaks.
function portGlass(pen, w, h) {
  pen.fillStyle = '#1E3A70';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16294F';
  pen.beginPath();
  pen.arc(w * 0.55, h * 0.55, w * 0.45, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#8FB4E0';
  pen.lineWidth = w * 0.04;
  for (const off of [-0.12, 0.06]) {
    pen.beginPath();
    pen.moveTo(w * (0.25 + off), h * 0.7);
    pen.lineTo(w * (0.6 + off), h * 0.28);
    pen.stroke();
  }
}

// The bands round a corrugated hose.
function corrugation(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9A9A9A';
  pen.fillRect(0, 0, w * 0.35, h);
}

///////////////
// Materials and building helpers
///////////////

// A cel material showing a texture, its emissive floor the texture at `floor` of its own colour.
function celMap(map, floor = 0.3, side = THREE.FrontSide) {
  const m = cel('#FFFFFF', { floor: 0, side });
  m.map = map;
  m.emissiveMap = map;
  m.emissive.setScalar(floor);
  return m;
}

// A texture that repeats every `u` by `v` metres on a surface whose uv is in metres.
function tiled(draw, w, h, u, v) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / u, 1 / v);
  return map;
}

// A flat shape from a closed outline of [u, v] points, with holes, as a geometry in its own plane.
function plate(outline, holes = []) {
  const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  return new THREE.ShapeGeometry(shape);
}

// A wall along z at x = side * at, facing the middle, from an outline of [z, y] points.
function sideWall(kit, material, side, at, outline, holes = []) {
  const flip = ([z, y]) => [side > 0 ? z : -z, y];
  kit.add(plate(outline.map(flip), holes.map((hole) => hole.map(flip))), material, side * at, 0, 0, (-side * Math.PI) / 2);
}

// A wall across the ship at z, facing aft (`facing` -1) or forward (1), from [x, y] points.
function endWall(kit, material, z, facing, outline, holes = []) {
  const flip = ([x, y]) => [facing > 0 ? x : -x, y];
  kit.add(plate(outline.map(flip), holes.map((hole) => hole.map(flip))), material, 0, 0, z, facing > 0 ? 0 : Math.PI);
}

// A round outline of radius r about u, v.
function round(r, u, v, steps = 24) {
  return Array.from({ length: steps }, (_, k) => [u + r * Math.cos((2 * Math.PI * k) / steps), v + r * Math.sin((2 * Math.PI * k) / steps)]);
}

// The outline of a wall from x0 to x1 with a doorway cut up from the floor between d0 and d1, `tall`
// high, its top along `top(x)`.
function doorWall(x0, x1, d0, d1, tall, top, steps = 12) {
  const head = Array.from({ length: steps + 1 }, (_, k) => x1 + ((x0 - x1) * k) / steps).map((x) => [x, top(x)]);
  return [[x0, 0], [d0, 0], [d0, tall], [d1, tall], [d1, 0], [x1, 0], ...head];
}

///////////////
// The hold
///////////////

// The lining each side, from the floor up to the deck over it: lofted along the hull from the
// after bulkhead to the forward one, in grey riveted plate; and the purple band along its foot.
function holdLining(kit, m) {
  const rows = 16;
  const steps = 12;
  const loft = (side, y0, y1, margin, material) => {
    const position = [];
    const uv = [];
    for (let i = 0; i <= rows; i += 1) {
      const z = AFT + ((FORE - AFT) * i) / rows;
      let arc = 0;
      let last = null;
      for (let j = 0; j <= steps; j += 1) {
        const y = y0 + ((y1 - y0) * j) / steps;
        const x = side * wallX(z, y, margin);
        if (last) arc += Math.hypot(x - last[0], y - last[1]);
        last = [x, y];
        position.push(x, y, z);
        uv.push(z, arc);
      }
    }
    const index = [];
    for (let i = 0; i < rows; i += 1) {
      for (let j = 0; j < steps; j += 1) {
        const a = i * (steps + 1) + j;
        const b = a + steps + 1;
        if (side > 0) index.push(a, b, a + 1, a + 1, b, b + 1);
        else index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    kit.add(geometry, material);
  };
  for (const side of [-1, 1]) {
    loft(side, H - 0.02, TOP + 0.02, SKIN, m.wall);
    loft(side, H - 0.01, H + BAND, SKIN + 0.012, m.band);
  }
}

// The planked floor out to where the lining meets it, the after bulkhead to the forward one, and
// the bay door's outline in it: a trapezoid of dark seams round a frame of steel strips, narrower
// forward, with two flush lifting rings.
function holdFloor(kit, m) {
  const steps = 10;
  const edge = Array.from({ length: steps + 1 }, (_, k) => AFT + ((FORE - AFT) * k) / steps);
  const outline = [...edge.map((z) => [wallX(z, H) + 0.03, -z]), ...edge.slice().reverse().map((z) => [-wallX(z, H) - 0.03, -z])];
  kit.add(plate(outline), m.planks, 0, H, 0, 0, -Math.PI / 2);
  const [bx, bz] = BAY.at;
  const [hx, hz] = BAY.half;
  const corners = [[bx - hx, bz - hz], [bx + hx, bz - hz], [bx + 0.8 * hx, bz + hz], [bx - 0.8 * hx, bz + hz]];
  for (let k = 0; k < 4; k += 1) {
    const [ax, az] = corners[k];
    const [cx, cz] = corners[(k + 1) % 4];
    kit.bar([ax, H + 0.005, az], [cx, H + 0.005, cz], 0.09, 0.01, m.steel, 0.09);
    kit.bar([ax, H + 0.011, az], [cx, H + 0.011, cz], 0.025, 0.004, m.seam, 0.025);
  }
  kit.bar([bx, H + 0.011, bz - hz], [bx, H + 0.011, bz + hz], 0.025, 0.004, m.seam);
  for (const side of [-1, 1]) {
    const ring = new THREE.TorusGeometry(0.06, 0.012, 4, 12).rotateX(Math.PI / 2);
    kit.add(ring, m.steel, bx + side * hx * 0.45, H + 0.008, bz);
  }
}

// The deck's underside over the hold, cut for the well, with a beam across under it at each rib;
// and the teal pipe along the top of each wall.
function holdCeiling(kit, m) {
  const steps = 6;
  const edge = Array.from({ length: steps + 1 }, (_, k) => AFT + ((FORE - AFT) * k) / steps);
  const outline = [...edge.map((z) => [wallX(z, TOP) + 0.03, z]), ...edge.slice().reverse().map((z) => [-wallX(z, TOP) - 0.03, z])];
  const well = [[-PIT.half, AFT], [PIT.half, AFT], [PIT.half, PIT.fore], [-PIT.half, PIT.fore]];
  kit.add(plate(outline, [well]), m.deck, 0, TOP, 0, 0, Math.PI / 2);
  for (const z of RIBS) {
    const reach = wallX(z, TOP - 0.1) - knee(1) + 0.02;
    kit.add(new THREE.BoxGeometry(2 * reach, 0.18, 0.08), m.rib, 0, TOP - 0.09, z);
  }
  const y = TOP - 0.13;
  const x = Math.min(...[AFT, 2, 4, FORE].map((z) => wallX(z, y))) - 0.16;
  for (const side of [-1, 1]) {
    const pipe = new THREE.CylinderGeometry(0.05, 0.05, FORE - AFT - 0.04, 8).rotateX(Math.PI / 2);
    kit.add(pipe, m.pipe, side * x, y, (FORE + AFT) / 2);
  }
}

// A rib each side at z: a purple-grey knee standing off the lining, shallow at the floor and deep
// under the deck beam, cut with three round lightening holes, larger as it deepens (36).
function rib(kit, m, z) {
  const n = 10;
  const ys = Array.from({ length: n + 1 }, (_, k) => H + ((TOP - H) * k) / n);
  const share = (y) => (y - H) / (TOP - H);
  for (const side of [-1, 1]) {
    const outer = ys.map((y) => [side * wallX(z, y, SKIN - 0.02), y]);
    const inner = ys.slice().reverse().map((y) => [side * (wallX(z, y) - knee(share(y))), y]);
    const shape = new THREE.Shape([...outer, ...inner].map(([u, v]) => new THREE.Vector2(u, v)));
    for (const [f, k] of [[0.4, 0.36], [0.62, 0.4], [0.84, 0.4]]) {
      const y = H + (TOP - H) * f;
      const deep = knee(f);
      const r = deep * k;
      const at = side * (wallX(z, y) - deep / 2);
      shape.holes.push(new THREE.Path(round(r, at, y, 14).map(([u, v]) => new THREE.Vector2(u, v))));
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 2 });
    geometry.translate(0, 0, -0.035);
    kit.add(geometry, m.rib, 0, 0, z);
  }
}

// The after bulkhead: the hull's section from the floor to the deck, cut for the companionway from
// under its treads to the deck; and the band along its foot.
function aftBulkhead(kit, m) {
  const n = 10;
  const half = PIT.half;
  const under = stepAt(AFT) - 0.45;
  const ys = Array.from({ length: n + 1 }, (_, k) => H + ((TOP - H) * k) / n);
  const outline = [
    [-half, TOP], [-half, under], [half, under], [half, TOP],
    ...ys.slice().reverse().map((y) => [wallX(AFT, y) + 0.02, y]),
    ...ys.map((y) => [-wallX(AFT, y) - 0.02, y]),
  ];
  kit.add(plate(outline), m.wall, 0, 0, AFT);
  const reach = wallX(AFT, H + BAND / 2);
  kit.add(new THREE.BoxGeometry(2 * reach, BAND, 0.02), m.band, 0, H + BAND / 2, AFT + 0.012);
}

// The tread's height at z on the companionway.
const stepAt = (z) => H + COMPANION.rise * Math.max(0, Math.floor((COMPANION.foot - z) / COMPANION.run));

// The companionway: 14 treads and their risers from the hold's floor up to the main deck, a closed
// stringer each side down to the floor in the hold, a grey handrail on three posts each side, the
// stairwell's walls aft of the hold's after bulkhead up to the main deck, and the deck's edge round
// the well.
function companionway(kit, m) {
  const { foot, head, risers, rise, run, half } = COMPANION;
  for (let k = 1; k <= risers; k += 1) {
    const z = foot - k * run;
    const y = H + k * rise;
    // Each riser stops under its tread, which runs out over it to its face, so the two share no face.
    const tall = k < risers ? rise - 0.04 : rise;
    if (k < risers) kit.add(new THREE.BoxGeometry(2 * half + 0.04, 0.04, run + 0.02), m.tread, 0, y - 0.02, z - run / 2 + 0.01);
    kit.add(new THREE.BoxGeometry(2 * half + 0.04, tall, 0.02), m.riser, 0, y - rise + tall / 2, z + 0.01);
    if (k < risers) kit.add(new THREE.BoxGeometry(2 * half + 0.02, 0.014, 0.035), m.riser, 0, y + 0.003, z - 0.02);
  }
  // The stringers: closed plates either side, from the floor up under the treads' ends, then a
  // strip along the treads to the deck.
  const below = (z) => stepAt(z) - 0.45;
  const plateAt = half + 0.05;
  const stringer = [[foot + 0.06, H], [foot + 0.06, H + 0.24], [head - 0.02, 0.02], [head - 0.02, -0.35], [AFT, below(AFT) - 0.05], [AFT, H]];
  for (const side of [-1, 1]) sideWall(kit, m.stringer, side, plateAt, stringer);
  // The handrail: three posts and the rail over them, each side.
  for (const side of [-1, 1]) {
    const x = side * (half + 0.01);
    const posts = [1.05, -0.8, head + 0.25];
    for (const z of posts) kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), m.rail, x, stepAt(z) + 0.45, z);
    kit.bar([x, stepAt(posts[0]) + 0.92, posts[0] + 0.15], [x, stepAt(posts[2]) + 0.92, posts[2]], 0.045, 0.045, m.rail, 0.04);
  }
  // The stairwell's walls, from under the treads up to the main deck, aft of the bulkhead; and the
  // deck's edge round the rest of the well, from the deck's underside to the floor over it.
  for (const side of [-1, 1]) {
    sideWall(kit, m.well, side, PIT.half, [[AFT, below(AFT) - 0.05], [AFT, 0], [head, 0], [head, below(head)]]);
    sideWall(kit, m.well, side, PIT.half, [[AFT, TOP - 0.01], [PIT.fore, TOP - 0.01], [PIT.fore, 0], [AFT, 0]]);
  }
  kit.add(new THREE.PlaneGeometry(2 * PIT.half, -TOP), m.well, 0, TOP / 2, PIT.fore, Math.PI);
  kit.add(new THREE.PlaneGeometry(2 * PIT.half, -below(head)), m.well, 0, below(head) / 2, head - 0.02);
}

// The wooden crates (kit.crate), each face its planks and brace.
function crates(kit, m) {
  for (const [x, z, size, on = 0] of CRATES) crate(kit, [x, H + on, z], [size, size, size], m.crate, m.batten);
}

// The pet's litter tray (37): a blue tub with sloping sides and a rolled rim on four teal knob
// legs, full of sand, a small black pellet in it.
function litterTray(kit, m) {
  const [x, z] = TRAY.at;
  const { w, d, h, legs } = TRAY;
  const tub = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 0.86, 1, 4, 1, true).rotateY(Math.PI / 4).scale(w, h, d);
  kit.add(tub, m.tray, x, H + legs + h / 2, z);
  kit.add(new THREE.BoxGeometry(w * 0.86, 0.01, d * 0.86), m.tray, x, H + legs + 0.005, z);
  for (const [a, b, u, v] of [[0, d / 2, w, 0.04], [0, -d / 2, w, 0.04], [w / 2, 0, 0.04, d + 0.04], [-w / 2, 0, 0.04, d + 0.04]]) {
    kit.add(new THREE.BoxGeometry(u + 0.02, 0.035, v), m.trayRim, x + a, H + legs + h, z + b);
  }
  kit.add(new THREE.BoxGeometry(w * 0.93, 0.01, d * 0.93), m.sand, x, H + legs + h * 0.75, z);
  kit.add(new THREE.SphereGeometry(0.03, 8, 6), m.pellet, x + 0.06, H + legs + h * 0.75 + 0.02, z - 0.04);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const at = [x + sx * (w / 2 - 0.08), z + sz * (d / 2 - 0.07)];
      kit.add(new THREE.CylinderGeometry(0.035, 0.025, legs, 8), m.legs, at[0], H + legs / 2, at[1]);
      kit.add(new THREE.SphereGeometry(0.03, 8, 4), m.legs, at[0], H + 0.02, at[1]);
    }
  }
}

// The two dome lamps (36), each on a stalk from the deck: the teal shade (kit.domeLamp), a dark
// band round its rim with rivets, a knob on its crown; and their lights.
function holdLamps(zone, kit, m) {
  const { drop, r } = HOLD_LAMP;
  for (const [x, z] of LAMPS) {
    const y = TOP - drop;
    kit.add(new THREE.CylinderGeometry(0.025, 0.025, drop, 6), m.steel, x, TOP - drop / 2, z);
    domeLamp(kit, [x, y, z], r, m.shade, '#FFF4D8');
    kit.add(new THREE.CylinderGeometry(r + 0.012, r + 0.018, 0.07, 16, 1, true), m.shadeBand, x, y - r * 0.2 + 0.035, z);
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4;
      kit.add(new THREE.SphereGeometry(0.014, 5, 3), m.steel, x + Math.cos(a) * (r + 0.02), y - r * 0.2 + 0.035, z + Math.sin(a) * (r + 0.02));
    }
    kit.add(new THREE.SphereGeometry(0.05, 8, 5), m.shadeBand, x, y + r * 0.8, z);
    const light = new THREE.PointLight(HOLD_LAMP.color, HOLD_LAMP.power, HOLD_LAMP.reach, 1.4);
    light.position.set(x, y - r * 0.5, z);
    zone.add(light);
  }
  zone.add(new THREE.HemisphereLight(HOLD_AIR.sky, HOLD_AIR.ground, HOLD_AIR.power));
}

// The DO NOT OPEN package: an open-topped box of brown card, its four flaps hinged at its top
// edges, and in it the tiny universe of "The Farnsworth Parabox": 400 stars in two spiral arms
// round a soft violet core, which rises out of the box as the flaps open.
function parcel(zone) {
  const [px, py, pz] = PARCEL;
  const { w, h } = CARTON;
  const group = new THREE.Group();
  group.name = 'pe-do-not-open';
  group.position.set(px, py, pz);
  group.rotation.y = 0.2;
  zone.add(group);
  const card = cel(PAL.cardboard);
  const label = celMap(canvasTex(256, 216, doNotOpen), 0.3);
  const inside = cel('#7A5C3A');
  const wall = 0.012;
  // Each side: the label outward, plain card on its edges, darker card inside.
  for (const [x, z, ry] of [[w / 2, 0, Math.PI / 2], [-w / 2, 0, -Math.PI / 2], [0, w / 2, 0], [0, -w / 2, Math.PI]]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), [card, card, card, card, label, inside]);
    side.position.set(x, h / 2, z);
    side.rotation.y = ry;
    group.add(side);
  }
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, wall, w), inside);
  bottom.position.set(0, wall / 2, 0);
  group.add(bottom);
  // The flaps: the outer pair hinged along the edges at +-x meet in the middle; the inner pair,
  // hinged at +-z, lie under them.
  const flaps = [];
  for (const side of [-1, 1]) {
    const outer = new THREE.Group();
    outer.position.set(side * (w / 2), h + 0.006, 0);
    group.add(outer);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.004, 0.008, w - 0.004), card);
    lid.position.set(-side * (w / 4), 0, 0);
    outer.add(lid);
    flaps.push({ hinge: outer, axis: 'z', sign: -side, outer: true });
    const inner = new THREE.Group();
    inner.position.set(0, h - 0.003, side * (w / 2));
    group.add(inner);
    const under = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.008, w / 2 - 0.04), inside);
    under.position.set(0, 0, -side * (w / 4 - 0.02));
    inner.add(under);
    flaps.push({ hinge: inner, axis: 'x', sign: side, outer: false });
  }
  // The tape down the middle of the outer flaps.
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.004, w), cel('#C9A271'));
  tape.position.set(0, h + 0.012, 0);
  group.add(tape);
  // The universe: a disc of stars in two arms wound round its middle, placed by hash.
  const universe = new THREE.Group();
  universe.position.set(0, h * 0.5, 0);
  universe.visible = false;
  group.add(universe);
  const disc = new THREE.Group();
  disc.rotation.set(0.42, 0, 0.18);
  universe.add(disc);
  const position = new Float32Array(UNIVERSE.count * 3);
  const colour = new Float32Array(UNIVERSE.count * 3);
  const tint = new THREE.Color();
  const core = new THREE.Color('#FFE9D0');
  const arm = new THREE.Color('#9C86FF');
  const rim = new THREE.Color('#7FD8FF');
  for (let i = 0; i < UNIVERSE.count; i += 1) {
    const s = hash(i + 0.5) ** 0.75;
    const r = UNIVERSE.r * (0.04 + 0.96 * s);
    const a = (i % 2) * Math.PI + s * 7.5 + (hash(i * 1.7 + 41) - 0.5) * (0.35 + 0.6 * (1 - s));
    position[i * 3] = r * Math.cos(a);
    position[i * 3 + 1] = (hash(i * 2.3 + 17) - 0.5) * 0.05 * (1 - s);
    position[i * 3 + 2] = r * Math.sin(a);
    tint.copy(core).lerp(s < 0.5 ? arm : rim, Math.min(1, s * 1.6)).multiplyScalar(0.7 + 0.3 * hash(i * 3.9 + 5));
    colour.set([tint.r, tint.g, tint.b], i * 3);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.BufferAttribute(position, 3));
  stars.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  const dot = canvasTex(32, 32, (pen, cw, ch) => {
    const g = pen.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, cw, ch);
  });
  const points = new THREE.Points(stars, new THREE.PointsMaterial({ size: 0.022, map: dot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  disc.add(points);
  const heart = glow(disc, '#B48CFF', 0.32, 0, 0, 0, 0.9);
  const haze = glow(disc, '#6F5CFF', 0.85, 0, 0, 0, 0.35);
  // The light of it, on the flaps and in the box.
  const spill = glow(group, '#B48CFF', 0.9, 0, h + 0.05, 0, 0);
  return { group, flaps, universe, disc, heart, haze, spill, open: 0 };
}

// How far the package is open (0 shut to 1 open): the outer flaps swing up and back first, the
// inner pair after them, and the universe rises once they are out of its way.
function unpack(own) {
  const carton = own?.parcel;
  if (!carton) return;
  const open = carton.open;
  for (const flap of carton.flaps) {
    const swing = CARTON.flap * (flap.outer ? between(open, 0, 0.45) : between(open, 0.2, 0.6));
    flap.hinge.rotation[flap.axis] = flap.sign * swing;
  }
  const rise = between(open, 0.45, 1);
  carton.universe.visible = rise > 0.001;
  carton.universe.position.y = CARTON.h * 0.5 + (CARTON.h * 0.5 + UNIVERSE.rise) * rise;
  carton.universe.scale.setScalar(0.15 + 0.85 * rise);
  carton.spill.material.opacity = 0.3 * between(open, 0.3, 0.7);
}

///////////////
// The hatch room
///////////////

// Its floor round the well, in green tiles; its flat ceiling with the lamp's panel; its two side
// walls, the starboard one cut round for the airlock; and the hatch-room faces of its end walls,
// cut for the doors.
function hatchShell(kit, m) {
  const { x0, x1 } = R;
  const [fore, aft] = [WALL.fore[0], WALL.aft[0]];
  const room = [[x0, -aft], [x1, -aft], [x1, -fore], [x0, -fore]];
  const well = [[-PIT.half, -PIT.aft], [PIT.half, -PIT.aft], [PIT.half, -PIT.fore], [-PIT.half, -PIT.fore]];
  kit.add(plate(room, [well]), m.tiles, 0, 0, 0, 0, -Math.PI / 2);
  kit.add(plate(room.map(([x, z]) => [x, -z])), m.ceiling, 0, ROOF, 0, 0, Math.PI / 2);
  const [lx, , lz] = HATCH_LAMP.at;
  kit.add(new THREE.BoxGeometry(0.9, 0.04, 0.5), m.frame, lx, ROOF - 0.02, lz);
  kit.add(new THREE.BoxGeometry(0.78, 0.02, 0.38), lit('#F4FFF0'), lx, ROOF - 0.045, lz);
  const box = [[aft, 0], [fore, 0], [fore, ROOF], [aft, ROOF]];
  sideWall(kit, m.bays, 1, x1, box);
  sideWall(kit, m.bays, -1, -x0, box, [round(AIRLOCK.r, AIRLOCK.z, AIRLOCK.y, 32)]);
  const flat = () => ROOF;
  endWall(kit, m.bays, fore, -1, doorWall(x0, x1, FORE_DOOR.x - FORE_DOOR.wide / 2, FORE_DOOR.x + FORE_DOOR.wide / 2, FORE_DOOR.tall, flat));
  endWall(kit, m.bays, aft, 1, doorWall(x0, x1, AFT_DOOR.x - AFT_DOOR.wide / 2, AFT_DOOR.x + AFT_DOOR.wide / 2, AFT_DOOR.tall, flat));
  // The sills across each doorway, under the leaf's slot.
  kit.add(new THREE.BoxGeometry(FORE_DOOR.wide, 0.01, WALL.fore[1] - WALL.fore[0]), m.frame, FORE_DOOR.x, 0.005, R.z1);
  kit.add(new THREE.BoxGeometry(AFT_DOOR.wide, 0.01, WALL.aft[0] - WALL.aft[1]), m.frame, AFT_DOOR.x, 0.005, R.z0);
}

// The well's rim, raised a little at floor level on three sides, and the rail on its three posts
// each side and across the front, open aft where the companionway comes up (18).
function wellRails(kit, m) {
  const len = PIT.fore - PIT.aft;
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.1, 0.04, len + 0.1), m.rim, side * (PIT.half + 0.05), 0.02, (PIT.aft + PIT.fore) / 2 + 0.05);
  kit.add(new THREE.BoxGeometry(2 * PIT.half + 0.2, 0.04, 0.1), m.rim, 0, 0.02, PIT.fore + 0.05);
  const posts = [];
  for (const side of [-1, 1]) for (const z of [PIT.aft + 0.06, (PIT.aft + PIT.fore) / 2, PIT.fore + 0.05]) posts.push([side * RAIL, z]);
  posts.push([0, PIT.fore + 0.05]);
  for (const [x, z] of posts) kit.add(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), m.wellRail, x, 0.54, z);
  for (const y of [0.55, 1.04]) {
    for (const side of [-1, 1]) kit.bar([side * RAIL, y, PIT.aft + 0.06], [side * RAIL, y, PIT.fore + 0.05], 0.05, 0.05, m.wellRail, 0.05);
    kit.bar([-RAIL, y, PIT.fore + 0.05], [RAIL, y, PIT.fore + 0.05], 0.05, 0.05, m.wellRail, 0.05);
  }
}

// The round airlock door in the starboard wall (17): a heavy ring standing proud of the wall with a
// flange behind it, the round tunnel back into the hull, the circular door at its end with a raised
// ring, a small round window ringed in rivets and its handle; and the keypad beside it, aft, whose
// red light is lit. The keypad is a control.
function airlock(zone, kit, m) {
  const { z, y, r, deep } = AIRLOCK;
  const x = R.x0;
  const face = (geometry, material, inset = 0, u = 0, v = 0) => kit.add(geometry, material, x - inset, y + v, z + u, Math.PI / 2);
  face(new THREE.TorusGeometry(r + 0.06, 0.13, 8, 36).scale(1, 1, 0.45), m.ring, -0.04);
  face(new THREE.RingGeometry(r, r + 0.2, 36, 1), m.ring, -0.005);
  const sleeve = new THREE.CylinderGeometry(r, r, deep, 36, 1, true).rotateZ(Math.PI / 2);
  kit.add(sleeve, m.sleeve, x - deep / 2, y, z);
  face(new THREE.CircleGeometry(r, 36), m.hatch, deep);
  face(new THREE.TorusGeometry(r * 0.66, 0.035, 4, 32), m.ring, deep - 0.02);
  // the window, high and forward on the door (17), and the rivets round it
  const [wu, wv] = [0.3, 0.32];
  face(new THREE.CircleGeometry(0.17, 18), m.portGlass, deep - 0.012, wu, wv);
  face(new THREE.TorusGeometry(0.19, 0.03, 6, 18), m.ring, deep - 0.02, wu, wv);
  for (let k = 0; k < 10; k += 1) {
    const a = (k * Math.PI) / 5;
    face(new THREE.SphereGeometry(0.014, 5, 3), m.steel, deep - 0.012, wu + 0.26 * Math.cos(a), wv + 0.26 * Math.sin(a));
  }
  // the handle: a bar on two standoffs, aft of the window
  const handle = new THREE.Group();
  handle.position.set(x - deep + 0.05, y, z - 0.45);
  zone.add(handle);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), m.steel);
  handle.add(grip);
  for (const v of [-0.18, 0.18]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 6).rotateZ(Math.PI / 2), m.steel);
    stand.position.set(-0.03, v, 0);
    handle.add(stand);
  }
  // the keypad
  const pad = sign(zone, 0.26, 0.74, airlockPad, { x: x + 0.025, y: PAD.y, z: PAD.z, ry: Math.PI / 2, ppm: 300 });
  pad.name = 'pe-airlock-keypad';
  kit.add(new THREE.BoxGeometry(0.03, 0.8, 0.32), m.ring, x + 0.008, PAD.y, PAD.z);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), basic('#FF3A2A'));
  lamp.position.set(x + 0.03, PAD.y + 0.74 * (0.5 - 0.14), PAD.z);
  lamp.rotation.y = Math.PI / 2;
  zone.add(lamp);
  const halo = glow(zone, '#FF3A2A', 0.3, x + 0.06, lamp.position.y, PAD.z, 0.5);
  return { handle, lamp, halo, until: -1 };
}

// A plain material that glows in its own colour, changeable apart from the shared lamps.
function basic(color) {
  return new THREE.MeshBasicMaterial({ color, fog: false });
}

// The fore door, into the hall (16): its slate-blue leaf with a teal kick plate and a round window
// rimmed in grey, which slides to port into the wall; built in the hatch room. Its frame, the hall's
// cream-yellow face of the wall and the keypad on it are built in the hall's zone.
function foreDoor(zone, hall, kit, m) {
  const { x, wide, tall } = FORE_DOOR;
  const leaf = new THREE.Group();
  leaf.position.set(x, 0, R.z1);
  zone.add(leaf);
  const add = (geometry, material, px, py, pz, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = ry;
    leaf.add(mesh);
  };
  add(new THREE.BoxGeometry(wide + 0.06, tall - 0.01, 0.05), m.slate, 0, tall / 2, 0);
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(wide, 0.26, 0.004), m.kick, 0, 0.14, side * 0.027);
    add(new THREE.CircleGeometry(0.2, 22), m.portGlass, 0.05, 1.62, side * 0.027, side > 0 ? 0 : Math.PI);
    add(new THREE.TorusGeometry(0.22, 0.03, 6, 22).scale(1, 1, 0.8), m.frame, 0.05, 1.62, side * 0.035);
  }
  // The hall's face of the wall, cream-yellow, from the hall's starboard wall to its port wall, its
  // top under the hull's roof; the door's frame; the keypad beside it (16).
  const { x0, x1, z0 } = LAYOUT.hall;
  const top = (u) => Math.min(HALL_TOP, roomRoof(u, z0));
  const wall = batch();
  endWall(wall, m.cream, WALL.fore[1], 1, doorWall(x0, x1 - 0.01, x - wide / 2, x + wide / 2, tall, top));
  const reveal = WALL.fore[1] - WALL.fore[0] + 0.03;
  for (const side of [-1, 1]) wall.add(new THREE.BoxGeometry(0.08, tall + 0.08, reveal), m.doorFrame, x + side * (wide / 2 + 0.04), (tall + 0.08) / 2, R.z1);
  wall.add(new THREE.BoxGeometry(wide + 0.16, 0.08, reveal), m.doorFrame, x, tall + 0.04, R.z1);
  wall.done(hall);
  sign(hall, 0.2, 0.28, doorPad, { x: x + wide / 2 + 0.3, y: 1.25, z: WALL.fore[1] + 0.006, ppm: 300 });
  sign(zone, 0.16, 0.22, doorPad, { x: x + wide / 2 + 0.25, y: 1.25, z: WALL.fore[0] - 0.006, ry: Math.PI, ppm: 300 });
  return { at: [x, 0, R.z1], block: DOOR_BLOCKS.hatch, leaf, home: x, travel: FORE_DOOR.travel, ajar: 0 };
}

// The aft door, into the passage (18): a grey-green leaf that slides to port into the wall, in a
// broad grey frame with rounded upper corners and the lit green strip across its head; the
// passage's face of the wall round it is built in the passage's zone.
function aftDoor(zone, passage, kit, m) {
  const { x, wide, tall } = AFT_DOOR;
  const leaf = new THREE.Group();
  leaf.position.set(x, 0, R.z0);
  zone.add(leaf);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.06, tall - 0.01, 0.05), m.passageLeaf);
  slab.position.set(0, tall / 2, 0);
  leaf.add(slab);
  for (const side of [-1, 1]) {
    for (const [v, tall2] of [[1.45, 0.9], [0.5, 0.7]]) {
      const inset = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.24, tall2, 0.004), m.leafInset);
      inset.position.set(0, v, side * 0.027);
      leaf.add(inset);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.08, 0.006), m.frame);
    band.position.set(0, 0.98, side * 0.028);
    leaf.add(band);
  }
  // the frame, on both faces of the wall, and the strip
  const deep = WALL.aft[0] - WALL.aft[1] + 0.06;
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.16, tall, deep), m.frame, x + side * (wide / 2 + 0.08), tall / 2, R.z0);
  kit.add(new THREE.BoxGeometry(wide + 0.32, ROOF - tall, deep), m.frame, x, (ROOF + tall) / 2, R.z0);
  sign(zone, wide * 0.7, 0.14, greenStrip, { x, y: (ROOF + tall) / 2, z: WALL.aft[0] + 0.035, ppm: 300 });
  // The passage's face of the wall, as wide as the passage.
  const half = LAYOUT.passage.half;
  const wall = batch();
  endWall(wall, m.bays, WALL.aft[1], -1, doorWall(-half, half, x - wide / 2, x + wide / 2, tall, () => ROOF));
  wall.done(passage);
  return { at: [x, 0, R.z0], block: DOOR_BLOCKS.passage, leaf, home: x, travel: AFT_DOOR.travel, ajar: 0 };
}

// What hangs on the hatch room's walls (18): two round vents high beside the aft door, the hoses
// in the port corner aft, a third vent high to starboard, the red bar gauge and a small lamp panel beside the aft door, and a
// hazard plate high in the port corner.
function hatchFittings(zone, kit, m) {
  const ventAt = [[1.15, 1.92, WALL.aft[0] + 0.006, 0], [1.15, 1.5, WALL.aft[0] + 0.006, 0], [R.x0 + 0.006, 1.92, -2.5, Math.PI / 2]];
  for (const [x, y, z, ry] of ventAt) {
    kit.add(new THREE.CircleGeometry(0.18, 20), m.vent, x, y, z, ry);
  }
  const hose = (points, radius, material) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    kit.add(new THREE.TubeGeometry(curve, 22, radius, 7, false), material);
  };
  hose([[2.05, ROOF + 0.02, -2.4], [2.14, 1.7, -2.3], [2.3, 1.0, -2.05], [2.36, 0.45, -1.7], [2.42, 0.25, -1.3]], 0.05, m.hoseRed);
  hose([[1.85, ROOF + 0.02, -2.6], [1.98, 1.4, -2.55], [2.2, 0.7, -2.45], [2.4, 0.35, -2.1]], 0.045, m.hosePurple);
  hose([[2.3, ROOF + 0.02, -1.4], [2.35, 1.5, -1.15], [2.42, 1.2, -0.7]], 0.015, m.cable);
  kit.add(new THREE.BoxGeometry(0.22, 0.1, 0.6), m.frame, 2.32, ROOF - 0.05, -2.3);
  sign(zone, 0.22, 0.9, barGauge, { x: AFT_DOOR.x - AFT_DOOR.wide / 2 - 0.45, y: 1.35, z: WALL.aft[0] + 0.006, ppm: 300 });
  kit.add(new THREE.BoxGeometry(0.18, 0.34, 0.04), m.frame, AFT_DOOR.x - AFT_DOOR.wide / 2 - 0.45, 0.6, WALL.aft[0] + 0.02);
  for (const v of [0.68, 0.53]) kit.add(new THREE.CircleGeometry(0.045, 12), lit('#FF9C3A'), AFT_DOOR.x - AFT_DOOR.wide / 2 - 0.45, v, WALL.aft[0] + 0.042);
  const stripes = new THREE.MeshBasicMaterial({ map: canvasTex(128, 192, hazard) });
  kit.add(new THREE.PlaneGeometry(0.34, 0.5), stripes, R.x1 - 0.006, 1.75, -0.7, -Math.PI / 2);
}

// The hatch room's light, over the port side, and the light off its walls.
function hatchLights(zone) {
  const light = new THREE.PointLight(HATCH_LAMP.color, HATCH_LAMP.power, HATCH_LAMP.reach, 1.4);
  light.position.set(...HATCH_LAMP.at);
  zone.add(light);
  zone.add(new THREE.HemisphereLight(HATCH_AIR.sky, HATCH_AIR.ground, HATCH_AIR.power));
}

///////////////
// Building
///////////////

function materials() {
  const wallMap = rivets(SOURCE.holdGrey, 32).clone();
  wallMap.needsUpdate = true;
  wallMap.wrapS = THREE.RepeatWrapping;
  wallMap.wrapT = THREE.RepeatWrapping;
  wallMap.repeat.set(1 / 1.2, 1 / 1.0);
  const hoseMap = (color) => {
    const map = tiled(corrugation, 32, 8, 1 / 40, 1);
    const m = celMap(map, 0.3);
    m.color.set(color);
    m.emissive.set(color).multiplyScalar(0.3);
    return m;
  };
  return {
    wall: celMap(wallMap, 0.3, THREE.DoubleSide),
    band: cel(TONE.band, { side: THREE.DoubleSide }),
    planks: celMap(tiled(planks, 256, 256, 1.6, 2.4), 0.3),
    seam: cel(TONE.seam),
    steel: cel('#8C9498'),
    deck: cel(TONE.deck, { side: THREE.DoubleSide }),
    rib: cel(TONE.rib),
    pipe: cel(TONE.pipe),
    shade: cel(TONE.shade),
    shadeBand: cel(TONE.shadeBand, { side: THREE.DoubleSide }),
    crate: celMap(canvasTex(256, 256, crateFace), 0.3),
    batten: cel(TONE.batten),
    tray: cel(TONE.tray, { side: THREE.DoubleSide }),
    trayRim: cel(TONE.trayRim),
    sand: cel(TONE.sand),
    pellet: cel('#14161A', { floor: 0.1 }),
    legs: cel(TONE.legs),
    tread: cel(TONE.tread),
    riser: cel(TONE.riser),
    stringer: cel(TONE.rib, { side: THREE.DoubleSide }),
    rail: cel(TONE.rail),
    well: cel('#6A7B74', { side: THREE.DoubleSide }),
    tiles: celMap(tiled(tiles, 128, 128, 0.6, 0.6), 0.3),
    ceiling: cel(TONE.ceiling),
    bays: celMap(tiled(hatchBay, 260, 450, 1.3, ROOF), 0.32),
    cream: celMap(tiled(creamBay, 220, 500, 1.1, 2.5), 0.32),
    frame: cel(TONE.frameGrey),
    doorFrame: cel('#3E4A52'),
    rim: cel(TONE.rim),
    wellRail: cel(TONE.wellRail),
    slate: cel(TONE.slate),
    kick: cel(TONE.kick),
    passageLeaf: cel(TONE.passageLeaf),
    leafInset: cel('#3E8888'),
    portGlass: celMap(canvasTex(128, 128, portGlass), 0.45),
    ring: cel(TONE.ring),
    hatch: cel(TONE.hatch),
    sleeve: cel(TONE.sleeve, { side: THREE.DoubleSide }),
    vent: celMap(canvasTex(128, 128, vent), 0.3),
    hoseRed: hoseMap(TONE.hoseRed),
    hosePurple: hoseMap(TONE.hosePurple),
    cable: cel('#1E2226'),
  };
}

export function build({ zones }) {
  const m = materials();
  const hold = zones.hold;
  const hatch = zones.hatch;

  const below = batch();
  holdLining(below, m);
  holdFloor(below, m);
  holdCeiling(below, m);
  for (const z of RIBS) rib(below, m, z);
  aftBulkhead(below, m);
  companionway(below, m);
  crates(below, m);
  litterTray(below, m);
  holdLamps(hold, below, m);
  below.done(hold);
  const carton = parcel(hold);

  const above = batch();
  hatchShell(above, m);
  wellRails(above, m);
  const lock = airlock(hatch, above, m);
  const fore = foreDoor(hatch, zones.corridor ?? hatch, above, m);
  const aft = aftDoor(hatch, zones.passage ?? hatch, above, m);
  hatchFittings(hatch, above, m);
  above.done(hatch);
  hatchLights(hatch);

  return { parcel: carton, doors: [fore, aft], airlock: lock, last: null };
}

export const controls = [
  {
    id: 'hold-package',
    part: 'pe-do-not-open',
    kind: 'box',
    label: 'Package: DO NOT OPEN',
    seconds: 1.6,
    // Each click opens it or folds it shut again.
    move: (p, own, state) => {
      if (!own?.parcel) return;
      own.parcel.open = state?.on ? p : 1 - p;
      unpack(own);
    },
  },
  {
    id: 'hatch-airlock',
    part: 'pe-airlock-keypad',
    kind: 'button',
    label: 'Airlock: sealed while the ship is aboard',
    seconds: 1.2,
    // The handle is tried and springs back; the red light flashes.
    move: (p, own) => {
      if (!own?.airlock) return;
      own.airlock.handle.rotation.x = 0.5 * Math.sin(Math.PI * between(p, 0, 0.7));
      own.airlock.flash = p < 1 ? p : 0;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// A door slides open while the owner comes up to it facing it on its floor, or stands in its
// doorway while it is open, and shuts otherwise; its block stops the feet until it is more than
// half open (bridge.js).
function slide(door, feet, dt) {
  let want = 0;
  if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
    const dx = door.at[0] - feet.x;
    const dz = door.at[2] - feet.z;
    const far = Math.hypot(dx, dz);
    const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
    const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
    want = (within && door.ajar > 0) || (far < 2.2 && toward > 0.3) ? 1 : 0;
  }
  door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
  door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
  const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
  door.leaf.position.x = door.home + k * door.travel;
}

export function idle(t, own, drive = {}) {
  if (!own?.parcel) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;

  // The doors open as the owner comes up to them.
  for (const door of own.doors) slide(door, drive.feet, dt);

  // The universe in the box turns.
  const carton = own.parcel;
  if (carton.universe.visible) {
    carton.disc.rotation.y = t * UNIVERSE.turn;
    carton.heart.material.opacity = 0.75 + 0.15 * Math.sin(t * 1.3);
  }

  // The airlock's red light glows steady, and flashes while its keypad is tried.
  const lock = own.airlock;
  const on = lock.flash ? Math.floor(t * 8) % 2 === 0 : true;
  lock.lamp.material.color.set(on ? '#FF3A2A' : '#5A120C');
  lock.halo.material.opacity = on ? 0.45 + 0.1 * Math.sin(t * 1.4) : 0.1;
}
