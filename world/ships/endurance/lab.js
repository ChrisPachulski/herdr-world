// The ring's command module. On the flight deck the blue equipment run and stowage
// face a quilted window wall with ribbed seats (32–35). The brown comms booth puts
// an amber annunciator, camera, CRT and analogue racks in a single bay (30, 31).
import { THREE, basic, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, COMMS, ROOMS, OPENINGS, RZ, AFT_SEAT } from './plan.js';
import {
  COLOURS, LAMPS, FACE, hash, bin, quad, cube, rod, pipe, meshes, plate, wall, rounded, openingHole, hatchRim, band, reveal,
  onWall, roundWindow, lamp, fill, gate, twinScreen, holdScreen, surfaces, hitBox, STATE, WORD, EMPTY, ranked, sessionKey, blink,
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
const DESK = { x: [-29.39, -26.01], top: 0.9, front: 1.04, fold: { x: [-27.43, -26.12], top: 0.78, out: 1.23 } };
const RACK = { x: [DESK.x[0] + 0.04, -28.57], z: [AFT + 0.04, DESK.front - 0.05], top: 0.87 };
const MON = { x: [RACK.x[1] + 0.05, DESK.x[1]], low: 0.94, high: 2.22, rows: [[0.94, 1.38], [1.39, 1.88], [1.89, 2.22]] };
const SCREEN = { at: [(RACK.x[0] + RACK.x[1]) / 2, LAYOUT.screen[1], AFT + 0.46], w: 0.7, h: 0.46 };

// The flight deck's fore wall, the teal quilted seating side, along x: the columns of panels (a window over
// a hatch cover), the column of three small lit windows, the gauge panel over the white table.
const PANEL = { w: 0.68, h: 0.52, r: 0.12, frame: 0.075, upper: 1.9, lower: 1.17 };
const COLUMNS = [-28.4, -26.85, -26, -24.35];
const SMALL = { x: -29.77, ys: [1.12, 1.51, 1.9], side: 0.27 };
const GAUGES = { x: -29.14, low: 0.99, high: 1.82, wide: 0.62, deep: 0.16 };
const METER = COLUMNS[1];   // the small grey meter panel and grille
const DUFFEL = COLUMNS[2];  // the duffel strapped on the floor

// The comms room's console bay on the aft wall, inside the plan's block by the eye's clearance:
// its two white cheeks, and in between, from the top, the lamp panel, the camera, the CRT, the rack
// of knobs, the rack of meters, the keyboard shelf, the cabinet.
const BAY = { x: [-32.51, -31.39], cheek: 0.07, deep: 0.73, top: 2.19 };
const CRT = { at: LAYOUT.monitor, w: 0.59, h: 0.43 };
const KEY = LAYOUT.record;

// The vertically paired windows flank the console, with further glazing on the outer walls.
const WIN = { w: 0.6, h: 0.5, r: 0.12, frame: 0.1 };
const COMMS_WINDOWS = [
  ...[-33.11, -30.64].flatMap((x) => [['-z', x, 1.88], ['-z', x, 1.1]]),
  ...[1.08, 4.45].flatMap((z) => [['-x', z, 1.88], ['-x', z, 1.1]]),
  ...[-33.3, -31.1].flatMap((x) => [['+z', x, 1.88], ['+z', x, 1.1]]),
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

// An eased fitting lofted between successive outlines. Each ring sits at its own depth.
function loft(into, rings, at, a, y, n) {
  for (let i = 1; i < rings.length; i += 1) {
    const [back, d0] = rings[i - 1];
    const [front, d1] = rings[i];
    front.forEach(([u, v], k) => {
      const next = (k + 1) % front.length;
      const out = sub(at((u + front[next][0]) / 2, (v + front[next][1]) / 2, d1 + 0.025), at(a, y, d1));
      quad(into, [at(...back[k], d0), at(...back[next], d0), at(...front[next], d1), at(u, v, d1)], out);
    });
  }
  const [front, d] = rings.at(-1);
  face(into, front, (u, v) => at(u, v, d), n);
}

// A pack's fat sewn edge and indented front share a loft. Webbing passes around the sides.
function pack(b, s, side, a, y, w, h, d, { depth = 0.025, straps = false, label = null } = {}) {
  const { at, inward } = side;
  const outline = (scale, rise) => rounded(a, y + rise, w * scale, h * scale, Math.min(w, h) * 0.16 * scale, 2);
  loft(b.softBag, [[outline(0.82, 0), depth], [outline(1, 0), depth + d * 0.34],
    [outline(0.96, 0.008), depth + d * 0.79], [outline(0.78, -0.012), depth + d]], at, a, y, inward);
  for (const dx of straps ? [-0.28, 0.28] : []) {
    const x = a + w * dx;
    const half = Math.min(0.021, w * 0.04);
    const profile = [[-0.5, 0.28], [-0.48, 0.78], [-0.38, 0.99], [0.35, 0.99], [0.49, 0.79], [0.5, 0.28]];
    for (let i = 1; i < profile.length; i += 1) {
      const [v0, z0] = profile[i - 1];
      const [v1, z1] = profile[i];
      const p = (u, v, z) => at(x + u, y + h * v, depth + d * z + 0.009);
      quad(b.webbing, [p(-half, v0, z0), p(half, v0, z0), p(half, v1, z1), p(-half, v1, z1)], inward);
    }
    stick(b.print, s.print('buckle'), at(x, y + h * 0.26, depth + d + 0.012), inward, 2 * half + 0.007, 0.026);
  }
  if (label) stick(b.print, s.print(label), at(a, y - h * 0.12, depth + d + 0.003), inward, w * 0.38, h * 0.27);
}

// Cut the front of a proud metal frame back to its opening.
function bezel(into, a, y, w, h, r, edge, back, front, { at, inward }) {
  const outline = rounded(a, y, w, h, r, 3);
  const inside = rounded(a, y, w - 2 * edge, h - 2 * edge, Math.max(0.008, r - edge), 3);
  band(into, inside, outline, (u, v) => at(u, v, front), inward);
  reveal(into, inside, (u, v, d) => at(u, v, front - d), front - back, [a, y]);
  skirt(into, outline, (u, v, d) => at(u, v, front - d), front - back, [a, y]);
}

function viewport(zone, b, id, side, a, y, { w, h, r, frame }, name) {
  const pane = roundWindow(zone, b.frame, id, side, a, y, w, h, { r, frame, name });
  const { at, inward } = onWall(id, side);
  const edge = rounded(a, y, w, h, r);
  const gasket = rounded(a, y, w + 0.039, h + 0.039, r + 0.0195);
  const shell = rounded(a, y, w + 2 * frame, h + 2 * frame, r + frame);
  band(b.trim, edge, gasket, (u, v) => at(u, v, 0.033), inward);
  skirt(b.door, shell, (u, v, d) => at(u, v, 0.03 - d), 0.03, [a, y]);
  return pane;
}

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
const LIT = [3, 5, 7, 9, 11, 13, 17, 20, 23, 26, 29, 31, 32, 34, 35, 36, 38, 41, 43, 47];
function lampGrid(pen, w, h) {
  pen.fillStyle = '#211E1A';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [10, 5];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const [x, y, cw, ch] = [(w * (c + 0.13)) / cols, (h * (r + 0.14)) / rows, (w * 0.74) / cols, (h * 0.72) / rows];
      pen.fillStyle = '#6F6351';
      pen.fillRect(x - 1, y - 1, cw + 2, ch + 2);
      if (LIT.includes(r * cols + c)) {
        pen.shadowColor = 'rgba(255, 200, 97, 0.9)';
        pen.shadowBlur = ch * 0.8;
        pen.fillStyle = '#FFD37C';
        pen.fillRect(x, y, cw, ch);
        pen.shadowBlur = 0;
        pen.fillStyle = '#FFF2C5';
        pen.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      } else {
        pen.fillStyle = '#423B32';
        pen.fillRect(x, y, cw, ch);
        pen.fillStyle = '#242321';
        pen.fillRect(x + cw * 0.25, y + ch * 0.45, cw * 0.5, 1);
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
    noticeA: { w: 96, h: 128, draw: notice(1) },
    noticeB: { w: 96, h: 128, draw: notice(2) },
    kbBlack: { w: 250, h: 85, draw: keys('#1E2124', '#3E4246') },
    kbBeige: { w: 230, h: 80, draw: keys('#CFC8B4', '#ECE7D8') },
    record: { w: 96, h: 28, draw: card(['RECORD'], { ground: '#1E2124', ink: '#F0EEE6', edge: '#55595D' }) },
    plate: { w: 96, h: 26, draw: card(['HATCH 6-2'], { ground: '#ECEBE4' }) },
    pouch: { w: 112, h: 74, draw: notice(3) },
    pack: { w: 112, h: 74, draw: notice(4) },
    buckle: { w: 48, h: 36, draw: (pen, w, h) => {
      pen.fillStyle = '#848980';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#212626';
      pen.fillRect(4, 6, w - 8, h - 12);
      pen.fillStyle = '#72766A';
      pen.fillRect(0, h * 0.42, w, h * 0.16);
    } },
    locker: { w: 120, h: 54, draw: card(['AUXILIARY', 'STOWAGE'], { ground: '#6F848A', ink: '#151F22' }) },
    comms: { w: 140, h: 23, draw: card(['EARTH LINK  /  COMMS'], { ground: '#323D42', ink: '#E5E8E0', edge: '#7F8988' }) },
    hatch: { w: 94, h: 25, draw: card(['PRESSURE HATCH'], { ground: '#ECE7D9' }) },
    clipped: { w: 160, h: 100, draw: white('box') },
  };
  ITEMS.forEach((item, i) => {
    print[`drawer${i}`] = { w: 112, h: 44, draw: card([item, `6-${'AB'[i % 2]}${Math.floor(i / 2) + 1}`], { ground: '#454E50', ink: '#F0F1E7', edge: '#9CA29D' }) };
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
const SHARED = ['floor', 'greyQuilt', 'brownQuilt', 'tealQuilt', 'tealTile', 'frame', 'door', 'rim', 'bolt', 'dark', 'blue', 'desk', 'steel', 'rail', 'oval', 'cool'];
const LOCAL = {
  softBag: new THREE.MeshStandardMaterial({ color: '#D7D8D1', roughness: 0.92 }),
  webbing: new THREE.MeshStandardMaterial({ color: '#747665', roughness: 0.95 }),
  canvas: new THREE.MeshStandardMaterial({ color: '#414752', roughness: 0.86 }),
  seatBlue: new THREE.MeshStandardMaterial({ color: '#295769', roughness: 0.82 }),
  vinyl: new THREE.MeshStandardMaterial({ color: '#35434C', roughness: 0.62 }),
  trim: new THREE.MeshStandardMaterial({ color: '#788787', roughness: 0.47, metalness: 0.14 }),
  glass: new THREE.MeshStandardMaterial({ color: '#17404C', roughness: 0.19, metalness: 0.25, emissive: '#123C4D', emissiveIntensity: 0.23 }),
};
function heaps() {
  return Object.fromEntries([...SHARED, ...Object.keys(LOCAL), 'glow', 'print'].map((name) => [name, bin()]));
}
function finish(zone, b, s, prefix) {
  meshes(zone, b, { ...surfaces(), ...LOCAL, glow: s.glowing, print: s.printed }, `lab-${prefix}`);
}

const RETURN = 0.16;
const QUILT_SCALE = 1.35 / Math.SQRT2;
const quiltUV = (a, y) => [(a + y) * QUILT_SCALE, (y - a) * QUILT_SCALE];

// Draw the continuous cove at the sidewall-to-ceiling join, with the stitch pitch
// carried around the quarter round and gentle normals across the return.
function cove(into, x, z, inward, diamond) {
  const start = into.position.length / 3;
  const width = RETURN;
  const at = (a, t) => [a, Y1 - width + width * Math.sin(t), z + inward * width * (1 - Math.cos(t))];
  const normal = (t) => [0, -Math.sin(t), inward * Math.cos(t)];
  const uv = (a, t) => {
    const height = Y1 - width + width * t;
    return diamond ? quiltUV(a, height) : [a, height];
  };
  for (let i = 0; i < 8; i += 1) {
    const lo = i * PI / 16;
    const hi = (i + 1) * PI / 16;
    quad(into, [at(x[0], lo), at(x[1], lo), at(x[1], hi), at(x[0], hi)], normal((lo + hi) / 2),
      [uv(x[0], lo), uv(x[1], lo), uv(x[1], hi), uv(x[0], hi)], [normal(lo), normal(lo), normal(hi), normal(hi)]);
  }
  (into.fixed ??= []).push([start, into.position.length / 3]);
}

// Leave the deck and hatch locations exactly on the plan. The cove and kick rails
// fit in the wall margin, outside the travel lanes.
function shell(b, id, walls, holes = {}) {
  const { x, z } = ROOMS[id];
  const corners = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(b.floor, corners, Y0, 1);
  plate(b[walls.ceiling], [[x[0], z[0] + RETURN], [x[1], z[0] + RETURN], [x[1], z[1] - RETURN], [x[0], z[1] - RETURN]], Y1, -1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const cut = OPENINGS.filter((o) => o.room === id && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const [from, to] = alongX ? x : z;
    const at = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[side];
    const inward = side[0] === '-' ? 1 : -1;
    const fabric = walls[side];
    const into = b[fabric];
    const start = into.position.length / 3;
    wall(into, { across: alongX ? 'z' : 'x', at, from, to, low: Y0, high: alongX ? Y1 - RETURN : Y1, facing: inward, holes: [...cut, ...(holes[side] ?? [])] });
    const diamond = fabric === 'brownQuilt' || fabric === 'tealQuilt';
    if (diamond) {
      const end = into.position.length / 3;
      for (let i = start * 2; i < end * 2; i += 2) {
        [into.uv[i], into.uv[i + 1]] = quiltUV(into.uv[i], into.uv[i + 1]);
      }
      (into.fixed ??= []).push([start, end]);
    }
    if (alongX) {
      cove(into, x, at, inward, diamond);
      span(b.trim, [x[0], Y0, at], [x[1], H(0.12), at + inward * 0.037]);
      span(b.rail, [x[0], H(0.108), at], [x[1], H(0.13), at + inward * 0.042]);
    }
  }
  for (const o of OPENINGS.filter((entry) => entry.room === id && entry.shape === 'round')) hatchRim(b.rim, b.bolt, o);
}

// White bales under a crossed elastic net (32), bounded by a rail at the top and foot.
function nettedBags(b, s, id, side, a, wide, boxes = 6) {
  const wallSide = onWall(id, side);
  const { at } = wallSide;
  const half = wide / 2;
  for (let i = 0; i < boxes; i += 1) {
    const mid = a + (i % 2 ? 1 : -1) * wide * 0.255;
    pack(b, s, wallSide, mid, H(1.05 + Math.floor(i / 2) * 0.34), wide / 2 - 0.018, 0.34, 0.15 + hash(i) * 0.025);
  }
  const top = 0.86 + boxes * 0.18;
  for (const y of [0.86, top]) rod(b.trim, at(a - half, H(y), 0.08), at(a + half, H(y), 0.08), 0.017, 6);
  for (const sign of [-1, 1]) {
    for (const y of [0.86, 1.22]) {
      const z = sign * (y === 0.86 ? half : half * 0.9);
      pipe(b.rim, [at(a + z, H(y), 0.09), at(a + z * 0.65, H(y + 0.17), 0.2),
        at(a - z * 0.65, H(top - 0.14), 0.209), at(a - z, H(top), 0.09)], 0.007, 5);
    }
  }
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
  span(b.trim, [x0 - 0.024, H(MON.low - 0.025), AFT], [x1 + 0.024, H(MON.high + 0.028), AFT + 0.076], ['-w']);
  span(b.dark, [x0, H(MON.low), AFT + 0.076], [x1, H(MON.high), AFT + 0.084], ['-w']);
  for (const unit of UNITS) {
    const lo = MON.rows[unit.rows[0]][0];
    const hi = MON.rows[unit.rows[unit.rows.length - 1]][1];
    const cx = x0 + colW * (unit.col + 0.5);
    const cy = H((lo + hi) / 2);
    const [w, h] = [colW - 0.03, hi - lo - 0.02];
    const deep = { screen: 0.16, switch: 0.1, white: 0.13 }[unit.kind] + 0.02 * hash(unit.col * 5 + unit.rows[0]);
    const front = AFT + 0.084 + deep;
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
      for (const y of [cy - h * 0.4, cy + h * 0.4]) {
        for (const x of [cx - w * 0.42, cx + w * 0.42]) cube(b.door, 0.012, 0.012, 0.01, x, y, front + 0.006);
      }
    } else {
      stick(b.print, s.print(unit.face), [cx, cy, front + 0.002], n, w - 0.03, h - 0.03);
      cube(b.rail, 0.08, 0.016, 0.02, cx, cy - h / 2 + 0.03, front + 0.01);
    }
  }
  // A removable wiring rail and its captive fasteners run beneath the instruments.
  span(b.trim, [x0, H(DESK.top + 0.008), AFT + 0.08], [x1, H(MON.low + 0.01), AFT + 0.23]);
  for (let i = 0; i < 15; i += 1) {
    const x = x0 + 0.06 + i * (x1 - x0 - 0.12) / 14;
    cube(b.bolt, 0.018, 0.019, 0.012, x, H(DESK.top + 0.025), AFT + 0.234);
  }
}

function pull(b, x, y, z, width) {
  for (const sign of [-1, 1]) cube(b.trim, 0.017, 0.017, 0.022, x + sign * width / 2, y, z + 0.009);
  rod(b.rail, [x - width / 2, y, z + 0.022], [x + width / 2, y, z + 0.022], 0.008, 6);
}

// Continuous bench, inset cupboard doors, shelf bins and a white table with a folding strut.
function desk(b, s) {
  const [left, x1] = DESK.x;
  const x0 = RACK.x[1] + 0.025;
  const front = DESK.front - 0.06;
  span(b.dark, [x0, H(0.07), AFT], [x1, H(DESK.top - 0.04), front], ['-w']);
  span(b.trim, [left + 0.025, Y0, AFT], [x1 - 0.025, H(0.085), front - 0.065], ['-w', '-v']);
  span(b.frame, [left, H(DESK.top - 0.034), AFT], [x1, H(DESK.top), front + 0.036], ['-w']);
  span(b.trim, [left, H(DESK.top - 0.04), front + 0.035], [x1, H(DESK.top - 0.008), front + 0.047]);
  for (const [a, c, y0, y1] of [
    [x0, x0 + 0.54, 0.11, 0.84], [x0 + 0.56, x1 - 0.02, 0.62, 0.84],
    [x0 + 0.56, x1 - 0.02, 0.38, 0.59], [x0 + 0.56, x1 - 0.78, 0.11, 0.28], [x1 - 0.76, x1, 0.11, 0.28],
  ]) {
    span(a === x0 ? b.door : b.desk, [a + 0.012, H(y0), front], [c - 0.012, H(y1), front + 0.023]);
    pull(b, (a + c) / 2, H(y0 + (y1 - y0) * 0.7), front + 0.023, 0.11);
    if (a === x0) stick(b.print, s.print('locker'), [(a + c) / 2, H(0.42), front + 0.024], [0, 0, 1], 0.19, 0.08);
  }
  for (const x of [x0 + 0.88, x0 + 1.18, x1 - 0.44]) {
    span(b.trim, [x - 0.13, H(0.285), front - 0.19], [x + 0.13, H(0.372), front + 0.003]);
    span(b.frame, [x - 0.1, H(0.308), front + 0.004], [x + 0.1, H(0.327), front + 0.009]);
  }
  const { fold } = DESK;
  span(b.frame, [fold.x[0], H(fold.top - 0.034), front + 0.024], [fold.x[1], H(fold.top), fold.out]);
  rod(b.trim, [fold.x[0] + 0.05, H(fold.top - 0.03), front + 0.03], [fold.x[1] - 0.05, H(fold.top - 0.03), front + 0.03], 0.014, 6);
  for (const [edge, sign] of [[fold.x[0], 1], [fold.x[1], -1]]) {
    const x = edge + sign * 0.14;
    const foot = edge + sign * 0.33;
    rod(b.trim, [x, H(fold.top - 0.042), fold.out - 0.022], [foot, H(0.29), front + 0.034], 0.021, 6);
    cube(b.trim, 0.058, 0.11, 0.025, foot, H(0.29), front + 0.026);
  }
  stick(b.print, s.print('noticeB'), [fold.x[0] + 0.23, H(fold.top + 0.002), fold.out - 0.07],
    [0, 1, 0], 0.23, 0.12, [0, 0, -1]);
  // Two shallow open trays live under the auxiliary screen.
  const [a, c] = RACK.x;
  for (const x of [a + 0.21, c - 0.21]) {
    cube(b.trim, 0.29, 0.05, 0.19, x, H(0.94), AFT + 0.38);
    cube(b.frame, 0.26, 0.012, 0.16, x, H(0.967), AFT + 0.38);
    for (const dx of [-0.144, 0.144]) cube(b.door, 0.017, 0.084, 0.19, x + dx, H(0.973), AFT + 0.38);
    cube(b.door, 0.29, 0.036, 0.014, x, H(0.98), AFT + 0.476);
    stick(b.print, s.print('clipped'), [x, H(0.982), AFT + 0.484], [0, 0, 1], 0.11, 0.029);
  }
}

// The eight white soft-front drawers sit on separate rails in two stacks under the screen.
function drawers(b, s) {
  const [x0, x1] = RACK.x;
  const [z0, z1] = RACK.z;
  const n = [0, 0, 1];
  const side = { at: (a, y, d = 0) => [a, y, z1 - 0.18 + d], inward: n };
  span(b.dark, [x0, H(0.075), z0], [x1, H(RACK.top), z1 - 0.13], ['-w']);
  for (const x of [x0, (x0 + x1) / 2, x1]) span(b.trim, [x - 0.012, H(0.06), z0], [x + 0.012, H(RACK.top), z1 + 0.004]);
  for (let row = 0; row < 5; row += 1) {
    const y = 0.075 + row * 0.198;
    span(b.door, [x0, H(y - 0.024), z0], [x1, H(y), z1 + 0.006]);
  }
  const wide = (x1 - x0) / 2;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const cx = x0 + wide * (col + 0.5);
      const cy = H(0.171 + 0.198 * row);
      pack(b, s, side, cx, cy, wide - 0.035, 0.17, 0.147 + 0.009 * hash(row * 3 + col), {
        label: `drawer${(3 - row) * 2 + col}`,
      });
      pull(b, cx, cy + 0.036, z1 - 0.007, 0.09);
    }
  }
  const mid = (x0 + x1) / 2;
  span(b.door, [mid - 0.28, H(1.06), AFT + 0.02], [mid + 0.28, H(1.28), AFT + 0.3], ['-w']);
  stick(b.glow, s.glow('unitLamps'), [mid, H(1.17), AFT + 0.302], n, 0.49, 0.116);
}

// The flat screen on its arm (32), the outside camera's picture: the screen itself (flagged
// 'screen', with its twin that holds the picture), its black bezel, the arm and the wall plate.
function flatScreen(zone, b) {
  const [x, y, z] = SCREEN.at;
  span(b.dark, [x - SCREEN.w / 2 - 0.04, y - SCREEN.h / 2 - 0.045, z - 0.05], [x + SCREEN.w / 2 + 0.04, y + SCREEN.h / 2 + 0.04, z - 0.004]);
  bezel(b.trim, x, y, SCREEN.w + 0.079, SCREEN.h + 0.078, 0.042, 0.029, z - AFT - 0.05, z - AFT + 0.018, onWall('lab', '-z'));
  span(b.trim, [x - 0.10, y - 0.12, AFT], [x + 0.1, y + 0.12, AFT + 0.065], ['-w']);
  for (const dy of [-0.07, 0.07]) pipe(b.rail, [[x, y + dy, AFT + 0.05], [x - 0.14, y + dy, AFT + 0.2], [x, y + dy, z - 0.05]], 0.025, 8);
  for (const dx of [-0.29, -0.24, -0.19]) cube(b.cool, 0.013, 0.004, 0.004, x + dx, y - SCREEN.h / 2 - 0.029, z + 0.021);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ color: COLOURS.screen }));
  screen.position.set(x, y, z);
  screen.name = 'endurance-lab-screen';
  screen.userData.outside = 'screen';
  zone.add(screen);
  return { screen, held: twinScreen(screen) };
}

