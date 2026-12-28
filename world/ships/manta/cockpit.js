// The Manta's cockpit: a fighter's well sunk in the hump under the canopy, about 0.8 m each side of
// the seat (design.md, "Cockpit"). An ejection seat on the centreline with its headbox, harness,
// catapult rails and striped handles; the fold-down foot step beside it on the starboard side, by
// the door. Ahead, the panel under a black glare shield: the colour display in the middle, which is
// the room's monitor and lists the space's sessions; a display either side (the flight page and the
// four engines), the round standby gauges, the gear handle with its wheel knob and three green
// lamps, red fire handles, guarded switches, a striped master-arm plate, the master caution lamp in
// a striped housing on the shield, and the amber HOME button. At hip height a console each side:
// port, the four throttles in their quadrant, which take the ship off and follow its engines;
// starboard, the step plate the owner comes in over (non-slip, edged in mint, as the step outside),
// the radio and nav boxes and a map light on a gooseneck. A stick between the knees, rudder pedals,
// a lamp under each canopy rail. Behind the seat, the bay: a floor plate, stowage nets with bags
// behind them, a window in each wall, and the aft bulkhead with the coaming and the grab rail round
// the hatch down to the quarters.
//
// Frames: 27 (the T-38C's panel: the colour display, standby gauges, striped master arm, red
// handles, the gear handle), 28 (the Vulcan's black glare shield and its striped housing in the
// middle), 29 (rows of guarded switches, red and green lamps), 30 (the well from the sill: stick,
// pedals, consoles at hip height, the red streamer), 22 to 24 (the canopy rails, the seat low
// under a rear-hinged canopy).
//
// Everything is in the hull's coordinates (plan.js), which are the room's. The many small parts
// are gathered into one mesh for each material, and the painted faces of the panel, the consoles,
// the bay's walls and the streamer share one canvas, so the cockpit draws in a few dozen calls.
import { THREE, std, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN, HELM, WELL, SEAT_PAN, FOOT_STEP, STATUS, COCKPIT, CANOPY, DOOR, STEP, PORTS, canopyHalf, glassAt } from './plan.js';
import { PAL, LAMPS, COCKPIT as INK, FACE, STENCIL, STATE, WORD, EMPTY, ranked, sessionKey, blink, roomSurfaces, bin, quad, block, cube, rod, bar, mesh, unit, hitBox, hash, stripes } from './kit.js';
import { throttle } from './flight.js';

export const AREAS = [PLAN.cockpit];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const COCKPIT_DARK = INK.panelDark;

///////////////
// Measures
///////////////

const W = COCKPIT.well.x[1];                                // the well's walls, either side
const F = COCKPIT.panel.z;                                  // the panel's face
const TOP = COCKPIT.panel.top;                              // the glare shield's top, on the centreline
const CT = COCKPIT.console.top;                             // the consoles' tops, and the step plate
const CIN = COCKPIT.console.x[0];                           // the consoles' inner faces
const [BAY0, BAY1] = COCKPIT.bay.z;                         // the bay behind the seat
const SZ = COCKPIT.seat[1];                                 // the seat's middle
const NOTCH = [DOOR[2] - STEP.half, DOOR[2] + STEP.half];   // where the step plate runs out over the sill
const OUTER = DOOR[0];                                      // the doorway, in the hull's side
const KNEE = 3.18;                                          // the panel's foot over the knees
const PED = 0.17;                                           // half the centre pedestal's width
const FOOT_END = 6.0;                                       // the footwell's front wall
const HATCH_TOP = WELL + 1.7;                               // the top of the opening down to the companion
const HATCH_X = COCKPIT.hatch.x[1];                         // half its width
const HOOD = 5.16;                                          // the glare shield's lip, over the panel
const RAM_Y = CANOPY.sill - 0.25;                           // where boarding.js roots the canopy's ram

// The glare shield's top across the well, falling to the sides under the canopy; the panel's face
// runs up under its lip, and down to the pedestal, the knees or the consoles.
const shieldTop = (x) => TOP - 0.26 * (x / W) ** 2;
const panelTop = (x) => shieldTop(x) - 0.04;
const panelFoot = (x) => (Math.abs(x) < PED ? WELL : Math.abs(x) < CIN ? KNEE : CT);
// The canopy's edge over the sill at z: the rails run along it, the walls up to just under it.
const edgeY = (z) => glassAt(canopyHalf(z) * 0.995, z);

// The seat: its back leans 14 degrees; a point `v` up the back's front face and `w` out of it.
const LEAN = 0.24;
const UPB = [0, Math.cos(LEAN), -Math.sin(LEAN)];
const OUTB = [0, Math.sin(LEAN), Math.cos(LEAN)];
const BACK0 = [SEAT_PAN, SZ - 0.26];                        // the foot of the back's front face, [y, z]
const backAt = (v, w, x = 0) => [x, BACK0[0] + v * UPB[1] + w * OUTB[1], BACK0[1] + v * UPB[2] + w * OUTB[2]];

// The canopy rail's inner edge in section, rolled over: [x, height from its top], from its top's outer
// side round to the wall under it.
const RAIL = [[0.975, 0], [0.822, 0], [0.811, -0.003], [0.803, -0.011], [0.8, -0.022], [0.8, -0.044], [0.803, -0.053], [0.812, -0.058]];

// How far a painted plate stands off the panel, a console or a wall.
const PROUD = 0.004;

// The throttles: the quadrant on the port console ahead of the hip, the levers' pivot under its
// gate, their spacing, and their lean at idle and at full power (radians about x, + toward the nose).
// Aft of it the fuel boost panel and the oxygen panel; ahead of it the flap lever.
const QUADRANT = { x: [0.6, 0.75], z: [4.44, 4.98], high: 0.05 };
const PIVOT = [(QUADRANT.x[0] + QUADRANT.x[1]) / 2, CT - 0.02, 4.71];
const FUEL = [4.17, 4.42];
const FLAPS = [5.01, 5.22];
const LEVERS = [-0.045, -0.015, 0.015, 0.045];
const IDLE = -0.42;
const FULL = 0.42;

// What sits on the panel's face, [x, y] on it; and the boxes on the starboard console.
const DISPLAY = { at: [STATUS[0], STATUS[1]], w: 0.25, h: 0.215, bezel: [0.31, 0.285] };
const FLANK = [0.29, -0.29].map((x) => ({ at: [x, 3.635], w: 0.165, h: 0.155, bezel: [0.205, 0.205] }));
const GAUGES = [
  { at: [0.47, 3.665], r: 0.04, kind: 'speed' },
  { at: [0.47, 3.555], r: 0.04, kind: 'attitude' },
  { at: [0.585, 3.64], r: 0.036, kind: 'clock' },
  { at: [-0.47, 3.665], r: 0.04, kind: 'altitude' },
  { at: [-0.47, 3.555], r: 0.04, kind: 'climb' },
  { at: [-0.585, 3.64], r: 0.036, kind: 'pressure' },
];
const GEAR = [0.715, 3.52];
const FIRE = [[-0.71, 3.59, 'FIRE 1-2'], [-0.71, 3.48, 'FIRE 3-4']];
const HOME = [-0.135, 3.812];
const RADIO = { x: [-0.8, -0.58], z: [4.19, 4.43], high: 0.03 };
const NAV = { x: [-0.8, -0.58], z: [3.95, 4.15], high: 0.03 };

///////////////
// The painted faces
///////////////

// One canvas for every painted face: where each face's metres fall on it, in pixels. Each is laid
// out as it is seen: the panel from the seat, the consoles from above with the nose up, the bay's
// bulkhead and walls from inside the bay.
const ATLAS = [2048, 1024];
const PPM = 640;
const AT = {
  panel: (x, y) => [(0.84 - x) * PPM, (3.95 - y) * PPM],
  port: (x, z) => [1090 + (W - x) * PPM, (5.4 - z) * PPM],
  star: (x, z) => [1270 + (-CIN - x) * PPM, (5.4 - z) * PPM],
  aft: (x, y) => [1700 + (x + 0.95) * 180, (4.75 - y) * 180],
  wallPort: (z, y) => [1700 + (z - BAY0) * 180, 350 + (4.05 - y) * 180],
  wallStar: (z, y) => [1870 + (BAY1 - z) * 180, 350 + (4.05 - y) * 180],
  tag: (s, v) => [1700 + s * 800, 600 + v * 800],           // the streamer, across and down it
  seat: (s, v) => [20 + s * 400, 712 + v * 400],            // the seat's back, across from port and down
  cwallStar: (z, y) => [1760 + (BAY1 - z) * 120 + 0.6 * 120, 575 + (4.6 - y) * 120], // the walls over the consoles, seen from inside
  cwallPort: (z, y) => [1850 + (z - BAY1) * 120, 575 + (4.6 - y) * 120],
  keys: (x, y) => [1942 - x * 1000, 845 + (3.302 - y) * 1000], // the nav keypad's keys
  heads: (z, y) => [220 + (4.43 - z) * 800, 720 + (3.785 - y) * 800], // the radio heads over the starboard console
  compass: (s, v) => [1850 + s * 800, 760 + v * 800],       // the standby compass's card
};
const uvOf = ([px, py]) => [px / ATLAS[0], 1 - py / ATLAS[1]];

// A flat piece through four corners, its uvs taken from where each corner falls on the canvas.
function painted(into, corners, facing, where) {
  quad(into, corners, facing, corners.map((c) => uvOf(where(c))));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crossOf = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A rect given in a face's metres, as [x, y, w, h] pixels on the canvas.
function area(where, a0, b0, a1, b1) {
  const [x0, y0] = where(a0, b0);
  const [x1, y1] = where(a1, b1);
  return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
}

// A sub-panel: a darker plate with a light edge and a screw in each corner.
function plate(pen, [x, y, w, h], fill = '#4B5358') {
  pen.fillStyle = fill;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(160, 170, 176, 0.55)';
  pen.lineWidth = 2;
  pen.strokeRect(x + 1, y + 1, w - 2, h - 2);
  pen.fillStyle = '#262B2F';
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    pen.beginPath();
    pen.arc(x + 6 + i * (w - 12), y + 6 + j * (h - 12), 2.4, 0, TAU);
    pen.fill();
  }
}

// Lettering centred on [x, y], fitted to `room` pixels.
function label(pen, words, x, y, room, size = 14, color = INK.letter) {
  text(pen, words, x, y, { font: fitFont(pen, words, room, size, FACE, 700, 1), color, align: 'center', base: 'middle', track: '1px' });
}

// A round gauge's face at [cx, cy] pixels, radius r: black, ticks, figures, a needle.
function gaugeFace(pen, cx, cy, r, kind, k) {
  pen.fillStyle = '#0B0D0F';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  if (kind === 'attitude') {
    pen.save();
    pen.beginPath();
    pen.arc(cx, cy, r * 0.92, 0, TAU);
    pen.clip();
    pen.fillStyle = '#2F6FA8';
    pen.fillRect(cx - r, cy - r, r * 2, r * 1.04);
    pen.fillStyle = '#6B4523';
    pen.fillRect(cx - r, cy + r * 0.04, r * 2, r);
    pen.strokeStyle = '#F2F2F2';
    pen.lineWidth = 1.5;
    for (const d of [-0.36, -0.18, 0.22, 0.4]) {
      pen.beginPath();
      pen.moveTo(cx - r * 0.25, cy + d * r);
      pen.lineTo(cx + r * 0.25, cy + d * r);
      pen.stroke();
    }
    pen.restore();
    pen.strokeStyle = '#F5C542';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(cx - r * 0.55, cy + r * 0.04);
    pen.lineTo(cx - r * 0.18, cy + r * 0.04);
    pen.lineTo(cx, cy + r * 0.2);
    pen.lineTo(cx + r * 0.18, cy + r * 0.04);
    pen.lineTo(cx + r * 0.55, cy + r * 0.04);
    pen.stroke();
    return;
  }
  pen.strokeStyle = '#EDEFF0';
  for (let i = 0; i <= 40; i += 1) {
    const a = Math.PI * 0.75 + (Math.PI * 1.5 * i) / 40;
    const long = i % 5 === 0;
    pen.lineWidth = long ? 2 : 1;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    pen.lineTo(cx + Math.cos(a) * r * (long ? 0.72 : 0.8), cy + Math.sin(a) * r * (long ? 0.72 : 0.8));
    pen.stroke();
  }
  const figures = { speed: ['0', '2', '4', '6', '8'], clock: ['12', '3', '6', '9'], altitude: ['0', '2', '4', '6', '8'], climb: ['0', '1', '2', '3', '4'], pressure: ['0', '1', '2', '3', '4'] }[kind] ?? [];
  figures.forEach((words, i) => {
    const a = Math.PI * 0.75 + (Math.PI * 1.5 * i) / Math.max(1, figures.length - 1);
    text(pen, words, cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52, { font: `700 ${Math.round(r * 0.28)}px ${FACE}`, color: '#EDEFF0', align: 'center', base: 'middle' });
  });
  const a = Math.PI * 0.75 + Math.PI * 1.5 * (0.12 + 0.6 * hash(k + 4));
  pen.strokeStyle = '#F2F4F5';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(cx - Math.cos(a) * r * 0.15, cy - Math.sin(a) * r * 0.15);
  pen.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
  pen.stroke();
  pen.fillStyle = '#9AA1A6';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.1, 0, TAU);
  pen.fill();
}

