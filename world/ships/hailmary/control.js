// The control room, at the top of the stack, where the Hail Mary is flown from, as the film has it
// (19 to 27): a horizontal drum on the airlock's axis. Console cases stand proud of the drum
// at varied depths between bolted ring frames, with amber-white key banks, smaller cyan displays,
// and rows of toggles and warning lamps. A boxy monitor hangs on a cabled arm from the overhead. The
// round inner hatch from the airlock is in its +z end, a ring of panels round its dark bolted ring
// (lift.js builds the ring and its leaf). The pilot's chair stands in the middle facing the main
// bank at its -z end: dark and high-backed, an orange harness, on an articulated scissor mount that
// tilts it (21, 22), the joystick on its right arm (26). Rocky's faceted xenonite pod on its mount
// beside it (23), and over the pod, on an arm, the round port at the pilot's right hand (22).
//
// The bank puts the tall NAVIGATION screen beside the stacked READY and range charts, with the
// forward camera and attitude scales to the right. The sloped desk carries the course keys, the
// aft camera and the two POWER TRANSFER panels. MISSION is set into the -x console wall.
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
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, drum, annulus, floorRing, pod, hitBox, lamp, titled, mission, twinScreen, holdScreen, circle, unit, hash, SCREEN, LAMPS, MONO } from './kit.js';
import { rocky } from './lab.js';
import { AWAY, SPACING, beetleStates } from './beetle.js';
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

const FOOT = Math.acos((AX - Y) / R);                              // the drum's bearing where it meets the floor
const WALL = 2.3;                                                  // and where its walls give way to the overhead
const BANK = LAYOUT.bank.z + LAYOUT.bank.deep;                     // the bank's face
const TOP = LAYOUT.bank.top;                                       // the bank's top and the end wall over it
const RINGS = [BANK + 0.035, -0.6, 0.25, 1.1, 1.9, 2.55];          // the ring frames along the drum
const RING = { wide: 0.07, deep: 0.085 };                          // their section
const END = DRUM.z[1] - 0.06;                                      // the wall just inside the hatch's ring
const DESK = { front: -1.1, low: 20.42, high: 20.7, half: 1.25 };  // the flight console's sloped top
const BEETLES = ['JOHN', 'PAUL', 'GEORGE', 'RINGO'];
const SPIN = 9;                                                    // seconds the centrifuge takes to spin up
const HOLD = { berth: 8, flight: 15 };                             // pictures a second on the berth and in motion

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
function cap(into, c, n, r, least = 8) {
  const sides = Math.max(least, r >= 0.015 ? 24 : r >= 0.008 ? 14 : 8);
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

// A triangle or a four-cornered piece with a normal of its own at every corner, so the light rolls
// across it, wound to face `facing`.
function facet(into, points, normals, facing) {
  const out = dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), facing) >= 0;
  const order = points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3];
  if (!out) order.reverse();
  for (const k of order) {
    into.position.push(...points[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0, 0);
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
const MIX = ['amber', 'switch', 'crt', 'switch', 'amber', 'mixed', 'cyan', 'white', 'amber', 'blank'];
const kindOf = (k) => {
  if (k >= CELL.amber && k < CELL.skirt) return k % 2 ? 'crt' : 'amber';
  if (k >= CELL.skirt && k < CELL.lamp) return 'skirt';
  return ['lamp', 'keyboard', 'course', 'blank'][k - CELL.lamp] ?? MIX[Math.floor(hash(k * 3 + 1) * MIX.length)];
};

// The fall of a lamp's light across the lens in front of it: full in the middle, dying to its edges.
function falloff(pen, x, y, w, h, deep = 0.5) {
  const [cx, cy] = [x + w * 0.5, y + h * 0.46];
  const shade = pen.createRadialGradient(cx, cy, Math.min(w, h) * 0.12, cx, cy, Math.hypot(w, h) * 0.56);
  shade.addColorStop(0, 'rgba(24,10,2,0)');
  shade.addColorStop(1, `rgba(24,10,2,${deep})`);
  pen.fillStyle = shade;
  pen.fillRect(x, y, w, h);
}

// Where the toggles and the lamps of a 'switch' panel stand across its face, and how far down it.
const SWITCH = { at: (i) => (16 + (i * (ATLAS.w - 32)) / 6) / ATLAS.w + 0.03, toggle: 0.49, lamp: 0.78 };

// A row of `n` small keys, lit or dark, across x0 to x1 at y.
function keyRow(pen, x0, x1, y, kh, n, k, lit = '#FFE2A8') {
  const kw = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) {
    const left = x0 + i * kw;
    const on = hash(k * 7 + i) > 0.37;
    pen.fillStyle = '#080807';
    pen.fillRect(left + 1, y - 1, kw - 2, kh + 2);
    pen.fillStyle = on ? '#9C7447' : '#262625';
    pen.fillRect(left + 2, y, kw - 4, kh);
    pen.fillStyle = on ? lit : '#3B3932';
    pen.fillRect(left + 3, y + 1, kw - 6, kh * 0.76);
    if (on) falloff(pen, left + 3, y + 1, kw - 6, kh * 0.76);
  }
}

// Panel k's face in its cell: a dark bezel, and on it what its kind holds.
function face(pen, x, y, w, h, k) {
  const r = (i) => hash(k * 31 + i);
  pen.fillStyle = '#0A0C0E';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#151819';
  pen.fillRect(x + 4, y + 4, w - 8, h - 8);
  pen.strokeStyle = '#44443D';
  pen.lineWidth = 1;
  pen.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  for (const dx of [8, w - 8]) {
    for (const dy of [8, h - 8]) {
      pen.fillStyle = '#645E51';
      pen.fillRect(x + dx - 2, y + dy - 2, 4, 4);
    }
  }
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
    const split = k % 3 === 0 ? 0.7 : 0.57;
    const cols = 5 + Math.floor(r(0) * 4);
    const rows = 3 + Math.floor(r(1) * 3);
    const lit = kind === 'amber' ? '#FFE0AA' : '#E1DFCE';
    for (let j = 0; j < rows; j += 1) {
      const dy = (h - 36) / rows;
      keyRow(pen, x + 13, x + w * split, y + 16 + j * dy, dy * 0.63, cols, k + j, lit);
    }
    for (let j = 0; j < 2; j += 1) {
      keyRow(pen, x + w * split + 8, x + w - 12, y + 19 + j * (h * 0.15), h * 0.10, 3, k + j + 12, '#F3BC78');
    }
    for (let j = 0; j < 3; j += 1) {
      const sx = x + w * (split + 0.11) + j * w * 0.07;
      pen.strokeStyle = '#BA9365';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(sx, y + h * 0.67, h * 0.053, 0, TAU);
      pen.stroke();
      pen.fillStyle = '#5C5343';
      pen.fillRect(sx - 4, y + h * 0.84, 8, 3);
    }
  } else if (kind === 'mixed') {
    // A small cyan data screen at the left, two columns of amber keys at the right.
    pen.fillStyle = '#1B313A';
    pen.fillRect(x + 10, y + 12, w * 0.5, h - 24);
    pen.fillStyle = '#739DA7';
    for (let j = 0; j < 6; j += 1) pen.fillRect(x + 16, y + 18 + j * ((h - 36) / 6), (w * 0.5 - 14) * (0.35 + 0.55 * hash(k * 5 + j)), Math.max(2, h * 0.03));
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        pen.fillStyle = r(20 + i * 4 + j) > 0.25 ? '#FFD58A' : '#4E3A1E';
        pen.fillRect(x + w * (0.62 + i * 0.17), y + 14 + j * ((h - 28) / 4), w * 0.13, (h - 28) / 4 - 6);
        falloff(pen, x + w * (0.62 + i * 0.17), y + 14 + j * ((h - 28) / 4), w * 0.13, (h - 28) / 4 - 6);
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
  } else if (kind === 'switch') {
    // A white lit caption, a row of toggles, and red, amber and green lamps.
    pen.fillStyle = '#E8E4D8';
    pen.fillRect(x + 12, y + 12, w * 0.6, h * 0.12);
    falloff(pen, x + 12, y + 12, w * 0.6, h * 0.12, 0.45);
    pen.fillStyle = '#3A3830';
    pen.fillRect(x + 18, y + 12 + h * 0.04, w * 0.4, h * 0.04);
    for (let i = 0; i < 6; i += 1) {
      const tx = x + 16 + i * ((w - 32) / 6);
      pen.fillStyle = '#0B0C0E';
      pen.fillRect(tx, y + h * 0.36, w * 0.06, h * 0.26);
      pen.fillStyle = ['#FF4A36', '#FFB627', '#6DFFA8', '#3A1210'][Math.floor(r(40 + i) * 4)];
      pen.beginPath();
      pen.arc(tx + w * 0.03, y + h * SWITCH.lamp, h * 0.05, 0, TAU);
      pen.fill();
      const lens = pen.createRadialGradient(tx + w * 0.03, y + h * SWITCH.lamp, h * 0.008, tx + w * 0.03, y + h * SWITCH.lamp, h * 0.055);
      lens.addColorStop(0, 'rgba(255,246,224,0.45)');
      lens.addColorStop(0.4, 'rgba(255,246,224,0)');
      lens.addColorStop(1, 'rgba(8,4,2,0.6)');
      pen.fillStyle = lens;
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
    falloff(pen, x + w * 0.78, y + h * 0.3, w * 0.08, h * 0.08);
    pen.fillStyle = r(2) > 0.5 ? '#FF4A36' : '#6FE3F2';
    pen.fillRect(x + w * 0.78, y + h * 0.55, w * 0.08, h * 0.08);
    falloff(pen, x + w * 0.78, y + h * 0.55, w * 0.08, h * 0.08);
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
    pen.fillStyle = '#292B28';
    pen.fillRect(x + 15, y + 20, w * 0.49, h - 40);
    for (let j = 0; j < 8; j += 1) {
      pen.fillStyle = '#090B0C';
      pen.fillRect(x + 19, y + 25 + j * ((h - 48) / 8), w * 0.45, 4);
    }
    for (let j = 0; j < 3; j += 1) keyRow(pen, x + w * 0.60, x + w - 15, y + 26 + j * h * 0.23, h * 0.10, 4, k + j, '#8D7350');
  }
}

// The panels' faces: enamel the colour of the consoles that takes the room's light, and on it the
// picture every face is a cell of, giving only the light of its keys, lamps and screens, each key
// and slot standing in relief. Made once.
let panelFaces = null;
function panelMaterial() {
  if (panelFaces) return panelFaces;
  const lit = canvasTex(ATLAS.cols * ATLAS.w, ATLAS.rows * ATLAS.h, (pen) => {
    for (let k = 0; k < ATLAS.cols * ATLAS.rows; k += 1) face(pen, (k % ATLAS.cols) * ATLAS.w, Math.floor(k / ATLAS.cols) * ATLAS.h, ATLAS.w, ATLAS.h, k);
  });
  panelFaces = new THREE.MeshStandardMaterial({ color: '#181A1C', roughness: 0.5, metalness: 0.15, emissive: '#E6DBCC', emissiveMap: lit, toneMapped: false, fog: false });
  const keys = relief(lit.image, { strength: 3 });
  if (keys) panelFaces.normalMap = keys;
  return wear(panelFaces, { ...USED, set: 'plastic', setScale: 0.6, setStrength: [0.9, 1.6, 1.4], mirror: 0.2 });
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

// A moulded panel: its face of cell k (or plain, in `edge`, when k is null) through four `corners`
// looking along n, its edges rolled over into sides that run back to the four corners of `back`. Gives
// the corners its face is drawn between.
function moulded(faces, edge, corners, back, n, k) {
  const side = corners.map((p, i) => sub(corners[(i + 1) % 4], p));
  const long = side.map((v) => Math.hypot(...v));
  const deep = corners.map((p, i) => sub(back[i], p));
  const r = Math.min(0.011, 0.3 * Math.min(...long), 0.6 * Math.min(...deep.map((v) => Math.hypot(...v))));
  const inner = corners.map((p, i) => add(add(p, unit(side[i]), r), unit(side[(i + 3) % 4]), -r));
  const under = corners.map((p, i) => add(p, unit(deep[i]), r));
  if (k === null) quad(edge, inner, n);
  else quad(faces, inner, n, cell(k));
  const middle = add(corners[0], sub(corners[2], corners[0]), 0.5);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const across = unit(cross(side[i], deep[i]));
    const out = dot(across, sub(corners[i], middle)) >= 0 ? across : across.map((v) => -v);
    facet(edge, [inner[i], inner[j], under[j], under[i]], [n, n, out, out], add(n, out));
    facet(edge, [under[i], under[j], back[j], back[i]], [out, out, out, out], out);
  }
  return inner;
}

// A panel on the drum from bearing a0 to a1 and from z0 to z1, standing `d` proud of it: its face of
// cell k (or plain when k is null), turned so it reads upright and left to right to an eye on the
// axis, and its sides back into the drum.
function drumPanel(faces, edge, a0, a1, z0, z1, d, k) {
  const mid = (a0 + a1) / 2;
  const inward = [-Math.sin(mid), Math.cos(mid), 0];
  const at = (r) => (mid < PI
    ? [onDrum(a0, r, z0), onDrum(a0, r, z1), onDrum(a1, r, z1), onDrum(a1, r, z0)]
    : [onDrum(a1, r, z1), onDrum(a1, r, z0), onDrum(a0, r, z0), onDrum(a0, r, z1)]);
  return moulded(faces, edge, at(R - d), at(R + 0.01), inward, k);
}

// What stands off a 'switch' panel's face: six toggles thrown up or down in their slots, and under
// them six domed lamps, each showing the lamp drawn beneath it. The toggles stand `reach` out of it.
function switchgear(faces, steel, corners, n, k, reach = 0.017) {
  if (k === null || kindOf(k) !== 'switch') return;
  // The face is drawn as two triangles, so a point of its picture is found on the one it falls in.
  const [low, right, top, left] = [[0, 1], [1, 2], [3, 2], [0, 3]].map(([a, b]) => sub(corners[b], corners[a]));
  const at = (u, w) => (u >= w ? add(add(corners[0], low, u), right, w) : add(add(corners[0], left, w), top, u));
  const [across, rise] = [unit(low), unit(left)];
  // A cell is cut a little inside its edges (cell, above): from the drawing's fractions to the face's.
  const inset = (v, size) => (v * size - 3) / (size - 6);
  const [toggles, lamps] = [SWITCH.toggle, SWITCH.lamp].map((v) => 1 - inset(v, ATLAS.h));
  const [[u0, v0], , [u1, v1]] = cell(k);
  const wide = Math.hypot(...low) * (1 - lamps) + Math.hypot(...top) * lamps;
  const tall = Math.hypot(...left);
  const r = Math.min(0.033 * wide, 0.052 * tall);
  const sides = 12;
  for (let i = 0; i < 6; i += 1) {
    const u = inset(SWITCH.at(i), ATLAS.w);
    const pivot = at(u, toggles);
    const tip = add(add(pivot, n, reach), rise, hash(k * 31 + 30 + i) > 0.5 ? 0.009 : -0.009);
    rod(steel, pivot, tip, 0.0042, 8);
    cap(steel, tip, n, 0.0042);
    const middle = at(u, lamps);
    const point = (ring, j) => {
      const [out, lift] = [Math.cos((ring * PI) / 4), Math.sin((ring * PI) / 4)];
      const [c, s] = [Math.cos((j / sides) * TAU), Math.sin((j / sides) * TAU)];
      const flat = add(across.map((v) => v * c), rise, s);
      return {
        p: add(add(middle, flat, r * out), n, r * 0.7 * lift),
        n: unit(add(flat.map((v) => v * out * 0.7), n, lift + 0.05)),
        uv: [u0 + (u1 - u0) * (u + (r * out * c) / wide), v0 + (v1 - v0) * (lamps + (r * out * s) / tall)],
      };
    };
    for (let ring = 0; ring < 2; ring += 1) {
      for (let j = 0; j < sides; j += 1) {
        const [a, b, c, d] = [point(ring, j), point(ring, j + 1), point(ring + 1, j + 1), point(ring + 1, j)];
        for (const q of ring ? [a, b, c] : [a, b, c, a, c, d]) {
          faces.position.push(...q.p);
          faces.normal.push(...q.n);
          faces.uv.push(...q.uv);
        }
      }
    }
  }
}

// A flat panel `w` by `h` about c, with `right` and `up` along its face, standing `d` proud of the
// surface it is set on: its face of cell k (plain when null) and its four sides.
function flatPanel(faces, edge, c, right, up, w, h, d, k) {
  const n = cross(right, up);
  const at = (lift) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(add(c, right, i * (w / 2)), up, j * (h / 2)), n, lift));
  return moulded(faces, edge, at(d), at(-0.01), n, k);
}

