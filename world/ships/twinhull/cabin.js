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
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, BRIDGE, MAIN, CEIL, hullInside } from './plan.js';
import { COLOURS, LAMPS, FACE, bin, quad, block, cube, rod, pipe, disc, plate, mesh, hitBox, painted, surfaces, fill, gate, hash, ease } from './kit.js';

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
let own = null;
function materials() {
  if (own) return own;
  own = {
    lining: painted(drawLining, [256, 256], { rough: 0.72, metal: 0.04, metre: true }),
    floor: painted(drawFloor, [256, 256], { rough: 0.6, metal: 0.05, metre: true }),
    fabric: painted(drawFabric, [128, 128], { rough: 0.95, metal: 0 }),
    shade: std('#D8D2C2', { rough: 0.8, metal: 0 }),
    pane: basic('#9DB7CB', { opacity: 0.3, depthWrite: false }),
    beam: std('#D6D3CA', { rough: 0.7, metal: 0.05, emissive: '#3E3C36' }),  // lifted, so their undersides read under lamps hung lower
    shell: std('#5B6169', { rough: 0.5, metal: 0.05 }),         // the seats' charcoal plastic (frame 34)
    tray: std('#8D939B', { rough: 0.6, metal: 0.05 }),
    pocket: std('#33373D', { rough: 0.92, metal: 0 }),
    pad: std('#3D4148', { rough: 0.85, metal: 0 }),
    labels: null,
  };
  return own;
}

// One metre of the wall lining: pale padded panels, their seams, and a faint dimpled weave (frames 34, 35).
function drawLining(pen, w, h) {
  pen.fillStyle = '#E4E2DA';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 116, 104, 0.18)';
  for (let i = 0; i < 16; i += 1) for (let k = 0; k < 16; k += 1) {
    pen.beginPath();
    pen.arc((i + 0.5 + (k % 2) * 0.5) * (w / 16), (k + 0.5) * (h / 16), 1.6, 0, PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(70, 68, 60, 0.32)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
  pen.fillRect(0, 3, w, 1);
  for (let i = 0; i < 30; i += 1) {
    pen.fillStyle = 'rgba(90, 84, 70, 0.07)';
    pen.fillRect(w * hash(i + 41), h * hash(i + 77), 3 + 18 * hash(i + 9), 1.5);
  }
}

// One metre of the cabin's floor: beige speckled resin (frame 34).
function drawFloor(pen, w, h) {
  pen.fillStyle = COLOURS.beige;
  pen.fillRect(0, 0, w, h);
  const flecks = ['#8E7F62', '#D2C4A4', '#6E6250', '#C7B894'];
  for (let i = 0; i < 1400; i += 1) {
    pen.fillStyle = flecks[i % 4];
    pen.fillRect(w * hash(i * 3 + 1), h * hash(i * 3 + 2), 1 + 2 * hash(i * 3 + 3), 1 + 2 * hash(i * 7 + 5));
  }
  pen.fillStyle = 'rgba(60, 50, 36, 0.25)';
  pen.fillRect(0, 0, w, 1);
  pen.fillRect(0, 0, 1, h);
}

// Seat cloth: dark blue with a small fleck and a paler welt round each panel's edge (frame 34).
function drawFabric(pen, w, h) {
  pen.fillStyle = '#233C66';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(90, 120, 170, 0.35)' : 'rgba(10, 16, 28, 0.5)';
    pen.fillRect(w * hash(i + 501), h * hash(i + 733), 2, 2);
  }
  pen.strokeStyle = '#5A7BAA';
  pen.lineWidth = 5;
  pen.strokeRect(3, 3, w - 6, h - 6);
  pen.strokeStyle = 'rgba(8, 12, 20, 0.6)';
  pen.lineWidth = 2;
  pen.strokeRect(8, 8, w - 16, h - 16);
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
// showing a region of the sheet.
function label(into, c, n, up, w, h, region) {
  const right = norm(cross(n.map((v) => -v), up));
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => add(c, [right, (i * w) / 2], [up, (k * h) / 2]));
  quad(into, corners, n, uvOf(region));
}

