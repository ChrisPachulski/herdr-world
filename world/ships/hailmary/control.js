// The control room, at the top of the stack, where the Hail Mary is flown from, as the film has it
// (19 to 27): a horizontal drum on the airlock's axis, dark, lit by its own screens. Its curved walls
// and its overhead are lined with real console panels, every one different, standing proud of the
// drum at different depths: small cyan screens, blocks of amber-white back-lit keys, white key
// grids, amber text screens, switch rows with red and amber lamps (19, 20, 23), between grey ring
// frames that curve over the chair (21). A boxy screen hangs on an arm from the overhead (20). The
// round inner hatch from the airlock is in its +z end, a ring of panels round its dark bolted ring
// (lift.js builds the ring and its leaf). The pilot's chair stands in the middle facing the main
// bank at its -z end: dark and high-backed, an orange harness, on an articulated scissor mount that
// tilts it (21, 22), the joystick on its right arm (26). Rocky's faceted xenonite pod on its mount
// beside it (23), and over the pod, on an arm, the round port at the pilot's right hand (22).
//
// The main bank (24, 25, 26): three large green screens at eye height, amber key blocks over them;
// the middle one the forward camera, the left the ship's outline with its radiator crossbar and
// course lines (NAVIGATION), the right a screen of curved scales. Under them the sloped flight
// console: the course keys, the aft camera's screen, the range chart where the Beetles run off the
// chart with "HAIL MARY" in its corner, two panels of round POWER TRANSFER buttons, the READY panel.
// The camera screens carry the ship's camera lettering. MISSION is set into the -x console wall.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the control room (its doorways are the lift's and the lab's)
//   build({ zones })       builds into zones.control and returns what idle moves
//   controls               the pilot's chair, the drives, home, the sessions, reply, the Beetles,
//                          the Petrovascope, the centrifuge, the ladder down
//   idle(t, own, drive)    the cameras aimed and held, the screens as their controls leave them,
//                          MISSION, the centrifuge's spin, the stick, the chair out of the
//                          pointer's reach while it is sat in
//   cockpit(g, m, parts)   nothing: the room is not seen from outside
//   beetleStates(n, e)     the four probes' states after n presses, e seconds after the last
//
// Everything is in the room's coordinates (plan.js).
import { THREE, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, drum, annulus, floorRing, pod, hitBox, lamp, titled, overlay, mission, twinScreen, holdScreen, circle, unit, hash, SCREEN, LAMPS, MONO } from './kit.js';
import { rocky } from './lab.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, DRUM, HATCH, HELM, LADDER, drumHalf, SCREEN as CAMERA, CAMERAS } from './plan.js';

export const AREAS = PLAN_AREAS.control;
export const DOORWAYS = PLAN_DOORWAYS.control;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.control;
const R = DRUM.r;
const AX = DRUM.axis;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measurements
///////////////

const FOOT = Math.acos((AX - Y) / R);               // the drum's bearing where it meets the floor
const WALL = 2.3;                                   // and where its walls give way to the overhead
const BANK = LAYOUT.bank.z + LAYOUT.bank.deep;      // the bank's face
const TOP = LAYOUT.bank.top;                        // the bank's top; the drum's end wall over it
const RINGS = [BANK + 0.035, -0.6, 0.25, 1.1, 1.9, 2.55];  // the ring frames along the drum
const RING = { wide: 0.07, deep: 0.085 };           // their section
const END = DRUM.z[1] - 0.06;                       // the +z end wall, just inside the hatch's ring
const DESK = { front: -1.1, low: 20.42, high: 20.7, half: 1.25 };  // the flight console's sloped top
const BEETLES = ['JOHN', 'PAUL', 'GEORGE', 'RINGO'];
const LOAD = 0.8;                                   // seconds a Beetle stands LOADED
const FIRE = 1.6;                                   // and until its run off the chart begins
const RUN = 4.2;                                    // and until it is away
const SPIN = 9;                                     // seconds the centrifuge takes to spin up
const HOLD = { berth: 8, flight: 15 };              // pictures a second a camera screen takes: on the berth, and off it

// The flight console's top, sloping up from its front edge back to the bank: up the slope, the way
// its face looks, the turn about x that lays a screen on it, and a point `s` up the slope from the
// front edge at x, `lift` off its face.
const DEEP = DESK.front - BANK;
const RISE = DESK.high - DESK.low;
const SLOPE = Math.hypot(DEEP, RISE);
const UPHILL = [0, RISE / SLOPE, -DEEP / SLOPE];
const FACING = [0, DEEP / SLOPE, RISE / SLOPE];
const TILT = Math.atan2(DEEP, RISE);
const deskAt = (x, s, lift = 0) => [x, DESK.low + s * UPHILL[1] + lift * FACING[1], DESK.front + s * UPHILL[2] + lift * FACING[2]];

// The inner hatch's leaf where lift.js leaves it swung open into the room: its middle, the way its
// face looks, its radius; and how far a point stands clear of it. Panels near it are kept shallow
// enough to clear it.
const LEAF = (() => {
  const { hinge, swing, z, r } = LAYOUT.inner;
  const along = [Math.cos(swing), 0, -Math.sin(swing)];
  return { c: add([hinge, AX, z - 0.07], along, -hinge), n: [Math.sin(swing), 0, Math.cos(swing)], r: r + 0.03 };
})();
const leafGap = (p) => {
  const v = sub(p, LEAF.c);
  const n = dot(v, LEAF.n);
  const flat = Math.hypot(...sub(v, LEAF.n.map((k) => k * n)));
  return Math.hypot(n, Math.max(0, flat - LEAF.r)) - 0.035;
};

// A point on the drum at bearing a (from straight down, toward +x), radius r, along z.
const onDrum = (a, r, z) => [r * Math.sin(a), AX - r * Math.cos(a), z];

// A flat round cap of radius r about c, facing n.
function cap(into, c, n, r, sides = 8) {
  const u = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const v = cross(n, u);
  const at = (i) => add(add(c, u, r * Math.cos((i / sides) * TAU)), v, r * Math.sin((i / sides) * TAU));
  for (let i = 0; i < sides; i += 1) {
    for (const p of [c, at(i), at(i + 1)]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(0, 0);
    }
  }
}

///////////////
// The panels' faces
///////////////

// Every console panel's face is one cell of one picture, so every panel in the room draws in one
// call: eight by eight cells, each a different panel. 0 to 47 the walls' mix, 48 to 55 the bank's
// amber key blocks and amber text screens, 56 to 59 the dark kick panels at the floor, then the lamp
// in the overhead, the keyboard, the course keys and a plain grille.
const ATLAS = { cols: 8, rows: 8, w: 256, h: 160 };
const CELL = { amber: 48, skirt: 56, lamp: 60, keyboard: 61, course: 62, blank: 63 };
const MIX = ['cyan', 'amber', 'white', 'mixed', 'crt', 'switch', 'cyan', 'amber', 'green', 'mixed'];
const kindOf = (k) => {
  if (k >= CELL.amber && k < CELL.skirt) return k % 2 ? 'crt' : 'amber';
  if (k >= CELL.skirt && k < CELL.lamp) return 'skirt';
  return ['lamp', 'keyboard', 'course', 'blank'][k - CELL.lamp] ?? MIX[Math.floor(hash(k * 3 + 1) * MIX.length)];
};

// A row of `n` small keys, lit or dark, across x0 to x1 at y.
function keyRow(pen, x0, x1, y, kh, n, k, lit = '#FFE2A8') {
  const kw = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) {
    pen.fillStyle = hash(k * 7 + i) > 0.3 ? lit : '#3E3122';
    pen.fillRect(x0 + i * kw + 2, y, kw - 4, kh);
  }
}

