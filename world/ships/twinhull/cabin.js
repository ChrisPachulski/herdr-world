// The passenger cabin down the port hull, as a fast catamaran's troop cabin has it (frame 34) inside
// the ring-framed tube of a transport's cabin (frame 35): ten rows of high-backed airline seats in
// dark blue, one each side of a blue runner down a beige floor, every seat on its own legs and floor
// tracks, with armrests, a grab handle over its back and a tray table on the back of its shell for
// the row behind. Ring frames at every row run up the walls and across the ceiling as exposed beams;
// between each two, down the outboard flank, a window in its bezel with a pull-down shade, the same
// openings the hull cuts. Overhead bins with their doors, latches and row numbers run down both
// walls, a grab rail under each, an insulated duct along the ceiling, screens hung from the beams
// that show where the ship is in its flight, two warm dome lamps and glowing strips along the
// ceiling. At the bay end the door through the inner wall, framed, coamed and kick-plated as the
// bay's side of it is, with the exit sign over it and the cabin-lights switch beside it; a placarded
// bulkhead at each end, the aft one with the shut stowage door and the fire extinguisher, the
// forward one with the cabin plan and the first-aid box.
//
// The switch puts the two lamps and the strips out and on again; each window's shade pulls down and
// pushes up. `lights(own, on)` does what the switch does, for another part's control.
//
// Everything is in the room's coordinates (plan.js), which are the hull's.
import { THREE, std, basic, canvasTex, sign, text, fitFont } from '../../../storyboard/rig.js';
import { relief, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, BRIDGE, MAIN, CEIL, hullInside } from './plan.js';
import { COLOURS, LAMPS, FACE, bin, quad, block, cube, rod, pipe, plate, mesh, hitBox, painted, surfaces, fill, gate, hash, ease } from './kit.js';

export const AREAS = ALL.cabin;
export const DOORWAYS = WAYS.cabin;

const PI = Math.PI;
const X = LAYOUT.cabin.x;                                     // the cabin's middle line
const AFT = LAYOUT.cabin.aft;                                 // the aft bulkhead
const FORE = LAYOUT.cabin.fore;                               // the forward bulkhead
const TAPER = 5.0;                                            // where the hull starts to narrow toward the bow
const IN = (z) => X - hullInside(Math.min(z, FORE));          // the inboard wall's face
const OUT = (z) => X + hullInside(Math.min(z, FORE));         // the outboard wall's face
const IN0 = IN(0);
const OUT0 = OUT(0);
const WALL = BRIDGE.inner;                                    // the hull's inner face, where the door is cut through
const DOOR = LAYOUT.doors;                                    // the door: its middle, half its width, its height
const DZ = [DOOR.z - DOOR.half, DOOR.z + DOOR.half];
const DTOP = MAIN + DOOR.high;
const [SILL, HEAD] = LAYOUT.windowBand;                       // the windows' sill and head
const WIN = { half: 0.17, r: 0.09, deep: 0.12 };              // half a window's width, its corners, its reveal's depth
const BIN = [[0, 4.6], [0.4, 4.6], [0.42, 4.66], [0.37, 5.06], [0.3, CEIL]];  // the bins' section, [off the wall, y]
const BINS = { in: [[AFT, DZ[0] - 0.13], [DZ[1] + 0.13, TAPER]], out: [[AFT, TAPER]] };  // z runs; inboard, broken over the door
const BEAM = 0.08;                                            // the ceiling beams' depth
const DOMES = LAYOUT.cabinLamps;
const SCREENS = [[X - 0.55, -3.6], [X + 0.4, 0.6], [X - 0.55, 3.3]];  // [x, z] of each screen hung from a beam
const SWITCH = [IN0 + 0.004, MAIN + 1.25, DZ[1] + 0.24];      // the cabin-lights switch, beside the door
const LIT = 5.2;                                              // each lamp's light, on
const FILL = 0.8;                                             // the room's faint fill, lamps on
const BOUNCE = '#8E8474';                                     // what the fill throws up off the pale floor, so the ceiling and its beams' undersides read under lamps hung lower
const SHUT = HEAD - SILL - 0.02;                              // how far a shade comes down to close its window
// The ring frames: one at each row (the windows lie between them), one either side of the door in
// the gap where it is, and one forward of the last row.
const FRAMES = [...LAYOUT.rows, DZ[0] - 0.03, DZ[1] + 0.03, LAYOUT.rows[LAYOUT.rows.length - 1] + 0.9].sort((a, b) => a - b);
// How far down each shade is drawn as the cabin is found: two closed, most part drawn.
const FOUND = [0.12, 0.3, 0.05, SHUT, 0.22, 0.08, 0.4, SHUT, 0.15, 0.27, 0.1];

///////////////
// Surfaces
///////////////

// The cabin's own materials; the rest are the ship's shared ones (kit.js surfaces), which join merges.
// Each wears a photographed grain over the colour it has (storyboard/wear): padded vinyl on the
// walls, woven cloth on the seats, moulded plastic on their shells and on the bins, a gritty resin
// on the floor. A cabin cleaned after every flight, so little grime.
const WORN = { ship: 'twinhull', room: 'room', ahead: 0, scale: 1.1, grime: 0.08, chips: 0, relief: 0.08, spread: 0.12, dirt: '#3A3A36' };
let own = null;
function materials() {
  if (own) return own;
  const worn = (material, set, setScale, setStrength, how = {}) => wear(material, { ...WORN, set, setScale, setStrength, ...how });
  const paint = (color, rough, metal = 0.05) => std(color, { rough, metal, flat: false });
  const lining = painted(drawLining, [512, 512], { rough: 0.72, metal: 0.04, metre: true });
  const raised = relief(canvasTex(512, 512, reliefLining).image, { strength: 2.4, wrap: true });
  if (raised) {
    raised.wrapS = raised.wrapT = THREE.RepeatWrapping;
    lining.normalMap = raised;
  }
  own = {
    lining: worn(lining, 'leather', 0.45, [0.25, 1.2, 0.6]),
    floor: worn(painted(drawFloor, [512, 512], { rough: 0.6, metal: 0.05, metre: true }), 'grit', 0.5, [0.4, 0.8, 0.8], { grime: 0.2 }),
    fabric: worn(painted(drawFabric, [256, 256], { rough: 0.95, metal: 0 }), 'canvas', 0.16, [0.8, 2.4, 0.8]),
    welt: worn(paint('#5A7BAA', 0.9, 0), 'canvas', 0.1, [0.6, 1, 0.8]),
    shade: worn(paint('#D8D2C2', 0.8, 0), 'canvas', 0.2, [0.4, 0.8, 0.6]),
    pane: basic('#9DB7CB', { opacity: 0.3, depthWrite: false }),
    beam: worn(paint('#D6D3CA', 0.7), 'plastic', 0.4, [0.6, 1.8, 1.1]),
    bins: worn(paint(COLOURS.locker, 0.5), 'plastic', 0.35, [0.6, 2, 1.3], { mirror: 0.2 }),
    shell: worn(paint('#5B6169', 0.5), 'plastic', 0.2, [0.8, 3, 1.4], { mirror: 0.15 }),  // the seats' charcoal plastic (frame 34)
    tray: worn(paint('#8D939B', 0.6), 'plastic', 0.2, [0.8, 2.4, 1.3], { mirror: 0.12 }),
    pocket: worn(paint('#33373D', 0.92, 0), 'canvas', 0.12, [0.8, 2.4, 0.8]),
    pad: worn(paint('#3D4148', 0.7, 0), 'leather', 0.3, [0.5, 2.4, 1]),
    labels: null,
  };
  return own;
}

// One metre of the wall lining: pale padded panels, their seams, and a faint dimpled weave (frames
// 34, 35). `dimples` calls back at each dimple's place.
function dimples(w, h, each) {
  for (let i = 0; i < 25; i += 1) for (let k = 0; k < 24; k += 1) each((i + 0.5 + (k % 2) * 0.5) * (w / 25) % w, (k + 0.5) * (h / 24));
}
function drawLining(pen, w, h) {
  pen.fillStyle = '#E2E0D8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 116, 104, 0.12)';
  dimples(w, h, (x, y) => {
    pen.beginPath();
    pen.arc(x, y, 2.4, 0, PI * 2);
    pen.fill();
  });
  pen.fillStyle = 'rgba(70, 68, 60, 0.34)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 30; i += 1) {
    pen.fillStyle = 'rgba(90, 84, 70, 0.05)';
    pen.fillRect(w * hash(i + 41), h * hash(i + 77), 6 + 36 * hash(i + 9), 1.5);
  }
}

