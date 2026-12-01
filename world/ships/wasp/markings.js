// The Wasp's markings and finish, laid on the hull: the registration WASP 01 on the boom both
// sides, on the fin, on top of the starboard beam and under the port beam; the badge and name on
// the nose; the yellow and black bands at the waist, round the boom ahead of the fin and behind
// the nacelles' lips; the anti-glare panel ahead of the canopy; the cheat line along the pod; the
// yellow beam tips and tailplane tips; the band on the fin; panel lines, rivet rows, access panels,
// filler caps, vents, the intake warnings; heat stains on the nacelles' tails and the exhaust and
// oil streaks running aft; the non-slip walk on the port strake and beam with its yellow-black
// edge, and the scuffs where boots land on it.
//
// The references (frames 01-10, 12, 13, 23, 41) are real craft of its kind: white with one strong
// colour on cowls, tips and fin (01-05), the registration in plain black capitals along the rear
// body and under the wing (01, 02, 05, 06), a cheat line (12), a dark panel ahead of the canopy
// (07), a band across the fin (02, 07, 10), riveted panels and their stains (07, 09, 10). Their
// red-orange is theirs: the Wasp's own scheme is yellow and black on white.
//
// Everything is paint: one mesh, one picture. Each decal is a small grid laid on the skin from
// plan.js measures (the pod through kit.skin, the boom, fin, beam and nacelles from their own
// numbers), then each point is settled onto the hull as built by a short ray along its normal, so
// the paint follows the hull's facets wherever they are and never fights them. The pictures are
// cells of one atlas drawn with kit's painters. Returns {}.
import { THREE } from '../../../storyboard/rig.js';
import {
  BOOM, FIN, BEAM, POD, NOSE_WINDOW, GLARE, OPENING, RELEASE, HULL_BUDGET, ROOT,
} from './plan.js';
import { PAL, FACE, decal, section, skin, topAt, bellyAt, hash, registration, boxedWord, hazard, smallPrint } from './kit.js';

const PROUD = 0.003;                                // how far paint stands off the skin it lies on
const ATLAS = 2048;                                 // the picture's width in pixels
const PAD = 6;                                      // pixels between cells
const BULGE = 0.03;                                 // the most the skin may bulge between a decal's points and still lift it
const TAU = Math.PI * 2;

///////////////
// The hull as built, to settle paint on
///////////////

// Every triangle paint may lie on, in g's own coordinates: the hull's opaque, lit surfaces; not the
// glass, not a lamp, nothing in a landing leg or in the ground kit, nothing hidden.
function surfaceOf(g) {
  g.updateWorldMatrix(true, true);
  const back = g.matrixWorld.clone().invert();
  const rel = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const coords = [];
  const double = [];
  g.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    for (let at = o; at && at !== g; at = at.parent) if (!at.visible || at.userData.ground || at.userData.gear) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    if (list.some((mm) => !mm || mm.transparent || mm.isMeshBasicMaterial || mm.side === THREE.BackSide)) return;
    const both = list.some((mm) => mm.side === THREE.DoubleSide);
    const position = o.geometry.attributes.position;
    const index = o.geometry.index;
    const count = index ? index.count : position.count;
    rel.multiplyMatrices(back, o.matrixWorld);
    for (let i = 0; i + 2 < count; i += 3) {
      for (let k = 0; k < 3; k += 1) {
        v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(rel);
        coords.push(v.x, v.y, v.z);
      }
      double.push(both);
    }
  });
  // Each triangle's box, lowest x, y, z then highest, to pass over it quickly.
  const box = new Float32Array(double.length * 6);
  for (let t = 0; t < double.length; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = coords[t * 9 + k];
      const b = coords[t * 9 + 3 + k];
      const c = coords[t * 9 + 6 + k];
      box[t * 6 + k] = Math.min(a, b, c);
      box[t * 6 + 3 + k] = Math.max(a, b, c);
    }
  }
  return { coords: Float32Array.from(coords), double, box };
}

// The triangles of the surface whose boxes reach into a box [min, max], filed in cubes CUBE metres
// on a side, so a short ray looks only at the few in the cubes it crosses.
const CUBE = 0.12;
function near(surface, min, max) {
  const { box } = surface;
  const cubes = new Map();
  const key = (a, b, c) => `${a},${b},${c}`;
  const cube = (v) => Math.floor(v / CUBE);
  for (let t = 0; t < surface.double.length; t += 1) {
    const o = t * 6;
    if (box[o] > max[0] || box[o + 1] > max[1] || box[o + 2] > max[2]) continue;
    if (box[o + 3] < min[0] || box[o + 4] < min[1] || box[o + 5] < min[2]) continue;
    for (let a = cube(box[o]); a <= cube(box[o + 3]); a += 1) {
      for (let b = cube(box[o + 1]); b <= cube(box[o + 4]); b += 1) {
        for (let c = cube(box[o + 2]); c <= cube(box[o + 5]); c += 1) {
          const k = key(a, b, c);
          if (!cubes.has(k)) cubes.set(k, []);
          cubes.get(k).push(t);
        }
      }
    }
  }
  // The triangles filed in the cubes a box [lo, hi] reaches into, each once.
  return (lo, hi) => {
    const found = new Set();
    for (let a = cube(lo[0]); a <= cube(hi[0]); a += 1) {
      for (let b = cube(lo[1]); b <= cube(hi[1]); b += 1) {
        for (let c = cube(lo[2]); c <= cube(hi[2]); c += 1) for (const t of cubes.get(key(a, b, c)) ?? []) found.add(t);
      }
    }
    return found;
  };
}

// Where the hull is along a ray from `from` in `dir`: every hit within `far`, nearest first, each
// with its distance and the face's normal turned toward the ray's start.
const RAY = new THREE.Ray();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const HIT = new THREE.Vector3();
function hits(surface, picked, from, dir, far) {
  RAY.origin.copy(from);
  RAY.direction.copy(dir);
  const to = [from.x + dir.x * far, from.y + dir.y * far, from.z + dir.z * far];
  const min = [Math.min(from.x, to[0]), Math.min(from.y, to[1]), Math.min(from.z, to[2])];
  const max = [Math.max(from.x, to[0]), Math.max(from.y, to[1]), Math.max(from.z, to[2])];
  const { box } = surface;
  const found = [];
  for (const t of picked(min, max)) {
    const b = t * 6;
    if (box[b] > max[0] || box[b + 1] > max[1] || box[b + 2] > max[2] || box[b + 3] < min[0] || box[b + 4] < min[1] || box[b + 5] < min[2]) continue;
    const o = t * 9;
    A.fromArray(surface.coords, o);
    B.fromArray(surface.coords, o + 3);
    C.fromArray(surface.coords, o + 6);
    if (!RAY.intersectTriangle(A, B, C, !surface.double[t], HIT)) continue;
    const d = HIT.distanceTo(from);
    if (d > far) continue;
    const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
    if (n.dot(dir) > 0) n.negate();
    found.push({ d, n });
  }
  return found.sort((a, b) => a.d - b.d);
}

///////////////
// Laying decals
///////////////