// Panel k's face in its cell: a dark bezel, and on it what its kind holds.
function face(pen, x, y, w, h, k) {
  const r = (i) => hash(k * 31 + i);
  pen.fillStyle = '#0A0C0E';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#1C2024';
  pen.fillRect(x + 4, y + 4, w - 8, h - 8);
  const kind = kindOf(k);
  if (kind === 'cyan') {
    // One to three small cyan screens, each rows of data, a bar chart or a dial; keys under them.
    const n = 1 + Math.floor(r(0) * 3);
    const sw = (w - 16 - (n - 1) * 8) / n;
    for (let i = 0; i < n; i += 1) {
      const [sx, sy, sh] = [x + 8 + i * (sw + 8), y + 12, h * 0.56];
      pen.fillStyle = '#061E24';
      pen.fillRect(sx, sy, sw, sh);
      pen.strokeStyle = '#2F7F8A';
      pen.lineWidth = 2;
      pen.strokeRect(sx, sy, sw, sh);
      pen.strokeStyle = '#6FE3F2';
      pen.fillStyle = '#6FE3F2';
      const pick = r(i + 1);
      if (pick < 0.4) {
        for (let j = 0; j < 5; j += 1) {
          const lh = Math.max(2, sh * 0.07);
          pen.fillRect(sx + 5, sy + 6 + j * ((sh - 12) / 5), (sw - 10) * (0.3 + 0.2 * hash(k * 3 + j)), lh);
          pen.fillRect(sx + sw * 0.62, sy + 6 + j * ((sh - 12) / 5), (sw - 10) * 0.3, lh);
        }
      } else if (pick < 0.7) {
        for (let s = 0; s < 6; s += 1) {
          const bh = sh * (0.2 + 0.6 * hash(k * 11 + i * 7 + s));
          pen.fillRect(sx + 5 + s * ((sw - 10) / 6), sy + sh - 5 - bh, (sw - 10) / 6 - 3, bh);
        }
      } else {
        const rr = Math.min(sw, sh) * 0.36;
        pen.beginPath();
        pen.arc(sx + sw / 2, sy + sh / 2, rr, 0, TAU);
        pen.stroke();
        pen.beginPath();
        pen.moveTo(sx + sw / 2, sy + sh / 2);
        pen.lineTo(sx + sw / 2 + rr * Math.cos(k + i), sy + sh / 2 + rr * Math.sin(k + i));
        pen.stroke();
      }
    }
    keyRow(pen, x + 8, x + w - 8, y + h * 0.76, h * 0.12, 7, k);
  } else if (kind === 'amber' || kind === 'white') {
    // A block of back-lit keys, a few dark, each lit one with its dark label line.
    const cols = 4 + Math.floor(r(0) * 3);
    const rows = 2 + Math.floor(r(1) * 3);
    const [gx, gy] = [(w - 16) / cols, (h - 16) / rows];
    const lit = kind === 'amber' ? ['#FFC874', '#FFE7B8'] : ['#E9EEF0', '#BFE3EA'];
    for (let i = 0; i < cols; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const on = r(10 + i * 5 + j) > 0.22;
        pen.fillStyle = on ? lit[r(60 + i * 5 + j) > 0.5 ? 1 : 0] : kind === 'amber' ? '#4E3A1E' : '#2C3236';
        pen.fillRect(x + 8 + i * gx + 3, y + 8 + j * gy + 3, gx - 6, gy - 6);
        if (on) {
          pen.fillStyle = kind === 'amber' ? '#7A5420' : '#5A6870';
          pen.fillRect(x + 8 + i * gx + gx * 0.25, y + 8 + j * gy + gy * 0.42, gx * 0.5, Math.max(2, gy * 0.1));
        }
      }
    }
  } else if (kind === 'mixed') {
    // A small cyan data screen at the left, two columns of amber keys at the right.
    pen.fillStyle = '#061E24';
    pen.fillRect(x + 10, y + 12, w * 0.5, h - 24);
    pen.fillStyle = '#6FE3F2';
    for (let j = 0; j < 6; j += 1) pen.fillRect(x + 16, y + 18 + j * ((h - 36) / 6), (w * 0.5 - 14) * (0.35 + 0.55 * hash(k * 5 + j)), Math.max(2, h * 0.03));
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        pen.fillStyle = r(20 + i * 4 + j) > 0.25 ? '#FFD58A' : '#4E3A1E';
        pen.fillRect(x + w * (0.62 + i * 0.17), y + 14 + j * ((h - 28) / 4), w * 0.13, (h - 28) / 4 - 6);
      }
    }
  } else if (kind === 'crt') {
    // An amber text screen: lines of short words.
    pen.fillStyle = '#160D02';
    pen.fillRect(x + 10, y + 10, w - 20, h - 20);
    pen.fillStyle = '#FFB627';
    for (let j = 0; j < 7; j += 1) {
      let at = x + 16;
      for (let i = 0; i < 5; i += 1) {
        const ww = (w - 40) * (0.06 + 0.14 * hash(k * 17 + j * 5 + i));
        if (at + ww > x + w - 16) break;
        pen.fillRect(at, y + 18 + j * ((h - 36) / 7), ww, Math.max(3, h * 0.035));
        at += ww + 8;
      }
    }
  } else if (kind === 'green') {
    // A cyan chart screen: a grid and a plotted run of readings, each a dot.
    pen.fillStyle = '#04161A';
    pen.fillRect(x + 10, y + 10, w - 20, h - 20);
    pen.strokeStyle = '#1D4F57';
    pen.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      pen.beginPath();
      pen.moveTo(x + 10 + i * ((w - 20) / 6), y + 10);
      pen.lineTo(x + 10 + i * ((w - 20) / 6), y + h - 10);
      pen.stroke();
    }
    pen.strokeStyle = '#6FE3F2';
    pen.fillStyle = '#6FE3F2';
    pen.lineWidth = 2;
    const reading = (s) => [x + 14 + s * ((w - 28) / 8), y + h * (0.78 - 0.55 * hash(k * 13 + s) * (0.4 + s / 14))];
    pen.beginPath();
    for (let s = 0; s <= 8; s += 1) pen.lineTo(...reading(s));
    pen.stroke();
    for (let s = 0; s <= 8; s += 1) pen.fillRect(reading(s)[0] - 3, reading(s)[1] - 3, 6, 6);
  } else if (kind === 'switch') {
    // A white lit caption, a row of toggles, and red, amber and green lamps.
    pen.fillStyle = '#E8E4D8';
    pen.fillRect(x + 12, y + 12, w * 0.6, h * 0.12);
    pen.fillStyle = '#3A3830';
    pen.fillRect(x + 18, y + 12 + h * 0.04, w * 0.4, h * 0.04);
    for (let i = 0; i < 6; i += 1) {
      const tx = x + 16 + i * ((w - 32) / 6);
      pen.fillStyle = '#0B0C0E';
      pen.fillRect(tx, y + h * 0.36, w * 0.06, h * 0.26);
      pen.fillStyle = '#9AA2A8';
      pen.fillRect(tx + w * 0.015, y + h * (r(30 + i) > 0.5 ? 0.38 : 0.5), w * 0.03, h * 0.1);
      pen.fillStyle = ['#FF4A36', '#FFB627', '#6DFFA8', '#3A1210'][Math.floor(r(40 + i) * 4)];
      pen.beginPath();
      pen.arc(tx + w * 0.03, y + h * 0.78, h * 0.05, 0, TAU);
      pen.fill();
    }
  } else if (kind === 'skirt') {
    // A dark kick panel: vent slots and a lamp or two.
    for (let j = 0; j < 5; j += 1) {
      pen.fillStyle = '#070809';
      pen.fillRect(x + 14, y + 16 + j * ((h - 32) / 5), w * 0.55, (h - 32) / 10);
    }
    pen.fillStyle = '#FFB627';
    pen.fillRect(x + w * 0.78, y + h * 0.3, w * 0.08, h * 0.08);
    pen.fillStyle = r(2) > 0.5 ? '#FF4A36' : '#6FE3F2';
    pen.fillRect(x + w * 0.78, y + h * 0.55, w * 0.08, h * 0.08);
  } else if (kind === 'lamp') {
    // The overhead lamp's warm diffuser behind its grille.
    pen.fillStyle = '#FFE6C0';
    pen.fillRect(x + 10, y + 14, w - 20, h - 28);
    pen.fillStyle = '#B8966A';
    for (let i = 1; i < 10; i += 1) pen.fillRect(x + 10 + i * ((w - 20) / 10), y + 14, 3, h - 28);
  } else if (kind === 'keyboard') {
    // A keyboard: four rows of pale keys, an amber row along the top.
    for (let j = 0; j < 4; j += 1) keyRow(pen, x + 8, x + w - 8, y + 12 + j * ((h - 24) / 4), (h - 24) / 4 - 6, 14, k + j, j ? '#C9CDD0' : '#FFC874');
  } else if (kind === 'course') {
    // The course keys: COURSE lit large, its neighbours small.
    pen.fillStyle = '#FFC874';
    pen.fillRect(x + 10, y + 12, w * 0.46, h * 0.36);
    text(pen, 'COURSE', x + 10 + w * 0.23, y + 12 + h * 0.19, { font: fitFont(pen, 'COURSE', w * 0.4, Math.round(h * 0.22), MONO, 700), color: '#2A1A06', align: 'center', base: 'middle' });
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        pen.fillStyle = r(50 + i * 2 + j) > 0.3 ? '#FFE7B8' : '#4E3A1E';
        pen.fillRect(x + w * (0.6 + i * 0.19), y + 12 + j * h * 0.2, w * 0.15, h * 0.16);
      }
    }
    keyRow(pen, x + 10, x + w - 10, y + h * 0.6, h * 0.14, 6, k, '#E9EEF0');
    keyRow(pen, x + 10, x + w - 10, y + h * 0.8, h * 0.1, 8, k + 3);
  } else {
    // A plain grille.
    pen.fillStyle = '#0E1012';
    for (let j = 0; j < 8; j += 1) pen.fillRect(x + 12, y + 12 + j * ((h - 24) / 8), w - 24, 4);
  }
}

// The picture every panel's face is a cell of, made once.
let panelFaces = null;
function panelMaterial() {
  if (panelFaces) return panelFaces;
  const map = canvasTex(ATLAS.cols * ATLAS.w, ATLAS.rows * ATLAS.h, (pen) => {
    for (let k = 0; k < ATLAS.cols * ATLAS.rows; k += 1) face(pen, (k % ATLAS.cols) * ATLAS.w, Math.floor(k / ATLAS.cols) * ATLAS.h, ATLAS.w, ATLAS.h, k);
  });
  panelFaces = new THREE.MeshBasicMaterial({ map, color: '#D8D8D8', toneMapped: false, fog: false });
  return panelFaces;
}

