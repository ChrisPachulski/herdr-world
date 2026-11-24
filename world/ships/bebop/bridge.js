// The Bebop's bridge, in the crown of the head over the hangar's forward end, as the series drew it
// (frames 23 to 28 of the reference board): a flat deck behind a faceted bay of three tall panes in
// heavy dark frames, the outer two raked back, a wheel frame in each (a ring, a bar across and a
// hub), the middle pane's head notched down in a V under the hood. Along the middle pane's foot the
// low console and its four screens, purple and green, one of them the Gate Public Corporation's
// search screen with the ship's registry. On the centreline Jet's helm: a tall-backed brown padded
// seat with a grey rectangular frame round its headrest and thick grey pipes bent round it, and
// before it the mustard console of two slabs split by a ribbed seam, a slot of red lights in its
// top, the levers that take her out and bring her home, a dark instrument strip along its back edge
// with the gauges and the radar repeater, and the yoke under it. On the starboard side the mustard
// grid console with its glowing blue-white grid and dome knob, the three blue screens hung overhead
// in a row facing port (the middle one the sessions), the red stool with its ring foot rest, and a
// hazard-striped pillar. In the port wall aft, the octagonal hatch from the landing, its round door
// swung open on a big hinge.
//
// Everything is in the room's coordinates (plan.js): the hangar's floor at y = 0, the glass toward
// +z, port toward +x. The many small parts are gathered into one heap for each material; those in
// the shared materials of kit.js are joined with the rest of the zone (bebop.js). The printed faces
// are cells of one canvas, the atlas; the screens that change are canvases of their own.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, LAYOUT, BAY, PANES, BRIDGE, MONITOR } from './plan.js';
import { COLOURS, LAMPS, FACE, hash, unit, surfaces, bin, quad, block, cube, rod, pipe, mesh, hitBox, plate, wall, ring, spokes, paneWheels, gauge, toggles, panes, lamp, fill as fillLight, gate, blink, sessionKey, ranked, STATE, WORD, EMPTY, grime, hazardStripes } from './kit.js';
import { SECONDS as JUMP, shine } from './gate.js';

export const AREAS = PLAN_AREAS.bridge;
export const DOORWAYS = PLAN_DOORWAYS.bridge;

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const neg = (a) => [-a[0], -a[1], -a[2]];
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AFTWARD = [-1, 0, 0];  // the right hand of someone facing the glass

///////////////
// Measurements
///////////////

const R = LAYOUT.bridge;
const FLOOR = BRIDGE;
const ROOF = R.roof;
const SIDE = R.side;      // the side walls, either side, aft of the flare
const FLARE = R.flare;    // where the side walls start, aft of the outer panes
const AFT = R.aft;        // the aft wall
const SILL = BAY.sill;
const HEAD = BAY.head;
const NOTCH = BAY.notch;
const CORNERS = BAY.corners;

// The room's outline on the floor, starboard round to port and aft: the bay's sill line, the flare
// back to the side walls, the side walls, the aft wall.
const OUTLINE = [...CORNERS, [SIDE, FLARE], [SIDE, AFT], [-SIDE, AFT], [-SIDE, FLARE]];

// Each pane's frame: across its plane `u` (along the sill, starboard to port), up it `v` (leaning
// back), and `n` into the room, with its four corners (plan.js PANES: lower starboard, lower port,
// upper port, upper starboard).
const FRAMES = PANES.map(([a, b, c, d]) => {
  const u = unit(sub(b, a));
  const v = unit(sub(d, a));
  return { a, b, c, d, u, v, n: neg(unit(cross(u, v))) };
});
// Where two panes' heads meet, seen from above: the head line of each pane, crossed with the next's.
function meet([p, q], [r, s]) {
  const [d1, d2] = [[q[0] - p[0], q[2] - p[2]], [s[0] - r[0], s[2] - r[2]]];
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  const t = ((r[0] - p[0]) * d2[1] - (r[2] - p[2]) * d2[0]) / den;
  return [p[0] + d1[0] * t, p[2] + d1[1] * t];
}
const JOINS = [meet([FRAMES[0].d, FRAMES[0].c], [FRAMES[1].d, FRAMES[1].c]), meet([FRAMES[1].d, FRAMES[1].c], [FRAMES[2].d, FRAMES[2].c])];
const HEADLINE = [[FRAMES[0].d[0], FRAMES[0].d[2]], JOINS[0], JOINS[1], [FRAMES[2].c[0], FRAMES[2].c[2]]];
const BAR = 0.13;    // a pane frame's width in the glass's plane
const DEPTH = 0.09;  // and how far it stands into the room

// The helm console before the seat (frame 25): two mustard slabs split by a ribbed seam, in profile
// as [z, y]: the back toward the seat, the slope the instrument strip lies on, the top running
// forward and down round a full rounded nose, the front.
const HC = LAYOUT.helmConsole;
const HELMBOX = { z: [HC.at[1] - HC.half[1], HC.at[1] + HC.half[1]], x: [HC.at[0] - HC.half[0], HC.at[0] + HC.half[0]] };
const H_OUT = [[HELMBOX.z[0], FLOOR], [HELMBOX.z[0], HC.top - 0.2], [HELMBOX.z[0] + 0.15, HC.top - 0.01], [HELMBOX.z[0] + 0.2, HC.top], [-1.28, HC.top - 0.04], [-1.19, HC.top - 0.09], [HELMBOX.z[1], HC.top - 0.17], [HELMBOX.z[1], FLOOR]];
const SLABS = [[HELMBOX.x[0], -0.17], [-0.11, HELMBOX.x[1]]];  // starboard and port, the seam between
const SEAM = -0.14;
const topAt = (z) => lerp(H_OUT[3][1], H_OUT[4][1], clamp((z - H_OUT[3][0]) / (H_OUT[4][0] - H_OUT[3][0])));

// The low console along the middle pane's foot (frame 23), in profile as [z, y]: the toe, the kick,
// the sloping face with its four screens, the top running back to the glass.
const LC = LAYOUT.consoles;
const LOWX = [LC.at[0] - LC.half[0], LC.at[0] + LC.half[0]];
const L_OUT = [[0.48, FLOOR], [0.02, FLOOR], [0.02, 4.86], [LC.at[1] - LC.half[1], 4.9], [LC.at[1] - LC.half[1], 5.0], [0.2, LC.top], [0.48, LC.top]];

// The grid console (frame 26), in section as [x, y], run along z.
const GR = LAYOUT.grid;
const GRIDBOX = { x: [GR.at[0] - GR.half[0], GR.at[0] + GR.half[0]], z: [GR.at[1] - GR.half[1], GR.at[1] + GR.half[1]] };
const G_OUT = [[GRIDBOX.x[0], FLOOR], [GRIDBOX.x[0], GR.top - 0.1], [GRIDBOX.x[0] + 0.04, GR.top - 0.03], [GRIDBOX.x[0] + 0.1, GR.top], [GRIDBOX.x[1] - 0.1, GR.top], [GRIDBOX.x[1] - 0.04, GR.top - 0.03], [GRIDBOX.x[1], GR.top - 0.1], [GRIDBOX.x[1], FLOOR]];

// The three blue screens overhead, facing port and tipped down toward whoever stands at the grid
// console: right along them aft, up and out.
const SC = LAYOUT.screens;
const TIP = 0.44;
const SCREEN_N = [Math.cos(TIP), -Math.sin(TIP), 0];
const SCREEN_R = [0, 0, -1];
const SCREEN_U = cross(SCREEN_N, SCREEN_R);

// The octagonal hatch in the port wall (frame 38): its middle, the band's middle `apothem` from it,
// the band's width and depth through the wall; flat at top, bottom and sides, its bottom band under
// the floor so the deck runs through. Its round door swung open forward against the wall inside.
const BD = LAYOUT.bridgeDoor;
const HATCH = { c: [SIDE, FLOOR + 1.0, BD.at[1]], apothem: 1.06, band: 0.1, deep: 0.16, door: 0.98 };
const OCTAGON = Array.from({ length: 8 }, (_, k) => {
  const a = ((k + 0.5) / 8) * TAU;
  const r = HATCH.apothem / Math.cos(Math.PI / 8);
  return [HATCH.c[2] + Math.cos(a) * r, HATCH.c[1] + Math.sin(a) * r];
});

// The atlas: every printed face is one cell of it, [x, y, width, height] in pixels, about 400 a
// metre, at the face's own proportions.
const ATLAS = [2048, 1024];
const CELL = {
  helm: [0, 0, 600, 97],           // the helm console's instrument strip
  low: [0, 100, 840, 139],         // the low console's face round its four screens
  lowTop: [0, 242, 840, 112],      // its top: the keypad and switches
  registry: [844, 100, 512, 290],  // the Gate Public Corporation's search screen (frame 44)
  chart: [1360, 100, 480, 290],    // the chart screen
  grid: [0, 360, 500, 264],        // the grid console's glowing display (frame 26)
  blueA: [504, 400, 320, 234],     // the two outer overhead screens
  blueB: [828, 400, 320, 234],
  overhead: [1152, 400, 480, 128], // the breaker panel hung over the aft walkway
  scope: [1636, 400, 236, 236],    // the radar repeater's green face
  kick: [504, 640, 600, 96],       // a kick panel's louvres
};

// Where things lie on the printed faces, in the cell's pixels.
const LOW_SCREENS = [0, 1, 2, 3].map((i) => [20 + i * 210, 12, 190 + i * 210, 106]);  // port to starboard: nav, drive, registry, chart
const DIALS = { helm: [[420, 49, 25], [482, 49, 25], [544, 49, 25]] };                // fuel, drive, gravity
const HELM_SPOTS = { radar: [180, 49, 32], caution: [44, 30] };
const SWITCHES = {
  helm: [[230, 50, 130, 5, 0b01101]],
  lowTop: [[40, 64, 260, 10, 0b1011001101], [330, 64, 200, 8, 0b01100101]],
  overhead: [[24, 52, 200, 8, 0b11011010], [256, 52, 200, 8, 0b01101101], [24, 112, 200, 8, 0b10010110], [256, 112, 200, 8, 0b11100011]],
};
const KEYS = { at: (i) => [612 + (i % 4) * 52 + 22, 8 + Math.floor(i / 4) * 25 + 11], punched: [7, 10, 8, 15], step: 0.32 };
const BREAKERS = [[240, 24], [240, 52], [240, 84], [240, 112]];

///////////////
// Pieces
///////////////

// A flat face to print on: its middle, its right and up (unit, square to each other), its size in
// metres, and the atlas cell (or a canvas size `px`) its pixels are counted in.
function surf(cell, c, right, up, w, h, px = null) {
  return { cell, c, right, up, n: cross(right, up), w, h, px: px ?? CELL[cell].slice(2) };
}
// The point of a face at pixel [px, py] of its cell, `lift` off it.
function spot(s, px, py, lift = 0) {
  const [cw, ch] = s.px;
  return add(add(add(s.c, s.right, (px / cw - 0.5) * s.w), s.up, (0.5 - py / ch) * s.h), s.n, lift);
}
const metres = (s, pixels) => (pixels / s.px[0]) * s.w;
function uvAt(cell, px, py) {
  const [x, y] = CELL[cell];
  return [(x + px) / ATLAS[0], 1 - (y + py) / ATLAS[1]];
}
// The part of a face from pixel [x0, y0] to [x1, y1], as one flat piece: mapped with the same part
// of its cell, with the whole of another cell (`cell`), or with the whole of a canvas of its own
// (`cell` null).
function patch(into, s, [x0, y0, x1, y1], lift = 0, cell = s.cell) {
  const corners = [spot(s, x0, y1, lift), spot(s, x1, y1, lift), spot(s, x1, y0, lift), spot(s, x0, y0, lift)];
  let uvs;
  if (cell === s.cell && cell) uvs = [uvAt(cell, x0, y1), uvAt(cell, x1, y1), uvAt(cell, x1, y0), uvAt(cell, x0, y0)];
  else if (cell) {
    const [, , w, h] = CELL[cell];
    uvs = [uvAt(cell, 0, h), uvAt(cell, w, h), uvAt(cell, w, 0), uvAt(cell, 0, 0)];
  }
  quad(into, corners, s.n, uvs);
}
const whole = (into, s, lift = 0) => patch(into, s, [0, 0, ...s.px], lift);

// A round flat piece about c facing n.
function disc(into, c, n, r, sides = 16) {
  const a = unit(cross(n, Math.abs(n[1]) > 0.9 ? X : Y));
  const b = cross(n, a);
  const at = (t) => add(add(c, a, Math.cos(t) * r), b, Math.sin(t) * r);
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    into.position.push(...c, ...at(t0), ...at(t1));
    into.normal.push(...n, ...n, ...n);
    into.uv.push(0.5, 0.5, 0.5 + 0.5 * Math.cos(t0), 0.5 + 0.5 * Math.sin(t0), 0.5 + 0.5 * Math.cos(t1), 0.5 + 0.5 * Math.sin(t1));
  }
}

// A round dial on a face at pixel [px, py], radius r pixels, mapped with the scope's cell.
function dial(into, s, px, py, r, lift = 0.003) {
  const c = spot(s, px, py, lift);
  const rm = metres(s, r);
  const at = (t) => add(add(c, s.right, Math.cos(t) * rm), s.up, Math.sin(t) * rm);
  const [x, y, w, h] = CELL.scope;
  const uv = (t) => [(x + w * (0.5 + 0.5 * Math.cos(t))) / ATLAS[0], 1 - (y + h * (0.5 - 0.5 * Math.sin(t))) / ATLAS[1]];
  const centre = uvAt('scope', w / 2, h / 2);
  for (let k = 0; k < 24; k += 1) {
    const [t0, t1] = [(k / 24) * TAU, ((k + 1) / 24) * TAU];
    into.position.push(...c, ...at(t0), ...at(t1));
    into.normal.push(...s.n, ...s.n, ...s.n);
    into.uv.push(...centre, ...uv(t0), ...uv(t1));
  }
}

