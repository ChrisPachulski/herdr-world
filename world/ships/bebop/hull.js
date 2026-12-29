// The Bebop's exterior, in metres with +z forward and +x to port.
// The measured sill, boarding route and bridge bay come from plan.js.
import { THREE, std, basic, ball, glow, canvasTex, text } from '../../../storyboard/rig.js';
import { BURN } from '../../../storyboard/shipkit.js';
import { read, hull, grounded, copied } from '../hullglb.js';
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

// Whether a camera's eye stands inside the head, in the hull's own metres (frame: the ship's group):
// the bridge's and the hangar's windows look out from there. The head's outer skin is then not drawn
// for that camera.
const EYE_AT = new THREE.Vector3();
function outerHide(frame, camera, material) {
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  frame.worldToLocal(EYE_AT);
  const inside = EYE_AT.z > HEAD.aft && EYE_AT.z < FACE_Z - 0.1 && Math.abs(EYE_AT.x) < BEAM && EYE_AT.y > DECK && EYE_AT.y < BROW + 0.45;
  material.colorWrite = !inside;
  material.depthWrite = !inside && !material.transparent;
}
function outerShow(material) {
  material.colorWrite = true;
  material.depthWrite = !material.transparent;
}
function hideInside(frame, m) {
  m.onBeforeRender = (renderer, scene, camera, geometry, material) => outerHide(frame, camera, material);
  m.onAfterRender = (renderer, scene, camera, geometry, material) => outerShow(material);
  return m;
}

// The hull's model, read once as this module loads, and the paints of it named as build()'s materials.
const BYTES = await read(new URL('./hull.glb', import.meta.url));
const PAINTED = ['hull', 'plate', 'belly', 'head', 'belt', 'channel', 'drum', 'crane', 'turret', 'frame', 'window', 'dark',
  'red', 'orange', 'bulkhead', 'grey', 'iron', 'blade', 'lilac', 'steel', 'stand', 'rail', 'pad'];
