// Endurance's docking tube, spoke ladder and ring passages (18, 20–23, 28, 29, 33).
// Both ends of the ladder draw the same shaft and the landing opposite. The walker changes zones
// after the climb, so the lining and ladder must meet the two landings in either direction.
import { THREE, basic, sign, std } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, ROOMS, TUBE, HATCHWAY, HATCH_Z, OPENINGS, CRAFT, STORES, TARS, CONNECTOR_FRAME_DEPTH } from './plan.js';
import { surfaces, painted, bin, mesh, cube, block, rod, pipe, quad, plate, wall, tube, lamp, fill, gate, roundHole, band, reveal, onWall, openingHole, hitBox, hash, unit, rounded, COLOURS, LAMPS, FACE } from './kit.js';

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
const WELL_SIDES = 32;                                      // the faces of the well and the shaft under it
const RUNG = { x: 0.22, z: WELL.at[1] + 0.4, every: 0.3 };  // the spoke's ladder: half its width, its rungs' z, their spacing

// The tube's shallow rectangular scores and the deck's recessed hand pulls are metre-mapped.
// Material colours carry the large differences in value at a pressure frame and at a ladder rung.
let finishes;
// A ceiling hangs behind its own lamps, so only the light off the deck and walls reaches it: it takes
// more of the ship's fill than what stands under them.
const HANDLED = { ship: 'endurance', ahead: 0, scale: 1.4, grime: 0.12, chips: 0, relief: 0.02, spread: 0.05, dirt: '#2C2D2C' };
const lifted = (material) => wear(material, { ...HANDLED, set: 'plastic', setScale: 0.6, setStrength: [0.7, 1.4, 1], fill: 6 });
function dockSurfaces() {
  finishes ??= {
    lining: painted((pen, w, h) => {
      const [dx, dy] = [w / 4, h / 6];
      for (let row = 0; row < 6; row += 1) {
        for (let col = 0; col < 4; col += 1) {
          const x = col * dx;
          const y = row * dy;
          const value = Math.round(220 + 5 * hash(row * 11 + col));
          const face = pen.createLinearGradient(x, y, x, y + dy);
          face.addColorStop(0, '#D1D2CB');
          face.addColorStop(0.045, '#E0E0D8');
          face.addColorStop(0.17, `rgb(${value}, ${value}, ${value - 5})`);
          face.addColorStop(0.94, '#DDDED7');
          face.addColorStop(1, '#D2D3CC');
          pen.fillStyle = face;
          pen.fillRect(x, y, dx, dy);
          pen.fillStyle = 'rgba(67,72,68,0.10)';
          pen.fillRect(x, y, 2, dy);
        }
      }
    }, [512, 512], { rough: 0.84, metre: true }),
    tread: painted((pen, w, h) => {
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 2; col += 1) {
          const [dx, dy] = [w / 2, h / 3];
          const [x, y] = [col * dx, row * dy];
          pen.fillStyle = '#737873';
          pen.fillRect(x, y, dx, dy);
          pen.fillStyle = '#DCDCD1';
          pen.fillRect(x + 3, y + 3, dx - 6, dy - 6);
          pen.fillStyle = '#B8BAB2';
          pen.fillRect(x + 7, y + 7, dx - 14, dy - 14);
          pen.fillStyle = '#5B6563';
          pen.fillRect(x + dx * 0.42, y + dy * 0.43, dx * 0.16, dy * 0.12);
          pen.fillStyle = '#343C3B';
          pen.fillRect(x + dx * 0.42 + 2, y + dy * 0.43 + 3, dx * 0.16 - 4, dy * 0.12 - 3);
          pen.fillStyle = '#D5D8CD';
          pen.fillRect(x + dx * 0.42, y + dy * 0.55, dx * 0.16, 3);
        }
      }
    }, [512, 512], { rough: 0.8, metre: true }),
    steelRail: std('#B5BFC2', { rough: 0.31, metal: 0.36, flat: false }),
    machined: std('#525D61', { rough: 0.46, metal: 0.25, flat: false }),
    gasket: std('#2B3033', { rough: 0.71, metal: 0.1 }),
    brightBolt: std('#A2AAAB', { rough: 0.42, metal: 0.25, flat: false }),
    shell: std('#C6C8C2', { rough: 0.7, metal: 0.08 }),
    shadowPanel: std('#424B4D', { rough: 0.64, metal: 0.12 }),
    ceiling: lifted(std('#303739', { rough: 0.95, metal: 0 })),
    overhead: lifted(std('#424B4D', { rough: 0.64, metal: 0.12 })),
    greyCase: std('#747E7D', { rough: 0.67, metal: 0.12 }),
    redBag: std('#A53C2C', { rough: 0.91, metal: 0, flat: false }),
  };
  return finishes;
}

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

// One triangle of a rounded cap, its corners { p, n } each with a normal of its own, turned toward `toward`.
function fan(into, [a, b, c], toward) {
  const turned = dot(cross(sub(b.p, a.p), sub(c.p, a.p)), toward) < 0;
  for (const { p, n } of turned ? [a, c, b] : [a, b, c]) {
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

// Parts laid in a heap by `lay(heap)` with normals of their own, which mesh() then leaves alone.
function kept(into, lay) {
  const start = into.position.length / 3;
  lay(into);
  (into.eased ??= []).push({ start, end: into.position.length / 3, first: into.position.slice(start * 3, start * 3 + 3), make: lay });
}

// A box `w` by `h` by `d` about [x, y, z] with its edges and corners rolled over `r`: a moulded
// case, a pressed door, a shelf's nosing. `axes` turns it (three right-handed unit vectors).
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function soft(into, w, h, d, x, y, z, r = 0.02, steps = 1, axes = SQUARE) {
  const { position, normal } = roundedBox(w, h, d, r, steps).attributes;
  const turned = (array, i) => [0, 1, 2].map((k) => axes.reduce((sum, axis, n) => sum + axis[k] * array[i * 3 + n], 0));
  kept(into, (heap) => {
    for (let i = 0; i < position.count; i += 1) {
      const p = turned(position.array, i);
      heap.position.push(p[0] + x, p[1] + y, p[2] + z);
      heap.normal.push(...turned(normal.array, i));
      heap.uv.push(0, 0);
    }
  });
}

// A moulded ring between two outlines of as many points, standing from depth `d0` to `d1` by
// `at(a, y, d)`: its face, its outer edge rolled over `r` (its inner one too, `both`) and its side.
function lip(into, inner, outer, at, d0, d1, r, both = false) {
  const out = outer.map(([a, y], i) => {
    const [da, dy] = [a - inner[i][0], y - inner[i][1]];
    const l = Math.hypot(da, dy) || 1;
    return [da / l, dy / l];
  });
  const from = (ring, k) => ring.map(([a, y], i) => [a + out[i][0] * k, y + out[i][1] * k]);
  const c = 0.29 * r;
  const rings = [
    ...(both ? [[inner, d0], [inner, d1 - r], [from(inner, c), d1 - c], [from(inner, r), d1]] : [[inner, d1]]),
    [from(outer, -r), d1], [from(outer, -c), d1 - c], [outer, d1 - r], [outer, d0],
  ];
  for (let k = 1; k < rings.length; k += 1) {
    const [[p, e0], [q, e1]] = [rings[k - 1], rings[k]];
    if (p === q && Math.abs(e1 - e0) < 1e-6) continue;
    for (let i = 0; i < p.length; i += 1) {
      const j = (i + 1) % p.length;
      const wide = (q[i][0] - p[i][0]) * out[i][0] + (q[i][1] - p[i][1]) * out[i][1];
      const [foot, side, rise] = [at(...p[i], e0), at(p[i][0] + out[i][0], p[i][1] + out[i][1], e0), at(...p[i], e0 + 1)];
      const facing = foot.map((v, axis) => (side[axis] - v) * (e0 - e1) + (rise[axis] - v) * wide);
      quad(into, [at(...p[i], e0), at(...p[j], e0), at(...q[j], e1), at(...q[i], e1)], facing);
    }
  }
}

// A moulded panel under a ceiling at height `y`: `w` by `d` about [x, z], its edge rolled.
function overheadPanel(into, x, z, w, d, y) {
  const at = (a, v, e) => [a, y - e, v];
  const [inner, outer] = [rounded(x, z, w - 0.06, d - 0.06, 0.04, 2), rounded(x, z, w, d, 0.07, 2)];
  lip(into, inner, outer, at, 0, 0.018, 0.012);
  sheet(into, inner, [], (a, v) => at(a, v, 0.018), [0, -1, 0]);
}

// The shaft of the spoke: an upright round tube about [x, z], its skin facing in, from y0 to y1.
// Its faces are turned half a step, so a flat face, not a corner, is nearest along each axis.
function shaft(into, [x, z], r, y0, y1, sides = WELL_SIDES) {
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [k, k + 1].map((i) => ((i + 0.5) / sides) * TAU);
    const at = (t, y) => [x + r * Math.cos(t), y, z + r * Math.sin(t)];
    const n = (t) => [-Math.cos(t), 0, -Math.sin(t)];
    quad(into, [at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1)], n((t0 + t1) / 2), undefined, [n(t0), n(t1), n(t1), n(t0)]);
  }
}
// The well's opening in a floor or a ceiling: the same circle as the shaft, [x, z] pairs, cut back
// to `edge` along z where it runs past a wall.
const wellHole = (edge = Infinity, r = WELL.r) => circle(WELL.at[0], WELL.at[1], r, WELL_SIDES, PI / WELL_SIDES).map(([x, z]) => [x, Math.min(z, edge)]);

