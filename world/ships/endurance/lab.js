// The command module (module 6, opposite the spoke): its flight deck, the grey quilted room with
// its wall of monitors over the pale-blue desk, the rack of white drawers, white bags netted to the walls, the blue seats under
// the windows and the flat screen on its arm that shows the outside camera (32, 33, 34, 35); and
// beyond it the comms room, brown quilted padding round the console bay, its CRT, and the seat
// where the messages from home are watched and a reply recorded (30, 31).
//
// The flight deck: on its aft wall the monitor wall, about eight green-cyan screens in grey bezels in two
// rows among switch panels and white modules, over the long pale-blue desk with its white top
// folded out on a leg; the flat screen on its arm; the rack of eight white labelled drawers. Its fore
// wall is the teal quilted seating side: rounded-square panels in two rows, windows over hatch covers
// with a blue diagonal bar, the two blue seats with white bags strapped over them, the small grey
// panel with its meter over a grille, the blue-framed panel of round gauges over the white table,
// and three small lit square windows in a column. Its end walls carry white bags under a net, and
// oval lamps light it from the ceiling.
//
// The comms room: brown quilted padding set with rounded-square windows in white frames; on its
// aft wall the tall white console bay, a panel of warm yellow lamps over the camera and the CRT that
// shows the sessions, the rack of knobs, the rack with its two analogue meters and red lamps, the
// keyboards and the RECORD key; before it the grey seat with a white bag strapped to its back.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, basic, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, COMMS, ROOMS, OPENINGS, RZ, AFT_SEAT } from './plan.js';
import {
  COLOURS, LAMPS, FACE, hash, bin, quad, cube, rod, meshes, plate, wall, rounded, openingHole, hatchRim, band, reveal,
  onWall, roundWindow, bag, lamp, fill, gate, twinScreen, holdScreen, surfaces, hitBox, STATE, WORD, EMPTY, ranked, sessionKey, blink,
} from './kit.js';

export const AREAS = ALL.lab;
export const DOORWAYS = WAYS.lab;

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

///////////////
// Measures
///////////////

const Y0 = ROOMS.lab.floor;      // both rooms' floor
const Y1 = ROOMS.lab.ceiling;    // and ceiling
const [AFT, FORE] = RZ;          // the aft wall and the fore wall
const H = (h) => Y0 + h;         // a height over the floor

// The flight deck's aft wall: the monitor wall over the desk, inside the plan's block by the clearance the
// eye keeps at its height; the rack of drawers in its block; the flat screen on its arm.
const MON = { x: [-29.25, -26.15], low: 0.86, high: 2.34, rows: [[0.86, 1.4], [1.42, 1.96], [1.98, 2.34]] };
const DESK = { x: [-29.38, -26.02], top: 0.8, front: 0.98, fold: { x: [-27.25, -26.25], top: 0.73, out: 1.12 } };
const RACK = { x: [-23.5, -22.7], z: [AFT + 0.05, AFT + 0.5], top: 1.3 };
const SCREEN = { at: [LAYOUT.screen[0], LAYOUT.screen[1], AFT + 0.11], w: 0.8, h: 0.5 };

// The flight deck's fore wall, the teal quilted seating side, along x: the columns of panels (a window over
// a hatch cover), the column of three small lit windows, the gauge panel over the white table.
const PANEL = { w: 0.62, h: 0.52, r: 0.12, frame: 0.1, upper: 1.98, lower: 1.18 };
const COLUMNS = [-28.75, -26.85, -26, -24.35];
const SMALL = { x: -29.55, ys: [1.1, 1.45, 1.8], side: 0.24 };
const GAUGES = { x: -23.1, low: 1.05, high: 1.85, wide: 0.86, deep: 0.1 };
const METER = COLUMNS[1];       // the small grey meter panel and the grille under this column
const DUFFEL = COLUMNS[2];      // the duffel strapped on the floor under this one

// The comms room's console bay on the aft wall, inside the plan's block by the eye's clearance:
// its two white cheeks, and in between, from the top, the lamp panel, the camera, the CRT, the rack
// of knobs, the rack of meters, the keyboard shelf, the cabinet.
const BAY = { x: [-32.64, -31.36], cheek: 0.07, deep: 0.92, top: 2.18 };
const CRT = { at: LAYOUT.monitor, w: 0.5, h: 0.38 };
const KEY = LAYOUT.record;

// The comms room's windows: two on the aft wall beside the bay, six on its far end wall, six on its
// fore wall, each [wall, along, up].
const WIN = { w: 0.6, h: 0.5, r: 0.12, frame: 0.1 };
const COMMS_WINDOWS = [
  ...[1.95, 1.15].map((y) => ['-z', -33.45, y]),
  ...[1.75, 3.2, 4.65].flatMap((z) => [['-x', z, 1.95], ['-x', z, 1.15]]),
  ...[-33.3, -32, -30.7].flatMap((x) => [['+z', x, 1.95], ['+z', x, 1.15]]),
];

///////////////
// Small makers
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One triangle, wound to face `facing`.
function tri(into, a, b, c, facing) {
  const order = dot(cross(sub(b, a), sub(c, a)), facing) >= 0 ? [a, b, c] : [a, c, b];
  const l = Math.hypot(...facing) || 1;
  for (const p of order) {
    into.position.push(...p);
    into.normal.push(facing[0] / l, facing[1] / l, facing[2] / l);
    into.uv.push(0, 0);
  }
}

// A flat piece cut to an outline of [a, y] pairs, placed in 3D by `at(a, y)`, facing `n`.
function face(into, outline, at, n) {
  const points = outline.map(([a, y]) => at(a, y));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline.map(([a, y]) => new THREE.Vector2(a, y)), [])) tri(into, points[i], points[j], points[k], n);
}

// The edge of a flat piece cut to an outline, from at(a, y, 0) to at(a, y, deep), facing out from
// its middle: the side of a lamp's surround.
function skirt(into, outline, at, deep, middle) {
  outline.forEach(([a0, y0], i) => {
    const [a1, y1] = outline[(i + 1) % outline.length];
    const out = sub(at((a0 + a1) / 2, (y0 + y1) / 2, 0), at(middle[0], middle[1], 0));
    quad(into, [at(a0, y0, 0), at(a1, y1, 0), at(a1, y1, deep), at(a0, y0, deep)], out);
  });
}

// An oval about [a, y], `rx` by `ry`, round once.
const oval = (a, y, rx, ry, steps = 20) => Array.from({ length: steps }, (_, i) => [a + rx * Math.cos((i / steps) * TAU), y + ry * Math.sin((i / steps) * TAU)]);

// A rounded square's outline drawn in from every side by `k` metres: its inset edge.
const inset = (a, y, w, h, r, k) => rounded(a, y, w - 2 * k, h - 2 * k, Math.max(0.01, r - k));

// A picture `w` by `h` metres about c, facing n, its top toward `up`: one quad of a sheet, its uv
// the cell `rect` [u0, v0, u1, v1].
function stick(into, rect, c, n, w, h, up = [0, 1, 0]) {
  const r = cross(up, n);
  const corner = (sa, sb) => [0, 1, 2].map((k) => c[k] + (r[k] * sa * w) / 2 + (up[k] * sb * h) / 2);
  const [u0, v0, u1, v1] = rect;
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A box from corner a to corner b, square to the room, with the faces in `skip` left off.
const span = (into, [x0, y0, z0], [x1, y1, z1], skip = []) => cube(into, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, skip);

// A box's size [w, h, d] for one standing against wall `side`: its width along the wall.
const sizeOn = (side, w, h, d) => (side[1] === 'z' ? [w, h, d] : [d, h, w]);

// Every window pane of a zone joined into one mesh, an opening onto outside drawn in one call.
function joinPanes(zone, panes, name) {
  if (!panes.length) return null;
  const position = [];
  const normal = [];
  for (const pane of panes) {
    const g = pane.geometry.index ? pane.geometry.toNonIndexed() : pane.geometry;
    position.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
    zone.remove(pane);
    if (g !== pane.geometry) g.dispose();
    pane.geometry.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2));
  geometry.computeBoundingSphere();
  const joined = new THREE.Mesh(geometry, panes[0].material);
  joined.userData.outside = 'window';
  joined.userData.panes = panes.length;
  joined.name = name;
  zone.add(joined);
  return joined;
}

///////////////
// Sheets: the faces of instruments, screens and labels
///////////////

