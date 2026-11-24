// The Milano's hull, as the films show it (design.md beside this file, "What the ship is"; frames 01
// to 16 and 28): a short, broad arrowhead, wider than it is long. A pointed beak low at the front, the
// tall clear bubble of the canopy on the top of the prow, and behind it a flat-topped body that ends
// just behind the wings. A deep-chord slab of a main wing is hinged along each shoulder, swept back
// from beside the canopy, with a white ring on its upper face near the tip and three long thin blades
// pivoted together under its trailing edge, which fan out past the tip in flight. Four round engine
// pods hang under and behind the wings, two a side, the rear pair lower, each turning its nozzle down
// to lift; three rounded gun pods sit in a row under each wing; dense grey machinery and rows of round
// ring lights cover the underside.
//
// The paint (kit.js PALETTE, frames 01, 02, 04, 05, 08): muted orange-gold down the middle of the
// top, over the nose and round the canopy; slate blue-grey flanks and wings; a white V bordering the
// canopy's thick slate surround, bold white stripes across the wings, orange along their leading
// edges and tips; grey machinery underneath; riveted panel lines and grime over all of it. The
// marking (03), a navy panel with a yellow double chevron over a red disc and its glyph, is on the
// port side beside the canopy; the frames do not show the starboard side, so it is bare. The canopy is
// the Vol. 1 bubble: clear glass, one heavy blue-grey hoop across its front, the centre bar along its
// crown, a long side pane each side, pistons on the nose cheeks.
//
// Its belly is flat at BELLY under the rooms, with a round hole over the hatch, which ways.js closes
// with its door and its lit tube. Four short stout legs hold it low on its berth.
//
// What moves is handed over on the body (flight.js keeps it frame by frame):
//
//   g.userData.milano = { pose(k, s), burn(level), k, s }
//
// pose turns each wing about its hinge to plan.js pose(k).raise and its blades pose(k).fan of the way
// to their fan, and the four pods' nozzles s of the way to SWIVEL, nozzle down; burn lights the pods'
// glows (blue-white ahead, white astern), the ring lights, the wing rings and the flank lamps.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { HULL, SKIN, BELLY, DECK, ROOF, WAIST, STERN, QUARTERS_END, COCKPIT, CANOPY, HOOP, BAR, WING, BLADES, PODS, PADS, HATCH, SEATS, LAYOUT, SWIVEL, canopyAt, rowAt, wallAt, pose as poseOf } from './plan.js';
import { PALETTE, LAMP, lit, materials, hash, loft, bin, quad, block, cube, rod, pipe, mesh, unit } from './kit.js';

export { create, shine, stage, SECONDS } from './jump.js';

const TAU = Math.PI * 2;
const [, NOSE_Y, NOSE_Z] = HULL.nose;
const CANOPY_AFT = CANOPY[0][0];
const CANOPY_FORE = CANOPY[CANOPY.length - 1][0];
const [HX, HZ] = HATCH.at;

///////////////
// The body's shape
///////////////

// The body, station by station, aft to fore: [z, half-width at the waist, the waist's height, the
// belly's half-width, the belly's height, the shoulder (where the top meets the flank and the wing is
// hinged) out and up, the spine's height, and the flat of the top's half-width]. Under the canopy the
// top is the canopy's surround instead (topHalf). Broadest by the table, narrowing under the cockpit
// to the beak, the belly sweeping up from the chin to the tip.
const BODY = [
  // z          waist             belly             shoulder    spine            flat
  [HULL.stern, 2.45, WAIST,      1.6, BELLY,       2.2, 3.95,  4.75,            0.9],
  [-4.6,       2.92, WAIST,       1.95, BELLY,      2.7, 4.02,  4.88,            1.15],
  [-3.0,       3.22, WAIST,       2.25, BELLY,      3.02, 4.08, HULL.top,        1.4],
  [-1.0,       3.45, WAIST,       2.45, BELLY,      3.26, 4.12, HULL.top,        1.55],
  [1.0,        HULL.shoulder, WAIST, 2.55, BELLY,   3.36, 4.12, HULL.top,        1.65],
  [2.4,        HULL.shoulder, WAIST, 2.55, BELLY,   3.35, 4.12, HULL.top,        1.6],
  [3.3,        3.5, WAIST,        2.5, BELLY,       3.3, 4.15,  HULL.top,        1.5],
  [3.8,        3.45, WAIST,       2.5, BELLY,       3.25, 4.2,  HULL.top,        1.5],
  [4.4,        3.38, WAIST,       2.45, BELLY,      3.2, 4.22,  HULL.top,        1.5],
  [5.4,        3.22, WAIST,       2.35, BELLY,      3.0, 4.28,  HULL.top,        1.4],
  [6.6,        3.0, WAIST,        2.2, BELLY,       2.8, 4.32,  HULL.top,        1.3],
  [7.8,        2.72, WAIST,       2.0, BELLY,       2.5, 4.35,  HULL.top,        1.2],
  [HULL.chin,  2.48, WAIST,       1.85, BELLY,      2.25, 4.36, HULL.top,        1.1],
  [9.2,        2.22, WAIST,       1.8, 2.0,         2.05, 4.38, HULL.top,        1.0],
  [9.6,        2.0, 3.45,         1.58, 2.15,       1.88, 4.4,  HULL.top,        0.9],
  [9.9,        1.82, 3.5,         1.4, 2.3,         1.72, 4.4,  HULL.top,        0.8],
  [10.2,       1.6, 3.6,          1.2, 2.45,        1.52, 4.4,  5.4,             0.6],
  [10.55,      1.3, 3.7,          0.95, 2.7,        1.25, 4.4,  5.45,            0.35],
  [11.0,       0.95, 3.8,         0.65, 3.0,        0.9, 4.35,  5.0,             0.35],
  [11.5,       0.55, 3.85,        0.38, 3.4,        0.52, 4.2,  4.5,             0.2],
  [11.85,      0.25, 3.88,        0.17, 3.7,        0.24, 4.0,  4.1,             0.08],
  [NOSE_Z,     0.04, NOSE_Y,      0.03, NOSE_Y - 0.02, 0.04, NOSE_Y, NOSE_Y + 0.02, 0.02],
];

// The stations the skin is lofted through: the body's, and under the canopy every arch of it and
// halfway between, so the surround follows the glass.
const Z = [HULL.stern, -4.6, -3.0, -1.0, 1.0, 2.4, 3.3, 3.8, 4.1, 4.4, 4.9, 5.4, 6.0, 6.6, 7.2, 7.8, 8.3, HULL.chin, 8.8, 9.2, 9.6, 9.9, 10.2, 10.55, 11.0, 11.5, 11.85, NOSE_Z];
const inCanopy = (z) => z >= CANOPY_AFT - 1e-6 && z <= CANOPY_FORE + 1e-6;
const GLASS_Z = Z.filter(inCanopy);

// A point [x, y] at z pushed out to stand SKIN clear of the main deck's lining, where the rooms are.
function clear(z, [x, y]) {
  if (z < STERN || z > QUARTERS_END || y < DECK || y > ROOF) return [x, y];
  return [Math.max(x, wallAt(z, y) + SKIN), y];
}

// The top at z, port half, from the middle out to the shoulder: five [x, y] points. Under the canopy
// it starts at the glass's sill and rises to the surround's thick lip before falling to the shoulder;
// elsewhere it is the flat spine, rounding over to the shoulder.
function topHalf(z) {
  const [, , , , , xs, ys, yt, wt] = rowAt(BODY, z);
  let points;
  if (inCanopy(z)) {
    const [, cw, cs] = canopyAt(z);
    const rim = [cw + 0.5, cs - 0.18];
    const out = Math.max(xs, rim[0] + 0.04);
    points = [[cw, cs], [cw + 0.2, cs + 0.05], rim, [rim[0] + 0.6 * (out - rim[0]), ys + 0.45 * (rim[1] - ys)], [out, ys]];
  } else {
    points = [[0.35 * wt, yt], [wt, yt - 0.02], [wt + 0.45 * (xs - wt), yt - 0.12], [wt + 0.8 * (xs - wt), ys + 0.35 * (yt - ys)], [xs, ys]];
  }
  return points.map((p) => clear(z, p));
}

// The flank and belly at z, port half, from the shoulder down: the shoulder, the upper flank, the
// waist, the lower flank, the chine and the belly's middle.
function lowerHalf(z) {
  const [, w, yw, wb, yb, xs, ys] = rowAt(BODY, z);
  const points = [[xs, ys], [w * 0.985, (ys + yw) / 2], [w, yw], [w * 0.9, yb + 0.45 * (yw - yb)], [wb, yb], [wb * 0.45, yb]];   // the lower flank tucked under to the belly
  return points.map((p) => clear(z, p));
}

const mirror = ([x, y]) => [-x, y];
const at = (z) => ([x, y]) => [x, y, z];

// Whole rings: the top from the starboard shoulder over to the port one, and the flank and belly
// from the starboard shoulder under to the port one.
const topRing = (z) => [...topHalf(z).slice().reverse().map(mirror), ...topHalf(z)].map(at(z));
const lowerRing = (z) => [...lowerHalf(z).map(mirror), ...lowerHalf(z).slice().reverse()].map(at(z));

