// The Bebop's exterior, in metres with +z forward and +x to port.
// The measured sill, boarding route and bridge bay come from plan.js.
import { THREE, std, basic, ball, glow, canvasTex, text } from '../../../storyboard/rig.js';
import { BURN } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';
import {
  PROW, STERN, DECK, KEEL, FACE_Z, DECK_END, BEAM, DECK_HALF, BULWARK, deckHalf, beamAt, HEAD,
  GATE, SILL, DRUM, AFT, BAR, NOZZLES, FINS, NACELLES, CRANES, TURRETS, DOCK, dockY, CRADLES, THRESHOLD,
  HULL_PANES, BAY, GROW, PORCH,
} from './plan.js';
import { bin, quad, block, rod, pipe, mesh, ring, spokes, hash, unit, COLOURS } from './kit.js';

// hangar.js and the walks read the gate, the face and the deck from here.
export { GATE, FACE_Z, DECK, SILL };

const TAU = Math.PI * 2;
const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// Warm tan to brown plate, the head paler sand, as the series' lit stills have her (frames 04, 05,
// 06, 09, 10, 41); ACCENT is the red of the BeBop script.
export const PAINT = { hull: '#8E7A5E', plate: '#6C5C47', dark: '#2B2520', rough: 0.82, metal: 0.05 };
export const ACCENT = '#C2302A';
const SHADE = {
  head: '#B9A783',     // the head's pale sand (frames 14, 15, 18)
  belt: '#615846',     // the head's olive-brown marking panel (frame 10)
  drum: '#6E6680',     // the drum's purple-grey ribbing (frames 06, 41)
  crane: '#C9CBC6',    // the deck cranes' light grey (frame 11)
  craneIn: '#8E908C',  // the floors of their openings
  turret: '#353943',   // the ball turrets' near-black (frame 01)
  channel: '#C6C8C8',  // the pale channel down the aft hull's top (frame 04)
  frame: '#3B3530',    // its heavy dark frames and wheel frames (frame 24)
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

// The keel is deepest under the head and rises into the prow's overhanging beak.
const FOOT = DECK - 0.53;
const BEND = Math.log((CRADLES[0].top - KEEL) / (FOOT - KEEL)) / Math.log((CRADLES[0].z - FACE_Z) / (PROW - FACE_Z));
export const keelAt = (z) => KEEL + (FOOT - KEEL) * clamp((z - FACE_Z) / (PROW - FACE_Z)) ** BEND;
export const topAt = (z) => DECK - 0.13 * clamp((z - DECK_END) / (PROW - DECK_END)) ** 1.5;

const ARCH_STEPS = 24;
const BROW = 6.81;

// At each station the bilge curves into a pronounced V. Its shoulder carries the deck at full height.
function bowHalf(z) {
  const b = beamAt(z);
  const k = keelAt(z);
  const top = topAt(z);
  const up = (f) => lerp(k, top, f);
  const edge = Math.min(deckHalf(z) + BULWARK.thick, b - 0.025);
  const fall = 0.68 * clamp((b - edge) / 0.8) * clamp(z - FACE_Z);
  return [[0, k], [0.16 * b, up(0.035)], [0.46 * b, up(0.28)], [0.81 * b, up(0.60)],
    [b, up(0.84)], [0.98 * b, Math.max(up(0.87), top - fall)], [edge, top - 0.005], [0, top - 0.025]];
}

function flankX(z, y) {
  const half = bowHalf(z).slice(0, 6);
  for (let i = 1; i < half.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [half[i - 1], half[i]];
    if (y <= y1 || i === half.length - 1) return lerp(x0, x1, clamp((y - y0) / Math.max(1e-6, y1 - y0)));
  }
  return half.at(-1)[0];
}

function flankNormal(z, y) {
  const e = 0.035;
  const dx = (flankX(z, y + e) - flankX(z, y - e)) / (2 * e);
  const dz = (flankX(z + e, y) - flankX(z - e, y)) / (2 * e);
  return unit([1, -dx, -dz]);
}

function bowShoulder(x, z) {
  const top = bowHalf(z).slice(4).reverse();
  for (let i = 1; i < top.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [top[i - 1], top[i]];
    if (x <= x1 || i === top.length - 1) return lerp(y0, y1, clamp((x - x0) / (x1 - x0)));
  }
}

// The head's tapered arch and its short rounded brow use the same cross sections as the livery.
const HEAD_DOOR = { half: 3.48, rise: 2.55 };
const HEAD_BODY = { half: 3.66, rise: 3.16 };
const headProfile = ({ half, rise }) => Array.from({ length: ARCH_STEPS + 1 }, (_, k) => {
  const a = (k / ARCH_STEPS) * Math.PI;
  return [half * Math.cos(a), DECK + rise * Math.sin(a) ** 0.84];
});
const HEAD_FLANK = headProfile(HEAD_BODY).slice(0, ARCH_STEPS / 2 + 1);
function onArch(h) {
  const y = DECK + h;
  for (let i = 1; i < HEAD_FLANK.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [HEAD_FLANK[i - 1], HEAD_FLANK[i]];
    if (y <= y1 || i === HEAD_FLANK.length - 1) {
      return { x: lerp(x0, x1, clamp((y - y0) / (y1 - y0))), y, n: unit([y1 - y0, x0 - x1, 0]) };
    }
  }
}
const archTop = (x) => DECK + HEAD_BODY.rise * Math.sqrt(Math.max(0, 1 - (x / HEAD_BODY.half) ** 2)) ** 0.84;

// The engine bar's ends come to a blunt point outboard of the large nozzles' housings, as frame 03
// has them seen from astern: full height to SHOULDER, POINT tall at the bar's end. barHalf(x) is its
// half height at |x| there.
const SHOULDER = 6.36;
const POINT = 0.68;
const barHalf = (x) => lerp(3.15, POINT, clamp((Math.abs(x) - SHOULDER) / (BAR.half - SHOULDER))) / 2;
const BAND = { fore: DRUM.fore - 0.48, aft: DRUM.aft, y: 2.73, r: 2.41 };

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
  if (material.map === plateTexture) {
    for (let i = 0; i < into.position.length; i += 9) {
      const p = into.position.slice(i, i + 3);
      const [nx, ny, nz] = cross(sub(into.position.slice(i + 3, i + 6), p), sub(into.position.slice(i + 6, i + 9), p)).map(Math.abs);
      const [u, v] = ny >= Math.max(nx, nz) ? [0, 2] : nx >= nz ? [2, 1] : [0, 1];
      for (let k = 0; k < 3; k += 1) {
        const j = i + k * 3;
        into.uv[j / 3 * 2] = into.position[j + u];
        into.uv[j / 3 * 2 + 1] = into.position[j + v];
      }
    }
  }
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
  const seam = 'rgba(35,24,20,0.46)';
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
    run.addColorStop(0, hash(i * 9.1) < 0.35 ? 'rgba(131,54,29,0.37)' : 'rgba(46,36,26,0.2)');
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
  const material = std(color, { rough: o.rough ?? PAINT.rough, metal: o.metal ?? PAINT.metal, emissive: color, ei: o.lift ?? LIFT, flat: false });
  material.map = plateMap();
  material.emissiveMap = plateMap();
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
    for (let z = 0.55 + hash(i + 6) * 2.8; z < DECK_END - FACE_Z; z += 3.2) {
      pen.fillRect(x, h - z * P, plank * P, 1);
    }
  }
  pen.strokeStyle = 'rgba(28,24,34,0.85)';
  pen.lineWidth = 0.014 * P;
  for (const radius of [0.96, 1, 0.12]) {
    pen.beginPath();
    pen.arc(X(0), Y(RING_Z), radius * P, 0, TAU);
    pen.stroke();
  }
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