// The tube's round section at the hatch's angles, its foot cut flat at the floor: [x, y] pairs.
const tubeRound = (steps = 28) => circle(0, AXIS, TUBE.r, steps).map(([x, y]) => [x, Math.max(CRAFT, y)]);

// One smooth round bar along `points`, which lie in a plane, `closed` when it runs round to its start:
// each ring of its skin is shared by the lengths either side, so a bend has no joint in it.
function hose(into, points, r, { closed = false, sides = 10 } = {}) {
  const count = points.length;
  const next = (i, by) => (closed ? points[(i + by + count) % count] : points[clamp(i + by, 0, count - 1)]);
  let flat = [0, 0, 0];
  for (let i = 1; i + 1 < count && Math.hypot(...flat) < 1e-3; i += 1) flat = cross(unit(sub(points[i], points[i - 1])), unit(sub(points[i + 1], points[i])));
  flat = unit(flat);
  const rings = points.map((p, i) => {
    const side = cross(unit(sub(next(i, 1), next(i, -1))), flat);
    return Array.from({ length: sides }, (_, k) => {
      const t = (k / sides) * TAU;
      const n = flat.map((v, axis) => v * Math.cos(t) + side[axis] * Math.sin(t));
      return { p: p.map((v, axis) => v + n[axis] * r), n };
    });
  });
  kept(into, (heap) => {
    for (let i = closed ? 0 : 1; i < count; i += 1) {
      const [low, high] = [rings[(i - 1 + count) % count], rings[i]];
      for (let k = 0; k < sides; k += 1) {
        const four = [low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]];
        quad(heap, four.map(({ p }) => p), [0, 1, 2].map((axis) => four.reduce((sum, { n }) => sum + n[axis], 0)), undefined, four.map(({ n }) => n));
      }
    }
    if (closed) return;
    for (const [ring, end, before] of [[rings[0], points[0], points[1]], [rings.at(-1), points.at(-1), points.at(-2)]]) {
      const out = unit(sub(end, before));
      const tip = { p: end.map((v, axis) => v + out[axis] * r * 0.45), n: out };
      ring.forEach((a, k) => fan(heap, [tip, a, ring[(k + 1) % sides]], out));
    }
  });
}

// A bar along `points` with its corners bent in an arc of about `bend`: a handle, a guard.
function bar(into, points, r, bend = 0.035) {
  const run = [points[0]];
  for (let i = 1; i + 1 < points.length; i += 1) {
    const [p, c, q] = [points[i - 1], points[i], points[i + 1]];
    const [from, to] = [p, q].map((end) => {
      const l = Math.hypot(...sub(end, c));
      return c.map((v, k) => v + ((end[k] - v) * Math.min(bend, l / 2)) / l);
    });
    for (let k = 0; k <= 5; k += 1) {
      const t = k / 5;
      run.push(c.map((v, axis) => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * v + t * t * to[axis]));
    }
  }
  hose(into, [...run, points.at(-1)], r);
}

// Every heap of `b` made into a mesh of the shared material of the same name, in `zone`.
function heaps(zone, b, prefix) {
  const s = { ...surfaces(), ...dockSurfaces() };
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
  const [xWell, zWell] = WELL.at;
  const line = (r, y) => circle(xWell, zWell, r, 16, PI / 16).map(([x, z]) => [x, y, z]);
  for (let y = CEIL; y < CRAFT - 0.12; y += 1.25) {
    shaft(b.lining, WELL.at, WELL.r, y, Math.min(y + 1.25, CRAFT));
    const collarY = Math.min(y + 1.18, CRAFT - 0.1);
    shaft(b.machined, WELL.at, WELL.r - 0.012, collarY, collarY + 0.04);
  }
  const rim = line(WELL.r - 0.028, CRAFT - 0.1);
  for (let k = 0; k < rim.length; k += 4) cube(b.brightBolt, 0.026, 0.032, 0.026, ...rim[k]);
  const [z, x] = [RUNG.z, RUNG.x];
  const top = CRAFT - 0.06;
  const long = top - J.floor;
  for (const s of [-1, 1]) {
    cube(b.machined, 0.044, long, 0.055, s * x, J.floor + long / 2, z);
    cube(b.steelRail, 0.017, long, 0.008, s * x, J.floor + long / 2, z - 0.03);
    // Over the well the stiles rise into grab handles, bent back over the ladder.
    bar(b.steelRail, [[s * x, top - 0.05, z], [s * x, CRAFT + 0.98, z], [s * x, CRAFT + 0.98, z - 0.3]], 0.023, 0.2);
    for (let y = J.floor + 0.55; y < top; y += 1.15) {
      const back = y < CEIL ? J.z[1] : WELL.at[1] + Math.sqrt(WELL.r ** 2 - x ** 2) - 0.01;
      cube(b.machined, 0.06, 0.055, back - z - 0.02, s * x, y, (z + 0.02 + back) / 2);
    }
  }
  for (let y = J.floor + RUNG.every; y < top; y += RUNG.every) rod(b.steelRail, [-x, y, z], [x, y, z], 0.02, 6);
}

///////////////
// The docking tube (20) and the hub's hatch (18)
///////////////

// The hatch's frame: a thick dark ring round the doorway, standing `deep` into the tube, square bolt
// blocks round its face. The leaf, held open on its hinge arms against the tube's +x side, its
// ribbed face toward the walkway: `x` the plane of its middle, `z` its middle along the tube.
const FRAME = { deep: 0.16 };
const LEAF = { r: 1.045, thick: 0.11, x: 0.94, z: 3.54, cant: 0.12, ribs: 12 };
const HATCH_NORMAL = [-Math.cos(LEAF.cant), 0, -Math.sin(LEAF.cant)];

// A point of the leaf: `a` along its face (toward +z), `b` up from the doorway's middle, `d` out of
// its ribbed face toward the walkway.
const onLeaf = (a, b, d) => [
  LEAF.x - a * Math.sin(LEAF.cant) + d * HATCH_NORMAL[0],
  CRAFT + HATCHWAY.y + b,
  LEAF.z + a * Math.cos(LEAF.cant) + d * HATCH_NORMAL[2],
];

function frame(b) {
  const z0 = T.z[0];
  const hole = roundHole(0, CRAFT, 0, 64);
  const shoulder = roundHole(0, CRAFT, 0.075, 64);
  const outside = roundHole(0, CRAFT, 0.155, 64);
  const cy = CRAFT + HATCHWAY.y;
  for (const side of [-1, 1]) {
    const at = (d) => (a, y) => [a, y, z0 + 0.055 + d * side];
    lip(b.machined, shoulder, outside, (a, y, d) => at(d)(a, y), 0.03, 0.072, 0.02);
    band(b.steelRail, hole, shoulder, at(0.095), [0, 0, side]);
    collar(b.gasket, shoulder, (a, y, d) => at(d)(a, y), 0.072, 0.095, [0, cy], true);
    for (let i = 0; i < 20; i += 1) {
      const t = ((i + 0.5) / 20) * TAU;
      const [a, y] = [1.218 * Math.cos(t), cy + 1.218 * Math.sin(t)];
      if (y < CRAFT + 0.045) continue;
      const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]];
      soft(b.brightBolt, 0.058, 0.064, 0.028, ...at(0.084)(a, y), 0.009, 1, axes);
    }
  }
  reveal(b.gasket, hole, (a, y, d) => [a, y, z0 + 0.15 - d], 0.19, [0, cy]);
  for (let i = 0; i < 14; i += 1) {
    const t = (i / 14) * TAU;
    const [a, y] = [1.105 * Math.cos(t), cy + 1.105 * Math.sin(t)];
    if (y < CRAFT + 0.06) continue;
    cube(b.machined, 0.024, 0.024, 0.13, a, y, z0 + 0.05);
  }
  // The hinge on the frame's +x side: a block on the face, its knuckle, and the arm to the leaf.
  for (const y of [CRAFT + 0.42, CRAFT + 1.48]) {
    cube(b.machined, 0.12, 0.2, 0.08, 1.12, y, z0 + FRAME.deep + 0.04);
    rod(b.steelRail, [1.1, y - 0.12, z0 + 0.22], [1.1, y + 0.12, z0 + 0.22], 0.035, 8);
    rod(b.machined, [1.1, y, z0 + 0.22], onLeaf(-0.87, y - cy, -0.06), 0.036, 8);
  }
}

