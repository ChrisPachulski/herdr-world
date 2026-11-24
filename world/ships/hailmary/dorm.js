// The dormitory, the film's Medical Bay (37 to 43), under the lab: a long white quilted room with
// rails along its floor and ceiling and a padded cove where its -x wall meets the ceiling. Three
// round berth recesses stand in a row in the -x wall, each in a thick white ring set in a white
// surround, deep tubes ribbed inside, with a bed that slides out of each: Yao's and Ilyukhina's
// pushed home, their displays flat (both died in the coma), Grace's carried out into the room on its
// rails. Over the berths runs the white lattice beam of the robot's ceiling rail (37, 38), and from
// its carriage hangs the heavy white jointed arm, turret, shoulder with its lit camera, elbow and
// forearm, its four-fingered head gripping the side of Grace's bed (39). The robot's boxy white unit
// with its lamps stands in the far corner; the round wheel hatch, its four padded lobes, hub and
// handle, is in the far wall under a blue pipe (37). The ladder comes down at the +z end on blue
// rails with blue straps (41), through a round hatch ringed in blue and stencilled FWD (43), and goes
// on down to the observation room. A monitor on the +x wall shows the bay's own camera picture with
// its lettering, LOCATION MEDICAL BAY, CAM. WC.4 (38).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the Medical Bay; the hatch up to the lab
//   build({ zones })       builds into zones.dorm and returns what the controls move
//   controls               Grace's monitor (the coma check), Grace's bed, the ladder up and down
//   idle(t, own, drive)    nothing: the bay is still
//   cockpit(g, m, parts)   nothing: the room is not seen from outside
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, room, wall, roundHole, hatchTube, ladder, floorRing, hitBox, lamp, circle, tiled, pillows, titled, overlay, stencil, unit, hash, MONO, LAMPS, SCREEN } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, BOXES, HATCH, BED, LADDER } from './plan.js';

export const AREAS = PLAN_AREAS.dorm;
export const DOORWAYS = PLAN_DOORWAYS.dorm;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.dorm;
const TOP = CEILING.dorm;
const B = BOXES.dorm;
const X0 = B.x[0];                                  // the berth wall
const G = LAYOUT.berths[1];                         // Grace's berth
const TRUSS = { x: [LAYOUT.arm.rail - 0.23, LAYOUT.arm.rail + 0.23], y: [15.38, LAYOUT.arm.y], z: [B.z[0] + 0.05, 0.45] };
const SHOW = { y: 15.16, w: 0.42, h: 0.24 };        // the small display over each berth

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// The bay's own surfaces
///////////////

// The padded floor (37): tufted pillows 0.3 by 0.15 m, as deep as the walls' quilting.
function padding(pen, w, h) {
  pillows(pen, w, h, 4, [222, 221, 215]);
}

// The lit faces of the bay, all drawn once on one canvas: [x, y, w, h] in its pixels.
const ATLAS = [1024, 512];
const AT = {
  camera: [0, 0, 512, 320],                         // the bay's monitor: its own camera's picture and lettering
  unit: [512, 0, 256, 192],                         // the robot's unit: its lamps
  console: [768, 0, 256, 128],                      // a bed's head console
  yao: [768, 128, 256, 160],                        // the berth displays of the two who died
  ilyukhina: [512, 192, 256, 160],
  plaque: [512, 352, 192, 64],                      // the wheel hatch's plate
  lens: [704, 352, 64, 64],                         // the arm's lit camera
  panel: [768, 288, 256, 160],                      // the small panel by the wheel hatch
};

