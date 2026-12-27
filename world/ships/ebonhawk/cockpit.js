// The forward dogleg, communications room, and flight deck. The port navigation
// bank previews destinations and plots the course home. The pilot's levers take
// off and jump, and the inboard display shows sessions.
// Coordinates and walkable limits come from plan.js. Meshes share the ship's
// materials and the static instruments use two texture atlases.
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { reading, readout } from '../../hyperdrive.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, LAYOUT } from './plan.js';
import {
  INSIDE, LAMPS, DISPLAY, FACE, STATE, WORD, EMPTY, ranked, sessionKey, blink, hash, unit,
  bin, quad, block, cube, rod, mesh, meshes, hitBox, surfaces, ringDoor, ringShape, ringCut, circlePanel, barLamp, painted,
} from './kit.js';

const P = Math.PI;
const TAU = P * 2;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

///////////////
// Measures
///////////////

const { corridor: HALL, comms: COMMS, cockpit: COCK, pedestal: PED, consoles: CON, navmap: MAP, afterConsole: AFTER, lamps: LAMP_AT } = LAYOUT;
const DOOR = Object.fromEntries(PLAN_DOORWAYS.cockpit.map((doorway) => [doorway.id, doorway]));
const RING = DOOR['d-corridor'].span;
const { c: RING_C, r: RING_R } = ringShape(RING);
const CUT = ringCut(RING);
const DEEP = 0.22;                                  // half a round doorway's depth through its wall (kit.js)
const PPM = 600;                                    // pixels a metre on the screens that change

// The forward corridor: its path from the hold's round doorway to the cockpit's, each end at the
// face of its ring; its section, the walls leaning in above the knee to a narrow roof.
const HALL_FROM = DOOR['d-corridor'].at[2] + DEEP;
const HALL_TO = DOOR['d-cockpit'].at[2] - DEEP;
const HALL_PATH = [[HALL.points[0][0], HALL_FROM], HALL.points[1], HALL.points[2], [HALL.points[3][0], HALL_TO]];
const KNEE = 2.25;                                  // where the walls start to lean in
const LEAN = 0.2;                                   // how far they lean in to the roof
const HALL_PROFILE = [[-HALL.half, 0], [-HALL.half, KNEE], [-HALL.half + LEAN, HALL.roof], [HALL.half - LEAN, HALL.roof], [HALL.half, KNEE], [HALL.half, 0]];

// The communications room's doorway: a short passage from the corridor's starboard wall to the
// room's, its opening and height.
const PASS = { x: [COMMS.x[1], HALL.points[0][0] - HALL.half], z: [DOOR['d-comms'].at[2] - DOOR['d-comms'].span[0] / 2, DOOR['d-comms'].at[2] + DOOR['d-comms'].span[0] / 2], high: DOOR['d-comms'].span[1] };

// The cockpit: its side walls, the front, the rear wall at the face of the doorway's collar; the
// bow's two corners cut back at 45 degrees; the roof flat in the middle and falling in a cove to
// each side wall over the side windows.
const HALF = COCK.x[1];
const FRONT = COCK.z[1];
const REAR = DOOR['d-cockpit'].at[2] + DEEP - 0.06;
const ROOF = COCK.roof;
const { sill: SILL, header: HEAD } = COCK.glass;
const BOW = { x: 1.6, z: FRONT - (HALF - 1.6) };    // the front wall's half width, and where the side walls end
const COVE = { x: 1.3, y: 2.0 };                    // the flat roof's half width, and the cove's foot on the side walls
const roofAt = (x) => (Math.abs(x) <= COVE.x ? ROOF : ROOF - ((ROOF - COVE.y) * (Math.abs(x) - COVE.x)) / (HALF - COVE.x));
// The glass: down each side, in each cut corner (inset from its ends), and across the front.
const SIDE_GLASS = [COCK.glass.side[0], BOW.z - 0.15];
const CORNER_INSET = 0.1;
const FRONT_GLASS = BOW.x - 0.1;
// The front window's frame (22): the transom across its middle, and the struts from its ends up to
// the header and down to the sill's corners.
const TRANSOM = { y: SILL + 0.535 * (HEAD - SILL), x: 0.62 * FRONT_GLASS, top: 0.77 * FRONT_GLASS };

// The wrap-round console under the glass: its front edge from the port side wall, round the cut
// corner, across the front and back along the starboard side; its section, a kick, the upright
// front, a raked face for the screens, and the flat top back to the wall.
const SIDE_FRONT = 1.88;                            // the side runs' front edge, off the centre line
const CORNER_DEEP = 0.33;                           // the corner run's depth from its wall
const CORNER_LINE = HALF + BOW.z - CORNER_DEEP * Math.SQRT2;
const CON_FROM = 9.55;                              // where the side runs start
const CON_PATH = [
  [SIDE_FRONT, CON_FROM], [SIDE_FRONT, CORNER_LINE - SIDE_FRONT], [CORNER_LINE - CON.z[0], CON.z[0]],
  [-(CORNER_LINE - CON.z[0]), CON.z[0]], [-SIDE_FRONT, CORNER_LINE - SIDE_FRONT], [-SIDE_FRONT, CON_FROM],
];
const RAKE = [[0.025, 0.55], [0.29, 0.86]];          // the raked face, [depth, height] at its foot and head
const CON_PROFILE = [[0.14, 0], [0.14, 0.12], [0.1, 0.18], [0.1, 0.43], [0, 0.47], RAKE[0], RAKE[1], [0.34, CON.top], [0.75, CON.top]];

// The pedestal between the front seats: the tall tower, and its nose on to the console, low at the
// tower and raked up toward the glass, its screens facing the seats.
const PED_Z = [PED.at[1] - PED.half[1] + 0.02, PED.at[1] + PED.half[1]];
const TOWER = { half: PED.half[0] - 0.065, z: [PED_Z[0], 10.15], high: PED.high - 0.40 };
const NOSE = { half: 0.24, low: 0.81, high: 1.18 };

// The hyperdrive levers, on the pilot's console by the pedestal.
const PIVOT = [0.56, CON.top, 11.15];
const LEVER = { long: 0.2, apart: 0.04, rest: -0.35, thrown: 0.6, give: 0.25, swing: 0.9 };
const GIVE = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give;

// The port navigation bank has two upper instruments and a wider destination display below.
const BANK = { front: MAP.at[0] - MAP.half[0], face: MAP.at[0] - MAP.half[0] + 0.1, z: [MAP.at[1] - MAP.half[1], MAP.at[1] + MAP.half[1]], ledge: 0.88, top: MAP.screens[1] };
const DESTINATION_DISPLAY = { z: 7.77, y: 1.23, w: 0.95, h: 0.55 };
const DESTINATIONS = [
  { id: 'taris', name: 'TARIS', at: [0.18, 0.27], colour: '#B49786', brief: ['Ruined city-world', 'Debris on approach'] },
  { id: 'dantooine', name: 'DANTOOINE', at: [0.58, 0.19], colour: '#A5C879', brief: ['Temperate grasslands', 'Landing south of the ruins'] },
  { id: 'tatooine', name: 'TATOOINE', at: [0.78, 0.45], colour: '#E3AF69', brief: ['Arid dune seas', 'Approach via Anchorhead'] },
  { id: 'kashyyyk', name: 'KASHYYYK', at: [0.30, 0.53], colour: '#7E9F63', brief: ['High forest canopy', 'Use the raised platform'] },
  { id: 'manaan', name: 'MANAAN', at: [0.53, 0.56], colour: '#79B8DB', brief: ['Ocean surface', 'Dock at Ahto City'] },
  { id: 'korriban', name: 'KORRIBAN', at: [0.42, 0.32], colour: '#D29372', brief: ['Dry volcanic ridges', 'Dock at Dreshdae'] },
];
const HOME_MARKER = [0.86, 0.22];
const HOME_KEY_Y = 0.922;

const SKY = new THREE.Color();                      // the light of hyperspace, as the shared hyperdrive gives it

// The comms room's furniture, and the blocks that keep the feet off it: the raked desk along the
// aft wall, the counter on the outboard wall, the flat desk on the forward wall, the seat.
const DESK = { x: [COMMS.x[0], -0.6], z: [COMMS.z[0], COMMS.z[0] + 0.48], top: 0.76 };
const COUNTER = { x: [COMMS.x[0], COMMS.x[0] + 0.28], z: [4.65, 5.55], top: 0.85 };
const FLAT = { x: [-2.0, -1.35], z: [COMMS.z[1] - 0.4, COMMS.z[1]], top: 0.82 };
const CHAIR = [-1.68, 4.12];
const COMMS_BLOCKS = [
  { at: [(DESK.x[0] + DESK.x[1]) / 2, (DESK.z[0] + DESK.z[1]) / 2], half: [(DESK.x[1] - DESK.x[0]) / 2, (DESK.z[1] - DESK.z[0]) / 2 + 0.02] },
  { at: [(FLAT.x[0] + FLAT.x[1]) / 2, (FLAT.z[0] + FLAT.z[1]) / 2], half: [(FLAT.x[1] - FLAT.x[0]) / 2 + 0.05, (FLAT.z[1] - FLAT.z[0]) / 2 + 0.02] },
  { at: CHAIR, r: 0.42 },
];

// The rear wall either side of the cockpit doorway: its ring frame stands out into the room, so the
// feet are kept off the corners beside it.
const REAR_BLOCKS = [1, -1].map((s) => ({ at: [s * 1.3, 7.2], half: [0.55, 0.3] }));
const EXTRA = { comms: COMMS_BLOCKS, cockpit: REAR_BLOCKS };

export const AREAS = PLAN_AREAS.cockpit.map((area) => (EXTRA[area.id] ? { ...area, blocks: [...(area.blocks ?? []), ...EXTRA[area.id]] } : area));
export const DOORWAYS = PLAN_DOORWAYS.cockpit;

///////////////
// Pieces
///////////////

// A triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot3(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) into.position.push(...p);
  for (let i = 0; i < 3; i += 1) into.normal.push(...(flip ? n.map((v) => -v) : n));
  into.uv.push(0, 0, 1, 0, 1, 1);
}

// A flat convex piece through its corners in order, turned to face `facing`.
function poly(into, corners, facing) {
  for (let i = 1; i < corners.length - 1; i += 1) tri(into, corners[0], corners[i], corners[i + 1], facing);
}

// A bar from a to b, `w` across and `d` deep, its depth along `hint` and set back that way by half.
function bar(into, a, b, w, d, hint, skip = []) {
  const along = sub(b, a);
  const u = unit(along);
  const h = unit(sub(hint, u.map((v) => v * dot3(hint, u))));
  const v = cross(h, u);
  block(into, add(add(a, along, 0.5), h, d / 2), [v, u, h], [w / 2, Math.hypot(...along) / 2, d / 2], skip);
}

// An upright wall between two points of the plan, [x, z], from y0 to y1.
function wall(into, a, b, y0, y1, facing) {
  quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], facing);
}

// The side of a path [x, z] -> [x, z] that is to port of someone walking along it.
function portward(a, b) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dz) || 1;
  return [dz / l, -dx / l];
}

// A path of points [x, z] moved `o` to port, mitred at its bends.
function offsetPath(points, o) {
  return points.map((p, i) => {
    const na = i > 0 ? portward(points[i - 1], p) : null;
    const nb = i < points.length - 1 ? portward(p, points[i + 1]) : null;
    if (!na) return [p[0] + nb[0] * o, p[1] + nb[1] * o];
    if (!nb) return [p[0] + na[0] * o, p[1] + na[1] * o];
    const k = 1 + na[0] * nb[0] + na[1] * nb[1];
    return [p[0] + ((na[0] + nb[0]) / k) * o, p[1] + ((na[1] + nb[1]) / k) * o];
  });
}

// A section, [offset to port, height] at each corner, swept along a path: a face between each two
// corners down each length. `s` 1 faces the faces to the inside of a section drawn starboard foot
// up and over to port foot (a corridor), -1 to the outside (a console's front, up to its top);
// `skip(length, corner)` leaves a face out.
function sweep(into, path, profile, s = 1, skip = () => false) {
  const lines = profile.map(([o]) => offsetPath(path, o));
  for (let j = 0; j < profile.length - 1; j += 1) {
    const [[o0, y0], [o1, y1]] = [profile[j], profile[j + 1]];
    for (let i = 0; i < path.length - 1; i += 1) {
      if (skip(i, j)) continue;
      const [a, b, c, d] = [lines[j][i], lines[j][i + 1], lines[j + 1][i + 1], lines[j + 1][i]];
      const [nx, nz] = portward(path[i], path[i + 1]);
      const [fo, fy] = [(y1 - y0) * s, -(o1 - o0) * s];
      quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], [nx * fo, fy, nz * fo]);
    }
  }
}

// A rib frame round a corridor's section at a point of its path, `along` its way: a bar inside each
// face of the section.
function rib(into, at, along, profile, thick = 0.08, deep = 0.05) {
  const [nx, nz] = portward([0, 0], along);
  const point = ([o, y]) => [at[0] + nx * o, y, at[1] + nz * o];
  for (let j = 0; j < profile.length - 1; j += 1) {
    const [[o0, y0], [o1, y1]] = [profile[j], profile[j + 1]];
    const [fo, fy] = [y1 - y0, -(o1 - o0)];
    bar(into, point(profile[j]), point(profile[j + 1]), thick, deep, unit([nx * fo, fy, nz * fo]));
  }
}

// The two pieces of a doorway's wall inside a round doorway's bore and outside a corridor's walls,
// either side, so nothing beyond the corridor shows through the ring: `x0` the doorway's middle,
// `z` the plane, `facing` toward the room that looks through it.
function lunes(into, x0, z, facing) {
  const steps = 8;
  const span = (d) => Math.sqrt(Math.max(0, RING_R * RING_R - d * d));
  const at = (k) => HALL.half + (RING_R - 0.002 - HALL.half) * Math.sin((k / steps) * (P / 2));
  for (const side of [-1, 1]) {
    for (let k = 0; k < steps; k += 1) {
      const [d0, d1] = [at(k), at(k + 1)];
      const lo = (d) => Math.max(0, RING_C - span(d));
      const hi = (d) => RING_C + span(d);
      quad(into, [[x0 + side * d0, lo(d0), z], [x0 + side * d1, lo(d1), z], [x0 + side * d1, hi(d1), z], [x0 + side * d0, hi(d0), z]], facing);
    }
  }
}

// Rings of points, each as many, skinned one to the next; the first and last closed when `closed`.
// Its faces look out from the first ring's middle, and its normals run on across every edge gentler
// than `crease`, so what is built of flats is lit as a curve.
function loft(into, rings, closed = false, crease = 0.95) {
  const at = [];
  const middle = (ring) => [0, 1, 2].map((d) => ring.reduce((sum, p) => sum + p[d], 0) / ring.length);
  for (let i = 1; i < rings.length; i += 1) {
    const [lo, hi] = [rings[i - 1], rings[i]];
    for (let k = 0; k < lo.length; k += 1) {
      const j = (k + 1) % lo.length;
      at.push(lo[k], lo[j], hi[j], lo[k], hi[j], hi[k]);
    }
  }
  if (closed) {
    for (const [ring, s] of [[rings[0], -1], [rings.at(-1), 1]]) {
      const c = middle(ring);
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length];
        at.push(c, ...(s > 0 ? [p, q] : [q, p]));
      });
    }
  }
  const from = middle(rings[0]);
  let volume = 0;
  for (let i = 0; i < at.length; i += 3) volume += dot3(sub(at[i], from), cross(sub(at[i + 1], from), sub(at[i + 2], from)));
  if (volume < 0) for (let i = 0; i < at.length; i += 3) [at[i + 1], at[i + 2]] = [at[i + 2], at[i + 1]];
  pour(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3)), crease));
}