// Ribbed upholstery over a rounded back with an exposed shell and grip rails.
function seatBack(b, x, z, sign, w, bottom, top, fabric) {
  const cy = H((bottom + top) / 2);
  const h = top - bottom;
  const at = (a, y, d = 0) => [a, y, z + sign * d];
  const n = [0, 0, sign];
  const rim = rounded(x, cy, w, h, 0.061, 3);
  const pad = rounded(x, cy + 0.002, w - 0.052, h - 0.036, 0.044, 3);
  face(b.trim, rim, (a, y) => at(a, y, -0.09), [0, 0, -sign]);
  loft(b.trim, [[rim, -0.09], [rim, -0.044], [pad, -0.025]], at, x, cy, n);
  loft(b[fabric], [[pad, -0.024], [rounded(x, cy, w - 0.057, h - 0.056, 0.041, 3), 0.015]], at, x, cy, n);
  const count = Math.round(h / 0.042);
  for (let i = 0; i < count; i += 1) {
    const y = H(bottom + h * (i + 1) / (count + 1));
    const inset = i === 0 || i === count - 1 ? 0.017 : 0;
    rod(b[fabric], at(x - w / 2 + 0.043 + inset, y, 0.016), at(x + w / 2 - 0.043 - inset, y, 0.016), 0.013, 6);
  }
  for (const dx of [-w / 2 + 0.009, w / 2 - 0.009]) rod(b.trim, at(x + dx, H(bottom + 0.04), -0.046), at(x + dx, H(top - 0.035), -0.052), 0.014, 8);
}

