// The troop bay: the long room between the ramp and the forward bulkhead, walked from the sill to
// the stair, fitted as a tactical transport's cabin is (refs/anvil/board.md, frames 22 and 24 to 30).
// Jump seats of tube and olive webbing face in along both walls, ten to port and eight to starboard
// aft of the crew door, a harness hung on each and every third folded up; two can be sat in, and any
// other folded up or down. The floor is plate with two rows of tie-down cups down the aisle and a
// roller strip either side. The walls are the hull lined from inside: ribs, quilted insulation
// between them, a kick panel low, a static-line cable and pipe runs along the shoulders; overhead
// the spine of ducts and cable trays, the strip lamps (white, or red for night) and the hoist's rail
// with its trolley, run along it from a pendant. Through the walls two portholes to port and a
// square window to starboard, each a window on the world outside.
//
// The side doors from inside: the crew door forward to starboard and the jump door aft to port,
// each a plug door with its window, latch and placard in a framed opening, grab bars beside it and
// its track over it. Worked from inside, each steps out and slides along the flank (the hull's
// leaves follow `doorOpen`), and the opening it leaves shows the world outside.
//
// Forward, against the bulkhead: the lockers to port of the stair, opened to show what they hold;
// to starboard the avionics bay's grille, the nose-gear well's access panel, the breaker panel, the
// cabin lights' switch, the intercom with its handset, the extinguisher and a fold-down crew seat on
// the starboard wall. Up the middle the open-tread stair, four risers to the hatch, rails either
// side and stowage under it; FLIGHT DECK over the hatch.
//
// Its areas and doorways are plan.js's AREAS.bay and DOORWAYS.bay. Everything is in the room's
// coordinates (plan.js): the bay's floor at y = 0. Static parts are built in kit.js's shared
// materials, which anvil.js joins into a few meshes; the parts that move (the jump seats' pans, the
// lockers' doors, the fold-down seat) are one mesh per material whose pieces are posed in place.
import { THREE, basic, canvasTex, std } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear as grain } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, FLANK, DOORS, slideOf, SILL_Z, BULKHEAD, DECK, UP, sectionAt, corners } from './plan.js';
import { bin, quad, block, cube, rod, mesh, meshes, hitBox, section, plate, stair, fill, gate, hazardEdge, surfaces, hash, unit, COLOURS, LAMPS, FACE } from './kit.js';

export const AREAS = PLAN_AREAS.bay;
export const DOORWAYS = PLAN_DOORWAYS.bay;

const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => {
  const q = clamp(k);
  return q * q * (3 - 2 * q);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measures
///////////////

const LINE = 0.3;                  // the lining's inset inside the hull's skin
const AFT = SILL_Z;                // the bay's aft end, at the sill
const FORE = BULKHEAD;             // its forward end, the bulkhead
const FACE_Z = FORE - 0.02;        // the bulkhead's face toward the bay
const FLOOR_AFT = -4.6;            // the floor plate's aft edge: the ramp's sill plate lies aft of it
const SKIN = 1.9;                  // the hull's skin at the side doors and windows
const DOOR_SILL = 1.27 - DECK;     // the side doors' sill (hull.js sideDoors)
const SEATS = LAYOUT.seats;
const ST = LAYOUT.stair;
const SPINE = LAYOUT.spine;
const HOIST = LAYOUT.hoist;
const RIBS = [-4.55, -3.8, -3.05, -2.3, -1.3, -0.55, 0.2, 1.15, 1.9, 2.65, 3.3];  // the ribs' stations, clear of every window
const BACK = 1.49;                 // the jump seats' back webbing, either side of the middle
const POST = 1.5;                  // their posts and top rail
const HINGE = 1.47;                // the pans' hinge rail
const TOP = 1.24;                  // the top rail's height
const DEPTH = HINGE - SEATS.front; // a pan, hinge to front edge
const FOLD = LAYOUT.foldSeat;
const FOLD_EYE = [FOLD.at[0] + 0.02, 1.25, FOLD.at[1]];                           // just inside the floor's edge
const EXTINGUISHER = [LAYOUT.extinguisher[0], LAYOUT.extinguisher[1], FOLD.at[1] - 0.45];  // aft of the fold-down seat's swing
const RAIL_Y = HOIST.y - 0.07;     // the hoist rail's lower flange
const DUCT_X = 0.6;                // the ducts either side of the spine, clear of the hatch
const LAMP_X = 0.17;               // the strip lamps' lenses either side of the rail
const WHITE = 2.0;                 // a strip lamp's power, white
const RED = 0.9;                   // and red, for night
const ROWS = [
  { side: 1, z: SEATS.port.z, count: SEATS.port.count, first: 1, sit: SEATS.sit.port, folded: (i) => i % 3 === 1 },
  { side: -1, z: SEATS.starboard.z, count: SEATS.starboard.count, first: SEATS.port.count + 1, sit: SEATS.sit.starboard, folded: (i) => i % 3 === 2 },
];

// The lining's section at room z, `inset` in from the skin: its eight corners [x, y] in the room,
// from the port keel over the roof to the starboard keel.
const ringAt = (z, inset = LINE) => corners(sectionAt(z), inset).map(([x, y]) => [x, y - DECK]);
const shoulderAt = (z) => ringAt(z)[2][1];
const roofAt = (z) => ringAt(z)[3][1];
// How far out the flank (chine to shoulder) stands at room z and height y; and the lower facet
// (keel to chine), and the upper (shoulder to roof).
function facetX(z, y, from, inset = LINE) {
  const r = ringAt(z, inset);
  return lerp(r[from][0], r[from + 1][0], clamp((y - r[from][1]) / (r[from + 1][1] - r[from][1])));
}
const flankX = (z, y) => facetX(z, y, 1);
const lowerX = (z, y) => facetX(z, y, 0);
const upperX = (z, y) => facetX(z, y, 2);

// The line round a window of the flank, in [z, y]: a circle, or a rectangle with rounded corners.
const windowLine = (w) => (w.r ? roundRect(w.at[2], w.at[1], w.r, w.r, w.r, 14) : roundRect(w.at[2], w.at[1], w.w / 2, w.h / 2, 0.055, 6));

///////////////
// Heaps
///////////////

// A heap for each of kit.js's shared materials, and one for the sheet of lettering.
function heaps() {
  const made = Object.fromEntries(Object.keys(surfaces()).map((name) => [name, bin()]));
  made.labels = bin();
  return made;
}
function triangles(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

// One mesh of many pieces in one material, each piece built about its own pivot and posed in place
// by a matrix. Its material is a copy of the shared one, so anvil.js leaves it out of the joining.
function posable(parent, material, name) {
  const into = bin();
  const made = { into, material, pieces: [], mesh: null, base: null, turn: null, dirty: false };
  made.piece = (build) => {
    const start = into.position.length / 3;
    build(into);
    made.pieces.push({ start, end: into.position.length / 3 });
    return made.pieces.length - 1;
  };
  made.finish = () => {
    made.mesh = mesh(parent, into, material, name);
    if (!made.mesh) return null;
    made.base = Float32Array.from(made.mesh.geometry.attributes.position.array);
    made.turn = Float32Array.from(made.mesh.geometry.attributes.normal.array);
    return made.mesh;
  };
  made.pose = (i, matrix) => {
    if (!made.mesh || i === undefined || i === null) return;
    const { start, end } = made.pieces[i];
    const e = matrix.elements;
    const p = made.mesh.geometry.attributes.position.array;
    const n = made.mesh.geometry.attributes.normal.array;
    for (let k = start * 3; k < end * 3; k += 3) {
      const [x, y, z] = [made.base[k], made.base[k + 1], made.base[k + 2]];
      p[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
      p[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      p[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const [a, b, c] = [made.turn[k], made.turn[k + 1], made.turn[k + 2]];
      n[k] = e[0] * a + e[4] * b + e[8] * c;
      n[k + 1] = e[1] * a + e[5] * b + e[9] * c;
      n[k + 2] = e[2] * a + e[6] * b + e[10] * c;
    }
    made.dirty = true;
  };
  made.settle = () => {
    if (!made.dirty || !made.mesh) return;
    const g = made.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
    made.dirty = false;
  };
  return made;
}

///////////////
// Soft shapes
///////////////

// Loose triangles laid into a heap where `matrix` puts them. They carry no uvs of their own: what is
// worn takes its grain by projection, and what is mapped in metres is mapped when its mesh is made.
const PUT = new THREE.Matrix4();
function lay(into, geometry, matrix) {
  geometry.applyMatrix4(matrix);
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
  geometry.dispose();
}
// A box about [x, y, z] whose edges and corners are rolled to `radius`, as moulded or padded parts are.
const soft = (into, w, h, d, x, y, z, radius, steps = 2) => lay(into, roundedBox(w, h, d, radius, steps), PUT.makeTranslation(x, y, z));
// A stuffed bag in the same box: full in the middle, rounded off toward every edge.
function sack(into, w, h, d, x, y, z, full = 0.42, round = 20) {
  const ball = new THREE.SphereGeometry(1, round, Math.round(round * 0.7)).toNonIndexed();
  const p = ball.attributes.position;
  const out = (v, half) => Math.sign(v) * Math.abs(v) ** full * half;
  for (let i = 0; i < p.count; i += 1) p.setXYZ(i, out(p.getX(i), w / 2), out(p.getY(i), h / 2), out(p.getZ(i), d / 2));
  lay(into, smoothed(ball, 1.3), PUT.makeTranslation(x, y, z));
}

// A closed line round a hole or an axis, as points [u, v] with the way out from its middle at each: a
// circle of no radius (the profile gives it), or a rectangle with its corners rounded to `r`.
const around = (n) => Array.from({ length: n }, (_, i) => ({ at: [0, 0], out: [Math.cos((2 * PI * i) / n), Math.sin((2 * PI * i) / n)] }));
const roundRect = (u, v, hw, hh, r, n = 6) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], q) => Array.from({ length: n + 1 }, (_, i) => {
  const t = (PI / 2) * (q + i / n);
  return { at: [u + a * (hw - r) + r * Math.cos(t), v + b * (hh - r) + r * Math.sin(t)], out: [Math.cos(t), Math.sin(t)] };
}));
const pointsOf = (loop, grow = 0) => loop.map(({ at, out }) => [at[0] + out[0] * grow, at[1] + out[1] * grow]);
// A moulding run round such a line: `profile` lists [height, how far out], from its outer foot over
// the top to its inner one, and `place` puts [u, v, height] in the room. Its curves shade smooth.
function moulding(into, loop, profile, place, crease = 0.75) {
  const position = [];
  const from = place(0, 0, 0);
  const at = ({ at: p, out }, [t, off]) => place(p[0] + out[0] * off, p[1] + out[1] * off, t);
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length];
    for (let k = 0; k < profile.length - 1; k += 1) {
      const [lo, hi] = [profile[k], profile[k + 1]];
      const facing = sub(place((a.out[0] + b.out[0]) * (hi[0] - lo[0]), (a.out[1] + b.out[1]) * (hi[0] - lo[0]), 2 * (lo[1] - hi[1])), from);
      const [p, q, r, s] = [at(a, lo), at(b, lo), at(b, hi), at(a, hi)];
      for (const tri of [[p, q, r], [p, r, s]]) {
        const n = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]));
        if (Math.hypot(...n) < 1e-10) continue;
        const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
        position.push(...(flip ? [tri[0], tri[2], tri[1]] : tri).flat());
      }
    }
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  lay(into, smoothed(geometry, crease), PUT.identity());
}
// A turned part on the axis from `a` toward `b`: `profile` lists [metres along, radius].
function turned(into, a, b, profile, n = 20, crease = 0.75) {
  const axis = unit(sub(b, a));
  const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(axis, u);
  moulding(into, around(n), profile, (p, q, t) => [0, 1, 2].map((d) => a[d] + u[d] * p + v[d] * q + axis[d] * t), crease);
}
// A closed drum, knob or bottle from a to b, its two ends rolled over.
function drum(into, a, b, radius, roll = radius * 0.4, n = 18) {
  const long = Math.hypot(...sub(b, a));
  const e = Math.min(roll, long / 2);
  const turnAt = (t) => [e * (1 - Math.cos(t)), radius - e * (1 - Math.sin(t))];
  const near = [0, PI / 4, PI / 2].map(turnAt);
  turned(into, a, b, [[0, 0], ...near, ...near.slice().reverse().map(([t, r]) => [long - t, r]), [long, 0]], n);
}

// A foot or flange: a low disc where a tube or a rail is bolted down, standing toward b.
const flange = (into, a, b, radius, high = 0.01) => turned(into, a, b, [[0, radius], [high * 0.6, radius], [high, radius - high * 0.6], [high, 0]], 16);

// A tube drawn through a run of points and bent, not cut, at each: one skin, `bend` metres of it
// either side of a corner taken up by the curve.
function tube(into, points, radius, sides = 12, bend = 0.03) {
  const path = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, p, b] = [points[i - 1], points[i], points[i + 1]];
    const back = sub(a, p);
    const on = sub(b, p);
    const reach = (way) => Math.min(bend, Math.hypot(...way) * 0.48) / Math.hypot(...way);
    const [s, e] = [reach(back), reach(on)];
    for (let k = 0; k <= 3; k += 1) {
      const t = k / 3;
      path.push([0, 1, 2].map((d) => p[d] + back[d] * s * (1 - t) ** 2 + on[d] * e * t ** 2));
    }
  }
  path.push(points[points.length - 1]);
  let side = null;
  const rings = path.map((at, i) => {
    const axis = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const was = side ?? (Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    const lean = was[0] * axis[0] + was[1] * axis[1] + was[2] * axis[2];
    side = unit(was.map((v, d) => v - axis[d] * lean));
    const up = cross(axis, side);
    return Array.from({ length: sides + 1 }, (_, k) => {
      const t = (2 * PI * k) / sides;
      const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
      return { at: at.map((v, d) => v + out[d] * radius), out };
    });
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const four = [rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]];
      quad(into, four.map((c) => c.at), [0, 1, 2].map((d) => four[0].out[d] + four[2].out[d]), undefined, four.map((c) => c.out));
    }
  }
}

