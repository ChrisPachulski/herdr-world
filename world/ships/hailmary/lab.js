// The lab, under the control room, as the film has it (28 to 36, 42): a long box-section module,
// grey racks down both sides and two rails along its floor, ceiling light panels and a handrail
// overhead. The ladder comes down through a round hatch into a dark bay at its +z end (the
// whiteboard on its -x wall, a red fire extinguisher on its +x), and through a rectangular
// rounded-corner hatchway, its frame studded, into the lab proper (34). Built into the +x rack, the
// large glovebox with its two round arm ports, the switch panels over it and a small screen on an
// arm (29), and beside it a lit bay of sample bottles and clear boxes; on the -x side the breeder
// wall, six windowed chambers in two rows of three on a quilted white panel, glass cylinders in
// each, a control strip beside each and a red extinguisher at its foot (33), and by it the
// incubators' windowed doors and blue pipes (32). The work table with its large white microscope,
// pipettes and a screen of what the microscope sees; the round white stool (36). Rocky in his
// faceted pod on the floor (31). Across the far end the xenonite wall, clear faceted panes with dark
// edges (34, 35), Rocky's side beyond it white and lit warm when switched; in the +x wall the large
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
import { std, basic, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { surfaces, bin, mesh, merge, quad, block, cube, rod, pipe, plate, room, wall, roundedHole, roundHole, band, annulus, hatchTube, ladder, floorRing, pod, hitBox, lamp, circle, unit, hash, LAMPS, SCREEN, FACE, MONO } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, BOXES, HATCH, LADDER } from './plan.js';

export const AREAS = PLAN_AREAS.lab;
export const DOORWAYS = PLAN_DOORWAYS.lab;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.lab;
const TOP = CEILING.lab;
const B = BOXES.lab;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

// The racks' fronts either side, |x| (the walked floor stops 0.17 short of them, so the eye stays
// clear), the shelves in a plain bay, the header over every rack, the hatchway's two faces and the
// xenonite's line across the floor.
const RF = B.x[1] - LAYOUT.racks.deep;
const SHELVES = [16.97, 17.6, 18.25];
const HEADER = 18.62;
const HW = LAYOUT.hatchway;
const FACES = { bay: HW.z + 0.12, lab: HW.z - 0.12 };
const XZ = LAYOUT.xenonite.z;

///////////////
// Small geometry
///////////////

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (a) => [-a[0], -a[1], -a[2]];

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
  }
}