function seatPan(b, x, z, sign, w, fabric) {
  const at = (a, c, d = 0) => [a, H(0.428 + d), c];
  const mid = z + sign * 0.187;
  const rim = rounded(x, mid, w, 0.43, 0.052, 3);
  const pad = rounded(x, mid, w - 0.035, 0.40, 0.045, 3);
  loft(b.trim, [[rim, -0.029], [rim, 0.002]], at, x, mid, [0, 1, 0]);
  loft(b[fabric], [[rim, 0.004], [pad, 0.054]], at, x, mid, [0, 1, 0]);
  for (let i = 0; i < 7; i += 1) {
    const row = mid - 0.144 + i * 0.048;
    rod(b[fabric], at(x - w / 2 + 0.045, row, 0.051), at(x + w / 2 - 0.045, row, 0.051), 0.012, 6);
  }
}

// The slate ribbed chair and floor stowage on the console side of the deck.
function aftClutter(b, s) {
  const [x0, x1] = AFT_SEAT.x;
  const mid = (x0 + x1) / 2;
  const back = AFT + 0.18;
  span(b.door, [mid - 0.29, Y0, back], [mid + 0.29, H(0.4), back + 0.3]);
  seatPan(b, mid, back, 1, 0.66, 'canvas');
  seatBack(b, mid, back, 1, 0.66, 0.44, 1.58, 'canvas');
  const side = onWall('lab', '-z');
  pack(b, s, side, mid, H(1.98), 0.74, 0.39, 0.16, { straps: true, label: 'pack' });
  for (const x of [x0 - 0.27, x1 + 0.24]) {
    pack(b, s, side, x, H(0.22), 0.43, 0.43, 0.37, { straps: true, label: 'pouch' });
  }
  const { x: [a, c], z: [d, e] } = ROOMS.lab;
  for (const [x, z] of [[a + 0.2, d + 0.09], [c - 0.2, d + 0.09]]) {
    pipe(b.trim, [[x, H(0.1), z], [x, H(2.06), z], [x, H(2.2), z + 0.07]], 0.024, 8);
  }
  const [x, z] = LAYOUT.drawers.at;
  span(b.trim, [x - 0.46, H(0.06), AFT], [x + 0.46, H(0.91), z + 0.24], ['-w']);
  span(b.frame, [x - 0.48, H(0.91), AFT], [x + 0.48, H(0.95), z + 0.26], ['-w']);
  for (const [dx, cell] of [[-0.23, 'vent'], [0.23, 'dial']]) {
    cube(b.door, 0.435, 0.7, 0.026, x + dx, H(0.48), z + 0.255);
    stick(b.print, s.print(cell), [x + dx, H(0.56), z + 0.269], [0, 0, 1], 0.32, 0.23);
    pull(b, x + dx, H(0.78), z + 0.27, 0.12);
  }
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
  band(b.trim, inset(a, y, w, h, r, 0.05), inset(a, y, w, h, r, 0.039), (pa, py) => at(pa, py, 0.016), inward);
  const [p, q] = [at(a + w * 0.33, y + h * 0.3, 0.036), at(a - w * 0.33, y - h * 0.3, 0.036)];
  rod(b.blue, p, q, 0.017, 6);
  for (const end of [p, q]) cube(b.steel, 0.04, 0.04, 0.02, end[0], end[1], end[2] + 0.008);
  stick(b.print, s.print('plate'), at(a, y + h / 2 - 0.05, 0.017), inward, 0.16, 0.04);
}

