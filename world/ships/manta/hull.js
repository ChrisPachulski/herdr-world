// The Manta's hull, outside: the model Blender builds (hull.glb, written by the scripts in blender/
// beside this file), read through hullglb.js and painted by name with today's drawn skins: a slate
// back with its plates, panel lines and weathering, a pale belly, the beaver tail, the tread and the
// jet pipes' tubes, laid on the model by their planform charts. Over it the livery that is not the
// model's: MT-18 on the fins, the stencils, the lamps' glows. And the cockpit well and the hold as
// they are seen from outside, which manta.js hides while the owner is in the rooms. The gear's door
// faces and shut doors are gear.js's; the ladder, its slot, the walkway paint, the step's plate and
// the canopy's ram are boarding.js's; the burn is flight.js's.
//
// Frames (refs/manta/board.md): 01-06, 10-17 (a blended flying wing: the hump, the planform, thin
// pale panel and walkway lines on a dark back, small stencils), 07 and 08 (the Vulcan's four round
// jet pipes out of the trailing edge, its nacelles as long bulges under the wing), 09 and 12 (slot
// intakes in the leading edge beside the nose, split between two engines), 45 (a bell of fine dark
// tubes ringed by pale hoops), 05 (soot behind the exhausts), 21 and 41 (stencils, a RESCUE arrow, the
// registration), 42 (a wingtip lamp behind a clear lens in a chrome bezel).
//
// Everything is in the hull's coordinates (plan.js).
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { read, hull } from '../hullglb.js';
import { wear, relief } from '../../../storyboard/shipkit.js';
import { doorFace } from './gear.js';
import { NOSE, TAIL, TIP, TIP_LE, TIP_TE, CANOPY, ENGINES, INTAKES, LAMPS, RAMP, HOLD, COCKPIT, DECK, WELL, STEP_Y, SEAT_PAN, le, te, chord, yle, skinTop, skinBottom, canopyHalf, rampTurn } from './plan.js';
import { PAL, COCKPIT as DESK, HOLD as CARGO, STENCIL, houseMark, hash, bin, quad, cube, block, rod, bar, mesh, unit } from './kit.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a, b, k) => a + (b - a) * k;

///////////////
// Measures
///////////////

const EDGE = 1e-4;                                  // how far inside the planform the skin's points are taken
const SEAM = 1.15;                                  // where the centre body's columns meet the wing's
const CUT = TAIL + 0.9;                             // the bays round the jet pipes are cut back to here
const FAIR = TAIL + 3.0;                            // and the nacelles start closing round the pipes here
const BAY = [SEAM, 3.75];                           // the bays' inner and outer walls, |x|
const PIPES = ENGINES.filter(({ at }) => at[0] > 0).map(({ at }) => at[0]);  // the engines' |x|
const { at: [, AXIS], r: BORE, from: NACELLE } = ENGINES[0];
const HUG = BORE + 0.1;                             // how close the nacelle's skin comes round a pipe at the cut
const LIPS = INTAKES[0].x;                          // an intake's inner and outer lips, |x|
const GAPE = INTAKES[0].tall / 2;                   // half its mouth's height
const SPLIT = (LIPS[0] + LIPS[1]) / 2;              // the splitter between its two engines
const FACE_Z = TAIL - 0.005;                        // the beaver tail: the ramp's outer face, shut
const SILL = 3.0;                                   // the canopy's opening in the skin runs from here to its foot
const FUEL = [3.15, 0.5];                           // the fuel and service hatch on the port root, [x, z]

///////////////
// The skin's shape
///////////////

// The skin is plan.js's, with what only the outside needs: the nacelles standing proud over and
// under the engines from where they begin, a cap rising over the tail so the shut ramp tucks under
// it, the skin closing round the pipes from FAIR to the cut, and the intakes' mouths held open.
function bulge(u, z, under) {
  let rise = 0;
  for (const xe of PIPES) {
    const k = Math.abs(u - xe) / 0.62;
    if (k >= 1) continue;
    const from = under && xe > 2.5 ? -3.3 : NACELLE;                    // under the wing, the outer one starts behind the main gear's bay
    rise = Math.max(rise, (under ? 0.08 : 0.12) * smooth(from, from - 1.2, z) * (1 - k * k) ** 2);
  }
  return rise;
}
const cap = (u, z) => 0.24 * smooth(-5.6, TAIL, z) * (1 - smooth(1.0, 1.45, u));
// How far above and below the pipes' axis the nacelles' skin stands at the cut.
function hug(u) {
  let h = 0.25;
  for (const xe of PIPES) {
    const d = Math.abs(u - xe);
    if (d < HUG) h = Math.max(h, Math.sqrt(HUG * HUG - d * d));
  }
  return h;
}
const closing = (u, z) => smooth(FAIR, CUT, z) * smooth(BAY[0] - 0.05, BAY[0] + 0.5, u) * (1 - smooth(BAY[1] - 0.25, BAY[1], u));
const MID = (LIPS[0] + LIPS[1]) / 2;
const HALF_MOUTH = (LIPS[1] - LIPS[0]) / 2;
// An intake's mouth: half its height at |x| = u, an oval fullest at the middle and closing at both ends.
const gape = (u) => {
  const t = (u - MID) / HALF_MOUTH;
  return Math.abs(t) >= 1 ? 0 : GAPE * (1 - t * t) ** 0.45;
};
const within = (x, z) => clamp(z, te(x) + EDGE, le(x) - EDGE);

function topY(x, z) {
  const u = Math.min(Math.abs(x), TIP);
  const zz = within(u, z);
  const y = mix(skinTop(u, zz) + bulge(u, zz, false) + cap(u, zz), AXIS + hug(u), closing(u, zz));
  const o = gape(u);
  return o > 0 ? Math.max(y, yle(u) + o) : y;
}
function bottomY(x, z) {
  const u = Math.min(Math.abs(x), TIP);
  const zz = within(u, z);
  const y = mix(skinBottom(u, zz) - bulge(u, zz, true), AXIS - hug(u), closing(u, zz));
  const o = gape(u);
  return o > 0 ? Math.min(y, yle(u) - o) : y;
}
const surface = (under) => (under ? bottomY : topY);

// The skin's normal at [x, z], out of the hull.
function normalAt(x, z, under = false) {
  const f = surface(under);
  const h = 0.01;
  const y = f(x, z);
  const a = f(x, z + h) - y;
  const b = f(x + h, z) - y;
  const n = unit([-h * b, h * h, -a * h]);
  return under ? n.map((v) => -v) : n;
}
const onSkin = (x, z, lift = 0, under = false) => [x, surface(under)(x, z) + (under ? -lift : lift), z];

///////////////
// Shapes
///////////////

// One triangle or quad with a normal at each corner, wound to face the way they point.
function facet(into, corners, normals, uvs) {
  const sum = normals.reduce((s, n) => [s[0] + n[0], s[1] + n[1], s[2] + n[2]], [0, 0, 0]);
  if (corners.length === 4) {
    quad(into, corners, sum, uvs, normals);
    return;
  }
  const e = corners.map((p) => [p[0] - corners[0][0], p[1] - corners[0][1], p[2] - corners[0][2]]);
  const n = [e[1][1] * e[2][2] - e[1][2] * e[2][1], e[1][2] * e[2][0] - e[1][0] * e[2][2], e[1][0] * e[2][1] - e[1][1] * e[2][0]];
  const order = n[0] * sum[0] + n[1] * sum[1] + n[2] * sum[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(...(uvs ? uvs[k] : [0, 0]));
  }
}

// A flat piece laid on the skin about [x, z], `w` across and `h` along `up` (a direction the piece's
// top turns toward), lifted off the skin a little; a grid of `nu` by `nv` faces bent to the skin.
// `cell` is the part of a texture it shows, [u0, v0, u1, v1].
function onto(into, x, z, w, h, up, cell, o = {}) {
  const under = !!o.under;
  const lift = o.lift ?? 0.006;
  const n = normalAt(x, z, under);
  const c = onSkin(x, z, 0, under);
  const d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2];
  const tu = unit([up[0] - d * n[0], up[1] - d * n[1], up[2] - d * n[2]]);
  const tr = [tu[1] * n[2] - tu[2] * n[1], tu[2] * n[0] - tu[0] * n[2], tu[0] * n[1] - tu[1] * n[0]];
  const [nu, nv] = [o.nu ?? 2, o.nv ?? 1];
  const grid = [];
  for (let j = 0; j <= nv; j += 1) {
    const row = [];
    for (let i = 0; i <= nu; i += 1) {
      const a = i / nu - 0.5;
      const b = j / nv - 0.5;
      const p = [0, 1, 2].map((k) => c[k] + tr[k] * a * w + tu[k] * b * h);
      row.push({ p: onSkin(p[0], p[2], lift, under), n: normalAt(p[0], p[2], under), uv: [mix(cell[0], cell[2], a + 0.5), mix(cell[1], cell[3], b + 0.5)] });
    }
    grid.push(row);
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      facet(into, q.map((e) => e.p), q.map((e) => e.n), q.map((e) => e.uv));
    }
  }
}

///////////////
// Paint
///////////////