// The hub's hatch held open (18): a white disc, a raised outer band and a recessed grey field
// crossed by twelve raised radial ribs, each riveted, from a small dark port ringed with bolts at its
// middle; the crank wheel low to the right of the port and the lever from a knob beside the port
// down to it.
function leaf(b) {
  const foot = -(HATCHWAY.y - 0.03);
  const rim = circle(0, 0, LEAF.r, 64).map(([a, y]) => [a, Math.max(foot, y)]);
  const field = circle(0, 0, 0.91, 64);
  const port = circle(0, 0, 0.263, 40);
  const glass = circle(0, 0, 0.174, 40);
  const n = HATCH_NORMAL;
  const at = (d) => (a, y) => onLeaf(a, y, d);
  lip(b.shell, field, rim, onLeaf, LEAF.thick / 2 - 0.02, LEAF.thick / 2, 0.02);
  sheet(b.shadowPanel, field, [port], at(0.012), n);
  sheet(b.shell, rim, [], at(-LEAF.thick / 2), n.map((v) => -v));
  collar(b.steelRail, field, onLeaf, 0.024, LEAF.thick / 2, [0, 0], true);
  collar(b.machined, rim, onLeaf, -LEAF.thick / 2, LEAF.thick / 2 - 0.02, [0, 0]);
  const polar = (r, t, d) => onLeaf(r * Math.cos(t), r * Math.sin(t), d);
  for (let k = 0; k < LEAF.ribs; k += 1) {
    const t = (k / LEAF.ribs) * TAU + PI / 2;
    const rib = (d, a, z) => [polar(0.245, t - a, d), polar(0.927, t - z, d), polar(0.927, t + z, d), polar(0.245, t + a, d)];
    const top = rib(0.071, 0.14, 0.011);
    const base = rib(0.012, 0.21, 0.035);
    quad(b.shell, top, n);
    for (const i of [0, 2]) {
      const j = (i + 1) % 4;
      quad(b.machined, [base[i], base[j], top[j], top[i]], sub(base[i], base[(i + 3) % 4]));
    }
    for (const r of [0.32, 0.58, 0.84]) rod(b.brightBolt, polar(r, t, 0.071), polar(r, t, 0.078), 0.009, 5);
  }
  lip(b.machined, glass, port, onLeaf, 0.09, 0.104, 0.014);
  collar(b.steelRail, port, onLeaf, 0.036, 0.09, [0, 0]);
  collar(b.gasket, glass, onLeaf, 0.051, 0.104, [0, 0], true);
  sheet(b.dark, glass, [], at(0.053), n);
  for (let i = 0; i < 18; i += 1) {
    const t = (i / 18) * TAU;
    rod(b.brightBolt, polar(0.218, t, 0.105), polar(0.218, t, 0.117), 0.013, 6);
  }
  // The crank sits in a recessed socket. Two arc grips stand over the radial ribs.
  const crank = [-0.46, -0.33];
  const knob = [-0.28, -0.075];
  const socket = circle(...crank, 0.146, 24);
  const opening = circle(...crank, 0.101, 24);
  band(b.steelRail, opening, socket, at(0.105), n);
  collar(b.gasket, opening, onLeaf, 0.056, 0.105, crank, true);
  sheet(b.dark, opening, [], at(0.058), n);
  rod(b.machined, onLeaf(...crank, 0.065), onLeaf(...crank, 0.144), 0.064, 14);
  rod(b.steelRail, onLeaf(...crank, 0.11), onLeaf(...knob, 0.162), 0.027, 8);
  rod(b.brightBolt, onLeaf(...crank, 0.138), onLeaf(...crank, 0.16), 0.034, 6);
  const knobCap = circle(...knob, 0.044, 14);
  collar(b.machined, knobCap, onLeaf, 0.148, 0.194, knob);
  sheet(b.steelRail, knobCap, [], at(0.194), n);
  for (const start of [0.38, PI + 0.38]) {
    const grip = Array.from({ length: 9 }, (_, i) => polar(0.783, start + i * 0.136, 0.155));
    hose(b.steelRail, grip, 0.021);
    for (const t of [start, start + 8 * 0.136]) rod(b.machined, polar(0.783, t, 0.067), polar(0.783, t, 0.155), 0.027, 7);
  }
}

// The tube: its tiled skin round the walkway, the floor with the well cut in it, the far end, the
// ladder along its -x wall and the grab rail along its +x wall, the fluorescent lamp overhead.
function tubeRoom(zone) {
  const b = bins('lining', 'tread', 'floor', 'tubeLamp', 'steelRail', 'machined', 'gasket', 'brightBolt', 'shell', 'shadowPanel', 'door', 'dark', 'overhead');
  const [z0, z1] = T.z;
  tube(b.lining, [0, AXIS, z0], [0, AXIS, z1], TUBE.r, { sides: 48, from: -WALL, to: WALL });
  const end = roundHole(0, CRAFT, 0, 64);
  const endFace = roundHole(0, CRAFT, -0.11, 64);
  sheet(b.overhead, tubeRound(64), [end], (a, y) => [a, y, z1], [0, 0, -1]);
  band(b.gasket, endFace, end, (a, y) => [a, y, z1 - 0.071], [0, 0, -1]);
  collar(b.machined, endFace, (a, y, d) => [a, y, z1 + d], -0.071, 0.036, [0, CRAFT + HATCHWAY.y], true);
  sheet(b.overhead, endFace, [], (a, y) => [a, y, z1 + 0.036], [0, 0, -1]);
  const [crown, foot] = [roundHole(0, CRAFT, -0.3, 64), roundHole(0, CRAFT, -0.24, 64)];
  lip(b.overhead, crown, foot, (a, y, d) => [a, y, z1 + 0.036 - d], 0, 0.02, 0.016);
  sheet(b.overhead, crown, [], (a, y) => [a, y, z1 + 0.016], [0, 0, -1]);
  for (const y of [CRAFT + 0.45, CRAFT + 1.38]) {
    cube(b.gasket, 1.53, 0.036, 0.035, 0, y, z1 + 0.007);
    cube(b.machined, 1.49, 0.013, 0.012, 0, y + 0.014, z1 - 0.013);
  }
  plate(b.tread, [[-BED, z0], [BED, z0], [BED, z1], [-BED, z1]], CRAFT, 1, [wellHole()]);
  for (const s of [-1, 1]) cube(b.machined, 0.058, 0.018, z1 - z0 - 0.1, s * (TUBE.walk + 0.15), CRAFT + 0.006, (z0 + z1) / 2);
  band(b.machined, wellHole(), wellHole(Infinity, WELL.r + 0.11), (x, z) => [x, CRAFT + 0.008, z], [0, 1, 0]);
  band(b.steelRail, wellHole(), wellHole(Infinity, WELL.r + 0.028), (x, z) => [x, CRAFT + 0.014, z], [0, 1, 0]);
  shaft(b.gasket, WELL.at, WELL.r - 0.004, CRAFT - 0.105, CRAFT + 0.014);
  frame(b);
  // The ladder stands off the score lines on drilled mounting rails and ribbed feet.
  const R = 1.179;
  const on = (bearing, z, r = R) => [-r * Math.sin(bearing * DEG), AXIS + r * Math.cos(bearing * DEG), z];
  const [b0, b1] = [53, 89];
  const [l0, l1] = [z0 + 0.23, z1 - 0.21];
  for (const bearing of [b0, b1]) {
    const out = [-Math.sin(bearing * DEG), Math.cos(bearing * DEG), 0];
    const round = [Math.cos(bearing * DEG), Math.sin(bearing * DEG), 0];
    const axes = [[0, 0, 1], out, round];
    block(b.machined, on(bearing, (l0 + l1) / 2), axes, [(l1 - l0) / 2, 0.023, 0.04]);
    block(b.steelRail, on(bearing, (l0 + l1) / 2, R - 0.026), axes, [(l1 - l0) / 2, 0.004, 0.012]);
    for (let z = l0 + 0.16; z < l1; z += 0.37) {
      block(b.machined, on(bearing, z, (R + TUBE.r) / 2), axes, [0.046, (TUBE.r - R) / 2, 0.048]);
      block(b.gasket, on(bearing, z + 0.11, R - 0.025), axes, [0.024, 0.004, 0.013]);
    }
  }
  for (let z = l0 + 0.16; z < l1; z += 0.37) rod(b.steelRail, on(b0, z, R - 0.018), on(b1, z, R - 0.018), 0.022, 8);
  for (const [bearing, start, endZ] of [[119, z0 + 0.38, z1 - 0.28], [-70, 4.9, z1 - 0.24]]) {
    bar(b.steelRail, [on(bearing, start - 0.05, 1.29), on(bearing, start, R), on(bearing, endZ, R), on(bearing, endZ + 0.05, 1.29)], 0.021, 0.06);
    for (const z of [start, endZ]) rod(b.machined, on(bearing, z, R), on(bearing, z, 1.3), 0.039, 8);
  }
  const [lx, ly, lz] = LAYOUT.tubeLamp;
  const fixture = lz + 0.58;
  cube(b.machined, 0.24, 0.04, 1.72, lx, ly + 0.037, fixture);
  cube(b.shell, 0.21, 0.052, 1.66, lx, ly + 0.005, fixture);
  for (const dz of [-0.79, 0.79]) cube(b.machined, 0.19, 0.058, 0.055, lx, ly - 0.024, fixture + dz);
  for (const dx of [-0.041, 0.041]) rod(b.tubeLamp, [lx + dx, ly - 0.032, fixture - 0.76], [lx + dx, ly - 0.032, fixture + 0.76], 0.017, 12);
  spoke(b);
  ghostJunction(b);
  heaps(zone, b, 'tube');
  const leafBins = bins('shell', 'machined', 'shadowPanel', 'steelRail', 'brightBolt', 'gasket', 'dark');
  leaf(leafBins);
  const hatch = new THREE.Group();
  hatch.name = 'endurance-hub-hatch';
  heaps(hatch, leafBins, 'hub-hatch');
  zone.add(hatch);
  lamp(zone, [lx - 0.28, ly - 0.24, lz], LAMPS.tube, { power: 1.65, reach: 5 });
  // The ladder's head: the control that takes the owner down.
  hitBox(zone, 'ladderTop', 1.1, 2.0, 1.1, ...LAYOUT.ladderTop);
}