// Flight-deck seating, including the pack webbing and the clear deck immediately ahead.
function blueSeat(b, s, [x, z], paired) {
  const back = z + 0.1;
  const width = paired ? 0.75 : 0.56;
  span(b.door, [x - width / 2 + 0.04, Y0, z - 0.24], [x + width / 2 - 0.04, H(0.4), back + 0.12]);
  span(b.trim, [x - width / 2 + 0.045, H(0.08), z - 0.244], [x + width / 2 - 0.045, H(0.115), z - 0.238]);
  seatPan(b, x, back, -1, width, 'seatBlue');
  if (paired) {
    for (const dx of [-0.19, 0.19]) seatBack(b, x + dx, back, -1, 0.37, 0.45, 1.49, 'seatBlue');
  } else {
    seatBack(b, x, back, -1, width, 0.45, 1.61, 'seatBlue');
    for (const dx of [-0.145, 0.145]) {
      span(b.webbing, [x + dx - 0.022, H(0.72), back - 0.038], [x + dx + 0.022, H(1.47), back - 0.027]);
      stick(b.print, s.print('buckle'), [x + dx, H(0.84), back - 0.039], [0, 0, -1], 0.051, 0.035);
    }
  }
  const side = onWall('lab', '+z');
  pack(b, s, side, x, H(1.78), width + 0.06, 0.43, 0.22, { straps: true, label: 'pack' });
  for (const dx of [-0.26, 0, 0.26]) pack(b, s, side, x + dx, H(2.116), 0.25, 0.23, 0.19, { depth: 0.035 });
}