// A round can from a to b, radius r, its ends closed.
function can(into, a, b, r, sides = 10) {
  const n = unit(sub(b, a));
  rod(into, a, b, r, sides);
  ringAt(into, b, n, 0, r, sides);
  ringAt(into, a, neg(n), 0, r, sides);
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

function knob(pen, x, y, r, face = '#E8E7E1') {
  dotAt(pen, x, y, r * 1.18, '#4C5054');
  dotAt(pen, x, y, r, face);
  pen.fillStyle = '#3A3E42';
  pen.fillRect(x - r * 0.12, y - r * 0.95, r * 0.24, r * 0.8);
}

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
    for (let i = 0; i < 7; i += 1) knob(pen, px + pw * (0.08 + i * 0.135), y + h * 0.22, h * 0.045, hash(k * 17 + i) > 0.85 ? '#C8463A' : '#E8E7E1');
    for (let i = 0; i < 10; i += 1) {
      dotAt(pen, px + pw * (0.06 + i * 0.095), y + h * 0.36, h * 0.012, hash(k * 31 + i) > 0.55 ? '#5BE37A' : '#E9B24A');
      pen.fillStyle = '#6B6F72';
      pen.fillRect(px + pw * (0.045 + i * 0.095), y + h * 0.4, pw * 0.03, h * 0.008);
    }
    for (let i = 0; i < 11; i += 1) {
      const sx = px + pw * (0.05 + i * 0.085);
      pen.fillStyle = '#3C4044';
      pen.fillRect(sx, y + h * 0.5, pw * 0.04, h * 0.13);
      pen.fillStyle = '#F1F0EB';
      pen.fillRect(sx + pw * 0.008, y + h * (hash(k * 7 + i * 3) > 0.5 ? 0.51 : 0.57), pw * 0.024, h * 0.05);
    }
    pen.strokeStyle = '#A7A9A6';
    pen.strokeRect(px + pw * 0.03, y + h * 0.7, pw * 0.94, h * 0.22);
    for (let i = 0; i < 5; i += 1) knob(pen, px + pw * (0.12 + i * 0.19), y + h * 0.8, h * 0.035);
    dotAt(pen, px + pw * 0.9, y + h * 0.36, h * 0.03, '#C8463A');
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
    text(pen, words, indent, line * (i + 1), { font: fitFont(pen, words, space, Math.round(line * 0.62), FACE, 600), color: ink, base: 'middle' });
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
function ownMaterials() {
  if (own) return own;
  own = {
    panel: Object.assign(std('#FFFFFF', { rough: 0.6, metal: 0.15 }), { map: canvasTex(1024, 1024, atlas) }),
    glow: basic('#CFE8E1', { fog: false }),
    light: basic('#F4F3EC', { fog: false }),
    amber: basic('#FFC777', { fog: false }),
    black: std('#3A3F44', { rough: 0.7, metal: 0.2 }),
    frame: std('#A3A8AD', { rough: 0.5, metal: 0.3, emissive: '#3E4246', ei: 1 }),
    frameSteel: std('#C2C6CA', { rough: 0.45, metal: 0.35, emissive: '#4A4E52', ei: 1 }),
    blueGrey: std('#405769', { rough: 0.55, metal: 0.3 }),
    copper: std('#8A5B35', { rough: 0.45, metal: 0.55 }),
    bagYellow: std('#C9A35C', { rough: 0.95 }),
    bagBlue: std('#8DB1C7', { rough: 0.95 }),
    bagOrange: std('#C5743C', { rough: 0.95 }),
    bagWhite: std('#D8D6CE', { rough: 0.95 }),
    boxGrey: std('#A8ACAF', { rough: 0.6, metal: 0.2 }),
  };
  return own;
}

///////////////
// The pieces of the lab
///////////////

// A plain rack bay on side s (+1 the +x side) from z0 to z1: posts either end, three shelves,
// drawers at its foot, and on each shelf a box or two, a panel or a bag hung from the shelf over it.
const BAGS = ['bagYellow', 'bagBlue', 'bagOrange', 'bagWhite'];
function bay(into, s, z0, z1, seed) {
  const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
  const [zc, len] = [(lo + hi) / 2, hi - lo];
  const X = (d) => s * d;
  const n = [-s, 0, 0];
  for (const z of [lo + 0.02, hi - 0.02]) cube(into.rackFrame, 0.14, HEADER - Y, 0.04, X(RF + 0.07), (Y + HEADER) / 2, z);
  for (const y of SHELVES) cube(into.rackFrame, 0.42, 0.025, len - 0.04, X(RF + 0.24), y, zc);
  cube(into.white, 0.36, SHELVES[0] - Y - 0.03, len - 0.06, X(1.3), (Y + SHELVES[0]) / 2 - 0.01, zc);
  plaque(into.panel, [X(1.118), (Y + SHELVES[0]) / 2 - 0.01, zc], n, len - 0.08, SHELVES[0] - Y - 0.06, REG.drawers);
  const levels = [[SHELVES[0], SHELVES[1]], [SHELVES[1], SHELVES[2]], [SHELVES[2], HEADER]];
  levels.forEach(([y0, y1], i) => {
    const k = hash(seed * 7 + i);
    const h = y1 - y0 - 0.04;
    if (k < 0.4 || i === 2) {
      const split = 0.35 + 0.3 * hash(seed + i * 3);
      for (const [a, b, c] of [[lo + 0.04, lo + len * split, 0], [lo + len * split + 0.02, hi - 0.04, 1]]) {
        const bh = h * (0.55 + 0.4 * hash(seed * 3 + i + c));
        cube(into[hash(seed + i + c * 5) > 0.5 ? 'white' : 'boxGrey'], 0.34, bh, b - a, X(1.29), y0 + 0.0125 + bh / 2, (a + b) / 2);
      }
    } else if (k < 0.75) {
      const colour = BAGS[Math.floor(hash(seed * 11 + i) * BAGS.length) % BAGS.length];
      const bh = h * 0.85;
      block(into[colour], [X(1.2), y1 - 0.03 - bh / 2, zc], [[1, 0, 0], [0, 1, 0.12 * s], [0, -0.12 * s, 1]], [0.11, bh / 2, len * 0.36]);
      cube(into.dark, 0.012, bh * 0.9, 0.03, X(1.084), y1 - 0.03 - bh * 0.45, zc);
    } else {
      cube(into.boxGrey, 0.34, h, len - 0.08, X(1.3), y0 + 0.0125 + h / 2, zc);
      plaque(into.panel, [X(1.128), y0 + 0.0125 + h / 2, zc], n, len - 0.1, h - 0.03, slice(REG.switches, i % 2, 2));
    }
  });
}

// A red fire extinguisher standing at [x, y, z]: the bottle, its black head and hose, a bracket.
function extinguisher(into, [x, y, z], high = 0.42) {
  can(into.red, [x, y, z], [x, y + high, z], 0.065, 10);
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
  const [wz, wy, ww] = [(W.z[0] + W.z[1]) / 2, (W.y[0] + W.y[1]) / 2, W.z[1] - W.z[0]];
  sign(zone, ww, W.y[1] - W.y[0], whiteboard, { x: B.x[0] + 0.035, y: wy, z: wz, ry: PI / 2, ppm: 420 });
  for (const y of [W.y[0] - 0.02, W.y[1] + 0.02]) cube(into.rib, 0.04, 0.04, ww + 0.08, B.x[0] + 0.03, y, wz);
  for (const z of [W.z[0] - 0.02, W.z[1] + 0.02]) cube(into.rib, 0.04, W.y[1] - W.y[0] + 0.08, 0.04, B.x[0] + 0.03, wy, z);
  cube(into.rib, 0.08, 0.03, ww, B.x[0] + 0.06, W.y[0] - 0.05, wz);
  cube(into.white, 0.3, W.y[0] - Y - 0.08, ww, B.x[0] + 0.15, (Y + W.y[0] - 0.08) / 2, wz);
  plaque(into.panel, [B.x[0] + 0.301, (Y + W.y[0] - 0.08) / 2, wz], [1, 0, 0], ww - 0.04, W.y[0] - Y - 0.12, REG.drawers);
  bay(into, 1, z0, z0 + 0.42, 3);
  bay(into, 1, z0 + 0.42, z0 + 0.84, 4);
  cube(into.white, 0.04, HEADER - Y, z1 - z0 - 0.86, B.x[1] - 0.04, (Y + HEADER) / 2, (z0 + 0.86 + z1) / 2);
  extinguisher(into, [B.x[1] - 0.14, Y + 0.55, z1 - 0.3]);
  rod(into.orange, [B.x[1] - 0.12, Y, z0 + 0.95], [B.x[1] - 0.12, TOP, z0 + 0.95], 0.035, 8);
  for (const s of [-1, 1]) cube(into.rackFrame, 0.45, TOP - HEADER, z1 - z0, s * (B.x[1] - 0.225), (HEADER + TOP) / 2, (z0 + z1) / 2, [s > 0 ? '+u' : '-u']);
  // The bay's ceiling: dark panels.
  for (let z = z0 + 0.15; z < z1 - 0.1; z += 0.48) cube(into.dark, 0.5, 0.03, 0.36, 0.75, TOP - 0.03, z);
}

// The hatchway into the lab proper (34): a wall across at HW.z, a rectangular opening with rounded
// corners at its head and deep jambs, its frame on the bay side dark and studded.
function hatchway(into) {
  const opening = roundedHole(B.x[1] - HW.half, B.x[1] + HW.half, Y, HW.high, HW.corner);
  wall(into.dark, [B.x[1], FACES.bay], [B.x[0], FACES.bay], Y, TOP, [0, FACES.bay + 1], [opening]);
  wall(into.rackFrame, [B.x[1], FACES.lab], [B.x[0], FACES.lab], Y, TOP, [0, FACES.lab - 1], [opening]);
  // The opening's outline in the room (x, y), its foot left open; the jambs and head swept through.
  const line = opening.map(([u, y]) => [B.x[1] - u, y]);
  const centre = [0, (Y + HW.high) / 2];
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i], line[(i + 1) % line.length]];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = unit([centre[0] - mid[0], centre[1] - mid[1], 0]);
    quad(into.rackFrame, [[a[0], a[1], FACES.lab], [b[0], b[1], FACES.lab], [b[0], b[1], FACES.bay], [a[0], a[1], FACES.bay]], inward);
  }
  // The studded frame round it on the bay side, and a plain one on the lab side.
  const outer = roundedHole(B.x[1] - HW.half - 0.11, B.x[1] + HW.half + 0.11, Y, HW.high + 0.11, HW.corner + 0.11).map(([u, y]) => [B.x[1] - u, y]);
  for (const [z, f, heap] of [[FACES.bay + 0.004, 1, into.black], [FACES.lab - 0.004, -1, into.rib]]) {
    for (let i = 1; i < line.length; i += 1) {
      const j = (i + 1) % line.length;
      quad(heap, [[line[i][0], line[i][1], z], [line[j][0], line[j][1], z], [outer[j][0], outer[j][1], z], [outer[i][0], outer[i][1], z]], [0, 0, f]);
    }
  }
  const mid = line.map((p, i) => [(p[0] + outer[i][0]) / 2, (p[1] + outer[i][1]) / 2]);
  for (let i = 1; i < mid.length; i += 1) {
    const [a, b] = [mid[i], mid[(i + 1) % mid.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d < long; d += 0.075) {
      const k = d / long;
      cube(into.rib, 0.035, 0.035, 0.025, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, FACES.bay + 0.016, ['-w']);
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
  plaque(into.panel, [1.019, (Y + G.y[0]) / 2, zc], [-1, 0, 0], len - 0.04, G.y[0] - Y - 0.05, REG.drawers);
  cube(into.white, 0.55, sill - G.y[0], len + 0.04, 1.225, (G.y[0] + sill) / 2, zc);
  quad(into.glass, [[fx, sill, z0], [fx, sill, z1], [cx, head, z1], [cx, head, z0]], out);
  // The window's frame, the sides of the box, its lit back, its floor and roof.
  cube(into.white, 0.06, 0.04, len, fx + 0.02, sill + 0.01, zc);
  cube(into.white, 0.08, 0.05, len, cx + 0.03, head + 0.01, zc);
  for (const z of [z0 + 0.02, z1 - 0.02, zc]) block(into.white, [(fx + cx) / 2, (sill + head) / 2, z], [up, out, [0, 0, 1]], [Math.hypot(cx - fx, head - sill) / 2, 0.02, z === zc ? 0.012 : 0.03]);
  for (const [z, f] of [[z0, -1], [z1, 1]]) {
    const side = [[fx - 0.02, G.y[0], z], [1.5, G.y[0], z], [1.5, head + 0.02, z], [cx, head + 0.02, z]];
    quad(into.white, side, [0, 0, f]);
    quad(into.white, side, [0, 0, -f]);
  }
  quad(into.glow, [[1.47, sill, z0], [1.47, sill, z1], [1.47, head, z1], [1.47, head, z0]], [-1, 0, 0]);
  quad(into.white, [[fx, sill + 0.002, z0], [1.47, sill + 0.002, z0], [1.47, sill + 0.002, z1], [fx, sill + 0.002, z1]], [0, 1, 0]);
  quad(into.white, [[cx, head, z0], [1.47, head, z0], [1.47, head, z1], [cx, head, z1]], [0, -1, 0]);
  // The two arm ports, their black rings standing proud of the glass, the gloves hanging in.
  for (const z of [zc - 0.27, zc + 0.27]) {
    const c = [fx + (cx - fx) * 0.47, sill + (head - sill) * 0.47, z];
    ringAt(into.black, add(c, out, 0.014), out, 0.1, 0.155, 20);
    sleeve(into.black, c, out, 0.155, -0.12, 0.014, 20, false);
    sleeve(into.black, c, out, 0.1, -0.14, 0.014, 20, true);
    ringAt(into.rib, add(c, out, 0.016), out, 0.145, 0.152, 20);
    const wrist = add(add(c, out, -0.3), [0, -1, 0], 0.13);
    rod(into.black, add(c, out, -0.1), wrist, 0.07, 8);
    block(into.black, add(wrist, [0, -0.04, 0]), [unit(sub(wrist, c)), [0, 1, 0], [0, 0, 1]], [0.06, 0.03, 0.06]);
  }
  // A wash bottle and a flask inside.
  can(into.white, [1.32, sill, zc + 0.02], [1.32, sill + 0.17, zc + 0.02], 0.04, 10);
  rod(into.white, [1.32, sill + 0.17, zc + 0.02], [1.27, sill + 0.24, zc + 0.02], 0.006, 4);
  can(into.glass, [1.35, sill, zc - 0.15], [1.35, sill + 0.12, zc - 0.15], 0.05, 10);
  // The switch panels over it, in two, and a tray under the header.
  cube(into.white, 0.38, G.y[1] - head - 0.02, len + 0.04, 1.31, (head + 0.02 + G.y[1]) / 2, zc);
  for (let k = 0; k < 2; k += 1) plaque(into.panel, [1.119, (head + 0.02 + G.y[1]) / 2, z0 + (len * (2 * k + 1)) / 4], [-1, 0, 0], len / 2 - 0.03, G.y[1] - head - 0.06, slice(REG.switches, k, 2));
  cube(into.rackFrame, 0.42, HEADER - G.y[1], len + 0.04, 1.29, (G.y[1] + HEADER) / 2, zc);
  plaque(into.panel, [1.079, (G.y[1] + HEADER) / 2, zc], [-1, 0, 0], len * 0.6, HEADER - G.y[1] - 0.06, REG.tray);
}

// The sample bay beside the glovebox (29): drawers at its foot, a lit open shelf of bottles and
// clear boxes with tubing among them, two instruments over it, and the small screen on its arm.
function sampleBay(into, zone) {
  const [z0, z1] = [LAYOUT.gloveBox.z[1] + 0.01, FACES.lab];
  const [zc, len] = [(z0 + z1) / 2, z1 - z0];
  const [lo, hi] = [16.97, 17.9];
  cube(into.rackFrame, 0.14, HEADER - Y, 0.04, RF + 0.07, (Y + HEADER) / 2, z1 - 0.02);
  cube(into.white, 0.42, lo - Y - 0.01, len - 0.06, 1.29, (Y + lo) / 2, zc);
  plaque(into.panel, [1.079, (Y + lo) / 2, zc], [-1, 0, 0], len - 0.1, lo - Y - 0.06, REG.drawers);
  quad(into.glow, [[1.47, lo, z0], [1.47, lo, z1], [1.47, hi, z1], [1.47, hi, z0]], [-1, 0, 0]);
  for (const y of [lo, 17.44, hi]) cube(into.white, 0.4, 0.02, len - 0.06, 1.28, y, zc);
  for (let i = 0; i < 3; i += 1) {
    const z = z0 + 0.12 + i * 0.2;
    can(into.glass, [1.27, lo + 0.01, z], [1.27, lo + 0.22, z], 0.05, 10);
    can(into.white, [1.27, lo + 0.22, z], [1.27, lo + 0.26, z], 0.03, 8);
    can(into.bagYellow, [1.27, lo + 0.01, z], [1.27, lo + 0.08, z], 0.051, 10);
  }
  for (let i = 0; i < 2; i += 1) cube(into.glass, 0.24, 0.16, 0.24, 1.3, 17.53, z0 + 0.16 + i * 0.3);
  pipe(into.white, [[1.2, 17.0, z0 + 0.05], [1.14, 17.3, z0 + 0.25], [1.18, 17.5, z0 + 0.5], [1.3, 17.82, z0 + 0.6]], 0.008, 4);
  for (let i = 0; i < 2; i += 1) {
    const z = z0 + len * (0.27 + i * 0.47);
    cube(into.white, 0.34, 0.16, len * 0.4, 1.31, hi + 0.1, z);
    plaque(into.panel, [1.139, hi + 0.1, z], [-1, 0, 0], len * 0.36, 0.12, slice(REG.switches, i, 3));
  }
  cube(into.boxGrey, 0.4, HEADER - hi - 0.26, len - 0.04, 1.3, (hi + 0.22 + HEADER) / 2, zc);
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
  const [zs, ys] = [cuts([z0, z1], 0.24, 0), cuts([Y, HEADER], 0.26, 1)];
  for (let i = 0; i < zs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const [za, zb, ya, yb] = [zs[i], zs[i + 1], ys[j], ys[j + 1]];
      const [mz, my] = [(za + zb) / 2, (ya + yb) / 2];
      if (holes.some(([hz, hy]) => Math.abs(mz - hz) < 0.24 && Math.abs(my - hy) < 0.26)) continue;
      quad(into.quilt, [[face, ya, zb], [face, ya, za], [face, yb, za], [face, yb, zb]], n, [[z1 - zb, ya - Y], [z1 - za, ya - Y], [z1 - za, yb - Y], [z1 - zb, yb - Y]]);
    }
  }
  for (const y of [16.92, 17.71, 18.5]) {
    cube(into.rib, 0.02, 0.1, z1 - z0 - 0.04, face + 0.01, y, zc);
    plaque(into.panel, [face + 0.021, y, zc], n, z1 - z0 - 0.06, 0.09, REG.tray);
  }
  const outer = rounded(0.56, 0.6, 0.1);
  const step = rounded(0.5, 0.54, 0.075);
  const inner = rounded(0.42, 0.46, 0.05);
  const fill = [[2, 2, 2], [1, 1, 2]];
  [17.315, 18.105].forEach((y, row) => {
    for (let k = 0; k < 3; k += 1) {
      const z = z1 - 0.02 - 0.28 - 0.72 * k;
      const at = (p, d) => [face + d, y + p[1], z - p[0]];
      joinFace(into.frame, at, outer, step, 0.075, 0.075, n);
      joinFace(into.frameSteel, at, step, inner, 0.1, 0.1, n);
      sweep(into.frame, at, outer, 0, 0.075, false);
      sweep(into.frameSteel, at, step, 0.075, 0.1, false);
      sweep(into.frameSteel, at, inner, 0.1, 0.06, true);
      quad(into.glow, [at([-0.2, 0.226], -0.02), at([0.2, 0.226], -0.02), at([0.2, 0.226], -0.16), at([-0.2, 0.226], -0.16)], [0, -1, 0]);
      sweep(into.dark, at, inner, 0.06, -0.2, true);
      quad(into.dark, [at([-0.22, -0.24], -0.2), at([0.22, -0.24], -0.2), at([0.22, 0.24], -0.2), at([-0.22, 0.24], -0.2)], n);
      for (const v of [-0.12, 0.12]) ringAt(into.black, at([v > 0 ? 0.13 : -0.13, v], -0.199), n, 0, 0.045, 8);
      quad(into.glass, [at([-0.21, -0.23], 0.086), at([0.21, -0.23], 0.086), at([0.21, 0.23], 0.086), at([-0.21, 0.23], 0.086)], n);
      for (const v of [-0.15, 0.15]) cube(into.rib, 0.04, 0.07, 0.04, face + 0.1, y + v, z + 0.3);
      // The cylinders inside, one or two.
      const count = fill[row][k];
      for (let c = 0; c < count; c += 1) {
        const u = count === 1 ? 0 : c === 0 ? -0.1 : 0.1;
        const [px, pz] = [face - 0.08, z - u];
        const [b0, b1] = [y - 0.2, y + 0.08];
        rod(into.glass, [px, b0 + 0.02, pz], [px, b1, pz], 0.055, 10);
        can(into.rib, [px, b0, pz], [px, b0 + 0.02, pz], 0.062, 10);
        can(into.rib, [px, b1, pz], [px, b1 + 0.015, pz], 0.06, 10);
        for (let r = 0; r < 3; r += 1) {
          const a = (r / 3) * TAU + 0.5;
          rod(into.steel, [px + 0.062 * Math.cos(a), b0, pz + 0.062 * Math.sin(a)], [px + 0.062 * Math.cos(a), b1, pz + 0.062 * Math.sin(a)], 0.004, 3);
        }
        const coil = Array.from({ length: 7 }, (_, i) => [px + 0.035 * Math.cos(i * 2.2), b0 + 0.03 + i * 0.022, pz + 0.035 * Math.sin(i * 2.2)]);
        pipe(into.copper, coil, 0.008, 3);
        rod(into.steel, [px, b1 + 0.015, pz], [px, b1 + 0.11, pz], 0.008, 4);
        ringAt(into.white, [px + 0.012, b1 + 0.09, pz], n, 0, 0.018, 8);
      }
      plaque(into.panel, [face + 0.012, y, z - 0.38], n, 0.11, 0.52, REG.strip);
    }
  });
  extinguisher(into, [face + 0.09, Y, z1 - 0.1], 0.3);
  // A ribbed duct coming down at its +z end.
  pipe(into.rib, [[face + 0.08, HEADER, z1 - 0.14], [face + 0.09, 18.45, z1 - 0.13], [face + 0.1, 18.3, z1 - 0.08]], 0.05, 8);
}

// The incubators by the hatchway on the -x side (32): drawers, two windowed doors one over the
// other, a round port over them, and blue pipes down the rack's edge.
function incubators(into) {
  const [z0, z1] = [LAYOUT.breeder.z[1] + 0.04, FACES.lab];
  const [zc, len] = [(z0 + z1) / 2, z1 - z0];
  const n = [1, 0, 0];
  cube(into.white, 0.4, 16.95 - Y, len - 0.04, -1.3, (Y + 16.95) / 2, zc);
  plaque(into.panel, [-1.099, (Y + 16.95) / 2, zc], n, len - 0.08, 16.95 - Y - 0.05, REG.drawers);
  for (const [y0, y1] of [[16.98, 17.47], [17.5, 17.99]]) {
    cube(into.white, 0.4, y1 - y0, len - 0.04, -1.3, (y0 + y1) / 2, zc);
    plaque(into.panel, [-1.099, (y0 + y1) / 2, zc], n, len - 0.08, y1 - y0 - 0.03, REG.door);
  }
  cube(into.white, 0.38, 0.5, len - 0.04, -1.31, 18.27, zc);
  ringAt(into.rib, [-1.119, 18.27, zc], n, 0.13, 0.17, 20);
  ringAt(into.black, [-1.119, 18.27, zc], n, 0, 0.13, 20);
  cube(into.bagYellow, 0.005, 0.08, 0.12, -1.118, 18.42, zc - 0.14);
  for (const dz of [0.05, 0.1]) rod(into.blue, [-1.08, Y, z1 - dz], [-1.08, HEADER, z1 - dz], 0.016, 6);
}

// The large round hatch rim in the +x wall (35): a deep blue-grey ring bolted round, a ribbed inner
// lip, the hatch shut behind it in rings; and an aluminium cart of white boxes standing by it.
function sideHatch(into) {
  const S = LAYOUT.sideHatch;
  const c = [S.at[0], S.at[1], S.at[2]];
  const n = [-1, 0, 0];
  const r = S.r;
  const inner = r - 0.22;
  sleeve(into.blueGrey, c, n, r, 0, 0.22, 32, false);
  ringAt(into.blueGrey, add(c, n, 0.22), n, inner, r, 32);
  ringAt(into.rib, add(c, n, 0.221), n, r - 0.05, r - 0.035, 32);
  sleeve(into.rib, c, n, inner, 0.08, 0.22, 32, true);
  for (let d = 0.1; d < 0.21; d += 0.03) ringAt(into.dark, add(c, n, d), n, inner - 0.02, inner, 32);
  for (let k = 0; k < 6; k += 1) ringAt(into[k % 2 ? 'dark' : 'steel'], add(c, n, 0.06 + 0.004 * k), n, (inner * k) / 6, (inner * (k + 1)) / 6, k ? 28 : 12);
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * TAU;
    cube(into.steel, 0.02, 0.035, 0.035, c[0] - 0.23, c[1] + (r - 0.11) * Math.sin(a), c[2] + (r - 0.11) * Math.cos(a));
  }
  // The cart by it, aluminium posts and shelves of white boxes.
  const [x0, x1, z0, z1] = [1.07, 1.3, XZ + 0.07, XZ + 0.4];
  for (const x of [x0, x1]) for (const z of [z0, z1]) cube(into.steel, 0.03, 0.95, 0.03, x, Y + 0.475, z);
  for (const y of [Y + 0.12, Y + 0.52, Y + 0.93]) cube(into.steel, x1 - x0 + 0.03, 0.025, z1 - z0 + 0.03, (x0 + x1) / 2, y, (z0 + z1) / 2);
  cube(into.white, 0.2, 0.36, 0.3, (x0 + x1) / 2, Y + 0.31, (z0 + z1) / 2);
  cube(into.boxGrey, 0.2, 0.3, 0.28, (x0 + x1) / 2, Y + 0.69, (z0 + z1) / 2);
  plaque(into.panel, [(x0 + x1) / 2 - 0.101, Y + 0.31, (z0 + z1) / 2], n, 0.26, 0.3, slice(REG.drawers, 0, 2));
}

