// The Endurance's hull: the ring ship of Interstellar, as the film shows her (frames in design.md,
// section 5). A ring of twelve separate box modules, each with its long side out from the hub,
// eight carrying a long double strip of grey panels and four plain white, with real dark gaps
// between them, joined near their inner ends by short round joints with a round fitting facing out;
// one thick plated spoke from the hub down to the bottom module, a red lamp at its foot; and in the
// middle a dense charcoal hub with the two Rangers docked across it: the first on its aft face, its
// hatch in its top (the way aboard), the second its twin on the fore face, both off-white with the
// field of angular window cut-outs, and a faceted grey Lander at either end of the hub. Each of the
// four plain modules carries on its aft face a square dark engine block with three big round
// nozzles that burn white-violet as she leaves.
//
// Drawn far under the film's size so it fits its berth (plan.js gives every number), the ring
// stands on its edge across the berth facing the aisle, the bottom module on a plain low cradle that
// stays behind when she flies. Everything that turns with the ring hangs from `spin`, about the hub's
// axis; the gantry and the Ranger's hatch leaf are boarding.js's.
//
// Skins are drawn on canvases and their ribbing is a normal map, so the detail costs no triangles;
// every piece is gathered into one heap per material and group, so the hull is drawn in a few dozen
// calls by every camera that sees it: the hangar's, the windows' and the outside camera's.
import { THREE, std, basic, ball, box, glow, canvasTex } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { HUB, RING, PLAIN, SPOKE, HUBBOX, AFT_FACE, FORE_FACE, RANGER, RANGERS, LANDERS, SILL, WALKED, round } from './plan.js';
import { outline } from './boarding.js';
import { hash, bin, quad, block, mesh } from './kit.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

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
const Z = [0, 0, 1];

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
function drum(into, a, b, rA, rB, { sides = 16, inward = false, caps = [] } = {}) {
  const axis = unit(sub(b, a));
  const [side, up] = basis(axis);
  const long = Math.hypot(...sub(b, a));
  const way = (t) => add(times(side, Math.cos(t)), times(up, Math.sin(t)));
  const girth = (rA + rB) * Math.PI;
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const [n0, n1] = [way(t0), way(t1)].map((n) => (inward ? times(n, -1) : n));
    const corners = [add(a, times(way(t0), rA)), add(b, times(way(t0), rB)), add(b, times(way(t1), rB)), add(a, times(way(t1), rA))];
    const uvs = [[(k / sides) * girth, 0], [(k / sides) * girth, long], [((k + 1) / sides) * girth, long], [((k + 1) / sides) * girth, 0]];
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
function faceted(into, c, axes, half, cut) {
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
      poly(into, ring.map(point), point(facing).map((x, d) => x - c[d]), ring.map((p) => uvOf(p, i)));
    }
  }
  for (const su of [-1, 1]) for (const sv of [-1, 1]) for (const sw of [-1, 1]) {
    const s = [su, sv, sw];
    const corners = [0, 1, 2].map((i) => s.map((x, d) => x * (half[d] - (d === i ? cut : 0))));
    tri(into, corners.map(point), sub(point(s.map((x, d) => x * half[d])), c), corners.map((p) => [p[0] + p[2], p[1]]));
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
const AH = 9.5;
const PPM = 100;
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
      pen.fill();
      if (rounding) {
        pen.lineJoin = 'round';
        pen.lineWidth = rounding * ppm;
        pen.strokeStyle = colour;
        pen.stroke();
      }
    },
    dot(x, y, r, colour) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.arc(X(x), Y(y), r * ppm, 0, TAU);
      pen.fill();
    },
  };
}

const SKIN = '#D8DBDA';     // the modules' cold off-white
const SEAM = '#A9AEB0';     // a panel seam
const GLASS = '#0C1216';    // a window's dark glass
const LIT = '#3D86B8';      // the blue light inside a window (11)
const STRIP = '#7C8287';    // the frame of the double strip (01)
const PANE = '#B3BDC2';     // its grey panels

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
        s.rect(0.9, y.fore + 0.5, 2.6, y.fore + W - 0.5, '#CFD3D2');
        s.rect(0.95, y.fore + 0.55, 2.55, y.fore + W - 0.55, SKIN);
        s.rect(0.2, y.fore + W / 2 - 0.12, 0.44, y.fore + W / 2 + 0.12, '#8F9599');
        s.dot(3.1, y.fore + W / 2, 0.09, '#8F9599');
      }
    }
    // The sides as 11 shows one: two triangular windows at the chamfered (outer) end, a row of eight
    // rounded trapezoid windows lit blue along the top, under them a smooth band of four hinged
    // panels with handles, a grey square inset at the inner end.
    const top = y.side + D;
    const windows = [];
    for (let i = 0; i < 8; i += 1) {
      const x = 0.62 + i * 0.31;
      const lean = i % 3 === 1 ? 0.08 : -0.05;
      windows.push([[x, top - 0.5], [x + 0.24, top - 0.5], [x + 0.24 + lean, top - 0.13], [x + lean, top - 0.13]]);
    }
    windows.push([[3.04, top - 0.62], [3.3, top - 0.2], [3.04, top - 0.2]]);
    windows.push([[3.04, top - 1.08], [3.3, top - 1.08], [3.04, top - 0.72]]);
    if (!lit) {
      seams(s, 0, y.side, AW, top, 0.72);
      s.rect(0.05, y.side + 0.22, 0.6, top - 0.3, '#A4A9AC');
      s.rect(0.1, y.side + 0.27, 0.55, top - 0.35, '#B6BABC');
      const [b0, b1] = [y.side + 0.24, top - 0.62];
      s.rect(0.72, b0, 2.9, b1, '#E3E5E4');
      for (let i = 0; i < 4; i += 1) {
        const x = 0.72 + i * 0.545;
        s.line(x, b0, x, b1, '#9AA0A3', 1.6);
        s.rect(x + 0.24, (b0 + b1) / 2 - 0.08, x + 0.3, (b0 + b1) / 2 + 0.08, '#4A5055');
        for (const yy of [b0 + 0.08, b1 - 0.08]) s.rect(x + 0.04, yy - 0.015, x + 0.12, yy + 0.015, '#7D8387');
        s.dot(x + 0.27, b1 - 0.2, 0.02, '#7D8387');
        s.dot(x + 0.27, b0 + 0.2, 0.02, '#7D8387');
      }
      for (const points of windows) s.shape(points, '#1A1F23', 0.07);
      for (const points of windows) s.shape(points, GLASS, 0.03);
    }
    for (const points of windows.slice(0, 8)) {
      const [a, b, , d] = points;
      s.shape([[a[0] + 0.05, a[1] + 0.07], [b[0] - 0.08, b[1] + 0.07], [d[0] + 0.08, d[1] - 0.12], [d[0] + 0.03, d[1] - 0.1]], lit ? '#2F78A8' : LIT);
    }
    if (lit) return;
    // The outer end, the chamfers and the inner end: plates, a small hatch, dark fittings.
    seams(s, 0, y.outer, W, y.outer + D - 2 * c, 0.65);
    s.rect(W / 2 - 0.25, y.outer + 0.12, W / 2 + 0.25, y.outer + D - 2 * c - 0.12, '#C5C9CA');
    seams(s, 0, y.chamf, W, y.chamf + CL, 0.5);
    s.rect(0, y.inner, W, y.inner + D, '#BABEC0');
    seams(s, 0, y.inner, W, y.inner + D, 0.5, '#8E9497');
    s.rect(W / 2 - 0.45, y.inner + D / 2 - 0.45, W / 2 + 0.45, y.inner + D / 2 + 0.45, '#5A6064');
    s.dot(W / 2, y.inner + D / 2, 0.32, '#3A3F43');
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
      const shade = 200 + Math.floor(hash(r * 17 + i * 13 + 5) * 40);
      pen.fillStyle = `rgb(${shade}, ${shade}, ${shade + 2})`;
      pen.fillRect(x * k + k, rows[r] * k + k, (wide - 2) * k, (rows[r + 1] - rows[r] - 2) * k);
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

