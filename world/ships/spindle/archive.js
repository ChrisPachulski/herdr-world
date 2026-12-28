// The archive: the aisle through the core, 13 m from the ring frame aft of the vestibule to the
// aft hatch, one bay to each platter and each its own, as the reference frames have archives that
// travel (33, 35, 36, 39): a mission cabin's aisle walled with racks, lit from a line overhead.
// Ring frames stand between the bays, each bay's numeral on the frames round it, facing into it,
// and on the yellow floor plates at its frames. The port wall (+x) carries the bay's main kind:
//
//   I    a wall of white lockers two by two, each with its black tag (SP-1A01 ...), a contents
//        card, blue Velcro squares, corner latches and a hinge along its foot (38); one, SP-1C02,
//        folds down open on its hinge to show what it holds.
//   II   tape reels racked on edge above, and three tape drives below whose reels turn behind
//        their windows while platter II reads (41).
//   III  the gold master disc, 0.6 m across, upright on a lit stand in a glass niche, its etched
//        face readable (40), the key to its etchings on a placard beside it, its drawers below.
//   IV   two rack bays of white panels with fastener rows down their posts, white labels, red
//        DANGER and yellow-and-black WARNING plates, and round connectors (37).
//   V    shelves floor to ceiling of bound volumes and archive boxes (39).
//
// The starboard wall (-x) carries each bay's catalogue: a column of three record screens in a dark
// bezel over a keyboard shelf and the bay's reader (34), the kind continued either side of it. The
// screens page through the volume's records, readable shelfmarks and all. Overhead along the crown
// runs the core's conduit: a lit trough, white at its middle and blue-violet to deep blue at its
// edges (13), the aisle's main light, drawn emissive; one cool lamp to a bay. The floor is the
// blue-grey runner between deck plates.
//
// Every printed thing (tags, cards, labels, plates, numerals) is packed into one sheet, and the
// statics of the zone are joined by kind (kit.js merge), so the aisle is drawn in a few calls.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the archive; no doorway of its own (the ring is the vestibule's, the aft
//                          hatch the core room's, whose frame and leaf core.js builds in this zone)
//   build({ zones })       builds into zones.archive and returns what idle moves
//   controls               bay-1 to bay-5, each bay's reader; the locker that opens
//   idle(t, own, drive)    the screens, the turning reels, the disc, the locker, the conduit
//   cockpit(g, m, parts)   nothing outside
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, quad, cube, rod, pipe, mesh, meshes, merge, section, lamp, hitBox, hash, unit, FACE, COLOURS, LAMPS, INK } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, LINING, AXIS, F } from './plan.js';
import { nudge, ASKED } from './flight.js';

export const AREAS = PLAN_AREAS.archive;
export const DOORWAYS = PLAN_DOORWAYS.archive;

const TAU = Math.PI * 2;
const X = LAYOUT.face;                                                       // the rack faces stand at x = +-X
const HIGH = 2.0;                                                            // how high the racks stand over the floor
const FRAME = { half: 0.86, high: 1.948, deep: 0.16 };                       // the ring frames between the bays: half their opening, its head over the floor, along z
const COLUMN = 0.27;                                                         // half the record screens' column, along z
const SCREEN = { w: 0.42, h: 0.29, ys: [1.725, 1.39, 1.055], ppm: 1100 };    // each record screen, its middle over the floor
const SHELF = 0.76;                                                          // the keyboard shelf under the screens, over the floor
const READ = 2.5;                                                            // seconds a platter reads once indexed (flight.js nudge)
const LOCKER = { w: 0.46, h: 0.25, gap: 0.02, rows: 7, foot: 0.06, deep: 0.4 };
const OPENS = { col: 2, row: 1, tag: 'SP-1C02' };                            // the locker that opens: bay I, port, third column, second row down
const PAGE = 4;                                                              // records to a page

///////////////
// The five volumes
///////////////

// What each volume holds, as its bay's screens list it and its reader's tip says. Three pages of
// four records each.
const VOLUMES = [
  {
    n: 'I', name: 'LOGS AND CHARTS', holds: 'flight logs, star charts and the berth register, in the lockers',
    records: [
      ['SP-1A01', 'FLIGHT LOGS 001-040', 'LOCKER'], ['SP-1A02', 'FLIGHT LOGS 041-080', 'LOCKER'], ['SP-1B01', 'STAR CHARTS, INNER SYSTEMS', 'LOCKER'], ['SP-1B03', 'STAR CHARTS, OUTER SYSTEMS', 'LOCKER'],
      ['SP-1C01', 'BERTH REGISTER', 'LOCKER'], ['SP-1C02', 'CREW MANIFESTS', 'OPENS'], ['SP-1D02', 'ROUTE CARDS, HANGAR TO GATE', 'LOCKER'], ['SP-1D05', 'JUMP TABLES, FIVE RINGS', 'LOCKER'],
      ['SP-1E01', 'HANGAR PLANS', 'LOCKER'], ['SP-1E04', 'SPARES LISTS', 'LOCKER'], ['SP-1F02', 'ORBIT WEATHER, 26 MONTHS', 'LOCKER'], ['SP-1G06', 'INDEX TO VOLUME I', 'LOCKER'],
    ],
  },
  {
    n: 'II', name: 'RECORDINGS', holds: 'session reels, telemetry tapes and the ship\'s own sounds',
    records: [
      ['T2-001', 'SESSION REELS 001-012', 'DRIVE 1'], ['T2-013', 'SESSION REELS 013-024', 'DRIVE 1'], ['T2-040', 'TELEMETRY, LIFT RUNS', 'DRIVE 2'], ['T2-052', 'TELEMETRY, JUMPS', 'DRIVE 2'],
      ['T2-077', 'CORE HUM, CALIBRATED', 'DRIVE 3'], ['T2-081', 'HANGAR AMBIENT, NIGHT', 'DRIVE 3'], ['T2-090', 'DEPARTURE CALLS', 'RACK A'], ['T2-104', 'ORBIT PASSES 01-30', 'RACK A'],
      ['T2-118', 'PLATTER READS, RAW', 'RACK B'], ['T2-125', 'ENGINE RUNS, ON THE BENCH', 'RACK B'], ['T2-140', 'VOICE NOTES, PILOT', 'DRIVE 4'], ['T2-151', 'INDEX TO VOLUME II', 'DRIVE 5'],
    ],
  },
  {
    n: 'III', name: 'MASTER RECORD', holds: 'the gold master disc, the key to its etchings and what is cut on its two sides',
    records: [
      ['M3-000', 'MASTER DISC, GOLD', 'NICHE'], ['M3-001', 'KEY TO THE ETCHINGS', 'PLACARD'], ['M3-010', 'THE SHIP, IN PLAN', 'SIDE A'], ['M3-014', 'HOME BERTH, BEARINGS', 'SIDE A'],
      ['M3-020', 'FIVE PLATTERS, ONE SPINE', 'SIDE A'], ['M3-031', 'PICTURES OF THE HANGAR', 'SIDE B'], ['M3-037', 'SOUNDS OF THE CORE', 'SIDE B'], ['M3-042', 'GREETINGS FROM THE CREW', 'SIDE B'],
      ['M3-050', 'HOW TO PLAY THIS DISC', 'SLEEVE'], ['M3-060', 'INDEX OF ALL VOLUMES', 'SLEEVE'], ['M3-070', 'SPARE STYLUS, SEALED', 'DRAWER'], ['M3-071', 'CLEANING KIT', 'DRAWER'],
    ],
  },
  {
    n: 'IV', name: 'SYSTEMS', holds: 'the racks of the core, the lift threads, the platters\' bearings and the engines',
    records: [
      ['R4-A01', 'CORE DATA MODULE, LOWER', 'RACK A'], ['R4-A02', 'CORE DATA MODULE, UPPER', 'RACK A'], ['R4-A05', 'WORK BENCH', 'RACK A'], ['R4-B01', 'RACK POWER DISTRIBUTION', 'RACK B'],
      ['R4-B03', 'THERMAL LOOP', 'RACK B'], ['R4-B06', 'STOWAGE CONTAINER', 'RACK B'], ['R4-C01', 'LIFT THREAD TENSION', 'RACK C'], ['R4-C02', 'PLATTER BEARINGS', 'RACK C'],
      ['R4-C04', 'ENGINE BREECH LOGS', 'RACK C'], ['R4-D01', 'READ HEAD LASERS', 'RACK D'], ['R4-D03', 'BUS A, BUS B', 'RACK D'], ['R4-D07', 'INDEX TO VOLUME IV', 'RACK D'],
    ],
  },
  {
    n: 'V', name: 'LIBRARY', holds: 'bound volumes and boxed papers, shelved floor to ceiling',
    records: [
      ['B5-001', 'ATLAS OF BERTHS', 'SHELF 1'], ['B5-014', 'SHIPWRIGHTS\' NOTES', 'SHELF 1'], ['B5-033', 'HISTORY OF THE STABLE', 'SHELF 2'], ['B5-047', 'COLLECTED LETTERS', 'SHELF 2'],
      ['B5-062', 'ON PLATTERS AND CORES', 'SHELF 3'], ['B5-080', 'A NAVIGATOR\'S TABLES', 'SHELF 3'], ['B5-096', 'BOXED PAPERS, 01-12', 'SHELF 4'], ['B5-104', 'PRESS CUTTINGS', 'SHELF 4'],
      ['B5-121', 'DICTIONARY OF STARS', 'SHELF 5'], ['B5-133', 'MAPS, FOLDED', 'SHELF 5'], ['B5-150', 'THE OWNER\'S BOOKS', 'SHELF 6'], ['B5-166', 'INDEX TO VOLUME V', 'SHELF 6'],
    ],
  },
];
const PAGES = Math.ceil(VOLUMES[0].records.length / PAGE);

// The bays' z ranges between the faces of their frames, and their middles.
const BAYS = LAYOUT.bays.map((bay, i) => ({ ...bay, i, c: bay.z, z0: LAYOUT.frames[i + 1] + FRAME.deep / 2 + 0.005, z1: LAYOUT.frames[i] - FRAME.deep / 2 - 0.005 }));

// The stretches of a wall a bay's kind fills: the port wall whole, the starboard wall either side
// of its screens.
const port = (bay) => [bay.z0, bay.z1];
const starboard = (bay) => [[bay.z0, bay.c - COLUMN - 0.015], [bay.c + COLUMN + 0.015, bay.z1]];

///////////////
// Geometry
///////////////

const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (c, d, k) => [c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k];

// A point on a wall: s the side (1 port, -1 starboard), d how far out of the rack face toward the
// aisle.
const on = (s, d, y, z) => [s * (X - d), y, z];

// A box on a wall from d0 to d1 out of the face, y0 to y1, z0 to z1, its back left off.
function slab(into, s, d0, d1, y0, y1, z0, z1) {
  cube(into, d1 - d0, y1 - y0, Math.abs(z1 - z0), s * (X - (d0 + d1) / 2), (y0 + y1) / 2, (z0 + z1) / 2, [s > 0 ? '+u' : '-u']);
}

// A flat piece on a wall at d, facing the aisle.
function patch(into, s, d, y0, y1, z0, z1) {
  const x = s * (X - d);
  quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [-s, 0, 0]);
}

// One triangle, each corner with the normal it is lit by, turned to face the way they do.
function facet(into, p, n, uvs = null) {
  const turn = crossed([0, 1, 2].map((d) => p[1][d] - p[0][d]), [0, 1, 2].map((d) => p[2][d] - p[0][d]));
  const order = [0, 1, 2].reduce((sum, d) => sum + turn[d] * (n[0][d] + n[1][d] + n[2][d]), 0) >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (const k of order) {
    into.position.push(...p[k]);
    into.normal.push(...unit(n[k]));
    into.uv.push(...(uvs ? uvs[k] : [0, 0]));
  }
}
function band(into, p, n) {
  facet(into, [p[0], p[1], p[2]], [n[0], n[1], n[2]]);
  facet(into, [p[0], p[2], p[3]], [n[0], n[2], n[3]]);
}

// The outline of a rectangle with rounded corners, `n` faces to a corner, as the corners' centres
// and the way each point lies from its own: at(k, r) is the point k at a corner radius r.
function outline(y0, y1, z0, z1, R, n) {
  const points = [];
  [[y1 - R, z1 - R], [y1 - R, z0 + R], [y0 + R, z0 + R], [y0 + R, z1 - R]].forEach(([cy, cz], q) => {
    for (let i = 0; i <= n; i += 1) {
      const t = (q + i / n) * (Math.PI / 2);
      points.push({ cy, cz, ny: Math.cos(t), nz: Math.sin(t) });
    }
  });
  if (n > 0) for (const q of [0, 1, 2, 3]) for (let i = 0; i <= n; i += 1) {
    const t = (i / n) * (Math.PI / 2);
    const [ny, nz] = [[Math.sin(t), Math.cos(t)], [Math.cos(t), -Math.sin(t)], [-Math.sin(t), -Math.cos(t)], [-Math.cos(t), Math.sin(t)]][q];
    Object.assign(points[q * (n + 1) + i], { ny, nz });
  }
  return { points, at: (k, r) => [points[k].cy + points[k].ny * r, points[k].cz + points[k].nz * r] };
}