// Many small pictures drawn once into one canvas, each a cell, so every face that shows one is a
// quad of one heap: the lit faces (screens, panels, lamps) in one sheet that glows, the printed ones
// (labels, notices, keys) in one lit by the room. Cells are packed in rows, tallest first.
function sheet(size, cells) {
  const rects = {};
  const pad = 4;
  let [x, y, row] = [pad, pad, 0];
  for (const [name, cell] of Object.entries(cells).sort((a, b) => b[1].h - a[1].h)) {
    if (x + cell.w + pad > size) [x, y, row] = [pad, y + row + pad, 0];
    rects[name] = { x, y, w: cell.w, h: cell.h };
    x += cell.w + pad;
    row = Math.max(row, cell.h);
  }
  if (y + row > size) throw new Error(`lab.js: the sheet of ${Object.keys(cells).length} cells needs more than ${size} px`);
  const texture = canvasTex(size, size, (pen) => {
    pen.fillStyle = '#202326';
    pen.fillRect(0, 0, size, size);
    for (const [name, r] of Object.entries(rects)) {
      pen.save();
      pen.translate(r.x, r.y);
      pen.beginPath();
      pen.rect(0, 0, r.w, r.h);
      pen.clip();
      cells[name].draw(pen, r.w, r.h);
      pen.restore();
    }
  });
  const uv = (name) => {
    const r = rects[name];
    return [r.x / size, 1 - (r.y + r.h) / size, (r.x + r.w) / size, 1 - r.y / size];
  };
  return { texture, uv };
}

// Words in the ship's narrow face, never wider than `max` pixels.
function say(pen, words, x, y, size, ink, { align = 'center', weight = 700, max = Infinity, track = '1px' } = {}) {
  pen.fillStyle = ink;
  pen.font = `${weight} ${Math.max(6, Math.round(size))}px ${FACE}`;
  pen.letterSpacing = track;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  if (Number.isFinite(max)) pen.fillText(words, x, y, max);
  else pen.fillText(words, x, y);
}
function circle(pen, x, y, r, fillStyle, stroke = null, width = 1) {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  if (fillStyle) {
    pen.fillStyle = fillStyle;
    pen.fill();
  }
  if (stroke) {
    pen.strokeStyle = stroke;
    pen.lineWidth = width;
    pen.stroke();
  }
}
function line(pen, points, stroke, width = 1) {
  pen.strokeStyle = stroke;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

// The flight deck's monitors: green-cyan pictures on near black, each a different readout (32).
const CYAN = '#5FD6E8';
const MINT = '#8BE3C6';
const PALE = '#D2F4EE';
function monitor(kind, seed) {
  return (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0A2E33');
    g.addColorStop(1, '#05191D');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(95, 214, 232, 0.05)';
    for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
    const k = h / 100;
    say(pen, ['ORBIT', 'NAV', 'TELEMETRY', 'SIGNAL', 'SCAN', 'SYSTEMS', 'TRAJECTORY', 'LOG'][seed % 8], w * 0.06, 8 * k, 8 * k, MINT, { align: 'left', max: w * 0.5 });
    say(pen, `${(seed * 37 + 112) % 1000}.${seed % 10}`, w * 0.94, 8 * k, 8 * k, CYAN, { align: 'right', max: w * 0.4 });
    line(pen, [[w * 0.05, 15 * k], [w * 0.95, 15 * k]], 'rgba(139, 227, 198, 0.5)', Math.max(1, k * 0.6));
    const cx = w / 2;
    const cy = h * 0.58;
    const R = Math.min(w * 0.34, h * 0.36);
    if (kind === 'globe') {
      circle(pen, cx, cy, R, 'rgba(95, 214, 232, 0.14)', CYAN, k * 1.2);
      for (const f of [0.35, 0.7]) {
        pen.beginPath();
        pen.ellipse(cx, cy, R * f, R, 0, 0, TAU);
        pen.stroke();
        pen.beginPath();
        pen.ellipse(cx, cy, R, R * f, 0, 0, TAU);
        pen.stroke();
      }
      circle(pen, cx + R * 0.4, cy - R * 0.3, k * 2.5, PALE);
    } else if (kind === 'ring') {
      circle(pen, cx, cy, R, null, CYAN, k * 1.8);
      circle(pen, cx, cy, R * 0.55, null, 'rgba(95, 214, 232, 0.5)', k * 0.8);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        pen.fillStyle = i % 3 === 1 ? PALE : MINT;
        pen.fillRect(cx + Math.cos(a) * R - k * 3.5, cy + Math.sin(a) * R - k * 3.5, k * 7, k * 7);
      }
      circle(pen, cx, cy, k * 4, PALE);
    } else if (kind === 'bars') {
      for (let i = 0; i < 9; i += 1) {
        const v = 0.25 + 0.7 * hash(seed * 13 + i);
        pen.fillStyle = i % 4 === 2 ? PALE : MINT;
        pen.fillRect(w * (0.08 + i * 0.095), h * 0.92 - v * h * 0.6, w * 0.06, v * h * 0.6);
      }
    } else if (kind === 'trace') {
      for (const [row, ink] of [[0.4, CYAN], [0.66, MINT], [0.88, PALE]]) {
        const points = [];
        for (let i = 0; i <= 60; i += 1) points.push([w * (0.05 + (0.9 * i) / 60), h * row + h * 0.07 * Math.sin(i * (0.4 + row) + seed) * Math.exp(-(((i - 30) / 22) ** 2))]);
        line(pen, points, ink, k * 1.1);
      }
    } else if (kind === 'scope') {
      for (const f of [1, 0.66, 0.33]) circle(pen, cx, cy, R * f, null, 'rgba(95, 214, 232, 0.7)', k * 0.9);
      line(pen, [[cx - R, cy], [cx + R, cy]], 'rgba(95, 214, 232, 0.4)', k * 0.6);
      line(pen, [[cx, cy - R], [cx, cy + R]], 'rgba(95, 214, 232, 0.4)', k * 0.6);
      line(pen, [[cx, cy], [cx + R * 0.8, cy - R * 0.6]], PALE, k * 1.4);
      for (let i = 0; i < 5; i += 1) circle(pen, cx + R * (hash(seed + i) - 0.5) * 1.4, cy + R * (hash(seed + i * 7) - 0.5) * 1.4, k * 2, MINT);
    } else if (kind === 'table') {
      for (let i = 0; i < 6; i += 1) {
        say(pen, ['O2', 'CO2', 'H2O', 'N2', 'PWR', 'TEMP'][i], w * 0.08, h * (0.3 + i * 0.11), 8 * k, MINT, { align: 'left', max: w * 0.3 });
        say(pen, `${Math.round(hash(seed * 5 + i) * 900 + 100)}`, w * 0.92, h * (0.3 + i * 0.11), 8 * k, PALE, { align: 'right', max: w * 0.3 });
        pen.fillStyle = 'rgba(95, 214, 232, 0.45)';
        pen.fillRect(w * 0.4, h * (0.3 + i * 0.11) - k * 2, w * 0.3 * hash(seed + i * 3), k * 4);
      }
    } else if (kind === 'orbit') {
      pen.strokeStyle = CYAN;
      pen.lineWidth = k * 1.2;
      pen.beginPath();
      pen.ellipse(cx, cy, R * 1.25, R * 0.6, -0.3, 0, TAU);
      pen.stroke();
      circle(pen, cx - R * 0.3, cy + R * 0.05, R * 0.28, 'rgba(139, 227, 198, 0.35)', MINT, k);
      circle(pen, cx + R * 1.0, cy - R * 0.4, k * 3, PALE);
    } else {
      for (let i = 0; i <= 6; i += 1) {
        line(pen, [[w * (0.06 + i * 0.147), h * 0.22], [w * (0.06 + i * 0.147), h * 0.94]], 'rgba(95, 214, 232, 0.3)', 1);
        line(pen, [[w * 0.06, h * (0.22 + i * 0.12)], [w * 0.94, h * (0.22 + i * 0.12)]], 'rgba(95, 214, 232, 0.3)', 1);
      }
      const points = [];
      for (let i = 0; i <= 30; i += 1) points.push([w * (0.08 + (0.84 * i) / 30), h * (0.85 - 0.55 * (i / 30) ** 1.6)]);
      line(pen, points, PALE, k * 1.2);
    }
  };
}

// A panel of small switches and lamps on black, rows of toggles each under a white label strip (32).
function switches(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#16191C';
    pen.fillRect(0, 0, w, h);
    const rows = Math.max(3, Math.round(h / 40));
    const cols = Math.max(3, Math.round(w / 22));
    for (let r = 0; r < rows; r += 1) {
      const y = (h * (r + 0.5)) / rows;
      pen.fillStyle = '#C9CCC8';
      pen.fillRect(w * 0.06, y - h / rows / 2 + 3, w * 0.88, Math.max(2, h / rows / 7));
      for (let c = 0; c < cols; c += 1) {
        const x = (w * (c + 0.5)) / cols;
        const v = hash(seed * 31 + r * 7 + c);
        if (v < 0.55) {
          pen.fillStyle = '#5A5F64';
          pen.fillRect(x - 3, y - 2, 6, 10);
          pen.fillStyle = '#E8EAE6';
          pen.fillRect(x - 1.5, y - 7, 3, 9);
        } else if (v < 0.8) {
          circle(pen, x, y + 2, 3.2, ['#EAF7F0', '#9FE0C0', '#E8A33A'][Math.floor(v * 30) % 3]);
        } else {
          pen.fillStyle = '#EAEDEA';
          pen.fillRect(x - 5, y - 4, 10, 9);
          pen.fillStyle = '#2A2E32';
          pen.fillRect(x - 3, y - 2, 6, 5);
        }
      }
    }
  };
}