// The bay as its camera sees it, high in the +z corner looking aft along the berths (38): grey
// walls, the three rings down the left, the lattice beam over them, the arm and the bed it holds.
function bayPicture(pen, w, h) {
  const [vx, vy] = [w * 0.66, h * 0.52];
  pen.fillStyle = '#4E565C';
  pen.fillRect(0, 0, w, h);
  const poly = (points, fill) => {
    pen.fillStyle = fill;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.closePath();
    pen.fill();
  };
  const far = [vx - w * 0.16, vy - h * 0.2, w * 0.3, h * 0.36];
  poly([[0, 0], [w, 0], [far[0] + far[2], far[1]], [far[0], far[1]]], '#8A949A');
  poly([[0, h], [w, h], [far[0] + far[2], far[1] + far[3]], [far[0], far[1] + far[3]]], '#6E777D');
  poly([[w, 0], [w, h], [far[0] + far[2], far[1] + far[3]], [far[0] + far[2], far[1]]], '#9AA3A8');
  pen.fillStyle = '#C3C9CC';
  pen.fillRect(...far);
  pen.strokeStyle = '#D9DEE0';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(far[0] + far[2] * 0.62, far[1] + far[3] * 0.55, far[3] * 0.3, 0, TAU);
  pen.stroke();
  for (const [k, s] of [[0.18, 1], [0.5, 0.68], [0.73, 0.46]]) {
    const [cx, cy, r] = [w * k * 0.9 + w * 0.04, h * 0.55 + (1 - s) * h * 0.02, h * 0.24 * s];
    pen.fillStyle = '#D8DCDE';
    pen.beginPath();
    pen.ellipse(cx, cy, r * 0.62, r, 0, 0, TAU);
    pen.fill();
    pen.fillStyle = '#1A1E21';
    pen.beginPath();
    pen.ellipse(cx, cy, r * 0.48, r * 0.84, 0, 0, TAU);
    pen.fill();
  }
  poly([[0, h * 0.14], [w * 0.5, h * 0.27], [w * 0.5, h * 0.33], [0, h * 0.26]], '#E1E4E5');
  pen.strokeStyle = '#7E878C';
  pen.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = (i / 9) * w * 0.5;
    pen.beginPath();
    pen.moveTo(x, h * (0.15 + (x / w) * 0.26));
    pen.lineTo(x + w * 0.028, h * (0.25 + (x / w) * 0.13));
    pen.stroke();
  }
  poly([[w * 0.42, h * 0.58], [w * 0.62, h * 0.56], [w * 0.62, h * 0.62], [w * 0.42, h * 0.66]], '#D2D6D8');
  poly([[w * 0.42, h * 0.56], [w * 0.62, h * 0.545], [w * 0.62, h * 0.56], [w * 0.42, h * 0.58]], '#2A2D31');
  pen.strokeStyle = '#E8EAEB';
  pen.lineWidth = h * 0.045;
  pen.lineCap = 'round';
  pen.beginPath();
  pen.moveTo(w * 0.3, h * 0.3);
  pen.lineTo(w * 0.26, h * 0.5);
  pen.lineTo(w * 0.34, h * 0.7);
  pen.lineTo(w * 0.44, h * 0.62);
  pen.stroke();
  pen.strokeStyle = '#B8C0C4';
  pen.lineWidth = 2;
  for (const k of [0.38, 0.5]) {
    pen.beginPath();
    pen.moveTo(w * k, h);
    pen.lineTo(vx - w * 0.05 + (k - 0.44) * w * 0.2, far[1] + far[3]);
    pen.stroke();
  }
  const words = document.createElement('canvas');
  words.width = w;
  words.height = h;
  overlay('MEDICAL BAY', 'WC.4')(words.getContext('2d'), w, h);
  pen.drawImage(words, 0, 0);
}

// The robot's unit (39): white, two columns of round lamps, a small screen, a red label.
function unitFace(pen, w, h) {
  pen.fillStyle = '#E4E3DD';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#A6A8A6';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const ink = ['#7DFF9E', '#FFB627', '#F4F8FF', '#7DFF9E', '#FF6A4A', '#F4F8FF', '#FFB627', '#7CCBFF'];
  for (let i = 0; i < 8; i += 1) {
    const [x, y] = [w * (0.14 + (i % 2) * 0.17), h * (0.2 + Math.floor(i / 2) * 0.2)];
    pen.fillStyle = '#3B4045';
    pen.beginPath();
    pen.arc(x, y, h * 0.075, 0, TAU);
    pen.fill();
    pen.fillStyle = ink[i];
    pen.beginPath();
    pen.arc(x, y, h * 0.052, 0, TAU);
    pen.fill();
  }
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(w * 0.48, h * 0.12, w * 0.44, h * 0.36);
  text(pen, 'MED 1', w * 0.52, h * 0.25, { font: fitFont(pen, 'MED 1', w * 0.36, Math.round(h * 0.1), MONO, 600), color: SCREEN.green, base: 'middle' });
  text(pen, 'READY', w * 0.52, h * 0.39, { font: fitFont(pen, 'READY', w * 0.36, Math.round(h * 0.09), MONO, 600), color: SCREEN.amber, base: 'middle' });
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.5, h * 0.62, w * 0.4, h * 0.22);
  text(pen, 'MED-2', w * 0.7, h * 0.73, { font: fitFont(pen, 'MED-2', w * 0.34, Math.round(h * 0.13), MONO, 700), color: '#F4F2EC', align: 'center', base: 'middle' });
}

// A bed's head console (39, 40): white, a column of lit keys, a label with the stripe, a knob and a
// red sticker.
function consoleFace(pen, w, h) {
  pen.fillStyle = '#E2E1DB';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#9EA19F';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const keys = ['#F4F8FF', '#FFB627', '#7DFF9E', '#F4F8FF'];
  keys.forEach((ink, i) => {
    pen.fillStyle = '#3B4045';
    pen.fillRect(w * 0.06, h * (0.1 + i * 0.21), w * 0.1, h * 0.16);
    pen.fillStyle = ink;
    pen.fillRect(w * 0.075, h * (0.13 + i * 0.21), w * 0.07, h * 0.1);
  });
  pen.fillStyle = '#F6F5F0';
  pen.fillRect(w * 0.24, h * 0.18, w * 0.42, h * 0.5);
  pen.fillStyle = '#2F6FA8';
  pen.fillRect(w * 0.27, h * 0.24, w * 0.12, h * 0.1);
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.39, h * 0.24, w * 0.12, h * 0.1);
  text(pen, 'BERTH UNIT', w * 0.27, h * 0.52, { font: fitFont(pen, 'BERTH UNIT', w * 0.36, Math.round(h * 0.14), MONO, 600), color: '#3A3E42', base: 'middle' });
  pen.fillStyle = '#2A2D31';
  pen.beginPath();
  pen.arc(w * 0.8, h * 0.36, h * 0.15, 0, TAU);
  pen.fill();
  pen.fillStyle = '#FF6A4A';
  pen.beginPath();
  pen.arc(w * 0.8, h * 0.36, h * 0.05, 0, TAU);
  pen.fill();
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.72, h * 0.66, w * 0.18, h * 0.2);
}

