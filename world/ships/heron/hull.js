// The Heron's hull, outside: the body in its four sections with the ring bands at their breaks, the
// nose cap and its antennas, the glazing seen from outside, the three fins that are its legs with
// their oleo struts and dish pads, the thruster quads and the nozzles at the fin roots, the docking
// port, the radiators, the livery and the markings, and the landing and navigation lights
// (design.md, "Silhouette and scale").
//
// What this file gives, as every hull part does (body.js puts them together):
//   build(g, m, view)        builds into the hull group and returns what idle moves
//   idle(t, own, state)      every frame aboard: the legs' stroke, the sway, the radiators and the
//                            lights, for what the ship is doing (plan.js flightState)
//
// The body is a square with its corners chamfered (plan.js CHAMFER), its half width at each height
// read off PROFILE, so every side between two stations of PROFILE is one flat piece. Each side is
// laid as a shape with its openings cut out of it: the canopy, the quarter-lights, the chin windows
// and the overhead pane where the pilot's eye sees through the flight deck's glass (GLASS, through
// toShip), the mid deck's two ports, the crew hatch and the recess the lift folds into. The livery
// is painted on a picture of each section laid round its eight sides, so the lettering, the soot and
// the seams lie where they are drawn. Everything is gathered into a few heaps by material, so the
// hull draws in a few dozen calls. Weathering is placed by kit.js hash, never at random.
//
// What the glass shows from outside is modelled, not painted: behind the canopy a stand-in of the
// flight deck (its walls, floor and ceiling, the light strip and the trim, the ribs, the helm seat's
// back and headrest in its yoke, the console's top with its lit strip, the racks' faces and the
// sight), behind the portholes one of the mid deck (the galley lockers, the ladder, the bench), and
// behind the open crew hatch a shallow lit airlock (the inner hatch, the keypad, the grab bars and
// the two suit racks, each suit hung empty by its shoulders off the floor, its helmet on a shelf of
// its own). Each is placed by toShip from the room's own numbers, and each is one mesh drawn in one
// picture with its light painted in (paintInside), so it costs a draw call apiece.
//
// What sits in the crew section (its skin, the windows, the rooms behind them, the hatch's frame, the
// dock) is left out of pictures taken from inside it (kit.js watched, plan.js inCrew), so the rooms
// see out through their own glass; the open hatch's lit airlock is left out of pictures taken from the
// cage's column and the gangway too, where the room's own airlock shows through the doorway.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { PROFILE, CHAMFER, SECTIONS, BAND, FINS, RCS, NOSE, DOCK, RADIATORS, LIGHTS, MARKS, GLASS, HELM, HALF, CORNER, GROW, SILL, HATCH, RECESS, BOOM, CAGE, DECKS, CEILING, LAYOUT, STATE, octagon, halfAt, reachAt, toShip, inCrew, inColumn } from './plan.js';
import { LIVERY, ACCENT, FACE as TYPE, hash, bin, block, rod, mesh, unit, hullMaterials, watched } from './kit.js';
import { read, hull } from '../hullglb.js';

const MODEL = await read(new URL('./hull.glb', import.meta.url));  // the hull as Blender modelled it

const PI = Math.PI;
const TAU = PI * 2;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const K = (2 - CHAMFER) / Math.SQRT2;         // a chamfer's distance from the axis, in half widths
const STUD = ['+u', '-u', '+v', '-v', '-w'];  // a bolt's head: only its face shows
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const turnOf = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

///////////////
// The body's sides
///////////////

// The eight sides going round from the +z face: each with its bearing, its outward normal, its
// tangent (to the right, seen from outside), how far it stands from the axis and how wide it is
// either side of its middle, both in half widths of the section.
const SIDES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const a = (i * PI) / 4;
  const face = i % 2 === 0;
  return { i, a, face, n: [Math.sin(a), 0, Math.cos(a)], t: [Math.cos(a), 0, -Math.sin(a)], out: face ? 1 : K, half: face ? 1 - CHAMFER : CHAMFER / Math.SQRT2 };
});
const sideAt = (a) => SIDES.reduce((best, s) => (turnOf(s.a, a) < turnOf(best.a, a) ? s : best));

// A point on side s at [u, y], `o` metres out from it.
function onSide(s, u, y, o = 0) {
  const d = s.out * halfAt(y) + o;
  return [s.n[0] * d + s.t[0] * u, y, s.n[2] * d + s.t[2] * u];
}

// How a section's picture is laid round the body: a column for each side going round from the +z
// face's left edge, each as wide as that side is at the section's foot (where it is widest), laid a
// metre to a metre so nothing drawn on it is bent by the taper. `across(s, u)` is how far along
// the picture a point u of side s is, 0 to 1.
function layout([y0]) {
  const widest = halfAt(y0);
  const start = [];
  let total = 0;
  for (const s of SIDES) {
    start.push(total);
    total += 2 * s.half * widest;
  }
  return { total, across: (s, u) => (start[s.i] + s.half * widest + u) / total };
}

// The pilot's eye, in the hull.
const EYE = toShip(HELM.eye);

// Where the line from the pilot's eye through the room's point p meets side s of the body: [u, y].
// The hull's windows are cut there, so what is glass inside is glass outside.
function seen(s, p) {
  const q = toShip(p);
  const d = q.map((v, k) => v - EYE[k]);
  const at = (k) => EYE.map((v, j) => v + d[j] * k);
  const off = (k) => {
    const a = at(k);
    return a[0] * s.n[0] + a[2] * s.n[2] - s.out * halfAt(a[1]);
  };
  let [lo, hi] = [0.2, 6];
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (off(mid) < 0) lo = mid;
    else hi = mid;
  }
  const a = at(hi);
  return [a[0] * s.t[0] + a[2] * s.t[2], a[1]];
}

///////////////
// Outlines on a side, [u, y]
///////////////

// The signed area of an outline; going round anticlockwise (u to the right, y up) it is positive.
const area = (pts) => pts.reduce((sum, p, i) => sum + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0) / 2;
const ccw = (pts) => (area(pts) < 0 ? [...pts].reverse() : pts);
const middle = (pts) => [pts.reduce((sum, p) => sum + p[0], 0) / pts.length, pts.reduce((sum, p) => sum + p[1], 0) / pts.length];
const box2 = (u0, u1, y0, y1) => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];

// The outline grown outward by `by` all round, its corners mitred.
function grow(pts, by) {
  const n = pts.length;
  const out = (a, b) => {
    const [du, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(du, dy) || 1;
    return [dy / l, -du / l];
  };
  return pts.map((p, i) => {
    const n1 = out(pts[(i + n - 1) % n], p);
    const n2 = out(p, pts[(i + 1) % n]);
    const k = by / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
}

// A rectangle with rounded corners, and a circle, going round anticlockwise.
function rounded(u0, u1, y0, y1, r, steps = 3) {
  const pts = [];
  const corner = (cu, cy, from) => {
    for (let k = 0; k <= steps; k += 1) {
      const a = from + (k / steps) * (PI / 2);
      pts.push([cu + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(u1 - r, y0 + r, -PI / 2);
  corner(u1 - r, y1 - r, 0);
  corner(u0 + r, y1 - r, PI / 2);
  corner(u0 + r, y0 + r, PI);
  return pts;
}
const circle = (cu, cy, r, n = 16) => Array.from({ length: n }, (_, k) => [cu + r * Math.cos((k / n) * TAU), cy + r * Math.sin((k / n) * TAU)]);

///////////////
// Heaps
///////////////

// One triangle, its own normal turned toward `facing`.
function tri(into, a, b, c, facing, uvs = [[0, 0], [1, 0], [1, 1]]) {
  let n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
  let order = [0, 1, 2];
  if (dot(n, facing) < 0) {
    n = scale(n, -1);
    order = [0, 2, 1];
  }
  const corners = [a, b, c];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...n);
    into.uv.push(...uvs[k]);
  }
}

// Four corners as two triangles, each with its own normal (for pieces that are not quite flat).
function four(into, [a, b, c, d], facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  tri(into, a, b, c, facing, [uvs[0], uvs[1], uvs[2]]);
  tri(into, a, c, d, facing, [uvs[0], uvs[2], uvs[3]]);
}

// A three.js geometry put into a heap, moved by `matrix`; `flip` lays it facing the other way.
function take(into, geometry, matrix = null, flip = false) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const uv = g.attributes.uv?.array;
  const count = g.attributes.position.count;
  const order = flip ? [0, 2, 1] : [0, 1, 2];
  const sign = flip ? -1 : 1;
  for (let v = 0; v < count; v += 3) {
    for (const k of order) {
      const i = v + k;
      into.position.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      into.normal.push(sign * n[i * 3], sign * n[i * 3 + 1], sign * n[i * 3 + 2]);
      into.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0);
    }
  }
  g.dispose();
  geometry.dispose();
}

// The matrix that stands a three.js piece made along +y at `at`, its axis along `axis`.
function along(at, axis = UP) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(axis)));
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(1, 1, 1));
}

// The same for a flat piece made facing +z (a circle, a ring), turned to face `axis`.
const facing = (at, axis) => along(at, axis).multiply(new THREE.Matrix4().makeRotationX(-PI / 2));

// A tube from a to b, radius r0 at a and r1 at b.
function tube(into, a, b, r0, r1 = r0, sides = 8, open = false) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  take(into, new THREE.CylinderGeometry(r1, r0, Math.hypot(...d), sides, 1, open), along(add(a, d, 0.5), d));
}

// A small nozzle at `at` pointing along `dir`: its bell outside and its throat dark inside.
function nozzle(bins, at, dir, long, r0, r1, sides = 8) {
  const d = unit(dir);
  tube(bins.metal, at, add(at, d, long), r0, r1, sides, true);
  take(bins.soot, new THREE.CircleGeometry(r1 * 0.92, sides), facing(add(at, d, long * 0.35), d));
}

// The flat piece of side s through `outline` with `holes` cut from it, `o` out from the side, its
// texture laid by uv(u, y).
function onFace(into, s, outline, holes, o, uv) {
  const shape = new THREE.Shape(outline.map(([u, y]) => new THREE.Vector2(u, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, y]) => new THREE.Vector2(u, y))));
  const g = new THREE.ShapeGeometry(shape);
  const p = g.attributes.position;
  const index = g.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const flat = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]);
    const at = flat.map(([u, y]) => onSide(s, u, y, o));
    tri(into, at[0], at[1], at[2], s.n, flat.map(([u, y]) => uv(u, y)));
  }
  g.dispose();
}

// The sides of an opening through side s, along its outline, from o0 to o1 out from the side,
// facing into the opening (or out of it).
function reveal(into, s, outline, o0, o1, inward = true) {
  const pts = ccw(outline);
  const c = middle(pts);
  for (let i = 0; i < pts.length; i += 1) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const toward = unit(add(onSide(s, c[0], c[1]), onSide(s, mid[0], mid[1]), -1));
    four(into, [onSide(s, a[0], a[1], o0), onSide(s, b[0], b[1], o0), onSide(s, b[0], b[1], o1), onSide(s, a[0], a[1], o1)], inward ? toward : scale(toward, -1));
  }
}

///////////////
// Pictures
///////////////

// Where a point [u, y] of side i falls on a section's picture W by H: its columns go round the body
// from the +z face's left edge, its rows down from the section's top.
function sheet([y0, y1], W, H) {
  const lay = layout([y0, y1]);
  return {
    at: (i, u, y) => [lay.across(SIDES[i], u) * W, (1 - (y - y0) / (y1 - y0)) * H],
    ppmY: H / (y1 - y0),
    ppmX: () => W / lay.total,
    W,
    H,
  };
}

// Words centred on [u, y] of side i, `tall` metres in capitals, no wider than `wide`.
function words(pen, sh, text, i, u, y, tall, colour, { wide = 9, weight = 800, track = 0 } = {}) {
  const [px, py] = sh.at(i, u, y);
  pen.save();
  pen.translate(px, py + (tall * sh.ppmY) / 2);
  pen.scale(sh.ppmX(y) / sh.ppmY, 1);
  pen.font = `${weight} ${Math.round((tall * sh.ppmY) / 0.72)}px ${TYPE}`;
  pen.letterSpacing = `${track}px`;
  pen.fillStyle = colour;
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  pen.fillText(text, 0, 0, wide * sh.ppmY);
  pen.letterSpacing = '0px';
  pen.restore();
}

// A path through [u, y] points of side i.
function trace(pen, sh, i, pts, close = true) {
  pen.beginPath();
  pts.forEach(([u, y], k) => {
    const [px, py] = sh.at(i, u, y);
    if (k) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  });
  if (close) pen.closePath();
}

// Seams with rivets along them, and each panel between them a shade lighter or darker. `split(s)` is
// where side s is cut across, as fractions of its half width from -1 to 1: a face down its middle
// unless told otherwise.
const MIDDLE = (s) => (s.face ? [-1, 0, 1] : [-1, 1]);
function seams(pen, sh, [y0, y1], rows, tone, seam, rivet, seed, split = MIDDLE) {
  for (const s of SIDES) {
    const cols = split(s).map((f) => f * s.half);
    for (let r = 0; r < rows.length - 1; r += 1) {
      for (let c = 0; c < cols.length - 1; c += 1) {
        const k = hash(seed + s.i * 31 + r * 7 + c * 3);
        const [h0, h1] = [halfAt(rows[r]), halfAt(rows[r + 1])];
        pen.fillStyle = k < 0.5 ? `rgba(0,0,0,${(0.5 - k) * tone})` : `rgba(255,255,255,${(k - 0.5) * tone})`;
        trace(pen, sh, s.i, [[cols[c] * h0, rows[r]], [cols[c + 1] * h0, rows[r]], [cols[c + 1] * h1, rows[r + 1]], [cols[c] * h1, rows[r + 1]]]);
        pen.fill();
      }
    }
    pen.strokeStyle = seam;
    pen.lineWidth = Math.max(1.5, sh.ppmY * 0.008);
    for (const y of rows.slice(1, -1)) {
      trace(pen, sh, s.i, [[-s.half * halfAt(y), y], [s.half * halfAt(y), y]], false);
      pen.stroke();
    }
    for (const f of cols.slice(1, -1)) {
      trace(pen, sh, s.i, [[f * halfAt(y0), y0], [f * halfAt(y1), y1]], false);
      pen.stroke();
    }
    pen.fillStyle = rivet;
    for (const y of rows.slice(1, -1)) {
      for (let u = -s.half * halfAt(y) + 0.06; u < s.half * halfAt(y); u += 0.14) {
        const [px, py] = sh.at(s.i, u, y + 0.025);
        pen.fillRect(px - 1, py - 1, 2.2, 2.2);
      }
    }
    for (const f of cols.slice(1, -1)) {
      for (let y = y0 + 0.08; y < y1 - 0.04; y += 0.14) {
        const [px, py] = sh.at(s.i, f * halfAt(y) + 0.025, y);
        pen.fillRect(px - 1, py - 1, 2.2, 2.2);
      }
    }
  }
}