// One decal: a grid of rows by cols cells whose points `at(i, j)` gives as { p, n, s, t }: the
// point where the skin is expected, its outward normal, and where it falls in its picture (0 to 1
// across, 0 to 1 down). Each point is settled onto the hull along its normal: a ray from `reach`
// outside, the first surface within `tol` of where it was expected; the plan's point where none is.
function lay(paint, surface, cell, rows, cols, at, { reach = 0.08, tol = 0.04, proud = PROUD } = {}) {
  const grid = [];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i <= rows; i += 1) {
    grid.push([]);
    for (let j = 0; j <= cols; j += 1) {
      const q = at(i, j);
      grid[i].push({ ...q, n: new THREE.Vector3(...q.n).normalize() });
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k], q.p[k] - reach - tol);
        max[k] = Math.max(max[k], q.p[k] + reach + tol);
      }
    }
  }
  const picked = near(surface, min, max);
  const base = paint.pos.length / 3;
  const from = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const tally = (paint.settled[cell.name] ??= [0, 0]);
  const spots = grid.map((row) => row.map((q) => {
    from.set(...q.p).addScaledVector(q.n, reach);
    dir.copy(q.n).negate();
    const got = hits(surface, picked, from, dir, reach + tol).find((h) => Math.abs(h.d - reach) <= tol);
    tally[0] += got ? 1 : 0;
    tally[1] += 1;
    return {
      at: got ? from.clone().addScaledVector(dir, got.d) : new THREE.Vector3(...q.p),
      normal: got ? q.n.clone().add(got.n).normalize() : q.n,
      lift: 0,
    };
  }));
  // Where the skin bulges out between the points (a curve under a straight edge), the cell's corners
  // are lifted by as much, so no part of the paint sinks under it: its middle and the middles of
  // its edges are tried against the hull.
  const sample = new THREE.Vector3();
  const along = new THREE.Vector3();
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      const corners = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([a, b]) => ({ spot: spots[a][b], n: grid[a][b].n }));
      let most = 0;
      for (const [u, v] of [[0.5, 0.5], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) {
        const w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
        sample.set(0, 0, 0);
        along.set(0, 0, 0);
        corners.forEach((c, k) => {
          sample.addScaledVector(c.spot.at, w[k]);
          along.addScaledVector(c.n, w[k]);
        });
        along.normalize();
        from.copy(sample).addScaledVector(along, reach);
        dir.copy(along).negate();
        const got = hits(surface, picked, from, dir, reach + tol).find((h) => h.d >= reach - BULGE && h.d <= reach + tol);
        if (got) most = Math.max(most, reach - got.d);
      }
      for (const c of corners) c.spot.lift = Math.max(c.spot.lift, most);
    }
  }
  grid.forEach((row, i) => row.forEach((q, j) => {
    const { at, normal, lift } = spots[i][j];
    at.addScaledVector(q.n, proud + lift);
    paint.pos.push(at.x, at.y, at.z);
    paint.nrm.push(normal.x, normal.y, normal.z);
    paint.uv.push((cell.x + q.s * cell.w) / paint.w, 1 - (cell.y + q.t * cell.h) / paint.h);
  }));
  // Two triangles a cell, wound to face the way the skin faces.
  const P = (k) => new THREE.Vector3().fromArray(paint.pos, (base + k) * 3);
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      const facing = P(c).sub(P(a)).cross(P(b).sub(P(a)));
      const out = grid[i][j].n.clone().add(grid[i + 1][j + 1].n);
      if (facing.dot(out) >= 0) paint.index.push(base + a, base + c, base + b, base + b, base + c, base + d);
      else paint.index.push(base + a, base + b, base + c, base + b, base + d, base + c);
    }
  }
}

// The cells of the atlas, packed in shelves across its width, tallest first; gives its height.
function pack(cells) {
  const order = [...cells].sort((a, b) => b.h - a.h);
  let x = PAD;
  let y = PAD;
  let shelf = 0;
  for (const cell of order) {
    if (x + cell.w + PAD > ATLAS) {
      x = PAD;
      y += shelf + PAD;
      shelf = 0;
    }
    cell.x = x;
    cell.y = y;
    x += cell.w + PAD;
    shelf = Math.max(shelf, cell.h);
  }
  return Math.ceil((y + shelf + PAD) / 64) * 64;
}

///////////////
// Where the skin is
///////////////

const lerp = (a, b, k) => a + (b - a) * k;

// The pod at z, `turn` round from the top (PI / 2 the port flank): the point and its outward normal.
function pod(z, turn) {
  const p = skin(z, turn);
  const e = 0.01;
  const a = new THREE.Vector3(...skin(z + e, turn)).sub(new THREE.Vector3(...skin(z - e, turn)));
  const b = new THREE.Vector3(...skin(z, turn + e)).sub(new THREE.Vector3(...skin(z, turn - e)));
  const n = b.cross(a).normalize();
  if (n.dot(new THREE.Vector3(p[0], p[1] - section(z).cy, 0)) < 0) n.negate();
  return { p, n: n.toArray() };
}

// The boom at z, `turn` round from the top: a tapering tube rising toward the tail.
function boom(z, turn) {
  const k = (BOOM.z0 - z) / (BOOM.z0 - BOOM.z1);
  const r = lerp(BOOM.r0, BOOM.r1, k);
  const n = [Math.sin(turn), Math.cos(turn), 0];
  return { p: [r * n[0], lerp(BOOM.y0, BOOM.y1, k) + r * n[1], z], n };
}

// A nacelle (side 1 port, -1 starboard) at z, `turn` round from its top toward +x.
function nacelle(side, z, turn) {
  const n = [Math.sin(turn), Math.cos(turn), 0];
  return { p: [side * POD.x + POD.r * n[0], POD.y + POD.r * n[1], z], n };
}

// The beam's leading and trailing edges at a distance u out from the middle, from its planform.
const LEAD = [BEAM.plan[0], BEAM.plan[1], BEAM.plan[2]];
const TRAIL = [BEAM.plan[5], BEAM.plan[4], BEAM.plan[3]];
function edge(points, u) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    if (u <= x1 || i === points.length - 2) return lerp(z0, z1, Math.min(1, Math.max(0, (u - x0) / (x1 - x0))));
  }
  return points[points.length - 1][1];
}
const lead = (u) => edge(LEAD, u);
const trail = (u) => edge(TRAIL, u);
const mid = (u) => (lead(u) + trail(u)) / 2;
const span = (u) => (u - BEAM.root.x) / (BEAM.tip.x - BEAM.root.x);
const beamTop = (u) => lerp(BEAM.root.y + BEAM.root.thick / 2, BEAM.tip.y + BEAM.tip.thick / 2, span(u));
const beamUnder = (u) => lerp(BEAM.root.y - BEAM.root.thick / 2, BEAM.tip.y - BEAM.tip.thick / 2, span(u));

///////////////
// Painting
///////////////

const INK = '22, 24, 27';                           // the lettering and the bands, as rgb
const LINE = 'rgba(52, 56, 62, 0.55)';              // a panel line
const RIVET = 'rgba(70, 72, 76, 0.65)';             // a rivet head
const SOOT = '34, 28, 24';                          // soot and oil, as rgb
const GRIT = '#3B3F45';                             // the non-slip walk

// Words fitted to a box w by h pixels, centred at x, y and turned by `turn`: as big as the box
// lets them be, and never past it.
function letter(pen, words, x, y, w, h, { color = PAL.black, weight = 700, turn = 0, italic = false, track = 0.08 } = {}) {
  const style = (px) => `${italic ? 'italic ' : ''}${weight} ${px}px ${FACE}`;
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.font = style(h);
  pen.letterSpacing = `${h * track}px`;
  const wide = pen.measureText(words).width || 1;
  const px = Math.min(h, (h * w) / wide);
  pen.font = style(px);
  pen.letterSpacing = `${px * track}px`;
  pen.fillStyle = color;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, 0, 0);
  pen.letterSpacing = '0px';
  pen.restore();
}