// A three.js shape put in a heap as it lies, or moved by `matrix`.
function pour(into, geometry, matrix = null) {
  if (matrix) geometry.applyMatrix4(matrix);
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
  geometry.dispose();
}

// The outline of a rectangle, half `w` by half `h`, its corners round.
function roundRect(w, h, r, n = 4) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([su, sv], q) => Array.from({ length: n + 1 }, (_, i) => {
    const t = ((q + i / n) * P) / 2;
    return [su * (w - r) + r * Math.cos(t), sv * (h - r) + r * Math.sin(t)];
  }));
}

// A moulded frame round an opening half `w` by half `h`: `wide` across, standing from `foot` to
// `high` off the surface, its lip turned down to `floor` inside. `point(u, v, depth)` places it.
function bezel(into, point, w, h, { wide = 0.03, high = 0.03, foot = 0, floor = 0, ease = 0.008, round = 0.03 } = {}) {
  const ring = (out, depth) => roundRect(w + out, h + out, round + out).map(([u, v]) => point(u, v, depth));
  const e = ease * 0.3;
  loft(into, [ring(wide, foot), ring(wide, high - ease), ring(wide - e, high - e), ring(wide - ease, high),
    ring(ease, high), ring(e, high - e), ring(0, high - ease), ring(0, floor)]);
}

// A solid of one outline, convex, drawn out `half` each way: `at(p, w)` places a corner of the
// outline at `w`. Its corners, and the edges round its two ends, are turned to `r`.
function prism(into, outline, at, half, r) {
  const n = outline.length;
  const turn = Math.sign(outline.reduce((sum, [u, v], i) => sum + u * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * v, 0));
  const way = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const ring = (less, w) => outline.flatMap((p, i) => {
    const [a, b] = [way(outline[(i + n - 1) % n], p), way(p, outline[(i + 1) % n])];
    const [na, nb] = [a, b].map(([u, v]) => [-v * turn, u * turn]);
    const k = less / (1 + na[0] * nb[0] + na[1] * nb[1]);
    const c = [p[0] + (na[0] + nb[0]) * k, p[1] + (na[1] + nb[1]) * k];
    const t = r * Math.tan(Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)) / 2);
    return [0, 1 / 3, 2 / 3, 1].map((s) => at([0, 1].map((d) => c[d] - a[d] * t * (1 - s) ** 2 + b[d] * t * s * s), w));
  });
  const ends = [[r, 0], [r * 0.3, r * 0.3], [0, r]];
  loft(into, [...ends.map(([less, w]) => ring(less, w - half)), ...ends.toReversed().map(([less, w]) => ring(less, half - w))], true, 0.75);
}

// A round bar from a to b with domed ends, for what a hand rests on.
function grip(into, a, b, radius, sides = 14) {
  const axis = unit(sub(b, a));
  const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? X : Y));
  const v = cross(axis, u);
  const ring = (c, r) => Array.from({ length: sides }, (_, k) => add(add(c, u, Math.cos((k / sides) * TAU) * r), v, Math.sin((k / sides) * TAU) * r));
  const dome = [[0, 0.35], [0.3, 0.75], [1, 1]].map(([k, r]) => [k * radius * 0.7, r * radius]);
  loft(into, [...dome.map(([d, r]) => ring(add(a, axis, d), r)), ...dome.toReversed().map(([d, r]) => ring(add(b, axis, -d), r))], true);
}

// A bar as `bar` lays it, with well rounded edges, for the frames that stand at eye height.
function roundBar(into, a, b, w, d, hint, r) {
  const along = sub(b, a);
  const u = unit(along);
  const h = unit(sub(hint, u.map((v) => v * dot3(hint, u))));
  const matrix = new THREE.Matrix4().makeBasis(new THREE.Vector3(...cross(u, h)), new THREE.Vector3(...u), new THREE.Vector3(...h));
  matrix.setPosition(...add(add(a, along, 0.5), h, d / 2));
  pour(into, roundedBox(w, Math.hypot(...along), d, r, 2), matrix);
}

// A section swept along a path as `sweep` does, seen from outside, its corners turned to `r`.
function softSweep(into, path, profile, r) {
  const ways = profile.slice(1).map((p, i) => unit([p[0] - profile[i][0], p[1] - profile[i][1], 0]));
  const out = ([o, y]) => [-y, o];
  const line = profile.flatMap((p, i) => {
    if (i === 0) return [[p, out(ways[0])]];
    if (i === profile.length - 1) return [[p, out(ways.at(-1))]];
    const [a, b] = [ways[i - 1], ways[i]];
    const t = r * Math.tan(Math.acos(clamp(dot3(a, b), -1, 1)) / 2);
    return [0, 1 / 3, 2 / 3, 1].map((s) => [
      [0, 1].map((d) => p[d] - a[d] * t * (1 - s) ** 2 + b[d] * t * s * s),
      out(unit([0, 1, 2].map((d) => a[d] * (1 - s) + b[d] * s))),
    ]);
  });
  const lines = line.map(([[o]]) => offsetPath(path, o));
  for (let j = 1; j < line.length; j += 1) {
    const [[[, y0], n0], [[, y1], n1]] = [line[j - 1], line[j]];
    for (let i = 0; i < path.length - 1; i += 1) {
      const [a, b, c, d] = [lines[j - 1][i], lines[j - 1][i + 1], lines[j][i + 1], lines[j][i]];
      const [nx, nz] = portward(path[i], path[i + 1]);
      const [low, high] = [n0, n1].map(([o, y]) => [nx * o, y, nz * o]);
      quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], add(low, high), undefined, [low, low, high, high]);
    }
  }
}

// A plain doorway's lining, through a wall from `x0` to `x1` across the ship, between z0 and z1 and
// up to `high`: a plain dark rib frame round it on each face, no lit strips and no coloured trim
// (the ship's doorways are its rings or plain dark hatches).
function plainDoor(b, x0, x1, z0, z1, high) {
  for (const [x, out] of [[x0, -1], [x1, 1]]) {
    for (const z of [z0 - 0.045, z1 + 0.045]) cube(b.rib, 0.04, high + 0.06, 0.09, x + out * 0.02, (high + 0.06) / 2, z);
    cube(b.rib, 0.04, 0.07, z1 - z0 + 0.18, x + out * 0.02, high + 0.035, (z0 + z1) / 2);
  }
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group named for pointing at, at a point.
function part(parent, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A screen drawn on a canvas of its own (sign), w by h metres about c, its canvas's right along
// `right` and its top along `up`, lifted off its surface by `lift`.
function face(parent, w, h, draw, c, right, up, o = {}) {
  const made = sign(parent, w, h, draw, { ppm: o.ppm ?? PPM, fog: false });
  made.position.set(...add(c, cross(right, up), o.lift ?? 0.004));
  orient(made, right, up);
  if (o.name) made.name = o.name;
  return made;
}

// A canvas painted again only when what it shows changes.
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const map = item.mesh.material.map;
  const canvas = map?.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  map.needsUpdate = true;
}

///////////////
// The atlases
///////////////

// Many small pictures on one canvas, each in its own place with a margin round it, so a heap of
// quads mapped to them draws in one call. `list` is [[name, w, h, draw]] in pixels.
function atlas(width, height, list) {
  const PAD = 4;
  const at = {};
  let [x, y, row] = [PAD, PAD, 0];
  for (const [name, w, h] of list) {
    if (x + w + PAD > width) {
      x = PAD;
      y += row + 2 * PAD;
      row = 0;
    }
    at[name] = { x, y, w, h };
    x += w + 2 * PAD;
    row = Math.max(row, h);
  }
  const map = canvasTex(width, height, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, width, height);
    for (const [name, w, h, draw] of list) {
      const r = at[name];
      pen.save();
      pen.translate(r.x, r.y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
  const uv = (name) => {
    const r = at[name];
    const [u0, u1] = [(r.x + 1) / width, (r.x + r.w - 1) / width];
    const [v0, v1] = [1 - (r.y + r.h - 1) / height, 1 - (r.y + 1) / height];
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  };
  return { map, uv, at };
}

// A picture from an atlas on a flat piece w by h about c, its right along `right`, its top along
// `up`, lifted toward its front by `lift`.
function paste(into, sheet, name, c, right, up, w, h, lift = 0.003) {
  const n = unit(cross(right, up));
  const m = add(c, n, lift);
  const corner = (u, v) => add(add(m, right, u * w / 2), up, v * h / 2);
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n, sheet.uv(name));
}

///////////////
// Painting the screens and panels
///////////////

// A lamp: a lit dot with its halo, or a dark one.
function dot(pen, x, y, r, color, lit = true) {
  if (lit) {
    const halo = pen.createRadialGradient(x, y, 0, x, y, r * 2.4);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = halo;
    pen.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  }
  pen.fillStyle = lit ? color : '#1A1C1E';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

// Rows of short strokes standing for small print, `n` to a row.
function scrawl(pen, x, y, w, rows, gap, color, seed) {
  pen.fillStyle = color;
  for (let r = 0; r < rows; r += 1) {
    let cx = x;
    for (let k = 0; cx < x + w * (0.55 + 0.45 * hash(seed + r * 7)); k += 1) {
      const long = gap * (0.5 + 1.4 * hash(seed + r * 13 + k * 3));
      pen.fillRect(cx, y + r * gap, Math.min(long, x + w - cx), Math.max(1, gap * 0.38));
      cx += long + gap * 0.45;
    }
  }
}

// A screen's glass: near-black blue, its edge lit, scan lines over it.
function glass(pen, w, h, back = DISPLAY.back, edge = 'rgba(111, 200, 255, 0.55)') {
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  bloom.addColorStop(0, 'rgba(40, 120, 220, 0.22)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = Math.max(2, w * 0.012);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
}
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The blue screens aboard (K1): a wireframe schematic with callouts; a plotting grid with a route;
// level bars; lines of print; a waveform.
function blueScreen(kind, seed) {
  return (pen, w, h) => {
    const luminous = kind === 'schematic' || kind === 'grid';
    glass(pen, w, h, luminous ? '#064681' : '#102532', '#3D9BCE');
    const ink = 'rgba(120, 210, 255, 0.95)';
    const dim = 'rgba(90, 170, 240, 0.55)';
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(1.5, w * 0.008);
    if (kind === 'schematic') {
      const [cx, cy, r] = [w * (0.36 + 0.1 * hash(seed)), h * 0.52, h * 0.3];
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.stroke();
      pen.beginPath();
      pen.arc(cx, cy, r * 0.55, 0, TAU);
      pen.stroke();
      pen.strokeRect(cx - r * 1.5, cy - r * 0.25, r * 3, r * 0.5);
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * TAU + 0.4 + hash(seed + k);
        const [ex, ey] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const lx = ex > cx ? w * 0.9 : w * 0.06;
        pen.strokeStyle = dim;
        pen.beginPath();
        pen.moveTo(ex, ey);
        pen.lineTo(lx, ey);
        pen.stroke();
        scrawl(pen, ex > cx ? w * 0.74 : w * 0.06, ey - h * 0.07, w * 0.18, 1, h * 0.05, ink, seed + k * 5);
      }
      scrawl(pen, w * 0.06, h * 0.08, w * 0.5, 1, h * 0.06, '#CFEFFF', seed + 9);
    } else if (kind === 'grid') {
      pen.strokeStyle = dim;
      pen.lineWidth = 1;
      for (let i = 1; i < 8; i += 1) {
        pen.beginPath();
        pen.moveTo((i / 8) * w, 0);
        pen.lineTo((i / 8) * w, h);
        pen.moveTo(0, (i / 8) * h);
        pen.lineTo(w, (i / 8) * h);
        pen.stroke();
      }
      pen.strokeStyle = '#9FFFD8';
      pen.lineWidth = Math.max(2, w * 0.01);
      pen.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const [x, y] = [w * (0.1 + i * 0.13), h * (0.75 - 0.5 * hash(seed + i))];
        i ? pen.lineTo(x, y) : pen.moveTo(x, y);
      }
      pen.stroke();
      for (let i = 0; i < 5; i += 1) dot(pen, w * (0.15 + 0.7 * hash(seed + i * 3)), h * (0.2 + 0.6 * hash(seed + i * 5)), Math.max(2, w * 0.012), i ? '#7CC8FF' : '#FF6A4A');
    } else if (kind === 'bars') {
      const n = 7;
      for (let i = 0; i < n; i += 1) {
        const level = 0.25 + 0.7 * hash(seed + i);
        const bx = w * (0.08 + (i * 0.84) / n);
        const bw = (w * 0.84) / n - w * 0.025;
        pen.fillStyle = 'rgba(70, 150, 230, 0.25)';
        pen.fillRect(bx, h * 0.2, bw, h * 0.65);
        pen.fillStyle = level > 0.8 ? '#FFB347' : '#5FC2FF';
        pen.fillRect(bx, h * (0.85 - 0.65 * level), bw, h * 0.65 * level);
      }
      scrawl(pen, w * 0.08, h * 0.07, w * 0.6, 1, h * 0.07, '#CFEFFF', seed);
    } else if (kind === 'wave') {
      pen.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const x = w * (0.05 + i * 0.015);
        const y = h * (0.5 + 0.3 * Math.sin(i * 0.5 + seed) * Math.sin(i * 0.13 + seed * 2));
        i ? pen.lineTo(x, y) : pen.moveTo(x, y);
      }
      pen.stroke();
      scrawl(pen, w * 0.06, h * 0.08, w * 0.4, 1, h * 0.07, '#CFEFFF', seed);
      scrawl(pen, w * 0.06, h * 0.84, w * 0.88, 1, h * 0.06, dim, seed + 3);
    } else {
      scrawl(pen, w * 0.07, h * 0.12, w * 0.86, 7, h * 0.11, ink, seed);
      pen.fillStyle = 'rgba(120, 210, 255, 0.25)';
      pen.fillRect(w * 0.05, h * (0.1 + 0.11 * Math.floor(hash(seed) * 6)), w * 0.9, h * 0.09);
    }
    scan(pen, w, h);
  };
}

// The purple screens of the side consoles (22): violet rings round a lit core, blue print beside.
function violet(seed) {
  return (pen, w, h) => {
    glass(pen, w, h, '#0E0820', 'rgba(170, 130, 255, 0.6)');
    const [cx, cy, r] = [w * 0.33, h * 0.52, h * 0.32];
    const core = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
    core.addColorStop(0, 'rgba(255, 150, 255, 0.95)');
    core.addColorStop(0.45, 'rgba(170, 70, 230, 0.7)');
    core.addColorStop(1, 'rgba(60, 20, 120, 0)');
    pen.fillStyle = core;
    pen.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    pen.strokeStyle = 'rgba(210, 170, 255, 0.9)';
    pen.lineWidth = Math.max(1.5, w * 0.012);
    for (const k of [0.6, 1]) {
      pen.beginPath();
      pen.arc(cx, cy, r * k, 0, TAU);
      pen.stroke();
    }
    scrawl(pen, w * 0.6, h * 0.25, w * 0.34, 4, h * 0.13, '#9FD0FF', seed);
    scan(pen, w, h);
  };
}

// Red readouts and lamps under dark glass (21): figures in red, a row of lamps.
function readouts(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#120404';
    pen.fillRect(0, 0, w, h);
    const cells = 3;
    for (let i = 0; i < cells; i += 1) {
      const [x, cw] = [w * (0.04 + i * 0.32), w * 0.28];
      pen.fillStyle = '#240808';
      pen.fillRect(x, h * 0.12, cw, h * 0.5);
      const words = String(Math.floor(100 + hash(seed + i) * 899));
      text(pen, words, x + cw / 2, h * 0.53, { font: fitFont(pen, words, cw * 0.86, Math.round(h * 0.4), FACE, 700, 2), color: '#FF4A30', align: 'center', track: '2px' });
    }
    for (let i = 0; i < 10; i += 1) dot(pen, w * (0.06 + i * 0.096), h * 0.8, Math.max(2, h * 0.055), hash(seed + i * 3) > 0.45 ? '#FF3A24' : '#FFB347', hash(seed + i * 7) > 0.25);
  };
}