// On the bank's face (or the end wall over it): square to the room, facing +z, from x0 to x1 and
// y0 to y1.
const RIGHT = [1, 0, 0];
const UP = [0, 1, 0];
const bankPanel = (faces, edge, x0, x1, y0, y1, d, k, z = BANK) => flatPanel(faces, edge, [(x0 + x1) / 2, (y0 + y1) / 2, z], RIGHT, UP, x1 - x0, y1 - y0, d, k);

const PILOT_BANK = {
  nav: { at: [-0.76, 21.09, BANK + 0.105], size: [0.57, 0.65] },
  ready: { at: [-0.205, 21.27, BANK + 0.115], size: [0.41, 0.274] },
  range: { at: [-0.205, 20.91, BANK + 0.115], size: [0.41, 0.274] },
  forward: { at: [0.39, 21.08, BANK + 0.096], size: [0.62, 0.56] },
  scales: { at: [1.006, 21.08, BANK + 0.085], size: [0.445, 0.56] },
};

function displayHousing(into, { at: [x, y, z], size: [w, h] }, keys = 8) {
  const pad = 0.027;
  const outer = w + pad * 2;
  const depth = z - BANK + 0.01;
  cube(into.dark, outer, h + 0.067, depth, x, y - 0.009, BANK + depth * 0.5 - 0.017);
  for (const side of [-1, 1]) {
    cube(into.bezel, pad, h + 0.024, 0.045, x + side * (w + pad) * 0.5, y, z - 0.010);
    cube(into.mount, w, 0.014, 0.048, x, y + side * (h + 0.014) * 0.5, z - 0.01);
    for (const end of [-1, 1]) {
      cap(into.steel, [x + side * (w / 2 + 0.013), y + end * (h / 2 - 0.013), z + 0.013], [0, 0, 1], 0.004, 6);
    }
  }
  const step = (w - 0.026) / keys;
  for (let i = 0; i < keys; i += 1) {
    cube(i % 3 === 0 ? into.warmKey : into.mount, step * 0.53, 0.014, 0.013, x - w * 0.5 + 0.013 + (i + 0.5) * step, y - h / 2 - 0.020, z);
  }
}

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
function liningPanels(faces, into) {
  const bays = RINGS.slice(1).map((z, i) => [RINGS[i] + RING.wide / 2 + 0.012, z - RING.wide / 2 - 0.012]);
  const [mx, my, mz] = LAYOUT.monitor;
  const lampZ = LAYOUT.lamps.control[1][1];
  let seed = 0;
  for (const row of drumRows()) {
    for (const [z0, z1] of bays) {
      seed += 1;
      const n = row.skirt ? 2 : 2 + Math.floor(hash(seed * 3.7) * 2);
      const step = (z1 - z0 + 0.012) / n;
      for (let i = 0; i < n; i += 1) {
        const [za, zb] = [z0 + i * step, z0 + (i + 1) * step - 0.012];
        const mid = onDrum((row.a0 + row.a1) / 2, R, (za + zb) / 2);
        if (mid[0] < mx + 0.2 && Math.abs(mid[1] - my) < 0.4 && Math.abs(mid[2] - mz) < 0.45) continue;
        const top = Math.abs((row.a0 + row.a1) / 2 - PI) < 0.2;
        const k = top && lampZ > za && lampZ < zb ? CELL.lamp : row.skirt ? CELL.skirt + ((seed + i) % 4) : Math.floor(hash(seed * 5.3 + i * 1.7) * CELL.amber);
        const want = row.skirt || k === CELL.lamp ? 0.03 : 0.045 + 0.121 * hash(seed * 13.1 + i);
        const clears = (d) => [row.a0, row.a1].every((a) => [za, zb].every((z) => leafGap(onDrum(a, R - d, z)) > 0.02));
        const d = [want, 0.04, 0.02, 0.008].find((v) => v <= want && clears(v));
        if (d === undefined) continue;
        const edge = (seed + i) % 5 === 0 ? into.mount : into.bezel;
        const front = drumPanel(faces, edge, row.a0, row.a1, za, zb, d, k);
        if (!row.skirt && k !== CELL.lamp && hash(seed * 7.9 + i) > 0.62 && d === want && clears(d + 0.035)) {
          const lip = 0.016;
          const [ha, hb] = row.a0 < PI ? [row.a1 - lip, row.a1] : [row.a0, row.a0 + lip];
          drumPanel(faces, into.mount, ha, hb, za, zb, d + 0.035, null);
        }
        const a = (row.a0 + row.a1) / 2;
        switchgear(faces, into.steel, front, [-Math.sin(a), Math.cos(a), 0], k, clears(d + 0.024) ? 0.017 : 0.004);
      }
    }
  }
}

