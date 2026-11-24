// The main hold, as The Mandalorian shows it (frames 35 to 41, 44): a narrow, low, dim bay from the
// stern doorway to the forward bulkhead, heavy portal frames standing across it every 1.5 m, their
// faces bevelled back to the walls with a long rounded slot down each upright, a long inset panel
// on each chamfer and a round lamp at each upper corner; dark louvred panels recessed between the
// frames, olive-black plate overhead with raised panels, a dark deck with the octagonal hatch in it
// glowing white round its rim. Lit in pools under the frames, dark between.
//
// To port, aft to forward: two bounties in carbonite hung high on low racks, the third rack empty
// for the next (frames 37, 41); the carbon-freezing chamber, a tall dark recess with a green strip
// on its frame (frame 40); shelves and hanging kit (frame 36), and the red case on the deck. To
// starboard: crates under sagging rope nets aft and more nets slung overhead (frames 37, 39); the
// weapons locker opposite the chamber, its door swinging open on racked blasters lit inside (frame
// 38); crates and a tall cabinet forward. The forward bulkhead's frame opens into the alcove
// (bunk.js), the refresher seen through it (frame 35).
//
// Working: the locker's door swings open and its inside lights; the chamber fills with vapour, a
// block of carbonite rises in it, comes out, is carried aft and hung on the empty rack, whose lamp
// turns green, and worked again it is taken back. While a session waits on the owner the slabs'
// red tell-tales blink; the nets sway as the ship shakes, and the pools dip once as it lifts.
//
// Small parts are gathered into one heap for each material, so the hold draws in a few calls.
// Everything is in the room's coordinates (plan.js): the hold's deck at y = 0, +x port.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { HOLD, FRAME, FIT, ALCOVE, STERN, alcoveWall } from './plan.js';
import { LAMPS, bin, block, cube, rod, quad, mesh, hitBox, portal, roundLamp, painted, grime, surfaces, stencil, blink, hash, unit } from './kit.js';

const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AFT = STERN.z;                                // the aft bulkhead, ramp.js's
const FORE = HOLD.fore;                             // the forward bulkhead's face
const SHOULDER = 1.9;                               // where the walls between the frames turn in
const TOP = 1.05;                                   // and where they meet the ceiling, either side
const D0 = HOLD.depth / 2;                          // a frame's faces, either side of its middle
const D1 = 0.33;                                    // where its bevel meets the walls
const WALK = HOLD.half - HOLD.clear;                // the floor either side of the middle
const CLEAR = HOLD.clear;                           // how far every block stands out from what it fences

// The frame's opening and the walls' section, port half, as [x, y]: the bevel runs between them.
const INNER = [[HOLD.half, 0], [HOLD.half, HOLD.shoulder], [HOLD.chamfer, HOLD.head]];
const OUTER = [[HOLD.panel, 0], [HOLD.panel, SHOULDER], [TOP, HOLD.roof]];

// The bays between the frames, as [z0, z1] of their open stretch, the aft bulkhead to the forward.
const STOPS = [AFT, ...HOLD.frames, FORE];
const BAYS = STOPS.slice(0, -1).map((z, i) => [i === 0 ? z : z + D1, i === STOPS.length - 2 ? STOPS[i + 1] : STOPS[i + 1] - D1]);

// The chamber and the locker stand in the same bay, either side: their housings fill it between
// the frames' faces, flush with the frames.
const CH = FIT.chamber;
const LK = FIT.locker;
const HOUSED = HOLD.frames.findIndex((z) => z > CH.from);                // the frame forward of the housed bay, and the bay's index
const HOUSE = [HOLD.frames[HOUSED - 1] + D0, HOLD.frames[HOUSED] - D0];  // the housings' run, z
const HOUSE_TOP = 2.32;                                                  // where the housings' faces turn in to the ceiling
const CH_MID = (CH.from + CH.to) / 2;
const CH_OPEN = [CH.from + 0.1, CH.to - 0.1];       // the chamber's opening, z
const CH_BACK = CH.x + CH.deep;
const LK_OPEN = [LK.from + 0.15, LK.to - 0.15];     // the locker's opening, z
const LK_BACK = LK.x - LK.deep;
const LK_LOW = 0.1;                                 // its sill
const LK_HIGH = LK.high - 0.1;                      // and its head

// The bounties: slabs hung high on low racks, faces toward the hold.
const SLAB = FIT.slabs;
const SLAB_Y = SLAB.low + SLAB.tall / 2;            // a hung slab's middle
const EMPTY = SLAB.bays[SLAB.empty];                // the rack waiting for the next
const OUT_X = 1.2;                                  // the fresh slab's middle as it is carried aft, clear of the frames
const LOW_Y = 0.98;                                 // and its height then, under the frames' chamfers

// The lamps: each pool's power, and how far it reaches.
const POOL = { power: 5.0, reach: 6.5, decay: 1.7 };

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'hold',
    name: 'Main hold',
    zone: 'hold',
    budget: 30000,
    lights: 3,
    spawn: { at: [0, 0, -8.6], facing: Math.PI },
    // The floor runs on a little under the ramp's sill and through the forward bulkhead's opening
    // into the alcove, so both join it at the deck.
    shapes: [
      { kind: 'rect', at: [0, (-10.25 + FORE + 0.15) / 2], half: [WALK, (FORE + 0.15 + 10.25) / 2], y: 0 },
    ],
    blocks: [
      { kind: 'rect', at: [1.46, (SLAB.bays[0] + SLAB.bays[2]) / 2], half: [0.45 + 0.01, (SLAB.bays[2] - SLAB.bays[0]) / 2 + SLAB.wide / 2 + CLEAR - 0.1] },  // the slabs and their racks
      { kind: 'rect', at: [1.46, (FIT.shelves.from + FIT.shelves.to) / 2], half: [0.5, (FIT.shelves.to - FIT.shelves.from) / 2 + CLEAR] },                    // the shelves
      { kind: 'rect', at: [FIT.redCase[0], FIT.redCase[2]], half: [0.25 + CLEAR, 0.18 + CLEAR] },                                                             // the red case
      { kind: 'rect', at: [-1.5, (FIT.nets.from + FIT.nets.to) / 2], half: [0.45 + CLEAR, (FIT.nets.to - FIT.nets.from) / 2 + CLEAR] },                       // crates under the nets
      { kind: 'rect', at: [-1.45, -1.65], half: [0.3 + CLEAR, 0.42 + CLEAR] },                                                                                // crates forward
      { kind: 'rect', at: [-1.45, -0.15], half: [0.2 + CLEAR, 0.42 + CLEAR] },                                                                                // the tall cabinet
      { kind: 'rect', at: [1.31, (BAYS[1][0] + BAYS[1][1] - 0.05) / 2], half: [0.19 + CLEAR, (BAYS[1][1] - BAYS[1][0] - 0.15) / 2 + CLEAR] },                // the hard case by the doorway
      ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * ALCOVE.opening.half, FORE - 0.085], half: [0.16, 0.235] })),                                    // the forward bulkhead's jambs
    ],
    anchors: {
      locker: { at: [-0.7, 0, CH_MID], facing: Math.PI / 2 },
      carbonite: { at: [0.7, 0, CH_MID], facing: -Math.PI / 2 },
      hatch: { at: [0, 0, FIT.deckHatch.at[1] - 1.0], facing: Math.PI },
    },
  },
];
export const DOORWAYS = [];

///////////////
// Pieces
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mid = (...p) => [0, 1, 2].map((d) => p.reduce((sum, q) => sum + q[d], 0) / p.length);

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(0, 0);
  }
}

// A flat loop of points filled from its middle.
function fan(into, loop, facing) {
  const c = mid(...loop);
  loop.forEach((p, i) => tri(into, c, p, loop[(i + 1) % loop.length], facing));
}

// The strip between two loops of as many points each.
function band(into, a, b, facing) {
  a.forEach((p, i) => {
    const j = (i + 1) % a.length;
    const out = typeof facing === 'function' ? facing(p, i) : facing;
    quad(into, [p, a[j], b[j], b[i]], out);
  });
}

// A rounded slot `long` by `wide` about m in the plane of `across` and `along`: its ends half rounds.
function stadium(m, across, along, long, wide, segs = 4) {
  const r = wide / 2;
  const top = add(m, along, long / 2 - r);
  const foot = add(m, along, -(long / 2 - r));
  const at = (c, t) => add(add(c, across, r * Math.cos(t)), along, r * Math.sin(t));
  return [
    ...Array.from({ length: segs + 1 }, (_, k) => at(top, (k / segs) * Math.PI)),
    ...Array.from({ length: segs + 1 }, (_, k) => at(foot, Math.PI + (k / segs) * Math.PI)),
  ];
}

// A long hexagon about m, pointed at both ends of `along`.
const hexagon = (m, along, across, long, wide) => [
  add(m, along, long / 2),
  add(add(m, along, long / 2 - wide / 2), across, wide / 2),
  add(add(m, along, -(long / 2 - wide / 2)), across, wide / 2),
  add(m, along, -long / 2),
  add(add(m, along, -(long / 2 - wide / 2)), across, -wide / 2),
  add(add(m, along, long / 2 - wide / 2), across, -wide / 2),
];

// An inset panel on a face whose normal is n: its dark middle a hair off the face, a raised lip
// round it, and the lip's outer wall down to the face. `make(grow)` gives the loop grown by `grow`.
function inset(of, make, n, dark = 'recess', lip = 'frame') {
  const inner = make(0).map((p) => add(p, n, 0.006));
  const outer = make(0.035).map((p) => add(p, n, 0.014));
  const foot = make(0.035).map((p) => add(p, n, 0.001));
  fan(of(dark), inner, n);
  band(of(lip), outer, inner, n);
  const c = mid(...foot);
  band(of(lip), foot, outer, (p) => unit(sub(p, c)));
}

// A three.js shape put into a heap, moved, turned and sized.
function put(into, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
  flat.applyMatrix4(matrix);
  const { position, normal, uv } = flat.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}

