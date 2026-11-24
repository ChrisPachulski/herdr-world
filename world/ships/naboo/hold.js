// The main hold and the hyperdrive bay, as The Phantom Menace shows them (frames 31 to 34, 39): a
// dim working room, not a bright one. Moulded grey-white bulkheads curve over into the ceiling, white
// ribs cross them, and the dark slate floor carries white curved inlay; the light comes in pools,
// from the round lamp disc in the ceiling over the middle, the slot lamps high in the coves and the
// lit panel of screens behind the desks.
//
// Along the port wall, in an alcove between two curved white jambs, two console desks with lit keys
// and a stalk microphone each, a black office chair before each, under the lit panel of screens;
// red lamps and pipes above it on the bulkhead, and a jointed arm with red lamps hung from the
// ceiling over the desks (31, 32, 33). In the forward wall, either side of the ramp's arch (ramp.js
// builds it): to port the lit closet's round-headed doorway, the lift's car behind it (cockpit.js
// builds the car, 32); to starboard the astromech shaft's round-headed mouth, the shaft lit white and
// ribbed with vertical slats, one empty platform at its foot that rises to the iris at its head, a
// jointed clamp arm at the mouth's left and padded rolls at its right (39). In the starboard wall,
// forward, the opening into the hyperdrive bay: angular white housings lit blue from inside down both
// its sides, a white round-headed door shut at its back, a light strip along its ceiling, and the
// hatch in its floor the generator is raised through (34); aft, the big round-headed arch into the
// curved corridor (31). In the aft wall, the round-headed doorway into the passage. No gold, no
// royal blue, and no droid stands anywhere: the shaft's platform is empty.
//
// The ceiling lamps dip once as the ship lifts; the shaft's tell-tales sweep while it flies up or
// down, and blink red while a session waits on the owner.
//
// Everything is in the room's coordinates (plan.js): the main deck at y = 0, +x port. Static parts
// are gathered into one heap for each material, and naboo.js joins the plain ones zone by zone.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds
//   build({ zones })       builds into zones.hold and returns what idle moves
//   controls               the shaft's platform, the generator's hatch and the desk chair
//   idle(t, own, drive)    every frame aboard
import { THREE, std, sign } from '../../../storyboard/rig.js';
import { HOLD, RAMP_WAY } from './plan.js';
import { bin, quad, block, cube, rod, mesh, hitBox, unit, painted, fabric, TONE, GLOWS, roundHead, openWall, roundel, blink } from './kit.js';

const TAU = Math.PI * 2;
const W = HOLD.wall;                                // the side walls, either side of the middle
const ROOF = HOLD.roof;                             // the ceiling
const COVE = HOLD.cove;                             // where the bulkheads curve over into the ceiling
const SWEEP = 0.8;                                  // how far in from the walls the coves reach over the ceiling
const EDGE = W - SWEEP;                             // where the coves meet the flat of the ceiling
const AFT = HOLD.aft;                               // the aft wall, round the passage's doorway
const FORE = HOLD.fore;                             // the forward wall, round the closet, the ramp's arch and the shaft
const CLEAR = HOLD.clear;                           // how near the walls the feet go
const SLOT = RAMP_WAY.slot;                         // the ramp's well, cut out of the deck
const WELL = SLOT.half[0];                          // ramp.js builds the forward wall between its edges
const CLOSET = HOLD.closet;                         // the lit closet in the forward wall, to port
const SHAFT = HOLD.shaft;                           // the astromech shaft in the forward wall, to starboard
const BAY = HOLD.hyperdrive;                        // the hyperdrive bay off the starboard wall
const HATCH = BAY.hatch;                            // the hatch in its floor, over the generator's pit
const ARCH = HOLD.corridorArch;                     // the big arch into the corridor
const DESKS = HOLD.desks;                           // the console desks on the port wall
const SCREENS = HOLD.screens;                       // the lit panel of screens over them
const SEATS = HOLD.chairs;                          // the office chairs before them, [x, z]
const ARM = HOLD.arm;                               // the jointed ceiling arm over the desks
const PIPES = HOLD.pipes;                           // the pipes on the bulkhead over the screens
const BAY_BACK = BAY.at[0] - BAY.half[0];           // the bay's back wall, its door in it
const BAY_SIDE = [BAY.at[1] - BAY.half[1], BAY.at[1] + BAY.half[1]];   // its side walls, the housings along them
const BAY_FACE = -W - 0.2;                          // the hold's starboard wall, seen from inside the bay

// The spans of the starboard wall where an opening rises past the coves: there the wall stands
// straight up to the ceiling round the opening, and the coves end either side of it.
const DORMERS = [
  { from: ARCH.z - ARCH.half - 0.25, to: ARCH.z + ARCH.half + 0.25, z: ARCH.z, half: ARCH.half, high: ARCH.high, depth: 0.25 },
  { from: BAY.opening.z - BAY.opening.half - 0.25, to: BAY.opening.z + BAY.opening.half + 0.25, z: BAY.opening.z, half: BAY.opening.half, high: BAY.opening.high, depth: -BAY_FACE - W },
];
const RIBS = [AFT + 0.25, 0.35, 4.7];               // the white ribs over walls and ceiling, z
const JAMBS = [DESKS.from - 0.12, DESKS.to + 0.12]; // the curved white jambs either side of the desks' alcove

// The platform's geometry is built about (0, PAD.at) and its group set so that point is the shaft's
// middle; the pit under it, seen once it has risen.
const PAD = { r: SHAFT.r - 0.08, at: -1.2 };
const SHAFT_FLOOR = -0.14;
// The generator: its middle stowed in the pit and raised over the deck, its octagonal casing's
// radius, its half length, and its cradle's foot under its middle (where the rams meet it).
const GEN = { low: -0.5, high: 0.55, r: 0.3, half: 0.5, foot: 0.37 };
const LEAF_SWING = 1.75;                            // how far each leaf of the hatch swings up
const SECONDS = { lift: 4.0, hyper: 2.2 };          // how long the platform and the hatch take

const rect = (at, half, extra = {}) => ({ kind: 'rect', at, half, ...extra });
// The aft chair, the one sat in: its five feet blocked all round, leaving only a sliver 4 cm across
// about the seated eye (x, z), so the eye is over a standable floor though no foot stands in the chair.
const chairBlocks = ([x, , z]) => {
  const [[cx, cz], r, gap] = [SEATS[1], 0.4, 0.02];
  return [
    rect([cx, (cz - r + z - gap) / 2], [r, (z - gap - cz + r) / 2]),
    rect([cx, (z + gap + cz + r) / 2], [r, (cz + r - z - gap) / 2]),
    rect([(cx - r + x - gap) / 2, z], [(x - gap - cx + r) / 2, gap]),
    rect([(x + gap + cx + r) / 2, z], [(cx + r - x - gap) / 2, gap]),
  ];
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'hold',
    name: 'Main hold',
    zone: 'hold',
    budget: 26000,
    lights: 3,
    spawn: { at: [0, 0, 0.6], facing: 0 },
    shapes: [
      // The deck, the feet kept off the walls, with the ramp's well cut out of it; and the deck
      // carried on through the aft doorway, the corridor's arch and the closet's doorway.
      rect([0, (AFT + FORE) / 2], [W - CLEAR, (FORE - AFT) / 2 - CLEAR], { y: 0, holes: [rect(SLOT.at, SLOT.half)] }),
      rect([0, AFT], [HOLD.aftArch.half - CLEAR, CLEAR + 0.1], { y: 0 }),
      rect([-W, ARCH.z], [CLEAR + 0.3, ARCH.half - CLEAR], { y: 0 }),
      rect([CLOSET.at[0], FORE - 0.12], [CLOSET.door.half - 0.25, 0.2], { y: 0 }),
    ],
    blocks: [
      rect([W - DESKS.depth / 2, (DESKS.from + DESKS.to) / 2 + 0.1], [DESKS.depth / 2 + 0.03, (DESKS.to - DESKS.from) / 2 + 0.25]),   // the desks, and the panel over their forward end
      { at: [SEATS[0][0] - 0.05, SEATS[0][1]], r: 0.4 },                                                                        // the forward chair, feet and all
      ...chairBlocks(HOLD.chairSeat.eye),                                                                                       // the aft chair, feet and all, round the eye of the one sat in
    ],
    anchors: {
      desks: { at: [1.4, 0, -2.5], facing: -Math.PI / 2 },
      closet: { at: [CLOSET.at[0], 0, 5.3], facing: Math.PI },
      shaft: { at: [SHAFT.at[0], 0, 5.3], facing: Math.PI },
      corridor: { at: [-2.4, 0, ARCH.z], facing: Math.PI / 2 },
      passage: { at: [0, 0, AFT + 0.8], facing: 0 },
    },
  },
  {
    id: 'hyperdrive',
    name: 'Hyperdrive bay',
    zone: 'hold',
    budget: 6000,
    lights: 1,
    spawn: { at: [-W - 0.2, 0, BAY.opening.z], facing: Math.PI / 2 },
    shapes: [
      // The bay's floor between its housings, from just inside the hold to near its back door.
      rect([(BAY_BACK + 0.2 - W + CLEAR + 0.1) / 2, BAY.at[1]], [(-W + CLEAR + 0.1 - BAY_BACK - 0.2) / 2, BAY.half[1] - 0.7], { y: 0 }),
    ],
    blocks: [rect(HATCH.at, [HATCH.half[0] + 0.06, HATCH.half[1] + 0.06])],
    anchors: {
      generator: { at: [-W - 0.3, 0, BAY.opening.z], facing: Math.PI / 2 },
    },
  },
];
// The doorways into the passage and the corridor are corridor.js's to declare; the bay is one zone
// with the hold, so its opening is no doorway.
export const DOORWAYS = [];