// The planform drawn on a canvas `w` wide: where [x, z] falls, seen from above (port on the left,
// the nose up) or from below (starboard on the left, the nose up). `m` is pixels a metre.
function chart(w, under) {
  const m = w / (2 * TIP);
  return { m, at: (x, z) => [(under ? x + TIP : TIP - x) * m, (NOSE - z) * m] };
}
function trace(pen, c, points, close = true) {
  pen.beginPath();
  points.forEach(([x, z], i) => {
    const [px, py] = c.at(x, z);
    if (i) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  });
  if (close) pen.closePath();
}
const rect = ([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const mirrored = (list) => list.flatMap(([x0, x1, z0, z1]) => [[x0, x1, z0, z1], [-x1, -x0, z0, z1]]);
// A line along the span `back` metres behind the leading edge, or (`fromTail`) ahead of the
// trailing edge, from x0 out to x1.
const spanwise = (x0, x1, back, fromTail = false, n = 16) => [...Array(n + 1).keys()].map((i) => {
  const x = mix(x0, x1, i / n);
  return [x, fromTail ? te(Math.abs(x)) + back : le(Math.abs(x)) - back];
});
function words(pen, c, text, x, z, size, color, alpha = 1) {
  const [px, py] = c.at(x, z);
  pen.save();
  pen.translate(px, py);
  pen.font = `700 ${Math.round(size * c.m)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.globalAlpha = alpha;
  pen.fillStyle = color;
  pen.fillText(text, 0, 0);
  pen.restore();
}
// Fine weathering: streaks blown aft over the skin, the same every time.
function streaks(pen, c, color, count, alpha, seed) {
  pen.save();
  pen.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    const x = (hash(seed + i * 3) * 2 - 1) * TIP * 0.98;
    const z0 = le(Math.abs(x)) - hash(seed + i * 3 + 1) * chord(Math.abs(x)) * 0.9;
    const z1 = Math.max(te(Math.abs(x)) + 0.05, z0 - 0.4 - hash(seed + i * 3 + 2) * 2.2);
    pen.globalAlpha = alpha * (0.4 + hash(seed + i * 7));
    pen.lineWidth = Math.max(1, c.m * 0.012 * (1 + hash(seed + i * 5) * 3));
    trace(pen, c, [[x, z0], [x + 0.03, z1]], false);
    pen.stroke();
  }
  pen.restore();
}
// Soot, darkest at [x, z], fading over r metres, drawn out fore and aft by `stretch`.
function soot(pen, c, x, z, r, alpha, stretch = 1) {
  const [px, py] = c.at(x, z);
  pen.save();
  pen.translate(px, py);
  pen.scale(1, stretch);
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, r * c.m);
  g.addColorStop(0, `rgba(27, 23, 20, ${alpha})`);
  g.addColorStop(0.55, `rgba(27, 23, 20, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(27, 23, 20, 0)');
  pen.fillStyle = g;
  pen.fillRect(-r * c.m, -r * c.m, r * c.m * 2, r * c.m * 2);
  pen.restore();
}

// The plates of the back, darker and lighter, the access doors over the engines among them.
const DARK_PLATES = mirrored([
  [0.05, 0.5, 2.75, 1.6], [0.05, 0.55, 1.0, -0.3], [0.05, 0.6, -1.7, -3.0], [0.05, 0.7, -3.4, -5.0],
  [1.45, 2.15, -2.5, -4.1], [2.75, 3.45, -2.5, -4.1],
  [1.7, 2.45, 3.2, 1.7], [2.7, 3.6, 1.3, -0.3],
  [5.0, 5.9, 1.0, -0.3], [6.6, 7.4, -0.9, -2.0], [8.3, 8.9, -2.0, -2.8],
]);
const PALE_PLATES = mirrored([[4.2, 4.9, -1.4, -3.0], [6.0, 6.5, 0.3, -0.7], [0.08, 0.4, -5.4, -6.6], [3.9, 4.6, 2.2, 1.0]]);
const ELEVONS = [[4.6, 7.3], [7.5, 9.9]];          // the elevons along the outer trailing edge, [x0, x1]
const RIBS = [1.6, 2.45, 3.9, 5.4, 6.9, 8.4, 9.7];  // the wing's ribs, |x|
const UNDER_RIBS = [1.25, 2.45, 3.9, 5.4, 6.9, 8.4]; // and the belly's
const FRAMES = [2.8, 0.2, -1.4, -3.2, -5.2];        // the centre body's cross seams, z

// The drawn panel lines, each handed to `line` as [x, z] points: the leading edge's skin, the spars,
// the ribs, the elevons, the centre body's seams.
function panelLines(line) {
  for (const side of [-1, 1]) {
    line(spanwise(side * 1.25, side * TIP, 0.85));
    line(spanwise(side * 3.9, side * TIP, 1.25, true));
    for (const x of RIBS) line([[side * x, le(x) - 0.85], [side * x, te(x) + (x > 3.9 ? 1.25 : 0.1)]]);
    for (const [a, b] of ELEVONS) line([[side * a, te(a)], ...spanwise(side * a, side * b, 0.9, true, 6), [side * b, te(b)]]);
    line([[side * 0.62, 2.8], [side * 0.62, TAIL + 0.15]]);
    line([[side * 1.25, 6.0], [side * 1.25, CUT]]);
  }
  for (const z of FRAMES) line([[-1.25, z], [1.25, z]]);
}
// And the nose's, seen close from the seat: across it, down its middle, and round the avionics hatch.
function noseLines(line) {
  for (const z0 of [7.3, 6.6, 5.9]) {
    let reach = 0;
    while (le(reach + 0.02) >= z0) reach += 0.02;
    line([...Array(25).keys()].map((i) => [mix(-reach, reach, i / 24), z0 - 0.06 * (1 - ((i / 12) - 1) ** 2)]));
  }
  line([[0, 7.3], [0, 5.0]]);
  line(rect([-0.42, 0.42, 6.55, 5.95]), true);
}

// The belly's: the leading edge, the spars, the ribs, the nacelles' doors.
function underLines(line) {
  for (const side of [-1, 1]) {
    line(spanwise(side * 1.25, side * TIP, 0.7));
    line(spanwise(side * 3.9, side * TIP, 1.25, true));
    for (const x of UNDER_RIBS) line([[side * x, le(x) - 0.7], [side * x, te(x) + (x > 3.9 ? 1.25 : 0.1)]]);
    for (const xe of PIPES) line([[side * (xe - 0.4), NACELLE], [side * (xe - 0.4), CUT], [side * (xe + 0.4), CUT], [side * (xe + 0.4), NACELLE]]);
  }
}

// The skin's sheets of metal, between the drawn lines of the back or the belly: each from x0 out to
// x1 and from `fore` back to `aft` (z at an x), with `k` its own number. `cuts` are the cross seams
// of the columns down the middle, `bays` the ribs outside them, `edge` how deep the leading edge's
// skin is. The long bays between two ribs are laid in shorter sheets, their joints staggered from
// bay to bay (`joint`: a line of its own at its aft end). Both sides of the ship are laid alike.
function sheetsOf({ middle, cuts, joined, bays, edge }) {
  return [-1, 1].flatMap((side) => {
    const list = [];
    const sheet = (x0, x1, fore, aft, joint = false) => list.push({ side, x0, x1, fore, aft, joint, k: 1000 * (side + 2) + list.length });
    middle.slice(0, -1).forEach((x0, i) => {
      for (let n = 0; n < cuts.length - 1; n += 1) sheet(x0, middle[i + 1], (x) => Math.min(le(x), cuts[n]), (x) => Math.min(le(x), cuts[n + 1]), joined && n < cuts.length - 2);
    });
    bays.slice(0, -1).forEach((x0, i) => {
      const x1 = bays[i + 1];
      const [fore, aft] = [(x) => le(x) - edge, (x) => te(x) + (x0 >= 3.9 ? 1.25 : 0)];
      sheet(x0, x1, le, fore);
      const count = Math.max(1, Math.round((fore((x0 + x1) / 2) - aft((x0 + x1) / 2)) / 1.7));
      const at = (n) => (n <= 0 ? 0 : n >= count ? 1 : (n + (i % 2 ? 0.22 : -0.18)) / count);
      for (let n = 0; n < count; n += 1) sheet(x0, x1, (x) => mix(fore(x), aft(x), at(n)), (x) => mix(fore(x), aft(x), at(n + 1)), n < count - 1);
      if (x0 >= 3.9) sheet(x0, x1, aft, te);
    });
    return list;
  });
}
function eachSheet(pen, c, sheets, fill) {
  for (const s of sheets) {
    const xs = [0, 0.25, 0.5, 0.75, 1].map((t) => mix(s.x0, s.x1, t));
    trace(pen, c, [...xs.map((x) => [s.side * x, s.fore(x)]), ...xs.reverse().map((x) => [s.side * x, s.aft(x)])]);
    fill(s);
    pen.fill();
  }
}
const joints = (sheets, line) => sheets.filter((s) => s.joint).forEach(({ side, x0, x1, aft }) => line([[side * x0, aft(x0)], [side * x1, aft(x1)]]));
// Each sheet a shade lighter or darker than the next.
function toned(pen, c, sheets, depth) {
  eachSheet(pen, c, sheets, ({ k }) => {
    const tone = hash(k * 3 + 5) - 0.5;
    pen.globalAlpha = Math.abs(tone) * depth;
    pen.fillStyle = tone < 0 ? '#0B0F13' : '#AAB8C2';
  });
}
// Draws a panel line in the pen's own ink; on `metal`, as a dark joint between rubbed edges.
const liner = (pen, c, metal, [edge, rub, core] = [null, 0.6, 1.7]) => (points, close = false) => {
  trace(pen, c, points, close);
  if (!metal) {
    pen.stroke();
    return;
  }
  const [alpha, wide, color] = [pen.globalAlpha, pen.lineWidth, pen.strokeStyle];
  for (const [a, k, ink] of [[rub, 2.4, edge ?? color], [core, 0.9, '#10151A']]) {
    pen.globalAlpha = Math.min(1, alpha * a);
    pen.lineWidth = wide * k;
    pen.strokeStyle = ink;
    pen.stroke();
  }
  Object.assign(pen, { globalAlpha: alpha, lineWidth: wide, strokeStyle: color });
};

const SHEETS = sheetsOf({ middle: [0, 0.62, 1.25], cuts: [NOSE, 6.6, 5.9, ...FRAMES, TAIL], joined: false, bays: [1.25, ...RIBS, TIP], edge: 0.85 });
const UNDER_SHEETS = sheetsOf({ middle: [0, 1.25], cuts: [NOSE, 6.5, 4.4, 2.5, 0.6, -1.3, -3.2, -5.1, TAIL], joined: true, bays: [...UNDER_RIBS, TIP], edge: 0.7 });

// The back as it is painted. On `metal`, the skin for a page that lays photographed metal on it, its
// sheets are each a shade of their own and its lines dark joints with rubbed edges, where the plain
// one has pale lines alone.
function paintBack(pen, w, h, metal = false) {
  const c = chart(w, false);
  const line = liner(pen, c, metal);
  pen.fillStyle = PAL.hull;
  pen.fillRect(0, 0, w, h);
  // Sun-faded slate along the leading edge, softer further back.
  pen.save();
  pen.filter = `blur(${Math.round(c.m * 0.15)}px)`;
  for (const side of [-1, 1]) {
    for (const [depth, alpha] of [[1.5, 0.4], [0.7, 0.6]]) {
      const edge = spanwise(0, side * TIP, -0.05, false, 40);
      const back = edge.map(([x, z]) => [x, z - depth * (0.35 + 0.65 * clamp(chord(Math.abs(x)) / 8))]).reverse();
      trace(pen, c, [...edge, ...back]);
      pen.globalAlpha = alpha;
      pen.fillStyle = PAL.faded;
      pen.fill();
    }
  }
  // The pale patches on each wing's shoulder, a manta's.
  pen.filter = `blur(${Math.round(c.m * 0.22)}px)`;
  for (const side of [-1, 1]) {
    trace(pen, c, [[1.9, 3.4], [2.7, 4.3], [3.6, 3.9], [5.2, 2.2], [5.7, 1.1], [4.4, 0.9], [3.1, 1.7], [2.1, 2.5]].map(([x, z]) => [side * x, z]));
    pen.globalAlpha = metal ? 0.62 : 0.42;                              // the metal's sheets and shine take some of it away
    pen.fillStyle = PAL.patch;
    pen.fill();
  }
  pen.restore();
  if (metal) {
    toned(pen, c, SHEETS, 0.3);
    pen.globalAlpha = 0.35;
    pen.strokeStyle = PAL.line;
    pen.lineWidth = 1.1;
    joints(SHEETS, line);
  }
  // Plates.
  for (const [list, color, alpha] of [[DARK_PLATES, PAL.plate, 0.85], [PALE_PLATES, PAL.faded, 0.5]]) {
    for (const r of list) {
      trace(pen, c, rect(r));
      pen.globalAlpha = alpha;
      pen.fillStyle = color;
      pen.fill();
      pen.globalAlpha = 0.55;
      pen.strokeStyle = PAL.line;
      pen.lineWidth = 1.4;
      pen.stroke();
    }
  }
  pen.globalAlpha = 0.5;
  pen.strokeStyle = PAL.line;
  pen.lineWidth = 1.3;
  panelLines(line);
  // Rivet rows along the spars.
  pen.globalAlpha = 0.3;
  pen.fillStyle = PAL.line;
  for (const side of [-1, 1]) {
    for (const back of [0.95, 3.2]) {
      for (let x = 1.4; x < TIP - 0.2; x += 0.16) {
        const [px, py] = c.at(side * x, le(x) - back);
        pen.fillRect(px - 1, py - 1, 2, 2);
      }
    }
  }
  // Weathering: grime streaks aft, and soot round the bays and on the tail.
  streaks(pen, c, '#1E262C', 320, 0.12, 11);
  streaks(pen, c, PAL.faded, 120, 0.1, 71);
  for (const side of [-1, 1]) {
    for (const xe of PIPES) {
      soot(pen, c, side * xe, CUT + 0.15, 0.85, 0.55, 1.6);
      soot(pen, c, side * (xe + 0.65), CUT - 0.2, 0.5, 0.35, 1.4);
    }
    soot(pen, c, side * 1.05, TAIL + 0.35, 0.55, 0.45, 1.8);
    soot(pen, c, side * 4.0, te(4.0) + 0.3, 0.6, 0.35, 1.5);
  }
  // A fine mint line along the canopy's sill.
  pen.globalAlpha = 0.9;
  pen.strokeStyle = PAL.accent;
  pen.lineWidth = metal ? c.m * 0.029 : Math.max(2, c.m * 0.022);
  if (metal) pen.filter = 'blur(0.6px)';            // three pixels wide and soft at the edge, it climbs the hump's side without steps
  for (const side of [-1, 1]) {
    const line = [...Array(21).keys()].map((i) => {
      const z = mix(CANOPY.hinge[2] + 0.04, CANOPY.fore - 0.02, i / 20);
      return [side * (canopyHalf(z) + 0.06), z];
    });
    trace(pen, c, line, false);
    pen.stroke();
  }
  if (metal) pen.filter = 'none';
  // The nose, seen close from the seat: panel seams across it, the avionics hatch, the name.
  pen.globalAlpha = 0.7;
  pen.strokeStyle = PAL.line;
  pen.lineWidth = Math.max(1.5, c.m * 0.012);
  noseLines(line);
  words(pen, c, 'MANTA', 0, 7.0, 0.34, PAL.stencil, 0.85);   // big enough to read from above and from the walkway
  words(pen, c, 'AVIONICS', 0, 5.7, 0.1, PAL.stencil, 0.7);
  // The flush antenna strip along the spine.
  trace(pen, c, rect([-0.05, 0.05, 0.6, -0.95]));
  pen.fillStyle = '#1B2126';
  pen.fill();
  // The registration on both wings, the house mark ahead of it on the starboard, all a little worn.
  words(pen, c, 'MT-18', 5.9, -0.9, 1.05, PAL.stencil, 0.86);
  words(pen, c, 'MT-18', -5.9, -2.75, 0.85, PAL.stencil, 0.86);
  const [hx, hy] = c.at(-5.9, -0.6);
  const size = 1.5 * c.m;
  pen.save();
  pen.globalAlpha = 0.9;
  pen.translate(hx - size / 2, hy - size / 2);
  houseMark(pen, size, size);
  pen.restore();
  streaks(pen, c, PAL.hull, 90, 0.18, 131);
  pen.globalAlpha = 1;
}

// What the belly's plates are, a shade either side of its pale.
const UNDER_PLATES = [
  ...mirrored([[0.1, 0.9, 3.6, 1.2], [0.1, 0.9, 0.6, -2.2], [1.5, 2.2, -3.4, -5.6], [2.8, 3.5, -3.6, -5.6], [4.6, 5.6, 0.8, -1.2], [6.6, 7.5, -1.2, -2.6]]).map((r) => [r, '#ADB2B0']),
  ...mirrored([[1.2, 1.9, 2.6, 0.4], [5.8, 6.4, 1.4, 0.4], [8.0, 8.8, -1.6, -2.6]]).map((r) => [r, '#C6CAC8']),
];

// The shine and the relief of the back and the belly, from the same lines their pictures are drawn
// from. The two sides of the ship are alike in both, so only half of either is drawn and the other
// is its mirror (halved).
const TOP = { under: false, sheets: SHEETS, plates: [...DARK_PLATES, ...PALE_PLATES], rivets: true, lines: (line) => { panelLines(line); noseLines(line); } };
const UNDER = { under: true, sheets: UNDER_SHEETS, plates: UNDER_PLATES.map(([r]) => r), rivets: false, lines: underLines };
function halved(texture) {
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

// How each sheet shines: green its roughness, blue how much a metal it is (three's roughnessMap
// and metalnessMap), the joints dull with dirt, soot round the bays.
const paintShine = ({ under, sheets, plates, lines }) => (pen, w, h) => {
  const c = chart(w * 2, under);
  pen.fillStyle = 'rgb(255, 120, 70)';
  pen.fillRect(0, 0, w, h);
  eachSheet(pen, c, sheets, ({ k }) => {
    const [rough, metal] = [[SHEEN.rough, 7, 1], [SHEEN.metal, 5, 2]].map(([[low, high], a, b]) => Math.round(mix(low, high, hash((k % 1000) * a + b)) * 255));
    pen.fillStyle = `rgb(255, ${rough}, ${metal})`;
  });
  pen.fillStyle = 'rgb(255, 150, 70)';
  for (const r of plates) {
    trace(pen, c, rect(r));
    pen.fill();
  }
  const line = (points, close = false) => {
    trace(pen, c, points, close);
    pen.stroke();
  };
  pen.strokeStyle = 'rgb(255, 215, 30)';
  pen.lineWidth = Math.max(1, c.m * 0.03);
  lines(line);
  joints(sheets, line);
  for (const side of [-1, 1]) {
    for (const xe of PIPES) {
      const [px, py] = c.at(side * xe, CUT + 0.15);
      const dull = pen.createRadialGradient(px, py, 0, px, py, c.m * 1.1);
      dull.addColorStop(0, 'rgba(255, 225, 20, 0.9)');
      dull.addColorStop(1, 'rgba(255, 225, 20, 0)');
      pen.fillStyle = dull;
      pen.fillRect(px - c.m * 1.1, py - c.m * 1.1, c.m * 2.2, c.m * 2.2);
    }
  }
};
// The height, light raised and dark sunk: the plates standing a little proud, every drawn line a
// joint, the rivet rows heads.
const paintHeight = ({ under, sheets, plates, lines, rivets }) => (pen, w, h) => {
  const c = chart(w * 2, under);
  pen.fillStyle = '#808080';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9A9A9A';
  for (const r of plates) {
    trace(pen, c, rect(r));
    pen.fill();
  }
  const line = (points, close = false) => {
    trace(pen, c, points, close);
    for (const [wide, ink] of [[0.046, '#6E6E6E'], [0.023, '#404040']]) {
      pen.lineWidth = wide * c.m;
      pen.strokeStyle = ink;
      pen.stroke();
    }
  };
  lines(line);
  joints(sheets, line);
  for (const r of plates) line(rect(r), true);
  if (!rivets) return;
  pen.fillStyle = '#B4B4B4';
  for (const side of [-1, 1]) {
    for (const back of [0.95, 3.2]) {
      for (let x = 1.4; x < TIP - 0.2; x += 0.16) {
        const [px, py] = c.at(side * x, le(x) - back);
        pen.fillRect(px - 1, py - 1, 2, 2);
      }
    }
  }
};
// The relief as a normal map: paintHeight's, and every sheet set a degree or so off true, so that a
// light sliding over the hull breaks from one sheet to the next. Null where shipkit's relief gives none.
function reliefOf(skin, [w, h]) {
  const texture = relief(canvasTex(w, h, paintHeight(skin)).image, { strength: SHEEN.relief });
  if (!texture) return null;
  const pen = texture.image.getContext('2d');
  for (const [way, by] of [[1, 'lighter'], [-1, 'difference']]) {         // added where it leans one way, taken off where the other
    pen.globalCompositeOperation = by;
    eachSheet(pen, chart(w * 2, skin.under), skin.sheets, ({ k }) => { pen.fillStyle = `rgb(${[3, 4].map((n) => Math.max(0, Math.round((hash((k % 1000) * n + n) - 0.5) * 2 * SHEEN.lean) * way)).join()}, 0)`; });
  }
  return halved(texture);
}

function paintBelly(pen, w, h, metal = false) {
  const c = chart(w, true);
  const line = liner(pen, c, metal, ['#A9AFAD', 0.5, 1.25]);
  pen.fillStyle = PAL.under;
  pen.fillRect(0, 0, w, h);
  if (metal) {
    toned(pen, c, UNDER_SHEETS, 0.24);
    pen.globalAlpha = 0.45;
    pen.strokeStyle = PAL.lineUnder;
    pen.lineWidth = 0.8;
    joints(UNDER_SHEETS, line);
  }
  for (const [r, color] of UNDER_PLATES) {
    trace(pen, c, rect(r));
    pen.globalAlpha = 0.8;
    pen.fillStyle = color;
    pen.fill();
    pen.globalAlpha = 0.7;
    pen.strokeStyle = PAL.lineUnder;
    pen.lineWidth = 1;
    pen.stroke();
  }
  pen.globalAlpha = 0.65;
  pen.strokeStyle = PAL.lineUnder;
  pen.lineWidth = 1;
  underLines(line);
  // The gear's doors, shut, as they lie flush once the legs are folded away: the long nose door on
  // the centreline edged red at its front, and a door each side over the mains.
  pen.globalAlpha = 0.9;
  pen.lineWidth = 2;
  pen.strokeStyle = '#7C8280';
  trace(pen, c, rect([-0.32, 0.32, 6.5, 4.4]));
  pen.stroke();
  pen.strokeStyle = PAL.red;
  trace(pen, c, [[-0.32, 6.5], [0.32, 6.5]], false);
  pen.stroke();
  pen.strokeStyle = '#7C8280';
  for (const side of [-1, 1]) {
    trace(pen, c, rect([side * 2.75, side * 3.85, -1.55, -3.25]));
    pen.stroke();
  }
  // Grime: streaks over the whole belly and aft of the gear, soot behind the bays.
  streaks(pen, c, '#6E6A60', 260, 0.12, 211);
  pen.save();
  pen.strokeStyle = '#5E5A52';
  pen.lineWidth = c.m * 0.06;
  pen.globalAlpha = 0.12;
  for (const [x, z0, z1] of [[0, 4.3, 2.2], [-3.3, -3.3, -5.6], [3.3, -3.3, -5.6]]) {
    for (let k = -2; k <= 2; k += 1) {
      trace(pen, c, [[x + k * 0.12, z0], [x + k * 0.14, z1]], false);
      pen.stroke();
    }
  }
  pen.restore();
  for (const side of [-1, 1]) {
    for (const xe of PIPES) soot(pen, c, side * xe, CUT + 0.15, 0.8, 0.5, 1.6);
    soot(pen, c, side * 1.05, TAIL + 0.35, 0.5, 0.35, 1.8);
  }
  // The registration under the port wing.
  words(pen, c, 'MT-18', 5.9, -0.9, 1.05, metal ? '#0C1012' : PAL.ink, metal ? 1 : 0.82);
  pen.globalAlpha = 1;
}

// The stencils, each in its own cell of one sheet: [x, y, w, h] in pixels of SHEET.
const SHEET = [1024, 512];
const CELLS = {
  nostep: [0, 0, 256, 80],
  rescue: [256, 0, 256, 160],
  hatch: [512, 0, 256, 256],
  jack: [768, 0, 192, 96],
  danger: [0, 160, 384, 96],
  ports: [384, 160, 128, 64],
  ramp: [512, 256, 256, 96],
};
const cellUV = (name) => {
  const [x, y, w, h] = CELLS[name];
  return [x / SHEET[0], 1 - (y + h) / SHEET[1], (x + w) / SHEET[0], 1 - y / SHEET[1]];
};
function paintStencils(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const label = (text, x, y, size, color, weight = 700) => {
    pen.font = `${weight} ${size}px ${STENCIL}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = color;
    pen.fillText(text, x, y);
  };
  const shape = (points, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.closePath();
    pen.fill();
  };
  // NO STEP in a thin box.
  {
    const [x, y, cw, ch] = CELLS.nostep;
    pen.strokeStyle = PAL.stencil;
    pen.lineWidth = 3;
    pen.strokeRect(x + 6, y + 8, cw - 12, ch - 16);
    label('NO STEP', x + cw / 2, y + ch / 2 + 2, 44, PAL.stencil);
  }
  // RESCUE under a red arrow pointing up to the canopy, edged yellow, and how the canopy is opened.
  {
    const [x, y, cw] = CELLS.rescue;
    const cx = x + cw / 2;
    const arrow = (k, top) => [[cx, y + top], [cx + 70 * k, y + 46], [cx + 34 * k, y + 46], [cx + 34 * k, y + 96], [cx - 34 * k, y + 96], [cx - 34 * k, y + 46], [cx - 70 * k, y + 46]];
    shape(arrow(1, 4), '#E8C21E');
    shape(arrow(0.8, 14), PAL.red);
    label('RESCUE', cx, y + 112, 30, PAL.stencil);
    label('1. PUSH BUTTON TO OPEN DOOR', cx, y + 136, 16, PAL.stencil, 600);
    label('2. PULL HANDLE TO LIFT CANOPY', cx, y + 152, 16, PAL.stencil, 600);
  }
  // The fuel and service hatch: a plate, its hinge, two latches, FUEL and the grade.
  {
    const [x, y, cw, ch] = CELLS.hatch;
    pen.fillStyle = '#3C4A54';
    pen.fillRect(x + 10, y + 10, cw - 20, ch - 20);
    pen.strokeStyle = PAL.line;
    pen.lineWidth = 4;
    pen.strokeRect(x + 10, y + 10, cw - 20, ch - 20);
    pen.strokeStyle = '#1A2025';
    pen.lineWidth = 3;
    pen.strokeRect(x + 18, y + 18, cw - 36, ch - 36);
    pen.fillStyle = '#7C8A92';
    pen.fillRect(x + 22, y + 24, 14, ch - 48);
    for (const yy of [y + 60, y + ch - 76]) {
      pen.fillStyle = '#1A2025';
      pen.fillRect(x + cw - 64, yy, 36, 16);
      pen.fillStyle = PAL.stencil;
      pen.fillRect(x + cw - 60, yy + 5, 28, 6);
    }
    shape([[x + cw / 2, y + 56], [x + cw / 2 + 26, y + 100], [x + cw / 2 - 26, y + 100]], PAL.red);
    label('FUEL', x + cw / 2, y + 138, 50, PAL.stencil);
    label('JP-9 / SERVICE', x + cw / 2, y + 180, 22, PAL.stencil, 600);
  }
  // JACK POINT, dark on the pale belly, under a triangle.
  {
    const [x, y, cw] = CELLS.jack;
    shape([[x + cw / 2, y + 6], [x + cw / 2 + 24, y + 44], [x + cw / 2 - 24, y + 44]], PAL.ink);
    label('JACK POINT', x + cw / 2, y + 70, 30, PAL.ink);
  }
  // DANGER, JET INTAKE, in red behind each intake.
  {
    const [x, y, cw, ch] = CELLS.danger;
    pen.strokeStyle = PAL.red;
    pen.lineWidth = 5;
    pen.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
    label('DANGER', x + cw / 2, y + 34, 34, PAL.red);
    label('JET INTAKE: KEEP CLEAR', x + cw / 2, y + 68, 24, PAL.red, 600);
  }
  // Two static ports: chrome discs with their holes, ringed red.
  {
    const [x, y, cw, ch] = CELLS.ports;
    const disc = (cx, cy, r, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.fill();
    };
    for (const cx of [x + cw * 0.27, x + cw * 0.73]) {
      disc(cx, y + ch / 2, 27, PAL.red);
      disc(cx, y + ch / 2, 20, '#C9CED2');
      for (let k = 0; k < 6; k += 1) disc(cx + Math.cos((k / 6) * TAU) * 9, y + ch / 2 + Math.sin((k / 6) * TAU) * 9, 2.6, '#1A1E22');
    }
  }
  // CARGO RAMP and KEEP CLEAR on the beaver tail.
  {
    const [x, y, cw] = CELLS.ramp;
    label('CARGO RAMP', x + cw / 2, y + 30, 36, PAL.stencil);
    label('KEEP CLEAR WHEN LOWERING', x + cw / 2, y + 66, 20, PAL.stencil, 600);
  }
}

// The fine tubes of a jet pipe's bell, round it, and the heat on them: up the canvas from the
// mouth (TUBE_HEAT metres of it), a sooted lip, a bronze band and a blued one fading into the
// pipe's own dark steel.
const TUBE_HEAT = 1.1;                              // metres forward of the mouth the heat tint reaches

function paintTubes(pen, w, h) {
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i += 1) {
    const x = (i / 64) * w;
    pen.fillStyle = '#454A4F';
    pen.fillRect(x + 1, 0, w / 64 - 3, h);
    pen.fillStyle = '#15181B';
    pen.fillRect(x, 0, 1, h);
  }
  const heat = pen.createLinearGradient(0, h, 0, 0);                    // the mouth at the bottom
  heat.addColorStop(0, 'rgba(24,18,14,0.85)');
  heat.addColorStop(0.08, 'rgba(70,46,26,0.6)');
  heat.addColorStop(0.22, 'rgba(150,104,52,0.42)');
  heat.addColorStop(0.4, 'rgba(84,70,120,0.38)');
  heat.addColorStop(0.58, 'rgba(60,84,124,0.26)');
  heat.addColorStop(0.85, 'rgba(160,140,96,0.1)');
  heat.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = heat;
  pen.fillRect(0, 0, w, h);
}


// A worked plating for the model's own 'hull' and 'plate' faces (the tail's cut walls, rims and
// caps, the fairings), as the drawn back is worked: panels staggered row by row, each a little
// lighter or darker than the next, hairline seams a shade darker than the paint with a rivet row
// beside each, and faint streaks and stains. Tiles every PLATING metres through the model's uv.
const PLATING = 2;                                  // metres of skin to one tile of the plating

function paintPlating(hex, seed) {
  return (pen, w, h) => {
    const base = new THREE.Color(hex);
    const tone = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
    pen.fillStyle = hex;
    pen.fillRect(0, 0, w, h);
    const rows = 4;
    const tall = h / rows;
    let n = seed;
    const next = () => hash((n += 1));
    for (let r = 0; r < rows; r += 1) {
      const y = r * tall;
      let x = 0;
      const cuts = [0];
      while (x < w) {
        x = Math.min(w, x + w * (0.22 + next() * 0.2));
        if (w - x < w * 0.12) x = w;
        cuts.push(x);
      }
      for (let i = 0; i < cuts.length - 1; i += 1) {
        pen.fillStyle = tone(0.9 + next() * 0.22);                    // tone from panel to panel
        pen.fillRect(cuts[i], y, cuts[i + 1] - cuts[i], tall);
      }
      pen.fillStyle = tone(0.62);                                       // the seams, hairline
      pen.fillRect(0, y, w, 1.5);
      for (const c of cuts.slice(0, -1)) pen.fillRect(c, y, 1.5, tall);
      pen.fillStyle = tone(0.55);                                       // a rivet row beside each seam
      for (let u = 4; u < w; u += 9) pen.fillRect(u, y + 4, 1.6, 1.6);
      for (const c of cuts.slice(0, -1)) for (let v = y + 8; v < y + tall - 4; v += 9) pen.fillRect(c + 4, v, 1.6, 1.6);
    }
    for (let i = 0; i < 26; i += 1) {                                   // streaks and stains
      const [sx, sy, long, a] = [next() * w, next() * h, 30 + next() * 120, 0.05 + next() * 0.08];
      const fade = pen.createLinearGradient(sx, sy, sx, sy + long);
      fade.addColorStop(0, 'rgba(14,16,18,' + a.toFixed(3) + ')');
      fade.addColorStop(1, 'rgba(14,16,18,0)');
      pen.fillStyle = fade;
      pen.fillRect(sx, sy, 3 + next() * 8, long);
    }
    for (let i = 0; i < 10; i += 1) {
      const [sx, sy, r] = [next() * w, next() * h, 10 + next() * 30];
      const blot = pen.createRadialGradient(sx, sy, 0, sx, sy, r);
      blot.addColorStop(0, 'rgba(200,210,214,0.05)');
      blot.addColorStop(1, 'rgba(200,210,214,0)');
      pen.fillStyle = blot;
      pen.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
  };
}

// The plating as a lit material, tiled in metres; lit a little from within, as the bay's slate
// is, so the hangar's dark does not leave the tail's walls black.
function platingOf(hex, seed) {
  const material = drawn(paintPlating(hex, seed), [512, 512], { rough: 0.62, metal: 0.18, glow: hex === '#3C444A' ? 0.5 : 0.14 });
  material.map.wrapS = THREE.RepeatWrapping;
  material.map.wrapT = THREE.RepeatWrapping;
  material.map.repeat.set(1 / PLATING, 1 / PLATING);
  return material;
}

// The face of each engine deep in its pipe, drawn: the spinner, a ring of twisted blades and a
// faint ember round them, so the mouths read as engines and not as black discs.
function paintFan(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  pen.fillStyle = '#16191C';
  pen.fillRect(0, 0, w, h);
  const ember = pen.createRadialGradient(cx, cy, r * 0.8, cx, cy, r);
  ember.addColorStop(0, 'rgba(255,120,50,0)');
  ember.addColorStop(0.6, 'rgba(255,120,50,0.45)');
  ember.addColorStop(1, 'rgba(255,120,50,0.1)');
  pen.fillStyle = ember;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * TAU;
    pen.strokeStyle = i % 2 ? '#5D646A' : '#4A5157';
    pen.lineWidth = r * 0.07;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3);
    pen.quadraticCurveTo(cx + Math.cos(a + 0.2) * r * 0.6, cy + Math.sin(a + 0.2) * r * 0.6, cx + Math.cos(a + 0.42) * r * 0.82, cy + Math.sin(a + 0.42) * r * 0.82);
    pen.stroke();
  }
  pen.strokeStyle = '#2A2F33';
  pen.lineWidth = r * 0.04;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.84, 0, TAU);
  pen.stroke();
  const hub = pen.createRadialGradient(cx - r * 0.06, cy - r * 0.06, 0, cx, cy, r * 0.3);
  hub.addColorStop(0, '#9AA1A6');
  hub.addColorStop(1, '#3C4247');
  pen.fillStyle = hub;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.3, 0, TAU);
  pen.fill();
}

// The ramp's outer face, the beaver tail: the belly's pale grey, two plates a shade darker, the
// lettering in ink, hazard stripes along its foot, a little soot down its sides from the pipes
// beside it. It is lit from within (drawn() glow) so it reads mid-grey in the hangar's dark.
function paintTail(pen, w, h) {
  pen.fillStyle = '#AEB3B1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#7C8280';
  pen.lineWidth = 2;
  for (const [y, t] of [[0.06, 0.2], [0.5, 0.26]]) {
    pen.globalAlpha = 1;
    pen.fillStyle = '#A2A8A6';
    pen.fillRect(w * 0.1, h * y, w * 0.8, h * t);
    pen.globalAlpha = 0.8;
    pen.strokeRect(w * 0.1, h * y, w * 0.8, h * t);
  }
  pen.globalAlpha = 1;
  pen.fillStyle = PAL.ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `700 ${Math.round(w * 0.11)}px ${STENCIL}`;
  pen.fillText('CARGO RAMP', w / 2, h * 0.36);
  pen.font = `700 ${Math.round(w * 0.055)}px ${STENCIL}`;
  pen.fillText('KEEP CLEAR WHEN LOWERING', w / 2, h * 0.43);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = i % 2 ? '#141414' : '#E3B522';
    pen.beginPath();
    pen.moveTo((i / 12) * w, h);
    pen.lineTo(((i + 1) / 12) * w, h);
    pen.lineTo(((i + 1) / 12) * w + w / 24, h * 0.95);
    pen.lineTo((i / 12) * w + w / 24, h * 0.95);
    pen.closePath();
    pen.fill();
  }
  for (const x of [0, w]) {
    const g = pen.createLinearGradient(x, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(27, 23, 20, 0.4)');
    g.addColorStop(0.3, 'rgba(27, 23, 20, 0.1)');
    g.addColorStop(1, 'rgba(27, 23, 20, 0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  }
}
// The ramp's inner face: a tread plate with yellow edges.
function paintTread(pen, w, h) {
  pen.fillStyle = '#5C6266';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i += 1) {
    const y = ((i + 0.5) / 14) * h;
    pen.fillStyle = '#7A8186';
    pen.fillRect(w * 0.08, y - 3, w * 0.84, 6);
    pen.fillStyle = '#3E4447';
    pen.fillRect(w * 0.08, y + 3, w * 0.84, 2);
  }
  pen.fillStyle = CARGO.aisle;
  pen.fillRect(0, 0, w * 0.05, h);
  pen.fillRect(w * 0.95, 0, w * 0.05, h);
}

// The cockpit's panel and side consoles as seen through the canopy: [x, y, w, h] cells of a 512
// sheet, the panel on top, the consoles' tops below.
const DESK_CELLS = { panel: [0, 0, 512, 320], port: [0, 320, 512, 80], starboard: [0, 416, 512, 80] };
function paintDesk(pen, w, h) {
  pen.fillStyle = '#0E1114';
  pen.fillRect(0, 0, w, h);
  const [, , pw, ph] = DESK_CELLS.panel;
  pen.fillStyle = DESK.panelDark;
  pen.fillRect(0, 0, pw, ph);
  const screen = (x, y, sw, sh, tint) => {
    pen.fillStyle = '#1B1F22';
    pen.fillRect(x - 6, y - 6, sw + 12, sh + 12);
    pen.fillStyle = '#071012';
    pen.fillRect(x, y, sw, sh);
    pen.strokeStyle = tint;
    pen.globalAlpha = 0.85;
    pen.lineWidth = 2;
    for (let i = 1; i < 5; i += 1) {
      pen.beginPath();
      pen.moveTo(x + 8, y + (sh * i) / 5);
      pen.lineTo(x + 8 + (sw - 16) * (0.4 + 0.5 * hash(x + i)), y + (sh * i) / 5);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  };
  screen(196, 90, 120, 100, DESK.lit.green);
  screen(52, 100, 104, 86, DESK.lit.blue);
  screen(356, 100, 104, 86, DESK.lit.blue);
  for (const [x, y] of [[60, 236], [118, 236], [394, 236], [452, 236]]) {
    pen.fillStyle = '#1B1F22';
    pen.beginPath();
    pen.arc(x, y, 24, 0, TAU);
    pen.fill();
    pen.strokeStyle = DESK.letter;
    pen.lineWidth = 2;
    for (let k = 0; k < 10; k += 1) {
      const t = (k / 10) * TAU;
      pen.beginPath();
      pen.moveTo(x + Math.cos(t) * 17, y + Math.sin(t) * 17);
      pen.lineTo(x + Math.cos(t) * 22, y + Math.sin(t) * 22);
      pen.stroke();
    }
  }
  pen.fillStyle = DESK.lit.amber;
  pen.fillRect(232, 34, 48, 22);
  pen.fillStyle = DESK.yellow;
  pen.fillRect(196, 222, 120, 26);
  pen.fillStyle = '#141414';
  for (let i = 0; i < 6; i += 1) pen.fillRect(200 + i * 20, 222, 8, 26);
  pen.fillStyle = DESK.letter;
  pen.fillRect(24, 40, 10, 40);
  for (const [name, color] of [['port', DESK.lit.green], ['starboard', DESK.lit.red]]) {
    const [x, y, cw, ch] = DESK_CELLS[name];
    pen.fillStyle = DESK.panel;
    pen.fillRect(x, y, cw, ch);
    for (let i = 0; i < 14; i += 1) {
      pen.fillStyle = i % 4 === 0 ? color : DESK.letter;
      pen.fillRect(x + 20 + i * 34, y + 16 + (i % 2) * 26, 10, 14);
    }
  }
}

// The hold's forward bulkhead seen at the end of it: the outer airlock hatch and the strip lamp.
function paintBulkhead(pen, w, h) {
  pen.fillStyle = CARGO.frame;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = CARGO.quilt;
  pen.fillRect(w * 0.04, h * 0.12, w * 0.92, h * 0.86);
  pen.fillStyle = '#FFF1D6';
  pen.fillRect(w * 0.1, h * 0.03, w * 0.8, h * 0.05);
  const r = w * 0.19;
  for (const [grow, color] of [[6, '#C9B23A'], [0, '#E4E7E4']]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(w / 2, h * 0.36, r + grow, Math.PI, 0);
    pen.lineTo(w / 2 + r + grow, h);
    pen.lineTo(w / 2 - r - grow, h);
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#20272C';
  pen.beginPath();
  pen.arc(w / 2, h * 0.42, r * 0.28, 0, TAU);
  pen.fill();
}

// Every lamp's glow in one draw call: soft additive points, each in its colour at its strength.
function glowPoints(parent, list) {
  const map = canvasTex(64, 64, (pen) => {
    const r = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, 64, 64);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([, x, y, z]) => [x, y, z]), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(([color, , , , k]) => new THREE.Color(color).multiplyScalar(k * 1.1).toArray()), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    map, size: 0.62, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
  }));
  points.name = 'lamp glows';
  points.frustumCulled = false;
  parent.add(points);
}

// A material drawn on a canvas, mapped by the uvs of what it covers: lit, or (lit false) drawn as it
// is; a decal is laid over the skin without fighting it.
function drawn(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  if (o.lit === false) return new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const material = std('#FFFFFF', { rough: o.rough ?? 0.62, metal: o.metal ?? 0.18, flat: false });
  material.map = map;
  if (o.glow) {                                     // a fill from below, as the deck's bounce lights a pale belly
    material.emissive = new THREE.Color('#FFFFFF');
    material.emissiveMap = map;
    material.emissiveIntensity = o.glow;
  }
  if (o.decal) {
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -4;
    material.polygonOffsetUnits = -4;
  }
  return material;
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const metal = wearable();
  const paint = {
    back: metal ? enamel() : drawn(paintBack, [2048, 1536]),
    belly: metal ? enamel() : drawn(paintBelly, [1024, 768], { rough: 0.7, metal: 0.1, glow: 0.2 }),
    stencils: drawn(paintStencils, SHEET, { rough: 0.7, decal: true }),
    tubes: drawn(paintTubes, [512, 256], { rough: 0.45, metal: 0.6 }),
    tail: metal ? enamel() : drawn(paintTail, [512, 576], { rough: 0.8, metal: 0.05, glow: 0.38 }),
    tread: drawn(paintTread, [128, 256], { rough: 0.8, metal: 0.25 }),
  };
  const lamp = (color, bright = 1) => {
    const material = basic(color, { fog: false });
    material.color.multiplyScalar(bright);                              // past full where the page tone-maps it: a lit lens, not a red bead
    return material;
  };
  const seam = (hex) => '#' + new THREE.Color(hex).multiplyScalar(0.6).getHexString();

  // The hull as Blender models it (blender/ beside this file), each of its paints by name: the
  // drawn back and belly, tail, tread and tubes of the code-built hull laid on its skin, the
  // ship's own slate, plates and trim, and the kit's colours for the rest.
  const made = hull(g, BYTES, {
    back: paint.back,
    belly: paint.belly,
    tail: paint.tail,
    tread: paint.tread,
    pipe: paint.tubes,
    door: doorFace(),
    hull: metal ? enamel() : platingOf(PAL.hull, 11),
    plate: metal ? enamel() : platingOf(PAL.plate, 37),
    dark: m.dark,
    accent: m.accent,
    seam: { color: seam(PAL.hull), rough: 0.7 },
    seam_under: { color: seam(PAL.under), rough: 0.75 },
    bay: platingOf('#3C444A', 53),                                           // the tail's cut walls: a worked slate, lit a little from within
    hoop: { color: '#C3C8CA', rough: 0.6, metal: 0.12 },
    metal: { color: '#C8CDD0', kind: 'metal', rough: 0.5 },
    chrome: { color: '#D6DADC', kind: 'metal', rough: 0.25 },
    tyre: { color: '#18191A', kind: 'dark', rough: 0.9 },
    bay_lining: { color: '#C9CDC8', rough: 0.75, metal: 0.1 },
    red: { color: PAL.red, rough: 0.6, metal: 0.05 },
    frame: { color: PAL.frame, rough: FRAME_ROUGH, metal: 0.55, mirror: 0.8, glow: 0 },
    frame_in: { color: PAL.frameIn, rough: 0.7, metal: 0.05 },
    seal: { color: '#5A6971', rough: 0.5, metal: 0.25 },
    chock: { color: '#E3B522', rough: 0.8, metal: 0 },
    glass: std('#0C1317', { rough: 0.12, metal: 0.7 }),
    canopy_glass: { kind: 'glass', clear: true, color: '#1B2B2D', opacity: 0.3, rough: 0.05, mirror: 0.6 },
    lamp_port: lamp(LAMPS.port.color, 1.7),
    lamp_starboard: lamp(LAMPS.starboard.color, 1.7),
    lamp_white: lamp(LAMPS.tail.color),
  });
  if (metal) Object.assign(paint, skinned(made));
  charted(made, paint);
  glazed(made);
  framed(made);
  litTips(made);
  fans(g);

  // MT-18 on both faces of each fin (frames 07, 10), read from either side, and the lamps' glows:
  // the tip lamps in their fairings, the red beacons on the spine.
  const letters = bin();
  const glows = [];                                 // the lamps' glows, one draw call in all
  const FIN = { root: [TIP_LE - 0.25, TIP_TE + 0.1], tip: [TIP_LE - 1.05, TIP_TE + 0.2], tall: 1.0, cant: 0.26, thick: [0.09, 0.04] };
  for (const [side, light] of [[1, LAMPS.port], [-1, LAMPS.starboard]]) {
    const fy = (topY(side * (TIP - EDGE), -2.1) + bottomY(side * (TIP - EDGE), -2.1)) / 2;
    const fx = side * (TIP - 0.02);
    const upward = [-side * Math.sin(FIN.cant), Math.cos(FIN.cant), 0];
    const across = [Math.cos(FIN.cant), side * Math.sin(FIN.cant), 0];
    for (const face of [1, -1]) {
      const at = (k, z) => {
        const half = mix(FIN.thick[0], FIN.thick[1], k) / 2 + 0.004;
        return [fx + upward[0] * FIN.tall * k + across[0] * face * half, fy + 0.07 + upward[1] * FIN.tall * k + across[1] * face * half, z];
      };
      const [k0, k1, za, zb] = [0.12, 0.4, -1.98, -2.84];
      const out = across.map((v) => v * face);
      const readsAft = face * side > 0;                                   // the outer face of the port fin reads with the nose on the right
      const u = (z) => (readsAft ? (za - z) / (za - zb) : (z - zb) / (za - zb));
      quad(letters, [at(k0, za), at(k0, zb), at(k1, zb), at(k1, za)], out, [[u(za), 0], [u(zb), 0], [u(zb), 1], [u(za), 1]]);
    }
    glows.push([light.color, side * (TIP + 0.07), light.at[1] - 0.01, light.at[2], 1]);
  }
  const finMark = new THREE.MeshStandardMaterial({ map: canvasTex(512, 160, (pen, w, hh) => {
    pen.clearRect(0, 0, w, hh);
    pen.fillStyle = PAL.stencil;
    pen.font = `700 ${Math.round(hh * 0.8)}px ${STENCIL}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('MT-18', w / 2, hh / 2 + 4);
  }), transparent: true, alphaTest: 0.4, roughness: 0.7, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mesh(g, letters, finMark, 'fin lettering');
  for (const [x, y, z] of LAMPS.beacons) glows.push(['#FF3B2F', x, y + 0.08, z, 0.55]);
  glowPoints(g, glows);

  // The stencils and fittings laid on the skin: RESCUE under each canopy rail, NO STEP on the
  // nacelles and the outer wings, DANGER behind each intake, the fuel hatch on the port root, the
  // static ports on the nose, JACK POINT under the belly.
  const marks = bin();
  const [up, fore, aft] = [[0, 1, 0], [0, 0, 1], [0, 0, -1]];
  onto(marks, -1.2, 3.95, 0.42, 0.26, up, cellUV('rescue'), { nv: 2 });
  onto(marks, 1.2, 4.35, 0.42, 0.26, up, cellUV('rescue'), { nv: 2 });
  for (const side of [-1, 1]) {
    for (const [x, z] of [[2.45, -5.2], [6.3, -3.3], [8.6, -3.25]]) onto(marks, side * x, z, 0.64, 0.2, fore, cellUV('nostep'));
    onto(marks, side * SPLIT, le(SPLIT) - 0.62, 0.8, 0.2, aft, cellUV('danger'));
    onto(marks, side * 0.98, 6.62, 0.26, 0.13, up, cellUV('ports'), { nu: 1 });
    onto(marks, side * 3.3, -1.25, 0.4, 0.2, fore, cellUV('jack'), { under: true });
  }
  onto(marks, ...FUEL, 0.6, 0.6, fore, cellUV('hatch'), { nv: 2 });
  onto(marks, 0, 4.55, 0.4, 0.2, fore, cellUV('jack'), { under: true });
  mesh(g, marks, paint.stencils, 'stencils');

  // The ramp is the model's, shut; the tail lamp's glow hangs on it, just aft of the lamp.
  const ramp = made.nodes.ramp;
  glow(ramp, LAMPS.tail.color, 0.6, 0, LAMPS.tail.at[1] - RAMP.hinge[1], LAMPS.tail.at[2] - 0.03 - RAMP.hinge[2], 0.8);

  // What is seen from outside of the cockpit well and the hold, put away while the owner is in the
  // rooms (manta.js): the well under the canopy, its seat, panel and consoles; the hold's ribbed
  // inside through the ramp's opening.
  const well = new THREE.Group();
  well.name = 'well';
  g.add(well);
  buildWell(well);
  return { ramp, well, made };
}

// The model's uvs are in metres; the drawn paints want their own charts. The back and belly by
// where each point falls on the planform, as the code-built skin had them; the beaver tail and the
// ramp's tread across the leaf and up it from the hinge; the jet pipes' tubes round each pipe.
function charted(made, paint) {
  made.root.updateMatrixWorld(true);
  const into = new THREE.Matrix4().copy(made.root.matrixWorld).invert();
  const p = new THREE.Vector3();
  const each = (material, fn) => made.root.traverse((child) => {
    if (!child.isMesh || child.material !== material) return;
    const position = child.geometry.attributes.position;
    const uv = child.geometry.attributes.uv;
    const local = new THREE.Matrix4().multiplyMatrices(into, child.matrixWorld);
    const box = new THREE.Box3().setFromBufferAttribute(position);
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      uv.setXY(i, ...fn(p.clone().applyMatrix4(local), p, box));
    }
    uv.needsUpdate = true;
  });
  const v = (z) => (z - TAIL) / (NOSE - TAIL);
  each(paint.back, (w) => [(TIP - w.x) / (2 * TIP), v(w.z)]);
  each(paint.belly, (w) => [(w.x + TIP) / (2 * TIP), v(w.z)]);
  const up = (q) => Math.max(0, q.y) / Math.cos(RAMP.shut) / RAMP.long;  // along the leaf from its hinge
  each(paint.tail, (w, q, box) => [(box.max.x - q.x) / (box.max.x - box.min.x), up(q)]);
  each(paint.tread, (w, q, box) => [(q.x - box.min.x) / (box.max.x - box.min.x), up(q)]);
  each(paint.tubes, (w, q) => {
    const [x, y] = ENGINES.map(({ at }) => at).reduce((best, at) => (Math.hypot(at[0] - w.x, at[1] - w.y) < Math.hypot(best[0] - w.x, best[1] - w.y) ? at : best));
    return [Math.atan2(w.y - y, w.x - x) / TAU + 0.5, Math.min(1, Math.max(0, (w.z - (TAIL - 0.12)) / TUBE_HEAT))];
  });
}

// The canopy's glass drawn on its outer face only: the model's sheet has two, and two tinted
// layers read milky where one reads dark and clear.
function glazed(made) {
  made.nodes.canopy.traverse((child) => {
    if (child.isMesh && child.material.userData.kind === 'glass') child.material.side = THREE.FrontSide;
  });
}

// The skin as painted metal: the drawn back, belly and tail, and the drawn plating of the hull's
// rims, walls and fairings beside them, kept as they are drawn, with weathered sheet metal
// photographed over them (its streaks and stains run fore and aft, 3 m to a repeat, so they are
// read from the deck), the hangar mirrored in the paint and no glow of their own. wear multiplies
// what a material is already drawn with, so every marking stays. Where wear lays nothing (the
// lowest graphics level, and node) the plain drawn skins are used instead.
const SHEEN = { rough: [0.29, 0.56], metal: [0.15, 0.36], lean: 3, relief: 1.1 };
const SHEET_METAL = { ship: 'hangar', ahead: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C', spread: 0.08, fill: 0.6, set: 'panels', setScale: 3.2, setStrength: [0.2, 0, 0.2], scale: 0.5, grime: 0.25, chips: 0, relief: 0.15 };
const FROM_BELOW = { ...SHEET_METAL, fill: 11, setStrength: [0.2, 0, 0.3] }; // what faces the deck takes the light the deck throws back
const SKINS = ['back', 'belly', 'tail', 'hull', 'plate'];
const wearable = () => !!wear(new THREE.MeshStandardMaterial(), SHEET_METAL).userData.wear;
const enamel = () => ({ color: '#FFFFFF', rough: 0.43, metal: 0.24, mirror: 0.8, glow: 0, wear: 'none' });   // hullglb.js hands it the hangar to mirror

// Dresses the model's skins, made from enamel(): gives back { back, belly, tail, hull, plate }. The
// maps' sizes are what the whole skin costs to hold: about 40 MB with their smaller copies.
function skinned(made) {
  const plain = { hull: platingOf(PAL.hull, 11), plate: platingOf(PAL.plate, 37) };
  const skins = {};
  made.root.traverse((child) => {
    const { paint: name, node } = child.userData.surface ?? {};
    if (!SKINS.includes(name)) return;
    if (plain[name] && node !== 'body') child.material = plain[name];   // the legs' and the ramp's own small pieces keep the plain paint
    else skins[name] = child.material;
  });
  const { back, belly, tail } = skins;
  back.map = canvasTex(2048, 1536, (pen, w, h) => paintBack(pen, w, h, true));
  belly.map = canvasTex(1280, 960, (pen) => {
    pen.scale(1.25, 1.25);
    paintBelly(pen, 1024, 768, true);
  });
  tail.map = canvasTex(512, 576, paintTail);
  for (const name of ['hull', 'plate']) skins[name].map = plain[name].map;
  for (const [material, skin, size] of [[back, TOP, [768, 1152]], [belly, UNDER, [640, 960]]]) {
    const shine = halved(canvasTex(512, 768, paintShine(skin)));
    Object.assign(material, { roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1, normalMap: reliefOf(skin, size) });
  }
  for (const [name, material] of Object.entries(skins)) {
    const below = name === 'belly' || name === 'tail';
    material.vertexColors = false;                                      // the drawn skins carry their own shade
    material.color.setScalar(below ? 1.35 : 0.85);                      // the slate a little deeper under what it mirrors, the pale underside kept the paler
    wear(material, below ? FROM_BELOW : SHEET_METAL);
  }
  return skins;
}

// The canopy's frame and the collar round the windscreen's foot in dark enamel over steel: a
// photographed scuffed steel laid on the paint in place of the drawn specks, worn through to the
// metal here and there, under the hangar's own fill of light. At the lowest graphics level, and
// under node, the plain paint is left.
const FRAME_ROUGH = 0.45;
const ENAMEL = { ship: 'hangar', ahead: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C', spread: 0.2, fill: 1.5, set: 'steel', setScale: 0.45, setStrength: [1, 0.8, 1.2], scale: 1.4, grime: 0.35, chips: 0.012, relief: 0.2 };

function framed(made) {
  made.root.traverse((child) => {
    if (child.userData.surface?.paint !== 'frame') return;
    const { material } = child;
    if (material.userData.wear || !wear(material, ENAMEL).userData.wear) return;
    Object.assign(material, { map: null, roughnessMap: null, roughness: FRAME_ROUGH });   // the drawn wear comes off it
    material.userData.worn = false;
  });
}

// The wing-tip lamps' lenses half as big again as the model has them, so the lit lens reads
// from the side as the code-built tip lamp's did; the spine's beacons are left as they are.
function litTips(made) {
  made.root.traverse((child) => {
    if (!child.isMesh || child.material.userData.kind !== 'lamp') return;
    const tips = [];
    const position = child.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) if (Math.abs(position.getX(i)) > TIP - 1) tips.push(i);
    if (!tips.length) return;
    child.geometry = child.geometry.clone();                            // the model's geometry is shared between copies
    const moved = child.geometry.attributes.position;
    for (const side of [-1, 1]) {
      const mine = tips.filter((i) => Math.sign(moved.getX(i)) === side);
      if (!mine.length) continue;
      const c = mine.reduce((sum, i) => sum.add(new THREE.Vector3().fromBufferAttribute(moved, i)), new THREE.Vector3()).divideScalar(mine.length);
      for (const i of mine) moved.setXYZ(i, c.x + (moved.getX(i) - c.x) * 1.5, c.y + (moved.getY(i) - c.y) * 1.5, c.z + (moved.getZ(i) - c.z) * 1.5);
    }
    moved.needsUpdate = true;
    child.geometry.computeBoundingSphere();
  });
}

// Each engine's face deep in its pipe (FAN_DEPTH behind the mouth, where the liner is FAN_R
// round), drawn as it is, facing aft.
const FAN_DEPTH = 0.76;                             // metres in from the mouth
const FAN_R = 0.31;                                 // the face's radius, just inside the liner's

function fans(g) {
  const face = new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, paintFan) });
  const disc = new THREE.CircleGeometry(FAN_R, 32);
  for (const { at } of ENGINES) {
    const fan = new THREE.Mesh(disc, face);
    fan.name = 'engine face';
    fan.position.set(at[0], at[1], at[2] + FAN_DEPTH);
    fan.rotation.y = Math.PI;
    g.add(fan);
  }
}