// The blue-framed panel of round gauges over the white table (34): white dials with black ticks and
// needles in rows, small lamps, switches and labels on grey.
function gauges(pen, w, h) {
  pen.fillStyle = '#5B656E';
  pen.fillRect(0, 0, w, h);
  const k = w / 100;
  pen.fillStyle = '#1E2328';
  pen.fillRect(k * 3, k * 3, w - k * 6, k * 9);
  say(pen, 'ENVIRONMENTAL CONTROL', w / 2, k * 7.5, k * 5, '#E6E8E4', { max: w * 0.88 });
  const dials = [[18, 28, 9], [40, 28, 9], [62, 28, 7], [82, 30, 8], [16, 55, 7], [34, 55, 7], [52, 55, 7], [70, 55, 7], [88, 55, 6], [22, 80, 8], [44, 80, 8], [68, 80, 6], [86, 80, 6]];
  dials.forEach(([x, y, r], i) => {
    circle(pen, x * k, y * k, (r + 1.4) * k, '#2A2F34');
    circle(pen, x * k, y * k, r * k, '#E4E6DF');
    for (let t = 0; t < 10; t += 1) {
      const a = PI * 0.75 + (t / 9) * PI * 1.5;
      line(pen, [[x * k + Math.cos(a) * r * k * 0.78, y * k + Math.sin(a) * r * k * 0.78], [x * k + Math.cos(a) * r * k * 0.95, y * k + Math.sin(a) * r * k * 0.95]], '#1C1F23', Math.max(1, k * 0.4));
    }
    const a = PI * 0.75 + hash(i * 11) * PI * 1.5;
    line(pen, [[x * k, y * k], [x * k + Math.cos(a) * r * k * 0.8, y * k + Math.sin(a) * r * k * 0.8]], '#B8322A', Math.max(1, k * 0.6));
    circle(pen, x * k, y * k, k * 0.9, '#1C1F23');
  });
  for (let i = 0; i < 7; i += 1) circle(pen, (10 + i * 13) * k, 93 * k, k * 1.6, ['#E8A33A', '#9FE0C0', '#3A3D40', '#D9432F', '#3A3D40', '#E8A33A', '#9FE0C0'][i]);
}

// The small grey panel under the windows (34): a meter, three knobs and an amber lamp.
function meterPanel(pen, w, h) {
  pen.fillStyle = '#80868A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E8E6DE';
  pen.fillRect(w * 0.08, h * 0.18, w * 0.26, h * 0.64);
  line(pen, [[w * 0.21, h * 0.78], [w * 0.27, h * 0.3]], '#1C1F23', 2);
  for (let i = 0; i < 3; i += 1) circle(pen, w * (0.46 + i * 0.13), h * 0.6, h * 0.15, '#24282C', '#ADB2B5', 1.5);
  circle(pen, w * 0.88, h * 0.45, h * 0.13, '#FFC861');
  say(pen, 'CABIN', w * 0.59, h * 0.22, h * 0.17, '#1C1F23', { max: w * 0.36 });
}

// The lamp strip on the unit over the drawers (32): a row of small yellow lamps on grey.
function unitLamps(pen, w, h) {
  pen.fillStyle = '#5E6367';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = hash(i * 3 + 1) < 0.7 ? '#FFC861' : '#4A3E22';
    pen.fillRect(w * (0.05 + i * 0.07), h * 0.32, w * 0.04, h * 0.36);
  }
  for (let i = 0; i < 3; i += 1) circle(pen, w * (0.8 + i * 0.065), h * 0.5, h * 0.16, '#22262A', '#B8BCBF', 1);
}

// The comms console's lamp panel (30, 31): a grid of four rows of eight square lamps, about twenty
// lit warm yellow, the rest dark.
const LIT = [0, 2, 3, 5, 7, 8, 9, 12, 13, 14, 17, 19, 20, 22, 24, 25, 27, 28, 30, 31];
function lampGrid(pen, w, h) {
  pen.fillStyle = '#17140F';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [8, 4];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const [x, y, cw, ch] = [(w * (c + 0.18)) / cols, (h * (r + 0.2)) / rows, (w * 0.64) / cols, (h * 0.6) / rows];
      if (LIT.includes(r * cols + c)) {
        pen.shadowColor = 'rgba(255, 200, 97, 0.9)';
        pen.shadowBlur = ch * 0.6;
        pen.fillStyle = '#FFE2A0';
        pen.fillRect(x, y, cw, ch);
        pen.shadowBlur = 0;
      } else {
        pen.fillStyle = '#3B3324';
        pen.fillRect(x, y, cw, ch);
      }
    }
  }
}

// The rack of knobs under the CRT (30, 31): dark, labels over the knobs' places, two red lamps.
function knobRack(pen, w, h) {
  pen.fillStyle = '#2B3034';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6A7076';
  pen.lineWidth = 2;
  pen.strokeRect(2, 2, w - 4, h - 4);
  ['GAIN', 'TONE', 'LEVEL', 'BAL', 'SQL', 'CH'].forEach((label, i) => {
    say(pen, label, w * (0.12 + i * 0.13), h * 0.2, h * 0.15, '#D8DBD6', { max: w * 0.11 });
    circle(pen, w * (0.12 + i * 0.13), h * 0.58, h * 0.2, '#14171A');
  });
  circle(pen, w * 0.9, h * 0.35, h * 0.08, '#FF5A3C');
  circle(pen, w * 0.9, h * 0.7, h * 0.08, '#6A1E16');
}

// The rack of meters (30, 31): light grey, two white analogue meters, red lamps, switches.
function meterRack(pen, w, h) {
  pen.fillStyle = '#A7ABAD';
  pen.fillRect(0, 0, w, h);
  for (const x of [0.36, 0.56]) {
    pen.fillStyle = '#F2F0E6';
    pen.fillRect(w * (x - 0.08), h * 0.14, w * 0.16, h * 0.72);
    pen.strokeStyle = '#1C1F23';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(w * x, h * 0.9, h * 0.55, PI * 1.2, PI * 1.8);
    pen.stroke();
    line(pen, [[w * x, h * 0.86], [w * (x + 0.03), h * 0.32]], '#1C1F23', 1.5);
  }
  circle(pen, w * 0.12, h * 0.5, h * 0.14, '#3A1410');
  for (let i = 0; i < 3; i += 1) {
    pen.fillStyle = '#3A3D40';
    pen.fillRect(w * (0.74 + i * 0.07), h * 0.35, w * 0.025, h * 0.3);
  }
  say(pen, 'REC', w * 0.21, h * 0.5, h * 0.22, '#1C1F23', { max: w * 0.07 });
}

// Printed faces: labels and notices lit by the room.
function card(lines, { ground = '#F3F2EC', ink = COLOURS.ink, logo = false, edge = '#9C9A92' } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = edge;
    pen.lineWidth = Math.max(1, h * 0.05);
    pen.strokeRect(1, 1, w - 2, h - 2);
    const left = logo ? h * 0.9 : w * 0.06;
    if (logo) {
      pen.fillStyle = '#2E5C9A';
      pen.fillRect(h * 0.15, h * 0.18, h * 0.62, h * 0.64);
    }
    lines.forEach((words, i) => say(pen, words, left + (w - left) / 2, (h * (i + 1)) / (lines.length + 1), (h / (lines.length + 1)) * (i ? 0.6 : 0.8), ink, { max: w - left - w * 0.06, weight: i ? 600 : 700 }));
  };
}
function notice(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#F1EFE7';
    pen.fillRect(0, 0, w, h);
    circle(pen, w * 0.82, h * 0.1, w * 0.07, '#2E5C9A');
    say(pen, ['PROCEDURE', 'CHECKLIST'][seed % 2], w * 0.08, h * 0.1, h * 0.06, COLOURS.ink, { align: 'left', max: w * 0.6 });
    pen.fillStyle = '#8A8C88';
    for (let i = 0; i < 14; i += 1) pen.fillRect(w * 0.08, h * (0.2 + i * 0.055), w * (0.5 + 0.35 * hash(seed * 17 + i)), Math.max(1, h * 0.012));
    pen.fillStyle = '#B8322A';
    pen.fillRect(w * 0.08, h * 0.9, w * 0.3, h * 0.03);
  };
}
function keys(ground, cap) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < 5; r += 1) {
      for (let i = 0; i < 14; i += 1) {
        if (r === 4 && i > 4 && i < 9) continue;
        const kw = r === 4 && i === 4 ? 5 : 1;
        pen.fillStyle = cap;
        pen.fillRect(w * (0.03 + i * 0.068), h * (0.08 + r * 0.18), w * (0.06 + 0.068 * (kw - 1)), h * 0.15);
      }
    }
  };
}
function white(kind) {
  return (pen, w, h) => {
    pen.fillStyle = '#E3E1D9';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#A9A79F';
    pen.lineWidth = 2;
    pen.strokeRect(3, 3, w - 6, h - 6);
    for (const [x, y] of [[0.06, 0.08], [0.94, 0.08], [0.06, 0.92], [0.94, 0.92]]) circle(pen, w * x, h * y, Math.max(1.5, w * 0.015), '#7A7D80');
    if (kind === 'dial') {
      circle(pen, w * 0.36, h * 0.52, h * 0.3, '#C9CAC4', '#6F7276', 2);
      circle(pen, w * 0.36, h * 0.52, h * 0.12, '#55595D');
      say(pen, 'FLOW', w * 0.75, h * 0.35, h * 0.13, COLOURS.ink, { max: w * 0.36 });
      pen.fillStyle = '#2A2E32';
      pen.fillRect(w * 0.62, h * 0.55, w * 0.26, h * 0.16);
    } else if (kind === 'vent') {
      pen.fillStyle = '#55595D';
      for (let i = 0; i < 7; i += 1) pen.fillRect(w * 0.14, h * (0.2 + i * 0.09), w * 0.72, h * 0.04);
    } else if (kind === 'label') {
      pen.fillStyle = '#F6F5F0';
      pen.fillRect(w * 0.12, h * 0.2, w * 0.76, h * 0.22);
      say(pen, 'DATA RECORDER', w / 2, h * 0.31, h * 0.13, COLOURS.ink, { max: w * 0.7 });
      for (let i = 0; i < 4; i += 1) circle(pen, w * (0.2 + i * 0.2), h * 0.66, h * 0.07, '#3A3D40');
    } else {
      pen.fillStyle = '#C4C6C2';
      pen.fillRect(w * 0.12, h * 0.14, w * 0.76, h * 0.3);
      say(pen, 'DECK 6', w / 2, h * 0.29, h * 0.13, COLOURS.ink, { max: w * 0.7 });
      pen.fillStyle = '#6F7276';
      pen.fillRect(w * 0.3, h * 0.6, w * 0.4, h * 0.05);
      pen.fillRect(w * 0.3, h * 0.74, w * 0.4, h * 0.05);
    }
  };
}

