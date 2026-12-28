// Star Fox Zero's single-seat tub. Frame 25 sets the shell and lighting, frames 29–30
// supply the controls, and the ship's plan keeps the canopy and the boarding fittings aligned.
import { THREE, std, basic, glow, canvasTex, sign, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { PAL, BOLTS, FACE, hash, lit, surfaces, batch, loftShape, motion, fire, shoot, rollAt, leave, opened, canopyTurn, canopyRings, canopyFrame, smooth, CANOPY, LASERS } from './kit.js';
import { SILL, SEAT, HELM, FLIGHT_HELM, LANDING, GRAB, HANDLE, DECK, STAND, BUBBLE, HINGE, GUN, WALKER_RISE, atBerth } from './plan.js';
import * as hud from './hud.js';

export const AREAS = [SILL, SEAT];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const v3 = (a) => new THREE.Vector3(...a);
const there = (p) => Math.sin(Math.PI * clamp(p));
const SHELL = { r: 9, detail: 1 };
const CUTS = [HELM.eye[2] - 0.13, HELM.eye[2] + 0.17];
const LAMP = { at: [0, 3.205, -0.46], wide: 0.25, high: 0.048 };
const KEY = { color: '#FFC27A', power: 3.1, reach: 3.6, decay: 1.3, at: [0, 3.20, -0.31] };
const FILL = { color: '#C6DEFF', power: 0.88, reach: 2.2, decay: 1.3, at: [0, 2.96, 0.80] };
const AIR = { sky: '#B7C1D2', ground: '#65717D', power: 1.30 };

const TUB = { floor: 2.29, top: 2.64, wall: 0.645, aft: -0.56, fore: 1.45 };
const CHAIR = { pan: 2.42, z: 0.19, deep: 0.46, wide: 0.48, foot: [2.43, 0.018], lean: 0.17 };
const COAMING = [[1.36, 0.47, 2.891], [1.48, 0.40, 2.779], [1.75, 0.29, 2.628]];
const PANEL = { at: [0, 2.637, 1.32], pitch: 0.35 };
const CONTROL_DECK = 2.575;
const THROTTLE = { pivot: [0.49, CONTROL_DECK, 0.90], rest: -0.35, full: 0.45, give: 0.3 };
const STICK = { foot: [0, TUB.floor, 1.03], tall: 0.405 };
const NAV = { at: [-0.46, 2.592, 1.06], readout: [-0.51, 2.588, 1.14], size: [0.115, 0.057] };
const SELECT = [-0.54, 2.568, 0.38];
const BOMB = [-0.45, 2.568, 0.38];
const BOLT = { meet: [0, 2.98, 34], long: 6, thick: 0.20, core: 0.24, seen: 10 };
const SWIRL = { ahead: 1.0, inner: 0.6, outer: 1.4, turns: 1.5 };
const SHOVE = { far: 0.05, rise: 0.12, back: 0.6 };

const X = new THREE.Vector3(1, 0, 0);
const U = new THREE.Vector3(0, Math.cos(PANEL.pitch), Math.sin(PANEL.pitch));
const N = new THREE.Vector3(0, Math.sin(PANEL.pitch), -Math.cos(PANEL.pitch));
const ACROSS = U.clone().cross(N);

function onPanel(x, y, depth = 0) {
  return v3(PANEL.at).addScaledVector(X, x).addScaledVector(U, y).addScaledVector(N, depth);
}

const panelMatrix = (at) => new THREE.Matrix4().makeBasis(ACROSS, U, N).setPosition(at);

function eyeward(at) {
  const [dx, dy, dz] = FLIGHT_HELM.eye.map((v, i) => v - at[i]);
  return new THREE.Euler(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
}

const eyeMatrix = (at) => new THREE.Matrix4().makeRotationFromEuler(eyeward(at)).setPosition(...at);
const SCREENS = {
  comm: { x: 0, y: 0.134, size: [0.27, 0.09] },
  systems: { x: 0, y: 0.005, size: [0.17, 0.14] },
  radar: { x: 0.357, y: 0.06 },
  status: { x: -0.35, y: 0.058 },
};
export const LAYOUT = Object.fromEntries(Object.entries(SCREENS).map(([name, { x, y, size }]) => [
  name, { ...hud.LAYOUT[name], ...(size && { size }), at: onPanel(x, y, 0.044).toArray() },
]));

function group(parent, name) {
  const child = new THREE.Group();
  child.name = name;
  parent.add(child);
  return child;
}

let far = false;                                    // while building what is seen only from outside the hull

// A box laid in `kit`, which eases the edges of any over a centimetre thick; the thinner strips and
// treads that take the room's light are eased here. What is seen only from the hangar, through the
// hull's canopy, stays in as few faces as it takes (cockpit, at the end).
function box(kit, material, w, h, d, x, y, z, ry, rx, rz) {
  const thin = Math.min(w, h, d);
  const slip = !far && material.isMeshStandardMaterial && thin >= 0.005 && thin < 0.01;
  return kit.add(slip ? roundedBox(w, h, d, thin * 0.35) : new THREE.BoxGeometry(w, h, d), material, x, y, z, ry, rx, rz);
}

// The outline through `points`, each of its corners turned over the last `ease` metres of its sides.
function outline(points, ease) {
  const shape = new THREE.Shape();
  const toward = ([x, y], [u, v]) => {
    const k = Math.min(0.45, ease / Math.hypot(u - x, v - y));
    return [x + (u - x) * k, y + (v - y) * k];
  };
  points.forEach((point, i) => {
    const from = toward(point, points.at(i - 1));
    if (i) shape.lineTo(...from);
    else shape.moveTo(...from);
    shape.quadraticCurveTo(...point, ...toward(point, points[(i + 1) % points.length]));
  });
  shape.closePath();
  return shape;
}

// A clipped rectangle extruded through the plate, its corners turned and its front and back edges
// rolled over `bevel` metres or a fifth of its depth, whichever is more. The small ones, under
// 12 cm, are drawn in fewer faces.
function beveled(w, h, depth, corner, bevel = 0.007) {
  const roll = Math.min(Math.max(bevel, Math.min(0.012, depth * 0.2)), depth * 0.45, Math.min(w, h) * 0.3);
  const large = !far && Math.min(w, h) >= 0.12;
  const x = w / 2 - roll;
  const y = h / 2 - roll;
  const c = Math.min(corner, x * 0.9, y * 0.9);
  const points = [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]];
  const shape = large ? outline(points, c * 0.6) : new THREE.Shape(points.map((point) => new THREE.Vector2(...point)));
  return smoothed(new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * roll, curveSegments: 2, bevelEnabled: true, bevelThickness: roll, bevelSize: roll, bevelSegments: far ? 1 : roll > 0.015 ? 4 : 2,
  }).translate(0, 0, roll - depth / 2), 0.9);
}

// A flat plate cut to `points`, its edges rolled inside the outline and the depth it is given.
function cutPanel(points, depth, roll = 0.006) {
  if (far) return new THREE.ExtrudeGeometry(new THREE.Shape(points.map((point) => new THREE.Vector2(...point))), { depth, bevelEnabled: false });
  return smoothed(new THREE.ExtrudeGeometry(outline(points, 0.02), {
    depth: depth - 2 * roll, curveSegments: 2, bevelEnabled: true, bevelThickness: roll, bevelSize: roll, bevelOffset: -roll, bevelSegments: 2,
  }).translate(0, 0, roll), 0.9);
}

// A turned part standing on y, `top` and `foot` its radii: a knob, a cap or a bezel, with both of
// its rims rolled over `ease` metres.
function turned(top, foot, high, ease = 0.004, sides = 20) {
  const e = Math.min(ease, high * 0.45, top * 0.6);
  const y = high / 2;
  const arc = [0, 1, 2].map((k) => k * (Math.PI / 4));
  return smoothed(new THREE.LatheGeometry([
    [0, -y],
    ...arc.map((a) => [foot - e + e * Math.sin(a), -y + e - e * Math.cos(a)]),
    ...arc.map((a) => [top - e + e * Math.cos(a), y - e + e * Math.sin(a)]),
    [0, y],
  ].map((point) => new THREE.Vector2(...point)), sides), 0.9);
}

// How the photographed sets are laid on the pilot's fittings (kit.js has the shell's): a fighter kept
// in good order, so little grime and hardly a chip. Each surface keeps the colour it is given.
const KEPT = { ship: 'arwing', ahead: 0, dirt: '#1B1F26', scale: 1.4, grime: 0.1, chips: 0.002, relief: 0.12, spread: 0.12 };
const ENAMEL = { ...KEPT, set: 'plastic', setScale: 0.3, setStrength: [1, 3, 1.6], mirror: 0.3 };
const BRUSHED = { ...KEPT, set: 'metal', setScale: 0.2, setStrength: [1.1, 1.8, 1.5], mirror: 0.6 };
const MATTING = { ...KEPT, set: 'rubber', setScale: 0.6, setStrength: [0.8, 1.4, 0.8], chips: 0 };
const GRIP = { ...MATTING, setScale: 0.2 };
const CLOTH = { ...KEPT, set: 'canvas', setScale: 0.16, setStrength: [1.4, 1.8, 0.8], chips: 0 };
const WEBBING = { ...KEPT, set: 'canvas', setScale: 0.1, setStrength: [0.9, 2, 0.8], chips: 0 };
const fitted = (color, look, how) => wear(std(color, { flat: false, ...look }), how);