// The xenonite wall across the lab (34, 35): clear glassy panes, faceted, bulging well out of plane
// (most into the lab, as in 35) between thin grey edges, a few edges catching the light and every
// other pane given a brighter sheen, a heavier edge round them. Returns the panes' mesh.
function xenoniteWall(zone, into, mats) {
  const xs = [-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5];
  const ys = [Y, 17.1, 17.7, 18.3, TOP];
  const point = (i, j) => {
    const edge = i === 0 || i === xs.length - 1 || j === 0 || j === ys.length - 1;
    const k = i * 11 + j * 5;
    return edge ? [xs[i], ys[j], XZ] : [xs[i] + 0.36 * (hash(k) - 0.5), ys[j] + 0.3 * (hash(k + 1) - 0.5), XZ + 0.46 * (hash(k + 2) - 0.5)];
  };
  const pane = bin();
  const sheen = bin();
  const edges = new Map();
  const edge = (a, b) => {
    const key = [a, b].map((p) => p.map((v) => v.toFixed(3)).join(',')).sort().join('|');
    if (!edges.has(key)) edges.set(key, [a, b]);
  };
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      const cut = hash(i * 13 + j * 3 + 40) > 0.5;
      for (const [p, q, r] of cut ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        tri(pane, p, q, r, [0, 0, 1]);
        if (hash(i * 7 + j * 17 + (p === a ? 3 : 5)) > 0.55) tri(sheen, ...[p, q, r].map((v) => [v[0], v[1], v[2] + 0.004]), [0, 0, 1]);
        edge(p, q);
        edge(q, r);
        edge(r, p);
      }
    }
  }
  let k = 0;
  for (const [a, b] of edges.values()) {
    const rim = a[2] === XZ && b[2] === XZ && (a[0] === b[0] || a[1] === b[1]);
    rod(rim ? into.rib : into.xedge, a, b, rim ? 0.022 : 0.006, 4);
    k += 1;
    if (!rim && hash(k * 5 + 1) > 0.7) rod(into.glint, [a[0], a[1], a[2] + 0.008], [b[0], b[1], b[2] + 0.008], 0.0025, 3);
  }
  mesh(zone, sheen, mats.sheen, 'hm-xenonite-wall');
  return mesh(zone, pane, mats.xenonite, 'hm-xenonite-wall');
}