// A strap along a run of points, `half` its width to either side along `across`, its face toward
// `facing`: its edges' normals lean outward, so webbing reads as thick and rolled, not as a cut card.
function band(into, points, across, half, facing, lean = 0.55) {
  const row = points.map((at, i) => {
    const axis = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]));
    const n = unit(cross(axis, across));
    const out = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0 ? n.map((v) => -v) : n;
    return [-1, 1].map((e) => ({ at: at.map((v, d) => v + across[d] * half * e), n: unit(out.map((v, d) => v + across[d] * lean * e)) }));
  });
  for (let i = 0; i < row.length - 1; i += 1) {
    const four = [row[i][0], row[i + 1][0], row[i + 1][1], row[i][1]];
    quad(into, four.map((c) => c.at), facing, undefined, four.map((c) => c.n));
  }
}
// A seat's webbing: broad straps woven over and under each other, slung between its tubes and
// sagging `sag` in the middle. `place` puts [u, v, height] in the room, u across `wide` and v along
// `long`; `n` straps run along and `m` across.
function weave(into, place, wide, long, n, m, sag) {
  const from = place(0, 0, 0);
  const way = (u, v, t) => unit(sub(place(u, v, t), from));
  const slung = (u, v) => -sag * Math.sin(PI * clamp(u / wide + 0.5)) * Math.sin(PI * clamp(v / long));
  const lift = 0.0028;
  const uAt = (i) => wide * ((i + 0.5) / n - 0.5);
  const vAt = (j) => (long * (j + 0.5)) / m;
  const facing = way(0, 0, 1);
  for (let i = 0; i < n; i += 1) {
    const run = [];
    for (let k = 0; k <= m * 2; k += 1) {
      const v = (long * k) / (m * 2);
      const over = k % 2 ? ((i + (k - 1) / 2) % 2 ? lift : -lift) : 0;
      run.push(place(uAt(i), v, slung(uAt(i), v) + over));
    }
    band(into, run, way(1, 0, 0), (wide / n) * 0.44, facing, 0.34);
  }
  for (let j = 0; j < m; j += 1) {
    const run = [];
    for (let k = 0; k <= n * 2; k += 1) {
      const u = wide * (k / (n * 2) - 0.5);
      const over = k % 2 ? (((k - 1) / 2 + j) % 2 ? -lift : lift) : 0;
      run.push(place(u, vAt(j), slung(u, vAt(j)) + over));
    }
    band(into, run, way(0, 1, 0), (long / m) * 0.44, facing, 0.34);
  }
}

// A sheet with an outline and holes given as points [z, y], `thick` through from `x0` outward on
// `side`, its edges and the holes' rolled over: a door's leaf.
function slab(into, side, x0, thick, outline, holes, roll = 0.008) {
  const line = (points) => points.map(([z, y]) => new THREE.Vector2(z, y));
  const shape = new THREE.Shape(line(outline));
  for (const hole of holes) shape.holes.push(new THREE.Path(line(hole)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick - roll * 2, bevelThickness: roll, bevelSize: roll, bevelOffset: -roll, bevelSegments: 3 });
  geometry.translate(0, 0, roll);
  const x = Math.max(side * x0, side * (x0 + thick));
  lay(into, smoothed(geometry), new THREE.Matrix4().set(0, 0, -1, x, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
}

///////////////
// Lettering
///////////////

// Words in the ship's narrow capitals centred on [x, y], shrunk until they fit `wide` pixels.
function letters(pen, words, x, y, wide, size, ink = COLOURS.stencil, weight = 700) {
  let px = size;
  pen.font = `${weight} ${px}px ${FACE}`;
  const width = pen.measureText(words).width;
  if (width > wide) {
    px = Math.max(4, Math.floor((px * wide) / width));
    pen.font = `${weight} ${px}px ${FACE}`;
  }
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}
// A plate: a fill, a darker edge, a screw in each corner.
function plateFace(pen, w, h, base, edge = 'rgba(10, 12, 10, 0.55)', screws = true) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = Math.max(2, Math.min(w, h) * 0.04);
  pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  if (!screws) return;
  const r = Math.max(2, Math.min(w, h) * 0.035);
  for (const [x, y] of [[r * 2.4, r * 2.4], [w - r * 2.4, r * 2.4], [r * 2.4, h - r * 2.4], [w - r * 2.4, h - r * 2.4]]) {
    pen.fillStyle = 'rgba(200, 204, 196, 0.7)';
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * PI);
    pen.fill();
    pen.strokeStyle = 'rgba(20, 22, 20, 0.8)';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(x - r * 0.7, y);
    pen.lineTo(x + r * 0.7, y);
    pen.stroke();
  }
}
// Worn paint: specks cut out of what is drawn.
function wear(pen, w, h, count, seed) {
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < count; i += 1) pen.fillRect(w * hash(seed + i * 1.31), h * hash(seed + i * 2.77), 1 + 4 * hash(seed + i * 0.57), 1 + 2 * hash(seed + i * 5.13));
  pen.globalCompositeOperation = 'source-over';
}
// Grime: smudges about the lower part of a face.
function grimeSpots(pen, w, h, seed) {
  for (let i = 0; i < 10; i += 1) {
    const [x, y, r] = [w * hash(seed + i * 3.1), h * (0.5 + 0.5 * hash(seed + i * 4.3)), w * (0.04 + 0.08 * hash(seed + i * 6.7))];
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, 'rgba(24, 26, 20, 0.22)');
    stain.addColorStop(1, 'rgba(24, 26, 20, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
// A stencil on bare wall: the words alone, worn.
const stencilled = (words, size, ink = COLOURS.stencil, seed = 1) => (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  letters(pen, words, w / 2, h / 2, w * 0.94, size, ink, 800);
  wear(pen, w, h, Math.round((w * h) / 400), seed);
};

// The breaker panel's buttons, in pixels of its face (1000 a metre): 5 rows of 8, a word under each.
const BREAKER = { cols: 8, rows: 5, x0: 46, dx: 72.5, y0: 104, dy: 82, ppm: 1000 };
const BREAKER_WORDS = ['DC BUS 1', 'DC BUS 2', 'AC BUS 1', 'AC BUS 2', 'CABIN LTS', 'NIGHT LTS', 'JUMP LTS', 'FLOODS', 'HOIST', 'HOIST CTL', 'RAMP', 'RAMP IND', 'CREW DOOR', 'JUMP DOOR', 'ICS 1', 'ICS 2', 'AVIONICS', 'AV FAN', 'NAV 1', 'NAV 2', 'BEACON', 'PODS L', 'PODS R', 'GEAR', 'HEAT 1', 'HEAT 2', 'VENT', 'O2', 'LITTER', 'OUTLET', 'SPARE', 'SPARE', 'FIRE DET', 'SMOKE', 'EMER LTS', 'EXIT LTS', 'BATT', 'EXT PWR', 'APU', 'SPARE'];
const POPPED = new Set([9, 26]);   // breakers left pulled out

// Every placard, stencil and panel face in the bay, drawn once on one sheet: [name, width px,
// height px, draw], each drawn in the proportions it is laid at.
const PLACARDS = [
  ['flightdeck', 1000, 92, (pen, w, h) => {
    plateFace(pen, w, h, '#1B1F1D', '#3C423E', false);
    pen.fillStyle = COLOURS.yellow;
    pen.fillRect(0, h - 8, w, 8);
    letters(pen, 'FLIGHT DECK', w / 2, h * 0.45, w * 0.8, 70, '#EFEBDC', 800);
    for (const x of [30, w - 30]) {
      pen.fillStyle = '#9EA39C';
      pen.beginPath();
      pen.arc(x, h * 0.45, 7, 0, 2 * PI);
      pen.fill();
    }
  }],
  ['av04', 640, 260, stencilled('AV-04', 210, '#DAD5C4', 7)],
  ['fs', 360, 70, stencilled('FS 360.00', 52, '#E6E2D2', 11)],
  ['breakers', 600, 500, (pen, w, h) => {
    plateFace(pen, w, h, '#2A2E2C', '#141615');
    pen.fillStyle = '#161918';
    pen.fillRect(10, 10, w - 20, 54);
    letters(pen, 'CIRCUIT BREAKERS - CABIN', w / 2, 38, w * 0.86, 34, '#EDE9DA', 800);
    for (let r = 0; r < BREAKER.rows; r += 1) {
      for (let c = 0; c < BREAKER.cols; c += 1) {
        const [x, y] = [BREAKER.x0 + c * BREAKER.dx, BREAKER.y0 + r * BREAKER.dy];
        pen.fillStyle = '#121413';
        pen.beginPath();
        pen.arc(x, y, 19, 0, 2 * PI);
        pen.fill();
        pen.strokeStyle = '#8D928B';
        pen.lineWidth = 3;
        pen.stroke();
        letters(pen, BREAKER_WORDS[r * BREAKER.cols + c], x, y + 32, BREAKER.dx - 6, 15, '#D8D4C6', 600);
      }
    }
  }],
  ['intercom', 160, 200, (pen, w, h) => {
    plateFace(pen, w, h, '#2B2F2F', '#151716');
    letters(pen, 'ICS', w / 2, 24, w * 0.6, 26, '#EDE9DA', 800);
    pen.strokeStyle = '#B8BCB2';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(w / 2, 82, 30, 0.75 * PI, 2.25 * PI);
    pen.stroke();
    letters(pen, 'VOL', w / 2, 126, w * 0.5, 16, '#D8D4C6', 600);
    pen.fillStyle = '#8C2A20';
    pen.fillRect(24, 146, 50, 30);
    pen.fillStyle = '#1F3A26';
    pen.fillRect(86, 146, 50, 30);
    letters(pen, 'CALL', 49, 190, 56, 14, '#D8D4C6', 600);
    letters(pen, 'HOT MIC', 111, 190, 60, 14, '#D8D4C6', 600);
  }],
  ['lights', 320, 150, (pen, w, h) => {
    plateFace(pen, w, h, '#2B2F2F', '#151716');
    letters(pen, 'CABIN LIGHTS', w / 2, 26, w * 0.86, 28, '#EDE9DA', 800);
    pen.fillStyle = '#121413';
    pen.fillRect(w / 2 - 14, 52, 28, 70);
    letters(pen, 'WHITE', w * 0.24, 66, w * 0.34, 24, '#EFEBDC', 700);
    letters(pen, 'RED', w * 0.24, 112, w * 0.34, 24, '#FF6B55', 700);
    letters(pen, 'DAY', w * 0.76, 66, w * 0.34, 20, '#D8D4C6', 600);
    letters(pen, 'NIGHT', w * 0.76, 112, w * 0.34, 20, '#D8D4C6', 600);
  }],
  ['avionics', 500, 60, stencilled('AVIONICS BAY - KEEP CLEAR', 40, '#E6E2D2', 13)],
  ['nosegear', 330, 600, (pen, w, h) => {
    plateFace(pen, w, h, '#666E62', '#2C302B', false);
    pen.strokeStyle = 'rgba(20, 22, 18, 0.5)';
    pen.lineWidth = 3;
    pen.strokeRect(22, 22, w - 44, h - 44);
    pen.fillStyle = COLOURS.red;
    pen.fillRect(40, 60, w - 80, 70);
    letters(pen, 'NOSE GEAR', w / 2, 95, w - 100, 44, '#F2EEE0', 800);
    letters(pen, 'ACCESS', w / 2, 170, w - 100, 40, '#1E201C', 800);
    letters(pen, 'NO STEP', w / 2, h - 90, w - 100, 34, '#1E201C', 800);
    letters(pen, 'TURN 1/4 TO OPEN', w / 2, h - 50, w - 80, 22, '#1E201C', 700);
    grimeSpots(pen, w, h, 9);
  }],
  ['fireext', 180, 110, (pen, w, h) => {
    plateFace(pen, w, h, COLOURS.red, '#5A120E', false);
    letters(pen, 'FIRE', w / 2, 30, w * 0.8, 34, '#FFF6EC', 800);
    letters(pen, 'EXTINGUISHER', w / 2, 64, w * 0.86, 22, '#FFF6EC', 700);
    pen.fillStyle = '#FFF6EC';
    pen.beginPath();
    pen.moveTo(w / 2 - 12, 82);
    pen.lineTo(w / 2 + 12, 82);
    pen.lineTo(w / 2, 102);
    pen.fill();
  }],
  ['crewdoor', 520, 80, stencilled('CREW DOOR', 62, '#E6E2D2', 17)],
  ['jumpdoor', 520, 80, stencilled('JUMP DOOR', 62, '#E6E2D2', 19)],
  ['crewleaf', 240, 130, (pen, w, h) => {
    plateFace(pen, w, h, COLOURS.yellow, '#5A430A');
    letters(pen, 'TO OPEN', w / 2, 30, w * 0.8, 28, '#151512', 800);
    letters(pen, 'LIFT HANDLE', w / 2, 66, w * 0.84, 24, '#151512', 700);
    letters(pen, 'SLIDE AFT', w / 2, 100, w * 0.84, 24, '#151512', 700);
  }],
  ['jumpleaf', 240, 130, (pen, w, h) => {
    plateFace(pen, w, h, COLOURS.yellow, '#5A430A');
    letters(pen, 'TO OPEN', w / 2, 30, w * 0.8, 28, '#151512', 800);
    letters(pen, 'LIFT HANDLE', w / 2, 66, w * 0.84, 24, '#151512', 700);
    letters(pen, 'SLIDE FWD', w / 2, 100, w * 0.84, 24, '#151512', 700);
  }],
  ['emer', 300, 72, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = '#C42A1E';
    pen.beginPath();
    pen.moveTo(8, h / 2);
    pen.lineTo(40, 10);
    pen.lineTo(40, h - 10);
    pen.fill();
    letters(pen, 'EMER EXIT', w * 0.58, h / 2, w * 0.68, 48, '#C42A1E', 800);
  }],
  ['nosmoking', 200, 200, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = '#F2F0E8';
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.47, 0, 2 * PI);
    pen.fill();
    pen.fillStyle = '#1E1E1C';
    pen.fillRect(w * 0.22, h * 0.46, w * 0.46, h * 0.1);
    pen.fillStyle = '#D0662A';
    pen.fillRect(w * 0.68, h * 0.46, w * 0.08, h * 0.1);
    pen.strokeStyle = '#C42A1E';
    pen.lineWidth = w * 0.09;
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.41, 0, 2 * PI);
    pen.moveTo(w * 0.21, h * 0.21);
    pen.lineTo(w * 0.79, h * 0.79);
    pen.stroke();
  }],
  ...Array.from({ length: SEATS.port.count + SEATS.starboard.count }, (_, i) => [`seat-${i + 1}`, 80, 56, (pen, w, h) => {
    plateFace(pen, w, h, '#141615', '#3A3F3B', false);
    letters(pen, String(i + 1), w / 2, h / 2 + 2, w * 0.8, 40, '#F2EEE0', 800);
  }]),
  ...[['SURVIVAL KIT', '#C9661F'], ['FIRST AID', '#B0261E'], ['LIFE VESTS', COLOURS.yellow], ['CREW GEAR', '#5E6438']].map(([words, band], i) => [`locker-${i}`, 215, 450, (pen, w, h) => {
    plateFace(pen, w, h, '#626C5E', '#2E332C', false);
    const tone = pen.createLinearGradient(0, 0, 0, h);
    tone.addColorStop(0, 'rgba(255, 255, 250, 0.06)');
    tone.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
    pen.fillStyle = tone;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 6; k += 1) {
      pen.fillStyle = '#1A1D1A';
      pen.fillRect(w * 0.2, 26 + k * 16, w * 0.6, 7);
      pen.fillStyle = 'rgba(220, 224, 214, 0.25)';
      pen.fillRect(w * 0.2, 33 + k * 16, w * 0.6, 2);
    }
    pen.fillStyle = '#E8E4D6';
    pen.fillRect(w * 0.1, 140, w * 0.8, 60);
    pen.fillStyle = band;
    pen.fillRect(w * 0.1, 140, w * 0.8, 10);
    letters(pen, words, w / 2, 178, w * 0.74, 30, '#151512', 800);
    if (words === 'FIRST AID') {
      pen.fillStyle = '#F2F0E8';
      pen.fillRect(w / 2 - 34, 222, 68, 68);
      pen.fillStyle = '#B0261E';
      pen.fillRect(w / 2 - 9, 228, 18, 56);
      pen.fillRect(w / 2 - 28, 247, 56, 18);
    }
    grimeSpots(pen, w, h, 21 + i);
  }]),
  ['hoist', 300, 70, (pen, w, h) => {
    plateFace(pen, w, h, '#1D1F1C', '#555A52', false);
    letters(pen, 'HOIST  SWL 1000 KG', w / 2, h / 2, w * 0.9, 40, COLOURS.yellow, 800);
  }],
  ['pendant', 90, 230, (pen, w, h) => {
    plateFace(pen, w, h, '#202321', '#0E100F', false);
    const buttons = [['FWD', '#3C3F3A'], ['AFT', '#3C3F3A'], ['UP', '#3C3F3A'], ['DN', '#3C3F3A'], ['STOP', '#B0261E']];
    buttons.forEach(([words, ink], k) => {
      const y = 28 + k * 42;
      pen.fillStyle = ink;
      pen.beginPath();
      pen.arc(w / 2, y, 14, 0, 2 * PI);
      pen.fill();
      pen.strokeStyle = '#9EA39C';
      pen.lineWidth = 2;
      pen.stroke();
      letters(pen, words, w / 2, y + 22, w * 0.9, 13, '#E6E2D2', 700);
    });
  }],
  ['stowage', 420, 400, (pen, w, h) => {
    plateFace(pen, w, h, '#5A6356', '#2A2F28', false);
    pen.strokeStyle = 'rgba(16, 18, 15, 0.8)';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(w / 2, 12);
    pen.lineTo(w / 2, h - 12);
    pen.stroke();
    for (const x of [w * 0.25, w * 0.75]) {
      pen.fillStyle = '#E8E4D6';
      pen.fillRect(x - 70, 70, 140, 50);
      letters(pen, 'STOWAGE', x, 96, 124, 30, '#151512', 800);
    }
    letters(pen, 'MAX 50 KG', w / 2, h - 46, w * 0.5, 26, '#E6E2D2', 700);
    grimeSpots(pen, w, h, 31);
  }],
  ['foldseat', 330, 60, stencilled('CREW SEAT', 42, '#E6E2D2', 23)],
  ['anchor', 420, 56, stencilled('ANCHOR CABLE  5000 LB', 38, '#E6E2D2', 29)],
  ['staircaution', 520, 60, stencilled('CAUTION  WATCH YOUR STEP', 42, COLOURS.yellow, 37)],
];