// The fore wall, the teal quilted seating side (34, 35): the columns of a window over a hatch cover;
// the column of three small lit windows; the two seats; the small grey meter panel over its grille
// and the duffel on the floor; the blue-framed gauge panel over the white table, and pipes up the
// corner by it. Returns the windows' panes.
function seatingSide(zone, b, s) {
  const panes = COLUMNS.map((a, i) => viewport(zone, b, 'lab', '+z', a, H(PANEL.upper), PANEL, `endurance-lab-window${i + 1}`));
  for (const a of COLUMNS) hatchCover(b, s, a, H(PANEL.lower));
  // The three small lit windows, in a dark panel.
  const { at, inward } = onWall('lab', '+z');
  span(b.dark, [SMALL.x - 0.204, H(0.86), FORE - 0.013], [SMALL.x + 0.204, H(2.112), FORE], ['+w']);
  for (const y of SMALL.ys) {
    const inner = rounded(SMALL.x, H(y), SMALL.side, SMALL.side, 0.05);
    band(b.frame, inner, rounded(SMALL.x, H(y), SMALL.side + 0.1, SMALL.side + 0.1, 0.1), (pa, py) => at(pa, py, 0.05), inward);
    reveal(b.frame, inner, (pa, py, d) => at(pa, py, 0.05 - d), 0.03, [SMALL.x, H(y)]);
    face(b.cool, inner, (pa, py) => at(pa, py, 0.02), inward);
  }
  LAYOUT.labSeats.forEach((eye, i) => blueSeat(b, s, eye, i === 0));
  // The meter panel and its grille under the second column.
  span(b.door, [METER - 0.2, H(0.62), FORE - 0.14], [METER + 0.2, H(0.8), FORE], ['+w']);
  stick(b.glow, s.glow('meterPanel'), [METER, H(0.71), FORE - 0.142], inward, 0.38, 0.16);
  span(b.door, [METER - 0.22, H(0.18), FORE - 0.11], [METER + 0.22, H(0.58), FORE], ['+w', '-w']);
  span(b.dark, [METER - 0.19, H(0.21), FORE - 0.1], [METER + 0.19, H(0.55), FORE - 0.02]);
  for (let i = 0; i < 9; i += 1) span(b.rail, [METER - 0.19, H(0.225 + i * 0.037), FORE - 0.115], [METER + 0.19, H(0.24 + i * 0.037), FORE - 0.1]);
  // The duffel strapped on the floor.
  pack(b, s, onWall('lab', '+z'), DUFFEL, H(0.265), 0.76, 0.51, 0.22, { straps: true, label: 'pack' });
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
  span(b.frame, [gx - 0.4, H(0.79), FORE - 0.267], [gx + 0.4, H(0.83), FORE]);
  span(b.trim, [gx - 0.4, H(0.785), FORE - 0.27], [gx + 0.4, H(0.802), FORE - 0.252]);
  for (const x of [gx - 0.29, gx + 0.29]) rod(b.trim, [x, H(0.79), FORE - 0.24], [x, H(0.49), FORE - 0.025], 0.016, 6);
  for (const dx of [-0.21, 0.06, 0.15]) {
    pipe(b.trim, [[gx + dx, H(1.76), FORE - 0.05], [gx + dx, H(1.95), FORE - 0.05],
      [gx + dx + 0.09, H(2.03), FORE - 0.058]], 0.018, 8);
  }
  const bottle = GAUGES.x + 0.42;
  rod(b.trim, [bottle, H(0.3), FORE - 0.091], [bottle, H(0.72), FORE - 0.091], 0.056, 12);
  rod(b.frame, [bottle, H(0.35), FORE - 0.091], [bottle, H(0.68), FORE - 0.091], 0.057, 12);
  face(b.trim, oval(bottle, FORE - 0.091, 0.056, 0.056, 12), (x, z) => [x, H(0.72), z], [0, 1, 0]);
  cube(b.rim, 0.045, 0.07, 0.048, bottle, H(0.736), FORE - 0.091);
  return panes;
}