// The Ranger's top, 7 by 3 m as seen from aft (x to the right, its nose at the right-hand end):
// off-white plates, and toward the nose the field of about twenty irregular angular window cut-outs,
// larger toward the base and mirrored about the middle (09, 10), small stencilled marks.
const v0 = (j, dv) => 0.08 + j * (dv + 0.07);
const RANGER_SHEET = { x: RANGER.nose - RANGER.long, y: RANGER.at[1] - RANGER.wide / 2, ppm: 110 };
function rangerTop(pen, w, h) {
  const s = metres(pen, h, RANGER_SHEET.ppm);
  const mid = RANGER.wide / 2;
  s.rect(0, 0, RANGER.long, RANGER.wide, '#7C8184');
  for (let i = 0; i < 9; i += 1) s.line(0.4 + i * 0.72, 0.2, 0.4 + i * 0.72, RANGER.wide - 0.2, '#55595C', 1.4);
  for (const y of [0.55, 1.5, 2.45]) s.line(0.1, y, RANGER.long - 0.1, y, '#55595C', 1.2);
  for (let i = 0; i < 24; i += 1) s.rect(hash(i + 3) * 6.6, hash(i + 9) * 2.8, hash(i + 3) * 6.6 + 0.3 + hash(i) * 0.4, hash(i + 9) * 2.8 + 0.14, i % 2 ? '#6C7073' : '#8A8E91');
  // The cut-outs: a mosaic of about twenty rounded polygonal openings of very different sizes, the
  // largest in the middle, not mirrored, with thick pillars between them (08, 09, 10). Each pixel of
  // the field takes the nearest of the seeds, the edge to the others a soft minimum so the corners
  // round off; near that edge it is pillar, else glass, blended over a pixel so no edge steps.
  const half = (x) => (x < 4.3 ? 1.15 : x < 5.9 ? 1.15 - ((x - 4.3) / 1.6) * 0.45 : 0.7 - ((x - 5.9) / 1.1) * 0.56);
  const seeds = [[4.75, mid + 0.08, 0], [5.25, mid - 0.32, 1]];
  for (let i = 2; i < 26; i += 1) {
    const x = 3.95 + hash(i * 13 + 2) * 2.8;
    const reach = Math.max(0.1, half(x) - 0.2);
    const v = (hash(i * 7 + 5) * 2 - 1) * reach;
    if (Math.abs(v) < 0.42 && Math.abs(x - 5.0) < 0.6) continue;  // the big middle panes stand alone
    seeds.push([x, mid + v, i]);
  }
  const ppm = RANGER_SHEET.ppm;
  const [x0, x1] = [3.8, 6.85];
  const [px0, pw, ph] = [Math.floor(x0 * ppm), Math.ceil((x1 - x0) * ppm), Math.round(RANGER.wide * ppm)];
  const image = pen.getImageData?.(px0, 0, pw, ph);
  for (let j = 0; image?.data && j < ph; j += 1) {
    const y = (h - j - 0.5) / ppm;
    for (let i = 0; i < pw; i += 1) {
      const x = (px0 + i + 0.5) / ppm;
      const room = half(x) - 0.16 - Math.abs(y - mid);
      const ends = Math.min(x - 3.92, 6.78 - x);
      if (room <= 0 || ends <= 0) continue;
      const ds = seeds.map((seed) => Math.hypot((x - seed[0]) * 1.15, y - seed[1]));
      let k1 = 0;
      for (let k = 1; k < ds.length; k += 1) if (ds[k] < ds[k1]) k1 = k;
      let sum = 0;
      for (let k = 0; k < ds.length; k += 1) if (k !== k1) sum += Math.exp(-(ds[k] - ds[k1]) / 2 / 0.035);
      const edge = Math.min(-0.035 * Math.log(sum), room, ends);
      const at = (j * pw + i) * 4;
      const glint = hash(seeds[k1][2] * 3 + 1) > 0.7 ? 0.5 + 0.5 * Math.sin((x + y) * 9) : 0;
      const glass = [10 + 34 * glint, 15 + 40 * glint, 21 + 48 * glint];
      const pillar = [52, 56, 60];
      const inGlass = Math.min(1, Math.max(0, (edge - 0.085) * ppm + 0.5));
      const inPillar = Math.min(1, Math.max(0, (edge - 0.066) * ppm + 0.5));
      if (inPillar <= 0) continue;
      for (let c = 0; c < 3; c += 1) {
        const want = pillar[c] + (glass[c] - pillar[c]) * inGlass;
        image.data[at + c] = Math.round(image.data[at + c] + (want - image.data[at + c]) * inPillar);
      }
    }
  }
  if (image?.data) pen.putImageData(image, px0, 0);
  // Small stencils by the hatch and on the nose.
  for (const [x, y, n, size] of [[2.35, 2.62, 5, 7], [5.0, 0.45, 4, 6]]) {
    pen.save();
    pen.translate(2 * x * RANGER_SHEET.ppm, 0);
    pen.scale(-1, 1);
    stencil(pen, x * RANGER_SHEET.ppm, h - y * RANGER_SHEET.ppm, n, size, '#2A2D30');
    pen.restore();
  }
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
  const skinRibs = shared(ribs(2, 32, 0.2));
  skinRibs.repeat.set((AW * 70) / 2, 1);
  const panelRibs = shared(ribs(2, 32, 0.3));
  panelRibs.repeat.set(36, 1);
  MADE = {
    striped: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.striped, false)),
    stripedLit: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.striped, true)),
    plain: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.plain, false)),
    plainLit: tex(AW * PPM, AH * PPM, skinSheet(SHEETS.plain, true)),
    skinRibs,
    panelRibs,
    plates: tex(512, 512, plates, true),
    scales: tex(256, 256, scales, true),
    fittings: tex(384, 128, fittings),
    ranger: tex(Math.round(RANGER.long * RANGER_SHEET.ppm), Math.round(RANGER.wide * RANGER_SHEET.ppm), rangerTop),
    flag: tex(96, 52, flag),
  };
  return MADE;
}