// The sheet: every placard packed in rows on one canvas, each clipped to its cell, drawn once and
// shared by every build.
const SHEET = [2048, 2048];
let sheet = null;
function lettering() {
  if (sheet) return sheet;
  const cells = {};
  let [x, y, row] = [0, 0, 0];
  for (const [name, w, h, draw] of PLACARDS) {
    if (x + w > SHEET[0]) [x, y, row] = [0, y + row + 4, 0];
    cells[name] = { x, y, w, h, draw };
    x += w + 4;
    row = Math.max(row, h);
  }
  const map = canvasTex(SHEET[0], SHEET[1], (pen) => {
    pen.clearRect(0, 0, SHEET[0], SHEET[1]);
    for (const cell of Object.values(cells)) {
      pen.save();
      pen.translate(cell.x, cell.y);
      pen.beginPath();
      pen.rect(0, 0, cell.w, cell.h);
      pen.clip();
      cell.draw(pen, cell.w, cell.h);
      pen.restore();
    }
  });
  const material = std('#FFFFFF', { rough: 0.72, metal: 0.08, flat: false });
  material.map = map;
  material.alphaTest = 0.5;
  grain(material, { ship: 'anvil', room: 'room', ahead: 0, scale: 1.2, grime: 0.35, chips: 0.002, relief: 0.15, spread: 0.2, dirt: '#24231C', mirror: 0.1, set: 'plastic', setScale: 0.5, setStrength: [0.8, 2, 1.2] });
  sheet = { cells, material, height: y + row };
  return sheet;
}

// A placard of the sheet, `w` by `h` metres about `c`, its face toward `n` (level).
function placard(into, name, c, w, h, n, back = null) {
  // Given a heap to back it, the card is let into a moulded plate a little larger than itself.
  if (back) {
    const [bx, bz] = [c[0] - n[0] * 0.0055, c[2] - n[2] * 0.0055];
    if (Math.abs(n[0]) > 0.5) cube(back, 0.01, h + 0.014, w + 0.014, bx, c[1], bz);
    else cube(back, w + 0.014, h + 0.014, 0.01, bx, c[1], bz);
  }
  const cell = lettering().cells[name];
  const right = [n[2], 0, -n[0]];
  const at = (a, b) => [c[0] + right[0] * a * w / 2, c[1] + b * h / 2, c[2] + right[2] * a * w / 2];
  const [u0, u1] = [cell.x / SHEET[0], (cell.x + cell.w) / SHEET[0]];
  const [v1, v0] = [1 - cell.y / SHEET[1], 1 - (cell.y + cell.h) / SHEET[1]];
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

///////////////
// Walls
///////////////

// A wall of the flank from an outline and holes as points [z, y], laid on the lining's flank and
// facing in from `side`.
function flankWall(into, side, outline, holes = []) {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([z, y]) => new THREE.Vector2(z, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [side * flankX(p.getX(k), p.getY(k)), p.getY(k), p.getX(k)]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[0] * -side >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(-side, 0, 0);
      into.uv.push(tri[k][2], tri[k][1]);
    }
  }
  geometry.dispose();
}

// The lower facet, keel up to `top` (the chine unless given), on one side from z0 to z1, and the
// kick strip under it.
function lowerFacet(into, side, z0, z1, top = null) {
  const edge = (z) => {
    const r = ringAt(z);
    const y = top ?? r[1][1];
    return [[side * r[0][0], r[0][1], z], [side * lowerX(z, y), y, z]];
  };
  const [a, b] = [edge(z0), edge(z1)];
  quad(into, [a[0], b[0], b[1], a[1]], [-side, 0.32, 0]);
  const x = a[0][0];
  quad(into, [[x, 0, z0], [x, 0, z1], [x, a[0][1] + 0.01, z1], [x, a[0][1] + 0.01, z0]], [-side, 0, 0]);
}

// Quilted insulation over the upper facets and the roof between two ribs: blankets that swell
// toward the bay between their stitched edges, flush with the flank at the shoulder.
const blanketSteps = (z0, z1) => Math.max(2, Math.round((z1 - z0) / 0.2));
function blanket(into, z0, z1, swell = 0.05) {
  const steps = blanketSteps(z0, z1);
  const rows = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const z = lerp(z0, z1, u);
    const cut = section(z, { inset: LINE, low: shoulderAt(z) - 0.01, split: 2 });
    const last = cut.points.length - 1;
    const along = Math.sin(PI * u);
    const slope = (PI * Math.cos(PI * u)) / (z1 - z0);
    rows.push(cut.points.map(([x, y], k) => {
      const inward = unit([-x, cut.middle - y, 0]);
      const b = k === 0 || k === last ? 0 : swell * (k % 2 ? 1 : 0.4);
      return { at: [x + inward[0] * b * along, y + inward[1] * b * along, z], normal: unit([inward[0], inward[1], -b * slope]) };
    }));
  }
  for (let i = 0; i < steps; i += 1) {
    const n = Math.min(rows[i].length, rows[i + 1].length);
    for (let k = 0; k < n - 1; k += 1) {
      const corner = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]];
      const facing = unit(corner.reduce((sum, c) => sum.map((v, d) => v + c.normal[d]), [0, 0, 0]));
      quad(into, corner.map((c) => c.at), facing, undefined, corner.map((c) => c.normal));
    }
  }
}

// A rib round the inside of the hull at z, standing `deep` in from the lining: on each side from
// `lows[side]` up (above a door's head where one is cut through it), and across the roof.
function ribAt(into, z, lows = {}, deep = 0.08, wide = 0.1) {
  const outer = ringAt(z);
  const inner = ringAt(z, LINE + deep);
  const middle = (outer[0][1] + outer[3][1]) / 2;
  for (let k = 0; k < 7; k += 1) {
    const side = k < 3 ? 1 : k > 3 ? -1 : 0;
    const low = side ? lows[side] ?? -1 : -1;
    let [o0, o1, i0, i1] = [outer[k], outer[k + 1], inner[k], inner[k + 1]];
    if (Math.max(o0[1], o1[1]) <= low) continue;
    const lift = (a, b) => (a[1] >= low ? a : [lerp(a[0], b[0], (low - a[1]) / (b[1] - a[1])), low]);
    [o0, o1] = [lift(o0, o1), lift(o1, o0)];
    [i0, i1] = [lift(i0, i1), lift(i1, i0)];
    // Its two inner edges rolled over: a face between them, and two narrow ones along each.
    const roll = 0.016;
    const [mx, my] = [(i0[0] + i1[0]) / 2, (i0[1] + i1[1]) / 2];
    const flat = unit([-(i1[1] - i0[1]), i1[0] - i0[0], 0]);
    const inward = flat[0] * -mx + flat[1] * (middle - my) >= 0 ? flat : flat.map((v) => -v);
    const at = (o, i, down) => [lerp(i[0], o[0], down / deep), lerp(i[1], o[1], down / deep)];
    const edge = [0, PI / 4, PI / 2].map((t) => ({ down: roll * (1 - Math.sin(t)), out: wide / 2 - roll * (1 - Math.cos(t)), n: [inward[0] * Math.sin(t), inward[1] * Math.sin(t), Math.cos(t)] }));
    for (const way of [-1, 1]) {
      const rows = [{ down: deep, out: wide / 2, n: [0, 0, 1] }, ...edge].map(({ down, out, n }) => ({ points: [[...at(o0, i0, down), z + way * out], [...at(o1, i1, down), z + way * out]], n: [n[0], n[1], way * n[2]] }));
      for (let e = 0; e < rows.length - 1; e += 1) {
        const [a, b] = [rows[e], rows[e + 1]];
        quad(into, [a.points[0], a.points[1], b.points[1], b.points[0]], a.n.map((v, d) => v + b.n[d]), undefined, [a.n, a.n, b.n, b.n]);
      }
    }
    quad(into, [[...i0, z - wide / 2 + roll], [...i1, z - wide / 2 + roll], [...i1, z + wide / 2 - roll], [...i0, z + wide / 2 - roll]], inward);
  }
}

// A window's surround, turned or moulded in one piece round `loop` (points [z, y]): a rolled bezel
// `wide` across standing off the wall, bolted down, the well running from it through the hull's
// thickness to the pane, and a rubber seal round the glass.
function surround(h, side, loop, wall, wide, bolts) {
  const place = (z, y, t) => [side * (wall - t), y, z];
  const deep = SKIN - 0.02 - wall;
  const roll = [[0, wide], [0.007, wide], [0.013, wide - 0.004], [0.016, wide - 0.011], [0.016, 0.014], [0.0135, 0.006], [0.007, 0.001], [-0.004, 0]];
  moulding(h.frame, loop, [...roll, [-deep, 0]], place);
  moulding(h.shield, loop, [[-deep + 0.002, 0.002], [-deep + 0.014, -0.001], [-deep + 0.017, -0.007], [-deep + 0.012, -0.013], [-deep, -0.014]], place);
  for (const [z, y] of bolts) turned(h.tube, place(z, y, 0.0155), place(z, y, 1), [[0, 0.0095], [0.002, 0.0095], [0.0048, 0.0068], [0.006, 0.003], [0.0062, 0]], 10);
}
// A window on the world outside (world/outside.js), its face toward the bay.
function pane(parent, name, points, facing) {
  const into = bin();
  quad(into, points, facing);
  const made = mesh(parent, into, basic('#9FB4C0', { opacity: 0.2 }), name);
  made.userData.outside = 'window';
  return made;
}

///////////////
// The troop bay: walls, overhead, floor, seats, windows, the bulkhead
///////////////

