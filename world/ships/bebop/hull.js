// The Bebop's hull: a converted interplanetary fishing trawler, modelled on the Bebop (Cowboy Bebop).
// Nose toward +z, +x is port (the left, facing the nose), the hangar deck at y = 0. Every measurement
// is read from plan.js beside this file; design.md in the ship's working folder says which frames of
// the series each is read from.
//
// Forward, the long bow under the lilac planking of the flight deck: a blunt rounded bow face, a
// raised chevron and a dark ball turret in its collar on each flank, a row of grille slots low down,
// a low solid bulwark round the planking. Behind it the head, a broad low pale-sand arch with the
// roll-up hangar gate in its face, the faceted glass bay of the bridge at its crown under a pointed
// hood with two blue windows, BeBop brushed in red on its flanks with the yellow serial after it.
// Amidships the purple-grey ribbed drum; aft, the narrow aft hull with its pale channel along the
// top, the two light-grey deck cranes over it, a fan nacelle on each side with its bell mouth facing
// forward, and across the stern the engine bar with its four nozzles in six-sided housings and the
// four raked fins with their red tip lamps. Tan to brown plate all over, streaked and panelled.
//
// She has no legs: she sits on padded cradles under her belly, and a dock stair stands on the berth
// beside her port bow up to the flight deck; both are ground equipment and stay behind when she
// flies. Every surface round the bridge faces outward only, so from the helm (the room's windows show
// what the eye would see through the hull there) nothing of the head lies between the eye and the
// panes; through them the flight deck and the bow are seen.
import { THREE, std, basic, ball, glow, canvasTex, text } from '../../../storyboard/rig.js';
import { BURN } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';
import {
  PROW, STERN, DECK, KEEL, FACE_Z, DECK_END, BEAM, DECK_HALF, BULWARK, deckHalf, beamAt, ARCH, archHalf, HEAD,
  GATE, SILL, HOOD, DRUM, AFT, BAR, NOZZLES, FINS, NACELLES, CRANES, TURRETS, DOCK, dockY, CRADLES, THRESHOLD,
  HULL_PANES, PANES, BAY, GROW, PORCH, toShip, squash,
} from './plan.js';
import { bin, quad, block, rod, pipe, mesh, ring, spokes, hash, unit, COLOURS } from './kit.js';

// hangar.js and the walks read the gate, the face and the deck from here.
export { GATE, FACE_Z, DECK, SILL };

const TAU = Math.PI * 2;
const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
const BRUSH = '"Noteworthy", "Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive';

// Warm tan to brown plate, the head paler sand, as the series' lit stills have her (frames 04, 05,
// 06, 09, 10, 41); ACCENT is the red of the BeBop script.
export const PAINT = { hull: '#8E7A5E', plate: '#6C5C47', dark: '#2B2520', rough: 0.82, metal: 0.05 };
export const ACCENT = '#C2302A';
const SHADE = {
  head: '#B9A783',     // the head's pale sand (frames 14, 15, 18)
  drum: '#6E6680',     // the drum's purple-grey ribbing (frames 06, 41)
  crane: '#C9CBC6',    // the deck cranes' light grey (frame 11)
  craneIn: '#8E908C',  // the floors of their openings
  turret: '#353943',   // the ball turrets' near-black (frame 01)
  channel: '#C6C8C8',  // the pale channel down the aft hull's top (frame 04)
  frame: '#3B3530',    // its heavy dark frames and wheel frames (frame 24)
  window: '#3567B0',   // the hood's two blue windows (frame 09)
  yellow: '#D9B23A',   // the serial and the bars, the anchor's bands (frames 10, 12)
  orange: '#D2642A',   // the anchor's bands, the airlock rim's rust-red (frames 12, 40)
  steel: '#7E827F',    // the dock stair and the cradles
  stand: '#5B605D',    // the dock stair's stringers, posts and brace
  pad: '#2C2A26',      // the cradles' padding
  blade: '#4A5260',    // the nacelles' fan blades (frame 06)
  iron: '#57524B',     // the head's wheel hatch, gantry and grab rails (frame 10)
};

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (points) => times(points.reduce(add, [0, 0, 0]), 1 / points.length);
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

///////////////
// Shape
///////////////

// The keel line: KEEL under the head and the drum, rising forward of the face along a curve through
// the forward cradle's top to the foot of the blunt bow face at the prow.
const FOOT = DECK - 1.1;
const BEND = Math.log((CRADLES[0].top - KEEL) / (FOOT - KEEL)) / Math.log((CRADLES[0].z - FACE_Z) / (PROW - FACE_Z));
export const keelAt = (z) => (z <= FACE_Z ? KEEL : KEEL + (FOOT - KEEL) * clamp((z - FACE_Z) / (PROW - FACE_Z)) ** BEND);

// The bow's top: the deck line as far as the planking runs, then falling BOW_DROP to the prow, so the
// bow comes to the spearhead point seen from the side (frames 01, 41) over the keel rising to meet it.
const BOW_DROP = 0.4;
export const topAt = (z) => DECK - BOW_DROP * clamp((z - DECK_END) / (PROW - DECK_END)) ** 1.4;

// The bow's section at z, the port half from the middle of its flat keel to the middle of its top:
// the flat bottom, the V of the bilge, the knuckle, the upright band under the deck edge, the
// shoulder falling to it from the planking's edge forward of the face (frame 09), the top.
function bowHalf(z) {
  const b = beamAt(z);
  const k = keelAt(z);
  const top = topAt(z);
  const up = (f) => k + f * (top - k);
  const edge = Math.min(deckHalf(z) + BULWARK.thick + 0.08, b - 0.04);
  const fall = 0.42 * clamp((b - edge) / 0.8) * clamp(z - FACE_Z);
  return [[0, k], [0.3 * b, k], [0.78 * b, up(0.42)], [b, up(0.66)], [b, top - fall], [edge, top], [0, top - 0.06]];
}
// How far out the bow's flank is at z and height y.
function flankX(z, y) {
  const half = bowHalf(z).slice(0, 5);
  for (let i = 1; i < half.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [half[i - 1], half[i]];
    if (y <= y1 || i === half.length - 1) return x0 + (x1 - x0) * clamp((y - y0) / Math.max(1e-6, y1 - y0));
  }
  return half.at(-1)[0];
}
// The flank's outward normal there, port side.
function flankNormal(z, y) {
  const e = 0.05;
  const dx = (flankX(z, y + e) - flankX(z, y - e)) / (2 * e);
  const dz = (flankX(z + e, y) - flankX(z - e, y)) / (2 * e);
  return unit([1, -dx, -dz]);
}

// The head's arch, the port half from its foot at the deck line to its crown, in `steps`.
function archLine(steps = 16) {
  const points = [];
  for (let k = 0; k <= steps; k += 1) {
    const t = (k / steps) * (Math.PI / 2);
    points.push([ARCH.half * Math.cos(t) ** (2 / ARCH.power), DECK + ARCH.rise * Math.sin(t) ** (2 / ARCH.power)]);
  }
  points[steps][0] = 0;
  return points;
}
// The head's top at x across it.
const archTop = (x) => DECK + ARCH.rise * Math.max(0, 1 - Math.abs(x / ARCH.half) ** ARCH.power) ** (1 / ARCH.power);
// The head's flank at h over the deck, port side: its point (x, y) and its outward normal.
function onArch(h) {
  const e = 0.02;
  const dx = (archHalf(h + e) - archHalf(h - e)) / (2 * e);
  return { x: archHalf(h), y: DECK + h, n: unit([1, -dx, 0]) };
}

// The bridge's glass bay in the hull: the three panes (plan.js HULL_PANES, starboard to port), the
// middle pane's head notched down in a V to BAY.notch, and where each outer pane crosses the face.
const NOTCH = squash(toShip([0, BAY.notch, PANES[1][2][2]]));
const SILL_Y = HULL_PANES[1][0][1];
const HEAD_Y = HULL_PANES[1][2][1];
const OUTER = Math.abs(HULL_PANES[0][0][0]);
const BAY_BACK = [0, SILL_Y, FACE_Z - 2];
// Where the edge from a to b crosses the face of the head.
const atFace = (a, b) => mix(a, b, clamp((FACE_Z - a[2]) / (b[2] - a[2])));

// The engine bar's ends come to a blunt point outboard of the large nozzles' housings, as frame 03
// has them seen from astern: full height to SHOULDER, POINT tall at the bar's end. barHalf(x) is its
// half height at |x| there.
const SHOULDER = NOZZLES[0].x + NOZZLES[0].r * 1.36 * 0.5;
const POINT = 0.6;
const barHalf = (x) => lerp(BAR.endHigh, POINT, clamp((Math.abs(x) - SHOULDER) / (BAR.half - SHOULDER))) / 2;

// The straight way up from where the owner is brought to stand to the gate's sill (plan.js PORCH and
// SILL): the z it crosses a given x at, so no rail is built across it.
const wayZ = (x) => PORCH.stand[2] + ((SILL[2] - PORCH.stand[2]) * (x - PORCH.stand[0])) / (SILL[0] - PORCH.stand[0]);

///////////////
// Building blocks
///////////////

// One triangle, turned to face `facing`.
function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const flip = dot(n, facing) < 0;
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(flip ? times(n, -1) : n));
    into.uv.push(...uvs[k]);
  }
}

// Normals averaged over every face that meets at a point, across folds gentler than `crease`, so
// curved skins shade round and hard edges stay hard.
function soften(into, crease = 0.8) {
  const p = into.position;
  const faces = [];
  for (let i = 0; i < p.length; i += 9) faces.push(unit(cross(sub(p.slice(i + 3, i + 6), p.slice(i, i + 3)), sub(p.slice(i + 6, i + 9), p.slice(i, i + 3)))));
  const key = (v) => `${Math.round(p[v * 3] * 500)},${Math.round(p[v * 3 + 1] * 500)},${Math.round(p[v * 3 + 2] * 500)}`;
  const at = new Map();
  for (let v = 0; v < p.length / 3; v += 1) {
    const k = key(v);
    if (!at.has(k)) at.set(k, []);
    at.get(k).push(Math.floor(v / 3));
  }
  for (let v = 0; v < p.length / 3; v += 1) {
    const own = faces[Math.floor(v / 3)];
    let sum = [0, 0, 0];
    for (const f of at.get(key(v))) if (dot(faces[f], own) >= crease) sum = add(sum, faces[f]);
    const n = unit(sum);
    into.normal[v * 3] = n[0];
    into.normal[v * 3 + 1] = n[1];
    into.normal[v * 3 + 2] = n[2];
  }
}

// One mesh of a heap, shaded round, casting and taking shadows.
function made(parent, into, material, name, shadow = true) {
  if (!into.position.length) return null;
  soften(into);
  const m = mesh(parent, into, material, `bebop-hull-${name}`);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

// A flat polygon through `points` (3D, in one plane), triangulated, facing `facing`; `holes` are
// polygons inside it, left open.
function poly(into, points, facing, holes = []) {
  const n = unit(facing);
  const u = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const v = cross(n, u);
  const flat = (list) => list.map((q) => new THREE.Vector2(dot(q, u), dot(q, v)));
  const all = [points, ...holes].flat();
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat(points), holes.map(flat))) tri(into, [all[a], all[b], all[c]], n);
}

// A skin through closed rings of points, each ring the same count, in order along the shape; every
// face looks away from the line through the rings' middles. `paint(k)` picks the heap of the band
// from point k to k + 1, or null to leave it off.
function loft(rings, paint) {
  const axis = rings.map(mid);
  for (let i = 0; i < rings.length - 1; i += 1) {
    const [a, b] = [rings[i], rings[i + 1]];
    const centre = mix(axis[i], axis[i + 1], 0.5);
    for (let k = 0; k < a.length; k += 1) {
      const j = (k + 1) % a.length;
      const corners = [a[k], a[j], b[j], b[k]];
      const into = paint(k);
      if (into) quad(into, corners, sub(mid(corners), centre));
    }
  }
}

