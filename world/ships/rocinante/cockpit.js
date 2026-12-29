// The flight deck. The spine carries the shared floors, lights and transport; this part fits the
// instrument wall and the couches onto the deck, and lends ops its display faces. The pilot's seat,
// throttle and return controls keep the same helm parts while the instrument wall and
// couch fittings follow frames 27 and 30–34 of the reference board.
import { THREE, basic, fitFont, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS } from './plan.js';
import { DECKS, CEILING, LAYOUT, REBUILD_LAYOUT, FLIGHT_WELL, COPILOT, HELM, wall } from './plan.js';
import { surfaces, lamps, bin, block, cube, rod, pipe, quad, mesh, meshes, unit, hitBox, crashCouch, buckle, screenFrame, bars, placard, shell, handhold, grating, hash, FACE, SCREEN as INK, LAMPS } from './kit.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = ALL.cockpit;
export const DOORWAYS = WAYS.cockpit;

const PI = Math.PI;
const TAU = PI * 2;
const FL = DECKS.cockpit;
const TOP = CEILING.cockpit;
const CO = LAYOUT.copilot;
const clamp = (v) => Math.min(1, Math.max(0, v));
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// The co-pilot's couch sits behind Alex's and a little to starboard, turned in toward the middle of
// the display wall, and its seat looks the way it faces, 15 degrees up, over Alex's head.
const CO_TURN = CO.turn;
const CO_LOOK = add3(COPILOT.eye, [Math.sin(CO_TURN), 0.27, Math.cos(CO_TURN)], 20);

const RED = new THREE.Color(LAMPS.battle);
const UNLIT = new THREE.Color('#3A1612');           // a battle lamp's lens while it is dark
const GREEN = new THREE.Color(LAMPS.green);
const AMBER = new THREE.Color(LAMPS.amber);
const STILL = { push: 0, kick: 0, flip: 0 };

///////////////
// Frames
///////////////

// A frame in the room: an origin, a yaw (0 leaves +z as +z) and a tilt about the turned x (less
// than 0 leans the +z face up), the point at local [x, y, z] and its three axes.
export function frame(origin, yaw = 0, tilt = 0) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [st, ct] = [Math.sin(tilt), Math.cos(tilt)];
  const u = [c, 0, -s];
  const v = [s * st, ct, c * st];
  const w = [s * ct, -st, c * ct];
  const at = (x, y, z) => [0, 1, 2].map((d) => origin[d] + x * u[d] + y * v[d] + z * w[d]);
  return { origin, yaw, tilt, u, v, w, at };
}

// A box w by h by d about local [x, y, z] of frame f, into a heap.
const piece = (into, f, w, h, d, x, y, z) => block(into, f.at(x, y, z), [f.u, f.v, f.w], [w / 2, h / 2, d / 2]);

// A group that stands where frame f does, for the displays drawn on it.
export function holder(parent, f) {
  const g = new THREE.Group();
  g.position.set(...f.origin);
  g.rotation.set(f.tilt, f.yaw, 0, 'YXZ');
  parent.add(g);
  return g;
}

// The yaw that turns a +z face at `from` toward `to`.
const toward = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

///////////////
// The display wall's slope (as helm.js has it)
///////////////

const face = (y) => {
  const w = wall(y);
  return { half: w.hw - w.c, z: w.zf };
};
const SLOPE_K = (face(FL).z - face(TOP).z) / (TOP - FL);
const OUT = unit([0, SLOPE_K, 1]);                  // out through it
const onFace = (x, y, out = 0) => [x, y + out * OUT[1], face(y).z + out * OUT[2]];

///////////////
// Displays
///////////////

export const ink = (h, k, weight = 600) => `${weight} ${Math.round(h * k)}px ${FACE}`;

// Rings round a mark, contacts on them: a plot.
export function rings(pen, cx, cy, r, contacts = []) {
  pen.strokeStyle = '#1F5662';
  pen.lineWidth = Math.max(1.5, r * 0.025);
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = INK.cyan;
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.1);
  pen.lineTo(cx + r * 0.07, cy + r * 0.08);
  pen.lineTo(cx - r * 0.07, cy + r * 0.08);
  pen.fill();
  for (const [a, k, color] of contacts) {
    pen.fillStyle = color;
    pen.fillRect(cx + Math.cos(a) * r * k - r * 0.04, cy + Math.sin(a) * r * k - r * 0.04, r * 0.08, r * 0.08);
  }
}

// Lines of a readout: [label, value, colour], from y down.
export function readout(pen, x, y, w, h, lines, size = 0.075) {
  lines.forEach(([label, value, color], i) => {
    const at = y + i * h * size * 1.65;
    text(pen, label, x, at, { font: ink(h, size), color: INK.dim, base: 'middle', track: '2px' });
    text(pen, value, x + w, at, { font: ink(h, size), color: color ?? INK.caption, align: 'right', base: 'middle', track: '2px' });
  });
}

// A small display on a couch's arm.
function couchFace(title, seed) {
  return (pen, w, h) => {
    screenFrame(pen, w, h, title);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = i === seed % 4 ? INK.amber : '#3D7C88';
      pen.fillRect(w * 0.06, h * (0.34 + i * 0.15), w * (0.3 + hash(seed * 5 + i) * 0.55), h * 0.06);
    }
  };
}

function lifeFace(pen, w, h) {
  instruments(pen, w, h, 'LIFE SUPPORT');
  readout(pen, w * 0.06, h * 0.38, w * 0.45, h, [
    ['OXYGEN', '20.8%'], ['PRESSURE', '101 KPA'], ['SCRUBBERS', 'READY', LAMPS.green],
  ], 0.105);
  rings(pen, w * 0.76, h * 0.56, h * 0.29, [[1.1, 0.78, '#9CE1CD'], [4.2, 0.62, '#6FC4EE']]);
}
function weaponsFace(pen, w, h) {
  screenFrame(pen, w, h, 'PDC 1-6  ·  TORPS');
  for (let i = 0; i < 6; i += 1) {
    const x = w * (0.06 + (i % 3) * 0.3);
    const y = h * (0.3 + Math.floor(i / 3) * 0.3);
    pen.strokeStyle = INK.cyan;
    pen.lineWidth = Math.max(2, h * 0.012);
    pen.strokeRect(x, y, w * 0.25, h * 0.22);
    pen.fillStyle = LAMPS.green;
    pen.fillRect(x + w * 0.03, y + h * 0.07, w * 0.06, h * 0.08);
    text(pen, `${i + 1}`, x + w * 0.17, y + h * 0.12, { font: ink(h, 0.1, 700), color: '#E8F4F7', align: 'center', base: 'middle' });
  }
}
function commsFace(pen, w, h) {
  screenFrame(pen, w, h, 'COMMS');
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i === 1 ? INK.amber : '#3D7C88';
    pen.fillRect(w * 0.06, h * (0.32 + i * 0.12), w * (0.4 + hash(i + 11) * 0.4), h * 0.045);
  }
}
///////////////
// Building
///////////////

// A crash couch for a station, its leg rest folded down out of the way: on its gimbal, the pedestal
// joined into the deck's heaps, and with `title`, its arm screens turned to whoever lies in it.
function couchAt(zone, mats, bins, live, { at, turn, recline, title = null, seed = 0, face = [0, 0.84, -0.3], secondary = false }) {
  const couch = crashCouch(zone, mats, {
    at,
    turn,
    recline,
    bins,
    live,
    face,
    screens: title ? (arm, side) => sign(arm, 0.32, 0.21, couchFace(side < 0 ? title : 'VITALS', seed + side), { z: 0.0, ppm: 300, fog: false }) : null,
  });
  refitCouch(couch, mats, false, secondary);
  couch.legs.rotation.x = 1.0;
  return couch;
}