// One coordinate of a run of [x, y] points read at a value of the other: at x (`axis` 'x') or at y.
function along(points, value, axis) {
  const key = axis === 'x' ? 0 : 1;
  const other = 1 - key;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i][key], points[i + 1][key]];
    if ((value - a) * (value - b) <= 0 && a !== b) return points[i][other] + ((points[i + 1][other] - points[i][other]) * (value - a)) / (b - a);
  }
  const first = Math.abs(value - points[0][key]) < Math.abs(value - points[points.length - 1][key]);
  return first ? points[0][other] : points[points.length - 1][other];
}

// The top's height over x at z; how far out the flank is at height y at z; the underside's height
// under x at z.
const topY = (x, z) => along(topHalf(z), Math.abs(x), 'x');
const flankX = (z, y) => along(lowerHalf(z).slice(0, 5), y, 'y');
const underY = (x, z) => along(lowerHalf(z).slice(0, 5).reverse(), Math.abs(x), 'x');
const underWide = (z) => lowerHalf(z)[4][0];   // the flat belly's half-width at z

// The canopy's arch at z as `n` points sill to sill, as plan.js's arch() draws it.
function archN([z, w, yb, ya], n, grow = 0) {
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const f = (Math.PI * i) / (n - 1);
    points.push([-(w + grow) * Math.cos(f), yb + (ya - yb + grow) * Math.sin(f), z]);
  }
  return points;
}

// The wing's thickness `out` from its hinge, and its leading and trailing edges' z there.
const SPAN = Math.max(...WING.outline.map(([o]) => o));
const thickAt = (out) => WING.thick[0] + ((WING.thick[1] - WING.thick[0]) * Math.min(out, SPAN)) / SPAN;
const LEADING = WING.outline.slice(0, 5);
const TRAILING = WING.outline.slice(4).reverse();
const leadAt = (out) => along(LEADING, out, 'x');
const trailAt = (out) => along(TRAILING, out, 'x');

///////////////
// Small shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dotOf = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One flat triangle, turned to face `facing`.
function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [0, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const flip = dotOf(n, facing) < 0;
  const normal = flip ? n.map((v) => -v) : n;
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...normal);
    into.uv.push(...uvs[k]);
  }
}

// A flat ring across y at [x, y, z], radii r0 to r1, facing up (1) or down (-1).
function ringFlat(into, [x, y, z], r0, r1, facing, sides = 16) {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const on = (r, t) => [x + r * Math.cos(t), y, z + r * Math.sin(t)];
    if (r0 > 0) quad(into, [on(r0, a), on(r0, b), on(r1, b), on(r1, a)], [0, facing, 0]);
    else tri(into, [[x, y, z], on(r1, a), on(r1, b)], [0, facing, 0]);
  }
}

// A shape turned about the line from `c` along `axis`: `profile` is [radius, distance along] from
// its front to its back; every face looks out of it. Gathered into `into`.
function turned(into, c, axis, profile, sides = 10) {
  const w = unit(axis);
  const u = unit(Math.abs(w[1]) > 0.9 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0]));
  const v = cross(w, u);
  const point = (r, d, t) => [0, 1, 2].map((i) => c[i] + w[i] * d + r * (Math.cos(t) * u[i] + Math.sin(t) * v[i]));
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [[r0, d0], [r1, d1]] = [profile[i], profile[i + 1]];
    for (let k = 0; k < sides; k += 1) {
      const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      const m = (a + b) / 2;
      const radial = [0, 1, 2].map((j) => Math.cos(m) * u[j] + Math.sin(m) * v[j]);
      const facing = add(radial.map((x) => x * (d1 - d0)), w, r0 - r1);
      if (Math.hypot(...facing) < 1e-9) continue;
      if (r0 < 1e-6) tri(into, [point(0, d0, 0), point(r1, d1, b), point(r1, d1, a)], facing);
      else if (r1 < 1e-6) tri(into, [point(r0, d0, a), point(r0, d0, b), point(0, d1, 0)], facing);
      else quad(into, [point(r0, d0, a), point(r0, d0, b), point(r1, d1, b), point(r1, d1, a)], facing);
    }
  }
}

// A smooth shape turned about z, in a mesh of its own at `c` in `parent`: `profile` is [radius, z]
// with z rising, so each face looks out.
function lathe(parent, c, profile, material, segments = 16) {
  const made = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);
  made.rotation.x = Math.PI / 2;                    // the profile's y runs along +z
  made.position.set(...c);
  made.castShadow = true;
  parent.add(made);
  return made;
}

// A flat strip from a to b, `wide` across `side` and `thick` through it. Gathered into `into`.
function strip(into, a, b, side, wide, thick) {
  const run = unit(sub(b, a));
  const across = unit(side);
  const up = unit(cross(run, across));
  block(into, add(a, sub(b, a), 0.5), [across, up, run], [wide / 2, thick / 2, Math.hypot(...sub(b, a)) / 2]);
}

///////////////
// The paint
///////////////

// The top is painted on one canvas laid over it from above, metres to pixels.
const TOP = { x0: -3.8, x1: 3.8, z0: HULL.stern - 0.2, z1: NOSE_Z + 0.2, ppm: 128 };
const TOP_W = Math.round((TOP.x1 - TOP.x0) * TOP.ppm);
const TOP_H = Math.round((TOP.z1 - TOP.z0) * TOP.ppm);
const topPx = (x, z) => [(x - TOP.x0) * TOP.ppm, (TOP.z1 - z) * TOP.ppm];

// The wing's upper face likewise, [out, z] in the wing's own frame.
const WT = { o0: -0.1, o1: 7.6, z0: -6.2, z1: 3.6, ppm: 128 };
const WT_W = Math.round((WT.o1 - WT.o0) * WT.ppm);
const WT_H = Math.round((WT.z1 - WT.z0) * WT.ppm);
const wingPx = (o, z) => [(o - WT.o0) * WT.ppm, (WT.z1 - z) * WT.ppm];

// Where the gold runs, half its width at z: down the middle, widest round the canopy, over the nose.
const GOLD = [[TOP.z0, 1.2], [-3.5, 1.35], [0.5, 1.45], [2.6, 1.8], [4.0, 2.35], [6.0, 2.7], [8.0, 2.55], [9.5, 2.05], [10.6, 1.45], [11.4, 0.8], [TOP.z1, 0.15]];
const goldAt = (z) => rowAt(GOLD, z)[1];

// The white V bordering the canopy's surround, port half: from the beak round the surround and aft
// to the wing's root.
const V_LINE = [...Array.from({ length: 61 }, (_, i) => 10.4 - i * 0.1).map((z) => [canopyAt(z)[1] + 0.78, z]), [3.2, 3.0]];

// The three slanted slot vents each side behind the canopy (02, 09): their middles, port.
const VENTS = [[1.5, 2.95], [1.62, 2.45], [1.74, 1.95]];
const VENT = { long: 0.5, wide: 0.11, slant: 0.6 };
function ventCorners([x, z], side, lift = 0) {
  const d = [Math.sin(VENT.slant) * side, Math.cos(VENT.slant)];
  const n = [d[1] * side, -d[0] * side];
  const flat = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [side * x + (d[0] * a * VENT.long) / 2 + (n[0] * b * VENT.wide) / 2, z + (d[1] * a * VENT.long) / 2 + (n[1] * b * VENT.wide) / 2]);
  return flat.map(([px, pz]) => [px, topY(px, pz) + lift, pz]);
}

const rgba = (hex, a) => {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
};

function polyline(pen, points) {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
}

// Soft round stains of grime, `count` of them about the canvas, seeded so they lie the same every
// time; with `wrap`, drawn again across the edges so a repeating canvas has no seam.
function grime(pen, w, h, count, seed, size, alpha, wrap = false) {
  for (let i = 0; i < count; i += 1) {
    const [x, y] = [hash(i, seed) * w, hash(i, seed + 1) * h];
    const r = size * (0.3 + hash(i, seed + 2));
    const shift = wrap ? [-1, 0, 1] : [0];
    for (const dx of shift) {
      for (const dy of shift) {
        const [cx, cy] = [x + dx * w, y + dy * h];
        const g = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(PALETTE.grime, alpha * (0.4 + hash(i, seed + 3))));
        g.addColorStop(1, rgba(PALETTE.grime, 0));
        pen.fillStyle = g;
        pen.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
    }
  }
}

// A line of rivets from a to b (pixels), one every `step`, each light with a dark shadow under it.
function rivets(pen, [ax, ay], [bx, by], step, r = 1.7) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
  for (let i = 0; i <= n; i += 1) {
    const [x, y] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
    pen.fillStyle = 'rgba(20,20,22,0.45)';
    pen.beginPath();
    pen.arc(x + 0.8, y + 0.9, r, 0, TAU);
    pen.fill();
    pen.fillStyle = 'rgba(236,230,214,0.75)';
    pen.beginPath();
    pen.arc(x, y, r * 0.8, 0, TAU);
    pen.fill();
  }
}