export function inspectHubHatch(scene, shut) {
  const hatch = scene.getObjectByName('endurance-hub-hatch');
  if (!hatch) return;
  const yaw = shut ? LEAF.cant - PI / 2 : 0;
  const open = new THREE.Vector3(LEAF.x, 0, LEAF.z);
  const centre = shut ? new THREE.Vector3(0, 0, T.z[0] + 0.14) : open.clone();
  hatch.rotation.y = yaw;
  hatch.position.copy(centre).sub(open.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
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

const ROWS = [0.05, 0.53, 1.02, 1.49, 1.95, CEIL - J.floor - 0.06];

// A filled bag against a wall: sewn in at its back, full at its edge, then rolled over to a front that
// swells a little to its middle. The webbing is laid over the same roll, not across its front.
const PLUMP = [0, 1, 2, 3].map((i) => (i / 3) * (PI / 2));
function pack(b, at, inward, mid, y, w, h, depth, seed, start = 0.02, cloth = b.bagCloth, straps = true) {
  const [edge, face] = [start + depth * 0.42, start + depth];
  const [least, swell] = [Math.min(w, h), depth * 0.12];
  const sk = (hash(seed) - 0.5) * w * 0.085;
  const across = sub(at(1, 0, 0), at(0, 0, 0));
  const over = (t) => [least * 0.17 * (1 - Math.cos(t)), edge + (face - swell - edge) * Math.sin(t)];
  const way = (a, v, lean) => unit([0, 1, 2].map((k) => (across[k] * a + (k === 1 ? v : 0)) * Math.cos(lean) + inward[k] * Math.sin(lean)));
  const ring = (wide, tall, corner, d, lean) => rounded(mid, y, wide, tall, corner, 3).map(([a, v], i) => {
    const t = ((Math.floor(i / 4) + (i % 4) / 3) * PI) / 2;
    return { p: at(a + sk * ((v - y) / h), v, d), n: way(Math.cos(t), Math.sin(t), lean) };
  });
  const rings = [
    ring(w * 0.95, h * 0.94, least * 0.2, start, -0.1),
    ...PLUMP.map((t) => {
      const [cut, d] = over(t);
      return ring(w - 2 * cut, h - 2 * cut, least * 0.25 - cut * 0.35, d, Math.min(t, 1.3));
    }),
    ring(w * 0.4, h * 0.4, least * 0.14, face - swell * 0.15, 1.45),
  ];
  for (let k = 1; k < rings.length; k += 1) {
    const [low, high] = [rings[k - 1], rings[k]];
    for (let i = 0; i < low.length; i += 1) {
      const j = (i + 1) % low.length;
      const four = [low[i], low[j], high[j], high[i]];
      quad(cloth, four.map(({ p }) => p), [0, 1, 2].map((axis) => four.reduce((sum, { n }) => sum + n[axis], 0)), undefined, four.map(({ n }) => n));
    }
  }
  const crown = rings.at(-1);
  const top = { p: at(mid, y, face), n: inward };
  for (let i = 0; i < crown.length; i += 1) {
    fan(cloth, [top, crown[i], crown[(i + 1) % crown.length]], inward);
  }
  if (!straps) return;
  const half = PLUMP.map((t) => {
    const [cut, d] = over(t);
    return [h / 2 - cut + 0.005 * Math.cos(t), d + 0.006 * Math.sin(t), t];
  });
  const route = [[-h * 0.46, start, -0.05], ...half.map(([v, d, t]) => [-v, d, t]), [-h * 0.2, face + 0.004, 1.5], [h * 0.2, face + 0.004, 1.5],
    ...half.toReversed(), [h * 0.46, start, -0.05]];
  for (const s of [-1, 1]) {
    const x = mid + s * w * 0.25;
    const width = Math.min(0.047, w * 0.1) / 2;
    for (let i = 0; i + 1 < route.length; i += 1) {
      const [[v0, d0, t0], [v1, d1, t1]] = route.slice(i, i + 2);
      const [n0, n1] = [way(0, Math.sign(v0), t0), way(0, Math.sign(v1), t1)];
      quad(b.strap, [at(x - width, y + v0, d0), at(x + width, y + v0, d0), at(x + width, y + v1, d1), at(x - width, y + v1, d1)],
        [0, 1, 2].map((k) => n0[k] + n1[k]), undefined, [n0, n0, n1, n1]);
    }
    if (s > 0) {
      const axes = [unit(cross([0, 1, 0], inward)), [0, 1, 0], inward];
      block(b.machined, at(x, y + h * 0.16, face + 0.009), axes, [width * 1.12, 0.026, 0.006]);
      block(b.brightBolt, at(x, y + h * 0.16 + 0.013, face + 0.013), axes, [width * 1.14, 0.004, 0.004]);
    }
  }
}

function stack(b, side, a0, a1, seed) {
  const { at, inward } = onWall('junction', side);
  const dir = Math.sign(a1 - a0);
  let a = a0;
  for (let i = 0; Math.abs(a1 - a) > 0.15; i += 1) {
    const h = (k) => hash(seed + i * 13 + k);
    let w = Math.min(Math.abs(a1 - a), 0.49 + 0.15 * h(0));
    if (Math.abs(a1 - a) - w < 0.31) w = Math.abs(a1 - a);
    const joins = ROWS.map((y, k) => (k > 0 && k < 4 ? y + (h(k) - 0.5) * 0.1 : y));
    const mid = a + (dir * w) / 2;
    for (let r = 0; r + 1 < joins.length; r += 1) {
      const [lo, hi] = [joins[r], joins[r + 1]];
      const deep = r === 3 ? 0.066 + 0.014 * h(r + 5) : 0.176 + 0.044 * h(r + 5);
      pack(b, at, inward, mid, J.floor + (lo + hi) / 2, w - 0.022, hi - lo + 0.003,
        deep, seed + i * 7 + r);
    }
    a += dir * w;
  }
  const across = unit(cross([0, 1, 0], inward));
  const axes = [across, [0, 1, 0], inward];
  for (const y of [J.floor + 0.6, J.floor + 1.59]) {
    const mid = (a0 + a1) / 2;
    const half = Math.abs(a1 - a0) / 2;
    const relief = y < J.floor + 1 ? 0.252 : 0.114;
    // Down to the wall at both ends in a curve, taut between.
    const ends = [0, 0.25, 0.5, 0.75, 1].map((k) => [0.15 * k, 0.092 + (relief - 0.092) * smooth(k)]);
    const route = [...ends.map(([a, e]) => [mid - half + a, e]), ...ends.toReversed().map(([a, e]) => [mid + half - a, e])];
    for (let i = 0; i + 1 < route.length; i += 1) {
      const [[x0, d0], [x1, d1]] = route.slice(i, i + 2);
      quad(b.strap, [at(x0, y - 0.032, d0), at(x1, y - 0.032, d1), at(x1, y + 0.032, d1), at(x0, y + 0.032, d0)], inward);
    }
    block(b.machined, at(mid, y, relief + 0.004), axes, [0.024, 0.039, 0.006]);
    block(b.brightBolt, at(mid, y, relief + 0.012), axes, [0.019, 0.027, 0.003]);
  }
}

// The outer pressure surround stands inside the room. Its shadowed reveal leads to the separate
// circular seal at the module joint. The sill stays where the two floor shapes meet.
function pressureFrame(b, { room, wall: side, middle }, square, depth = 0.119) {
  const { at, inward } = onWall(room, side);
  const { floor } = ROOMS[room];
  const cy = floor + HATCHWAY.y;
  // The kit cuts the wall's hole, and the next room its rim, in 28 straight sides; this mouth stands
  // just inside them, rounder, and lines the way through both.
  const n = 56;
  const mouth = roundHole(middle, floor, -0.007, n);
  const step = roundHole(middle, floor, 0.055, n);
  const outside = roundHole(middle, floor, 0.15, n);
  band(b.gasket, mouth, step, (a, y) => at(a, y, 0.094), inward);
  lip(b.machined, step, outside, at, 0.046, 0.072, 0.022);
  collar(b.shadowPanel, outside, at, 0, 0.046, [middle, cy]);
  collar(b.steelRail, step, at, 0.072, 0.094, [middle, cy], true);
  reveal(b.gasket, mouth, (a, y, d) => at(a, y, 0.094 - d), 0.152, [middle, cy]);
  const along = unit(cross([0, 1, 0], inward));
  const axes = [along, [0, 1, 0], inward];
  for (let i = 0; i < 18; i += 1) {
    const t = ((i + 0.5) / 18) * TAU;
    const y = cy + (HATCHWAY.r + 0.105) * Math.sin(t);
    if (y < floor + 0.035) continue;
    const a = middle + (HATCHWAY.r + 0.105) * Math.cos(t);
    rod(b.brightBolt, at(a, y, 0.072), at(a, y, 0.084), 0.014, 5);
  }
  if (!square) return;
  const contour = (grow) => rounded(middle, floor + 1.05, 2.49 + 2 * grow, 2.08 + 2 * grow, 0.31 + grow, 9);
  const inner = contour(0);
  const gasket = contour(0.048);
  const outer = contour(0.115);
  const [depth0, depth1] = [0.098, depth];
  const roll = Math.min(0.016, (depth1 - depth0) * 0.75);
  lip(b.shell, gasket, outer, at, depth1 - roll, depth1, roll);
  band(b.machined, inner, gasket, (a, y) => at(a, y, depth1 + 0.007), inward);
  collar(b.shadowPanel, outer, at, depth0, depth1 - roll, [middle, cy]);
  collar(b.gasket, inner, at, depth0, depth1, [middle, cy], true);
  band(b.machined, inner, outer, (a, y) => at(a, y, depth0), inward.map((v) => -v));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const y = floor + 0.34 + 0.35 * i;
      block(b.brightBolt, at(middle + s * 1.266, y, depth1 + 0.003), axes, [0.013, 0.014, 0.004]);
    }
  }
  const a = middle + Math.sign(along[2]) * 1.315;
  for (const y of [floor + 0.93, floor + 1.25]) rod(b.machined, at(a, y, depth1), at(a, y, depth1 + 0.026), 0.031, 14);
  bar(b.steelRail, [at(a, floor + 0.93, depth1 + 0.02), at(a, floor + 0.93, depth1 + 0.066), at(a, floor + 1.25, depth1 + 0.066), at(a, floor + 1.25, depth1 + 0.02)], 0.022);
  block(b.machined, at(a, floor + 1.48, depth1 + 0.018), axes, [0.045, 0.08, 0.018]);
  block(b.warm, at(a, floor + 1.51, depth1 + 0.04), axes, [0.011, 0.011, 0.005]);
  block(b.steelRail, at(middle, floor + 0.014, depth1), axes, [0.7, 0.012, 0.048]);
}

