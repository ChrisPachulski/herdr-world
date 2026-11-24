// The hub's docking tube, the supply module at the foot of the spoke, and the passages on round the
// ring: the tunnel to the cryo-lab and the corridor to the command module (design.md 10.3). At
// the end of the Ranger's airlock the hub's round hatch stands held open against the tube's wall: a
// white disc of twelve radial ribs round a small bolted port, its crank wheel and lever, hung in a
// thick dark ring frame set with square bolt blocks (18). The tube beyond is lined with small white
// tiles, a rung ladder along one wall and a straight grab rail along the other, its fluorescent lamp
// overhead, and at its end the well the ladder runs down (20). At the foot of the ladder is the
// connecting module, dim, its walls stacked floor to ceiling with white quilted cargo bags in beige
// straps (21), the round black-rimmed hatchways to the tunnel and the crew quarters either side, the
// fan-pleated round door in its aft wall (22). The tunnel and the corridor are lit white tiled
// passages with black-rimmed hatchways at both ends and a shut round hatch in each fore wall,
// dim and crowded with racks, lockers and bags (stores). In the tunnel TARS stands folded by the hatchway to the
// cryo-lab: four tall brushed-steel blocks, two dark faces of cyan text, his name lettered down one
// block (28, 33, 37). Worked, he unfolds and gives his honesty setting, then his humour setting,
// then folds back.
//
// The ladder carries the owner between the two (plan.js LADDER), and only the zone they set out
// from is drawn until they arrive; so each zone holds the shaft of the spoke and the ladder in it,
// and a plain likeness of the room at the other end, which fills the last of the climb.
import { THREE, basic, sign, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, ROOMS, TUBE, HATCHWAY, HATCH_Z, OPENINGS, CRAFT } from './plan.js';
import { surfaces, bin, mesh, cube, block, rod, pipe, quad, plate, wall, tube, strip, lamp, fill, gate, hatchRim, roundHole, band, reveal, onWall, openingHole, bag, hitBox, hash, unit, rounded, COLOURS, LAMPS, FACE } from './kit.js';
import { STORES } from './plan.js';

export const AREAS = ALL.dock;
export const DOORWAYS = WAYS.dock;

const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};

const T = ROOMS.tube;
const J = ROOMS.junction;
const AXIS = CRAFT + TUBE.y;                                // the tube's axis, over its floor
const WALL = Math.acos((CRAFT - AXIS) / TUBE.r);            // the bearing round the tube where its skin meets the floor
const BED = TUBE.r * Math.sin(WALL);                        // half the floor's width there
const CEIL = J.ceiling;                                     // the connecting module's ceiling, where the shaft comes down
const WELL = TUBE.well;                                     // the well at the tube's end, down the spoke
const RUNG = { x: 0.22, z: WELL.at[1] + 0.4, every: 0.3 };  // the spoke's ladder: half its width, its rungs' z, their spacing

///////////////
// Shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One flat triangle, its own normal turned toward `toward`: a facet of a folded or flat surface.
function facet(into, a, b, c, toward) {
  let n = unit(cross(sub(b, a), sub(c, a)));
  if (dot(n, toward) < 0) {
    n = n.map((v) => -v);
    [b, c] = [c, b];
  }
  for (const p of [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
  }
}

// A flat piece cut to an outline of [a, y] pairs with holes, placed by `at(a, y)`, facing `n`.
function sheet(into, outline, holes, at, n) {
  const shape = new THREE.Shape(outline.map(([a, y]) => new THREE.Vector2(a, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, y]) => new THREE.Vector2(a, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) facet(into, ...[0, 1, 2].map((k) => at(p.getX(index[i + k]), p.getY(index[i + k]))), n);
  geometry.dispose();
}

// `steps` points [a, y] round a circle about [ca, cy], the first `turn` round from +a.
const circle = (ca, cy, r, steps, turn = 0) => Array.from({ length: steps }, (_, i) => {
  const t = turn + (i / steps) * TAU;
  return [ca + r * Math.cos(t), cy + r * Math.sin(t)];
});

// The side of a round thing between two depths: the outline swept from `d0` to `d1` by `at(a, y,
// d)`, facing out from its middle (or in toward it, `inward`).
function collar(into, outline, at, d0, d1, middle, inward = false) {
  for (let i = 0; i < outline.length; i += 1) {
    const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
    const out = sub(at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (d0 + d1) / 2), at(middle[0], middle[1], (d0 + d1) / 2));
    quad(into, [at(...p, d0), at(...q, d0), at(...q, d1), at(...p, d1)], inward ? out.map((v) => -v) : out);
  }
}

// The shaft of the spoke: an upright round tube about [x, z], its skin facing in, from y0 to y1.
// Its faces are turned half a step, so a flat face, not a corner, is nearest along each axis.
function shaft(into, [x, z], r, y0, y1, sides = 16) {
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [k, k + 1].map((i) => ((i + 0.5) / sides) * TAU);
    const at = (t, y) => [x + r * Math.cos(t), y, z + r * Math.sin(t)];
    const n = (t) => [-Math.cos(t), 0, -Math.sin(t)];
    quad(into, [at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1)], n((t0 + t1) / 2), undefined, [n(t0), n(t1), n(t1), n(t0)]);
  }
}
// The well's opening in a floor or a ceiling: the same circle as the shaft, [x, z] pairs, cut back
// to `edge` along z where it runs past a wall.
const wellHole = (edge = Infinity, r = WELL.r) => circle(WELL.at[0], WELL.at[1], r, 16, PI / 16).map(([x, z]) => [x, Math.min(z, edge)]);

// The tube's round section at the hatch's angles, its foot cut flat at the floor: [x, y] pairs.
const tubeRound = (steps = 28) => circle(0, AXIS, TUBE.r, steps).map(([x, y]) => [x, Math.max(CRAFT, y)]);

// Every heap of `b` made into a mesh of the shared material of the same name, in `zone`.
function heaps(zone, b, prefix) {
  const s = surfaces();
  for (const [name, into] of Object.entries(b)) mesh(zone, into, s[name], `endurance-dock-${prefix}-${name}`);
}
const bins = (...names) => Object.fromEntries(names.map((name) => [name, bin()]));

///////////////
// The spoke: its shaft and its ladder, drawn in both zones
///////////////

// The shaft from the connecting module's ceiling up to the tube's floor, and the ladder down it from
// the grab handles over the well to the connecting module's floor: two flat stiles, round rungs, and
// the brackets that hold it off the shaft's wall and the module's fore wall.
function spoke(b) {
  shaft(b.tile, WELL.at, WELL.r, CEIL, CRAFT);
  const [z, x] = [RUNG.z, RUNG.x];
  const top = CRAFT - 0.06;
  const long = top - J.floor;
  for (const s of [-1, 1]) {
    block(b.rail, [s * x, J.floor + long / 2, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.013, long / 2, 0.024]);
    // Over the well the stiles rise into grab handles, bent back over the ladder.
    pipe(b.rail, [[s * x, top - 0.05, z], [s * x, CRAFT + 0.82, z], [s * x, CRAFT + 0.98, z - 0.12], [s * x, CRAFT + 0.98, z - 0.3]], 0.019, 8);
    for (let y = J.floor + 0.55; y < top; y += 1.15) {
      const back = y < CEIL ? J.z[1] : WELL.at[1] + Math.sqrt(WELL.r ** 2 - x ** 2) - 0.01;
      cube(b.dark, 0.05, 0.05, back - z - 0.02, s * x, y, (z + 0.02 + back) / 2);
    }
  }
  for (let y = J.floor + RUNG.every; y < top; y += RUNG.every) rod(b.rail, [-x, y, z], [x, y, z], 0.016, 6);
}