// How far the same metre stands out, light for proud and dark for sunk: the padding rolling down into
// each seam, and the dimples pressed in it.
function reliefLining(pen, w, h) {
  pen.fillStyle = '#B0B0B0';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = `rgba(40, 40, 40, ${0.03 + 0.012 * i})`;
    const wide = 13 - i;
    for (const at of [0, h - wide]) pen.fillRect(0, at, w, wide);
    for (const at of [0, w - wide]) pen.fillRect(at, 0, wide, h);
  }
  dimples(w, h, (x, y) => {
    for (let r = 4; r > 0; r -= 1) {
      pen.fillStyle = 'rgba(60, 60, 60, 0.14)';
      pen.beginPath();
      pen.arc(x, y, r, 0, PI * 2);
      pen.fill();
    }
  });
}

// One metre of the cabin's floor: beige speckled resin (frame 34).
function drawFloor(pen, w, h) {
  pen.fillStyle = COLOURS.beige;
  pen.fillRect(0, 0, w, h);
  const flecks = ['#8E7F62', '#D2C4A4', '#6E6250', '#C7B894'];
  for (let i = 0; i < 4200; i += 1) {
    pen.fillStyle = flecks[i % 4];
    pen.fillRect(w * hash(i * 3 + 1), h * hash(i * 3 + 2), 1 + 2.4 * hash(i * 3 + 3), 1 + 2.4 * hash(i * 7 + 5));
  }
  pen.fillStyle = 'rgba(60, 50, 36, 0.25)';
  pen.fillRect(0, 0, w, 1.5);
  pen.fillRect(0, 0, 1.5, h);
}

// A quarter of a metre of seat cloth: dark blue with a small fleck (frame 34). The paler welt round
// each cushion is a bead of its own.
function drawFabric(pen, w, h) {
  pen.fillStyle = '#233C66';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(90, 120, 170, 0.3)' : 'rgba(10, 16, 28, 0.42)';
    pen.fillRect(w * hash(i + 501), h * hash(i + 733), 2.4, 2.4);
  }
}

///////////////
// Lettering
///////////////

// Every placard and label of the cabin drawn on one sheet, so they draw in one call. Each region is
// [x, y, w, h] in the sheet's pixels.
const SHEET = [1024, 1024];
const AT = {
  aft: [0, 0, 512, 320],
  fore: [512, 0, 512, 320],
  door: [0, 320, 512, 128],
  lights: [512, 320, 256, 64],
  stowage: [768, 320, 256, 128],
  aid: [0, 448, 256, 192],
  fire: [256, 448, 256, 128],
  row: (n) => [((n - 1) % 5) * 128, 640 + Math.floor((n - 1) / 5) * 64, 128, 64],
};
const INK = COLOURS.ink;
const PLACARD = '#F1F0EA';

// Words fitted to their plate: never past its edges.
function words(pen, string, x, y, wide, size, o = {}) {
  text(pen, string, x, y, { font: fitFont(pen, string, wide, size, FACE, o.weight ?? 700, o.track ?? 0), color: o.color ?? INK, align: o.align ?? 'center', base: 'middle', track: `${o.track ?? 0}px` });
}

// A plate's ground and border.
function ground(pen, [x, y, w, h], colour, edge = '#5E625E') {
  pen.fillStyle = colour;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = 4;
  pen.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

// An arrow centred on [x, y], pointing left or right.
function arrow(pen, x, y, size, left) {
  const s = left ? -1 : 1;
  pen.beginPath();
  pen.moveTo(x + s * size, y);
  pen.lineTo(x - s * size * 0.2, y - size * 0.7);
  pen.lineTo(x - s * size * 0.2, y - size * 0.25);
  pen.lineTo(x - s * size, y - size * 0.25);
  pen.lineTo(x - s * size, y + size * 0.25);
  pen.lineTo(x - s * size * 0.2, y + size * 0.25);
  pen.lineTo(x - s * size * 0.2, y + size * 0.7);
  pen.closePath();
  pen.fill();
}

// The operator's twin-chevron mark: the ship's own, after no real operator.
function emblem(pen, x, y, size, colour = COLOURS.stripe) {
  pen.fillStyle = colour;
  for (const dx of [-0.55, 0.55]) {
    pen.beginPath();
    pen.moveTo(x + (dx - 0.45) * size, y + 0.45 * size);
    pen.lineTo(x + dx * size, y - 0.45 * size);
    pen.lineTo(x + (dx + 0.45) * size, y + 0.45 * size);
    pen.lineTo(x + (dx + 0.25) * size, y + 0.45 * size);
    pen.lineTo(x + dx * size, y - 0.05 * size);
    pen.lineTo(x + (dx - 0.25) * size, y + 0.45 * size);
    pen.closePath();
    pen.fill();
  }
}

function drawSheet(pen, w, h) {
  pen.fillStyle = '#808080';
  pen.fillRect(0, 0, w, h);

  // The aft bulkhead's placard: what this room is and what to do in it.
  {
    const [x, y, pw] = AT.aft;
    ground(pen, AT.aft, PLACARD);
    pen.fillStyle = COLOURS.stripe;
    pen.fillRect(x + 10, y + 10, pw - 20, 78);
    emblem(pen, x + 58, y + 49, 40, '#F4F4F0');
    words(pen, 'PASSENGER CABIN', x + pw / 2 + 30, y + 50, pw - 150, 46, { color: '#F7F7F2', track: 3 });
    words(pen, 'TW-21  /  PORT HULL', x + pw / 2, y + 125, pw - 60, 34);
    words(pen, '20 SEATS  /  ROWS 1 TO 10', x + pw / 2, y + 172, pw - 60, 30, { weight: 600 });
    pen.fillStyle = COLOURS.placard;
    pen.fillRect(x + 10, y + 214, pw - 20, 92);
    words(pen, 'FASTEN BELTS FOR', x + pw / 2, y + 240, pw - 50, 30);
    words(pen, 'LIFT-OFF, BURN AND LANDING', x + pw / 2, y + 278, pw - 50, 30);
  }

  // The forward bulkhead's placard: the cabin's plan, its seats, windows and door.
  {
    const [x, y, pw] = AT.fore;
    ground(pen, AT.fore, PLACARD);
    words(pen, 'CABIN PLAN', x + 150, y + 38, 260, 36, { track: 2 });
    words(pen, 'FWD', x + pw - 60, y + 38, 60, 30);
    pen.fillStyle = INK;
    arrow(pen, x + pw - 120, y + 38, 18, false);
    const [bx, by, bw, bh] = [x + 30, y + 86, pw - 60, 160];
    pen.strokeStyle = INK;
    pen.lineWidth = 4;
    pen.strokeRect(bx, by, bw, bh);
    // From aft at the left to fore at the right, the outboard side at the top.
    const along = (z) => bx + ((z - AFT) / (FORE - AFT)) * bw;
    const across = (xx) => by + ((OUT0 - xx) / (OUT0 - IN0)) * bh;
    pen.fillStyle = '#5E7FB0';
    pen.fillRect(bx + 4, across(X) - 8, bw - 8, 16);
    pen.fillStyle = '#2B4A7A';
    for (const z of LAYOUT.rows) for (const sx of LAYOUT.seat.at) pen.fillRect(along(z) - 11, across(sx) - 14, 22, 28);
    pen.fillStyle = '#3F8FC4';
    for (const z of LAYOUT.cabinWindows) pen.fillRect(along(z) - 5, by - 4, 10, 8);
    pen.fillStyle = PLACARD;
    pen.fillRect(along(DZ[0]), by + bh - 4, along(DZ[1]) - along(DZ[0]), 10);
    pen.fillStyle = '#C23A2A';
    pen.beginPath();
    pen.arc(along(DOOR.z), by + bh - 18, 8, 0, PI * 2);
    pen.fill();
    words(pen, 'DOOR TO RAMP BAY', along(DOOR.z) + 40, by + bh + 28, 300, 24, { weight: 600 });
  }

  // Beside the door: where it goes.
  {
    const [x, y, pw, ph] = AT.door;
    ground(pen, AT.door, '#33383D', '#1E2226');
    pen.fillStyle = '#F2F2EE';
    arrow(pen, x + 52, y + ph / 2, 30, true);
    words(pen, 'RAMP BAY', x + 290, y + 44, 380, 42, { color: '#F2F2EE', track: 2 });
    words(pen, 'STAIR OUT  /  LADDER TO FLIGHT DECK', x + 290, y + 92, 390, 26, { color: '#C8D2D6', weight: 600 });
  }

  // Under the switch.
  ground(pen, AT.lights, '#33383D', '#1E2226');
  words(pen, 'CABIN LIGHTS', AT.lights[0] + AT.lights[2] / 2, AT.lights[1] + AT.lights[3] / 2, AT.lights[2] - 24, 32, { color: '#F2F2EE', track: 1 });

  // On the aft door.
  {
    const [x, y, pw] = AT.stowage;
    ground(pen, AT.stowage, COLOURS.placard, '#26241F');
    words(pen, 'AFT STOWAGE', x + pw / 2, y + 44, pw - 30, 32);
    words(pen, 'CREW ONLY', x + pw / 2, y + 90, pw - 30, 28, { weight: 600 });
  }

  // On the first-aid box.
  {
    const [x, y, pw] = AT.aid;
    ground(pen, AT.aid, '#1E8A4E', '#0F4A2A');
    pen.fillStyle = '#F7F7F2';
    pen.fillRect(x + pw / 2 - 16, y + 24, 32, 96);
    pen.fillRect(x + pw / 2 - 48, y + 56, 96, 32);
    words(pen, 'FIRST AID', x + pw / 2, y + 155, pw - 30, 34, { color: '#F7F7F2', track: 2 });
  }

  // Over the fire extinguisher.
  {
    const [x, y, pw] = AT.fire;
    ground(pen, AT.fire, '#C2321F', '#6A160C');
    words(pen, 'FIRE', x + pw / 2, y + 44, pw - 30, 38, { color: '#F7F7F2', track: 3 });
    words(pen, 'EXTINGUISHER', x + pw / 2, y + 92, pw - 30, 28, { color: '#F7F7F2' });
  }

  // The row numbers on the bins, counted from the front.
  for (let n = 1; n <= LAYOUT.rows.length; n += 1) {
    const [x, y, pw, ph] = AT.row(n);
    ground(pen, AT.row(n), '#3A3F45', '#24282C');
    words(pen, `ROW ${n}`, x + pw / 2, y + ph / 2 + 1, pw - 18, 30, { color: '#F2F2EE' });
  }
}

// The uv of a region of the sheet, for the corners bottom-left, bottom-right, top-right, top-left.
const uvOf = ([x, y, w, h]) => {
  const [u0, u1, v0, v1] = [x / SHEET[0], (x + w) / SHEET[0], 1 - (y + h) / SHEET[1], 1 - y / SHEET[1]];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};

// The phases of a flight as the cabin's screens tell them: the words, how far along the way out the
// ship's mark stands, and whether the belts sign is lit.
const TOLD = {
  docked: ['ON THE BERTH', 0, false],
  lift: ['LIFTING OFF', 0.2, true],
  jump: ['MAIN DRIVES BURNING', 0.5, true],
  drop: ['COMING OFF THE BURN', 0.8, true],
  orbit: ['IN ORBIT', 1, false],
  land: ['SETTLING ON THE BERTH', 0.1, true],
};

// The screens hung from the ceiling: blue, the operator's mark, the ship, and where it is in its
// flight, with the belts sign lit while it lifts, burns and lands (frame 34's blue screens).
function drawScreen(pen, w, h, phase = 'docked') {
  const [said, along, belts] = TOLD[phase] ?? TOLD.docked;
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0B3A86');
  sky.addColorStop(1, '#1B6ED0');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  emblem(pen, 64, 58, 34, '#7FE3D0');
  words(pen, 'TW-21  TWINHULL', w / 2 + 40, 58, w - 170, 40, { color: '#F4F8FF', track: 2 });
  words(pen, said, w / 2, 136, w - 60, 44, { color: '#FFFFFF' });
  // The way out: the berth at the left, the system at the right, the ship's mark between.
  const [x0, x1, y] = [70, w - 70, 198];
  pen.strokeStyle = 'rgba(220, 236, 255, 0.7)';
  pen.lineWidth = 4;
  pen.setLineDash?.([14, 10]);
  pen.beginPath();
  pen.moveTo(x0, y);
  pen.lineTo(x1, y);
  pen.stroke();
  pen.setLineDash?.([]);
  pen.fillStyle = '#DDE8F6';
  pen.fillRect(x0 - 16, y - 12, 32, 24);
  pen.beginPath();
  pen.arc(x1, y, 16, 0, PI * 2);
  pen.fill();
  pen.fillStyle = '#7FE3D0';
  pen.beginPath();
  pen.arc(x0 + (x1 - x0) * along, y, 11, 0, PI * 2);
  pen.fill();
  words(pen, 'BERTH', x0, y + 30, 120, 20, { color: '#CFE0F4', weight: 600 });
  words(pen, 'ORBIT', x1, y + 30, 120, 20, { color: '#CFE0F4', weight: 600 });
  pen.fillStyle = belts ? '#FFC94A' : 'rgba(255, 255, 255, 0.14)';
  pen.fillRect(w / 2 - 120, h - 42, 240, 32);
  words(pen, 'FASTEN BELTS', w / 2, h - 26, 220, 22, { color: belts ? '#1A1A14' : 'rgba(255, 255, 255, 0.5)' });
}

///////////////
// Making
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const add = (a, ...rest) => rest.reduce((sum, [v, k]) => [sum[0] + v[0] * k, sum[1] + v[1] * k, sum[2] + v[2] * k], a);
const X3 = [1, 0, 0];
const Y3 = [0, 1, 0];
const Z3 = [0, 0, 1];
const UP = [X3, Y3, Z3];

// One triangle, turned to face `facing`.
function tri(into, corners, facing) {
  const n = norm(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(0, 0);
  }
}

// A flat sheet through a contour of [u, v] points with holes cut in it, each point placed by `at`.
function sheet(into, contour, holes, at, facing) {
  const v2 = (pts) => pts.map(([u, v]) => new THREE.Vector2(u, v));
  const faces = THREE.ShapeUtils.triangulateShape(v2(contour), holes.map(v2));
  const all = [...contour, ...holes.flat()];
  for (const face of faces) tri(into, face.map((k) => at(...all[k])), facing);
}

// A rounded oblong about [cu, cv], half `hu` by `hv`, corners `r`, counter-clockwise.
function rounded(cu, cv, hu, hv, r, steps = 4) {
  const points = [];
  for (const [ou, ov, a0] of [[hu - r, hv - r, 0], [-(hu - r), hv - r, PI / 2], [-(hu - r), -(hv - r), PI], [hu - r, -(hv - r), 1.5 * PI]]) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (PI / 2);
      points.push([cu + ou + r * Math.cos(a), cv + ov + r * Math.sin(a)]);
    }
  }
  return points;
}