function walls(h) {
  const doors = Object.values(DOORS);
  // The flank's top edge has the blankets' own stations, so the two meet along the shoulder.
  const stations = [AFT, ...RIBS, FORE];
  const tops = stations.slice(0, -1).flatMap((z, i) => {
    const steps = blanketSteps(z, stations[i + 1]);
    return Array.from({ length: steps }, (_, k) => lerp(z, stations[i + 1], k / steps));
  });
  tops.push(FORE);
  for (const side of [1, -1]) {
    // The flank, chine to shoulder, cut round the side door and the windows on this side.
    const door = doors.find((entry) => entry.side === side);
    const bottom = [[AFT, 0.42], [door.z[0], 0.42], [door.z[0], door.high], [door.z[1], door.high], [door.z[1], 0.42], [FORE, 0.42]];
    const outline = [...bottom, ...tops.slice().reverse().map((z) => [z, shoulderAt(z)])];
    const holes = FLANK.filter((w) => w.side === side).map((w) => pointsOf(windowLine(w), 0.012));
    flankWall(h.quilt, side, outline, holes);
    // The lower facet and the kick strip either side of the door (the door builds its own).
    for (const [z0, z1] of [[AFT, door.z[0]], [door.z[1], FORE]]) {
      const cuts = [z0, ...[0.9, 1.9].filter((z) => z > z0 && z < z1), z1];
      for (let i = 0; i < cuts.length - 1; i += 1) lowerFacet(h.wall, side, cuts[i], cuts[i + 1]);
    }
  }
  // The quilted blankets overhead, between the ribs, and the ribs over them.
  for (let i = 0; i < stations.length - 1; i += 1) blanket(h.quilt, stations[i], stations[i + 1]);
  for (const z of RIBS) {
    const lows = {};
    for (const door of doors) if (z > door.z[0] - 0.06 && z < door.z[1] + 0.06) lows[door.side] = door.high + 0.02;
    ribAt(h.rib, z, lows);
  }
  // Lacing across the flank's blankets, between the ribs, clear of doors and windows.
  for (const side of [1, -1]) {
    for (let i = 0; i < stations.length - 1; i += 1) {
      const [z0, z1] = [stations[i] + 0.06, stations[i + 1] - 0.06];
      if (z1 - z0 < 0.2) continue;
      for (const y of [1.4, 1.85]) {
        if (doors.some((door) => door.side === side && z1 > door.z[0] - 1.2 && z0 < door.z[1] + 1.2 && y < door.high + 0.05)) continue;
        if (side > 0 && y > 1.8 && z0 < 2.42 && z1 > 2.42) continue;  // the no-smoking sign (kitOnWalls)
        if (FLANK.some((w) => w.side === side && Math.abs(y - w.at[1]) < 0.32 && z1 > w.at[2] - 0.3 && z0 < w.at[2] + 0.3)) continue;
        band(h.strap, [0, 0.25, 0.5, 0.75, 1].map((k) => [side * (flankX(lerp(z0, z1, k), y) - 0.007 - 0.009 * Math.sin(PI * k)), y, lerp(z0, z1, k)]), [0, 1, 0], 0.011, [-side, 0, 0]);
      }
    }
  }
  // Pipe runs along each shoulder, clamped at the ribs; the static-line anchor cable lower down,
  // clear of the doors' tracks.
  for (const side of [1, -1]) {
    const run = (dx, dy, r, into) => {
      const points = [AFT + 0.02, 0.9, 1.9, FORE - 0.04].map((z) => [side * (upperX(z, shoulderAt(z) + dy) - dx), shoulderAt(z) + dy, z]);
      tube(into, points, r, 12, 0.1);
      for (const z of RIBS) {
        const y = shoulderAt(z) + dy;
        cube(h.stringer, 0.05, 0.03, 0.03, side * (upperX(z, y) - dx + 0.02), y, z + 0.07);
      }
    };
    run(0.07, 0.06, 0.018, h.duct);
    run(0.12, 0.13, 0.013, h.stringer);
    const [a0, a1, label] = side > 0 ? [-2.4, 1.8, -0.15] : [AFT + 0.4, -0.8, -2.7];
    rod(h.tube, [side * 1.47, 2.06, a0], [side * 1.47, 2.06, a1], 0.007, 6);
    for (const z of RIBS.filter((r) => r > a0 && r < a1)) cube(h.stringer, 0.06, 0.02, 0.025, side * 1.5, 2.06, z + 0.06);
    placard(h.labels, 'anchor', [side * (flankX(label, 2.15) - 0.012), 2.15, label], 0.42, 0.056, [-side, 0, 0]);
  }
}

// The spine down the ceiling: the hoist's rail on its hangers, a duct and a cable tray either
// side running up over the hump to the bulkhead, diffusers off the ducts.
function spine(h) {
  const roofLine = (z, drop) => roofAt(z) - drop;
  const along = [SPINE.z[0], 0.75, 1.15, 1.55, 1.95, FORE - 0.03];
  for (const side of [1, -1]) {
    tube(h.duct, along.map((z) => [side * DUCT_X, roofLine(z, 0.13), z]), 0.085, 28, 0.14);
    turned(h.duct, [side * DUCT_X, roofLine(along[0], 0.13), along[0] - 0.016], [side * DUCT_X, roofLine(along[0], 0.13), 9], [[0, 0], [0, 0.068], [0.005, 0.08], [0.017, 0.0855], [0.03, 0.0855]], 28);
    for (let z = SPINE.z[0] + 0.3; z < FORE - 0.2; z += 0.75) {
      turned(h.stringer, [side * DUCT_X, roofLine(z, 0.13), z - 0.03], [side * DUCT_X, roofLine(z, 0.13), z + 0.03], [[0, 0.084], [0.006, 0.095], [0.054, 0.095], [0.06, 0.084]], 28);
      rod(h.stringer, [side * DUCT_X, roofLine(z, 0.13) + 0.09, z], [side * DUCT_X, roofLine(z, 0), z], 0.012, 4);
    }
    for (const z of [-4.2, -2.1, -0.1]) {
      rod(h.duct, [side * (DUCT_X + 0.07), roofLine(z, 0.18), z], [side * (DUCT_X + 0.15), roofLine(z, 0.3), z], 0.045, 8);
      turned(h.shade, [side * (DUCT_X + 0.14), roofLine(z, 0.285), z], [side * (DUCT_X + 0.17), roofLine(z, 0.33), z], [[0, 0.046], [0.02, 0.058], [0.04, 0.063], [0.05, 0.062], [0.053, 0.058], [0.05, 0.053], [0.02, 0.035], [0.012, 0]], 20);
    }
    // The cable tray: its floor, two lips and the bundles in it.
    const tray = [...along.slice(0, -1), FORE - 0.07].map((z) => [side * 0.3, roofLine(z, 0.08), z]);
    for (let i = 0; i < tray.length - 1; i += 1) {
      const [a, b] = [tray[i], tray[i + 1]];
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const axis = unit(sub(b, a));
      const up = unit(cross(axis, [1, 0, 0]));
      const half = Math.hypot(...sub(b, a)) / 2;
      block(h.stringer, c, [[1, 0, 0], up, axis], [0.06, 0.004, half]);
      for (const dx of [-0.058, 0.058]) block(h.stringer, [c[0] + dx, c[1] + 0.02, c[2]], [[1, 0, 0], up, axis], [0.004, 0.022, half]);
      rod(h.red, [c[0] - 0.025, a[1] + 0.018, a[2]], [c[0] - 0.025, b[1] + 0.018, b[2]], 0.012, 5);
      rod(h.shield, [c[0] + 0.005, a[1] + 0.02, a[2]], [c[0] + 0.005, b[1] + 0.02, b[2]], 0.015, 5);
      rod(h.yellow, [c[0] + 0.035, a[1] + 0.016, a[2]], [c[0] + 0.035, b[1] + 0.016, b[2]], 0.01, 5);
    }
  }
  // The hoist's rail: an I-beam under the roof, hung every 0.75, stops at both ends.
  const [r0, r1] = HOIST.z;
  cube(h.frame, 0.09, 0.012, r1 - r0 + 0.1, 0, RAIL_Y, (r0 + r1) / 2);
  cube(h.frame, 0.012, 0.07, r1 - r0 + 0.1, 0, RAIL_Y + 0.04, (r0 + r1) / 2);
  cube(h.frame, 0.07, 0.01, r1 - r0 + 0.1, 0, RAIL_Y + 0.08, (r0 + r1) / 2);
  for (let z = r0; z <= r1 + 0.01; z += 0.75) {
    cube(h.frame, 0.03, roofAt(z) - RAIL_Y - 0.08, 0.03, 0, (roofAt(z) + RAIL_Y + 0.08) / 2, z);
    cube(h.frame, 0.16, 0.012, 0.06, 0, roofAt(z) - 0.006, z);
  }
  for (const z of [r0 - 0.04, r1 + 0.04]) soft(h.red, 0.1, 0.07, 0.03, 0, RAIL_Y - 0.03, z, 0.01);
}

// The strip lamps: under the spine two lenses either side of the hoist's rail at each of the first
// two lamps, a ceiling fitting over the stair at the third; each with its point light.
function lamps(zone, h) {
  const lens = bin();
  const lights = LAYOUT.bayLamps.map(([x, y, z], i) => {
    const light = new THREE.PointLight(LAMPS.bay, WHITE, 8, 1.4);
    light.position.set(x, y - (i < 2 ? 0.12 : 0.06), z);
    zone.add(light);
    if (i < 2) {
      for (const side of [1, -1]) {
        soft(h.shade, 0.12, 0.045, 0.7, side * LAMP_X, y + 0.025, z, 0.016);
        soft(lens, 0.085, 0.028, 0.62, side * LAMP_X, y - 0.001, z, 0.014);
        for (const dz of [-0.33, 0.33]) cube(h.shade, 0.02, roofAt(z) - y - 0.04, 0.02, side * LAMP_X, (roofAt(z) + y) / 2, z + dz);
      }
    } else {
      soft(h.shade, 0.22, 0.05, 0.6, x, roofAt(z) - 0.025, z, 0.016);
      soft(lens, 0.16, 0.036, 0.54, x, roofAt(z) - 0.052, z, 0.018);
    }
    return light;
  });
  const material = basic(LAMPS.bay);
  const made = mesh(zone, lens, material, 'anvil-bay-lamp-lenses');
  return { lights, material, lens: made, night: false, shown: false };
}

// The floor: plate, a roller strip either side of the aisle, two rows of tie-down cups down it,
// and a hazard edge at the stair's foot.
function floor(h) {
  plate(h.floor, [[-1.5, FLOOR_AFT], [1.5, FLOOR_AFT], [1.5, FORE], [-1.5, FORE]], 0);
  for (const side of [1, -1]) plate(h.floor, [[side * 1.4, AFT], [side * 1.5, AFT], [side * 1.5, FLOOR_AFT], [side * 1.4, FLOOR_AFT]], 0);
  const [z0, z1] = [FLOOR_AFT + 0.1, ST.foot - 0.12];
  for (const side of [1, -1]) {
    const x = side * 0.82;
    cube(h.roller, 0.17, 0.008, z1 - z0, x, 0.004, (z0 + z1) / 2);
    for (const dx of [-0.08, 0.08]) cube(h.stringer, 0.012, 0.03, z1 - z0, x + dx, 0.015, (z0 + z1) / 2);
    for (let z = z0 + 0.1; z < z1; z += 0.2) rod(h.tube, [x - 0.07, 0.02, z], [x + 0.07, 0.02, z], 0.014, 6);
  }
  for (const x of [-0.4, 0.4]) {
    for (let z = FLOOR_AFT + 0.3; z < ST.foot - 0.1; z += 0.5) {
      turned(h.tube, [x, 0, z], [x, 1, z], [[0, 0.069], [0.003, 0.066], [0.0045, 0.06], [0.0012, 0.05]], 24);
      turned(h.shield, [x, 0, z], [x, 1, z], [[0.0012, 0.05], [0.0012, 0]], 22);
      tube(h.tube, [[x - 0.03, 0.004, z - 0.02], [x - 0.026, 0.008, z + 0.022], [x + 0.026, 0.008, z + 0.022], [x + 0.03, 0.004, z - 0.02]], 0.006, 6, 0.02);
    }
  }
  hazardEdge(h.hazard, [-0.52, ST.foot - 0.06], [0.52, ST.foot - 0.06], 0.002, 0.08);
}

// A jump seat's pan, its webbing and lap belt, and its legs, as pieces built about the pan's hinge
// (the legs about the pan's front edge): `side` 1 for a port seat, its pan reaching to starboard.
// A padded pan (the fold-down seat) takes a cushion for its webbing and no belt.
function panPieces(p, side, depth, pad = null) {
  const s = side;
  const pan = p.tube.piece((into) => {
    // One tube, bent round the pan's two front corners.
    tube(into, [[0, 0, -0.213], [-s * depth, 0, -0.213], [-s * depth, 0, 0.213], [0, 0, 0.213]], 0.016, 12, 0.055);
    if (!pad) soft(into, 0.055, 0.014, 0.04, -s * 0.28, 0.008, 0, 0.005, 1);
  });
  const cloth = pad
    ? pad.piece((into) => soft(into, depth - 0.02, 0.066, 0.43, -s * depth / 2, 0.023, 0, 0.026, 3))
    : p.web.piece((into) => {
      weave(into, (u, v, t) => [-s * (0.01 + v), t, u], 0.39, depth - 0.02, 6, 6, 0.016);
      // The hem it is laced on by, round the front tube.
      tube(into, [[-s * depth, 0, -0.15], [-s * depth, 0, 0.15]], 0.0195, 12);
    });
  const belt = pad ? null : p.strap.piece((into) => {
    for (const dz of [-1, 1]) {
      const [a, b] = [[-s * 0.03, 0.008, dz * 0.19], [-s * 0.27, 0.004, dz * 0.022]];
      const run = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - 0.007 * Math.sin(PI * k), lerp(a[2], b[2], k)]);
      band(into, run, unit(cross(sub(b, a), [0, 1, 0])), 0.021, [0, 1, 0]);
    }
  });
  const legs = p.tube.piece((into) => {
    for (const dz of [-0.2, 0.2]) {
      rod(into, [0, 0, dz], [s * 0.05, -SEATS.pan + 0.012, dz], 0.014, 8);
      flange(into, [s * 0.05, -SEATS.pan, dz], [s * 0.05, 0, dz], 0.028, 0.012);
    }
  });
  return { pan, cloth, belt, legs };
}
const turn = new THREE.Matrix4();
const legTurn = new THREE.Matrix4();
const legPose = new THREE.Matrix4();
// A seat folded `f` of the way up (0 down, 1 up against the wall), its legs folding flat under it.
function poseSeat(p, seat, f) {
  const s = seat.side;
  const k = ease(f);
  turn.makeRotationZ(-s * (PI / 2) * k).setPosition(seat.hinge[0], seat.hinge[1], seat.hinge[2]);
  p.tube.pose(seat.pieces.pan, turn);
  (seat.pad ?? p.web).pose(seat.pieces.cloth, turn);
  if (seat.pieces.belt !== null) p.strap.pose(seat.pieces.belt, turn);
  legTurn.makeRotationZ(s * (PI / 2) * k).setPosition(-s * seat.depth, 0, 0);
  p.tube.pose(seat.pieces.legs, legPose.multiplyMatrices(turn, legTurn));
  seat.posed = f;
}

