// The Bebop's bridge, in the crown of the head over the hangar's forward end, as the series drew it
// (frames 23 to 28 of the reference board): a flat deck behind a faceted bay of three tall panes in
// heavy dark frames, the outer two raked back, a wheel frame in each (a ring, a bar across and a
// hub), the middle pane's head notched down in a V under the hood. Along the middle pane's foot the
// four purple and green displays, including the ship's registry. The padded helm has a squared
// silver headrest frame and sleeves over its bent pipe braces. The two mustard slabs have a ribbed
// seam, recessed telltale, twin levers and a bank of instruments above the yoke. The starboard
// scan station has three suspended CRTs, a gridded display and a red stool. The port hatch opens
// onto the hangar catwalk.
//
// Everything is in the room's coordinates (plan.js): the hangar's floor at y = 0, the glass toward
// +z, port toward +x. The many small parts are gathered into one heap for each material; those in
// the shared materials of kit.js are joined with the rest of the zone (bebop.js). The printed faces
// are cells of one canvas, the atlas; the screens that change are canvases of their own.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, LAYOUT, BAY, BAY_NOTCH, PANES, BRIDGE, MONITOR } from './plan.js';
import { COLOURS, LAMPS, FACE, hash, unit, surfaces, bin, quad, block, cube, rod, pipe, mesh, hitBox, plate, wall, painted, gauge, toggles, panes, lamp, fill as fillLight, gate, blink, sessionKey, ranked, STATE, WORD, EMPTY, grime } from './kit.js';
import { SECONDS as JUMP, shine } from './gate.js';
import { wear, occlude, reflect, smoothed } from '../../../storyboard/shipkit.js';

// The bebop's metal worn as the Falcon's rooms are (storyboard/wear): every mesh of the zone drawn
// in a material `how` names (material to options) takes a worn copy of it, so the materials the
// rooms share stay as they are elsewhere. Nothing is done where there is no page (Node, the tests).
// A material's `rough` and `metal` set its copy's roughness and metalness (the decks take the
// lamps' gloss), and `warm` multiplies its copy's colour. Returns each material's worn copy.
const BEBOP_WEAR = { ship: 'bebop', room: 'room', ahead: 0, tint: '#FFE8D0', dirt: '#4A2C16', scale: 2, grime: 0.8, chips: 0.025, relief: 0.45, bare: '#9A948C', contrast: 1.4, mirror: 0.3, fill: 0.8 };
// The photographed set each kind of surface takes over its own colour.
const SETS = {
  plating: { set: 'steel', setScale: 1.4, setStrength: [0.6, 1.2, 0.8] },
  paint: { set: 'painted', setScale: 1.1, setStrength: [0.05, 0.7, 0.6] },
  metal: { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2], relief: 0.25 },
  enamel: { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], grime: 0.5, relief: 0.2 },
  tread: { set: 'plate', setScale: 0.6, setStrength: [0.8, 1.6, 0.9], relief: 0.2 },
  hide: { set: 'leather', setScale: 0.5, setStrength: [0.9, 7, 3], grime: 0.45, chips: 0, relief: 0.12, spread: 0.15, mirror: 0.2 },
  rubber: { set: 'rubber', setScale: 0.6, setStrength: [0.6, 1.2, 1] },
};
function wearZone(zone, how) {
  if (typeof globalThis.document?.createElementNS !== 'function') return;
  const made = new Map();
  zone.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !how.has(o.material)) return;
    if (!made.has(o.material)) {
      const { rough, metal, warm, ...with_ } = how.get(o.material);
      const copy = o.material.clone();
      if (rough !== undefined) copy.roughness = rough;
      if (metal !== undefined) copy.metalness = metal;
      if (warm) copy.color.multiply(new THREE.Color(warm));
      made.set(o.material, wear(copy, { ...BEBOP_WEAR, ...with_ }));
    }
    o.material = made.get(o.material);
  });
  return made;
}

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
const BAR = 0.065;   // the lip inside the glazing gasket
const DEPTH = 0.074; // depth of the inside reveal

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
const L_OUT = [[0.48, FLOOR], [0.02, FLOOR], [0.02, FLOOR + 0.11], [LC.at[1] - LC.half[1], FLOOR + 0.18], [LC.at[1] - LC.half[1], FLOOR + 0.37], [0.25, LC.top + 0.13], [0.48, LC.top + 0.13]];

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
  overhead: [1152, 400, 480, 128], // the aft bulkhead breaker panel
  scope: [1636, 400, 236, 236],    // the radar repeater's green face
  kick: [504, 640, 600, 96],       // a kick panel's louvres
  access: [1110, 640, 300, 210],   // the grid console's access covers
  notice: [1420, 640, 380, 190],   // the port hatch's service plate
};

// Where things lie on the printed faces, in the cell's pixels.
const LOW_SCREENS = [[20, 12, 176, 106], [214, 12, 368, 106], [406, 12, 563, 106], [600, 8, 823, 113]];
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
function bezel(into, s, px, py, r, wide = 0.012, deep = 0.012, sides = 32) {
  const r0 = metres(s, r);
  const r1 = r0 + wide;
  const lip = wide * 0.3;
  lathe(into, spot(s, px, py), s.n, [[r1, 0], [r1, deep - lip], [r1 - lip * 0.3, deep - lip * 0.3], [r1 - lip, deep], [r0 + lip, deep], [r0 + lip * 0.3, deep - lip * 0.3], [r0, deep - lip], [r0, 0]], sides);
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
function cone(into, a, b, r0, r1, sides = 20) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, X) : cross(axis, Y));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring2 = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const long = Math.hypot(...sub(b, a));
    const [n0, n1] = ring2.map((out) => unit(add(out.map((x) => x * long), axis, r0 - r1)));
    quad(into, [add(a, ring2[0], r0), add(b, ring2[0], r1), add(b, ring2[1], r1), add(a, ring2[1], r0)], add(ring2[0], ring2[1]), undefined, [n0, n0, n1, n1]);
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
function roundOutline(c, u, v, r, sides, turn = 0) {
  return Array.from({ length: sides }, (_, i) => {
    const t = turn + TAU * i / sides;
    return add(add(c, u, r * Math.cos(t)), v, r * Math.sin(t));
  });
}

// Loose triangles put into a heap with their normals smoothed where they turn less than `crease`.
function settle(into, position, crease) {
  const raw = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const normal = smoothed(raw, crease).attributes.normal.array;
  for (let i = 0; i < position.length; i += 1) into.position.push(position[i]);
  for (let i = 0; i < normal.length; i += 1) into.normal.push(normal[i]);
  for (let i = 0; i < position.length / 3; i += 1) into.uv.push(0, 0);
  raw.dispose();
}

// A skin over closed outlines of the same count, each going round the same axis anticlockwise seen
// from its tip, listed from the outside back, over the front and in: a moulded rim, a pad, a hood.
function loft(into, rings, crease = 0.85) {
  const position = [];
  const put = (p, q, r) => {
    if (Math.hypot(...cross(sub(q, p), sub(r, p))) > 1e-10) position.push(...p, ...q, ...r);
  };
  for (let i = 1; i < rings.length; i += 1) {
    const [a, b] = [rings[i - 1], rings[i]];
    for (let k = 0; k < a.length; k += 1) {
      const j = (k + 1) % a.length;
      put(a[k], a[j], b[j]);
      put(a[k], b[j], b[k]);
    }
  }
  settle(into, position, crease);
}

// A turned part about the axis n through c: its profile as [radius, height along n], listed as loft
// has it.
function lathe(into, c, n, profile, sides = 40, crease = 0.85) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? X : Y));
  loft(into, profile.map(([r, height]) => roundOutline(add(c, n, height), u, cross(n, u), r, sides)), crease);
}