// A raised ring round a dial or a scope on a face: `r` its inner radius in pixels, `wide` and `deep`
// in metres.
function bezel(into, s, px, py, r, wide = 0.012, deep = 0.012, sides = 18) {
  const r0 = metres(s, r);
  const r1 = r0 + wide;
  const at = (rr, t, lift) => add(add(spot(s, px, py, lift), s.right, Math.cos(t) * rr), s.up, Math.sin(t) * rr);
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const tm = (t0 + t1) / 2;
    const radial = add(s.right.map((v) => v * Math.cos(tm)), s.up, Math.sin(tm));
    quad(into, [at(r0, t0, deep), at(r1, t0, deep), at(r1, t1, deep), at(r0, t1, deep)], s.n);
    quad(into, [at(r1, t0, 0), at(r1, t1, 0), at(r1, t1, deep), at(r1, t0, deep)], radial);
    quad(into, [at(r0, t0, 0), at(r0, t0, deep), at(r0, t1, deep), at(r0, t1, 0)], neg(radial));
  }
}

// A box standing on a face over the pixels [x0, y0, x1, y1], `deep` proud of it.
function raised(into, s, [x0, y0, x1, y1], deep) {
  const half = [metres(s, Math.abs(x1 - x0)) / 2, ((Math.abs(y1 - y0) / s.px[1]) * s.h) / 2, deep / 2];
  block(into, spot(s, (x0 + x1) / 2, (y0 + y1) / 2, deep / 2), [s.right, s.up, s.n], half, ['-w']);
}

// A raised frame round a screen on a face.
function frame(into, s, [x0, y0, x1, y1], bar = 8, deep = 0.012) {
  raised(into, s, [x0 - bar, y0 - bar, x1 + bar, y0], deep);
  raised(into, s, [x0 - bar, y1, x1 + bar, y1 + bar], deep);
  raised(into, s, [x0 - bar, y0, x0, y1], deep);
  raised(into, s, [x1, y0, x1 + bar, y1], deep);
}

// The bats of a face's printed toggles (SWITCHES), each standing out of its nut up or down as
// printed.
function bats(into, s) {
  for (const [x, y, w, count, ups] of SWITCHES[s.cell] ?? []) {
    const r = (w / count) * 0.32;
    for (let i = 0; i < count; i += 1) {
      const cx = x + (w * (i + 0.5)) / count;
      const up = ((ups >> i) & 1) === 1;
      disc(into, spot(s, cx, y, 0.003), s.n, metres(s, r * 0.9), 8);
      rod(into, spot(s, cx, y, 0.003), spot(s, cx, y + (up ? -r * 1.3 : r * 1.3), 0.022), metres(s, r * 0.22), 5);
    }
  }
}

// A bolt head at p, standing out along n.
function bolt(into, p, n, r = 0.012) {
  rod(into, p, add(p, n, 0.008), r, 6);
  disc(into, add(p, n, 0.008), n, r, 6);
}

// A tapered round piece from a (radius r0) to b (radius r1): a lamp shade, a dome.
function cone(into, a, b, r0, r1, sides = 12) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, X) : cross(axis, Y));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring2 = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    quad(into, [add(a, ring2[0], r0), add(b, ring2[0], r1), add(b, ring2[1], r1), add(a, ring2[1], r0)], add(ring2[0], ring2[1]));
  }
}

// One three-cornered piece facing `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  const corners = flip ? [a, c, b] : [a, b, c];
  const normal = flip ? neg(n) : n;
  for (const p of corners) {
    into.position.push(...p);
    into.normal.push(...normal);
    into.uv.push(p[0] + p[2], p[1]);
  }
}

// A flat outline [[a, y], ...] across x (a along z) or across z (a along x) at `at`, facing `facing`
// along that axis: a wall of any shape, a console's end.
function flat(into, { across, at, outline, facing }) {
  const shape = new THREE.Shape(outline.map(([a, y]) => new THREE.Vector2(a, y)));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const point = (k) => (across === 'z' ? [p.getX(k), p.getY(k), at] : [at, p.getY(k), p.getX(k)]);
  const n = across === 'z' ? [0, 0, facing] : [facing, 0, 0];
  for (let i = 0; i < index.length; i += 3) tri(into, point(index[i]), point(index[i + 1]), point(index[i + 2]), n);
  geometry.dispose();
}

// A run of an outline [[a, y], ...] along `axis` ('x', a along z; or 'z', a along x) from s0 to s1:
// every side of it outward but those listed in `skip` (by index, side i from point i to the next),
// and both ends.
function prism(into, outline, axis, [s0, s1], skip = []) {
  const at = (a, y, s) => (axis === 'x' ? [s, y, a] : [a, y, s]);
  let area = 0;
  for (let i = 0; i < outline.length; i += 1) {
    const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < outline.length; i += 1) {
    if (skip.includes(i)) continue;
    const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
    const [na, ny] = [turn * (q[1] - p[1]), -turn * (q[0] - p[0])];
    const n = axis === 'x' ? [0, ny, na] : [na, ny, 0];
    quad(into, [at(p[0], p[1], s0), at(q[0], q[1], s0), at(q[0], q[1], s1), at(p[0], p[1], s1)], n);
  }
  const across = axis === 'x' ? 'x' : 'z';
  flat(into, { across, at: Math.min(s0, s1), outline, facing: -1 });
  flat(into, { across, at: Math.max(s0, s1), outline, facing: 1 });
}
// Side i of a console run along x as a face to print on, from its end xa (on the left of someone
// facing the glass) to xb.
function side(outline, i, [xa, xb], cell) {
  const [p, q] = [outline[i], outline[i + 1]];
  return surf(cell, [(xa + xb) / 2, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2], AFTWARD, unit([0, q[1] - p[1], q[0] - p[0]]), Math.abs(xa - xb), Math.hypot(q[0] - p[0], q[1] - p[1]));
}

// A rounded rectangle's outline about c in the plane of `right` and `up`: `w` by `h`, its corners
// rounded `r`, `steps` pieces each.
function rounded(c, right, up, w, h, r, steps = 4) {
  const out = [];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  corners.forEach(([sx, sy], k) => {
    const centre = add(add(c, right, sx * (w / 2 - r)), up, sy * (h / 2 - r));
    for (let i = 0; i <= steps; i += 1) {
      const t = (k + i / steps) * (Math.PI / 2);
      out.push(add(add(centre, right, Math.cos(t) * r), up, Math.sin(t) * r));
    }
  });
  return out;
}
// The band between two outlines of the same count, facing n.
function band(into, outer, inner, n) {
  for (let i = 0; i < outer.length; i += 1) {
    const j = (i + 1) % outer.length;
    quad(into, [outer[i], outer[j], inner[j], inner[i]], n);
  }
}
// The edge of an outline drawn back `deep` along -n, facing out.
function skirt(into, outline, n, deep) {
  const c = outline.reduce((sum, p) => add(sum, p, 1 / outline.length), [0, 0, 0]);
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    const out = sub(mid(outline[i], outline[j]), c);
    quad(into, [outline[i], outline[j], add(outline[j], n, -deep), add(outline[i], n, -deep)], out);
  }
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group at a point, named for pointing at.
function part(parent, name, at) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// A screen drawn on a canvas of its own over the pixels `rect` of a face, painted again only when
// what it shows changes.
function display(parent, name, s, rect, ppm, lift = 0.004) {
  const w = metres(s, rect[2] - rect[0]);
  const h = ((rect[3] - rect[1]) / s.px[1]) * s.h;
  const texture = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), () => {});
  const into = bin();
  patch(into, s, rect, lift, null);
  const screen = mesh(parent, into, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }), name);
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

// A radar's sweep: a fan trailing behind a bright leading edge, green, added to what is under it.
function sweepGeometry(r, spread = 1.2, steps = 16) {
  const position = [];
  const color = [];
  const green = (k) => [0.3 * k, 1.0 * k, 0.45 * k];
  for (let i = 0; i < steps; i += 1) {
    const [a0, a1] = [(-i / steps) * spread, (-(i + 1) / steps) * spread];
    const [k0, k1] = [(1 - i / steps) ** 2 * 0.55, (1 - (i + 1) / steps) ** 2 * 0.55];
    position.push(0, 0, 0, r * Math.cos(a1), r * Math.sin(a1), 0, r * Math.cos(a0), r * Math.sin(a0), 0);
    color.push(...green((k0 + k1) / 2), ...green(k1), ...green(k0));
  }
  const w = r * 0.025;
  position.push(0, -w, 0, r, -w, 0, r, w, 0, 0, -w, 0, r, w, 0, 0, w, 0);
  for (let i = 0; i < 6; i += 1) color.push(0.6, 1, 0.7);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

///////////////
// Painting the atlas
///////////////

const INK = '#E6DFC8';    // lettering on a dark panel
const LABEL = '#1C1C1A';
const NAVY = '#0B1838';   // the dark of the blue screens
const PALE = '#D8ECFF';   // their lettering
const LILAC = '#CFC4F2';  // the registry screen's lettering

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}
function screw(pen, x, y, r = 4) {
  pen.fillStyle = '#8C918A';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A2E2B';
  pen.lineWidth = 1.2;
  pen.beginPath();
  pen.moveTo(x - r * 0.7, y - r * 0.3);
  pen.lineTo(x + r * 0.7, y + r * 0.3);
  pen.stroke();
}
// A worn dark panel: scratches, a smudge or two, its edge and a screw in each corner.
function ground(pen, w, h, seed = 0, tone = COLOURS.panel) {
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.round((w * h) / 2200); i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.2)' : 'rgba(220, 214, 196, 0.07)';
    pen.fillRect(w * hash(seed + i * 3.1), h * hash(seed + i * 5.7), 2 + 16 * hash(seed + i * 1.3), 1);
  }
  grime(pen, w, h, 0.5, 6, seed + 9);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  pen.strokeStyle = 'rgba(210, 210, 196, 0.14)';
  pen.lineWidth = 1;
  pen.strokeRect(4.5, 4.5, w - 9, h - 9);
  for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) screw(pen, x, y, 3);
}
// Words fitted into `wide` pixels about [x, y].
function words(pen, string, x, y, wide, size, o = {}) {
  text(pen, string, x, y, { font: fitFont(pen, string, wide, size, FACE, o.weight ?? 700, 1), color: o.color ?? INK, align: o.align ?? 'center', base: 'middle', track: '1px' });
}
// A cream label plate with its words.
function tag(pen, string, x, y, w, h) {
  pen.fillStyle = '#CFC6AA';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  pen.lineWidth = 1;
  pen.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  words(pen, string, x + w / 2, y + h / 2 + 1, w - 10, h * 0.72, { color: LABEL });
}
// The dark glass round a screen and its bezel.
function crt(pen, x, y, w, h) {
  pen.fillStyle = '#0B0D0C';
  roundRect(pen, x - 6, y - 6, w + 12, h + 12, 9);
  pen.fill();
  pen.fillStyle = '#04080A';
  pen.fillRect(x, y, w, h);
}
function scanLines(pen, w, h, alpha = 0.28) {
  pen.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  for (let k = 0; k < h; k += 3) pen.fillRect(0, k, w, 1);
}
function dot(pen, x, y, r, colour, lit) {
  pen.fillStyle = '#0E100F';
  pen.beginPath();
  pen.arc(x, y, r * 1.45, 0, TAU);
  pen.fill();
  pen.fillStyle = lit ? colour : 'rgba(80, 80, 70, 0.9)';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}
function grille(pen, x, y, w, h, gap = 6) {
  pen.fillStyle = '#121513';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#3A423E';
  for (let k = y + 3; k < y + h - 2; k += gap) pen.fillRect(x + 3, k, w - 6, gap / 2);
}
// The rows of toggles of a face, as SWITCHES has them, with the lamps over them that are lit.
function printSwitches(pen, cell, lit) {
  SWITCHES[cell].forEach(([x, y, w, count, ups], i) => toggles(pen, x, y, w, count, ups, lit[i] ?? []));
}

// The helm's back edge: plain worn mustard like the slabs under it, split by the ribbed seam, with
// nothing printed on it (frames 25, 28, 42). Its working parts (the gauges' holder, the repeater, the
// caution lamp) are the console itself to point at, not instruments on show.
function paintHelm(pen, w, h) {
  ground(pen, w, h, 53, '#B08A3A');
  pen.fillStyle = 'rgba(40,30,12,0.55)';
  for (const dx of [-9, -3, 3, 9]) pen.fillRect(w / 2 + dx - 1, 0, 2, h);
  pen.fillStyle = 'rgba(60,44,18,0.25)';
  pen.fillRect(0, h - 6, w, 6);
}

// The low console's face round its four screens, each named on a plate under it.
function paintLow(pen, w, h) {
  ground(pen, w, h, 61, '#1E2422');
  const names = ['NAV', 'MAIN DRIVE', 'GATE REGISTRY', 'CHART'];
  LOW_SCREENS.forEach(([x0, y0, x1, y1], i) => {
    crt(pen, x0, y0, x1 - x0, y1 - y0);
    words(pen, names[i], (x0 + x1) / 2, y1 + 14, x1 - x0 - 20, 13);
  });
  for (let i = 0; i < 3; i += 1) dot(pen, 205 + i * 210, 59, 5, ['#59D27A', '#FFB627', '#86CBFF'][i], i !== 1);
}