// A flat plate `w` by `h` about `c`, facing `n` (toward the one reading it), its top toward `up`,
// showing a region of the sheet; on a moulded plate of its own when `plaque` heaps one up.
function label(into, c, n, up, w, h, region, plaque = null) {
  const right = norm(cross(n.map((v) => -v), up));
  if (plaque) panel(plaque, c, [right, up, n], w / 2 + 0.007, h / 2 + 0.007, { rise: 0.006, bevel: 0.004, r: 0.012, steps: 2, turn: 1 });
  const face = plaque ? add(c, [n, 0.0072]) : c;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => add(face, [right, (i * w) / 2], [up, (k * h) / 2]));
  quad(into, corners, n, uvOf(region));
}

// Whatever `draw` heaps up, its corners' normals smoothed over every edge that turns less than
// `crease` radians, so a lamp rolls round it.
function soft(into, draw, crease = 0.95) {
  const heap = bin();
  draw(heap);
  const shape = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(heap.position, 3)), crease);
  const normal = shape.attributes.normal.array;
  for (let i = 0; i < normal.length; i += 1) {
    into.position.push(heap.position[i]);
    into.normal.push(normal[i]);
  }
  for (const v of heap.uv) into.uv.push(v);
  shape.dispose();
}

// A moulding: a section run along a path. `path(d)` gives the path's points [a, b] as they lie `d`
// metres out from it, `section` its [d, h] in order from the inner side over the top to the outer
// one, and `place(a, b, h)` where a point `h` proud of the face stands. Drawn into a heap to smooth.
function moulding(into, path, section, place, closed = true) {
  const base = path(0);
  const far = path(1);
  const count = closed ? base.length : base.length - 1;
  const runs = section.map(([d]) => path(d));
  const grain = ([a, b]) => [a * 4, b * 4];
  for (let k = 1; k < section.length; k += 1) {
    const [dd, dh] = [section[k][0] - section[k - 1][0], section[k][1] - section[k - 1][1]];
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % base.length;
      const flat = [runs[k - 1][i], runs[k - 1][j], runs[k][j], runs[k][i]];
      const high = [section[k - 1][1], section[k - 1][1], section[k][1], section[k][1]];
      const out = [0, 1].map((c) => far[i][c] - base[i][c] + far[j][c] - base[j][c]);
      const facing = sub(place(-out[0] * dh, -out[1] * dh, 2 * dd), place(0, 0, 0));
      quad(into, flat.map(([a, b], c) => place(a, b, high[c])), facing, flat.map(grain));
    }
  }
}

