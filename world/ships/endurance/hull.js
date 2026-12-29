// Endurance exterior. The twelve modules and single docking spine follow plan.js. The
// berth, orbit and inspection cameras use the same shells, ports and docked craft.
import { THREE, basic, box, glow, canvasTex } from '../../../storyboard/rig.js';
import { read, hull as model, grounded } from '../hullglb.js';
import { HUB, RING, PLAIN, SPOKE, HUBBOX, AFT_FACE, FORE_FACE, RANGER, RANGERS, LANDERS, SILL, WALKED, round } from './plan.js';
import { outline } from './boarding.js';
import { hash, bin, quad, block, mesh } from './kit.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AXES = [X, Y, Z];

// The hull's own colours, as the ship file paints it: a cold off-white skin, light grey plates,
// charcoal for the hub.
export const PAINT = { hull: '#DFE1E0', plate: '#A9AEB1', dark: '#2E3135', rough: 0.6, metal: 0.05 };
export const ACCENT = '#B8913A';
export { round };

///////////////
// Vectors and heaps
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => times(a, 1 / (Math.hypot(...a) || 1));

// One triangle, wound to face `facing`; one normal for it, or one a corner.
function tri(into, corners, facing, uvs, normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
  const flat = dot(n, facing) >= 0 ? n : times(n, -1);
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : flat));
    into.uv.push(...uvs[k]);
  }
}

// A flat convex polygon, as a fan from its first corner.
function poly(into, corners, facing, uvs) {
  for (let i = 1; i < corners.length - 1; i += 1) tri(into, [corners[0], corners[i], corners[i + 1]], facing, [uvs[0], uvs[i], uvs[i + 1]]);
}

// Two axes square to `axis`.
function basis(axis) {
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  return [side, cross(side, axis)];
}

// A round drum from a to b, radius rA at a and rB at b, mapped in metres (round it and along it).
// `inward` faces it into its own middle (the inside of a bell); `caps` closes it at 'a' and 'b'.
function drum(into, a, b, rA, rB, { sides = 16, inward = false, caps = [], sheet = false } = {}) {
  const axis = unit(sub(b, a));
  const [side, up] = basis(axis);
  const long = Math.hypot(...sub(b, a));
  const way = (t) => add(times(side, Math.cos(t)), times(up, Math.sin(t)));
  const wallNormal = (t) => times(unit(sub(times(way(t), long), times(axis, rB - rA))), inward ? -1 : 1);
  const girth = (rA + rB) * Math.PI;
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const [n0, n1] = [wallNormal(t0), wallNormal(t1)];
    const corners = [add(a, times(way(t0), rA)), add(b, times(way(t0), rB)), add(b, times(way(t1), rB)), add(a, times(way(t1), rA))];
    const u0 = (k / sides) * (sheet ? 1 : girth);
    const u1 = ((k + 1) / sides) * (sheet ? 1 : girth);
    const v1 = sheet ? 1 : long;
    const uvs = [[u0, 0], [u0, v1], [u1, v1], [u1, 0]];
    const facing = unit(add(n0, n1));
    tri(into, [corners[0], corners[1], corners[2]], facing, [uvs[0], uvs[1], uvs[2]], [n0, n0, n1]);
    tri(into, [corners[0], corners[2], corners[3]], facing, [uvs[0], uvs[2], uvs[3]], [n0, n1, n1]);
  }
  for (const end of caps) disc(into, end === 'a' ? a : b, end === 'a' ? times(axis, -1) : axis, end === 'a' ? rA : rB, sides);
}

// A round disc about `c` facing `n`, its map taken from the square `rect` [u0, v0, u1, v1] of the
// sheet, or in metres.
function disc(into, c, n, r, sides = 16, rect = null) {
  const [side, up] = basis(n);
  const uvOf = (cos, sin) => (rect ? [(rect[0] + rect[2]) / 2 + ((rect[2] - rect[0]) / 2) * cos, (rect[1] + rect[3]) / 2 + ((rect[3] - rect[1]) / 2) * sin] : [cos * r, sin * r]);
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const p0 = add(c, add(times(side, Math.cos(t0) * r), times(up, Math.sin(t0) * r)));
    const p1 = add(c, add(times(side, Math.cos(t1) * r), times(up, Math.sin(t1) * r)));
    tri(into, [c, p0, p1], n, [uvOf(0, 0), uvOf(Math.cos(t0), Math.sin(t0)), uvOf(Math.cos(t1), Math.sin(t1))]);
  }
}

// A flat ring about `c` facing `n`, from radius r0 out to r1.
function annulus(into, c, n, r0, r1, sides = 16) {
  const [side, up] = basis(n);
  const at = (t, r) => add(c, add(times(side, Math.cos(t) * r), times(up, Math.sin(t) * r)));
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    quad(into, [at(t0, r0), at(t0, r1), at(t1, r1), at(t1, r0)], n);
  }
}

// A box about `c` on three axes with its eight corners cut off `cut` deep: the angular, faceted
// pieces of the hub (08, 09). Mapped in metres on each face.
function faceted(into, c, axes, half, cut, facets = null) {
  const [u, v, w] = axes.map(unit);
  const point = (p) => add(c, add(times(u, p[0]), add(times(v, p[1]), times(w, p[2]))));
  const uvOf = (p, i) => {
    const [j, k] = [0, 1, 2].filter((d) => d !== i);
    return [p[j], p[k]];
  };
  for (let i = 0; i < 3; i += 1) {
    const [j, k] = [0, 1, 2].filter((d) => d !== i);
    for (const s of [-1, 1]) {
      const ring = [];
      for (const [cj, ck] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        // Each corner of the face gives two points, cut back along its two edges.
        const corner = (dj, dk) => {
          const p = [0, 0, 0];
          p[i] = s * half[i];
          p[j] = cj * (half[j] - dj);
          p[k] = ck * (half[k] - dk);
          return p;
        };
        const first = cj * ck > 0 ? corner(0, cut) : corner(cut, 0);
        const second = cj * ck > 0 ? corner(cut, 0) : corner(0, cut);
        ring.push(first, second);
      }
      const facing = [0, 0, 0];
      facing[i] = s;
      const outer = sub(point(facing), c);
      if (!facets || i !== 2) {
        poly(into, ring.map(point), outer, ring.map((p) => uvOf(p, i)));
        continue;
      }
      const peak = [half[0] * -0.12, half[1] * 0.19, s * (half[2] + 0.16)];
      for (let k = 0; k < ring.length; k += 1) {
        const patch = [peak, ring[k], ring[(k + 1) % ring.length]];
        tri(facets[k % facets.length], patch.map(point), outer, patch.map((p) => uvOf(p, i)));
      }
    }
  }
  for (const su of [-1, 1]) for (const sv of [-1, 1]) for (const sw of [-1, 1]) {
    const s = [su, sv, sw];
    const corners = [0, 1, 2].map((i) => s.map((x, d) => x * (half[d] - (d === i ? cut : 0))));
    tri(facets ? facets[(su + sv + sw + 3) % facets.length] : into, corners.map(point),
      sub(point(s.map((x, d) => x * half[d])), c), corners.map((p) => [p[0] + p[2], p[1]]));
  }
}

// A raised tray on a face: its top at `lift`, placed by `place(x, y, lift)` and mapped by `uvAt(x,
// y)` over [x0, x1] by [y0, y1], and the four sides down to the face.
function tray(into, place, uvAt, n, [x0, x1], [y0, y1], lift) {
  const top = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  poly(into, top.map(([x, y]) => place(x, y, lift)), n, top.map(([x, y]) => uvAt(x, y)));
  const middle = place((x0 + x1) / 2, (y0 + y1) / 2, lift);
  for (let i = 0; i < 4; i += 1) {
    const [p, q] = [top[i], top[(i + 1) % 4]];
    const out = sub(place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, lift), middle);
    quad(into, [place(...p, 0), place(...q, 0), place(...q, lift), place(...p, lift)], out, [uvAt(...p), uvAt(...q), uvAt(...q), uvAt(...p)]);
  }
}

///////////////
// The skins: canvases, normal maps and materials
///////////////

// One sheet of a module's skin, AW by AH metres, every face of the module laid out on it at its own
// size, the long side out from the hub along the sheet's width (so its ribbing runs square to it,
// 11): the fore face (also the aft), the sides, the outer end, a chamfer and the inner end.
const AW = 4.0;
const AH = 10.0;
const PPM = 176;
const CL = RING.chamfer * Math.SQRT2;  // the chamfer's slope, across
function sheetOf(plain) {
  const W = plain ? RING.plainWide : RING.wide;
  const D = plain ? RING.plainDeep : RING.deep;
  const c = RING.chamfer;
  const fore = 0;
  const side = W;
  const outer = W + D;
  const chamf = outer + D - 2 * c;
  const inner = chamf + CL;
  return { W, D, plain, y: { fore, side, outer, chamf, inner } };
}
const SHEETS = { striped: sheetOf(false), plain: sheetOf(true) };

// A pen in metres on a sheet: x across, y up from its foot.
function metres(pen, h, ppm) {
  const X = (x) => x * ppm;
  const Y = (y) => h - y * ppm;
  return {
    rect(x0, y0, x1, y1, colour) {
      pen.fillStyle = colour;
      pen.fillRect(X(Math.min(x0, x1)), Y(Math.max(y0, y1)), Math.abs(x1 - x0) * ppm, Math.abs(y1 - y0) * ppm);
    },
    line(x0, y0, x1, y1, colour, width = 1) {
      pen.strokeStyle = colour;
      pen.lineWidth = width;
      pen.beginPath();
      pen.moveTo(X(x0), Y(y0));
      pen.lineTo(X(x1), Y(y1));
      pen.stroke();
    },
    shape(points, colour, rounding = 0) {
      pen.fillStyle = colour;
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(X(x), Y(y)) : pen.moveTo(X(x), Y(y))));
      pen.closePath();
      if (rounding) {
        pen.lineJoin = 'round';
        pen.lineWidth = rounding * ppm;
        pen.strokeStyle = colour;
        pen.stroke();
      }
      pen.fill();
    },
    dot(x, y, r, colour) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.arc(X(x), Y(y), r * ppm, 0, TAU);
      pen.fill();
    },
  };
}

const SKIN = '#DAD3C4';    // the modules' warm off-white
const SEAM = '#9F988A';    // a panel seam
const GLASS = '#0C1216';   // a window's dark glass
const LIT = '#37769D';     // the blue light inside a window (11)
const STRIP = '#717B80';   // the frame of the double strip (01)
const PANE = '#AAB6B8';    // its grey panels
const SIDE_ACCESS = 0.96;  // axial clearance between the access panels and the window band

function edgeWear(s, x0, y0, x1, y1, seed, colour = '#969FA1') {
  for (let i = 0; i < 17; i += 1) {
    const u = x0 + (x1 - x0) * hash(seed + i * 7);
    const v = y0 + (y1 - y0) * hash(seed + i * 13);
    s.line(u, v, u + 0.013 + 0.045 * hash(i + seed), v, colour, 0.7);
  }
}

function sideWindows(D) {
  const high = D - 0.14;
  const low = high - 0.41;
  return [
    [[3.23, low + 0.02], [3.17, high], [2.96, high - 0.01], [2.95, low + 0.04]],
    [[3.19, low - 0.06], [2.95, low - 0.09], [3.15, low - 0.39], [3.24, low - 0.24]],
    [[2.83, high - 0.02], [2.36, high], [2.44, high - 0.14], [2.8, low + 0.02]],
    [[2.63, low - 0.05], [2.13, high - 0.23], [2.08, low - 0.2], [2.50, low - 0.22]],
    [[1.72, high], [1.28, high - 0.01], [1.25, low + 0.04], [1.68, low + 0.22]],
    [[1.80, low - 0.21], [1.54, high - 0.28], [1.33, low - 0.04], [1.4, low - 0.2]],
    [[1.07, high - 0.10], [0.77, low + 0.08], [1.08, low + 0.06]],
    [[1.10, low - 0.06], [0.83, low - 0.06], [0.83, low - 0.33], [1.10, low - 0.2]],
  ];
}

// The ribbing gives way to the smooth raised access panels and the inset window gaskets.
function skinRelief({ W, D, plain, y }) {
  return (pen, width, height) => {
    const s = metres(pen, height, PPM);
    for (let x = 0; x < width; x += 1) {
      const tint = Math.round(145 + 11 * Math.cos(((x + 0.5) / PPM) * 57 * TAU));
      pen.fillStyle = `rgb(${tint} ${tint} ${tint})`;
      pen.fillRect(x, 0, 1, height);
    }
    if (!plain) {
      for (const v of [W / 2 - 0.42, W / 2 + 0.42]) {
        s.rect(0.5, v - 0.31, 3.3, v + 0.31, '#888888');
        for (let i = 0; i < 11; i += 1) {
          const x = 0.58 + i * 0.247;
          for (const dv of [-0.26, 0.01]) s.rect(x, v + dv, x + 0.215, v + dv + 0.25, '#A6A6A6');
        }
      }
    }
    for (let i = 0; i < 4; i += 1) {
      const x = 0.73 + i * 0.605;
      s.rect(x + 0.02, y.side + 0.217, x + 0.59, y.side + D - SIDE_ACCESS - 0.016, '#B1B1B1');
    }
    for (const pane of sideWindows(D)) {
      const points = pane.map(([x, v]) => [x, v + y.side]);
      s.shape(points, '#ACACAC', 0.113);
      s.shape(points, '#777777', 0.072);
      s.shape(points, '#5E5E5E', 0.039);
      s.shape(points, '#444444', 0.012);
    }
  };
}

