// The lab, under the control room, as the film has it (28 to 36, 42 and 43): a long box-section module,
// grey racks down both sides and two rails along its floor, ceiling light panels and a handrail
// overhead. The ladder comes down through a round hatch into a dark bay at its +z end (the
// whiteboard on its -x wall, a red fire extinguisher on the rear panel), and through a rectangular
// rounded-corner hatchway, its frame studded, into the lab proper (34). Built into the +x rack, the
// large glovebox with its two round arm ports, the switch panels over it and a small screen on an
// arm (29), and beside it a lit bay of sample bottles and clear boxes; on the -x side the breeder
// wall, six windowed chambers in two rows of three on a quilted white panel, glass cylinders in
// each, a control strip beside each and a red extinguisher at its foot (33), and by it the
// incubators' windowed doors and blue pipes (32). The work table with its large white microscope,
// pipettes and a screen of what the microscope sees; the round white stool (36). Rocky in his
// faceted pod on the floor (31). The later xenonite partition closes the previously open service bay
// with clear faceted panes (34, 35), its far side lit warm when switched; in the +x wall the large
// round hatch rim (35), and in the far wall the ribbed round tube (28, 36).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the lab; the hatch up to the control room
//   build({ zones })       builds into zones.lab and returns what idle moves
//   controls               the microscope's screen, the light on Rocky's side (from its switch or
//                          the wall), the ladder up and down
//   idle(t, own)           the light on Rocky's side coming up and going down, the microscope's
//                          screen showing what it was last turned to
//   cockpit(g, m, parts)   nothing: the room is not seen from outside
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { standAt } from '../../floorplan.js';
import { surfaces, bin, mesh, merge, quad, block, cube, rod, pipe, plate, room, wall, roundedHole, roundHole, band, annulus, hatchTube, ladder, floorRing, pod, hitBox, lamp, corners, tiled, unit, hash, LAMPS, SCREEN, MONO } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, CLIMB, LAYOUT, DECKS, CEILING, BOXES, HATCH, SLAB, LADDER, REFERENCE_OPENINGS } from './plan.js';

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.lab;
const TOP = CEILING.lab;
const B = { ...BOXES.lab, z: [BOXES.lab.z[0], 2.2] };
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const BENCH = { ...LAYOUT.table, at: [0.7, LAYOUT.table.at[1] + 0.1], half: [0.33, 0.55] };
const SCOPE = [BENCH.at[0], Y + BENCH.top, LAYOUT.microscope[2]];
const POD = { ...LAYOUT.rockyPod, at: [0.22, -2.50] };
const THROAT = REFERENCE_OPENINGS.labTube;
const FWD = REFERENCE_OPENINGS.labFwd;
const SERVICE = -2.6;
const XZ = LAYOUT.xenonite.z - 0.36;
const SCENES = ['open', 'pod', 'partition'];
const SILL = THROAT.axis[1] - THROAT.radius + 0.065;
const SILL_EDGE = THROAT.axis[2] + 0.13;
const STOOL_X = 0.33;
const STOOL_Z = THROAT.axis[2] - 0.46;
const [labArea] = PLAN_AREAS.lab;
const [labFloor] = labArea.shapes;
const [, , , rungs] = labArea.blocks;
const floor = (half, back, front, y) => ({ kind: 'rect', at: [0, (back + front) / 2], half: [half, (front - back) / 2], y });
const labDeck = {
  ...floor(labFloor.half[0], THROAT.axis[2] + 0.24, labFloor.at[1] + labFloor.half[1], Y),
  holes: labFloor.holes,
};
const fixtures = [
  { kind: 'rect', at: BENCH.at, half: BENCH.half.map((half) => half + 0.06) },
  { at: [STOOL_X, STOOL_Z], r: 0.22, low: SILL },
  rungs,
];
const blocks = {
  open: fixtures,
  pod: [...fixtures, { at: POD.at, r: POD.r + 0.08, low: Y, high: SILL }],
  partition: [...fixtures, { kind: 'rect', at: [0, XZ + 0.28], half: [1.5, 0.62], low: Y, high: SILL }],
};
export const AREAS = [{
  ...labArea,
  shapes: [
    labDeck,
    floor(0.32, SILL_EDGE, THROAT.axis[2] + 0.25, Y),
    floor(0.32, THROAT.axis[2] - THROAT.reach + 0.1, SILL_EDGE, SILL),
  ],
  blocks: blocks.open,
}];
export const DOORWAYS = PLAN_DOORWAYS.lab;

// The racks' fronts either side, |x| (the walked floor stops 0.17 short of them, so the eye stays
// clear), the shelves in a plain bay, the header over every rack, the hatchway's two faces and the
// xenonite's line across the floor.
const RF = B.x[1] - LAYOUT.racks.deep;
const SHELVES = [16.97, 17.6, 18.25];
const HEADER = 18.62;
const HW = LAYOUT.hatchway;
const FACES = { bay: HW.z + 0.12, lab: HW.z - 0.12 };

///////////////
// Small geometry
///////////////

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (a) => [-a[0], -a[1], -a[2]];

// Everything `build` lays, added to `into` with the light rolling over each edge that turns less than
// `crease` radians.
function soft(into, build, crease = 0.95) {
  const part = bin();
  build(part);
  const geometry = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(part.position, 3)), crease);
  for (const v of part.position) into.position.push(v);
  for (const v of geometry.attributes.normal.array) into.normal.push(v);
  for (const v of part.uv) into.uv.push(v);
}

// A moulded box, square to the room: `w` by `h` by `d` about [x, y, z], its edges rounded to `r`.
function moulded(into, w, h, d, x, y, z, r = 0.02, steps = 1) {
  const { position, normal } = roundedBox(w, h, d, r, steps).attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
}

// A part turned on a lathe: `profile` a run of [d, r], d along n from c, gone over with its outside on
// the left hand (out along the axis, then back down inside it).
function turn(into, c, n, profile, sides = 24, crease = 0.8) {
  const [s, t] = across(n);
  const dir = (a) => add(s.map((v) => v * Math.cos(a)), t, Math.sin(a));
  soft(into, (part) => {
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
      const p = ([d, r], q) => add(add(c, dir(q), r), n, d);
      for (let k = 1; k < profile.length; k += 1) {
        const [e, f] = [profile[k - 1], profile[k]];
        const facing = add(dir((a + b) / 2).map((v) => v * (f[0] - e[0])), n, e[1] - f[1]);
        if (e[1] < 1e-6) tri(part, p(e, a), p(f, a), p(f, b), facing);
        else if (f[1] < 1e-6) tri(part, p(e, a), p(e, b), p(f, a), facing);
        else quad(part, [p(e, a), p(e, b), p(f, b), p(f, a)], facing);
      }
    }
  }, crease);
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const out = dot(n, facing) >= 0;
  for (const p of out ? [a, b, c] : [a, c, b]) {
    into.position.push(...p);
    into.normal.push(...(out ? n : neg(n)));
    into.uv.push(p[0] + p[2], p[1]);
  }
}

// Two directions across a face whose normal is n.
function across(n) {
  const s = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  return [s, cross(n, s)];
}

// A flat ring round c in the plane facing n, from r0 to r1 (a disc when r0 is 0).
function ringAt(into, c, n, r0, r1, sides = 24) {
  const [s, t] = across(n);
  const p = (r, a) => add(add(c, s, r * Math.cos(a)), t, r * Math.sin(a));
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    if (r0 === 0) tri(into, c, p(r1, a), p(r1, b), n);
    else quad(into, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], n);
  }
}

// A round sleeve on the axis through c along n, radius r, from d0 to d1 along it, facing in
// (toward its axis) or out.
function sleeve(into, c, n, r, d0, d1, sides = 24, inward = true) {
  const [s, t] = across(n);
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const m = (a + b) / 2;
    const out = add(s.map((v) => v * Math.cos(m)), t, Math.sin(m));
    const p = (q, d) => add(add(add(c, s, r * Math.cos(q)), t, r * Math.sin(q)), n, d);
    quad(into, [p(a, d0), p(b, d0), p(b, d1), p(a, d1)], inward ? neg(out) : out);
    // The light rolls round it: each corner's normal is its own way out from the axis.
    const from = into.position.length - 18;
    for (let k = from; k < from + 18; k += 3) {
      const v = sub(into.position.slice(k, k + 3), c);
      const way = unit(add(v, n, -dot(v, n)));
      for (let e = 0; e < 3; e += 1) into.normal[k + e] = inward ? -way[e] : way[e];
    }
  }
}

// A round can from a to b, radius r, its ends closed and their edges eased.
function can(into, a, b, r, sides = 10) {
  const n = unit(sub(b, a));
  const long = Math.hypot(...sub(b, a));
  const e = r < 0.017 ? 0 : Math.min(0.006, r * 0.2, long * 0.3);
  const profile = e ? [[0, 0], [0, r - e], [e, r], [long - e, r], [long, r - e], [long, 0]] : [[0, 0], [0, r], [long, r], [long, 0]];
  turn(into, a, n, profile, Math.max(sides, r >= 0.04 ? 22 : r >= 0.017 ? 14 : 10));
}

// A plate w by h about c facing n, its picture the region [u0, v0, u1, v1] of the panel picture,
// read upright from in front.
function plaque(into, c, n, w, h, [u0, v0, u1, v1], up = [0, 1, 0]) {
  const right = unit(cross(neg(n), up));
  const top = cross(right, neg(n));
  const p = (i, j) => add(add(c, right, (i * w) / 2), top, (j * h) / 2);
  quad(into, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// The outline of a rounded rectangle w by h about the origin, corners of radius c, going round:
// every outline made here has the same count of corners, so two can be joined point to point.
function rounded(w, h, c, steps = 3) {
  const out = [];
  for (const [cx, cy, a0] of [[w / 2 - c, h / 2 - c, 0], [-w / 2 + c, h / 2 - c, PI / 2], [-w / 2 + c, -h / 2 + c, PI], [w / 2 - c, -h / 2 + c, 1.5 * PI]]) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (PI / 2) * (i / steps);
      out.push([cx + c * Math.cos(a), cy + c * Math.sin(a)]);
    }
  }
  return out;
}

// Outlines joined one after another, each at its depth, as one rolled moulding facing n.
function roll(into, at, rows, n) {
  soft(into, (part) => rows.slice(1).forEach(([line, d], i) => joinFace(part, at, rows[i][0], line, rows[i][1], d, n)), 1.1);
}

// Two outlines joined into a face (at depths d0 and d1), or one outline swept from d0 to d1 into a
// band facing in or out; `at(p, d)` puts a point of an outline, at a depth, in the room.
function joinFace(into, at, a, b, d0, d1, n) {
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    quad(into, [at(a[i], d0), at(a[j], d0), at(b[j], d1), at(b[i], d1)], n);
  }
}
function sweep(into, at, line, d0, d1, inward) {
  for (let i = 0; i < line.length; i += 1) {
    const j = (i + 1) % line.length;
    const mid = [(line[i][0] + line[j][0]) / 2, (line[i][1] + line[j][1]) / 2];
    const out = unit(sub(at(mid, d0), at([0, 0], d0)));
    quad(into, [at(line[i], d0), at(line[j], d0), at(line[j], d1), at(line[i], d1)], inward ? neg(out) : out);
  }
}

///////////////
// The lab's own pictures
///////////////

// The panels, strips, trays and fronts of the racks, in one picture so they draw in one call:
// regions [u0, v0, u1, v1] of it.
const REG = {
  switches: [0, 0.5, 0.75, 1],                        // a panel of knobs, lamps and toggles (29)
  strip: [0.75, 0.5, 1, 1],                           // a breeder chamber's control strip (33)
  tray: [0, 0.4, 1, 0.5],                             // a perforated cable tray (33)
  door: [0, 0, 0.5, 0.4],                             // an incubator's windowed door (32)
  drawers: [0.5, 0, 1, 0.4],                          // a cabinet of drawers (29)
};
const slice = ([u0, v0, u1, v1], k, n) => [u0 + ((u1 - u0) * k) / n, v0, u0 + ((u1 - u0) * (k + 1)) / n, v1];

function dotAt(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

// The switch panels are laid wider than they are drawn, so what is round on them is drawn narrow.
function roundOn(pen, x, y, draw) {
  pen.save();
  pen.translate(x, y);
  pen.scale(0.54, 1);
  draw();
  pen.restore();
}

function knob(pen, x, y, r, face = '#E8E7E1') {
  dotAt(pen, x, y, r * 1.18, '#4C5054');
  dotAt(pen, x, y, r, face);
  pen.fillStyle = '#3A3E42';
  pen.fillRect(x - r * 0.12, y - r * 0.95, r * 0.24, r * 0.8);
}

const redKnob = (k, i) => hash(k * 17 + i) > 0.85;
const greenLamp = (k, i) => hash(k * 31 + i) > 0.55;
const raised = (k, i) => hash(k * 7 + i * 3) > 0.5;
function switches(pen, x, y, w, h) {
  pen.fillStyle = '#D9D8D1';
  pen.fillRect(x, y, w, h);
  for (let k = 0; k < 2; k += 1) {
    const [px, pw] = [x + (k * w) / 2 + w * 0.01, w / 2 - w * 0.02];
    pen.strokeStyle = '#9C9E9B';
    pen.lineWidth = 3;
    pen.strokeRect(px, y + h * 0.03, pw, h * 0.94);
    pen.fillStyle = '#5C6064';
    pen.fillRect(px + pw * 0.04, y + h * 0.08, pw * 0.3, h * 0.025);
    pen.fillRect(px + pw * 0.6, y + h * 0.08, pw * 0.25, h * 0.025);
    for (let i = 0; i < 7; i += 1) roundOn(pen, px + pw * (0.08 + i * 0.135), y + h * 0.22, () => knob(pen, 0, 0, h * 0.045, redKnob(k, i) ? '#C8463A' : '#E8E7E1'));
    for (let i = 0; i < 10; i += 1) {
      roundOn(pen, px + pw * (0.06 + i * 0.095), y + h * 0.36, () => dotAt(pen, 0, 0, h * 0.012, greenLamp(k, i) ? '#5BE37A' : '#E9B24A'));
      pen.fillStyle = '#6B6F72';
      pen.fillRect(px + pw * (0.045 + i * 0.095), y + h * 0.4, pw * 0.03, h * 0.008);
    }
    for (let i = 0; i < 11; i += 1) {
      const sx = px + pw * (0.05 + i * 0.085);
      pen.fillStyle = '#3C4044';
      pen.fillRect(sx, y + h * 0.5, pw * 0.04, h * 0.13);
      pen.fillStyle = '#F1F0EB';
      pen.fillRect(sx + pw * 0.008, y + h * (raised(k, i) ? 0.51 : 0.57), pw * 0.024, h * 0.05);
    }
    pen.strokeStyle = '#A7A9A6';
    pen.strokeRect(px + pw * 0.03, y + h * 0.7, pw * 0.94, h * 0.22);
    for (let i = 0; i < 5; i += 1) roundOn(pen, px + pw * (0.12 + i * 0.19), y + h * 0.8, () => knob(pen, 0, 0, h * 0.035));
  }
}

function strip(pen, x, y, w, h) {
  pen.fillStyle = '#E4E3DD';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#9FA19E';
  pen.lineWidth = 4;
  pen.strokeRect(x + 3, y + 3, w - 6, h - 6);
  pen.fillStyle = '#B7C6D3';
  pen.fillRect(x + w * 0.12, y + h * 0.04, w * 0.76, h * 0.07);
  dotAt(pen, x + w * 0.3, y + h * 0.18, w * 0.06, '#F2F2EE');
  knob(pen, x + w * 0.66, y + h * 0.18, w * 0.13, '#C9CCCD');
  for (let i = 0; i < 3; i += 1) {
    dotAt(pen, x + w * 0.3, y + h * (0.3 + i * 0.08), w * 0.045, '#D8ECFF');
    dotAt(pen, x + w * 0.66, y + h * (0.3 + i * 0.08), w * 0.1, '#AEB2B4');
    dotAt(pen, x + w * 0.66, y + h * (0.3 + i * 0.08), w * 0.05, '#25282B');
  }
  pen.fillStyle = '#F7F7F4';
  pen.fillRect(x + w * 0.1, y + h * 0.66, w * 0.8, h * 0.12);
  pen.strokeStyle = '#55595C';
  pen.strokeRect(x + w * 0.1, y + h * 0.66, w * 0.8, h * 0.12);
  text(pen, '18', x + w * 0.38, y + h * 0.72, { font: fitFont(pen, '18', w * 0.4, Math.round(h * 0.07), MONO, 700), color: '#1E2124', align: 'center', base: 'middle' });
  pen.fillStyle = '#2C4C8C';
  pen.fillRect(x + w * 0.64, y + h * 0.69, w * 0.18, h * 0.03);
  pen.fillStyle = '#B3261E';
  pen.fillRect(x + w * 0.64, y + h * 0.72, w * 0.18, h * 0.03);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = '#7B7F82';
    pen.fillRect(x + w * 0.14, y + h * (0.84 + i * 0.03), w * (0.3 + 0.4 * hash(i + 50)), h * 0.01);
  }
}

