// The cargo hold, companionway, hatch room and starboard airlock.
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
// The hatch room (18) has a separate round service well to starboard of the guarded companionway,
// raised ceiling plates and teal equipment bays. A wide, lit portal leads aft. Fore, a slate-blue
// sliding leaf stands in the hall's ochre bulkhead (16). Both leaves open on approach. The
// starboard airlock (17) has its own flat riveted bulkhead and a slate leaf on a hinge inside
// the ribbed sleeve. Working its keypad tries the leaf but the pressure lock stays sealed.
//
// Static fittings are batched by material.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the hold and the hatch room, with the blocks of what stands in them; the
//                          companionway and the passage door (plan.js OWN.hold)
//   build({ zones })       builds into zones.hold and zones.hatch, and the faces of the hatch room's
//                          end walls into zones.corridor and zones.passage
//   controls               the DO NOT OPEN package, the airlock's keypad
//   idle(t, own, drive)    the two doors, the package's universe, the airlock's light
import { THREE, glow, sign, canvasTex, text, fitFont, std } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL, SOURCE, hash, lit, barMatrix, batch, cel, cushion, hazard, roundLeaf, tube } from './kit.js';
import { OWN, GROW, MAIN, HOLD_Y, LAYOUT, COMPANION, WELL, DOOR_BLOCKS, REFIT, within, roofAt } from './plan.js';

///////////////
// Measurements
///////////////

const H = HOLD_Y;                // the hold's floor
const TOP = LAYOUT.holdCeiling;  // the underside of the main deck
const FORE = LAYOUT.hold.fore;   // the forward bulkhead (stair.js)
const AFT = LAYOUT.hold.aft;     // the after bulkhead the companionway climbs through
const SKIN = 0.06;               // how far inside the hull the hold's lining stands
const BAND = 0.3;                // the purple band along the foot of the walls (37)
// The companionway opening starts above its fourth tread. Leaving a strip of deck forward
// of it gives a second way round the separate round well to the hall.
const PIT = { half: WELL.half[0], aft: COMPANION.head, fore: COMPANION.foot - 5.2 * COMPANION.run };
const STAIR_HOLE = { ...WELL, at: [0, (PIT.aft + PIT.fore) / 2], half: [PIT.half, (PIT.fore - PIT.aft) / 2] };
// The ribs along the hold, and how deep each knee stands off the lining at a share up the wall.
const RIBS = [0.9, 2.5, 4.1, 5.7];
const [WEB, KNEE] = REFIT.hold.ribWeb;
const knee = (f) => 0.16 + WEB * 1.4 * f + KNEE * f ** 3;
const LAMPS = [[1.56, 3.22], [-0.42, 5.45]];  // the dome lamps, [x, z]
const HOLD_LAMP = { color: '#FFF0D2', power: 2.5, reach: 7.5, drop: 0.47, r: 0.3 };
const HOLD_AIR = { sky: '#E4E8EE', ground: '#696573', power: 0.65 };
const BAY = LAYOUT.hold.bay;                    // the belly's bay door, outlined in the floor
const PARCEL = LAYOUT.hold.package;             // the DO NOT OPEN package
const CARTON = { w: 0.6, h: 0.5, flap: 2.05 };  // its width and height, and how far its flaps swing open
const UNIVERSE = { count: 400, r: 0.3, rise: 0.62, turn: 0.32 };
// The crates, [x, z, size] each with its foot on the floor, or on the crate under it ([x, z, size,
// on]); the litter tray, [x, z] and its size.
const CRATES = [[1.45, 0.1, 0.72], [1.42, 0.12, 0.52, 0.72], [1.92, 3.91, 0.73], [1.93, 3.93, 0.49, 0.73], [-1.82, 5.54, 0.63], [-1.61, 0.77, 0.55]];
const [trayLength, trayWidth] = REFIT.hold.tray;
const TRAY = { at: [-1.57, 3.36], w: trayWidth, d: trayLength, h: 0.19, legs: 0.09 };

// Each end wall is a slab between its hatch-side and corridor-side faces. The flat ceiling
// stays under the hull's crown at the after corners.
const R = LAYOUT.hatch;
const ROOF = 2.31;
const WALL = { fore: [R.z1 - 0.08, R.z1 + 0.08], aft: [R.z0 + 0.02, R.z0 - 0.08] };
const FORE_DOOR = { x: R.fore[0], wide: 1.0, tall: 2.1, travel: 1.06 };
const [passageWide, passageTall] = REFIT.hatch.portal.span;
const AFT_DOOR = { x: R.aft[0], wide: passageWide, tall: passageTall, travel: passageWide + 0.06 };
const AIRLOCK = { z: REFIT.hatch.sleeve.at[2], y: 1.04, r: REFIT.hatch.sleeve.radius, deep: REFIT.hatch.sleeve.depth };
const LOCK_REST = 0.46;
const PAD = { z: AIRLOCK.z - 1.37, y: 1.25 };
const ROUND_WELL = REFIT.hatch.well;
const WELL_HOLE = { kind: 'poly', points: round(ROUND_WELL.r, ...ROUND_WELL.at, 36) };
const WELL_GUARD = 0.11;
const OPEN = 0.5;
const HATCH_LAMP = { color: '#F2FFF4', power: 2.5, reach: 7.5, at: [0.9, ROOF - 0.14, -1.2] };
const HATCH_AIR = { sky: '#E6F2EC', ground: '#72817E', power: 0.65 };
const HALL_TOP = LAYOUT.ceiling;

// The frames' colours (36, 37 the hold; 16, 17, 18 the hatch room and its doors).
const TONE = {
  band: '#4A4566',                                  // the purple band along the hold's walls
  rib: '#6D6A86',                                   // the ribs, purple-grey
  deck: '#49464C',                                  // the deck's underside over the hold
  pipe: '#2F7F7A',                                  // the teal pipe along the walls' tops
  plank: '#7E9095',                                 // the planks, blue-grey (37)
  seam: '#576568',                                  // between them
  shade: '#5E8A8C',                                 // the dome lamps' teal shades (36)
  shadeBand: '#2F4A4C',                             // their banded rims
  batten: '#6E4C2A',                                // their battens
  tray: '#1F6FAE',                                  // the litter tray (37)
  trayRim: '#2F8BCB',
  sand: '#B08D5E',
  legs: '#3CB6B2',
  tread: '#8E959A',                                 // the companionway's treads
  riser: '#5A6266',
  rail: '#68797B',                                  // its handrails
  frameGrey: '#A9B4B2',                             // the hatch room's door frames (18)
  floorTile: '#396E61',                             // its green tiles
  grout: '#345752',
  ceiling: '#70847F',
  rim: '#7FA6B4',                                   // the well's rim (18)
  wellRail: '#555D5B',                              // muted companionway guard
  slate: '#4D6172',                                 // the fore door's leaf (16)
  kick: '#4FA0A0',                                  // its teal kick plate
  passageLeaf: '#4E6E69',                           // the aft door's leaf
  ring: '#4A5562',                                  // the airlock's ring (17)
  hatch: '#5A6672',                                 // its door
  sleeve: '#254D55',                                // the round tunnel behind the ring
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
    { at: [PARCEL[0], PARCEL[2]], r: 0.49, ...onHold },
    ...CRATES.filter(([, , , on]) => !on).map(([x, z, size]) => ({
      kind: 'rect', at: [x, z], half: [size / 2 + 0.08, size / 2 + 0.08], ...onHold,
    })),
    { kind: 'rect', at: TRAY.at, half: [TRAY.w / 2 + 0.07, TRAY.d / 2 + 0.07], ...onHold },
  ],
  hatch: [
    { at: ROUND_WELL.at, r: ROUND_WELL.r + WELL_GUARD, ...onDeck },
    { kind: 'rect', at: [R.x0 + 0.12, AIRLOCK.z], half: [0.07, AIRLOCK.r], ...onDeck },
    { kind: 'rect', at: [2.25, -1.9], half: [0.2, 0.6], ...onDeck },
  ],
};
// The plan's areas (OWN.hold), each with the blocks of what stands in it. The door blocks stay the
// plan's own objects, which idle opens and shuts.
export const AREAS = OWN.hold.areas.map((area) => ({
  ...area,
  shapes: area.id === 'hatch'
    ? area.shapes.map((shape) => shape.holes?.includes(WELL) ? { ...shape, holes: [STAIR_HOLE, WELL_HOLE] } : shape)
    : area.shapes,
  blocks: [...area.blocks, ...STANDING[area.id]],
}));
export const DOORWAYS = OWN.hold.doorways.map((door) => door.id === REFIT.hatch.portal.id ? REFIT.hatch.portal : door);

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
    pen.fillStyle = k % 2 ? '#7E8E92' : '#839396';
    pen.fillRect(k * bw, 0, bw, h);
    pen.fillStyle = TONE.seam;
    pen.fillRect(k * bw, 0, 1.5, h);
    pen.fillStyle = '#8B9B9F';
    pen.fillRect(k * bw + 2, 0, 1, h);
    const end = ((k * 0.37) % 1) * h;
    pen.fillStyle = TONE.seam;
    pen.fillRect(k * bw, end, bw, 1.5);
  }
}