///////////////
// The docking tube (20) and the hub's hatch (18)
///////////////

// The hatch's frame: a thick dark ring round the doorway, standing `deep` into the tube, square bolt
// blocks round its face. The leaf, held open on its hinge arms against the tube's +x side, its
// ribbed face toward the walkway: `x` the plane of its middle, `z` its middle along the tube.
const FRAME = { deep: 0.16 };
const LEAF = { r: 1.05, thick: 0.08, x: 0.84, z: T.z[0] + FRAME.deep + 0.14 + 1.05, ribs: 12 };

// A point of the leaf: `a` along its face (toward +z), `b` up from the doorway's middle, `d` out of
// its ribbed face toward the walkway.
const onLeaf = (a, b, d) => [LEAF.x - d, CRAFT + HATCHWAY.y + b, LEAF.z + a];

function frame(b) {
  const z0 = T.z[0];
  const hole = roundHole(0, CRAFT);
  band(b.rim, hole, tubeRound(hole.length), (a, y) => [a, y, z0 + FRAME.deep], [0, 0, 1]);
  reveal(b.rim, hole, (a, y, d) => [a, y, z0 + FRAME.deep - d], FRAME.deep + 0.02, [0, CRAFT + HATCHWAY.y]);
  // The square bolt blocks on its face, and a ring of small bolts along its inner edge.
  for (let i = 0; i < 16; i += 1) {
    const t = ((i + 0.5) / 16) * TAU;
    const [a, y] = [1.2 * Math.cos(t), CRAFT + 0.97 + 1.2 * Math.sin(t)];
    if (y < CRAFT + 0.06) continue;
    block(b.bolt, [a, y, z0 + FRAME.deep + 0.02], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], [0.04, 0.035, 0.02]);
  }
  for (let i = 0; i < 24; i += 1) {
    const t = ((i + 0.5) / 24) * TAU;
    const [a, y] = [1.13 * Math.cos(t), CRAFT + HATCHWAY.y + 1.13 * Math.sin(t)];
    if (y < CRAFT + 0.04) continue;
    cube(b.bolt, 0.022, 0.022, 0.016, a, y, z0 + FRAME.deep + 0.008);
  }
  // The hinge on the frame's +x side: a block on the face, its knuckle, and the arm to the leaf.
  for (const y of [CRAFT + 0.42, CRAFT + 1.48]) {
    cube(b.rail, 0.12, 0.2, 0.08, 1.17, y, z0 + FRAME.deep + 0.04);
    rod(b.rail, [1.1, y - 0.12, z0 + FRAME.deep + 0.12], [1.1, y + 0.12, z0 + FRAME.deep + 0.12], 0.035, 8);
    rod(b.rail, [1.1, y, z0 + FRAME.deep + 0.12], [LEAF.x + 0.03, y, LEAF.z - LEAF.r + 0.08], 0.028, 6);
  }
}

// The hub's hatch held open (18): a white disc, a raised outer band and a recessed grey field
// crossed by twelve raised radial ribs, each riveted, from a small dark port ringed with bolts at its
// middle; the crank wheel low to the right of the port and the lever from a knob beside the port
// down to it.
function leaf(b) {
  const foot = -(HATCHWAY.y - 0.03);
  const rim = circle(0, 0, LEAF.r, 40).map(([a, y]) => [a, Math.max(foot, y)]);
  const field = circle(0, 0, 0.84, 36);
  const port = circle(0, 0, 0.26, 20);
  const glass = circle(0, 0, 0.17, 16);
  const n = [-1, 0, 0];
  const at = (d) => (a, y) => onLeaf(a, y, d);
  sheet(b.frame, rim, [field], at(LEAF.thick / 2), n);
  sheet(b.door, field, [port], at(0.015), n);
  collar(b.frame, field, onLeaf, 0.015, LEAF.thick / 2, [0, 0], true);
  collar(b.frame, rim, onLeaf, -LEAF.thick / 2, LEAF.thick / 2, [0, 0]);
  // The ribs, raised, with three rivets along each.
  for (let k = 0; k < LEAF.ribs; k += 1) {
    const t = (k / LEAF.ribs) * TAU + PI / 2;
    const along = [0, Math.sin(t), Math.cos(t)];
    const across = [0, Math.cos(t), -Math.sin(t)];
    block(b.frame, onLeaf(0.55 * Math.cos(t), 0.55 * Math.sin(t), 0.045), [along, across, n], [0.29, 0.024, 0.03]);
    for (const r of [0.36, 0.55, 0.74]) cube(b.bolt, 0.014, 0.014, 0.014, ...onLeaf(r * Math.cos(t), r * Math.sin(t), 0.078));
  }
  // The port: a dark bolted ring standing proud, the black glass in it.
  sheet(b.rim, port, [glass], at(0.09), n);
  collar(b.rim, port, onLeaf, 0.015, 0.09, [0, 0]);
  collar(b.rim, glass, onLeaf, 0.05, 0.09, [0, 0], true);
  sheet(b.dark, glass, [], at(0.05), n);
  for (let i = 0; i < 16; i += 1) {
    const t = (i / 16) * TAU;
    cube(b.bolt, 0.016, 0.016, 0.016, ...onLeaf(0.215 * Math.cos(t), 0.215 * Math.sin(t), 0.098));
  }
  // The crank wheel on its boss, its nut, and the lever from the knob beside the port.
  const crank = [0.36, -0.3];
  const wheel = circle(...crank, 0.12, 14);
  collar(b.rail, circle(...crank, 0.06, 10), onLeaf, 0.015, 0.1, crank);
  sheet(b.rail, wheel, [], at(0.12), n);
  collar(b.rail, wheel, onLeaf, 0.1, 0.12, crank);
  block(b.bolt, onLeaf(...crank, 0.135), [[0, 0, 1], [0, 1, 0], n], [0.03, 0.03, 0.016]);
  const knob = [0.31, -0.02];
  collar(b.rail, circle(...knob, 0.045, 10), onLeaf, 0.07, 0.14, knob);
  sheet(b.rail, circle(...knob, 0.045, 10), [], at(0.14), n);
  rod(b.rail, onLeaf(...knob, 0.13), onLeaf(...crank, 0.13), 0.024, 6);
}