function materials() {
  return {
    ...surfaces(),
    graphite: fitted('#29313A', { rough: 0.72 }, ENAMEL),
    charcoal: fitted('#404954', { rough: 0.7 }, ENAMEL),
    plate: fitted('#505B67', { rough: 0.6, metal: 0.14 }, ENAMEL),
    gray: fitted('#697581', { rough: 0.5, metal: 0.35 }, BRUSHED),
    edge: fitted('#CFDFE9', { rough: 0.32, metal: 0.35 }, BRUSHED),
    matting: fitted('#29313A', { rough: 0.85 }, MATTING),
    rubber: fitted('#333D46', { rough: 0.92 }, GRIP),
    fabric: fitted('#3D4757', { rough: 0.97 }, CLOTH),
    webbing: fitted('#373F4D', { rough: 0.95 }, WEBBING),
    pink: fitted(PAL.pink, { rough: 0.38 }, ENAMEL),
    pinkCap: fitted('#FFB8D6', { rough: 0.34 }, ENAMEL),
    redSwitch: fitted('#C84630', { rough: 0.45 }, ENAMEL),
    hose: fitted('#162924', { rough: 0.8 }, GRIP),
    hoseRib: fitted('#739C89', { rough: 0.46 }, ENAMEL),
  };
}

// One rib of a hose, from below it over its crown: the radius as a share of the hose's, and y.
const RIB = [[0.93, -0.008], [1.16, -0.0035], [1.16, 0.0035], [0.93, 0.008]];

// Corrugated tubing with ferrules. The two knuckles beside the systems screen are short
// and deep enough to read as tubes from both the seat and the boarding lip.
function hose(kit, points, r, m, spacing = 0.039) {
  const path = new THREE.CatmullRomCurve3(points.map(v3));
  const rings = Math.ceil(path.getLength() / spacing);
  kit.add(new THREE.TubeGeometry(path, rings + 2, r, 14, false), m.hose);
  const from = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k <= rings; k += 1) {
    const p = k / rings;
    const ferrule = k === 0 || k === rings;
    const turn = new THREE.Quaternion().setFromUnitVectors(from, path.getTangentAt(p));
    const matrix = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(path.getPointAt(p));
    if (ferrule) kit.put(turned(r * 1.29, r * 1.29, 0.025, 0.005, 18), m.gray, matrix);
    else kit.put(new THREE.LatheGeometry(RIB.map(([wide, y]) => new THREE.Vector2(r * wide, y)), 14), m.hoseRib, matrix);
  }
}

// Turn `object` at `at` so that its +z faces `toward`.
function faceTo(object, at, toward) {
  object.position.set(...at);
  object.lookAt(...toward);
  return object;
}

// What a control is worked by: invisible boxes ([w, h, d, x, y, z]) round what is pointed at, kept
// apart from what is seen, so that idle can offer a control only where the owner is: the seat's
// controls in the seat, the climb in on the sill. The group stands at the first box, which is where
// a climb is counted as worked from.
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
function pick(parent, name, boxes) {
  const group = new THREE.Group();
  group.name = name;
  const [, , , ox, oy, oz] = boxes[0];
  group.position.set(ox, oy, oz);
  for (const [w, h, d, x, y, z] of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
    mesh.position.set(x - ox, y - oy, z - oz);
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

// The faces of a sheet of glass stretched through the canopy's rings from i0 to i1, on the facets
// in `js` (0 the left side to 3 the right side), without caps; with `strip`, only that share
// [from, to] of each facet's width.
function sheet(rings, i0, i1, js, strip = [0, 1]) {
  const v = [];
  const along = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  for (let i = i0; i < i1; i += 1) {
    for (const j of js) {
      const [p0, p1, q0, q1] = [rings[i].pts[j], rings[i].pts[j + 1], rings[i + 1].pts[j], rings[i + 1].pts[j + 1]];
      const [a0, a1, b0, b1] = [along(p0, p1, strip[0]), along(p0, p1, strip[1]), along(q0, q1, strip[0]), along(q0, q1, strip[1])];
      const [za, zb] = [rings[i].z, rings[i + 1].z];
      v.push(a0[0], a0[1], za, a1[0], a1[1], za, b0[0], b0[1], zb, a1[0], a1[1], za, b1[0], b1[1], zb, b0[0], b0[1], zb);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  shape.computeVertexNormals();
  return shape;
}

// The canopy's section at z (plan.js BUBBLE), each value in line between the rows either side:
// [z, sill half-width, sill y, height, top share].
function bubbleAt(z) {
  const next = BUBBLE.findIndex((row) => row[0] > z);
  const i = next < 0 ? BUBBLE.length - 1 : Math.max(1, next);
  const [a, b] = [BUBBLE[i - 1], BUBBLE[i]];
  const k = clamp((z - a[0]) / (b[0] - a[0]));
  return a.map((v, j) => v + (b[j] - v) * k);
}

const PHASE = { docked: 'DOCKED', lift: 'LAUNCH', jump: 'CRUISE', vortex: 'CRUISE', drop: 'APPROACH', land: 'LANDING', orbit: 'ORBIT' };
const SCREEN_GREEN = PAL.screenGreen;
// The barrel roll's swirl: arcs of blue-white light round a ring, brightest at its middle.
function drawSwirl(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy] = [w / 2, h / 2];
  const r0 = (SWIRL.inner / SWIRL.outer) * (w / 2);
  const r1 = w / 2;
  for (let k = 0; k < 26; k += 1) {
    const r = r0 + (r1 - r0) * (0.1 + 0.8 * hash(k + 11));
    const from = hash(k + 3) * TAU;
    const reach = 0.5 + 1.2 * hash(k + 5);
    const middle = 1 - Math.abs((r - r0) / (r1 - r0) - 0.45) * 1.6;
    pen.strokeStyle = `rgba(200, 232, 255, ${clamp(0.25 + 0.6 * middle).toFixed(2)})`;
    pen.lineWidth = 2 + 7 * hash(k + 9);
    pen.beginPath();
    pen.arc(cx, cy, r, from, from + reach);
    pen.stroke();
  }
}

function screw(pen, x, y, r) {
  pen.fillStyle = '#171E26';
  pen.beginPath();
  pen.arc(x, y, r * 1.25, 0, TAU);
  pen.fill();
  pen.fillStyle = '#81909F';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A333E';
  pen.lineWidth = Math.max(1, r * 0.43);
  pen.beginPath();
  pen.moveTo(x - r * 0.55, y + r * 0.42);
  pen.lineTo(x + r * 0.55, y - r * 0.42);
  pen.stroke();
}

function corners(pen, w, h) {
  const r = Math.min(w, h) * 0.027;
  for (const x of [r * 2.5, w - r * 2.5]) {
    for (const y of [r * 2.5, h - r * 2.5]) screw(pen, x, y, r);
  }
}

function title(pen, label, x, y, width, size, color, align = 'left') {
  const track = Math.max(0.5, size * 0.07);
  const font = fitFont(pen, label, width, size, FACE, 700, track);
  text(pen, label, x, y, { font, color, align, track: `${track}px` });
}

function dial(pen, w, h, color, value) {
  const [x, y, r] = [w / 2, h / 2, Math.min(w, h) / 2];
  const face = pen.createRadialGradient(x - r * 0.31, y - r * 0.31, 0, x, y, r);
  face.addColorStop(0, '#374851');
  face.addColorStop(0.70, '#18272C');
  face.addColorStop(1, '#0A141C');
  pen.fillStyle = face;
  pen.beginPath();
  pen.arc(x, y, r * 0.99, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#677683';
  pen.lineWidth = r * 0.044;
  pen.beginPath();
  pen.arc(x, y, r * 0.89, 0, TAU);
  pen.stroke();
  for (let i = 0; i <= 30; i += 1) {
    const angle = Math.PI * (0.72 + 1.56 * i / 30);
    const start = r * (i % 5 === 0 ? 0.64 : 0.75);
    pen.strokeStyle = color;
    pen.beginPath();
    pen.moveTo(x + Math.cos(angle) * start, y + Math.sin(angle) * start);
    pen.lineTo(x + Math.cos(angle) * r * 0.83, y + Math.sin(angle) * r * 0.83);
    pen.stroke();
  }
  const angle = Math.PI * (0.72 + 1.56 * value);
  pen.strokeStyle = '#E2EBF0';
  pen.lineWidth = r * 0.064;
  pen.beginPath();
  pen.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  pen.lineTo(x + Math.cos(angle) * r * 0.71, y + Math.sin(angle) * r * 0.71);
  pen.stroke();
  screw(pen, x, y, r * 0.09);
}

function scope(pen, w, h, cyan) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, cyan ? '#10202B' : '#0D291D');
  sky.addColorStop(1, cyan ? '#12475C' : '#205E30');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(w * 0.07, h * 0.13, w * 0.86, h * 0.74);
  pen.clip();
  pen.strokeStyle = cyan ? '#3DA8BF' : '#64D878';
  pen.lineWidth = w * 0.009;
  if (cyan) {
    for (const [x, r] of [[0.49, 0.32], [0.49, 0.60], [0.74, 0.61]]) {
      pen.beginPath();
      pen.arc(w * x, h * 0.91, w * r, Math.PI, TAU);
      pen.stroke();
    }
    pen.strokeStyle = '#94F5FF';
    pen.beginPath();
    pen.moveTo(w * 0.10, h * 0.77);
    pen.quadraticCurveTo(w * 0.51, h * 0.29, w * 0.94, h * 0.39);
    pen.stroke();
  } else {
    for (let row = 0; row < 7; row += 1) {
      pen.beginPath();
      for (let i = 0; i <= 30; i += 1) {
        const t = i / 30;
        const px = w * (0.51 + (t - 0.5) * (0.48 + row * 0.095));
        const py = h * (0.43 + row * 0.060 - Math.exp(-((t - 0.52) ** 2) * (13 + row)) * (0.15 + 0.02 * row));
        i ? pen.lineTo(px, py) : pen.moveTo(px, py);
      }
      pen.stroke();
    }
    pen.strokeStyle = '#B0FFAC';
    for (let i = -3; i <= 3; i += 1) {
      pen.beginPath();
      pen.moveTo(w * (0.51 + i * 0.065), h * (0.30 + Math.abs(i) * 0.035));
      pen.lineTo(w * (0.51 + i * 0.16), h * 0.80);
      pen.stroke();
    }
  }
  pen.restore();
  title(pen, cyan ? 'VECTOR' : 'TERRAIN', w * 0.075, h * 0.115, w * 0.6, h * 0.085, cyan ? '#B0F3FF' : '#B9FEC1');
  pen.fillStyle = cyan ? '#6AC9DB' : '#6DDB81';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.08 + i * 0.055), h * 0.90, w * 0.036, h * 0.025);
}