// The ring frames over the drum, each a deep box section curving from the floor up the wall, over
// and down the other side; made shallow where the open leaf stands close.
function ringFrames(into) {
  const sides = 84;
  const ease = 0.014;
  const inn = (t) => [-Math.sin(t), Math.cos(t), 0];
  for (const z of RINGS) {
    const [z0, z1] = [z - RING.wide / 2, z + RING.wide / 2];
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [FOOT + ((TAU - 2 * FOOT) * i) / sides, FOOT + ((TAU - 2 * FOOT) * (i + 1)) / sides];
      const clears = (d) => [a, b].every((t) => [z0, z1].every((zz) => leafGap(onDrum(t, R - d, zz)) > 0.02));
      const d = [RING.deep, 0.05, 0.03].find(clears) ?? 0.015;
      const r = R - d;
      const mid = (a + b) / 2;
      const strip = (heap, [ra, za], [rb, zb], na, nb) => {
        const lean = (t, [k, w]) => unit(add([0, 0, w], inn(t), k));
        facet(heap, [onDrum(a, ra, za), onDrum(b, ra, za), onDrum(b, rb, zb), onDrum(a, rb, zb)], [lean(a, na), lean(b, na), lean(b, nb), lean(a, nb)], add(lean(mid, na), lean(mid, nb)));
      };
      strip(into.mount, [r, z0 + ease], [r, z1 - ease], [1, 0], [1, 0]);
      for (const [zz, way] of [[z0, -1], [z1, 1]]) {
        if (way < 0 && z <= BANK + 0.1) continue;
        strip(into.mount, [r, zz - way * ease], [r + ease, zz], [1, 0], [0, way]);
        strip(into.bezel, [r + ease, zz], [R, zz], [0, way], [0, way]);
      }
      if (d === RING.deep && i % 4 === 1) cap(into.steel, onDrum(b, r - 0.004, z), inn(b), 0.006, 8);
    }
  }
}

// The +z end wall round the inner hatch's dark bolted ring (lift.js): the wall itself, a trim ring
// at the hatch's ring, and a ring of panels round it, each a sector, above the floor and clear of
// the open leaf.
function endWall(into, faces) {
  annulus(into.bezel, [0, AX], LAYOUT.inner.ring, R + 0.05, END, -1, 72);
  annulus(into.rib, [0, AX], LAYOUT.inner.ring, LAYOUT.inner.ring + 0.06, END - 0.004, -1, 72);
  const [r0, r1, d] = [LAYOUT.inner.ring + 0.08, R - 0.07, 0.022];
  const z = END - d;
  const p = (r, t, zz = z) => [r * Math.cos(t), AX + r * Math.sin(t), zz];
  const sides = 22;
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU + 0.01, ((i + 1) / sides) * TAU - 0.01];
    const corners = [p(r0, t0), p(r0, t1), p(r1, t1), p(r1, t0)];
    if (Math.min(...corners.map((c) => c[1])) < Y + 0.04 || corners.some((c) => leafGap(c) < 0.02)) continue;
    const k = Math.floor(hash(900 + i) * CELL.amber);
    const front = moulded(faces, into.bezel, corners, [p(r0, t0, END), p(r0, t1, END), p(r1, t1, END), p(r1, t0, END)], [0, 0, -1], k);
    switchgear(faces, into.steel, front, [0, 0, -1], k, corners.some((c) => leafGap(add(c, [0, 0, -0.024])) < 0.02) ? 0.004 : 0.017);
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

const TRACE = '#D2DEC6';
const DATA = '#A3B699';

function plotGlass(pen, w, h, green) {
  const wash = pen.createLinearGradient(0, 0, w * 0.35, h);
  wash.addColorStop(0, green ? '#172320' : '#101618');
  wash.addColorStop(0.72, green ? '#29392D' : '#172120');
  wash.addColorStop(1, green ? '#394932' : '#222B23');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 2; y < h; y += 4) pen.fillRect(0, y, w, 1);
}

function traceHull(pen, size) {
  const path = (points, close = false) => {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x * size, y * size);
    if (close) pen.closePath();
    pen.stroke();
  };
  pen.strokeStyle = TRACE;
  pen.lineWidth = Math.max(1, size * 0.011);
  for (const side of [-1, 1]) {
    const y = (v) => v * side;
    path([[-0.46, y(0.03)], [-0.32, y(0.105)], [-0.19, y(0.143)], [0.39, y(0.143)], [0.44, y(0.119)], [0.44, y(0.055)], [0.38, y(0.041)], [-0.2, y(0.04)], [-0.34, y(0.024)], [-0.46, y(0.014)]], true);
    path([[-0.45, y(0.027)], [-0.29, y(0.071)], [-0.15, y(0.102)], [0.43, y(0.102)]]);
    for (const x of [-0.21, -0.13, -0.045, 0.06, 0.22, 0.34, 0.40]) {
      path([[x, y(0.043)], [x + 0.012, y(0.098)], [x, y(0.141)]]);
    }
    path([[-0.36, y(0.067)], [-0.36, y(0.81)], [-0.29, y(0.81)], [-0.29, y(0.086)]], true);
    pen.lineWidth = Math.max(1, size * 0.004);
    for (let j = 2; j <= 19; j += 1) path([[-0.36, y(j * 0.041)], [-0.29, y(j * 0.041)]]);
    path([[-0.325, y(0.089)], [-0.325, y(0.81)]]);
    pen.lineWidth = Math.max(1, size * 0.011);
  }
  path([[-0.48, -0.011], [0.46, -0.031], [0.48, -0.018], [0.48, 0.018], [0.46, 0.031], [-0.48, 0.011]], true);
  for (const x of [-0.10, 0.02, 0.11, 0.18, 0.28, 0.38]) path([[x, -0.025], [x, 0.025]]);
}

// NAVIGATION, with the pale hull profile and the radiator crossbar in its own plotting grid.
function navFace(pen, w, h, { homeward = false, flash = false, green = false } = {}) {
  plotGlass(pen, w, h, green);
  const x0 = w * 0.15, x1 = w * 0.88, y0 = h * 0.055, y1 = h * 0.91;
  pen.strokeStyle = DATA;
  pen.lineWidth = Math.max(1, h * 0.004);
  pen.strokeRect(x0, y0, x1 - x0, y1 - y0);
  for (let i = 0; i <= 40; i += 1) {
    const x = x0 + (x1 - x0) * i / 40, tick = h * (i % 5 === 0 ? 0.021 : 0.009);
    line(pen, [x, y0], [x, y0 + tick]);
    line(pen, [x, y1], [x, y1 - tick]);
  }
  for (const fx of [0.32, 0.51, 0.70]) line(pen, [w * fx, y0], [w * fx, y1], [h * 0.009, h * 0.009]);
  for (const fy of [0.23, 0.47, 0.77]) line(pen, [x0, h * fy], [x1, h * fy], [h * 0.009, h * 0.009]);
  const target = homeward ? [w * 0.23, h * 0.19] : [w * 0.83, h * 0.11];
  pen.strokeStyle = '#D8CF73';
  line(pen, [w * 0.20, h * 0.84], target, [h * 0.009, h * 0.013]);
  line(pen, [x0, h * 0.69], [x1, h * 0.69], [h * 0.014, h * 0.009]);
  pen.beginPath();
  pen.arc(...target, h * 0.014, 0, TAU);
  pen.stroke();

  pen.save();
  pen.translate(w * 0.51, h * 0.49);
  pen.rotate(-0.13);
  traceHull(pen, w * 0.42);
  pen.restore();

  caption(pen, 'NAVIGATION', w * 0.18, h * 0.124, w * 0.24, h * 0.035, TRACE);
  caption(pen, 'HM.01', w * 0.18, h * 0.16, w * 0.12, h * 0.026, DATA);
  caption(pen, '154.0187', w * 0.83, h * 0.44, w * 0.14, h * 0.027, TRACE, 'right');
  caption(pen, '45.3321', w * 0.83, h * 0.51, w * 0.14, h * 0.027, DATA, 'right');
  caption(pen, 'NOM', w * 0.32, h * 0.823, w * 0.13, h * 0.027, TRACE);
  for (const [i, label] of ['8.11', '21.6', '48.0', '72.8'].entries()) {
    pen.strokeStyle = DATA;
    pen.strokeRect(w * 0.035, h * (0.38 + i * 0.065), w * 0.088, h * 0.042);
    caption(pen, label, w * 0.08, h * (0.413 + i * 0.065), w * 0.073, h * 0.025, TRACE, 'center');
  }
  for (const [i, label] of ['RCS', 'MAN', 'AUTO', 'ABORT'].entries()) {
    const y = h * (0.39 + i * 0.086);
    pen.fillStyle = i === 3 ? '#A83C22' : '#515E53';
    pen.fillRect(w * 0.903, y, w * 0.073, h * 0.05);
    caption(pen, label, w * 0.94, y + h * 0.035, w * 0.066, h * 0.024, TRACE, 'center');
  }
  pen.strokeStyle = flash ? SCREEN.amber : DATA;
  pen.strokeRect(w * 0.15, h * 0.926, w * 0.73, h * 0.053);
  caption(pen, homeward ? 'COURSE   SOL / HOME' : 'COURSE   TAU CETI      0.920 C', w * 0.165, h * 0.964, w * 0.69, h * 0.027, homeward ? SCREEN.amber : TRACE);
}