// The tube: its tiled skin round the walkway, the floor with the well cut in it, the far end, the
// ladder along its -x wall and the grab rail along its +x wall, the fluorescent lamp overhead.
function tubeRoom(zone) {
  const b = bins('tile', 'floor', 'rim', 'bolt', 'dark', 'rail', 'frame', 'door', 'tubeLamp');
  const [z0, z1] = T.z;
  tube(b.tile, [0, AXIS, z0], [0, AXIS, z1], TUBE.r, { sides: 32, from: -WALL, to: WALL });
  sheet(b.tile, tubeRound(32), [], (a, y) => [a, y, z1], [0, 0, -1]);
  plate(b.floor, [[-BED, z0], [BED, z0], [BED, z1], [-BED, z1]], CRAFT, 1, [wellHole()]);
  for (const s of [-1, 1]) cube(b.dark, 0.04, 0.012, TUBE.end - z0 - 0.1, s * (TUBE.walk + 0.08), CRAFT + 0.006, (z0 + TUBE.end) / 2);
  // A dark collar round the well.
  band(b.rim, wellHole(), wellHole(Infinity, WELL.r + 0.1), (x, z) => [x, CRAFT + 0.004, z], [0, 1, 0]);
  frame(b);
  leaf(b);
  // The ladder along the -x wall: two dark channels standing off the tiles, steel rungs across them.
  const R = 1.21;
  const on = (bearing, z, r = R) => [-r * Math.sin(bearing * DEG), AXIS + r * Math.cos(bearing * DEG), z];
  const [b0, b1] = [52, 98];
  const [l0, l1] = [z0 + 0.35, z1 - 0.15];
  for (const bearing of [b0, b1]) {
    const out = [-Math.sin(bearing * DEG), Math.cos(bearing * DEG), 0];
    const round = [Math.cos(bearing * DEG), Math.sin(bearing * DEG), 0];
    block(b.dark, on(bearing, (l0 + l1) / 2), [[0, 0, 1], out, round], [(l1 - l0) / 2, 0.022, 0.026]);
    for (let z = l0 + 0.2; z < l1; z += 0.8) block(b.dark, on(bearing, z, (R + TUBE.r) / 2 + 0.01), [[0, 0, 1], out, round], [0.03, (TUBE.r - R) / 2, 0.02]);
  }
  for (let z = l0 + 0.15; z < l1 - 0.05; z += 0.36) rod(b.rail, on(b0 + 2, z, R - 0.02), on(b1 - 2, z, R - 0.02), 0.016, 6);
  // The grab rail along the +x wall, past the leaf, on three brackets.
  const rail = (z) => on(-64, z, 1.17);
  rod(b.rail, rail(LEAF.z + LEAF.r + 0.12), rail(z1 - 0.12), 0.022, 8);
  for (const z of [LEAF.z + LEAF.r + 0.2, (LEAF.z + LEAF.r + z1) / 2, z1 - 0.2]) rod(b.rail, rail(z), on(-64, z, TUBE.r + 0.01), 0.014, 6);
  // The fluorescent lamp (20): two tubes under a white housing, dark end caps.
  const [lx, ly, lz] = LAYOUT.tubeLamp;
  cube(b.frame, 0.17, 0.05, 1.34, lx, ly + 0.05, lz);
  for (const dz of [-0.64, 0.64]) cube(b.dark, 0.13, 0.05, 0.04, lx, ly - 0.005, lz + dz);
  for (const dx of [-0.035, 0.035]) rod(b.tubeLamp, [lx + dx, ly - 0.01, lz - 0.62], [lx + dx, ly - 0.01, lz + 0.62], 0.016, 6);
  spoke(b);
  ghostJunction(b);
  heaps(zone, b, 'tube');
  lamp(zone, [lx, ly - 0.15, lz], LAMPS.tube, { power: 0.85, reach: 7 });
  // The ladder's head: the control that takes the owner down.
  hitBox(zone, 'ladderTop', 1.1, 2.0, 1.1, ...LAYOUT.ladderTop);
}

// The connecting module as the end of a climb down sees it before it is drawn itself: its floor,
// its walls with their hatchways and its ceiling under the shaft, plain.
function ghostJunction(b) {
  const { x: [x0, x1], z: [z0, z1], floor: y0 } = J;
  plate(b.floor, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0);
  plate(b.door, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], CEIL, -1, [wellHole(z1 - 0.005)]);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === 'junction' && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const at = { '-x': x0, '+x': x1, '-z': z0, '+z': z1 }[side];
    wall(b.door, { across: alongX ? 'z' : 'x', at, from: alongX ? x0 : z0, to: alongX ? x1 : z1, low: y0, high: CEIL, facing: side[0] === '-' ? 1 : -1, holes });
  }
}

///////////////
// The connecting module (21, 22)
///////////////

// The rows of bags up a wall, as heights over the floor. The two joins low down move from column to
// column; the band about the eye is kept to one row of flat bags, so the owner can walk up close.
const ROWS = [0.02, 0.5, 1.0, 1.5, 1.9, CEIL - J.floor - 0.02];
const FLAT = 3;

// A wall of the connecting module stacked floor to ceiling with white quilted cargo bags in beige
// straps (21), along `side` from a0 to a1: columns of bags of their own widths and heights, each
// bag strapped twice down and once across, a buckle on the strap.
function stack(b, side, a0, a1, seed) {
  const { at, inward } = onWall('junction', side);
  const across = unit(cross([0, 1, 0], inward));
  const dir = Math.sign(a1 - a0);
  let a = a0;
  for (let i = 0; Math.abs(a1 - a) > 0.15; i += 1) {
    const h = (k) => hash(seed + i * 13 + k);
    let w = Math.min(Math.abs(a1 - a), 0.38 + 0.16 * h(0));
    if (Math.abs(a1 - a) - w < 0.24) w = Math.abs(a1 - a);
    const joins = ROWS.map((y, k) => (k === 1 || k === 2 ? y + (h(k) - 0.5) * 0.14 : y));
    const mid = a + (dir * w) / 2;
    for (let r = 0; r + 1 < joins.length; r += 1) {
      const [lo, hi] = [joins[r], joins[r + 1]];
      const deep = r === FLAT ? 0.075 + 0.02 * h(r + 5) : 0.19 + 0.045 * h(r + 5);
      const tall = hi - lo - 0.02;
      const wide = w - 0.03 - 0.03 * h(r + 11);
      bag(b.bagCloth, b.strap, at(mid, J.floor + (lo + hi) / 2, deep / 2), [wide, tall, deep], inward);
      if (r === FLAT) continue;
      const face = at(mid, J.floor + lo + tall * (0.42 + 0.12 * h(r + 17)), deep + 0.004);
      block(b.strap, face, [across, [0, 1, 0], inward], [wide / 2 + 0.004, 0.022, 0.004]);
      const buckle = face.map((v, k) => v + across[k] * wide * 0.28 * (h(r + 23) > 0.5 ? 1 : -1) + inward[k] * 0.006);
      block(b.bolt, buckle, [across, [0, 1, 0], inward], [0.024, 0.032, 0.006]);
    }
    a += dir * w;
  }
}

// The iris door in the aft wall (22): a round white leaf, fan-pleated on both faces into a star of
// triangular folds meeting at a raised middle, a small flag and a few dots near its top; hung on a
// hinge at its -x side and swung into the room to open, showing the black-rimmed round way behind
// it, which runs a little way to a shut grey hatch.
const IRIS = { ...LAYOUT.iris, thick: 0.08, rise: 0.09, points: 14, tip: 0.8, notch: 0.36, open: 84 * DEG };
IRIS.hinge = [IRIS.at[0] - IRIS.r - 0.04, IRIS.at[1], J.z[0] + 0.03];
const STAR = Array.from({ length: IRIS.points * 2 }, (_, k) => {
  const t = PI / 2 + (k * PI) / IRIS.points;
  const r = k % 2 ? IRIS.tip : IRIS.notch;
  return [r * Math.cos(t), r * Math.sin(t)];
});