// Rocky's side, past the xenonite (30, 31): white panels down its walls and round the tube's mouth,
// small round amber lamps on them; `into.rocky` is lit warm with the lamp on that side.
function rockySide(into) {
  const rows = [[Y + 0.04, 17.3], [17.34, 18.1], [18.14, TOP - 0.04]];
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[XZ - 0.06, XZ - 0.8], [XZ - 0.84, B.z[0] + 0.04]]) {
      for (const [y0, y1] of rows) {
        const [zc, yc] = [(z0 + z1) / 2, (y0 + y1) / 2];
        cube(into.rocky, 0.05, y1 - y0, Math.abs(z1 - z0), s * (B.x[1] - 0.03), yc, zc);
        for (const dz of [-0.18, 0.18]) ringAt(into.amber, [s * (B.x[1] - 0.056), yc + 0.2, zc + dz], [-s, 0, 0], 0, 0.035, 10);
      }
    }
  }
  const T = LAYOUT.tube;
  const z = B.z[0] + 0.03;
  for (const s of [-1, 1]) for (const [y0, y1] of rows) cube(into.rocky, 0.5, y1 - y0, 0.05, s * 1.22, (y0 + y1) / 2, z);
  cube(into.rocky, 0.9, TOP - (T.at[1] + T.r + 0.18), 0.05, 0, (TOP + T.at[1] + T.r + 0.18) / 2, z);
}