// The park position keeps the entire aperture free. The wheel, dark gasket and inset
// glass break up the white pressure face at the edge of the wider seating view (35).
function parkedHatch(b, s) {
  const { at, inward } = onWall('lab', '-x');
  const z = 5.15;
  const y = H(1.01);
  const disc = (r, steps = 32) => oval(z, y, r, r, steps);
  loft(b.trim, [[disc(0.803), 0.02], [disc(0.838), 0.06], [disc(0.838), 0.114]], at, z, y, inward);
  const glass = oval(z + 0.14, y + 0.12, 0.225, 0.225, 32);
  const gasket = oval(z + 0.14, y + 0.12, 0.275, 0.275, 32);
  const recess = oval(z + 0.14, y + 0.12, 0.314, 0.314, 32);
  // Both rims are contained by the leaf. Triangulate with a hole where their centers differ.
  const points = [...disc(0.789), ...recess];
  const vec = (outline) => outline.map(([u, v]) => new THREE.Vector2(u, v));
  for (const ids of THREE.ShapeUtils.triangulateShape(vec(disc(0.789)), [vec(recess)])) {
    tri(b.frame, ...ids.map((i) => at(...points[i], 0.145)), inward);
  }
  band(b.door, disc(0.789), disc(0.836), (a, h) => at(a, h, 0.145), inward);
  skirt(b.door, disc(0.836), (a, h, d) => at(a, h, 0.145 - d), 0.031, [z, y]);
  band(b.door, gasket, recess, (a, h) => at(a, h, 0.146), inward);
  band(b.rim, glass, gasket, (a, h) => at(a, h, 0.147), inward);
  reveal(b.rim, glass, (a, h, d) => at(a, h, 0.147 - d), 0.019, [z + 0.14, y + 0.12]);
  face(b.glass, glass, (a, h) => at(a, h, 0.13), inward);
  for (const [dx, dy] of [[-0.49, -0.34], [0.4, -0.38]]) {
    const boss = oval(z + dx, y + dy, 0.061, 0.061, 12);
    loft(b.trim, [[boss, 0.146], [boss, 0.175], [oval(z + dx, y + dy, 0.051, 0.051, 12), 0.185]], at, z + dx, y + dy, inward);
  }
  stick(b.print, s.print('hatch'), at(z - 0.24, y + 0.47, 0.147), inward, 0.235, 0.062);
  pipe(b.rail, [at(z - 0.57, y - 0.18, 0.147), at(z - 0.57, y - 0.18, 0.22),
    at(z - 0.57, y + 0.22, 0.22), at(z - 0.57, y + 0.22, 0.147)], 0.018, 8);
}

// Three recessed oval fixtures, lit through their frosted centers.
function ovalLamps(zone, b) {
  const [first, last] = LAYOUT.labLamps;
  const down = [0, -1, 0];
  const fixtures = [[first[0], 1.84], [(first[0] + last[0]) / 2, 3.2], [last[0], 4.58]];
  for (const [x, z] of fixtures) {
    const glass = oval(x, z, 0.265, 0.116);
    const lip = oval(x, z, 0.286, 0.131);
    const rim = oval(x, z, 0.34, 0.165);
    face(b.oval, glass, (a, c) => [a, Y1 - 0.028, c], down);
    band(b.door, glass, lip, (a, c) => [a, Y1 - 0.029, c], down);
    band(b.trim, lip, rim, (a, c) => [a, Y1 - 0.023, c], down);
    skirt(b.trim, rim, (a, c, d) => [a, Y1 - 0.023 + d, c], 0.023, [x, z]);
  }
  return [fixtures[0], fixtures[2]].map(([x, z]) => lamp(zone, [x, Y1 - 0.63, z], LAMPS.oval, { power: 2.85, reach: 6.8 }));
}