// Grey cargo plating, with one row of fasteners either side of the wider vertical joints.
function holdPlate(pen, w, h) {
  pen.fillStyle = SOURCE.holdGrey;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#62676B';
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(0, 0, w, 2);
  pen.fillStyle = '#94989B';
  pen.fillRect(2, 2, w - 2, 1);
  for (const x of [9, w - 8]) {
    for (let y = 13; y < h; y += 28) {
      pen.fillStyle = '#555359';
      pen.beginPath();
      pen.arc(x, y, 2.8, 0, 2 * Math.PI);
      pen.fill();
      pen.fillStyle = '#A1A1A6';
      pen.fillRect(x - 1.5, y - 1.6, 1.5, 0.9);
    }
  }
}

// One wooden crate's face (36): pale planks across a darker frame, a brace corner to corner, every
// edge inked.
function crateFace(pen, w, h) {
  pen.fillStyle = '#9C7D53';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A3E22';
  pen.lineWidth = 2;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 6, 0);
    pen.lineTo((w * k) / 6, h);
    pen.stroke();
  }
  pen.strokeStyle = '#876941';
  for (let i = 0; i < 25; i += 1) {
    const x = w * hash(i * 1.7);
    const y = h * hash(i * 2.3);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + 3, y + 14, x + 1, y + 34);
    pen.stroke();
  }
  const e = w * 0.12;
  pen.fillStyle = '#806343';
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
  pen.fillStyle = '#809180';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#708377';
  pen.fillRect(0, 0, w, y(ROOF - 0.26));
  pen.fillStyle = '#65A9AD';
  pen.fillRect(m * 0.35, y(ROOF - 0.06), m * 0.6, y(ROOF - 0.2) - y(ROOF - 0.06));
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 3;
  pen.strokeRect(m * 0.35, y(ROOF - 0.06), m * 0.6, y(ROOF - 0.2) - y(ROOF - 0.06));
  const inset = (x0, top, x1, bottom) => {
    const r = m * 0.06;
    pen.fillStyle = '#3C6E73';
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
  pen.fillStyle = '#98864D';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#A5985F';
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
  pen.fillStyle = '#498173';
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
  pen.fillStyle = '#7E858F';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.ink;
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#2E3438';
  pen.beginPath();
  pen.arc(w / 2, h * 0.14, w * 0.26, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#555D65';
  for (const y of [0.28, 0.49]) pen.fillRect(0, h * y, w, 2);
  pen.fillStyle = '#343B44';
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 9; col += 1) pen.fillRect(w * (0.15 + col * 0.083), h * (0.32 + row * 0.019), w * 0.047, h * 0.013);
  }
  pen.fillStyle = '#1C2C66';
  pen.fillRect(w * 0.15, h * 0.54, w * 0.7, h * 0.4);
  for (let r = 0; r < 6; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = w * (0.19 + c * 0.215);
      const y = h * (0.555 + r * 0.062);
      pen.fillStyle = '#4D6290';
      pen.fillRect(x, y, w * 0.18, h * 0.051);
      pen.fillStyle = '#7786A9';
      pen.fillRect(x, y, w * 0.18, 1.4);
    }
  }
  for (const x of [0.1, 0.9]) for (const y of [0.04, 0.25, 0.96]) {
    pen.fillStyle = '#3C414B';
    pen.beginPath();
    pen.arc(w * x, h * y, w * 0.019, 0, Math.PI * 2);
    pen.fill();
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
  pen.strokeStyle = '#47739B';
  pen.lineWidth = w * 0.07;
  for (const off of [-0.12, 0.06]) {
    pen.beginPath();
    pen.moveTo(w * (0.25 + off), h * 0.7);
    pen.lineTo(w * (0.6 + off), h * 0.28);
    pen.stroke();
  }
}

function tealGlass(pen, w, h) {
  const glass = pen.createLinearGradient(0, 0, w, h);
  glass.addColorStop(0, '#326F73');
  glass.addColorStop(0.5, '#285D62');
  glass.addColorStop(1, '#163C43');
  pen.fillStyle = glass;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#79C2BC26';
  for (const x of [0.28, 0.49]) {
    pen.beginPath();
    pen.moveTo(w * (x - 0.2), h);
    pen.lineTo(w * x, h);
    pen.lineTo(w * (x + 0.49), 0);
    pen.lineTo(w * (x + 0.29), 0);
    pen.closePath();
    pen.fill();
  }
}

// The airlock sits in broad sage panels, with a blue gasket through the break on each side.
function lockBulkhead(pen, w, h) {
  pen.fillStyle = '#626F68';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#566861';
  pen.fillRect(0, h * 0.73, w, h * 0.07);
  pen.fillStyle = '#2D4952';
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = '#829891';
  pen.fillRect(3, 0, 2, h);
  for (const y of [0.12, 0.33, 0.63, 0.92]) {
    pen.fillStyle = '#424A4D';
    pen.beginPath();
    pen.arc(12, h * y, 3, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#919995';
    pen.fillRect(10.5, h * y - 1.5, 2, 1);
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

// A flat outline of [u, v] points, with holes, cut from stock `d` thick, its edges rolled over by `ease`
// inside its size. It is centred on its own plane.
function slab(outline, d, ease, rolls = 2, holes = []) {
  const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  const depth = d - 2 * ease;
  return smoothed(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: rolls }).translate(0, 0, -depth / 2), 0.9);
}

// A moulded panel w by h standing `rise` proud of the wall behind it (z 0), its corners turned to `r` and
// its front edge rolled over by `roll`. It has no back; its uv is in metres from its middle.
function pillow(w, h, rise, r, roll, turns = 3) {
  const rows = [[0, 0], [0, rise - roll], [roll * 0.29, rise - roll * 0.29], [roll, rise]].map(([inset, z]) =>
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) => Array.from({ length: turns + 1 }, (_, k) => {
      const a = (corner + k / turns) * Math.PI / 2;
      const c = Math.max(r - inset, 0.0005);
      return [sx * (w / 2 - inset - c) + c * Math.cos(a), sy * (h / 2 - inset - c) + c * Math.sin(a), z];
    })));
  const front = rows.at(-1);
  const points = front.slice(2).flatMap((p, k) => [front[0], front[k + 1], p]);
  for (let j = 1; j < rows.length; j += 1) {
    rows[j].forEach((p, k) => {
      const next = (k + 1) % front.length;
      points.push(rows[j - 1][k], rows[j - 1][next], rows[j][next], rows[j - 1][k], rows[j][next], p);
    });
  }
  return smoothed(new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y]), 2)), 0.9);
}

// A rail or a rung from a to b with a full round to its edges and ends, longer by `grow`.
function rail(kit, a, b, w, h, material, grow = 0) {
  const where = barMatrix(a, b, grow);
  const long = new THREE.Vector3().setFromMatrixColumn(where, 2).length();
  kit.put(roundedBox(w, h, long, Math.min(w, h) * 0.46, w > 0.04 ? 2 : 1), material, where.scale(new THREE.Vector3(1, 1, 1 / long)));
}