// A run of an outline as `prism` has it, cast instead of cut: its corners and the edges of its ends
// eased `r` inside the same sizes. The corners beside a side in `skip` and those on the deck stay
// square.
function moulded(into, outline, axis, [s0, s1], skip = [], r = 0.018) {
  const count = outline.length;
  const onDeck = (p) => p[1] <= FLOOR + 1e-6;
  const points = [];  // each with the side that leaves it, or null inside an eased corner
  outline.forEach((p, i) => {
    const [before, after] = [outline[(i + count - 1) % count], outline[(i + 1) % count]];
    if (onDeck(p) || skip.includes(i) || skip.includes((i + count - 1) % count)) {
      points.push([p, i]);
      return;
    }
    const toward = (q) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(r * 1.6, long * 0.4) / long;
      return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
    };
    const [a, c] = [toward(before), toward(after)];
    for (let k = 0; k <= 3; k += 1) {
      const t = k / 3;
      points.push([[0, 1].map((d) => (1 - t) ** 2 * a[d] + 2 * t * (1 - t) * p[d] + t * t * c[d]), k === 3 ? i : null]);
    }
  });
  const total = points.length;
  const area = points.reduce((sum, [p], i) => sum + p[0] * points[(i + 1) % total][0][1] - points[(i + 1) % total][0][0] * p[1], 0);
  const outward = points.map(([p], i) => {
    const q = points[(i + 1) % total][0];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) * Math.sign(area);
    return [(q[1] - p[1]) / long, -(q[0] - p[0]) / long];
  });
  const drawnIn = (by) => points.map(([p], i) => {
    const [m, n] = [outward[(i + total - 1) % total], outward[i]];
    const k = by / (1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] - (m[0] + n[0]) * k, onDeck(p) ? p[1] : p[1] - (m[1] + n[1]) * k];
  });
  const [lo, hi] = [Math.min(s0, s1), Math.max(s0, s1)];
  const cut = r * (1 - Math.SQRT1_2);
  const runs = [[lo, r], [lo + cut, cut], [lo + r, 0], [hi - r, 0], [hi - cut, cut], [hi, r]].map(([s, by]) => [s, drawnIn(by)]);
  const at = ([a, y], s) => (axis === 'x' ? [s, y, a] : [a, y, s]);
  const skin = bin();
  for (let i = 1; i < runs.length; i += 1) {
    const [[sa, a], [sb, b]] = [runs[i - 1], runs[i]];
    for (let k = 0; k < total; k += 1) {
      const j = (k + 1) % total;
      if (onDeck(points[k][0]) && onDeck(points[j][0])) continue;
      if (i === 3 && skip.includes(points[k][1])) continue;
      const n = outward[k];
      quad(skin, [at(a[k], sa), at(a[j], sa), at(b[j], sb), at(b[k], sb)], axis === 'x' ? [0, n[1], n[0]] : [n[0], n[1], 0]);
    }
  }
  flat(skin, { across: axis, at: lo, outline: runs[0][1], facing: -1 });
  flat(skin, { across: axis, at: hi, outline: runs.at(-1)[1], facing: 1 });
  settle(into, skin.position, 0.8);
}

function filletTube(into, points, radius, sides = 18, closed = false) {
  // The runs are bent in one plane. Share each elbow's cross section with the next segment.
  const normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[1])));
  const sections = points.map((p, i) => {
    const before = points[i - 1] ?? (closed ? points.at(-1) : p);
    const after = points[i + 1] ?? (closed ? points[0] : p);
    const across = unit(cross(normal, sub(after, before)));
    return roundOutline(p, normal, across, radius, sides).map((point) => [point, unit(sub(point, p))]);
  });
  for (let i = closed ? 0 : 1; i < sections.length; i += 1) {
    const [a, b] = [sections[i - 1] ?? sections.at(-1), sections[i]];
    for (let k = 0; k < sides; k += 1) {
      const j = (k + 1) % sides;
      const corners = [a[k], a[j], b[j], b[k]];
      const normals = corners.map((entry) => entry[1]);
      quad(into, corners.map((entry) => entry[0]), unit(add(normals[0], normals[1])), undefined, normals);
    }
  }
}

