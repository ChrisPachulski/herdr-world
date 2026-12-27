// The bridge, in Serenity's head, as the show built it (frames 40 to 43 of the reference board): a
// dark grey room under the head's sloping top, the greenhouse glass set in that slope between
// struts that meet in a peak over the centre post, and the post's lamp strip running down the
// middle to the consoles. Two separate horseshoe consoles at the front, one wrapping each seat, their
// rounded blue-grey bumpers round the inside, their tops crowded with switches, amber keys, small
// screens and gauges, a dash rising before each seat with its rows of red and green lamps, and a yoke
// standing out of each, the throttle pedestal between them, and the session monitor on the pilot's
// dash. Two worn leather seats, a sheepskin over each back, the pilot's the right-hand
// (starboard) one. Wash's plastic dinosaurs and toy palm trees on the pilot's console. The switch
// panel hung overhead behind the seats with the lamp under it; racks of panels with amber lamps down
// each side wall; a station at each aft corner; the flexible ducts across the ceiling; the oval
// doorway at the back, three steps down to the foredeck hall.
//
// Everything is in the room's coordinates (plan.js): the cargo bay's floor at y = 0, the nose toward
// +z, port (the pilot's left) toward +x. The hull's own head (lines.js HEAD) is the room's walls and
// ceiling, followed from inside; its glass is lines.js GLASS, found on the skin with onSkin and
// brought into the room with toRoom. The many small parts are gathered into one mesh for each
// material; those in kit.js's shared materials are joined again with the rest of the zone
// (serenity.js), so the bridge draws in a few dozen calls.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { HEAD, GLASS, GLASS_ANGLES, GLASS_STATIONS, windscreenAt, ringAt, topAt } from './lines.js';
import { ADDITIONS, AREAS as ALL, DOORWAYS as WAYS, LAYOUT, HELM, COPILOT, BRIDGE, GROW, toRoom, toShip, wall } from './plan.js';
import { COLOURS, LAMPS, FACE, HAN, STATE, WORD, EMPTY, ranked, sessionKey, blink, hash, unit, surfaces, bin, quad, block, cube, rod, pipe, mesh, hitBox, section, plate, oval, pressureOutline, painted, fill as fillLight, gate } from './kit.js';
import { relief, smoothed, wear } from '../../../storyboard/shipkit.js';
import { SECONDS as BURN, shine } from './burn.js';

export const AREAS = ALL.bridge;
export const DOORWAYS = WAYS.bridge;
export const FITTED = ['bridge-service'];

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const MID = Math.PI / 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const neg = (a) => a.map((v) => -v);
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];

///////////////
// Measurements
///////////////

const FLOOR = BRIDGE;                  // the bridge's floor
const AFT = LAYOUT.bridge.aft;           // the bulkhead at the back, with the doorway
const TIP = HEAD[HEAD.length - 1][0];    // the nose, in the hull
const HULL_AFT = toShip([0, 0, AFT])[2];
const INSET = 0.1;                       // the walls, hull metres inside the skin
const PANE = 0.008;                      // the shared surface of the exterior and interior glass
const STRUT = 0.026;                     // inset of the inside glazing rails
const DOOR = { wide: 1.6, high: 2.15, rim: 0.13, deep: 0.19, round: 2.7, foot: 4, steps: 32 };

// A point of the head's skin at angle a round its section (PI / 2 the top's middle, smaller toward
// port) and hull z, `inset` hull metres inside it, in the room.
const skin = (a, hz, inset = INSET) => toRoom(windscreenAt(a, hz, -inset));
// The middle of the head's section at hull z, in the room.
const middleAt = (hz) => toRoom([0, ringAt(HEAD, hz)[1], hz]);
// The height of the head's top over room x and z, a hand inside its skin.
const roofAt = (x, z) => {
  const hz = toShip([0, 0, z])[2];
  return toRoom([0, topAt(HEAD, x / GROW, hz), hz])[1] - INSET * GROW;
};

// Whether a point (a, hull z) of the skin is in one of the panes.
const inPane = (a, hz) => GLASS.panes.some((p) => a > p.a[0] + 1e-6 && a < p.a[1] - 1e-6 && hz > p.z[0] + 1e-6 && hz < p.z[1] - 1e-6);

// The horseshoes: each wraps its seat round a middle a little ahead of the seated eye, from R0 (the
// inside face and its bumper) out to R1 (the top's far edge); before the seat the dash rises from R1
// to RD and runs on flat to RE. Heights of the top at its inner and outer edges and of the dash.
// Angles are yaws about the middle, 0 straight ahead and greater toward port; the pilot's console
// reaches further round on the outboard (starboard) side, the co-pilot's mirrors it, and the inner
// arms stop short of the throttle pedestal between them.
const CZ = 12.95;
const R0 = 0.44;
const R1 = 0.82;
const RD = 1.0;
const RE = 1.22;
const TOP0 = 9.27;
const TOP1 = 9.33;
const DASH = 9.5;
const topY = (r) => TOP0 + (TOP1 - TOP0) * clamp((r - R0) / (R1 - R0));
const ARC = {
  pilot: { cx: LAYOUT.pilot[0], from: -80 * DEG, to: 65 * DEG, dash: [-50 * DEG, 25 * DEG] },
  copilot: { cx: LAYOUT.copilot[0], from: -65 * DEG, to: 80 * DEG, dash: [-25 * DEG, 50 * DEG] },
};
const onArc = (cx, phi, r, y) => [cx + r * Math.sin(phi), y, CZ + r * Math.cos(phi)];
const radial = (phi) => [Math.sin(phi), 0, Math.cos(phi)];
const tangent = (phi) => [Math.cos(phi), 0, -Math.sin(phi)];
const rOf = ([x, z], which = 'pilot') => Math.hypot(x - ARC[which].cx, z - CZ);

// The screens on the dashes: the pilot's nav to the right of the yoke, the co-pilot's AFT monitor to
// the left of theirs, out where the pilot sees it across the bridge. [yaw, wide, high].
const NAV = [-27 * DEG, 0.31, 0.16];
const AFTMON = [22 * DEG, 0.34, 0.16];
// The scope on the pilot's console top, outboard: [yaw, r, radius].
const SCOPE = [-52 * DEG, 0.66, 0.07];

// The yokes: a column standing out of the top before each seat, a cross bar, two grips rising.
const YOKE = { r: 0.55, high: 0.105, half: 0.18, lift: 0.14 };
// The throttle pedestal between the seats (plan.js throttle) and its twin levers.
const PEDESTAL = { at: LAYOUT.throttle.at, half: LAYOUT.throttle.half, top: 9.05 };
const THROTTLE = { rest: -0.42, give: -0.1, full: 0.42, long: 0.22, x: [-0.06, 0.06] };

// The nose under the glass: a shelf from just before the consoles' fronts out to the skin, and the
// stack in the middle of its front face between the consoles. The session CRT rests just right
// of the pilot's sightline, above the dash and clear of the lower-left seat card.
const SHELF = { y: 9.38, z: 14.08 };
const STACK = 0.44;
const MONITOR = { at: [-1.04, 9.49, 13.77], size: [0.31, 0.17], lean: 0.22 };

// The switch panel hung overhead behind the seats, and the lamp under it aft (plan.js bridgeLamps).
const OVERHEAD = { half: 0.34, z: [11.76, 12.53], low: [10.72, 10.62] };
const LAMP = [0, 10.4, 12.18];

// The side stations (plan.js stations), and the racks along the walls between them and the consoles.
const DESK = 9.17;
const RACK = { z: [11.86, 12.91], front: [2.1, 1.8], low: 9.28, high: 10.17 };

///////////////
// The dinosaurs
///////////////

// Wash's toys on the pilot's inboard console, clear of the yoke and the sessions display.
// A click advances the battle by one pose. The tyrannosaur rears, the stegosaurus swings its
// tail, and the tyrannosaur lunges before the toys return to rest.
// `turn` is a toy's heading (0 looks toward +z, PI at the pilot), `rear` how far its front lifts,
// `lunge` how far it goes toward the other, `head` and `jaw` the tyrannosaur's, `tail` and `tip` the
// stegosaurus's.
const DINO = {
  rex: [-0.57, 13.62],
  stego: [-0.42, 13.47],
  allo: [-0.31, 13.29],
  palms: [[-0.43, 13.57, 0.14], [-0.28, 13.31, 0.12], [-1.65, 13.22, 0.15]],
};
const POSES = [
  { rex: { turn: 2.37, rear: 0, lunge: 0, head: 0, jaw: 0 }, stego: { turn: -0.75, tail: 0, tip: 0 } },
  { rex: { turn: 2.4, rear: 0.42, lunge: 0, head: -0.35, jaw: 0.55 }, stego: { turn: -0.75, tail: 0, tip: 0 } },
  { rex: { turn: 2.4, rear: 0.42, lunge: 0, head: -0.35, jaw: 0.3 }, stego: { turn: 1.5, tail: 0.65, tip: 0 } },
  { rex: { turn: 2.36, rear: -0.22, lunge: 0.06, head: 0.25, jaw: 0.65 }, stego: { turn: 1.5, tail: 0.35, tip: -0.55 } },
];
export const dinoPose = (n) => POSES[((n % 4) + 4) % 4];

///////////////
// The panel atlas
///////////////

// Every console face is one cell of one canvas: [x, y, wide, high] in its pixels.
const AW = 2048;
const AH = 1024;
const CELL = {
  top: [0, 0, 1024, 224],           // the pilot's console top, read from the seat
  topCo: [1024, 0, 1024, 224],      // the co-pilot's
  dash: [0, 228, 640, 170],         // the pilot's dash, before the seat
  dashCo: [644, 228, 640, 170],     // the co-pilot's
  stack: [1288, 228, 300, 300],     // the stack between the consoles' fronts, round the monitor
  pedestal: [1592, 228, 150, 260],  // the throttle quadrant
  back: [1746, 228, 150, 180],      // the breaker panel by the doorway
  aft: [1746, 412, 180, 48],        // the AFT monitor's label
  apron: [0, 402, 640, 400],        // the inside faces of the horseshoes, under the bumpers
  shelf: [644, 402, 640, 300],      // the nose shelf under the glass
  rack: [1288, 532, 420, 440],      // the racks along the walls
  overhead: [644, 706, 400, 300],   // the switch panel hung overhead
  comms: [1048, 706, 236, 150],     // the port station's desk: the comms set
  engine: [1048, 860, 236, 150],    // the starboard station's desk: the engine board
  upright: [0, 806, 320, 160],      // the displays over the stations
  front: [324, 806, 316, 210],      // the outside faces of the consoles
};
const uvOf = (cell, u, v) => {
  const [x, y, w, h] = CELL[cell];
  return [(x + w * u) / AW, 1 - (y + h * (1 - v)) / AH];
};

// A flat face laid with one cell (or a part of it): about c, along `right` and `up`, w by h metres,
// lifted off its surface by `lift`.
function face(into, cell, c, right, up, w, h, lift = 0.003, [u0, u1] = [0, 1], [v0, v1] = [0, 1]) {
  const n = cross(right, up);
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + n[d] * lift + right[d] * i * w / 2 + up[d] * j * h / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, [uvOf(cell, u0, v0), uvOf(cell, u1, v0), uvOf(cell, u1, v1), uvOf(cell, u0, v1)]);
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group at a point, named for pointing at.
function part(parent, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? neg(n) : n));
    into.uv.push(p[0], p[2]);
  }
}

// `skip` leaves its ends off where one beam runs on into the next, so no notch opens at the joint.
const RUN_ON = ['+v', '-v'];
function beam(into, a, b, across, width, depth, skip = []) {
  const along = unit(sub(b, a));
  const normal = unit(cross(across, along));
  block(into, add(a, along, Math.hypot(...sub(b, a)) / 2), [across, along, normal],
    [width / 2, Math.hypot(...sub(b, a)) / 2 + 0.004, depth / 2], skip);
}

// A run of points with every corner turned on a curve that starts `r` metres before it.
function bend(points, r, steps = 5) {
  return points.flatMap((p, i) => {
    if (i === 0 || i === points.length - 1) return [p];
    const [from, to] = [points[i - 1], points[i + 1]].map((q) => {
      const way = sub(q, p);
      const long = Math.hypot(...way);
      return add(p, way, Math.min(r, long * 0.48) / long);
    });
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      return [0, 1, 2].map((d) => (1 - t) ** 2 * from[d] + 2 * t * (1 - t) * p[d] + t * t * to[d]);
    });
  });
}

// A smooth curve through a run of points, `per` pieces between every two: a hose, a hung cable.
function curve(points, per = 4) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return line.getPoints((points.length - 1) * per).map((p) => p.toArray());
}

// Smooth normals over a heap of flat patches, so a curved skin is lit as one.
function soften(into, crease) {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  into.normal = Array.from(smoothed(geometry, crease).attributes.normal.array);
  geometry.dispose();
}

// A display drawn on a canvas of its own, painted again only when what it shows changes.
function display(parent, name, w, h, ppm, c, right, up) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(...c);
  orient(screen, right, up);
  parent.add(screen);
  return { screen, texture, shown: '' };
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

///////////////
// Painting the panels
///////////////

// A panel's plate: its ground, a darker rim, screws at the corners and a few scuffs.
function plateFace(pen, x, y, w, h, tone = '#262A2C', seed = 0) {
  pen.fillStyle = '#0C0D0D';
  pen.fillRect(x - 2, y - 2, w + 4, h + 4);
  pen.fillStyle = tone;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
  pen.fillRect(x, y, w, Math.max(1, h * 0.04));
  pen.fillStyle = '#111312';
  const r = Math.max(1.5, Math.min(w, h) * 0.018);
  for (const [fx, fy] of [[0.03, 0.06], [0.97, 0.06], [0.03, 0.94], [0.97, 0.94]]) {
    pen.beginPath();
    pen.arc(x + w * fx, y + h * fy, r, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.2)' : 'rgba(220, 215, 200, 0.06)';
    pen.fillRect(x + w * hash(seed + i * 1.3), y + h * hash(seed + i * 2.7 + 5), 2 + 10 * hash(seed + i), 1.2);
  }
}

// A ground of worn blue-grey paint over the whole of a cell, its scuffs.
function ground(pen, w, h, tone = '#3B444B', seed = 0) {
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(8, 10, 12, 0.16)' : 'rgba(200, 210, 220, 0.05)';
    pen.fillRect(w * hash(seed + i * 3.1), h * hash(seed + i * 1.7 + 2), 3 + 24 * hash(seed + i * 0.7), 1.5);
  }
}

// A lamp: a dot of colour, with a soft halo and a glint when lit.
function dot(pen, x, y, r, color, lit = true) {
  if (lit) {
    const halo = pen.createRadialGradient(x, y, 0, x, y, r * 2.6);
    halo.addColorStop(0, `${color}88`);
    halo.addColorStop(1, `${color}00`);
    pen.fillStyle = halo;
    pen.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  }
  pen.fillStyle = lit ? color : '#2A2620';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  if (lit) {
    pen.fillStyle = 'rgba(255, 255, 255, 0.45)';
    pen.beginPath();
    pen.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU);
    pen.fill();
  }
}

// Rows of round indicator lamps, red and green as frame 43 has them behind the toys.
function lampRows(pen, x, y, cols, rows, gap, r, seed, palette = ['#FF3A2A', '#38D65A']) {
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = hash(seed + i * 3.3 + j * 7.1);
      pen.fillStyle = '#0B0B0A';
      pen.beginPath();
      pen.arc(x + i * gap, y + j * gap, r * 1.35, 0, TAU);
      pen.fill();
      dot(pen, x + i * gap, y + j * gap, r, palette[Math.floor(k * palette.length) % palette.length], hash(seed + i * 5.9 + j * 2.3) > 0.22);
    }
  }
}