// A rounded box whose six faces each show the whole of a drawing, as a plain box's do.
function drawnBox(w, h, d, r) {
  const steps = 2;
  const box = roundedBox(w, h, d, r, steps);
  const at = box.attributes.position;
  const each = 6 * (2 * steps + 1) ** 2;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    const face = Math.floor(i / each);
    const side = face % 2 ? 1 : -1;
    const [x, y, z] = [at.getX(i) / w, at.getY(i) / h, at.getZ(i) / d];
    uv.set([[0.5 - side * z, 0.5 + y], [0.5 + x, 0.5 - side * z], [0.5 + side * x, 0.5 + y]][face >> 1], i * 2);
  }
  return box.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// A turned part facing +z, from its profile of [radius, z] points: up its outside and in over its front.
const turned = (profile, segments) => lathe(profile, segments).rotateX(Math.PI / 2);

// A round outline of radius r about u, v.
function round(r, u, v, steps = 24) {
  return Array.from({ length: steps }, (_, k) => [u + r * Math.cos((2 * Math.PI * k) / steps), v + r * Math.sin((2 * Math.PI * k) / steps)]);
}

// The outline of a wall from x0 to x1 with a doorway cut up from the floor between d0 and d1, `tall`
// high, its top along `top(x)`.
function doorWall(x0, x1, d0, d1, tall, top, steps = 12, corner = 0) {
  const head = Array.from({ length: steps + 1 }, (_, k) => x1 + ((x0 - x1) * k) / steps).map((x) => [x, top(x)]);
  const lintel = corner ? [[d0, tall - corner], [d0 + corner, tall], [d1 - corner, tall], [d1, tall - corner]] : [[d0, tall], [d1, tall]];
  return [[x0, 0], [d0, 0], ...lintel, [d1, 0], [x1, 0], ...head];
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
    const ring = new THREE.TorusGeometry(0.06, 0.012, 8, 24).rotateX(Math.PI / 2);
    kit.add(ring, m.steel, bx + side * hx * 0.45, H + 0.008, bz);
  }
}

// The deck's underside over the hold, notched for the companionway rather than spanning its head.
// and the teal pipe along the top of each wall.
function holdCeiling(kit, m) {
  const steps = 6;
  const edge = Array.from({ length: steps + 1 }, (_, k) => AFT + ((FORE - AFT) * k) / steps);
  const outline = [
    ...edge.map((z) => [wallX(z, TOP) + 0.03, z]),
    ...edge.slice().reverse().map((z) => [-wallX(z, TOP) - 0.03, z]),
    [-PIT.half, AFT], [-PIT.half, PIT.fore], [PIT.half, PIT.fore], [PIT.half, AFT],
  ];
  kit.add(plate(outline), m.deck, 0, TOP, 0, 0, Math.PI / 2);
  for (const z of RIBS) {
    const reach = wallX(z, TOP - 0.1) - knee(1) + 0.02;
    kit.add(roundedBox(2 * reach, 0.16, 0.19, 0.035, 2), m.rib, 0, TOP - 0.08, z);
  }
  const y = TOP - 0.13;
  const x = Math.min(...[AFT, 2, 4, FORE].map((z) => wallX(z, y))) - 0.16;
  for (const side of [-1, 1]) {
    const pipe = new THREE.CylinderGeometry(0.05, 0.05, FORE - AFT - 0.04, 8).rotateX(Math.PI / 2);
    kit.add(pipe, m.pipe, side * x, y, (FORE + AFT) / 2);
  }
}

// A rib each side at z: a purple-grey knee standing off the lining, shallow at the floor and deep
// under the deck beam, cut with three round lightening holes, larger as it deepens (36). Its edges
// are rolled, a turned lip stands round each hole and a rounded flange runs down its inner edge.
function rib(kit, m, z) {
  const n = 12;
  const ys = Array.from({ length: n + 1 }, (_, k) => H + ((TOP - H) * k) / n);
  const share = (y) => (y - H) / (TOP - H);
  for (const side of [-1, 1]) {
    const outer = ys.map((y) => [side * wallX(z, y, SKIN - 0.035), y]);
    const inner = ys.slice().reverse().map((y) => [side * (wallX(z, y) - knee(share(y))), y]);
    const holes = [];
    for (const [f, r] of [[0.35, 0.105], [0.60, 0.16], [0.83, 0.22]]) {
      const y = H + (TOP - H) * f;
      const at = side * (wallX(z, y) - knee(f) * 0.52);
      holes.push(round(r, at, y, 24));
      for (const turn of [0, Math.PI]) {
        kit.add(turned([[r + 0.022, 0.098], [r + 0.014, 0.108], [r + 0.003, 0.107], [r - 0.003, 0.09]], 20), m.ribEdge, at, y, z, turn);
      }
    }
    kit.add(slab([...outer, ...inner], 0.2, 0.014, 1, holes), m.rib, 0, 0, z);
    const flange = [...inner, ...inner.slice().reverse().map(([x, y]) => [x - side * 0.043, y])];
    kit.add(slab(flange, 0.23, 0.016), m.ribEdge, 0, 0, z);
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
    if (k < risers) kit.add(roundedBox(2 * half + 0.04, 0.04, run + 0.02, 0.016), m.tread, 0, y - 0.02, z - run / 2 + 0.01);
    kit.add(new THREE.BoxGeometry(2 * half + 0.04, tall, 0.02), m.riser, 0, y - rise + tall / 2, z + 0.01);
    if (k < risers) kit.add(new THREE.BoxGeometry(2 * half + 0.02, 0.014, 0.035), m.riser, 0, y + 0.003, z - 0.02);
  }
  // The stringers: closed planks either side that the treads' ends run into, from the floor up, then a
  // strip along the treads to the deck.
  const below = (z) => stepAt(z) - 0.45;
  const plateAt = half + 0.026;
  const stringer = [[foot + 0.06, H], [foot + 0.06, H + 0.24], [head - 0.02, 0.02], [head - 0.02, -0.35], [AFT, below(AFT) - 0.05], [AFT, H]];
  for (const side of [-1, 1]) kit.add(slab(stringer.map(([z, y]) => [-z, y]), 0.04, 0.012), m.stringer, side * plateAt, 0, 0, Math.PI / 2);
  // The handrail: three posts and the rail over them, each side.
  for (const side of [-1, 1]) {
    const x = side * (half + 0.01);
    const posts = [1.05, -0.8, head + 0.25];
    for (const z of posts) kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), m.rail, x, stepAt(z) + 0.45, z);
    rail(kit, [x, stepAt(posts[0]) + 0.92, posts[0] + 0.15], [x, stepAt(posts[2]) + 0.92, posts[2]], 0.045, 0.045, m.rail, 0.04);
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

// The wooden crates, their corners rounded, each face its planks and brace, with a batten round the
// foot and the head.
function crates(kit, m) {
  for (const [x, z, size, on = 0] of CRATES) {
    kit.add(drawnBox(size, size, size, 0.03), m.crate, x, H + on + size / 2, z);
    for (const y of [0.06, size - 0.06]) kit.add(roundedBox(size + 0.024, 0.07, size + 0.024, 0.024), m.batten, x, H + on + y, z);
    if (!on) floorShade(kit, x, z, size * 1.32, size * 1.32, m.contact);
  }
}

function floorShade(kit, x, z, w, d, material) {
  kit.add(new THREE.PlaneGeometry(w, d), material, x, H + 0.002, z, 0, -Math.PI / 2);
}

