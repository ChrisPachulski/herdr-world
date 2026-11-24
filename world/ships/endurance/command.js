// The Ranger's airlock and its cockpit: the room the hatch in the Ranger's top opens into (19), and
// forward of it, through the white round-cornered pressure door, the cockpit with its two black seats
// side by side facing the wide low window (36, 37). This file holds the controls the ship is flown
// from: the seats, the throttles, RETURN, the ring's spin and the outside camera's key.
//
// The airlock: grey panelled walls, the hatch's dark bolted rim in the aft wall, the switch panel
// beside it between two blue grab bars, its lamp amber while the hatch is shut and green while it
// stands open (19); orange-red emergency bags strapped to the wall (29); a lamp in the ceiling. The
// round hatch in the inner wall is the hub's (dock.js): only its hole is cut here.
//
// The cockpit: a dark cabin. The console wall under the window and the panels over it, up the
// leaning upper walls and across the overhead are packed with small lit panels, green-white legends,
// rows of toggles and amber and white lamp clusters; a cyan screen high in each forward corner, the
// pilot's showing the ring's spin; the centre pedestal with the throttles, RETURN under its guard and
// the RING SPIN lever, and between the panes the column with its two small cyan screens; the two
// black upholstered seats with their footrests and grab-rail ladders; and between the seats TARS's
// empty slot, the frame he locks into (37). The window is two rounded panes in thick frames, real
// openings onto outside.
//
// Everything is in the room's coordinates (plan.js). The many small parts are gathered into one heap
// for each material; those in the shared materials of kit.js are joined with the rest of the zone
// (endurance.js), and the lit panels are one heap on one painted atlas.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, HELM, COPILOT, ROOMS, DOOR, OPENINGS } from './plan.js';
import {
  roundWindow, rounded, bin, mesh, surfaces, gate, fill, lamp, quad, block, cube, rod, pipe, plate, wall, onWall, hatchHole,
  openingHole, doorHole, strip, bag, hitBox, hash, unit, painted, hatchFace, COLOURS, LAMPS, FACE,
} from './kit.js';
import { RPM, stage, shine, SECONDS as RUN } from './wormhole.js';

export const AREAS = ALL.command;
export const DOORWAYS = WAYS.command;

const TAU = Math.PI * 2;
const PI = Math.PI;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];

///////////////
// Measurements
///////////////

const AL = ROOMS.airlock;
const CP = ROOMS.cockpit;
const { window: W } = LAYOUT;

// The window's panes in the cockpit's forward wall: each a rounded square in [a, y] along the wall.
const PANES = W.panes.map(([z0, z1]) => ({ a: (z0 + z1) / 2, y: (W.sill + W.head) / 2, w: z1 - z0, h: W.head - W.sill }));

// The console wall under the window, in profile as [x, y]: the knee panel standing at the foot of the
// dash block, the face sloping up from its top toward the window, the ledge under the sill, and the
// footwell under it all. The two halves run from the side walls to the centre pedestal.
const DASH = { knee: [3.72, 0.46], top: [3.72, 0.7], brow: [4.34, 0.88], ledge: [CP.x[1], 0.88], halves: [[CP.z[0], 0.82], [1.62, CP.z[1]]] };
const FACE_UP = unit([DASH.brow[0] - DASH.top[0], DASH.brow[1] - DASH.top[1], 0]);
const FACE_N = cross(Z, FACE_UP);
const FACE_LONG = Math.hypot(DASH.brow[0] - DASH.top[0], DASH.brow[1] - DASH.top[1]);
const onFace = (z, v, lift = 0) => add([lerp(DASH.top[0], DASH.brow[0], v), lerp(DASH.top[1], DASH.brow[1], v), z], FACE_N, lift);

// The centre pedestal between the footwells: its narrow foot, its wider cap sloping up toward the
// window, and the column between the panes that rises from it.
const PED = { foot: [0.96, 1.44], cap: [0.82, 1.62], aft: 3.64, fore: 4.34, low: 0.6, top: [0.74, 0.84] };
const capY = (x) => lerp(PED.top[0], PED.top[1], clamp((x - PED.aft) / (PED.fore - PED.aft)));
const COLUMN = { z: [1.04, 1.36], x: [4.36, CP.x[1]], y: [PED.top[1], 1.76] };

// The panels over the window, leaning back from its head to the overhead, and the overhead itself.
const UPPER = { low: [CP.x[1], 1.74], high: [4.22, CP.ceiling] };
const OVER = { x: [2.9, 4.2], z: [-0.22, 2.62], y: CP.ceiling - 0.012 };

// The side walls: upright to `knee`, then leaning in `lean` metres by the ceiling.
const SIDE = { knee: 1.5, lean: 0.2 };

// The controls, on the pedestal's cap and the pilot's console face (LAYOUT gives where along it).
const THROTTLE = { travel: 0.08, apart: 0.05 };
const LEVER = { off: -0.42, on: 0.48 };
const RETURN = { off: -0.5, on: 0.5, open: -1.9 };
const KEY_V = 0.62;  // how far up the pilot's console face the EXT CAM key sits

// The seats: the eye of each and its outboard side; the pan's top, the back's lean and height.
const SEATS = [{ eye: HELM.eye, out: -1 }, { eye: COPILOT.eye, out: 1 }];
const PAN = 0.5;
const LEAN = 0.14;  // radians back from upright
const BACK = 0.74;  // the back's height over the pan

// TARS's slot between the seats: the frame he locks into, kept inside its block.
const SLOT = { x: [3.0, 3.5], z: [0.99, 1.41], top: 1.24 };

///////////////
// The panel atlas
///////////////

// One canvas of small panels, each a cell: 64 module faces (green-white legends, toggles, amber and
// white lamp clusters, annunciator strips, small cyan screens), the hatch's switch panel, the corner
// screen, the column's screens, the big amber cluster, the emergency bag's label, the controls'
// plates and TARS's empty socket. A second canvas holds only what is lit, as the glow.
const ATLAS = [2048, 2048];
const KINDS = ['green', 'switch', 'green', 'amber', 'white', 'green', 'mixed', 'cyan'];  // the module cells by column
const CELL = {
  hatch: [0, 1536, 224, 512],
  mfd: [224, 1536, 512, 384],
  centreA: [736, 1536, 160, 240],
  centreB: [896, 1536, 160, 240],
  amber: [1056, 1536, 384, 512],
  emergency: [224, 1920, 512, 128],
  RETURN: [1440, 1536, 304, 96],
  'EXT CAM': [1440, 1632, 304, 96],
  'RING SPIN': [1440, 1728, 304, 96],
  THROTTLE: [1440, 1824, 304, 96],
  socket: [1744, 1536, 304, 228],
};
for (let i = 0; i < 64; i += 1) CELL[`m${i}`] = [(i % 8) * 256, Math.floor(i / 8) * 192, 256, 192];
const MODULES = Object.fromEntries([...new Set(KINDS)].map((kind) => [kind, Array.from({ length: 64 }, (_, i) => i).filter((i) => KINDS[i % 8] === kind)]));

// The mix of modules on each kind of panel.
const MIX = {
  console: ['green', 'green', 'switch', 'amber', 'white', 'mixed', 'green', 'switch'],
  upper: ['green', 'green', 'white', 'green', 'mixed', 'cyan', 'green', 'white'],
  over: ['green', 'switch', 'green', 'white', 'mixed', 'switch', 'green', 'amber'],
  side: ['switch', 'mixed', 'green', 'switch', 'white', 'amber'],
};

const LIT = { green: '#D6F7DF', white: '#F2F6EA', amber: '#FFB54A', warm: '#FFF0D2', cyan: '#73E4F2', blue: '#4C9CEB' };

function bar(pen, x, y, w, h, colour) {
  pen.fillStyle = colour;
  pen.fillRect(x, y, w, h);
}
function dot(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}
// A lamp's bloom, drawn only in the glow.
function bloom(glow, x, y, r, colour) {
  const g = glow.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  glow.fillStyle = g;
  glow.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// A plate of a panel: a dark bezel, its face a shade lighter, a screw in each corner.
function bezel(pen, x, y, w, h, face = '#272C30') {
  bar(pen, x, y, w, h, '#111416');
  bar(pen, x + 5, y + 5, w - 10, h - 10, face);
  bar(pen, x + 5, y + 5, w - 10, 2, 'rgba(255, 255, 255, 0.1)');
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(pen, x + 11 + i * (w - 22), y + 11 + j * (h - 22), 3, '#4A5055');
}

// Rows of legend lamps: green-white lit squares with dark marks on them, a few dark.
function legends(c, g, x, y, w, h, cols, rows, seed, tone = LIT.green) {
  const gw = w / cols;
  const gh = h / rows;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = seed * 53 + j * 11 + i;
      const [lx, ly, lw, lh] = [x + i * gw + 3, y + j * gh + 3, gw - 6, gh - 6];
      if (hash(k) < 0.45) {
        bar(c, lx, ly, lw, lh, '#1A201D');
        continue;
      }
      const alpha = (0.3 + 0.3 * hash(k + 7)).toFixed(2);
      const lit = tone === LIT.green ? `rgba(214, 247, 223, ${alpha})` : `rgba(242, 246, 234, ${alpha})`;
      for (const pen of [c, g]) bar(pen, lx, ly, lw, lh, lit);
      bar(c, lx + lw * 0.15, ly + lh * 0.38, lw * (0.4 + 0.4 * hash(k + 3)), Math.max(2, lh * 0.1), 'rgba(18, 40, 26, 0.75)');
      bar(c, lx + lw * 0.15, ly + lh * 0.62, lw * 0.3, Math.max(2, lh * 0.08), 'rgba(18, 40, 26, 0.6)');
    }
  }
}

