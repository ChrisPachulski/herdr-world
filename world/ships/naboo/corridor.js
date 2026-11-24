// The passage, the curved corridor and the storage bay, as The Phantom Menace shows them.
//
// The passage (frame 38): aft from the main hold through its round-headed doorway, short and dim,
// grey-white bulkheads chamfered into a low ceiling over a dark slate floor. In each side wall a
// deep alcove in a white moulded frame, louvred above and, low at its back, three tall white lit
// panels; over the throne room's round-headed arch at its end the ceiling steps up into a coffer
// round a round white lamp. The throne room's oval door in that arch is throne.js's.
//
// The corridor (frames 31, 35): out of the hold's starboard side through the big round-headed
// arch, a rounded tube curving aft and outboard, flaring at each end into the white frame of the
// opening it meets. White ribs curve over it every 0.9 m; between them a vertical slot lamp in each
// wall over a grey dado panel, and diagonal slot lamps across the ceiling toward the bay. Its floor
// is dark slate.
//
// The storage bay (frames 35, 36, 37): through a wide round-headed doorway at the corridor's end.
// At its aft wall big grey spheres stand in a deep recess behind black cargo nets in a dark frame,
// a tall white pilaster either side carrying a small lit panel, a pipe and valve in the corner and
// a lit shelf by the port wall. A ribbed silver tank lies along the port wall with a black case and
// a white box on it; black and silver cases, stacks of grey half-sphere pods, black-and-red pod bags
// and stacked black crates stand round the walls; the side walls are padded grey, the floor dark
// slate with white curved inlay. A red tell-tale on each pilaster blinks while a session waits.
//
// The frames show the corridor turning left out of the hold and the tank by the left-hand wall; the
// plan (plan.js) turns it aft, to starboard, and lays the tank along the port wall, so here both
// are the frames' mirror image. The lit panels stand at the back of their alcoves, as frame 38 has
// them, ALCOVE.deep behind PASSAGE.panels.x. design.md (herdr-ships/naboo) is the record of each
// room.
//
// Everything is in the room's coordinates (plan.js): the main deck at y = 0. Static parts are
// gathered into one heap for each material; naboo.js joins the plain ones zone by zone.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds
//   build({ zones })       builds into zones.passage, zones.corridor and zones.storage
//   controls               none
//   idle(t, own, drive)    every frame aboard: the bay's tell-tales
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { HOLD, PASSAGE, CORRIDOR, STORAGE, THRONE } from './plan.js';
import { bin, quad, block, cube, rod, mesh, unit, painted, smoothPanel, fabric, roundHead, openWall, roundel, blink, TONE, GLOWS } from './kit.js';

const TAU = Math.PI * 2;
const rect = (at, half, extra = {}) => ({ kind: 'rect', at, half, ...extra });
const CLEAR = 0.3;                                  // how near the walls the feet go
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

// How deep hold.js runs the reveals of its openings into these rooms, behind its own walls: these
// rooms start where those end.
const HOLD_REVEAL = { aft: 0.15, side: 0.25 };

// The passage.
const FORE = PASSAGE.fore - HOLD_REVEAL.aft;        // its forward end, behind the hold's aft wall and its reveal
const WALL = PASSAGE.half;                          // its side walls, either side of the middle
const COVE = 2.35;                                  // where they give way to the chamfered coves
const FLAT = 0.75;                                  // the flat of the ceiling, either side of the middle
const COFFER = { fore: -6.9, top: 3.0 };            // the ceiling stepped up over the throne room's arch, round its lamp
const ALCOVE = { aft: -7.35, fore: -5.55, sill: 0.06, top: 2.2, round: 0.3, deep: 0.28 };  // the framed alcove in each side wall
const RAILS = [1.5, 1.74, 1.98];                    // the heights of the round rails across each alcove's upper part

// The corridor: its profiles where it meets the hold's arch, along its body and where it meets the
// bay's doorway, each its half width, its ceiling, where its walls turn over and how square its head.
const MOUTH = { half: HOLD.corridorArch.half, roof: HOLD.corridorArch.high, spring: HOLD.corridorArch.high - HOLD.corridorArch.half, n: 2 };
const BODY = { half: CORRIDOR.half, roof: CORRIDOR.roof, spring: 1.55, n: 3 };
const DOOR = { half: STORAGE.door.half, roof: STORAGE.door.high, spring: STORAGE.door.high - STORAGE.door.half, n: 2 };
const FLARE = 0.6;                                  // how far in from each end the tube flares to the opening
const STEP = 0.15;                                  // the tube's rings, this far apart along its line
const HEAD = 16;                                    // segments over the head of its profile
const RIB = { wide: 0.16, inset: 0.07 };            // each rib's width along the line and how far it stands in
const LEDGE = { top: 0.98, out: 0.1 };              // the ledge along each wall between the ribs, its top and how far it stands out

// The storage bay, its walls and the recess the spheres stand in behind the nets.
const X0 = STORAGE.at[0] - STORAGE.half[0];         // the starboard wall
const X1 = STORAGE.at[0] + STORAGE.half[0];         // the port wall
const Z0 = STORAGE.at[1] - STORAGE.half[1];         // the aft wall
const Z1 = STORAGE.at[1] + STORAGE.half[1];         // the forward wall, round the doorway
const PAD_TOP = 2.5;                                // where the padded side walls give way to the coves
const NET = { x0: STORAGE.at[0] - STORAGE.net.half, x1: STORAGE.at[0] + STORAGE.net.half, sill: 0.25, top: 0.25 + STORAGE.net.high, deep: 0.95 };
const PILASTERS = [-1, 1].map((s) => STORAGE.at[0] + s * (STORAGE.net.half + 0.25));
const HEADER = { deep: 0.36 };                      // the dark header over the nets, how far it stands out from the aft wall
const NICHE = { x0: -4.72, x1: -4.32, y0: 0.95, y1: 1.75, deep: 0.22 };   // the lit shelf by the port wall
const LAMPS = [[STORAGE.at[0], 2.5, -8.9], [STORAGE.at[0], 2.5, -6.7]];    // the bay's two ceiling lamps