///////////////
// Shapes the kit has not got
///////////////

// One flat triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  const corners = flip ? [a, c, b] : [a, b, c];
  const normal = flip ? n.map((v) => -v) : n;
  for (const corner of corners) {
    into.position.push(...corner);
    into.normal.push(...normal);
    into.uv.push(0, 0);
  }
}

// A ring of rod round a middle, square to y: a hoop of `r` at height y about [x, z].
function hoop(into, [x, y, z], r, thick, sides = 12) {
  const at = (k) => {
    const t = (k / sides) * TAU;
    return [x + r * Math.sin(t), y, z + r * Math.cos(t)];
  };
  for (let k = 0; k < sides; k += 1) rod(into, at(k), at(k + 1), thick, 5);
}

// A flat ring round `c`, square to y, facing up (`up` 1) or down (-1): from r0 out to r1.
function annulus(into, c, r0, r1, up, sides = 20) {
  for (let k = 0; k < sides; k += 1) {
    const p = (i, r) => {
      const t = (i / sides) * TAU;
      return [c[0] + r * Math.cos(t), c[1], c[2] + r * Math.sin(t)];
    };
    quad(into, [p(k, r0), p(k + 1, r0), p(k + 1, r1), p(k, r1)], [0, up, 0]);
  }
}

// A flat plate of any outline, cut `thick` deep: the outline as [u, v] about `o`, across `u` and up
// `v`, its face toward `n`; the face's picture spread over the outline's box, and its edges.
function plate(into, outline, o, u, v, n, thick) {
  const place = ([a, b], back = 0) => [0, 1, 2].map((d) => o[d] + a * u[d] + b * v[d] - back * n[d]);
  const contour = outline.map(([a, b]) => new THREE.Vector2(a, b));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  const xs = contour.map((p) => p.x);
  const ys = contour.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const corners of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const at = corners.map((i) => place([contour[i].x, contour[i].y]));
    const face = unit(cross(sub(at[1], at[0]), sub(at[2], at[0])));
    for (const k of dot(face, n) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...at[k]);
      into.normal.push(...n);
      into.uv.push((contour[corners[k]].x - x0) / (x1 - x0), (contour[corners[k]].y - y0) / (y1 - y0));
    }
  }
  for (let i = 0; i < contour.length; i += 1) {
    const p = contour[i];
    const q = contour[(i + 1) % contour.length];
    const out = unit([0, 1, 2].map((d) => (q.y - p.y) * u[d] - (q.x - p.x) * v[d]));
    quad(into, [place([p.x, p.y]), place([q.x, q.y]), place([q.x, q.y], thick), place([p.x, p.y], thick)], out);
  }
}

// The moulded frame round a round-headed opening, standing `proud` of its wall: its face, its outer
// edge and its inner edge, `width` wide. `at`, `along` and `facing` as openWall has them.
function band(into, { at, along, facing, half, high, width, proud, sides = 14 }) {
  const up = [0, 1, 0];
  const place = ([u, v], out = 0) => [0, 1, 2].map((d) => at[d] + u * along[d] + v * up[d] + out * facing[d]);
  const inner = roundHead(half, high, sides);
  const outer = roundHead(half + width, high + width, sides);
  const spring = high - half;
  for (let i = 0; i < inner.length - 1; i += 1) {
    const [a, b] = [inner[i], inner[i + 1]];
    const [c, d] = [outer[i], outer[i + 1]];
    quad(into, [place(a, proud), place(b, proud), place(d, proud), place(c, proud)], facing);
    const mid = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
    const away = mid[1] > spring + 1e-6 ? [mid[0], mid[1] - spring] : [Math.sign(mid[0]), 0];
    const toward = unit([0, 1, 2].map((k) => away[0] * along[k] + away[1] * up[k]));
    quad(into, [place(c), place(d), place(d, proud), place(c, proud)], toward);
    quad(into, [place(a), place(b), place(b, proud), place(a, proud)], toward.map((k) => -k));
  }
}

// A heap whose triangles are rewritten as its part moves: the iris's blades. `fill(into)` writes the
// same number of triangles every time.
function live(parent, material, fill, name) {
  const into = bin();
  fill(into);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(into.position, 3);
  const normal = new THREE.Float32BufferAttribute(into.normal, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  made.frustumCulled = false;
  parent.add(made);
  const redo = () => {
    const next = bin();
    fill(next);
    position.array.set(next.position);
    normal.array.set(next.normal);
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
  return { mesh: made, redo };
}

///////////////
// Painters
///////////////

// One angular white housing plate (34): white, its own inset outline cut on the slant, fine panel
// lines, a red pinstripe and a few small dark ports.
function housingPlate(pen, w, h) {
  pen.fillStyle = '#E7E6E1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(70, 72, 78, 0.75)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.1);
  pen.lineTo(w * 0.7, h * 0.1);
  pen.lineTo(w * 0.88, h * 0.3);
  pen.lineTo(w * 0.88, h * 0.9);
  pen.lineTo(w * 0.3, h * 0.9);
  pen.lineTo(w * 0.12, h * 0.7);
  pen.closePath();
  pen.stroke();
  pen.strokeStyle = 'rgba(70, 72, 78, 0.4)';
  pen.lineWidth = 2;
  for (const y of [0.35, 0.55]) {
    pen.beginPath();
    pen.moveTo(w * 0.2, h * y);
    pen.lineTo(w * 0.8, h * y);
    pen.stroke();
  }
  pen.strokeStyle = '#B33A36';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w * 0.2, h * 0.8);
  pen.lineTo(w * 0.62, h * 0.8);
  pen.lineTo(w * 0.72, h * 0.7);
  pen.stroke();
  pen.fillStyle = '#2A2C31';
  for (const [x, y] of [[0.24, 0.2], [0.3, 0.2], [0.74, 0.62]]) pen.fillRect(w * x, h * y, w * 0.04, h * 0.05);
}

// The lit panel of screens behind the desks (32, 33): a bright backlit white field in three bays
// between white mullions, each set with small dark instrument windows, rows of switches and lamps,
// and in the middle bay the main screen, a deep red with its trace.
function screenPanel(pen, w, h) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#DDE6F0');
  glow.addColorStop(0.5, '#F4F8FC');
  glow.addColorStop(1, '#D8E0EA');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  const bay = w / 3;
  pen.fillStyle = '#B9C0C9';
  for (const k of [1, 2]) pen.fillRect(bay * k - 3, 0, 6, h);
  pen.strokeStyle = 'rgba(60, 66, 76, 0.55)';
  pen.lineWidth = 2;
  for (let k = 0; k < 3; k += 1) {
    const x0 = bay * k + 10;
    pen.strokeRect(x0, 8, bay - 20, h - 16);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = '#2B3039';
      pen.fillRect(x0 + 8 + i * ((bay - 36) / 4), h * 0.62, (bay - 60) / 4, h * 0.12);
      pen.fillStyle = i % 2 ? '#E8483A' : '#F2F2EC';
      pen.fillRect(x0 + 12 + i * ((bay - 36) / 4), h * 0.8, 6, 6);
    }
    if (k === 1) {
      pen.fillStyle = '#3A0F0C';
      pen.fillRect(x0 + bay * 0.22, h * 0.16, bay * 0.5, h * 0.36);
      pen.strokeStyle = '#E0573E';
      pen.lineWidth = 2;
      pen.beginPath();
      for (let i = 0; i <= 20; i += 1) {
        const x = x0 + bay * 0.24 + (i / 20) * bay * 0.46;
        const y = h * 0.34 + Math.sin(i * 0.9) * h * 0.08;
        if (i) pen.lineTo(x, y);
        else pen.moveTo(x, y);
      }
      pen.stroke();
    } else {
      pen.fillStyle = '#2B3039';
      pen.fillRect(x0 + 10, h * 0.18, bay * 0.3, h * 0.3);
      pen.fillRect(x0 + bay * 0.45, h * 0.18, bay * 0.3, h * 0.14);
      pen.fillStyle = '#FF8A2A';
      pen.fillRect(x0 + 14, h * 0.3, bay * 0.22, 3);
    }
  }
}

// A desk's small screen (33): a dark face with an orange trace over a grid, in a silver rim.
function deskScreen(pen, w, h) {
  pen.fillStyle = '#120C0A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255, 138, 42, 0.35)';
  pen.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 6, 0);
    pen.lineTo((w * i) / 6, h);
    pen.stroke();
  }
  pen.strokeStyle = '#FF8A2A';
  pen.lineWidth = 3;
  pen.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const x = (i / 24) * w;
    const y = h * (0.55 - 0.3 * Math.sin(i * 0.5) * Math.cos(i * 0.17));
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
  pen.strokeStyle = '#C9CDD2';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
}