// The two sheets, each cell its size in pixels, and their materials.
const SCREENS = ['globe', 'ring', 'bars', 'trace', 'scope', 'table', 'orbit', 'grid'];
const ITEMS = ['MEDIA', 'SWABS', 'FILTERS', 'TOOLS', 'SPARES', 'TAPE', 'CABLES', 'SEALS'];
function sheets() {
  const glow = {
    gauges: { w: 300, h: 280, draw: gauges },
    meterPanel: { w: 152, h: 64, draw: meterPanel },
    unitLamps: { w: 200, h: 48, draw: unitLamps },
    lampGrid: { w: 272, h: 104, draw: lampGrid },
    knobRack: { w: 320, h: 70, draw: knobRack },
    meterRack: { w: 320, h: 70, draw: meterRack },
    switch0: { w: 112, h: 260, draw: switches(1) },
    switch3: { w: 112, h: 260, draw: switches(4) },
    switch5: { w: 112, h: 120, draw: switches(7) },
  };
  SCREENS.forEach((kind, i) => {
    glow[`screen${i}`] = i < 6 ? { w: 160, h: 136, draw: monitor(kind, i) } : { w: 128, h: 88, draw: monitor(kind, i) };
  });
  const print = {
    dial: { w: 138, h: 96, draw: white('dial') },
    vent: { w: 138, h: 96, draw: white('vent') },
    label: { w: 138, h: 96, draw: white('label') },
    box: { w: 138, h: 144, draw: white('box') },
    cabinet: { w: 300, h: 88, draw: white('label') },
    noticeA: { w: 96, h: 128, draw: notice(1) },
    noticeB: { w: 96, h: 128, draw: notice(2) },
    kbBlack: { w: 250, h: 85, draw: keys('#1E2124', '#3E4246') },
    kbBeige: { w: 230, h: 80, draw: keys('#CFC8B4', '#ECE7D8') },
    record: { w: 96, h: 28, draw: card(['RECORD'], { ground: '#1E2124', ink: '#F0EEE6', edge: '#55595D' }) },
    plate: { w: 96, h: 26, draw: card(['HATCH 6-2'], { ground: '#ECEBE4' }) },
    pouch: { w: 72, h: 40, draw: card(['SPARES'], { logo: true }) },
  };
  ITEMS.forEach((item, i) => {
    print[`drawer${i}`] = { w: 100, h: 35, draw: card([`DECK 6-${'AB'[i % 2]}${Math.floor(i / 2) + 1}`, item], { logo: true }) };
  });
  const glowSheet = sheet(1024, glow);
  const printSheet = sheet(1024, print);
  return {
    glow: glowSheet.uv,
    print: printSheet.uv,
    glowing: new THREE.MeshBasicMaterial({ map: glowSheet.texture, toneMapped: false }),
    printed: new THREE.MeshStandardMaterial({ map: printSheet.texture, roughness: 0.75, metalness: 0.02 }),
  };
}

///////////////
// Heaps and shells
///////////////

// The heaps a zone is built into: one for each shared material it uses, and the two sheets; and
// each made into a mesh of its material at the end.
const SHARED = ['floor', 'greyQuilt', 'brownQuilt', 'tealQuilt', 'bagCloth', 'frame', 'door', 'rim', 'bolt', 'strap', 'dark', 'blue', 'desk', 'steel', 'rail', 'oval', 'cool'];
function heaps() {
  return { ...Object.fromEntries(SHARED.map((name) => [name, bin()])), glow: bin(), print: bin() };
}
function finish(zone, b, s, prefix) {
  meshes(zone, b, { ...surfaces(), glow: s.glowing, print: s.printed }, `lab-${prefix}`);
}

// A room's floor and ceiling, its four walls with their openings and windows cut, and the black
// bolted rims of its round hatchways. `walls` names the material of the ceiling and of each wall,
// `holes` the extra holes of each wall as outlines along it.
function shell(b, id, walls, holes = {}) {
  const { x, z } = ROOMS[id];
  const corners = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(b.floor, corners, Y0, 1);
  plate(b[walls.ceiling], corners, Y1, -1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const cut = OPENINGS.filter((o) => o.room === id && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const [from, to] = alongX ? x : z;
    const at = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[side];
    wall(b[walls[side]], { across: alongX ? 'z' : 'x', at, from, to, low: Y0, high: Y1, facing: side[0] === '-' ? 1 : -1, holes: [...cut, ...(holes[side] ?? [])] });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === id && entry.shape === 'round')) hatchRim(b.rim, b.bolt, o);
}

// White bags under a dark net on a wall (32): two puffed bags side by side with two more over them,
// kept thin where the eye passes, and pillows up under the ceiling; the net's cords cross over the
// four. Wall `side` of room `id`, about `a` along it, `wide` across.
function nettedBags(b, id, side, a, wide) {
  const { at, inward } = onWall(id, side);
  const half = wide / 2;
  for (let i = 0; i < 2; i += 1) {
    const mid = a - half + (wide * (i + 0.5)) / 2;
    bag(b.bagCloth, b.strap, at(mid, H(1.22), 0.06), [wide / 2 - 0.04, 0.5, 0.1], inward);
    bag(b.bagCloth, b.strap, at(mid, H(1.68), 0.055), [wide / 2 - 0.06, 0.38, 0.1], inward);
  }
  for (let i = 0; i < 3; i += 1) cube(b.bagCloth, ...sizeOn(side, wide / 3 - 0.03, 0.4, 0.24), ...at(a - half + (wide * (i + 0.5)) / 3, H(2.15), 0.12));
  const cords = [[-half, 0.95, half, 1.88], [half, 0.95, -half, 1.88], [-half, 1.42, 0, 1.88], [0, 0.95, half, 1.42], [half, 1.42, 0, 1.88], [0, 0.95, -half, 1.42]];
  for (const [a0, y0, a1, y1] of cords) rod(b.rim, at(a + a0, H(y0), 0.118), at(a + a1, H(y1), 0.118), 0.006, 4);
}

///////////////
// The flight deck
///////////////