// Seams over a face: a border, and a line across every `step` metres along it.
function seams(s, x0, y0, x1, y1, step, colour = SEAM) {
  s.line(x0 + 0.04, y0 + 0.04, x1 - 0.04, y0 + 0.04, colour, 1.2);
  s.line(x0 + 0.04, y1 - 0.04, x1 - 0.04, y1 - 0.04, colour, 1.2);
  for (let x = x0 + step; x < x1 - 0.1; x += step) s.line(x, y0 + 0.04, x, y1 - 0.04, colour, 1);
}

// A module's skin sheet, and the light of its windows on a sheet of its own (`lit`).
function skinSheet(kind, lit) {
  const { W, D, plain, y } = kind;
  const c = RING.chamfer;
  return (pen, w, h) => {
    const s = metres(pen, h, PPM);
    s.rect(0, 0, AW, AH, lit ? '#000000' : SKIN);
    // The fore face: the long double strip of grey panels, with a few small dark squares at its
    // inner end (01); the plain modules plain, a hatch outline and two small fittings.
    const L = RING.ro - RING.ri - c;
    if (!lit) {
      seams(s, 0, y.fore, L, y.fore + W, 0.86);
      if (!plain) {
        for (const v of [W / 2 - 0.42, W / 2 + 0.42]) {
          s.rect(0.5, y.fore + v - 0.31, 3.3, y.fore + v + 0.31, STRIP);
          for (let i = 0; i < 11; i += 1) {
            const x = 0.58 + i * 0.247;
            for (const dv of [-0.26, 0.01]) s.rect(x, y.fore + v + dv, x + 0.215, y.fore + v + dv + 0.25, i % 4 === 3 ? '#9FAAB0' : PANE);
          }
        }
        for (const [x, v] of [[0.14, 0.55], [0.14, W - 0.75], [0.36, 0.55], [0.14, W / 2 - 0.1]]) s.rect(x, y.fore + v, x + 0.16, y.fore + v + 0.16, '#22272B');
      } else {
        s.rect(0.9, y.fore + 0.5, 2.6, y.fore + W - 0.5, '#BEBDB5');
        s.rect(0.95, y.fore + 0.55, 2.55, y.fore + W - 0.55, SKIN);
        s.rect(0.2, y.fore + W / 2 - 0.12, 0.44, y.fore + W / 2 + 0.12, '#8F9599');
        s.dot(3.1, y.fore + W / 2, 0.09, '#8F9599');
      }
    }
    // The sides as 11 shows one: two triangular windows at the chamfered (outer) end, a row of eight
    // rounded trapezoid windows lit blue along the top, under them a smooth band of four hinged
    // panels with handles, a grey square inset at the inner end.
    const top = y.side + D;
    const windows = sideWindows(D).map((pane) => pane.map(([x, v]) => [x, v + y.side]));
    if (!lit) {
      seams(s, 0, y.side, AW, top, 0.72);
      s.rect(0.11, y.side + 0.22, 0.63, top - 0.3, '#8F989C');
      s.rect(0.15, y.side + 0.27, 0.59, top - 0.35, '#B7C0C3');
      s.rect(0.23, top - 0.61, 0.47, top - 0.47, '#5E686E');
      for (let i = 0; i < 3; i += 1) s.dot(0.23 + i * 0.1, top - 0.76, 0.023, '#565F64');
      for (const v of [y.side + 0.30, top - 0.99]) s.line(0.16, v, 0.59, v, '#7C8589', 1.65);
      const [b0, b1] = [y.side + 0.20, top - SIDE_ACCESS];
      s.rect(0.73, b0, 3.15, b1, '#8D969B');
      for (let i = 0; i < 4; i += 1) {
        const x = 0.73 + i * 0.605;
        s.rect(x + 0.02, b0 + 0.017, x + 0.59, b1 - 0.016, i % 3 ? '#D6D4CC' : '#C7C8C3');
        s.rect(x + 0.24, (b0 + b1) / 2 - 0.09, x + 0.33, (b0 + b1) / 2 + 0.09, '#404A50');
        s.line(x + 0.32, (b0 + b1) / 2 - 0.08, x + 0.32, (b0 + b1) / 2 + 0.08, '#AAB2B7', 2.2);
        for (const yy of [b0 + 0.08, b1 - 0.08]) {
          s.rect(x + 0.02, yy - 0.022, x + 0.12, yy + 0.022, '#737E85');
          s.line(x + 0.025, yy + 0.021, x + 0.11, yy + 0.021, '#DCE1E2', 1);
        }
        s.dot(x + 0.28, b1 - 0.16, 0.016, '#6D787F');
        s.dot(x + 0.28, b0 + 0.16, 0.016, '#6D787F');
      }
      for (const points of windows) {
        s.shape(points, '#B2B4AB', 0.113);
        s.shape(points, '#586267', 0.072);
        s.shape(points.map(([x, v]) => [x + 0.006, v - 0.011]), GLASS, 0.022);
        for (let i = 1; i < points.length; i += 1) {
          const [a, b] = [points[i - 1], points[i]];
          if (a[1] > b[1]) s.line(a[0] - 0.009, a[1] + 0.009, b[0] - 0.009, b[1] + 0.009, '#829195', 1.6);
        }
      }
      edgeWear(s, 0.13, y.side + 0.09, 3.45, top - 0.08, 19);
    }
    if (!plain) for (const i of [0, 2, 4, 6]) {
      const points = windows[i];
      const centre = points.reduce(([u, v], p) => [u + p[0] / points.length, v + p[1] / points.length], [0, 0]);
      const gleam = points.map(([x, v]) => [centre[0] + (x - centre[0]) * 0.51, centre[1] + (v - centre[1]) * 0.22 - 0.045]);
      s.shape(gleam, lit ? '#153345' : LIT, 0.016);
    }
    if (lit) return;
    // The outer end, the chamfers and the inner end: plates, a small hatch, dark fittings.
    seams(s, 0, y.outer, W, y.outer + D - 2 * c, 0.65);
    s.rect(W / 2 - 0.25, y.outer + 0.12, W / 2 + 0.25, y.outer + D - 2 * c - 0.12, '#B9C0C4');
    for (const u of [0.18, 0.32, W - 0.32, W - 0.18]) s.line(u, y.outer + 0.06, u, y.outer + D - 2 * c - 0.06, '#879397', 1.2);
    seams(s, 0, y.chamf, W, y.chamf + CL, 0.5);
    for (const u of [0.37, W - 0.37]) {
      const direction = Math.sign(W / 2 - u);
      const pane = [[u, y.chamf + 0.19], [u + direction * 0.26, y.chamf + 0.28], [u, y.chamf + 0.49]];
      s.shape(pane, '#647077', 0.066);
      s.shape(pane, GLASS, 0.021);
    }
    s.rect(0, y.inner, W, y.inner + D, '#BABEC0');
    seams(s, 0, y.inner, W, y.inner + D, 0.5, '#8E9497');
    s.dot(W / 2, y.inner + D / 2, 0.38, '#788287');
    s.dot(W / 2, y.inner + D / 2, 0.29, '#485158');
    edgeWear(s, 0.04, y.inner + 0.09, W - 0.07, y.inner + D - 0.08, 184);
    if (!plain) {
      for (const y0 of [0.46, W - 0.58]) {
        s.rect(3.34, y.fore + y0, 3.44, y.fore + y0 + 0.12, '#647279');
        s.line(0.44, y.fore + y0 - 0.04, 3.38, y.fore + y0 - 0.04, '#818D92', 1);
      }
    }
    edgeWear(s, 0.07, y.fore + 0.07, L - 0.08, y.fore + W - 0.08, 41);
  };
}

// The ribbing, as a normal map: `count` ribs across one repeat, each a rounded rise.
function ribs(count = 2, size = 32, rise = 0.55) {
  const data = new Uint8Array(size * 4 * 4);
  for (let i = 0; i < size; i += 1) {
    const slope = Math.cos(((i + 0.5) / size) * count * TAU) * rise;
    const l = Math.hypot(slope, 1);
    for (let r = 0; r < 4; r += 1) {
      const k = (r * size + i) * 4;
      data[k] = Math.round((0.5 - slope / l / 2) * 255);
      data[k + 1] = 128;
      data[k + 2] = Math.round((0.5 + 0.5 / l) * 255);
      data[k + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, size, 4);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

// A sheet of dimpled scale plating (15): staggered rows of round dished scales, lit from above.
function scales(pen, w, h) {
  pen.fillStyle = '#9A9EA1';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  const r = w / n / 2;
  for (let row = -1; row <= n * 1.2 + 1; row += 1) {
    for (let col = -1; col <= n; col += 1) {
      const cx = (col + (row % 2 ? 0.5 : 0)) * 2 * r + r;
      const cy = row * r * 1.7;
      const dish = pen.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 0.95);
      dish.addColorStop(0, '#5C6064');
      dish.addColorStop(0.7, '#8E9295');
      dish.addColorStop(1, '#C3C6C8');
      pen.fillStyle = dish;
      pen.beginPath();
      pen.arc(cx, cy, r * 0.92, 0, TAU);
      pen.fill();
    }
  }
}

// A metre of plating in near white, for a material to tint: rows of rectangular plates of a
// little different shades, dark seams between them and a few rivets (07, 13).
function plates(pen, w, h) {
  const k = w / 256;
  pen.fillStyle = '#DADADA';
  pen.fillRect(0, 0, w, h);
  const rows = [0, 40, 92, 128, 176, 216, 256];
  for (let r = 0; r < rows.length - 1; r += 1) {
    let x = 0;
    let i = 0;
    while (x < 256) {
      const wide = 34 + Math.floor(hash(r * 31 + i * 7 + 3) * 60);
      const shade = 211 + Math.floor(hash(r * 17 + i * 13 + 5) * 18);
      pen.fillStyle = `rgb(${shade}, ${shade}, ${shade + 2})`;
      pen.fillRect(x * k + k, rows[r] * k + k, (wide - 2) * k, (rows[r + 1] - rows[r] - 2) * k);
      pen.fillStyle = '#B1B9BE';
      pen.fillRect(x * k, rows[r] * k + k, k, (rows[r + 1] - rows[r] - 2) * k);
      pen.fillStyle = '#F0F1F2';
      pen.fillRect(x * k + k, rows[r] * k + k, (wide - 2) * k, k);
      if (hash(r * 5 + i * 3 + 11) > 0.6) {
        pen.fillStyle = 'rgba(70, 72, 76, 0.55)';
        pen.fillRect((x + 6) * k, (rows[r] + 6) * k, 10 * k, 5 * k);
      }
      x += wide;
      i += 1;
    }
  }
  pen.fillStyle = 'rgba(60, 62, 66, 0.5)';
  for (let i = 0; i < 40; i += 1) pen.fillRect(hash(i + 71) * w, hash(i + 91) * h, 2 * k, 2 * k);
}

// Three round fittings side by side, for the joints' ends and the hub's ports: a ring of square
// cells round a centre (06), hexagon cells (07), and a spoked wheel (14).
function fittings(pen, w, h) {
  const r = h / 2;
  pen.fillStyle = '#C9CCCB';
  pen.fillRect(0, 0, w, h);
  const ring = (cx, rad, colour, width) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(cx, r, rad, 0, TAU);
    pen.stroke();
  };
  // The ring of cells.
  let cx = r;
  ring(cx, r * 0.92, '#7E8487', r * 0.12);
  pen.fillStyle = '#25292C';
  for (let i = 0; i < 16; i += 1) {
    const a0 = (i / 16) * TAU + 0.05;
    const a1 = ((i + 1) / 16) * TAU - 0.05;
    pen.beginPath();
    pen.arc(cx, r, r * 0.78, a0, a1);
    pen.arc(cx, r, r * 0.5, a1, a0, true);
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#9DA2A5';
  pen.beginPath();
  pen.arc(cx, r, r * 0.36, 0, TAU);
  pen.fill();
  ring(cx, r * 0.2, '#3C4144', r * 0.06);
  // The hexagon cells.
  cx = 3 * r;
  ring(cx, r * 0.92, '#7E8487', r * 0.12);
  pen.fillStyle = '#25292C';
  const hex = r * 0.2;
  for (let q = -3; q <= 3; q += 1) {
    for (let s = -3; s <= 3; s += 1) {
      const x = cx + q * hex * 1.75 + (s % 2 ? hex * 0.875 : 0);
      const y = r + s * hex * 1.52;
      if (Math.hypot(x - cx, y - r) > r * 0.7) continue;
      pen.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * TAU + Math.PI / 6;
        const px = x + Math.cos(a) * hex * 0.78;
        const py = y + Math.sin(a) * hex * 0.78;
        if (k) pen.lineTo(px, py);
        else pen.moveTo(px, py);
      }
      pen.closePath();
      pen.fill();
    }
  }
  // The spoked wheel.
  cx = 5 * r;
  pen.fillStyle = '#2B2F32';
  pen.beginPath();
  pen.arc(cx, r, r * 0.8, 0, TAU);
  pen.fill();
  ring(cx, r * 0.86, '#8A9093', r * 0.14);
  ring(cx, r * 0.55, '#8A9093', r * 0.06);
  pen.strokeStyle = '#8A9093';
  pen.lineWidth = r * 0.07;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.18, r + Math.sin(a) * r * 0.18);
    pen.lineTo(cx + Math.cos(a) * r * 0.8, r + Math.sin(a) * r * 0.8);
    pen.stroke();
  }
  pen.fillStyle = '#A3A8AB';
  pen.beginPath();
  pen.arc(cx, r, r * 0.18, 0, TAU);
  pen.fill();
}