function contactShade(pen, w, h) {
  const shade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  shade.addColorStop(0, 'rgba(19,24,27,0.9)');
  shade.addColorStop(0.53, 'rgba(19,24,27,0.53)');
  shade.addColorStop(1, 'rgba(19,24,27,0)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// A stack of rounded rectangular profiles, from the tray's foot up over the lip and back down
// into the sand, each corner a smooth turn.
function trayShell(profiles) {
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const steps = 9;
  const stride = corners.length * steps;
  const vertices = [];
  const indices = [];
  for (const [w, d, y, r] of profiles) {
    corners.forEach(([sx, sz], corner) => {
      for (let k = 0; k < steps; k += 1) {
        const a = (corner + k / (steps - 1)) * Math.PI / 2;
        vertices.push(sx * (w / 2 - r) + r * Math.cos(a), y, sz * (d / 2 - r) + r * Math.sin(a));
      }
    });
  }
  for (let row = 1; row < profiles.length; row += 1) {
    for (let k = 0; k < stride; k += 1) {
      const a = (row - 1) * stride + k;
      const b = (row - 1) * stride + (k + 1) % stride;
      indices.push(a, a + stride, b, b, a + stride, b + stride);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function grit(pen, w, h) {
  pen.fillStyle = TONE.sand;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 230; i += 1) {
    pen.fillStyle = i % 3 ? '#A48B65' : '#C5AC82';
    pen.fillRect(w * hash(i + 1), h * hash(i * 1.4 + 12), 1.5, 1);
  }
}

// The pet's litter tray (37): a blue tub with sloping sides and a rolled rim on four teal knob
// legs, full of sand, a small black pellet in it.
function litterTray(kit, m) {
  const [x, z] = TRAY.at;
  const { w, d, h, legs } = TRAY;
  const base = H + legs;
  floorShade(kit, x, z + 0.013, w * 1.6, d * 1.38, m.contact);
  kit.add(trayShell([[w * 0.8, d * 0.75, 0, 0.075], [w * 0.88, d * 0.85, 0.035, 0.075], [w - 0.02, d - 0.02, h - 0.025, 0.07]]), m.tray, x, base, z);
  kit.add(trayShell([[w - 0.02, d - 0.02, h - 0.025, 0.07], [w - 0.002, d - 0.002, h - 0.016, 0.075], [w, d, h - 0.007, 0.075], [w - 0.006, d - 0.006, h + 0.003, 0.073], [w - 0.018, d - 0.018, h + 0.008, 0.069], [w - 0.042, d - 0.042, h + 0.009, 0.057], [w - 0.057, d - 0.057, h + 0.004, 0.05]]), m.trayRim, x, base, z);
  kit.add(trayShell([[w - 0.057, d - 0.057, h + 0.004, 0.05], [w - 0.13, d - 0.13, 0.06, 0.04]]), m.tray, x, base, z);
  const bed = new THREE.Shape();
  const a = (w - 0.105) / 2;
  const b = (d - 0.105) / 2;
  const radius = 0.045;
  bed.moveTo(-a + radius, -b);
  bed.lineTo(a - radius, -b);
  bed.quadraticCurveTo(a, -b, a, -b + radius);
  bed.lineTo(a, b - radius);
  bed.quadraticCurveTo(a, b, a - radius, b);
  bed.lineTo(-a + radius, b);
  bed.quadraticCurveTo(-a, b, -a, b - radius);
  bed.lineTo(-a, -b + radius);
  bed.quadraticCurveTo(-a, -b, -a + radius, -b);
  const grain = new THREE.ShapeGeometry(bed, 4);
  const uv = grain.attributes.uv;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, 0.5 + uv.getX(k) / (2 * a), 0.5 + uv.getY(k) / (2 * b));
  kit.add(grain, m.sand, x, base + 0.105, z, 0, -Math.PI / 2);
  kit.add(new THREE.SphereGeometry(0.03, 18, 12), m.pellet, x + 0.06, base + 0.122, z - 0.04);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.14);
      const pz = z + sz * (d / 2 - 0.1);
      kit.add(new THREE.CylinderGeometry(0.034, 0.025, legs, 8), m.legs, px, H + legs / 2, pz);
      kit.add(new THREE.CylinderGeometry(0.039, 0.03, 0.02, 8), m.tray, px, H + 0.035, pz);
      kit.add(new THREE.SphereGeometry(0.03, 14, 8).scale(1, 0.65, 1), m.trayRim, px, H + 0.02, pz);
    }
  }
}

// The two dome lamps (36), each on a stalk from the deck: the teal shade, the lit bowl swelling out
// under it, a dark band rolled round its rim with rivets, a knob on its crown; and their lights.
function holdLamps(zone, kit, m) {
  const { drop, r } = HOLD_LAMP;
  for (const [x, z] of LAMPS) {
    const y = TOP - drop;
    kit.add(new THREE.CylinderGeometry(0.025, 0.025, drop, 6), m.steel, x, TOP - drop / 2, z);
    const lip = -r * 0.2;
    const arc = (steps, at) => Array.from({ length: steps + 1 }, (_, k) => at((k / steps) * (Math.PI / 2)));
    kit.add(lathe(arc(10, (a) => [r * Math.cos(a), lip + r * Math.sin(a)]), 36), m.shade, x, y, z);
    kit.add(lathe(arc(5, (a) => [r * 0.8 * Math.sin(a), lip - 0.008 - 0.045 * Math.cos(a)]), 36), lit('#FFF4D8'), x, y, z);
    kit.add(lathe([[r * 0.785, lip - 0.01], [r * 0.82, lip - 0.018], [r + 0.004, lip - 0.016], [r + 0.017, lip - 0.007], [r + 0.021, lip + 0.006], [r + 0.019, lip + 0.056], [r + 0.012, lip + 0.067], [r - 0.006, lip + 0.07]], 36), m.shadeBand, x, y, z);
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4;
      kit.add(new THREE.SphereGeometry(0.014, 10, 6), m.steel, x + Math.cos(a) * (r + 0.02), y - r * 0.2 + 0.035, z + Math.sin(a) * (r + 0.02));
    }
    kit.add(new THREE.SphereGeometry(0.05, 18, 10), m.shadeBand, x, y + r * 0.8, z);
    const light = new THREE.PointLight(HOLD_LAMP.color, HOLD_LAMP.power, HOLD_LAMP.reach, 1.4);
    light.position.set(x, y - r * 0.5, z);
    zone.add(light);
  }
  zone.add(new THREE.HemisphereLight(HOLD_AIR.sky, HOLD_AIR.ground, HOLD_AIR.power));
}

