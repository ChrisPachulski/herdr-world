// The Ranger's airlock and its cockpit: the room the hatch in the Ranger's top opens into (19), and
// forward of it, through the white round-cornered pressure door, the cockpit with its two black seats
// side by side facing the wide low window (36, 37). This file holds the controls the ship is flown
// from: the seats, the throttles, RETURN, the ring's spin and the outside camera's key.
//
// The airlock: a grey pressure leaf with a ribbed centre and compression latch, a narrow stack of
// guarded switches between blue handles, and twin pale window frames on either side of the passage
// forward (19). The round hatch in the inner wall belongs to the hub (dock.js).
//
// The cockpit: two rounded forward panes in stepped frames, separate cyan display racks, a narrow
// overhead spine and banks of green-white and amber instruments (36, 37). The two upholstered
// seats sit on exposed tracks with silver grab ladders and ribbed footrests. TARS's center mount
// has open guides, contact sockets and locking jaws.
//
// Everything is in the room's coordinates (plan.js). The many small parts are gathered into one heap
// for each material; those in the shared materials of kit.js are joined with the rest of the zone
// (endurance.js), and the lit panels are one heap on one painted atlas.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { wear, roundedBox } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, HELM, COPILOT, ROOMS, DOOR, OPENINGS, HATCH, toRoom } from './plan.js';
import {
  rounded, flat, bin, mesh, surfaces, gate, fill, lamp, quad, block, cube, rod, pipe, plate, wall, onWall, hatchHole,
  openingHole, strip, fullBag, hitBox, hash, unit, painted, COLOURS, LAMPS, FACE,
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
const DASH = { knee: [3.72, 0.43], top: [3.72, 0.64], brow: [4.34, 0.94], ledge: [CP.x[1], 0.94], halves: [[CP.z[0], 0.82], [1.62, CP.z[1]]] };
const FACE_UP = unit([DASH.brow[0] - DASH.top[0], DASH.brow[1] - DASH.top[1], 0]);
const FACE_N = cross(Z, FACE_UP);
const FACE_LONG = Math.hypot(DASH.brow[0] - DASH.top[0], DASH.brow[1] - DASH.top[1]);
const onFace = (z, v, lift = 0) => add([lerp(DASH.top[0], DASH.brow[0], v), lerp(DASH.top[1], DASH.brow[1], v), z], FACE_N, lift);

// The centre pedestal between the footwells: its narrow foot, its wider cap sloping up toward the
// window, and the column between the panes that rises from it.
const PED = { foot: [0.96, 1.44], cap: [0.82, 1.62], aft: 3.64, fore: 4.34, low: 0.6, top: [0.74, 0.84] };
const capY = (x) => lerp(PED.top[0], PED.top[1], clamp((x - PED.aft) / (PED.fore - PED.aft)));
const COLUMN = { z: [0.87, 1.53], x: [4.25, CP.x[1]], y: [PED.top[1], 1.82] };

// The panels over the window, leaning back from its head to the overhead, and the overhead itself.
const UPPER = { low: [CP.x[1], 1.74], high: [4.22, CP.ceiling] };
const OVER = { rail: 2.65, y: CP.ceiling };

// The side walls: upright to `knee`, then leaning in `lean` metres by the ceiling.
const SIDE = { knee: 1.5, lean: 0.2 };

// The controls, on the pedestal's cap and the pilot's console face (LAYOUT gives where along it).
const THROTTLE = { travel: 0.08, apart: 0.05 };
const LEVER = { off: -0.42, on: 0.48 };
const RETURN = { off: -0.5, on: 0.5, open: -1.9 };
const SPIN_X = LAYOUT.spinLever[0] - 0.11;  // behind the throttle handles, in the pilot's aiming lane
const KEY_V = 0.62;                        // how far up the pilot's console face the EXT CAM key sits

// The seats: the eye of each and its outboard side; the pan's top, the back's lean and height.
const SEATS = [{ eye: HELM.eye, out: -1 }, { eye: COPILOT.eye, out: 1 }];
const PAN = 0.5;
const LEAN = 0.14;  // radians back from upright
const BACK = 0.74;  // the back's height over the pan

// TARS's slot between the seats: the frame he locks into, kept inside its block.
const { at: [SX, SZ], half: [SL, SW] } = LAYOUT.slot;
const SLOT = { x: [SX - SL, SX + SL], z: [SZ - SW, SZ + SW] };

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
const SWITCH_ROWS = [0.13, 0.29, 0.61, 0.77];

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
      for (let r = 0; r < 3; r += 1) {
        bar(c, lx + lw * 0.14, ly + lh * (0.26 + r * 0.22), lw * (0.22 + 0.58 * hash(k + 3 + r)), Math.max(2, lh * 0.095), '#21372D');
      }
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
function hatchPanel(c, [x, y, w, h]) {
  bezel(c, x, y, w, h, '#444B4B');
  for (const v of SWITCH_ROWS) {
    bar(c, x + w * 0.08, y + h * (v - 0.059), w * 0.84, h * 0.118, '#2A3030');
    bar(c, x + w * 0.10, y + h * (v - 0.054), w * 0.80, 2, '#747D7D');
  }
  bezel(c, x + w * 0.1, y + h * 0.864, w * 0.8, h * 0.12, '#151A1C');
  for (const [words, v, size] of [['HATCH SWITCH', 0.903, 0.046], ['MANUAL OVERRIDE', 0.95, 0.026]]) {
    const font = fitFont(c, words, w * 0.67, Math.round(h * size), FACE, 700);
    text(c, words, x + w / 2, y + h * v, { font, color: '#BBC4C2', align: 'center', base: 'middle' });
  }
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
    hatchPanel(c, CELL.hatch);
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
// Its relief, the height in metres over one repeat: each panel stands off a scored seam with a soft
// shoulder, its field a step higher.
const platingRise = (x, y) => {
  const edge = Math.min(...[x, y].map((v) => 0.25 - Math.abs(((v * 2) % 1) - 0.5) / 2));
  return 0.0012 * smooth((edge - 0.003) / 0.01) + 0.0018 * smooth((edge - 0.033) / 0.014);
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

// What the rooms' own surfaces are made of, a photographed set for each: clean moulded enamel on the
// walls, the frames and the black bezels, soft hide on the seats, brushed metal on the racks and the
// fittings, woven cloth on the bags, rubber underfoot. Each keeps the colour it is given.
const CLEAN = { ship: 'endurance', ahead: 0, scale: 1.4, grime: 0.16, chips: 0, relief: 0.03, spread: 0.06, dirt: '#2C2D2C' };
const ENAMEL = { ...CLEAN, set: 'plastic', setScale: 0.6, setStrength: [1.4, 2.6, 2] };
const BRUSHED = { ...CLEAN, set: 'metal', setScale: 0.3, setStrength: [1.6, 2, 2], grime: 0.1 };
const WORN = {
  airlockWall: { ...ENAMEL, grime: 0.24, fill: 1.5 },
  cabinWall: { ...ENAMEL, grime: 0.24, fill: 2.4 },
  upholstery: { ...CLEAN, set: 'leather', setScale: 0.5, setStrength: [1, 3, 1.4], fill: 1.7 },
  tan: { ...ENAMEL, grime: 0.3 },
  frame: ENAMEL,
  relief: { ...BRUSHED, setScale: 0.4, setStrength: [1.1, 1.4, 1.4] },
  satin: BRUSHED,
  poly: { ...ENAMEL, setScale: 0.4 },
  shell: { ...ENAMEL, setStrength: [1, 0.7, 0.7], fill: 1.3 },
  mat: { ...CLEAN, set: 'rubber', setScale: 0.5, setStrength: [1.2, 2, 1], grime: 0.3 },
  dash: { ...ENAMEL, setStrength: [1.4, 2.6, 2.4], fill: 1.7 },
  bag: { ...CLEAN, set: 'canvas', setScale: 0.25, setStrength: [1, 2.4, 1] },
  handle: ENAMEL,
  knob: ENAMEL,
  guard: ENAMEL,
};

let made = null;
function looks() {
  if (made) return made;
  made = {
    panel: atlas(),
    airlockWall: painted(plating('#4C5558', '#282F32', '#596165'), [512, 512], { rough: 0.74, metal: 0.17, rise: platingRise, reliefSize: 512, metre: true }),
    cabinWall: painted(plating('#323A3D', '#1C2528', '#41494A'), [512, 512], { rough: 0.75, metal: 0.12, rise: platingRise, reliefSize: 512, metre: true }),
    upholstery: painted(upholstery, [256, 256], { rough: 0.5, metal: 0.06, rise: channelRise, metre: true }),
    tan: std('#9F9581', { rough: 0.62, metal: 0.12 }),
    frame: std('#464D4F', { rough: 0.62, metal: 0.14 }),
    relief: std('#666F73', { rough: 0.58, metal: 0.24 }),
    satin: std('#B5B9B7', { rough: 0.42, metal: 0.27 }),
    poly: std('#181F24', { rough: 0.64, metal: 0.13 }),
    shell: std('#344451', { rough: 0.53, metal: 0.16 }),
    mat: std('#1D2328', { rough: 0.8, metal: 0 }),
    dash: std(COLOURS.dark, { rough: 0.56, metal: 0.12 }),
    bag: std('#A34024', { rough: 0.85 }),
    handle: std('#2B5B78', { rough: 0.36, metal: 0.28 }),
    knob: std('#D9DCDE', { rough: 0.4, metal: 0.3 }),
    guard: std('#B8352A', { rough: 0.5, metal: 0.1 }),
    amber: basic('#FFC46C', { fog: false }),
    sideGlass: windowFinish('#404F56', '#1E2A2E'),
    roofGlass: windowFinish('#859095', '#4D5F64'),
  };
  for (const [name, how] of Object.entries(WORN)) wear(made[name], how);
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

// One instrument bank of varying-width modules and raised switch caps.
function field(b, c, right, up, w, h, seed, mix) {
  const n = cross(right, up);
  const cols = Math.max(1, Math.round(w / 0.16));
  const rows = Math.max(1, Math.round(h / 0.115));
  const [mw, mh] = [w / cols, h / rows];
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k < cols; k += 1) {
      const s = seed * 97 + r * 13 + k;
      const span = k + 1 < cols && hash(s + 0.5) > 0.78 ? 2 : 1;
      const centre = add(add(c, right, (k + span / 2) * mw), up, (r + 0.5) * mh);
      const [bw, bh] = [span * mw - 0.011, mh - 0.011];
      const kind = mix[Math.floor(hash(s + 3.3) * mix.length)];
      const pool = MODULES[kind];
      const cell = `m${pool[Math.floor(hash(s + 7.7) * pool.length)]}`;
      block(b.frame, add(centre, n, 0.010), [right, up, n], [bw / 2, bh / 2, 0.010], ['-w']);
      block(b.poly, add(centre, n, 0.024), [right, up, n], [bw * 0.46, bh * 0.45, 0.004], ['-w']);
      const front = add(centre, n, 0.028);
      face(b.panel, cell, front, right, up, bw * 0.9, bh * 0.88, 0.001);
      if (kind === 'switch' || kind === 'mixed') {
        for (const j of [-0.25, 0, 0.25]) {
          const p = add(add(front, right, bw * j), up, -bh * 0.18);
          rod(b.metal, add(p, n, 0.002), add(p, n, 0.013), 0.006, 5);
          block(b.metal, add(p, n, 0.014), [right, up, n], [0.004, 0.004, 0.002], ['-w']);
        }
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

// A span between two outlines of one count at depths of their own, facing `n` where it leans.
function ribbon(into, from, to, at, n, keep = () => true) {
  for (let i = 0; i < from.line.length; i += 1) {
    const j = (i + 1) % from.line.length;
    if (keep(i, j)) quad(into, [at(...from.line[i], from.d), at(...from.line[j], from.d), at(...to.line[j], to.d), at(...to.line[i], to.d)], n);
  }
}

// The pressure door's outline (kit.js, doorHole) with rounder corners, for its frames; the walls are cut
// a little wider, behind them.
const doorway = (a, y0, grow = 0) => rounded(a, y0 + DOOR.tall / 2 + grow / 2, DOOR.wide + 2 * grow, DOOR.tall + grow, DOOR.corner + grow, 8);

// A thick frame round an opening in a wall: its face `proud` off the wall between the opening's
// outline and the same grown (held under `cap`), its outer edge back to the wall, and the reveal
// through the opening from `proud` to `through` (negative: out past the wall). Spans lying on the
// floor are left out.
function frame(into, inner, outer, { at, inward }, { proud, through, middle, floor, cap = Infinity, turns = 2 }) {
  const held = outer.map(([a, y]) => [a, Math.min(cap, y)]);
  const off = (line) => (i, j) => !(line[i][1] <= floor + 1e-6 && line[j][1] <= floor + 1e-6);
  const free = (i, j) => off(held)(i, j) && held[i][1] < cap - 1e-6;
  // Both edges of the face are rolled, `r` back and in, in `turns` narrow spans.
  const r = Math.min(0.014, proud * 0.45, (proud - through) * 0.45);
  const across = (f) => inner.map(([a, y], i) => [lerp(a, held[i][0], f), lerp(y, held[i][1], f)]);
  const share = Math.min(0.3, r / Math.max(0.01, Math.hypot(held[0][0] - inner[0][0], held[0][1] - inner[0][1])));
  const face = proud - r;
  for (const outside of [false, true]) {
    const roll = Array.from({ length: turns + 1 }, (_, k) => {
      const t = (k * PI) / (2 * turns);
      const f = share * (1 - Math.cos(t));
      return { line: across(outside ? 1 - f : f), d: face + r * Math.sin(t) };
    });
    for (let k = 1; k <= turns; k += 1) ribbon(into, roll[k - 1], roll[k], at, inward, outside ? free : off(inner));
  }
  band(into, across(share), across(1 - share), (a, y) => at(a, y, proud), inward, off(inner));
  sweep(into, held, at, 0, face, middle, false, free);
  sweep(into, inner, at, through, face, middle, true, off(inner));
}

// A raised bezel around a rounded pane: a moulding that rolls up from the wall, a pale crown on it, a
// shallow step down to the pane, and a dark gasket in the reveal.
const MOULDING = [[0, 0.012], [0.16, 0.0245], [0.52, 0.0268], [0.6, 0.0225], [1, 0.016]];
function windowTrim(b, at, inward, a, y, w, h, r, width = 0.065, deep = 0.06) {
  const line = (f) => rounded(a, y, w + 2 * width * (1 - f), h + 2 * width * (1 - f), r + width * (1 - f), 6);
  const rings = MOULDING.map(([f, d]) => ({ line: line(f), d }));
  sweep(b.frame, rings[0].line, at, deep ? -0.003 : 0.001, rings[0].d, [a, y], false);
  for (let k = 1; k < rings.length; k += 1) ribbon(k === 2 ? b.satin : b.frame, rings[k - 1], rings[k], at, inward);
  const inner = rings.at(-1);
  sweep(b.poly, inner.line, at, -deep, inner.d, [a, y], true);
  return inner.line;
}

function glazing(zone, outline, at, inward, material, name) {
  const geometry = flat(outline, at, inward);
  if (material.map) {
    const [lo, hi] = [Math.min, Math.max].map((bound) => [0, 1].map((i) => bound(...outline.map((p) => p[i]))));
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) - lo[0]) / (hi[0] - lo[0]), (uv.getY(i) - lo[1]) / (hi[1] - lo[1]));
  }
  const pane = new THREE.Mesh(geometry, material);
  pane.name = name;
  zone.add(pane);
  return pane;
}

// A pane the light comes through: frosted from `top` to `bottom` with no edge in it, darker toward its
// frame, in smooth glass that the room's own lamps shine on.
function windowFinish(top, bottom) {
  const map = canvasTex(128, 128, (pen, w, h) => {
    const gradient = pen.createLinearGradient(0, 0, w * 0.15, h);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, w, h);
    const shade = pen.createRadialGradient(w / 2, h * 0.46, w * 0.25, w / 2, h / 2, w * 0.72);
    shade.addColorStop(0, 'rgba(8, 12, 15, 0)');
    shade.addColorStop(1, 'rgba(8, 12, 15, 0.55)');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  });
  const glass = std('#11171A', { rough: 0.16, metal: 0, flat: false });
  glass.map = glass.emissiveMap = map;
  glass.emissive = new THREE.Color('#FFFFFF');
  glass.emissiveIntensity = 0.95;
  return glass;
}

// A moulded case: straight sides, a rim rolled over in `turns` spans, and its face at c. `crown` is
// how far the middle of the face swells over its rim, for a cushion.
function casework(into, c, right, up, w, h, depth, corner = 0.02, steps = 2, { turns = Math.min(w, h) > 0.05 ? 2 : 1, crown = 0 } = {}) {
  const n = cross(right, up);
  const at = (u, v, d = 0) => add(add(add(c, right, u), up, v), n, d);
  const inset = Math.min(depth * 0.52, w * 0.13, h * 0.13);
  const out = Array.from({ length: 4 * (steps + 1) }, (_, i) => {
    const t = ((Math.floor(i / (steps + 1)) + (i % (steps + 1)) / steps) * PI) / 2;
    return add(right.map((v) => v * Math.cos(t)), up, Math.sin(t));
  });
  const ring = (k) => {
    const t = (k * PI) / (2 * turns);
    const e = inset * (1 - Math.cos(t));
    return {
      line: rounded(0, 0, w - 2 * e, h - 2 * e, Math.max(0.003, corner - e), steps), d: inset * (Math.sin(t) - 1),
      n: out.map((way) => add(way.map((v) => v * Math.cos(t)), n, Math.sin(t))),
    };
  };
  const rings = [{ ...ring(0), d: -depth }, ...Array.from({ length: turns + 1 }, (_, k) => ring(k))];
  for (let k = 1; k < rings.length; k += 1) {
    const [low, high] = [rings[k - 1], rings[k]];
    for (let i = 0; i < out.length; i += 1) {
      const j = (i + 1) % out.length;
      const lean = [0, 1, 2].map((d) => low.n[i][d] + low.n[j][d] + high.n[i][d] + high.n[j][d]);
      quad(into, [at(...low.line[i], low.d), at(...low.line[j], low.d), at(...high.line[j], high.d), at(...high.line[i], high.d)], lean, undefined, [low.n[i], low.n[j], high.n[j], high.n[i]]);
    }
  }
  const tip = ([u, v], way) => {
    into.position.push(...at(u, v, crown ? crown * (1 - way.s * way.s) : 0));
    into.normal.push(...(crown ? unit(add(add(n, right, (u * 8 * crown) / (w * w)), up, (v * 8 * crown) / (h * h))) : n));
    into.uv.push(0.5 + u / w, 0.5 + v / h);
  };
  const front = rings.at(-1).line;
  if (!crown) {
    for (let i = 1; i < front.length - 1; i += 1) for (const p of [front[0], front[i], front[i + 1]]) tip(p, {});
    return;
  }
  const scaled = (p, s) => p.map((v) => v * s);
  for (let i = 0; i < front.length; i += 1) {
    const [p, q] = [front[i], front[(i + 1) % front.length]];
    const [outer, mid, centre] = [{ s: 1 }, { s: 0.6 }, { s: 0 }];
    for (const [at2, way] of [[p, outer], [q, outer], [q, mid], [p, outer], [q, mid], [p, mid], [p, mid], [q, mid], [p, centre]]) tip(scaled(at2, way.s), way);
  }
}

// A soft pack strapped to a wall (kit.js, fullBag), as the crew quarters hang theirs but with
// straps that turn finer, for they are seen closer: a moulded buckle on each strap with its dark slot,
// and a pull tab. Returns the placing of the label sewn on it.
function pack(b, c, size, facing) {
  const [w, h] = size;
  const on = fullBag(b.bag, b.strap, c, size, facing, { round: 20, domes: [1, 0.96, 0.84, 0.52], lift: 0.008 });
  for (const x of [-0.28 * w, 0.28 * w]) {
    const place = on(x, -h * 0.21);
    sewn(b.satin, place, 0.06, 0.044, 0.013, 0.012, 0.01);
    const slot = rounded(0, 0, 0.036, 0.016, 0.005, 1).map(([p, q]) => place(p, q, 0.0134));
    for (let i = 1; i < slot.length - 2; i += 2) quad(b.dark, [slot[0], slot[i], slot[i + 1], slot[i + 2]], facing);
  }
  sewn(b.strap, on(0, h * 0.3), 0.062, 0.024, 0.009, 0.012, 0.008);
  return on(0, h * 0.12);
}

// A small moulded plate, w by h, sewn on where `place` puts it, its face `proud` of the cloth.
function sewn(into, place, w, h, proud, depth, corner) {
  const c = place(0, 0, proud);
  casework(into, c, sub(place(1, 0, proud), c), sub(place(0, 1, proud), c), w, h, depth, corner, 2, { turns: 1 });
}

// A small eased box about `c`, square to its parent, for what the hand works.
function knob(into, w, h, d, r, [x, y, z]) {
  const { position, normal } = roundedBox(w, h, d, r).attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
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

// How the cushions are moulded: the seat, the back and the headrest, and the narrower pads on them.
const SOFT = { turns: 4, crown: 0.012 };
const PAD = { turns: 2, crown: 0.008 };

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
  // Exposed floor tracks, triangular brackets and the pan's pressed shell.
  for (const dy of [-0.23, 0.23]) {
    const z = zc + dy;
    cube(b.poly, 0.75, 0.055, 0.077, ex - 0.055, 0.0275, z);
    for (const dz of [-0.024, 0.024]) cube(b.tracks, 0.74, 0.016, 0.013, ex - 0.055, 0.060, z + dz);
    for (const dx of [-0.28, 0.19]) {
      cube(b.tracks, 0.10, 0.018, 0.083, ex + dx, 0.046, z);
      rod(b.bolt, [ex + dx, 0.055, z], [ex + dx, 0.062, z], 0.013, 8);
    }
    rod(b.tracks, [ex - 0.31, 0.063, z], [ex + 0.17, 0.35, z], 0.023, 5);
    rod(b.tracks, [ex - 0.24, 0.34, z], [ex + 0.20, 0.065, z], 0.021, 5);
  }
  casework(b.shell, [ex + 0.04, PAN - 0.10, zc], Z, X, 0.58, 0.60, 0.07, 0.07);
  casework(b.seat, [ex + 0.055, PAN, zc], Z, X, 0.55, 0.57, 0.092, 0.09, 4, SOFT);
  for (const s of [-1, 1]) {
    casework(b.seat, [ex + 0.036, PAN + 0.021, zc + s * 0.226], Z, X, 0.10, 0.51, 0.065, 0.04, 4, PAD);
  }
  // Rolled shoulders, contrast piping and the fabric pouch on the back.
  const reverse = Z.map((d) => -d);
  casework(b.shell, at(-0.13, BACK * 0.48), Z, up, 0.58, BACK + 0.06, 0.105, 0.09);
  casework(b.seat, at(0.025, BACK * 0.52), reverse, up, 0.53, BACK, 0.15, 0.09, 4, SOFT);
  casework(b.seat, at(-0.16, BACK * 0.26), Z, up, 0.43, 0.24, 0.04, 0.05, 4, PAD);
  for (const s of [-1, 1]) {
    casework(b.seat, at(0.06, BACK * 0.47, s * 0.224), reverse, up, 0.104, 0.64, 0.066, 0.047, 4, PAD);
    rod(b.tracks, at(-0.05, BACK - 0.03, s * 0.091), at(-0.05, BACK + 0.092, s * 0.091), 0.011, 8);
    rod(b.tracks, at(-0.133, 0.07, s * 0.258), at(-0.133, 0.53, s * 0.258), 0.008, 5);
  }
  rod(b.shell, at(-0.16, BACK * 0.42, -0.19), at(-0.16, BACK * 0.42, 0.19), 0.012, 6);
  rod(b.shell, at(0.004, BACK * 0.55, -0.23), at(0.004, BACK * 0.55, 0.23), 0.004, 6);
  casework(b.shell, at(-0.103, BACK + 0.127), Z, up, 0.36, 0.24, 0.075, 0.059, 3);
  casework(b.seat, at(0.006, BACK + 0.131), reverse, up, 0.35, 0.23, 0.105, 0.063, 4, SOFT);

  // An inclined silver grab ladder fastened to the outboard track.
  const zl = zc + out * 0.274;
  const low = [ex + 0.17, 0.16];
  const high = [ex - 0.20, 0.89];
  const rungHalf = 0.071;
  for (const dz of [-rungHalf, rungHalf]) {
    rod(b.tracks, [low[0], low[1], zl + dz], [high[0], high[1], zl + dz], 0.015, 8);
    rod(b.rail, [low[0], low[1], zl + dz], [low[0] - 0.12, 0.065, zl + dz], 0.011, 6);
  }
  pipe(b.tracks, [[high[0], high[1], zl - rungHalf], [high[0] - 0.02, high[1] + 0.043, zl - 0.052],
    [high[0] - 0.02, high[1] + 0.043, zl + 0.052], [high[0], high[1], zl + rungHalf]], 0.015, 8);
  for (let i = 1; i < 8; i += 1) {
    const k = i / 8;
    const [rx, ry] = [lerp(low[0], high[0], k), lerp(low[1], high[1], k)];
    rod(b.tracks, [rx, ry, zl - rungHalf], [rx, ry, zl + rungHalf], 0.011, 6);
  }
  // The footrest: a ribbed plate sloping up toward the console in the footwell.
  const f0 = [3.82, 0.1];
  const f1 = [4.22, 0.32];
  const fu = unit([f1[0] - f0[0], f1[1] - f0[1], 0]);
  casework(b.shell, [(f0[0] + f1[0]) / 2, (f0[1] + f1[1]) / 2, zc], Z, fu, 0.48, Math.hypot(f1[0] - f0[0], f1[1] - f0[1]), 0.042, 0.03);
  for (const dz of [-0.21, 0.21]) rod(b.tracks, [...f0, zc + dz], [...f1, zc + dz], 0.011, 8);
  for (let i = 1; i < 7; i += 1) {
    const k = i / 7;
    const p = [lerp(f0[0], f1[0], k), lerp(f0[1], f1[1], k) + 0.016, zc];
    rod(b.tracks, add(p, Z, -0.2), add(p, Z, 0.2), 0.008, 6);
  }
  for (const s of [-1, 1]) cube(b.dark, 0.04, 0.2, 0.04, f0[0] + 0.05, 0.1, zc + s * 0.18);
}

// TARS's mount (37): a four-contact socket, open guide rails, and a locking plate with jointed jaws.
function slot(b) {
  const [x0, x1] = SLOT.x;
  const [z0, z1] = SLOT.z;
  const guides = b.slotGuides;
  casework(b.poly, [SX, 0.098, SZ], Z, X, 2 * SW, 2 * SL, 0.087, 0.048);
  face(b.panel, 'socket', [SX + 0.01, 0.099, SZ], Z, [-1, 0, 0], 0.40, 0.43);
  for (const z of [z0 + 0.035, z1 - 0.035]) {
    const side = z < SZ ? 1 : -1;
    cube(b.shell, 0.54, 0.07, 0.045, SX, 0.115, z);
    for (const dx of [-0.145, 0.145]) rod(guides, [SX + dx, 0.15, z], [SX + dx, 0.16, z], 0.012, 6);
    pipe(guides, [[x0 + 0.035, 0.14, z], [x0 + 0.065, 0.25, z], [x1 - 0.16, 0.49, z], [x1 - 0.066, 0.55, z]], 0.02, 8);
    rod(guides, [x0 + 0.075, 0.16, z], [x1 - 0.128, 0.41, z], 0.009, 6);
    for (const y of [0.26, 0.47]) {
      cube(b.frame, 0.091, 0.061, 0.043, x1 - 0.088, y, z + side * 0.026);
      rod(guides, [x1 - 0.114, y, z], [x1 - 0.114, y, z + side * 0.046], 0.016, 8);
      cube(guides, 0.04, 0.024, 0.036, x1 - 0.157, y, z + side * 0.047);
    }
    for (const d of [-0.014, 0, 0.014]) pipe(b.shell, [[x1 - 0.02, 0.11, z + d], [x1 - 0.096, 0.118, z + d],
      [x1 - 0.137, 0.19, z + d], [x1 - 0.137, 0.26, z + d]], 0.006, 6);
  }
  casework(b.shell, [x1 - 0.098, 0.32, SZ], Z, Y, 0.48, 0.51, 0.09, 0.04);
  face(b.panel, 'm17', [x1 - 0.1, 0.44, SZ], Z, Y, 0.25, 0.095);
  for (let i = 0; i < 4; i += 1) {
    const z = SZ + (i - 1.5) * 0.093;
    cube(b.poly, 0.048, 0.067, 0.061, x1 - 0.14, 0.21, z);
    rod(guides, [x1 - 0.162, 0.21, z], [x1 - 0.181, 0.21, z], 0.011, 8);
  }
}

///////////////
// The airlock (19, 29)
///////////////

// The inboard pressure face sits within the boarding reveal when the outer leaf is shut.
function pressureLeaf(zone, look, y0) {
  const innerFace = toRoom(HATCH.hinge)[2] + 0.012;
  const leaf = part(zone, 'endurance-airlock-hatch-inner', [0, 0, innerFace]);
  const outline = hatchHole(0, y0);
  glazing(leaf, outline, (x, y) => [x, y, 0], Z, look.relief, 'endurance-airlock-pressure-skin');
  const b = { rim: bin(), steel: bin(), gasket: bin(), latch: bin() };
  const inset = outline.map(([x, y]) => [x * 0.89, y0 + 0.04 + (y - y0) * 0.95]);
  band(b.rim, inset, outline, (x, y) => [x, y, 0.013], Z);
  const cy = y0 + 1.18;
  const ring = (r) => Array.from({ length: 24 }, (_, i) => [r * Math.cos((i * TAU) / 24), cy + r * Math.sin((i * TAU) / 24)]);
  const at = (x, y, z) => [x, y, z];
  sweep(b.rim, ring(0.37), at, 0.002, 0.024, [0, cy], false);
  glazing(leaf, ring(0.37), (x, y) => [x, y, 0.024], Z, look.frame, 'endurance-airlock-pressure-disc');
  band(b.steel, ring(0.323), ring(0.352), (x, y) => [x, y, 0.035], Z);
  sweep(b.steel, ring(0.352), at, 0.021, 0.035, [0, cy], false);
  sweep(b.gasket, ring(0.323), at, 0.023, 0.036, [0, cy], true);
  for (let i = 0; i < 12; i += 1) {
    const a = (i * TAU) / 12;
    const u = [Math.cos(a), Math.sin(a), 0];
    const v = cross(Z, u);
    const c = [0, cy, 0.034];
    block(b.steel, add(c, u, 0.196), [u, v, Z], [0.113, 0.011, 0.012], ['-w']);
    block(b.latch, add(c, u, 0.344), [u, v, Z], [0.016, 0.019, 0.014], ['-w']);
  }
  sweep(b.steel, ring(0.087), at, 0.024, 0.053, [0, cy], false);
  band(b.steel, ring(0.057), ring(0.087), (x, y) => [x, y, 0.053], Z);
  glazing(leaf, ring(0.057), (x, y) => [x, y, 0.047], Z, look.sideGlass, 'endurance-airlock-pressure-port');
  const lx = -0.28;
  const ly = cy - 0.44;
  cube(b.gasket, 0.20, 0.14, 0.032, lx, ly, 0.018);
  cube(b.latch, 0.19, 0.032, 0.026, lx, ly - 0.049, 0.046);
  cube(b.latch, 0.19, 0.032, 0.026, lx, ly + 0.049, 0.046);
  for (const x of [lx - 0.08, lx + 0.08]) cube(b.latch, 0.025, 0.1, 0.026, x, ly, 0.046);
  pipe(b.latch, [[lx - 0.063, ly, 0.04], [lx - 0.063, ly, 0.084], [lx + 0.064, ly, 0.084], [lx + 0.064, ly, 0.04]], 0.010, 8);
  rod(b.latch, [lx + 0.075, ly + 0.054, 0.047], [lx + 0.24, ly + 0.165, 0.047], 0.007, 6);
  const inks = { rim: look.frame, steel: look.relief, gasket: look.poly, latch: look.satin };
  for (const [name, into] of Object.entries(b)) mesh(leaf, into, inks[name], `endurance-airlock-${name}`);
  return leaf;
}

function hatchSwitch(zone, b, look) {
  const [px, py, pz] = LAYOUT.hatchPanel;
  const [w, h] = [0.175, 0.407];
  const faceZ = pz + 0.045;
  cube(b.dark, w + 0.048, 0.69, pz + 0.012, px, py + 0.1, (pz + 0.012) / 2);
  cube(b.relief, w + 0.014, h + 0.012, 0.037, px, py, faceZ - 0.0185);
  face(b.panel, 'hatch', [px, py, faceZ], X, Y, w, h);
  const guards = bin();
  for (const [row, v] of SWITCH_ROWS.entries()) {
    const y = py + h * (0.5 - v);
    for (let i = 0; i < 4; i += 1) {
      const x = px + (i - 1.5) * 0.033;
      cube(b.dark, 0.018, 0.03, 0.012, x, y, faceZ + 0.007);
      rod(b.satin, [x + 0.001, y, faceZ + 0.012], [x + 0.001, y + (row + i === 4 ? -0.01 : 0.01), faceZ + 0.023], 0.0033, 4);
      const a = x - 0.011;
      pipe(guards, [[a, y - 0.015, faceZ], [a, y - 0.014, faceZ + 0.023], [a, y - 0.008, faceZ + 0.028],
        [a, y + 0.012, faceZ + 0.027], [a, y + 0.016, faceZ]], 0.0031, 4);
    }
    for (const dx of [-0.074, 0.074]) rod(b.satin, [px + dx, y, faceZ], [px + dx, y, faceZ + 0.005], 0.0034, 4);
  }
  mesh(zone, guards, look.satin, 'endurance-airlock-toggle-guards');
  for (const ax of [px - 0.122, px + 0.122]) {
    const gripZ = faceZ + 0.047;
    rod(b.handle, [ax, py - 0.225, gripZ], [ax, py - 0.01, gripZ], 0.012, 10);
    for (const ay of [py - 0.225, py - 0.01]) {
      rod(b.satin, [ax, ay, gripZ - 0.016], [ax, ay, gripZ + 0.012], 0.016, 10);
      rod(b.rail, [ax, ay, pz - 0.015], [ax, ay, gripZ - 0.013], 0.008, 8);
    }
  }
  const iy = py + h * 0.05;
  cube(b.dark, 0.05, 0.057, 0.018, px, iy, faceZ + 0.01);
  cube(b.satin, 0.036, 0.044, 0.012, px, iy, faceZ + 0.017);
  const hatchLamp = basic('#FF9A3C', { fog: false });
  const lens = bin();
  for (const dy of [-0.009, 0.009]) cube(lens, 0.025, 0.013, 0.007, px, iy + dy, faceZ + 0.024);
  mesh(zone, lens, hatchLamp, 'endurance-airlock-hatch-lamp');
  hitBox(zone, 'hatchPanel', w + 0.16, h + 0.08, 0.18, px, py, pz);
  return hatchLamp;
}

function buildAirlock(zone, s, look) {
  const b = { floor: bin(), walls: bin(), rim: bin(), bolt: bin(), dark: bin(), frame: bin(), rail: bin(), strap: bin(),
    panel: bin(), bag: bin(), handle: bin(), lamp: bin(), relief: bin(), satin: bin(), poly: bin() };
  const { x, z, floor: y0, ceiling: y1 } = AL;

  // The shell: deck plate, the plated walls with their openings, the ceiling.
  plate(b.floor, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y0);
  plate(b.walls, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y1, -1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === 'airlock' && o.wall === side).map((o) => openingHole(o, o.shape === 'door' ? 0.02 : 0));
    const alongX = side[1] === 'z';
    const [from, to] = alongX ? x : z;
    const at = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[side];
    wall(b.walls, { across: alongX ? 'z' : 'x', at, from, to, low: y0, high: y1, facing: side[0] === '-' ? 1 : -1, holes });
  }
  // A dark kick strip along the foot of the outboard wall, and the frames between its panels.
  cube(b.dark, 0.02, 0.12, z[1] - z[0], x[0] + 0.01, y0 + 0.06, (z[0] + z[1]) / 2);
  for (const zr of [0.32, 1.05, 1.95]) {
    casework(b.dark, [x[0] + 0.037, (y0 + y1) / 2, zr], [0, 0, -1], Y, 0.063, y1 - y0, 0.037, 0.014, 2);
    cube(b.relief, 0.006, y1 - y0 - 0.12, 0.011, x[0] + 0.04, (y0 + y1) / 2, zr + 0.019);
  }
  // Two dark beams across the ceiling, and a sill strip at the pressure door.
  for (const zr of [0.55, 1.85]) cube(b.dark, x[1] - x[0], 0.06, 0.09, (x[0] + x[1]) / 2, y1 - 0.03, zr);
  cube(b.dark, 0.5, 0.014, 0.95, x[1] - 0.25, y0 + 0.007, 1.2);

  // The wall's raised panels (19): lighter plates standing off the plating, a fastener in each
  // corner, left clear of every opening and of the switch panel.
  const windows = [0.31, 2.09].flatMap((a) => [[y0 + 1.5, 0.46, 'lit'], [y0 + 0.73, 0.38, 'dim']].map(([yc, h, shade]) => ({ a, yc, h, shade })));
  const cuts = [
    ...OPENINGS.filter((o) => o.room === 'airlock').map((o) => ({ side: o.wall, pts: openingHole(o, 0.1) })),
    ...windows.map(({ a, yc, h }) => ({ side: '+x', pts: rounded(a, yc, 0.5, h + 0.1, 0.15) })),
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
        casework(b.relief, wallAt.at(a, v, PLATE.proud), right, Y, 2 * PLATE.w, 2 * PLATE.h, PLATE.proud, 0.03, 2, { turns: 1 });
        for (const [sa, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const q = wallAt.at(a + sa * (PLATE.w - 0.035), v + sv * (PLATE.h - 0.035), PLATE.proud + 0.004);
          cube(b.bolt, alongZ ? 0.008 : 0.02, 0.02, alongZ ? 0.02 : 0.008, ...q);
        }
      }
    }
  }

  // Rounded windows either side of the pressure door (19): thick white frames, the upper pair lit
  // with the cockpit's light behind, the lower pair dim.
  const glass = {
    lit: windowFinish('#D9DEE0', '#657787'),
    dim: windowFinish('#273336', '#151D21'),
  };
  const forward = onWall('airlock', '+x');
  for (const { a, yc, h, shade } of windows) {
    const inner = windowTrim(b, forward.at, forward.inward, a, yc, 0.39, h, 0.084, 0.038, 0);
    glazing(zone, inner, (u, v) => forward.at(u, v, 0.003), forward.inward, glass[shade], `endurance-airlock-pane-${shade}`);
  }

  const aft = onWall('airlock', '-z');
  frame(b.rim, hatchHole(0, y0), hatchHole(0, y0, 0.08), aft, { proud: 0.033, through: -0.12, middle: [0, y0 + 1.1], floor: y0, cap: y1 - 0.004 });
  for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) {
    const y = y0 + 0.22 + i * 0.31;
    cube(b.relief, 0.025, 0.042, 0.013, side * 0.55, y, 0.044);
    rod(b.satin, [side * 0.55, y, 0.05], [side * 0.55, y, 0.053], 0.006, 4);
  }
  const inner = pressureLeaf(zone, look, y0);
  const hatchLamp = hatchSwitch(zone, b, look);

  // The emergency bags (29): orange-red soft packs strapped to the outboard wall, a white label on
  // each, the lower ones smaller; and a cargo strap with its buckle run across the panels by them.
  for (const [bz, by, bw, bh] of [[0.95, 1.18, 0.4, 0.44], [1.6, 0.6, 0.34, 0.36], [0.42, 0.5, 0.3, 0.32]]) {
    const label = pack(b, [x[0] + 0.08, by, bz], [bw, bh, 0.15], X);
    sewn(b.frame, label, bw * 0.4, bw * 0.115, 0.004, 0.009, 0.01);
    const print = label(0, 0, 0.004);
    face(b.panel, 'emergency', print, sub(label(1, 0, 0.004), print), sub(label(0, 1, 0.004), print), bw * 0.36, bw * 0.09, 0.001);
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
  const centre = [door.middle, y0 + DOOR.tall / 2];
  frame(b.frame, doorway(door.middle, y0), doorway(door.middle, y0, 0.1), forward, { proud: 0.048, through: 0, middle: centre, floor: y0 });
  frame(b.satin, doorway(door.middle, y0, 0.038), doorway(door.middle, y0, 0.078), forward, { proud: 0.053, through: 0.046, turns: 1, middle: centre, floor: y0 });

  // The lamp in the ceiling: a rectangular face in a white frame.
  const [lx, ly, lz] = LAYOUT.airlockLamps[0];
  cube(b.relief, 0.64, 0.04, 0.21, lx, y1 - 0.02, lz, ['+v']);
  for (const dz of [-0.047, 0.047]) strip(b.lamp, [lx - 0.27, y1 - 0.042, lz + dz], [lx + 0.27, y1 - 0.042, lz + dz], 0.045);
  lamp(zone, [lx, ly, lz + 0.18], '#E3E9DE', { power: 1.15, reach: 6 });

  const materials = {
    floor: s.floor, walls: look.airlockWall, rim: s.rim, bolt: s.bolt, dark: s.dark, frame: s.frame, rail: s.rail, strap: s.strap,
    panel: look.panel, bag: look.bag, handle: look.handle, lamp: s.cool, relief: look.relief, satin: look.satin, poly: look.poly,
  };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `endurance-airlock-${name}`);
  return { hatchLamp, hatchInner: inner };
}