// A row of tiny stencilled marks, `n` glyphs from [x, y], `size` pixels high: small enough to stay
// inside the plate they are on.
function stencil(pen, x, y, n, size, colour = '#2A2D30') {
  pen.fillStyle = colour;
  const stroke = Math.max(1, size * 0.18);
  for (let i = 0; i < n; i += 1) {
    const left = x + i * size * 0.85;
    const wide = size * (0.45 + 0.3 * hash(x + i * 3.1));
    pen.fillRect(left, y, stroke, size);
    pen.fillRect(left, y, wide, stroke);
    if (hash(i + y) > 0.4) pen.fillRect(left, y + size - stroke, wide, stroke);
    if (hash(i + x) > 0.5) pen.fillRect(left + wide - stroke, y, stroke, size);
  }
}

function sleeve(pen, w, h) {
  pen.fillStyle = '#797F83';
  pen.fillRect(0, 0, w, h);
  for (let panel = 0; panel < 12; panel += 1) {
    const x = w * panel / 12;
    const wide = w / 12;
    const top = h * (0.08 + (panel % 4) * 0.12);
    const end = h * (0.90 - (panel % 3) * 0.1);
    pen.fillStyle = '#4D565B';
    pen.fillRect(x + 2, top, wide - 4, end - top);
    for (let rib = 0; rib < 12; rib += 1) {
      const step = (wide - 5) / 12;
      const edge = x + 3 + rib * step;
      const shade = pen.createLinearGradient(edge, 0, edge + step, 0);
      shade.addColorStop(0, '#42494E');
      shade.addColorStop(0.38, '#A5ADB0');
      shade.addColorStop(0.65, '#808A8D');
      shade.addColorStop(1, '#52595C');
      pen.fillStyle = shade;
      pen.fillRect(edge, top + 1, step - 0.45, end - top - 2);
    }
  }
  pen.fillStyle = '#A5ABAC';
  pen.fillRect(0, h - 3, w, 2);
  pen.fillStyle = '#41484D';
  pen.fillRect(0, 3, w, 3);
}

function sternBand(pen, w, h) {
  pen.fillStyle = '#434E55';
  pen.fillRect(0, 0, w, h);
  const count = 43;
  for (let i = 0; i < count; i += 1) {
    const x = i * w / count;
    pen.fillStyle = i % 5 === 0 ? '#A6ADB0' : '#66747B';
    pen.fillRect(x + 1, 3, w / count - 2, h - 6);
    pen.fillStyle = '#BCC3C4';
    pen.fillRect(x + 1, 6, 1, h - 13);
    pen.fillStyle = '#323D43';
    pen.fillRect(x + 3, h - 22, w / count - 4, 3);
  }
  pen.fillStyle = '#939CA0';
  pen.fillRect(0, 2, w, 2);
  pen.fillRect(0, h - 4, w, 2);
}

function glassFinish(pen, w, h) {
  const reflection = pen.createLinearGradient(0, h, w, 0);
  reflection.addColorStop(0, '#05090D');
  reflection.addColorStop(0.28, '#11222C');
  reflection.addColorStop(0.40, '#233943');
  reflection.addColorStop(0.43, '#131D24');
  reflection.addColorStop(0.82, '#080F15');
  reflection.addColorStop(1, '#243843');
  pen.fillStyle = reflection;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#344D57';
  pen.fillRect(0, 3, w, 1);
  pen.fillRect(0, h - 4, w, 1);
}

function thrusterFace(pen, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const shine = pen.createRadialGradient(cx, cy, w * 0.09, cx, cy, w * 0.5);
  shine.addColorStop(0, '#FFFFFF');
  shine.addColorStop(0.42, '#FFF8EF');
  shine.addColorStop(0.71, '#F1E8F2');
  shine.addColorStop(1, '#B5AAC8');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(108,95,145,0.12)';
  for (let n = 5; n < 11; n += 1) {
    pen.beginPath();
    pen.arc(cx, cy, n * w / 24, 0, TAU);
    pen.stroke();
  }
}

function thrusterBell(pen, w, h) {
  const heat = pen.createLinearGradient(0, 0, 0, h);
  heat.addColorStop(0, '#E8E2F6');
  heat.addColorStop(0.28, '#D2CEE6');
  heat.addColorStop(0.58, '#9E9EBB');
  heat.addColorStop(0.82, '#595C78');
  heat.addColorStop(1, '#3E4157');
  pen.fillStyle = heat;
  pen.fillRect(0, 0, w, h);
  const spill = pen.createLinearGradient(0, 0, w, 0);
  spill.addColorStop(0, 'rgba(23,36,56,0.19)');
  spill.addColorStop(0.20, 'rgba(202,228,250,0.15)');
  spill.addColorStop(0.55, 'rgba(211,200,246,0.03)');
  spill.addColorStop(1, 'rgba(23,36,56,0.19)');
  pen.fillStyle = spill;
  pen.fillRect(0, 0, w, h);
}

// A small US flag, as on the module's panel band (11).
function flag(pen, w, h) {
  for (let i = 0; i < 13; i += 1) {
    pen.fillStyle = i % 2 ? '#F2F2EE' : '#B4232F';
    pen.fillRect(0, (i * h) / 13, w, h / 13 + 1);
  }
  pen.fillStyle = '#28356E';
  pen.fillRect(0, 0, w * 0.42, (h * 7) / 13);
  pen.fillStyle = '#F2F2EE';
  for (let r = 0; r < 5; r += 1) for (let c = 0; c < 6; c += 1) pen.fillRect(w * (0.03 + c * 0.065), h * (0.04 + r * 0.1), Math.max(1, w * 0.02), Math.max(1, w * 0.02));
}

// The textures, made once and shared by every hull built (the berth's, the orbit's, the run's).
let MADE = null;
function sheets() {
  if (MADE) return MADE;
  const shared = (texture) => {
    texture.userData.shared = true;
    return texture;
  };
  const tex = (w, h, draw, repeat = false) => {
    const t = canvasTex(w, h, draw);
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return shared(t);
  };
  const relief = (sheet) => {
    const map = tex(AW * PPM, AH * PPM, skinRelief(sheet));
    map.colorSpace = THREE.NoColorSpace;
    return map;
  };
  const panelRibs = shared(ribs(2, 32, 0.34));
  panelRibs.repeat.set(27, 1);
  MADE = {
    striped: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.striped, false)),
    stripedLit: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.striped, true)),
    plain: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.plain, false)),
    plainLit: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.plain, true)),
    stripedRelief: relief(SHEETS.striped),
    plainRelief: relief(SHEETS.plain),
    panelRibs,
    plates: tex(512, 512, plates, true),
    scales: tex(256, 256, scales, true),
    fittings: tex(384, 128, fittings),
    ranger: tex(Math.round(CRAFT_SHEET.length * 210), Math.round(CRAFT_SHEET.y * 210), rangerSkin),
    stern: tex(512, 96, sternBand),
    collar: tex(1024, 128, sleeve),
    glass: tex(128, 96, glassFinish),
    nozzle: tex(128, 128, thrusterFace),
    bell: tex(64, 128, thrusterBell),
    flag: tex(96, 52, flag),
  };
  return MADE;
}

// The hull's materials, made for each hull built; their textures are shared.
function materials() {
  const T = sheets();
  const lit = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.05, ...o.more });
  const skin = (map, bumpMap, emissiveMap) => lit('#FFFFFF', {
    rough: 0.67, more: { map, bumpMap, bumpScale: 0.065, emissiveMap, emissive: '#A7C5D7' },
  });
  const glazing = (colour, intensity) => lit(colour, { rough: 0.27, metal: 0.38, more: { map: T.glass, emissive: colour, emissiveMap: T.glass, emissiveIntensity: intensity } });
  const nozzle = basic('#1E1F24', { fog: false });
  nozzle.map = T.nozzle;
  const bell = basic('#252831', { fog: false });
  bell.map = T.bell;
  return {
    striped: skin(T.striped, T.stripedRelief, T.stripedLit),
    plain: skin(T.plain, T.plainRelief, T.plainLit),
    white: lit('#E5E1D6', { rough: 0.6, more: { map: T.plates } }),
    grey: lit('#A2A7AA', { rough: 0.55, metal: 0.15 }),
    dark: lit('#343D44', { rough: 0.7, metal: 0.2 }),
    charcoal: lit('#505A61', { rough: 0.72, metal: 0.2, more: { map: T.plates } }),
    scales: lit('#858D91', { rough: 0.67, metal: 0.15, more: { map: T.scales, bumpMap: T.scales, bumpScale: 0.06 } }),
    pod: lit('#75848C', { rough: 0.62, metal: 0.15, more: { map: T.plates } }),
    ribs: T.panelRibs,
    darkRibbed: lit('#55595E', { rough: 0.55, metal: 0.3, more: { normalMap: T.panelRibs, normalScale: new THREE.Vector2(0.6, 0.6) } }),
    fittings: lit('#FFFFFF', { rough: 0.6, more: { map: T.fittings } }),
    rangerBody: lit('#454E55', { rough: 0.65, metal: 0.1, more: { map: T.plates } }),
    chineEdge: lit('#647581', { rough: 0.54, metal: 0.27, more: { map: T.plates } }),
    rangerTop: lit('#C6C3B9', { rough: 0.65, metal: 0.08, more: { map: T.ranger } }),
    stern: lit('#A8B1B4', { rough: 0.63, metal: 0.16, more: { map: T.stern } }),
    collar: lit('#CBD0D1', { rough: 0.62, metal: 0.2, more: { map: T.collar, normalMap: T.panelRibs, normalScale: new THREE.Vector2(0.75, 0.75) } }),
    gasket: lit('#242E36', { rough: 0.76 }),
    reveal: lit('#566773', { rough: 0.56, metal: 0.28 }),
    rangerGlass: glazing('#748A99', 0.70),
    litGlass: glazing('#81D5E7', 1.65),
    moduleGlass: glazing('#7595A1', 0.56),
    flag: lit('#FFFFFF', { rough: 0.7, more: { map: T.flag } }),
    nozzle,
    bell,
    rangerNozzle: basic('#16171B', { fog: false }),
    lamp: basic('#FF3B30', { fog: false }),
  };
}

///////////////
// The ring (01, 02, 03, 06, 07, 11)
///////////////

// Module k's frame: `deg` round from the bottom of the wheel, its radial and tangent axes, and a point
// `u` along the ring, `r` out from the hub and `w` fore of the ring's plane.
function frame(deg, cant = 0) {
  const t = deg * DEG;
  const out = [Math.sin(t), -Math.cos(t), 0];
  const along = [Math.cos(t), Math.sin(t), 0];
  const c = Math.cos(cant * DEG);
  const s = Math.sin(cant * DEG);
  const at = (u, r, w = 0) => {
    const radial = RING.joint + (r - RING.joint) * c - w * s;
    const axial = (r - RING.joint) * s + w * c;
    return add(HUB, add(times(out, radial), add(times(along, u), times(Z, axial))));
  };
  return { out: add(times(out, c), times(Z, s)), along, z: sub(times(Z, c), times(out, s)), at };
}

const CANT = [0, 3, -2, 0, 4, -2, 0, 2.5, -4, 0, 2, -2.5];
const BREAK_MODULE = 4;
const BREAK_DEGREES = BREAK_MODULE * 30;

function moduleGlazing(heaps, skin, side, windows, at, facing, uv) {
  flatWithHoles(skin, side, windows, at, facing, uv);
  for (const pane of windows) {
    const mouth = pane.map(([x, v]) => at(x, v));
    const glass = pane.map(([x, v]) => at(x, v, -0.065));
    const centre = glass.reduce((sum, p) => add(sum, times(p, 1 / pane.length)), [0, 0, 0]);
    for (let i = 0; i < mouth.length; i += 1) {
      const j = (i + 1) % mouth.length;
      const inward = sub(centre, times(add(glass[i], glass[j]), 0.5));
      quad(heaps.reveal, [mouth[i], mouth[j], glass[j], glass[i]], inward);
    }
    const left = Math.min(...pane.map(([x]) => x));
    const foot = Math.min(...pane.map(([, v]) => v));
    const width = Math.max(...pane.map(([x]) => x)) - left;
    const height = Math.max(...pane.map(([, v]) => v)) - foot;
    poly(heaps.moduleGlass, glass, facing, pane.map(([x, v]) => [(x - left) / width, (v - foot) / height]));
  }
}