// The jump seats of one row: the frame on the wall (posts, the hinge rail, the top rail), the back
// webbing, the harness hung on each, its number; and each pan, posed.
function seatRow(h, p, row) {
  const s = row.side;
  const fore = Math.max(...row.z);
  const seats = [];
  for (let i = 0; i <= row.count; i += 1) {
    const z = fore - i * SEATS.pitch;
    rod(h.tube, [s * POST, 0, z], [s * POST, TOP, z], 0.017, 8);
    cube(h.stringer, 0.07, 0.012, 0.06, s * POST, 0.006, z);
  }
  const aft = fore - row.count * SEATS.pitch;
  rod(h.tube, [s * (HINGE + 0.012), SEATS.pan, fore], [s * (HINGE + 0.012), SEATS.pan, aft], 0.016, 8);
  drum(h.tube, [s * POST, TOP, fore + 0.024], [s * POST, TOP, aft - 0.024], 0.018, 0.012, 14);
  for (let i = 0; i < row.count; i += 1) {
    const z = fore - SEATS.pitch * (i + 0.5);
    const number = row.first + i;
    weave(h.strap, (u, v, t) => [s * (BACK - t), SEATS.pan + 0.03 + v, z + u], 0.445, TOP - SEATS.pan - 0.034, 6, 9, 0.012);
    // The harness: two shoulder straps over the top rail and down to the buckle, an adjuster on
    // each, and the round release they latch into.
    for (const dz of [-0.075, 0.075]) {
      const run = [[TOP + 0.021, 0.012], [TOP + 0.012, -0.012], [TOP - 0.04, -0.012], [1.1, -0.018], [1.0, -0.022], [0.93, -0.024], [0.87, -0.026]];
      band(h.strap, run.map(([y, out], k) => [s * (BACK + out), y, z + dz * (k < 4 ? 1 : 1 - (k - 3) * 0.2)]), [0, 0, 1], 0.022, [-s, 0.2, 0]);
      band(h.strap, [[0.86, -0.024], [0.76, -0.016], [0.65, -0.012], [0.52, -0.014]].map(([y, out], k) => [s * (BACK + out), y, z + dz * (0.4 + k * 0.35)]), [0, 0, 1], 0.022, [-s, 0, 0]);
      cube(h.tube, 0.012, 0.036, 0.056, s * (BACK - 0.022), 1.05, z + dz);
    }
    turned(h.tube, [s * (BACK - 0.02), 0.86, z], [0, 0.86, z], [[0, 0.034], [0.015, 0.034], [0.02, 0.031], [0.022, 0.026], [0.022, 0]], 24);
    turned(h.red, [s * (BACK - 0.042), 0.86, z], [0, 0.86, z], [[0, 0.013], [0.003, 0.012], [0.005, 0]], 14);
    placard(h.labels, `seat-${number}`, [s * (POST - 0.025), TOP + 0.05, z], 0.07, 0.049, [-s, 0, 0], h.shade);
    const sit = Math.abs(z - row.sit[1]) <= SEATS.pitch / 2 + 1e-6;
    const seat = { side: s, z, number, depth: DEPTH, hinge: [s * HINGE, SEATS.pan, z], sit, fold: row.folded(i) && !sit ? 1 : 0 };
    seat.target = seat.fold;
    seat.pieces = panPieces(p, s, DEPTH);
    seats.push(seat);
  }
  return seats;
}

// The windows in the flank (plan.js FLANK): the well through the hull's thickness, a bezel on the
// wall, the pane on the world outside; an emergency handle by the square one and the aft porthole.
function windows(zone, h) {
  const panes = {};
  for (const w of FLANK) {
    const s = w.side;
    const [, y, z] = w.at;
    const wall = flankX(z, y);
    // The pane is a square behind the well, whose corners the well hides.
    const [hw, hh] = w.r ? [w.r, w.r] : [w.w / 2, w.h / 2];
    const wide = w.r ? 0.07 : 0.06;
    const line = windowLine(w);
    const bolts = w.r
      ? Array.from({ length: 12 }, (_, i) => [z + (w.r + 0.041) * Math.cos((PI * (i + 0.5)) / 6), y + (w.r + 0.041) * Math.sin((PI * (i + 0.5)) / 6)])
      : [-1, 1].flatMap((e) => [[z + e * hw * 0.62, y + hh + 0.036], [z + e * hw * 0.62, y - hh - 0.036], [z + e * (hw + 0.036), y + hh * 0.62], [z + e * (hw + 0.036), y - hh * 0.62]]);
    surround(h, s, line, wall, wide, bolts);
    panes[w.id] = pane(zone, `anvil-window-${w.id}`, [[s * (SKIN - 0.025), y - hh, z - hw], [s * (SKIN - 0.025), y - hh, z + hw], [s * (SKIN - 0.025), y + hh, z + hw], [s * (SKIN - 0.025), y + hh, z - hw]], [-s, 0, 0]);
  }
  // Emergency handles: a yellow-and-black pull handle beside the square window and the aft
  // porthole, on the side away from the nearest rib, EMER EXIT over each.
  for (const [id, way] of [['starboard-aft', 1], ['port-aft', -1]]) {
    const w = FLANK.find((entry) => entry.id === id);
    if (!w) continue;
    const s = w.side;
    const [, y, z] = w.at;
    const at = z + way * ((w.r ?? w.w / 2) + 0.14);
    const x = flankX(at, y);
    cube(h.hazard, 0.02, 0.16, 0.05, s * (x - 0.01), y, at);
    tube(h.yellow, [[s * (x - 0.018), y + 0.05, at], [s * (x - 0.07), y + 0.045, at], [s * (x - 0.07), y - 0.045, at], [s * (x - 0.018), y - 0.05, at]], 0.009, 12, 0.025);
    const top = y + (w.r ?? w.h / 2) + 0.13;
    placard(h.labels, 'emer', [s * (flankX(z, top) - 0.012), top, z], 0.3, 0.072, [-s, 0, 0]);
  }
  return panes;
}