// A moulded panel `2 hu` by `2 hv` standing `rise` off `c` toward its third axis: rounded corners
// `r`, an edge that rolls over by `bevel` in `turn` faces, its face crowned by `dome`; `back` rolls
// and closes its other side too.
function panel(into, c, [u, v, n], hu, hv, { rise = 0.01, bevel = 0.004, r = 0.02, dome = 0, steps = 3, turn = 2, back = false } = {}) {
  const place = (a, b, h) => add(c, [u, a], [v, b], [n, h]);
  const path = (d) => rounded(0, 0, hu + d, hv + d, Math.max(r + d, 0.001), steps);
  const roll = Array.from({ length: turn + 1 }, (_, i) => {
    const a = ((turn - i) / turn) * (PI / 2);
    return [-bevel * (1 - Math.cos(a)), bevel * Math.sin(a)];
  });
  const section = roll.map(([d, h]) => [d, rise - bevel + h]);
  if (dome) section.unshift([-bevel - 0.4 * (Math.min(hu, hv) - bevel), rise + dome * 0.8]);
  if (back) section.push(...roll.slice().reverse().map(([d, h]) => [d, bevel - h]));
  else section.push([0, 0]);
  soft(into, (heap) => {
    moulding(heap, path, section, place);
    const cap = ([d, h], top, facing) => {
      const ring = path(d);
      for (let i = 0; i < ring.length; i += 2) {
        const four = [[0, 0], ring[i], ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]];
        quad(heap, four.map(([a, b], k) => place(a, b, k ? h : top)), facing, four.map(([a, b]) => [a * 4, b * 4]));
      }
    };
    cap(section[0], rise + dome, n);
    if (back) cap(section[section.length - 1], 0, n.map((x) => -x));
  });
}

// The welt sewn round a cushion's edge: a bead along the middle of the panel's roll.
function welt(into, c, [u, v, n], hu, hv, { rise, bevel, r, steps = 3 }, thick = 0.0045) {
  const [d0, h0] = [-bevel * (1 - Math.SQRT1_2), rise - bevel * (1 - Math.SQRT1_2)];
  const section = [130, 45, -40].map((deg) => [d0 + thick * Math.cos((deg * PI) / 180), h0 + thick * Math.sin((deg * PI) / 180)]);
  const place = (a, b, h) => add(c, [u, a], [v, b], [n, h]);
  soft(into, (heap) => moulding(heap, (d) => rounded(0, 0, hu + d, hv + d, Math.max(r + d, 0.001), steps), section, place), 1.3);
}

// A turned part from a to b: `section` its [metres along, radius] in order.
function lathe(into, a, b, section, sides = 16, crease = 0.95) {
  const axis = norm(sub(b, a));
  const side = norm(cross(axis, Math.abs(axis[1]) > 0.9 ? X3 : Y3));
  const over = cross(axis, side);
  const round = (i) => {
    const t = ((i % sides) / sides) * PI * 2;
    return add([0, 0, 0], [side, Math.cos(t)], [over, Math.sin(t)]);
  };
  soft(into, (heap) => {
    for (let k = 1; k < section.length; k += 1) {
      const [[l0, r0], [l1, r1]] = [section[k - 1], section[k]];
      for (let i = 0; i < sides; i += 1) {
        const [p, q] = [round(i), round(i + 1)];
        const at = (n, l, r) => add(a, [axis, l], [n, r]);
        const corners = [at(p, l0, r0), at(q, l0, r0), at(q, l1, r1), at(p, l1, r1)];
        const facing = add([0, 0, 0], [axis, r0 - r1], [p, (l1 - l0) / 2], [q, (l1 - l0) / 2]);
        const around = (i / sides) * PI * 2 * Math.max(r0, r1);
        // From a point on the axis the first corners fall together, so the quad starts at the far ring.
        quad(heap, r0 < 1e-6 ? [corners[2], corners[3], corners[0], corners[1]] : corners, facing, [[around, l0], [around, l0], [around, l1], [around, l1]].map(([x, y]) => [x * 4, y * 4]));
      }
    }
  }, crease);
}

// A round bar from a to b with its ends rounded shut.
function bar(into, a, b, radius, sides = 10) {
  const long = Math.hypot(...sub(b, a));
  const end = Math.min(radius * 0.6, long / 2);
  lathe(into, a, b, [[0, 0], [0, radius * 0.6], [end, radius], [long - end, radius], [long, radius * 0.6], [long, 0]], sides, 1.1);
}

// A run of points with every corner between its ends rounded to about `r` in `steps`.
function filleted(points, r, steps = 3) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [p, q, s] = [points[i - 1], points[i], points[i + 1]];
    const toward = (o) => {
      const l = Math.hypot(o[0] - q[0], o[1] - q[1]);
      const back = Math.min(r, l * 0.45) / l;
      return [q[0] + (o[0] - q[0]) * back, q[1] + (o[1] - q[1]) * back];
    };
    const [a, b] = [toward(p), toward(s)];
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      out.push([0, 1].map((c) => (1 - t) ** 2 * a[c] + 2 * t * (1 - t) * q[c] + t * t * b[c]));
    }
  }
  return [...out, points[points.length - 1]];
}

// The trim round three sides of a doorway standing on `foot`, its outer corners rounded: a path for
// moulding, from the foot of one jamb over the head to the foot of the other.
const surround = (a0, a1, foot, head) => (d) => {
  const turn = (a, from) => [0, 1, 2, 3, 4].map((i) => {
    const t = from - (i / 4) * (PI / 2);
    return [a + Math.max(d, 0) * Math.cos(t), head + Math.max(d, 0) * Math.sin(t)];
  });
  return [[a0 - d, foot], ...turn(a0, PI), ...turn(a1, PI / 2), [a1 + d, foot]];
};
// A trim's section `wide` and `proud`, both its edges rolled.
const trim = (wide, proud, r) => [[0, 0], [0, proud - r], [r * 0.3, proud - r * 0.3], [r, proud], [wide - r, proud], [wide - r * 0.3, proud - r * 0.3], [wide, proud - r], [wide, 0]];

///////////////
// The room
///////////////

// The outline of the window at z, as a path for moulding.
const windowRing = (z) => (d) => rounded(z, (SILL + HEAD) / 2, WIN.half + d, (HEAD - SILL) / 2 + d, WIN.r + d, 5);