///////////////
// The shell
///////////////

// The cove's profile on side s from the top of the wall (a = 0) to the ceiling (a = PI / 2): its
// points, and their normals toward the room.
const BEND = Array.from({ length: 9 }, (_, k) => (k / 8) * (Math.PI / 2));
const coveAt = (s, a) => [s * (EDGE + SWEEP * Math.cos(a)), COVE + (ROOF - COVE) * Math.sin(a)];
const coveNormal = (s, a) => unit([-s * (ROOF - COVE) * Math.cos(a), -SWEEP * Math.sin(a), 0]);

// The slate floor of the hold, round the ramp's well and on through the reveals of the openings,
// and the white curved inlay round the feet of the closet and the shaft (32).
function floor(f) {
  const flat = (a, b, c, d) => quad(f.slate, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], [0, 1, 0]);
  const wellAft = SLOT.at[1] - SLOT.half[1];
  flat(-W, W, AFT, wellAft);
  flat(-W, -WELL, wellAft, FORE);
  flat(WELL, W, wellAft, FORE);
  flat(-W - DORMERS[0].depth, -W, ARCH.z - ARCH.half, ARCH.z + ARCH.half);
  flat(-HOLD.aftArch.half, HOLD.aftArch.half, AFT - 0.15, AFT);
  for (const [x, z] of [CLOSET.at, SHAFT.at]) {
    const n = 12;
    for (let k = 0; k < n; k += 1) {
      const p = (i, r) => {
        const t = Math.PI + (i / n - 0.5) * 1.5;
        return [x + r * Math.sin(t), 0.004, z + r * Math.cos(t)];
      };
      quad(f.inlay, [p(k, 1.28), p(k + 1, 1.28), p(k + 1, 1.34), p(k, 1.34)], [0, 1, 0]);
    }
  }
}

// The side walls and their coves; the starboard wall stands straight to the ceiling round its two
// openings, the coves closed off either side, each opening in a moulded frame; the ceiling between.
function walls(f) {
  const spans = { 1: [[AFT, FORE]], [-1]: [] };
  let from = AFT;
  for (const d of DORMERS) {
    spans[-1].push([from, d.from]);
    from = d.to;
  }
  spans[-1].push([from, FORE]);
  for (const s of [-1, 1]) {
    for (const [a, b] of spans[s]) {
      quad(f.wall, [[s * W, 0, a], [s * W, 0, b], [s * W, COVE, b], [s * W, COVE, a]], [-s, 0, 0]);
      for (let k = 0; k < BEND.length - 1; k += 1) {
        const [p, q] = [BEND[k], BEND[k + 1]];
        const [x0, y0] = coveAt(s, p);
        const [x1, y1] = coveAt(s, q);
        quad(f.cove, [[x0, y0, a], [x0, y0, b], [x1, y1, b], [x1, y1, a]], coveNormal(s, (p + q) / 2), undefined, [coveNormal(s, p), coveNormal(s, p), coveNormal(s, q), coveNormal(s, q)]);
      }
      cube(f.dark, 0.02, 0.1, b - a, s * (W - 0.01), 0.05, (a + b) / 2, [s > 0 ? '+u' : '-u']);
    }
  }
  for (const d of DORMERS) {
    openWall(f.wall, { at: [-W, 0, d.z], along: [0, 0, 1], facing: [1, 0, 0], half: d.half, high: d.high, from: d.from - d.z, to: d.to - d.z, top: ROOF, depth: d.depth });
    for (const [z, face] of [[d.from, [0, 0, 1]], [d.to, [0, 0, -1]]]) {
      for (let k = 0; k < BEND.length - 1; k += 1) {
        const [x0, y0] = coveAt(-1, BEND[k]);
        const [x1, y1] = coveAt(-1, BEND[k + 1]);
        tri(f.cove, [-W, ROOF, z], [x0, y0, z], [x1, y1, z], face);
      }
    }
    quad(f.cove, [[-W, ROOF, d.from], [-EDGE, ROOF, d.from], [-EDGE, ROOF, d.to], [-W, ROOF, d.to]], [0, -1, 0]);
    band(f.white, { at: [-W, 0, d.z], along: [0, 0, 1], facing: [1, 0, 0], half: d.half, high: d.high, width: 0.16, proud: 0.08 });
  }
  quad(f.cove, [[-EDGE, ROOF, AFT], [EDGE, ROOF, AFT], [EDGE, ROOF, FORE], [-EDGE, ROOF, FORE]], [0, -1, 0]);
}

// A white rib up a side wall and over its cove, at z (the beam across the ceiling is laid in build).
function rib(f, s, z) {
  const half = 0.08;
  const proud = 0.06;
  const points = [[s * W, 0, [-s, 0, 0]], [s * W, COVE, [-s, 0, 0]], ...BEND.slice(1).map((a) => [...coveAt(s, a), coveNormal(s, a)])];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0, n0] = points[i];
    const [x1, y1, n1] = points[i + 1];
    const f0 = [x0 + n0[0] * proud, y0 + n0[1] * proud];
    const f1 = [x1 + n1[0] * proud, y1 + n1[1] * proud];
    quad(f.white, [[f0[0], f0[1], z - half], [f1[0], f1[1], z - half], [f1[0], f1[1], z + half], [f0[0], f0[1], z + half]], n0, undefined, [n0, n1, n1, n0]);
    for (const e of [-1, 1]) quad(f.white, [[x0, y0, z + e * half], [x1, y1, z + e * half], [f1[0], f1[1], z + e * half], [f0[0], f0[1], z + e * half]], [0, 0, e]);
  }
}

// The forward wall either side of the ramp's arch: to port the closet's round-headed doorway in its
// thick moulded frame (32), to starboard the shaft's round-headed mouth (39).
function forward(f) {
  const face = [0, 0, -1];
  const [cx] = CLOSET.at;
  const [sx] = SHAFT.at;
  openWall(f.wall, { at: [cx, 0, FORE], along: [1, 0, 0], facing: face, half: CLOSET.door.half, high: CLOSET.door.high, from: WELL - cx, to: W - cx, top: ROOF, depth: 0.15 });
  openWall(f.wall, { at: [sx, 0, FORE], along: [1, 0, 0], facing: face, half: SHAFT.door.half, high: SHAFT.door.high, from: -W - sx, to: -WELL - sx, top: ROOF, depth: 0.45 });
  band(f.white, { at: [cx, 0, FORE], along: [1, 0, 0], facing: face, half: CLOSET.door.half, high: CLOSET.door.high, width: 0.15, proud: 0.1 });
  band(f.white, { at: [sx, 0, FORE], along: [1, 0, 0], facing: face, half: SHAFT.door.half, high: SHAFT.door.high, width: 0.13, proud: 0.07 });
  for (const [a, b] of [[WELL, cx - CLOSET.door.half - 0.15], [cx + CLOSET.door.half + 0.15, W], [-W, sx - SHAFT.door.half - 0.13], [sx + SHAFT.door.half + 0.13, -WELL]]) cube(f.dark, b - a, 0.1, 0.02, (a + b) / 2, 0.05, FORE - 0.01, ['+w']);
}

// The aft wall round the round-headed doorway into the passage, in its moulded frame.
function aft(f) {
  const { half, high } = HOLD.aftArch;
  openWall(f.wall, { at: [0, 0, AFT], along: [1, 0, 0], facing: [0, 0, 1], half, high, from: -W, to: W, top: ROOF, depth: 0.15 });
  band(f.white, { at: [0, 0, AFT], along: [1, 0, 0], facing: [0, 0, 1], half, high, width: 0.14, proud: 0.08 });
  for (const s of [-1, 1]) cube(f.dark, W - half - 0.14, 0.1, 0.02, s * (W + half + 0.14) / 2, 0.05, AFT + 0.01, ['-w']);
}

// The ceiling's lamp disc over the middle (31): a broad lit disc under a drum hung a little below
// the ceiling, a silver ring round it; the slot lamps high in the coves between the ribs; and dark
// louvred vents in white surrounds on the walls.
function fittings(f) {
  const [x, y, z] = HOLD.disc.at;
  const r = HOLD.disc.r;
  const low = y - 0.14;
  rod(f.white, [x, low, z], [x, ROOF, z], r + 0.2, 24);
  annulus(f.silver, [x, low - 0.002, z], r, r + 0.2, -1, 24);
  roundel(f.lampWhite, [x, low - 0.004, z], [0, -1, 0], r, 24);
  const a = 0.42;
  for (const s of [-1, 1]) {
    const [cx, cy] = coveAt(s, a);
    const n = coveNormal(s, a);
    const tan = unit([-s * SWEEP * Math.sin(a), (ROOF - COVE) * Math.cos(a), 0]);
    const p = (h, zz) => [cx + n[0] * 0.006 + tan[0] * h, cy + n[1] * 0.006 + tan[1] * h, zz];
    const stops = [AFT, ...RIBS, FORE];
    for (let i = 0; i < stops.length - 1; i += 1) {
      const [z0, z1] = [stops[i] + 0.45, stops[i + 1] - 0.45];
      for (let z2 = z0; z2 + 0.6 <= z1; z2 += 1.05) {
        if (s < 0 && DORMERS.some((d) => z2 + 0.6 > d.from - 0.1 && z2 < d.to + 0.1)) continue;
        quad(f.lampWhite, [p(-0.05, z2), p(-0.05, z2 + 0.6), p(0.05, z2 + 0.6), p(0.05, z2)], n);
      }
    }
  }
  for (const [s, zz] of [[-1, -0.3], [1, 1.6], [1, 3.1], [-1, 5.3]]) {
    const wx = s * (W - 0.012);
    const skip = [s > 0 ? '+u' : '-u'];
    cube(f.white, 0.02, 0.86, 0.36, wx, 1.75, zz, skip);
    cube(f.dark, 0.012, 0.72, 0.24, wx - s * 0.012, 1.75, zz, skip);
    for (let i = 0; i < 7; i += 1) cube(f.white, 0.02, 0.018, 0.24, wx - s * 0.02, 1.45 + i * 0.1, zz, skip);
  }
}