///////////////
// The cockpit (36, 37)
///////////////

function deckFittings(b) {
  for (const { eye: [ex, , zc] } of SEATS) {
    for (const x of [ex - 0.76, ex + 0.70]) {
      casework(b.tan, [x, 0.016, zc], Z, X, 0.55, 0.49, 0.015, 0.095, 3, { turns: 1 });
      casework(b.mat, [x, 0.018, zc], Z, X, 0.49, 0.43, 0.014, 0.079, 3, { turns: 1 });
      for (let i = 0; i < 8; i += 1) cube(b.frame, 0.31, 0.003, 0.006, x, 0.02, zc + (i - 3.5) * 0.054);
    }
  }
  for (const z of [1.2 - 0.24, 1.2 + 0.24]) cube(b.frame, 0.97, 0.006, 0.02, 2.40, 0.007, z);
}

function consoleCluster(b, c, right, up, w, h, seed, mix = MIX.console) {
  const n = cross(right, up);
  casework(b.racks, c, right, up, w, h, 0.05, 0.028);
  field(b, add(add(add(c, right, -w / 2 + 0.035), up, -h / 2 + 0.034), n, 0.002), right, up, w - 0.07, h - 0.068, seed, mix);
}

function annunciators(b, centre, w, h) {
  const at = (u, v, d) => add(add(add(centre, Z, (u - 0.5) * w), FACE_UP, (0.5 - v) * h), FACE_N, d);
  for (const [x, y, aw, ah, cols, rows, seed] of [[0.16, 0.06, 0.5, 0.28, 3, 3, 81], [0.16, 0.38, 0.62, 0.24, 4, 2, 82], [0.16, 0.66, 0.44, 0.18, 3, 2, 83]]) {
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
      const u = x + ((c + 0.5) * aw) / cols;
      const v = y + ((r + 0.5) * ah) / rows;
      const k = hash(seed * 29 + r * 7 + c);
      rod(b.metal, at(u, v, 0.001), at(u, v, 0.008), 0.011, 6);
      const caps = k < 0.18 ? b.poly : k < 0.72 ? b.amber : b.lamp;
      casework(caps, at(u, v, 0.010), Z, FACE_UP, 0.015, 0.014, 0.005, 0.004, 1);
    }
  }
}