// The three attitude traces against the graduated range arc.
function scalesFace(pen, w, h, green = false) {
  plotGlass(pen, w, h, green);
  const y0 = h * 0.09, y1 = h * 0.88, cy = (y0 + y1) * 0.5, x0 = w * 0.225;
  const arcX = (y) => w * (0.92 - 0.115 * ((y - cy) / (cy - y0)) ** 2);
  pen.strokeStyle = DATA;
  pen.lineWidth = Math.max(1, h * 0.005);
  for (const x of [x0, w * 0.42, w * 0.60, w * 0.77]) line(pen, [x, y0], [x, y1], x === x0 ? null : [h * 0.012, h * 0.009]);
  for (const y of [h * 0.33, h * 0.63]) line(pen, [x0, y], [arcX(y), y], [h * 0.013, h * 0.012]);
  pen.strokeStyle = TRACE;
  pen.beginPath();
  pen.moveTo(arcX(y0), y0);
  pen.quadraticCurveTo(w * 1.035, cy, arcX(y1), y1);
  pen.stroke();
  for (let i = 0; i <= 16; i += 1) {
    const y = y0 + (y1 - y0) * i / 16, x = arcX(y);
    line(pen, [x, y], [x - w * (i % 4 === 0 ? 0.035 : 0.017), y]);
  }
  for (const [a, b, label] of [[0.36, 0.19, 'ALERT'], [0.482, 0.47, 'NOM'], [0.59, 0.76, 'ALERT']]) {
    line(pen, [x0, h * a], [arcX(h * b) - w * 0.035, h * b]);
    caption(pen, label, w * 0.76, h * (b - 0.017), w * 0.13, h * 0.047, TRACE, 'right');
  }
  pen.beginPath();
  pen.arc(w * 0.53, cy, h * 0.027, 0, TAU);
  pen.stroke();
  for (const [i, label] of ['ATT', 'TRIM', 'RCS', 'HOLD', 'CTRL', 'ABORT'].entries()) {
    const y = h * (0.15 + i * 0.11);
    pen.fillStyle = ['#839083', '#333D33', '#A39A38', '#516956', '#56624C', '#932C20'][i];
    pen.fillRect(w * 0.045, y, w * 0.13, h * 0.078);
    caption(pen, label, w * 0.11, y + h * 0.057, w * 0.106, h * 0.037, TRACE, 'center');
  }
  caption(pen, 'RANGE / ATTITUDE        0.42', x0, h * 0.963, w * 0.69, h * 0.048, TRACE);
}

// The avionics and thrust checklist above RANGE (26).
function readyFace(pen, w, h, green = false) {
  plotGlass(pen, w, h, green);
  pen.strokeStyle = TRACE;
  pen.lineWidth = Math.max(1, h * 0.007);
  const box = (x, y, bw, bh, words, fill) => {
    if (fill) {
      pen.fillStyle = fill;
      pen.fillRect(w * x, h * y, w * bw, h * bh);
    }
    pen.strokeRect(w * x, h * y, w * bw, h * bh);
    caption(pen, words, w * (x + bw * 0.5), h * (y + bh * 0.68), w * bw * 0.88, h * bh * 0.59, TRACE, 'center');
  };
  box(0.025, 0.035, 0.95, 0.93, '');
  box(0.053, 0.075, 0.36, 0.11, 'AVIONICS');
  box(0.53, 0.075, 0.39, 0.13, 'READY');
  box(0.062, 0.245, 0.226, 0.112, 'THRUST', '#444A40');
  box(0.313, 0.245, 0.12, 0.112, 'CUT OFF');
  box(0.062, 0.402, 0.226, 0.085, 'DRIVE SYNC', '#414B42');
  box(0.313, 0.385, 0.12, 0.15, 'A');
  box(0.062, 0.56, 0.226, 0.125, '+ 100.0');
  box(0.062, 0.685, 0.226, 0.075, 'FLOW', '#414B42');
  box(0.062, 0.825, 0.196, 0.095, 'RESET');
  for (const [i, letter] of ['A', 'B', 'C'].entries()) {
    const x = 0.515 + i * 0.145;
    box(x, 0.245, 0.125, 0.096, 'OFF');
    box(x, 0.385, 0.125, 0.13, `100% ${letter}`, '#29342D');
    box(x, 0.548, 0.125, 0.104, 'ON', '#525A52');
    box(x, 0.684, 0.125, 0.073, 'SYNC');
  }
  box(0.60, 0.819, 0.27, 0.101, 'SHUT DOWN');
  caption(pen, 'THRUSTER STATUS', w * 0.32, h * 0.613, w * 0.17, h * 0.032, TRACE);
  caption(pen, 'A / B / C   SYNC', w * 0.32, h * 0.688, w * 0.17, h * 0.032, TRACE);
}

// The four live launch statuses and the run over the separate range plot.
const STATE_INK = { STOWED: DATA, LOADED: SCREEN.amber, LAUNCH: SCREEN.green, AWAY: SCREEN.cyan };
function rangeFace(pen, w, h, { states = BEETLES.map(() => 'STOWED'), dot = null, green = false } = {}) {
  scalesFace(pen, w, h, green);
  pen.fillStyle = '#151E1B';
  pen.fillRect(w * 0.035, h * 0.12, w * 0.161, h * 0.77);
  caption(pen, 'BEETLES', w * 0.05, h * 0.205, w * 0.13, h * 0.045, TRACE);
  states.forEach((state, i) => {
    const y = h * (0.32 + i * 0.155);
    caption(pen, `0${i + 1}`, w * 0.05, y, w * 0.115, h * 0.043, TRACE);
    caption(pen, state, w * 0.05, y + h * 0.062, w * 0.13, h * 0.045, STATE_INK[state]);
  });
  if (dot !== null) {
    const end = Math.min(w * 0.95, w * (0.23 + 0.72 * dot));
    pen.strokeStyle = SCREEN.green;
    line(pen, [w * 0.225, h * 0.485], [end, h * 0.485]);
    pen.fillStyle = SCREEN.green;
    pen.beginPath();
    pen.arc(end, h * 0.485, h * 0.023, 0, TAU);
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
const POWER = { w: 0.96, h: 0.21, rows: LAYOUT.power.rows, cols: 6 };
const buttonAt = (half, row, col) => [half + 0.065 + col * 0.074, 0.40 + row * 0.34];
function powerFace(pen, w, h) {
  pen.fillStyle = '#08090A';
  pen.fillRect(0, 0, w, h);
  for (const half of [0, 0.5]) {
    const [x0, pw] = [w * (half + 0.015), w * 0.47];
    pen.strokeStyle = '#6C786A';
    pen.lineWidth = Math.max(1, h * 0.01);
    pen.strokeRect(x0, h * 0.03, pw, h * 0.94);
    caption(pen, 'POWER TRANSFER', x0 + pw / 2, h * 0.143, pw * 0.82, h * 0.098, '#F2E6CE', 'center');
    pen.strokeStyle = '#ABA991';
    line(pen, [x0 + 4, h * 0.57], [x0 + pw - 4, h * 0.57]);
    for (let row = 0; row < POWER.rows; row += 1) {
      for (let col = 0; col < POWER.cols; col += 1) {
        const [u, v] = buttonAt(half, row, col);
        caption(pen, String(row * POWER.cols + col + 1).padStart(2, '0'), u * w, (v + 0.15) * h, w * 0.034, h * 0.061, '#F2E6CE', 'center');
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

function cameraFace(pen, w, h, [label, channel]) {
  pen.fillStyle = 'rgba(8,11,10,0.85)';
  pen.fillRect(0, 0, w, h * 0.12);
  pen.fillRect(0, h * 0.79, w, h * 0.21);
  const amber = '#DCB581';
  pen.strokeStyle = 'rgba(216,174,114,0.68)';
  pen.lineWidth = Math.max(1, h * 0.005);
  pen.strokeRect(w * 0.035, h * 0.125, w * 0.93, h * 0.65);
  for (const [x, direction] of [[0.064, 1], [0.936, -1]]) {
    for (const [y, rise] of [[0.18, 1], [0.72, -1]]) {
      line(pen, [w * x, h * (y + 0.042 * rise)], [w * x, h * y]);
      line(pen, [w * x, h * y], [w * (x + direction * 0.039), h * y]);
    }
  }
  caption(pen, label, w * 0.045, h * 0.087, w * 0.55, h * 0.058, TRACE);
  caption(pen, channel, w * 0.955, h * 0.087, w * 0.22, h * 0.058, amber, 'right');
  caption(pen, 'HAIL MARY   /   EXT CAMERA', w * 0.04, h * 0.87, w * 0.65, h * 0.05, amber);
  caption(pen, '21 03 2032   22H 19M 08S', w * 0.04, h * 0.956, w * 0.62, h * 0.05, TRACE);
  caption(pen, 'REC', w * 0.96, h * 0.87, w * 0.16, h * 0.05, '#F57958', 'right');
  caption(pen, 'LINK  01', w * 0.96, h * 0.956, w * 0.23, h * 0.05, amber, 'right');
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
  sign(zone, w, h, (pen, pw, ph) => cameraFace(pen, pw, ph, words), { x, y, z, rx: -tilt, ppm: 900, transparent: true, fog: false });
  return made;
}

///////////////
// The chair
///////////////

// A box from a to b, `wide` across x and `thick` across the rest: a link of the chair's mount, an arm.
function link(into, a, b, wide, thick) {
  const u = unit(sub(b, a));
  const v = unit(cross(Math.abs(u[0]) < 0.95 ? RIGHT : UP, u));
  const w = cross(u, v);
  block(into, add(a, sub(b, a), 0.5), [u, v, w], [Math.hypot(...sub(b, a)) / 2, thick / 2, wide / 2]);
}

// A padded cushion: half sizes along its three axes, every edge and corner rolled over by `bevel`
// and half as much again, so the leather turns the light from its face round to its back.
const PADS = new Map();
function cushion(into, c, axes, half, bevel) {
  const r = Math.min(bevel * 1.6, ...half.map((v) => v * 0.96));
  const key = [...half, r].join();
  if (!PADS.has(key)) PADS.set(key, roundedBox(...half.map((v) => v * 2), r, r > 0.02 ? 3 : 2));
  const { position, normal } = PADS.get(key).attributes;
  // Turned by a left-handed set of axes a triangle would show its back: its corners go round the other way.
  const order = dot(cross(axes[0], axes[1]), axes[2]) >= 0 ? [0, 1, 2] : [0, 2, 1];
  const turn = ([x, y, z]) => [0, 1, 2].map((d) => x * axes[0][d] + y * axes[1][d] + z * axes[2][d]);
  for (let i = 0; i < position.count; i += 3) {
    for (const k of order) {
      into.position.push(...add(c, turn([position.getX(i + k), position.getY(i + k), position.getZ(i + k)])));
      into.normal.push(...turn([normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k)]));
      into.uv.push(0, 0);
    }
  }
}

function triangle(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const out = dot(n, facing) >= 0;
  for (const p of out ? [a, b, c] : [a, c, b]) {
    into.position.push(...p);
    into.normal.push(...n.map((v) => out ? v : -v));
    into.uv.push(0, 0);
  }
}

// An outline of [z, y] points with its corners turned on a radius.
function filleted(loop, radius, steps = 4) {
  return loop.flatMap((p, i) => {
    const ends = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]].map((q) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(radius, long * 0.42) / long;
      return [p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])];
    });
    return Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps;
      return [0, 1].map((d) => (1 - t) ** 2 * ends[0][d] + 2 * t * (1 - t) * p[d] + t ** 2 * ends[1][d]);
    });
  });
}