// The hull's materials, made for each hull built; their textures are shared.
function materials() {
  const T = sheets();
  const lit = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.05, ...o.more });
  const skin = (map, glowMap) => lit('#FFFFFF', { rough: 0.62, more: { map, normalMap: T.skinRibs, normalScale: new THREE.Vector2(0.35, 0.35), emissiveMap: glowMap, emissive: '#FFFFFF' } });
  return {
    striped: skin(T.striped, T.stripedLit),
    plain: skin(T.plain, T.plainLit),
    white: lit('#E3E5E4', { rough: 0.6, more: { map: T.plates } }),
    grey: lit('#A2A7AA', { rough: 0.55, metal: 0.15 }),
    dark: lit('#2C3034', { rough: 0.7, metal: 0.2 }),
    charcoal: lit('#383C41', { rough: 0.72, metal: 0.2, more: { map: T.plates } }),
    scales: lit('#4A4F54', { rough: 0.6, metal: 0.3, more: { map: T.scales } }),
    pod: lit('#54585D', { rough: 0.62, metal: 0.15, more: { map: T.plates } }),
    ribbed: lit('#8C9195', { rough: 0.5, metal: 0.25, more: { normalMap: T.panelRibs, normalScale: new THREE.Vector2(0.6, 0.6) } }),
    darkRibbed: lit('#55595E', { rough: 0.55, metal: 0.3, more: { normalMap: T.panelRibs, normalScale: new THREE.Vector2(0.6, 0.6) } }),
    fittings: lit('#FFFFFF', { rough: 0.6, more: { map: T.fittings } }),
    rangerBody: lit('#44484C', { rough: 0.65, metal: 0.1, more: { map: T.plates } }),
    rangerTop: lit('#8A8F92', { rough: 0.6, metal: 0.1, more: { map: T.ranger } }),
    flag: lit('#FFFFFF', { rough: 0.7, more: { map: T.flag } }),
    nozzle: basic('#1E1F24', { fog: false }),
    rangerNozzle: basic('#16171B', { fog: false }),
    lamp: basic('#FF3B30', { fog: false }),
  };
}

///////////////
// The ring (01, 02, 03, 06, 07, 11)
///////////////