// The cockpit well and the hold, as seen from outside.
function buildWell(well) {
  const lining = std('#3B4A47', { rough: 0.8, metal: 0.1 });
  const [wx0, wx1] = COCKPIT.well.x;
  const [, wz1] = COCKPIT.well.z;
  const back = SILL;
  // The well's walls from its floor up to the canopy's edge, the back wall, the floor, the side
  // consoles at hip height.
  const walls = bin();
  const zs = [back, 3.6, 4.2, 4.8, COCKPIT.panel.z, 5.7, 6.1, CANOPY.fore - 0.02];
  const edge = (side, z) => [side * canopyHalf(z), topY(side * canopyHalf(z), z) - 0.004, z];
  for (const side of [-1, 1]) {
    for (let i = 0; i < zs.length - 1; i += 1) quad(walls, [[side * wx1, WELL, zs[i]], [side * wx1, WELL, zs[i + 1]], edge(side, zs[i + 1]), edge(side, zs[i])], [-side, 0, 0]);
  }
  const rear = [-1, -0.5, 0, 0.5, 1].map((u) => [u * canopyHalf(back), topY(u * canopyHalf(back), back) - 0.004, back]);
  for (let i = 0; i < rear.length - 1; i += 1) quad(walls, [[rear[i][0] * 0.86, WELL, back], [rear[i + 1][0] * 0.86, WELL, back], rear[i + 1], rear[i]], [0, 0, 1]);
  quad(walls, [[wx0, WELL, back], [wx1, WELL, back], [wx1, WELL, wz1], [wx0, WELL, wz1]], [0, 1, 0]);
  for (const side of [-1, 1]) cube(walls, wx1 - COCKPIT.console.x[0], STEP_Y - WELL, 1.7, (side * (wx1 + COCKPIT.console.x[0])) / 2, (STEP_Y + WELL) / 2, 4.3, ['-v', side > 0 ? '+u' : '-u', '+w']);
  mesh(well, walls, lining);
  // The panel's face and the consoles' tops, drawn; the glare shield and its hood over the panel.
  const faces = bin();
  const cell = (name) => {
    const [x, y, w, h] = DESK_CELLS[name];
    return [[x / 512, 1 - (y + h) / 512], [(x + w) / 512, 1 - (y + h) / 512], [(x + w) / 512, 1 - y / 512], [x / 512, 1 - y / 512]];
  };
  const pz = COCKPIT.panel.z;
  const top = COCKPIT.panel.top;
  quad(faces, [[0.74, WELL + 0.1, pz + 0.02], [-0.74, WELL + 0.1, pz + 0.02], [-0.74, top, pz - 0.08], [0.74, top, pz - 0.08]], [0, 0, -1], cell('panel'));
  for (const [side, name] of [[1, 'port'], [-1, 'starboard']]) {
    const [x0, x1] = [side * COCKPIT.console.x[0], side * wx1];
    quad(faces, [[x0, STEP_Y + 0.002, 5.15], [x0, STEP_Y + 0.002, 3.45], [x1, STEP_Y + 0.002, 3.45], [x1, STEP_Y + 0.002, 5.15]], [0, 1, 0], cell(name));
  }
  mesh(well, faces, drawn(paintDesk, [512, 512], { lit: false }));
  const coaming = bin();
  const foot = (x) => [x, topY(x, CANOPY.fore - 0.06) - 0.01, CANOPY.fore - 0.06];
  quad(coaming, [[-0.78, top, pz - 0.1], [0.78, top, pz - 0.1], foot(0.46), foot(-0.46)], [0, 1, 0]);
  cube(coaming, 1.62, 0.05, 0.16, 0, top + 0.02, pz - 0.12);
  mesh(well, coaming, std(DESK.shield, { rough: 0.9, metal: 0 }));
  // The seat: its pan, its back raked aft, the headbox, the side rails, the harness and the yellow
  // handle over it; the stick between the knees.
  const sz = COCKPIT.seat[1];
  const cushion = bin();
  const frame = bin();
  const straps = bin();
  const handle = bin();
  const rake = 0.22;
  const raked = [[1, 0, 0], [0, Math.cos(rake), -Math.sin(rake)], [0, Math.sin(rake), Math.cos(rake)]];
  cube(cushion, 0.5, 0.12, 0.5, 0, SEAT_PAN - 0.06, sz + 0.02);
  block(cushion, [0, SEAT_PAN + 0.45, sz - 0.3], raked, [0.25, 0.45, 0.07]);
  block(frame, [0, SEAT_PAN + 1.02, sz - 0.46], raked, [0.18, 0.15, 0.11]);
  for (const side of [-1, 1]) {
    block(frame, [side * 0.29, SEAT_PAN + 0.4, sz - 0.25], raked, [0.03, 0.55, 0.06]);
    bar(straps, [side * 0.1, SEAT_PAN + 0.82, sz - 0.32], [side * 0.06, SEAT_PAN + 0.12, sz - 0.12], 0.05, 0.012);
  }
  bar(handle, [-0.08, SEAT_PAN + 1.2, sz - 0.4], [0.08, SEAT_PAN + 1.2, sz - 0.4], 0.035, 0.03);
  rod(frame, [0, WELL + 0.1, 4.78], [0, STEP_Y + 0.18, 4.74], 0.02, 6);
  cube(frame, 0.05, 0.12, 0.06, 0, STEP_Y + 0.24, 4.74);
  mesh(well, cushion, std(DESK.seat, { rough: 0.85, metal: 0 }));
  mesh(well, frame, std('#2B3238', { rough: 0.7, metal: 0.2 }));
  mesh(well, straps, std(DESK.harness, { rough: 0.9, metal: 0 }));
  mesh(well, handle, std(DESK.yellow, { rough: 0.55, metal: 0.05 }));

  // The hold through the ramp's opening: its deck, walls and roof facing in, hoop frames along it,
  // roller tracks, and the forward bulkhead at its far end with the airlock hatch and a strip lamp.
  const hold = bin();
  const ribs = bin();
  const [hx, hz0, hz1] = [RAMP.half + 0.02, FACE_Z + 0.01, HOLD.z[1]];
  quad(hold, [[-hx, DECK, RAMP.hinge[2]], [hx, DECK, RAMP.hinge[2]], [hx, DECK, hz1], [-hx, DECK, hz1]], [0, 1, 0]);
  quad(hold, [[-hx, HOLD.roof, hz0], [hx, HOLD.roof, hz0], [hx, HOLD.roof, hz1], [-hx, HOLD.roof, hz1]], [0, -1, 0]);
  for (const side of [-1, 1]) quad(hold, [[side * hx, DECK, hz0], [side * hx, DECK, hz1], [side * hx, HOLD.roof, hz1], [side * hx, HOLD.roof, hz0]], [-side, 0, 0]);
  for (let z = RAMP.hinge[2] + 0.45; z < hz1 - 0.2; z += 0.6) {
    for (const side of [-1, 1]) quad(ribs, [[side * (hx - 0.03), DECK, z - 0.04], [side * (hx - 0.03), DECK, z + 0.04], [side * (hx - 0.03), HOLD.roof, z + 0.04], [side * (hx - 0.03), HOLD.roof, z - 0.04]], [-side, 0, 0]);
    quad(ribs, [[-hx, HOLD.roof - 0.03, z - 0.04], [hx, HOLD.roof - 0.03, z - 0.04], [hx, HOLD.roof - 0.03, z + 0.04], [-hx, HOLD.roof - 0.03, z + 0.04]], [0, -1, 0]);
  }
  for (const x of [-0.6, 0.6]) quad(ribs, [[x - 0.05, DECK + 0.01, RAMP.hinge[2]], [x + 0.05, DECK + 0.01, RAMP.hinge[2]], [x + 0.05, DECK + 0.01, hz1], [x - 0.05, DECK + 0.01, hz1]], [0, 1, 0]);
  mesh(well, hold, std('#4A5156', { rough: 0.85, metal: 0.1 }));
  mesh(well, ribs, std(CARGO.frame, { rough: 0.6, metal: 0.35 }));
  const far = bin();
  quad(far, [[hx, DECK, hz1 - 0.01], [-hx, DECK, hz1 - 0.01], [-hx, HOLD.roof, hz1 - 0.01], [hx, HOLD.roof, hz1 - 0.01]], [0, 0, -1]);
  mesh(well, far, drawn(paintBulkhead, [256, 224], { lit: false }));
}

// The ramp to `k`, 0 shut to 1 down.
export function rampTo(parts, k) {
  if (parts?.ramp) parts.ramp.rotation.x = rampTurn(k) - RAMP.shut;  // the model's ramp is shut with no turn
}