// A moulded panel on a wall from d0 to d1 out of the face: its corners rounded to R, its front edge
// rolled over `e` in `steps`. With `print`, only its front is laid, mapped onto a picture.
function pad(into, s, d0, d1, y0, y1, z0, z1, { R = 0.012, e = 0.005, n = 3, steps = 2, print: picture = false } = {}) {
  const r = Math.max(e, Math.min(R, (y1 - y0) / 2, (z1 - z0) / 2));
  const line = outline(y0, y1, z0, z1, r, n);
  const N = line.points.length;
  const levels = d1 - e - d0 > 0.002 ? [[d0, r, 0]] : [];                     // one hardly thicker than its rolled edge is all edge
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * (Math.PI / 2);
    levels.push([d1 - e + e * Math.sin(t), r - e * (1 - Math.cos(t)), t]);
  }
  const point = (k, [d, rr]) => on(s, d, ...line.at(k % N, rr));
  const normal = (k, [, , t]) => [-s * Math.sin(t), line.points[k % N].ny * Math.cos(t), line.points[k % N].nz * Math.cos(t)];
  if (!picture) for (let i = 1; i < levels.length; i += 1) for (let k = 0; k < N; k += 1) {
    const [a, b] = [levels[i - 1], levels[i]];
    band(into, [point(k, a), point(k + 1, a), point(k + 1, b), point(k, b)], [normal(k, a), normal(k + 1, a), normal(k + 1, b), normal(k, b)]);
  }
  const last = levels[levels.length - 1];
  const uv = (k) => {
    const [y, z] = line.at(k % N, last[1]);
    return [0.5 + (s * (z - (z0 + z1) / 2)) / (z1 - z0), (y - y0) / (y1 - y0)];
  };
  for (let k = 1; k < N - 1; k += 1) facet(into, [point(0, last), point(k, last), point(k + 1, last)], [[-s, 0, 0], [-s, 0, 0], [-s, 0, 0]], [uv(0), uv(k), uv(k + 1)]);
}

// A moulded frame on a wall round an opening: `b` wide, standing `h` out of d, its corners round.
function rim(into, s, d, h, y0, y1, z0, z1, b, R = 0.014, e = 0.004) {
  const line = outline(y0, y1, z0, z1, R, 4);
  const N = line.points.length;
  const profile = [[b, 0, 1, 0], [b, h - e, 1, 0], [b - e, h, 0, 1], [e, h, 0, 1], [0, h - e, -1, 0], [0, 0, -1, 0]];
  const point = (k, [off, up]) => on(s, d + up, ...line.at(k % N, R + off));
  const normal = (k, [, , out, front]) => [-s * front, line.points[k % N].ny * out, line.points[k % N].nz * out];
  for (let i = 1; i < profile.length; i += 1) for (let k = 0; k < N; k += 1) {
    const [a, c] = [profile[i - 1], profile[i]];
    band(into, [point(k, a), point(k + 1, a), point(k + 1, c), point(k, c)], [normal(k, a), normal(k + 1, a), normal(k + 1, c), normal(k, c)]);
  }
}

// A turned part about the axis n from c: each point of its profile a radius, a height along the
// axis, and the way it faces (outward, along the axis).
function turned(into, c, n, profile, sides = 16) {
  const w = unit(n);
  const a = unit(Math.abs(w[1]) > 0.9 ? crossed(w, [1, 0, 0]) : crossed(w, [0, 1, 0]));
  const b = crossed(w, a);
  const way = (k) => [0, 1, 2].map((d) => Math.cos((k / sides) * TAU) * a[d] + Math.sin((k / sides) * TAU) * b[d]);
  const point = (k, [r, h]) => along(along(c, w, h), way(k), r);
  const normal = (k, [, , out, up]) => way(k).map((v, d) => v * out + w[d] * up);
  for (let i = 1; i < profile.length; i += 1) for (let k = 0; k < sides; k += 1) {
    const [p, q] = [profile[i - 1], profile[i]];
    if (q[0] === 0) facet(into, [point(k, p), point(k + 1, p), point(k, q)], [normal(k, p), normal(k + 1, p), normal(k, q)]);
    else band(into, [point(k, p), point(k + 1, p), point(k + 1, q), point(k, q)], [normal(k, p), normal(k + 1, p), normal(k + 1, q), normal(k, q)]);
  }
}
// A domed head of radius r standing h high, and a small round lamp in its dark seat.
const dome = (into, c, n, r, h, sides = 8) => turned(into, c, n, [[r, 0, 1, 0.3], [r * 0.72, h * 0.75, 0.6, 0.8], [0, h, 0, 1]], sides);
function pip(B, lit, s, d, y, z, r = 0.008) {
  disc(B.dark, on(s, d, y, z), [-s, 0, 0], r * 1.45, 12);
  disc(lit, on(s, d + 0.001, y, z), [-s, 0, 0], r, 12);
}

// A pull on a wall: a round bar `half` either side of z, its ends bent back to the panel at d.
function pull(into, s, d, y, z, half, out = 0.034, r = 0.008) {
  const bend = 0.013;
  pipe(into, [[0, -half], [out - bend, -half], [out - bend * 0.3, -half + bend * 0.3], [out, -half + bend], [out, half - bend], [out - bend * 0.3, half - bend * 0.3], [out - bend, half], [0, half]].map(([o, at]) => on(s, d + o, y, z + at)), r, 10);
}

// A row of domed fastener heads up a post, every `step` from y0 to y1.
function studs(into, s, d, y0, y1, z, step = 0.06) {
  for (let y = y0; y <= y1 + 1e-6; y += step) dome(into, on(s, d, y, z), [-s, 0, 0], 0.0068, 0.005);
}

// A bound volume stood on a shelf, its rounded spine to the aisle at `front`, its pages sunk a
// little below its covers, and gilt bands round its spine if it has them.
function volume(into, B, s, y, tall, front, long, z, t, gilt) {
  const bulge = Math.min(0.009, t * 0.28);
  const [mid, half] = [z + t / 2, t / 2];
  const spine = (k, grow = 0) => {
    const u = -1 + k / 2;
    return [front - bulge * u * u + grow, mid + half * u];
  };
  const lit = (k) => [-s, 0, (-1 + k / 2) * 0.95];
  const [y1, back, cover] = [y + tall, front - long, 0.003];
  const inner = front - bulge - cover;
  for (let k = 0; k < 4; k += 1) {
    const [[da, za], [db, zb]] = [spine(k), spine(k + 1)];
    band(into, [on(s, da, y, za), on(s, db, y, zb), on(s, db, y1, zb), on(s, da, y1, za)], [lit(k), lit(k + 1), lit(k + 1), lit(k)]);
    const zi = (v) => Math.max(z + cover, Math.min(z + t - cover, v));
    quad(into, [on(s, da, y1, za), on(s, db, y1, zb), on(s, inner, y1, zi(zb)), on(s, inner, y1, zi(za))], [0, 1, 0]);
    if (gilt) for (const v of [0.14, 0.82]) {
      const [[ga, ya], [gb, yb]] = [spine(k, 0.0005), spine(k + 1, 0.0005)];
      const [g0, g1] = [y + tall * v, y + tall * v + 0.007];
      band(B.gold, [on(s, ga, g0, ya), on(s, gb, g0, yb), on(s, gb, g1, yb), on(s, ga, g1, ya)], [lit(k), lit(k + 1), lit(k + 1), lit(k)]);
    }
  }
  const edge = front - bulge;
  for (const [side, za, zb] of [[-1, z, z + cover], [1, z + t, z + t - cover]]) {
    quad(into, [on(s, back, y, za), on(s, edge, y, za), on(s, edge, y1, za), on(s, back, y1, za)], [0, 0, side]);
    quad(into, [on(s, back, y1, za), on(s, edge, y1, za), on(s, edge, y1, zb), on(s, back, y1, zb)], [0, 1, 0]);
    quad(into, [on(s, back, y1 - 0.005, zb), on(s, inner, y1 - 0.005, zb), on(s, inner, y1, zb), on(s, back, y1, zb)], [0, 0, -side]);
  }
  quad(B.pages, [on(s, back, y1 - 0.005, z + cover), on(s, inner, y1 - 0.005, z + cover), on(s, inner, y1 - 0.005, z + t - cover), on(s, back, y1 - 0.005, z + t - cover)], [0, 1, 0]);
}

// A ring frame across the spine: a plate from the lining in to the opening, whose head is square with
// rounded corners, every edge rolled.
function frameAt(into, z) {
  const outer = LINING + 0.02;
  const [foot, head, corner, e] = [F - 0.03, F + FRAME.high, 0.11, 0.014];
  const reach = Math.acos((foot - AXIS) / outer);
  const shape = new THREE.Shape();
  shape.absarc(0, AXIS, outer, Math.PI / 2 - reach, Math.PI / 2 + reach, false);
  shape.lineTo(-FRAME.half, foot);
  shape.lineTo(-FRAME.half, head - corner);
  shape.absarc(-FRAME.half + corner, head - corner, corner, Math.PI, Math.PI / 2, true);
  shape.lineTo(FRAME.half - corner, head);
  shape.absarc(FRAME.half - corner, head - corner, corner, Math.PI / 2, 0, true);
  shape.lineTo(FRAME.half, foot);
  const cut = smoothed(new THREE.ExtrudeGeometry(shape, { depth: FRAME.deep - 2 * e, curveSegments: 24, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2 }).translate(0, 0, z - FRAME.deep / 2 + e), 0.7);
  for (const [name, list] of Object.entries(into)) for (const v of cut.attributes[name].array) list.push(v);
  cut.dispose();
}

// A round face of `sides` facets about c, facing n, radius r. With `span`, its corners are mapped
// onto a picture centred on the face, its rim at `span` from the picture's middle.
function disc(into, c, n, r, sides = 16, span = 0) {
  const w = unit(n);
  const a = unit(Math.abs(w[1]) > 0.9 ? crossed(w, [1, 0, 0]) : crossed(w, [0, 1, 0]));
  const b = crossed(w, a);
  const p = (i) => {
    const t = (i / sides) * TAU;
    return [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * a[d] + Math.sin(t) * b[d]));
  };
  const q = (i) => {
    const t = (i / sides) * TAU;
    return [0.5 + span * Math.cos(t), 0.5 + span * Math.sin(t)];
  };
  for (let k = 0; k < sides; k += 1) {
    const tri = [c, p(k), p(k + 1)];
    const uvs = [[0.5, 0.5], q(k), q(k + 1)];
    const n0 = crossed([0, 1, 2].map((d) => tri[1][d] - tri[0][d]), [0, 1, 2].map((d) => tri[2][d] - tri[0][d]));
    const order = n0[0] * w[0] + n0[1] * w[1] + n0[2] * w[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of order) {
      into.position.push(...tri[i]);
      into.normal.push(...w);
      into.uv.push(...(span ? uvs[i] : [0, 0]));
    }
  }
}

// A drum from a to b, radius r: its side in `side` and its two ends in `ends`.
function drum(side, ends, a, b, r, sides = 20) {
  rod(side, a, b, r, sides);
  const axis = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  disc(ends, b, axis, r, sides);
  disc(ends, a, axis.map((v) => -v), r, sides);
}

///////////////
// The sheet: every printed thing, packed into one picture
///////////////

// A sheet holds each printed piece once by its key (its size in pixels and how it is drawn), and
// each quad laid with it; packed, every quad's corners are moved onto its piece.
function sheet() {
  return { pieces: new Map(), uses: [] };
}
function print(paper, key, w, h, draw, ppm = 1100) {
  if (!paper.pieces.has(key)) paper.pieces.set(key, { pw: Math.max(8, Math.round(w * ppm)), ph: Math.max(8, Math.round(h * ppm)), draw });
  return key;
}
// Lay a printed piece (or, with no sheet, a whole picture) w by h about c, facing n, its top
// toward `up`.
function stick(paper, into, key, c, n, up, w, h) {
  const right = crossed(up, n);
  const corner = (i, j) => along(along(c, right, (i * w) / 2), up, (j * h) / 2);
  const start = into.uv.length;
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n);
  if (paper) paper.uses.push({ into, start, key });
}
// The same on a wall, facing the aisle.
const onWall = (paper, into, key, s, d, y, z, w, h) => stick(paper, into, key, on(s, d, y, z), [-s, 0, 0], [0, 1, 0], w, h);