// One module: a box with its long side out from the hub, the fore and aft edges of its outer end
// chamfered (11), every face mapped on its sheet; raised trays where the double strip and the side
// band stand proud; dark fittings on its inner end.
function module(heaps, k) {
  const plain = PLAIN.has(k);
  const sheet = plain ? SHEETS.plain : SHEETS.striped;
  const skin = plain ? heaps.plain : heaps.striped;
  const { W, D, y } = sheet;
  const a = W / 2;
  const d = D / 2;
  const c = RING.chamfer;
  const { ri, ro } = RING;
  const rc = ro - c;
  const { out, along, z, at } = frame(k * 30, CANT[k]);
  const uv = (x, yy) => [x / AW, yy / AH];
  let brokenFace;
  for (const s of [1, -1]) {
    // Fore and aft faces: x out from the inner end, y along the ring.
    const place = (x, yy, lift) => at(yy - a, ri + x, s * (d + lift));
    const face = times(z, s);
    const fore = [[0, 0.10], [0.16, 0], [rc - ri, 0], [rc - ri, W], [0.16, W], [0, W - 0.10]];
    const skinFace = () => {
      poly(skin, fore.map(([x, v]) => place(x, v, 0)), face, fore.map(([x, v]) => uv(x, v)));
      if (!plain) for (const v of [W / 2 - 0.42, W / 2 + 0.42]) tray(skin, place, uv, face, [0.5, 3.3], [v - 0.31, v + 0.31], 0.035);
    };
    if (k === BREAK_MODULE && s === 1) brokenFace = skinFace;
    else skinFace();
    // The sides: x out from the inner end, y fore and aft from the aft edge.
    const facing = times(along, s);
    const side = [[0.16, 0], [rc - ri, 0], [ro - ri, c], [ro - ri, D - c], [rc - ri, D], [0.16, D]];
    const onSide = (x, yy, lift = 0) => at(s * (a + lift), ri + x, yy - d);
    if ((k === 3 && s === 1) || (k === 9 && s === -1)) {
      moduleGlazing(heaps, skin, side, sideWindows(D), onSide, facing, (point) => {
        const p = sub(point, HUB);
        return uv(dot(p, out) - ri, y.side + dot(p, z) + d);
      });
    } else poly(skin, side.map(([x, yy]) => onSide(x, yy)), facing, side.map(([x, yy]) => uv(x, y.side + yy)));
    const innerBevel = [[0.16, 0], [0.16, D], [0, D], [0, 0]];
    const heel = (x, v) => at(s * (a - (0.16 - x) * 0.625), ri + x, v - d);
    quad(skin, innerBevel.map(([x, v]) => heel(x, v)), add(facing, times(out, -0.625)), innerBevel.map(([x, v]) => uv(x, y.side + v)));
    tray(skin, onSide, (x, v) => uv(x, y.side + v), facing, [0.73, 3.15], [0.2, D - SIDE_ACCESS], 0.035);
    if (k === 3 || k === 9) {
      const p = [3.10, D - 1.12];
      const flagFace = [[p[0], p[1]], [p[0] - 0.20, p[1]], [p[0] - 0.20, p[1] + 0.105], [p[0], p[1] + 0.105]];
      const oriented = s < 0 ? flagFace : [...flagFace].reverse();
      quad(heaps.flag, oriented.map(([x, v]) => onSide(x, v, 0.037)), facing, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (let i = 0; i < 4; i += 1) {
        const start = onSide(1.63 + i * 0.135, 0.17, 0.043);
        drum(heaps.grey, start, add(start, times(z, -0.13)), 0.047, 0.048, { sides: 6, caps: ['b'] });
      }
      for (let i = 0; i < 4; i += 1) {
        const grip = onSide(1.015 + i * 0.605, (D - 0.55) / 2, 0.055);
        block(heaps.grey, grip, [along, out, z], [0.023, 0.026, 0.085], [s > 0 ? '-u' : '+u']);
      }
    }
    // The chamfers.
    const lower = (u) => at(u, rc, s * d);
    const upper = (u) => at(u, ro, s * (d - c));
    quad(skin, [lower(-a), lower(a), upper(a), upper(-a)], unit(add(out, face)), [uv(0, y.chamf), uv(W, y.chamf), uv(W, y.chamf + CL), uv(0, y.chamf + CL)]);
  }
  const ends = [[-a, -d + c], [a, -d + c], [a, d - c], [-a, d - c]];
  poly(skin, ends.map(([u, w]) => at(u, ro, w)), out, ends.map(([u, w]) => uv(u + a, y.outer + w + d - c)));
  const inner = [[-a + 0.10, -d], [a - 0.10, -d], [a - 0.10, d], [-a + 0.10, d]];
  poly(skin, inner.map(([u, w]) => at(u, ri, w)), times(out, -1), inner.map(([u, w]) => uv(u + a, y.inner + w + d)));
  // Fittings on the inner end and the outer end, and a coupling box under each side's band.
  const axes = [along, out, z];
  const inlet = at(0, ri - 0.035, 0);
  if (k !== SPOKE.module) {
    drum(heaps.grey, at(0, ri, 0), inlet, 0.33, 0.32, { sides: 8 });
    disc(heaps.fittings, inlet, times(out, -1), 0.31, 8, [0, 0, 1 / 3, 1]);
  }
  // The four cardinal modules carry an outboard inspection plate.
  if (k % 3 === 0) {
    const plate = (u, w, h) => at(u, ro + h, w);
    tray(heaps.grey, plate, (u, w) => [u + 0.5, w + 0.22], out, [0.20, 0.80], [-0.13, 0.31], 0.10);
  }
  for (const s of [-1, 1]) block(heaps.charcoal, at(s * (a + 0.012), ri + 0.46, 0), axes, [0.025, 0.24, 0.29], [s > 0 ? '-u' : '+u']);
  const intact = skin.position.length / 3;
  brokenFace?.();
  return intact;
}

// The joint between module j and the next: a short round boss standing fore and aft at RING.joint
// out from the hub, a round fitting on its fore face (a ring of cells, hexagon cells or a spoked
// wheel, 06, 07, 14), a short round arm along the ring into each module's side with a collar where
// it meets it, and a row of small round couplings on the boss's outer side (11).
function joint(heaps, j, stub = false) {
  const { out, at } = frame((j + 0.5) * 30);
  const r = RING.jointR * 1.05;
  const long = 1.28 + (j % 3) * 0.062;
  const center = RING.joint + 0.09 + (j % 4 - 1.5) * 0.045;
  const boss = (u, w) => at(u, center, w);
  const sides = 9;
  drum(heaps.white, boss(0, -0.46), boss(0, 0.46), r, r, { sides });
  for (const s of [-1, 1]) {
    const n = times(Z, s);
    const kind = (j + Number(s < 0)) % 3;
    drum(heaps.charcoal, boss(0, s * 0.46), boss(0, s * (long - 0.07)), r * 0.91, r * 1.03, { sides });
    drum(heaps.grey, boss(0, s * (long - 0.07)), boss(0, s * long), r * 1.03, r * 0.82, { sides });
    disc(heaps.fittings, boss(0, s * (long - 0.032)), n, r * 0.89, sides, [kind / 3, 0, (kind + 1) / 3, 1]);
    drum(heaps.white, boss(s * 0.25, 0), boss(s * 0.87, 0), 0.23, 0.30, { sides: 6 });
  }
  // A ring airlock beside an engine module: a short round stub standing out from the boss, closed
  // by a round hatch of cells, in the plans' tunnels.
  if (stub) {
    const foot = at(0, center + r - 0.04);
    const tip = at(0, center + r + 0.47);
    const crown = add(tip, times(out, 0.095));
    drum(heaps.white, foot, tip, 0.21, 0.24, { sides: 10 });
    drum(heaps.grey, tip, crown, 0.24, 0.18, { sides: 10 });
    disc(heaps.fittings, crown, out, 0.177, 10, [2 / 3, 0, 1, 1]);
  }
}

///////////////
// The spoke and the hub (01, 06, 07, 08, 09, 12, 13, 14, 15, 16)
///////////////

// The spoke: plated cylinders of two diameters from the hub straight down to module 0, white, its
// sections next to the hub darker (07), a red lamp at its foot on the hub.
function spoke(heaps, g) {
  const { at } = frame(SPOKE.module * 30);
  // Three plated segments of the larger diameter with thinner collars between: the one at the hub
  // dark, the middle one white over a grey lower third, the outer one white (07).
  const runs = [
    [SPOKE.from - 0.18, 2.40, 0.58, 0.57, 'charcoal'],
    [2.40, 2.52, 0.57, SPOKE.r, 'grey'],
    [2.52, 3.13, SPOKE.r, SPOKE.r, 'white'],
    [3.13, 3.21, SPOKE.r, SPOKE.rThin, 'grey'],
    [3.21, 3.41, SPOKE.rThin, SPOKE.rThin, 'darkRibbed'],
    [3.41, 3.49, SPOKE.rThin, SPOKE.r, 'grey'],
    [3.49, 4.42, SPOKE.r, SPOKE.r, 'white'],
    [4.42, 4.50, SPOKE.r, SPOKE.rThin + 0.035, 'grey'],
    [4.50, 4.65, SPOKE.rThin + 0.035, SPOKE.rThin + 0.035, 'darkRibbed'],
    [4.65, 4.73, SPOKE.rThin + 0.035, SPOKE.r + 0.035, 'grey'],
    [4.73, SPOKE.to + 0.03, SPOKE.r + 0.035, SPOKE.r + 0.035, 'white'],
  ];
  for (const [from, to, r0, r1, heap] of runs) drum(heaps[heap], at(0, from), at(0, to), r0, r1, { sides: 16 });
  for (const [r, outer] of [[2.7, 0.51], [3.77, 0.51], [5.18, 0.55]]) {
    drum(heaps.grey, at(0, r - 0.02), at(0, r + 0.02), outer, outer, { sides: 16 });
  }
  for (const side of [-1, 1]) {
    const lampAt = at(0.16, 2.72, side * 0.49);
    disc(heaps.grey, lampAt, times(Z, side), 0.08, 8);
    disc(heaps.lamp, add(lampAt, times(Z, side * 0.01)), times(Z, side), 0.044, 8);
  }
  const halo = glow(g, '#FF3B30', 0.39, ...at(0.16, 2.72, 0.50), 0.76);
  halo.name = 'endurance-spoke-lamp';
}

// Each pair follows the irregular panes of the raised cabin. Coordinates are along
// the craft and across its visible crown, before the crown tapers to the nose.
const WINDOWS = [
  [[-1.23, 0.11], [-1.21, 0.28], [-1.01, 0.33], [-0.98, 0.16]],
  [[-1.20, -0.28], [-1.19, -0.11], [-0.99, -0.13], [-1.01, -0.32]],
  [[-0.90, 0.19], [-0.96, 0.47], [-0.66, 0.57], [-0.40, 0.22], [-0.47, 0.12]],
  [[-0.96, -0.42], [-0.89, -0.16], [-0.48, -0.11], [-0.39, -0.30], [-0.68, -0.56]],
  [[-0.75, 0.65], [-0.45, 0.66], [-0.58, 0.49]],
  [[-0.73, -0.65], [-0.44, -0.68], [-0.57, -0.50]],
  [[-0.19, 0.15], [-0.22, 0.43], [0.11, 0.52], [0.20, 0.40], [0.13, 0.12]],
  [[-0.23, -0.43], [-0.19, -0.15], [0.08, -0.12], [0.22, -0.37], [0.12, -0.53]],
  [[-0.11, 0.66], [0.15, 0.70], [0.18, 0.59], [-0.08, 0.56]],
  [[-0.12, -0.69], [0.16, -0.68], [0.17, -0.57], [-0.06, -0.56]],
  [[0.25, 0.16], [0.28, 0.38], [0.54, 0.50], [0.47, 0.25]],
  [[0.25, -0.16], [0.47, -0.24], [0.55, -0.48], [0.32, -0.42]],
  [[0.54, 0.18], [0.57, 0.32], [0.72, 0.47], [0.72, 0.25]],
  [[0.53, -0.18], [0.70, -0.25], [0.73, -0.44], [0.60, -0.35]],
  [[0.67, 0.030], [0.85, 0.045], [0.87, 0.10], [0.68, 0.105]],
  [[0.66, -0.10], [0.85, -0.10], [0.87, -0.043], [0.66, -0.038]],
  [[0.80, 0.17], [0.76, 0.43], [1.05, 0.51], [1.13, 0.25], [1.07, 0.15]],
  [[0.80, -0.17], [1.10, -0.16], [1.15, -0.25], [1.08, -0.49], [0.76, -0.43]],
  [[0.69, 0.60], [0.83, 0.62], [0.85, 0.50], [0.70, 0.49]],
  [[0.94, 0.62], [1.06, 0.59], [1.05, 0.50], [0.93, 0.52]],
  [[0.70, -0.60], [0.83, -0.63], [0.85, -0.53], [0.71, -0.48]],
  [[0.93, -0.62], [1.03, -0.60], [1.07, -0.50], [0.92, -0.52]],
];

const TAIL = -2.55;
const NOSE = RANGER.nose - 0.15;
const CROWN = [[-1.42, -0.62], [-1.12, -0.80], [0.57, -0.84], [1.29, -0.69],
  [1.29, 0.69], [0.57, 0.84], [-1.12, 0.80], [-1.42, 0.62]];
const CRAFT_SHEET = { x: TAIL, length: NOSE - TAIL, y: 2.64 };

function rounded(points) {
  return points.flatMap((p, i) => [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]]
    .map((q) => [p[0] + (q[0] - p[0]) * 0.14, p[1] + (q[1] - p[1]) * 0.14]));
}

function flatWithHoles(into, outline, holes, place, normal, uv) {
  const vectors = (loop) => loop.map(([x, y]) => new THREE.Vector2(x, y));
  const points = outline.concat(...holes);
  for (const keys of THREE.ShapeUtils.triangulateShape(vectors(outline), holes.map(vectors))) {
    const points3 = keys.map((k) => place(...points[k]));
    tri(into, points3, normal, points3.map(uv));
  }
}