// A ring's end closed by a fan from its middle, facing `facing`.
function cap(into, points, facing) {
  const c = mid(points);
  for (let k = 0; k < points.length; k += 1) tri(into, [c, points[k], points[(k + 1) % points.length]], facing);
}

// A closed section from its port half, which runs from the middle line round to the middle line.
const mirrored = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];

// A shape turned about an axis along z through [cx, cy]: `profile` is [[r, z], ...] along the
// surface, its outside on the left as it runs; sections are superellipses of `power` (2 a circle).
function lathe(into, profile, [cx, cy], { sides = 20, power = 2, turn = 0 } = {}) {
  const dir = (a) => {
    const [c, s] = [Math.cos(a + turn), Math.sin(a + turn)];
    const k = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power);
    return [c * k, s * k];
  };
  const dirs = Array.from({ length: sides }, (_, k) => dir((k / sides) * TAU));
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [[r0, z0], [r1, z1]] = [profile[i], profile[i + 1]];
    const [nr, nz] = [-(z1 - z0), r1 - r0];
    for (let k = 0; k < sides; k += 1) {
      const [d0, d1] = [dirs[k], dirs[(k + 1) % sides]];
      const p = (d, r, z) => [cx + d[0] * r, cy + d[1] * r, z];
      const corners = [p(d0, r0, z0), p(d1, r0, z0), p(d1, r1, z1), p(d0, r1, z1)];
      const out = unit([(d0[0] + d1[0]) / 2, (d0[1] + d1[1]) / 2, 0]);
      quad(into, corners, [out[0] * nr, out[1] * nr, nz]);
    }
  }
}

// A band swept along a path: at each point { p, n, u } of the path, the profile's points [o, v] stand
// at p + n * o + u * v; each face looks away from the profile's middle. `caps` closes both ends.
function sweep(into, path, profile, caps = false) {
  const at = ({ p, n, u }, [o, v]) => [0, 1, 2].map((d) => p[d] + n[d] * o + u[d] * v);
  const centre = [0, 1].map((d) => profile.reduce((sum, q) => sum + q[d], 0) / profile.length);
  for (let i = 0; i < path.length - 1; i += 1) {
    const spine = mix(at(path[i], centre), at(path[i + 1], centre), 0.5);
    for (let k = 0; k < profile.length; k += 1) {
      const j = (k + 1) % profile.length;
      const corners = [at(path[i], profile[k]), at(path[i], profile[j]), at(path[i + 1], profile[j]), at(path[i + 1], profile[k])];
      quad(into, corners, sub(mid(corners), spine));
    }
  }
  if (caps) {
    for (const [end, other] of [[path[0], path[1]], [path.at(-1), path.at(-2)]]) poly(into, profile.map((q) => at(end, q)), sub(end.p, other.p));
  }
}

// A plate of outline `points` (2D, in the plane of unit axes u and v through `o`), `thick` through
// and centred on that plane: its two faces and its edges.
function prism(into, o, [u, v], points, thick, edges = into) {
  const w = unit(cross(u, v));
  const at = ([a, b], t) => [0, 1, 2].map((d) => o[d] + u[d] * a + v[d] * b + w[d] * t);
  const flat = points.map(([a, b]) => new THREE.Vector2(a, b));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
    tri(into, [at(points[a], thick / 2), at(points[b], thick / 2), at(points[c], thick / 2)], w);
    tri(into, [at(points[a], -thick / 2), at(points[b], -thick / 2), at(points[c], -thick / 2)], times(w, -1));
  }
  const c2 = points.reduce(([sa, sb], [a, b]) => [sa + a / points.length, sb + b / points.length], [0, 0]);
  for (let k = 0; k < points.length; k += 1) {
    const [p, q] = [points[k], points[(k + 1) % points.length]];
    const out = [0, 1, 2].map((d) => u[d] * ((p[0] + q[0]) / 2 - c2[0]) + v[d] * ((p[1] + q[1]) / 2 - c2[1]));
    quad(edges, [at(p, -thick / 2), at(q, -thick / 2), at(q, thick / 2), at(p, thick / 2)], out);
  }
}

// A round drum from a to b: its side and the disc closing the b end.
function drum(into, a, b, r, sides = 14, ends = into) {
  rod(into, a, b, r, sides);
  const axis = unit(sub(b, a));
  const s = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const t = cross(axis, s);
  const points = Array.from({ length: sides }, (_, k) => {
    const g = (k / sides) * TAU;
    return [0, 1, 2].map((d) => b[d] + (Math.cos(g) * s[d] + Math.sin(g) * t[d]) * r);
  });
  cap(ends, points, axis);
}

///////////////
// Paint
///////////////