// Where the props stand, [x, z] on the floor.
const CRATES = [[X0 + 0.32, -6.35, 3], [X0 + 0.32, -7.1, 2]];             // stacked black crates, and how many high
const LOOSE = [[-7.62, -6.25], [-7.62, -7.02]];                          // single half-sphere pods before them
const STACKS = [-7.95, -8.7, -9.45].map((z) => [X0 + 0.4, z]);           // stacks of nested half-sphere pods
const BAGS = [-5.0, -5.48, -5.96].map((x) => [x, -9.86]);                // black-and-red pod bags before the nets
const UPRIGHT = [-6.52, -10.0];                                          // the black upright case with its red top
const CHEST = [-7.28, -9.92];                                            // the black case with a silver box on it
const PORT_CASES = [-4.55, -6.75];                                       // the silver cases forward of the tank

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'passage',
    name: 'Passage',
    zone: 'passage',
    budget: 6000,
    lights: 1,
    spawn: { at: [0, 0, PASSAGE.aft + 1.0], facing: 0 },
    shapes: [rect([0, (PASSAGE.aft + PASSAGE.fore) / 2], [PASSAGE.half - CLEAR, (PASSAGE.fore - PASSAGE.aft) / 2], { y: 0 })],
    anchors: {
      throne: { at: [0, 0, PASSAGE.aft + 0.6], facing: 0 },
    },
  },
  {
    id: 'corridor',
    name: 'Corridor',
    zone: 'corridor',
    budget: 7000,
    lights: 1,
    spawn: { at: [CORRIDOR.path[1][0], 0, CORRIDOR.path[1][1]], facing: Math.PI / 2 },
    shapes: [{ kind: 'path', points: CORRIDOR.path, half: CORRIDOR.half - CLEAR, y: 0 }],
    anchors: {
      storage: { at: [CORRIDOR.path.at(-1)[0], 0, CORRIDOR.path.at(-1)[1]], facing: 0 },
    },
  },
  {
    id: 'storage',
    name: 'Storage bay',
    zone: 'storage',
    budget: 14000,
    lights: 2,
    spawn: { at: [STORAGE.door.at[0], 0, STORAGE.door.at[1] - 0.8], facing: 0 },
    shapes: [rect([STORAGE.at[0], STORAGE.at[1] + 0.07], [STORAGE.half[0] - CLEAR, STORAGE.half[1] - CLEAR - 0.07], { y: 0 })],   // the aft wall's pilasters stand 0.26 out of it: the eye stops 0.18 short of them
    // The props round the walls, which the feet go round.
    blocks: [
      rect([-7.9, -6.7], [0.7, 0.75]),                                           // the crates and the pods before them
      rect([X0 + 0.4, -8.7], [0.45, 1.15]),                                      // the stacks of pods
      rect(STORAGE.tank.at, [STORAGE.tank.r + 0.1, STORAGE.tank.half + 0.07]),   // the tank
      rect(PORT_CASES, [0.35, 0.6]),                                             // the silver cases forward of it
      rect([-5.75, -9.875], [1.0, 0.275]),                                       // the bags and the upright case before the nets
      rect(CHEST, [0.32, 0.25]),                                                 // the black case
    ],
    anchors: {
      nets: { at: [STORAGE.at[0], 0, STORAGE.net.z + 1.2], facing: 0 },
    },
  },
];

// Each opening between this part's rooms and the next, round-headed (kit.js, roundHead): `span` is
// its width and height. The throne room's oval door is throne.js's.
export const DOORWAYS = [
  { id: 'hold-passage', between: ['hold', 'passage'], at: [0, 0, HOLD.aftArch.z], span: [2 * HOLD.aftArch.half, HOLD.aftArch.high], facing: 0 },
  { id: 'hold-corridor', between: ['hold', 'corridor'], at: [HOLD.corridorArch.x, 0, HOLD.corridorArch.z], span: [2 * HOLD.corridorArch.half, HOLD.corridorArch.high], facing: Math.PI / 2 },
  { id: 'corridor-storage', between: ['corridor', 'storage'], at: [STORAGE.door.at[0], 0, STORAGE.door.at[1]], span: [2 * STORAGE.door.half, STORAGE.door.high], facing: 0 },
];

///////////////
// Shapes the kit has not got
///////////////

// One triangle, its corners' normals given, wound to face `facing`; nothing when it has no area.
function tri(into, a, b, c, normals, facing) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-10) return;
  const corners = [a, b, c];
  for (const k of dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0, 0);
  }
}

// A shape turned about an axis: `rings` are [r, h] from its foot to its top, about `base` along
// `axis`. Its faces are shaded smooth where they meet at less than 40 degrees, sharp elsewhere, so
// a dome reads round and the rim of a band reads as a rim.
function lathe(into, base, axis, rings, sides = 16) {
  const w = unit(axis);
  const u = unit(Math.abs(w[1]) > 0.9 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0]));
  const v = cross(w, u);
  const at = ([r, h], t) => [0, 1, 2].map((d) => base[d] + w[d] * h + (Math.cos(t) * u[d] + Math.sin(t) * v[d]) * r);
  const out = ([nr, nh], t) => [0, 1, 2].map((d) => w[d] * nh + (Math.cos(t) * u[d] + Math.sin(t) * v[d]) * nr);
  // Each segment's outward normal in the [r, h] plane; at each end of it, smoothed into its
  // neighbour's where the profile turns gently.
  const seg = rings.slice(0, -1).map(([r0, h0], i) => {
    const [r1, h1] = rings[i + 1];
    const l = Math.hypot(r1 - r0, h1 - h0) || 1;
    return [(h1 - h0) / l, -(r1 - r0) / l];
  });
  const soft = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > Math.cos((40 * Math.PI) / 180) ? unit([a[0] + b[0], a[1] + b[1], 0]).slice(0, 2) : a);
  for (let i = 0; i < seg.length; i += 1) {
    const [n0, n1] = [soft(seg[i], seg[i - 1]), soft(seg[i], seg[i + 1])];
    for (let k = 0; k < sides; k += 1) {
      const [t0, t1] = [k, k + 1].map((j) => (j / sides) * TAU);
      const p = [at(rings[i], t0), at(rings[i], t1), at(rings[i + 1], t1), at(rings[i + 1], t0)];
      const n = [out(n0, t0), out(n0, t1), out(n1, t1), out(n1, t0)];
      const facing = out(seg[i], (t0 + t1) / 2);
      tri(into, p[0], p[1], p[2], [n[0], n[1], n[2]], facing);
      tri(into, p[0], p[2], p[3], [n[0], n[2], n[3]], facing);
    }
  }
}

// The rings of a ball of radius r about its middle, from its foot to its crown, or of the part of it
// between two angles from the foot.
const ballRings = (r, steps = 10, a0 = 0, a1 = Math.PI) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / steps;
  return [r * Math.sin(a), -r * Math.cos(a)];
});

// A wall, flat and upright: `at` its origin, `across` the way along it, `facing` out of it into the
// room. place([u, v], out) is the point u along it, v up it and `out` in front of it; dir([nu, nv])
// a direction in it.
function wall(at, across, facing) {
  return {
    facing,
    place: ([u, v], out = 0) => [0, 1, 2].map((d) => at[d] + u * across[d] + (d === 1 ? v : 0) + out * facing[d]),
    dir: ([nu, nv]) => unit([nu * across[0], nv, nu * across[2]]),
  };
}

// A wall's face: the outline `outer` less the openings in `holes`, each a list of [u, v].
function pierced(into, side, outer, holes = []) {
  const contour = outer.map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  const cut = holes.map((hole) => {
    const ring = hole.map(([u, v]) => new THREE.Vector2(u, v));
    if (!THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
    return ring;
  });
  const faces = THREE.ShapeUtils.triangulateShape(contour, cut);
  const all = [...contour, ...cut.flat()];
  const n = side.facing;
  for (const face of faces) tri(into, ...face.map((i) => side.place([all[i].x, all[i].y])), [n, n, n], n);
}

// A rectangle's outline with rounded corners, counter-clockwise from its lower left.
function roundRect(u0, u1, v0, v1, r, sides = 5) {
  const points = [];
  const corner = (cu, cv, a0) => {
    for (let k = 0; k <= sides; k += 1) {
      const a = a0 + (Math.PI / 2) * (k / sides);
      points.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]);
    }
  };
  corner(u0 + r, v0 + r, Math.PI);
  corner(u1 - r, v0 + r, Math.PI * 1.5);
  corner(u1 - r, v1 - r, 0);
  corner(u0 + r, v1 - r, Math.PI / 2);
  return points;
}