// A rounded lump about c, stretched `size` along the three axes given: a sphere, or a capsule.
const BALL = new THREE.SphereGeometry(1, 9, 6);
const POD = new THREE.CapsuleGeometry(1, 2, 1, 6);
function lump(into, c, axes, size, shape = BALL) {
  const [u, v, w] = axes.map((a) => new THREE.Vector3(...unit(a)));
  const matrix = new THREE.Matrix4().makeBasis(u, v, w).scale(new THREE.Vector3(...size)).setPosition(...c);
  const flat = shape.toNonIndexed().applyMatrix4(matrix);
  const { position, normal } = flat.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
  flat.dispose();
}

// A rounded limb from a to b, flattened `proud` along x.
function limb(into, a, b, r, proud = 0.5) {
  const along = sub(b, a);
  const long = Math.hypot(...along);
  const side = unit(cross(X, along));
  lump(into, mid(a, b), [X, along, side], [r * proud, long / 4, r], POD);
}

// Flat rectangles square to the room: across x at z, along z at x, level at y.
const atZ = (into, z, x0, x1, y0, y1, facing, uv) => quad(into, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, facing], uv);
const atX = (into, x, z0, z1, y0, y1, facing, uv) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0], uv);
const atY = (into, y, x0, x1, z0, z1, facing) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, facing, 0]);

// The heaps of one build, one for each material, made into meshes at the end.
function heaps() {
  const all = {};
  return { all, of: (name) => (all[name] ??= bin()) };
}

///////////////
// The frames
///////////////

// A frame at z: the heavy band round its opening (kit.portal), and both its faces bevelled back to
// the walls and the ceiling, each upright's bevel with a long rounded slot, each chamfer's with a
// long inset panel, a round lamp at each upper corner, and the frame's foot across the deck.
// `skip` names the sides (1 port, -1 starboard) of each face (-1 aft, 1 forward) left to a
// housing that stands against it.
function frame(of, z, skip = []) {
  portal(of('frame'), z, FRAME, 0.14, HOLD.depth);
  cube(of('rim'), 2 * HOLD.half, 0.012, HOLD.depth + 0.06, 0, 0.006, z, ['-v']);
  for (const s of [-1, 1]) {
    const zi = z + s * D0;
    const zo = z + s * D1;
    for (const sx of [-1, 1]) {
      if (skip.some(([face, side]) => face === s && side === sx)) continue;
      const I = INNER.map(([x, y]) => [sx * x, y, zi]);
      const O = OUTER.map(([x, y]) => [sx * x, y, zo]);
      quad(of('frame'), [I[0], I[1], O[1], O[0]], [-sx, 0, s * 0.5]);
      quad(of('frame'), [I[1], I[2], O[2], O[1]], [-sx, -1, s]);
      // The slot down the upright's bevel, the inset panel along the chamfer's, and the lamp.
      const across = unit(sub(O[0], I[0]));
      const n = unit([-sx * 0.24, 0, s * 0.12]);
      const m = mid(I[0], O[0]);
      inset(of, (g) => stadium([m[0], 0.98, m[2]], across, Y, 1.16 + g, 0.08 + g), n);
      const along = unit(sub(I[2], I[1]));
      const toward = unit(sub(mid(O[1], O[2]), mid(I[1], I[2])));
      const chamfer = mid(I[1], I[2], O[1], O[2]);
      const nc = unit(cross(along, toward));
      const face = dot(nc, [-sx, -1, s]) >= 0 ? nc : nc.map((v) => -v);
      const c = add(chamfer, along, 0.08);
      inset(of, (g) => hexagon(c, along, toward, 0.42 + g, 0.09 + g), face);
      roundLamp(of('rim'), of('lens'), add([m[0], 1.74, m[2]], n, 0.005), add(n, [0, -0.35, 0]), 0.068);
    }
    // The head's bevel up to the ceiling.
    quad(of('frame'), [[-HOLD.chamfer, HOLD.head, zi], [HOLD.chamfer, HOLD.head, zi], [TOP, HOLD.roof, zo], [-TOP, HOLD.roof, zo]], [0, -1, s]);
  }
}

///////////////
// Between the frames
///////////////

// One side of a bay between the frames: a kick plate, the louvred panel recessed in a lipped
// surround, the plate over it, the wall turning in to the ceiling, and, by its forward edge, a
// conduit clamped up the wall.
function wall(of, sx, z0, z1, seed) {
  const x = sx * HOLD.panel;
  const [a, b] = [z0 + 0.06, z1 - 0.06];
  atX(of('olive'), x, z0, z1, 0, 0.24, -sx);
  cube(of('frame'), 0.03, 0.04, z1 - z0, x - sx * 0.015, 0.24, (z0 + z1) / 2);
  atX(of('olive'), x, z0, z1, 1.74, SHOULDER, -sx);
  for (const [p, q] of [[z0, a], [b, z1]]) atX(of('olive'), x, p, q, 0.24, 1.74, -sx);
  const tall = 1.74 - 0.26;
  atX(of('louvre'), x + sx * 0.02, a, b, 0.26, 1.74, -sx, sx > 0 ? [[0, 0], [1, 0], [1, tall / 1.05], [0, tall / 1.05]] : [[1, 0], [0, 0], [0, tall / 1.05], [1, tall / 1.05]]);
  for (const [p, q] of [[a, a + 0.03], [b - 0.03, b]]) cube(of('frame'), 0.03, tall + 0.03, q - p, x - sx * 0.005, 0.26 + tall / 2, (p + q) / 2);
  for (const y of [0.25, 1.75]) cube(of('frame'), 0.03, 0.03, b - a, x - sx * 0.005, y, (a + b) / 2);
  quad(of('olive'), [[x, SHOULDER, z0], [x, SHOULDER, z1], [sx * TOP, HOLD.roof, z1], [sx * TOP, HOLD.roof, z0]], [-sx, -1, 0]);
  const cz = z1 - 0.12;
  rod(of('pipe'), [sx * 1.585, 0.3, cz], [sx * 1.585, 1.86, cz], 0.016, 6);
  for (const y of [0.55, 1.15, 1.7]) cube(of('rim'), 0.05, 0.035, 0.05, sx * 1.6, y, cz);
  if (hash(seed) < 0.5) {
    cube(of('slabBox'), 0.08, 0.2, 0.16, sx * 1.57, 1.92, (z0 + z1) / 2 + 0.1, [sx > 0 ? '+u' : '-u']);
    cube(of('amberLamp'), 0.008, 0.02, 0.02, sx * 1.527, 1.96, (z0 + z1) / 2 + 0.06);
  }
}

// The ceiling of a bay: olive plate, and a raised long hexagonal panel across it (frame 44).
function ceiling(of, z0, z1) {
  atY(of('olive'), HOLD.roof, -TOP, TOP, z0, z1, -1);
  const c = [0, HOLD.roof - 0.025, (z0 + z1) / 2];
  const loop = hexagon(c, X, Z, 1.7, z1 - z0 - 0.26);
  fan(of('frame'), loop, [0, -1, 0]);
  const over = loop.map((p) => [p[0], HOLD.roof, p[2]]);
  band(of('frame'), loop, over, (p) => unit([p[0] - c[0], 0, p[2] - c[2]]));
  for (const x of [-0.45, 0.45]) cube(of('rim'), 0.025, 0.012, z1 - z0 - 0.5, x, HOLD.roof - 0.031, c[2]);
}

// The deck: dark plate with a hole for the hatch, and a dim lamp strip along each side in each bay
// (frame 39).
function deck(of) {
  const [hx, hz] = FIT.deckHatch.at;
  const A = FIT.deckHatch.r + 0.07;
  const W = HOLD.panel;
  atY(of('deck'), 0, -W, W, AFT, hz - A, 1);
  atY(of('deck'), 0, -W, W, hz + A, FORE, 1);
  atY(of('deck'), 0, -W, hx - A, hz - A, hz + A, 1);
  atY(of('deck'), 0, hx + A, W, hz - A, hz + A, 1);
  const s = A * Math.tan(Math.PI / 8);
  for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) tri(of('deck'), [hx + u * A, 0, hz + v * s], [hx + u * A, 0, hz + v * A], [hx + u * s, 0, hz + v * A], Y);
  for (const [z0, z1] of BAYS) {
    if (z1 - z0 < 0.5) continue;
    for (const sx of [-1, 1]) cube(of('dimStrip'), 0.03, 0.008, z1 - z0 - 0.3, sx * 1.38, 0.004, (z0 + z1) / 2, ['-v']);
  }
}

// The octagon about the deck hatch's middle with half-width `r` across its flats, at y.
const octagon = (r, y) => Array.from({ length: 8 }, (_, k) => {
  const t = Math.PI / 8 + (k * Math.PI) / 4;
  const far = r / Math.cos(Math.PI / 8);
  return [FIT.deckHatch.at[0] + far * Math.cos(t), y, FIT.deckHatch.at[1] + far * Math.sin(t)];
});