// The bulkhead across the bay's forward end, cut for the hatch, and what is fitted to it.
function bulkhead(h, zone, p) {
  const ring = ringAt(FORE);
  const outline = [[ring[0][0], 0], ...ring, [ring[7][0], 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(outline);
  const hatch = [[-0.45, UP], [0.45, UP], [0.45, UP + 1.95], [-0.45, UP + 1.95]];
  shape.holes.push(new THREE.Path(hatch.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const pos = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [pos.getX(k), pos.getY(k), FACE_Z]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[2] <= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      h.wall.position.push(...tri[k]);
      h.wall.normal.push(0, 0, -1);
      h.wall.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
  // Panel seams and a stiffener across it either side of the hatch.
  for (const x of [-1.0, -0.62, 0.62]) cube(h.rib, 0.05, 2.6, 0.02, x, 1.3, FACE_Z - 0.01);
  for (const s of [1, -1]) cube(h.rib, 0.95, 0.05, 0.02, s * 0.98, 2.48, FACE_Z - 0.01);
  placard(h.labels, 'av04', [1.02, 2.2, FACE_Z - 0.022], 0.62, 0.252, [0, 0, -1]);
  placard(h.labels, 'fs', [-0.86, 2.62, FACE_Z - 0.022], 0.3, 0.058, [0, 0, -1]);

  // The avionics bay's grille, low to starboard: a frame, a dark backing and angled slats.
  const [ax0, ax1] = [LAYOUT.avionics.x[0], -1.0];
  const [ay0, ay1] = LAYOUT.avionics.y;
  const ax = (ax0 + ax1) / 2;
  quad(h.shield, [[ax0, ay0, FACE_Z - 0.005], [ax1, ay0, FACE_Z - 0.005], [ax1, ay1, FACE_Z - 0.005], [ax0, ay1, FACE_Z - 0.005]], [0, 0, -1]);
  for (const [cx, cy, w, hh] of [[ax, ay0 + 0.02, ax1 - ax0, 0.04], [ax, ay1 - 0.02, ax1 - ax0, 0.04], [ax0 + 0.02, (ay0 + ay1) / 2, 0.04, ay1 - ay0], [ax1 - 0.02, (ay0 + ay1) / 2, 0.04, ay1 - ay0]]) cube(h.frame, w, hh, 0.04, cx, cy, FACE_Z - 0.02);
  for (let y = ay0 + 0.07; y < ay1 - 0.05; y += 0.055) block(h.locker, [ax, y, FACE_Z - 0.02], [[1, 0, 0], [0, Math.cos(0.6), -Math.sin(0.6)], [0, Math.sin(0.6), Math.cos(0.6)]], [(ax1 - ax0) / 2 - 0.04, 0.022, 0.003]);
  placard(h.labels, 'avionics', [ax, ay1 + 0.05, FACE_Z - 0.022], 0.5, 0.06, [0, 0, -1]);
  // The nose-gear well's access panel beside it, with its quarter-turn fasteners.
  const [nx0, nx1] = [-0.95, LAYOUT.avionics.x[1]];
  const [ny0, ny1] = [0.1, 0.7];
  cube(h.locker, nx1 - nx0, ny1 - ny0, 0.016, (nx0 + nx1) / 2, (ny0 + ny1) / 2, FACE_Z - 0.008, ['+w']);
  placard(h.labels, 'nosegear', [(nx0 + nx1) / 2, (ny0 + ny1) / 2, FACE_Z - 0.0165], nx1 - nx0, ny1 - ny0, [0, 0, -1]);
  for (const [fx, fy] of [[nx0 + 0.03, ny0 + 0.03], [nx1 - 0.03, ny0 + 0.03], [nx0 + 0.03, ny1 - 0.03], [nx1 - 0.03, ny1 - 0.03], [nx0 + 0.03, (ny0 + ny1) / 2], [nx1 - 0.03, (ny0 + ny1) / 2]]) rod(h.tube, [fx, fy, FACE_Z - 0.017], [fx, fy, FACE_Z - 0.024], 0.011, 8);

  // The breaker panel over them: a box, its face, a button in each collar, two pulled out.
  const [bx, by] = LAYOUT.breakers.at;
  const [bw, bh] = LAYOUT.breakers.size;
  soft(h.panel, bw + 0.05, bh + 0.05, 0.05, bx, by, FACE_Z - 0.0155, 0.012);
  placard(h.labels, 'breakers', [bx, by, FACE_Z - 0.041], bw, bh, [0, 0, -1]);
  for (let r = 0; r < BREAKER.rows; r += 1) {
    for (let c = 0; c < BREAKER.cols; c += 1) {
      const x = bx + bw / 2 - (BREAKER.x0 + c * BREAKER.dx) / BREAKER.ppm;
      const y = by + bh / 2 - (BREAKER.y0 + r * BREAKER.dy) / BREAKER.ppm;
      const out = POPPED.has(r * BREAKER.cols + c) ? 0.028 : 0.012;
      turned(h.shield, [x, y, FACE_Z - 0.041], [x, y, FACE_Z - 1], [[0, 0.0095], [out - 0.003, 0.0095], [out - 0.0008, 0.0075], [out, 0]], 12);
      if (out > 0.02) rod(h.bulb, [x, y, FACE_Z - 0.047], [x, y, FACE_Z - 0.055], 0.0099, 12);
    }
  }
  // The cabin lights' switch panel under it: a box, its face, a guard each side of the toggle.
  const lightsAt = [-1.1, 1.32];
  soft(h.panel, 0.35, 0.18, 0.05, lightsAt[0], lightsAt[1], FACE_Z - 0.0105, 0.012);
  placard(h.labels, 'lights', [lightsAt[0], lightsAt[1], FACE_Z - 0.036], 0.32, 0.15, [0, 0, -1]);
  for (const dx of [-0.026, 0.026]) cube(h.frame, 0.008, 0.06, 0.03, lightsAt[0] + dx, lightsAt[1] - 0.005, FACE_Z - 0.05);
  const toggle = new THREE.Group();
  toggle.position.set(lightsAt[0], lightsAt[1] - 0.005, FACE_Z - 0.036);
  zone.add(toggle);
  const lever = bin();
  turned(lever, [0, 0, 0], [0, 0.05, -0.04], [[0, 0.0045], [0.04, 0.006], [0.052, 0.009], [0.06, 0.0095], [0.066, 0.007], [0.068, 0]], 14);
  mesh(toggle, lever, surfaces().tube, 'anvil-bay-lamps-toggle');
  hitBox(zone, 'anvil-bay-lamps', 0.36, 0.2, 0.12, lightsAt[0], lightsAt[1], FACE_Z - 0.06);

  // The intercom: a box, its face, a volume knob, the handset hung beside it on its coiled cord.
  const [ix, iy] = LAYOUT.intercom;
  soft(h.panel, 0.18, 0.22, 0.07, ix, iy, FACE_Z - 0.0155, 0.014);
  placard(h.labels, 'intercom', [ix, iy, FACE_Z - 0.051], 0.16, 0.2, [0, 0, -1]);
  drum(h.shield, [ix, iy + 0.018, FACE_Z - 0.05], [ix, iy + 0.018, FACE_Z - 0.07], 0.016, 0.004, 20);
  const hx = ix - 0.13;
  cube(h.shield, 0.04, 0.03, 0.04, hx, iy, FACE_Z - 0.02);
  soft(h.shield, 0.046, 0.2, 0.036, hx, iy - 0.12, FACE_Z - 0.05, 0.015, 3);
  sack(h.shield, 0.062, 0.056, 0.058, hx, iy - 0.03, FACE_Z - 0.05, 0.6, 12);
  sack(h.shield, 0.062, 0.056, 0.058, hx, iy - 0.21, FACE_Z - 0.05, 0.6, 12);
  const coil = [];
  for (let k = 0; k <= 72; k += 1) {
    const t = k / 72;
    coil.push([lerp(hx, ix - 0.04, t) + 0.012 * Math.cos(t * 18 * PI), lerp(iy - 0.24, iy - 0.1, t) - 0.08 * Math.sin(PI * t), FACE_Z - 0.03 + 0.012 * Math.sin(t * 18 * PI)]);
  }
  for (let k = 0; k < coil.length - 1; k += 1) rod(h.shield, coil[k], coil[k + 1], 0.004, 6);

  // The extinguisher on the starboard wall, in its bracket, its placard over it.
  const [ex, ey, ez] = EXTINGUISHER;
  const wall = -flankX(ez, ey);
  turned(h.red, [ex, ey - 0.2, ez], [ex, ey, ez], [[0, 0], [0, 0.05], [0.004, 0.06], [0.013, 0.065], [0.325, 0.065], [0.35, 0.062], [0.372, 0.052], [0.388, 0.037], [0.396, 0.024], [0.402, 0.02]], 32);
  turned(h.tube, [ex, ey + 0.198, ez], [ex, ey + 1, ez], [[0, 0.024], [0.01, 0.024], [0.013, 0.017], [0.05, 0.017], [0.054, 0.021], [0.066, 0.021], [0.069, 0]], 20);
  soft(h.shield, 0.02, 0.012, 0.11, ex + 0.005, ey + 0.27, ez + 0.03, 0.005);
  soft(h.shield, 0.02, 0.012, 0.09, ex + 0.005, ey + 0.29, ez + 0.02, 0.005);
  tube(h.shield, [[ex, ey + 0.24, ez - 0.02], [ex + 0.05, ey + 0.2, ez - 0.07], [ex + 0.07, ey, ez - 0.075], [ex + 0.07, ey - 0.12, ez - 0.07]], 0.009, 12, 0.08);
  turned(h.shield, [ex + 0.07, ey - 0.115, ez - 0.07], [ex + 0.07, ey - 1, ez - 0.07], [[0, 0.009], [0.006, 0.012], [0.05, 0.016], [0.056, 0.015], [0.05, 0.01], [0.02, 0]], 16);
  for (const dy of [-0.1, 0.08]) {
    cube(h.stringer, ex - wall - 0.05, 0.03, 0.15, (ex + wall) / 2 - 0.025, ey + dy, ez);
    rod(h.stringer, [ex - 0.068, ey + dy, ez - 0.03], [ex + 0.068, ey + dy, ez - 0.03], 0.008, 4);
  }
  placard(h.labels, 'fireext', [-flankX(ez, ey + 0.42) + 0.012, ey + 0.42, ez], 0.18, 0.11, [1, 0, 0], h.red);

  // The fold-down crew seat on the starboard wall: its back cushion and mounting rails, the pan
  // folding down on its hinge.
  const fz = FOLD.at[1];
  const fwall = -flankX(fz, 0.8);
  for (const y of [0.739, 1.021]) soft(h.cushion, 0.056, 0.278, 0.42, fwall + 0.063, y, fz, 0.024, 3);
  for (const dz of [-0.23, 0.23]) rod(h.tube, [fwall + 0.03, 0.4, fz + dz], [fwall + 0.03, 1.24, fz + dz], 0.016, 8);
  rod(h.tube, [fwall + 0.03, 1.24, fz - 0.24], [fwall + 0.03, 1.24, fz + 0.24], 0.016, 8);
  placard(h.labels, 'foldseat', [-flankX(fz, 1.34) + 0.012, 1.34, fz], 0.33, 0.06, [1, 0, 0]);
  const hingeX = fwall + 0.14;
  const seat = { side: -1, z: fz, number: 0, depth: Math.abs(FOLD.at[0] - hingeX) + 0.2, hinge: [hingeX, SEATS.pan, fz], sit: true, fold: 1, target: 1, hold: 0, pad: p.pad };
  seat.pieces = panPieces(p, -1, seat.depth, p.pad);
  hitBox(zone, 'anvil-bay-bulkhead-seat', 0.35, 0.5, 0.4, fwall + 0.25, 0.75, fz);
  return { toggle, seat };
}

// The lockers to port of the stair: the carcass, its shelves, four doors that swing out into the
// bay, and what is stowed behind them.
function lockers(h, zone, p) {
  const L = LAYOUT.lockers;
  const [x0, x1] = [L.x[0], L.x[1]];
  const [z0, z1] = [L.z[0], FACE_Z];
  const zc = (z0 + z1) / 2;
  const deep = z1 - z0;
  const mid = (x0 + x1) / 2;
  cube(h.locker, 0.02, L.high, deep, x0 + 0.01, L.high / 2, zc);
  cube(h.locker, 0.02, L.high, deep, x1 - 0.01, L.high / 2, zc);
  cube(h.locker, x1 - x0, 0.02, deep, mid, L.high - 0.01, zc);
  cube(h.shade, x1 - x0, 0.05, deep, mid, 0.025, zc);
  cube(h.locker, x1 - x0, 0.02, deep, mid, L.high / 2, zc);
  cube(h.locker, 0.02, L.high, deep, mid, L.high / 2, zc);
  quad(h.shield, [[x0, 0.05, z1 - 0.005], [x1, 0.05, z1 - 0.005], [x1, L.high, z1 - 0.005], [x0, L.high, z1 - 0.005]], [0, 0, -1]);
  for (const y of [L.high * 0.25, L.high * 0.75]) cube(h.locker, x1 - x0 - 0.04, 0.015, deep * 0.6, mid, y, z1 - deep * 0.3);
  // What is stowed: in its own group, seen only while the doors are open.
  const goods = new THREE.Group();
  goods.name = 'anvil-bay-locker-goods';
  zone.add(goods);
  const g = { bag: bin(), yellow: bin(), strap: bin(), tube: bin(), cushion: bin() };
  const left = (x0 + mid) / 2;
  const right = (mid + x1) / 2;
  const [low, high] = [0.06, L.high / 2 + 0.01];
  // Survival kit, top: two orange-red bags and a coiled line.
  sack(g.bag, 0.34, 0.22, 0.4, left, high + L.high * 0.25 + 0.12, zc, 0.42, 16);
  sack(g.bag, 0.3, 0.2, 0.36, left, high + 0.11, zc + 0.02);
  for (let k = 0; k < 5; k += 1) rod(g.strap, [left - 0.16 + k * 0.08, high + 0.24, zc - 0.2], [left - 0.16 + k * 0.08, high + 0.24, zc + 0.2], 0.012, 5);
  // First aid, top: a pale case, a red bag, a stretcher's folded poles.
  soft(g.cushion, 0.3, 0.16, 0.32, right, high + L.high * 0.25 + 0.09, zc, 0.022);
  sack(g.bag, 0.3, 0.24, 0.3, right, high + 0.13, zc + 0.04);
  for (const dx of [-0.12, 0.12]) rod(g.tube, [right + dx, high + 0.02, zc - 0.25], [right + dx, high + 0.02, zc + 0.25], 0.016, 6);
  // Life vests, bottom: yellow stacks.
  for (let k = 0; k < 3; k += 1) sack(g.yellow, 0.34, 0.075, 0.38, left, low + L.high * 0.25 + 0.04 + k * 0.075, zc, 0.42, 16);
  for (let k = 0; k < 2; k += 1) sack(g.yellow, 0.34, 0.09, 0.38, left, low + 0.05 + k * 0.09, zc, 0.42, 16);
  // Crew gear, bottom: olive bags and water bottles.
  sack(g.strap, 0.34, 0.26, 0.4, right, low + 0.14, zc, 0.42, 16);
  sack(g.strap, 0.32, 0.18, 0.36, right, low + L.high * 0.25 + 0.1, zc, 0.42, 16);
  for (const dx of [-0.1, 0.1]) drum(g.tube, [right + dx, low + L.high * 0.25 + 0.2, zc - 0.1], [right + dx, low + L.high * 0.25 + 0.42, zc - 0.1], 0.05, 0.018, 24);
  const shared = surfaces();
  for (const [name, into] of Object.entries(g)) mesh(goods, into, name === 'bag' ? bagCloth() : shared[name], `anvil-bay-goods-${name}`);
  goods.visible = false;
  // The doors: two columns of two, hinged at their outer edges.
  const doors = [];
  const cols = [{ hinge: x0 + 0.022, dir: 1 }, { hinge: x1 - 0.022, dir: -1 }];
  const leafW = (x1 - x0) / 2 - 0.035;
  const rows = [[L.high / 2 + 0.012, L.high - 0.022], [0.055, L.high / 2 - 0.012]];
  let face = 0;
  for (const [r0, r1] of rows) {
    for (const col of cols) {
      const leafH = r1 - r0;
      const faceH = leafH - 0.022;
      const yc = (r0 + r1) / 2;
      const d = col.dir;
      const name = `locker-${face}`;
      face += 1;
      const mid = d * (leafW / 2 + 0.004);
      // The door, its edges rolled, and a hood pressed out over each of the slots drawn on its face.
      const panel = p.locker.piece((into) => {
        soft(into, leafW, leafH, 0.026, mid, 0, 0.003, 0.009, 3);
        for (let k = 0; k < 6; k += 1) soft(into, leafW * 0.6, 0.009, 0.012, mid, faceH * (0.5 - (24.5 + k * 16) / 450), -0.012, 0.0045, 1);
      });
      const label = p.labels.piece((into) => placard(into, name, [mid, 0, -0.0105], leafW - 0.022, faceH, [0, 0, -1]));
      const handle = p.tube.piece((into) => {
        const x = d * (leafW - 0.04);
        tube(into, [[x, -0.085, -0.008], [x, -0.08, -0.034], [x, 0.08, -0.034], [x, 0.085, -0.008]], 0.0085, 12, 0.02);
        for (const dy of [-leafH / 2 + 0.08, leafH / 2 - 0.08]) rod(into, [0, dy - 0.04, -0.012], [0, dy + 0.04, -0.012], 0.008, 6);
      });
      doors.push({ hinge: [col.hinge, yc, z0 - 0.012], dir: d, pieces: [[p.locker, panel], [p.labels, label], [p.tube, handle]] });
    }
  }
  hitBox(zone, 'anvil-bay-lockers', 0.4, 0.4, 0.08, mid, 1.35, z0 - 0.06);
  return { doors, goods, open: 0, target: 0 };
}
const swing = new THREE.Matrix4();
function poseLockers(state) {
  const k = ease(state.open);
  for (const door of state.doors) {
    swing.makeRotationY(door.dir * 1.85 * k).setPosition(...door.hinge);
    for (const [p, i] of door.pieces) p.pose(i, swing);
  }
  state.goods.visible = state.open > 0.01;
  state.posed = state.open;
}

// The hoist: a trolley on the spine's rail with its drum and hook block, the hook kept up at the
// ceiling; its pendant hung on a cable from a bracket by the port duct.
function hoist(h, zone) {
  const shared = surfaces();
  const trolley = new THREE.Group();
  trolley.name = 'anvil-bay-hoist-trolley';
  trolley.position.set(0, 0, HOIST.park);
  zone.add(trolley);
  const t = { yellow: bin(), stringer: bin(), red: bin(), tube: bin(), labels: bin() };
  soft(t.yellow, 0.16, 0.1, 0.32, 0, RAIL_Y - 0.08, 0, 0.018, 3);
  for (const dx of [-0.07, 0.07]) soft(t.yellow, 0.014, 0.14, 0.26, dx, RAIL_Y - 0.01, 0, 0.006);
  for (const dz of [-0.09, 0.09]) for (const dx of [-0.045, 0.045]) rod(t.stringer, [dx - 0.015, RAIL_Y + 0.015, dz], [dx + 0.015, RAIL_Y + 0.015, dz], 0.025, 10);
  drum(t.tube, [0, RAIL_Y - 0.16, -0.135], [0, RAIL_Y - 0.16, 0.135], 0.055, 0.01, 28);
  drum(t.stringer, [0, RAIL_Y - 0.16, -0.155], [0, RAIL_Y - 0.16, -0.125], 0.065, 0.008, 28);
  rod(t.stringer, [0, RAIL_Y - 0.21, 0], [0, RAIL_Y - 0.3, 0], 0.005, 4);
  soft(t.yellow, 0.07, 0.07, 0.05, 0, RAIL_Y - 0.33, 0, 0.016, 3);
  tube(t.red, [[0, RAIL_Y - 0.365, 0], [0, RAIL_Y - 0.43, 0], [0, RAIL_Y - 0.47, 0.03], [0, RAIL_Y - 0.45, 0.065], [0, RAIL_Y - 0.41, 0.06]], 0.012, 14, 0.03);
  for (const s of [1, -1]) placard(t.labels, 'hoist', [s * 0.0805, RAIL_Y - 0.08, 0], 0.26, 0.0607, [s, 0, 0]);
  for (const [name, into] of Object.entries(t)) mesh(trolley, into, name === 'labels' ? lettering().material : shared[name], `anvil-bay-hoist-${name}`);
  const [px, py, pz] = HOIST.pendant;
  const top = roofAt(pz) - 0.2;
  const pendant = new THREE.Group();
  pendant.name = 'anvil-bay-pendant';
  pendant.position.set(px, top, pz);
  zone.add(pendant);
  const q = { yellow: bin(), stringer: bin(), labels: bin(), red: bin() };
  rod(q.stringer, [0, 0, 0], [0, py + 0.12 - top, 0], 0.006, 5);
  soft(q.yellow, 0.07, 0.24, 0.06, 0, py - top, 0, 0.01, 3);
  turned(q.stringer, [0, py + 0.115 - top, 0], [0, 9, 0], [[0, 0.024], [0.012, 0.024], [0.03, 0.017], [0.05, 0.009], [0.055, 0.006]], 18);
  placard(q.labels, 'pendant', [0, py - top, -0.0305], 0.05, 0.2, [0, 0, -1]);
  drum(q.red, [0, py - top - 0.067, -0.03], [0, py - top - 0.067, -0.045], 0.011, 0.004, 18);
  for (const [name, into] of Object.entries(q)) mesh(pendant, into, name === 'labels' ? lettering().material : shared[name], `anvil-bay-pendant-${name}`);
  cube(h.stringer, 0.06, 0.03, 0.08, px, top + 0.015, pz);
  hitBox(pendant, 'anvil-bay-hoist', 0.16, 0.36, 0.16, 0, py - top, 0);
  return { trolley, pendant, at: HOIST.park, target: HOIST.park, sway: 0 };
}

// Kit hung on the port wall forward of the seats: a red bag and an olive one on a hook rail, cargo
// straps coiled under them, the no-smoking sign over them.
function kitOnWalls(h) {
  const z = 2.42;
  const x = flankX(z, 1.3);
  drum(h.tube, [x - 0.02, 1.55, z - 0.33], [x - 0.02, 1.55, z + 0.33], 0.012, 0.008, 14);
  for (const dz of [-0.3, 0.3]) cube(h.stringer, 0.04, 0.03, 0.03, x - 0.01, 1.55, z + dz);
  // Each bag stuffed, its flap over the front with a strap down it, slung from the rail by its handle.
  const bag = (into, trim, w, tall, d, y, dz) => {
    const bx = x - 0.02 - w / 2;
    sack(into, w, tall, d, bx, y, z + dz, 0.34);
    sack(into, w + 0.016, tall * 0.42, d + 0.012, bx - 0.004, y + tall * 0.29, z + dz, 0.34);
    sack(into, w * 0.4, tall * 0.34, d * 0.74, bx - w * 0.42, y - tall * 0.2, z + dz, 0.4);
    for (const e of [-0.27, 0.27]) {
      const face = bx - w / 2 - 0.012;
      band(trim, [[0.44, 0.01], [0.3, -0.004], [0.1, -0.005], [0.04, -0.004]].map(([v, out]) => [face + out, y + tall * v, z + dz + e * d]), [0, 0, 1], 0.014, [-1, 0.2, 0]);
      soft(h.tube, 0.008, 0.026, 0.036, face - 0.006, y + tall * 0.1, z + dz + e * d, 0.0035, 1);
    }
    tube(trim, [[bx, y + tall * 0.47, z + dz - 0.07], [x - 0.02, 1.566, z + dz - 0.03], [x - 0.02, 1.566, z + dz + 0.03], [bx, y + tall * 0.47, z + dz + 0.07]], 0.008, 10, 0.03);
  };
  h.bag = bin();
  bag(h.bag, h.strap, 0.18, 0.4, 0.3, 1.28, -0.15);
  bag(h.strap, h.shield, 0.16, 0.34, 0.26, 1.32, 0.17);
  // A cargo strap coiled on its hook.
  for (let k = 0; k < 4; k += 1) turned(h.yellow, [x - 0.016 - k * 0.012, 0.92, z + 0.44], [0, 0.92, z + 0.44], [[0, 0.066 - k * 0.004], [0.002, 0.07 - k * 0.004], [0.009, 0.07 - k * 0.004], [0.011, 0.066 - k * 0.004], [0.011, 0.045], [0.009, 0.041], [0.002, 0.041], [0, 0.045]], 28);
  drum(h.tube, [x, 0.962, z + 0.44], [x - 0.075, 0.962, z + 0.44], 0.007, 0.004, 12);
  turned(h.red, [flankX(z, 1.86), 1.86, z], [0, 1.86, z], [[0, 0.103], [0.009, 0.103], [0.0115, 0.1], [0.0117, 0.09]], 48);
  placard(h.labels, 'nosmoking', [flankX(z, 1.86) - 0.012, 1.86, z], 0.2, 0.2, [-1, 0, 0]);
}

// Red bag cloth: the red of kit.js's fittings on woven canvas in place of its enamel. Made once.
let cloth = null;
function bagCloth() {
  if (cloth) return cloth;
  cloth = surfaces().red.clone();
  cloth.roughness = 0.92;
  cloth.metalness = 0;
  return grain(cloth, { ...cloth.userData.wearWith, set: 'canvas', setScale: 0.25, setStrength: [0.8, 2, 0.8], chips: 0, relief: 0.1, mirror: 0 });
}

function buildBay(zone, own) {
  const shared = surfaces();
  const h = heaps();
  const copy = (name) => shared[name].clone();
  const p = {
    tube: posable(zone, copy('tube'), 'anvil-bay-seat-frames'),
    web: posable(zone, copy('strap'), 'anvil-bay-seat-webbing'),
    strap: posable(zone, copy('strap'), 'anvil-bay-seat-belts'),
    pad: posable(zone, copy('cushion'), 'anvil-bay-fold-seat-pad'),
    locker: posable(zone, copy('locker'), 'anvil-bay-locker-doors'),
    labels: posable(zone, lettering().material, 'anvil-bay-locker-faces'),
  };
  p.web.material.side = THREE.DoubleSide;  // a folded pan shows the underside of its webbing
  walls(h);
  spine(h);
  floor(h);
  own.lamps = lamps(zone, h);
  own.seats = ROWS.flatMap((row) => seatRow(h, p, row));
  own.panes = windows(zone, h);
  const fitted = bulkhead(h, zone, p);
  own.toggle = fitted.toggle;
  own.foldSeat = fitted.seat;
  own.lockers = lockers(h, zone, p);
  own.hoist = hoist(h, zone);
  kitOnWalls(h);
  meshes(zone, h, { ...shared, bag: bagCloth(), labels: lettering().material }, 'bay');
  for (const made of Object.values(p)) made.finish();
  own.posables = p;
  for (const seat of [...own.seats, own.foldSeat]) poseSeat(p, seat, seat.fold);
  poseLockers(own.lockers);
  for (const made of Object.values(p)) made.settle();
  // The two seats that can be sat in, and the reach any other seat is folded by, moved by idle to
  // the seat the owner looks at.
  for (const [name, [x, z]] of [['port', SEATS.sit.port], ['starboard', SEATS.sit.starboard]]) hitBox(zone, `anvil-bay-seat-${name}`, 0.4, 0.4, 0.45, x - Math.sign(x) * 0.02, 0.6, z);
  const first = own.seats.find((seat) => !seat.sit);
  own.foldAim = first;
  own.foldReach = hitBox(zone, 'anvil-bay-fold', 0.34, 0.3, 0.36, first.side * 1.3, 0.62, first.z);
  own.fill = fill(zone, 0.5);
}

///////////////
// The side doors
///////////////

// One side door from inside: the opening through the hull's thickness (its jambs, head and sill),
// the trim and seal round it, the track over it, grab bars beside it, its name over it; the leaf
// that steps out and slides along the flank, with its window, latch, grip and placard; and, past
// the leaf, a window on the world outside that the open doorway shows.
function buildDoor(zone, name, door) {
  const shared = surfaces();
  const h = heaps();
  const s = door.side;
  const [z0, z1] = door.z;
  const zc = (z0 + z1) / 2;
  const top = door.high;
  const wall = flankX(zc, 1.0);
  const sillX = lowerX(zc, DOOR_SILL);
  // The lower facet up to the sill, the sill's top (hazard) out to the skin, the floor out to it.
  lowerFacet(h.wall, s, z0, z1, DOOR_SILL);
  plate(h.floor, [[s * 1.5, z0], [s * sillX, z0], [s * sillX, z1], [s * 1.5, z1]], 0);
  hazardEdge(h.hazard, [s * (sillX + SKIN) / 2, z0], [s * (sillX + SKIN) / 2, z1], DOOR_SILL, SKIN - sillX);
  // The jambs and the head through the hull's thickness.
  const inner = wall - 0.045;
  quad(h.frame, [[s * inner, DOOR_SILL, z0], [s * SKIN, DOOR_SILL, z0], [s * SKIN, top, z0], [s * inner, top, z0]], [0, 0, 1]);
  quad(h.frame, [[s * inner, DOOR_SILL, z1], [s * SKIN, DOOR_SILL, z1], [s * SKIN, top, z1], [s * inner, top, z1]], [0, 0, -1]);
  quad(h.frame, [[s * inner, top, z0], [s * SKIN, top, z0], [s * SKIN, top, z1], [s * inner, top, z1]], [0, -1, 0]);
  // The seal the leaf shuts against, inside the skin.
  for (const z of [z0 + 0.015, z1 - 0.015]) soft(h.shield, 0.03, top - DOOR_SILL, 0.03, s * (SKIN - 0.075), (top + DOOR_SILL) / 2, z, 0.01, 1);
  soft(h.shield, 0.03, 0.03, z1 - z0, s * (SKIN - 0.075), top - 0.015, zc, 0.01, 1);
  // The trim round the opening on the wall.
  for (const z of [z0 - 0.03, z1 + 0.03]) soft(h.rib, 0.05, top + 0.06 - DOOR_SILL, 0.06, s * (wall - 0.025), (top + 0.06 + DOOR_SILL) / 2, z, 0.016);
  soft(h.rib, 0.05, 0.06, z1 - z0 + 0.12, s * (wall - 0.025), top + 0.03, zc, 0.016);
  // The track over the opening, running on along the wall the way the leaf slides, its stops.
  const [t0, t1] = door.way > 0 ? [z0 - 0.05, z1 + 1.1] : [z0 - 1.1, z1 + 0.05];
  const ty = top + 0.15;
  const tx = flankX(zc, ty);
  cube(h.frame, 0.04, 0.05, t1 - t0, s * (tx - 0.02), ty, (t0 + t1) / 2);
  rod(h.tube, [s * (tx - 0.045), ty, t0], [s * (tx - 0.045), ty, t1], 0.01, 6);
  for (const z of [t0, t1]) soft(h.red, 0.05, 0.07, 0.03, s * (tx - 0.025), ty, z, 0.01);
  rod(h.tube, [s * (SKIN - 0.03), top - 0.03, z0 - 0.02], [s * (SKIN - 0.03), top - 0.03, z1 + 0.02], 0.012, 6);
  // Grab bars: one upright either side of the opening; one level along the wall ahead of it.
  for (const z of [z0 - 0.12, z1 + 0.12]) {
    const x = s * (wall - 0.08);
    tube(h.rail, [[s * wall, 0.73, z], [x, 0.735, z], [x, 1.625, z], [s * wall, 1.63, z]], 0.016, 14, 0.045);
    for (const y of [0.73, 1.63]) flange(h.rail, [s * wall, y, z], [0, y, z], 0.03);
  }
  const ahead = door.way > 0 ? [z0 - 0.6, z0 - 0.2] : [z1 + 0.2, z1 + 0.6];
  const lx = s * (flankX(zc, 1.35) - 0.07);
  tube(h.rail, [[s * flankX(zc, 1.35), 1.35, ahead[0]], [lx, 1.35, ahead[0] + 0.01], [lx, 1.35, ahead[1] - 0.01], [s * flankX(zc, 1.35), 1.35, ahead[1]]], 0.018, 14, 0.045);
  for (const z of ahead) flange(h.rail, [s * flankX(zc, 1.35), 1.35, z], [0, 1.35, z], 0.032);
  const nameZ = zc - (name === 'crew' ? 0.14 : 0);  // clear of the rib that lands on the crew door's head
  placard(h.labels, `${name}door`, [s * (Math.min(...[-0.25, 0, 0.25].map((dz) => flankX(nameZ + dz, 2.19))) - 0.016), 2.19, nameZ], 0.5, 0.077, [-s, 0, 0]);
  meshes(zone, h, { ...shared, labels: lettering().material }, `${name}door`);

  // The leaf: inner face, window, latch, grip and placard, in a group that slides.
  const leaf = new THREE.Group();
  leaf.name = `anvil-bay-${name}door-leaf`;
  zone.add(leaf);
  const l = { locker: bin(), quilt: bin(), shield: bin(), red: bin(), tube: bin(), labels: bin() };
  const win = door.window;
  const [wy0, wy1] = [win.y - win.h / 2, win.y + win.h / 2];
  const [wz0, wz1] = [win.z - win.w / 2, win.z + win.w / 2];
  const lx0 = SKIN - 0.06;
  const [e0, e1] = [z0 + 0.02, z1 - 0.02];
  // One pressed leaf with its window cut in it, a padded blanket on its lower half, and a rubber
  // surround moulded round the window.
  const outline = roundRect(zc, (DOOR_SILL + top) / 2, (e1 - e0) / 2, (top - DOOR_SILL) / 2 - 0.02, 0.014, 3);
  const line = roundRect(win.z, win.y, win.w / 2, win.h / 2, 0.05, 8);
  slab(l.locker, s, lx0, 0.045, pointsOf(outline), [pointsOf(line, 0.004)]);
  const [pad0, pad1] = [DOOR_SILL + 0.12, wy0 - 0.12];
  soft(l.quilt, 0.036, pad1 - pad0, e1 - e0 - 0.16, s * lx0, (pad0 + pad1) / 2, zc, 0.017);
  moulding(l.shield, line, [[0, 0.034], [0.008, 0.034], [0.015, 0.029], [0.019, 0.02], [0.018, 0.01], [0.012, 0.002], [0.004, -0.003], [-0.02, -0.003]], (z, y, t) => [s * (lx0 - t), y, z]);
  // The latch near the edge the leaf leads with, the grip by it, the placard under the latch.
  const edge = door.way > 0 ? e1 - 0.12 : e0 + 0.12;
  turned(l.tube, [s * lx0, 1.02, edge], [0, 1.02, edge], [[0, 0.044], [0.02, 0.044], [0.025, 0.04], [0.027, 0.026], [0.045, 0.024], [0.06, 0.024], [0.066, 0.02], [0.068, 0]], 20);
  soft(l.red, 0.028, 0.034, 0.2, s * (lx0 - 0.052), 1.02, edge - door.way * 0.08, 0.013);
  tube(l.tube, [[s * lx0, 1.21, edge], [s * (lx0 - 0.05), 1.215, edge], [s * (lx0 - 0.05), 1.525, edge], [s * lx0, 1.53, edge]], 0.012, 14, 0.035);
  for (const y of [1.21, 1.53]) flange(l.tube, [s * lx0, y, edge], [0, y, edge], 0.022, 0.008);
  placard(l.labels, `${name}leaf`, [s * (lx0 - 0.0275), 0.75, edge - door.way * 0.08], 0.2, 0.108, [-s, 0, 0], l.shield);
  for (const [key, into] of Object.entries(l)) mesh(leaf, into, key === 'labels' ? lettering().material : shared[key], `anvil-bay-${name}door-leaf-${key}`);
  const glass = pane(leaf, `anvil-window-${name}door`, [[s * (lx0 + 0.02), wy0, wz0], [s * (lx0 + 0.02), wy0, wz1], [s * (lx0 + 0.02), wy1, wz1], [s * (lx0 + 0.02), wy1, wz0]], [-s, 0, 0]);
  // Past the leaf, the doorway on the world outside, shown only while the door stands open.
  const opening = pane(zone, `anvil-window-${name}door-opening`, [[s * (SKIN + 0.09), DOOR_SILL, z0], [s * (SKIN + 0.09), DOOR_SILL, z1], [s * (SKIN + 0.09), top, z1], [s * (SKIN + 0.09), top, z0]], [-s, 0, 0]);
  opening.visible = false;
  hitBox(zone, `anvil-bay-${name}door`, 0.12, 0.3, 0.3, s * (lx0 - 0.05), 1.02, edge);
  return { leaf, glass, opening, side: s, way: door.way, open: 0, target: 0 };
}

// A leaf where `open` puts it: out of its frame, then along the flank (plan.js slideOf).
function placeLeaf(door) {
  const { out, along } = slideOf(door.open);
  door.leaf.position.set(door.side * out, 0, door.way * along);
  door.opening.visible = door.open > 0.002;
}

///////////////
// The stair and the hatch
///////////////

function buildStair(zone) {
  const shared = surfaces();
  const h = heaps();
  stair(h, [0, 0, ST.foot], [0, UP, ST.head], ST.half * 2, { steps: ST.steps, rails: [true, true], high: 0.95 });
  const going = (ST.head - ST.foot) / ST.steps;
  for (let i = 1; i <= ST.steps; i += 1) {
    const y = (UP * i) / ST.steps;
    const z = ST.foot + going * (i - 1) + 0.035;
    hazardEdge(h.hazard, [-ST.half + 0.01, z], [ST.half - 0.01, z], y + 0.002, 0.05);
    cube(h.stringer, ST.half * 2, 0.03, 0.02, 0, y - 0.025, ST.foot + going * (i - 1) + 0.01);
    cube(h.stringer, ST.half * 2, 0.012, 0.04, 0, y - 0.006, ST.foot + going * (i - 1));  // closes the seam the riser leaves under the tread's rear edge
  }
  // A mid rail each side; the rails' feet bolted to the floor.
  for (const s of [1, -1]) {
    const x = s * ST.rail;
    drum(h.rail, [x, 0.48, ST.foot], [x, UP + 0.48, ST.head - 0.02], 0.016, 0.01, 14);
    cube(h.stringer, 0.08, 0.012, 0.08, x, 0.006, ST.foot);
  }
  // Grab handles beside the hatch, and its frame: padded jambs and FLIGHT DECK over it.
  for (const s of [1, -1]) {
    tube(h.rail, [[s * 0.57, UP + 0.21, FACE_Z], [s * 0.57, UP + 0.215, FACE_Z - 0.06], [s * 0.57, UP + 1.185, FACE_Z - 0.06], [s * 0.57, UP + 1.19, FACE_Z]], 0.016, 16, 0.04);
    for (const y of [0.21, 1.19]) flange(h.rail, [s * 0.57, UP + y, FACE_Z], [s * 0.57, UP + y, 0], 0.03);
    soft(h.frame, 0.07, 1.95, 0.05, s * 0.485, UP + 0.975, FACE_Z - 0.025, 0.016, 3);
    soft(h.cushion, 0.034, 1.2, 0.046, s * 0.466, UP + 1.0, FACE_Z - 0.06, 0.015, 3);
    quad(h.frame, [[s * 0.45, UP, FACE_Z], [s * 0.45, UP, FORE + 0.05], [s * 0.45, UP + 1.95, FORE + 0.05], [s * 0.45, UP + 1.95, FACE_Z]], [-s, 0, 0]);
  }
  quad(h.frame, [[-0.45, UP + 1.95, FACE_Z], [0.45, UP + 1.95, FACE_Z], [0.45, UP + 1.95, FORE + 0.05], [-0.45, UP + 1.95, FORE + 0.05]], [0, -1, 0]);
  const plateTop = Math.min(roofAt(FORE) - 0.004, UP + 1.95 + 0.095);
  cube(h.frame, 1.04, plateTop - UP - 1.95, 0.03, 0, (plateTop + UP + 1.95) / 2, FACE_Z - 0.015, ['+w']);
  placard(h.labels, 'flightdeck', [0, (plateTop + UP + 1.95) / 2, FACE_Z - 0.031], 1.0, plateTop - UP - 1.95, [0, 0, -1]);
  // Stowage under the stair: a locker against the bulkhead under the upper treads, a duffel bag
  // under the second tread; a caution stencil on the bulkhead under the hatch.
  const [sz0, sz1] = [ST.foot + going * 2.3, FACE_Z];
  soft(h.locker, 0.84, 0.8, sz1 - sz0, 0, 0.4, (sz0 + sz1) / 2, 0.014, 3);
  placard(h.labels, 'stowage', [0, 0.4, sz0 - 0.001], 0.81, 0.77, [0, 0, -1]);
  for (const x of [-0.05, 0.05]) tube(h.tube, [[x, 0.66, sz0], [x, 0.655, sz0 - 0.034], [x, 0.545, sz0 - 0.034], [x, 0.54, sz0]], 0.009, 12, 0.022);
  // The duffel: stuffed round, drawn in where its straps go round it, a handle between them.
  const [bagZ, waist] = [ST.foot + going * 1.6, 0.144];
  turned(h.strap, [-0.33, 0.15, bagZ], [1, 0.15, bagZ], [[0, 0], [0.004, 0.06], [0.016, 0.104], [0.042, 0.134], [0.09, 0.147], [0.16, 0.146], [0.18, waist], [0.2, 0.146], [0.32, 0.15], [0.43, 0.146], [0.45, waist], [0.47, 0.146], [0.55, 0.147], [0.6, 0.134], [0.624, 0.104], [0.636, 0.06], [0.64, 0]], 32, 1.2);
  for (const x of [-0.15, 0.12]) turned(h.yellow, [x - 0.022, 0.15, bagZ], [1, 0.15, bagZ], [[0, 0.143], [0.002, 0.148], [0.042, 0.148], [0.044, 0.143]], 32);
  tube(h.yellow, [[-0.15, 0.27, bagZ - 0.085], [-0.1, 0.32, bagZ - 0.1], [0.07, 0.32, bagZ - 0.1], [0.12, 0.27, bagZ - 0.085]], 0.009, 10, 0.05);
  placard(h.labels, 'staircaution', [0, 0.95, FACE_Z - 0.002], 0.6, 0.07, [0, 0, -1]);
  meshes(zone, h, { ...shared, labels: lettering().material }, 'stair');
}

///////////////
// Building
///////////////

// The bay, its two side doors and the stair, each counted against its area's budget. Returns what
// idle moves, with `doorOpen`, how far each side door stands open ({ crew, jump }, 0 to 1), which the
// hull's doors follow (anvil.js idle), and `spent`, the triangles each area added.
export function build({ zones }) {
  const zone = zones.bay;
  const own = { doorOpen: { crew: 0, jump: 0 }, spent: {}, clicks: {}, last: null, flying: false };
  const spend = (area, make) => {
    const before = triangles(zone);
    const made = make();
    own.spent[area] = triangles(zone) - before;
    return made;
  };
  spend('bay', () => buildBay(zone, own));
  own.doors = {
    crew: spend('crewdoor', () => buildDoor(zone, 'crew', DOORS.crew)),
    jump: spend('jumpdoor', () => buildDoor(zone, 'jump', DOORS.jump)),
  };
  spend('stair', () => buildStair(zone));
  for (const door of Object.values(own.doors)) placeLeaf(door);
  return own;
}

///////////////
// Controls, and every frame aboard
///////////////

// Whether a control's click is new: its count moved on since this file last saw it.
function clicked(own, id, state) {
  if (!own || !state) return false;
  own.clicks ??= {};
  if (own.clicks[id] === state.count) return false;
  own.clicks[id] = state.count;
  return true;
}
const doorControl = (name, label, way) => ({
  id: `bay-${name}door`,
  part: `anvil-bay-${name}door`,
  kind: 'door',
  label: `${label}: slide it open`,
  tip: (own) => {
    const door = own?.doors?.[name];
    if (own?.flying) return `${label}: held shut in flight`;
    return door && door.target > 0.5 ? `${label}: slide it shut` : `${label}: lift the handle and slide it ${way}`;
  },
  seconds: 0.4,
  move: (p, own, state) => {
    const door = own?.doors?.[name];
    if (!door || !clicked(own, `${name}door`, state)) return;
    door.target = own.flying || door.target > 0.5 ? 0 : 1;
  },
});
const seatControl = (id, [x, z], part) => ({
  id,
  part,
  kind: 'seat',
  act: 'sit',
  label: 'Jump seat: sit',
  seat: { eye: [x, 1.25, z], look: [-Math.sign(x) * 3, 1.1, z], stand: [x - Math.sign(x) * 0.55, 0, z] },
});

export const controls = [
  doorControl('crew', 'Crew door', 'aft'),
  doorControl('jump', 'Jump door', 'forward'),
  seatControl('bay-seat', SEATS.sit.port, 'anvil-bay-seat-port'),
  seatControl('bay-seat-starboard', SEATS.sit.starboard, 'anvil-bay-seat-starboard'),
  {
    id: 'bay-fold',
    part: 'anvil-bay-fold',
    kind: 'seat',
    label: 'Jump seat: fold it',
    tip: (own) => {
      const seat = own?.foldAim;
      if (!seat) return 'Jump seat: fold it';
      return `Jump seat ${seat.number}: fold it ${seat.target > 0.5 ? 'down' : 'up'}`;
    },
    seconds: 0.5,
    move: (p, own, state) => {
      const seat = own?.foldAim;
      if (!seat || seat.sit || !clicked(own, 'fold', state)) return;
      seat.target = seat.target > 0.5 ? 0 : 1;
    },
  },
  {
    id: 'bay-lockers',
    part: 'anvil-bay-lockers',
    kind: 'door',
    label: 'Lockers: open them',
    tip: (own) => (own?.lockers?.target > 0.5 ? 'Lockers: shut them' : 'Lockers: open them'),
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.lockers || !clicked(own, 'lockers', state)) return;
      own.lockers.target = own.lockers.target > 0.5 ? 0 : 1;
    },
  },
  {
    id: 'bay-lamps',
    part: 'anvil-bay-lamps',
    kind: 'switch',
    label: 'Cabin lights: switch to red for night',
    tip: (own) => (own?.lamps?.night ? 'Cabin lights: switch to white' : 'Cabin lights: switch to red for night'),
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own?.lamps || !clicked(own, 'lamps', state)) return;
      own.lamps.night = !own.lamps.night;
      light(own);
    },
  },
  {
    id: 'bay-hoist',
    part: 'anvil-bay-hoist',
    kind: 'button',
    label: 'Hoist pendant: run the trolley forward',
    tip: (own) => (own?.hoist && own.hoist.target > HOIST.park + 0.1 ? 'Hoist pendant: run the trolley back aft' : 'Hoist pendant: run the trolley forward'),
    seconds: 0.3,
    move: (p, own, state) => {
      const run = own?.hoist;
      if (!run || !clicked(own, 'hoist', state)) return;
      run.target = run.target > HOIST.park + 0.1 ? HOIST.park : HOIST.z[1] - 0.2;
    },
  },
  {
    id: 'bay-bulkhead-seat',
    part: 'anvil-bay-bulkhead-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Crew seat: fold it down and sit',
    seat: { eye: FOLD_EYE, look: [3, 1.1, FOLD.at[1]], stand: [FOLD_EYE[0] + 0.55, 0, FOLD.at[1]] },
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.foldSeat) return;
      own.foldSeat.target = 0;
      own.foldSeat.hold = 2;
    },
  },
];