// A moulded frame round an opening in a wall: its front `wide` across and standing `proud` of the
// wall, its edges back to the wall, and the opening's reveal running `deep` behind the wall into
// `reveal`. `outline` goes counter-clockwise round the opening, `closed` or from one foot to the
// other.
function moulding(frame, side, outline, { wide, proud, deep = 0, closed = false, reveal = frame }) {
  const count = outline.length;
  const edges = closed ? count : count - 1;
  const normal = (i) => {
    const [p, q] = [outline[i % count], outline[(i + 1) % count]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
  };
  // Each corner's way out of the opening, mitred so the frame keeps its width round the bends.
  const outward = outline.map((_, i) => {
    const before = closed || i > 0 ? normal((i - 1 + count) % count) : null;
    const after = closed || i < count - 1 ? normal(i) : null;
    if (!before) return after;
    if (!after) return before;
    const m = unit([before[0] + after[0], before[1] + after[1], 0]);
    const k = 1 / Math.max(0.5, m[0] * after[0] + m[1] * after[1]);
    return [m[0] * k, m[1] * k];
  });
  const bend = outward.map((o) => unit([o[0], o[1], 0]).slice(0, 2));
  const f = side.facing;
  for (let i = 0; i < edges; i += 1) {
    const [a, b] = [i, (i + 1) % count];
    const [p, q] = [outline[a], outline[b]];
    const [po, qo] = [[p[0] + outward[a][0] * wide, p[1] + outward[a][1] * wide], [q[0] + outward[b][0] * wide, q[1] + outward[b][1] * wide]];
    quad(frame, [side.place(p, proud), side.place(q, proud), side.place(qo, proud), side.place(po, proud)], f, undefined, [f, f, f, f]);
    const [ea, eb] = [side.dir(bend[a]), side.dir(bend[b])];
    quad(frame, [side.place(po, 0), side.place(qo, 0), side.place(qo, proud), side.place(po, proud)], side.dir(normal(i)), undefined, [ea, eb, eb, ea]);
    const [ia, ib] = [ea.map((x) => -x), eb.map((x) => -x)];
    const inward = side.dir(normal(i)).map((x) => -x);
    quad(frame, [side.place(p, proud), side.place(q, proud), side.place(q, 0), side.place(p, 0)], inward, undefined, [ia, ib, ib, ia]);
    if (deep > 0) quad(reveal, [side.place(p, 0), side.place(q, 0), side.place(q, -deep), side.place(p, -deep)], inward, undefined, [ia, ib, ib, ia]);
  }
}

// A flat plate on a wall, `w` along it and `h` up it about [u, v], `out` in front of it.
function plate(into, side, u, v, w, h, out, uvs) {
  quad(into, [side.place([u - w / 2, v - h / 2], out), side.place([u + w / 2, v - h / 2], out), side.place([u + w / 2, v + h / 2], out), side.place([u - w / 2, v + h / 2], out)], side.facing, uvs);
}

// A carrying case or a crate, [w, h, d] about [x, z] from y0 up: its body, its lid a little proud
// of it with a band round the body under it, two latches on its face and a handle on top.
function chest(heaps, [x, z], y0, [w, h, d], { handle = true } = {}) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const lid = h * 0.18;
  block(heaps.body, [x, y0 + (h - lid) / 2, z], axes, [w / 2, (h - lid) / 2, d / 2], ['-v']);
  block(heaps.body, [x, y0 + h - lid / 2, z], axes, [w / 2 + 0.012, lid / 2, d / 2 + 0.012]);
  block(heaps.trim, [x, y0 + h * 0.4, z], axes, [w / 2 + 0.006, 0.018, d / 2 + 0.006], ['+v', '-v']);
  for (const s of [-1, 1]) block(heaps.trim, [x + s * w * 0.28, y0 + h - lid * 1.1, z + d / 2 + 0.014], axes, [0.03, 0.035, 0.012], ['-w']);
  if (!handle) return;
  for (const s of [-1, 1]) block(heaps.trim, [x + s * w * 0.18, y0 + h + 0.025, z], axes, [0.012, 0.025, 0.02], ['-v']);
  block(heaps.trim, [x, y0 + h + 0.055, z], axes, [w * 0.18 + 0.012, 0.01, 0.02]);
}

///////////////
// The painters and the materials only these rooms use
///////////////

// The back of a passage alcove (38): in shadow over its upper part, where the round rails run across
// it, soft dark bands; a plain panel below where the lit panels stand.
function louvres(pen, w, h) {
  pen.fillStyle = '#3E3B48';
  pen.fillRect(0, 0, w, h);
  const foot = h * 0.44;
  for (let y = h * 0.04; y < foot; y += h * 0.1) {
    const band = pen.createLinearGradient(0, y, 0, y + h * 0.1);
    band.addColorStop(0, 'rgba(20, 18, 26, 0.55)');
    band.addColorStop(0.6, 'rgba(90, 86, 104, 0.25)');
    band.addColorStop(1, 'rgba(20, 18, 26, 0.55)');
    pen.fillStyle = band;
    pen.fillRect(0, y, w, h * 0.1);
  }
  pen.fillStyle = '#5A5766';
  pen.fillRect(w * 0.04, foot + h * 0.03, w * 0.92, h - foot - h * 0.06);
  pen.fillStyle = 'rgba(40, 41, 46, 0.6)';
  for (const k of [0.33, 0.66]) pen.fillRect(w * k, foot + h * 0.03, Math.max(1, w * 0.006), h - foot - h * 0.06);
  pen.strokeStyle = 'rgba(40, 41, 46, 0.7)';
  pen.lineWidth = Math.max(1, w * 0.006);
  pen.strokeRect(w * 0.04, foot + h * 0.03, w * 0.92, h - foot - h * 0.06);
}

// A tall lit panel low in a passage alcove (38): lavender-white, brightest down its middle, warming
// toward a thin pink rim at its edges.
function glowPanel(pen, w, h) {
  const across = pen.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, '#B79FB8');
  across.addColorStop(0.12, '#DCD2EA');
  across.addColorStop(0.5, '#F3F0FF');
  across.addColorStop(0.88, '#DCD2EA');
  across.addColorStop(1, '#B79FB8');
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  const down = pen.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, 'rgba(150, 120, 150, 0.45)');
  down.addColorStop(0.06, 'rgba(255, 255, 255, 0)');
  down.addColorStop(0.94, 'rgba(255, 255, 255, 0)');
  down.addColorStop(1, 'rgba(150, 120, 150, 0.45)');
  pen.fillStyle = down;
  pen.fillRect(0, 0, w, h);
}

// One metre of the bay's padded grey wall (36): two upright pads, each bowed toward the room, dark
// seams between them and a stitched seam across.
function padding(pen, w, h) {
  pen.fillStyle = '#918F95';
  pen.fillRect(0, 0, w, h);
  for (const x0 of [0, w / 2]) {
    const bow = pen.createLinearGradient(x0, 0, x0 + w / 2, 0);
    bow.addColorStop(0, 'rgba(40, 38, 44, 0.35)');
    bow.addColorStop(0.25, 'rgba(255, 255, 255, 0.05)');
    bow.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    bow.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
    bow.addColorStop(1, 'rgba(40, 38, 44, 0.35)');
    pen.fillStyle = bow;
    pen.fillRect(x0, 0, w / 2, h);
  }
  pen.fillStyle = 'rgba(30, 28, 34, 0.75)';
  pen.fillRect(0, 0, Math.max(1, w * 0.02), h);
  pen.fillRect(w / 2, 0, Math.max(1, w * 0.02), h);
  pen.fillStyle = 'rgba(30, 28, 34, 0.45)';
  pen.fillRect(0, h * 0.5, w, Math.max(1, h * 0.012));
}