function windowWell(heaps, outline, place, normal, paneShade) {
  const centre = outline.reduce((out, [x, y]) => [out[0] + x / outline.length, out[1] + y / outline.length], [0, 0]);
  const ring = (scale, depth) => outline.map(([x, y]) => place(centre[0] + (x - centre[0]) * scale, centre[1] + (y - centre[1]) * scale, depth));
  const mouth = ring(1, 0);
  const seal = ring(0.90, 0.025);
  const glass = ring(0.83, 0.085);
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    const facing = sub(place(...centre, 0.06), mouth[i]);
    quad(heaps.gasket, [mouth[i], mouth[j], seal[j], seal[i]], add(normal, facing), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    quad(heaps.reveal, [seal[i], seal[j], glass[j], glass[i]], facing, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  const x0 = Math.min(...outline.map(([x]) => x));
  const width = Math.max(...outline.map(([x]) => x)) - x0;
  const y0 = Math.min(...outline.map(([, y]) => y));
  const height = Math.max(...outline.map(([, y]) => y)) - y0;
  poly(paneShade, glass, normal, outline.map(([x, y]) => [(x - x0) / width, (y - y0) / height]));
}

// The skin on either side of the raised crown, including the grilles, equipment
// recesses and small service stencils. The dark glazing is built into the shell.
function rangerSkin(pen, w, h) {
  const p = w / CRAFT_SHEET.length;
  const s = metres(pen, h, p);
  const at = (x, y) => [x - CRAFT_SHEET.x, y + CRAFT_SHEET.y / 2];
  const line = (x, y, u, v, c, px) => s.line(...at(x, y), ...at(u, v), c, px);
  const rect = (x, y, u, v, c) => s.rect(...at(x, y), ...at(u, v), c);
  pen.fillStyle = '#CFCFC7';
  pen.fillRect(0, 0, w, h);
  for (const y of [-0.81, -0.54, 0, 0.54, 0.81]) line(TAIL, y, NOSE, y, '#ADB7BA', 1.1);
  for (const x of [-2.18, -1.43, -0.34, 0.55, 1.29, 2.07, 2.63, 3.38]) {
    line(x, -1.2, x + 0.09, 1.2, '#A3ABB0', 1.25);
    line(x + 0.02, -1.2, x + 0.11, 1.2, '#E4E8E8', 0.9);
  }
  for (let i = 0; i < 42; i += 1) {
    const x = TAIL + CRAFT_SHEET.length * hash(i * 9 + 21);
    const y = (hash(i * 5 + 57) - 0.5) * 2.4;
    line(x, y, x + 0.03 + 0.13 * hash(i + 77), y, 'rgba(77,94,101,0.30)', 1);
  }
  for (const side of [-1, 1]) {
    const y = side * 0.71;
    rect(1.40, y * 0.48, 1.65, y, '#77858B');
    for (let i = 0; i < 14; i += 1) {
      const v = y * (0.50 + i * 0.035);
      line(1.42, v, 1.63, v, '#C2CBCC', 1);
    }
    rect(-0.94, y * 1.14, -0.56, y * 1.52, '#829197');
    for (let i = 0; i < 3; i += 1) {
      s.dot(...at(-0.87 + 0.11 * i, y * 1.31), 0.031 + i * 0.004, '#354148');
      s.dot(...at(-0.87 + 0.11 * i, y * 1.23), 0.012, '#C1C9CC');
    }
    const [u, v] = at(-1.15, y * 1.13);
    stencil(pen, u * p, h - v * p, 4, 5);
    line(-1.2, y * 0.72, -1.1, y * 0.72, '#947337', 1.4);
  }
}

// A short, dark chine and a raised, off-white crown travel as one craft. The
// registered boarding wall remains in the aft ship, with the leaf in boarding.js.
function ranger(heaps, n) {
  const R = RANGERS[n];
  const side = n === 0 ? -1 : 1;
  const place = n === 0
    ? (x, v, h) => [x, R.at[1] + v, R.belly - h]
    : (x, v, h) => [x * 0.80, R.at[1] + v * 0.75, R.belly + h * 0.72];
  const uv = ([x, y]) => [(x - CRAFT_SHEET.x) / CRAFT_SHEET.length, (y - R.at[1]) / CRAFT_SHEET.y + 0.5];
  const top = times(Z, side);
  const under = times(top, -1);
  const sections = [
    [TAIL, 0.99, 1.16, 0.90, 0.73, 0.13],
    [-1.57, 1.09, 1.34, 1.02, 1.07, 0.11],
    [-0.64, 1.14, 1.44, 1.06, 1.30, 0.12],
    [0.66, 1.10, 1.35, 0.95, 1.30, 0.16],
    [1.66, 0.93, 1.13, 0.77, 1.18, 0.22],
    [NOSE, 0.18, 0.30, 0.14, 0.78, 0.56],
  ];
  const rings = sections.map(([x, shoulder, chine, belly, ht, base]) => [
    place(x, -shoulder, ht), place(x, shoulder, ht), place(x, chine, ht - 0.23),
    place(x, belly, base), place(x, -belly, base), place(x, -chine, ht - 0.23),
  ]);
  const slab = (ix, e) => {
    const p = rings[ix];
    const q = rings[ix + 1];
    const j = (e + 1) % p.length;
    return [p[e], q[e], q[j], p[j]];
  };
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (const [edge, facing, heap] of [
      [1, add(Y, top), 'chineEdge'], [2, Y, 'rangerBody'], [3, under, 'charcoal'],
      [4, times(Y, -1), 'rangerBody'], [5, add(times(Y, -1), top), 'chineEdge'],
    ]) {
      const corners = slab(i, edge);
      quad(heaps[heap], corners, facing, corners.map(([x, y, z]) => [x, y * 0.25 + z]));
    }
  }
  for (const [ring, face] of [[rings[0], times(X, -1)], [rings.at(-1), X]]) {
    poly(heaps.rangerBody, ring, face, ring.map(([, y, z]) => [y, z]));
  }

  // A broad corrugated stern band wraps from shoulder to shoulder.
  const band = slab(0, 0);
  quad(heaps.stern, band, top, [[0, 1], [0, 0], [1, 0], [1, 1]]);
  for (const e of [1, 5]) {
    quad(heaps.stern, slab(0, e).map((p) => add(p, times(top, 0.004))), add(top, times(Y, e === 1 ? 1 : -1)),
      [[0, 1], [0, 0], [0.17, 0], [0.17, 1]]);
  }

  const sectionAt = (x, dimension) => {
    const index = x < sections[2][0] ? 1 : x < sections[3][0] ? 2 : x < sections[4][0] ? 3 : 4;
    const [a, b] = [sections[index], sections[index + 1]];
    return THREE.MathUtils.lerp(a[dimension], b[dimension], (x - a[0]) / (b[0] - a[0]));
  };
  if (n === 0) {
    const shell = (x, y, inset = 0) => place(x, y, R.thick - inset);
    const hatch = outline(0, 6).map(([x, y]) => [SILL[0] + x, SILL[1] + y - R.at[1]]);
    const corners = [[-0.64, -1.14], [0.66, -1.10], [0.66, 1.10], [-0.64, 1.14]];
    flatWithHoles(heaps.rangerTop, corners, [hatch], shell, top, uv);
    for (const i of [1, 3]) {
      const face = slab(i, 0);
      quad(heaps.rangerTop, face, top, face.map(uv));
    }
    for (let i = 0; i < hatch.length; i += 1) {
      const [p, q] = [hatch[i], hatch[(i + 1) % hatch.length]];
      quad(heaps.gasket, [shell(...p), shell(...q), shell(...q, 0.055), shell(...p, 0.055)],
        sub(shell(0, 0), shell(...p)));
    }
    const nose = [[1.66, -0.93], [NOSE, -0.18], [NOSE, 0.18], [1.66, 0.93]];
    const panes = [
      [[1.76, 0.15], [1.78, 0.44], [2.32, 0.48], [2.49, 0.22]],
      [[1.75, -0.47], [1.79, -0.15], [2.48, -0.21], [2.42, -0.40]],
      [[2.63, 0.11], [2.54, 0.31], [2.84, 0.30], [2.98, 0.16]],
      [[2.60, -0.34], [2.63, -0.12], [2.88, -0.09], [2.98, -0.24]],
    ].map(rounded);
    const noseAt = (x, v, inset = 0) => place(x, v, sectionAt(x, 4) - inset);
    flatWithHoles(heaps.rangerTop, nose, panes, noseAt, top, uv);
    for (const [i, pane] of panes.entries()) {
      windowWell(heaps, pane, noseAt, top, i === 1 ? heaps.litGlass : heaps.rangerGlass);
    }
  } else {
    const inside = (x, v, inset = 0) => place(x, v, 1.449 + x * 0.048 - inset);
    const holes = WINDOWS.map(rounded);
    flatWithHoles(heaps.rangerTop, CROWN, holes, inside, top, uv);
    for (const [i, hole] of holes.entries()) windowWell(heaps, hole, inside, top,
      [8, 13, 17, 19].includes(i) ? heaps.litGlass : heaps.rangerGlass);
    for (let i = 0; i < CROWN.length; i += 1) {
      const [p, q] = [CROWN[i], CROWN[(i + 1) % CROWN.length]];
      if (i === 3 || i === 7) continue;
      const breaks = sections.map(([x]) => x).filter((x) => x > Math.min(p[0], q[0]) && x < Math.max(p[0], q[0]));
      if (p[0] > q[0]) breaks.reverse();
      const profile = [p, ...breaks.map((x) => [x, THREE.MathUtils.lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0]))]), q];
      const lower = ([x, v]) => place(x, Math.sign(v) * sectionAt(x, 1), sectionAt(x, 4));
      for (let j = 1; j < profile.length; j += 1) {
        const [a, b] = [profile[j - 1], profile[j]];
        const face = [inside(...a), inside(...b), lower(b), lower(a)];
        quad(heaps.rangerTop, face, top, face.map(uv));
      }
    }
    const tail = [inside(...CROWN[7]), inside(...CROWN[0]), ...rings[1].slice(0, 2)];
    quad(heaps.rangerTop, tail, add(top, times(X, -1)), tail.map(uv));
    const tip = [inside(...CROWN[3]), inside(...CROWN[4]), rings[4][1], rings[4][0]];
    quad(heaps.rangerTop, tip, top, tip.map(uv));
    const nose = slab(4, 0);
    quad(heaps.rangerTop, nose, top, nose.map(uv));
  }
  for (const s of [-1, 1]) {
    const base = place(TAIL + 0.03, s * 0.53, 0.45);
    const mouth = add(base, [-0.22, 0, 0]);
    drum(heaps.chineEdge, base, mouth, 0.25, 0.30, { sides: 10 });
    drum(heaps.dark, mouth, base, 0.25, 0.17, { sides: 10, inward: true });
    disc(heaps.rangerNozzle, base, times(X, -1), 0.18, 10);
  }
  collar(heaps, n);
}

// Keep the receiving socket with the hub and the complete telescoping sleeve
// with the craft so both pressure faces are visible during separation.
function collar(heaps, n) {
  const dir = n === 0 ? -1 : 1;
  const face = n === 0 ? AFT_FACE : FORE_FACE;
  const gap = RANGERS[n].collar;
  const at = (height) => [0, HUB[1], face + dir * height];
  const ring = (mat, a, b, ra, rb, sheet = false) => drum(heaps[mat], at(a), at(b), ra, rb, { sides: 20, sheet });
  const drop = 0.078;
  const lip = gap * 0.51;
  ring('grey', drop, drop + 0.012, 0.60, 0.68);
  ring('collar', drop + 0.012, lip, 0.68, 0.68, true);
  ring('charcoal', lip, lip + 0.015, 0.69, 0.99);
  ring('grey', lip + 0.015, lip + 0.063, 0.99, 1.01);
  ring('collar', lip + 0.063, gap + 0.16, 1.01, 1.00, true);
  ring('grey', gap + 0.16, gap + 0.22, 1.00, 0.94);
  disc(heaps.fittings, at(drop + 0.002), [0, 0, -dir], 0.59, 20, [0, 0, 1 / 3, 1]);
}

function receivingRing(heaps, dir) {
  const face = dir < 0 ? AFT_FACE : FORE_FACE;
  const at = (h) => [0, HUB[1], face + dir * h];
  const normal = times(Z, dir);
  const sides = 18;
  const o = at(0.018);
  const panel = [[-1.54, HUB[1] - 1.24], [1.54, HUB[1] - 1.24], [1.54, HUB[1] + 1.24], [-1.54, HUB[1] + 1.24]];
  quad(heaps.scales, panel.map(([x, y]) => [x, y, o[2]]), normal, panel.map(([x, y]) => [x * 0.85, y * 0.85]));
  if (dir > 0) {
    const flange = [[-1.35, -1.07], [-1.23, -1.17], [1.23, -1.17], [1.35, -1.07],
      [1.35, 1.07], [1.23, 1.17], [-1.23, 1.17], [-1.35, 1.07]];
    const socket = Array.from({ length: sides }, (_, i) => {
      const t = TAU * i / sides;
      return [1.125 * Math.cos(t), 1.125 * Math.sin(t)];
    });
    flatWithHoles(heaps.white, flange, [socket], (x, y) => [x, HUB[1] + y, at(0.026)[2]],
      normal, ([x, y]) => [x * 0.85, y * 0.85]);
  }
  drum(heaps.charcoal, o, at(0.065), 1.13, 1.04, { sides });
  annulus(heaps.chineEdge, at(0.065), normal, 0.68, 1.045, sides);
  const mouth = at(0.095);
  drum(heaps.grey, at(0.065), mouth, 0.77, 0.73, { sides });
  drum(heaps.gasket, mouth, at(0.028), 0.71, 0.61, { sides, inward: true });
  disc(heaps.fittings, at(0.029), normal, 0.66, sides, [2 / 3, 0, 1, 1]);
  for (let i = 0; i < 16; i += 1) {
    const t = i * TAU / 16;
    const n = [Math.cos(t), Math.sin(t), 0];
    const point = add(at(0.078), times(n, 0.916));
    block(heaps.grey, point, [n, [-n[1], n[0], 0], Z], [0.070, 0.061, 0.028], [dir === 1 ? '-w' : '+w']);
  }
}