function tray(pen, x, y, w, h) {
  pen.fillStyle = '#B9BCBE';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#8D9295';
  pen.fillRect(x, y, w, h * 0.08);
  pen.fillRect(x, y + h * 0.92, w, h * 0.08);
  pen.fillStyle = '#DADCDD';
  pen.fillRect(x, y + h * 0.1, w, h * 0.04);
  for (let i = 0; i < 64; i += 1) {
    pen.fillStyle = '#464B4F';
    pen.fillRect(x + (i + 0.3) * (w / 64), y + h * (i % 2 ? 0.26 : 0.52), w * 0.007, h * 0.24);
  }
}

function door(pen, x, y, w, h) {
  pen.fillStyle = '#E5E4DF';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#A9ABA8';
  pen.lineWidth = 5;
  pen.strokeRect(x + 4, y + 4, w - 8, h - 8);
  pen.fillStyle = '#9EA2A3';
  pen.fillRect(x + w * 0.08, y + h * 0.1, w * 0.72, h * 0.64);
  pen.fillStyle = '#1C2328';
  pen.fillRect(x + w * 0.1, y + h * 0.13, w * 0.68, h * 0.58);
  pen.fillStyle = '#3E5059';
  pen.fillRect(x + w * 0.1, y + h * 0.56, w * 0.68, h * 0.15);
  pen.fillStyle = '#56656C';
  for (const v of [0.3, 0.5]) pen.fillRect(x + w * 0.1, y + h * v, w * 0.68, h * 0.015);
  for (let i = 0; i < 6; i += 1) dotAt(pen, x + w * (0.18 + i * 0.1), y + h * 0.48, h * 0.03, '#7D8C92');
  pen.fillStyle = '#3B3F43';
  pen.fillRect(x + w * 0.85, y + h * 0.25, w * 0.05, h * 0.36);
  pen.fillStyle = '#F2C230';
  pen.fillRect(x + w * 0.12, y + h * 0.8, w * 0.22, h * 0.09);
  pen.fillStyle = '#7B7F82';
  pen.fillRect(x + w * 0.4, y + h * 0.82, w * 0.36, h * 0.02);
  pen.fillRect(x + w * 0.4, y + h * 0.86, w * 0.26, h * 0.02);
}

function drawers(pen, x, y, w, h) {
  pen.fillStyle = '#C9C9C4';
  pen.fillRect(x, y, w, h);
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const [dx, dy, dw, dh] = [x + (i * w) / 2 + w * 0.015, y + (j * h) / 3 + h * 0.02, w / 2 - w * 0.03, h / 3 - h * 0.04];
      pen.fillStyle = hash(i * 5 + j) > 0.5 ? '#E2E1DC' : '#D6D5D0';
      pen.fillRect(dx, dy, dw, dh);
      pen.strokeStyle = '#8D8F8C';
      pen.lineWidth = 3;
      pen.strokeRect(dx, dy, dw, dh);
      pen.fillStyle = '#3B3F43';
      pen.fillRect(dx + dw * 0.35, dy + dh * 0.14, dw * 0.3, dh * 0.1);
      pen.fillStyle = '#8A8D8B';
      pen.fillRect(dx + dw * 0.08, dy + dh * 0.6, dw * 0.22, dh * 0.16);
    }
  }
}

function atlas(pen, w, h) {
  pen.fillStyle = '#D0D0CB';
  pen.fillRect(0, 0, w, h);
  const draws = { switches, strip, tray, door, drawers };
  for (const [name, [u0, v0, u1, v1]] of Object.entries(REG)) draws[name](pen, u0 * w, (1 - v1) * h, (u1 - u0) * w, (v1 - v0) * h);
}

// The whiteboard in the ladder bay (42): notes in red, green and blue marker, a sketch of a cell.
const NOTES = [
  ['#C0302A', 'ASTROPHAGE'],
  ['#2E8B4A', '- eats CO2 + light, breeds'],
  ['#2D5DA8', '- stores energy as mass'],
  ['#2D5DA8', '- 96.415 C, always'],
  ['#C0302A', 'TAUMOEBA (Adrian)'],
  ['#2E8B4A', '- eats Astrophage'],
  ['#2D5DA8', '- N2 tolerance?  0.5% > 3.5%'],
  ['#C0302A', 'ROCKY = FRIEND'],
  ['#2E8B4A', '- ammonia, 29 atm, 210 C'],
  ['#2D5DA8', 'Beetles: John Paul George Ringo'],
];
function whiteboard(pen, w, h) {
  pen.fillStyle = '#F3F4F1';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(160,170,175,0.12)';
  for (let i = 0; i < 9; i += 1) pen.fillRect(w * 0.7 * hash(i + 3), h * 0.9 * hash(i + 11), w * 0.3, h * 0.05);
  const line = h / (NOTES.length + 1.2);
  NOTES.forEach(([ink, words], i) => {
    const indent = words.startsWith('-') ? w * 0.12 : w * 0.05;
    const space = (i === 0 ? w * 0.68 : w * 0.94) - indent;
    pen.save();
    pen.translate(indent, line * (i + 1));
    pen.rotate(0.045 * (hash(i + 5) - 0.5));
    text(pen, words, 0, 0, { font: fitFont(pen, words, space, Math.round(line * 0.64), '"Segoe Print", cursive', 600), color: ink, base: 'middle' });
    pen.restore();
  });
  pen.strokeStyle = '#C0302A';
  pen.lineWidth = Math.max(2, w * 0.006);
  pen.beginPath();
  pen.arc(w * 0.84, line * 1.1, line * 0.5, 0, TAU);
  pen.stroke();
  dotAt(pen, w * 0.84, line * 1.1, line * 0.12, '#C0302A');
}

// The small screen on its arm by the glovebox (29): a plot of the culture, blue on white.
function armScreen(pen, w, h) {
  pen.fillStyle = '#0B1014';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E9F1F6';
  pen.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84);
  pen.fillStyle = '#2E6FB8';
  pen.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.12);
  text(pen, 'CULTURE 18', w * 0.1, h * 0.14, { font: fitFont(pen, 'CULTURE 18', w * 0.5, Math.round(h * 0.09), MONO, 700), color: '#FFFFFF', base: 'middle' });
  pen.strokeStyle = '#2E6FB8';
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.beginPath();
  for (let i = 0; i <= 20; i += 1) {
    const [px, py] = [w * (0.12 + i * 0.026), h * (0.82 - 0.5 * (1 - Math.exp(-i / 6)) - 0.04 * Math.sin(i))];
    if (i) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  }
  pen.stroke();
  pen.fillStyle = '#9FB4C4';
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.7, h * (0.3 + i * 0.1), w * 0.2, h * 0.04);
}

// What the microscope's screen shows, by how far it has been turned: the smear, one Astrophage
// cell, a Taumoeba feeding. Green on the film's near-black glass, the magnification in amber.
const VIEWS = [
  ['SMEAR', 'x40'],
  ['ASTROPHAGE', 'x4000'],
  ['TAUMOEBA', 'x4000'],
];
function view(step) {
  return (pen, w, h) => {
    pen.fillStyle = SCREEN.glass;
    pen.fillRect(0, 0, w, h);
    const [cx, cy, r] = [w * 0.5, h * 0.56, h * 0.4];
    dotAt(pen, cx, cy, r, '#0B1A10');
    pen.strokeStyle = SCREEN.green;
    pen.lineWidth = Math.max(1.5, h * 0.008);
    if (step === 0) {
      for (let i = 0; i < 70; i += 1) {
        const [a, d] = [hash(i) * TAU, Math.sqrt(hash(i + 100)) * r * 0.92];
        dotAt(pen, cx + d * Math.cos(a), cy + d * Math.sin(a), h * (0.008 + 0.01 * hash(i + 200)), SCREEN.green);
      }
    } else if (step === 1) {
      for (const k of [0.62, 0.56]) {
        pen.beginPath();
        pen.arc(cx, cy, r * k, 0, TAU);
        pen.stroke();
      }
      for (let i = 0; i < 9; i += 1) dotAt(pen, cx + r * 0.3 * Math.cos(i * 2.4), cy + r * 0.3 * Math.sin(i * 1.7), h * 0.018, SCREEN.dim);
      dotAt(pen, cx - r * 0.1, cy + r * 0.05, r * 0.14, '#1F5A33');
    } else {
      pen.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const a = (i / 40) * TAU;
        const k = r * (0.45 + 0.12 * Math.sin(a * 3) + 0.06 * Math.sin(a * 5 + 1));
        const [px, py] = [cx - r * 0.1 + k * Math.cos(a), cy + k * Math.sin(a)];
        if (i) pen.lineTo(px, py);
        else pen.moveTo(px, py);
      }
      pen.stroke();
      for (let i = 0; i < 4; i += 1) dotAt(pen, cx - r * 0.1 + r * 0.2 * Math.cos(i * 1.6), cy + r * 0.2 * Math.sin(i * 1.6), h * 0.02, SCREEN.green);
      for (let i = 0; i < 8; i += 1) dotAt(pen, cx + r * (0.55 + 0.25 * hash(i + 9)), cy + r * (hash(i + 19) - 0.5), h * 0.015, SCREEN.green);
    }
    const [title, mag] = VIEWS[step];
    text(pen, title, w * 0.05, h * 0.1, { font: fitFont(pen, title, w * 0.6, Math.round(h * 0.1), MONO, 700), color: SCREEN.green, base: 'middle' });
    text(pen, mag, w * 0.95, h * 0.1, { font: fitFont(pen, mag, w * 0.28, Math.round(h * 0.1), MONO, 700), color: SCREEN.amber, align: 'right', base: 'middle' });
    pen.fillStyle = SCREEN.amber;
    pen.fillRect(w * 0.06, h * 0.9, w * 0.14, h * 0.015);
  };
}

// Materials of the lab's own, made once: the panel picture, the lit backs of the glovebox and the
// sample bay, the ceiling panels, the small amber lamps on Rocky's side, the black of the arm ports,
// the blue-grey of the large hatch, copper, the bags hung on the racks and grey boxes.
let own = null;
const glass = (colour, opacity, side = THREE.DoubleSide) => basic(colour, { opacity, side, depthWrite: false });

// What each is made of (storyboard/wear): a photographed set over the colour it has, and a little
// use. `deep` presses the picture on it into it, its keys and slots raised and sunk.
const USED = { ship: 'hailmary', ahead: 0, room: 'room', grime: 0.14, spread: 0.06, chips: 0, relief: 0.1, dirt: '#2C2824', fill: 1.4 };
const FINISHES = {
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [0.9, 2.2, 1.4], mirror: 0.2 },
  paint: { set: 'steel', setScale: 0.9, setStrength: [0.4, 1, 0.8], mirror: 0.35 },
  metal: { set: 'metal', setScale: 0.24, setStrength: [0.6, 1.6, 1.2], mirror: 0.8, fill: 1.8 },
  hide: { set: 'leather', setScale: 0.3, setStrength: [0.4, 2, 1.2], mirror: 0.2, fill: 2 },
  cloth: { set: 'canvas', setScale: 0.16, setStrength: [0.2, 0.9, 0.5] },
  lit: { set: 'plastic', setScale: 0.6, setStrength: [0.6, 1.4, 1], fill: 13 },  // under the glovebox's own strip
  warm: { set: 'plastic', setScale: 0.6, setStrength: [0.9, 2.2, 1.4], mirror: 0.2, fill: 2.6 },
};
const FINISHED = {
  panel: ['enamel', 1.6], facing: ['enamel'], gloveLiner: ['lit', 1], capOrange: ['enamel'], warmPanel: ['warm', 2],
  black: ['hide'], gasket: ['hide'],
  frame: ['paint'], blueGrey: ['paint'], boxGrey: ['paint'], fwdPaint: ['paint'], fwdStripe: ['paint'],
  frameSteel: ['metal'], brushed: ['metal'], copper: ['metal'], warmSteel: ['paint'],
  bagYellow: ['cloth'], bagBlue: ['cloth'], bagOrange: ['cloth'], bagWhite: ['cloth'],
};
function worn(material, finish, deep = 0) {
  const bump = deep ? relief(material.map?.image, { strength: deep, wrap: material.map.wrapS === THREE.RepeatWrapping }) : null;
  if (bump) {
    [bump.wrapS, bump.wrapT] = [material.map.wrapS, material.map.wrapT];
    bump.repeat.copy(material.map.repeat);
    material.normalMap = bump;
  }
  return wear(material, { ...USED, ...FINISHES[finish] });
}