// Cast side plate, its corners turned, with real cut-outs and a different material on its cut edges.
function tiltPlate(into, x, sharp, cuts, half) {
  const outline = filleted(sharp, 0.035);
  const holes = cuts.map((loop) => filleted(loop, 0.022));
  const uv = (rows) => rows.map(([z, y]) => new THREE.Vector2(z, y));
  const p = (xx, [z, y]) => [xx, Y + y, z];
  const all = [...outline, ...holes.flat()];
  const faces = THREE.ShapeUtils.triangulateShape(uv(outline), holes.map(uv));
  for (const side of [-1, 1]) {
    for (const [i, j, k] of faces) {
      const edge = x + side * half;
      triangle(into.mount, p(edge, all[i]), p(edge, all[j]), p(edge, all[k]), [side, 0, 0]);
    }
  }
  for (const loop of [outline, ...holes]) {
    const n = loop === outline ? 1 : -1;
    const ways = loop.map((a, i) => {
      const b = loop[(i + 1) % loop.length];
      return unit([0, n * (b[0] - a[0]), n * (a[1] - b[1])]);
    });
    for (let i = 0; i < loop.length; i += 1) {
      const j = (i + 1) % loop.length;
      const [a, b] = [loop[i], loop[j]];
      const na = unit(add(ways[i], ways[(i + loop.length - 1) % loop.length]));
      const nb = unit(add(ways[i], ways[j]));
      facet(into.steel, [p(x - half, a), p(x + half, a), p(x + half, b), p(x - half, b)], [na, na, nb, nb], ways[i]);
    }
  }
}

// A belt of webbing drawn along `path` in one bending length, its edges rolled, a bright thread
// down each side of it.
function harness(into, path, width) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const steps = (path.length - 1) * 5;
  const h = width / 2;
  // Across the belt and up off it, with the way each corner looks: over the face and round its edges.
  const section = [[-h, -0.004, -1, 0], [-h, 0.004, -1, 0.3], [-h + 0.004, 0.008, -0.3, 1], [h - 0.004, 0.008, 0.3, 1], [h, 0.004, 1, 0.3], [h, -0.004, 1, 0], [h - 0.004, -0.008, 0.3, -1], [-h + 0.004, -0.008, -0.3, -1]];
  const thread = (s) => [[s * width * 0.42 - 0.002, 0.008, -1, 0.4], [s * width * 0.42, 0.0102, 0, 1], [s * width * 0.42 + 0.002, 0.008, 1, 0.4]];
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const along = curve.getTangent(i / steps).toArray();
    const normal = unit(cross(along, RIGHT));
    return { c: curve.getPoint(i / steps).toArray(), normal, across: cross(normal, along) };
  });
  const sew = (heap, corners, closed) => {
    for (let i = 1; i < rows.length; i += 1) {
      for (let j = closed ? 0 : 1; j < corners.length; j += 1) {
        const pair = [corners[(j + corners.length - 1) % corners.length], corners[j]];
        const at = (row, [u, v]) => add(add(row.c, row.across, u), row.normal, v);
        const way = (row, [, , u, v]) => unit(add(row.across.map((k) => k * u), row.normal, v));
        const [a, b] = [rows[i - 1], rows[i]];
        const normals = [way(a, pair[0]), way(a, pair[1]), way(b, pair[1]), way(b, pair[0])];
        facet(heap, [at(a, pair[0]), at(a, pair[1]), at(b, pair[1]), at(b, pair[0])], normals, add(add(normals[0], normals[1]), add(normals[2], normals[3])));
      }
    }
  };
  sew(into.orange, section, true);
  for (const side of [-1, 1]) sew(into.webEdge, thread(side), false);
}