// A row of n toggle switches from x, `gap` apart: a plate, the bat thrown up or down, and a lamp
// under each, lit by a fixed scatter.
function toggles(pen, x, y, n, gap, size, seed, lamps = true) {
  const palette = ['#FF6A3D', '#F0B54A', '#9BE36F', '#F0B54A', '#FFB23E'];
  for (let i = 0; i < n; i += 1) {
    const cx = x + i * gap;
    pen.fillStyle = '#3A3B36';
    pen.fillRect(cx - size * 0.5, y - size, size, size * 2);
    pen.fillStyle = '#141513';
    pen.beginPath();
    pen.arc(cx, y, size * 0.32, 0, TAU);
    pen.fill();
    const up = hash(seed + i * 3.1) > 0.4;
    pen.fillStyle = '#DCD9CC';
    pen.fillRect(cx - size * 0.13, up ? y - size * 0.95 : y, size * 0.26, size * 0.95);
    if (lamps) dot(pen, cx, y + size * 1.55, size * 0.22, palette[Math.floor(hash(seed + i * 7.7) * palette.length)], hash(seed + i * 5.3) > 0.35);
  }
}

// A block of square push-keys, cols by rows, each lit or dark by a fixed scatter.
function keys(pen, x, y, cols, rows, size, gap, seed, palette, lit = 0.55) {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = hash(seed + r * 11.3 + c * 3.7);
      const color = palette[Math.floor(k * palette.length) % palette.length];
      const on = hash(seed + r * 5.1 + c * 9.9) < lit;
      pen.fillStyle = '#101110';
      pen.fillRect(x + c * (size + gap) - 1, y + r * (size + gap) - 1, size + 2, size + 2);
      pen.fillStyle = on ? color : '#3A3527';
      pen.fillRect(x + c * (size + gap), y + r * (size + gap), size, size);
      if (on) {
        pen.fillStyle = 'rgba(255, 255, 255, 0.28)';
        pen.fillRect(x + c * (size + gap), y + r * (size + gap), size, size * 0.3);
      }
    }
  }
}

// A round gauge: its bezel, a pale dial and its scale, a coloured band and the needle at `value` of
// the way round.
function gauge(pen, cx, cy, r, value, color = '#F0B54A', words = '') {
  pen.fillStyle = '#6A6C66';
  pen.beginPath();
  pen.arc(cx, cy, r * 1.14, 0, TAU);
  pen.fill();
  pen.fillStyle = '#E2DAC0';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A2A26';
  pen.lineWidth = Math.max(1, r * 0.06);
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * (0.75 + 0.15 * i);
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    pen.lineTo(cx + Math.cos(a) * r * (i % 5 ? 0.86 : 0.93), cy + Math.sin(a) * r * (i % 5 ? 0.86 : 0.93));
    pen.stroke();
  }
  pen.strokeStyle = color;
  pen.lineWidth = r * 0.12;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.6, Math.PI * 1.9, Math.PI * 2.25);
  pen.stroke();
  const a = Math.PI * (0.75 + 1.5 * value);
  pen.strokeStyle = '#B0281A';
  pen.lineWidth = Math.max(1.5, r * 0.08);
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
  pen.stroke();
  if (words) text(pen, words, cx, cy + r * 0.55, { font: fitFont(pen, words, r * 1.1, Math.round(r * 0.3), FACE, 700), color: '#3A372E', align: 'center' });
}

// A small green or amber screen with lines of a readout on it, each fitted to the screen.
function readout(pen, x, y, w, h, lines, ink = '#6DFF8A', back = '#08140C') {
  pen.fillStyle = '#0E0F0E';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = back;
  pen.fillRect(x, y, w, h);
  const size = Math.round((h / Math.max(3, lines.length + 0.6)) * 0.8);
  lines.forEach((line, i) => text(pen, line, x + size * 0.4, y + size * (1.15 + i * 1.18), { font: fitFont(pen, line, w - size * 0.8, size, FACE, 600, 1), color: ink, track: '1px' }));
  pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let k = y; k < y + h; k += 3) pen.fillRect(x, k, w, 1);
}

// A small stencil in the ship's narrow capitals, fitted inside `room` pixels.
function label(pen, words, x, y, size, room, color = '#B8B09A', align = 'center') {
  text(pen, words, x, y, { font: fitFont(pen, words, room, Math.round(size), FACE, 700, 1), color, align, track: '1px' });
}

// A trace across a small green screen.
function trace(pen, x, y, w, h, seed, ink = '#6DFF8A') {
  pen.strokeStyle = ink;
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const f = i / 40;
    const v = 0.5 + 0.32 * Math.sin(f * 9 + seed) * Math.cos(f * 3.1 + seed * 0.7);
    if (i) pen.lineTo(x + f * w, y + v * h);
    else pen.moveTo(x + f * w, y + v * h);
  }
  pen.stroke();
}

// A bank of slider faders, as on the console's end in frame 41.
function faders(pen, x, y, n, gap, high, seed) {
  for (let i = 0; i < n; i += 1) {
    const cx = x + i * gap;
    pen.fillStyle = '#0A0B0A';
    pen.fillRect(cx - 2, y, 4, high);
    const k = 0.15 + 0.7 * hash(seed + i * 4.1);
    pen.fillStyle = '#C9C6B6';
    pen.fillRect(cx - gap * 0.32, y + high * k - 4, gap * 0.64, 8);
    pen.fillStyle = '#5A5A52';
    pen.fillRect(cx - gap * 0.32, y + high * k - 1, gap * 0.64, 2);
  }
}

// Louvred vent slots.
function vents(pen, x, y, w, h, n) {
  for (let i = 0; i < n; i += 1) {
    pen.fillStyle = '#0A0B0B';
    pen.fillRect(x, y + (h * i) / n, w, (h / n) * 0.5);
  }
}

const LIT = ['#D9532F', '#F0B54A', '#FFB23E', '#A6D86E', '#E8E2C8'];
const AMBER = ['#FFB23E', '#F0B54A', '#FFC86A'];

// Where a point of a console top falls in its cell: [across, up], the seated pilot's left at 0.
function topUV(which, phi, r) {
  const { from, to } = ARC[which];
  return [(to - phi) / (to - from), (r - R0 - 0.02) / (R1 - R0 - 0.02)];
}
// Where a yaw falls across a dash's cell, and a dash's length round its arc.
function dashU(which, phi) {
  const [from, to] = ARC[which].dash;
  return (to - phi) / (to - from);
}
const DASH_LONG = (75 * DEG * (R1 + RD)) / 2;