// The monitor wall over the desk on the aft wall (32): a black frame filled with a grid of units,
// each standing out of it as a box with its face: screens in grey bezels, switch panels, white
// modules. Six columns and three rows; a unit may run two rows.
const UNITS = [
  { col: 0, rows: [0, 1], kind: 'switch', face: 'switch0' },
  { col: 0, rows: [2], kind: 'white', face: 'dial' },
  { col: 1, rows: [0], kind: 'screen', face: 'screen0' },
  { col: 1, rows: [1], kind: 'screen', face: 'screen1' },
  { col: 1, rows: [2], kind: 'white', face: 'vent' },
  { col: 2, rows: [0], kind: 'screen', face: 'screen2' },
  { col: 2, rows: [1], kind: 'white', face: 'box' },
  { col: 2, rows: [2], kind: 'screen', face: 'screen6' },
  { col: 3, rows: [0, 1], kind: 'switch', face: 'switch3' },
  { col: 3, rows: [2], kind: 'white', face: 'label' },
  { col: 4, rows: [0], kind: 'screen', face: 'screen3' },
  { col: 4, rows: [1], kind: 'screen', face: 'screen4' },
  { col: 4, rows: [2], kind: 'white', face: 'dial' },
  { col: 5, rows: [0], kind: 'switch', face: 'switch5' },
  { col: 5, rows: [1], kind: 'screen', face: 'screen5' },
  { col: 5, rows: [2], kind: 'screen', face: 'screen7' },
];
function monitorWall(b, s) {
  const [x0, x1] = MON.x;
  const colW = (x1 - x0) / 6;
  const n = [0, 0, 1];
  span(b.dark, [x0, H(MON.low), AFT], [x1, H(MON.high), AFT + 0.06], ['-w']);
  for (const unit of UNITS) {
    const lo = MON.rows[unit.rows[0]][0];
    const hi = MON.rows[unit.rows[unit.rows.length - 1]][1];
    const cx = x0 + colW * (unit.col + 0.5);
    const cy = H((lo + hi) / 2);
    const [w, h] = [colW - 0.03, hi - lo - 0.02];
    const deep = { screen: 0.16, switch: 0.1, white: 0.13 }[unit.kind] + 0.02 * hash(unit.col * 5 + unit.rows[0]);
    const front = AFT + 0.06 + deep;
    cube({ screen: b.door, switch: b.dark, white: b.frame }[unit.kind], w, h, deep, cx, cy, front - deep / 2, ['-w']);
    if (unit.kind === 'screen') {
      // The bezel's lip round the glass, and the glass a little back in it.
      const top = unit.rows[0] === 2;
      const [gw, gh] = [w - 0.1, h - (top ? 0.1 : 0.14)];
      const gy = cy + (top ? 0 : 0.02);
      for (const [dx, dy, bw, bh] of [[0, gh / 2 + 0.012, gw + 0.05, 0.024], [0, -gh / 2 - 0.012, gw + 0.05, 0.024], [gw / 2 + 0.012, 0, 0.024, gh], [-gw / 2 - 0.012, 0, 0.024, gh]]) cube(b.dark, bw, bh, 0.012, cx + dx, gy + dy, front + 0.006);
      stick(b.glow, s.glow(unit.face), [cx, gy, front + 0.002], n, gw, gh);
      if (!top) for (let k = 0; k < 3; k += 1) cube(b.rail, 0.02, 0.02, 0.015, cx + (k - 1) * 0.06, cy - h / 2 + 0.035, front + 0.0075);
    } else if (unit.kind === 'switch') {
      stick(b.glow, s.glow(unit.face), [cx, cy, front + 0.002], n, w - 0.04, h - 0.04);
    } else {
      stick(b.print, s.print(unit.face), [cx, cy, front + 0.002], n, w - 0.03, h - 0.03);
      cube(b.rail, 0.08, 0.016, 0.02, cx, cy - h / 2 + 0.03, front + 0.01);
    }
  }
  // Cables looping down from the frame's foot to the desk.
  for (const x of [-28.9, -27.4, -26.6]) rod(b.dark, [x, H(MON.low + 0.01), AFT + 0.09], [x + 0.08, H(DESK.top + 0.02), AFT + 0.16], 0.008, 4);
}

// The long pale-blue desk under it (32): its cabinet with door seams, a dark slot and a kick
// plinth; its top; and the white work top folded out on its leg.
function desk(b) {
  const [x0, x1] = DESK.x;
  span(b.desk, [x0, H(0.08), AFT], [x1, H(DESK.top - 0.03), DESK.front - 0.02], ['-w']);
  span(b.dark, [x0 + 0.02, Y0, AFT], [x1 - 0.02, H(0.08), DESK.front - 0.07], ['-w', '-v']);
  span(b.desk, [x0 - 0.01, H(DESK.top - 0.03), AFT], [x1 + 0.01, H(DESK.top), DESK.front + 0.02], ['-w']);
  const front = DESK.front - 0.02;
  span(b.dark, [x0 + 1.6, H(0.5), front], [x1 - 0.08, H(0.54), front + 0.004]);
  for (const x of [x0 + 0.9, x0 + 1.6, x0 + 2.6]) span(b.rim, [x - 0.004, H(0.12), front], [x + 0.004, H(0.46), front + 0.003]);
  span(b.rim, [x0 + 0.05, H(0.46), front], [x1 - 0.05, H(0.466), front + 0.003]);
  for (const x of [x0 + 0.45, x0 + 1.25, x0 + 2.1, x0 + 3.0]) span(b.steel, [x - 0.05, H(0.38), front], [x + 0.05, H(0.405), front + 0.012]);
  // The fold-out top, its hinge and its leg.
  const { fold } = DESK;
  span(b.frame, [fold.x[0], H(fold.top - 0.03), front], [fold.x[1], H(fold.top), fold.out]);
  rod(b.steel, [fold.x[0] + 0.05, H(fold.top - 0.035), front + 0.005], [fold.x[1] - 0.05, H(fold.top - 0.035), front + 0.005], 0.01, 6);
  const leg = fold.x[1] - 0.12;
  rod(b.rail, [leg, H(fold.top - 0.03), fold.out - 0.04], [leg - 0.08, H(0.02), front + 0.02], 0.014, 6);
  rod(b.rail, [leg - 0.16, H(0.02), front + 0.02], [leg + 0.02, H(0.02), front + 0.02], 0.012, 6);
}

// The rack of eight white labelled drawers (32): a steel frame, the drawers soft and white, two
// across and four high, each with its label card, and the grey unit on top with its lamps.
function drawers(b, s) {
  const [x0, x1] = RACK.x;
  const [z0, z1] = RACK.z;
  for (const x of [x0, x1]) for (const z of [z0 + 0.02, z1 - 0.02]) rod(b.steel, [x, H(0.02), z], [x, H(RACK.top), z], 0.014, 6);
  for (const y of [0.06, RACK.top]) span(b.frame, [x0 - 0.02, H(y - 0.03), z0], [x1 + 0.02, H(y), z1]);
  const wide = (x1 - x0) / 2;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const cx = x0 + wide * (col + 0.5);
      const cy = H(0.06 + 0.3 * row + 0.165);
      cube(b.bagCloth, wide - 0.03, 0.27, z1 - z0 - 0.04, cx, cy, (z0 + z1) / 2);
      stick(b.print, s.print(`drawer${row * 2 + col}`), [cx, cy + 0.06, z1 - 0.018], [0, 0, 1], 0.2, 0.07);
      cube(b.dark, 0.12, 0.018, 0.02, cx, cy - 0.07, z1 - 0.01);
    }
  }
  span(b.door, [x0 + 0.02, H(RACK.top), AFT + 0.02], [x1 - 0.02, H(RACK.top + 0.2), AFT + 0.36], ['-w']);
  stick(b.glow, s.glow('unitLamps'), [(x0 + x1) / 2, H(RACK.top + 0.1), AFT + 0.362], [0, 0, 1], x1 - x0 - 0.1, 0.12);
}

// The flat screen on its arm (32), the outside camera's picture: the screen itself (flagged
// 'screen', with its twin that holds the picture), its black bezel, the arm and the wall plate.
function flatScreen(zone, b) {
  const [x, y, z] = SCREEN.at;
  span(b.dark, [x - SCREEN.w / 2 - 0.04, y - SCREEN.h / 2 - 0.04, z - 0.04], [x + SCREEN.w / 2 + 0.04, y + SCREEN.h / 2 + 0.05, z - 0.002]);
  span(b.dark, [x - 0.08, y - 0.12, AFT], [x + 0.08, y + 0.12, AFT + 0.02], ['-w']);
  for (const dy of [-0.06, 0.06]) rod(b.steel, [x, y + dy, AFT + 0.02], [x, y + dy, z - 0.04], 0.016, 6);
  span(b.frame, [x - 0.07, y - SCREEN.h / 2 - 0.035, z - 0.002], [x + 0.07, y - SCREEN.h / 2 - 0.02, z]);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ color: COLOURS.screen }));
  screen.position.set(x, y, z);
  screen.name = 'endurance-lab-screen';
  screen.userData.outside = 'screen';
  zone.add(screen);
  return { screen, held: twinScreen(screen) };
}