// The hatch in the deck: a bevelled octagonal rim, its inner walls and a ring at their foot glowing
// white, and the dark cover sunk inside with its bars and grips (frame 39), SUNK under the deck:
// shallow enough to be stood on as deck.
const SUNK = 0.04;
function deckHatch(of) {
  const A = FIT.deckHatch.r + 0.07;
  const [hx, hz] = FIT.deckHatch.at;
  const out = (p) => unit([p[0] - hx, 0.4, p[2] - hz]);
  const inward = (p) => unit([hx - p[0], 0.2, hz - p[2]]);
  band(of('frame'), octagon(A, 0), octagon(A - 0.06, 0.035), out);
  band(of('frame'), octagon(A - 0.06, 0.035), octagon(A - 0.13, 0.035), [0, 1, 0]);
  band(of('hatchGlow'), octagon(A - 0.13, 0.035), octagon(A - 0.17, -SUNK), inward);
  band(of('hatchGlow'), octagon(A - 0.17, -SUNK), octagon(A - 0.23, -SUNK), [0, 1, 0]);
  fan(of('rim'), octagon(A - 0.23, -SUNK), [0, 1, 0]);
  // Breaks in the glow where the rim's lugs stand, as frame 39 shows it in segments.
  for (let k = 0; k < 8; k += 2) {
    const t = (k * Math.PI) / 4;
    block(of('frame'), [hx + (A - 0.16) * Math.cos(t), -0.01, hz + (A - 0.16) * Math.sin(t)], [[Math.cos(t), 0, Math.sin(t)], Y, [-Math.sin(t), 0, Math.cos(t)]], [0.04, 0.045, 0.05], ['-v']);
  }
  for (const t of [0, Math.PI / 2]) block(of('frame'), [hx, 0.006 - SUNK, hz], [[Math.cos(t), 0, Math.sin(t)], Y, [-Math.sin(t), 0, Math.cos(t)]], [A - 0.24, 0.012, 0.03], ['-v']);
  for (const u of [-1, 1]) {
    rod(of('pipe'), [hx + u * 0.2, 0.025 - SUNK, hz - 0.08], [hx + u * 0.2, 0.025 - SUNK, hz + 0.08], 0.012, 5);
  }
}

///////////////
// The forward bulkhead
///////////////

// The forward bulkhead at z FORE: its aft face round the opening into the alcove, a heavy frame
// round the opening, the opening's cheeks through its thickness, and its forward face, as the
// alcove sees it, out to the alcove's walls and up to its roof.
const OPEN = ALCOVE.opening;
const OPENING = [[-OPEN.half, 0], [OPEN.half, 0], [OPEN.half, OPEN.high - 0.3], [OPEN.half - 0.3, OPEN.high], [-(OPEN.half - 0.3), OPEN.high], [-OPEN.half, OPEN.high - 0.3]];
const BULK = 0.12;                                  // its thickness

function bulkhead(of) {
  const z = FORE;
  const outer = [[HOLD.panel, 0], [HOLD.panel, SHOULDER], [TOP, HOLD.roof], [-TOP, HOLD.roof], [-HOLD.panel, SHOULDER], [-HOLD.panel, 0]];
  const inner = [OPENING[1], OPENING[2], OPENING[3], OPENING[4], OPENING[5], OPENING[0]];
  for (let i = 0; i < 5; i += 1) quad(of('olive'), [outer[i], outer[i + 1], inner[i + 1], inner[i]].map(([x, y]) => [x, y, z]), [0, 0, -1]);
  portal(of('frame'), z - 0.1, OPENING, 0.16, 0.2);
  // Two rounded slots and a lamp either side, as on the frames.
  for (const sx of [-1, 1]) {
    inset(of, (g) => stadium([sx * (OPEN.half + 0.16 + 0.08), 0.95, z - 0.2], X, Y, 1.1 + g, 0.07 + g), [0, 0, -1]);
    roundLamp(of('rim'), of('lens'), [sx * 1.0, HOLD.roof - 0.17, z - 0.004], [0, -0.3, -1], 0.06);
  }
  // The cheeks, through to its forward face.
  const n = OPENING.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [OPENING[i], OPENING[(i + 1) % n]];
    if (a[1] <= 0 && b[1] <= 0) continue;
    const toward = unit([-(b[1] - a[1]), b[0] - a[0], 0]);
    quad(of('frame'), [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + BULK], [a[0], a[1], z + BULK]], toward);
  }
  // The forward face, round the opening, out to the alcove's walls and up to its roof.
  const zf = z + BULK;
  const roof = ALCOVE.roof;
  for (const sx of [-1, 1]) {
    const side = sx > 0 ? 1 : -1;
    const rows = [0, 0.6, 1.2, OPEN.high - 0.3];
    for (let k = 0; k < rows.length - 1; k += 1) {
      const [y0, y1] = [rows[k], rows[k + 1]];
      quad(of('olive'), [[sx * OPEN.half, y0, zf], [sx * alcoveWall(zf, y0, side), y0, zf], [sx * alcoveWall(zf, y1, side), y1, zf], [sx * OPEN.half, y1, zf]], Z);
    }
    const y1 = OPEN.high - 0.3;
    const corner = [sx * (OPEN.half - 0.3), roof, zf];
    quad(of('olive'), [[sx * OPEN.half, y1, zf], [sx * alcoveWall(zf, y1, side), y1, zf], [sx * alcoveWall(zf, roof, side), roof, zf], corner], Z);
    tri(of('olive'), [sx * OPEN.half, y1, zf], corner, [sx * (OPEN.half - 0.3), OPEN.high, zf], Z);
  }
  atZ(of('olive'), zf, -(OPEN.half - 0.3), OPEN.half - 0.3, OPEN.high, roof, 1);
}

///////////////
// The bounties in carbonite
///////////////

// A slab of carbonite about c, its face toward -x (the hold): a block of dark bronze, cast rough,
// with a raised rim and a control box at each side with its lamps; and cast shallow in its face only
// what frame 41 shows of the one inside: a face turned aside, eyes screwed shut and mouth open,
// and two hands pressed forward beside it with their fingers spread, their wrists sinking back into
// the metal. The relief is one smooth surface over the face, in the slab's own cast plate, so it
// rises out of the metal with no seam. `seed` varies the pose.
function slab(of, c, seed) {
  const { tall, wide, thick } = SLAB;
  const at = (dx, dy, dz) => [c[0] + dx, c[1] + dy, c[2] + dz];
  const f = -thick / 2;
  cube(of('cast'), thick, tall, wide, ...c);
  for (const v of [-1, 1]) cube(of('bronze'), 0.035, 0.08, wide, ...at(f - 0.0175, v * (tall / 2 - 0.04), 0), ['+u']);
  for (const u of [-1, 1]) cube(of('bronze'), 0.035, tall - 0.16, 0.08, ...at(f - 0.0175, 0, u * (wide / 2 - 0.04)), ['+u']);
  for (const u of [-1, 1]) {
    cube(of('slabBox'), 0.05, 0.28, 0.09, ...at(f - 0.06, -0.05, u * (wide / 2 - 0.045)), ['+u']);
    cube(of('lampGreen'), 0.008, 0.024, 0.03, ...at(f - 0.086, 0.04, u * (wide / 2 - 0.045)));
    cube(of('red'), 0.008, 0.024, 0.03, ...at(f - 0.086, -0.02, u * (wide / 2 - 0.045)));
    for (let k = 0; k < 3; k += 1) cube(of('rim'), 0.006, 0.012, 0.06, ...at(f - 0.086, -0.08 - k * 0.04, u * (wide / 2 - 0.045)));
  }
  const jig = (k, size = 1) => (hash(seed * 13 + k) - 0.5) * size;
  const pose = {
    turn: 0.25 + jig(1, 0.2),
    fy: 0.5 + jig(2, 0.05),
    fz: jig(3, 0.04),
    hands: [[-1, 0.08 + jig(5, 0.05)], [1, -0.1 + jig(6, 0.05)]].map(([u, dy]) => ({ u, y: 0.5 + dy, z: u * (0.215 + jig(7 + u, 0.02)), lean: u * (0.12 + jig(9 + u, 0.1)) })),
  };
  const height = (y, z) => frozen(pose, y, z);
  const face = [c[0] + f, c[1], c[2]];
  const [y0, y1] = [pose.fy - 0.21, pose.fy + 0.16];
  carve(of('cast'), face, [y0, y1], [-0.135, 0.135], [0.013, 0.0115], height);
  for (const hand of pose.hands) {
    const z0 = hand.u > 0 ? 0.135 : hand.z - 0.09;
    const z1 = hand.u > 0 ? hand.z + 0.09 : -0.135;
    carve(of('cast'), face, [hand.y - 0.2, hand.y + 0.15], [z0, z1], [0.0155, 0.0095], height);
  }
}

// How far the relief stands out of a slab's face at (y, z), up and across its face from its middle.
const gauss = (d2) => Math.exp(-d2);
function along(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)));
  return { t, d2: (p[0] - a[0] - ab[0] * t) ** 2 + (p[1] - a[1] - ab[1] * t) ** 2 };
}
const ridge = (p, a, b, r, h) => h * gauss(along(p, a, b).d2 / (r * r));
const blob = (p, [y, z], [sy, sz], h) => h * gauss(((p[0] - y) / sy) ** 2 + ((p[1] - z) / sz) ** 2);