// A stuffed pad: rounded sides, a bead of piping round its shoulder, its face swelling to the middle.
function cushion(into, piping, c, u, v, w, h, r, depth) {
  const n = cross(u, v);
  const half = Math.min(w, h) / 2;
  const ring = (inset, height) => rounded(add(c, n, depth * height), u, v, w - 2 * inset, h - 2 * inset, Math.max(0.005, r - inset), 5);
  const middle = add(c, n, depth * 0.6);
  const shoulder = Math.min(0.036, half * 0.5);
  const behind = add(c, n, depth * -0.46);
  loft(into, [ring(0, 0).map(() => behind), ring(0.015, -0.46), ring(0.006, -0.34), ring(0.004, 0.02), ring(0.009, 0.1)]);
  loft(piping, [ring(0.009, 0.1), ring(0.002, 0.12), ring(0, 0.17), ring(0.002, 0.22), ring(0.009, 0.24)], 1.2);
  loft(into, [ring(0.009, 0.24), ring(0.006, 0.31), ring(shoulder * 0.42, 0.42), ring(shoulder, 0.51), ring(lerp(shoulder, half, 0.45), 0.575), ring(0, 0).map(() => middle)]);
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

// The instrument strip faces the seated pilot, below the mustard shoulders seen from the front.
function paintHelm(pen, w, h) {
  ground(pen, w, h, 53, '#353132');
  const names = ['FUEL', 'DRIVE', 'GRAV'];
  DIALS.helm.forEach(([x, y, r], i) => gauge(pen, x, y, r, null, names[i]));
  tag(pen, 'REPEATER', 139, 80, 82, 13);
  tag(pen, 'AUXILIARY', 240, 14, 110, 13);
  tag(pen, 'CAUTION', 13, 52, 62, 13);
  printSwitches(pen, 'helm', [[0, 3]]);
  grille(pen, 83, 22, 46, 51);
  for (const [x, colour] of [[91, '#CE8443'], [107, '#346C48'], [121, '#712B28']]) dot(pen, x, 81, 3, colour, true);
  for (const x of [132, 218, 370, 391, 575]) {
    pen.fillStyle = 'rgba(8, 10, 10, 0.6)';
    pen.fillRect(x, 11, 2, 72);
  }
}

// The low console's face round its four screens, each named on a plate under it.
function paintLow(pen, w, h) {
  ground(pen, w, h, 61, '#1E2422');
  const names = ['NAV', 'MAIN DRIVE', 'CHART', 'GATE REGISTRY'];
  LOW_SCREENS.forEach(([x0, y0, x1, y1], i) => {
    crt(pen, x0, y0, x1 - x0, y1 - y0);
    words(pen, names[i], (x0 + x1) / 2, y1 + 14, x1 - x0 - 20, 13);
  });
  [194, 387, 581].forEach((x, i) => dot(pen, x, 59, 5, ['#59D27A', '#FFB627', '#86CBFF'][i], i !== 1));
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

function paintRegistry(pen, w, h) {
  pen.fillStyle = '#100D1F';
  pen.fillRect(0, 0, w, h);
  const ink = '#DBD8F2';
  const bars = [[6, 57], [h - 28, 22]];
  for (const [y, tall] of bars) {
    pen.fillStyle = '#292246';
    pen.fillRect(6, y, w - 12, tall);
    for (let i = 0; i < 1200; i += 1) {
      pen.fillStyle = i % 2 ? 'rgba(152, 131, 205, 0.14)' : 'rgba(6, 4, 15, 0.25)';
      pen.fillRect(6 + (w - 14) * hash(i + 13), y + (tall - 2) * hash(i + 701), 2, 2);
    }
  }
  const line = (s, x, y, wide, size, color = ink, weight = 700) => text(pen, s, x, y, {
    font: fitFont(pen, s, wide, size, FACE, weight, 0), color, base: 'middle',
  });
  [['TIME', 14, 48], ['SHIP NAME', 80, 99], ['USE', 196, 40], ['PASSCOUNTER', 253, 145]].forEach(([s, x, width], i) => {
    dot(pen, x, 17, 3, '#FB695C', i < 2);
    line(s, x + 8, 17, width, 14);
  });
  line('SEARCH', 14, 47, 150, 26, '#F6F1FF');
  line('FRONT   /   REAR', 363, 47, 131, 14, LILAC);
  line('TIME', 15, 76, 72, 13, LILAC);
  line('15 : 22', 14, 96, 121, 28);
  line('SHIP NAME', 142, 76, 90, 13, LILAC);
  line('BEBOP', 140, 97, 127, 34, '#FFAD78', 800);
  line('PASS COUNTER', 279, 76, 153, 13, LILAC);
  line('51', 280, 96, 42, 28, '#FFAD78');
  line('268170', 335, 96, 83, 20);
  pen.fillStyle = '#252039';
  pen.fillRect(14, 119, 126, 105);
  pen.strokeStyle = '#76628F';
  pen.strokeRect(14.5, 119.5, 125, 104);
  pen.fillStyle = '#635773';
  pen.fillRect(15, 120, 124, 16);
  line('SHIP RECORD', 21, 128, 112, 12, '#F7ECFF');
  [['REGISTRY', '268170'], ['SERVICE', 'PRIVATE'], ['CLASS', 'INTERPLANETARY']].forEach(([label, value], i) => {
    const y = 144 + i * 25;
    pen.fillStyle = i % 2 ? '#352D48' : '#2C263E';
    pen.fillRect(18, y - 4, 117, 23);
    line(label, 23, y + 1, 108, 10, LILAC);
    line(value, 23, y + 12, 108, 12, '#E5D8F3');
  });
  const rows = [
    'Rocketranchor X2', 'SWORDFISH II (MONO racer) X1', 'HAMMERHEAD (MONO boat) X1',
    'REDTAIL (MONO carrier) X1', 'Reconstructed interplanetary spaceship.', 'Private use for bounty-hunting.',
  ];
  line('…7,772kg', 152, 120, 260, 14, '#97BBD9');
  rows.forEach((s, i) => line(s, 152, 139 + i * 16, 278, 15, i < 4 ? '#C9DDF4' : '#EEE4F6'));
  for (const [i, label] of ['MOVE', 'ZOOM +', 'ZOOM −'].entries()) {
    pen.fillStyle = '#233956';
    pen.fillRect(438, 123 + i * 26, 44, 20);
    pen.strokeStyle = '#535D89';
    pen.strokeRect(438.5, 123.5 + i * 26, 43, 19);
    words(pen, label, 460, 133 + i * 26, 40, 10, { color: '#AFC9E9' });
  }
  pen.fillStyle = '#706399';
  pen.fillRect(491, 128, 3, 79);
  pen.beginPath();
  pen.moveTo(486, 130);
  pen.lineTo(492.5, 119);
  pen.lineTo(499, 130);
  pen.moveTo(486, 204);
  pen.lineTo(492.5, 215);
  pen.lineTo(499, 204);
  pen.fill();
  pen.fillStyle = '#672740';
  pen.fillRect(14, 238, 484, 14);
  pen.fillStyle = '#E373A7';
  pen.fillRect(17, 240, 287, 10);
  line('CONNECT BEBOP', 323, 245, 169, 14, '#FF9CCB', 800);
  line('GATE PUBLIC CORPORATION', 14, h - 17, 237, 13, '#F4EEFF');
  line('SEARCH ENGINE Ver.3.11', 281, h - 17, 216, 13);
  pen.strokeStyle = '#8576AE';
  pen.strokeRect(6.5, 6.5, w - 13, h - 13);
  scanLines(pen, w, h, 0.12);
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
  glow.addColorStop(0, '#283768');
  glow.addColorStop(1, '#0C1428');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(232, 60, 80, 0.7)';
  pen.fillRect(w * 0.62, h * 0.62, w * 0.22, h * 0.12);
  pen.fillStyle = 'rgba(80, 220, 140, 0.8)';
  pen.fillRect(w * 0.5, h * 0.5, 18, 12);
  pen.fillStyle = 'rgba(255, 200, 120, 0.5)';
  pen.fillRect(w * 0.3, h * 0.36, 30, 14);
  const step = 20;
  pen.beginPath();
  for (let x = 6; x < w - 4; x += step) {
    pen.moveTo(x, 4);
    pen.lineTo(x, h - 4);
  }
  for (let y = 6; y < h; y += step) {
    pen.moveTo(4, y);
    pen.lineTo(w - 4, y);
  }
  pen.strokeStyle = 'rgba(96, 145, 253, 0.53)';
  pen.lineWidth = 6;
  pen.stroke();
  pen.strokeStyle = '#E5EDFF';
  pen.lineWidth = 1.7;
  pen.stroke();
}

// An outer overhead screen (frame 26): pale blue, glowing, with dark blue panels of figures on it.
function paintBlue(pen, w, h, seed) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#171F3D');
  glow.addColorStop(1, '#090F25');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = NAVY;
  roundRect(pen, w * 0.08, h * 0.1, w * 0.84, h * 0.8, 12);
  pen.fill();
  pen.strokeStyle = '#426AC5';
  pen.lineWidth = 2;
  pen.stroke();
  const rows = seed ? ['DRIVE  412  409', 'GRAV CYL  0.92 G', 'O2  21.0  CO2 0.4', 'BILGE  DRY', 'HULL  NOMINAL'] : ['GATE  NET  OK', 'LANE  07  CLEAR', 'TRAFFIC  3', 'ETA  --:--', 'BEACON  147.23'];
  rows.forEach((row, i) => text(pen, row, w * 0.14, h * (0.22 + i * 0.14), { font: fitFont(pen, row, w * 0.72, Math.round(h * 0.1), FACE, 700, 1), color: '#86BFFF', base: 'middle', track: '1px' }));
  pen.fillStyle = '#2E6EE0';
  for (let i = 0; i < 6; i += 1) {
    const bar = h * 0.075 * hash(i + seed * 7);
    pen.fillRect(w * (0.62 + 0.04 * i), h * 0.86 - bar, w * 0.025, bar);
  }
  scanLines(pen, w, h, 0.16);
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

function paintAccess(pen, w, h) {
  ground(pen, w, h, 117, '#71512C');
  pen.strokeStyle = '#372D25';
  pen.lineWidth = 2;
  pen.strokeRect(15, 14, w - 30, h - 28);
  tag(pen, 'SERVICE  /  SCAN', 68, 30, 164, 20);
  grille(pen, 60, 142, w - 120, 38, 8);
}

function paintNotice(pen, w, h) {
  ground(pen, w, h, 133, '#3E474D');
  words(pen, 'BRIDGE', w / 2, 51, w - 38, 48);
  words(pen, 'CATWALK ACCESS', w / 2, 102, w - 40, 29, { color: '#AEB6BD' });
  pen.fillStyle = '#B4915F';
  pen.fillRect(33, 132, w - 66, 2);
  words(pen, 'KEEP SILL CLEAR', w / 2, 155, w - 50, 22, { color: '#D9B77B' });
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
  access: paintAccess,
  notice: paintNotice,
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

// One metre of the bridge's plate in `base`: a narrow shut line with a worn lip, rivets, faint rust.
function platePaint(pen, w, h, base) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(26, 24, 22, 0.1)' : 'rgba(220, 208, 190, 0.07)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 6 + 40 * hash(i + 5), 1);
  }
  const run = (x, y, long, wide) => {
    const rust = pen.createLinearGradient(0, y, 0, y + long);
    rust.addColorStop(0, 'rgba(84, 50, 34, 0.32)');
    rust.addColorStop(1, 'rgba(84, 50, 34, 0)');
    pen.fillStyle = rust;
    pen.fillRect(x, y, wide, long);
  };
  for (let i = 0; i < 5; i += 1) run(w * hash(41 + i * 5.3), 6, h * (0.1 + 0.25 * hash(41 + i * 2.1)), 2 + 5 * hash(41 + i * 7.1));
  for (const [tone, from, wide] of [['rgba(22, 18, 16, 0.22)', 0, 7], ['rgba(16, 13, 12, 0.6)', 1, 3], ['rgba(226, 212, 192, 0.16)', 7, 2]]) {
    pen.fillStyle = tone;
    pen.fillRect(0, from, w, wide);
    pen.fillRect(from, 0, wide, h);
  }
  for (let k = 0; k < 8; k += 1) {
    for (const [x, y] of [[24, 24 + (k * h) / 8], [24 + (k * w) / 8, 24]]) {
      pen.fillStyle = 'rgba(18, 14, 12, 0.4)';
      pen.beginPath();
      pen.arc(x + 0.8, y + 1.4, 5.6, 0, TAU);
      pen.fill();
      pen.fillStyle = 'rgba(196, 180, 162, 0.34)';
      pen.beginPath();
      pen.arc(x, y, 4.4, 0, TAU);
      pen.fill();
    }
  }
}

// The atlas and painted finishes are shared by all instances of the bridge.
let looks = null;
function materials() {
  if (looks) return looks;
  const map = canvasTex(ATLAS[0], ATLAS[1], drawAtlas);
  const printed = std('#FFFFFF', { rough: 0.62, metal: 0.18, flat: false });
  printed.map = map;
  looks = {
    printed,
    lit: new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }),
    wall: painted((pen, w, h) => platePaint(pen, w, h, '#675B53'), [512, 512], { rough: 0.82, metal: 0.12, bump: 0.005, metre: true }),
    floor: painted((pen, w, h) => platePaint(pen, w, h, '#615E66'), [512, 512], { rough: 0.86, metal: 0.15, bump: 0.005, metre: true }),
    mustard: std('#AF8449', { rough: 0.58, metal: 0.16 }),
    rib: std('#615853', { rough: 0.74, metal: 0.24 }),
    frame: std('#36353A', { rough: 0.56, metal: 0.27 }),
    wheel: std('#4D403C', { rough: 0.48, metal: 0.31 }),
    edge: std('#9A9188', { rough: 0.45, metal: 0.36 }),
    seat: std('#86513A', { rough: 0.74, metal: 0.05 }),
    seatUpper: std('#93634A', { rough: 0.72, metal: 0.04 }),
    piping: std('#AA7155', { rough: 0.82, metal: 0.03 }),
    sleeve: std('#677A89', { rough: 0.4, metal: 0.33, flat: false }),
    pipe: std('#54616A', { rough: 0.42, metal: 0.3, flat: false }),
    console: std('#41404A', { rough: 0.58, metal: 0.18 }),
    crtCase: std('#424754', { rough: 0.62, metal: 0.25 }),
    crtFace: std('#576978', { rough: 0.38, metal: 0.25 }),
    gridRim: std('#718095', { rough: 0.42, metal: 0.27 }),
    knob: std('#65778A', { rough: 0.28, metal: 0.29 }),
    hatch: std('#657282', { rough: 0.6, metal: 0.25 }),
    pip: basic('#E0301E'),
    shell: std('#9C724B', { rough: 0.68, metal: 0.16 }),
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
  plate(b.rib, [...HEADLINE, [SIDE, FLARE], [SIDE, AFT], [-SIDE, AFT], [-SIDE, FLARE]], ROOF, -1);
  // Under each pane, from the deck to the sill: brown panelling (frame 28), riveted.
  for (const { a, b: b2, n } of FRAMES) {
    quad(b.wall, [[a[0], FLOOR, a[2]], [b2[0], FLOOR, b2[2]], [b2[0], SILL, b2[2]], [a[0], SILL, a[2]]], n);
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
    if (i === 1) {
      const left = [x0, HEAD, z0];
      const right = [x1, HEAD, z1];
      quad(b.rib, [left, right, [x1, ROOF, z1], [x0, ROOF, z0]], FRAMES[i].n);
      tri(b.rib, left, BAY_NOTCH, right, FRAMES[i].n);
    } else {
      quad(b.rib, [[x0, HEAD, z0], [x1, HEAD, z1], [x1, ROOF, z1], [x0, ROOF, z0]], FRAMES[i].n);
    }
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
  for (const x of [-1.95, -0.2, 1.4]) cube(b.rib, 0.14, ROOF - FLOOR, 0.1, x, (FLOOR + ROOF) / 2, AFT + 0.05, ['-w']);
  for (const z of [-2.0, -3.8, -5.3]) cube(b.rib, 2 * SIDE, 0.105, 0.14, 0, ROOF - 0.0525, z, ['+v']);
  cube(b.clamp, 0.03, 0.16, FLARE - AFT - 0.02, -SIDE + 0.015, FLOOR + 0.08, (AFT + FLARE + 0.02) / 2, ['-u']);
  cube(b.clamp, 2 * SIDE - 0.06, 0.16, 0.03, 0, FLOOR + 0.08, AFT + 0.015, ['-w']);
}