// Under the screen on the aft wall: a white wall cabinet with its labels over a low white locker, a
// conduit up the wall, and a white tank standing by the rack (32).
// Between the desk and the drawers (32): a padded purple-grey seat against the aft wall, its quilted
// back and a strapped bag over it, and above it a gauge panel in a blue frame; duffels on the floor
// either side. The two rails up the wall stay.
function aftClutter(b, s) {
  const [x0, x1] = AFT_SEAT.x;
  const mid = (x0 + x1) / 2;
  span(b.dark, [x0 + 0.05, H(0), AFT + 0.1], [x1 - 0.05, H(0.4), AFT + 0.55], ['-w']);
  span(b.greyQuilt, [x0, H(0.4), AFT + 0.08], [x1, H(0.52), AFT + 0.62]);
  span(b.greyQuilt, [x0, H(0.52), AFT], [x1, H(1.15), AFT + 0.14], ['-w']);
  for (const x of [x0 + 0.04, x1 - 0.04]) span(b.strap, [x - 0.025, H(0.41), AFT + 0.6], [x + 0.025, H(0.53), AFT + 0.63]);
  span(b.blue, [mid - 0.5, H(1.3), AFT], [mid + 0.5, H(1.86), AFT + 0.06], ['-w']);
  span(b.dark, [mid - 0.42, H(1.36), AFT + 0.06], [mid + 0.42, H(1.8), AFT + 0.07]);
  for (let i = 0; i < 4; i += 1) span(b.frame, [mid - 0.36 + i * 0.2, H(1.5), AFT + 0.07], [mid - 0.24 + i * 0.2, H(1.68), AFT + 0.085]);
  for (let i = 0; i < 6; i += 1) span(b.cool, [mid - 0.36 + i * 0.14, H(1.4), AFT + 0.07], [mid - 0.33 + i * 0.14, H(1.43), AFT + 0.08]);
  for (const [x, w] of [[x0 - 0.3, 0.42], [x1 + 0.27, 0.36]]) {
    span(b.bagCloth, [x - w / 2, H(0), AFT + 0.04], [x + w / 2, H(0.38), AFT + 0.4]);
    span(b.strap, [x - 0.03, H(0), AFT + 0.035], [x + 0.03, H(0.385), AFT + 0.405]);
  }
  rod(b.rail, [-25.75, Y0, AFT + 0.06], [-25.75, Y1, AFT + 0.06], 0.03, 8);
  rod(b.rail, [-25.85, Y0, AFT + 0.05], [-25.85, Y1, AFT + 0.05], 0.018, 6);
}

// A hatch cover on the fore wall (34): a rounded-square panel in a thick white frame, its face
// light grey inside an inset line, a blue bar across it corner to corner, a label plate.
function hatchCover(b, s, a, y) {
  const { at, inward } = onWall('lab', '+z');
  const { w, h, r, frame } = PANEL;
  const inner = rounded(a, y, w, h, r);
  band(b.frame, inner, rounded(a, y, w + 2 * frame, h + 2 * frame, r + frame), (pa, py) => at(pa, py, 0.03), inward);
  reveal(b.frame, inner, (pa, py, d) => at(pa, py, 0.03 - d), 0.015, [a, y]);
  face(b.door, inner, (pa, py) => at(pa, py, 0.015), inward);
  band(b.rail, inset(a, y, w, h, r, 0.05), inset(a, y, w, h, r, 0.04), (pa, py) => at(pa, py, 0.016), inward);
  const [p, q] = [at(a + w * 0.33, y + h * 0.3, 0.036), at(a - w * 0.33, y - h * 0.3, 0.036)];
  rod(b.blue, p, q, 0.017, 6);
  for (const end of [p, q]) cube(b.steel, 0.04, 0.04, 0.02, end[0], end[1], end[2] + 0.008);
  stick(b.print, s.print('plate'), at(a, y + h / 2 - 0.05, 0.017), inward, 0.16, 0.04);
}

// A blue upholstered seat facing -z with its back to the fore wall (34, 35), [x, z] of its eye: a
// white base, a pleated blue pan and a high pleated blue back between chrome side rails; and a white
// bag strapped to the wall over it, with pillows over that under the ceiling.
function blueSeat(b, [x, z]) {
  const half = 0.28;
  const back = z + 0.12;
  span(b.dark, [x - half + 0.02, Y0, z - 0.25], [x + half - 0.02, H(0.4), back + 0.1]);
  span(b.blue, [x - half, H(0.4), z - 0.3], [x + half, H(0.49), back]);
  for (let i = 0; i < 4; i += 1) span(b.blue, [x - half + 0.02, H(0.49), z - 0.27 + i * 0.1], [x + half - 0.02, H(0.505), z - 0.24 + i * 0.1]);
  span(b.blue, [x - half, H(0.49), back], [x + half, H(1.45), back + 0.12]);
  for (let i = 0; i < 9; i += 1) span(b.blue, [x - half + 0.02, H(0.56 + i * 0.1), back - 0.014], [x + half - 0.02, H(0.6 + i * 0.1), back]);
  span(b.door, [x - half - 0.01, H(0.46), back + 0.12], [x + half + 0.01, H(1.48), back + 0.17]);
  for (const side of [-1, 1]) rod(b.steel, [x + side * (half + 0.012), H(0.42), back + 0.06], [x + side * (half + 0.012), H(1.47), back + 0.06], 0.012, 6);
  bag(b.bagCloth, b.strap, [x, H(1.76), FORE - 0.08], [0.54, 0.52, 0.16], [0, 0, -1]);
  for (const dx of [-0.36, 0, 0.36]) cube(b.bagCloth, 0.34, 0.3, 0.3, x + dx, H(2.22), FORE - 0.15);
}

// The fore wall, the teal quilted seating side (34, 35): the columns of a window over a hatch cover;
// the column of three small lit windows; the two seats; the small grey meter panel over its grille
// and the duffel on the floor; the blue-framed gauge panel over the white table, and pipes up the
// corner by it. Returns the windows' panes.
function seatingSide(zone, b, s) {
  const panes = COLUMNS.map((a, i) => roundWindow(zone, b.frame, 'lab', '+z', a, H(PANEL.upper), PANEL.w, PANEL.h, { r: PANEL.r, frame: PANEL.frame, name: `endurance-lab-window${i + 1}` }));
  for (const a of COLUMNS) hatchCover(b, s, a, H(PANEL.lower));
  // The three small lit windows, in a dark panel.
  const { at, inward } = onWall('lab', '+z');
  span(b.dark, [SMALL.x - 0.19, H(0.86), FORE - 0.012], [SMALL.x + 0.19, H(2.04), FORE], ['+w']);
  for (const y of SMALL.ys) {
    const inner = rounded(SMALL.x, H(y), SMALL.side, SMALL.side, 0.05);
    band(b.frame, inner, rounded(SMALL.x, H(y), SMALL.side + 0.1, SMALL.side + 0.1, 0.1), (pa, py) => at(pa, py, 0.05), inward);
    reveal(b.frame, inner, (pa, py, d) => at(pa, py, 0.05 - d), 0.03, [SMALL.x, H(y)]);
    face(b.cool, inner, (pa, py) => at(pa, py, 0.02), inward);
  }
  for (const eye of LAYOUT.labSeats) blueSeat(b, eye);
  // The meter panel and its grille under the second column.
  span(b.door, [METER - 0.2, H(0.62), FORE - 0.14], [METER + 0.2, H(0.8), FORE], ['+w']);
  stick(b.glow, s.glow('meterPanel'), [METER, H(0.71), FORE - 0.142], inward, 0.38, 0.16);
  span(b.door, [METER - 0.22, H(0.18), FORE - 0.11], [METER + 0.22, H(0.58), FORE], ['+w', '-w']);
  span(b.dark, [METER - 0.19, H(0.21), FORE - 0.1], [METER + 0.19, H(0.55), FORE - 0.02]);
  for (let i = 0; i < 9; i += 1) span(b.rail, [METER - 0.19, H(0.225 + i * 0.037), FORE - 0.115], [METER + 0.19, H(0.24 + i * 0.037), FORE - 0.1]);
  // The duffel strapped on the floor.
  bag(b.bagCloth, b.strap, [DUFFEL, H(0.17), FORE - 0.12], [0.72, 0.32, 0.2], [0, 0, -1]);
  // The gauge panel in its blue frame, over the white table.
  const { x: gx, low, high, wide, deep } = GAUGES;
  const [y0, y1] = [H(low), H(high)];
  const t = 0.06;
  span(b.dark, [gx - wide / 2, y0, FORE - 0.04], [gx + wide / 2, y1, FORE], ['+w']);
  span(b.blue, [gx - wide / 2, y1 - t, FORE - deep], [gx + wide / 2, y1, FORE], ['+w']);
  span(b.blue, [gx - wide / 2, y0, FORE - deep], [gx + wide / 2, y0 + t, FORE], ['+w']);
  span(b.blue, [gx - wide / 2, y0 + t, FORE - deep], [gx - wide / 2 + t, y1 - t, FORE], ['+w']);
  span(b.blue, [gx + wide / 2 - t, y0 + t, FORE - deep], [gx + wide / 2, y1 - t, FORE], ['+w']);
  stick(b.glow, s.glow('gauges'), [gx, (y0 + y1) / 2, FORE - 0.06], inward, wide - 2 * t, high - low - 2 * t);
  span(b.frame, [gx - 0.38, H(0.72), FORE - 0.27], [gx + 0.38, H(0.755), FORE]);
  rod(b.rail, [gx, H(0.72), FORE - 0.2], [gx, H(0.4), FORE - 0.01], 0.014, 6);
  for (const x of [-22.5, -22.38]) rod(b.steel, [x, Y0, FORE - 0.07], [x, Y1, FORE - 0.07], 0.025, 8);
  return panes;
}