// The low console's top: a row of switches each side, a speaker grille, and the nav keypad at the
// starboard end.
function paintLowTop(pen, w, h) {
  ground(pen, w, h, 67, '#2A302D');
  printSwitches(pen, 'lowTop', [[0, 3, 4, 8], [1, 5]]);
  tag(pen, 'LIGHTS', 120, 84, 110, 18);
  tag(pen, 'PUMPS', 390, 84, 90, 18);
  grille(pen, 548, 18, 46, 76, 6);
  const keys = ['7', '8', '9', 'CRS', '4', '5', '6', 'GATE', '1', '2', '3', 'HOME', 'CLR', '0', '.', 'ENT'];
  keys.forEach((key, i) => {
    const [x, y] = KEYS.at(i);
    const col = i % 4;
    pen.fillStyle = col === 3 ? '#4A3E22' : '#3A403C';
    roundRect(pen, x - 22, y - 10, 44, 21, 3);
    pen.fill();
    pen.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    pen.stroke();
    words(pen, key, x, y + 1, 38, key.length > 1 ? 11 : 16, { color: col === 3 ? '#FFD27A' : INK });
  });
}

// The Gate Public Corporation's search screen on the Bebop (frame 44), the ship's entry found: her
// name, the craft and the gear she carries, and what she is. The portrait the series pastes over it
// is left out.
function paintRegistry(pen, w, h) {
  pen.fillStyle = '#16123A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(120, 104, 200, 0.18)' : 'rgba(0, 0, 0, 0.25)';
    pen.fillRect(w * hash(i + 13), h * hash(i + 701), 2, 2);
  }
  pen.fillStyle = 'rgba(122, 106, 184, 0.35)';
  pen.fillRect(0, 0, w, 44);
  pen.fillRect(0, h - 30, w, 30);
  const left = (string, x, y, size, color = LILAC, wide = w - x - 12, weight = 700) => text(pen, string, x, y, { font: fitFont(pen, string, wide, size, FACE, weight, 0), color, base: 'middle' });
  [['TIME', 14, true], ['SHIP NAME', 98, true], ['USE', 236, false], ['PASSCOUNTER', 300, false]].forEach(([name, x, lit]) => {
    pen.fillStyle = lit ? '#E8463A' : '#2A2450';
    pen.beginPath();
    pen.arc(x, 14, 4, 0, TAU);
    pen.fill();
    left(name, x + 8, 14, 15, '#FFFFFF', 120);
  });
  left('SEARCH', 14, 33, 18, '#FFFFFF', 160);
  left('SHIP NAME', 14, 62, 12, LILAC, 80);
  left('BEBOP', 96, 62, 30, '#F2984A', 180, 800);
  left('( --7,772kg )', 300, 62, 15, LILAC, 200);
  pen.strokeStyle = 'rgba(160, 144, 230, 0.5)';
  pen.lineWidth = 1;
  for (const y of [82, 196]) {
    pen.beginPath();
    pen.moveTo(10, y);
    pen.lineTo(w - 10, y);
    pen.stroke();
  }
  left('EQUIP', 14, 98, 13, LILAC, 60);
  left('Rocketranchor X2', 96, 98, 16, '#FFFFFF');
  left('CRAFT', 14, 120, 13, LILAC, 60);
  ['SWORDFISH II (MONO racer) X1', 'HAMMERHEAD (MONO boat) X1', 'REDTAIL (MONO carrier) X1'].forEach((line, i) => left(line, 96, 120 + i * 22, 16, '#FFFFFF'));
  left('NOTE', 14, 212, 13, LILAC, 60);
  left('Reconstructed interplanetary spaceship.', 96, 212, 15, '#FFFFFF');
  left('Private use for bounty-hunting.', 96, 232, 15, '#FFFFFF');
  // The pink bar across it.
  pen.fillStyle = '#E86AA8';
  pen.fillRect(14, 246, w * 0.56, 7);
  text(pen, 'CONNECT BEBOP', w * 0.6, 250, { font: fitFont(pen, 'CONNECT BEBOP', w * 0.36, 15, FACE, 800, 0), color: '#FF7AB8', base: 'middle' });
  left('GATE PUBLIC CORPORATION', 14, h - 15, 14, '#FFFFFF', w * 0.48);
  text(pen, 'SEARCH ENGINE Ver.3.11', w - 14, h - 15, { font: fitFont(pen, 'SEARCH ENGINE Ver.3.11', w * 0.44, 14, FACE, 700, 0), color: LILAC, align: 'right', base: 'middle' });
  scanLines(pen, w, h, 0.18);
}

// The chart screen: the inner system and its gate lanes, dashed, Venus to Jupiter.
function paintChart(pen, w, h) {
  pen.fillStyle = '#120E2E';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(170, 150, 240, 0.14)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += 24) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y < h; y += 24) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const [sx, sy] = [130, 160];
  const ink = '#C8BCF4';
  pen.fillStyle = '#FFD45A';
  pen.beginPath();
  pen.arc(sx, sy, 9, 0, TAU);
  pen.fill();
  const bodies = [['VENUS', 34, 2.4, 4, '#E8D29A'], ['EARTH', 56, 0.9, 5, '#7AB8FF'], ['MARS', 86, -0.4, 4, '#FF8A5A'], ['JUPITER', 210, -0.15, 9, '#E8B880']];
  const at = {};
  for (const [name, r, a, size, colour] of bodies) {
    pen.strokeStyle = 'rgba(200, 188, 244, 0.45)';
    pen.beginPath();
    pen.arc(sx, sy, r, 0, TAU);
    pen.stroke();
    const [x, y] = [sx + Math.cos(a) * r, sy + Math.sin(a) * r];
    at[name] = [x, y];
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, size, 0, TAU);
    pen.fill();
    words(pen, name, x, y - size - 10, 80, 14, { color: ink });
  }
  pen.fillStyle = 'rgba(200, 200, 190, 0.8)';
  for (let i = 0; i < 140; i += 1) {
    const a = hash(i + 5) * TAU;
    const r = 118 + 18 * hash(i + 91);
    pen.fillRect(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 1.5, 1.5);
  }
  pen.setLineDash?.([6, 5]);
  pen.strokeStyle = 'rgba(255, 212, 90, 0.8)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(...at.VENUS);
  pen.lineTo(...at.EARTH);
  pen.lineTo(...at.MARS);
  pen.lineTo(at.JUPITER[0] - 15, at.JUPITER[1] + 15);
  pen.stroke();
  pen.setLineDash?.([]);
  words(pen, 'SOL  /  GATE NET', 24, 22, 200, 16, { color: ink, align: 'left' });
  scanLines(pen, w, h, 0.2);
}

// The grid console's display (frame 26): a glowing blue-white grid over dark blue, a red and a green
// patch where something lies.
function paintGrid(pen, w, h) {
  const glow = pen.createRadialGradient(w * 0.55, h * 0.45, 10, w * 0.55, h * 0.45, w * 0.7);
  glow.addColorStop(0, '#3A5ED0');
  glow.addColorStop(1, '#16246A');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(232, 60, 80, 0.7)';
  pen.fillRect(w * 0.62, h * 0.62, w * 0.22, h * 0.12);
  pen.fillStyle = 'rgba(80, 220, 140, 0.8)';
  pen.fillRect(w * 0.5, h * 0.5, 18, 12);
  pen.fillStyle = 'rgba(255, 200, 120, 0.5)';
  pen.fillRect(w * 0.3, h * 0.36, 30, 14);
  pen.strokeStyle = '#EEF4FF';
  pen.lineWidth = 2.4;
  const step = 20;
  for (let x = 6; x < w; x += step) {
    pen.beginPath();
    pen.moveTo(x, 4);
    pen.lineTo(x, h - 4);
    pen.stroke();
  }
  for (let y = 6; y < h; y += step) {
    pen.beginPath();
    pen.moveTo(4, y);
    pen.lineTo(w - 4, y);
    pen.stroke();
  }
}

// An outer overhead screen (frame 26): pale blue, glowing, with dark blue panels of figures on it.
function paintBlue(pen, w, h, seed) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#B8DCFA');
  glow.addColorStop(1, '#7EB2E6');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = NAVY;
  roundRect(pen, w * 0.08, h * 0.1, w * 0.84, h * 0.8, 12);
  pen.fill();
  pen.strokeStyle = '#2E6EE0';
  pen.lineWidth = 3;
  pen.stroke();
  const rows = seed ? ['DRIVE  412  409', 'GRAV CYL  0.92 G', 'O2  21.0  CO2 0.4', 'BILGE  DRY', 'HULL  NOMINAL'] : ['GATE  NET  OK', 'LANE  07  CLEAR', 'TRAFFIC  3', 'ETA  --:--', 'BEACON  147.23'];
  rows.forEach((row, i) => text(pen, row, w * 0.14, h * (0.22 + i * 0.14), { font: fitFont(pen, row, w * 0.72, Math.round(h * 0.1), FACE, 700, 1), color: '#86BFFF', base: 'middle', track: '1px' }));
  pen.fillStyle = '#2E6EE0';
  for (let i = 0; i < 6; i += 1) pen.fillRect(w * (0.62 + 0.04 * i), h * 0.8 - h * 0.3 * hash(i + seed * 7), w * 0.025, h * 0.3 * hash(i + seed * 7));
}

function paintBlueA(pen, w, h) {
  paintBlue(pen, w, h, 0);
}
function paintBlueB(pen, w, h) {
  paintBlue(pen, w, h, 1);
}

function paintOverhead(pen, w, h) {
  ground(pen, w, h, 127, '#3A423E');
  printSwitches(pen, 'overhead', [[0, 3, 6], [1, 2, 7], [4], [0, 5]]);
  [['CABIN LAMPS', 24], ['BILGE PUMPS', 256], ['GRAV CYL', 24], ['HANGAR HOIST', 256]].forEach(([name, x], i) => tag(pen, name, x + 40, i < 2 ? 4 : 66, 120, 16));
  for (const [x, y] of BREAKERS) dot(pen, x, y, 6, COLOURS.red, false);
}

function paintScope(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2 - 3];
  pen.fillStyle = '#020604';
  pen.fillRect(0, 0, w, h);
  const glass = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
  glass.addColorStop(0, '#0E3A1E');
  glass.addColorStop(1, '#041509');
  pen.fillStyle = glass;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(124, 242, 154, 0.55)';
  pen.lineWidth = 1.5;
  for (const k of [0.25, 0.5, 0.75, 0.98]) {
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
  pen.fillStyle = '#B8FFC8';
  for (const [a, k, s] of [[0.6, 0.42, 4], [2.2, 0.7, 3], [3.9, 0.3, 3], [4.7, 0.82, 5], [5.6, 0.58, 3]]) {
    pen.beginPath();
    pen.arc(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k, s, 0, TAU);
    pen.fill();
  }
  scanLines(pen, w, h, 0.25);
}

function paintKick(pen, w, h) {
  ground(pen, w, h, 101, '#2E3532');
  for (let x = 30; x < w - 40; x += 120) {
    pen.fillStyle = '#101311';
    pen.fillRect(x, 20, 90, h - 40);
    pen.fillStyle = '#3E4642';
    for (let y = 26; y < h - 24; y += 9) pen.fillRect(x + 4, y, 82, 4);
  }
}

const PAINT = {
  helm: paintHelm,
  low: paintLow,
  lowTop: paintLowTop,
  registry: paintRegistry,
  chart: paintChart,
  grid: paintGrid,
  blueA: paintBlueA,
  blueB: paintBlueB,
  overhead: paintOverhead,
  scope: paintScope,
  kick: paintKick,
};
function drawAtlas(pen, w, h) {
  pen.fillStyle = COLOURS.panel;
  pen.fillRect(0, 0, w, h);
  for (const [name, [x, y, cw, ch]] of Object.entries(CELL)) {
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, cw, ch);
    pen.clip();
    PAINT[name](pen, cw, ch);
    pen.restore();
  }
}

// The bridge's own materials, made once: the atlas printed and lit, the grid display's own lit copy
// (it brightens when the radar is worked), the dark bronze of the pane wheels, the lamps of the red
// slot and the aft wall's lit panes, and the worn tan-brown shell round the helm seat (frame 25).
let looks = null;
function materials() {
  if (looks) return looks;
  const map = canvasTex(ATLAS[0], ATLAS[1], drawAtlas);
  const printed = std('#FFFFFF', { rough: 0.62, metal: 0.18, flat: false });
  printed.map = map;
  looks = {
    printed,
    lit: new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }),
    wheel: std('#4A443C', { rough: 0.45, metal: 0.55 }),
    pip: basic('#E0301E'),
    pane: basic('#9FB4B8'),
    shell: std('#9A6838', { rough: 0.7, metal: 0.12 }),
  };
  return looks;
}

///////////////
// Building the bridge
///////////////