// Cell k's corners in the picture, in the order quad takes them: lower left, lower right, upper
// right, upper left; a little inside its edges, so no neighbour bleeds in.
function cell(k) {
  const [c, r] = [k % ATLAS.cols, Math.floor(k / ATLAS.cols)];
  const [W, H] = [ATLAS.cols * ATLAS.w, ATLAS.rows * ATLAS.h];
  const [u0, u1] = [(c * ATLAS.w + 3) / W, ((c + 1) * ATLAS.w - 3) / W];
  const [v0, v1] = [1 - ((r + 1) * ATLAS.h - 3) / H, 1 - (r * ATLAS.h + 3) / H];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

///////////////
// Panels
///////////////

// A panel on the drum from bearing a0 to a1 and from z0 to z1, standing `d` proud of it: its face of
// cell k (or plain, in `edge`, when k is null), turned so it reads upright and left to right to an
// eye on the axis, and its four edges back into the drum.
function drumPanel(faces, edge, a0, a1, z0, z1, d, k) {
  const r = R - d;
  const back = R + 0.01;
  const mid = (a0 + a1) / 2;
  const inward = [-Math.sin(mid), Math.cos(mid), 0];
  const corners = mid < PI
    ? [onDrum(a0, r, z0), onDrum(a0, r, z1), onDrum(a1, r, z1), onDrum(a1, r, z0)]
    : [onDrum(a1, r, z1), onDrum(a1, r, z0), onDrum(a0, r, z0), onDrum(a0, r, z1)];
  if (k === null) quad(edge, corners, inward);
  else quad(faces, corners, inward, cell(k));
  quad(edge, [onDrum(a0, r, z0), onDrum(a1, r, z0), onDrum(a1, back, z0), onDrum(a0, back, z0)], [0, 0, -1]);
  quad(edge, [onDrum(a0, r, z1), onDrum(a1, r, z1), onDrum(a1, back, z1), onDrum(a0, back, z1)], [0, 0, 1]);
  quad(edge, [onDrum(a0, r, z0), onDrum(a0, r, z1), onDrum(a0, back, z1), onDrum(a0, back, z0)], [-Math.cos(a0), -Math.sin(a0), 0]);
  quad(edge, [onDrum(a1, r, z0), onDrum(a1, r, z1), onDrum(a1, back, z1), onDrum(a1, back, z0)], [Math.cos(a1), Math.sin(a1), 0]);
}

// A flat panel `w` by `h` about c, with `right` and `up` along its face, standing `d` proud of the
// surface it is set on: its face of cell k (plain when null) and its four edges.
function flatPanel(faces, edge, c, right, up, w, h, d, k) {
  const n = cross(right, up);
  const at = (i, j, lift) => [0, 1, 2].map((q) => c[q] + i * (w / 2) * right[q] + j * (h / 2) * up[q] + lift * n[q]);
  const corners = [at(-1, -1, d), at(1, -1, d), at(1, 1, d), at(-1, 1, d)];
  if (k === null) quad(edge, corners, n);
  else quad(faces, corners, n, cell(k));
  const back = -0.01;
  quad(edge, [at(-1, -1, d), at(-1, 1, d), at(-1, 1, back), at(-1, -1, back)], right.map((v) => -v));
  quad(edge, [at(1, -1, d), at(1, 1, d), at(1, 1, back), at(1, -1, back)], right);
  quad(edge, [at(-1, -1, d), at(1, -1, d), at(1, -1, back), at(-1, -1, back)], up.map((v) => -v));
  quad(edge, [at(-1, 1, d), at(1, 1, d), at(1, 1, back), at(-1, 1, back)], up);
}

// On the bank's face (or the end wall over it): square to the room, facing +z, from x0 to x1 and
// y0 to y1.
const RIGHT = [1, 0, 0];
const UP = [0, 1, 0];
const bankPanel = (faces, edge, x0, x1, y0, y1, d, k, z = BANK) => flatPanel(faces, edge, [(x0 + x1) / 2, (y0 + y1) / 2, z], RIGHT, UP, x1 - x0, y1 - y0, d, k);

// The drum's rows of panels, bearings from the floor up the +x wall and over to the top, mirrored
// down the -x wall: the first a kick panel, then rows of mixed heights.
function drumRows() {
  const rows = [{ a0: FOOT + 0.012, a1: FOOT + 0.21, skirt: true }];
  let a = FOOT + 0.222;
  for (let s = 1; a < PI - 0.1; s += 1) {
    const a1 = Math.min(PI - 0.006, a + 0.15 + 0.1 * hash(400 + s));
    rows.push({ a0: a, a1, skirt: false });
    a = a1 + 0.012;
  }
  return [...rows, ...rows.map(({ a0, a1, skirt }) => ({ a0: TAU - a1, a1: TAU - a0, skirt }))];
}

// Every panel of the drum's walls and overhead, bay by bay between the ring frames: one to three
// across a bay, each its own depth, one in four with a hood over its top. Left out behind
// MISSION's housing; made shallow, or left out, where the open inner hatch's leaf stands close.
// The overhead lamp's diffuser takes the place of the panels over it.
function liningPanels(faces, edge) {
  const bays = RINGS.slice(1).map((z, i) => [RINGS[i] + RING.wide / 2 + 0.012, z - RING.wide / 2 - 0.012]);
  const [mx, my, mz] = LAYOUT.monitor;
  const lampZ = LAYOUT.lamps.control[1][1];
  let seed = 0;
  for (const row of drumRows()) {
    for (const [z0, z1] of bays) {
      seed += 1;
      const n = row.skirt ? 2 : 1 + Math.floor(hash(seed * 3.7) * 3);
      const step = (z1 - z0 + 0.012) / n;
      for (let i = 0; i < n; i += 1) {
        const [za, zb] = [z0 + i * step, z0 + (i + 1) * step - 0.012];
        const mid = onDrum((row.a0 + row.a1) / 2, R, (za + zb) / 2);
        if (mid[0] < mx + 0.2 && Math.abs(mid[1] - my) < 0.4 && Math.abs(mid[2] - mz) < 0.45) continue;
        const top = Math.abs((row.a0 + row.a1) / 2 - PI) < 0.2;
        const k = top && lampZ > za && lampZ < zb ? CELL.lamp : row.skirt ? CELL.skirt + ((seed + i) % 4) : Math.floor(hash(seed * 5.3 + i * 1.7) * CELL.amber);
        const want = row.skirt || k === CELL.lamp ? 0.03 : 0.03 + 0.055 * hash(seed * 13.1 + i);
        const clears = (d) => [row.a0, row.a1].every((a) => [za, zb].every((z) => leafGap(onDrum(a, R - d, z)) > 0.02));
        const d = [want, 0.04, 0.02, 0.008].find((v) => v <= want && clears(v));
        if (d === undefined) continue;
        drumPanel(faces, edge, row.a0, row.a1, za, zb, d, k);
        if (!row.skirt && k !== CELL.lamp && hash(seed * 7.9 + i) > 0.74 && d === want && clears(d + 0.035)) {
          const lip = 0.016;
          const [ha, hb] = row.a0 < PI ? [row.a1 - lip, row.a1] : [row.a0, row.a0 + lip];
          drumPanel(faces, edge, ha, hb, za, zb, d + 0.035, null);
        }
      }
    }
  }
}

// The ring frames over the drum, each a deep box section curving from the floor up the wall, over
// and down the other side; made shallow where the open leaf stands close.
function ringFrames(edge) {
  const sides = 34;
  for (const z of RINGS) {
    const [z0, z1] = [z - RING.wide / 2, z + RING.wide / 2];
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [FOOT + ((TAU - 2 * FOOT) * i) / sides, FOOT + ((TAU - 2 * FOOT) * (i + 1)) / sides];
      const clears = (d) => [a, b].every((t) => [z0, z1].every((zz) => leafGap(onDrum(t, R - d, zz)) > 0.02));
      const d = [RING.deep, 0.05, 0.03].find(clears) ?? 0.015;
      const r = R - d;
      const mid = (a + b) / 2;
      quad(edge, [onDrum(a, r, z0), onDrum(b, r, z0), onDrum(b, r, z1), onDrum(a, r, z1)], [-Math.sin(mid), Math.cos(mid), 0]);
      if (z > BANK + 0.1) quad(edge, [onDrum(a, r, z0), onDrum(b, r, z0), onDrum(b, R, z0), onDrum(a, R, z0)], [0, 0, -1]);
      quad(edge, [onDrum(a, r, z1), onDrum(b, r, z1), onDrum(b, R, z1), onDrum(a, R, z1)], [0, 0, 1]);
    }
  }
}

// The +z end wall round the inner hatch's dark bolted ring (lift.js): the wall itself, a trim ring
// at the hatch's ring, and a ring of panels round it, each a sector, above the floor and clear of
// the open leaf.
function endWall(into, faces) {
  annulus(into.bezel, [0, AX], LAYOUT.inner.ring, R + 0.05, END, -1, 40);
  annulus(into.rib, [0, AX], LAYOUT.inner.ring, LAYOUT.inner.ring + 0.06, END - 0.004, -1, 40);
  const [r0, r1, d] = [LAYOUT.inner.ring + 0.08, R - 0.07, 0.022];
  const z = END - d;
  const p = (r, t, zz = z) => [r * Math.cos(t), AX + r * Math.sin(t), zz];
  const sides = 22;
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU + 0.01, ((i + 1) / sides) * TAU - 0.01];
    const corners = [p(r0, t0), p(r0, t1), p(r1, t1), p(r1, t0)];
    if (Math.min(...corners.map((c) => c[1])) < Y + 0.04 || corners.some((c) => leafGap(c) < 0.02)) continue;
    const m = (t0 + t1) / 2;
    quad(faces, corners, [0, 0, -1], cell(Math.floor(hash(900 + i) * CELL.amber)));
    quad(into.bezel, [p(r0, t0), p(r0, t1), p(r0, t1, END), p(r0, t0, END)], [-Math.cos(m), -Math.sin(m), 0]);
    quad(into.bezel, [p(r1, t0), p(r1, t1), p(r1, t1, END), p(r1, t0, END)], [Math.cos(m), Math.sin(m), 0]);
    quad(into.bezel, [p(r0, t0), p(r1, t0), p(r1, t0, END), p(r0, t0, END)], [Math.sin(t0), -Math.cos(t0), 0]);
    quad(into.bezel, [p(r0, t1), p(r1, t1), p(r1, t1, END), p(r0, t1, END)], [-Math.sin(t1), Math.cos(t1), 0]);
  }
}

///////////////
// The bank's screens
///////////////

// A screen `w` by `h` at [x, y, z], turned to face `ry` (0 faces +z) and tipped back by `rx`, drawn
// by `draw` at `ppm` pixels a metre.
const panelScreen = (zone, w, h, draw, [x, y, z], { ry = 0, rx = 0, ppm = 600 } = {}) => sign(zone, w, h, draw, { x, y, z, rx, ry, ppm, fog: false });

// Redraw `made`'s canvas with `draw` when `key` has changed since it was last drawn.
function repaint(made, key, draw) {
  if (!made || made.userData.shown === key) return;
  made.userData.shown = key;
  const map = made.material?.map;
  const canvas = map?.image;
  if (!canvas?.getContext) return;
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  map.needsUpdate = true;
}

// A small caption on a screen, kept inside `room` pixels.
function caption(pen, words, x, y, room, size, color = SCREEN.dim, align = 'left') {
  text(pen, words, x, y, { font: fitFont(pen, words, room, Math.round(size), MONO, 600), color, align });
}

// A line from a to b, dashed when `dash` is given.
function line(pen, [ax, ay], [bx, by], dash = null) {
  pen.setLineDash(dash ?? []);
  pen.beginPath();
  pen.moveTo(ax, ay);
  pen.lineTo(bx, by);
  pen.stroke();
  pen.setLineDash([]);
}