// The lit back of the recess behind the nets (35): pale, brightest at the top, ruled with upright
// lines.
function backdrop(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#D9DBE6');
  light.addColorStop(1, '#9EA1AE');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(90, 92, 104, 0.35)';
  for (let x = w * 0.06; x < w; x += w * 0.065) pen.fillRect(x, 0, Math.max(1, w * 0.006), h);
}

// A cargo net's mesh: black cords on nothing, square, ten to the metre.
function netting(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#000000';
  pen.lineWidth = Math.max(2, w * 0.022);
  pen.beginPath();
  for (let k = 0; k <= 5; k += 1) {
    pen.moveTo((w * k) / 5, 0);
    pen.lineTo((w * k) / 5, h);
    pen.moveTo(0, (h * k) / 5);
    pen.lineTo(w, (h * k) / 5);
  }
  pen.stroke();
}

// A pilaster's small panel (35): a dark face in a grey bezel, a grid of tiny lamps and two short
// level bars.
function pilasterPanel(pen, w, h) {
  pen.fillStyle = '#5E616A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16181D';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  const lamps = ['#FF4A3A', '#5BEA7A', '#F4F6FF', '#FF8A2A'];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      pen.fillStyle = lamps[(row + col * 3) % 4];
      pen.fillRect(w * (0.2 + col * 0.17), h * (0.16 + row * 0.12), w * 0.09, h * 0.06);
    }
  }
  pen.fillStyle = '#2F333B';
  pen.fillRect(w * 0.2, h * 0.58, w * 0.6, h * 0.08);
  pen.fillRect(w * 0.2, h * 0.74, w * 0.6, h * 0.08);
  pen.fillStyle = '#6FF0FF';
  pen.fillRect(w * 0.2, h * 0.58, w * 0.38, h * 0.08);
  pen.fillStyle = '#5BEA7A';
  pen.fillRect(w * 0.2, h * 0.74, w * 0.5, h * 0.08);
}

let made = null;
function stuff() {
  if (made) return made;
  const tile = (draw, size) => {
    const picture = canvasTex(size[0], size[1], draw);
    picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
    return picture;
  };
  const net = std(TONE.black, { rough: 0.9, side: THREE.DoubleSide });
  net.map = tile(netting, [128, 128]);
  net.map.repeat.set(3, 3);
  net.transparent = true;
  net.depthWrite = false;
  const back = basic('#FFFFFF');
  back.map = tile(backdrop, [256, 192]);
  const glow = basic('#FFFFFF');
  glow.map = canvasTex(32, 96, glowPanel);
  made = {
    // The passage, dim and lavender (38).
    louvre: painted(louvres, [256, 304], { rough: 0.6, metal: 0.1 }),
    dimWall: painted((pen, w, h) => smoothPanel(pen, w, h, '#8E8A9C', 'rgba(52, 48, 64, 0.5)'), [128, 128], { rough: 0.6, metal: 0.05, metre: true }),
    dimPlain: std('#8E8A9C', { rough: 0.6, metal: 0.05, flat: false }),
    dimWhite: std('#B6B2C4', { rough: 0.45, metal: 0.05, flat: false }),
    glow,
    // The corridor, a lavender grey under its slot lamps (31).
    tube: std('#B9B5C4', { rough: 0.55, metal: 0.05, flat: false }),
    rib: std('#D3D0DC', { rough: 0.45, metal: 0.05, flat: false }),
    // The storage bay (35, 36, 37).
    padded: painted(padding, [128, 128], { rough: 0.85, metal: 0.02, metre: true }),
    case: std('#474A53', { rough: 0.38, metal: 0.05 }),
    caseTrim: std('#80848E', { rough: 0.4, metal: 0.1 }),
    recess: std('#7E8086', { rough: 0.55, metal: 0.15, flat: false }),
    dark: std('#4A4D53', { rough: 0.55, metal: 0.3, flat: false }),
    grey: std('#8C8F95', { rough: 0.42, metal: 0.35, flat: false }),
    sphere: std('#A7A8B8', { rough: 0.26, metal: 0.2, flat: false }),
    shell: std('#D0D2D8', { rough: 0.35, metal: 0.1, flat: false }),
    red: std('#A8212B', { rough: 0.55, metal: 0.05, flat: false }),
    alu: std('#B3B7BD', { rough: 0.38, metal: 0.55, flat: false }),
    net,
    back,
    niche: basic('#DCE0EA'),
  };
  return made;
}

// A heap for each name, and the meshes made of them once filled.
const heaps = (names) => Object.fromEntries(names.map((name) => [name, bin()]));
function finish(zone, into, materials, room) {
  for (const [name, heap] of Object.entries(into)) mesh(zone, heap, materials[name], `naboo-${room}-${name}`);
}

// One point light, placed.
function lamp(zone, color, power, reach, at) {
  const light = new THREE.PointLight(color, power, reach, 1.4);
  light.position.set(...at);
  zone.add(light);
  return light;
}

///////////////
// The passage
///////////////