// The iris door in the aft wall (22): a round white leaf, fan-pleated on both faces into a star of
// triangular folds meeting at a raised middle, a small flag and a few dots near its top; hung on a
// hinge at its -x side and swung into the room to open, showing the black-rimmed round way behind
// it, which runs a little way to a shut grey hatch.
const IRIS = { ...LAYOUT.iris, thick: 0.12, rise: 0.19, points: 12, tip: 0.83, notch: 0.77, open: 84 * DEG };
IRIS.hinge = [IRIS.at[0] - IRIS.r - 0.04, IRIS.at[1], J.z[0] - 0.014];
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
  pen.moveTo(X(STAR[0][0]), Y(STAR[0][1]));
  STAR.slice(1).forEach(([a, y]) => pen.lineTo(X(a), Y(y)));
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
  const hole = circle(ix, iy, IRIS.r, 56);
  lip(b.rim, hole, circle(ix, iy, IRIS.r + 0.12, 56), (a, y, d) => [a, y, z0 + d], 0, 0.015, 0.01);
  reveal(b.rim, hole, (a, y, d) => [a, y, z0 + 0.015 - d], 0.09, [ix, iy]);
  for (let i = 0; i < 14; i += 1) {
    const t = ((i + 0.5) / 14) * TAU;
    cube(b.bolt, 0.026, 0.026, 0.016, ix + (IRIS.r + 0.06) * Math.cos(t), iy + (IRIS.r + 0.06) * Math.sin(t), z0 + 0.022);
  }
  collar(b.dark, hole, (a, y, d) => [a, y, z0 - d], 0.07, 0.6, [ix, iy], true);
  sheet(b.rim, hole, [circle(ix, iy, 0.68, 40)], (a, y) => [a, y, z0 - 0.6], [0, 0, 1]);
  sheet(b.door, circle(ix, iy, 0.68, 40), [], (a, y) => [a, y, z0 - 0.6], [0, 0, 1]);
  // The leaf, on its hinge.
  const group = new THREE.Group();
  group.name = 'iris';
  group.position.set(...IRIS.hinge);
  zone.add(group);
  const swing = new THREE.Group();
  group.add(swing);
  const c = IRIS.r + 0.04;
  const L = (a, y, d) => [c + a, y, d];
  const disc = circle(0, 0, IRIS.r, 64);
  const flatOf = circle(0, 0, IRIS.r - 0.024, 64);
  const backing = STAR.map(([a, y]) => [a * 1.018, y * 1.018]);
  const f = bins('shell', 'frame', 'door', 'machined', 'steelRail');
  for (const s of [1, -1]) {
    const face = s * (IRIS.thick / 2);
    sheet(f.shell, flatOf, [STAR], (a, y) => L(a, y, face), [0, 0, s]);
    lip(f.shell, flatOf, disc, (a, y, d) => L(a, y, s * d), IRIS.thick / 2 - 0.022, IRIS.thick / 2, 0.022);
    sheet(f.shell, backing, [], (a, y) => L(a, y, face - s * 0.044), [0, 0, s]);
    const hub = circle(0, 0, 0.068, STAR.length, PI / 2);
    for (let k = 0; k < STAR.length; k += 1) {
      const j = (k + 1) % STAR.length;
      const height = (i) => face + s * (i % 2 ? IRIS.rise : -0.018);
      const peak = (i) => L(...STAR[i], face - s * (i % 2 ? 0 : 0.04));
      const inner = [L(...hub[k], height(k)), L(...hub[j], height(j))];
      quad(k % 2 ? f.shell : f.frame, [inner[0], peak(k), peak(j), inner[1]], [0, 0, s]);
      const [a, b] = [STAR[k], STAR[j]];
      facet(f.door, L(...a, face), L(...b, face), peak(k % 2 ? j : k), [a[0] + b[0], a[1] + b[1], 0]);
    }
    collar(f.machined, circle(0, 0, 0.07, 28), L, face, face + s * (IRIS.rise + 0.014), [0, 0]);
    sheet(f.steelRail, circle(0, 0, 0.07, 28), [], (a, y) => L(a, y, face + s * (IRIS.rise + 0.014)), [0, 0, s]);
  }
  collar(f.door, disc, L, 0.022 - IRIS.thick / 2, IRIS.thick / 2 - 0.022, [0, 0]);
  for (const y of [-0.48, 0.48]) {
    rod(f.machined, [0.085, y - 0.12, 0], [0.085, y + 0.12, 0], 0.043, 10);
    rod(f.steelRail, [0.085, y + 0.08, 0], [0.085, y + 0.14, 0], 0.033, 10);
  }
  heaps(swing, f, 'iris-leaf');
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
const SEAMS = [TARS.foot + 0.008, 0.73, 1.14, 1.49, 1.76];
const FACES = { y: 1.3, w: 2 * TARS.block, h: 0.36 };