function hazard(pen, w, h) {
  pen.fillStyle = '#BF9C42';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#263039';
  const band = h * 0.55;
  for (let x = -h; x < w + h; x += band * 2) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x + band, 0);
    pen.lineTo(x + band - h, h);
    pen.lineTo(x - h, h);
    pen.closePath();
    pen.fill();
  }
  corners(pen, w, h);
}

function readout(pen, w, h, { words = 'DOCKED', homing = false } = {}) {
  const color = homing ? '#FFC777' : '#A9F2AD';
  pen.fillStyle = homing ? '#3C2B13' : '#152E24';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = color;
  pen.strokeRect(3, 3, w - 6, h - 6);
  title(pen, 'NAV', w * 0.10, h * 0.34, w * 0.8, h * 0.23, color);
  title(pen, words, w * 0.90, h * 0.78, w * 0.8, h * 0.35, color, 'right');
}

function placard(pen, w, h, label, code) {
  const face = pen.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#44515D');
  face.addColorStop(0.14, '#303B46');
  face.addColorStop(1, '#222C36');
  pen.fillStyle = face;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6C7D8B';
  pen.strokeRect(2, 2, w - 4, h - 4);
  title(pen, label, w * 0.13, h * 0.47, w * 0.74, h * 0.27, '#CAD5DF');
  title(pen, code, w * 0.13, h * 0.79, w * 0.74, h * 0.20, '#91A7B6');
  corners(pen, w, h);
}

function onBack(x, along, out = 0) {
  const [y, z] = CHAIR.foot;
  const c = Math.cos(CHAIR.lean);
  const s = Math.sin(CHAIR.lean);
  return [x, y + c * along + s * out, z - s * along + c * out];
}

function seat(kit, m, detail) {
  const lean = -CHAIR.lean;
  box(kit, m.graphite, 0.37, 0.076, 0.43, 0, TUB.floor + 0.038, CHAIR.z);
  kit.add(beveled(CHAIR.wide + 0.045, CHAIR.deep + 0.06, 0.072, 0.034).rotateX(-Math.PI / 2), m.plate, 0, CHAIR.pan - 0.059, CHAIR.z);
  kit.add(beveled(CHAIR.wide, CHAIR.deep, 0.080, 0.032, 0.026).rotateX(-Math.PI / 2), m.fabric, 0, CHAIR.pan - 0.04, CHAIR.z);
  kit.add(beveled(0.54, 0.54, 0.065, 0.047), m.plate, ...onBack(0, 0.26, -0.038), 0, lean);
  kit.add(beveled(0.335, 0.193, 0.083, 0.022, 0.024), m.fabric, ...onBack(0, 0.60, 0.038), 0, lean);
  if (detail) {
    for (const [middle, high] of [[0.077, 0.145], [0.233, 0.154], [0.406, 0.177]]) {
      kit.add(beveled(0.369, high, 0.083, 0.014, 0.022), m.fabric, ...onBack(0, middle, 0.027), 0, lean);
      box(kit, m.webbing, 0.32, 0.003, 0.002, ...onBack(0, middle - high * 0.39, 0.069), 0, lean);
    }
    kit.add(beveled(0.373, 0.215, 0.065, 0.033), m.gray, ...onBack(0, 0.60, -0.01), 0, lean);
    box(kit, m.edge, 0.266, 0.008, 0.023, ...onBack(0, 0.704, 0.01), 0, lean);
  } else {
    box(kit, m.fabric, 0.38, 0.49, 0.086, ...onBack(0, 0.25, 0.038), 0, lean);
  }
  for (const side of [-1, 1]) {
    kit.bar(onBack(side * 0.235, 0.056, 0.046), onBack(side * 0.241, 0.355, 0.046), 0.059, 0.096, m.gray, 0.024);
    kit.bar(onBack(side * 0.241, 0.355, 0.046), onBack(side * 0.188, 0.525, 0.001), 0.059, 0.094, m.gray, 0.024);
    kit.bar([side * 0.245, 2.42, 0.345], [side * 0.24, 2.516, 0.09], 0.045, 0.062, m.plate, 0.016);
    if (!detail) continue;
    kit.add(beveled(0.057, 0.343, 0.073, 0.015, 0.016), m.fabric, ...onBack(side * 0.192, 0.21, 0.054), 0, lean);
    kit.bar(onBack(side * 0.244, 0.064, 0.095), onBack(side * 0.244, 0.354, 0.095), 0.011, 0.008, m.edge);
    kit.bar(onBack(side * 0.244, 0.354, 0.095), onBack(side * 0.191, 0.516, 0.044), 0.011, 0.008, m.edge);
    kit.bar(onBack(side * 0.095, 0.49, 0.084), onBack(side * 0.067, 0.08, 0.083), 0.031, 0.008, m.webbing);
    kit.bar(onBack(side * 0.067, 0.08, 0.083), [side * 0.028, CHAIR.pan + 0.008, CHAIR.z + 0.075], 0.029, 0.008, m.webbing);
    box(kit, m.edge, 0.029, 0.035, 0.006, ...onBack(side * 0.084, 0.31, 0.092), 0, lean);
  }
  if (detail) box(kit, m.edge, 0.062, 0.012, 0.045, 0, CHAIR.pan + 0.008, CHAIR.z + 0.08);
}

const REAR = [[-0.64, 2.36], [0.64, 2.36], [0.64, 2.67], [0.532, 2.93], [0.377, 3.296],
  [-0.377, 3.296], [-0.532, 2.93], [-0.64, 2.67]];

function rearWall(kit, m, detail) {
  kit.add(cutPanel(REAR, 0.035), m.graphite, 0, 0, TUB.aft);
  kit.add(beveled(0.70, 0.135, 0.024, 0.026, 0.004), m.charcoal, 0, 3.205, TUB.aft + 0.05);
  for (const side of [-1, 1]) {
    kit.bar([side * 0.646, 2.63, TUB.aft + 0.04], [side * 0.361, 3.274, TUB.aft + 0.04], 0.065, 0.045, m.edge);
    for (const [y, width] of [[3.236, 0.19], [3.137, 0.233], [3.039, 0.28]]) {
      box(kit, m.plate, width, 0.023, 0.054, side * (0.166 + width / 2), y, TUB.aft + 0.055);
      if (detail) box(kit, m.gray, width - 0.009, 0.006, 0.006, side * (0.166 + width / 2), y + 0.011, TUB.aft + 0.084);
    }
    box(kit, m.gray, 0.11, 0.052, 0.065, side * 0.53, 2.885, TUB.aft + 0.059);
    if (!detail) continue;
    kit.add(beveled(0.17, 0.39, 0.033, 0.028, 0.005), m.charcoal, side * 0.354, 2.805, TUB.aft + 0.065, 0, 0, side * 0.15);
    box(kit, m.edge, 0.016, 0.085, 0.008, side * 0.361, 2.928, TUB.aft + 0.087, 0, 0, side * 0.15);
    box(kit, m.gray, 0.066, 0.012, 0.007, side * 0.396, 2.73, TUB.aft + 0.087);
  }
  kit.bar([-0.367, 3.279, TUB.aft + 0.04], [0.367, 3.279, TUB.aft + 0.04], 0.036, 0.04, m.edge, 0.014);
}