// The hull's plate, one tile of TILE metres a side, repeated over every lit face (kit.js metrePlate
// maps a face in metres): large plates of uneven sizes in uneven courses, rivets along some seams
// only, bare stretches, and long grime and rust runs from the fittings and the seams' ends (frames 04,
// 09, 10, 41). White, so the material's colour shows through.
const TILE = 7;
function weathering(pen, w, h) {
  const P = w / TILE;
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i += 1) {
    const [x, y, r] = [w * hash(i * 3.7 + 1), h * hash(i * 5.3 + 2), P * (0.5 + 1.4 * hash(i * 1.9))];
    const blot = pen.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(${i % 3 ? '70,56,40' : '255,250,240'},${0.05 + 0.07 * hash(i * 2.3)})`);
    blot.addColorStop(1, 'rgba(70,56,40,0)');
    pen.fillStyle = blot;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const seam = 'rgba(40,30,22,0.34)';
  const rivet = (x, y) => {
    pen.fillStyle = 'rgba(30,22,16,0.32)';
    pen.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  };
  // Courses of uneven depth, each cut into plates of uneven length.
  const rows = [0, 0.13, 0.34, 0.47, 0.71, 0.86];
  rows.forEach((row, r) => {
    const y = row * h;
    const deep = ((rows[r + 1] ?? 1) - row) * h;
    pen.fillStyle = seam;
    pen.fillRect(0, y, w, Math.max(1, 0.02 * P));
    if (hash(r * 4.1) < 0.5) for (let x = 0.05 * P; x < w; x += 0.16 * P) rivet(x, y + 0.06 * P);
    let x = w * hash(r * 7.7);
    while (x < w + w) {
      const at = x % w;
      pen.fillStyle = seam;
      pen.fillRect(at, y, Math.max(1, 0.02 * P), deep);
      // A run of grime down from the seam's foot, longer on some.
      const long = deep * (0.4 + 0.9 * hash(at * 0.37 + r));
      const run = pen.createLinearGradient(at, y, at, y + long);
      run.addColorStop(0, hash(at + r * 3) < 0.3 ? 'rgba(120,62,34,0.2)' : 'rgba(46,36,26,0.18)');
      run.addColorStop(1, 'rgba(46,36,26,0)');
      pen.fillStyle = run;
      pen.fillRect(at - 0.04 * P, y + 0.02 * P, P * (0.08 + 0.18 * hash(at * 1.3 + r)), long);
      x += P * (1.1 + 2.4 * hash(x * 0.13 + r * 5.1));
    }
  });
  // Long weeping streaks from fittings, running down across the courses.
  for (let i = 0; i < 9; i += 1) {
    const x = w * hash(i * 6.1 + 3);
    const y = h * hash(i * 2.7);
    const long = P * (0.8 + 2.4 * hash(i * 4.4 + 1));
    const wide = P * (0.04 + 0.1 * hash(i * 8.3));
    const run = pen.createLinearGradient(x, y, x, y + long);
    run.addColorStop(0, hash(i * 9.1) < 0.35 ? 'rgba(120,62,34,0.24)' : 'rgba(46,36,26,0.2)');
    run.addColorStop(1, 'rgba(46,36,26,0)');
    pen.fillStyle = run;
    pen.fillRect(x, y, wide, long);
  }
}
let plateTexture = null;
function plateMap() {
  if (!plateTexture) {
    plateTexture = canvasTex(512, 512, weathering);
    plateTexture.wrapS = plateTexture.wrapT = THREE.RepeatWrapping;
    plateTexture.repeat.set(1 / TILE, 1 / TILE);
  }
  return plateTexture;
}
// A lit material in `color` with the weathered plate over it, lifted a little by its own colour so a
// face turned from every lamp still reads as its paint, not as a hole (the hangar lights from above).
const LIFT = 0.14;
function skin(color, o = {}) {
  const material = std(color, { rough: o.rough ?? PAINT.rough, metal: o.metal ?? PAINT.metal, emissive: color, ei: LIFT, flat: false });
  material.map = plateMap();
  material.emissiveMap = plateMap();
  material.userData.metrePlate = true;
  return material;
}

// The flight deck from above, canvas x across it from starboard to port and up the canvas toward the
// prow: lilac-grey planks lengthwise with dark gaps between, their butt joints staggered, the thin
// painted ring with a dot at its centre near the forward end (frame 09), wear streaked along the
// planks and darkest before the gate.
const RING_Z = lerp(8, DECK_END, 0.45);
const PLANKS = 80;  // canvas pixels a metre
function deckPaint(pen, w, h) {
  const P = PLANKS;
  const X = (x) => (x + DECK_HALF) * P;
  const Y = (z) => h - (z - FACE_Z) * P;
  pen.fillStyle = COLOURS.lilac;
  pen.fillRect(0, 0, w, h);
  const plank = 0.16;
  for (let i = 0; i * plank < 2 * DECK_HALF; i += 1) {
    const x = X(-DECK_HALF + i * plank);
    pen.fillStyle = `rgba(${hash(i) < 0.5 ? '255,250,255' : '40,32,50'},${0.015 + 0.025 * hash(i * 3.1)})`;
    pen.fillRect(x, 0, plank * P, h);
    pen.fillStyle = 'rgba(34,28,40,0.75)';
    pen.fillRect(x, 0, Math.max(1, 0.016 * P), h);
  }
  pen.strokeStyle = 'rgba(28,24,34,0.85)';
  pen.lineWidth = 0.035 * P;
  pen.beginPath();
  pen.arc(X(0), Y(RING_Z), 1.0 * P, 0, TAU);
  pen.stroke();
  pen.fillStyle = 'rgba(28,24,34,0.85)';
  pen.beginPath();
  pen.arc(X(0), Y(RING_Z), 0.08 * P, 0, TAU);
  pen.fill();
  const scorch = pen.createRadialGradient(X(0), Y(FACE_Z + 1.4), 0, X(0), Y(FACE_Z + 1.4), 2.2 * P);
  scorch.addColorStop(0, 'rgba(30,24,30,0.3)');
  scorch.addColorStop(1, 'rgba(30,24,30,0)');
  pen.fillStyle = scorch;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i += 1) {
    pen.fillStyle = `rgba(30,24,34,${0.05 + 0.08 * hash(i * 1.7)})`;
    pen.fillRect(w * hash(i * 2.9 + 4), h * hash(i * 3.3 + 1), P * (0.04 + 0.2 * hash(i * 5.7)), P * (0.2 + 0.9 * hash(i * 7.3)));
  }
}

// The marking on the head's flank, as frame 10 has it: BeBop in thin red brush, nearly level, the B's
// tall; the serial 268170 in yellow block figures on the baseline after it; five rows of short yellow
// bars in two columns under the first B. The canvas is LIVERY metres; its left is forward on the port
// flank and aft on the starboard one, so it reads left to right on both.
const LIVERY = { wide: 4.8, high: 1.85, left: 0.95, base: 1.3, cap: 1.45, ppm: 130 };
function livery(pen, w, h) {
  const P = LIVERY.ppm;
  pen.clearRect(0, 0, w, h);
  const red = 'rgba(176,40,34,0.94)';
  let x = LIVERY.left * P;
  const base = LIVERY.base * P;
  pen.save();
  pen.translate(0, base);
  pen.rotate(-0.025);
  for (const [letter, size, gap] of [['B', 1.08, 0.76], ['e', 0.56, 0.92], ['B', 1.16, 0.74], ['o', 0.54, 0.92], ['p', 0.6, 1]]) {
    const font = `200 ${Math.round(LIVERY.cap * P * size)}px ${BRUSH}`;
    text(pen, letter, x, 0, { font, color: red, align: 'left', base: 'alphabetic' });
    pen.font = font;
    x += pen.measureText(letter).width * gap;
  }
  pen.restore();
  const serial = `700 ${Math.round(0.22 * P)}px ${FACE}`;
  pen.font = serial;
  const room = w - 0.12 * P - pen.measureText('268170').width;
  text(pen, '268170', Math.min(x + 0.08 * P, room), base - 0.03 * P, { font: serial, color: 'rgba(214,174,58,0.95)', align: 'left', base: 'alphabetic' });
  pen.fillStyle = 'rgba(214,174,58,0.9)';
  for (let i = 0; i < 5; i += 1) {
    const y = base + (0.1 + i * 0.075) * P;
    pen.fillRect((LIVERY.left + 0.04) * P, y, (0.2 + 0.05 * hash(i)) * P, 0.035 * P);
    pen.fillRect((LIVERY.left + 0.32) * P, y, (0.26 + 0.06 * hash(i + 4)) * P, 0.035 * P);
  }
}

// One pane of the bridge glass seen from outside (frames 14, 24), canvas up toward the pane's head:
// smoky blue-grey glass, warmer and brighter low down where the lit bridge and its consoles show
// through, the console tops as dark bars, and a pale reflection slanting across.
function glassPaint(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, '#2A3038');
  fall.addColorStop(0.5, '#4A4236');
  fall.addColorStop(1, '#C8963E');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  const sheen = pen.createLinearGradient(0, 0, w, h * 0.6);
  sheen.addColorStop(0.3, 'rgba(225,235,245,0)');
  sheen.addColorStop(0.42, 'rgba(225,235,245,0.22)');
  sheen.addColorStop(0.5, 'rgba(225,235,245,0)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
}

///////////////
// The hull
///////////////

// Whether a camera's eye stands inside the head, in the hull's own metres: the bridge's and the
// hangar's windows look out from there. The head's outer skin is then not drawn for that camera.
const EYE_AT = new THREE.Vector3();
function outerHide(m, camera, material) {
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  m.parent.worldToLocal(EYE_AT);
  const inside = EYE_AT.z > HEAD.aft && EYE_AT.z < FACE_Z - 0.1 && Math.abs(EYE_AT.x) < BEAM && EYE_AT.y > DECK && EYE_AT.y < DECK + ARCH.rise + 2;
  material.colorWrite = !inside;
  material.depthWrite = !inside;
}
function outerShow(material) {
  material.colorWrite = true;
  material.depthWrite = true;
}

export function build(g) {
  const mat = {
    hull: skin(PAINT.hull),
    plate: skin(PAINT.plate),
    head: skin(SHADE.head),
    channel: skin(SHADE.channel, { rough: 0.5, metal: 0.3 }),
    dark: std(PAINT.dark, { rough: 0.7, flat: false }),
    lilac: std(COLOURS.lilac, { rough: 0.7, emissive: COLOURS.lilac, ei: LIFT * 1.5, flat: false }),
    drum: std(SHADE.drum, { rough: 0.7, metal: 0.1, emissive: SHADE.drum, ei: LIFT, flat: false }),
    crane: skin(SHADE.crane, { rough: 0.6, metal: 0.15 }),
    craneIn: std(SHADE.craneIn, { rough: 0.7, flat: false }),
    turret: std(SHADE.turret, { rough: 0.35, metal: 0.25, emissive: SHADE.turret, ei: LIFT * 2, flat: false }),
    glass: std('#FFFFFF', { rough: 0.15, metal: 0.3, emissive: '#FFFFFF', ei: 0.3, flat: false }),
    frame: std(SHADE.frame, { rough: 0.5, metal: 0.4, flat: false }),
    window: std(SHADE.window, { rough: 0.2, metal: 0.3, emissive: '#2E5CA8', ei: 0.55, flat: false }),
    red: std(ACCENT, { rough: 0.6, flat: false }),
    yellow: std(SHADE.yellow, { rough: 0.6, flat: false }),
    orange: std(SHADE.orange, { rough: 0.6, flat: false }),
    grey: std(COLOURS.hatchGrey, { rough: 0.55, metal: 0.3, flat: false }),
    iron: std(SHADE.iron, { rough: 0.45, metal: 0.5, flat: false }),
    bulkhead: std(COLOURS.bulkhead, { rough: 0.7, flat: false }),
    ink: std(COLOURS.ink, { rough: 0.7, flat: false }),
    blade: std(SHADE.blade, { rough: 0.5, metal: 0.4, side: THREE.DoubleSide, flat: false }),
    steel: std(SHADE.steel, { rough: 0.55, metal: 0.4, flat: false }),
    stand: std(SHADE.stand, { rough: 0.5, metal: 0.45, emissive: SHADE.stand, ei: LIFT, flat: false }),
    rail: std(COLOURS.railGrey, { rough: 0.45, metal: 0.5, flat: false }),
    pad: std(SHADE.pad, { rough: 0.95, flat: false }),
  };
  mat.glass.map = canvasTex(64, 128, glassPaint);
  mat.glass.emissiveMap = mat.glass.map;
  const H = Object.fromEntries(Object.keys(mat).map((name) => [name, bin()]));
  const OUTER_HEAPS = Object.fromEntries(Object.keys(mat).map((name) => [name, bin()]));

  // The bow and the lower hull under the head: from the drum to the prow, darker plate below the
  // knuckle, tan above, its top under the planking; the blunt rounded bow face closes it forward.
  {
    const zs = [HEAD.aft, FACE_Z, lerp(FACE_Z, 8, 0.5), 8, 9, 10, TURRETS.z, 11.5, 12.1, 12.6, 13.0, 13.35, 13.65, PROW - 0.08];
    const rings = zs.map((z) => mirrored(bowHalf(z)).map(([x, y]) => [x, y, z]));
    const nose = mid(rings.at(-1));
    rings.push(rings.at(-1).map((p) => [...mix(nose, p, 0.55).slice(0, 2), PROW]));
    const count = rings[0].length;
    loft(rings, (k) => (k < 2 || k >= count - 2 ? H.plate : H.hull));
    cap(H.hull, rings.at(-1), [0, 0, 1]);
    cap(H.plate, rings[0], [0, 0, -1]);
    // The seam down the middle of the bow face (frame 02).
    const ys = rings.at(-1).map((p) => p[1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    quad(H.ink, [[-0.012, lo, PROW + 0.004], [0.012, lo, PROW + 0.004], [0.012, hi, PROW + 0.004], [-0.012, hi, PROW + 0.004]], [0, 0, 1]);
  }

  // The flight deck's planking inside the bulwarks, painted (deckPaint), and the low solid bulwark
  // along both edges and across the point, with the gap in the port one for the dock stair's platform.
  const deck = bin();
  {
    const edge = [[DECK_HALF, FACE_Z], [DECK_HALF, 8], [deckHalf(DECK_END), DECK_END]];
    const outline = [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
    const uv = ([x, , z]) => [(x + DECK_HALF) / (2 * DECK_HALF), (z - FACE_Z) / (DECK_END - FACE_Z)];
    for (const t of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const corners = t.map((i) => [outline[i][0], DECK, outline[i][1]]);
      tri(deck, corners, [0, 1, 0], corners.map(uv));
    }
  }
  const bulwark = (s, from, to, round) => {
    const line = [from, ...[8, DECK_END].filter((z) => z > from && z < to), to].map((z) => [s * (deckHalf(z) + BULWARK.thick / 2), z]);
    if (round) line.push([0, DECK_END + BULWARK.thick / 2]);
    const path = line.map(([x, z], i) => {
      const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      let n = unit([q[1] - p[1], 0, -(q[0] - p[0])]);
      if (n[0] * s < -1e-6 || (Math.abs(n[0]) < 1e-6 && n[2] < 0)) n = times(n, -1);
      return { p: [x, DECK, z], n, u: [0, 1, 0] };
    });
    const t = BULWARK.thick / 2;
    sweep(H.hull, path, [[-t, -0.08], [t, -0.08], [t, BULWARK.high], [-t, BULWARK.high]], true);
  };
  bulwark(1, FACE_Z, DOCK.gap[0], false);
  bulwark(1, DOCK.gap[1], DECK_END, true);
  bulwark(-1, FACE_Z, DECK_END, true);

  // The raised handle fittings, two on each edge (frame 09): a six-sided boss over the bulwark, a dark
  // slot in its top, a bar across the slot.
  for (const s of [1, -1]) {
    for (const z of [lerp(DOCK.gap[1], 8, 0.55), lerp(8, DECK_END, 0.4)]) {
      const slope = (deckHalf(z + 0.05) - deckHalf(z - 0.05)) / 0.1;
      const along = unit([s * slope, 0, 1]);
      const out = unit([s, 0, -slope]);
      const centre = [s * (deckHalf(z) + BULWARK.thick / 2), DECK, z];
      const o = add(centre, [0, BULWARK.high + 0.1, 0]);
      const hex = [[-0.5, 0], [-0.36, 0.22], [0.36, 0.22], [0.5, 0], [0.36, -0.22], [-0.36, -0.22]];
      const top = hex.map(([a, b]) => add(o, add(times(along, a), times(out, b))));
      const foot = hex.map(([a, b]) => add(centre, add(add(times(along, a * 1.08), times(out, b * 1.08)), [0, -0.05, 0])));
      loft([foot, top], () => H.hull);
      poly(H.hull, top, [0, 1, 0]);
      const slot = [[-0.3, -0.08], [0.3, -0.08], [0.3, 0.08], [-0.3, 0.08]].map(([a, b]) => add(o, add(add(times(along, a), times(out, b)), [0, 0.006, 0])));
      quad(H.dark, slot, [0, 1, 0]);
      rod(H.grey, add(o, add(times(along, -0.26), [0, 0.05, 0])), add(o, add(times(along, 0.26), [0, 0.05, 0])), 0.03, 6);
      for (const a of [-0.26, 0.26]) rod(H.grey, add(o, add(times(along, a), [0, 0.05, 0])), add(o, times(along, a)), 0.03, 5);
    }
  }

  // The ball turret on each bow flank in its raised collar (frames 01, 09, 41), and forward of it the
  // raised chevron panel; a row of grille slots on the flank aft of it; the slits round the upper bow
  // face (frame 02).
  for (const s of [1, -1]) {
    const flip = (n) => [s * n[0], n[1], n[2]];
    const n = flip(flankNormal(TURRETS.z, TURRETS.y));
    const at = [s * flankX(TURRETS.z, TURRETS.y), TURRETS.y, TURRETS.z];
    drum(H.hull, add(at, times(n, -0.2)), add(at, times(n, 0.14)), TURRETS.collar, 16);
    drum(H.dark, add(at, times(n, 0.13)), add(at, times(n, 0.16)), TURRETS.collar * 0.84, 16);
    const ballAt = add(at, times(n, 0.22));
    const orb = ball(g, TURRETS.r, mat.turret, ...ballAt, 18, 12, true);
    orb.name = 'bebop-hull-turret';
    const aim = unit(add(n, [0, 0.15, 1.2]));
    drum(H.dark, add(ballAt, times(aim, TURRETS.r * 0.8)), add(ballAt, times(aim, TURRETS.r * 1.35)), 0.07, 8);

    // The chevron, pointing forward, standing a hand proud of the flank.
    const chevron = [[0.75, 0], [-0.4, 0.42], [-0.62, 0.42], [0.36, 0.02], [0.36, -0.02], [-0.62, -0.42], [-0.4, -0.42]];
    const cz = lerp(TURRETS.z, PROW, 0.42);
    const cy = lerp(keelAt(cz), DECK, 0.55);
    const on = ([a, b], lift) => [s * (flankX(cz + a, cy + b) + lift), cy + b, cz + a];
    const top = chevron.map((q) => on(q, 0.07));
    const base = chevron.map((q) => on(q, -0.02));
    const all = THREE.ShapeUtils.triangulateShape(chevron.map(([a, b]) => new THREE.Vector2(a, b)), []);
    for (const [a, b, c] of all) tri(H.hull, [top[a], top[b], top[c]], flip(flankNormal(cz, cy)));
    const centre = mid(top);
    for (let k = 0; k < chevron.length; k += 1) {
      const j = (k + 1) % chevron.length;
      quad(H.hull, [base[k], base[j], top[j], top[k]], sub(mid([top[k], top[j]]), centre));
    }

    // The grille slots, along the flank between the face and the turret.
    const slots = 9;
    for (let i = 0; i < slots; i += 1) {
      const z = lerp(lerp(FACE_Z, TURRETS.z, 0.62), TURRETS.z - 0.75, i / (slots - 1));
      const y = lerp(keelAt(z), DECK, 0.5);
      const c = [s * (flankX(z, y) + 0.012), y, z];
      quad(H.ink, [[-0.05, -0.16], [0.05, -0.16], [0.05, 0.16], [-0.05, 0.16]].map(([a, b]) => add(c, [0, b, a])), flip(flankNormal(z, y)));
    }
    // The row of slots across the upper bow (frame 02), facing forward and out, in an arc seen
    // head-on: upright by the prow, their heads leaning in toward the middle line further out.
    const arc = 6;
    for (let i = 0; i < arc; i += 1) {
      const z = lerp(PROW - 0.14, lerp(TURRETS.z, PROW, 0.3), i / (arc - 1));
      const y = lerp(keelAt(z), topAt(z), 0.72);
      const nn = flip(flankNormal(z, y));
      const c = add([s * flankX(z, y), y, z], times(nn, 0.012));
      const along = unit(cross([0, 1, 0], nn));
      const lean = 0.08 + 0.4 * (i / (arc - 1));
      const head = unit(add(times([0, 1, 0], Math.cos(lean)), times(along, -s * Math.sin(lean))));
      const side = unit(cross(head, nn));
      quad(H.ink, [[-0.05, -0.17], [0.05, -0.17], [0.05, 0.17], [-0.05, 0.17]].map(([a, b]) => add(c, add(times(side, a), times(head, b)))), nn);
    }
  }

  // The louvred panel on the bow's top forward of the planking (frame 02), laid on its falling top.
  {
    const [z0, z1] = [lerp(DECK_END, PROW, 0.22), lerp(DECK_END, PROW, 0.72)];
    const half = 0.4;
    const along = unit([0, topAt(z1) - topAt(z0), z1 - z0]);
    const lift = [0, along[2], -along[1]];
    const long = Math.hypot(topAt(z1) - topAt(z0), z1 - z0) / 2;
    const centre = [0, topAt((z0 + z1) / 2) - 0.04, (z0 + z1) / 2];
    const at = (x, a, b) => add(add(centre, [x, 0, 0]), add(times(along, a), times(lift, b)));
    const axes = [[1, 0, 0], lift, along];
    block(H.dark, at(0, 0, 0), axes, [half, 0.03, long]);
    for (const x of [-half, half]) block(H.hull, at(x, 0, 0.03), axes, [0.05, 0.05, long + 0.05], ['-v']);
    for (const a of [-long, long]) block(H.hull, at(0, a, 0.03), axes, [half - 0.05, 0.05, 0.05], ['-v', '+u', '-u']);
    const slat = [[1, 0, 0], unit(add(lift, times(along, -0.8))), unit(add(times(lift, 0.8), along))];
    for (let i = 0; i < 5; i += 1) block(H.hull, at(0, lerp(-long, long, (i + 0.5) / 5), 0.05), slat, [half - 0.05, 0.012, 0.075]);
  }

  // Everything from here to the hood is built into OUTER's heaps instead, drawn only for an eye
  // outside the head: the rooms inside are built GROW times the hull and not squashed with it, so
  // from the bridge the head's own peak, bay and hood would stand across its glass.
  const INNER = { ...H };
  for (const name of Object.keys(H)) H[name] = OUTER_HEAPS[name];
  // The head: the broad low arch from its face back to the drum, pale sand; a raised rim round its
  // face; the face itself with the gate's opening in it and the glass bay's.
  // Forward the head rises in a low pointed peak over the gate that holds the glass band and carries
  // the hood, swept back into the crown (frames 09, 14): the same points, lifted to the peak's line.
  const SHOULDER_X = OUTER + 0.1;
  const PEAK = OUTER + 0.95;
  const peakTop = (x) => lerp(HEAD_Y + 0.04, archTop(PEAK), clamp((Math.abs(x) - SHOULDER_X) / (PEAK - SHOULDER_X)));
  const across = [...archLine(16).map(([x]) => x).filter((x) => x > PEAK + 0.05), PEAK, SHOULDER_X, 0.9, 0];
  const arch = across.map((x) => [x, x === across[0] ? DECK : archTop(x)]);
  const peak = arch.map(([x, y], i) => [x, i === 0 ? y : Math.max(y, peakTop(x))]);
  const section = mirrored([[0, DECK], ...arch]);
  const raised = mirrored([[0, DECK], ...peak]);
  const ringAt = (list, z) => list.map(([x, y]) => [x, y, z]);
  loft([ringAt(section, HEAD.aft), ringAt(section, FACE_Z - 1.7), ringAt(raised, FACE_Z - 0.8), ringAt(raised, FACE_Z)], (k) => (k === 0 || k === section.length - 1 ? null : H.head));
  const outline = raised.slice(1);
  poly(H.head, section.slice(1).map(([x, y]) => [x, y, HEAD.aft]), [0, 0, -1]);
  {
    const rim = [...peak, ...peak.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    const path = rim.map(([x, y], i) => {
      const [p, q] = [rim[Math.max(0, i - 1)], rim[Math.min(rim.length - 1, i + 1)]];
      let n = unit([q[1] - p[1], -(q[0] - p[0]), 0]);
      if (dot(n, [x, y - DECK - 1, 0]) < 0) n = times(n, -1);
      return { p: [x, y, FACE_Z], n, u: [0, 0, 1] };
    });
    sweep(H.head, path, [[-0.04, 0], [0.1, 0], [0.1, 0.16], [-0.04, 0.16]], true);
    const gate = [[-GATE.half, DECK], [-GATE.half, GATE.high], [GATE.half, GATE.high], [GATE.half, DECK]];
    const bay = [[-OUTER, SILL_Y], [OUTER, SILL_Y], [OUTER, HEAD_Y], [-OUTER, HEAD_Y]];
    const at = (list) => list.map(([x, y]) => [x, y, FACE_Z]);
    poly(H.head, at([...outline, ...gate]), [0, 0, 1], [at(bay)]);
  }

  // The gate's thick pale-sand jamb (frames 15, 16): two pillars and the lintel, standing out of the
  // face; three lamps in the opening's ceiling under the lintel (frame 18).
  const proud = 0.26;
  const jamb = GATE.half + 0.5;
  const lintel = GATE.high + 0.26;
  for (const s of [1, -1]) block(H.head, [s * (GATE.half + jamb) / 2, (DECK + lintel) / 2, FACE_Z + proud / 2], SQUARE, [(jamb - GATE.half) / 2, (lintel - DECK) / 2, proud / 2], ['-v', '-w']);
  block(H.head, [0, (GATE.high + lintel) / 2, FACE_Z + proud / 2], SQUARE, [GATE.half, (lintel - GATE.high) / 2, proud / 2], ['+u', '-u', '-w']);
  const lamps = basic('#FFF1D6', { fog: false });
  for (const x of [-0.6, 0, 0.6]) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), lamps);
    lamp.position.set(x * GATE.half, GATE.high - 0.005, FACE_Z + proud * 0.5);
    lamp.rotation.x = Math.PI / 2;
    lamp.name = 'bebop-hull-gate-lamp';
    g.add(lamp);
  }

  // On the starboard jamb (frames 15, 18; the left, seen from outside): a steel ladder from the deck up
  // past the lintel, and the gate's grey control box with its cable and lamp.
  {
    const x = -(GATE.half + 0.2);
    const z = FACE_Z + proud + 0.09;
    for (const dx of [-0.14, 0.14]) {
      rod(H.rail, [x + dx, DECK, z], [x + dx, lintel + 0.5, z], 0.026, 6);
      for (const y of [DECK + 0.5, lintel + 0.3]) rod(H.rail, [x + dx, y, z], [x + dx, y, z - 0.1], 0.02, 4);
    }
    for (let y = DECK + 0.3; y < lintel + 0.45; y += 0.28) rod(H.rail, [x - 0.14, y, z], [x + 0.14, y, z], 0.018, 5);
    const bx = -(jamb - 0.16);
    const bz = FACE_Z + proud;
    block(H.grey, [bx, DECK + 1.15, bz + 0.07], SQUARE, [0.13, 0.3, 0.07], ['-w']);
    block(H.dark, [bx, DECK + 1.28, bz + 0.142], SQUARE, [0.08, 0.1, 0.005], ['-w']);
    pipe(H.dark, [[bx + 0.08, DECK + 0.85, bz + 0.07], [bx + 0.1, DECK + 0.6, bz + 0.05], [bx + 0.1, DECK, bz + 0.03]], 0.014, 4);
    const tell = new THREE.Mesh(new THREE.CircleGeometry(0.03, 8), basic('#FF7A3A', { fog: false }));
    tell.position.set(bx, DECK + 1.4, bz + 0.142);
    g.add(tell);
  }

  // The big rounded hand-hold on the starboard bulwark before the face (frame 18).
  {
    const x = -(DECK_HALF + BULWARK.thick / 2);
    const z0 = FACE_Z + 0.55;
    const points = Array.from({ length: 9 }, (_, k) => {
      const a = (k / 8) * Math.PI;
      return [x, DECK + BULWARK.high + 0.32 * Math.sin(a), z0 + 0.38 * (1 - Math.cos(a))];
    });
    pipe(H.head, points, 0.055, 8);
  }

  // The gate: a corrugated roll-up shutter of fine lilac-grey slats, rolling up behind the lintel with
  // doors(); behind it the hollow (THRESHOLD.hollow), the hangar's blue and its ribs, shown only while
  // the gate is shut.
  const gate = new THREE.Group();
  gate.name = 'bebop-hull-gate';
  g.add(gate);
  const slat = (GATE.high - GATE.low) / GATE.slats;
  const slatGeometry = new THREE.BoxGeometry(2 * GATE.half + 0.1, slat * 0.94, 0.05);
  const slats = [];
  for (let i = 0; i < GATE.slats; i += 1) {
    const piece = new THREE.Group();
    const face = new THREE.Mesh(slatGeometry, mat.lilac);
    face.rotation.x = -0.34;
    face.castShadow = true;
    piece.add(face);
    piece.position.set(0, GATE.low + (i + 0.5) * slat, FACE_Z + 0.04);
    gate.add(piece);
    slats.push(piece);
  }
  gate.userData.slats = slats;
  const hollow = new THREE.Group();
  hollow.name = 'bebop-hull-hollow';
  g.add(hollow);
  {
    const { wide, high, deep } = THRESHOLD.hollow;
    const back = bin();
    const ribs = bin();
    const [z0, z1] = [FACE_Z - deep, FACE_Z - 0.05];
    const [x0, x1, y0, y1] = [-wide / 2, wide / 2, DECK, DECK + high];
    quad(back, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, 1]);
    for (const x of [x0, x1]) quad(back, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [-x, 0, 0]);
    quad(back, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, -1, 0]);
    quad(back, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, 1, 0]);
    for (const f of [0.3, 0.7]) {
      const z = lerp(z1, z0, f);
      for (const x of [x0 + 0.06, x1 - 0.06]) block(ribs, [x, (y0 + y1) / 2, z], SQUARE, [0.06, high / 2, 0.07]);
      block(ribs, [0, y1 - 0.06, z], SQUARE, [wide / 2, 0.06, 0.07]);
    }
    mesh(hollow, back, basic('#2C4A6E', { fog: false }), 'bebop-hull-hollow-back');
    mesh(hollow, ribs, basic('#16263A', { fog: false }), 'bebop-hull-hollow-ribs');
  }

  // The bridge's glass bay at the crown (frames 23, 24): the three panes, opaque and lit warm from
  // inside, each in a heavy dark frame with its wheel frame (a ring, a bar across and a hub) on the
  // glass; the middle pane's head notched in a V. Its floor and the reveals of the outer panes, which
  // stand back into the head behind its face. Everything faces outward only.
  const panes = [];
  HULL_PANES.forEach((pane, i) => {
    const [a, b, , d] = pane;
    const outline2 = i === 1 ? [pane[0], pane[1], pane[2], NOTCH, pane[3]] : pane;
    const out = unit(sub(mid(pane), BAY_BACK));
    const own = bin();
    poly(own, outline2, out);
    // The glass painted across the pane, its sill at the canvas foot and its head at the top.
    const [across, upward] = [sub(b, a), sub(d, a)];
    for (let k = 0; k < own.uv.length / 2; k += 1) {
      const q = sub(own.position.slice(k * 3, k * 3 + 3), a);
      own.uv[k * 2] = dot(q, across) / dot(across, across);
      own.uv[k * 2 + 1] = dot(q, upward) / dot(upward, upward);
    }
    panes.push(mesh(g, own, mat.glass, `bebop-hull-pane-${i}`));
    const lift = (p, o = 0.012) => add(p, times(out, o));
    // The frame round it, inside its edges.
    const c0 = mid(outline2);
    for (let k = 0; k < outline2.length; k += 1) {
      const [p, q] = [outline2[k], outline2[(k + 1) % outline2.length]];
      const inset = (r) => add(r, times(unit(sub(c0, r)), 0.06));
      quad(H.frame, [lift(p), lift(q), lift(inset(q)), lift(inset(p))], out);
    }
    // Its wheel frame: a ring, a bar across, a hub.
    const u = unit(sub(b, a));
    const v = unit(sub(d, a));
    const w = Math.hypot(...sub(b, a));
    const h = i === 1 ? Math.hypot(...sub(NOTCH, mix(a, b, 0.5))) : Math.hypot(...sub(d, a));
    const r = Math.min(BAY.ring / GROW, w / 2 - 0.1, h / 2 - 0.1);
    const centre = add(add(a, times(u, w / 2)), times(v, h / 2));
    for (let k = 0; k < 24; k += 1) {
      const [t0, t1] = [(k / 24) * TAU, ((k + 1) / 24) * TAU];
      const at = (t, rr, o) => lift(add(centre, add(times(u, Math.cos(t) * rr), times(v, Math.sin(t) * rr))), o);
      quad(H.frame, [at(t0, r - 0.02, 0.025), at(t1, r - 0.02, 0.025), at(t1, r + 0.02, 0.025), at(t0, r + 0.02, 0.025)], out);
      quad(H.frame, [at(t0, r + 0.02, 0.025), at(t1, r + 0.02, 0.025), at(t1, r + 0.03, 0.005), at(t0, r + 0.03, 0.005)], add(out, times(unit(sub(at((t0 + t1) / 2, r, 0), centre)), 0.7)));
    }
    const bar = (along, wide, o) => [[-along, -wide], [along, -wide], [along, wide], [-along, wide]].map(([p, q]) => lift(add(centre, add(times(u, p), times(v, q))), o));
    quad(H.frame, bar(r, 0.014, 0.024), out);
    quad(H.frame, bar(0.05, 0.05, 0.03), out);
    // The heavy sill under it.
    block(H.frame, add(mid([a, b]), add(times(out, 0.04), [0, -0.03, 0])), [sub(b, a), [0, 1, 0], out], [w / 2 + 0.03, 0.07, 0.05], ['-w']);
  });
  {
    // Between the panes, the posts.
    for (const [left, right] of [[HULL_PANES[0], HULL_PANES[1]], [HULL_PANES[1], HULL_PANES[2]]]) {
      const lo = left[1];
      const hi = mix(left[2], right[3], 0.5);
      const out = unit(sub(mid([lo, hi]), BAY_BACK));
      const side = unit(cross([0, 1, 0], out));
      quad(H.frame, [add(lo, times(side, -0.06)), add(lo, times(side, 0.06)), add(hi, times(side, 0.06)), add(hi, times(side, -0.06))].map((p) => add(p, times(out, 0.02))), out);
    }
    // The floor of the bay where it stands out of the face, and the reveals of the outer panes behind
    // the face: their floors, ceilings and outer walls.
    const [s0, s1] = [atFace(HULL_PANES[0][0], HULL_PANES[0][1]), atFace(HULL_PANES[2][1], HULL_PANES[2][0])];
    poly(H.frame, [s0, HULL_PANES[1][0], HULL_PANES[1][1], s1], [0, -1, 0]);
    for (const [pane, s] of [[HULL_PANES[0], -1], [HULL_PANES[2], 1]]) {
      const [lo, top, loIn, topIn] = s < 0 ? [pane[0], pane[3], pane[1], pane[2]] : [pane[1], pane[2], pane[0], pane[3]];
      const x = s * OUTER;
      tri(H.head, [lo, atFace(lo, loIn), [x, SILL_Y, FACE_Z]], [0, 1, 0]);
      tri(H.head, [top, atFace(top, topIn), [x, HEAD_Y, FACE_Z]], [0, -1, 0]);
      quad(H.head, [lo, [x, SILL_Y, FACE_Z], [x, HEAD_Y, FACE_Z], top], [-s, 0, 0]);
    }
  }

  // The pointed hood over the bay (frames 09, 14, 24): its tip forward of the face, its underside on
  // the panes' heads, faired back into the crown; two blue windows on its upper forward faces.
  {
    const mx = HULL_PANES[1][1][0];
    const hood = mirrored([[0, HOOD.low], [mx, HEAD_Y], [HOOD.half, HEAD_Y + 0.02], [HOOD.half * 0.9, (HEAD_Y + HOOD.high) / 2 + 0.12], [HOOD.half * 0.45, HOOD.high - 0.05], [0, HOOD.high]]);
    const tipY = HOOD.low + 0.3;
    const crown = DECK + ARCH.rise;
    const at = (z, sx, toward, f) => hood.map(([x, y]) => [x * sx, lerp(y, toward, f), z]);
    const tipAt = lerp(FACE_Z, HOOD.tip, 0.6);
    const rings = [at(FACE_Z - 1.4, 0.7, crown - 0.15, 0.85), at(FACE_Z - 0.4, 1, 0, 0), at(FACE_Z, 1, 0, 0), at(tipAt, 0.42, tipY, 0.6)];
    loft(rings, () => H.head);
    const tip = [0, tipY, HOOD.tip];
    const last = rings.at(-1);
    const centre = [0, (HOOD.low + HOOD.high) / 2, tipAt];
    for (let k = 0; k < last.length; k += 1) tri(H.head, [last[k], last[(k + 1) % last.length], tip], sub(mid([last[k], last[(k + 1) % last.length], tip]), centre));
    for (const k of [3, hood.length - 4]) {
      const [a0, a1, b0, b1] = [rings[2][k], rings[2][k + 1], rings[3][k], rings[3][k + 1]];
      let out = unit(cross(sub(a1, a0), sub(b0, a0)));
      if (dot(out, sub(mid([a0, a1]), [0, HOOD.low, FACE_Z])) < 0) out = times(out, -1);
      const p = (s, t) => add(mix(mix(a0, a1, s), mix(b0, b1, s), t), times(out, 0.012));
      quad(H.window, [p(0.18, 0.12), p(0.82, 0.12), p(0.82, 0.7), p(0.18, 0.7)], out);
    }
  }

  for (const name of Object.keys(H)) H[name] = INNER[name];

  // The red mark on top of the head, starboard of the crown (frame 41).
  {
    const [x0, x1] = [-1.15, -0.5];
    const [z0, z1] = [lerp(HEAD.aft, FACE_Z, 0.22), lerp(HEAD.aft, FACE_Z, 0.36)];
    quad(H.red, [[x0, archTop(x0) + 0.015, z0], [x1, archTop(x1) + 0.015, z0], [x1, archTop(x1) + 0.015, z1], [x0, archTop(x0) + 0.015, z1]], [0, 1, 0]);
  }

  // The marking on both flanks of the head, curved with them, and round it as frame 10 has it: the
  // dark spoked wheel hatch, the lattice gantry with its ladder, grab rails.
  const marks = { h: [0.18, 0.18 + LIVERY.high], z: [FACE_Z - 1.9 - LIVERY.wide, FACE_Z - 1.9] };
  const liveryMap = canvasTex(Math.round(LIVERY.wide * LIVERY.ppm), Math.round(LIVERY.high * LIVERY.ppm), livery);
  const markMaterial = new THREE.MeshStandardMaterial({ map: liveryMap, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const s of [1, -1]) {
    const patch = bin();
    const rows = 8;
    const zAt = (u) => (s > 0 ? lerp(marks.z[1], marks.z[0], u) : lerp(marks.z[0], marks.z[1], u));
    for (let r = 0; r < rows; r += 1) {
      const [a, b] = [onArch(lerp(marks.h[0], marks.h[1], r / rows)), onArch(lerp(marks.h[0], marks.h[1], (r + 1) / rows))];
      const p = (o, z) => [s * (o.x + 0.012), o.y, z];
      quad(patch, [p(a, zAt(0)), p(a, zAt(1)), p(b, zAt(1)), p(b, zAt(0))], [s * a.n[0], a.n[1], 0], [[0, r / rows], [1, r / rows], [1, (r + 1) / rows], [0, (r + 1) / rows]]);
    }
    const sheet = mesh(g, patch, markMaterial, 'bebop-hull-livery');
    sheet.receiveShadow = true;

    // Fittings, placed by where they sit on the canvas: u metres along it from its left, h over the deck.
    const spot = (u, h, off) => {
      const o = onArch(h);
      return add([s * o.x, o.y, zAt(u / LIVERY.wide)], times([s * o.n[0], o.n[1], 0], off));
    };
    // The wheel hatch, aft of the bars under the first B.
    {
      const [u, h] = [LIVERY.left - 0.5, marks.h[0] + 0.45];
      const o = onArch(h);
      const n = [s * o.n[0], o.n[1], 0];
      const along = [0, 0, s > 0 ? -1 : 1];
      const up = unit(cross(n, along));
      const centre = spot(u, h, 0.05);
      ring(H.iron, centre, [along, up], 0.33, { thick: 0.09, deep: 0.1, sides: 8, turn: Math.PI / 8 });
      ring(H.iron, add(centre, times(n, 0.03)), [along, up], 0.24, { thick: 0.05, deep: 0.05, sides: 14 });
      cap(H.dark, Array.from({ length: 14 }, (_, k) => add(add(centre, times(n, 0.01)), add(times(along, Math.cos((k / 14) * TAU) * 0.24), times(up, Math.sin((k / 14) * TAU) * 0.24)))), n);
      spokes(H.iron, add(centre, times(n, 0.03)), [along, up], 0.24, { count: 4, thick: 0.045, hub: 0.1, turn: Math.PI / 4 });
    }
    // The lattice gantry along the top left, and its ladder up toward the crown.
    {
      const hG = marks.h[1] + 0.12;
      const [u0, u1] = [0.05, 1.75];
      const [t0, t1] = [spot(u0, hG + 0.14, 0.16), spot(u1, hG + 0.14, 0.16)];
      const [b0, b1] = [spot(u0, hG - 0.14, 0.18), spot(u1, hG - 0.14, 0.18)];
      rod(H.iron, t0, t1, 0.035, 5);
      rod(H.iron, b0, b1, 0.035, 5);
      for (let k = 0; k < 6; k += 1) {
        rod(H.iron, mix(b0, b1, k / 6), mix(t0, t1, (k + 1) / 6), 0.022, 4);
        if (k % 2 === 0) rod(H.iron, mix(b0, b1, k / 6), spot(lerp(u0, u1, k / 6), hG - 0.14, 0), 0.025, 4);
      }
      const rails = [[0.95, 1.07], [1.3, 1.42]].map(([ua, ub]) => [spot(ua, hG + 0.14, 0.15), spot(ub, hG + 0.38, 0.08)]);
      for (const [foot, head] of rails) rod(H.iron, foot, head, 0.025, 5);
      for (let k = 1; k <= 4; k += 1) rod(H.iron, mix(...rails[0], k / 5), mix(...rails[1], k / 5), 0.018, 4);
    }
    // Grab rails on stand-offs: one along the top right, one low on the right.
    for (const [u0, u1, h] of [[2.9, 4.5, marks.h[1] + 0.05], [3.3, 4.6, marks.h[0] + 0.08]]) {
      rod(H.iron, spot(u0, h, 0.1), spot(u1, h, 0.1), 0.025, 5);
      for (const u of [u0 + 0.1, (u0 + u1) / 2, u1 - 0.1]) rod(H.iron, spot(u, h, 0), spot(u, h, 0.1), 0.03, 4);
    }
  }

  // The drum behind the head (frames 06, 41): the purple-grey ribbing, DRUM.ribs raised ribs round it in
  // two bands with a groove between, and its after face where it stands out past the aft hull.
  {
    const step = TAU / DRUM.ribs;
    const deep = 0.12;
    const profile = [];
    for (let k = 0; k < DRUM.ribs; k += 1) profile.push([DRUM.r, (k - 0.5) * step], [DRUM.r + deep, (k - 0.3) * step], [DRUM.r + deep, (k + 0.3) * step]);
    const ringAt = (z) => profile.map(([r, a]) => [Math.cos(a) * r, DRUM.y + Math.sin(a) * r, z]);
    const inner = (a, z) => [Math.cos(a) * DRUM.r, DRUM.y + Math.sin(a) * DRUM.r, z];
    const groove = lerp(DRUM.fore, DRUM.aft, 0.5);
    for (const [z0, z1] of [[DRUM.fore, groove + 0.07], [groove - 0.07, DRUM.aft]]) {
      const [a, b] = [ringAt(z0), ringAt(z1)];
      loft([a, b], () => H.drum);
      for (const [rr, z, f] of [[a, z0, 1], [b, z1, -1]]) {
        for (let k = 0; k < DRUM.ribs; k += 1) {
          const i = k * 3;
          quad(H.drum, [inner(profile[i + 1][1], z), inner(profile[i + 2][1], z), rr[i + 2], rr[i + 1]], [0, 0, f]);
        }
      }
    }
    const core = Array.from({ length: DRUM.ribs * 2 }, (_, k) => inner((k / (DRUM.ribs * 2)) * TAU, 0));
    loft([groove + 0.08, groove - 0.08].map((z) => core.map(([x, y]) => [x, y, z])), () => H.dark);
    cap(H.drum, core.map(([x, y]) => [x, y, DRUM.aft]), [0, 0, -1]);
  }

  // The aft hull from the drum to the engine bar (frames 04, 05), and down its top the pale channel,
  // narrowing forward over the drum to a point behind the head.
  {
    const section2 = mirrored([[0, AFT.low], [AFT.half - 0.25, AFT.low], [AFT.half, AFT.low + 0.3], [AFT.half, AFT.top - 0.9], [AFT.half - 0.7, AFT.top], [0, AFT.top]]);
    const count = section2.length;
    loft([AFT.fore, BAR.fore - 0.3].map((z) => section2.map(([x, y]) => [x, y, z])), (k) => (k < 2 || k >= count - 2 ? H.plate : H.hull));
    cap(H.hull, section2.map(([x, y]) => [x, y, AFT.fore]), [0, 0, 1]);
    const drumTop = (x) => DRUM.y + Math.sqrt(Math.max(0, (DRUM.r + 0.12) ** 2 - x * x));
    const stations = [[BAR.fore - 0.25, 1.6, AFT.top], [lerp(AFT.aft, AFT.fore, 0.5), 1.45, AFT.top], [AFT.fore, 1.2, AFT.top], [AFT.fore, 1.15, null], [lerp(DRUM.aft, DRUM.fore, 0.55), 0.55, null], [DRUM.fore - 0.45, 0.02, null]];
    const across = [[-1, 0.02], [-0.82, 0.13], [-0.6, 0.04], [0, 0.03], [0.6, 0.04], [0.82, 0.13], [1, 0.02]];
    const strips = stations.map(([z, w, y]) => across.map(([f, lift]) => [f * w, (y ?? drumTop(f * w)) + lift + 0.02, z]));
    for (let i = 0; i < strips.length - 1; i += 1) {
      for (let k = 0; k < across.length - 1; k += 1) quad(H.channel, [strips[i][k], strips[i][k + 1], strips[i + 1][k + 1], strips[i + 1][k]], [0, 1, -0.3]);
      for (const k of [0, across.length - 1]) {
        const [p, q] = [strips[i][k], strips[i + 1][k]];
        quad(H.channel, [p, q, [q[0], q[1] - 0.12, q[2]], [p[0], p[1] - 0.12, p[2]]], [Math.sign(p[0]), 0, 0]);
      }
    }
    poly(H.channel, [...strips[0], ...strips[0].slice().reverse().map(([x, y, z]) => [x, y - 0.12, z])], [0, 0, -1]);
    block(H.dark, [0, AFT.top + 0.07, lerp(AFT.aft, AFT.fore, 0.45)], SQUARE, [0.14, 0.03, 0.7], ['-v']);
  }

  // The airlock's outer hatch, low on the starboard flank of the aft hull under the nacelle (frame 40):
  // a round grey hatch in a red patch, a rim striped rust-red and dark round it, a ring of small
  // rivets inside its edge, a stepped boss in its middle and the lever reaching aft from the boss.
  {
    const c = [-(AFT.half + 0.01), AFT.low + 1.05, lerp(AFT.fore, AFT.aft, 0.5)];
    const around = (t, r, off) => add(c, [-off, Math.sin(t) * r, Math.cos(t) * r]);
    cap(H.bulkhead, Array.from({ length: 8 }, (_, k) => around((k / 8) * TAU + Math.PI / 8, 0.8, 0)), [-1, 0, 0]);
    for (let k = 0; k < 16; k += 1) {
      const [t0, t1] = [(k / 16) * TAU, ((k + 1) / 16) * TAU];
      quad(k % 2 ? H.dark : H.orange, [around(t0, 0.47, 0.008), around(t1, 0.47, 0.008), around(t1, 0.58, 0.008), around(t0, 0.58, 0.008)], [-1, 0, 0]);
    }
    drum(H.grey, add(c, [0.02, 0, 0]), add(c, [-0.08, 0, 0]), 0.44, 18);
    for (let k = 0; k < 16; k += 1) block(H.dark, around((k / 16) * TAU, 0.39, 0.083), SQUARE, [0.006, 0.011, 0.011], ['+u']);
    ring(H.dark, add(c, [-0.085, 0, 0]), [[0, 0, 1], [0, 1, 0]], 0.2, { thick: 0.025, deep: 0.02, sides: 14 });
    drum(H.grey, add(c, [-0.08, 0, 0]), add(c, [-0.13, 0, 0]), 0.13, 12);
    drum(H.dark, add(c, [-0.13, 0, 0]), add(c, [-0.16, 0, 0]), 0.06, 8);
    block(H.dark, add(c, [-0.15, 0, 0.17]), SQUARE, [0.02, 0.03, 0.17], ['+u']);
  }

  // The engine bar across the stern, the widest thing on her (frames 03, 04, 07): chamfered all round,
  // its bulged end housings taller and deeper; on its flat rear face four nozzles in six-sided
  // housings, their lips aft of the face; cold and dark at rest, blue-white at a burn with long white
  // beams aft (frame 05).
  const BEVEL = 0.38;
  const barRing = (x, high, bulge = 0) => {
    const [fore, aft, y, h] = [BAR.fore + bulge, BAR.aft, BAR.y, high / 2];
    const c = Math.min(BEVEL, h * 0.8);
    return [[fore, y - h + c], [fore, y + h - c], [fore - c, y + h], [aft + c, y + h], [aft, y + h - c], [aft, y - h + c], [aft + c, y - h], [fore - c, y - h]].map(([z, yy]) => [x, yy, z]);
  };
  const WAIST = NOZZLES.at(-1).x - NOZZLES.at(-1).r * 1.5;
  const stations = [[-BAR.half, POINT, 0], [-SHOULDER, BAR.endHigh, 0.2], [-BAR.end, BAR.endHigh, 0.2], [-BAR.end + 0.35, BAR.high, 0], [-WAIST, BAR.high, 0], [0, BAR.waist, -0.3], [WAIST, BAR.high, 0], [BAR.end - 0.35, BAR.high, 0], [BAR.end, BAR.endHigh, 0.2], [SHOULDER, BAR.endHigh, 0.2], [BAR.half, POINT, 0]];
  {
    const rings = stations.map(([x, h, b]) => barRing(x, h, b));
    for (let i = 0; i < rings.length - 1; i += 1) {
      const centre = mix(mid(rings[i]), mid(rings[i + 1]), 0.5);
      for (let k = 0; k < 8; k += 1) {
        if (k === 4) continue;
        const j = (k + 1) % 8;
        const corners = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
        const out = sub(mid(corners), centre);
        out[0] = 0;
        quad(k < 3 || k === 7 ? H.hull : H.plate, corners, out);
      }
    }
    cap(H.plate, rings[0], [-1, 0, 0]);
    cap(H.plate, rings.at(-1), [1, 0, 0]);
    // The rear face, open where the housings stand.
    const face = [...rings.map((r) => r[4]), ...rings.map((r) => r[5]).reverse()];
    const hex = (cx, rr, z) => Array.from({ length: 6 }, (_, k) => [cx + Math.cos((k / 6) * TAU) * rr, BAR.y + Math.sin((k / 6) * TAU) * rr, z]);
    const holes = [1, -1].flatMap((s) => NOZZLES.map(({ x, r }) => hex(s * x, r * 1.12, STERN)));
    poly(H.plate, face, [0, 0, -1], holes);
  }
  const cores = [];
  const beams = [];
  const coreMaterial = basic('#1A1C20', { fog: false });
  const beamMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false, toneMapped: false, opacity: 0 });
  for (const s of [1, -1]) {
    for (const { x, r } of NOZZLES) {
      const c = [s * x, BAR.y, STERN];
      // The six-sided housing standing out of the rear face, its inner wall dark.
      const hexAt = (rr, z) => Array.from({ length: 6 }, (_, k) => [c[0] + Math.cos((k / 6) * TAU) * rr, c[1] + Math.sin((k / 6) * TAU) * rr, z]);
      const [outer, inner, back] = [hexAt(r * 1.36, STERN - 0.08), hexAt(r * 1.12, STERN - 0.08), hexAt(r * 1.36, STERN)];
      for (let k = 0; k < 6; k += 1) {
        const j = (k + 1) % 6;
        quad(H.hull, [outer[k], outer[j], inner[j], inner[k]], [0, 0, -1]);
        const side = sub(mid([outer[k], outer[j]]), c);
        quad(H.hull, [back[k], back[j], outer[j], outer[k]], [side[0], side[1], 0]);
      }
      lathe(H.dark, [[r * 1.12, STERN - 0.08], [r * 1.12, STERN + 0.42]], [c[0], c[1]], { sides: 6 });
      lathe(H.dark, [[r * 1.12, STERN + 0.42], [r, STERN + 0.42]], [c[0], c[1]], { sides: 6 });
      // The nozzle: its lip, its throat into the bar, the vane across it, the core that glows.
      lathe(H.grey, [[r, STERN + 0.42], [r, STERN - 0.1], [r * 0.84, STERN - 0.1], [r * 0.84, STERN + 0.4]], [c[0], c[1]], { sides: 18 });
      block(H.grey, [c[0], c[1], STERN + 0.1], SQUARE, [r * 0.86, 0.05, 0.14]);
      const core = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 18), coreMaterial);
      core.position.set(c[0], c[1], STERN + 0.38);
      core.rotation.y = Math.PI;
      core.name = 'bebop-hull-core';
      g.add(core);
      cores.push(core);
      for (const [r0, r1, bright] of [[r * 0.9, r * 1.9, 0.42]]) {
        const geometry = new THREE.CylinderGeometry(r0, r1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2);
        const p = geometry.attributes.position;
        const colours = [];
        for (let i = 0; i < p.count; i += 1) {
          const fade = (1 + p.getZ(i)) ** 3 * bright;
          colours.push(fade, fade, fade);
        }
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        const beam = new THREE.Mesh(geometry, beamMaterial);
        beam.position.set(c[0], c[1], STERN - 0.1);
        beam.name = 'bebop-hull-beam';
        beam.renderOrder = 2;
        g.add(beam);
        beams.push(beam);
      }
    }
  }

  // The four fixed fins at the bar's ends, one up and one down each side (frames 03, 04, 07, 08):
  // blades raked back from their roots, red lamps at their tips that blink slowly.
  const tipLamps = [];
  {
    const zc = (BAR.fore + BAR.aft) / 2;
    const tipLamp = basic('#FF3A2E', { fog: false });
    for (const s of [1, -1]) {
      for (const up of [1, -1]) {
        const root = BAR.y + up * (barHalf(FINS.x + 0.11) - 0.05);
        const tip = up > 0 ? FINS.up : FINS.down;
        const lead = zc + FINS.root / 2;
        const at = (f) => lerp(root, tip, f);
        const trail = zc - FINS.root / 2;
        const outline2 = [[lead, root], [lead - FINS.rake * 0.2, at(0.4)], [lead - FINS.rake * 0.55, at(0.75)], [lead - FINS.rake, tip - up * 0.22], [lead - FINS.rake - FINS.tip * 0.4, tip], [lead - FINS.rake - FINS.tip, tip - up * 0.12], [trail + FINS.rake * 0.42, at(0.6)], [trail + 0.12, at(0.25)], [trail, root]];
        prism(H.hull, [s * FINS.x, 0, 0], [[0, 0, 1], [0, 1, 0]], outline2, 0.22, H.plate);
        const lampAt = [s * FINS.x, tip, lead - FINS.rake - FINS.tip * 0.4];
        const lamp = ball(g, 0.1, tipLamp, ...lampAt, 8, 6, false);
        const halo = glow(g, '#FF3A2E', 0.8, ...lampAt, 0.9);
        tipLamps.push({ lamp, halo });
      }
    }
  }

  // The fan nacelles, one each side (frames 02, 06, 41): a flared bell mouth facing forward with a
  // bladed fan in its throat, narrowing aft into the end of the engine bar; a web joins each to the aft
  // hull.
  {
    const N = NACELLES;
    const profile = [
      [N.throat * 0.95, N.mouth - 0.85], [N.throat * 1.05, N.mouth - 0.35], [N.r * 0.9, N.mouth - 0.04], [N.r, N.mouth],
      [N.r * 0.97, N.mouth - 0.3], [N.r * 0.82, N.mouth - 1.0], [N.throat * 1.02, N.mouth - 1.8], [N.throat, N.mouth - 2.6], [N.throat * 1.06, BAR.fore - 0.2],
    ];
    for (const s of [1, -1]) {
      const c = [s * N.x, N.y];
      lathe(H.hull, profile, c, { sides: 24, power: 2.6 });
      const fanZ = N.mouth - 0.85;
      cap(H.dark, Array.from({ length: 24 }, (_, k) => [c[0] + Math.cos((k / 24) * TAU) * N.throat, c[1] + Math.sin((k / 24) * TAU) * N.throat, fanZ - 0.1]), [0, 0, 1]);
      lathe(H.grey, [[0.02, fanZ + 0.35], [0.24, fanZ + 0.05], [0.26, fanZ - 0.1]], c, { sides: 12 });
      for (let k = 0; k < N.fan; k += 1) {
        const a = (k / N.fan) * TAU;
        const at = (rr, da, z) => [c[0] + Math.cos(a + da) * rr, c[1] + Math.sin(a + da) * rr, z];
        quad(H.blade, [at(0.24, 0, fanZ + 0.05), at(N.throat * 0.93, 0.05, fanZ + 0.08), at(N.throat * 0.93, 0.32, fanZ - 0.08), at(0.24, 0.22, fanZ - 0.05)], [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2), 0.4]);
      }
      const [x0, x1] = [s * (AFT.half - 0.1), s * (N.x - N.throat * 0.9)];
      block(H.hull, [(x0 + x1) / 2, N.y, (N.mouth - 1.4 + BAR.fore) / 2], SQUARE, [Math.abs(x1 - x0) / 2, 0.22, (N.mouth - 1.4 - BAR.fore) / 2]);
    }
  }

  // The two deck cranes on top behind the head (frames 02, 07, 11, 14): each two light-grey box beams
  // side by side, pierced along their far faces with rows of rounded openings, rising forward from a
  // clamp head with a ring on its pedestal to rounded ends; a stay rod from a post on the clamp head;
  // the anchor shaft is stowed inside and shows only when fired (frame 12).
  {
    const [pz, py] = CRANES.pivot;
    const [tz, ty] = CRANES.tip;
    const along = unit([0, ty - py, tz - pz]);
    const up = [0, along[2], -along[1]];
    const length = Math.hypot(ty - py, tz - pz);
    const [wide, deep] = CRANES.beam;
    const gap = 0.05;
    const holes = 6;
    for (const s of [1, -1]) {
      for (const side of [-1, 1]) {
        const x = s * CRANES.x + side * (wide + gap) / 2;
        const outward = side * s > 0 ? 1 : -1;
        const o = [x, py, pz];
        const p = (a, b, dx = 0) => add(add(add(o, times(along, a)), times(up, b)), [dx, 0, 0]);
        const [a0, a1] = [-0.3, length];
        // The face away from its twin, with the openings cut through to a darker floor.
        const xf = (outward * wide) / 2;
        const contour = [[a0, -deep / 2], [a1, -deep / 2], [a1, deep / 2], [a0, deep / 2]];
        const span = (a1 - 0.45 - (a0 + 0.75)) / holes;
        const openings = Array.from({ length: holes }, (_, k) => {
          const [l, r] = [a0 + 0.75 + k * span + 0.06, a0 + 0.75 + (k + 1) * span - 0.06];
          const [lo, hi, cr] = [-deep * 0.36, deep * 0.36, 0.06];
          return [[l + cr, lo], [r - cr, lo], [r, lo + cr], [r, hi - cr], [r - cr, hi], [l + cr, hi], [l, hi - cr], [l, lo + cr]];
        });
        const all = [...contour, ...openings.flat()];
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour.map(([a, b]) => new THREE.Vector2(a, b)), openings.map((hole) => hole.map(([a, b]) => new THREE.Vector2(a, b))))) {
          tri(H.crane, [p(...all[i], xf), p(...all[j], xf), p(...all[k], xf)], [outward, 0, 0]);
        }
        for (const hole of openings) {
          const sink = (pt) => p(pt[0], pt[1], xf - outward * 0.09);
          const cIn = hole.reduce(([sa, sb], [a, b]) => [sa + a / hole.length, sb + b / hole.length], [0, 0]);
          for (let k = 0; k < hole.length; k += 1) {
            const [q0, q1] = [hole[k], hole[(k + 1) % hole.length]];
            quad(H.craneIn, [p(...q0, xf), p(...q1, xf), sink(q1), sink(q0)], sub(p(...cIn, xf), p((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, xf)));
          }
          poly(H.craneIn, hole.map(sink), [outward, 0, 0]);
        }
        // The rest of the beam: its other face, top, bottom and ends; a rounded end forward.
        const xi = -xf;
        quad(H.crane, [p(a0, -deep / 2, xi), p(a1, -deep / 2, xi), p(a1, deep / 2, xi), p(a0, deep / 2, xi)], [-outward, 0, 0]);
        quad(H.crane, [p(a0, deep / 2, xf), p(a1, deep / 2, xf), p(a1, deep / 2, xi), p(a0, deep / 2, xi)], up);
        quad(H.crane, [p(a0, -deep / 2, xf), p(a1, -deep / 2, xf), p(a1, -deep / 2, xi), p(a0, -deep / 2, xi)], times(up, -1));
        quad(H.crane, [p(a0, -deep / 2, xf), p(a0, deep / 2, xf), p(a0, deep / 2, xi), p(a0, -deep / 2, xi)], times(along, -1));
        const end = Array.from({ length: 9 }, (_, k) => {
          const t = -Math.PI / 2 + (k / 8) * Math.PI;
          return [a1 + Math.cos(t) * deep / 2, Math.sin(t) * deep / 2];
        });
        for (let k = 0; k < end.length - 1; k += 1) {
          const [q0, q1] = [end[k], end[k + 1]];
          quad(H.crane, [p(...q0, xf), p(...q1, xf), p(...q1, xi), p(...q0, xi)], add(times(along, (q0[0] + q1[0]) / 2 - a1), times(up, (q0[1] + q1[1]) / 2)));
          tri(H.crane, [p(a1, 0, xf), p(...q0, xf), p(...q1, xf)], [outward, 0, 0]);
          tri(H.crane, [p(a1, 0, xi), p(...q0, xi), p(...q1, xi)], [-outward, 0, 0]);
        }
      }
      // The clamp head on its pedestal, the ring on top of it, the post and the stay rod.
      const x = s * CRANES.x;
      const head = [x, py, pz];
      block(H.crane, head, [[1, 0, 0], up, along], [wide + gap / 2 + 0.12, deep / 2 + 0.16, 0.5]);
      block(H.crane, add(head, times(along, 0.55)), [[1, 0, 0], up, along], [wide + gap / 2 + 0.05, deep / 2 + 0.07, 0.1]);
      const foot = AFT.top - 0.6;
      block(H.hull, [x, (foot + py) / 2, pz], SQUARE, [0.5, (py - foot) / 2, 0.55], ['-v']);
      const torus = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 14), mat.crane);
      torus.position.set(x + s * 0.12, py + deep / 2 + 0.36, pz - 0.05);
      torus.rotation.y = Math.PI / 2;
      torus.castShadow = true;
      torus.name = 'bebop-hull-crane-ring';
      g.add(torus);
      const postTop = add(head, add(times(up, 1.35), times(along, -0.2)));
      rod(H.crane, add(head, times(up, deep / 2 + 0.1)), postTop, 0.07, 6);
      rod(H.grey, postTop, add(add(head, times(along, length * 0.72)), times(up, deep / 2)), 0.032, 5);
    }
  }

  // Every heap into one mesh of its material; the planking with its own painted canvas.
  for (const [name, into] of Object.entries(H)) made(g, into, mat[name], name, !['ink', 'window', 'red'].includes(name));
  // The head's face, peak, bay and hood: their own materials, written off for any eye inside the
  // head (the bridge's and the hangar's windows), drawn for every other.
  const outerMats = {};
  for (const [name, into] of Object.entries(OUTER_HEAPS)) {
    if (!into.position.length) continue;
    outerMats[name] = mat[name].clone();
    const m = made(g, into, outerMats[name], `outer-${name}`, !['ink', 'window', 'red'].includes(name));
    m.onBeforeRender = (renderer, scene, camera, geometry, material) => outerHide(m, camera, material);
    m.onAfterRender = (renderer, scene, camera, geometry, material) => outerShow(material);
  }
  const planks = std('#FFFFFF', { rough: 0.75, flat: false });
  planks.map = canvasTex(Math.round(2 * DECK_HALF * PLANKS), Math.round((DECK_END - FACE_Z) * PLANKS), deckPaint);
  planks.emissiveMap = planks.map;
  planks.emissive.set('#000000');
  const deckMesh = mesh(g, deck, planks, 'bebop-hull-deck');
  deckMesh.receiveShadow = true;

  // Ground equipment, left on the berth when she flies: the padded cradles under her belly, and the
  // dock stair beside her port bow up to the flight deck.
  const cradles = ground(g);
  cradles.name = 'bebop-cradles';
  {
    const steel = bin();
    const pad = bin();
    for (const { z, top } of CRADLES) {
      const under = z >= AFT.fore ? bowHalf(z)[1][0] : AFT.half - 0.5;
      for (const s of [1, -1]) {
        const x = s * under * 0.55;
        block(steel, [x, (top - 0.14) / 2, z], SQUARE, [0.3, (top - 0.14) / 2, 0.28], ['-v']);
        block(steel, [x, 0.06, z], SQUARE, [0.48, 0.06, 0.45], ['-v']);
        block(pad, [x, top - 0.07, z], SQUARE, [0.36, 0.07, 0.34]);
      }
      block(steel, [0, 0.09, z], SQUARE, [under * 0.55, 0.07, 0.12], ['-v']);
    }
    made(cradles, steel, mat.steel, 'cradle');
    made(cradles, pad, mat.pad, 'cradle-pad');
  }
  const dock = ground(g);
  dock.name = 'bebop-dock';
  {
    const tread = bin();
    const frame = bin();
    const rails = bin();
    const [x0, x1] = DOCK.x;
    const [tx0, tx1] = DOCK.top.x;
    const [tz0, tz1] = DOCK.top.z;
    // The treads, each one's top at dockY over its run.
    for (let k = 1; k <= DOCK.risers; k += 1) {
      const z = DOCK.foot - (k - 0.5) * DOCK.run;
      block(tread, [(x0 + x1) / 2, dockY(z) - 0.025, z], SQUARE, [(x1 - x0) / 2 - 0.05, 0.025, DOCK.run / 2 + 0.01]);
    }
    // The top platform over the hull's shoulder and through the bulwark's gap, a hair over the deck.
    block(tread, [(tx0 + tx1) / 2, DECK - 0.025, (tz0 + tz1) / 2], SQUARE, [(tx1 - tx0) / 2, 0.055, (tz1 - tz0) / 2]);
    // The stringers either side, the posts under the stair's head and the platform, a brace.
    for (const x of [x0 + 0.04, x1 - 0.04]) {
      const [a, b] = [[x, -0.05, DOCK.foot], [x, DECK - 0.05, DOCK.head]];
      block(frame, mix(a, b, 0.5), [unit(sub(b, a)), unit(cross([1, 0, 0], sub(b, a))), [1, 0, 0]], [Math.hypot(...sub(b, a)) / 2, 0.14, 0.04]);
    }
    for (const [x, z] of [[x0 + 0.06, DOCK.head + 0.1], [x1 - 0.06, DOCK.head + 0.1], [x1 - 0.06, tz0 + 0.1], [beamAt(tz0) + 0.12, tz0 + 0.1]]) {
      block(frame, [x, (DECK - 0.08) / 2, z], SQUARE, [0.05, (DECK - 0.08) / 2, 0.05], ['-v']);
    }
    block(frame, [x1 - 0.06, DECK * 0.5, (tz0 + DOCK.head) / 2], [[1, 0, 0], unit([0, 1, 1]), unit([0, -1, 1])], [0.035, Math.hypot(DECK, DOCK.head - tz0) * 0.42, 0.035]);
    // Grey pipe handrails on its two long sides only. The port one along the stair stops short of the
    // straight way up from where the owner stands to the gate, which crosses that side near the head.
    const high = 0.95;
    const run = (x, from, to, yAt) => {
      const [a, b] = [[x, yAt(from) + high, from], [x, yAt(to) + high, to]];
      rod(rails, a, b, 0.03, 6);
      rod(rails, add(a, [0, -high / 2, 0]), add(b, [0, -high / 2, 0]), 0.022, 5);
      const posts = Math.max(2, Math.round(Math.abs(from - to) / 1.2) + 1);
      for (let k = 0; k < posts; k += 1) {
        const q = mix(a, b, k / (posts - 1));
        rod(rails, q, add(q, [0, -high, 0]), 0.026, 5);
      }
    };
    const nosing = (z) => DECK * clamp((DOCK.foot - z) / (DOCK.foot - DOCK.head));
    run(x0 + 0.03, DOCK.foot - 0.05, DOCK.head, nosing);
    run(x1 - 0.03, DOCK.foot - 0.05, wayZ(x1) + 0.45, nosing);
    run(x1 - 0.03, tz1 - 0.05, tz0 + 0.05, () => DECK);
    made(dock, tread, mat.steel, 'dock-tread');
    made(dock, frame, mat.stand, 'dock-frame');
    made(dock, rails, mat.rail, 'dock-rail');
  }

  // The paint as it is, and as it is to read in orbit's hard sun (tone below).
  const tint = [...Object.keys(ORBIT).filter((name) => mat[name]).map((name) => [name, mat[name]]), ...Object.entries(outerMats).filter(([name]) => name in ORBIT)]
    .map(([name, m]) => ({ m, base: m.color.clone(), emit: m.emissive.clone(), lift: m.emissiveIntensity, orbit: new THREE.Color(ORBIT[name]) }));

  // The hull at rest: the gate shut, the nozzles cold, the beams in, the fin lamps lit.
  tint.push({ m: planks, base: planks.color.clone(), emit: planks.emissive.clone(), lift: planks.emissiveIntensity, orbit: new THREE.Color(ORBIT.planks) });
  const parts = { gate, hollow, panes, nozzles: { cores, beams, material: coreMaterial, beamMaterial }, lamps: tipLamps, dock, cradles, tint, toned: false };
  BUILT.add(new WeakRef(parts));
  doors(0, parts);
  burn(parts, 0);
  return parts;
}

///////////////
// What moves
///////////////

// The gate, 0 shut to 1 rolled up behind the lintel: each slat rides up and is gone once it is in.
export function doors(ajar, parts) {
  const open = clamp(ajar);
  const slat = (GATE.high - GATE.low) / GATE.slats;
  const rise = (GATE.high - GATE.low) * open;
  for (const [i, piece] of (parts.gate?.userData.slats ?? []).entries()) {
    const base = GATE.low + i * slat + rise;
    const shown = Math.min(slat, GATE.high - base);
    piece.visible = shown > 0.01;
    piece.scale.y = Math.max(0.01, shown / slat);
    piece.position.y = base + Math.max(0.01, shown) / 2;
  }
  if (parts.hollow) parts.hollow.visible = open <= 0;
}

// The nozzles, 0 cold to 1 at full burn: dark when cold, blue-white as they light, white at the top;
// past 0.4 the long white beams run aft, longer and brighter as it grows.
export const BEAM_LONG = 16;
const COLD = new THREE.Color('#1A1C20');
const HOT = new THREE.Color(BURN);
const WHITE = new THREE.Color('#F4FAFF');
export function burn(parts, level) {
  const k = clamp(level);
  const nozzles = parts.nozzles;
  if (!nozzles) return;
  nozzles.material.color.copy(k < 0.6 ? COLD.clone().lerp(HOT, k / 0.6) : HOT.clone().lerp(WHITE, (k - 0.6) / 0.4));
  const beam = clamp((k - 0.4) / 0.6);
  nozzles.beamMaterial.opacity = 0.5 * beam;
  for (const b of nozzles.beams) {
    b.visible = beam > 0.01;
    b.scale.set(1, 1, b.visible ? BEAM_LONG * (0.35 + 0.65 * beam) : 0.001);
  }
}

// How hard the engines burn by what the ship is doing: cold on the berth, lighting as she lifts, full
// in the gate jump, easing in the drop, a steady burn in orbit.
export function driveLevel(drive = {}, t = 0) {
  const flight = clamp(drive.flight ?? 0);
  switch (drive.phase) {
    case 'lift': return drive.outside === 'orbit' ? 0.15 + 0.5 * flight : 0.5 * flight;
    case 'jump': return 1;
    case 'drop': return 0.5 + 0.5 * flight;
    case 'orbit': return 0.55 + 0.03 * Math.sin(t * 1.3);
    case 'land': return 0.5 * Math.min(1, flight / 0.6);
    default: return 0;
  }
}

// In orbit the sun is hard and coloured: the paint is pinker and less saturated there and lifted by
// its own colour, so she reads the even pink-tan to salmon-brown of frames 04, 05 and 41 under any
// sun, and the deck keeps its lilac-grey.
const ORBIT = { hull: '#9A7C74', plate: '#7E6660', head: '#AC968A', lilac: '#958EB0', drum: '#766A84', crane: '#B8B8B6', planks: '#B8B2CC' };
const ORBIT_LIFT = 0.24;
// Every hull built, so the one in the system's scene is toned as well as the berthed one the cabin
// drives: each build is its own set of materials.
const BUILT = new Set();
const SUN = new THREE.Color();
function tone(parts, orbit, sky = null) {
  const key = orbit ? `orbit ${sky ?? ''}` : 'berth';
  for (const ref of [...BUILT]) {
    const built = ref.deref();
    if (!built) {
      BUILT.delete(ref);
      continue;
    }
    if (built.toned === key) continue;
    built.toned = key;
    // In orbit the paint is divided by the sun's colour (its strongest channel kept at one), so a
    // saturated sun does not turn the tan brick orange or olive; the glow lifts it the same pink.
    SUN.set(orbit && sky ? sky : '#FFFFFF');
    const top = Math.max(SUN.r, SUN.g, SUN.b, 1e-3);
    const [r, g, b] = [SUN.r / top, SUN.g / top, SUN.b / top].map((c) => Math.max(0.45, c));
    for (const { m, base, emit, lift, orbit: hue } of built.tint ?? []) {
      if (!orbit) {
        m.color.copy(base);
        m.emissive.copy(emit);
        m.emissiveIntensity = lift;
        continue;
      }
      m.color.setRGB(hue.r / r, hue.g / g, hue.b / b);
      const over = Math.max(m.color.r, m.color.g, m.color.b);
      if (over > 1) m.color.multiplyScalar(1 / over);
      m.emissive.copy(hue);
      m.emissiveIntensity = ORBIT_LIFT;
    }
  }
}

// Everything the hull does as the ship is flown, from what the cabin is doing (drive) and the time:
// the paint's tone, the burn, and the fin-tip lamps blinking slowly.
export function drive(parts, state = {}, t = 0) {
  tone(parts, state.outside === 'orbit', state.sky);
  burn(parts, driveLevel(state, t));
  const on = ((t % 2.4) + 2.4) % 2.4 < 0.8;
  for (const { lamp, halo } of parts.lamps ?? []) {
    lamp.visible = on;
    halo.visible = on;
  }
}