// The oval lamps in the ceiling (32): each a glowing oval in a grey surround; and the room's two
// lights under the two outer ones.
function ovalLamps(zone, b) {
  const [first, last] = LAYOUT.labLamps;
  const z = first[2];
  const down = [0, -1, 0];
  for (const x of [first[0], (first[0] + last[0]) / 2, last[0]]) {
    const glass = oval(x, z, 0.32, 0.15);
    const rim = oval(x, z, 0.4, 0.22);
    face(b.oval, glass, (a, c) => [a, Y1 - 0.03, c], down);
    band(b.door, glass, rim, (a, c) => [a, Y1 - 0.028, c], down);
    skirt(b.door, rim, (a, c, d) => [a, Y1 - 0.028 + d, c], 0.028, [x, z]);
  }
  return LAYOUT.labLamps.map((at) => lamp(zone, [at[0], at[1] - 0.12, at[2]], LAMPS.oval, { power: 0.9, reach: 8 }));
}

function buildLab(zone, s) {
  const b = heaps();
  const walls = { ceiling: 'greyQuilt', '-x': 'greyQuilt', '+x': 'greyQuilt', '-z': 'greyQuilt', '+z': 'tealQuilt' };
  shell(b, 'lab', walls, { '+z': COLUMNS.map((a) => rounded(a, H(PANEL.upper), PANEL.w, PANEL.h, PANEL.r)) });
  monitorWall(b, s);
  desk(b);
  drawers(b, s);
  aftClutter(b, s);
  const { screen, held } = flatScreen(zone, b);
  const panes = seatingSide(zone, b, s);
  for (const [side, a] of [['-x', 1.17], ['-x', 5.23], ['+x', 1.27], ['+x', 5.23]]) nettedBags(b, 'lab', side, a, 1.3);
  const lamps = ovalLamps(zone, b);
  finish(zone, b, s, 'lab');
  return { screen, held, lamps, windows: joinPanes(zone, panes, 'endurance-lab-windows') };
}

///////////////
// The comms room
///////////////

// The CRT's picture: the messages waiting, the sessions of the space, whoever needs the owner first;
// dim while the console stands by, lit once the owner opens them.
function drawScreen(pen, w, h, drive = {}, lit = false) {
  pen.fillStyle = '#04120F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = lit ? 'rgba(120, 230, 200, 0.06)' : 'rgba(120, 230, 200, 0.03)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 2);
  const ink = lit ? '#C8F7E4' : '#6FA894';
  pen.strokeStyle = lit ? '#5FD6B0' : '#2A5446';
  pen.lineWidth = 3;
  pen.strokeRect(8, 8, w - 16, h - 16);
  say(pen, 'MESSAGES', w * 0.06, h * 0.11, h * 0.08, ink, { align: 'left', max: w * 0.45, track: '3px' });
  say(pen, lit ? 'PLAYBACK' : 'STANDING BY', w * 0.94, h * 0.11, h * 0.056, ink, { align: 'right', weight: 600, max: w * 0.4, track: '2px' });
  pen.fillStyle = ink;
  pen.fillRect(w * 0.06, h * 0.19, w * 0.88, 2);
  const list = ranked(drive.sessions).slice(0, 5);
  if (drive.empty || !list.length) {
    (drive.empty ? EMPTY : ['NO MESSAGES']).forEach((words, i) => say(pen, words, w * 0.08, h * (0.36 + i * 0.12), h * 0.072, ink, { align: 'left', weight: 600, max: w * 0.84 }));
    return;
  }
  list.forEach((entry, i) => {
    const y = h * (0.3 + i * 0.145);
    const state = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = state;
    pen.fillRect(w * 0.06, y - h * 0.035, h * 0.07, h * 0.07);
    pen.font = `600 ${Math.round(h * 0.068)}px ${FACE}`;
    pen.letterSpacing = '1px';
    // The name, cut short with a dot where it would run into the status.
    let name = String(entry.name ?? entry.key).toUpperCase();
    while (name.length > 3 && pen.measureText(name).width > w * 0.46) name = `${name.slice(0, -2)}.`;
    say(pen, name, w * 0.06 + h * 0.11, y, h * 0.068, lit ? '#E8F6EC' : '#86B4A2', { align: 'left', weight: 600, max: w * 0.48 });
    say(pen, WORD[entry.status] ?? WORD.unknown, w * 0.94, y, h * 0.068, state, { align: 'right', weight: 600, max: w * 0.34 });
  });
}

// The console bay on the aft wall (30, 31): its white cheeks with the blue strip down their inner
// edges and the white hood over it; inside, the lamp panel, the camera, the CRT in its housing, the
// rack of knobs, the rack of meters with the MESSAGE WAITING lamp, the RECORD key on its plate, the
// keyboards on their shelves, and the white cabinet under them.
function consoleBay(zone, b, s) {
  const [x0, x1] = BAY.x;
  const c = BAY.cheek;
  const n = [0, 0, 1];
  const mid = (x0 + x1) / 2;
  for (const x of [x0 + c / 2, x1 - c / 2]) cube(b.door, c, BAY.top, BAY.deep - AFT, x, H(BAY.top / 2), (AFT + BAY.deep) / 2, ['-w']);
  for (const x of [x0 + c + 0.012, x1 - c - 0.012]) span(b.blue, [x - 0.012, H(0.5), BAY.deep - 0.05], [x + 0.012, H(BAY.top), BAY.deep - 0.02]);
  span(b.door, [x0, H(BAY.top), AFT], [x1, H(2.34), BAY.deep + 0.03], ['-w']);
  span(b.dark, [x0 + c, H(0.5), AFT], [x1 - c, H(BAY.top), AFT + 0.02], ['-w']);
  // The lamp panel and the camera under it.
  span(b.dark, [mid - 0.36, H(1.8), AFT], [mid + 0.36, H(2.1), AFT + 0.16], ['-w']);
  stick(b.glow, s.glow('lampGrid'), [mid, H(1.95), AFT + 0.162], n, 0.68, 0.26);
  span(b.door, [mid - 0.38, H(1.77), AFT], [mid + 0.38, H(1.8), AFT + 0.17], ['-w']);
  span(b.dark, [mid - 0.07, H(1.65), AFT + 0.02], [mid + 0.07, H(1.75), AFT + 0.14]);
  rod(b.steel, [mid, H(1.7), AFT + 0.14], [mid, H(1.7), AFT + 0.17], 0.032, 10);
  // The CRT's housing and the lip round its glass.
  const [cx, cy, cz] = CRT.at;
  span(b.dark, [cx - 0.31, cy - 0.26, AFT], [cx + 0.31, cy + 0.25, cz - 0.004], ['-w']);
  for (const [dx, dy, w, h] of [[0, CRT.h / 2 + 0.02, CRT.w + 0.08, 0.04], [0, -CRT.h / 2 - 0.02, CRT.w + 0.08, 0.04], [CRT.w / 2 + 0.02, 0, 0.04, CRT.h], [-CRT.w / 2 - 0.02, 0, 0.04, CRT.h]]) cube(b.door, w, h, 0.03, cx + dx, cy + dy, cz + 0.011);
  // The rack of knobs, its knobs standing out of it.
  span(b.dark, [mid - 0.33, H(0.92), AFT], [mid + 0.33, H(1.08), AFT + 0.16], ['-w']);
  stick(b.glow, s.glow('knobRack'), [mid, H(1.0), AFT + 0.162], n, 0.64, 0.14);
  for (let i = 0; i < 6; i += 1) {
    const x = mid - 0.32 + 0.64 * (0.12 + i * 0.13);
    rod(b.steel, [x, H(0.982), AFT + 0.16], [x, H(0.982), AFT + 0.185], 0.016, 8);
  }
  // The rack of meters.
  span(b.door, [mid - 0.33, H(0.74), AFT], [mid + 0.33, H(0.9), AFT + 0.18], ['-w']);
  stick(b.glow, s.glow('meterRack'), [mid, H(0.82), AFT + 0.182], n, 0.64, 0.14);
  // The RECORD key's plate against the right cheek, its label under the key.
  span(b.dark, [x1 - c - 0.2, H(0.8), AFT], [x1 - c, H(1.1), KEY[2] - 0.03], ['-w']);
  stick(b.print, s.print('record'), [x1 - c - 0.1, H(0.86), KEY[2] - 0.028], n, 0.14, 0.04);
  // The shelves and the keyboards.
  span(b.frame, [mid - 0.4, H(0.66), AFT], [mid + 0.4, H(0.69), 0.92], ['-w']);
  span(b.dark, [mid - 0.25, H(0.69), 0.68], [mid + 0.25, H(0.715), 0.86]);
  stick(b.print, s.print('kbBlack'), [mid, H(0.716), 0.77], [0, 1, 0], 0.48, 0.16, [0, 0, -1]);
  span(b.frame, [x0 + c, H(0.04), AFT], [x1 - c, H(0.5), 0.86], ['-w']);
  span(b.frame, [mid - 0.26, H(0.5), 0.62], [mid + 0.26, H(0.525), 0.84]);
  stick(b.print, s.print('kbBeige'), [mid, H(0.526), 0.73], [0, 1, 0], 0.46, 0.16, [0, 0, -1]);
  for (const x of [mid - 0.2, mid + 0.2]) span(b.rim, [x - 0.003, H(0.08), 0.86], [x + 0.003, H(0.46), 0.863]);
  span(b.rim, [x0 + c + 0.03, H(0.28), 0.86], [x1 - c - 0.03, H(0.286), 0.863]);
  for (const x of [mid - 0.3, mid + 0.1]) span(b.steel, [x - 0.05, H(0.36), 0.86], [x + 0.05, H(0.38), 0.872]);

  // The CRT itself, drawn on a canvas of its own and redrawn when what it shows changes.
  const picture = canvasTex(512, 390, (pen, w, h) => drawScreen(pen, w, h));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(CRT.w, CRT.h), new THREE.MeshBasicMaterial({ map: picture, toneMapped: false }));
  screen.position.set(cx, cy, cz);
  screen.name = 'commsScreen';
  zone.add(screen);
  // The MESSAGE WAITING lamp on the rack of meters, and the RECORD key, lamps of their own.
  const waiting = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), basic('#3A1410'));
  waiting.position.set(mid - 0.32 + 0.64 * 0.12, H(0.82), AFT + 0.186);
  waiting.name = 'endurance-lab-waiting';
  zone.add(waiting);
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), basic('#5A1812'));
  key.position.set(KEY[0], KEY[1], KEY[2] - 0.015);
  key.name = 'recordKey';
  zone.add(key);
  hitBox(key, 'endurance-lab-record-reach', 0.12, 0.12, 0.06, 0, 0, 0);
  return { picture, screen, waiting, key };
}