// A row of toggles: each a grey ring, its bat thrown up or down, a small lit legend under it.
function toggles(c, g, x, y, w, h, n, seed) {
  const gw = w / n;
  const r = Math.min(gw, h) * 0.2;
  for (let i = 0; i < n; i += 1) {
    const cx = x + gw * (i + 0.5);
    const cy = y + h * 0.42;
    dot(c, cx, cy, r, '#868D92');
    dot(c, cx, cy, r * 0.6, '#16191C');
    const up = hash(seed * 17 + i) > 0.4 ? -1 : 1;
    bar(c, cx - r * 0.22, Math.min(cy, cy + up * r * 1.4), r * 0.44, r * 1.4, '#DADEE0');
    for (const [pen, alpha] of [[c, 0.65], [g, 0.35]]) bar(pen, cx - gw * 0.3, y + h * 0.8, gw * 0.6, Math.max(2, h * 0.07), `rgba(200, 232, 212, ${alpha})`);
  }
}

// A cluster of round lamps, amber and white, a few out.
function lamps(c, g, x, y, w, h, cols, rows, seed) {
  const gw = w / cols;
  const gh = h / rows;
  const r = Math.min(gw, gh) * 0.3;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = hash(seed * 29 + j * 7 + i);
      const [cx, cy] = [x + gw * (i + 0.5), y + gh * (j + 0.5)];
      dot(c, cx, cy, r * 1.25, '#15171A');
      if (k < 0.18) {
        dot(c, cx, cy, r, '#4A3A22');
        continue;
      }
      const colour = k < 0.72 ? LIT.amber : LIT.warm;
      dot(c, cx, cy, r, colour);
      dot(g, cx, cy, r, colour);
      bloom(g, cx, cy, r * 2.2, k < 0.72 ? 'rgba(255, 170, 60, 0.55)' : 'rgba(255, 240, 210, 0.5)');
    }
  }
}

// A small screen: dark glass, lines of cyan text and a trace.
function screen(c, g, x, y, w, h, seed, ink = LIT.cyan) {
  for (const pen of [c, g]) {
    bar(pen, x, y, w, h, '#03161B');
    const lines = 4 + Math.floor(hash(seed) * 4);
    for (let i = 0; i < lines; i += 1) bar(pen, x + w * 0.08, y + h * (0.12 + (i * 0.6) / lines), w * (0.3 + 0.55 * hash(seed + i)), Math.max(2, h * 0.045), ink);
    pen.strokeStyle = ink;
    pen.lineWidth = 2;
    pen.beginPath();
    for (let i = 0; i <= 12; i += 1) pen[i ? 'lineTo' : 'moveTo'](x + w * (0.08 + (0.84 * i) / 12), y + h * (0.86 - 0.12 * hash(seed * 5 + i)));
    pen.stroke();
  }
}

// One module of a panel, of its kind.
function module(c, g, [x, y, w, h], kind, seed) {
  bezel(c, x, y, w, h);
  const [ix, iy, iw, ih] = [x + 16, y + 16, w - 32, h - 32];
  for (const [pen, alpha] of [[c, 0.55], [g, 0.25]]) bar(pen, ix + iw * 0.05, iy, iw * (0.3 + 0.4 * hash(seed + 91)), 4, `rgba(220, 232, 226, ${alpha})`);
  const body = [ix, iy + 12, iw, ih - 12];
  if (kind === 'green') legends(c, g, ...body, 3 + Math.floor(hash(seed + 2) * 4), 2 + Math.floor(hash(seed + 1) * 3), seed);
  if (kind === 'white') {
    legends(c, g, body[0], body[1], body[2] * 0.48, body[3], 1, 4 + Math.floor(hash(seed) * 2), seed, LIT.white);
    legends(c, g, body[0] + body[2] * 0.52, body[1], body[2] * 0.48, body[3], 1, 4 + Math.floor(hash(seed + 5) * 2), seed + 9, LIT.white);
  }
  if (kind === 'switch') {
    const rows = hash(seed + 4) > 0.5 ? 2 : 1;
    for (let j = 0; j < rows; j += 1) toggles(c, g, body[0], body[1] + (j * body[3]) / rows, body[2], body[3] / rows, 3 + Math.floor(hash(seed + j) * 4), seed + j);
  }
  if (kind === 'amber') lamps(c, g, ...body, 3 + Math.floor(hash(seed + 2) * 3), 2 + Math.floor(hash(seed + 3) * 2), seed);
  if (kind === 'mixed') {
    legends(c, g, body[0], body[1], body[2], body[3] * 0.45, 4, 1, seed);
    toggles(c, g, body[0], body[1] + body[3] * 0.5, body[2], body[3] * 0.5, 4 + Math.floor(hash(seed) * 3), seed);
  }
  if (kind === 'cyan') screen(c, g, body[0] + 6, body[1], body[2] - 12, body[3], seed);
}

// The hatch's switch panel (19): four framed clusters of toggles, two over and two under the lamp's
// housing, and its label plate at the foot.
function hatchPanel(c, g, [x, y, w, h]) {
  bezel(c, x, y, w, h, '#1E2225');
  for (const [k, v] of [[0, 0.08], [1, 0.22], [2, 0.52], [3, 0.66]]) {
    bar(c, x + w * 0.16, y + h * v, w * 0.68, h * 0.12, '#30363A');
    bar(c, x + w * 0.18, y + h * v + 3, w * 0.64, 2, 'rgba(255, 255, 255, 0.12)');
    toggles(c, g, x + w * 0.18, y + h * v + 4, w * 0.64, h * 0.11, 3, 40 + k);
  }
  bar(c, x + w * 0.3, y + h * 0.37, w * 0.4, h * 0.11, '#0C0E10');
  bar(c, x + w * 0.14, y + h * 0.83, w * 0.72, h * 0.1, '#D8D6CE');
  const font = fitFont(c, 'HATCH  CONTROL', w * 0.64, Math.round(h * 0.03), FACE, 700, 1);
  text(c, 'HATCH  CONTROL', x + w / 2, y + h * 0.865, { font, color: COLOURS.ink, align: 'center', base: 'middle' });
  const small = fitFont(c, 'MANUAL OVERRIDE', w * 0.64, Math.round(h * 0.022), FACE, 600, 1);
  text(c, 'MANUAL OVERRIDE', x + w / 2, y + h * 0.905, { font: small, color: '#3A3D40', align: 'center', base: 'middle' });
}

// The co-pilot's corner screen (37, right): a blue-cyan schematic of the craft and columns of figures.
function schematic(pen, x, y, w, h) {
  bar(pen, x, y, w, h, '#041420');
  pen.strokeStyle = 'rgba(76, 156, 235, 0.25)';
  pen.lineWidth = 1;
  for (let i = 1; i < 12; i += 1) {
    pen.beginPath();
    pen.moveTo(x + (w * i) / 12, y);
    pen.lineTo(x + (w * i) / 12, y + h);
    pen.moveTo(x, y + (h * i) / 12);
    pen.lineTo(x + w, y + (h * i) / 12);
    pen.stroke();
  }
  pen.strokeStyle = LIT.cyan;
  pen.lineWidth = 3;
  const cx = x + w * 0.4;
  const cy = y + h * 0.52;
  pen.beginPath();
  pen.moveTo(cx - w * 0.26, cy - h * 0.16);
  pen.lineTo(cx + w * 0.18, cy - h * 0.2);
  pen.lineTo(cx + w * 0.28, cy);
  pen.lineTo(cx + w * 0.18, cy + h * 0.2);
  pen.lineTo(cx - w * 0.26, cy + h * 0.16);
  pen.closePath();
  pen.stroke();
  pen.strokeStyle = LIT.blue;
  for (const dy of [-0.08, 0.08]) {
    pen.beginPath();
    pen.arc(cx - w * 0.2, cy + h * dy, h * 0.05, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - w * 0.1, cy);
  pen.lineTo(cx + w * 0.2, cy);
  pen.stroke();
  for (let i = 0; i < 7; i += 1) bar(pen, x + w * 0.76, y + h * (0.14 + i * 0.1), w * (0.1 + 0.1 * hash(70 + i)), 4, i % 3 ? LIT.cyan : LIT.blue);
  bar(pen, x + w * 0.06, y + h * 0.06, w * 0.3, 5, LIT.cyan);
}

// The big amber cluster beside the windows (37): three blocks of round lamps, a thin upright light
// bar and a few toggles.
function amberCluster(c, g, [x, y, w, h]) {
  bezel(c, x, y, w, h, '#1C1F22');
  lamps(c, g, x + w * 0.16, y + h * 0.06, w * 0.5, h * 0.28, 3, 3, 81);
  lamps(c, g, x + w * 0.16, y + h * 0.38, w * 0.62, h * 0.24, 4, 2, 82);
  lamps(c, g, x + w * 0.16, y + h * 0.66, w * 0.44, h * 0.18, 3, 2, 83);
  for (const pen of [c, g]) bar(pen, x + w * 0.07, y + h * 0.1, w * 0.035, h * 0.78, 'rgba(214, 247, 223, 0.8)');
  toggles(c, g, x + w * 0.66, y + h * 0.68, w * 0.3, h * 0.16, 2, 84);
}

let painting = null;
function atlas() {
  if (painting) return painting;
  let glowPen = null;
  const glow = canvasTex(ATLAS[0], ATLAS[1], (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    glowPen = pen;
  });
  const colour = canvasTex(ATLAS[0], ATLAS[1], (c, w, h) => {
    const g = glowPen;
    c.fillStyle = '#16191C';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i += 1) module(c, g, CELL[`m${i}`], KINDS[i % 8], i + 1);
    hatchPanel(c, g, CELL.hatch);
    for (const pen of [c, g]) schematic(pen, ...CELL.mfd);
    screen(c, g, ...CELL.centreA, 61);
    screen(c, g, ...CELL.centreB, 62, '#8FE8C8');
    amberCluster(c, g, CELL.amber);
    // The emergency bag's white label.
    const [ex, ey, ew, eh] = CELL.emergency;
    bar(c, ex, ey, ew, eh, '#EEECE4');
    c.strokeStyle = COLOURS.ink;
    c.lineWidth = 4;
    c.strokeRect(ex + 6, ey + 6, ew - 12, eh - 12);
    text(c, 'EMERGENCY', ex + ew / 2, ey + eh * 0.38, { font: fitFont(c, 'EMERGENCY', ew * 0.8, Math.round(eh * 0.34), FACE, 700, 2), color: COLOURS.ink, align: 'center', base: 'middle' });
    for (let i = 0; i < 3; i += 1) bar(c, ex + ew * 0.12, ey + eh * (0.62 + i * 0.1), ew * (0.5 + 0.25 * hash(90 + i)), 4, '#55585A');
    // The controls' plates.
    for (const words of ['RETURN', 'EXT CAM', 'RING SPIN', 'THROTTLE']) {
      const [px, py, pw, ph] = CELL[words];
      bar(c, px, py, pw, ph, '#24282B');
      bar(c, px + 4, py + 4, pw - 8, ph - 8, '#2E3337');
      const font = fitFont(c, words, pw * 0.84, Math.round(ph * 0.5), FACE, 700, 2);
      for (const [pen, ink] of [[c, '#E6EDE6'], [g, 'rgba(200, 220, 210, 0.45)']]) text(pen, words, px + pw / 2, py + ph / 2, { font, color: ink, align: 'center', base: 'middle' });
    }
    // TARS's socket: the four blocks' footprints and their latches.
    const [sx, sy, sw, sh] = CELL.socket;
    bar(c, sx, sy, sw, sh, '#1A1D20');
    c.strokeStyle = '#7C8388';
    c.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) c.strokeRect(sx + 16 + i * ((sw - 32) / 4), sy + 30, (sw - 32) / 4 - 8, sh - 60);
    for (let i = 0; i < 4; i += 1) {
      const lx = sx + 16 + (i + 0.5) * ((sw - 32) / 4) - 4;
      for (const pen of [c, g]) dot(pen, lx, sy + 16, 6, '#8BE39A');
    }
  });
  const material = std('#FFFFFF', { rough: 0.6, metal: 0.15, flat: false });
  material.map = colour;
  material.emissiveMap = glow;
  material.emissive = new THREE.Color('#FFFFFF');
  material.emissiveIntensity = 0.5;
  painting = material;
  return material;
}