// The four walls of a square carton `w` across, its upright corners turned, from a profile of
// [in from its side, height] points; each side shows the whole of a drawing.
function cartonWall(w, h, profile) {
  const steps = 4;
  const turn = 0.026;
  const position = [];
  const uv = [];
  const index = [];
  const across = [-1, 1].flatMap((end) => Array.from({ length: steps + 1 }, (_, k) => [end, (Math.PI / 4) * (end < 0 ? k / steps - 1 : k / steps)]));
  for (let side = 0; side < 4; side += 1) {
    const [cos, sin] = [Math.cos(side * Math.PI / 2), Math.sin(side * Math.PI / 2)];
    for (const [inset, y] of profile) {
      for (const [end, a] of across) {
        const x = end * (w / 2 - turn) + (turn - inset) * Math.sin(a);
        const z = w / 2 - turn + (turn - inset) * Math.cos(a);
        position.push(x * cos + z * sin, y, z * cos - x * sin);
        uv.push(0.5 + x / w, y / h);
      }
    }
    const n = across.length;
    const from = side * n * profile.length;
    for (let j = 1; j < profile.length; j += 1) {
      for (let i = 1; i < n; i += 1) {
        const a = from + (j - 1) * n + i - 1;
        index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return smoothed(geometry, 1.0);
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
  // The label on each side, running round the box's rounded corners and over its rim to the darker
  // card inside.
  group.add(new THREE.Mesh(cartonWall(w + wall, h, [[0, 0], [0, h - 0.005], [0.003, h - 0.001], [wall - 0.003, h - 0.001], [wall, h - 0.005]]), label));
  group.add(new THREE.Mesh(cartonWall(w + wall, h, [[wall, h - 0.005], [wall, 0]]), inside));
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, wall, w), inside);
  bottom.position.set(0, wall / 2, 0);
  group.add(bottom);
  // The flaps: the outer pair hinged along the edges at +-x meet in the middle; the inner pair,
  // hinged at +-z, lie under them.
  const flaps = [];
  const tape = cel('#C9A271');
  for (const side of [-1, 1]) {
    const outer = new THREE.Group();
    outer.position.set(side * (w / 2), h + 0.006, 0);
    group.add(outer);
    const lid = new THREE.Mesh(cushion(w / 2 - 0.004, w - 0.004, 0.008, 0.02).rotateX(-Math.PI / 2), card);
    lid.position.set(-side * (w / 4), 0, 0);
    outer.add(lid);
    const seam = new THREE.Mesh(roundedBox(0.037, 0.004, w - 0.044, 0.0019), tape);
    seam.position.set(-side * (w / 2 - 0.022), 0.005, 0);
    outer.add(seam);
    flaps.push({ hinge: outer, axis: 'z', sign: -side, outer: true });
    const inner = new THREE.Group();
    inner.position.set(0, h - 0.003, side * (w / 2));
    group.add(inner);
    const under = new THREE.Mesh(cushion(w - 0.03, w / 2 - 0.04, 0.008, 0.02).rotateX(-Math.PI / 2), inside);
    under.position.set(0, 0, -side * (w / 4 - 0.02));
    inner.add(under);
    flaps.push({ hinge: inner, axis: 'x', sign: side, outer: false });
  }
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
  kit.add(plate(room, [well, WELL_HOLE.points.map(([x, z]) => [x, -z])]), m.tiles, 0, 0, 0, 0, -Math.PI / 2);
  kit.add(plate(room.map(([x, z]) => [x, -z])), m.ceiling, 0, ROOF, 0, 0, Math.PI / 2);
  hatchCeiling(kit, m);
  const box = [[aft, 0], [fore, 0], [fore, ROOF], [aft, ROOF]];
  sideWall(kit, m.bays, 1, x1, box);
  sideWall(kit, m.lockWall, -1, -x0, box, [round(AIRLOCK.r, AIRLOCK.z, AIRLOCK.y, 36)]);
  const flat = () => ROOF;
  endWall(kit, m.bays, fore, -1, doorWall(x0, x1, FORE_DOOR.x - FORE_DOOR.wide / 2, FORE_DOOR.x + FORE_DOOR.wide / 2, FORE_DOOR.tall, flat));
  endWall(kit, m.bays, aft, 1, doorWall(x0, x1, -AFT_DOOR.wide / 2, AFT_DOOR.wide / 2, AFT_DOOR.tall, flat, 1, 0.13));
  bayPanels([aft, fore], [], 0, (panel, u, v) => kit.add(panel, m.bays, x1, v, u, -Math.PI / 2));
  bayPanels([x0, x1], [-1, 1].map((side) => -FORE_DOOR.x + side * (FORE_DOOR.wide / 2 + 0.055)), FORE_DOOR.tall, (panel, u, v) => kit.add(panel, m.bays, -u, v, fore, Math.PI));
  bayPanels([x0, x1], [-1, 1].map((side) => side * (AFT_DOOR.wide / 2 + 0.03)), AFT_DOOR.tall, (panel, u, v) => kit.add(panel, m.bays, u, v, aft));
  // The sills across each doorway, under the leaf's slot.
  kit.add(new THREE.BoxGeometry(FORE_DOOR.wide, 0.01, WALL.fore[1] - WALL.fore[0]), m.frame, FORE_DOOR.x, 0.005, R.z1);
  kit.add(new THREE.BoxGeometry(AFT_DOOR.wide, 0.01, WALL.aft[0] - WALL.aft[1]), m.frame, AFT_DOOR.x, 0.005, R.z0);
}

// The insets and the lit slots drawn on one of the hatch room's walls (hatchBay), from u0 to u1 along
// it, stood a little proud of it as rounded panels that carry the same drawing. A panel cut short by
// a corner runs on into it; one cut short by a door, `gap` from side to side and `tall`, ends behind
// its frame.
function bayPanels([u0, u1], gap, tall, lay) {
  const bay = 1.3;
  for (let k = Math.floor(u0 / bay); k * bay < u1; k += 1) {
    for (const [a, b, low, high, r] of [[0.12, 1.18, 0.82, ROOF - 0.38, 0.06], [0.12, 1.18, 0.24, 0.7, 0.06], [0.35, 0.95, ROOF - 0.2, ROOF - 0.06, 0.02]]) {
      const ends = [Math.max(u0 - 0.02, k * bay + a), Math.min(u1 + 0.02, k * bay + b)];
      const door = low < tall && ends[0] < gap[1] && ends[1] > gap[0];
      for (const [from, to] of door ? [[ends[0], gap[0]], [gap[1], ends[1]]] : [ends]) {
        if (to - from < 0.1) continue;
        const [u, v] = [(from + to) / 2, (low + high) / 2];
        const panel = pillow(to - from, high - low, 0.017, r, 0.014);
        const { uv } = panel.attributes;
        for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u + uv.getX(i), v + uv.getY(i));
        lay(panel, u, v);
      }
    }
  }
}

function hatchCeiling(kit, m) {
  const y = ROOF - 0.03;
  for (const x of [-1.65, -0.55, 0.55, 1.65]) {
    for (const z of [-2.24, -0.96, 0.22]) {
      kit.add(roundedBox(1.045, 0.028, 1.18, 0.013), m.ceilingPanel, x, y, z);
      kit.add(new THREE.BoxGeometry(0.95, 0.015, 1.08), m.ceiling, x, y - 0.018, z);
    }
  }
  for (const x of [-1.12, 1.12]) {
    for (const z of [-1.66, -0.38]) {
      kit.add(roundedBox(0.81, 0.045, 0.16, 0.02), m.frame, x, y - 0.03, z);
      tube(kit, [x, y - 0.057, z], 0.7, '#D6EFD0', m.doorFrame);
    }
  }
  kit.add(roundedBox(0.56, 0.045, 0.3, 0.02), m.doorFrame, 1.55, y - 0.03, -2.29);
  for (let k = 0; k < 7; k += 1) {
    kit.add(new THREE.BoxGeometry(0.03, 0.02, 0.25), m.frame, 1.34 + k * 0.07, y - 0.055, -2.29);
  }
}

// The well's rim, raised a little at floor level on three sides, and the rail on its three posts
// each side and across the front, open aft where the companionway comes up (18).
function wellRails(kit, m) {
  const len = PIT.fore - PIT.aft;
  const across = PIT.half + 0.048;
  const end = PIT.fore + 0.028;
  for (const side of [-1, 1]) kit.add(roundedBox(0.095, 0.04, len + 0.095, 0.017), m.frame, side * across, 0.02, (PIT.aft + PIT.fore) / 2 + 0.048);
  kit.add(roundedBox(2 * PIT.half + 0.19, 0.04, 0.095, 0.017), m.frame, 0, 0.02, PIT.fore + 0.048);
  const posts = [];
  for (const side of [-1, 1]) for (const z of [PIT.aft + 0.06, (PIT.aft + PIT.fore) / 2, end]) posts.push([side * across, z]);
  posts.push([0, end]);
  for (const [x, z] of posts) {
    kit.add(new THREE.CylinderGeometry(0.023, 0.023, 0.88, 6), m.wellRail, x, 0.48, z);
  }
  for (const y of [0.48, 0.92]) {
    const mat = y > 0.6 ? m.rail : m.wellRail;
    for (const side of [-1, 1]) rail(kit, [side * across, y, PIT.aft + 0.06], [side * across, y, end], 0.036, 0.036, mat, 0.036);
    rail(kit, [-across, y, end], [across, y, end], 0.036, 0.036, mat, 0.036);
  }
}

function lathe(profile, segments = 28) {
  return new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), segments);
}

// The service well is independent of the walkable companionway. Its blue lip and ladder open
// onto a short closed throat. The floor plan guards the whole rim.
function serviceWell(kit, m) {
  const { at: [x, z], r } = ROUND_WELL;
  kit.add(lathe([[r + 0.062, -0.01], [r + 0.062, 0.038], [r + 0.055, 0.054], [r + 0.038, 0.064], [r, 0.067], [r - 0.036, 0.064], [r - 0.053, 0.054], [r - 0.06, 0.034]], 44), m.rim, x, 0, z);
  kit.add(lathe([[r - 0.07, 0.04], [r - 0.06, -0.11], [r - 0.06, -0.52], [r - 0.09, -0.62]], 44), m.well, x, 0, z);
  kit.add(new THREE.CircleGeometry(r - 0.085, 44), m.deck, x, -0.62, z, 0, -Math.PI / 2);
  for (const y of [-0.18, -0.36]) kit.add(new THREE.RingGeometry(r - 0.095, r - 0.06, 44), m.ribEdge, x, y, z, 0, -Math.PI / 2);
  for (const side of [-1, 1]) {
    const px = x + side * 0.19;
    pipe(kit, [[px, -0.58, z - 0.40], [px, 0.12, z - 0.4], [px, 0.31, z - 0.43], [px, 0.39, z - 0.52], [px, 0.30, z - 0.58]], 0.027, m.hoseTrim, 16, 9);
  }
  for (const y of [-0.19, -0.39, -0.56]) rail(kit, [x - 0.19, y, z - 0.4], [x + 0.19, y, z - 0.4], 0.035, 0.035, m.rail);
}