function frozen(pose, y, z) {
  // The face, in its own frame turned `turn` in the slab's face.
  const [dy, dz] = [y - pose.fy, z - pose.fz];
  const [cs, sn] = [Math.cos(pose.turn), Math.sin(pose.turn)];
  const q = [dy * cs + dz * sn, -dy * sn + dz * cs];
  let h = blob(q, [0, 0], [0.105, 0.075], 0.03);                          // the head
  h += blob(q, [-0.075, 0], [0.05, 0.06], 0.008);                         // the jaw
  for (const u of [-1, 1]) {
    h += ridge(q, [0.03, u * 0.012], [0.024, u * 0.055], 0.011, 0.009);   // the brows, knotted
    h -= blob(q, [0.008, u * 0.033], [0.011, 0.018], 0.009);              // the sockets
    h += ridge(q, [0.006, u * 0.021], [0.004, u * 0.047], 0.0045, 0.004); // the lids, screwed shut
    h += blob(q, [-0.018, u * 0.05], [0.024, 0.02], 0.006);               // the cheeks
    h += blob(q, [-0.04, u * 0.014], [0.008, 0.008], 0.004);              // the nostrils
    h += ridge(q, [-0.06, u * 0.045], [-0.03, u * 0.06], 0.008, -0.004);  // the folds from nose to mouth
  }
  h += ridge(q, [0.02, 0], [-0.036, 0], 0.011, 0.016);                    // the nose
  h += blob(q, [-0.036, 0], [0.012, 0.013], 0.006);
  h += ridge(q, [-0.053, -0.024], [-0.053, 0.024], 0.006, 0.005);         // the upper lip
  h -= blob(q, [-0.069, 0], [0.013, 0.025], 0.024);                       // the open mouth
  h += ridge(q, [-0.087, -0.02], [-0.087, 0.02], 0.007, 0.005);           // the lower lip
  h += blob(q, [-0.112, 0], [0.019, 0.024], 0.008);                       // the chin
  h += ridge(q, [-0.16, 0], [-0.24, 0], 0.04, 0.012);                     // the neck
  // The hands: palms pressed forward, the fingers spread up from them, the wrists sinking back.
  for (const hand of pose.hands) {
    const [cs2, sn2] = [Math.cos(hand.lean), Math.sin(hand.lean)];
    const [hy, hz] = [y - hand.y, z - hand.z];
    const p = [hy * cs2 + hz * sn2, -hy * sn2 + hz * cs2];
    h += blob(p, [0, 0], [0.045, 0.04], 0.016);
    h += ridge(p, [-0.18, 0.01 * hand.u], [-0.04, 0], 0.028, 0.011) * Math.min(1, (p[0] + 0.2) / 0.1);
    [0.044, 0.05, 0.047, 0.038].forEach((long, k) => {
      const spread = (k - 1.5) * 0.24;
      const root = [0.038, (k - 1.5) * 0.019];
      const tip = [root[0] + long * 2 * Math.cos(spread), root[1] + long * 2 * Math.sin(spread)];
      h += ridge(p, root, tip, 0.0095, 0.013);
    });
    const thumb = [-0.01, -hand.u * 0.04];
    h += ridge(p, thumb, [thumb[0] + 0.045, thumb[1] - hand.u * 0.035], 0.011, 0.012);
  }
  return Math.max(0, h);
}

// A smooth patch of relief on a face at `origin` whose outside is -x, over [y0, y1] by [z0, z1]
// from it, in steps of about [dy, dz]: each point stood out `height(y, z)` and shaded by its slope.
function carve(into, origin, [y0, y1], [z0, z1], [sy, sz], height) {
  const ny = Math.max(2, Math.round((y1 - y0) / sy));
  const nz = Math.max(2, Math.round(Math.abs(z1 - z0) / sz));
  const e = 0.002;
  const point = (i, k) => {
    const [y, z] = [y0 + ((y1 - y0) * i) / ny, z0 + ((z1 - z0) * k) / nz];
    const h = height(y, z);
    const n = unit([-1, -(height(y + e, z) - height(y - e, z)) / (2 * e), -(height(y, z + e) - height(y, z - e)) / (2 * e)]);
    return { p: [origin[0] - 0.0008 - h, origin[1] + y, origin[2] + z], n };
  };
  const grid = Array.from({ length: ny + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, k) => point(i, k)));
  const flip = z1 < z0;
  const push = (...corners) => {
    for (const { p, n } of flip ? corners.reverse() : corners) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(0, 0);
    }
  };
  for (let i = 0; i < ny; i += 1) {
    for (let k = 0; k < nz; k += 1) {
      const [a, b, c, d] = [grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]];
      push(a, b, c);
      push(a, c, d);
    }
  }
}

// The low rack under a slab, against the port wall: two legs, a cradle and its brace, a lamp on its
// front saying whether it holds one (`lamp`, a heap's name), and the clamps at the slab's corners.
function rack(of, z, lamp) {
  const x = SLAB.x;
  for (const u of [-1, 1]) {
    cube(of('frame'), 0.24, SLAB.low - 0.04, 0.07, x + 0.04, (SLAB.low - 0.04) / 2, z + u * 0.3);
    cube(of('rim'), 0.06, 0.07, 0.07, x - 0.04, SLAB.low + 0.02, z + u * (SLAB.wide / 2 - 0.02));
    cube(of('rim'), 0.06, 0.07, 0.07, x - 0.04, SLAB.low + SLAB.tall - 0.05, z + u * (SLAB.wide / 2 - 0.02));
  }
  cube(of('frame'), 0.28, 0.05, SLAB.wide + 0.08, x + 0.03, SLAB.low - 0.025, z);
  cube(of('frame'), 0.05, 0.04, 0.6, x - 0.08, 0.12, z);
  rod(of('pipe'), [x - 0.08, 0.14, z - 0.28], [x - 0.08, SLAB.low - 0.05, z + 0.28], 0.012, 5);
  cube(of('slabBox'), 0.03, 0.1, 0.16, x - 0.1, 0.28, z, ['+u']);
  cube(of(lamp), 0.008, 0.035, 0.08, x - 0.117, 0.3, z);
}

///////////////
// The carbon-freezing chamber and the weapons locker
///////////////

// A housing filling the bay between two frames on side sx, flush with their inner faces, round an
// opening [z0, z1] from y0 to y1: its face, its top turning in to the ceiling, and a heavy frame
// round the opening.
function housing(of, sx, [z0, z1], y0, y1) {
  const x = sx * HOLD.half;
  const [a, b] = HOUSE;
  atX(of('olive'), x, a, z0, 0, HOUSE_TOP, -sx);
  atX(of('olive'), x, z1, b, 0, HOUSE_TOP, -sx);
  atX(of('olive'), x, z0, z1, y1, HOUSE_TOP, -sx);
  if (y0 > 0) atX(of('olive'), x, z0, z1, 0, y0, -sx);
  quad(of('olive'), [[x, HOUSE_TOP, a], [x, HOUSE_TOP, b], [sx * TOP, HOLD.roof, b], [sx * TOP, HOLD.roof, a]], [-sx, -1, 0]);
  const t = 0.07;
  for (const z of [z0 - t / 2, z1 + t / 2]) cube(of('frame'), 0.05, y1 - y0 + 2 * t, t, x - sx * 0.025, (y0 + y1) / 2, z);
  cube(of('frame'), 0.05, t, z1 - z0, x - sx * 0.025, y1 + t / 2, (z0 + z1) / 2);
  if (y0 > 0) cube(of('frame'), 0.05, t, z1 - z0, x - sx * 0.025, y0 - t / 2 + 0.01, (z0 + z1) / 2);
  // A band across the face over the opening, and a stencil on it.
  cube(of('frame'), 0.03, 0.05, b - a, x - sx * 0.015, HOUSE_TOP - 0.03, (a + b) / 2);
}

// The chamber: a tall dark recess in the port wall behind its frame; inside, ribbed walls, a
// grating floor the vapour comes up through and a back of slats over a panel that glows as it
// works; the green strip and a column of amber lamps on the aft jamb; the control box and its
// lever on the forward one (frame 40).
function chamber(of) {
  const [z0, z1] = CH_OPEN;
  const x = CH.x;
  housing(of, 1, CH_OPEN, 0, CH.high);
  atZ(of('recess'), z0, x, CH_BACK, 0, CH.high, 1);
  atZ(of('recess'), z1, x, CH_BACK, 0, CH.high, -1);
  atY(of('recess'), CH.high, x, CH_BACK, z0, z1, -1);
  atY(of('recess'), 0.003, x, CH_BACK, z0, z1, 1);
  for (let k = 0; k < 9; k += 1) cube(of('rim'), CH.deep - 0.1, 0.02, 0.035, x + CH.deep / 2, 0.012, z0 + 0.08 + k * ((z1 - z0 - 0.16) / 8));
  for (const y of [0.5, 1.1, 1.7]) {
    for (const z of [z0 + 0.015, z1 - 0.015]) cube(of('frame'), CH.deep - 0.06, 0.05, 0.03, x + CH.deep / 2, y, z);
  }
  for (let k = 0; k < 10; k += 1) cube(of('frame'), 0.03, 0.04, z1 - z0 - 0.12, CH_BACK - 0.05, 0.22 + k * 0.2, (z0 + z1) / 2);
  cube(of('frame'), 0.05, 0.08, z1 - z0, x + 0.06, CH.high - 0.06, (z0 + z1) / 2);
  // The green strip, and the amber and red lamps over it, on the aft jamb.
  const jamb = z0 - 0.035;
  cube(of('greenStrip'), 0.012, 0.5, 0.026, x - 0.056, 1.05, jamb);
  for (let k = 0; k < 4; k += 1) cube(of('amberLamp'), 0.01, 0.018, 0.018, x - 0.056, 1.45 + k * 0.07, jamb);
  cube(of('red'), 0.01, 0.022, 0.022, x - 0.056, 1.78, jamb);
  // The control box on the forward side of the face.
  const zc = (z1 + HOUSE[1]) / 2;
  cube(of('slabBox'), 0.06, 0.4, 0.12, x - 0.03, 1.2, zc, ['+u']);
  for (let k = 0; k < 3; k += 1) cube(of(k === 1 ? 'red' : 'amberLamp'), 0.008, 0.018, 0.018, x - 0.064, 1.34, zc - 0.035 + k * 0.035);
  for (let k = 0; k < 3; k += 1) cube(of('rim'), 0.006, 0.014, 0.08, x - 0.064, 1.06 + k * 0.035, zc);
}

// What is racked in the locker (frame 38), against its lit back: pistols on white plates up top,
// two rifles across the middle, a pistol and thermal detonators on the shelf, ammunition below.
function pistol(of, x, y, z) {
  cube(of('pipe'), 0.035, 0.075, 0.17, x, y, z);
  cube(of('rifle'), 0.038, 0.02, 0.12, x, y - 0.02, z);
  rod(of('amban'), [x, y + 0.01, z + 0.08], [x, y + 0.01, z + 0.25], 0.014, 7);
  rod(of('amban'), [x, y + 0.01, z + 0.24], [x, y + 0.01, z + 0.27], 0.02, 7);
  rod(of('pipe'), [x, y + 0.055, z - 0.06], [x, y + 0.055, z + 0.1], 0.012, 6);
  block(of('stock'), [x, y - 0.08, z - 0.08], [X, unit([0, 1, 0.35]), unit([0, -0.35, 1])], [0.016, 0.07, 0.026]);
  cube(of('amban'), 0.03, 0.02, 0.03, x, y - 0.035, z - 0.02);
}