// The grey seat before the console (30), facing it: a pedestal, the pan and the back, and a white
// bag strapped to the back's rear under crossed black cords; an unseen box round it to point at.
function commsSeat(zone, b) {
  const [x, , z] = COMMS.eye;
  span(b.dark, [x - 0.2, Y0, z - 0.2], [x + 0.2, H(0.03), z + 0.2]);
  rod(b.rail, [x, H(0.03), z], [x, H(0.42), z], 0.04, 8);
  span(b.door, [x - 0.24, H(0.42), z - 0.32], [x + 0.24, H(0.52), z + 0.14]);
  span(b.dark, [x - 0.22, H(0.52), z - 0.3], [x + 0.22, H(0.53), z + 0.12]);
  span(b.door, [x - 0.26, H(0.48), z + 0.18], [x + 0.26, H(1.05), z + 0.36]);
  span(b.dark, [x - 0.26, H(1.05), z + 0.18], [x + 0.26, H(1.07), z + 0.36]);
  for (const side of [-1, 1]) span(b.door, [x + side * 0.24 - 0.02, H(0.52), z - 0.1], [x + side * 0.24 + 0.02, H(0.7), z + 0.18]);
  const rear = z + 0.36;
  cube(b.bagCloth, 0.44, 0.42, 0.07, x, H(0.78), rear + 0.035);
  for (const [a0, y0, a1, y1] of [[-0.24, 0.55, 0.24, 1.02], [0.24, 0.55, -0.24, 1.02]]) rod(b.rim, [x + a0, H(y0), rear + 0.075], [x + a1, H(y1), rear + 0.075], 0.006, 4);
  span(b.strap, [x - 0.23, H(0.8), rear], [x + 0.23, H(0.83), rear + 0.076]);
  return hitBox(zone, 'commsSeat', 0.62, 1.1, 0.82, x, H(0.55), z + 0.05);
}

// White pouches with labels and the notices in their wire holders on the aft wall beside the bay
// (30, 31); bags strapped on the fore wall between its windows, and up under the ceiling.
function commsWalls(b, s) {
  const n = [0, 0, 1];
  for (const [x, y] of [[-30.85, 1.45], [-30.85, 1.78], [-30.85, 2.1], [-31.2, 2.1]]) {
    cube(b.bagCloth, 0.3, 0.28, 0.08, x, H(y), AFT + 0.04);
    stick(b.print, s.print('pouch'), [x, H(y + 0.04), AFT + 0.082], n, 0.14, 0.08);
  }
  for (const [x, y, cell] of [[-30.45, 1.3, 'noticeA'], [-30.45, 0.92, 'noticeB']]) {
    stick(b.print, s.print(cell), [x, H(y), AFT + 0.03], n, 0.24, 0.32);
    for (const dy of [-0.13, 0.13]) rod(b.steel, [x - 0.17, H(y + dy), AFT + 0.04], [x + 0.17, H(y + dy), AFT + 0.04], 0.005, 4);
    for (const dx of [-0.15, 0.15]) rod(b.steel, [x + dx, H(y - 0.18), AFT + 0.04], [x + dx, H(y + 0.18), AFT + 0.04], 0.005, 4);
  }
  for (const x of [-32.65, -31.35]) bag(b.bagCloth, b.strap, [x, H(1.55), FORE - 0.06], [0.42, 0.62, 0.1], [0, 0, -1]);
  for (const x of [-32.65, -31.35]) cube(b.bagCloth, 0.4, 0.26, 0.24, x, H(2.2), FORE - 0.12);
}

function buildComms(zone, s) {
  const b = heaps();
  const holes = { '-z': [], '+z': [], '-x': [] };
  for (const [side, a, y] of COMMS_WINDOWS) holes[side].push(rounded(a, H(y), WIN.w, WIN.h, WIN.r));
  const walls = { ceiling: 'brownQuilt', '-x': 'brownQuilt', '+x': 'brownQuilt', '-z': 'brownQuilt', '+z': 'brownQuilt' };
  shell(b, 'comms', walls, holes);
  const panes = COMMS_WINDOWS.map(([side, a, y], i) => roundWindow(zone, b.frame, 'comms', side, a, H(y), WIN.w, WIN.h, { r: WIN.r, frame: WIN.frame, name: `endurance-comms-window${i + 1}` }));
  const parts = consoleBay(zone, b, s);
  const seat = commsSeat(zone, b);
  commsWalls(b, s);
  nettedBags(b, 'comms', '+x', 5.2, 1.3);
  // The lamp in the ceiling: a rectangular face in a white frame, and the room's one light.
  const [lx, , lz] = LAYOUT.commsLamps[0];
  span(b.frame, [lx - 0.36, Y1 - 0.03, lz - 0.2], [lx + 0.36, Y1, lz + 0.2], ['+v']);
  span(b.cool, [lx - 0.3, Y1 - 0.034, lz - 0.14], [lx + 0.3, Y1 - 0.03, lz + 0.14], ['+v']);
  const light = lamp(zone, [lx, Y1 - 0.15, lz], '#F2E6D2', { power: 0.85, reach: 7 });
  finish(zone, b, s, 'comms');
  return { ...parts, seat, light, windows: joinPanes(zone, panes, 'endurance-comms-windows') };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const s = sheets();
  const lab = buildLab(zones.lab, s);
  const comms = buildComms(zones.comms, s);
  const fills = { lab: fill(zones.lab, 0.5), comms: fill(zones.comms, 0.5) };
  return { screen: lab.screen, held: lab.held, lab, comms, fills, shown: null };
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  { id: 'comms', part: 'commsScreen', kind: 'screen', act: 'sessions', label: 'Messages: the sessions aboard', seconds: 0.4 },
  {
    id: 'record',
    part: 'recordKey',
    kind: 'key',
    act: 'reply',
    label: 'Record a reply',
    seconds: 2.0,
    // The key goes in and comes back, lit red while the reply is recorded.
    move: (p, own) => {
      const key = own?.comms?.key;
      if (!key) return;
      key.position.z = KEY[2] - 0.015 - 0.012 * Math.sin(PI * clamp(p * 4));
      key.material.color.set(p < 1 ? COLOURS.red : '#5A1812');
    },
  },
  { id: 'commsSeat', part: 'commsSeat', kind: 'seat', act: 'sit', label: 'Comms seat: sit at the screen', seat: { eye: COMMS.eye, look: COMMS.look, stand: COMMS.stand } },
];

const WAIT_ON = new THREE.Color(LAMPS.alarm);
const WAIT_OFF = new THREE.Color('#3A1410');

export function idle(t, own, drive = {}) {
  if (!own?.fills) return;
  gate(own.fills, drive);
  holdScreen(own.screen, own.held, t);
  const { comms } = own;
  // The CRT, redrawn only when what it shows changes.
  const lit = drive.screen === 'sessions';
  const key = `${sessionKey(drive)}|${lit}`;
  if (key !== own.shown && comms.picture?.image?.getContext) {
    own.shown = key;
    const canvas = comms.picture.image;
    drawScreen(canvas.getContext('2d'), canvas.width, canvas.height, drive, lit);
    comms.picture.needsUpdate = true;
  }
  comms.waiting.material.color.copy(blink(t, drive.cloister) ? WAIT_ON : WAIT_OFF);
}