// Yellow and black stripes over a rect of pixels.
function hazard(pen, [x, y, w, h], step = 12) {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.fillStyle = INK.yellow;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#141414';
  for (let k = x - h; k < x + w + h; k += step * 2) {
    pen.beginPath();
    pen.moveTo(k, y);
    pen.lineTo(k + step, y);
    pen.lineTo(k + step - h, y + h);
    pen.lineTo(k - h, y + h);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
}

// The plates set in the panel, as [x0, y0, x1, y1] on it: the middle one, two and a corner one
// either side, one over each knee, and the pedestal's.
const PLATES = [
  [PED - 0.005, 3.46, -PED + 0.005, panelTop(0) - 0.004],
  ...[1, -1].flatMap((side) => [
    [side * 0.18, 3.425, side * 0.405, panelTop(0.4) - 0.006],
    [side * 0.415, 3.425, side * 0.635, panelTop(0.64) - 0.006],
    [side * 0.645, CT + 0.005, side * 0.81, 3.665],
    [side * 0.18, KNEE + 0.008, side * 0.55, CT - 0.004],
  ]),
  [-PED + 0.01, WELL + 0.04, PED - 0.01, 3.45],
];

// The panel's face: grey, its sub-panels, the gauges' faces, the plates' lettering.
function paintPanel(pen) {
  const at = AT.panel;
  pen.fillStyle = '#626B71';
  pen.fillRect(...area(at, 0.84, 3.95, -0.84, 2.85));
  for (const [x0, y0, x1, y1] of PLATES) plate(pen, area(at, x0, y0, x1, y1));
  // The gauges' faces, and the two small ones' names under them.
  GAUGES.forEach((gauge, k) => {
    const [cx, cy] = at(...gauge.at);
    gaugeFace(pen, cx, cy, gauge.r * PPM * 0.88, gauge.kind, k);
  });
  for (const side of [1, -1]) {
    const [lx, ly] = at(side * 0.585, 3.585);
    label(pen, side > 0 ? 'CLOCK' : 'HYD', lx, ly, 0.07 * PPM, 12);
  }
  // Under the port display, the master-arm plate, striped; under the starboard one, the guarded switches' names.
  const arm = area(at, 0.205, 3.43, 0.385, 3.512);
  hazard(pen, arm, 10);
  pen.fillStyle = '#101214';
  pen.fillRect(arm[0] + arm[2] * 0.05, arm[1] + arm[3] * 0.2, arm[2] * 0.48, arm[3] * 0.6);
  label(pen, 'MASTER ARM', arm[0] + arm[2] * 0.29, arm[1] + arm[3] * 0.5, arm[2] * 0.44, 15, INK.yellow);
  const guards = area(at, -0.205, 3.43, -0.385, 3.512);
  ['DUMP', 'JETT', 'BRAKE'].forEach((words, i) => {
    const [x] = at(-0.23 - 0.06 * i, 0);
    label(pen, words, x, guards[1] + guards[3] * 0.86, 0.05 * PPM, 11);
  });
  // The gear handle's words and its slot.
  const [gx, gy] = at(GEAR[0], GEAR[1]);
  label(pen, 'LDG GEAR', gx, at(0, 3.444)[1], 0.13 * PPM, 13);
  label(pen, 'UP', gx + 0.05 * PPM, gy - 0.035 * PPM, 0.03 * PPM, 12);
  label(pen, 'DN', gx + 0.05 * PPM, gy + 0.035 * PPM, 0.03 * PPM, 12);
  pen.fillStyle = '#1A1D20';
  pen.fillRect(gx - 0.008 * PPM, gy - 0.03 * PPM, 0.016 * PPM, 0.06 * PPM);
  // The fire handles' words.
  for (const [x, y, words] of FIRE) {
    const [fx, fy] = at(x, y);
    pen.fillStyle = '#7A1A14';
    pen.fillRect(fx - 0.06 * PPM, fy - 0.012 * PPM, 0.12 * PPM, 0.024 * PPM);
    label(pen, words, fx, fy + 0.035 * PPM, 0.12 * PPM, 12);
  }
  // The knee panels: the audio panel's knobs (port) and the engine start switches (starboard).
  ['COM 1', 'COM 2', 'NAV', 'INT'].forEach((words, i) => {
    const [x, y] = at(0.24 + 0.085 * i, 3.385);
    label(pen, words, x, y, 0.075 * PPM, 12);
  });
  const [ax, ay] = at(0.37, 3.205);
  label(pen, 'AUDIO', ax, ay, 0.2 * PPM, 13, '#C9D0D4');
  ['ENG 1', 'ENG 2', 'ENG 3', 'ENG 4'].forEach((words, i) => {
    const [x, y] = at(-0.24 - 0.085 * i, 3.395);
    label(pen, words, x, y, 0.075 * PPM, 12);
  });
  const [ex, ey] = at(-0.37, 3.205);
  label(pen, 'START  /  IGN', ex, ey, 0.3 * PPM, 13, '#C9D0D4');
  // The pedestal's keypad, and the words over the row under the shield.
  const [kx, ky] = at(0, 3.41);
  label(pen, 'NAV ENTRY', kx, ky, 0.25 * PPM, 13);
  const [hx, hy] = at(HOME[0], HOME[1] - 0.034);
  label(pen, 'FLY HOME', hx, hy, 0.055 * PPM, 11, '#FFD08A');
  const [nx, ny] = at(0.133, HOME[1] - 0.034);
  label(pen, 'ENG 1 2 3 4', nx, ny, 0.1 * PPM, 11);
}

// The consoles' tops: a dark ground and the plates set in it.
function paintConsoles(pen) {
  pen.fillStyle = '#3B4247';
  pen.fillRect(...area(AT.port, CIN, 5.4, W, 3.9));
  pen.fillRect(...area(AT.star, -CIN, 5.4, -1.22, 3.9));
  // Port, aft to fore: the oxygen panel, the fuel boost panel, the throttle quadrant's gate with its
  // stops, the flap lever's plate.
  const port = AT.port;
  const fuel = area(port, 0.575, FUEL[1], 0.805, FUEL[0]);
  plate(pen, fuel);
  label(pen, 'FUEL BOOST', fuel[0] + fuel[2] / 2, port(0, FUEL[1] - 0.028)[1], fuel[2] * 0.8, 14);
  ['1', '2', '3', '4'].forEach((words, i) => {
    const [x, y] = port(0.6 + 0.06 * i, FUEL[0] + 0.035);
    label(pen, words, x, y, 20, 12);
  });
  const gate = area(port, QUADRANT.x[0], QUADRANT.z[1], QUADRANT.x[1], QUADRANT.z[0]);
  plate(pen, gate, '#6A737A');
  label(pen, 'THROTTLES', gate[0] + gate[2] / 2, port(0, QUADRANT.z[1] - 0.022)[1], gate[2] * 0.8, 13, '#15191C');
  for (const dx of LEVERS) {
    const [x, y0] = port(PIVOT[0] + dx, PIVOT[2] + 0.1);
    const [, y1] = port(0, PIVOT[2] - 0.1);
    pen.fillStyle = '#0C0E10';
    pen.fillRect(x - 4, y0, 8, y1 - y0);
  }
  const [, aftEnd] = port(0, QUADRANT.z[0] + 0.03);
  ['1', '2', '3', '4'].forEach((words, i) => label(pen, words, port(PIVOT[0] + LEVERS[i], 0)[0], aftEnd, 16, 12, '#15191C'));
  for (const [words, z] of [['MAX', PIVOT[2] + 0.085], ['MIL', PIVOT[2] + 0.045], ['IDLE', PIVOT[2] - 0.055], ['OFF', PIVOT[2] - 0.09]]) {
    const [x, y] = port(0.787, z);
    label(pen, words, x, y, 0.055 * PPM, 12, INK.yellow);
  }
  const flaps = area(port, 0.575, FLAPS[1], 0.805, FLAPS[0]);
  plate(pen, flaps);
  label(pen, 'FLAPS', flaps[0] + flaps[2] * 0.3, flaps[1] + flaps[3] / 2, flaps[2] * 0.4, 14);
  const [fx] = port(0.7, 0);
  const [, fy0] = port(0, FLAPS[1] - 0.05);
  const [, fy1] = port(0, FLAPS[0] + 0.05);
  pen.fillStyle = '#0C0E10';
  pen.fillRect(fx - 4, fy0, 8, fy1 - fy0);
  label(pen, 'UP', fx - 30, fy0 + 4, 30, 12);
  label(pen, 'DN', fx - 30, fy1 - 4, 30, 12);
  const oxygen = area(port, 0.575, 4.15, 0.805, 3.93);
  plate(pen, oxygen);
  label(pen, 'OXYGEN', oxygen[0] + oxygen[2] / 2, oxygen[1] + 16, oxygen[2] * 0.8, 14);
  const [bx, by] = port(0.7, 4.04);
  pen.fillStyle = '#0B0D0F';
  pen.beginPath();
  pen.arc(bx, by, 20, 0, TAU);
  pen.fill();
  pen.fillStyle = '#E3E6E2';
  pen.beginPath();
  pen.moveTo(bx - 13, by);
  pen.lineTo(bx, by - 13);
  pen.lineTo(bx + 13, by);
  pen.lineTo(bx, by + 13);
  pen.closePath();
  pen.fill();
  label(pen, 'FLOW', bx, by + 30, 60, 11);

  // Starboard: the step plate over the sill, non-slip and edged in mint, and the radio and nav boxes.
  const star = AT.star;
  const step = area(star, -CIN, NOTCH[1], -1.22, NOTCH[0]);
  pen.fillStyle = '#2A3036';
  pen.fillRect(...step);
  pen.fillStyle = '#454D54';
  for (let i = 0; i * 14 < step[2]; i += 1) for (let j = 0; j * 14 < step[3]; j += 1) if ((i + j) % 2 === 0) pen.fillRect(step[0] + i * 14 + 3, step[1] + j * 14 + 3, 8, 8);
  pen.strokeStyle = PAL.accent;
  pen.lineWidth = 0.025 * PPM;
  pen.strokeRect(step[0] + 0.0125 * PPM, step[1] + 0.0125 * PPM, step[2] - 0.025 * PPM, step[3] - 0.025 * PPM);
  pen.save();
  const [sx, sy] = star(-1.0, DOOR[2]);
  pen.translate(sx, sy);
  pen.rotate(-Math.PI / 2);
  text(pen, 'STEP', 0, 0, { font: fitFont(pen, 'STEP', step[3] * 0.5, 0.1 * PPM, STENCIL, 700, 4), color: '#D9E1DC', align: 'center', base: 'middle', track: '4px' });
  pen.restore();
  for (const [box, name, more] of [[RADIO, 'UHF RADIO', 'VOL      SQL'], [NAV, 'NAV  TACAN', 'MODE      CHAN']]) {
    const face = area(star, box.x[1], box.z[1], box.x[0], box.z[0]);
    plate(pen, face, '#2C3237');
    label(pen, name, face[0] + face[2] / 2, face[1] + 14, face[2] * 0.6, 14);
    label(pen, more, face[0] + face[2] / 2, face[1] + face[3] - 12, face[2] * 0.8, 11, '#C9D0D4');
  }
}

// The bay: the aft bulkhead round the hatch and the two walls, light grey plates with their seams,
// and their placards.
function paintBay(pen) {
  const aft = AT.aft;
  pen.fillStyle = '#7A8388';
  pen.fillRect(...area(aft, -0.95, 4.75, 0.95, WELL));
  pen.strokeStyle = 'rgba(40, 46, 50, 0.7)';
  pen.lineWidth = 1.5;
  for (const x of [-0.6, 0.6]) {
    const [px] = aft(x, 0);
    pen.beginPath();
    pen.moveTo(px, 0);
    pen.lineTo(px, aft(0, WELL)[1]);
    pen.stroke();
  }
  const sign = area(aft, 0.47, 4.16, 0.8, 4.0);
  pen.fillStyle = '#E9ECEA';
  pen.fillRect(...sign);
  label(pen, 'CREW QUARTERS', sign[0] + sign[2] / 2, sign[1] + sign[3] * 0.32, sign[2] * 0.9, 12, '#1E2326');
  label(pen, 'HATCH  -  KEEP CLEAR', sign[0] + sign[2] / 2, sign[1] + sign[3] * 0.72, sign[2] * 0.9, 9, '#B3291F');
  const data = area(aft, -0.8, 4.12, -0.5, 3.96);
  pen.fillStyle = '#B8BDB9';
  pen.fillRect(...data);
  label(pen, 'MANTA  MT-18', data[0] + data[2] / 2, data[1] + data[3] * 0.34, data[2] * 0.9, 12, '#1E2326');
  label(pen, 'FLYING-WING TRADER', data[0] + data[2] / 2, data[1] + data[3] * 0.72, data[2] * 0.9, 9, '#3A4147');
  const ext = area(aft, 0.5, 3.62, 0.78, 3.54);
  label(pen, 'FIRE EXT', ext[0] + ext[2] / 2, ext[1] + ext[3] / 2, ext[2], 10, '#B3291F');
  for (const where of [AT.wallPort, AT.wallStar]) {
    pen.fillStyle = '#7A8388';
    pen.fillRect(...area(where, BAY0, 4.05, BAY1, WELL));
    pen.strokeStyle = 'rgba(40, 46, 50, 0.7)';
    pen.lineWidth = 1.5;
    const seam = area(where, BAY0, 3.6, BAY1, 3.6);
    pen.beginPath();
    pen.moveTo(seam[0], seam[1]);
    pen.lineTo(seam[0] + seam[2], seam[1]);
    pen.stroke();
    const tag = area(where, 3.56, 3.91, 3.86, 3.86);
    pen.fillStyle = '#E9ECEA';
    pen.fillRect(...tag);
    label(pen, 'STOWAGE 25 KG', tag[0] + tag[2] / 2, tag[1] + tag[3] / 2, tag[2] * 0.92, 10, '#1E2326');
  }
}

// A breaker: a white ring round a dark pull, lettered under it.
function breaker(pen, x, y, r, words, hue = '#E9ECEA') {
  pen.fillStyle = '#0B0D0F';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = hue;
  pen.lineWidth = 1.6;
  pen.stroke();
  if (words) label(pen, words, x, y + r + 5, r * 3, 8, '#C9D0D4');
}

// The walls over the consoles, up to the sill: a pale grey lining in two panels with a seam and
// a row of fasteners, and what is fixed to it. Starboard, in the order frame 38 shows, over the radio
// heads (paintHeads): the light and trim panel, a block of breakers, the checklist. Port, quieter, since it is seen at the edge of the view: the cabin heat
// and defog plate, a row of breakers, a stowage placard, and the map case's name.
function paintCwalls(pen) {
  const fills = [[AT.cwallStar, BAY1, NOTCH[0]], [AT.cwallPort, BAY1, F]];
  for (const [at, z0, z1] of fills) {
    pen.fillStyle = '#3F484E';
    pen.fillRect(...area(at, z0, 4.62, z1, CT));
    pen.strokeStyle = 'rgba(40, 46, 50, 0.7)';
    pen.lineWidth = 1.2;
    for (const y of [3.82, 4.14]) {
      const seam = area(at, z0, y, z1, y);
      pen.beginPath();
      pen.moveTo(seam[0], seam[1]);
      pen.lineTo(seam[0] + seam[2], seam[1]);
      pen.stroke();
    }
    pen.fillStyle = '#2C3237';
    for (const y of [3.82, 4.14]) {
      for (let z = z0 + 0.04; z < z1; z += 0.1) {
        const [px, py] = at(z, y + 0.016);
        pen.beginPath();
        pen.arc(px, py, 1.6, 0, TAU);
        pen.fill();
      }
    }
  }
  const star = AT.cwallStar;
  const light = area(star, 4.43, 4.1, 3.92, 3.84);
  plate(pen, light, '#363D42');
  ['CONSOLE', 'INST', 'FLOOD', 'TRIM'].forEach((words, i) => {
    const [x, y] = [light[0] + light[2] * (0.14 + 0.24 * i), light[1] + light[3] * 0.34];
    breaker(pen, x, y, 4.2, '', '#C9D0D4');
    pen.strokeStyle = '#F2F2F2';
    pen.lineWidth = 1.4;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 2.5 * Math.cos(i), y - 3.4);
    pen.stroke();
    label(pen, words, x, light[1] + light[3] * 0.82, light[2] * 0.22, 7);
  });
  const cb = area(star, 4.43, 4.32, 3.92, 4.16);
  plate(pen, cb, '#2C3237');
  label(pen, 'CIRCUIT BREAKERS', cb[0] + cb[2] / 2, cb[1] + 8, cb[2] * 0.8, 8);
  ['A', 'B', 'C', 'D', 'E', 'F'].forEach((words, i) => {
    for (const j of [0, 1]) breaker(pen, cb[0] + cb[2] * (0.12 + 0.15 * i), cb[1] + cb[3] * (0.44 + 0.3 * j), 3.4, '', i === 2 ? '#E0443A' : '#E9ECEA');
  });
  const checklist = area(star, 4.43, 4.57, 3.97, 4.38);
  pen.fillStyle = '#D9DCCF';
  pen.fillRect(...checklist);
  label(pen, 'PRE-FLIGHT', checklist[0] + checklist[2] / 2, checklist[1] + 7, checklist[2] * 0.8, 8, '#22282C');
  pen.fillStyle = '#7A8388';
  for (let k = 0; k < 5; k += 1) pen.fillRect(checklist[0] + 5, checklist[1] + 15 + k * 7, checklist[2] - 10, 2);
  // Port: the heat and defog plate, a quiet row of breakers, a placard, and the map case's name.
  const port = AT.cwallPort;
  const heat = area(port, 4.55, 4.05, 5.1, 3.88);
  plate(pen, heat, '#3B4247');
  label(pen, 'CABIN HEAT   DEFOG', heat[0] + heat[2] / 2, heat[1] + 8, heat[2] * 0.8, 9);
  for (let k = 0; k < 3; k += 1) breaker(pen, heat[0] + heat[2] * (0.2 + 0.3 * k), heat[1] + heat[3] * 0.65, 4.2, '', '#9AA1A6');
  const cbp = area(port, 4.55, 4.32, 5.1, 4.2);
  plate(pen, cbp, '#3B4247');
  for (let k = 0; k < 8; k += 1) breaker(pen, cbp[0] + cbp[2] * (0.08 + 0.12 * k), cbp[1] + cbp[3] * 0.5, 3, '', '#9AA1A6');
  const placard = area(port, 4.0, 4.4, 4.3, 4.2);
  pen.fillStyle = '#D9DCCF';
  pen.fillRect(...placard);
  label(pen, 'MAP CASE', placard[0] + placard[2] / 2, placard[1] + placard[3] / 2, placard[2] * 0.8, 9, '#22282C');
  const warn = area(port, 4.55, 4.55, 5.1, 4.42);
  pen.fillStyle = '#E9ECEA';
  pen.fillRect(...warn);
  label(pen, 'CANOPY  JETTISON  PIN  PULL TO ARM', warn[0] + warn[2] / 2, warn[1] + warn[3] / 2, warn[2] * 0.9, 8, '#B3291F');
}