///////////////
// The room's own materials
///////////////

// One metre of plated wall: panels half a metre square, each inset with a lighter field, its seams
// and a fastener in each corner.
const plating = (ground, seam, panelField) => (pen, w, h) => {
  const k = w / 128;
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const [x, y] = [(i * w) / 2, (j * h) / 2];
      pen.fillStyle = panelField;
      pen.fillRect(x + 5 * k, y + 5 * k, w / 2 - 10 * k, h / 2 - 10 * k);
      pen.fillStyle = seam;
      for (const [fx, fy] of [[3, 3], [61, 3], [3, 61], [61, 61]]) pen.fillRect(x + fx * k - k, y + fy * k - k, 2 * k, 2 * k);
    }
  }
  pen.fillStyle = seam;
  pen.fillRect(0, 0, w, 1.2 * k);
  pen.fillRect(0, h / 2 - 0.6 * k, w, 1.2 * k);
  pen.fillRect(0, 0, 1.2 * k, h);
  pen.fillRect(w / 2 - 0.6 * k, 0, 1.2 * k, h);
};
// The seats' black upholstery: stitched channels running up the cushions, each a little puffed.
function upholstery(pen, w, h) {
  pen.fillStyle = '#2A3240';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const g = pen.createLinearGradient((i * w) / n, 0, ((i + 1) * w) / n, 0);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
    g.addColorStop(0.35, 'rgba(160, 190, 230, 0.16)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    pen.fillStyle = g;
    pen.fillRect((i * w) / n, 0, w / n, h);
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.6)';
  for (let i = 0; i <= n; i += 1) pen.fillRect((i * w) / n - 1, 0, 2, h);
}
const channelRise = (x) => 0.006 * Math.sin(PI * ((x * 8) % 1));

let made = null;
function looks() {
  if (made) return made;
  made = {
    panel: atlas(),
    airlockWall: painted(plating('#596064', '#2E3335', '#646B6F'), [256, 256], { rough: 0.7, metal: 0.25, metre: true }),
    cabinWall: painted(plating('#25292C', '#121517', '#2C3034'), [256, 256], { rough: 0.75, metal: 0.2, metre: true }),
    upholstery: painted(upholstery, [256, 256], { rough: 0.5, metal: 0.06, rise: channelRise, metre: true }),
    tan: std('#B5A78C', { rough: 0.55, metal: 0.15, flat: false }),
    frame: std('#2A2E31', { rough: 0.6, metal: 0.2, flat: false }),
    relief: std('#79838A', { rough: 0.55, metal: 0.3, flat: false }),
    bag: std('#C8431F', { rough: 0.85, metal: 0, flat: false }),
    handle: std('#2E5E9E', { rough: 0.35, metal: 0.55, flat: false }),
    knob: std('#D9DCDE', { rough: 0.4, metal: 0.3 }),
    guard: std('#B8352A', { rough: 0.5, metal: 0.1 }),
  };
  return made;
}

///////////////
// Pieces
///////////////

// One cell of the panel atlas laid on a flat face about c, along `right` and `up`, w by h metres.
function face(into, cell, c, right, up, w, h, lift = 0.002) {
  const n = cross(right, up);
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + n[d] * lift + (right[d] * i * w) / 2 + (up[d] * j * h) / 2);
  const [x, y, cw, ch] = CELL[cell];
  const u = (k) => (x + cw * k) / ATLAS[0];
  const v = (k) => 1 - (y + ch * (1 - k)) / ATLAS[1];
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, [[u(0), v(0)], [u(1), v(0)], [u(1), v(1)], [u(0), v(1)]]);
}

// A field of panel modules over a rectangle of a face: from corner c, `w` metres along `right` and
// `h` along `up`, in rows of modules about `size` apart, each a thin dark bezel box standing `proud`
// with its face from the atlas; some span two. `skip(centre)` leaves a place clear.
function field(b, c, right, up, w, h, { size = [0.22, 0.15], gap = 0.016, mix = MIX.console, seed = 0, proud = 0.012, skip = null } = {}) {
  const n = cross(right, up);
  const cols = Math.max(1, Math.round(w / size[0]));
  const rows = Math.max(1, Math.round(h / size[1]));
  const [mw, mh] = [w / cols, h / rows];
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k < cols; k += 1) {
      const s = seed * 97 + r * 13 + k;
      const span = k + 1 < cols && hash(s + 0.5) > 0.78 ? 2 : 1;
      const centre = add(add(c, right, (k + span / 2) * mw), up, (r + 0.5) * mh);
      if (!skip?.(centre)) {
        const [bw, bh] = [span * mw - gap, mh - gap];
        block(b.dark, add(centre, n, proud / 2), [right, up, n], [bw / 2, bh / 2, proud / 2], ['-w']);
        const kind = mix[Math.floor(hash(s + 3.3) * mix.length)];
        const pool = MODULES[kind];
        face(b.panel, `m${pool[Math.floor(hash(s + 7.7) * pool.length)]}`, add(centre, n, proud), right, up, bw * 0.96, bh * 0.94, 0.001);
      }
      k += span - 1;
    }
  }
}

// A band joining two outlines of the same count point to point, each point placed by `at(a, y)`,
// facing `n`; `keep(i, j)` says which spans to draw.
function band(into, inner, outer, at, n, keep = () => true) {
  for (let i = 0; i < inner.length; i += 1) {
    const j = (i + 1) % inner.length;
    if (keep(i, j)) quad(into, [at(...inner[i]), at(...inner[j]), at(...outer[j]), at(...outer[i])], n);
  }
}
// An outline swept from depth d0 to d1 by `at(a, y, d)`, each span facing toward the outline's
// middle (`inward`) or away from it; `keep(i, j)` as above.
function sweep(into, outline, at, d0, d1, middle, inward, keep = () => true) {
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    if (!keep(i, j)) continue;
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[j];
    const m = [(a0 + a1) / 2, (y0 + y1) / 2];
    const toward = unit(sub(at(middle[0], middle[1], (d0 + d1) / 2), at(m[0], m[1], (d0 + d1) / 2)));
    quad(into, [at(a0, y0, d0), at(a1, y1, d0), at(a1, y1, d1), at(a0, y0, d1)], inward ? toward : toward.map((v) => -v));
  }
}

// A thick frame round an opening in a wall: its face `proud` off the wall between the opening's
// outline and the same grown (held under `cap`), its outer edge back to the wall, and the reveal
// through the opening from `proud` to `through` (negative: out past the wall). Spans lying on the
// floor are left out.
function frame(into, inner, outer, { at, inward }, { proud, through, middle, floor, cap = Infinity }) {
  const held = outer.map(([a, y]) => [a, Math.min(cap, y)]);
  const off = (line) => (i, j) => !(line[i][1] <= floor + 1e-6 && line[j][1] <= floor + 1e-6);
  band(into, inner, held, (a, y) => at(a, y, proud), inward, off(inner));
  sweep(into, held, at, 0, proud, middle, false, (i, j) => off(held)(i, j) && held[i][1] < cap - 1e-6);
  sweep(into, inner, at, through, proud, middle, true, off(inner));
}