// The leaf's flag and dots, and the scuffs of its white paint, on a clear sheet the size of the leaf,
// left clear over the pleats.
function irisMarks(pen, w, h) {
  const k = w / (2 * IRIS.r);
  const X = (a) => w / 2 + a * k;
  const Y = (y) => h / 2 - y * k;
  pen.clearRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.arc(w / 2, h / 2, IRIS.r * k, 0, TAU);
  STAR.forEach(([a, y], i) => (i ? pen.lineTo(X(a), Y(y)) : pen.moveTo(X(a), Y(y))));
  pen.closePath();
  pen.clip('evenodd');
  for (let i = 0; i < 80; i += 1) {
    const t = hash(i + 41) * TAU;
    const r = (0.4 + 0.6 * hash(i + 97)) * IRIS.r;
    pen.fillStyle = `rgba(48, 44, 40, ${0.2 + 0.45 * hash(i + 151)})`;
    pen.beginPath();
    pen.ellipse(X(r * Math.cos(t)), Y(r * Math.sin(t)), (0.003 + 0.012 * hash(i + 7)) * k, (0.003 + 0.008 * hash(i + 9)) * k, hash(i + 3) * PI, 0, TAU);
    pen.fill();
  }
  pen.restore();
  // The flag over the top of the star: thirteen stripes and the blue canton with its stars.
  const [fw, fh] = [0.13 * k, 0.075 * k];
  const [fx, fy] = [X(0) - fw / 2, Y(0.865) - fh / 2];
  for (let s = 0; s < 13; s += 1) {
    pen.fillStyle = s % 2 ? '#F2F0EA' : '#B3202A';
    pen.fillRect(fx, fy + (s * fh) / 13, fw, fh / 13 + 0.5);
  }
  pen.fillStyle = '#2C3A6E';
  pen.fillRect(fx, fy, fw * 0.42, fh * (7 / 13));
  pen.fillStyle = 'rgba(240, 240, 236, 0.8)';
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 5; c += 1) pen.fillRect(fx + fw * (0.04 + c * 0.075), fy + fh * (0.06 + r * 0.12), 1.2, 1.2);
  // The dots either side of it and under it in the notch of the star, and a small ring.
  pen.fillStyle = '#2A2826';
  for (const [a, y] of [[-0.16, 0.86], [-0.24, 0.84], [0.16, 0.86], [0.24, 0.84], [0, 0.66], [-0.06, 0.58], [0.06, 0.58]]) {
    pen.beginPath();
    pen.arc(X(a), Y(y), 0.015 * k, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = '#2A2826';
  pen.lineWidth = 0.008 * k;
  pen.beginPath();
  pen.arc(X(0.33), Y(0.8), 0.022 * k, 0, TAU);
  pen.stroke();
}

function iris(zone, b) {
  const [ix, iy] = IRIS.at;
  const z0 = J.z[0];
  // The way behind: a black bolted rim on the wall's face, its reveal, the short dark round way and
  // the shut hatch at its end.
  const hole = circle(ix, iy, IRIS.r, 28);
  band(b.rim, hole, circle(ix, iy, IRIS.r + 0.12, 28), (a, y) => [a, y, z0 + 0.015], [0, 0, 1]);
  reveal(b.rim, hole, (a, y, d) => [a, y, z0 + 0.015 - d], 0.09, [ix, iy]);
  for (let i = 0; i < 14; i += 1) {
    const t = ((i + 0.5) / 14) * TAU;
    cube(b.bolt, 0.026, 0.026, 0.016, ix + (IRIS.r + 0.06) * Math.cos(t), iy + (IRIS.r + 0.06) * Math.sin(t), z0 + 0.022);
  }
  collar(b.dark, hole, (a, y, d) => [a, y, z0 - d], 0.07, 0.6, [ix, iy], true);
  sheet(b.rim, hole, [circle(ix, iy, 0.68, 24)], (a, y) => [a, y, z0 - 0.6], [0, 0, 1]);
  sheet(b.door, circle(ix, iy, 0.68, 24), [], (a, y) => [a, y, z0 - 0.6], [0, 0, 1]);
  // The leaf, on its hinge.
  const group = new THREE.Group();
  group.name = 'iris';
  group.position.set(...IRIS.hinge);
  zone.add(group);
  const swing = new THREE.Group();
  group.add(swing);
  const c = IRIS.r + 0.04;
  const L = (a, y, d) => [c + a, y, d];
  const disc = circle(0, 0, IRIS.r, 40);
  const f = { frame: bin() };
  for (const s of [1, -1]) {
    const face = s * (IRIS.thick / 2);
    sheet(f.frame, disc, [STAR], (a, y) => L(a, y, face), [0, 0, s]);
    for (let k = 0; k < STAR.length; k += 1) facet(f.frame, L(0, 0, face + s * IRIS.rise), L(...STAR[k], face), L(...STAR[(k + 1) % STAR.length], face), [0, 0, s]);
  }
  collar(f.frame, disc, L, -IRIS.thick / 2, IRIS.thick / 2, [0, 0]);
  mesh(swing, f.frame, surfaces().frame, 'endurance-dock-iris-leaf');
  for (const s of [1, -1]) sign(swing, 2 * IRIS.r, 2 * IRIS.r, irisMarks, { x: c, z: s * (IRIS.thick / 2 + 0.002), ry: s > 0 ? 0 : PI, ppm: 220, transparent: true });
  hitBox(group, 'endurance-iris-reach', 2 * IRIS.r + 0.2, 2 * IRIS.r + 0.2, 0.2, c, 0, 0);
  return { group, swing, open: 0 };
}

// The iris worked: swung open toward the room's -x corner, or shut again.
function swingIris(own, p, state) {
  if (!own?.swing) return;
  const [from, to] = state?.on ? [0, 1] : [1, 0];
  own.open = from + (to - from) * smooth(p);
  own.swing.rotation.y = -IRIS.open * own.open;
}

///////////////
// TARS (28, 29, 33, 37)
///////////////

// Where he stands, each block's width and the gap between, his depth and height, the shoulder axle
// his outer blocks swing on, the top of the foot that slides out of each, how far his outer blocks
// swing and part when he unfolds; the joints across his blocks, as heights over the floor; and his
// two display faces, across his inner blocks.
const TARS = { at: LAYOUT.tars.at, block: 0.19, gap: 0.004, deep: 2 * LAYOUT.tars.half[1], tall: 1.6, pivot: 1.45, foot: 0.47, spread: 26 * DEG, part: 0.03 };
const SEAMS = [TARS.foot + 0.005, 1.18, 1.47];
const FACES = { y: 0.98, w: 2 * TARS.block, h: 0.3 };  // across his middle (28, 33)

// What his steel reflects: a dim room with two broad bands of lamplight, as a wrap-round picture.
function shine() {
  const map = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#15181B';
    pen.fillRect(0, 0, w, h);
    const band = pen.createLinearGradient(0, 0, 0, h);
    band.addColorStop(0, '#3A3F44');
    band.addColorStop(0.3, '#E8ECEF');
    band.addColorStop(0.42, '#4A5055');
    band.addColorStop(0.62, '#1C2024');
    band.addColorStop(1, '#0E1012');
    pen.fillStyle = band;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(240, 244, 248, 0.8)';
    for (const x of [0.12, 0.47, 0.8]) pen.fillRect(w * x, h * 0.18, w * 0.08, h * 0.12);
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

// His brushed steel: the shared steel with the grain of a brushed block drawn on it, its joints and
// the fine lines down its faces, mapped one block wide and his height tall.
let brushed = null;
function steel() {
  if (brushed) return brushed;
  const map = canvasTex(128, 1024, (pen, w, h) => {
    const row = (y) => h * (1 - y / TARS.tall);
    pen.fillStyle = '#8D959B';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i += 1) {
      pen.fillStyle = i % 2 ? `rgba(250, 252, 255, ${0.05 + 0.1 * hash(i + 611)})` : `rgba(28, 32, 36, ${0.05 + 0.1 * hash(i + 811)})`;
      pen.fillRect(w * hash(i + 11), h * hash(i + 211) * 0.7, 1 + 1.5 * hash(i + 1011), h * (0.2 + 0.8 * hash(i + 411)));
    }
    const grime = pen.createLinearGradient(0, h, 0, row(0.6));
    grime.addColorStop(0, 'rgba(40, 38, 34, 0.35)');
    grime.addColorStop(1, 'rgba(40, 38, 34, 0)');
    pen.fillStyle = grime;
    pen.fillRect(0, row(0.6), w, h - row(0.6));
    for (const y of SEAMS) {
      pen.fillStyle = '#25292C';
      pen.fillRect(0, row(y) - 2, w, 3);
      pen.fillStyle = 'rgba(255, 255, 255, 0.45)';
      pen.fillRect(0, row(y) + 1, w, 1);
    }
    pen.fillStyle = 'rgba(36, 40, 44, 0.85)';
    pen.fillRect(0, 0, 2, h);
    pen.fillRect(w - 2, 0, 2, h);
    pen.fillStyle = 'rgba(36, 40, 44, 0.45)';
    pen.fillRect(w * 0.5, row(SEAMS[1]), 1, row(SEAMS[0]) - row(SEAMS[1]));
    pen.fillRect(w * 0.33, row(TARS.tall), 1, row(SEAMS[2]) - row(TARS.tall));
    for (const [u, y] of [[0.2, 1.555], [0.8, 1.555], [0.2, 0.53], [0.8, 0.53], [0.2, 0.1], [0.8, 0.1]]) {
      pen.fillStyle = '#3A3E42';
      pen.beginPath();
      pen.arc(w * u, row(y), 2.2, 0, TAU);
      pen.fill();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  brushed = surfaces().steel.clone();
  brushed.map = map;
  brushed.color.set('#FFFFFF');
  brushed.metalness = 0.8;
  brushed.roughness = 0.34;
  brushed.envMap = shine();                  // broad highlights off the room's lamps
  brushed.envMapIntensity = 0.9;
  brushed.emissive.set('#000000');
  brushed.emissiveMap = null;
  brushed.emissiveIntensity = 0;
  brushed.flatShading = false;
  return brushed;
}

// A box of his, x0..x1 across, y0..y1 over his floor, z0..z1 front to back, in a frame `lift` over
// his floor; its faces mapped so the joints of the steel fall at the same heights on every block.
function slab(into, [x0, x1], [y0, y1], [z0, z1], lift, skip = []) {
  const u = (a) => a / TARS.block;
  const v = (y) => y / TARS.tall;
  const p = (x, y, z) => [x, y - lift, z];
  const faces = {
    '+z': [[p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], [0, 0, 1], [[u(x0), v(y0)], [u(x1), v(y0)], [u(x1), v(y1)], [u(x0), v(y1)]]],
    '-z': [[p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)], [0, 0, -1], [[u(x1), v(y0)], [u(x0), v(y0)], [u(x0), v(y1)], [u(x1), v(y1)]]],
    '+x': [[p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)], [1, 0, 0], [[u(z1), v(y0)], [u(z0), v(y0)], [u(z0), v(y1)], [u(z1), v(y1)]]],
    '-x': [[p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)], [-1, 0, 0], [[u(z0), v(y0)], [u(z1), v(y0)], [u(z1), v(y1)], [u(z0), v(y1)]]],
    '+y': [[p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], [0, 1, 0], [[u(x0), v(z1)], [u(x1), v(z1)], [u(x1), v(z0)], [u(x0), v(z0)]]],
    '-y': [[p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)], [0, -1, 0], [[u(x0), v(z0)], [u(x1), v(z0)], [u(x1), v(z1)], [u(x0), v(z1)]]],
  };
  for (const [name, [corners, n, uvs]] of Object.entries(faces)) if (!skip.includes(name)) quad(into, corners, n, uvs);
}