function tub(parent, m) {
  const kit = batch();
  const len = TUB.fore - TUB.aft;
  const mid = (TUB.fore + TUB.aft) / 2;
  const high = TUB.top - TUB.floor;
  box(kit, m.matting, 2 * TUB.wall, 0.027, len, 0, TUB.floor - 0.0135, mid);
  box(kit, m.matting, 0.34, 0.02, 0.50, 0, LANDING.seat[1] - WALKER_RISE - 0.01, LANDING.seat[2]);
  box(kit, m.charcoal, 2 * TUB.wall, high, 0.03, 0, TUB.floor + high / 2, TUB.fore);
  for (const side of [-1, 1]) {
    box(kit, m.charcoal, 0.025, high, len, side * TUB.wall, TUB.floor + high / 2, mid);
    box(kit, m.plate, 0.091, 0.046, len - 0.06, side * 0.626, TUB.top - 0.023, mid);
    box(kit, m.gray, 0.015, 0.01, len - 0.08, side * 0.586, TUB.top + 0.003, mid);
    box(kit, m.rubber, 0.070, 0.012, 0.97, side * 0.155, TUB.floor + 0.006, 0.819);
    for (let i = 0; i < 9; i += 1) {
      box(kit, m.gray, 0.061, 0.006, 0.019, side * 0.155, TUB.floor + 0.013, 0.512 + i * 0.085);
    }
    // The broad chamfered shoulder turns inward where it meets the rear wall.
    kit.bar([side * 0.677, 2.65, 0.80], [side * 0.646, 2.72, -0.26], 0.081, 0.068, m.plate, 0.024);
    kit.bar([side * 0.646, 2.72, -0.26], [side * 0.54, 2.923, -0.523], 0.079, 0.065, m.edge, 0.025);
    kit.bar([side * 0.649, 2.685, 0.79], [side * 0.613, 2.748, -0.26], 0.018, 0.013, m.edge);
  }
  rearWall(kit, m, true);
  seat(kit, m, true);
  kit.done(parent, false);
}

function wallInstruments(parent, m) {
  const kit = batch();
  for (const side of [-1, 1]) {
    const outer = group(parent, side > 0 ? 'arwing-port-instruments' : 'arwing-starboard-instruments');
    outer.position.set(side * 0.55, 2.754, 0.42);
    const inward = v3([-side, 0.19, 0.08]).normalize();
    outer.lookAt(outer.position.clone().add(inward));
    const z = (fore) => side * fore;
    const add = (shape, material, fore, y, d) => {
      outer.updateMatrix();
      kit.put(shape.translate(z(fore), y, d), material, outer.matrix);
    };
    add(beveled(0.666, 0.454, 0.092, 0.065, 0.009), m.graphite, 0, 0, -0.018);
    add(beveled(0.591, 0.399, 0.035, 0.044), m.plate, 0, 0, 0.030);
    add(beveled(0.510, 0.319, 0.018, 0.026, 0.004), m.charcoal, 0.009, 0.018, 0.052);
    for (const [y, cyan] of [[0.107, false], [-0.052, true]]) {
      const fore = 0.07;
      const d = 0.077;
      add(beveled(0.147, 0.147, 0.035, 0.010, 0.005), m.edge, fore, y, d);
      add(beveled(0.129, 0.129, 0.012, 0.008, 0.003), m.graphite, fore, y, d + 0.02);
      sign(outer, 0.115, 0.115, (pen, w, h) => scope(pen, w, h, cyan), {
        x: z(fore), y, z: d + 0.0268, ppm: 1150, fog: false,
      });
    }
    for (const [fore, y, value] of [[-0.068, 0.117, 0.61], [0.19, -0.042, 0.46]]) {
      const r = 0.043;
      add(turned(r, r + 0.004, 0.027, 0.003).rotateX(Math.PI / 2), m.gray, fore, y, 0.072);
      sign(outer, 0.079, 0.079, (pen, w, h) => dial(pen, w, h, '#AEBCC8', value), {
        x: z(fore), y, z: 0.086, ppm: 1550, fog: false, transparent: true,
      });
    }
    const keys = [PAL.amber, '#725131', PAL.red, PAL.amberLamp, PAL.screenCyan, '#506275'];
    for (const [i, color] of keys.entries()) {
      const fore = -0.047 - (i % 2) * 0.033;
      const y = 0.035 - Math.floor(i / 2) * 0.034;
      add(beveled(0.030, 0.029, 0.014, 0.004, 0.002), m.graphite, fore, y, 0.073);
      add(roundedBox(0.020, 0.019, 0.008, 0.003), lit(color), fore, y, 0.083);
    }
    add(turned(0.024, 0.026, 0.018).rotateX(Math.PI / 2), m.edge, -0.055, -0.084, 0.077);
    add(new THREE.BoxGeometry(0.026, 0.004, 0.004), m.graphite, -0.055, -0.084, 0.088);
    add(beveled(0.116, 0.056, 0.019, 0.009, 0.004), m.gray, 0.207, -0.160, 0.056);
    sign(outer, 0.101, 0.045, hazard, { x: z(0.207), y: -0.160, z: 0.067, ppm: 950, fog: false });
    sign(outer, 0.123, 0.064, (pen, w, h) => placard(pen, w, h, 'AVIONICS', side > 0 ? 'PORT  01' : 'STBD  02'), {
      x: z(-0.182), y: 0.123, z: 0.063, ppm: 1150, fog: false,
    });
    const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.30), new THREE.MeshBasicMaterial({
      map: canvasTex(392, 240, (pen, w, h) => corners(pen, w, h)),
      transparent: true, depthWrite: false, toneMapped: false, fog: false,
    }));
    stamp.position.set(z(0.009), 0.018, 0.062);
    outer.add(stamp);
  }
  kit.done(parent, false);
}

function coaming() {
  const side = (w, y) => [[w, y - 0.050], [w, y - 0.018], [w * 0.988, y - 0.009], [w * 0.957, y - 0.003], [w * 0.91, y]];
  const rings = COAMING.map(([z, w, y]) => ({
    z,
    pts: [...side(w, y), ...side(-w, y).reverse()],
  }));
  return smoothed(loftShape(rings), 0.9);
}