// The shell: the lined walls, the door cut through the inboard one, the bulkheads and the ceiling,
// the floor and the runner, the kick strips, the frames and the beams.
function shell(b) {
  const holes = LAYOUT.cabinWindows.map((z) => windowRing(z)(0));
  // Outboard, the windows cut through it; forward of the taper it angles in with the hull.
  sheet(b.lining, [[AFT, MAIN], [TAPER, MAIN], [TAPER, CEIL], [AFT, CEIL]], holes, (z, y) => [OUT0, y, z], [-1, 0, 0]);
  quad(b.lining, [[OUT0, MAIN, TAPER], [OUT(FORE), MAIN, FORE], [OUT(FORE), CEIL, FORE], [OUT0, CEIL, TAPER]], [-1, 0, 0]);
  // Inboard, the door notched out of its foot.
  sheet(b.lining, [[AFT, MAIN], [DZ[0], MAIN], [DZ[0], DTOP], [DZ[1], DTOP], [DZ[1], MAIN], [TAPER, MAIN], [TAPER, CEIL], [AFT, CEIL]], [], (z, y) => [IN0, y, z], [1, 0, 0]);
  quad(b.lining, [[IN0, MAIN, TAPER], [IN(FORE), MAIN, FORE], [IN(FORE), CEIL, FORE], [IN0, CEIL, TAPER]], [1, 0, 0]);
  // The aft bulkhead with the stowage door's opening, and the forward bulkhead.
  const [sx0, sx1, st] = [X - 0.35, X + 0.35, MAIN + 1.9];
  sheet(b.lining, [[IN0, MAIN], [sx0, MAIN], [sx0, st], [sx1, st], [sx1, MAIN], [OUT0, MAIN], [OUT0, CEIL], [IN0, CEIL]], [], (x, y) => [x, y, AFT], [0, 0, 1]);
  quad(b.lining, [[IN(FORE), MAIN, FORE], [OUT(FORE), MAIN, FORE], [OUT(FORE), CEIL, FORE], [IN(FORE), CEIL, FORE]], [0, 0, -1]);
  // The ceiling and the floor; the door's reveal through the hull's inner wall.
  const round = [[IN0, AFT], [OUT0, AFT], [OUT0, TAPER], [OUT(FORE), FORE], [IN(FORE), FORE], [IN0, TAPER]];
  plate(b.lining, round, CEIL, -1);
  plate(b.floor, round, MAIN, 1);
  quad(b.plain, [[WALL, MAIN, DZ[0]], [IN0, MAIN, DZ[0]], [IN0, DTOP, DZ[0]], [WALL, DTOP, DZ[0]]], [0, 0, 1]);
  quad(b.plain, [[WALL, MAIN, DZ[1]], [IN0, MAIN, DZ[1]], [IN0, DTOP, DZ[1]], [WALL, DTOP, DZ[1]]], [0, 0, -1]);
  quad(b.plain, [[WALL, DTOP, DZ[0]], [IN0, DTOP, DZ[0]], [IN0, DTOP, DZ[1]], [WALL, DTOP, DZ[1]]], [0, -1, 0]);
  // The runner down the aisle and in from the door, and its binding.
  const [r0, r1] = [X - 0.42, X + 0.42];
  plate(b.carpet, [[r0, AFT + 0.12], [r1, AFT + 0.12], [r1, FORE - 0.12], [r0, FORE - 0.12], [r0, DZ[1] - 0.04], [IN0, DZ[1] - 0.04], [IN0, DZ[0] + 0.04], [r0, DZ[0] + 0.04]], MAIN + 0.004, 1);
  for (const [x, z0, z1] of [[r0, AFT + 0.12, DZ[0] + 0.04], [r0, DZ[1] - 0.04, FORE - 0.12], [r1, AFT + 0.12, FORE - 0.12]]) cube(b.kick, 0.03, 0.01, z1 - z0, x, MAIN + 0.005, (z0 + z1) / 2, ['-v']);
  // The seats' floor tracks, two under each column of seats, broken at the door.
  const R = LAYOUT.rows;
  for (const sx of LAYOUT.seat.at) for (const dx of [-0.2, 0.2]) for (const [z0, z1] of [[R[0] - 0.45, R[2] + 0.4], [R[3] - 0.45, R[R.length - 1] + 0.4]]) {
    cube(b.kick, 0.04, 0.012, z1 - z0, sx + dx, MAIN + 0.006, (z0 + z1) / 2, ['-v']);
  }
  // Kick strips along the feet of the walls.
  cube(b.kick, 0.012, 0.11, TAPER - AFT, OUT0 - 0.006, MAIN + 0.055, (AFT + TAPER) / 2, ['-v']);
  for (const [z0, z1] of [[AFT, DZ[0] - 0.07], [DZ[1] + 0.07, TAPER]]) cube(b.kick, 0.012, 0.11, z1 - z0, IN0 + 0.006, MAIN + 0.055, (z0 + z1) / 2, ['-v']);
  // The ring frames: ribs up both walls under the bins, beams across the ceiling between them, each one
  // section: a web, and a wider lip along its room edge with its edges rolled.
  const low = MAIN + 0.11;
  const high = BIN[0][1];
  const flange = (web, deep) => [[-web, 0], [-web, deep - 0.01], [-0.072, deep - 0.008], [-0.075, deep - 0.004], [-0.071, deep], [0.071, deep], [0.075, deep - 0.004], [0.072, deep - 0.008], [web, deep - 0.01], [web, 0]];
  for (const z of FRAMES) {
    const [i, o] = [IN(z), OUT(z)];
    const byDoor = z > DZ[0] - 0.1 && z < DZ[1] + 0.1;
    const up = (d) => [[low, d], [high, d]];
    soft(b.beam, (heap) => moulding(heap, up, flange(0.04, 0.044), (y, dz, h) => [o - h, y, z + dz], false));
    if (!byDoor) soft(b.beam, (heap) => moulding(heap, up, flange(0.04, 0.044), (y, dz, h) => [i + h, y, z + dz], false));
    // Over the door, where no bins hide its end, the beam runs on to the wall.
    const over = (d) => [[byDoor ? i : i + 0.3, d], [o - 0.3, d]];
    soft(b.beam, (heap) => moulding(heap, over, flange(0.045, BEAM + 0.008), (x, dz, h) => [x, CEIL - h, z + dz], false));
  }
  // Two pale stripes down the runner, inside its binding.
  for (const x of [X - 0.33, X + 0.33]) cube(b.plain, 0.025, 0.006, FORE - AFT - 0.5, x, MAIN + 0.007, (AFT + FORE) / 2, ['-v']);
}

// The windows down the outboard flank: each a reveal through the wall, a bezel round it on the wall's
// face, a pane at the back of the reveal that looks out (outside.js), a shade in front of the pane
// that pulls down, and a box to point at it by.
function windows(zone, b, m) {
  const panes = bin();
  const shades = bin();
  const follow = [];                                          // each corner of the shades: [its window, whether it moves with the shade's foot]
  const yc = (SILL + HEAD) / 2;
  // The bezel's section, from the wall's opening over its crown to its foot on the lining.
  const bezel = [[0, -0.012], [0, 0.004], [0.004, 0.012], [0.012, 0.016], [0.028, 0.015], [0.039, 0.009], [0.045, 0]];
  LAYOUT.cabinWindows.forEach((z, w) => {
    const ring = windowRing(z);
    const place = (zz, y, h) => [OUT0 - h, y, zz];
    soft(b.plain, (heap) => moulding(heap, ring, [[0, -WIN.deep], [0, -0.012]], place));
    soft(b.frame, (heap) => moulding(heap, ring, bezel, place));
    sheet(panes, ring(0), [], (zz, y) => [OUT0 + WIN.deep - 0.01, y, zz], [-1, 0, 0]);
    // The shade, rolled up in the head of the reveal, and the hem and the grip at its foot.
    const before = shades.position.length / 3;
    const [top, foot, x] = [HEAD - 0.01, HEAD - 0.03, OUT0 + 0.06];
    quad(shades, [[x, foot, z - WIN.half + 0.005], [x, foot, z + WIN.half - 0.005], [x, top, z + WIN.half - 0.005], [x, top, z - WIN.half + 0.005]], [-1, 0, 0]);
    const hem = shades.position.length / 3;
    panel(shades, [x, foot + 0.012, z], [Z3, Y3, [-1, 0, 0]], WIN.half - 0.006, 0.013, { rise: 0.012, bevel: 0.006, r: 0.012, steps: 2, turn: 1 });
    panel(shades, [x - 0.01, foot + 0.012, z], [Z3, Y3, [-1, 0, 0]], 0.045, 0.009, { rise: 0.016, bevel: 0.006, r: 0.008, steps: 2 });
    for (let k = before; k < shades.position.length / 3; k += 1) follow.push([w, k >= hem || Math.abs(shades.position[k * 3 + 1] - foot) < 1e-6]);
    hitBox(zone, `twinhull-cabin-shade-${w + 1}`, 0.14, HEAD - SILL + 0.12, 2 * WIN.half + 0.12, OUT0 - 0.05, yc, z);
  });
  const glass = mesh(zone, panes, m.pane, 'twinhull-cabin-windows');
  glass.userData.outside = 'window';
  const made = mesh(zone, shades, m.shade, 'twinhull-cabin-shades');
  const base = Float32Array.from(made.geometry.attributes.position.array);
  return { mesh: made, base, follow, drop: FOUND.slice(), from: FOUND.slice(), to: FOUND.slice(), clicks: FOUND.map(() => 0) };
}

// Each shade down to its drop.
function drawShades(shades) {
  const position = shades.mesh.geometry.attributes.position;
  shades.follow.forEach(([w, moves], k) => {
    if (moves) position.array[k * 3 + 1] = shades.base[k * 3 + 1] - shades.drop[w];
  });
  position.needsUpdate = true;
  shades.mesh.geometry.computeBoundingSphere();
}