// Broad catches from the cabin fixtures and fine horizontal grain on each steel strip.
let brushed;
function steel() {
  if (brushed) return brushed;
  brushed = painted((pen, w, h) => {
    const row = (y) => h * (1 - y / TARS.tall);
    const catches = pen.createLinearGradient(0, 0, 0, h);
    for (const [stop, tint] of [[0, '#657176'], [0.10, '#6C767B'], [0.16, '#AAB4B6'],
      [0.23, '#D3D8D8'], [0.28, '#A5AEAE'], [0.37, '#525B60'], [0.50, '#566063'],
      [0.59, '#849091'], [0.64, '#A8B1B1'], [0.71, '#606B70'], [0.81, '#485255'],
      [0.87, '#697576'], [0.91, '#899396'], [1, '#535E60']]) catches.addColorStop(stop, tint);
    pen.fillStyle = catches;
    pen.fillRect(0, 0, w, h);
    const uneven = pen.createLinearGradient(0, h * 0.12, w, h * 0.32);
    uneven.addColorStop(0, 'rgba(20, 24, 25, 0.20)');
    uneven.addColorStop(0.42, 'rgba(212, 221, 224, 0.18)');
    uneven.addColorStop(0.66, 'rgba(241, 238, 225, 0.26)');
    uneven.addColorStop(1, 'rgba(20, 24, 25, 0.18)');
    pen.fillStyle = uneven;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 560; i += 1) {
      pen.globalAlpha = 0.045 + 0.11 * hash(i + 819);
      pen.fillStyle = i % 2 ? '#E9EEEB' : '#202829';
      pen.fillRect(w * hash(i + 11), h * hash(i + 211), w * (0.06 + 0.31 * hash(i + 411)), 1 + hash(i + 1011));
    }
    pen.globalAlpha = 1;
    for (const y of SEAMS) {
      pen.fillStyle = '#25292C';
      pen.fillRect(0, row(y) - 1, w, 2);
      pen.fillStyle = 'rgba(235, 240, 238, 0.36)';
      pen.fillRect(0, row(y) + 1, w, 1);
    }
    for (const a of [0.31, 0.67]) {
      pen.fillStyle = 'rgba(22, 30, 32, 0.38)';
      pen.fillRect(w * a, row(1.76), 1, row(1.51) - row(1.76));
      pen.fillRect(w * a, row(0.72), 1, row(0.4) - row(0.72));
    }
  }, [128, 1024], { rough: 0.29, metal: 0.37 });
  return wear(brushed, { ...HANDLED, set: 'metal', setScale: 0.3, setStrength: [1.6, 1.8, 1.8], fill: 4 });
}

// A box of his, x0..x1 across, y0..y1 over his floor, z0..z1 front to back, in a frame `lift` over
// his floor, its edges eased as machined steel's are; its faces mapped so the joints of the steel fall
// at the same heights on every block.
function slab(into, [x0, x1], [y0, y1], [z0, z1], lift) {
  const { position, normal } = roundedBox(x1 - x0, y1 - y0, z1 - z0, 0.008).attributes;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  kept(into, (heap) => {
    for (let i = 0; i < position.count; i += 3) {
      const three = [0, 1, 2].map((k) => [0, 1, 2].map((axis) => position.array[(i + k) * 3 + axis] + c[axis]));
      const n = cross(sub(three[1], three[0]), sub(three[2], three[0])).map(Math.abs);
      const [u, v] = n[1] > Math.max(n[0], n[2]) ? [0, 2] : n[0] > n[2] ? [2, 1] : [0, 1];
      three.forEach((p, k) => {
        heap.position.push(p[0], p[1] - lift, p[2]);
        heap.normal.push(...normal.array.slice((i + k) * 3, (i + k) * 3 + 3));
        heap.uv.push(p[u] / TARS.block, p[v] / TARS.tall);
      });
    }
  });
}

// One block from x0 to x1: its upper block from the foot's joint to his top, and the foot below,
// which slides down out of it as he unfolds; most of the foot stays hidden up inside.
function blockOf(upper, foot, [x0, x1], lift) {
  const [z0, z1] = [-TARS.deep / 2, TARS.deep / 2];
  slab(upper, [x0, x1], [TARS.foot + 0.013, TARS.tall], [z0, z1], lift);
  const inset = 0.007;
  slab(foot, [x0 + inset, x1 - inset], [0.005, TARS.foot + 0.27], [z0 + 0.007, z1 - 0.011], lift);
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
    const line = h * 0.052;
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
        const offset = indent * line * 0.5;
        pen.fillText(words(r * 41, long), lx + lw * 0.07 + offset, ly + lh * 0.17 + r * line * 1.13, lw * 0.86 - offset);
      }
    } else {
      const [name, value] = SAYS[k];
      let size = Math.round(lh * 0.2);
      for (pen.font = `600 ${size}px ${FACE}`; pen.measureText(name).width > lw * 0.86 && size > 6; pen.font = `600 ${size}px ${FACE}`) size -= 1;
      pen.fillText(name, lx + lw * 0.07, ly + lh * 0.16, lw * 0.86);
      pen.font = `600 ${Math.round(lh * 0.36)}px ${FACE}`;
      pen.fillText(value, lx + lw * 0.07, ly + lh * 0.44, lw * 0.86);
      pen.font = mono;
      pen.fillText(words(k * 97, 12), lx + lw * 0.07, ly + lh * 0.86, lw * 0.86);
    }
    const [rx, ry, rw, rh] = screens[1];
    pen.font = mono;
    pen.fillStyle = '#59AFAA';
    for (let r = 0; r < 11; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (hash(r * 5 + c + 301) < 0.25) continue;
        pen.fillText(words(r * 19 + c * 7 + 500, 2 + Math.floor(hash(r + c + 77) * 3)), rx + rw * (0.07 + c * 0.29), ry + rh * 0.16 + r * line * 1.18, rw * 0.26);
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
  pen.fillText('TARS', 0, 0, h * 0.88);
  pen.strokeStyle = 'rgba(150, 120, 78, 0.9)';
  pen.lineWidth = Math.max(1.5, w * 0.018);
  pen.strokeText('TARS', 0, 0, h * 0.88);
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
function tars(zone, at = TARS.at, facing = TARS.yaw, mounted = false) {
  const group = new THREE.Group();
  group.name = mounted ? 'endurance-tars-mounted' : 'tars';
  group.position.set(...at);
  group.rotation.y = facing;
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
    const vent = bin();
    for (let k = -5; k <= 5; k += 1) cube(vent, 0.0024, 0.127, 0.004, k * 0.013, FACES.y - TARS.pivot - 0.027, TARS.deep / 2 + 0.002);
    mesh(swing, vent, dockSurfaces().machined, 'endurance-tars-ribs-' + i);
    return { swing, foot, x: xOf(i) };
  });
  const z = TARS.deep / 2 + 0.0015;
  const signs = SAYS.map((said, k) => {
    const made = sign(group, FACES.w, FACES.h, faces(k), { y: FACES.y, z, ppm: 1400, transparent: true });
    made.visible = k === 0;
    made.name = `endurance-tars-says-${k}`;
    return made;
  });
  sign(group, TARS.block - 0.018, 0.43, lettering, { x: xOf(1), y: 0.84, z, ppm: 1000, transparent: true });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.007, 0.011), basic(COLOURS.cyan));
  cursor.position.set(-FACES.w / 2 + 0.03, FACES.y - FACES.h / 2 + 0.024, z + 0.0008);
  group.add(cursor);
  if (!mounted) hitBox(group, 'endurance-tars-reach', 4 * TARS.block + 0.04, TARS.tall + 0.02, TARS.deep + 0.04, 0, TARS.tall / 2, 0);
  return { group, outer, signs, cursor, pose: 0, says: 0 };
}

export function mountTars(zone) {
  const [x, z] = LAYOUT.slot.at;
  const { group, cursor } = tars(zone, [x, ROOMS.cockpit.floor + 0.097, z], -PI / 2, true);
  group.scale.x = (2 * LAYOUT.slot.half[1]) / (4 * TARS.block);
  cursor.visible = false;
  return group;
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
  stance(own, from + (to - from) * p, from === to ? TARS.nod * Math.sin(PI * p) ** 2 : 0);
  if (p >= 0.5) say(own, tarsSays(count));
}

///////////////
// The connecting module, put together
///////////////

// The tube as the end of a climb up sees it before it is drawn itself: its tiled skin, its floor
// round the well, its far end, the hatch's frame and the dark of the airlock beyond.
function ghostTube(b) {
  const [z0, z1] = T.z;
  tube(b.lining, [0, AXIS, z0], [0, AXIS, z1], TUBE.r, { sides: 40, from: -WALL, to: WALL });
  sheet(b.overhead, tubeRound(40), [], (a, y) => [a, y, z1], [0, 0, -1]);
  plate(b.tread, [[-BED, z0], [BED, z0], [BED, z1], [-BED, z1]], CRAFT, 1, [wellHole()]);
  band(b.machined, roundHole(0, CRAFT, 0, 56), tubeRound(56), (a, y) => [a, y, z0 + FRAME.deep], [0, 0, 1]);
  sheet(b.dark, circle(0, CRAFT + HATCHWAY.y, 1.3, 20), [], (a, y) => [a, y, -0.7], [0, 0, 1]);
}