// Module k's frame: `deg` round from the bottom of the wheel, its radial and tangent axes, and a point
// `u` along the ring, `r` out from the hub and `w` fore of the ring's plane.
function frame(deg) {
  const t = deg * DEG;
  const out = [Math.sin(t), -Math.cos(t), 0];
  const along = [Math.cos(t), Math.sin(t), 0];
  const at = (u, r, w = 0) => [HUB[0] + r * out[0] + u * along[0], HUB[1] + r * out[1] + u * along[1], HUB[2] + w];
  return { out, along, at };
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
  const { out, along, at } = frame(k * 30);
  const uv = (x, yy) => [x / AW, yy / AH];
  for (const s of [1, -1]) {
    // Fore and aft faces: x out from the inner end, y along the ring.
    const place = (x, yy, lift) => at(yy - a, ri + x, s * (d + lift));
    poly(skin, [place(0, 0, 0), place(0, W, 0), place(rc - ri, W, 0), place(rc - ri, 0, 0)], [0, 0, s], [uv(0, 0), uv(0, W), uv(rc - ri, W), uv(rc - ri, 0)]);
    if (!plain) for (const v of [W / 2 - 0.42, W / 2 + 0.42]) tray(skin, place, (x, yy) => uv(x, yy), [0, 0, s], [0.5, 3.3], [v - 0.31, v + 0.31], 0.035);
    // The sides: x out from the inner end, y fore and aft from the aft edge.
    const facing = times(along, s);
    const side = [[0, 0], [rc - ri, 0], [ro - ri, c], [ro - ri, D - c], [rc - ri, D], [0, D]];
    const onSide = (x, yy, lift = 0) => at(s * (a + lift), ri + x, yy - d);
    poly(skin, side.map(([x, yy]) => onSide(x, yy)), facing, side.map(([x, yy]) => uv(x, y.side + yy)));
    tray(skin, onSide, (x, yy) => uv(x, y.side + yy), facing, [0.72, 2.9], [0.24, D - 0.62], 0.025);
    // The chamfers.
    const lower = (u) => at(u, rc, s * d);
    const upper = (u) => at(u, ro, s * (d - c));
    quad(skin, [lower(-a), lower(a), upper(a), upper(-a)], unit(add(out, times(Z, s))), [uv(0, y.chamf), uv(W, y.chamf), uv(W, y.chamf + CL), uv(0, y.chamf + CL)]);
  }
  const ends = [[-a, -d + c], [a, -d + c], [a, d - c], [-a, d - c]];
  poly(skin, ends.map(([u, w]) => at(u, ro, w)), out, ends.map(([u, w]) => uv(u + a, y.outer + w + d - c)));
  const inner = [[-a, -d], [a, -d], [a, d], [-a, d]];
  poly(skin, inner.map(([u, w]) => at(u, ri, w)), times(out, -1), inner.map(([u, w]) => uv(u + a, y.inner + w + d)));
  // Fittings on the inner end and the outer end, and a coupling box under each side's band.
  const axes = [along, out, Z];
  block(heaps.grey, at(0, ri - 0.06, 0), axes, [0.3, 0.06, 0.3]);
  for (const s of [-1, 1]) block(heaps.dark, at(s * 0.72, ri - 0.06, s * 0.45), axes, [0.18, 0.06, 0.12], ['+v']);
  block(heaps.grey, at(0.5, ro + 0.05, 0.1), axes, [0.3, 0.05, 0.22], ['-v']);
  for (const s of [-1, 1]) block(heaps.grey, at(s * (a + 0.05), ri + 0.32, 0), axes, [0.05, 0.2, 0.28], [s > 0 ? '-u' : '+u']);
  return plain ? engine(heaps, k) : [];
}

// The joint between module j and the next: a short round boss standing fore and aft at RING.joint
// out from the hub, a round fitting on its fore face (a ring of cells, hexagon cells or a spoked
// wheel, 06, 07, 14), a short round arm along the ring into each module's side with a collar where
// it meets it, and a row of small round couplings on the boss's outer side (11).
function joint(heaps, j, stub = false) {
  const { along, at } = frame((j + 0.5) * 30);
  const r = RING.jointR;
  const long = RING.deep / 2 - 0.2;
  drum(heaps.white, at(0, RING.joint, -long), at(0, RING.joint, long), r, r, { sides: 16 });
  const kind = j % 3;
  const rect = [kind / 3, 0, (kind + 1) / 3, 1];
  disc(heaps.fittings, at(0, RING.joint, long), Z, r, 16, rect);
  disc(heaps.fittings, at(0, RING.joint, -long), times(Z, -1), r, 16, [0, 0, 1 / 3, 1]);
  annulus(heaps.grey, at(0, RING.joint, long + 0.012), Z, r * 0.88, r + 0.02, 16);
  drum(heaps.white, at(-0.62, RING.joint, 0), at(0.62, RING.joint, 0), 0.3, 0.3, { sides: 12 });
  for (const s of [-1, 1]) drum(heaps.grey, at(s * 0.3, RING.joint, 0), at(s * 0.4, RING.joint, 0), 0.36, 0.36, { sides: 12, caps: ['a'] });
  for (let i = 0; i < 4; i += 1) {
    const p = at(0, RING.joint + r + 0.04, -0.36 + i * 0.24);
    drum(heaps.grey, sub(p, times(along, 0.2)), add(p, times(along, 0.2)), 0.05, 0.05, { sides: 6 });
  }
  // A ring airlock beside an engine module: a short round stub standing out from the boss, closed
  // by a round hatch of cells, in the plans' tunnels.
  if (stub) {
    const { out } = frame((j + 0.5) * 30);
    const foot = at(0, RING.joint + r + 0.08);
    const tip = at(0, RING.joint + r + 0.55);
    drum(heaps.white, foot, tip, 0.2, 0.2, { sides: 14 });
    annulus(heaps.grey, add(tip, times(out, 0.01)), out, 0.12, 0.23, 14);
    disc(heaps.fittings, add(tip, times(out, 0.012)), out, 0.12, 14, [0, 0, 1 / 3, 1]);
  }
}

///////////////
// The spoke and the hub (01, 06, 07, 08, 09, 12, 13, 14, 15, 16)
///////////////

// The spoke: plated cylinders of two diameters from the hub straight down to module 0, white, its
// sections next to the hub darker (07), a red lamp at its foot on the hub.
function spoke(heaps, g, m) {
  const { at } = frame(SPOKE.module * 30);
  // Three plated segments of the larger diameter with thinner collars between: the one at the hub
  // dark, the middle one white over a grey lower third, the outer one white (07).
  const runs = [
    [SPOKE.from, 3.2, SPOKE.r + 0.04, 'charcoal'],
    [3.2, 3.36, SPOKE.rThin, 'grey'],
    [3.36, 3.7, SPOKE.r, 'grey'],
    [3.7, 4.36, SPOKE.r, 'white'],
    [4.36, 4.52, SPOKE.rThin, 'grey'],
    [4.52, 5.5, SPOKE.r, 'white'],
    [5.5, SPOKE.to + 0.1, SPOKE.rThin, 'grey'],
  ];
  for (const [from, to, r, heap] of runs) drum(heaps[heap], at(0, from), at(0, to), r, r, { sides: 20, caps: ['a', 'b'] });
  // Bands where the plates meet.
  for (const r of [2.7, 3.7, 4.0, 5.0]) drum(heaps.grey, at(0, r - 0.03), at(0, r + 0.03), SPOKE.r + 0.06, SPOKE.r + 0.06, { sides: 20 });
  const lampAt = at(0, SPOKE.from + 0.55, SPOKE.r + 0.04);
  ball(g, 0.07, m.lamp, ...lampAt, 10, 8, false);
  const halo = glow(g, '#FF3B30', 0.75, ...lampAt, 0.85);
  halo.name = 'endurance-spoke-lamp';
}