function rifle(of, x, y, z0, z1, wood) {
  const long = z1 - z0;
  cube(of(wood ? 'stock' : 'rifle'), 0.04, 0.1, long * 0.24, x, y - 0.015, z0 + long * 0.12);
  cube(of('rifle'), 0.045, 0.09, long * 0.3, x, y, z0 + long * 0.38);
  cube(of('rifle'), 0.03, 0.12, 0.04, x, y - 0.09, z0 + long * 0.42);
  rod(of('pipe'), [x, y + 0.01, z0 + long * 0.5], [x, y + 0.01, z1], 0.013, 7);
  rod(of('rifle'), [x, y + 0.01, z0 + long * 0.52], [x, y + 0.01, z0 + long * 0.72], 0.022, 7);
  rod(of('amban'), [x, y + 0.075, z0 + long * 0.3], [x, y + 0.075, z0 + long * 0.55], 0.018, 7);
  for (const k of [0.3, 0.55]) cube(of('rifle'), 0.02, 0.03, 0.02, x, y + 0.05, z0 + long * k);
}

function locker(of) {
  const [z0, z1] = LK_OPEN;
  const x = LK.x;
  housing(of, -1, LK_OPEN, LK_LOW, LK_HIGH);
  atX(of('lit'), LK_BACK, z0, z1, LK_LOW, LK_HIGH, 1);
  atZ(of('lit'), z0, LK_BACK, x, LK_LOW, LK_HIGH, 1);
  atZ(of('lit'), z1, LK_BACK, x, LK_LOW, LK_HIGH, -1);
  atY(of('lit'), LK_HIGH, LK_BACK, x, z0, z1, -1);
  atY(of('lit'), LK_LOW, LK_BACK, x, z0, z1, 1);
  // The lamp along the top inside, its hood, and the shelves.
  cube(of('rim'), LK.deep - 0.06, 0.04, z1 - z0, (x + LK_BACK) / 2, LK_HIGH - 0.02, (z0 + z1) / 2);
  cube(of('inside'), 0.03, 0.012, z1 - z0 - 0.1, x - 0.08, LK_HIGH - 0.046, (z0 + z1) / 2);
  for (const y of [0.42, 1.48]) cube(of('lit'), LK.deep - 0.02, 0.025, z1 - z0, (x + LK_BACK) / 2, y, (z0 + z1) / 2);
  // The mounting plates, then what hangs on them.
  const face = LK_BACK + 0.012;
  for (const [y, z, h, w] of [[1.72, z0 + 0.22, 0.2, 0.2], [1.72, z1 - 0.26, 0.2, 0.2], [1.24, (z0 + z1) / 2, 0.14, 0.62], [0.96, (z0 + z1) / 2, 0.14, 0.6], [0.66, z0 + 0.26, 0.16, 0.18]]) {
    cube(of('whiteKey'), 0.018, h, w, face, y, z);
    cube(of('frame'), 0.01, h + 0.03, w + 0.03, face - 0.008, y, z);
    for (const k of [-1, 1]) cube(of('pipe'), 0.05, 0.02, 0.02, face + 0.03, y - h * 0.3, z + k * w * 0.3);
  }
  const at = LK_BACK + 0.06;
  pistol(of, at, 1.74, z0 + 0.14);
  pistol(of, at, 1.74, z1 - 0.34);
  rifle(of, at, 1.26, z0 + 0.06, z1 - 0.04, false);
  rifle(of, at, 0.98, z0 + 0.08, z1 - 0.1, true);
  pistol(of, at, 0.68, z0 + 0.18);
  for (let k = 0; k < 3; k += 1) {
    const z = z1 - 0.12 - k * 0.12;
    put(of('amban'), new THREE.SphereGeometry(0.042, 10, 7), [at, 0.48, z]);
    put(of('rifle'), new THREE.CylinderGeometry(0.044, 0.044, 0.016, 10), [at, 0.48, z]);
    cube(of('red'), 0.01, 0.012, 0.012, at + 0.044, 0.5, z);
  }
  for (const [z, w, h, light] of [[0.18, 0.26, 0.2, false], [0.46, 0.22, 0.24, true], [0.72, 0.2, 0.16, false]]) {
    cube(of(light ? 'crateLight' : 'crate'), 0.26, h, w, (x + LK_BACK) / 2, LK_LOW + h / 2, z0 + z);
    cube(of('rim'), 0.27, 0.02, w + 0.01, (x + LK_BACK) / 2, LK_LOW + h - 0.01, z0 + z);
  }
}

// The locker's door, about its hinge on the opening's aft jamb, shut along +z: a plate with raised
// panels, a vent and a grip on its outer face (toward +x, the hold, when shut), and stiffeners and
// a small rack on its inner face.
function door(into, rim, pipe) {
  const wide = LK_OPEN[1] - LK_OPEN[0];
  const high = LK_HIGH - LK_LOW;
  cube(into, 0.035, high - 0.01, wide - 0.01, 0.0175, high / 2, wide / 2);
  for (const [y, h] of [[0.18, 0.62], [0.9, 0.78]]) {
    cube(into, 0.016, h, wide - 0.18, 0.043, y + h / 2, wide / 2);
    cube(rim, 0.004, h - 0.08, wide - 0.26, 0.052, y + h / 2, wide / 2);
  }
  for (let k = 0; k < 5; k += 1) cube(rim, 0.012, 0.018, wide * 0.4, 0.04, 1.72 + k * 0.035, wide * 0.42);
  rod(pipe, [0.075, 0.92, wide - 0.08], [0.075, 1.22, wide - 0.08], 0.016, 6);
  for (const y of [0.92, 1.22]) rod(pipe, [0.035, y, wide - 0.08], [0.075, y, wide - 0.08], 0.012, 5);
  for (const y of [0.4, 1.0, 1.55]) cube(rim, 0.02, 0.05, wide - 0.1, -0.01, y, wide / 2);
  // On its inside, a rack of two bars and a holster box.
  for (const y of [1.18, 1.38]) rod(pipe, [-0.04, y, 0.12], [-0.04, y, wide - 0.12], 0.01, 5);
  cube(rim, 0.05, 0.2, 0.12, -0.035, 0.75, wide / 2);
}

///////////////
// Crates and nets
///////////////

// A crate [x0, x1, z0, z1, top] on `base`: its body, framed at its edges, with a stencil on the face
// toward the walkway.
function crate(of, [x0, x1, z0, z1, top, light], base, seed) {
  const [w, d, h] = [x1 - x0, z1 - z0, top - base];
  const [cx, cy, cz] = [(x0 + x1) / 2, (base + top) / 2, (z0 + z1) / 2];
  cube(of(light ? 'crateLight' : 'crate'), w, h, d, cx, cy, cz, ['-v']);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cube(of('rib'), 0.05, h, 0.05, cx + sx * (w / 2 - 0.02), cy, cz + sz * (d / 2 - 0.02), ['-v']);
  for (const sz of [-1, 1]) cube(of('rib'), w, 0.045, 0.05, cx, top - 0.02, cz + sz * (d / 2 - 0.02), ['-v']);
  const face = cx < 0 ? x1 + 0.003 : x0 - 0.003;
  const toward = cx < 0 ? 1 : -1;
  const row = seed % 4;
  const uv = [[0, 1 - (row + 1) / 4], [1, 1 - (row + 1) / 4], [1, 1 - row / 4], [0, 1 - row / 4]];
  const [sh, sw] = [Math.min(0.14, h * 0.3), Math.min(0.5, d * 0.6)];
  quad(of('stencil'), [[face, cy - sh / 2, cz + toward * sw / 2], [face, cy - sh / 2, cz - toward * sw / 2], [face, cy + sh / 2, cz - toward * sw / 2], [face, cy + sh / 2, cz + toward * sw / 2]], [toward, 0, 0], uv);
  cube(of('pipe'), 0.02, 0.025, Math.min(0.2, d * 0.4), face + toward * 0.01, cy + h * 0.25, cz);
}

// The crates under the nets on the starboard wall aft, as stacks of [x0, x1, z0, z1, top, light],
// each crate on the one before it in its stack.
const NETTED = [
  [[-1.48, -1.08, -9.75, -9.02, 0.62, false], [-1.46, -1.12, -9.65, -9.1, 1.08, true]],
  [[-1.47, -1.1, -8.95, -8.12, 0.5, true], [-1.45, -1.14, -8.85, -8.25, 0.9, false], [-1.4, -1.18, -8.7, -8.4, 1.18, true]],
  [[-1.48, -1.08, -8.02, -7.05, 0.72, false], [-1.44, -1.12, -7.85, -7.28, 1.12, true]],
];
const topAt = (z) => NETTED.flat().reduce((most, [, , z0, z1, top]) => (z >= z0 - 0.04 && z <= z1 + 0.04 ? Math.max(most, top) : most), 0.15);

// A net of rope over a surface: the grid of cords along both of its directions, `at(u, v)` the
// point at u, v in 0..1, `nu` by `nv` cells.
function net(into, at, nu, nv, r = 0.011) {
  for (let i = 0; i <= nu; i += 1) for (let k = 0; k < nv; k += 1) rod(into, at(i / nu, k / nv), at(i / nu, (k + 1) / nv), r, 3);
  for (let k = 0; k <= nv; k += 1) for (let i = 0; i < nu; i += 1) rod(into, at(i / nu, k / nv), at((i + 1) / nu, k / nv), r, 3);
}