// One of kit's painters, which draw into a box from (0, 0), put in a box centred at x, y and turned,
// and kept inside it (kit's hazard runs its stripes a box's height past either end).
function boxed(pen, painter, x, y, w, h, turn = 0) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.translate(-w / 2, -h / 2);
  pen.beginPath();
  pen.rect(0, 0, w, h);
  pen.clip();
  painter(pen, w, h);
  pen.restore();
}

function line(pen, points, width, color = LINE) {
  if (color === LINE) return;                       // the model's own seams are the panel lines now
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.lineCap = 'butt';
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

// A row of rivet heads from a to b, about `step` pixels apart.
function rivets(pen, [x0, y0], [x1, y1], step, r) {
  if (r >= 0) return;                               // the model's fastener rows are real; none drawn over them
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  pen.fillStyle = RIVET;
  for (let i = 0; i <= n; i += 1) {
    pen.beginPath();
    pen.arc(lerp(x0, x1, i / n), lerp(y0, y1, i / n), r, 0, TAU);
    pen.fill();
  }
}

// A quarter-turn fastener: a bright head and its slot.
function fastener(pen, x, y, r) {
  pen.fillStyle = 'rgba(150, 152, 156, 0.9)';
  pen.strokeStyle = 'rgba(40, 42, 46, 0.9)';
  pen.lineWidth = Math.max(0.6, r * 0.3);
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.stroke();
  line(pen, [[x - r * 0.7, y - r * 0.7], [x + r * 0.7, y + r * 0.7]], Math.max(0.6, r * 0.35), 'rgba(30, 32, 36, 0.9)');
}

// An access panel: its outline with rounded corners and fasteners along its long sides.
function panel(pen, x, y, w, h, r) {
  if (r >= 0) return;                               // the model's access doors stand proud; none drawn over them
  pen.strokeStyle = 'rgba(46, 50, 56, 0.8)';
  pen.lineWidth = Math.max(1, r * 0.5);
  pen.beginPath();
  pen.roundRect(x, y, w, h, Math.min(w, h) * 0.12);
  pen.stroke();
  const along = Math.max(1, Math.round(w / (h * 0.9)));
  for (let i = 0; i <= along; i += 1) {
    for (const fy of [y + r * 1.6, y + h - r * 1.6]) fastener(pen, x + r * 1.6 + ((w - r * 3.2) * i) / along, fy, r);
  }
}

// A filler cap: a flush ring, the cap with its wing, the word under it in a small red box.
function cap(pen, x, y, r, word) {
  pen.fillStyle = 'rgba(176, 178, 180, 1)';
  pen.strokeStyle = `rgba(${INK}, 0.9)`;
  pen.lineWidth = Math.max(1, r * 0.18);
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.stroke();
  pen.fillStyle = 'rgba(120, 124, 128, 1)';
  pen.beginPath();
  pen.arc(x, y, r * 0.62, 0, TAU);
  pen.fill();
  line(pen, [[x - r * 0.5, y], [x + r * 0.5, y]], r * 0.28, 'rgba(60, 62, 66, 1)');
  if (word) boxed(pen, boxedWord(word, PAL.red), x, y + r * 2.1, r * 2.6, r * 1.1);
}

// A louvred vent: slots across a framed plate.
function louvre(pen, x, y, w, h, slots) {
  if (slots >= 0) return;                           // the model's louvres are real; none drawn over them
  pen.fillStyle = 'rgba(120, 124, 130, 0.9)';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(40, 44, 50, 0.9)';
  pen.lineWidth = Math.max(1, h * 0.05);
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = 'rgba(26, 28, 32, 0.95)';
  for (let i = 0; i < slots; i += 1) pen.fillRect(x + w * 0.1, y + (h * (i + 0.3)) / slots, w * 0.8, (h * 0.42) / slots);
}

// A soft stain round x, y, and a streak from a to b fading as it runs.
function smudge(pen, x, y, rx, ry, rgb, alpha) {
  pen.save();
  pen.translate(x, y);
  pen.scale(1, ry / rx);
  const glow = pen.createRadialGradient(0, 0, 0, 0, 0, rx);
  glow.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  glow.addColorStop(1, `rgba(${rgb}, 0)`);
  pen.fillStyle = glow;
  pen.beginPath();
  pen.arc(0, 0, rx, 0, TAU);
  pen.fill();
  pen.restore();
}
function streak(pen, [x0, y0], [x1, y1], wide, rgb, alpha) {
  const fade = pen.createLinearGradient(x0, y0, x1, y1);
  fade.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  fade.addColorStop(1, `rgba(${rgb}, 0)`);
  pen.strokeStyle = fade;
  pen.lineWidth = wide;
  pen.lineCap = 'round';
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}

// Stripes across a band: `rows` of [from, to, colour] down its height (0 to 1).
const bands = (rows) => (pen, w, h) => {
  for (const [a, b, color] of rows) {
    pen.fillStyle = color;
    pen.fillRect(0, a * h, w, (b - a) * h);
  }
};

///////////////
// The pictures
///////////////

// The pod's flank, as seen from that side (side 1 port, nose to the left; -1 starboard, nose to the
// right): the cheat line, the badge and name on the nose, panel lines and rivets, the access
// panels, the filler cap, the vent and its streak, a little grime toward the belly.
const FLANK = { z0: -1.80, z1: 2.88, y0: 0.76, y1: 1.70, ppm: 240 };
const cheat = (z) => 1.13 + 0.20 * Math.min(1, Math.max(0, (-0.95 - z) / 0.85)) ** 1.6;  // the cheat line's middle: level under the beam, rising into the waist
function flankPicture(side) {
  const k = FLANK.ppm;
  const X = (z) => (side > 0 ? FLANK.z1 - z : z - FLANK.z0) * k;
  const Y = (y) => (FLANK.y1 - y) * k;
  const left = (a, b) => Math.min(X(a), X(b));                  // the left edge in the picture of a span from z a to z b
  return (pen) => {
    // Grime toward the belly, darkest under the waist.
    for (let z = FLANK.z0; z < FLANK.z1; z += 0.25) smudge(pen, X(z), Y(bellyAt(z) + 0.05), 0.30 * k, 0.07 * k, SOOT, 0.10);
    // Panel lines: the nose cap and the forward bay, the lower longeron; rivets along them and
    // beside the hull's own grooves at the windscreen's foot, the hinge and the waist.
    for (const z of [2.58, 1.98]) {
      line(pen, [[X(z), Y(topAt(z) - 0.02)], [X(z), Y(bellyAt(z) + 0.02)]], 0.006 * k);
      rivets(pen, [X(z - 0.025), Y(topAt(z) - 0.06)], [X(z - 0.025), Y(bellyAt(z) + 0.06)], 0.045 * k, 0.0045 * k);
    }
    for (const z of [OPENING.z1 - 0.03, OPENING.z0 - 0.03, -1.13]) rivets(pen, [X(z), Y(Math.min(1.60, topAt(z) - 0.06))], [X(z), Y(bellyAt(z) + 0.07)], 0.045 * k, 0.0045 * k);
    line(pen, [[X(2.30), Y(0.94)], [X(-1.45), Y(0.94)]], 0.005 * k);
    rivets(pen, [X(2.25), Y(0.915)], [X(-1.40), Y(0.915)], 0.05 * k, 0.004 * k);
    // The access panels: the forward bay behind the chin window, a battery or avionics bay aft.
    panel(pen, left(1.62, 1.96), Y(1.035), 0.34 * k, 0.12 * k, 0.008 * k);
    panel(pen, left(-1.25, -1.56), Y(1.10), 0.31 * k, 0.12 * k, 0.008 * k);
    letter(pen, side > 0 ? 'BATT' : 'AVNX', X(-1.405), Y(1.04), 0.16 * k, 0.03 * k, { color: `rgba(${INK}, 0.85)`, weight: 600 });
    // A vent low on the flank by the brace's foot, and its streaks aft.
    louvre(pen, left(-0.62, -0.92), Y(1.035), 0.30 * k, 0.07 * k, 5);
    for (let i = 0; i < 4; i += 1) streak(pen, [X(-0.92), Y(1.02 - i * 0.015)], [X(-1.55 - 0.08 * i), Y(1.01 - i * 0.02)], 0.012 * k, SOOT, 0.22);
    // The filler cap high on the waist, fuel to port and oxygen to starboard, its stain aft.
    streak(pen, [X(-1.42), Y(1.40)], [X(-1.78), Y(1.39)], 0.04 * k, SOOT, 0.14);
    cap(pen, X(-1.42), Y(1.42), 0.03 * k, side > 0 ? 'FUEL' : 'OXY');
    // Ground power on the starboard flank, the earthing point to port.
    if (side < 0) {
      panel(pen, left(0.48, 0.70), Y(1.03), 0.22 * k, 0.09 * k, 0.007 * k);
      letter(pen, 'EXT PWR', X(0.59), Y(0.955), 0.18 * k, 0.025 * k, { color: `rgba(${INK}, 0.9)`, weight: 600 });
    } else {
      letter(pen, 'GND', X(0.60), Y(0.965), 0.07 * k, 0.025 * k, { color: `rgba(${INK}, 0.9)`, weight: 600 });
      fastener(pen, X(0.60), Y(1.0), 0.010 * k);
    }
    // The cheat line: a black pinstripe, the yellow, a black pinstripe; from a point at the nose
    // aft under the beam, sweeping up into the waist band.
    const run = [];
    for (let z = 2.86; z >= FLANK.z0 - 0.02; z -= 0.04) run.push(z);
    const strip = (lo, hi, color, from = 2.86) => {
      const along = run.filter((z) => z <= from);
      const taper = (z) => Math.min(1, (from - z) / 0.35);
      pen.fillStyle = color;
      pen.beginPath();
      along.forEach((z, i) => (i ? pen.lineTo(X(z), Y(cheat(z) + hi * taper(z))) : pen.moveTo(X(z), Y(cheat(z)))));
      [...along].reverse().forEach((z) => pen.lineTo(X(z), Y(cheat(z) + lo * taper(z))));
      pen.closePath();
      pen.fill();
    };
    strip(-0.034, -0.022, PAL.black, 2.80);
    strip(-0.019, 0.019, PAL.accent);
    strip(0.022, 0.034, PAL.black, 2.80);
    // The badge on the nose: a yellow hexagon in a black rim, three black bars across it and a sting
    // at its foot; the name beside it, aft.
    const bx = X(2.30);
    const by = Y(1.285);
    const br = 0.082 * k;
    const hex = (r) => {
      pen.beginPath();
      for (let i = 0; i < 6; i += 1) pen.lineTo(bx + r * Math.cos(Math.PI / 6 + (i * TAU) / 6), by + r * Math.sin(Math.PI / 6 + (i * TAU) / 6));
      pen.closePath();
    };
    hex(br);
    pen.fillStyle = PAL.black;
    pen.fill();
    hex(br * 0.8);
    pen.fillStyle = PAL.accent;
    pen.fill();
    pen.save();
    hex(br * 0.8);
    pen.clip();
    pen.fillStyle = PAL.black;
    for (const dy of [-0.34, 0, 0.34]) pen.fillRect(bx - br, by + (dy - 0.09) * br, br * 2, 0.18 * br);
    pen.restore();
    pen.fillStyle = PAL.black;
    pen.beginPath();
    pen.moveTo(bx - 0.16 * br, by + 0.62 * br);
    pen.lineTo(bx + 0.16 * br, by + 0.62 * br);
    pen.lineTo(bx, by + 1.0 * br);
    pen.closePath();
    pen.fill();
    letter(pen, 'WASP', (X(2.17) + X(1.70)) / 2, Y(1.285), 0.44 * k, 0.085 * k, { italic: true, weight: 800, track: 0.12 });
    // Nothing over the chin window, and to port nothing over the canopy release's door.
    const w0 = NOSE_WINDOW.z0 - 0.03;
    const w1 = NOSE_WINDOW.z1 + 0.05;
    pen.clearRect(left(w0, w1), Y(NOSE_WINDOW.y1 + 0.02), (w1 - w0) * k, (NOSE_WINDOW.y1 + 0.02 - FLANK.y0) * k);
    if (side > 0) {
      const half = RELEASE.size / 2 + 0.02;
      pen.clearRect(left(RELEASE.at[2] - half, RELEASE.at[2] + half), Y(RELEASE.at[1] + half), 2 * half * k, 2 * half * k);
    }
  };
}

// The anti-glare panel over the nose's upper skin, seen from above (nose up): from the coaming
// forward, narrowing to a rounded point short of the pitot (frame 07).
const TOPVIEW = { x: 0.5, z0: 1.40, z1: 2.75, ppm: 110 };
function glarePicture(pen) {
  const k = TOPVIEW.ppm;
  const X = (x) => (TOPVIEW.x - x) * k;
  const Y = (z) => (TOPVIEW.z1 - z) * k;
  const rim = [[GLARE.z0 + 0.02, 0.40], [1.75, 0.385], [2.05, 0.33], [2.30, 0.24], [2.48, 0.13]];
  pen.fillStyle = '#202328';
  pen.beginPath();
  rim.forEach(([z, x], i) => (i ? pen.lineTo(X(x), Y(z)) : pen.moveTo(X(x), Y(z))));
  pen.quadraticCurveTo(X(0.05), Y(GLARE.z1 + 0.06), X(0), Y(GLARE.z1 + 0.06));
  pen.quadraticCurveTo(X(-0.05), Y(GLARE.z1 + 0.06), X(-0.13), Y(2.48));
  [...rim].reverse().forEach(([z, x]) => pen.lineTo(X(-x), Y(z)));
  pen.closePath();
  pen.fill();
  pen.strokeStyle = PAL.black;
  pen.lineWidth = 0.008 * k;
  pen.stroke();
}

// The waist band, the nacelles' bands and the boom's rings: stripes across the band, read along it.
const waistPicture = bands([[0, 0.17, PAL.black], [0.17, 0.83, PAL.accent], [0.83, 1, PAL.black]]);
const lipPicture = bands([[0, 0.33, PAL.black], [0.54, 0.71, PAL.black]]);
const ringsPicture = bands([0, 1, 2, 3, 4, 5, 6].map((i) => [i / 7, (i + 1) / 7, i % 2 ? PAL.accent : PAL.black]));

// The fin from its side (1 port, nose left; -1 starboard, nose right), drawn to its outline: the
// band across it near the top, WASP 01 forward of the rudder, the rudder's NO PUSH, rivet rows
// along the spar and the root and beside the rudder's hinge line.
const FINVIEW = { z0: -5.24, z1: -3.78, y0: 1.50, y1: 2.76, ppm: 210 };
function finPicture(side) {
  const k = FINVIEW.ppm;
  const X = (z) => (side > 0 ? FINVIEW.z1 - z : z - FINVIEW.z0) * k;
  const Y = (y) => (FINVIEW.y1 - y) * k;
  const [lo, , , hi] = FIN.outline;
  const front = (y) => lerp(lo[0], hi[0], (y - lo[1]) / (hi[1] - lo[1]));      // the leading edge's z at height y
  return (pen) => {
    pen.save();
    pen.beginPath();
    FIN.outline.forEach(([z, y], i) => (i ? pen.lineTo(X(z), Y(y)) : pen.moveTo(X(z), Y(y))));
    pen.closePath();
    pen.clip();
    // The band on the yellow fin: black between white pinstripes, parallel to the tip and dropping a
    // little toward the trailing edge.
    const bandY = (z, up) => 2.33 + up + (z + 4.40) * 0.11;
    const strip = (a, b, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.moveTo(X(-3.6), Y(bandY(-3.6, a)));
      pen.lineTo(X(-5.4), Y(bandY(-5.4, a)));
      pen.lineTo(X(-5.4), Y(bandY(-5.4, b)));
      pen.lineTo(X(-3.6), Y(bandY(-3.6, b)));
      pen.closePath();
      pen.fill();
    };
    strip(0, 0.014, PAL.hull);
    strip(0.026, 0.150, PAL.black);
    strip(0.162, 0.176, PAL.hull);
    rivets(pen, [X(front(1.62) - 0.10), Y(1.62)], [X(front(2.62) - 0.10), Y(2.62)], 0.05 * k, 0.0045 * k);
    rivets(pen, [X(front(1.62) - 0.02), Y(1.615)], [X(FIN.outline[1][0] + 0.04), Y(1.615)], 0.05 * k, 0.0045 * k);
    for (const dz of [0.03, -0.03]) rivets(pen, [X(FIN.rudder + dz), Y(1.62)], [X(FIN.rudder + dz), Y(2.64)], 0.06 * k, 0.004 * k);
    line(pen, [[X(FIN.rudder), Y(1.56)], [X(FIN.rudder), Y(2.70)]], 0.006 * k, 'rgba(30, 32, 36, 0.75)');
    const fore = front(1.93) - 0.05;
    const aft = FIN.rudder + 0.05;
    boxed(pen, (p, w, h) => registration(p, w, h), (X(fore) + X(aft)) / 2, Y(1.93), Math.abs(X(fore) - X(aft)), 0.13 * k);
    boxed(pen, boxedWord('NO PUSH'), X((FIN.rudder + FIN.outline[1][0]) / 2 - 0.01), Y(1.72), 0.20 * k, 0.05 * k);
    pen.restore();
  };
}

// The tailplane from above (nose up), drawn to its outline: yellow tips with a black edge, the
// elevator's hinge line.
const PLANEVIEW = { x: 0.90, z0: -5.22, z1: -4.40, ppm: 110 };
function planePicture(pen) {
  const k = PLANEVIEW.ppm;
  const X = (x) => (PLANEVIEW.x - x) * k;
  const Y = (z) => (PLANEVIEW.z1 - z) * k;
  const { half, root, tip } = FIN.plane;
  pen.save();
  pen.beginPath();
  [[-half, tip[0]], [0, root[0]], [half, tip[0]], [half, tip[1]], [0, root[1]], [-half, tip[1]]].forEach(([x, z], i) => (i ? pen.lineTo(X(x), Y(z)) : pen.moveTo(X(x), Y(z))));
  pen.closePath();
  pen.clip();
  for (const s of [-1, 1]) {
    pen.fillStyle = PAL.accent;
    pen.fillRect(Math.min(X(s * half), X(s * (half - 0.16))), 0, 0.16 * k, Y(PLANEVIEW.z0));
    pen.fillStyle = PAL.black;
    pen.fillRect(Math.min(X(s * (half - 0.16)), X(s * (half - 0.18))), 0, 0.02 * k, Y(PLANEVIEW.z0));
    const hinge = (x) => lerp(lerp(root[0], tip[0], Math.abs(x) / half), lerp(root[1], tip[1], Math.abs(x) / half), 0.68);
    line(pen, [[X(s * 0.06), Y(hinge(0.06))], [X(s * half), Y(hinge(half))]], 0.006 * k, 'rgba(30, 32, 36, 0.7)');
  }
  pen.restore();
}

// The beam from above or below, both nose up: from above the port beam is on the left, from below
// on the right. Gives where a point u out from the middle and at z falls in the picture.
const BEAMVIEW = { u0: 0.50, u1: 3.10, z0: -1.14, z1: 0.36 };
function beamView(side, top, k) {
  const flip = (top && side > 0) || (!top && side < 0);
  return (u, z) => [(flip ? BEAMVIEW.u1 - u : u - BEAMVIEW.u0) * k, (BEAMVIEW.z1 - z) * k];
}

// The yellow tip and its yellow-black edge; the spar and rib lines with their rivets.
function beamCommon(pen, at, k) {
  const tip = 2.74;
  const deep = (BEAMVIEW.z1 - BEAMVIEW.z0) * k;
  const [ex] = at(tip, 0);
  const [fx] = at(BEAMVIEW.u1, 0);
  pen.fillStyle = PAL.accent;
  pen.fillRect(Math.min(ex, fx), 0, Math.abs(fx - ex), deep);
  for (const c of [0.25, 0.68]) {
    const from = at(0.62, lerp(lead(0.62), trail(0.62), c));
    const to = at(tip - 0.06, lerp(lead(tip - 0.06), trail(tip - 0.06), c));
    line(pen, [from, to], 0.005 * k);
    rivets(pen, [from[0], from[1] + 0.02 * k], [to[0], to[1] + 0.02 * k], 0.05 * k, 0.004 * k);
  }
  for (const u of [1.10, 1.70, 2.25]) {
    line(pen, [at(u, lead(u) - 0.03), at(u, trail(u) + 0.03)], 0.004 * k);
    rivets(pen, at(u + 0.02, lead(u) - 0.05), at(u + 0.02, trail(u) + 0.05), 0.05 * k, 0.0035 * k);
  }
  boxed(pen, (p, w, h) => hazard(p, w, h, w * 0.6), at(tip - 0.025, 0)[0], deep / 2, 0.05 * k, deep, 0);
}

// The registration along the beam, its letters' tops toward the nose, on the line half way between
// the edges.
function beamWords(pen, at, k, from = 1.28, to = 2.62, tall = 0.29) {
  const [x0, y0] = at(from, mid(from));
  const [x1, y1] = at(to, mid(to));
  boxed(pen, (p, w, h) => registration(p, w, h), (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0), tall * k, Math.atan2(y1 - y0, x1 - x0));
}

// The walk as the bays part lays it in the room (bays.js, walkway: the strake's pad, the strip out
// along the beam, the engine's pad, and the yellow-black ribbon down its two outer edges), so the
// hull seen from the hangar and the room seen aboard show one walk. Points are [u out, z].
const WALK = {
  strake: [[0.72, 0.16], [1.0, 0.16], [1.4, -0.26], [1.4, -0.88], [0.82, -1.0], [0.72, -1.0]],
  from: [1.2, -0.618],
  to: [3.0, 0.017],
  half: 0.2,
  end: { u: [2.6, 3.02], z: [-0.26, 0.26] },
  ribbon: 0.035,                                    // the edge ribbon's width
};
function walkOutline() {
  const { from, to, half, end } = WALK;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const d = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const n = [-d[1], d[0]];
  const side = (p, s) => [p[0] + n[0] * s * half, p[1] + n[1] * s * half];
  const zAt = (u, s) => {
    const [su, sz] = side(from, s);
    return sz + ((u - su) * d[1]) / d[0];
  };
  return {
    pads: [
      WALK.strake,
      [side(from, -1), side(to, -1), side(to, 1), side(from, 1)],
      [[end.u[0], end.z[0]], [end.u[1], end.z[0]], [end.u[1], end.z[1]], [end.u[0], end.z[1]]],
    ],
    edges: [
      [[0.72, 0.16], [1.0, 0.16], [1.4, -0.26], [1.4, zAt(1.4, 1)], [end.u[0], zAt(end.u[0], 1)], [end.u[0], end.z[1]], [end.u[1], end.z[1]]],
      [[0.72, -1.0], [0.82, -1.0], [1.4, -0.88], [1.4, zAt(1.4, -1)], [end.u[0], zAt(end.u[0], -1)], [end.u[0], end.z[0]], [end.u[1], end.z[0]]],
    ],
  };
}

// The port beam's top: the non-slip walk on the strake and out along the beam to the engine, with a
// yellow-black edge, scuffed where boots land; NO STEP forward of it.
function walkPicture(pen, at, k) {
  const { pads, edges } = walkOutline();
  const trace = (points) => {
    pen.beginPath();
    points.forEach(([u, z], i) => (i ? pen.lineTo(...at(u, z)) : pen.moveTo(...at(u, z))));
  };
  // The grit, and its light and dark specks only where it is.
  pen.fillStyle = GRIT;
  for (const pad of pads) {
    trace(pad);
    pen.closePath();
    pen.fill();
  }
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 1400; i += 1) {
    const [x, y] = at(lerp(0.70, 3.04, hash(i * 3 + 1)), lerp(-1.02, 0.28, hash(i * 3 + 2)));
    pen.fillStyle = hash(i * 3 + 3) > 0.5 ? 'rgba(110, 114, 120, 0.55)' : 'rgba(20, 22, 26, 0.55)';
    pen.fillRect(x, y, 1.2, 1.2);
  }
  pen.restore();
  // The edge ribbons over it: yellow, black dashes across.
  pen.lineJoin = 'miter';
  pen.lineCap = 'square';
  for (const [color, dash] of [[PAL.accent, []], [PAL.black, [0.028 * k, 0.028 * k]]]) {
    pen.strokeStyle = color;
    pen.lineWidth = WALK.ribbon * k;
    pen.setLineDash(dash);
    for (const edge of edges) {
      trace(edge);
      pen.stroke();
    }
  }
  pen.setLineDash([]);
  // Boot scuffs where the feet land: off the sill's step down, along the walk, by the engine.
  const steps = [[ROOT.at[0], ROOT.at[2] - 0.08], [1.05, -0.40], [1.30, -0.62], [1.62, -0.48], [1.96, -0.36], [2.30, -0.23], [2.62, -0.10], [2.82, 0.04], [2.78, 0.18]];
  steps.forEach(([u, z], i) => {
    const [x, y] = at(u + (hash(i + 40) - 0.5) * 0.06, z + (hash(i + 50) - 0.5) * 0.06);
    smudge(pen, x, y, 0.11 * k, 0.06 * k, '12, 12, 14', 0.45);
    smudge(pen, x + 0.03 * k, y - 0.02 * k, 0.05 * k, 0.03 * k, '150, 150, 150', 0.18);
  });
  // Scuffs on the white just off the walk's inner edge, along the strake by the step down.
  for (let i = 0; i < 9; i += 1) {
    const [x, y] = at(0.62 + hash(i + 60) * 0.06, lerp(0.15, -0.95, hash(i + 70)));
    streak(pen, [x, y], [x + (hash(i + 80) - 0.5) * 0.08 * k, y + 0.05 * k], 0.012 * k, '70, 70, 72', 0.35);
  }
  // NO STEP on the beam forward of the walk.
  const [nx, ny] = at(1.92, 0.04);
  const [mx, my] = at(2.32, 0.11);
  boxed(pen, boxedWord('NO STEP'), (nx + mx) / 2, (ny + my) / 2, 0.30 * k, 0.075 * k, Math.atan2(my - ny, mx - nx));
}