// The strip lamps white or red, their lenses with them, and the fill dimmed and reddened at night.
const WHITE_COLOUR = new THREE.Color(LAMPS.bay);
const RED_COLOUR = new THREE.Color(LAMPS.tactical);
const FILL_DAY = new THREE.Color('#C8CCC2');
const FILL_NIGHT = new THREE.Color('#6E2A22');
function light(own) {
  const lamp = own.lamps;
  for (const each of lamp.lights) {
    each.color.copy(lamp.night ? RED_COLOUR : WHITE_COLOUR);
    each.intensity = lamp.night ? RED : WHITE;
  }
  lamp.material.color.copy(lamp.night ? RED_COLOUR : WHITE_COLOUR);
  if (own.fill) {
    own.fill.color.copy(lamp.night ? FILL_NIGHT : FILL_DAY);
    own.fill.intensity = lamp.night ? 0.2 : 0.5;
  }
  if (own.toggle) own.toggle.rotation.x = lamp.night ? -1.1 : 0;
  lamp.shown = lamp.night;
}

// The foldable seat the owner looks at, within reach: the one whose pan the line of sight passes
// nearest.
function aimedSeat(own, feet) {
  const pitch = feet.pitch ?? 0;
  const eye = [feet.x, (feet.y ?? 0) + 1.7, feet.z];
  const look = [-Math.sin(feet.yaw ?? 0) * Math.cos(pitch), Math.sin(pitch), -Math.cos(feet.yaw ?? 0) * Math.cos(pitch)];
  let best = null;
  let near = 0.45;
  for (const seat of own.seats) {
    if (seat.sit) continue;
    const to = sub([seat.side * 1.3, 0.62, seat.z], eye);
    const along = to[0] * look[0] + to[1] * look[1] + to[2] * look[2];
    if (along < 0.2 || along > 3.4) continue;
    const off = Math.hypot(to[0] - look[0] * along, to[1] - look[1] * along, to[2] - look[2] * along) / Math.max(0.6, along * 0.35);
    if (off < near) [near, best] = [off, seat];
  }
  return best;
}