///////////////
// The port wall: the desks, the chairs, the screens, the pipes and the arm
///////////////

// A curved white jamb standing out from the port wall at z, bowing furthest out low down and leaning
// back to the wall under the cove (32).
function jamb(f, z) {
  const half = 0.07;
  const steps = 10;
  const out = (y) => 0.1 + 0.32 * Math.sin(Math.PI * Math.min(1, y / (COVE * 1.15)));
  for (let i = 0; i < steps; i += 1) {
    const [y0, y1] = [(i / steps) * COVE, ((i + 1) / steps) * COVE];
    const [x0, x1] = [W - out(y0), W - out(y1)];
    const n = unit([-(y1 - y0), x1 - x0, 0]);
    quad(f.white, [[x0, y0, z - half], [x1, y1, z - half], [x1, y1, z + half], [x0, y0, z + half]], n);
    for (const e of [-1, 1]) quad(f.white, [[W, y0, z + e * half], [W, y1, z + e * half], [x1, y1, z + e * half], [x0, y0, z + e * half]], [0, 0, e]);
  }
}

// One console desk from z0 to z1 against the port wall: a dark top on white ends and a white
// modesty housing, a sloping white riser at its back with rows of lit keys and a small screen, a
// stalk microphone, and a small instrument on its top (31, 33).
function desk(f, zone, z0, z1) {
  const { depth, top } = DESKS;
  const front = W - depth;
  const zc = (z0 + z1) / 2;
  const len = z1 - z0;
  cube(f.dark, depth, 0.04, len - 0.04, W - depth / 2, top - 0.02, zc);
  cube(f.white, 0.04, 0.07, len - 0.02, front + 0.02, top - 0.035, zc);
  for (const z of [z0 + 0.04, z1 - 0.04]) cube(f.white, depth - 0.05, top - 0.04, 0.06, W - depth / 2 + 0.02, (top - 0.04) / 2, z, ['-v']);
  cube(f.white, 0.06, top - 0.12, len - 0.14, W - 0.32, (top - 0.12) / 2 + 0.06, zc, ['-v']);
  // The riser: from the desk's top up and back toward the wall, its sloping face toward the seat.
  const lo = [W - 0.42, top + 0.02];
  const hi = [W - 0.1, top + 0.5];
  const along = unit([hi[0] - lo[0], hi[1] - lo[1], 0]);
  const up = [-along[1], along[0], 0];
  const length = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
  const at = (u, w, lift = 0) => [lo[0] + along[0] * u + up[0] * lift, lo[1] + along[1] * u + up[1] * lift, zc + w];
  const side = len / 2 - 0.08;
  block(f.white, at(length / 2, 0, -0.02), [along, up, [0, 0, 1]], [length / 2, 0.02, side]);
  for (const e of [-1, 1]) tri(f.white, [lo[0], lo[1], zc + e * side], [hi[0], hi[1], zc + e * side], [W, lo[1], zc + e * side], [0, 0, e]);
  cube(f.white, 0.1, 0.56, len - 0.16, W - 0.05, top + 0.28, zc, ['+u']);
  // Lit keys in rows across the riser, red, white and green.
  const heaps = [f.lampRed, f.lampWhite, f.lampRed, f.lampGreen];
  for (let row = 0; row < 3; row += 1) {
    for (let k = 0; k < 9; k += 1) {
      const w = -len / 2 + 0.16 + k * ((len - 0.7) / 8);
      block(heaps[(row + k * 2) % 4], at(0.07 + row * 0.07, w, 0.006), [along, up, [0, 0, 1]], [0.022, 0.006, 0.018]);
    }
  }
  const screen = sign(zone, 0.3, 0.19, deskScreen, { ppm: 400, fog: false });
  screen.position.set(...at(0.32, len / 2 - 0.3, 0.004));
  screen.lookAt(screen.position.x + up[0], screen.position.y + up[1], screen.position.z);
  screen.name = 'naboo-hold-desk-screen';
  for (const e of [-1, 1]) block(f.white, at(0.32 + e * 0.105, len / 2 - 0.3, 0.008), [along, up, [0, 0, 1]], [0.012, 0.008, 0.17]);
  // The stalk microphone, its foot on the desk, bent toward the seat, a red lamp at its head.
  const foot = [W - 0.5, top, zc + len / 2 - 0.62];
  cube(f.dark, 0.08, 0.03, 0.08, foot[0], top + 0.015, foot[2]);
  const knee = [foot[0] - 0.02, top + 0.26, foot[2]];
  const head = [foot[0] - 0.14, top + 0.36, foot[2] - 0.02];
  rod(f.silver, [foot[0], top + 0.03, foot[2]], knee, 0.009, 6);
  rod(f.silver, knee, head, 0.008, 6);
  rod(f.dark, head, [head[0] - 0.06, head[1] + 0.02, head[2]], 0.022, 8);
  roundel(f.lampRed, [head[0] - 0.061, head[1] + 0.02, head[2]], [-1, 0.3, 0], 0.014, 8);
  // A small instrument on the desk's top (33): a squat white case with a silver stalk and a dial.
  const box = [W - 0.36, top, zc - len / 2 + 0.3];
  cube(f.white, 0.12, 0.1, 0.14, box[0], top + 0.05, box[2]);
  rod(f.silver, [box[0], top + 0.1, box[2]], [box[0], top + 0.22, box[2]], 0.012, 6);
  rod(f.silver, [box[0], top + 0.2, box[2]], [box[0], top + 0.24, box[2]], 0.026, 8);
  roundel(f.lampWhite, [box[0] - 0.061, top + 0.06, box[2]], [-1, 0, 0], 0.02, 8);
}

// A padded roll lying across the ship about `c`, `r` round and `half` either side, its ends closed.
function roll(into, c, r, half) {
  rod(into, [c[0], c[1], c[2] - half], [c[0], c[1], c[2] + half], r, 12);
  for (const e of [-1, 1]) roundel(into, [c[0], c[1], c[2] + e * half], [0, 0, e], r, 12);
}

// A black office chair at [x, z], facing the port wall (+x): five silver feet, a silver column, a
// black padded seat and a back of black padded rolls held in a silver strap at each side (32, 33).
function chair(f, [x, z]) {
  for (let k = 0; k < 5; k += 1) {
    const t = (k / 5) * TAU + 0.3;
    const tip = [x + 0.3 * Math.cos(t), 0.05, z + 0.3 * Math.sin(t)];
    rod(f.silver, [x, 0.09, z], tip, 0.014, 5);
    cube(f.dark, 0.05, 0.05, 0.05, tip[0], 0.025, tip[2]);
  }
  rod(f.silver, [x, 0.08, z], [x, 0.42, z], 0.026, 8);
  rod(f.dark, [x, 0.4, z], [x, 0.44, z], 0.12, 10);
  cube(f.leather, 0.44, 0.07, 0.46, x, 0.475, z);
  roll(f.leather, [x + 0.22, 0.48, z], 0.045, 0.23);
  const lean = 0.2;
  for (const y of [0.66, 0.8, 0.94, 1.08]) roll(f.leather, [x - 0.25 - (y - 0.6) * Math.tan(lean), y, z], 0.068, 0.22);
  for (const e of [-1, 1]) {
    const path = [[x + 0.24, 0.43], [x - 0.22, 0.43], [x - 0.27, 0.58], [x - 0.33, 0.86], [x - 0.36, 1.12]];
    for (let i = 0; i < path.length - 1; i += 1) {
      const [a, b] = [path[i], path[i + 1]];
      const d = unit([b[0] - a[0], b[1] - a[1], 0]);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      block(f.silver, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + e * 0.245], [d, [-d[1], d[0], 0], [0, 0, 1]], [len / 2 + 0.01, 0.025, 0.008]);
    }
  }
}