function pipe(kit, points, radius, material, steps = 24, radial = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  kit.add(new THREE.TubeGeometry(curve, steps, radius, radial, false), material);
}

// The round opening has a stepped collar, tapered ribs and a solid pressure bulkhead behind the
// hinged inboard leaf. The leaf moves into the sleeve, away from the walkable deck.
function airlock(zone, kit, m) {
  const { z, y, r, deep } = AIRLOCK;
  const x = R.x0;
  const sleeve = (profile, material, segments = 56) => {
    kit.add(lathe(profile, segments).rotateZ(-Math.PI / 2), material, x, y, z);
  };
  sleeve([[r + 0.116, -0.026], [r + 0.115, 0.035], [r + 0.107, 0.062], [r + 0.09, 0.082], [r + 0.066, 0.092], [r - 0.01, 0.092], [r - 0.03, 0.084], [r - 0.043, 0.069], [r - 0.047, 0.052]], m.lockFrame);
  sleeve([[r - 0.047, 0.052], [r - 0.013, -0.17], [r - 0.012, -deep]], m.sleeve);
  for (const at of [-0.19, -0.34, -0.49, -0.64]) {
    sleeve([[r - 0.011, at + 0.02], [r - 0.049, at], [r - 0.011, at - 0.02]], m.sleeveRib, 36);
  }
  kit.add(new THREE.CircleGeometry(r - 0.006, 56), m.sleeveEnd, x - deep, y, z, Math.PI / 2);
  for (const v of [-0.53, 0.06, 0.61]) {
    const wide = 1.85 * Math.sqrt(1 - v ** 2);
    kit.add(new THREE.BoxGeometry(0.022, 0.045, wide), m.sleeveRib, x - deep + 0.012, y + v, z);
  }

  const hinge = new THREE.Group();
  hinge.name = 'pe-airlock-hinge';
  hinge.position.set(x + 0.105, y, z + r * 0.87);
  hinge.rotation.y = Math.PI / 2 + LOCK_REST;
  zone.add(hinge);
  const leaf = batch();
  const centre = r * 0.87;
  leaf.add(smoothed(turned([[0, -0.0455], [0.9, -0.0455], [0.915, -0.039], [0.922, -0.024], [0.918, 0.018], [0.905, 0.0295], [0, 0.0295]], 56)), m.hatch, centre, 0, 0);
  leaf.add(turned([[0.919, 0.008], [0.914, 0.028], [0.898, 0.038], [0.878, 0.037], [0.865, 0.028]], 56), m.hatchEdge, centre, 0, 0);
  leaf.add(turned([[0.868, 0.03], [0.86, 0.038], [0.852, 0.028]], 56), m.hatchLip, centre, 0, 0);

  const [u, v] = [centre - 0.17, 0.34];
  leaf.add(turned([[0.311, 0.022], [0.309, 0.041], [0.301, 0.056], [0.288, 0.065], [0.27, 0.0645]], 40), m.hatchLip, u, v, 0);
  leaf.add(turned([[0.272, 0.064], [0.264, 0.0675], [0.199, 0.0675]], 40), m.ring, u, v, 0);
  leaf.add(new THREE.TorusGeometry(0.195, 0.019, 6, 36), m.sleeveEnd, u, v, 0.066);
  leaf.add(new THREE.CircleGeometry(0.191, 40), m.tealGlass, u, v, 0.067);
  for (const [a, b] of round(0.24, u, v, 12)) {
    leaf.add(new THREE.SphereGeometry(0.015, 8, 4).scale(1, 1, 0.6), m.steel, a, b, 0.068);
  }
  for (const v of [-0.44, 0.44]) {
    leaf.add(new THREE.BoxGeometry(0.21, 0.12, 0.035), m.hatchEdge, 0.16, v, -0.056);
    kit.add(new THREE.CylinderGeometry(0.035, 0.035, 0.15, 8), m.hatchLip, x + 0.006, y + v, z + 0.842);
  }
  leaf.done(hinge);

  const handle = new THREE.Group();
  handle.position.set(centre + 0.58, -0.08, 0.047);
  hinge.add(handle);
  const grip = batch();
  pipe(grip, [[-0.03, -0.22, 0], [0.018, -0.18, 0.067], [0.025, 0, 0.076], [0.018, 0.18, 0.067], [-0.03, 0.22, 0]], 0.024, m.steel, 16, 9);
  for (const v of [-0.22, 0.22]) grip.add(smoothed(turned([[0.053, -0.011], [0.052, 0.004], [0.045, 0.011], [0, 0.011]], 28)), m.hatchLip, -0.03, v, 0);
  grip.done(handle);

  const pad = new THREE.Group();
  pad.name = 'pe-airlock-keypad';
  pad.position.set(x + 0.025, PAD.y, PAD.z);
  pad.rotation.y = Math.PI / 2;
  zone.add(pad);
  sign(pad, 0.255, 0.79, airlockPad, { z: 0.016, ppm: 330 });
  const panel = batch();
  panel.add(roundedBox(0.272, 0.805, 0.037, 0.012, 2), m.ring, 0, 0, -0.004);
  panel.add(new THREE.TorusGeometry(0.063, 0.009, 6, 28), m.steel, 0, 0.284, 0.017);
  for (let k = 0; k < 18; k += 1) {
    panel.add(pillow(0.045, 0.039, 0.011, 0.006, 0.005, 1), m.key, 0.255 * (0.28 + (k % 3) * 0.215 - 0.5), 0.79 * (0.4195 - Math.floor(k / 3) * 0.062 - 0.5), 0.016);
  }
  panel.done(pad);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 12).scale(1, 1, 0.53), std('#842029', { rough: 0.3, emissive: '#68181D', ei: 0.7, flat: false }));
  lamp.position.set(0, 0.284, 0.022);
  pad.add(lamp);
  const halo = glow(pad, '#FF3A2A', 0.18, 0, lamp.position.y, 0.054, 0.12);
  return { hinge, handle, lamp, halo, flash: 0 };
}

// The fore door, into the hall (16): its slate-blue leaf with a teal kick plate and a round window
// rimmed in grey, which slides to port into the wall; built in the hatch room with the frame on that
// side. The hall's cream-yellow face of the wall, its frame and the keypad on it are built in the hall's zone.
function foreDoor(zone, hall, m) {
  const { x, wide, tall } = FORE_DOOR;
  const leaf = new THREE.Group();
  leaf.name = 'pe-hall-door';
  leaf.position.set(x, 0, R.z1);
  zone.add(leaf);
  const add = (geometry, material, px, py, pz, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = ry;
    leaf.add(mesh);
  };
  add(roundLeaf(wide + 0.055, tall - 0.01, 0.056, 0.075), m.slate, 0, 0.005, 0);
  for (const side of [-1, 1]) {
    add(pillow(wide - 0.045, 0.24, 0.013, 0.05, 0.006, 5), m.kick, 0, 0.145, side * 0.025, side > 0 ? 0 : Math.PI);
    add(new THREE.CircleGeometry(0.207, 36), m.portGlass, 0, 1.62, side * 0.035, side > 0 ? 0 : Math.PI);
    add(turned([[0.252, -0.004], [0.25, 0.01], [0.237, 0.021], [0.216, 0.02], [0.204, 0.003]], 32), m.kick, 0, 1.62, side * 0.031, side > 0 ? 0 : Math.PI);
  }
  // The hall's face of the wall, cream-yellow, from the hall's starboard wall to its port wall, its
  // top under the hull's roof; the door's frame; the keypad beside it (16).
  const { x0, x1, z0 } = LAYOUT.hall;
  const top = (u) => Math.min(HALL_TOP, roomRoof(u, z0));
  const wall = batch();
  const jambs = batch();
  endWall(wall, m.cream, WALL.fore[1], 1, doorWall(x0, x1 - 0.01, x - wide / 2, x + wide / 2, tall, top));
  const reveal = WALL.fore[1] - R.z1 + 0.02;
  for (const [part, z, frame] of [[jambs, R.z1 - reveal / 2, m.doorFrame], [wall, R.z1 + reveal / 2, m.ochre]]) {
    for (const side of [-1, 1]) part.add(roundedBox(0.08, tall, reveal, 0.026), frame, x + side * (wide / 2 + 0.04), tall / 2, z);
    part.add(roundedBox(wide + 0.16, 0.08, reveal, 0.026), frame, x, tall + 0.04, z);
  }
  wall.done(hall);
  jambs.done(zone);
  keyPlate(hall, m, 0.2, 0.28, x + wide / 2 + 0.3, WALL.fore[1], 0);
  keyPlate(zone, m, 0.16, 0.22, x + wide / 2 + 0.25, WALL.fore[0] - 0.015, Math.PI);
  return { at: [x, 0, R.z1], block: DOOR_BLOCKS.hatch, leaf, home: x, travel: FORE_DOOR.travel, ajar: 0 };
}