///////////////
// The room
///////////////

// The shell: the lined walls, the door cut through the inboard one, the bulkheads and the ceiling,
// the floor and the runner, the kick strips, the frames and the beams.
function shell(b) {
  const holes = LAYOUT.cabinWindows.map((z) => rounded(z, (SILL + HEAD) / 2, WIN.half, (HEAD - SILL) / 2, WIN.r));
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
  // The ring frames: ribs up both walls under the bins, beams across the ceiling between them.
  const low = MAIN + 0.11;
  const high = BIN[0][1];
  for (const z of FRAMES) {
    const [i, o] = [IN(z), OUT(z)];
    block(b.frame, [o - 0.018, (low + high) / 2, z], UP, [0.018, (high - low) / 2, 0.04], ['-v', '+v']);
    if (z < DZ[0] - 0.1 || z > DZ[1] + 0.1) block(b.frame, [i + 0.018, (low + high) / 2, z], UP, [0.018, (high - low) / 2, 0.04], ['-v', '+v']);
    block(b.beam, [(i + o) / 2, CEIL - BEAM / 2, z], UP, [(o - i) / 2 - 0.3, BEAM / 2, 0.045], ['+v']);
    // The frames' inner flanges: a wider lip along the web's room edge, up each wall and under the beam.
    cube(b.beam, 0.008, high - low, 0.15, o - 0.04, (low + high) / 2, z, ['-u']);
    if (z < DZ[0] - 0.1 || z > DZ[1] + 0.1) cube(b.beam, 0.008, high - low, 0.15, i + 0.04, (low + high) / 2, z, ['-u']);
    cube(b.beam, o - i - 0.6, 0.008, 0.15, (i + o) / 2, CEIL - BEAM - 0.004, z, ['-v']);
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
  LAYOUT.cabinWindows.forEach((z, w) => {
    const ring = rounded(z, yc, WIN.half, (HEAD - SILL) / 2, WIN.r);
    const outer = rounded(z, yc, WIN.half + 0.045, (HEAD - SILL) / 2 + 0.045, WIN.r + 0.045);
    for (let i = 0; i < ring.length; i += 1) {
      const [a, c] = [ring[i], ring[(i + 1) % ring.length]];
      const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      quad(b.plain, [[OUT0, a[1], a[0]], [OUT0 + WIN.deep, a[1], a[0]], [OUT0 + WIN.deep, c[1], c[0]], [OUT0, c[1], c[0]]], [0, yc - mid[1], z - mid[0]]);
      const [p, q] = [outer[i], outer[(i + 1) % outer.length]];
      quad(b.frame, [[OUT0 - 0.012, a[1], a[0]], [OUT0 - 0.012, p[1], p[0]], [OUT0 - 0.012, q[1], q[0]], [OUT0 - 0.012, c[1], c[0]]], [-1, 0, 0]);
    }
    sheet(panes, ring, [], (zz, y) => [OUT0 + WIN.deep - 0.01, y, zz], [-1, 0, 0]);
    // The shade, rolled up in the head of the reveal, and the grip at its foot.
    const before = shades.position.length / 3;
    const [top, foot, x] = [HEAD - 0.01, HEAD - 0.03, OUT0 + 0.06];
    quad(shades, [[x, foot, z - WIN.half + 0.005], [x, foot, z + WIN.half - 0.005], [x, top, z + WIN.half - 0.005], [x, top, z - WIN.half + 0.005]], [-1, 0, 0]);
    const grip = shades.position.length / 3;
    block(shades, [x - 0.012, foot + 0.012, z], UP, [0.012, 0.01, 0.045], ['+u']);
    for (let k = before; k < shades.position.length / 3; k += 1) follow.push([w, k >= grip || Math.abs(shades.position[k * 3 + 1] - foot) < 1e-6]);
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

// The overhead bins down both walls: the bin's section run along the wall, its ends capped, the seams
// between its doors at each frame, a latch on each door, the row numbers over the seats, and a grab
// rail under the lip.
function bins(b) {
  const [[fd0, fy0], [fd1, fy1]] = [BIN[2], BIN[3]];
  for (const [side, runs] of [[1, BINS.out], [-1, BINS.in]]) {
    const wall = side > 0 ? OUT0 : IN0;
    const at = (d, y, z) => [wall - side * d, y, z];
    const along = norm([-side * (fd1 - fd0), fy1 - fy0, 0]);   // up the door face
    const out = norm([-side * (fy1 - fy0), -(fd1 - fd0), 0]);   // off the door face, toward the aisle
    const onFace = (t, z, off) => add(at(fd0 + (fd1 - fd0) * t, fy0 + (fy1 - fy0) * t, z), [out, off]);
    for (const [z0, z1] of runs) {
      for (let i = 0; i < BIN.length - 1; i += 1) {
        const [[d0, y0], [d1, y1]] = [BIN[i], BIN[i + 1]];
        quad(b.locker, [at(d0, y0, z0), at(d1, y1, z0), at(d1, y1, z1), at(d0, y0, z1)], [-side * (y1 - y0), -(d1 - d0), 0]);
      }
      for (const [z, f] of [[z0, -1], [z1, 1]]) {
        if (z <= AFT + 1e-6) continue;
        const cap = [...BIN, [0, CEIL]];
        for (let i = 1; i < cap.length - 1; i += 1) tri(b.locker, [at(...cap[0], z), at(...cap[i], z), at(...cap[i + 1], z)], [0, 0, f]);
      }
      // A seam at each frame, and a latch midway along each door.
      const seams = [z0, ...FRAMES.filter((z) => z > z0 + 0.2 && z < z1 - 0.2), z1];
      for (let k = 0; k < seams.length; k += 1) {
        if (k > 0 && k < seams.length - 1) block(b.dark, onFace(0.5, seams[k], 0.002), [out, along, Z3], [0.003, 0.2, 0.006]);
        if (k < seams.length - 1) {
          const mid = (seams[k] + seams[k + 1]) / 2;
          block(b.dark, onFace(0.82, mid, 0.01), [out, along, Z3], [0.01, 0.018, 0.07]);
          block(b.steel, onFace(0.82, mid, 0.022), [out, along, Z3], [0.004, 0.008, 0.05]);
        }
      }
      // The grab rail under the lip, on stand-offs.
      const [rd, ry] = [0.36, 4.5];
      pipe(b.steel, [at(rd, ry, z0 + 0.15), at(rd, ry, z1 - 0.15)], 0.016, 6);
      const n = Math.max(1, Math.round((z1 - z0 - 0.3) / 1.8));
      for (let k = 0; k <= n; k += 1) {
        const z = z0 + 0.15 + ((z1 - z0 - 0.3) * k) / n;
        rod(b.steel, at(rd, ry, z), at(rd, BIN[0][1], z), 0.012, 5);
      }
    }
    // The row numbers on the door faces, each over its row's seat.
    LAYOUT.rows.forEach((z, i) => label(b.labels, onFace(0.3, z + 0.26, 0.006), out, along, 0.15, 0.075, AT.row(LAYOUT.rows.length - i)));
  }
}

// One airline seat facing forward, its middle at [x, z]: legs on the floor tracks, the pan and its
// cushion, the shell and the high back raked back with its headrest and a grab handle over the top,
// a tray table and a pocket on the back of the shell for the row behind, an armrest each side.
const RAKE = 0.24;
function seat(b, x, z) {
  const at = (lx, ly, lz) => [x + lx, MAIN + ly, z + lz];
  for (const s of [-0.2, 0.2]) {
    block(b.frame, at(s, 0.2, -0.03), UP, [0.022, 0.18, 0.026], ['-v']);
    block(b.steel, at(s, 0.016, 0.0), UP, [0.026, 0.016, 0.26], ['-v']);
  }
  block(b.steel, at(0, 0.34, -0.03), UP, [0.2, 0.02, 0.02], ['-u', '+u']);
  block(b.shell, at(0, 0.41, 0.02), UP, [0.26, 0.025, 0.24]);
  block(b.fabric, at(0, 0.48, 0.03), UP, [0.235, 0.045, 0.23], ['-v']);
  rod(b.fabric, at(-0.235, 0.47, 0.25), at(0.235, 0.47, 0.25), 0.045, 6);
  const up = [0, Math.cos(RAKE), -Math.sin(RAKE)];
  const fwd = [0, Math.sin(RAKE), Math.cos(RAKE)];
  const axes = [X3, up, fwd];
  const b0 = at(0, 0.5, -0.2);
  const back = (u, f) => add(b0, [up, u], [fwd, f]);
  block(b.shell, back(0.31, -0.03), axes, [0.255, 0.31, 0.028]);
  block(b.fabric, back(0.25, 0.035), axes, [0.225, 0.23, 0.04], ['-w']);
  block(b.fabric, back(0.53, 0.05), axes, [0.21, 0.075, 0.05], ['-w']);
  block(b.tray, back(0.36, -0.062), axes, [0.19, 0.14, 0.006], ['+w']);
  block(b.steel, back(0.515, -0.07), axes, [0.03, 0.01, 0.008], ['+w']);
  block(b.pocket, back(0.12, -0.064), axes, [0.2, 0.07, 0.01], ['+w']);
  const top = (s, rise) => add(back(0.62, -0.02), [X3, s], [up, rise]);
  pipe(b.steel, [top(-0.11, -0.01), top(-0.11, 0.065), top(0.11, 0.065), top(0.11, -0.01)], 0.013, 5);
  for (const s of [-0.265, 0.265]) {
    block(b.shell, at(s, 0.66, 0.0), UP, [0.024, 0.02, 0.21]);
    block(b.pad, at(s, 0.692, -0.01), UP, [0.03, 0.012, 0.19], ['-v']);
    block(b.frame, at(s, 0.55, 0.18), UP, [0.02, 0.095, 0.02], ['-v', '+v']);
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
  for (const [w, h, x, y] of [[0.05, st - MAIN + 0.05, sx0 - 0.025, (MAIN + st) / 2], [0.05, st - MAIN + 0.05, sx1 + 0.025, (MAIN + st) / 2], [sx1 - sx0 + 0.1, 0.05, X, st + 0.025]]) cube(b.frame, w, h, 0.02, x, y, AFT + 0.01, ['-w']);
  cube(b.kick, sx1 - sx0 - 0.04, 0.22, 0.008, X, MAIN + 0.12, AFT - 0.031, ['-w']);
  rod(b.steel, [sx1 - 0.07, MAIN + 1.0, AFT - 0.03], [sx1 - 0.07, MAIN + 1.0, AFT + 0.03], 0.012, 6);
  rod(b.steel, [sx1 - 0.07, MAIN + 1.0, AFT + 0.03], [sx1 - 0.2, MAIN + 1.0, AFT + 0.03], 0.014, 6);
  label(b.labels, [X, MAIN + 1.45, AFT - 0.033], [0, 0, 1], Y3, 0.36, 0.18, AT.stowage);
  label(b.labels, [IN0 + 0.42, MAIN + 1.2, AFT + 0.004], [0, 0, 1], Y3, 0.64, 0.4, AT.aft);
  // The extinguisher on its bracket, outboard of the stowage door, and its sign.
  const [ex, ez] = [OUT0 - 0.4, AFT + 0.09];
  rod(b.duct, [ex, MAIN + 0.42, ez], [ex, MAIN + 0.86, ez], 0.065, 10);
  disc(b.duct, [ex, MAIN + 0.86, ez], [0, 1, 0], 0.065, 10);
  rod(b.dark, [ex, MAIN + 0.86, ez], [ex, MAIN + 0.94, ez], 0.022, 6);
  rod(b.dark, [ex + 0.02, MAIN + 0.92, ez], [ex + 0.09, MAIN + 0.9, ez + 0.02], 0.01, 5);
  pipe(b.dark, [[ex + 0.06, MAIN + 0.91, ez + 0.06], [ex + 0.075, MAIN + 0.6, ez + 0.07], [ex + 0.06, MAIN + 0.5, ez + 0.07]], 0.011, 5);
  for (const y of [MAIN + 0.5, MAIN + 0.78]) cube(b.steel, 0.16, 0.03, 0.03, ex, y, AFT + 0.02, ['-w']);
  label(b.labels, [ex, MAIN + 1.15, AFT + 0.004], [0, 0, 1], Y3, 0.28, 0.14, AT.fire);
  // The forward bulkhead: the cabin plan and the first-aid box.
  label(b.labels, [X, MAIN + 1.2, FORE - 0.004], [0, 0, -1], Y3, 0.72, 0.45, AT.fore);
  const [ax, ay] = [X + 0.78, MAIN + 0.6];
  cube(b.locker, 0.34, 0.42, 0.12, ax, ay, FORE - 0.06, ['+w']);
  cube(b.steel, 0.06, 0.02, 0.02, ax, ay + 0.14, FORE - 0.13, ['+w']);
  label(b.labels, [ax, ay - 0.03, FORE - 0.121], [0, 0, -1], Y3, 0.24, 0.18, AT.aid);
  // The door through the inner wall: its frame on the cabin's face, the coaming over the sill, the
  // kick plates low on each jamb, the placard aft of it and the exit sign over it.
  for (const [w, h, z, y] of [[0.07, DOOR.high + 0.07, DZ[0] - 0.035, MAIN + (DOOR.high + 0.07) / 2], [0.07, DOOR.high + 0.07, DZ[1] + 0.035, MAIN + (DOOR.high + 0.07) / 2], [2 * DOOR.half + 0.14, 0.07, DOOR.z, DTOP + 0.035]]) cube(b.frame, 0.024, h, w, IN0 + 0.012, y, z, ['-u']);
  cube(b.kick, IN0 - WALL + 0.05, 0.024, 2 * DOOR.half, (WALL + IN0 + 0.05) / 2, MAIN + 0.012, DOOR.z, ['-v']);
  for (const z of [DZ[0] + 0.004, DZ[1] - 0.004]) cube(b.kick, IN0 - WALL, 0.24, 0.008, (WALL + IN0) / 2, MAIN + 0.12, z);
  label(b.labels, [IN0 + 0.004, MAIN + 1.3, DZ[0] - 0.33], [1, 0, 0], Y3, 0.4, 0.1, AT.door);
  sign(zone, 0.3, 0.1, (pen, w, h) => {
    pen.fillStyle = '#167A3E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#E8F5EC';
    pen.lineWidth = 3;
    pen.strokeRect(3, 3, w - 6, h - 6);
    words(pen, 'EXIT', w / 2, h / 2 + 1, w - 20, h * 0.72, { color: '#F2FFF6', track: 4 });
  }, { x: IN0 + 0.012, y: DTOP + 0.11, z: DOOR.z, ry: PI / 2, ppm: 400 }).name = 'twinhull-cabin-exit';
  // The insulated duct along the ceiling over the outboard bins, strapped at each frame.
  const [dx, dy] = [OUT0 - 0.5, CEIL - 0.1];
  rod(b.seat, [dx, dy, AFT], [dx, dy, TAPER], 0.075, 8);
  for (const z of FRAMES.filter((f) => f < TAPER)) rod(b.steel, [dx, dy, z - 0.02], [dx, dy, z + 0.02], 0.082, 8);
}

// The lamps: two warm domes at LAYOUT.cabinLamps with a light under each, and glowing strips along
// the ceiling's middle between the beams and along the bins' tops.
function lamps(zone, b) {
  const strips = bin();
  for (const [x, y, z] of DOMES) {
    disc(b.steel, [x, y - 0.002, z], [0, -1, 0], 0.18, 12);
    disc(strips, [x, y - 0.012, z], [0, -1, 0], 0.13, 12);
  }
  for (let i = 0; i < FRAMES.length - 1; i += 1) {
    const [z0, z1] = [FRAMES[i] + 0.1, FRAMES[i + 1] - 0.1];
    if (DOMES.some(([, , z]) => z > z0 - 0.2 && z < z1 + 0.2)) continue;
    block(strips, [X, CEIL - 0.008, (z0 + z1) / 2], UP, [0.05, 0.006, (z1 - z0) / 2], ['+v']);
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
    cube(b.dark, w + 0.04, h + 0.04, 0.05, x, y, z);
    cube(b.steel, w + 0.07, 0.016, 0.07, x, y + h / 2 + 0.03, z);
    cube(b.steel, w + 0.07, 0.016, 0.07, x, y - h / 2 - 0.03, z);
    for (const s of [-0.16, 0.16]) rod(b.steel, [x + s, y + h / 2 + 0.02, z], [x + s, CEIL - BEAM, z], 0.01, 5);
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
    m.labels = std('#FFFFFF', { rough: 0.55, metal: 0 });
    m.labels.map = canvasTex(...SHEET, drawSheet);
  }
  const b = { lining: bin(), floor: bin(), fabric: bin(), beam: bin(), shell: bin(), tray: bin(), pocket: bin(), pad: bin(), labels: bin(), plain: bin(), frame: bin(), carpet: bin(), kick: bin(), locker: bin(), steel: bin(), dark: bin(), switch: bin(), duct: bin(), seat: bin() };
  shell(b);
  const shades = windows(zone, b, m);
  bins(b);
  for (const z of LAYOUT.rows) for (const x of LAYOUT.seat.at) seat(b, x, z);
  fittings(zone, b);
  const lit = lamps(zone, b);
  const shown = screens(zone, b);
  // The switch beside the door, as the bay's is: a grey box, its bat thrown up for on, a tell-tale
  // over it, its label under it, and a box to point at it by.
  const [wx, wy, wz] = SWITCH;
  cube(b.switch, 0.035, 0.12, 0.09, wx + 0.0175, wy, wz, ['-u']);
  cube(b.dark, 0.006, 0.05, 0.03, wx + 0.036, wy - 0.01, wz);
  label(b.labels, [wx + 0.004, wy - 0.1, wz], [1, 0, 0], Y3, 0.14, 0.035, AT.lights);
  const batShape = new THREE.BoxGeometry(0.045, 0.012, 0.012);
  batShape.translate(0.0225, 0, 0);
  const bat = new THREE.Mesh(batShape, std('#2A2D30', { rough: 0.4, metal: 0.5 }));
  bat.position.set(wx + 0.038, wy - 0.01, wz);
  zone.add(bat);
  const tell = new THREE.Mesh(new THREE.CircleGeometry(0.009, 10), basic('#58E07A'));
  tell.position.set(wx + 0.0362, wy + 0.035, wz);
  tell.rotation.y = PI / 2;
  zone.add(tell);
  hitBox(zone, 'twinhull-cabin-light-switch', 0.14, 0.26, 0.24, wx + 0.05, wy - 0.02, wz);
  // Everything that stays put, one mesh to a material; kit.js's join merges the shared ones.
  const kinds = { lining: m.lining, floor: m.floor, fabric: m.fabric, beam: m.beam, shell: m.shell, tray: m.tray, pocket: m.pocket, pad: m.pad, labels: m.labels, plain: s.plain, frame: s.frame, carpet: s.carpet, kick: s.kick, locker: s.locker, steel: s.steel, dark: s.dark, switch: s.switch, duct: s.duct, seat: s.seat };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, kinds[name], `twinhull-cabin-${name}`);
  drawShades(shades);
  const made = { zone, shades, beam: m.beam, glow: lit.glow, lights: lit.lights, screens: shown, bat, tell, fill: fill(zone, FILL), lit: true, shown: null, clicks: 0 };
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
  if (own.beam) own.beam.emissiveIntensity = on ? 1 : 0.15;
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
