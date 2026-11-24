// The Manta's landing gear (design.md, "Gear"; frames 18 to 21). Tricycle gear on short legs, as
// the flying wings in the frames stand: the nose leg on the centreline under the cockpit with twin
// wheels, a torque link on its face, a steering collar under the bay and a pair of taxi lamps; a
// main leg each side under the nacelles with paired wheels on a trailing link and an oleo behind
// the strut. Each stands in its bay with the doors down: a door across the front of the nose bay,
// edged red and carrying the registration (frames 18 and 20), with a narrow leaf each side behind
// it, and a big angular door 2.3 m long standing down outboard of each main leg on hinge brackets
// and a brace (frame 19), carrying the house mark, the registration and a band (frame 21). Wheel
// chocks are left on the berth.
//
// Each leg, with its bay's lining and its open doors, is one leg(g) group, so the engine folds it
// all away as the ship lifts. The shut doors are painted flush on the skin outside the groups:
// while the legs are down the bays' linings hang just under them and hide them, and once the legs
// are gone the bays read as closed.
//
// Everything is in the hull's coordinates (plan.js).
import { std } from '../../../storyboard/rig.js';
import { leg, ground } from '../stock.js';
import { GEAR, skinBottom } from './plan.js';
import { PAL, hullSurfaces, painted, houseMark, STENCIL, bin, quad, cube, rod, bar, mesh, unit } from './kit.js';

const TAU = Math.PI * 2;

// The bays and the doors. The nose bay runs from just behind the leg to the forward door's hinge;
// its forward door shuts over the front of it and the two leaves over the back. Each main bay is
// as wide as its door is deep, hinged along its outboard edge.
const NOSE_BAY = { half: 0.3, z: [4.85, 6.55] };
const NOSE_DOOR = { drop: 0.8, notch: 0.08, split: 5.75, leaf: 0.26, thick: 0.03 };
const MAIN_BAY = { x: [2.93, 3.85], z: [-1.25, -3.55] };
const MAIN_DOOR = { drop: 0.92, fore: 0.4, aft: 0.18, thick: 0.035 };
const SHUT = 0.012;                                 // the shut doors, just under the skin
const LINING = 0.03;                                // the open bays' lining, under the shut doors
// The main leg: the strut comes down ahead of the axle to the trailing link's pivot.
const PIVOT = { up: 0.68, ahead: 0.44 };

const below = (x, z, by) => skinBottom(x, z) - by;

///////////////
// Shapes
///////////////

// A flat convex polygon facing `facing`, each corner with its own uv.
function poly(into, points, facing, uvs) {
  const n = unit(facing);
  for (let k = 1; k < points.length - 1; k += 1) {
    const [a, b, c] = [points[0], points[k], points[k + 1]];
    const e1 = [0, 1, 2].map((d) => b[d] - a[d]);
    const e2 = [0, 1, 2].map((d) => c[d] - a[d]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0 ? [0, k, k + 1] : [0, k + 1, k];
    for (const i of order) {
      into.position.push(...points[i]);
      into.normal.push(...n);
      into.uv.push(...(uvs ? uvs[i] : [0, 0]));
    }
  }
}

// A door: the polygon `points` is its outer face, `thick` deep behind it. The face goes in `face`
// with its uvs, the back and the edges in `back`.
function slab(face, back, points, out, thick, uvs) {
  const n = unit(out);
  const behind = points.map((p) => p.map((v, d) => v - n[d] * thick));
  poly(face, points, n, uvs);
  poly(back, behind, n.map((v) => -v));
  const mid = [0, 1, 2].map((d) => points.reduce((sum, p) => sum + p[d], 0) / points.length);
  for (let k = 0; k < points.length; k += 1) {
    const j = (k + 1) % points.length;
    const edge = [0, 1, 2].map((d) => (points[k][d] + points[j][d]) / 2 - mid[d]);
    quad(back, [points[k], points[j], behind[j], behind[k]], edge);
  }
}

// A plate under the skin, `by` below it, over x0..x1 and z0..z1 in nx by nz pieces, each corner
// mapped by uv(x, z).
function underPlate(into, [x0, x1], [z0, z1], by, nx, nz, uv) {
  const at = (i, j) => {
    const x = x0 + ((x1 - x0) * i) / nx;
    const z = z0 + ((z1 - z0) * j) / nz;
    return [x, below(x, z, by), z];
  };
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const corners = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      quad(into, corners, [0, -1, 0], corners.map(([x, , z]) => uv(x, z)));
    }
  }
}