// A seamless 4 m square of panel lines, rivets, scratches and grime, white where it leaves the paint
// as it is: it multiplies whatever colour it is laid on (the flanks, the belly, the pods).
function detailTexture() {
  const S = 512;
  const texture = canvasTex(S, S, (pen) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, S, S);
    grime(pen, S, S, 20, 11, 34, 0.12, true);
    pen.strokeStyle = 'rgba(38,42,48,0.6)';
    pen.lineWidth = 2;
    const row = S / 4;
    for (let r = 0; r < 4; r += 1) {
      const y = r * row + 3;
      polyline(pen, [[0, y], [S, y]]);
      pen.stroke();
      rivets(pen, [0, y + 6], [S, y + 6], 16);
      for (let k = 0; k < 3; k += 1) {
        const x = ((r % 2 ? 85 : 0) + k * 171) % S;
        polyline(pen, [[x, y], [x, y + row]]);
        pen.stroke();
        rivets(pen, [x + 6, y + 10], [x + 6, y + row - 4], 16);
      }
    }
    pen.strokeStyle = 'rgba(255,255,255,0.18)';
    pen.lineWidth = 1;
    for (let i = 0; i < 26; i += 1) {
      const [x, y, a, l] = [hash(i, 40) * S, hash(i, 41) * S, hash(i, 42) * Math.PI, 10 + hash(i, 43) * 40];
      polyline(pen, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]);
      pen.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.25, 0.25);
  return texture;
}

// The top's paint, from above: slate, the gold down the middle, panel lines and rivets, the canopy's
// slate surround with its stencils, the white V, the slot vents and the soot behind them, grime.
function paintTop(pen, w, h) {
  pen.fillStyle = PALETTE.slate;
  pen.fillRect(0, 0, w, h);
  const zs = [];
  for (let z = TOP.z0; z <= TOP.z1 + 1e-6; z += 0.1) zs.push(z);
  pen.fillStyle = PALETTE.gold;
  polyline(pen, [...zs.map((z) => topPx(goldAt(z), z)), ...zs.slice().reverse().map((z) => topPx(-goldAt(z), z))]);
  pen.fill();
  // A deeper orange where the gold meets the slate.
  pen.lineWidth = 0.09 * TOP.ppm;
  pen.strokeStyle = rgba(PALETTE.edge, 0.55);
  for (const side of [-1, 1]) {
    polyline(pen, zs.map((z) => topPx(side * (goldAt(z) - 0.05), z)));
    pen.stroke();
  }
  // Panel lines down the length and across, staggered and riveted.
  pen.strokeStyle = 'rgba(52,40,26,0.55)';
  pen.lineWidth = 2;
  const lanes = [0, 0.6, 1.25, 2.3, 2.9, 3.45];
  for (const side of [-1, 1]) {
    for (const x of lanes.slice(1)) {
      const end = x < 1.3 ? 3.6 : 3.2;
      polyline(pen, [topPx(side * x, TOP.z0), topPx(side * x, end)]);
      pen.stroke();
      rivets(pen, topPx(side * x + 0.05, TOP.z0), topPx(side * x + 0.05, end), 0.2 * TOP.ppm);
    }
    for (let i = 0; i < lanes.length - 1; i += 1) {
      for (let z = TOP.z0 + 0.6 + (i % 2) * 0.55; z < 3.2; z += 1.1) {
        polyline(pen, [topPx(side * lanes[i], z), topPx(side * lanes[i + 1], z)]);
        pen.stroke();
        rivets(pen, topPx(side * lanes[i], z - 0.05), topPx(side * lanes[i + 1], z - 0.05), 0.18 * TOP.ppm);
      }
    }
    // Round the canopy, lines following the surround, and seams across them out to the slate.
    for (const off of [0.68, 1.15]) {
      polyline(pen, GLASS_Z.filter((z) => z >= 4.0).map((z) => topPx(side * (canopyAt(z)[1] + off), z)));
      pen.stroke();
    }
    for (const z of [5.0, 6.3, 7.6, 8.9, 10.0]) {
      const cw = canopyAt(z)[1];
      const reach = Math.max(cw + 0.6, goldAt(z) + 0.4);
      polyline(pen, [topPx(side * (cw + 0.5), z), topPx(side * reach, z - 0.25)]);
      pen.stroke();
      rivets(pen, topPx(side * (cw + 0.55), z - 0.06), topPx(side * reach, z - 0.31), 0.18 * TOP.ppm);
    }
  }
  for (const z of [10.9, 11.4]) {
    polyline(pen, [topPx(-0.9, z), topPx(0.9, z)]);
    pen.stroke();
  }
  // The canopy's surround, thick slate round the glass.
  const glassZ = [];
  for (let z = CANOPY_AFT; z <= CANOPY_FORE + 1e-6; z += 0.05) glassZ.push(z);
  pen.fillStyle = PALETTE.frame;
  polyline(pen, [topPx(0, CANOPY_AFT - 0.35), ...glassZ.map((z) => topPx(canopyAt(z)[1] + 0.52, z)), topPx(0, CANOPY_FORE + 0.32), ...glassZ.slice().reverse().map((z) => topPx(-canopyAt(z)[1] - 0.52, z))]);
  pen.fill();
  pen.strokeStyle = 'rgba(20,24,30,0.7)';
  pen.lineWidth = 3;
  for (const side of [-1, 1]) {
    polyline(pen, glassZ.map((z) => topPx(side * (canopyAt(z)[1] + 0.3), z)));
    pen.stroke();
  }
  // The white V.
  pen.strokeStyle = PALETTE.white;
  pen.lineJoin = 'round';
  pen.lineWidth = 0.09 * TOP.ppm;
  for (const side of [-1, 1]) {
    polyline(pen, V_LINE.map(([x, z]) => topPx(side * x, z)));
    pen.stroke();
  }
  // Stencils on the surround: short bars, arrows and dashes, white.
  pen.fillStyle = PALETTE.white;
  const s = TOP.ppm;
  for (const side of [-1, 1]) {
    for (const [z, kind] of [[4.9, 0], [6.2, 1], [7.5, 2], [8.7, 0], [9.9, 1]]) {
      const [x, y] = topPx(side * (canopyAt(z)[1] + 0.34), z);
      if (kind === 0) pen.fillRect(x - 0.03 * s, y - 0.16 * s, 0.06 * s, 0.32 * s);
      if (kind === 1) {
        polyline(pen, [[x - 0.07 * s, y + 0.1 * s], [x + 0.07 * s, y + 0.1 * s], [x, y - 0.12 * s]]);
        pen.fill();
      }
      if (kind === 2) for (let i = 0; i < 4; i += 1) pen.fillRect(x - 0.03 * s, y - 0.2 * s + i * 0.11 * s, 0.06 * s, 0.06 * s);
    }
  }
  // The slot vents, dark, with soot streaming aft of them.
  for (const side of [-1, 1]) {
    for (const v of VENTS) {
      pen.fillStyle = '#16181B';
      polyline(pen, ventCorners(v, side).map(([x, , z]) => topPx(x, z)));
      pen.fill();
      const [x, y] = topPx(side * v[0], v[1] - 0.45);
      const g = pen.createRadialGradient(x, y, 0, x, y, 0.5 * s);
      g.addColorStop(0, rgba('#1E1A16', 0.35));
      g.addColorStop(1, rgba('#1E1A16', 0));
      pen.fillStyle = g;
      pen.fillRect(x - 0.5 * s, y - 0.5 * s, s, s);
    }
  }
  grime(pen, w, h, 70, 70, 0.3 * s, 0.11);
  pen.strokeStyle = 'rgba(255,248,230,0.16)';
  pen.lineWidth = 1.2;
  for (let i = 0; i < 60; i += 1) {
    const [x, y, a, l] = [hash(i, 90) * w, hash(i, 91) * h, hash(i, 92) * Math.PI, 8 + hash(i, 93) * 50];
    polyline(pen, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]);
    pen.stroke();
  }
}

// The wing's upper face: slate, bold white stripes across it, orange along the leading edge and over
// the tip, the white ring near the tip, panel lines, rivets and grime.
function paintWing(pen, w, h) {
  pen.fillStyle = PALETTE.slate;
  pen.fillRect(0, 0, w, h);
  const stripe = (a, b, wide) => {
    pen.strokeStyle = PALETTE.white;
    pen.lineCap = 'butt';
    pen.lineWidth = wide * WT.ppm;
    polyline(pen, [wingPx(a, leadAt(a) + 0.4), wingPx(b, trailAt(b) - 0.4)]);
    pen.stroke();
  };
  stripe(0.7, 2.9, 0.62);
  stripe(3.3, 4.2, 0.2);
  stripe(5.2, 4.2, 0.2);
  // Orange along the leading edge and over the tip.
  pen.fillStyle = PALETTE.edge;
  polyline(pen, [...LEADING.map(([o, z]) => wingPx(o, z + 0.6)), ...LEADING.slice().reverse().map(([o, z]) => wingPx(o - 0.05, z - 0.27))]);
  pen.fill();
  const tip = WING.outline.slice(3, 6);
  polyline(pen, [wingPx(tip[0][0] - 0.9, tip[0][1] + 0.4), wingPx(tip[0][0] + 0.4, tip[0][1] + 0.4), wingPx(tip[1][0] + 0.4, tip[1][1] - 0.2), wingPx(tip[2][0], tip[2][1] - 0.4), wingPx(tip[2][0] - 0.25, tip[2][1] + 0.35), wingPx(tip[1][0] - 0.45, tip[1][1] + 0.3)]);
  pen.fill();
  // Panel lines parallel to the leading edge and across the chord, riveted.
  pen.strokeStyle = 'rgba(24,30,38,0.6)';
  pen.lineWidth = 2;
  for (const back of [0.45, 1.5, 2.6]) {
    const run = LEADING.map(([o, z]) => wingPx(o - back * 0.45, z - back));
    polyline(pen, run);
    pen.stroke();
    for (let i = 0; i < run.length - 1; i += 1) rivets(pen, run[i], run[i + 1], 0.2 * WT.ppm);
  }
  for (const o of [1.0, 2.0, 3.0, 4.2, 5.4, 6.4]) {
    polyline(pen, [wingPx(o, leadAt(o)), wingPx(o + 0.5, trailAt(o + 0.5))]);
    pen.stroke();
    rivets(pen, wingPx(o + 0.06, leadAt(o) - 0.3), wingPx(o + 0.56, trailAt(o + 0.5) + 0.1), 0.2 * WT.ppm);
  }
  // The white ring.
  const [cx, cy] = wingPx(...WING.ring.at);
  pen.strokeStyle = PALETTE.white;
  pen.lineWidth = WING.ring.band * WT.ppm;
  pen.beginPath();
  pen.arc(cx, cy, (WING.ring.r - WING.ring.band / 2) * WT.ppm, 0, TAU);
  pen.stroke();
  grime(pen, w, h, 40, 120, 0.25 * WT.ppm, 0.12);
}