// The navigation screen (24, 25): a dashed grid, the ship drawn as a long body with the radiator
// crossbar across its aft end, the course lines running off it, labelled boxes down the right.
// Homeward, the course to Sol drawn bright; a press of COURSE rings the screen in amber.
function navFace(pen, w, h, { homeward = false, flash = false } = {}) {
  titled(pen, w, h, '');
  caption(pen, 'NAV  HM.01', w * 0.05, h * 0.1, w * 0.4, h * 0.05);
  pen.strokeStyle = SCREEN.dim;
  pen.lineWidth = Math.max(1, h * 0.004);
  for (const fx of [0.25, 0.5, 0.75]) line(pen, [w * fx, h * 0.14], [w * fx, h * 0.86], [h * 0.015, h * 0.015]);
  for (const fy of [0.3, 0.55, 0.8]) line(pen, [w * 0.05, h * fy], [w * 0.78, h * fy], [h * 0.015, h * 0.015]);
  pen.strokeStyle = SCREEN.amber;
  pen.lineWidth = Math.max(2, h * 0.006);
  line(pen, [w * 0.06, h * 0.84], [w * 0.62, h * 0.35], [h * 0.02, h * 0.012]);
  line(pen, [w * 0.62, h * 0.35], [w * 0.8, h * 0.12], [h * 0.02, h * 0.012]);
  pen.save();
  pen.translate(w * 0.42, h * 0.55);
  pen.rotate(-0.62);
  const [L, T] = [w * 0.42, h * 0.075];
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(2, h * 0.006);
  pen.strokeRect(-L * 0.3, -T / 2, L * 0.72, T);
  for (const k of [-0.22, 0.22]) line(pen, [-L * 0.3, k * T], [L * 0.42, k * T]);
  for (const k of [-0.05, 0.12, 0.28]) line(pen, [L * k, -T / 2], [L * k, T / 2]);
  pen.strokeRect(L * 0.42, -T * 0.28, L * 0.14, T * 0.56);
  pen.beginPath();
  pen.moveTo(-L * 0.3, -T / 2);
  pen.lineTo(-L * 0.42, -T * 0.18);
  pen.lineTo(-L * 0.42, T * 0.18);
  pen.lineTo(-L * 0.3, T / 2);
  pen.stroke();
  pen.strokeRect(-L * 0.47, -L * 0.36, L * 0.05, L * 0.72);
  for (let k = -3; k <= 3; k += 1) line(pen, [-L * 0.47, k * L * 0.1], [-L * 0.42, k * L * 0.1]);
  pen.restore();
  if (homeward) {
    pen.strokeStyle = SCREEN.amber;
    pen.lineWidth = Math.max(3, h * 0.01);
    line(pen, [w * 0.3, h * 0.66], [w * 0.1, h * 0.24]);
    caption(pen, 'SOL', w * 0.1, h * 0.21, w * 0.15, h * 0.07, SCREEN.amber);
  }
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(1, h * 0.004);
  ['A1', 'B2', '200.0', 'R 4.1'].forEach((label, i) => {
    const [bx, by, bw, bh] = [w * 0.82, h * (0.3 + i * 0.11), w * 0.14, h * 0.075];
    pen.strokeRect(bx, by, bw, bh);
    text(pen, label, bx + bw / 2, by + bh / 2, { font: fitFont(pen, label, bw * 0.8, Math.round(bh * 0.7), MONO, 600), color: SCREEN.green, align: 'center', base: 'middle' });
  });
  for (let i = 0; i <= 12; i += 1) line(pen, [w * (0.06 + i * 0.06), h * 0.9], [w * (0.06 + i * 0.06), h * (i % 3 ? 0.88 : 0.86)]);
  caption(pen, homeward ? 'COURSE  SOL' : 'COURSE  TAU CETI', w * 0.06, h * 0.95, w * 0.6, h * 0.05, homeward ? SCREEN.amber : SCREEN.green);
  if (flash) {
    pen.strokeStyle = SCREEN.amber;
    pen.lineWidth = Math.max(3, h * 0.014);
    pen.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h * 0.96);
  }
}

// The screen of curved scales (25): arcs ticked round a centre off the screen's left, needles out
// from it, red limit lines, small lit keys down the left edge.
function scalesFace(pen, w, h) {
  titled(pen, w, h, '');
  const [cx, cy] = [-w * 0.3, h * 0.52];
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(2, h * 0.006);
  for (const r of [w * 1.05, w * 1.2]) {
    pen.beginPath();
    pen.arc(cx, cy, r, -0.5, 0.5);
    pen.stroke();
    for (let i = -9; i <= 9; i += 1) {
      const t = i * 0.05;
      const r2 = r - (i % 3 === 0 ? h * 0.05 : h * 0.025);
      line(pen, [cx + r * Math.cos(t), cy + r * Math.sin(t)], [cx + r2 * Math.cos(t), cy + r2 * Math.sin(t)]);
    }
  }
  pen.strokeStyle = SCREEN.white;
  pen.lineWidth = Math.max(2, h * 0.005);
  for (const t of [-0.3, 0.04, 0.27]) line(pen, [cx + w * 0.45 * Math.cos(t), cy + w * 0.45 * Math.sin(t)], [cx + w * 1.18 * Math.cos(t), cy + w * 1.18 * Math.sin(t)]);
  pen.strokeStyle = SCREEN.red;
  for (const t of [-0.12, 0.18]) line(pen, [cx + w * 0.7 * Math.cos(t), cy + w * 0.7 * Math.sin(t)], [cx + w * 0.98 * Math.cos(t), cy + w * 0.98 * Math.sin(t)], [h * 0.02, h * 0.01]);
  [SCREEN.green, SCREEN.amber, SCREEN.green, SCREEN.red, SCREEN.amber, SCREEN.green].forEach((colour, i) => {
    pen.fillStyle = colour;
    pen.fillRect(w * 0.05, h * (0.18 + i * 0.11), w * 0.07, h * 0.06);
  });
  caption(pen, 'ATT', w * 0.15, h * 0.1, w * 0.2, h * 0.05);
  caption(pen, 'TRIM  0.42', w * 0.15, h * 0.93, w * 0.4, h * 0.05);
}

// The READY panel (26): white boxed keys and words on black, READY lit.
function readyFace(pen, w, h) {
  pen.fillStyle = '#050607';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E8EEF0';
  pen.lineWidth = Math.max(1, h * 0.006);
  const box = (x0, y0, x1, y1, words, lit = false) => {
    pen.strokeRect(w * x0, h * y0, w * (x1 - x0), h * (y1 - y0));
    if (lit) {
      pen.fillStyle = '#E8EEF0';
      pen.fillRect(w * x0 + 3, h * y0 + 3, w * (x1 - x0) - 6, h * (y1 - y0) - 6);
    }
    text(pen, words, (w * (x0 + x1)) / 2, (h * (y0 + y1)) / 2, { font: fitFont(pen, words, w * (x1 - x0) * 0.84, Math.round(h * (y1 - y0) * 0.62), MONO, 700), color: lit ? '#050607' : '#E8EEF0', align: 'center', base: 'middle' });
  };
  box(0.05, 0.05, 0.46, 0.15, 'AVIONICS');
  box(0.54, 0.04, 0.95, 0.19, 'READY', true);
  box(0.05, 0.24, 0.3, 0.34, 'OFF');
  box(0.36, 0.24, 0.61, 0.34, 'OFF');
  box(0.67, 0.24, 0.95, 0.34, 'A1');
  box(0.05, 0.42, 0.42, 0.52, 'THRUST');
  box(0.5, 0.42, 0.95, 0.52, '+100 S');
  box(0.05, 0.6, 0.3, 0.7, 'B1');
  box(0.36, 0.6, 0.61, 0.7, 'C1');
  box(0.67, 0.6, 0.95, 0.7, 'ON');
  box(0.05, 0.78, 0.42, 0.88, 'FLOW');
  pen.fillStyle = '#9AA4A8';
  for (let j = 0; j < 3; j += 1) pen.fillRect(w * 0.5, h * (0.79 + j * 0.04), w * (0.3 + 0.1 * hash(j)), Math.max(2, h * 0.015));
}

// The range chart (26), where the Beetles run: lines closing on a point at its left, the range arc at
// its right, ALERT at the arc's ends; down the left the four Beetles and their states; a dot running
// off the chart for the one launched; "HAIL MARY", the date and the time in its corner.
const STATE_INK = { STOWED: SCREEN.dim, LOADED: SCREEN.amber, LAUNCH: SCREEN.green, AWAY: SCREEN.cyan };
function rangeFace(pen, w, h, { states = BEETLES.map(() => 'STOWED'), dot = null } = {}) {
  titled(pen, w, h, '');
  const ink = SCREEN.caption;
  caption(pen, 'RANGE', w * 0.05, h * 0.11, w * 0.25, h * 0.06);
  caption(pen, 'HAIL MARY', w * 0.95, h * 0.1, w * 0.4, h * 0.065, ink, 'right');
  caption(pen, '21 03 2032  22H 15M', w * 0.95, h * 0.165, w * 0.45, h * 0.045, SCREEN.dim, 'right');
  const [ox, oy, r] = [w * 0.34, h * 0.58, w * 0.56];
  pen.strokeStyle = ink;
  pen.lineWidth = Math.max(1, h * 0.005);
  pen.beginPath();
  pen.arc(ox, oy, r, -0.5, 0.5);
  pen.stroke();
  for (const t of [-0.4, -0.2, 0, 0.2, 0.4]) line(pen, [ox, oy], [ox + r * Math.cos(t), oy + r * Math.sin(t)], t ? [h * 0.012, h * 0.01] : null);
  for (let k = 1; k < 5; k += 1) line(pen, [ox + (r * k) / 5, oy - h * 0.015], [ox + (r * k) / 5, oy + h * 0.015]);
  caption(pen, 'ALERT', w * 0.8, h * 0.26, w * 0.16, h * 0.045, SCREEN.amber, 'right');
  caption(pen, 'ALERT', w * 0.8, h * 0.94, w * 0.16, h * 0.045, SCREEN.amber, 'right');
  BEETLES.forEach((name, i) => {
    const y = h * (0.32 + i * 0.16);
    caption(pen, name, w * 0.05, y, w * 0.24, h * 0.06, ink);
    caption(pen, states[i], w * 0.05, y + h * 0.065, w * 0.24, h * 0.05, STATE_INK[states[i]] ?? SCREEN.dim);
  });
  if (dot !== null) {
    const x = ox + dot * w * 0.7;
    pen.strokeStyle = SCREEN.green;
    pen.lineWidth = Math.max(2, h * 0.008);
    line(pen, [ox, oy], [Math.min(w, x), oy]);
    pen.fillStyle = SCREEN.green;
    pen.beginPath();
    pen.arc(x, oy, h * 0.025, 0, TAU);
    pen.fill();
  }
}