function chair(into, [cx, , cz]) {
  const z = cz - 0.10;
  cube(into.dark, 0.53, 0.048, 0.68, cx, Y + 0.026, z);
  const profile = (points) => points.map(([depth, height]) => [z + depth, height]);
  for (const s of [-1, 1]) {
    const x = cx + s * 0.205;
    const fore = profile([[-0.32, 0.084], [-0.26, 0.045], [0.26, 0.05], [0.3, 0.13], [0.12, 0.32], [-0.16, 0.47], [-0.29, 0.4], [-0.12, 0.23]]);
    const web = profile([[-0.23, 0.115], [-0.08, 0.16], [-0.18, 0.34], [-0.12, 0.36], [0.18, 0.15], [0.18, 0.11]]);
    tiltPlate(into, x, fore, [web], 0.023);

    const back = profile([[-0.2, 0.38], [0.14, 0.10], [0.26, 0.11], [0.246, 0.22], [0.08, 0.35], [-0.19, 0.47]]);
    const slot = profile([[-0.083, 0.374], [0.164, 0.156], [0.179, 0.19], [0.04, 0.31]]);
    tiltPlate(into, x + s * 0.053, back, [slot], 0.017);
    for (const [depth, y, r] of [[-0.25, 0.105, 0.034], [0.235, 0.105, 0.03], [0.085, 0.30, 0.038], [-0.19, 0.413, 0.033]]) {
      const tip = [x + s * 0.075, Y + y, z + depth];
      rod(into.steel, [x - s * 0.03, tip[1], tip[2]], tip, r, 12);
      cap(into.steel, tip, [s, 0, 0], r, 12);
      cap(into.dark, add(tip, RIGHT, s * 0.001), [s, 0, 0], r * 0.45, 8);
    }
    cube(into.steel, 0.06, 0.036, 0.63, x, Y + 0.059, z);
  }
  for (const x of [cx - 0.083, cx + 0.083]) {
    const foot = [x, Y + 0.08, z - 0.23];
    const sleeve = [x, Y + 0.237, z - 0.03];
    const pin = [x, Y + 0.453, z + 0.239];
    rod(into.mount, foot, sleeve, 0.037, 12);
    rod(into.steel, sleeve, pin, 0.018, 10);
  }
  cube(into.mount, 0.51, 0.065, 0.53, cx, Y + 0.466, z);

  const up = unit([0, 1, 0.13]);
  const heel = unit([0, -0.13, 1]);
  const seatAxes = [RIGHT, heel, up];
  cushion(into.seat, [cx, Y + 0.535, z - 0.022], seatAxes, [0.221, 0.252, 0.058], 0.024);
  for (const s of [-1, 1]) {
    cushion(into.seat, [cx + s * 0.21, Y + 0.582, z], seatAxes, [0.043, 0.229, 0.056], 0.018);
    const edge = [cx + s * 0.225, Y + 0.636, z];
    rod(into.seam, add(edge, heel, -0.185), add(edge, heel, 0.185), 0.0038, 5);
  }

  const lean = 0.18;
  const rise = [0, Math.cos(lean), Math.sin(lean)];
  const front = [0, Math.sin(lean), -Math.cos(lean)];
  const foot = [cx, Y + 0.54, cz + 0.097];
  const at = (x, y, d = 0) => add(add(add(foot, RIGHT, x), rise, y), front, d);
  const axes = [RIGHT, rise, front];
  cushion(into.mount, at(0, 0.40, -0.027), axes, [0.26, 0.44, 0.041], 0.022);
  cushion(into.seat, at(0, 0.36, 0.025), axes, [0.188, 0.37, 0.060], 0.029);
  cushion(into.seat, at(0, 0.945, 0.030), axes, [0.169, 0.133, 0.074], 0.028);
  for (const s of [-1, 1]) {
    cushion(into.seat, at(s * 0.216, 0.38, 0.066), axes, [0.044, 0.34, 0.078], 0.020);
    cushion(into.seat, at(s * 0.157, 0.945, 0.057), axes, [0.034, 0.114, 0.078], 0.016);
    rod(into.seam, at(s * 0.212, 0.08, 0.145), at(s * 0.212, 0.68, 0.145), 0.004, 5);
    rod(into.seam, at(s * 0.151, 0.855, 0.136), at(s * 0.151, 1.025, 0.136), 0.003, 5);
    block(into.mount, at(s * 0.217, 0.416, -0.084), axes, [0.042, 0.429, 0.041]);
    block(into.steel, at(s * 0.226, 0.406, -0.13), axes, [0.012, 0.379, 0.009]);
    const arch = [[0.06, -0.078], [0.19, -0.159], [0.355, -0.212], [0.53, -0.219], [0.685, -0.173], [0.81, -0.087]];
    for (let i = 1; i < arch.length; i += 1) {
      link(into.mount, at(s * 0.256, ...arch[i - 1]), at(s * 0.256, ...arch[i]), 0.034, 0.041);
    }
    for (let i = 0; i < 7; i += 1) cap(into.steel, at(s * 0.198, 0.097 + i * 0.102, -0.13), front.map((v) => -v), 0.005, 5);
    for (const top of [0.11, 0.53]) {
      rod(into.mount, at(s * 0.225, top, -0.132), at(s * 0.117, top + 0.18, -0.087), 0.020, 4);
    }
    block(into.steel, at(s * 0.083, 0.872, -0.015), axes, [0.012, 0.082, 0.012]);
    harness(into, [
      at(s * 0.117, 0.65, -0.086), at(s * 0.132, 0.79, -0.077), at(s * 0.135, 0.838, -0.017),
      at(s * 0.133, 0.815, 0.076), at(s * 0.121, 0.698, 0.116), at(s * 0.10, 0.41, 0.103),
      at(s * 0.072, 0.22, 0.113), [cx + s * 0.059, Y + 0.629, z - 0.10], [cx, Y + 0.61, z - 0.15],
    ], 0.055);
    const adjust = at(s * 0.104, 0.45, 0.112);
    for (const y of [-0.017, 0.017]) block(into.steel, add(adjust, rise, y), axes, [0.027, 0.005, 0.006]);
    for (const k of [-0.025, 0.025]) block(into.steel, add(adjust, RIGHT, k), axes, [0.004, 0.017, 0.006]);

    const hip = [cx + s * 0.249, Y + 0.57, z + 0.085];
    const buckle = [cx + s * 0.035, Y + 0.608, z - 0.151];
    harness(into, [hip, [cx + s * 0.182, Y + 0.622, z - 0.005], buckle], 0.062);
    block(into.mount, add(hip, RIGHT, s * 0.003), axes, [0.014, 0.040, 0.037]);
    cap(into.steel, add(hip, RIGHT, s * 0.019), [s, 0, 0], 0.020, 10);
  }
  block(into.mount, at(0, 0.34, -0.096), axes, [0.127, 0.21, 0.029]);
  for (const y of [0.185, 0.26, 0.335, 0.41, 0.485]) block(into.bezel, at(0, y, -0.128), axes, [0.108, 0.009, 0.011]);
  block(into.dark, at(0, 0.707, -0.107), axes, [0.185, 0.034, 0.02]);
  rod(into.steel, at(-0.174, 0.751, -0.098), at(0.174, 0.751, -0.098), 0.011, 8);
  rod(into.mount, [cx, Y + 0.594, z - 0.15], [cx, Y + 0.625, z - 0.15], 0.040, 12);
  cap(into.steel, [cx, Y + 0.625, z - 0.15], [0, 1, 0], 0.039, 12);
  cap(into.dark, [cx, Y + 0.626, z - 0.15], [0, 1, 0], 0.022, 10);

  const [sx, , sz] = LAYOUT.stick;
  for (const s of [-1, 1]) {
    const x = s < 0 ? cx - 0.277 : sx - 0.046;
    link(into.mount, [x, Y + 0.49, z + 0.20], [x, Y + 0.69, z - 0.071], 0.065, 0.085);
    rod(into.steel, [x - 0.044, Y + 0.665, z + 0.11], [x + 0.044, Y + 0.665, z + 0.11], 0.018, 8);
    cushion(into.seat, [x, Y + 0.715, z + 0.028], seatAxes, [0.041, 0.147, 0.026], 0.014);
  }
  cube(into.mount, 0.17, 0.056, 0.145, sx - 0.01, Y + 0.632, sz);
  cube(into.steel, 0.14, 0.012, 0.115, sx - 0.01, Y + 0.662, sz);
}

// The joystick on the right arm (26): its boot, shaft and grip, the red button on top. Built on its
// own pivot, so idle can throw it forward.
function stick(zone, mats) {
  const group = new THREE.Group();
  const [x, , z] = LAYOUT.stick;
  group.position.set(x, Y + 0.665, z);
  zone.add(group);
  const into = { seat: bin(), steel: bin(), mount: bin(), dark: bin(), red: bin() };
  for (let i = 0; i < 4; i += 1) {
    const bottom = i * 0.011;
    const radius = 0.043 - i * 0.005;
    rod(i % 2 ? into.dark : into.mount, [0, bottom, 0], [0, bottom + 0.013, 0], radius, 12);
    cap(into.mount, [0, bottom + 0.013, 0], [0, 1, 0], radius, 12);
  }
  rod(into.steel, [0, 0.042, 0], [0, 0.137, 0.003], 0.013, 10);
  cushion(into.mount, [0, 0.188, 0.011], [RIGHT, unit([0, 1, 0.16]), unit([0, -0.16, 1])], [0.034, 0.064, 0.035], 0.015);
  cushion(into.seat, [0, 0.223, -0.021], [RIGHT, UP, [0, 0, 1]], [0.033, 0.025, 0.012], 0.008);
  cube(into.red, 0.017, 0.014, 0.019, -0.009, 0.251, 0.003);
  for (const x of [-0.019, 0.018]) cap(into.steel, [x, 0.232, 0.046], [0, 0, 1], 0.005, 8);
  meshes(group, into, mats, 'stick');
  return group;
}

function articulatedMonitor(zone, into) {
  const root = onDrum(2.41, R - RING.deep, RINGS[2]);
  const elbow = [0.94, 21.84, 0.28];
  const center = [0.63, 21.80, 0.31];
  const n = unit([0.05, -0.22, -1]);
  link(into.mount, root, elbow, 0.083, 0.072);
  rod(into.mount, elbow, center, 0.038, 10);
  rod(into.steel, add(elbow, [0, 0, -0.051]), add(elbow, [0, 0, 0.051]), 0.059, 12);
  pipe(into.dark, [root, [1.12, 21.89, 0.30], add(elbow, [0, 0, 0.063]), add(center, [0, 0.07, 0.071])], 0.014, 6);
  const right = unit(cross(UP, n));
  const up = cross(n, right);
  block(into.mount, center, [right, up, n], [0.226, 0.145, 0.060]);
  block(into.bezel, add(center, n, -0.062), [right, up, n], [0.209, 0.128, 0.012]);
  for (let i = -3; i <= 3; i += 1) {
    const vent = add(add(add(center, n, -0.074), up, -0.067), right, i * 0.035);
    block(into.dark, vent, [right, up, n], [0.011, 0.017, 0.004]);
  }
  for (const s of [-1, 1]) {
    const anchor = add(add(center, right, s * 0.194), up, 0.108);
    cap(into.steel, add(anchor, n, -0.076), n.map((v) => -v), 0.009, 8);
    block(into.warmKey, add(add(center, n, -0.078), right, s * 0.15), [right, up, n], [0.024, 0.006, 0.005]);
  }
  const glass = add(center, n, 0.062);
  const screen = panelScreen(zone, 0.394, 0.224, (pen, w, h) => {
    plotGlass(pen, w, h, false);
    pen.strokeStyle = '#A1B39A';
    pen.strokeRect(w * 0.05, h * 0.11, w * 0.9, h * 0.75);
    for (let i = 0; i < 16; i += 1) {
      pen.fillStyle = i % 3 ? '#3D8999' : '#E3BA76';
      pen.fillRect(w * (0.1 + i * 0.052), h * (0.71 - 0.39 * hash(i * 6)), w * 0.022, h * (0.1 + 0.19 * hash(i * 6)));
    }
    caption(pen, 'TELEMETRY / EXT LINK', w * 0.09, h * 0.23, w * 0.82, h * 0.085, TRACE);
  }, glass, { ry: Math.atan2(n[0], n[2]), rx: -Math.asin(n[1]) });
  screen.name = 'hm-articulated-monitor';
}