// The white ring alone, with a faint halo, for the wing's glow.
function paintRing(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const [cx, cy] = wingPx(...WING.ring.at);
  const r = (WING.ring.r - WING.ring.band / 2) * WT.ppm;
  const g = pen.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.6);
  g.addColorStop(0, 'rgba(90,110,130,0)');
  g.addColorStop(0.5, 'rgba(90,110,130,0.5)');
  g.addColorStop(1, 'rgba(90,110,130,0)');
  pen.fillStyle = g;
  pen.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4);
  pen.strokeStyle = '#FFFFFF';
  pen.lineWidth = WING.ring.band * WT.ppm;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.stroke();
}

// A blade along its length: slate, an orange leading edge, a white band past its middle, orange at
// the tip, seams across.
function paintBlade(pen, w, h) {
  pen.fillStyle = PALETTE.slate;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PALETTE.white;
  pen.fillRect(w * 0.52, 0, w * 0.06, h);
  pen.fillStyle = PALETTE.edge;
  pen.fillRect(w * 0.86, 0, w * 0.14, h);
  pen.fillRect(0, 0, w, h * 0.12);
  pen.strokeStyle = 'rgba(20,24,30,0.6)';
  pen.lineWidth = 2;
  for (const f of [0.18, 0.36, 0.7]) {
    polyline(pen, [[w * f, 0], [w * f, h]]);
    pen.stroke();
  }
  grime(pen, w, h, 16, 150, h * 0.8, 0.25);
}

// The fan deep in a pod's intake.
function paintFan(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  pen.fillStyle = '#1C2026';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A626C';
  pen.lineWidth = w * 0.035;
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    polyline(pen, [[cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22], [cx + Math.cos(a + 0.35) * r * 0.95, cy + Math.sin(a + 0.35) * r * 0.95]]);
    pen.stroke();
  }
  pen.fillStyle = '#7D858E';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.22, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#3A4048';
  pen.lineWidth = w * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.93, 0, TAU);
  pen.stroke();
}

// The marking (frame 03) as seen from the port side, the nose to the left: a navy panel, a yellow
// double chevron pointing down over a red disc carrying a yellow angular glyph, a black port in it.
function paintMarking(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const r = h * 0.08;
  pen.fillStyle = PALETTE.navy;
  pen.beginPath();
  pen.moveTo(r, 4);
  pen.lineTo(w - r, 4);
  pen.quadraticCurveTo(w - 4, 4, w - 4, r);
  pen.lineTo(w - 4, h - r);
  pen.quadraticCurveTo(w - 4, h - 4, w - r, h - 4);
  pen.lineTo(r, h - 4);
  pen.quadraticCurveTo(4, h - 4, 4, h - r);
  pen.lineTo(4, r);
  pen.quadraticCurveTo(4, 4, r, 4);
  pen.fill();
  pen.strokeStyle = 'rgba(10,14,24,0.8)';
  pen.lineWidth = 3;
  pen.stroke();
  const [dx, dy, dr] = [w * 0.6, h * 0.66, h * 0.27];
  pen.fillStyle = PALETTE.red;
  pen.beginPath();
  pen.arc(dx, dy, dr, 0, TAU);
  pen.fill();
  pen.strokeStyle = PALETTE.yellow;
  pen.lineCap = 'butt';
  pen.lineJoin = 'miter';
  pen.lineWidth = h * 0.065;
  for (const k of [0, 1]) {
    const [cx, cy] = [w * 0.44, h * 0.3 + k * h * 0.14];
    polyline(pen, [[cx - w * 0.11, cy - h * 0.13], [cx, cy], [cx + w * 0.11, cy - h * 0.13]]);
    pen.stroke();
  }
  pen.lineWidth = h * 0.06;
  polyline(pen, [[dx - dr * 0.62, dy + dr * 0.72], [dx - dr * 0.05, dy - dr * 0.62], [dx + dr * 0.55, dy + dr * 0.72]]);
  pen.stroke();
  polyline(pen, [[dx - dr * 0.32, dy + dr * 0.22], [dx + dr * 0.3, dy + dr * 0.22]]);
  pen.stroke();
  pen.fillStyle = '#0C0D10';
  pen.fillRect(dx - dr * 0.75, dy - dr * 0.2, dr * 0.42, dr * 0.2);
  pen.fillStyle = 'rgba(200,200,190,0.5)';
  for (let i = 0; i < 9; i += 1) {
    for (const y of [14, h - 14]) {
      pen.beginPath();
      pen.arc(14 + (i * (w - 28)) / 8, y, 2.2, 0, TAU);
      pen.fill();
    }
  }
  grime(pen, w, h, 14, 170, h * 0.25, 0.2);
}

// The stern's window of triangles from outside (frames 32, 33): dark glass in heavy frames.
function paintWindow(pen, w, h) {
  pen.fillStyle = PALETTE.frame;
  pen.fillRect(0, 0, w, h);
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2C3640');
  g.addColorStop(1, '#151A20');
  pen.fillStyle = g;
  pen.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
  pen.fillStyle = 'rgba(255,200,120,0.12)';
  for (let i = 0; i < 6; i += 1) {
    const x = w * (0.08 + i * 0.15);
    polyline(pen, [[x, h * 0.94], [x + w * 0.075, h * 0.06], [x + w * 0.15, h * 0.94]]);
    pen.fill();
  }
  pen.strokeStyle = PALETTE.frame;
  pen.lineWidth = w * 0.022;
  const cols = 7;
  const cell = (w * 0.92) / cols;
  for (let i = 0; i <= cols; i += 1) {
    const x = w * 0.04 + i * cell;
    polyline(pen, [[x, h * 0.06], [x + cell / 2, h * 0.5], [x, h * 0.94]]);
    pen.stroke();
    if (i < cols) {
      polyline(pen, [[x + cell / 2, h * 0.5], [x + cell, h * 0.06]]);
      pen.stroke();
      polyline(pen, [[x + cell / 2, h * 0.5], [x + cell, h * 0.94]]);
      pen.stroke();
    }
  }
  polyline(pen, [[w * 0.04, h * 0.5], [w * 0.96, h * 0.5]]);
  pen.stroke();
}

// The hull's own paints, each made once: the skins smooth and laid with the panel detail.
function paints() {
  const detail = detailTexture();
  const skin = (colour, rough, metal) => {
    const made = std(colour, { rough, metal, flat: false, emissive: colour, ei: 0.16 });   // a lift, so a flank turned from the lamps still reads slate
    made.map = detail;
    return made;
  };
  const top = std('#FFFFFF', { rough: 0.72, metal: 0.05, flat: false, emissive: '#FFFFFF', ei: 0.14 });
  top.map = canvasTex(TOP_W, TOP_H, paintTop);
  top.emissiveMap = top.map;                        // lifted by its own paint, so the gold stays gold in shade
  const wing = std('#FFFFFF', { rough: 0.55, metal: 0.2, emissive: '#CFE2FF', ei: 0.25 });
  wing.map = canvasTex(WT_W, WT_H, paintWing);
  wing.emissiveMap = canvasTex(WT_W, WT_H, paintRing);
  const blade = std('#FFFFFF', { rough: 0.55, metal: 0.2, emissive: '#8E98A2', ei: 0.14 });   // lifted, so a blade seen from below is grey, not a black cut-out (10)
  blade.map = canvasTex(512, 64, paintBlade);
  const fan = std('#FFFFFF', { rough: 0.6, metal: 0.3 });
  fan.map = canvasTex(128, 128, paintFan);
  const marking = std('#FFFFFF', { rough: 0.6 });
  marking.map = canvasTex(520, 320, paintMarking);
  marking.alphaTest = 0.5;
  marking.polygonOffset = true;
  marking.polygonOffsetFactor = -2;
  const pane = std('#FFFFFF', { rough: 0.15, metal: 0.4 });
  pane.map = canvasTex(512, 352, paintWindow);
  const glass = std(PALETTE.glass, { rough: 0.05, metal: 0.1, opacity: 0.1, flat: false });   // clear: the seats and the console show through it (02, 09)
  glass.depthWrite = false;
  return {
    ...materials(),
    // The underside's plant and seams lifted, so they shade from below rather than going black (10).
    dark: std(PALETTE.dark, { rough: 0.6, metal: 0.3, flat: false, emissive: '#56606C', ei: 0.3 }),
    machinery: std(PALETTE.machinery, { rough: 0.55, metal: 0.45, flat: false, emissive: '#7A8692', ei: 0.24 }),
    top,
    wing,
    blade,
    fan,
    marking,
    pane,
    glass,
    skin: skin(PALETTE.slate, 0.6, 0.2),
    under: Object.assign(skin(PALETTE.machinery, 0.55, 0.45), { emissiveIntensity: 0.3 }),
    pod: skin(PALETTE.slate, 0.5, 0.3),
    nozzle: skin(PALETTE.machinery, 0.5, 0.5),
    intake: lit(DIM.intake),
    exhaust: lit(DIM.exhaust),
    rings: lit(DIM.rings),
    lamps: lit(DIM.lamps),
  };
}