// The lit panel of screens over the desks in its white frame; the pipes along the bulkhead over it
// with their red lamps and the pipes down beside the alcove; and the jointed arm hung from the
// ceiling over the desks, its head a cluster of housings with red lenses (32, 33).
function screens(f, zone) {
  const [sx, sy, sz] = SCREENS.at;
  const [w, h] = SCREENS.size;
  const panel = sign(zone, w, h, screenPanel, { x: sx - 0.005, y: sy, z: sz, ry: -Math.PI / 2, ppm: 220, fog: false });
  panel.name = 'naboo-hold-screens';
  for (const e of [-1, 1]) {
    cube(f.white, 0.06, 0.08, w + 0.16, W - 0.03, sy + e * (h / 2 + 0.04), sz);
    cube(f.white, 0.06, h + 0.16, 0.08, W - 0.03, sy, sz + e * (w / 2 + 0.04));
  }
  PIPES.y.forEach((y, i) => {
    const x = W - 0.07 - i * 0.05;
    rod(f.cove, [x, y, PIPES.from], [x, y, PIPES.to], 0.035 - i * 0.008, 8);
    for (const z of [PIPES.from + 0.2, PIPES.to - 0.2]) cube(f.dark, 0.08, 0.1, 0.05, W - 0.04, y, z);
  });
  for (const z of [PIPES.from + 0.45, sz, PIPES.to - 0.45]) {
    rod(f.cove, [W - 0.08, PIPES.y[0], z], [W - 0.2, PIPES.y[0] - 0.05, z], 0.05, 10);
    roundel(f.lampRed, [W - 0.201, PIPES.y[0] - 0.05, z], [-1, -0.4, 0], 0.035, 10);
  }
  for (const z of [JAMBS[0] - 0.2, JAMBS[1] + 0.2]) rod(f.cove, [W - 0.07, PIPES.y[0], z], [W - 0.07, 0, z], 0.03, 8);
  const [rx, ry, rz] = ARM.root;
  const elbow = [rx + 0.12, ry - 0.42, rz + 0.1];
  const wrist = [rx + ARM.reach * 0.72, ry - 0.62, rz - 0.15];
  rod(f.white, [rx, ry, rz], [rx, ry - 0.04, rz], 0.16, 12);
  rod(f.white, [rx, ry - 0.04, rz], elbow, 0.05, 10);
  rod(f.dark, [elbow[0], elbow[1], elbow[2] - 0.08], [elbow[0], elbow[1], elbow[2] + 0.08], 0.075, 10);
  rod(f.white, elbow, wrist, 0.042, 10);
  rod(f.dark, [wrist[0], wrist[1], wrist[2] - 0.07], [wrist[0], wrist[1], wrist[2] + 0.07], 0.06, 10);
  for (const [dx, dy, dz] of [[0.16, -0.12, 0.1], [0.2, -0.06, -0.08], [0.08, -0.2, -0.02]]) {
    const a = [wrist[0] + dx * 0.35, wrist[1] + dy * 0.35, wrist[2] + dz * 0.35];
    const b = [wrist[0] + dx, wrist[1] + dy, wrist[2] + dz];
    rod(f.white, a, b, 0.055, 10);
    const n = unit([dx, dy, dz]);
    roundel(f.lampRed, [b[0] + n[0] * 0.002, b[1] + n[1] * 0.002, b[2] + n[2] * 0.002], n, 0.04, 10);
  }
  rod(f.silver, [rx + 0.05, ry - 0.02, rz - 0.06], [elbow[0] + 0.05, elbow[1], elbow[2] - 0.1], 0.012, 5);
  rod(f.silver, [elbow[0] + 0.05, elbow[1], elbow[2] - 0.1], [wrist[0], wrist[1] + 0.05, wrist[2] - 0.08], 0.012, 5);
}

///////////////
// The astromech shaft
///////////////

// The shaft behind its mouth: a white lining lit from within, ribbed with vertical slats bolted at
// three heights, round the empty platform; the pit under the platform; padded black rolls beside the
// mouth to starboard and the jointed clamp arm to port of it (39); the tell-tales on a white plate
// over the rolls; and the control, the mouth itself.
function shaft(f, zone, shared) {
  const [x, z] = SHAFT.at;
  const r = SHAFT.r;
  const sides = 20;
  const lining = bin();
  const throat = 1.05;                              // the arc either side of the front left open to the mouth
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const mid = (a + b) / 2;
    const front = Math.abs(mid - Math.PI) < throat;
    const p = (t, y) => [x + r * Math.sin(t), y, z + r * Math.cos(t)];
    const y0 = front ? SHAFT.door.high : SHAFT_FLOOR;
    quad(lining, [p(a, y0), p(b, y0), p(b, SHAFT.head), p(a, SHAFT.head)], [-Math.sin(mid), 0, -Math.cos(mid)], undefined, [a, b, b, a].map((t) => [-Math.sin(t), 0, -Math.cos(t)]));
    if (front) continue;
    const n = [-Math.sin(mid), 0, -Math.cos(mid)];
    const across = [Math.cos(mid), 0, -Math.sin(mid)];
    const at = [x + (r - 0.02) * Math.sin(mid), 0, z + (r - 0.02) * Math.cos(mid)];
    block(f.white, [at[0], (SHAFT_FLOOR + SHAFT.head) / 2, at[2]], [across, [0, 1, 0], n.map((v) => -v)], [0.025, (SHAFT.head - SHAFT_FLOOR) / 2, 0.02], ['+w']);
    for (const y of [0.55, 1.45, 2.35]) block(f.dark, [at[0] + n[0] * 0.02, y, at[2] + n[2] * 0.02], [across, [0, 1, 0], n], [0.012, 0.018, 0.012]);
  }
  const lit = std('#E8DCCB', { rough: 0.6, metal: 0.02, flat: false, emissive: '#A08A72', ei: 0.3 });
  mesh(zone, lining, lit, 'naboo-hold-shaft-lining');
  roundel(f.dark, [x, SHAFT_FLOOR, z], [0, 1, 0], r, sides);
  hoop(f.white, [x, SHAFT.head - 0.04, z], r - 0.03, 0.03, 16);
  const [left, right] = [x + SHAFT.door.half + 0.13, x - SHAFT.door.half - 0.13];
  // The padded rolls lie across the wall between the mouth's frame and the side wall, capped.
  const span = (right - 0.02 - (-W + 0.02)) / 2;
  for (let i = 0; i < 5; i += 1) {
    const c = [(right - 0.02 - W + 0.02) / 2, 0.5 + i * 0.26, FORE - 0.1];
    rod(f.leather, [c[0] - span, c[1], c[2]], [c[0] + span, c[1], c[2]], 0.1, 12);
    for (const e of [-1, 1]) roundel(f.leather, [c[0] + e * span, c[1], c[2]], [e, 0, 0], 0.1, 12);
  }
  // The clamp arm (39): a white post up the mouth's frame on two brackets, a dark hub on it at
  // shoulder height, and a yoke out from the hub carrying two white clamp jaws open toward the shaft.
  const post = [left + 0.07, FORE - 0.12];
  for (const y of [0.9, 2.1]) cube(f.white, 0.1, 0.06, 0.12, post[0], y, FORE - 0.06);
  rod(f.white, [post[0], 0.85, post[1]], [post[0], 2.15, post[1]], 0.028, 8);
  const hub = [post[0], 1.55, post[1]];
  rod(f.dark, [hub[0], hub[1] - 0.07, hub[2]], [hub[0], hub[1] + 0.07, hub[2]], 0.055, 12);
  const yoke = [hub[0] - 0.05, hub[1], hub[2] - 0.2];
  rod(f.white, hub, yoke, 0.03, 8);
  block(f.white, yoke, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.16, 0.035, 0.03]);
  for (const e of [-1, 1]) {
    const jaw = [yoke[0] + e * 0.15, yoke[1], yoke[2] - 0.1];
    block(f.white, jaw, [unit([1, 0, e * 0.35]), [0, 1, 0], unit([-e * 0.35, 0, 1])], [0.025, 0.06, 0.11]);
    block(f.white, [jaw[0] - e * 0.04, jaw[1], jaw[2] - 0.12], [unit([1, 0, -e * 0.8]), [0, 1, 0], unit([e * 0.8, 0, 1])], [0.02, 0.05, 0.05]);
    roundel(f.lampRed, [jaw[0] + e * 0.027, jaw[1] + 0.02, jaw[2]], [e, 0, 0], 0.01, 6);
  }
  roundel(f.lampGreen, [hub[0] - 0.056, hub[1], hub[2]], [-1, 0, 0], 0.014, 8);
  const plateAt = [x - 0.88, 2.0, FORE - 0.02];
  cube(f.white, 0.2, 0.32, 0.03, plateAt[0], plateAt[1], plateAt[2]);
  const signals = bin();
  for (let i = 0; i < 4; i += 1) cube(signals, 0.07, 0.04, 0.012, plateAt[0], plateAt[1] + 0.105 - i * 0.07, plateAt[2] - 0.02, ['+w']);
  const telltales = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const tells = mesh(zone, signals, telltales, 'naboo-hold-telltales');
  const colors = new Float32Array(signals.position.length);
  tells.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  hitBox(zone, 'naboo-hold-droid-control', 2 * SHAFT.door.half, SHAFT.door.high - 0.2, 0.4, x, SHAFT.door.high / 2, FORE + 0.15);
  return { tells, colors, ...platform(zone, shared, telltales) };
}