// Soot and grime: streaks running from height `from` up (rise > 0) or down, by hash; across the
// whole picture, or about where `spread` puts them.
function streaks(pen, sh, count, from, rise, colour, alpha, seed, spread = null) {
  for (let k = 0; k < count; k += 1) {
    const x = spread ? spread(hash(seed + k * 3.1)) : hash(seed + k * 3.1) * sh.W;
    const long = (0.25 + 0.75 * hash(seed + k * 5.7)) * Math.abs(rise) * sh.ppmY;
    const wide = (0.01 + 0.05 * hash(seed + k * 2.3)) * sh.ppmY;
    const y = sh.at(0, 0, from)[1];
    const end = rise > 0 ? y - long : y + long;
    const g = pen.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, `rgba(${colour},${alpha * (0.4 + 0.6 * hash(seed + k))})`);
    g.addColorStop(1, `rgba(${colour},0)`);
    pen.fillStyle = g;
    pen.fillRect(x - wide / 2, Math.min(y, end), wide, Math.abs(end - y));
  }
}

// The heron emblem: a plain silhouette of a standing wading bird in a ring, `r` metres the ring's
// radius, centred on [u, y] of side i. The Heron's own.
function emblem(pen, sh, i, u, y, r) {
  const [px, py] = sh.at(i, u, y);
  pen.save();
  pen.translate(px, py);
  pen.scale(sh.ppmX(y) * r, -sh.ppmY * r);
  pen.fillStyle = ACCENT;
  pen.beginPath();
  pen.arc(0, 0, 1, 0, TAU);
  pen.fill();
  pen.lineWidth = 0.09;
  pen.strokeStyle = '#F4F3EE';
  pen.beginPath();
  pen.arc(0, 0, 0.9, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#1E2024';
  pen.strokeStyle = '#1E2024';
  pen.lineWidth = 0.06;
  pen.beginPath();       // the legs, one bent back
  pen.moveTo(0.02, -0.12);
  pen.lineTo(-0.02, -0.72);
  pen.moveTo(0.1, -0.12);
  pen.lineTo(0.22, -0.42);
  pen.lineTo(0.12, -0.72);
  pen.stroke();
  pen.beginPath();       // the body and the tail
  pen.ellipse(0.12, 0.02, 0.36, 0.17, -0.3, 0, TAU);
  pen.fill();
  pen.beginPath();
  pen.moveTo(0.38, -0.08);
  pen.lineTo(0.62, -0.22);
  pen.lineTo(0.42, 0.04);
  pen.fill();
  pen.lineWidth = 0.09;  // the neck, the head and the long bill
  pen.beginPath();
  pen.moveTo(-0.14, 0.1);
  pen.quadraticCurveTo(-0.38, 0.28, -0.16, 0.42);
  pen.quadraticCurveTo(0.02, 0.54, -0.18, 0.62);
  pen.stroke();
  pen.beginPath();
  pen.arc(-0.2, 0.63, 0.07, 0, TAU);
  pen.fill();
  pen.lineWidth = 0.04;
  pen.beginPath();
  pen.moveTo(-0.24, 0.63);
  pen.lineTo(-0.66, 0.55);
  pen.stroke();
  pen.restore();
}

// The thrust section: dark heat-stained plate, soot running up from the base and the fin roots, the
// access panels, the registry, and the hazard band round its top.
function paintThrust(pen, W, H) {
  const sec = SECTIONS.thrust;
  const sh = sheet(sec, W, H);
  pen.fillStyle = LIVERY.skirt;
  pen.fillRect(0, 0, W, H);
  seams(pen, sh, sec, [sec[0], 2.35, 3.1, sec[1]], 0.12, 'rgba(10,10,10,0.55)', 'rgba(150,145,135,0.35)', 11);
  for (const [i, u0, u1] of [[2, -0.55, 0.45], [4, 0.45, 1.2], [4, -1.2, -0.45], [0, -1.05, -0.35]]) {
    pen.fillStyle = 'rgba(20,20,20,0.35)';
    trace(pen, sh, i, box2(u0, u1, 1.95, 3.25));
    pen.fill();
    pen.strokeStyle = 'rgba(160,155,145,0.45)';
    pen.lineWidth = 2;
    pen.stroke();
    pen.fillStyle = 'rgba(175,170,160,0.6)';
    for (const [u, y] of [[u0 + 0.05, 2.0], [u1 - 0.05, 2.0], [u0 + 0.05, 3.2], [u1 - 0.05, 3.2], [(u0 + u1) / 2, 2.0], [(u0 + u1) / 2, 3.2]]) {
      const [px, py] = sh.at(i, u, y);
      pen.fillRect(px - 2, py - 2, 4, 4);
    }
  }
  // Heat at the base: a brown-blue temper fading up.
  const heat = pen.createLinearGradient(0, H, 0, H * 0.45);
  heat.addColorStop(0, 'rgba(70,55,80,0.55)');
  heat.addColorStop(0.4, 'rgba(90,60,30,0.25)');
  heat.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = heat;
  pen.fillRect(0, 0, W, H);
  streaks(pen, sh, 220, sec[0], 2.1, '12,11,10', 0.75, 3);
  for (const a of FINS.bearings) {
    const s = sideAt(a);
    const u = reachAt(2.6, a) * (Math.sin(a) * s.t[0] + Math.cos(a) * s.t[2]);
    const [cx] = sh.at(s.i, u, 2.6);
    streaks(pen, sh, 50, sec[0], 2.4, '8,8,8', 0.85, 40 + a * 10, (k) => cx + (k - 0.5) * sh.ppmX(2.6) * 1.4);
  }
  for (const [i, u, tall, wide] of [[0, 0, 0.56, 2.0], [6, -0.38, 0.42, 1.0], [2, -0.05, 0.3, 0.9]]) words(pen, sh, MARKS.registry, i, u, 2.72, tall, '#D9D6CE', { wide, track: 2 });
  // The hazard band round the top, yellow and black.
  const [, top] = sh.at(0, 0, 3.92);
  const [, low] = sh.at(0, 0, 3.66);
  pen.fillStyle = LIVERY.hazard;
  pen.fillRect(0, top, W, low - top);
  pen.fillStyle = '#1B1C1E';
  const step = (low - top) * 1.6;
  for (let x = -step; x < W + step; x += step) {
    pen.beginPath();
    pen.moveTo(x, low);
    pen.lineTo(x + step / 2, low);
    pen.lineTo(x + step, top);
    pen.lineTo(x + step / 2, top);
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = 'rgba(0,0,0,0.5)';
  pen.fillRect(0, top - 2, W, 2);
  pen.fillRect(0, low, W, 2);
}

// The tank section: bare brushed metal, its weld seams, the beds the radiators fold down onto, and
// the fill and vent ports' small stencils.
function paintTank(pen, W, H) {
  const sec = SECTIONS.tank;
  const sh = sheet(sec, W, H);
  const g = pen.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#A9AFB5');
  g.addColorStop(1, '#8E959C');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 1400; k += 1) {
    const y = hash(k * 1.3 + 7) * H;
    const x = hash(k * 2.9 + 1) * W;
    const long = (0.1 + 0.9 * hash(k * 4.1)) * W * 0.25;
    pen.fillStyle = hash(k * 0.7) < 0.5 ? `rgba(255,255,255,${0.05 + 0.1 * hash(k)})` : `rgba(40,44,50,${0.04 + 0.08 * hash(k + 3)})`;
    pen.fillRect(x, y, long, 1);
  }
  seams(pen, sh, sec, [sec[0], 5.33, 6.66, 7.99, sec[1]], 0.08, 'rgba(70,74,80,0.7)', 'rgba(120,124,130,0.5)', 23);
  // The radiators' beds: dark panels with their manifolds, under where each panel lies.
  for (const { side, u0, u1 } of radiatorPanels()) {
    const [a, b] = [Math.min(u0, u1) - 0.03, Math.max(u0, u1) + 0.03];
    pen.fillStyle = '#3A3F45';
    trace(pen, sh, side, box2(a, b, RADIATORS.y[0] - 0.04, RADIATORS.y[1] + 0.04));
    pen.fill();
    pen.strokeStyle = LIVERY.foil;
    pen.lineWidth = 3;
    pen.stroke();
    pen.strokeStyle = '#6E757C';
    pen.lineWidth = 2;
    for (const y of [RADIATORS.y[0] + 0.12, RADIATORS.y[1] - 0.12]) {
      trace(pen, sh, side, [[a + 0.05, y], [b - 0.05, y]], false);
      pen.stroke();
    }
    for (let u = a + 0.1; u < b - 0.05; u += 0.12) {
      trace(pen, sh, side, [[u, RADIATORS.y[0] + 0.12], [u, RADIATORS.y[1] - 0.12]], false);
      pen.stroke();
    }
  }
  // Soot carried up from the thrust section.
  streaks(pen, sh, 120, sec[0], 0.9, '30,28,26', 0.35, 77);
  for (const [i, u, y, text] of [[0, 0.78, 5.25, 'PROP FILL'], [0, -0.78, 8.95, 'VENT'], [6, -0.7, 5.25, 'PROP FILL'], [2, 0.0, 8.95, 'VENT']]) {
    const [px, py] = sh.at(i, u, y + 0.16);
    pen.strokeStyle = '#3A3D42';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(px, py, sh.ppmY * 0.07, 0, TAU);
    pen.stroke();
    words(pen, sh, text, i, u, y, 0.06, LIVERY.stencil, { wide: 0.6, weight: 700 });
  }
}

// The front face's panels, cut off its middle so its openings do not line up as a face.
const FRONT = (s) => (s.i === 0 ? [-1, -0.42, 0.58, 1] : MIDDLE(s));

// The anti-glare visor round the glazing (the dark surround of a lander's windows, frames 10 and 11):
// one dark band across the front face from the canopy's top to the chin windows' foot, and round the
// quarter-lights on the chamfers either side, so the windows read as one band and not as eyes.
function visor(pen, sh, open) {
  const pad = 0.09;
  const span = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const front = open.glass.filter((w) => w.side === 0 && w.deck === 'flight').map((w) => span(w.outline));
  const [u0, u1] = [Math.min(...front.map((b) => b[0])) - pad, Math.max(...front.map((b) => b[1])) + pad];
  const [y0, y1] = [Math.min(...front.map((b) => b[2])) - pad, Math.max(...front.map((b) => b[3])) + pad];
  const top = front.find((b) => b[3] + pad >= y1);
  const shape = [[u0, y0], [u1, y0], [u1, top[2] - 0.02], [top[1] + pad, top[2] - 0.02], [top[1] + pad, y1], [top[0] - pad, y1], [top[0] - pad, top[2] - 0.02], [u0, top[2] - 0.02]];
  pen.fillStyle = '#2A2D32';
  trace(pen, sh, 0, shape);
  pen.fill();
  pen.strokeStyle = ACCENT;
  pen.lineWidth = Math.max(2, sh.ppmY * 0.012);
  trace(pen, sh, 0, grow(ccw(shape), 0.025));
  pen.stroke();
  for (const w of open.glass.filter((g) => g.side !== 0)) {
    const [a, b, c, d] = span(w.outline);
    const quarter = [[a - pad, c - pad], [b + pad, c - pad], [b + pad, d + pad], [a - pad, d + pad]];
    pen.fillStyle = '#2A2D32';
    trace(pen, sh, w.side, quarter);
    pen.fill();
    pen.strokeStyle = ACCENT;
    trace(pen, sh, w.side, grow(quarter, 0.025));
    pen.stroke();
  }
  // The visor's own panels: a seam down it off its middle and across it at the canopy's foot, with
  // their rivets; its registry, small, in white between the chin windows.
  pen.strokeStyle = 'rgba(95,100,108,0.9)';
  pen.lineWidth = Math.max(1.5, sh.ppmY * 0.008);
  const cut = -0.18;
  trace(pen, sh, 0, [[cut, y0], [cut, top[2] - 0.02]], false);
  pen.stroke();
  trace(pen, sh, 0, [[u0, top[2] - 0.02], [u1, top[2] - 0.02]], false);
  pen.stroke();
  pen.fillStyle = 'rgba(150,154,160,0.85)';
  for (let y = y0 + 0.05; y < top[2] - 0.04; y += 0.1) {
    const [px, py] = sh.at(0, cut + 0.03, y);
    pen.fillRect(px - 1.5, py - 1.5, 3, 3);
  }
  for (let u = u0 + 0.05; u < u1 - 0.02; u += 0.1) {
    const [px, py] = sh.at(0, u, top[2] - 0.05);
    pen.fillRect(px - 1.5, py - 1.5, 3, 3);
  }
  words(pen, sh, MARKS.registry, 0, 0.2, y0 + 0.2, 0.09, '#E4E3DC', { wide: 0.3, track: 3 });
  words(pen, sh, 'NO STEP', 0, 0.2, y0 + 0.08, 0.035, '#B9B8B2', { wide: 0.26, weight: 700 });
  // Scuffs on the dark: lighter streaks where hands and the boarding gear have rubbed it.
  for (let k = 0; k < 40; k += 1) {
    const [px, py] = sh.at(0, u0 + (u1 - u0) * hash(700 + k * 1.7), y0 + (y1 - y0) * hash(900 + k * 2.3));
    pen.fillStyle = `rgba(150,150,150,${0.05 + 0.08 * hash(k + 5)})`;
    pen.fillRect(px, py, 2 + 14 * hash(k + 9), 1.5);
  }
}

// A row of small stencils with the service port each names, across the front face under the
// portholes; the avionics access panel to the left of the radar, and the water fill to its right.
function stencils(pen, sh) {
  const row = [[-0.98, 'GSE 1'], [-0.6, 'O2'], [-0.28, 'N2 VENT'], [0.2, 'H2O'], [0.62, 'COOLANT'], [1.0, 'GSE 2']];
  for (const [u, text] of row) {
    const [px, py] = sh.at(0, u, 12.28);
    pen.strokeStyle = '#4A4D52';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(px, py, sh.ppmY * 0.035, 0, TAU);
    pen.stroke();
    pen.fillStyle = 'rgba(40,42,46,0.55)';
    pen.beginPath();
    pen.arc(px, py, sh.ppmY * 0.018, 0, TAU);
    pen.fill();
    words(pen, sh, text, 0, u, 12.15, 0.04, LIVERY.stencil, { wide: 0.3, weight: 700 });
  }
  pen.strokeStyle = 'rgba(70,72,76,0.75)';
  pen.lineWidth = 2;
  trace(pen, sh, 0, box2(-1.12, -0.72, 12.98, 13.66));
  pen.stroke();
  pen.fillStyle = 'rgba(120,120,114,0.9)';
  for (const [u, y] of [[-1.09, 13.01], [-0.75, 13.01], [-1.09, 13.63], [-0.75, 13.63], [-0.92, 13.01], [-0.92, 13.63], [-1.09, 13.32], [-0.75, 13.32]]) {
    const [px, py] = sh.at(0, u, y);
    pen.fillRect(px - 2, py - 2, 4, 4);
  }
  words(pen, sh, 'AVIONICS', 0, -0.92, 13.42, 0.045, LIVERY.stencil, { wide: 0.34, weight: 700 });
  words(pen, sh, 'ACCESS', 0, -0.92, 13.34, 0.035, LIVERY.stencil, { wide: 0.3, weight: 700 });
  const [fx, fy] = sh.at(0, 0.92, 13.36);
  pen.fillStyle = '#4A4D52';
  pen.beginPath();
  pen.arc(fx, fy, sh.ppmY * 0.07, 0, TAU);
  pen.fill();
  pen.fillStyle = '#C9C9C2';
  pen.beginPath();
  pen.arc(fx, fy, sh.ppmY * 0.05, 0, TAU);
  pen.fill();
  words(pen, sh, 'H2O FILL', 0, 0.92, 13.17, 0.035, LIVERY.stencil, { wide: 0.3, weight: 700 });
}

// The crew section: white, its panels and rivets, grime under the thruster quads and the windows,
// the visor round the glazing, the name, the emblem, the stencils, the rescue and lift stencils and
// the dock's keep-out ring.
function paintCrew(pen, W, H) {
  const sec = SECTIONS.crew;
  const sh = sheet(sec, W, H);
  pen.fillStyle = '#ECEBE6';
  pen.fillRect(0, 0, W, H);
  seams(pen, sh, sec, [sec[0], 10.62, 12.0, 13.5, 14.35, sec[1]], 0.06, 'rgba(150,150,144,0.85)', 'rgba(160,160,152,0.9)', 51, FRONT);
  visor(pen, sh, openings());
  stencils(pen, sh);
  // Grime: under each thruster quad, under the windows, and up from the band at the foot.
  for (const i of [1, 3, 5, 7]) {
    const [cx] = sh.at(i, 0, 15.3);
    streaks(pen, sh, 24, 15.2, -1.6, '95,90,82', 0.28, 90 + i * 13, (k) => cx + (k - 0.5) * sh.ppmX(15) * 0.5);
  }
  for (const [u, from] of [[0, 14.45], [0.86, 13.85], [-0.86, 13.85], [0.556, 12.55], [-0.556, 12.55]]) {
    const [cx] = sh.at(0, u, from);
    streaks(pen, sh, 6, from, -0.8, '110,105,98', 0.18, 300 + u * 40, (k) => cx + (k - 0.5) * sh.ppmX(from) * 0.5);
  }
  streaks(pen, sh, 140, sec[0], 0.6, '120,112,100', 0.14, 131);
  // The name on the canopy's face and on the hatch's face, block letters.
  words(pen, sh, MARKS.name, 0, 0, 11.32, 0.5, '#202329', { wide: 2.05, weight: 900, track: 6 });
  words(pen, sh, MARKS.name, 6, 0, 14.82, 0.34, '#202329', { wide: 1.6, weight: 900, track: 4 });
  // The emblem beside the hatch; the hatch's rescue markings: its cut-here line, the word and the
  // arrow to the hatch; the lift stencils under the booms' roots.
  emblem(pen, sh, 6, -0.93, 12.62, 0.17);
  pen.save();
  pen.setLineDash([sh.ppmY * 0.06, sh.ppmY * 0.04]);
  pen.strokeStyle = LIVERY.hazard;
  pen.lineWidth = sh.ppmY * 0.022;
  trace(pen, sh, 6, rounded(-HATCH.wide / 2 - 0.12, HATCH.wide / 2 + 0.12, SILL - 0.1, SILL + HATCH.high + 0.12, HATCH.corner + 0.1, 4));
  pen.stroke();
  pen.restore();
  words(pen, sh, 'CUT HERE', 6, 0, SILL + HATCH.high + 0.2, 0.05, '#4A4D52', { wide: 0.5 });
  words(pen, sh, 'RESCUE', 6, 0.86, 13.02, 0.075, '#B8461E', { wide: 0.34, weight: 900 });
  pen.fillStyle = '#B8461E';
  trace(pen, sh, 6, [[1.06, 12.84], [0.74, 12.84], [0.74, 12.79], [0.64, 12.87], [0.74, 12.95], [0.74, 12.9], [1.06, 12.9]]);
  pen.fill();
  words(pen, sh, 'PULL TO OPEN', 6, 0.86, 12.66, 0.04, '#4A4D52', { wide: 0.36 });
  for (const z of [-BOOM.z, BOOM.z]) words(pen, sh, 'LIFT', 6, z, BOOM.y - 0.42, 0.07, '#4A4D52', { wide: 0.3 });
  // The dock's keep-out ring.
  pen.save();
  pen.setLineDash([sh.ppmY * 0.05, sh.ppmY * 0.035]);
  pen.strokeStyle = LIVERY.hazard;
  pen.lineWidth = sh.ppmY * 0.02;
  trace(pen, sh, 2, circle(0, DOCK.y, DOCK.ring + 0.2, 40));
  pen.stroke();
  pen.restore();
  words(pen, sh, 'DOCKING', 2, 0, DOCK.y - DOCK.ring - 0.34, 0.06, '#4A4D52', { wide: 0.5 });
}

// The nose cone: white, a seam and a rivet row at each of its stations (PROFILE), where each row of
// its facets meets the next, and grime round the antennas at its top.
function paintNose(pen, W, H) {
  const sec = SECTIONS.nose;
  const sh = sheet(sec, W, H);
  pen.fillStyle = '#ECEBE6';
  pen.fillRect(0, 0, W, H);
  const rows = PROFILE.map(([y]) => y).filter((y) => y >= sec[0] && (y === sec[1] || y < sec[1] - 0.3));  // the last facet's short row, under the tip, has no seam of its own
  seams(pen, sh, sec, rows, 0.07, 'rgba(140,140,134,0.9)', 'rgba(150,150,144,0.8)', 61);
  const g = pen.createLinearGradient(0, 0, 0, H * 0.5);
  g.addColorStop(0, 'rgba(90,86,80,0.35)');
  g.addColorStop(1, 'rgba(90,86,80,0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H * 0.5);
}

// The fins' picture: a region for each side of each fin, so each reads the right way round: on a
// fin's -T side its picture runs out along the span, on its +T side back in.
const FIN_R = [1.85, 4.7];
const FIN_Y = [0.8, 7.8];
function finSheet(f, side, W, H) {
  const wide = W / 6;
  const x0 = (f * 2 + (side > 0 ? 1 : 0)) * wide;
  const at = (r, y) => {
    const k = (r - FIN_R[0]) / (FIN_R[1] - FIN_R[0]);
    return [x0 + (side > 0 ? 1 - k : k) * wide, (1 - (y - FIN_Y[0]) / (FIN_Y[1] - FIN_Y[0])) * H];
  };
  return { at, x0, wide, ppmX: wide / (FIN_R[1] - FIN_R[0]), ppmY: H / (FIN_Y[1] - FIN_Y[0]) };
}

// Each fin: white, its spars' seams and rivets, the rudder's seams by the trailing edge, soot over
// the lower part, the accent line by the tip, the dark leading edge, the registry and a stencil.
function paintFins(pen, W, H) {
  const { root, tip } = FINS;
  const lead = (k) => [root.r + (tip.r - root.r) * k, root.y[1] + (tip.y[1] - root.y[1]) * k];
  const trail = (k) => [root.r + (tip.r - root.r) * k, root.y[0] + (tip.y[0] - root.y[0]) * k];
  for (let f = 0; f < 3; f += 1) {
    for (const side of [-1, 1]) {
      const sh = finSheet(f, side, W, H);
      const path = (pts) => {
        pen.beginPath();
        pts.forEach(([r, y], k) => (k ? pen.lineTo(...sh.at(r, y)) : pen.moveTo(...sh.at(r, y))));
        pen.closePath();
      };
      const text = (line, r, y, tall, colour, wide, weight = 900) => {
        const [px, py] = sh.at(r, y);
        pen.save();
        pen.translate(px, py + (tall * sh.ppmY) / 2);
        pen.scale(sh.ppmX / sh.ppmY, 1);
        pen.font = `${weight} ${Math.round((tall * sh.ppmY) / 0.72)}px ${TYPE}`;
        pen.fillStyle = colour;
        pen.textAlign = 'center';
        pen.textBaseline = 'alphabetic';
        pen.fillText(line, 0, 0, wide * sh.ppmY);
        pen.restore();
      };
      pen.save();
      pen.beginPath();
      pen.rect(sh.x0, 0, sh.wide, H);
      pen.clip();
      pen.fillStyle = '#E8E7E1';
      pen.fillRect(sh.x0, 0, sh.wide, H);
      pen.strokeStyle = 'rgba(140,140,134,0.8)';
      pen.lineWidth = 2;
      for (const k of [0.35, 0.65]) {
        pen.beginPath();
        pen.moveTo(...sh.at(...lead(k)));
        pen.lineTo(...sh.at(...trail(k)));
        pen.stroke();
      }
      pen.fillStyle = 'rgba(150,150,142,0.9)';
      for (let s = 0.08; s < 0.95; s += 0.04) {
        for (const k of [0.04, 0.35, 0.65]) {
          const [lr, ly] = lead(k);
          const [, ty] = trail(k);
          const [px, py] = sh.at(lr, ly + (ty - ly) * s);
          pen.fillRect(px - 1, py - 1, 2.5, 2.5);
        }
      }
      pen.strokeStyle = 'rgba(60,62,66,0.9)';
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(...sh.at(2.3, 1.98));
      pen.lineTo(...sh.at(4.22, 1.58));
      pen.lineTo(...sh.at(4.22, 0.9));
      pen.moveTo(...sh.at(2.3, 1.98));
      pen.lineTo(...sh.at(2.3, 1.2));
      pen.stroke();
      pen.fillStyle = '#4A4D52';
      for (let k = 0.1; k < 1; k += 0.2) {
        const [px, py] = sh.at(2.3 + 1.92 * k, 1.98 - 0.4 * k);
        pen.fillRect(px - 5, py - 3, 10, 6);
      }
      const g = pen.createLinearGradient(0, sh.at(3, 0.9)[1], 0, sh.at(3, 3.6)[1]);
      g.addColorStop(0, 'rgba(25,23,21,0.75)');
      g.addColorStop(1, 'rgba(25,23,21,0)');
      pen.fillStyle = g;
      pen.fillRect(sh.x0, 0, sh.wide, H);
      for (let k = 0; k < 40; k += 1) {
        const r = root.r + 2.4 * hash(f * 100 + side * 7 + k * 1.7);
        const [px, py] = sh.at(r, 1.0);
        const long = (0.6 + 2.2 * hash(f * 50 + k * 3.3)) * sh.ppmY;
        const s = pen.createLinearGradient(0, py, 0, py - long);
        s.addColorStop(0, 'rgba(20,18,16,0.45)');
        s.addColorStop(1, 'rgba(20,18,16,0)');
        pen.fillStyle = s;
        pen.fillRect(px - 3, py - long, 6 + 10 * hash(k), long);
      }
      pen.fillStyle = ACCENT;
      path([[3.92, 0.5], [4.06, 0.5], [4.06, 8], [3.92, 8]]);
      pen.fill();
      pen.fillStyle = '#2B2D31';
      path([lead(0), lead(1), [lead(1)[0], lead(1)[1] - 0.24], [lead(0)[0], lead(0)[1] - 0.24]]);
      pen.fill();
      text(FINS.registry[f], 3.2, 3.15, 0.3, '#1F2226', 1.3);
      text('NO STEP', 3.25, 4.05, 0.075, '#4A4D52', 0.5, 700);
      pen.restore();
    }
  }
}

// Gold foil, crinkled: facets lighter and darker over the gold, a little copper, laid tiled.
function paintFoil(pen, W, H) {
  pen.fillStyle = LIVERY.foil;
  pen.fillRect(0, 0, W, H);
  const tones = ['rgba(246,222,140,0.55)', 'rgba(120,84,24,0.5)', 'rgba(255,240,190,0.45)', 'rgba(168,85,46,0.35)', 'rgba(90,60,18,0.4)'];
  for (let k = 0; k < 260; k += 1) {
    const x = hash(k * 1.9) * W;
    const y = hash(k * 3.7 + 2) * H;
    const r = (0.03 + 0.09 * hash(k * 5.3)) * W;
    pen.fillStyle = tones[Math.floor(hash(k * 7.1) * tones.length)];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + r * (hash(k + 0.1) - 0.5) * 2, y + r * hash(k + 0.2));
    pen.lineTo(x + r * hash(k + 0.3), y - r * (hash(k + 0.4) - 0.2));
    pen.closePath();
    pen.fill();
  }
}

// A radiator panel's face: tubes running its length between two manifolds.
function paintRadiator(pen, W, H) {
  pen.fillStyle = '#D9DCDD';
  pen.fillRect(0, 0, W, H);
  for (let x = 6; x < W - 4; x += 14) {
    pen.fillStyle = '#F2F3F3';
    pen.fillRect(x, 18, 5, H - 36);
    pen.fillStyle = '#9DA3A8';
    pen.fillRect(x + 5, 18, 2, H - 36);
  }
  pen.fillStyle = '#8C9298';
  pen.fillRect(0, 6, W, 12);
  pen.fillRect(0, H - 18, W, 12);
  pen.strokeStyle = '#6F767C';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, W - 3, H - 3);
}