// Gasket, steel reveal and wheel frames follow the three panes and the common V-notch.
function bayFrames(b) {
  const bar = (p, q, n, wide = BAR, depth = DEPTH) => {
    const along = unit(sub(q, p));
    const across = unit(cross(along, n));
    const c = add(mid(p, q), n, depth / 2);
    const half = Math.hypot(...sub(q, p)) / 2;
    block(b.frame, c, [along, across, n], [half, wide / 2, depth / 2]);
    block(b.edge, add(c, n, depth / 2 + 0.003), [along, across, n], [half - 0.012, wide * 0.17, 0.003], ['-w']);
  };
  FRAMES.forEach(({ a, b: end, d, u, v, n }, i) => {
    const head = HEADLINE.slice(i, i + 2).map(([x, z]) => [x, HEAD, z]);
    if (i === 1) head.splice(1, 0, BAY_NOTCH);
    for (let k = 1; k < head.length; k += 1) bar(head[k - 1], head[k], n);
    bar(a, end, n, 0.09);
    for (let k = 1; k < 8; k += 1) bolt(b.steel, add(add(a, sub(end, a), k / 8), n, DEPTH + 0.006), n, 0.009);

    const limit = i === 1 ? BAY_NOTCH : d;
    const height = Math.hypot(...sub(limit, i === 1 ? mid(a, end) : a));
    const r = Math.min(BAY.ring, height / 2 - 0.09, Math.hypot(...sub(end, a)) / 2 - 0.08);
    const centre = add(add(mid(a, end), v, height / 2), n, 0.033);
    for (const [radius, width, depth] of [[r, 0.05, 0.046], [r - 0.072, 0.023, 0.029]]) {
      const [out, into, front] = [radius + width / 2, radius - width / 2, depth / 2];
      const ease = width * 0.24;
      lathe(b.wheel, centre, n, [[out, -front], [out, front - ease]], 64);
      lathe(b.edge, centre, n, [[out, front - ease], [out - ease * 0.3, front - ease * 0.3], [out - ease, front], [out - ease - 0.004, front]], 64);
      lathe(b.wheel, centre, n, [[out - ease - 0.004, front], [into + ease, front], [into + ease * 0.3, front - ease * 0.3], [into, front - ease], [into, -front]], 64);
    }
    const t = (i - 1) * 0.67;
    const spoke = add(u.map((x) => x * Math.cos(t)), v, Math.sin(t));
    const across = unit(cross(spoke, n));
    block(b.wheel, centre, [spoke, across, n], [r - 0.011, 0.017, 0.021]);
    block(b.edge, add(centre, n, 0.022), [spoke, across, n], [r - 0.025, 0.004, 0.002], ['-w']);
    // The hub, turned: a dished cap with a worn lip and a nut at its middle.
    lathe(b.wheel, centre, n, [[0.072, -0.026], [0.072, 0.034], [0.07, 0.04]], 36);
    lathe(b.edge, centre, n, [[0.07, 0.04], [0.065, 0.044], [0.055, 0.045], [0.05, 0.042]], 36);
    lathe(b.wheel, centre, n, [[0.05, 0.042], [0.044, 0.038], [0.019, 0.038]], 36);
    lathe(b.steel, centre, n, [[0.019, 0.036], [0.018, 0.043], [0.012, 0.047], [0, 0.048]], 20);
  });
  CORNERS.forEach(([x, z], i) => {
    const [tx, tz] = HEADLINE[i];
    const n = unit(add(FRAMES[Math.max(0, i - 1)].n, FRAMES[Math.min(2, i)].n));
    bar([x, SILL, z], [tx, HEAD, tz], n, 0.15, 0.12);
  });
}