function fascia(parent, m) {
  const kit = batch();
  kit.add(coaming(), m.graphite);
  kit.bar([-0.42, 2.883, 1.359], [0.42, 2.883, 1.359], 0.012, 0.018, m.gray);
  kit.bar([0, 2.870, 1.195], [0, 2.864, 1.36], 0.135, 0.021, m.graphite);
  for (const side of [-1, 1]) {
    kit.bar([side * 0.417, 2.898, 1.36], [side * 0.281, 2.631, 1.695], 0.008, 0.005, m.gray);
    kit.bar([side * 0.453, 2.859, 1.36], [side * 0.58, 2.64, 0.91], 0.057, 0.039, m.plate);
  }
  const panel = cutPanel([[-0.55, -0.18], [0.55, -0.18], [0.48, 0.15], [0.39, 0.21], [-0.39, 0.21], [-0.48, 0.15]], 0.035);
  kit.put(panel.translate(0, 0, -0.035), m.charcoal, panelMatrix(onPanel(0, 0)));
  kit.put(beveled(0.43, 0.223, 0.030, 0.036, 0.006), m.plate, panelMatrix(onPanel(0, 0.077, 0.012)));
  kit.put(beveled(0.48, 0.10, 0.032, 0.018), m.graphite, panelMatrix(onPanel(0, -0.123, 0.018)));
  for (const [name, screen] of Object.entries(LAYOUT)) {
    const [w, h] = screen.size;
    const mount = eyeMatrix(screen.at);
    const base = name === 'radar'
      ? turned(w / 2 + 0.017, w / 2 + 0.024, 0.039, 0.005, 40).rotateX(Math.PI / 2)
      : beveled(w + 0.033, h + 0.031, 0.039, 0.009, 0.004);
    kit.put(base.translate(0, 0, -0.024), name === 'radar' ? m.edge : m.graphite, mount);
    const gap = 0.007;
    if (name !== 'radar') {
      for (const side of [-1, 1]) {
        kit.put(roundedBox(w + 0.014, gap, 0.008, 0.0022).translate(0, side * (h + gap) / 2, 0), m.edge, mount);
        kit.put(roundedBox(gap, h, 0.008, 0.0022).translate(side * (w + gap) / 2, 0, 0), m.edge, mount);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 0.195;
    for (const [y, value] of [[0.145, 0.74], [0.079, 0.46]]) {
      const at = onPanel(x, y, 0.060).toArray();
      const size = 0.054;
      const mount = eyeMatrix(at);
      kit.put(turned(0.030, 0.034, 0.022, 0.003).rotateX(Math.PI / 2).translate(0, 0, -0.015), m.gray, mount);
      kit.put(new THREE.TorusGeometry(0.027, 0.0018, 6, 28).translate(0, 0, 0.001), m.edge, mount);
      const face = sign(parent, size, size, (pen, w, h) => dial(pen, w, h, '#81F6A1', value), {
        ppm: 1500, fog: false, transparent: true,
      });
      face.position.set(...at);
      face.rotation.copy(eyeward(at));
    }
    const at = onPanel(side * 0.337, -0.078, 0.049).toArray();
    const chartW = 0.115;
    const chartH = 0.065;
    kit.put(beveled(chartW + 0.024, chartH + 0.027, 0.036, 0.012).translate(0, 0, -0.020), m.gray, eyeMatrix(at));
    const chart = sign(parent, chartW, chartH, (pen, w, h) => {
      pen.fillStyle = '#2E211A';
      pen.fillRect(0, 0, w, h);
      title(pen, side > 0 ? 'FLOW' : 'TRIM', w * 0.09, h * 0.28, w * 0.74, h * 0.21, '#FFD289');
      pen.fillStyle = '#FFD289';
      for (let i = 0; i < 5; i += 1) pen.fillRect(w * (0.10 + i * 0.16), h * (0.71 - 0.08 * i), w * 0.09, h * (0.12 + i * 0.08));
    }, { ppm: 1200, fog: false });
    chart.position.set(...at);
    chart.rotation.copy(eyeward(at));
    hose(kit, [[side * 0.094, 2.636, 1.308], [side * 0.169, 2.617, 1.268],
      [side * 0.212, 2.534, 1.266], [side * 0.242, 2.491, 1.325]], 0.030, m, 0.026);
  }
  kit.done(parent, false);
}

function sideGrip(kit, m, side) {
  box(kit, m.plate, 0.030, 0.099, 0.033, 0, 0.054, 0);
  kit.add(turned(0.021, 0.021, 0.128, 0.003).rotateZ(Math.PI / 2), m.edge, -side * 0.036, 0.112, 0);
  kit.add(turned(0.024, 0.024, 0.076, 0.005).rotateZ(Math.PI / 2), m.rubber, -side * 0.036, 0.112, 0);
  for (const [x, tip] of [[-side * 0.104, true], [side * 0.032, false]]) {
    kit.add(turned(0.021, 0.025, 0.018, 0.007).rotateZ((tip ? side : -side) * Math.PI / 2), m.pink, x, 0.112, 0);
  }
}

function flightControls(parent, m) {
  const kit = batch();
  const [pivotX, , pivotZ] = THROTTLE.pivot;
  for (const side of [-1, 1]) {
    kit.add(beveled(0.174, 0.95, 0.175, 0.045, 0.014).rotateX(-Math.PI / 2), m.plate, side * 0.498, 2.485, 0.693);
    kit.add(beveled(0.089, 0.258, 0.018, 0.014, 0.004).rotateX(-Math.PI / 2), m.gray, side * pivotX, CONTROL_DECK, pivotZ);
    kit.add(beveled(0.034, 0.218, 0.013, 0.01, 0.003).rotateX(-Math.PI / 2), m.graphite, side * pivotX, CONTROL_DECK + 0.008, pivotZ);
    hose(kit, [[side * 0.373, 2.408, 0.29], [side * 0.378, 2.433, 0.53], [side * 0.391, 2.425, 0.83],
      [side * 0.467, 2.475, 1.049], [side * 0.526, 2.584, 1.086]], 0.030, m);
    const x = side * 0.157;
    kit.bar([x, 2.57, 1.37], [x, 2.36, 1.26], 0.025, 0.025, m.gray);
    kit.add(beveled(0.095, 0.157, 0.028, 0.012, 0.004), m.plate, x, 2.403, 1.228, 0, 0.45);
    for (let k = 0; k < 5; k += 1) {
      box(kit, m.edge, 0.077, 0.008, 0.008, x, 2.352 + k * 0.023, 1.183 + k * 0.011, 0, 0.45);
    }
  }
  kit.add(turned(0.019, 0.019, 0.49, 0.004, 20).rotateZ(Math.PI / 2), m.gray, 0, 2.343, 1.13);
  kit.add(beveled(0.169, 0.155, 0.061, 0.015, 0.006).rotateX(-Math.PI / 2), m.plate, -0.491, 2.547, 1.10);
  kit.add(beveled(0.071, 0.078, 0.020, 0.01, 0.004).rotateX(-Math.PI / 2), m.graphite, ...NAV.at);
  kit.add(beveled(0.13, 0.070, 0.016, 0.008, 0.004).rotateX(-Math.PI / 2), m.gray, NAV.readout[0], NAV.readout[1] - 0.007, NAV.readout[2]);
  kit.add(beveled(0.193, 0.162, 0.027, 0.02, 0.006).rotateX(-Math.PI / 2), m.plate, 0, STICK.foot[1] + 0.015, STICK.foot[2]);
  kit.done(parent, false);

  const weaponFittings = group(parent, 'arwing-weapon-fittings');
  const fallback = batch();
  fallback.add(turned(0.021, 0.027, 0.027), m.edge, ...SELECT);
  box(fallback, m.graphite, 0.005, 0.004, 0.026, SELECT[0], SELECT[1] + 0.015, SELECT[2]);
  box(fallback, m.graphite, 0.051, 0.014, 0.056, ...BOMB);
  box(fallback, m.redSwitch, 0.041, 0.028, 0.041, BOMB[0], BOMB[1] + 0.019, BOMB[2] - 0.008, 0, -0.3);
  fallback.done(weaponFittings, false);

  const stick = group(parent, 'arwing-stick');
  stick.position.set(...STICK.foot);
  const boot = batch();
  const folds = 7;
  for (let k = 0; k < folds; k += 1) {
    const r = 0.076 - 0.0057 * k;
    boot.add(new THREE.CylinderGeometry(r * 0.74, r, 0.023, 28, 1, true), m.rubber, 0, 0.028 + k * 0.027, 0);
    boot.add(new THREE.CylinderGeometry(r, r * 0.80, 0.006, 28, 1, true), m.plate, 0, 0.015 + k * 0.027, 0);
  }
  boot.add(new THREE.CylinderGeometry(0.015, 0.019, 0.182, 20), m.edge, 0, 0.242, 0);
  boot.add(beveled(0.067, 0.157, 0.069, 0.019, 0.009), m.graphite, 0, STICK.tall - 0.076, -0.017, 0, -0.12);
  for (let k = 0; k < 4; k += 1) box(boot, m.gray, 0.045, 0.005, 0.005, 0, STICK.tall - 0.129 + k * 0.016, -0.054 - k * 0.002);
  boot.add(turned(0.032, 0.030, 0.021, 0.006, 28), m.pink, 0, STICK.tall + 0.002, -0.025, 0, -0.17);
  boot.add(turned(0.021, 0.023, 0.004, 0.0018, 28), m.pinkCap, 0, STICK.tall + 0.014, -0.027, 0, -0.17);
  boot.done(stick, false);
  const trigger = new THREE.Mesh(beveled(0.032, 0.029, 0.018, 0.005, 0.003), m.redSwitch);
  trigger.position.set(0, STICK.tall - 0.091, 0.030);
  trigger.userData.rest = trigger.position.z;
  stick.add(trigger);
  const triggerTab = new THREE.Mesh(roundedBox(0.016, 0.020, 0.013, 0.004, 2), m.redSwitch);
  triggerTab.position.set(0, 0.005, -0.089);
  trigger.add(triggerTab);

  const lever = group(parent, 'arwing-throttle-lever');
  lever.position.set(...THROTTLE.pivot);
  lever.rotation.x = THROTTLE.rest;
  const left = batch();
  sideGrip(left, m, 1);
  left.done(lever, false);
  const button = new THREE.Mesh(turned(0.012, 0.013, 0.010, 0.003), basic(PAL.blue, { fog: false }));
  button.position.set(-0.026, 0.138, -0.003);
  button.userData.rest = button.position.y;
  lever.add(button);
  const right = group(parent, 'arwing-right-grip');
  right.position.set(-THROTTLE.pivot[0], THROTTLE.pivot[1], THROTTLE.pivot[2]);
  right.rotation.x = THROTTLE.rest;
  const opposite = batch();
  sideGrip(opposite, m, -1);
  opposite.done(right, false);

  const toggle = group(parent, 'arwing-nav-toggle');
  toggle.position.set(...NAV.at);
  toggle.rotation.x = -0.5;
  const leverKit = batch();
  leverKit.add(new THREE.CylinderGeometry(0.007, 0.009, 0.048, 16), m.edge, 0, 0.026, 0);
  leverKit.add(beveled(0.018, 0.016, 0.018, 0.003, 0.003), m.hazard, 0, 0.055, 0);
  leverKit.done(toggle, false);
  const navLamp = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.009, 0.019), basic('#2A3A2E', { fog: false }));
  navLamp.position.set(NAV.at[0] - 0.053, NAV.at[1] + 0.012, NAV.at[2]);
  parent.add(navLamp);
  const [w, h] = NAV.size;
  const texture = canvasTex(Math.round(w * 1350), Math.round(h * 1350), readout);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, fog: false, toneMapped: false }));
  screen.name = 'arwing-nav-readout';
  screen.position.set(...NAV.readout);
  screen.rotation.set(-Math.PI / 2, 0, Math.PI);
  parent.add(screen);
  const navShown = { screen, texture, shown: null, at: -Infinity, every: 0, paints: 0 };

  return { stick, trigger, lever, button, toggle, navLamp, navShown, weaponFittings };
}

function accessLip(parent, m) {
  const kit = batch();
  const [x, , z] = GRAB;
  const foot = 2.56;
  const high = GRAB[1] - 0.028;
  for (const dz of [-0.09, 0.09]) {
    kit.add(beveled(0.067, 0.072, 0.026, 0.009, 0.004).rotateX(-Math.PI / 2), m.plate, x, foot, z + dz);
    kit.bar([x, foot, z + dz], [x - 0.024, high, z + dz * 0.85], 0.024, 0.025, m.edge);
  }
  kit.bar([x - 0.024, high, z - 0.077], [x - 0.024, high, z + 0.077], 0.027, 0.027, m.hazard, 0.018);

  const zMid = (STAND.z0 + STAND.z1) / 2;
  const deep = STAND.z1 - STAND.z0;
  const deck = DECK - WALKER_RISE;
  kit.add(beveled(STAND.inner - STAND.lip, deep - 0.07, 0.078, 0.026, 0.008).rotateX(-Math.PI / 2), m.rubber, (STAND.lip + STAND.inner) / 2, deck - 0.04, zMid);
  box(kit, m.plate, STAND.gate - STAND.inner, 0.06, deep, (STAND.inner + STAND.gate) / 2, deck - 0.03, zMid);
  for (let i = 0; i < 6; i += 1) {
    box(kit, m.gray, 0.025, 0.006, deep - 0.10, STAND.inner + (i + 0.5) * (STAND.gate - STAND.inner) / 6, deck + 0.003, zMid);
  }
  kit.done(parent, false);
  sign(parent, 0.045, deep - 0.12, hazard, { x: STAND.lip + 0.037, y: deck + 0.004, z: zMid, rx: -Math.PI / 2, ppm: 650 });
}