function sideInstrument(b, side, wallZ) {
  const n = unit([-0.91, 0, side * 0.415]);
  const right = cross(Y, n);
  const c = [4.035, 1.37, wallZ + side * 0.34];
  casework(b.racks, c, right, Y, 0.58, 0.32, 0.14, 0.039, 4);
  const at = (u, v, d = 0) => add(add(add(c, right, u), Y, v), n, d);
  const screen = at(side * 0.035, 0, 0.019);
  casework(b.poly, at(side * 0.035, 0, 0.015), right, Y, 0.408, 0.247, 0.022, 0.025);
  casework(b.frame, at(-side * 0.194, 0, 0.009), right, Y, 0.081, 0.218, 0.027, 0.015);
  for (let i = 0; i < 5; i += 1) {
    const v = (i - 2) * 0.036;
    block(b.metal, at(-side * 0.194, v, 0.022), [right, Y, n], [0.019, 0.008, 0.007]);
  }
  for (const u of [-0.207, 0.197]) {
    block(b.metal, at(u, 0.149, -0.052), [right, Y, n], [0.018, 0.02, 0.07]);
    rod(b.metal, at(u, 0.166, -0.079), at(u, 0.166, -0.009), 0.009, 6);
  }
  const low = at(0, -0.237, side > 0 ? -0.07 : -0.082);
  casework(b.racks, low, right, Y, 0.43, 0.15, 0.09, 0.017);
  face(b.panel, 'm33', low, right, Y, 0.35, 0.117);
  const inner = at(side * 0.322, -0.095, -0.023);
  casework(b.racks, inner, right, Y, 0.109, 0.28, 0.041, 0.016);
  face(b.panel, side > 0 ? 'm33' : 'm47', inner, right, Y, 0.085, 0.236);
  for (const u of [-0.11, 0.10]) {
    const p = at(u, -0.27, -0.065);
    rod(b.metal, p, add(p, n, 0.018), 0.013, 8);
  }
  if (side < 0) face(b.panel, 'mfd', screen, right, Y, 0.363, 0.208, 0);
  return { screen, right };
}