// A side wall of the passage, port (s = 1) or starboard (s = -1): the bulkhead round its alcove, the
// alcove's white frame and reveal, its louvred back and the three lit panels low in it.
function passageWall(into, s) {
  const side = wall([s * WALL, 0, 0], [0, 0, 1], [-s, 0, 0]);
  const hole = roundRect(ALCOVE.aft, ALCOVE.fore, ALCOVE.sill, ALCOVE.top, ALCOVE.round);
  pierced(into.bulkhead, side, [[PASSAGE.aft, 0], [FORE, 0], [FORE, COVE], [PASSAGE.aft, COVE]], [hole]);
  moulding(into.white, side, hole, { wide: 0.09, proud: 0.04, deep: ALCOVE.deep, closed: true, reveal: into.bulkheadPlain });
  const back = -ALCOVE.deep;
  const uvs = s > 0 ? [[1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]];
  plate(into.louvre, side, (ALCOVE.aft + ALCOVE.fore) / 2, (ALCOVE.sill + ALCOVE.top) / 2, ALCOVE.fore - ALCOVE.aft, ALCOVE.top - ALCOVE.sill, back, uvs);
  const [pw, ph] = PASSAGE.panels.size;
  const mid = PASSAGE.panels.foot + ph / 2;
  for (const z of PASSAGE.panels.at) {
    plate(into.dark, side, z, mid, pw + 0.07, ph + 0.07, back + 0.004);
    plate(into.glow, side, z, mid, pw, ph, back + 0.008, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // The round rails across the alcove's shadowed upper part (38), each in two brackets.
  for (const y of RAILS) {
    const [a, b] = [side.place([ALCOVE.aft + 0.12, y], back + 0.1), side.place([ALCOVE.fore - 0.12, y], back + 0.1)];
    rod(into.bulkheadPlain, a, b, 0.055, 10);
    for (const u of [ALCOVE.aft + 0.25, ALCOVE.fore - 0.25]) rod(into.dark, side.place([u, y], back), side.place([u, y], back + 0.1), 0.025, 6);
  }
}

function passage(zone, fab, mine) {
  const into = heaps(['bulkhead', 'bulkheadPlain', 'white', 'slate', 'dark', 'louvre', 'glow', 'lampWhite']);
  const dim = { bulkhead: mine.dimWall, bulkheadPlain: mine.dimPlain, white: mine.dimWhite };
  const [fore, aft, roof] = [FORE, PASSAGE.aft, PASSAGE.roof];
  quad(into.slate, [[-WALL, 0, aft], [WALL, 0, aft], [WALL, 0, fore], [-WALL, 0, fore]], [0, 1, 0]);
  for (const s of [-1, 1]) {
    passageWall(into, s);
    // The chamfered cove the length of the passage, and the coffer's side over the arch.
    const n = unit([-s, -1, 0]);
    quad(into.bulkheadPlain, [[s * WALL, COVE, aft], [s * WALL, COVE, fore], [s * FLAT, roof, fore], [s * FLAT, roof, aft]], n);
    quad(into.bulkheadPlain, [[s * FLAT, roof, aft], [s * FLAT, roof, COFFER.fore], [s * FLAT, COFFER.top, COFFER.fore], [s * FLAT, COFFER.top, aft]], [-s, 0, 0]);
    // A slot lamp in the cove near the hold's doorway (38).
    const c = [(s * (WALL + FLAT)) / 2, (COVE + roof) / 2];
    const d = [-s * Math.SQRT1_2, Math.SQRT1_2];
    const at = (k, z) => along([c[0] + d[0] * k, c[1] + d[1] * k, z], n, 0.004);
    quad(into.lampWhite, [at(-0.035, -5.4), at(0.035, -5.4), at(0.035, -4.85), at(-0.035, -4.85)], n);
  }
  // The flat of the ceiling, and the coffer stepped up over the throne room's arch round its lamp.
  quad(into.bulkheadPlain, [[-FLAT, roof, COFFER.fore], [FLAT, roof, COFFER.fore], [FLAT, roof, fore], [-FLAT, roof, fore]], [0, -1, 0]);
  quad(into.bulkheadPlain, [[-FLAT, COFFER.top, aft], [FLAT, COFFER.top, aft], [FLAT, COFFER.top, COFFER.fore], [-FLAT, COFFER.top, COFFER.fore]], [0, -1, 0]);
  quad(into.bulkheadPlain, [[-FLAT, roof, COFFER.fore], [FLAT, roof, COFFER.fore], [FLAT, COFFER.top, COFFER.fore], [-FLAT, COFFER.top, COFFER.fore]], [0, 0, -1]);
  roundel(into.white, [0, COFFER.top - 0.004, PASSAGE.lamp[2]], [0, -1, 0], 0.4, 24);
  roundel(into.lampWhite, [0, COFFER.top - 0.01, PASSAGE.lamp[2]], [0, -1, 0], 0.3, 24);
  // The passage's faces of the hold's aft wall and of the throne room's forward wall, each round its
  // round-headed doorway in a white moulded frame.
  openWall(into.bulkhead, { at: [0, 0, fore], along: [1, 0, 0], facing: [0, 0, -1], half: HOLD.aftArch.half, high: HOLD.aftArch.high, from: -WALL - 0.05, to: WALL + 0.05, top: roof + 0.05 });
  moulding(into.white, wall([0, 0, fore], [1, 0, 0], [0, 0, -1]), roundHead(HOLD.aftArch.half, HOLD.aftArch.high), { wide: 0.1, proud: 0.05 });
  openWall(into.bulkhead, { at: [0, 0, aft], along: [1, 0, 0], facing: [0, 0, 1], half: THRONE.arch.half, high: THRONE.arch.high, from: -WALL - 0.05, to: WALL + 0.05, top: COFFER.top + 0.05 });
  moulding(into.white, wall([0, 0, aft], [1, 0, 0], [0, 0, 1]), roundHead(THRONE.arch.half, THRONE.arch.high), { wide: 0.1, proud: 0.05 });
  finish(zone, into, { ...fab, ...mine, ...dim }, 'passage');
  // The round lamp over the throne room's door: the passage's one light, dim and cool.
  return { light: lamp(zone, '#C9BFEA', 1.0, 5, PASSAGE.lamp) };
}

///////////////
// The corridor
///////////////

// Its middle line: one even curve along the plan's path (CORRIDOR.path, within 0.15 m of it), leaving
// the back of the hold's arch square to the hold's wall and coming to the bay's doorway square to the
// bay's wall. It bends no tighter than 1.76 m, so the tube's inner wall, 1.3 m out at its widest,
// never folds over itself.
const [MX, MZ] = [HOLD.corridorArch.x - HOLD_REVEAL.side, HOLD.corridorArch.z];
const [DX, DZ] = STORAGE.door.at;
const HANDLE = 1.5;                                 // how far each end of the curve runs straight on
const LINE = new THREE.CubicBezierCurve3(new THREE.Vector3(MX, 0, MZ), new THREE.Vector3(MX - HANDLE, 0, MZ), new THREE.Vector3(DX, 0, DZ + HANDLE), new THREE.Vector3(DX, 0, DZ));
const LENGTH = LINE.getLength();

// Where the line is s along it, which way it runs there and the way across it.
function frameAt(s) {
  const k = clamp(s / LENGTH);
  const p = LINE.getPointAt(k);
  const d = LINE.getTangentAt(k);
  const t = unit([d.x, 0, d.z]);
  return { p: [p.x, 0, p.z], t, side: [t[2], 0, -t[0]] };
}

// The profile s along the line: the arch's at the hold, the body's along the middle, the doorway's
// at the bay.
function shapeAt(s) {
  const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, lerp(a[key], b[key], ease(k))]));
  if (s < FLARE) return blend(MOUTH, BODY, s / FLARE);
  if (s > LENGTH - FLARE) return blend(BODY, DOOR, (s - (LENGTH - FLARE)) / FLARE);
  return BODY;
}

// A profile's points, [u, v] across and up, from the right foot up the wall, over the head and down
// the other wall, and the inward normal at each.
function outline({ half, roof, spring, n }) {
  const points = [[half, 0], [half, spring]];
  for (let j = 1; j < HEAD; j += 1) {
    const a = (Math.PI * j) / HEAD;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    points.push([half * Math.sign(c) * Math.abs(c) ** (2 / n), spring + (roof - spring) * Math.abs(s) ** (2 / n)]);
  }
  points.push([-half, spring], [-half, 0]);
  const normals = points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  return { points, normals };
}

// A point of a profile laid at a frame of the line, `out` along the normal n; a profile's
// direction laid the same way.
const put = (f, [u, v], out = 0, n = [0, 0]) => [0, 1, 2].map((d) => f.p[d] + f.side[d] * (u + n[0] * out) + (d === 1 ? v + n[1] * out : 0));
const turnOut = (f, [nu, nv]) => unit([f.side[0] * nu, nv, f.side[2] * nu]);

// A patch on the corridor's wall from s0 to s1 along it and v0 to v1 up it, on the side `u` (+1
// or -1), stood `out` off the wall; laid in short pieces so it follows the curve.
function wallPatch(into, u, s0, s1, v0, v1, out) {
  const pieces = Math.max(1, Math.ceil((s1 - s0) / 0.12));
  const n = [-u, 0];
  for (let i = 0; i < pieces; i += 1) {
    const [sa, sb] = [lerp(s0, s1, i / pieces), lerp(s0, s1, (i + 1) / pieces)];
    const [fa, fb] = [frameAt(sa), frameAt(sb)];
    const [ha, hb] = [shapeAt(sa).half, shapeAt(sb).half];
    quad(into, [put(fa, [u * ha, v0], out, n), put(fb, [u * hb, v0], out, n), put(fb, [u * hb, v1], out, n), put(fa, [u * ha, v1], out, n)], turnOut(fa, n));
  }
}