// One block from x0 to x1: its upper block from the foot's joint to his top, and the foot below,
// which slides down out of it as he unfolds; most of the foot stays hidden up inside.
function blockOf(upper, foot, [x0, x1], lift) {
  const [z0, z1] = [-TARS.deep / 2, TARS.deep / 2];
  slab(upper, [x0, x1], [TARS.foot + 0.01, TARS.tall], [z0, z1], lift);
  const inset = (x1 - x0) * 0.015;
  slab(foot, [x0 + inset, x1 - inset], [0, TARS.foot + 0.26], [z0 + 0.004, z1 - 0.004], lift, ['+y']);
}

// His faces: the two screens, dark in their bezels, lit with lines of cyan text (28, 33); `k` 0 his
// running text, 1 his honesty setting, 2 his humour setting.
const SAYS = [null, ['HONESTY', '90%'], ['HUMOR', '75%']];
const GLYPHS = 'ABCDEFGHIKLMNOPRSTUVWXY0123456789:.-/';
const words = (seed, length) => Array.from({ length }, (_, i) => (hash(seed + i * 3) < 0.16 ? ' ' : GLYPHS[Math.floor(hash(seed + i * 7) * GLYPHS.length)])).join('');
function faces(k) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const half = w / 2;
    const pad = half * 0.07;
    const screens = [0, 1].map((s) => [s * half + pad, pad, half - 2 * pad, h - 2 * pad]);
    for (const [x, y, sw, sh] of screens) {
      pen.fillStyle = '#1C2124';
      pen.fillRect(x - pad * 0.5, y - pad * 0.5, sw + pad, sh + pad);
      pen.fillStyle = '#05080A';
      pen.fillRect(x, y, sw, sh);
    }
    const line = h * 0.062;
    const mono = `500 ${Math.round(line * 0.86)}px "Menlo", "Courier New", monospace`;
    pen.textBaseline = 'top';
    pen.textAlign = 'left';
    pen.font = mono;
    const [lx, ly, lw, lh] = screens[0];
    pen.fillStyle = COLOURS.cyan;
    if (!SAYS[k]) {
      for (let r = 0; r < 12; r += 1) {
        const indent = r % 4 === 0 ? 0 : 2 + Math.floor(hash(r + 31) * 3);
        const long = Math.floor(6 + hash(r + 57) * (17 - indent));
        pen.fillText(words(r * 41, long), lx + lw * 0.06 + indent * line * 0.5, ly + lh * 0.06 + r * line * 1.18);
      }
    } else {
      const [name, value] = SAYS[k];
      let size = Math.round(lh * 0.2);
      for (pen.font = `600 ${size}px ${FACE}`; pen.measureText(name).width > lw * 0.86 && size > 6; pen.font = `600 ${size}px ${FACE}`) size -= 1;
      pen.fillText(name, lx + lw * 0.07, ly + lh * 0.16);
      pen.font = `600 ${Math.round(lh * 0.36)}px ${FACE}`;
      pen.fillText(value, lx + lw * 0.07, ly + lh * 0.44);
      pen.font = mono;
      pen.fillText(words(k * 97, 12), lx + lw * 0.07, ly + lh * 0.86);
    }
    const [rx, ry, rw, rh] = screens[1];
    pen.font = mono;
    pen.fillStyle = '#7FE3C4';
    for (let r = 0; r < 11; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (hash(r * 5 + c + 301) < 0.25) continue;
        pen.fillText(words(r * 19 + c * 7 + 500, 2 + Math.floor(hash(r + c + 77) * 3)), rx + rw * (0.06 + c * 0.32), ry + rh * 0.06 + r * line * 1.25);
      }
    }
  };
}