// The standby compass's card: a black face with its ring of points, a red needle, a lit bezel.
function paintCompass(pen) {
  const [cx, cy] = AT.compass(0.045, 0.045);
  const r = 0.04 * 800;
  pen.fillStyle = '#1C2024';
  pen.fillRect(...area(AT.compass, 0, 0, 0.09, 0.09));
  pen.fillStyle = '#0B0D0F';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.95, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#EDEFF0';
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    const long = i % 3 === 0;
    pen.lineWidth = long ? 1.6 : 0.8;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    pen.lineTo(cx + Math.cos(a) * r * (long ? 0.72 : 0.8), cy + Math.sin(a) * r * (long ? 0.72 : 0.8));
    pen.stroke();
  }
  ['N', 'E', 'S', 'W'].forEach((words, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    text(pen, words, cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, { font: `700 ${Math.round(r * 0.3)}px ${FACE}`, color: i === 0 ? INK.red : '#EDEFF0', align: 'center', base: 'middle' });
  });
  pen.fillStyle = INK.red;
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.34);
  pen.lineTo(cx + r * 0.07, cy);
  pen.lineTo(cx - r * 0.07, cy);
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#EDEFF0';
  pen.beginPath();
  pen.moveTo(cx, cy + r * 0.34);
  pen.lineTo(cx + r * 0.07, cy);
  pen.lineTo(cx - r * 0.07, cy);
  pen.closePath();
  pen.fill();
}

// The heads set in the starboard wall over the radio boxes, each [name, lit frequency, its foot, its
// top]: two radios with their frequency lit, and the intercom with its volumes and its sockets.
const HEADS = [['COMM 1', '124.350', 3.675, 3.78], ['COMM 2', '121.500', 3.555, 3.66], ['ICS', '', 3.455, 3.545]];
function paintHeads(pen) {
  const at = AT.heads;
  for (const [name, lit, foot, top] of HEADS) {
    const [x, y, w, h] = area(at, 4.43, top, 3.92, foot);
    plate(pen, [x, y, w, h], '#1F2428');
    const mark = (words, z, high, room, size) => label(pen, words, at(z, 0)[0], y + h * high, room, size, '#C9D0D4');
    label(pen, name, at(4.26, 0)[0], y + 16, 100, 20);
    if (lit) {
      const [wx, , ww] = area(at, 4.14, top, 3.95, foot);
      pen.fillStyle = '#1B1306';
      pen.fillRect(wx, y + h * 0.24, ww, h * 0.52);
      label(pen, lit, wx + ww / 2, y + h * 0.5, ww * 0.86, 36, INK.yellow);
      mark('VOL', 4.34, 0.82, 50, 13);
      mark('CHAN', 4.18, 0.82, 50, 13);
    } else {
      [['VOX', 4.34], ['VOL', 4.26], ['HOT', 4.18], ['MIC', 4.11], ['PHONES', 4.04], ['O2', 3.97]].forEach(([words, z]) => mark(words, z, 0.82, 50, 13));
    }
  }
}

// The nav keypad's keys: black, their figures and words in white, laid out as the pedestal has them.
function paintKeys(pen) {
  pen.fillStyle = '#1B1F22';
  pen.fillRect(...area(AT.keys, 0.08, 3.302, -0.08, 3.138));
  [['CLR', '0', 'ENT'], ['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3']].forEach((row, j) => row.forEach((words, i) => {
    const [x, y] = AT.keys(0.055 - 0.055 * i, 3.155 + 0.042 * j);
    label(pen, words, x, y + 1, 32, 21);
  }));
}

// The streamer: red, lettered down its length.
function paintTag(pen) {
  const [x, y, w, h] = area(AT.tag, 0, 0, 0.06, 0.45);
  pen.fillStyle = INK.red;
  pen.fillRect(x, y, w, h);
  pen.save();
  pen.translate(x + w / 2, y + h / 2);
  pen.rotate(Math.PI / 2);
  text(pen, 'REMOVE BEFORE FLIGHT', 0, 0, { font: fitFont(pen, 'REMOVE BEFORE FLIGHT', h * 0.9, Math.round(w * 0.55), STENCIL, 700, 1), color: '#F4F4F0', align: 'center', base: 'middle', track: '1px' });
  pen.restore();
}

// The seat's back as seen from the bay: the headbox's rear with the red ejection-seat warning
// triangle, and the survival pack below it, olive canvas with its stencil and pull tab.
const SEAT_BACK = { head: [0.3, 0.24], pack: [0.36, 0.5] };
function paintSeatBack(pen) {
  const at = AT.seat;
  const head = area(at, 0, 0, SEAT_BACK.head[0], SEAT_BACK.head[1]);
  pen.fillStyle = '#2B3034';
  pen.fillRect(...head);
  pen.strokeStyle = '#4C555B';
  pen.lineWidth = 2;
  pen.strokeRect(head[0] + 3, head[1] + 3, head[2] - 6, head[3] - 6);
  const [cx, cy] = at(SEAT_BACK.head[0] / 2, 0.1);
  const r = 0.075 * 400;
  pen.fillStyle = '#F4F2EC';
  pen.beginPath();
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx + r * 0.95, cy + r * 0.62);
  pen.lineTo(cx - r * 0.95, cy + r * 0.62);
  pen.closePath();
  pen.fill();
  pen.strokeStyle = INK.red;
  pen.lineWidth = 5;
  pen.stroke();
  text(pen, '!', cx, cy + r * 0.12, { font: `900 ${Math.round(r * 0.9)}px ${FACE}`, color: '#1A1A1A', align: 'center', base: 'middle' });
  label(pen, 'DANGER', cx, at(0, 0.193)[1], head[2] * 0.7, 15, INK.red);
  label(pen, 'EJECTION SEAT', cx, at(0, 0.233)[1], head[2] * 0.84, 12, '#E9ECEA');
  const pack = area(at, 0, 0.27, SEAT_BACK.pack[0], 0.27 + SEAT_BACK.pack[1]);
  pen.fillStyle = '#4E5734';
  pen.fillRect(...pack);
  pen.strokeStyle = 'rgba(30, 34, 20, 0.6)';
  pen.lineWidth = 2;
  for (let k = 0; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(pack[0] + 5, pack[1] + 8 + (k * (pack[3] - 16)) / 5);
    pen.lineTo(pack[0] + pack[2] - 5, pack[1] + 8 + (k * (pack[3] - 16)) / 5);
    pen.stroke();
  }
  const card = area(at, 0.07, 0.33, 0.29, 0.43);
  pen.fillStyle = '#D9DCCF';
  pen.fillRect(...card);
  label(pen, 'SURVIVAL KIT', card[0] + card[2] / 2, card[1] + card[3] * 0.32, card[2] * 0.9, 13, '#22282C');
  label(pen, 'MT-18  /  1 PERSON', card[0] + card[2] / 2, card[1] + card[3] * 0.72, card[2] * 0.9, 10, '#3A4147');
  const pull = area(at, 0.14, 0.62, 0.22, 0.7);
  pen.fillStyle = INK.red;
  pen.fillRect(...pull);
  label(pen, 'PULL', pull[0] + pull[2] / 2, pull[1] + pull[3] / 2, pull[2] * 0.85, 12, '#F4F4F0');
}

function paintAtlas(pen, w, h) {
  pen.fillStyle = '#5A6369';
  pen.fillRect(0, 0, w, h);
  paintPanel(pen);
  paintConsoles(pen);
  paintBay(pen);
  paintTag(pen);
  paintSeatBack(pen);
  paintCwalls(pen);
  paintCompass(pen);
  paintKeys(pen);
  paintHeads(pen);
}

// A stowage net: a cord mesh on a clear ground, a webbing band round it.
function paintNet(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#2A2E22';
  pen.lineWidth = 3;
  for (let k = -h; k < w + h; k += 18) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.strokeStyle = '#55603A';
  pen.lineWidth = 12;
  pen.strokeRect(6, 6, w - 12, h - 12);
}

///////////////
// The displays
///////////////

const PHASE = { docked: 'ON THE BERTH', lift: 'LIFTING OFF', jump: 'BURN', drop: 'ARRIVING', land: 'LANDING', orbit: 'IN ORBIT' };
const SCREEN = '#04080B';