// The overhead bins down both walls: the bin's section run along the wall, its lip and its ends
// rolled over, a moulded door between each two frames with a dark gap round it, a latch in each door,
// the row numbers over the seats, and a grab rail under the lip that turns up into it at its ends.
function bins(b) {
  const [[fd0, fy0], [fd1, fy1]] = [BIN[2], BIN[3]];
  const section = filleted(BIN, 0.035);
  const heart = [0.18, 4.9];                                  // the middle of the section, which its ends close toward
  for (const [side, runs] of [[1, BINS.out], [-1, BINS.in]]) {
    const wall = side > 0 ? OUT0 : IN0;
    const at = (d, y, z) => [wall - side * d, y, z];
    const along = norm([-side * (fd1 - fd0), fy1 - fy0, 0]);   // up the door face
    const out = norm([-side * (fy1 - fy0), -(fd1 - fd0), 0]);   // off the door face, toward the aisle
    const onFace = (t, z, off) => add(at(fd0 + (fd1 - fd0) * t, fy0 + (fy1 - fy0) * t, z), [out, off]);
    // The section drawn in by `by` metres, for the roll of an end; its foot stays on the wall.
    const drawn = (by) => section.map(([d, y]) => {
      const [dd, dy] = [heart[0] - d, heart[1] - y];
      const k = by / Math.hypot(dd, dy);
      return [d < 0.01 ? d : d + dd * k, y + dy * k];
    });
    for (const [z0, z1] of runs) {
      const R = 0.02;
      const roll = [[0, R], [R * 0.3, R * 0.3], [R, 0]];        // [in from the end, drawn in]
      const rings = [...(z0 <= AFT + 1e-6 ? [[z0, 0]] : roll.map(([l, by]) => [z0 + l, by])), ...roll.slice().reverse().map(([l, by]) => [z1 - l, by])];
      soft(b.bins, (heap) => {
        for (let k = 1; k < rings.length; k += 1) {
          const [[za, ia], [zb, ib]] = [rings[k - 1], rings[k]];
          const [p, q] = [drawn(ia), drawn(ib)];
          for (let i = 1; i < section.length; i += 1) {
            const [dd, dy] = [section[i][0] - section[i - 1][0], section[i][1] - section[i - 1][1]];
            const l = Math.hypot(dd, dy) || 1;
            const facing = [(-side * dy * (zb - za)) / l, (-dd * (zb - za)) / l, ib - ia];
            quad(heap, [at(...p[i - 1], za), at(...p[i], za), at(...q[i], zb), at(...q[i - 1], zb)], facing);
          }
        }
        for (const [end, f] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
          if (!end[1]) continue;
          const cap = [...drawn(end[1]), [0, CEIL]];
          for (let i = 0; i < cap.length; i += 1) tri(heap, [at(...heart, end[0]), at(...cap[i], end[0]), at(...cap[(i + 1) % cap.length], end[0])], [0, 0, f]);
        }
      });
      // The doors between the frames, a gap at each, and a latch midway along each door.
      const seams = [z0, ...FRAMES.filter((z) => z > z0 + 0.2 && z < z1 - 0.2), z1];
      for (let k = 0; k < seams.length; k += 1) {
        if (k > 0 && k < seams.length - 1) block(b.dark, onFace(0.5, seams[k], 0.0015), [out, along, Z3], [0.0015, 0.178, 0.009]);
        if (k < seams.length - 1) {
          const [za, zb] = [seams[k] + (k ? 0.005 : 0.03), seams[k + 1] - (k < seams.length - 2 ? 0.005 : 0.03)];
          const mid = (seams[k] + seams[k + 1]) / 2;
          const face = [Z3, along, out];
          panel(b.bins, onFace(0.5, (za + zb) / 2, 0), face, (zb - za) / 2, 0.172, { rise: 0.012, bevel: 0.007, r: 0.03 });
          panel(b.dark, onFace(0.82, mid, 0.0115), face, 0.07, 0.019, { rise: 0.006, bevel: 0.004, r: 0.015, turn: 1 });
          panel(b.steel, onFace(0.815, mid, 0.017), face, 0.052, 0.01, { rise: 0.009, bevel: 0.005, r: 0.009, steps: 2 });
        }
      }
      // The grab rail under the lip, on stand-offs.
      const [rd, ry] = [0.36, 4.5];
      pipe(b.steel, [at(rd, BIN[0][1], z0 + 0.15), at(rd, ry, z0 + 0.15), at(rd, ry, z1 - 0.15), at(rd, BIN[0][1], z1 - 0.15)], 0.016, 12);
      const n = Math.max(1, Math.round((z1 - z0 - 0.3) / 1.8));
      for (let k = 0; k <= n; k += 1) {
        const z = z0 + 0.15 + ((z1 - z0 - 0.3) * k) / n;
        if (k && k < n) rod(b.steel, at(rd, ry, z), at(rd, BIN[0][1], z), 0.012, 10);
        lathe(b.steel, at(rd, BIN[0][1] - 0.008, z), at(rd, BIN[0][1], z), [[0, 0], [0, 0.024], [0.008, 0.028]], 12);
      }
    }
    // The row numbers on the door faces, each over its row's seat.
    LAYOUT.rows.forEach((z, i) => label(b.labels, onFace(0.3, z + 0.26, 0.011), out, along, 0.15, 0.075, AT.row(LAYOUT.rows.length - i), b.shell));
  }
}

// One airline seat facing forward, about [0, 0]: legs on the floor tracks, the pan and its
// cushion, the shell and the high back raked back with its headrest and a grab handle over the top,
// a tray table and a pocket on the back of the shell for the row behind, an armrest each side.
const RAKE = 0.24;
function seat(b) {
  const at = (lx, ly, lz) => [lx, MAIN + ly, lz];
  for (const s of [-0.2, 0.2]) {
    block(b.frame, at(s, 0.2, -0.03), UP, [0.022, 0.18, 0.026], ['-v', '+v']);
    block(b.steel, at(s, 0.016, 0.0), UP, [0.026, 0.016, 0.26], ['-v']);
  }
  block(b.steel, at(0, 0.34, -0.03), UP, [0.2, 0.02, 0.02], ['-u', '+u']);
  const flat = [X3, [0, 0, -1], Y3];
  panel(b.shell, at(0, 0.385, 0.02), flat, 0.26, 0.24, { rise: 0.05, bevel: 0.016, r: 0.05, steps: 2, turn: 1, back: true });
  // A cushion: crowned, its edge rolled well over, and the paler welt sewn round it.
  const cushion = (c, axes, hu, hv, how) => {
    panel(b.fabric, c, axes, hu, hv, { ...how });
    welt(b.welt, c, axes, hu, hv, how);
  };
  cushion(at(0, 0.432, 0.0425), flat, 0.235, 0.2525, { rise: 0.09, bevel: 0.04, r: 0.06, dome: 0.008 });
  const up = [0, Math.cos(RAKE), -Math.sin(RAKE)];
  const fwd = [0, Math.sin(RAKE), Math.cos(RAKE)];
  const aft = fwd.map((v) => -v);
  const [front, rear] = [[X3, up, fwd], [X3, up, aft]];
  const b0 = at(0, 0.5, -0.2);
  const back = (u, f) => add(b0, [up, u], [fwd, f]);
  panel(b.shell, back(0.31, -0.002), rear, 0.255, 0.31, { rise: 0.056, bevel: 0.02, r: 0.065, back: true });
  cushion(back(0.24, -0.005), front, 0.225, 0.22, { rise: 0.075, bevel: 0.035, r: 0.05, dome: 0.012 });
  cushion(back(0.535, -0.005), front, 0.21, 0.072, { rise: 0.095, bevel: 0.04, r: 0.045, dome: 0.008 });
  // On the back of the shell: the tray table, a raised field on it, its catch, and the pocket under it.
  panel(b.tray, back(0.36, -0.057), rear, 0.19, 0.14, { rise: 0.012, bevel: 0.005, r: 0.025, turn: 1 });
  panel(b.tray, back(0.36, -0.069), rear, 0.165, 0.115, { rise: 0.004, bevel: 0.003, r: 0.018, steps: 2, turn: 1 });
  panel(b.steel, back(0.515, -0.056), rear, 0.03, 0.011, { rise: 0.022, bevel: 0.005, r: 0.009, steps: 2, turn: 1 });
  panel(b.pocket, back(0.12, -0.056), rear, 0.2, 0.07, { rise: 0.012, bevel: 0.008, r: 0.02, dome: 0.008, steps: 2, turn: 1 });
  bar(b.pad, add(back(0.186, -0.068), [X3, -0.192]), add(back(0.186, -0.068), [X3, 0.192]), 0.007, 6);
  const top = (s, rise) => add(back(0.62, -0.03), [X3, s], [up, rise]);
  pipe(b.steel, [top(-0.11, -0.02), top(-0.11, 0.065), top(0.11, 0.065), top(0.11, -0.02)], 0.013, 10);
  for (const s of [-0.265, 0.265]) {
    panel(b.shell, at(s, 0.64, 0.0), flat, 0.024, 0.21, { rise: 0.042, bevel: 0.009, r: 0.022, steps: 2, turn: 1, back: true });
    panel(b.pad, at(s, 0.678, -0.01), flat, 0.03, 0.19, { rise: 0.026, bevel: 0.012, r: 0.028, steps: 2 });
    block(b.frame, at(s, 0.55, 0.18), UP, [0.018, 0.1, 0.02], ['-v', '+v']);
  }
}

// The seat, made once and set down at every place.
function seats(b) {
  const one = {};
  for (const name of ['frame', 'steel', 'shell', 'fabric', 'welt', 'tray', 'pocket', 'pad']) one[name] = bin();
  seat(one);
  for (const z of LAYOUT.rows) for (const x of LAYOUT.seat.at) {
    for (const [name, { position, normal, uv }] of Object.entries(one)) {
      for (let i = 0; i < position.length; i += 3) b[name].position.push(position[i] + x, position[i + 1], position[i + 2] + z);
      for (const v of normal) b[name].normal.push(v);
      for (const v of uv) b[name].uv.push(v);
    }
  }
}