// Keys lit in blocks, as on the consoles' tops (19, 20).
function keypad(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#0A0D10';
    pen.fillRect(0, 0, w, h);
    const palette = ['#6BC8FF', '#1E80CC', '#98DAED', '#5D849D', '#D1AE7A'];
    const [cols, rows] = [Math.round(w / 22), Math.round(h / 22)];
    const [cw, ch] = [w / cols, h / rows];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = seed + r * 31 + c;
        const on = hash(k) < 0.5;
        pen.fillStyle = on ? palette[Math.floor(hash(k * 3.3) * palette.length)] : '#22282E';
        pen.fillRect(c * cw + cw * 0.14, r * ch + ch * 0.18, cw * 0.72, ch * 0.64);
      }
    }
  };
}

// The overhead console's face (22): two small blue screens either side of a block of red and white
// lamps.
function overhead(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#10161C';
    pen.fillRect(0, 0, w, h);
    for (const [x0, x1] of [[0.05, 0.3], [0.7, 0.95]]) {
      pen.save();
      pen.translate(w * x0, h * 0.18);
      blueScreen('lines', seed + x0 * 10)(pen, w * (x1 - x0), h * 0.64);
      pen.restore();
    }
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const k = seed + r * 11 + c;
        pen.fillStyle = hash(k) > 0.55 ? '#FF4A36' : hash(k) > 0.3 ? '#F2F6FA' : '#30363C';
        pen.fillRect(w * (0.34 + c * 0.042), h * (0.2 + r * 0.22), w * 0.03, h * 0.14);
      }
    }
  };
}