// The rooms seen through the glass from outside share one picture, an atlas of 8 by 8 cells, each
// cell the face of one kind of thing with its light painted in: the walls lit from the strip over
// them and darker toward the floor, the tops of things lighter than their sides, so the one unlit
// material they are drawn in still shows every edge. CELL[name] is [column, row, wide, high] in cells.
const ATLAS = 512;
const GRID = ATLAS / 8;
const CELL = {
  wall: [0, 0, 2, 2], ceiling: [2, 0, 1, 1], floor: [3, 0, 1, 1], strip: [4, 0, 1, 1], trim: [5, 0, 1, 1], well: [6, 0, 1, 1], lamp: [7, 0, 1, 1],
  rib: [2, 1, 1, 1], ribSide: [3, 1, 1, 1], seat: [4, 1, 1, 1], seatSide: [5, 1, 1, 1], seatTop: [6, 1, 1, 1], grip: [7, 1, 1, 1],
  desk: [0, 2, 2, 1], deskFace: [2, 2, 2, 1], deskSide: [4, 2, 1, 1], metal: [5, 2, 1, 1], dark: [6, 2, 1, 1], keypad: [7, 2, 1, 1],
  rack: [0, 3, 2, 2], lockWall: [2, 3, 2, 2], lockHatch: [4, 3, 2, 2], locker: [6, 3, 2, 2],
  lockFloor: [0, 5, 1, 1], suit: [1, 5, 1, 1], suitSide: [2, 5, 1, 1], pack: [3, 5, 1, 1], helmet: [4, 5, 1, 1], shelf: [5, 5, 1, 1], packSide: [6, 5, 1, 1], wood: [7, 5, 1, 1],
};