// The marking on the head's flank: broad red brush strokes, tall B's, a yellow serial tucked below
// the final letters, and five rows of short yellow
// bars in two columns under the first B. The canvas is LIVERY metres; its left is forward on the port
// flank and aft on the starboard one, so it reads left to right on both.
const LIVERY = { wide: 4.8, high: 1.85, left: 0.47, ppm: 145 };
function livery(pen, w, h) {
  const x = w / 480;
  const y = h / 185;
  pen.save();
  pen.scale(x, y);
  pen.transform(1, -0.035, -0.19, 1, 32, 10);
  pen.strokeStyle = '#8F2F28';
  pen.lineCap = 'butt';
  pen.lineJoin = 'round';
  pen.lineWidth = 13;
  for (const [bx, by] of [[38, 22], [206, 13]]) {
    pen.beginPath();
    pen.moveTo(bx, by + 102);
    pen.lineTo(bx + 8, by);
    pen.bezierCurveTo(bx + 88, by - 4, bx + 76, by + 35, bx + 12, by + 44);
    pen.bezierCurveTo(bx + 88, by + 54, bx + 100, by + 113, bx, by + 102);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(126, 95);
  pen.bezierCurveTo(155, 94, 196, 87, 186, 76);
  pen.bezierCurveTo(168, 53, 120, 87, 121, 107);
  pen.bezierCurveTo(129, 130, 173, 127, 189, 108);
  pen.stroke();
  pen.beginPath();
  pen.ellipse(320, 51, 28, 22, -0.16, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(372, 81);
  pen.lineTo(373, 24);
  pen.bezierCurveTo(416, 12, 433, 33, 412, 52);
  pen.bezierCurveTo(400, 64, 380, 55, 373, 48);
  pen.stroke();
  pen.restore();
  text(pen, '268170', 364 * x, 111 * y, { font: 'italic 700 ' + Math.round(25 * y) + 'px ' + FACE, color: '#DAB552', align: 'center', base: 'alphabetic' });
  pen.fillStyle = '#CEA951';
  for (let i = 0; i < 5; i += 1) {
    const yy = (135 + i * 7) * y;
    pen.fillRect((116 - i) * x, yy, (19 + 5 * hash(i)) * x, 2.6 * y);
    pen.fillRect(148 * x, yy, (32 - i * 4) * x, 2.6 * y);
  }
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 280; i += 1) {
    const chip = hash(i * 15.01);
    pen.fillStyle = `rgba(0,0,0,${0.28 + 0.67 * chip})`;
    pen.fillRect(w * hash(i * 3.9), h * hash(i * 10.3), 1 + 8 * chip, 1 + 3 * chip);
  }
  pen.globalCompositeOperation = 'source-over';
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
  const inside = EYE_AT.z > HEAD.aft && EYE_AT.z < FACE_Z - 0.1 && Math.abs(EYE_AT.x) < BEAM && EYE_AT.y > DECK && EYE_AT.y < BROW + 0.45;
  material.colorWrite = !inside;
  material.depthWrite = !inside && !material.transparent;
}
function outerShow(material) {
  material.colorWrite = true;
  material.depthWrite = !material.transparent;
}

export function build(g) {
  const mat = {
    hull: skin(PAINT.hull),
    plate: skin(PAINT.plate),
    belly: skin('#5B4B3D', { lift: 0.034 }),
    head: skin(SHADE.head),
    belt: skin(SHADE.belt),
    channel: skin(SHADE.channel, { rough: 0.5, metal: 0.3 }),
    dark: std(PAINT.dark, { rough: 0.7, flat: false }),
    lilac: std(COLOURS.lilac, { rough: 0.7, emissive: COLOURS.lilac, ei: LIFT * 1.5, flat: false }),
    drum: skin(SHADE.drum),
    crane: skin(SHADE.crane, { rough: 0.6, metal: 0.15 }),
    craneIn: std(SHADE.craneIn, { rough: 0.7, flat: false }),
    turret: std(SHADE.turret, { rough: 0.35, metal: 0.25, emissive: SHADE.turret, ei: LIFT * 2, flat: false }),
    glass: basic('#403936', { opacity: 0.22, fog: false }),
    frame: std(SHADE.frame, { rough: 0.5, metal: 0.23, emissive: SHADE.frame, ei: 0.22, flat: false }),
    window: std('#314963', { rough: 0.36, metal: 0.16, emissive: '#233754', ei: 0.18, flat: false }),
    red: std(ACCENT, { rough: 0.6, flat: false }),
    orange: std(SHADE.orange, { rough: 0.6, flat: false }),
    grey: std(COLOURS.hatchGrey, { rough: 0.55, metal: 0.3, flat: false }),
    nozzleRim: std('#585856', { rough: 0.76, metal: 0.24, emissive: '#BACFE8', ei: 0, flat: false }),
    iron: std(SHADE.iron, { rough: 0.48, metal: 0.24, emissive: SHADE.iron, ei: 0.16, flat: false }),
    bulkhead: std(COLOURS.bulkhead, { rough: 0.7, flat: false }),
    ink: std(COLOURS.ink, { rough: 0.7, flat: false }),
    blade: std(SHADE.blade, { rough: 0.5, metal: 0.4, side: THREE.DoubleSide, flat: false }),
    steel: std(SHADE.steel, { rough: 0.55, metal: 0.4, flat: false }),
    stand: std(SHADE.stand, { rough: 0.5, metal: 0.45, emissive: SHADE.stand, ei: LIFT, flat: false }),
    rail: std(COLOURS.railGrey, { rough: 0.45, metal: 0.5, flat: false }),
    pad: std(SHADE.pad, { rough: 0.95, flat: false }),
  };
  mat.glass.depthWrite = false;
  const H = Object.fromEntries(Object.keys(mat).map((name) => [name, bin()]));
  const OUTER_HEAPS = Object.fromEntries(Object.keys(mat).map((name) => [name, bin()]));
  const used = () => {
    const heaps = new Set([...Object.values(H), ...Object.values(OUTER_HEAPS)]);
    let count = [...heaps].reduce((sum, into) => sum + into.position.length / 9, 0);
    g.traverse((o) => {
      if (o.isMesh) count += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    return count;
  };

  // The lower hull sweeps from the central barrel through the bow's overhang.
  {
    const stations = [HEAD.aft, FACE_Z, 5.4, 7.4, 8.4, 9.6, 10.8, 11.8, 12.5, DECK_END, 13.45, 13.63];
    const rings = stations.map((z) => mirrored(bowHalf(z)).map(([x, y]) => [x, y, z]));
    const nose = bowHalf(PROW);
    const lip = mirrored(nose).map(([x, y]) => [x * 0.52, y, PROW - 0.085 * Math.abs(x) - 0.34 * clamp((topAt(PROW) - 0.025 - y) / 0.5)]);
    loft([...rings, lip], (k) => k < 3 || k > 10 ? H.plate : H.hull);
    cap(H.hull, lip, [0, 0, 1]);
  }
  const silhouette = used();

  // The flight deck's planking inside the bulwarks, painted (deckPaint), and the low solid bulwark
  // along both edges and across the point, with the gap in the port one for the dock stair's platform.
  const deck = bin();
  const railHeight = 0.16;
  const clear = (z) => Math.min(deckHalf(z), lerp(1.54, 0.7, clamp((z - 8.4) / (DECK_END - 8.4))));
  {
    const edge = [FACE_Z, 8.4, DECK_END].map((z) => [clear(z), z]);
    const outline = [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
    for (const s of [-1, 1]) {
      const p = (z, x, y = DECK - 0.006) => [s * x, y, z];
      for (const [z0, z1] of [[FACE_Z, 8.4], [8.4, DECK_END]]) {
        quad(H.plate, [p(z0, clear(z0)), p(z0, deckHalf(z0) + 0.06), p(z1, deckHalf(z1) + 0.06), p(z1, clear(z1))], [0, 1, 0]);
      }
    }
    const uv = ([x, , z]) => [(x + DECK_HALF) / (2 * DECK_HALF), (z - FACE_Z) / (DECK_END - FACE_Z)];
    for (const t of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const corners = t.map((i) => [outline[i][0], DECK, outline[i][1]]);
      tri(deck, corners, [0, 1, 0], corners.map(uv));
    }
  }
  const bulwark = (s, from, to, round) => {
    const line = [from, ...[8.4, DECK_END].filter((z) => z > from && z < to), to].map((z) => [s * (deckHalf(z) + BULWARK.thick / 2), z]);
    if (round) line.push([0, DECK_END + BULWARK.thick / 2]);
    const path = line.map(([x, z], i) => {
      const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      let n = unit([q[1] - p[1], 0, -(q[0] - p[0])]);
      if (n[0] * s < -1e-6 || (Math.abs(n[0]) < 1e-6 && n[2] < 0)) n = times(n, -1);
      return { p: [x, DECK, z], n, u: [0, 1, 0] };
    });
    const t = BULWARK.thick / 2;
    sweep(H.hull, path, [[-t, -0.08], [t, -0.08], [t, railHeight], [-t, railHeight]], true);
  };
  bulwark(1, FACE_Z, DOCK.gap[0], false);
  bulwark(1, DOCK.gap[1], DECK_END, true);
  bulwark(-1, FACE_Z, DECK_END, true);
  const portRail = new THREE.Group();
  portRail.name = 'bebop-hull-boarding-rail';
  g.add(portRail);
  const oldHull = H.hull;
  H.hull = bin();
  bulwark(1, ...DOCK.gap, false);
  made(portRail, H.hull, mat.hull, 'boarding-rail');
  H.hull = oldHull;
  portRail.visible = false;

  // The raised handle fittings, two on each edge (frame 09): a six-sided boss over the bulwark, a dark
  // slot in its top, a bar across the slot.
  for (const s of [1, -1]) {
    for (const z of [lerp(DOCK.gap[1], 8, 0.55), lerp(8, DECK_END, 0.4)]) {
      const slope = (deckHalf(z + 0.05) - deckHalf(z - 0.05)) / 0.1;
      const along = unit([s * slope, 0, 1]);
      const out = unit([s, 0, -slope]);
      const centre = [s * (deckHalf(z) + BULWARK.thick / 2), DECK, z];
      const o = add(centre, [0, railHeight + 0.1, 0]);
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

  const deckFittings = used() - silhouette;
  const turrets = [];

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
    const orb = ball(g, TURRETS.r, mat.turret, ...ballAt, 16, 8, true);
    orb.name = 'bebop-hull-turret';
    turrets.push(orb);
    const aim = unit(add(n, [0, 0.15, 1.2]));
    drum(H.dark, add(ballAt, times(aim, TURRETS.r * 0.8)), add(ballAt, times(aim, TURRETS.r * 1.35)), 0.07, 8);

    // The chevron, pointing forward, standing a hand proud of the flank.
    const chevron = [[0.75, 0], [-0.4, 0.42], [-0.62, 0.42], [0.36, 0.02], [0.36, -0.02], [-0.62, -0.42], [-0.4, -0.42]];
    const cz = lerp(TURRETS.z, PROW, 0.42);
    const cy = lerp(keelAt(cz), DECK, 0.55);
    const on = ([a, b], lift) => [s * (flankX(cz + a, cy + b) + lift), cy + b, cz + a];
    const top = chevron.map((q) => on(q, 0.075));
    const nested = chevron.map(([a, b]) => on([a * 0.68 - 0.19, b * 0.62], 0.097));
    const inner = chevron.map(([a, b]) => on([a * 0.52 - 0.22, b * 0.42], 0.11));
    for (let k = 0; k < chevron.length; k += 1) {
      const j = (k + 1) % chevron.length;
      quad(H.iron, [nested[k], nested[j], inner[j], inner[k]], [s, 0, 0]);
    }
    const base = chevron.map((q) => on(q, -0.02));
    const all = THREE.ShapeUtils.triangulateShape(chevron.map(([a, b]) => new THREE.Vector2(a, b)), []);
    for (const [a, b, c] of all) tri(H.hull, [top[a], top[b], top[c]], flip(flankNormal(cz, cy)));
    const centre = mid(top);
    for (let k = 0; k < chevron.length; k += 1) {
      const j = (k + 1) % chevron.length;
      quad(H.hull, [base[k], base[j], top[j], top[k]], sub(mid([top[k], top[j]]), centre));
    }

    // A raised casting surrounds the dark throat and individually set grille vanes.
    const slots = 9;
    const grille = (u, v, lift) => {
      const z = lerp(8.02, TURRETS.z - 0.57, u);
      const y = lerp(keelAt(z), DECK, 0.48) + v;
      return [s * (flankX(z, y) + lift), y, z];
    };
    const opening = [[0.04, -0.15], [0.96, -0.15], [0.96, 0.15], [0.04, 0.15]];
    const trim = [[0, -0.21], [1, -0.19], [1, 0.19], [0, 0.21]];
    const outward = flip(flankNormal(9, 1.55));
    quad(H.ink, opening.map(([u, v]) => grille(u, v, 0.068)), outward);
    for (const [i, [u, v]] of trim.entries()) {
      const j = (i + 1) % trim.length;
      const [a, b] = trim[j];
      const [c, d] = opening[j];
      const [e, f] = opening[i];
      quad(H.hull, [grille(u, v, 0.02), grille(a, b, 0.02), grille(c, d, 0.128), grille(e, f, 0.128)], outward);
      quad(H.plate, [grille(e, f, 0.128), grille(c, d, 0.128), grille(c, d, 0.068), grille(e, f, 0.068)], outward);
    }
    for (let i = 0; i < slots; i += 1) {
      const u = (i + 1) / (slots + 1);
      quad(H.grey, [[u - 0.019, -0.146], [u + 0.004, -0.146], [u + 0.024, 0.146], [u + 0.001, 0.146]]
        .map(([a, b]) => grille(a, b, 0.096)), outward);
    }
    // Two fanned banks follow the upper shoulder where it rolls down toward the prow.
    const bank = [[0.23, 13.58], [0.46, 13.30], [0.70, 12.98], [0.95, 12.61], [1.20, 12.20], [1.47, 11.70]];
    for (const [i, [x, z]] of bank.entries()) {
      const angle = lerp(0.08, 0.54, i / (bank.length - 1));
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      const slot = (w, h, lift) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => {
        const u = x + a * cos + b * sin;
        const v = z - a * sin + b * cos;
        return [s * u, bowShoulder(u, v) + lift, v];
      });
      const liner = slot(0.105, 0.34, 0.038);
      const cut = slot(0.077, 0.30, 0.034);
      for (let k = 0; k < liner.length; k += 1) {
        const j = (k + 1) % liner.length;
        quad(H.plate, [liner[k], liner[j], cut[j], cut[k]], [0, 1, 0]);
      }
      quad(H.ink, cut, [0, 1, 0]);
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
  // The front arch has a cut-out at deck level. The rounded shoulder loft leaves space
  // above the lintel for the recessed, full-height bridge bay.
  const face = headProfile(HEAD_DOOR);
  const body = headProfile(HEAD_BODY);
  const faceAt = ([x, y]) => [x, y, FACE_Z];
  const aftShoulder = FACE_Z - 1.7;
  const sillY = HULL_PANES[1][0][1];
  const atShoulder = ([x, y]) => [x, y, aftShoulder];
  const beltY = DECK + 1.94;
  const paintFlank = (a, b, c, d, facing, wear) => {
    const [low, high] = a[1] < b[1] ? [a, b] : [b, a];
    if (low[1] >= beltY || high[1] <= beltY) {
      quad(high[1] <= beltY ? H.belt : H.head, [a, b, c, d], facing);
      return;
    }
    const level = (chip) => clamp((beltY + chip - a[1]) / (b[1] - a[1]), 0.06, 0.94);
    const steps = wear.map(([t, chip]) => {
      const left = mix(a, d, t);
      const right = mix(b, c, t);
      return [left, mix(left, right, level(chip)), right];
    });
    const [base, top] = a[1] < b[1] ? [H.belt, H.head] : [H.head, H.belt];
    for (let i = 1; i < steps.length; i += 1) {
      const [[l0, m0, r0], [l1, m1, r1]] = [steps[i - 1], steps[i]];
      quad(base, [l0, m0, m1, l1], facing);
      quad(top, [m0, r0, r1, m1], facing);
    }
  };
  for (let i = 0; i < ARCH_STEPS; i += 1) {
    const a = body[i];
    const b = body[i + 1];
    const faceA = faceAt(face[i]);
    const faceB = faceAt(face[i + 1]);
    if (i < 8 || i >= 16) {
      const normal = [a[0] + b[0], a[1] + b[1] - 2 * DECK, 0.2];
      paintFlank(atShoulder(a), atShoulder(b), faceB, faceA, normal, [[0, -0.018], [1, 0.028]]);
    }
    const aft = ([x, y]) => [x, y, HEAD.aft];
    paintFlank(atShoulder(a), atShoulder(b), aft(b), aft(a), [a[0] + b[0], a[1] + b[1] - 2 * DECK, 0],
      [[0, -0.018], [0.17, 0.012], [0.21, -0.034], [0.27, 0.016], [0.46, -0.016],
        [0.49, 0.021], [0.59, -0.032], [0.82, -0.002], [0.84, -0.036], [1, -0.009]]);
  }
  const gateCut = [[-GATE.half, DECK], [-GATE.half, GATE.high], [GATE.half, GATE.high], [GATE.half, DECK]];
  poly(H.head, [...face, ...gateCut].map(faceAt), [0, 0, 1]);
  const casing = face.map(([x, y], i) => {
    const [p, q] = [face[Math.max(0, i - 1)], face[Math.min(ARCH_STEPS, i + 1)]];
    return { p: faceAt([x, y]), n: unit([p[1] - q[1], q[0] - p[0], 0]).map((v) => -v), u: [0, 0, 1] };
  });
  sweep(H.plate, casing, [[-0.018, -0.06], [0.082, -0.06], [0.082, 0.08], [-0.018, 0.11]], true);
  const gateExteriorStart = used();

  // The gate's thick pale-sand jamb (frames 15, 16): two pillars and the lintel, standing out of the
  // face; three lamps in the opening's ceiling under the lintel (frame 18).
  const proud = 0.33;
  const jamb = GATE.half + 0.42;
  const lintel = GATE.high + 0.17;
  for (const s of [1, -1]) block(H.head, [s * (GATE.half + jamb) / 2, (DECK + lintel) / 2, FACE_Z + proud / 2], SQUARE, [(jamb - GATE.half) / 2, (lintel - DECK) / 2, proud / 2], ['-v', '-w']);
  block(H.head, [0, (GATE.high + lintel) / 2, FACE_Z + proud / 2], SQUARE, [GATE.half, (lintel - GATE.high) / 2, proud / 2], ['+u', '-u', '-w']);
  const upperLip = [[-1.56, 0], [-1.58, 0.28], [-1.35, 0.44], [0, 0.66], [1.35, 0.44], [1.58, 0.28], [1.56, 0]];
  prism(H.plate, [0, GATE.high + 0.036, FACE_Z], [SQUARE[0], SQUARE[2]], upperLip, 0.065, H.head);
  const lamps = basic('#FFF1D6', { fog: false });
  for (const x of [-0.6, 0, 0.6]) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), lamps);
    const z = FACE_Z + 0.25 + (x === 0 ? 0.13 : 0);
    ring(H.grey, [x * GATE.half, GATE.high - 0.012, z], [SQUARE[0], SQUARE[2]], 0.105, { sides: 10, thick: 0.023, deep: 0.018 });
    lamp.position.set(x * GATE.half, GATE.high - 0.024, z);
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
    const bx = x - 0.27;
    const bz = FACE_Z + 0.04;
    block(H.iron, [bx, DECK + 1.13, bz], SQUARE, [0.115, 0.59, 0.07], ['-w']);
    block(H.grey, [bx, DECK + 1.36, bz + 0.075], SQUARE, [0.102, 0.34, 0.033], ['-w']);
    block(H.grey, [bx, DECK + 0.69, bz + 0.068], SQUARE, [0.081, 0.24, 0.025], ['-w']);
    block(H.dark, [bx, DECK + 1.4, bz + 0.109], SQUARE, [0.07, 0.19, 0.004], ['-w']);
    pipe(H.iron, [[bx - 0.08, DECK + 1.02, bz + 0.06], [bx - 0.18, DECK + 0.99, bz + 0.024],
      [bx - 0.32, DECK + 1.06, bz + 0.03]], 0.014, 5);
    for (const [i, color] of ['#DDA659', '#768F81'].entries()) {
      const tell = new THREE.Mesh(new THREE.CircleGeometry(0.025, 8), basic(color, { fog: false }));
      tell.position.set(bx + (i - 0.5) * 0.066, DECK + 1.53, bz + 0.117);
      g.add(tell);
    }
    const label = bin();
    const y = DECK + 1.37;
    const at = (u, v) => [bx + u, y + v, bz + 0.115];
    quad(label, [at(-0.063, -0.1), at(0.063, -0.1), at(0.063, 0.1), at(-0.063, 0.1)], [0, 0, 1]);
    const printed = basic('#FFFFFF', { fog: false });
    printed.map = canvasTex(80, 124, (pen, w, h) => {
      pen.fillStyle = '#344049';
      pen.fillRect(0, 0, w, h);
      for (const [i, word] of ['GATE', 'RAISE', 'LOWER'].entries()) {
        const y = 23 + i * 38;
        text(pen, word, w / 2, y, { font: '700 15px monospace', color: '#D5CBAC', align: 'center' });
        if (i) {
          pen.fillStyle = i === 1 ? '#8F9F84' : '#A56A50';
          pen.fillRect(19, y + 5, 42, 8);
        }
      }
    });
    mesh(g, label, printed, 'bebop-hull-gate-plate');
  }

  // The rail's cast handhold has a real opening and a flat riveted foot.
  for (const s of [-1, 1]) {
    const z = FACE_Z + (s < 0 ? 1.26 : 3.05);
    const x = s * (deckHalf(z) + 0.105);
    const at = ([u, v], offset) => [x + s * offset, DECK + v, z + u];
    const outline = [[-0.48, 0.11], [-0.34, 0.2], [-0.25, 0.43], [-0.16, 0.5], [0.16, 0.5],
      [0.25, 0.43], [0.34, 0.2], [0.48, 0.11], [0.3, -0.04], [-0.3, -0.04]];
    const hole = [[-0.24, 0.16], [-0.18, 0.34], [-0.11, 0.4], [0.11, 0.4], [0.18, 0.34],
      [0.24, 0.16], [0.13, 0.1], [-0.13, 0.1]];
    for (const side of [-1, 1]) poly(H.head, outline.map((p) => at(p, side * 0.07)), [s * side, 0, 0], [hole.map((p) => at(p, side * 0.07))]);
    for (const [profile, facing] of [[outline, 1], [hole, -1]]) {
      for (const [i, a] of profile.entries()) {
        const b = profile[(i + 1) % profile.length];
        quad(H.plate, [at(a, -0.07), at(b, -0.07), at(b, 0.07), at(a, 0.07)],
          [0, facing * (a[1] + b[1] - 0.45), facing * (a[0] + b[0])]);
      }
    }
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

  const gateExterior = used() - gateExteriorStart;
  // The sill, every rake and the V follow the same room panes as the interior (frames 23, 24).
  // The near bay contains a low console and warm practicals behind a transparent smoke coat.
  const panes = [];
  const amber = basic('#C99347', { fog: false });
  const crown = bin();
  const roof = ([x, y, z]) => [x * 1.02, Math.min(BROW, y + 0.31 + 0.23 * (1 - Math.abs(x) / 1.7)), z - 0.48];
  const rear = ([x]) => [x * 1.14, archTop(x * 1.14), aftShoulder];
  for (const outline of HULL_PANES) {
    const [a, b] = outline;
    const d = outline.at(-1);
    const u = unit(sub(b, a));
    const v = unit(sub(d, a));
    const n = unit(cross(u, v));
    const own = bin();
    poly(own, outline, n);
    const pane = mesh(g, own, mat.glass.clone(), 'bebop-hull-bridge-glass');
    pane.onBeforeRender = (renderer, scene, camera, geometry, material) => outerHide(pane, camera, material);
    pane.onAfterRender = (renderer, scene, camera, geometry, material) => outerShow(material);
    panes.push(pane);
    for (const [j, p] of outline.entries()) {
      const q = outline[(j + 1) % outline.length];
      rod(H.frame, p, q, 0.028, 5);
    }
    const h = Math.hypot(...sub(d, a));
    const w = Math.hypot(...sub(b, a));
    const centre = add(add(mix(a, b, 0.5), times(v, h * 0.45)), times(n, -0.03));
    const r = Math.min(BAY.ring / GROW, w / 2 - 0.042, h * 0.4);
    const at = (a, rr, depth) => add(add(add(centre, times(u, Math.cos(a) * rr)),
      times(v, Math.sin(a) * rr)), times(n, depth));
    for (let k = 0; k < 16; k += 1) {
      const a = k / 16 * TAU;
      const b = (k + 1) / 16 * TAU;
      quad(H.frame, [at(a, r, 0), at(b, r, 0), at(b, r - 0.026, 0.008), at(a, r - 0.026, 0.008)], n);
      quad(H.iron, [at(a, r, 0), at(b, r, 0), at(b, r, -0.02), at(a, r, -0.02)], sub(at((a + b) / 2, r, 0), centre));
    }
    block(H.frame, centre, [u, v, n], [r, 0.014, 0.013], ['-w']);
    drum(H.iron, centre, add(centre, times(n, 0.022)), 0.045, 8);
    for (const f of [0.19, 0.37, 0.63, 0.81]) {
      const at = add(add(mix(a, b, f), times(v, h * 0.16)), times(n, -0.08));
      block(H.iron, at, [u, v, n], [0.048, 0.058, 0.024], ['+w', '-w']);
      const p = (x, y) => add(add(add(at, times(u, x)), times(v, y)), times(n, 0.025));
      quad(crown, [p(-0.034, -0.017), p(0.034, -0.017), p(0.034, 0.017), p(-0.034, 0.017)], n);
    }
    const topEdge = outline.slice(2).reverse();
    const bottom = [a, b];
    for (const [j, p] of topEdge.slice(0, -1).entries()) {
      const q = topEdge[j + 1];
      quad(H.head, [p, q, roof(q), roof(p)], [0, 1, 1]);
      quad(H.head, [roof(p), roof(q), rear(q), rear(p)], [0, 1, 0]);
      const cabin = ([x, y, z]) => [x, y + 0.06, z - 0.65];
      quad(H.plate, [p, q, cabin(q), cabin(p)], [0, -1, 0]);
    }
    const step = ([x]) => {
      const taper = (1 - Math.min(1, Math.abs(x) / 1.7)) ** 1.6;
      const z = FACE_Z + 0.99 * taper;
      return [x * 1.08, sillY - 0.065 - 0.16 * taper, z];
    };
    const below = ([x]) => [x * 1.23, GATE.high + 0.08, FACE_Z + 0.12];
    const hood = [a, b, step(b), step(a)];
    const hoodNormal = unit(cross(sub(b, a), sub(step(a), a))).map((axis) => -axis);
    if (outline === HULL_PANES[1]) {
      const peak = mid([a, b]);
      const hoodAt = (u, v) => mix(mix(a, b, u), step(mix(a, b, u)), v);
      const opening = (u, offset) => [[u - 0.165, 0.19], [u + 0.165, 0.19], [u + 0.14, 0.82], [u - 0.14, 0.82]]
        .map(([x, y]) => add(hoodAt(x, y), times(hoodNormal, offset)));
      const rims = [0.26, 0.74].map((u) => opening(u, 0));
      poly(H.head, [a, b, step(b), step(peak), step(a)], hoodNormal, rims);
      for (const [i, u] of [0.26, 0.74].entries()) {
        const lowered = opening(u, -0.023);
        for (let k = 0; k < 4; k += 1) {
          const j = (k + 1) % 4;
          quad(H.frame, [rims[i][k], rims[i][j], lowered[j], lowered[k]], hoodNormal);
        }
        quad(H.window, lowered, hoodNormal);
      }
      quad(H.plate, [step(a), step(peak), below(peak), below(a)], [0, 0, 1]);
      quad(H.plate, [step(peak), step(b), below(b), below(peak)], [0, 0, 1]);
    } else {
      quad(H.head, hood, [0, 1, 0.2]);
      quad(H.plate, [step(a), step(b), below(b), below(a)], [0, 0, 1]);
    }
    const aft = ([x]) => [x, sillY - 0.2, FACE_Z - 2.8];
    quad(H.iron, [bottom[0], bottom[1], aft(b), aft(a)], [0, 1, 0]);
  }
  // Each rake brings its upper corner to a different point. The mullions and their
  // roof webs join those corners while leaving the glass in the room's planes.
  for (const [lo, a, b] of [
    [HULL_PANES[1][0], HULL_PANES[0][2], HULL_PANES[1][4]],
    [HULL_PANES[1][1], HULL_PANES[1][2], HULL_PANES[2][3]],
  ]) {
    tri(H.frame, [lo, a, b], [0, 0, 1]);
    quad(H.head, [a, b, roof(b), roof(a)], [0, 1, 1]);
    quad(H.head, [roof(a), roof(b), rear(b), rear(a)], [0, 1, 0]);
  }
  for (const [i, s] of [[0, -1], [2, 1]]) {
    const pane = HULL_PANES[i];
    const [low, top] = s < 0 ? [pane[0], pane[3]] : [pane[1], pane[2]];
    const index = s < 0 ? 16 : 8;
    const shoulder = atShoulder(body[index]);
    const front = faceAt(face[index]);
    const back = [s * 1.82, BROW - 0.15, FACE_Z - 0.82];
    quad(H.plate, [low, top, back, shoulder], [s, 0.5, 0]);
    quad(H.head, [low, shoulder, front, [s * 1.57, GATE.high + 0.15, FACE_Z + 0.08]], [s, 0.1, 1]);
    quad(H.head, [top, back, shoulder, [s * 1.78, archTop(1.78), aftShoulder]], [s, 1, 0]);
  }
  block(H.dark, [0, sillY + 0.44, FACE_Z - 2.98], SQUARE, [1.27, 0.59, 0.035], ['+v']);
  block(H.iron, [0, sillY - 0.02, FACE_Z - 0.75], SQUARE, [1.08, 0.105, 0.19], ['-v']);
  block(H.frame, [0, sillY + 0.17, FACE_Z - 1.31], SQUARE, [0.16, 0.29, 0.075], ['-v']);
  const crownLamps = mesh(g, crown, amber, 'bebop-hull-crown-lamps');
  crownLamps.onBeforeRender = (renderer, scene, camera, geometry, material) => outerHide(crownLamps, camera, material);
  crownLamps.onAfterRender = (renderer, scene, camera, geometry, material) => outerShow(material);
  for (const name of Object.keys(H)) H[name] = INNER[name];

  // The small faded red deck mark on the head (frame 41).
  {
    const [x0, x1] = [-1.06, -0.52];
    const [z0, z1] = [HEAD.aft + 0.95, HEAD.aft + 1.68];
    quad(H.red, [[x0, archTop(x0) + 0.018, z0], [x1, archTop(x1) + 0.018, z0],
      [x1 + 0.12, archTop(x1 + 0.12) + 0.018, z1], [x0 + 0.12, archTop(x0 + 0.12) + 0.018, z1]], [0, 1, 0]);
  }

  // The marking on both flanks of the head, curved with them, and round it as frame 10 has it: the
  // dark spoked wheel hatch, the lattice gantry with its ladder, grab rails.
  const marks = { h: [0.18, 0.18 + LIVERY.high], z: [FACE_Z - 1.9 - LIVERY.wide, FACE_Z - 1.9] };
  const liveryMap = canvasTex(Math.round(LIVERY.wide * LIVERY.ppm), Math.round(LIVERY.high * LIVERY.ppm), livery);
  const markMaterial = new THREE.MeshStandardMaterial({ map: liveryMap, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const s of [1, -1]) {
    const patch = bin();
    const rows = [marks.h[0], ...HEAD_FLANK.map(([, y]) => y - DECK).filter((h) => h > marks.h[0] && h < marks.h[1]), marks.h[1]];
    const zAt = (u) => (s > 0 ? lerp(marks.z[1], marks.z[0], u) : lerp(marks.z[0], marks.z[1], u));
    for (let r = 0; r < rows.length - 1; r += 1) {
      const [a, b] = [onArch(rows[r]), onArch(rows[r + 1])];
      const [v0, v1] = [rows[r], rows[r + 1]].map((h) => (h - marks.h[0]) / LIVERY.high);
      const p = (o, z) => [s * (o.x + 0.012), o.y, z];
      quad(patch, [p(a, zAt(0)), p(a, zAt(1)), p(b, zAt(1)), p(b, zAt(0))], [s * a.n[0], a.n[1], 0], [[0, v0], [1, v0], [1, v1], [0, v1]]);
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
      const centre = spot(u, h, 0.075);
      ring(H.iron, centre, [along, up], 0.34, { thick: 0.096, deep: 0.14, sides: 8, turn: Math.PI / 8 });
      ring(H.grey, add(centre, times(n, 0.071)), [along, up], 0.265, { thick: 0.048, deep: 0.065, sides: 10 });
      cap(H.dark, Array.from({ length: 14 }, (_, k) => add(add(centre, times(n, 0.01)), add(times(along, Math.cos((k / 14) * TAU) * 0.24), times(up, Math.sin((k / 14) * TAU) * 0.24)))), n);
      const hub = add(centre, times(n, 0.125));
      spokes(H.iron, hub, [along, up], 0.24, { count: 4, thick: 0.055, hub: 0.1, turn: Math.PI / 4 });
      drum(H.grey, hub, add(hub, times(n, 0.06)), 0.083, 8, H.dark);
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
    rod(H.grey, spot(3.0, 0.2, 0.12), spot(4.48, 1.16, 0.12), 0.032, 5);
    for (const [u, h] of [[3.0, 0.2], [4.48, 1.16]]) rod(H.iron, spot(u, h, 0.015), spot(u, h, 0.13), 0.048, 6);
    // Grab rails on stand-offs: one along the top right, one low on the right.
    for (const [u0, u1, h] of [[2.9, 4.5, marks.h[1] + 0.05], [3.3, 4.6, marks.h[0] + 0.08]]) {
      rod(H.iron, spot(u0, h, 0.1), spot(u1, h, 0.1), 0.025, 5);
      for (const u of [u0 + 0.1, (u0 + u1) / 2, u1 - 0.1]) rod(H.iron, spot(u, h, 0), spot(u, h, 0.1), 0.03, 4);
    }
  }

  const forward = used();

  // A stationary fairing brings the head and keel down to the round rotating hull.
  {
    const z = HEAD.aft;
    const half = bowHalf(z).slice(0, 6);
    const edge = [...body, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y]), ...half.slice(1)];
    const outer = edge.map(([x, y]) => [x, y, z]);
    const inner = outer.map(([x, y]) => {
      const a = Math.atan2(y - BAND.y, x);
      return [BAND.r * Math.cos(a), BAND.y + BAND.r * Math.sin(a), BAND.fore + 0.015];
    });
    loft([outer, inner], (i) => i < ARCH_STEPS ? H.hull : H.plate);
  }
  const rotary = new THREE.Group();
  rotary.position.y = BAND.y;
  rotary.name = 'bebop-hull-gravity-drum';
  g.add(rotary);
  {
    const ribs = bin();
    const step = TAU / DRUM.ribs;
    const rib = [];
    for (let k = 0; k < DRUM.ribs; k += 1) {
      rib.push([BAND.r - 0.034, (k - 0.5) * step], [BAND.r + 0.045, (k - 0.26) * step],
        [BAND.r + 0.045, (k + 0.26) * step]);
    }
    const at = (z, swell) => rib.map(([r, a]) => [(r + swell) * Math.cos(a), (r + swell) * Math.sin(a), z]);
    const seam = lerp(BAND.fore, BAND.aft, 0.55);
    loft([at(BAND.fore + 0.017, -0.03), at(seam + 0.025, 0)], () => ribs);
    loft([at(seam - 0.025, 0), at(BAND.aft - 0.018, -0.03)], () => ribs);
    made(rotary, ribs, mat.drum, 'drum-ribs');
    lathe(H.plate, [[BAND.r - 0.06, BAND.fore + 0.08], [BAND.r - 0.06, BAND.aft - 0.08]], [0, BAND.y], { sides: 28 });
  }

  // The barrel narrows smoothly into the underside of the engine bar. A swept pale
  // channel covers the spine and curled root of the engine shoulders.
  {
    const stations = [
      [BAND.aft + 0.02, 2.39, 2.4, BAND.y], [-7.45, 2.26, 2.19, 2.71],
      [-8.82, 2.27, 1.93, 2.75], [-10.5, 2.28, 1.57, 2.66], [-11.64, 1.24, 0.92, 2.73], [-12.04, 0.42, 0.30, 2.79],
    ];
    const rings = stations.map(([z, w, h, y]) => Array.from({ length: 18 }, (_, i) => {
      const a = i / 18 * TAU;
      return [w * Math.cos(a), y + h * Math.sin(a), z];
    }));
    loft(rings, (i) => i >= 9 ? H.belly : H.hull);
    cap(H.belly, rings.at(-1), [0, 0, -1]);
    const along = [
      [BAND.fore - 0.25, 0.04, 5.265], [-5.7, 0.52, 5.24], [-6.75, 0.98, 5.18],
      [-8.7, 1.5, 4.77], [-10.72, 1.78, 4.37], [-11.95, 1.5, 4.02],
    ];
    const strip = along.map(([z, w, y]) => [[-1, -0.04], [-0.8, 0.19], [-0.59, 0.08], [0, 0.055],
      [0.59, 0.08], [0.8, 0.19], [1, -0.04]].map(([f, lift]) => [w * f, y + lift, z]));
    for (let i = 1; i < strip.length; i += 1) {
      for (let j = 1; j < strip[i].length; j += 1) {
        quad(j === 1 || j === 6 ? H.plate : H.channel, [strip[i - 1][j - 1], strip[i - 1][j], strip[i][j], strip[i][j - 1]], [0, 1, 0]);
      }
    }
    for (const s of [-1, 1]) {
      const points = [[-6.1, 2.12, 4.1], [-7.6, 3.27, 4.19], [-9.58, 5.43, 4.79], [-11.75, 6.53, 4.88]];
      const web = points.map(([z, x, y]) => [[s * (x - 0.64), y - 0.09, z], [s * x, y + 0.12, z],
        [s * (x + 0.44), y - 0.09, z], [s * x, y - 0.38, z]]);
      loft(web, (k) => k === 0 ? H.channel : H.plate);
      cap(H.plate, web[0], [0, 0, 1]);
    }
  }

  // The airlock's outer hatch, low on the starboard flank of the aft hull under the nacelle (frame 40):
  // a round grey hatch in a red patch, a rim striped rust-red and dark round it, a ring of small
  // rivets inside its edge, a stepped boss in its middle and the lever reaching aft from the boss.
  {
    const c = [-2.25, AFT.low + 1.22, lerp(AFT.fore, AFT.aft, 0.39)];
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

  // The transverse stern follows the nested hexagons. The wing roots sweep
  // forward, leaving the four mouths visible across one shallow, arched waist.
  const engineZ = (x) => {
    const across = Math.abs(x);
    return STERN + 0.70 * (1 - clamp(across / BAR.half)) ** 1.8
      + 0.34 * (1 - clamp(across / NOZZLES[0].x)) ** 1.65;
  };
  const barRing = ([x, tall, sweep, camber]) => {
    const y = BAR.y + camber;
    const h = tall / 2;
    const b = Math.min(0.26, h * 0.5);
    const z = engineZ(x);
    const front = BAR.fore + sweep;
    return [[x, y - h + b, front], [x, y + h - b, front], [x, y + h, front - b],
      [x, y + h, z + b], [x, y + h - b, z], [x, y - h + b, z],
      [x, y - h, z + b], [x, y - h, front - b]];
  };
  const starboard = [[0, 0.46, -0.22, 0.25], [2.3, 0.62, -0.04, 0.16], [3.35, 1.14, 0.12, 0.10],
    [3.65, 1.63, 0.1, 0], [4.82, 1.68, 0.24, 0], [5.22, 2.47, 0.42, 0],
    [6.36, 3.15, 0.43, 0.1], [6.88, 2.78, 0.3, 0.12], [BAR.half, POINT, 0.14, 0.04]];
  const stations = [...starboard.slice(1).reverse().map(([x, ...rest]) => [-x, ...rest]), ...starboard];
  {
    const rings = stations.map(barRing);
    for (let i = 0; i < rings.length - 1; i += 1) {
      const [a, b] = [rings[i], rings[i + 1]];
      const centre = mix(mid(a), mid(b), 0.5);
      for (let k = 0; k < 8; k += 1) {
        if (k === 4) continue;
        const j = (k + 1) % 8;
        const corners = [a[k], a[j], b[j], b[k]];
        const [, y, z] = sub(mid(corners), centre);
        quad(k === 2 ? H.hull : y < 0 ? H.belly : H.plate, corners, [0, y, z]);
      }
    }
    cap(H.plate, rings[0], [-1, 0, 0]);
    cap(H.plate, rings.at(-1), [1, 0, 0]);
    const stern = [...rings.map((r) => r[4]), ...rings.map((r) => r[5]).reverse()];
    const hex = (cx, r) => Array.from({ length: 6 }, (_, k) => {
      const a = k / 6 * TAU;
      const x = cx + Math.cos(a) * r;
      return [x, BAR.y + Math.sin(a) * r, engineZ(x)];
    });
    const cuts = [-1, 1].flatMap((s) => NOZZLES.map(({ x, r }) => hex(s * x, r * 1.055)));
    poly(H.belly, stern, [0, 0, -1], cuts);
    for (let i = -3; i <= 3; i += 1) {
      const x = i * 0.245;
      block(H.dark, [x, BAR.y + 0.21, engineZ(x) - 0.026], SQUARE, [0.067, 0.093, 0.028], ['+w']);
      block(H.iron, [x + 0.041, BAR.y + 0.21, engineZ(x) - 0.058], SQUARE, [0.012, 0.078, 0.015], ['+w']);
    }
  }
  const cores = [];
  const beams = [];
  const coreMaterial = basic('#1A1C20', { fog: false });
  coreMaterial.vertexColors = true;
  const beamMaterial = new THREE.ShaderMaterial({
    uniforms: { intensity: { value: 0 } },
    vertexShader: `
      varying vec2 profile;
      void main() {
        profile = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float intensity;
      varying vec2 profile;
      void main() {
        float across = abs(profile.x * 2. - 1.);
        float radial = exp(-pow(across * 1.35, 2.)) * (1. - smoothstep(0.45, 1., across));
        float axial = exp(-profile.y * 3.2) * smoothstep(0., 0.045, profile.y) * (1. - smoothstep(0.23, 1., profile.y));
        gl_FragColor = vec4(vec3(0.64, 0.80, 1.), radial * axial * intensity);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  for (const s of [1, -1]) {
    for (const { x, r } of NOZZLES) {
      const z = engineZ(s * x);
      const c = [s * x, BAR.y, z];
      // The six-sided housing standing out of the rear face, its inner wall dark.
      const hexAt = (rr, z) => Array.from({ length: 6 }, (_, k) => [c[0] + Math.cos((k / 6) * TAU) * rr, c[1] + Math.sin((k / 6) * TAU) * rr, z]);
      const [outer, inner, back] = [hexAt(r * 1.29, z - 0.08), hexAt(r * 1.055, z - 0.08), hexAt(r * 1.36, z)];
      for (let k = 0; k < 6; k += 1) {
        const j = (k + 1) % 6;
        quad(H.hull, [outer[k], outer[j], inner[j], inner[k]], [0, 0, -1]);
        const side = sub(mid([outer[k], outer[j]]), c);
        quad(H.hull, [back[k], back[j], outer[j], outer[k]], [side[0], side[1], 0]);
      }
      const depth = r * 0.91;
      lathe(H.dark, [[r * 1.055, z - 0.08], [r * 1.055, z + depth]], [c[0], c[1]], { sides: 6 });
      // The nozzle: its lip, its throat into the bar, the vane across it, the core that glows.
      lathe(H.nozzleRim, [[r, z + 0.24], [r, z - 0.1], [r * 0.85, z - 0.1], [r * 0.66, z + depth + 0.01]], [c[0], c[1]], { sides: 14 });
      const rake = s * (x === NOZZLES[0].x ? Math.PI / 3 : -0.09);
      const axis = [[Math.cos(rake), Math.sin(rake), 0], [-Math.sin(rake), Math.cos(rake), 0], SQUARE[2]];
      block(H.frame, [c[0], c[1], z + 0.056], axis, [r * 0.85, 0.054, 0.14]);
      const coreFace = new THREE.CircleGeometry(r * 0.67, 16);
      const rgb = [0.92, 0.98, 1];
      for (let k = 1; k < coreFace.attributes.position.count; k += 1) rgb.push(0.30, 0.51, 0.75);
      coreFace.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      const core = new THREE.Mesh(coreFace, coreMaterial);
      core.position.set(c[0], c[1], z + depth);
      core.rotation.y = Math.PI;
      core.name = 'bebop-hull-core';
      g.add(core);
      cores.push(core);
      const tube = bin();
      for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        const p = (s, f) => {
          const radius = lerp(r * 0.8, r * 3.12, f);
          return [s * Math.cos(a) * radius, s * Math.sin(a) * radius, -f];
        };
        quad(tube, [p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], [Math.sin(a), -Math.cos(a), 0]);
      }
      const beam = mesh(g, tube, beamMaterial, 'bebop-hull-beam');
      beam.position.set(c[0], c[1], z - 0.105);
      beam.renderOrder = 2;
      beam.userData.inner = x === NOZZLES[1].x;
      beams.push(beam);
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
        const lean = s * up * 0.105;
        const base = s * FINS.x - lean * root;
        prism(H.hull, [base, 0, 0], [[0, 0, 1], [lean, 1, 0]], outline2, 0.14, H.plate);
        const lampAt = [base + lean * tip, tip, lead - FINS.rake - FINS.tip * 0.4];
        const lamp = ball(g, 0.055, tipLamp, ...lampAt, 6, 4, false);
        const halo = glow(g, '#FF3A2E', 0.46, ...lampAt, 0.64);
        tipLamps.push({ lamp, halo });
      }
    }
  }

  // Twin fan openings on both sides. The larger bells blend into the shoulder;
  // the smaller ventral bells stand lower and slightly aft (frames 06, 41).
  const fans = [];
  for (const s of [-1, 1]) {
    for (const [x0, y, mouth, r, length] of [
      [NACELLES.x - 0.008, 2.76, NACELLES.mouth + 0.22, 1.88, 4.3],
      [3.38, 1.41, NACELLES.mouth - 0.6, 1.16, 2.75],
    ]) {
      const c = [s * x0, y];
      const wall = [
        [r * 0.62, mouth - 0.65], [r * 0.9, mouth - 0.11], [r * 0.97, mouth],
        [r * 1.025, mouth - 0.115], [r * 0.965, mouth - 0.34], [r * 0.76, mouth - 1.11],
        [r * 0.72, mouth - length],
      ];
      lathe(H.plate, wall.slice(0, 3), c, { sides: 16, power: 2.12 });
      lathe(H.hull, wall.slice(2, 5), c, { sides: 16, power: 2.12 });
      lathe(H.plate, wall.slice(4), c, { sides: 16, power: 2.12 });
      const fanZ = mouth - 0.36;
      const blade = bin();
      const back = Array.from({ length: 18 }, (_, k) => {
        const a = k / 18 * TAU;
        return [c[0] + Math.cos(a) * r * 0.69, c[1] + Math.sin(a) * r * 0.69, fanZ - 0.21];
      });
      cap(H.dark, back, [0, 0, 1]);
      for (let k = 0; k < 15; k += 1) {
        const a = k / 15 * TAU;
        const at = (rr, turn, z) => [r * rr * Math.cos(a + turn), r * rr * Math.sin(a + turn), z];
        quad(blade, [at(0.2, -0.05, 0.07), at(0.78, 0.09, 0.05),
          at(0.78, 0.31, -0.17), at(0.2, 0.15, -0.02)], [0, 0, 1]);
      }
      const fan = made(g, blade, mat.blade, 'intake-blades', false);
      fan.position.set(c[0], c[1], fanZ);
      fans.push(fan);
      lathe(H.grey, [[0.015, mouth + 0.035], [r * 0.18, mouth - 0.02],
        [r * 0.24, fanZ + 0.08], [r * 0.22, fanZ - 0.13]], c, { sides: 12 });

      // The splitter forms the forward edge of the swept fairing over the inboard sector.
      const shield = [
        [0.025, -0.93, -0.05], [0.026, 0.93, -0.05], [-0.32, 0.77, -0.16],
        [-0.73, 0.41, -0.48], [-0.89, 0, -0.65], [-0.73, -0.41, -0.48], [-0.32, -0.77, -0.16],
      ].map(([x, yy, z]) => [c[0] + s * x * r, y + yy * r, mouth + z]);
      const lead = [c[0] + s * 0.03 * r, y, mouth + 0.047];
      for (let k = 1; k < shield.length; k += 1) tri(H.hull, [lead, shield[k], shield[(k + 1) % shield.length]], [0, 0, 1]);
      const splitter = [shield[0], lead, shield[1]];
      const behind = splitter.map((p) => add(p, [-s * r * 0.065, 0, -0.17]));
      const flank = splitter.map((p, i) => add(p, [s * r * (i === 1 ? 0.072 : 0.042), 0, -0.04]));
      for (let i = 0; i < 2; i += 1) {
        quad(H.channel, [splitter[i], splitter[i + 1], flank[i + 1], flank[i]], [s, 0, 1]);
        quad(H.plate, [flank[i], flank[i + 1], behind[i + 1], behind[i]], [s, 0, -1]);
      }
      const wing = [[s * (x0 - r * 0.85), y + 0.06, mouth - 0.7], [s * (x0 + r * 0.83), y + 0.44, mouth - 0.12],
        [s * (x0 + r * 0.84), y + 0.53, mouth - 0.70], [s * (x0 - r * 0.62), y - 0.09, mouth - 2.26]];
      quad(H.plate, wing, [0, 1, 0]);
      quad(H.hull, wing.map((p) => add(p, [0, -0.09, 0])), [0, -1, 0]);
      for (let k = 0; k < wing.length; k += 1) {
        const a = wing[k];
        const b = wing[(k + 1) % wing.length];
        quad(H.hull, [a, b, add(b, [0, -0.09, 0]), add(a, [0, -0.09, 0])], sub(mid([a, b]), mid(wing)));
      }
    }
  }
  // The slim forward aerials read over the bow in the sea stance (frame 02).
  const masts = new THREE.Group();
  masts.name = 'bebop-hull-outrigger-masts';
  g.add(masts);
  const aerial = bin();
  for (const s of [-1, 1]) {
    const outline = [[-0.6, 3.73], [0.21, 4.17], [0.08, 5.18], [0.04, 8.38],
      [-0.05, 8.61], [-0.14, 8.48], [-0.2, 5.46], [-0.39, 4.78]];
    prism(aerial, [s * 6.61, 0, NACELLES.mouth - 0.59], [SQUARE[2], SQUARE[1]], outline, 0.105);
  }
  made(masts, aerial, mat.iron, 'outrigger-aerials');
  const machinery = used() - forward;

  // The two deck cranes on top behind the head (frames 02, 07, 11, 14): each two light-grey box beams
  // side by side, pierced along their far faces with rows of rounded openings, rising forward from a
  // clamp head with a ring on its pedestal to rounded ends; a stay rod from a post on the clamp head;
  // the anchor shaft is stowed inside and shows only when fired (frame 12).
  const anchors = [];
  {
    const anchorGeometry = new THREE.CylinderGeometry(0.138, 0.138, 1, 10, 1, true).translate(0, 0.5, 0);
    const anchorMaterial = std('#FFFFFF', { rough: 0.62, emissive: '#A57540', ei: 0.24, flat: false });
    anchorMaterial.map = canvasTex(64, 384, (pen, w, h) => {
      pen.fillStyle = SHADE.orange;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = SHADE.yellow;
      pen.fillRect(0, 0, w, h / 2);
      pen.fillStyle = '#66553B';
      for (let y = h / 12; y < h; y += h / 12) pen.fillRect(0, y, w, 2);
      pen.fillStyle = '#CDBFAC';
      pen.fillRect(0, h / 2 - 1, w, 4);
    });
    const [pz, py] = [CRANES.pivot[0] + 0.31, CRANES.pivot[1] - 0.02];
    const [tz, ty] = [pz + 3.21, py + 0.45];
    const along = unit([0, ty - py, tz - pz]);
    const up = [0, along[2], -along[1]];
    const length = Math.hypot(ty - py, tz - pz);
    const [wide, deep] = CRANES.beam;
    const gap = 0.27;
    for (const s of [1, -1]) {
      for (const side of [-1, 1]) {
        const x = s * CRANES.x + side * (wide + gap) / 2;
        const outward = s;
        const holes = side * s > 0 ? 6 : 7;
        const o = [x, py + (holes === 7 ? -0.28 : 0.16), pz + (holes === 7 ? 0.13 : 0)];
        const p = (a, b, dx = 0) => add(add(add(o, times(along, a)), times(up, b)), [dx, 0, 0]);
        const [a0, a1] = [-0.3, length];
        // The face away from its twin, with the openings cut through to a darker floor.
        const xf = (outward * wide) / 2;
        const contour = [[a0, -deep / 2], [a1, -deep / 2], [a1, deep / 2], [a0, deep / 2]];
        const first = a0 + 0.75;
        const weights = holes === 6 ? [0.86, 0.85, 0.87, 1.13, 1.46, 0.83] : [1.79, 0.93, 0.91, 0.74, 0.86, 0.91, 0.86];
        const span = (a1 - 0.37 - first) / holes;
        let edge = first;
        const openings = Array.from({ length: holes }, (_, k) => {
          const l = edge + 0.042;
          edge += weights[k] * span;
          const r = edge - 0.038;
          const [lo, hi] = holes === 6
            ? [-deep * (k < 4 ? 0.29 : 0.37), deep * (k < 4 ? 0.39 : 0.31)]
            : [-deep * 0.37, deep * (k === 0 ? 0.35 : 0.23)];
          const cr = 0.036;
          return [[l + cr, lo], [r - cr, lo], [r, lo + cr], [r, hi - cr], [r - cr, hi], [l + cr, hi], [l, hi - cr], [l, lo + cr]];
        });
        const all = [...contour, ...openings.flat()];
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour.map(([a, b]) => new THREE.Vector2(a, b)), openings.map((hole) => hole.map(([a, b]) => new THREE.Vector2(a, b))))) {
          tri(H.crane, [p(...all[i], xf), p(...all[j], xf), p(...all[k], xf)], [outward, 0, 0]);
        }
        for (const hole of openings) {
          const sink = (pt) => p(pt[0], pt[1], xf - outward * 0.145);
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
        const end = Array.from({ length: 6 }, (_, k) => {
          const t = -Math.PI / 2 + (k / 5) * Math.PI;
          return [a1 + Math.cos(t) * deep / 2, Math.sin(t) * deep / 2];
        });
        for (let k = 0; k < end.length - 1; k += 1) {
          const [q0, q1] = [end[k], end[k + 1]];
          quad(H.crane, [p(...q0, xf), p(...q1, xf), p(...q1, xi), p(...q0, xi)], add(times(along, (q0[0] + q1[0]) / 2 - a1), times(up, (q0[1] + q1[1]) / 2)));
          tri(H.crane, [p(a1, 0, xf), p(...q0, xf), p(...q1, xf)], [outward, 0, 0]);
          tri(H.crane, [p(a1, 0, xi), p(...q0, xi), p(...q1, xi)], [-outward, 0, 0]);
        }
        const pin = a1 + 0.077;
        drum(H.crane, p(pin, 0, xf), p(pin, 0, xf + outward * 0.095), holes === 6 ? 0.21 : 0.185, 8, H.craneIn);
      }
      // The clamp head on its pedestal, the ring on top of it, the post and the stay rod.
      const x = s * CRANES.x;
      const head = [x, py, pz];
      const clampHalf = wide + gap / 2 + 0.12;
      const clampHeight = deep / 2 + 0.16;
      block(H.crane, head, [[1, 0, 0], up, along], [clampHalf, clampHeight, 0.5], [s > 0 ? '+u' : '-u']);
      const side = (a, b, inset = 0) => add(add(head, [s * (clampHalf - inset), 0, 0]), add(times(along, a), times(up, b)));
      const jawFace = [[-0.5, -clampHeight], [0.5, -clampHeight], [0.5, clampHeight], [-0.5, clampHeight]].map(([a, b]) => side(a, b));
      const socket = Array.from({ length: 8 }, (_, k) => [0.235 * Math.cos(k * TAU / 8) - 0.08, 0.235 * Math.sin(k * TAU / 8) + 0.09]);
      const rim = socket.map(([a, b]) => side(a, b));
      const sunk = socket.map(([a, b]) => side(a, b, 0.26));
      poly(H.crane, jawFace, [s, 0, 0], [rim]);
      poly(H.dark, sunk, [s, 0, 0]);
      for (let k = 0; k < rim.length; k += 1) {
        const j = (k + 1) % rim.length;
        quad(H.craneIn, [rim[k], rim[j], sunk[j], sunk[k]], sub(side(-0.08, 0.09), mid([rim[k], rim[j]])));
      }
      block(H.crane, add(head, times(along, 0.55)), [[1, 0, 0], up, along], [wide + gap / 2 + 0.05, deep / 2 + 0.07, 0.1]);
      const foot = AFT.top - 0.6;
      block(H.hull, [x, (foot + py) / 2, pz], SQUARE, [0.5, (py - foot) / 2, 0.55], ['-v']);
      const torus = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.067, 4, 10), mat.crane);
      torus.position.set(...side(-0.08, 0.09, -0.075));
      torus.rotation.y = Math.PI / 2;
      torus.castShadow = true;
      torus.name = 'bebop-hull-crane-ring';
      g.add(torus);
      const postTop = add(head, add(times(up, 0.91), times(along, -0.2)));
      rod(H.crane, add(head, times(up, deep / 2 + 0.1)), postTop, 0.07, 6);
      rod(H.grey, postTop, add(add(head, times(along, length * 0.72)), times(up, deep / 2)), 0.027, 5);
      for (const d of [-1, 1]) {
        const jaw = [[-0.53, -0.13], [-0.39, -0.34], [0.22, -0.44], [0.61, -0.25], [0.56, 0.05], [0.13, -0.16], [-0.34, 0.06]];
        prism(H.crane, [x + d * 0.59, py, pz + 0.24], [along, up], jaw, 0.19, H.craneIn);
      }
      const launch = [x + s * 0.43, py - 0.54, pz + length * 0.58];
      const direction = unit([s, 0.3, 0.2]);
      drum(H.dark, add(launch, times(direction, -0.18)), launch, 0.235, 10, H.grey);
      const mount = new THREE.Group();
      mount.name = 'bebop-hull-rocket-anchor';
      mount.position.set(...launch);
      mount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...direction));
      g.add(mount);
      const shaft = new THREE.Group();
      const point = new THREE.Group();
      mount.add(shaft, point);
      const casing = bin();
      const sleeve = new THREE.Mesh(anchorGeometry, anchorMaterial);
      sleeve.name = 'bebop-hull-anchor-sleeve';
      shaft.add(sleeve);
      const tip = Array.from({ length: 8 }, (_, k) => [0.14 * Math.cos(k * TAU / 8), 0, 0.14 * Math.sin(k * TAU / 8)]);
      const nose = tip.map(([x, , z]) => [x * 0.52, 0.28, z * 0.52]);
      loft([tip, nose], () => casing);
      cap(casing, nose, [0, 1, 0]);
      made(point, casing, mat.grey, 'anchor-tip');
      anchors.push({ shaft, point });

    }
  }

  // The sea configuration lowers two tapered slab pylons directly from the engine shoulders.
  const pylons = new THREE.Group();
  pylons.name = 'bebop-hull-sea-pylons';
  g.add(pylons);
  for (const s of [-1, 1]) {
    const a = bin();
    const b = bin();
    const outline = [[-0.12, 0], [0.61, 0], [1.03, 2.28], [0.5, 2.72], [-0.58, 2.72], [-0.6, 0.04]];
    const point = [s * 6.32, 0, -8.63];
    prism(a, point, [SQUARE[2], SQUARE[1]], outline, 0.42, b);
    const at = ([z, y]) => [point[0] + s * 0.216, y, point[2] + z];
    const heel = [[-0.25, 0.006], [0.6, 0.006], [0.68, 0.51], [0.3, 0.43]];
    poly(b, heel.map(at), [s, 0, 0]);
    rod(b, at([-0.24, 0.024]), at([0.3, 0.43]), 0.014, 4);
    block(a, [point[0], 2.68, point[2]], SQUARE, [0.33, 0.18, 0.52], ['-v']);
    const slab = new THREE.Group();
    slab.name = 'bebop-hull-pylon';
    pylons.add(slab);
    made(slab, a, mat.plate, 'pylon-slab');
    made(slab, b, mat.hull, 'pylon-heel');
  }
  const rigging = used() - forward - machinery;
  const beforeFinishing = used();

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
  const planks = std('#FFFFFF', { rough: 0.75, emissive: '#BCB2C8', ei: 0.17, flat: false });
  planks.map = canvasTex(Math.round(2 * DECK_HALF * PLANKS), Math.round((DECK_END - FACE_Z) * PLANKS), deckPaint);
  planks.emissiveMap = planks.map;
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
  const countOf = (root) => {
    let count = 0;
    root.traverse((o) => {
      if (o.isMesh) count += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    return count;
  };
  const spent = {
    silhouette: forward - deckFittings - gateExterior,
    deck: deckFittings + gateExterior + countOf(g) - beforeFinishing,
    machinery,
    rigging,
  };
  const sea = { hull: g, homeY: g.position.y, homePitch: g.rotation.x };
  const parts = { gate, hollow, panes, nozzles: { cores, beams, material: coreMaterial, beamMaterial, rim: mat.nozzleRim },
    lamps: tipLamps, dock, cradles, portRail, fans, masts, turrets, rotary, anchors, pylons, sea, tint, spent, toned: false };
  for (let i = 0; i < anchors.length; i += 1) anchor(parts, i, 0);
  seaPose(parts, false);
  BUILT.add(new WeakRef(parts));
  doors(0, parts);
  burn(parts, 0);
  return parts;
}

///////////////
// What moves
///////////////

// Extend one rocket anchor independently. Zero is its visible stowed collar and tip.
export function anchor(parts, index, progress = 0) {
  const fitting = parts.anchors?.[index];
  if (!fitting) return;
  const reach = lerp(0.13, 7.55, clamp(progress));
  fitting.shaft.scale.y = reach;
  fitting.point.position.y = reach;
}

// Sea stance and lift are reversible and leave the regular berth and its equipment available.
export function seaPose(parts, afloat, progress = 0) {
  const p = clamp(progress);
  const rise = p * p * (3 - 2 * p);
  if (parts.sea) {
    const { hull, homeY, homePitch } = parts.sea;
    hull.position.y = homeY + (afloat ? 7.2 * rise : 0);
    hull.rotation.x = homePitch - (afloat ? 0.075 * rise : 0);
  }
  if (parts.pylons) {
    parts.pylons.visible = afloat && p < 0.999;
    parts.pylons.scale.y = afloat ? Math.max(0.001, 1 - 0.78 * rise) : 0.001;
    parts.pylons.position.y = 2.62 * (1 - parts.pylons.scale.y);
  }
  if (parts.dock) parts.dock.visible = !afloat;
  if (parts.cradles) parts.cradles.visible = !afloat;
  if (parts.portRail) parts.portRail.visible = afloat;
  if (parts.masts) parts.masts.visible = !afloat || p < 0.42;
  burn(parts, afloat ? rise : 0);
}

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
  if (k < 0.6) nozzles.material.color.copy(COLD).lerp(HOT, k / 0.6);
  else nozzles.material.color.copy(HOT).lerp(WHITE, (k - 0.6) / 0.4);
  const beam = clamp((k - 0.4) / 0.6);
  nozzles.beamMaterial.uniforms.intensity.value = 0.39 * beam;
  nozzles.rim.emissiveIntensity = 0.026 * k * k;
  for (const b of nozzles.beams) {
    b.visible = beam > 0.01;
    const width = b.visible ? (b.userData.inner ? 1.15 : 1) : 0.001;
    b.scale.set(width, width, b.visible ? BEAM_LONG * (0.35 + 0.65 * beam) : 0.001);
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

// Orbit's hard sun leaves the keel and bell openings dark. Warm plate catches the direct light.
const ORBIT = { hull: '#97796B', plate: '#70584B', belly: '#554744', head: '#AA927B', belt: '#62564D', lilac: '#9288A2', drum: '#6C6173', crane: '#A8A8A3', planks: '#C1B6CA' };
const ORBIT_LIFT = 0.065;
// Every hull built, so the one in the system's scene is toned as well as the berthed one the cabin
// drives: each build is its own set of materials.
const BUILT = new Set();
const SUN = new THREE.Color();
function tone(orbit, sky = null) {
  const key = orbit ? `orbit ${sky ?? ''}` : 'berth';
  for (const ref of BUILT) {
    const built = ref.deref();
    if (!built) {
      BUILT.delete(ref);
      continue;
    }
    if (built.toned === key) continue;
    built.toned = key;
    // In orbit the paint is divided by the sun's colour (its strongest channel kept at one), so a
    // saturated sun does not turn the tan brick orange or olive.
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
      m.emissiveIntensity = lift * ORBIT_LIFT / LIFT;
    }
  }
}

// Everything the hull does as the ship is flown, from what the cabin is doing (drive) and the time:
// the paint's tone, the burn, and the fin-tip lamps blinking slowly.
export function drive(parts, state = {}, t = 0) {
  tone(state.outside === 'orbit', state.sky);
  const level = driveLevel(state, t);
  burn(parts, level);
  const underway = state.phase === 'orbit' || state.phase === 'jump' || (state.flight ?? 0) > 0.15;
  if (parts.portRail) parts.portRail.visible = underway;
  if (parts.masts) parts.masts.visible = !underway;
  if (parts.rotary) parts.rotary.rotation.z = t * 0.07;
  for (const [i, fan] of (parts.fans ?? []).entries()) fan.rotation.z = (i < 2 ? -1 : 1) * t * (0.15 + 1.7 * level);
  const on = ((t % 2.4) + 2.4) % 2.4 < 0.8;
  for (const { lamp, halo } of parts.lamps ?? []) {
    lamp.visible = on;
    halo.visible = on;
  }
}