// The destination graphic uses a tilted star field and an original chart layout.
function drawGalaxy(pen, w, h, view) {
  const selected = DESTINATIONS[view.selected];
  const chartHeight = h * 0.68;
  const [cx, cy] = [w * 0.51, h * 0.345];
  const tilt = -0.55;
  const at = (angle, radius) => {
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.49;
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
  };
  pen.fillStyle = '#071521';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(w * 0.018, h * 0.035, w * 0.964, chartHeight - h * 0.035);
  pen.clip();
  const sky = pen.createLinearGradient(0, 0, w, chartHeight);
  sky.addColorStop(0, '#090F1B');
  sky.addColorStop(0.55, '#0D2530');
  sky.addColorStop(1, '#154346');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, chartHeight);
  for (let i = 0; i < 100; i += 1) {
    pen.fillStyle = i % 5 ? '#6A8491' : '#DDE8E6';
    pen.fillRect(w * hash(i * 23.6), chartHeight * hash(i * 16.1), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
  }
  pen.globalCompositeOperation = 'lighter';
  for (let arm = 0; arm < 3; arm += 1) {
    for (let i = 0; i < 175; i += 1) {
      const t = i / 175;
      const seed = i + arm * 541;
      const [x, y] = at(arm * TAU / 3 + t * 1.12 * TAU + (hash(seed * 9) - 0.5) * 0.48, w * (0.04 + t * 0.47) * (0.91 + 0.18 * hash(seed)));
      const size = w * (0.043 - 0.025 * t) * (0.57 + 0.58 * hash(seed * 4));
      const light = pen.createRadialGradient(x, y, 0, x, y, size);
      const rgb = t < 0.34 ? '244, 213, 147' : t < 0.65 ? '218, 151, 70' : '83, 200, 194';
      light.addColorStop(0, `rgba(${rgb}, ${0.125 - 0.047 * t})`);
      light.addColorStop(1, `rgba(${rgb}, 0)`);
      pen.fillStyle = light;
      pen.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
  const core = pen.createRadialGradient(cx, cy, 0, cx, cy, w * 0.085);
  core.addColorStop(0, '#FFFCEF');
  core.addColorStop(0.18, 'rgba(255, 235, 177, 0.85)');
  core.addColorStop(1, 'rgba(255, 177, 64, 0)');
  pen.fillStyle = core;
  pen.fillRect(0, 0, w, chartHeight);
  pen.globalCompositeOperation = 'source-over';
  for (let arm = 0; arm < 3; arm += 1) {
    pen.strokeStyle = 'rgba(48, 39, 33, 0.29)';
    pen.lineWidth = w * (0.004 + arm * 0.002);
    pen.beginPath();
    for (let i = 0; i <= 64; i += 1) {
      const t = 0.14 + i * 0.011;
      const [x, y] = at(arm * TAU / 3 + t * 1.12 * TAU + 0.15, w * (0.04 + t * 0.47));
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
  }
  if (view.home) {
    pen.strokeStyle = '#FFDC89';
    pen.lineWidth = w * 0.003;
    pen.setLineDash([w * 0.014, w * 0.009]);
    pen.beginPath();
    pen.moveTo(...selected.at.map((v, i) => v * [w, h][i]));
    pen.lineTo(HOME_MARKER[0] * w, HOME_MARKER[1] * h);
    pen.stroke();
    pen.setLineDash([]);
    dot(pen, HOME_MARKER[0] * w, HOME_MARKER[1] * h, h * 0.026, '#FFDB88');
  }
  for (const [i, destination] of DESTINATIONS.entries()) {
    const [x, y] = [w * destination.at[0], h * destination.at[1]];
    const marked = i === view.selected;
    pen.lineWidth = Math.max(1, h * 0.004);
    pen.strokeStyle = marked ? '#FFF0AF' : '#81B5C5';
    pen.fillStyle = '#09121B';
    pen.beginPath();
    pen.arc(x, y, h * (marked ? 0.035 : 0.025), 0, TAU);
    pen.fill();
    pen.stroke();
    pen.fillStyle = destination.colour;
    pen.fillRect(x - h * 0.009, y - h * 0.009, h * 0.018, h * 0.018);
  }
  pen.restore();

  const label = (words, x, y, width, size, color, align = 'left') => {
    text(pen, words, w * x, h * y, { font: fitFont(pen, words, w * width, Math.round(h * size), FACE, 700), align, color });
  };
  pen.fillStyle = '#204452';
  pen.fillRect(w * 0.022, chartHeight, w * 0.956, Math.max(2, h * 0.006));
  label(view.home ? 'HOME COURSE PLOTTED' : selected.name, 0.055, 0.768, 0.58, 0.086, '#FFD08A');
  selected.brief.forEach((line, i) => label(line, 0.055, 0.831 + i * 0.046, 0.62, 0.041, '#AAD3DD'));
  const [px, py, radius] = [w * 0.81, h * 0.784, h * 0.106];
  pen.save();
  pen.beginPath();
  pen.arc(px, py, radius, 0, TAU);
  pen.clip();
  const planet = pen.createRadialGradient(px - radius * 0.45, py - radius * 0.44, 0, px, py, radius);
  planet.addColorStop(0, '#EADCC3');
  planet.addColorStop(0.46, selected.colour);
  planet.addColorStop(1, '#0B141E');
  pen.fillStyle = planet;
  pen.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  for (let i = 0; i < 6; i += 1) {
    pen.strokeStyle = i % 2 ? 'rgba(44, 36, 32, 0.24)' : 'rgba(225, 215, 174, 0.19)';
    pen.lineWidth = 1 + hash(i * 17) * 2;
    pen.beginPath();
    pen.ellipse(px, py + radius * (i / 3 - 0.84), radius * 1.2, radius * 0.2, -0.3, 0, TAU);
    pen.stroke();
  }
  pen.restore();

  pen.fillStyle = view.home ? '#474130' : '#1A3342';
  pen.fillRect(w * 0.70, h * 0.875, w * 0.26, h * 0.095);
  label('PLOT HOME', 0.83, 0.943, 0.24, 0.049, '#FFE0A2', 'center');
  label('NAV / DESTINATION SURVEY', 0.055, 0.94, 0.62, 0.034, '#6B97A7');
  scan(pen, w, h);
}

// The sessions, as the pilot's inboard screen lists them: across its top the hyperdrive's readout,
// which every Star Wars ship shows alike (world/hyperdrive.js), where the pilot reads it from the
// seat; under it each session in its state's colour, whoever needs the owner first.
function drawSessions(pen, w, h, view) {
  glass(pen, w, h);
  const bh = h * 0.22;
  readout(pen, 0, 0, w, bh, view.now);
  const list = ranked(view.sessions);
  const [x0, room, top] = [w * 0.06, w * 0.88, bh + h * 0.04];
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, x0, top + (h - top) * (0.35 + i * 0.35), { font: fitFont(pen, line, room, Math.round(h * 0.13), FACE, 700, 0), color: '#E8F6FF' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', x0, top + (h - top) * 0.5, { font: fitFont(pen, 'NO SESSIONS', room, Math.round(h * 0.13), FACE, 700, 0), color: DISPLAY.ink });
  } else {
    const most = 4;
    const rows = Math.min(most, Math.max(2, list.length));
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    const slot = (h - top - h * 0.03) / rows;
    shown.forEach((entry, i) => {
      const y = top + slot * i;
      const hue = STATE[entry.status] ?? STATE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(x0, y + slot * 0.14, Math.max(3, w * 0.01), slot * 0.72);
      const name = entry.name ?? '';
      const word2 = WORD[entry.status] ?? WORD.unknown;
      text(pen, name, x0 + w * 0.03, y + slot * 0.62, { font: fitFont(pen, name, room * 0.6, Math.round(slot * 0.5), FACE, 700, 0), color: '#E8F6FF' });
      text(pen, word2, x0 + room, y + slot * 0.62, { font: fitFont(pen, word2, room * 0.34, Math.round(slot * 0.4), FACE, 600, 0), color: hue, align: 'right' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, x0 + w * 0.03, top + slot * (most - 0.3), { font: fitFont(pen, '+ 99 MORE', room * 0.5, Math.round(slot * 0.4), FACE, 600, 0), color: DISPLAY.ink });
  }
  scan(pen, w, h);
}

// The co-pilot's flight display: the same readout, the whole screen its own.
function drawFlight(pen, w, h, view) {
  readout(pen, 0, 0, w, h, view.now);
  scan(pen, w, h);
}

// How a panel of switchgear is divided: rows of boxes of varied size, each with what it holds.
function boxes(seed, w, h) {
  const all = [];
  for (let y = 0, row = 0; y < h - 4; row += 1) {
    const tall = Math.min(h - y, h * (0.16 + 0.2 * hash(seed + row * 7)));
    for (let x = 0, col = 0; x < w - 4; col += 1) {
      const wide = Math.min(w - x, w * (0.12 + 0.22 * hash(seed + row * 13 + col * 5)));
      const k = seed + row * 37 + col * 11;
      all.push({ x, y, wide, tall, k, kind: Math.floor(hash(k * 1.7) * 5) });
      x += wide;
    }
    y += tall;
  }
  return all;
}

// A panel of switchgear (38): a grey plate in boxes of varied tone, each with toggles, knobs,
// small dark windows, grilles and labels; and the darker plate of a console's switches.
function switchgear(seed, base = '#4A5254', lever = '#C9CED2') {
  return (pen, w, h) => {
    pen.fillStyle = '#1C2022';
    pen.fillRect(0, 0, w, h);
    for (const { x, y, wide, tall, k, kind } of boxes(seed, w, h)) {
      const c = new THREE.Color(base).multiplyScalar(0.75 + 0.45 * hash(k));
      pen.fillStyle = `#${c.getHexString()}`;
      pen.fillRect(x + 2, y + 2, wide - 4, tall - 4);
      pen.fillStyle = 'rgba(255, 255, 255, 0.1)';
      pen.fillRect(x + 2, y + 2, wide - 4, 2);
      if (kind === 0) {
        for (let i = 0; i < Math.floor(wide / 14); i += 1) {
          pen.fillStyle = '#15181A';
          pen.fillRect(x + 8 + i * 14, y + tall * 0.35, 6, tall * 0.4);
          pen.fillStyle = lever;
          pen.fillRect(x + 9 + i * 14, y + tall * (hash(k + i) > 0.5 ? 0.35 : 0.55), 4, tall * 0.2);
        }
      } else if (kind === 1) {
        for (let i = 0; i < Math.floor(wide / 22); i += 1) {
          pen.fillStyle = '#16191B';
          pen.beginPath();
          pen.arc(x + 14 + i * 22, y + tall / 2, Math.min(8, tall * 0.25), 0, TAU);
          pen.fill();
        }
      } else if (kind === 2) {
        pen.fillStyle = '#0B0E10';
        pen.fillRect(x + wide * 0.15, y + tall * 0.2, wide * 0.7, tall * 0.6);
        pen.fillStyle = 'rgba(120, 200, 255, 0.35)';
        pen.fillRect(x + wide * 0.2, y + tall * 0.3, wide * 0.4 * hash(k + 3) + 6, 3);
      } else if (kind === 3) {
        pen.fillStyle = '#202426';
        for (let i = 0; i < Math.floor(tall / 7); i += 1) pen.fillRect(x + 6, y + 6 + i * 7, wide - 12, 3);
      } else {
        pen.fillStyle = '#D9D2B8';
        pen.fillRect(x + 6, y + 6, wide * 0.5, 6);
        for (let i = 0; i < 4; i += 1) {
          pen.fillStyle = ['#7A2A20', '#2A6A3A', '#8A6A20', '#2A4A7A'][Math.floor(hash(k + i * 3) * 4)];
          pen.fillRect(x + 8 + i * 14, y + tall * 0.55, 9, 9);
        }
      }
    }
  };
}

// The toggles and knobs of a panel of switchgear, standing where its picture has them: the picture's
// seed and size in pixels, and where it lies, as `paste` has it.
function switches(levers, knobs, seed, [pw, ph], c, right, up, w, h) {
  const out = cross(right, up);
  const point = (px, py, depth) => add(add(add(c, right, (px / pw - 0.5) * w), up, (0.5 - py / ph) * h), out, depth);
  const px = w / pw;
  for (const { x, y, wide, tall, k, kind } of boxes(seed, pw, ph)) {
    if (kind === 0) {
      for (let i = 0; i < Math.floor(wide / 14); i += 1) {
        const down = hash(k + i) <= 0.5;
        const at = point(x + 11 + i * 14, y + tall * (down ? 0.65 : 0.45), 0.006);
        const lift = unit(add(up, out, down ? -0.45 : 0.45));
        block(levers, at, [right, lift, cross(right, lift)], [2.2 * px, tall * 0.1 * px, 0.005], ['-w']);
      }
    } else if (kind === 1) {
      const r = Math.min(8, tall * 0.25);
      for (let i = 0; i < Math.floor(wide / 22); i += 1) {
        loft(knobs, [[0.92, 0], [0.84, 0.009], [0.66, 0.0115]].map(([size, depth]) => Array.from({ length: 10 }, (_, q) => point(x + 14 + i * 22 + Math.cos((q / 10) * TAU) * r * size, y + tall / 2 + Math.sin((q / 10) * TAU) * r * size, depth))), true, 0.7);
      }
    }
  }
}

// A dark grille of slots in a frame.
function grille(pen, w, h) {
  pen.fillStyle = '#2A2F31';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#0C0E0F';
  const n = Math.floor(w / 12);
  for (let i = 0; i < n; i += 1) pen.fillRect(6 + i * 12, 6, 6, h - 12);
  pen.strokeStyle = '#4A5052';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// One metre of the forward rooms' wall: the kit's gunmetal plates in its colours, drawn sharp
// enough to stand beside: a sunk seam with a lit lip, a dished fastener with its slot, grime low.
function wallPlate(pen, w, h) {
  const u = w / 512;
  pen.fillStyle = INSIDE.wall;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = `rgba(16, 20, 20, ${0.05 + 0.07 * hash(i + 11)})`;
    pen.fillRect(w * hash(i + 31), h * (0.35 + 0.65 * hash(i + 77)), (4 + 44 * hash(i + 5)) * u, 1.6 * u);
  }
  const seam = (x, y, wide, tall) => {
    pen.fillStyle = INSIDE.seam;
    pen.fillRect(x, y, wide, tall);
    pen.fillStyle = '#161A1B';
    pen.fillRect(x + (wide > tall ? 0 : 2 * u), y + (wide > tall ? 2 * u : 0), Math.max(wide - 4 * u, 3 * u), Math.max(tall - 4 * u, 3 * u));
    pen.fillStyle = 'rgba(255, 255, 255, 0.10)';
    if (wide > tall) pen.fillRect(x, y + tall, wide, 1.5 * u);
    else pen.fillRect(x + wide, y, 1.5 * u, tall);
  };
  seam(0, 0, w, 8 * u);
  seam(0, h / 2 - 4 * u, w, 7 * u);
  seam(0, 0, 8 * u, h);
  for (const y of [30 * u, h / 2 + 28 * u]) {
    for (const x of [32, 250, 486]) {
      const cx = x * u;
      for (const [r, color] of [[7.5, '#1C2122'], [5.8, '#4C5450'], [4.6, '#434B47']]) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(cx, y, r * u, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = '#1C2122';
      pen.fillRect(cx - 3.6 * u, y - 0.8 * u, 7.2 * u, 1.6 * u);
    }
  }
}

// The galaxy map bank's face (23): a grey-blue frame round four screens, rows of small lamps under
// each, a strip of red figures across the top.
function servicePlate(base, seed, grating = false) {
  return (pen, w, h) => {
    const metal = pen.createLinearGradient(0, 0, w, h);
    metal.addColorStop(0, '#7C8989');
    metal.addColorStop(0.16, base);
    metal.addColorStop(0.91, base);
    metal.addColorStop(1, '#324044');
    pen.fillStyle = metal;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 560; i += 1) {
      const k = seed + i * 13;
      pen.fillStyle = i % 3 ? 'rgba(14, 23, 24, 0.13)' : 'rgba(192, 206, 200, 0.13)';
      pen.fillRect(hash(k) * w, hash(k * 7) * h, 1 + hash(k * 3) * 3, 1 + hash(k * 4) * 2);
    }
    pen.strokeStyle = '#344146';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.04, h * 0.055, w * 0.92, h * 0.89);
    if (grating) {
      for (let row = 0; row < 7; row += 1) {
        for (let col = 0; col < 14; col += 1) {
          const [x, y] = [w * (0.16 + col * 0.051), h * (0.20 + row * 0.087)];
          pen.fillStyle = '#29363A';
          pen.fillRect(x, y, w * 0.021, h * 0.046);
          pen.fillStyle = '#778483';
          pen.fillRect(x, y + h * 0.046, w * 0.021, 1);
        }
      }
    } else {
      pen.strokeRect(w * 0.19, h * 0.23, w * 0.64, h * 0.52);
      pen.fillStyle = '#35474A';
      pen.fillRect(w * 0.42, h * 0.24, w * 0.16, h * 0.026);
      pen.fillStyle = '#829290';
      pen.fillRect(w * 0.42, h * 0.266, w * 0.16, 1);
    }
    for (const x of [w * 0.079, w * 0.921]) for (const y of [h * 0.104, h * 0.896]) {
      dot(pen, x, y, Math.max(2, h * 0.012), '#394346', false);
    }
  };
}

///////////////
// The seats
///////////////

// A padded profile lofted through transverse sections, [height, half width, aft, fore]: its outline
// runs smoothly from one section to the next, its corners are round and its two ends are turned in,
// so upholstery and cast shells alike read as one soft shape.
function upholstery(into, point, sections) {
  const steps = 3;
  const slopes = sections.slice(1).map((s, i) => s.map((v, d) => (v - sections[i][d]) / (s[0] - sections[i][0])));
  // The slope at a section: between its neighbours' where both lean one way, upright where they turn.
  const lean = (i, d) => {
    const [a, b] = [slopes[Math.max(0, i - 1)][d], slopes[Math.min(slopes.length - 1, i)][d]];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  };
  const between = (i, k) => sections[i].map((v, d) => {
    const next = sections[i + 1][d];
    const long = sections[i + 1][0] - sections[i][0];
    const [k2, k3] = [k * k, k * k * k];
    return d === 0 ? v + long * k : v * (2 * k3 - 3 * k2 + 1) + next * (3 * k2 - 2 * k3) + long * (lean(i, d) * (k3 - 2 * k2 + k) + lean(i + 1, d) * (k3 - k2));
  });
  const rows = slopes.flatMap((_, i) => Array.from({ length: steps }, (_, k) => between(i, k / steps)));
  rows.push(sections.at(-1));
  const end = (row, next, s) => {
    const e = Math.min(0.02, Math.abs(next[0] - row[0]) * 0.8);
    const at = (up, less) => [row[0] + s * up * e, row[1] - less * e, row[2] + less * e, row[3] - less * e];
    return [at(0, 1), at(0.3, 0.3), at(1, 0)];
  };
  const all = [...end(rows[0], rows[1], 1), ...rows.slice(1, -1), ...end(rows.at(-1), rows.at(-2), -1).toReversed()];
  loft(into, all.map(([y, half, aft, fore]) => {
    const deep = (fore - aft) / 2;
    return roundRect(half, deep, Math.min(0.07, half * 0.45, deep * 0.94)).map(([u, w]) => point(u, y, (aft + fore) / 2 + w));
  }), true);
}

// Four low pilot chairs, with a cast carriage, a curved shell and separate lumbar and
// head cushions. The forward pair leave the seated eye in front of the backrest.
function chair(b, at, dir, tall = 1.25) {
  const right = cross(dir, Y);
  const axes = [right, Y, dir];
  const p = (u, v, w) => add(add(add([at[0], 0, at[1]], right, u), Y, v), dir, w);
  for (const side of [-1, 1]) {
    block(b.gunmetal, p(side * 0.15, 0.035, 0.02), axes, [0.042, 0.035, 0.27], ['-v']);
    bar(b.rib, p(side * 0.11, 0.06, -0.21), p(side * 0.18, 0.36, 0.06), 0.12, 0.065, dir);
    rod(b.pipe, p(side * 0.18, 0.075, -0.05), p(side * 0.18, 0.33, 0.18), 0.024, 8);
    block(b.chrome, p(side * 0.15, 0.078, 0.245), axes, [0.021, 0.012, 0.02]);
  }
  upholstery(b.gunmetal, p, [[0.31, 0.17, -0.22, 0.21], [0.36, 0.24, -0.24, 0.26], [0.40, 0.25, -0.23, 0.28]]);
  upholstery(b.leather, p, [[0.40, 0.25, -0.19, 0.28], [0.46, 0.26, -0.19, 0.28], [0.495, 0.215, -0.16, 0.24]]);
  upholstery(b.gunmetal, p, [
    [0.38, 0.17, -0.29, -0.18], [0.56, 0.245, -0.30, -0.155], [0.77, 0.20, -0.31, -0.20],
    [tall - 0.18, 0.245, -0.37, -0.24], [tall - 0.11, 0.195, -0.375, -0.24],
  ]);
  upholstery(b.leather, p, [
    [0.46, 0.16, -0.215, -0.155], [0.57, 0.22, -0.24, -0.13], [0.75, 0.175, -0.25, -0.17],
    [tall - 0.22, 0.22, -0.29, -0.19], [tall - 0.15, 0.17, -0.31, -0.22],
  ]);
  upholstery(b.leather, p, [
    [0.47, 0.12, -0.32, -0.28], [0.60, 0.17, -0.33, -0.28], [0.77, 0.145, -0.34, -0.28],
    [tall - 0.23, 0.18, -0.389, -0.33], [tall - 0.15, 0.15, -0.385, -0.33],
  ]);
  upholstery(b.leather, p, [
    [tall - 0.17, 0.135, -0.37, -0.23], [tall - 0.13, 0.18, -0.39, -0.205],
    [tall - 0.035, 0.17, -0.39, -0.205], [tall, 0.135, -0.365, -0.23],
  ]);
  for (const side of [-1, 1]) {
    rod(b.gunmetal, p(side * 0.23, 0.39, -0.12), p(side * 0.29, 0.61, -0.015), 0.032, 8);
    grip(b.gunmetal, p(side * 0.29, 0.61, -0.09), p(side * 0.29, 0.61, 0.20), 0.024);
    grip(b.leather, p(side * 0.29, 0.63, -0.085), p(side * 0.29, 0.63, 0.198), 0.034);
    bar(b.trim, p(side * 0.095, 0.53, -0.322), p(side * 0.11, tall - 0.25, -0.387), 0.023, 0.014, dir.map((v) => -v));
    rod(b.pipe, p(side * 0.21, tall - 0.23, -0.352), p(side * 0.17, tall - 0.15, -0.367), 0.009, 6);
  }
}

///////////////
// build
///////////////

// The forward corridor, into the heaps `c`, the glow screens `g` and the panels `pl`.
function buildCorridor(c, g, pl, zone, sheets) {
  const [x0] = HALL_PATH[0];
  const stbd = x0 - HALL.half;
  // The deck, along the path and under the hold's ring from the hold's round wall.
  sweep(c.deck, HALL_PATH, [[-HALL.half, 0], [HALL.half, 0]], -1);
  const { at: holdAt, r: holdR } = LAYOUT.hold;
  const arc = (x) => holdAt[1] + Math.sqrt(holdR * holdR - (x - holdAt[0]) ** 2);
  for (let k = 0; k < 6; k += 1) {
    const [xa, xb] = [stbd + (2 * HALL.half * k) / 6, stbd + (2 * HALL.half * (k + 1)) / 6];
    quad(c.deck, [[xa, 0, arc(xa)], [xb, 0, arc(xb)], [xb, 0, HALL_FROM], [xa, 0, HALL_FROM]], Y);
  }
  // The walls, the lean and the roof, the starboard wall left open for the comms room's doorway.
  sweep(c.wall, HALL_PATH, HALL_PROFILE.slice(0, 2), 1, (i) => i === 0);
  sweep(c.wall, HALL_PATH, HALL_PROFILE.slice(4), 1);
  sweep(c.panel, HALL_PATH, HALL_PROFILE.slice(1, 3), 1);
  sweep(c.panel, HALL_PATH, HALL_PROFILE.slice(3, 5), 1);
  sweep(c.ceiling, HALL_PATH, HALL_PROFILE.slice(2, 4), 1);
  const stbdEnd = offsetPath(HALL_PATH, -HALL.half)[1][1];
  const inward = [1, 0, 0];
  wall(c.wall, [stbd, HALL_FROM], [stbd, PASS.z[0]], 0, KNEE, inward);
  wall(c.wall, [stbd, PASS.z[1]], [stbd, stbdEnd], 0, KNEE, inward);
  wall(c.wall, [stbd, PASS.z[0]], [stbd, PASS.z[1]], PASS.high, KNEE, inward);
  // A dark kick along the foot of each wall, and pipes along the lean.
  sweep(c.rib, HALL_PATH, [[-HALL.half + 0.012, 0], [-HALL.half + 0.012, 0.12]], 1, (i) => i === 0);
  sweep(c.rib, HALL_PATH, [[HALL.half - 0.012, 0.12], [HALL.half - 0.012, 0]], 1);
  cube(c.rib, 0.024, 0.12, PASS.z[0] - 0.05 - HALL_FROM, stbd + 0.012, 0.06, (HALL_FROM + PASS.z[0] - 0.05) / 2, ['-u']);
  for (const side of [-1, 1]) {
    const line = offsetPath(HALL_PATH, side * (HALL.half - 0.09));
    for (let i = 0; i < line.length - 1; i += 1) rod(c.pipe, [line[i][0], 2.34, line[i][1]], [line[i + 1][0], 2.34, line[i + 1][1]], 0.028, 8);
    const low = offsetPath(HALL_PATH, side * (HALL.half - 0.05));
    for (let i = 0; i < low.length - 1; i += 1) rod(c.chrome, [low[i][0], 2.27, low[i][1]], [low[i + 1][0], 2.27, low[i + 1][1]], 0.014, 6);
  }
  // A rib frame in each straight run clear of the doorway, and round the hold's ring and the
  // cockpit's, the walls' ends.
  const ribAt = [[[x0, HALL_FROM + 0.35], Z], [[(HALL_PATH[1][0] + HALL_PATH[2][0]) / 2, (HALL_PATH[1][1] + HALL_PATH[2][1]) / 2], [-1, 0, 1]]];
  for (const [at, along] of ribAt) rib(c.rib, at, [along[0], along[2]], HALL_PROFILE);
  // Rust kick plates and a second conduit recess break up the view around the dogleg.
  for (const side of [-1, 1]) {
    const offset = side * (HALL.half - 0.018);
    const section = [[offset, 0.14], [offset, 0.43]];
    sweep(c.rust, HALL_PATH, side < 0 ? section : section.toReversed(), 1, (i) => side < 0 && i === 0);
  }
  for (const [from, to] of [[HALL_FROM, PASS.z[0] - 0.03], [PASS.z[1] + 0.03, stbdEnd]]) {
    if (from < to) wall(c.rust, [stbd + 0.019, from], [stbd + 0.019, to], 0.14, 0.43, X);
  }
  const center = HALL_PATH[1];
  for (const side of [-1, 1]) {
    const lower = side * (HALL.half - 0.02);
    bar(c.gunmetal, [center[0] + lower, 0.02, center[1] - 0.27], [center[0] + lower, 2.17, center[1] - 0.27], 0.07, 0.035, [-side, 0, 0]);
  }
  // White bar lamps down the roof.
  const lampY = HALL.roof - 0.085;
  barLamp(c, [x0, lampY, 3.75], Z, 0.8);
  barLamp(c, [x0, lampY, 4.85], Z, 0.8);
  barLamp(c, [(HALL_PATH[1][0] + HALL_PATH[2][0]) / 2, lampY, (HALL_PATH[1][1] + HALL_PATH[2][1]) / 2 + 0.05], [-1, 0, 1], 0.7);
  // What closes the round doorways round the corridor: the hold's, seen from the hold; the
  // cockpit's, seen from the cockpit.
  lunes(c.wall, x0, HALL_FROM, [0, 0, -1]);
  lunes(c.wall, HALL_PATH[3][0], HALL_TO, Z);
  // The cyan panel of two linked circles on the port wall opposite the comms room's doorway, and a
  // three-circle panel on the dogleg's port wall (29).
  const port = x0 + HALL.half;
  circlePanel(zone, 2, { vertical: true, x: port - 0.012, y: 1.38, z: DOOR['d-comms'].at[2], ry: -P / 2, name: 'ebonhawk-corridor-circles' });
  const bend = offsetPath(HALL_PATH, HALL.half);
  const mid = [(bend[1][0] + bend[2][0]) / 2, (bend[1][1] + bend[2][1]) / 2];
  circlePanel(zone, 3, { x: mid[0] - 0.009, y: 1.5, z: mid[1] - 0.009, ry: (-3 * P) / 4, size: 0.26, name: 'ebonhawk-corridor-circles' });
  // Each lies in a moulded frame, as does the dogleg's switchgear (below).
  const frame = (at, right, w, h, o) => {
    const out = cross(right, Y);
    bezel(c.rib, (u, v, depth) => add(add(add(at, right, u), Y, v), out, depth), w / 2, h / 2, o);
  };
  frame([port, 1.38, DOOR['d-comms'].at[2]], Z, 0.46, 0.8, { wide: 0.035, high: 0.034, floor: 0.004 });
  frame([mid[0], 1.5, mid[1]], unit([bend[2][0] - bend[1][0], 0, bend[2][1] - bend[1][1]]), 0.9, 0.38, { wide: 0.032, high: 0.036, floor: 0.004 });
  // The small wall console near the hold (29): a box, its purple screen and keys.
  const box = { z: HALL_FROM + 0.75, y: 1.36 };
  cube(c.console, 0.07, 0.26, 0.3, port - 0.035, box.y, box.z, ['+u']);
  cube(c.rib, 0.09, 0.03, 0.32, port - 0.045, box.y - 0.145, box.z);
  paste(g, sheets.glow, 'tiny', [port - 0.071, box.y + 0.03, box.z], [0, 0, 1], Y, 0.2, 0.15);
  paste(g, sheets.glow, 'keys2', [port - 0.071, box.y - 0.085, box.z], [0, 0, 1], Y, 0.22, 0.05);
  // Beside the comms room's doorway, its panel; switchgear along the dogleg's starboard wall.
  cube(c.console, 0.05, 0.3, 0.16, stbd + 0.025, 1.3, PASS.z[0] - 0.24, ['-u']);
  paste(g, sheets.glow, 'redout', [stbd + 0.052, 1.36, PASS.z[0] - 0.24], [0, 0, -1], Y, 0.13, 0.06);
  paste(g, sheets.glow, 'keys', [stbd + 0.052, 1.24, PASS.z[0] - 0.24], [0, 0, -1], Y, 0.12, 0.09);
  const sb = offsetPath(HALL_PATH, -HALL.half);
  const sdir = unit([sb[2][0] - sb[1][0], 0, sb[2][1] - sb[1][1]]);
  const smid = [(sb[1][0] + sb[2][0]) / 2, (sb[1][1] + sb[2][1]) / 2];
  paste(pl, sheets.plate, 'gear2', [smid[0] + 0.006, 1.35, smid[1] - 0.006], sdir.map((v) => -v), Y, 1.0, 0.8);
  frame([smid[0], 1.35, smid[1]], sdir.map((v) => -v), 1.0, 0.8, { wide: 0.03, high: 0.03, floor: 0.004, round: 0.012 });
}

// The communications room, into the heaps `m`.
function buildComms(m, g, pl, sheets) {
  const [x0, x1] = COMMS.x;
  const [z0, z1] = COMMS.z;
  const roof = COMMS.roof;
  // The corner the corridor's dogleg cuts off, on the line of its starboard wall.
  const sb = offsetPath(HALL_PATH, -HALL.half);
  const cut = sb[1][0] + sb[1][1];
  const ne = [[x1, cut - x1], [cut - z1, z1]];
  // Deck, ceiling and walls.
  for (const [into, y, facing] of [[m.deck, 0, Y], [m.ceiling, roof, [0, -1, 0]]]) {
    quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, ne[0][1]], [x0, y, ne[0][1]]], facing);
    poly(into, [[x0, y, ne[0][1]], [x1, y, ne[0][1]], [ne[1][0], y, z1], [x0, y, z1]], facing);
  }
  wall(m.wall, [x0, z0], [x0, z1], 0, roof, X);
  wall(m.wall, [x0, z0], [x1, z0], 0, roof, Z);
  wall(m.wall, [x0, z1], ne[1], 0, roof, [0, 0, -1]);
  wall(m.wall, ne[0], ne[1], 0, roof, [-1, 0, -1]);
  wall(m.wall, [x1, z0], [x1, PASS.z[0]], 0, roof, [-1, 0, 0]);
  wall(m.wall, [x1, PASS.z[1]], ne[0], 0, roof, [-1, 0, 0]);
  wall(m.wall, [x1, PASS.z[0]], [x1, PASS.z[1]], PASS.high, roof, [-1, 0, 0]);
  // The doorway through to the corridor: its passage and its lining.
  quad(m.deck, [[PASS.x[0], 0, PASS.z[0]], [PASS.x[1], 0, PASS.z[0]], [PASS.x[1], 0, PASS.z[1]], [PASS.x[0], 0, PASS.z[1]]], Y);
  quad(m.ceiling, [[PASS.x[0], PASS.high, PASS.z[0]], [PASS.x[1], PASS.high, PASS.z[0]], [PASS.x[1], PASS.high, PASS.z[1]], [PASS.x[0], PASS.high, PASS.z[1]]], [0, -1, 0]);
  wall(m.rib, [PASS.x[0], PASS.z[0]], [PASS.x[1], PASS.z[0]], 0, PASS.high, Z);
  wall(m.rib, [PASS.x[0], PASS.z[1]], [PASS.x[1], PASS.z[1]], 0, PASS.high, [0, 0, -1]);
  plainDoor(m, PASS.x[0], PASS.x[1], PASS.z[0], PASS.z[1], PASS.high);
  cube(m.hazard, PASS.x[1] - PASS.x[0], 0.006, 0.08, (PASS.x[0] + PASS.x[1]) / 2, 0.003, DOOR['d-comms'].at[2], ['-v']);
  // The rust service channel runs down the aisle. The strip stays flush at the hatch.
  for (const [z, width] of [[4.06, 0.32], [4.79, 0.32], [5.52, 0.32]]) {
    cube(m.rust, width + 0.055, 0.009, 0.7, -0.92, 0.0045, z, ['-v']);
    paste(pl, sheets.plate, 'grille', [-0.92, 0.009, z], X, [0, 0, -1], width - 0.032, 0.66);
  }
  for (const z of [3.9, 4.66, 5.43]) {
    paste(pl, sheets.plate, 'floorA', [-1.61, 0.003, z], X, [0, 0, -1], 0.91, 0.72);
  }
  // Raised switchgear trays and a bracketed coolant run across the aft ceiling.
  for (const [x, name] of [[-1.82, 'gear1'], [-1.27, 'gear2'], [-0.71, 'gear1']]) {
    cube(m.gunmetal, 0.49, 0.065, 1.26, x, roof - 0.035, 4.07, ['+v']);
    paste(pl, sheets.plate, name, [x, roof - 0.069, 4.07], X, Z, 0.41, 1.16);
    for (const edge of [-1, 1]) cube(m.rib, 0.03, 0.024, 1.34, x + edge * 0.24, roof - 0.068, 4.07);
  }
  for (const [y, z, radius, material] of [[2.235, 3.52, 0.09, m.pipe], [2.14, 3.47, 0.024, m.gunmetal], [2.095, 3.42, 0.022, m.pipe]]) {
    rod(material, [x0 + 0.04, y, z], [x1 - 0.05, y, z], radius, 10);
  }
  for (const x of [-1.9, -1.35, -0.8]) {
    cube(m.rust, 0.1, 0.19, 0.27, x, 2.305, 3.46, ['+v']);
    rod(m.gunmetal, [x - 0.032, 2.235, 3.52], [x + 0.032, 2.235, 3.52], 0.102, 10);
  }
  barLamp(m, [-1.10, roof - 0.133, 4.87], Z, 0.46, 0.09);
  // Backplane trays hold replaceable radio cards. The lower panel slopes over the keyboard.
  const [dx0, dx1] = DESK.x;
  const dmid = (dx0 + dx1) / 2;
  const dw = dx1 - dx0;
  const deck = DESK.z[1];
  for (const [x, width, name] of [[-1.83, 0.55, 'gear2'], [-1.17, 0.70, 'gear1'], [-0.59, 0.38, 'gear2']]) {
    cube(m.gunmetal, width, 0.51, 0.064, x, 1.66, z0 + 0.031, ['-w']);
    paste(pl, sheets.plate, name, [x, 1.66, z0 + 0.065], X, Y, width - 0.04, 0.44);
    switches(m.chrome, m.gunmetal, name === 'gear1' ? 211 : 241, [512, 320], [x, 1.66, z0 + 0.068], X, Y, width - 0.04, 0.44);
    cube(m.rib, width + 0.016, 0.028, 0.045, x, 1.937, z0 + 0.047);
  }
  cube(m.gunmetal, dw, 0.075, deck - z0, dmid, DESK.top - 0.038, (z0 + deck) / 2, ['-w']);
  for (const x of [dx0 + 0.16, dx1 - 0.13]) {
    cube(m.panel, 0.23, DESK.top - 0.07, deck - z0 - 0.06, x, (DESK.top - 0.07) / 2, (z0 + deck) / 2, ['-v', '-w']);
    paste(pl, sheets.plate, 'sidePlate', [x, 0.32, deck - 0.027], X, Y, 0.19, 0.52);
    cube(m.rib, 0.245, 0.045, deck - z0 - 0.035, x, 0.025, (z0 + deck) / 2, ['-v']);
  }
  const rake = 0.63;
  const up = [0, Math.cos(rake), -Math.sin(rake)];
  const out = cross(X, up);
  const board = [dmid + 0.27, DESK.top + 0.24, z0 + 0.23];
  block(m.gunmetal, board, [X, up, out], [0.49, 0.305, 0.049]);
  const boardFace = add(board, out, 0.051);
  block(m.rib, add(boardFace, X, -0.07), [X, up, out], [0.31, 0.22, 0.014]);
  paste(g, sheets.glow, 'big', add(add(boardFace, X, -0.07), out, 0.016), X, up, 0.57, 0.38);
  paste(pl, sheets.plate, 'sw1', add(boardFace, X, 0.366), X, up, 0.18, 0.45);
  paste(g, sheets.glow, 'keys2', add(add(boardFace, X, -0.07), up, -0.239), X, up, 0.54, 0.031);
  const relay = [-1.95, 1.09, z0 + 0.25];
  const relayUp = unit([0, 1, -0.12]);
  const relayRight = unit([0.9, 0, -0.43]);
  const relayNormal = unit(cross(relayRight, relayUp));
  const trueUp = cross(relayNormal, relayRight);
  const mast = add(relay, relayNormal, -0.095);
  rod(m.pipe, [mast[0], DESK.top, mast[2]], [mast[0], 1.36, mast[2]], 0.037, 8);
  for (const [d, name] of [[0, 'sch1'], [0.26, 'grid']]) {
    const panel = add(relay, trueUp, d);
    block(m.gunmetal, panel, [relayRight, trueUp, relayNormal], [0.145, 0.122, 0.042]);
    block(m.pipe, add(panel, relayNormal, -0.055), [relayRight, trueUp, relayNormal], [0.045, 0.032, 0.046]);
    paste(g, sheets.glow, name, add(panel, relayNormal, 0.044), relayRight, trueUp, 0.254, 0.183);
    paste(g, sheets.glow, 'keys2', add(add(panel, trueUp, -0.104), relayNormal, 0.045), relayRight, trueUp, 0.23, 0.02);
  }
  paste(g, sheets.glow, 'keys2', [dmid, DESK.top + 0.002, deck - 0.06], X, [0, 0, -1], 0.56, 0.085);
  cube(m.console, 0.41, 0.17, 0.046, dmid + 0.16, 0.654, deck - 0.025, ['-w']);
  paste(pl, sheets.plate, 'sw3', [dmid + 0.16, 0.654, deck], X, Y, 0.37, 0.14);
  paste(pl, sheets.plate, 'gear2', [x0 + 0.005, 1.64, 4.03], [0, 0, -1], Y, 0.97, 0.41);
  switches(m.chrome, m.gunmetal, 241, [512, 320], [x0 + 0.008, 1.64, 4.03], [0, 0, -1], Y, 0.97, 0.41);
  bezel(m.gunmetal, (u, v, depth) => [x0 + depth, 1.64 + v, 4.03 - u], 0.485, 0.205, { wide: 0.03, high: 0.034, floor: 0.004, round: 0.012 });

  // The outboard relay stack faces the passage. The forward station sits separately under it.
  const [cx0, cx1] = COUNTER.x;
  const [cz0, cz1] = COUNTER.z;
  const cz = (cz0 + cz1) / 2;
  cube(m.panel, cx1 - cx0, COUNTER.top, cz1 - cz0, (cx0 + cx1) / 2, COUNTER.top / 2, cz, ['-u', '-v']);
  cube(m.gunmetal, cx1 - cx0 + 0.03, 0.036, cz1 - cz0 + 0.03, (cx0 + cx1) / 2 + 0.015, COUNTER.top + 0.015, cz, ['-u']);
  paste(pl, sheets.plate, 'sidePlate', [cx1 + 0.002, 0.46, cz], [0, 0, -1], Y, 0.84, 0.62);
  for (const [y, name] of [[1.18, 'sch3'], [1.60, 'scope']]) {
    cube(m.rib, 0.12, 0.39, 0.63, x0 + 0.06, y, cz, ['-u']);
    paste(g, sheets.glow, name, [x0 + 0.122, y + 0.015, cz], [0, 0, -1], Y, 0.55, 0.30);
    paste(g, sheets.glow, 'keys2', [x0 + 0.124, y - 0.163, cz], [0, 0, -1], Y, 0.52, 0.036);
  }
  for (const end of [-1, 1]) rod(m.pipe, [x0 + 0.096, 0.87, cz + end * 0.34], [x0 + 0.096, 1.83, cz + end * 0.34], 0.026, 8);

  const [fx0, fx1] = FLAT.x;
  const fmid = (fx0 + fx1) / 2;
  const fz = (FLAT.z[0] + FLAT.z[1]) / 2;
  cube(m.panel, fx1 - fx0, FLAT.top, FLAT.z[1] - FLAT.z[0], fmid, FLAT.top / 2, fz, ['+w', '-v']);
  cube(m.gunmetal, fx1 - fx0 + 0.02, 0.03, FLAT.z[1] - FLAT.z[0] + 0.02, fmid, FLAT.top + 0.015, fz, ['+w']);
  paste(pl, sheets.plate, 'sw2', [fmid, 0.45, FLAT.z[0] - 0.002], [-1, 0, 0], Y, fx1 - fx0 - 0.08, 0.54);
  const fup = unit([0, 0.45, 1]);
  const fOut = cross([-1, 0, 0], fup);
  const ft = [fmid, FLAT.top + 0.10, fz];
  block(m.rib, ft, [[-1, 0, 0], fup, fOut], [0.30, 0.14, 0.025]);
  paste(g, sheets.glow, 'flat1', add(ft, fOut, 0.026), [-1, 0, 0], fup, 0.52, 0.22);
  cube(m.rib, 0.61, 0.44, 0.07, fmid, 1.48, z1 - 0.035, ['+w']);
  paste(g, sheets.glow, 'flat2', [fmid, 1.50, z1 - 0.072], [-1, 0, 0], Y, 0.53, 0.32);
  paste(g, sheets.glow, 'keys2', [fmid, 1.298, z1 - 0.073], [-1, 0, 0], Y, 0.52, 0.04);
  chair(m, CHAIR, [0, 0, -1], 1.10);
}

// The cockpit's shell: deck, walls round the glazed band, ceiling and coves, into `b`.
function buildShell(b, pl, sheets) {
  const down = [0, -1, 0];
  // The deck: from the doorway's ring to the bow, its corners cut; a dark grating down the middle.
  quad(b.deck, [[-HALL.half, 0, HALL_TO], [HALL.half, 0, HALL_TO], [HALL.half, 0, REAR], [-HALL.half, 0, REAR]], Y);
  quad(b.deck, [[-HALF, 0, REAR], [HALF, 0, REAR], [HALF, 0, BOW.z], [-HALF, 0, BOW.z]], Y);
  poly(b.deck, [[-HALF, 0, BOW.z], [HALF, 0, BOW.z], [BOW.x, 0, FRONT], [-BOW.x, 0, FRONT]], Y);
  const trays = [[-0.61, REAR + 0.16, PED_Z[0] - 0.63, 0.32], [0.63, REAR + 0.29, PED_Z[0] - 0.45, 0.35], [-0.65, 9.74, 10.58, 0.25], [0.65, 9.79, 10.53, 0.25]];
  paste(pl, sheets.plate, 'floorA', [0, 0.005, (REAR + PED_Z[0]) / 2], X, [0, 0, -1], 0.54, PED_Z[0] - REAR - 0.16);
  for (const [x, z0, z1, width] of trays) {
    const z = (z0 + z1) / 2;
    cube(b.rib, width + 0.05, 0.007, z1 - z0 + 0.035, x, 0.0035, z, ['-v']);
    paste(pl, sheets.plate, 'grille', [x, 0.007, z], X, [0, 0, -1], width, z1 - z0);
  }
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [[REAR + 0.02, 8.28], [8.3, 9.42], [9.44, 10.66]]) {
      for (let col = 0; col < 2; col += 1) {
        const x = side * (0.62 + col * 0.75);
        paste(pl, sheets.plate, (col === 0 && z0 > 9 ? 'floorB' : 'floorA'), [x, 0.003, (z0 + z1) / 2], X, [0, 0, -1], 0.725, z1 - z0);
      }
    }
  }
  // The side walls round their windows.
  for (const side of [-1, 1]) {
    const x = side * HALF;
    const inward = [-side, 0, 0];
    wall(b.wall, [x, REAR], [x, BOW.z], 0, SILL, inward);
    wall(b.wall, [x, REAR], [x, BOW.z], HEAD, COVE.y, inward);
    wall(b.wall, [x, REAR], [x, SIDE_GLASS[0]], SILL, HEAD, inward);
    wall(b.wall, [x, SIDE_GLASS[1]], [x, BOW.z], SILL, HEAD, inward);
    for (const [z0, z1] of [[8.56, 9.28], [9.30, 10.07], [10.09, 10.63]]) {
      const z = (z0 + z1) / 2;
      cube(b.gunmetal, 0.045, 0.38, z1 - z0, x - side * 0.024, 0.58, z, [side > 0 ? '+u' : '-u']);
      paste(pl, sheets.plate, 'sidePlate', [x - side * 0.048, 0.58, z], [0, 0, side], Y, z1 - z0 - 0.045, 0.34);
    }
    // The cut corner: below the sill, over the header up to the cove, and either side of its glass.
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const cin = [-side, 0, -1];
    wall(b.wall, ca, cb, 0, SILL, cin);
    quad(b.wall, [[ca[0], HEAD, ca[1]], [cb[0], HEAD, cb[1]], [cb[0], roofAt(BOW.x), cb[1]], [ca[0], COVE.y, ca[1]]], cin);
    const along = (k) => [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k];
    const inset = CORNER_INSET / Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    wall(b.wall, ca, along(inset), SILL, HEAD, cin);
    wall(b.wall, along(1 - inset), cb, SILL, HEAD, cin);
    // The rear wall either side of the doorway's collar.
    const jamb = CUT.half - 0.036;
    quad(b.wall, [[side * jamb, 0, REAR], [x, 0, REAR], [x, COVE.y, REAR], [side * jamb, roofAt(jamb), REAR]], Z);
    bar(b.rib, [side * jamb, 0, REAR], [side * jamb, roofAt(jamb), REAR], 0.09, 0.035, Z);
  }
  // The front wall under the sill, over the header and either side of the glass.
  wall(b.wall, [-BOW.x, FRONT], [BOW.x, FRONT], 0, SILL, [0, 0, -1]);
  poly(b.wall, [[-BOW.x, HEAD, FRONT], [BOW.x, HEAD, FRONT], [BOW.x, roofAt(BOW.x), FRONT], [COVE.x, ROOF, FRONT], [-COVE.x, ROOF, FRONT], [-BOW.x, roofAt(BOW.x), FRONT]], [0, 0, -1]);
  for (const side of [-1, 1]) wall(b.wall, [side * FRONT_GLASS, FRONT], [side * BOW.x, FRONT], SILL, HEAD, [0, 0, -1]);
  // The ceiling: flat in the middle, a cove down to each side wall, cut round the bow's corners.
  quad(b.ceiling, [[-COVE.x, ROOF, REAR], [COVE.x, ROOF, REAR], [COVE.x, ROOF, FRONT], [-COVE.x, ROOF, FRONT]], down);
  for (const side of [-1, 1]) {
    const cove = unit([-side * (ROOF - COVE.y), -(HALF - COVE.x), 0]);
    quad(b.panel, [[side * COVE.x, ROOF, REAR], [side * HALF, COVE.y, REAR], [side * HALF, COVE.y, BOW.z], [side * COVE.x, ROOF, BOW.z]], cove);
    poly(b.panel, [[side * COVE.x, ROOF, BOW.z], [side * HALF, COVE.y, BOW.z], [side * BOW.x, roofAt(BOW.x), FRONT], [side * COVE.x, ROOF, FRONT]], cove);
    // Dark grilles in the cove, ribs across it, and the seam where it meets the roof.
    const slope = unit([side * (HALF - COVE.x), -(ROOF - COVE.y), 0]);
    const coveMid = [side * (COVE.x + HALF) / 2, (ROOF + COVE.y) / 2];
    const coveLong = Math.hypot(HALF - COVE.x, ROOF - COVE.y);
    for (const [z0, z1] of [[REAR + 0.25, 8.4], [8.7, 10.3]]) {
      paste(pl, sheets.plate, 'grille', [coveMid[0], coveMid[1], (z0 + z1) / 2], [0, 0, side], slope.map((v) => -v), z1 - z0, coveLong * 0.6, 0.004);
    }
    for (const z of [REAR + 0.1, 8.55, 10.45]) bar(b.rib, [side * COVE.x, ROOF, z], [side * HALF, COVE.y, z], 0.08, 0.04, cove);
    rod(b.rib, [side * COVE.x, ROOF - 0.012, REAR], [side * COVE.x, ROOF - 0.012, FRONT], 0.02, 6);
  }
  // A central equipment trunk and a vented service cover break up the ceiling.
  const length = FRONT - REAR - 0.33;
  const midZ = REAR + 0.1 + length / 2;
  cube(b.gunmetal, 1.12, 0.055, length, 0, ROOF - 0.028, midZ, ['+v']);
  for (const x of [-0.55, 0.55]) cube(b.rib, 0.055, 0.09, length, x, ROOF - 0.045, midZ, ['+v']);
  for (const [i, z] of [7.78, 8.62, 9.48, 10.35].entries()) {
    paste(pl, sheets.plate, i % 2 ? 'sidePlate' : 'grille', [-0.25, ROOF - 0.056, z], X, Z, 0.46, 0.74);
    paste(pl, sheets.plate, 'floorA', [0.25, ROOF - 0.056, z], X, Z, 0.46, 0.74);
    cube(b.rib, 1.03, 0.014, 0.025, 0, ROOF - 0.06, z - 0.39, ['+v']);
  }
}