// A skin over rings of points, each point with its normal and its place on the map, one ring to the
// next; its triangles are turned to face the way their normals do.
function skin(into, rings, closed = true) {
  for (let i = 1; i < rings.length; i += 1) {
    const [a, b] = [rings[i - 1], rings[i]];
    for (let k = 0; k < (closed ? a.length : a.length - 1); k += 1) {
      const next = (k + 1) % a.length;
      for (const three of [[a[k], b[k], b[next]], [a[k], b[next], a[next]]]) {
        const [p, q, r] = three.map((corner) => corner.p);
        const [e, g] = [add3(q, p, -1), add3(r, p, -1)];
        const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
        if (Math.hypot(...n) < 1e-10) continue;
        const lean = three.reduce((sum, corner) => sum + n[0] * corner.n[0] + n[1] * corner.n[1] + n[2] * corner.n[2], 0);
        for (const corner of lean < 0 ? [three[0], three[2], three[1]] : three) {
          into.position.push(...corner.p);
          into.normal.push(...corner.n);
          into.uv.push(...corner.uv);
        }
      }
    }
  }
}

// An outline [x, y] with each corner turned over `reach` metres either side of it (never past the
// middle of a side) in `steps` steps: its points, each with the way out of the shape there. An
// open one keeps its two ends where they are.
function eased(outline, reach, steps = 2, open = false) {
  const count = outline.length;
  const area = outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % count][1] - y * outline[(i + 1) % count][0], 0);
  const hand = Math.sign(area) || 1;
  const points = [];
  outline.forEach((corner, i) => {
    const way = (from, to) => {
      const [x, y] = [to[0] - from[0], to[1] - from[1]];
      const long = Math.hypot(x, y);
      return { x: x / long, y: y / long, long };
    };
    const [first, last] = [open && i === 0, open && i === count - 1];
    const on = way(corner, outline[(i + 1) % count]);
    const back = way(outline[(i + count - 1) % count], corner);
    const add = (x, y, dx, dy) => {
      const long = Math.hypot(dx, dy) || 1;
      points.push({ x, y, nx: (dy / long) * hand, ny: (-dx / long) * hand });
    };
    if (first || last) {
      const only = first ? on : back;
      add(...corner, only.x, only.y);
      return;
    }
    if (back.x * on.x + back.y * on.y > 0.9999) {
      add(...corner, on.x, on.y);
      return;
    }
    const cut = Math.min(reach, back.long * 0.45, on.long * 0.45);
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      const [u, v] = [(1 - t) ** 2, t ** 2];
      add(corner[0] + cut * (v * on.x - u * back.x), corner[1] + cut * (v * on.y - u * back.y),
        (1 - t) * back.x + t * on.x, (1 - t) * back.y + t * on.y);
    }
  });
  return points;
}

// Armoured frames, console shells and cushions: an outline raised from `back` to `front`, its
// corners turned and its rim rolled over into its face. With `puff`, its whole face is crowned, as
// a stuffed cushion's is, up to the same height; with `closed`, its back is there to be seen too.
function bevel(into, f, outline, back, front, rim = 0.02, puff = false, closed = puff) {
  const width = Math.max(...outline.map(([x]) => Math.abs(x)));
  const height = Math.max(...outline.map(([, y]) => Math.abs(y)));
  const small = Math.min(width, height);
  const points = eased(outline, puff ? 0.05 : Math.min(0.04, small * 0.3), small > 0.12 ? 2 : 1);
  const ring = (s, z, slope) => points.map(({ x, y, nx, ny }) => {
    // The skin's normal where the outline is drawn in to `s` and rises by `slope` as it goes.
    const run = Math.max(0.001, x * nx + y * ny);
    const long = Math.hypot(run, slope);
    const [out, up] = slope < 0 ? [0, -1] : Number.isFinite(slope) ? [slope / long, run / long] : [1, 0];
    // A map runs on down the sides at the size it has over the face.
    const down = slope < 0 ? 0 : front - z;
    return {
      p: f.at(x * s, y * s, z),
      n: [0, 1, 2].map((d) => (nx * f.u[d] + ny * f.v[d]) * out + f.w[d] * up),
      uv: [0.5 + (x * s + nx * down) / (2 * width), 0.5 + (y * s + ny * down) / (2 * height)],
    };
  });
  const rise = puff ? Math.min((front - back) * 0.75, rim * 1.9) : rim;
  const roll = closed ? Math.min(0.02, (front - back - rise) * 0.8) : 0;
  const rings = [ring(1, back + roll, Infinity), ring(1, front - rise, Infinity)];
  if (closed) rings.unshift(ring(0, back, -1), ring(0.93, back, -1));
  if (puff) {
    for (const s of [0.975, 0.91, 0.78, 0.5, 0]) {
      const left = Math.sqrt(1 - s ** 5);
      rings.push(ring(s, front - rise * (1 - left), (rise * 2.5 * s ** 4) / left));
    }
  } else {
    const steps = rim > 0.018 ? 3 : 2;
    for (let i = 1; i <= steps; i += 1) {
      const a = (i / steps) * (PI / 2);
      rings.push(ring(0.93 + 0.07 * Math.cos(a), front - rim + rim * Math.sin(a), i === steps ? 0 : rim / (0.07 * Math.tan(a))));
    }
    rings.push(ring(0, front, 0));
  }
  skin(into, rings);
}

// A lamp's cover, `w` by `h` about [x, y] of frame f, its corners turned and its face domed over
// from `back` to `front`.
const lampGlass = (into, f, w, h, x, y, back, front) =>
  bevel(into, frame(f.at(x, y, 0), f.yaw, f.tilt), octagon(w, h, Math.min(w, h) * 0.3), back, front, (front - back) * 0.7);