function sideLining(b, zone, look, zw, side, y1) {
  const up = unit([0, y1 - SIDE.knee, side * SIDE.lean]);
  const right = side > 0 ? X : [-1, 0, 0];
  const n = cross(right, up);
  const surface = (x, v, d = 0) => add(add([x, SIDE.knee, zw], up, v), n, d);
  const glass = look.sideGlass;
  for (const [x, v, w, h] of [[2.72, 0.44, 0.65, 0.37], [3.68, 0.44, 0.70, 0.39]]) {
    const outline = windowTrim(b, surface, n, x, v, w, h, 0.097, 0.043);
    glazing(zone, outline, (u, v) => surface(u, v, 0.004), n, glass, 'endurance-ranger-quarter-pane');
  }
  const lowerAt = (x, y, d = 0) => [x, y, zw + side * d];
  const lower = windowTrim(b, lowerAt, [0, 0, side], 3.71, 1.20, 0.59, 0.29, 0.066, 0.04);
  glazing(zone, lower, (x, y) => lowerAt(x, y, 0.003), [0, 0, side], glass, 'endurance-ranger-lower-pane');
  const start = side > 0 ? 1.78 : 2.53;
  consoleCluster(b, surface(start, 0.51, 0.009), right, up, 0.63, 0.32, side > 0 ? 8 : 9, MIX.upper);
  consoleCluster(b, [2.81, 1.00, zw], right, Y, 0.69, 0.35, side > 0 ? 10 : 11, MIX.side);
  const railZ = zw + side * 0.057;
  pipe(b.rail, [[1.45, 0.62, zw], [1.48, 0.62, railZ], [2.49, 0.62, railZ], [2.54, 0.62, zw]], 0.013, 8);
  casework(b.frame, [3.55, 0.52, zw + side * 0.007], right, Y, 0.81, 0.18, 0.035, 0.034);
  const mounts = [3.23, 3.87].map((x) => [x, 0.52, railZ]);
  for (const pt of mounts) rod(b.metal, [pt[0], pt[1], zw], pt, 0.017, 8);
  rod(b.shell, ...mounts, 0.021, 8);
}