// The empty platform, in a group that rises: a round grated deck with a rolled rim and four lamps
// round it, all lower than a hand over its deck (nothing stands on it). The iris's blades at the
// shaft's head, rewritten as they open, and the light over them.
function platform(zone, shared, telltales) {
  const [x, z] = SHAFT.at;
  const group = new THREE.Group();
  group.name = 'naboo-hold-platform';
  group.position.set(x, 0, z - PAD.at);
  zone.add(group);
  const deck = { white: bin(), dark: bin() };
  rod(deck.white, [0, -0.12, PAD.at], [0, 0.02, PAD.at], PAD.r, 24);
  annulus(deck.dark, [0, 0.02, PAD.at], 0, PAD.r - 0.08, 1, 24);
  annulus(deck.white, [0, 0.02, PAD.at], PAD.r - 0.08, PAD.r, 1, 24);
  for (const k of [0.15, 0.3, 0.45]) hoop(deck.white, [0, 0.026, PAD.at], k, 0.008, 18);
  for (let i = 0; i < 6; i += 1) {
    const t = (i / 6) * TAU;
    rod(deck.white, [0, 0.026, PAD.at], [Math.sin(t) * (PAD.r - 0.08), 0.026, PAD.at + Math.cos(t) * (PAD.r - 0.08)], 0.008, 4);
  }
  hoop(deck.white, [0, 0.04, PAD.at], PAD.r - 0.02, 0.025, 24);
  mesh(group, deck.white, shared.white, 'naboo-hold-platform-deck');
  mesh(group, deck.dark, shared.machinery, 'naboo-hold-platform-grate');
  const rim = bin();
  for (let i = 0; i < 4; i += 1) {
    const t = (i / 4) * TAU + Math.PI;
    const o = [Math.sin(t), 0, Math.cos(t)];
    block(rim, [o[0] * (PAD.r + 0.005), 0, PAD.at + o[2] * (PAD.r + 0.005)], [[Math.cos(t), 0, -Math.sin(t)], [0, 1, 0], o], [0.05, 0.015, 0.006], ['-w']);
  }
  const rimColors = new Float32Array(rim.position.length);
  const rimLamps = mesh(group, rim, telltales, 'naboo-hold-platform-lamps');
  rimLamps.geometry.setAttribute('color', new THREE.BufferAttribute(rimColors, 3));
  const state = { rise: 0, open: 0 };
  const irises = new THREE.Group();
  irises.name = 'naboo-hold-iris';
  zone.add(irises);
  const blade = std(TONE.white, { rough: 0.45, metal: 0.1 });
  const head = SHAFT.head - 0.01;
  const blades = live(irises, blade, (heap) => {
    const o = state.open;
    const twist = 0.9 * Math.sin(Math.PI * o);
    const inner = (SHAFT.r - 0.02) * o;
    for (let b = 0; b < 6; b += 1) {
      for (let j = 0; j < 3; j += 1) {
        const a0 = ((b + j / 3) / 6) * TAU + 0.012;
        const a1 = ((b + (j + 1) / 3) / 6) * TAU - (j === 2 ? 0.012 : 0);
        const ring = (a) => [x + Math.sin(a) * SHAFT.r, head, z + Math.cos(a) * SHAFT.r];
        const hub = (a) => [x + Math.sin(a + twist) * inner, head, z + Math.cos(a + twist) * inner];
        quad(heap, [ring(a0), ring(a1), hub(a1), hub(a0)], [0, -1, 0]);
      }
    }
  }, 'naboo-hold-iris-blades');
  const sky = new THREE.MeshBasicMaterial({ color: '#1C2026', toneMapped: false });
  const cap = bin();
  roundel(cap, [x, SHAFT.head + 0.3, z], [0, -1, 0], SHAFT.r, 16);
  const over = bin();
  for (let k = 0; k < 16; k += 1) {
    const [a, b] = [(k / 16) * TAU, ((k + 1) / 16) * TAU];
    const p = (t, y) => [x + SHAFT.r * Math.sin(t), y, z + SHAFT.r * Math.cos(t)];
    quad(over, [p(a, SHAFT.head), p(b, SHAFT.head), p(b, SHAFT.head + 0.3), p(a, SHAFT.head + 0.3)], [-Math.sin((a + b) / 2), 0, -Math.cos((a + b) / 2)]);
  }
  mesh(irises, cap, sky, 'naboo-hold-shaft-sky');
  mesh(irises, over, blade, 'naboo-hold-shaft-throat');
  return { group, rimColors, rimLamps, blades, sky, state };
}

///////////////
// The hyperdrive bay
///////////////

// The bay off the starboard wall (34): its slate floor round the hatch, its side walls and ceiling,
// the hold's wall seen from inside it, its back wall with the white round-headed door shut in it,
// the light strip along its ceiling, and the housings down both its sides.
function bay(h) {
  const [bx0, bx1] = [BAY_BACK, BAY_FACE];
  const [z0, z1] = BAY_SIDE;
  const top = BAY.roof;
  const [hx, hz] = HATCH.at;
  const [hhx, hhz] = HATCH.half;
  const flat = (a, b, c, d) => quad(h.slate, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], [0, 1, 0]);
  flat(bx0, -W, z0, hz - hhz);
  flat(bx0, -W, hz + hhz, z1);
  flat(bx0, hx - hhx, hz - hhz, hz + hhz);
  flat(hx + hhx, -W, hz - hhz, hz + hhz);
  for (const [z, s] of [[z0, 1], [z1, -1]]) quad(h.wall, [[bx0, 0, z], [bx1, 0, z], [bx1, top, z], [bx0, top, z]], [0, 0, s]);
  quad(h.wall, [[bx0, top, z0], [bx1, top, z0], [bx1, top, z1], [bx0, top, z1]], [0, -1, 0]);
  openWall(h.wall, { at: [BAY_FACE, 0, BAY.opening.z], along: [0, 0, 1], facing: [-1, 0, 0], half: BAY.opening.half, high: BAY.opening.high, from: z0 - BAY.opening.z, to: z1 - BAY.opening.z, top });
  // The back wall and its door: a white round-headed leaf, shut, set back in a frame, panel lines
  // cut on the slant across it and a dark pull.
  const door = { half: 0.5, high: 2.2 };
  const zc = BAY.at[1];
  const leaf = bx0 - 0.06;
  openWall(h.wall, { at: [bx0, 0, zc], along: [0, 0, 1], facing: [1, 0, 0], half: door.half, high: door.high, from: z0 - zc, to: z1 - zc, top, depth: 0.12 });
  band(h.white, { at: [bx0, 0, zc], along: [0, 0, 1], facing: [1, 0, 0], half: door.half, high: door.high, width: 0.12, proud: 0.06 });
  plate(h.plates, roundHead(door.half, door.high, 14), [leaf, 0, zc], [0, 0, 1], [0, 1, 0], [1, 0, 0], 0.04);
  for (const [a, b] of [[[-0.38, 0.5], [0.1, 1.2]], [[0.1, 1.2], [0.1, 1.9]], [[-0.38, 1.6], [0.38, 1.6]]]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = unit([0, b[1] - a[1], b[0] - a[0]]);
    block(h.dark, [leaf + 0.004, (a[1] + b[1]) / 2, zc + (a[0] + b[0]) / 2], [d, unit(cross(d, [1, 0, 0])), [1, 0, 0]], [len / 2, 0.008, 0.004]);
  }
  cube(h.dark, 0.03, 0.3, 0.05, leaf + 0.015, 1.05, zc + 0.36);
  cube(h.white, bx1 - bx0 - 0.3, 0.06, 0.42, (bx0 + bx1) / 2, top - 0.03, zc, ['+v']);
  quad(h.lampWhite, [[bx0 + 0.2, top - 0.061, zc - 0.15], [bx1 - 0.2, top - 0.061, zc - 0.15], [bx1 - 0.2, top - 0.061, zc + 0.15], [bx0 + 0.2, top - 0.061, zc + 0.15]], [0, -1, 0]);
  for (const s of [-1, 1]) housings(h, s);
}