// His name lettered down his second block, read from the foot up, cut into the steel, and the
// pairs of dots beside it (33, 37).
function lettering(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.save();
  pen.translate(w * 0.3, h * 0.5);
  pen.rotate(-PI / 2);
  pen.font = `500 ${Math.round(w * 0.5)}px ${FACE}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.letterSpacing = `${Math.round(w * 0.06)}px`;
  pen.fillStyle = 'rgba(60, 50, 34, 0.55)';
  pen.fillText('TARS', 0, 0);
  pen.strokeStyle = 'rgba(150, 120, 78, 0.9)';
  pen.lineWidth = Math.max(1.5, w * 0.018);
  pen.strokeText('TARS', 0, 0);
  pen.restore();
  pen.strokeStyle = 'rgba(150, 120, 78, 0.85)';
  pen.lineWidth = Math.max(1.5, w * 0.014);
  for (const g of [0, 1, 2]) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]].filter((d, i) => i === 0 || hash(g * 4 + i + 61) > 0.25)) {
      pen.beginPath();
      pen.arc(w * (0.68 + dx * 0.16), h * (0.32 + g * 0.16 + dy * 0.05), w * 0.045, 0, TAU);
      pen.stroke();
    }
  }
}

// TARS folded beside the hatchway to the cryo-lab, facing into the tunnel: his four blocks side by
// side, the outer two each on the shoulder axle so they can swing; the inner two, which carry his
// faces and his name, standing still.
function tars(zone) {
  const group = new THREE.Group();
  group.name = 'tars';
  group.position.set(...TARS.at);
  zone.add(group);
  const metal = steel();
  const width = TARS.block - TARS.gap;
  const xOf = (i) => (i - 1.5) * TARS.block;
  const inner = { upper: bin(), foot: bin() };
  for (const i of [1, 2]) blockOf(inner.upper, inner.foot, [xOf(i) - width / 2, xOf(i) + width / 2], 0);
  mesh(group, inner.upper, metal, 'endurance-tars-inner');
  mesh(group, inner.foot, metal, 'endurance-tars-inner-feet');
  const outer = [0, 3].map((i) => {
    const swing = new THREE.Group();
    swing.position.set(xOf(i), TARS.pivot, 0);
    group.add(swing);
    const foot = new THREE.Group();
    swing.add(foot);
    const b = { upper: bin(), foot: bin() };
    blockOf(b.upper, b.foot, [-width / 2, width / 2], TARS.pivot);
    mesh(swing, b.upper, metal, `endurance-tars-block-${i}`);
    mesh(foot, b.foot, metal, `endurance-tars-foot-${i}`);
    return { swing, foot, x: xOf(i) };
  });
  const z = TARS.deep / 2 + 0.0015;
  const signs = SAYS.map((said, k) => {
    const made = sign(group, FACES.w, FACES.h, faces(k), { y: FACES.y, z, ppm: 1400, transparent: true });
    made.visible = k === 0;
    made.name = `endurance-tars-says-${k}`;
    return made;
  });
  sign(group, TARS.block - 0.01, 0.34, lettering, { x: xOf(1), y: 1.37, z, ppm: 1100, transparent: true });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.007, 0.011), basic(COLOURS.cyan));
  cursor.position.set(-FACES.w / 2 + 0.03, FACES.y - FACES.h / 2 + 0.024, z + 0.0008);
  group.add(cursor);
  hitBox(group, 'endurance-tars-reach', 4 * TARS.block + 0.04, TARS.tall + 0.02, TARS.deep + 0.04, 0, TARS.tall / 2, 0);
  return { group, outer, signs, cursor, pose: 0, says: 0 };
}

// His stance, `u` 0 folded to 1 unfolded: the outer blocks swung forward at the shoulder, their
// feet slid down until they stand on the floor, parted a little from the inner two; `nod` a small
// rock of the outer blocks as he speaks.
function stance(own, u, nod = 0) {
  if (!own?.outer) return;
  own.pose = u;
  const k = smooth(clamp(u));
  const swing = TARS.spread * k + nod;
  const reach = TARS.pivot - 0.01;
  for (const block of own.outer) {
    block.swing.position.x = block.x + Math.sign(block.x) * TARS.part * k;
    block.swing.rotation.x = -swing;
    block.foot.position.y = -((reach - ((TARS.deep * 0.97) / 2) * Math.sin(swing)) / Math.cos(swing) - reach);
  }
}

// Which of his faces shows: his running text, his honesty setting or his humour setting.
function say(own, k) {
  if (!own?.signs) return;
  own.says = k;
  own.signs.forEach((made, i) => {
    made.visible = i === k;
  });
  own.cursor.visible = k === 0;
}

// What a click on TARS does, by the count of clicks: the first unfolds him and shows his honesty
// setting, the second his humour setting, the third folds him back to his running text.
export const tarsSays = (count) => (count ?? 0) % 3;
const stood = (count) => (tarsSays(count) === 0 ? 0 : 1);
function work(own, p, state) {
  const count = state?.count ?? 0;
  const [from, to] = [stood(count - 1), stood(count)];
  stance(own, from + (to - from) * p, from === to ? 3 * DEG * Math.sin(PI * p) * Math.sin(PI * p) : 0);
  if (p >= 0.5) say(own, tarsSays(count));
}

///////////////
// The connecting module, put together
///////////////

// The tube as the end of a climb up sees it before it is drawn itself: its tiled skin, its floor
// round the well, its far end, the hatch's frame and the dark of the airlock beyond.
function ghostTube(b) {
  const [z0, z1] = T.z;
  tube(b.tile, [0, AXIS, z0], [0, AXIS, z1], TUBE.r, { sides: 20, from: -WALL, to: WALL });
  sheet(b.tile, tubeRound(20), [], (a, y) => [a, y, z1], [0, 0, -1]);
  plate(b.floor, [[-BED, z0], [BED, z0], [BED, z1], [-BED, z1]], CRAFT, 1, [wellHole()]);
  band(b.rim, roundHole(0, CRAFT), tubeRound(28), (a, y) => [a, y, z0 + FRAME.deep], [0, 0, 1]);
  sheet(b.dark, circle(0, CRAFT + HATCHWAY.y, 1.3, 20), [], (a, y) => [a, y, -0.7], [0, 0, 1]);
}

function junctionRoom(zone) {
  const b = bins('floor', 'greyQuilt', 'bagCloth', 'strap', 'rim', 'bolt', 'dark', 'door', 'frame', 'rail', 'tile', 'cool');
  const { x: [x0, x1], z: [z0, z1], floor: y0 } = J;
  plate(b.floor, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0);
  const top = wellHole(z1 - 0.005);
  plate(b.greyQuilt, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], CEIL, -1, [top]);
  band(b.rim, top, wellHole(z1 - 0.005, WELL.r + 0.12), (x, z) => [x, CEIL - 0.006, z], [0, -1, 0]);
  const irisHole = circle(IRIS.at[0], IRIS.at[1], IRIS.r, 28);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === 'junction' && o.wall === side).map((o) => openingHole(o));
    if (side === '-z') holes.push(irisHole);
    const alongX = side[1] === 'z';
    const at = { '-x': x0, '+x': x1, '-z': z0, '+z': z1 }[side];
    wall(b.greyQuilt, { across: alongX ? 'z' : 'x', at, from: alongX ? x0 : z0, to: alongX ? x1 : z1, low: y0, high: CEIL, facing: side[0] === '-' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === 'junction')) hatchRim(b.rim, b.bolt, o, { count: 24 });
  // The bags: on the end walls either side of each hatchway, on the aft wall between the iris and
  // the corner behind TARS, and on the fore wall either side of the ladder.
  const clear = HATCHWAY.r + HATCHWAY.rim + 0.04;
  const corner = 0.25;
  stack(b, '-x', z0, HATCH_Z - clear, 11);
  stack(b, '-x', z1, HATCH_Z + clear, 23);
  stack(b, '+x', z0, HATCH_Z - clear, 37);
  stack(b, '+x', z1, HATCH_Z + clear, 41);
  stack(b, '-z', x1 - corner, IRIS.at[0] + IRIS.r + 0.16, 53);
  stack(b, '+z', x0 + corner, -RUNG.x - 0.18, 67);
  stack(b, '+z', x1 - corner, RUNG.x + 0.18, 71);
  // The ceiling lamp: a rectangular face in a white frame.
  const [lx, ly, lz] = LAYOUT.junctionLamps[0];
  cube(b.frame, 1.0, 0.04, 0.4, lx, CEIL - 0.02, lz);
  strip(b.cool, [lx - 0.42, CEIL - 0.042, lz], [lx + 0.42, CEIL - 0.042, lz], 0.28);
  const own = { iris: iris(zone, b) };
  spoke(b);
  ghostTube(b);
  heaps(zone, b, 'junction');
  lamp(zone, [lx, ly - 0.08, lz], LAMPS.cool, { power: 0.75, reach: 7 });
  // The ladder's foot: the control that takes the owner up.
  hitBox(zone, 'ladderFoot', 0.9, 2.3, 1.0, ...LAYOUT.ladderFoot);
  return own;
}

///////////////
// The tunnel and the corridor
///////////////

// A passage through an engine and a pod module, which no frame shows inside: the lit white tiled
// passage that 21 and 28 show beyond a hatchway. White tile on every wall, a grey deck, black bolted
// round hatchways at both ends, one fluorescent strip in a white frame overhead, and in its fore wall
// one round hatch, shut and unworked: `shut` is { at: [x, floor, z], r } from plan.js LAYOUT.
function shutHatch(b, id, { at: [hx], r }, seed) {
  const { at, inward } = onWall(id, '+z');
  const cy = ROOMS[id].floor + (r > 0.6 ? 1.3 : 1.25);
  const c = [hx, cy];
  const proud = 0.05;
  const ring = circle(...c, r + 0.14, 32);
  const hole = circle(...c, r, 32);
  band(b.rim, hole, ring, (a, y) => at(a, y, proud), inward);
  collar(b.rim, ring, (a, y, d) => at(a, y, d), 0, proud, c);
  sheet(b.frame, hole, [], (a, y) => at(a, y, proud), inward);
  // The raised inner panel, its bolts round it, the wheel on its boss and the bar across.
  const panel = circle(...c, r * 0.78, 28);
  sheet(b.frame, panel, [], (a, y) => at(a, y, proud + 0.025), inward);
  collar(b.door, panel, (a, y, d) => at(a, y, d), proud, proud + 0.025, c);
  for (let i = 0; i < 16; i += 1) {
    const t = ((i + 0.5) / 16) * TAU;
    const p = at(hx + (r + 0.07) * Math.cos(t), cy + (r + 0.07) * Math.sin(t), proud + 0.012);
    cube(b.bolt, 0.034, 0.034, 0.02, ...p);
  }
  for (let i = 0; i < 12; i += 1) {
    const t = ((i + 0.5) / 12) * TAU;
    cube(b.bolt, 0.02, 0.02, 0.014, ...at(hx + r * 0.9 * Math.cos(t), cy + r * 0.9 * Math.sin(t), proud + 0.008));
  }
  const wheel = circle(...c, r * 0.3, 12);
  for (let i = 0; i < 12; i += 1) rod(b.dark, at(...wheel[i], proud + 0.1), at(...wheel[(i + 1) % 12], proud + 0.1), 0.018, 5);
  for (let i = 0; i < 4; i += 1) {
    const t = (i * PI) / 2 + PI / 4;
    rod(b.dark, at(hx, cy, proud + 0.1), at(hx + r * 0.3 * Math.cos(t), cy + r * 0.3 * Math.sin(t), proud + 0.1), 0.016, 5);
  }
  cube(b.bolt, 0.14, 0.14, 0.06, ...at(hx, cy, proud + 0.07));
  cube(b.dark, 0.28, 0.07, 0.01, ...at(hx - r * 0.5, cy - r * 0.45, proud + 0.032));
}

// What crowds a passage (28, 33): racks of shelves along the aft wall packed with white cases and
// soft bags, a monitor on an arm over the first, grey lockers against the fore wall, quilted bags
// strapped up under the ceiling along both walls, and in the corridor a white round-cornered
// pressure door in the aft wall between its racks. Where they stand is plan.js STORES.
function stores(zone, b, id, shut, seed) {
  const { x: [x0, x1], z: [z0, z1], floor: y0, ceiling: y1 } = ROOMS[id];
  const { racks, lockers, door } = STORES[id];
  const deep = STORES.deep;
  let k = seed * 31;
  for (const [a, c] of racks) {
    const mid = (a + c) / 2;
    const w = c - a;
    for (const x of [a + 0.025, c - 0.025]) cube(b.dark, 0.05, 1.9, deep, x, y0 + 0.95, z0 + deep / 2);
    for (const y of [0.06, 0.64, 1.22, 1.88]) cube(b.dark, w, 0.035, deep, mid, y0 + y, z0 + deep / 2);
    cube(b.dark, w, 1.9, 0.02, mid, y0 + 0.95, z0 + 0.012);
    for (const y of [0.08, 0.66, 1.24]) {
      for (let x = a + 0.07; ; k += 1) {
        const bw = 0.2 + hash(k * 7 + 1) * 0.3;
        if (x + bw > c - 0.06) break;
        const bh = 0.22 + hash(k * 3 + 2) * 0.28;
        const soft = hash(k * 5 + 3) < 0.35;
        if (soft) bag(b.bagCloth, b.strap, [x + bw / 2, y0 + y + bh / 2, z0 + deep / 2 + 0.02], [bw - 0.03, bh, deep - 0.08], [0, 0, 1]);
        else cube(hash(k * 11 + 4) < 0.7 ? b.frame : b.door, bw - 0.025, bh, deep - 0.06, x + bw / 2, y0 + y + bh / 2, z0 + deep / 2 + 0.01);
        x += bw;
      }
    }
  }
  // The monitor on its arm over the first rack, angled to the walkway.
  const [ma, mc] = racks[0];
  const mx = (ma + mc) / 2;
  rod(b.dark, [mx, y0 + 1.88, z0 + 0.3], [mx, y0 + 1.5, z0 + deep + 0.01], 0.02, 6);
  cube(b.dark, 0.58, 0.38, 0.04, mx, y0 + 1.35, z0 + deep + 0.03);
  sign(zone, 0.52, 0.32, (pen, w, h) => {
    pen.fillStyle = '#0A1A1E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3FC7C0';
    pen.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      pen.globalAlpha = 0.5 + 0.5 * hash(seed + i);
      pen.beginPath();
      pen.moveTo(w * 0.08, h * (0.16 + i * 0.1));
      pen.lineTo(w * (0.25 + 0.6 * hash(seed * 3 + i)), h * (0.16 + i * 0.1));
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.strokeRect(w * 0.62, h * 0.55, w * 0.3, h * 0.32);
  }, { x: mx, y: y0 + 1.35, z: z0 + deep + 0.052, ppm: 260 });
  // Grey lockers on the fore wall, a dark seam and a handle on each door.
  for (const [a, c] of lockers) {
    const w = c - a;
    cube(b.door, w, 1.95, deep - 0.05, (a + c) / 2, y0 + 0.975, z1 - (deep - 0.05) / 2);
    for (let x = a + 0.45; x < c - 0.1; x += 0.45) cube(b.dark, 0.012, 1.85, 0.01, x, y0 + 0.975, z1 - deep + 0.045);
    for (let x = a + 0.36; x < c; x += 0.45) cube(b.bolt, 0.03, 0.16, 0.03, x, y0 + 1.05, z1 - deep + 0.035);
  }
  // Quilted bags strapped high along both walls, clear of the shut hatch in the fore wall.
  for (const [z, n] of [[z0 + 0.2, 1], [z1 - 0.2, -1]]) {
    for (let x = x0 + 0.45; x < x1 - 0.4; k += 1) {
      const bw = 0.42 + hash(k * 13 + 5) * 0.3;
      if (n < 0 && Math.abs(x + bw / 2 - shut.at[0]) < shut.r + 0.5) {
        x += bw;
        continue;
      }
      bag(b.bagCloth, b.strap, [x + bw / 2, y1 - 0.24, z], [bw - 0.04, 0.38, 0.34], [0, 0, n]);
      x += bw;
    }
  }
  // The corridor's pressure door: a white round-cornered leaf in a grey frame, a dark porthole and a
  // bar handle (33).
  if (door !== null) {
    const { at, inward } = onWall(id, '-z');
    sheet(b.door, rounded(door, y0 + 1.0, 1.2, 2.0, 0.26, 5), [rounded(door, y0 + 1.0, 1.0, 1.82, 0.2, 5)], (a, y) => at(a, y, 0.03), inward);
    sheet(b.frame, rounded(door, y0 + 1.0, 1.0, 1.82, 0.2, 5), [circle(door, y0 + 1.4, 0.17, 20)], (a, y) => at(a, y, 0.06), inward);
    sheet(b.dark, circle(door, y0 + 1.4, 0.17, 20), [], (a, y) => at(a, y, 0.045), inward);
    cube(b.bolt, 0.05, 0.36, 0.05, ...at(door + 0.36, y0 + 1.0, 0.1));
  }
}

function passage(zone, id, lamps, shut, seed) {
  const b = bins('tile', 'floor', 'rim', 'bolt', 'dark', 'door', 'frame', 'rail', 'tubeLamp', 'bagCloth', 'strap');
  const { x: [x0, x1], z: [z0, z1], floor: y0, ceiling: y1 } = ROOMS[id];
  const box = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  plate(b.floor, box, y0);
  plate(b.frame, box, y1, -1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === id && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const plane = { '-x': x0, '+x': x1, '-z': z0, '+z': z1 }[side];
    wall(b.tile, { across: alongX ? 'z' : 'x', at: plane, from: alongX ? x0 : z0, to: alongX ? x1 : z1, low: y0, high: y1, facing: side[0] === '-' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === id)) hatchRim(b.rim, b.bolt, o, { count: 24 });
  // A dark skirting along the long walls, a conduit under the ceiling on the aft wall and a seam
  // of grey plating up the middle of each long wall.
  for (const [z, s] of [[z0 + 0.012, 1], [z1 - 0.012, -1]]) {
    cube(b.dark, x1 - x0 - 0.1, 0.12, 0.024, (x0 + x1) / 2, y0 + 0.06, z);
    cube(b.rail, x1 - x0 - 0.1, 0.03, 0.02, (x0 + x1) / 2, y0 + 0.14, z + s * 0.002);
  }
  rod(b.rail, [x0 + 0.5, y1 - 0.22, z0 + 0.06], [x1 - 0.5, y1 - 0.22, z0 + 0.06], 0.03, 8);
  for (let x = x0 + 1; x < x1 - 0.5; x += 1.6) cube(b.dark, 0.06, 0.06, 0.05, x, y1 - 0.22, z0 + 0.03);
  // The fluorescent strip (20, 28): two tubes in a white frame, dark end caps.
  for (const [lx, ly, lz] of lamps) {
    cube(b.frame, 1.7, 0.05, 0.34, lx, y1 - 0.025, lz);
    for (const dx of [-0.84, 0.84]) cube(b.dark, 0.04, 0.05, 0.3, lx + dx, y1 - 0.05, lz);
    for (const dz of [-0.07, 0.07]) rod(b.tubeLamp, [lx - 0.8, y1 - 0.058, lz + dz], [lx + 0.8, y1 - 0.058, lz + dz], 0.018, 6);
  }
  shutHatch(b, id, shut, seed);
  stores(zone, b, id, shut, seed);
  heaps(zone, b, id);
  const [lx, ly, lz] = lamps[0];
  lamp(zone, [lx, ly - 0.25, lz], LAMPS.tube, { power: 1.0, reach: 7 });
}

export function build({ zones }) {
  tubeRoom(zones.tube);
  const own = junctionRoom(zones.junction);
  passage(zones.tunnel, 'tunnel', LAYOUT.tunnelLamps, LAYOUT.ringLock, 5);
  passage(zones.corridor, 'corridor', LAYOUT.corridorLamps, LAYOUT.podHatch, 9);
  own.tars = tars(zones.tunnel);
  const fills = { tube: fill(zones.tube, 0.5), junction: fill(zones.junction, 0.42), tunnel: fill(zones.tunnel, 0.38), corridor: fill(zones.corridor, 0.38) };
  return { ...own, fills };
}

///////////////
// The controls
///////////////

// The ladder in the spoke, worked from its head in the tube or its foot in the connecting module.
const climb = (end, start) => ({ at: end.at, facing: end.facing, seconds: LADDER.seconds, how: 'climb', from: start, pitch: 0 });
export const controls = [
  { id: 'down', part: 'ladderTop', kind: 'ladder', act: 'go', label: 'Ladder: down the spoke to the ring', to: climb(LADDER.bottom, LADDER.top.over) },
  { id: 'up', part: 'ladderFoot', kind: 'ladder', act: 'go', label: 'Ladder: up the spoke to the Ranger', to: climb(LADDER.top, LADDER.bottom.under) },
  { id: 'tars', part: 'tars', kind: 'robot', label: 'TARS: ask him his settings', seconds: 2.4, move: (p, own, state) => work(own?.tars, p, state) },
  { id: 'iris', part: 'iris', kind: 'door', label: 'Iris door: open or shut it', seconds: 1.2, move: (p, own, state) => swingIris(own?.iris, p, state) },
];

export function idle(t, own, drive = {}) {
  if (!own?.fills) return;
  gate(own.fills, drive);
  if (own.tars?.cursor) own.tars.cursor.visible = own.tars.says === 0 && (t * 1.6) % 1 < 0.55;
}