// The uv of a point s, t (0 to 1 across and up) of cell `name`, kept a little inside its edges.
function cellAt(name, s, t) {
  const [c, r, w, h] = CELL[name];
  const e = 2 / ATLAS;
  return [c / 8 + e + s * (w / 8 - 2 * e), 1 - (r + h) / 8 + e + t * (h / 8 - 2 * e)];
}
const cellOf = (name) => [cellAt(name, 0, 0), cellAt(name, 1, 0), cellAt(name, 1, 1), cellAt(name, 0, 1)];

function paintInside(pen) {
  const at = (name) => {
    const [c, r, w, h] = CELL[name];
    return [c * GRID, r * GRID, w * GRID, h * GRID];
  };
  const fill = (name, top, bottom = top) => {
    const [x, y, w, h] = at(name);
    const g = pen.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    pen.fillStyle = g;
    pen.fillRect(x, y, w, h);
    return [x, y, w, h];
  };
  const rect = (x, y, w, h, colour) => {
    pen.fillStyle = colour;
    pen.fillRect(x, y, w, h);
  };
  const outline = (x, y, w, h, colour, width = 1.5) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.strokeRect(x, y, w, h);
  };
  const dot = (x, y, r, colour) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  };
  const hexes = (x, y, w, h, r, colour) => {
    pen.save();
    pen.beginPath();
    pen.rect(x, y, w, h);
    pen.clip();
    pen.strokeStyle = colour;
    pen.lineWidth = 1;
    for (let row = -1; row < h / (r * 1.5) + 1; row += 1) {
      for (let col = -1; col < w / (r * 1.73) + 1; col += 1) {
        const [cx, cy] = [x + col * r * 1.73 + (row % 2 ? r * 0.86 : 0), y + row * r * 1.5];
        pen.beginPath();
        for (let k = 0; k < 6; k += 1) pen.lineTo(cx + Math.cos((k / 6) * TAU + PI / 6) * r, cy + Math.sin((k / 6) * TAU + PI / 6) * r);
        pen.closePath();
        pen.stroke();
      }
    }
    pen.restore();
  };

  // The decks' walls: grey panels, riveted at their seams, lit from the strip at their top; the
  // ceiling quilted in hexagons; the grip floor.
  let [x, y, w, h] = fill('wall', '#DADCD8', '#A3A8A9');
  for (const [px, py, pw, ph] of [[4, 4, 58, 52], [66, 4, 58, 52], [4, 60, 58, 64], [66, 60, 58, 64]]) {
    outline(x + px, y + py, pw, ph, 'rgba(80,86,92,0.6)', 2);
    for (let k = 5; k < pw; k += 9) {
      dot(x + px + k, y + py + 4, 1.3, 'rgba(70,74,80,0.7)');
      dot(x + px + k, y + py + ph - 4, 1.3, 'rgba(70,74,80,0.7)');
    }
    for (let k = 12; k < ph - 6; k += 9) {
      dot(x + px + 4, y + py + k, 1.3, 'rgba(70,74,80,0.7)');
      dot(x + px + pw - 4, y + py + k, 1.3, 'rgba(70,74,80,0.7)');
    }
  }
  [x, y, w, h] = fill('ceiling', '#F2F3F0', '#D4D7D4');
  hexes(x, y, w, h, 7, 'rgba(130,136,140,0.4)');
  [x, y, w, h] = fill('floor', '#4B5159', '#353A40');
  for (let k = 0; k < 64; k += 8) for (let j = 0; j < 64; j += 8) rect(x + k + 3, y + j + 3, 2, 2, 'rgba(20,22,26,0.6)');
  fill('strip', '#F6F9FF', '#DFE8FF');
  fill('trim', ACCENT, '#9474E0');
  [x, y, w, h] = fill('well', '#2C3742', '#151C23');
  rect(x, y + h - 10, w, 10, '#DCE6FF');
  fill('lamp', '#FFFFFF', '#EEF3FF');

  // The ribs, the seat (cushion faces quilted, sides in shade, tops in light), the hand grips.
  fill('rib', '#C8CDD2', '#A5ABB1');
  fill('ribSide', '#8C9299', '#6C727A');
  [x, y, w, h] = fill('seat', '#626A74', '#40464F');
  for (let k = 10; k < 64; k += 13) {
    rect(x + 4, y + k, w - 8, 1.5, 'rgba(25,28,32,0.6)');
    rect(x + k, y + 4, 1.5, h - 8, 'rgba(25,28,32,0.45)');
  }
  outline(x + 3, y + 3, w - 6, h - 6, 'rgba(150,156,164,0.6)', 2);
  fill('seatSide', '#30353C', '#22262B');
  [x, y, w, h] = fill('seatTop', '#7A828C', '#5E666F');
  outline(x + 3, y + 3, w - 6, h - 6, 'rgba(40,44,50,0.5)', 2);
  [x, y, w, h] = fill('grip', '#2E3237', '#14171A');
  for (let k = 8; k < 64; k += 8) rect(x, y + k, w, 2, 'rgba(90,96,104,0.6)');

  // The console's top as the windows see it from above: the shelf's lamps, its keypad lit, a small
  // screen, and the amber strip along its edge toward the seat (the canvas's top).
  [x, y, w, h] = fill('desk', '#363C43', '#2A2F35');
  rect(x, y, w, 7, '#FFB627');
  rect(x + 8, y + 16, 34, 26, '#0E2A1C');
  rect(x + 11, y + 19, 28, 4, '#6DFFA8');
  rect(x + 11, y + 27, 20, 3, '#6DFFA8');
  rect(x + 11, y + 34, 24, 3, '#6DFFA8');
  for (let k = 0; k < 4; k += 1) for (let j = 0; j < 3; j += 1) rect(x + 52 + k * 9, y + 16 + j * 9, 7, 7, j === 0 ? '#DCE8F4' : '#9AA4AE');
  for (let k = 0; k < 6; k += 1) dot(x + 96 + (k % 3) * 9, y + 20 + Math.floor(k / 3) * 12, 3, ['#FFB627', '#6DFFA8', '#7CCBFF'][k % 3]);
  rect(x + 4, y + h - 12, w - 8, 6, '#24292E');
  for (let k = 0; k < 12; k += 1) rect(x + 8 + k * 10, y + h - 11, 4, 4, k % 4 === 0 ? '#FF8A6A' : '#C9CDD1');
  // The main panel's face: grey crackle, two round dials, the tapes, green readouts, toggles.
  [x, y, w, h] = fill('deskFace', '#566069', '#434A52');
  for (let k = 0; k < 90; k += 1) rect(x + hash(k * 1.3) * w, y + hash(k * 2.7) * h, 2, 1, 'rgba(20,22,26,0.4)');
  for (const cx of [20, 50]) {
    dot(x + cx, y + 22, 12, '#DCE0E4');
    dot(x + cx, y + 22, 9, '#1A1E22');
    rect(x + cx - 1, y + 14, 2, 9, '#FFB627');
  }
  for (const k of [70, 80]) {
    rect(x + k, y + 8, 6, 34, '#E6E8EA');
    rect(x + k, y + 20, 6, 4, '#FF8A6A');
  }
  rect(x + 92, y + 8, 30, 18, '#0E2A1C');
  rect(x + 95, y + 12, 24, 3, '#6DFFA8');
  rect(x + 95, y + 18, 18, 3, '#6DFFA8');
  for (let k = 0; k < 10; k += 1) rect(x + 8 + k * 12, y + 48, 5, 9, '#C9CDD1');
  fill('deskSide', '#3E434A', '#2B2F35');
  outline(...at('deskSide').map((v, i) => (i < 2 ? v + 5 : v - 10)), 'rgba(110,116,124,0.5)', 1.5);
  fill('metal', '#C2C8CE', '#8E959C');
  fill('dark', '#4A4F56', '#2B2F35');
  [x, y, w, h] = fill('keypad', '#1C2024', '#121518');
  rect(x + 6, y + 5, w - 12, 16, '#0E2A1C');
  rect(x + 9, y + 9, w - 24, 3, '#6DFFA8');
  rect(x + 9, y + 14, w - 34, 3, '#6DFFA8');
  for (let k = 0; k < 3; k += 1) for (let j = 0; j < 4; j += 1) rect(x + 10 + k * 16, y + 26 + j * 9, 12, 7, j === 3 && k === 2 ? '#6DFFA8' : '#B9C0C7');

  // A rack's face: four bays of grey crackle, each with its lamps, a readout, a placard and a dial.
  [x, y, w, h] = fill('rack', '#A4ABB2', '#7F868E');
  for (let b = 0; b < 4; b += 1) {
    const by = y + 6 + b * 30;
    rect(x + 6, by, w - 12, 26, b % 2 ? '#4E555D' : '#59616A');
    outline(x + 6, by, w - 12, 26, 'rgba(20,22,26,0.7)', 1.5);
    for (let k = 0; k < 5; k += 1) dot(x + 14 + k * 9, by + 8, 2.6, ['#6DFFA8', '#FFB627', '#6DFFA8', '#7CCBFF', '#FF8A6A'][(k + b) % 5]);
    rect(x + 64, by + 4, 26, 10, '#0E2A1C');
    rect(x + 66, by + 7, 18, 3, '#6DFFA8');
    rect(x + 10, by + 15, 34, 7, '#E8E8E2');
    dot(x + 104, by + 13, 8, '#DCE0E4');
    dot(x + 104, by + 13, 5.5, '#1A1E22');
  }

  // The airlock: white walls quilted in hexagons and brightly lit; its inner hatch; the galley's
  // lockers on the mid deck; the airlock's floor.
  [x, y, w, h] = fill('lockWall', '#FFFFFF', '#CFD4D7');
  hexes(x, y, w, h, 10, 'rgba(140,148,154,0.5)');
  for (let k = 6; k < w; k += 10) dot(x + k, y + 8, 1.4, 'rgba(90,96,102,0.6)');
  [x, y, w, h] = fill('lockHatch', '#EEF0F1', '#D0D4D7');
  pen.fillStyle = '#2A2F35';
  pen.beginPath();
  pen.roundRect(x + 10, y + 6, w - 20, h - 12, 16);
  pen.fill();
  const door = pen.createLinearGradient(0, y, 0, y + h);
  door.addColorStop(0, '#B8BEC4');
  door.addColorStop(1, '#8A9198');
  pen.fillStyle = door;
  pen.beginPath();
  pen.roundRect(x + 20, y + 15, w - 40, h - 30, 10);
  pen.fill();
  dot(x + w / 2, y + 36, 9, '#1E2A36');
  dot(x + w / 2, y + 36, 6, '#3E5466');
  rect(x + w / 2 - 22, y + 70, 44, 6, '#2A2F35');
  for (const k of [-1, 1]) rect(x + w / 2 + k * 22 - 3, y + 64, 6, 18, '#2A2F35');
  for (const k of [28, 96]) rect(x + 12, y + k, 8, 12, '#5C636A');
  for (let k = 0; k < w - 24; k += 12) {
    rect(x + 12 + k, y + h - 8, 6, 4, '#E8B020');
    rect(x + 18 + k, y + h - 8, 6, 4, '#1B1C1E');
  }
  [x, y, w, h] = fill('locker', '#ECEEEA', '#C6CAC6');
  for (let k = 0; k < 2; k += 1) {
    for (let j = 0; j < 3; j += 1) {
      outline(x + 6 + k * 59, y + 6 + j * 40, 55, 36, 'rgba(80,86,92,0.7)', 2);
      rect(x + 26 + k * 59, y + 34 + j * 40, 16, 4, '#3A3F46');
    }
  }
  rect(x + 14, y + 12, 24, 8, '#B8461E');
  [x, y, w, h] = fill('lockFloor', '#474D54', '#33383E');
  for (let k = 0; k < 64; k += 8) rect(x, y + k + 2, w, 2, 'rgba(20,22,26,0.6)');

  // An empty suit hung by its shoulders: white fabric with its folds and the connectors at its chest;
  // its backpack frame with straps and hoses; its helmet, the gold visor up; the shelf.
  [x, y, w, h] = fill('suit', '#F2F2EC', '#D2D3CC');
  for (let k = 0; k < 7; k += 1) rect(x + 4 + hash(k * 3.1) * 50, y + 8 + k * 8, 10 + 12 * hash(k), 2, 'rgba(120,122,116,0.45)');
  dot(x + 22, y + 14, 3.5, '#3C6FB0');
  dot(x + 40, y + 14, 3.5, '#C24A2A');
  rect(x + 26, y + 30, 12, 8, ACCENT);
  fill('suitSide', '#CBCCC5', '#A8A9A2');
  [x, y, w, h] = fill('pack', '#F4F4F0', '#D2D4CF');
  for (const k of [10, 46]) rect(x + k, y, 7, h, '#5A6068');
  pen.strokeStyle = '#3C6FB0';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(x + 20, y + 4);
  pen.quadraticCurveTo(x + 34, y + 30, x + 24, y + 60);
  pen.stroke();
  pen.strokeStyle = '#E07A2A';
  pen.beginPath();
  pen.moveTo(x + 36, y + 4);
  pen.quadraticCurveTo(x + 30, y + 34, x + 40, y + 60);
  pen.stroke();
  rect(x + 22, y + 22, 18, 10, '#2A2F35');
  fill('packSide', '#C2C5C3', '#9EA2A0');
  [x, y, w, h] = fill('helmet', '#F6F6F2', '#D2D3CE');
  rect(x + w * 0.55, y + h * 0.3, w * 0.35, h * 0.38, '#B08A3A');
  rect(x + w * 0.55, y + h * 0.3, w * 0.35, 3, '#E6E6E0');
  fill('shelf', '#A6ADB4', '#7E858D');
  [x, y, w, h] = fill('wood', '#A6774A', '#7E5634');
  for (let k = 0; k < 9; k += 1) rect(x, y + 4 + k * 7 + hash(k) * 3, w, 1.5, 'rgba(70,44,24,0.45)');
}

// A beam's light: brightest at the lamp, fading out along it.
function paintBeam(pen, W, H) {
  const g = pen.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
}