// The ribbed round tube out of the far wall (28, 36): its quilted lining, ribs every 0.3 m and
// stringers along it, a white rim at its mouth, shut by a dark round hatch at its far end.
function tube(into) {
  const T = LAYOUT.tube;
  const [x, y, z] = T.at;
  const far = z - T.deep;
  band(into.quilt, [x, y], T.r, far, z, { inward: true, sides: 20 });
  for (let d = z - 0.15; d > far + 0.05; d -= 0.3) {
    annulus(into.rib, [x, y], T.r - 0.07, T.r, d, 1, 20);
    band(into.rib, [x, y], T.r - 0.07, d - 0.04, d, { inward: true, sides: 20 });
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + PI / 8;
    const [px, py] = [x + (T.r - 0.03) * Math.cos(a), y + (T.r - 0.03) * Math.sin(a)];
    rod(into.rib, [px, py, z], [px, py, far], 0.015, 4);
  }
  annulus(into.white, [x, y], T.r, T.r + 0.16, z + 0.05, 1, 28);
  band(into.white, [x, y], T.r + 0.16, z, z + 0.05, { inward: false, sides: 28 });
  band(into.white, [x, y], T.r, z, z + 0.05, { inward: true, sides: 28 });
  annulus(into.dark, [x, y], 0, T.r, far + 0.01, 1, 20);
  annulus(into.steel, [x, y], T.r * 0.55, T.r * 0.62, far + 0.02, 1, 20);
}