// A door's keypad on a wall at z: a rounded plate with the drawing (doorPad) on it and its two keys and
// its slot raised.
function keyPlate(zone, m, w, h, x, z, ry) {
  const pad = new THREE.Group();
  pad.position.set(x, 1.25, z);
  pad.rotation.y = ry;
  zone.add(pad);
  const parts = batch();
  parts.add(pillow(w + 0.018, h + 0.018, 0.013, 0.02, 0.008), m.doorFrame);
  for (const [u, v, wide, tall] of [[0.3, 0.29, 0.24, 0.18], [0.3, 0.59, 0.24, 0.18], [0.67, 0.49, 0.18, 0.58]]) {
    parts.add(pillow(w * wide - 0.006, h * tall - 0.006, 0.01, 0.006, 0.005, 1), m.redKey, w * (u - 0.5), h * (0.5 - v), 0.014);
  }
  parts.done(pad);
  sign(pad, w, h, doorPad, { z: 0.0145, ppm: 300 });
}

// The aft door, into the passage (18): a grey-green leaf that slides to port into the wall, in a
// broad grey frame with rounded upper corners and the lit green strip across its head; the
// passage's face of the wall round it is built in the passage's zone.
function aftDoor(zone, passage, kit, m) {
  const { x, wide, tall } = AFT_DOOR;
  const halfWide = wide / 2;
  const leaf = new THREE.Group();
  leaf.name = 'pe-passage-door';
  leaf.position.set(x, 0, R.z0 - 0.055);
  zone.add(leaf);
  leaf.add(new THREE.Mesh(roundLeaf(wide + 0.08, tall + 0.02, 0.055, 0.14), m.passageLeaf));
  for (const side of [-1, 1]) {
    const inset = new THREE.Mesh(roundLeaf(wide - 0.24, tall - 0.38, 0.009, 0.1), m.leafInset);
    inset.position.set(0, 0.19, side * 0.03);
    leaf.add(inset);
    const window = new THREE.Mesh(new THREE.CircleGeometry(0.16, 36), m.tealGlass);
    window.position.set(0.26, 1.55, side * 0.039);
    window.rotation.y = side > 0 ? 0 : Math.PI;
    leaf.add(window);
    const ring = new THREE.Mesh(turned([[0.19, -0.004], [0.186, 0.009], [0.174, 0.014], [0.162, 0.009], [0.156, -0.002]], 32), m.ring);
    ring.position.copy(window.position);
    ring.rotation.copy(window.rotation);
    leaf.add(ring);
  }
  // Chamfered lintel and a darker track reveal. The lit indicator sits high across the lintel.
  const corner = 0.13;
  const faceZ = WALL.aft[0] + 0.033;
  const shell = [
    [-halfWide - 0.15, 0], [-halfWide, 0], [-halfWide, tall - corner], [-halfWide + corner, tall],
    [halfWide - corner, tall], [halfWide, tall - corner], [halfWide, 0], [halfWide + 0.15, 0],
    [halfWide + 0.15, tall - 0.035], [halfWide - corner + 0.02, ROOF], [-halfWide + corner - 0.02, ROOF],
    [-halfWide - 0.15, tall - 0.035],
  ];
  kit.add(slab(shell, 0.05, 0.014), m.frame, 0, 0, faceZ - 0.025);
  const deep = WALL.aft[0] - WALL.aft[1] + 0.055;
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.024, tall - corner, deep), m.doorFrame, x + side * (halfWide + 0.011), (tall - corner) / 2, R.z0 - 0.01);
  kit.add(new THREE.BoxGeometry(wide - 2 * corner, 0.023, deep), m.hatchLip, x, tall + 0.012, R.z0 - 0.01);
  kit.add(pillow(wide * 0.62 + 0.024, 0.122, 0.008, 0.016, 0.007), m.doorFrame, x, (ROOF + tall) / 2, faceZ);
  sign(zone, wide * 0.62, 0.1, greenStrip, { x, y: (ROOF + tall) / 2, z: faceZ + 0.009, ppm: 300 });
  // Back face of the hatch bulkhead. The passage's own end panel closes its ceiling.
  const half = LAYOUT.passage.half;
  const wall = batch();
  endWall(wall, m.lockWall, WALL.aft[1], -1, doorWall(-half, half, -halfWide, halfWide, tall, () => ROOF, 1, corner));
  wall.done(passage);
  return { at: [x, 0, R.z0], block: DOOR_BLOCKS.passage, leaf, home: x, travel: AFT_DOOR.travel, ajar: 0 };
}