// The Petrovascope's small screen: the star seen in Petrova frequency, the Petrova line curving off
// it to a planet in red, the planets' paths, Sol or Tau Ceti by name.
function petroFace(pen, w, h, { sys = false } = {}) {
  titled(pen, w, h, '');
  caption(pen, 'PETROVASCOPE', w * 0.06, h * 0.17, w * 0.88, h * 0.11, SCREEN.amber);
  const [cx, cy] = [w * 0.42, h * 0.58];
  pen.strokeStyle = SCREEN.dim;
  pen.lineWidth = Math.max(1, h * 0.006);
  for (const k of sys ? [0.18, 0.28, 0.36] : [0.14, 0.22, 0.3]) {
    pen.beginPath();
    pen.ellipse(cx, cy, w * k, h * k * 0.7, 0, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = '#FFE6B0';
  pen.beginPath();
  pen.arc(cx, cy, h * 0.06, 0, TAU);
  pen.fill();
  const [tx, ty] = [cx + w * (sys ? 0.28 : 0.22), cy - h * (sys ? 0.05 : 0.14)];
  pen.strokeStyle = SCREEN.red;
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.quadraticCurveTo(cx + w * 0.15, cy - h * 0.3, tx, ty);
  pen.stroke();
  pen.fillStyle = SCREEN.green;
  pen.beginPath();
  pen.arc(tx, ty, h * 0.03, 0, TAU);
  pen.fill();
  caption(pen, sys ? 'TAU CETI' : 'SOL', w * 0.06, h * 0.93, w * 0.5, h * 0.1, SCREEN.green);
}

// The centrifuge's small screen: a dial with its arm turning as it spins, a bar of how far it is
// spun up, and what it is doing, or why it will not.
function fugeFace(pen, w, h, { k = 0, turn = 0, word = 'LOCKED', warn = false } = {}) {
  titled(pen, w, h, '');
  caption(pen, 'CENTRIFUGE', w * 0.06, h * 0.17, w * 0.88, h * 0.11, SCREEN.amber);
  const [cx, cy, r] = [w * 0.24, h * 0.52, h * 0.2];
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(2, h * 0.01);
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.stroke();
  line(pen, [cx - r * Math.cos(turn), cy - r * Math.sin(turn)], [cx + r * Math.cos(turn), cy + r * Math.sin(turn)]);
  pen.strokeRect(w * 0.5, h * 0.36, w * 0.42, h * 0.12);
  pen.fillStyle = SCREEN.green;
  pen.fillRect(w * 0.5 + 2, h * 0.36 + 2, Math.max(0, (w * 0.42 - 4) * k), h * 0.12 - 4);
  caption(pen, `${Math.round(k * 100)}% SPIN`, w * 0.5, h * 0.64, w * 0.44, h * 0.09, SCREEN.green);
  caption(pen, word, w * 0.06, h * 0.92, w * 0.88, h * 0.1, warn ? SCREEN.amber : SCREEN.green);
}

// The two POWER TRANSFER panels (26), side by side: each a caption over two rows of round buttons
// ringed in white light. `buttonAt` is a button's middle, as fractions of the panel across and down.
const POWER = { w: 0.46, h: 0.3, rows: LAYOUT.power.rows, cols: 5 };
const buttonAt = (half, row, col) => [half + 0.06 + col * 0.095, 0.44 + row * 0.33];
function powerFace(pen, w, h) {
  pen.fillStyle = '#08090A';
  pen.fillRect(0, 0, w, h);
  for (const half of [0, 0.5]) {
    const [x0, pw] = [w * (half + 0.015), w * 0.47];
    pen.strokeStyle = '#6A7076';
    pen.lineWidth = Math.max(1, h * 0.01);
    pen.strokeRect(x0, h * 0.03, pw, h * 0.94);
    pen.fillStyle = '#1C2024';
    pen.fillRect(x0 + 3, h * 0.05, pw - 6, h * 0.16);
    text(pen, 'POWER TRANSFER', x0 + pw / 2, h * 0.13, { font: fitFont(pen, 'POWER TRANSFER', pw * 0.86, Math.round(h * 0.11), MONO, 700), color: '#F2F2EE', align: 'center', base: 'middle' });
    for (let row = 0; row < POWER.rows; row += 1) {
      for (let col = 0; col < POWER.cols; col += 1) {
        const [u, v] = buttonAt(half, row, col);
        const r = Math.min(w * 0.04, h * 0.12);
        pen.strokeStyle = '#F4F6F2';
        pen.lineWidth = r * 0.38;
        pen.beginPath();
        pen.arc(u * w, v * h, r, 0, TAU);
        pen.stroke();
      }
    }
  }
}

// The round port at the pilot's right hand (22): dark glass in a thick dark rim, a fine ring of light
// round it; in orbit the planet's limb under its aurora fills its foot.
function portFace(pen, w, h, { orbit = false } = {}) {
  pen.clearRect(0, 0, w, h);
  const [c, r] = [w / 2, w * 0.36];
  pen.fillStyle = '#04070A';
  pen.beginPath();
  pen.arc(c, c, r, 0, TAU);
  pen.fill();
  pen.save();
  pen.beginPath();
  pen.arc(c, c, r, 0, TAU);
  pen.clip();
  if (orbit) {
    pen.fillStyle = '#1E5C46';
    pen.beginPath();
    pen.arc(c - r * 0.3, c + r * 1.45, r * 1.2, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#7DFFB8';
    pen.lineWidth = r * 0.05;
    pen.beginPath();
    pen.arc(c - r * 0.3, c + r * 1.45, r * 1.26, PI * 1.15, PI * 1.85);
    pen.stroke();
  }
  pen.fillStyle = '#E8EEF0';
  for (let i = 0; i < 14; i += 1) pen.fillRect(c + (hash(i) - 0.5) * 2 * r, c + (hash(i + 30) - 0.8) * r, 2, 2);
  pen.strokeStyle = 'rgba(170,190,205,0.35)';
  pen.lineWidth = r * 0.06;
  pen.beginPath();
  pen.arc(c, c, r * 0.78, PI * 1.1, PI * 1.45);
  pen.stroke();
  pen.restore();
  pen.strokeStyle = '#2A2F34';
  pen.lineWidth = r * 0.34;
  pen.beginPath();
  pen.arc(c, c, r * 1.17, 0, TAU);
  pen.stroke();
  pen.strokeStyle = '#DDE6EA';
  pen.lineWidth = r * 0.05;
  pen.beginPath();
  pen.arc(c, c, r * 1.02, 0, TAU);
  pen.stroke();
}

// A plane that shows a picture of the ship's cameras (world/outside.js), facing +z tipped back by
// `tilt`, and the camera's lettering laid over it.
function camera(zone, w, h, at, name, tilt, words) {
  const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: SCREEN.glass }));
  made.position.set(...at);
  made.rotation.x = -tilt;
  made.userData.outside = 'screen';
  made.name = name;
  zone.add(made);
  const [x, y, z] = add(at, [0, Math.sin(tilt), Math.cos(tilt)], 0.005);
  sign(zone, w, h, overlay(...words), { x, y, z, rx: -tilt, ppm: 900, transparent: true, fog: false });
  return made;
}

///////////////
// The chair
///////////////

// A box from a to b, `wide` across x and `thick` across the rest: a link of the chair's mount, an arm.
function link(into, a, b, wide, thick) {
  const u = unit(sub(b, a));
  const w = [1, 0, 0];
  block(into, add(a, sub(b, a), 0.5), [u, cross(w, u), w], [Math.hypot(...sub(b, a)) / 2, thick / 2, wide / 2]);
}