// The crates and the net thrown over them, tied high on the wall and sagging between its ties, its
// skirt down their faces to the deck (frame 37); and the nets slung overhead between the frames,
// with soft bundles in them and loose ends hanging (frame 39).
function cargo(of) {
  let seed = 0;
  for (const stack of NETTED) {
    stack.forEach((box, i) => crate(of, box, i === 0 ? 0 : stack[i - 1][4], seed++));
  }
  const [z0, z1] = [FIT.nets.from - 0.05, FIT.nets.to + 0.05];
  const ties = [z0, HOLD.frames[1], z1];
  const sagAt = (z) => {
    const k = ties.findIndex((t, i) => z >= t && z <= ties[i + 1]);
    const [a, b] = [ties[Math.max(0, k)], ties[Math.max(0, k) + 1]];
    return Math.sin(Math.PI * (z - a) / (b - a));
  };
  const at = (u, v) => {
    const z = z0 + (z1 - z0) * u;
    const sag = sagAt(z);
    const top = topAt(z) + 0.04;
    const P0 = [-1.53, 1.62 - 0.18 * sag];
    const P1 = [FIT.nets.x - 0.02 + 0.03 * sag, top];
    const P2 = [FIT.nets.x + 0.02 + 0.06 * sag, 0.1];
    const first = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
    const second = P1[1] - P2[1];
    const s = v * (first + second);
    const [x, y] = s <= first ? [P0[0] + (P1[0] - P0[0]) * s / first, P0[1] + (P1[1] - P0[1]) * s / first] : [P1[0] + (P2[0] - P1[0]) * (s - first) / second, P1[1] - (s - first)];
    return [x, y, z];
  };
  net(of('rope'), at, 13, 8, 0.012);
  for (const z of ties) cube(of('rim'), 0.05, 0.08, 0.05, -1.53, 1.64, z);
  // Overhead, between the frames, from the head's corner across toward the middle.
  const spans = [[HOLD.frames[1] + D0, HOLD.frames[2] - D0], [HOLD.frames[2] + D0, HOLD.frames[3] - D0], [HOLD.frames[3] + D0, FIT.nets.overhead[1]]];
  spans.forEach(([a, b], n) => {
    const over = (u, v) => [-HOLD.chamfer + 0.82 * v, HOLD.roof - 0.08 - 0.2 * Math.sin(Math.PI * u) * (0.3 + 0.7 * Math.sin(Math.PI * v)), a + (b - a) * u];
    net(of('rope'), over, 7, 5, 0.01);
    for (const [u, v, size] of [[0.4, 0.45, 0.16], [0.62, 0.6, 0.12]]) {
      const p = over(u, v);
      lump(of('cloth'), [p[0], p[1] + size * 0.45, p[2]], [X, Y, Z], [size * 1.4, size * 0.55, size], BALL);
    }
    for (let k = 0; k < 3; k += 1) {
      const p = over(0.2 + 0.3 * k + 0.05 * n, 0.15 + 0.3 * hash(n * 5 + k));
      rod(of('strapping'), p, [p[0] + 0.02, Math.max(1.98, p[1] - 0.16 - 0.14 * hash(n * 7 + k)), p[2] + 0.03], 0.012, 4);
    }
    if (n === spans.length - 1) for (const v of [0, 1]) rod(of('rim'), over(1, v), [over(1, v)[0], HOLD.roof, b], 0.012, 4);
  });
}

///////////////
// Shelves and clutter forward
///////////////

// Shelves and hanging kit on the port wall forward (frame 36): aft, a low cabinet with a slanted
// front under a box of amber lamps, bags and a pan hung over it; forward, open shelves of boxes,
// cans, a coil of rope and folded cloth, more bags hung over them.
function shelves(of) {
  const [a, b] = [FIT.shelves.from, FIT.shelves.to];
  const split = HOLD.frames.find((z) => z > a && z < b) ?? (a + b) / 2;
  const x0 = 1.22;
  const x1 = HOLD.half;
  // The low cabinet, aft.
  const [c0, c1] = [a, split - 0.15];
  cube(of('lockerOut'), x1 - x0, 0.7, c1 - c0, (x0 + x1) / 2, 0.35, (c0 + c1) / 2, ['-v']);
  quad(of('lockerOut'), [[x0, 0.7, c0], [x0, 0.7, c1], [x0 + 0.18, 0.92, c1], [x0 + 0.18, 0.92, c0]], [-1, 1, 0]);
  atY(of('lockerOut'), 0.92, x0 + 0.18, x1, c0, c1, 1);
  for (const z of [c0, c1]) quad(of('lockerOut'), [[x0, 0.7, z], [x0 + 0.18, 0.92, z], [x1, 0.92, z], [x1, 0.7, z]], [0, 0, z === c0 ? -1 : 1]);
  // Its slanted face: a panel of keys and lamps, and a seam along it.
  const slant = (d, h, z) => [x0 + 0.18 * d, 0.7 + 0.22 * d, z + h];
  quad(of('grille'), [slant(0.2, 0, c0 + 0.12), slant(0.2, 0, c0 + 0.46), slant(0.8, 0, c0 + 0.46), slant(0.8, 0, c0 + 0.12)], [-1, 1, 0]);
  for (let k = 0; k < 4; k += 1) block(of(k % 3 ? 'amberLamp' : 'red'), add(slant(0.5, 0, c0 + 0.17 + k * 0.08), [-0.6, 0.6, 0], 0.006), [[0, 0, 1], unit([0.18, 0.22, 0]), unit([-0.22, 0.18, 0])], [0.018, 0.012, 0.004]);
  for (const z of [c0 + 0.6, c1 - 0.2]) block(of('rim'), add(slant(0.5, 0, z), [-0.6, 0.6, 0], 0.004), [[0, 0, 1], unit([0.18, 0.22, 0]), unit([-0.22, 0.18, 0])], [0.06, 0.1, 0.004]);
  cube(of('frame'), 0.012, 0.6, 0.02, x0 - 0.006, 0.36, (c0 + c1) / 2 + 0.12);
  for (let k = 0; k < 7; k += 1) cube(of('rim'), 0.012, 0.02, c1 - c0 - 0.16, x0 - 0.006, 0.12 + k * 0.045, (c0 + c1) / 2);
  cube(of('frame'), 0.014, 0.012, c1 - c0, x0 - 0.007, 0.7, (c0 + c1) / 2);
  cube(of('slabBox'), 0.012, 0.12, 0.3, x0 + 0.09, 0.82, (c0 + c1) / 2 - 0.1);
  // The amber lamp box over it, and the kit hung either side.
  cube(of('slabBox'), 0.12, 0.34, 0.32, x1 - 0.06, 1.52, (c0 + c1) / 2 + 0.12, ['+u']);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) cube(of('amberLamp'), 0.008, 0.02, 0.02, x1 - 0.124, 1.58 - i * 0.06, (c0 + c1) / 2 + 0.06 + j * 0.06);
  for (let k = 0; k < 4; k += 1) cube(of('rim'), 0.008, 0.012, 0.22, x1 - 0.124, 1.42 - k * 0.03, (c0 + c1) / 2 + 0.12);
  const hang = (at, size, cloth) => {
    rod(of('pipe'), [x1 - 0.02, at[1] + size[1] + 0.12, at[2]], [x1 - 0.16, at[1] + size[1] + 0.12, at[2]], 0.01, 4);
    rod(of('strapping'), [x1 - 0.15, at[1] + size[1] + 0.12, at[2]], [at[0], at[1] + size[1] * 0.8, at[2]], 0.008, 4);
    lump(of(cloth), at, [X, Y, Z], size);
  };
  hang([x1 - 0.12, 1.62, c0 + 0.12], [0.08, 0.2, 0.12], 'cloth');
  hang([x1 - 0.1, 1.5, c1 - 0.08], [0.07, 0.15, 0.1], 'wad');
  put(of('pipe'), new THREE.CylinderGeometry(0.15, 0.15, 0.025, 14), [x1 - 0.05, 1.95, (c0 + c1) / 2 - 0.15], [0, 0, Math.PI / 2]);
  put(of('rim'), new THREE.CylinderGeometry(0.11, 0.11, 0.028, 14), [x1 - 0.055, 1.95, (c0 + c1) / 2 - 0.15], [0, 0, Math.PI / 2]);
  // The open shelves, forward.
  const [s0, s1] = [split + 0.15, b];
  for (const z of [s0, s1]) cube(of('frame'), x1 - x0, 1.75, 0.04, (x0 + x1) / 2, 0.875, z);
  for (const y of [0.42, 1.02, 1.58]) {
    cube(of('crate'), x1 - x0, 0.03, s1 - s0, (x0 + x1) / 2, y, (s0 + s1) / 2);
    cube(of('rim'), 0.02, 0.05, s1 - s0, x0 + 0.01, y + 0.005, (s0 + s1) / 2);
  }
  const boxes = [[0.435, 0.04, 0.34, 0.25, 'crate'], [0.435, 0.42, 0.2, 0.18, 'crateLight'], [1.035, 0.12, 0.24, 0.28, 'redCase'], [1.035, 0.7, 0.14, 0.3, 'crateLight'], [1.595, 0.5, 0.18, 0.4, 'crate']];
  for (const [y, z, h, w, look] of boxes) {
    cube(of(look), 0.24, h, w, x0 + 0.15, y + 0.015 + h / 2, s0 + z + w / 2, ['-v']);
    cube(of('rim'), 0.245, 0.02, w + 0.005, x0 + 0.15, y + 0.015 + h * 0.75, s0 + z + w / 2);
  }
  for (let k = 0; k < 3; k += 1) {
    put(of(k === 1 ? 'copper' : 'pipe'), new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), [x0 + 0.12, 0.435 + 0.105, s0 + 0.7 + k * 0.12]);
  }
  put(of('rope'), new THREE.TorusGeometry(0.11, 0.035, 6, 14), [x0 + 0.16, 1.07, s0 + 0.24], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  put(of('rope'), new THREE.TorusGeometry(0.08, 0.03, 6, 14), [x0 + 0.16, 1.13, s0 + 0.24], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  lump(of('cloth'), [x0 + 0.15, 1.66, s0 + 0.25], [X, Y, Z], [0.12, 0.06, 0.16]);
  lump(of('wad'), [x0 + 0.15, 1.71, s0 + 0.28], [X, Y, Z], [0.1, 0.05, 0.13]);
  hang([x1 - 0.12, 1.82, s1 - 0.25], [0.1, 0.16, 0.13], 'cloth');
}

// The red case on the deck (frame 36): a red box, a grille of red slats on its aft face, a small
// window of amber lamps, a white label, a handle over it and corner caps.
function redCase(of) {
  const [x, , z] = FIT.redCase;
  const [w, h, d] = [0.5, 0.34, 0.36];
  cube(of('redCase'), w, h, d, x, h / 2, z, ['-v']);
  const face = z - d / 2;
  atZ(of('grille'), face - 0.004, x - w / 2 + 0.04, x + w * 0.12, 0.04, h - 0.05, -1);
  for (let k = 0; k < 6; k += 1) cube(of('redCase'), w * 0.62 - 0.06, 0.016, 0.012, x - w / 2 + 0.04 + (w * 0.62 - 0.04) / 2, 0.07 + k * 0.042, face - 0.008);
  for (let k = 0; k < 3; k += 1) cube(of('rib'), 0.012, h - 0.1, 0.012, x - w / 2 + 0.1 + k * 0.08, h / 2 - 0.005, face - 0.012);
  atZ(of('grille'), face - 0.004, x + w * 0.18, x + w / 2 - 0.03, h - 0.14, h - 0.05, -1);
  for (let k = 0; k < 3; k += 1) cube(of('amberLamp'), 0.022, 0.018, 0.006, x + w * 0.22 + k * 0.035, h - 0.095, face - 0.008);
  atZ(of('whiteKey'), face - 0.005, x + w * 0.2, x + w / 2 - 0.05, 0.08, 0.13, -1);
  rod(of('pipe'), [x - 0.12, h + 0.05, z], [x + 0.12, h + 0.05, z], 0.014, 6);
  for (const u of [-1, 1]) rod(of('pipe'), [x + u * 0.12, h, z], [x + u * 0.12, h + 0.05, z], 0.012, 5);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cube(of('rib'), 0.05, h + 0.01, 0.05, x + u * (w / 2 - 0.02), h / 2, z + v * (d / 2 - 0.02), ['-v']);
}

// The starboard wall forward: crates strapped down aft of the frame, a tall cabinet forward of it.
function starboardFore(of) {
  crate(of, [-1.48, -1.1, -2.07, -1.25, 0.58, false], 0, 11);
  crate(of, [-1.45, -1.15, -1.95, -1.4, 0.98, true], 0.58, 12);
  for (const z of [-1.86, -1.46]) rod(of('strapping'), [-1.1, 0.02, z], [-1.14, 0.99, z], 0.014, 4);
  const [x0, x1, z0, z1, high] = [-1.5, -1.24, -0.57, 0.27, 1.95];
  cube(of('lockerOut'), x1 - x0, high, z1 - z0, (x0 + x1) / 2, high / 2, (z0 + z1) / 2, ['-v']);
  cube(of('rib'), x1 - x0 + 0.02, 0.05, z1 - z0 + 0.02, (x0 + x1) / 2, high + 0.025, (z0 + z1) / 2);
  const half = (z1 - z0) / 2;
  for (let k = 0; k < 2; k += 1) {
    const m = z0 + half * (k + 0.5);
    cube(of('rim'), 0.012, high - 0.1, 0.014, x1 + 0.006, high / 2, z0 + half * k + 0.01);
    for (let v = 0; v < 6; v += 1) cube(of('rim'), 0.012, 0.018, half - 0.14, x1 + 0.007, high - 0.22 - v * 0.045, m);
    cube(of('pipe'), 0.025, 0.18, 0.03, x1 + 0.015, 1.0, k ? z0 + half + 0.06 : z0 + half - 0.06);
    const row = (k * 3 + 1) % 4;
    quad(of('stencil'), [[x1 + 0.004, 1.3, m - 0.14], [x1 + 0.004, 1.3, m + 0.14], [x1 + 0.004, 1.4, m + 0.14], [x1 + 0.004, 1.4, m - 0.14]], [1, 0, 0], [[0, 1 - (row + 1) / 4], [1, 1 - (row + 1) / 4], [1, 1 - row / 4], [0, 1 - row / 4]]);
  }
}

// The port wall aft of the slabs, by the doorway: a rope coiled on a bracket and a hard case.
function portAft(of) {
  const [z0, z1] = BAYS[1];
  const mz = (z0 + z1) / 2;
  cube(of('frame'), 0.14, 0.05, 0.3, 1.52, 1.55, mz);
  put(of('rope'), new THREE.TorusGeometry(0.17, 0.028, 6, 16), [1.47, 1.35, mz], [0, Math.PI / 2, 0]);
  put(of('rope'), new THREE.TorusGeometry(0.15, 0.028, 6, 16), [1.43, 1.33, mz + 0.02], [0, Math.PI / 2, 0]);
  crate(of, [1.12, 1.5, z0 + 0.05, z1 - 0.1, 0.45, false], 0, 21);
}

///////////////
// Build
///////////////

// One metre of carbonite's cast face: dark bronze, mottled where it set, rippled where it ran, and
// dulled low.
function castPlate(pen, w, h) {
  pen.fillStyle = '#4A4238';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    const [x, y, r] = [w * hash(i * 3.1 + 1), h * hash(i * 5.7 + 2), w * (0.03 + 0.09 * hash(i * 2.3 + 3))];
    const blot = pen.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, i % 2 ? 'rgba(112, 98, 78, 0.45)' : 'rgba(34, 29, 24, 0.5)');
    blot.addColorStop(1, 'rgba(74, 66, 56, 0)');
    pen.fillStyle = blot;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  pen.lineWidth = 1.5;
  for (let i = 0; i < 40; i += 1) {
    const [x, y] = [w * hash(i * 7.3 + 5), h * hash(i * 4.9 + 6)];
    pen.strokeStyle = i % 3 ? 'rgba(130, 116, 94, 0.35)' : 'rgba(24, 20, 16, 0.45)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + w * 0.05, y + h * (0.04 + 0.06 * hash(i)), x + w * (0.02 - 0.06 * hash(i + 9)), y + h * (0.1 + 0.08 * hash(i + 4)));
    pen.stroke();
  }
  grime(pen, w, h, 0.5, 10, 211);
}