// The housings down one side of the bay (s -1 along its aft side wall, +1 along its forward one),
// facing the middle: three to a side, each a dark cabinet lit blue from inside, its circuits traced
// in blue light, behind angular white plates set on the slant with gaps between them, machinery
// showing through; a white cap over them, a white plinth under them and white posts between (34).
function housings(h, s) {
  const wall = s < 0 ? BAY_SIDE[0] : BAY_SIDE[1];
  const { depth, high } = BAY.housings;
  const n = [0, 0, -s];
  const face = wall - s * depth;
  const x0 = BAY_BACK + 0.1;
  const each = (BAY_FACE - 0.05 - x0) / 3;
  const back = wall - s * 0.18;
  // The circuits, as runs of points across a cabinet ([0, 1] across it, metres up it).
  const runs = [
    [[0.05, 0.3], [0.3, 0.3], [0.45, 0.55], [0.85, 0.55], [0.95, 0.45]], [[0.15, 0.95], [0.5, 0.95], [0.62, 1.2], [0.9, 1.2]],
    [[0.1, 1.55], [0.4, 1.55], [0.55, 1.75], [0.8, 1.75], [0.9, 1.9]], [[0.5, 0.2], [0.5, 0.45]], [[0.3, 1.3], [0.3, 1.9]],
    [[0.08, 0.7], [0.25, 0.7], [0.35, 0.82], [0.7, 0.82]], [[0.75, 0.25], [0.75, 0.42], [0.92, 0.6], [0.92, 1.0]],
    [[0.12, 1.1], [0.12, 1.4], [0.22, 1.48]], [[0.6, 1.35], [0.85, 1.35], [0.85, 1.6]], [[0.45, 1.95], [0.7, 1.95], [0.8, 2.05]],
  ];
  // The plates, jagged, each turned in its own plane (`roll`) and tipped out of it (`tip`), set at
  // different depths so the blue shows between and behind them.
  const shapes = [
    { at: 0.55, roll: 0.12, tip: 0.32, deep: 0, out: [[-0.38, -0.42], [0.05, -0.42], [0.12, -0.33], [0.38, -0.33], [0.38, 0.08], [0.27, 0.18], [0.27, 0.4], [-0.2, 0.4], [-0.38, 0.22]] },
    { at: 1.25, roll: -0.18, tip: -0.3, deep: 0.08, out: [[-0.4, -0.18], [0.28, -0.27], [0.4, -0.08], [0.34, 0.22], [-0.04, 0.26], [-0.13, 0.15], [-0.4, 0.15]] },
    { at: 1.83, roll: 0.22, tip: 0.24, deep: 0.03, out: [[-0.3, -0.15], [0.12, -0.15], [0.18, -0.1], [0.4, -0.1], [0.4, 0.14], [-0.1, 0.18], [-0.3, 0.04]] },
  ];
  for (let i = 0; i < 3; i += 1) {
    const xa = x0 + i * each;
    const xm = xa + each / 2;
    const flip = i % 2 ? -1 : 1;
    quad(h.glowBack, [[xa, 0.12, back], [xa + each, 0.12, back], [xa + each, high, back], [xa, high, back]], n);
    for (const run of runs) {
      for (let k = 0; k < run.length - 1; k += 1) {
        const [a, b] = [run[k], run[k + 1]];
        const pa = [xm + (a[0] - 0.5) * each * flip, a[1], back - s * 0.004];
        const pb = [xm + (b[0] - 0.5) * each * flip, b[1], back - s * 0.004];
        const wide = cross(n, unit(sub(pb, pa))).map((v) => v * 0.01);
        quad(h.blue, [sub(pa, wide), sub(pb, wide), [pb[0] + wide[0], pb[1] + wide[1], pb[2]], [pa[0] + wide[0], pa[1] + wide[1], pa[2]]], n);
      }
    }
    for (const dx of [-0.22, 0.24]) rod(h.silver, [xm + dx, 0.15, back - s * 0.1], [xm + dx, high - 0.1, back - s * 0.1], 0.02, 6);
    rod(h.dark, [xm, 0.9, back - s * 0.12], [xm, 1.25, back - s * 0.12], 0.09, 10);
    rod(h.silver, [xm - 0.25, 1.45, back - s * 0.14], [xm + 0.25, 1.62, back - s * 0.14], 0.018, 6);
    for (const { at, roll: r, tip, deep, out } of shapes) {
      const u0 = [flip * Math.cos(r), Math.sin(r), 0];
      const v0 = [-flip * Math.sin(r), Math.cos(r), 0];
      const v = unit([0, 1, 2].map((k) => v0[k] * Math.cos(tip) + n[k] * Math.sin(tip)));
      const uv = cross(u0, v);
      const nn = unit(uv).map((k) => k * (dot(uv, n) >= 0 ? 1 : -1));
      plate(h.plates, out.map(([a, b]) => [a * (each / 0.8), b]), [xm, at, face + s * (0.06 + deep)], u0, v, nn, 0.03);
    }
  }
  const xb = x0 + 3 * each;
  const skip = s < 0 ? '-w' : '+w';
  cube(h.white, xb - x0 + 0.04, 0.1, depth + 0.02, (x0 + xb) / 2, high + 0.05, wall - s * (depth / 2), [skip]);
  cube(h.white, xb - x0 + 0.04, 0.12, depth - 0.1, (x0 + xb) / 2, 0.06, wall - s * (depth / 2 - 0.05), [skip, '-v']);
  for (let i = 0; i <= 3; i += 1) cube(h.white, 0.05, high, depth, x0 + i * each, high / 2, wall - s * (depth / 2), [skip]);
}

// The pit under the hatch, the hatch's two white leaves, and the generator in its cradle: an
// octagonal white casing in eight staves along the ship, its blue core showing through the slots
// between them, closed at each end by a white octagon with an angular plate on it, raised on two
// rams from the pit's floor.
function generator(zone, h, shared) {
  const [px, pz] = HATCH.at;
  const [hx, hz] = HATCH.half;
  const floorY = -HATCH.pit;
  for (const s of [-1, 1]) {
    quad(h.dark, [[px + s * hx, floorY, pz - hz], [px + s * hx, floorY, pz + hz], [px + s * hx, 0, pz + hz], [px + s * hx, 0, pz - hz]], [-s, 0, 0]);
    quad(h.dark, [[px - hx, floorY, pz + s * hz], [px + hx, floorY, pz + s * hz], [px + hx, 0, pz + s * hz], [px - hx, 0, pz + s * hz]], [0, 0, -s]);
  }
  quad(h.dark, [[px - hx, floorY, pz - hz], [px + hx, floorY, pz - hz], [px + hx, floorY, pz + hz], [px - hx, floorY, pz + hz]], [0, 1, 0]);
  const core = new THREE.MeshBasicMaterial({ color: '#1D3A4A', toneMapped: false });
  const ring = bin();
  for (const s of [-1, 1]) {
    cube(ring, 0.02, 0.03, 2 * hz - 0.04, px + s * (hx - 0.012), floorY + 0.12, pz, [s > 0 ? '+u' : '-u']);
    cube(ring, 2 * hx - 0.04, 0.03, 0.02, px, floorY + 0.12, pz + s * (hz - 0.012), [s > 0 ? '+w' : '-w']);
  }
  mesh(zone, ring, core, 'naboo-hold-pit-light');
  const lift = new THREE.Group();
  lift.name = 'naboo-hold-generator';
  lift.position.set(px, GEN.low, pz);
  zone.add(lift);
  const g = { white: bin(), dark: bin() };
  const r = GEN.r;
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU + Math.PI / 8;
    block(g.white, [Math.cos(a) * r, Math.sin(a) * r, 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [0.025, r * Math.tan(Math.PI / 8) * 0.78, GEN.half]);
  }
  const corner = (r + 0.03) / Math.cos(Math.PI / 8);
  const oct = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU + Math.PI / 8) * corner, Math.sin((k / 8) * TAU + Math.PI / 8) * corner]);
  for (const e of [-1, 1]) {
    plate(g.white, oct, [0, 0, e * (GEN.half + 0.05)], [e, 0, 0], [0, 1, 0], [0, 0, e], 0.05);
    plate(g.white, [[-0.2, -0.1], [0.1, -0.1], [0.2, 0.02], [0.2, 0.14], [-0.12, 0.14], [-0.2, 0.06]], [0, 0, e * (GEN.half + 0.075)], [e, 0, 0], [0, 1, 0], [0, 0, e], 0.02);
  }
  cube(g.dark, 0.7, 0.04, 2 * GEN.half + 0.2, 0, -GEN.foot + 0.02, 0);
  for (const e of [-1, 1]) cube(g.white, 0.12, GEN.foot - r - 0.02, 0.12, 0, -(GEN.foot + r) / 2 + 0.01, e * (GEN.half - 0.1));
  mesh(lift, g.white, shared.white, 'naboo-hold-generator-casing');
  mesh(lift, g.dark, shared.machinery, 'naboo-hold-generator-cradle');
  const heart = bin();
  rod(heart, [0, 0, -GEN.half], [0, 0, GEN.half], r * 0.78, 16);
  mesh(lift, heart, core, 'naboo-hold-generator-core');
  const rams = [-0.35, 0.35].map((dz) => {
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8, 1, true), shared.silver);
    ram.position.set(px, 0, pz + dz);
    ram.name = 'naboo-hold-generator-ram';
    zone.add(ram);
    return ram;
  });
  // The leaves: each hinged along its outer edge, swinging up and over toward it.
  const leaves = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(px + s * hx, 0, pz);
    hinge.userData.side = s;
    zone.add(hinge);
    const plates = { white: bin(), machinery: bin() };
    cube(plates.white, hx - 0.01, 0.03, 2 * hz - 0.02, -s * (hx / 2 + 0.005), 0, 0);
    cube(plates.machinery, 0.02, 0.006, 2 * hz - 0.14, -s * (hx - 0.06), 0.016, 0, ['-v']);
    cube(plates.machinery, hx - 0.14, 0.006, 0.02, -s * (hx / 2 + 0.005), 0.016, 0, ['-v']);
    for (const [name, heap] of Object.entries(plates)) mesh(hinge, heap, shared[name], `naboo-hold-hatch-${name}`);
    return hinge;
  });
  hitBox(zone, 'naboo-hold-hyperdrive', 2 * hx + 0.1, 0.7, 2 * hz + 0.1, px, 0.35, pz);
  return { core, generator: lift, rams, leaves };
}

///////////////
// Build
///////////////

let held = null;