// The pilot's chair (21, 22): a base plate on the floor, an articulated scissor mount of grey links
// on pins with the tilt ram between them, the carriage, the dark seat with its bolsters, the high
// back reclined with its wings and headrest, the orange harness, the left armrest and on the right
// the arm that carries the stick. All inside the plan's chair block.
function chair(into, [cx, , cz]) {
  const z = cz - 0.1;
  cube(into.dark, 0.48, 0.04, 0.58, cx, Y + 0.02, z - 0.02);
  for (const s of [-1, 1]) {
    link(into.rib, [cx + s * 0.17, Y + 0.06, z - 0.27], [cx + s * 0.17, Y + 0.42, z + 0.22], 0.03, 0.09);
    link(into.rib, [cx + s * 0.21, Y + 0.06, z + 0.22], [cx + s * 0.21, Y + 0.42, z - 0.24], 0.03, 0.09);
    for (const [pz, py] of [[z - 0.27, Y + 0.06], [z + 0.22, Y + 0.06], [z + 0.22, Y + 0.42], [z - 0.24, Y + 0.42]]) rod(into.steel, [cx + s * 0.24, py, pz], [cx + s * 0.14, py, pz], 0.022, 6);
  }
  rod(into.steel, [cx - 0.25, Y + 0.24, z - 0.02], [cx + 0.25, Y + 0.24, z - 0.02], 0.028, 8);
  rod(into.dark, [cx, Y + 0.05, z - 0.2], [cx, Y + 0.3, z + 0.08], 0.034, 8);
  rod(into.steel, [cx, Y + 0.3, z + 0.08], [cx, Y + 0.42, z + 0.16], 0.02, 6);
  cube(into.dark, 0.46, 0.05, 0.5, cx, Y + 0.45, z);

  // The seat, its front a little higher than its back.
  const up = unit([0, 1, 0.12]);
  const fore = unit([0, -0.12, 1]);
  block(into.seat, [cx, Y + 0.52, z], [[1, 0, 0], up, fore], [0.25, 0.05, 0.26]);
  for (const s of [-1, 1]) block(into.seat, [cx + s * 0.22, Y + 0.59, z], [[1, 0, 0], up, fore], [0.04, 0.05, 0.24]);

  // The back, reclined, its wings and headrest.
  const lean = 0.18;
  const rise = [0, Math.cos(lean), Math.sin(lean)];
  const front = [0, Math.sin(lean), -Math.cos(lean)];
  const foot = [cx, Y + 0.54, cz + 0.15];
  const along = (t, out = 0) => add(add(foot, rise, t), front, out);
  const axes = [[1, 0, 0], rise, front];
  block(into.seat, along(0.41), axes, [0.25, 0.41, 0.06]);
  for (const s of [-1, 1]) block(into.seat, add(along(0.38, 0.06), [s * 0.235, 0, 0]), axes, [0.05, 0.36, 0.11]);
  block(into.seat, along(0.92), axes, [0.15, 0.1, 0.055]);
  for (const s of [-1, 1]) block(into.seat, add(along(0.92, 0.05), [s * 0.14, 0, 0]), axes, [0.04, 0.1, 0.085]);
  // Light piping down the wings' fronts and round the headrest, so the back's form reads in the dark.
  for (const s of [-1, 1]) rod(into.steel, add(along(0.04, 0.172), [s * 0.235, 0, 0]), add(along(0.74, 0.172), [s * 0.235, 0, 0]), 0.009, 4);
  rod(into.steel, add(along(1.02, 0.056), [-0.15, 0, 0]), add(along(1.02, 0.056), [0.15, 0, 0]), 0.009, 4);

  // The back's rear face (24): a frame of grey rails and cross ribs that give it edges from behind,
  // a spine rail, a harness reel box and the straps coming over the top to it.
  for (const s of [-1, 1]) block(into.steel, add(along(0.41, -0.075), [s * 0.245, 0, 0]), axes, [0.014, 0.42, 0.016]);
  for (const t of [0.02, 0.2, 0.38, 0.56, 0.74, 0.84]) block(into.rib, along(t, -0.08), axes, [0.25, 0.014, 0.02]);
  block(into.steel, along(0.41, -0.085), axes, [0.02, 0.4, 0.016]);
  block(into.dark, along(0.62, -0.1), axes, [0.1, 0.07, 0.03]);
  block(into.steel, along(0.62, -0.13), axes, [0.1, 0.012, 0.01]);
  for (const s of [-1, 1]) block(into.orange, add(along(0.85, -0.01), [s * 0.1, 0, 0]), axes, [0.045, 0.045, 0.085]);

  // The orange harness: two shoulder straps down the back, the lap belt, the strap between, the buckle.
  for (const s of [-1, 1]) block(into.orange, add(along(0.5, 0.074), [s * 0.1, 0, 0]), axes, [0.045, 0.34, 0.014]);
  block(into.orange, along(0.62, 0.09), axes, [0.16, 0.035, 0.012]);
  block(into.orange, [cx, Y + 0.6, z - 0.2], [[1, 0, 0], up, fore], [0.24, 0.014, 0.045]);
  block(into.orange, [cx, Y + 0.585, z - 0.06], [[1, 0, 0], up, fore], [0.04, 0.012, 0.14]);
  block(into.steel, [cx, Y + 0.62, z - 0.2], [[1, 0, 0], up, fore], [0.055, 0.016, 0.045]);
  block(into.steel, along(0.62, 0.104), axes, [0.04, 0.03, 0.006]);

  // The left armrest on its post; on the right the arm that carries the stick.
  cube(into.seat, 0.07, 0.05, 0.4, cx - 0.29, Y + 0.72, z + 0.02);
  rod(into.dark, [cx - 0.29, Y + 0.48, z + 0.1], [cx - 0.29, Y + 0.7, z + 0.1], 0.02, 6);
  const [sx, , sz] = LAYOUT.stick;
  cube(into.dark, 0.26, 0.07, 0.4, sx - 0.08, Y + 0.63, sz + 0.12);
  link(into.dark, [cx + 0.24, Y + 0.48, z + 0.05], [sx - 0.12, Y + 0.6, sz + 0.2], 0.04, 0.05);
}