// A nacelle's outboard side, unrolled (side 1 port, nose to the left; -1 starboard, nose to the
// right; its top at the picture's top): panel lines at the cowl's ends with their rivets, a lower
// seam, the oil cap, an access door, a vent with its soot, the intake warning, streaks aft.
const NACVIEW = { z0: -0.40, z1: 1.74, t0: 0.30, t1: 2.55, ppm: 150 };
function nacellePicture(side) {
  const k = NACVIEW.ppm;
  const X = (z) => (side > 0 ? NACVIEW.z1 - z : z - NACVIEW.z0) * k;
  const Y = (turn) => (turn - NACVIEW.t0) * POD.r * k;
  const left = (a, b) => Math.min(X(a), X(b));
  return (pen) => {
    for (const z of [1.30, 0.55, -0.20]) {
      line(pen, [[X(z), Y(NACVIEW.t0)], [X(z), Y(NACVIEW.t1)]], 0.005 * k);
      for (const dz of [0.025, -0.025]) rivets(pen, [X(z + dz), Y(NACVIEW.t0 + 0.05)], [X(z + dz), Y(NACVIEW.t1 - 0.05)], 0.045 * k, 0.0042 * k);
    }
    line(pen, [[X(NACVIEW.z1), Y(2.05)], [X(NACVIEW.z0), Y(2.05)]], 0.005 * k);
    rivets(pen, [X(NACVIEW.z1 - 0.05), Y(2.10)], [X(NACVIEW.z0 + 0.05), Y(2.10)], 0.05 * k, 0.004 * k);
    panel(pen, left(0.72, 1.12), Y(1.68), 0.40 * k, 0.11 * k, 0.008 * k);
    louvre(pen, left(0.02, 0.30), Y(2.20), 0.28 * k, 0.07 * k, 4);
    for (let i = 0; i < 3; i += 1) streak(pen, [X(0.02), Y(2.22 + i * 0.05)], [X(-0.40), Y(2.25 + i * 0.07)], 0.014 * k, SOOT, 0.28);
    for (let i = 0; i < 6; i += 1) {
      const turn = lerp(0.6, 2.4, hash(i + 90 + side * 7));
      streak(pen, [X(-0.18), Y(turn)], [X(-0.40), Y(turn + 0.03)], (0.008 + 0.01 * hash(i + 100)) * k, SOOT, 0.30);
    }
    streak(pen, [X(0.95), Y(1.10)], [X(0.30), Y(1.16)], 0.03 * k, SOOT, 0.16);
    cap(pen, X(0.95), Y(1.08), 0.028 * k, side > 0 ? 'HYD' : 'OIL');  // the port engine's oil is under its cowl
    // DANGER at the intake: a red chevron pointing at it and the warning in red.
    const cx = X(1.53);
    const cy = Y(1.20);
    const ahead = side > 0 ? -1 : 1;                // toward the nose in the picture
    pen.fillStyle = PAL.red;
    pen.beginPath();
    pen.moveTo(cx + ahead * 0.06 * k, cy);
    pen.lineTo(cx - ahead * 0.02 * k, cy - 0.06 * k);
    pen.lineTo(cx - ahead * 0.02 * k, cy - 0.035 * k);
    pen.lineTo(cx + ahead * 0.025 * k, cy);
    pen.lineTo(cx - ahead * 0.02 * k, cy + 0.035 * k);
    pen.lineTo(cx - ahead * 0.02 * k, cy + 0.06 * k);
    pen.closePath();
    pen.fill();
    boxed(pen, smallPrint(['DANGER', 'INTAKE'], PAL.red), cx - ahead * 0.14 * k, cy, 0.18 * k, 0.09 * k);
    // Nothing over the navigation lamp.
    pen.clearRect(left(0.30, 0.60), Y(Math.PI / 2 - 0.22), 0.30 * k, 0.44 * POD.r * k);
  };
}