// A group at a point, named for pointing at.
function part(parent, name, [x, y, z]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A display drawn on a canvas of its own, painted again only when what it shows changes.
function display(parent, name, w, h, ppm, c, right, up) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  shown.name = name;
  shown.position.set(...c);
  orient(shown, right, up);
  parent.add(shown);
  return { screen: shown, texture, shown: '' };
}
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// A seat (36, 37), its seated eye at `eye`, facing +x: a pedestal on a base plate, the pan's frame
// and cushion with a roll along its front, the back leaning a little with a bolster each side and a
// pouch behind holding a pack, a narrower headrest over it, the grab-rail ladder up its outboard
// side (`out`) and the footrest in the footwell ahead.
function chair(b, eye, out) {
  const [ex, , zc] = eye;
  const up = [-Math.sin(LEAN), Math.cos(LEAN), 0];
  const fore = [Math.cos(LEAN), Math.sin(LEAN), 0];
  const foot = [ex - 0.25, PAN];  // the back's front face where it meets the pan
  const at = (along, rise, side = 0) => [foot[0] + up[0] * rise + fore[0] * along, foot[1] + up[1] * rise + fore[1] * along, zc + side];
  // The pedestal, the base plate and the pan's frame.
  cube(b.dark, 0.46, 0.03, 0.44, ex, 0.015, zc);
  cube(b.dark, 0.2, 0.3, 0.26, ex + 0.02, 0.18, zc);
  cube(b.dark, 0.5, 0.06, 0.52, ex + 0.03, PAN - 0.17, zc);
  // The pan's cushion and its front roll.
  block(b.seat, [ex + 0.05, PAN - 0.07, zc], [X, Y, Z], [0.25, 0.07, 0.26]);
  rod(b.seat, [ex + 0.29, PAN - 0.08, zc - 0.25], [ex + 0.29, PAN - 0.08, zc + 0.25], 0.06, 8);
  // The back, its bolsters and the pouch behind it holding a pack.
  block(b.seat, at(-0.055, BACK / 2), [fore, up, Z], [0.055, BACK / 2, 0.26]);
  for (const s of [-1, 1]) block(b.seat, at(0.02, BACK * 0.42, s * 0.235), [fore, up, Z], [0.05, BACK * 0.36, 0.035]);
  block(b.seat, at(-0.13, BACK * 0.3), [fore, up, Z], [0.025, BACK * 0.18, 0.2]);
  cube(b.rail, 0.04, 0.09, 0.16, ...add(at(-0.16, BACK * 0.32), Y, -0.04));
  // A rolled top to the back, and a stitched seam across it.
  rod(b.seat, at(-0.06, BACK - 0.005, -0.255), at(-0.06, BACK - 0.005, 0.255), 0.05, 8);
  rod(b.bolt, at(0.004, BACK * 0.55, -0.25), at(0.004, BACK * 0.55, 0.25), 0.004, 4);
  // The headrest on its two stems.
  block(b.seat, at(-0.04, BACK + 0.13), [fore, up, Z], [0.05, 0.09, 0.15]);
  for (const s of [-1, 1]) rod(b.rail, at(-0.05, BACK - 0.01, s * 0.08), at(-0.05, BACK + 0.05, s * 0.08), 0.009, 5);
  // Piping round the back's face, so it reads against the dark.
  pipe(b.bolt, [at(0.001, 0.02, -0.262), at(0.001, BACK, -0.262), at(0.001, BACK, 0.262), at(0.001, 0.02, 0.262)], 0.007, 4);
  // The grab-rail ladder up the outboard side: two rails rising aft from the floor, rungs between.
  const zl = zc + out * 0.33;
  const low = [ex + 0.27, 0.05];
  const high = [ex - 0.12, 1.02];
  for (const dz of [-0.055, 0.055]) {
    rod(b.rail, [low[0], low[1], zl + dz], [high[0], high[1], zl + dz], 0.013, 6);
    cube(b.dark, 0.05, 0.03, 0.05, low[0], 0.015, zl + dz);
  }
  for (let i = 1; i < 8; i += 1) {
    const k = i / 8;
    const [rx, ry] = [lerp(low[0], high[0], k), lerp(low[1], high[1], k)];
    rod(b.rail, [rx, ry, zl - 0.055], [rx, ry, zl + 0.055], 0.009, 5);
  }
  // The footrest: a ribbed plate sloping up toward the console in the footwell.
  const f0 = [3.82, 0.1];
  const f1 = [4.22, 0.32];
  const fu = unit([f1[0] - f0[0], f1[1] - f0[1], 0]);
  block(b.dark, [(f0[0] + f1[0]) / 2, (f0[1] + f1[1]) / 2, zc], [fu, cross(Z, fu), Z], [Math.hypot(f1[0] - f0[0], f1[1] - f0[1]) / 2, 0.012, 0.22]);
  for (let i = 1; i < 7; i += 1) {
    const k = i / 7;
    const p = [lerp(f0[0], f1[0], k), lerp(f0[1], f1[1], k) + 0.016, zc];
    rod(b.rail, add(p, Z, -0.2), add(p, Z, 0.2), 0.007, 4);
  }
  for (const s of [-1, 1]) cube(b.dark, 0.04, 0.2, 0.04, f0[0] + 0.05, 0.1, zc + s * 0.18);
}

// TARS's empty slot between the seats (37): the plinth with his four blocks' sockets, the upright
// frame round where he stands, the back plate against the pedestal and its locking jaws.
function slot(b) {
  const [x0, x1] = SLOT.x;
  const [z0, z1] = SLOT.z;
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  cube(b.dark, x1 - x0, 0.06, z1 - z0, mx, 0.03, mz);
  face(b.panel, 'socket', [mx, 0.061, mz], Z, [-1, 0, 0], z1 - z0 - 0.04, x1 - x0 - 0.06, 0.001);
  for (const x of [x0 + 0.03, x1 - 0.06]) for (const z of [z0 + 0.02, z1 - 0.02]) rod(b.rail, [x, 0.06, z], [x, SLOT.top, z], 0.014, 6);
  for (const y of [0.62, SLOT.top]) {
    pipe(b.rail, [[x0 + 0.03, y, z0 + 0.02], [x1 - 0.06, y, z0 + 0.02], [x1 - 0.06, y, z1 - 0.02], [x0 + 0.03, y, z1 - 0.02], [x0 + 0.03, y, z0 + 0.02]], 0.011, 5);
  }
  cube(b.dark, 0.03, SLOT.top - 0.06, z1 - z0 - 0.06, x1 - 0.02, (SLOT.top + 0.06) / 2, mz);
  for (const y of [0.38, 0.95]) for (const z of [z0 + 0.07, z1 - 0.07]) cube(b.steel, 0.06, 0.06, 0.05, x1 - 0.06, y, z);
}

///////////////
// The airlock (19, 29)
///////////////