// Pack the pieces in rows, draw them, and move every quad's corners onto its piece.
function pack(paper) {
  const W = 2048;
  const PAD = 3;
  const order = [...paper.pieces.values()].sort((a, b) => b.ph - a.ph);
  let [x, y, row] = [PAD, PAD, 0];
  for (const piece of order) {
    if (x + piece.pw + PAD > W) [x, y, row] = [PAD, y + row + PAD * 2, 0];
    Object.assign(piece, { x, y });
    x += piece.pw + PAD * 2;
    row = Math.max(row, piece.ph);
  }
  const H = Math.ceil((y + row + PAD) / 4) * 4;
  const texture = canvasTex(W, H, (pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, W, H);
    for (const piece of order) {
      pen.save();
      pen.translate(piece.x, piece.y);
      pen.beginPath();
      pen.rect(0, 0, piece.pw, piece.ph);
      pen.clip();
      piece.draw(pen, piece.pw, piece.ph);
      pen.restore();
    }
  });
  for (const { into, start, key, count = 12 } of paper.uses) {
    const piece = paper.pieces.get(key);
    const [u0, u1] = [(piece.x + 0.5) / W, (piece.x + piece.pw - 0.5) / W];
    const [v0, v1] = [1 - (piece.y + piece.ph - 0.5) / H, 1 - (piece.y + 0.5) / H];
    for (let k = start; k < start + count; k += 2) {
      into.uv[k] = u0 + into.uv[k] * (u1 - u0);
      into.uv[k + 1] = v0 + into.uv[k + 1] * (v1 - v0);
    }
  }
  texture.userData = { size: [W, H] };
  return texture;
}

///////////////
// What is printed
///////////////

// One line, as large as fits `w`, at most `size` pixels.
function line(pen, words, x, y, w, size, { color = '#1C1E21', align = 'left', weight = 700, track = 0 } = {}) {
  text(pen, words, x, y, { font: fitFont(pen, words, w, Math.max(8, Math.round(size)), FACE, weight, track), color, align, track: `${track}px` });
}

// A black tag with white lettering (38).
const tag = (words) => (pen, w, h) => {
  pen.fillStyle = '#16181B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A5E63';
  pen.lineWidth = Math.max(1, h * 0.06);
  pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
  line(pen, words, w / 2, h * 0.74, w * 0.84, h * 0.66, { color: '#F1F0EA', align: 'center', weight: 600, track: 1 });
};

// A contents card: white paper, black type, a line or more (38).
const card = (lines) => (pen, w, h) => {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#A9A69C';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  const step = Math.min(h * 0.26, (h * 0.8) / lines.length);
  const top = (h - step * lines.length) / 2;
  lines.forEach((words, i) => line(pen, words, w * 0.09, top + step * (i + 0.8), w * 0.82, step * 0.8, { color: '#0E1013', weight: 600 }));
};

// A white rack label, with a bar code over its lines unless told not (37).
const sticker = (lines, { code = true } = {}) => (pen, w, h) => {
  pen.fillStyle = '#F7F6F0';
  pen.fillRect(0, 0, w, h);
  let top = h * 0.1;
  if (code) {
    pen.fillStyle = '#1C1E21';
    for (let i = 0, x = w * 0.08; x < w * 0.42; i += 1) {
      const bar = (1 + Math.floor(hash(i + lines[0].length * 7) * 3)) * Math.max(1, w * 0.006);
      if (i % 2 === 0) pen.fillRect(x, h * 0.08, bar, h * 0.16);
      x += bar;
    }
    top = h * 0.3;
  }
  const step = (h - top - h * 0.08) / lines.length;
  lines.forEach((words, i) => line(pen, words, w / 2, top + step * (i + 0.8), w * 0.86, step * 0.78, { align: 'center' }));
};

// A DANGER plate: the red oval on black over white small print (37).
const dangerPlate = (lines) => (pen, w, h) => {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16181B';
  pen.fillRect(w * 0.04, h * 0.05, w * 0.92, h * 0.36);
  pen.fillStyle = '#C8261E';
  pen.beginPath();
  pen.ellipse(w / 2, h * 0.23, w * 0.4, h * 0.15, 0, 0, TAU);
  pen.fill();
  line(pen, 'DANGER', w / 2, h * 0.3, w * 0.62, h * 0.22, { color: '#FFFFFF', align: 'center', weight: 800, track: 1 });
  lines.forEach((words, i) => line(pen, words, w / 2, h * (0.6 + i * 0.18), w * 0.86, h * 0.14, { align: 'center' }));
};

// A yellow-and-black WARNING or CAUTION sticker with small print (22, 37).
const caution = (word, lines) => (pen, w, h) => {
  pen.fillStyle = '#E7B416';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1E21';
  const band = Math.min(w, h) * 0.11;
  for (let x = -h; x < w + h; x += band * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + band, h);
    pen.lineTo(x + band + h, 0);
    pen.lineTo(x + h, 0);
    pen.fill();
  }
  pen.fillStyle = '#E7B416';
  pen.fillRect(band, band, w - band * 2, h - band * 2);
  const inner = h - band * 2;
  line(pen, word, w / 2, band + inner * 0.3, w - band * 3, inner * 0.26, { align: 'center', weight: 800, track: 1 });
  lines.forEach((words, i) => line(pen, words, w / 2, band + inner * (0.57 + i * 0.22), w - band * 3, inner * 0.18, { align: 'center', weight: 600 }));
};

// A bay's numeral on its ring frames: black, a yellow keyline, VOL over the numeral.
const numeral = (n) => (pen, w, h) => {
  pen.fillStyle = '#16181B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E7B416';
  pen.lineWidth = h * 0.035;
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  line(pen, 'VOL', w / 2, h * 0.3, w * 0.6, h * 0.17, { color: '#9FE8FF', align: 'center', track: 3 });
  line(pen, n, w / 2, h * 0.84, w * 0.8, h * 0.52, { color: '#F1F0EA', align: 'center', weight: 800, track: 2 });
};

// A yellow floor plate at a ring frame, hatched at its ends (25). The bay aft of it reads the
// right way up walking aft, on its aft half; the bay forward of it walking forward, on its fore.
const floorPlate = (fore, aft) => (pen, w, h) => {
  pen.fillStyle = '#E7B416';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1E21';
  for (const [x0, x1] of [[0, w * 0.14], [w * 0.86, w]]) {
    pen.save();
    pen.beginPath();
    pen.rect(x0, 0, x1 - x0, h);
    pen.clip();
    for (let x = x0 - h; x < x1; x += h * 0.5) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h * 0.25, h);
      pen.lineTo(x + h * 1.25, 0);
      pen.lineTo(x + h, 0);
      pen.fill();
    }
    pen.restore();
  }
  pen.fillStyle = '#8C7A3A';
  for (const u of [0.18, 0.82]) for (const v of [0.2, 0.8]) pen.fillRect(w * u - 3, h * v - 3, 6, 6);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(w * 0.16, h * 0.48, w * 0.68, Math.max(2, h * 0.04));
  if (aft) line(pen, aft, w * 0.5, h * 0.4, w * 0.3, h * 0.34, { align: 'center', weight: 800, track: 2 });
  if (fore) {
    pen.save();
    pen.translate(w * 0.5, h * 0.6);
    pen.rotate(Math.PI);
    line(pen, fore, 0, 0, w * 0.3, h * 0.34, { align: 'center', weight: 800, track: 2 });
    pen.restore();
  }
};

// A locker door's face: white, felt patches at its ends, blue Velcro, its tag and contents card,
// and the hinge's slots along its foot (38).
const door = (name, lines) => (pen, w, h) => {
  pen.fillStyle = '#ECEBE4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#B7B4AA';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#C9C6BB';
  for (const u of [0.04, 0.88]) pen.fillRect(w * u, h * 0.38, w * 0.08, h * 0.26);
  pen.fillStyle = COLOURS.velcro;
  for (const [u, v] of [[0.17, 0.26], [0.75, 0.26], [0.17, 0.66], [0.75, 0.66]]) pen.fillRect(w * u, h * v, w * 0.08, h * 0.12);
  pen.fillStyle = '#16181B';
  pen.fillRect(w * 0.4, h * 0.04, w * 0.2, h * 0.11);
  line(pen, name, w / 2, h * 0.125, w * 0.17, h * 0.08, { color: '#F1F0EA', align: 'center', weight: 600 });
  pen.fillStyle = '#F4F2EA';
  pen.fillRect(w * 0.33, h * 0.24, w * 0.34, h * 0.5);
  const step = (h * 0.4) / lines.length;
  lines.forEach((words, i) => line(pen, words, w * 0.36, h * 0.28 + step * (i + 0.75), w * 0.28, step * 0.62, { weight: 500 }));
  pen.fillStyle = '#9A978E';
  pen.fillRect(w * 0.06, h * 0.86, w * 0.88, h * 0.07);
  pen.fillStyle = '#4A4C50';
  for (let x = w * 0.08; x < w * 0.9; x += w * 0.06) pen.fillRect(x, h * 0.875, w * 0.035, h * 0.045);
};

// A bound volume's label, its lettering up the spine.
const spineLabel = (words) => (pen, w, h) => {
  pen.fillStyle = '#F4F2EA';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w * 0.66, h / 2);
  pen.rotate(-Math.PI / 2);
  line(pen, words, 0, 0, h * 0.86, w * 0.62, { align: 'center' });
  pen.restore();
};

// A keyboard seen from above: keys in rows on a dark tray (34).
const keyboard = (pen, w, h) => {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#6B7178';
  const kw = (w * 0.92) / 14;
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 14 - (r % 2); k += 1) pen.fillRect(w * 0.04 + k * kw + (r % 2) * kw * 0.5 + kw * 0.08, h * (0.08 + r * 0.18), kw * 0.84, h * 0.14);
  pen.fillRect(w * 0.04 + kw * 3, h * 0.8, kw * 8, h * 0.13);
};

// A tape drive's face strip: the drive's number large, TAPE DRIVE and its unit (41).
const driveStrip = (n) => (pen, w, h) => {
  pen.fillStyle = '#C9CDD1';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16181B';
  pen.fillRect(w * 0.04, h * 0.12, h * 0.76, h * 0.76);
  line(pen, String(n), w * 0.04 + h * 0.38, h * 0.76, h * 0.6, h * 0.64, { color: '#F1F0EA', align: 'center', weight: 800 });
  line(pen, 'TAPE DRIVE', w * 0.06 + h, h * 0.48, w * 0.5, h * 0.3, { weight: 700, track: 2 });
  line(pen, `VOL II  ·  UNIT 2-${n}`, w * 0.06 + h, h * 0.82, w * 0.5, h * 0.24, { color: '#4B4F52', weight: 600, track: 1 });
  pen.fillStyle = '#1C1E21';
  for (let k = 0; k < 5; k += 1) pen.fillRect(w * (0.72 + k * 0.05), h * 0.3, w * 0.025, h * 0.4);
};

// A tape reel's face, turned as the drive reads: a silver flange with three windows onto the
// brown tape pack, its hub slotted; outside its rim nothing (41).
const reelFace = (pen, w) => {
  pen.clearRect(0, 0, w, w);
  const c = w / 2;
  const r = w * 0.49;
  pen.fillStyle = '#C4C9CE';
  pen.beginPath();
  pen.arc(c, c, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#4A372B';
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU;
    pen.beginPath();
    pen.arc(c, c, r * 0.86, a + 0.25, a + 1.65);
    pen.arc(c, c, r * 0.36, a + 1.45, a + 0.45, true);
    pen.closePath();
    pen.fill();
  }
  pen.strokeStyle = '#2C221B';
  pen.lineWidth = 2;
  for (let k = 0; k < 6; k += 1) {
    pen.beginPath();
    pen.arc(c, c, r * (0.5 + k * 0.06), 0, TAU);
    pen.stroke();
  }
  pen.strokeStyle = '#8E969E';
  pen.lineWidth = w * 0.012;
  pen.beginPath();
  pen.arc(c, c, r * 0.97, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#E2E5E8';
  pen.beginPath();
  pen.arc(c, c, r * 0.3, 0, TAU);
  pen.fill();
  pen.fillStyle = '#25292F';
  pen.beginPath();
  pen.arc(c, c, r * 0.11, 0, TAU);
  pen.fill();
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.6;
    pen.fillRect(c + Math.cos(a) * r * 0.16 - r * 0.03, c + Math.sin(a) * r * 0.16 - r * 0.03, r * 0.06, r * 0.06);
  }
  pen.fillStyle = '#E7B416';
  pen.fillRect(c + r * 0.4, c - r * 0.04, r * 0.18, r * 0.08);
};