// A display: a screen w by h metres on the panel's face, facing the seat, with its own canvas.
function display(parent, name, w, h, ppm, [x, y]) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), (pen, cw, ch) => {
    pen.fillStyle = SCREEN;
    pen.fillRect(0, 0, cw, ch);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(x, y, F - 0.027);
  screen.rotation.y = Math.PI;
  parent.add(screen);
  return { screen, texture, shown: '' };
}

function repaint(item, key, paint, view) {
  if (!item || item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The middle display, the room's monitor: the space's sessions, the ones that need the owner
// first, each with its state's colour and word; or how to start a space. Its edge flashes red
// while a session waits.
function drawStatus(pen, w, h, view) {
  pen.fillStyle = SCREEN;
  pen.fillRect(0, 0, w, h);
  const u = w / 400;
  pen.fillStyle = 'rgba(61, 220, 151, 0.16)';
  pen.fillRect(0, 0, w, 46 * u);
  text(pen, 'SESSIONS', 14 * u, 24 * u, { font: `700 ${Math.round(26 * u)}px ${FACE}`, color: PAL.accent, base: 'middle', track: `${Math.round(2 * u)}px` });
  const phase = PHASE[view.phase] ?? PHASE.docked;
  text(pen, phase, w - 14 * u, 24 * u, { font: fitFont(pen, phase, w * 0.42, Math.round(20 * u), FACE, 600, 1), color: '#CFEFE2', align: 'right', base: 'middle' });
  const sessions = ranked(view.sessions);
  if (view.empty) {
    EMPTY.forEach((words, i) => text(pen, words, w / 2, h * (0.48 + i * 0.18), { font: fitFont(pen, words, w * 0.86, Math.round(36 * u), FACE, 700, 1), color: '#E8FFF0', align: 'center', base: 'middle' }));
  } else if (!sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(34 * u)}px ${FACE}`, color: PAL.accent, align: 'center', base: 'middle', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 5;
    const shown = sessions.slice(0, sessions.length > most ? most - 1 : most);
    const slot = (h - 58 * u) / most;
    shown.forEach((entry, i) => {
      const y = 52 * u + slot * (i + 0.5);
      const hue = STATE[entry.status] ?? STATE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(24 * u, y, 9 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      const wordFont = fitFont(pen, word, w * 0.34, Math.round(22 * u), FACE, 600, 1);
      pen.font = wordFont;
      const room = w - 58 * u - pen.measureText(word).width - 20 * u;
      const name = entry.name ?? '';
      text(pen, name, 42 * u, y, { font: fitFont(pen, name, room, Math.round(28 * u), FACE, 700, 0), color: '#E8FFF0', base: 'middle' });
      text(pen, word, w - 14 * u, y, { font: wordFont, color: hue, align: 'right', base: 'middle', track: '1px' });
    });
    if (sessions.length > most) {
      const more = `+ ${sessions.length - shown.length} MORE`;
      text(pen, more, 42 * u, 52 * u + slot * (most - 0.5), { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: PAL.accent, base: 'middle', track: '2px' });
    }
  }
  if (view.alert) {
    pen.strokeStyle = STATE.blocked;
    pen.lineWidth = 8 * u;
    pen.strokeRect(4 * u, 4 * u, w - 8 * u, h - 8 * u);
  }
  scan(pen, w, h);
}

// The port display, the flight page: the horizon (the nose comes up as the ship lifts), the
// heading across the top, and the height and the phase.
function drawFlight(pen, w, h, view) {
  const lifting = view.phase === 'lift' ? Math.sin(Math.PI * Math.min(1, view.flight)) : 0;
  const horizon = h * (0.55 + 0.25 * lifting);
  pen.fillStyle = '#2C6BA6';
  pen.fillRect(0, 0, w, horizon);
  pen.fillStyle = '#6E4723';
  pen.fillRect(0, horizon, w, h - horizon);
  pen.strokeStyle = '#F2F2F2';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(0, horizon);
  pen.lineTo(w, horizon);
  pen.stroke();
  for (const d of [-2, -1, 1, 2]) {
    const y = horizon - d * h * 0.12;
    pen.beginPath();
    pen.moveTo(w * 0.38, y);
    pen.lineTo(w * 0.62, y);
    pen.stroke();
  }
  pen.strokeStyle = '#F5C542';
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(w * 0.24, h * 0.55);
  pen.lineTo(w * 0.42, h * 0.55);
  pen.lineTo(w * 0.5, h * 0.62);
  pen.lineTo(w * 0.58, h * 0.55);
  pen.lineTo(w * 0.76, h * 0.55);
  pen.stroke();
  pen.fillStyle = 'rgba(4, 8, 11, 0.78)';
  pen.fillRect(0, 0, w, h * 0.16);
  pen.fillRect(0, h * 0.84, w, h * 0.16);
  const heading = view.outside === 'orbit' ? 90 : 0;
  for (let k = -2; k <= 2; k += 1) {
    const deg = (heading + k * 30 + 360) % 360;
    text(pen, String(deg / 10).padStart(2, '0'), w / 2 + k * w * 0.2, h * 0.08, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: k === 0 ? PAL.accent : '#E8FFF0', align: 'center', base: 'middle' });
  }
  const alt = view.phase === 'docked' ? 0 : view.outside === 'orbit' ? 320000 : Math.round(view.flight * 9000);
  const words = `ALT ${alt}`;
  text(pen, words, w * 0.04, h * 0.92, { font: fitFont(pen, words, w * 0.46, Math.round(h * 0.09), FACE, 700, 0), color: '#E8FFF0', base: 'middle' });
  const phase = PHASE[view.phase] ?? PHASE.docked;
  text(pen, phase, w * 0.96, h * 0.92, { font: fitFont(pen, phase, w * 0.46, Math.round(h * 0.08), FACE, 600, 0), color: PAL.accent, align: 'right', base: 'middle' });
  scan(pen, w, h);
}

// The starboard display, the engines: each one's speed as a bar and a figure, cold on the berth.
function drawEngines(pen, w, h, view) {
  pen.fillStyle = SCREEN;
  pen.fillRect(0, 0, w, h);
  text(pen, 'ENGINES  N1 %', w / 2, h * 0.09, { font: fitFont(pen, 'ENGINES  N1 %', w * 0.9, Math.round(h * 0.09), FACE, 700, 1), color: PAL.accent, align: 'center', base: 'middle', track: '1px' });
  const lit = view.thrust > 0.001;
  for (let i = 0; i < 4; i += 1) {
    const x = w * (0.14 + 0.24 * i);
    const top = h * 0.2;
    const tall = h * 0.52;
    pen.strokeStyle = '#5E7A70';
    pen.lineWidth = 2;
    pen.strokeRect(x - w * 0.06, top, w * 0.12, tall);
    const n = lit ? 0.22 + 0.76 * view.thrust * (0.985 + 0.015 * hash(i + 2)) : 0;
    pen.fillStyle = n > 0.95 ? '#FFB22E' : '#5BFF8E';
    pen.fillRect(x - w * 0.05, top + tall * (1 - n), w * 0.1, tall * n);
    const figure = lit ? String(Math.round(n * 100)) : 'OFF';
    text(pen, figure, x, h * 0.81, { font: fitFont(pen, figure, w * 0.2, Math.round(h * 0.085), FACE, 700, 0), color: '#E8FFF0', align: 'center', base: 'middle' });
    text(pen, String(i + 1), x, h * 0.92, { font: `700 ${Math.round(h * 0.075)}px ${FACE}`, color: '#9FB3AA', align: 'center', base: 'middle' });
  }
  scan(pen, w, h);
}

///////////////
// Shapes
///////////////

const plus = (c, ...moves) => [0, 1, 2].map((d) => moves.reduce((sum, [by, way]) => sum + by * way[d], c[d]));

// One triangle with a normal at each corner, wound to face them; its uvs from the canvas if `where` is given.
function facet(into, corners, normals, where) {
  const n = crossOf(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
  if (Math.hypot(...n) < 1e-12) return;
  const front = [0, 1, 2].reduce((sum, d) => sum + n[d] * (normals[0][d] + normals[1][d] + normals[2][d]), 0) >= 0;
  for (const k of front ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...corners[k]);
    into.normal.push(...unit(normals[k]));
    into.uv.push(...(where ? uvOf(where(corners[k])) : [0.5, 0.5]));
  }
}

// A tapered round piece from a to b, r0 at a and r1 at b, capped at b with its edge eased.
function cone(into, a, b, r0, r1, sides = 8, cap = true) {
  const turns = Math.max(12, sides);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? crossOf(axis, [1, 0, 0]) : crossOf(axis, [0, 1, 0]));
  const up = crossOf(side, axis);
  const ease = cap ? Math.min(r1 * 0.25, Math.hypot(...sub(b, a)) * 0.3) : 0;
  // Down its length: how far short of b, how wide, and how far its normal leans out along the axis.
  const rings = [[a, r0, 0], [plus(b, [-ease, axis]), r1, 0.15], ...(cap ? [[b, r1 - ease, 3]] : [])];
  const at = ([c, r, lean], i) => {
    const t = (i / turns) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    return [plus(c, [r, out]), plus(out, [lean, axis])];
  };
  for (let i = 0; i < turns; i += 1) {
    for (let k = 1; k < rings.length; k += 1) {
      const [p, q, s, t] = [at(rings[k - 1], i), at(rings[k], i), at(rings[k], i + 1), at(rings[k - 1], i + 1)];
      facet(into, [p[0], q[0], s[0]], [p[1], q[1], s[1]]);
      facet(into, [p[0], s[0], t[0]], [p[1], s[1], t[1]]);
    }
    if (cap) facet(into, [b, at(rings[2], i)[0], at(rings[2], i + 1)[0]], [axis, axis, axis]);
  }
}

// A moulding round a rounded rectangle on a surface: `c` its middle, `axes` across, up and out of
// the surface, `half` its half sizes, `corner` the radius of its corners, each turned in `turns`
// steps. `profile` runs outward, or inward from the edge, as [out from the edge, height]; `filled`
// closes it over its last line. With `where`, its picture comes from the canvas.
function moulding(into, c, axes, half, corner, turns, profile, filled = false, where = null) {
  const [u, v, n] = axes;
  const line = [];
  for (const [quarter, su, sv] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
    for (let i = 0; i <= turns; i += 1) {
      const t = ((quarter + i / turns) * Math.PI) / 2;
      line.push([su * (half[0] - corner), sv * (half[1] - corner), Math.cos(t), Math.sin(t)]);
    }
  }
  // Each line's lean, out along the surface and up off it, between the slopes either side of it.
  const way = profile[profile.length - 1][0] > profile[0][0] ? 1 : -1;
  const slopes = profile.slice(1).map(([out, high], k) => [-way * (high - profile[k][1]), way * (out - profile[k][0])]);
  const leans = profile.map((_, k) => {
    const [p, q] = [slopes[k - 1] ?? [0, 0], slopes[k] ?? (filled ? [0, 0.02] : [0, 0])];
    return [p[0] + q[0], p[1] + q[1]];
  });
  const at = (k, j) => {
    const [cu, cv, nu, nv] = line[j % line.length];
    const [out, high] = profile[k];
    const r = corner + out;
    return [plus(c, [cu + nu * r, u], [cv + nv * r, v], [high, n]), plus([0, 0, 0], [leans[k][0] * nu, u], [leans[k][0] * nv, v], [leans[k][1], n])];
  };
  for (let j = 0; j < line.length; j += 1) {
    for (let k = 1; k < profile.length; k += 1) {
      const [p, q, s, t] = [at(k - 1, j), at(k, j), at(k, j + 1), at(k - 1, j + 1)];
      facet(into, [p[0], q[0], s[0]], [p[1], q[1], s[1]], where);
      facet(into, [p[0], s[0], t[0]], [p[1], s[1], t[1]], where);
    }
    if (filled) {
      const last = profile.length - 1;
      facet(into, [plus(c, [profile[last][1], n]), at(last, j)[0], at(last, j + 1)[0]], [n, n, n], where);
    }
  }
}

// A plate standing `deep` off a surface, its corners round and its edge eased.
function pad(into, c, axes, half, deep, corner = 0.006, turns = 2, where = null) {
  const ease = Math.min(deep * 0.6, corner * 0.9);
  moulding(into, c, axes, half, corner, turns, [[0, 0], [0, deep - ease], [-ease * 0.3, deep - ease * 0.3], [-ease, deep]], true, where);
}

// The ways a plate faces: off the panel toward the seat, up off a console.
const ON_PANEL = [[1, 0, 0], [0, 1, 0], [0, 0, -1]];
const ON_TOP = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];

// A round bezel on the panel's face: a ring r0 to r1 standing `deep` proud of it, rolled over its rim.
function bezelRing(into, cx, cy, r0, r1, deep) {
  const wide = r1 - r0;
  moulding(into, [cx, cy, F], ON_PANEL, [r0, r0], r0, 7, [[0, 0], [wide * 0.12, deep * 0.75], [wide * 0.4, deep], [wide * 0.7, deep * 0.9], [wide, deep * 0.45], [wide, 0]]);
}

// A box with rounded edges about `c`, turned to its three axes, with its half sizes along them.
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function soft(into, c, axes, half, radius, steps = 2) {
  const box = roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps);
  const { position, normal } = box.attributes;
  const turned = (list, i) => [0, 1, 2].map((d) => axes[0][d] * list.getX(i) + axes[1][d] * list.getY(i) + axes[2][d] * list.getZ(i));
  for (let i = 0; i < position.count; i += 3) {
    const three = [i, i + 1, i + 2];
    facet(into, three.map((k) => plus(turned(position, k), [1, c])), three.map((k) => turned(normal, k)));
  }
  box.dispose();
}

// A tube bent smoothly through points, `repeat` metres of it to one repeat of its picture.
function pipe(into, points, radius, steps = 16, sides = 8, repeat = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const tube = new THREE.TubeGeometry(curve, steps, radius, sides, false).toNonIndexed();
  const { position, normal, uv } = tube.attributes;
  const times = curve.getLength() / repeat;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv.getX(i) * times, uv.getY(i));
  }
  tube.dispose();
}

// A plate or a box standing on a console's top, moulded, painted from `where` on the canvas.
function raised(into, box, where) {
  const [x0, x1] = box.x;
  const [z0, z1] = box.z;
  pad(into, [(x0 + x1) / 2, CT, (z0 + z1) / 2], ON_TOP, [(x1 - x0) / 2, (z1 - z0) / 2], box.high, 0.01, 3, ([x, , z]) => where(x, z));
}

// A toggle on the panel's face: its base and its bat, thrown up.
function toggle(base, bat, x, y) {
  cube(base, 0.016, 0.016, 0.008, x, y, F - 0.004, ['+w']);
  rod(bat, [x, y, F - 0.008], [x, y + 0.011, F - 0.03], 0.0028, 4);
  cube(bat, 0.006, 0.006, 0.006, x, y + 0.012, F - 0.032);
}

// A knob on the panel's face.
function knob(into, x, y, r = 0.012) {
  cone(into, [x, y, F], [x, y, F - 0.02], r, r * 0.86, 8);
}

// A lamp's face, lettered, whose colour idle sets: dark when out, bright when lit.
function lamp(parent, name, w, h, lines, [x, y, z]) {
  const ppm = 1400;
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), (pen, cw, ch) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, cw, ch);
    pen.strokeStyle = '#1A1A1A';
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, cw - 3, ch - 3);
    lines.forEach((words, i) => {
      const yy = ch * ((i + 0.5) / lines.length);
      text(pen, words, cw / 2, yy, { font: fitFont(pen, words, cw * 0.84, Math.round((ch / lines.length) * 0.62), FACE, 700, 1), color: '#1A1208', align: 'center', base: 'middle', track: '1px' });
    });
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, color: '#3A2A12', toneMapped: false, fog: false }));
  face.name = name;
  face.position.set(x, y, z);
  face.rotation.y = Math.PI;
  parent.add(face);
  return face;
}

///////////////
// Building
///////////////

// The grime every surface here has under its photographed grain: handled, but looked after.
const GRIME = { ship: 'manta', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0, relief: 0.12, spread: 0.15, dirt: '#24201B', contrast: 1.2 };

export function build({ zones }) {
  const zone = zones.cockpit;
  const s = roomSurfaces();
  // The hazard stripes drawn finer than the kit's: the seat's headbox shows them at arm's length.
  s.stripes.map = canvasTex(256, 256, stripes);
  s.stripes.map.wrapS = s.stripes.map.wrapT = THREE.RepeatWrapping;
  const webbing = std('#7C7A62', { rough: 0.95, metal: 0 });
  // Drawn half as fine again as it is laid out, so the small lettering on the walls is sharp.
  const atlas = canvasTex(ATLAS[0] * 1.5, ATLAS[1] * 1.5, (pen) => {
    pen.scale(1.5, 1.5);
    paintAtlas(pen, ...ATLAS);
  });
  const face = std('#FFFFFF', { rough: 0.72, metal: 0.1, flat: false });
  face.map = atlas;
  wear(face, { ...GRIME, set: 'plastic', setScale: 0.4, setStrength: [1, 2, 1.5], fill: 3.2 });
  const net = std('#FFFFFF', { rough: 0.95, metal: 0, flat: false, side: THREE.DoubleSide });
  net.map = canvasTex(128, 128, paintNet);
  net.alphaTest = 0.4;
  const B = {};
  for (const key of ['wall', 'dark', 'shield', 'bezel', 'steel', 'face', 'rail', 'deck', 'webbing', 'stripes', 'red', 'bag', 'net', 'green', 'amber', 'redLit', 'white', 'shieldTop', 'roll', 'stitch', 'visor']) B[key] = bin();
  // The glare shield's top is matte very dark grey hide, not black; its edge roll is a shade lighter;
  // the stitching along it is pale thread. They take more of the dim light between the lamps than
  // the rest does, so they keep their shape against the dark outside.
  const hide = { ...GRIME, set: 'leather', setScale: 0.35, setStrength: [0.8, 4, 2], fill: 3.2 };
  const shieldMat = wear(std('#3A4046', { rough: 0.86, metal: 0 }), hide);
  const roll = wear(std('#4E555B', { rough: 0.7, metal: 0 }), hide);
  // The dark grey enamel of the seat, the consoles' flanks and the frames: more of it too, so it
  // keeps its edges where the lamps do not reach.
  const darkMat = wear(std(COCKPIT_DARK, { rough: 0.6, metal: 0.15 }), { ...GRIME, set: 'plastic', setScale: 0.4, setStrength: [1.2, 2, 1.5], fill: 6 });
  const stitch = std('#8A9399', { rough: 0.8, metal: 0 });
  // The sun visors: blue-tinted plates, nearly clear.
  const visor = std('#2F66B0', { rough: 0.25, metal: 0, side: THREE.DoubleSide });
  visor.transparent = true;
  visor.opacity = 0.66;

  // ---- The well: its floor, its walls up to the sill, the canopy rails along the sill ----
  quad(B.deck, [[-W, WELL, BAY0], [W, WELL, BAY0], [W, WELL, FOOT_END], [-W, WELL, FOOT_END]], [0, 1, 0]);
  for (const side of [1, -1]) {
    const runs = side > 0 ? [[BAY0, BAY1, WELL], [BAY1, F, CT]] : [[BAY0, BAY1, WELL], [BAY1, NOTCH[0], CT]];
    for (const [z0, z1, foot] of runs) {
      const n = Math.max(1, Math.ceil((z1 - z0) / 0.15));
      for (let i = 0; i < n; i += 1) {
        const za = z0 + ((z1 - z0) * i) / n;
        const zb = z0 + ((z1 - z0) * (i + 1)) / n;
        const corners = [[side * W, foot, za], [side * W, foot, zb], [side * W, edgeY(zb) - 0.05, zb], [side * W, edgeY(za) - 0.05, za]];
        if (foot === WELL) painted(B.face, corners, [-side, 0, 0], ([, y, z]) => (side > 0 ? AT.wallPort : AT.wallStar)(z, y));
        else painted(B.face, corners, [-side, 0, 0], ([, y, z]) => (side > 0 ? AT.cwallPort : AT.cwallStar)(z, y));
      }
    }
    // The rail along the sill: its top just over the glass's edge, its inner face down to the wall.
    const end = side > 0 ? F : NOTCH[0];
    const n = Math.ceil((end - BAY0) / 0.15);
    for (let i = 0; i < n; i += 1) {
      const za = BAY0 + ((end - BAY0) * i) / n;
      const zb = BAY0 + ((end - BAY0) * (i + 1)) / n;
      const [ya, yb] = [edgeY(za) + 0.008, edgeY(zb) + 0.008];
      for (let k = 1; k < RAIL.length; k += 1) {
        const [[xp, yp], [xq, yq]] = [RAIL[k - 1], RAIL[k]];
        quad(B.rail, [[side * xp, ya + yp, za], [side * xq, ya + yq, za], [side * xq, yb + yq, zb], [side * xp, yb + yp, zb]], [side * (yq - yp || -1e-3), xp - xq || 1e-3, 0]);
      }
    }
    const ye = edgeY(end) + 0.008;
    for (let k = 2; k < RAIL.length; k += 1) {
      const [[xp, yp], [xq, yq]] = [RAIL[k - 1], RAIL[k]];
      quad(B.rail, [[side * xp, ye + yp, end], [side * xq, ye + yq, end], [side * 0.975, ye + yq, end], [side * 0.975, ye + yp, end]], [0, 0, side > 0 ? -1 : 1]);
    }
    // A lamp under each rail, beside the seat, shining down into the well.
    const ly = edgeY(4.0) - 0.05;
    soft(B.bezel, [side * 0.835, ly - 0.012, 4.0], SQUARE, [0.025, 0.015, 0.04], 0.01);
    cube(B.white, 0.032, 0.006, 0.056, side * 0.832, ly - 0.03, 4.0);
  }

  // ---- The consoles at hip height ----
  for (const side of [1, -1]) {
    quad(B.dark, [[side * CIN, WELL, BAY1], [side * CIN, WELL, F], [side * CIN, CT, F], [side * CIN, CT, BAY1]], [-side, 0, 0]);
    quad(B.dark, [[side * CIN, WELL, BAY1], [side * W, WELL, BAY1], [side * W, CT, BAY1], [side * CIN, CT, BAY1]], [0, 0, -1]);
    painted(B.face, [[side * CIN, CT, BAY1], [side * W, CT, BAY1], [side * W, CT, F], [side * CIN, CT, F]], [0, 1, 0], ([x, , z]) => (side > 0 ? AT.port : AT.star)(x, z));
    // Its edges are rolled: along its inner side, across its aft end and down that corner.
    rod(B.dark, [side * CIN, CT - 0.008, BAY1], [side * CIN, CT - 0.008, F], 0.011, 10);
    rod(B.dark, [side * CIN, CT - 0.008, BAY1], [side * W, CT - 0.008, BAY1], 0.011, 10);
    rod(B.dark, [side * CIN, WELL, BAY1], [side * CIN, CT - 0.008, BAY1], 0.011, 10);
  }
  // The step plate runs on out over the sill to the doorway, between the panel's end and a cheek.
  painted(B.face, [[OUTER, CT, NOTCH[0]], [-W, CT, NOTCH[0]], [-W, CT, NOTCH[1]], [OUTER, CT, NOTCH[1]]], [0, 1, 0], ([x, , z]) => AT.star(x, z));
  quad(B.dark, [[OUTER, CT - 0.05, NOTCH[0]], [OUTER, CT - 0.05, NOTCH[1]], [OUTER, CT, NOTCH[1]], [OUTER, CT, NOTCH[0]]], [-1, 0, 0]);
  quad(B.wall, [[OUTER, CT, NOTCH[0]], [-W, CT, NOTCH[0]], [-W, edgeY(NOTCH[0]) - 0.05, NOTCH[0]], [OUTER, edgeY(NOTCH[0]) - 0.05, NOTCH[0]]], [0, 0, 1]);
  quad(B.wall, [[OUTER, CT, F], [-W, CT, F], [-W, 3.7, F], [OUTER, 3.7, F]], [0, 0, -1]);

  // Port: the throttle quadrant, the fuel boost toggles aft of it with their lamps, the flap lever
  // ahead, the oxygen lever aft.
  raised(B.face, QUADRANT, AT.port);
  for (const z of [FUEL, FLAPS, [3.93, 4.15]]) raised(B.face, { x: [0.575, 0.805], z, high: PROUD }, AT.port);
  for (let i = 0; i < 4; i += 1) {
    const x = 0.6 + 0.06 * i;
    const z = FUEL[0] + 0.1;
    cube(B.bezel, 0.018, 0.008, 0.018, x, CT + PROUD + 0.003, z);
    rod(B.steel, [x, CT + 0.006, z], [x, CT + 0.03, z + 0.01], 0.003, 4);
    cube(B.green, 0.012, 0.004, 0.008, x, CT + PROUD + 0.002, z + 0.05);
  }
  bar(B.steel, [0.7, CT, FLAPS[0] + 0.1], [0.7, CT + 0.05, FLAPS[0] + 0.12], 0.008, 0.008);
  soft(B.bag, [0.7, CT + 0.058, FLAPS[0] + 0.122], SQUARE, [0.022, 0.012, 0.016], 0.009);
  bar(B.steel, [0.62, CT + 0.004, 4.0], [0.62, CT + 0.03, 4.06], 0.012, 0.012);
  soft(B.red, [0.62, CT + 0.035, 4.065], SQUARE, [0.015, 0.01, 0.01], 0.007);

  // Starboard: the radio and nav boxes, their knobs and lit windows.
  for (const box of [RADIO, NAV]) {
    raised(B.face, box, AT.star);
    const y = CT + box.high;
    const zc = (box.z[0] + box.z[1]) / 2;
    cube(B.amber, 0.1, 0.004, 0.035, -0.69, y + 0.002, zc);
    for (const x of [-0.6, -0.78]) cone(B.bezel, [x, y, zc - 0.05], [x, y + 0.022, zc - 0.05], 0.015, 0.013, 8);
    for (const x of [-0.63, -0.75]) cone(B.bezel, [x, y, zc + 0.055], [x, y + 0.016, zc + 0.055], 0.01, 0.009, 6);
  }

  // ---- The panel ----
  const columns = [-0.82, -0.72, -0.62, -CIN, -0.46, -0.36, -0.26, -PED, -0.085, 0, 0.085, PED, 0.26, 0.36, 0.46, CIN, 0.62, 0.72, 0.82];
  for (let i = 0; i < columns.length - 1; i += 1) {
    const [x0, x1] = [columns[i], columns[i + 1]];
    const foot = panelFoot((x0 + x1) / 2);
    painted(B.face, [[x0, foot, F], [x1, foot, F], [x1, panelTop(x1), F], [x0, panelTop(x0), F]], [0, 0, -1], ([x, y]) => AT.panel(x, y));
  }
  // The painted plates set in it, each standing a little off it, with a screw in each corner.
  for (const [x0, y0, x1, y1] of PLATES) {
    const [half, high] = [Math.abs(x1 - x0) / 2, (y1 - y0) / 2];
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    pad(B.face, [x, y, F], ON_PANEL, [half, high], PROUD, 0.007, 2, ([px, py]) => AT.panel(px, py));
    for (const i of [1, -1]) for (const j of [1, -1]) pad(B.steel, [x + i * (half - 0.0095), y + j * (high - 0.0095), F - PROUD], ON_PANEL, [0.0038, 0.0038], 0.0016, 0.0038, 2);
  }
  // The frame round its sections, standing a little proud.
  const towards = [0, 0, -1];
  for (const side of [1, -1]) {
    rod(B.dark, [side * PED, KNEE, F - 0.006], [side * PED, 3.75, F - 0.006], 0.0075, 8);
    rod(B.dark, [side * PED, KNEE, F - 0.006], [side * CIN, KNEE, F - 0.006], 0.0075, 8);
    rod(B.dark, [side * CIN, KNEE, F - 0.006], [side * CIN, CT, F - 0.006], 0.0075, 8);
    rod(B.dark, [side * PED, CT, F - 0.006], [side * W, CT, F - 0.006], 0.0075, 8);
    rod(B.dark, [side * 0.64, CT, F - 0.006], [side * 0.64, panelTop(0.64), F - 0.006], 0.0075, 8);
  }
  // The displays' bezels and the buttons round each screen.
  for (const item of [DISPLAY, ...FLANK]) {
    const [x, y] = item.at;
    const [bw, bh] = item.bezel;
    const deep = 0.024;
    // A moulded frame, its lip rolled down to the glass, on a backing plate.
    moulding(B.bezel, [x, y, F], ON_PANEL, [bw / 2, bh / 2], 0.012, 3, [[0, 0], [0, deep - 0.007], [-0.002, deep - 0.002], [-0.007, deep]], true);
    moulding(B.bezel, [x, y, F - deep], ON_PANEL, [item.w / 2 - 0.004, item.h / 2 - 0.004], 0.004, 2, [[0, 0], [0.001, 0.0045], [0.003, 0.006], [0.006, 0.0045], [0.0075, 0]]);
    const across = Math.round((item.w / 0.25) * 4);
    for (let k = 0; k < across; k += 1) {
      const bx = x - item.w / 2 + (item.w * (k + 0.5)) / across;
      for (const sy of [-1, 1]) pad(B.dark, [bx, y + sy * (item.h / 2 + (bh - item.h) / 4), F - deep], ON_PANEL, [0.01, 0.006], 0.007, 0.0025, 1);
    }
    const down = Math.round((item.h / 0.215) * 5);
    for (let k = 0; k < down; k += 1) {
      const by = y - item.h / 2 + (item.h * (k + 0.5)) / down;
      for (const sx of [-1, 1]) pad(B.dark, [x + sx * (item.w / 2 + (bw - item.w) / 4), by, F - deep], ON_PANEL, [0.006, 0.01], 0.007, 0.0025, 1);
    }
  }
  const status = display(zone, 'cockpit-status', DISPLAY.w, DISPLAY.h, 1600, DISPLAY.at);
  const flightPage = display(zone, 'cockpit-flight-page', FLANK[0].w, FLANK[0].h, 1600, FLANK[0].at);
  const enginePage = display(zone, 'cockpit-engine-page', FLANK[1].w, FLANK[1].h, 1600, FLANK[1].at);
  // The standby gauges' bezels, each with its setting knob.
  for (const gauge of GAUGES) {
    const [x, y] = gauge.at;
    bezelRing(B.bezel, x, y, gauge.r * 0.88, gauge.r * 1.08, 0.014);
    cone(B.bezel, [x + gauge.r * 0.8, y - gauge.r * 0.8, F], [x + gauge.r * 0.8, y - gauge.r * 0.8, F - 0.016], 0.007, 0.006, 6);
  }
  // The master arm's toggle, and the guarded switches under the starboard display.
  toggle(B.bezel, B.steel, 0.355, 3.47);
  for (let i = 0; i < 3; i += 1) {
    const x = -0.23 - 0.06 * i;
    toggle(B.bezel, B.steel, x, 3.474);
    soft(B.red, [x, 3.478, F - 0.018], SQUARE, [0.013, 0.018, 0.009], 0.005);
  }
  // The gear handle: a lever out of its slot to a wheel knob; the three green lamps over it, and the
  // red one that is lit while the gear moves.
  bar(B.steel, [GEAR[0], GEAR[1] - 0.025, F - 0.004], [GEAR[0], GEAR[1] + 0.02, F - 0.07], 0.016, 0.01, [1, 0, 0]);
  for (const side of [1, -1]) cone(B.bag, [GEAR[0], GEAR[1] + 0.024, F - 0.08], [GEAR[0] + side * 0.012, GEAR[1] + 0.024, F - 0.08], 0.031, 0.029, 20);
  for (const [dx, dy] of [[0, 0.115], [-0.022, 0.085], [0.022, 0.085]]) {
    cube(B.bezel, 0.018, 0.018, 0.006, GEAR[0] + dx, GEAR[1] + dy, F - 0.003);
    cube(B.green, 0.013, 0.013, 0.004, GEAR[0] + dx, GEAR[1] + dy, F - 0.007);
  }
  cube(B.redLit, 0.014, 0.014, 0.004, GEAR[0] - 0.065, GEAR[1] + 0.1, F - 0.004);
  // The fire handles: red T handles standing off the panel.
  for (const [x, y] of FIRE) {
    rod(B.steel, [x, y, F], [x, y, F - 0.045], 0.005, 6);
    soft(B.red, [x, y, F - 0.05], SQUARE, [0.05, 0.011, 0.009], 0.008);
  }
  // The knee panels: the audio panel's knobs and mic toggles, the engine start toggles and lamps.
  for (let i = 0; i < 4; i += 1) {
    knob(B.bezel, 0.24 + 0.085 * i, 3.33);
    toggle(B.bezel, B.steel, 0.24 + 0.085 * i, 3.255);
    toggle(B.bezel, B.steel, -0.24 - 0.085 * i, 3.33);
    cube(B.bezel, 0.016, 0.012, 0.005, -0.24 - 0.085 * i, 3.265, F - 0.003);
    cube(i < 2 ? B.green : B.amber, 0.011, 0.008, 0.004, -0.24 - 0.085 * i, 3.265, F - 0.006);
  }
  // The pedestal: the nav keypad, three keys by four, and its lit strip.
  pad(B.dark, [0, 3.22, F], ON_PANEL, [0.1, 0.1], 0.02, 0.01, 3);
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 4; j += 1) pad(B.face, [-0.055 + 0.055 * i, 3.155 + 0.042 * j, F - 0.02], ON_PANEL, [0.021, 0.015], 0.012, 0.005, 2, ([x, y]) => AT.keys(x, y));
  }
  cube(B.amber, 0.13, 0.016, 0.004, 0, 3.355, F - 0.021);
  // The row under the shield: the engines' four lamps, port of the middle display's top.
  for (let i = 0; i < 4; i += 1) {
    const x = 0.1 + 0.022 * i;
    cube(B.bezel, 0.017, 0.017, 0.006, x, HOME[1], F - 0.003);
    cube(B.green, 0.012, 0.012, 0.004, x, HOME[1], F - 0.007);
  }

  // ---- The glare shield: its lip over the panel, its top run forward under the windscreen ----
  const rows = [];
  for (let i = 0; i <= 12; i += 1) {
    const z = HOOD + ((CANOPY.fore - 0.01 - HOOD) * i) / 12;
    const row = [];
    for (let j = 0; j <= 16; j += 1) {
      const x = (-1 + j / 8) * canopyHalf(z) * 0.985;
      row.push([x, Math.min(shieldTop(x) - 0.1 * Math.max(0, z - 5.35), glassAt(x, z) - 0.025), z]);
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < rows[i].length - 1; j += 1) quad(B.shieldTop, [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], [0, 1, 0]);
  }
  const lip = rows[0];
  for (let j = 0; j < lip.length - 1; j += 1) {
    const [a, b] = [lip[j], lip[j + 1]];
    quad(B.shield, [[a[0], a[1] - 0.04, HOOD], [b[0], b[1] - 0.04, HOOD], b, a], towards);
    quad(B.shield, [[a[0], a[1] - 0.04, HOOD], [b[0], b[1] - 0.04, HOOD], [b[0], b[1] - 0.04, F], [a[0], a[1] - 0.04, F]], [0, -1, 0]);
    // The padded edge roll along the lip, and a line of stitching a hand back from it.
    rod(B.roll, [a[0], a[1] - 0.012, HOOD + 0.006], [b[0], b[1] - 0.012, HOOD + 0.006], 0.024, 16);
    rod(B.stitch, [a[0], a[1] + 0.003, HOOD + 0.05], [b[0], b[1] + 0.003, HOOD + 0.05], 0.0035, 4);
  }
  // The striped housing in the middle of the shield, the master caution lamp in its face and a red
  // fire lamp either side.
  const box = { y: [shieldTop(0) - 0.075, shieldTop(0) + 0.022], z: [HOOD - 0.055, HOOD + 0.01] };
  const boxY = (box.y[0] + box.y[1]) / 2;
  cube(B.stripes, 0.15, box.y[1] - box.y[0], box.z[1] - box.z[0], 0, boxY, (box.z[0] + box.z[1]) / 2);
  const caution = lamp(zone, 'cockpit-caution', 0.09, 0.05, ['MASTER', 'CAUTION'], [0, boxY, box.z[0] - 0.002]);
  for (const side of [1, -1]) cube(B.redLit, 0.012, 0.012, 0.004, side * 0.062, boxY, box.z[0] - 0.002);

  // The HOME button, amber, beside the top of the middle display.
  const home = new THREE.Group();
  home.name = 'cockpit-home';
  zone.add(home);
  pad(B.bezel, [HOME[0], HOME[1], F], ON_PANEL, [0.036, 0.023], 0.012, 0.006, 3);
  const homeFace = lamp(home, 'cockpit-home-face', 0.06, 0.034, ['HOME'], [HOME[0], HOME[1], F - 0.0135]);
  hitBox(home, 'cockpit-home-reach', 0.1, 0.07, 0.07, HOME[0], HOME[1], F - 0.03);

  // ---- The footwell: the pedestal, the knee holes, the pedals, the stick ----
  for (const side of [1, -1]) {
    quad(B.dark, [[side * PED, WELL, F], [side * PED, WELL, FOOT_END], [side * PED, KNEE, FOOT_END], [side * PED, KNEE, F]], [side, 0, 0]);
    quad(B.dark, [[side * PED, KNEE, F], [side * CIN, KNEE, F], [side * CIN, KNEE, FOOT_END], [side * PED, KNEE, FOOT_END]], [0, -1, 0]);
    quad(B.dark, [[side * CIN, WELL, F], [side * CIN, WELL, FOOT_END], [side * CIN, KNEE, FOOT_END], [side * CIN, KNEE, F]], [-side, 0, 0]);
    // A rudder pedal: its plate raked back, the arm up to its pivot under the panel, a toe strap,
    // and the heel rest on the floor.
    const px = side * 0.33;
    soft(B.bezel, [px, 3.0, 5.78], [[1, 0, 0], [0, Math.cos(0.35), -Math.sin(0.35)], [0, Math.sin(0.35), Math.cos(0.35)]], [0.055, 0.1, 0.012], 0.009);
    bar(B.steel, [px, 3.05, 5.82], [px, KNEE - 0.01, 5.9], 0.03, 0.018, [0, 0, 1]);
    bar(B.dark, [px - 0.05, 3.04, 5.75], [px + 0.05, 3.04, 5.75], 0.025, 0.01);
    cube(B.dark, 0.12, 0.03, 0.12, px, WELL + 0.015, 5.68);
  }
  quad(B.dark, [[-CIN, WELL, FOOT_END], [CIN, WELL, FOOT_END], [CIN, KNEE, FOOT_END], [-CIN, KNEE, FOOT_END]], towards);
  const stickZ = 4.86;
  cone(B.bezel, [0, WELL, stickZ], [0, WELL + 0.17, stickZ], 0.075, 0.03, 18);
  rod(B.steel, [0, WELL + 0.15, stickZ], [0, 3.44, stickZ + 0.02], 0.014, 6);
  soft(B.bezel, [0, 3.52, stickZ + 0.035], [[1, 0, 0], [0, Math.cos(0.18), Math.sin(0.18)], [0, -Math.sin(0.18), Math.cos(0.18)]], [0.022, 0.075, 0.027], 0.019, 3);
  soft(B.red, [0, 3.5, stickZ + 0.002], SQUARE, [0.006, 0.015, 0.01], 0.005);
  soft(B.steel, [0, 3.6, stickZ + 0.05], SQUARE, [0.009, 0.007, 0.009], 0.005);
  cube(B.red, 0.012, 0.008, 0.012, -0.012, 3.598, stickZ + 0.072);

  // ---- The seat ----
  // The back and its cushion, the headbox and its pad, the headbox's striped top and the
  // parachute pack behind; the bucket, its sides and runners; the catapult rails.
  const seat = new THREE.Group();
  seat.name = 'cockpit-seat';
  zone.add(seat);
  const pads = bin();
  const lean = [[1, 0, 0], UPB, OUTB];
  // The back's cushion is stuffed in three rolls, sewn down between them.
  soft(B.dark, backAt(0.42, -0.06), lean, [0.24, 0.47, 0.05], 0.03);
  for (const [v, tall] of [[0.145, 0.127], [0.41, 0.142], [0.688, 0.138]]) soft(pads, backAt(v, 0.02), lean, [0.21, tall, 0.04], 0.034, 3);
  soft(B.dark, backAt(0.98, -0.02), lean, [0.17, 0.15, 0.1], 0.028, 3);   // the headbox, narrower than the back and low behind the head
  soft(pads, backAt(0.95, 0.09), lean, [0.12, 0.1, 0.02], 0.018, 3);
  block(B.stripes, backAt(1.126, -0.02), lean, [0.142, 0.006, 0.072]);
  soft(pads, backAt(0.55, -0.17), lean, [0.2, 0.3, 0.06], 0.035, 3);
  // The headbox's rear with its warning triangle and the pack's rear with its card and pull tab,
  // painted; two straps down the pack.
  const rear = OUTB.map((k) => -k);
  const seatPlate = (half, v1, v0, w, t0) => {
    const middle = backAt((v0 + v1) / 2, w, 0);
    pad(B.face, middle, [[1, 0, 0], UPB, rear], [half, (v1 - v0) / 2], 0.006, 0.02, 4, (p) => AT.seat(half - p[0], t0 + v1 - (v0 + v1) / 2 - sub(p, middle).reduce((sum, k, d) => sum + k * UPB[d], 0)));
  };
  seatPlate(SEAT_BACK.head[0] / 2, 0.98 + SEAT_BACK.head[1] / 2, 0.98 - SEAT_BACK.head[1] / 2, -0.1215, 0);
  seatPlate(SEAT_BACK.pack[0] / 2, 0.85, 0.85 - SEAT_BACK.pack[1], -0.2315, 0.27);
  for (const side of [1, -1]) bar(B.webbing, backAt(0.86, -0.236, side * 0.14), backAt(0.26, -0.236, side * 0.14), 0.04, 0.006, OUTB);
  soft(B.dark, [0, (3.22 + WELL + 0.08) / 2, SZ + 0.01], SQUARE, [0.25, (3.22 - WELL - 0.08) / 2, 0.27], 0.03);
  for (const side of [1, -1]) {
    soft(B.dark, [side * 0.2625, 3.32, SZ + 0.01], SQUARE, [0.0125, 0.1, 0.25], 0.012, 3);
    cube(B.dark, 0.05, 0.08, 0.5, side * 0.18, WELL + 0.04, SZ - 0.02);
    rod(B.steel, backAt(-0.48, -0.16, side * 0.215), backAt(1.12, -0.16, side * 0.215), 0.018, 16);
    cone(B.steel, backAt(1.11, -0.16, side * 0.215), backAt(1.128, -0.16, side * 0.215), 0.018, 0.018, 16);
    // The ejection handles, striped, at the front of each side of the bucket.
    pipe(B.stripes, [[SEAT_PAN, 0.14], [3.36, 0.153], [3.388, 0.17], [3.392, 0.205], [3.388, 0.238], [3.36, 0.252], [SEAT_PAN, 0.26]].map(([y, z]) => [side * 0.28, y, SZ + z]), 0.012, 20, 10, 0.06);
    // The harness: a shoulder strap over the top of the back and down its face, a lap belt and a
    // crotch strap to the buckle.
    bar(B.webbing, backAt(0.86, -0.02, side * 0.1), backAt(0.8, 0.065, side * 0.095), 0.045, 0.006, OUTB);
    bar(B.webbing, backAt(0.8, 0.065, side * 0.095), backAt(0.1, 0.065, side * 0.075), 0.045, 0.006, OUTB);
    bar(B.webbing, [side * 0.075, SEAT_PAN + 0.008, SZ - 0.15], [side * 0.03, SEAT_PAN + 0.008, SZ + 0.08], 0.045, 0.006);
    bar(B.webbing, [side * 0.22, SEAT_PAN + 0.006, SZ - 0.18], [side * 0.04, SEAT_PAN + 0.01, SZ + 0.08], 0.05, 0.006);
  }
  // The cushion and its front roll, the strap up from between the knees, the buckle.
  soft(pads, [0, SEAT_PAN - 0.04, SZ + 0.01], SQUARE, [0.22, 0.04, 0.23], 0.035, 3);
  soft(pads, [0, SEAT_PAN - 0.03, SZ + 0.245], SQUARE, [0.22, 0.035, 0.035], 0.034, 4);
  bar(B.webbing, [0, SEAT_PAN + 0.006, SZ + 0.26], [0, SEAT_PAN + 0.01, SZ + 0.09], 0.045, 0.006);
  soft(B.steel, [0, SEAT_PAN + 0.016, SZ + 0.08], SQUARE, [0.0375, 0.01, 0.0325], 0.009);
  // The seat-adjust lever on the starboard side.
  bar(B.dark, [-0.276, 3.25, SZ - 0.1], [-0.3, 3.37, SZ - 0.05], 0.014, 0.014);
  soft(B.bezel, [-0.3, 3.375, SZ - 0.05], SQUARE, [0.015, 0.015, 0.015], 0.013, 3);
  mesh(seat, pads, wear(s.harness, { ...GRIME, set: 'canvas', setScale: 0.22, setStrength: [0.9, 2.4, 1], fill: 3.5 }), 'cockpit-seat-pads');
  hitBox(seat, 'cockpit-seat-reach', 0.56, 1.4, 0.62, 0, 3.55, SZ - 0.1);

  // ---- The fold-down foot step by the door: its plate, its striped nose, its hinge and struts ----
  const fx = [-CIN, -0.26];                                 // the plan's foot step, edge to edge
  const fz = [3.45, 5.0];
  soft(B.dark, [(fx[0] + fx[1]) / 2, FOOT_STEP - 0.0145, (fz[0] + fz[1]) / 2], SQUARE, [(fx[1] - fx[0]) / 2, 0.0125, (fz[1] - fz[0]) / 2], 0.012, 3);
  quad(B.deck, [[fx[0] + 0.012, FOOT_STEP, fz[0] + 0.012], [fx[1] - 0.012, FOOT_STEP, fz[0] + 0.012], [fx[1] - 0.012, FOOT_STEP, fz[1] - 0.012], [fx[0] + 0.012, FOOT_STEP, fz[1] - 0.012]], [0, 1, 0]);
  cube(B.stripes, fx[1] - fx[0] - 0.026, 0.006, 0.026, (fx[0] + fx[1]) / 2, FOOT_STEP + 0.002, fz[1] - 0.026);
  rod(B.steel, [fx[0], FOOT_STEP - 0.012, fz[0]], [fx[0], FOOT_STEP - 0.012, fz[1]], 0.012, 6);
  for (const z of [fz[0] + 0.12, fz[1] - 0.12]) rod(B.steel, [fx[1] - 0.02, FOOT_STEP - 0.025, z], [fx[0], FOOT_STEP - 0.3, z], 0.008, 4);

  // ---- The bay behind the seat ----
  // The aft bulkhead, up to the glass, round the opening down to the companion.
  const aftTop = (x) => glassAt(x, BAY0) - 0.012;
  const cuts = [-0.95, -W, -0.6, -HATCH_X, -0.18, 0, 0.18, HATCH_X, 0.6, W, 0.95];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const [x0, x1] = [cuts[i], cuts[i + 1]];
    if (Math.abs((x0 + x1) / 2) < HATCH_X) continue;   // the opening runs up to the glass: no header at the height of the eye
    const foot = WELL;
    painted(B.face, [[x0, foot, BAY0], [x1, foot, BAY0], [x1, aftTop(x1), BAY0], [x0, aftTop(x0), BAY0]], [0, 0, 1], ([x, y]) => AT.aft(x, y));
  }
  // The coaming round the opening: its posts, its header and a striped lip at its foot.
  for (const side of [1, -1]) cube(B.dark, 0.05, HATCH_TOP - WELL + 0.05, 0.05, side * (HATCH_X + 0.025), (WELL + HATCH_TOP + 0.05) / 2, BAY0 + 0.025);
  cube(B.stripes, HATCH_X * 2, 0.02, 0.07, 0, WELL + 0.01, BAY0 + 0.035);
  // The grab rail round it, on stand-offs.
  const rail = [[-0.44, WELL + 0.1], [-0.44, HATCH_TOP + 0.07], [0.44, HATCH_TOP + 0.07], [0.44, WELL + 0.1]];
  // The two uprights only: a bar across the head of the hatch stood at the height of an eye coming up the stairs.
  for (let i = 0; i < rail.length - 1; i += 2) {
    const [[x0, y0], [x1, y1]] = [rail[i], rail[i + 1]];
    rod(B.steel, [x0, y0, BAY0 + 0.07], [x1, y1, BAY0 + 0.07], 0.014, 12);
    for (const [y, into] of [[y0, y0 - y1], [y1, y1 - y0]]) cone(B.steel, [x0, y, BAY0 + 0.07], [x0, y + Math.sign(into) * 0.012, BAY0 + 0.07], 0.014, 0.012, 12);
  }
  for (const [x, y] of [[-0.44, WELL + 0.25], [-0.44, 4.2], [0.44, WELL + 0.25], [0.44, 4.2]]) rod(B.steel, [x, y, BAY0], [x, y, BAY0 + 0.07], 0.01, 4);
  // A fire extinguisher in its bracket on the bulkhead, port of the hatch.
  cone(B.red, [0.64, 3.26, BAY0 + 0.07], [0.64, 3.1, BAY0 + 0.07], 0.045, 0.045, 20);
  cone(B.red, [0.64, 3.26, BAY0 + 0.07], [0.64, 3.4, BAY0 + 0.07], 0.045, 0.045, 20);
  cone(B.red, [0.64, 3.4, BAY0 + 0.07], [0.64, 3.425, BAY0 + 0.07], 0.036, 0.02, 20);
  cone(B.dark, [0.64, 3.42, BAY0 + 0.07], [0.64, 3.48, BAY0 + 0.07], 0.018, 0.012, 12);
  for (const y of [3.2, 3.34]) bar(B.steel, [0.59, y, BAY0 + 0.02], [0.69, y, BAY0 + 0.02], 0.02, 0.06, [0, 0, 1]);
  // The ram's mounting on the port wall, where boarding.js's ram stands.
  cube(B.dark, 0.1, 0.08, 0.1, W - 0.05, RAM_Y, 3.25);
  // Stowage nets on both walls, a little off them, with what is stowed behind.
  for (const { side, z, y } of [{ side: -1, z: [3.13, 3.84], y: [WELL + 0.12, 3.56] }, { side: 1, z: [3.42, 3.86], y: [WELL + 0.12, 3.5] }]) {
    const x = side * (W - 0.1);
    quad(B.net, [[x, y[0], z[0]], [x, y[0], z[1]], [x, y[1], z[1]], [x, y[1], z[0]]], [-side, 0, 0]);
    for (const [cy, cz] of [[y[0], z[0]], [y[0], z[1]], [y[1], z[0]], [y[1], z[1]]]) rod(B.steel, [side * W, cy, cz], [x, cy, cz], 0.006, 4);
  }
  soft(B.bag, [-(W - 0.05), WELL + 0.27, 3.32], SQUARE, [0.04, 0.15, 0.15], 0.036, 3);
  soft(B.webbing, [-(W - 0.05), WELL + 0.25, 3.66], SQUARE, [0.04, 0.13, 0.12], 0.036, 3);
  soft(B.red, [W - 0.05, WELL + 0.32, 3.62], SQUARE, [0.025, 0.15, 0.11], 0.024, 3);
  soft(B.bag, [W - 0.05, WELL + 0.22, 3.78], SQUARE, [0.035, 0.1, 0.08], 0.032, 3);
  // A window in each wall of the bay, where the hull's cockpit windows are, in a dark frame.
  const ports = bin();
  for (const [px, , pz] of PORTS.cockpit) {
    const side = Math.sign(px);
    const x = side * (W - 0.004);
    const [y0, y1] = [3.66, 3.84];
    const [z0, z1] = [pz - 0.12, pz + 0.12];
    quad(ports, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [-side, 0, 0]);
    moulding(B.bezel, [side * W, (y0 + y1) / 2, pz], [[0, 0, 1], [0, 1, 0], [-side, 0, 0]], [(z1 - z0) / 2 - 0.012, (y1 - y0) / 2 - 0.012], 0.03, 5, [[0, 0], [0.002, 0.012], [0.007, 0.017], [0.017, 0.017], [0.022, 0.012], [0.024, 0]]);
    }
  const panes = mesh(zone, ports, s.glass, 'cockpit-ports');
  panes.userData.outside = 'window';

  // The red streamer from the canopy jettison pin, hung down the starboard wall by the seat.
  const tz = 4.12;
  const ty = edgeY(tz) - 0.06;
  const tx = -(W - 0.012);
  painted(B.face, [[tx, ty - 0.45, tz - 0.03], [tx, ty - 0.45, tz + 0.03], [tx, ty, tz + 0.03], [tx, ty, tz - 0.03]], [1, 0, 0], ([, y, z]) => AT.tag(tz + 0.03 - z, ty - y));
  rod(B.steel, [-(W - 0.02), ty + 0.01, tz], [-0.84, ty + 0.01, tz], 0.006, 4);

  // The map light on its gooseneck on the starboard rail, over the radio.
  const mz = 4.3;
  const my = edgeY(mz);
  const neck = [[-0.86, my - 0.03, mz], [-0.8, my + 0.02, mz + 0.03], [-0.74, my - 0.02, mz + 0.06], [-0.71, my - 0.1, mz + 0.08]];
  pipe(B.steel, neck, 0.007, 18, 10);
  cone(B.bezel, neck[3], [-0.7, my - 0.16, mz + 0.09], 0.022, 0.03, 8, false);
  cube(B.white, 0.04, 0.004, 0.04, -0.7, my - 0.162, mz + 0.09);

  // ---- The bow: two sun visors and the standby compass ----
  // Each visor hangs on an arm from the bow's frame, a plate of blue tint swung up and a little in,
  // well out to the side of the line ahead. The compass stands in a bracket on the bow's centre,
  // its card turned back to the seat.
  const bz = CANOPY.bow;
  for (const side of [1, -1]) {
    const vx = side * 0.7;
    const top = glassAt(Math.abs(vx), bz) - 0.03;
    bar(B.steel, [vx - 0.1, top, bz - 0.01], [vx + 0.1, top, bz - 0.01], 0.01, 0.01);
    for (const dx of [-0.08, 0.08]) rod(B.steel, [vx + dx, top, bz - 0.01], [vx + dx, top - 0.04, bz - 0.04], 0.005, 4);
    const tilt = 0.3;
    pad(B.visor, [vx, top - 0.1, bz - 0.06], [[1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, Math.sin(tilt), -Math.cos(tilt)]], [0.1, 0.055], 0.004, 0.016, 4);
    bar(B.dark, [vx - 0.1, top - 0.04, bz - 0.04], [vx + 0.1, top - 0.04, bz - 0.04], 0.012, 0.012);
    bar(B.dark, [vx - 0.1, top - 0.155, bz - 0.08], [vx + 0.1, top - 0.155, bz - 0.08], 0.01, 0.01);
    cube(B.bezel, 0.03, 0.012, 0.024, vx, top - 0.014, bz - 0.01);
  }
  const compassTop = glassAt(0, bz) - 0.03;
  rod(B.steel, [0, compassTop, bz - 0.01], [0, compassTop - 0.06, bz - 0.03], 0.008, 6);
  cube(B.bezel, 0.04, 0.012, 0.03, 0, compassTop - 0.003, bz - 0.01);
  const ccz = bz - 0.05;
  const ccy = compassTop - 0.1;
  cone(B.bezel, [0, ccy, ccz + 0.02], [0, ccy, ccz - 0.012], 0.054, 0.05, 28, false);
  pad(B.face, [0, ccy, ccz - 0.012], ON_PANEL, [0.045, 0.045], 0.001, 0.045, 7, ([x, y]) => AT.compass(0.045 - x, ccy + 0.045 - y));
  moulding(B.stitch, [0, ccy, ccz - 0.012], ON_PANEL, [0.043, 0.043], 0.043, 7, [[0, 0], [0.002, 0.005], [0.004, 0.006], [0.007, 0.004], [0.008, 0]]);

  // The plates on the lining: the bay's walls under the windows and ahead of them, the bulkhead
  // either side of the hatch, and the radio heads over the starboard console.
  const lined = (side, where, [z0, z1], [y0, y1], deep, corner) => pad(B.face, [side * W, (y0 + y1) / 2, (z0 + z1) / 2], [[0, 0, 1], [0, 1, 0], [-side, 0, 0]], [(z1 - z0) / 2, (y1 - y0) / 2], deep, corner, 3, ([, y, z]) => where(z, y));
  for (const side of [1, -1]) {
    const where = side > 0 ? AT.wallPort : AT.wallStar;
    lined(side, where, [BAY0 + 0.05, BAY1 - 0.03], [WELL + 0.05, 3.585], 0.008, 0.02);
    lined(side, where, [3.52, BAY1 - 0.02], [3.63, edgeY(3.7) - 0.09], 0.008, 0.02);
    for (const [y0, y1] of [[WELL + 0.05, 3.5], [3.53, 3.93]]) pad(B.face, [side * 0.61, (y0 + y1) / 2, BAY0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.195, (y1 - y0) / 2], 0.008, 0.02, 3, ([x, y]) => AT.aft(x, y));
  }
  for (const [, , y0, y1] of HEADS) lined(-1, AT.heads, [3.92, 4.43], [y0, y1], PROUD, 0.007);

  // ---- The side walls: radio heads' knobs, the light panel's, the map case, a cable run ----
  const wx = -(W - 0.002);
  for (const [z, y] of [[4.18, 3.72], [4.18, 3.6], [4.34, 3.72], [4.34, 3.6], [4.34, 3.5], [4.26, 3.5], [4.18, 3.5]]) cone(B.bezel, [wx, y, z], [wx + 0.016, y, z], 0.0085, 0.007, 8);
  // The light panel's switches and the breakers, where the wall is tall enough to carry them.
  const carried = (y, z) => y < edgeY(z) - 0.07;
  for (let i = 0; i < 4; i += 1) if (carried(3.96, 3.99 + 0.105 * i)) cone(B.steel, [wx, 3.96, 3.99 + 0.105 * i], [wx + 0.014, 3.96, 3.99 + 0.105 * i], 0.009, 0.007, 8);
  for (let i = 0; i < 6; i += 1) for (const j of [0, 1]) if (carried(4.24 + 0.05 * j, 3.97 + 0.07 * i)) cone(B.steel, [wx, 4.24 + 0.05 * j, 3.97 + 0.07 * i], [wx + 0.012, 4.24 + 0.05 * j, 3.97 + 0.07 * i], 0.006, 0.0055, 6);
  for (let i = 0; i < 3; i += 1) cone(B.dark, [wx, 3.5, 3.97 + 0.07 * i], [wx + 0.02, 3.5, 3.97 + 0.07 * i], 0.012, 0.01, 8);
  rod(B.dark, [wx, 3.49, 3.92], [wx + 0.05, 3.44, 3.86], 0.005, 4);
  // The map case on the port wall aft of the eye: a flat olive pouch with a flap and a strap.
  const px = W - 0.002;
  soft(B.webbing, [px - 0.016, 3.76, 4.15], SQUARE, [0.016, 0.13, 0.15], 0.014, 3);
  soft(B.bag, [px - 0.031, 3.84, 4.15], SQUARE, [0.007, 0.05, 0.152], 0.006);
  for (const dz of [-0.09, 0.09]) bar(B.steel, [px - 0.036, 3.64, 4.15 + dz], [px - 0.036, 3.9, 4.15 + dz], 0.01, 0.003, [-1, 0, 0]);
  rod(B.dark, [px, 3.96, 4.0], [px - 0.03, 3.96, 4.0], 0.004, 4);
  // A cable run along each wall at the top of its lining, clipped.
  for (const side of [1, -1]) {
    const z1 = side > 0 ? 5.2 : NOTCH[0] - 0.02;
    // It keeps under the rail where the wall falls away toward the bow.
    const under = (z) => [side * (W - 0.012), Math.min(3.86, edgeY(z) - 0.085), z];
    pipe(B.dark, Array.from({ length: 9 }, (_, i) => under(BAY1 + ((z1 - BAY1) * i) / 8)), 0.007, 16, 8);
    for (let z = BAY1 + 0.1; z < z1; z += 0.2) cube(B.steel, 0.014, 0.022, 0.012, ...under(z));
  }
  // A red streamer on the safety pin of the seat's starboard ejection handle (frame 30): the pin
  // through the handle's grip, the ribbon hanging from it.
  const sx = -0.305;
  const sz = SZ + 0.205;
  rod(B.steel, [sx - 0.02, 3.385, sz], [sx + 0.02, 3.385, sz], 0.004, 4);
  rod(B.steel, [sx + 0.02, 3.385, sz], [sx + 0.03, 3.37, sz], 0.012, 6);
  for (const [a, b, n] of [[1, -1, [-1, 0, 0]], [-1, 1, [1, 0, 0]]]) {
    painted(B.face, [[sx + 0.03, 3.37, sz + a * 0.02], [sx + 0.03, 3.37, sz - a * 0.02], [sx + 0.03, 3.13, sz - a * 0.02], [sx + 0.03, 3.13, sz + a * 0.02]], n, ([, y, z]) => AT.tag(0.06 * (0.5 + (z - sz) / 0.04), (3.37 - y) * 0.45 / 0.24));
  }

  // ---- Each heap made into one mesh ----
  for (const [key, material] of [
    ['wall', s.panel], ['dark', darkMat], ['shield', s.shield], ['shieldTop', shieldMat], ['roll', roll], ['stitch', stitch], ['visor', visor], ['bezel', s.bezel], ['steel', s.steel],
    ['face', face], ['rail', s.frameIn], ['deck', s.hdeck], ['webbing', webbing], ['stripes', s.stripes],
    ['red', s.red], ['bag', s.bag], ['net', net], ['green', s.lit(INK.lit.green)], ['amber', s.lit(INK.lit.amber)],
    ['redLit', s.lit(INK.lit.red)], ['white', s.lit(INK.lit.white)],
  ]) mesh(zone, B[key], material, `cockpit-${key}`);

  // ---- The throttles: four levers on one pivot under the gate, and a reach round the quadrant ----
  const quadrant = new THREE.Group();
  quadrant.name = 'cockpit-throttle';
  zone.add(quadrant);
  const lever = new THREE.Group();
  lever.position.set(...PIVOT);
  lever.rotation.x = IDLE;
  quadrant.add(lever);
  // Each lever: a steel shaft up out of its slot, a grey grip with a black finger lift round its
  // middle, and on the outer two a red button.
  const shafts = bin();
  const grips = bin();
  const lifts = bin();
  const buttons = bin();
  LEVERS.forEach((dx, i) => {
    bar(shafts, [dx, 0, 0], [dx, 0.16, 0], 0.008, 0.014, [0, 0, 1]);
    soft(grips, [dx, 0.185, 0.006], SQUARE, [i === 0 || i === 3 ? 0.012 : 0.011, 0.028, 0.02], 0.01, 3);
    soft(lifts, [dx, 0.18, 0.006], SQUARE, [0.013, 0.005, 0.022], 0.004);
    if (i === 0 || i === 3) cube(buttons, 0.012, 0.008, 0.012, dx, 0.216, 0.01);
  });
  mesh(lever, shafts, s.steel, 'cockpit-levers');
  mesh(lever, grips, s.panel, 'cockpit-grips');
  mesh(lever, lifts, s.bezel, 'cockpit-lifts');
  mesh(lever, buttons, s.red, 'cockpit-buttons');
  hitBox(quadrant, 'cockpit-throttle-reach', 0.2, 0.26, QUADRANT.z[1] - QUADRANT.z[0] + 0.08, PIVOT[0], CT + 0.12, PIVOT[2]);

  // ---- Light: a flood over the bay behind the seat, and the map light ----
  const flood = new THREE.PointLight(LAMPS.flood, 1.9, 4.6, 1.4);
  flood.position.set(0, 4.42, 3.6);
  zone.add(flood);
  const map = new THREE.PointLight(LAMPS.map, 0.8, 2.0, 1.4);
  map.position.set(-0.6, my - 0.24, mz + 0.1);
  zone.add(map);

  return { lever, angle: IDLE, push: 0, heldTill: -1, now: 0, last: null, caution, home: homeFace, pressed: 0, status, flightPage, enginePage };
}

///////////////
// Controls
///////////////

const there = (p) => Math.sin(Math.PI * p);

export const controls = [
  { id: 'cockpit-helm', part: 'cockpit-seat', act: 'sit', label: 'Sit at the controls', seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: [-0.2, WELL, 3.4], open: true } },
  {
    id: 'cockpit-depart',
    part: 'cockpit-throttle',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 0.6,
    // The levers go forward a little and wait there while the engines spool up (idle).
    move: (p, own) => {
      if (!own?.lever) return;
      own.push = Math.max(own.push, 0.3 * p);
      own.heldTill = own.now + 6;
    },
  },
  {
    id: 'cockpit-home',
    part: 'cockpit-home',
    act: 'home',
    label: 'HOME: fly back to the berth',
    seconds: 0.4,
    move: (p, own) => {
      if (own) own.pressed = there(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const DIM = new THREE.Color('#3A2A12');
const AMBER = new THREE.Color(INK.lit.amber);
const ALARM = new THREE.Color(INK.lit.red);

export function idle(t, own, drive = {}) {
  if (!own?.lever) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';

  // The throttles follow the engines; once pushed, they wait forward until the engines catch up.
  const thrust = throttle(drive);
  if (t > own.heldTill) own.push = 0;
  const want = IDLE + (FULL - IDLE) * Math.max(thrust, own.push);
  own.angle = dt === 0 ? want : own.angle + (want - own.angle) * Math.min(1, dt * 4);
  own.lever.rotation.x = own.angle;

  // The master caution flashes while a session waits on the owner; the HOME button is lit amber
  // while the ship is away from its berth, and goes in when pressed.
  const alert = blink(t, drive.cloister);
  own.caution.material.color.copy(alert ? ALARM : drive.cloister ? AMBER : DIM);
  own.home.material.color.copy(phase === 'docked' ? DIM : AMBER);
  own.home.position.z = F - 0.0135 + 0.006 * own.pressed;

  // The displays, painted again only when what they show changes.
  const view = { phase, sessions: drive.sessions ?? [], empty: !!drive.empty, alert, flight: drive.flight ?? 0, outside: drive.outside, thrust };
  repaint(own.status, `${sessionKey(drive)}|${phase}|${alert}`, drawStatus, view);
  repaint(own.flightPage, `${phase}|${Math.round(view.flight * 40)}|${drive.outside}`, drawFlight, view);
  repaint(own.enginePage, `${Math.round(thrust * 50)}`, drawEngines, view);
}

// Nothing is added round the hull outside while boarding.
export function cockpit() {
  return {};
}