// The two Landers (08, 09, 10): the angular faceted grey pods in the ring's plane at either end of
// the hub, each two or three faceted blocks, white and mid-grey, with a small square port on its
// fore face and a round fitting of cells on its outer end.
function landers(heaps) {
  for (const L of LANDERS) {
    const [x, y, z] = L.at;
    const [hx, hy, hz] = L.half;
    const side = Math.sign(y - HUB[1]);
    const axes = [unit([1, side * 0.12, 0]), unit([-side * 0.12, 1, 0]), Z];
    faceted(heaps.pod, L.at, axes, [hx, hy, hz], 0.38, [heaps.chineEdge, heaps.pod, heaps.chineEdge, heaps.charcoal]);
    faceted(heaps.pod, [x + 1.03, y - side * 0.17, z - 0.14], axes, [0.51, 0.46, 0.47], 0.20,
      [heaps.pod, heaps.charcoal, heaps.pod, heaps.chineEdge]);
    block(heaps.grey, [x + hx * 0.30, y, z + hz + 0.11], axes, [0.19, 0.145, 0.022], ['-w']);
    block(heaps.dark, [x + hx * 0.30, y, z + hz + 0.136], axes, [0.105, 0.062, 0.009], ['-w']);
    for (let i = 0; i < 4; i += 1) {
      const p = [x - 0.51 + i * 0.25, y + side * 0.61, z - 0.22];
      block(heaps.chineEdge, p, axes, [0.112, 0.040, 0.17], [side > 0 ? '-v' : '+v']);
      block(heaps.dark, add(p, [0, side * 0.042, 0]), axes, [0.064, 0.013, 0.11], [side > 0 ? '-v' : '+v']);
    }
    port(heaps, [x - hx + 0.08, y, z - 0.10], times(X, -1), 0.30, 0.21, 1, 12);
  }
}

// The engine block of a plain module (12): a square dark block on its aft face (-z), out toward the
// outer end, with three big round nozzles in a tight cluster that nearly fill it, glowing white-violet
// in the burn. Returns where the glow of each nozzle sits.
function engine(heaps, k) {
  const { out, along, z, at } = frame(k * 30, CANT[k]);
  const aft = times(z, -1);
  const face = -RING.plainDeep / 2;
  const r = RING.ro - 1.53;
  const axes = [along, out, z];
  faceted(heaps.charcoal, at(0, r, face - 0.17), axes, [1.09, 1.10, 0.18], 0.13);
  for (const s of [-1, 1]) block(heaps.chineEdge, at(s * 0.98, r, face - 0.35), axes, [0.049, 0.91, 0.045], ['+w']);
  return [[-0.51, -0.34], [0.51, -0.34], [0, 0.57]].map(([du, dr]) => {
    const base = at(du, r + dr, face - 0.35);
    const lip = at(du, r + dr, face - 0.62);
    const bed = at(du, r + dr, face - 0.36);
    const sides = 20;
    drum(heaps.chineEdge, base, lip, 0.43, 0.50, { sides });
    annulus(heaps.grey, lip, aft, 0.46, 0.50, sides);
    drum(heaps.bell, lip, bed, 0.46, 0.35, { sides, inward: true, sheet: true });
    disc(heaps.nozzle, bed, aft, 0.351, sides, [0, 0, 1, 1]);
    return at(du, r + dr, face - 0.68);
  });
}

function port(heaps, base, n, radius, length, kind, sides = 16) {
  const step = add(base, times(n, length * 0.70));
  const mouth = add(base, times(n, length));
  drum(heaps.charcoal, base, step, radius * 0.93, radius, { sides });
  drum(heaps.chineEdge, step, mouth, radius, radius * 0.88, { sides });
  annulus(heaps.grey, mouth, n, radius * 0.81, radius * 0.88, sides);
  disc(heaps.fittings, add(mouth, times(n, -0.025)), n, radius * 0.86, sides, [kind / 3, 0, (kind + 1) / 3, 1]);
}

// The hub (01, 07, 08, 09, 13, 14): a dense charcoal cluster in the ring's plane. A drum with
// angular blocks round it, a long panelled underside, and a junction off its fore face with arms to
// three sides and a big round port of cells. The craft and the pods docked at it are ranger()'s and
// landers(); the engines are on the plain modules.
function hub(heaps) {
  const [hx, hy, hz] = HUB;
  const { r, deep } = HUBBOX;
  drum(heaps.charcoal, [hx, hy, AFT_FACE], [hx, hy, FORE_FACE], 1.76, 1.76, { sides: 16, caps: ['a', 'b'] });
  receivingRing(heaps, -1);
  receivingRing(heaps, 1);
  faceted(heaps.charcoal, [hx, hy + 1.75, hz], [X, Y, Z], [1.04, 0.45, deep / 2], 0.16);
  faceted(heaps.charcoal, [hx, hy - 1.95, hz], [X, Y, Z], [r * 0.73, 0.3, deep / 2 + 0.12], 0.1);
  for (const s of [-1, 1]) {
    faceted(heaps.charcoal, [hx + s * 1.85, hy + 0.2, hz], [X, Y, Z], [0.42, 0.85, deep / 2 - 0.15], 0.14);
    faceted(heaps.charcoal, [hx + s * 1.3, hy - 1.35, hz - 0.2], [X, Y, Z], [0.45, 0.4, 0.7], 0.12);
    faceted(heaps.charcoal, [hx + s * 1.25, hy + 1.45, hz + 0.25], [X, Y, Z], [0.4, 0.45, 0.6], 0.12);
    // A row of plates along the underside, and the round ported cylinder at its end (13).
    for (let i = 0; i < 4; i += 1) block(heaps.chineEdge, [hx + s * (0.21 + i * 0.39), hy - 2.27, hz + 0.3], AXES, [0.17, 0.035, 0.55], ['+v']);
  }
  for (const s of [-1, 1]) {
    faceted(heaps.charcoal, [hx - 0.76, hy + s * 1.88, AFT_FACE - 0.23], [X, Y, Z], [1.58, 0.25, 0.27], 0.1);
    faceted(heaps.charcoal, [hx + 1.9, hy + s * 1.7, AFT_FACE - 0.2], [X, Y, Z], [0.5, 0.4, 0.2], 0.08);
  }
  port(heaps, [hx - 1.67, hy - 1.84, hz + 0.34], times(X, -1), 0.42, 0.98, 2);
  port(heaps, [hx - 0.81, hy - 1.65, FORE_FACE - 0.13], Z, 0.45, 0.58, 0);
  // The junction off the fore face, above the second Ranger: its big round port of cells, and arms
  // out to three sides, one ending in a spoked fitting.
  const j = [hx - 0.06, hy + 2.05, FORE_FACE - 0.18];
  port(heaps, j, Z, 0.68, 0.70, 0, 18);
  const arm = add(j, [0, 0, 0.28]);
  for (const [way, long, end] of [[X, 1.25, 2], [[-1, 0, 0], 1.0, 1], [Y, 0.8, 0]]) {
    const tip = add(arm, times(way, long));
    drum(heaps.white, add(arm, times(way, 0.42)), tip, 0.28, 0.31, { sides: 12 });
    port(heaps, tip, way, 0.37, 0.26, end, 12);
  }
}

///////////////
// The spin, the burn, and what the rooms see of the hull
///////////////

const EYE_AT = new THREE.Vector3();
const ROOT_BACK = new THREE.Matrix4();
const SPIN_BACK = new THREE.Matrix4();
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

// Whether the picture being drawn is seen from inside the rooms: worked out once a picture and
// camera, with the turn that takes the spun ring back to rest for it.
function fromRooms(view, renderer, camera) {
  const frame = renderer.info.render.frame;
  if (view.frame === frame && view.camera === camera.id) return view.inside;
  view.frame = frame;
  view.camera = camera.id;
  if (view.lamps[0]?.visible) {
    renderer.shadowMap.needsUpdate = true;
  }
  view.root.updateWorldMatrix(true, false);
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  view.root.worldToLocal(EYE_AT);
  view.inside = !!view.within?.(EYE_AT.toArray());
  // The live panes supply a manual camera matrix. Their sightline clears the
  // forward rim, while the outside screen still shows the complete wheel.
  view.atHelm = view.inside && !camera.matrixAutoUpdate && EYE_AT.x > 0.9 && EYE_AT.x < 4.15
    && Math.abs(EYE_AT.y - HUB[1]) < 1.2 && EYE_AT.z > 0.88 && EYE_AT.z < 3.92;
  if (view.inside) {
    ROOT_BACK.copy(view.root.matrixWorld).invert();
    SPIN_BACK.multiplyMatrices(view.spin.matrix, view.body.matrix).invert();
    view.still.multiplyMatrices(view.root.matrixWorld, SPIN_BACK).multiply(ROOT_BACK);
  }
  return view.inside;
}

// Every mesh under `group`: drawn as it is from outside; from inside the rooms the walked modules
// are left out, and the rest drawn still, since the rooms turn with the ring.
function watched(group, view, walked, acrossHelm = false) {
  group.traverse((made) => {
    if (!made.isMesh) return;
    view.spun.push(made);
    const kept = new THREE.Matrix4();
    let moved = false;
    made.onBeforeRender = (renderer, scene, camera) => {
      if (moved || !fromRooms(view, renderer, camera)) return;
      kept.copy(made.matrixWorld);
      if (walked || (acrossHelm && view.atHelm)) made.matrixWorld.copy(NOWHERE);
      else made.matrixWorld.premultiply(view.still);
      moved = true;
    };
    made.onAfterRender = () => {
      if (!moved) return;
      made.matrixWorld.copy(kept);
      moved = false;
    };
  });
}

// The hulls built while she is off her berth. The ring's angle is kept by the hull the cabin flies
// (turn), but in orbit the world draws a hull of its own, built again with its cradle hidden, in the
// outside view, the windows and the outside camera's monitor; so that one is turned to the same
// angle and burns with it. A hull still standing on its cradle stays at rest. Forgotten once she is
// home.
export const FLOWN = { out: false, built: new Set() };

// Set one hull's ring to `angle`, and let its pieces be drawn whatever the camera's frustum says
// while it is turned, since their bounds are the ring at rest.
function spun(view, angle) {
  view.angle = angle;
  view.spin.rotation.z = angle;
  const turning = angle !== 0;
  if (turning === view.turning) return;
  view.turning = turning;
  for (const made of view.spun) made.frustumCulled = !turning;
}

// The engine's burn: the three nozzles from dark (0) to burning white-violet (1), with a glow over
// each (12).
const COLD = new THREE.Color('#1E1F24');
const HOT = new THREE.Color('#EEE8FF');
const LINER = new THREE.Color('#8E91A3');            // the bells' liner at rest: pale, so the bowls show (08, 12, 13)
function fire(view, k) {
  view.burn = k;
  view.nozzle.color.copy(COLD).lerp(HOT, k);
  view.bell.color.copy(LINER).lerp(HOT, k * 0.90);
  for (const halo of view.flames) {
    halo.material.opacity = 0.56 * k;
    halo.visible = k > 0.01;
  }
}
export function burn(parts, k) {
  if (parts?.view) fire(parts.view, Math.min(1, Math.max(0, k)));
}

// Turn the ring about its hub: `rpm` its spin, only in orbit. Anywhere else it is at rest, as the
// cradle holds it on the berth. `out` is whether she is off the berth at all, from lift off until
// she is docked again: every hull built in that time without its cradle turns with this one.
// `phase` is the flight's (contract.md, drive.phase): the engine burns while she lifts away.
export function turn(parts, t, rpm, orbit, out = orbit, phase = 'docked') {
  const view = parts?.view;
  if (!view) return;
  const dt = view.last === null ? 0 : Math.min(0.1, Math.max(0, t - view.last));
  view.last = t;
  spun(view, orbit ? (view.angle + (dt * rpm * Math.PI * 2) / 60) % (Math.PI * 2) : 0);
  const want = phase === 'lift' ? 1 : 0;
  fire(view, view.burn + Math.max(-dt * 1.2, Math.min(dt * 1.2, want - view.burn)));
  FLOWN.out = !!out;
  for (const other of FLOWN.built) {
    if (other === view) continue;
    spun(other, other.cradle.visible ? 0 : view.angle);
    fire(other, other.cradle.visible ? 0 : view.burn);
    for (const lamp of other.lamps) lamp.visible = !other.cradle.visible;
  }
  if (!FLOWN.out) FLOWN.built.clear();
}

///////////////
// The hull
///////////////