// The Ranger (07, 15, 16), docked across the hub's aft face, nose toward +x, its top facing aft.
// Flat and wide: a hexagonal section, a sharp chine along each side wider than its top and belly,
// its nose tapering and its top sloping toward the belly. The flat top aft of the nose carries the
// hatch (cut through it, the hollow behind left clear, the leaf boarding.js's); the nose's top the
// field of windows.
const RANGER_SECTIONS = [
  // x, top's half width, chine's half width and z, belly's half width
  [RANGER.nose - RANGER.long, 1.15, 1.6, 2.0, 1.2],
  [1.2, 1.15, 1.62, 2.05, 1.15],
  [2.8, 0.7, 1.0, 2.15, 0.72],
  [RANGER.nose, 0.14, 0.24, 2.3, 0.16],
];
function rangerTopZ(x) {
  if (x <= 1.2) return RANGER.top;
  if (x <= 2.8) return RANGER.top + ((x - 1.2) / 1.6) * 0.22;
  return RANGER.top + 0.22 + ((x - 2.8) / (RANGER.nose - 2.8)) * 0.48;
}
function ranger(heaps, n) {
  const R = RANGERS[n];
  const dir = n === 0 ? 1 : -1;                              // the second twin is the first mirrored through its belly
  const mz = (z) => R.belly + dir * (z - RANGER.belly);      // a z of the first Ranger, on this one
  const out = -dir;                                          // z of its top's outward side
  const y0 = R.at[1];
  const zb = R.belly;
  const uvTop = (p) => [(p[0] - RANGER_SHEET.x) / RANGER.long, (p[1] - RANGER_SHEET.y) / RANGER.wide];
  const ring = ([x, top, chine, zc, belly]) => [
    [x, y0 - top, mz(rangerTopZ(x))], [x, y0 + top, mz(rangerTopZ(x))], [x, y0 + chine, mz(zc)],
    [x, y0 + belly, zb], [x, y0 - belly, zb], [x, y0 - chine, mz(zc)],
  ];
  const rings = RANGER_SECTIONS.map(ring);
  for (let i = 0; i < rings.length - 1; i += 1) {
    const [p, q] = [rings[i], rings[i + 1]];
    const middle = [(p[0][0] + q[0][0]) / 2, y0, (R.top + zb) / 2];
    for (let e = 0; e < 6; e += 1) {
      const f = (e + 1) % 6;
      const corners = [p[e], q[e], q[f], p[f]];
      const centre = times(corners.reduce((sum, c) => add(sum, c), [0, 0, 0]), 0.25);
      const outward = sub(centre, middle);
      if (e === 0) {
        if (i === 0 && n === 0) continue;  // the flat top over the hatch is cut below
        quad(heaps.rangerTop, corners, outward, corners.map(uvTop));
      } else if (e === 1 || e === 5) quad(heaps.ribbed, corners, outward, corners.map((c) => [c[0] * 2.5, c[2]]));  // ribbed side panels
      else if (e === 3) quad(heaps.rangerBody, corners, outward, corners.map((c) => [c[0], c[1] + c[2]]));
      else quad(heaps.dark, corners, outward, corners.map((c) => [c[0], c[1] + c[2]]));                              // the dark chines
    }
  }
  const capUv = (c) => [c[1], c[2]];
  poly(heaps.rangerBody, rings[0], [-1, 0, 0], rings[0].map(capUv));
  poly(heaps.rangerBody, rings[rings.length - 1], [1, 0, 0], rings[rings.length - 1].map(capUv));
  if (n === 0) {
    // The flat top, the hatch's opening cut through it.
    const [xa, top] = [RANGER_SECTIONS[0][0], RANGER_SECTIONS[0][1]];
    const shape = new THREE.Shape([[xa, y0 - top], [1.2, y0 - top], [1.2, y0 + top], [xa, y0 + top]].map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes.push(new THREE.Path(outline(0, 6).map(([x, y]) => new THREE.Vector2(SILL[0] + x, SILL[1] + y)).reverse()));
    const flat = new THREE.ShapeGeometry(shape, 6);
    const p = flat.attributes.position;
    const index = flat.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const corners = [0, 1, 2].map((k) => [p.getX(index[i + k]), p.getY(index[i + k]), RANGER.top]);
      tri(heaps.rangerTop, corners, [0, 0, -1], corners.map(uvTop));
    }
    flat.dispose();
  }
  // Two engines at the tail, thrusters at its corners, a hump on the top's nose end, a ribbed grey
  // band across its base, and the ribbed docking cylinder from its belly to the hub's docking ring,
  // a lip and a narrower stepped collar under it (15, 16).
  const tail = RANGER_SECTIONS[0][0];
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const s of [-1, 1]) {
    const c = [tail, y0 + s * 0.6, mz(2.1)];
    drum(heaps.dark, c, add(c, [-0.32, 0, 0]), 0.3, 0.36, { sides: 14 });
    drum(heaps.dark, add(c, [-0.32, 0, 0]), c, 0.33, 0.27, { sides: 14, inward: true });
    disc(heaps.rangerNozzle, add(c, [-0.05, 0, 0]), [-1, 0, 0], 0.28, 14);
    for (const x of [tail + 0.35, 0.9]) faceted(heaps.grey, [x, y0 + s * 1.05, mz(RANGER.top) + out * 0.05], axes, [0.2, 0.14, 0.08], 0.05);
  }
  faceted(heaps.grey, [-1.9, y0, mz(RANGER.top) + out * 0.09], axes, [0.8, 0.5, 0.12], 0.08);
  block(heaps.ribbed, [tail + 0.36, y0, mz(RANGER.top) + out * 0.07], axes, [0.36, RANGER_SECTIONS[0][1] + 0.04, 0.07]);
  const face = n === 0 ? AFT_FACE : FORE_FACE;
  const gap = Math.abs(zb - face);
  const up = (d) => [0, y0, face - dir * d];                // d out from the hub's face toward the belly
  const pz = face - dir * 0.025;
  const panel = [[-1.75, y0 - 1.75, pz], [1.75, y0 - 1.75, pz], [1.75, y0 + 1.75, pz], [-1.75, y0 + 1.75, pz]];
  quad(heaps.scales, panel, [0, 0, -dir], panel.map(([x, y]) => [(x + 1.75) * 1.4, (y - y0 + 1.75) * 1.4]));
  annulus(heaps.grey, up(0.03), [0, 0, -dir], 1.02, 1.22, 28);
  drum(heaps.dark, up(0.03), up(0.06), 1.22, 1.22, { sides: 28 });
  drum(heaps.grey, up(0.03), up(gap * 0.28), 0.74, 0.74, { sides: 24 });
  drum(heaps.grey, up(gap * 0.28), up(gap * 0.34), 1.08, 1.08, { sides: 28, caps: ['a'] });
  drum(heaps.darkRibbed, up(gap * 0.34), up(gap), 0.84, 0.84, { sides: 24 });
  for (let i = 0; i < 26; i += 1) {
    const t = ((i + 0.5) / 26) * TAU;
    const way = [Math.cos(t), Math.sin(t), 0];
    const c = add(up(gap * 0.67), times(way, 0.9));
    block(heaps.ribbed, c, [[-way[1], way[0], 0], way, [0, 0, 1]], [0.075, 0.06, gap * 0.3 - 0.01]);
  }
}