const toward = (from, to, step) => (to > from ? Math.min(to, from + step) : Math.max(to, from - step));

// Every frame aboard: the side doors toward where they were worked (and shut in flight), the
// hull's leaves told; seats folding, lockers swinging, the hoist's trolley running, the fold-down
// seat folding back up once the owner stands, the fold reach moved to the seat looked at, the fill
// on while the owner is in the bay.
export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.flying = (drive.phase ?? 'docked') !== 'docked' || drive.outside === 'orbit';
  for (const [name, door] of Object.entries(own.doors)) {
    if (own.flying) door.target = 0;
    door.open = toward(door.open, door.target, dt * 0.55);
    own.doorOpen[name] = door.open;
    placeLeaf(door);
  }
  const p = own.posables;
  const fs = own.foldSeat;
  fs.hold = Math.max(0, fs.hold - dt);
  if (!drive.seated && fs.target === 0 && fs.hold === 0) fs.target = 1;
  for (const seat of [...own.seats, fs]) {
    seat.fold = toward(seat.fold, seat.target, dt * 2.2);
    if (seat.posed !== seat.fold) poseSeat(p, seat, seat.fold);
  }
  const locker = own.lockers;
  locker.open = toward(locker.open, locker.target, dt * 1.6);
  if (locker.posed !== locker.open) poseLockers(locker);
  for (const made of Object.values(p)) made.settle();
  const run = own.hoist;
  const gap = run.target - run.at;
  run.at = toward(run.at, run.target, dt * 0.45);
  run.sway = lerp(run.sway, Math.abs(gap) > 1e-4 ? Math.sign(gap) * 0.06 : 0, clamp(dt * 3));
  run.trolley.position.z = run.at;
  run.pendant.rotation.x = run.sway * (1 + 0.3 * Math.sin(t * 2.4));
  if (drive.feet && !drive.seated) {
    const seat = aimedSeat(own, drive.feet);
    own.foldReach.visible = !!seat;
    if (seat) {
      own.foldAim = seat;
      own.foldReach.position.set(seat.side * 1.3, 0.62, seat.z);
    }
  }
  if (own.lamps.shown !== own.lamps.night) light(own);
  gate({ bay: own.fill }, drive);
}

// Nothing is hung round the hull while boarding: the side doors' leaves are the hull's own.
export function cockpit() {
  return {};
}