function buildAirlock(zone, s, look) {
  const b = { floor: bin(), walls: bin(), rim: bin(), bolt: bin(), dark: bin(), frame: bin(), rail: bin(), strap: bin(), panel: bin(), bag: bin(), handle: bin(), lamp: bin(), relief: bin() };
  const { x, z, floor: y0, ceiling: y1 } = AL;

  // The shell: deck plate, the plated walls with their openings, the ceiling.
  plate(b.floor, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y0);
  plate(b.walls, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y1, -1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === 'airlock' && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const [from, to] = alongX ? x : z;
    const at = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[side];
    wall(b.walls, { across: alongX ? 'z' : 'x', at, from, to, low: y0, high: y1, facing: side[0] === '-' ? 1 : -1, holes });
  }
  // A dark kick strip along the foot of the outboard wall, and the frames between its panels.
  cube(b.dark, 0.02, 0.12, z[1] - z[0], x[0] + 0.01, y0 + 0.06, (z[0] + z[1]) / 2);
  for (const zr of [0.45, 1.95]) cube(b.dark, 0.03, y1 - y0, 0.06, x[0] + 0.015, (y0 + y1) / 2, zr);
  // Two dark beams across the ceiling, and a sill strip at the pressure door.
  for (const zr of [0.55, 1.85]) cube(b.dark, x[1] - x[0], 0.06, 0.09, (x[0] + x[1]) / 2, y1 - 0.03, zr);
  cube(b.dark, 0.5, 0.014, 0.95, x[1] - 0.25, y0 + 0.007, 1.2);

  // The wall's raised panels (19): lighter plates standing off the plating, a fastener in each
  // corner, left clear of every opening and of the switch panel.
  const WIN = [0.31, 2.09].flatMap((a) => [[y0 + 1.5, 0.5, 'lit'], [y0 + 0.62, 0.38, 'dim']].map(([yc, h, shade]) => ({ a, yc, h, shade })));
  const cuts = [
    ...OPENINGS.filter((o) => o.room === 'airlock').map((o) => ({ side: o.wall, pts: openingHole(o, 0.1) })),
    ...WIN.map(({ a, yc, h }) => ({ side: '+x', pts: rounded(a, yc, 0.5, h + 0.1, 0.15) })),
  ];
  const open = (side, a, v, hw, hh) => cuts.some(({ side: at, pts }) => {
    if (at !== side) return false;
    const [a0, a1] = [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0]))];
    const [v0, v1] = [Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))];
    return a + hw > a0 && a - hw < a1 && v + hh > v0 && v - hh < v1;
  });
  const [hpx, hpy] = LAYOUT.hatchPanel;
  const PLATE = { w: 0.27, h: 0.3, proud: 0.014 };
  for (const [side, from, to, right] of [['-x', z[0], z[1], [0, 0, -1]], ['+x', z[0], z[1], Z], ['-z', x[0], x[1], X]]) {
    const wallAt = onWall('airlock', side);
    const columns = Math.round((to - from) / 0.6);
    for (let i = 0; i < columns; i += 1) {
      const a = from + ((i + 0.5) * (to - from)) / columns;
      const rows = Math.floor((y1 - y0 - 0.3) / 0.66);
      for (let j = 0; j < rows; j += 1) {
        const v = y0 + 0.2 + 0.31 + j * 0.66;
        if (open(side, a, v, PLATE.w, PLATE.h)) continue;
        if (side === '-z' && Math.abs(a - hpx) < PLATE.w + 0.2 && Math.abs(v - hpy) < PLATE.h + 0.35) continue;
        const alongZ = side[1] === 'x';
        block(b.relief, wallAt.at(a, v, PLATE.proud / 2), [right, Y, cross(right, Y)], [PLATE.w, PLATE.h, PLATE.proud / 2], ['-w']);
        for (const [sa, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const q = wallAt.at(a + sa * (PLATE.w - 0.035), v + sv * (PLATE.h - 0.035), PLATE.proud + 0.004);
          cube(b.bolt, alongZ ? 0.008 : 0.02, 0.02, alongZ ? 0.02 : 0.008, ...q);
        }
      }
    }
  }

  // Rounded windows either side of the pressure door (19): thick white frames, the upper pair lit
  // with the cockpit's light behind, the lower pair dim.
  const glass = [];
  for (const { a, yc, h, shade } of WIN) {
    const inner = rounded(a, yc, 0.4, h, 0.1);
    frame(b.frame, inner, rounded(a, yc, 0.5, h + 0.1, 0.15), onWall('airlock', '+x'), { proud: 0.035, through: 0, middle: [a, yc], floor: y0 - 5 });
    glass.push({ inner, shade });
  }
  // The hatch's inner face: a dark bolted rim round the way in, its reveal out through the hull.
  frame(b.rim, hatchHole(0, y0), hatchHole(0, y0, 0.07), onWall('airlock', '-z'), { proud: 0.035, through: -0.12, middle: [0, y0 + 1.1], floor: y0, cap: y1 - 0.004 });
  for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) cube(b.bolt, 0.022, 0.022, 0.012, side * 0.54, y0 + 0.22 + i * 0.33, 0.041);
  // The leaf's inner face, shut in the reveal: the same ribbed port and bolt ring as outside, lit a
  // little of its own so it never drops to black under the airlock's one lamp; hidden once it opens.
  const hole = hatchHole(0, y0);
  const [ha, hb] = [Math.min(...hole.map((p) => p[0])), Math.max(...hole.map((p) => p[0]))];
  const tall = Math.max(...hole.map((p) => p[1])) - y0;
  const leafMap = hatchFace(hb - ha, tall);
  leafMap.repeat.set(1 / (hb - ha), 1 / tall);
  leafMap.offset.set(-ha / (hb - ha), -y0 / tall);
  const leafSkin = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: leafMap, emissiveMap: leafMap, emissive: '#FFFFFF', emissiveIntensity: 0.32, roughness: 0.55, metalness: 0.15 });
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(hole.map(([a, v]) => new THREE.Vector2(a, v)))), leafSkin);
  inner.position.set(0, 0, z[0] - 0.09);
  inner.name = 'endurance-airlock-hatch-inner';
  zone.add(inner);

  // The switch panel beside the hatch (19): its plate and face, real toggles on its clusters, the
  // lamp's housing, and a blue grab bar each side.
  const [px, py] = LAYOUT.hatchPanel;
  const PW = 0.21;
  const PH = 0.48;
  cube(b.dark, PW + 0.03, PH + 0.03, 0.07, px, py, 0.035);
  face(b.panel, 'hatch', [px, py, 0.07], X, Y, PW, PH, 0.001);
  for (const v of [0.08, 0.22, 0.52, 0.66]) {
    for (let i = 0; i < 3; i += 1) {
      const p = [px - PW * 0.32 + PW * 0.64 * ((i + 0.5) / 3), py + PH / 2 - PH * (v + 0.05), 0.072];
      rod(b.rail, p, add(p, [0, hash(i * 3 + v * 10) > 0.4 ? 0.008 : -0.008, 0.024]), 0.0035, 4);
    }
  }
  for (const ax of [px - PW / 2 - 0.035, px + PW / 2 + 0.035]) {
    rod(b.handle, [ax, py - 0.25, 0.1], [ax, py + 0.25, 0.1], 0.014, 8);
    for (const ay of [py - 0.25, py + 0.25]) rod(b.handle, [ax, ay, 0], [ax, ay, 0.1], 0.01, 6);
  }

  // The emergency bags (29): orange-red soft cases strapped to the outboard wall, a white label on
  // each, the lower one smaller; and a cargo strap with its buckle run across the panels by them.
  for (const [bz, by, bw, bh] of [[0.95, 1.18, 0.4, 0.44], [1.6, 0.6, 0.34, 0.36], [0.42, 0.5, 0.3, 0.32]]) {
    bag(b.bag, b.strap, [x[0] + 0.08, by, bz], [bw, bh, 0.15], X);
    face(b.panel, 'emergency', [x[0] + 0.157, by + bh * 0.12, bz], [0, 0, -1], Y, bw * 0.4, bw * 0.1, 0.001);
  }
  const s0 = [x[0] + 0.004, 1.75, 0.2];
  const s1 = [x[0] + 0.004, 0.3, 1.15];
  const along = unit(sub(s1, s0));
  const across = cross(X, along);
  block(b.strap, add(s0, sub(s1, s0), 0.5), [along, across, X], [Math.hypot(...sub(s1, s0)) / 2, 0.022, 0.003]);
  const buckle = add(s0, sub(s1, s0), 0.3);
  block(b.rail, add(buckle, X, 0.004), [along, across, X], [0.04, 0.034, 0.005]);
  block(b.dark, add(buckle, X, 0.008), [along, across, X], [0.026, 0.02, 0.003]);
  // A grab rail along the outboard wall.
  pipe(b.rail, [[x[0], 1.0, 0.3], [x[0] + 0.06, 1.0, 0.3], [x[0] + 0.06, 1.0, 2.1], [x[0], 1.0, 2.1]], 0.014, 6);

  // The pressure door's white round-cornered frame, the airlock's side of it, its reveal through.
  const door = OPENINGS.find((o) => o.room === 'airlock' && o.shape === 'door');
  frame(b.frame, doorHole(door.middle, y0), doorHole(door.middle, y0, 0.1), onWall('airlock', '+x'), { proud: 0.05, through: -0.05, middle: [door.middle, y0 + DOOR.tall / 2], floor: y0 });

  // The lamp in the ceiling: a rectangular face in a white frame.
  const [lx, ly, lz] = LAYOUT.airlockLamps[0];
  cube(b.frame, 0.62, 0.035, 0.32, lx, y1 - 0.0175, lz, ['+v']);
  strip(b.lamp, [lx - 0.27, y1 - 0.036, lz], [lx + 0.27, y1 - 0.036, lz], 0.22);
  lamp(zone, [lx, ly, lz], LAMPS.cool, { power: 1.0, reach: 6 });

  const materials = {
    floor: s.floor, walls: look.airlockWall, rim: s.rim, bolt: s.bolt, dark: s.dark, frame: s.frame, rail: s.rail, strap: s.strap,
    panel: look.panel, bag: look.bag, handle: look.handle, lamp: s.cool, relief: look.relief,
  };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `endurance-airlock-${name}`);
  const panes = { lit: basic('#E3EEF4', { fog: false }), dim: basic('#27343C', { fog: false }) };
  for (const { inner, shade } of glass) {
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(inner.map(([a, v]) => new THREE.Vector2(a, v)))), panes[shade]);
    pane.position.set(x[1] - 0.003, 0, 0);
    pane.rotation.y = -PI / 2;
    pane.name = `endurance-airlock-pane-${shade}`;
    zone.add(pane);
  }

  // The lamp on the switch panel, amber while the hatch is shut and green once it opens; and the
  // panel as the hatch control's part.
  const hatchLamp = basic('#FF9A3C', { fog: false });
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.012), hatchLamp);
  lens.position.set(px, py + PH / 2 - PH * 0.425, 0.076);
  lens.name = 'endurance-airlock-hatch-lamp';
  zone.add(lens);
  hitBox(zone, 'hatchPanel', PW + 0.16, PH + 0.06, 0.14, px, py, 0.06);
  return { hatchLamp, hatchInner: inner };
}

///////////////
// The cockpit (36, 37)
///////////////