// The shell: the floor; the roof over the bay's heads and the walls; under the sill the brown panels
// with their rivets; the flare walls from the outer panes back to the side walls; the starboard
// wall; the port wall round the octagonal hatch; the aft wall; the ribs and beams.
function shell(b) {
  plate(b.floor, OUTLINE, FLOOR, 1);
  plate(b.ceiling, [...HEADLINE, [SIDE, FLARE], [SIDE, AFT], [-SIDE, AFT], [-SIDE, FLARE]], ROOF, -1);
  // Under each pane, from the deck to the sill: brown panelling (frame 28), riveted.
  for (const { a, b: b2, n } of FRAMES) {
    quad(b.brown, [[a[0], FLOOR, a[2]], [b2[0], FLOOR, b2[2]], [b2[0], SILL, b2[2]], [a[0], SILL, a[2]]], n);
    const long = Math.hypot(b2[0] - a[0], b2[2] - a[2]);
    const count = Math.round(long / 0.22);
    for (let k = 1; k < count; k += 1) {
      const p = [lerp(a[0], b2[0], k / count), 0, lerp(a[2], b2[2], k / count)];
      for (const y of [FLOOR + 0.08, SILL - 0.08]) bolt(b.steel, add([p[0], y, p[2]], n, 0.001), n, 0.011);
    }
  }
  // Over each pane's head, up to the roof: the header.
  for (let i = 0; i < HEADLINE.length - 1; i += 1) {
    const [[x0, z0], [x1, z1]] = [HEADLINE[i], HEADLINE[i + 1]];
    quad(b.rib, [[x0, HEAD, z0], [x1, HEAD, z1], [x1, ROOF, z1], [x0, ROOF, z0]], FRAMES[i].n);
  }
  // The flare from each outer pane back to its side wall: under the sill, beside the pane, over it.
  for (const [s, corner, top] of [[-1, CORNERS[0], FRAMES[0].d], [1, CORNERS[3], FRAMES[2].c]]) {
    const inward = [-s, 0, -0.4];
    const back = [s * SIDE, FLARE];
    const at = ([x, z], y) => [x, y, z];
    quad(b.wall, [at(corner, FLOOR), at(back, FLOOR), at(back, SILL), at(corner, SILL)], inward);
    tri(b.wall, at(corner, SILL), at(back, SILL), top, inward);
    tri(b.wall, at(back, SILL), at(back, HEAD), top, inward);
    quad(b.wall, [top, at(back, HEAD), at(back, ROOF), [top[0], ROOF, top[2]]], inward);
  }
  // The starboard wall, and the aft wall.
  wall(b.wall, { across: 'x', at: -SIDE, from: AFT, to: FLARE, low: FLOOR, high: ROOF, facing: 1 });
  wall(b.wall, { across: 'z', at: AFT, from: -SIDE, to: SIDE, low: FLOOR, high: ROOF, facing: 1 });
  // The port wall, round the hatch: the octagon runs through the deck and into the aft corner, so it
  // is a notch in the wall's outline, not a hole in it.
  // The octagon's outline from where it leaves the deck forward of the hatch, round over the top, to
  // where it meets the aft wall.
  const along = [];
  const onFloor = (p, q) => {
    const t = (FLOOR - p[1]) / (q[1] - p[1]);
    return [lerp(p[0], q[0], t), FLOOR];
  };
  const onAft = (p, q) => {
    const t = (AFT - p[0]) / (q[0] - p[0]);
    return [AFT, lerp(p[1], q[1], t)];
  };
  // Vertex k sits at angle (k + 0.5) / 8 of a turn from forward (+z) toward up: 7 is forward and
  // low, 0 forward and high, 1 and 2 the top, 3 aft and high.
  along.push(onFloor(OCTAGON[6], OCTAGON[7]), OCTAGON[7], OCTAGON[0], OCTAGON[1], OCTAGON[2], onAft(OCTAGON[2], OCTAGON[3]));
  flat(b.wall, { across: 'x', at: SIDE, facing: -1, outline: [[FLARE, FLOOR], ...along, [AFT, ROOF], [FLARE, ROOF]] });
  // Ribs up the starboard and aft walls, beams across the roof, a kick plate along the walls' feet.
  for (const z of [-2.05, -4.75]) cube(b.rib, 0.12, ROOF - FLOOR, 0.18, -SIDE + 0.06, (FLOOR + ROOF) / 2, z, ['-u']);
  for (const x of [-1.95, -0.2, 1.4]) cube(b.rib, 0.18, ROOF - FLOOR, 0.12, x, (FLOOR + ROOF) / 2, AFT + 0.06, ['-w']);
  for (const z of [-2.0, -3.8, -5.3]) cube(b.rib, 2 * SIDE, 0.16, 0.14, 0, ROOF - 0.08, z, ['+v']);
  cube(b.clamp, 0.03, 0.16, FLARE - AFT - 0.02, -SIDE + 0.015, FLOOR + 0.08, (AFT + FLARE + 0.02) / 2, ['-u']);
  cube(b.clamp, 2 * SIDE - 0.06, 0.16, 0.03, 0, FLOOR + 0.08, AFT + 0.015, ['-w']);
}

// The bay's frames (frames 23, 24, 27): a heavy dark bar round each pane, a post over each join of
// two panes and at each outer edge, a ledge along the sills, the V over the middle pane under the
// hood, and the wheel frame in each pane, its ring doubled by a thin ring just inside it and its hub
// a round boss (frames 23, 27).
function bayFrames(b) {
  const bar = (p, q, across, wide = BAR, depth = DEPTH, n) => {
    const along = unit(sub(q, p));
    const c = add(add(mid(p, q), across, wide / 2), n, depth / 2);
    block(b.frame, c, [along, across, n], [Math.hypot(...sub(q, p)) / 2, wide / 2, depth / 2]);
  };
  for (const { a, b: b2, c, d, u, v, n } of FRAMES) {
    bar(a, b2, v, BAR, DEPTH, n);
    bar(d, c, neg(v), BAR, DEPTH, n);
    bar(a, d, u, BAR, DEPTH, n);
    bar(b2, c, neg(u), BAR, DEPTH, n);
    // A row of bolts along the bottom bar.
    for (let k = 1; k < 8; k += 1) bolt(b.steel, add(add(add(a, sub(b2, a), k / 8), v, BAR / 2), n, DEPTH), n, 0.01);
  }
  // The posts: over each join, from the sill to where the heads meet, and at each outer edge.
  const post = (from, to, n, wide) => {
    const along = unit(sub(to, from));
    const across = unit(cross(along, n));
    const inward = cross(across, along);
    block(b.frame, add(mid(from, to), inward, 0.065), [along, across, inward], [Math.hypot(...sub(to, from)) / 2 + 0.02, wide / 2, 0.065]);
    block(b.steel, add(mid(from, to), inward, 0.132), [along, across, inward], [Math.hypot(...sub(to, from)) / 2 - 0.05, 0.03, 0.003]);
  };
  const nJoin = (i) => unit(add(FRAMES[i].n, FRAMES[i + 1].n));
  for (let i = 0; i < 2; i += 1) post([CORNERS[i + 1][0], SILL, CORNERS[i + 1][1]], [JOINS[i][0], HEAD, JOINS[i][1]], nJoin(i), 0.3);
  post(FRAMES[0].a, FRAMES[0].d, unit(add(FRAMES[0].n, [1, 0, -0.6])), 0.26);
  post(FRAMES[2].b, FRAMES[2].c, unit(add(FRAMES[2].n, [-1, 0, -0.6])), 0.26);
  // A dark ledge along each pane's sill.
  for (const { a, b: b2, n, u } of FRAMES) {
    const c = add(add(mid(a, b2), n, 0.09), [0, -0.025, 0]);
    block(b.frame, c, [u, Y, n], [Math.hypot(...sub(b2, a)) / 2 - 0.02, 0.025, 0.09]);
  }
  // The V over the middle pane: from its head's ends down to NOTCH at its middle, dark above the V.
  const m = FRAMES[1];
  const onPane = (x, y) => add(add(m.a, m.u, x - m.a[0]), m.v, (y - SILL) / m.v[1]);
  const vee = onPane(0, NOTCH);
  const left = onPane(m.d[0], HEAD);
  const right = onPane(m.c[0], HEAD);
  tri(b.frame, add(left, m.n, DEPTH), add(right, m.n, DEPTH), add(vee, m.n, DEPTH), m.n);
  for (const [p, q] of [[left, vee], [vee, right]]) {
    const along = unit(sub(q, p));
    const down = unit(cross(m.n, along));
    const c = add(add(mid(p, q), down, BAR / 2 - 0.02), m.n, DEPTH / 2 + 0.005);
    block(b.frame, c, [along, down, m.n], [Math.hypot(...sub(q, p)) / 2 + 0.03, BAR / 2, DEPTH / 2 + 0.005]);
  }
  // The wheel frames, as kit.paneWheels lays them out.
  paneWheels(b.wheel, { deep: 0.1 });
  for (const [a, b2, c, d] of PANES) {
    const centre = mid(mid(a, c), mid(b2, d));
    const u = unit(sub(b2, a));
    const v = unit(sub(d, a));
    const n = unit(cross(u, v));
    const r = Math.min(BAY.ring, Math.hypot(...sub(b2, a)) / 2 - 0.08, Math.hypot(...sub(d, a)) / 2 - 0.08);
    ring(b.wheel, centre, [u, v], r - 0.1, { thick: 0.035, deep: 0.06, sides: 24 });
    rod(b.wheel, add(centre, n, -0.075), add(centre, n, 0.075), 0.15, 16);
    for (const s of [-1, 1]) disc(b.wheel, add(centre, n, s * 0.075), n.map((k) => s * k), 0.15, 16);
  }
}