function ownMaterials() {
  if (own) return own;
  own = {
    panel: Object.assign(std('#DBDAD1', { rough: 0.6, metal: 0.1 }), { map: canvasTex(1024, 1024, atlas) }),
    facing: std('#C9C7BC', { rough: 0.6, metal: 0.1 }),
    glow: basic('#CFE8E1', { fog: false }),
    light: basic('#F4F3EC', { fog: false }),
    green: basic('#5BE37A', { fog: false }),
    amber: basic('#FFC777', { fog: false }),
    black: std('#353D40', { rough: 0.8 }),
    frame: std('#818C8C', { rough: 0.54, metal: 0.24 }),
    frameSteel: std('#B0B4AD', { rough: 0.42, metal: 0.6 }),
    gasket: std('#2B2F30', { rough: 0.8 }),
    brushed: std('#ABB2AF', { rough: 0.4, metal: 0.6 }),
    blueGrey: std('#405769', { rough: 0.55, metal: 0.3 }),
    copper: std('#AE8C65', { rough: 0.45, metal: 0.6 }),
    bagYellow: std('#C9A35C', { rough: 0.95 }),
    bagBlue: std('#8DB1C7', { rough: 0.95 }),
    bagOrange: std('#C5743C', { rough: 0.95 }),
    bagWhite: std('#D8D6CE', { rough: 0.95 }),
    capOrange: std('#F2771E', { rough: 0.6 }),
    boxGrey: std('#A8ACAF', { rough: 0.6, metal: 0.2 }),
    window: glass('#B5D7D7', 0.09),
    vessel: glass('#CAEAF0', 0.12, THREE.FrontSide),
    optic: basic('#50777F', { fog: false }),
    glintGlass: glass('#DFF4F4', 0.34, THREE.FrontSide),
    gloveLiner: Object.assign(std('#9AABA5', { rough: 0.68 }), { map: canvasTex(384, 256, gloveLiner) }),
    warmSteel: std('#AD9068', { rough: 0.5, metal: 0.25 }),
    warmPanel: Object.assign(std('#C9A575', { rough: 0.7, metal: 0.13 }), { map: tiled(256, 256, tubePanels) }),
    fwdPaint: std('#365E70', { rough: 0.62, metal: 0.1 }),
    fwdStripe: std('#A7523E', { rough: 0.63 }),
  };
  for (const [name, [finish, deep]] of Object.entries(FINISHED)) worn(own[name], finish, deep);
  return own;
}

function gloveLiner(pen, w, h) {
  const tint = pen.createLinearGradient(0, 0, 0, h);
  tint.addColorStop(0, '#B6CECB');
  tint.addColorStop(0.26, '#81938C');
  tint.addColorStop(1, '#626C65');
  pen.fillStyle = tint;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = '#657470';
    pen.fillRect(w * (0.04 + i * 0.12), h * 0.74, w * 0.008, h * 0.11);
  }
}

function tubePanels(pen, w, h) {
  pen.fillStyle = '#A08C71';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const [x, y] = [col * w / 5, row * h / 3];
      pen.fillStyle = col % 2 ? '#B9A687' : '#958066';
      pen.fillRect(x + 2, y + 3, w / 5 - 4, h / 3 - 6);
      pen.fillStyle = '#D7B991';
      pen.fillRect(x + 3, y + 4, w / 5 - 6, 2);
      for (let i = 0; i < 6; i += 1) {
        pen.fillStyle = '#776957';
        pen.fillRect(x + 9 + i * 5, y + h / 3 - 14, 2, 7);
      }
    }
  }
}

///////////////
// The pieces of the lab
///////////////

// A plain rack bay on side s (+1 the +x side) from z0 to z1: posts either end, three shelves,
// drawers at its foot, and on each shelf a box or two, a panel or a bag hung from the shelf over it.
const BAGS = ['bagYellow', 'bagBlue', 'bagOrange', 'bagWhite'];
// A stuffed cloth bag about c, its axes u (long), v (the way it is puffed up) and w, inside those half
// sizes: pillowed, a little uneven, a strap pulled round it at each of `straps` (-1 to 1 along u).
const [PLAN, PUFF] = [0.42, 0.72];
function sack(into, colour, c, [u, v, w], half, straps = [-0.48, 0.48]) {
  const put = (a, b, d) => add(add(add(c, u, a * half[0]), v, b * half[1]), w, d * half[2]);
  const pow = (k, e) => Math.sign(k) * Math.abs(k) ** e;
  const [sides, rows] = [24, 8];
  const seed = c[0] * 7 + c[1] * 3 + c[2] * 11;
  const skin = (i, j) => {
    const [a, b] = [((i % sides) / sides) * TAU, PI * (j / rows - 0.5)];
    const k = 1 - 0.035 * Math.cos(b) * (0.5 + 0.5 * Math.sin(a * 5 + seed) * Math.sin(b * 3 + a * 2 + seed));
    return put(k * pow(Math.cos(b), PUFF) * pow(Math.cos(a), PLAN), pow(Math.sin(b), PUFF), k * pow(Math.cos(b), PUFF) * pow(Math.sin(a), PLAN));
  };
  const outward = (points) => sub(points.reduce((sum, p) => add(sum, p, 1 / points.length), [0, 0, 0]), c);
  soft(into[colour], (part) => {
    for (let i = 0; i < sides; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const points = j === 0 ? [skin(0, 0), skin(i + 1, 1), skin(i, 1)]
          : j === rows - 1 ? [skin(i, j), skin(i + 1, j), skin(0, rows)]
            : [skin(i, j), skin(i + 1, j), skin(i + 1, j + 1), skin(i, j + 1)];
        if (points.length === 3) tri(part, ...points, outward(points));
        else quad(part, points, outward(points));
      }
    }
  }, 1.4);
  // How far out the bag reaches at f along it, on the bearing a round it.
  const reach = (f, a) => {
    let [lo, hi] = [0, 1.5];
    for (let i = 0; i < 12; i += 1) {
      const m = (lo + hi) / 2;
      const flat = (Math.abs(f) ** (2 / PLAN) + Math.abs(m * Math.cos(a)) ** (2 / PLAN)) ** (PLAN / PUFF);
      if (flat + Math.abs(m * Math.sin(a)) ** (2 / PUFF) < 1) lo = m;
      else hi = m;
    }
    return lo;
  };
  const wide = 0.011 / half[0];
  for (const f of straps) {
    soft(into.gasket, (part) => {
      for (let i = 0; i < 24; i += 1) {
        const p = (k, e, proud) => {
          const a = (k / 24) * TAU;
          const r = reach(f, a) + proud;
          return put(f + e * wide, r * Math.sin(a), r * Math.cos(a));
        };
        const out = sub(p(i + 0.5, 0, 0), put(f, 0, 0));
        quad(part, [p(i, -1, 0.02), p(i + 1, -1, 0.02), p(i + 1, 1, 0.02), p(i, 1, 0.02)], out);
        for (const e of [-1, 1]) quad(part, [p(i, e, 0.02), p(i + 1, e, 0.02), p(i + 1, e, -0.04), p(i, e, -0.04)], u.map((k) => k * e));
      }
    }, 0.7);
    const top = reach(f, PI / 2);
    block(into.brushed, put(f, top + 0.03, 0.12), [u, v, w], [0.015, 0.004, 0.017]);
  }
}
function pouch(into, colour, c, [w, h, d], angle = 0) {
  const u = [Math.cos(angle), 0, Math.sin(angle)];
  sack(into, colour, c, [u, [0, 1, 0], [-u[2], 0, u[0]]], [w / 2, h / 2, d / 2]);
}

// The way across and the way up of a face looked at from in front, as a plaque's picture has them.
const faceOn = (n) => {
  const right = unit(cross(neg(n), [0, 1, 0]));
  return [right, cross(right, neg(n))];
};

// A cabinet's front about c facing n: real drawers in a dark gap, each an eased slab with a bent
// metal pull and a printed card; `small` ones, on a box, have a slot to pull by.
const CARD = [0.777, 0.614, 0.973, 0.667];
function drawerFront(into, c, n, w, h, { cols = 2, rows = 3, small = false } = {}) {
  const [right, up] = faceOn(n);
  const at = (a, b, d) => add(add(add(c, right, a), up, b), n, d);
  const [cw, ch] = [w / cols, h / rows];
  const gap = small ? 0.002 : 0.0035;
  quad(into.gasket, [at(-w / 2, -h / 2, 0), at(w / 2, -h / 2, 0), at(w / 2, h / 2, 0), at(-w / 2, h / 2, 0)], n);
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const [a, b] = [(i + 0.5) * cw - w / 2, (j + 0.5) * ch - h / 2];
      const thick = small ? 0.003 : 0.008;
      block(into.facing, at(a, b, thick), [right, up, n], [cw / 2 - gap, ch / 2 - gap, thick], ['-w']);
      const face = thick * 2;
      const pull = Math.min(0.075, cw * 0.17);
      if (small) block(into.gasket, at(a, b + ch * 0.2, face), [right, up, n], [pull, Math.min(0.006, ch * 0.08), 0.0015], ['-w']);
      else pipe(into.brushed, [at(a - pull, b + ch * 0.2, face - 0.002), at(a - pull, b + ch * 0.2, face + 0.018), at(a + pull, b + ch * 0.2, face + 0.018), at(a + pull, b + ch * 0.2, face - 0.002)], 0.005, 8);
      const card = Math.min(0.09, cw * 0.36);
      plaque(into.panel, at(a - cw / 2 + gap + card * 0.72, b - ch * 0.2, face + 0.001), n, card, Math.min(card * 0.32, ch * 0.3), CARD);
    }
  }
}

// An incubator's door about c facing n: its picture, a rolled metal rim round the window, a pane
// in it and a bar to pull it by.
function doorFront(into, c, n, w, h) {
  const [right, up] = faceOn(n);
  plaque(into.panel, c, n, w, h, REG.door);
  const middle = add(add(c, right, -0.06 * w), up, 0.08 * h);
  const at = ([a, b], d) => add(add(add(middle, right, a), up, b), n, d);
  const line = (grow, round) => rounded(0.68 * w + grow, 0.58 * h + grow, round, 5);
  roll(into.frameSteel, at, [[line(0.034, 0.026), 0], [line(0.032, 0.025), 0.007], [line(0.022, 0.021), 0.012], [line(0.01, 0.016), 0.012], [line(0, 0.012), 0.006], [line(-0.004, 0.011), 0.001]], n);
  quad(into.window, [at([-0.34 * w, -0.29 * h], 0.005), at([0.34 * w, -0.29 * h], 0.005), at([0.34 * w, 0.29 * h], 0.005), at([-0.34 * w, 0.29 * h], 0.005)], n);
  const bar = (b, d) => add(add(add(c, right, 0.375 * w), up, b * h), n, d);
  pipe(into.brushed, [bar(0.23, 0), bar(0.23, 0.022), bar(-0.09, 0.022), bar(-0.09, 0)], 0.006, 8);
}

// What stands out of a switch panel's picture (half k of it), w by h about c facing n: its knobs
// turned and pointed, its toggles, its lit lenses.
function switchGear(into, c, n, w, h, k) {
  const [right, up] = faceOn(n);
  const at = (a, b, d = 0) => add(add(add(c, right, (0.02 + 0.96 * a - 0.5) * w), up, (0.5 - b) * h), n, d);
  const knobAt = (a, b, r, colour, seed) => {
    turn(into[colour], at(a, b), n, [[0, r], [0.005, r], [0.008, r * 0.76], [0.021, r * 0.68], [0.024, r * 0.52], [0.024, 0]], 16);
    const lean = 1.9 * (hash(seed) - 0.5);
    const way = add(right.map((v) => v * Math.sin(lean)), up, Math.cos(lean));
    block(into.gasket, add(at(a, b, 0.0245), way, r * 0.32), [cross(way, n), way, n], [0.0013, r * 0.3, 0.0012]);
  };
  for (let i = 0; i < 7; i += 1) knobAt(0.08 + i * 0.135, 0.22, h * 0.046, redKnob(k, i) ? 'red' : i === 4 ? 'capOrange' : 'white', k * 40 + i);
  for (let i = 0; i < 5; i += 1) knobAt(0.12 + i * 0.19, 0.8, h * 0.036, 'white', k * 40 + i + 20);
  for (let i = 0; i < 10; i += 1) ringAt(into[greenLamp(k, i) ? 'green' : 'amber'], at(0.06 + i * 0.095, 0.36, 0.0015), n, 0, h * 0.0105, 10);
  for (let i = 0; i < 11; i += 1) {
    const foot = at(0.07 + i * 0.085, 0.565);
    turn(into.brushed, foot, unit(add(n, up, raised(k, i) ? 0.55 : -0.55)), [[0, 0.0032], [0.02, 0.005], [0.023, 0.0035], [0.024, 0]], 8, 1.1);
  }
}

function bay(into, s, z0, z1, seed) {
  const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
  const [zc, len] = [(lo + hi) / 2, hi - lo];
  const X = (d) => s * d;
  const n = [-s, 0, 0];
  for (const z of [lo + 0.02, hi - 0.02]) cube(into.rackFrame, 0.14, HEADER - Y, 0.04, X(RF + 0.07), (Y + HEADER) / 2, z);
  for (const y of SHELVES) cube(into.rackFrame, 0.42, 0.025, len - 0.04, X(RF + 0.24), y, zc);
  cube(into.white, 0.36, SHELVES[0] - Y - 0.03, len - 0.06, X(1.3), (Y + SHELVES[0]) / 2 - 0.01, zc);
  drawerFront(into, [X(1.118), (Y + SHELVES[0]) / 2 - 0.01, zc], n, len - 0.08, SHELVES[0] - Y - 0.06, { cols: len > 0.6 ? 2 : 1 });
  const levels = [[SHELVES[0], SHELVES[1]], [SHELVES[1], SHELVES[2]], [SHELVES[2], HEADER]];
  levels.forEach(([y0, y1], i) => {
    const k = hash(seed * 7 + i);
    const h = y1 - y0 - 0.04;
    if (k < 0.4 || i === 2) {
      const split = 0.35 + 0.3 * hash(seed + i * 3);
      for (const [a, b, c] of [[lo + 0.04, lo + len * split, 0], [lo + len * split + 0.02, hi - 0.04, 1]]) {
        const bh = h * (0.55 + 0.4 * hash(seed * 3 + i + c));
        moulded(into[hash(seed + i + c * 5) > 0.5 ? 'white' : 'boxGrey'], 0.34, bh, b - a, X(1.29), y0 + 0.0125 + bh / 2, (a + b) / 2, 0.022, 2);
        const label = [X(1.118), y0 + 0.0125 + bh * 0.65, (a + b) / 2];
        drawerFront(into, label, n, (b - a) * 0.64, bh * 0.44, { cols: 1, rows: bh > 0.3 ? 3 : 2, small: true });
      }
    } else if (k < 0.75) {
      const colour = BAGS[Math.floor(hash(seed * 11 + i) * BAGS.length) % BAGS.length];
      const bh = h * 0.85;
      sack(into, colour, [X(1.2), y1 - 0.03 - bh / 2, zc], [unit([0, -0.12 * s, 1]), n, unit([0, 1, 0.12 * s])], [len * 0.36, 0.11, bh / 2], [-0.4, 0.4]);
    } else {
      moulded(into.boxGrey, 0.34, h, len - 0.08, X(1.3), y0 + 0.0125 + h / 2, zc, 0.022, 2);
      plaque(into.panel, [X(1.128), y0 + 0.0125 + h / 2, zc], n, len - 0.1, h - 0.03, slice(REG.switches, i % 2, 2));
    }
  });
}