// The display over the berth of one who died: the name, a flat trace, NO VITAL SIGNS in red.
const deadFace = (name) => (pen, w, h) => {
  titled(pen, w, h, name, SCREEN.dim);
  pen.strokeStyle = SCREEN.red;
  pen.lineWidth = Math.max(2, h * 0.02);
  pen.beginPath();
  pen.moveTo(w * 0.06, h * 0.5);
  pen.lineTo(w * 0.94, h * 0.5);
  pen.stroke();
  text(pen, 'NO VITAL SIGNS', w * 0.06, h * 0.8, { font: fitFont(pen, 'NO VITAL SIGNS', w * 0.88, Math.round(h * 0.13), MONO, 600), color: SCREEN.red, base: 'middle' });
};

// The wheel hatch's plate, MD-479 (37).
function plaqueFace(pen, w, h) {
  pen.fillStyle = '#B9BDBF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6C7175';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  text(pen, 'MD-479', w / 2, h * 0.55, { font: fitFont(pen, 'MD-479', w * 0.8, Math.round(h * 0.6), MONO, 700), color: '#25282B', align: 'center', base: 'middle' });
}

// The arm's camera (39): a dark lens with its lit violet-white eye.
function lensFace(pen, w, h) {
  pen.fillStyle = '#1C1F22';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E6DFFF';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.2, 0, TAU);
  pen.fill();
}

// The small panel beside the wheel hatch (37): a dark screen of green bars in a white frame.
function panelFace(pen, w, h) {
  pen.fillStyle = '#E2E1DB';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.55);
  for (let i = 0; i < 6; i += 1) {
    const tall = h * 0.4 * (0.3 + 0.7 * hash(i + 40));
    pen.fillStyle = i === 4 ? SCREEN.amber : SCREEN.green;
    pen.fillRect(w * (0.16 + i * 0.12), h * 0.6 - tall, w * 0.07, tall);
  }
  pen.fillStyle = '#2F6FA8';
  pen.fillRect(w * 0.1, h * 0.74, w * 0.36, h * 0.14);
  pen.fillStyle = '#3B4045';
  pen.fillRect(w * 0.56, h * 0.74, w * 0.34, h * 0.14);
}