// The glazed band: the panes, open to what lies outside, and the frames round them, into `b`; the
// panes into `panes`.
function buildGlass(b, zone, panes, shades) {
  const glassMaterial = basic('#BFE3F2', { opacity: 0.1, side: THREE.DoubleSide, fog: false });
  const shadeMaterial = basic('#0B1014', { fog: false });
  const pane = (name, corners, facing) => {
    const into = bin();
    quad(into, corners, facing);
    const made = mesh(zone, into, glassMaterial, `ebonhawk-window-${name}`);
    made.userData.outside = 'window';
    panes.push(made);
    // The same glass, dark, shown in its place while the windows are put away.
    const shade = mesh(zone, into, shadeMaterial, `ebonhawk-window-${name}-shade`);
    shade.visible = false;
    shades.push(shade);
  };
  const back = [0, 0, -1];
  pane('front', [[FRONT_GLASS, SILL, FRONT], [-FRONT_GLASS, SILL, FRONT], [-FRONT_GLASS, HEAD, FRONT], [FRONT_GLASS, HEAD, FRONT]], back);
  for (const side of [-1, 1]) {
    const tag = side > 0 ? 'port' : 'starboard';
    const x = side * HALF;
    pane(`side-${tag}`, [[x, SILL, SIDE_GLASS[0]], [x, SILL, SIDE_GLASS[1]], [x, HEAD, SIDE_GLASS[1]], [x, HEAD, SIDE_GLASS[0]]], [-side, 0, 0]);
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const inset = CORNER_INSET / Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    const along = (k) => [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k];
    const [p0, p1] = [along(inset), along(1 - inset)];
    pane(`corner-${tag}`, [[p0[0], SILL, p0[1]], [p1[0], SILL, p1[1]], [p1[0], HEAD, p1[1]], [p0[0], HEAD, p0[1]]], [-side, 0, -1]);
  }
  // The frame (22): a sill ledge and a header beam round the whole band; the corner pillars; the
  // front window's transom and its four struts; the side windows' end posts.
  const framed = (a, end, normal, wide = 0.11, deep = 0.11) => {
    bar(b.console, a, end, wide + 0.038, 0.024, normal);
    roundBar(b.panel, add(a, normal, 0.012), add(end, normal, 0.012), wide, deep, normal, Math.min(wide, deep) * 0.32);
    bar(b.gunmetal, add(a, normal, deep * 0.5 + 0.017), add(end, normal, deep * 0.5 + 0.017), wide * 0.63, 0.014, normal);
  };
  const fz = FRONT - 0.001;
  framed([-FRONT_GLASS, SILL, fz], [FRONT_GLASS, SILL, fz], back, 0.11, 0.20);
  framed([-FRONT_GLASS, HEAD, fz], [FRONT_GLASS, HEAD, fz], back, 0.075, 0.18);
  framed([-TRANSOM.x, TRANSOM.y, fz], [TRANSOM.x, TRANSOM.y, fz], back, 0.095, 0.085);
  for (const side of [-1, 1]) {
    const stem = [side * TRANSOM.x, TRANSOM.y, fz];
    framed(stem, [side * TRANSOM.top, HEAD, fz], back, 0.09, 0.08);
    framed(stem, [side * FRONT_GLASS, SILL, fz], back, 0.09, 0.08);
    const x = side * HALF;
    const inward = [-side, 0, 0];
    for (const y of [SILL, HEAD]) framed([x, y, SIDE_GLASS[0] - 0.04], [x, y, SIDE_GLASS[1] + 0.04], inward, 0.095, 0.11);
    for (const z of [SIDE_GLASS[0], SIDE_GLASS[1]]) framed([x, SILL - 0.04, z], [x, HEAD + 0.04, z], inward, 0.12, 0.12);
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const cin = unit([-side, 0, -1]);
    for (const y of [SILL, HEAD]) framed([ca[0], y, ca[1]], [cb[0], y, cb[1]], cin, 0.11, 0.125);
    for (const [px, pz] of [ca, cb]) framed([px, SILL - 0.04, pz], [px, HEAD + 0.04, pz], cin, 0.17, 0.12);
    framed([ca[0] - side * 0.09, HEAD - 0.07, ca[1] + 0.09],
      [cb[0] + side * 0.09, SILL + 0.34, cb[1] - 0.09], cin, 0.074, 0.074);
  }
  // The trim inside the glass along the sill: a dark ledge the consoles stand under.
  for (const side of [-1, 1]) cube(b.console, 0.04, 0.03, SIDE_GLASS[1] - SIDE_GLASS[0], side * (HALF - 0.02), SILL - 0.05, (SIDE_GLASS[0] + SIDE_GLASS[1]) / 2, [side > 0 ? '+u' : '-u']);
}