function buildCockpit(zone, s, look) {
  const b = { floor: bin(), walls: bin(), dark: bin(), seat: bin(), rail: bin(), bolt: bin(), steel: bin(), frame: bin(), panel: bin(), lamp: bin(), bag: bin(), strap: bin() };
  const { x, z, floor: y0, ceiling: y1 } = CP;
  const mx = (x[0] + x[1]) / 2;
  const mz = (z[0] + z[1]) / 2;

  // The shell: deck plate, ceiling, the aft wall with the pressure door, the forward wall with the
  // panes, and the side walls upright to their knee and leaning in over it.
  plate(b.floor, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y0);
  plate(b.walls, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y1, -1);
  const door = OPENINGS.find((o) => o.room === 'cockpit' && o.shape === 'door');
  wall(b.walls, { across: 'x', at: x[0], from: z[0], to: z[1], low: y0, high: y1, facing: 1, holes: [openingHole(door)] });
  const cuts = PANES.map(({ a, y, w, h }) => rounded(a, y, w, h, W.corner));
  wall(b.walls, { across: 'x', at: x[1], from: z[0], to: z[1], low: y0, high: y1, facing: -1, holes: cuts });
  for (const [zw, sgn] of [[z[0], 1], [z[1], -1]]) {
    wall(b.walls, { across: 'z', at: zw, from: x[0], to: x[1], low: y0, high: SIDE.knee, facing: sgn });
    const lean = [[x[0], SIDE.knee, zw], [x[1], SIDE.knee, zw], [x[1], y1, zw + sgn * SIDE.lean], [x[0], y1, zw + sgn * SIDE.lean]];
    quad(b.walls, lean, [0, -SIDE.lean, sgn * (y1 - SIDE.knee)]);
    cube(b.dark, x[1] - x[0], 0.1, 0.02, mx, y0 + 0.05, zw + sgn * 0.01);
  }

  // The pressure door's white frame on the cockpit's side.
  frame(b.frame, doorHole(door.middle, y0), doorHole(door.middle, y0, 0.1), onWall('cockpit', '-x'), { proud: 0.05, through: -0.05, middle: [door.middle, y0 + DOOR.tall / 2], floor: y0 });

  // The window: two rounded panes in thick dark frames, real openings onto outside (37).
  const frames = bin();
  const panes = PANES.map(({ a, y, w, h }, i) => roundWindow(zone, frames, 'cockpit', '+x', a, y, w, h, { r: W.corner, name: `endurance-command-pane${i + 1}` }));
  mesh(zone, frames, look.frame, 'endurance-command-window-frames');

  // ---- The console wall under the window ----
  // Each half: the knee panel, the face sloping up to the ledge under the sill, the ledge, the
  // footwell's roof, and an end cap where it meets the pedestal.
  const { knee, top, brow, ledge } = DASH;
  const keyAt = onFace(LAYOUT.extcam[2], KEY_V);
  for (const [za, zb] of DASH.halves) {
    const P = (p, zz) => [p[0], p[1], zz];
    quad(b.dark, [P(knee, za), P(knee, zb), P(top, zb), P(top, za)], [-1, 0, 0]);
    quad(b.dark, [P(top, za), P(top, zb), P(brow, zb), P(brow, za)], FACE_N);
    quad(b.dark, [P(brow, za), P(brow, zb), P(ledge, zb), P(ledge, za)], Y);
    quad(b.dark, [P(knee, za), P(knee, zb), [x[1], knee[1], zb], [x[1], knee[1], za]], [0, -1, 0]);
    for (const [zz, sgn] of [[za, -1], [zb, 1]]) {
      if (zz === z[0] || zz === z[1]) continue;
      quad(b.dark, [P(knee, zz), P(top, zz), P(brow, zz), [x[1], knee[1], zz]], [0, 0, sgn]);
      quad(b.dark, [P(brow, zz), P(ledge, zz), [x[1], knee[1], zz], [x[1], knee[1], zz]], [0, 0, sgn]);
    }
    // The face packed with small lit panels, the big amber cluster at its outboard end, and the
    // knee panel's switches under it.
    const outboard = za === z[0];
    const clusterZ = outboard ? za + 0.24 : zb - 0.24;
    block(b.dark, onFace(clusterZ, 0.52, 0.006), [Z, FACE_UP, FACE_N], [0.18, FACE_LONG * 0.45, 0.006]);
    face(b.panel, 'amber', onFace(clusterZ, 0.52, 0.013), Z, FACE_UP, 0.34, FACE_LONG * 0.86, 0);
    const from = outboard ? za + 0.44 : za + 0.03;
    const to = outboard ? zb - 0.03 : zb - 0.44;
    field(b, onFace(from, 0.03), Z, FACE_UP, to - from, FACE_LONG * 0.94, { size: [0.2, 0.15], seed: outboard ? 1 : 2, skip: (c) => Math.hypot(c[0] - keyAt[0], c[1] - keyAt[1], c[2] - keyAt[2]) < 0.12 });
    field(b, [knee[0], knee[1] + 0.02, za + 0.04], Z, Y, zb - za - 0.08, top[1] - knee[1] - 0.03, { size: [0.22, 0.11], mix: MIX.side, seed: outboard ? 3 : 4 });
  }
  face(b.panel, 'EXT CAM', onFace(LAYOUT.extcam[2], KEY_V - 0.17, 0.003), Z, FACE_UP, 0.1, 0.032);

  // ---- The centre pedestal and the column between the panes ----
  cube(b.dark, x[1] - PED.aft - 0.02, PED.low, PED.foot[1] - PED.foot[0], (PED.aft + 0.02 + x[1]) / 2, PED.low / 2, (PED.foot[0] + PED.foot[1]) / 2);
  const [c0, c1] = PED.cap;
  const capAt = (xx, zz, lift = 0) => add([xx, capY(xx), zz], cross(Z, unit([PED.fore - PED.aft, PED.top[1] - PED.top[0], 0])), lift);
  const capUp = unit([PED.fore - PED.aft, PED.top[1] - PED.top[0], 0]);
  {
    const corner = (xx, zz, hi) => [xx, hi ? capY(xx) : PED.low, zz];
    quad(b.dark, [corner(PED.aft, c0, true), corner(PED.aft, c1, true), corner(PED.fore, c1, true), corner(PED.fore, c0, true)], cross(Z, capUp));
    quad(b.dark, [corner(PED.aft, c0, false), corner(PED.aft, c1, false), corner(PED.aft, c1, true), corner(PED.aft, c0, true)], [-1, 0, 0]);
    quad(b.dark, [corner(PED.aft, c0, false), corner(PED.aft, c1, false), corner(PED.fore, c1, false), corner(PED.fore, c0, false)], [0, -1, 0]);
    for (const [zz, sgn] of [[c0, -1], [c1, 1]]) quad(b.dark, [corner(PED.aft, zz, false), corner(PED.fore, zz, false), corner(PED.fore, zz, true), corner(PED.aft, zz, true)], [0, 0, sgn]);
    cube(b.dark, x[1] - PED.fore, capY(PED.fore) - PED.low, c1 - c0, (PED.fore + x[1]) / 2, (capY(PED.fore) + PED.low) / 2, (c0 + c1) / 2, ['-v', '+u']);
  }
  // The throttles' slots, the plates naming the controls, and a few panels at the cap's fore end.
  for (const dz of [-THROTTLE.apart, THROTTLE.apart]) block(b.rail, capAt(LAYOUT.throttles[0] + 0.05, LAYOUT.throttles[2] + dz, 0.002), [capUp, cross(Z, capUp), Z], [0.08, 0.002, 0.006]);
  face(b.panel, 'THROTTLE', capAt(LAYOUT.throttles[0] - 0.1, LAYOUT.throttles[2], 0.003), Z, capUp, 0.14, 0.04);
  face(b.panel, 'RETURN', capAt(LAYOUT.returnSwitch[0] - 0.08, LAYOUT.returnSwitch[2] + 0.04, 0.003), Z, capUp, 0.11, 0.035);
  face(b.panel, 'RING SPIN', capAt(LAYOUT.spinLever[0] - 0.09, LAYOUT.spinLever[2] - 0.02, 0.003), Z, capUp, 0.12, 0.04);
  field(b, capAt(4.06, c0 + 0.03), Z, capUp, c1 - c0 - 0.06, PED.fore - 4.08, { size: [0.18, 0.13], mix: MIX.console, seed: 5 });
  // The column between the panes: dark, its two small cyan screens on its aft face, the red
  // tell-tale over them that blinks while a session waits.
  const [cz0, cz1] = COLUMN.z;
  cube(b.dark, COLUMN.x[1] - COLUMN.x[0], COLUMN.y[1] - COLUMN.y[0], cz1 - cz0, (COLUMN.x[0] + COLUMN.x[1]) / 2, (COLUMN.y[0] + COLUMN.y[1]) / 2, (cz0 + cz1) / 2, ['+u']);
  face(b.panel, 'centreA', [COLUMN.x[0] - 0.001, 1.43, (cz0 + cz1) / 2], Z, Y, 0.2, 0.28);
  face(b.panel, 'centreB', [COLUMN.x[0] - 0.001, 1.12, (cz0 + cz1) / 2], Z, Y, 0.2, 0.28);

  // ---- Over the window and overhead ----
  {
    const [lo, hi] = [UPPER.low, UPPER.high];
    const up = unit([hi[0] - lo[0], hi[1] - lo[1], 0]);
    quad(b.walls, [[lo[0], lo[1], z[0]], [lo[0], lo[1], z[1]], [hi[0], hi[1], z[1]], [hi[0], hi[1], z[0]]], cross(Z, up));
    field(b, [lo[0] - 0.01, lo[1] + 0.02, z[0] + 0.06], Z, up, z[1] - z[0] - 0.12, Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) - 0.04, { size: [0.2, 0.15], mix: MIX.upper, seed: 6 });
  }
  field(b, [OVER.x[1], OVER.y, OVER.z[0]], Z, [-1, 0, 0], OVER.z[1] - OVER.z[0], OVER.x[1] - OVER.x[0] - 0.22, { size: [0.24, 0.17], mix: MIX.over, seed: 7 });
  // The three fluorescent strips along the overhead's aft edge (37), and the white lamps in the
  // ceiling's corners over the seats (36).
  for (const [za, zb] of [[-0.1, 0.7], [0.85, 1.55], [1.7, 2.5]]) {
    cube(b.dark, 0.14, 0.02, zb - za + 0.06, OVER.x[0] + 0.1, y1 - 0.01, (za + zb) / 2, ['+v']);
    strip(b.lamp, [OVER.x[0] + 0.1, y1 - 0.0215, za], [OVER.x[0] + 0.1, y1 - 0.0215, zb], 0.07);
  }
  for (const zz of [z[0] + 0.32, z[1] - 0.32]) {
    cube(b.frame, 0.2, 0.025, 0.2, 2.3, y1 - 0.0125, zz, ['+v']);
    strip(b.lamp, [2.23, y1 - 0.026, zz], [2.37, y1 - 0.026, zz], 0.14);
  }
  // A grab rail along the overhead over the aisle.
  pipe(b.rail, [[1.5, y1, mz - 0.5], [1.5, y1 - 0.07, mz - 0.5], [2.7, y1 - 0.07, mz - 0.5], [2.7, y1, mz - 0.5]], 0.014, 6);

  // ---- The side walls ----
  for (const [zw, sgn] of [[z[0], 1], [z[1], -1]]) {
    const up = unit([0, y1 - SIDE.knee, sgn * SIDE.lean]);
    const right = sgn > 0 ? X : [-1, 0, 0];
    const x0 = sgn > 0 ? x[0] + 0.1 : 3.95;
    // The leaning panels: lit modules all along them.
    field(b, add([x0, SIDE.knee, zw], up, 0.04), right, up, 3.95 - x[0] - 0.1, Math.hypot(y1 - SIDE.knee, SIDE.lean) - 0.1, { size: [0.22, 0.15], mix: MIX.upper, seed: sgn > 0 ? 8 : 9 });
    // The upright wall: panels of switches beside the seats and aft of them; the co-pilot's side
    // keeps its aft end for the bags.
    const xs = sgn > 0 ? 1.3 : 3.55;
    field(b, [xs, 0.72, zw], right, Y, 2.25, 0.66, { size: [0.25, 0.16], mix: MIX.side, seed: sgn > 0 ? 10 : 11, skip: sgn < 0 ? (c) => c[0] < 2.45 : null });
    // The forward corner: the screen angled toward the seats over an amber cluster, in a housing.
    const n = unit([-0.62, 0, sgn * 0.78]);
    const r = cross(Y, n);
    const c = [4.2, 1.5, zw + sgn * 0.13];
    block(b.dark, add(c, n, -0.04), [r, Y, n], [0.21, 0.2, 0.04]);
    block(b.dark, add(add(c, n, -0.03), Y, -0.37), [r, Y, n], [0.19, 0.15, 0.03]);
    face(b.panel, 'amber', add(add(c, n, 0.001), Y, -0.37), r, Y, 0.3, 0.27);
    if (sgn < 0) face(b.panel, 'mfd', add(c, n, 0.002), r, Y, 0.36, 0.27);
    // A grab rail along the upright wall, under the panels.
    pipe(b.rail, [[1.4, 0.62, zw], [1.4, 0.62, zw + sgn * 0.06], [2.7, 0.62, zw + sgn * 0.06], [2.7, 0.62, zw]], 0.013, 6);
  }
  // White cargo bags strapped to the co-pilot's side aft of the seats (36), and a white box.
  bag(b.bag, b.strap, [1.65, 1.0, z[1] - 0.08], [0.42, 0.36, 0.14], [0, 0, -1]);
  bag(b.bag, b.strap, [2.12, 0.96, z[1] - 0.07], [0.36, 0.42, 0.12], [0, 0, -1]);
  cube(b.frame, 0.3, 0.22, 0.12, 1.9, 0.42, z[1] - 0.06);

  // ---- The seats, TARS's slot ----
  for (const { eye, out } of SEATS) chair(b, eye, out);
  slot(b);

  const materials = {
    floor: s.floor, walls: look.cabinWall, dark: s.dark, seat: look.upholstery, rail: s.rail, bolt: s.bolt, steel: s.steel, frame: s.frame,
    panel: look.panel, lamp: s.tubeLamp, bag: s.bagCloth, strap: s.strap,
  };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `endurance-cockpit-${name}`);

  // ---- The controls ----
  // The seats, as the seat controls' parts.
  hitBox(zone, 'pilotSeat', 0.62, 1.4, 0.6, HELM.eye[0] - 0.05, 0.7, HELM.eye[2]);
  hitBox(zone, 'copilotSeat', 0.62, 1.4, 0.6, COPILOT.eye[0] - 0.05, 0.7, COPILOT.eye[2]);

  // The throttles: two T-handles side by side in their slots, forward on take off.
  const [tx, , tz] = LAYOUT.throttles;
  const throttles = part(zone, 'throttles', [tx, capY(tx), tz]);
  const tb = { rail: bin(), dark: bin() };
  for (const dz of [-THROTTLE.apart, THROTTLE.apart]) {
    cube(tb.dark, 0.05, 0.02, 0.03, 0, 0.01, dz);
    rod(tb.rail, [0, 0, dz], [0.02, 0.15, dz], 0.011, 6);
    rod(tb.dark, [0.02, 0.165, dz - 0.045], [0.02, 0.165, dz + 0.045], 0.016, 8);
  }
  mesh(throttles, tb.rail, s.rail, 'endurance-command-throttle-stems');
  mesh(throttles, tb.dark, s.dark, 'endurance-command-throttle-grips');
  hitBox(throttles, '', 0.14, 0.22, 0.2, 0, 0.1, 0);

  // The RING SPIN lever: a bar with a pale knob, thrown forward to spin the ring. Its group is
  // turned so the throw about its x runs fore and aft.
  const [vx, , vz] = LAYOUT.spinLever;
  const spin = part(zone, 'spinLever', [vx, capY(vx), vz]);
  spin.rotation.y = PI / 2;
  const lb = { rail: bin(), knob: bin(), dark: bin() };
  cube(lb.dark, 0.05, 0.014, 0.09, 0, 0.007, 0);
  mesh(spin, lb.dark, s.dark, 'endurance-command-spin-boot');
  const lever = new THREE.Group();
  spin.add(lever);
  rod(lb.rail, [0, 0, 0], [0, 0.15, 0], 0.009, 6);
  block(lb.knob, [0, 0.165, 0], [X, Y, Z], [0.02, 0.018, 0.018]);
  mesh(lever, lb.rail, s.rail, 'endurance-command-spin-bar');
  mesh(lever, lb.knob, look.knob, 'endurance-command-spin-knob');
  lever.rotation.x = LEVER.off;
  hitBox(spin, '', 0.1, 0.22, 0.16, 0, 0.1, 0);

  // RETURN: a toggle under a red guard that lifts on its hinge at the back, turned the same way.
  const [rx, , rz] = LAYOUT.returnSwitch;
  const ret = part(zone, 'returnSwitch', [rx, capY(rx), rz]);
  ret.rotation.y = PI / 2;
  const rb = { dark: bin(), rail: bin(), guard: bin() };
  cube(rb.dark, 0.06, 0.012, 0.07, 0, 0.006, 0);
  mesh(ret, rb.dark, s.dark, 'endurance-command-return-base');
  const toggle = new THREE.Group();
  toggle.position.set(0, 0.012, 0);
  ret.add(toggle);
  rod(rb.rail, [0, 0, 0], [0, 0.035, 0], 0.005, 6);
  mesh(toggle, rb.rail, s.rail, 'endurance-command-return-bat');
  toggle.rotation.x = RETURN.off;
  const guard = new THREE.Group();
  guard.position.set(0, 0.012, -0.032);
  ret.add(guard);
  block(rb.guard, [0, 0.025, 0.032], [X, Y, Z], [0.026, 0.025, 0.032], ['-v']);
  mesh(guard, rb.guard, look.guard, 'endurance-command-return-guard');
  hitBox(ret, '', 0.12, 0.12, 0.12, 0, 0.04, 0);

  // The EXT CAM key on the pilot's console face, lit a while after it is pressed.
  const key = part(zone, 'extcamKey', keyAt);
  orient(key, Z, FACE_UP);
  const camLamp = basic('#3E4446', { fog: false });
  const kb = bin();
  cube(kb, 0.09, 0.07, 0.012, 0, 0, 0.006);
  mesh(key, kb, s.dark, 'endurance-command-extcam-collar');
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.014), camLamp);
  cap.position.set(0, 0, 0.016);
  key.add(cap);
  hitBox(key, '', 0.12, 0.1, 0.08, 0, 0, 0.02);

  // The pilot's corner screen: the ring's spin.
  const n = unit([-0.62, 0, 0.78]);
  const ring = display(zone, 'endurance-command-ring', 0.36, 0.27, 900, add([4.2, 1.5, z[0] + 0.13], n, 0.003), cross(Y, n), Y);
  // The red tell-tale on the column, over its screens.
  const caution = basic('#3A1612', { fog: false });
  const tell = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.08), caution);
  tell.position.set(COLUMN.x[0] - 0.006, 1.65, (cz0 + cz1) / 2);
  zone.add(tell);

  // ---- Light ----
  // The cool lamp over the aisle behind the seats, and the low green glow off the panels.
  const [over, low] = LAYOUT.cockpitLamps;
  const lights = [
    [over, '#D8E4EC', 1.2, 5],
    [low, LAMPS.panel, 0.45, 2.4],
  ].map(([at, colour, power, reach]) => ({ lamp: lamp(zone, at, colour, { power, reach }), colour: new THREE.Color(colour), power }));
  return { panes, throttles, lever, guard, toggle, ring, lights, lamps: { cam: camLamp, caution } };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const s = surfaces();
  const look = looks();
  const lock = buildAirlock(zones.airlock, s, look);
  const deck = buildCockpit(zones.cockpit, s, look);
  const fills = { airlock: fill(zones.airlock, 0.55), cockpit: fill(zones.cockpit, 0.42) };
  return {
    ...deck,
    hatchLamp: lock.hatchLamp,
    hatchInner: lock.hatchInner,
    fills,
    spin: { running: false, from: 0, at: -Infinity, ask: false, goal: LEVER.on, angle: LEVER.off, pull: 1, pullAt: -Infinity, inhibitAt: -Infinity, count: 0 },
    thr: { at: -Infinity, push: 0, pushing: false, count: 0, rest: LAYOUT.throttles[0] },
    home: { at: -Infinity, guard: 0, bat: 0 },
    camAt: -Infinity, turn: 0, rpm: 0, last: null, now: 0, jumped: 0,
  };
}