// Grace's monitor, over his berth: his vitals, and the computer's coma check when it is worked. `word`
// is 'live' (watching), 'ask' (the check put to him) or 'pass' (answered).
function comaFace(pen, w, h, word) {
  titled(pen, w, h, 'GRACE, R.  BERTH 2', SCREEN.green);
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(2, h * 0.018);
  pen.beginPath();
  const beat = [0, 0, 0.05, -0.08, 0.5, -0.3, 0.06, 0, 0.1, 0];
  for (let i = 0; i <= 40; i += 1) {
    const x = w * (0.06 + (i / 40) * 0.88);
    const y = h * (0.42 - 0.13 * beat[i % beat.length]);
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
  text(pen, 'HR 61   SPO2 97   T 36.4', w * 0.06, h * 0.64, { font: fitFont(pen, 'HR 61   SPO2 97   T 36.4', w * 0.88, Math.round(h * 0.1), MONO, 600), color: SCREEN.green, base: 'middle' });
  const line = { ask: ['WAKE CHECK: 2 + 2 = ?', SCREEN.amber], pass: ['RESPONSE: 4   CORRECT', SCREEN.green] }[word] ?? ['COMA: MONITORING', SCREEN.dim];
  text(pen, line[0], w * 0.06, h * 0.84, { font: fitFont(pen, line[0], w * 0.88, Math.round(h * 0.12), MONO, 700), color: line[1], base: 'middle' });
}

// The bay's own materials, made once: the padded floor, the atlas of lit faces, the FWD stencil.
let made = null;
function local() {
  if (made) return made;
  const atlas = canvasTex(ATLAS[0], ATLAS[1], (pen) => {
    for (const [key, draw] of [['camera', bayPicture], ['unit', unitFace], ['console', consoleFace], ['yao', deadFace('YAO')], ['ilyukhina', deadFace('ILYUKHINA')], ['plaque', plaqueFace], ['lens', lensFace], ['panel', panelFace]]) {
      const [x, y, w, h] = AT[key];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
  made = {
    pad: Object.assign(std('#FFFFFF', { rough: 0.85 }), { map: tiled(256, 128, padding, [1.2, 0.6]) }),
    faces: new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false }),
    fwd: new THREE.MeshBasicMaterial({ map: canvasTex(256, 96, stencil('FWD', { ink: '#DCE6EC' })), transparent: true, depthWrite: false, toneMapped: false }),
  };
  return made;
}

///////////////
// Shapes the bay is built of
///////////////

// A picture from the atlas, `w` by `h` about c, its right and up along `right` and `up`, from the
// atlas rectangle `at`.
function face(into, c, right, up, w, h, at) {
  const [x, y, pw, ph] = at;
  const [u0, u1, v0, v1] = [x / ATLAS[0], (x + pw) / ATLAS[0], 1 - (y + ph) / ATLAS[1], 1 - y / ATLAS[1]];
  const corner = (i, j) => add(add(c, right, (i * w) / 2), up, (j * h) / 2);
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A square-sectioned beam from a to b, `w` across (toward `across`) and `d` deep.
function beam(into, a, b, w, d, across = [1, 0, 0]) {
  const along = unit(sub(b, a));
  const side = unit(cross(along, across));
  const over = cross(side, along);
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  block(into, c, [over, along, side], [w / 2, Math.hypot(...sub(b, a)) / 2, d / 2]);
}

// The two directions across `n`.
function across(n) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [u, cross(n, u)];
}

// A flat ring round c, from r0 to r1, in the plane across `n`, facing `n`.
function ring(into, c, n, r0, r1, sides = 28) {
  const [u, v] = across(n);
  const p = (r, k) => add(add(c, u, r * Math.cos((k / sides) * TAU)), v, r * Math.sin((k / sides) * TAU));
  for (let i = 0; i < sides; i += 1) quad(into, [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)], n);
}

// A band of radius r round the line from a to b, facing in toward it or out from it.
function band(into, a, b, r, { inward = true, sides = 28 } = {}) {
  const [u, v] = across(unit(sub(b, a)));
  const dir = (k) => add(u.map((x) => x * Math.cos((k / sides) * TAU)), v, Math.sin((k / sides) * TAU));
  for (let i = 0; i < sides; i += 1) {
    const mid = dir(i + 0.5);
    const [s0, s1] = [(i / sides) * TAU * r, ((i + 1) / sides) * TAU * r];
    quad(into, [add(a, dir(i), r), add(a, dir(i + 1), r), add(b, dir(i + 1), r), add(b, dir(i), r)], inward ? mid.map((x) => -x) : mid, [[s0, 0], [s1, 0], [s1, 1], [s0, 1]]);
  }
}

// A round disc of radius r round c, facing `n`.
function disc(into, c, n, r, sides = 28) {
  const [u, v] = across(n);
  const p = (k) => add(add(c, u, r * Math.cos((k / sides) * TAU)), v, r * Math.sin((k / sides) * TAU));
  for (let i = 0; i < sides; i += 1) quad(into, [c, p(i), p(i + 1), c], n);
}

// One berth (38, 40): its thick ring proud of the surround, the deep tube behind it with its dark
// ribs, its back with a ring at its middle.
function berth(into, z) {
  const { y, r, deep } = LAYOUT.berth;
  const front = X0 + 0.06;
  ring(into.white, [front, y, z], [1, 0, 0], r, r + 0.07, 32);
  band(into.white, [X0 + 0.03, y, z], [front, y, z], r + 0.07, { inward: false, sides: 32 });
  band(into.white, [front, y, z], [X0 - 0.14, y, z], r, { sides: 32 });
  band(into.ceiling, [X0 - 0.14, y, z], [X0 - deep, y, z], r, { sides: 24 });
  for (let x = X0 - 0.45; x > X0 - deep + 0.1; x -= 0.42) ring(into.dark, [x, y, z], [1, 0, 0], r - 0.02, r, 24);
  disc(into.white, [X0 - deep, y, z], [1, 0, 0], r, 24);
  ring(into.rib, [X0 - deep + 0.01, y, z], [1, 0, 0], 0.18, 0.24, 20);
}

// A bed on its rails, its head console at xOut (+x), the rest back toward the berth: the white
// frame, the dark pad with its red band, the bolster, the side rails with their slots.
function bed(into, faces, z, xOut) {
  const { wide, long, top } = LAYOUT.bed;
  const x0 = xOut - long;
  const cx = (x0 + xOut) / 2;
  cube(into.white, long - 0.12, 0.18, wide, cx - 0.06, top - 0.19, z);
  cube(into.seat, long - 0.24, 0.1, wide - 0.12, cx - 0.1, top - 0.05, z);
  cube(into.red, 0.36, 0.012, wide - 0.12, xOut - 0.42, top + 0.006, z);
  cube(into.white, 0.3, 0.06, wide - 0.26, xOut - 0.72, top + 0.03, z);
  for (const s of [-1, 1]) {
    cube(into.white, long - 0.3, 0.08, 0.04, cx - 0.04, top + 0.01, z + s * (wide / 2 - 0.02));
    cube(into.dark, long - 0.5, 0.05, 0.012, cx - 0.04, top - 0.15, z + s * (wide / 2 + 0.006));
    for (let k = 0; k < 5; k += 1) cube(into.rib, 0.1, 0.03, 0.012, x0 + 0.3 + k * 0.32, top - 0.15, z + s * (wide / 2 + 0.008));
    rod(into.steel, [X0 - LAYOUT.berth.deep + 0.12, 13.66, z + s * 0.27], [xOut - 0.3, 13.66, z + s * 0.27], 0.022, 5);
  }
  cube(into.white, 0.12, 0.5, wide, xOut - 0.06, top - 0.06, z);
  face(faces, [xOut + 0.002, top - 0.02, z], [0, 0, -1], [0, 1, 0], wide - 0.1, 0.3, AT.console);
}

// The robot's arm, from its carriage under the lattice beam down to its head on Grace's bed (38, 39):
// a turret, the shoulder with its lit camera, the upper arm, the elbow, the forearm with its red
// band, the wrist, the four fingers round the bed's side rail and the black hose down it.
function arm(into, faces) {
  const x = LAYOUT.arm.rail;
  const z = G.z;
  const rail = G.z + LAYOUT.bed.wide / 2 - 0.02;    // the bed's side rail the fingers hold
  cube(into.white, 0.4, 0.12, 0.46, x, TRUSS.y[0] - 0.06, z);
  cube(into.dark, 0.42, 0.03, 0.2, x, TRUSS.y[0] - 0.005, z);
  rod(into.white, [x, TRUSS.y[0] - 0.12, z], [x, 15.04, z], 0.13, 14);
  rod(into.dark, [x, 15.1, z], [x, 15.14, z], 0.135, 14);
  disc(into.white, [x, 15.04, z], [0, -1, 0], 0.13, 14);
  const S = [x, 14.93, z];
  cube(into.white, 0.22, 0.2, 0.3, ...S);
  cube(into.dark, 0.05, 0.1, 0.18, x + 0.13, 14.93, z);
  face(faces, [x + 0.156, 14.93, z + 0.04], [0, 0, -1], [0, 1, 0], 0.06, 0.06, AT.lens);
  const E = [x + 0.1, 14.56, z + 0.2];
  beam(into.white, S, E, 0.16, 0.15);
  rod(into.white, [E[0] - 0.12, E[1], E[2]], [E[0] + 0.12, E[1], E[2]], 0.095, 12);
  rod(into.dark, [E[0] - 0.125, E[1], E[2]], [E[0] - 0.1, E[1], E[2]], 0.1, 12);
  const W = [x, 14.24, rail - 0.12];
  beam(into.white, E, W, 0.15, 0.13);
  beam(into.red, add(W, sub(E, W), 0.12), add(W, sub(E, W), 0.3), 0.155, 0.135);
  const H = [x, 14.1, rail - 0.08];
  beam(into.white, W, H, 0.13, 0.13);
  cube(into.white, 0.2, 0.05, 0.16, ...H);
  // The fingers close round the rail: the inner pair on the pad, the outer pair down its far face.
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const knuckle = [x + dx * 0.075, 14.08, H[2] + dz * 0.06];
    const tip = [x + dx * 0.095, dz < 0 ? LAYOUT.bed.top + 0.06 : LAYOUT.bed.top - 0.02, rail + (dz < 0 ? -0.18 : 0.04)];
    beam(into.steel, knuckle, tip, 0.03, 0.03, [0, 0, 1]);
  }
  pipe(into.dark, [[x + 0.12, 15.12, z - 0.06], [x + 0.24, 14.7, z + 0.02], [x + 0.16, 14.36, rail - 0.18], [x + 0.06, 14.26, rail - 0.14]], 0.022, 6);
}