function amberLamp(parent, m, at) {
  const kit = batch();
  const [x, y, z] = at;
  kit.add(beveled(LAMP.wide + 0.042, LAMP.high + 0.031, 0.048, 0.011, 0.004), m.gray, x, y, z);
  kit.add(beveled(LAMP.wide + 0.005, LAMP.high + 0.006, 0.025, 0.007, 0.004), m.graphite, x, y, z + 0.026);
  kit.add(beveled(LAMP.wide - 0.023, LAMP.high - 0.008, 0.014, 0.006, 0.003), lit(PAL.amberLamp), x, y, z + 0.039);
  for (let i = -8; i <= 8; i += 1) box(kit, lit('#FFE6A4'), 0.002, 0.027, 0.003, x + i * 0.012, y, z + 0.047);
  const meshes = kit.done(parent, false);
  meshes.at(-1).name = 'arwing-amber-lamp';
  return glow(parent, PAL.amberLamp, 0.39, x, y, z + 0.053, 0.27);
}

function windowShell(zone, body, m) {
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, SHELL.detail), std('#0B1118', { side: THREE.BackSide }));
  shell.name = 'arwing-shell';
  shell.userData.outside = 'window';
  shell.position.set(...HELM.eye);
  zone.add(shell);
  const backstop = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, 0), basic('#05080C', { side: THREE.BackSide, fog: false }));
  backstop.name = 'arwing-backstop';
  backstop.position.set(...HELM.eye);
  backstop.visible = false;
  zone.add(backstop);

  const canopy = group(body, 'arwing-canopy');
  canopy.position.set(...HINGE);
  const local = (at) => at.map((v, i) => v - HINGE[i]);
  const tint = basic(PAL.pane, { opacity: 0.10, side: THREE.BackSide, fog: false, depthWrite: false });
  const kit = batch();
  kit.add(loftShape(canopyRings(0.988, [], 0.003), (i, j) => j === 4), tint);
  // kit.js supplies the interior's 20 mm translucent edges and crossbar.
  canopyFrame(kit, m.edge, 0.001, 0.85);
  const [gx, gy, gz] = HANDLE;
  const [, rim, sill] = bubbleAt(gz);
  kit.bar(local([gx, gy, gz - 0.095]), local([gx, gy, gz + 0.095]), 0.020, 0.020, m.edge, 0.012);
  kit.bar(local([gx, gy, gz - 0.045]), local([gx, gy, gz + 0.045]), 0.027, 0.025, m.hazard);
  for (const z of [gz - 0.095, gz + 0.095]) {
    kit.bar(local([gx, gy, z]), local([rim - 0.042, sill + 0.036, z]), 0.018, 0.018, m.edge);
  }
  kit.done(canopy, false);

  const bars = batch();
  const teal = basic('#65DFC9', { opacity: 0.25, fog: false, depthWrite: false });
  const crest = BUBBLE.find(([z]) => z >= 0.95)[0];
  const foot = BUBBLE.at(-1)[0];
  const end = Math.max(crest + 0.25, foot - 0.10);
  const mid = (crest + end) / 2;
  const under = (x, z) => {
    const [, , y, height] = bubbleAt(z);
    return local([x, y + height - 0.018, z]);
  };
  const node = under(-0.035, end);
  const top = under(-0.118, crest);
  const span = under(-0.077, mid);
  bars.bar(top, span, 0.008, 0.004, teal, 0.003);
  bars.bar(span, node, 0.008, 0.004, teal, 0.003);
  for (const side of [-1, 1]) {
    const z = crest + (foot - crest) * 0.33;
    const [, w, y, h, flat] = bubbleAt(z);
    const knee = local([side * w * flat, y + h - 0.016, z]);
    const edge = local([side * (w * 0.89), y + h * 0.28, z]);
    bars.bar(node, knee, 0.008, 0.004, teal, 0.003);
    bars.bar(knee, edge, 0.008, 0.004, teal, 0.003);
  }
  for (const mesh of bars.done(canopy, false)) mesh.renderOrder = 3;
  const [, , roofBase, roofHigh] = bubbleAt(crest);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.009, 0.009), lit('#91FFAD'));
  strip.position.set(...local([0, roofBase + roofHigh - 0.022, crest - 0.014]));
  canopy.add(strip);

  const glassRings = canopyRings(1, CUTS);
  const cutAt = CUTS.map((z) => glassRings.findIndex((r) => Math.abs(r.z - (z - HINGE[2])) < 1e-9));
  const panes = [];
  const addPane = (name, geometry) => {
    const mesh = new THREE.Mesh(geometry, m.pane);
    mesh.name = name;
    mesh.userData.outside = 'window';
    mesh.visible = false;
    canopy.add(mesh);
    panes.push(mesh);
  };
  // Split the panes beside and behind the head so the pilot's forward view only needs the windscreen.
  addPane('arwing-windscreen', sheet(glassRings, cutAt[1], glassRings.length - 1, [0, 1, 2, 3]));
  for (const j of [0, 1, 2, 3]) {
    const halves = j === 0 || j === 3 ? [[0, 1]] : [[0, 0.5], [0.5, 1]];
    halves.forEach((part, k) => addPane(`arwing-canopy-beside-${j}-${k}`, sheet(glassRings, cutAt[0], cutAt[1], [j], part)));
    addPane(`arwing-canopy-aft-${j}`, sheet(glassRings, 0, cutAt[0], [j]));
  }

  const halo = amberLamp(canopy, m, local(LAMP.at));
  const key = new THREE.PointLight(KEY.color, KEY.power, KEY.reach, KEY.decay);
  key.position.set(...local(KEY.at));
  canopy.add(key);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, FILL.decay);
  fill.position.set(...atBerth(FILL.at));
  zone.add(fill);
  const air = new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power);
  air.name = 'arwing-air';
  zone.add(air);
  return { shell, backstop, panes, canopy, halo, key, fill, air };
}

function panelLamps(parent) {
  const lampsAt = [];
  for (let k = 0; k < 10; k += 1) {
    const x = (k < 5 ? -1 : 1) * (0.307 + (k % 5) * 0.031);
    const m = panelMatrix(onPanel(x, -0.143, 0.007));
    lampsAt.push({ m, on: [PAL.green, PAL.blue, PAL.amber, PAL.red][Math.floor(hash(k + 3) * 4)] });
  }
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.017, 0.010, 0.007), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), lampsAt.length);
  const hue = new THREE.Color();
  lampsAt.forEach((lamp, k) => {
    lamps.setMatrixAt(k, lamp.m);
    lamps.setColorAt(k, hue.set(lamp.on));
  });
  lamps.instanceMatrix.needsUpdate = true;
  lamps.instanceColor.needsUpdate = true;
  parent.add(lamps);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.005, 0.005), basic('#1E4A4A', { fog: false }));
  strip.position.set(0, 2.843, 1.355);
  parent.add(strip);
  const caution = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.012, 0.026), basic('#3A0E0A', { fog: false }));
  caution.position.set(-0.34, 2.885, 1.38);
  caution.rotation.x = 0.36;
  parent.add(caution);
  return { lamps, lampsAt, strip, caution };
}