// The gold master disc's etched face: fine grooves, a plan of the ship, the five rings of its
// jump, five strokes for its five volumes, the way to play it, home among its beacons, and its
// name round the rim (40). An original record, not a copy of any.
const etching = (pen, w) => {
  const c = w / 2;
  const r = w * 0.495;
  const grad = pen.createRadialGradient(c * 0.8, c * 0.7, r * 0.1, c, c, r);
  grad.addColorStop(0, '#F4D77A');
  grad.addColorStop(0.55, '#D2A93A');
  grad.addColorStop(1, '#9C7A22');
  pen.fillStyle = '#1A140A';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = grad;
  pen.beginPath();
  pen.arc(c, c, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(90, 64, 12, 0.35)';
  pen.lineWidth = 1;
  for (let k = 0; k < 60; k += 1) {
    pen.beginPath();
    pen.arc(c, c, r * (0.12 + k * 0.0125), 0, TAU);
    pen.stroke();
  }
  const ink = '#4A340A';
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  pen.lineWidth = w * 0.004;
  const stroke = (pts) => {
    pen.beginPath();
    pts.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.stroke();
  };
  const ring = (x, y, rr) => {
    pen.beginPath();
    pen.arc(x, y, rr, 0, TAU);
    pen.stroke();
  };
  // The ship in plan: a spine through five platters, three engines at its tail.
  const [sx, sy] = [c - r * 0.48, c - r * 0.4];
  stroke([[sx - r * 0.3, sy], [sx + r * 0.32, sy]]);
  [0.08, 0.11, 0.13, 0.11, 0.08].forEach((pr, i) => {
    pen.beginPath();
    pen.ellipse(sx - r * 0.12 + i * r * 0.07, sy, r * 0.018, r * pr, 0, 0, TAU);
    pen.stroke();
  });
  for (const dy of [-0.025, 0, 0.025]) stroke([[sx + r * 0.32, sy + r * dy], [sx + r * 0.38, sy + r * dy * 1.8]]);
  // The five rings of the jump, round a point.
  const [jx, jy] = [c + r * 0.42, c - r * 0.38];
  for (let k = 1; k <= 5; k += 1) ring(jx, jy, r * 0.035 * k);
  // Five strokes, the volumes, under the ship and under the rings.
  for (const [x0, y0] of [[sx - r * 0.12, sy + r * 0.2], [jx - r * 0.1, jy + r * 0.24]]) for (let k = 0; k < 5; k += 1) stroke([[x0 + k * r * 0.05, y0], [x0 + k * r * 0.05, y0 + r * 0.06]]);
  // How to play it: the disc, the arm from the rim, the turns marked under it.
  const [px, py] = [c - r * 0.42, c + r * 0.38];
  ring(px, py, r * 0.17);
  ring(px, py, r * 0.03);
  stroke([[px + r * 0.26, py - r * 0.2], [px + r * 0.2, py + r * 0.05], [px + r * 0.08, py + r * 0.08]]);
  for (let k = 0; k < 7; k += 1) pen.fillRect(px - r * 0.18 + k * r * 0.055, py + r * 0.25, r * (k % 3 === 0 ? 0.035 : 0.015), r * 0.012);
  // Home: a berth with lines out to fifteen beacons.
  const [hx, hy] = [c + r * 0.4, c + r * 0.36];
  for (let k = 0; k < 15; k += 1) {
    const a = (k / 15) * TAU + 0.2;
    const l = r * (0.1 + hash(k + 3) * 0.14);
    stroke([[hx, hy], [hx + Math.cos(a) * l, hy + Math.sin(a) * l]]);
    for (let m = 0; m < 4; m += 1) pen.fillRect(hx + Math.cos(a) * l * (0.4 + m * 0.15) - 1.5, hy + Math.sin(a) * l * (0.4 + m * 0.15) - 1.5, 3, 3);
  }
  // Its name round the rim, and the hole in its middle.
  pen.font = `700 ${Math.round(r * 0.06)}px ${FACE}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const words = 'SPINDLE  ·  MASTER RECORD  ·  VOLUME III  ·  TO BE PLAYED AT ONE TURN OF THE CORE  ·  ';
  [...words].forEach((ch, i) => {
    const a = -Math.PI / 2 + (i / words.length) * TAU;
    pen.save();
    pen.translate(c + Math.cos(a) * r * 0.91, c + Math.sin(a) * r * 0.91);
    pen.rotate(a + Math.PI / 2);
    pen.fillText(ch, 0, 0);
    pen.restore();
  });
  pen.fillStyle = '#E8C766';
  pen.beginPath();
  pen.arc(c, c, r * 0.06, 0, TAU);
  pen.fill();
  pen.fillStyle = '#1A140A';
  pen.beginPath();
  pen.arc(c, c, r * 0.022, 0, TAU);
  pen.fill();
};

// The key to the etchings: each figure of the disc and what it says (40).
const etchingKey = (pen, w, h) => {
  pen.fillStyle = '#F4F2EA';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(0, 0, w, h * 0.12);
  line(pen, 'KEY TO THE ETCHINGS  ·  M3-001', w / 2, h * 0.085, w * 0.9, h * 0.065, { color: '#F1F0EA', align: 'center', track: 1 });
  const rows = [
    ['THE SHIP IN PLAN', 'one spine, five platters, three engines'],
    ['THE FIVE RINGS', 'the jump, as the stars draw round it'],
    ['FIVE STROKES', 'the five volumes of the archive'],
    ['HOW TO PLAY', 'the arm from the rim, one turn of the core'],
    ['HOME', 'the berth, and fifteen beacons round it'],
  ];
  rows.forEach(([head, body], i) => {
    const y = h * (0.2 + i * 0.16);
    pen.strokeStyle = '#7A5A14';
    pen.lineWidth = Math.max(1, w * 0.006);
    pen.beginPath();
    pen.arc(w * 0.13, y + h * 0.04, h * 0.05, 0, TAU);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.08, y + h * 0.04);
    pen.lineTo(w * 0.18, y + h * 0.04);
    pen.stroke();
    line(pen, head, w * 0.25, y + h * 0.035, w * 0.7, h * 0.05, { weight: 800 });
    line(pen, body, w * 0.25, y + h * 0.095, w * 0.7, h * 0.042, { weight: 500, color: '#3A3E42' });
  });
};

///////////////
// The record screens
///////////////

// A bay's three screens stacked in one picture: its volume and platter, a page of its records,
// and its shelf map with the page's places lit. `reading` runs from 1 down to 0 as it reads.
function screens(pen, W, H, v, page, reading) {
  const vol = VOLUMES[v];
  const h = H / 3;
  const lit = reading > 0;
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, W, H);
  // The volume and its platter.
  line(pen, `VOL ${vol.n}`, W * 0.06, h * 0.25, W * 0.4, h * 0.17, { color: INK.cyan, track: 2 });
  line(pen, `PLATTER ${vol.n}`, W * 0.94, h * 0.22, W * 0.4, h * 0.1, { color: INK.dim, align: 'right', track: 1 });
  line(pen, vol.name, W * 0.06, h * 0.42, W * 0.56, h * 0.12, { color: INK.caption, track: 1 });
  pen.fillStyle = INK.rule;
  pen.fillRect(W * 0.06, h * 0.48, W * 0.88, 2);
  const [cx, cy, cr] = [W * 0.8, h * 0.72, h * 0.2];
  pen.strokeStyle = '#2A4A60';
  pen.lineWidth = 2;
  for (let k = 1; k <= 4; k += 1) {
    pen.beginPath();
    pen.arc(cx, cy, cr * (0.25 + k * 0.19), 0, TAU);
    pen.stroke();
  }
  const sector = -Math.PI / 2 + (page / PAGES) * TAU;
  pen.strokeStyle = lit ? INK.amber : INK.cyan;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(cx, cy, cr * 0.82, sector, sector + TAU / PAGES - 0.15);
  pen.stroke();
  pen.strokeStyle = INK.caption;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(cx - cr * 1.6, cy - cr * 0.9);
  pen.lineTo(cx + Math.cos(sector + 0.4) * cr * 0.82, cy + Math.sin(sector + 0.4) * cr * 0.82);
  pen.stroke();
  line(pen, lit ? 'READING' : 'INDEXED', W * 0.06, h * 0.67, W * 0.4, h * 0.12, { color: lit ? INK.amber : INK.green, track: 2 });
  line(pen, `TRACK ${String(7 + page * 9).padStart(2, '0')}  ·  SECTOR ${page + 1}`, W * 0.06, h * 0.8, W * 0.5, h * 0.08, { color: INK.dim, track: 1 });
  pen.fillStyle = INK.rule;
  pen.fillRect(W * 0.06, h * 0.87, W * 0.5, h * 0.035);
  pen.fillStyle = lit ? INK.amber : INK.green;
  pen.fillRect(W * 0.06, h * 0.87, W * 0.5 * (lit ? 1 - reading : 1), h * 0.035);
  // A page of records.
  const y0 = h;
  pen.fillStyle = '#1E3A4E';
  pen.fillRect(0, y0, W, 4);
  line(pen, 'RECORDS', W * 0.06, y0 + h * 0.14, W * 0.5, h * 0.09, { color: INK.cyan, track: 2 });
  line(pen, `PAGE ${page + 1} / ${PAGES}`, W * 0.94, y0 + h * 0.14, W * 0.36, h * 0.08, { color: INK.dim, align: 'right' });
  vol.records.slice(page * PAGE, page * PAGE + PAGE).forEach(([mark, title, place], i) => {
    const y = y0 + h * (0.2 + i * 0.198);
    pen.fillStyle = i % 2 ? '#0A1824' : '#0F2232';
    pen.fillRect(W * 0.04, y, W * 0.92, h * 0.185);
    line(pen, mark, W * 0.07, y + h * 0.075, W * 0.4, h * 0.065, { color: INK.cyan, track: 1 });
    line(pen, place, W * 0.93, y + h * 0.075, W * 0.4, h * 0.055, { color: INK.dim, align: 'right' });
    line(pen, title, W * 0.07, y + h * 0.163, W * 0.86, h * 0.075, { color: INK.caption, weight: 600 });
  });
  // The shelf map: the bay's places, those on this page lit.
  const y1 = h * 2;
  pen.fillStyle = '#1E3A4E';
  pen.fillRect(0, y1, W, 4);
  line(pen, 'SHELF MAP', W * 0.06, y1 + h * 0.14, W * 0.5, h * 0.09, { color: INK.cyan, track: 2 });
  line(pen, 'PORT  ·  STARBOARD', W * 0.94, y1 + h * 0.14, W * 0.42, h * 0.065, { color: INK.dim, align: 'right', track: 1 });
  const [cols, rows] = [8, 4];
  const cw = (W * 0.88) / cols;
  const ch = (h * 0.56) / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k < cols; k += 1) {
      const n = r * cols + k;
      const here = Math.floor(hash(n + v * 31) * PAGES) === page && hash(n * 3 + v) > 0.45;
      pen.fillStyle = here ? (lit ? INK.amber : INK.cyan) : '#16364C';
      pen.fillRect(W * 0.06 + k * cw + 2, y1 + h * 0.22 + r * ch + 2, cw - 4, ch - 4);
    }
  }
  line(pen, `${vol.records.length} RECORDS  ·  ${PAGES} PAGES  ·  READER BELOW`, W * 0.06, y1 + h * 0.93, W * 0.88, h * 0.065, { color: INK.dim, track: 1 });
}

///////////////
// The kinds of wall
///////////////

// Lockers two by two in a stretch (38): their faces, Velcro, felt, latches and hinges, a dark
// backing in the gaps, each its tag and most a contents card; the one that opens is left as a hole
// in the backing.
const CARDS = [
  ['FLIGHT DATA FILE'], ['CHART TUBES', 'DIVIDERS', 'PARALLEL RULES'], ['LOG BOOKS', 'SPARE PENS'], ['BERTH CARDS', 'SEAL TAPE'],
  ['STAR ATLAS', 'LENS TISSUE'], ['CAMERA BAG', 'FILM CANS'], ['SPARE FUSES', 'LAMP CAPS'], ['CHECKLISTS', 'CUE CARDS'],
  ['ROUTE CARDS'], ['TIDE TABLES', 'ORBIT WEATHER'], ['SPARES LISTS'], ['HANGAR PLANS', 'ROLLED'],
];
function lockerGrid(s, z0, z1) {
  const { w, h, gap, rows, foot } = LOCKER;
  const cols = Math.floor((z1 - z0 + gap) / (w + gap));
  const span = cols * (w + gap) - gap;
  const top = F + foot + rows * (h + gap) - gap;
  const start = (z0 + z1) / 2 - (s * span) / 2;
  const at = (c, r) => ({ zc: start + s * (c * (w + gap) + w / 2), yc: top - r * (h + gap) - h / 2 });
  return { cols, top, at };
}
const SOFT = { R: 0.004, e: 0.002, n: 2, steps: 1 };                          // a square of Velcro or felt
function lockers(B, paper, s, z0, z1, first, opens = null) {
  const { w, h, rows } = LOCKER;
  const grid = lockerGrid(s, z0, z1);
  const backing = [[F, grid.top + 0.02, z0, z1]];
  if (opens) backing.splice(0, 1, [F, opens.y0, z0, z1], [opens.y1, grid.top + 0.02, z0, z1], [opens.y0, opens.y1, z0, opens.z0], [opens.y0, opens.y1, opens.z1, z1]);
  for (const [y0, y1, za, zb] of backing) patch(B.dark, s, 0, y0, y1, za, zb);
  for (let c = 0; c < grid.cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const { zc, yc } = grid.at(c, r);
      const name = `SP-1${String.fromCharCode(first + c)}${String(r + 1).padStart(2, '0')}`;
      if (opens && name === opens.tag) continue;
      pad(B.locker, s, 0, 0.03, yc - h / 2, yc + h / 2, zc - w / 2, zc + w / 2, { R: 0.018, e: 0.008 });
      for (const [u, v] of [[-0.3, 0.2], [0.2, 0.2], [-0.3, -0.2], [0.2, -0.2]]) pad(B.velcro, s, 0.03, 0.0325, yc + v * h - 0.014, yc + v * h + 0.014, zc + s * u * w - 0.018, zc + s * u * w + 0.018, SOFT);
      for (const u of [-0.42, 0.42]) pad(B.felt, s, 0.03, 0.0335, yc - 0.03, yc + 0.035, zc + s * u * w - 0.022, zc + s * u * w + 0.022, SOFT);
      rod(B.steel, on(s, 0.031, yc - h / 2 + 0.018, zc - w * 0.44), on(s, 0.031, yc - h / 2 + 0.018, zc + w * 0.44), 0.0055, 10);
      for (const u of [-1, 1]) pad(B.chrome, s, 0.028, 0.046, yc + h / 2 - 0.037, yc + h / 2 - 0.009, zc + u * (w / 2 - 0.03) - 0.014, zc + u * (w / 2 - 0.03) + 0.014, { R: 0.007, e: 0.005, n: 2, steps: 1 });
      onWall(paper, B.paper, print(paper, `tag:${name}`, 0.085, 0.026, tag(name)), s, 0.032, yc + h / 2 - 0.035, zc, 0.085, 0.026);
      const words = CARDS[Math.floor(hash(c * 7 + r * 3 + first) * CARDS.length)];
      if (hash(c * 11 + r * 5 + first * 3) > 0.3) onWall(paper, B.paper, print(paper, `card:${words.join('|')}`, 0.13, 0.08, card(words)), s, 0.032, yc - 0.012, zc, 0.13, 0.08);
    }
  }
}

// The locker that opens: its cavity in the wall, what it holds (the crew manifests in binders, a
// box of cards, a rolled chart), and its door on the hinge along its foot, which folds down toward
// the aisle.
function openLocker(zone, B, paper, s, spot, words) {
  const { w, h, deep } = LOCKER;
  const { zc, y0, y1, z0: za, z1: zb } = spot;
  const x = (d) => s * (X - d);
  quad(B.cavity, [[x(0), y0, za], [x(-deep), y0, za], [x(-deep), y0, zb], [x(0), y0, zb]], [0, 1, 0]);
  quad(B.cavity, [[x(0), y1, za], [x(-deep), y1, za], [x(-deep), y1, zb], [x(0), y1, zb]], [0, -1, 0]);
  for (const [z, n] of [[za, 1], [zb, -1]]) quad(B.cavity, [[x(0), y0, z], [x(-deep), y0, z], [x(-deep), y1, z], [x(0), y1, z]], [0, 0, n]);
  patch(B.cavity, s, -deep, y0, y1, za, zb);
  let z = za + 0.03;
  [[B.velcro, 0.05], [B.harness, 0.045], [B.seat, 0.05], [B.velcro, 0.04]].forEach(([into, t], k) => {
    slab(into, s, -0.33, -0.05, y0, y0 + 0.2, z, z + t);
    onWall(paper, B.paper, print(paper, `spine:${k}`, 0.026, 0.13, spineLabel(['CREW', 'MANIFEST', 'VOL I', `0${k + 1}`][k])), s, -0.049, y0 + 0.11, z + t / 2, 0.026, 0.13);
    z += t + 0.006;
  });
  slab(B.box, s, -0.3, -0.06, y0, y0 + 0.11, zb - 0.2, zb - 0.04);
  onWall(paper, B.paper, print(paper, 'box:manifest', 0.14, 0.05, sticker(['MANIFEST CARDS'], { code: false })), s, -0.059, y0 + 0.06, zb - 0.12, 0.14, 0.05);
  drum(B.white, B.white, [x(-0.2), y0 + 0.148, zb - 0.22], [x(-0.2), y0 + 0.148, zb - 0.02], 0.035);
  const hinge = new THREE.Group();
  hinge.position.set(x(0.015), y0, zc);
  hinge.name = 'sp-archive-locker-door';
  zone.add(hinge);
  const leaf = { white: bin(), paper: bin() };
  const shell = { R: 0.018, e: 0.008 };
  pad(leaf.white, s, 0, 0.03, y0, y1, za, zb, shell);
  patch(leaf.white, -s, 2 * X, y0 + 0.012, y1 - 0.012, za + 0.012, zb - 0.012);
  pad(leaf.paper, s, 0, 0.0305, y0, y1, za, zb, { ...shell, print: true });
  paper.uses.push({ into: leaf.paper, start: 0, count: leaf.paper.uv.length, key: print(paper, `door:${OPENS.tag}`, w, h, door(OPENS.tag, words), 900) });
  for (const { position } of Object.values(leaf)) for (let k = 0; k < position.length; k += 1) position[k] -= hinge.position.getComponent(k % 3);
  return { hinge, leaf };
}

// Tape reels racked on edge in an open black rack (41): two shelves of them, leaning a little, each
// its brown tape pack between two flanges whose faces (laid in `stored`) show the windows and hub.
function reelRack(B, stored, s, y0, y1, z0, z1, seed) {
  const d = 0.3;
  for (const y of [y0 + 0.01, (y0 + y1) / 2, y1 - 0.01]) slab(B.harness, s, 0, d, y - 0.01, y + 0.01, z0, z1);
  for (const z of [z0 + 0.01, z1 - 0.01]) slab(B.harness, s, 0, d, y0, y1, z - 0.01, z + 0.01);
  patch(B.dark, s, 0.001, y0, y1, z0, z1);
  const rr = Math.min(0.135, (y1 - y0) / 4 - 0.02);
  let k = 0;
  for (const base of [y0 + 0.02, (y0 + y1) / 2 + 0.01]) {
    for (let z = z0 + 0.07; z < z1 - 0.06; z += 0.085) {
      k += 1;
      if (hash(seed + k) < 0.08) continue;
      const lean = 0.2 + hash(seed + k * 3) * 0.14;
      const c = on(s, d / 2 + 0.01, base + rr, z);
      const axis = [-s * Math.sin(lean), 0, Math.cos(lean)];
      const [fore, aft] = [along(c, axis, 0.016), along(c, axis, -0.016)];
      rod(B.tape, aft, fore, rr * 0.94, 20);
      for (const [end, out] of [[fore, 1], [aft, -1]]) {
        const facing = axis.map((v) => v * out);
        const flange = along(end, facing, 0.001);
        disc(stored, flange, facing, rr, 32, 0.485);
        disc(B.steel, flange, facing.map((v) => -v), rr, 32);
      }
    }
  }
}

// A tape drive (41): a black cabinet, its two reels behind a window (their faces turn, laid in
// `faces`), the strip with its number, switches, lamps and a vented foot.
function drive(B, paper, faces, s, y0, y1, zc, n) {
  const w = 0.74;
  const [za, zb] = [zc - w / 2, zc + w / 2];
  slab(B.cabinet, s, 0, 0.06, y0, y1, za, zb);
  slab(B.steel, s, 0.06, 0.065, y1 - 0.03, y1, za, zb);
  const wy = y1 - 0.26;
  rim(B.dark, s, 0.06, 0.02, wy - 0.17, wy + 0.17, za + 0.05, zb - 0.05, 0.02, 0.024, 0.006);
  patch(B.dark, s, 0.061, wy - 0.17, wy + 0.17, za + 0.05, zb - 0.05);
  for (const dz of [-0.17, 0.17]) {
    const at = on(s, 0.061, wy, zc + dz);
    turned(B.steel, at, [-s, 0, 0], [[0.138, 0, 1, 0], [0.138, 0.004, 1, 0.4], [0.1365, 0.0055, 0, 1], [0.133, 0.0055, 0, 1], [0.132, 0.003, -1, 0.4]], 40);
    disc(faces, on(s, 0.065, wy, zc + dz), [-s, 0, 0], 0.135, 40, 0.482);
    turned(B.chrome, at, [-s, 0, 0], [[0.022, 0, 1, 0], [0.022, 0.0085, 1, 0], [0.0195, 0.011, 0, 1], [0.009, 0.011, 0, 1], [0.008, 0.0145, 0.8, 0.6], [0, 0.0155, 0, 1]], 20);
  }
  patch(B.glass, s, 0.079, wy - 0.17, wy + 0.17, za + 0.05, zb - 0.05);
  onWall(paper, B.paper, print(paper, `drive:${n}`, w - 0.08, 0.1, driveStrip(n), 700), s, 0.062, wy - 0.27, zc, w - 0.08, 0.1);
  for (let k = 0; k < 4; k += 1) {
    const z = zc + s * (-0.3 + k * 0.07);
    turned(B.chrome, on(s, 0.06, wy - 0.3625, z), [-s, 0, 0], [[0.011, 0, 1, 0], [0.011, 0.003, 0.7, 0.7], [0.0055, 0.004, 0.7, 0.7], [0.0065, 0.022, 1, 0], [0.0045, 0.025, 0.5, 0.8], [0, 0.026, 0, 1]], 12);
    pip(B, [B.green, B.amber, B.green, B.blue][k], s, 0.061, wy - 0.4025, z);
  }
  for (let y = y0 + 0.05; y < wy - 0.45; y += 0.035) rod(B.dark, on(s, 0.06, y + 0.006, za + 0.06), on(s, 0.06, y + 0.006, zb - 0.06), 0.0065, 8);
}

// A white rack face (37): two posts with their fastener rows, and panels stacked up between them,
// each with fastener heads along its top and foot, an inset closeout cover if it has one, and what
// is printed on it and fitted to it.
function rack(B, paper, s, z0, z1, panels) {
  const post = 0.045;
  for (const z of [z0 + post / 2, z1 - post / 2]) {
    slab(B.rib, s, 0, 0.04, F, F + HIGH, z - post / 2, z + post / 2);
    studs(B.chrome, s, 0.04, F + 0.05, F + HIGH - 0.05, z);
  }
  patch(B.dark, s, 0.001, F, F + HIGH, z0 + post, z1 - post);
  let y = F + 0.04;
  const [za, zb] = [z0 + post + 0.008, z1 - post - 0.008];
  for (const p of panels) {
    const [ya, yb] = [y, y + p.h - 0.01];
    pad(B.white, s, 0, 0.025, ya, yb, za, zb, { R: 0.01, e: 0.005 });
    const mid = (za + zb) / 2;
    for (const cy of [ya + 0.03, yb - 0.03]) {
      for (let k = 0, n = Math.round((zb - za - 0.06) / 0.16); k <= n; k += 1) {
        const cz = za + 0.03 + (k * (zb - za - 0.06)) / n;
        turned(B.chrome, on(s, 0.025, cy, cz), [-s, 0, 0], [[0.0095, 0, 1, 0.2], [0.0085, 0.0015, 0.3, 1], [0.0068, 0.002, 0.8, 0.4], [0.0055, 0.0055, 0.5, 0.8], [0, 0.0068, 0, 1]], 10);
      }
    }
    const inset = p.inset ? { y0: ya + 0.06, y1: yb - 0.1, z0: mid + 0.02, z1: zb - 0.05 } : null;
    if (inset) {
      pad(B.white, s, 0.025, 0.038, inset.y0, inset.y1, inset.z0, inset.z1, { R: 0.022, e: 0.006 });
      for (const [cy, cz] of [[inset.y0 + 0.025, inset.z0 + 0.025], [inset.y0 + 0.025, inset.z1 - 0.025], [inset.y1 - 0.025, inset.z0 + 0.025], [inset.y1 - 0.025, inset.z1 - 0.025]]) dome(B.chrome, on(s, 0.038, cy, cz), [-s, 0, 0], 0.0085, 0.006, 12);
    }
    p.fit?.(B, paper, { s, ya, yb, za, zb, mid, d: 0.026, inset });
    y += p.h;
  }
}

// How far out of the rack face a sticker centred at y, z on a panel is laid: on its closeout cover
// if it falls on one.
const rise = (p, y, z) => (p.inset && y > p.inset.y0 && y < p.inset.y1 && z > p.inset.z0 && z < p.inset.z1 ? 0.039 : p.d);

// What may be fitted to a rack panel: a label, plates, connectors, foam squares, bolt rings, a
// handle, lamps. u is along the panel from its middle (to the right as seen from
// the aisle), v up it from 0 to 1.
const fits = {
  label: (lines, u = 0, v = 0.75, w = 0.34) => (B, paper, p) => {
    const h = 0.035 + 0.03 * lines.length;
    const [y, z] = [p.ya + (p.yb - p.ya) * v, p.mid + p.s * u];
    onWall(paper, B.paper, print(paper, `sticker:${w}:${lines.join('|')}`, w, h, sticker(lines)), p.s, rise(p, y, z), y, z, w, h);
  },
  danger: (u, v) => (B, paper, p) => {
    const [y, z] = [p.ya + (p.yb - p.ya) * v, p.mid + p.s * u];
    onWall(paper, B.paper, print(paper, 'danger', 0.16, 0.105, dangerPlate(['LASER READ HEAD', 'AVOID EXPOSURE TO BEAM'])), p.s, rise(p, y, z), y, z, 0.16, 0.105);
  },
  warning: (u, v, word = 'WARNING', lines = ['HOT SURFACE INSIDE', 'WAIT 5 MINUTES']) => (B, paper, p) => {
    const [y, z] = [p.ya + (p.yb - p.ya) * v, p.mid + p.s * u];
    onWall(paper, B.paper, print(paper, `caution:${word}|${lines.join('|')}`, 0.11, 0.095, caution(word, lines)), p.s, rise(p, y, z), y, z, 0.11, 0.095);
  },
  connectors: (names) => (B, paper, p) => names.forEach((name, k) => {
    const z = p.mid + p.s * (-0.3 + k * (0.6 / (names.length - 1)));
    const y = (p.ya + p.yb) / 2 - 0.03;
    const at = on(p.s, p.d, y, z);
    turned(B.steel, at, [-p.s, 0, 0], [[0.056, -0.001, 1, 0], [0.056, 0.003, 1, 0.3], [0.053, 0.006, 0, 1], [0.045, 0.006, 0, 1]], 24);
    turned(B.chrome, at, [-p.s, 0, 0], [[0.045, 0.006, 1, 0], [0.045, 0.016, 1, 0], [0.042, 0.019, 0.7, 0.7], [0.042, 0.023, 0.7, -0.7], [0.045, 0.026, 1, 0], [0.045, 0.045, 1, 0], [0.043, 0.049, 0.7, 0.7], [0.039, 0.05, 0, 1], [0.031, 0.05, 0, 1]], 24);
    turned(B.dark, at, [-p.s, 0, 0], [[0.031, 0.05, 1, 0], [0.03, 0.054, 1, 0.3], [0.027, 0.056, 0, 1], [0, 0.056, 0, 1]], 24);
    dome(B.rail, on(p.s, p.d + 0.056, y, z), [-p.s, 0, 0], 0.012, 0.005, 14);
    onWall(paper, B.paper, print(paper, `conn:${name}`, 0.1, 0.024, sticker([name], { code: false })), p.s, p.d, y + 0.08, z, 0.1, 0.024);
  }),
  foam: (n) => (B, paper, p) => {
    for (let k = 0; k < n; k += 1) {
      const z = p.mid + p.s * (-0.28 + (k % 3) * 0.28);
      const y = p.ya + (p.yb - p.ya) * (k < 3 ? 0.62 : 0.28);
      pad(B.felt, p.s, p.d - 0.001, p.d + 0.005, y - 0.06, y + 0.06, z - 0.07, z + 0.07, { R: 0.012, e: 0.004 });
    }
  },
  bolts: (B, paper, p) => {
    for (const z of [p.za + 0.04, p.zb - 0.04]) for (let y = p.ya + 0.06; y < p.yb - 0.03; y += 0.12) turned(B.gold, on(p.s, p.d - 0.001, y, z), [-p.s, 0, 0], [[0.014, 0, 1, 0], [0.014, 0.009, 1, 0], [0.011, 0.012, 0, 1], [0, 0.012, 0, 1]], 14);
  },
  handle: (B, paper, p) => {
    const y = p.yb - 0.06;
    pull(B.steel, p.s, 0.025, y, p.mid, 0.18, 0.032, 0.009);
    for (const k of [-0.18, 0.18]) dome(B.steel, on(p.s, 0.025, y, p.mid + k), [-p.s, 0, 0], 0.018, 0.006, 14);
  },
  leds: (k = 3) => (B, paper, p) => {
    for (let i = 0; i < k; i += 1) pip(B, [B.green, B.blue, B.amber][i % 3], p.s, p.d, p.yb - 0.043, p.zb - 0.06 - i * 0.03, 0.007);
  },
};
const all = (...list) => (B, paper, p) => list.forEach((fit) => fit(B, paper, p));

// Shelving floor to ceiling (39): grey steel shelves 0.25 deep at 0.30 m pitch, bound volumes and
// archive boxes stood on them, a bookend here and there.
function shelving(B, paper, s, z0, z1, seed) {
  const pitch = 0.3;
  const deep = 0.25;
  for (const z of [z0 + 0.012, z1 - 0.012]) slab(B.panel, s, -0.02, deep - 0.02, F, F + HIGH, z - 0.012, z + 0.012);
  patch(B.surround, s, -0.02, F, F + HIGH, z0, z1);
  let n = seed * 1000;
  for (let k = 0; k < 7; k += 1) {
    const y = F + 0.05 + k * pitch;
    slab(B.panel, s, -0.02, deep - 0.02, y - 0.018, y, z0 + 0.024, z1 - 0.024);
    slab(B.steel, s, deep - 0.02, deep, y - 0.03, y + 0.02, z0 + 0.024, z1 - 0.024);
    if (k === 6) break;
    let z = z0 + 0.03;
    while (z < z1 - 0.06) {
      n += 1;
      const roll = hash(n);
      if (roll < 0.05) {
        z += 0.04 + hash(n + 0.5) * 0.06;
        continue;
      }
      if (roll > 0.91) {
        // An archive box, its label on its end.
        const bw = 0.12 + hash(n + 0.3) * 0.1;
        if (z + bw > z1 - 0.03) break;
        const box = Math.floor(hash(n + 0.7) * 12);
        slab(B.box, s, 0.0, 0.22, y, y + 0.24, z, z + bw);
        onWall(paper, B.paper, print(paper, `boxlabel:${box}`, 0.08, 0.06, sticker([`B5-${String(box * 7 + 90).padStart(3, '0')}`, 'PAPERS'], { code: false })), s, 0.221, y + 0.15, z + bw / 2, 0.08, 0.06);
        z += bw + 0.004;
        continue;
      }
      const t = 0.022 + hash(n + 0.1) * 0.04;
      const bh = 0.17 + hash(n + 0.2) * 0.1;
      const bd = 0.15 + hash(n + 0.4) * 0.07;
      if (z + t > z1 - 0.03) break;
      volume(B[`book${Math.floor(hash(n + 0.6) * 8)}`], B, s, y, bh, 0.22, bd, z, t, hash(n + 0.8) > 0.55);
      z += t + 0.002;
    }
    if (hash(seed + k) > 0.5) slab(B.steel, s, 0.02, 0.2, y, y + 0.16, z1 - 0.05, z1 - 0.044);
  }
}

// Record sleeves on edge on two shelves, the gold master's bay continued (40): square sleeves,
// cream, white and gold.
function sleeves(B, s, z0, z1, seed) {
  patch(B.panel, s, 0, F + 0.9, F + 1.78, z0, z1);
  for (const [k, y] of [[0, F + 0.95], [1, F + 1.42]]) {
    slab(B.panel, s, -0.02, 0.3, y - 0.02, y, z0, z1);
    let z = z0 + 0.03;
    let n = seed * 100 + k * 50;
    while (z < z1 - 0.04) {
      n += 1;
      const t = 0.008 + hash(n) * 0.008;
      const into = hash(n + 0.5) > 0.7 ? B.gold : hash(n + 0.6) > 0.5 ? B.white : B.surround;
      slab(into, s, 0.0, 0.32, y, y + (hash(n + 0.3) > 0.85 ? 0.3 : 0.32), z, z + t);
      z += t + 0.006;
    }
  }
}

// A plain white panel stretch with fastener rows at its edges, round what a wall holds.
function plain(B, s, y0, y1, z0, z1) {
  pad(B.white, s, 0, 0.02, y0, y1, z0, z1, { R: 0.006, e: 0.004 });
  studs(B.chrome, s, 0.02, y0 + 0.04, y1 - 0.04, z0 + 0.02, 0.09);
  studs(B.chrome, s, 0.02, y0 + 0.04, y1 - 0.04, z1 - 0.02, 0.09);
}

// The gold master disc (40): its niche in the port wall, lit along its head and round its stand,
// the glass across it, the disc upright in its cradle, the key to its etchings beside it, white
// rack panels round it, its drawers below and a label band above. Returns the disc's face.
function masterDisc(zone, B, paper, bay) {
  const s = 1;
  const [za, zb] = [bay.c - 0.5, bay.c + 0.5];
  const [ya, yb] = [F + 0.7, F + 1.68];
  const deep = 0.3;
  const x = (d) => s * (X - d);
  plain(B, s, F, ya - 0.03, bay.z0, bay.z1);
  plain(B, s, yb + 0.03, F + HIGH, bay.z0, bay.z1);
  plain(B, s, ya - 0.03, yb + 0.03, bay.z0, za - 0.03);
  plain(B, s, ya - 0.03, yb + 0.03, zb + 0.03, bay.z1);
  quad(B.harness, [[x(0), ya, za], [x(-deep), ya, za], [x(-deep), ya, zb], [x(0), ya, zb]], [0, 1, 0]);
  quad(B.harness, [[x(0), yb, za], [x(-deep), yb, za], [x(-deep), yb, zb], [x(0), yb, zb]], [0, -1, 0]);
  for (const [z, n] of [[za, 1], [zb, -1]]) quad(B.dark, [[x(0), ya, z], [x(-deep), ya, z], [x(-deep), yb, z], [x(0), yb, z]], [0, 0, n]);
  patch(B.harness, s, -deep, ya, yb, za, zb);
  quad(B.lamp, [[x(-0.04), yb - 0.002, za + 0.04], [x(-0.12), yb - 0.002, za + 0.04], [x(-0.12), yb - 0.002, zb - 0.04], [x(-0.04), yb - 0.002, zb - 0.04]], [0, -1, 0]);
  // The stand: a dark plinth with a lit line along its front, a gold step, the cradle's two arms.
  slab(B.dark, s, -0.24, 0.0, ya, ya + 0.06, bay.c - 0.3, bay.c + 0.3);
  slab(B.gold, s, -0.2, -0.04, ya + 0.06, ya + 0.1, bay.c - 0.22, bay.c + 0.22);
  quad(B.lamp, [[x(-0.03), ya + 0.061, bay.c - 0.29], [x(-0.03), ya + 0.061, bay.c + 0.29], [x(-0.005), ya + 0.061, bay.c + 0.29], [x(-0.005), ya + 0.061, bay.c - 0.29]], [0, 1, 0]);
  const centre = [x(-0.12), F + 1.23, bay.c];
  for (const k of [-1, 1]) {
    const [low, high] = [[x(-0.12), ya + 0.09, bay.c + k * 0.12], [x(-0.12), centre[1] - 0.235, bay.c + k * 0.2]];
    rod(B.gold, low, high, 0.012, 14);
    dome(B.gold, high, [0, high[1] - low[1], high[2] - low[2]], 0.012, 0.01, 14);
    turned(B.gold, [low[0], ya + 0.1, low[2]], [0, 1, 0], [[0.024, 0, 1, 0], [0.024, 0.004, 1, 0.4], [0.02, 0.008, 0.3, 1], [0.01, 0.01, 0, 1]], 16);
  }
  turned(B.gold, along(centre, [s, 0, 0], 0.035), [-s, 0, 0], [[0.302, 0, 0, -1], [0.307, 0.002, 0.7, -0.7], [0.31, 0.007, 1, 0], [0.31, 0.03, 1, 0], [0.3085, 0.034, 0.7, 0.7], [0.305, 0.0365, 0, 1], [0.3, 0.0365, 0, 1], [0.298, 0.034, -1, 0.3]], 72);
  patch(B.glass, s, 0.01, ya, yb, za, zb);
  rim(B.steel, s, 0, 0.04, ya, yb, za, zb, 0.03, 0.03, 0.009);
  for (const [y0, y1, a, b] of [[ya - 0.03, ya, za - 0.03, zb + 0.03], [yb, yb + 0.03, za - 0.03, zb + 0.03], [ya, yb, za - 0.03, za], [ya, yb, zb, zb + 0.03]]) patch(B.white, s, 0.018, y0, y1, a, b);
  onWall(paper, B.paper, print(paper, 'etchingkey', 0.42, 0.6, etchingKey, 900), s, 0.021, (ya + yb) / 2, bay.c - 0.82, 0.42, 0.6);
  onWall(paper, B.paper, print(paper, 'master', 0.62, 0.1, sticker(['MASTER RECORD  ·  VOL III  ·  M3-000'])), s, 0.021, F + 1.86, bay.c, 0.62, 0.1);
  onWall(paper, B.paper, print(paper, 'gloves', 0.12, 0.085, caution('CAUTION', ['HANDLE WITH GLOVES', 'BY THE RIM ONLY'])), s, 0.021, (ya + yb) / 2 + 0.2, bay.c + 0.8, 0.12, 0.085);
  onWall(paper, B.paper, print(paper, 'danger', 0.13, 0.085, dangerPlate(['LASER READ HEAD', 'AVOID EXPOSURE TO BEAM'])), s, 0.021, (ya + yb) / 2 - 0.05, bay.c + 0.8, 0.13, 0.085);
  for (let k = 0; k < 3; k += 1) pip(B, [B.green, B.amber, B.blue][k], s, 0.021, (ya + yb) / 2 - 0.2425, bay.c + 0.7375 + k * 0.05);
  ['SLEEVES', 'STYLUS KIT', 'CLEANING'].forEach((word, k) => {
    const y = F + 0.08 + k * 0.18;
    pad(B.white, s, 0.02, 0.045, y, y + 0.15, bay.c - 0.5, bay.c + 0.5, { R: 0.014, e: 0.007 });
    pull(B.steel, s, 0.045, y + 0.109, bay.c, 0.1, 0.025);
    onWall(paper, B.paper, print(paper, `drawer:${word}`, 0.18, 0.04, sticker([word], { code: false })), s, 0.046, y + 0.05, bay.c, 0.18, 0.04);
  });
  const etched = canvasTex(1024, 1024, etching);
  const material = std('#FFFFFF', { rough: 0.34, metal: 0.55, flat: false });
  material.map = etched;
  wear(material, { ship: 'spindle', room: 'room', ahead: 0, grime: 0.05, chips: 0, relief: 0.05, spread: 0.08, dirt: '#5A3F10', mirror: 0.9, fill: 2, set: 'metal', setScale: 0.3, setStrength: [0.6, 0.8, 1.2] });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.3, 72), material);
  face.position.set(centre[0] - s * 0.0055, centre[1], centre[2]);
  face.rotation.y = -s * Math.PI / 2;
  face.name = 'sp-archive-disc';
  zone.add(face);
  return face;
}

// The record screens' column on the starboard wall (34): the bezel, three screens (laid in
// `panes`, mapped onto thirds of the bay's picture), the keyboard on its shelf, the reader under it
// with its card slot and READ key, and status lamps.
function column(B, paper, panes, bay) {
  const s = -1;
  const [za, zb] = [bay.c - COLUMN, bay.c + COLUMN];
  slab(B.dark, s, 0, 0.04, F + 0.86, F + 1.94, za, zb);
  slab(B.panel, s, 0, 0.03, F + 0.04, F + 0.72, za, zb);
  slab(B.panel, s, 0, 0.2, F + SHELF - 0.03, F + SHELF, za + 0.01, zb - 0.01);
  slab(B.dark, s, 0.03, 0.17, F + SHELF, F + SHELF + 0.022, bay.c - 0.21, bay.c + 0.21);
  stick(paper, B.paper, print(paper, 'keyboard', 0.42, 0.14, keyboard, 900), [s * (X - 0.1), F + SHELF + 0.0225, bay.c], [0, 1, 0], [s, 0, 0], 0.42, 0.14);
  SCREEN.ys.forEach((y, k) => {
    const [y0, y1] = [F + y - SCREEN.h / 2, F + y + SCREEN.h / 2];
    const x = s * (X - 0.041);
    const [v0, v1] = [(2 - k) / 3, (3 - k) / 3];
    rim(B.dark, s, 0.038, 0.013, y0 + 0.004, y1 - 0.004, bay.c - SCREEN.w / 2 + 0.004, bay.c + SCREEN.w / 2 - 0.004, 0.016);
    quad(panes, [[x, y0, bay.c + SCREEN.w / 2], [x, y0, bay.c - SCREEN.w / 2], [x, y1, bay.c - SCREEN.w / 2], [x, y1, bay.c + SCREEN.w / 2]], [1, 0, 0], [[0, v0], [1, v0], [1, v1], [0, v1]]);
  });
  onWall(paper, B.paper, print(paper, `reader:${bay.n}`, 0.3, 0.06, sticker([`READER  ·  VOL ${bay.n}`], { code: false })), s, 0.031, F + 0.62, bay.c, 0.3, 0.06);
  for (let r = 0; r < 5; r += 1) for (let k = 0; k < (r === 4 ? 1 : 14 - (r % 2)); k += 1) keycap(B.seat, s, bay.c, r, k);
  patch(B.harness, s, 0.031, F + 0.472, F + 0.488, bay.c - 0.128, bay.c + 0.048);
  rim(B.steel, s, 0.03, 0.006, F + 0.472, F + 0.488, bay.c - 0.128, bay.c + 0.048, 0.008, 0.006, 0.003);
  pad(B.rail, s, 0.03, 0.05, F + 0.42, F + 0.46, bay.c - 0.16, bay.c - 0.08, { R: 0.009, e: 0.005 });
  pad(B.green, s, 0.05, 0.053, F + 0.426, F + 0.454, bay.c - 0.154, bay.c - 0.086, { R: 0.006, e: 0.002, steps: 1 });
  for (let k = 0; k < 6; k += 1) rod(B.dark, on(s, 0.03, F + 0.106 + k * 0.04, za + 0.04), on(s, 0.03, F + 0.106 + k * 0.04, zb - 0.04), 0.0065, 8);
  for (let k = 0; k < 3; k += 1) pip(B, [B.green, B.blue, B.green][k], s, 0.041, F + 1.9125, zb - 0.0475 - k * 0.03);
  // The seams between the column and the kind either side of it.
  patch(B.dark, s, 0, F, F + HIGH, za - 0.015, za);
  patch(B.dark, s, 0, F, F + HIGH, zb, zb + 0.015);
}

// One key of a bay's keyboard over the place it is printed: row r, key k in it, the last row the
// space bar; its sides sloped in to its top.
function keycap(into, s, c, r, k) {
  const kw = 0.92 / 14;
  const [u0, u1, v0, v1] = r === 4 ? [0.04 + kw * 3, 0.04 + kw * 11, 0.8, 0.93] : [0.04 + (k + (r % 2) * 0.5 + 0.08) * kw, 0.04 + (k + (r % 2) * 0.5 + 0.92) * kw, 0.08 + r * 0.18, 0.22 + r * 0.18];
  const at = (u, v, y) => [s * (X - 0.1) + s * (0.5 - v) * 0.14, F + SHELF + y, c + s * (u - 0.5) * 0.42];
  const [du, dv] = [0.0025 / 0.42, 0.0025 / 0.14];
  const foot = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => at(u, v, 0.0225));
  const top = [[u0 + du, v0 + dv], [u1 - du, v0 + dv], [u1 - du, v1 - dv], [u0 + du, v1 - dv]].map(([u, v]) => at(u, v, 0.0285));
  quad(into, top, [0, 1, 0]);
  const mid = [0, 1, 2].map((d) => (foot[0][d] + foot[2][d]) / 2);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    quad(into, [foot[i], foot[j], top[j], top[i]], [0, 1, 2].map((d) => (foot[i][d] + foot[j][d]) / 2 - mid[d]));
  }
}

// The core's conduit along the crown (13): a trough whose glowing face is white at its middle and
// blue-violet to deep blue at its edges. Returns its glowing mesh.
function conduit(zone, B, z0, z1) {
  const { y, half } = LAYOUT.conduit;
  cube(B.rib, half * 2 + 0.16, 0.05, z1 - z0, 0, y + 0.04, (z0 + z1) / 2, ['-v']);
  for (const s of [-1, 1]) cube(B.rib, 0.035, 0.12, z1 - z0, s * (half + 0.06), y - 0.03, (z0 + z1) / 2);
  const glow = canvasTex(256, 4, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, colour] of [[0, LAMPS.deep], [0.18, LAMPS.violet], [0.38, '#CFE9FF'], [0.5, '#FFFFFF'], [0.62, '#CFE9FF'], [0.82, LAMPS.violet], [1, LAMPS.deep]]) g.addColorStop(at, colour);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const material = basic('#FFFFFF', { fog: false });
  material.map = glow;
  const face = bin();
  const [low, hw] = [y - 0.05, half + 0.04];
  const strip = Array.from({ length: 17 }, (_, k) => -1 + k / 8).map((u) => [hw * u, low + 0.04 * u * u]);
  for (let k = 0; k < strip.length - 1; k += 1) {
    const [[xa, ya], [xb, yb]] = [strip[k], strip[k + 1]];
    const [ua, ub] = [(xa + hw) / (2 * hw), (xb + hw) / (2 * hw)];
    quad(face, [[xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1]], [0, -1, 0], [[ua, 0.5], [ub, 0.5], [ub, 0.5], [ua, 0.5]]);
  }
  return mesh(zone, face, material, 'sp-archive-conduit');
}

///////////////
// Build
///////////////

// The aisle's own materials beside the kit's: the bound volumes' cloths, the archive boxes, the
// felt patches, a locker's inside, bright fittings, and the lamps of the racks. Joined with the
// kit's by kind.
let OWN = null;
// A locker's front, a shade under the kit's white: it faces its bay's lamp from half a metre.
const LOCKER_WHITE = '#E3E1DA';
// A finish of the kit's by name, for what is neither paint nor metal.
const bound = (material, finish) => {
  material.userData.finish = finish;
  return material;
};
function own() {
  if (OWN) return OWN;
  const cloths = ['#7A3B2E', '#24364F', '#2F4A3A', '#1E1F22', '#8C6A3A', '#5A2A3E', '#B9B2A0', '#3F5E7A'];
  OWN = {
    ...Object.fromEntries(cloths.map((colour, k) => [`book${k}`, bound(std(colour, { rough: 0.9 }), [0, 3, 5].includes(k) ? 'leather' : 'cloth')])),
    pages: bound(std('#D8CFB8', { rough: 0.95 }), 'cloth'),
    box: bound(std('#B8AE97', { rough: 0.85 }), 'cloth'),
    felt: bound(std('#B9B6A8', { rough: 0.95 }), 'cloth'),
    cabinet: std(COLOURS.harness, { rough: 0.6, metal: 0.2 }),
    cavity: std('#D9D6CC', { rough: 0.7 }),
    locker: std(LOCKER_WHITE, { rough: 0.7 }),
    chrome: std('#C9CED3', { rough: 0.35, metal: 0.7 }),
    green: basic(LAMPS.green, { fog: false }),
    blue: basic(LAMPS.blue, { fog: false }),
    amber: basic(LAMPS.amber, { fog: false }),
  };
  return OWN;
}

export function build({ zones }) {
  const zone = zones.archive;
  const frames = LAYOUT.frames;
  const [z0, z1] = [frames[frames.length - 1], frames[0]];
  section(zone, z0, z1, { crown: false, runner: 1.1 });
  const S = surfaces();
  const mats = { ...S, ...own() };
  const B = Object.fromEntries(Object.keys(mats).map((name) => [name, bin()]));
  B.paper = bin();
  const paper = sheet();
  const faces = bin();
  const stored = bin();
  const panes = BAYS.map(() => bin());

  // The ring frames between the bays; the yellow plates at every frame; each
  // bay's numeral on both jambs of the frames round it, facing into it.
  for (const z of frames.slice(1, -1)) frameAt(B.rib, z);
  frames.forEach((z, k) => {
    const fore = VOLUMES[k - 1]?.n ?? '';
    const aft = VOLUMES[k]?.n ?? '';
    const [za, zb] = k === 0 ? [z - 0.32, z - 0.02] : k === frames.length - 1 ? [z + 0.17, z + 0.47] : [z - 0.18, z + 0.18];
    stick(paper, B.paper, print(paper, `plate:${fore}|${aft}`, 1.62, zb - za, floorPlate(fore, aft), 260), [0, F + 0.009, (za + zb) / 2], [0, 1, 0], [0, 0, -1], 1.62, zb - za);
    for (const x of [-0.82, 0.82]) cube(B.steel, 0.02, 0.006, zb - za, x, F + 0.007, (za + zb) / 2);
  });
  frames.slice(1, -1).forEach((z, k) => {
    for (const [n, dz] of [[VOLUMES[k].n, 1], [VOLUMES[k + 1].n, -1]]) {
      for (const x of [-1.07, 1.07]) stick(paper, B.paper, print(paper, `numeral:${n}`, 0.24, 0.2, numeral(n), 900), [x, F + 1.62, z + dz * (FRAME.deep / 2 + 0.003)], [0, 0, dz], [0, 1, 0], 0.24, 0.2);
    }
  });

  // A yellow handrail along each wall of each bay at the racks' heads (25).
  for (const bay of BAYS) {
    for (const s of [-1, 1]) {
      const y = F + HIGH - 0.06;
      const [a, b] = [on(s, 0.07, y, bay.z0 + 0.12), on(s, 0.07, y, bay.z1 - 0.12)];
      rod(B.rail, a, b, 0.0125, 16);
      dome(B.rail, a, [0, 0, -1], 0.0125, 0.011, 16);
      dome(B.rail, b, [0, 0, 1], 0.0125, 0.011, 16);
      for (const z of [bay.z0 + 0.2, bay.z1 - 0.2]) {
        rod(B.steel, on(s, 0, y, z), on(s, 0.07, y, z), 0.008, 12);
        dome(B.steel, on(s, 0.018, y, z), [-s, 0, 0], 0.022, 0.012, 16);
      }
    }
  }

  // Bay I: lockers, port and either side of the screens; one opens.
  const [I, II, III, IV, V] = BAYS;
  const opens = (() => {
    const grid = lockerGrid(1, ...port(I));
    const { zc, yc } = grid.at(OPENS.col, OPENS.row);
    const { w, h } = LOCKER;
    return { tag: OPENS.tag, zc, yc, z0: zc - w / 2, z1: zc + w / 2, y0: yc - h / 2, y1: yc + h / 2 };
  })();
  lockers(B, paper, 1, ...port(I), 65, opens);
  lockers(B, paper, -1, ...starboard(I)[1], 70);
  lockers(B, paper, -1, ...starboard(I)[0], 72);
  const locker = openLocker(zone, B, paper, 1, opens, ['CREW MANIFESTS', 'VOL I, 01-04']);

  // Bay II: reels racked above, drives below.
  {
    const [a, b] = port(II);
    const mid = (a + b) / 2;
    reelRack(B, stored, 1, F + 1.32, F + 1.96, a + 0.02, mid - 0.01, 11);
    reelRack(B, stored, 1, F + 1.32, F + 1.96, mid + 0.01, b - 0.02, 23);
    const pitch = (b - a) / 3;
    for (let k = 0; k < 3; k += 1) drive(B, paper, faces, 1, F + 0.04, F + 1.28, a + pitch * (k + 0.5), k + 1);
    starboard(II).forEach(([za, zb], k) => {
      reelRack(B, stored, -1, F + 1.32, F + 1.96, za + 0.01, zb - 0.01, 37 + k * 4);
      drive(B, paper, faces, -1, F + 0.04, F + 1.28, (za + zb) / 2, 5 - k);
    });
  }

  // Bay III: the gold master disc in its niche; sleeves to starboard.
  const disc3 = masterDisc(zone, B, paper, III);
  starboard(III).forEach(([za, zb], k) => {
    plain(B, -1, F, F + 0.9, za, zb);
    sleeves(B, -1, za + 0.02, zb - 0.02, 3 + k * 4);
    plain(B, -1, F + 1.78, F + HIGH, za, zb);
    onWall(paper, B.paper, print(paper, `sleeves:${k}`, 0.36, 0.08, sticker(['MASTER SLEEVES', k ? 'SIDE B' : 'SIDE A'])), -1, 0.021, F + 1.89, (za + zb) / 2, 0.36, 0.08);
  });

  // Bay IV: the rack faces.
  {
    const [a, b] = port(IV);
    const mid = (a + b) / 2;
    rack(B, paper, 1, a, mid - 0.005, [
      { h: 0.3, fit: all(fits.label(['STOWAGE CONTAINER'], 0, 0.38), fits.handle) },
      { h: 0.34, fit: all(fits.connectors(['POWER J1', 'DATA J2', 'CORE J3', 'SYNC J4']), fits.label(['EC PANEL'], 0, 0.88, 0.16)) },
      { h: 0.88, inset: true, fit: all(fits.label(['CORE DATA MODULE', 'LOWER (R4-A01)'], -0.22, 0.84), fits.danger(0.2, 0.62), fits.danger(-0.1, 0.2), fits.warning(-0.3, 0.55), fits.warning(-0.3, 0.3, 'WARNING', ['READ HEAD INSIDE', 'KEEP PANEL SHUT']), fits.label(['CEM CLOSEOUT PANEL'], 0.28, 0.9, 0.2), fits.leds(3)) },
      { h: 0.44, fit: all(fits.label(['CORE DATA MODULE', 'UPPER (R4-A02)'], 0, 0.72), fits.danger(0.25, 0.3), fits.leds(2)) },
    ]);
    rack(B, paper, 1, mid + 0.005, b, [
      { h: 0.9, inset: true, fit: all(fits.label(['THERMAL LOOP (R4-B03)'], -0.27, 0.86), fits.bolts, fits.warning(-0.25, 0.35, 'CAUTION', ['DO NOT DISCONNECT', 'LOOP UNDER PRESSURE'])) },
      { h: 0.6, fit: all(fits.label(['RACK POWER', 'DISTRIBUTION (R4-B01)'], 0, 0.82), fits.foam(6), fits.leds(3)) },
      { h: 0.46, fit: all(fits.label(['WORK BENCH (R4-A05)'], 0, 0.3), fits.handle, fits.label(['NOTE: OPERATE LOCK', 'TO REACH THE BENCH'], 0.22, 0.62, 0.18)) },
    ]);
    const [c, d] = starboard(IV);
    rack(B, paper, -1, ...c, [
      { h: 0.5, fit: all(fits.label(['LIFT THREAD', 'TENSION (R4-C01)'], 0, 0.7, 0.3), fits.leds(3)) },
      { h: 0.5, fit: all(fits.label(['PLATTER BEARINGS (R4-C02)'], 0, 0.8, 0.34), fits.danger(-0.05, 0.36)) },
      { h: 0.96, fit: all(fits.label(['ENGINE BREECH LOGS (R4-C04)'], 0, 0.9, 0.34), fits.foam(3), fits.warning(0.2, 0.3)) },
    ]);
    rack(B, paper, -1, ...d, [
      { h: 0.4, fit: all(fits.connectors(['BUS A', 'BUS B', 'SPARE']), fits.label(['BUS A, BUS B (R4-D03)'], 0, 0.9, 0.3)) },
      { h: 0.6, fit: all(fits.label(['READ HEAD LASERS (R4-D01)'], 0, 0.85, 0.34), fits.danger(0, 0.42)) },
      { h: 0.96, inset: true, fit: all(fits.label(['STOWAGE (R4-D07)'], 0.27, 0.6, 0.26), fits.handle, fits.warning(-0.24, 0.45, 'NOTE', ['OPERATE LOCK', 'TO EXTRACT']), fits.leds(2)) },
    ]);
  }

  // Bay V: shelving both sides.
  shelving(B, paper, 1, ...port(V), 5);
  starboard(V).forEach(([za, zb], k) => shelving(B, paper, -1, za, zb, 6 + k));

  // Every bay's record screens and reader.
  for (const bay of BAYS) column(B, paper, panes[bay.i], bay);

  // The conduit, and a lamp to each bay; the conduit's glow is the lamps' lens.
  const glow = conduit(zone, B, z0, z1);
  for (const at of LAYOUT.lamps.archive) lamp(zone, at, LAMPS.white, { power: 3.5, distance: 6, lens: false });

  // The sheet packed; the heaps made into meshes; the zone's statics joined by kind.
  const printed = std('#FFFFFF', { rough: 0.75 });
  printed.map = pack(paper);
  const reels = std('#FFFFFF', { rough: 0.4, metal: 0.15 });
  reels.map = canvasTex(512, 512, reelFace);
  reels.map.center.set(0.5, 0.5);
  reels.alphaTest = 0.5;
  const racked = std('#FFFFFF', { rough: 0.45, metal: 0.2 });
  racked.map = reels.map.clone();
  racked.alphaTest = 0.5;
  for (const flange of [reels, racked]) wear(flange, { ship: 'spindle', room: 'room', ahead: 0, grime: 0.12, chips: 0, relief: 0.05, spread: 0.1, dirt: '#2E2A26', mirror: 0.35, set: 'metal', setScale: 0.3, setStrength: [0.8, 1.2, 1.2] });
  mesh(zone, B.paper, printed, 'sp-archive-printed');
  mesh(zone, B.glass, S.glass, 'sp-archive-glass');
  mesh(zone, faces, reels, 'sp-archive-reels');
  mesh(zone, stored, racked, 'sp-archive-racked-reels');
  delete B.paper;
  delete B.glass;
  meshes(zone, B, mats, 'archive');
  mesh(locker.hinge, locker.leaf.white, mats.locker, 'sp-archive-locker-leaf');
  const front = std('#E3E2E0', { rough: 0.75 });
  front.map = printed.map;
  mesh(locker.hinge, locker.leaf.paper, front, 'sp-archive-locker-face');
  merge(zone, new Set(Object.values(mats)));

  // The screens: a picture to each bay, painted with its first page; the readers and the locker
  // to point at.
  const pages = BAYS.map((bay) => {
    const W = Math.round(SCREEN.w * SCREEN.ppm);
    const H = Math.round(SCREEN.h * SCREEN.ppm) * 3;
    const texture = canvasTex(W, H, (pen, w, h) => screens(pen, w, h, bay.i, 0, 0));
    const material = basic('#FFFFFF', { fog: false });
    material.map = texture;
    mesh(zone, panes[bay.i], material, `sp-archive-screens-${bay.i + 1}`);
    // Bay V's reader gives up its aft third to the aft hatch's lever, which rides the open leaf over that stretch of the wall
    const cut = bay.i === 4 ? 0.22 : 0;
    hitBox(zone, `sp-archive-reader-${bay.i + 1}`, 0.3, 1.9, 2 * COLUMN - cut, -(X - 0.12), F + 1.0, bay.c + cut / 2);
    return { texture, page: 0, want: 0, drawn: 0, read: -1e9, painted: -1e9 };
  });
  hitBox(zone, 'sp-archive-locker', 0.2, LOCKER.h + 0.06, LOCKER.w + 0.06, X - 0.06, opens.yc, opens.zc);

  return { pages, reels: reels.map, disc: disc3, locker: { hinge: locker.hinge, open: false, angle: 0 }, glow: glow.material, last: null };
}

///////////////
// Controls
///////////////

const tipFor = (i, own) => {
  const vol = VOLUMES[i];
  const page = own?.pages?.[i]?.page ?? 0;
  return `Volume ${vol.n}: ${vol.holds} (page ${page + 1} of ${PAGES}). Index platter ${vol.n}`;
};

export const controls = [
  ...LAYOUT.bays.map((bay, i) => ({
    id: `bay-${i + 1}`, part: `sp-archive-reader-${i + 1}`, kind: 'reader', label: `Volume ${bay.n}: index platter ${bay.n}`, seconds: 0.4,
    tip: (own) => tipFor(i, own),
    move: (p, own, state) => {
      if (own?.pages?.[i]) own.pages[i].want = state.count;
    },
  })),
  {
    id: 'locker', part: 'sp-archive-locker', kind: 'locker', label: `Locker ${OPENS.tag}: open`, seconds: 0.3,
    tip: (own) => `Locker ${OPENS.tag}, crew manifests: ${own?.locker?.open ? 'shut' : 'open'}`,
    move: (p, own, state) => {
      if (own?.locker) own.locker.open = !!state.on;
    },
  },
];

///////////////
// Every frame
///////////////

// A worked reader indexes its platter (the hull's turns, flight.js nudge), pages its screens and
// reads for READ seconds; the drives' reels turn while platter II reads and the master disc while
// III does, whoever asked; the locker folds open or shut; the conduit breathes with the core.
export function idle(t, own, drive = {}) {
  if (!own?.pages) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.pages.forEach((bay, i) => {
    if (bay.want !== bay.drawn) {
      bay.drawn = bay.want;
      bay.page = bay.want % PAGES;
      bay.read = t;
      nudge(i, t);
    }
    const left = t - bay.read < READ ? 1 - (t - bay.read) / READ : 0;
    // Painted about eight times a second while it reads, and once more as it settles.
    const due = left > 0 ? t - bay.painted > 0.12 : bay.painted < bay.read + READ;
    if (!due) return;
    bay.painted = left > 0 ? t : bay.read + READ;
    const canvas = bay.texture.image;
    if (!canvas?.getContext) return;
    screens(canvas.getContext('2d'), canvas.width, canvas.height, i, bay.page, left);
    bay.texture.needsUpdate = true;
  });
  const reading = (i) => t - ASKED.nudged[i] < READ;
  if (reading(1)) own.reels.rotation -= dt * 5.5;
  if (reading(2)) own.disc.rotation.z += dt * 0.6;
  const L = own.locker;
  L.angle += Math.max(-dt * 3, Math.min(dt * 3, (L.open ? 1.62 : 0) - L.angle));
  L.hinge.rotation.z = L.angle;
  const core = drive.phase === 'jump' ? 1.25 : drive.phase && drive.phase !== 'docked' ? 1.05 : 0.92 + 0.06 * Math.sin(t * 1.3);
  own.glow.color.setScalar(Math.min(1.3, core + (t - ASKED.pulsed < 1.6 ? 0.3 : 0)));
}

export function cockpit() {
  return {};
}