// The hull's own pictured materials: made once, shared by the berthed hull and the one that flies.
let skins = null;
function skinsFor() {
  if (skins) return skins;
  const textured = (w, h, paint, o = {}, tiled = false) => {
    const map = canvasTex(w, h, paint);
    if (tiled) {
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
    }
    return Object.assign(std('#FFFFFF', o), { map });
  };
  skins = {
    thrust: textured(2048, 512, paintThrust, { rough: 0.8, metal: 0.15 }),
    tank: textured(1024, 512, paintTank, { rough: 0.42, metal: 0.38 }),
    crew: textured(2048, 1024, paintCrew, { rough: 0.55, metal: 0.05 }),
    nose: textured(2048, 512, paintNose, { rough: 0.55, metal: 0.05 }),
    fin: textured(2048, 1024, paintFins, { rough: 0.6, metal: 0.05 }),
    foil: textured(256, 256, paintFoil, { rough: 0.3, metal: 0.45 }, true),
    radiator: textured(128, 256, paintRadiator, { rough: 0.4, metal: 0.3 }),
    inside: Object.assign(basic('#FFFFFF'), { map: canvasTex(ATLAS, ATLAS, paintInside) }),
    glass: std(LIVERY.glass, { rough: 0.06, metal: 0.25, opacity: 0.4 }),  // clearer than the kit's, so the rooms behind it show
    quad: std(LIVERY.white, { rough: 0.5, metal: 0.05, emissive: '#4A4A46' }),  // the quads' housings, white even with the hangar's light behind them
    bell: std('#C4C9CE', { rough: 0.4, metal: 0.25, emissive: '#26292D' }),       // the quads' bells, satin, never a black cone against the hangar
    beam: Object.assign(basic('#FFF1D2', { additive: true, opacity: 0.13, side: THREE.DoubleSide }), { map: canvasTex(16, 128, paintBeam) }),
  };
  return skins;
}

///////////////
// The body
///////////////

// How far in from side s, at its foot, the wall of `deck` stands behind it: the reveal of a window
// runs that deep, just through the room's wall, so the room behind it shows with no gap.
function wallBehind(s, outline, deck) {
  const y = Math.min(...outline.map((p) => p[1]));
  const inner = (s.face ? HALF[deck] : (2 * HALF[deck] - CORNER) / Math.SQRT2) / GROW;
  return s.out * halfAt(y) - inner + 0.012;
}

// The openings in the body: each a side and an outline on it, with its frame's width and how far
// that frame stands proud (each a little different, so frames that meet do not fight), the deck it
// looks into and how deep its reveal runs.
const WELL_DEEP = 0.34;  // the overhead pane's light well, back from its pane
export function openings() {
  const W = HALF.flight;
  const G = GLASS;
  const glass = [];
  const pane = (side, corners) => ccw(corners.map((p) => seen(SIDES[side], p)));
  const put = (w) => glass.push({ ...w, deep: w.deep ?? wallBehind(SIDES[w.side], w.outline, w.deck) });
  put({ side: 0, deck: 'flight', outline: pane(0, [[-G.canopy.x, G.canopy.y[0], W], [G.canopy.x, G.canopy.y[0], W], [G.canopy.x, G.canopy.y[1], W], [-G.canopy.x, G.canopy.y[1], W]]), frame: 0.05, proud: 0.03 });
  for (const k of [1, -1]) {
    const end = [k * (W - CORNER), W];
    const at = (a) => [end[0] + (k * a) / Math.SQRT2, end[1] - a / Math.SQRT2];
    const [p, q] = [at(G.quarter.along[0]), at(G.quarter.along[1])];
    put({ side: k > 0 ? 1 : 7, deck: 'flight', outline: pane(k > 0 ? 1 : 7, [[p[0], G.quarter.y[0], p[1]], [q[0], G.quarter.y[0], q[1]], [q[0], G.quarter.y[1], q[1]], [p[0], G.quarter.y[1], p[1]]]), frame: 0.045, proud: 0.03 });
    const [x0, x1] = G.chin.x.map((x) => x * k);
    put({ side: 0, deck: 'flight', outline: pane(0, [[x0, G.chin.y[0], W], [x1, G.chin.y[0], W], [x1, G.chin.y[1], W], [x0, G.chin.y[1], W]]), frame: 0.035, proud: 0.022 });
  }
  // The overhead pane, on the nose cap's +z slope where the light well looks out.
  const [low, high] = [16.43, 16.79];
  const wide = (y) => Math.min(0.48, SIDES[0].half * halfAt(y) - 0.1);
  put({ side: 0, deck: 'nose', outline: [[-wide(low), low], [wide(low), low], [wide(high) - 0.06, high], [-wide(high) + 0.06, high]], frame: 0.04, proud: 0.025, deep: WELL_DEEP, well: true });
  // The mid deck's two ports.
  for (const x of G.ports.x) {
    const [u, y] = toShip([x, G.ports.y, HALF.mid]);
    put({ side: 0, deck: 'mid', outline: circle(u, y, G.ports.r / GROW, 16), frame: 0.04, proud: 0.026 });
  }
  const hatch = { side: 6, outline: rounded(-HATCH.wide / 2, HATCH.wide / 2, SILL, SILL + HATCH.high, HATCH.corner, 3) };
  const recess = { side: 6, outline: ccw(box2(-RECESS.z, RECESS.z, RECESS.y[0], RECESS.y[1])) };
  return { glass, hatch, recess };
}

// The body's ring of corners at height y, `o` out from its sides.
const ringAt = (y, o = 0) => SIDES.map((s) => onSide(s, s.half * halfAt(y) + o * Math.tan(PI / 8), y, o));

// The body: each side between each two stations of PROFILE, with its openings cut; the flat top;
// the closing plate over the engine; the ring bands at the sections' breaks; the accent line.
function bodyOf(crewBins, outBins, open) {
  const holes = [...open.glass, open.hatch, open.recess];
  for (let k = 0; k < PROFILE.length - 1; k += 1) {
    const [y0, y1] = [PROFILE[k][0], PROFILE[k + 1][0]];
    const name = Object.entries(SECTIONS).find(([, [a, b]]) => (y0 + y1) / 2 >= a && (y0 + y1) / 2 < b)?.[0] ?? 'nose';
    const sec = SECTIONS[name];
    const lay = layout(sec);
    const into = name === 'crew' || name === 'nose' ? crewBins[name] : outBins[name];
    for (const s of SIDES) {
      const cut = holes.filter((h) => h.side === s.i && Math.min(...h.outline.map((p) => p[1])) > y0 && Math.max(...h.outline.map((p) => p[1])) < y1).map((h) => h.outline);
      const [w0, w1] = [s.half * halfAt(y0), s.half * halfAt(y1)];
      onFace(into, s, [[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]], cut, 0, (u, y) => [lay.across(s, u), (y - sec[0]) / (sec[1] - sec[0])]);
    }
  }
  const top = PROFILE[PROFILE.length - 1][0];
  const capRing = ringAt(top);
  for (let i = 0; i < 8; i += 1) tri(crewBins.nose, [0, top, 0], capRing[i], capRing[(i + 1) % 8], UP, [[0.5, 1], [0.5, 0.98], [0.5, 0.98]]);
  const base = PROFILE[0][0] + 0.01;
  const baseRing = ringAt(base);
  for (let i = 0; i < 8; i += 1) {
    const [a, b] = [baseRing[i], baseRing[(i + 1) % 8]];
    tri(outBins.foil, [0, base, 0], a, b, DOWN, [[0, 0], [a[0], a[2]], [b[0], b[2]]]);
  }
  const proud = 0.035;
  for (const [y, into] of [[SECTIONS.tank[0], outBins.band], [SECTIONS.crew[0], crewBins.band], [SECTIONS.nose[0], crewBins.band]]) {
    const [a, b] = [y - BAND / 2, y + BAND / 2];
    const [inA, inB, outA, outB] = [ringAt(a), ringAt(b), ringAt(a, proud), ringAt(b, proud)];
    for (let i = 0; i < 8; i += 1) {
      const j = (i + 1) % 8;
      four(into, [outA[i], outA[j], outB[j], outB[i]], add(SIDES[i].n, SIDES[j].n));
      four(into, [inB[i], inB[j], outB[j], outB[i]], UP);
      four(into, [inA[i], inA[j], outA[j], outA[i]], DOWN);
    }
  }
  const [lo, hi] = [ringAt(15.56, 0.01), ringAt(15.62, 0.01)];
  for (let i = 0; i < 8; i += 1) four(crewBins.accent, [lo[i], lo[(i + 1) % 8], hi[(i + 1) % 8], hi[i]], add(SIDES[i].n, SIDES[(i + 1) % 8].n));
  const s = SIDES[0];
  four(crewBins.accent, [onSide(s, -0.95, 10.97, 0.01), onSide(s, 0.95, 10.97, 0.01), onSide(s, 0.95, 11.02, 0.01), onSide(s, -0.95, 11.02, 0.01)], s.n);
}

// A window: its frame proud of the side with a bolt every 15 cm, the reveal through the hull to the
// room's wall, and the glass just inside. The room behind it is built on its own (insideOf); the
// overhead pane looks into a short light well instead, lit from the flight deck under it.
function windowIn(bins, { side, outline, frame, proud, deep, well }) {
  const s = SIDES[side];
  const pts = ccw(outline);
  const outer = grow(pts, frame);
  const flat = (u, y) => [u, y];
  onFace(bins.frame, s, outer, [pts], proud, flat);
  reveal(bins.frame, s, outer, 0, proud, false);
  reveal(bins.frame, s, pts, proud, -deep);
  onFace(bins.glass, s, pts, [], -0.035, flat);
  if (well) {
    const [u0, u1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
    const [y0, y1] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
    onFace(bins.inside, s, pts, [], -deep, (u, y) => cellAt('well', (u - u0) / (u1 - u0), (y - y0) / (y1 - y0)));
  }
  const bolts = grow(pts, frame * 0.5);
  for (let i = 0; i < bolts.length; i += 1) {
    const [a, b] = [bolts[i], bolts[(i + 1) % bolts.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0.04; d < long - 0.02; d += 0.15) {
      const [u, y] = [a[0] + ((b[0] - a[0]) * d) / long, a[1] + ((b[1] - a[1]) * d) / long];
      block(bins.metal, onSide(s, u, y, proud + 0.008), [s.t, UP, s.n], [0.012, 0.012, 0.008], STUD);
    }
  }
}

// The crew hatch's opening: a heavy bolted frame round it and the reveal through the hull to the
// airlock's outer wall. The lit airlock behind it, which only the outside sees, is airlockOf's.
function hatchIn(crewBins, { side, outline }) {
  const s = SIDES[side];
  const pts = ccw(outline);
  const outer = grow(pts, 0.07);
  onFace(crewBins.frame, s, outer, [pts], 0.03, (u, y) => [u, y]);
  reveal(crewBins.frame, s, outer, 0, 0.03, false);
  reveal(crewBins.frame, s, pts, 0.03, -wallBehind(s, pts, 'mid'));
  grow(pts, 0.035).forEach((p, i) => {
    if (i % 2 === 0) block(crewBins.metal, onSide(s, p[0], p[1], 0.04), [s.t, UP, s.n], [0.014, 0.014, 0.01], STUD);
  });
}

// The recess under the hatch the lift's cage folds into: a lip round it, its sides and its back.
function recessIn(bins, { side, outline }) {
  const s = SIDES[side];
  const pts = ccw(outline);
  onFace(bins.frame, s, grow(pts, 0.04), [pts], 0.015, (u, y) => [u, y]);
  reveal(bins.plate, s, pts, 0.015, -RECESS.deep);
  onFace(bins.plate, s, pts, [], -RECESS.deep, (u, y) => [u, y]);
}

///////////////
// The rooms behind the glass, as the outside sees them
///////////////

// Everything here is placed in the room's coordinates and moved into the hull by toShip, so it stands
// where the room's own seat, console and racks stand. Each face's picture is a cell of the atlas.

// A box about the room's point c, its half sizes h along the axes (the room's x, y and z unless
// given), each face's cell `cells[face]` ('+u', '-v', ...) or `cells.rest`; a face given null is left
// off.
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function cuboid(into, c, h, cells, axes = AXES) {
  const at = toShip(c);
  const half = h.map((v) => v / GROW);
  const [u, v, w] = axes.map(unit);
  const P = (i, j, k) => [0, 1, 2].map((d) => at[d] + i * half[0] * u[d] + j * half[1] * v[d] + k * half[2] * w[d]);
  const faces = {
    '+u': [[P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], u],
    '-u': [[P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], scale(u, -1)],
    '+v': [[P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], v],
    '-v': [[P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], scale(v, -1)],
    '+w': [[P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], w],
    '-w': [[P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], scale(w, -1)],
  };
  for (const [name, [pts, n]] of Object.entries(faces)) {
    const cell = name in cells ? cells[name] : cells.rest;
    if (cell) four(into, pts, n, cellOf(cell));
  }
}

// A square bar from the room's point a to b, r its half thickness.
function bar(into, a, b, r, cell) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = unit(d);
  const u = unit(Math.abs(v[1]) > 0.9 ? cross(v, [0, 0, 1]) : cross(v, UP));
  cuboid(into, add(a, d, 0.5), [r, Math.hypot(...d) / 2, r], { rest: cell }, [u, v, cross(u, v)]);
}

// The inside of a box in the room from x0 to x1, y0 to y1 and z0 to z1, each wall facing in: `cells`
// by wall ('-x' the wall at x0, '+y' the ceiling, ...); a wall not named is left out.
function inBox(into, [x0, x1], [y0, y1], [z0, z1], cells) {
  const P = (x, y, z) => toShip([x, y, z]);
  const walls = {
    '-x': [[P(x0, y0, z1), P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1)], [1, 0, 0]],
    '+x': [[P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], [-1, 0, 0]],
    '-z': [[P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], [0, 0, 1]],
    '+z': [[P(x1, y0, z1), P(x0, y0, z1), P(x0, y1, z1), P(x1, y1, z1)], [0, 0, -1]],
    '-y': [[P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], UP],
    '+y': [[P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], DOWN],
  };
  for (const [name, [pts, n]] of Object.entries(walls)) if (cells[name]) four(into, pts, n, cellOf(cells[name]));
}

// A deck's room inside the outline `ring` ([x, z] corners going round), from its floor y0 to its
// ceiling y1: its walls, floor and ceiling facing in, the light strip round the top of its walls and
// the trim under it.
function deckRoom(into, ring, y0, y1) {
  const c = [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length];
  const reach = Math.max(...ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const P = ([x, z], y) => toShip([x, y, z]);
  const tile = (name, [x, z]) => cellAt(name, 0.5 + (x - c[0]) / (2 * reach), 0.5 + (z - c[1]) / (2 * reach));
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const inward = unit([c[0] - (a[0] + b[0]) / 2, 0, c[1] - (a[1] + b[1]) / 2]);
    const off = (p, o) => [p[0] + inward[0] * o, p[1] + inward[2] * o];
    four(into, [P(a, y0), P(b, y0), P(b, y1), P(a, y1)], inward, cellOf('wall'));
    four(into, [P(off(a, 0.012), y1 - 0.1), P(off(b, 0.012), y1 - 0.1), P(off(b, 0.012), y1 - 0.03), P(off(a, 0.012), y1 - 0.03)], inward, cellOf('strip'));
    four(into, [P(off(a, 0.012), y1 - 0.17), P(off(b, 0.012), y1 - 0.17), P(off(b, 0.012), y1 - 0.135), P(off(a, 0.012), y1 - 0.135)], inward, cellOf('trim'));
    tri(into, P(c, y0), P(a, y0), P(b, y0), UP, [tile('floor', c), tile('floor', a), tile('floor', b)]);
    tri(into, P(c, y1), P(a, y1), P(b, y1), DOWN, [tile('ceiling', c), tile('ceiling', a), tile('ceiling', b)]);
  }
}