// A ledge along the corridor's wall from s0 to s1 on the side `u`, its top at `v`: a flat top
// standing `out` from the wall, a rounded nose and an underside sloping back into the wall (31).
function ledge(into, u, s0, s1, v, out) {
  const pieces = Math.max(1, Math.ceil((s1 - s0) / 0.12));
  const n = [-u, 0];
  const profile = [[0, 0], [out * 0.85, 0], [out, -0.03], [out, -0.07], [out * 0.8, -0.1], [0, -0.22]];
  for (let i = 0; i < pieces; i += 1) {
    const [sa, sb] = [lerp(s0, s1, i / pieces), lerp(s0, s1, (i + 1) / pieces)];
    const [fa, fb] = [frameAt(sa), frameAt(sb)];
    const [ha, hb] = [shapeAt(sa).half, shapeAt(sb).half];
    for (let j = 0; j < profile.length - 1; j += 1) {
      const [[o0, d0], [o1, d1]] = [profile[j], profile[j + 1]];
      const face = turnOut(fa, [u * (d1 - d0), o1 - o0]);
      quad(into, [put(fa, [u * ha, v + d0], o0, n), put(fb, [u * hb, v + d0], o0, n), put(fb, [u * hb, v + d1], o1, n), put(fa, [u * ha, v + d1], o1, n)], face);
    }
  }
}

function corridor(zone, fab, mine) {
  const into = heaps(['tube', 'rib', 'white', 'slate', 'recess', 'dark', 'lampWhite']);
  // The tube and its floor, ring by ring; white where it flares into the frame of each opening.
  const count = Math.ceil(LENGTH / STEP);
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const s = (LENGTH * i) / count;
    return { s, f: frameAt(s), ...outline(shapeAt(s)) };
  });
  for (let i = 0; i < count; i += 1) {
    const [a, b] = [rings[i], rings[i + 1]];
    const mid = (a.s + b.s) / 2;
    const heap = mid < FLARE || mid > LENGTH - FLARE ? into.white : into.tube;
    for (let j = 0; j < a.points.length - 1; j += 1) {
      const normals = [turnOut(a.f, a.normals[j]), turnOut(a.f, a.normals[j + 1]), turnOut(b.f, b.normals[j + 1]), turnOut(b.f, b.normals[j])];
      const facing = normals.reduce((sum, n) => sum.map((x, d) => x + n[d]), [0, 0, 0]);
      quad(heap, [put(a.f, a.points[j]), put(a.f, a.points[j + 1]), put(b.f, b.points[j + 1]), put(b.f, b.points[j])], facing, undefined, normals);
    }
    quad(into.slate, [put(a.f, a.points[0]), put(a.f, a.points.at(-1)), put(b.f, b.points.at(-1)), put(b.f, b.points[0])], [0, 1, 0]);
  }
  // The ribs, CORRIDOR.ribs apart along the body: white bands standing in from the tube.
  const ribs = [];
  for (let s = FLARE + CORRIDOR.ribs / 2; s < LENGTH - FLARE - 0.2; s += CORRIDOR.ribs) ribs.push(s);
  for (const s of ribs) {
    const { points, normals } = outline(shapeAt(s));
    const inner = points.map(([u, v], j) => [u + normals[j][0] * RIB.inset, v + normals[j][1] * RIB.inset]);
    const [f0, f1] = [frameAt(s - RIB.wide / 2), frameAt(s + RIB.wide / 2)];
    for (let j = 0; j < points.length - 1; j += 1) {
      const n = [turnOut(f0, normals[j]), turnOut(f0, normals[j + 1]), turnOut(f1, normals[j + 1]), turnOut(f1, normals[j])];
      quad(into.rib, [put(f0, inner[j]), put(f0, inner[j + 1]), put(f1, inner[j + 1]), put(f1, inner[j])], n[0], undefined, n);
      quad(into.rib, [put(f0, points[j]), put(f0, points[j + 1]), put(f0, inner[j + 1]), put(f0, inner[j])], f0.t.map((x) => -x));
      quad(into.rib, [put(f1, points[j]), put(f1, points[j + 1]), put(f1, inner[j + 1]), put(f1, inner[j])], f1.t);
    }
  }
  // Between the ribs: a slot lamp upright in each wall over a grey dado panel (31), and two diagonal
  // slot lamps across the ceiling, running on toward the bay (35).
  const stops = [FLARE, ...ribs, LENGTH - FLARE];
  const tilt = (40 * Math.PI) / 180;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [a, b] = [stops[i] + RIB.wide / 2 + 0.06, stops[i + 1] - RIB.wide / 2 - 0.06];
    if (b - a < 0.4) continue;
    const mid = (a + b) / 2;
    for (const u of [-1, 1]) {
      wallPatch(into.recess, u, a, b, 0.16, 0.74, 0.006);
      ledge(into.rib, u, a - 0.06, b + 0.06, LEDGE.top, LEDGE.out);
      wallPatch(into.dark, u, mid - 0.075, mid + 0.075, 1.04, 1.66, 0.008);
      wallPatch(into.lampWhite, u, mid - 0.026, mid + 0.026, 1.11, 1.59, 0.013);
    }
    const f = frameAt(mid);
    const roof = shapeAt(mid).roof;
    const run = unit([0, 1, 2].map((d) => Math.cos(tilt) * f.t[d] + Math.sin(tilt) * f.side[d]));
    const across = unit([0, 1, 2].map((d) => -Math.sin(tilt) * f.t[d] + Math.cos(tilt) * f.side[d]));
    for (const k of [-0.14, 0.14]) {
      const c = along([f.p[0], roof, f.p[2]], f.t, k);
      const slot = (heap, l, w, drop) => quad(heap, [-1, 1].flatMap((e) => [-1, 1].map((g) => along(along([c[0], c[1] - drop, c[2]], run, e * l), across, (e > 0 ? g : -g) * w))), [0, -1, 0]);
      slot(into.dark, 0.34, 0.06, 0.008);
      slot(into.lampWhite, 0.3, 0.026, 0.014);
    }
  }
  finish(zone, into, { ...fab, ...mine }, 'corridor');
  const middle = frameAt(LENGTH / 2);
  return { light: lamp(zone, '#DCD5F2', 1.9, 7, [middle.p[0], 2.2, middle.p[2]]) };
}

///////////////
// The storage bay
///////////////