// The lattice beam the arm runs on, under the ceiling over the berths (37, 38): two white side plates
// cut in a row of triangles, a flat soffit with its dark track, hangers up to the ceiling.
function truss(into) {
  const [x0, x1] = TRUSS.x;
  const [y0, y1] = TRUSS.y;
  const [z0, z1] = TRUSS.z;
  const long = z1 - z0;
  const holes = [];
  const pitch = 0.42;
  const tri = (points) => {
    const c = points.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3], [0, 0]);
    return points.map(([u, y]) => [c[0] + (u - c[0]) * 0.62, c[1] + (y - c[1]) * 0.62]);
  };
  for (let u = 0.05; u + pitch <= long - 0.05; u += pitch) {
    holes.push(tri([[u, y0], [u + pitch, y0], [u + pitch / 2, y1]]));
    if (u + pitch * 1.5 <= long - 0.05) holes.push(tri([[u + pitch / 2, y1], [u + pitch * 1.5, y1], [u + pitch, y0]]));
  }
  for (const x of [x0, x1]) {
    for (const s of [-1, 1]) wall(into.white, [x + s * 0.004, z0], [x + s * 0.004, z1], y0, y1, [x + s, (z0 + z1) / 2], holes, 0.6);
  }
  plate(into.white, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, -1);
  cube(into.dark, 0.1, 0.02, long, (x0 + x1) / 2, y0 - 0.01, (z0 + z1) / 2);
  for (let z = z0 + 0.3; z < z1; z += 1.2) cube(into.rib, x1 - x0 + 0.06, TOP - y1, 0.06, (x0 + x1) / 2, (TOP + y1) / 2, z);
}