// A ring of [x, z] corners cut to x >= cut.
function cutAt(ring, cut) {
  const out = [];
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    if (a[0] >= cut) out.push(a);
    if ((a[0] >= cut) !== (b[0] >= cut)) out.push([cut, a[1] + ((b[1] - a[1]) * (cut - a[0])) / (b[0] - a[0])]);
  }
  return out;
}

// A three.js piece put into a heap with its uvs laid into the atlas's cell `name`.
function takeCell(into, geometry, matrix, name) {
  const uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, ...cellAt(name, uv.getX(k), uv.getY(k)));
  take(into, geometry, matrix);
}

// The flight deck behind the canopy, the quarter-lights and the chin windows (frames 05, 25, 32, 33:
// the pilot's seat and its headrest seen through the glass, the panel's glow, the cabin's light), and
// the mid deck behind its portholes.
function insideOf(into) {
  const F = DECKS.flight;
  const H = HALF.flight;
  deckRoom(into, octagon(H, CORNER), F, CEILING.flight);
  // The ribs at the deck's corners.
  for (const [x, z] of octagon(H - 0.05, CORNER)) bar(into, [x, F, z], [x, CEILING.flight - 0.18, z], 0.035, 'rib');
  // The console under the canopy: its top with the shelf's lamps and keypad, its lit strip along the
  // edge toward the seat, its panel facing the seat, its sides.
  const C = LAYOUT.console;
  const cz = [C.z[0], H - 0.04];
  cuboid(into, [0, F + 0.5, (cz[0] + cz[1]) / 2], [C.x, 0.5, (cz[1] - cz[0]) / 2], { '+v': 'desk', '-w': 'deskFace', '+w': null, rest: 'deskSide' });
  cuboid(into, [0, F + 1.006, cz[0] + 0.04], [C.x - 0.02, 0.006, 0.03], { '+v': 'strip', '-v': null, rest: 'trim' });
  // The helm seat: its pan, its back and headrest leaning a little back, its armrests with the hand
  // controllers at their ends, the yoke's two arms up to the trunnions at the pilot's ear line, and
  // its base on the floor.
  const S = LAYOUT.seat;
  const lean = [[1, 0, 0], unit([0, 1, -0.15]), unit([0, 0.15, 1])];
  const seat = { '+v': 'seatTop', '+w': 'seat', rest: 'seatSide' };
  cuboid(into, [0, F + 0.47, S.at[2] + 0.03], [0.27, 0.06, 0.27], seat);
  cuboid(into, [0, F + 0.86, S.at[2] - 0.3], [0.27, 0.34, 0.07], seat, lean);
  cuboid(into, [0, F + 1.38, S.at[2] - 0.37], [0.16, 0.12, 0.07], seat, lean);
  for (const k of [-1, 1]) {
    cuboid(into, [k * 0.33, F + 0.7, S.at[2] + 0.05], [0.045, 0.03, 0.25], { '+v': 'seatTop', rest: 'seatSide' });
    cuboid(into, [k * 0.33, F + 0.8, S.at[2] + 0.26], [0.025, 0.07, 0.03], { rest: 'grip' });
    bar(into, [k * 0.42, F + 0.1, S.at[2] - 0.15], [k * 0.42, S.pivot[1], S.pivot[2]], 0.03, 'metal');
    cuboid(into, [k * 0.44, S.pivot[1], S.pivot[2]], [0.04, 0.06, 0.06], { rest: 'dark' });
  }
  cuboid(into, [0, F + 0.05, S.at[2] - 0.1], [0.46, 0.05, 0.32], { '+v': 'dark', '-v': null, rest: 'dark' });
  // The racks on the side walls, their faces looking in; the optical sight hanging over the console.
  const RP = LAYOUT.racks.port;
  const RS = LAYOUT.racks.starboard;
  const rack = (r, face) => cuboid(into, [(r.x[0] + r.x[1]) / 2, F + 0.95, (r.z[0] + r.z[1]) / 2], [(r.x[1] - r.x[0]) / 2, 0.95, (r.z[1] - r.z[0]) / 2], { [face]: 'rack', '+v': 'deskSide', rest: 'deskSide' });
  rack(RP, '+u');
  rack(RS, '-u');
  cuboid(into, LAYOUT.sight, [0.06, 0.12, 0.06], { rest: 'dark' });
  bar(into, [LAYOUT.sight[0], LAYOUT.sight[1] + 0.12, LAYOUT.sight[2]], [LAYOUT.sight[0], CEILING.flight, LAYOUT.sight[2]], 0.02, 'metal');

  // The mid deck behind its portholes, from the airlock's wall in: the bench under the ports with its
  // wooden top, the galley's lockers aft, and the ladder up through the well.
  const M = DECKS.mid;
  deckRoom(into, cutAt(octagon(HALF.mid, CORNER), LAYOUT.airlock.wall[1]), M, CEILING.mid);
  const B = LAYOUT.bench;
  cuboid(into, [(B.x[0] + B.x[1]) / 2, (M + B.top) / 2, (B.z[0] + HALF.mid - 0.05) / 2], [(B.x[1] - B.x[0]) / 2, (B.top - M) / 2, (HALF.mid - 0.05 - B.z[0]) / 2], { '+v': 'wood', rest: 'deskSide' });
  const G = LAYOUT.galley;
  cuboid(into, [(G.x[0] + G.x[1]) / 2, M + 1.0, (G.z[0] + G.z[1]) / 2 + 0.02], [(G.x[1] - G.x[0]) / 2, 1.0, (G.z[1] - G.z[0]) / 2], { '+w': 'locker', '+v': 'deskSide', rest: 'wall' });
  const L = LAYOUT.ladder;
  for (const x of L.rails) bar(into, [x, M, L.rungs], [x, CEILING.mid, L.rungs], 0.022, 'metal');
  for (let y = M + 0.35; y < CEILING.mid - 0.2; y += 0.42) bar(into, [L.rails[0], y, L.rungs], [L.rails[1], y, L.rungs], 0.016, 'metal');
}

// The airlock behind the open crew hatch (frame 21): a shallow room from the hull's inner wall to the
// wall with the inner hatch, white and brightly lit, the inner hatch in its far wall, the keypad
// beside it, grab bars either side of the crew hatch, the lamp in the ceiling, and at each end a suit
// rack: two uprights and a top bar, the empty suit hung by its shoulders from a yoke with its
// backpack frame behind it, its legs slack and well off the floor, its helmet on a shelf of its own.
function airlockOf(into) {
  const M = DECKS.mid;
  const top = CEILING.mid;
  const [x0, x1] = [-HALF.mid, LAYOUT.airlock.wall[0]];
  const end = Math.max(...LAYOUT.suits.map(([, z]) => Math.abs(z))) + 0.12;
  inBox(into, [x0, x1], [M, top], [-end, end], { '+x': 'lockWall', '-z': 'lockWall', '+z': 'lockWall', '-y': 'lockFloor', '+y': 'lockWall' });
  const I = LAYOUT.inner;
  const P = (x, y, z) => toShip([x, y, z]);
  four(into, [P(x1 - 0.008, M, -I.wide / 2), P(x1 - 0.008, M, I.wide / 2), P(x1 - 0.008, M + I.high, I.wide / 2), P(x1 - 0.008, M + I.high, -I.wide / 2)], [-1, 0, 0], cellOf('lockHatch'));
  for (const z of [-I.wide / 2, I.wide / 2]) bar(into, [x1 - 0.03, M, z], [x1 - 0.03, M + I.high, z], 0.03, 'dark');
  bar(into, [x1 - 0.03, M + I.high, -I.wide / 2 - 0.03], [x1 - 0.03, M + I.high, I.wide / 2 + 0.03], 0.03, 'dark');
  cuboid(into, LAYOUT.keypad, [0.03, 0.13, 0.1], { '-u': 'keypad', rest: 'metal' });
  const lamp = [-1.75, -1.15];
  four(into, [P(lamp[0], top - 0.006, 0.3), P(lamp[1], top - 0.006, 0.3), P(lamp[1], top - 0.006, -0.3), P(lamp[0], top - 0.006, -0.3)], DOWN, cellOf('lamp'));
  for (const z of [-0.7, 0.7]) bar(into, [x0 + 0.1, M + 0.85, z], [x0 + 0.1, M + 1.85, z], 0.02, 'metal');
  for (const [x, z] of LAYOUT.suits) {
    const k = Math.sign(z);
    const back = z + k * 0.08;
    const face = k > 0 ? '-w' : '+w';
    for (const dx of [-0.32, 0.32]) bar(into, [x + dx, M, back], [x + dx, M + 2.32, back], 0.022, 'metal');
    bar(into, [x - 0.34, M + 2.32, back], [x + 0.34, M + 2.32, back], 0.022, 'metal');
    bar(into, [x - 0.24, M + 1.74, z - k * 0.06], [x + 0.24, M + 1.74, z - k * 0.06], 0.02, 'metal');
    cuboid(into, [x, M + 1.43, z - k * 0.02], [0.21, 0.3, 0.08], { [face]: 'pack', rest: 'packSide' });
    cuboid(into, [x, M + 1.36, z - k * 0.17], [0.23, 0.3, 0.06], { [face]: 'suit', rest: 'suitSide' });
    for (const dx of [-0.1, 0.1]) cuboid(into, [x + dx, M + 0.86, z - k * 0.17], [0.085, 0.22, 0.05], { [face]: 'suit', rest: 'suitSide' }, [unit([1, dx * 0.6, 0]), unit([-dx * 0.6, 1, 0]), [0, 0, 1]]);
    cuboid(into, [x, M + 1.98, z - k * 0.1], [0.28, 0.015, 0.13], { rest: 'shelf' });
    const helmet = toShip([x, M + 2.11, z - k * 0.1]);
    takeCell(into, new THREE.SphereGeometry(0.13 / GROW, 7, 4), along(helmet).multiply(new THREE.Matrix4().makeRotationY(k > 0 ? PI : 0)), 'helmet');
  }
}

///////////////
// The fins, their legs and their roots
///////////////

// A point of a fin's aerofoil, [r, y, w]: `f` along its span from the root, `s` along its chord
// from the leading edge (its top), on side `side` (-1 or 1) of its middle plane.
const CHORD = [0, 0.012, 0.045, 0.1, 0.18, 0.28, 0.4, 0.53, 0.66, 0.78, 0.89, 1];
const naca = (s) => 0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4;
const NACA = Math.max(...Array.from({ length: 101 }, (_, k) => naca(k / 100)));
function foil(f, s, side) {
  const { root, tip, thick } = FINS;
  const lerp = (a, b) => a + (b - a) * f;
  const le = lerp(root.y[1], tip.y[1]);
  const te = lerp(root.y[0], tip.y[0]);
  return [lerp(root.r, tip.r), le + (te - le) * s, side * Math.max(0.008, (lerp(thick[0], thick[1]) / 2) * (naca(s) / NACA))];
}

// One fin at bearing a: both its sides lofted root to tip, its tip and its trailing edge, its
// picture's regions for its index f.
function finOf(bins, a, f, W, H) {
  const R = [Math.sin(a), 0, Math.cos(a)];
  const T = [Math.cos(a), 0, -Math.sin(a)];
  const at = ([r, y, w]) => add(add(scale(R, r), [0, y, 0]), T, w);
  const uvOf = (side) => {
    const sh = finSheet(f, side, W, H);
    return ([r, y]) => {
      const [px, py] = sh.at(r, y);
      return [px / W, 1 - py / H];
    };
  };
  for (const side of [-1, 1]) {
    const uv = uvOf(side);
    for (let k = 0; k < CHORD.length - 1; k += 1) {
      const pts = [foil(0, CHORD[k], side), foil(0, CHORD[k + 1], side), foil(1, CHORD[k + 1], side), foil(1, CHORD[k], side)];
      four(bins.fin, pts.map(at), scale(T, side), pts.map(uv));
    }
  }
  const uv = uvOf(-1);
  const section = [...CHORD.map((s) => foil(1, s, 1)), ...[...CHORD].reverse().map((s) => foil(1, s, -1))];
  const c = foil(1, 0.4, 0);
  for (let k = 0; k < section.length - 1; k += 1) tri(bins.fin, at(c), at(section[k]), at(section[k + 1]), R, [uv(c), uv(section[k]), uv(section[k + 1])]);
  const edge = [foil(0, 1, -1), foil(0, 1, 1), foil(1, 1, 1), foil(1, 1, -1)];
  four(bins.fin, edge.map(at), DOWN, edge.map(uv));
  return { R, T, at };
}

// The fairing wrapping a fin's root in gold foil with copper at its edges, and its nozzle pair.
function rootOf(bins, a, R, T) {
  const [y0, y1] = [FINS.root.y[0] + 0.06, 3.5];
  const corner = (y, out, w) => add(add(scale(R, reachAt(y, a) + out), [0, y, 0]), T, w);
  const pts = [corner(y0, -0.14, -0.27), corner(y0, 0.38, -0.27), corner(y0, 0.38, 0.27), corner(y0, -0.14, 0.27), corner(y1, -0.14, -0.2), corner(y1, 0.1, -0.2), corner(y1, 0.1, 0.2), corner(y1, -0.14, 0.2)];
  const centre = scale(pts.reduce((sum, p) => add(sum, p), [0, 0, 0]), 1 / 8);
  for (const face of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) {
    const corners = face.map((k) => pts[k]);
    const mid = scale(corners.reduce((sum, p) => add(sum, p), [0, 0, 0]), 1 / 4);
    four(bins.foil, corners, add(mid, centre, -1), corners.map((p) => [(p[0] + p[2]) * 1.6, p[1] * 1.6]));
  }
  for (const w of [-0.27, 0.27]) rod(bins.copper, corner(y0 + 0.02, 0.38, w * 1.01), corner(y1, 0.1, w * 0.75), 0.018, 5);
  for (const side of [-1, 1]) {
    const mount = corner(RCS.roots.y, 0.18, side * 0.25);
    block(bins.plate, mount, [R, UP, T], [0.07, 0.07, 0.04]);
    nozzle(bins, add(mount, T, side * 0.035), scale(T, side), 0.09, 0.022, 0.04, 8);
  }
}