// The fittings at the ends and by the door: the stowage door in the aft bulkhead, the fire
// extinguisher, the placards, the first-aid box, the door's frame, coaming and kick plates, the
// exit sign over it, and the duct along the ceiling.
function fittings(zone, b) {
  // The stowage door, shut, a little behind the aft bulkhead in its reveal.
  const [sx0, sx1, st] = [X - 0.35, X + 0.35, MAIN + 1.9];
  cube(b.locker, sx1 - sx0, st - MAIN, 0.03, X, (MAIN + st) / 2, AFT - 0.05, ['-w']);
  quad(b.plain, [[sx0, MAIN, AFT], [sx0, st, AFT], [sx0, st, AFT - 0.035], [sx0, MAIN, AFT - 0.035]], [1, 0, 0]);
  quad(b.plain, [[sx1, MAIN, AFT], [sx1, st, AFT], [sx1, st, AFT - 0.035], [sx1, MAIN, AFT - 0.035]], [-1, 0, 0]);
  quad(b.plain, [[sx0, st, AFT], [sx1, st, AFT], [sx1, st, AFT - 0.035], [sx0, st, AFT - 0.035]], [0, -1, 0]);
  soft(b.frame, (heap) => moulding(heap, surround(sx0, sx1, MAIN, st), trim(0.05, 0.02, 0.008), (x, y, h) => [x, y, AFT + h], false));
  panel(b.locker, [X, MAIN + 1.065, AFT - 0.036], UP, 0.29, 0.775, { rise: 0.01, bevel: 0.007, r: 0.05, steps: 4 });
  cube(b.kick, sx1 - sx0 - 0.04, 0.22, 0.008, X, MAIN + 0.12, AFT - 0.031, ['-w']);
  panel(b.steel, [sx1 - 0.09, MAIN + 1.0, AFT - 0.027], UP, 0.028, 0.07, { rise: 0.006, bevel: 0.004, r: 0.026 });
  pipe(b.steel, [[sx1 - 0.09, MAIN + 1.0, AFT - 0.024], [sx1 - 0.09, MAIN + 1.0, AFT + 0.03], [sx1 - 0.2, MAIN + 1.0, AFT + 0.03]], 0.012, 12);
  bar(b.steel, [sx1 - 0.14, MAIN + 1.0, AFT + 0.03], [sx1 - 0.215, MAIN + 1.0, AFT + 0.03], 0.0135, 12);
  label(b.labels, [X, MAIN + 1.45, AFT - 0.0265], [0, 0, 1], Y3, 0.36, 0.18, AT.stowage, b.steel);
  label(b.labels, [IN0 + 0.42, MAIN + 1.2, AFT], [0, 0, 1], Y3, 0.64, 0.4, AT.aft, b.frame);
  // The extinguisher on its bracket, outboard of the stowage door, and its sign.
  const [ex, ez] = [OUT0 - 0.4, AFT + 0.09];
  lathe(b.duct, [ex, MAIN + 0.42, ez], [ex, MAIN + 0.88, ez], [[0, 0], [0, 0.055], [0.01, 0.065], [0.4, 0.065], [0.425, 0.058], [0.445, 0.042], [0.455, 0.024], [0.455, 0]], 22);
  bar(b.dark, [ex, MAIN + 0.86, ez], [ex, MAIN + 0.94, ez], 0.022, 14);
  bar(b.dark, [ex + 0.01, MAIN + 0.925, ez], [ex + 0.1, MAIN + 0.9, ez + 0.02], 0.01);
  bar(b.dark, [ex + 0.01, MAIN + 0.945, ez], [ex + 0.1, MAIN + 0.955, ez + 0.02], 0.008);
  pipe(b.dark, [[ex, MAIN + 0.905, ez + 0.01], [ex + 0.06, MAIN + 0.88, ez + 0.06], [ex + 0.075, MAIN + 0.6, ez + 0.07], [ex + 0.06, MAIN + 0.5, ez + 0.07]], 0.011, 10);
  for (const y of [MAIN + 0.5, MAIN + 0.78]) {
    cube(b.steel, 0.16, 0.03, 0.03, ex, y, AFT + 0.02, ['-w']);
    lathe(b.steel, [ex, y - 0.014, ez], [ex, y + 0.014, ez], [[0, 0.064], [0, 0.067], [0.003, 0.069], [0.025, 0.069], [0.028, 0.067], [0.028, 0.064]], 22);
  }
  label(b.labels, [ex, MAIN + 1.15, AFT], [0, 0, 1], Y3, 0.28, 0.14, AT.fire, b.frame);
  // The forward bulkhead: the cabin plan and the first-aid box.
  label(b.labels, [X, MAIN + 1.2, FORE], [0, 0, -1], Y3, 0.72, 0.45, AT.fore, b.frame);
  const [ax, ay] = [X + 0.78, MAIN + 0.6];
  const facing = [[-1, 0, 0], Y3, [0, 0, -1]];
  panel(b.locker, [ax, ay, FORE], facing, 0.17, 0.21, { rise: 0.075, bevel: 0.004, r: 0.03, turn: 1 });
  panel(b.locker, [ax, ay, FORE - 0.078], facing, 0.17, 0.21, { rise: 0.042, bevel: 0.012, r: 0.03 });
  panel(b.steel, [ax, ay + 0.14, FORE - 0.119], facing, 0.03, 0.01, { rise: 0.018, bevel: 0.006, r: 0.009 });
  label(b.labels, [ax, ay - 0.03, FORE - 0.121], [0, 0, -1], Y3, 0.24, 0.18, AT.aid);
  // The door through the inner wall: its frame on the cabin's face, the coaming over the sill, the
  // kick plates low on each jamb, the placard aft of it and the exit sign over it.
  soft(b.frame, (heap) => moulding(heap, surround(DZ[0], DZ[1], MAIN, DTOP), trim(0.07, 0.024, 0.01), (z, y, h) => [IN0 + h, y, z], false));
  cube(b.kick, IN0 - WALL + 0.05, 0.024, 2 * DOOR.half, (WALL + IN0 + 0.05) / 2, MAIN + 0.012, DOOR.z, ['-v']);
  for (const z of [DZ[0] + 0.004, DZ[1] - 0.004]) cube(b.kick, IN0 - WALL, 0.24, 0.008, (WALL + IN0) / 2, MAIN + 0.12, z);
  label(b.labels, [IN0, MAIN + 1.3, DZ[0] - 0.33], [1, 0, 0], Y3, 0.4, 0.1, AT.door, b.shell);
  panel(b.steel, [IN0, DTOP + 0.13, DOOR.z], [[0, 0, -1], Y3, X3], 0.162, 0.062, { rise: 0.03, bevel: 0.007, r: 0.016 });
  sign(zone, 0.3, 0.1, (pen, w, h) => {
    pen.fillStyle = '#167A3E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#E8F5EC';
    pen.lineWidth = 3;
    pen.strokeRect(3, 3, w - 6, h - 6);
    words(pen, 'EXIT', w / 2, h / 2 + 1, w - 20, h * 0.72, { color: '#F2FFF6', track: 4 });
  }, { x: IN0 + 0.031, y: DTOP + 0.13, z: DOOR.z, ry: PI / 2, ppm: 400 }).name = 'twinhull-cabin-exit';
  // The insulated duct along the ceiling over the outboard bins, strapped at each frame.
  const [dx, dy] = [OUT0 - 0.5, CEIL - 0.1];
  const straps = [AFT, ...FRAMES.filter((f) => f < TAPER), TAPER];
  const puffed = [];
  for (let i = 1; i < straps.length; i += 1) {
    const [from, long] = [straps[i - 1] - AFT, straps[i] - straps[i - 1]];
    for (const [t, r] of [[0, 0.074], [0.12, 0.079], [0.5, 0.081], [0.88, 0.079]]) puffed.push([from + long * t, r]);
  }
  lathe(b.seat, [dx, dy, AFT], [dx, dy, TAPER], [...puffed, [TAPER - AFT, 0.074], [TAPER - AFT, 0]], 20);
  for (const z of straps.slice(1, -1)) lathe(b.steel, [dx, dy, z - 0.024], [dx, dy, z + 0.024], [[0, 0.076], [0.003, 0.084], [0.045, 0.084], [0.048, 0.076]], 20);
}

// The lamps: two warm domes at LAYOUT.cabinLamps with a light under each, and glowing strips along
// the ceiling's middle between the beams and along the bins' tops.
function lamps(zone, b) {
  const strips = bin();
  for (const [x, y, z] of DOMES) {
    const under = [x, CEIL - 1, z];
    lathe(b.steel, [x, CEIL, z], under, [[0, 0.18], [CEIL - y, 0.18], [CEIL - y + 0.01, 0.174], [CEIL - y + 0.014, 0.162], [CEIL - y + 0.01, 0.14], [CEIL - y + 0.002, 0.132]], 28);
    lathe(strips, [x, y, z], under, [[0, 0.134], [0.012, 0.118], [0.02, 0.08], [0.024, 0]], 28);
  }
  for (let i = 0; i < FRAMES.length - 1; i += 1) {
    const [z0, z1] = [FRAMES[i] + 0.1, FRAMES[i + 1] - 0.1];
    if (DOMES.some(([, , z]) => z > z0 - 0.2 && z < z1 + 0.2)) continue;
    // The strip's lens, crowned, in a moulded trim.
    const lens = (d) => rounded(0, 0, 0.05 + d, (z1 - z0) / 2 + d, 0.03 + d, 3);
    const c = [X, CEIL, (z0 + z1) / 2];
    panel(strips, c, [X3, Z3, [0, -1, 0]], 0.05, (z1 - z0) / 2, { rise: 0.012, bevel: 0.006, r: 0.03 });
    soft(b.frame, (heap) => moulding(heap, lens, trim(0.016, 0.018, 0.006), (p, q, h) => [c[0] + p, CEIL - h, c[2] + q]));
  }
  for (const [side, runs] of [[1, BINS.out], [-1, BINS.in]]) {
    const x = (side > 0 ? OUT0 : IN0) - side * 0.31;
    for (const [z0, z1] of runs) block(strips, [x, CEIL - 0.012, (z0 + z1) / 2], UP, [0.018, 0.006, (z1 - z0) / 2 - 0.05], ['+v']);
  }
  const glow = mesh(zone, strips, basic('#FFF0D2'), 'twinhull-cabin-lamps');
  const lights = DOMES.map(([x, y, z]) => {
    const light = new THREE.PointLight(LAMPS.cabin, LIT, 10, 1.4);
    light.position.set(x, y - 0.14, z);
    zone.add(light);
    return light;
  });
  return { glow, lights };
}