// The two Landers (08, 09, 10): the angular faceted grey pods in the ring's plane at either end of
// the hub, each two or three faceted blocks, white and mid-grey, with a small square port on its
// fore face and a round fitting of cells on its outer end.
function landers(heaps) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const L of LANDERS) {
    const [x, y, z] = L.at;
    const [hx, hy, hz] = L.half;
    const side = Math.sign(y - HUB[1]);
    faceted(heaps.pod, L.at, axes, [hx, hy, hz], 0.42);
    faceted(heaps.pod, [x + 0.12, y + side * 0.06, z + hz + 0.16], axes, [hx * 0.68, hy * 0.6, 0.2], 0.18);
    faceted(heaps.darkRibbed, [x - hx * 0.25, y + side * hy * 0.72, z - hz * 0.35], axes, [hx * 0.55, hy * 0.42, hz * 0.5], 0.14);
    faceted(heaps.grey, [x + hx * 0.95, y, z - hz * 0.2], axes, [0.22, hy * 0.55, hz * 0.55], 0.1);
    block(heaps.dark, [x + hx * 0.4, y, z + hz + 0.37], axes, [0.18, 0.18, 0.02]);
    for (const k of [-1, 1]) block(heaps.dark, [x - hx * 0.35, y + k * 0.32, z + hz + 0.37], axes, [0.12, 0.08, 0.02]);
    const c = [x - hx + 0.05, y, z - 0.1];
    const end = add(c, [-0.2, 0, 0]);
    drum(heaps.grey, c, end, 0.26, 0.26, { sides: 14 });
    disc(heaps.fittings, add(end, [-0.004, 0, 0]), [-1, 0, 0], 0.25, 14, [1 / 3, 0, 2 / 3, 1]);
  }
}

// The engine block of a plain module (12): a square dark block on its aft face (-z), out toward the
// outer end, with three big round nozzles in a tight cluster that nearly fill it, glowing white-violet
// in the burn. Returns where the glow of each nozzle sits.
function engine(heaps, k) {
  const { out, along, at } = frame(k * 30);
  const face = -RING.plainDeep / 2;
  const r0 = RING.ro - 1.5;
  block(heaps.dark, at(0, r0, face - 0.2), [along, out, Z], [0.98, 0.98, 0.2]);
  return [[-0.47, -0.29], [0.47, -0.29], [0, 0.5]].map(([du, dr]) => {
    const base = at(du, r0 + dr, face - 0.4);
    const tip = at(du, r0 + dr, face - 0.66);
    drum(heaps.grey, base, tip, 0.42, 0.46, { sides: 20 });
    drum(heaps.dark, tip, base, 0.43, 0.38, { sides: 20, inward: true });
    annulus(heaps.grey, tip, times(Z, -1), 0.43, 0.465, 20);
    disc(heaps.nozzle, add(base, [0, 0, -0.04]), times(Z, -1), 0.4, 20);
    return at(du, r0 + dr, face - 0.9);
  });
}