function overhead(b, zone, look) {
  const { low: lo, high: hi } = UPPER;
  const up = unit([hi[0] - lo[0], hi[1] - lo[1], 0]);
  const n = cross(Z, up);
  const at = (z, v, lift = 0) => add(add([lo[0], lo[1], z], up, v), n, lift);
  const [zl, zr] = CP.z;
  quad(b.walls, [at(zl, 0), at(zr, 0), at(zr, 0.628), at(zl, 0.628)], n);
  for (const [z, seed, w] of [[0.21, 6, 0.85], [1.20, 16, 0.68], [2.14, 26, 0.86]]) {
    consoleCluster(b, at(z, 0.34, 0.006), Z, up, w, 0.35, seed, MIX.upper);
    for (const dz of [-w * 0.43, w * 0.43]) {
      rod(b.frame, at(z + dz, 0.113, 0.013), at(z + dz, 0.55, 0.014), 0.013, 5);
    }
  }
  // Broad pale glazing strips and housings frame a narrow overhead instrument spine.
  const { y } = OVER;
  const along = [-1, 0, 0];
  const roof = (z, x, d = 0) => [x, y - d, z];
  casework(b.racks, [3.46, y - 0.075, 1.2], Z, along, 0.65, 1.46, 0.08, 0.04);
  for (const [x, seed] of [[2.94, 55], [3.18, 56], [3.64, 57], [3.90, 58]]) {
    consoleCluster(b, [x, y - 0.079, 1.2], Z, along, 0.55, 0.20, seed, MIX.over);
  }
  for (const z of [0.35, 2.05]) {
    const pane = windowTrim(b, roof, [0, -1, 0], z, 3.53, 0.76, 0.88, 0.10, 0.050);
    glazing(zone, pane, (u, v) => roof(u, v, 0.005), [0, -1, 0], look.roofGlass, 'endurance-ranger-roof-pane');
    for (const x of [2.94, 4.07]) {
      casework(b.frame, [x, y - 0.026, z], Z, along, 0.69, 0.12, 0.035, 0.03);
      strip(b.lamp, [x, y - 0.028, z - 0.29], [x, y - 0.028, z + 0.29], 0.035);
      for (const dz of [-0.30, 0.30]) cube(b.satin, 0.105, 0.027, 0.024, x, y - 0.03, z + dz);
    }
  }
  casework(b.frame, [OVER.rail, y - 0.047, 1.2], Z, along, 2.70, 0.11, 0.045, 0.03);
  for (const z of [0.33, 1.2, 2.07]) {
    strip(b.lamp, [OVER.rail, y - 0.051, z - 0.31], [OVER.rail, y - 0.051, z + 0.31], 0.032);
  }
}