function effects(zone) {
  // ---- the lasers' bolts ----
  // A pair of long bright bars in the laser's colour, each with a white core, one from each gun
  // under the nose, meeting ahead on the HUD's squares; drawn over everything once they are well
  // ahead of the eye.
  const glowing = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const boltMaterial = glowing(BOLTS.green, 0.9);
  const coreMaterial = glowing(BOLTS.core, 1);
  const bolts = [-1, 1].map((side) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(BOLT.thick, BOLT.thick, BOLT.long), boltMaterial);
    mesh.name = `arwing-bolt-${side > 0 ? 'left' : 'right'}`;
    mesh.renderOrder = 10;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.userData.from = new THREE.Vector3(side * GUN.x, GUN.y, GUN.z);
    const core = new THREE.Mesh(new THREE.BoxGeometry(BOLT.thick * BOLT.core, BOLT.thick * BOLT.core, BOLT.long * 1.02), coreMaterial);
    core.renderOrder = 11;
    core.frustumCulled = false;
    mesh.add(core);
    zone.add(mesh);
    return mesh;
  });

  // ---- the barrel roll's swirl ----
  // A blue-white ring round the view, light added to it, spinning with the roll and fading in and
  // out over it; not shoved with the body.
  const swirlTex = canvasTex(256, 256, drawSwirl);
  const swirl = new THREE.Mesh(new THREE.RingGeometry(SWIRL.inner, SWIRL.outer, 48, 1), new THREE.MeshBasicMaterial({ map: swirlTex, color: PAL.swirl, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  swirl.name = 'arwing-swirl';
  swirl.renderOrder = 12;
  swirl.frustumCulled = false;
  swirl.visible = false;
  const ahead = v3(HELM.look).sub(v3(HELM.eye)).normalize();
  faceTo(swirl, v3(HELM.eye).addScaledVector(ahead, SWIRL.ahead).toArray(), HELM.eye);
  swirl.userData.turn = swirl.quaternion.clone();
  zone.add(swirl);

  return { bolts, swirl };
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const body = group(zone, 'arwing-body');
  body.position.y = WALKER_RISE;
  const m = materials();
  const seatShell = group(body, 'arwing-seat-shell');
  tub(seatShell, m);
  const windows = windowShell(zone, seatShell, m);
  const access = group(body, 'arwing-access');
  accessLip(access, m);
  const instruments = group(body, 'arwing-instruments');
  wallInstruments(group(instruments, 'arwing-wall-instruments'), m);
  fascia(instruments, m);
  const lamps = panelLamps(instruments);
  const glass = { ...hud.LAYOUT.glass, at: [0, 3.045, 1.03], size: [0.52, 0.29], opacity: 0.96, lean: 0.12 };
  const own = { layout: { ...LAYOUT, glass }, panelEye: FLIGHT_HELM.eye };
  hud.build(instruments, own);
  own.hud.glass.screen.material.depthTest = false;
  own.hud.glass.screen.renderOrder = 12;
  const hardware = group(body, 'arwing-physical-controls');
  const fittings = flightControls(hardware, m);

  const climbIn = pick(access, 'arwing-climb-in', [[0.22, 0.28, 0.27, ...GRAB]]);
  const climbOut = pick(seatShell, 'arwing-climb-out', [[0.13, 0.15, 0.21, ...HANDLE]]);
  const seatPick = pick(seatShell, 'arwing-seat-back', [
    [0.44, 0.38, 0.14, ...onBack(0, 0.35, 0.036)],
    [0.34, 0.19, 0.13, ...onBack(0, 0.60, 0.039)],
    [0.43, 0.083, CHAIR.deep, 0, CHAIR.pan - 0.019, CHAIR.z],
  ]);
  const throttlePick = pick(fittings.lever, 'arwing-throttle', [[0.085, 0.062, 0.055, -0.080, 0.103, 0.004]]);
  const boostPick = pick(fittings.lever, 'arwing-boost', [[0.037, 0.032, 0.046, -0.026, 0.140, -0.006]]);
  const rollPick = pick(fittings.stick, 'arwing-roll', [[0.080, 0.033, 0.069, 0, STICK.tall + 0.004, -0.025]]);
  const triggerPick = pick(fittings.stick, 'arwing-trigger', [[0.063, 0.069, 0.042, 0, STICK.tall - 0.092, -0.060]]);
  const navPick = pick(hardware, 'arwing-nav', [[0.072, 0.064, 0.073, NAV.at[0], NAV.at[1] + 0.043, NAV.at[2] - 0.02]]);
  const seatPicks = [seatPick, throttlePick, boostPick, rollPick, triggerPick, navPick];
  return Object.assign(own, windows, lamps, fittings, effects(zone), {
    zone, body, climbIn, climbOut, seatPicks,
    presses: { trigger: 0, boost: 0 },
    throttle: { pushedAt: -10, angle: THROTTLE.rest },
    now: 0, last: null, tick: -1, phase: null, homing: false, leaving: false, feet: null, climb: null,
  });
}

// Through a climb the head comes round to where the climb ends facing, over the same last part
// of it as the head comes level (cabin.js carry), so that the view turns rather than cuts there.
// `own.feet` is the owner's feet, which idle keeps; the turn is the shorter way round.
function turnHead(own, p, state, facing) {
  const feet = own?.feet;
  if (!feet) return;
  const count = state?.count ?? 1;
  if (!own.climb || own.climb.count !== count) own.climb = { count, from: feet.yaw };
  const way = Math.atan2(Math.sin(facing - own.climb.from), Math.cos(facing - own.climb.from));
  feet.yaw = own.climb.from + way * smooth(clamp((p - 0.6) / 0.4));
  if (p >= 1) {
    feet.yaw = facing;
    own.climb = null;
  }
}

export const controls = [
  {
    id: 'arwing-climb-in',
    part: 'arwing-climb-in',
    kind: 'ladder',
    act: 'go',
    label: 'Grab bar: climb over the rim into the seat',
    seconds: 2.8,
    // Over the left rim, above and behind the HUD glass, and down onto the seat pad, the head
    // coming level onto the windscreen over the last of the climb.
    to: { at: LANDING.seat, from: LANDING.over, facing: Math.PI, pitch: -0.05, seconds: 2.8, how: 'climb' },
    move: (p, own, state) => turnHead(own, p, state, Math.PI),
  },
  {
    id: 'arwing-seat',
    part: 'arwing-seat-back',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit and take the stick",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: LANDING.seat },
  },
  {
    id: 'arwing-throttle',
    part: 'arwing-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: boost out of the hangar',
    seconds: 0.4,
    // The push only gives: the rest of its throw, and the take-off boost, come with the lift.
    move: (p, own) => {
      if (!own?.throttle) return;
      own.throttle.pushedAt = own.now;
      own.throttle.angle = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * THROTTLE.give * (1 - (1 - p) ** 2);
      own.lever.rotation.x = own.throttle.angle;
    },
  },
  {
    id: 'arwing-boost',
    part: 'arwing-boost',
    kind: 'button',
    label: 'Boost',
    seconds: 0.3,
    // Fires once a press, and only on a full meter; otherwise the button blinks amber once. The
    // button goes in under the thumb either way.
    move: (p, own, state) => {
      if (own?.button) own.button.position.y = own.button.userData.rest - 0.005 * there(p);
      const count = state?.count ?? 1;
      if (own) {
        own.presses ??= {};
        if (own.presses.boost === count) return;
        own.presses.boost = count;
      } else {
        if (motion.pressed === count) return;
        motion.pressed = count;
      }
      fire(motion.now);
    },
  },
  {
    id: 'arwing-roll',
    part: 'arwing-roll',
    kind: 'switch',
    label: 'Barrel roll',
    // On the berth and in orbit the outside cannot be rolled: the stick, the HUD and the swirl
    // still roll.
    tip: () => (motion.phase === 'jump' ? 'Barrel roll' : 'Barrel roll: in flight'),
    seconds: 1.1,
    move: (p, own, state) => rollAt(p, state?.count ?? 1),
  },
  {
    id: 'arwing-fire',
    part: 'arwing-trigger',
    kind: 'button',
    label: 'Trigger: fire the twin lasers',
    seconds: LASERS.flight,
    // The combat range resolves each lane and counts confirmed impacts.
    move: (p, own, state) => {
      if (own?.trigger) own.trigger.position.z = own.trigger.userData.rest - 0.008 * there(p);
      if (own) own.presses ??= {};
      shoot(state?.count ?? 1, motion.now, own?.presses);
    },
  },
  {
    id: 'arwing-nav',
    part: 'arwing-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav: return to the hangar',
    seconds: 0.5,
    // The toggle flips forward; the readout says HANGAR and its lamp turns amber (idle).
    move: (p, own) => {
      if (!own?.toggle) return;
      own.toggle.rotation.x = -0.5 + 1.0 * smooth(p);
      if (p >= 1) own.homing = true;
    },
  },
  { id: 'arwing-status', part: 'arwing-status', kind: 'screen', act: 'sessions', label: 'Status: every session', seconds: 0.4 },
  {
    id: 'arwing-comm',
    part: 'arwing-comm',
    kind: 'switch',
    act: 'reply',
    label: 'Comm: answer the session',
    seconds: 0.4,
    move: (p, own) => hud.pressComm(own?.hud, p),
  },
  { id: 'arwing-radar', part: 'arwing-radar', kind: 'screen', act: 'scanner', label: 'Radar: look outside', seconds: 0.4 },
  {
    id: 'arwing-climb-out',
    part: 'arwing-climb-out',
    kind: 'ladder',
    act: 'go',
    label: 'Canopy rail: climb out onto the platform',
    seconds: 3.2,
    // The canopy pops open as the climb starts (kit.js leave), and the owner comes up over the
    // rim and out onto the sill pad, facing the gate.
    to: { at: LANDING.sill, from: LANDING.over, facing: -Math.PI / 2, seconds: 3.2, how: 'climb' },
    move: (p, own, state) => {
      leave(p);
      if (own) own.leaving = motion.leaving;
      turnHead(own, p, state, -Math.PI / 2);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const WARM = new THREE.Color(KEY.color);
const FLIGHT = new THREE.Color('#C9B8FF');
const FLASH = new THREE.Color('#FFE2B0');
const ALARM = new THREE.Color('#FF5A4A');
const SKY = new THREE.Color(AIR.sky);
const GROUND = new THREE.Color(AIR.ground);
const sky = new THREE.Color();
const blink = new THREE.Color();
const FLYING = ['lift', 'jump', 'vortex', 'drop', 'land'];
const meet = new THREE.Vector3();
const spin = new THREE.Quaternion();
const FORWARD = new THREE.Vector3(0, 0, 1);

// kit.js track has already brought `motion` up to date this frame (arwing.js idle): the canopy's
// rule (down 0.6 s after the feet are on the seat pad, down in every phase but docked, up 0.7 s
// into the climb out, open whenever the feet are out of the cockpit), the boost's meter and push,
// the lasers' last shot, and the take-off boost as the lift starts. This turns the room's canopy
// with the hull's, and plays the rest.
export function idle(t, own, drive = {}, parts = {}) {
  if (!own?.body) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.now = t;
  own.feet = drive.feet ?? null;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const docked = phase === 'docked';
  const flying = FLYING.includes(phase);
  const away = phase !== 'docked' && phase !== 'lift' && phase !== 'land';
  if (docked && own.phase !== null && own.phase !== 'docked') own.homing = false;

  // Which climb is offered where; the seat's controls only in the seat.
  const seated = (drive.feet?.y ?? DECK) < CANOPY.pad;
  own.climbIn.visible = !seated && docked;
  own.climbOut.visible = seated && docked;
  own.hud.glass.screen.visible = seated;
  for (const item of own.seatPicks) item.visible = seated;
  own.weaponFittings.visible = !parts.combat?.rangeSwitch;

  // The room's canopy at the hull's turn; and the windows: the sphere round the eye while the
  // canopy is anything but down, the canopy's own glass once it is down, with the dark backstop
  // behind it.
  own.canopy.rotation.x = canopyTurn();
  const down = motion.shut >= 0.999 && opened() <= 0.001;
  own.shell.visible = !down;
  own.backstop.visible = down;
  for (const pane of own.panes) pane.visible = down;

  // The lasers' bolts: out from the guns to where they meet, over LASERS.flight seconds; drawn
  // only once well ahead of the eye.
  const shot = t - motion.firedAt;
  const bolting = shot >= 0 && shot < LASERS.flight;
  for (const bolt of own.bolts) {
    if (!bolting) {
      bolt.visible = false;
      continue;
    }
    const k = shot / LASERS.flight;
    const from = bolt.userData.from;
    meet.set(...BOLT.meet);
    bolt.position.copy(from).lerp(meet, k);
    bolt.lookAt(meet);
    bolt.position.z += own.body.position.z;
    bolt.visible = bolt.position.z - HELM.eye[2] > BOLT.seen;
  }

  // The barrel roll's swirl: in over the first part of the roll, out over the last, turning with it.
  const into = Math.sin(Math.PI * clamp(Math.abs(motion.roll) / TAU));
  own.swirl.visible = into > 0.01;
  own.swirl.material.opacity = 0.85 * into;
  own.swirl.quaternion.copy(own.swirl.userData.turn).multiply(spin.setFromAxisAngle(FORWARD, -motion.roll * SWIRL.turns));

  // The boost's shove: the cockpit lurches forward round the eye and springs back.
  const since = t - motion.boostAt;
  let shove = 0;
  if (since >= 0 && since < SHOVE.rise) shove = smooth(since / SHOVE.rise);
  else if (since >= SHOVE.rise) shove = 1 - smooth((since - SHOVE.rise) / SHOVE.back);
  own.body.position.z = SHOVE.far * shove;

  // The stick rocks a little, more in flight, and leans and twists through a barrel roll.
  const rock = flying || away ? 1 : 0.35;
  const way = Math.sign(motion.roll);
  own.stick.rotation.set(0.03 * rock * Math.sin(t * 0.9) + 0.05 * motion.boost, 0.25 * way * into, 0.04 * rock * Math.sin(t * 0.63 + 1) + 0.3 * way * into);

  // The throttle: given while the push holds, thrown through the lift, open in the run, eased back
  // in orbit, closed on the berth; full while a boost pushes.
  const th = own.throttle;
  if (t - th.pushedAt > 0.4 || !docked) {
    let want = 0;
    if (phase === 'lift') want = THROTTLE.give + (1 - THROTTLE.give) * flight;
    else if (phase === 'jump' || phase === 'vortex') want = 0.8;
    else if (phase === 'drop' || phase === 'land') want = 0.4 + 0.4 * flight;
    else if (phase === 'orbit') want = 0.45;
    else if (t - th.pushedAt < 4) want = THROTTLE.give;
    want = Math.max(want, motion.boost);
    const target = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * want;
    th.angle += (target - th.angle) * Math.min(1, dt * 5);
    own.lever.rotation.x = th.angle;
  }
  // The boost button: blue, amber for a moment when pressed on a meter not full.
  const denied = t - motion.denied >= 0 && t - motion.denied < 0.45;
  own.button.material.color.set(denied ? PAL.amber : motion.meter < 1 ? '#2C5C86' : PAL.blue);

  // The lamp row blinks, quicker in flight and red while a session waits on the owner.
  const alarm = !!drive.cloister;
  const tick = Math.floor(t * (alarm ? 6 : flying ? 4 : 1.4));
  if (tick !== own.tick || phase !== own.phase) {
    own.tick = tick;
    own.lampsAt.forEach((lamp, k) => {
      const on = hash(k * 29 + tick) > 0.3;
      blink.set(on ? (alarm && k % 3 === 0 ? '#FF2A1A' : lamp.on) : '#16202A');
      own.lamps.setColorAt(k, blink);
    });
    own.lamps.instanceColor.needsUpdate = true;
  }
  // The master caution lamp and the coaming's strip flash red and amber while a session waits.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF4A3A' : alarm ? '#5A120C' : '#3A0E0A');
  const stripColor = !alarm ? '#1E4A4A' : flash ? '#FF4B3E' : (t * 2.4) % 2 < 1 ? '#5A1A10' : '#6A4A10';
  own.strip.material.color.set(stripColor);

  // The nav toggle's lamp and readout.
  own.navLamp.material.color.set(own.homing ? PAL.amber : phase === 'orbit' ? '#5BF08A' : '#2A3A2E');
  const words = own.homing ? 'HANGAR' : PHASE[phase] ?? 'DOCKED';
  hud.repaint(own.navShown, `${words}|${own.homing}`, readout, { words, homing: own.homing });
  if (phase !== own.phase && !own.homing && docked) own.toggle.rotation.x = -0.5;
  own.phase = phase;

  // Light: the amber key over the seat, cooler in flight, flaring with a boost and red under the
  // cloister; the fill brighter with a boost; the air the hangar's tone on the berth and the
  // system's sun in orbit.
  own.key.color.copy(WARM).lerp(FLIGHT, 0.35 * clamp(flying ? flight : away ? 1 : 0));
  if (since >= 0 && since < 0.1) own.key.color.lerp(FLASH, 0.6);
  if (flash) own.key.color.lerp(ALARM, 0.5);
  own.fill.intensity = FILL.power * (1 + 0.4 * motion.boost);
  const outside = phase === 'orbit' && drive.sky ? 1 : 0;
  own.air.color.copy(SKY);
  if (outside) own.air.color.lerp(sky.set(drive.sky), 0.55);
  own.air.groundColor.copy(GROUND);
  own.air.intensity = AIR.power * (away ? 0.75 : 1);

  // The HUD and the screens.
  hud.idle(t, own.hud, drive);
}

// The same seat silhouette and rear wall are visible through the hull canopy at boarding distance.
export function cockpit(g, m, parts = {}) {
  const mats = materials();
  const kit = batch();
  const deep = TUB.fore - TUB.aft;
  const z = (TUB.aft + TUB.fore) / 2;
  box(kit, mats.graphite, 2 * TUB.wall, 0.026, deep, 0, TUB.floor - 0.017, z);
  for (const side of [-1, 1]) {
    box(kit, mats.charcoal, 0.025, 0.36, deep, side * TUB.wall, 2.46, z);
    box(kit, mats.gray, 0.134, 0.115, 0.57, side * 0.53, 2.60, 0.44);
    box(kit, mats.plate, 0.020, 0.30, 0.53, side * 0.63, 2.719, 0.39);
    box(kit, mats.edge, 0.020, 0.208, 0.159, side * 0.613, 2.801, 0.45, 0, 0, side * -0.16);
    box(kit, lit('#58B874'), 0.006, 0.084, 0.12, side * 0.594, 2.848, 0.45, 0, 0, side * -0.16);
    box(kit, lit('#408CAA'), 0.006, 0.084, 0.12, side * 0.608, 2.752, 0.45, 0, 0, side * -0.16);
  }
  far = true;
  seat(kit, mats, false);
  rearWall(kit, mats, false);
  far = false;
  const [x, y, lz] = LAMP.at;
  box(kit, mats.gray, LAMP.wide + 0.027, LAMP.high + 0.025, 0.039, x, y, lz);
  box(kit, lit('#FFBD65'), LAMP.wide, LAMP.high + 0.025, 0.017, x, y, lz + 0.023);
  box(kit, lit('#FFF1C2'), LAMP.wide - 0.019, 0.023, 0.005, x, y, lz + 0.033);
  const head = [STAND.outer, DECK - WALKER_RISE + STAND.rail + 0.06, STAND.z1];
  box(kit, mats.stand, 0.10, 0.07, 0.08, ...head);
  kit.done(g, false);
  const spill = glow(g, '#FFAE49', 0.76, x, y, lz + 0.085, 0.72);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.045), lit('#D8E8FF'));
  lens.position.set(head[0] - 0.051, head[1], head[2]);
  lens.rotation.y = -Math.PI / 2;
  g.add(lens);
  const beam = glow(g, '#CFE4FF', 0.6, head[0] - 0.1, head[1], head[2], 0.30);
  beam.onBeforeRender = () => {
    const open = parts.canopy ? opened() : 0;
    beam.material.opacity = 0.30 + 0.40 * open;
  };
  return { spill, lens, beam };
}