// The lamps that burn() lights, dark on the berth and lit off it.
const DIM = { intake: '#4C5A68', exhaust: '#2A2F36', rings: '#74818E', lamps: '#3E3A33' };
const HOT = { intake: LAMP.engine, exhaust: '#FFFFFF', rings: LAMP.white, lamps: LAMP.warm };

///////////////
// The hull
///////////////

export function build(g) {
  const M = paints();
  const fixed = { slate: bin(), frame: bin(), machinery: bin(), dark: bin(), chrome: bin(), plate: bin(), leather: bin() };

  // The body: the top, laid with its paint from above; the flanks, and the belly forward of the chin;
  // and the flat belly under the rooms, open over the hatch.
  const top = loft(g, Z.map(topRing), [M.top], [], {
    skip: (k, r) => k === 9 || (k === 4 && inCanopy(Z[r]) && inCanopy(Z[r + 1])),
    caps: [0, 0],
  });
  const position = top.geometry.attributes.position;
  // u is the distance along the surface out from the middle (from the glass's sill under the canopy),
  // so the surround's steep faces carry the paint unstretched and the gold stops short of the shoulder.
  const uv = [];
  const perRing = position.count / Z.length;
  for (let r = 0; r < Z.length; r += 1) {
    const half = topHalf(Z[r]);
    const reach = [half[0][0]];
    for (let i = 1; i < half.length; i += 1) reach.push(reach[i - 1] + Math.hypot(half[i][0] - half[i - 1][0], half[i][1] - half[i - 1][1]));
    for (let j = 0; j < perRing; j += 1) {
      const u = j < half.length ? -reach[half.length - 1 - j] : reach[j - half.length];
      uv.push((u - TOP.x0) / (TOP.x1 - TOP.x0), (position.getZ(r * perRing + j) - TOP.z0) / (TOP.z1 - TOP.z0));
    }
  }
  top.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  top.name = 'milano-hull-top';
  loft(g, Z.map(lowerRing), [M.skin, M.under], [0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0], {
    skip: (k, r) => k === 11 || ([4, 5, 6].includes(k) && Z[r + 1] <= HULL.chin + 1e-6),
    caps: [0, 0],
  }).name = 'milano-hull-flanks';
  const under = Z.filter((z) => z <= HULL.chin + 1e-6);
  const outline = new THREE.Shape([...under.map((z) => new THREE.Vector2(lowerHalf(z)[4][0], z)), ...under.slice().reverse().map((z) => new THREE.Vector2(-lowerHalf(z)[4][0], z))]);
  outline.holes.push(new THREE.Path().absarc(HX, HZ, HATCH.r + 0.005, 0, TAU, true));
  const belly = new THREE.Mesh(new THREE.ShapeGeometry(outline, 24), M.under);
  belly.rotation.x = Math.PI / 2;                   // the shape's y runs along z, its face down
  belly.position.y = BELLY;
  belly.receiveShadow = true;
  belly.name = 'milano-belly';
  g.add(belly);

  // The stern: its face closed by the lofts' caps, the window of triangles in it, framed.
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), M.pane);
  pane.position.set(0, 3.5, HULL.stern - 0.012);
  pane.rotation.y = Math.PI;
  g.add(pane);
  for (const y of [2.55, 4.45]) cube(fixed.frame, [0, y, HULL.stern - 0.04], [2.9, 0.12, 0.08]);
  for (const side of [-1, 1]) cube(fixed.frame, [side * 1.38, 3.5, HULL.stern - 0.04], [0.12, 2.0, 0.08]);

  // Under the clear canopy, from outside: the cockpit's floor and low walls, so it reads as a room.
  for (let r = 0; r < GLASS_Z.length - 1; r += 1) {
    const [za, zb] = [GLASS_Z[r], GLASS_Z[r + 1]];
    const [, wa, sa] = canopyAt(za);
    const [, wb, sb] = canopyAt(zb);
    const y = COCKPIT - 0.05;
    quad(fixed.plate, [[-wa + 0.12, y, za], [wa - 0.12, y, za], [wb - 0.12, y, zb], [-wb + 0.12, y, zb]], [0, 1, 0]);
    for (const side of [-1, 1]) {
      quad(fixed.dark, [[side * (wa - 0.12), y, za], [side * (wb - 0.12), y, zb], [side * (wb - 0.12), sb - 0.15, zb], [side * (wa - 0.12), sa - 0.15, za]], [-side, 0, 0]);
    }
  }

  // The seats and the pedestal as they show through the glass: each a cushion, a back and a
  // headrest, the pedestal a block, every one inside the cockpit's own (cockpit.js), so they are
  // hidden by it from inside and read through the clear canopy from outside (02, 09, 28).
  for (const [x, y, z] of [SEATS.pilot, SEATS.copilot, SEATS.centre, ...SEATS.rear]) {
    cube(fixed.plate, [x, y + 0.42, z], [0.42, 0.08, 0.42]);
    cube(fixed.leather, [x, y + 0.86, z - 0.345], [0.4, 0.66, 0.06]);
    cube(fixed.leather, [x, y + 1.335, z - 0.35], [0.28, 0.16, 0.06]);
    cube(fixed.frame, [x, y + 0.2, z - 0.08], [0.12, 0.3, 0.14]);
  }
  {
    const [z0, z1] = LAYOUT.console.z;
    cube(fixed.machinery, [0, (COCKPIT + LAYOUT.console.top) / 2 - 0.05, (z0 + z1) / 2], [2 * LAYOUT.console.half - 0.08, LAYOUT.console.top - COCKPIT - 0.1, z1 - z0 - 0.1]);
  }

  // The canopy: one clear bubble, the heavy blue-grey hoop across its front outside, the centre bar
  // along its crown, a rail along each sill and a long side pane each side (02, 20, 21, 28).
  loft(g, GLASS_Z.map((z) => archN(canopyAt(z), 15)), [M.glass], [], { open: true, caps: [0, 0], shadow: false }).name = 'milano-canopy';
  const hoopRow = [HOOP.z, ...canopyAt(HOOP.z).slice(1)];
  const [hoopIn, hoopOut] = [archN(hoopRow, 15, 0.01), archN(hoopRow, 15, HOOP.deep + 0.12)];
  const front = (p) => add(p, [0, 0, HOOP.half]);
  const back = (p) => add(p, [0, 0, -HOOP.half]);
  for (let i = 0; i < hoopIn.length - 1; i += 1) {
    const [a, b, c, d] = [hoopIn[i], hoopIn[i + 1], hoopOut[i + 1], hoopOut[i]];
    quad(fixed.slate, [front(d), front(c), back(c), back(d)], sub(add(c, d), add(a, b)));   // heavy and blue-grey, lit like the flanks (02)
    quad(fixed.slate, [front(a), front(b), front(c), front(d)], [0, 0, 1]);
    quad(fixed.slate, [back(a), back(b), back(c), back(d)], [0, 0, -1]);
  }
  const [, hw, hs] = canopyAt(HOOP.z);
  for (const side of [-1, 1]) cube(fixed.frame, [side * (hw + 0.12), hs - 0.02, HOOP.z], [0.34, 0.24, 2 * HOOP.half + 0.12]);
  const crown = (z) => [0, canopyAt(z)[3] + 0.035, z];                              // outside the glass, the heavy bar of 09
  const barZ = GLASS_Z.filter((z) => z >= BAR.from && z <= 9.8);
  for (let i = 0; i < barZ.length - 1; i += 1) strip(fixed.frame, crown(barZ[i]), crown(barZ[i + 1]), [1, 0, 0], 2 * BAR.half, 0.06);
  const onGlass = (z, f, grow) => {
    const [, w, yb, ya] = canopyAt(z);
    return [-(w + grow) * Math.cos(f), yb + (ya - yb + grow) * Math.sin(f), z];
  };
  for (const side of [-1, 1]) {
    const [sill, rail] = side > 0 ? [Math.PI, Math.PI - 0.62] : [0, 0.62];
    const run = GLASS_Z.filter((z) => z >= 4.4 && z <= HOOP.z);
    for (let i = 0; i < run.length - 1; i += 1) rod(fixed.frame, onGlass(run[i], rail, 0.02), onGlass(run[i + 1], rail, 0.02), 0.07);
    rod(fixed.frame, onGlass(run[run.length - 1], rail, 0.02), onGlass(HOOP.z, rail, 0.02), 0.07);
    for (const z of [4.4, 6.6]) rod(fixed.frame, onGlass(z, sill, 0.02), onGlass(z, rail, 0.02), 0.07);
    for (let i = 0; i < GLASS_Z.length - 1; i += 1) rod(fixed.frame, onGlass(GLASS_Z[i], sill, 0.03), onGlass(GLASS_Z[i + 1], sill, 0.03), 0.1);
  }

  // The surround's machinery: a pair of pistons on each nose cheek (02), and blocks along the lip.
  for (const side of [-1, 1]) {
    for (const off of [0.36, 0.56]) {
      const [za, zb] = [10.15, 8.95];
      const xa = side * (canopyAt(za)[1] + off);
      const xb = side * (canopyAt(zb)[1] + off + 0.08);
      const a = [xa, topY(xa, za) + 0.09, za];
      const b = [xb, topY(xb, zb) + 0.09, zb];
      const mid = add(a, sub(b, a), 0.55);
      pipe(fixed.dark, a, mid, 0.065, 8);
      pipe(fixed.chrome, mid, b, 0.035, 6);
      cube(fixed.dark, b, [0.12, 0.1, 0.1]);
      cube(fixed.dark, a, [0.14, 0.12, 0.12]);
    }
    for (const z of [5.0, 5.9, 7.1, 8.2]) {
      const x = side * (canopyAt(z)[1] + 0.42);
      cube(fixed.frame, [x, topY(x, z) + 0.04, z], [0.22, 0.1, 0.42]);
    }
  }

  // The slot vents: dark slots, each with a frame lip round it.
  for (const side of [-1, 1]) {
    for (const v of VENTS) {
      quad(fixed.dark, ventCorners(v, side, 0.012), [0, 1, 0]);
      const lip = ventCorners(v, side, 0.03);
      for (let i = 0; i < 4; i += 1) rod(fixed.frame, lip[i], lip[(i + 1) % 4], 0.035);
    }
  }

  // The marking, on the port side beside the canopy (03), laid on the flank from the waist up over
  // the shoulder, fore to aft along the canvas.
  const marks = bin();
  const cols = [8.15, 7.7, 7.25, 6.8, 6.35, 5.9, 5.45];
  const profile = (z) => {
    const [l0, l1, l2] = lowerHalf(z);
    return [l2, l1, l0, topHalf(z)[3]].map(([x, y]) => [x + 0.03, y + 0.01]);
  };
  const runs = (points) => points.map((p, i) => points.slice(0, i + 1).reduce((sum, q, j) => (j ? sum + Math.hypot(q[0] - points[j - 1][0], q[1] - points[j - 1][1]) : 0), 0));
  for (let c = 0; c < cols.length - 1; c += 1) {
    const [pa, pb] = [profile(cols[c]), profile(cols[c + 1])];
    const [la, lb] = [runs(pa), runs(pb)];
    const [u0, u1] = [c / (cols.length - 1), (c + 1) / (cols.length - 1)];
    for (let r = 0; r < pa.length - 1; r += 1) {
      const v = (l, k) => l[k] / l[l.length - 1];
      const corners = [[...pa[r], cols[c]], [...pb[r], cols[c + 1]], [...pb[r + 1], cols[c + 1]], [...pa[r + 1], cols[c]]];
      quad(marks, corners, [1, 0, 0], [[u0, v(la, r)], [u1, v(lb, r)], [u1, v(lb, r + 1)], [u0, v(la, r + 1)]]);
    }
  }
  mesh(g, marks, M.marking, 'milano-marking');

  // The flank lamps, lit while it lifts off (15).
  const lamps = bin();
  const flankGlows = [];
  for (const side of [-1, 1]) {
    for (const z of [-1.7, 2.6, 3.6, 4.6, 5.6, 6.6, 7.6]) {
      const x = side * (flankX(z, 2.6) + 0.02);
      cube(lamps, [x, 2.6, z], [0.07, 0.09, 0.24]);
      const halo = glow(g, LAMP.warm, 0.9, x + side * 0.08, 2.6, z, 0.85);
      halo.visible = false;
      flankGlows.push(halo);
    }
  }
  mesh(g, lamps, M.lamps, 'milano-flank-lamps');

  // Under the after body, dense grey machinery hanging to about 0.9 m over the deck inside the
  // porch's blocked box (01, 10): a keel of plant, two long tanks, a duct, ribs, and two rows of round
  // ring lights under it.
  block(fixed.machinery, [0, 1.52, -1.45], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [2.3, 0.33, 3.55], ['+v']);
  cube(fixed.dark, [0, 1.09, -1.6], [0.6, 0.2, 6.4]);
  for (let z = -4.6; z <= 1.7; z += 0.75) cube(fixed.frame, [0, 1.16, z], [4.3, 0.06, 0.1]);
  for (const side of [-1, 1]) {
    turned(fixed.machinery, [side * 1.78, 1.13, 1.75], [0, 0, -1], [[0, 0], [0.18, 0.02], [0.25, 0.15], [0.25, 6.2], [0.18, 6.35], [0, 6.37]], 10);
    for (const z of [-3.5, -1.2, 0.9]) pipe(fixed.dark, [side * 1.5, 1.13, z], [side * 2.06, 1.13, z], 0.27, 10);
    pipe(fixed.dark, [side * 0.75, 1.15, -4.8], [side * 0.75, 1.15, 1.9], 0.05, 6);
  }
  const RINGS_Z = [-3.9, -2.35, 0.4];
  for (let i = 0; i < 18; i += 1) {
    const side = i % 2 ? 1 : -1;
    const size = [0.25 + 0.35 * hash(i, 210), 0.08 + 0.1 * hash(i, 211), 0.3 + 0.6 * hash(i, 212)];
    const [x, z] = [0.45 + 1.0 * hash(i, 213), -4.7 + 6.3 * hash(i, 214)];
    if (RINGS_Z.some((rz) => Math.abs(x - 1.08) < 0.4 + size[0] / 2 && Math.abs(z - rz) < 0.4 + size[2] / 2)) continue;   // every ring light left clear (10)
    cube(i % 3 ? fixed.machinery : fixed.dark, [side * x, 1.19 - size[1] / 2, z], size);
  }
  const rings = bin();
  for (const side of [-1, 1]) {
    for (const z of RINGS_Z) {
      pipe(fixed.machinery, [side * 1.08, 1.19, z], [side * 1.08, 1.05, z], 0.38, 14);
      ringFlat(fixed.dark, [side * 1.08, 1.045, z], 0, 0.38, -1, 14);
      ringFlat(rings, [side * 1.08, 1.04, z], 0.2, 0.31, -1, 16);
    }
  }

  // The wings: one deep-chord slab each side, hinged along the shoulder, its upper face painted, its
  // underside grey machinery with three gun pods in a row, four ring lights and plant; the three
  // blades pivoted together under its trailing edge.
  const [rx, ry] = WING.root;
  const faces = THREE.ShapeUtils.triangulateShape(WING.outline.map(([o, z]) => new THREE.Vector2(o, z)), []);
  const centre = WING.outline.reduce((sum, [o, z]) => [sum[0] + o / WING.outline.length, sum[1] + z / WING.outline.length], [0, 0]);
  const shadowed = (made, name) => {
    if (made) {
      made.castShadow = true;
      made.name = name;
    }
    return made;
  };
  const wings = [];
  const blades = [];
  for (const side of [-1, 1]) {
    pipe(fixed.machinery, [side * rx, ry, WING.outline[WING.outline.length - 1][1] - 0.1], [side * rx, ry, WING.outline[0][1] + 0.1], 0.15, 8);
    const group = new THREE.Group();
    group.position.set(side * rx, ry, 0);
    group.name = 'milano-wing';
    g.add(group);
    const [upper, lower, edges, trailing, plant, dark, glows] = [bin(), bin(), bin(), bin(), bin(), bin(), bin()];
    const p = ([o, z], s) => [side * o, (s * thickAt(o)) / 2, z];
    const wuv = ([o, z]) => [(o - WT.o0) / (WT.o1 - WT.o0), (z - WT.z0) / (WT.z1 - WT.z0)];
    for (const [a, b, c] of faces) {
      const pts = [WING.outline[a], WING.outline[b], WING.outline[c]];
      tri(upper, pts.map((q) => p(q, 1)), [0, 1, 0], pts.map(wuv));
      tri(lower, pts.map((q) => p(q, -1)), [0, -1, 0], pts.map(([o, z]) => [o, z]));
    }
    for (let i = 0; i < WING.outline.length - 1; i += 1) {
      const [a, b] = [WING.outline[i], WING.outline[i + 1]];
      const out = [side * ((a[0] + b[0]) / 2 - centre[0]), 0, (a[1] + b[1]) / 2 - centre[1]];
      quad(i < 5 ? edges : trailing, [p(a, 1), p(b, 1), p(b, -1), p(a, -1)], out);
    }
    // A second plate laid over the upper face, inset from its edges, so the wing reads as layered
    // slabs rather than one board (01).
    const inset = WING.outline.map(([o, z]) => [centre[0] + (o - centre[0]) * 0.8, centre[1] + (z - centre[1]) * 0.8]);
    const lp = ([o, z], up) => [side * o, thickAt(o) / 2 + up, z];
    for (const [a, b, c] of faces) {
      const pts = [inset[a], inset[b], inset[c]];
      tri(upper, pts.map((q) => lp(q, 0.1)), [0, 1, 0], pts.map(wuv));
    }
    for (let i = 0; i < inset.length; i += 1) {
      const [a, b] = [inset[i], inset[(i + 1) % inset.length]];
      quad(edges, [lp(a, 0.1), lp(b, 0.1), lp(b, -0.01), lp(a, -0.01)], [side * ((a[0] + b[0]) / 2 - centre[0]), 0, (a[1] + b[1]) / 2 - centre[1]]);
    }
    // A third plate over that, toward the root, and a fourth under the wing, so its section is
    // thick in the middle and stepped to thin edges (01); each plate's edge leans in like a bevel.
    for (const [scale, up, toward, face] of [[0.58, 0.22, 0.35, 1], [0.7, -0.14, 0.2, -1]]) {
      const pivot = [centre[0] * (1 - toward), centre[1]];
      const plate = WING.outline.map(([o, z]) => [pivot[0] + (o - pivot[0]) * scale, pivot[1] + (z - pivot[1]) * scale]);
      const pp = ([o, z], k) => [side * o, face * (thickAt(o) / 2 + k), z];
      for (const [a, b, c] of faces) {
        const pts = [plate[a], plate[b], plate[c]];
        tri(face > 0 ? upper : lower, pts.map((q) => pp(q, Math.abs(up))), [0, face, 0], face > 0 ? pts.map(wuv) : pts);
      }
      for (let i = 0; i < plate.length; i += 1) {
        const [a, b] = [plate[i], plate[(i + 1) % plate.length]];
        const grow = (q) => [pivot[0] + (q[0] - pivot[0]) * 1.06, pivot[1] + (q[1] - pivot[1]) * 1.06];
        quad(face > 0 ? edges : plant, [pp(a, Math.abs(up)), pp(b, Math.abs(up)), pp(grow(b), face > 0 ? 0.08 : 0), pp(grow(a), face > 0 ? 0.08 : 0)], [side * ((a[0] + b[0]) / 2 - pivot[0]), face * 0.6, (a[1] + b[1]) / 2 - pivot[1]]);
      }
    }
    // The root rolled over the hinge, so the wing grows out of the shoulder in a curve.
    pipe(trailing, [side * 0.12, 0.02, WING.outline[WING.outline.length - 1][1] + 0.1], [side * 0.12, 0.02, WING.outline[0][1] - 0.2], thickAt(0) / 2 + 0.22, 12);
    // The leading edge rounded over in orange.
    for (let i = 0; i < LEADING.length - 1; i += 1) {
      const [a, b] = [LEADING[i], LEADING[i + 1]];
      pipe(edges, [side * a[0], 0, a[1] - 0.02], [side * b[0], 0, b[1] - 0.02], (thickAt(a[0]) + thickAt(b[0])) / 4 + 0.02, 6);
    }
    // Plant under it, out beyond the front pod so the two never meet as the wing comes down flat.
    const RINGS_UNDER = [[1.2, -2.0], [2.6, -2.6], [4.0, -3.2], [5.4, -3.8]];
    for (let i = 0; i < 9; i += 1) {
      const o = 1.8 + 4.6 * hash(i + side * 20, 230);
      const z = trailAt(o) + 0.6 + (leadAt(o) - trailAt(o) - 1.4) * hash(i + side * 20, 231);
      const size = [0.4 + 0.6 * hash(i, 232), 0.1 + 0.12 * hash(i, 233), 0.4 + 0.9 * hash(i, 234)];
      if (RINGS_UNDER.some(([ro, rz]) => Math.abs(o - ro) < 0.4 + size[0] / 2 && Math.abs(z - rz) < 0.4 + size[2] / 2)) continue;   // every ring light left clear (10)
      cube(i % 3 ? plant : dark, [side * o, -thickAt(o) / 2 - size[1] / 2, z], size);
    }
    for (const o of [2.2, 4.4]) pipe(dark, [side * o, -thickAt(o) / 2 - 0.05, trailAt(o) + 0.3], [side * (o + 1.2), -thickAt(o + 1.2) / 2 - 0.05, leadAt(o + 1.2) - 0.3], 0.05, 6);
    // Four round ring lights in a row under it (10).
    for (const [o, z] of RINGS_UNDER) {
      const y = -thickAt(o) / 2;
      pipe(plant, [side * o, y + 0.02, z], [side * o, y - 0.09, z], 0.36, 14);
      ringFlat(dark, [side * o, y - 0.095, z], 0, 0.36, -1, 14);
      ringFlat(glows, [side * o, y - 0.1, z], 0.19, 0.3, -1, 16);
    }
    // The three gun pods, rounded and dark-muzzled, in a row behind the leading edge (03).
    for (const o of [2.7, 3.4, 4.1]) {
      const y = -thickAt(o) / 2 - 0.2;
      const nose = leadAt(o) - 0.15;
      turned(plant, [side * o, y, nose], [0, 0, -1], [[0, 0], [0.11, 0.02], [0.2, 0.18], [0.23, 0.45], [0.2, 0.95], [0.1, 1.15], [0, 1.18]], 10);
      turned(dark, [side * o, y, nose + 0.03], [0, 0, -1], [[0, 0], [0.09, 0], [0.09, 0.03], [0, 0.03]], 8);
      cube(plant, [side * o, y + 0.17, nose - 0.6], [0.12, 0.16, 0.7]);
    }
    shadowed(mesh(group, upper, M.wing), 'milano-wing-top');
    shadowed(mesh(group, lower, M.under), 'milano-wing-under');
    shadowed(mesh(group, edges, M.edge), 'milano-wing-edge');
    shadowed(mesh(group, trailing, M.slate), 'milano-wing-trailing');
    shadowed(mesh(group, plant, M.machinery), 'milano-wing-plant');
    shadowed(mesh(group, dark, M.dark), 'milano-wing-dark');
    mesh(group, glows, M.rings, 'milano-wing-rings');

    // The blades: long and thin, stacked under the tip on one pivot, built along the wing's outward
    // line and turned about the wing's normal: stowed inboard along the trailing edge, fanned out.
    const [po, pz] = BLADES.pivot;
    BLADES.long.forEach((full, i) => {
      const long = full;
      const pivot = new THREE.Group();
      pivot.position.set(side * po, -thickAt(po) / 2 - 0.06 - i * (BLADES.thick + 0.02), pz);
      pivot.name = 'milano-blade';
      group.add(pivot);
      const shape = [[0, BLADES.wide / 2], [0.72 * long, BLADES.wide * 0.4], [long, -0.04], [0.8 * long, -BLADES.wide * 0.42], [0.04 * long, -BLADES.wide / 2]];
      const into = bin();
      const bp = ([a, c], s) => [side * a, ((s * BLADES.thick) / 2) * (1 - (0.6 * a) / long), c];
      const buv = ([a, c]) => [a / long, c / BLADES.wide + 0.5];
      for (let k = 1; k < shape.length - 1; k += 1) {
        const pts = [shape[0], shape[k], shape[k + 1]];
        tri(into, pts.map((q) => bp(q, 1)), [0, 1, 0], pts.map(buv));
        tri(into, pts.map((q) => bp(q, -1)), [0, -1, 0], pts.map(buv));
      }
      const mid = [side * long * 0.45, 0, 0];
      for (let k = 0; k < shape.length; k += 1) {
        const [a, b] = [shape[k], shape[(k + 1) % shape.length]];
        quad(into, [bp(a, 1), bp(b, 1), bp(b, -1), bp(a, -1)], sub(bp([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 0), mid), [buv(a), buv(b), buv(b), buv(a)]);
      }
      shadowed(mesh(pivot, into, M.blade), 'milano-blade');
      blades.push({ group: pivot, side, i });
    });
    wings.push({ group, side });
  }

  // The four engine pods (04, 05, 14): round nacelles under and behind the wings, the rear pair lower,
  // each on a pylon. The front of each is fixed; its nozzle turns down about the pod's middle round a
  // ball joint. The intakes glow blue-white ahead (06, 07), the nozzles white astern (14).
  const nozzles = [];
  const frontGlows = [];
  const rearGlows = [];
  for (const side of [-1, 1]) {
    PODS.forEach(({ at: [px, py, pz], r, long }, i) => {
      const c = [side * px, py, pz];
      const h = long / 2;
      lathe(g, c, [[0.9 * r, 0], [r, 0.18], [r, h - 0.3], [0.97 * r, h - 0.1], [0.9 * r, h]], M.pod, 18).name = 'milano-pod';
      lathe(g, c, [[0.7 * r, h - 0.28], [0.75 * r, h - 0.02], [0.9 * r, h]], M.frame, 18);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.88 * r, 14, 8), M.nozzle);
      ball.position.set(...c);
      g.add(ball);
      const throat = new THREE.Mesh(new THREE.CircleGeometry(0.72 * r, 18), M.dark);   // a plain dark throat, no fan or spinner (01, 06)
      throat.position.set(c[0], c[1], pz + h - 0.26);
      g.add(throat);
      const lip = new THREE.Mesh(new THREE.RingGeometry(0.74 * r, 0.9 * r, 24), M.intake);
      lip.position.set(c[0], c[1], pz + h + 0.006);
      lip.name = 'milano-intake';
      g.add(lip);
      const ahead = glow(g, LAMP.engine, i === 0 ? 3.4 : 2.4, c[0], c[1], pz + h + 0.3, 0.9);
      ahead.visible = false;
      frontGlows.push(ahead);
      const pivot = new THREE.Group();
      pivot.position.set(...c);
      pivot.name = 'milano-nozzle';
      g.add(pivot);
      lathe(pivot, [0, 0, 0], [[0.84 * r, -h], [0.86 * r, -h + 0.1], [0.78 * r, -h + 0.4], [0.93 * r, -h + 0.75], [0.93 * r, -0.12], [0.86 * r, 0]], M.nozzle, 18).name = 'milano-nozzle';
      const port = new THREE.Mesh(new THREE.CircleGeometry(0.82 * r, 18), M.exhaust);
      port.position.set(0, 0, -h + 0.02);
      port.rotation.y = Math.PI;
      pivot.add(port);
      const astern = glow(pivot, '#FFFFFF', i === 0 ? 3.0 : 2.6, 0, 0, -h - 0.4, 0.9);
      astern.visible = false;
      rearGlows.push(astern);
      nozzles.push(pivot);
      if (i === 0) cube(fixed.slate, [side * (px - 0.25), py + r * 0.8, pz], [0.6, 0.4, long * 0.65]);
      else cube(fixed.slate, [side * (px + 2.3) / 2, py + 0.15, pz], [px - 2.3, 0.32, long * 0.55]);   // the pylon out from the body
    });
  }

  // The after body's plant boxed down to 0.55 m over the deck inside the porch's blocked box, so from
  // the side and astern the ship sits low on its berth (12): ribbed machinery walls round the keel,
  // open underneath so the ring lights still show from below.
  const SKIRT = { x: 2.15, z: [-5.0, 2.5], low: 0.55 };
  const skirt = (corners, facing) => quad(fixed.machinery, corners, facing);
  for (const side of [-1, 1]) {
    const x = side * SKIRT.x;
    skirt([[x, SKIRT.low, SKIRT.z[0]], [x, SKIRT.low, SKIRT.z[1]], [x, BELLY, SKIRT.z[1]], [x, BELLY, SKIRT.z[0]]], [side, 0, 0]);
    for (let z = SKIRT.z[0] + 0.45; z < SKIRT.z[1]; z += 0.9) cube(fixed.dark, [x + side * 0.05, (SKIRT.low + BELLY) / 2, z], [0.1, BELLY - SKIRT.low, 0.14]);
    pipe(fixed.dark, [x + side * 0.12, 1.0, SKIRT.z[0] + 0.2], [x + side * 0.12, 1.0, SKIRT.z[1] - 0.2], 0.07, 6);
    cube(fixed.frame, [x + side * 0.06, SKIRT.low + 0.06, (SKIRT.z[0] + SKIRT.z[1]) / 2], [0.12, 0.12, SKIRT.z[1] - SKIRT.z[0]]);
  }
  for (const [z, facing] of [[SKIRT.z[0], -1], [SKIRT.z[1], 1]]) {
    skirt([[-SKIRT.x, SKIRT.low, z], [SKIRT.x, SKIRT.low, z], [SKIRT.x, BELLY, z], [-SKIRT.x, BELLY, z]], [0, 0, facing]);
    for (const x of [-1.4, -0.45, 0.45, 1.4]) cube(fixed.dark, [x, (SKIRT.low + BELLY) / 2, z + facing * 0.05], [0.14, BELLY - SKIRT.low, 0.1]);
  }

  // The flanks broken up (03, 13): a heavy strake along the waist and a lighter one under it, ribs
  // between them, and boxed plant along the lower flank.
  const FLANK_Z = Z.filter((z) => z <= HULL.chin + 1e-6);
  for (const side of [-1, 1]) {
    for (const [y, r] of [[WAIST, 0.075], [2.85, 0.045]]) {
      for (let i = 0; i < FLANK_Z.length - 1; i += 1) {
        const [za, zb] = [FLANK_Z[i], FLANK_Z[i + 1]];
        const [xa, xb] = [side * (flankX(za, y) + 0.01), side * (flankX(zb, y) + 0.01)];
        const [oa, ob] = [xa + side * 2 * r, xb + side * 2 * r];
        quad(fixed.frame, [[oa, y - r, za], [ob, y - r, zb], [ob, y + r, zb], [oa, y + r, za]], [side, 0, 0]);   // its face
        quad(fixed.frame, [[xa, y + r, za], [xb, y + r, zb], [ob, y + r, zb], [oa, y + r, za]], [0, 1, 0]);       // its top
        quad(fixed.frame, [[xa, y - r, za], [xb, y - r, zb], [ob, y - r, zb], [oa, y - r, za]], [0, -1, 0]);     // and its underside
      }
    }
    for (let z = HULL.stern + 0.6; z < HULL.chin - 0.3; z += 1.15) {
      if (z > 5.2 && z < 8.3 && side > 0) continue;   // the marking's panel left clear
      rod(fixed.frame, [side * (flankX(z, 2.9) + 0.03), 2.9, z], [side * (flankX(z, WAIST - 0.05) + 0.03), WAIST - 0.05, z], 0.04);
      cube(fixed.dark, [side * (flankX(z + 0.55, 2.45) + 0.02), 2.45, z + 0.55], [0.08, 0.22, 0.6]);
    }
  }

  // The belly forward of the plant, over the way to the hatch, laid with flush plates, seams and two
  // ring lights, so looking up it is machinery rather than one grey slab (01, 10).
  for (let x = -2.0; x < 2.0; x += 0.8) {
    for (let z = 2.9; z < HULL.chin - 0.2; z += 0.9) {
      const [cx, cz] = [x + 0.4, z + 0.45];
      if (Math.hypot(cx - HX, cz - HZ) < HATCH.rim + 0.5) continue;
      if (Math.abs(cx) > underWide(cz) - 0.3) continue;
      const shade = hash(Math.round(x * 10), Math.round(z * 10)) > 0.5 ? fixed.dark : fixed.machinery;
      quad(shade, [[cx - 0.36, BELLY - 0.012, cz - 0.4], [cx + 0.36, BELLY - 0.012, cz - 0.4], [cx + 0.36, BELLY - 0.012, cz + 0.4], [cx - 0.36, BELLY - 0.012, cz + 0.4]], [0, -1, 0]);
    }
  }
  for (const [x, z] of [[1.1, 4.0], [1.1, 7.2]]) {
    ringFlat(fixed.dark, [x, BELLY - 0.016, z], 0, 0.34, -1, 14);
    ringFlat(rings, [x, BELLY - 0.02, z], 0.18, 0.28, -1, 16);
  }

  // The landing gear: four short stout legs, each folding up into the belly (design.md, Deviations 5).
  for (const [x, z] of PADS) {
    const side = Math.sign(x);
    const tx = x * 0.8;
    const ty = underY(tx, z);
    const group = leg(g, [tx, ty, z]);
    const [struts, oleo, feet, door] = [bin(), bin(), bin(), bin()];
    pipe(struts, [tx, ty + 0.05, z], [x, 0.78, z], 0.17, 8);
    pipe(oleo, [x, 0.82, z], [x, 0.24, z], 0.11, 8);
    pipe(struts, [x, 0.36, z], [x, 0.2, z], 0.2, 8);
    rod(struts, [tx, ty - 0.02, z - 0.45], [x, 0.9, z], 0.09);
    pipe(feet, [x, 0.12, z - 0.55], [x, 0.12, z + 0.55], 0.1, 8);                // a short skid
    cube(feet, [x, 0.04, z], [0.26, 0.08, 1.0]);
    cube(door, [tx + side * 0.3, ty - 0.28, z], [0.05, 0.52, 0.8]);
    mesh(group, struts, M.dark).castShadow = true;
    mesh(group, oleo, M.chrome);
    mesh(group, feet, M.dark);
    mesh(group, door, M.machinery);
  }

  mesh(g, rings, M.rings, 'milano-ring-lights');

  // Everything fixed to the hull, gathered by paint.
  const paintOf = { slate: M.skin, frame: M.frame, machinery: M.machinery, dark: M.dark, chrome: M.chrome, plate: M.plate, leather: M.leather };
  for (const [name, into] of Object.entries(fixed)) {
    const made = mesh(g, into, paintOf[name], `milano-${name}`);
    if (made) made.castShadow = name !== 'plate';
  }

  // What flies: the pose and the burn, kept on the body for flight.js.
  const kit = { k: 0, s: 0, level: 0 };
  const [dim, hot] = [DIM, HOT].map((set) => Object.fromEntries(Object.entries(set).map(([name, hex]) => [name, new THREE.Color(hex)])));
  kit.pose = (k, s = 0) => {
    const { raise, blades: turns } = poseOf(k);
    for (const { group, side } of wings) group.rotation.z = side * raise;
    for (const { group, side, i } of blades) group.rotation.y = side * turns[i];
    for (const pivot of nozzles) pivot.rotation.x = -SWIVEL * s;
    kit.k = k;
    kit.s = s;
  };
  kit.burn = (level) => {
    const on = level > 0.02;
    const f = on ? 0.35 + 0.65 * Math.min(1, level) : 0;
    for (const name of Object.keys(DIM)) M[name].color.copy(dim[name]).lerp(hot[name], f);
    for (const sprite of frontGlows) {
      sprite.visible = on;
      sprite.material.opacity = 0.45 + 0.5 * level;
    }
    for (const sprite of rearGlows) {
      sprite.visible = on;
      sprite.material.opacity = 0.4 + 0.5 * level;
    }
    for (const sprite of flankGlows) sprite.visible = on;
    M.wing.emissiveIntensity = 0.25 + 1.1 * f;
    kit.level = level;
  };
  g.userData.milano = kit;
  kit.pose(0, 0);
  kit.burn(0);
  return { body: g, wings: wings.map(({ group }) => group), blades: blades.map(({ group }) => group), pods: nozzles };
}