// The skin's paints as they are over plated metal: each a shade up from its plain one.
const METAL = { hull: '#A08A6B', plate: '#84643F', belly: '#7A5535', head: '#CBB891', belt: '#6E634F', channel: '#D2D4D4', drum: '#7B7390', crane: '#D4D6D1' };
const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.needsUpdate = true;
const FIN_LAMPS = [[7.336, 8.02, -11.604], [7.156, 0.29, -11.604], [-7.336, 8.02, -11.604], [-7.156, 0.29, -11.604]];
// The rear face of the engine bar at x: the nozzles' exit plane there (blender/measures.py engine_z).
const engineZ = (x) => {
  const across = Math.abs(x);
  return STERN + 0.70 * (1 - clamp(across / BAR.half)) ** 1.8 + 0.34 * (1 - clamp(across / NOZZLES[0].x)) ** 1.65;
};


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
    glass: basic('#403936', { opacity: 0.45, fog: false }),
    frame: std(SHADE.frame, { rough: 0.5, metal: 0.23, emissive: SHADE.frame, ei: 0.22, flat: false }),
    window: std('#314963', { rough: 0.36, metal: 0.16, emissive: '#233754', ei: 0.18, flat: false }),
    red: std(ACCENT, { rough: 0.6, flat: false }),
    orange: std(SHADE.orange, { rough: 0.6, flat: false }),
    grey: std(COLOURS.hatchGrey, { rough: 0.55, metal: 0.3, flat: false }),
    nozzleRim: std('#585856', { rough: 0.76, metal: 0.24, emissive: '#BACFE8', ei: 0, flat: false }),
    iron: std(SHADE.iron, { rough: 0.48, metal: 0.24, emissive: SHADE.iron, ei: 0.16, flat: false }),
    bulkhead: std(COLOURS.bulkhead, { rough: 0.7, flat: false }),
    blade: std(SHADE.blade, { rough: 0.5, metal: 0.4, side: THREE.DoubleSide, flat: false }),
    steel: std(SHADE.steel, { rough: 0.55, metal: 0.4, flat: false }),
    stand: std(SHADE.stand, { rough: 0.5, metal: 0.45, emissive: SHADE.stand, ei: LIFT, flat: false }),
    rail: std(COLOURS.railGrey, { rough: 0.45, metal: 0.5, flat: false }),
    pad: std(SHADE.pad, { rough: 0.95, flat: false }),
    lampTip: std('#4A1A16', { rough: 0.4, emissive: '#FF3A2E', ei: 0.12, flat: false }),
  };
  mat.glass.depthWrite = false;
  const coreMaterial = basic(IDLE_CORE, { fog: false });  // unshaded: the baked shade in the throats would black it out

  // The hull as Blender models it (blender/ beside this file). Every paint is the ship's own material,
  // its weathered plate and lift kept, copied to take the shade Blender baked on every vertex; the
  // seams are plain paint at 0.6 of their ground.
  const own = new Map();                            // the ship's material for each copy hull.glb is drawn with
  const shaded = (material, name) => {
    const copy = material.clone();
    copy.vertexColors = true;
    if (!copy.map) copy.map = BLANK;                // drawn by hullglb.js exactly as it is
    own.set(copy, name);
    return copy;
  };
  const seam = (color) => ({ color, kind: 'paint', rough: 0.85, metal: 0 });
  const by = { crane_in: 'craneIn', nozzle_rim: 'nozzleRim', lamp_tip: 'lampTip' };
  const paints = {
    seam: seam('#554938'),
    seam_plate: seam('#41372B'),
    seam_head: seam('#6F644F'),
    seam_crane: seam('#797A77'),
    core: coreMaterial,
    lamp_gate: basic('#FFF1D6', { fog: false }),
  };
  for (const name of [...PAINTED, ...Object.keys(by)]) paints[name] = shaded(mat[by[name] ?? name], by[name] ?? name);
  // Her skin is worn plate (hullglb.js, "Plating"), sheets in the same paints, and over it the
  // weathered plate's own picture, for its courses, grime and rust runs.
  for (const [name, color] of Object.entries(METAL)) {
    const more = { drum: { from: 'round', about: [[0, BAND.y, BAND.r]] }, plate: { mirror: 0.5, lift: 11 }, belly: { mirror: 0.5, lift: 11 } };  // the keel keeps its brown over the blue deck
    paints[name] = { plain: paints[name], plated: { finish: 'weathered', color, sheet: 1, bumps: 1.5, lean: 4, map: false, ...more[name] } };
  }
  const model = hull(g, BYTES, paints);
  const { nodes } = model;
  model.root.traverse(({ isMesh, material, userData }) => {
    if (!isMesh || !material.userData.plated) return;
    material.map = plateMap();
    own.set(material, userData.surface.paint);
  });
  const { dock, cradles } = grounded(model, ['dock', 'cradles']);
  dock.name = 'bebop-dock';
  cradles.name = 'bebop-cradles';
  // The model gives the four core discs as one mesh; each is cut out round its own nozzle, in
  // the order the beams are made (starboard then port, NOZZLES in turn), so each can be lit alone.
  const cores = [];
  {
    const found = [];
    model.root.traverse((o) => {
      if (o.isMesh && o.material === coreMaterial) found.push(o);
    });
    g.updateMatrixWorld(true);
    const toG = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const centres = [1, -1].flatMap((s) => NOZZLES.map(({ x }) => new THREE.Vector2(s * x, BAR.y)));
    const tris = centres.map(() => []);
    const v = new THREE.Vector3();
    for (const o of found) {
      const flat = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      const at = flat.attributes.position;
      const m = new THREE.Matrix4().multiplyMatrices(toG, o.matrixWorld);
      for (let t = 0; t < at.count; t += 3) {
        const p = [0, 1, 2].map((k) => v.fromBufferAttribute(at, t + k).applyMatrix4(m).toArray());
        const cx = (p[0][0] + p[1][0] + p[2][0]) / 3;
        const cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
        let near = 0;
        centres.forEach((c, i) => { if (Math.hypot(c.x - cx, c.y - cy) < Math.hypot(centres[near].x - cx, centres[near].y - cy)) near = i; });
        tris[near].push(...p.flat());
      }
      o.parent.remove(o);
    }
    tris.forEach((xyz, i) => {
      if (!xyz.length) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      geometry.computeBoundingBox();
      const mid = geometry.boundingBox.getCenter(new THREE.Vector3());
      geometry.translate(-mid.x, -mid.y, -mid.z);
      geometry.computeVertexNormals();
      const core = new THREE.Mesh(geometry, coreMaterial);
      core.position.copy(mid);
      core.name = 'bebop-hull-core';
      g.add(core);
      cores.push(core);
    });
  }

  // The head, from its foot on the deck to the hood: drawn on copies of its paints, written off for
  // any eye inside the head (the bridge's and the hangar's windows), drawn for every other.
  const headCopies = new Map();
  nodes.head.traverse((o) => {
    if (!o.isMesh) return;
    if (!headCopies.has(o.material)) {
      const copy = o.material.userData.plated ? copied(o.material) : o.material.clone();
      if (own.has(o.material)) own.set(copy, own.get(o.material));
      headCopies.set(o.material, copy);
    }
    o.material = headCopies.get(o.material);
    hideInside(g, o);
  });

  // The flight deck's planking, painted (deckPaint), over the model's flat deck bed and cut to its
  // outline: out to the bulwarks' inner faces at deckHalf(z) (blender/bow.py half_planking), as frame
  // 09 has the planks run to the rail.
  const deck = bin();
  {
    const edge = [FACE_Z, 8.4, DECK_END].map((z) => [deckHalf(z), z]);
    const outline = [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
    const uv = ([x, , z]) => [(x + DECK_HALF) / (2 * DECK_HALF), (z - FACE_Z) / (DECK_END - FACE_Z)];
    for (const t of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const corners = t.map((i) => [outline[i][0], DECK, outline[i][1]]);
      tri(deck, corners, [0, 1, 0], corners.map(uv));
    }
  }
  const planks = std('#FFFFFF', { rough: 0.75, emissive: '#BCB2C8', ei: 0.17, flat: false });
  planks.map = canvasTex(Math.round(2 * DECK_HALF * PLANKS), Math.round((DECK_END - FACE_Z) * PLANKS), deckPaint);
  planks.emissiveMap = planks.map;
  const deckMesh = mesh(g, deck, planks, 'bebop-hull-deck');
  deckMesh.receiveShadow = true;

  // The printed label and the two tell-lamps on the gate's grey control box (frames 15, 18), on the
  // model's box on the starboard jamb.
  {
    const bx = -(GATE.half + 0.2) - 0.27;
    const bz = FACE_Z + 0.04;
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

  // The bridge bay (frames 23, 24): the three smoked panes in the model's frames, and behind them the
  // low console and the warm practicals, written off for an eye inside the head.
  const panes = [];
  const amber = basic('#C99347', { fog: false });
  const crown = bin();
  const console_ = { dark: bin(), iron: bin(), frame: bin() };
  const sillY = HULL_PANES[1][0][1];
  for (const outline of HULL_PANES) {
    const [a, b] = outline;
    const d = outline.at(-1);
    const u = unit(sub(b, a));
    const v = unit(sub(d, a));
    const n = unit(cross(u, v));
    const own = bin();
    poly(own, outline, n);
    const pane = mesh(g, own, mat.glass.clone(), 'bebop-hull-bridge-glass');
    hideInside(g, pane);
    panes.push(pane);
    const h = Math.hypot(...sub(d, a));
    for (const f of [0.19, 0.37, 0.63, 0.81]) {
      const at = add(add(mix(a, b, f), times(v, h * 0.16)), times(n, -0.08));
      block(console_.iron, at, [u, v, n], [0.048, 0.058, 0.024], ['+w', '-w']);
      const p = (x, y) => add(add(add(at, times(u, x)), times(v, y)), times(n, 0.025));
      quad(crown, [p(-0.034, -0.017), p(0.034, -0.017), p(0.034, 0.017), p(-0.034, 0.017)], n);
    }
  }
  block(console_.dark, [0, sillY + 0.44, FACE_Z - 2.98], SQUARE, [1.27, 0.59, 0.035], ['+v']);
  block(console_.iron, [0, sillY - 0.02, FACE_Z - 0.75], SQUARE, [1.08, 0.105, 0.19], ['-v']);
  block(console_.frame, [0, sillY + 0.17, FACE_Z - 1.31], SQUARE, [0.16, 0.29, 0.075], ['-v']);
  const consoleMats = {};
  for (const [name, into] of Object.entries(console_)) {
    consoleMats[name] = mat[name].clone();
    hideInside(g, made(g, into, consoleMats[name], 'bridge-' + name));
  }
  hideInside(g, mesh(g, crown, amber, 'bebop-hull-crown-lamps'));

  // The marking on both flanks of the head, curved with them (frame 10); the wheel hatch, gantry,
  // grab rails and strut round it are the model's.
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
  }

  // The nozzles' exhaust beams, from the cores in the model's throats (engineZ) aft.
  const beams = [];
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
      const tube = bin();
      for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        const p = (s, f) => {
          const radius = lerp(r * 0.8, r * 3.12, f);
          return [s * Math.cos(a) * radius, s * Math.sin(a) * radius, -f];
        };
        quad(tube, [p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], [Math.sin(a), -Math.cos(a), 0]);
      }
      const beam = mesh(g, tube, beamMaterial, 'bebop-hull-beam');
      beam.position.set(s * x, BAR.y, engineZ(s * x) - 0.105);
      beam.renderOrder = 2;
      beam.userData.inner = x === NOZZLES[1].x;
      beams.push(beam);
    }
  }

  // The red lamps on the fins' tips, blinking slowly, on the model's housings.
  const tipLamp = basic('#FF3A2E', { fog: false });
  const tipLamps = FIN_LAMPS.map((at) => ({ lamp: ball(g, 0.055, tipLamp, ...at, 6, 4, false), halo: glow(g, '#FF3A2E', 0.46, ...at, 0.64) }));

  // The rocket anchors, stowed in the cranes and shown only when fired (frame 12): a shaft banded
  // yellow and orange, and its point.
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
    const length = Math.hypot(0.45, 3.21);
    for (const s of [1, -1]) {
      const launch = [s * CRANES.x + s * 0.43, py - 0.54, pz + length * 0.58];
      const direction = unit([s, 0.3, 0.2]);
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

  // The paint as it is, and as it is to read in orbit's hard sun (tone below): every material of an
  // ORBIT name the hull is drawn with, the model's copies and the head's included.
  const toned = new Set([planks, mat.lilac]);
  for (const [copy, name] of own) if (name in ORBIT) toned.add(copy);
  const tint = [...toned].map((m) => ({ m, base: m.color.clone(), emit: m.emissive.clone(), lift: m.userData.plated ? 0 : m.emissiveIntensity,  // plate has no light of its own
    orbit: new THREE.Color(ORBIT[m === planks ? 'planks' : own.get(m) ?? 'lilac']) }));

  // Triangles by what they are: the model's own parts, and what the page still draws round them.
  const countOf = (root) => {
    let count = 0;
    root.traverse((o) => {
      if (o.isMesh) count += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    return count;
  };
  const machineryNodes = [nodes.drum, nodes.fan_su, nodes.fan_sl, nodes.fan_pu, nodes.fan_pl, nodes.masts];
  const machinery = machineryNodes.reduce((sum, node) => sum + countOf(node), 0);
  const rigging = countOf(pylons) + anchors.reduce((sum, { shaft, point }) => sum + countOf(shaft) + countOf(point), 0);
  const deckSpent = countOf(deckMesh) + countOf(gate) + countOf(hollow) + countOf(dock) + countOf(cradles) + countOf(nodes.port_rail);
  const spent = { silhouette: countOf(g) - machinery - rigging - deckSpent, deck: deckSpent, machinery, rigging };

  const sea = { hull: g, homeY: g.position.y, homePitch: g.rotation.x };
  const parts = { gate, hollow, panes, nozzles: { cores, beams, material: coreMaterial, beamMaterial, rim: paints.nozzle_rim },
    lamps: tipLamps, dock, cradles, portRail: nodes.port_rail, fans: [nodes.fan_su, nodes.fan_sl, nodes.fan_pu, nodes.fan_pl],
    masts: nodes.masts, turrets: [nodes.turret_p, nodes.turret_s], rotary: nodes.drum, anchors, pylons, sea, tint, spent, toned: false };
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

// The nozzles, 0 cold to 1 at full burn: a dim warm grey when cold, blue-white as they light, white at the top;
// past 0.4 the long white beams run aft, longer and brighter as it grows.
export const BEAM_LONG = 16;
const IDLE_CORE = '#4E3D33';  // a dim warm grey, lighter than the housings, so the cold throat reads
const COLD = new THREE.Color(IDLE_CORE);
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