// The padded cove where the berth wall meets the ceiling (37, 38): a quarter round of quilting along
// z, from the far wall to short of the ladder's hatch, and its end.
function cove(into, r = 0.42, z0 = B.z[0], z1 = 0.4, steps = 8) {
  const p = (t, z) => [X0 + r * Math.sin(t), TOP - r * Math.cos(t), z];
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [(i / steps) * (PI / 2), ((i + 1) / steps) * (PI / 2)];
    const mid = (a + b) / 2;
    quad(into, [p(a, z0), p(b, z0), p(b, z1), p(a, z1)], [Math.sin(mid), -Math.cos(mid), 0], [[z0, a * r], [z0, b * r], [z1, b * r], [z1, a * r]]);
    quad(into, [[X0, TOP, z1], p(a, z1), p(b, z1), [X0, TOP, z1]], [0, 0, 1]);
  }
}

// The wheel hatch on the far wall (37): its frame, the dished leaf, four padded lobes round a hub,
// the handle under it, the plate at its top.
function wheel(into, faces) {
  const [wx, wy, wz] = LAYOUT.wheel.at;
  const r = LAYOUT.wheel.r;
  const f = wz + 0.05;
  ring(into.white, [wx, wy, f], [0, 0, 1], r - 0.12, r, 36);
  band(into.white, [wx, wy, wz], [wx, wy, f], r, { inward: false, sides: 36 });
  band(into.rib, [wx, wy, f], [wx, wy, wz + 0.02], r - 0.12, { sides: 36 });
  disc(into.white, [wx, wy, wz + 0.025], [0, 0, 1], r - 0.12, 36);
  ring(into.rib, [wx, wy, wz + 0.03], [0, 0, 1], r - 0.32, r - 0.29, 36);
  for (let i = 0; i < 4; i += 1) {
    const a = PI / 4 + (i * PI) / 2;
    const c = [wx + 0.25 * Math.cos(a), wy + 0.25 * Math.sin(a), wz + 0.055];
    block(into.white, c, [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [0.11, 0.09, 0.03]);
  }
  rod(into.white, [wx, wy, wz + 0.02], [wx, wy, wz + 0.11], 0.1, 16);
  disc(into.rib, [wx, wy, wz + 0.11], [0, 0, 1], 0.1, 16);
  rod(into.steel, [wx, wy - 0.16, wz + 0.09], [wx, wy - 0.3, wz + 0.09], 0.016, 6);
  for (const y of [wy - 0.16, wy - 0.3]) rod(into.steel, [wx, y, wz + 0.03], [wx, y, wz + 0.09], 0.012, 5);
  face(faces, [wx - 0.07, wy + 0.4, wz + 0.032], [1, 0, 0], [0, 1, 0], 0.16, 0.055, AT.plaque);
}

///////////////
// The room
///////////////

export function build({ zones }) {
  const zone = zones.dorm;
  const mats = surfaces();
  const mine = local();
  const into = { white: bin(), ceiling: bin(), dark: bin(), rib: bin(), steel: bin(), blue: bin(), red: bin(), seat: bin(), desk: bin(), lamp: bin() };
  const quilt = bin();
  const floor = bin();
  const faces = bin();
  const words = bin();
  const hole = circle(HATCH.r, 28, [HATCH.x, HATCH.z]);
  const box = [[B.x[0], B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [B.x[0], B.z[1]]];
  const mid = (B.z[0] + B.z[1]) / 2;
  const length = B.z[1] - B.z[0];

  // The padded floor with the hatch down cut in it, its blue ring; the two floor rails along z; the
  // blue tie-down straps across it.
  plate(floor, box, Y, 1, [hole]);
  floorRing(into.blue, [HATCH.x, HATCH.z], Y + 0.004, HATCH.r, HATCH.r + 0.1, 1, { bolts: 12, boltInto: into.steel });
  for (const x of [0.15, 0.6]) {
    cube(into.steel, 0.05, 0.02, length, x, Y + 0.01, mid, ['-v']);
    cube(into.dark, 0.012, 0.004, length, x, Y + 0.022, mid, ['-v']);
  }
  for (const [a, b] of [[[-1.25, -0.35], [-0.1, 0.05]], [[-0.2, -3.2], [1.1, -2.85]], [[-1.2, -4.0], [-0.05, -3.25]]]) {
    const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
    block(into.blue, [(a[0] + b[0]) / 2, Y + 0.003, (a[1] + b[1]) / 2], [along, [0, 1, 0], [-along[2], 0, along[0]]], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.002, 0.022], ['-v']);
  }

  // The quilted ceiling with the hatch up cut in it, ringed in blue with its toothed lip, a red line
  // and FWD stencilled twice (43); the dark rails along it, the stepped soffit along the +x wall, the
  // light panels over the lamps.
  plate(quilt, box, TOP, -1, [hole]);
  floorRing(into.blue, [HATCH.x, HATCH.z], TOP - 0.004, HATCH.r, HATCH.r + 0.24, -1);
  floorRing(into.red, [HATCH.x, HATCH.z], TOP - 0.006, HATCH.r + 0.19, HATCH.r + 0.2, -1);
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * TAU;
    block(into.rib, [HATCH.x + (HATCH.r - 0.012) * Math.sin(a), TOP + 0.05, HATCH.z + (HATCH.r - 0.012) * Math.cos(a)], [[Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [Math.cos(a), 0, -Math.sin(a)]], [0.012, 0.05, 0.012]);
  }
  for (const a of [1.2 * PI, 0.2 * PI]) {
    const out = [Math.sin(a), 0, Math.cos(a)];
    const c = [HATCH.x + 0.62 * out[0], TOP - 0.008, HATCH.z + 0.62 * out[2]];
    face(words, c, cross(out, [0, -1, 0]), out, 0.2, 0.075, [0, 0, ATLAS[0], ATLAS[1]]);
  }
  for (const x of [0.5, 0.95]) {
    cube(into.dark, 0.06, 0.03, length, x, TOP - 0.015, mid, ['+v']);
    cube(into.rib, 0.02, 0.031, length, x, TOP - 0.016, mid, ['+v']);
  }
  plate(into.white, [[1.12, B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [1.12, B.z[1]]], 15.48, -1);
  wall(into.white, [1.12, B.z[0]], [1.12, B.z[1]], 15.48, TOP, [0, 0]);
  const lamps = [...LAYOUT.lamps.dorm, [0.2, -4.0]];
  for (const [x, z] of lamps) quad(into.lamp, [[x - 0.12, TOP - 0.005, z - 0.35], [x + 0.12, TOP - 0.005, z - 0.35], [x + 0.12, TOP - 0.005, z + 0.35], [x - 0.12, TOP - 0.005, z + 0.35]], [0, -1, 0]);

  // The quilted walls, the three berths cut in the -x wall; the padded cove over them.
  const { berth: R } = LAYOUT;
  const lining = bin();
  room(lining, B, Y, TOP, { '-x': LAYOUT.berths.map(({ z }) => roundHole(z, R.y, R.r)) });
  mesh(zone, lining, mats.quilt, 'hm-dorm-lining');
  cove(quilt);

  // The berths: a white surround on the -x wall with a ledge over it, each berth's ring, tube and
  // back, its display over it; a bed in each, Yao's and Ilyukhina's pushed home, Grace's out on its
  // rails.
  const [s0, s1] = [B.z[0] + 0.15, 0.05];
  wall(into.white, [X0 + 0.03, s1], [X0 + 0.03, s0], Y + 0.12, R.y + R.r + 0.12, [0, 0], LAYOUT.berths.map(({ z }) => roundHole(s1 - z, R.y, R.r + 0.07, 32)));
  cube(into.white, 0.05, 0.04, s1 - s0, X0 + 0.025, R.y + R.r + 0.14, (s0 + s1) / 2);
  for (const { name, z } of LAYOUT.berths) {
    berth(into, z);
    bed(into, faces, z, name === 'GRACE' ? LAYOUT.bed.out : X0 - 0.06);
    if (name !== 'GRACE') face(faces, [X0 + 0.016, SHOW.y, z], [0, 0, -1], [0, 1, 0], SHOW.w, SHOW.h, AT[name.toLowerCase()]);
    cube(into.white, 0.02, SHOW.h + 0.04, SHOW.w + 0.04, X0 + 0.002, SHOW.y, z);
  }
  const coma = sign(zone, SHOW.w, SHOW.h, (pen, w, h) => comaFace(pen, w, h, 'live'), { x: X0 + 0.018, y: SHOW.y, z: G.z, ry: PI / 2, ppm: 640, fog: false });
  coma.name = 'hm-coma-screen';

  // The robot: its lattice beam, the arm holding Grace's bed, its boxy unit with lamps in the far
  // corner (the plan's unit block): a cabinet, a dark seam, the head box over it with its lamps.
  truss(into);
  arm(into, faces);
  const U = { x: [X0, -0.88], z: [B.z[0], -4.08] };
  const head = { x: [X0 + 0.01, -0.93], z: [B.z[0], -4.11], y: [Y + 0.76, Y + 1.2] };
  cube(into.white, U.x[1] - U.x[0], 0.72, U.z[1] - U.z[0], (U.x[0] + U.x[1]) / 2, Y + 0.36, (U.z[0] + U.z[1]) / 2);
  cube(into.dark, U.x[1] - U.x[0] - 0.02, 0.04, U.z[1] - U.z[0] - 0.02, (U.x[0] + U.x[1]) / 2, Y + 0.74, (U.z[0] + U.z[1]) / 2);
  cube(into.white, head.x[1] - head.x[0], head.y[1] - head.y[0], head.z[1] - head.z[0], (head.x[0] + head.x[1]) / 2, (head.y[0] + head.y[1]) / 2, (head.z[0] + head.z[1]) / 2);
  face(faces, [(head.x[0] + head.x[1]) / 2, (head.y[0] + head.y[1]) / 2, head.z[1] + 0.002], [1, 0, 0], [0, 1, 0], 0.5, 0.375, AT.unit);
  for (let k = 0; k < 3; k += 1) cube(into.rib, 0.01, 0.5, 0.05, U.x[1] + 0.004, Y + 0.38, U.z[0] + 0.12 + k * 0.14);
  cube(into.red, 0.012, 0.06, 0.24, head.x[1] + 0.005, Y + 1.1, (head.z[0] + head.z[1]) / 2);

  // The far wall: the wheel hatch, the small panel beside it, the blue pipe across it and on along
  // the +x wall.
  wheel(into, faces);
  cube(into.white, 0.26, 0.2, 0.04, -0.62, 14.42, B.z[0] + 0.02);
  face(faces, [-0.62, 14.42, B.z[0] + 0.041], [1, 0, 0], [0, 1, 0], 0.24, 0.15, AT.panel);
  pipe(into.blue, [[X0, 15.1, B.z[0] + 0.03], [B.x[1] - 0.03, 15.1, B.z[0] + 0.03], [B.x[1] - 0.03, 15.1, -0.1]], 0.016, 6);
  for (let x = -1.2; x < 1.5; x += 0.6) cube(into.rib, 0.03, 0.05, 0.03, x, 15.1, B.z[0] + 0.015);

  // The +x wall (40): a rack of stowed white bags behind dark cords, the bay's monitor.
  for (let z = -3.75; z < -0.6; z += 0.75) {
    for (const [y, h] of [[13.62, 0.48], [14.24, 0.42]]) {
      const lean = 0.12 + 0.04 * hash(Math.round(z * 10) + y);
      cube(into.white, lean, h, 0.62, B.x[1] - lean / 2, y, z);
    }
  }
  for (let z = -3.95; z < -0.3; z += 0.25) rod(into.dark, [1.44, Y + 0.1, z], [1.44, 15.4, z + 0.04], 0.008, 4);
  for (const y of [13.32, 13.95, 14.55]) cube(into.rib, 0.03, 0.03, 3.4, 1.47, y, -2.15);
  cube(into.dark, 0.03, 0.42, 0.64, B.x[1] - 0.015, 14.95, 0.3);
  face(faces, [B.x[1] - 0.032, 14.95, 0.3], [0, 0, 1], [0, 1, 0], 0.6, 0.375, AT.camera);

  // The ladder (41): blue rails on grey channels down the +z wall, rungs between, blue straps; up
  // through the tube to the lab's floor.
  ladder(into.blue, into.steel, Y, DECKS.lab, { wall: B.z[1] });
  for (const dx of [-LAYOUT.ladder.rails, LAYOUT.ladder.rails]) cube(into.rib, 0.06, TOP - Y, 0.04, HATCH.x + dx, (Y + TOP) / 2, B.z[1] - 0.02);
  for (const [a, b] of [[[-0.35, 14.95, 1.73], [-0.2, 14.15, 1.88]], [[-0.85, 14.6, 1.73], [-1.0, 13.85, 1.88]], [[-0.85, 15.45, 1.76], [-0.35, 15.25, 1.76]]]) beam(into.blue, a, b, 0.04, 0.006, [0, 0, 1]);
  hatchTube(into.desk, into.rib, DECKS.lab);

  meshes(zone, into, mats, 'dorm');
  mesh(zone, quilt, mats.quilt, 'hm-dorm-quilt');
  mesh(zone, floor, mine.pad, 'hm-dorm-floor');
  mesh(zone, faces, mine.faces, 'hm-dorm-faces');
  mesh(zone, words, mine.fwd, 'hm-dorm-fwd');

  // What the controls are worked by.
  hitBox(zone, 'hm-coma', 0.1, SHOW.h + 0.06, SHOW.w + 0.06, X0 + 0.05, SHOW.y, G.z);
  hitBox(zone, 'hm-bed-grace', 1.2, 0.3, LAYOUT.bed.wide, LAYOUT.bed.out - 0.5, LAYOUT.bed.top, G.z);
  hitBox(zone, 'hm-ladder-dorm-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);
  hitBox(zone, 'hm-well-dorm', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);

  // The three clinical lamps under the ceiling.
  for (const [x, z] of lamps) lamp(zone, [x, TOP - 0.12, z], LAMPS.clinic, { power: 3.6, distance: 6, lens: false });
  return { coma: { word: 'live', k: 0, screen: coma } };
}

// Grace's monitor redrawn for what it says now, only when that changes.
function showComa(coma, word) {
  if (!coma?.screen || coma.drawn === word) return;
  const map = coma.screen.material.map;
  const canvas = map.image;
  comaFace(canvas.getContext('2d'), canvas.width, canvas.height, word);
  map.needsUpdate = true;
  coma.drawn = word;
}

export const controls = [
  {
    id: 'coma',
    part: 'hm-coma',
    kind: 'monitor',
    label: "Grace's monitor: the coma check",
    seconds: 1.6,
    move(p, own, state) {
      if (!own?.coma) return;
      own.coma.word = state.on ? 'ask' : 'pass';
      own.coma.k = state.on ? p : 1 - p;
      showComa(own.coma, own.coma.word);
    },
  },
  {
    id: 'bed',
    part: 'hm-bed-grace',
    kind: 'bed',
    act: 'sit',
    label: "Grace's bed: lie down",
    seat: { eye: BED.eye, look: BED.look, stand: BED.stand },
  },
  { id: 'ladder-up-lab', part: 'hm-ladder-dorm-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the lab', to: LADDER(DECKS.dorm, DECKS.lab).up },
  { id: 'ladder-down-observation', part: 'hm-well-dorm', kind: 'ladder', act: 'go', label: 'Ladder: down to the observation room', to: LADDER(DECKS.observation, DECKS.dorm).down },
];

export function idle() {}

export function cockpit() {
  return {};
}