// The wrap-round console, the pedestal, the overhead console and the levers, into `b`.
function buildConsoles(b, g, pl, zone, sheets) {
  softSweep(b.gunmetal, CON_PATH, CON_PROFILE.slice(3), 0.03);
  softSweep(b.console, CON_PATH, CON_PROFILE.slice(0, 4), 0.02);
  // The lip along the top of the upright front, and a lit seam under the raked face.
  const lip = offsetPath(CON_PATH, 0.015);
  for (let i = 0; i < lip.length - 1; i += 1) rod(b.rib, [lip[i][0], 0.48, lip[i][1]], [lip[i + 1][0], 0.48, lip[i + 1][1]], 0.018, 6);
  const seam = offsetPath(CON_PATH, -0.004);
  for (let i = 0; i < seam.length - 1; i += 1) {
    const [a, c] = [seam[i], seam[i + 1]];
    const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (long < 0.3) continue;
    const t = unit([c[0] - a[0], 0, c[1] - a[1]]);
    const n = portward(a, c);
    const mid = [(a[0] + c[0]) / 2, 0.46, (a[1] + c[1]) / 2];
    block(b.blue, mid, [t, Y, [n[0], 0, n[1]]], [long / 2 - 0.12, 0.006, 0.003]);
  }
  // On the raked face: a run's position along it, `s` metres from its start, and the face there.
  const runs = CON_PATH.slice(0, -1).map((a, i) => {
    const c = CON_PATH[i + 1];
    const t = unit([c[0] - a[0], 0, c[1] - a[1]]);
    const n = portward(a, c);
    return { a, t, n: [n[0], 0, n[1]] };
  });
  const rakeUp = (run) => unit(add(scale(run.n, RAKE[1][0] - RAKE[0][0]), Y, RAKE[1][1] - RAKE[0][1]));
  const onRake = (run, s, k) => {
    const [d, y] = [RAKE[0][0] + (RAKE[1][0] - RAKE[0][0]) * k, RAKE[0][1] + (RAKE[1][1] - RAKE[0][1]) * k];
    return add(add([run.a[0], y, run.a[1]], run.t, s), run.n, d);
  };
  const onTop = (run, s, d) => add(add([run.a[0], CON.top, run.a[1]], run.t, s), run.n, d);
  const front = runs[2];
  const xAt = (x) => front.a[0] - x;
  // Armoured instruments stand out from the raked apron. The two moving instruments
  // share the same bezel and optical surface as the fixed ones.
  const pod = (run, distance, width, name, height = 0.27) => {
    const up = rakeUp(run);
    const out = cross(run.t, up);
    const center = onRake(run, distance, 0.52);
    const point = (u, v, depth) => add(add(add(center, run.t, u), up, v), out, depth);
    bezel(b.panel, point, width / 2 + 0.003, height / 2 + 0.003, { wide: 0.05, high: 0.054, foot: -0.035, floor: 0.036, ease: 0.012, round: 0.012 });
    quad(b.console, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => point(u * (width / 2 + 0.006), v * (height / 2 + 0.006), 0.039)), out);
    if (name) paste(g, sheets.glow, name, add(center, out, 0.042), run.t, up, width, height);
    for (const side of [-1, 1]) {
      block(b.chrome, point(side * (width / 2 + 0.028), 0.02, 0.054), [run.t, up, out], [0.007, 0.012, 0.005]);
    }
    return add(center, out, 0.044);
  };
  for (const x of [1.34, -1.34]) pod(front, xAt(x), 0.36, x > 0 ? 'sch2' : 'bars');
  for (const i of [0, 4]) for (const [j, d] of [0.17, 0.46, 0.76].entries()) {
    pod(runs[i], d, 0.19, ['sch3', 'violet1', 'lines2'][j], 0.2);
  }
  for (const i of [1, 3]) {
    const run = runs[i];
    pod(run, 0.24, 0.29, 'grid', 0.2);
    paste(g, sheets.glow, 'keys2', onTop(run, 0.25, 0.39), run.t, run.n, 0.34, 0.08);
  }
  const view = { now: { phase: 'docked' }, sessions: [], empty: false };
  const sessionsAt = pod(front, xAt(0.78), 0.39);
  const display = part(zone, 'ebonhawk-display', ...sessionsAt);
  const sessions = face(display, 0.39, 0.27, (pen, w, h) => drawSessions(pen, w, h, view), [0, 0, 0], front.t, rakeUp(front));
  hitBox(display, '', 0.41, 0.26, 0.055, 0, 0, 0);
  const flightAt = pod(front, xAt(-0.78), 0.39);
  const flight = face(zone, 0.39, 0.27, (pen, w, h) => drawFlight(pen, w, h, view), flightAt, front.t, rakeUp(front));
  for (const x of [1.34, 0.78, -0.78, -1.34]) {
    paste(g, sheets.glow, 'keys2', onTop(front, xAt(x), 0.47), front.t, front.n, 0.39, 0.075);
    paste(pl, sheets.plate, 'gear2', [x, 0.31, CON.z[0] + 0.093], front.t, Y, 0.46, 0.23);
  }
  for (const run of [runs[0], runs[1], runs[3], runs[4]]) {
    const center = add(add([run.a[0], 0.32, run.a[1]], run.t, 0.28), run.n, 0.093);
    paste(pl, sheets.plate, 'sw2', center, run.t, Y, 0.44, 0.2);
  }
  // Lamps along the top toward the glass, few and dim at the pilot's outboard end.
  const heaps = [b.amber, b.lampGreen, b.red, b.blinkA, b.blinkB, b.blue];
  for (let i = 0; i < 30; i += 1) {
    const x = 1.65 - i * 0.115;
    if (Math.abs(x) < 0.4) continue;
    const k = hash(i * 7 + 3);
    const into = x > 1.0 ? (k > 0.7 ? b.amber : b.rib) : heaps[Math.floor(k * heaps.length)];
    block(into, onTop(front, xAt(x), 0.5), [front.t, Y, front.n], [0.02, 0.006, 0.014]);
  }
  for (const run of [runs[0], runs[4]]) for (let i = 0; i < 7; i += 1) block(heaps[Math.floor(hash(i * 5 + run.a[0]) * heaps.length)], onTop(run, 0.15 + i * 0.13, 0.42), [run.t, Y, run.n], [0.018, 0.006, 0.012]);
  block(b.caution, onTop(front, xAt(0.95), 0.36), [front.t, Y, front.n], [0.035, 0.008, 0.02]);
  // Switch panels lying in the top toward the glass.
  for (const [x, name] of [[1.15, 'sw2'], [0.62, 'sw1'], [-0.62, 'sw2'], [-1.15, 'sw1']]) paste(pl, sheets.plate, name, onTop(front, xAt(x), 0.52), front.t, front.n, 0.42, 0.2, 0.002);

  // ---- The pedestal ----
  const [pz0, pz1] = PED_Z;
  const th = TOWER.half;
  const tower = [[TOWER.z[0], 0], [TOWER.z[1], 0], [TOWER.z[1], TOWER.high - 0.08], [TOWER.z[1] - 0.08, TOWER.high], [pz0 + 0.1, TOWER.high], [pz0, TOWER.high - 0.1]];
  prism(b.panel, tower, ([z, y], x) => [x, y, z], th, 0.022);
  const capZ = (pz0 + 0.1 + TOWER.z[1] - 0.08) / 2;
  for (const side of [-1, 1]) {
    cube(b.rib, 0.225, 0.021, 0.43, side * 0.125, TOWER.high + 0.01, capZ, ['-v']);
    paste(side > 0 ? g : pl, side > 0 ? sheets.glow : sheets.plate, side > 0 ? 'lines1' : 'sw2',
      [side * 0.125, TOWER.high + 0.022, capZ], X, [0, 0, -1], 0.19, 0.37);
    rod(b.gunmetal, [side * (th - 0.014), TOWER.high + 0.008, pz0 + 0.11],
      [side * (th - 0.014), TOWER.high + 0.008, TOWER.z[1] - 0.10], 0.009, 6);
  }
  // Three amber bars across its back (19), a grille under them, panels down its sides.
  cube(b.console, 0.31, 0.20, 0.022, 0, 0.67, pz0 - 0.012, ['+w']);
  for (let k = 0; k < 3; k += 1) cube(b.amber, 0.21, 0.021, 0.01, 0, 0.62 + k * 0.052, pz0 - 0.025);
  for (const side of [-1, 1]) {
    bar(b.rib, [side * (th - 0.018), 0.14, pz0], [side * (th - 0.018), TOWER.high - 0.12, pz0], 0.033, 0.032, [0, 0, -1]);
    rod(b.gunmetal, [side * 0.16, 0.045, pz0 - 0.34], [side * 0.16, 0.045, pz0], 0.041, 8);
  }
  paste(pl, sheets.plate, 'grille', [0, 0.33, pz0 - 0.002], [-1, 0, 0], Y, 0.38, 0.37, 0.001);
  for (const side of [-1, 1]) {
    paste(pl, sheets.plate, side > 0 ? 'ped1' : 'ped2', [side * (th + 0.002), 0.65, (TOWER.z[0] + TOWER.z[1]) / 2], [0, 0, -side], Y, TOWER.z[1] - TOWER.z[0] - 0.12, 0.46);
    cube(b.rib, 0.012, 0.04, TOWER.z[1] - TOWER.z[0], side * (th + 0.006), 0.2, (TOWER.z[0] + TOWER.z[1]) / 2);
  }
  // Its nose on to the console: low at the tower, raked up toward the glass, screens on the rake
  // facing the seats.
  const nh = NOSE.half;
  const noseZ = [TOWER.z[1], pz1];
  const nose = [[noseZ[0], 0], [noseZ[1], 0], [noseZ[1], NOSE.high], [noseZ[0], NOSE.low]];
  prism(b.console, nose, ([z, y], x) => [x, y, z], nh, 0.016);
  const noseUp = unit([0, NOSE.high - NOSE.low, noseZ[1] - noseZ[0]]);
  const noseOut = [0, noseUp[2], -noseUp[1]];
  const noseMid = [0, (NOSE.low + NOSE.high) / 2, (noseZ[0] + noseZ[1]) / 2];
  const noseLong = Math.hypot(NOSE.high - NOSE.low, noseZ[1] - noseZ[0]);
  for (const side of [-1, 1]) paste(g, sheets.glow, side > 0 ? 'lines1' : 'sch1', add(noseMid, X, side * 0.11), [-1, 0, 0], noseUp, 0.2, noseLong * 0.7, 0.004);
  bar(b.console, add([0, NOSE.low, noseZ[0]], noseUp, 0.02), add([0, NOSE.high, noseZ[1]], noseUp, -0.04), 0.02, 0.012, noseOut.map((v) => -v));
  paste(g, sheets.glow, 'keys2', [0, TOWER.high - 0.04, TOWER.z[1] - 0.012], [-1, 0, 0], Y, 0.3, 0.05, 0.001);

  // ---- The overhead console over the front window (22) ----
  const over = { half: 0.6, z: [10.95, 11.35], low: 2.12 };
  const overUp = unit([0, ROOF - over.low, 0.12]);
  prism(b.console, [[over.z[0], over.low], [over.z[1], over.low], [over.z[1], ROOF], [over.z[0] + 0.12, ROOF]], ([z, y], x) => [x, y, z], over.half, 0.016);
  const overMid = [0, (over.low + ROOF) / 2, over.z[0] + 0.06];
  for (const side of [-1, 1]) paste(g, sheets.glow, side > 0 ? 'over1' : 'over2', add(overMid, X, side * 0.29), [-1, 0, 0], overUp, 0.52, 0.2, 0.004);
  bar(b.rib, [-over.half - 0.02, over.low, over.z[0]], [over.half + 0.02, over.low, over.z[0]], 0.03, 0.03, [0, 0, 1]);

  // ---- The hyperdrive levers, on the pilot's console by the pedestal ----
  const levers = part(zone, 'ebonhawk-levers', ...PIVOT);
  const metal = bin();
  const handle = bin();
  const tip = bin();
  for (const side of [-1, 1]) {
    const x = side * LEVER.apart;
    rod(metal, [x, 0, 0], [x, LEVER.long - 0.06, 0], 0.008, 8);
    grip(handle, [x, LEVER.long - 0.07, 0], [x, LEVER.long - 0.002, 0], 0.016);
    grip(tip, [x, LEVER.long - 0.012, 0], [x, LEVER.long + 0.006, 0], 0.0163);
    cube(metal, 0.022, 0.03, 0.03, x, 0.015, 0);
  }
  rod(metal, [-LEVER.apart, LEVER.long - 0.1, 0], [LEVER.apart, LEVER.long - 0.1, 0], 0.007, 8);
  const s = surfaces();
  mesh(levers, metal, s.chrome);
  mesh(levers, handle, s.console);
  mesh(levers, tip, s.rust);
  hitBox(levers, '', 0.2, 0.32, 0.16, 0, LEVER.long / 2, 0);
  // Their gate in the top, and a plate round it.
  cube(b.rib, 0.16, 0.008, 0.2, PIVOT[0], CON.top + 0.004, PIVOT[2], ['-v']);
  for (const side of [-1, 1]) cube(b.console, 0.012, 0.01, 0.16, PIVOT[0] + side * LEVER.apart, CON.top + 0.009, PIVOT[2]);
  levers.rotation.x = LEVER.rest;
  return { levers, sessions, flight, view };
}