// The stencils on the crates and cabinets: rows of the galaxy's script, pale on nothing.
function stencils() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      pen.save();
      pen.translate(0, (i * h) / 4);
      stencil(pen, w, h / 4, 11 + i * 7, '#BDB6A0');
      pen.restore();
    }
  });
  return new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9, metalness: 0.1, map, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

// A puff of vapour: soft grey-white, see-through, fading to nothing at its edge.
let cloud = null;
function vapourTexture() {
  cloud ??= canvasTex(64, 64, (pen, w, h) => {
    const puff = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    puff.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    puff.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
    puff.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = puff;
    pen.fillRect(0, 0, w, h);
  });
  return cloud;
}

// Which hold is built now, so a control's words can follow what it holds.
let live = null;

export function build({ zones }) {
  const zone = zones.hold;
  const s = surfaces();
  // The hold's own copies of the materials that change: the lamps that dip, the tell-tales that
  // blink, the chamber's green strip and the glow at its back, the locker's lit inside and its
  // lamp, and the empty rack's lamp. The louvres are mapped to each panel, not in room metres.
  const louvre = s.louvre.clone();
  delete louvre.userData.metrePlate;
  const lit = s.lockerLit.clone();
  lit.emissive = new THREE.Color('#FFF2DA');
  lit.emissiveIntensity = 0;
  const own = {
    lens: s.lens.clone(),
    red: s.lampRed.clone(),
    greenStrip: s.greenStrip.clone(),
    hatchGlow: s.hatchRim.clone(),
    inside: s.lockerGlow.clone(),
    rackLamp: s.lampRed.clone(),
    glow: basic('#101413'),
    lit,
    louvre,
  };
  const relief = s.bronzeRelief.clone();
  relief.flatShading = false;
  // Cloth, smooth-shaded so a bag or a bundle reads soft, not faceted.
  const cloth = s.cover.clone();
  cloth.flatShading = false;
  const wad = s.quilt.clone();
  wad.flatShading = false;
  const materials = {
    ...s, ...own, relief, cloth, wad,
    cast: painted(castPlate, [128, 128], { color: '#FFFFFF', rough: 0.5, metal: 0.55, bump: 0.03, metre: true }),
    dimStrip: basic('#7F8682'),
    stencil: stencils(),
  };
  const { all, of } = heaps();
  // The frames, the walls, ceiling and deck between them, and the forward bulkhead.
  HOLD.frames.forEach((z, i) => {
    const skip = i === HOUSED - 1 ? [[1, 1], [1, -1]] : i === HOUSED ? [[-1, 1], [-1, -1]] : [];
    frame(of, z, skip);
  });
  BAYS.forEach(([z0, z1], i) => {
    for (const sx of [-1, 1]) if (i !== HOUSED) wall(of, sx, z0, z1, i * 7 + sx);
    ceiling(of, z0, z1);
  });
  deck(of);
  deckHatch(of);
  bulkhead(of);
  // Port: the slabs and their racks, the chamber, the shelves and the red case.
  SLAB.bays.forEach((z, i) => {
    rack(of, z, i === SLAB.empty ? 'rackLamp' : 'lampGreen');
    if (i !== SLAB.empty) slab(of, [SLAB.x, SLAB_Y, z], 3 + i * 5);
  });
  chamber(of);
  shelves(of);
  redCase(of);
  portAft(of);
  // Starboard: the netted crates and the nets overhead, the locker, and the crates and cabinet
  // forward.
  cargo(of);
  locker(of);
  starboardFore(of);
  const made = {};
  for (const [name, into] of Object.entries(all)) made[name] = mesh(zone, into, materials[name], `razorcrest-hold-${name}`);

  // The locker's door on its hinge, with an unseen box over the whole front to point at.
  const lockerPart = new THREE.Group();
  lockerPart.name = 'razorcrest-locker';
  zone.add(lockerPart);
  const hinge = new THREE.Group();
  hinge.position.set(LK.x, LK_LOW, LK_OPEN[0]);
  lockerPart.add(hinge);
  const leaf = { plate: bin(), rim: bin(), pipe: bin() };
  door(leaf.plate, leaf.rim, leaf.pipe);
  mesh(hinge, leaf.plate, std('#5A5F63', { rough: 0.55, metal: 0.4 }), 'razorcrest-locker-door');
  mesh(hinge, leaf.rim, s.rim, 'razorcrest-locker-door-trim');
  mesh(hinge, leaf.pipe, s.pipe, 'razorcrest-locker-door-grip');
  hitBox(lockerPart, 'razorcrest-locker-reach', 0.12, LK.high, LK.to - LK.from, LK.x + 0.06, LK.high / 2, (LK.from + LK.to) / 2);

  // The chamber: the panel glowing at its back, the lever on its control box, the vapour, an
  // unseen box over its front to point at, and the fresh slab that comes out of it.
  const chamberPart = new THREE.Group();
  chamberPart.name = 'razorcrest-carbonite';
  zone.add(chamberPart);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(CH_OPEN[1] - CH_OPEN[0] - 0.08, CH.high - 0.2), own.glow);
  back.rotation.y = -Math.PI / 2;
  back.position.set(CH_BACK - 0.01, CH.high / 2, CH_MID);
  chamberPart.add(back);
  const lever = new THREE.Group();
  lever.position.set(CH.x - 0.06, 1.2, (CH_OPEN[1] + HOUSE[1]) / 2);
  chamberPart.add(lever);
  const arm = bin();
  rod(arm, [0, 0, 0], [-0.16, 0, 0], 0.012, 6);
  cube(arm, 0.03, 0.03, 0.04, 0, 0, 0);
  mesh(lever, arm, s.pipe, 'razorcrest-chamber-lever');
  const knob = bin();
  rod(knob, [-0.14, 0, 0], [-0.2, 0, 0], 0.02, 8);
  mesh(lever, knob, s.lampRed, 'razorcrest-chamber-grip');
  hitBox(chamberPart, 'razorcrest-carbonite-reach', 0.12, CH.high, CH.to - CH.from + 0.1, CH.x - 0.06, CH.high / 2, CH_MID + 0.05);
  const fresh = new THREE.Group();
  fresh.name = 'razorcrest-fresh-slab';
  zone.add(fresh);
  const slabHeaps = heaps();
  slab(slabHeaps.of, [0, 0, 0], 41);
  for (const [name, into] of Object.entries(slabHeaps.all)) mesh(fresh, into, materials[name], `razorcrest-fresh-${name}`);
  const puffs = Array.from({ length: 12 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: vapourTexture(), color: '#C9D0CB', transparent: true, depthWrite: false, opacity: 0 }));
    sprite.visible = false;
    zone.add(sprite);
    return { sprite, z: CH_OPEN[0] + 0.12 + (CH_OPEN[1] - CH_OPEN[0] - 0.24) * hash(i * 3 + 1), phase: i / 12, rise: 0.75 + 0.5 * hash(i + 3), out: hash(i * 7 + 2) };
  });

  // The pools of light under the frames, and a dim fill from the dark plate all round.
  const lamps = FIT.holdLamps.map((at) => {
    const lamp = new THREE.PointLight(LAMPS.pool, POOL.power, POOL.reach, POOL.decay);
    lamp.position.set(...at);
    zone.add(lamp);
    return lamp;
  });
  zone.add(new THREE.HemisphereLight('#8E9A94', '#262824', 0.3));

  const parts = {
    made, own, hinge, back, lever, fresh, puffs, lamps, power: lamps.map((lamp) => lamp.intensity),
    locker: { at: 0, want: false, seconds: 1.1 },
    freeze: { at: 0, want: false, seconds: 6.0 },
    last: null, phase: 'docked', dipAt: -10,
  };
  chamberPart.userData.freeze = parts.freeze;         // for a test to read and set how far the freeze stands
  lockerPart.userData.open = parts.locker;
  pose(parts, 0);
  live = parts;
  return parts;
}