// A console top, read from the seat: the left of the canvas is the pilot's left. `yoke` is where the
// yoke's column stands (fraction across, fraction up); `scope` the scope's rings, or null.
function consoleTop(pen, w, h, seed, yoke, scope, co) {
  ground(pen, w, h, '#3E4850', seed);
  const plates = co
    ? [[0.01, 0.12, 0.17], [0.19, 0.08, 0.15], [0.35, 0.1, 0.13], [0.49, 0.1, 0.12], [0.62, 0.08, 0.17], [0.8, 0.12, 0.19]]
    : [[0.01, 0.12, 0.19], [0.21, 0.08, 0.16], [0.38, 0.1, 0.12], [0.51, 0.1, 0.13], [0.65, 0.08, 0.17], [0.83, 0.12, 0.16]];
  plates.forEach(([fx, fy, fw], i) => {
    const [x, y, pw, ph] = [w * fx, h * fy, w * fw, h * 0.8];
    plateFace(pen, x, y, pw, ph, i % 2 ? '#22272A' : '#2B3134', seed + i * 9);
    const kind = (i + (co ? 2 : 0)) % 6;
    if (kind === 0) {
      keys(pen, x + pw * 0.08, y + ph * 0.1, 5, 2, ph * 0.12, ph * 0.04, seed + i, AMBER, 0.7);
      readout(pen, x + pw * 0.08, y + ph * 0.5, pw * 0.5, ph * 0.3, ['03-K64', 'SERENITY'], '#FFB23E', '#140D04');
      toggles(pen, x + pw * 0.7, y + ph * 0.55, 3, pw * 0.1, ph * 0.06, seed + i * 3);
    } else if (kind === 1) {
      toggles(pen, x + pw * 0.1, y + ph * 0.25, 7, pw * 0.12, ph * 0.065, seed + i * 5);
      toggles(pen, x + pw * 0.1, y + ph * 0.68, 7, pw * 0.12, ph * 0.065, seed + i * 7);
    } else if (kind === 2) {
      readout(pen, x + pw * 0.08, y + ph * 0.1, pw * 0.84, ph * 0.38, ['ATT 0.0', 'PITCH +2', 'YAW 0.4'], '#6DFF8A');
      gauge(pen, x + pw * 0.3, y + ph * 0.72, ph * 0.15, 0.4, '#F0B54A');
      gauge(pen, x + pw * 0.7, y + ph * 0.72, ph * 0.15, 0.62, '#A6D86E');
    } else if (kind === 3) {
      keys(pen, x + pw * 0.1, y + ph * 0.12, 4, 4, ph * 0.13, ph * 0.05, seed + i * 11, LIT, 0.55);
      lampRows(pen, x + pw * 0.15, y + ph * 0.86, 5, 1, pw * 0.17, ph * 0.035, seed + i);
    } else if (kind === 4) {
      faders(pen, x + pw * 0.12, y + ph * 0.12, 7, pw * 0.12, ph * 0.55, seed + i);
      keys(pen, x + pw * 0.08, y + ph * 0.78, 6, 1, ph * 0.1, pw * 0.05, seed + i * 13, ['#D9381E', '#F0B54A'], 0.6);
    } else {
      gauge(pen, x + pw * 0.28, y + ph * 0.3, ph * 0.17, 0.55, '#F0B54A');
      gauge(pen, x + pw * 0.72, y + ph * 0.3, ph * 0.17, 0.3, '#D9532F');
      toggles(pen, x + pw * 0.12, y + ph * 0.75, 6, pw * 0.15, ph * 0.06, seed + i * 17);
    }
  });
  // The yoke column's boss, and the scope's rings (its sweep turns over them, a mesh of its own).
  const [bx, by] = [w * yoke[0], h * (1 - yoke[1])];
  pen.fillStyle = '#1C1E1E';
  pen.beginPath();
  pen.arc(bx, by, h * 0.1, 0, TAU);
  pen.fill();
  pen.fillStyle = '#4A4C48';
  pen.beginPath();
  pen.arc(bx, by, h * 0.065, 0, TAU);
  pen.fill();
  if (scope) {
    const [sx, sy, sr] = [w * scope[0], h * (1 - scope[1]), scope[2]];
    pen.fillStyle = '#0E0F0E';
    pen.beginPath();
    pen.arc(sx, sy, sr * 1.18, 0, TAU);
    pen.fill();
    pen.fillStyle = '#0A1810';
    pen.beginPath();
    pen.arc(sx, sy, sr, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#2E6B3C';
    pen.lineWidth = 2;
    for (const k of [0.33, 0.66, 1]) {
      pen.beginPath();
      pen.arc(sx, sy, sr * k, 0, TAU);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(sx - sr, sy);
    pen.lineTo(sx + sr, sy);
    pen.moveTo(sx, sy - sr);
    pen.lineTo(sx, sy + sr);
    pen.stroke();
    for (const [dx, dy] of [[0.4, -0.3], [-0.5, 0.2], [0.55, 0.4], [-0.1, -0.6]]) dot(pen, sx + sr * dx, sy + sr * dy, 3, '#8CFF9A');
  }
}

// A dash before a seat: rows of red and green lamps, gauges, keys, and the bezel round its screen
// at `screen` ([middle across, wide], fractions of the cell), its stencil under the lamps.
function dashFace(pen, w, h, seed, screen, words) {
  ground(pen, w, h, '#353E44', seed);
  const [sx, sw] = [w * screen[0], w * screen[1]];
  pen.fillStyle = '#0C0D0D';
  pen.fillRect(sx - sw / 2 - 10, h * 0.1, sw + 20, h * 0.8);
  pen.fillStyle = '#2C3034';
  pen.fillRect(sx - sw / 2 - 6, h * 0.12, sw + 12, h * 0.76);
  const left = sx - sw / 2 - 16;
  const right = sx + sw / 2 + 16;
  plateFace(pen, 6, h * 0.08, left - 12, h * 0.84, '#24292C', seed);
  lampRows(pen, 30, h * 0.24, Math.max(2, Math.floor((left - 60) / 34)), 3, 34, 9, seed + 1);
  label(pen, words, (left - 6) / 2 + 6, h * 0.86, h * 0.09, left - 40, '#9C9682');
  plateFace(pen, right, h * 0.08, w - right - 6, h * 0.84, '#24292C', seed + 5);
  const room = w - right - 6;
  gauge(pen, right + room * 0.22, h * 0.4, Math.min(h * 0.15, room * 0.14), 0.45, '#F0B54A');
  gauge(pen, right + room * 0.52, h * 0.4, Math.min(h * 0.15, room * 0.14), 0.7, '#A6D86E');
  keys(pen, right + room * 0.74, h * 0.2, 2, 4, h * 0.1, h * 0.04, seed + 9, LIT, 0.6);
  lampRows(pen, right + room * 0.12, h * 0.82, Math.max(2, Math.floor((room * 0.6) / 30)), 1, 30, 8, seed + 3);
}

// Each cell of the atlas.
const PAINT = {
  top: (pen, w, h) => consoleTop(pen, w, h, 1, topUV('pilot', 0, YOKE.r), [...topUV('pilot', SCOPE[0], SCOPE[1]), (SCOPE[2] / (R1 - R0 - 0.02)) * h], false),
  topCo: (pen, w, h) => consoleTop(pen, w, h, 41, topUV('copilot', 0, YOKE.r), null, true),
  dash: (pen, w, h) => dashFace(pen, w, h, 3, [dashU('pilot', NAV[0]), NAV[1] / DASH_LONG], 'NAV'),
  dashCo: (pen, w, h) => dashFace(pen, w, h, 7, [dashU('copilot', AFTMON[0]), AFTMON[1] / DASH_LONG], 'DRIVE'),
  // The stack between the consoles: the monitor's bezel in the middle, dense lamps round it (frame 40).
  stack(pen, w, h) {
    ground(pen, w, h, '#30383D', 11);
    plateFace(pen, w * 0.04, h * 0.04, w * 0.92, h * 0.92, '#20252A', 12);
    lampRows(pen, w * 0.12, h * 0.12, 8, 2, w * 0.11, w * 0.022, 13, ['#FF6A2A', '#FFB23E', '#FF3A2A']);
    lampRows(pen, w * 0.12, h * 0.8, 8, 2, w * 0.11, w * 0.022, 17, ['#FF6A2A', '#FFB23E', '#38D65A']);
    for (let i = 0; i < 3; i += 1) {
      const x = w * (0.1 + 0.27 * i);
      plateFace(pen, x, h * 0.3, w * 0.255, h * 0.36, i === 1 ? '#465054' : '#232C33', 153 + i);
      faders(pen, x + w * 0.04, h * 0.35, 5, w * 0.041, h * 0.17, 31 + i);
      if (i === 1) label(pen, 'BUS TIE', x + w * 0.127, h * 0.61, h * 0.038, w * 0.2);
    }
  },
  // The throttle quadrant: the slot the levers run in, its scale, its stencil.
  pedestal(pen, w, h) {
    ground(pen, w, h, '#3B444A', 19);
    plateFace(pen, w * 0.08, h * 0.05, w * 0.84, h * 0.9, '#24292C', 20);
    pen.fillStyle = '#050505';
    pen.fillRect(w * 0.42, h * 0.16, w * 0.16, h * 0.68);
    for (let i = 0; i <= 8; i += 1) {
      const y = h * (0.16 + (0.68 * i) / 8);
      pen.fillStyle = i % 4 ? '#8A846E' : '#E8E2C8';
      pen.fillRect(w * 0.2, y - 1, w * (i % 4 ? 0.12 : 0.18), 2);
      pen.fillRect(w * (i % 4 ? 0.68 : 0.62), y - 1, w * (i % 4 ? 0.12 : 0.18), 2);
    }
    label(pen, 'THRUST', w * 0.5, h * 0.12, h * 0.05, w * 0.7, '#C9C2A8');
    label(pen, '推力', w * 0.5, h * 0.93, h * 0.045, w * 0.5, '#C9C2A8');
  },
  back(pen, w, h) {
    ground(pen, w, h, '#454A4C', 21);
    plateFace(pen, w * 0.05, h * 0.05, w * 0.9, h * 0.9, '#3A3D3B', 22);
    label(pen, 'BREAKERS', w / 2, h * 0.2, h * 0.08, w * 0.8, '#C9C2A8');
    label(pen, '断路器', w / 2, h * 0.3, h * 0.065, w * 0.5, '#C9C2A8');
    for (let r = 0; r < 3; r += 1) toggles(pen, w * 0.16, h * (0.52 + r * 0.15), 6, w * 0.135, h * 0.035, 120 + r * 7, false);
  },
  aft(pen, w, h) {
    pen.fillStyle = '#26272A';
    pen.fillRect(0, 0, w, h);
    label(pen, 'AFT  船尾', w / 2, h * 0.72, h * 0.5, w * 0.9, '#C9C2A8');
  },
  // The inside faces under the bumpers: dark, their seams, vents low, a stencil.
  apron(pen, w, h) {
    ground(pen, w, h, '#2B3236', 23);
    for (let i = 1; i < 6; i += 1) {
      pen.fillStyle = '#121516';
      pen.fillRect((w * i) / 6 - 2, 0, 4, h);
    }
    for (let i = 0; i < 6; i += 1) vents(pen, (w * i) / 6 + w * 0.03, h * 0.18, w * 0.1, h * 0.22, 7);
    pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
    pen.fillRect(0, 0, w, h * 0.08);
    for (let i = 0; i < 6; i += 1) dot(pen, (w * (i + 0.75)) / 6, h * 0.62, h * 0.012, i % 2 ? '#FFB23E' : '#38D65A', hash(i * 3.3) > 0.3);
    label(pen, 'NO STEP  勿踩', w * 0.5, h * 0.84, h * 0.04, w * 0.25, '#8A846E');
  },
  // The nose under the glass, from above: racked instruments and rows of lamps.
  shelf(pen, w, h) {
    ground(pen, w, h, '#2E363B', 29);
    for (let i = 0; i < 8; i += 1) {
      const x = w * (0.02 + i * 0.122);
      plateFace(pen, x, h * 0.06, w * 0.11, h * 0.4, i % 2 ? '#20252A' : '#272D31', 30 + i);
      lampRows(pen, x + w * 0.015, h * 0.12, 4, 2, w * 0.024, w * 0.005, 31 + i);
      keys(pen, x + w * 0.012, h * 0.3, 4, 1, w * 0.018, w * 0.006, 41 + i, AMBER, 0.5);
    }
    for (let i = 0; i < 5; i += 1) plateFace(pen, w * (0.04 + i * 0.19), h * 0.56, w * 0.16, h * 0.36, '#23282C', 50 + i);
    lampRows(pen, w * 0.06, h * 0.68, 26, 2, w * 0.034, w * 0.007, 61);
  },
  // A rack of panels with amber lamps along a wall (frame 42), gauges in it (frame 41).
  rack(pen, w, h) {
    ground(pen, w, h, '#2A3034', 71);
    const rows = [[0.02, 0.15], [0.19, 0.12], [0.33, 0.14], [0.49, 0.12], [0.63, 0.16], [0.81, 0.17]];
    rows.forEach(([fy, fh], i) => {
      const [x, y, pw, ph] = [w * 0.04, h * fy, w * 0.92, h * fh];
      plateFace(pen, x, y, pw, ph, i % 2 ? '#22272A' : '#2D3235', 72 + i);
      if (i % 3 === 0) {
        gauge(pen, x + pw * 0.12, y + ph * 0.5, ph * 0.34, 0.3 + 0.1 * i, '#F0B54A');
        keys(pen, x + pw * 0.26, y + ph * 0.25, 10, 2, ph * 0.2, ph * 0.08, 80 + i, AMBER, 0.75);
        gauge(pen, x + pw * 0.86, y + ph * 0.5, ph * 0.34, 0.6, '#A6D86E');
      } else if (i % 3 === 1) {
        lampRows(pen, x + pw * 0.06, y + ph * 0.5, 16, 1, pw * 0.058, ph * 0.14, 90 + i, ['#FFB23E', '#FF8A2A', '#FFC86A']);
      } else {
        readout(pen, x + pw * 0.05, y + ph * 0.15, pw * 0.3, ph * 0.7, ['PWR 4.2', 'BUS A'], '#FFB23E', '#140D04');
        toggles(pen, x + pw * 0.42, y + ph * 0.42, 9, pw * 0.062, ph * 0.12, 100 + i);
      }
    });
  },
  // The switch panel hung overhead: rows of switches, keys and lamps.
  overhead(pen, w, h) {
    ground(pen, w, h, '#3A4146', 111);
    plateFace(pen, w * 0.03, h * 0.04, w * 0.94, h * 0.92, '#262B2E', 112);
    label(pen, 'OVERHEAD', w * 0.5, h * 0.13, h * 0.055, w * 0.4);
    toggles(pen, w * 0.07, h * 0.3, 14, w * 0.064, h * 0.045, 81);
    keys(pen, w * 0.07, h * 0.48, 12, 1, h * 0.065, w * 0.013, 91, LIT, 0.55);
    lampRows(pen, w * 0.09, h * 0.66, 12, 1, w * 0.069, h * 0.016, 95);
    toggles(pen, w * 0.07, h * 0.84, 14, w * 0.064, h * 0.045, 101, false);
  },
  comms(pen, w, h) {
    ground(pen, w, h, '#3B444A', 9);
    plateFace(pen, w * 0.03, h * 0.04, w * 0.94, h * 0.92, '#262B2E', 10);
    label(pen, 'COMM', w / 2, h * 0.14, h * 0.08, w * 0.4);
    readout(pen, w * 0.1, h * 0.2, w * 0.8, h * 0.26, ['FREQ 113.6', 'CORTEX LINK', 'CH 4'], '#6DFF8A');
    keys(pen, w * 0.12, h * 0.54, 4, 3, w * 0.09, w * 0.04, 13, ['#C9C6B6', '#F0B54A', '#FFB23E'], 0.5);
    gauge(pen, w * 0.78, h * 0.72, w * 0.1, 0.45, '#A6D86E');
  },
  engine(pen, w, h) {
    ground(pen, w, h, '#3B444A', 14);
    plateFace(pen, w * 0.03, h * 0.04, w * 0.94, h * 0.92, '#262B2E', 15);
    label(pen, 'ENGINE', w / 2, h * 0.14, h * 0.08, w * 0.4);
    readout(pen, w * 0.1, h * 0.2, w * 0.8, h * 0.26, ['CORE 73%', 'GRAV OK', 'PULSE READY'], '#FFB23E', '#140D04');
    toggles(pen, w * 0.14, h * 0.62, 6, w * 0.14, w * 0.04, 23);
    gauge(pen, w * 0.3, h * 0.86, w * 0.06, 0.3, '#F0B54A');
    gauge(pen, w * 0.7, h * 0.86, w * 0.06, 0.6, '#D9532F');
  },
  // The displays over the stations: a wave and a readout.
  upright(pen, w, h) {
    ground(pen, w, h, '#30383D', 16);
    plateFace(pen, w * 0.03, h * 0.05, w * 0.94, h * 0.9, '#22272A', 17);
    pen.fillStyle = '#08140C';
    pen.fillRect(w * 0.07, h * 0.14, w * 0.5, h * 0.6);
    trace(pen, w * 0.07, h * 0.16, w * 0.5, h * 0.56, 1.3);
    readout(pen, w * 0.64, h * 0.14, w * 0.29, h * 0.3, ['SYS', 'OK'], '#FFB23E', '#140D04');
    keys(pen, w * 0.64, h * 0.52, 3, 2, w * 0.07, w * 0.025, 19, LIT, 0.6);
    toggles(pen, w * 0.1, h * 0.86, 9, w * 0.058, h * 0.04, 151, false);
  },
  // The outside faces of the consoles, seen from the aisle: panel seams, vents, a few lamps.
  front(pen, w, h) {
    ground(pen, w, h, '#353E44', 121);
    for (let i = 0; i < 4; i += 1) {
      plateFace(pen, w * (0.02 + i * 0.245), h * 0.06, w * 0.225, h * 0.88, i % 2 ? '#2A3034' : '#30363A', 122 + i);
      vents(pen, w * (0.05 + i * 0.245), h * 0.5, w * 0.17, h * 0.3, 6);
      lampRows(pen, w * (0.06 + i * 0.245), h * 0.2, 4, 1, w * 0.045, h * 0.018, 130 + i, ['#B16835', '#A79C69', '#73947B']);
    }
  },
};

// What shines on the panels: the atlas with all but its lit lamps, keys, dials and screens blacked
// out, so the painted plate between them is lit by the room alone. Null where it cannot be read.
function litOnly(canvas) {
  const pixels = canvas?.getContext?.('2d')?.getImageData?.(0, 0, AW, AH);
  if (!pixels?.data) return null;
  return canvasTex(AW, AH, (pen) => {
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      const most = Math.max(data[i], data[i + 1], data[i + 2]);
      const least = Math.min(data[i], data[i + 1], data[i + 2]);
      const k = smooth((most - 90) / 60) * smooth(((most - least) / (most || 1) - 0.3) / 0.2);
      for (let c = 0; c < 3; c += 1) data[i + c] *= k;
    }
    pen.putImageData(pixels, 0, 0);
  });
}

function atlas() {
  return canvasTex(AW, AH, (pen) => {
    pen.fillStyle = '#2A2C28';
    pen.fillRect(0, 0, AW, AH);
    for (const [name, [x, y, w, h]] of Object.entries(CELL)) {
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      PAINT[name](pen, w, h);
      pen.restore();
    }
  });
}

// The sessions screen on the pilot's dash.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#050B07';
  pen.fillRect(0, 0, w, h);
  const ink = '#4FBF6E';
  pen.fillStyle = 'rgba(79, 191, 110, 0.12)';
  pen.fillRect(0, 0, w, h * 0.2);
  text(pen, 'SESSIONS  会话', w * 0.04, h * 0.15, { font: fitFont(pen, 'SESSIONS  会话', w * 0.9, Math.round(h * 0.12), FACE, 700, 2), color: ink, track: '2px' });
  const list = ranked(view.sessions);
  const room = w * 0.92;
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, w * 0.04, h * (0.45 + i * 0.18), { font: fitFont(pen, line, room, Math.round(h * 0.13), FACE, 700, 0), color: '#BFE8C8' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', w * 0.04, h * 0.5, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: ink });
  } else {
    const most = 4;
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    const slot = (h * 0.78) / most;
    shown.forEach((entry, i) => {
      const y = h * 0.22 + slot * (i + 0.72);
      const hue = STATE[entry.status] ?? STATE.unknown;
      dot(pen, w * 0.06, y - h * 0.04, h * 0.03, hue, true);
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(h * 0.085)}px ${FACE}`;
      const wide = pen.measureText(word).width;
      const name = entry.name ?? '';
      text(pen, name, w * 0.11, y, { font: fitFont(pen, name, room - wide - w * 0.12, Math.round(h * 0.1), FACE, 700, 0), color: '#BFE8C8' });
      text(pen, word, w * 0.96, y, { font: `600 ${Math.round(h * 0.085)}px ${FACE}`, color: hue, align: 'right' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, w * 0.11, h * 0.22 + slot * (most - 0.28), { font: `600 ${Math.round(h * 0.085)}px ${FACE}`, color: ink });
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The nav screen: the course plotted across the system's chart, toward HOME once it is set.
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#08140C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(109, 255, 138, 0.18)';
  pen.lineWidth = 1;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 6, 0);
    pen.lineTo((w * k) / 6, h);
    pen.moveTo(0, (h * k) / 6);
    pen.lineTo(w, (h * k) / 6);
    pen.stroke();
  }
  text(pen, 'NAV  导航', w * 0.04, h * 0.16, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: '#6DFF8A', track: '2px' });
  const from = [w * 0.22, h * 0.68];
  const to = view.home ? [w * 0.8, h * 0.38] : [w * 0.62, h * 0.7];
  pen.strokeStyle = view.home ? '#FFC45A' : '#6DFF8A';
  pen.lineWidth = 2.5;
  pen.setLineDash(view.home ? [] : [6, 6]);
  pen.beginPath();
  pen.moveTo(...from);
  pen.quadraticCurveTo(w * 0.5, view.home ? h * 0.2 : h * 0.95, ...to);
  pen.stroke();
  pen.setLineDash([]);
  dot(pen, ...from, h * 0.035, '#6DFF8A');
  dot(pen, ...to, h * 0.035, view.home ? '#FFC45A' : '#6DFF8A');
  const where = view.home ? 'HOME' : view.phase === 'orbit' ? 'ORBIT' : 'BERTH';
  text(pen, where, to[0], to[1] - h * 0.07, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: view.home ? '#FFC45A' : '#6DFF8A', align: 'center', track: '2px' });
  const status = view.home ? 'COURSE PLOTTED' : 'NO COURSE';
  text(pen, status, w * 0.96, h * 0.93, { font: fitFont(pen, status, w * 0.6, Math.round(h * 0.085), FACE, 600), color: '#4FBF6E', align: 'right' });
  pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The scope's sweep: a wedge of light trailing its line, turned over the rings.
function drawSweep(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  for (let i = 0; i < 24; i += 1) {
    pen.fillStyle = `rgba(125, 255, 164, ${0.32 * (1 - i / 24)})`;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, r, -(i + 1) * 0.04, -i * 0.04);
    pen.closePath();
    pen.fill();
  }
  pen.strokeStyle = 'rgba(190, 255, 210, 0.9)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + r, cy);
  pen.stroke();
}

// Worn leather: brown, rubbed pale where backs and arms wear it; its grain and creases are the photographed set's (WEAR).
function leather(pen, w, h) {
  pen.fillStyle = '#484743';
  pen.fillRect(0, 0, w, h);
  const rub = pen.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.55);
  rub.addColorStop(0, 'rgba(151, 140, 125, 0.47)');
  rub.addColorStop(1, 'rgba(133, 122, 101, 0)');
  pen.fillStyle = rub;
  pen.fillRect(0, 0, w, h);
}

// A sheepskin thrown over a seat's back (frames 41, 42): grey-beige wool in small curled tufts,
// each a short curl lit on one side and shadowed on the other.
function fleece(pen, w, h) {
  pen.fillStyle = '#5C5C57';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let i = 0; i < 900; i += 1) {
    const [x, y] = [w * hash(i * 1.37), h * hash(i * 2.91 + 3)];
    const r = 1.2 + 1.6 * hash(i * 6.1);
    const a = TAU * hash(i * 8.3);
    pen.lineWidth = 1.1;
    pen.strokeStyle = 'rgba(32, 30, 26, 0.45)';
    pen.beginPath();
    pen.arc(x + 0.8, y + 0.8, r, a, a + 4);
    pen.stroke();
    pen.strokeStyle = hash(i * 4.4) > 0.35 ? 'rgba(171, 172, 165, 0.34)' : 'rgba(134, 136, 130, 0.28)';
    pen.beginPath();
    pen.arc(x, y, r, a, a + 4);
    pen.stroke();
  }
}

// Recessed slots in the bridge's steel tread, with the light catching the raised edges.
function bridgeTread(pen, w, h) {
  pen.fillStyle = '#262D2F';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 21) {
    pen.fillStyle = '#151D21';
    pen.fillRect(x, 0, w / 30, h);
    pen.fillStyle = '#606968';
    pen.fillRect(x + w / 30, 0, 1, h);
  }
  for (let y = 0; y < h; y += h / 8) {
    pen.fillStyle = '#393E3F';
    pen.fillRect(0, y, w, h / 70);
    pen.fillStyle = '#686E6B';
    pen.fillRect(0, y, w, 1);
  }
}

///////////////
// The toys
///////////////

// A smooth moulded shell. Softer powers square the outline for the upholstered pads.
function egg(into, c, axes, half, rows = 6, cols = 9, roundness = 1) {
  const [u, v, w] = axes.map(unit);
  // The bodies and the pads are drawn finer than asked, so their outlines read as curves; the
  // small joints stay as they are.
  const [lat, lon] = rows > 4 ? [Math.ceil(rows * 1.5), Math.ceil(cols * 1.6)] : [rows, cols];
  const at = (i, j) => {
    const th = (i / lat) * Math.PI;
    const ph = (j / lon) * TAU;
    const sphere = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    const p = sphere.map((v) => Math.sign(v) * Math.abs(v) ** roundness);
    const n = sphere.map((v) => Math.sign(v) * Math.abs(v) ** (2 - roundness));
    const spot = [0, 1, 2].map((d) => c[d] + u[d] * half[0] * p[0] + v[d] * half[1] * p[1] + w[d] * half[2] * p[2]);
    const normal = unit([0, 1, 2].map((d) => (u[d] * n[0]) / half[0] + (v[d] * n[1]) / half[1] + (w[d] * n[2]) / half[2]));
    return { spot, normal, uv: [j / lon, i / lat] };
  };
  for (let i = 0; i < lat; i += 1) {
    for (let j = 0; j < lon; j += 1) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const order = i === 0 ? [0, 1, 2] : i === lat - 1 ? [0, 1, 3] : [0, 1, 2, 0, 2, 3];
      for (let k = 0; k < order.length; k += 3) {
        const tri3 = [order[k], order[k + 1], order[k + 2]].map((n) => q[n]);
        const n = cross(sub(tri3[1].spot, tri3[0].spot), sub(tri3[2].spot, tri3[0].spot));
        const out = tri3.reduce((s, p) => add(s, p.normal), [0, 0, 0]);
        const turn = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const m of turn) {
          into.position.push(...tri3[m].spot);
          into.normal.push(...tri3[m].normal);
          into.uv.push(...tri3[m].uv);
        }
      }
    }
  }
}

// A rounded limb along a run of points, its radius going from `radii[i]` at each: a tapering tube
// with an egg at every joint and at both ends, so it bends without a seam.
function limb(into, points, radii, sides = 7) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    const axis = unit(sub(b, a));
    const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, X) : cross(axis, Y));
    const up = cross(side, axis);
    const slope = (radii[i] - radii[i + 1]) / Math.max(1e-6, Math.hypot(...sub(b, a)));
    for (let k = 0; k < sides; k += 1) {
      const ring = [k, k + 1].map((n) => {
        const t = (n / sides) * TAU;
        return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
      });
      const normals = ring.map((r) => unit(add(r, axis, slope)));
      const corners = [add(a, ring[0], radii[i]), add(b, ring[0], radii[i + 1]), add(b, ring[1], radii[i + 1]), add(a, ring[1], radii[i])];
      quad(into, corners, unit(add(ring[0], ring[1])), undefined, [normals[0], normals[0], normals[1], normals[1]]);
    }
  }
  points.forEach((p, i) => egg(into, p, [X, Y, Z], [radii[i], radii[i], radii[i]], 4, sides));
}

// A tyrannosaur, a hand high, the old upright toy in moulded plastic: on its two thick legs, body
// raised, tail dragging behind, the great head forward, the little arms, a row of bumps down its
// back; built facing +z from the console top at y. Its body leans as a whole, and its head and jaw
// hinge. Returns its parts.
function tyrannosaur(parent, skin, [x, z], y, teeth, size = 1) {
  const toy = new THREE.Group();
  toy.position.set(x, y, z);
  toy.scale.setScalar(size);
  parent.add(toy);
  const lean = new THREE.Group();
  toy.add(lean);
  const b = bin();
  // The body's axis, forward and up.
  const rise = unit([0, 0.75, 0.66]);
  const back = cross(rise, X);
  // The body.
  egg(b, [0, 0.088, 0.0], [X, back, rise], [0.027, 0.031, 0.05], 7, 10);
  // The chest and neck.
  egg(b, [0, 0.122, 0.036], [X, Y, unit([0, 0.8, 0.6])], [0.019, 0.021, 0.026]);
  limb(b, [[0, 0.075, -0.035], [0, 0.056, -0.085], [0, 0.034, -0.135], [0, 0.014, -0.18], [0, 0.006, -0.205]], [0.022, 0.016, 0.011, 0.006, 0.003]);
  for (const s of [-1, 1]) {
    // The thigh.
    egg(b, [s * 0.025, 0.066, -0.006], [X, unit([0, 1, 0.3]), Z], [0.013, 0.026, 0.021]);
    limb(b, [[s * 0.027, 0.046, 0.004], [s * 0.026, 0.026, -0.012], [s * 0.025, 0.01, -0.004]], [0.01, 0.008, 0.007], 6);
    // The foot.
    egg(b, [s * 0.025, 0.006, 0.012], [X, Y, Z], [0.011, 0.006, 0.022], 4, 8);
    for (const t of [-1, 0, 1]) limb(b, [[s * 0.025 + t * 0.006, 0.005, 0.026], [s * 0.025 + t * 0.009, 0.003, 0.04]], [0.003, 0.002], 4);
    // The little arm.
    limb(b, [[s * 0.017, 0.12, 0.036], [s * 0.021, 0.106, 0.052], [s * 0.019, 0.097, 0.061]], [0.0045, 0.0038, 0.003], 4);
  }
  for (let i = 0; i < 6; i += 1) egg(b, [0, 0.13 - i * 0.012, 0.012 - i * 0.022], [X, Y, Z], [0.004, 0.006, 0.007], 3, 5);
  mesh(lean, b, skin, 'serenity-rex-body');
  const head = new THREE.Group();
  head.position.set(0, 0.145, 0.055);
  lean.add(head);
  const h = bin();
  // The skull.
  egg(h, [0, 0.012, 0.02], [X, Y, Z], [0.019, 0.019, 0.028], 6, 10);
  // The snout.
  egg(h, [0, 0.008, 0.052], [X, unit([0, 1, 0.25]), Z], [0.014, 0.012, 0.022], 5, 9);
  // The brows.
  for (const s of [-1, 1]) egg(h, [s * 0.012, 0.027, 0.03], [X, Y, Z], [0.005, 0.004, 0.01], 3, 6);
  mesh(head, h, skin, 'serenity-rex-head');
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.004, 0.006);
  head.add(jaw);
  const j = bin();
  egg(j, [0, -0.006, 0.034], [X, Y, Z], [0.013, 0.006, 0.036], 4, 9);
  mesh(jaw, j, skin, 'serenity-rex-jaw');
  const white = bin();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) limb(white, [[s * 0.0115, -0.003, 0.036 + i * 0.008], [s * 0.0115, -0.009, 0.037 + i * 0.008]], [0.0018, 0.0004], 3);
    // The eyes.
    egg(white, [s * 0.0175, 0.02, 0.03], [X, Y, Z], [0.0025, 0.0025, 0.0025], 3, 5);
  }
  mesh(head, white, teeth, 'serenity-rex-teeth');
  return { toy, lean, head, jaw };
}

// The stegosaurus in moulded plastic: low and long on four legs, its hips the highest point, two
// rows of plates down its back and the spikes at the end of its tail, built facing +z. Returns its
// parts; its tail hinges and the whole toy tips.
function stegosaurus(parent, skin, plates, [x, z], y) {
  const toy = new THREE.Group();
  toy.position.set(x, y, z);
  toy.scale.setScalar(1.39);
  parent.add(toy);
  const tip = new THREE.Group();
  tip.position.set(0.022, 0, 0);
  toy.add(tip);
  const body = new THREE.Group();
  body.position.set(-0.022, 0, 0);
  tip.add(body);
  const b = bin();
  // The barrel.
  egg(b, [0, 0.05, 0.0], [X, unit([0, 1, 0.25]), Z], [0.027, 0.026, 0.058], 7, 11);
  // The hips.
  egg(b, [0, 0.062, -0.018], [X, Y, Z], [0.022, 0.022, 0.036], 5, 9);
  limb(b, [[0, 0.046, 0.05], [0, 0.038, 0.072], [0, 0.031, 0.088]], [0.013, 0.009, 0.007], 6);
  // The little head.
  egg(b, [0, 0.029, 0.097], [X, unit([0, 1, 0.3]), Z], [0.008, 0.008, 0.015], 4, 8);
  for (const sx of [-1, 1]) {
    limb(b, [[sx * 0.019, 0.038, 0.033], [sx * 0.02, 0.02, 0.036], [sx * 0.019, 0.006, 0.034]], [0.009, 0.007, 0.007], 6);
    limb(b, [[sx * 0.021, 0.05, -0.034], [sx * 0.022, 0.026, -0.03], [sx * 0.021, 0.006, -0.034]], [0.013, 0.009, 0.008], 6);
    for (const fz of [0.037, -0.031]) egg(b, [sx * 0.02, 0.004, fz], [X, Y, Z], [0.009, 0.004, 0.011], 3, 7);
  }
  mesh(body, b, skin, 'serenity-stego-body');
  const p = bin();
  for (let i = 0; i < 7; i += 1) {
    const zz = 0.048 - i * 0.016;
    const high = [0.009, 0.016, 0.023, 0.018, 0.021, 0.012, 0.008][i];
    const roof = 0.074 + 0.008 * Math.sin(((i + 0.8) / 7) * Math.PI);
    for (const s of [-1, 1]) {
      const root = [s * 0.006, roof, zz + s * 0.004];
      const tip = add(root, [s * 0.004, high * 1.8, -0.004]);
      const front = add(root, [0, high * 0.55, 0.011]);
      const back = add(root, [0, high * 0.5, -0.012]);
      const edges = [front, tip, back, add(root, Z, -0.008), add(root, Z, 0.008)];
      for (const side of [-1, 1]) {
        const ridge = add(root, [0.0024 * side, high * 0.75, 0]);
        for (let k = 0; k < edges.length; k += 1) tri(p, ridge, edges[k], edges[(k + 1) % edges.length], [side, 0, 0]);
      }
    }
  }
  mesh(body, p, plates, 'serenity-stego-plates');
  const tail = new THREE.Group();
  tail.position.set(0, 0.05, -0.05);
  body.add(tail);
  const t = bin();
  limb(t, [[0, 0, 0], [0, -0.012, -0.045], [0, -0.02, -0.08], [0, -0.024, -0.1]], [0.016, 0.01, 0.006, 0.003], 6);
  for (const s of [-1, 1]) {
    limb(t, [[0, -0.019, -0.08], [s * 0.022, -0.005, -0.09]], [0.0026, 0.0005], 4);
    limb(t, [[0, -0.022, -0.092], [s * 0.02, -0.008, -0.104]], [0.0026, 0.0005], 4);
  }
  mesh(tail, t, skin, 'serenity-stego-tail');
  return { toy, tip, tail };
}

// A toy palm tree, `high` tall, on a round base: a leaning, ringed trunk and a crown of long narrow
// fronds, each folded along its rib and drooping to its tip.
function palm(trunk, fronds, [x, z], y, high, seed) {
  rod(trunk, [x, y, z], [x, y + 0.008, z], 0.025, 8);
  const lean = 0.25 * (hash(seed) - 0.5);
  const top = [x + lean * high, y + high, z + 0.1 * high * (hash(seed + 1) - 0.5)];
  const points = [0, 0.25, 0.5, 0.75, 1].map((k) => [x + (top[0] - x) * k * k, y + 0.008 + (top[1] - y - 0.008) * k, z + (top[2] - z) * k]);
  limb(trunk, points, [0.0075, 0.0068, 0.006, 0.0052, 0.0045], 5);
  const n = 9;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + seed;
    const out = [Math.cos(a), 0, Math.sin(a)];
    const side = unit(cross(out, Y));
    const reach = 0.06 + 0.015 * hash(seed + i);
    const lift = 0.012 + 0.008 * hash(seed + i * 3);
    // The rib, rising then drooping; the blade either side of it, narrow at the stem and the tip.
    const rib = [0, 0.25, 0.5, 0.75, 1].map((k) => add(add(top, out, reach * k), Y, lift * Math.sin(k * 2.2) - 0.045 * k * k));
    const wide = [0.002, 0.011, 0.012, 0.008, 0.001];
    for (let k = 0; k < rib.length - 1; k += 1) {
      for (const s of [-1, 1]) {
        const edge = (m) => add(add(rib[m], side, s * wide[m]), Y, -0.35 * wide[m]);
        quad(fronds, [rib[k], rib[k + 1], edge(k + 1), edge(k)], Y);
      }
    }
  }
}

// The toys set to a pose.
function setPose(dinos, pose) {
  const { rex, stego } = dinos;
  rex.toy.rotation.y = pose.rex.turn;
  rex.toy.position.set(DINO.rex[0] - pose.rex.lunge, rex.base + 0.08 * Math.max(0, pose.rex.rear) + 0.02 * Math.max(0, -pose.rex.rear), DINO.rex[1]);
  rex.lean.rotation.x = -pose.rex.rear;
  rex.head.rotation.x = pose.rex.head;
  rex.jaw.rotation.x = pose.rex.jaw * 0.6;
  stego.toy.rotation.y = pose.stego.turn;
  stego.tip.rotation.z = pose.stego.tip;
  stego.tail.rotation.x = -pose.stego.tail;
}
function mixPose(a, b, k) {
  const mix = (p, q) => Object.fromEntries(Object.keys(p).map((name) => [name, lerp(p[name], q[name], k)]));
  return { rex: mix(a.rex, b.rex), stego: mix(a.stego, b.stego) };
}

///////////////
// The seats
///////////////

// A bridge seat facing the glass, its seated eye at [x, z]: a post on a four-footed base, the
// padded pan with a roll along its front, the back leaning a little, the headrest, the arms on their
// posts; worn brown leather on a dark frame, a sheepskin thrown over the back.
function chair(b, [x, z]) {
  const pan = FLOOR + 0.5;
  const mid = z + 0.08;
  const shape = 0.7;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    rod(b.frame, [x, FLOOR + 0.05, mid], [x + Math.cos(a) * 0.3, FLOOR + 0.02, mid + Math.sin(a) * 0.3], 0.02, 4);
    cube(b.frame, 0.05, 0.03, 0.05, x + Math.cos(a) * 0.3, FLOOR + 0.015, mid + Math.sin(a) * 0.3);
  }
  rod(b.frame, [x, FLOOR, mid], [x, pan - 0.06, mid], 0.045, 8);
  egg(b.seat, [x, pan, mid], [X, Y, Z], [0.29, 0.07, 0.26], 8, 14, shape);
  block(b.frame, [x, pan - 0.07, mid], [X, Y, Z], [0.26, 0.02, 0.2]);
  const back = unit([0, 1, -0.2]);
  const along = cross(X, back);
  const foot = [x, pan + 0.04, z - 0.22];
  const at = (k, out = 0) => add(add(foot, back, k), along, out);
  egg(b.seat, at(0.35), [X, back, along], [0.26, 0.39, 0.078], 9, 14, shape);
  for (const sx of [-1, 1]) {
    const edge = [0.04, 0.24, 0.49, 0.65].map((h, i) => add(at(h, 0.031), X, sx * [0.17, 0.235, 0.23, 0.165][i]));
    // The piping takes one shade of the leather along its whole length.
    const from = b.seat.uv.length;
    pipe(b.seat, curve(edge), 0.029, 10);
    b.seat.uv.fill(0.3, from);
    rod(b.frame, add(at(0.63, -0.045), X, sx * 0.066), add(at(0.77, -0.045), X, sx * 0.066), 0.01, 5);
  }
  egg(b.seat, at(0.79, -0.035), [X, back, along], [0.115, 0.071, 0.052], 7, 12, 0.75);
  // The fleece follows the pad around its shoulders with an uneven hem.
  const fabric = (k, i, face) => {
    const t = i / 12;
    const w = (t * 2 - 1) * lerp(0.205, 0.147, k);
    const h = lerp((face > 0 ? 0.18 : 0.33) + 0.027 * Math.sin(i * 2.4), 0.715 - 0.048 * Math.abs(w) / 0.147, k);
    const power = 2 / shape;
    const padding = 0.078 * Math.max(0, 1 - Math.abs(w / 0.26) ** power - Math.abs((h - 0.35) / 0.39) ** power) ** (1 / power);
    return add(at(h, face * (padding + 0.01 + 0.002 * Math.sin(i * 1.9 + k * 14))), X, w);
  };
  for (const face of [-1, 1]) {
    for (let i = 0; i < 12; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const uv = [[i / 12, j / 8], [(i + 1) / 12, j / 8], [(i + 1) / 12, (j + 1) / 8], [i / 12, (j + 1) / 8]];
        quad(b.fleece, [fabric(j / 8, i, face), fabric(j / 8, i + 1, face), fabric((j + 1) / 8, i + 1, face), fabric((j + 1) / 8, i, face)], along.map((v) => v * face), uv);
      }
    }
  }
  for (const sx of [-1, 1]) {
    rod(b.frame, [x + sx * 0.3, pan, z - 0.1], [x + sx * 0.3, pan + 0.2, z - 0.1], 0.012, 4);
    rod(b.frame, [x + sx * 0.3, pan, z + 0.16], [x + sx * 0.3, pan + 0.2, z + 0.16], 0.012, 4);
    egg(b.seat, [x + sx * 0.3, pan + 0.225, z + 0.03], [X, Y, Z], [0.039, 0.026, 0.18], 6, 10, 0.85);
  }
}

///////////////
// The room's shell
///////////////

// The head's skin from inside, from the bulkhead to the nose, as a grid of patches over (angle,
// hull z), every pane of the glass left open; and the nose's cap. Into `into`.
function shell(into) {
  const ordered = (values) => [...new Set(values)].sort((a, b) => a - b);
  const cols = ordered([-0.4, -0.2, 0, ...GLASS_ANGLES, Math.PI, Math.PI + 0.2, Math.PI + 0.4]);
  const rows = ordered([HULL_AFT, ...GLASS_STATIONS, 13.85, TIP].filter((z) => z >= HULL_AFT));
  const grid = rows.map((z) => cols.map((a) => skin(a, z)));
  for (let j = 0; j < rows.length - 1; j += 1) {
    const middle = middleAt((rows[j] + rows[j + 1]) / 2);
    for (let i = 0; i < cols.length - 1; i += 1) {
      if (inPane((cols[i] + cols[i + 1]) / 2, (rows[j] + rows[j + 1]) / 2)) continue;
      const corners = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      if (Math.max(...corners.map((p) => p[1])) < FLOOR - 0.05) continue;
      const c = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      quad(into, corners, unit(sub(middle, c)));
    }
  }
  const last = grid[grid.length - 1];
  const hub = middleAt(TIP);
  for (let i = 0; i < last.length - 1; i += 1) if (Math.max(last[i][1], last[i + 1][1]) > FLOOR - 0.05) tri(into, hub, last[i], last[i + 1], [0, 0, -1]);
}

// The bulkhead at the back, from the floor up under the head's skin, with the oval doorway cut
// through it; its face toward the bridge.
function bulkhead(into) {
  const { points } = section(AFT, { inset: INSET, low: FLOOR - 0.02, count: 64, which: 'head' });
  const w = wall(AFT, FLOOR + 0.02, INSET);
  const outline = [[-w, FLOOR - 0.05], ...points, [w, FLOOR - 0.05]];
  aperture(into, outline, pressureOutline(DOOR).map(([x, y]) => [x, FLOOR + y]), (x, y) => [x, y, AFT], Z);
}

function aperture(into, outline, opening, at, normal) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path(opening.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) tri(into, ...[index[i], index[i + 1], index[i + 2]].map((k) => at(p.getX(k), p.getY(k))), normal);
  geometry.dispose();
}

///////////////
// build
///////////////

// The overhead lamp's warm white (frame 40).
const WARM = '#F4DCB8';

// How strongly the lit lamps and screens of the panels shine.
const PANEL_GLOW = 0.5;

// What each surface made here is close to, in kit.js's terms: a photographed set over its colour,
// under the grime of a hard-used freighter.
const BASE = { ship: 'serenity', room: 'room', ahead: 0, dirt: '#4A3E32', scale: 1.3, grime: 0.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.25, bare: '#9A968E' };
const TOY = { set: 'plastic', setScale: 0.1, setStrength: [0.8, 0.8, 1], grime: 0.15, mirror: 0.35 };
const HIDE = { set: 'leather', setScale: 0.45, setStrength: [0.8, 3.5, 1.6], mirror: 0.35 };
const WEAR = {
  panel: { set: 'steel', setScale: 0.9, setStrength: [0.5, 0.7, 0.8], fill: 2.6, tint: '#C2DAEC' },
  dark: { set: 'steel', setScale: 0.7, setStrength: [0.8, 1.2, 1], mirror: 0.6, fill: 2, chips: 0.006 },
  bumper: { set: 'leather', setScale: 0.3, setStrength: [0.5, 2, 1.2], mirror: 0.3 },
  strut: { set: 'steel', setScale: 0.7, setStrength: [0.6, 1, 1], mirror: 0.5, chips: 0.006 },
  rail: { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.8, grime: 0.25 },
  knob: { set: 'metal', setScale: 0.2, setStrength: [1.2, 1.2, 1], mirror: 0.8, grime: 0.2 },
  grip: { set: 'rubber', setScale: 0.4, setStrength: [0.6, 0.8, 0.8] },
  leather: HIDE,
  mug: { set: 'plastic', setScale: 0.4, setStrength: [1, 1.6, 1.4], mirror: 0.5 },
  rex: TOY, teeth: TOY, stego: TOY, plates: TOY, allo: TOY, trunk: TOY, frond: TOY,
};

let looks = null;
function materials() {
  if (looks) return looks;
  looks = {
    panel: std('#FFFFFF', { rough: 0.62, metal: 0.15, flat: false }),
    glass: basic('#BFD8E6', { opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }),
    bumper: std('#657786', { rough: 0.54, metal: 0.22, flat: false }),
    strut: std('#475963', { rough: 0.54, metal: 0.23, flat: false }),
    rail: std('#788A91', { rough: 0.46, metal: 0.28, flat: false }),
    dark: std(COLOURS.dark, { rough: 0.55, metal: 0.45, flat: false }),
    knob: std('#B8962E', { rough: 0.35, metal: 0.6, flat: false }),
    tread: painted(bridgeTread, [256, 256], { rough: 0.7, metal: 0.27, bump: 0.006, metre: true }),
    grip: std('#383B39', { rough: 0.63, metal: 0.09, flat: false }),
    strip: basic('#CFDDE5'),
    leather: painted(leather, [128, 128], { rough: 0.72, metal: 0.05, flat: false }),
    fleece: painted(fleece, [128, 128], { rough: 0.98, metal: 0, bump: 0.002, side: THREE.DoubleSide }),
    rex: std('#8A6236', { rough: 0.70, flat: false }),
    teeth: std('#EDE6CC', { rough: 0.4, flat: false }),
    stego: std('#354343', { rough: 0.74, flat: false }),
    plates: std('#6C6552', { rough: 0.72 }),
    allo: std('#AD8B29', { rough: 0.67, flat: false }),
    trunk: std('#6B5230', { rough: 0.7, flat: false }),
    frond: std('#4E8A3A', { rough: 0.6, side: THREE.DoubleSide }),
    mug: std('#B8AE98', { rough: 0.5, flat: false }),
  };
  looks.panel.map = atlas();
  looks.panel.emissiveMap = litOnly(looks.panel.map.image) ?? looks.panel.map;
  looks.panel.emissive = new THREE.Color('#FFFFFF');
  looks.panel.emissiveIntensity = PANEL_GLOW;
  // Its keys, bats and bolts stand off the plate and its seams are cut into it.
  looks.panel.normalMap = relief(looks.panel.map.image, { strength: 1.2 });
  for (const [name, how] of Object.entries(WEAR)) wear(looks[name], { ...BASE, ...how });
  return looks;
}

// Cut a box out of the port hall bay. Keep the UVs and corner normals on the pieces that remain.
// The bridge is built after the hall, so the adjoining louvers need no separate service variant.
function serviceOpening(hall, x, y, z) {
  const limits = [[0, x - 0.24, 1], [0, x + 0.37, -1], [1, y + 0.004, 1], [1, y + 2.14, -1],
    [2, z - 0.64, 1], [2, z + 0.64, -1]];
  for (const item of hall.children) {
    const geo = item.geometry;
    if (!item.name.startsWith('serenity-hall-') || !geo || geo.index) continue;
    const { position, normal, uv } = geo.attributes;
    if (!position || !normal || !uv) continue;
    const into = bin();
    let changed = false;
    const write = (poly) => {
      for (let j = 1; j < poly.length - 1; j += 1) {
        for (const point of [poly[0], poly[j], poly[j + 1]]) {
          into.position.push(...point.slice(0, 3));
          into.normal.push(...point.slice(3, 6));
          into.uv.push(...point.slice(6));
        }
      }
    };
    for (let k = 0; k < position.count; k += 3) {
      const triangle = [k, k + 1, k + 2].map((j) => [
        position.getX(j), position.getY(j), position.getZ(j),
        normal.getX(j), normal.getY(j), normal.getZ(j), uv.getX(j), uv.getY(j),
      ]);
      if (limits.some(([axis, at, side]) => triangle.every((p) => (p[axis] - at) * side <= 0))) {
        write(triangle);
        continue;
      }
      let inside = triangle;
      for (const [axis, at, side] of limits) {
        if (!inside.length) break;
        const near = [];
        const far = [];
        for (let i = 0; i < inside.length; i += 1) {
          const a = inside[i];
          const b = inside[(i + 1) % inside.length];
          const da = (a[axis] - at) * side;
          const db = (b[axis] - at) * side;
          (da >= 0 ? near : far).push(a);
          if ((da >= 0) !== (db >= 0)) {
            const edge = a.map((v, d) => lerp(v, b[d], da / (da - db)));
            near.push(edge);
            far.push(edge);
          }
        }
        write(far);
        inside = near;
      }
      changed = true;
    }
    if (!changed) continue;
    for (const [name, values] of Object.entries(into)) geo.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'uv' ? 2 : 3));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
}

function serviceLanding(zones, s, look) {
  const zone = zones['bridge-service'];
  const [{ at: [x, y, z], span: [wide, high] }] = ADDITIONS.bridge.doorways;
  const wall = bin();
  const rim = bin();
  const trim = bin();
  const deck = bin();
  const fittings = bin();
  const housings = bin();
  const instruments = bin();
  const lamp = bin();
  const shape = { wide, high, rim: 0.095, deep: 0.13, round: 2.7, foot: 4, steps: 24 };
  const panelX = (v) => x - 0.08 + (v - y) * 0.17;
  const toward = unit([-1, 0.17, 0]);
  const outline = [[-0.64, -0.025], [0.64, -0.025], [0.64, 2.15], [-0.64, 2.15]];
  const opening = pressureOutline(shape);
  aperture(wall, outline, opening, (u, v) => [panelX(y + v), y + v, z + u], toward);
  aperture(fittings, outline, opening, (u, v) => [panelX(y + v) + 0.018, y + v, z + u], neg(toward));
  oval(rim, [0, y, z], -MID, shape);
  oval(trim, [-0.075, y, z], -MID, { ...shape, rim: 0.028, deep: 0.024 });
  for (const into of [rim, trim]) {
    for (let i = 0; i < into.position.length; i += 3) {
      into.position[i] += panelX(into.position[i + 1]);
      const n = unit([into.normal[i], into.normal[i + 1] - 0.17 * into.normal[i], into.normal[i + 2]]);
      [into.normal[i], into.normal[i + 1], into.normal[i + 2]] = n;
    }
  }
  serviceOpening(zones.hall, x, y, z);
  mesh(zones.hall, wall, s.bridgeGrey, 'serenity-service-aperture');
  mesh(zones.hall, rim, s.rim, 'serenity-service-rim');
  mesh(zones.hall, trim, look.rail, 'serenity-service-rim-edge');

  const [xmin, xmax, zmin, zmax] = [x - 0.08, 2.32, 8.48, 9.98];
  const xm = (xmin + xmax) / 2;
  const zm = (zmin + zmax) / 2;
  const clear = 2.23;
  plate(deck, [[xmin, zmin], [xmax, zmin], [xmax, zmax], [xmin, zmax]], y, 1);
  cube(fittings, xmax - xmin, 0.1, zmax - zmin, xm, y - 0.052, zm);
  cube(fittings, xmax - xmin, 0.095, zmax - zmin, xm, y + clear, zm);
  for (const end of [zmin, zmax]) {
    cube(fittings, xmax - xmin, clear, 0.075, xm, y + clear / 2, end);
    cube(fittings, xmax - xmin, 0.15, 0.085, xm, y + 0.12, end + (end === zmin ? 0.018 : -0.018));
  }
  cube(fittings, 0.09, clear, zmax - zmin, xmax, y + clear / 2, zm);
  cube(housings, 0.27, 1.78, 0.66, 2.16, y + 0.92, z + 0.33);
  cube(housings, 0.27, 1.12, 0.55, 2.16, y + 0.58, z - 0.35);
  face(instruments, 'rack', [2.019, y + 0.92, z + 0.33], Z, Y, 0.61, 1.65);
  face(instruments, 'front', [2.019, y + 0.58, z - 0.35], Z, Y, 0.51, 0.98);
  face(instruments, 'back', [1.72, y + 1.35, zmin + 0.04], X, Y, 0.26, 0.29);
  for (const z0 of [z - 0.56, z - 0.42]) {
    pipe(housings, bend([[2.25, y + 1.2, z0], [2.25, y + 1.8, z0], [2.12, y + 1.99, z0], [1.72, y + 2.04, z0]], 0.1, 4), 0.023, 6);
  }
  cube(housings, 0.62, 0.075, 0.17, 1.87, y + 2.13, z);
  cube(lamp, 0.52, 0.03, 0.1, 1.87, y + 2.077, z);
  cube(lamp, 0.025, 0.042, 0.6, 2.01, y + 1.85, z + 0.33);
  for (const [into, mat, label] of [[deck, s.grating, 'deck'], [fittings, s.bridgeGrey, 'walls'], [housings, look.rail, 'frames'],
    [instruments, look.panel, 'instruments'], [lamp, look.strip, 'lamp']]) mesh(zone, into, mat, `serenity-service-${label}`);
  const light = new THREE.PointLight('#B6CBD7', 2.3, 4.6, 1.6);
  light.position.set(1.79, y + 1.91, z);
  zone.add(light);
}

export function build({ zones }) {
  const zone = zones.bridge;
  const s = surfaces();
  const look = materials();
  if (zones['bridge-service']) serviceLanding(zones, s, look);
  const b = {
    wall: bin(), deck: bin(), under: bin(), dark: bin(), atlas: bin(), bumper: bin(), strut: bin(), rail: bin(), rim: bin(),
    pipe: bin(), cable: bin(), mesh: bin(), rust: bin(), seat: bin(), fleece: bin(), frame: bin(), grip: bin(), strip: bin(),
    bulb: bin(), shade: bin(), trunk: bin(), frond: bin(), mug: bin(), tell: bin(), blinkA: bin(), blinkB: bin(), caution: bin(),
  };

  // ---- The shell: the head's skin, the bulkhead and its doorway, ribs, the floor ----
  shell(b.wall);
  soften(b.wall, 0.6);
  bulkhead(b.wall);
  oval(b.rim, [0, FLOOR, AFT], Math.PI, DOOR);
  oval(b.rail, [0, FLOOR, AFT + 0.102], Math.PI, { ...DOOR, rim: 0.026, deep: 0.022 });
  for (const z of [10.84, 11.44]) {
    const hz = toShip([0, 0, z])[2];
    const points = bend([0, 0.53, 1.08, MID, 2.06, 2.61, Math.PI].map((a) => skin(a, hz, INSET + 0.03)), 0.16, 4);
    for (let i = 1; i < points.length; i += 1) beam(b.strut, points[i - 1], points[i], [0, 0, 1], 0.072, 0.052, RUN_ON);
  }
  const edge = [];
  for (let z = AFT; z < 15.9; z += 0.25) {
    const w = wall(z, FLOOR + 0.02, 0.025);
    if (w < 0.05) break;
    edge.push([w, z]);
  }
  const floorline = [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
  plate(b.deck, floorline, FLOOR, 1);
  plate(b.under, floorline, FLOOR - 0.06, 1);
  // A kick plate across the top of the steps, in the doorway.
  cube(b.dark, DOOR.wide, 0.02, 0.1, 0, FLOOR + 0.005, AFT + 0.22);
  for (const side of [-1, 1]) {
    cube(b.rim, 0.24, 0.17, 0.12, side * 0.67, FLOOR + 0.076, AFT + 0.079);
    const x = side * 0.145;
    const handrail = [[x, FLOOR + 0.1, 12.99], [x, FLOOR + 0.86, 13.12], [x, FLOOR + 0.93, 13.19],
      [x, FLOOR + 0.91, 13.26], [x, FLOOR + 0.83, 13.33], [x, FLOOR + 0.09, 13.46]];
    pipe(b.rail, bend(handrail, 0.05, 3), 0.023, 10);
    for (const point of [handrail[0], handrail.at(-1)]) cube(b.frame, 0.055, 0.035, 0.074, point[0], FLOOR + 0.0175, point[2]);
  }

  // ---- The glass: the panes, the struts round them, the centre post and its lamp strip ----
  const panes = GLASS.panes.map((p, i) => {
    const into = bin();
    const n = 2;
    for (let u = 0; u < n; u += 1) {
      for (let v = 0; v < n; v += 1) {
        const [a0, a1] = [lerp(p.a[0], p.a[1], u / n), lerp(p.a[0], p.a[1], (u + 1) / n)];
        const [z0, z1] = [lerp(p.z[0], p.z[1], v / n), lerp(p.z[0], p.z[1], (v + 1) / n)];
        const corners = [skin(a0, z0, PANE), skin(a1, z0, PANE), skin(a1, z1, PANE), skin(a0, z1, PANE)];
        const c = corners.reduce((sum, q) => add(sum, q, 0.25), [0, 0, 0]);
        quad(into, corners, unit(sub(middleAt((z0 + z1) / 2), c)));
      }
    }
    const made = mesh(zone, into, look.glass, `serenity-pane-${i}`);
    made.userData.outside = 'window';
    return made;
  });
  const struts = new Set();
  const strut = (a0, z0, a1, z1) => {
    const key = [a0, z0, a1, z1].map((v) => v.toFixed(3)).join('|');
    if (struts.has(key)) return;
    struts.add(key);
    const stops = a0 === a1 ? [z0, lerp(z0, z1, 0.5), z1] : [a0, lerp(a0, a1, 0.5), a1];
    const run = stops.map((v) => a0 === a1 ? skin(a0, v, STRUT) : skin(v, z0, STRUT));
    for (let i = 1; i < run.length; i += 1) {
      const mid = add(run[i - 1], sub(run[i], run[i - 1]), 0.5);
      const inward = unit(sub(middleAt(toShip(mid)[2]), mid));
      const across = unit(cross(inward, sub(run[i], run[i - 1])));
      const transverse = a0 !== a1;
      beam(b.strut, run[i - 1], run[i], across, transverse ? 0.021 : 0.032, transverse ? 0.016 : 0.022, RUN_ON);
    }
  };
  for (const p of GLASS.panes) {
    strut(p.a[0], p.z[0], p.a[1], p.z[0]);
    strut(p.a[0], p.z[1], p.a[1], p.z[1]);
    strut(p.a[0], p.z[0], p.a[0], p.z[1]);
    strut(p.a[1], p.z[0], p.a[1], p.z[1]);
  }
  // The centre post: a heavy beam down the top's middle between the two halves of the glass, from
  // the peak over the seats down to the nose, its lamp strip in cells along its underside (frame 40).
  const [pz0, pz1] = GLASS.post.z;
  const postRun = [pz0, ...HEAD.map(([z]) => z).filter((z) => z > pz0 && z < pz1), pz1].map((z) => skin(MID, z, INSET + 0.016));
  for (let k = 0; k < postRun.length - 1; k += 1) {
    const [p, q] = [postRun[k], postRun[k + 1]];
    const along = unit(sub(q, p));
    const down = unit(cross(X, along));
    const long = Math.hypot(...sub(q, p));
    block(b.strut, add(p, sub(q, p), 0.5), [X, neg(down), along], [0.092, 0.03, long / 2 + 0.008], ['+w', '-w']);
    const cells = Math.max(1, Math.round(long / 0.12));
    const centres = Array.from({ length: cells }, (_, cell) => add(p, sub(q, p), (cell + 0.5) / cells));
    for (const m of centres) {
      block(b.strip, add(m, down, 0.031), [X, neg(down), along], [0.036, 0.003, long / (2 * cells) - 0.013]);
    }
  }
  // Mesh panels in the ceiling's upper corners aft of the glass, between the ribs (frame 40).
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [[AFT + 0.3, 11.15], [11.35, 11.85]]) {
      const [h0, h1] = [toShip([0, 0, z0])[2], toShip([0, 0, z1])[2]];
      const [a0, a1] = side > 0 ? [MID - 1.0, MID - 0.35] : [MID + 0.35, MID + 1.0];
      for (let k = 0; k < 3; k += 1) {
        const [c0, c1] = [lerp(a0, a1, k / 3), lerp(a0, a1, (k + 1) / 3)];
        const corners = [skin(c0, h0, INSET + 0.03), skin(c1, h0, INSET + 0.03), skin(c1, h1, INSET + 0.03), skin(c0, h1, INSET + 0.03)];
        const c = corners.reduce((sum, q) => add(sum, q, 0.25), [0, 0, 0]);
        quad(b.mesh, corners, unit(sub(middleAt((h0 + h1) / 2), c)));
      }
    }
  }

  // ---- The back wall about the doorway ----
  // The breaker panel to the right of the doorway seen from the bridge, a pipe run over it; a fire
  // extinguisher on its bracket on the other side.
  face(b.atlas, 'back', [-1.55, FLOOR + 1.3, AFT + 0.02], X, Y, 0.5, 0.5);
  cube(b.strut, 0.54, 0.54, 0.036, -1.55, FLOOR + 1.3, AFT + 0.001);
  pipe(b.pipe, bend([[-2.2, FLOOR + 2.35, AFT + 0.08], [-1.2, FLOOR + 2.35, AFT + 0.08], [-1.2, FLOOR + 1.75, AFT + 0.08], [-1.55, FLOOR + 1.75, AFT + 0.08], [-1.55, FLOOR + 1.58, AFT + 0.08]], 0.08), 0.025, 10);
  rod(b.rust, [1.5, FLOOR + 0.5, AFT + 0.12], [1.5, FLOOR + 1.05, AFT + 0.12], 0.07, 18);
  for (const up of [0.5, 1.05]) egg(b.rust, [1.5, FLOOR + up, AFT + 0.12], [X, Y, Z], [0.07, 0.045, 0.07], 5, 11);
  rod(b.frame, [1.5, FLOOR + 1.05, AFT + 0.12], [1.5, FLOOR + 1.16, AFT + 0.12], 0.025, 5);
  cube(b.frame, 0.2, 0.05, 0.08, 1.5, FLOOR + 0.8, AFT + 0.04);

  // ---- The two horseshoe consoles ----
  for (const [which, cell, dashCell] of [['pilot', 'top', 'dash'], ['copilot', 'topCo', 'dashCo']]) {
    const { cx, from, to, dash } = ARC[which];
    const set = new Set([from, to, ...dash]);
    for (let k = 0; k <= 44; k += 1) set.add(lerp(from, to, k / 44));
    const phis = [...set].sort((p, q) => p - q);
    const P = (phi, r, y) => onArc(cx, phi, r, y);
    const inDash = (phi) => phi >= dash[0] - 1e-6 && phi <= dash[1] + 1e-6;
    for (let i = 0; i < phis.length - 1; i += 1) {
      const [p0, p1] = [phis[i], phis[i + 1]];
      const pm = (p0 + p1) / 2;
      const [u0, u1] = [(to - p0) / (to - from), (to - p1) / (to - from)];
      // The inside face, under the bumper, toward the seat.
      quad(b.atlas, [P(p0, R0, FLOOR), P(p1, R0, FLOOR), P(p1, R0, TOP0), P(p0, R0, TOP0)], neg(radial(pm)),
        [uvOf('apron', u0, 0), uvOf('apron', u1, 0), uvOf('apron', u1, 1), uvOf('apron', u0, 1)], [neg(radial(p0)), neg(radial(p1)), neg(radial(p1)), neg(radial(p0))]);
      // The top, crowded with panels.
      quad(b.atlas, [P(p0, R0 + 0.02, TOP0), P(p1, R0 + 0.02, TOP0), P(p1, R1, TOP1), P(p0, R1, TOP1)], Y,
        [uvOf(cell, u0, 0), uvOf(cell, u1, 0), uvOf(cell, u1, 1), uvOf(cell, u0, 1)]);
      if (inDash(pm)) {
        // The dash rising before the seat, its flat cap, and its front down to the floor under the shelf.
        const [d0, d1] = [(dash[1] - p0) / (dash[1] - dash[0]), (dash[1] - p1) / (dash[1] - dash[0])];
        quad(b.atlas, [P(p0, R1, TOP1), P(p1, R1, TOP1), P(p1, RD, DASH), P(p0, RD, DASH)], unit(add(neg(radial(pm)), Y, 0.8)),
          [uvOf(dashCell, d0, 0), uvOf(dashCell, d1, 0), uvOf(dashCell, d1, 1), uvOf(dashCell, d0, 1)]);
        quad(b.dark, [P(p0, RD, DASH), P(p1, RD, DASH), P(p1, RE, DASH), P(p0, RE, DASH)], Y);
        quad(b.atlas, [P(p0, RE, FLOOR), P(p1, RE, FLOOR), P(p1, RE, DASH), P(p0, RE, DASH)], radial(pm),
          [uvOf('front', 1 - u0, 0), uvOf('front', 1 - u1, 0), uvOf('front', 1 - u1, 1), uvOf('front', 1 - u0, 1)]);
      } else {
        // The outside face, seen from the aisle.
        quad(b.atlas, [P(p0, R1, FLOOR), P(p1, R1, FLOOR), P(p1, R1, TOP1), P(p0, R1, TOP1)], radial(pm),
          [uvOf('front', 1 - u0, 0), uvOf('front', 1 - u1, 0), uvOf('front', 1 - u1, 1), uvOf('front', 1 - u0, 1)], [radial(p0), radial(p1), radial(p1), radial(p0)]);
      }
    }
    // The ends of the arms and of the dash.
    for (const [phi, out] of [[from, -1], [to, 1]]) {
      const t = tangent(phi).map((v) => v * out);
      quad(b.atlas, [P(phi, R0, FLOOR), P(phi, R1, FLOOR), P(phi, R1, TOP1), P(phi, R0, TOP0)], t,
        [uvOf('front', 0, 0), uvOf('front', 0.25, 0), uvOf('front', 0.25, 1), uvOf('front', 0, 1)]);
    }
    for (const [phi, out] of [[dash[0], -1], [dash[1], 1]]) {
      const t = tangent(phi).map((v) => v * out);
      quad(b.atlas, [P(phi, R1, FLOOR), P(phi, RD, FLOOR), P(phi, RD, DASH), P(phi, R1, TOP1)], t,
        [uvOf('front', 0, 0), uvOf('front', 0.25, 0), uvOf('front', 0.25, 1), uvOf('front', 0, 1)]);
      quad(b.strut, [P(phi, RD, FLOOR), P(phi, RE, FLOOR), P(phi, RE, DASH), P(phi, RD, DASH)], t);
    }
    // Every edge of the console is a turned bead, not a cut corner: the top's outer edge either side
    // of the dash, the dash's far edge and its ends, and the ends of the arms.
    for (const run of [phis.filter((phi) => phi <= dash[0] + 1e-6), phis.filter((phi) => phi >= dash[1] - 1e-6)]) pipe(b.strut, run.map((phi) => P(phi, R1, TOP1)), 0.012, 8);
    pipe(b.strut, phis.filter(inDash).map((phi) => P(phi, RE, DASH)), 0.012, 8);
    for (const phi of dash) pipe(b.strut, bend([P(phi, R1, TOP1), P(phi, RD, DASH), P(phi, RE, DASH), P(phi, RE, FLOOR)], 0.02, 3), 0.012, 8);
    for (const phi of [from, to]) pipe(b.strut, bend([P(phi, R0, FLOOR), P(phi, R0, TOP0), P(phi, R1, TOP1), P(phi, R1, FLOOR)], 0.02, 3), 0.012, 8);
    // The bumper round the inside edge, in segments with dark joints (frame 41), and a lip along the
    // dash's top.
    pipe(b.bumper, phis.map((phi) => P(phi, R0 + 0.015, TOP0 + 0.011)), 0.044, 14);
    for (const phi of [from, to]) egg(b.bumper, P(phi, R0 + 0.015, TOP0 + 0.011), [X, Y, Z], [0.044, 0.044, 0.044], 5, 9);
    for (const [r, height] of [[R0 - 0.02, TOP0 + 0.018], [R0 + 0.016, TOP0 + 0.052]]) {
      pipe(b.rail, phis.map((phi) => P(phi, r, height)), 0.005, 4);
    }
    for (let k = 1; k < 6; k += 1) {
      const phi = lerp(from, to, k / 6);
      rod(b.dark, P(phi - 0.005, R0 + 0.015, TOP0 + 0.011), P(phi + 0.005, R0 + 0.015, TOP0 + 0.011), 0.045, 14);
    }
    pipe(b.frame, phis.filter(inDash).map((phi) => P(phi, RD, DASH + 0.008)), 0.014, 4);
    const bank = which === 'pilot' ? [-75, -56] : [55, 75];
    for (let j = 0; j < 2; j += 1) {
      for (let k = 0; k < 6; k += 1) {
        const phi = lerp(...bank, (k + 0.5) / 6) * DEG;
        const r = 0.64 + j * 0.071;
        const c = P(phi, r, topY(r));
        const up = unit(add(Y, radial(phi), -0.16));
        block(b.dark, add(c, up, 0.007), [tangent(phi), up, radial(phi)], [0.016, 0.008, 0.019]);
        rod(b.rail, add(c, up, 0.014), add(add(c, up, 0.031), radial(phi), 0.009), 0.004, 5);
        if ((j + k) % 3 !== 1) block(b.tell, add(add(c, radial(phi), -0.013), up, 0.016), [tangent(phi), up, radial(phi)], [0.006, 0.003, 0.004]);
      }
    }
    const p = P((which === 'pilot' ? -56 : 58) * DEG, 0.7, topY(0.7));
    const mic = [p, add(p, [0, 0.11, -0.015]), add(p, [0, 0.18, -0.055]), add(p, [0, 0.2, -0.1])];
    pipe(b.cable, curve(mic), 0.008, 6);
    const last = mic.at(-1);
    rod(b.grip, last, add(last, Z, -0.041), 0.012, 7);
    if (which === 'pilot') {
      const start = P(-71 * DEG, 0.82, topY(0.82) + 0.02);
      const end = P(-54 * DEG, 0.63, topY(0.63) + 0.02);
      pipe(b.cable, curve([start, P(-70 * DEG, 0.74, topY(0.74) + 0.07),
        P(-63 * DEG, 0.68, topY(0.68) + 0.028), P(-57 * DEG, 0.68, topY(0.68) + 0.023), end]), 0.007, 6);
      const lamp = P(-72 * DEG, 0.83, topY(0.83) + 0.025);
      block(b.dark, lamp, [tangent(-72 * DEG), Y, radial(-72 * DEG)], [0.063, 0.02, 0.025]);
      block(b.tell, add(lamp, [0, 0.011, 0]), [tangent(-72 * DEG), Y, radial(-72 * DEG)], [0.047, 0.008, 0.021]);
    }
  }

  // ---- The yokes ----
  // Each stands out of the console top before its seat: a column, a cross bar, two grips rising
  // from its ends, a red button on the right-hand grip. The pilot's is the one flown.
  const yokes = ['pilot', 'copilot'].map((which, i) => {
    const { cx } = ARC[which];
    const root = onArc(cx, 0, YOKE.r, topY(YOKE.r));
    const group = part(zone, i ? 'serenity-copilot-yoke' : 'serenity-yoke', ...root);
    const y = bin();
    const g = bin();
    const r = bin();
    rod(y, [0, 0, 0], [0, YOKE.high, -0.045], 0.035, 10);
    block(y, [0, 0.01, 0], [X, Y, Z], [0.05, 0.012, 0.05]);
    const end = [0, YOKE.high, -0.045];
    rod(y, add(end, X, -YOKE.half), add(end, X, YOKE.half), 0.023, 8);
    for (const side of [-1, 1]) {
      const foot = add(end, X, side * YOKE.half);
      const head = add(foot, [side * 0.01, YOKE.lift, -0.025]);
      limb(g, [foot, add(foot, [side * 0.005, YOKE.lift * 0.52, -0.011]), head], [0.028, 0.027, 0.021], 8);
      if (side < 0) rod(r, add(head, Y, 0.015), add(head, Y, 0.025), 0.011, 7);
    }
    for (const made of [mesh(group, y, s.pipe, ''), mesh(group, g, look.grip, ''), mesh(group, r, basic('#D9381E'), '')]) made.raycast = () => {};
    // A hand closes on the outboard grip: only a small box round it is pointed at.
    const out = i ? 1 : -1;
    hitBox(group, `${group.name}-grip`, 0.09, YOKE.lift + 0.06, 0.09, out * YOKE.half, YOKE.high + YOKE.lift / 2, -0.058);
    return group;
  });

  // ---- The pedestal and the twin throttles between the seats ----
  const [px, pz] = PEDESTAL.at;
  const [phx, phz] = PEDESTAL.half;
  block(b.dark, [px, (FLOOR + PEDESTAL.top) / 2, pz], [X, Y, Z], [phx, (PEDESTAL.top - FLOOR) / 2, phz]);
  const slope = unit([0, 1, -0.35]);
  const capAt = [px, PEDESTAL.top + 0.02, pz];
  block(b.dark, capAt, [X, slope, cross(X, slope)], [phx + 0.01, 0.03, phz + 0.01]);
  face(b.atlas, 'pedestal', add(capAt, slope, 0.031), [-1, 0, 0], unit([0, 0.35, 1]), 2 * phx - 0.04, 2 * phz - 0.04, 0);
  const throttles = part(zone, 'serenity-throttle', px, PEDESTAL.top + 0.05, pz);
  const levers = new THREE.Group();
  throttles.add(levers);
  const lv = bin();
  const kn = bin();
  for (const dx of THROTTLE.x) {
    rod(lv, [dx, -0.02, 0], [dx, THROTTLE.long, 0], 0.012, 6);
    block(kn, [dx, THROTTLE.long + 0.015, 0], [X, Y, Z], [0.022, 0.02, 0.03]);
  }
  rod(lv, [THROTTLE.x[0], THROTTLE.long - 0.02, 0], [THROTTLE.x[1], THROTTLE.long - 0.02, 0], 0.008, 5);
  mesh(levers, lv, s.pipe, '');
  mesh(levers, kn, look.knob, '');
  levers.rotation.x = THROTTLE.rest;
  hitBox(throttles, '', 0.3, 0.3, 0.5, 0, 0.15, 0);

  // ---- The nose under the glass: the shelf, its front, the stack and the monitor ----
  const shelfEdge = [];
  for (let z = SHELF.z; z < 15.95; z += 0.2) {
    const w = wall(z, SHELF.y, INSET);
    if (w < 0.05) break;
    shelfEdge.push([w, z]);
  }
  const shelfLine = [...shelfEdge, ...shelfEdge.slice().reverse().map(([x, z]) => [-x, z])];
  const shelfTop = bin();
  plate(shelfTop, shelfLine, SHELF.y, 1);
  const zFar = shelfEdge[shelfEdge.length - 1][1];
  const fw = shelfEdge[0][0];
  for (let i = 0; i < shelfTop.position.length / 3; i += 1) {
    const [x, , z] = shelfTop.position.slice(i * 3, i * 3 + 3);
    b.atlas.position.push(x, SHELF.y, z);
    b.atlas.normal.push(0, 1, 0);
    b.atlas.uv.push(...uvOf('shelf', clamp((fw - x) / (2 * fw)), clamp((z - SHELF.z) / (zFar - SHELF.z))));
  }
  quad(b.dark, [[-fw, FLOOR, SHELF.z], [-STACK, FLOOR, SHELF.z], [-STACK, SHELF.y, SHELF.z], [-fw, SHELF.y, SHELF.z]], [0, 0, -1]);
  quad(b.dark, [[STACK, FLOOR, SHELF.z], [fw, FLOOR, SHELF.z], [fw, SHELF.y, SHELF.z], [STACK, SHELF.y, SHELF.z]], [0, 0, -1]);
  face(b.atlas, 'stack', [0, (FLOOR + SHELF.y) / 2, SHELF.z], [-1, 0, 0], Y, 2 * STACK, SHELF.y - FLOOR, 0.002);
  pipe(b.frame, [[-fw, SHELF.y + 0.01, SHELF.z + 0.01], [fw, SHELF.y + 0.01, SHELF.z + 0.01]], 0.014, 4);
  // The session monitor, leaning back toward the seats in its bezel on the stack.
  const [mw, mh] = MONITOR.size;
  const mUp = unit([0, Math.cos(MONITOR.lean), Math.sin(MONITOR.lean)]);
  const mOut = cross([-1, 0, 0], mUp);
  const mBody = add(MONITOR.at, mOut, -0.052);
  block(b.strut, mBody, [X, mUp, neg(mOut)], [mw / 2 + 0.028, mh / 2 + 0.028, 0.049]);
  for (const side of [-1, 1]) {
    const mx = MONITOR.at[0] + side * (mw / 2 - 0.028);
    beam(b.strut, [mx, TOP1, MONITOR.at[2] + 0.13], [mx, mBody[1] - 0.06, mBody[2]], X, 0.04, 0.052);
  }
  for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const pos = add(add(add(MONITOR.at, X, dx * (mw / 2 + 0.015)), mUp, dy * (mh / 2 + 0.014)), mOut, -0.002);
    rod(b.rail, pos, add(pos, mOut, 0.007), 0.005, 6);
  }
  const screen = display(zone, 'serenity-console-screen', mw, mh, 760, add(MONITOR.at, mOut, 0.002), [-1, 0, 0], mUp);
  // Instrument hoods on the shelf under the shoulder panes.
  for (const side of [-1, 1]) {
    const [x, z] = [side * 1.4, 14.45];
    block(b.strut, [x, SHELF.y + 0.08, z], [X, Y, Z], [0.28, 0.08, 0.16]);
    face(b.atlas, 'rack', [x, SHELF.y + 0.13, z - 0.17], [-1, 0, 0], unit([0, 1, -0.35]), 0.52, 0.1, 0.002, [0.05, 0.95], [0.66, 0.8]);
  }

  // ---- The screens on the dashes ----
  // The pilot's nav, to the right of the yoke; the co-pilot's AFT monitor, to the left of theirs.
  const dashPoint = (which, phi) => {
    const { cx } = ARC[which];
    const lo = onArc(cx, phi, R1, TOP1);
    const hi = onArc(cx, phi, RD, DASH);
    const up = unit(sub(hi, lo));
    const right = neg(tangent(phi));
    return { c: add(lo, sub(hi, lo), 0.5), up, right, out: cross(right, up) };
  };
  const nav = dashPoint('pilot', NAV[0]);
  const navScreen = display(zone, 'serenity-nav', NAV[1], NAV[2], 760, add(nav.c, nav.out, 0.006), nav.right, nav.up);
  const aft = dashPoint('copilot', AFTMON[0]);
  const aftScreen = new THREE.Mesh(new THREE.PlaneGeometry(AFTMON[1], AFTMON[2]), basic('#101418'));
  aftScreen.name = 'serenity-aft-monitor';
  aftScreen.position.set(...add(aft.c, aft.out, 0.006));
  orient(aftScreen, aft.right, aft.up);
  aftScreen.userData.outside = 'screen';
  zone.add(aftScreen);
  face(b.atlas, 'aft', add(add(aft.c, aft.up, AFTMON[2] / 2 + 0.02), aft.out, 0.004), aft.right, aft.up, 0.14, 0.036);
  // The scope's sweep, turning over the rings painted on the pilot's console top.
  const sweepMap = canvasTex(128, 128, drawSweep);
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(SCOPE[2] * 2, SCOPE[2] * 2), new THREE.MeshBasicMaterial({ map: sweepMap, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  const scope = new THREE.Group();
  scope.position.set(...onArc(ARC.pilot.cx, SCOPE[0], SCOPE[1], topY(SCOPE[1]) + 0.004));
  scope.rotation.x = -Math.PI / 2;
  scope.add(sweep);
  zone.add(scope);

  // ---- Lamps on the consoles ----
  // Along each dash's lip, two banks that blink in turn and the tell-tales between them; the master
  // caution on the pilot's console outboard.
  for (const which of ['pilot', 'copilot']) {
    const { cx, dash } = ARC[which];
    for (let k = 0; k < 14; k += 1) {
      const phi = lerp(dash[0] + 0.05, dash[1] - 0.05, k / 13);
      const t = tangent(phi);
      block([b.blinkA, b.tell, b.blinkB][k % 3], onArc(cx, phi, RD + 0.06, DASH + 0.008), [t, Y, radial(phi)], [0.016, 0.006, 0.01]);
    }
  }
  const caution = onArc(ARC.pilot.cx, -68 * DEG, 0.64, topY(0.64) + 0.012);
  cube(b.caution, 0.08, 0.024, 0.05, ...caution);
  cube(b.grip, 0.1, 0.008, 0.07, caution[0], caution[1] - 0.012, caution[2]);
  // A tin mug on the co-pilot's console end.
  const mug = onArc(ARC.copilot.cx, 62 * DEG, 0.64, topY(0.64));
  rod(b.mug, mug, add(mug, Y, 0.1), 0.04, 18);
  pipe(b.mug, Array.from({ length: 19 }, (_, k) => add(mug, [0.038 * Math.cos((k / 18) * TAU), 0.1, 0.038 * Math.sin((k / 18) * TAU)])), 0.003, 6);
  pipe(b.mug, curve([add(mug, [0.038, 0.08, 0]), add(mug, [0.06, 0.07, 0]), add(mug, [0.062, 0.04, 0]), add(mug, [0.038, 0.025, 0])], 3), 0.006, 6);

  // ---- The seats ----
  const chairs = { frame: b.frame, seat: b.seat, fleece: b.fleece };
  for (const at of [LAYOUT.pilot, LAYOUT.copilot]) chair(chairs, at);
  // Each seat is pointed at by its cushion, below the seated eye, so from the seat it never stands
  // between the eye and the console.
  hitBox(zone, 'serenity-pilot-seat', 0.62, 0.5, 0.6, LAYOUT.pilot[0], FLOOR + 0.3, LAYOUT.pilot[1] + 0.05);
  hitBox(zone, 'serenity-copilot-seat', 0.62, 0.5, 0.6, LAYOUT.copilot[0], FLOOR + 0.3, LAYOUT.copilot[1] + 0.05);

  // ---- Overhead: the switch panel, the lamp, the terminal, the ducts ----
  // The panel hangs from the top behind the seats, its aft face and underside crowded with switches
  // (frame 40).
  const [oz0, oz1] = OVERHEAD.z;
  const [ol0, ol1] = OVERHEAD.low;
  const oh = OVERHEAD.half;
  const back0 = oz0 - 0.18;
  const top0 = Math.min(roofAt(oh, back0), roofAt(-oh, back0)) + 0.05;
  const top1 = Math.min(roofAt(oh, oz1), roofAt(-oh, oz1)) + 0.05;
  const under = [[oh, ol0, oz0], [-oh, ol0, oz0], [-oh, ol1, oz1], [oh, ol1, oz1]];
  const uAlong = unit(sub(under[2], under[1]));
  face(b.atlas, 'overhead', add(add(under[0], sub(under[2], under[0]), 0.5), [0, -1, 0], 0.004), [-1, 0, 0], neg(uAlong), 2 * oh - 0.06, Math.hypot(oz1 - oz0, ol1 - ol0) - 0.06, 0, [0, 1], [0, 0.55]);
  quad(b.dark, under, [0, -1, 0]);
  const aftFace = [[oh, ol0, oz0], [-oh, ol0, oz0], [-oh, top0, back0], [oh, top0, back0]];
  const aftUp = unit(sub(aftFace[2], aftFace[1]));
  const aftOut = cross([-1, 0, 0], aftUp);
  quad(b.dark, aftFace, aftOut);
  face(b.atlas, 'overhead', add(add(aftFace[0], sub(aftFace[2], aftFace[0]), 0.5), aftOut, 0.004), [-1, 0, 0], aftUp, 2 * oh - 0.06, Math.hypot(top0 - ol0, oz0 - back0) - 0.06, 0, [0, 1], [0.5, 1]);
  quad(b.dark, [[-oh, ol1, oz1], [oh, ol1, oz1], [oh, top1, oz1], [-oh, top1, oz1]], Z);
  for (const sx of [-1, 1]) quad(b.dark, [[sx * oh, ol0, oz0], [sx * oh, ol1, oz1], [sx * oh, top1, oz1], [sx * oh, top0, back0]], [sx, 0, 0]);
  // Its corners turned on beads.
  pipe(b.strut, [...under, under[0]], 0.014, 8);
  for (const corner of under) egg(b.strut, corner, [X, Y, Z], [0.0145, 0.0145, 0.0145], 5, 7);
  for (const sx of [-1, 1]) {
    pipe(b.strut, [[sx * oh, ol0, oz0], [sx * oh, top0, back0]], 0.014, 8);
    pipe(b.strut, [[sx * oh, ol1, oz1], [sx * oh, top1, oz1]], 0.014, 8);
  }
  hitBox(zone, 'serenity-overhead', 2 * oh, 0.25, oz1 - oz0, 0, (ol0 + ol1) / 2 + 0.08, (oz0 + oz1) / 2);
  // The lamp: a long housing on a rod from the top, its bulb glowing under it.
  rod(b.frame, [0, LAMP[1] + 0.1, LAMP[2]], [0, ol0, LAMP[2]], 0.015, 4);
  block(b.shade, [0, LAMP[1] + 0.09, LAMP[2]], [X, Y, Z], [0.133, 0.03, 0.08]);
  block(b.bulb, [0, LAMP[1] + 0.056, LAMP[2]], [X, Y, Z], [0.108, 0.008, 0.06]);
  for (const side of [-1, 1]) {
    const a = [side * (oh - 0.045), ol0 - 0.018, oz0 + 0.14];
    const c = [side * (oh - 0.045), ol1 - 0.018, oz1 - 0.1];
    beam(b.strut, a, c, X, 0.05, 0.034);
    beam(b.strip, add(a, Y, -0.019), add(c, Y, -0.019), X, 0.025, 0.006);
  }
  // The keyboard terminal hung beside it, angled down to whoever stands at the back (frame 40).
  const kb = [0.3, LAMP[1] + 0.105, LAMP[2] - 0.08];
  const kbUp = unit([0, 0.5, -1]);
  rod(b.frame, add(kb, Y, 0.1), [kb[0], roofAt(kb[0], kb[2]), kb[2]], 0.012, 4);
  block(b.dark, kb, [X, kbUp, cross(X, kbUp)], [0.17, 0.12, 0.03]);
  face(b.atlas, 'upright', add(kb, cross(X, kbUp), -0.032), [-1, 0, 0], kbUp, 0.32, 0.22, 0);
  // The flexible ducts across the top, ribbed hoses from the back wall forward and down to the racks
  // (frame 41).
  for (const side of [-1, 1]) {
    const run = curve([[side * 0.85, roofAt(0.85, AFT + 0.1) - 0.12, AFT + 0.1], [side * 1.05, roofAt(1.05, 11.0) - 0.13, 11.0], [side * 1.45, roofAt(1.45, 11.7) - 0.14, 11.7], [side * 1.85, roofAt(1.85, 12.2) - 0.16, 12.2], [side * 2.05, RACK.high + 0.1, 12.45]], 3);
    pipe(b.strut, run, 0.088, 14);
    for (let i = 0; i < run.length - 1; i += 1) {
      const along = unit(sub(run[i + 1], run[i]));
      const rings = Math.ceil(Math.hypot(...sub(run[i + 1], run[i])) / 0.043);
      for (let k = 1; k < rings; k += 1) {
        const m = add(run[i], sub(run[i + 1], run[i]), k / rings);
        rod(k % 5 === 0 ? b.rail : b.pipe, add(m, along, -0.008), add(m, along, 0.008), 0.094, 14);
      }
    }
  }
  // A bundle of cable hung in a loop off the starboard struts (frame 40).
  pipe(b.cable, curve([skin(MID + 0.9, toShip([0, 0, 12.7])[2], INSET + 0.06), [-1.35, 10.25, 12.35], [-1.1, 10.15, 12.0], [-0.9, 10.35, 11.7], skin(MID + 0.55, toShip([0, 0, 11.6])[2], INSET + 0.06)]), 0.022, 8);

  // ---- The racks along the walls, and the side stations ----
  for (const side of [-1, 1]) {
    const [z0, z1] = RACK.z.map((z, i) => z + (side < 0 ? [0.09, 0.025][i] : 0));
    const [f0, f1] = RACK.front.map((x) => side * x);
    const b0 = side * (wall(z0, RACK.high, INSET) - 0.04);
    const b1 = side * (wall(z1, RACK.high, INSET) - 0.04);
    const inward = unit([-side * (z1 - z0), 0, side * (f1 - f0)]);
    // Read from the room: the left of the cell aft on the port wall, forward on the starboard.
    const [ua, ub] = side > 0 ? [0, 1] : [1, 0];
    quad(b.atlas, [[f0, FLOOR, z0], [f1, FLOOR, z1], [f1, RACK.low, z1], [f0, RACK.low, z0]], inward, [uvOf('rack', ua, 0), uvOf('rack', ub, 0), uvOf('rack', ub, 0.42), uvOf('rack', ua, 0.42)]);
    quad(b.atlas, [[f0, RACK.low, z0], [f1, RACK.low, z1], [b1, RACK.high, z1], [b0, RACK.high, z0]], unit(add(inward, Y, 0.5)), [uvOf('rack', ua, 0.45), uvOf('rack', ub, 0.45), uvOf('rack', ub, 1), uvOf('rack', ua, 1)]);
    quad(b.dark, [[f0, FLOOR, z0], [b0, FLOOR, z0], [b0, RACK.high, z0], [f0, RACK.low, z0]], [0, 0, -1]);
    quad(b.dark, [[f1, FLOOR, z1], [b1, FLOOR, z1], [b1, RACK.high, z1], [f1, RACK.low, z1]], Z);
    rod(b.strut, [f0, RACK.low, z0], [f1, RACK.low, z1], 0.007, 6);
    rod(b.strut, [b0, RACK.high, z0], [b1, RACK.high, z1], 0.014, 8);
    for (const [f, rear, z] of [[f0, b0, z0], [f1, b1, z1]]) {
      beam(b.strut, [f, FLOOR, z], [f, RACK.low, z], Z, 0.048, 0.045);
      beam(b.rail, [f, RACK.low, z], [rear, RACK.high, z], Z, 0.036, 0.031);
    }
    for (const k of [0.22, 0.5, 0.78]) {
      const a = [lerp(f0, b0, k), lerp(RACK.low, RACK.high, k), z0];
      const c = [lerp(f1, b1, k), a[1], z1];
      rod(b.strut, add(a, X, -side * 0.018), add(c, X, -side * 0.018), 0.012, 5);
    }
    if (side < 0) {
      for (const dz of [-0.06, 0.02, 0.11]) {
        const start = [f0 + 0.14, 9.66, z0 + 0.21 + dz];
        pipe(b.cable, curve([start, add(start, [0.02, -0.18, -0.12]), add(start, [0.01, -0.18, -0.23]), add(start, [-0.05, -0.02, -0.32])]), 0.007, 5);
      }
    }
    // The station: a desk against the wall, its sloping top facing in; a display panel on the wall
    // over it, leaning with the wall.
    const station = LAYOUT.stations.find((entry) => Math.sign(entry.at[0]) === side);
    const [sx, sz] = station.at;
    const [, hz] = station.half;
    const inner = sx - side * station.half[0];
    const outer = side * (wall(sz, DESK, INSET) - 0.04);
    const tilt = unit([-side * 0.35, 1, 0]);
    block(b.dark, [(inner + outer) / 2, (FLOOR + DESK - 0.06) / 2, sz], [X, Y, Z], [Math.abs(outer - inner) / 2, (DESK - 0.06 - FLOOR) / 2, hz]);
    const topC = [(inner + outer) / 2, DESK - 0.03, sz];
    block(b.dark, topC, [unit(cross(tilt, Z)).map((v) => v * side), tilt, Z], [Math.abs(outer - inner) / 2 + 0.02, 0.03, hz + 0.02]);
    face(b.atlas, side > 0 ? 'comms' : 'engine', add(topC, tilt, 0.032), [0, 0, side], unit(cross(Z, tilt)).map((v) => v * -side), 2 * hz - 0.08, Math.min(0.62, Math.abs(outer - inner) - 0.04));
    const y0 = DESK + 0.25;
    const y1 = DESK + 1.1;
    const w0 = wall(sz, y0, INSET) - 0.06;
    const w1 = wall(sz, y1, INSET) - 0.06;
    const wallUp = unit([side * (w1 - w0), y1 - y0, 0]);
    const wc = [side * (w0 + w1) / 2, (y0 + y1) / 2, sz];
    const wr = [0, 0, side];
    block(b.dark, add(wc, cross(wr, wallUp), -0.03), [wr, wallUp, cross(wr, wallUp)], [hz, Math.hypot(w1 - w0, y1 - y0) / 2, 0.03]);
    face(b.atlas, side > 0 ? 'upright' : 'engine', add(wc, cross(wr, wallUp), 0.004), wr, wallUp,
      2 * hz - 0.08, Math.hypot(w1 - w0, y1 - y0) - 0.06);
    // A desk lamp glowing amber on the port station (frame 40, left).
    if (side > 0) {
      const foot = [inner + side * 0.12, DESK, sz + 0.35];
      rod(b.frame, foot, add(foot, [-side * 0.05, 0.22, 0]), 0.008, 4);
      block(b.shade, add(foot, [-side * 0.08, 0.24, 0]), [X, Y, Z], [0.06, 0.035, 0.05]);
      block(b.tell, add(foot, [-side * 0.08, 0.205, 0]), [X, Y, Z], [0.045, 0.004, 0.035]);
    }
  }

  // ---- The toys ----
  const rex = tyrannosaur(zone, look.rex, DINO.rex, topY(rOf(DINO.rex)), look.teeth, 1.05);
  rex.base = rex.toy.position.y;
  const stego = stegosaurus(zone, look.stego, look.plates, DINO.stego, topY(rOf(DINO.stego)));
  const allo = tyrannosaur(zone, look.allo, DINO.allo, topY(rOf(DINO.allo)), look.teeth, 0.85);
  for (const { toy } of [rex, stego, allo]) toy.scale.setScalar(0.76);
  allo.toy.rotation.y = -0.45;
  allo.lean.rotation.x = -0.15;
  allo.jaw.rotation.x = 0.2;
  for (const [x, z, high] of DINO.palms) palm(b.trunk, b.frond, [x, z], topY(rOf([x, z])), high * 0.82, x * 7.3);
  const dinos = { rex, stego };
  setPose(dinos, POSES[0]);
  const toys = part(zone, 'serenity-dinos', (DINO.rex[0] + DINO.stego[0]) / 2, LAYOUT.dinos[1] + 0.08, (DINO.rex[1] + DINO.stego[1]) / 2);
  hitBox(toys, '', 0.28, 0.19, 0.31, 0, 0, 0);

  // ---- Into meshes, one for each material ----
  const lamps = { tell: basic('#E8A33A'), blinkA: basic('#FF5A36'), blinkB: basic('#38D65A'), caution: basic('#4A0E0A') };
  for (const [into, material, name] of [
    [b.wall, s.bridgeGrey, 'wall'], [b.deck, look.tread, 'deck'], [b.under, s.dark, 'under'], [b.dark, look.dark, 'dark'], [b.atlas, look.panel, 'atlas'],
    [b.bumper, look.bumper, 'bumper'], [b.strut, look.strut, 'strut'], [b.rail, look.rail, 'rail'], [b.rim, s.rim, 'rim'], [b.pipe, s.pipe, 'pipe'],
    [b.cable, s.cable, 'cable'], [b.mesh, s.mesh, 'mesh'], [b.rust, s.rust, 'rust'], [b.seat, look.leather, 'seat'], [b.fleece, look.fleece, 'fleece'],
    [b.frame, s.shade, 'frame'], [b.grip, look.grip, 'grip'], [b.strip, look.strip, 'strip'], [b.bulb, s.bulb, 'bulb'], [b.shade, s.shade, 'shade'],
    [b.trunk, look.trunk, 'trunk'], [b.frond, look.frond, 'frond'], [b.mug, look.mug, 'mug'],
    [b.tell, lamps.tell, 'tell'], [b.blinkA, lamps.blinkA, 'blinkA'], [b.blinkB, lamps.blinkB, 'blinkB'], [b.caution, lamps.caution, 'caution'],
  ]) mesh(zone, into, material, `serenity-bridge-${name}`);

  // ---- Light ----
  // The warm lamp under the overhead panel, and the warm low glow off the consoles; a little air so
  // the corners read.
  const overhead = new THREE.PointLight(WARM, 2.6, 7, 1.55);
  overhead.position.set(...LAMP);
  zone.add(overhead);
  const glow = new THREE.PointLight(LAMPS.console, 1.55, 3.8, 1.45);
  glow.position.set(-0.74, 9.89, 13.83);
  zone.add(glow);
  const fills = { bridge: fillLight(zone, 1.35, '#B6CCD9', '#4C514E') };

  return {
    yokes, throttles: levers, screen, navScreen, sweep, lamps, dinos, panel: look.panel, panes,
    lights: { overhead: { lamp: overhead, colour: new THREE.Color(WARM), power: overhead.intensity }, glow: { lamp: glow, colour: new THREE.Color(LAMPS.console), power: glow.intensity } },
    fills,
    pose: { shown: POSES[0], from: POSES[0], to: POSES[0], count: 0 },
    last: null, now: 0, burnAt: null, push: THROTTLE.rest, heldTill: -Infinity, pushing: false, homeAt: null, homeAway: false, homeCount: 0, tint: -1,
    hands: [0, 0], checks: false,
  };
}

///////////////
// The controls
///////////////

export const controls = [
  {
    id: 'bridge-pilot',
    part: 'serenity-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: take the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'bridge-copilot',
    part: 'serenity-copilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's seat: sit",
    seat: { eye: COPILOT.eye, look: COPILOT.look, stand: COPILOT.stand },
  },
  {
    id: 'bridge-burn',
    part: 'serenity-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: launch from the berth. In orbit, use Nav to return',
    tip: (own) => own?.inOrbit ? 'Throttle: use Nav to return to the hangar' : null,
    seconds: 0.5,
    // The push only gives the handles a start: the rest of the throw follows the ship (idle).
    move: (p, own) => {
      if (!own?.throttles) return;
      own.pushing = p < 1;
      own.heldTill = own.now + 4;
      own.push = THROTTLE.rest + (THROTTLE.give - THROTTLE.rest) * (1 - (1 - p) ** 2);
      own.throttles.rotation.x = own.push;
    },
  },
  {
    id: 'bridge-home',
    part: 'serenity-nav',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the course home',
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.navScreen || !state || state.count === own.homeCount) return;
      own.homeCount = state.count;
      own.homeAt = own.now;
      own.homeAway = false;
    },
  },
  {
    id: 'bridge-screen',
    part: 'serenity-console-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Console: every session',
    seconds: 0.3,
  },
  ...[[0, 'bridge-yoke', 'serenity-yoke', "Pilot's yoke"], [1, 'bridge-copilot-yoke', 'serenity-copilot-yoke', "Co-pilot's yoke"]].map(([i, id, name, words]) => ({
    id,
    part: name,
    kind: 'yoke',
    label: `${words}: take hold and bank her`,
    seconds: 1.6,
    // A hand on it draws it back and banks it, then lets it go.
    move: (p, own) => {
      if (!own?.hands) return;
      own.hands[i] = Math.sin(Math.PI * p);
    },
  })),
  {
    id: 'bridge-overhead',
    part: 'serenity-overhead',
    kind: 'switches',
    label: 'Overhead switches: run the checks',
    seconds: 0.4,
    tip: (own) => (own?.checks ? 'Overhead switches: stand the checks down' : 'Overhead switches: run the checks'),
    move: (p, own, state) => {
      if (!own?.hands || !state) return;
      own.checks = !!state.on;
    },
  },
  {
    id: 'bridge-dinos',
    part: 'serenity-dinos',
    kind: 'toy',
    label: 'Dinosaurs: stage the battle',
    seconds: 0.9,
    // Each click moves the toys on from wherever they stand to the next pose of the battle.
    move: (p, own, state) => {
      const pose = own?.pose;
      if (!pose || !state) return;
      if (state.count !== pose.count) {
        pose.count = state.count;
        pose.from = pose.shown;
        pose.to = dinoPose(state.count);
      }
      pose.shown = mixPose(pose.from, pose.to, smooth(p));
      setPose(own.dinos, pose.shown);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const BURN_TINT = new THREE.Color();

export function idle(t, own, drive = {}) {
  if (!own?.throttles) return;
  gate(own.fills, drive);
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  own.inOrbit = drive.outside === 'orbit' || drive.phase === 'orbit';
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const shake = clamp(drive.shake ?? 0);

  // The burn: when it began, and how far through it the ship is.
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : Math.min(1, (t - own.burnAt) / BURN);

  // The throttles: given a start by a hand, then forward as she lifts, to the stops through the
  // burn, and back as she coasts and lands.
  if (!own.pushing) {
    const want = phase === 'jump' ? THROTTLE.full : Math.max(THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * flight * 0.7, t < own.heldTill || phase === 'lift' ? THROTTLE.give : THROTTLE.rest);
    own.push += (want - own.push) * Math.min(1, dt * 2.5);
  }
  own.throttles.rotation.x = own.push;

  // The yokes: drawn back a little as she climbs, trembling with the ship.
  const lifting = phase === 'lift' || phase === 'land' ? 1 : 0;
  const tremble = (0.002 + 0.02 * shake + 0.01 * lifting + 0.004 * flight) * (Math.sin(t * 23) + 0.6 * Math.sin(t * 31.7));
  const bank = 0.06 * flight * Math.sin(t * 0.7);
  own.yokes.forEach((yoke, i) => yoke.rotation.set(-0.06 * flight * (phase === 'drop' || phase === 'orbit' ? 0.3 : 1) + 0.4 * tremble - 0.22 * own.hands[i], 0, bank + tremble + 0.4 * own.hands[i]));

  // The scope's sweep, the sessions screen painted again only when the sessions change, and the
  // nav screen showing HOME from the plot until she is home, or a while.
  own.sweep.rotation.z = -t * 2.1;
  repaint(own.screen, sessionKey(drive), drawSessions, { sessions: drive.sessions ?? [], empty: !!drive.empty });
  if (own.homeAt !== null) {
    if (phase !== 'docked' && phase !== 'orbit') own.homeAway = true;
    if (own.homeAway ? phase === 'docked' : t - own.homeAt > 6) own.homeAt = null;
  }
  const home = own.homeAt !== null;
  repaint(own.navScreen, `${home}|${phase === 'orbit'}`, drawNav, { home, phase });

  // Lamps: two banks blinking in turn, quicker in flight; the tell-tales amber at rest and green
  // once she is up; the master caution flashing while a session waits on the owner. With the checks
  // run from the overhead, both banks chase green.
  const beat = Math.floor(t * (flight > 0 || own.checks ? 3 : 1.1)) % 2;
  own.lamps.blinkA.color.set(own.checks ? (beat ? '#5BF08A' : '#123A1E') : beat ? '#FF5A36' : '#3A1410');
  own.lamps.blinkB.color.set(own.checks ? (beat ? '#123A1E' : '#5BF08A') : beat ? '#123A1E' : '#38D65A');
  const tint = Math.round(flight * 40) / 40;
  if (tint !== own.tint) {
    own.tint = tint;
    own.lamps.tell.color.set('#E8A33A').lerp(new THREE.Color('#5BF08A'), tint);
  }
  own.lamps.caution.color.set(blink(t, drive.cloister) ? '#FF2A1A' : '#4A0E0A');

  // Light: the burn washes the bridge, its lamps and its panels, with the drive's amber.
  const sky = phase === 'jump' ? shine(p) : { amount: 0, color: LAMPS.burn };
  BURN_TINT.set(sky.color);
  const { overhead, glow } = own.lights;
  overhead.lamp.color.copy(overhead.colour).lerp(BURN_TINT, sky.amount * 0.7);
  overhead.lamp.intensity = overhead.power * (1 + 0.8 * sky.amount);
  glow.lamp.color.copy(glow.colour).lerp(BURN_TINT, sky.amount * 0.5);
  glow.lamp.intensity = glow.power * (1 + 0.5 * flight + 1.0 * sky.amount);
  own.panel.emissiveIntensity = PANEL_GLOW + 0.4 * sky.amount;
}