// The walls, the ceiling and the floor: the padded side walls under chamfered coves, the bulkhead
// round the doorway in a white frame, the aft wall round the deep recess behind the nets and the
// lit shelf by the port wall.
function bayShell(into) {
  const roof = STORAGE.roof;
  quad(into.slate, [[X0, 0, Z0], [X1, 0, Z0], [X1, 0, Z1 + 0.1], [X0, 0, Z1 + 0.1]], [0, 1, 0]);   // on through the doorway's reveal, so the floor meets the corridor's
  for (const [x, s] of [[X0, 1], [X1, -1]]) {
    const n = unit([s, -1, 0]);
    quad(into.padded, [[x, 0, Z0], [x, 0, Z1], [x, PAD_TOP, Z1], [x, PAD_TOP, Z0]], [s, 0, 0]);
    quad(into.bulkheadPlain, [[x, PAD_TOP, Z0], [x, PAD_TOP, Z1], [x + s * 0.3, roof, Z1], [x + s * 0.3, roof, Z0]], n);
    cube(into.white, 0.04, 0.12, Z1 - Z0, x + s * 0.02, 0.06, (Z0 + Z1) / 2, [s > 0 ? '-u' : '+u', '-v']);
    cube(into.white, 0.05, 0.06, Z1 - Z0, x + s * 0.025, PAD_TOP - 0.03, (Z0 + Z1) / 2, [s > 0 ? '-u' : '+u']);
    // A slot lamp along each cove.
    const c = [x + s * 0.15, PAD_TOP + 0.15];
    const at = (k, z) => along([c[0] + s * Math.SQRT1_2 * k, c[1] + Math.SQRT1_2 * k, z], n, 0.004);
    quad(into.lampWhite, [at(-0.03, -9.9), at(0.03, -9.9), at(0.03, -6.3), at(-0.03, -6.3)], n);
  }
  quad(into.bulkheadPlain, [[X0 + 0.3, roof, Z0], [X1 - 0.3, roof, Z0], [X1 - 0.3, roof, Z1], [X0 + 0.3, roof, Z1]], [0, -1, 0]);
  for (const at of LAMPS) {
    roundel(into.white, [at[0], roof - 0.004, at[2]], [0, -1, 0], 0.3, 24);
    roundel(into.lampWhite, [at[0], roof - 0.01, at[2]], [0, -1, 0], 0.22, 24);
  }
  // The forward wall round the doorway from the corridor.
  const dx = STORAGE.door.at[0];
  openWall(into.bulkhead, { at: [dx, 0, Z1], along: [1, 0, 0], facing: [0, 0, -1], half: STORAGE.door.half, high: STORAGE.door.high, from: X0 - dx, to: X1 - dx, top: roof });
  moulding(into.white, wall([dx, 0, Z1], [1, 0, 0], [0, 0, -1]), roundHead(STORAGE.door.half, STORAGE.door.high), { wide: 0.12, proud: 0.05 });
  // The aft wall, round the recess behind the nets and the lit shelf.
  const back = wall([0, 0, Z0], [1, 0, 0], [0, 0, 1]);
  const opening = [[NET.x0, NET.sill], [NET.x1, NET.sill], [NET.x1, NET.top], [NET.x0, NET.top]];
  const shelf = [[NICHE.x0, NICHE.y0], [NICHE.x1, NICHE.y0], [NICHE.x1, NICHE.y1], [NICHE.x0, NICHE.y1]];
  pierced(into.bulkhead, back, [[X0, 0], [X1, 0], [X1, roof], [X0, roof]], [opening, shelf]);
  moulding(into.dark, back, opening, { wide: 0.1, proud: 0.05, deep: NET.deep, closed: true, reveal: into.recess });
  moulding(into.white, back, shelf, { wide: 0.05, proud: 0.03, deep: NICHE.deep, closed: true });
  quad(into.back, [[NET.x0, NET.sill, Z0 - NET.deep], [NET.x1, NET.sill, Z0 - NET.deep], [NET.x1, NET.top, Z0 - NET.deep], [NET.x0, NET.top, Z0 - NET.deep]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  quad(into.niche, [[NICHE.x0, NICHE.y0, Z0 - NICHE.deep], [NICHE.x1, NICHE.y0, Z0 - NICHE.deep], [NICHE.x1, NICHE.y1, Z0 - NICHE.deep], [NICHE.x0, NICHE.y1, Z0 - NICHE.deep]], [0, 0, 1]);
  cube(into.white, NICHE.x1 - NICHE.x0, 0.03, NICHE.deep, (NICHE.x0 + NICHE.x1) / 2, (NICHE.y0 + NICHE.y1) / 2, Z0 - NICHE.deep / 2, ['-w', '+w']);
}

// The aft wall's fittings: the grey spheres in the recess behind their two black nets and the
// straps over them (35), the white pilasters either side with their panels, round fittings and
// plinths, and the pipe and valve in the starboard corner.
function netWall(zone, into) {
  const r = STORAGE.net.spheres;
  const z = Z0 - NET.deep / 2 - 0.02;
  for (const [dx, y] of [[-0.58, NET.sill + r + 0.02], [0.58, NET.sill + r + 0.02], [-0.58, NET.sill + 3 * r + 0.06], [0.58, NET.sill + 3 * r + 0.06]]) {
    lathe(into.sphere, [STORAGE.at[0] + dx, y, z], [0, 1, 0], ballRings(r, 12), 22);
  }
  const strap = NET.sill + 2 * r + 0.07;
  const zn = Z0 - 0.025;
  const wide = NET.x1 - NET.x0;
  for (const [y0, y1] of [[NET.sill + 0.02, strap - 0.03], [strap + 0.03, NET.top - 0.02]]) {
    quad(into.net, [[NET.x0, y0, zn], [NET.x1, y0, zn], [NET.x1, y1, zn], [NET.x0, y1, zn]], [0, 0, 1], [[0, y0], [wide, y0], [wide, y1], [0, y1]]);
  }
  cube(into.black, wide, 0.07, 0.04, STORAGE.at[0], strap, zn + 0.005);
  for (const x of [STORAGE.at[0] - 0.6, STORAGE.at[0], STORAGE.at[0] + 0.6]) cube(into.black, 0.03, NET.top - NET.sill, 0.02, x, (NET.sill + NET.top) / 2, zn + 0.004, ['-w']);
  const telltales = [];
  PILASTERS.forEach((x, i) => {
    const front = Z0 + 0.26;
    cube(into.white, 0.34, STORAGE.roof, 0.26, x, STORAGE.roof / 2, Z0 + 0.13, ['-w', '+v', '-v']);
    cube(into.dark, 0.42, 0.12, 0.32, x, 0.06, Z0 + 0.16, ['-w', '-v']);
    for (const s of [-1, 1]) cube(into.recess, 0.035, 2.1, 0.01, x + s * 0.085, 1.45, front + 0.004, ['-w']);
    plate(into.dark, wall([x, 0, front], [1, 0, 0], [0, 0, 1]), 0, 1.55, 0.26, 0.32, 0.006);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), basic('#FFFFFF'));
    panel.material.map = canvasTex(80, 100, pilasterPanel);
    panel.position.set(x, 1.56, front + 0.012);
    panel.name = `naboo-storage-panel-${i}`;
    zone.add(panel);
    const telltale = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), basic('#3A1414'));
    telltale.position.set(x, 1.34, front + 0.012);
    telltale.name = `naboo-storage-telltale-${i}`;
    zone.add(telltale);
    telltales.push(telltale);
  });
  // The dark header over the nets from pilaster to pilaster, and the pairs of round fittings under
  // its ends, over each pilaster (35).
  const [hx0, hx1] = [PILASTERS[0] - 0.22, PILASTERS[1] + 0.22];
  const head = { y0: NET.top + 0.04, front: Z0 + HEADER.deep };
  cube(into.dark, hx1 - hx0, STORAGE.roof - head.y0, HEADER.deep, (hx0 + hx1) / 2, (head.y0 + STORAGE.roof) / 2, Z0 + HEADER.deep / 2, ['-w', '+v']);
  cube(into.recess, hx1 - hx0, 0.03, 0.01, (hx0 + hx1) / 2, head.y0 + 0.14, head.front + 0.004, ['-w']);
  for (const x of PILASTERS) {
    for (const s of [-1, 1]) {
      const at = [x + s * 0.09, head.y0 + 0.2, head.front];
      rod(into.black, at, [at[0], at[1], at[2] + 0.1], 0.055, 12);
      roundel(into.grey, [at[0], at[1], at[2] + 0.1], [0, 0, 1], 0.055, 12);
      roundel(into.dark, [at[0], at[1], at[2] + 0.102], [0, 0, 1], 0.025, 8);
    }
  }
  const px = X0 + 0.35;
  const pz = Z0 + 0.12;
  rod(into.white, [px, 0, pz], [px, STORAGE.roof, pz], 0.045, 12);
  cube(into.white, 0.16, 0.22, 0.14, px, 2.05, pz + 0.04);
  rod(into.dark, [px, 2.05, pz + 0.1], [px, 2.05, pz + 0.17], 0.015, 8);
  lathe(into.dark, [px, 2.05, pz + 0.17], [0, 0, 1], [[0.07, 0], [0.085, 0.012], [0.085, 0.024], [0.07, 0.036]], 16);
  return telltales;
}