// A wheel on an axle along x: the tyre turned round its middle, its sidewalls rounding onto the
// tread, and a hub disc on each face.
function wheel(tyre, hub, [x, y, z], r, w, sides) {
  const h = w / 2;
  const profile = [[-h, 0.6 * r], [-0.82 * h, 0.97 * r], [0.82 * h, 0.97 * r], [h, 0.6 * r]];
  const ring = (t) => [Math.cos(t), Math.sin(t)];
  for (let k = 0; k < profile.length - 1; k += 1) {
    const [p, q] = [profile[k], profile[k + 1]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [na, nr] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    for (let i = 0; i < sides; i += 1) {
      const [c0, s0] = ring((i / sides) * TAU);
      const [c1, s1] = ring(((i + 1) / sides) * TAU);
      const point = ([dx, rr], c, sn) => [x + dx, y + rr * c, z + rr * sn];
      const normal = (c, sn) => [na, nr * c, nr * sn];
      quad(tyre, [point(p, c0, s0), point(q, c0, s0), point(q, c1, s1), point(p, c1, s1)], [na, (nr * (c0 + c1)) / 2, (nr * (s0 + s1)) / 2], undefined, [normal(c0, s0), normal(c0, s0), normal(c1, s1), normal(c1, s1)]);
    }
  }
  for (const side of [-1, 1]) {
    const face = x + side * (h + 0.004);
    for (let i = 0; i < sides; i += 1) {
      const [c0, s0] = ring((i / sides) * TAU);
      const [c1, s1] = ring(((i + 1) / sides) * TAU);
      poly(hub, [[face, y, z], [face, y + 0.62 * r * c0, z + 0.62 * r * s0], [face, y + 0.62 * r * c1, z + 0.62 * r * s1]], [side, 0, 0], [[0.5, 0.5], [0.5 + 0.5 * c0, 0.5 + 0.5 * s0], [0.5 + 0.5 * c1, 0.5 + 0.5 * s1]]);
    }
  }
}

// A wedge chock across a pair of wheels, `toward` +1 or -1 along z from the wheels' middle.
function chock(into, x, z, r, half, toward) {
  const near = z + toward * Math.sqrt(r * r - (r - 0.11) ** 2);
  const far = near + toward * 0.2;
  const up = 0.13;
  const end = (xx) => [[xx, 0, near], [xx, up, near], [xx, 0, far]];
  const [a, b] = [end(x - half), end(x + half)];
  poly(into, a, [-1, 0, 0]);
  poly(into, b, [1, 0, 0]);
  quad(into, [a[0], b[0], b[1], a[1]], [0, 0, -toward]);
  quad(into, [a[1], b[1], b[2], a[2]], [0, 1, toward]);
}

///////////////
// Paint
///////////////

// The main door's outer face (frame 21): the pale underside, the house mark on a dark disc, the
// registration, and a band along the bottom edge ending in an arrow, with checks at both ends.
// Its corners are cut away, so everything keeps to the middle two thirds.
function mainFace(pen, w, h) {
  pen.fillStyle = PAL.under;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.lineUnder;
  pen.lineWidth = 2;
  for (const v of [0.3, 0.62]) {
    pen.beginPath();
    pen.moveTo(0, h * v);
    pen.lineTo(w, h * v);
    pen.stroke();
  }
  const s = h * 0.46;
  pen.fillStyle = PAL.ink;
  pen.beginPath();
  pen.arc(w * 0.29, h * 0.36, s * 0.5, 0, TAU);
  pen.fill();
  pen.save();
  pen.translate(w * 0.29 - s / 2, h * 0.36 - s / 2);
  houseMark(pen, s, s);
  pen.restore();
  pen.fillStyle = PAL.ink;
  pen.font = `700 ${Math.round(h * 0.34)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('MANTA', w * 0.6, h * 0.38);                         // the craft's name, where frame 21 carries it
  const [u0, u1, top, bot] = [w * 0.19, w * 0.81, h * 0.7, h * 0.86];
  pen.lineWidth = 3;
  pen.strokeStyle = PAL.ink;
  pen.beginPath();
  pen.moveTo(u1, top);
  pen.lineTo(u0 + h * 0.06, top);
  pen.lineTo(u0, (top + bot) / 2);
  pen.lineTo(u0 + h * 0.06, bot);
  pen.lineTo(u1, bot);
  pen.stroke();
  const cell = (bot - top - 12) / 2;
  for (const start of [u0 + h * 0.09, u1 - cell * 6 - 6]) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        pen.fillStyle = (i + j) % 2 ? PAL.ink : '#EEF1EE';
        pen.fillRect(start + i * cell, top + 6 + j * cell, cell, cell);
      }
    }
  }
  pen.fillStyle = PAL.ink;
  pen.font = `700 ${Math.round(h * 0.09)}px ${STENCIL}`;
  pen.fillText('MT-18  FREE TRADER', w * 0.5, (top + bot) / 2 + 2);
}

// A hub's face: a dark rim, the pale wheel, a ring of bolts round a cap and its nut.
function hubFace(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  const disc = (rr, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(cx, cy, rr, 0, TAU);
    pen.fill();
  };
  disc(r, '#5E6468');
  disc(r * 0.86, '#B4BABE');
  pen.strokeStyle = '#80878C';
  pen.lineWidth = r * 0.04;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.62, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = '#3E4448';
    pen.beginPath();
    pen.arc(cx + r * 0.46 * Math.cos((i / 8) * TAU), cy + r * 0.46 * Math.sin((i / 8) * TAU), r * 0.05, 0, TAU);
    pen.fill();
  }
  disc(r * 0.3, '#D3D8DB');
  disc(r * 0.12, '#4A5054');
}

const DOOR_GREY = '#A3A9A7';                        // the belly's pale grey, a step down so the hangar's light does not blow it out

// The nose door's outer face (frames 18 and 20): a red edge down both sides and along the notched
// foot, the registration across the middle and a stencil under it.
function noseFace(bottom) {
  return (pen, w, h) => {
    pen.fillStyle = DOOR_GREY;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = PAL.red;
    pen.lineWidth = w * 0.16;
    pen.lineJoin = 'miter';
    pen.beginPath();
    pen.moveTo(0, -10);
    pen.lineTo(0, h * (1 - bottom));
    pen.lineTo(w / 2, h);
    pen.lineTo(w, h * (1 - bottom));
    pen.lineTo(w, -10);
    pen.stroke();
    pen.fillStyle = PAL.ink;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `700 ${Math.round(w * 0.2)}px ${STENCIL}`;
    pen.fillText('MT-18', w / 2, h * 0.36);
    pen.font = `700 ${Math.round(w * 0.06)}px ${STENCIL}`;
    pen.fillText('OWNER: R. OSTLER', w / 2, h * 0.47);
    pen.fillText('MT-18 TRADING', w / 2, h * 0.52);
    pen.font = `700 ${Math.round(w * 0.05)}px ${STENCIL}`;
    pen.fillText('NOSE GEAR DOOR', w / 2, h * 0.6);
    pen.fillText('KEEP CLEAR', w / 2, h * 0.65);
  };
}

// The shut doors on the skin: seams round each door and a red line along its hinge. `seams` are
// polylines and `hinges` lines, both in uv.
function shutFace(seams, hinges) {
  return (pen, w, h) => {
    pen.fillStyle = PAL.under;
    pen.fillRect(0, 0, w, h);
    const at = ([u, v]) => [u * w, (1 - v) * h];
    const draw = (lines, color, width) => {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      for (const line of lines) {
        pen.beginPath();
        line.forEach((p, i) => (i ? pen.lineTo(...at(p)) : pen.moveTo(...at(p))));
        pen.stroke();
      }
    };
    draw(seams, PAL.ink, 4);
    draw(hinges, PAL.red, 5);
  };
}

function shutMaterial(draw, size) {
  const material = painted(draw, size, { rough: 0.7, metal: 0.1 });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -2;
  return material;
}

///////////////
// The legs
///////////////

// What is in bin `b` put into bin `a` (the chrome parts share the strut's mesh: one draw call fewer a leg).
function join(a, b) {
  for (const k of ['position', 'normal', 'uv']) for (const v of b[k]) a[k].push(v);
}

function noseLeg(g, s, m) {
  const group = leg(g);
  const [, z] = GEAR.nose.at;
  const { r, w, top } = GEAR.nose;
  const [strut, chrome, tyre, hub, lining, face, red] = [bin(), bin(), bin(), bin(), bin(), bin(), bin()];
  // The leg: the cylinder up into the bay, the steering collar under the skin with its two
  // actuators back to the bay's roof, the chromed piston down to the fork and the axle.
  rod(strut, [0, top + 0.12, z], [0, 0.56, z], 0.068, 10);
  rod(strut, [0, top - 0.05, z], [0, top - 0.15, z], 0.1, 10);
  for (const side of [-1, 1]) rod(chrome, [side * 0.09, top - 0.1, z - 0.02], [side * 0.2, below(side * 0.2, z - 0.36, 0) + 0.03, z - 0.36], 0.02, 5);
  rod(chrome, [0, 0.6, z], [0, 0.36, z], 0.046, 10);
  cube(strut, 0.13, 0.1, 0.13, 0, 0.32, z);
  rod(strut, [-(w + 0.09), r, z], [w + 0.09, r, z], 0.03, 6);
  // The torque link on the leg's face, folded forward at its knee.
  bar(strut, [0, 0.58, z + 0.06], [0, 0.47, z + 0.18], 0.034, 0.03);
  bar(strut, [0, 0.47, z + 0.18], [0, 0.35, z + 0.07], 0.034, 0.03);
  // The drag brace back to the bay's roof, and the red flag on its lock pin.
  rod(strut, [0, 0.66, z - 0.05], [0, below(0, NOSE_BAY.z[0] + 0.08, 0) + 0.03, NOSE_BAY.z[0] + 0.08], 0.028, 6);
  cube(red, 0.006, 0.22, 0.045, 0.03, 0.6, z - 0.32);
  // Two taxi lamps on the collar's face, looking ahead.
  for (const side of [-1, 1]) {
    const at = [side * 0.075, top - 0.21, z + 0.07];
    rod(strut, at, [at[0], at[1], at[2] + 0.08], 0.042, 8);
    poly(chrome, Array.from({ length: 8 }, (_, i) => [at[0] + 0.038 * Math.cos((i / 8) * TAU), at[1] + 0.038 * Math.sin((i / 8) * TAU), at[2] + 0.082]), [0, 0, 1]);
  }
  for (const side of [-1, 1]) wheel(tyre, hub, [side * (w / 2 + 0.06), r, z], r, w, 12);

  // The bay's lining, and its doors standing down: the forward door hangs from its hinge across
  // the bay's front, its foot notched to a point, red arms down its sides; the two leaves behind
  // it hang from the bay's sides.
  const [z0, z1] = NOSE_BAY.z;
  const half = NOSE_BAY.half;
  underPlate(lining, [-half - 0.01, half + 0.01], [z0 - 0.01, z1 + 0.01], LINING, 2, 4, () => [0, 0]);
  const hingeY = (x) => below(x, z1, 0.01);
  const low = hingeY(0) - NOSE_DOOR.drop;
  const tip = low - NOSE_DOOR.notch;
  const span = hingeY(half) - tip;
  const door = [[-half, hingeY(-half), z1], [half, hingeY(half), z1], [half, low, z1], [0, tip, z1], [-half, low, z1]];
  slab(face, lining, door, [0, 0, 1], NOSE_DOOR.thick, door.map(([x, y]) => [(x + half) / (2 * half), (y - tip) / span]));
  for (const side of [-1, 1]) {
    bar(red, [side * (half - 0.04), hingeY(side * half) - 0.42, z1 - NOSE_DOOR.thick - 0.02], [side * (half - 0.04), below(side * (half - 0.04), z1 - 0.32, 0.01), z1 - 0.32], 0.04, 0.025, [0, 0, 1]);
    const mid = (z0 + NOSE_DOOR.split) / 2;
    const leafTop = below(side * half, mid, 0.01);
    cube(lining, 0.025, NOSE_DOOR.leaf, NOSE_DOOR.split - z0, side * (half + 0.012), leafTop - NOSE_DOOR.leaf / 2, mid);
    cube(red, 0.031, 0.035, NOSE_DOOR.split - z0 + 0.004, side * (half + 0.012), leafTop - NOSE_DOOR.leaf + 0.017, mid);
  }
  const doorFace = painted(noseFace(NOSE_DOOR.notch / span), [256, 384], { rough: 0.85, metal: 0 });
  join(strut, chrome);
  mesh(group, strut, s.gear);
  mesh(group, tyre, m.tyre);
  mesh(group, hub, m.hub);
  mesh(group, lining, s.bay);
  mesh(group, face, doorFace);
  mesh(group, red, s.red);
  return group;
}

function mainLeg(g, s, m, side, doorFace) {
  const group = leg(g);
  const x = side * GEAR.main.at[0];
  const z = GEAR.main.at[1];
  const { r, w, top } = GEAR.main;
  const [strut, chrome, tyre, hub, lining, face] = [bin(), bin(), bin(), bin(), bin(), bin()];
  // The strut down ahead of the axle to the pivot, the trailing link back from it to the axle,
  // and the oleo from the back of the strut down to the link by the axle.
  const pivot = [x, PIVOT.up, z + PIVOT.ahead];
  const axle = [x, r, z];
  rod(strut, [x, top + 0.12, pivot[2]], [x, 0.94, pivot[2]], 0.1, 12);
  rod(chrome, [x, 0.98, pivot[2]], [x, pivot[1] + 0.04, pivot[2]], 0.072, 10);
  cube(strut, 0.15, 0.13, 0.16, ...pivot);
  bar(strut, pivot, axle, 0.08, 0.1, [0, 0, 1]);
  const foot = [x, pivot[1] + (axle[1] - pivot[1]) * 0.8 + 0.03, pivot[2] + (axle[2] - pivot[2]) * 0.8];
  const knee = [x, (1.14 + foot[1]) / 2 + 0.04, (pivot[2] - 0.1 + foot[2]) / 2];
  rod(strut, [x, 1.14, pivot[2] - 0.1], knee, 0.055, 8);
  rod(chrome, knee, foot, 0.036, 8);
  rod(strut, [x - 0.36, r, z], [x + 0.36, r, z], 0.04, 8);
  // The drag brace ahead, up to the bay's roof.
  rod(strut, [x, 1.0, pivot[2]], [x, below(x, -1.32, 0) + 0.03, -1.32], 0.04, 8);
  for (const k of [-1, 1]) wheel(tyre, hub, [x + k * (w / 2 + 0.06), r, z], r, w, 12);

  // The bay's lining, and its door standing down from its hinge along the bay's outboard edge:
  // longer at the top than the foot, its fore corner cut back further than its aft (frame 21),
  // on hinge brackets, held out by a brace, stiffened inside (frame 19).
  const [bx0, bx1] = MAIN_BAY.x;
  const [z0, z1] = MAIN_BAY.z;
  const xs = side > 0 ? [bx0 - 0.01, bx1 + 0.01] : [-bx1 - 0.01, -bx0 + 0.01];
  underPlate(lining, xs, [z0 + 0.01, z1 - 0.01], LINING, 3, 5, () => [0, 0]);
  const hx = side * (bx1 + 0.01);
  const hingeY = (zz) => below(hx, zz, 0.01);
  const foot0 = Math.min(hingeY(z0), hingeY(z1)) - MAIN_DOOR.drop;
  const door = [[hx, hingeY(z0), z0], [hx, hingeY(z1), z1], [hx, foot0, z1 + MAIN_DOOR.aft], [hx, foot0, z0 - MAIN_DOOR.fore]];
  const long = z0 - z1;
  const tall = hingeY(z1) - foot0;
  // Read from outside, the fore end is on the left of the port door and the right of the starboard.
  const uv = ([, y, zz]) => [side > 0 ? (z0 - zz) / long : (zz - z1) / long, (y - foot0) / tall];
  slab(face, lining, door, [side, 0, 0], MAIN_DOOR.thick, door.map(uv));
  const inner = hx - side * MAIN_DOOR.thick;
  for (const v of [0.3, 0.62]) {
    const y = foot0 + tall * v;
    const fore = z0 - MAIN_DOOR.fore * (1 - v) - 0.05;
    const aft = z1 + MAIN_DOOR.aft * (1 - v) + 0.05;
    bar(lining, [inner - side * 0.02, y, fore], [inner - side * 0.02, y, aft], 0.04, 0.05, [1, 0, 0]);
  }
  for (const zz of [z0 - 0.35, (z0 + z1) / 2, z1 + 0.35]) {
    const y = hingeY(zz);
    bar(strut, [inner - side * 0.05, y + 0.02, zz], [inner - side * 0.05, y - 0.2, zz], 0.1, 0.06, [0, 0, 1]);
  }
  rod(chrome, [inner - side * 0.03, foot0 + tall * 0.62, z1 + 0.55], [side * 3.45, below(side * 3.45, z1 + 0.55, 0) + 0.03, z1 + 0.55], 0.022, 5);
  join(strut, chrome);
  mesh(group, strut, s.gear);
  mesh(group, tyre, m.tyre);
  mesh(group, hub, m.hub);
  mesh(group, lining, s.bay);
  mesh(group, face, doorFace);
  return group;
}

///////////////
// Build
///////////////

export function build(g) {
  const s = hullSurfaces();
  const m = {
    tyre: std('#2A2C2E', { rough: 0.78, metal: 0, flat: false }),
    chrome: std('#DCE2E5', { rough: 0.25, metal: 0.55, flat: false }),
    hub: painted(hubFace, [128, 128], { rough: 0.5, metal: 0.3 }),
  };
  noseLeg(g, s, m);
  const doorFace = painted(mainFace, [1024, 410], { rough: 0.7, metal: 0.1 });
  for (const side of [-1, 1]) mainLeg(g, s, m, side, doorFace);

  // The doors shut, on the skin: hidden under the open bays' lining while the legs are down.
  const half = NOSE_BAY.half;
  const [n0, n1] = NOSE_BAY.z;
  const nv = (z) => (z - n0) / (n1 - n0);
  const split = nv(NOSE_DOOR.split);
  const point = split - NOSE_DOOR.notch / (n1 - n0);
  const noseShut = bin();
  underPlate(noseShut, [-half, half], [n0, n1], SHUT, 2, 4, (x, z) => [(x + half) / (2 * half), nv(z)]);
  const noseSeams = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[0, split], [0.5, point], [1, split]], [[0.5, 0], [0.5, point]]];
  mesh(g, noseShut, shutMaterial(shutFace(noseSeams, [[[0, 1], [1, 1]], [[0, 0], [0, split]], [[1, 0], [1, split]]]), [128, 384]));
  const [bx0, bx1] = MAIN_BAY.x;
  const [z0, z1] = MAIN_BAY.z;
  const long = z0 - z1;
  const mainShut = bin();
  for (const side of [-1, 1]) {
    const xs = side > 0 ? [bx0, bx1] : [-bx1, -bx0];
    underPlate(mainShut, xs, [z0, z1], SHUT, 3, 5, (x, z) => [(Math.abs(x) - bx0) / (bx1 - bx0), (z0 - z) / long]);
  }
  const fore = MAIN_DOOR.fore / long;
  const aft = MAIN_DOOR.aft / long;
  mesh(g, mainShut, shutMaterial(shutFace([[[1, 0], [1, 1], [0, 1 - aft], [0, fore], [1, 0]]], [[[1, 0.02], [1, 0.98]]]), [128, 320]));

  // Chocks ahead of and behind every pair of wheels, left on the berth.
  const chocks = bin();
  for (const toward of [-1, 1]) {
    chock(chocks, 0, GEAR.nose.at[1], GEAR.nose.r, 0.3, toward);
    for (const side of [-1, 1]) chock(chocks, side * GEAR.main.at[0], GEAR.main.at[1], GEAR.main.r, 0.42, toward);
  }
  mesh(ground(g), chocks, std('#E3B522', { rough: 0.8, metal: 0 }));
  return {};
}