// The soot on each nacelle's tail where the exhaust curls back over the nozzle's lip, unrolled round
// it (its front at the picture's top, the lip at its foot): dark and sharp-edged at the lip, a short
// fan of tongues running forward from it, the cowl's own paint clear ahead of them.
const HEAT = { z0: -0.52, z1: -0.24 };
function heatPicture(pen, w, h) {
  const fade = pen.createLinearGradient(0, h * 0.55, 0, h);
  fade.addColorStop(0, `rgba(${SOOT}, 0)`);
  fade.addColorStop(0.55, `rgba(${SOOT}, 0.35)`);
  fade.addColorStop(1, `rgba(${SOOT}, 0.85)`);
  pen.fillStyle = fade;
  pen.fillRect(0, h * 0.55, w, h * 0.45);
  const tongues = 36;
  pen.fillStyle = `rgba(${SOOT}, 0.42)`;
  for (let i = 0; i < tongues; i += 1) {
    const x = ((i + 0.5 + 0.4 * (hash(i + 120) - 0.5)) / tongues) * w;
    const half = (w / tongues) * (0.22 + 0.18 * hash(i + 140));
    const tip = h * (0.30 + 0.28 * hash(i + 130));
    pen.beginPath();
    pen.moveTo(x - half, h);
    pen.lineTo(x, tip);
    pen.lineTo(x + half, h);
    pen.closePath();
    pen.fill();
  }
}