// What hangs on the hatch room's walls (18): two round vents high beside the aft door, the hoses
// in the port corner aft, a third vent high to starboard, the red bar gauge and a small lamp panel beside the aft door, and a
// hazard plate high in the port corner.
function hatchFittings(zone, kit, m) {
  const ventAt = [[1.08, 1.94, WALL.aft[0] + 0.006, 0], [1.08, 1.5, WALL.aft[0] + 0.006, 0], [R.x0 + 0.006, 1.94, -2.58, Math.PI / 2]];
  for (const [x, y, z, ry] of ventAt) {
    kit.add(new THREE.CircleGeometry(0.124, 28), m.vent, x + Math.sin(ry) * 0.014, y, z + Math.cos(ry) * 0.014, ry);
    kit.add(turned([[0.133, -0.006], [0.133, 0.016], [0.126, 0.027], [0.115, 0.025], [0.111, 0.013]], 28), m.ventRim, x, y, z, ry);
    for (let k = -3; k <= 3; k += 1) kit.add(pillow(0.158, 0.0105, 0.009, 0.004, 0.004, 1), m.slat, x + Math.sin(ry) * 0.013, y + k * 0.0223, z + Math.cos(ry) * 0.013, ry);
  }
  pipe(kit, [[2.16, ROOF + 0.02, -2.39], [2.21, 1.7, -2.3], [2.25, 1.0, -2.16], [2.31, 0.48, -2.03], [2.41, 0.28, -1.98]], 0.052, m.hoseRed, 20, 10);
  pipe(kit, [[2.16, ROOF + 0.02, -2.58], [2.21, 1.4, -2.53], [2.29, 0.67, -2.48], [2.41, 0.35, -2.48]], 0.043, m.hosePurple, 20, 10);
  pipe(kit, [[2.33, ROOF + 0.02, -1.31], [2.36, 1.5, -1.15], [2.42, 1.24, -0.7]], 0.013, m.cable, 20, 6);
  kit.add(roundedBox(0.37, 0.09, 0.45, 0.025), m.ceilingPanel, 2.18, ROOF - 0.05, -2.48);
  const gaugeX = -AFT_DOOR.wide / 2 - 0.33;
  const gaugeZ = WALL.aft[0] + 0.017;
  kit.add(pillow(0.2, 0.85, 0.04, 0.025, 0.01), m.doorFrame, gaugeX, 1.24, gaugeZ - 0.02);
  sign(zone, 0.15, 0.8, barGauge, { x: gaugeX, y: 1.24, z: gaugeZ + 0.023, ppm: 300 });
  kit.add(pillow(0.23, 0.25, 0.04, 0.03, 0.012), m.frame, gaugeX, 1.86, gaugeZ - 0.02);
  for (const u of [-0.052, 0.052]) for (const v of [1.808, 1.912]) {
    kit.add(pillow(0.077, 0.071, 0.013, 0.014, 0.008), m.amber, gaugeX + u, v, gaugeZ + 0.019);
  }
  kit.add(pillow(0.15, 0.3, 0.04, 0.025, 0.01), m.doorFrame, gaugeX, 0.57, gaugeZ - 0.02);
  for (const v of [0.64, 0.51]) kit.add(new THREE.SphereGeometry(0.028, 16, 8).scale(1, 1, 0.4), m.amber, gaugeX, v, gaugeZ + 0.022);
  kit.add(pillow(0.19, 0.29, 0.032, 0.025, 0.009), m.doorFrame, gaugeX - 0.07, 0.255, gaugeZ - 0.016);
  for (const [k, material] of [m.pipe, m.hosePurple, m.rail].entries()) {
    const x = gaugeX - 0.125 + 0.04 * k;
    pipe(kit, [[x, 0.15, gaugeZ + 0.021], [x + 0.02, 0.24, gaugeZ + 0.029], [x, 0.36, gaugeZ + 0.021]], 0.011, material, 8, 6);
  }
  kit.add(pillow(0.26, 0.21, 0.102, 0.035, 0.018), m.doorFrame, 1.23, 1.08, gaugeZ - 0.017);
  kit.add(pillow(0.19, 0.085, 0.013, 0.014, 0.007), m.amber, 1.23, 1.115, gaugeZ + 0.084);
  for (const u of [-0.052, 0, 0.052]) kit.add(pillow(0.025, 0.028, 0.013, 0.005, 0.005, 1), m.leafInset, 1.23 + u, 1.025, gaugeZ + 0.084);
  const stripes = new THREE.MeshBasicMaterial({ map: canvasTex(128, 192, hazard) });
  kit.add(pillow(0.41, 0.58, 0.036, 0.025, 0.01), m.doorFrame, R.x1, 1.72, -0.7, -Math.PI / 2);
  kit.add(new THREE.PlaneGeometry(0.34, 0.51), stripes, R.x1 - 0.037, 1.72, -0.7, -Math.PI / 2);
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
  const hoseMap = (color) => {
    const map = tiled(corrugation, 32, 8, 1 / 40, 1);
    const m = celMap(map, 0.3);
    m.color.set(color);
    m.emissive.set(color).multiplyScalar(0.3);
    return m;
  };
  return {
    wall: celMap(tiled(holdPlate, 256, 192, 1.65, 1.15), 0.26, THREE.DoubleSide),
    band: cel(TONE.band, { side: THREE.DoubleSide }),
    planks: celMap(tiled(planks, 256, 256, 1.6, 2.4), 0.3),
    contact: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, contactShade), transparent: true, opacity: 0.46, depthWrite: false }),
    seam: cel(TONE.seam),
    steel: std('#859399', { rough: 0.48, metal: 0.23, flat: false }),
    deck: cel(TONE.deck, { side: THREE.DoubleSide }),
    rib: cel(TONE.rib),
    ribEdge: cel('#54526A', { floor: 0.28, side: THREE.DoubleSide }),
    pipe: cel(TONE.pipe),
    shade: cel(TONE.shade),
    shadeBand: cel(TONE.shadeBand, { side: THREE.DoubleSide }),
    crate: celMap(canvasTex(256, 256, crateFace), 0.3),
    batten: cel(TONE.batten),
    tray: std(TONE.tray, { side: THREE.DoubleSide, rough: 0.46, flat: false, emissive: '#164258', ei: 0.48 }),
    trayRim: cel(TONE.trayRim),
    sand: celMap(canvasTex(128, 128, grit), 0.37),
    pellet: std('#222425', { rough: 0.3, metal: 0.05, emissive: '#171A20', ei: 0.55, flat: false }),
    legs: cel(TONE.legs),
    tread: cel(TONE.tread),
    riser: cel(TONE.riser),
    stringer: cel(TONE.rib, { side: THREE.DoubleSide }),
    rail: cel(TONE.rail),
    well: cel('#6A7B74', { side: THREE.DoubleSide }),
    tiles: celMap(tiled(tiles, 128, 128, 0.6, 0.6), 0.3),
    ceiling: cel(TONE.ceiling),
    ceilingPanel: cel('#4F635E'),
    bays: celMap(tiled(hatchBay, 260, 450, 1.3, ROOF), 0.32),
    cream: celMap(tiled(creamBay, 220, 500, 1.1, 2.5), 0.32),
    lockWall: celMap(tiled(lockBulkhead, 208, 260, 1.12, ROOF), 0.3),
    frame: cel(TONE.frameGrey),
    doorFrame: cel('#3E4A52'),
    ochre: cel('#827D48'),
    rim: cel(TONE.rim),
    wellRail: cel(TONE.wellRail),
    slate: cel(TONE.slate),
    kick: cel(TONE.kick),
    passageLeaf: cel(TONE.passageLeaf),
    leafInset: cel('#37636B'),
    portGlass: celMap(canvasTex(128, 128, portGlass), 0.45),
    tealGlass: celMap(canvasTex(128, 128, tealGlass), 0.45),
    ring: cel(TONE.ring),
    key: cel('#4D6290'),
    redKey: cel('#C8303A'),
    slat: cel('#B8A8D8'),
    lockFrame: std('#536073', { rough: 0.61, metal: 0.15, emissive: '#3B495B', ei: 0.39, flat: false }),
    hatch: cel(TONE.hatch, { floor: 0.33 }),
    hatchEdge: cel('#3D4758', { floor: 0.28 }),
    hatchLip: cel('#717E8C', { floor: 0.3 }),
    sleeve: cel(TONE.sleeve, { floor: 0.34, side: THREE.DoubleSide }),
    sleeveRib: cel('#465762', { floor: 0.38, side: THREE.DoubleSide }),
    sleeveEnd: cel('#203D45', { floor: 0.33 }),
    vent: celMap(canvasTex(128, 128, vent), 0.3),
    ventRim: cel('#867797'),
    hoseRed: hoseMap(TONE.hoseRed),
    hosePurple: hoseMap(TONE.hosePurple),
    hoseTrim: cel('#75504C'),
    cable: cel('#1E2226'),
    amber: cel('#CE9547', { floor: 0.42 }),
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
  crates(below, m);
  litterTray(below, m);
  holdLamps(hold, below, m);
  below.done(hold);
  const carton = parcel(hold);
  const stair = new THREE.Group();
  stair.name = 'pe-companionway';
  hold.add(stair);
  const treads = batch();
  companionway(treads, m);
  treads.done(stair);

  const above = batch();
  hatchShell(above, m);
  wellRails(above, m);
  serviceWell(above, m);
  const lockGroup = new THREE.Group();
  lockGroup.name = 'pe-airlock';
  hatch.add(lockGroup);
  const sleeve = batch();
  const lock = airlock(lockGroup, sleeve, m);
  sleeve.done(lockGroup);
  const fore = foreDoor(hatch, zones.corridor ?? hatch, m);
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
    // The leaf tries to shut and springs back; the pressure door beyond stays sealed.
    move: (p, own) => {
      if (!own?.airlock) return;
      const lock = own.airlock;
      const press = Math.sin(Math.PI * between(p, 0, 0.82));
      lock.hinge.rotation.y = Math.PI / 2 + LOCK_REST - 0.32 * press;
      lock.handle.rotation.y = -0.2 * press;
      lock.flash = p < 1 ? p : 0;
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
  lock.lamp.material.color.set(on ? '#94222A' : '#50171D');
  lock.lamp.material.emissiveIntensity = on ? 0.65 : 0.16;
  lock.halo.material.opacity = on ? 0.11 + 0.025 * Math.sin(t * 1.4) : 0.035;
}