// Rocky in his pod (23, 31): his stony carapace, five legs out round it to the pod's floor at `floor`,
// all `s` times his first size so he fills the pod as in the film. The control room's pod has him too.
export function rocky(into, [px, pz], y, { s = 1, floor = Y } = {}) {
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
    const [hip, knee, foot] = [at(0.15, y + 0.02 * s), at(0.31, y + 0.16 * s), at(0.27, floor + 0.02)];
    rod(into.shell, hip, knee, 0.045 * s, 5);
    rod(into.shell, knee, foot, 0.04 * s, 5);
    block(into.shell, foot, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.04 * s, 0.02, 0.035 * s]);
  }
}

// The work table (30, 32): a dark glossy top on an aluminium frame, a shelf under it; the large white
// microscope on it, its eyepieces toward the stool; a pipette stand, a tube rack and a beaker; the
// screen of what the microscope sees. Returns that screen.
function bench(into, zone) {
  const T = LAYOUT.table;
  const [tx, tz] = T.at;
  const top = Y + T.top;
  cube(into.desk, 2 * T.half[0], 0.03, 2 * T.half[1], tx, top - 0.015, tz);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) cube(into.steel, 0.04, T.top - 0.03, 0.04, tx + sx * (T.half[0] - 0.03), Y + (T.top - 0.03) / 2, tz + sz * (T.half[1] - 0.03));
    cube(into.steel, 0.035, 0.05, 2 * T.half[1] - 0.06, tx + sx * (T.half[0] - 0.03), top - 0.055, tz);
    cube(into.steel, 0.03, 0.03, 2 * T.half[1] - 0.06, tx + sx * (T.half[0] - 0.03), Y + 0.15, tz);
  }
  cube(into.rackFrame, 2 * T.half[0] - 0.08, 0.02, 2 * T.half[1] - 0.08, tx, Y + 0.25, tz);
  cube(into.white, 0.3, 0.2, 0.36, tx + 0.05, Y + 0.36, tz + 0.15);
  // The microscope: a broad base, the tall column at its back, the arm over the stage, the turret, the
  // black binocular head and its eyepieces toward -x, the focus knobs either side.
  const [mx, , mz] = LAYOUT.microscope;
  cube(into.white, 0.36, 0.07, 0.36, mx, top + 0.035, mz);
  cube(into.white, 0.14, 0.44, 0.24, mx + 0.13, top + 0.07 + 0.22, mz);
  cube(into.white, 0.34, 0.11, 0.2, mx + 0.02, top + 0.46, mz);
  cube(into.white, 0.12, 0.06, 0.14, mx + 0.16, top + 0.55, mz);
  cube(into.dark, 0.24, 0.02, 0.26, mx - 0.02, top + 0.22, mz);
  cube(into.white, 0.1, 0.12, 0.12, mx + 0.06, top + 0.15, mz);
  can(into.dark, [mx - 0.06, top + 0.4, mz], [mx - 0.06, top + 0.33, mz], 0.04, 10);
  for (const dz of [-0.03, 0, 0.03]) can(into.steel, [mx - 0.06 + dz * 0.5, top + 0.33, mz + dz], [mx - 0.06 + dz * 0.5, top + 0.27, mz + dz], 0.012, 6);
  cube(into.dark, 0.12, 0.07, 0.16, mx - 0.12, top + 0.5, mz);
  for (const dz of [-0.035, 0.035]) can(into.dark, [mx - 0.15, top + 0.52, mz + dz], [mx - 0.23, top + 0.58, mz + dz], 0.02, 8);
  for (const dz of [-0.14, 0.14]) can(into.dark, [mx + 0.13, top + 0.12, mz + dz], [mx + 0.13, top + 0.12, mz + dz * 1.4], 0.045, 10);
  // The pipettes in their stand, a rack of tubes, a beaker.
  const [px, pz] = [tx + 0.2, tz + 0.43];
  can(into.white, [px, top, pz], [px, top + 0.02, pz], 0.07, 10);
  rod(into.steel, [px, top + 0.02, pz], [px, top + 0.32, pz], 0.008, 4);
  ['red', 'blue', 'orange', 'white'].forEach((colour, i) => {
    const a = (i / 4) * TAU;
    const [x, z] = [px + 0.045 * Math.cos(a), pz + 0.045 * Math.sin(a)];
    rod(into.white, [x, top + 0.06, z], [x, top + 0.28, z], 0.012, 6);
    rod(into.dark, [x, top + 0.02, z], [x, top + 0.06, z], 0.005, 4);
    cube(into[colour], 0.025, 0.03, 0.025, x, top + 0.3, z);
  });
  cube(into.white, 0.1, 0.04, 0.22, tx - 0.18, top + 0.02, tz + 0.35);
  for (let i = 0; i < 6; i += 1) {
    const [x, z] = [tx - 0.18 + (i % 2 ? 0.025 : -0.025), tz + 0.27 + Math.floor(i / 2) * 0.08];
    can(into.glass, [x, top + 0.04, z], [x, top + 0.11, z], 0.012, 6);
  }
  can(into.glass, [tx - 0.12, top, tz + 0.08], [tx - 0.12, top + 0.12, tz + 0.08], 0.045, 10);
  // The screen of what the microscope sees, on a stand at the table's far end, turned to the stool.
  const at = [tx - 0.18, top + 0.3, tz - T.half[1] + 0.06];
  cube(into.dark, 0.12, 0.015, 0.1, at[0], top + 0.008, at[2]);
  rod(into.dark, [at[0], top, at[2] - 0.01], [at[0], at[1] - 0.08, at[2] - 0.01], 0.012, 5);
  cube(into.dark, 0.36, 0.25, 0.025, at[0], at[1], at[2] - 0.016);
  return sign(zone, 0.33, 0.22, view(0), { x: at[0], y: at[1], z: at[2], ppm: 900 });
}