// The joystick on the right arm (26): its boot, shaft and grip, the red button on top. Built on its
// own pivot, so idle can throw it forward.
function stick(zone, mats) {
  const group = new THREE.Group();
  const [x, , z] = LAYOUT.stick;
  group.position.set(x, Y + 0.665, z);
  zone.add(group);
  const into = { seat: bin(), steel: bin(), dark: bin(), red: bin() };
  rod(into.seat, [0, 0, 0], [0, 0.045, 0], 0.032, 8);
  cap(into.seat, [0, 0.045, 0], [0, 1, 0], 0.032, 8);
  rod(into.steel, [0, 0.04, 0], [0, 0.13, 0], 0.011, 6);
  block(into.dark, [0, 0.19, 0.008], [[1, 0, 0], unit([0, 1, 0.15]), unit([0, -0.15, 1])], [0.024, 0.06, 0.03]);
  cube(into.dark, 0.016, 0.03, 0.02, 0, 0.17, -0.03);
  cube(into.red, 0.022, 0.012, 0.022, 0, 0.256, 0.012);
  meshes(group, into, mats, 'stick');
  return group;
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.control;
  const mats = surfaces();
  const into = { console: bin(), floor: bin(), bezel: bin(), dark: bin(), seat: bin(), orange: bin(), rib: bin(), steel: bin(), shell: bin() };
  const faces = bin();

  // The floor: the drum's chord, the ladder's hatch cut from it, its ring round the hatch.
  const half = drumHalf(Y);
  const hole = circle(HATCH.r, 28, [HATCH.x, HATCH.z]);
  plate(into.floor, [[-half, DRUM.z[0]], [half, DRUM.z[0]], [half, DRUM.z[1]], [-half, DRUM.z[1]]], Y, 1, [hole]);
  floorRing(into.rib, [HATCH.x, HATCH.z], Y + 0.004, HATCH.r, HATCH.r + 0.1, 1, { bolts: 12, boltInto: into.steel });

  // The drum: its two walls (the lining) and its overhead, the console picture under everything;
  // the ring frames; the panels over it all; the +z end wall round the inner hatch's ring.
  const lining = bin();
  drum(lining, AX, R, DRUM.z[0], DRUM.z[1], { a0: FOOT, a1: WALL, sides: 40 });
  drum(lining, AX, R, DRUM.z[0], DRUM.z[1], { a0: TAU - WALL, a1: TAU - FOOT, sides: 40 });
  mesh(zone, lining, mats.console, 'hm-control-lining');
  drum(into.console, AX, R, DRUM.z[0], DRUM.z[1], { a0: WALL, a1: TAU - WALL, sides: 40 });
  ringFrames(into.bezel);
  liningPanels(faces, into.bezel);
  endWall(into, faces);

  // The main bank across the -z end: its face, the drum's end over it, and the flight console's
  // sloped top in front of it, its front a row of kick panels under a padded edge, the bank's face
  // either side of it panelled.
  for (let y = Y; y < TOP - 1e-6; y += 0.2) {
    const y1 = Math.min(TOP, y + 0.2);
    const [h0, h1] = [drumHalf(y) - 0.004, drumHalf(y1) - 0.004];
    quad(into.bezel, [[-h0, y, BANK], [h0, y, BANK], [h1, y1, BANK], [-h1, y1, BANK]], [0, 0, 1]);
  }
  const far = DRUM.z[0] + 0.002;
  for (let y = TOP; y < AX + R - 1e-6; y += 0.1) {
    const y1 = Math.min(AX + R, y + 0.1);
    const [h0, h1] = [drumHalf(y), drumHalf(y1)];
    quad(into.bezel, [[-h0, y, far], [h0, y, far], [h1, y1, far], [-h1, y1, far]], [0, 0, 1]);
  }
  const D = DESK;
  quad(into.bezel, [[-D.half, D.low, D.front], [D.half, D.low, D.front], [D.half, D.high, BANK], [-D.half, D.high, BANK]], FACING);
  for (const s of [-1, 1]) quad(into.bezel, [[s * D.half, Y, BANK], [s * D.half, Y, D.front], [s * D.half, D.low, D.front], [s * D.half, D.high, BANK]], [s, 0, 0]);
  quad(into.bezel, [[-D.half, Y, D.front], [D.half, Y, D.front], [D.half, D.low, D.front], [-D.half, D.low, D.front]], [0, 0, 1]);
  const kick = (2 * D.half - 0.04) / 5;
  for (let i = 0; i < 5; i += 1) bankPanel(faces, into.bezel, -D.half + 0.02 + i * kick + 0.01, -D.half + 0.02 + (i + 1) * kick - 0.01, Y + 0.05, D.low - 0.07, 0.015, CELL.skirt + (i % 4), D.front);
  rod(into.seat, [-D.half, D.low, D.front], [D.half, D.low, D.front], 0.026, 8);
  for (const s of [-1, 1]) bankPanel(faces, into.bezel, s > 0 ? D.half + 0.02 : -1.48, s > 0 ? 1.48 : -D.half - 0.02, Y + 0.2, D.high - 0.02, 0.03, 40 + s);

  // The three screens at eye height: the forward camera in the middle, its lip round it; NAVIGATION
  // at the left and the curved scales at the right, each in its housing. Panels between and beside.
  const { main, navigation, scales } = LAYOUT;
  const forward = camera(zone, ...main.size, main.at, 'hm-forward-camera', 0, ['HULL FORWARD', 'EXT.1']);
  const [mw, mh] = main.size;
  const lip = BANK + 0.055;
  for (const [w, h, x, y] of [[mw + 0.08, 0.04, 0, mh / 2 + 0.02], [mw + 0.08, 0.04, 0, -mh / 2 - 0.02], [0.04, mh, mw / 2 + 0.02, 0], [0.04, mh, -mw / 2 - 0.02, 0]]) cube(into.bezel, w, h, lip - BANK, main.at[0] + x, main.at[1] + y, (BANK + lip) / 2, ['-w']);
  const nav = panelScreen(zone, ...navigation.size, (pen, w, h) => navFace(pen, w, h), navigation.at);
  nav.name = 'hm-navigation';
  panelScreen(zone, ...scales.size, scalesFace, scales.at);
  for (const s of [navigation, scales]) {
    const [w, h] = s.size;
    const front = s.at[2] - 0.005;
    cube(into.bezel, w + 0.08, h + 0.08, front - BANK, s.at[0], s.at[1], (BANK + front) / 2, ['-w']);
    for (const [bw, bh, x, y] of [[w + 0.08, 0.035, 0, h / 2 + 0.0225], [w + 0.08, 0.035, 0, -h / 2 - 0.0225], [0.035, h + 0.01, w / 2 + 0.0225, 0], [0.035, h + 0.01, -w / 2 - 0.0225, 0]]) cube(into.bezel, bw, bh, 0.03, s.at[0] + x, s.at[1] + y, front + 0.015);
  }
  const eye = [main.at[1] - mh / 2 - 0.02, main.at[1] + mh / 2 + 0.02];
  const gap = [mw / 2 + 0.045, Math.abs(navigation.at[0]) - navigation.size[0] / 2 - 0.045];
  const outer = Math.abs(navigation.at[0]) + navigation.size[0] / 2 + 0.05;
  const split = (eye[0] + eye[1]) / 2;
  for (const s of [-1, 1]) {
    const span = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    bankPanel(faces, into.bezel, ...span(gap[0], gap[1]), eye[0], eye[1], 0.03, 13 + s);
    bankPanel(faces, into.bezel, ...span(outer, drumHalf(split - 0.01) - 0.04), eye[0], split - 0.01, 0.04, 21 + s);
    bankPanel(faces, into.bezel, ...span(outer, drumHalf(eye[1]) - 0.04), split + 0.01, eye[1], 0.04, 30 + s);
  }

  // The amber key blocks over the screens, hooded, with the Petrovascope's and the centrifuge's
  // small screens among them; the end wall over the bank packed with more.
  const keys = [TOP - 0.46, TOP - 0.03];
  const small = { w: 0.34, h: 0.24, y: (keys[0] + keys[1]) / 2 };
  [[-1.19, -0.72], [-0.28, 0.28], [0.72, 1.19]].forEach(([x0, x1], i) => {
    bankPanel(faces, into.bezel, x0, x1, keys[0], keys[1], 0.05, CELL.amber + i * 2);
    cube(into.bezel, x1 - x0 + 0.02, 0.02, 0.09, (x0 + x1) / 2, keys[1] + 0.01, BANK + 0.045);
  });
  for (const s of [-1, 1]) {
    const reach = drumHalf(keys[0] + 0.2) - 0.04;
    bankPanel(faces, into.bezel, ...(s > 0 ? [1.23, reach] : [-reach, -1.23]), keys[0], keys[0] + 0.2, 0.04, CELL.amber + 1 + s);
  }
  const petroScreen = panelScreen(zone, small.w, small.h, (pen, w, h) => petroFace(pen, w, h), [-0.5, small.y, BANK + 0.056]);
  const fugeScreen = panelScreen(zone, small.w, small.h, (pen, w, h) => fugeFace(pen, w, h), [0.5, small.y, BANK + 0.056]);
  for (const x of [-0.5, 0.5]) cube(into.bezel, small.w + 0.06, small.h + 0.06, 0.05, x, small.y, BANK + 0.025, ['-w']);
  [[TOP + 0.03, TOP + 0.24, [-0.86, -0.43, 0, 0.43, 0.86]], [TOP + 0.26, TOP + 0.42, [-0.48, 0, 0.48]]].forEach(([y0, y1, xs], j) => {
    for (let i = 0; i + 1 < xs.length; i += 1) bankPanel(faces, into.bezel, xs[i] + 0.01, xs[i + 1] - 0.01, y0, y1, 0.035, CELL.amber + ((i + j * 3) % 8), far);
  });

  // The flight console's top: the course keys, the aft camera, the range chart, the two POWER
  // TRANSFER panels and their buttons, the READY panel; the keyboard along its front edge, and the
  // lamp that blinks as a reply goes.
  const S = SLOPE / 2;
  const onDesk = (x, w, k = null) => flatPanel(faces, into.bezel, deskAt(x, S), RIGHT, UPHILL, w, 0.34, 0.02, k);
  const px = LAYOUT.power.at[0];
  onDesk(-0.97, 0.5, CELL.course);
  onDesk(-0.42, 0.5);
  onDesk(0.1, 0.46);
  onDesk(px, POWER.w + 0.03);
  onDesk(1.07, 0.3);
  const aft = camera(zone, 0.44, 0.3, deskAt(-0.42, S, 0.024), 'hm-aft-camera', TILT, ['HULL AFT', 'EXT.2']);
  aft.userData.view = 'aft';
  const range = panelScreen(zone, 0.42, 0.3, (pen, w, h) => rangeFace(pen, w, h), deskAt(0.1, S, 0.024), { rx: -TILT });
  panelScreen(zone, POWER.w, POWER.h, powerFace, deskAt(px, S, 0.024), { rx: -TILT });
  panelScreen(zone, 0.26, 0.3, readyFace, deskAt(1.07, S, 0.024), { rx: -TILT });
  for (const side of [0, 0.5]) {
    for (let row = 0; row < POWER.rows; row += 1) {
      for (let col = 0; col < POWER.cols; col += 1) {
        const [u, v] = buttonAt(side, row, col);
        const base = deskAt(px + (u - 0.5) * POWER.w, S + (0.5 - v) * POWER.h, 0.024);
        rod(into.dark, base, add(base, FACING, 0.014), 0.012, 8);
        cap(into.dark, add(base, FACING, 0.014), FACING, 0.012, 8);
      }
    }
  }
  const tray = [-0.15, D.low - 0.03, D.front + 0.0575];
  cube(into.bezel, 0.98, 0.04, 0.055, tray[0], tray[1] - 0.02, tray[2], ['+v']);
  flatPanel(faces, into.bezel, tray, RIGHT, [0, 0, -1], 0.84, 0.05, 0.004, CELL.keyboard);
  const sent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), new THREE.MeshBasicMaterial({ color: LAMPS.green, toneMapped: false }));
  sent.position.set(tray[0] + 0.45, tray[1] + 0.006, tray[2]);
  sent.visible = false;
  zone.add(sent);

  // MISSION, set into the -x console wall in its housing, facing in, a lip round it.
  const [mx, my, mz] = LAYOUT.monitor;
  const board = panelScreen(zone, 0.62, 0.42, (pen, w, h) => mission(pen, w, h), [mx + 0.005, my, mz], { ry: PI / 2 });
  board.name = 'hm-mission';
  cube(into.bezel, 0.17, 0.5, 0.7, mx - 0.085, my, mz);
  for (const [h, d, y, z] of [[0.04, 0.7, 0.23, 0], [0.04, 0.7, -0.23, 0], [0.42, 0.04, 0, 0.33], [0.42, 0.04, 0, -0.33]]) cube(into.bezel, 0.03, h, d, mx + 0.015, my + y, mz + z);

  // The round port at the pilot's right hand, over Rocky's pod, on an arm off the ring frame.
  const [ox, oy, oz] = LAYOUT.port;
  const port = sign(zone, 0.44, 0.44, (pen, w, h) => portFace(pen, w, h), { x: ox, y: oy, z: oz, ry: -PI / 2, ppm: 400, transparent: true, fog: false });
  rod(into.dark, [ox + 0.004, oy, oz], [ox + 0.09, oy, oz], 0.21, 20);
  const wallX = Math.sqrt((R - RING.deep) ** 2 - (oy - AX) ** 2);
  cube(into.bezel, wallX - ox - 0.09, 0.07, 0.07, (wallX + ox + 0.09) / 2, oy, oz);
  cube(into.dark, 0.09, 0.11, 0.11, ox + 0.12, oy, oz);

  // The boxy screen on its arm from the overhead (20), over the pod, turned down to the chair.
  const root = onDrum(2.35, R - RING.deep, RINGS[2]);
  const held = [0.7, 21.86, RINGS[2]];
  link(into.bezel, root, add(held, [0.04, 0, 0]), 0.07, 0.07);
  flatPanel(faces, into.bezel, held, [0, 0, 1], unit([-0.3, 1, 0]), 0.36, 0.22, 0.05, 3);

  // The chair and its stick; Rocky's pod on its mount beside it.
  chair(into, LAYOUT.chair);
  const lever = stick(zone, mats);
  const [qx, qy, qz] = LAYOUT.pod.at;
  const hold = Y + 0.12 + LAYOUT.pod.r;
  pod(zone, [qx, hold, qz], LAYOUT.pod.r, mats, { name: 'hm-control-pod' });
  rocky(into, [qx, qz], hold - 0.06, { s: 1.25, floor: hold - LAYOUT.pod.r + 0.06 });
  cube(into.dark, 0.5, 0.03, 0.5, qx, Y + 0.015, qz);
  rod(into.dark, [qx, Y + 0.03, qz], [qx, Y + 0.15, qz], 0.06, 10);
  const cradle = Math.sqrt(LAYOUT.pod.r ** 2 - 0.3 ** 2);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.4;
    rod(into.rib, [qx, Y + 0.15, qz], [qx + cradle * Math.sin(a), hold - 0.3, qz + cradle * Math.cos(a)], 0.018, 6);
  }
  pipe(into.rib, [...circle(cradle, 12, [qx, qz]), [qx, qz + cradle]].map(([x, z]) => [x, hold - 0.3, z]), 0.014, 5);
  meshes(zone, into, mats, 'control');
  mesh(zone, faces, panelMaterial(), 'hm-control-panels');

  // What the controls are worked by.
  const [cx, , cz] = LAYOUT.chair;
  const chairBox = hitBox(zone, 'hm-chair', 0.62, 1.3, 0.62, cx, Y + 0.65, cz);
  hitBox(zone, 'hm-throttle', 0.16, 0.32, 0.16, LAYOUT.stick[0], Y + 0.8, LAYOUT.stick[2]);
  hitBox(zone, 'hm-nav-key', 0.5, 0.16, 0.34, ...deskAt(-0.97, S, 0.04));
  hitBox(zone, 'hm-keyboard', 1.0, 0.12, 0.16, ...tray);
  hitBox(zone, 'hm-beetles', POWER.w, 0.16, 0.34, ...deskAt(px, S, 0.04));
  hitBox(zone, 'hm-petrovascope', small.w + 0.04, small.h + 0.04, 0.1, -0.5, small.y, BANK + 0.06);
  hitBox(zone, 'hm-centrifuge', small.w + 0.04, small.h + 0.04, 0.1, 0.5, small.y, BANK + 0.06);
  hitBox(zone, 'hm-well-control', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);

  // Two dim lamps: the bank's green glow over the flight console, and the warm lamp in the overhead
  // by the hatch, behind its diffuser. The room is lit by its screens and keys.
  const [[fx, fz], [bx, bz]] = LAYOUT.lamps.control;
  const lights = [
    lamp(zone, [fx, TOP + 0.05, fz], '#A8F0C8', { power: 1.1, distance: 4.5, lens: false }),
    lamp(zone, [bx, AX + R - 0.16, bz], LAMPS.warm, { power: 1.4, distance: 5, lens: false }),
  ];
  for (const light of lights) light.userData.rest = light.position.toArray();

  return {
    chairBox, board, lights, lever, nav, range, port, sent, petroScreen, fugeScreen,
    bank: { forward, forwardHeld: twinScreen(forward), aft, aftHeld: twinScreen(aft) },
    now: 0, last: null, phase: 'docked', sat: false, satAt: -Infinity,
    thrown: 0, thrownAt: -Infinity, navKey: -Infinity, homeward: false, wasOrbit: false,
    beetle: { count: 0, at: -Infinity },
    petro: { count: 0, at: -Infinity, sys: false },
    fuge: { count: 0, k: 0, mode: 'locked', flash: -Infinity, word: '', turn: 0 },
  };
}