// A red fire extinguisher standing at [x, y, z]: the bottle, its black head and hose, a bracket.
function extinguisher(into, [x, y, z], high = 0.42) {
  turn(into.red, [x, y, z], [0, 1, 0], [[0, 0], [0, 0.056], [0.005, 0.063], [0.014, 0.065], [high - 0.036, 0.065], [high - 0.022, 0.062], [high - 0.009, 0.053], [high, 0.044], [high, 0]], 24);
  can(into.white, [x, y + high, z], [x, y + high + 0.045, z], 0.042, 12);
  sleeve(into.gasket, [x, y, z], [0, 1, 0], 0.068, high * 0.30, high * 0.37, 24, false);
  sleeve(into.white, [x, y, z], [0, 1, 0], 0.0665, high * 0.61, high * 0.72, 24, false);
  can(into.dark, [x, y + high, z], [x, y + high + 0.06, z], 0.03, 8);
  cube(into.dark, 0.03, 0.02, 0.1, x, y + high + 0.07, z + 0.03);
  pipe(into.dark, [[x, y + high + 0.04, z - 0.03], [x, y + high * 0.6, z - 0.08], [x, y + high * 0.35, z - 0.075]], 0.012, 4);
  cube(into.steel, 0.02, 0.05, 0.16, x + Math.sign(x) * 0.07, y + high * 0.7, z);
}

// The ladder bay at the lab's +z end (34, 42): dark, the whiteboard on its -x wall, rack bays and a
// white panel with the fire extinguisher and an orange pipe on its +x.
function ladderBay(into, zone) {
  const [z0, z1] = [FACES.bay, B.z[1]];
  const W = LAYOUT.whiteboard;
  const [wz, wy, ww, wh] = [1.22, (W.y[0] + W.y[1]) / 2 - 0.25, 0.85, 1.12];
  const tilt = 0.40;
  const n = [Math.cos(tilt), -Math.sin(tilt), 0];
  const up = [Math.sin(tilt), Math.cos(tilt), 0];
  const edge = [0, 0, 1];
  const c = [-1.21, wy, wz];
  const board = sign(zone, ww, wh, whiteboard, { x: c[0], y: wy, z: wz, ry: PI / 2, ppm: 420, fog: false });
  board.name = 'hm-lab-whiteboard';
  board.rotateX(tilt);
  block(into.white, add(c, n, -0.023), [n, up, edge], [0.018, wh / 2 + 0.029, ww / 2 + 0.03]);
  for (const side of [-1, 1]) {
    block(into.frameSteel, add(c, up, side * (wh / 2 + 0.02)), [n, up, edge], [0.024, 0.021, ww / 2 + 0.04]);
    block(into.frame, add(c, edge, side * (ww / 2 + 0.02)), [n, up, edge], [0.024, wh / 2 + 0.035, 0.018]);
    block(into.light, add(add(c, edge, side * (ww / 2 + 0.053)), n, 0.003), [n, up, edge], [0.012, wh * 0.28, 0.012]);
  }
  cube(into.white, 0.3, W.y[0] - Y - 0.08, ww, B.x[0] + 0.15, (Y + W.y[0] - 0.08) / 2, wz);
  drawerFront(into, [B.x[0] + 0.301, (Y + W.y[0] - 0.08) / 2, wz], [1, 0, 0], ww - 0.04, W.y[0] - Y - 0.12, { rows: 2 });
  bay(into, 1, z0, z0 + 0.42, 3);
  bay(into, 1, z0 + 0.42, z0 + 0.84, 4);
  cube(into.white, 0.04, HEADER - Y, z1 - z0 - 0.86, B.x[1] - 0.04, (Y + HEADER) / 2, (z0 + 0.86 + z1) / 2);
  cube(into.frame, 0.85, 1.65, 0.045, -0.48, Y + 0.87, z1 - 0.045);
  sign(zone, 0.53, 0.56, whiteboard, { x: -0.62, y: 17.95, z: z1 - 0.077, ry: PI, ppm: 380, fog: false });
  extinguisher(into, [-0.27, Y + 0.96, z1 - 0.20]);
  pipe(into.orange, [[-0.12, Y + 0.06, z1 - 0.13], [-0.12, Y + 0.92, z1 - 0.13], [0.01, Y + 1.13, z1 - 0.13], [0.01, TOP - 0.1, z1 - 0.13]], 0.035, 8);
  pouch(into, 'bagBlue', [-1.3, 18.37, 0.86], [0.19, 0.39, 0.25], 0.15);
  for (const s of [-1, 1]) cube(into.rackFrame, 0.45, TOP - HEADER, z1 - z0, s * (B.x[1] - 0.225), (HEADER + TOP) / 2, (z0 + z1) / 2, [s > 0 ? '+u' : '-u']);
  // The bay's ceiling: dark panels.
  for (let z = z0 + 0.15; z < z1 - 0.1; z += 0.48) {
    cube(into.dark, 0.61, 0.03, 0.36, 0.75, TOP - 0.03, z);
    plaque(into.panel, [0.75, TOP - 0.046, z], [0, -1, 0], 0.54, 0.28, REG.tray, [0, 0, -1]);
  }
}

// The hatchway into the lab proper (34): a wall across at HW.z, a rectangular opening with rounded
// corners at its head and deep jambs, its frame on the bay side dark and studded.
function hatchway(into) {
  const opening = roundedHole(B.x[1] - HW.half, B.x[1] + HW.half, Y, HW.high, HW.corner, { steps: 12 });
  wall(into.dark, [B.x[1], FACES.bay], [B.x[0], FACES.bay], Y, TOP, [0, FACES.bay + 1], [opening]);
  wall(into.rackFrame, [B.x[1], FACES.lab], [B.x[0], FACES.lab], Y, TOP, [0, FACES.lab - 1], [opening]);
  // The opening's outline in the room (x, y), its foot left open; the jambs and head swept through.
  const line = opening.map(([u, y]) => [B.x[1] - u, y]);
  const centre = [0, (Y + HW.high) / 2];
  soft(into.rackFrame, (part) => line.slice(1).forEach((a, i) => {
    const b = line[(i + 2) % line.length];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = unit([centre[0] - mid[0], centre[1] - mid[1], 0]);
    quad(part, [[a[0], a[1], FACES.lab], [b[0], b[1], FACES.lab], [b[0], b[1], FACES.bay], [a[0], a[1], FACES.bay]], inward);
  }));
  const trim = (width) => roundedHole(B.x[1] - HW.half - width, B.x[1] + HW.half + width, Y, HW.high + width, HW.corner + width, { steps: 12 }).map(([u, y]) => [B.x[1] - u, y]);
  const [mid, outer] = [trim(0.039), trim(0.114)];
  const at = ([x, y], z) => [x, y, z];
  joinFace(into.gasket, at, line, mid, FACES.bay + 0.021, FACES.bay + 0.023, [0, 0, 1]);
  roll(into.brushed, at, [[mid, FACES.bay + 0.016], [trim(0.045), FACES.bay + 0.024], [trim(0.1), FACES.bay + 0.022], [trim(0.11), FACES.bay + 0.016], [outer, FACES.bay + 0.002]], [0, 0, 1]);
  roll(into.frame, at, [[line, FACES.lab - 0.008], [trim(0.007), FACES.lab - 0.018], [trim(0.02), FACES.lab - 0.022], [trim(0.096), FACES.lab - 0.02], [trim(0.108), FACES.lab - 0.014], [outer, FACES.lab - 0.002]], [0, 0, -1]);
  const bolt = trim(0.071);
  for (let i = 1; i < mid.length; i += 1) {
    const [a, b] = [bolt[i], bolt[(i + 1) % mid.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 0.06 && i % 2) continue;  // round the corners, a stud to every other step
    for (let d = 0.023; d < long; d += 0.065) {
      const k = d / long;
      ringAt(into.frameSteel, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, FACES.bay + 0.023], [0, 0, 1], 0, 0.008, 8);
    }
  }
}

// The glovebox built into the +x rack (29): drawers under it, a sloped window with two round black
// arm ports and the gloves hanging in, its inside lit, the switch panels over it.
function glovebox(into) {
  const G = LAYOUT.gloveBox;
  const [z0, z1] = [G.z[0] + 0.03, G.z[1] - 0.03];
  const [zc, len] = [(z0 + z1) / 2, z1 - z0];
  const sill = G.y[0] + 0.1;
  const head = 17.88;
  const [fx, cx] = [0.97, 1.12];                      // the window's foot and head, x
  const out = unit([-(head - sill), cx - fx, 0]);     // the window's face, out into the lab
  const up = unit([cx - fx, head - sill, 0]);
  for (const z of [z0 - 0.02, z1 + 0.02]) cube(into.rackFrame, 0.14, HEADER - Y, 0.04, RF + 0.07, (Y + HEADER) / 2, z);
  cube(into.white, 0.48, G.y[0] - Y, len, 1.26, (Y + G.y[0]) / 2, zc);
  drawerFront(into, [1.019, (Y + G.y[0]) / 2, zc], [-1, 0, 0], len - 0.04, G.y[0] - Y - 0.05, { cols: 3, rows: 2 });
  cube(into.white, 0.55, sill - G.y[0], len + 0.04, 1.225, (G.y[0] + sill) / 2, zc);
  const glassEdge = (z, t) => [fx + t * (cx - fx), sill + t * (head - sill), z];
  quad(into.window, [glassEdge(z0, 0), glassEdge(z1, 0), glassEdge(z1, 1), glassEdge(z0, 1)], out);
  quad(into.glintGlass, [glassEdge(z0 + 0.04, 0.89), glassEdge(z1 - 0.04, 0.89), glassEdge(z1 - 0.04, 0.92), glassEdge(z0 + 0.04, 0.92)].map((p) => add(p, out, 0.001)), out);
  // The window's frame, the sides of the box, its lit back, its floor and roof.
  cube(into.white, 0.06, 0.04, len, fx + 0.02, sill + 0.01, zc);
  cube(into.white, 0.08, 0.05, len, cx + 0.03, head + 0.01, zc);
  for (const z of [z0 + 0.02, z1 - 0.02, zc]) block(into.white, [(fx + cx) / 2, (sill + head) / 2, z], [up, out, [0, 0, 1]], [Math.hypot(cx - fx, head - sill) / 2, 0.02, z === zc ? 0.012 : 0.03]);
  for (const [z, f] of [[z0, -1], [z1, 1]]) {
    const side = [[fx - 0.02, G.y[0], z], [1.5, G.y[0], z], [1.5, head + 0.02, z], [cx, head + 0.02, z]];
    quad(into.white, side, [0, 0, f]);
    quad(into.white, side, [0, 0, -f]);
  }
  plaque(into.gloveLiner, [1.46, (head + sill) / 2, zc], [-1, 0, 0], len, head - sill, [0, 0, 1, 1]);
  cube(into.glow, 0.14, 0.012, len - 0.12, 1.37, head - 0.012, zc);
  for (const y of [sill + 0.22, sill + 0.55]) {
    cube(into.brushed, 0.15, 0.023, len - 0.09, 1.385, y, zc);
    cube(into.frameSteel, 0.016, 0.032, len - 0.09, 1.307, y, zc);
    for (const dz of [-0.44, -0.31, 0.22, 0.39]) {
      const at = [1.4, y, zc + dz];
      can(into.vessel, at, [at[0], y + 0.11, at[2]], 0.027, 8);
      can(into.white, [at[0], y + 0.11, at[2]], [at[0], y + 0.13, at[2]], 0.025, 8);
    }
  }
  quad(into.white, [[fx, sill + 0.002, z0], [1.47, sill + 0.002, z0], [1.47, sill + 0.002, z1], [fx, sill + 0.002, z1]], [0, 1, 0]);
  quad(into.white, [[cx, head, z0], [1.47, head, z0], [1.47, head, z1], [cx, head, z1]], [0, -1, 0]);
  // The two arm ports, their black rings standing proud of the glass, the gloves hanging in.
  for (const z of [zc - 0.27, zc + 0.27]) {
    const c = [fx + (cx - fx) * 0.47, sill + (head - sill) * 0.47, z];
    turn(into.black, c, out, [[-0.065, 0.164], [0.003, 0.164], [0.011, 0.161], [0.016, 0.153], [0.016, 0.131], [0.011, 0.123], [0.003, 0.12], [-0.08, 0.12]], 36);
    ringAt(into.brushed, add(c, out, 0.017), out, 0.138, 0.146, 36);
    const wrist = add(add(c, out, -0.3), [0, -1, 0], 0.13);
    const fold = add(add(c, out, -0.13), [0, -1, 0], 0.022);
    sleeve(into.gasket, c, out, 0.111, -0.14, -0.078, 32, true);
    ringAt(into.black, add(c, out, -0.144), out, 0.078, 0.109, 32);
    rod(into.black, fold, wrist, 0.073, 12);
    for (const d of [0.21, 0.42, 0.66]) {
      const crease = add(fold, sub(wrist, fold), d);
      sleeve(into.gasket, crease, unit(sub(fold, wrist)), 0.078, -0.008, 0.008, 18, false);
    }
    block(into.black, add(wrist, [0, -0.052, 0]), [unit(sub(wrist, c)), [0, 1, 0], [0, 0, 1]], [0.07, 0.04, 0.07]);
    for (const dz of [-0.034, -0.004, 0.024]) rod(into.black, add(wrist, [0, -0.045, dz]), add(wrist, [0.036, -0.104, dz * 1.16]), 0.012, 5);
  }
  // A wash bottle and a flask inside.
  can(into.white, [1.32, sill, zc + 0.02], [1.32, sill + 0.17, zc + 0.02], 0.04, 10);
  rod(into.white, [1.32, sill + 0.17, zc + 0.02], [1.27, sill + 0.24, zc + 0.02], 0.006, 4);
  can(into.glass, [1.35, sill, zc - 0.15], [1.35, sill + 0.12, zc - 0.15], 0.05, 10);
  // The switch panels over it, in two, and a tray under the header.
  cube(into.white, 0.38, G.y[1] - head - 0.02, len + 0.04, 1.31, (head + 0.02 + G.y[1]) / 2, zc);
  const panelY = (head + 0.02 + G.y[1]) / 2;
  for (let k = 0; k < 2; k += 1) {
    const z = z0 + (len * (2 * k + 1)) / 4;
    plaque(into.panel, [1.119, panelY, z], [-1, 0, 0], len / 2 - 0.03, G.y[1] - head - 0.06, slice(REG.switches, k, 2));
    switchGear(into, [1.119, panelY, z], [-1, 0, 0], len / 2 - 0.03, G.y[1] - head - 0.06, k);
  }
  cube(into.rackFrame, 0.42, HEADER - G.y[1], len + 0.04, 1.29, (G.y[1] + HEADER) / 2, zc);
  plaque(into.panel, [1.079, (G.y[1] + HEADER) / 2, zc], [-1, 0, 0], len * 0.6, HEADER - G.y[1] - 0.06, REG.tray);
  const grille = (grow, round) => rounded(len * 0.6 + grow, HEADER - G.y[1] - 0.06 + grow, round, 4);
  roll(into.frame, ([a, b], d) => [1.08 - d, (G.y[1] + HEADER) / 2 + b, zc + a], [[grille(0.03, 0.03), 0], [grille(0.027, 0.028), 0.008], [grille(0.012, 0.022), 0.012], [grille(-0.008, 0.013), 0.01], [grille(-0.016, 0.009), 0.002]], [-1, 0, 0]);
}