// The galaxy map's wall bank, to port as you come in, into `b`; its spiral screen in a group of its
// own.
function buildBank(b, g, pl, zone, sheets) {
  const [z0, z1] = BANK.z;
  const zm = (z0 + z1) / 2;
  const long = z1 - z0;
  // The cabinet under the ledge, the ledge, the face the screens are set in.
  cube(b.panel, HALF - BANK.front, BANK.ledge - 0.04, long, (HALF + BANK.front) / 2, (BANK.ledge - 0.04) / 2, zm, ['+u', '-v']);
  cube(b.rib, 0.02, 0.1, long, BANK.front + 0.01, 0.05, zm, ['+u']);
  paste(pl, sheets.plate, 'sw2', [BANK.front - 0.002, 0.5, zm], [0, 0, 1], Y, long - 0.12, 0.55);
  cube(b.console, HALF - BANK.front + 0.03, 0.04, long + 0.04, (HALF + BANK.front) / 2 - 0.015, BANK.ledge - 0.02, zm, ['+u']);
  cube(b.panel, HALF - BANK.face, BANK.top - BANK.ledge, long, (HALF + BANK.face) / 2, (BANK.top + BANK.ledge) / 2, zm, ['+u', '-v']);
  paste(pl, sheets.plate, 'sidePlate', [BANK.face - 0.002, (BANK.top + BANK.ledge) / 2, zm], [0, 0, 1], Y, long, BANK.top - BANK.ledge);
  cube(b.rib, 0.05, 0.05, long + 0.06, BANK.face - 0.01, BANK.top + 0.025, zm);
  for (const z of [z0 - 0.02, z1 + 0.02]) cube(b.rib, 0.06, BANK.top, 0.04, BANK.face - 0.0, BANK.top / 2, z);
  const faceX = BANK.face - 0.016;
  for (const [z, name] of [[zm - 0.248, 'navA'], [zm + 0.248, 'navB']]) {
    cube(b.rib, 0.035, 0.425, 0.48, faceX + 0.016, 1.82, z, ['+u']);
    paste(g, sheets.glow, name, [faceX - 0.004, 1.83, z], Z, Y, 0.43, 0.34);
    paste(g, sheets.glow, 'keys2', [faceX - 0.005, 1.627, z], Z, Y, 0.41, 0.029);
  }
  const { z, y, w, h } = DESTINATION_DISPLAY;
  cube(b.gunmetal, 0.035, h + 0.065, w + 0.065, faceX + 0.008, y, z, ['+u']);
  const view = { home: false, selected: 1 };
  const galaxy = face(zone, w, h, (pen, width, height) => drawGalaxy(pen, width, height, view), [faceX - 0.013, y, z], Z, Y, { ppm: 900 });
  galaxy.name = 'ebonhawk-destination-screen';
  const marker = (name, [u, v], width, height) => {
    const target = part(zone, name, faceX - 0.025, y + (0.5 - v) * h, z + (u - 0.5) * w);
    hitBox(target, '', 0.024, height, width, 0, 0, 0);
  };
  for (const destination of DESTINATIONS) marker(`ebonhawk-destination-${destination.id}`, destination.at, 0.065, 0.064);
  marker('ebonhawk-navmap', [0.83, HOME_KEY_Y], w * 0.26, h * 0.095);
  // The narrow column of switches forward of it, to the side window.
  const col = { x: HALF - 0.1, z: [z1 + 0.04, SIDE_GLASS[0] - 0.02] };
  cube(b.panel, 0.1, BANK.top - 0.3, col.z[1] - col.z[0], col.x + 0.05, 0.3 + (BANK.top - 0.3) / 2, (col.z[0] + col.z[1]) / 2, ['+u']);
  paste(pl, sheets.plate, 'ped2', [col.x - 0.002, 1.25, (col.z[0] + col.z[1]) / 2], [0, 0, 1], Y, col.z[1] - col.z[0] - 0.04, 1.2);
  paste(g, sheets.glow, 'tiny', [col.x - 0.004, 1.62, (col.z[0] + col.z[1]) / 2], [0, 0, 1], Y, col.z[1] - col.z[0] - 0.08, 0.16);
  return { galaxy, view };
}