// The low console carries the nav, drive, chart, and registry screens below the glazing.
function lowConsole(b, zone) {
  prism(b.mustard, L_OUT, 'x', LOWX, [0, 3, 4, 5, 6]);
  const face = side(L_OUT, 4, [LOWX[1], LOWX[0]], 'low');
  whole(b.printed, face);
  const top = side(L_OUT, 5, [LOWX[1], LOWX[0]], 'lowTop');
  whole(b.printed, top);
  whole(b.printed, side(L_OUT, 3, [LOWX[1], LOWX[0]], 'kick'));
  for (const rect of LOW_SCREENS) {
    frame(b.frame, face, rect, 6, 0.017);
    const [x0, y0, x1, y1] = rect;
    for (const edge of [[x0 - 4, y0 - 4, x1 + 4, y0 - 2], [x0 - 4, y1 + 2, x1 + 4, y1 + 4],
      [x0 - 4, y0 - 2, x0 - 2, y1 + 2], [x1 + 2, y0 - 2, x1 + 4, y1 + 2]]) patch(b.edge, face, edge, 0.0185);
  }
  bats(b.steel, top);
  patch(b.lit, face, LOW_SCREENS[2], 0.005, 'chart');
  patch(b.lit, face, LOW_SCREENS[3], 0.005, 'registry');
  const [x0, y0, x1, y1] = LOW_SCREENS[3];
  const chart = part(zone, 'bebop-chart', spot(face, (x0 + x1) / 2, (y0 + y1) / 2, 0.015));
  // The switch still lights the adjacent chart. The registry is on the face of the same unit.
  const glass = bin();
  patch(glass, face, LOW_SCREENS[2], 0.007, 'chart');
  const glow = mesh(zone, glass, new THREE.MeshBasicMaterial({ map: materials().lit.map, color: '#C8B8FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 'bebop-chart-glow').material;
  hitBox(chart, 'bebop-chart-reach', 0.45, 0.28, 0.3, 0, 0, 0);
  // A rolled trim along each end of the case.
  for (const [x, inward] of [[LOWX[0], 1], [LOWX[1], -1]]) pipe(b.shell, L_OUT.slice(2, 6).map(([z, y]) => [x + inward * 0.012, y, z]), 0.015, 12);
  // A lip along the face's foot, under the screens' name plates.
  const foot = FLOOR + 0.363;
  rod(b.frame, [LOWX[0], foot, LC.at[1] - LC.half[1] - 0.01], [LOWX[1], foot, LC.at[1] - LC.half[1] - 0.01], 0.018, 6);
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
  cushion(b.seat, b.piping, [cx, FLOOR + 0.46, cz + 0.06], X, neg(Z), 0.55, 0.51, 0.088, 0.12);
  rod(b.clamp, [cx - 0.2, FLOOR + 0.18, cz - 0.14], [cx + 0.2, FLOOR + 0.18, cz - 0.14], 0.033, 10);
  const lean = unit([0, 1, -0.02]);
  const back = unit([0, 0.02, 1]);
  const centre = [cx, FLOOR + 1.06, cz - 0.29];
  cushion(b.shell, b.clamp, add(centre, back, -0.003), neg(X), lean, 0.61, 1.29, 0.14, 0.105);
  cushion(b.seat, b.piping, add(centre, lean, -0.23), X, lean, 0.49, 0.5, 0.09, 0.12);
  cushion(b.seatUpper, b.piping, add(centre, lean, 0.28), X, lean, 0.51, 0.52, 0.1, 0.13);
  for (const s of [-1, 1]) {
    const wing = unit([1, 0, -s * 0.45]);
    cushion(b.seat, b.piping, add(add(centre, X, s * 0.235), back, 0.018), wing, lean, 0.13, 0.94, 0.06, 0.099);
  }
  const head = add(add(centre, lean, 0.65), back, 0.016);
  cushion(b.seatUpper, b.piping, add(head, back, -0.004), X, lean, 0.35, 0.26, 0.07, 0.13);
  const loop = add(head, back, 0.056);
  // The frame's outer and inner outlines, drawn into its metal by `by` at `height` along the back.
  const hoop = (by, height) => rounded(add(loop, back, height), X, lean, 0.66 - 2 * by, 0.32 - 2 * by, 0.054 - by, 6);
  const well = (by, height) => rounded(add(loop, back, height), X, lean, 0.577 + 2 * by, 0.252 + 2 * by, 0.025 + by, 6);
  loft(b.steel, [hoop(0, -0.025), hoop(0, -0.007), hoop(0.002, -0.002), hoop(0.007, 0)]);
  loft(b.edge, [hoop(0.007, 0), well(0.007, 0)]);
  loft(b.steel, [well(0.007, 0), well(0.002, -0.002), well(0, -0.007), well(0, -0.025), hoop(0, -0.025)]);
  for (const s of [-1, 1]) {
    const pin = add(add(loop, X, s * 0.31), lean, -0.078);
    rod(b.steel, add(pin, back, -0.1), pin, 0.016, 8);
    bolt(b.frame, pin, back, 0.009);
  }
  const rear = add(add(centre, back, -0.071), lean, -0.14);
  block(b.clamp, rear, [X, lean, back], [0.18, 0.26, 0.012]);
  whole(b.printed, surf('kick', add(rear, back, -0.013), neg(X), lean, 0.33, 0.18));
  for (const x of [-0.152, 0.152]) for (const k of [-0.21, 0.2]) bolt(b.steel, add(add(rear, X, x), lean, k), neg(back), 0.009);
  // The arms.
  for (const s of [-1, 1]) {
    rod(b.steel, [cx + s * 0.31, FLOOR + 0.4, cz - 0.02], [cx + s * 0.31, FLOOR + 0.62, cz - 0.02], 0.02, 6);
    cushion(b.seat, b.piping, [cx + s * 0.31, FLOOR + 0.64, cz + 0.02], X, neg(Z), 0.108, 0.37, 0.043, 0.065);
  }
  // What is pointed at to sit: the back, behind the seated eye, so from the seat the console before
  // it is pointed at, not the seat.
  hitBox(zone, 'bebop-helm-seat', 0.7, 1.3, 0.36, cx, FLOOR + 1.0, cz - 0.34);

  // The pipe frames are bolted inside the seat's footprint on either side of the helm.
  for (const s of [-1, 1]) {
    const x = cx + s * 0.385;
    const behind = cz - 0.295;
    const ahead = cz + 0.285;
    const height = FLOOR + 1.36;
    const bend = (z, sign) => roundOutline([x, height - 0.14, z], [0, 0, sign], Y, 0.14, 32).slice(0, 9);
    const front = bend(ahead - 0.14, 1);
    const rearBend = bend(behind + 0.14, -1);
    const run = [[x, FLOOR, behind], ...rearBend, ...front.reverse(), [x, FLOOR, ahead]];
    filletTube(b.pipe, run, 0.049);
    const brace = [[x, FLOOR + 0.48, ahead], [x, height - 0.075, behind + 0.19]];
    rod(b.pipe, ...brace, 0.049, 12);
    const sleeve = (a, d) => {
      const axis = unit(sub(d, a));
      rod(b.sleeve, a, d, 0.063, 14);
      cone(b.edge, add(a, axis, -0.016), a, 0.05, 0.063, 14);
      cone(b.edge, d, add(d, axis, 0.016), 0.063, 0.05, 14);
    };
    sleeve([x, height, behind + 0.17], [x, height, ahead - 0.17]);
    sleeve([x, FLOOR + 0.54, behind], [x, height - 0.17, behind]);
    sleeve(add(brace[0], sub(brace[1], brace[0]), 0.16), add(brace[0], sub(brace[1], brace[0]), 0.94));
    for (const z of [behind, ahead]) {
      rod(b.clamp, [x, FLOOR, z], [x, FLOOR + 0.044, z], 0.077, 12);
      disc(b.steel, [x, FLOOR + 0.045, z], Y, 0.077, 14);
    }
  }

  // The console: the two mustard slabs, and the ribbed seam between them.
  for (const span of SLABS) moulded(b.mustard, H_OUT, 'x', span, [7]);
  for (const [x, inward] of [[HELMBOX.x[0], 1], [HELMBOX.x[1], -1]]) {
    const rounding = H_OUT.slice(1, 7).map(([z, y]) => [x + inward * 0.024, y + 0.004, z]);
    pipe(b.shell, rounding, 0.019, 8);
    const n = [inward, 0, 0];
    whole(b.printed, surf('kick', [x - inward * 0.002, FLOOR + 0.22, HC.at[1]], [0, 0, -inward], Y, 0.43, 0.19));
    for (const z of [-1.62, -1.27]) bolt(b.clamp, [x, FLOOR + 0.42, z], neg(n), 0.013);
  }
  rod(b.panel, [SEAM, HC.top - 0.055, HELMBOX.z[0] + 0.2], [SEAM, HC.top - 0.115, HELMBOX.z[1] - 0.03], 0.026, 10);
  cube(b.frame, 0.05, H_OUT[1][1] - 0.04 - FLOOR, HELMBOX.z[1] - HELMBOX.z[0] - 0.04, SEAM, (FLOOR + H_OUT[1][1] - 0.04) / 2, HC.at[1]);
  cube(b.frame, 0.05, 0.12, HELMBOX.z[1] - HELMBOX.z[0] - 0.24, SEAM, H_OUT[1][1] + 0.02, HC.at[1] + 0.1);
  for (let k = 0; k < 6; k += 1) {
    const at = [SEAM, HC.top - 0.072 - k * 0.009, HELMBOX.z[0] + 0.18 + k * 0.037];
    rod(b.frame, add(at, Z, -0.009), add(at, Z, 0.009), 0.043, 10);
  }
  // The T of grooves across the starboard slab's top and down its nose, and the slot of red lights at
  // its inboard end.
  const slot = HC.at[1] + 0.17;
  cube(b.clamp, 0.36, 0.012, 0.03, -0.54, topAt(slot) + 0.002, slot);
  cube(b.clamp, 0.03, 0.17, 0.012, -0.55, HC.top - 0.18, HELMBOX.z[1] + 0.003);
  cube(b.clamp, 0.03, 0.012, 0.09, -0.55, HC.top - 0.06, HELMBOX.z[1] - 0.03);
  const recess = topAt(slot);
  cube(b.frame, 0.17, 0.008, 0.05, -0.275, recess + 0.004, slot);
  for (const s of [-1, 1]) {
    cube(b.clamp, 0.18, 0.018, 0.012, -0.275, recess + 0.012, slot + s * 0.024);
    cube(b.clamp, 0.011, 0.018, 0.039, -0.275 + s * 0.086, recess + 0.012, slot);
  }
  const lens = {};
  [-0.33, -0.275, -0.22].forEach((x, i) => {
    const at = [x, recess + 0.01, slot];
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
  bats(b.steel, face);
  for (const [x, y, r] of DIALS.helm) bezel(b.frame, face, x, y, r + 1, 0.008, 0.012);
  const [rx, ry, rr] = HELM_SPOTS.radar;
  bezel(b.frame, face, rx, ry, rr, 0.008, 0.013);
  dial(b.lit, face, rx, ry, rr);
  const repeater = new THREE.Mesh(sweepGeometry(metres(face, rr)), sweepMaterial);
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
  const EASE = 0.018;
  moulded(b.mustard, G_OUT, 'z', GRIDBOX.z, [3, 7], EASE);
  const [nearEnd, farEnd] = [Math.min(...GRIDBOX.z) + EASE, Math.max(...GRIDBOX.z) - EASE];
  const [gx0, gx1] = [GRIDBOX.x[0] + 0.16, GRIDBOX.x[1] - 0.16];
  const [gz0, gz1] = [GRIDBOX.z[0] + 0.1, GR.knob[2] - 0.14];
  const top = GR.top;
  const [tx0, tx1] = [G_OUT[3][0], G_OUT[4][0]];
  const slab = (x0, x1, z0, z1) => quad(b.console, [[x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1]], Y);
  slab(tx0, gx0, nearEnd, farEnd);
  slab(gx1, tx1, nearEnd, farEnd);
  slab(gx0, gx1, nearEnd, gz0);
  slab(gx0, gx1, gz1, farEnd);
  const [mx, mz] = [(gx0 + gx1) / 2, (gz0 + gz1) / 2];
  for (const z of [gz0, gz1]) {
    cube(b.frame, gx1 - gx0 + 0.04, 0.052, 0.026, mx, top - 0.012, z);
    cube(b.gridRim, gx1 - gx0 - 0.027, 0.005, 0.009, mx, top + 0.018, z);
  }
  for (const x of [gx0, gx1]) {
    cube(b.frame, 0.026, 0.052, gz1 - gz0 - 0.026, x, top - 0.012, mz);
    cube(b.gridRim, 0.009, 0.005, gz1 - gz0 - 0.027, x, top + 0.018, mz);
  }
  const face = surf('grid', [mx, top - 0.028, mz], neg(Z), neg(X), gz1 - gz0 - 0.024, gx1 - gx0 - 0.024);
  const into = bin();
  whole(into, face);
  const gridLit = new THREE.MeshBasicMaterial({ map: materials().lit.map, toneMapped: false, fog: false });
  mesh(zone, into, gridLit, 'bebop-grid-display');
  hitBox(zone, 'bebop-radar', 2 * GR.half[0] - 0.14, 0.12, gz1 - gz0, mx, top + 0.06, mz);
  // The dome knob (frame 26): a tall capsule standing on its collar, as wide as a hand.
  const [kx, ky, kz] = GR.knob;
  const KNOB = 0.095;
  const dome = Array.from({ length: 9 }, (_, i) => (i / 8) * (Math.PI / 2)).map((t) => [Math.cos(t) * KNOB, ky + 0.07 - top + Math.sin(t) * KNOB]);
  lathe(b.knob, [kx, top, kz], Y, [[KNOB, 0.008], ...dome.slice(0, -1), [0, dome.at(-1)[1]]], 40);
  lathe(b.panel, [kx, top, kz], Y, [[KNOB + 0.025, 0.008], [KNOB + 0.025, 0.026], [KNOB + 0.022, 0.032], [KNOB + 0.015, 0.035], [KNOB - 0.002, 0.035]], 40);
  // A plate of switches beside the knob, toward the screens.
  cube(b.panel, 0.2, 0.02, 0.16, kx - 0.32, top + 0.01, kz);
  for (let i = 0; i < 4; i += 1) rod(b.steel, [kx - 0.4 + i * 0.055, top + 0.02, kz], [kx - 0.4 + i * 0.055, top + 0.06, kz + 0.02], 0.007, 5);
  // A fat pipe out of its aft end, bent down into the deck.
  const [px, pz, bend] = [GR.at[0] + 0.18, GRIDBOX.z[0] - 0.075, 0.075];
  const elbow = [[px, top - 0.22, GRIDBOX.z[0] + 0.06]];
  for (let i = 0; i <= 4; i += 1) {
    const t = (i / 4) * (Math.PI / 2);
    elbow.push([px, top - 0.22 - bend + Math.cos(t) * bend, pz + bend - Math.sin(t) * bend]);
  }
  elbow.push([px, FLOOR, pz]);
  filletTube(b.pipe, elbow, 0.065);
  rod(b.clamp, [px, top - 0.24, GRIDBOX.z[0] - 0.005], [px, top - 0.24, GRIDBOX.z[0] + 0.02], 0.1, 12);
  rod(b.clamp, [px, FLOOR, pz], [px, FLOOR + 0.05, pz], 0.1, 12);
  // Seams and a kick panel along its port side, toward the room.
  for (const [i, z] of [-3.99, -3.4, -2.81].entries()) {
    const access = surf('access', [GRIDBOX.x[1] + 0.008, FLOOR + 0.49, z], neg(Z), Y, 0.5, 0.42);
    block(b.clamp, add(access.c, access.n, -0.004), [access.right, access.up, access.n], [0.259, 0.219, 0.004], ['-w']);
    whole(b.printed, access, 0.0015);
    for (const dx of [-1, 1]) {
      const at = add(add(access.c, access.right, dx * 0.19), Y, -0.092);
      bolt(b.steel, at, X, 0.009);
    }
    const handle = add(access.c, Y, 0.092);
    block(b.edge, add(handle, X, 0.009), [X, Y, Z], [0.007, 0.009, 0.065], ['-u']);
    disc(b.gridRim, add(add(access.c, Y, -0.13), Z, 0.08 - i * 0.035), X, 0.009, 8);
  }
  whole(b.printed, surf('kick', [GRIDBOX.x[1] + 0.003, FLOOR + 0.16, GR.at[1]], [0, 0, -1], Y, (GRIDBOX.z[1] - GRIDBOX.z[0]) * 0.9, 0.24));
  return { gridLit, gridSpill: [mx, top + 0.19, mz] };
}

// Each CRT sits in a separate cast hood with a tapered back and a recessed face.
function overheadScreens(b, zone) {
  const w = SC.wide - 0.145;
  const h = SC.tall - 0.12;
  const faces = SC.z.map((z) => surf(null, [SC.x, SC.y, z], SCREEN_R, SCREEN_U, w, h, [320, 234]));
  faces.forEach((s, i) => {
    const shape = (z, wide, tall, r) => rounded(add(s.c, s.n, z), s.right, s.up, wide, tall, r, 6);
    const rear = add(s.c, s.n, -0.245);
    const backPlate = shape(-0.245, w - 0.07, h - 0.058, 0.055);
    const rim = shape(0.024, w + 0.145, h + 0.17, 0.092);
    const lip = shape(0.047, w + 0.104, h + 0.124, 0.078);
    const gasket = shape(0.043, w + 0.018, h + 0.018, 0.036);
    loft(b.frame, [backPlate.map(() => rear), backPlate]);
    loft(b.crtCase, [backPlate, shape(-0.236, w - 0.045, h - 0.033, 0.064), shape(-0.082, w + 0.134, h + 0.158, 0.093), shape(-0.06, w + 0.145, h + 0.17, 0.094), rim]);
    loft(b.crtFace, [rim, shape(0.036, w + 0.139, h + 0.164, 0.091), shape(0.044, w + 0.124, h + 0.147, 0.085), lip]);
    loft(b.crtCase, [lip, shape(0.047, w + 0.034, h + 0.034, 0.043), gasket]);
    loft(b.frame, [gasket, shape(0.03, w + 0.006, h + 0.006, 0.034), shape(0.006, w - 0.008, h - 0.012, 0.031)]);
    whole(b.printed, surf('kick', add(rear, s.n, -0.003), neg(s.right), s.up, 0.41, 0.16));
    const bracket = add(add(s.c, s.n, -0.12), s.up, 0.24);
    block(b.steel, bracket, [s.right, s.up, s.n], [0.2, 0.03, 0.027]);
    for (const k of [-1, 1]) {
      const from = add(bracket, s.right, k * 0.16);
      rod(b.steel, from, [from[0] - 0.03, ROOF, from[2]], 0.019, 7);
    }
    if (i !== 1) patch(b.lit, s, [0, 0, 320, 234], 0.002, i === 0 ? 'blueA' : 'blueB');
  });
  const group = part(zone, 'bebop-comm-screen', MONITOR);
  hitBox(group, 'bebop-comm-reach', 0.3, 0.7, SC.z[0] - SC.z[2] + w, 0, 0, 0);
  return display(zone, 'bebop-comm-display', faces[1], [0, 0, 320, 234], 520, 0.003);
}

// A padded red stool with a chrome foot ring on its pedestal.
function stool(b) {
  const [x, z] = LAYOUT.stool.at;
  const at = (y) => [x, FLOOR + y, z];
  lathe(b.steel, at(0), Y, [[0.19, 0], [0.19, 0.007], [0.184, 0.016], [0.145, 0.044], [0.085, 0.066], [0.056, 0.076], [0.036, 0.09]]);
  rod(b.steel, at(0.069), at(0.64), 0.037, 14);
  rod(b.edge, at(0.29), at(0.346), 0.052, 14);
  const foot = roundOutline(at(0.31), X, Z, 0.195, 32);
  filletTube(b.rail, foot, 0.014, 8, true);
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.5;
    rod(b.rail, at(0.317), [x + Math.cos(a) * 0.192, FLOOR + 0.31, z + Math.sin(a) * 0.192], 0.012, 8);
  }
  lathe(b.clamp, at(0), Y, [[0.036, 0.63], [0.18, 0.63], [0.212, 0.648], [0.22, 0.66]], 44);
  // The pad: a bead of piping round its foot, its shoulder rolling over to a slightly dished top.
  lathe(b.stool, at(0), Y, [[0.22, 0.659], [0.234, 0.663], [0.239, 0.671], [0.238, 0.679], [0.232, 0.684]], 44, 1.2);
  lathe(b.stool, at(0), Y, [[0.232, 0.684], [0.238, 0.692], [0.239, 0.704], [0.236, 0.718], [0.227, 0.731], [0.212, 0.74], [0.19, 0.745], [0.12, 0.743], [0, 0.741]], 44);
}

// The black-and-yellow hazard pillar (frame 26), standing out of the starboard wall aft, its stripes
// running round it.
function hazardPillar(b) {
  const [z0, z1] = [-5.5, -5.18];
  const x1 = -SIDE + 0.13;
  const tile = 0.32 * 8;  // one repeat of the stripes' canvas along the pillar, at its width
  // Its section from the wall round to the wall again, the two standing corners eased.
  const ease = 0.024;
  const section = [[-SIDE, z0, neg(Z)]];
  for (const [z, from] of [[z0 + ease, -Math.PI / 2], [z1 - ease, 0]]) {
    for (let k = 0; k <= 4; k += 1) {
      const t = from + (k / 4) * (Math.PI / 2);
      section.push([x1 - ease + Math.cos(t) * ease, z + Math.sin(t) * ease, [Math.cos(t), 0, Math.sin(t)]]);
    }
  }
  section.push([-SIDE, z1, Z]);
  const long = (ROOF - FLOOR) / tile;
  let run = -(x1 + SIDE);
  for (let i = 1; i < section.length; i += 1) {
    const [[xa, za, na], [xb, zb, nb]] = [section[i - 1], section[i]];
    const next = run + Math.hypot(xb - xa, zb - za);
    quad(b.hazard, [[xa, FLOOR, za], [xb, FLOOR, zb], [xb, ROOF, zb], [xa, ROOF, za]], add(na, nb), [[0, run / 0.32], [0, next / 0.32], [long, next / 0.32], [long, run / 0.32]], [na, nb, nb, na]);
    run = next;
  }
}

// The octagonal hatch in the port wall from the landing (frame 38): its grey frame, the tread plate
// over its sill, its round door swung open forward against the wall inside on a big hinge, the door's
// dark dished face, its hub and three spokes.
function hatch(b) {
  const r = HATCH.apothem / Math.cos(Math.PI / 8);
  const face = neg(X);
  const oct = (radius, depth) => roundOutline(add(HATCH.c, face, depth), Z, Y, radius, 8, Math.PI / 8);
  const trim = r - HATCH.band * 0.5;
  const outer = oct(r + 0.097, 0.028);
  // Cast, its edges eased along each side and mitred at the eight corners.
  loft(b.frame, [oct(r + 0.15, 0), oct(r + 0.15, 0.007), oct(r + 0.144, 0.012), outer], 0.7);
  loft(b.hatch, [outer, oct(r + 0.079, 0.062), oct(r + 0.072, 0.075), oct(r + 0.059, 0.082), oct(trim + 0.034, 0.082)], 0.7);
  loft(b.edge, [oct(trim + 0.034, 0.082), oct(trim + 0.016, 0.083), oct(trim + 0.006, 0.079), oct(trim, 0.069), oct(trim, 0.056)], 0.7);
  loft(b.frame, [oct(trim, 0.056), oct(trim, 0.076 - HATCH.deep)], 0.7);
  loft(b.hatch, [oct(trim, -0.084), oct(r + 0.062, -0.084)], 0.7);
  for (const i of [0, 1, 2, 7]) {
    const pin = mid(outer[i], outer[(i + 1) % outer.length]);
    bolt(b.edge, add(pin, face, 0.057), face, 0.014);
  }
  const zc = BD.at[1];
  cube(b.tread, 0.66, 0.015, 0.84, SIDE, FLOOR + 0.0075, zc, ['-v']);
  for (const s of [-1, 1]) cube(b.nosing, 0.03, 0.017, 0.8, SIDE + s * 0.3, FLOOR + 0.0085, zc, ['-v']);
  // The leaf stays swung clear of the catwalk route.
  const hingeZ = HATCH.c[2] + HATCH.apothem + HATCH.band / 2;
  const plane = SIDE - 0.07;
  const c = [plane, HATCH.c[1] + 0.02, hingeZ + 0.03 + HATCH.door];
  const leaf = (radius, depth) => roundOutline(add(c, face, depth), Z, Y, radius, 40);
  const [rim, well] = [HATCH.door, HATCH.door * 0.69];
  lathe(b.frame, c, face, [[rim, -0.037], [rim, 0.006]], 72);
  lathe(b.edge, c, face, [[rim, 0.006], [rim - 0.003, 0.02], [rim - 0.01, 0.031], [rim - 0.022, 0.036]], 72);
  lathe(b.hatch, c, face, [[rim - 0.022, 0.036], [well + 0.018, 0.036], [well + 0.006, 0.032], [well, 0.021], [well, 0]], 72);
  lathe(b.frame, c, face, [[well, 0], [well - 0.012, -0.006], [well - 0.04, -0.007], [0, -0.007]], 72);
  disc(b.hatch, add(c, X, 0.037), X, HATCH.door, 72);
  for (let i = 0; i < 3; i += 1) {
    const t = TAU * i / 3;
    const arm = [0, Math.sin(t), Math.cos(t)];
    block(b.hatch, add(add(c, arm, 0.406), face, 0.025), [arm, cross(face, arm), face], [0.27, 0.065, 0.02]);
  }
  lathe(b.hatch, c, face, [[0.184, -0.01], [0.184, 0.046]], 48);
  lathe(b.edge, c, face, [[0.184, 0.046], [0.181, 0.057], [0.172, 0.064], [0.16, 0.066], [0.13, 0.066], [0.117, 0.061], [0.111, 0.05]], 48);
  lathe(b.frame, c, face, [[0.111, 0.05], [0.104, 0.046], [0, 0.046]], 48);
  block(b.edge, add(c, face, 0.065), [X, Y, Z], [0.02, 0.028, 0.085]);
  for (const end of leaf(0.815, 0.036).filter((_, i) => i % 4 === 0)) bolt(b.clamp, end, face, 0.012);
  rod(b.edge, [plane, HATCH.c[1] - 0.32, hingeZ + 0.017], [plane, HATCH.c[1] + 0.35, hingeZ + 0.017], 0.044, 12);
  for (const y of [HATCH.c[1] - 0.23, HATCH.c[1] + 0.25]) {
    rod(b.clamp, [plane, y - 0.06, hingeZ + 0.017], [plane, y + 0.06, hingeZ + 0.017], 0.065, 12);
    cube(b.hatch, 0.056, 0.1, 0.21, plane, y, hingeZ + 0.12);
  }
  const z = zc + r + 0.145;
  for (const x of [SIDE - 0.018, SIDE + 0.045]) {
    const hand = x < SIDE ? -1 : 1;
    const y = FLOOR + 0.81;
    filletTube(b.rail, [[x, y, z], [x + hand * 0.047, y + 0.024, z], [x + hand * 0.057, y + 0.07, z],
      [x + hand * 0.057, y + 0.42, z], [x + hand * 0.047, y + 0.465, z], [x, y + 0.49, z]], 0.018, 10);
    for (const end of [y, y + 0.49]) cube(b.hatch, 0.025, 0.067, 0.063, x, end, z);
  }
  const plate = surf('notice', [SIDE - 0.015, FLOOR + 2.42, zc + 0.21], Z, Y, 0.57, 0.285);
  const backing = add(plate.c, plate.n, -0.007);
  block(b.frame, backing, [Z, Y, face], [0.291, 0.148, 0.006], ['-w']);
  whole(b.printed, plate);
}

// Bulkhead conduits and flush service lights clear the sightlines to the bay and CRTs.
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
  // A saddle under each beam where the cables cross it, and a cap on each open pipe end.
  for (const z of [-2.0, -3.8, -5.3]) cube(b.clamp, 0.32, 0.1, 0.06, 1.0, ROOF - 0.153, z);
  const cap = (into, c, n, r) => lathe(into, c, n, [[r, 0], [r * 0.95, r * 0.18], [r * 0.7, r * 0.32], [0, r * 0.38]], 20);
  cap(b.pipe, [1.9, UNDER, FLARE + 0.4], Z, 0.05);
  cap(b.pipe, [-1.25, UNDER - 0.02, FLARE + 0.2], Z, 0.04);
  for (const [x, n] of [[-2.3, neg(X)], [1.55, X]]) cap(b.rail, [x, FLOOR + 1.05, AFT + 0.1], n, 0.025);
  const [helmLamp, gridLamp, doorLamp] = LAYOUT.bridgeLamps;
  for (const [at, wide, deep] of [[helmLamp, 1.04, 0.13], [gridLamp, 0.13, 1.17], [doorLamp, 0.15, 0.43]]) {
    const [x, , z] = at;
    cube(b.shade, wide, 0.052, deep, x, ROOF - 0.026, z, ['+v']);
    cube(b.bulb, wide - 0.053, 0.009, deep - 0.052, x, ROOF - 0.055, z, ['+v']);
    for (const side of [-1, 1]) {
      const [dx, dz] = wide > deep ? [side * (wide / 2 - 0.019), 0] : [0, side * (deep / 2 - 0.017)];
      bolt(b.steel, [x + dx, ROOF - 0.052, z + dz], neg(Y), 0.008);
    }
  }
  // A hand-rail along the aft wall on brackets.
  pipe(b.rail, [[-2.3, FLOOR + 1.05, AFT + 0.1], [1.55, FLOOR + 1.05, AFT + 0.1]], 0.025, 8);
  for (const x of [-2.2, -1.0, 0.3, 1.45]) rod(b.rail, [x, FLOOR + 1.05, AFT + 0.1], [x, FLOOR + 1.05, AFT], 0.012, 5);
}

// Flush service panel between the aft wall ribs.
const OVERHEAD = { c: [0.62, FLOOR + 1.62, AFT + 0.064], right: X, up: Y, w: 1.18, h: 0.32 };
function breakerPanel(b) {
  const over = surf('overhead', OVERHEAD.c, OVERHEAD.right, OVERHEAD.up, OVERHEAD.w, OVERHEAD.h);
  block(b.panel, add(over.c, over.n, -0.035), [over.right, over.up, over.n], [OVERHEAD.w / 2 + 0.03, OVERHEAD.h / 2 + 0.03, 0.03]);
  whole(b.printed, over);
  bats(b.steel, over);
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
    hub.position.set(metres(face, x - mx), -((y - my) / face.px[1]) * face.h, -0.005);
    holder.add(hub);
    const into = bin();
    block(into, [metres(face, r * 0.4), 0, 0], [X, Y, Z], [metres(face, r * 0.45), metres(face, 2), 0.002]);
    disc(into, [0, 0, 0.003], Z, metres(face, r * 0.14), 10);
    mesh(hub, into, red, 'bebop-gauge-needle');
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
    wall: look.wall, floor: look.floor, rib: look.rib, frame: look.frame, panel: s.panel, steel: s.steel, pipe: look.pipe,
    clamp: s.clamp, hose: s.hose, rail: s.railGrey, mustard: look.mustard, seat: look.seat, seatUpper: look.seatUpper, piping: look.piping,
    stool: s.stool, hatch: look.hatch, bulb: s.bulb, shade: s.shade, tread: s.tread, nosing: s.nosing, hazard: s.hazard,
    printed: look.printed, lit: look.lit, wheel: look.wheel, shell: look.shell, edge: look.edge, sleeve: look.sleeve,
    console: look.console, gridRim: look.gridRim, knob: look.knob, crtFace: look.crtFace, crtCase: look.crtCase,
  };
  const b = Object.fromEntries(Object.keys(MATS).map((name) => [name, bin()]));
  const sweepMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const own = {};
  shell(b);
  bayFrames(b);
  const low = lowConsole(b, zone);
  helm(b, zone, sweepMaterial, own);
  const { gridLit, gridSpill } = gridConsole(b, zone);
  const comm = overheadScreens(b, zone);
  stool(b);
  hazardPillar(b);
  hatch(b);
  overhead(b);
  const over = breakerPanel(b);
  const working = instruments(zone, { helm: own.helmFace, over, keypadFace: low.keypadFace });
  for (const [name, into] of Object.entries(b)) mesh(zone, into, MATS[name], `bebop-bridge-${name}`);
  panes(zone);
  // The bridge's metal worn (wear.js): grime over the walls and deck, paint chipped on the frames,
  // wheel and rails, the seat's leather only soiled; screens, lamps and the printed faces left as
  // they are. Then the room's shade (shade.js), cast only by the fixed shell, not by what moves.
  const fixed = new Set(Object.keys(MATS).map((name) => `bebop-bridge-${name}`));
  const worn = wearZone(zone, new Map([
    [look.wall, { ...SETS.plating, scale: 1.8, grime: 0.8, chips: 0.02, relief: 0.4, tint: '#FFD0A0', dirt: '#5C2A12', bare: '#8C7460', contrast: 1.6, mirror: 0.45, warm: '#FFD8B0' }],
    [look.floor, { ...SETS.plating, setStrength: [0.5, 0.8, 0.9], scale: 1.6, grime: 0.9, chips: 0.03, relief: 0.4, mirror: 4, low: 0.3, rough: 0.1, metal: 0.5, tint: '#FFDDB8', warm: '#F0D8C0' }],
    [look.mustard, { ...SETS.paint, grime: 0.75, chips: 0.035, bare: '#A39A8C' }],
    [look.rib, { ...SETS.paint, chips: 0.03 }], [look.frame, { ...SETS.paint, chips: 0.03, mirror: 0.4 }], [look.hatch, { ...SETS.paint, setStrength: [0.04, 0.4, 0.6], chips: 0.035 }],
    [look.shell, { ...SETS.paint, grime: 0.8, chips: 0.03 }], [s.clamp, { ...SETS.paint, chips: 0.04 }], [s.shade, { ...SETS.paint }],
    [s.hazard, { ...SETS.paint, grime: 0.85, chips: 0.05 }],
    [look.wheel, { ...SETS.metal, chips: 0.04, mirror: 0.5 }], [look.edge, { ...SETS.metal, grime: 0.5, chips: 0, mirror: 0.6 }],
    [look.pipe, { ...SETS.metal, chips: 0.03, mirror: 0.6 }], [look.gridRim, { ...SETS.metal, grime: 0.4, chips: 0, mirror: 0.6 }],
    [s.steel, { ...SETS.metal, chips: 0.02, mirror: 0.6 }], [s.railGrey, { ...SETS.metal, chips: 0.04, mirror: 0.5 }],
    [look.console, { ...SETS.enamel, chips: 0.02 }], [look.crtCase, { ...SETS.enamel, chips: 0.02 }], [look.crtFace, { ...SETS.enamel, chips: 0.02 }],
    [s.panel, { ...SETS.enamel }], [look.knob, { ...SETS.enamel, grime: 0.4, chips: 0, mirror: 0.6 }],
    [look.printed, { ...SETS.enamel, setStrength: [0.6, 2, 1.2], grime: 0.35, chips: 0, relief: 0.2 }],
    [s.tread, { ...SETS.tread, grime: 0.8, chips: 0.04 }], [s.hose, { ...SETS.rubber, chips: 0, relief: 0.15 }],
    [look.sleeve, { ...SETS.hide, setStrength: [0.5, 4, 2], grime: 0.6, chips: 0, mirror: 0.35 }],
    [look.seat, { ...SETS.hide }], [look.seatUpper, { ...SETS.hide }], [look.piping, { ...SETS.hide }],
    [s.stool, { ...SETS.hide, grime: 0.35 }],
  ]));
  occlude(zone, { skip: zone.children.filter((o) => !fixed.has(o.name)) });
  // The deck mirrors the bridge itself (probe.js): its lamps and lit screens where they stand.
  const deck = worn?.get(look.floor);
  if (deck) reflect(zone, { only: (o) => o.material === deck, mirror: 6, bulbs: 0.07, glow: 40, warm: '#FFC890', dim: 1, sharp: 0.8, streak: 0.1 });
  // The helm, scan grid and hatch each have one point source.
  const [helmLamp, , doorLamp] = LAYOUT.bridgeLamps;
  const lights = [
    [[helmLamp[0] + 0.37, helmLamp[1] - 0.1, helmLamp[2] + 0.88], '#F8D7B3', 3.25, 8],
    [gridSpill, '#78AFFF', 2.25, 1.75],
    [[doorLamp[0] + 0.24, doorLamp[1] - 0.6, doorLamp[2] - 0.38], '#CDDFFF', 2.5, 6],
  ].map(([at, colour, power, reach]) => ({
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
    fills: { bridge: fillLight(zone, 1.18, '#DFDDE5', '#8B7F75') },
    last: null,
    now: 0,
    jumped: 0,
    outbound: true,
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
  const ink = '#BCA9EF';
  pen.fillStyle = '#150F29';
  pen.fillRect(0, 0, w, h);
  text(pen, 'MAIN DRIVE', w * 0.05, h * 0.12, { font: fitFont(pen, 'MAIN DRIVE', w * 0.6, Math.round(h * 0.13), FACE, 700, 1), color: ink, base: 'middle' });
  ['P', 'C1', 'C2', 'S'].forEach((name, i) => {
    const [x, top, tall, wide] = [w * (0.1 + i * 0.22), h * 0.24, h * 0.5, w * 0.12];
    pen.strokeStyle = ink;
    pen.lineWidth = 2;
    pen.strokeRect(x, top, wide, tall);
    pen.fillStyle = 'rgba(175, 140, 243, 0.8)';
    pen.fillRect(x + 3, top + tall * (1 - view.bars[i]), wide - 6, tall * view.bars[i]);
    text(pen, name, x + wide / 2, h * 0.82, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: ink, align: 'center', base: 'middle' });
  });
  const heat = `TEMP ${Math.round(380 + 160 * view.bars[1])} / ${Math.round(380 + 160 * view.bars[2])}`;
  text(pen, heat, w * 0.5, h * 0.93, { font: fitFont(pen, heat, w * 0.9, Math.round(h * 0.08), FACE, 600, 0), color: '#E1D7F5', align: 'center', base: 'middle' });
  scanLines(pen, w, h, 0.3);
}

// The middle overhead screen: pale blue round a dark blue panel that lists the sessions, whoever
// needs the owner first, a bright edge a moment after it is worked.
function drawBoard(pen, w, h, view) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#253558');
  glow.addColorStop(1, '#121B3E');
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
  if (phase === 'lift') own.outbound = (drive.outside ?? 'hangar') === 'hangar';                 // out if she lifted off from the hangar, home if from orbit
  const sky = phase === 'jump' ? shine(drive.jump ?? Math.min(1, own.jumped / (own.outbound ? JUMP.out : JUMP.home)), own.outbound) : { amount: 0, color: LAMPS.gate };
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