// The sample bay beside the glovebox (29): drawers at its foot, a lit open shelf of bottles and
// clear boxes with tubing among them, two instruments over it, and the small screen on its arm.
function sampleBay(into, zone) {
  const [z0, z1] = [LAYOUT.gloveBox.z[1] + 0.01, FACES.lab];
  const [zc, len] = [(z0 + z1) / 2, z1 - z0];
  const [lo, hi] = [16.97, 17.9];
  cube(into.rackFrame, 0.14, HEADER - Y, 0.04, RF + 0.07, (Y + HEADER) / 2, z1 - 0.02);
  cube(into.white, 0.42, lo - Y - 0.01, len - 0.06, 1.29, (Y + lo) / 2, zc);
  drawerFront(into, [1.079, (Y + lo) / 2, zc], [-1, 0, 0], len - 0.1, lo - Y - 0.06);
  cube(into.brushed, 0.022, hi - lo, len, 1.48, (lo + hi) / 2, zc);
  cube(into.glow, 0.16, 0.012, len - 0.10, 1.37, hi - 0.013, zc);
  for (const y of [lo, 17.44, hi]) cube(into.white, 0.4, 0.02, len - 0.06, 1.28, y, zc);
  for (let i = 0; i < 3; i += 1) {
    const z = z0 + 0.12 + i * 0.2;
    can(into.glass, [1.27, lo + 0.01, z], [1.27, lo + 0.22, z], 0.05, 10);
    can(into.white, [1.27, lo + 0.22, z], [1.27, lo + 0.26, z], 0.03, 8);
    can(into.bagYellow, [1.27, lo + 0.01, z], [1.27, lo + 0.08, z], 0.051, 10);
  }
  for (let i = 0; i < 2; i += 1) {
    const z = z0 + 0.16 + i * 0.3;
    cube(into.window, 0.24, 0.16, 0.24, 1.3, 17.53, z);
    for (const y of [17.452, 17.61]) cube(into.frameSteel, 0.261, 0.015, 0.256, 1.3, y, z);
    for (const dz of [-0.12, 0.12]) cube(into.brushed, 0.022, 0.16, 0.015, 1.18, 17.53, z + dz);
  }
  pipe(into.white, [[1.2, 17.0, z0 + 0.05], [1.14, 17.3, z0 + 0.25], [1.18, 17.5, z0 + 0.5], [1.3, 17.82, z0 + 0.6]], 0.008, 4);
  for (let i = 0; i < 2; i += 1) {
    const z = z0 + len * (0.27 + i * 0.47);
    moulded(into.white, 0.34, 0.16, len * 0.4, 1.31, hi + 0.1, z, 0.022, 2);
    plaque(into.panel, [1.139, hi + 0.1, z], [-1, 0, 0], len * 0.36, 0.12, slice(REG.switches, i, 3));
  }
  cube(into.boxGrey, 0.4, HEADER - hi - 0.26, len - 0.04, 1.3, (hi + 0.22 + HEADER) / 2, zc);
  drawerFront(into, [1.099, (hi + 0.22 + HEADER) / 2, zc], [-1, 0, 0], len - 0.09, HEADER - hi - 0.32, { cols: 1, rows: 2 });
  // The small screen on its arm, turned toward the lab, a dark case behind it.
  const at = [1.075, 17.74, z1 - 0.1];
  const ry = -PI / 2 + 0.45;
  const facing = [Math.sin(ry), 0, Math.cos(ry)];
  sign(zone, 0.24, 0.17, armScreen, { x: at[0], y: at[1], z: at[2], ry, ppm: 700 });
  block(into.dark, add(at, facing, -0.016), [[Math.cos(ry), 0, -Math.sin(ry)], [0, 1, 0], facing], [0.13, 0.095, 0.012]);
  rod(into.rib, add(at, facing, -0.03), [1.3, at[1] - 0.05, z1 - 0.04], 0.012, 5);
}

// The breeder wall (33): a quilted white panel set back in the -x rack, three perforated trays
// across it, six windowed chambers in two rows of three, each with a stepped metal frame, a dark
// inside, glass cylinders with their copper fins, valves and gauges, and a control strip beside it;
// a red extinguisher at its foot.
function breeder(into) {
  const BR = LAYOUT.breeder;
  const face = -1.2;
  const [z0, z1] = BR.z;
  const zc = (z0 + z1) / 2;
  const n = [1, 0, 0];
  for (const z of [z0 - 0.02, z1 + 0.02]) cube(into.rackFrame, 0.16, HEADER - Y, 0.04, -RF - 0.08, (Y + HEADER) / 2, z);
  // The quilting in pieces round the six chambers' openings, so each dark inside shows through its glass.
  const holes = [17.315, 18.105].flatMap((y) => [0, 1, 2].map((k) => [z1 - 0.3 - 0.72 * k, y]));
  const cuts = (ends, d, of) => [...new Set([...ends, ...holes.flatMap((c) => [c[of] - d, c[of] + d])])].sort((a, b) => a - b);
  const [zs, ys] = [cuts([z0, z1], 0.232, 0), cuts([Y, HEADER], 0.211, 1)];
  for (let i = 0; i < zs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const [za, zb, ya, yb] = [zs[i], zs[i + 1], ys[j], ys[j + 1]];
      const [mz, my] = [(za + zb) / 2, (ya + yb) / 2];
      if (holes.some(([hz, hy]) => Math.abs(mz - hz) < 0.232 && Math.abs(my - hy) < 0.211)) continue;
      quad(into.quilt, [[face, ya, zb], [face, ya, za], [face, yb, za], [face, yb, zb]], n, [[z1 - zb, ya - Y], [z1 - za, ya - Y], [z1 - za, yb - Y], [z1 - zb, yb - Y]]);
    }
  }
  for (const y of [16.92, 17.71, 18.5]) {
    cube(into.rib, 0.02, 0.1, z1 - z0 - 0.04, face + 0.01, y, zc);
    plaque(into.panel, [face + 0.021, y, zc], n, z1 - z0 - 0.06, 0.09, REG.tray);
  }
  const line = (w, h, c) => rounded(w, h, c, 8);
  const outer = line(0.59, 0.54, 0.087);
  const inner = line(0.473, 0.432, 0.04);
  const lip = [[outer, 0.05], [line(0.587, 0.537, 0.086), 0.066], [line(0.577, 0.527, 0.082), 0.079], [line(0.562, 0.512, 0.076), 0.085], [line(0.552, 0.502, 0.072), 0.084], [line(0.546, 0.496, 0.07), 0.077]];
  const collar = [[line(0.535, 0.485, 0.065), 0.076], [line(0.53, 0.481, 0.063), 0.088], [line(0.519, 0.472, 0.058), 0.097], [line(0.504, 0.459, 0.052), 0.1], [line(0.487, 0.444, 0.045), 0.099], [line(0.477, 0.435, 0.041), 0.095], [inner, 0.086]];
  const fill = [[1, 1, 2], [2, 2, 2]];
  [17.315, 18.105].forEach((y, row) => {
    for (let k = 0; k < 3; k += 1) {
      const z = z1 - 0.02 - 0.28 - 0.72 * k;
      const at = (p, d) => [face + d, y + p[1], z - p[0]];
      roll(into.frameSteel, at, lip, n);
      joinFace(into.gasket, at, lip.at(-1)[0], collar[0][0], 0.077, 0.076, n);
      roll(into.frameSteel, at, collar, n);
      soft(into.frame, (part) => sweep(part, at, outer, 0, 0.05, false));
      soft(into.gasket, (part) => sweep(part, at, inner, 0.086, 0.058, true));
      quad(into.glow, [at([-0.19, 0.212], -0.09), at([0.19, 0.212], -0.09), at([0.19, 0.212], -0.14), at([-0.19, 0.212], -0.14)], [0, -1, 0]);
      soft(into.brushed, (part) => sweep(part, at, inner, 0.058, -0.22, true));
      quad(into.black, [at([-0.24, -0.23], -0.22), at([0.24, -0.23], -0.22), at([0.24, 0.23], -0.22), at([-0.24, 0.23], -0.22)], n);
      for (const v of [-0.12, 0.12]) ringAt(into.gasket, at([v > 0 ? 0.13 : -0.13, v], -0.219), n, 0, 0.033, 18);
      quad(into.window, [at([-0.237, -0.217], 0.08), at([0.237, -0.217], 0.08), at([0.237, 0.217], 0.08), at([-0.237, 0.217], 0.08)], n);
      for (const v of [-0.123, 0.123]) {
        cube(into.frameSteel, 0.032, 0.047, 0.089, face + 0.095, y + v, z + 0.23);
        cube(into.brushed, 0.034, 0.039, 0.065, face + 0.111, y + v, z + 0.227);
      }
      cube(into.frameSteel, 0.026, 0.055, 0.032, face + 0.097, y, z - 0.253);
      // The cylinders inside, one or two.
      const count = fill[row][k];
      for (let c = 0; c < count; c += 1) {
        const u = count === 1 ? 0.052 : (2 * c - 1) * 0.103;
        const [px, pz] = [face - 0.062, z - u];
        const [b0, b1] = [y - 0.197, y + 0.119];
        rod(into.vessel, [px, b0 + 0.02, pz], [px, b1, pz], 0.066, 16);
        quad(into.glintGlass, [[px + 0.058, b0 + 0.038, pz + 0.021], [px + 0.062, b0 + 0.038, pz + 0.014],
          [px + 0.062, b1 - 0.016, pz + 0.014], [px + 0.058, b1 - 0.016, pz + 0.021]], n);
        can(into.frameSteel, [px, b0, pz], [px, b0 + 0.02, pz], 0.072, 12);
        can(into.frame, [px, b1, pz], [px, b1 + 0.015, pz], 0.072, 12);
        for (let r = 0; r < 3; r += 1) {
          const a = (r / 3) * TAU + 0.5;
          rod(into.frameSteel, [px + 0.071 * Math.cos(a), b0, pz + 0.071 * Math.sin(a)], [px + 0.071 * Math.cos(a), b1, pz + 0.071 * Math.sin(a)], 0.003, 3);
        }
        soft(into.copper, (part) => {
        const coil = Array.from({ length: 73 }, (_, i) => {
          const r = 0.023 + 0.026 * i / 72;
          return [px + r * Math.cos(i * TAU / 12), b0 + 0.024 + i * 0.00175, pz + r * Math.sin(i * TAU / 12)];
        });
        for (let i = 1; i < coil.length; i += 1) {
          const [a, b] = [coil[i - 1], coil[i]];
          quad(part, [a, b, add(b, [0, 0.009, 0]), add(a, [0, 0.009, 0])], [a[0] + b[0] - 2 * px, 0, a[2] + b[2] - 2 * pz]);
        }
        }, 1.4);
        pipe(into.frameSteel, [[px, b1 + 0.015, pz], [px - 0.005, b1 + 0.049, pz - 0.061], [px - 0.005, b1 + 0.092, pz - 0.061]], 0.007, 5);
        can(into.brushed, [px + 0.012, b1 + 0.058, pz - 0.061], [px + 0.029, b1 + 0.058, pz - 0.061], 0.018, 10);
        ringAt(into.white, [px + 0.03, b1 + 0.058, pz - 0.061], n, 0, 0.014, 16);
        rod(into.gasket, [px + 0.031, b1 + 0.057, pz - 0.061], [px + 0.031, b1 + 0.066, pz - 0.056], 0.0016, 3);
      }
      cube(into.frame, 0.025, 0.43, 0.09, face + 0.015, y, z - 0.35);
      plaque(into.panel, [face + 0.029, y, z - 0.35], n, 0.084, 0.406, REG.strip);
      for (const dy of [-0.069, 0.022]) ringAt(into.glow, [face + 0.03, y + dy, z - 0.331], n, 0, 0.0034, 6);
    }
  });
  extinguisher(into, [face + 0.12, Y + 0.08, z1 + 0.065], 0.37);
  // A ribbed duct coming down at its +z end.
  const duct = [[face + 0.085, HEADER, z1 + 0.11], [face + 0.085, 18.0, z1 + 0.11], [face + 0.085, 17.89, z1 + 0.08], [face + 0.085, 17.86, z1 + 0.01]];
  pipe(into.brushed, duct, 0.044, 10);
  const folds = Array.from({ length: 51 }, (_, i) => [0.012 * i, i % 2 ? 0.055 : 0.046]);
  turn(into.brushed, duct[0], [0, -1, 0], folds, 18, 0.5);
}

// The incubators by the hatchway on the -x side (32): drawers, two windowed doors one over the
// other, a round port over them, and blue pipes down the rack's edge.
function incubators(into) {
  const [z0, z1] = [LAYOUT.breeder.z[1] + 0.04, FACES.lab];
  const [zc, len] = [(z0 + z1) / 2, z1 - z0];
  const n = [1, 0, 0];
  cube(into.white, 0.4, 16.95 - Y, len - 0.04, -1.3, (Y + 16.95) / 2, zc);
  drawerFront(into, [-1.099, (Y + 16.95) / 2, zc], n, len - 0.08, 16.95 - Y - 0.05, { cols: 1 });
  for (const [y0, y1] of [[16.98, 17.47], [17.5, 17.99]]) {
    cube(into.white, 0.4, y1 - y0, len - 0.04, -1.3, (y0 + y1) / 2, zc);
    doorFront(into, [-1.099, (y0 + y1) / 2, zc], n, len - 0.08, y1 - y0 - 0.03);
  }
  cube(into.white, 0.38, 0.5, len - 0.04, -1.31, 18.27, zc);
  turn(into.rib, [-1.12, 18.27, zc], n, [[0, 0.17], [0.01, 0.169], [0.018, 0.163], [0.02, 0.155], [0.018, 0.139], [0.011, 0.132], [0, 0.13]], 40);
  ringAt(into.black, [-1.119, 18.27, zc], n, 0, 0.131, 40);
  cube(into.bagYellow, 0.005, 0.08, 0.12, -1.118, 18.42, zc - 0.14);
  for (const dz of [0.05, 0.1]) rod(into.blue, [-1.08, Y, z1 - dz], [-1.08, HEADER, z1 - dz], 0.016, 6);
}