// A fin's leg: the knuckle under the tip, the oleo strut's housing wrapped in foil with copper
// collars, its braces up to the fin; and into `low` (what strokes) the piston, the ball joint and
// the dish pad.
function legOf(bins, low, R, T, at) {
  const top = at([FINS.strut.r, FINS.strut.top + 0.02, 0]);
  const knee = at([FINS.strut.r + 0.04, 0.46, 0]);
  const foot = at([FINS.pad.r, FINS.pad.y, 0]);
  block(bins.dark, at([FINS.tip.r + 0.06, FINS.tip.y[0] + 0.05, 0]), [R, UP, T], [0.17, 0.1, 0.075]);
  tube(bins.foil, top, knee, 0.1, 0.1, 10);
  for (const p of [add(top, DOWN, 0.2), add(knee, UP, 0.03)]) tube(bins.copper, add(p, DOWN, 0.025), add(p, UP, 0.025), 0.112, 0.112, 10, true);
  rod(bins.metal, at([FINS.strut.r + 0.02, 0.72, 0]), at([3.75, 1.06, 0]), 0.03, 6);
  rod(bins.metal, at([FINS.strut.r + 0.02, 0.72, 0]), at([FINS.tip.r - 0.05, 0.98, -0.02]), 0.025, 6);
  const joint = add(foot, UP, 0.15);
  tube(low.chrome, at([FINS.strut.r + 0.05, 0.6, 0]), joint, 0.062, 0.062, 8);
  take(low.chrome, new THREE.SphereGeometry(0.075, 6, 4), along(joint));
  const dish = [[0, 0], [0.24, 0], [0.25, 0.035], [0.2, 0.085], [0.08, 0.125], [0, 0.13]].map(([r, y]) => new THREE.Vector2(r, y));
  take(low.pad, new THREE.LatheGeometry(dish, 12), along(foot));
}

///////////////
// The thruster quads, the nose, the dock, the radar
///////////////

// A thruster quad (frames 08, 11, 12): a compact white housing about 0.3 m with a dark band round its
// middle, on a short outrigger off the nose cap's shoulder, its lowest bell well over the window band
// (so nothing of it lies on or across the glass), and four satin bells on short outriggers, up, down
// and either way across, each dark in its throat. Behind it on the skin a scorched deflector plate
// takes the plume of the bell that fires across the hull. `out` is how far the housing's middle
// stands off the chamfer, `half` its half sizes across, up and out, `mount` the height the
// outrigger leaves the skin at, under the housing, with a strut up to it.
export const QUAD = { out: 0.3, half: [0.11, 0.13, 0.08], reach: 0.07, bell: { long: 0.1, r: [0.022, 0.05] }, mount: 15.68 };
function quadOf(bins, s) {
  const y = RCS.quads.y;
  const axes = [s.t, UP, s.n];
  const c = onSide(s, 0, y, QUAD.out);
  const [hu, hv, hw] = QUAD.half;
  block(bins.quad, c, axes, QUAD.half);
  block(bins.dark, c, axes, [hu + 0.006, 0.022, hw + 0.006], ['+v', '-v']);
  const foot = onSide(s, 0, QUAD.mount, 0);
  block(bins.plate, add(foot, s.n, 0.012), axes, [0.06, 0.05, 0.012], ['-w']);
  rod(bins.metal, foot, add(add(c, s.n, -hw), UP, -hv * 0.4), 0.03, 6);
  rod(bins.metal, onSide(s, 0, y + 0.1, 0), add(add(c, s.n, -hw), UP, hv * 0.6), 0.018, 5);
  four(bins.soot, [onSide(s, -0.19, y - 0.16, 0.014), onSide(s, 0.19, y - 0.16, 0.014), onSide(s, 0.19, y + 0.16, 0.014), onSide(s, -0.19, y + 0.16, 0.014)], unit(add(s.n, UP, 0.25)));
  for (const dir of [UP, DOWN, s.t, scale(s.t, -1)]) {
    const root = add(c, dir, Math.abs(dir[1]) > 0.5 ? hv : hu);
    const tip = add(root, dir, QUAD.reach);
    const { long, r: [r0, r1] } = QUAD.bell;
    rod(bins.metal, root, tip, 0.016, 5);
    tube(bins.bell, tip, add(tip, dir, long), r0, r1, 8, true);
    take(bins.soot, new THREE.CircleGeometry(r1 * 0.92, 8), facing(add(tip, dir, long * 0.35), dir));
  }
}

// A landing light's fairing on the +z face, under the chin windows: a white wedge flush with the skin
// at its top and standing out at its foot, its lens in its sloping underside, which faces down and
// ahead. Returns where the lens is and the way it looks.
function fairingOf(bins, u) {
  const s = SIDES[0];
  const [y0, y1, w, deep, lip] = [LIGHTS.canopy.y - 0.18, LIGHTS.canopy.y + 0.3, 0.12, 0.17, 0.08];
  const at = (du, y, o) => onSide(s, u + du, y, o);
  const sides = (k) => [at(k * w, y0, 0), at(k * w, y0 + lip, deep), at(k * w, y1, 0.01), at(k * w, y1, 0)];
  four(bins.white, [at(-w, y0 + lip, deep), at(w, y0 + lip, deep), at(w, y1, 0.01), at(-w, y1, 0.01)], unit(add(s.n, UP, deep / (y1 - y0 - lip))));
  const under = [at(-w, y0, 0), at(w, y0, 0), at(w, y0 + lip, deep), at(-w, y0 + lip, deep)];
  const look = unit(add(scale(s.n, lip), UP, -deep));
  four(bins.white, under, look);
  for (const k of [-1, 1]) four(bins.white, sides(k), scale(s.t, k));
  four(bins.dark, [at(-w, y1, 0.012), at(w, y1, 0.012), at(w, y1 + 0.02, 0.006), at(-w, y1 + 0.02, 0.006)], add(s.n, UP));
  return { at: scale(under.reduce((sum, p) => add(sum, p), [0, 0, 0]), 0.25), look };
}

// The nose's antennas: the spike and its collar, the small dish on its boom off the shoulder, the
// two whips.
function noseOf(bins) {
  const top = NOSE.spike.y[0];
  tube(bins.plate, [0, top - 0.02, 0], [0, top + 0.1, 0], 0.11, 0.085, 10);
  tube(bins.metal, [0, top + 0.1, 0], [0, NOSE.spike.y[1], 0], 0.035, 0.012, 6);
  const s = sideAt(NOSE.dish.bearing);
  const root = onSide(s, 0, NOSE.dish.y, -0.05);
  const end = onSide(s, 0, NOSE.dish.y, NOSE.dish.boom);
  block(bins.plate, onSide(s, 0, NOSE.dish.y, 0.04), [s.t, UP, s.n], [0.09, 0.09, 0.06]);
  rod(bins.metal, root, end, 0.03, 6);
  block(bins.plate, end, [s.t, UP, s.n], [0.06, 0.06, 0.06]);
  const face = unit(add(scale(s.n, 0.55), UP, 0.85));
  const hub = add(end, face, 0.1);
  rod(bins.metal, end, hub, 0.025, 5);
  const bowl = [0, 0.25, 0.5, 0.75, 1].map((k) => new THREE.Vector2(NOSE.dish.r * k, 0.11 * k * k));
  take(bins.white, new THREE.LatheGeometry(bowl, 14), along(hub, face));
  take(bins.white, new THREE.LatheGeometry(bowl, 14), along(hub, face), true);
  rod(bins.dark, hub, add(hub, face, 0.2), 0.012, 4);
  block(bins.dark, add(hub, face, 0.21), [s.t, face, cross(s.t, face)], [0.025, 0.025, 0.025]);
  // Each whip's mount sits square to the cone's facet under it, and the whip stands from its middle.
  for (const b of NOSE.whips.bearings) {
    const y = NOSE.whips.y;
    const out = [Math.sin(b), 0, Math.cos(b)];
    const slope = (reachAt(y + 0.05, b) - reachAt(y - 0.05, b)) / 0.1;
    const normal = unit(add(out, UP, -slope));
    const upSlope = unit(add(UP, out, slope));
    const base = add([0, y, 0], out, reachAt(y, b));
    block(bins.plate, add(base, normal, 0.02), [cross(upSlope, normal), upSlope, normal], [0.04, 0.06, 0.02]);
    const lean = unit(add(scale(out, Math.sin(0.32)), UP, Math.cos(0.32)));
    const foot = add(base, normal, 0.04);
    rod(bins.dark, foot, add(foot, lean, NOSE.whips.long), 0.011, 4);
  }
}

// The docking port on the +x face: its collar and ring, the hatch inside it with its latches and
// handle, and the target over it on its standoff.
function dockOf(bins) {
  const s = SIDES[2];
  const c = onSide(s, 0, DOCK.y, 0);
  const out = (o) => add(c, s.n, o);
  tube(bins.metal, out(-0.03), out(0.13), DOCK.ring, DOCK.ring, 24, true);
  take(bins.metal, new THREE.RingGeometry(DOCK.r, DOCK.ring, 24), facing(out(0.13), s.n));
  take(bins.frame, new THREE.CylinderGeometry(DOCK.r, DOCK.r, 0.1, 24, 1, true), along(out(0.08), s.n), true);
  take(bins.plate, new THREE.CircleGeometry(DOCK.r, 24), facing(out(0.03), s.n));
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU + PI / 8;
    const p = add(add(out(0.15), s.t, Math.cos(a) * (DOCK.r + 0.06)), UP, Math.sin(a) * (DOCK.r + 0.06));
    block(bins.frame, p, [s.t, UP, s.n], [0.03, 0.03, 0.025]);
  }
  rod(bins.frame, add(out(0.035), s.t, -0.3), add(out(0.035), s.t, 0.3), 0.022, 6);
  block(bins.metal, out(0.06), [s.t, UP, s.n], [0.05, 0.08, 0.03]);
  const t = add(c, UP, DOCK.ring + 0.32);
  block(bins.frame, add(t, s.n, 0.015), [s.t, UP, s.n], [0.17, 0.17, 0.015]);
  for (const [w, h] of [[0.15, 0.012], [0.012, 0.15]]) block(bins.white, add(t, s.n, 0.034), [s.t, UP, s.n], [w, h, 0.006]);
  rod(bins.white, add(t, s.n, 0.03), add(t, s.n, 0.2), 0.012, 5);
  for (const [w, h] of [[0.06, 0.01], [0.01, 0.06]]) block(bins.white, add(t, s.n, 0.205), [s.t, UP, s.n], [w, h, 0.008]);
}

// The landing radar's housing on the +z face under the canopy: a white fairing with its dark
// antenna face looking down and ahead, on two side brackets.
function radarOf(bins) {
  const s = SIDES[0];
  const w = NOSE.radar.wide / 2;
  const [y0, y1] = [NOSE.radar.y - 0.2, NOSE.radar.y + 0.2];
  const at = (u, y, o) => onSide(s, u, y, o);
  // A wedge: deep at its top, shallow at its foot, its sloping front the antenna's face.
  const pts = [at(-w, y0, -0.02), at(w, y0, -0.02), at(w, y0, 0.1), at(-w, y0, 0.1), at(-w, y1, -0.02), at(w, y1, -0.02), at(w, y1, 0.3), at(-w, y1, 0.3)];
  const centre = scale(pts.reduce((sum, p) => add(sum, p), [0, 0, 0]), 1 / 8);
  for (const face of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [3, 2, 6, 7], [0, 3, 7, 4]]) {
    const corners = face.map((k) => pts[k]);
    const mid = scale(corners.reduce((sum, p) => add(sum, p), [0, 0, 0]), 1 / 4);
    four(bins.white, corners, add(mid, centre, -1));
  }
  const slope = unit(add(add(at(0, y0, 0.1), at(0, y1, 0.3), -1), [0, 0, 0]));
  const look = unit(cross(s.t, slope));
  const facing_ = dot(look, s.n) > 0 ? look : scale(look, -1);
  const mid = add(scale(add(at(0, y0, 0.1), at(0, y1, 0.3)), 0.5), facing_, 0.006);
  block(bins.plate, mid, [s.t, slope, facing_], [w - 0.06, 0.15, 0.008], ['-w']);  // the antenna's face, bare metal, not a dark mouth under the visor
  for (const k of [-0.5, 0, 0.5]) block(bins.dark, add(mid, s.t, k * (w - 0.1)), [s.t, slope, facing_], [0.006, 0.13, 0.006], ['-w']);
  for (const k of [-1, 1]) block(bins.plate, at(k * (w + 0.02), NOSE.radar.y + 0.05, 0.12), [s.t, UP, s.n], [0.02, 0.14, 0.12]);
}

///////////////
// Radiators and lights
///////////////

// The radiator panels: two either side of the fin on the -z face and one on the +x face, each from
// u0 to u1 across its side and hinged on its outer edge, so the fins stay clear as they swing out.
function radiatorPanels() {
  const half = RADIATORS.wide / 2;
  const gap = 0.22;
  return [
    { side: 4, u0: gap, u1: half, hinge: half },
    { side: 4, u0: -gap, u1: -half, hinge: -half },
    { side: 2, u0: -half, u1: half, hinge: half },
  ];
}

// One panel on its hinge, and its two hinge knuckles on the side (into `knuckles`).
function radiatorOf(g, skin, knuckles, { side, u0, u1, hinge }) {
  const s = SIDES[side];
  const [y0, y1] = RADIATORS.y;
  const free = hinge === u0 ? u1 : u0;
  const pivotAt = onSide(s, hinge, y0, 0.03);
  const axis = unit(add(onSide(s, hinge, y1, 0.03), pivotAt, -1));
  const into = bin();
  const corners = [];
  for (const o of [0.03, 0.065]) for (const [u, y] of [[hinge, y0], [free, y0], [free, y1], [hinge, y1]]) corners.push(add(onSide(s, u, y, o), pivotAt, -1));
  const across = scale(s.t, Math.sign(free - hinge));
  const faces = [[[4, 5, 6, 7], s.n], [[0, 3, 2, 1], scale(s.n, -1)], [[0, 1, 5, 4], DOWN], [[3, 7, 6, 2], UP], [[1, 2, 6, 5], across], [[0, 4, 7, 3], scale(across, -1)]];
  for (const [k, toward] of faces) four(into, k.map((i) => corners[i]), toward);
  const pivot = new THREE.Group();
  pivot.position.set(...pivotAt);
  g.add(pivot);
  mesh(pivot, into, skin, `hn-hull-radiator-${side}-${hinge > 0 ? 'a' : 'b'}`);
  for (const y of [y0 + 0.3, y1 - 0.3]) tube(knuckles, onSide(s, hinge, y - 0.1, 0.045), onSide(s, hinge, y + 0.1, 0.045), 0.025, 0.025, 6);
  // Which way the panel turns to swing out from the side.
  const probe = new THREE.Vector3(...add(onSide(s, free, (y0 + y1) / 2, 0.03), pivotAt, -1)).applyAxisAngle(new THREE.Vector3(...axis), 0.3);
  return { pivot, axis: new THREE.Vector3(...axis), sign: probe.x * s.n[0] + probe.z * s.n[2] > 0 ? 1 : -1 };
}