// The hatch from inside: the switch panel's lamp goes from amber to green as it opens; `own` keeps
// how far it stands open.
const SHUT = new THREE.Color('#FF9A3C');
const OPEN = new THREE.Color('#5BF08A');
export function doors(ajar, own) {
  if (!own) return;
  own.ajar = ajar;
  own.hatchLamp?.color.copy(ajar > 0.05 ? OPEN : SHUT);
  if (own.hatchInner) own.hatchInner.visible = ajar < 0.02;
}

///////////////
// The ring's spin
///////////////

const SPIN_UP = 8;  // seconds from rest to full spin, or back

// The spin readout at t: easing toward full spin or toward rest from wherever it stood when the
// lever was last thrown.
export function spinRate(spin, t) {
  const k = smooth((t - spin.at) / SPIN_UP);
  return spin.running ? lerp(spin.from, RPM, k) : spin.from * (1 - k);
}
function setSpin(spin, on, t) {
  spin.from = spinRate(spin, t);
  spin.running = on;
  spin.at = t;
}

// The gravity at the rim for a spin: it grows as the square of the turn rate, one g at full spin.
export const gravity = (rpm) => (rpm / RPM) ** 2;

// The pilot's corner screen: the wheel of twelve modules and its one spoke, turning as the ring does,
// the spin in turns a minute and the gravity at the rim, and while the cradle holds the ship, the
// inhibit flashing over it.
const DIM = '#5E8A92';
function drawRing(pen, w, h, view) {
  pen.fillStyle = '#03141A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(115, 228, 242, 0.18)';
  pen.lineWidth = 1;
  for (let i = 1; i < 8; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 8, 0);
    pen.lineTo((w * i) / 8, h);
    pen.stroke();
  }
  const cx = w * 0.3;
  const cy = h * 0.52;
  const r = h * 0.33;
  pen.strokeStyle = LIT.cyan;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.sin(view.turn) * r, cy + Math.cos(view.turn) * r);
  pen.stroke();
  pen.fillStyle = LIT.cyan;
  for (let k = 0; k < 12; k += 1) {
    const a = view.turn + (k / 12) * TAU;
    pen.save();
    pen.translate(cx + Math.sin(a) * r, cy + Math.cos(a) * r);
    pen.rotate(-a);
    pen.fillRect(-r * 0.12, -r * 0.1, r * 0.24, r * 0.2);
    pen.restore();
  }
  pen.beginPath();
  pen.arc(cx, cy, r * 0.16, 0, TAU);
  pen.fill();
  const big = Math.round(h * 0.17);
  const small = Math.round(h * 0.08);
  text(pen, 'RPM', w * 0.64, h * 0.18, { font: `700 ${small}px ${FACE}`, color: DIM, track: '1px' });
  text(pen, view.rpm.toFixed(1), w * 0.95, h * 0.37, { font: `700 ${big}px ${FACE}`, color: LIT.cyan, align: 'right' });
  text(pen, 'G', w * 0.64, h * 0.52, { font: `700 ${small}px ${FACE}`, color: DIM, track: '1px' });
  text(pen, view.g.toFixed(2), w * 0.95, h * 0.71, { font: `700 ${big}px ${FACE}`, color: LIT.cyan, align: 'right' });
  text(pen, view.word, w * 0.64, h * 0.88, { font: `700 ${small}px ${FACE}`, color: view.word === 'SPIN' ? '#8BE39A' : DIM, track: '1px' });
  if (view.inhibit) {
    pen.fillStyle = view.flash ? '#C8301E' : '#3A0E0A';
    pen.fillRect(0, h * 0.3, w, h * 0.4);
    const fg = view.flash ? '#FFF2E8' : '#E06A50';
    text(pen, 'CRADLE LOCKED', w / 2, h * 0.43, { font: fitFont(pen, 'CRADLE LOCKED', w * 0.9, Math.round(h * 0.13), FACE, 700, 1), color: fg, align: 'center', base: 'middle' });
    text(pen, 'SPIN INHIBIT', w / 2, h * 0.58, { font: fitFont(pen, 'SPIN INHIBIT', w * 0.9, Math.round(h * 0.11), FACE, 700, 1), color: fg, align: 'center', base: 'middle' });
  }
}