function buildLab(zone, s) {
  const b = heaps();
  const walls = { ceiling: 'door', '-x': 'tealTile', '+x': 'greyQuilt', '-z': 'greyQuilt', '+z': 'tealQuilt' };
  shell(b, 'lab', walls, { '+z': COLUMNS.map((a) => rounded(a, H(PANEL.upper), PANEL.w, PANEL.h, PANEL.r)) });
  monitorWall(b, s);
  desk(b, s);
  drawers(b, s);
  aftClutter(b, s);
  const { screen, held } = flatScreen(zone, b);
  const panes = seatingSide(zone, b, s);
  parkedHatch(b, s);
  for (const [side, a] of [['-x', 1.27], ['+x', 1.35], ['+x', 5.14]]) nettedBags(b, s, 'lab', side, a, 1.19);
  for (const z of [AFT + 0.24, FORE - 0.24]) rod(b.trim, [-29.92, Y1 - 0.027, z], [-22.08, Y1 - 0.027, z], 0.014, 6);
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
  const field = pen.createLinearGradient(0, 0, w, h);
  field.addColorStop(0, lit ? '#164E55' : '#153F47');
  field.addColorStop(0.65, '#0A232B');
  field.addColorStop(1, '#07191E');
  pen.fillStyle = field;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 230, 220, 0.055)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 2);
  const ink = lit ? '#C8F7E4' : '#91C2BB';
  pen.strokeStyle = lit ? '#5FD6B0' : '#397C83';
  pen.lineWidth = 3;
  pen.strokeRect(8, 8, w - 16, h - 16);
  say(pen, 'MESSAGES', w * 0.06, h * 0.11, h * 0.08, ink, { align: 'left', max: w * 0.45, track: '3px' });
  say(pen, lit ? 'PLAYBACK' : 'STANDING BY', w * 0.94, h * 0.11, h * 0.056, ink, { align: 'right', weight: 600, max: w * 0.4, track: '2px' });
  pen.fillStyle = ink;
  pen.fillRect(w * 0.06, h * 0.19, w * 0.88, 2);
  const list = ranked(drive.sessions).slice(0, 5);
  // A weak carrier trace remains visible under the message list.
  const trace = [];
  for (let i = 0; i <= 92; i += 1) {
    const carrier = 4 * Math.sin(i * 0.83) + 5 * Math.sin(i * 0.24);
    const pulse = Math.exp(-(((i - 64) / 4) ** 2)) * Math.sin(i * 2.1) * 11;
    trace.push([w * (0.067 + i * 0.0094), h * 0.887 + carrier + pulse]);
  }
  line(pen, trace, '#478F95', 2);
  say(pen, 'RX', w * 0.09, h * 0.958, h * 0.044, ink);
  say(pen, 'DSN  /  BAND S', w * 0.92, h * 0.958, h * 0.044, ink, { align: 'right', max: w * 0.4 });
  if (drive.empty || !list.length) {
    (drive.empty ? EMPTY : ['NO MESSAGES']).forEach((words, i) => say(pen, words, w * 0.08, h * (0.36 + i * 0.12), h * 0.072, ink, { align: 'left', weight: 600, max: w * 0.84 }));
    return;
  }
  list.forEach((entry, i) => {
    const y = h * (0.3 + i * 0.125);
    const state = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = state;
    pen.fillRect(w * 0.06, y - h * 0.035, h * 0.07, h * 0.07);
    pen.font = `600 ${Math.round(h * 0.068)}px ${FACE}`;
    pen.letterSpacing = '1px';
    // The name, cut short with a dot where it would run into the status.
    let name = String(entry.name ?? entry.key).toUpperCase();
    while (name.length > 3 && pen.measureText(name).width > w * 0.43) name = `${name.slice(0, -2)}.`;
    say(pen, name, w * 0.06 + h * 0.11, y, h * 0.068, lit ? '#E8F6EC' : '#86B4A2', { align: 'left', weight: 600, max: w * 0.43 });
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
  const [mid] = CRT.at;
  const faceSide = onWall('comms', '-z');
  for (const x of [x0 + c / 2, x1 - c / 2]) {
    span(b.door, [x - c / 2, H(0.45), AFT], [x + c / 2, H(BAY.top), BAY.deep - 0.015], ['-w']);
    span(b.frame, [x - 0.019, H(0.45), BAY.deep - 0.035], [x + 0.019, H(BAY.top), BAY.deep + 0.012]);
    for (const y of [0.47, 2.17]) cube(b.trim, c + 0.01, 0.043, 0.065, x, H(y), BAY.deep - 0.01);
  }
  for (const x of [x0 + c + 0.013, x1 - c - 0.013]) {
    rod(b.blue, [x, H(0.58), BAY.deep - 0.02], [x, H(2.15), BAY.deep - 0.02], 0.015, 8);
    for (const y of [0.58, 2.15]) cube(b.trim, 0.052, 0.043, 0.037, x, H(y), BAY.deep - 0.018);
  }
  span(b.frame, [x0 - 0.031, H(BAY.top), AFT], [x1 + 0.031, H(2.234), BAY.deep + 0.095], ['-w']);
  span(b.trim, [x0 - 0.031, H(BAY.top - 0.025), BAY.deep + 0.08], [x1 + 0.031, H(BAY.top + 0.008), BAY.deep + 0.096]);
  span(b.vinyl, [x0 + c, H(0.5), AFT], [x1 - c, H(BAY.top), AFT + 0.02], ['-w']);
  stick(b.print, s.print('comms'), [mid, H(2.205), BAY.deep + 0.097], n, 0.34, 0.026);
  // The lamp panel and the camera under it.
  span(b.dark, [mid - 0.334, H(1.827), AFT], [mid + 0.334, H(2.117), AFT + 0.156], ['-w']);
  bezel(b.trim, mid, H(1.972), 0.708, 0.3, 0.03, 0.028, 0.08, 0.175, faceSide);
  stick(b.glow, s.glow('lampGrid'), [mid, H(1.972), AFT + 0.159], n, 0.638, 0.232);
  span(b.door, [mid - 0.13, H(1.661), AFT + 0.04], [mid + 0.13, H(1.774), AFT + 0.113]);
  const aperture = oval(mid, H(1.72), 0.033, 0.033, 16);
  const housing = oval(mid, H(1.72), 0.059, 0.059, 16);
  rod(b.trim, [mid, H(1.72), AFT + 0.11], [mid, H(1.72), AFT + 0.184], 0.059, 16);
  band(b.rim, aperture, housing, (a, y) => faceSide.at(a, y, 0.184), n);
  reveal(b.rim, aperture, (a, y, d) => faceSide.at(a, y, 0.184 - d), 0.018, [mid, H(1.72)]);
  face(b.glass, aperture, (a, y) => faceSide.at(a, y, 0.166), n);
  cube(b.cool, 0.019, 0.011, 0.003, mid + 0.096, H(1.72), AFT + 0.116);
  // The CRT's housing and the lip round its glass.
  const [cx, cy, cz] = CRT.at;
  span(b.dark, [cx - 0.34, cy - 0.255, AFT], [cx + 0.34, cy + 0.25, cz - 0.004], ['-w']);
  bezel(b.rim, cx, cy, CRT.w + 0.09, CRT.h + 0.081, 0.048, 0.031, cz - AFT - 0.018, cz - AFT + 0.04, faceSide);
  for (const dx of [-0.242, 0.242]) cube(b.trim, 0.082, 0.009, 0.012, cx + dx, cy + CRT.h / 2 + 0.026, cz + 0.046);
  // The rack of knobs, its knobs standing out of it.
  span(b.trim, [mid - 0.351, H(0.915), AFT], [mid + 0.351, H(1.103), AFT + 0.164], ['-w']);
  stick(b.glow, s.glow('knobRack'), [mid, H(1.009), AFT + 0.166], n, 0.65, 0.15);
  for (let i = 0; i < 6; i += 1) {
    const x = mid - 0.325 + 0.65 * (0.12 + i * 0.13);
    const y = H(0.997);
    rod(b.trim, [x, y, AFT + 0.164], [x, y, AFT + 0.188], 0.021, 10);
    face(b.vinyl, oval(x, y, 0.018, 0.018, 10), (a, h) => [a, h, AFT + 0.189], n);
    span(b.frame, [x - 0.003, y + 0.007, AFT + 0.189], [x + 0.003, y + 0.014, AFT + 0.191]);
  }
  // The rack of meters.
  span(b.door, [mid - 0.35, H(0.765), AFT], [mid + 0.35, H(0.907), AFT + 0.178], ['-w']);
  stick(b.glow, s.glow('meterRack'), [mid, H(0.836), AFT + 0.181], n, 0.65, 0.12);
  for (const u of [0.36, 0.56]) {
    const x = mid + 0.65 * (u - 0.5);
    for (const dx of [-0.058, 0.058]) cube(b.trim, 0.012, 0.096, 0.015, x + dx, H(0.836), AFT + 0.181);
    for (const dy of [-0.048, 0.048]) cube(b.trim, 0.127, 0.012, 0.015, x, H(0.836 + dy), AFT + 0.181);
  }
  // The red reply key sits on the cheek beside the meters.
  cube(b.trim, 0.123, 0.153, 0.092, KEY[0], KEY[1] - 0.02, KEY[2] - 0.062);
  cube(b.rim, 0.077, 0.077, 0.014, KEY[0], KEY[1], KEY[2] - 0.017);
  stick(b.print, s.print('record'), [KEY[0], KEY[1] - 0.065, KEY[2] - 0.014], n, 0.093, 0.026);
  // The shelves and the keyboards.
  span(b.frame, [mid - 0.395, H(0.688), AFT], [mid + 0.395, H(0.72), 0.951], ['-w']);
  span(b.trim, [mid - 0.39, H(0.683), 0.948], [mid + 0.39, H(0.704), 0.962]);
  span(b.dark, [mid - 0.268, H(0.72), 0.678], [mid + 0.268, H(0.746), 0.89]);
  stick(b.print, s.print('kbBlack'), [mid, H(0.748), 0.784], [0, 1, 0], 0.499, 0.19, [0, 0, -1]);
  stick(b.print, s.print('noticeA'), [mid - 0.332, H(0.722), 0.813], [0, 1, 0], 0.105, 0.17, [0, 0, -1]);
  span(b.vinyl, [x0 + c, H(0.065), AFT], [x1 - c, H(0.5), 0.735], ['-w']);
  span(b.trim, [mid - 0.335, H(0.545), 0.57], [mid + 0.335, H(0.572), 0.843]);
  span(b.frame, [mid - 0.232, H(0.572), 0.648], [mid + 0.232, H(0.601), 0.838]);
  stick(b.print, s.print('kbBeige'), [mid, H(0.603), 0.743], [0, 1, 0], 0.44, 0.172, [0, 0, -1]);
  for (const [dx, cell] of [[-0.236, 'vent'], [0.236, 'dial']]) {
    cube(b.trim, 0.445, 0.34, 0.018, mid + dx, H(0.292), 0.742);
    stick(b.print, s.print(cell), [mid + dx, H(0.255), 0.752], n, 0.15, 0.13);
    pull(b, mid + dx, H(0.4), 0.752, 0.086);
  }

  // The CRT itself, drawn on a canvas of its own and redrawn when what it shows changes.
  const picture = canvasTex(512, 390, (pen, w, h) => drawScreen(pen, w, h));
  const glass = new THREE.PlaneGeometry(CRT.w, CRT.h, 8, 6);
  const points = glass.attributes.position;
  for (let i = 0; i < points.count; i += 1) {
    const u = points.getX(i) / (CRT.w / 2);
    const v = points.getY(i) / (CRT.h / 2);
    points.setZ(i, 0.026 * (1 - u * u) * (1 - v * v));
  }
  glass.computeVertexNormals();
  const screen = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({
    map: picture, emissiveMap: picture, emissive: '#B1E0E8', emissiveIntensity: 0.9,
    roughness: 0.28, metalness: 0.13,
  }));
  screen.position.set(cx, cy, cz);
  screen.name = 'commsScreen';
  zone.add(screen);
  // The MESSAGE WAITING lamp on the rack of meters, and the RECORD key, lamps of their own.
  const waiting = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 6), basic('#9F4423'));
  waiting.scale.z = 0.55;
  waiting.position.set(mid + 0.65 * (0.12 - 0.5), H(0.836), AFT + 0.184);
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
function commsSeat(zone, b, s) {
  const [x, , z] = COMMS.eye;
  const back = z + 0.19;
  span(b.trim, [x - 0.22, Y0, z - 0.21], [x + 0.22, H(0.037), z + 0.25]);
  rod(b.trim, [x, H(0.037), z], [x, H(0.39), z], 0.072, 12);
  rod(b.door, [x, H(0.19), z], [x, H(0.4), z], 0.052, 12);
  span(b.trim, [x - 0.212, H(0.36), z - 0.18], [x + 0.212, H(0.403), z + 0.185]);
  seatPan(b, x, back, -1, 0.58, 'vinyl');
  seatBack(b, x, back, -1, 0.58, 0.45, 1.32, 'vinyl');
  for (const sign of [-1, 1]) {
    const a = x + sign * 0.27;
    pipe(b.trim, [[a, H(0.46), back], [a, H(0.695), z + 0.07],
      [a, H(0.7), z - 0.22]], 0.018, 8);
    cube(b.vinyl, 0.057, 0.028, 0.24, a, H(0.706), z - 0.08);
  }
  const rear = back + 0.103;
  const panel = (a, y, d = 0) => [a, y, rear + d];
  const n = [0, 0, 1];
  const wings = rounded(x, H(0.874), 0.57, 0.865, 0.057);
  loft(b.door, [[wings, -0.025], [wings, 0.014], [rounded(x, H(0.874), 0.515, 0.813, 0.046), 0.037]], panel, x, H(0.874), n);
  pack(b, s, { at: panel, inward: n }, x, H(0.83), 0.45, 0.51, 0.108, { depth: 0.034, label: 'pack' });
  for (const sign of [-1, 1]) {
    const point = (dx, dy, d) => panel(x + sign * dx, H(dy), d);
    pipe(b.rim, [point(-0.244, 0.54, 0.054), point(-0.16, 0.67, 0.156),
      point(0.14, 1.02, 0.155), point(0.242, 1.22, 0.059)], 0.008, 6);
    for (const y of [0.54, 1.22]) {
      const a = x + sign * 0.244;
      cube(b.trim, 0.045, 0.05, 0.021, a, H(y), rear + 0.049);
      cube(b.bolt, 0.017, 0.02, 0.008, a, H(y), rear + 0.062);
    }
  }
  return hitBox(zone, 'commsSeat', 0.62, 1.1, 0.82, x, H(0.55), z + 0.05);
}