function junctionRoom(zone) {
  const b = bins('tread', 'greyQuilt', 'bagCloth', 'strap', 'rim', 'bolt', 'dark', 'door', 'shell', 'shadowPanel',
    'lining', 'cool', 'warm', 'machined', 'steelRail', 'gasket', 'brightBolt', 'overhead');
  const { x: [x0, x1], z: [z0, z1], floor: y0 } = J;
  plate(b.tread, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0);
  const top = wellHole(z1 - 0.005);
  plate(b.overhead, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], CEIL, -1, [top]);
  for (const x of [-1.3, 0, 1.3]) for (const z of [1.09, 2.39, 3.69]) overheadPanel(b.overhead, x, z, 1.25, 1.25, CEIL);
  for (const x of [-1.3, 1.3]) overheadPanel(b.overhead, x, 5.13, 1.05, 1.52, CEIL);
  band(b.machined, top, wellHole(z1 - 0.005, WELL.r + 0.12), (x, z) => [x, CEIL - 0.006, z], [0, -1, 0]);
  const irisHole = circle(IRIS.at[0], IRIS.at[1], IRIS.r, 56);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === 'junction' && o.wall === side).map((o) => openingHole(o));
    if (side === '-z') holes.push(irisHole);
    const alongX = side[1] === 'z';
    const at = { '-x': x0, '+x': x1, '-z': z0, '+z': z1 }[side];
    wall(b.greyQuilt, { across: alongX ? 'z' : 'x', at, from: alongX ? x0 : z0, to: alongX ? x1 : z1, low: y0, high: CEIL, facing: side[0] === '-' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === 'junction')) {
    pressureFrame(b, o, true, o.wall === '-x' ? CONNECTOR_FRAME_DEPTH : undefined);
  }
  const clear = HATCHWAY.r + HATCHWAY.rim + 0.04;
  const corner = 0.25;
  stack(b, '-x', z0, HATCH_Z - clear, 11);
  stack(b, '-x', z1, HATCH_Z + clear, 23);
  stack(b, '+x', z0, HATCH_Z - clear, 37);
  stack(b, '+x', z1, HATCH_Z + clear, 41);
  stack(b, '-z', x1 - corner, IRIS.at[0] + IRIS.r + 0.16, 53);
  stack(b, '+z', x0 + corner, -RUNG.x - 0.18, 67);
  stack(b, '+z', x1 - corner, RUNG.x + 0.18, 71);
  const [lx, ly, lz] = LAYOUT.junctionLamps[0];
  for (const s of [-1, 1]) {
    const z = lz + s * 0.84;
    const [frame, pane] = [rounded(lx - 0.42, z, 0.92, 0.24, 0.05, 4), rounded(lx - 0.42, z, 0.8, 0.105, 0.03, 4)];
    lip(b.machined, pane, frame, (a, v, d) => [a, CEIL - d, v], 0, 0.058, 0.018, true);
    sheet(b.cool, pane, [], (a, v) => [a, CEIL - 0.044, v], [0, -1, 0]);
  }
  const own = { iris: iris(zone, b) };
  spoke(b);
  ghostTube(b);
  heaps(zone, b, 'junction');
  lamp(zone, [lx - 0.67, ly - 0.39, lz - 0.48], LAMPS.cool, { power: 1.85, reach: 6 });
  // The ladder's foot: the control that takes the owner up.
  hitBox(zone, 'ladderFoot', 0.9, 2.3, 1.0, ...LAYOUT.ladderFoot);
  return own;
}

///////////////
// The tunnel and the corridor
///////////////

// A shut ring airlock or landing pod hatch. The crank stands clear of its recessed face.
function shutHatch(b, id, { at: [hx], r }) {
  const { at, inward } = onWall(id, '+z');
  const cy = ROOMS[id].floor + 1.23;
  const c = [hx, cy];
  const shape = (radius) => circle(...c, radius, 48);
  const shoulder = shape(r + 0.108);
  const outer = shape(r + 0.17);
  const mouth = shape(r);
  const front = (d) => (x, y) => at(x, y, d);
  lip(b.machined, shoulder, outer, at, 0.065, 0.087, 0.02);
  band(b.steelRail, mouth, shoulder, front(0.095), inward);
  collar(b.shadowPanel, outer, at, 0.007, 0.065, c);
  reveal(b.gasket, mouth, (x, y, d) => at(x, y, 0.095 - d), 0.068, c);
  sheet(b.shell, mouth, [], front(0.038), inward);
  const panel = shape(r * 0.79);
  const crown = shape(r * 0.79 - 0.05);
  sheet(b.door, crown, [], front(0.069), inward);
  lip(b.door, crown, panel, at, 0.049, 0.069, 0.02);
  collar(b.machined, panel, at, 0.039, 0.049, c);
  for (let i = 0; i < 16; i += 1) {
    const t = ((i + 0.5) / 16) * TAU;
    const a = hx + (r + 0.132) * Math.cos(t);
    const y = cy + (r + 0.132) * Math.sin(t);
    rod(b.brightBolt, at(a, y, 0.089), at(a, y, 0.1), 0.012, 5);
  }
  const wheel = circle(...c, r * 0.28, 28).map(([a, y]) => at(a, y, 0.163));
  hose(b.steelRail, wheel, 0.019, { closed: true });
  for (const k of [2, 10, 16, 24]) rod(b.machined, at(hx, cy, 0.162), wheel[k], 0.016, 5);
  rod(b.machined, at(hx, cy, 0.07), at(hx, cy, 0.18), 0.055, 8);
}

function cargoCase(b, x, y, z, w, h, d, grey) {
  const skin = grey ? b.greyCase : b.shell;
  soft(skin, w, h, d, x, y, z, 0.028);
  cube(skin, w + 0.014, 0.042, d + 0.012, x, y + h * 0.37, z);
  soft(skin, w * 0.8, h * 0.34, 0.024, x, y - h * 0.2, z + d / 2, 0.01);
  cube(b.machined, w * 0.35, 0.034, 0.014, x, y + h * 0.09, z + d / 2);
  cube(b.brightBolt, w * 0.25, 0.016, 0.015, x, y + h * 0.09, z + d / 2 + 0.008);
}

function rackDisplay(pen, w, h) {
  pen.fillStyle = '#132528';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#254149';
  pen.fillRect(w * 0.06, h * 0.09, w * 0.88, h * 0.79);
  pen.fillStyle = '#A5D3CC';
  pen.font = '600 ' + Math.floor(h * 0.12) + 'px monospace';
  pen.fillText('PRESSURE / BAY', w * 0.11, h * 0.25, w * 0.75);
  pen.strokeStyle = '#5DC0B4';
  pen.lineWidth = Math.max(1, h * 0.016);
  pen.beginPath();
  for (let k = 0; k <= 18; k += 1) {
    const x = w * (0.12 + k * 0.033);
    const y = h * (0.59 - 0.11 * Math.sin(k * 0.52) + 0.07 * hash(k + 31));
    if (k === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.stroke();
  for (let k = 0; k < 6; k += 1) {
    pen.fillStyle = k === 4 ? '#B1A170' : '#58B9B4';
    pen.fillRect(w * 0.76, h * (0.35 + k * 0.078), w * (0.05 + 0.1 * hash(k + 4)), h * 0.022);
  }
}

function stores(zone, b, id, shut, seed) {
  const { x: [x0, x1], z: [z0, z1], floor: y0, ceiling: y1 } = ROOMS[id];
  const { racks, lockers, door } = STORES[id];
  const deep = STORES.deep;
  const back = onWall(id, '-z');
  const fore = onWall(id, '+z');
  for (const [bank, [a, c]] of racks.entries()) {
    const mid = (a + c) / 2;
    const w = c - a;
    const top = bank === 0 ? 1.91 : 1.68;
    for (const x of [a + 0.03, c - 0.03]) {
      cube(b.machined, 0.061, top, deep, x, y0 + top / 2, z0 + deep / 2);
      cube(b.steelRail, 0.018, top - 0.07, 0.01, x, y0 + top / 2, z0 + deep + 0.003);
    }
    const rows = [0.09, top * 0.35, top * 0.68, top];
    for (const y of rows) {
      soft(b.shadowPanel, w, 0.039, deep, mid, y0 + y, z0 + deep / 2, 0.012);
      cube(b.greyCase, w - 0.04, 0.018, 0.012, mid, y0 + y + 0.016, z0 + deep + 0.003);
    }
    cube(b.shadowPanel, w, top, 0.021, mid, y0 + top / 2, z0 + 0.014);
    const bay = (w - 0.17) / 3;
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const code = seed + bank * 23 + row * 5 + col;
        const x = a + 0.085 + (col + 0.5) * bay;
        const h = 0.23 + 0.13 * hash(code);
        const y = y0 + rows[row] + 0.021 + h / 2;
        if (id === 'corridor' && bank === 1 && row === 0 && col < 2) {
          const depth = col === 0 ? deep - 0.035 : deep - 0.12;
          cube(b.machined, bay + 0.024, h * 0.9, depth, x, y - h * 0.05, z0 + depth / 2);
          cube(b.steelRail, bay + 0.024, 0.022, 0.04, x, y + h * 0.4, z0 + depth - 0.018);
          pipe(b.steelRail, [[x - 0.17, y + h * 0.39, z0 + depth - 0.032],
            [x - 0.17, y + h * 0.39, z0 + depth + 0.004], [x + 0.17, y + h * 0.39, z0 + depth + 0.004],
            [x + 0.17, y + h * 0.39, z0 + depth - 0.032]], 0.01, 4);
        } else if ((row === 2 && col === 0) || (id === 'tunnel' && bank === 1 && col > 0)) {
          pack(b, back.at, back.inward, x, y, bay - 0.048, h, 0.27, code, 0.082);
        } else {
          cargoCase(b, x, y, z0 + deep * 0.55, bay - 0.048, h, deep * 0.72, col === row);
        }
      }
    }
  }
  const [ma, mc] = racks[0];
  const mx = ma * 0.65 + mc * 0.35;
  bar(b.steelRail, [[mx, y0 + 1.86, z0 + 0.02], [mx, y0 + 1.86, z0 + 0.35], [mx, y0 + 1.64, z0 + 0.37]], 0.023, 0.06);
  soft(b.machined, 0.49, 0.32, 0.079, mx, y0 + 1.61, z0 + 0.4, 0.024, 2);
  cube(b.gasket, 0.465, 0.295, 0.012, mx, y0 + 1.61, z0 + 0.444);
  sign(zone, 0.427, 0.25, rackDisplay, { x: mx, y: y0 + 1.626, z: z0 + 0.452, ppm: 320 });
  for (const a of [-0.16, -0.12, -0.08]) cube(b.warm, 0.014, 0.008, 0.005, mx + a, y0 + 1.477, z0 + 0.452);

  for (const [a, c] of lockers) {
    const count = Math.round((c - a) / 0.48);
    const width = (c - a) / count;
    cube(b.machined, c - a, 1.96, deep - 0.05, (a + c) / 2, y0 + 0.98, z1 - (deep - 0.05) / 2);
    for (let i = 0; i < count; i += 1) {
      const x = a + (i + 0.5) * width;
      soft(b.greyCase, width - 0.024, 1.82, 0.05, x, y0 + 0.99, z1 - deep + 0.047, 0.016, 2);
      soft(b.gasket, 0.058, 0.15, 0.014, x + width * 0.31, y0 + 1.15, z1 - deep + 0.02, 0.006);
      cube(b.steelRail, 0.017, 0.094, 0.014, x + width * 0.30, y0 + 1.15, z1 - deep + 0.004);
      for (const y of [1.68, 1.71, 1.74]) cube(b.shadowPanel, width * 0.49, 0.009, 0.009, x, y0 + y, z1 - deep + 0.019);
    }
  }

  for (const { at, inward } of [back, fore]) {
    const signZ = inward[2];
    for (const x of [x0 + 0.61, x0 + 1.27, x0 + 4.62, x1 - 0.68]) {
      if (signZ < 0 && Math.abs(x - shut.at[0]) < shut.r + 0.48) continue;
      pack(b, at, inward, x, y1 - 0.225, 0.56, 0.35, 0.27, seed + x * 10);
    }
  }
  if (door !== null) pressureLeaf(b, back, door, y0);
  else emergencyStation(zone, b, back, y0);
}