// A moulding run along an outline in one piece, `wide` across it and `deep` through it about
// `z`: its edges rounded, its corners turned, no joint anywhere. An `open` one stops at its ends.
function band(into, f, outline, wide, deep, z = 0, open = false) {
  const [w, d] = [wide / 2, deep / 2];
  const r = Math.min(0.022, w * 0.7, d * 0.7);
  const steps = r > 0.008 ? 2 : 1;
  const section = [];
  for (const [i, [sx, sz]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let k = 0; k <= steps; k += 1) {
      const a = (i + k / steps) * (PI / 2);
      section.push([sx * (w - r) + Math.cos(a) * r, sz * (d - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  }
  const points = eased(outline, Math.max(0.03, wide * 0.42), wide > 0.03 ? 3 : 2, open);
  const rings = points.map(({ x, y, nx, ny }, i) => section.map(([across, up, na, nu], k) => ({
    p: f.at(x + nx * across, y + ny * across, z + up),
    n: [0, 1, 2].map((c) => (nx * f.u[c] + ny * f.v[c]) * na + f.w[c] * nu),
    uv: [i / points.length, k / section.length],
  })));
  skin(into, open ? rings : [...rings, rings[0]]);
}

// A console body or a desk top: a box as piece() lays it, its edges rolled to `radius`.
function slab(into, f, w, h, d, x, y, z, radius = 0.03, steps = 2) {
  const made = roundedBox(w, h, d, radius, steps);
  const at = made.attributes.position.array;
  const n = made.attributes.normal.array;
  const origin = f.at(0, 0, 0);
  for (let i = 0; i < at.length; i += 3) {
    into.position.push(...f.at(x + at[i], y + at[i + 1], z + at[i + 2]));
    into.normal.push(...add3(f.at(n[i], n[i + 1], n[i + 2]), origin, -1));
    into.uv.push(at[i] / w + 0.5, at[i + 1] / h + 0.5);
  }
  made.dispose();
}

function octagon(w, h, corner) {
  const [x, y] = [w / 2, h / 2];
  return [[-x + corner, -y], [x - corner, -y], [x, -y + corner], [x, y - corner],
    [x - corner, y], [-x + corner, y], [-x, y - corner], [-x, -y + corner]];
}

function edge(into, f, a, b, wide, deep, z = 0) {
  const u = unit(add3(f.at(...b, z), f.at(...a, z), -1));
  const v = new THREE.Vector3(...f.w).cross(new THREE.Vector3(...u)).toArray();
  const mid = f.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  block(into, mid, [u, v, f.w], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + wide * 0.12, wide / 2, deep / 2]);
}

export function fittedText(pen, words, x, y, fit, size, color = '#CBEEFF', align = 'left') {
  const font = fitFont(pen, words, fit, Math.max(8, Math.round(size)), FACE, 700, 0.6);
  text(pen, words, x, y, { font, color, align, base: 'middle', track: '0.6px' });
}

const BANK_BLUE = '#6BBDEB';
const BANK_VIOLET = '#B38BF0';

function instruments(pen, w, h, name) {
  const bg = pen.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#111F36');
  bg.addColorStop(1, '#061122');
  pen.fillStyle = bg;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#25435A';
  pen.lineWidth = 1.2;
  pen.strokeRect(w * 0.024, h * 0.035, w * 0.952, h * 0.930);
  fittedText(pen, name, w * 0.051, h * 0.095, w * 0.64, h * 0.058);
  fittedText(pen, 'MCRN / F05', w * 0.949, h * 0.095, w * 0.24, h * 0.045, BANK_BLUE, 'right');
}

function lineOnGlass(pen, points, color, width = 1) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.stroke();
}

function corvetteWire(pen, x, y, w, h) {
  const stations = [[0.10, 0.02], [0.16, 0.17], [0.23, 0.32], [0.32, 0.39],
    [0.43, 0.39], [0.47, 0.27], [0.67, 0.27], [0.73, 0.35], [0.90, 0.35],
    [0.94, 0.27], [0.98, 0.32]];
  pen.beginPath();
  const half = stations.map(([t, r]) => [x - r * w, y + t * h]);
  half.forEach(([px, py], i) => i ? pen.lineTo(px, py) : pen.moveTo(px, py));
  for (const [px, py] of half.toReversed()) pen.lineTo(2 * x - px, py);
  pen.closePath();
  const body = pen.createLinearGradient(x - w * 0.4, 0, x + w * 0.4, 0);
  body.addColorStop(0, 'rgba(98,174,245,0.39)');
  body.addColorStop(0.44, 'rgba(183,231,255,0.93)');
  body.addColorStop(1, 'rgba(83,151,227,0.37)');
  pen.fillStyle = body;
  pen.fill();
  pen.strokeStyle = '#A9E2FF';
  pen.lineWidth = 1.3;
  pen.stroke();
  for (const [py, r] of stations) {
    lineOnGlass(pen, [[x - r * w, y + py * h], [x, y + (py + 0.013) * h], [x + r * w, y + py * h]], '#B6EAFF', 1);
  }
  for (const k of [-0.74, -0.33, 0.33, 0.74]) {
    lineOnGlass(pen, stations.map(([py, r]) => [x + k * w * r, y + py * h]), '#70BBEB', 0.9);
  }
  for (const k of [-0.11, 0, 0.10]) lineOnGlass(pen, [[x + k * w, y + h * Math.abs(k)], [x + k * w, y + h * 0.30]], '#C8F1FF', 1.1);
}

function attitudeFace(pen, w, h) {
  instruments(pen, w, h, 'ATTITUDE');
  for (let row = 0; row < 38; row += 1) {
    for (let col = 0; col < 22; col += 1) {
      pen.fillStyle = '#284762';
      pen.fillRect(w * (0.056 + col * 0.042), h * (0.13 + row * 0.014), w * 0.007, w * 0.007);
    }
  }
  const [x, y, r] = [w * 0.5, h * 0.36, w * 0.416];
  pen.strokeStyle = BANK_BLUE;
  pen.lineWidth = 1.4;
  pen.beginPath();
  pen.ellipse(x, y, r, h * 0.204, 0, 0, TAU);
  pen.stroke();
  pen.strokeStyle = BANK_VIOLET;
  pen.beginPath();
  pen.ellipse(x, y, r * 1.035, h * 0.039, -0.037, 0, TAU);
  pen.stroke();
  lineOnGlass(pen, [[x, h * 0.13], [x, h * 0.61]], '#789EC1');
  for (const y of [h * 0.205, h * 0.515]) lineOnGlass(pen, [[w * 0.18, y], [w * 0.82, y]], BANK_VIOLET, 1.6);
  corvetteWire(pen, x, h * 0.175, w * 0.31, h * 0.37);
  fittedText(pen, 'THRUSTER READINESS', w * 0.053, h * 0.635, w * 0.89, h * 0.029);
  lineOnGlass(pen, [[w * 0.052, h * 0.659], [w * 0.947, h * 0.659]], BANK_BLUE, 1.2);
  for (let i = 0; i < 10; i += 1) {
    const at = h * (0.68 + i * 0.024);
    fittedText(pen, 'THR–' + String(i + 1).padStart(2, '0'), w * 0.057, at, w * 0.28, h * 0.019, '#9CB9D0');
    pen.fillStyle = i === 8 ? BANK_VIOLET : BANK_BLUE;
    pen.fillRect(w * 0.34, at - h * 0.004, w * (0.07 + hash(i + 3) * 0.13), h * 0.009);
  }
  pen.strokeStyle = '#315778';
  pen.strokeRect(w * 0.63, h * 0.68, w * 0.27, h * 0.25);
  corvetteWire(pen, w * 0.765, h * 0.688, w * 0.25, h * 0.22);
}

export function cameraFace(mode) {
  return (pen, w, h) => {
    const overview = mode === 'overview';
    const live = mode === 'forward';
    instruments(pen, w, h, overview ? 'SYSTEM OPS' : 'EXT. HULL CAM');
    const count = overview || live ? 1 : 3;
    const width = (w * (overview ? 0.75 : 0.898)) / count;
    for (let i = 0; i < count; i += 1) {
      const x = w * 0.049 + i * width;
      pen.clearRect(x, h * 0.177, width - 2, h * 0.48);
      pen.strokeStyle = '#81C7F1';
      pen.lineWidth = 1;
      pen.strokeRect(x, h * 0.177, width - 2, h * 0.48);
      fittedText(pen, count === 1 ? (overview ? 'SITE FEED' : 'LIVE FEED') : ['PORT', 'NADIR', 'STBD'][i], x + width * 0.047, h * 0.225, width * 0.84, h * 0.042);
    }
    if (overview) {
      pen.lineWidth = Math.max(1, w * 0.003);
      pen.strokeStyle = '#15232E';
      pen.strokeRect(w * 0.208, h * 0.248, w * 0.384, h * 0.294);
      pen.strokeStyle = '#B4E8FF';
      pen.strokeRect(w * 0.21, h * 0.25, w * 0.38, h * 0.29);
      fittedText(pen, 'ZOOM 5X', w * 0.067, h * 0.62, w * 0.25, h * 0.045);
      for (let i = 0; i < 3; i += 1) {
        const x = w * (0.056 + i * 0.298);
        pen.clearRect(x, h * 0.73, w * 0.27, h * 0.18);
        pen.strokeStyle = '#6BABC8';
        pen.strokeRect(x, h * 0.73, w * 0.27, h * 0.18);
      }
      for (let i = 0; i < 4; i += 1) {
        fittedText(pen, ['EXT. HULL CAM', '22 MHz', 'AUTO GAIN', 'LANDING'][i], w * 0.93, h * (0.25 + i * 0.09), w * 0.115, h * 0.048, BANK_BLUE, 'right');
      }
    } else {
      for (let i = 0; i < 13; i += 1) {
        pen.fillStyle = i % 3 === 0 ? '#A3E8FC' : '#367D9D';
        pen.fillRect(w * (0.051 + i * 0.070), h * 0.70, w * 0.055, h * (i % 3 ? 0.027 : 0.044));
      }
      readout(pen, w * 0.05, h * 0.80, w * 0.89, h, [['FRAME SYNC', '30 HZ'], ['GUIDANCE LINK', 'READY', BANK_BLUE]], 0.048);
    }
  };
}

function landingFace(pen, w, h) {
  instruments(pen, w, h, 'LANDING APPROACH');
  const [cx, cy] = [w * 0.35, h * 0.50];
  pen.strokeStyle = '#3F709D';
  for (let r = 0.13; r <= 0.38; r += 0.08) {
    pen.beginPath();
    pen.ellipse(cx, cy, w * r * 0.77, h * r, 0, 0, TAU);
    pen.stroke();
  }
  for (const angle of [0.35, 2.48, 4.79]) {
    pen.fillStyle = 'rgba(151,102,239,0.45)';
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.ellipse(cx, cy, w * 0.268, h * 0.314, 0, angle, angle + 0.48);
    pen.closePath();
    pen.fill();
  }
  lineOnGlass(pen, [[w * 0.075, cy], [w * 0.60, cy]], '#9CDAF3');
  lineOnGlass(pen, [[cx, h * 0.16], [cx, h * 0.84]], '#9CDAF3');
  pen.strokeStyle = '#487B9F';
  pen.strokeRect(w * 0.655, h * 0.18, w * 0.276, h * 0.63);
  for (let i = 0; i < 6; i += 1) {
    pen.beginPath();
    pen.ellipse(w * 0.78, h * 0.50, w * (0.024 + i * 0.014), h * (0.088 + i * 0.034), 0.38, 0, TAU);
    pen.stroke();
  }
  fittedText(pen, 'DESCENT VECTOR LOCKED', w * 0.05, h * 0.879, w * 0.58, h * 0.059);
  fittedText(pen, 'ALT 000.8', w * 0.94, h * 0.879, w * 0.27, h * 0.054, BANK_BLUE, 'right');
}

function touchFace(pen, w, h) {
  instruments(pen, w, h, 'FLIGHT CONTROL');
  lineOnGlass(pen, [[w * 0.17, h * 0.32], [w * 0.09, h * 0.54], [w * 0.23, h * 0.84], [w * 0.44, h * 0.89]], '#699DC3', 1.6);
  lineOnGlass(pen, [[w * 0.83, h * 0.32], [w * 0.91, h * 0.54], [w * 0.77, h * 0.84], [w * 0.56, h * 0.89]], '#699DC3', 1.6);
  corvetteWire(pen, w * 0.52, h * 0.26, w * 0.17, h * 0.51);
  fittedText(pen, 'VECTOR', w * 0.145, h * 0.22, w * 0.22, h * 0.057, BANK_BLUE);
  fittedText(pen, 'ARMED', w * 0.85, h * 0.22, w * 0.22, h * 0.057, '#84E9AE', 'right');
  for (const x of [0.23, 0.43, 0.57, 0.77]) {
    pen.fillStyle = x < 0.5 ? '#427FBA' : '#78CAA2';
    pen.fillRect(w * x - 2, h * 0.86, w * 0.028, h * 0.018);
  }
}

function curvedGlass(panel, bulge) {
  const w = panel.geometry.parameters.width;
  const h = panel.geometry.parameters.height;
  const bent = new THREE.PlaneGeometry(w, h, 16, 1);
  const pos = bent.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, bulge * (2 * pos.getX(i) / w) ** 2);
  bent.computeVertexNormals();
  panel.geometry.dispose();
  panel.geometry = bent;
}

function glassPanel(zone, bins, f, name, width, height, draw, ppm = 500) {
  bevel(bins.rib, f, octagon(width + 0.07, height + 0.063, 0.051), -0.098, 0.001, 0.025);
  bevel(bins.black, f, octagon(width + 0.032, height + 0.029, 0.027), -0.011, 0.010, 0.011);
  for (const u of [-1, 1]) for (const v of [-1, 1]) {
    piece(bins.bareMetal, f, 0.009, 0.009, 0.006, u * (width / 2 + 0.024), v * (height / 2 - 0.04), 0.014);
  }
  const g = holder(zone, f);
  g.name = name;
  return { g, glass: sign(g, width, height, draw, { z: 0.016, ppm, fog: false }) };
}

function cameraPanel(zone, bins, f, name, width, height, mode) {
  const { g, glass } = glassPanel(zone, bins, f, name, width, height, cameraFace(mode));
  glass.material.transparent = true;
  glass.material.depthWrite = false;
  const cameras = ['port', 'nadir', 'starboard'];
  const tiles = mode === 'overview'
    ? [['landing', 0.049, 0.177, 0.75, 0.48], ...cameras.map((view, i) => [view, 0.056 + i * 0.298, 0.73, 0.27, 0.18])]
    : cameras.map((view, i) => [view, 0.049 + i * 0.898 / 3, 0.177, 0.898 / 3, 0.48]);
  for (const [name, left, top, wide, high] of tiles) {
    const view = new THREE.Mesh(new THREE.PlaneGeometry(width * wide, height * high), basic('#101C29', { fog: false }));
    view.position.set(width * (left + wide / 2 - 0.5), height * (0.5 - top - high / 2), 0.013);
    view.userData.outside = 'screen';
    view.userData.view = name;
    g.add(view);
  }
}

function flightArch(bins, f, width, high, light, detail = false) {
  const opening = octagon(width, high, 0.46);
  // The frame, its rib and its gasket each run round in one piece; the detailed one stands open at
  // the deck.
  const run = detail ? [...opening.slice(1), opening[0]] : opening;
  band(bins.paintedFrame, f, run, 0.22, 0.20, -0.064, detail);
  band(bins.rib, f, run, 0.13, 0.067, 0.050, detail);
  band(bins.black, f, [...opening.slice(1), opening[0]], 0.065, 0.024, 0.087, true);
  if (!detail) band(light, f, opening.slice(3, 7), 0.022, 0.011, 0.103, true);
  for (let i = 0; i < opening.length; i += 1) {
    if (detail && i === 0) continue;
    const a = opening[i];
    const b = opening[(i + 1) % opening.length];
    const scale = (point, t) => point.map((value, d) => value * (1 - t) + b[d] * t);
    if (detail && i !== 0 && i !== 4) {
      for (const start of [0.19, 0.66]) edge(light, f, scale(a, start), scale(a, start + 0.16), 0.048, 0.014, 0.103);
    }
    for (const point of [scale(a, 0.11), scale(a, 0.89)]) piece(bins.steel, f, 0.018, 0.018, 0.01, ...point, 0.093);
  }
}

function fitCockpitBank(zone, helm, bins, mats) {
  const y = FL + 1.86;
  const tilt = Math.atan(SLOPE_K);
  const wallPlate = bin();
  shell(wallPlate, FL, TOP, { inset: -0.08, skip: [0, 1, 2, 3, 4, 5, 6] });
  mesh(zone, wallPlate, mats.lining, 'roci-flight-dorsal-lining');
  const bank = frame([0, y, face(y).z + 0.16], PI, tilt);
  const [width, height] = REBUILD_LAYOUT.cockpit.bank;
  bevel(bins.servicePanel, bank, octagon(width + 0.19, height + 0.13, 0.14), -0.11, -0.092, 0.014);
  flightArch(bins, frame(bank.at(0, 0.07, -0.04), PI, tilt), width + 0.47, height + 0.43, bins.cyan);
  const [outerX, screenWidth, screenHeight, row] = [0.841, 0.962, 0.510, 0.302];
  cameraPanel(zone, bins, frame(bank.at(-outerX, row, 0), PI, tilt), 'roci-landing-cams', screenWidth, screenHeight, 'tiles');
  const forward = glassPanel(zone, bins, frame(bank.at(outerX, row, 0), PI, tilt), 'roci-forward-cam', screenWidth, screenHeight, cameraFace('forward'));
  forward.glass.material.transparent = true;
  forward.glass.material.depthWrite = false;
  glassPanel(zone, bins, frame(bank.at(-outerX, -row, 0), PI, tilt), 'roci-landing-approach', screenWidth, screenHeight, landingFace);
  cameraPanel(zone, bins, frame(bank.at(outerX, -row, 0), PI, tilt), 'roci-hullcam', screenWidth, screenHeight, 'overview');
  glassPanel(zone, bins, frame(bank.at(0, 0, 0.021), PI, tilt), 'roci-attitude', 0.568, 1.38, attitudeFace, 700);

  const scope = zone.getObjectByName('roci-scope');
  const oldDash = scope.parent;
  forward.g.add(scope);
  scope.geometry.dispose();
  scope.geometry = new THREE.PlaneGeometry(screenWidth * 0.925, screenHeight * 0.49);
  scope.position.set(-screenWidth * 0.002, screenHeight * 0.083, 0.014);
  const bracket = helm.signs.bracket;
  forward.g.add(bracket);
  bracket.position.set(0, screenHeight * 0.082, 0.018);
  bracket.scale.setScalar(0.56);

  const lower = frame(bank.at(0, -0.955, 0.165), PI, -0.21);
  bevel(bins.servicePanel, lower, octagon(0.80, 0.58, 0.13), -0.184, 0.005, 0.032);
  const status = holder(zone, lower);
  sign(status, 0.49, 0.14, (pen, w, h) => {
    instruments(pen, w, h, 'THRUSTER BUS');
    for (let row = 0; row < 4; row += 1) for (let k = 0; k < 13; k += 1) {
      pen.fillStyle = (row + k) % 7 ? '#589EBA' : '#86EAB1';
      pen.fillRect(w * (0.08 + k * 0.067), h * (0.28 + row * 0.14), w * 0.055, h * 0.079);
    }
  }, { y: 0.108, z: 0.013, ppm: 600, fog: false });
  status.add(helm.nav);
  helm.nav.position.set(0, -0.096, 0.013);
  helm.nav.scale.set(0.80, 0.49, 1);
  const navHit = oldDash.children.find((child) => child.name === 'roci-nav-cockpit');
  status.add(navHit);
  navHit.position.set(0, -0.096, 0.070);
  navHit.scale.set(0.53, 0.19, 0.10);

  const pedestal = frame([0, FL + 0.38, 1.94], PI);
  bevel(bins.rib, pedestal, octagon(0.75, 0.74, 0.10), -0.16, 0.23, 0.057);
  bevel(bins.dark, pedestal, octagon(0.52, 0.44, 0.047), 0.23, 0.25, 0.011);
  for (const side of [-1, 1]) {
    const kiosk = frame([side * 1.05, FL + 0.43, 1.68], PI + side * 0.16);
    bevel(bins.rib, kiosk, octagon(0.96, 0.82, 0.11), -0.20, 0.16, 0.048);
    bevel(bins.servicePanel, kiosk, octagon(0.78, 0.52, 0.068), 0.15, 0.18, 0.014);
    for (let i = 0; i < 6; i += 1) piece(bins.black, kiosk, 0.48, 0.014, 0.013, 0, -0.14 + 0.038 * i, 0.187);
    const controls = frame(kiosk.at(0, 0.45, 0.05), kiosk.yaw, -1.17);
    glassPanel(zone, bins, controls, side < 0 ? 'roci-helm-life-support' : 'roci-helm-weapons', 0.64, 0.22, side < 0 ? lifeFace : weaponsFace, 560);
    for (let i = 0; i < 7; i += 1) {
      const x = (i - 3) * 0.083;
      piece(bins.black, controls, 0.052, 0.031, 0.019, x, -0.158, 0.02);
      piece(i === 5 ? bins.amber : bins.cyan, controls, 0.020, 0.009, 0.007, x, -0.158, 0.033);
    }
  }
  const survey = frame([-0.93, FL + 1.04, 1.54], PI - 0.28, -0.13);
  cameraPanel(zone, bins, survey, 'roci-survey-monitor', 0.75, 0.45, 'overview');
  pipe(bins.bareMetal, [survey.at(-0.33, 0.126, -0.06), [-0.50, FL + 1.165, 1.66],
    [-0.49, FL + 0.69, 1.76]], 0.022, 8);
  const gauge = holder(zone, frame([0, FL + 0.78, 1.59], PI, -0.9));
  gauge.add(helm.gauge, helm.juice);
  for (const child of oldDash.children) {
    child.geometry.dispose();
    if (child.material.map) {
      child.material.map.dispose();
      child.material.dispose();
    }
  }
  oldDash.removeFromParent();
}

// The crew couches' padding: the wall pads' colour, worn as hide. Made once for all of them.
let hide = null;
function couchHide(mats) {
  if (hide) return hide;
  hide = mats.pad.clone();
  hide.roughness = 0.82;
  return wear(hide, { ...hide.userData.wearWith, ship: 'rocinante', set: 'leather', setScale: 0.45, setStrength: [0.5, 3, 1.6], grime: 0.32, chips: 0 });
}

// The shell of Alex's couch, paler than the others: enamel like theirs, lit by the room alone.
function pilotShell(mats) {
  const made = mats.shell.clone();
  made.color.set('#8291A0');
  made.roughness = 0.6;
  return made;
}

function refitCouch(couch, mats, pilot, secondary = false) {
  const { back, cradle, pad, root } = couch;
  for (const group of [back, pad, cradle.children[0], couch.legs, ...couch.straps]) {
    for (const child of [...group.children]) {
      if (!child.isMesh) continue;
      if (child.material === mats.gel || child.material === mats.shell) {
        child.geometry.dispose();
        child.removeFromParent();
      }
      if (child.material === mats.harness) {
        child.material = mats.pad;
      }
    }
  }
  const shells = bin();
  const cushions = bin();
  const frames = bin();
  const bolts = bin();
  const frameBehind = frame([0, 0.47, -0.057], PI);
  const shape = [[-0.24, -0.48], [0.24, -0.48], [0.31, -0.37], [0.29, -0.21],
    [0.235, -0.05], [0.28, 0.09], [0.242, 0.265], [0.177, 0.32], [0.173, 0.487],
    [0.108, 0.544], [-0.108, 0.544], [-0.173, 0.487], [-0.177, 0.32],
    [-0.242, 0.265], [-0.28, 0.09], [-0.235, -0.05], [-0.29, -0.21], [-0.31, -0.37]];
  bevel(shells, frameBehind, shape, -0.067, pilot ? 0.128 : 0.093, 0.042, false, true);
  bevel(frames, frame([0, 0.43, pilot ? -0.181 : -0.147], PI), octagon(0.285, 0.53, 0.049), -0.014, 0.021, 0.012);
  bevel(bolts, frame([0, 0.52, pilot ? -0.206 : -0.173], PI), octagon(0.155, 0.105, 0.018), -0.005, 0.009, 0.006);
  for (let i = 0; i < 4; i += 1) cube(bolts, 0.15, 0.007, 0.007, 0, 0.32 + i * 0.027, pilot ? -0.205 : -0.171);
  const cushionsAt = [[0.19, 0.39, 0.256, 0.034], [0.47, 0.442, 0.274, 0.053], [0.771, 0.274, 0.315, 0.115]];
  for (const [y, wide, high, front] of cushionsAt) {
    bevel(cushions, frame([0, y, Math.max(front, 0.045)], 0), octagon(wide, high, 0.064), -0.047, 0.012, 0.031, true);
  }
  for (const s of [-1, 1]) {
    const metal = s * 0.27;
    pipe(frames, [[s * 0.23, 0.744, -0.10], [metal, 0.61, -0.19], [s * 0.22, 0.41, -0.21],
      [s * 0.16, 0.25, -0.22], [s * 0.215, 0.13, -0.16]], 0.019, 8);
    for (const y of [0.145, 0.68]) rod(bolts, [s * 0.235, y, -0.065], [s * 0.235, y, -0.148], 0.024, 8);
    const seam = frame([s * 0.115, 0.753, pilot ? -0.187 : -0.151], PI - s * 0.13);
    const channel = [[s * 0.012, -0.204], [s * 0.057, -0.067], [s * 0.038, 0.080], [0, 0.172]];
    for (let i = 1; i < channel.length; i += 1) edge(frames, seam, channel[i - 1], channel[i], 0.012, 0.004);
    for (const y of [-0.13, 0.025, 0.14]) piece(bolts, seam, 0.008, 0.008, 0.007, s * 0.015, y, 0.006);
    bevel(cushions, frame([s * 0.237, 0.30, 0.024], -s * 0.24), octagon(0.106, 0.51, 0.045), -0.053, 0.064, 0.029, true);
    bevel(cushions, frame([s * 0.153, 0.843, 0.071], -s * 0.4), octagon(0.093, 0.234, 0.042), -0.065, 0.057, 0.023, true);
  }
  const foam = pilot ? mats.gel : secondary ? mats.canvas : couchHide(mats);
  const shell = pilot ? pilotShell(mats) : (secondary ? mats.pressureShell : mats.shell);
  meshes(back, { shells, cushions, frames, bolts },
    { shells: shell, cushions: foam, frames: mats.dark, bolts: mats.steel }, 'couch-back');
  const seat = bin();
  bevel(seat, frame([0, 0.009, 0.108], 0, -PI / 2), octagon(0.55, 0.54, 0.082), -0.075, 0.041, 0.033, true);
  mesh(pad, seat, foam);
  const foot = bin();
  for (const n of [0.13, 0.42]) bevel(foot, frame([0, 0.015, n], 0, -PI / 2), octagon(0.51, 0.267, 0.055), -0.051, 0.029, 0.024, true);
  mesh(couch.legs, foot, foam);

  const mount = bin();
  const metal = bin();
  const cables = bin();
  const clips = bin();
  for (const side of [-1, 1]) {
    pipe(mount, [[side * 0.31, 0.06, 0.32], [side * 0.43, 0.24, 0.23], [side * 0.47, 0.61, 0.11],
      [side * 0.42, 0.73, -0.08], [side * 0.26, 0.42, -0.35], [side * 0.31, 0.09, -0.38]], 0.032, 6);
    rod(metal, [side * 0.29, 0.14, 0.27], [side * 0.45, 0.53, 0.14], 0.028, 8);
    rod(mount, [side * 0.43, 0.52, 0.15], [side * 0.47, 0.71, 0.085], 0.047, 8);
    rod(metal, [side * 0.39, 0.64, 0], [side * 0.51, 0.64, 0], 0.066, 12);
    rod(mount, [side * 0.51, 0.64, 0], [side * 0.522, 0.64, 0], 0.045, 10);
    pipe(cables, [[side * 0.29, 0.11, -0.34], [side * 0.43, 0.15, -0.24], [side * 0.47, 0.38, -0.19],
      [side * 0.49, 0.55, -0.055], [side * 0.34, 0.60, 0.13]], 0.013, 5);
    pipe(clips, [[side * 0.345, 0.09, 0.29], [side * 0.46, 0.28, 0.22], [side * 0.40, 0.46, 0.15]], 0.008, 5);
    cube(metal, 0.15, 0.055, 0.66, side * 0.28, 0.044, -0.03);
    for (const z of [-0.28, 0.20]) rod(mount, [side * 0.28, 0.073, z], [side * 0.28, 0.085, z], 0.028, 8);
  }
  meshes(root, { mount, metal, cables, clips }, { mount: mats.paintedFrame, metal: mats.steel, cables: mats.dark, clips: mats.wornRed }, 'couch-gimbal');
  const link = bin();
  for (const side of [-1, 1]) rod(link, [side * 0.26, -0.06, -0.13], [side * 0.47, 0.02, 0.05], 0.03, 8);
  mesh(cradle, link, mats.bareMetal);
}

function pilotControls(zone, helm, bins, mats, own) {
  const pilot = LAYOUT.pilot;
  const [x, z] = pilot.at;
  for (const side of [-1, 1]) {
    const px = x + side * 0.49;
    rod(bins.bareMetal, [px, FL + 0.08, z + 0.39], [px, FL + 0.81, z + 0.31], 0.035, 8);
    const arm = frame([px, FL + 0.79, z + 0.23], PI, -1.04);
    bevel(bins.rib, arm, octagon(0.16, 0.39, 0.038), -0.062, 0.016, 0.019);
    const glass = helm.couch.screens[side < 0 ? 0 : 1];
    const oldArm = glass.parent;
    holder(zone, arm).add(glass);
    glass.scale.set(0.39, 1.25, 1);
    glass.position.z = 0.025;
    const canvas = glass.material.map.image;
    canvas.width = 124;
    canvas.height = 260;
    redraw(glass, (pen, w, h) => {
      instruments(pen, w, h, side < 0 ? 'ATTITUDE' : 'RCS MASS');
      if (side < 0) rings(pen, w * 0.5, h * 0.45, w * 0.41);
      else bars(pen, w * 0.09, h * 0.29, w * 0.82, h * 0.58, [0.88, 0.71, 0.93], BANK_BLUE);
    });
    for (const child of oldArm.children) child.geometry.dispose();
    oldArm.removeFromParent();
    const joint = [px, FL + 0.82, z + 0.39];
    for (let n = 0; n < 3; n += 1) {
      const y = joint[1] + n * 0.023;
      rod(bins.black, [px, y, joint[2]], [px, y + 0.012, joint[2]], 0.056 - n * 0.008, 10);
    }
    rod(bins.steel, [px, FL + 0.87, z + 0.39], [px, FL + 1.04, z + 0.42], 0.022, 8);
    rod(bins.dark, [px, FL + 0.94, z + 0.405], [px, FL + 1.09, z + 0.43], 0.032, 8);
    rod(bins.rib, [px, FL + 1.09, z + 0.399], [px, FL + 1.089, z + 0.454], 0.036, 8);
    rod(bins.amber, [px, FL + 1.119, z + 0.421], [px, FL + 1.126, z + 0.421], 0.012, 8);
  }
  const touchAt = [x + 0.63, FL + 1.24, z + 0.63];
  const f = frame(touchAt, toward(touchAt, HELM.eye), -0.16);
  const [w, h] = REBUILD_LAYOUT.cockpit.touch;
  const g = holder(zone, f);
  g.name = 'roci-pilot-touch';
  const glass = sign(g, w, h, touchFace, { double: false, ppm: 650, fog: false });
  curvedGlass(glass, 0.047);
  own.touch = glass;
  hitBox(g, 'roci-touch-toggle', w, h, 0.075, 0, 0, 0.044);
  const housing = bin();
  const rear = bin();
  const rim = bin();
  const bend = (u) => 0.047 * (2 * u / w) ** 2;
  for (let i = 0; i < 16; i += 1) {
    const a = w * (i / 16 - 0.5);
    const b = w * ((i + 1) / 16 - 0.5);
    const outer = h / 2 + 0.009;
    quad(rear, [[a, -outer, bend(a) - 0.027], [b, -outer, bend(b) - 0.027], [b, outer, bend(b) - 0.027], [a, outer, bend(a) - 0.027]], [0, 0, -1]);
  }
  // Its casing and the bright bead round the glass, each in one piece and bent as the glass is.
  const along = Array.from({ length: 13 }, (_, i) => w * (i / 12 - 0.5));
  const around = [...along.map((a) => [a, -h / 2 - 0.001]), ...along.toReversed().map((a) => [a, h / 2 + 0.001])];
  for (const [into, wide, deep, z] of [[housing, 0.020, 0.040, -0.011], [rim, 0.010, 0.008, 0.009]]) {
    const from = into.position.length;
    band(into, frame([0, 0, 0]), around, wide, deep, z);
    for (let i = from; i < into.position.length; i += 3) into.position[i + 2] += bend(into.position[i]);
  }
  for (const side of [-1, 1]) {
    rod(rim, [side * 0.237, -0.138, bend(0.237) - 0.031], [side * 0.237, -0.138, bend(0.237) - 0.038], 0.008, 6);
    rod(rim, [side * 0.237, 0.138, bend(0.237) - 0.031], [side * 0.237, 0.138, bend(0.237) - 0.038], 0.008, 6);
  }
  cube(housing, 0.13, 0.13, 0.05, 0, 0, -0.049);
  cube(rim, 0.103, 0.095, 0.014, 0, 0, -0.079);
  cube(rim, 0.071, 0.008, 0.007, 0, -0.116, -0.035);
  meshes(g, { housing, rear, rim }, { housing: mats.paintedFrame, rear: mats.bulkhead, rim: mats.bareMetal }, 'pilot-touch');
  for (const [label, k] of [['PILOT / FLT', 0.155], ['MCRN / F05', -0.155]]) {
    sign(g, 0.143, 0.072, (pen, w, h) => {
      pen.fillStyle = '#24343C';
      pen.fillRect(0, 0, w, h);
      fittedText(pen, label, w / 2, h * 0.32, w * 0.9, h * 0.23, '#A7CEDB', 'center');
      pen.fillStyle = '#8DABB1';
      for (let i = 0; i < 6; i += 1) pen.fillRect(w * (0.12 + 0.127 * i), h * 0.70, w * 0.07, h * 0.065);
    }, { x: k, y: -0.092, z: bend(k) - 0.028, ry: PI + (k < 0 ? 0.15 : -0.15), ppm: 650, fog: false });
  }
  const lower = [x + 0.60, FL + 0.59, z + 0.33];
  const knuckle = f.at(0, -0.17, -0.081);
  pipe(bins.bareMetal, [lower, [lower[0] + 0.056, lower[1] + 0.28, lower[2] + 0.188], knuckle, f.at(0, 0, -0.073)], 0.024, 8);

  const pivot = helm.pivot;
  cube(bins.rib, 0.18, 0.15, 0.24, x - 0.62, FL + 0.74, z + 0.15);
  rod(bins.steel, [x - 0.62, FL + 0.12, z + 0.15], [x - 0.62, FL + 0.71, z + 0.15], 0.048, 10);
  rod(bins.rib, [x - 0.75, FL + 0.78, z + 0.15], [x - 0.50, FL + 0.78, z + 0.15], 0.052, 12);
  const lever = bin();
  rod(lever, [-0.074, 0.246, 0], [0.074, 0.246, 0], 0.039, 10);
  mesh(pivot, lever, mats.pad);
  const gripEnd = bin();
  for (const side of [-1, 1]) rod(gripEnd, [side * 0.065, 0.246, 0], [side * 0.081, 0.246, 0], 0.033, 10);
  mesh(pivot, gripEnd, mats.wornRed);
  const label = frame([x - 0.62, FL + 0.813, z + 0.238], PI, -0.88);
  sign(holder(zone, label), 0.143, 0.048, (pen, w, h) => {
    instruments(pen, w, h, '');
    fittedText(pen, 'THRUST', w * 0.5, h * 0.52, w * 0.92, h * 0.48, '#FCB158', 'center');
  }, { z: 0.027, ppm: 650, fog: false });
}

function fitFlightDeck(zone, helm, lights, bins, mats, live, own) {
  // The pilot controls, moving couch and flight feed are created by the helm piece. Refit their
  // visible housings here and let its existing idle loop continue driving those same objects.
  for (const child of [...zone.children]) {
    if (child.name === 'roci-window' || child.name.startsWith('roci-cockpit-helm-')) {
      child.geometry.dispose();
      child.removeFromParent();
    }
  }
  for (const overlay of helm.signs) {
    overlay.geometry.dispose();
    overlay.material.map.dispose();
    overlay.material.dispose();
    overlay.parent.removeFromParent();
  }
  helm.signs.length = 0;
  fitCockpitBank(zone, helm, bins, mats);
  refitCouch(helm.couch, mats, true);
  pilotControls(zone, helm, bins, mats, own);
  const overlay = sign(zone, 1.08, 0.53, (pen, w, h) => {
    const y = h * 0.48;
    pen.strokeStyle = 'rgba(91,188,244,0.44)';
    pen.lineWidth = 2.5;
    for (const r of [0.19, 0.34]) {
      pen.beginPath();
      pen.arc(w / 2, y, h * r, 0, TAU);
      pen.stroke();
    }
    for (const side of [-1, 1]) {
      const x = w / 2 + side * w * 0.14;
      lineOnGlass(pen, [[x, y], [x + side * w * 0.20, y]], 'rgba(88,189,238,0.56)', 2);
      for (let i = -3; i <= 3; i += 1) {
        const mark = y + i * h * 0.082;
        lineOnGlass(pen, [[x + side * w * 0.01, mark], [x + side * w * 0.045, mark]], 'rgba(121,222,250,0.40)', 1.8);
      }
    }
  }, { x: HELM.eye[0], y: HELM.eye[1] + 0.075, z: HELM.eye[2] + 0.68, ppm: 510, transparent: true, fog: false });
  overlay.name = 'roci-pilot-flight-projection';
  overlay.material.depthWrite = false;
  flightArch(bins, frame([0, FL + 1.49, -2.43]), 4.62, 2.71, bins.strip, true);
  flightArch(bins, frame([0, FL + 1.51, -2.23]), 4.54, 2.74, bins.strip, true);

  const rear = frame([0, FL + 2.18, -2.42]);
  glassPanel(zone, bins, rear, 'roci-aft-flight-station', 1.13, 0.57, landingFace);
  for (const side of [-1, 1]) {
    const f = frame([side * 1.60, FL + 1.45, -2.52]);
    bevel(bins.rib, f, octagon(0.39, 0.93, 0.084), -0.10, 0.022, 0.020);
    piece(bins.black, f, 0.14, 0.74, 0.045, 0, 0, 0.021);
    for (const y of [-0.27, 0, 0.27]) lampGlass(bins.strip, f, 0.079, 0.231, 0, y, 0.043, 0.057);
    for (let i = 0; i < 5; i += 1) piece(bins.steel, f, 0.045, 0.009, 0.012, 0.123, -0.25 + 0.11 * i, 0.044);

    const panel = frame([side * 2.17, FL + 1.588, 1.40], PI + side * 0.30, 0.15);
    const mirrored = (x, y) => [x * side, y];
    const outline = [mirrored(-0.49, -0.73), mirrored(0.30, -0.67), mirrored(0.47, -0.32),
      mirrored(0.40, 0.40), mirrored(0.17, 0.69), mirrored(-0.33, 0.55)];
    bevel(bins.servicePanel, panel, outline, -0.075, 0.014, 0.032);
    band(bins.black, panel, outline, 0.042, 0.024, 0.025);
    band(bins.rose, panel, outline, 0.012, 0.006, 0.041);
    const cover = frame(panel.at(-0.02, 0.04, 0.031), panel.yaw, panel.tilt);
    bevel(bins.paintedFrame, cover, octagon(0.53, 0.61, 0.085), -0.035, 0.018, 0.022);
    bevel(bins.servicePanel, cover, octagon(0.43, 0.49, 0.067), 0.014, 0.027, 0.012);
    for (const y of [-0.16, -0.10, -0.04]) piece(bins.black, cover, 0.32, 0.020, 0.012, 0.004, y, 0.035);
    sign(holder(zone, cover), 0.33, 0.105, (pen, w, h) => placard(pen, w, h, 'F05', 'AUX BUS'), { y: 0.116, z: 0.032, ppm: 410, fog: false });
  }

  const grille = frame([0.12, FL + 2.85, 0.41], 0, PI / 2 + 0.24);
  bevel(bins.rib, grille, octagon(1.22, 0.94, 0.13), -0.12, 0.06, 0.056);
  piece(bins.black, grille, 1.04, 0.78, 0.07, 0, 0, 0.059);
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) {
    lampGlass(bins.strip, grille, 0.215, 0.151, (c - 1.5) * 0.25, (r - 1.5) * 0.181, 0.092, 0.118);
  }
  for (const side of [-1, 1]) {
    const support = grille.at(side * 0.52, 0, -0.11);
    rod(bins.rib, support, [support[0], TOP - 0.04, support[2]], 0.042, 8);
  }

  const commsFrame = frame([1.41, FL + 1.24, 0.86], PI + 0.53, -0.28);
  const comms = glassPanel(zone, bins, commsFrame, 'roci-comms-console', 0.38, 0.27, commsFace);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.013, 0.008), live.amber);
  lamp.position.set(0.15, 0.092, 0.023);
  comms.g.add(lamp);
  own.commsLamp = lamp;
  hitBox(comms.g, 'roci-comms', 0.40, 0.28, 0.08, 0, 0, 0.041);
  pipe(bins.rib, [commsFrame.at(0, -0.102, -0.078), [1.58, FL + 0.94, 1.14], [1.42, FL + 0.82, 1.35]], 0.029, 8);
  if (lights) {
    const [aft, port, starboard, desk] = lights;
    aft.position.set(0, TOP - 0.39, -1.72);
    port.position.set(-1.6, FL + 2.43, 0.42);
    starboard.position.set(1.6, FL + 2.17, 0.05);
    desk.position.set(0, FL + 2.28, 1.42);
    for (const light of [aft, port, starboard]) {
      light.userData.rest.set('#98C9F4');
      light.userData.power *= 1.22;
    }
    desk.userData.rest.set('#7CAEE5');
    desk.userData.power = 4.7;
    desk.userData.spill = false;
  }
}