// Pouches beside the CRT, a clipped procedure card and wall-mounted supply bins.
function commsWalls(b, s) {
  const aft = onWall('comms', '-z');
  for (const x of [-32.709, -31.235]) {
    for (const y of [1.58, 1.86, 2.139]) {
      pack(b, s, aft, x, H(y), 0.25, 0.25, 0.087, { depth: 0.017, label: 'pouch' });
    }
    rod(b.trim, aft.at(x - 0.141, H(1.43), 0.029), aft.at(x - 0.141, H(2.26), 0.029), 0.011, 6);
  }
  const noticeX = -31.247;
  stick(b.print, s.print('noticeA'), aft.at(noticeX, H(1.067), 0.032), aft.inward, 0.21, 0.29);
  for (const dy of [-0.118, 0.119]) {
    rod(b.trim, aft.at(noticeX - 0.13, H(1.067 + dy), 0.049), aft.at(noticeX + 0.13, H(1.067 + dy), 0.049), 0.006, 6);
  }
  for (const dx of [-0.09, 0.09]) rod(b.trim, aft.at(noticeX + dx, H(0.907), 0.047), aft.at(noticeX + dx, H(1.23), 0.047), 0.005, 4);
  const sideRack = onWall('comms', '-x');
  const { at } = sideRack;
  const rack = [1.73, 2.75];
  for (const y of [0.13, 0.49, 0.85, 1.21, 1.57]) span(b.trim, at(rack[0], H(y), 0.018), at(rack[1], H(y + 0.019), 0.26));
  for (const z of rack) span(b.door, at(z - 0.02, H(0.12), 0.032), at(z + 0.02, H(1.64), 0.267));
  for (let i = 0; i < 4; i += 1) {
    pack(b, s, sideRack, 2.24, H(0.31 + 0.36 * i), 0.91, 0.32, 0.178, { depth: 0.046, straps: true, label: 'pouch' });
  }
}

function buildComms(zone, s) {
  const b = heaps();
  const holes = { '-z': [], '+z': [], '-x': [] };
  for (const [side, a, y] of COMMS_WINDOWS) holes[side].push(rounded(a, H(y), WIN.w, WIN.h, WIN.r));
  const walls = { ceiling: 'vinyl', '-x': 'brownQuilt', '+x': 'brownQuilt', '-z': 'brownQuilt', '+z': 'brownQuilt' };
  shell(b, 'comms', walls, holes);
  const panes = COMMS_WINDOWS.map(([side, a, y], i) => viewport(zone, b, 'comms', side, a, H(y), WIN, `endurance-comms-window${i + 1}`));
  const parts = consoleBay(zone, b, s);
  const seat = commsSeat(zone, b, s);
  commsWalls(b, s);
  nettedBags(b, s, 'comms', '+x', 5.18, 1.3, 4);
  // The console's work lamp spills side light on the bay and the seat back.
  const [lx] = LAYOUT.commsLamps[0];
  const lz = 1.61;
  span(b.trim, [lx - 0.32, Y1 - 0.045, lz - 0.1], [lx + 0.32, Y1, lz + 0.1], ['+v']);
  span(b.oval, [lx - 0.265, Y1 - 0.047, lz - 0.063], [lx + 0.265, Y1 - 0.044, lz + 0.063], ['+v']);
  const light = lamp(zone, [lx + 0.38, Y1 - 0.56, lz - 0.36], '#F6DFC0', { power: 2.30, reach: 5.4 });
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
  const fills = { lab: fill(zones.lab, 0.76), comms: fill(zones.comms, 0.72, '#CDDDE0', '#3A342C') };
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
const WAIT_OFF = new THREE.Color('#9F4423');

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