///////////////
// The controls
///////////////

export const controls = [
  { id: 'hatch', part: 'hatchPanel', kind: 'switch', act: 'doors', label: 'Hatch: open or shut it', seconds: 0.6 },
  { id: 'pilot', part: 'pilotSeat', kind: 'seat', act: 'sit', label: "Pilot's seat", seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  { id: 'copilot', part: 'copilotSeat', kind: 'seat', act: 'sit', label: "Co-pilot's seat", seat: { eye: COPILOT.eye, look: COPILOT.look, stand: COPILOT.stand } },
  {
    id: 'launch',
    part: 'throttles',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 1.0,
    // The handles go forward to the stops; the rest follows the ship (idle).
    move: (p, own, state) => {
      if (!own?.thr) return;
      if (state && state.count !== own.thr.count) {
        own.thr.count = state.count;
        own.thr.at = own.now;
      }
      own.thr.pushing = p < 1;
      own.thr.push = Math.max(own.thr.push, smooth(p));
      if (own.throttles) own.throttles.position.x = own.thr.rest + THROTTLE.travel * own.thr.push;
    },
  },
  {
    id: 'home',
    part: 'returnSwitch',
    kind: 'switch',
    act: 'home',
    label: 'RETURN: fly home',
    seconds: 1.2,
    // The guard lifts, then the toggle under it flips; both go back a while later (idle).
    move: (p, own) => {
      if (!own?.home) return;
      own.home.at = own.now;
      own.home.guard = Math.max(own.home.guard, smooth(p / 0.5));
      own.home.bat = Math.max(own.home.bat, smooth((p - 0.45) / 0.35));
      if (own.guard) own.guard.rotation.x = RETURN.open * own.home.guard;
      if (own.toggle) own.toggle.rotation.x = lerp(RETURN.off, RETURN.on, own.home.bat);
    },
  },
  {
    id: 'spin',
    part: 'spinLever',
    kind: 'lever',
    label: 'RING SPIN',
    seconds: 0.8,
    // Each throw asks the ring to spin up, or down if it is spinning; whether the cradle lets it is
    // settled in idle, which knows where the ship is.
    move: (p, own, state) => {
      const spin = own?.spin;
      if (!spin) return;
      if (state && state.count !== spin.count) {
        spin.count = state.count;
        spin.ask = true;
        spin.goal = spin.running ? LEVER.off : LEVER.on;
        spin.start = spin.angle;
      }
      spin.pull = p;
      spin.pullAt = own.now;
      spin.angle = lerp(spin.start ?? spin.angle, spin.goal, smooth(p));
      own.lever.rotation.x = spin.angle;
    },
  },
  {
    id: 'extcam',
    part: 'extcamKey',
    kind: 'key',
    act: 'scanner',
    label: 'EXT CAM: look outside',
    seconds: 0.3,
    move: (p, own) => {
      if (own) own.camAt = own.now;
    },
  },
];

///////////////
// Every frame aboard
///////////////

const TINT = new THREE.Color();
const FRAME = 0.05;  // the longest step the voyage takes in one picture

export function idle(t, own, drive = {}) {
  if (!own?.spin) return;
  gate(own.fills, drive);
  const step = own.last === null ? 0 : Math.max(0, t - own.last);
  const dt = Math.min(0.1, step);
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const docked = phase === 'docked' && (drive.outside ?? 'hangar') === 'hangar';

  // How far through the run to the wormhole the ship is, on the flight's own clock: each picture
  // moves it on by at most a twentieth of a second, as the voyage moves the run (world/main.js).
  own.jumped = phase === 'jump' ? own.jumped + Math.min(FRAME, step) : 0;
  const p = Math.min(1, own.jumped / RUN);

  // The ring's spin: a throw spins it up or down, unless the cradle holds the ship, when the readout
  // flashes the inhibit and the lever springs back. Settling on the berth stops it.
  const { spin } = own;
  if (spin.ask) {
    spin.ask = false;
    if (spin.goal === LEVER.on && docked) spin.inhibitAt = t;
    else setSpin(spin, spin.goal === LEVER.on, t);
  }
  if (docked && spin.running) setSpin(spin, false, t);
  const pulling = spin.pull < 1 && t - spin.pullAt < 1.2;
  if (!pulling) {
    const want = spin.running ? LEVER.on : LEVER.off;
    spin.angle += clamp(want - spin.angle, -dt * 4, dt * 4);
  }
  own.lever.rotation.x = spin.angle;
  const rpm = Math.max(spinRate(spin, t), phase === 'jump' ? stage(p).rpm : 0);
  own.rpm = rpm;
  own.turn = (own.turn + (dt * rpm * TAU) / 60) % TAU;
  if (own.ring) {
    const since = t - spin.inhibitAt;
    const inhibit = since >= 0 && since < 3;
    const flash = inhibit && Math.floor(since * 3) % 2 === 0;
    const word = rpm > 0.05 ? 'SPIN' : 'STOP';
    const turn = Math.round(own.turn * 24) / 24;
    repaint(own.ring, `${rpm.toFixed(1)}|${inhibit}|${flash}|${word}|${turn}`, drawRing, { rpm, g: gravity(rpm), inhibit, flash, word, turn });
  }

  // The throttles: forward while she flies or just after a push, back to rest on the berth.
  const thr = own.thr;
  if (!(thr.pushing && t - thr.at < 1.2)) {
    const want = phase !== 'docked' || t - thr.at < 4 ? 1 : 0;
    thr.push += clamp(want - thr.push, -dt, dt);
  }
  if (own.throttles) own.throttles.position.x = thr.rest + THROTTLE.travel * thr.push;

  // RETURN: the toggle back and the guard down a few seconds after it was worked.
  const home = own.home;
  if (home && own.guard && own.toggle) {
    if (t - home.at > 3) {
      home.bat = Math.max(0, home.bat - dt * 3);
      if (home.bat === 0) home.guard = Math.max(0, home.guard - dt * 2);
    }
    own.guard.rotation.x = RETURN.open * home.guard;
    own.toggle.rotation.x = lerp(RETURN.off, RETURN.on, home.bat);
  }

  // Lamps: the tell-tale blinks while a session waits on the owner; the EXT CAM key is lit a while
  // after it is pressed.
  if (own.lamps) {
    own.lamps.caution.color.set(drive.cloister && (t * 2.2) % 1 < 0.5 ? '#FF4A2A' : '#3A1612');
    own.lamps.cam.color.set(t - own.camAt < 4 ? '#BFF2DA' : '#3E4446');
  }

  // Light: the run through the wormhole washes the cockpit in bent starlight through its window.
  if (own.lights) {
    const sky = phase === 'jump' ? shine(p) : { amount: 0, color: LAMPS.transit };
    TINT.set(sky.color);
    for (const [i, { lamp: light, colour, power }] of own.lights.entries()) {
      light.color.copy(colour).lerp(TINT, sky.amount * (i === 1 ? 0.4 : 0.75));
      light.intensity = power * (1 + 0.8 * sky.amount);
    }
  }
}

// What is hung round the hull outside while boarding: nothing from the cockpit (boarding.js lights
// the hatch).
export function cockpit() {
  return {};
}