export function build({ zones, parts }) {
  const mats = surfaces();
  const live = lamps();
  const beacon = basic(UNLIT.getStyle(), { fog: false });
  const own = {
    couches: {}, boxes: {}, lean: 0, straps: {}, sat: null, satAt: -Infinity, now: 0, burnAt: null,
    beacon,
  };

  ///////////////
  // The cockpit
  ///////////////
  {
    const zone = zones.cockpit;
    const bins = { rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), caution: bin(), amber: bin(), green: bin(), bareMetal: bin(), servicePanel: bin(), paintedFrame: bin(), strip: bin(), cyan: bin(), rose: bin(), grate: bin() };

    fitFlightDeck(zone, parts.helm, parts.spine?.lights.cockpit, bins, mats, live, own);

    // The co-pilot's couch on its plinth behind Alex's and above it, a handhold up its side and
    // caution stripes along its edge, the couch's arm screens round its occupant.
    const plinth = [CO.at[0], FL, CO.at[1]];
    slab(bins.dark, frame(plinth), 0.9, CO.plinth, 1.1, 0, CO.plinth / 2, 0, 0.022);
    cube(bins.rib, 0.94, 0.03, 1.14, plinth[0], FL + CO.plinth, plinth[2]);
    quad(bins.caution, [[plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47], [plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47]], [0, 1, 0], [[0, 0], [3.6, 0], [3.6, 1], [0, 1]]);
    for (const dz of [-0.3, 0.3]) cube(bins.steel, 0.02, 0.06, 0.24, plinth[0] - 0.46, FL + 0.2 + (dz + 0.3) * 0.4, plinth[2] + dz);
    own.couches.copilot = couchAt(zone, mats, bins, live, { at: [plinth[0], FL + CO.plinth, plinth[2]], turn: CO_TURN, recline: 0.67, title: 'CO-PILOT', seed: 7, secondary: true });
    own.boxes.copilot = hitBox(zone, 'roci-couch-copilot', 0.8, 0.8, 1.0, plinth[0], FL + CO.plinth + 0.55, plinth[2] + 0.1);

    // The hatch's lid, swung up on its hinge at the well's keel edge and standing against the
    // back wall, with its hand wheel and its striped edge.
    const [lx0, lx1] = FLIGHT_WELL.x;
    const [back, front] = FLIGHT_WELL.z;
    const lid = frame([0, FL, back - 0.04], 0);
    const tall = front - back;
    slab(bins.rib, lid, lx1 - lx0, tall, 0.06, 0, tall / 2, 0, 0.024);
    for (const dx of [-1, 1]) piece(bins.caution, lid, 0.06, tall - 0.04, 0.004, dx * ((lx1 - lx0) / 2 - 0.04), tall / 2, 0.032);
    const hub = lid.at(0, tall * 0.55, 0.05);
    const spokes = 24;
    const ringAt = (k) => add3(hub, [Math.cos((k / spokes) * TAU), Math.sin((k / spokes) * TAU), 0], 0.17);
    pipe(bins.steel, Array.from({ length: spokes + 1 }, (_, k) => ringAt(k)), 0.016, 8);
    for (const k of [0, 6, 12, 18]) rod(bins.steel, hub, ringAt(k), 0.012, 4);
    for (const dx of [-0.35, 0.35]) cube(bins.dark, 0.1, 0.06, 0.08, dx, FL + 0.03, back - 0.02);
    for (const x of [lx0 - 0.05, lx1 + 0.05]) {
      grating(bins, FL, [x - 0.054, x + 0.054, back + 0.16, front + 0.04]);
      rod(bins.bareMetal, [x, FL + 0.05, front - 0.30], [x, FL + 0.97, front - 0.30], 0.025, 6);
      rod(bins.bareMetal, [x, FL + 0.97, front - 0.30], [x, FL + 0.97, back + 0.11], 0.025, 6);
      rod(bins.bareMetal, [x, FL + 0.02, back + 0.11], [x, FL + 0.97, back + 0.11], 0.025, 6);
      cube(bins.cyan, 0.028, 0.014, front - back - 0.20, x, FL + 0.031, (back + front) / 2);
    }
    rod(bins.bareMetal, [lx0 - 0.05, FL + 0.97, back + 0.11], [lx1 + 0.05, FL + 0.97, back + 0.11], 0.025, 6);
    for (const x of [-0.266, 0.266]) {
      rod(bins.bareMetal, [x, FL - 0.18, FLIGHT_WELL.ladder.rungs + 0.035], [x, FL + 0.79, FLIGHT_WELL.ladder.rungs + 0.035], 0.026, 6);
      cube(bins.rose, 0.028, 0.57, 0.022, x * 2.8, FL + 0.64, back - 0.01);
    }

    // The FLIGHT DECK placard on the port wall, and a grab bar under the ceiling over the hatch.
    const port = wall(FL + 1.85);
    sign(zone, 0.95, 0.42, (pen, w, h) => placard(pen, w, h, 'FLIGHT DECK', 'ECF 270  ·  ROCINANTE'), { x: -port.hw + 0.05, y: FL + 1.85, z: -0.95, ry: PI / 2, ppm: 300, fog: false });
    rod(bins.orange, [-0.6, TOP, -1.8], [-0.6, TOP - 0.16, -1.8], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -1.8], [-0.6, TOP - 0.16, -0.5], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -0.5], [-0.6, TOP, -0.5], 0.022, 6);

    // A battle lamp over the display wall, dark until the drive pushes.
    const lampAt = onFace(0, TOP - 0.18, -0.08);
    cube(bins.rib, 0.3, 0.08, 0.1, lampAt[0], lampAt[1] + 0.02, lampAt[2] - 0.05);
    const lens = new THREE.Mesh(roundedBox(0.24, 0.04, 0.03, 0.012, 2), beacon);
    lens.position.set(lampAt[0], lampAt[1] - 0.03, lampAt[2] - 0.1);
    zone.add(lens);

    meshes(zone, bins, { ...mats, caution: live.caution, amber: live.amber, green: live.green, cyan: live.cyan, strip: live.strip, rose: basic('#C52863', { fog: false }) }, 'cockpit-fit');
  }
  return own;
}