export function build({ zones }) {
  const zone = zones.hold;
  const shared = fabric();
  const materials = {
    slate: shared.slate,
    wall: shared.bulkhead,
    cove: shared.bulkheadPlain,
    white: shared.white,
    black: shared.black,
    leather: std('#2B2C31', { rough: 0.38, metal: 0.12, flat: false }),
    glowBack: std('#1C2230', { rough: 0.7, metal: 0.2, emissive: '#16264A', ei: 1 }),
    dark: shared.machinery,
    silver: shared.silver,
    plates: painted(housingPlate, [256, 256], { rough: 0.45, metal: 0.05 }),
    inlay: shared.stripe,
    lampWhite: shared.lampWhite,
    lampRed: shared.lampRed,
    lampGreen: shared.lampGreen,
    blue: shared.lampBlue,
  };
  // The hold's heaps and the bay's, each made into meshes of their own, so each area's triangles
  // can be told apart.
  const f = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const h = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  floor(f);
  walls(f);
  for (const s of [-1, 1]) for (const z of RIBS) rib(f, s, z);
  for (const z of RIBS) cube(f.white, 2 * EDGE, 0.08, 0.16, 0, ROOF - 0.04, z, ['+v']);
  forward(f);
  aft(f);
  fittings(f);
  for (const z of JAMBS) jamb(f, z);
  const mid = (DESKS.from + DESKS.to) / 2;
  desk(f, zone, DESKS.from, mid - 0.04);
  desk(f, zone, mid + 0.04, DESKS.to);
  cube(f.white, DESKS.depth - 0.05, DESKS.top, 0.08, W - DESKS.depth / 2 + 0.02, DESKS.top / 2, mid);
  for (const at of SEATS) chair(f, at);
  screens(f, zone);
  const drop = shaft(f, zone, shared);
  bay(h);
  const hyper = generator(zone, h, shared);
  for (const name of Object.keys(materials)) {
    mesh(zone, f[name], materials[name], `naboo-hold-${name}`);
    const made = mesh(zone, h[name], materials[name], `naboo-hyperdrive-${name}`);
    if (made) made.userData.area = 'hyperdrive';
  }
  hitBox(zone, 'naboo-hold-bench', 0.6, 1.1, 0.6, SEATS[1][0] - 0.05, 0.55, SEATS[1][1]);
  // The lamps: the ceiling disc's pool over the middle, the light off the panel of screens over the
  // desks, the shaft's own white light; and the hyperdrive bay's blue glow, low until the generator
  // is raised. The soft fill is the whole inside's (naboo.js).
  const point = (color, power, reach, at) => {
    const lamp = new THREE.PointLight(color, power, reach, 1.4);
    lamp.position.set(...at);
    zone.add(lamp);
    return lamp;
  };
  const lamps = [
    point('#F2E8DE', 2.8, 7.5, [HOLD.disc.at[0], 2.5, HOLD.disc.at[2]]),
    point('#E6EAF0', 1.5, 3.8, [W - 0.9, 1.85, SCREENS.at[2]]),
    point('#F4EEE8', 1.8, 3.2, [SHAFT.at[0], 2.0, SHAFT.at[1] + 0.1]),
  ];
  const power = lamps.map((lamp) => lamp.intensity);
  const glow = point(GLOWS.blue, 0.5, 4.5, BAY.lamp);
  glow.userData.area = 'hyperdrive';
  held = {
    lamps,
    power,
    glow,
    lift: { at: 0, want: false, seconds: SECONDS.lift, ...drop },
    hyper: { at: 0, want: false, seconds: SECONDS.hyper, ...hyper },
    last: null,
    phase: 'docked',
    dipAt: -99,
    shown: { rise: -1, open: -1, hatch: -1, raise: -1, colours: '' },
  };
  pose(held, 0, {});
  return held;
}

///////////////
// Moving
///////////////

const AMBER = new THREE.Color('#FFB627');
const AMBER_DIM = new THREE.Color('#4A3410');
const RED = new THREE.Color('#FF3A24');
const RED_DARK = new THREE.Color('#3A0E0A');
const SKY_SHUT = new THREE.Color('#1C2026');
const SKY_OPEN = new THREE.Color('#DCEBFA');
const CORE_COLD = new THREE.Color('#1D3A4A');
const CORE_HOT = new THREE.Color(GLOWS.blue);
const SHADES = [AMBER, AMBER_DIM, RED, RED_DARK];
const COUNT = 4;                                    // the tell-tales by the shaft's mouth, and round the platform

// Everything that follows the platform, the hatch and the lamps, at time t. What moves is set only
// when it has moved, and the tell-tales' colours are written only when one of them changes.
function pose(own, t, drive) {
  const { lift, hyper } = own;
  // The platform: the iris opens over the first fifth, the platform rises up the shaft over the next
  // three, and the light over the iris comes up with it. Coming down, the same backward.
  const open = ease(lift.at / 0.2);
  const rise = ease((lift.at - 0.2) / 0.6);
  if (open !== own.shown.open) {
    own.shown.open = open;
    lift.state.open = open;
    lift.blades.redo();
    lift.sky.color.copy(SKY_SHUT).lerp(SKY_OPEN, open);
  }
  if (rise !== own.shown.rise) {
    own.shown.rise = rise;
    lift.state.rise = rise;
    lift.group.position.y = rise * SHAFT.rise;
  }
  // The hatch: its leaves swing up over the first third, then the generator is raised out of its
  // pit on its rams; its core and the bay's lamp come up with it, humming. Down, the same backward.
  const hatch = ease(hyper.at / 0.35);
  const raise = ease((hyper.at - 0.35) / 0.65);
  if (hatch !== own.shown.hatch) {
    own.shown.hatch = hatch;
    for (const leaf of hyper.leaves) leaf.rotation.z = -leaf.userData.side * LEAF_SWING * hatch;
  }
  if (raise !== own.shown.raise) {
    own.shown.raise = raise;
    const y = GEN.low + (GEN.high - GEN.low) * raise;
    hyper.generator.position.y = y;
    const reach = Math.max(0.01, y - GEN.foot + HATCH.pit);
    for (const ram of hyper.rams) {
      ram.scale.y = reach;
      ram.position.y = -HATCH.pit + reach / 2;
    }
  }
  const panel = Math.max(raise, hatch * 0.3);
  const hum = 0.92 + 0.05 * Math.sin(t * 9.0) + 0.03 * Math.sin(t * 23.0 + 1.3);
  hyper.core.color.copy(CORE_COLD).lerp(CORE_HOT, panel * hum);
  own.glow.intensity = 0.5 + 3.6 * panel * hum;
  // The ceiling lamps dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 1.1 ? Math.sin((Math.PI * since) / 1.1) * (0.75 + 0.25 * Math.sin(since * 37)) : 0;
  own.lamps.forEach((lamp, i) => {
    lamp.intensity = own.power[i] * (1 - 0.7 * dip);
  });
  // The tell-tales: amber at rest; a sweep while the ship flies up or down; blinking red, one after
  // another, while a session waits on the owner.
  const paint = (colors, i, colour) => {
    const each = colors.length / 3 / COUNT;
    for (let k = 0; k < each; k += 1) {
      const at = (i * each + k) * 3;
      colors[at] = colour.r;
      colors[at + 1] = colour.g;
      colors[at + 2] = colour.b;
    }
  };
  const moving = drive.phase === 'lift' || drive.phase === 'land';
  const colours = Array.from({ length: COUNT }, (_, i) => {
    if (drive.cloister) return blink(t, true, i * 0.25) ? RED : RED_DARK;
    if (moving) return Math.floor(t * 6) % COUNT === i ? AMBER : AMBER_DIM;
    return AMBER;
  });
  const key = colours.map((colour) => SHADES.indexOf(colour)).join();
  if (key === own.shown.colours) return;
  own.shown.colours = key;
  colours.forEach((colour, i) => {
    paint(lift.colors, i, colour);
    paint(lift.rimColors, i, colour);
  });
  lift.tells.geometry.attributes.color.needsUpdate = true;
  lift.rimLamps.geometry.attributes.color.needsUpdate = true;
}

const go = (entry, dt) => {
  const step = dt / entry.seconds;
  entry.at = entry.want ? Math.min(1, entry.at + step) : Math.max(0, entry.at - step);
};
const aim = (own, which, state) => {
  if (own?.[which]) own[which].want = !!state?.on;
};

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hold-droid-lift', part: 'naboo-hold-droid-control', kind: 'lift', label: 'Droid elevator: raise the empty bay', seconds: SECONDS.lift,
    tip: () => (held?.lift.want ? 'Droid elevator: lower it' : 'Droid elevator: raise the empty bay'),
    move: (p, own, state) => aim(own, 'lift', state),
  },
  {
    id: 'hold-hyperdrive', part: 'naboo-hold-hyperdrive', kind: 'hatch', label: 'Hyperdrive generator: raise it from its hatch', seconds: SECONDS.hyper,
    tip: () => (held?.hyper.want ? 'Hyperdrive generator: lower it into its hatch' : 'Hyperdrive generator: raise it from its hatch'),
    move: (p, own, state) => aim(own, 'hyper', state),
  },
  { id: 'hold-bench', part: 'naboo-hold-bench', kind: 'seat', act: 'sit', label: 'Desk chair: sit down', seat: HOLD.chairSeat },
];

export function idle(t, own, drive = {}) {
  if (!own?.lift) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  go(own.lift, dt);
  go(own.hyper, dt);
  pose(own, t, drive);
}

export function cockpit() {
  return {};
}