// A lamp's lens at `at` looking along `look`, into `into`, with its housing behind it.
function lampOf(bins, into, at, look, r) {
  const d = unit(look);
  take(into, new THREE.CircleGeometry(r, 10), facing(add(at, d, 0.004), d));
  tube(bins.dark, add(at, d, -0.09), add(at, d, 0.002), r * 1.25, r * 1.35, 10);
}

// A beam of light from `at` along `look`, `long` metres, opening to `wide`: a cone whose picture
// runs from the lamp out.
function beamOf(into, at, look, long, wide) {
  const d = unit(look);
  take(into, new THREE.ConeGeometry(wide, long, 14, 1, true), along(add(at, d, long / 2), scale(d, -1)));
}

///////////////
// Build and idle
///////////////

const CREW_BINS = ['crew', 'nose', 'band', 'frame', 'glass', 'inside', 'metal', 'plate', 'white', 'accent'];
const OUT_BINS = ['thrust', 'tank', 'band', 'fin', 'foil', 'copper', 'metal', 'plate', 'dark', 'soot', 'white', 'quad', 'bell'];
const LENS = { landing: [1, 0.957, 0.863], red: [1, 0.23, 0.19], green: [0.23, 1, 0.48], white: [1, 1, 1], beacon: [1, 0.165, 0.1] };
export const BEACON = 0.4;  // the beacon's halo across, metres

// The model's skins laid on today's pictures: each vertex's uv found from its place on the hull as
// bodyOf and finOf lay them, so every name, number, stripe and stencil lands where it stood.
const SKINNED = new Set(['crew', 'nose', 'tank', 'thrust', 'fin', 'foil', 'radiator']);
const PANEL_OF = { radiator_aft_a: 0, radiator_aft_b: 1, radiator_dock: 2 };  // each radiator node's panel in radiatorPanels()
function relaid(mesh, name, toHull, [W, H]) {
  const geometry = mesh.geometry.clone();
  const p = geometry.getAttribute('position');
  const n = geometry.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  const v = new THREE.Vector3();
  const d = new THREE.Vector3();
  const turn = new THREE.Matrix3().getNormalMatrix(toHull);
  for (let k = 0; k < p.count; k += 1) {
    v.fromBufferAttribute(p, k).applyMatrix4(toHull);
    d.set(0, 1, 0);
    if (n) d.fromBufferAttribute(n, k).applyMatrix3(turn).normalize();
    let at;
    if (name === 'radiator') {
      // The tube picture once over the panel, u across it from u0 to u1, v up it from y 5.0 to 8.4.
      let node = mesh;
      while (node && !(node.name in PANEL_OF)) node = node.parent;
      const { side, u0, u1 } = radiatorPanels()[PANEL_OF[node?.name] ?? 0];
      const s = SIDES[side];
      const [y0, y1] = RADIATORS.y;
      at = [((v.x * s.t[0] + v.z * s.t[2]) - u0) / (u1 - u0), (v.y - y0) / (y1 - y0)];
    } else if (name === 'foil') {
      at = [(v.x + v.z) * 1.6, v.y * 1.6];
    } else if (name === 'fin') {
      const bearing = Math.atan2(v.x, v.z);
      const f = FINS.bearings.reduce((best, a, i) => (Math.abs(turnOf(bearing, a)) < Math.abs(turnOf(bearing, FINS.bearings[best])) ? i : best), 0);
      const a = FINS.bearings[f];
      const r = v.x * Math.sin(a) + v.z * Math.cos(a);
      const side = v.x * Math.cos(a) - v.z * Math.sin(a) >= 0 ? 1 : -1;
      const [px, py] = finSheet(f, side, W, H).at(r, v.y);
      at = [px / W, 1 - py / H];
    } else {
      const sec = SECTIONS[name];
      const s = SIDES.reduce((best, side) => (side.n[0] * d.x + side.n[2] * d.z > best.n[0] * d.x + best.n[2] * d.z ? side : best), SIDES[0]);
      const u = v.x * s.t[0] + v.z * s.t[2];
      at = [layout(sec).across(s, u), (v.y - sec[0]) / (sec[1] - sec[0])];
    }
    uv[k * 2] = at[0];
    uv[k * 2 + 1] = at[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  mesh.geometry = geometry;
}

const SEAM_ON_WHITE = '#' + new THREE.Color('#E9E8E2').multiplyScalar(0.6).getHexString();  // a hairline in the white paint

// The skins in sheets (hullglb.js, "Plating") under their own pictures: clean enamel on the white
// crew section, nose and fins, bare metal on the tank, worn plate on the thrust section. At the
// lowest graphics level the pictures alone are drawn. Those pictures are 36 MB, more than the 20 a
// ship's plating may draw, but they are the plain skins' own: the plating adds none to them.
const sheets = (plain, finish, more) => ({ plain, plated: { finish, sheet: 0.8, map: false, ...more } });

// How each of the model's material names is painted: today's pictured skins, the kit's hull
// materials, the lamps' own lenses; `extra` holds the engine end's (engine.js paints).
function paintsOf(m, sk, hm, lens, extra = {}) {
  const shade = (hex) => '#' + new THREE.Color(hex).multiplyScalar(0.6).getHexString();
  return {
    crew: sheets(sk.crew, 'painted', { bumps: 1.3 }), nose: sheets(sk.nose, 'painted', { bumps: 1.3 }), tank: sheets(sk.tank, 'polished', { metal: 0.6, mirror: 0.95 }),
    thrust: sheets(sk.thrust, 'weathered', { tint: 1.1, shade: false, photo: { setStrength: [0.1, 0, 0.2], grime: 0.1 } }), fin: sheets(sk.fin, 'painted'), foil: sk.foil,
    radiator: sk.radiator, glass: sk.glass, bell: sk.bell,
    white: m.hull ?? hm.white, plate: m.plate ?? hm.plate, dark: m.dark ?? hm.dark, accent: m.accent ?? hm.accent,
    metal: hm.metal, band: hm.band, soot: hm.soot, copper: hm.copper, pad: hm.pad, piston: hm.metal,
    gasket: { color: '#1C1E21', kind: 'dark' },
    seam: { color: SEAM_ON_WHITE, rough: 0.6 },
    seam_tank: { color: shade('#9CA2A9'), kind: 'metal' },
    seam_thrust: { color: shade('#34322F'), rough: 0.8 },
    lamp_landing: lens.landing, lamp_red: lens.red, lamp_green: lens.green, lamp_white: lens.white, lamp_beacon: lens.beacon,
    ...extra,
  };
}

export function build(g, m, view, extra = {}) {
  const hm = hullMaterials(m);
  const sk = skinsFor();
  const lens = Object.fromEntries(Object.entries(LENS).map(([k, [r, gr, b]]) => [k, basic(new THREE.Color(r, gr, b), { fog: false })]));

  // The hull as Blender modelled it, each paint by its name, the skins laid on today's pictures.
  const made = hull(g, MODEL, paintsOf(m, sk, hm, lens, extra), { wear: 'none' });
  g.userData.model = made;
  made.root.updateMatrixWorld(true);
  const toHull = new THREE.Matrix4();
  const skinned = [];
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const name = child.userData.surface?.paint;
    if (!SKINNED.has(name)) return;
    if (child.material.userData.plated) child.material.map = sk[name].map;
    skinned.push([child, name]);
  });
  // The fins' hairlines in the fin's own picture a shade darker, laid as the fin is: dark over the
  // soot of the lower fin, not one pale grey glowing across it. The crew's keep their paint.
  const seamHex = new THREE.Color(SEAM_ON_WHITE).getHexString();
  const finSeam = sk.fin.clone();
  finSeam.color.multiplyScalar(0.6);
  made.root.traverse((child) => {
    if (!child.isMesh || child.material.map || child.material.color?.getHexString() !== seamHex) return;
    let node = child.parent;
    while (node && node !== made.root && node !== made.nodes.crew) node = node.parent;
    if (node === made.nodes.crew) return;
    child.material = finSeam;
    skinned.push([child, 'fin']);
  });
  for (const [child, name] of skinned) {
    toHull.copy(made.root.matrixWorld).invert().multiply(child.matrixWorld);
    relaid(child, name, toHull, [2048, 1024]);
  }
  const node = made.nodes;
  node.crew.name = 'hn-hull-crew-model';

  // The rooms the outside sees through the glass, and the overhead well's lit back.
  const crew = new THREE.Group();
  const back = new THREE.Group();
  crew.name = 'hn-hull-crew';
  back.name = 'hn-hull-airlock';
  g.add(crew, back);
  const room = bin();
  const lock = bin();
  for (const w of openings().glass) {
    if (!w.well) continue;
    const s = SIDES[w.side];
    const pts = ccw(w.outline);
    const [u0, u1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
    const [y0, y1] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
    onFace(room, s, pts, [], -w.deep, (u, y) => cellAt('well', (u - u0) / (u1 - u0), (y - y0) / (y1 - y0)));
  }
  insideOf(room);
  airlockOf(lock);
  mesh(crew, room, sk.inside, 'hn-hull-crew-inside');
  mesh(back, lock, sk.inside, 'hn-hull-airlock-inside');

  // The legs, in one group the hull's weight moves.
  const legs = new THREE.Group();
  legs.name = 'hn-hull-legs';
  node.leg_a.parent.add(legs);
  for (const k of ['leg_a', 'leg_b', 'leg_c']) legs.add(node[k]);

  // The radiators on the model's hinges: each turns about its hinge line, outward.
  const radiators = radiatorPanels().map(({ side, u0, u1, hinge }) => {
    const s = SIDES[side];
    const [y0, y1] = RADIATORS.y;
    const free = hinge === u0 ? u1 : u0;
    const pivotAt = onSide(s, hinge, y0, 0.03);
    const axis = unit(add(onSide(s, hinge, y1, 0.03), pivotAt, -1));
    const pivot = ['radiator_aft_a', 'radiator_aft_b', 'radiator_dock'].map((k) => node[k]).reduce((best, p) => (p.position.distanceTo(new THREE.Vector3(...pivotAt)) < best.position.distanceTo(new THREE.Vector3(...pivotAt)) ? p : best));
    const probe = new THREE.Vector3(...add(onSide(s, free, (y0 + y1) / 2, 0.03), pivotAt, -1)).applyAxisAngle(new THREE.Vector3(...axis), 0.3);
    return { pivot, axis: new THREE.Vector3(...axis), sign: probe.x * s.n[0] + probe.z * s.n[2] > 0 ? 1 : -1 };
  });

  // The lamps' beams and halos at today's points; their lenses are the model's.
  const beams = bin();
  const halos = [];
  const halo = (colour, size, at, kind) => {
    const sprite = glow(g, colour, size, ...at, 0.85);
    sprite.visible = false;
    halos.push({ sprite, kind });
  };
  const spare = Object.fromEntries(OUT_BINS.map((k) => [k, bin()]));
  for (const k of [-1, 1]) {
    const { at, look } = fairingOf(spare, k * LIGHTS.canopy.x);
    beamOf(beams, add(at, look, 0.02), look, 7, 1.5);
    halo('#FFF4DC', 1.2, add(at, look, 0.05), 'landing');
  }
  for (const a of FINS.bearings) {
    const R = [Math.sin(a), 0, Math.cos(a)];
    const at = add(scale(R, Math.max(LIGHTS.fins.r, reachAt(LIGHTS.fins.y, a) + 0.34)), [0, LIGHTS.fins.y - 0.6, 0]);
    const look = unit(add(scale(R, 0.45), UP, -0.9));
    beamOf(beams, add(at, look, 0.02), look, 2.0, 0.9);
    halo('#FFF4DC', 1.0, add(at, look, 0.05), 'landing');
    const colour = turnOf(a, PI) < 0.01 ? 'white' : Math.sin(a) < 0 ? 'red' : 'green';
    const tipAt = add(scale(R, FINS.tip.r - 0.02), [0, FINS.tip.y[1] + 0.01, 0]);
    halo(`#${lens[colour].color.getHexString()}`, 0.9, add(tipAt, UP, 0.02), 'nav');
  }
  halo('#FF3A2A', BEACON, [0, NOSE.spike.lamp, 0], 'beacon');
  const beam = mesh(g, beams, sk.beam, 'hn-hull-beams');
  beam.visible = false;
  beam.scale.setScalar(0);  // folded to a point while dark, so the hull's measure leaves it out
  beam.renderOrder = 2;

  // Left out of pictures taken from inside: the crew section's skin and all in it; the lit airlock
  // also from the cage's column and the gangway, where the room's own airlock shows.
  if (view) {
    watched(node.crew, view, inCrew);
    watched(crew, view, inCrew);
    const gangway = ([x, y, z]) => x < -halfAt(y) + 0.1 && x > CAGE.x0 - 0.2 && Math.abs(z) < 1.2 && y > SILL - 0.6 && y < SILL + 2.6;
    watched(back, view, (eye) => inCrew(eye) || inColumn(eye) || gangway(eye));
  }

  return { root: g, legs, radiators, lens, halos, beam, open: 0, last: null, pivot: EYE[1], nodes: node };
}

// The legs taking the weight, the hull's small wobble in the air (about the pilot's height, so the
// windows hold still round the eye), the radiators opening in orbit, and the lights: bright while
// flying and dim on the berth, the beacon flashing in flight.
const SWAY = new THREE.Vector3();
export function idle(t, own, state = {}) {
  if (!own?.root) return;
  const phase = state.phase ?? 'docked';
  own.legs.position.y = FINS.stroke * (clamp(state.stroke ?? 1) - 1);

  const [ax, az] = state.sway ?? [0, 0];
  own.root.rotation.x = ax;
  own.root.rotation.z = az;
  SWAY.set(0, own.pivot, 0).applyEuler(own.root.rotation);
  own.root.position.set(-SWAY.x, own.pivot - SWAY.y, -SWAY.z);

  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.2);
  own.last = t;
  const want = phase === 'orbit' ? 1 : 0;
  own.open += Math.sign(want - own.open) * Math.min(Math.abs(want - own.open), dt / 4);
  for (const r of own.radiators) r.pivot.quaternion.setFromAxisAngle(r.axis, r.sign * RADIATORS.open * smooth(own.open));

  const flying = phase !== 'docked';
  const lit = !!(state.landing ?? STATE.landing);       // the flight deck's landing lights' switch
  const flash = t % 1.3 < 0.09 || (t + 0.22) % 1.3 < 0.07;
  for (const [name, material] of Object.entries(own.lens)) {
    const level = name === 'beacon' ? (flying ? (flash ? 1 : 0.25) : 0.22 + 0.08 * Math.sin(t * 1.6)) : flying || (name === 'landing' && lit) ? 1 : name === 'landing' ? 0.22 : 0.3;
    material.color.setRGB(...LENS[name].map((v) => v * level));
  }
  for (const { sprite, kind } of own.halos) sprite.visible = (flying && (kind !== 'beacon' || flash)) || (lit && kind === 'landing');
  own.beam.visible = lit || phase === 'lift' || phase === 'drop' || phase === 'land';
  own.beam.scale.setScalar(own.beam.visible ? 1 : 0);
}