// The screens hung from the beams: a bezel with a picture each way, on two hangers.
function screens(zone, b) {
  const faces = bin();
  const [w, h, y] = [0.46, 0.26, CEIL - BEAM - 0.17];
  for (const [x, z] of SCREENS) {
    panel(b.dark, [x, y, z - 0.025], UP, w / 2 + 0.022, h / 2 + 0.022, { rise: 0.05, bevel: 0.008, r: 0.022, back: true });
    for (const f of [-1, 1]) panel(b.steel, [x, y + f * (h / 2 + 0.03), z - 0.035], UP, w / 2 + 0.035, 0.008, { rise: 0.07, bevel: 0.005, r: 0.007, steps: 2, turn: 1, back: true });
    for (const s of [-0.16, 0.16]) rod(b.steel, [x + s, y + h / 2 + 0.02, z], [x + s, CEIL - BEAM, z], 0.01, 10);
    for (const f of [-1, 1]) {
      const zz = z + f * 0.026;
      quad(faces, [[x - f * w / 2, y - h / 2, zz], [x + f * w / 2, y - h / 2, zz], [x + f * w / 2, y + h / 2, zz], [x - f * w / 2, y + h / 2, zz]], [0, 0, f]);
    }
  }
  const picture = canvasTex(512, 288, (pen, pw, ph) => drawScreen(pen, pw, ph, 'docked'));
  const made = mesh(zone, faces, new THREE.MeshBasicMaterial({ map: picture, toneMapped: false }), 'twinhull-cabin-screens');
  return { mesh: made, picture, phase: 'docked' };
}

export function build({ zones }) {
  const zone = zones.cabin;
  const s = surfaces();
  const m = materials();
  if (!m.labels) {
    m.labels = std('#FFFFFF', { rough: 0.55, metal: 0, flat: false });
    m.labels.map = canvasTex(...SHEET, drawSheet);
    wear(m.labels, { ...WORN, grime: 0.03, set: 'plastic', setScale: 0.3, setStrength: [0.3, 0.8, 0.8] });
  }
  const b = { lining: bin(), floor: bin(), fabric: bin(), welt: bin(), beam: bin(), bins: bin(), shell: bin(), tray: bin(), pocket: bin(), pad: bin(), labels: bin(), plain: bin(), frame: bin(), carpet: bin(), kick: bin(), locker: bin(), steel: bin(), dark: bin(), switch: bin(), duct: bin(), seat: bin() };
  shell(b);
  const shades = windows(zone, b, m);
  bins(b);
  seats(b);
  fittings(zone, b);
  const lit = lamps(zone, b);
  const shown = screens(zone, b);
  // The switch beside the door, as the bay's is: a grey box, its bat thrown up for on, a tell-tale
  // over it, its label under it, and a box to point at it by.
  const [wx, wy, wz] = SWITCH;
  const face = [[0, 0, -1], Y3, X3];
  panel(b.switch, [wx, wy, wz], face, 0.045, 0.06, { rise: 0.035, bevel: 0.009, r: 0.014, turn: 3 });
  panel(b.dark, [wx + 0.0345, wy - 0.01, wz], face, 0.015, 0.025, { rise: 0.0035, bevel: 0.002, r: 0.007 });
  label(b.labels, [wx - 0.004, wy - 0.1, wz], [1, 0, 0], Y3, 0.14, 0.035, AT.lights, b.shell);
  const batShape = new THREE.CapsuleGeometry(0.0065, 0.036, 4, 12);
  batShape.rotateZ(PI / 2);
  batShape.translate(0.0225, 0, 0);
  const bat = new THREE.Mesh(batShape, std('#2A2D30', { rough: 0.4, metal: 0.5, flat: false }));
  bat.position.set(wx + 0.038, wy - 0.01, wz);
  zone.add(bat);
  const tell = new THREE.Mesh(new THREE.CircleGeometry(0.009, 20), basic('#58E07A'));
  tell.position.set(wx + 0.0362, wy + 0.035, wz);
  tell.rotation.y = PI / 2;
  zone.add(tell);
  hitBox(zone, 'twinhull-cabin-light-switch', 0.14, 0.26, 0.24, wx + 0.05, wy - 0.02, wz);
  // Everything that stays put, one mesh to a material; kit.js's join merges the shared ones.
  const kinds = { lining: m.lining, floor: m.floor, fabric: m.fabric, welt: m.welt, beam: m.beam, bins: m.bins, shell: m.shell, tray: m.tray, pocket: m.pocket, pad: m.pad, labels: m.labels, plain: s.plain, frame: s.frame, carpet: s.carpet, kick: s.kick, locker: s.locker, steel: s.steel, dark: s.dark, switch: s.switch, duct: s.duct, seat: s.seat };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, kinds[name], `twinhull-cabin-${name}`);
  drawShades(shades);
  const made = { zone, shades, glow: lit.glow, lights: lit.lights, screens: shown, bat, tell, fill: fill(zone, FILL, '#DDE4EC', BOUNCE), lit: true, shown: null, clicks: 0 };
  lights(made, true);
  return made;
}

// The lamps as they should be: on while the switch is up and the flight deck's switch (cockpit.js,
// which marks the zone lampsOff) has not put the lamps below decks out.
const burning = (own) => own.lit && !own.zone?.userData.lampsOff;
function apply(own) {
  const on = burning(own);
  own.shown = on;
  for (const light of own.lights) light.intensity = on ? LIT : 0;
  own.glow?.material.color.set(on ? '#FFF0D2' : '#4A463F');
  if (own.fill) own.fill.intensity = on ? FILL : FILL * 0.35;
  if (own.bat) own.bat.rotation.z = own.lit ? 0.5 : -0.5;
  own.tell?.material.color.set(own.lit ? '#58E07A' : '#3A2E12');
}

// The cabin's switch up or down: the two lights, the domes and strips, the fill, and the bat.
export function lights(own, on) {
  if (!own?.lights) return;
  own.lit = !!on;
  apply(own);
}

export const controls = [
  {
    id: 'cabin-lights',
    part: 'twinhull-cabin-light-switch',
    kind: 'switch',
    label: 'Cabin lights: on or off',
    tip: (own) => (own?.lit === false ? 'Cabin lights: off, switch on' : 'Cabin lights: on, switch off'),
    seconds: 0.2,
    move: (p, own, state) => {
      if (!own?.lights || state.count === own.clicks) return;
      own.clicks = state.count;
      lights(own, !own.lit);
    },
  },
  ...LAYOUT.cabinWindows.map((z, w) => ({
    id: `cabin-shade-${w + 1}`,
    part: `twinhull-cabin-shade-${w + 1}`,
    kind: 'shade',
    label: 'Window shade: pull down or push up',
    seconds: 0.8,
    move: (p, own, state) => {
      const shades = own?.shades;
      if (!shades) return;
      if (state.count !== shades.clicks[w]) {
        shades.clicks[w] = state.count;
        shades.from[w] = shades.drop[w];
        shades.to[w] = shades.drop[w] > SHUT * 0.5 ? 0.03 : SHUT;
      }
      shades.drop[w] = shades.from[w] + (shades.to[w] - shades.from[w]) * ease(0, 1, p);
      drawShades(shades);
    },
  })),
];

// The fill on only while the owner is in the cabin; the lamps put out or on again when the flight
// deck's switch is thrown; the screens redrawn when the flight moves on.
export function idle(t, own, drive = {}) {
  if (!own?.screens) return;
  gate({ cabin: own.fill }, drive);
  if (burning(own) !== own.shown) apply(own);
  const phase = TOLD[drive.phase] ? drive.phase : 'docked';
  if (phase === own.screens.phase) return;
  own.screens.phase = phase;
  const { picture } = own.screens;
  drawScreen(picture.image.getContext('2d'), picture.image.width, picture.image.height, phase);
  picture.needsUpdate = true;
}

export function cockpit() {
  return {};
}