// The large round hatch rim in the +x wall (35): a deep blue-grey ring bolted round, a ribbed inner
// lip, the hatch shut behind it in rings; and an aluminium cart of white boxes standing by it.
function sideHatch(into) {
  const S = LAYOUT.sideHatch;
  const c = [S.at[0], S.at[1] + 0.06, S.at[2] - 0.08];
  const n = [-1, 0, 0];
  const r = S.r + 0.078;
  const inner = r - 0.13;
  const sides = 56;
  turn(into.blueGrey, c, n, [[0, r], [0.142, r], [0.153, r - 0.004], [0.16, r - 0.014], [0.16, inner + 0.01], [0.156, inner + 0.002], [0.15, inner]], sides);
  ringAt(into.frameSteel, add(c, n, 0.162), n, r - 0.046, r - 0.035, sides);
  ringAt(into.fwdStripe, add(c, n, 0.162), n, r - 0.074, r - 0.066, sides);
  sleeve(into.gasket, c, n, inner, 0.023, 0.16, sides, true);
  for (let i = 0; i < 6; i += 1) ringAt(into.brushed, add(c, n, 0.033 + 0.019 * i), n, inner - 0.011, inner, sides);
  for (let i = 0; i < 54; i += 1) {
    const a = i * TAU / 54;
    const y = c[1] + (inner - 0.010) * Math.sin(a);
    const z = c[2] + (inner - 0.010) * Math.cos(a);
    const d = 0.005;
    const at = (x, side) => [x, y + side * d * Math.cos(a), z - side * d * Math.sin(a)];
    quad(into.frameSteel, [at(c[0] - 0.15, -1), at(c[0] - 0.15, 1), at(c[0] - 0.069, 1), at(c[0] - 0.069, -1)], [0, -Math.sin(a), -Math.cos(a)]);
  }
  ringAt(into.black, add(c, n, 0.019), n, 0, inner, sides);
  for (let i = 0; i < 14; i += 1) {
    const a = i * TAU / 14;
    ringAt(into.gasket, [c[0] - 0.165, c[1] + (r - 0.021) * Math.sin(a), c[2] + (r - 0.021) * Math.cos(a)], n, 0, 0.01, 12);
  }
  cube(into.brushed, 0.022, 0.13, 0.71, c[0] - 0.049, c[1], c[2]);
  plaque(into.panel, [c[0] - 0.061, c[1], c[2]], n, 0.62, 0.084, REG.tray);
  const [x0, x1, z0, z1] = [1.061, 1.44, -3.63, -3.085];
  const [xc, zc] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      cube(into.frameSteel, 0.026, 2.05, 0.028, x, Y + 1.04, z);
      cube(into.gasket, 0.007, 2.01, 0.012, x - 0.013, Y + 1.04, z);
    }
  }
  for (const y of [Y + 0.12, Y + 0.58, Y + 1.24, Y + 1.71, Y + 2.07]) {
    cube(into.frameSteel, x1 - x0 + 0.03, 0.029, z1 - z0 + 0.03, xc, y, zc);
    for (const z of [z0, z1]) cube(into.brushed, 0.34, 0.052, 0.022, xc, y + 0.012, z);
  }
  for (const [y, z, h, w] of [[Y + 0.26, zc, 0.24, 0.44], [Y + 0.79, zc - 0.04, 0.36, 0.36], [Y + 1.41, zc + 0.11, 0.28, 0.19], [Y + 1.84, zc - 0.11, 0.22, 0.21]]) {
    moulded(into.boxGrey, 0.27, h, w, xc + 0.028, y, z, 0.02, 2);
    drawerFront(into, [xc - 0.108, y, z], n, w - 0.05, h - 0.05, { cols: 1, rows: 2, small: true });
  }
}

// The irregular facets make up a single transparent shell. Reflected lamp strips sit on only
// selected faces so the aisle, racks and service opening stay legible through the shell.
function xenoniteWall(zone, mats) {
  const parts = { glass: bin(), edges: bin(), seam: bin(), reflections: bin() };
  const xs = [-1.5, -0.99, -0.46, 0.1, 0.66, 1.13, 1.5];
  const ys = [Y, Y + 0.43, Y + 1.05, Y + 1.66, TOP];
  const point = (i, j) => {
    const edge = i === 0 || i === xs.length - 1 || j === 0 || j === ys.length - 1;
    const seed = i * 11 + j * 5;
    if (edge) return [xs[i], ys[j], XZ + (j === 0 ? 0.08 * Math.sin(i) : 0)];
    const reach = [0, 0.23, 0.42, 0.69, 0.55, 0.28][i];
    return [xs[i] + 0.31 * (hash(seed) - 0.5), ys[j] + 0.42 * (hash(seed + 1) - 0.5), XZ + reach * (0.61 + 0.64 * hash(seed + 2))];
  };
  const grid = xs.map((_, i) => ys.map((_, j) => point(i, j)));
  const edges = new Map();
  const keyOf = (v) => v.map((k) => k.toFixed(3)).join(',');
  const addEdge = (a, b) => {
    const key = [keyOf(a), keyOf(b)].sort().join('|');
    if (!edges.has(key)) edges.set(key, [a, b]);
  };
  const cut = (a, b, k) => add(a, sub(b, a), k);
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const [a, b, c, d] = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      const faces = (i + j) % 3 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      faces.forEach(([p, q, r], k) => {
        tri(parts.glass, p, q, r, [0, 0, 1]);
        addEdge(p, q);
        addEdge(q, r);
        addEdge(r, p);
        if (hash(i * 7 + j * 17 + k * 3) < 0.38) return;
        const lamp = (u, v) => add(add(add(p, sub(q, p), u), sub(r, p), v), [0, 0, 1], 0.0015);
        const a = 0.12 + hash(i * 4 + j + k) * 0.2;
        quad(parts.reflections, [lamp(0.05, a), lamp(0.89 - a, a + 0.04), lamp(0.79 - a, a + 0.17), lamp(0.07, a + 0.12)], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        if (j > 1) quad(parts.reflections, [lamp(0.08, a + 0.16), lamp(0.62 - a, a + 0.21), lamp(0.62 - a, a + 0.23), lamp(0.08, a + 0.18)], [0, 0, 1]);
      });
    }
  }
  let i = 0;
  for (const [a, b] of edges.values()) {
    rod(parts.edges, a, b, 0.006 + hash(i + 10) * 0.004, 4);
    if (hash(i + 80) > 0.47) rod(parts.seam, cut(a, b, 0.15), cut(a, b, 0.85), 0.0035, 3);
    i += 1;
  }
  const group = new THREE.Group();
  group.name = 'hm-lab-partition';
  zone.add(group);
  mesh(group, parts.glass, glass('#BDD7DB', 0.10), 'hm-lab-xenonite-glazing');
  mesh(group, parts.edges, mats.xedge, 'hm-lab-xenonite-seams');
  mesh(group, parts.seam, mats.frameSteel, 'hm-lab-xenonite-edge-light');
  const reflection = glass('#EDF6EF', 0.62);
  reflection.map = canvasTex(64, 32, (pen, w, h) => {
    const falloff = pen.createLinearGradient(0, 0, 0, h);
    falloff.addColorStop(0, 'rgba(255,255,255,0.04)');
    falloff.addColorStop(0.44, 'rgba(255,255,255,0.9)');
    falloff.addColorStop(1, 'rgba(209,230,232,0.12)');
    pen.fillStyle = falloff;
    pen.fillRect(0, 0, w, h);
  });
  mesh(group, parts.reflections, reflection, 'hm-lab-xenonite-reflections');
  return group;
}

// The early aisle looks past a structural frame into open serviced racks and the orange throat.
function serviceAisle(into) {
  for (const s of [-1, 1]) {
    cube(into.frame, 0.16, TOP - Y, 0.17, s * 1.16, (Y + TOP) / 2, SERVICE);
    cube(into.brushed, 0.031, TOP - Y - 0.09, 0.045, s * 1.067, (Y + TOP) / 2, SERVICE + 0.039);
    for (let y = Y + 0.2; y < TOP - 0.15; y += 0.16) cube(into.gasket, 0.025, 0.021, 0.037, s * 1.11, y, SERVICE + 0.092);
    pipe(into.orange, [[s * 1.13, Y + 0.16, SERVICE + 0.105], [s * 1.13, TOP - 0.26, SERVICE + 0.105], [s * 0.98, TOP - 0.15, SERVICE + 0.105]], 0.009, 4);
    bay(into, s, -4.43, -3.67, s + 14);
    if (s < 0) bay(into, s, -3.58, -2.78, s + 19);
    for (const y of [17.21, 17.84]) {
      const z = s > 0 ? -4.06 : -3.85;
      cube(into.gasket, 0.04, 0.26, 0.23, s * 1.128, y, z);
      for (const dz of [-0.068, 0.053]) can(into.amber, [s * 1.106, y, z + dz], [s * 1.098, y, z + dz], 0.018, 10);
    }
  }
  cube(into.frame, 2.55, 0.13, 0.18, 0, TOP - 0.065, SERVICE);
  cube(into.gasket, 1.96, 0.043, 0.042, 0, TOP - 0.119, SERVICE + 0.091);
  for (const z of [-3.28, -4.07]) {
    cube(into.rocky, 0.46, 0.07, 0.53, 0, TOP - 0.047, z);
    cube(into.light, 0.29, 0.013, 0.43, 0, TOP - 0.087, z);
    for (const x of [-0.42, 0.42]) {
      cube(into.brushed, 0.22, 0.055, 0.42, x, TOP - 0.04, z);
      plaque(into.panel, [x, TOP - 0.069, z], [0, -1, 0], 0.17, 0.35, REG.tray, [0, 0, -1]);
    }
  }
  for (const s of [-1, 1]) {
    cube(into.rocky, 0.41, TOP - Y - 0.13, 0.055, s * 1.23, (Y + TOP) / 2, B.z[0] + 0.042);
    for (const y of [Y + 0.4, Y + 1.28, Y + 1.88]) doorFront(into, [s * 1.23, y, B.z[0] + 0.073], [0, 0, 1], 0.32, 0.25);
  }
}

// The curved transition shows the lab through an open two-sided collar from the warm bore.
function tube(into) {
  const [x, y, z] = THROAT.axis;
  const r = THROAT.radius;
  const far = z - THROAT.reach;
  const c = [x, y];
  const sides = 56;
  band(into.warmPanel, c, r + 0.036, far, z, { sides });
  for (const d of [z - 0.12, z - 0.49, z - 0.92, z - 1.35, z - 1.82, far + 0.025]) {
    for (const s of [-1, 1]) annulus(into.warmSteel, c, r - 0.014, r + 0.038, d + s * 0.018, s, sides);
    band(into.warmSteel, c, r - 0.014, d - 0.018, d + 0.018, { sides });
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU + PI / 12;
    const [px, py] = [x + (r + 0.013) * Math.cos(a), y + (r + 0.013) * Math.sin(a)];
    rod(into.warmSteel, [px, py, z], [px, py, far], 0.013, 4);
    for (const d of [z - 0.23, z - 0.72, z - 1.23, z - 1.71]) cube(into.brushed, 0.027, 0.027, 0.031, px, py, d, [px > 0 ? '+u' : '-u', py > y ? '+v' : '-v']);
  }
  for (const s of [-1, 1]) {
    const d = z + s * 0.06;
    annulus(into.frameSteel, c, r - 0.007, r + 0.106, d, s, sides);
    annulus(into.gasket, c, r + 0.033, r + 0.051, d + s * 0.002, s, sides);
    annulus(into.warmSteel, c, r + 0.006, r + 0.022, d + s * 0.007, s, sides);
  }
  band(into.warmSteel, c, r - 0.007, z - 0.06, z + 0.06, { sides });
  band(into.brushed, c, r + 0.106, z - 0.06, z + 0.06, { sides, inward: false });
  const sill = SILL;
  cube(into.frame, 0.97, 0.04, THROAT.reach, x, sill - 0.02, (z + far) / 2);
  cube(into.brushed, 0.97, 0.035, 0.28, x, sill - 0.035, z - 0.01);
  for (const s of [-1, 1]) {
    cube(into.warmSteel, 0.024, 0.015, THROAT.reach - 0.04, x + s * 0.28, sill, (z + far) / 2);
    cube(into.gasket, 0.057, 0.012, THROAT.reach - 0.05, x + s * 0.31, sill, (z + far) / 2);
  }
  for (const d of [z - 0.43, z - 1.52]) {
    cube(into.warmSteel, 0.15, 0.045, 0.38, x + 0.13, y + r - 0.054, d);
    cube(into.amber, 0.116, 0.015, 0.32, x + 0.13, y + r - 0.082, d);
  }
  band(into.brushed, c, r + 0.06, far - 0.43, far, { sides });
  ringAt(into.black, [x, y, far - 0.43], [0, 0, 1], 0, r + 0.06, sides);
  annulus(into.warmSteel, c, r * 0.74, r * 0.83, far - 0.42, 1, sides);
  for (const s of [-1, 1]) {
    const px = x + s * 0.39;
    const panel = [px, y + 0.06, far - 0.375];
    cube(into.frame, 0.32, 0.72, 0.085, ...panel);
    doorFront(into, [px, panel[1], panel[2] + 0.043], [0, 0, 1], 0.28, 0.63);
    pipe(into.warmSteel, [[px - 0.08, y - 0.34, far - 0.29], [px - 0.08, y + 0.34, far - 0.29],
      [px + 0.06, y + 0.40, far - 0.28]], 0.018, 5);
    cube(into.glow, 0.018, 0.23, 0.025, x + s * 0.17, y + 0.14, far - 0.40);
  }
  cube(into.brushed, 0.61, 0.12, 0.09, x, y + 0.59, far - 0.31);
  cube(into.light, 0.48, 0.027, 0.08, x, y + 0.52, far - 0.30);
}