///////////////
// Moving
///////////////

const GLOW_DARK = new THREE.Color('#101413');
const GLOW_ICE = new THREE.Color('#BFE6FF');
const GREEN = new THREE.Color(LAMPS.chamberStrip);
const GREEN_DIM = new THREE.Color('#1F6A3A');
const RED = new THREE.Color('#FF5A36');
const RED_DARK = new THREE.Color('#3A0E0A');
const RACK_GREEN = new THREE.Color('#6DFFA8');
const INSIDE_OFF = new THREE.Color('#3A3428');
const INSIDE_ON = new THREE.Color('#FFF2DA');
const LENS = new THREE.Color(LAMPS.ceiling);
const LENS_OFF = new THREE.Color('#2A2620');

// The locker, `p` open: the door swings in toward the hold and aft, and the inside lights.
function poseLocker(own, p) {
  own.hinge.rotation.y = 1.75 * between(p, 0, 1);
  const on = between(p, 0.05, 0.6);
  own.own.lit.emissiveIntensity = 0.1 * on;
  own.own.inside.color.copy(INSIDE_OFF).lerp(INSIDE_ON, on);
}

// The freeze, `s` through it: the lever pulls down; the back of the chamber glows ice-white and
// vapour pours up and out of it; a block of carbonite rises through it from the grating; the
// vapour clears; the block comes out, is carried aft under the frames, lifted onto the empty rack
// and pushed home, and the rack's lamp turns green.
function poseFreeze(own, s, t) {
  own.lever.rotation.z = -1.1 * between(s, 0, 0.08);
  const ice = between(s, 0.05, 0.25) - between(s, 0.45, 0.62);
  own.own.glow.color.copy(GLOW_DARK).lerp(GLOW_ICE, ice);
  const working = s > 0.001 && s < 0.999;
  own.own.greenStrip.color.copy(working && Math.floor(t * 3) % 2 ? GREEN_DIM : GREEN);
  // The vapour: puffs welling up from the grating, rolling up the recess and spilling out over the
  // sill, each on its own loop, thickest while the block rises.
  const fog = between(s, 0.03, 0.12) - between(s, 0.5, 0.64);
  for (const puff of own.puffs) {
    const q = (t * 0.45 + puff.phase) % 1;
    puff.sprite.visible = fog > 0.01;
    if (!puff.sprite.visible) continue;
    puff.sprite.material.opacity = 0.5 * fog * Math.sin(Math.PI * q);
    puff.sprite.scale.setScalar(0.45 + 0.9 * q);
    const spill = puff.out > 0.5 ? q : q * 0.3;
    puff.sprite.position.set(CH.x + 0.12 - 0.45 * spill, 0.2 + 1.6 * q * puff.rise * (puff.out > 0.5 ? 0.45 : 1), puff.z);
  }
  const slab = own.fresh;
  slab.visible = s > 0.1;
  const rise = between(s, 0.12, 0.42);
  const out = between(s, 0.6, 0.68);
  const along = between(s, 0.68, 0.86);
  const lift = between(s, 0.86, 0.93);
  const home = between(s, 0.93, 1);
  const inX = CH.x + CH.deep / 2;
  const standY = 0.04 + SLAB.tall / 2;
  const x = inX + (OUT_X - inX) * out + (SLAB.x - OUT_X) * home;
  const y = (standY - SLAB.tall - 0.1) * (1 - rise) + standY * rise + (LOW_Y - standY) * out + (SLAB_Y - LOW_Y) * lift;
  slab.position.set(x, y, CH_MID + (EMPTY - CH_MID) * along);
  own.own.rackLamp.color.copy(s >= 0.999 ? RACK_GREEN : RED);
}

function pose(own, t) {
  poseLocker(own, own.locker.at);
  poseFreeze(own, own.freeze.at, t);
}

// A click says which way a control is to go; idle carries it there at its own pace, so a second
// click part way turns it round where it is.
const aim = (state, own, which) => {
  if (own?.[which]) own[which].want = !!state?.on;
};
const go = (entry, dt) => {
  const step = dt / entry.seconds;
  entry.at = entry.want ? Math.min(1, entry.at + step) : Math.max(0, entry.at - step);
};

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hold-locker', part: 'razorcrest-locker', kind: 'locker', label: 'Weapons locker: open it', seconds: 1.1,
    tip: () => (live?.locker.want ? 'Weapons locker: shut it' : 'Weapons locker: open it'),
    move: (p, own, state) => aim(state, own, 'locker'),
  },
  {
    id: 'hold-carbonite', part: 'razorcrest-carbonite', kind: 'lever', label: 'Carbon-freezing chamber: freeze a bounty', seconds: 6.0,
    tip: () => (live?.freeze.want ? 'Carbon-freezing chamber: take the last one back' : 'Carbon-freezing chamber: freeze a bounty'),
    move: (p, own, state) => aim(state, own, 'freeze'),
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.hinge) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  for (const which of ['locker', 'freeze']) go(own[which], dt);
  pose(own, t);
  // The nets sway as the ship shakes.
  const shake = drive.shake ?? 0;
  const ropes = own.made.rope;
  if (ropes) {
    ropes.position.y = 0.01 * shake * Math.sin(t * 14);
    ropes.position.x = 0.008 * shake * Math.sin(t * 10 + 1);
  }
  // The pools dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 0.9 ? Math.sin(Math.PI * since / 0.9) * (0.75 + 0.25 * Math.sin(since * 40)) : 0;
  own.lamps.forEach((lamp, i) => {
    lamp.intensity = own.power[i] * (1 - 0.8 * dip);
  });
  own.own.lens.color.copy(LENS).lerp(LENS_OFF, 0.8 * dip);
  // The slabs' red tell-tales blink while a session waits on the owner.
  own.own.red.color.copy(blink(t, drive.cloister) ? RED : RED_DARK);
}