// The two seats behind the front ones, each facing a small desk on its side wall; the equipment
// rack on the starboard wall aft; the free-standing console starboard aft (21); into `b`.
function buildAft(b, g, pl, sheets) {
  for (const [x, z, facing] of LAYOUT.rearSeats) {
    const dir = [-Math.sin(facing), 0, -Math.cos(facing)];
    chair(b, [x, z], dir, 1.08);
    const side = Math.sign(x);
    const desk = { x: side * (HALF - 0.14), z: [z - 0.32, z + 0.32], top: 0.78 };
    cube(b.panel, 0.28, desk.top, desk.z[1] - desk.z[0], desk.x, desk.top / 2, z, [side > 0 ? '+u' : '-u', '-v']);
    cube(b.console, 0.3, 0.03, desk.z[1] - desk.z[0] + 0.02, desk.x - side * 0.01, desk.top + 0.015, z, [side > 0 ? '+u' : '-u']);
    paste(pl, sheets.plate, 'sw1', [desk.x - side * 0.142, desk.top * 0.55, z], [0, 0, side], Y, desk.z[1] - desk.z[0] - 0.1, 0.5);
    const tilt = unit([-side * 0.6, 1, 0]);
    const right = [0, 0, side];
    const board = [desk.x + side * 0.02, desk.top + 0.13, z];
    block(b.console, board, [right, tilt, cross(right, tilt)], [0.26, 0.11, 0.012]);
    paste(g, sheets.glow, side > 0 ? 'sch3' : 'grid', add(board, cross(right, tilt), 0.013), right, tilt, 0.42, 0.18, 0.002);
  }
  // The starboard rack aft: switch panels from the deck to the cove, lamps among them.
  const rack = { x: -HALF + 0.06, z: [REAR + 0.08, SIDE_GLASS[0] - 0.05] };
  const rz = (rack.z[0] + rack.z[1]) / 2;
  const rl = rack.z[1] - rack.z[0];
  cube(b.panel, 0.12, COVE.y - 0.04, rl, rack.x, (COVE.y - 0.04) / 2, rz, ['-u']);
  paste(pl, sheets.plate, 'gear1', [rack.x + 0.062, 1.45, rz], [0, 0, -1], Y, rl - 0.06, 0.95);
  switches(b.chrome, b.gunmetal, 211, [512, 320], [rack.x + 0.065, 1.45, rz], [0, 0, -1], Y, rl - 0.06, 0.95);
  paste(pl, sheets.plate, 'sw3', [rack.x + 0.062, 0.55, rz], [0, 0, -1], Y, rl - 0.06, 0.7);
  paste(g, sheets.glow, 'redout', [rack.x + 0.064, 1.04, rz], [0, 0, -1], Y, 0.5, 0.08);
  // The free-standing console: a box, its upper part raked toward the room with the big blue screen,
  // red readouts and keys on the upright face under it (21).
  const [ax, az] = AFTER.at;
  const [hx, hz] = AFTER.half;
  const box = { x: [ax - hx, ax + hx], z: [az - hz, az + hz], low: 0.72, high: 1.12, back: ax - hx + 0.22 };
  prism(b.console, [[box.x[1], 0], [box.x[1], box.low], [box.back, box.high], [box.x[0], box.high], [box.x[0], 0]], ([x, y], z) => [x, y, az + z], hz, 0.018);
  cube(b.rib, 2 * hx + 0.02, 0.06, 2 * hz + 0.02, ax, 0.03, az);
  const up = unit([box.back - box.x[1], box.high - box.low, 0]);
  const out = [up[1], -up[0], 0];
  const rakeMid = [(box.x[1] + box.back) / 2, (box.low + box.high) / 2, az];
  const rakeLong = Math.hypot(box.x[1] - box.back, box.high - box.low);
  paste(g, sheets.glow, 'scope', rakeMid, [0, 0, -1], up, 2 * hz - 0.1, rakeLong - 0.08, 0.004);
  for (const edge of [-1, 1]) {
    const rim = add(rakeMid, out, 0.009);
    block(b.gunmetal, add(rim, Z, edge * (hz - 0.028)), [[0, 0, -1], up, out], [0.015, rakeLong / 2 - 0.02, 0.008]);
    block(b.rib, add(rim, up, edge * (rakeLong / 2 - 0.026)), [[0, 0, -1], up, out], [hz - 0.025, 0.013, 0.008]);
  }
  paste(g, sheets.glow, 'redout', [box.x[1] + 0.002, box.low - 0.12, az], [0, 0, -1], Y, 2 * hz - 0.12, 0.12);
  paste(g, sheets.glow, 'keys', [box.x[1] + 0.002, box.low - 0.3, az], [0, 0, -1], Y, 2 * hz - 0.12, 0.16);
  paste(pl, sheets.plate, 'grille', [box.x[1] + 0.002, 0.2, az], [0, 0, -1], Y, 2 * hz - 0.14, 0.18);
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const commsZone = zones.comms;
  const heaps = () => Object.fromEntries(['wall', 'deck', 'hazard', 'panel', 'rib', 'ceiling', 'rust', 'trim', 'leather', 'console', 'pipe', 'chrome', 'door', 'gunmetal', 'amber', 'red', 'blue', 'strip', 'lampGreen', 'blinkA', 'blinkB', 'caution'].map((name) => [name, bin()]));
  const c = heaps();
  const b = heaps();
  const m = heaps();
  // The screens and the panels: one picture each, many places on it.
  const sheets = {
    glow: atlas(2048, 1024, [
      ['sch1', 256, 180, blueScreen('schematic', 3)], ['sch2', 256, 180, blueScreen('schematic', 17)], ['sch3', 256, 180, blueScreen('schematic', 29)],
      ['grid', 256, 180, blueScreen('grid', 5)], ['scope', 256, 180, blueScreen('grid', 41)], ['bars', 256, 180, blueScreen('bars', 7)],
      ['lines1', 256, 180, blueScreen('lines', 11)], ['lines2', 256, 180, blueScreen('lines', 23)],
      ['navA', 256, 256, blueScreen('schematic', 51)], ['navB', 256, 256, blueScreen('grid', 61)],
      ['violet1', 224, 200, violet(13)],
      ['big', 512, 300, blueScreen('schematic', 83)], ['flat1', 384, 200, blueScreen('grid', 91)], ['flat2', 384, 200, blueScreen('bars', 97)],
      ['redout', 320, 96, readouts(5)], ['keys', 256, 96, keypad(9)], ['keys2', 320, 64, keypad(21)], ['tiny', 192, 144, violet(47)],
      ['over1', 416, 160, overhead(3)], ['over2', 416, 160, overhead(19)],
    ]),
    plate: atlas(2048, 1024, [
      ['sw1', 256, 256, switchgear(101, '#3E4548')], ['sw2', 256, 256, switchgear(131, '#3A4144')], ['sw3', 256, 256, switchgear(151, '#363C3F')],
      ['ped1', 256, 256, switchgear(171, '#2E3436')], ['ped2', 256, 320, switchgear(191, '#30373A')],
      ['gear1', 512, 320, switchgear(211, undefined, '#7C8285')], ['gear2', 512, 320, switchgear(241, undefined, '#7C8285')],
      ['grille', 256, 128, grille],
      ['floorA', 256, 256, servicePlate('#5C6666', 53)],
      ['floorB', 256, 256, servicePlate('#556160', 31, true)],
      ['sidePlate', 256, 170, servicePlate('#596365', 47)],
    ]),
  };
  const glowMaterial = new THREE.MeshBasicMaterial({ map: sheets.glow.map, toneMapped: false, fog: false });
  const plateMaterial = std('#FFFFFF', { rough: 0.62, metal: 0.25 });
  // The drawn switches and covers stand in relief, and wear the brushed metal they are set in.
  plateMaterial.map = plateMaterial.bumpMap = sheets.plate.map;
  plateMaterial.bumpScale = 0.004;
  plateMaterial.flatShading = false;
  wear(plateMaterial, { ship: 'ebonhawk', room: 'room', ahead: 0, set: 'metal', setScale: 0.45, setStrength: [0.8, 1.2, 1.2], grime: 0.35, chips: 0, relief: 0.2, spread: 0.2, dirt: '#2A241D', mirror: 0.3 });
  // The walls of these rooms, worn as the kit's are.
  const wallMaterial = painted(wallPlate, [512, 512], { rough: 0.62, metal: 0.15, bump: 0.006, metre: true });
  wallMaterial.map.anisotropy = 8;
  wear(wallMaterial, { ...surfaces().wall.userData.wearWith, setScale: 0.6, setStrength: [0.55, 1.6, 1.6], grime: 0.26, mirror: 0.5 });
  const [cg, cpl, bg, bpl, mg, mpl] = [bin(), bin(), bin(), bin(), bin(), bin()];

  // ---- The forward corridor and its round doorways ----
  ringDoor(c, DOOR['d-corridor'].at, DOOR['d-corridor'].facing, RING);
  ringDoor(c, DOOR['d-cockpit'].at, DOOR['d-cockpit'].facing, RING);
  buildCorridor(c, cg, cpl, zone, sheets);
  // The comms doorway's lining on the corridor's side.
  plainDoor(c, PASS.x[1], PASS.x[1], PASS.z[0], PASS.z[1], PASS.high);

  // ---- The communications room ----
  buildComms(m, mg, mpl, sheets);

  // ---- The cockpit ----
  const panes = [];
  const shades = [];
  buildShell(b, bpl, sheets);
  buildGlass(b, zone, panes, shades);
  const fitted = buildConsoles(b, bg, bpl, zone, sheets);
  const bank = buildBank(b, bg, bpl, zone, sheets);
  buildAft(b, bg, bpl, sheets);
  for (const [x, z] of [LAYOUT.pilot, LAYOUT.copilot]) chair(b, [x, z], Z);
  const pilot = part(zone, 'ebonhawk-seat-pilot', LAYOUT.pilot[0], 0, LAYOUT.pilot[1]);
  hitBox(pilot, '', 0.62, 1.42, 0.8, 0, 0.71, -0.05);
  const copilot = part(zone, 'ebonhawk-seat-copilot', LAYOUT.copilot[0], 0, LAYOUT.copilot[1]);
  hitBox(copilot, '', 0.62, 1.42, 0.8, 0, 0.71, -0.05);

  // ---- Into meshes ----
  for (const [at, heap, name] of [[zone, c, 'corridor'], [zone, b, 'cockpit'], [commsZone, m, 'comms']]) {
    mesh(at, heap.wall, wallMaterial, `ebonhawk-${name}-wall`);
    delete heap.wall;
  }
  meshes(zone, c, 'ebonhawk-corridor');
  meshes(zone, b, 'ebonhawk-cockpit');
  meshes(commsZone, m, 'ebonhawk-comms');
  const lamps = { lampGreen: basic(LAMPS.green), blinkA: basic('#FF5A36'), blinkB: basic('#E8A33A'), caution: basic('#3A0E0A') };
  for (const [name, material] of Object.entries(lamps)) {
    mesh(zone, b[name], material, `ebonhawk-cockpit-${name}`);
    mesh(commsZone, m[name], material, `ebonhawk-comms-${name}`);
  }
  for (const [into, sheet, material, at, name] of [[cg, 'glow', glowMaterial, zone, 'corridor'], [bg, 'glow', glowMaterial, zone, 'cockpit'], [mg, 'glow', glowMaterial, commsZone, 'comms'], [cpl, 'plate', plateMaterial, zone, 'corridor'], [bpl, 'plate', plateMaterial, zone, 'cockpit'], [mpl, 'plate', plateMaterial, commsZone, 'comms']]) {
    mesh(at, into, material, `ebonhawk-${name}-${sheet}`);
  }

  // ---- Light ----
  // The corridor's white bar lamps; the cockpit's cool light from over the seats and the blue of its
  // screens off the console; the comms room's lamp.
  const lamp = (group, colour, power, reach, at) => {
    const made = new THREE.PointLight(colour, power, reach, 1.5);
    made.position.set(...at);
    group.add(made);
    return { lamp: made, colour: new THREE.Color(colour), power };
  };
  lamp(zone, '#C78F78', 1.18, 3.25, LAMP_AT.corridor);
  const seat = lamp(zone, '#D7DFE0', 2.7, 6.5, [0, 2.1, LAMP_AT.cockpit[2] + 0.4]);
  const wash = lamp(zone, '#91D6FF', 2.55, 3.15, [0, 1.20, LAMP_AT.panel[2]]);
  lamp(commsZone, '#9AD8FA', 2.65, 3.45, [-1.19, 1.79, 4.20]);
  zone.add(new THREE.HemisphereLight('#C7D2D5', '#54565B', 0.76));
  commsZone.add(new THREE.HemisphereLight('#C7D2D5', '#44474B', 0.59));

  return {
    panes, shades,
    levers: fitted.levers,
    sessions: { mesh: fitted.sessions, shown: '' },
    flight: { mesh: fitted.flight, shown: '' },
    galaxy: { mesh: bank.galaxy, shown: 'away' },
    views: { sessions: fitted.view, galaxy: bank.view },
    lamps,
    lights: { seat, wash },
    last: null, now: 0, jumpAt: null, throwing: false, heldTill: -Infinity, angle: LEVER.rest,
    plot: { at: null, away: false, count: 0 },
  };
}

///////////////
// The controls
///////////////

const COPILOT = { eye: [LAYOUT.copilot[0], HELM.eye[1], LAYOUT.copilot[1]], look: [LAYOUT.copilot[0], HELM.look[1], HELM.look[2]], stand: [LAYOUT.copilot[0], 0, HELM.stand[2]] };

export const controls = [
  { id: 'cockpit-pilot', part: 'ebonhawk-seat-pilot', kind: 'seat', act: 'sit', label: "Pilot's seat: sit down", seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  { id: 'cockpit-copilot', part: 'ebonhawk-seat-copilot', kind: 'seat', act: 'sit', label: "Co-pilot's seat: sit down", seat: COPILOT },
  {
    id: 'cockpit-hyperdrive',
    part: 'ebonhawk-levers',
    kind: 'lever',
    act: 'depart',
    label: 'Hyperdrive levers: take off and make the jump',
    tip: (_, drive) => drive?.phase === 'orbit' ? 'Already underway. Use Plot Home on the galaxy map to return.' : undefined,
    seconds: 0.4,
    // The push gives a quarter of their throw: the rest comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.levers) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = LEVER.rest + (GIVE - LEVER.rest) * (1 - (1 - p) ** 2);
      own.levers.rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-navmap',
    part: 'ebonhawk-navmap',
    kind: 'screen',
    act: 'home',
    label: 'Galaxy map: plot the course home',
    seconds: 0.8,
    // The course home is drawn on the map until the ship is home, or a while has gone (idle).
    move: (p, own, state) => {
      const plot = own?.plot;
      if (!plot || !state || state.count === plot.count) return;
      plot.count = state.count;
      plot.at = own.now;
      plot.away = false;
    },
  },
  ...DESTINATIONS.map(({ id, name }, selected) => ({
    id: `cockpit-destination-${id}`,
    part: `ebonhawk-destination-${id}`,
    kind: 'screen',
    label: `View ${name[0] + name.slice(1).toLowerCase()}`,
    seconds: 0.2,
    move: (p, own) => {
      if (p === 1 && own) own.views.galaxy.selected = selected;
    },
  })),
  { id: 'cockpit-display', part: 'ebonhawk-display', kind: 'screen', act: 'sessions', label: 'Sessions display: every session', seconds: 0.4 },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);

  // From the main hold the windows are put away, their dark glass shown in their place: the
  // dogleg hides all but a glimpse of them, and the world outside is not drawn for it.
  const away = (drive.feet?.z ?? Infinity) < DOOR['d-corridor'].at[2] - 0.3;
  for (const pane of own.panes) pane.visible = !away;
  for (const shade of own.shades) shade.visible = away;

  // The hyperdrive: what it is doing, how far through the jump the ship is, and the jump's light.
  const now = reading(own, drive, t);

  // The hyperdrive levers: given while the ship spools up or lifts, thrown to the stop as the jump
  // begins, held there until it drops out, and eased back to rest after.
  if (phase === 'jump') {
    own.angle = GIVE + (LEVER.thrown - GIVE) * smooth((t - own.jumpAt) / LEVER.swing);
    own.throwing = false;
  } else if (!own.throwing) {
    const want = phase === 'drop' ? LEVER.thrown : phase === 'lift' || t < own.heldTill ? GIVE : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'lift' ? 6 : 1.6));
  }
  own.levers.rotation.x = own.angle;

  // The course home stays drawn on the galaxy map until the ship is home, or a while has gone.
  const plot = own.plot;
  if (plot.at !== null) {
    if (phase !== 'docked' && phase !== 'orbit') plot.away = true;
    if (plot.away ? phase === 'docked' : t - plot.at > 9) plot.at = null;
  }
  own.views.galaxy.home = plot.at !== null;
  const chart = own.views.galaxy;
  const chartKey = chart.home ? 'home' : 'away';
  repaint(own.galaxy, chart.selected === 1 ? chartKey : `${chartKey}:${chart.selected}`, drawGalaxy, chart);

  // The sessions display and the co-pilot's flight display, drawn again when the sessions change
  // or the hyperdrive's readout would be drawn differently.
  const view = own.views.sessions;
  view.now = now;
  view.sessions = drive.sessions ?? [];
  view.empty = !!drive.empty;
  repaint(own.sessions, `${now.key}|${sessionKey(drive)}`, drawSessions, view);
  repaint(own.flight, now.key, drawFlight, view);

  // Lamps: two sets blinking in turn, quicker in flight; the master caution blinking while a
  // session waits on the owner.
  const beat = Math.floor(t * (flight > 0 ? 3 : 1.2)) % 2;
  own.lamps.blinkA.color.set(beat ? '#FF5A36' : '#3A1410');
  own.lamps.blinkB.color.set(beat ? '#2E2410' : '#E8A33A');
  own.lamps.caution.color.set(blink(t, !!drive.cloister) ? '#FF2A1A' : drive.cloister ? '#5A120C' : '#3A0E0A');

  // Light: the jump washes the cockpit with the shared hyperdrive's light; the screens' blue glows
  // a little brighter in flight.
  const sky = now.sky;
  const { seat, wash } = own.lights;
  seat.lamp.color.copy(seat.colour).lerp(SKY.set(sky.color), sky.amount);
  seat.lamp.intensity = seat.power * (1 + 1.2 * sky.amount);
  wash.lamp.intensity = wash.power * (1 + 0.5 * flight);
}