///////////////
// The markings
///////////////

export function build(g) {
  const surface = surfaceOf(g);

  // ---- the cells of the atlas, each a picture and its size in pixels ----
  const cell = (name, w, h, draw) => ({ name, w: Math.round(w), h: Math.round(h), draw });
  const flanks = [1, -1].map((side) => cell(`flank ${side > 0 ? 'port' : 'starboard'}`, (FLANK.z1 - FLANK.z0) * FLANK.ppm, (FLANK.y1 - FLANK.y0) * FLANK.ppm, flankPicture(side)));
  const glare = cell('glare', 2 * TOPVIEW.x * TOPVIEW.ppm, (TOPVIEW.z1 - TOPVIEW.z0) * TOPVIEW.ppm, glarePicture);
  const waist = cell('waist', 64, 32, waistPicture);
  const lips = cell('lips', 64, 32, lipPicture);
  const rings = cell('rings', 32, 96, ringsPicture);
  const boomCell = cell('boom', 0.96 * 320, 0.19 * 320, (pen, w, h) => registration(pen, w, h));
  const fins = [1, -1].map((side) => cell(`fin ${side > 0 ? 'port' : 'starboard'}`, (FINVIEW.z1 - FINVIEW.z0) * FINVIEW.ppm, (FINVIEW.y1 - FINVIEW.y0) * FINVIEW.ppm, finPicture(side)));
  const plane = cell('tailplane', 2 * PLANEVIEW.x * PLANEVIEW.ppm, (PLANEVIEW.z1 - PLANEVIEW.z0) * PLANEVIEW.ppm, planePicture);
  const BEAMPPM = { top: 170, under: 120 };
  const beamCell = (side, face) => {
    const k = BEAMPPM[face];
    const at = beamView(side, face === 'top', k);
    return cell(`beam ${face} ${side > 0 ? 'port' : 'starboard'}`, (BEAMVIEW.u1 - BEAMVIEW.u0) * k, (BEAMVIEW.z1 - BEAMVIEW.z0) * k, (pen) => {
      beamCommon(pen, at, k);
      if (face === 'top' && side > 0) walkPicture(pen, at, k);
      if (face === 'top' && side < 0) {
        beamWords(pen, at, k);
        const [nx, ny] = at(0.95, 0.02);
        const [mx, my] = at(1.30, 0.04);
        boxed(pen, boxedWord('NO STEP'), nx, ny, 0.26 * k, 0.065 * k, Math.atan2(my - ny, mx - nx));
      }
      if (face === 'under' && side > 0) beamWords(pen, at, k, 1.30, 2.62, 0.26);
    });
  };
  const beams = { top: [1, -1].map((side) => beamCell(side, 'top')), under: [1, -1].map((side) => beamCell(side, 'under')) };
  const nacs = [1, -1].map((side) => cell(`nacelle ${side > 0 ? 'port' : 'starboard'}`, (NACVIEW.z1 - NACVIEW.z0) * NACVIEW.ppm, (NACVIEW.t1 - NACVIEW.t0) * POD.r * NACVIEW.ppm, nacellePicture(side)));
  const heat = cell('heat', TAU * POD.r * 70, (HEAT.z1 - HEAT.z0) * 70, heatPicture);
  const cells = [...flanks, glare, waist, lips, rings, boomCell, ...fins, plane, ...beams.top, ...beams.under, ...nacs, heat];
  const tall = pack(cells);

  // ---- the decals, laid on the hull in the order they are drawn ----
  const paint = { pos: [], nrm: [], uv: [], index: [], w: ATLAS, h: tall, settled: {} };

  // The flanks: stations fore and aft, closer where the nose curves, and turns round each section.
  const ZS = [2.88, 2.60, 2.30, 1.95, OPENING.z1, 0.85, 0.20, OPENING.z0, -1.10, -1.45, FLANK.z0];
  const TS = [0.80, 1.10, 1.40, 1.70, 2.00, 2.30];
  [1, -1].forEach((side, n) => lay(paint, surface, flanks[n], ZS.length - 1, TS.length - 1, (i, j) => {
    const q = pod(ZS[i], side * TS[j]);
    const s = (side > 0 ? FLANK.z1 - q.p[2] : q.p[2] - FLANK.z0) / (FLANK.z1 - FLANK.z0);
    return { ...q, s, t: (FLANK.y1 - q.p[1]) / (FLANK.y1 - FLANK.y0) };
  }, { reach: 0.08, tol: 0.06 }));

  // The anti-glare panel on the nose's upper skin.
  const GZ = [GLARE.z0 + 0.02, 1.70, 1.98, 2.25, 2.50, 2.70];
  const GT = [-0.8, -0.5, -0.22, -0.05, 0.05, 0.22, 0.5, 0.8];  // none on the top seam's groove, whose floor would pull the panel under the skin
  lay(paint, surface, glare, GZ.length - 1, GT.length - 1, (i, j) => {
    const q = pod(GZ[i], GT[j]);
    return { ...q, s: (TOPVIEW.x - q.p[0]) / (2 * TOPVIEW.x), t: (TOPVIEW.z1 - q.p[2]) / (TOPVIEW.z1 - TOPVIEW.z0) };
  }, { reach: 0.08, tol: 0.06 });

  // The beams: span stations out from the root, the chord between the edges, the top level at the
  // walk and the underside rising to the tip.
  const US = { top: [0.56, 1.05, 1.55, 2.05, 2.55, 3.03], under: [0.62, 1.10, 1.58, 2.06, 2.54, 3.03] };
  const CS = [0.05, 0.5, 0.94];
  for (const face of ['top', 'under']) {
    [1, -1].forEach((side, n) => {
      const at = beamView(side, face === 'top', BEAMPPM[face]);
      const c = beams[face][n];
      lay(paint, surface, c, US[face].length - 1, CS.length - 1, (i, j) => {
        const u = US[face][i];
        const z = lerp(lead(u), trail(u), CS[j]);
        const [px, py] = at(u, z);
        return { p: [side * u, face === 'top' ? beamTop(u) : beamUnder(u), z], n: [0, face === 'top' ? 1 : -1, 0], s: px / c.w, t: py / c.h };
      }, { reach: 0.10, tol: 0.10 });
    });
  }

  // The fin both sides, its grid fitted to its outline: stations from the leading edge to the
  // rudder's hinge line and from there to the trailing edge, at three heights; the sides curve
  // with the fin's section, which the rays follow.
  const [[fz0, fy0], [tz0], [tz1, fy1], [fz1]] = FIN.outline;
  const finFront = (y) => lerp(fz0, fz1, (y - fy0) / (fy1 - fy0));
  const finBack = (y) => lerp(tz0, tz1, (y - fy0) / (fy1 - fy0));
  const FC = [[0.03, 0], [0.25, 0], [0.55, 0], [0.97, 0], [0.06, 1], [0.55, 1], [0.96, 1]];
  const FY = [fy1 - 0.02, (fy0 + fy1) / 2, fy0 + 0.02];
  [1, -1].forEach((side, n) => lay(paint, surface, fins[n], FC.length - 1, FY.length - 1, (i, j) => {
    const [f, aft] = FC[i];
    const z = aft ? lerp(FIN.rudder, finBack(FY[j]), f) : lerp(finFront(FY[j]), FIN.rudder, f);
    return {
      p: [side * FIN.thick * 0.4, FY[j], z],
      n: [side, 0, 0],
      s: (side > 0 ? FINVIEW.z1 - z : z - FINVIEW.z0) / (FINVIEW.z1 - FINVIEW.z0),
      t: (FINVIEW.y1 - FY[j]) / (FINVIEW.y1 - FINVIEW.y0),
    };
  }, { reach: 0.10, tol: 0.05 }));
  // The tailplane's top, fitted to its planform: across its span, and along each chord where its
  // section curves.
  const { half: wing, root, tip } = FIN.plane;
  const PX = [-wing + 0.02, -0.30, 0.30, wing - 0.02];
  const PC = [0.06, 0.25, 0.55, 0.95];
  lay(paint, surface, plane, PX.length - 1, PC.length - 1, (i, j) => {
    const k = Math.abs(PX[i]) / wing;
    const z = lerp(lerp(root[0], tip[0], k), lerp(root[1], tip[1], k), PC[j]);
    return {
      p: [PX[i], FIN.plane.y + FIN.plane.thick * 0.4, z],
      n: [0, 1, 0],
      s: (PLANEVIEW.x - PX[i]) / (2 * PLANEVIEW.x),
      t: (PLANEVIEW.z1 - z) / (PLANEVIEW.z1 - PLANEVIEW.z0),
    };
  }, { reach: 0.08, tol: 0.05 });

  // The registration along the boom both sides, nose-first: from the port side it reads aft, from
  // the starboard forward. Its rows run down the boom's side either side of the middle.
  const BZ = [-2.42, -2.66, -2.90, -3.14, -3.38];
  const BT = [-0.55, -0.33, -0.11, 0.11, 0.33, 0.55];
  const length = BZ[0] - BZ[BZ.length - 1];
  [1, -1].forEach((side) => lay(paint, surface, boomCell, BZ.length - 1, BT.length - 1, (i, j) => ({
    ...boom(BZ[i], side * (Math.PI / 2 + BT[j])),
    s: side > 0 ? (BZ[0] - BZ[i]) / length : (BZ[i] - BZ[BZ.length - 1]) / length,
    t: j / (BT.length - 1),
  }), { reach: 0.08, tol: 0.04, proud: 0.004 }));

  // Bands all the way round: the waist, the boom's rings ahead of the fin, each nacelle behind its
  // lip, and the heat stain on each nacelle's tail.
  const round = (c, segments, zs, at, proud) => lay(paint, surface, c, zs.length - 1, segments, (i, j) => ({
    ...at(zs[i], (j / segments) * TAU),
    s: j / segments,
    t: i / (zs.length - 1),
  }), { reach: 0.08, tol: 0.05, proud });
  // 24 points round: with fewer each chord's bulge lifts the band clear of the tube as a sleeve.
  round(waist, 24, [-1.80, -2.02], pod, 0.006);
  round(rings, 24, [-3.44, -3.82], boom, 0.003);
  for (const side of [1, -1]) round(lips, 24, [1.94, 1.70], (z, turn) => nacelle(side, z, turn), 0.005);
  for (const side of [1, -1]) round(heat, 24, [HEAT.z1, HEAT.z0], (z, turn) => nacelle(side, z, turn), 0.004);

  // Each nacelle's outboard side.
  const NZ = [NACVIEW.z1, 1.22, 0.70, 0.15, NACVIEW.z0];
  const NT = [NACVIEW.t0, 0.86, 1.42, 1.99, NACVIEW.t1];
  [1, -1].forEach((side, n) => lay(paint, surface, nacs[n], NZ.length - 1, NT.length - 1, (i, j) => ({
    ...nacelle(side, NZ[i], side * NT[j]),
    s: (side > 0 ? NACVIEW.z1 - NZ[i] : NZ[i] - NACVIEW.z0) / (NACVIEW.z1 - NACVIEW.z0),
    t: (NT[j] - NACVIEW.t0) / (NACVIEW.t1 - NACVIEW.t0),
  }), { reach: 0.08, tol: 0.05, proud: 0.006 }));

  // ---- one mesh: the atlas drawn once, lit like the hull it lies on ----
  const mesh = decal(g, ATLAS / 64, tall / 64, (pen) => {
    for (const c of cells) {
      pen.save();
      pen.translate(c.x, c.y);
      pen.beginPath();
      pen.rect(0, 0, c.w, c.h);
      pen.clip();
      c.draw(pen, c.w, c.h);
      pen.restore();
    }
  }, {}, 64);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(paint.pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(paint.nrm, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(paint.uv, 2));
  geometry.setIndex(paint.index);
  geometry.computeBoundingSphere();
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  const map = mesh.material.map;
  mesh.material.dispose();
  mesh.material = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.5, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mesh.name = 'markings';
  mesh.userData.budget = HULL_BUDGET.markings;
  mesh.userData.settled = paint.settled;            // for each picture, how many of its points the rays set on the hull, of how many
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return {};
}