// The round white stool (36): a padded seat on a post, four feet splayed.
function stool(into) {
  const [sx, sz] = LAYOUT.stool;
  can(into.white, [sx, Y + 0.47, sz], [sx, Y + 0.52, sz], 0.17, 16);
  rod(into.steel, [sx, Y + 0.08, sz], [sx, Y + 0.47, sz], 0.02, 6);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    rod(into.steel, [sx, Y + 0.1, sz], [sx + 0.18 * Math.cos(a), Y + 0.01, sz + 0.18 * Math.sin(a)], 0.012, 4);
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
}

// The floor's two rails along the lab (30, 31): a channel between two raised lips.
function rails(into) {
  const [z0, z1] = [B.z[0], FACES.lab];
  for (const x of LAYOUT.floorRails) {
    for (const dx of [-0.028, 0.028]) cube(into.steel, 0.014, 0.018, z1 - z0, x + dx, Y + 0.009, (z0 + z1) / 2, ['-v']);
    cube(into.black, 0.042, 0.004, z1 - z0, x, Y + 0.002, (z0 + z1) / 2, ['-v']);
  }
}

///////////////
// The lab
///////////////

// The lab last built, for the tips that say what a control will do next.
let current = null;

export function build({ zones }) {
  const zone = zones.lab;
  const mats = surfaces();
  const mine = ownMaterials();
  const rockyLit = std('#E7E4DB', { rough: 0.7, emissive: LAMPS.far, ei: 0 });
  const signal = basic('#4A3418', { fog: false });
  const materials = { ...mats, ...mine, rocky: rockyLit, signal };
  const into = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const hole = circle(HATCH.r, 28, [HATCH.x, HATCH.z]);
  const box = [[B.x[0], B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [B.x[0], B.z[1]]];

  // The floor and its rails, the ceiling, each with the ladder's hatch cut from it and its ring round.
  plate(into.floor, box, Y, 1, [hole]);
  plate(into.ceiling, box, TOP, -1, [hole]);
  floorRing(into.rib, [HATCH.x, HATCH.z], Y + 0.004, HATCH.r, HATCH.r + 0.1, 1, { bolts: 12, boltInto: into.steel });
  floorRing(into.rib, [HATCH.x, HATCH.z], TOP - 0.004, HATCH.r, HATCH.r + 0.1, -1);
  rails(into);

  // The walls, the far one with the tube's mouth cut in it.
  const T = LAYOUT.tube;
  const lining = bin();
  room(lining, B, Y, TOP, { '-z': [roundHole(T.at[0], T.at[1], T.r, 24)] });
  mesh(zone, lining, mats.rack, 'hm-lab-lining');

  // The ladder bay, the hatchway, and down the lab proper the racks and what is built into them.
  ladderBay(into, zone);
  hatchway(into);
  glovebox(into);
  sampleBay(into, zone);
  breeder(into);
  incubators(into);
  bay(into, -1, XZ + 0.05, LAYOUT.breeder.z[0] - 0.04, 9);
  sideHatch(into);
  ceiling(into);

  // The bench and the stool; Rocky in his pod on the floor this side of the wall, the pod's foot
  // sunk in the floor so it stands on a flat.
  const scope = bench(into, zone);
  stool(into);
  const P = LAYOUT.rockyPod;
  const podY = Y + P.r * 0.8;
  pod(zone, [P.at[0], podY, P.at[1]], P.r, mats, { name: 'hm-lab-pod' });
  rocky(into, P.at, podY - 0.05, { s: 1.55 });

  // The xenonite across the far end; Rocky's side beyond it and the tube out of its far wall.
  const xenonite = xenoniteWall(zone, into, mats);
  rockySide(into);
  tube(into);

  // The switch for the light on Rocky's side, on the end of the -x rack by the wall, its lamp over it.
  const sw = [-RF - 0.02, 17.7, XZ + 0.12];
  cube(into.dark, 0.04, 0.22, 0.12, sw[0], sw[1], sw[2]);
  plaque(into.panel, [sw[0] + 0.021, sw[1] - 0.03, sw[2]], [1, 0, 0], 0.09, 0.13, REG.strip);
  cube(into.signal, 0.02, 0.03, 0.05, sw[0] + 0.025, sw[1] + 0.075, sw[2]);

  // The ladder up through the tube to the control room's floor.
  ladder(into.rail, into.steel, Y, DECKS.control);
  hatchTube(into.lining, into.rib, DECKS.control);

  for (const [name, heap] of Object.entries(into)) mesh(zone, heap, materials[name], `hm-lab-${name}`);
  merge(zone, new Set([...Object.values(mats), ...Object.values(mine)]));

  // What the controls are worked by.
  const [mx, my, mz] = LAYOUT.microscope;
  hitBox(zone, 'hm-microscope', 0.45, 0.6, 0.45, mx, my + 0.25, mz);
  hitBox(zone, 'hm-xenonite', 0.2, 0.3, 0.2, sw[0] + 0.05, sw[1], sw[2]);
  hitBox(zone, 'hm-ladder-lab-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);
  hitBox(zone, 'hm-well-lab', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);

  // The lamps: one dim over the ladder bay, one over each light panel, and Rocky's beyond the wall.
  const L = LAYOUT.lamps.lab;
  lamp(zone, [L[0][0], TOP - 0.1, L[0][1]], LAMPS.white, { power: 1.6, distance: 3.5, lens: false });
  for (const [x, z] of L.slice(1, 3)) lamp(zone, [x, TOP - 0.1, z], LAMPS.white, { power: 3.0, distance: 4, decay: 2, lens: false });
  const far = lamp(zone, [0, TOP - 0.3, (XZ + B.z[0]) / 2], LAMPS.far, { power: 0, distance: 4.5, lens: false });

  const pictures = VIEWS.map((_, i) => canvasTex(Math.round(0.33 * 900), Math.round(0.22 * 900), view(i)));
  scope.material.map = pictures[0];
  current = { xenonite, far, rockyLit, signal, lit: false, seen: {}, k: 0, last: null, scope: { step: 0, screen: scope, pictures, shown: 0 } };
  return current;
}

// The light on the far side, worked from its switch or from the wall itself: either flips it.
function flip(own, id, state) {
  if (!own?.far || own.seen[id] === state.count) return;
  own.seen[id] = state.count;
  own.lit = !own.lit;
}

const lightTip = () => (current?.lit ? "Rocky's side: put the light down" : "Rocky's side: light it");

export const controls = [
  {
    id: 'microscope', part: 'hm-microscope', kind: 'button', label: 'Microscope: zoom in', seconds: 0.9,
    tip: () => ['Microscope: zoom in to one cell', 'Microscope: a Taumoeba feeding', 'Microscope: back to the smear'][current?.scope.step ?? 0],
    move: (p, own, state) => {
      if (own?.scope) own.scope.step = state.count % 3;
    },
  },
  { id: 'xenonite', part: 'hm-xenonite', kind: 'switch', label: "Rocky's side: light it", seconds: 0.3, tip: lightTip, move: (p, own, state) => flip(own, 'switch', state) },
  { id: 'xenonite-wall', part: 'hm-xenonite-wall', kind: 'switch', label: "Rocky's side: light it", seconds: 0.3, tip: lightTip, move: (p, own, state) => flip(own, 'wall', state) },
  { id: 'ladder-up-control', part: 'hm-ladder-lab-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the control room', to: LADDER(DECKS.lab, DECKS.control).up },
  { id: 'ladder-down-dorm', part: 'hm-well-lab', kind: 'ladder', act: 'go', label: 'Ladder: down to the Medical Bay', to: LADDER(DECKS.dorm, DECKS.lab).down },
];

// Every frame: the light on Rocky's side comes up over a second and goes down the same, its panels
// and the switch's lamp with it; the microscope's screen shows what it was last turned to.
export function idle(t, own) {
  if (!own?.far) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.k = clamp(own.k + (own.lit ? dt : -dt));
  own.far.intensity = 6 * own.k;
  own.rockyLit.emissiveIntensity = 0.32 * own.k;
  own.signal.color.setRGB(0.29 + 0.71 * own.k, 0.2 + 0.58 * own.k, 0.09 + 0.3 * own.k);
  const { scope } = own;
  if (scope.shown !== scope.step) {
    scope.shown = scope.step;
    scope.screen.material.map = scope.pictures[scope.step];
  }
}

export function cockpit() {
  return {};
}