function controlPod(zone, mats) {
  const [x, , z] = LAYOUT.pod.at;
  const r = LAYOUT.pod.r;
  const level = Y + 0.94;
  const room = new THREE.Group();
  room.name = 'hm-control-pod-assembly';
  zone.add(room);
  const glazing = mats.podGlass.clone();
  glazing.opacity = 0.22;
  glazing.emissive.set('#402613');
  glazing.depthWrite = false;
  const crystal = pod(room, [x, level, z], r, {
    ...mats, podGlass: glazing, xedge: mats.podEdge, glint: mats.podLight,
  }, { name: 'hm-control-pod' });
  crystal.rotation.y = 0.27;
  crystal.scale.y = 1.06;

  const into = { shell: bin(), mount: bin(), bezel: bin(), steel: bin(), dark: bin(), podLight: bin() };
  rocky(into, [x, z], level - 0.08, { s: 1.28, floor: level - r + 0.092, labDetail: true });
  const pivot = [x + 0.32, Y + 0.28, z + 0.29];
  cube(into.dark, 0.31, 0.045, 0.43, pivot[0], Y + 0.025, pivot[2] - 0.06);
  const lower = [pivot[0], Y + 0.065, pivot[2]];
  link(into.mount, lower, pivot, 0.16, 0.17);
  rod(into.steel, add(pivot, RIGHT, -0.112), add(pivot, RIGHT, 0.112), 0.056, 14);
  for (const s of [-1, 1]) {
    const px = x + s * 0.235;
    const backing = [px, level - 0.32, z + 0.31];
    link(into.mount, add(pivot, [s * 0.04, 0, -0.02]), backing, 0.080, 0.086);
    link(into.bezel, backing, [px, level + 0.28, z + 0.365], 0.068, 0.061);
    link(into.mount, [px, level - 0.35, z - 0.19], backing, 0.074, 0.069);
    link(into.steel, [px, level - 0.35, z - 0.21], [px, level - 0.23, z - 0.33], 0.027, 0.025);
    for (const z0 of [z - 0.20, z + 0.25]) cap(into.steel, [px, level - 0.314, z0], [0, 1, 0], 0.012, 8);
  }
  rod(into.mount, [x - 0.28, level - 0.30, z + 0.30], [x + 0.28, level - 0.30, z + 0.30], 0.033, 10);
  rod(into.podLight, [x - 0.19, level - 0.29, z - 0.295], [x + 0.16, level - 0.29, z - 0.295], 0.007, 6);
  pipe(into.dark, [lower, [x + 0.30, Y + 0.16, z + 0.38], [x + 0.14, Y + 0.46, z + 0.42], [x, level - 0.28, z + 0.35]], 0.016, 7);
  const { shell } = meshes(room, into, mats, 'control-pod');
  // Rocky's plates run into one another as worn stone does, creased only where they turn sharply.
  shell.geometry = smoothed(shell.geometry, 0.75);
  return room;
}

///////////////
// Building
///////////////

// How the room's own materials are used, as the kit's are (kit.js): clean, handled, never grimy.
const USED = { ship: 'hailmary', ahead: 0, room: 'room', grime: 0.16, spread: 0.06, chips: 0, relief: 0.1, dirt: '#2C2824' };

let controlSurfaces;
function fittings() {
  controlSurfaces ??= {
    drumSkin: wear(std('#222421', { rough: 0.82, metal: 0.08 }), { ...USED, set: 'steel', setScale: 0.9, setStrength: [0.5, 1, 0.8] }),
    mount: wear(std('#434440', { rough: 0.62, metal: 0.23 }), { ...USED, set: 'steel', setScale: 0.7, setStrength: [0.5, 1.2, 1], mirror: 0.35, fill: 1.5 }),
    seam: wear(std('#888173', { rough: 0.9 }), { ...USED, set: 'canvas', setScale: 0.1, setStrength: [0.7, 1.4, 0.6] }),
    webEdge: wear(std('#F49D56', { rough: 0.86 }), { ...USED, set: 'canvas', setScale: 0.1, setStrength: [0.7, 1.4, 0.6], fill: 1.5 }),
    warmKey: basic('#FFE4B9', { fog: false }),
    warning: basic('#EB472D', { fog: false }),
    podEdge: wear(std('#9F8459', { rough: 0.42, metal: 0.22 }), { ...USED, set: 'metal', setScale: 0.3, setStrength: [1.2, 1.6, 1.2], mirror: 0.5, fill: 2 }),
    podLight: basic('#D6BC83', { fog: false }),
    shell: wear(std('#9A7F63', { rough: 0.92 }), { ...USED, set: 'grit', setScale: 0.45, setStrength: [0.7, 1.8, 0.8], fill: 1.2 }),
  };
  return { ...surfaces(), ...controlSurfaces };
}