function pressureLeaf(b, { at, inward }, x, y) {
  const outer = rounded(x, y + 1.055, 1.34, 2.11, 0.28, 9);
  const rim = rounded(x, y + 1.055, 1.18, 1.955, 0.235, 9);
  const inner = rounded(x, y + 1.055, 1.075, 1.86, 0.205, 9);
  const glass = circle(x, y + 1.43, 0.128, 32);
  const revealRim = circle(x, y + 1.43, 0.166, 32);
  const face = (d) => (a, v) => at(a, v, d);
  lip(b.machined, rim, outer, at, 0.064, 0.086, 0.02);
  band(b.gasket, inner, rim, face(0.104), inward);
  collar(b.shadowPanel, outer, at, 0.009, 0.064, [x, y + 1.055]);
  sheet(b.shell, inner, [revealRim], face(0.118), inward);
  band(b.steelRail, glass, revealRim, face(0.137), inward);
  sheet(b.shadowPanel, glass, [], face(0.102), inward);
  collar(b.gasket, glass, at, 0.102, 0.137, [x, y + 1.43], true);
  for (const a of [-0.41, 0.41]) for (const v of [0.37, 0.92, 1.54]) cube(b.brightBolt, 0.028, 0.052, 0.022, ...at(x + a, y + v, 0.127));
  const grip = [at(x + 0.355, y + 0.89, 0.12), at(x + 0.355, y + 0.89, 0.185),
    at(x + 0.355, y + 1.19, 0.185), at(x + 0.355, y + 1.19, 0.12)];
  bar(b.steelRail, grip, 0.02);
}

function emergencyStation(zone, b, { at, inward }, floor) {
  const x = LAYOUT.tars.at[0] + 0.58;
  pack(b, at, inward, x, floor + 1.98, 0.36, 0.32, 0.12, 163, 0.042, b.redBag, false);
  cube(b.shadowPanel, 0.35, 0.55, 0.074, ...at(x, floor + 1.34, 0.049));
  cube(b.machined, 0.3, 0.18, 0.034, ...at(x, floor + 1.52, 0.095));
  for (const a of [-0.095, 0, 0.095]) {
    cube(b.steelRail, 0.037, 0.036, 0.018, ...at(x + a, floor + 1.49, 0.118));
    cube(b.warm, 0.024, 0.01, 0.015, ...at(x + a, floor + 1.553, 0.117));
  }
  sign(zone, 0.21, 0.14, rackDisplay, { x, y: floor + 1.29, z: at(x, floor, 0.089)[2], ppm: 350 });
  sign(zone, 0.15, 0.063, (pen, w, h) => {
    pen.fillStyle = '#D6D1BE';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#413B32';
    pen.font = '700 ' + Math.floor(h * 0.47) + 'px monospace';
    pen.fillText('EMERGENCY', w * 0.1, h * 0.68, w * 0.8);
  }, { x, y: floor + 1.965, z: at(x, floor, 0.166)[2], ppm: 420 });
}

function passage(zone, id, lamps, shut, seed) {
  const b = bins('lining', 'tread', 'shadowPanel', 'machined', 'gasket', 'door', 'shell', 'ceiling',
    'brightBolt', 'steelRail', 'tubeLamp', 'bagCloth', 'strap', 'warm', 'redBag', 'greyCase');
  const { x: [x0, x1], z: [z0, z1], floor: y0, ceiling: y1 } = ROOMS[id];
  const deck = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  plate(b.tread, deck, y0);
  plate(b.ceiling, deck, y1, -1);
  for (let k = 0; k < 5; k += 1) for (const z of [1.92, 3.2, 4.48]) overheadPanel(b.ceiling, x0 + (k + 0.5) * ((x1 - x0) / 5), z, (x1 - x0) / 5 - 0.05, 1.23, y1);
  for (const side of ['-x', '+x', '-z', '+z']) {
    const holes = OPENINGS.filter((o) => o.room === id && o.wall === side).map((o) => openingHole(o));
    const alongX = side[1] === 'z';
    const plane = { '-x': x0, '+x': x1, '-z': z0, '+z': z1 }[side];
    wall(b.lining, { across: alongX ? 'z' : 'x', at: plane, from: alongX ? x0 : z0, to: alongX ? x1 : z1, low: y0, high: y1, facing: side[0] === '-' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((o) => o.room === id)) pressureFrame(b, o, o.wall === '-x');
  const xm = (x0 + x1) / 2;
  for (const [z, s] of [[z0, 1], [z1, -1]]) {
    cube(b.machined, x1 - x0 - 0.042, 0.13, 0.038, xm, y0 + 0.065, z + s * 0.02);
    cube(b.steelRail, x1 - x0 - 0.042, 0.018, 0.042, xm, y0 + 0.13, z + s * 0.02);
    cube(b.machined, x1 - x0 - 0.07, 0.14, 0.22, xm, y1 - 0.072, z + s * 0.11);
    rod(b.steelRail, [x0 + 0.52, y1 - 0.065, z + s * 0.235], [x1 - 0.52, y1 - 0.065, z + s * 0.235], 0.018, 6);
  }
  for (const [lx, , lz] of lamps) {
    for (const offset of [-1.48, 1.48]) {
      const x = lx + offset;
      cube(b.shell, 1.1, 0.045, 0.23, x, y1 - 0.022, lz - 0.31);
      cube(b.machined, 1.02, 0.023, 0.18, x, y1 - 0.052, lz - 0.31);
      for (const z of [lz - 0.348, lz - 0.272]) rod(b.tubeLamp, [x - 0.48, y1 - 0.068, z], [x + 0.48, y1 - 0.068, z], 0.011, 10);
    }
  }
  shutHatch(b, id, shut);
  stores(zone, b, id, shut, seed);
  heaps(zone, b, id);
  const [lx, ly, lz] = lamps[0];
  lamp(zone, [lx - 0.76, ly - 0.25, lz - 0.62], LAMPS.tube, { power: 2.3, reach: 7 });
}

export function build({ zones }) {
  tubeRoom(zones.tube);
  const own = junctionRoom(zones.junction);
  passage(zones.tunnel, 'tunnel', LAYOUT.tunnelLamps, LAYOUT.ringLock, 5);
  passage(zones.corridor, 'corridor', LAYOUT.corridorLamps, LAYOUT.podHatch, 9);
  own.tars = tars(zones.tunnel);
  const fills = { tube: fill(zones.tube, 0.73), junction: fill(zones.junction, 0.6), tunnel: fill(zones.tunnel, 0.53), corridor: fill(zones.corridor, 0.56) };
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