///////////////
// Controls
///////////////

// Whether a press is new: the screens' controls count their presses.
const fresh = (own, key, state) => {
  if (!own || own[key].count === state.count) return false;
  own[key].count = state.count;
  return true;
};

export const controls = [
  {
    id: 'pilot',
    part: 'hm-chair',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's chair: sit",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
    move: (p, own) => {
      if (!own) return;
      own.sat = true;
      own.satAt = own.now;
    },
  },
  {
    id: 'drives',
    part: 'hm-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Spin drives: burn',
    seconds: 1.2,
    move: (p, own) => {
      if (!own) return;
      own.thrown = p;
      own.thrownAt = own.now;
    },
  },
  {
    id: 'home',
    part: 'hm-nav-key',
    kind: 'button',
    act: 'home',
    label: 'Navigation: course for Sol',
    seconds: 0.4,
    move: (p, own) => {
      if (!own) return;
      own.navKey = own.now;
      if (own.phase !== 'docked') own.homeward = true;
    },
  },
  { id: 'mission', part: 'hm-mission', kind: 'screen', act: 'sessions', label: 'Mission: the sessions' },
  {
    id: 'reply',
    part: 'hm-keyboard',
    kind: 'button',
    act: 'reply',
    label: 'Keyboard: reply',
    seconds: 0.6,
    move: (p, own) => {
      if (own?.sent) own.sent.visible = p < 1 && Math.floor(p * 6) % 2 === 0;
    },
  },
  {
    id: 'beetles',
    part: 'hm-beetles',
    kind: 'button',
    label: 'Beetles: arm the next and launch',
    seconds: 0.3,
    move: (p, own, state) => {
      if (fresh(own, 'beetle', state)) own.beetle.at = own.now;
    },
  },
  {
    id: 'petrovascope',
    part: 'hm-petrovascope',
    kind: 'screen',
    label: 'Petrovascope: Sol or the system',
    seconds: 0.3,
    move: (p, own, state) => {
      if (!fresh(own, 'petro', state)) return;
      own.petro.sys = !own.petro.sys;
      own.petro.at = own.now;
    },
  },
  {
    id: 'centrifuge',
    part: 'hm-centrifuge',
    kind: 'screen',
    label: 'Centrifuge: spin up or down',
    seconds: 0.3,
    move: (p, own, state) => {
      if (!fresh(own, 'fuge', state)) return;
      const f = own.fuge;
      if (own.phase !== 'orbit') {
        f.flash = own.now;
        f.word = own.phase === 'docked' ? 'LOCKED: ON BERTH' : 'LOCKED: UNDER THRUST';
        return;
      }
      f.mode = f.mode === 'up' ? 'down' : 'up';
    },
  },
  { id: 'ladder-down-lab', part: 'hm-well-control', kind: 'ladder', act: 'go', label: 'Ladder: down to the lab', to: LADDER(DECKS.lab, DECKS.control).down },
];

///////////////
// Every frame
///////////////

// The Beetles' states, `e` seconds after the last was armed by the `count`th press: those before it
// away, it loaded, launched and running off the chart, the rest stowed; every fifth press stows all.
export function beetleStates(count, e) {
  const n = count % 5;
  const states = BEETLES.map((_, i) => (i < n - 1 ? 'AWAY' : 'STOWED'));
  if (n === 0) return { states, dot: null, cover: false, firing: false };
  states[n - 1] = e < LOAD ? 'LOADED' : e < RUN ? 'LAUNCH' : 'AWAY';
  return { states, dot: e >= FIRE && e < RUN ? (e - FIRE) / (RUN - FIRE) : null, cover: e < RUN, firing: e >= LOAD && e < RUN };
}

// Every frame: the cameras aimed (out of the side on the berth, out of the nose once she flies) and
// held between pictures; the screens as their controls leave them (the course, the Beetles' run,
// the Petrovascope, the centrifuge, the port); MISSION by the sessions; the centrifuge's spin with
// the lamps swaying a touch with it; the stick thrown and settling back; and the chair put out of
// the pointer's reach while it is sat in.
export function idle(t, own, drive = {}) {
  if (!own?.bank) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  own.phase = phase;
  if (phase === 'orbit') own.wasOrbit = true;
  if (phase === 'docked') {
    own.homeward = false;
    own.wasOrbit = false;
  } else if (own.wasOrbit && phase !== 'orbit') own.homeward = true;

  // The cameras. While the hangar is in the picture each takes a new picture only HOLD times a
  // second, the two staggered; out in the burn and in orbit the forward one takes one every frame.
  const nose = phase !== 'docked';
  const away = phase === 'jump' || phase === 'orbit' || (phase === 'drop' && !own.homeward);
  Object.assign(CAMERA, nose ? CAMERAS.nose : CAMERAS.side);
  holdScreen(own.bank.forward, own.bank.forwardHeld, t, away ? Infinity : nose ? HOLD.flight : HOLD.berth);
  holdScreen(own.bank.aft, own.bank.aftHeld, t, nose ? HOLD.flight : HOLD.berth, 0.5);

  // MISSION: the space's sessions, listed while the monitor shows them.
  const listing = (drive.screen ?? 'idle') !== 'idle';
  const sessions = drive.sessions ?? [];
  const seen = JSON.stringify([listing, !!drive.empty, sessions.map((s) => [s.key, s.name, s.status])]);
  repaint(own.board, seen, (pen, w, h) => mission(pen, w, h, { sessions, empty: !!drive.empty, listing }));

  // The screens the controls change: the course, the Beetles' run, the Petrovascope, the port.
  const flash = t - own.navKey < 1.2;
  repaint(own.nav, `${own.homeward}|${flash}`, (pen, w, h) => navFace(pen, w, h, { homeward: own.homeward, flash }));
  const run = beetleStates(own.beetle.count, t - own.beetle.at);
  const dot = run.dot === null ? null : Math.round(run.dot * 40) / 40;
  repaint(own.range, `${run.states.join()}|${dot}`, (pen, w, h) => rangeFace(pen, w, h, { states: run.states, dot }));
  repaint(own.petroScreen, `${own.petro.sys}`, (pen, w, h) => petroFace(pen, w, h, { sys: own.petro.sys }));
  repaint(own.port, `${phase === 'orbit'}`, (pen, w, h) => portFace(pen, w, h, { orbit: phase === 'orbit' }));

  // The centrifuge: it spins up in orbit only, and comes down by itself once the ship leaves orbit.
  const f = own.fuge;
  if (phase !== 'orbit' && f.k > 0) f.mode = 'down';
  if (f.mode === 'up') f.k = clamp(f.k + dt / SPIN);
  else if (f.mode === 'down') f.k = clamp(f.k - (dt / SPIN) * (phase === 'orbit' ? 1.5 : 4));
  if (f.mode === 'down' && f.k === 0) f.mode = 'locked';
  const spin = ease(0.72, 1, f.k);
  f.turn = (f.turn + dt * 6 * f.k) % TAU;
  const warn = t - f.flash < 2;
  const word = warn ? f.word : f.mode === 'up' ? (f.k === 1 ? 'FULL SPIN' : 'SPIN UP') : f.mode === 'down' ? 'SPIN DOWN' : 'LOCKED';
  const turn = Math.round(f.turn * 8) / 8;
  repaint(own.fugeScreen, `${Math.round(f.k * 50)}|${turn}|${word}`, (pen, w, h) => fugeFace(pen, w, h, { k: f.k, turn, word, warn }));
  own.lights.forEach((light, i) => {
    const [x, y, z] = light.userData.rest;
    const sway = 0.06 * spin * Math.sin(t * 0.9 + i);
    light.position.set(x + sway, y, z + 0.5 * sway);
  });

  // The stick: thrown forward as the drives are, easing back once they are lit.
  own.lever.rotation.x = -0.32 * own.thrown * (1 - ease(1.6, 3.2, t - own.thrownAt));

  // The chair's handle is put out of the pointer's reach while it is sat in.
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = false;
  own.chairBox.visible = !(own.sat && drive.seated);
}

export function cockpit() {
  return {};
}