// Rocky in his pod (23, 31): his stony carapace, five legs out round it to the pod's floor at `floor`,
// all `s` times his first size so he fills the pod as in the film. The control room's pod has him too.
export function rocky(into, [px, pz], y, { s = 1, floor = Y, labDetail = false } = {}) {
  const ring = (r, h, a0 = 0) => Array.from({ length: 5 }, (_, i) => [px + s * r * Math.cos(a0 + (i / 5) * TAU), y + s * h, pz + s * r * Math.sin(a0 + (i / 5) * TAU)]);
  const [top, mid, low] = [ring(0.1, 0.1, 0.3), ring(0.19, 0.0), ring(0.13, -0.08, 0.3)];
  for (let i = 0; i < 5; i += 1) {
    const j = (i + 1) % 5;
    quad(into.shell, [mid[i], mid[j], top[j], top[i]], unit(sub(add(mid[i], mid[j]), [2 * px, 2 * y, 2 * pz])));
    quad(into.shell, [low[i], low[j], mid[j], mid[i]], unit(sub(add(low[i], low[j]), [2 * px, 2 * y - 0.1 * s, 2 * pz])));
    tri(into.shell, [px, y + 0.13 * s, pz], top[i], top[j], [0, 1, 0]);
    tri(into.shell, [px, y - 0.1 * s, pz], low[i], low[j], [0, -1, 0]);
    const a = (i / 5) * TAU + PI / 5;
    const at = (r, h) => [px + s * r * Math.cos(a), h, pz + s * r * Math.sin(a)];
    const [hip, knee, foot] = [at(0.15, y + 0.02 * s), at(0.31, y + 0.13 * s), at(0.27, floor + 0.02)];
    if (labDetail) {
      const tangent = [-Math.sin(a), 0, Math.cos(a)];
      const bent = add(knee, tangent, (i % 2 ? 0.04 : -0.04) * s);
      const ankle = add(at(0.25, (bent[1] + foot[1]) * 0.5 - 0.02), tangent, 0.035 * s);
      const pad = add(foot, tangent, 0.071 * s);
      rockyLink(into.shell, hip, bent, 0.064 * s, 0.052 * s, i);
      rockyLink(into.shell, bent, ankle, 0.058 * s, 0.038 * s, i + 8);
      rockyLink(into.shell, ankle, pad, 0.043 * s, 0.030 * s, i + 13);
    } else {
      rod(into.shell, hip, knee, 0.045 * s, 5);
      rod(into.shell, knee, foot, 0.04 * s, 5);
      block(into.shell, foot, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.04 * s, 0.02, 0.035 * s]);
    }
  }
}

function rockyLink(into, a, b, r0, r1, seed) {
  const n = unit(sub(b, a));
  const [u, v] = across(n);
  const ring = (p, r, off) => Array.from({ length: 7 }, (_, i) => {
    const angle = TAU * (i + off) / 7;
    const reach = r * (0.76 + 0.46 * hash(seed * 13 + i + off));
    return add(add(p, u, Math.cos(angle) * reach), v, Math.sin(angle) * reach);
  });
  const rows = [ring(a, r0, 0), ring(add(a, sub(b, a), 0.45), (r0 + r1) * 0.57, 0.29), ring(b, r1, 0.1)];
  for (let j = 0; j < 2; j += 1) {
    for (let i = 0; i < 7; i += 1) {
      const k = (i + 1) % 7;
      const normal = sub(rows[j][i], j ? b : a);
      tri(into, rows[j][i], rows[j][k], rows[j + 1][i], normal);
      tri(into, rows[j][k], rows[j + 1][k], rows[j + 1][i], normal);
    }
  }
  for (let i = 0; i < 7; i += 1) tri(into, b, rows[2][i], rows[2][(i + 1) % 7], n);
}

function stone(pen, w, h) {
  pen.fillStyle = '#9C8062';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 620; i += 1) {
    const [x, y] = [w * hash(5 * i), h * hash(5 * i + 1)];
    const reach = 2 + hash(5 * i + 2) * 14;
    pen.fillStyle = hash(5 * i + 3) < 0.48 ? 'rgba(49,35,25,0.34)' : 'rgba(222,189,142,0.33)';
    pen.beginPath();
    pen.moveTo(x - reach, y + 2);
    pen.lineTo(x + reach * 0.3, y - reach * 0.6);
    pen.lineTo(x + reach, y - 1);
    pen.lineTo(x - reach * 0.25, y + reach * 0.18);
    pen.fill();
  }
}

// The work table (30, 32): a dark glossy top on an aluminium frame, a shelf under it; the large white
// microscope on it, its eyepieces toward the stool; a pipette stand, a tube rack and a beaker; the
// screen of what the microscope sees. Returns that screen.
function bench(into, zone) {
  const T = BENCH;
  const [tx, tz] = T.at;
  const top = Y + T.top;
  cube(into.desk, 2 * T.half[0], 0.03, 2 * T.half[1], tx, top - 0.015, tz);
  for (const s of [-1, 1]) {
    cube(into.frame, 0.015, 0.045, 2 * T.half[1], tx + s * T.half[0], top - 0.016, tz);
    cube(into.brushed, 0.017, 0.009, 2 * T.half[1], tx + s * T.half[0], top - 0.01, tz);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) cube(into.steel, 0.04, T.top - 0.03, 0.04, tx + sx * (T.half[0] - 0.03), Y + (T.top - 0.03) / 2, tz + sz * (T.half[1] - 0.03));
    cube(into.steel, 0.035, 0.05, 2 * T.half[1] - 0.06, tx + sx * (T.half[0] - 0.03), top - 0.055, tz);
    cube(into.steel, 0.03, 0.03, 2 * T.half[1] - 0.06, tx + sx * (T.half[0] - 0.03), Y + 0.15, tz);
  }
  cube(into.rackFrame, 2 * T.half[0] - 0.08, 0.02, 2 * T.half[1] - 0.08, tx, Y + 0.25, tz);
  moulded(into.white, 0.3, 0.2, 0.36, tx + 0.05, Y + 0.36, tz + 0.15, 0.024, 2);
  // The microscope: a broad base, the tall column at its back, the arm over the stage, the turret, the
  // black binocular head and its eyepieces toward -x, the focus knobs either side.
  const [mx, , mz] = SCOPE;
  moulded(into.white, 0.36, 0.07, 0.36, mx, top + 0.035, mz, 0.028, 3);
  moulded(into.white, 0.14, 0.47, 0.24, mx + 0.13, top + 0.06 + 0.225, mz, 0.036, 3);
  moulded(into.white, 0.34, 0.11, 0.2, mx + 0.02, top + 0.46, mz, 0.034, 3);
  moulded(into.white, 0.12, 0.06, 0.14, mx + 0.16, top + 0.55, mz, 0.022, 3);
  cube(into.frame, 0.145, 0.028, 0.154, mx + 0.155, top + 0.53, mz);
  for (let i = 0; i < 5; i += 1) cube(into.gasket, 0.002, 0.006, 0.061, mx + 0.201, top + 0.165 + i * 0.012, mz + 0.009);
  plaque(into.panel, [mx + 0.059, top + 0.35, mz], [-1, 0, 0], 0.095, 0.07, REG.strip);
  cube(into.dark, 0.24, 0.02, 0.26, mx - 0.02, top + 0.22, mz);
  moulded(into.white, 0.1, 0.13, 0.12, mx + 0.06, top + 0.145, mz, 0.02, 2);
  can(into.dark, [mx - 0.06, top + 0.4, mz], [mx - 0.06, top + 0.33, mz], 0.04, 10);
  for (const dz of [-0.03, 0, 0.03]) can(into.steel, [mx - 0.06 + dz * 0.5, top + 0.33, mz + dz], [mx - 0.06 + dz * 0.5, top + 0.27, mz + dz], 0.012, 6);
  moulded(into.dark, 0.12, 0.07, 0.16, mx - 0.12, top + 0.5, mz, 0.024, 3);
  for (const dz of [-0.035, 0.035]) can(into.dark, [mx - 0.15, top + 0.52, mz + dz], [mx - 0.23, top + 0.58, mz + dz], 0.02, 8);
  for (const dz of [-0.035, 0.035]) {
    const face = [mx - 0.231, top + 0.581, mz + dz];
    const normal = [-0.8, 0.6, 0];
    turn(into.black, face, normal, [[-0.015, 0.021], [0.008, 0.022], [0.013, 0.02], [0.014, 0.017], [0.012, 0.014], [0.002, 0.014]], 20);
    ringAt(into.optic, add(face, normal, 0.002), normal, 0, 0.014, 20);
    ringAt(into.glintGlass, add(face, normal, 0.003), normal, 0.009, 0.013, 20);
  }
  for (const dz of [-0.14, 0.14]) can(into.dark, [mx + 0.13, top + 0.12, mz + dz], [mx + 0.13, top + 0.12, mz + dz * 1.4], 0.045, 10);
  // The pipettes in their stand, a rack of tubes, a beaker.
  const [px, pz] = [tx + 0.2, tz + 0.43];
  can(into.white, [px, top, pz], [px, top + 0.02, pz], 0.07, 10);
  rod(into.steel, [px, top + 0.02, pz], [px, top + 0.32, pz], 0.008, 4);
  ['red', 'blue', 'capOrange', 'white'].forEach((colour, i) => {
    const a = (i / 4) * TAU;
    const [x, z] = [px + 0.045 * Math.cos(a), pz + 0.045 * Math.sin(a)];
    rod(into.white, [x, top + 0.06, z], [x, top + 0.28, z], 0.012, 6);
    rod(into.dark, [x, top + 0.02, z], [x, top + 0.06, z], 0.005, 4);
    turn(into[colour], [x, top + 0.28, z], [0, 1, 0], [[0, 0.012], [0.004, 0.0135], [0.026, 0.0125], [0.032, 0.009], [0.033, 0]], 14);
  });
  moulded(into.white, 0.1, 0.04, 0.22, tx - 0.18, top + 0.02, tz + 0.35, 0.012, 2);
  for (let i = 0; i < 6; i += 1) {
    const [x, z] = [tx - 0.18 + (i % 2 ? 0.025 : -0.025), tz + 0.27 + Math.floor(i / 2) * 0.08];
    can(into.glass, [x, top + 0.04, z], [x, top + 0.11, z], 0.012, 6);
  }
  can(into.glass, [tx - 0.12, top, tz + 0.08], [tx - 0.12, top + 0.12, tz + 0.08], 0.045, 10);
  pouch(into, 'bagWhite', [tx + 0.21, top + 0.031, tz + 0.01], [0.19, 0.062, 0.25], -0.24);
  // The screen of what the microscope sees, on a stand at the table's far end, turned to the stool.
  const at = [tx - 0.18, top + 0.3, tz - T.half[1] + 0.06];
  cube(into.dark, 0.12, 0.015, 0.1, at[0], top + 0.008, at[2]);
  rod(into.dark, [at[0], top, at[2] - 0.01], [at[0], at[1] - 0.08, at[2] - 0.01], 0.012, 5);
  cube(into.dark, 0.36, 0.25, 0.025, at[0], at[1], at[2] - 0.016);
  return sign(zone, 0.33, 0.22, view(0), { x: at[0], y: at[1], z: at[2], ppm: 900 });
}

// The round white stool (36): a padded seat on a post, four feet splayed.
function stool(into) {
  const [sx, sz] = [STOOL_X, STOOL_Z];
  const base = SILL;
  turn(into.white, [sx, base + 0.42, sz], [0, 1, 0], [[0, 0], [0, 0.146], [0.006, 0.154], [0.016, 0.157], [0.026, 0.154], [0.035, 0.143], [0.039, 0.12], [0.04, 0]], 40);
  sleeve(into.brushed, [sx, base + 0.432, sz], [0, 1, 0], 0.158, 0, 0.007, 40, false);
  rod(into.warmSteel, [sx, base + 0.08, sz], [sx, base + 0.42, sz], 0.02, 8);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    rod(into.warmSteel, [sx, base + 0.1, sz], [sx + 0.14 * Math.cos(a), base + 0.01, sz + 0.14 * Math.sin(a)], 0.012, 5);
  }
}

// The ceiling: frames across it, a light panel over each half of the lab proper, a handrail either
// side, and the headers over the racks.
function ceiling(into) {
  for (let z = FACES.lab - 0.05; z > XZ; z -= 0.55) quad(into.rackFrame, [[-RF, TOP - 0.006, z - 0.03], [RF, TOP - 0.006, z - 0.03], [RF, TOP - 0.006, z + 0.03], [-RF, TOP - 0.006, z + 0.03]], [0, -1, 0]);
  for (const z of [-0.65, -2.2]) {
    quad(into.light, [[-0.2, TOP - 0.012, z - 0.5], [0.2, TOP - 0.012, z - 0.5], [0.2, TOP - 0.012, z + 0.5], [-0.2, TOP - 0.012, z + 0.5]], [0, -1, 0]);
    for (const s of [-1, 1]) cube(into.rib, 0.03, 0.02, 1.06, s * 0.215, TOP - 0.015, z);
    for (const s of [-1, 1]) cube(into.rib, 0.46, 0.02, 0.03, 0, TOP - 0.015, z + s * 0.515);
  }
  for (const s of [-1, 1]) {
    rod(into.rail, [s * 0.62, TOP - 0.13, FACES.lab - 0.1], [s * 0.62, TOP - 0.13, XZ + 0.12], 0.018, 6);
    for (let z = FACES.lab - 0.3; z > XZ; z -= 0.8) rod(into.rail, [s * 0.62, TOP - 0.13, z], [s * 0.62, TOP, z], 0.012, 4);
  }
  const [r0] = LAYOUT.racks.z;
  for (const s of [-1, 1]) cube(into.rackFrame, 0.45, TOP - HEADER, FACES.lab - r0, s * (B.x[1] - 0.225), (HEADER + TOP) / 2, (r0 + FACES.lab) / 2, [s > 0 ? '+u' : '-u']);
  for (const s of [-1, 1]) {
    for (let z = 0; z > -4.45; z -= 0.61) {
      cube(into.brushed, 0.32, 0.035, 0.54, s * 0.87, TOP - 0.044, z);
      plaque(into.panel, [s * 0.87, TOP - 0.063, z], [0, -1, 0], 0.28, 0.42, REG.tray, [0, 0, -1]);
    }
    const bundle = [[s * 1.23, TOP - 0.28, FACES.lab], [s * 1.18, TOP - 0.15, -0.15], [s * 1.18, TOP - 0.15, -2.28], [s * 1.27, TOP - 0.18, -2.7], [s * 1.27, TOP - 0.18, -4.5]];
    pipe(into.gasket, bundle, 0.016, 5);
    pipe(into.blue, bundle.map(([x, y, z]) => [x, y - 0.044, z]), 0.009, 5);
    for (const z of [-0.2, -0.92, -1.62, -2.31, -3.17, -3.95]) cube(into.frame, 0.1, 0.09, 0.017, s * 1.21, TOP - 0.18, z);
  }
}

// The rails sit inside narrow slots in the deck plating.
function rails(into) {
  const [z0, z1] = [B.z[0] + 0.07, FACES.lab];
  const slots = [];
  for (const x of LAYOUT.floorRails) {
    slots.push(corners({ kind: 'rect', at: [x, (z0 + z1) / 2], half: [0.038, (z1 - z0) / 2] }));
    for (const dx of [-0.033, 0.033]) cube(into.frameSteel, 0.013, 0.020, z1 - z0, x + dx, Y - 0.005, (z0 + z1) / 2, ['-v']);
    cube(into.gasket, 0.081, 0.004, z1 - z0, x, Y - 0.014, (z0 + z1) / 2, ['-v']);
    for (let z = z0 + 0.12; z < z1 - 0.03; z += 0.18) cube(into.brushed, 0.046, 0.005, 0.022, x, Y - 0.01, z, ['-v']);
  }
  return slots;
}