export function build({ scene, zones }) {
  const zone = zones.control;
  const mats = fittings();
  const into = {
    floor: bin(), bezel: bin(), dark: bin(), seat: bin(), orange: bin(), rib: bin(), steel: bin(),
    mount: bin(), seam: bin(), webEdge: bin(), warmKey: bin(), warning: bin(),
  };
  const faces = bin();

  // The floor: the drum's chord, the ladder's hatch cut from it, its ring round the hatch.
  const half = drumHalf(Y);
  const hole = circle(HATCH.r, 28, [HATCH.x, HATCH.z]);
  plate(into.floor, [[-half, DRUM.z[0]], [half, DRUM.z[0]], [half, DRUM.z[1]], [-half, DRUM.z[1]]], Y, 1, [hole]);
  floorRing(into.rib, [HATCH.x, HATCH.z], Y + 0.004, HATCH.r, HATCH.r + 0.1, 1, { bolts: 12, boltInto: into.steel, sides: 56 });

  // The drum: its two walls (the lining) and its overhead, the console picture under everything;
  // the ring frames; the panels over it all; the +z end wall round the inner hatch's ring.
  const lining = bin();
  drum(lining, AX, R, DRUM.z[0], DRUM.z[1], { a0: FOOT, a1: WALL, sides: 80 });
  drum(lining, AX, R, DRUM.z[0], DRUM.z[1], { a0: TAU - WALL, a1: TAU - FOOT, sides: 80 });
  drum(into.dark, AX, R, DRUM.z[0], DRUM.z[1], { a0: WALL, a1: TAU - WALL, sides: 80 });
  mesh(zone, lining, mats.drumSkin, 'hm-control-lining');
  ringFrames(into);
  liningPanels(faces, into);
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
  for (const s of [-1, 1]) switchgear(faces, into.steel, bankPanel(faces, into.bezel, s > 0 ? D.half + 0.02 : -1.48, s > 0 ? 1.48 : -D.half - 0.02, Y + 0.2, D.high - 0.02, 0.03, 40 + s), [0, 0, 1], 40 + s);

  // The tall course plot beside the stacked avionics and range displays, the forward viewer,
  // and the dedicated attitude display.
  const { nav: course, ready: checklist, range: distance, forward: viewer, scales: attitude } = PILOT_BANK;
  for (const display of [course, checklist, distance, viewer, attitude]) displayHousing(into, display);
  const nav = panelScreen(zone, ...course.size, navFace, course.at, { ppm: 950 });
  nav.name = 'hm-navigation';
  const ready = panelScreen(zone, ...checklist.size, readyFace, checklist.at, { ppm: 940 });
  ready.name = 'hm-ready';
  const range = panelScreen(zone, ...distance.size, rangeFace, distance.at, { ppm: 940 });
  range.name = 'hm-range';
  const scales = panelScreen(zone, ...attitude.size, scalesFace, attitude.at, { ppm: 850 });
  scales.name = 'hm-attitude';
  const forward = camera(zone, ...viewer.size, viewer.at, 'hm-forward-camera', 0, ['HULL FORWARD', 'EXT.1']);
  const trajectory = panelScreen(zone, ...viewer.size, (pen, w, h) => navFace(pen, w, h, { green: true }),
    add(viewer.at, [0, 0, 0.011]), { ppm: 880 });
  trajectory.visible = false;
  for (const [i, x] of [-1.26, 0.748, 1.322].entries()) {
    const w = i === 1 ? 0.063 : 0.18;
    bankPanel(faces, into.bezel, x - w / 2, x + w / 2, 20.78, 21.36, 0.052, [50, 63, 54][i]);
    for (const [j, y] of [20.86, 20.99, 21.21].entries()) {
      const lit = (i + j) % 3 === 0 || (i === 1 && j === 2);
      cube(into.mount, 0.047, 0.036, 0.04, x, y, BANK + 0.060);
      cube(lit ? into.warning : into.dark, 0.033, 0.019, 0.012, x, y, BANK + 0.083);
    }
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

  // Two six-by-two POWER TRANSFER groups on the slope. Each dark cap sits inside a physical
  // back-lit collar, so the full circle remains on show from the seat.
  const S = SLOPE / 2;
  const onDesk = (x, w, h, k = null) => flatPanel(faces, into.bezel, deskAt(x, S), RIGHT, UPHILL, w, h, 0.02, k);
  const px = -0.43;
  const courseKey = -1.07;
  onDesk(courseKey, 0.30, 0.33, CELL.course);
  onDesk(px, POWER.w + 0.024, 0.30, CELL.blank);
  onDesk(0.48, 0.68, 0.34, CELL.blank);
  switchgear(faces, into.steel, onDesk(1.022, 0.33, 0.34, 12), FACING, 12);
  const aft = camera(zone, 0.63, 0.29, deskAt(0.48, S, 0.028), 'hm-aft-camera', TILT, ['HULL AFT', 'EXT.2']);
  aft.userData.view = 'aft';
  panelScreen(zone, POWER.w, POWER.h, powerFace, deskAt(px, S + 0.019, 0.024), { rx: -TILT, ppm: 850 });
  const bright = 0.025, key = 0.018;
  for (const side of [0, 0.5]) {
    for (let row = 0; row < POWER.rows; row += 1) {
      for (let col = 0; col < POWER.cols; col += 1) {
        const [u, v] = buttonAt(side, row, col);
        const base = deskAt(px + (u - 0.5) * POWER.w, S + 0.019 + (0.5 - v) * POWER.h, 0.025);
        const fascia = add(base, FACING, 0.008);
        const button = add(base, FACING, 0.009);
        rod(into.mount, base, fascia, bright, 28);
        const rim = (i, r) => add(add(fascia, RIGHT, r * Math.cos(TAU * i / 28)), UPHILL, r * Math.sin(TAU * i / 28));
        for (let i = 0; i < 28; i += 1) {
          quad(into.warmKey, [rim(i, key), rim(i, bright), rim(i + 1, bright), rim(i + 1, key)], FACING);
        }
        cap(into.dark, button, FACING, key, 16);
        cap(into.bezel, add(button, FACING, 0.0008), FACING, key * 0.73, 16);
      }
    }
  }
  const tray = [-0.15, D.low - 0.03, D.front + 0.0575];
  cube(into.bezel, 0.98, 0.04, 0.055, tray[0], tray[1] - 0.02, tray[2], ['+v']);
  flatPanel(faces, into.bezel, tray, RIGHT, [0, 0, -1], 0.84, 0.05, 0.004, CELL.keyboard);
  const sent = new THREE.Mesh(roundedBox(0.05, 0.012, 0.03, 0.005, 2), new THREE.MeshBasicMaterial({ color: LAMPS.green, toneMapped: false }));
  sent.position.set(tray[0] + 0.45, tray[1] + 0.006, tray[2]);
  sent.visible = false;
  zone.add(sent);

  // MISSION, set into the -x console wall in its housing, facing in, a lip round it.
  const [mx, my, mz] = LAYOUT.monitor;
  const board = panelScreen(zone, 0.62, 0.42, (pen, w, h) => mission(pen, w, h), [mx + 0.005, my, mz], { ry: PI / 2 });
  board.name = 'hm-mission';
  cube(into.bezel, 0.17, 0.5, 0.7, mx - 0.085, my, mz);
  for (const [h, d, y, z] of [[0.04, 0.7, 0.23, 0], [0.04, 0.7, -0.23, 0], [0.42, 0.04, 0, 0.33], [0.42, 0.04, 0, -0.33]]) cube(into.bezel, 0.03, h, d, mx + 0.015, my + y, mz + z);

  // The circular right-hand display clears the raised pod's roofline.
  const [ox, , oz] = LAYOUT.port;
  const oy = Y + 1.61;
  const port = sign(zone, 0.44, 0.44, (pen, w, h) => portFace(pen, w, h), { x: ox, y: oy, z: oz, ry: -PI / 2, ppm: 600, transparent: true, fog: false });
  const origin = [ox + 0.003, oy, oz];
  rod(into.mount, origin, [ox + 0.128, oy, oz], 0.201, 56);
  for (const offset of [0.009, 0.07, 0.115]) {
    rod(into.bezel, [ox + offset, oy, oz], [ox + offset + 0.008, oy, oz], 0.206, 56);
  }
  const wall = [1.52, oy + 0.05, oz - 0.05];
  rod(into.mount, [ox + 0.14, oy, oz], wall, 0.035, 9);
  rod(into.steel, [ox + 0.146, oy - 0.049, oz], [ox + 0.146, oy + 0.049, oz], 0.027, 10);

  articulatedMonitor(zone, into);
  chair(into, LAYOUT.chair);
  const lever = stick(zone, mats);
  const podAssembly = controlPod(zone, mats);
  meshes(zone, into, mats, 'control');
  mesh(zone, faces, panelMaterial(), 'hm-control-panels');

  // What the controls are worked by.
  const [cx, , cz] = LAYOUT.chair;
  const chairBox = hitBox(zone, 'hm-chair', 0.62, 1.3, 0.62, cx, Y + 0.65, cz);
  hitBox(zone, 'hm-throttle', 0.16, 0.32, 0.16, LAYOUT.stick[0], Y + 0.8, LAYOUT.stick[2]);
  hitBox(zone, 'hm-nav-key', 0.30, 0.16, 0.34, ...deskAt(courseKey, S, 0.04));
  hitBox(zone, 'hm-keyboard', 1.0, 0.12, 0.16, ...tray);
  hitBox(zone, 'hm-beetles', POWER.w, 0.16, 0.34, ...deskAt(px, S, 0.04));
  hitBox(zone, 'hm-petrovascope', small.w + 0.04, small.h + 0.04, 0.1, -0.5, small.y, BANK + 0.06);
  hitBox(zone, 'hm-centrifuge', small.w + 0.04, small.h + 0.04, 0.1, 0.5, small.y, BANK + 0.06);
  hitBox(zone, 'hm-well-control', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);

  // Two dim lamps: the bank's green glow over the flight console, and the warm lamp in the overhead
  // by the hatch, behind its diffuser. The room is lit by its screens and keys.
  const [[fx, fz], [bx, bz]] = LAYOUT.lamps.control;
  const lights = [
    lamp(zone, [fx + 0.55, AX + 0.59, fz - 0.44], '#A8E6BF', { power: 1.8, distance: 3.4, lens: false }),
    lamp(zone, [bx - 0.62, AX + R - 0.38, bz - 0.98], '#FFD19B', { power: 3.8, distance: 3.6, lens: false }),
  ];
  for (const light of lights) light.userData.rest = light.position.toArray();

  return {
    scene, chairBox, board, lights, lever, nav, ready, range, scales, port, sent, petroScreen, fugeScreen, podAssembly,
    bank: { forward, forwardHeld: twinScreen(forward), aft, aftHeld: twinScreen(aft), trajectory },
    now: 0, last: null, phase: 'docked', sat: false, satAt: -Infinity,
    thrown: 0, thrownAt: -Infinity, navKey: -Infinity, homeward: false, wasOrbit: false,
    beetle: { count: 0, next: 0, starts: BEETLES.map(() => null), ages: BEETLES.map(() => null) },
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
    tip: (own) => (own?.phase !== 'orbit' && own?.beetle.next
      ? `Beetles: ${own.beetle.next} queued for orbit`
      : 'Beetles: arm the next and launch'),
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own || own.beetle.count === state.count) return;
      const launch = own.beetle;
      const next = launch.next + state.count - launch.count;
      if (next > BEETLES.length) launch.starts.fill(null);
      launch.next = next % (BEETLES.length + 1);
      launch.count = state.count;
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

// The clock starts in orbit. Launches armed under thrust wait for a shared departure sequence.
function timeBeetles(launch, t, orbit, leavingOrbit) {
  if (leavingOrbit) {
    launch.next = 0;
    launch.starts.fill(null);
  }
  for (let i = 0; i < launch.ages.length; i += 1) {
    if (orbit && i < launch.next) {
      launch.starts[i] ??= i ? Math.max(t, launch.starts[i - 1] + SPACING) : t;
      launch.ages[i] = clamp(t - launch.starts[i], 0, AWAY);
    } else launch.ages[i] = null;
  }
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
  timeBeetles(own.beetle, t, phase === 'orbit', own.phase === 'orbit' && phase !== 'orbit');
  own.phase = phase;
  if (phase === 'orbit') own.wasOrbit = true;
  if (phase === 'docked') {
    own.homeward = false;
    own.wasOrbit = false;
  } else if (own.wasOrbit && phase !== 'orbit') own.homeward = true;

  // Stagger the exterior feeds over the hangar and keep the forward picture smooth during transit.
  const nose = phase !== 'docked';
  const away = phase === 'jump' || (phase === 'drop' && !own.homeward);
  const rate = nose ? HOLD.flight : HOLD.berth;
  Object.assign(CAMERA, nose ? CAMERAS.nose : CAMERAS.side);
  const story = own.scene?.userData.hailmaryStory;
  const flightPlots = story === 'control-flight';
  own.bank.trajectory.visible = flightPlots;
  own.bank.forwardHeld.visible = !flightPlots;
  if (flightPlots) own.bank.forward.visible = false;
  else holdScreen(own.bank.forward, own.bank.forwardHeld, t, away ? Infinity : rate);
  holdScreen(own.bank.aft, own.bank.aftHeld, t, rate, 0.5);
  const green = flightPlots || story === 'control' || phase === 'orbit';

  // MISSION: the space's sessions, listed while the monitor shows them.
  const listing = (drive.screen ?? 'idle') !== 'idle';
  const sessions = drive.sessions ?? [];
  const seen = JSON.stringify([listing, !!drive.empty, sessions.map((s) => [s.key, s.name, s.status])]);
  repaint(own.board, seen, (pen, w, h) => mission(pen, w, h, { sessions, empty: !!drive.empty, listing }));

  // The screens the controls change: the course, the Beetles' run, the Petrovascope, the port.
  const flash = t - own.navKey < 1.2;
  repaint(own.nav, `${own.homeward}|${flash}|${green}`, (pen, w, h) => navFace(pen, w, h, { homeward: own.homeward, flash, green }));
  repaint(own.ready, green, (pen, w, h) => readyFace(pen, w, h, green));
  repaint(own.scales, green, (pen, w, h) => scalesFace(pen, w, h, green));
  const run = beetleStates(own.beetle.ages);
  const dot = run.dot === null ? null : Math.round(run.dot * 40) / 40;
  repaint(own.range, `${run.states.join()}|${dot}|${green}`, (pen, w, h) => rangeFace(pen, w, h, { states: run.states, dot, green }));
  repaint(own.petroScreen, `${own.petro.sys}`, (pen, w, h) => petroFace(pen, w, h, { sys: own.petro.sys }));
  repaint(own.port, `${phase === 'orbit'}`, (pen, w, h) => portFace(pen, w, h, { orbit: phase === 'orbit' }));

  // The centrifuge: it spins up in orbit only, and comes down by itself once the ship leaves orbit.
  const f = own.fuge;
  if (phase !== 'orbit' && f.mode === 'up') f.mode = 'down';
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