// Gargantua, far off beyond her in orbit (42, 44, 45): a black disc, the bright ring of bent light
// round it turned always to the eye, and the flat glowing disc of its accretion across it, nearly
// edge-on. Hung from a hull built while she is out, so it rides with her.
const GARGANTUA = { at: [0.25, 0.12, 1], far: 5200, r: 620 };
const SKY_VERTEX = `
  varying vec2 offset;
  void main() {
    offset = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

function gargantua() {
  const group = new THREE.Group();
  group.name = 'endurance-gargantua';
  const way = new THREE.Vector3(...GARGANTUA.at).normalize().multiplyScalar(GARGANTUA.far);
  group.position.set(HUB[0] + way.x, HUB[1] + way.y, HUB[2] + way.z);
  const radius = GARGANTUA.r;
  const face = new THREE.Group();
  const sheet = (reach, fragment, glow = false) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: `varying vec2 offset;\n${fragment}`,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
      transparent: glow,
      depthWrite: !glow,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const size = radius * reach * 2;
    const image = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    image.frustumCulled = false;
    return image;
  };
  const hole = sheet(1.0, `
    void main() {
      if (dot(offset, offset) > 1.0) discard;
      gl_FragColor = vec4(0.003, 0.003, 0.004, 1.0);
      #include <colorspace_fragment>
    }
  `);
  const lens = sheet(1.70, `
    void main() {
      vec2 xy = offset * 1.7;
      float radius = length(xy);
      float arc = 1.01 + xy.y * 0.026 + xy.x * 0.009;
      float width = (radius - arc) * 40.0;
      float filament = exp(-width * width);
      float bloom = exp(-abs(radius - arc) * 13.0) * 0.48;
      float spill = exp(-abs(radius - arc) * 7.0) * 0.17;
      float flux = (filament * 0.88 + bloom + spill) * (0.78 + xy.y * 0.19);
      if (flux < 0.004 || radius < 0.99) discard;
      gl_FragColor = vec4(mix(vec3(1.0, 0.46, 0.19), vec3(1.0, 0.91, 0.72), filament), min(flux, 1.0));
      #include <colorspace_fragment>
    }
  `, true);
  const disc = sheet(4.1, `
    void main() {
      vec2 xy = offset * 4.1;
      float radius = length(xy);
      if (radius < 1.16 || radius >= 4.1) discard;
      float azimuth = atan(xy.y, xy.x);
      float streak = 0.79 + 0.10 * sin(51.0 * radius + 2.4 * azimuth)
        + 0.07 * sin(97.0 * radius - 4.6 * azimuth);
      float fall = exp(-(radius - 1.16) * 0.95) * (1.0 - smoothstep(2.95, 4.1, radius));
      float width = (radius - 1.25) * 3.7;
      float core = exp(-width * width);
      gl_FragColor = vec4(mix(vec3(1.0, 0.44, 0.18), vec3(1.0, 0.94, 0.79), core), fall * streak);
      #include <colorspace_fragment>
    }
  `, true);
  disc.rotation.set(Math.PI / 2 - 0.31, 0.12, -0.36);
  const toEye = new THREE.Vector3();
  hole.onBeforeRender = (renderer, scene, camera) => {
    face.lookAt(toEye.setFromMatrixPosition(camera.matrixWorld));
    face.updateMatrixWorld();
  };
  face.add(hole, lens);
  group.add(face, disc);
  return group;
}

// Three supplies a single light list for the scene. Match the two ship lamps by
// their linear colour and intensity in the material, retaining Three's shadow
// sampling for the key. Other materials continue to use the scene's own light.
function orbitLighting(g, materials) {
  const lamps = [];
  for (const [colour, power, way, shadow] of [['#EDF5FF', 3.25, [19, 24, 32], true], ['#B8CEE7', 0.95, [-20, 9, -24], false]]) {
    const lamp = new THREE.DirectionalLight(colour, power);
    lamp.position.set(...add(HUB, way));
    lamp.target.position.set(...HUB);
    if (shadow) {
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      Object.assign(lamp.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 10, far: 74 });
      lamp.shadow.bias = -0.00025;
      lamp.shadow.normalBias = 0.021;
    }
    lamp.visible = false;
    g.add(lamp, lamp.target);
    lamps.push(lamp);
  }
  const [key, fill] = lamps.map((lamp) => lamp.color.clone().multiplyScalar(lamp.intensity));
  const chunk = THREE.ShaderChunk.lights_fragment_begin
    .replace(/get(?:Point|Spot|Sun)LightInfo\(.*?, directLight \);/g, '$&\n directLight.color = vec3( 0.0 ); directLight.visible = false;')
    .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
      if ( distance( directionalLight.color, enduranceKey ) > 0.001 && distance( directionalLight.color, enduranceFill ) > 0.001 ) {
        directLight.color = vec3( 0.0 );
        directLight.visible = false;
      }`)
    .replace('RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', '');
  for (const material of Object.values(materials)) {
    if (!material.isMeshStandardMaterial) continue;
    material.fog = false;
    material.customProgramCacheKey = () => 'endurance-orbit';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.enduranceKey = { value: key };
      shader.uniforms.enduranceFill = { value: fill };
      shader.fragmentShader = `uniform vec3 enduranceKey;\nuniform vec3 enduranceFill;\n${shader.fragmentShader}`
        .replace('#include <lights_fragment_begin>', chunk)
        .replace('#include <lights_fragment_maps>', '')
        .replace('#include <lights_fragment_end>', `
          #if defined( RE_IndirectDiffuse )
            irradiance = vec3( 0.060, 0.075, 0.094 );
          #endif
          #include <lights_fragment_end>
        `);
    };
  }
  return lamps;
}

// Cameras can inspect a pose without changing the controls or any flight state.
// Set the pose with parts.view.inspect(name, progress), then restore with inspect().
export const INSPECTION = {
  'edge-on': { at: [28, 14, 5], look: [0, 10, 4], fov: 48 },
  aft: { at: [-12, 16, -29], look: [0, 10, 4], fov: 39 },
  '04': { at: [-18, 19, 101], look: [-5, 11, 4], fov: 31 },
  '39': { at: [-1.25, 12.6, 4.6], look: [11, 11.0, 5.8], fov: 60 },
  '43': { at: [1, 6.5, 11.4], look: [-0.2, 9.5, 6.0], fov: 47 },
  '44': { at: [1.4, 7.4, -4.1], look: [-0.7, 9.4, 3.4], fov: 62 },
  '45': { at: [-0.40, 9.20, 12.60], look: [2.32, 10.30, 5.90], fov: 58 },
};

function breakupDebris(group, material) {
  const debris = new THREE.Group();
  debris.name = 'endurance-breakup-debris';
  const into = bin();
  for (let i = 0; i < 102; i += 1) {
    const drift = hash(i * 4 + 3) ** 2;
    const c = [drift * 5.9, (hash(i * 7 + 15) - 0.5) * (2.7 + 3 * drift), hash(i * 9 + 19) * 5.8 - 2.9];
    const d = 0.018 + 0.11 * hash(i * 23 + 6) ** 2;
    const corners = [add(c, [-d, 0, 0]), add(c, [d * 0.5, -d, -d * 0.22]), add(c, [d * 0.3, d * 0.57, d])];
    tri(into, corners, Z, [[0, 0], [1, 0], [0.5, 1]]);
    tri(into, corners, times(Z, -1), [[0, 0], [1, 0], [0.5, 1]]);
  }
  mesh(debris, into, material, 'endurance-debris-plates');
  group.add(debris);
  return debris;
}

// The broken module keeps the same skin and UVs. The missing inner corner shows
// its framing and the exposed separation between the backing and the skin.
function tornSkin(group, materials) {
  const shell = bin();
  const metal = bin();
  const { at, z, along, out } = frame(BREAK_DEGREES, CANT[BREAK_MODULE]);
  const { W, D } = SHEETS.striped;
  const point = ([r, u], d = 0) => at(u - W / 2, RING.ri + r, D / 2 - d);
  const torn = [[0.16, 0], [1.11, 0.28], [0.97, 0.52], [1.55, 0.78],
    [1.16, 1.13], [1.53, 1.43], [0.67, 1.89], [0.93, 2.27], [0.39, W]];
  const outer = RING.ro - RING.ri - RING.chamfer;
  // Quads between matching rows keep the jagged edge without filling its concavities.
  for (let row = 1; row < torn.length; row += 1) {
    const [a, b] = [torn[row - 1], torn[row]];
    const tips = [a, b, [outer, b[1]], [outer, a[1]]];
    quad(shell, tips.map((p) => point(p)), z, tips.map(([u, v]) => [u / AW, v / AH]));
    quad(metal, [point(a), point(b), point(b, 0.13), point(a, 0.1)], times(out, -1));
    if (row % 2 === 0) {
      const tip = point([b[0] - 0.28, b[1] - 0.15], -0.31);
      tri(metal, [point(a), point(b), tip], z, [[0, 0], [1, 0], [0.5, 1]]);
    }
  }
  for (const u of [0.48, 1.02, 1.57, 2.10]) {
    block(metal, point([0.56, u], 0.24), [out, along, z], [0.48, 0.038, 0.055]);
  }
  const patch = new THREE.Group();
  patch.name = 'endurance-torn-module-face';
  patch.position.set(-HUB[0], -HUB[1], 0);    // the module's node stands on the wheel's axis
  mesh(patch, shell, materials.striped, 'endurance-riven-skin').receiveShadow = true;
  mesh(patch, metal, materials.chineEdge, 'endurance-exposed-bracing').receiveShadow = true;
  group.add(patch);
  return patch;
}

function inspection(view, lostModule, intact, severedJoints, detached, materials) {
  const offset = new THREE.Vector3(...round(BREAK_DEGREES, 7.5)).sub(new THREE.Vector3(HUB[0], HUB[1], 0));
  const skin = lostModule.getObjectByName('endurance-drifting-module-striped');
  const hubAt = new THREE.Vector3(HUB[0], HUB[1], 0);
  const tilt = new THREE.Quaternion();
  let before = null;
  let debris = null;
  let torn = null;
  let gargantuaView = null;

  return (shot, progress = 1) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const broken = shot === '04' || shot === '43';
    const slingshot = shot === '44' || shot === '45';
    const detachedCraft = shot === '03' || shot === '04' || shot === '15' || shot === '16' || shot === '17' || shot === '45';
    if (before) {
      view.spin.quaternion.copy(before.spin);
      view.spin.position.copy(before.spinAt);
      view.cradle.visible = before.cradle;
      for (const [child, visible] of before.ground) child.visible = visible;
      if (gargantuaView) {
        gargantuaView.position.copy(before.holeAt ?? gargantuaView.position);
        gargantuaView.scale.copy(before.holeScale ?? gargantuaView.scale);
        gargantuaView.visible = before.holeVisible ?? false;
      }
      before = null;
    }
    lostModule.position.set(0, 0, 0);
    lostModule.rotation.set(0, 0, 0);
    skin.geometry.setDrawRange(0, Infinity);
    for (const group of severedJoints) group.visible = true;
    for (const { source, ghost } of detached.ranges) {
      source.geometry.setDrawRange(0, Infinity);
      if (ghost) ghost.visible = false;
    }
    if (debris) debris.visible = false;
    if (torn) torn.visible = false;
    if (shot == null) return;

    const ground = view.root.children.filter((child) => child.userData.ground).map((child) => [child, child.visible]);
    before = { spin: view.spin.quaternion.clone(), spinAt: view.spin.position.clone(), cradle: view.cradle.visible, ground };
    for (const [child] of ground) child.visible = false;
    if (shot === '03') view.spin.rotateZ(-0.70);
    if (broken) {
      const wide = shot === '04';
      view.spin.rotation.set(p * 0.30, p * -0.42, p * (wide ? 2.15 : -0.53));
      // The separated module turns about its own centre, away from the torn joint.
      lostModule.rotation.set(p * 0.37, p * -0.39, p * 0.56);
      tilt.copy(lostModule.quaternion);
      lostModule.position.copy(offset).sub(offset.clone().applyQuaternion(tilt));
      lostModule.position.addScaledVector(new THREE.Vector3(...(wide ? [3.9, -0.9, 1.65] : [-0.7, -1.35, 1.54])), p);
      for (const group of severedJoints) group.visible = p <= 0.01;
      debris ??= breakupDebris(view.body, materials.charcoal);
      debris.visible = p > 0.01;
      debris.position.fromArray(round(BREAK_DEGREES, 7.2));
      debris.position.x += 1.65 * p;
      debris.position.y -= 0.3 * p;
      debris.position.z += 0.55 * p;
      debris.quaternion.identity();
      if (wide) debris.quaternion.copy(view.spin.quaternion).invert();
      if (wide) debris.rotateZ(Math.PI - 0.14);
      debris.scale.set(wide ? 5.6 : 1, wide ? 1.6 : 1, 1);
      if (p > 0.01) {
        torn ??= tornSkin(lostModule, materials);
        torn.visible = true;
        skin.geometry.setDrawRange(0, intact);
      }
    }
    if (detachedCraft) {
      if (shot === '03' || shot === '04') {
        const offset = shot === '03' ? [-64, -11, 18] : [-33, 14, 24];
        tilt.copy(view.spin.quaternion).invert();
        detached.group.position.fromArray(offset).multiplyScalar(p).applyQuaternion(tilt);
      } else if (shot === '15' || shot === '16') detached.group.position.set(0, 0, (shot === '15' ? 0.25 : 0.056) * p);
      else if (shot === '17') detached.group.position.set(4.8 * p, -5.2 * p, 2.4 * p);
      else detached.group.position.set(5.2 * p, 1.1 * p, 1.9 * p);
      for (const range of detached.ranges) {
        const { source, start, end } = range;
        if (!range.ghost) {
          const geometry = new THREE.BufferGeometry();
          for (const [name, attribute] of Object.entries(source.geometry.attributes)) geometry.setAttribute(name, attribute);
          geometry.setIndex(source.geometry.index);
          geometry.setDrawRange(start, end - start);
          const ghost = new THREE.Mesh(geometry, source.material);
          ghost.name = `${source.name}-detached`;
          ghost.castShadow = source.castShadow;
          ghost.receiveShadow = source.receiveShadow;
          ghost.position.copy(source.position);
          ghost.quaternion.copy(source.quaternion);
          ghost.scale.copy(source.scale);
          (range.holder ?? detached.group).add(ghost);
          range.ghost = ghost;
        }
        if (shot !== '03') source.geometry.setDrawRange(0, start);
        range.ghost.visible = true;
      }
    }
    if (slingshot) {
      gargantuaView ??= view.root.getObjectByName('endurance-gargantua') ?? gargantua();
      if (!gargantuaView.parent) view.root.add(gargantuaView);
      before.holeAt = gargantuaView.position.clone();
      before.holeScale = gargantuaView.scale.clone();
      before.holeVisible = gargantuaView.visible && view.lamps.length > 0;
      const camera = new THREE.Vector3(...INSPECTION[shot].at);
      const way = new THREE.Vector3(...INSPECTION[shot].look).sub(camera).normalize();
      gargantuaView.position.copy(hubAt).addScaledVector(way, GARGANTUA.far);
      gargantuaView.position.y += 390;
      gargantuaView.scale.setScalar(2.5);
      gargantuaView.visible = true;
    }
  };
}

// The hull as Blender models it (blender/ in this folder writes hull.glb): every model paint drawn
// with the ship's own material for it, the worked skins, plates, stencils and glass laid on the
// model's metre UVs; the wheel is the node the page spins, the fore craft, the drifting module and
// the hatch are nodes on their own pivots.
const BYTES = await read(new URL('./hull.glb', import.meta.url));
const PAINTED = [];                                 // each mesh's paint name, in the order the model is walked
model(new THREE.Group(), BYTES, new Proxy({}, { get: (_, name) => Object.assign(new THREE.MeshBasicMaterial(), { name }) })).root.traverse((child) => {
  if (child.isMesh) PAINTED.push(child.material.name);
});
const NAMES = { ring: 'ring', walked: 'walked', helm_rim: 'helm-rim', drifting: 'drifting-module', joints_gap: 'breakup-joints', hub: 'hub', ranger_fore: 'fore' };