function fwdCollar(into, zone) {
  const [x, , z] = FWD.at;
  const at = [x, z];
  const { inner, outer } = FWD;
  const ring = (name, lo, hi, h) => floorRing(into[name], at, Y + h, lo, hi, 1, { sides: 48 });
  ring('brushed', HATCH.r, inner - 0.056, 0.005);
  ring('gasket', inner - 0.056, inner - 0.028, 0.009);
  ring('warmSteel', inner - 0.028, inner, 0.013);
  ring('fwdPaint', inner, outer - 0.025, 0.010);
  ring('fwdStripe', inner + 0.043, inner + 0.053, 0.012);
  ring('frame', outer - 0.025, outer, 0.009);
  for (let i = 0; i < 48; i += 1) {
    const a = i * TAU / 48;
    const u = [Math.sin(a), 0, Math.cos(a)];
    const v = [Math.cos(a), 0, -Math.sin(a)];
    block(into[i % 4 ? 'frame' : 'frameSteel'], [x + u[0] * 0.542, Y + 0.013, z + u[2] * 0.542], [u, [0, 1, 0], v], [0.010, 0.006, 0.008], ['-v']);
    if (!(i % 4)) block(into.gasket, [x + u[0] * 0.819, Y + 0.013, z + u[2] * 0.819], [u, [0, 1, 0], v], [0.006, 0.005, 0.008]);
  }
  for (const a of [0.49, 3.63]) {
    const mark = sign(zone, 0.18, 0.085, (pen, w, h) => {
      text(pen, 'FWD', w / 2, h / 2, { font: fitFont(pen, 'FWD', w * 0.90, h * 0.83, MONO, 700), color: '#B9AE91', align: 'center', base: 'middle' });
    }, { x: x + 0.72 * Math.sin(a), y: Y + 0.014, z: z + 0.72 * Math.cos(a), rx: -PI / 2, rz: -a, ppm: 760, transparent: true });
    mark.name = 'hm-lab-fwd-stencil';
  }
  const d = Y - SLAB;
  floorRing(into.frameSteel, at, d - 0.006, HATCH.r - 0.006, HATCH.r + 0.077, -1, { sides: 48 });
  for (let y = d + 0.16; y < Y - 0.08; y += 0.15) floorRing(into.warmSteel, at, y, HATCH.r - 0.04, HATCH.r - 0.018, -1, { sides: 36 });
  for (const side of [-1, 1]) {
    const px = x + side * 0.427;
    const w = 0.32;
    const n = [-side, 0, 0];
    for (let j = 0; j <= 12; j += 1) {
      const p = z - w / 2 + w * j / 12;
      quad(into.brushed, [[px, d + 0.10, p - 0.003], [px, d + 0.10, p + 0.003], [px, Y - 0.10, p + 0.003], [px, Y - 0.10, p - 0.003]], n);
    }
    for (let j = 0; j <= 16; j += 1) {
      const h = d + 0.10 + 0.60 * j / 16;
      quad(into.brushed, [[px + n[0] * 0.001, h - 0.003, z - w / 2], [px + n[0] * 0.001, h - 0.003, z + w / 2], [px + n[0] * 0.001, h + 0.003, z + w / 2], [px + n[0] * 0.001, h + 0.003, z - w / 2]], n);
    }
    for (const sz of [-1, 1]) cube(into.gasket, 0.026, 0.67, 0.025, px, Y - SLAB / 2, z + sz * (w / 2 + 0.013));
  }
}

function stowage(into) {
  pouch(into, 'bagBlue', [-1.00, Y + 0.041, -1.53], [0.19, 0.082, 0.26], -0.12);
  pouch(into, 'bagWhite', [1.04, Y + 0.035, -0.32], [0.24, 0.07, 0.21], 0.28);
  pouch(into, 'bagWhite', [-1.02, Y + 0.044, -2.09], [0.19, 0.088, 0.24], -0.34);
  pouch(into, 'bagOrange', [1.275, 17.88, 0.06], [0.19, 0.30, 0.31], -0.12);
  pouch(into, 'bagBlue', [-1.24, 17.2, -2.81], [0.30, 0.34, 0.22], 0.07);
  pipe(into.blue, [[-1.15, TOP - 0.17, -0.12], [-0.49, TOP - 0.22, -0.78], [0.49, TOP - 0.39, -1.62], [1.11, TOP - 0.55, -2.06]], 0.008, 5);
}

///////////////
// The lab
///////////////

export function build({ scene, zones }) {
  const zone = zones.lab;
  const mats = surfaces();
  const mine = ownMaterials();
  const rockyLit = worn(std('#BDB6A6', { rough: 0.73 }), 'enamel');
  const signal = basic('#76593B', { fog: false });
  const materials = { ...mats, ...mine, rocky: rockyLit, signal };
  const into = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const deck = floor(B.x[1], B.z[0], B.z[1], Y);
  const hole = corners(labDeck.holes[0], 64);
  const upperHole = corners({ ...labDeck.holes[0], r: HATCH.r }, 44);

  // The deck facing uses the walk plan's hole. Set dressing extends under the racks to the shell.
  plate(into.floor, corners(deck), Y, 1, [hole, ...rails(into)]);
  plate(into.ceiling, corners(deck), TOP, -1, [upperHole]);
  fwdCollar(into, zone);
  floorRing(into.frame, [HATCH.x, HATCH.z], TOP - 0.004, HATCH.r, HATCH.r + 0.103, -1, { sides: 44 });
  const [tx, ty] = THROAT.axis;
  const lining = bin();
  room(lining, B, Y, TOP, { '-z': [roundHole(tx, ty, THROAT.radius, 48)] });
  mesh(zone, lining, mats.rack, 'hm-lab-lining');

  ladderBay(into, zone);
  hatchway(into);
  glovebox(into);
  sampleBay(into, zone);
  breeder(into);
  incubators(into);
  sideHatch(into);
  serviceAisle(into);
  ceiling(into);
  stowage(into);

  const scope = bench(into, zone);
  stool(into);
  tube(into);

  // The glazing and existing crew prop use the same parent so they always change state together.
  const podY = Y + POD.r * 0.88;
  const shell = pod(zone, [POD.at[0], podY, POD.at[1]], POD.r, {
    ...mats,
    podGlass: glass('#D3DDE0', 0.11),
    xedge: mine.frameSteel,
  }, { name: 'hm-lab-pod' });
  shell.rotation.y = -0.22;
  const stoneBins = { shell: bin() };
  const stoneMat = wear(Object.assign(std('#B5A68E', { rough: 0.92 }), { map: tiled(256, 256, stone, [0.31, 0.31]) }), { ...USED, set: 'concrete', setScale: 0.5, setStrength: [0.8, 1.6, 0.6], fill: 2 });
  rocky(stoneBins, [0, 0], 0.11, { s: 1.47, floor: Y - podY + 0.075, labDetail: true });
  mesh(shell, stoneBins.shell, stoneMat, 'hm-lab-pod-rocky');
  shell.visible = false;
  const xenonite = xenoniteWall(zone, materials);

  const sw = [-RF - 0.02, 17.67, SERVICE + 0.22];
  cube(into.gasket, 0.045, 0.28, 0.14, ...sw);
  plaque(into.panel, [sw[0] + 0.024, sw[1] - 0.03, sw[2]], [1, 0, 0], 0.107, 0.17, REG.strip);
  cube(into.signal, 0.024, 0.03, 0.05, sw[0] + 0.025, sw[1] + 0.089, sw[2]);
  const layout = [1.079, 17.57, SERVICE + 0.16];
  cube(into.gasket, 0.065, 0.21, 0.17, ...layout);
  plaque(into.panel, [layout[0] - 0.033, layout[1], layout[2]], [-1, 0, 0], 0.13, 0.16, REG.switches);
  const wallPanel = [0.98, 17.68, B.z[0] + 0.02];
  cube(into.frame, 0.14, 0.27, 0.04, ...wallPanel);
  plaque(into.panel, [wallPanel[0], wallPanel[1], wallPanel[2] + 0.021], [0, 0, 1], 0.11, 0.24, REG.strip);

  ladder(into.blue, into.steel, Y, DECKS.control, { wall: B.z[1] });
  hatchTube(into.lining, into.rib, DECKS.control);

  for (const [name, heap] of Object.entries(into)) mesh(zone, heap, materials[name], `hm-lab-${name}`);
  merge(zone, new Set([...Object.values(mats), ...Object.values(mine)]));

  const [mx, my, mz] = SCOPE;
  hitBox(zone, 'hm-microscope', 0.56, 0.64, 0.57, mx - 0.13, my + 0.29, mz + 0.05);
  hitBox(zone, 'hm-xenonite', 0.18, 0.30, 0.18, sw[0] + 0.05, sw[1], sw[2]);
  hitBox(zone, 'hm-lab-layout', 0.15, 0.25, 0.21, layout[0] - 0.046, layout[1], layout[2]);
  const wallControl = hitBox(zone, 'hm-xenonite-wall', 0.28, 0.32, 0.085, ...wallPanel);
  hitBox(zone, 'hm-ladder-lab-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);
  hitBox(zone, 'hm-well-lab', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);

  lamp(zone, [-0.57, TOP - 0.23, 1.38], '#DCE5E4', { power: 3.1, distance: 3.2, lens: false });
  const near = lamp(zone, [-0.36, TOP - 0.17, -0.58], LAMPS.white, { power: 2.3, distance: 3.2, decay: 2, lens: false });
  const work = lamp(zone, [0.04, 18.48, -2.31], '#E5EEDE', { power: 3.8, distance: 4.2, lens: false });
  const far = lamp(zone, [0.12, 18.55, -4.05], '#F1E4C5', { power: 5.2, distance: 4.15, lens: false });

  const pictures = VIEWS.map((_, i) => canvasTex(Math.round(0.33 * 900), Math.round(0.22 * 900), view(i)));
  scope.material.map = pictures[0];
  const own = {
    room: scene, shell, xenonite, wallControl, wallPanel, near, work, far, signal,
    lit: false, seen: {}, k: 0, last: null, scene: 'open', shown: null, warm: false,
    scope: { step: 0, screen: scope, pictures, shown: 0 },
  };
  own.setScene = (layout) => {
    if (!SCENES.includes(layout)) return;
    own.scene = layout;
    showScene(own);
  };
  zone.userData.setLabScene = own.setScene;
  showScene(own);
  return own;
}

export function roomPlan(plan, own) {
  own.area = { ...AREAS[0], blocks: blocks[own.shown] };
  return { ...plan, areas: plan.areas.map((area) => (area.id === own.area.id ? own.area : area)) };
}

const LAB_STORIES = { 'lab-open': 'open', 'lab-pod': 'pod', 'lab-partition': 'partition', 'lab-tube': 'partition' };

function showScene(own) {
  const story = own.room?.userData.hailmaryStory;
  const layout = story ? LAB_STORIES[story] ?? 'open' : own.scene;
  const warm = story === 'lab-tube';
  if (own.shown === layout && own.warm === warm) return;
  own.shown = layout;
  own.warm = warm;
  if (own.area) own.area.blocks = blocks[layout];
  own.near.intensity = warm ? 0.8 : layout === 'open' ? 1.7 : 2.3;
  own.work.intensity = warm ? 1.1 : 3.8;
  own.far.position.z = warm ? -4.96 : -4.05;
  own.far.color.set(warm ? '#FFB65F' : '#F1E4C5');
  const { xenonite, wallControl, wallPanel } = own;
  xenonite.visible = layout === 'partition';
  if (xenonite.visible) {
    wallControl.position.set(0.41, 17.66, XZ + 0.16);
    wallControl.scale.set(1.28, 1.54, 0.45);
  } else {
    wallControl.position.set(...wallPanel);
    wallControl.scale.set(0.28, 0.32, 0.085);
  }
}

// The light on the far side, worked from its switch or from the wall itself.
function flip(own, id, state) {
  if (!own?.far || own.seen[id] === state.count) return;
  own.seen[id] = state.count;
  own.lit = !own.lit;
}

const lightTip = (own) => (own?.lit ? "Rocky's side: put the light down" : "Rocky's side: light it");
const nextScene = (own) => SCENES[(SCENES.indexOf(own?.scene) + 1) % SCENES.length];
const sceneNames = { open: 'open aisle', pod: 'xenonite pod', partition: 'xenonite partition' };

export const controls = [
  {
    id: 'microscope', part: 'hm-microscope', kind: 'button', label: 'Microscope: zoom in', seconds: 0.9,
    tip: (own) => ['Microscope: zoom in to one cell', 'Microscope: a Taumoeba feeding', 'Microscope: back to the smear'][own?.scope.step ?? 0],
    move: (p, own, state) => {
      if (own?.scope) own.scope.step = state.count % 3;
    },
  },
  {
    id: 'lab-layout', part: 'hm-lab-layout', kind: 'switch', label: 'Lab layout', seconds: 0.3,
    tip: (own) => `Lab layout: ${sceneNames[nextScene(own)]}`,
    move: (p, own, state) => {
      if (!own?.far || own.seen.layout === state.count) return;
      own.seen.layout = state.count;
      const next = nextScene(own);
      const feet = own.feet;
      if (own.area && feet && !standAt({ areas: [{ ...own.area, blocks: blocks[next] }], climb: CLIMB }, feet.x, feet.z, feet.y)) return;
      own.setScene(next);
    },
  },
  { id: 'xenonite', part: 'hm-xenonite', kind: 'switch', label: "Rocky's side: light it", seconds: 0.3, tip: lightTip, move: (p, own, state) => flip(own, 'switch', state) },
  { id: 'xenonite-wall', part: 'hm-xenonite-wall', kind: 'switch', label: "Rocky's side: light it", seconds: 0.3, tip: lightTip, move: (p, own, state) => flip(own, 'wall', state) },
  { id: 'ladder-up-control', part: 'hm-ladder-lab-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the control room', to: LADDER(DECKS.lab, DECKS.control).up },
  { id: 'ladder-down-dorm', part: 'hm-well-lab', kind: 'ladder', act: 'go', label: 'Ladder: down to the Medical Bay', to: LADDER(DECKS.dorm, DECKS.lab).down },
];

export function idle(t, own, drive = {}) {
  if (!own?.far) return;
  own.feet = drive.zone === 'lab' ? drive.feet : null;
  showScene(own);
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.k = clamp(own.k + (own.lit ? dt : -dt));
  own.far.intensity = (own.warm ? 5.3 : 5.2) + 5.4 * own.k;
  own.signal.color.setRGB(0.23 + 0.77 * own.k, 0.12 + 0.55 * own.k, 0.045 + 0.25 * own.k);
  const { scope } = own;
  if (scope.shown !== scope.step) {
    scope.shown = scope.step;
    scope.screen.material.map = scope.pictures[scope.step];
  }
}

export function cockpit() {
  return {};
}