function buildCockpit(zone, s, look) {
  const b = { floor: bin(), walls: bin(), dark: bin(), seat: bin(), rail: bin(), bolt: bin(), frame: bin(), panel: bin(),
    lamp: bin(), bag: bin(), strap: bin(), satin: bin(), poly: bin(), shell: bin(), tan: bin(), racks: bin(), mat: bin(), dash: bin(),
    tracks: bin(), slotGuides: bin(), metal: bin(), amber: bin() };
  const { x, z, floor: y0, ceiling: y1 } = CP;
  const mx = (x[0] + x[1]) / 2;

  // The shell: deck plate, ceiling, the aft wall with the pressure door, the forward wall with the
  // panes, and the side walls upright to their knee and leaning in over it.
  plate(b.floor, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y0);
  deckFittings(b);
  plate(b.walls, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y1, -1);
  const door = OPENINGS.find((o) => o.room === 'cockpit' && o.shape === 'door');
  wall(b.walls, { across: 'x', at: x[0], from: z[0], to: z[1], low: y0, high: y1, facing: 1, holes: [openingHole(door, 0.02)] });
  const cuts = PANES.map(({ a, y, w, h }) => rounded(a, y, w, h, W.corner));
  wall(b.walls, { across: 'x', at: x[1], from: z[0], to: z[1], low: y0, high: y1, facing: -1, holes: cuts });
  for (const [zw, sgn] of [[z[0], 1], [z[1], -1]]) {
    wall(b.walls, { across: 'z', at: zw, from: x[0], to: x[1], low: y0, high: SIDE.knee, facing: sgn });
    const lean = [[x[0], SIDE.knee, zw], [x[1], SIDE.knee, zw], [x[1], y1, zw + sgn * SIDE.lean], [x[0], y1, zw + sgn * SIDE.lean]];
    quad(b.walls, lean, [0, -SIDE.lean, sgn * (y1 - SIDE.knee)]);
    cube(b.dark, x[1] - x[0], 0.1, 0.02, mx, y0 + 0.05, zw + sgn * 0.01);
  }

  // The pressure door's white frame on the cockpit's side.
  frame(b.frame, doorway(door.middle, y0), doorway(door.middle, y0, 0.1), onWall('cockpit', '-x'), { proud: 0.05, through: 0, middle: [door.middle, y0 + DOOR.tall / 2], floor: y0 });

  // The window: two rounded panes in thick dark frames, real openings onto outside (37).
  const { at, inward } = onWall('cockpit', '+x');
  const panes = PANES.map(({ a, y, w, h }, i) => {
    const outline = windowTrim(b, at, inward, a, y, w, h, W.corner, 0.080);
    const pane = glazing(zone, outline, (u, v) => at(u, v, -0.06), inward,
      basic('#CFE3F0', { opacity: 0.12, fog: false }), `endurance-command-pane${i + 1}`);
    pane.userData.outside = 'window';
    return pane;
  });

  // ---- The console wall under the window ----
  // Each half: the knee panel, the face sloping up to the ledge under the sill, the ledge, the
  // footwell's roof, and an end cap where it meets the pedestal.
  const { knee, top, brow, ledge } = DASH;
  const keyAt = onFace(LAYOUT.extcam[2], KEY_V);
  // The corner at q on the way from p to r, turned in four spans from `cut` metres before it to after.
  const turned = (p, q, r, cut) => {
    const [from, to] = [p, r].map((end) => {
      const k = cut / Math.hypot(end[0] - q[0], end[1] - q[1]);
      return [lerp(q[0], end[0], k), lerp(q[1], end[1], k)];
    });
    return [0, 1, 2, 3, 4].map((i) => [0, 1].map((d) => lerp(lerp(from[d], q[d], i / 4), lerp(q[d], to[d], i / 4), i / 4)));
  };
  for (const [za, zb] of DASH.halves) {
    const line = [knee, ...turned(knee, top, brow, 0.03), ...turned(top, brow, ledge, 0.045), ledge];
    const foot = [x[1], knee[1]];
    const P = (p, zz) => [p[0], p[1], zz];
    for (let i = 1; i < line.length; i += 1) {
      const [p, q] = [line[i - 1], line[i]];
      quad(b.dash, [P(p, za), P(p, zb), P(q, zb), P(q, za)], [p[1] - q[1], q[0] - p[0], 0]);
      for (const [zz, sgn] of [[za, -1], [zb, 1]]) if (zz !== z[0] && zz !== z[1]) quad(b.dash, [P(p, zz), P(q, zz), P(foot, zz), P(foot, zz)], [0, 0, sgn]);
    }
    quad(b.dash, [P(knee, za), P(knee, zb), P(foot, zb), P(foot, za)], [0, -1, 0]);
    // The recessed amber annunciator block, and the separate instrument banks adjacent to it.
    const outboard = za === z[0];
    const clusterZ = outboard ? za + 0.24 : zb - 0.24;
    const cluster = onFace(clusterZ, 0.57, 0.026);
    casework(b.racks, cluster, Z, FACE_UP, 0.32, FACE_LONG * 0.71, 0.034, 0.026);
    face(b.panel, 'amber', cluster, Z, FACE_UP, 0.27, FACE_LONG * 0.63);
    annunciators(b, cluster, 0.27, FACE_LONG * 0.63);
    const from = outboard ? za + 0.44 : za + 0.03;
    const to = outboard ? zb - 0.03 : zb - 0.44;
    const bayZ = (from + to) / 2;
    consoleCluster(b, onFace(bayZ, 0.60, 0.008), Z, FACE_UP, to - from - 0.02, 0.34, outboard ? 1 : 2);
    const eyebrow = [4.32, 0.978, outboard ? 0.38 : 2.02];
    casework(b.racks, eyebrow, Z, Y, 0.78, 0.105, 0.11, 0.018);
    for (let k = -1; k <= 1; k += 1) {
      const c = add(eyebrow, Z, k * 0.242);
      face(b.panel, ['m13', 'm33', 'm23'][k + 1], c, Z, Y, 0.218, 0.077);
    }
    rod(b.metal, onFace(za + 0.07, 0.095, 0.018), onFace(zb - 0.07, 0.095, 0.018), 0.011, 8);
    consoleCluster(b, [knee[0] - 0.007, 0.58, (za + zb) / 2], Z, Y, 0.64, 0.19, outboard ? 3 : 4, MIX.side);
    for (const zz of [za + 0.058, zb - 0.058]) {
      cube(b.frame, 0.16, 0.19, 0.034, knee[0] + 0.006, 0.455, zz);
      rod(b.metal, [knee[0] - 0.074, 0.405, zz], [knee[0] - 0.074, 0.50, zz], 0.009, 5);
    }
  }
  face(b.panel, 'EXT CAM', onFace(LAYOUT.extcam[2], KEY_V - 0.17, 0.003), Z, FACE_UP, 0.1, 0.032);

  // ---- The centre pedestal and the column between the panes ----
  cube(b.dash, x[1] - PED.aft - 0.02, PED.low, PED.foot[1] - PED.foot[0], (PED.aft + 0.02 + x[1]) / 2, PED.low / 2, (PED.foot[0] + PED.foot[1]) / 2);
  const [c0, c1] = PED.cap;
  const capAt = (xx, zz, lift = 0) => add([xx, capY(xx), zz], cross(Z, unit([PED.fore - PED.aft, PED.top[1] - PED.top[0], 0])), lift);
  const capUp = unit([PED.fore - PED.aft, PED.top[1] - PED.top[0], 0]);
  {
    // A moulded lid with rolled edges, standing a finger's width over the sides it covers.
    const lid = 0.045;
    casework(b.dash, capAt((PED.aft + PED.fore) / 2, (c0 + c1) / 2), Z, capUp, c1 - c0, Math.hypot(PED.fore - PED.aft, PED.top[1] - PED.top[0]), lid, 0.03, 4, { turns: 4 });
    const inside = { [PED.aft]: PED.aft + 0.008, [c0]: c0 + 0.006, [c1]: c1 - 0.006 };
    const corner = (xx, zz, hi) => [inside[xx] ?? xx, hi ? capY(xx) - lid + 0.004 : PED.low, inside[zz] ?? zz];
    quad(b.dash, [corner(PED.aft, c0, false), corner(PED.aft, c1, false), corner(PED.aft, c1, true), corner(PED.aft, c0, true)], [-1, 0, 0]);
    quad(b.dash, [corner(PED.aft, c0, false), corner(PED.aft, c1, false), corner(PED.fore, c1, false), corner(PED.fore, c0, false)], [0, -1, 0]);
    for (const [zz, sgn] of [[c0, -1], [c1, 1]]) quad(b.dash, [corner(PED.aft, zz, false), corner(PED.fore, zz, false), corner(PED.fore, zz, true), corner(PED.aft, zz, true)], [0, 0, sgn]);
    cube(b.dash, x[1] - PED.fore, capY(PED.fore) - PED.low, c1 - c0, (PED.fore + x[1]) / 2, (capY(PED.fore) + PED.low) / 2, (c0 + c1) / 2, ['-v', '+u']);
  }
  // The throttles' slots, the plates naming the controls, and a few panels at the cap's fore end.
  for (const dz of [-THROTTLE.apart, THROTTLE.apart]) block(b.rail, capAt(LAYOUT.throttles[0] + 0.05, LAYOUT.throttles[2] + dz, 0.002), [capUp, cross(Z, capUp), Z], [0.08, 0.002, 0.006]);
  face(b.panel, 'THROTTLE', capAt(LAYOUT.throttles[0] - 0.1, LAYOUT.throttles[2], 0.003), Z, capUp, 0.14, 0.04);
  face(b.panel, 'RETURN', capAt(LAYOUT.returnSwitch[0] - 0.08, LAYOUT.returnSwitch[2] + 0.04, 0.003), Z, capUp, 0.11, 0.035);
  face(b.panel, 'RING SPIN', capAt(SPIN_X + 0.075, LAYOUT.spinLever[2] - 0.018, 0.003), Z, capUp, 0.12, 0.04);
  consoleCluster(b, capAt(4.21, (c0 + c1) / 2, 0.009), Z, capUp, c1 - c0 - 0.06, 0.19, 5);
  // The pedestal rises into a cluster of cyan systems screens on the window mullion.
  const [cz0, cz1] = COLUMN.z;
  const cx = COLUMN.x[0];
  const cz = (cz0 + cz1) / 2;
  casework(b.racks, [cx, 1.33, cz], Z, Y, cz1 - cz0, COLUMN.y[1] - COLUMN.y[0], COLUMN.x[1] - cx, 0.045, 4);
  for (const [i, cy] of [1.205, 1.435, 1.635].entries()) {
    for (const [j, dz] of [-0.188, 0, 0.188].entries()) {
      const c = [cx - 0.032, cy, cz + dz];
      casework(b.poly, c, Z, Y, 0.159, 0.168, 0.033, 0.017);
      face(b.panel, ['centreA', 'm33', 'centreB', 'mfd', 'm39', 'm30', 'm23', 'm42', 'm47'][i * 3 + j], c, Z, Y, 0.133, 0.141);
    }
  }
  face(b.panel, 'm13', [cx - 0.004, 0.996, cz], Z, Y, 0.30, 0.105, 0);
  overhead(b, zone, look);
  for (const [zw, side] of [[z[0], 1], [z[1], -1]]) {
    sideLining(b, zone, look, zw, side, y1);
  }
  const port = sideInstrument(b, 1, z[0]);
  sideInstrument(b, -1, z[1]);
  // White cargo bags strapped to the co-pilot's side aft of the seats (36), and a white box.
  for (const [c, [w, h, d]] of [[[1.65, 1.0, z[1] - 0.08], [0.42, 0.36, 0.14]], [[2.12, 0.96, z[1] - 0.07], [0.36, 0.42, 0.12]]]) {
    const label = pack(b, c, [w, h, d], [0, 0, -1]);
    sewn(b.satin, label, w * 0.28, h * 0.176, 0.003, 0.007, 0.01);
    for (const q of [-0.02, 0.03]) quad(b.frame, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => label(i * w * 0.1, h * q + j * h * 0.009, 0.0036)), [0, 0, -1]);
  }
  cube(b.frame, 0.3, 0.22, 0.12, 1.9, 0.42, z[1] - 0.06);

  // ---- The seats, TARS's slot ----
  for (const { eye, out } of SEATS) chair(b, eye, out);
  slot(b);

  const materials = {
    floor: s.floor, walls: look.cabinWall, dark: s.dark, seat: look.upholstery, rail: s.rail, bolt: s.bolt, frame: look.frame,
    panel: look.panel, lamp: s.tubeLamp, bag: s.bagCloth, strap: s.strap, satin: look.satin, poly: look.poly, shell: look.shell,
    tan: look.tan, racks: look.relief, mat: look.mat, dash: look.dash, tracks: look.satin, slotGuides: look.satin, metal: look.satin, amber: look.amber,
  };
  const labels = { racks: 'instrument-racks', tracks: 'seat-tracks', slotGuides: 'slot-guides' };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `endurance-cockpit-${labels[name] ?? name}`);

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
    knob(tb.dark, 0.032, 0.032, 0.09, 0.013, [0.02, 0.165, dz]);
  }
  mesh(throttles, tb.rail, s.rail, 'endurance-command-throttle-stems');
  mesh(throttles, tb.dark, s.dark, 'endurance-command-throttle-grips');
  hitBox(throttles, '', 0.14, 0.22, 0.2, 0, 0.1, 0);

  // The RING SPIN lever: a bar with a pale knob, thrown forward to spin the ring. Its group is
  // turned so the throw about its x runs fore and aft.
  const vz = LAYOUT.spinLever[2];
  const spin = part(zone, 'spinLever', [SPIN_X, capY(SPIN_X), vz]);
  spin.rotation.y = PI / 2;
  const lb = { rail: bin(), knob: bin(), dark: bin() };
  cube(lb.dark, 0.05, 0.014, 0.09, 0, 0.007, 0);
  mesh(spin, lb.dark, s.dark, 'endurance-command-spin-boot');
  const lever = new THREE.Group();
  spin.add(lever);
  rod(lb.rail, [0, 0, 0], [0, 0.15, 0], 0.009, 6);
  knob(lb.knob, 0.04, 0.036, 0.036, 0.013, [0, 0.165, 0]);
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
  knob(rb.guard, 0.052, 0.05, 0.064, 0.012, [0, 0.025, 0.032]);
  mesh(guard, rb.guard, look.guard, 'endurance-command-return-guard');
  hitBox(ret, '', 0.12, 0.12, 0.12, 0, 0.04, 0);

  // The EXT CAM key on the pilot's console face, lit a while after it is pressed.
  const key = part(zone, 'extcamKey', keyAt);
  orient(key, Z, FACE_UP);
  const camLamp = basic('#3E4446', { fog: false });
  const kb = bin();
  cube(kb, 0.09, 0.07, 0.012, 0, 0, 0.006);
  mesh(key, kb, s.dark, 'endurance-command-extcam-collar');
  const cap = new THREE.Mesh(roundedBox(0.06, 0.045, 0.014, 0.005), camLamp);
  cap.position.set(0, 0, 0.016);
  key.add(cap);
  hitBox(key, '', 0.12, 0.1, 0.08, 0, 0, 0.02);

  // The pilot's corner screen: the ring's spin.
  const ring = display(zone, 'endurance-command-ring', 0.363, 0.208, 1000, port.screen, port.right, Y);
  // The red tell-tale on the column, over its screens.
  const caution = basic('#3A1612', { fog: false });
  const tell = new THREE.Mesh(roundedBox(0.012, 0.03, 0.08, 0.005), caution);
  tell.position.set(cx - 0.018, 1.751, cz);
  zone.add(tell);

  // ---- Light ----
  // The aft overhead strip catches the seat hardware. The instruments add a lower, cooler fill.
  const [over, low] = LAYOUT.cockpitLamps;
  const lights = [
    [[over[0] - 0.51, over[1] - 0.10, over[2] - 0.26], '#E4E6DE', 1.7, 4.4],
    [add(low, Y, 0.46), '#BBC9BF', 0.66, 3.0],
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
  const fills = { airlock: fill(zones.airlock, 0.78), cockpit: fill(zones.cockpit, 0.61, '#B2C7CD', '#354047') };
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