// A pictured material laid by the metre: its pictures repeat once every w by h metres.
function metric(material, w, h) {
  const made = material.clone();
  for (const key of ['map', 'bumpMap', 'emissiveMap', 'normalMap']) {
    if (!material[key]) continue;
    made[key] = material[key].clone();
    made[key].wrapS = made[key].wrapT = THREE.RepeatWrapping;
    made[key].repeat.set(1 / w, 1 / h);
    made[key].needsUpdate = true;
  }
  return made;
}

// The skins in sheets of enamelled metal (hullglb.js, "Plating"), the machinery of the hub in dark
// worn ones. The modules stand at every angle round the wheel, so onWheel() lays their sheets along
// each module, not the ship's axes; at the lowest graphics level the plain paint is drawn.
const SPAN = 6;                                     // sheets to one tile of the default layout (hullglb.js)
const SHEET = 0.8;                                  // metres of a usual sheet: five or so along a module
const enamel = (plain, more) => ({ plain, plated: { finish: 'painted', sheet: SHEET, tint: 0.86, ...more } });
const worked = (plain, more) => ({ plain, plated: { finish: 'weathered', sheet: SHEET, ...more } });

// Each paint of the model and the ship's material for it (measures.py PAINTS).
function paintsOf(M, m) {
  // The modules' skin: the warm plates picture and frame 11's fine ribbing, with no windows, bands or
  // hatch drawn on it; the model carries those as its own pieces.
  const ribbed = () => {
    const made = M.white.clone();
    made.normalMap = M.ribs.clone();
    made.normalMap.wrapS = made.normalMap.wrapT = THREE.RepeatWrapping;
    made.normalMap.repeat.set(1 / 0.26, 1);
    made.normalMap.needsUpdate = true;
    made.normalScale = new THREE.Vector2(0.35, 0.35);
    return made;
  };
  const charcoal = M.charcoal.clone();
  charcoal.color.set('#6A747B');
  return {
    skin: enamel(ribbed()),
    skin2: enamel(ribbed()),
    seam: { color: SEAM, rough: 0.7 },
    strip: { color: STRIP, rough: 0.6, metal: 0.1 },
    pane: { color: PANE, rough: 0.58, metal: 0.08 },
    glass: { color: GLASS, kind: 'glass' },
    lit_window: { color: '#A7C5D7', kind: 'lamp', bright: 0.62 },
    glass_module: M.moduleGlass,
    flag: M.flag,
    white: enamel(M.white),
    grey: enamel(M.grey),
    dark: M.dark,
    charcoal: worked(charcoal),
    seam_dark: { color: '#3A4147', rough: 0.75 },
    scales: M.scales,
    pod: M.pod,
    chine: worked(M.chineEdge),
    ribbed: M.darkRibbed,
    fitting: M.fittings,
    ranger_body: M.rangerBody,
    ranger_top: enamel(metric(M.rangerTop, CRAFT_SHEET.length, CRAFT_SHEET.y), { map: false }),
    stern: M.stern,
    collar: M.collar,
    gasket: M.gasket,
    reveal: M.reveal,
    glass_ranger: M.rangerGlass,
    lit_glass: M.litGlass,
    nozzle: M.nozzle,
    bell: M.bell,
    ranger_nozzle: M.rangerNozzle,
    lamp_red: M.lamp,
    leaf: { color: '#3E4247', rough: 0.55, metal: 0.25 },
    ring_metal: { color: '#8C959A', rough: 0.45, metal: 0.6, kind: 'metal' },
    gantry: { color: '#8C9196', rough: 0.7, metal: 0.3 },
    tread: { color: '#5E6368', rough: 0.85, metal: 0.2 },
    cradle: m.dark,
  };
}

// Today's names for the model's paints, so each mesh is called as the code-built one was.
const HEAPS = { skin: 'striped', skin2: 'plain', chine: 'chineEdge', ribbed: 'darkRibbed', fitting: 'fittings', ranger_body: 'rangerBody', ranger_top: 'rangerTop', glass_ranger: 'rangerGlass', lit_glass: 'litGlass', glass_module: 'moduleGlass', ranger_nozzle: 'rangerNozzle', lamp_red: 'lamp' };

// The wheel's plated surfaces, their sheets laid along the module they are on: out from the hub, along
// the ring and fore and aft, each face from the side it looks to. Done once for each piece of the
// model, which every hull read from it shares; no triangle moves.
const ON_WHEEL = new WeakMap();
const WHEEL = new Set(['ring', 'walked', 'helm_rim', 'drifting', 'joints_gap']);
function onWheel(source, toShip) {
  if (ON_WHEEL.has(source)) return ON_WHEEL.get(source);
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const { position, uv1 } = geometry.attributes;
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const step = TAU / 12;
  for (let i = 0; i < position.count; i += 3) {
    const points = [a, b, c].map((p, k) => p.fromBufferAttribute(position, i + k).applyMatrix4(toShip));
    const turn = -step * Math.round(Math.atan2(a.x + b.x + c.x - 3 * HUB[0], 3 * HUB[1] - a.y - b.y - c.y) / step);
    for (const p of points) p.set(p.x - HUB[0], p.y - HUB[1], p.z).applyAxisAngle(AFT_AXIS, turn);  // the module turned to the bottom of the wheel: x along the ring, y out
    n.subVectors(b, a).cross(FACE.subVectors(c, a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    points.forEach((p, k) => {
      const [u, v] = z >= x && z >= y ? [p.y, p.x] : x >= y ? [p.y, p.z] : [p.x, p.z];
      uv1.setXY(i + k, u / (SHEET * SPAN), v / (SHEET * SPAN));
    });
  }
  ON_WHEEL.set(source, geometry);
  return geometry;
}
const AFT_AXIS = new THREE.Vector3(0, 0, 1);
const FACE = new THREE.Vector3();

// What the plating leaves out: the modules keep frame 11's fine ribbing, the craft its drawn skin.
function sheeted(made, paints) {
  made.root.updateWorldMatrix(true, true);
  const back = made.root.matrixWorld.clone().invert();
  made.root.traverse((child) => {
    if (!child.isMesh || !child.material.userData.plated) return;
    const { material, userData: { surface } } = child;
    const { plain } = paints[surface.paint];
    if (surface.paint === 'skin' || surface.paint === 'skin2') Object.assign(material, { normalMap: plain.normalMap, normalScale: plain.normalScale });
    if (surface.paint === 'ranger_top') material.map = plain.map;
    if (WHEEL.has(surface.node)) child.geometry = onWheel(child.geometry, back.clone().multiply(child.matrixWorld));
  });
}

// The flag's patch: its UVs stretched to the whole picture.
function flagged(made) {
  const uv = made.geometry.attributes.uv;
  if (!uv) return;
  made.geometry = made.geometry.clone();
  const at = made.geometry.attributes.uv;
  let [u0, v0, u1, v1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < at.count; i += 1) {
    u0 = Math.min(u0, at.getX(i)); u1 = Math.max(u1, at.getX(i));
    v0 = Math.min(v0, at.getY(i)); v1 = Math.max(v1, at.getY(i));
  }
  for (let i = 0; i < at.count; i += 1) at.setXY(i, (at.getX(i) - u0) / ((u1 - u0) || 1), (at.getY(i) - v0) / ((v1 - v0) || 1));
}

// The fittings' picture holds three kinds side by side. Each disc of a 'fitting' mesh (the joints'
// end faces, the stubs' cell faces, the hub's ports) takes the third of its kind, (j + aft) % 3 as
// joints.py gives, with joint j by its angle round the hub.
function fitted(made) {
  const geometry = made.geometry.clone();
  made.geometry = geometry;
  const at = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: at.count }, (_, i) => i);
  const key = (i) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 1000)).join();
  const root = new Map();
  const find = (k) => { while (root.get(k) !== k) k = root.get(k); return k; };
  for (let i = 0; i < at.count; i += 1) if (!root.has(key(i))) root.set(key(i), key(i));
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map((i) => find(key(i)));
    root.set(b, a);
    root.set(find(c), a);
  }
  const groups = new Map();
  for (let i = 0; i < at.count; i += 1) {
    const k = find(key(i));
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  }
  for (const members of groups.values()) {
    const c = [0, 0, 0];
    for (const i of members) { c[0] += at.getX(i) / members.length; c[1] += at.getY(i) / members.length; c[2] += at.getZ(i) / members.length; }
    const extent = [0, 1, 2].map((d) => Math.max(...members.map((i) => Math.abs([at.getX(i), at.getY(i), at.getZ(i)][d] - c[d]))));
    const flat = extent.indexOf(Math.min(...extent));                    // the axis the disc faces
    const [p, q] = [0, 1, 2].filter((d) => d !== flat);
    const r = Math.max(extent[p], extent[q]) || 1;
    const deg = ((Math.atan2(c[0] - HUB[0], HUB[1] - c[1]) / DEG) + 360) % 360;
    const aft = c[2] < HUB[2] ? 1 : 0;
    const kind = (Math.floor(deg / 30) + aft) % 3;
    for (const i of members) {
      const v = [at.getX(i), at.getY(i), at.getZ(i)];
      uv.setXY(i, (kind + 0.5 + 0.48 * (v[p] - c[p]) / r) / 3, 0.5 + 0.48 * (v[q] - c[q]) / r);
    }
  }
  uv.needsUpdate = true;
}

export function build(g, m) {
  const M = materials();
  const paints = paintsOf(M, m);
  const made = model(g, BYTES, paints);
  sheeted(made, paints);
  const { nodes } = made;
  const spin = nodes.wheel;
  const body = new THREE.Group();                   // the ship's own coordinates, turning with the wheel
  body.name = 'endurance-body';
  body.position.set(-HUB[0], -HUB[1], 0);
  spin.add(body);
  // Every mesh called by its node and today's name for its paint, as the code-built ones were; the
  // flag's picture stretched over its patch.
  const used = {};
  let n = 0;
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const paint = PAINTED[n++];
    used[child.material.uuid] = child.material;
    if (paint === 'flag') flagged(child);
    if (paint === 'fitting') fitted(child);
    const node = ['hatch', ...Object.keys(NAMES)].find((key) => nodes[key] === child.parent);
    if (NAMES[node]) child.name = 'endurance-' + NAMES[node] + '-' + (HEAPS[paint] ?? paint);
    if (node === 'hatch') child.name = paint === 'ring_metal' ? 'endurance-hatch-docking-ring' : 'endurance-hatch-leaf';
  });
  for (const [node, name] of Object.entries(NAMES)) nodes[node].name = 'endurance-' + name;
  const ring = nodes.ring;
  const walked = nodes.walked;
  const helm = nodes.helm_rim;
  const drifting = nodes.drifting;
  const jointGap = nodes.joints_gap;
  const core = nodes.hub;
  const fore = nodes.ranger_fore;
  const collarSide = new THREE.Group();
  collarSide.name = 'endurance-detached-ranger';
  spin.add(collarSide);
  const holder = new THREE.Group();
  holder.position.copy(fore.position);
  holder.quaternion.copy(fore.quaternion);
  collarSide.add(holder);
  const ranges = [];
  fore.traverse((child) => {
    if (child.isMesh) ranges.push({ source: child, start: 0, end: (child.geometry.index ?? child.geometry.attributes.position).count, holder });
  });
  const hatch = nodes.hatch;
  hatch.name = 'endurance-hatch-hinge';
  const { cradle, gantry } = grounded(made, ['cradle', 'gantry']);
  cradle.name = 'endurance-cradle';
  gantry.name = 'endurance-gantry';

  // The red lamp at the spoke's head and its halo; a glow over each of the twelve nozzles.
  const lamp = glow(body, '#FF3B30', 0.39, 0.16, 7.28, 4.5, 0.76);
  lamp.name = 'endurance-spoke-lamp';
  const scratch = Object.fromEntries(Object.keys(M).map((name) => [name, bin()]));
  const jets = [];
  for (const k of PLAIN) jets.push(...engine(scratch, k));
  const flames = jets.map((at) => {
    const halo = glow(body, '#D9CCFF', 1.12, ...at, 0);
    halo.name = 'endurance-flame';
    halo.visible = false;
    return halo;
  });
  let triangles = 0;
  made.root.traverse((child) => {
    if (child.isMesh) triangles += (child.geometry.index ?? child.geometry.attributes.position).count / 3;
  });
  const spent = { hull: triangles, orbitLighting: 0 };
  const view = {
    root: g, spin, body, cradle, within: null, still: new THREE.Matrix4(), spun: [], frame: -1,
    camera: -1, inside: false, angle: 0, last: null, turning: false, burn: 0, nozzle: M.nozzle,
    bell: M.bell, flames, lamps: [], spent,
  };
  watched(ring, view, false);
  watched(core, view, false);
  watched(fore, view, false);
  watched(collarSide, view, false);
  watched(walked, view, true);
  for (const group of [helm, drifting, jointGap]) watched(group, view, false, true);
  fire(view, 0);
  if (FLOWN.out) {
    view.lamps = orbitLighting(g, { ...M, ...used });
    FLOWN.built.add(view);
    g.add(gargantua());
  }
  const inspect = inspection(view, drifting, Infinity, [jointGap], { ranges, group: collarSide }, M);
  holder.visible = false;
  view.inspect = (shot) => {
    inspect(shot);
    holder.visible = holder.children.some((child) => child.visible);  // the craft's copy shows only when it has pulled away
  };
  return { view, body, hatch };
}