// The hub (01, 07, 08, 09, 13, 14): a dense charcoal cluster in the ring's plane. A drum with
// angular blocks round it, a long panelled underside, and a junction off its fore face with arms to
// three sides and a big round port of cells. The craft and the pods docked at it are ranger()'s and
// landers(); the engines are on the plain modules.
function hub(heaps) {
  const [hx, hy, hz] = HUB;
  const { r, deep } = HUBBOX;
  const X = [1, 0, 0];
  const Y = [0, 1, 0];
  drum(heaps.charcoal, [hx, hy, AFT_FACE], [hx, hy, FORE_FACE], 1.65, 1.65, { sides: 12, caps: ['a', 'b'] });
  faceted(heaps.charcoal, [hx, hy + 1.75, hz], [X, Y, Z], [1.15, 0.5, deep / 2], 0.16);
  faceted(heaps.charcoal, [hx, hy - 1.95, hz], [X, Y, Z], [r, 0.3, deep / 2 + 0.12], 0.1);
  for (const s of [-1, 1]) {
    faceted(heaps.charcoal, [hx + s * 1.85, hy + 0.2, hz], [X, Y, Z], [0.42, 0.85, deep / 2 - 0.15], 0.14);
    faceted(heaps.charcoal, [hx + s * 1.3, hy - 1.35, hz - 0.2], [X, Y, Z], [0.45, 0.4, 0.7], 0.12);
    faceted(heaps.charcoal, [hx + s * 1.25, hy + 1.45, hz + 0.25], [X, Y, Z], [0.4, 0.45, 0.6], 0.12);
    // A row of plates along the underside, and the round ported cylinder at its end (13).
    for (let i = 0; i < 4; i += 1) block(heaps.dark, [hx + s * (0.3 + i * 0.5), hy - 2.27, hz + 0.3], [X, Y, Z], [0.22, 0.03, 0.55], ['+v']);
  }
  for (const s of [-1, 1]) {
    faceted(heaps.charcoal, [hx - 0.9, hy + s * 1.98, AFT_FACE - 0.32], [X, Y, Z], [1.9, 0.32, 0.32], 0.1);
    faceted(heaps.charcoal, [hx + 1.9, hy + s * 1.7, AFT_FACE - 0.2], [X, Y, Z], [0.5, 0.4, 0.2], 0.08);
  }
  drum(heaps.charcoal, [hx - 2.25, hy - 1.95, hz], [hx - 2.75, hy - 1.95, hz], 0.32, 0.32, { sides: 14 });
  disc(heaps.fittings, [hx - 2.75, hy - 1.95, hz], [-1, 0, 0], 0.3, 14, [0, 0, 1 / 3, 1]);
  // The junction off the fore face, above the second Ranger: its big round port of cells, and arms
  // out to three sides, one ending in a spoked fitting.
  const j = [hx, hy + 2.0, FORE_FACE];
  drum(heaps.charcoal, j, add(j, [0, 0, 0.55]), 0.62, 0.62, { sides: 18 });
  disc(heaps.fittings, add(j, [0, 0, 0.55]), Z, 0.6, 18, [0, 0, 1 / 3, 1]);
  annulus(heaps.grey, add(j, [0, 0, 0.56]), Z, 0.56, 0.66, 18);
  const arm = add(j, [0, 0, 0.28]);
  for (const [way, long, end] of [[X, 1.25, 2], [[-1, 0, 0], 1.0, 1], [Y, 0.8, 0]]) {
    const tip = add(arm, times(way, long));
    drum(heaps.white, add(arm, times(way, 0.5)), tip, 0.24, 0.24, { sides: 12 });
    drum(heaps.grey, tip, add(tip, times(way, 0.22)), 0.33, 0.33, { sides: 14 });
    disc(heaps.fittings, add(tip, times(way, 0.22)), way, 0.31, 14, [end / 3, 0, (end + 1) / 3, 1]);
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
  if (view.lamps[0]?.visible) renderer.shadowMap.needsUpdate = true;  // her own key throws shadows that move as the ring turns
  view.root.updateWorldMatrix(true, false);
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  view.root.worldToLocal(EYE_AT);
  view.inside = !!view.within?.(EYE_AT.toArray());
  if (view.inside) {
    ROOT_BACK.copy(view.root.matrixWorld).invert();
    SPIN_BACK.multiplyMatrices(view.spin.matrix, view.body.matrix).invert();
    view.still.multiplyMatrices(view.root.matrixWorld, SPIN_BACK).multiply(ROOT_BACK);
  }
  return view.inside;
}

// Every mesh under `group`: drawn as it is from outside; from inside the rooms the walked modules
// are left out, and the rest drawn still, since the rooms turn with the ring.
function watched(group, view, walked) {
  group.traverse((made) => {
    if (!made.isMesh) return;
    view.spun.push(made);
    const kept = new THREE.Matrix4();
    let moved = false;
    made.onBeforeRender = (renderer, scene, camera) => {
      if (moved || !fromRooms(view, renderer, camera)) return;
      kept.copy(made.matrixWorld);
      if (walked) made.matrixWorld.copy(NOWHERE);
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
function fire(view, k) {
  view.burn = k;
  view.nozzle.color.copy(COLD).lerp(HOT, k);
  for (const halo of view.flames) {
    halo.material.opacity = 0.9 * k;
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
const GARGANTUA = { at: [0.32, 0.18, 1], far: 5200, r: 520 };
function gargantua() {
  const g = new THREE.Group();
  g.name = 'endurance-gargantua';
  const way = new THREE.Vector3(...GARGANTUA.at).normalize().multiplyScalar(GARGANTUA.far);
  g.position.set(HUB[0] + way.x, HUB[1] + way.y, HUB[2] + way.z);
  const R = GARGANTUA.r;
  const glowRing = (r0, r1, inner, outer, size = 512) => canvasTex(size, 8, (pen, w) => {
    const ramp = pen.createLinearGradient(0, 0, w, 0);
    ramp.addColorStop(0, inner);
    ramp.addColorStop(0.18, inner);
    ramp.addColorStop(1, outer);
    pen.fillStyle = ramp;
    pen.fillRect(0, 0, w, 8);
  });
  const radial = (geometry, r0, r1) => {
    const p = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - r0) / (r1 - r0), 0.5);
    return geometry;
  };
  const additive = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const hole = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.MeshBasicMaterial({ color: '#000000', fog: false }));
  const disc = new THREE.Mesh(radial(new THREE.RingGeometry(R * 1.25, R * 3.4, 96, 1), R * 1.25, R * 3.4), additive(glowRing(0, 1, 'rgba(255,236,200,1)', 'rgba(150,70,20,0)')));
  disc.rotation.set(Math.PI / 2 - 0.07, 0, 0.18);
  const halo = new THREE.Mesh(radial(new THREE.RingGeometry(R * 1.0, R * 1.55, 96, 1), R * 1.0, R * 1.55), additive(glowRing(0, 1, 'rgba(255,244,222,1)', 'rgba(170,90,30,0)')));
  const toEye = new THREE.Vector3();
  halo.onBeforeRender = (renderer, scene, camera) => {
    halo.lookAt(toEye.setFromMatrixPosition(camera.matrixWorld));
    halo.updateMatrixWorld();
  };
  hole.renderOrder = 1;
  for (const made of [hole, disc, halo]) made.frustumCulled = false;
  g.add(hole, disc, halo);
  return g;
}

export function build(g, m) {
  const M = materials();
  // Everything that turns with the ring is hung from `spin`, about the hub's axis; `body` puts the
  // hull's own coordinates back under it.
  const spin = new THREE.Group();
  spin.position.set(HUB[0], HUB[1], 0);
  g.add(spin);
  const body = new THREE.Group();
  body.position.set(-HUB[0], -HUB[1], 0);
  spin.add(body);
  const ring = new THREE.Group();
  const walked = new THREE.Group();
  const core = new THREE.Group();
  ring.name = 'endurance-ring';
  walked.name = 'endurance-walked';
  core.name = 'endurance-hub';
  body.add(ring, walked, core);
  const heapsOf = () => Object.fromEntries(Object.keys(M).map((name) => [name, bin()]));
  const rim = heapsOf();
  const inner = heapsOf();
  const hubs = heapsOf();
  // The twelve modules, and the joints between them: those between two walked modules are left out
  // with them from inside the rooms.
  const jets = [];
  for (let k = 0; k < 12; k += 1) jets.push(...module(WALKED.has(k) ? inner : rim, k));
  // Ring airlocks on the joint beside each engine module.
  const AIRLOCKS = new Set([1, 4, 7, 10]);
  for (let j = 0; j < 12; j += 1) joint(WALKED.has(j) && WALKED.has((j + 1) % 12) ? inner : rim, j, AIRLOCKS.has(j));
  // The small US flag on the side band of module 3, at the band's end toward the hub (11).
  {
    const { along, at } = frame(90);
    const lift = RING.wide / 2 + 0.03;
    const [r0, r1, w0, w1] = [RING.ri + 0.78, RING.ri + 1.0, -RING.deep / 2 + 1.0, -RING.deep / 2 + 1.12];
    quad(rim.flag, [at(-lift, r0, w0), at(-lift, r1, w0), at(-lift, r1, w1), at(-lift, r0, w1)], times(along, -1), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  spoke(hubs, core, M);
  ranger(hubs, 0);
  ranger(hubs, 1);
  landers(hubs);
  hub(hubs);
  for (const [heaps, group] of [[rim, ring], [inner, walked], [hubs, core]]) {
    for (const [name, into] of Object.entries(heaps)) {
      const made = mesh(group, into, M[name], `endurance-${group.name.slice(10)}-${name}`);
      if (made) made.castShadow = made.receiveShadow = !['nozzle', 'rangerNozzle', 'lamp', 'flag', 'fittings'].includes(name);
    }
  }
  const flames = jets.map((at) => {
    const halo = glow(core, '#D9CCFF', 1.9, ...at, 0);
    halo.name = 'endurance-flame';
    halo.visible = false;
    return halo;
  });
  // The cradle: a keel block under the bottom module's outer face, and a saddle on a post under each
  // of its neighbours, lying on its outer face. It stays on the berth, and does not turn.
  const cradle = ground(g);
  cradle.name = 'endurance-cradle';
  box(cradle, 2.4, HUB[1] - RING.ro, 0.85, m.dark, 0, (HUB[1] - RING.ro) / 2, HUB[2]);
  for (const s of [-1, 1]) {
    const { out, along } = frame(s * 30);
    const at = add(add([HUB[0], HUB[1], HUB[2]], times(out, RING.ro + 0.07)), times(along, -s * 0.4));
    const saddle = box(cradle, 1.4, 0.14, 1.0, m.dark, at[0], at[1], at[2]);
    saddle.rotation.z = (s * Math.PI) / 6;
    box(cradle, 0.4, at[1], 0.8, m.dark, at[0], at[1] / 2, at[2]);
  }
  // What the rooms see: `within` says whether a point of the hull is in them (plan.js inRooms, set
  // by the ship file); `angle` is the ring's turn.
  const view = { root: g, spin, body, cradle, within: null, still: new THREE.Matrix4(), spun: [], frame: -1, camera: -1, inside: false, angle: 0, last: null, turning: false, burn: 0, nozzle: M.nozzle, flames, lamps: [] };
  watched(ring, view, false);
  watched(core, view, false);
  watched(walked, view, true);
  fire(view, 0);
  // Off the berth she flies in a system's own light, its sun often behind her and its sky lending
  // her shaded side its colour. A hard cold key carried with her, high on her right and before her,
  // throws her shadows across the modules and leaves the faces away from it near black; a weaker
  // cold light from high aft on her left keeps her aft faces white, not cream (01, 02, 09, 11).
  // Only a hull built while she is out has them, lit once its cradle is put away (turn).
  if (FLOWN.out) {
    // Her paint is taken down by half and her own key doubled, so the system's light and the tint of
    // its sky are a small share of what lights her: cold white faces, near-black shadow sides.
    for (const material of Object.values(M)) if (material.isMeshStandardMaterial) material.color.multiplyScalar(0.5);
    const lamps = [];
    for (const [colour, power, way, shadow] of [['#F4F7FA', 6.2, [22, 26, 30], true], ['#E6EDF5', 0.55, [-18, 20, -30], false]]) {
      const lamp = new THREE.DirectionalLight(colour, power);
      lamp.position.set(HUB[0] + way[0], HUB[1] + way[1], HUB[2] + way[2]);
      lamp.target.position.set(...HUB);
      if (shadow) {
        lamp.castShadow = true;
        lamp.shadow.mapSize.set(2048, 2048);
        Object.assign(lamp.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 5, far: 90 });
        lamp.shadow.bias = -0.0004;
        lamp.shadow.normalBias = 0.03;
      }
      lamp.visible = false;
      g.add(lamp, lamp.target);
      lamps.push(lamp);
    }
    view.lamps = lamps;
    FLOWN.built.add(view);
    g.add(gargantua());
  }
  return { view, body };
}