///////////////
// Moving parts
///////////////

// Redraw a sign's canvas with `draw`.
export function redraw(sign, draw) {
  const map = sign?.material?.map;
  if (!map?.image?.getContext) return;
  draw(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

const sitIn = (key) => (p, own) => {
  if (!own) return;
  own.sat = key;
  own.satAt = own.now;
};

export const controls = [
  {
    id: 'cockpit-copilot',
    part: 'roci-couch-copilot',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's couch: strap in",
    seconds: 0.6,
    seat: { eye: COPILOT.eye, look: CO_LOOK, stand: COPILOT.stand },
    move: sitIn('copilot'),
  },
  {
    id: 'cockpit-touch',
    part: 'roci-touch-toggle',
    kind: 'screen',
    label: 'Pilot display: switch flight view',
    seconds: 0.18,
    move: (p, own, state) => {
      if (p >= 1) redraw(own?.touch, state?.on ? landingFace : touchFace);
    },
  },
  {
    id: 'cockpit-comms',
    part: 'roci-comms',
    kind: 'screen',
    act: 'sessions',
    label: 'Comms: every session',
  },
];

///////////////
// Every frame
///////////////

// The empty couches lean back on their gimbals as the drive spools and through the burn, swing
// through the flip and settle in orbit; their gel gives under the push and their juice lamps go
// amber; the straps of the couch the owner lies in come across, and that couch is put out of the
// pointer's reach. The battle lamp lights while the drive pushes, and comms' lamp blinks.
export function idle(t, own, drive = {}) {
  if (!own?.couches) return;
  const dt = Math.min(0.1, Math.max(0, t - own.now));
  own.now = t;
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / BURN);
  const now = phase === 'jump' ? stage(p) : STILL;
  const braced = phase === 'lift' || phase === 'jump';
  own.lean += ((braced ? 1 : 0) - own.lean) * Math.min(1, dt * 1.6);
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = null;
  const swing = 0.35 * Math.sin(now.flip);
  const shudder = (0.02 * now.kick + 0.006 * now.push) * Math.sin(t * 41);
  const blink = now.push > 0.2 && Math.floor(t * 4) % 2 === 1;
  for (const [key, couch] of Object.entries(own.couches)) {
    const strap = own.straps[key] ?? 0;
    own.straps[key] = strap + ((own.sat === key ? 1 : 0) - strap) * Math.min(1, dt * 5);
    buckle(couch, own.straps[key]);
    couch.cradle.rotation.x = (own.sat === key ? 0 : -0.21 * own.lean - swing) + shudder;
    couch.pad.scale.y = 1 - 0.3 * now.push;
    couch.juice.material.color.copy(braced ? AMBER : GREEN);
    couch.juice.visible = !blink;
  }
  for (const [key, box] of Object.entries(own.boxes ?? {})) box.visible = !(drive.seated && own.sat === key);
  const battle = phase === 'jump' && (p >= 0.08 || (drive.shake ?? 0) > 0.55);
  own.beacon.color.copy(battle ? RED : UNLIT);
  if (battle) own.beacon.color.multiplyScalar(0.75 + 0.25 * Math.abs(Math.sin(t * 5)));
  if (own.commsLamp) own.commsLamp.visible = t % 1.6 < 0.8;
}