// The low console along the middle pane's foot (frame 23): mustard, its face printed round its four
// screens (nav, the main drive, the registry, the chart), its top with the nav keypad.
function lowConsole(b, zone) {
  prism(b.mustard, L_OUT, 'x', LOWX, [0, 3, 4, 5, 6]);
  const face = side(L_OUT, 4, [LOWX[1], LOWX[0]], 'low');
  whole(b.printed, face);
  const top = side(L_OUT, 5, [LOWX[1], LOWX[0]], 'lowTop');
  whole(b.printed, top);
  whole(b.printed, side(L_OUT, 3, [LOWX[1], LOWX[0]], 'kick'));
  for (const rect of LOW_SCREENS) frame(b.panel, face, rect, 6, 0.01);
  bats(b.steel, top);
  // The registry screen, lit (frame 44).
  patch(b.lit, face, LOW_SCREENS[2], 0.003, 'registry');
  // The chart screen, lit, and its glow when worked.
  patch(b.lit, face, LOW_SCREENS[3], 0.003, 'chart');
  const chart = part(zone, 'bebop-chart', spot(face, (LOW_SCREENS[3][0] + LOW_SCREENS[3][2]) / 2, (LOW_SCREENS[3][1] + LOW_SCREENS[3][3]) / 2, 0.01));
  const glass = bin();
  patch(glass, face, LOW_SCREENS[3], 0.005, null);
  const glow = mesh(zone, glass, new THREE.MeshBasicMaterial({ color: '#C8B8FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 'bebop-chart-glow').material;
  hitBox(chart, 'bebop-chart-reach', 0.45, 0.28, 0.3, 0, 0, 0);
  // A lip along the face's foot, under the screens' name plates.
  rod(b.frame, [LOWX[0], 4.982, LC.at[1] - LC.half[1] - 0.01], [LOWX[1], 4.982, LC.at[1] - LC.half[1] - 0.01], 0.02, 6);
  return {
    nav: display(zone, 'bebop-nav', face, LOW_SCREENS[0], 800),
    drive: display(zone, 'bebop-main-drive', face, LOW_SCREENS[1], 800),
    glow,
    keypadFace: top,
  };
}

// The helm (frames 25, 28): the seat, its pipes, the mustard console with its strip, its seam, its
// slot of red lights, its levers, its yoke and its handset.
function helm(b, zone, sweepMaterial, own) {
  const [cx, , cz] = HELM.eye;
  // The seat on its pedestal: a brown padded pan, a tall padded back leaning back between the tan
  // shell's wings, a brown headrest and the grey rectangular frame round it; padded arms on steel
  // posts.
  disc(b.steel, [cx, FLOOR + 0.01, cz + 0.05], Y, 0.26, 16);
  rod(b.steel, [cx, FLOOR, cz + 0.05], [cx, FLOOR + 0.3, cz + 0.05], 0.065, 10);
  block(b.steel, [cx, FLOOR + 0.33, cz + 0.05], [X, Y, Z], [0.24, 0.03, 0.22]);
  block(b.shell, [cx, FLOOR + 0.38, cz + 0.05], [X, Y, Z], [0.29, 0.04, 0.27]);
  block(b.seat, [cx, FLOOR + 0.47, cz + 0.06], [X, Y, Z], [0.25, 0.06, 0.24]);
  rod(b.seat, [cx - 0.25, FLOOR + 0.46, cz + 0.3], [cx + 0.25, FLOOR + 0.46, cz + 0.3], 0.065, 10);
  const lean = unit([0, 1, -0.02]);
  const back = unit([0, 0.02, 1]);
  const centre = [cx, FLOOR + 1.06, cz - 0.225];
  block(b.seat, centre, [X, lean, back], [0.22, 0.5, 0.04]);
  block(b.shell, add(centre, back, -0.067), [X, lean, back], [0.29, 0.56, 0.027]);
  for (const s of [-1, 1]) {
    const wing = unit([1, 0, s * 0.7]);
    const out = unit(cross(wing, lean));
    block(b.shell, add(add(centre, X, s * 0.27), back, 0.02), [wing, cross(out, wing), out], [0.07, 0.5, 0.04]);
  }
  for (const k of [-0.3, -0.1, 0.1, 0.3]) rod(b.seat, add(add(add(centre, lean, k), back, 0.035), X, -0.2), add(add(add(centre, lean, k), back, 0.035), X, 0.2), 0.016, 6);
  const head = add(centre, lean, 0.66);
  block(b.seat, add(head, back, 0.01), [X, lean, back], [0.15, 0.1, 0.05]);
  block(b.shell, add(head, back, -0.067), [X, lean, back], [0.2, 0.14, 0.027]);
  // The headrest's frame: a grey bar loop round it, standing a little in front of the back.
  const loop = (x, k) => add(add(add(head, X, x), lean, k), back, 0.07);
  pipe(b.rail, [loop(-0.25, -0.12), loop(-0.25, 0.14), loop(-0.2, 0.19), loop(0.2, 0.19), loop(0.25, 0.14), loop(0.25, -0.12), loop(0.2, -0.17), loop(-0.2, -0.17), loop(-0.25, -0.12)], 0.022, 6);
  for (const s of [-1, 1]) rod(b.rail, loop(s * 0.25, -0.02), add(loop(s * 0.25, -0.02), back, -0.1), 0.016, 5);
  // The shell's back, seen from the aft walkway: a rounded top, two seams and a horizontal one, a
  // row of bolts along each.
  const rear = add(centre, back, -0.094);
  rod(b.shell, add(add(add(centre, back, -0.067), lean, 0.56), X, -0.29), add(add(add(centre, back, -0.067), lean, 0.56), X, 0.29), 0.027, 8);
  for (const x of [-0.13, 0.13]) block(b.frame, add(add(rear, X, x), back, -0.003), [X, lean, back], [0.012, 0.5, 0.003]);
  block(b.frame, add(add(rear, lean, -0.18), back, -0.003), [X, lean, back], [0.27, 0.012, 0.003]);
  for (const x of [-0.2, 0, 0.2]) for (const k of [-0.42, 0.06, 0.42]) bolt(b.steel, add(add(rear, X, x), lean, k), neg(back), 0.01);
  // The arms.
  for (const s of [-1, 1]) {
    rod(b.steel, [cx + s * 0.31, FLOOR + 0.4, cz - 0.02], [cx + s * 0.31, FLOOR + 0.62, cz - 0.02], 0.02, 6);
    block(b.seat, [cx + s * 0.31, FLOOR + 0.66, cz + 0.02], [X, Y, Z], [0.05, 0.04, 0.2]);
  }
  // What is pointed at to sit: the back, behind the seated eye, so from the seat the console before
  // it is pointed at, not the seat.
  hitBox(zone, 'bebop-helm-seat', 0.7, 1.3, 0.36, cx, FLOOR + 1.0, cz - 0.34);

  // The thick grey pipes bent round the seat as a frame (frames 25, 28): up from the deck behind it
  // either side, over forward at head height, and down onto the console's back corners.
  for (const s of [-1, 1]) {
    const x = cx + s * 0.42;
    const bend = (p, q, r, steps = 4) => {
      const out = [];
      for (let i = 0; i <= steps; i += 1) {
        const t = (i / steps) * (Math.PI / 2);
        out.push(add(add(r, p, Math.cos(t)), q, Math.sin(t)));
      }
      return out;
    };
    const behind = cz - 0.24;
    const run = [
      [x, FLOOR, behind],
      [x, FLOOR + 1.24, behind],
      ...bend([0, 0, -0.12], [0, 0.12, 0], [x, FLOOR + 1.24, behind + 0.12]).slice(1),
      [x, FLOOR + 1.36, cz + 0.12],
      [x + s * 0.06, FLOOR + 1.28, cz + 0.26],
      [cx + s * 0.62, HC.top - 0.32, HELMBOX.z[0] - 0.05],
      [cx + s * 0.62, HC.top - 0.32, HELMBOX.z[0] + 0.02],
    ];
    pipe(b.rail, run, 0.05, 10);
    rod(b.clamp, [x, FLOOR, behind], [x, FLOOR + 0.06, behind], 0.08, 10);
    rod(b.clamp, add(run[run.length - 2], [0, 0, -0.02]), add(run[run.length - 2], [0, 0, 0.05]), 0.07, 10);
  }

  // The console: the two mustard slabs, and the ribbed seam between them.
  for (const span of SLABS) prism(b.mustard, H_OUT, 'x', span, [7]);
  rod(b.mustard, [SEAM, HC.top - 0.03, HELMBOX.z[0] + 0.2], [SEAM, HC.top - 0.11, HELMBOX.z[1] - 0.03], 0.034, 10);
  cube(b.frame, 0.05, H_OUT[1][1] - 0.04 - FLOOR, HELMBOX.z[1] - HELMBOX.z[0] - 0.04, SEAM, (FLOOR + H_OUT[1][1] - 0.04) / 2, HC.at[1]);
  cube(b.frame, 0.05, 0.12, HELMBOX.z[1] - HELMBOX.z[0] - 0.24, SEAM, H_OUT[1][1] + 0.02, HC.at[1] + 0.1);
  for (let k = 0; k < 4; k += 1) {
    const at = [SEAM, HC.top - 0.085 - k * 0.012, HELMBOX.z[0] + 0.2 + k * 0.045];
    rod(b.frame, add(at, Z, -0.009), add(at, Z, 0.009), 0.043, 10);
  }
  // The T of grooves across the starboard slab's top and down its nose, and the slot of red lights at
  // its inboard end.
  const slot = HC.at[1] + 0.17;
  cube(b.clamp, 0.36, 0.012, 0.03, -0.54, topAt(slot) + 0.002, slot);
  cube(b.clamp, 0.03, 0.17, 0.012, -0.55, HC.top - 0.18, HELMBOX.z[1] + 0.003);
  cube(b.clamp, 0.03, 0.012, 0.09, -0.55, HC.top - 0.06, HELMBOX.z[1] - 0.03);
  cube(b.clamp, 0.17, 0.016, 0.05, -0.275, topAt(slot) + 0.004, slot);
  const lens = {};
  [-0.33, -0.275, -0.22].forEach((x, i) => {
    const at = [x, topAt(slot) + 0.013, slot];
    const into = bin();
    disc(into, at, Y, 0.011, 8);
    if (i === 1) lens.tell = mesh(zone, into, basic('#3A1210'), 'bebop-lamp-tell').material;
    else mesh(zone, into, materials().pip, `bebop-slot-${i}`);
  });

  // The instrument strip along the console's back edge, tipped up toward the seat: the radar
  // repeater, the caution lamp, a row of switches, the three gauges.
  const [p0, p1] = [H_OUT[1], H_OUT[2]];
  const up = unit([0, p1[1] - p0[1], p1[0] - p0[0]]);
  const long = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const n = cross(AFTWARD, up);
  const base = [0, (p0[1] + p1[1]) / 2, (p0[0] + p1[0]) / 2];
  block(b.panel, add(base, n, 0.01), [AFTWARD, up, n], [0.75, long / 2 + 0.01, 0.012]);
  const face = surf('helm', add(base, n, 0.024), AFTWARD, up, 1.5, long);
  whole(b.printed, face);
  const [rx, ry, rr] = HELM_SPOTS.radar;
  const repeater = new THREE.Mesh(sweepGeometry(metres(face, rr)), new THREE.MeshBasicMaterial({ visible: false }));
  repeater.name = 'bebop-radar-repeater';
  repeater.position.set(...spot(face, rx, ry, 0.005));
  orient(repeater, face.right, face.up);
  zone.add(repeater);
  hitBox(repeater, 'bebop-radar-repeater-reach', metres(face, rr * 2.4), metres(face, rr * 2.4), 0.04, 0, 0, 0.02);
  {
    const [px, py] = HELM_SPOTS.caution;
    const into = bin();
    disc(into, spot(face, px, py, 0.002), face.n, metres(face, 6), 10);
    lens.caution = mesh(zone, into, basic('#4A3010'), 'bebop-lamp-caution').material;
  }

  // The yoke, out of the console's back under the strip, toward the seat: it draws back and banks.
  const yoke = part(zone, 'bebop-yoke', [0, HC.top - 0.26, HELMBOX.z[0]]);
  orient(yoke, AFTWARD, Y);
  const boot = bin();
  rod(boot, [0, 0, -0.01], [0, 0, 0.07], 0.05, 12);
  mesh(yoke, boot, surfaces().hose, 'bebop-yoke-boot');
  const grip = new THREE.Group();
  yoke.add(grip);
  const g = { steel: bin(), hose: bin(), panel: bin() };
  rod(g.steel, [0, 0, 0.02], [0, 0, 0.3], 0.022, 10);
  block(g.panel, [0, 0, 0.3], [X, Y, Z], [0.06, 0.045, 0.028]);
  for (const s of [-1, 1]) {
    pipe(g.steel, [[s * 0.06, 0, 0.3], [s * 0.15, -0.015, 0.3], [s * 0.18, 0.05, 0.3], [s * 0.17, 0.11, 0.3]], 0.016, 8);
    rod(g.hose, [s * 0.18, -0.005, 0.3], [s * 0.172, 0.1, 0.3], 0.022, 8);
  }
  disc(g.hose, [0, 0, 0.329], Z, 0.032, 10);
  mesh(grip, g.steel, surfaces().steel, 'bebop-yoke-bar');
  mesh(grip, g.hose, surfaces().hose, 'bebop-yoke-grips');
  mesh(grip, g.panel, surfaces().panel, 'bebop-yoke-hub');

  // The levers on the slabs' tops: the throttle on the starboard slab, pushed forward to take her out,
  // and the red-and-black home lever on the port slab, pulled back to bring her home.
  const lever = (name, x, knob) => {
    const z = HC.at[1] - 0.0;
    const y = topAt(z);
    cube(b.panel, 0.16, 0.02, 0.24, x, y + 0.008, z);
    for (const s of [-1, 1]) cube(b.clamp, 0.05, 0.006, 0.2, x + s * 0.045, y + 0.021, z);
    const at = part(zone, name, [x, y + 0.02, z]);
    orient(at, AFTWARD, Z);
    const pivot = new THREE.Group();
    at.add(pivot);
    const t = { steel: bin(), knob: bin() };
    for (const s of [-1, 1]) {
      rod(t.steel, [s * 0.02, 0, 0], [s * 0.02, 0, 0.08], 0.009, 6);
      rod(t.knob, [s * 0.02, 0, 0.08], [s * 0.02, 0, 0.1], 0.012, 8);
    }
    rod(t.steel, [-0.04, 0, 0.07], [0.04, 0, 0.07], 0.007, 5);
    mesh(pivot, t.steel, surfaces().steel, `${name}-levers`);
    mesh(pivot, t.knob, knob, `${name}-knobs`);
    hitBox(at, `${name}-reach`, 0.18, 0.26, 0.3, 0, 0, 0.12);
    return { at, pivot };
  };
  const throttle = lever('bebop-throttle', -0.5, surfaces().swordfish);
  const home = lever('bebop-home-lever', 0.5, surfaces().hose);

  // The handset, hung in its cradle on the console's port end.
  const hx = HELMBOX.x[1] + 0.045;
  const [hy, hz] = [HC.top - 0.32, HC.at[1]];
  cube(b.panel, 0.06, 0.06, 0.26, HELMBOX.x[1] + 0.03, hy - 0.04, hz);
  for (const s of [-1, 1]) cube(b.panel, 0.06, 0.06, 0.03, HELMBOX.x[1] + 0.04, hy + 0.0, hz + s * 0.11);
  const coil = [];
  for (let i = 0; i <= 40; i += 1) {
    const k = i / 40;
    const a = k * TAU * 9;
    coil.push([hx + 0.01 + Math.cos(a) * 0.012, lerp(hy - 0.03, FLOOR + 0.25, k), hz - 0.1 - k * 0.08 + Math.sin(a) * 0.012]);
  }
  pipe(b.hose, coil, 0.005, 4);
  const handset = part(zone, 'bebop-handset', [hx, hy + 0.04, hz]);
  const handGrip = new THREE.Group();
  handset.add(handGrip);
  const hs = { panel: bin(), steel: bin() };
  rod(hs.panel, [0, 0.012, -0.08], [0, 0.012, 0.08], 0.018, 8);
  for (const s of [-1, 1]) block(hs.panel, [0, -0.005, s * 0.1], [X, unit([0, 1, -s * 0.5]), unit([0, s * 0.5, 1])], [0.032, 0.022, 0.035]);
  for (const s of [-1, 1]) disc(hs.steel, [0, -0.028, s * 0.105], [0, -1, 0], 0.022, 10);
  mesh(handGrip, hs.panel, surfaces().panel, 'bebop-handset-grip');
  mesh(handGrip, hs.steel, surfaces().steel, 'bebop-handset-caps');

  Object.assign(own, { yoke, yokeGrip: grip, throttle: throttle.at, pivot: throttle.pivot, homePivot: home.pivot, repeater, lens, helmFace: face, handGrip, handset });
}

// The grid console (frame 26): mustard, rounded along its top, the glowing grid set into its top in
// a raised rim, the dome knob, a pipe down from its aft end into the deck, worn seams on its side.
function gridConsole(b, zone) {
  prism(b.mustard, G_OUT, 'z', [GRIDBOX.z[0], GRIDBOX.z[1]], [7]);
  const [gx0, gx1] = [GRIDBOX.x[0] + 0.07, GRIDBOX.x[1] - 0.07];
  const [gz0, gz1] = [GRIDBOX.z[0] + 0.1, GR.knob[2] - 0.18];
  const top = GR.top;
  // The rim round the display.
  cube(b.frame, gx1 - gx0 + 0.04, 0.025, 0.02, (gx0 + gx1) / 2, top + 0.012, gz0 - 0.01);
  cube(b.frame, gx1 - gx0 + 0.04, 0.025, 0.02, (gx0 + gx1) / 2, top + 0.012, gz1 + 0.01);
  cube(b.frame, 0.02, 0.025, gz1 - gz0, gx0 - 0.01, top + 0.012, (gz0 + gz1) / 2);
  cube(b.frame, 0.02, 0.025, gz1 - gz0, gx1 + 0.01, top + 0.012, (gz0 + gz1) / 2);
  const face = surf('grid', [(gx0 + gx1) / 2, top + 0.004, (gz0 + gz1) / 2], [0, 0, -1], [-1, 0, 0], gz1 - gz0, gx1 - gx0);
  const into = bin();
  whole(into, face);
  const gridLit = new THREE.MeshBasicMaterial({ map: materials().lit.map, toneMapped: false, fog: false });
  mesh(zone, into, gridLit, 'bebop-grid-display');
  hitBox(zone, 'bebop-radar', gx1 - gx0, 0.12, gz1 - gz0, (gx0 + gx1) / 2, top + 0.06, (gz0 + gz1) / 2);
  // Dark plates over the rest of the top, aft of the display and round the knob.
  cube(b.frame, gx1 - gx0 + 0.06, 0.008, gz0 - GRIDBOX.z[0] - 0.06, (gx0 + gx1) / 2, top + 0.004, (GRIDBOX.z[0] + gz0) / 2 - 0.01, ['-v']);
  cube(b.frame, gx1 - gx0 + 0.06, 0.008, GRIDBOX.z[1] - gz1 - 0.07, (gx0 + gx1) / 2, top + 0.004, (gz1 + GRIDBOX.z[1]) / 2 + 0.005, ['-v']);
  cube(b.clamp, 0.006, 0.004, GRIDBOX.z[1] - gz1 - 0.09, GR.at[0] - 0.12, top + 0.01, (gz1 + GRIDBOX.z[1]) / 2 + 0.005, ['-v']);
  // The dome knob (frame 26): a tall capsule standing on its collar, as wide as a hand.
  const [kx, ky, kz] = GR.knob;
  const KNOB = 0.095;
  rod(b.hatch, [kx, top + 0.008, kz], [kx, ky + 0.07, kz], KNOB, 16);
  for (let i = 0; i < 5; i += 1) {
    const [a0, a1] = [(i / 5) * (Math.PI / 2), ((i + 1) / 5) * (Math.PI / 2)];
    cone(b.hatch, [kx, ky + 0.07 + Math.sin(a0) * KNOB, kz], [kx, ky + 0.07 + Math.sin(a1) * KNOB, kz], Math.cos(a0) * KNOB, Math.cos(a1) * KNOB, 16);
  }
  rod(b.panel, [kx, top + 0.008, kz], [kx, top + 0.035, kz], KNOB + 0.025, 16);
  disc(b.panel, [kx, top + 0.035, kz], Y, KNOB + 0.025, 16);
  // A plate of switches beside the knob, toward the screens.
  cube(b.panel, 0.2, 0.02, 0.16, kx - 0.32, top + 0.01, kz);
  for (let i = 0; i < 4; i += 1) rod(b.steel, [kx - 0.4 + i * 0.055, top + 0.02, kz], [kx - 0.4 + i * 0.055, top + 0.06, kz + 0.02], 0.007, 5);
  // A fat pipe out of its aft end, bent down into the deck.
  const [px, pz, bend] = [GR.at[0] + 0.18, GRIDBOX.z[0] - 0.075, 0.075];
  const elbow = [[px, top - 0.22, GRIDBOX.z[0] + 0.02]];
  for (let i = 0; i <= 4; i += 1) {
    const t = (i / 4) * (Math.PI / 2);
    elbow.push([px, top - 0.22 - bend + Math.cos(t) * bend, pz + bend - Math.sin(t) * bend]);
  }
  elbow.push([px, FLOOR, pz]);
  pipe(b.pipe, elbow, 0.08, 12);
  rod(b.clamp, [px, top - 0.24, GRIDBOX.z[0] - 0.005], [px, top - 0.24, GRIDBOX.z[0] + 0.02], 0.1, 12);
  rod(b.clamp, [px, FLOOR, pz], [px, FLOOR + 0.05, pz], 0.1, 12);
  // Seams and a kick panel along its port side, toward the room.
  for (const z of [GR.at[1] - 0.3, GR.at[1] + 0.3]) cube(b.clamp, 0.006, GR.top - 0.15 - FLOOR, 0.012, GRIDBOX.x[1] + 0.002, (FLOOR + GR.top - 0.15) / 2, z);
  whole(b.printed, surf('kick', [GRIDBOX.x[1] + 0.003, FLOOR + 0.16, GR.at[1]], [0, 0, -1], Y, (GRIDBOX.z[1] - GRIDBOX.z[0]) * 0.9, 0.24));
  return { gridLit };
}

// The three blue screens hung overhead in a row over the grid console, facing port and tipped down
// (frame 26): each a deep drum of glowing pale blue round its dark blue screen, closed behind by a
// dark plate and hung from the roof on two rods. The middle one shows the sessions.
const DRUM = 0.13;  // how deep each screen's glowing drum runs back from its face
function overheadScreens(b, zone) {
  const w = SC.wide;
  const h = SC.tall;
  const faces = SC.z.map((z) => surf(null, [SC.x, SC.y, z], SCREEN_R, SCREEN_U, w, h, [320, 234]));
  faces.forEach((s, i) => {
    const outer = rounded(add(s.c, s.n, 0.012), s.right, s.up, w + 0.14, h + 0.14, 0.2, 5);
    const inner = rounded(add(s.c, s.n, 0.012), s.right, s.up, w + 0.005, h + 0.005, 0.15, 5);
    band(b.glow, outer, inner, s.n);
    skirt(b.glow, outer, s.n, DRUM);
    const backPlate = rounded(add(s.c, s.n, 0.012 - DRUM), s.right, s.up, w + 0.14, h + 0.14, 0.2, 5);
    for (let k = 1; k < backPlate.length - 1; k += 1) tri(b.panel, backPlate[0], backPlate[k], backPlate[k + 1], neg(s.n));
    for (const k of [-1, 1]) {
      const from = add(add(s.c, s.right, k * (w / 2 - 0.05)), s.up, h / 2 + 0.04);
      rod(b.steel, add(from, s.n, -0.05), [from[0] - 0.02, ROOF, from[2]], 0.012, 5);
    }
    if (i !== 1) patch(b.lit, s, [0, 0, 320, 234], 0.002, i === 0 ? 'blueA' : 'blueB');
  });
  const group = part(zone, 'bebop-comm-screen', MONITOR);
  hitBox(group, 'bebop-comm-reach', 0.3, 0.7, SC.z[0] - SC.z[2] + w, 0, 0, 0);
  return display(zone, 'bebop-comm-display', faces[1], [0, 0, 320, 234], 520, 0.003);
}

// The red stool with its ring foot rest and its grey tube back (frame 26), facing the grid console.
function stool(b) {
  const [x, z] = LAYOUT.stool.at;
  disc(b.steel, [x, FLOOR + 0.02, z], Y, 0.2, 14);
  rod(b.steel, [x, FLOOR, z], [x, FLOOR + 0.02, z], 0.2, 14);
  rod(b.steel, [x, FLOOR, z], [x, FLOOR + 0.6, z], 0.03, 8);
  ring(b.rail, [x, FLOOR + 0.3, z], [X, Z], 0.18, { thick: 0.025, deep: 0.025, sides: 12 });
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.5;
    rod(b.rail, [x, FLOOR + 0.3, z], [x + Math.cos(a) * 0.17, FLOOR + 0.3, z + Math.sin(a) * 0.17], 0.01, 4);
  }
  block(b.stool, [x, FLOOR + 0.64, z], [X, Y, Z], [0.18, 0.04, 0.18]);
  block(b.clamp, [x, FLOOR + 0.59, z], [X, Y, Z], [0.16, 0.012, 0.16]);
  // The back, on the side away from the console.
  const bx = x + 0.17;
  for (const s of [-1, 1]) pipe(b.rail, [[bx - 0.02, FLOOR + 0.6, z + s * 0.13], [bx, FLOOR + 0.68, z + s * 0.13], [bx + 0.03, FLOOR + 1.08, z + s * 0.13]], 0.014, 6);
  rod(b.rail, [bx + 0.03, FLOOR + 1.08, z - 0.13], [bx + 0.03, FLOOR + 1.08, z + 0.13], 0.014, 6);
  rod(b.rail, [bx + 0.015, FLOOR + 0.86, z - 0.13], [bx + 0.015, FLOOR + 0.86, z + 0.13], 0.012, 6);
  block(b.stool, [bx + 0.022, FLOOR + 0.97, z], [unit([1, -0.07, 0]), unit([0.07, 1, 0]), Z], [0.015, 0.08, 0.12]);
}

// The black-and-yellow hazard pillar (frame 26), standing out of the starboard wall aft, its stripes
// running round it.
function hazardPillar(b) {
  const [z0, z1] = [-5.5, -5.18];
  const x1 = -SIDE + 0.13;
  const tile = 0.32 * 8;  // one repeat of the stripes' canvas along the pillar, at its width
  const face = (corners, facing, wide) => {
    const long = (ROOF - FLOOR) / tile;
    quad(b.hazard, corners, facing, [[0, 0], [0, wide / 0.32], [long, wide / 0.32], [long, 0]]);
  };
  face([[x1, FLOOR, z0], [x1, FLOOR, z1], [x1, ROOF, z1], [x1, ROOF, z0]], X, z1 - z0);
  face([[-SIDE, FLOOR, z1], [x1, FLOOR, z1], [x1, ROOF, z1], [-SIDE, ROOF, z1]], Z, x1 + SIDE);
  face([[x1, FLOOR, z0], [-SIDE, FLOOR, z0], [-SIDE, ROOF, z0], [x1, ROOF, z0]], neg(Z), x1 + SIDE);
}

// The octagonal hatch in the port wall from the landing (frame 38): its grey frame, the tread plate
// over its sill, its round door swung open forward against the wall inside on a big hinge, the door's
// dark dished face, its hub and three spokes.
function hatch(b) {
  const r = HATCH.apothem / Math.cos(Math.PI / 8);
  ring(b.hatch, HATCH.c, [Z, Y], r, { thick: HATCH.band, deep: HATCH.deep, sides: 8, turn: -Math.PI / 8 });
  // A flange round it on the room's side.
  ring(b.frame, add(HATCH.c, X, -HATCH.deep / 2 - 0.01), [Z, Y], r + 0.07, { thick: 0.06, deep: 0.02, sides: 8, turn: -Math.PI / 8 });
  const zc = BD.at[1];
  cube(b.tread, 0.66, 0.015, 0.84, SIDE, FLOOR + 0.0075, zc, ['-v']);
  for (const s of [-1, 1]) cube(b.nosing, 0.03, 0.017, 0.8, SIDE + s * 0.3, FLOOR + 0.0085, zc, ['-v']);
  // The door, swung right round against the wall forward of the frame.
  const hingeZ = HATCH.c[2] + HATCH.apothem + HATCH.band / 2;
  const plane = SIDE - 0.07;
  const c = [plane, HATCH.c[1] + 0.02, hingeZ + 0.03 + HATCH.door];
  const rim = 24;
  const at = (rr, k, x) => [x, c[1] + Math.sin((k / rim) * TAU) * rr, c[2] + Math.cos((k / rim) * TAU) * rr];
  for (let k = 0; k < rim; k += 1) {
    quad(b.hatch, [at(HATCH.door, k, plane + 0.025), at(HATCH.door, k + 1, plane + 0.025), at(HATCH.door, k + 1, plane - 0.025), at(HATCH.door, k, plane - 0.025)], [0, Math.sin(((k + 0.5) / rim) * TAU), Math.cos(((k + 0.5) / rim) * TAU)]);
  }
  disc(b.hatch, [plane - 0.025, c[1], c[2]], neg(X), HATCH.door, rim);
  disc(b.hatch, [plane + 0.025, c[1], c[2]], X, HATCH.door, rim);
  disc(b.clamp, [plane - 0.028, c[1], c[2]], neg(X), HATCH.door * 0.74, rim);
  spokes(b.hatch, [plane - 0.04, c[1], c[2]], [Z, Y], HATCH.door * 0.72, { count: 3, thick: 0.07, hub: 0.001, turn: Math.PI / 6 });
  rod(b.hatch, [plane - 0.025, c[1], c[2]], [plane - 0.07, c[1], c[2]], 0.16, 16);
  disc(b.hatch, [plane - 0.07, c[1], c[2]], neg(X), 0.16, 16);
  rod(b.clamp, [plane - 0.07, c[1], c[2]], [plane - 0.075, c[1], c[2]], 0.06, 12);
  // The hinge: a knuckle on the frame's forward side and its arm to the door's edge.
  rod(b.clamp, [plane, HATCH.c[1] - 0.28, hingeZ + 0.01], [plane, HATCH.c[1] + 0.32, hingeZ + 0.01], 0.05, 10);
  for (const y of [HATCH.c[1] - 0.2, HATCH.c[1] + 0.24]) cube(b.clamp, 0.05, 0.08, 0.16, plane, y, hingeZ + 0.09);
}

// The roof's dressing: a pipe along the port side and down the aft wall, a pipe and a bundle of
// cables along the starboard side, the lamps' fittings, the breaker panel hung over the aft
// walkway, and the lit panes high on the aft wall (frame 25's background).
function overhead(b) {
  const UNDER = ROOF - 0.18;
  pipe(b.pipe, [[1.9, UNDER, FLARE + 0.4], [1.9, UNDER, AFT + 0.07], [1.9, UNDER - 0.1, AFT + 0.07], [1.9, FLOOR, AFT + 0.07]], 0.05, 8);
  for (const z of [-2.6, -4.4]) rod(b.clamp, [1.9, UNDER, z], [1.9, ROOF, z], 0.02, 5);
  pipe(b.pipe, [[-1.25, UNDER - 0.02, FLARE + 0.2], [-1.25, UNDER - 0.02, AFT + 0.12], [-1.25, ROOF, AFT + 0.12]], 0.04, 8);
  for (const [x, sag, r] of [[0.9, 0.12, 0.022], [1.0, 0.18, 0.018], [1.1, 0.1, 0.026]]) {
    for (const [z0, z1] of [[-2.0, -3.8], [-3.8, -5.3]]) {
      const span = [];
      for (let k = 0; k <= 8; k += 1) span.push([x, ROOF - 0.17 - sag * 4 * (k / 8) * (1 - k / 8), lerp(z0, z1, k / 8)]);
      pipe(b.hose, span, r, 5);
    }
  }
  const [helmLamp, gridLamp, doorLamp] = LAYOUT.bridgeLamps;
  rod(b.shade, [helmLamp[0], ROOF, helmLamp[2]], [helmLamp[0], helmLamp[1] + 0.06, helmLamp[2]], 0.015, 5);
  cone(b.shade, [helmLamp[0], helmLamp[1] + 0.06, helmLamp[2]], [helmLamp[0], helmLamp[1] - 0.06, helmLamp[2]], 0.06, 0.2, 14);
  disc(b.bulb, [helmLamp[0], helmLamp[1] - 0.04, helmLamp[2]], [0, -1, 0], 0.11, 14);
  cube(b.shade, 0.24, 0.06, 1.3, gridLamp[0], ROOF - 0.03, gridLamp[2]);
  cube(b.glow, 0.07, 0.03, 1.2, gridLamp[0], ROOF - 0.075, gridLamp[2], ['+v']);
  rod(b.shade, [doorLamp[0], ROOF, doorLamp[2]], [doorLamp[0], doorLamp[1] + 0.1, doorLamp[2]], 0.012, 5);
  cube(b.bulb, 0.09, 0.12, 0.09, doorLamp[0], doorLamp[1], doorLamp[2]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(b.steel, [doorLamp[0] + dx * 0.07, doorLamp[1] - 0.09, doorLamp[2] + dz * 0.07], [doorLamp[0] + dx * 0.07, doorLamp[1] + 0.1, doorLamp[2] + dz * 0.07], 0.006, 4);
  // A hand-rail along the aft wall on brackets.
  pipe(b.rail, [[-2.3, FLOOR + 1.05, AFT + 0.1], [1.55, FLOOR + 1.05, AFT + 0.1]], 0.025, 8);
  for (const x of [-2.2, -1.0, 0.3, 1.45]) rod(b.rail, [x, FLOOR + 1.05, AFT + 0.1], [x, FLOOR + 1.05, AFT], 0.012, 5);
  // The lit panes high on the aft wall, in dark frames with a bar across each.
  for (const x of [-1.4, -0.4]) {
    const [w, h, y] = [0.8, 0.7, FLOOR + 1.95];
    const into = bin();
    quad(into, [[x - w / 2, y - h / 2, AFT + 0.02], [x + w / 2, y - h / 2, AFT + 0.02], [x + w / 2, y + h / 2, AFT + 0.02], [x - w / 2, y + h / 2, AFT + 0.02]], Z);
    b.panes.push(into);
    for (const [cx, cy, fw, fh] of [[x, y - h / 2, w + 0.12, 0.06], [x, y + h / 2, w + 0.12, 0.06], [x - w / 2, y, 0.06, h], [x + w / 2, y, 0.06, h], [x, y, w, 0.035], [x, y, 0.035, h]]) cube(b.frame, fw, fh, 0.06, cx, cy, AFT + 0.03, ['-w']);
  }
}

// The breaker panel hung from the roof over the aft walkway, leaning down toward the helm.
const OVERHEAD = { c: [0.2, ROOF - 0.38, -4.65], right: X, up: unit([0, 0.8, 0.6]), w: 1.2, h: 0.32 };
function breakerPanel(b) {
  const over = surf('overhead', OVERHEAD.c, OVERHEAD.right, OVERHEAD.up, OVERHEAD.w, OVERHEAD.h);
  block(b.panel, add(over.c, over.n, -0.035), [over.right, over.up, over.n], [OVERHEAD.w / 2 + 0.03, OVERHEAD.h / 2 + 0.03, 0.03]);
  whole(b.printed, over);
  bats(b.steel, over);
  for (const s of [-1, 1]) rod(b.steel, add(add(add(over.c, X, s * 0.5), over.up, 0.14), over.n, -0.06), [over.c[0] + s * 0.5, ROOF, over.c[2] - 0.12], 0.012, 5);
  return over;
}

// The instruments that answer a hand, each a part of its own: the nav keypad, whose keys light as a
// heading is punched in; the main drive's screen, its four bars run up when worked and with the
// throttle; the helm's three gauges, their needles real and moving; the breaker panel's lamps, on
// and off with its switches.
function instruments(zone, { helm: face, over, keypadFace }) {
  // The keypad: one lit key, moved from key to key as they are punched.
  const keypad = new THREE.Group();
  keypad.name = 'bebop-keypad';
  zone.add(keypad);
  const [k0, k1] = [KEYS.at(0), KEYS.at(15)];
  hitBox(keypad, 'bebop-keypad-reach', 0.42, 0.1, 0.26, ...spot(keypadFace, (k0[0] + k1[0]) / 2, (k0[1] + k1[1]) / 2, 0.03));
  const key = bin();
  const [kw, kh] = [metres(keypadFace, 22), (10 / keypadFace.px[1]) * keypadFace.h];
  const corner = (i, j) => add(add([0, 0, 0], keypadFace.right, i * kw), keypadFace.up, j * kh);
  quad(key, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], keypadFace.n);
  // Hung in the zone, not in the keypad's group: it moves, and the group's bounds are what is aimed at.
  const keyLit = mesh(zone, key, basic('#FFD27A'), 'bebop-keypad-lit');
  keyLit.visible = false;
  const keySpots = Array.from({ length: 16 }, (_, i) => spot(keypadFace, ...KEYS.at(i), 0.003));

  // The helm's gauges: a red needle on a black boss in each, turning about the dial's middle; the
  // part pointed at to tap the glass is the middle one's holder, its reach over all three.
  const red = basic('#C8281E');
  const [mx, my] = DIALS.helm[1];
  const holder = part(zone, 'bebop-gauges', spot(face, mx, my, 0.016));
  orient(holder, face.right, face.up);
  hitBox(holder, 'bebop-gauges-reach', metres(face, 190), (80 / face.px[1]) * face.h, 0.03, 0, 0, 0.01);
  const needles = DIALS.helm.map(([x, y, r]) => {
    const hub = new THREE.Group();
    hub.position.set(metres(face, x - mx), -((y - my) / face.px[1]) * face.h, 0);
    holder.add(hub);
    const into = bin();
    block(into, [metres(face, r * 0.4), 0, 0], [X, Y, Z], [metres(face, r * 0.45), metres(face, 2), 0.002]);
    disc(into, [0, 0, 0.003], Z, metres(face, r * 0.14), 10);
    mesh(hub, into, red, 'bebop-gauge-needle');
    hub.visible = false;
    return hub;
  });

  // The breaker panel's lamps.
  const overheadPart = new THREE.Group();
  overheadPart.name = 'bebop-overhead';
  zone.add(overheadPart);
  const lamps = bin();
  for (const [px, py] of BREAKERS) disc(lamps, spot(over, px, py, 0.004), over.n, 0.018, 12);
  const breakers = mesh(overheadPart, lamps, basic('#3A2410'), 'bebop-overhead-lamps').material;
  hitBox(overheadPart, 'bebop-overhead-reach', 1.3, 0.4, 0.4, ...add(over.c, over.n, 0.05));

  return { keyLit, keySpots, needles, breakers };
}

export function build(context) {
  const zone = context.zones.bridge;
  const s = surfaces();
  const look = materials();
  const MATS = {
    wall: s.bridgeWall, floor: s.bridgeFloor, ceiling: s.rib, rib: s.rib, frame: s.panel, panel: s.panel, steel: s.steel, pipe: s.pipe,
    clamp: s.clamp, hose: s.hose, rail: s.railGrey, mustard: s.mustard, seat: s.helmSeat, stool: s.stool, hatch: s.hatchGrey,
    brown: s.brown, glow: s.screenBlue, bulb: s.bulb, shade: s.shade, tread: s.tread, nosing: s.nosing, hazard: s.hazard,
    printed: look.printed, lit: look.lit, wheel: look.wheel, shell: look.shell,
  };
  const b = Object.fromEntries(Object.keys(MATS).map((name) => [name, bin()]));
  b.panes = [];
  const sweepMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const own = {};
  shell(b);
  bayFrames(b);
  const low = lowConsole(b, zone);
  helm(b, zone, sweepMaterial, own);
  const { gridLit } = gridConsole(b, zone);
  const comm = overheadScreens(b, zone);
  stool(b);
  hazardPillar(b);
  hatch(b);
  overhead(b);
  const over = breakerPanel(b);
  const working = instruments(zone, { helm: own.helmFace, over, keypadFace: low.keypadFace });
  const { panes: lit, ...heaps } = b;
  for (const [name, into] of Object.entries(heaps)) mesh(zone, into, MATS[name], `bebop-bridge-${name}`);
  for (const into of lit) mesh(zone, into, look.pane, 'bebop-bridge-lit-pane');
  panes(zone);
  // The lamps: the seat light over the helm, the blue-white one over the grid console, the warm one
  // by the door; and a faint fill while the owner is on the bridge.
  const [helmLamp, gridLamp, doorLamp] = LAYOUT.bridgeLamps;
  const lights = [[helmLamp, LAMPS.helm, 2.4, 7], [gridLamp, LAMPS.cool, 2.2, 7], [doorLamp, LAMPS.warm, 1.4, 6]].map(([at, colour, power, reach]) => ({
    lamp: lamp(zone, at, colour, { power, reach }),
    colour: new THREE.Color(colour),
    power,
  }));
  return {
    ...own,
    ...working,
    nav: low.nav,
    drive: low.drive,
    glow: low.glow,
    comm,
    gridLit,
    sweeps: [own.repeater],
    sweepMaterial,
    lights,
    fills: { bridge: fillLight(zone, 0.55) },
    last: null,
    now: 0,
    jumped: 0,
    lever: 0,
    seen: {},
    at: { throttle: -99, home: -99, comms: -99, handset: -99, radar: -99, yoke: -99, keypad: -99, drive: -99, gauges: -99 },
    overheadOn: false,
    chartOn: false,
  };
}

///////////////
// The controls
///////////////

// Note the moment a control is worked, once for each click. `id` keeps the count of each control
// apart where two work the same thing (the radar and its repeater, the nav and the home lever).
function worked(own, state, key, id = key) {
  if (!own?.seen || !state) return;
  if (own.seen[id] === state.count) return;
  own.seen[id] = state.count;
  own.at[key] = own.now;
}

export const controls = [
  {
    id: 'bridge-helm',
    part: 'bebop-helm-seat',
    kind: 'seat',
    act: 'sit',
    label: "Helm: take Jet's seat",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'bridge-throttle',
    part: 'bebop-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Main drive: take her out to the gate',
    seconds: 0.6,
    // The levers go forward (idle moves them, and then keeps them with the flight).
    move: (p, own, state) => worked(own, state, 'throttle'),
  },
  {
    id: 'bridge-home',
    part: 'bebop-nav',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the gate home',
    seconds: 0.4,
    move: (p, own, state) => worked(own, state, 'home'),
  },
  {
    id: 'bridge-helm-home',
    part: 'bebop-home-lever',
    kind: 'lever',
    act: 'home',
    label: 'Home lever: bring her home through the gate',
    seconds: 0.6,
    move: (p, own, state) => worked(own, state, 'home', 'helmHome'),
  },
  {
    id: 'bridge-comms',
    part: 'bebop-comm-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Overhead screens: every session aboard',
    seconds: 0.4,
    move: (p, own, state) => worked(own, state, 'comms'),
  },
  {
    id: 'bridge-handset',
    part: 'bebop-handset',
    kind: 'handset',
    act: 'reply',
    label: 'Comm handset: answer the latest session',
    seconds: 0.6,
    move: (p, own, state) => worked(own, state, 'handset'),
  },
  {
    id: 'bridge-radar',
    part: 'bebop-radar',
    kind: 'screen',
    act: 'scanner',
    label: 'Grid display: look outside',
    seconds: 0.4,
    move: (p, own, state) => worked(own, state, 'radar'),
  },
  {
    id: 'bridge-repeater',
    part: 'bebop-radar-repeater',
    kind: 'screen',
    act: 'scanner',
    label: 'Radar repeater: look outside',
    seconds: 0.4,
    move: (p, own, state) => worked(own, state, 'radar', 'repeater'),
  },
  {
    id: 'bridge-keypad',
    part: 'bebop-keypad',
    kind: 'button',
    label: 'Nav keypad: punch in the gate',
    seconds: 1.4,
    move: (p, own, state) => worked(own, state, 'keypad'),
  },
  {
    id: 'bridge-drive',
    part: 'bebop-main-drive',
    kind: 'screen',
    label: 'Main drive: run up the output',
    seconds: 0.6,
    move: (p, own, state) => worked(own, state, 'drive'),
  },
  {
    id: 'bridge-gauges',
    part: 'bebop-gauges',
    kind: 'button',
    label: 'Gauges: tap the glass',
    seconds: 0.4,
    move: (p, own, state) => worked(own, state, 'gauges'),
  },
  {
    id: 'bridge-overhead',
    part: 'bebop-overhead',
    kind: 'switch',
    label: 'Overhead: throw the breakers',
    seconds: 0.5,
    tip: (own) => (own?.overheadOn ? 'Overhead: throw the breakers off' : 'Overhead: throw the breakers'),
    move: (p, own, state) => {
      if (own) own.overheadOn = !!state.on;
    },
  },
  {
    id: 'bridge-chart',
    part: 'bebop-chart',
    kind: 'switch',
    label: 'Chart screen: light the chart',
    seconds: 0.5,
    tip: (own) => (own?.chartOn ? 'Chart screen: dim the chart' : 'Chart screen: light the chart'),
    move: (p, own, state) => {
      if (own) own.chartOn = !!state.on;
    },
  },
  {
    id: 'bridge-yoke',
    part: 'bebop-yoke',
    kind: 'yoke',
    label: 'Yoke: take hold and bank her',
    seconds: 1.6,
    move: (p, own, state) => worked(own, state, 'yoke'),
  },
];

///////////////
// Every frame aboard
///////////////

// The nav screen: the course from the ship through the gate to home, drawn out over a moment once
// plotted, and what the ship is doing.
function drawNav(pen, w, h, view) {
  const ink = COLOURS.crt;
  pen.fillStyle = COLOURS.screen;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(89, 210, 122, 0.12)';
  pen.fillRect(0, 0, w, h * 0.2);
  text(pen, 'NAV  ASTROGATION', w * 0.04, h * 0.11, { font: fitFont(pen, 'NAV  ASTROGATION', w * 0.9, Math.round(h * 0.12), FACE, 700, 2), color: ink, base: 'middle', track: '2px' });
  pen.strokeStyle = 'rgba(89, 210, 122, 0.18)';
  pen.lineWidth = 1;
  for (let x = w * 0.05; x < w; x += w * 0.1) {
    pen.beginPath();
    pen.moveTo(x, h * 0.22);
    pen.lineTo(x, h * 0.78);
    pen.stroke();
  }
  const points = [[w * 0.12, h * 0.64], [w * 0.5, h * 0.42], [w * 0.86, h * 0.32]];
  pen.strokeStyle = 'rgba(89, 210, 122, 0.4)';
  pen.setLineDash?.([4, 4]);
  pen.beginPath();
  pen.moveTo(...points[0]);
  pen.lineTo(...points[1]);
  pen.lineTo(...points[2]);
  pen.stroke();
  pen.setLineDash?.([]);
  const k = view.k;
  if (k > 0) {
    pen.strokeStyle = '#BFF2CF';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(...points[0]);
    const first = Math.min(1, k * 2);
    pen.lineTo(lerp(points[0][0], points[1][0], first), lerp(points[0][1], points[1][1], first));
    if (k > 0.5) pen.lineTo(lerp(points[1][0], points[2][0], k * 2 - 1), lerp(points[1][1], points[2][1], k * 2 - 1));
    pen.stroke();
  }
  pen.strokeStyle = ink;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(points[1][0], points[1][1], h * 0.07, 0, TAU);
  pen.stroke();
  pen.fillStyle = ink;
  pen.fillRect(points[0][0] - 4, points[0][1] - 4, 8, 8);
  pen.beginPath();
  pen.arc(points[2][0], points[2][1], 5, 0, TAU);
  pen.fill();
  const small = Math.round(h * 0.08);
  for (const [word, [x, y]] of [['BEBOP', points[0]], ['GATE', points[1]], ['HOME', points[2]]]) text(pen, word, x, y + h * 0.13, { font: fitFont(pen, word, w * 0.22, small, FACE, 600, 0), color: '#BFE8C8', align: 'center', base: 'middle' });
  text(pen, view.status, w * 0.04, h * 0.9, { font: fitFont(pen, view.status, w * 0.92, Math.round(h * 0.1), FACE, 700, 1), color: ink, base: 'middle', track: '1px' });
  scanLines(pen, w, h, 0.3);
}

// The main drive's screen: the output of the two nacelles and the centre pair, and the heat.
function drawDrive(pen, w, h, view) {
  const green = '#7CF29A';
  pen.fillStyle = COLOURS.screen;
  pen.fillRect(0, 0, w, h);
  text(pen, 'MAIN DRIVE', w * 0.05, h * 0.12, { font: fitFont(pen, 'MAIN DRIVE', w * 0.6, Math.round(h * 0.13), FACE, 700, 1), color: green, base: 'middle' });
  ['P', 'C1', 'C2', 'S'].forEach((name, i) => {
    const [x, top, tall, wide] = [w * (0.1 + i * 0.22), h * 0.24, h * 0.5, w * 0.12];
    pen.strokeStyle = green;
    pen.lineWidth = 2;
    pen.strokeRect(x, top, wide, tall);
    pen.fillStyle = 'rgba(124, 242, 154, 0.8)';
    pen.fillRect(x + 3, top + tall * (1 - view.bars[i]), wide - 6, tall * view.bars[i]);
    text(pen, name, x + wide / 2, h * 0.82, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: green, align: 'center', base: 'middle' });
  });
  const heat = `TEMP ${Math.round(380 + 160 * view.bars[1])} / ${Math.round(380 + 160 * view.bars[2])}`;
  text(pen, heat, w * 0.5, h * 0.93, { font: fitFont(pen, heat, w * 0.9, Math.round(h * 0.08), FACE, 600, 0), color: '#BFE8C8', align: 'center', base: 'middle' });
  scanLines(pen, w, h, 0.3);
}

// The middle overhead screen: pale blue round a dark blue panel that lists the sessions, whoever
// needs the owner first, a bright edge a moment after it is worked.
function drawBoard(pen, w, h, view) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#B8DCFA');
  glow.addColorStop(1, '#7EB2E6');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  const [x0, y0, pw, ph] = [w * 0.05, h * 0.06, w * 0.9, h * 0.88];
  pen.fillStyle = NAVY;
  roundRect(pen, x0, y0, pw, ph, 10);
  pen.fill();
  pen.strokeStyle = view.flash ? '#FFFFFF' : '#2E6EE0';
  pen.lineWidth = view.flash ? 6 : 3;
  pen.stroke();
  const inner = pw * 0.9;
  const left = x0 + pw * 0.05;
  text(pen, 'BEBOP  SESSIONS', left, y0 + ph * 0.12, { font: fitFont(pen, 'BEBOP  SESSIONS', inner, Math.round(ph * 0.11), FACE, 700, 2), color: '#86BFFF', base: 'middle', track: '2px' });
  const list = ranked(view.sessions);
  const most = 5;
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, left, y0 + ph * (0.45 + i * 0.18), { font: fitFont(pen, line, inner, Math.round(ph * 0.12), FACE, 700, 0), color: PALE, base: 'middle' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', left, y0 + ph * 0.5, { font: fitFont(pen, 'NO SESSIONS', inner, Math.round(ph * 0.12), FACE, 700, 0), color: PALE, base: 'middle' });
  } else {
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    const slot = (ph * 0.74) / most;
    shown.forEach((entry, i) => {
      const y = y0 + ph * 0.24 + slot * (i + 0.5);
      const hue = STATE[entry.status] ?? STATE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(left + ph * 0.03, y, ph * 0.028, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      const wordFont = fitFont(pen, word, inner * 0.34, Math.round(ph * 0.085), FACE, 600, 0);
      pen.font = wordFont;
      const wide = pen.measureText(word).width;
      const name = entry.name ?? '';
      text(pen, name, left + ph * 0.08, y, { font: fitFont(pen, name, inner - wide - ph * 0.12, Math.round(ph * 0.1), FACE, 700, 0), color: PALE, base: 'middle' });
      text(pen, word, left + inner, y, { font: wordFont, color: hue, align: 'right', base: 'middle' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, left + ph * 0.08, y0 + ph * 0.24 + slot * (most - 0.5), { font: `600 ${Math.round(ph * 0.085)}px ${FACE}`, color: '#86BFFF', base: 'middle' });
  }
}

const STATUS = { docked: 'BERTHED  /  HANGAR', lift: 'UNDER WAY', jump: 'GATE TRANSIT', drop: 'UNDER WAY', land: 'SETTLING ON THE BERTH', orbit: 'IN ORBIT' };
const TINT = new THREE.Color();
const FRAME = 0.05;                        // the longest step the voyage takes in one picture
const YOKE_PULL = 0.07;                    // how far the yoke draws back, metres
const LEVER = { rest: 0.45, full: -0.5 };  // the throttle's angle at rest and pushed full forward

export function idle(t, own, drive = {}) {
  if (!own?.yoke) return;
  gate(own.fills, drive);
  const step = own.last === null ? 0 : Math.max(0, t - own.last);
  const dt = Math.min(0.1, step);
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const since = (key) => t - own.at[key];

  // The repeater's sweep goes round; the repeater and the grid brighten a moment after the radar is
  // worked.
  own.sweeps[0].rotation.z = -((t * 1.6) % TAU);
  const ping = since('radar') >= 0 && since('radar') < 1.2 ? 1 - since('radar') / 1.2 : 0;
  own.sweepMaterial.color.setScalar(1 + 1.5 * ping);
  own.gridLit.color.setScalar(1 + 0.8 * ping);

  // The caution lamp blinks slowly; the tell-tale in the red slot while a session waits on the owner.
  own.lens.caution.color.set(Math.floor(t * 1.4) % 2 ? COLOURS.amber : '#4A3010');
  own.lens.tell.color.set(blink(t, drive.cloister) ? COLOURS.red : '#3A1210');

  // The yoke: drawn back and banked when worked, rocking with the ship's shake.
  const k = since('yoke') / 1.6;
  const held = k >= 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
  const tilt = (own.seen.yoke ?? 0) % 2 ? 1 : -1;
  const shake = clamp(drive.shake ?? 0);
  own.yokeGrip.position.z = YOKE_PULL * held;
  own.yokeGrip.rotation.z = tilt * 0.45 * held * held + shake * 0.1 * Math.sin(t * 13.7) + flight * 0.03 * Math.sin(t * 0.9);

  // The throttle: forward when worked and held there while she gets going, then with the flight.
  const pushed = since('throttle') >= 0 && since('throttle') < 8 ? 1 : 0;
  const want = Math.max(pushed, phase === 'docked' ? 0 : flight);
  own.lever += clamp(want - own.lever, -dt * 2.5, dt * 2.5);
  own.pivot.rotation.x = lerp(LEVER.rest, LEVER.full, smooth(own.lever));

  // The home lever: pulled back a moment when she is sent home.
  const pull = since('home') >= 0 && since('home') < 1.4 ? Math.sin(Math.PI * clamp(since('home') / 1.4)) : 0;
  own.homePivot.rotation.x = LEVER.rest + 0.4 * pull;

  // The handset: up off its cradle when worked, back a few seconds later.
  const h = since('handset');
  const lift = h >= 0 ? smooth(h / 0.5) * (1 - smooth((h - 4) / 0.8)) : 0;
  own.handGrip.position.set(0.05 * lift, 0.14 * lift, 0.03 * lift);
  own.handGrip.rotation.set(-0.5 * lift, 0, 0.25 * lift);

  // The keypad: GATE 3 1 ENT punched in turn, each key lit a moment.
  const punch = since('keypad');
  const pressed = punch >= 0 ? Math.floor(punch / KEYS.step) : -1;
  own.keyLit.visible = pressed >= 0 && pressed < KEYS.punched.length && punch % KEYS.step < KEYS.step * 0.7;
  if (own.keyLit.visible) own.keyLit.position.set(...own.keySpots[KEYS.punched[pressed]]);

  // The main drive's bars: run up for a few seconds when worked, and with the throttle.
  const run = since('drive') >= 0 && since('drive') < 4 ? Math.sin(Math.PI * clamp(since('drive') / 4)) : 0;
  const output = clamp(0.25 + 0.6 * smooth(own.lever) + 0.55 * run);
  const bars = [0.95, 0.85, 0.88, 0.97].map((v, i) => clamp(output * v + 0.03 * Math.sin(t * (2 + i))));
  repaint(own.drive, bars.map((v) => Math.round(v * 24)).join(','), drawDrive, { bars });

  // The gauges: fuel, drive with the throttle, gravity steady; a tap on the glass sets them shaking.
  const tap = since('gauges');
  const shiver = tap >= 0 && tap < 1.5 ? 0.12 * Math.exp(-3 * tap) * Math.sin(tap * 26) : 0;
  [0.38 - 0.04 * flight, 0.2 + 0.7 * smooth(own.lever), 0.8].forEach((value, i) => {
    own.needles[i].rotation.z = -Math.PI * (0.75 + 1.5 * clamp(value + shiver * (i % 2 ? -1 : 1) + 0.006 * Math.sin(t * 3 + i)));
  });

  // The breakers' lamps, and the chart's light.
  own.breakers.color.set(own.overheadOn ? (Math.floor(t * 2) % 2 ? '#FFB627' : '#FFD27A') : '#3A2410');
  own.glow.opacity = own.chartOn ? 0.35 + 0.04 * Math.sin(t * 7) : 0;

  // The screens.
  const flash = since('comms') >= 0 && since('comms') < 0.5;
  repaint(own.comm, `${sessionKey(drive)}|${flash}`, drawBoard, { sessions: drive.sessions ?? [], empty: !!drive.empty, flash });
  const plotting = since('home') >= 0 && since('home') < 6;
  const plotted = clamp(since('home') / 1.4);
  const status = plotting && phase === 'docked' && plotted < 1 ? 'PLOTTING THE GATE HOME' : STATUS[phase] ?? 'UNDER WAY';
  const course = plotting ? plotted : phase === 'docked' ? 0 : 1;
  repaint(own.nav, `${status}|${Math.round(course * 20)}`, drawNav, { k: course, status });

  // The gate's light through the glass washes the bridge.
  own.jumped = phase === 'jump' ? own.jumped + Math.min(FRAME, step) : 0;
  const sky = phase === 'jump' ? shine(Math.min(1, own.jumped / JUMP)) : { amount: 0, color: LAMPS.gate };
  TINT.set(sky.color);
  for (const [i, { lamp: light, colour, power }] of own.lights.entries()) {
    light.color.copy(colour).lerp(TINT, sky.amount * (i === 2 ? 0.35 : 0.7));
    light.intensity = power * (1 + 0.7 * sky.amount);
  }
}

// What is hung round the hull outside while boarding: nothing from the bridge.
export function cockpit() {
  return {};
}