// The silver tank lying along the port wall (35, 36): ribbed with raised bands, domed at its ends,
// on two dark cradles, with a black case and a white box on it.
function tank(into) {
  const { at: [x, z], r, half } = STORAGE.tank;
  const y = r + 0.08;
  const rings = ballRings(r, 5, 0, Math.PI / 2).map(([rr, h]) => [rr, -half + 0.16 + h * 0.5]);
  for (const b of [-0.62, -0.42, -0.22, 0, 0.22, 0.42, 0.62]) rings.push([r, b - 0.05], [r + 0.016, b - 0.035], [r + 0.016, b + 0.035], [r, b + 0.05]);
  rings.push(...ballRings(r, 5, Math.PI / 2, Math.PI).map(([rr, h]) => [rr, half - 0.16 + h * 0.5]));
  lathe(into.silver, [x, y, z], [0, 0, 1], rings, 22);
  for (const k of [-0.55, 0.55]) {
    cube(into.dark, 2 * r * 0.85, 0.12, 0.12, x, 0.06, z + k * half, ['-v']);
    cube(into.dark, 2 * r * 0.55, 0.12, 0.1, x, 0.17, z + k * half, ['-v']);
  }
  const top = y + r;
  chest({ body: into.case, trim: into.caseTrim }, [x + 0.02, z - 0.35], top - 0.02, [0.42, 0.28, 0.5]);
  chest({ body: into.white, trim: into.recess }, [x, z + 0.32], top - 0.02, [0.36, 0.2, 0.42], { handle: false });
}

// The props round the walls: stacked black crates by the doorway with half-sphere pods before them,
// stacks of nested half-sphere pods along the starboard wall (37), the black-and-red pod bags and a
// black upright case before the nets, a black case with a silver box on it, and silver cases
// forward of the tank (35, 36).
function props(into) {
  const black = { body: into.case, trim: into.caseTrim };
  const silver = { body: into.alu, trim: into.dark };
  for (const [x, z, high] of CRATES) {
    for (let k = 0; k < high; k += 1) chest(black, [x, z], k * 0.38, [0.6, 0.36, 0.68], { handle: k === high - 1 });
  }
  const R = STORAGE.pods.r;
  const lip = (y) => [[R + 0.012, y], [R + 0.012, y + 0.03], [R, y + 0.045]];
  const dome = (y) => [...lip(y), ...ballRings(R, 7, Math.PI / 2, Math.PI).slice(1).map(([rr, h]) => [rr, y + 0.05 + h])];
  for (const [x, z] of LOOSE) lathe(into.shell, [x, 0, z], [0, 1, 0], dome(0), 20);
  for (const [x, z] of STACKS) {
    for (let k = 0; k < 3; k += 1) lathe(into.shell, [x, 0, z], [0, 1, 0], [...lip(k * 0.1), [R, k * 0.1 + 0.1]], 20);
    lathe(into.shell, [x, 0, z], [0, 1, 0], dome(0.3), 20);
    // Small red lamps on the rims of the lowest shells, toward the room (37).
    for (const [k, a] of [[0, -0.35], [1, 0.3]]) {
      const [cx, cz] = [x + Math.cos(a) * (R + 0.014), z + Math.sin(a) * (R + 0.014)];
      block(into.lampRed, [cx, k * 0.1 + 0.015, cz], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.004, 0.012, 0.025], ['-u']);
    }
  }
  for (const [x, z] of LOOSE) {
    const a = 0.6;
    block(into.lampRed, [x + Math.cos(a) * (R + 0.014), 0.015, z + Math.sin(a) * (R + 0.014)], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.004, 0.012, 0.025], ['-u']);
  }
  for (const [i, [x, z]] of BAGS.entries()) {
    const [r, tall] = [0.23, i === 1 ? 0.62 : 0.56];
    const egg = (a0, a1, steps) => ballRings(r, steps, a0, a1).map(([rr, h]) => [rr, (h + r) * (tall / (2 * r))]);
    lathe(into.case, [x, 0, z], [0, 1, 0], egg(0, Math.PI * 0.6, 6), 16);
    lathe(into.grey, [x, 0, z], [0, 1, 0], egg(Math.PI * 0.6, Math.PI * 0.68, 1), 16);
    lathe(into.red, [x, 0, z], [0, 1, 0], egg(Math.PI * 0.68, Math.PI, 5), 16);
  }
  const [ux, uz] = UPRIGHT;
  cube(into.case, 0.4, 0.62, 0.3, ux, 0.31, uz, ['-v']);
  cube(into.caseTrim, 0.44, 0.06, 0.34, ux, 0.05, uz, ['-v']);
  cube(into.red, 0.34, 0.05, 0.24, ux, 0.645, uz);
  cube(into.dark, 0.3, 0.3, 0.01, ux, 0.36, uz + 0.155, ['-w']);
  chest(black, CHEST, 0, [0.55, 0.42, 0.4]);
  chest(silver, [CHEST[0] + 0.02, CHEST[1] + 0.02], 0.44, [0.38, 0.22, 0.3]);
  const [cx, cz] = PORT_CASES;
  chest(silver, [cx, cz + 0.3], 0, [0.5, 0.36, 0.58], { handle: false });
  chest(black, [cx, cz + 0.3], 0.38, [0.44, 0.28, 0.46]);
  chest(silver, [cx, cz - 0.32], 0, [0.48, 0.32, 0.44]);
}

function storage(zone, fab, mine) {
  const into = heaps(['bulkhead', 'bulkheadPlain', 'padded', 'white', 'slate', 'black', 'silver', 'alu', 'grey', 'sphere', 'shell', 'red', 'recess', 'dark', 'case', 'caseTrim', 'net', 'back', 'niche', 'lampWhite', 'lampRed']);
  bayShell(into);
  const telltales = netWall(zone, into);
  tank(into);
  props(into);
  finish(zone, into, { ...fab, ...mine }, 'storage');
  // The two ceiling lamps: one over the nets and the tank, one inside the doorway.
  const lights = LAMPS.map((at) => lamp(zone, '#E8E3F6', 3.2, 7, at));
  return { lights, telltales };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const fab = fabric();
  const mine = stuff();
  return {
    passage: zones.passage ? passage(zones.passage, fab, mine) : null,
    corridor: zones.corridor ? corridor(zones.corridor, fab, mine) : null,
    storage: zones.storage ? storage(zones.storage, fab, mine) : null,
  };
}

export const controls = [];

// The bay's red tell-tales: dark at rest, blinking while a session waits on the owner.
const RED = new THREE.Color(GLOWS.red);
const UNLIT = new THREE.Color('#3A1414');
export function idle(t, own, drive = {}) {
  for (const [i, telltale] of (own?.storage?.telltales ?? []).entries()) telltale.material.color.copy(blink(t, drive.cloister, i * 0.5) ? RED : UNLIT);
}
