// The Invisible Jet's hull: the jet Wonder Woman 1984 (2020) takes out of the museum, as frames 01
// to 12 of the reference board show it. A Panavia Tornado airframe with the wings spread, in
// polished dark grey: the bulky, squared fuselage; the long drooping dark radome with its probe;
// the boxy raked intakes on the shoulders; the high wings, the fixed glove and the outer panel
// swept at 25 degrees, each with a finned drop tank on a pylon, and two small pods under the
// belly; the tall swept fin, pale grey and patched, with its fairing; the big drooping
// tailerons; the two round nozzles side by side, each with its ring of petals, that glow orange
// and white with a crew aboard. It stands tall on its gear, a twin-wheel nose leg with a lamp and
// two single-wheel main legs with their doors, yellow chocks under every wheel; the red stencil
// serial 0889 is on both sides under the cockpit, the green lamp on the starboard flank and the
// red one on the port flank (as the film's taxi and take-off frames show them), a red lamp under
// the belly and a white landing light. The cockpit is the film's: one long, low canopy over two
// seats side by side, hinged at its back, its panes glass, with the fixed windscreen ahead of it.
// The boarding ladder folds out of the port flank under the cockpit.
//
// It is invisible: built gone, the hull and its canopy's glass broken up into nothing
// (kit.dissolve), so that on its berth all that shows of it is a faint rippling, blue-violet,
// rainbow-fringed edge where its surfaces turn away (kit.ghost) and a few thin glints along its
// spine and leading edges; the chocks under its wheels and the museum's placard stand on the
// berth. Boarding, the outline flickers into view in full and the ladder folds out; seated, the
// owner is in mid-air: the seats, the column between them and the hoods are never dissolved, and
// show (with the lamps) whenever someone is aboard or the jet is there to be seen. Made solid
// with the switch, the hull comes back from its patches.
//
// What this file gives (invisiblejet.js puts it together):
//   build(g, m)                               the hull; returns the parts the rest move
//   doors(ajar, parts)                        the canopy swings up on its rear hinge and the ladder unfolds
//   outline(parts, drive, at, t, back, look)  the vanish, the outline and the glints, from when it started to go and to come back
//   engines(parts, drive)                     the afterburners, lit only with someone aboard
//   cockpit(g)                                the plain seats, column and hoods seen through the canopy
import { THREE, std, basic, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { between, hinge, leg, ground } from '../stock.js';
import { NOSE, BODY, INTAKE, WING, TAIL, FIN, NOZZLES, TANK, PODS, GEAR, LAMPS, SERIAL } from './plan.js';
import { SILL, CANOPY, HINGE, canopyAt, BOWS, SEATS, FLOOR, BULKHEAD } from './plan.js';
import { LADDER, LANDING, TIMING, GLOW, OUTLINE } from './plan.js';
import { PAL, FACE, metal, paint, lit, veil, dissolve, ghost, refract, gone, sparkle, aboard, seat, seatMats, column, hoods, stencil } from './kit.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const spline = (p0, p1, p2, p3, s) => 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s);

const AROUND = 28;                                  // faces round the fuselage
const SHOULDER = 4;                                 // of them, either side of the top, open over the cockpit
const TILE = 2;                                     // metres of hull one tile of the panel seams covers
const FOOT = 0.55;                                  // the windscreen's half-width where it meets the fuselage
const IDLE = 0.45;                                  // the afterburners' glow on the berth with a crew aboard
const END = -6.85;                                  // where the fuselage's skin ends round the nozzles
const TAPER = [-5.0, 1.06, 0.52, 3.0];              // where the boat-tail starts; its half-width, half-height and squareness at END
// The night's fill on the polished hull: the hangar's and the apron's cool light from above and
// the dark ground below, and the sheen along its edges where its surfaces turn away (01 to 06).
const SKY = [0.3, 0.4, 0.41];                       // from above, teal-grey
const EARTH = [0.05, 0.06, 0.06];                   // from below
const SHEEN = [0.16, 0.21, 0.22];                   // along the turning edges

// The fuselage's stations, nose first: the radome's, then the rest. The windscreen's foot, the
// canopy's front bow and its back end are stations, so the cockpit's opening has clean ends.
const RADOME = [NOSE.tip, 8.7, 8.55, 8.35, 8.1, 7.8, 7.45, NOSE.radome];
const BODYZ = [NOSE.radome, 6.75, 6.45, 6.15, 5.8, 5.45, 5.1, CANOPY.foot, 4.5, CANOPY.front, 3.9, 3.55, 3.2, 2.85, 2.5, 2.15, 1.88, CANOPY.rear, 1.25, 0.8, 0.3, -0.25, -0.8, -1.4, -2.0, -2.6, -3.2, -3.8, -4.4, -5.0, -5.6, -6.2, END];
// The same, coarser, for the shell that is all that is left once the jet is invisible.
const RADOME_LOW = [NOSE.tip, 8.5, 8.1, 7.6, NOSE.radome];
const BODY_LOW = [NOSE.radome, 6.2, 5.3, CANOPY.foot, CANOPY.front, 3.4, 2.5, CANOPY.rear, 0.5, -0.8, -2.2, -3.6, -5.0, END];

///////////////
// Shapes
///////////////

// A geometry from flat lists of points, texture coordinates and triangle corners.
function made(points, uvs, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Turn every face of a geometry round when most of them face away from `out(centre)`, the way
// out at a face's middle, so that each surface is seen from the side it is meant to be.
function outward(geometry, out) {
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let vote = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(p, index[i]);
    b.fromBufferAttribute(p, index[i + 1]);
    c.fromBufferAttribute(p, index[i + 2]);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const centre = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    vote += Math.sign(n.dot(out(centre)));
  }
  if (vote < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    geometry.index.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return geometry;
}

// A surface through rows of points ([x, y, z]), every row as long; `wrap` closes each row into a
// loop; `uv(point, row, col)` gives its texture coordinates; `skip(row, col)` leaves a face out.
function sheet(rows, { wrap = false, uv = null, skip = null } = {}) {
  const cols = rows[0].length;
  const points = [];
  const uvs = [];
  const index = [];
  rows.forEach((row, r) => row.forEach((p, c) => {
    points.push(...p);
    uvs.push(...(uv ? uv(p, r, c) : [c / (cols - 1), r / Math.max(1, rows.length - 1)]));
  }));
  const across = wrap ? cols : cols - 1;
  for (let r = 0; r < rows.length - 1; r += 1) {
    for (let c = 0; c < across; c += 1) {
      if (skip?.(r, c)) continue;
      const a = r * cols + c;
      const d = r * cols + ((c + 1) % cols);
      index.push(a, d, a + cols, d, d + cols, a + cols);
    }
  }
  return made(points, uvs, index);
}

// A flat cap over a loop of points, fanned from its middle.
function cap(loop) {
  const middle = [0, 1, 2].map((i) => loop.reduce((sum, p) => sum + p[i], 0) / loop.length);
  const points = [...loop, middle].flat();
  const uvs = [...loop, middle].flatMap((p) => [p[0] / TILE, p[2] / TILE]);
  const index = [];
  for (let i = 0; i < loop.length; i += 1) index.push(loop.length, i, (i + 1) % loop.length);
  return made(points, uvs, index);
}

// A flat plate of thickness `t` cut to `outline`, points [u, v] in the plane through `origin`
// along the directions `u` and `v`, its thickness along `w`.
function plate(outline, origin, u, v, w, t) {
  const at = ([a, b], side) => [0, 1, 2].map((i) => origin[i] + u[i] * a + v[i] * b + w[i] * side * t / 2);
  const front = outline.map((p) => at(p, 1));
  const back = outline.map((p) => at(p, -1));
  const middle = [0, 1, 2].map((i) => outline.reduce((sum, p) => sum + origin[i] + u[i] * p[0] + v[i] * p[1], 0) / outline.length);
  const pieces = [
    outward(cap(front), () => new THREE.Vector3(...w)),
    outward(cap(back), () => new THREE.Vector3(...w).negate()),
    outward(sheet([front, back], { wrap: true }), (c) => c.clone().sub(new THREE.Vector3(...middle))),
  ];
  return merge(pieces);
}

// A box w by h by d with its middle at [x, y, z], turned by [rx, ry, rz].
function cube(w, h, d, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  return placed(new THREE.BoxGeometry(w, h, d), [x, y, z], [rx, ry, rz]);
}
function placed(geometry, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return geometry;
}

// A round rod from point a (radius ra) to point b (radius rb), open at both ends.
function rod(a, b, ra, rb = ra, segments = 8, open = true) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const geometry = new THREE.CylinderGeometry(rb, ra, along.length(), segments, 1, open);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  geometry.applyMatrix4(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1)));
  return geometry;
}

// A shape turned round the z axis from its profile [z, r], nose first, its middle at [x, y].
function spindle(profile, segments, [x, y]) {
  const points = [];
  const uvs = [];
  const index = [];
  profile.forEach(([z, r], i) => {
    for (let j = 0; j <= segments; j += 1) {
      const a = (j / segments) * TAU;
      points.push(x + r * Math.sin(a), y + r * Math.cos(a), z);
      uvs.push((a * 0.4) / TILE, z / TILE);
    }
    if (i === profile.length - 1) return;
    for (let j = 0; j < segments; j += 1) {
      const p = i * (segments + 1) + j;
      index.push(p, p + 1, p + segments + 1, p + 1, p + segments + 2, p + segments + 1);
    }
  });
  return outward(made(points, uvs, index), (c) => new THREE.Vector3(c.x - x, c.y - y, 0));
}

// Every geometry in `pieces` made one, so that each material is drawn once.
function merge(pieces) {
  const points = [];
  const normals = [];
  const uvs = [];
  const index = [];
  let base = 0;
  for (const piece of pieces) {
    const p = piece.attributes.position;
    if (!piece.attributes.normal) piece.computeVertexNormals();
    const n = piece.attributes.normal;
    const t = piece.attributes.uv;
    for (let i = 0; i < p.count; i += 1) {
      points.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
    if (piece.index) for (let i = 0; i < piece.index.count; i += 1) index.push(base + piece.index.getX(i));
    else for (let i = 0; i < p.count; i += 1) index.push(base + i);
    base += p.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

// The same geometry mirrored to the other side of the jet, its faces still looking out.
function mirror(geometry) {
  const copy = geometry.clone();
  copy.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  const index = copy.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  copy.computeVertexNormals();
  return copy;
}
const both = (geometry) => [geometry, mirror(geometry)];

///////////////
// The fuselage
///////////////

// BODY smoothed: the fuselage's middle, half-width, half-height and squareness at z.
function station(z) {
  const n = BODY.length;
  let i = 0;
  while (i < n - 2 && BODY[i + 1][0] > z) i += 1;
  const s = clamp((BODY[i][0] - z) / (BODY[i][0] - BODY[i + 1][0]));
  const rows = [BODY[Math.max(0, i - 1)], BODY[i], BODY[i + 1], BODY[Math.min(n - 1, i + 2)]];
  const v = (c) => spline(rows[0][c], rows[1][c], rows[2][c], rows[3][c], s);
  const st = { cy: v(1), a: Math.max(0.012, v(2)), b: Math.max(0.012, v(3)), n: Math.max(2, v(4)) };
  // Aft of the tailerons' roots the engine box closes in round the two nozzles, its corners
  // rounding off, so that from astern the jet ends in the pair of pipes (09, 10), not a slab.
  const k = clamp((TAPER[0] - z) / (TAPER[0] - END));
  if (k <= 0) return st;
  const e = k * k * (3 - 2 * k);
  return { cy: lerp(st.cy, NOZZLES.y, e), a: lerp(st.a, TAPER[1], e), b: lerp(st.b, TAPER[2], e), n: lerp(st.n, TAPER[3], e) };
}
// The point of a station at angle `th` round it: 0 on top, PI / 2 on the port side (+x).
function onRing(st, z, th) {
  const [s, c] = [Math.sin(th), Math.cos(th)];
  return [st.a * Math.sign(s) * Math.abs(s) ** (2 / st.n), st.cy + st.b * Math.sign(c) * Math.abs(c) ** (2 / st.n), z];
}
// The skin's height over the top at x, and its half-width at height y, at z.
function skinY(z, x) {
  const st = station(z);
  return st.cy + st.b * Math.max(0, 1 - Math.abs(x / st.a) ** st.n) ** (1 / st.n);
}
function skinX(z, y) {
  const st = station(z);
  return st.a * Math.max(0, 1 - Math.abs((y - st.cy) / st.b) ** st.n) ** (1 / st.n);
}

// The skin's height under the belly at x, at z.
function underY(z, x) {
  const st = station(z);
  return st.cy - st.b * Math.max(0, 1 - Math.abs(x / st.a) ** st.n) ** (1 / st.n);
}

// The cockpit's opening in the top of the fuselage at z: its half-width, which is the canopy's at
// the rail, narrowing under the windscreen to its foot; and the height of the sill along its edge.
const opened = (z) => z >= CANOPY.rear - 1e-6 && z <= CANOPY.foot + 1e-6;
function opening(z) {
  if (z <= CANOPY.front) return { half: canopyAt(z).half, sill: SILL };
  const k = clamp((z - CANOPY.front) / (CANOPY.foot - CANOPY.front));
  return { half: lerp(canopyAt(CANOPY.front).half, FOOT, k), sill: lerp(SILL, skinY(CANOPY.foot, FOOT), k) };
}

// The fuselage's skin through the stations at `zs`, nose first, `around` faces round each, a seam
// along the belly. With `open`, the faces over the top between the canopy's rails are left out,
// and the vertex at each rail lies on the rail's line. Closed at the tail with a flat plate.
function loft(zs, around, open, tail) {
  const half = around / 2;
  const thetas = [];
  const rows = zs.map((z) => {
    const st = station(z);
    const top = open && opened(z) ? Math.asin(Math.min(1, (opening(z).half / st.a) ** (st.n / 2))) : (SHOULDER / half) * Math.PI;
    const row = [];
    const turns = [];
    for (let j = 0; j <= around; j += 1) {
      const k = j - half;
      const th = Math.abs(k) <= SHOULDER ? top * (k / SHOULDER) : Math.sign(k) * (top + (Math.PI - top) * ((Math.abs(k) - SHOULDER) / (half - SHOULDER)));
      row.push(onRing(st, z, th));
      turns.push(th * ((st.a + st.b) / 2));
    }
    thetas.push(turns);
    return row;
  });
  const skip = open ? (r, c) => opened(zs[r]) && opened(zs[r + 1]) && c >= half - SHOULDER && c < half + SHOULDER : null;
  const skin = outward(sheet(rows, { uv: (p, r, c) => [thetas[r][c] / TILE, p[2] / TILE], skip }), (c) => new THREE.Vector3(c.x, c.y - 2.5, 0));
  // The seam along the belly is smooth: its two columns share one normal.
  const n = skin.attributes.normal;
  for (let r = 0; r < rows.length; r += 1) {
    const [a, b] = [r * (around + 1), r * (around + 1) + around];
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  if (!tail) return { skin, end: null };
  const last = rows[rows.length - 1].slice(0, around);
  return { skin, end: outward(cap(last), () => new THREE.Vector3(0, 0, -1)) };
}

// The coaming each side of the cockpit's opening: a strip from the fuselage's skin at the rail's
// line up to the sill, where the canopy's rail and the windscreen sit.
function coaming(zs) {
  const rows = zs.filter(opened).map((z) => {
    const { half, sill } = opening(z);
    return [[half, skinY(z, half), z], [half, sill + 0.002, z]];
  });
  return both(sheet(rows));
}

///////////////
// Wings, fin and tail
///////////////

// The half-thickness of a symmetrical section at u along its chord, for a thickness t.
const section = (u, t) => 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
// Round a section, a closed loop: along the upper face from the trailing edge to the leading edge,
// back along the lower face.
const CHORD = [1, 0.78, 0.55, 0.34, 0.18, 0.07, 0.018, 0, 0.018, 0.07, 0.18, 0.34, 0.55, 0.78];

// A lifting surface through its stations, each { le, te, t, n }: the leading and trailing edges'
// points, the thickness, and the way its upper face looks. Capped at its last station.
function airfoil(stations, uv, tip = true) {
  const rows = stations.map(({ le, te, t, n }) => CHORD.map((u, i) => {
    const side = i < CHORD.length / 2 ? 1 : -1;
    const h = section(u, t);
    return [0, 1, 2].map((k) => le[k] + (te[k] - le[k]) * u + n[k] * side * h);
  }));
  // The way out at a face's middle: up or down its thickness from the middle surface, found along
  // the span square to the chord.
  const first = new THREE.Vector3(...stations[0].le);
  const chord = new THREE.Vector3(...stations[0].te).sub(first).normalize();
  const span = new THREE.Vector3(...stations[stations.length - 1].le).sub(first);
  span.addScaledVector(chord, -span.dot(chord));
  const n = new THREE.Vector3(...stations[0].n);
  const out = (c) => {
    const s = clamp(c.clone().sub(first).dot(span) / span.lengthSq());
    const mid = first.clone().addScaledVector(span, s);
    return n.clone().multiplyScalar(Math.sign(c.clone().sub(mid).dot(n)) || 1);
  };
  const skin = outward(sheet(rows, { wrap: true, uv }), out);
  if (!tip) return [skin];
  return [skin, outward(cap(rows[rows.length - 1]), () => span.clone())];
}
const planform = (p) => [p[0] / TILE, p[2] / TILE];

// A wing's stations from its plan points ([root LE, tip LE, tip TE, root TE], [x, z]), the height
// of its middle and its thickness at root and tip, cut into `cuts` spans.
function wingStations(points, y, thick, cuts) {
  const [rl, tl, tt, rt] = points;
  const out = [];
  for (let i = 0; i <= cuts; i += 1) {
    const s = i / cuts;
    const yy = lerp(y[0], y[1], s);
    out.push({
      le: [lerp(rl[0], tl[0], s), yy, lerp(rl[1], tl[1], s)],
      te: [lerp(rt[0], tt[0], s), yy, lerp(rt[1], tt[1], s)],
      t: lerp(thick[0], thick[1], s),
      n: [0, 1, 0],
    });
  }
  return out;
}

// The fin: rows up its height from the root, which follows the spine, to the tip; [z, y] of the
// leading edge along FIN.edge's front and of the trailing edge down its rudder.
function finStations(cuts) {
  const [fillet, knee, top, tipTE, footTE] = FIN.edge;
  const at = (p, q, y) => lerp(p[0], q[0], clamp((y - p[1]) / (q[1] - p[1])));
  const out = [];
  // The root: the dorsal fillet's foot along the spine, sunk a little into it.
  const rootY = (z) => skinY(Math.max(z, END), 0) - 0.04;
  out.push({ le: [0, rootY(fillet[0]), fillet[0]], te: [0, rootY(footTE[0]), footTE[0]], t: FIN.thick * 1.15, n: [1, 0, 0], root: true });
  for (let i = 0; i <= cuts; i += 1) {
    const y = lerp(knee[1], top[1], i / cuts);
    out.push({ le: [0, y, at(knee, top, y)], te: [0, y, at(footTE, tipTE, y)], t: lerp(FIN.thick, FIN.thick * 0.32, i / cuts), n: [1, 0, 0] });
  }
  return out;
}

///////////////
// Textures
///////////////

// One 2 m tile of the polished skin: panels a shade apart, their seams and rivet rows.
function panelling() {
  const texture = canvasTex(512, 512, (pen, w, h) => {
    const xs = [0, 0.27, 0.58, 0.81, 1];
    const ys = [0, 0.36, 0.7, 1];
    for (let i = 0; i < xs.length - 1; i += 1) {
      for (let j = 0; j < ys.length - 1; j += 1) {
        const shade = 236;
        pen.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 3})`;
        pen.fillRect(xs[i] * w, ys[j] * h, (xs[i + 1] - xs[i]) * w, (ys[j + 1] - ys[j]) * h);
      }
    }
    pen.fillStyle = 'rgba(48, 54, 58, 0.38)';
    for (const x of xs) pen.fillRect(x * w - 0.5, 0, 1, h);
    for (const y of ys) pen.fillRect(0, y * h - 0.5, w, 1);
    pen.fillStyle = 'rgba(70, 76, 80, 0.2)';
    for (const x of xs) for (let y = 6; y < h; y += 14) pen.fillRect(x * w + 4, y, 2, 2);
    for (const y of ys) for (let x = 6; x < w; x += 14) pen.fillRect(x, y * h + 4, 2, 2);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The fin's paint, pale grey with the darker patches frame 02 shows, its panel seams and the
// rudder's hinge line; laid over the fin from z FIN_UV[0] to [1] and y FIN_UV[2] to [3].
const FIN_UV = [-7.7, -2.5, 3.0, 6.1];
function finPaint() {
  return canvasTex(512, 320, (pen, w, h) => {
    pen.fillStyle = PAL.fin;
    pen.fillRect(0, 0, w, h);
    const u = (z) => ((z - FIN_UV[0]) / (FIN_UV[1] - FIN_UV[0])) * w;
    const v = (y) => (1 - (y - FIN_UV[2]) / (FIN_UV[3] - FIN_UV[2])) * h;
    // The patches are worn, soft-edged and only a shade darker, as the lit fin in 02 shows them.
    pen.fillStyle = PAL.patch;
    pen.globalAlpha = 0.4;
    pen.filter = 'blur(6px)';
    for (const [z0, z1, y0, y1] of [[-5.3, -4.5, 3.5, 4.1], [-6.6, -5.9, 4.4, 4.9], [-7.2, -6.7, 3.6, 4.3], [-6.2, -5.6, 3.55, 3.9]]) pen.fillRect(u(z0), v(y1), u(z1) - u(z0), v(y0) - v(y1));
    pen.globalAlpha = 1;
    pen.filter = 'none';
    pen.strokeStyle = 'rgba(52, 58, 62, 0.45)';
    pen.lineWidth = 2;
    pen.beginPath();
    for (const y of [3.9, 4.6, 5.3]) {
      pen.moveTo(0, v(y));
      pen.lineTo(w, v(y));
    }
    pen.moveTo(u(-7.0), v(3.45));
    pen.lineTo(u(-6.95), v(5.95));
    pen.stroke();
  });
}

// The engines' faces deep in the nozzles: the flame holder's rings and spokes round a hub.
function engineFace() {
  return canvasTex(128, 128, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#15171A';
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = '#4A4F54';
    pen.lineWidth = 3;
    for (const r of [0.2, 0.42, 0.66, 0.9]) {
      pen.beginPath();
      pen.arc(c, c, r * c, 0, TAU);
      pen.stroke();
    }
    pen.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      pen.beginPath();
      pen.moveTo(c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2);
      pen.lineTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
      pen.stroke();
    }
  });
}

// The lit afterburner seen down a nozzle (09, 10): white at the middle, orange rings, a violet
// edge.
function burnerCore() {
  return canvasTex(128, 128, (pen, w) => {
    const c = w / 2;
    const r = pen.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, '#FFFFFF');
    r.addColorStop(0.22, PAL.core);
    r.addColorStop(0.55, PAL.burn);
    r.addColorStop(0.85, '#B4508E');
    r.addColorStop(1, 'rgba(60, 20, 60, 0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = 'rgba(255, 236, 190, 0.85)';
    pen.lineWidth = 3;
    for (const k of [0.38, 0.62, 0.84]) {
      pen.beginPath();
      pen.arc(c, c, k * c, 0, TAU);
      pen.stroke();
    }
  });
}

// The plume along its length: bright at the nozzle, fading to nothing, with the shock diamonds.
function plumeFade() {
  return canvasTex(32, 256, (pen, w, h) => {
    const g = pen.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.25, 'rgba(255, 200, 140, 0.8)');
    g.addColorStop(0.7, 'rgba(255, 140, 60, 0.3)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (const k of [0.82, 0.62, 0.44]) pen.fillRect(0, k * h, w, h * 0.04);
  });
}

// Light a dissolving material of the hull with the night's fill (SKY over EARTH by which way its
// surface faces, in its own colour) and the cool sheen along its turning edges, so that with no
// environment map the polished metal still reads round and shaded, and its outline holds against
// the night, from whichever side it is seen. The dissolve stays as kit.dissolve made it.
const vec = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
function fill(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 ijUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float ijSky = 0.5 + 0.5 * dot(normal, ijUp);
  float ijTurn = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * mix(${vec(EARTH)}, ${vec(SKY)}, ijSky) + ${vec(SHEEN)} * ijTurn * ijSky;`);
  };
  material.customProgramCacheKey = () => 'ij-dissolve-fill';
  return material;
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const v = veil();
  const spent = {};
  const tally = (area, geometry) => {
    spent[area] = (spent[area] ?? 0) + (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    return geometry;
  };
  // Every lit material of the jet breaks up with its veil; the seats, the column and the hoods,
  // the canopy's glass, the lamps, the ladder and what stands on the berth do not.
  const veiled = new Set();
  const own = (material) => {
    veiled.add(dissolve(material, v));
    return material;
  };
  const tile = panelling();
  const mat = {
    hull: fill(own(Object.assign(metal(PAL.hull, 0.3), { map: tile }))),
    belly: fill(own(Object.assign(metal(PAL.belly, 0.34), { map: tile }))),
    radome: fill(own(metal(PAL.radome, 0.24))),
    fin: fill(own(Object.assign(metal('#FFFFFF', 0.36), { map: finPaint() }))),
    frame: fill(own(Object.assign(metal(PAL.frame, 0.4), { side: THREE.DoubleSide }))),
    dark: own(Object.assign(paint('#0D0F11', 0.95), { side: THREE.DoubleSide })),
    burnt: fill(own(metal('#3A3E42', 0.42))),
    petal: fill(own(Object.assign(metal('#7E8489', 0.34), { side: THREE.DoubleSide }))),
    face: own(Object.assign(std('#FFFFFF', { rough: 0.7, metal: 0.3 }), { map: engineFace() })),
    gear: own(std(PAL.gear, { rough: 0.5, metal: 0.35, flat: false })),
    tyre: own(std(PAL.tyre, { rough: 0.85, flat: false })),
    hub: own(std('#1E2123', { rough: 0.55, metal: 0.4, flat: false })),
    tag: own(std(PAL.tag, { rough: 0.7, side: THREE.DoubleSide })),
    tub: own(Object.assign(paint(PAL.tub, 0.85), { side: THREE.BackSide })),
    wall: own(paint(PAL.wall, 0.8)),
  };
  // The canopy's glass catches the light pale green, strongest where it turns away from the eye,
  // so the bubble reads as glazed over the seats from any side (01, 03, 04).
  const glass = std(PAL.glass, { rough: 0.05, metal: 0.6, opacity: 0.3, flat: false });
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float ijRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
  totalEmissiveRadiance += vec3(0.26, 0.40, 0.33) * (0.07 + 0.8 * ijRim);
  diffuseColor.a = mix(diffuseColor.a, 0.7, ijRim);`);
  };
  // It breaks up with the hull, so the invisible jet has no bubble over its seats.
  const glaze = glass.onBeforeCompile;
  own(glass);
  const patches = glass.onBeforeCompile;
  glass.onBeforeCompile = (shader, renderer) => {
    glaze(shader, renderer);
    patches(shader, renderer);
  };
  glass.customProgramCacheKey = () => 'ij-glass-dissolve';
  const shell = ghost(v);
  Object.assign(shell, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

  const casters = [];
  const meshes = [];
  const put = (parent, geometry, material, { cast = false, area = null } = {}) => {
    if (area) tally(area, geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = cast;
    parent.add(mesh);
    meshes.push(mesh);
    if (cast) casters.push(mesh);
    return mesh;
  };
  // What each material is made of, gathered and drawn as one mesh at the end.
  const heap = new Map();
  const add = (material, area, ...pieces) => {
    for (const piece of pieces.flat()) {
      tally(area, piece);
      heap.set(material, [...(heap.get(material) ?? []), piece]);
    }
  };
  const ghosts = [];

  // ---- the fuselage and the radome (01, 03, 04, 05, 06) ----
  const body = loft(BODYZ, AROUND, true, true);
  add(mat.hull, 'fuselage', body.skin);
  add(mat.burnt, 'nozzles', body.end);
  add(mat.frame, 'canopy', coaming(BODYZ));
  add(mat.radome, 'fuselage', loft(RADOME, AROUND, false, false).skin);
  // The pitot probe on the radome's tip, thicker at its root.
  add(mat.gear, 'fuselage', rod([0, BODY[0][1], NOSE.tip - 0.08], [0, BODY[0][1] - 0.01, NOSE.tip + 0.25], 0.045, NOSE.r, 8, false), rod([0, BODY[0][1] - 0.01, NOSE.tip + 0.25], [0, BODY[0][1] - 0.02, NOSE.probe], NOSE.r, NOSE.r * 0.5, 6, false));
  ghosts.push(loft(BODY_LOW, 16, true, false).skin, loft(RADOME_LOW, 16, false, false).skin);
  // The fairing under the fin's overhang, between the nozzles.
  add(mat.hull, 'fuselage', cube(0.24, 0.32, 0.7, [0, 3.0, END - 0.3]));

  // ---- the intakes (01, 03, 05): boxy, slab-sided, their lips raked ----
  const intake = (low) => {
    const lengths = low ? [0, 1.2, 3.4, INTAKE.lip - INTAKE.end] : [0, 0.35, 1.0, 2.0, 3.0, 4.2, INTAKE.lip - INTAKE.end];
    const loops = lengths.map((d) => {
      const z = INTAKE.lip - d;
      const k = clamp((d - 2.85) / (INTAKE.lip - INTAKE.end - 2.85));
      const rake = INTAKE.rake * clamp(1 - d / 2.4);
      const outer = lerp(INTAKE.outer, skinX(INTAKE.end, 2.4) + 0.04, k * k);
      const top = lerp(INTAKE.top, INTAKE.top - 0.06, k);
      const bottom = lerp(INTAKE.bottom, INTAKE.bottom + 0.12, k);
      const c = 0.07;
      const at = (x, y) => [x, y, z - rake * ((INTAKE.top - y) / (INTAKE.top - INTAKE.bottom))];
      return [at(skinX(z, top) - 0.03, top), at(outer - c, top), at(outer, top - c), at(outer, bottom + c), at(outer - c, bottom), at(Math.max(0.5, skinX(z, bottom) - 0.03), bottom)];
    });
    const middle = (c) => new THREE.Vector3(c.x - 1.2, c.y - (INTAKE.top + INTAKE.bottom) / 2, 0);
    const skin = outward(sheet(loops, { wrap: true, uv: (p) => [(p[1] + p[0]) / TILE, p[2] / TILE] }), middle);
    if (low) return { skin };
    // The lip: a rim round the mouth, the duct's walls a little way in, and its dark end.
    const lip = loops[0];
    const centre = [0, 1, 2].map((i) => lip.reduce((sum, p) => sum + p[i], 0) / lip.length);
    const inset = lip.map((p) => [0, 1, 2].map((i) => (i === 2 ? p[2] - 0.02 : p[i] + (centre[i] - p[i]) * 0.12)));
    const deep = inset.map((p) => [p[0], p[1], p[2] - 0.45]);
    const rim = outward(sheet([lip, inset], { wrap: true }), () => new THREE.Vector3(0, 0, 1));
    const duct = outward(sheet([inset, deep], { wrap: true }), (c) => new THREE.Vector3(centre[0] - c.x, centre[1] - c.y, 0));
    const end = outward(cap(deep), () => new THREE.Vector3(0, 0, 1));
    return { skin, rim, duct, end };
  };
  const port = intake(false);
  add(mat.hull, 'intakes', both(port.skin), both(port.rim));
  add(mat.dark, 'intakes', both(port.duct), both(port.end));
  ghosts.push(...both(intake(true).skin));

  // ---- the wings (01, 03, 09, 10): the fixed glove and the outer wing, spread ----
  const glove = airfoil([
    { le: [WING.glove[0][0], WING.y[0], WING.glove[0][1]], te: [WING.glove[3][0], WING.y[0], WING.glove[3][1]], t: WING.thick[0] * 1.3, n: [0, 1, 0] },
    { le: [WING.glove[1][0], WING.y[0], WING.glove[1][1]], te: [WING.glove[2][0], WING.y[0], WING.glove[2][1]], t: WING.thick[0], n: [0, 1, 0] },
  ], planform, false);
  const outerWing = airfoil(wingStations(WING.outer, WING.y, WING.thick, 3), planform);
  add(mat.hull, 'wings', ...glove.map(both), ...outerWing.map(both));
  ghosts.push(...glove.flatMap(both), ...outerWing.flatMap(both));

  // ---- the tailerons, all-moving and drooping toward their tips ----
  const tail = airfoil(wingStations(TAIL.plane, TAIL.y, TAIL.thick, 1), planform);
  add(mat.hull, 'tail', ...tail.map(both));
  ghosts.push(...tail.flatMap(both));

  // ---- the fin (02, 09, 10): tall, swept, pale and patched, with its fairing near the top ----
  const finUV = (p) => [(p[2] - FIN_UV[0]) / (FIN_UV[1] - FIN_UV[0]), (p[1] - FIN_UV[2]) / (FIN_UV[3] - FIN_UV[2])];
  const fin = airfoil(finStations(4), finUV);
  add(mat.fin, 'tail', ...fin);
  ghosts.push(fin[0]);
  const { fairing } = FIN;
  add(mat.fin, 'tail', spindle([[fairing.z[0] + 0.02, 0.01], [fairing.z[0] - 0.12, 0.075], [fairing.z[0] - 0.35, fairing.r], [fairing.z[1] + 0.15, fairing.r], [fairing.z[1], 0.05]], 10, [0, fairing.y]));

  // ---- the nozzles (09, 10): two round pipes side by side, each with its ring of petals ----
  const ring = NOZZLES.petals;
  const petals = [];
  for (const side of [-1, 1]) {
    const x = side * NOZZLES.x;
    const y = NOZZLES.y;
    add(mat.burnt, 'nozzles', rod([x, y, END + 0.3], [x, y, NOZZLES.exit + 0.24], NOZZLES.r + 0.035, NOZZLES.r + 0.025, 20));
    add(mat.dark, 'nozzles', outward(rod([x, y, END + 0.2], [x, y, NOZZLES.exit + 0.02], NOZZLES.r - 0.03, NOZZLES.r - 0.03, 16), (c) => new THREE.Vector3(x - c.x, y - c.y, 0)));
    add(mat.face, 'nozzles', placed(new THREE.CircleGeometry(NOZZLES.r - 0.03, 16), [x, y, END + 0.25], [0, Math.PI, 0]));
    // The petals, each a curved leaf from the pipe's lip in to the exit, a little gap between.
    for (let k = 0; k < ring; k += 1) {
      const a0 = ((k + 0.06) / ring) * TAU;
      const a1 = ((k + 0.94) / ring) * TAU;
      const leaf = [0, 1, 2].map((i) => {
        const a = lerp(a0, a1, i / 2);
        return [[x + (NOZZLES.r + 0.025) * Math.sin(a), y + (NOZZLES.r + 0.025) * Math.cos(a), NOZZLES.exit + 0.24], [x + (NOZZLES.r - 0.04) * Math.sin(a), y + (NOZZLES.r - 0.04) * Math.cos(a), NOZZLES.exit]];
      });
      petals.push(outward(sheet([leaf.map((p) => p[0]), leaf.map((p) => p[1])]), (c) => new THREE.Vector3(c.x - x, c.y - y, 0)));
    }
  }
  const petalRing = put(g, tally('nozzles', merge(petals)), mat.petal);
  // The lit cores, unseen until the engines burn, and the plume behind each.
  const coreMat = basic('#FFFFFF', { additive: true, opacity: 0, fog: false });
  coreMat.map = burnerCore();
  const cores = put(g, merge([-1, 1].map((side) => placed(new THREE.CircleGeometry(NOZZLES.r - 0.04, 16), [side * NOZZLES.x, NOZZLES.y, END + 0.22], [0, Math.PI, 0]))), coreMat, { area: 'nozzles' });
  cores.visible = false;
  const plumeMat = basic(PAL.burn, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  plumeMat.map = plumeFade();
  const cone = (side) => {
    const geometry = new THREE.CylinderGeometry(0.1, NOZZLES.r - 0.06, 1, 14, 1, true);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(side * NOZZLES.x, 0, -0.5);
    return geometry;
  };
  const plume = put(g, merge([cone(-1), cone(1)]), plumeMat, { area: 'nozzles' });
  plume.position.set(0, NOZZLES.y, NOZZLES.exit);
  plume.visible = false;
  const flames = [-1, 1].map((side) => glow(g, PAL.burn, 1.4, side * NOZZLES.x, NOZZLES.y, NOZZLES.exit - 0.15, 0));
  for (const flame of flames) flame.visible = false;

  // ---- the stores: a finned drop tank on a pylon under each wing (03, 09, 10), two pods under
  // the belly with their red tags (11) ----
  const tankProfile = [[TANK.nose, 0.006], [TANK.nose - 0.12, 0.13], [TANK.nose - 0.35, 0.25], [TANK.nose - 0.7, 0.34], [TANK.nose - 1.1, 0.39], [TANK.nose - 1.5, TANK.r], [TANK.tail + 1.4, TANK.r], [TANK.tail + 0.85, 0.37], [TANK.tail + 0.45, 0.3], [TANK.tail + 0.15, 0.19], [TANK.tail, 0.08], [TANK.tail - 0.02, 0.006]];
  const tank = spindle(tankProfile, 16, [TANK.x, TANK.y]);
  const tankFins = [0, 1, 2].map((i) => {
    const a = (i / TANK.fins) * TAU;
    const out = [Math.sin(a), Math.cos(a), 0];
    return plate([[TANK.tail + 0.6, 0.33], [TANK.tail + 0.05, 0.16], [TANK.tail - 0.04, 0.44], [TANK.tail + 0.22, 0.47]], [TANK.x, TANK.y, 0], [0, 0, 1], out, [Math.cos(a), -Math.sin(a), 0], 0.018);
  });
  const wingUnder = WING.y[0] - (WING.y[0] - WING.y[1]) * ((TANK.x - WING.outer[0][0]) / (WING.outer[1][0] - WING.outer[0][0])) - 0.06;
  const pylon = plate([[TANK.pylon[0], TANK.y + TANK.r - 0.05], [TANK.pylon[1], TANK.y + TANK.r - 0.05], [TANK.pylon[1] - 0.35, wingUnder + 0.04], [TANK.pylon[0] + 0.15, wingUnder + 0.04]], [TANK.x, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], 0.07);
  add(mat.belly, 'stores', both(tank), ...tankFins.map(both), both(pylon));
  ghosts.push(...both(spindle(tankProfile.filter((_, i) => i % 2 === 0 || i === tankProfile.length - 1), 10, [TANK.x, TANK.y])));
  const podProfile = [[PODS.nose, 0.005], [PODS.nose - 0.15, 0.09], [PODS.nose - 0.4, 0.15], [PODS.nose - 0.8, PODS.r], [PODS.tail + 0.6, PODS.r], [PODS.tail + 0.25, 0.13], [PODS.tail, 0.06], [PODS.tail - 0.02, 0.005]];
  const pod = spindle(podProfile, 12, [PODS.x, PODS.y]);
  const podPylon = plate([[-1.0, PODS.y + PODS.r - 0.04], [0.9, PODS.y + PODS.r - 0.04], [0.7, underY(0, PODS.x) + 0.04], [-0.85, underY(0, PODS.x) + 0.04]], [PODS.x, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], 0.06);
  add(mat.belly, 'stores', both(pod), both(podPylon));
  add(mat.tag, 'stores', both(cube(0.05, 0.26, 0.004, [PODS.x, PODS.y - PODS.r - 0.12, PODS.nose - 0.55])));

  // ---- the landing gear (03, 04, 08, 09, 11): a twin-wheel nose leg with its lamp, two
  // single-wheel main legs with their doors, each leg folding away in a group of its own ----
  // A tyre's section, [along its axle, radius], from the hub round its tread and back.
  const tyre = (r, w) => [[-w / 2, 0.62 * r], [-w / 2, 0.9 * r], [-0.42 * w, 0.98 * r], [-0.2 * w, r], [0.2 * w, r], [0.42 * w, 0.98 * r], [w / 2, 0.9 * r], [w / 2, 0.62 * r]];
  const wheel = (parent, [x, y, z], r, w, segments) => {
    const geometry = spindle(tyre(r, w), segments, [0, 0]);
    geometry.rotateY(Math.PI / 2);
    geometry.translate(x, y, z);
    put(parent, geometry, mat.tyre, { area: 'gear' });
    const hub = new THREE.CylinderGeometry(0.34 * r, 0.34 * r, w * 0.86, 12);
    hub.rotateZ(Math.PI / 2);
    hub.translate(x, y, z);
    put(parent, hub, mat.hub, { area: 'gear' });
  };
  const noseLeg = leg(g, [0, 1.95, GEAR.nose.at[1] - 0.6]);
  {
    const [x, z] = GEAR.nose.at;
    const { r, w, gap, top } = GEAR.nose;
    const knee = 0.74;
    const parts = [
      rod([x, top + 0.05, z], [x, knee, z], 0.075, 0.075, 8, false),
      rod([x, knee + 0.02, z], [x, r + 0.1, z + 0.02], 0.055, 0.055, 8),
      rod([x - w - gap / 2, r, z + 0.02], [x + w + gap / 2, r, z + 0.02], 0.035, 0.035, 8, false),
      rod([x, 1.32, z], [x, top + 0.02, z - 0.72], 0.032, 0.032, 6, false),
      cube(0.03, 0.2, 0.05, [x, knee - 0.1, z + 0.09], [0.45, 0, 0]),
      cube(0.03, 0.2, 0.05, [x, knee - 0.27, z + 0.09], [-0.45, 0, 0]),
      cube(0.1, 0.1, 0.12, [x, r + 0.12, z + 0.02]),
      rod([x, GEAR.nose.lamp[1], GEAR.nose.lamp[2] - 0.1], [x, GEAR.nose.lamp[1], GEAR.nose.lamp[2] + 0.02], 0.065, 0.06, 8, false),
    ];
    put(noseLeg, merge(parts), mat.gear, { area: 'gear' });
    for (const side of [-1, 1]) wheel(noseLeg, [x + side * (gap / 2 + w / 2), r, z + 0.02], r, w, 20);
    // The nose bay's doors, open either side of the leg.
    put(noseLeg, merge([-1, 1].map((side) => cube(0.025, 0.46, 1.0, [x + side * 0.26, underY(z, 0.26) - 0.2, z - 0.2], [0, 0, side * 0.12]))), mat.hull, { area: 'gear' });
  }
  for (const side of [-1, 1]) {
    const group = leg(g, [side * 1.2, GEAR.main.top + 0.1, GEAR.main.at[1] + 0.3]);
    const { r, w, top } = GEAR.main;
    const x = side * GEAR.main.at[0];
    const z = GEAR.main.at[1];
    const sx = x - side * (w / 2 + 0.07);              // the leg stands inboard of its wheel
    const knee = 1.02;
    const parts = [
      rod([sx, top + 0.06, z], [sx, knee, z], 0.09, 0.09, 8, false),
      rod([sx, knee + 0.02, z], [sx, r, z], 0.065, 0.065, 8),
      rod([sx, r, z], [x, r, z], 0.045, 0.045, 8, false),
      rod([sx, 1.2, z], [side * 0.95, underY(z + 0.42, 0.95) + 0.03, z + 0.42], 0.035, 0.035, 6, false),
      rod([sx, 1.28, z], [sx - side * 0.02, top + 0.02, z + 0.75], 0.04, 0.04, 6, false),
      cube(0.035, 0.24, 0.05, [sx, knee - 0.12, z + 0.1], [0.4, 0, 0]),
      cube(0.035, 0.24, 0.05, [sx, knee - 0.32, z + 0.1], [-0.4, 0, 0]),
    ];
    put(group, merge(parts), mat.gear, { area: 'gear' });
    wheel(group, [x, r, z], r, w, 24);
    // The door, dark, hanging down outboard of the wheel (08).
    put(group, cube(0.025, 0.56, 1.1, [x + side * (w / 2 + 0.07), top - 0.24, z - 0.05], [0, 0, side * 0.14]), mat.hull, { area: 'gear' });
  }
  // The yellow chocks under every wheel, fore and aft (06, 08): left on the berth.
  const chocks = ground(g);
  const wedge = (z, toward, x, wide, high, long) => plate([[0, 0], [long, 0], [long, high], [long * 0.35, high]].map(([a, b]) => [toward * a, b]), [x, 0, z - toward * long], [0, 0, 1], [0, 1, 0], [1, 0, 0], wide);
  const pairs = [[0, GEAR.nose.at[1] + 0.02, GEAR.nose.r, 2 * GEAR.nose.w + GEAR.nose.gap + 0.1], ...[-1, 1].map((side) => [side * GEAR.main.at[0], GEAR.main.at[1], GEAR.main.r, GEAR.main.w + 0.12])];
  const blocks = [];
  for (const [x, z, r, wide] of pairs) {
    const high = r * 0.36;
    const off = Math.sqrt(r * r - (r - high * 0.6) ** 2) + 0.01;
    blocks.push(wedge(z + off + 0.2 * r + 0.06, 1, x, wide, high, 0.2 * r + 0.06), wedge(z - off - 0.2 * r - 0.06, -1, x, wide, high, 0.2 * r + 0.06));
  }
  put(chocks, merge(blocks), paint(PAL.chock, 0.7), { area: 'gear' });

  // ---- the canopy (01, 03, 04, 20, 21): one long low bubble on its rear hinge, the fixed
  // windscreen ahead of it, their frames dark ----
  const canopy = hinge(g, ...HINGE);
  const rel = ([x, y, z]) => [x - HINGE[0], y - HINGE[1], z - HINGE[2]];
  const ACROSS = 14;
  const arc = (z, half, top, base) => {
    const out = [];
    for (let i = 0; i <= ACROSS; i += 1) {
      const f = (i / ACROSS) * Math.PI;
      out.push([half * Math.cos(f), base + (top - base) * Math.sin(f), z]);
    }
    return out;
  };
  const along = [];
  for (let i = 0; i <= 10; i += 1) along.push(lerp(CANOPY.rear, CANOPY.front - 0.02, i / 10));
  const bubble = along.map((z) => arc(z, canopyAt(z).half, canopyAt(z).top, SILL + 0.04).map(rel));
  const panes = outward(sheet(bubble, { uv: (p) => [p[0] / TILE, p[2] / TILE] }), (c) => new THREE.Vector3(c.x, c.y - (SILL - HINGE[1]), 0));
  put(canopy, tally('canopy', panes), glass);
  // The windscreen: from the front bow down and forward to its foot on the fuselage.
  const front = canopyAt(CANOPY.front);
  const screenRows = [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const z = lerp(CANOPY.front + 0.03, CANOPY.foot, k);
    const { half, sill } = opening(z);
    const top = lerp(front.top, CANOPY.footY, k ** 0.9);
    return arc(z, half, top, sill).map(([x, y]) => [x, Math.max(y, skinY(z, x) + 0.004), z]);
  });
  const windscreen = outward(sheet(screenRows), (c) => new THREE.Vector3(c.x, c.y - SILL, 0.4));
  put(g, tally('canopy', windscreen), glass);
  // The frames: the heavy front bow and the rear bow on the canopy, the bow at the windscreen's
  // back edge, and the rails along both sides.
  const bow = (z, half, top, w, d) => {
    const rows = [];
    for (let i = 0; i <= 10; i += 1) {
      const f = (i / 10) * Math.PI;
      const [cx, cy] = [half * Math.cos(f), SILL + (top - SILL) * Math.sin(f)];
      const n = new THREE.Vector2(Math.cos(f) / half, Math.sin(f) / (top - SILL)).normalize();
      rows.push([[cx + n.x * d * 0.4, cy + n.y * d * 0.4, z - w / 2], [cx + n.x * d * 0.4, cy + n.y * d * 0.4, z + w / 2], [cx - n.x * d * 0.6, cy - n.y * d * 0.6, z + w / 2], [cx - n.x * d * 0.6, cy - n.y * d * 0.6, z - w / 2]]);
    }
    return outward(sheet(rows, { wrap: true }), (c) => new THREE.Vector3(c.x, c.y - SILL, c.z - z).multiply(new THREE.Vector3(1, 1, 3)));
  };
  const [bw, bd] = BOWS.section;
  const frontBow = canopyAt(BOWS.front - bw / 2);
  const rearBow = canopyAt(BOWS.rear);
  const rail = (side) => {
    const rows = along.map((z) => {
      const h = side * canopyAt(z).half;
      return [[h - side * 0.05, SILL - 0.005, z], [h + side * 0.02, SILL - 0.005, z], [h + side * 0.02, SILL + 0.05, z], [h - side * 0.05, SILL + 0.05, z]];
    });
    return outward(sheet(rows, { wrap: true }), (c) => new THREE.Vector3(c.x - side * canopyAt(c.z).half * 0.98, c.y - SILL - 0.02, 0));
  };
  const midZ = (BOWS.front + BOWS.rear) / 2;
  const midBow = canopyAt(midZ);
  const canopyFrame = merge([bow(BOWS.front - bw / 2, frontBow.half, frontBow.top, bw, bd), bow(midZ, midBow.half, midBow.top, bw * 0.7, bd * 0.8), bow(BOWS.rear, rearBow.half, rearBow.top, bw, bd), rail(1), rail(-1)].map((geometry) => {
    geometry.translate(-HINGE[0], -HINGE[1], -HINGE[2]);
    return geometry;
  }));
  put(canopy, tally('canopy', canopyFrame), mat.frame, { cast: true });
  const screenFrame = [bow(CANOPY.front + 0.035, front.half, front.top + 0.01, 0.05, 0.05)];
  for (const side of [-1, 1]) {
    const rows = screenRows.map((row) => {
      const [x, y, z] = side > 0 ? row[0] : row[ACROSS];
      return [[x - side * 0.04, y - 0.01, z], [x + side * 0.015, y - 0.01, z], [x + side * 0.015, y + 0.04, z], [x - side * 0.04, y + 0.04, z]];
    });
    screenFrame.push(outward(sheet(rows, { wrap: true }), (c) => new THREE.Vector3(c.x - side * 0.6, c.y - SILL, 0)));
  }
  add(mat.frame, 'canopy', screenFrame);
  const ghostCanopy = put(canopy, panes, shell);
  // The inside under the canopy, seen from outside: the tub, the shelf behind the bulkhead and
  // the bulkhead's top; the hull's own, so they go with it.
  add(mat.tub, 'canopy', cube(1.66, SILL - FLOOR + 0.06, CANOPY.foot - 0.35 - BULKHEAD.z, [0, (SILL + FLOOR) / 2 - 0.03, (CANOPY.foot - 0.35 + BULKHEAD.z) / 2]));
  add(mat.wall, 'canopy', cube(1.0, 0.24, BULKHEAD.z - CANOPY.rear + 0.05, [0, SILL - 0.05, (BULKHEAD.z + CANOPY.rear) / 2 - 0.02]), cube(1.2, BULKHEAD.top - SILL + 0.1, 0.05, [0, (BULKHEAD.top + SILL) / 2 - 0.05, BULKHEAD.z - 0.02]));

  // ---- the boarding ladder: it folds out of the port flank under the cockpit, from its head on
  // the rail to its foot on the deck; its treads come into view as it reaches them ----
  const mid = (LADDER.z0 + LADDER.z1) / 2;
  const reach = Math.hypot(LADDER.foot - LADDER.head, SILL);
  const stile = paint(PAL.gear, 0.5);
  const step = paint('#33393D', 0.8);
  const head = new THREE.Group();
  head.position.set(LANDING.x1, SILL, mid);
  head.rotation.z = Math.atan2(LADDER.foot - LADDER.head, SILL);
  g.add(head);
  const rails = [LADDER.z0, LADDER.z1].map((z) => {
    const bar = new THREE.BoxGeometry(0.06, reach, 0.035);
    bar.translate(0, -reach / 2, z - mid);
    const mesh = put(head, tally('ladder', bar), stile);
    return mesh;
  });
  rails.push(put(head, tally('ladder', cube(0.1, 0.05, LADDER.z1 - LADDER.z0 + 0.04, [-0.02, 0.0, 0])), stile));
  const treads = [];
  for (let i = 1; i <= LADDER.risers; i += 1) {
    const y = i * LADDER.rise;
    const x = i < LADDER.risers ? LADDER.foot - (i + 0.25) * LADDER.tread : (LANDING.x0 + LANDING.x1) / 2 + 0.05;
    const rung = put(g, tally('ladder', cube(LADDER.tread - 0.02, 0.035, LADDER.z1 - LADDER.z0 - 0.04, [x, y - 0.0175, mid])), step);
    rung.visible = false;
    treads.push({ rung, at: (SILL - y) / SILL });
  }

  // The rail plate: the canopy's port sill, a flat metal plate over the intake's shoulder from the
  // ladder's landing in to the rail's inner strip, level with the top tread, so the sill strip and
  // the landing the plan lays at SILL are a drawn surface the whole way across.
  put(g, tally('ladder', cube(0.52, 0.05, 0.84, [0.86, SILL - 0.027, 3.05])), step);

  // ---- the lamps (03, 04, 11, 12): glows, always lit; green on the starboard flank and red on the
  // port flank as the taxi frames (nose right, green) and the take-off frame (nose left, red)
  // show them ----
  const lamps = [
    [LAMPS.starboard, PAL.green, 0.55, g],
    [LAMPS.port, PAL.red, 0.55, g],
    [LAMPS.belly, PAL.red, 0.6, g],
    [LAMPS.landing, PAL.white, 1.3, g],
    [GEAR.nose.lamp, PAL.white, 0.9, noseLeg],
  ];
  const lights = [];
  for (const [[x, y, z], color, size, parent] of lamps) {
    const lens = placed(new THREE.SphereGeometry(0.045, 6, 4), [x, y, z]);
    if (parent === noseLeg) lens.translate(0, 0, 0.03);
    lights.push(put(parent, tally('lamps', lens), lit(color)));
    lights.push(glow(parent, color, size, x, y, z + (parent === noseLeg ? 0.08 : 0), 0.9));
  }

  // ---- the serial, 0889 in red stencil on both sides under the cockpit (05) ----
  const serialMat = own(Object.assign(std('#FFFFFF', { rough: 0.35, metal: 0.2, opacity: 1 }), { emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.35 }));
  Object.assign(serialMat, { map: canvasTex(400, 140, stencil(SERIAL.text, PAL.serial)), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  serialMat.emissiveMap = serialMat.map;
  const decal = (side) => {
    const wide = SERIAL.high * 2.9;
    const high = SERIAL.high * 1.25;
    const rows = [];
    for (let j = 0; j <= 2; j += 1) {
      const y = SERIAL.y + lerp(-high / 2, high / 2, j / 2);
      const row = [];
      for (let i = 0; i <= 6; i += 1) {
        const z = SERIAL.z - side * lerp(-wide / 2, wide / 2, i / 6);
        row.push([side * (skinX(z, y) + 0.006), y, z]);
      }
      rows.push(row);
    }
    return outward(sheet(rows, { uv: (p, r, c) => [c / 6, r / 2] }), () => new THREE.Vector3(side, 0, 0));
  };
  add(serialMat, 'lamps', decal(1), decal(-1));

  // ---- the berth: the museum's placard by the nose (05, 18), the jet's name and particulars ----
  const stand = ground(g);
  stand.position.set(-3.7, 0, 8.6);
  stand.rotation.y = 0.45;
  const bronze = std('#2A2622', { rough: 0.5, metal: 0.4 });
  put(stand, merge([cube(0.07, 0.9, 0.07, [0, 0.45, -0.12]), cube(0.42, 0.04, 0.32, [0, 0.02, -0.1])]), bronze, { area: 'placard' });
  const board = new THREE.Group();
  board.position.set(0, 0.98, 0);
  board.rotation.x = -0.62;
  stand.add(board);
  put(board, cube(1.08, 0.7, 0.04, [0, 0, -0.025]), bronze, { area: 'placard' });
  sign(board, 1.02, 0.64, placard, { z: 0.0, ppm: 520 });

  // ---- the glints: thin lines of light along the spine and the leading edges, faint on the solid
  // jet, flaring as it breaks up, and all that shows of its edges in the clouds (17) ----
  const glints = [];
  const line = (points, base) => {
    const material = new THREE.LineBasicMaterial({ color: PAL.glint, transparent: true, opacity: base * GLOW.rest, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    g.add(new THREE.Line(geometry, material));
    glints.push({ material, base });
  };
  const top = (z0, z1, count) => Array.from({ length: count + 1 }, (_, i) => {
    const z = lerp(z0, z1, i / count);
    return [0, skinY(z, 0) + 0.012, z];
  });
  line(top(CANOPY.rear - 0.05, FIN.edge[0][0], 10), 0.42);                             // the spine, from the canopy back to the fin
  line(top(NOSE.tip - 0.02, CANOPY.foot + 0.02, 12), 0.38);                            // the radome and the nose
  for (const side of [-1, 1]) {
    line([WING.glove[0], WING.glove[1], WING.outer[1]].map(([x, z]) => [side * x, WING.y[0] + 0.006, z + 0.006]), 0.36);   // the glove's and the wing's leading edge
    line([TAIL.plane[0], TAIL.plane[1]].map(([x, z], i) => [side * x, TAIL.y[i] + 0.005, z + 0.004]), 0.28);               // the taileron's
    line([[side * (INTAKE.outer - 0.03), INTAKE.top + 0.006, INTAKE.lip], [side * (INTAKE.outer - 0.03), INTAKE.top + 0.006, INTAKE.lip - 2.4]], 0.24);  // the intake's top edge
  }
  line(FIN.edge.slice(0, 3).map(([z, y]) => [0, y, z + 0.01]), 0.34);                  // the fin's leading edge

  // ---- the shell: what is left of the hull once it is invisible ----
  const ghostHull = put(g, merge(ghosts), shell, { area: 'shell' });
  tally('shell', panes);
  ghostHull.visible = false;
  ghostCanopy.visible = false;
  // Under the shell, the glass that bends what lies behind it.
  const glassHull = put(g, ghostHull.geometry, refract(v));
  glassHull.visible = false;

  // ---- everything gathered, one mesh to a material ----
  for (const [material, pieces] of heap) put(g, merge(pieces), material, { cast: material === mat.hull || material === mat.fin || material === mat.belly || material === mat.radome });

  // ---- the cockpit seen through the canopy ----
  const crew = cockpit(g);

  // The dissolve reads each point in the hull's own coordinates, wherever the jet is; the ripple
  // runs on the clock, so the outline shimmers on its berth whether or not anyone is boarding.
  const sync = () => {
    if (v.uGone.value > 0) v.uHull.value.copy(g.matrixWorld).invert();
    v.uTime.value = performance.now() / 1000;
  };
  for (const mesh of meshes) if (veiled.has(mesh.material) || mesh.material === shell || mesh === glassHull) mesh.onBeforeRender = sync;

  const parts = {
    canopy, treads, rails, lines: glints, skin: mat.hull, plume, crew, lights, veil: v, spent,
    state: { ajar: -1, burn: 0, gone: 0, shown: '', seen: '' },
    burners: { cores, petals: petalRing, flames, plume },
    shell: { material: shell, meshes: [ghostHull, ghostCanopy], glass: glassHull },
    casters,
  };
  doors(0, parts);
  outline(parts, {}, LONG_AGO, 0, null, AT_REST);
  return parts;
}

// The museum's placard: dark, its lettering white, the jet's name, a line drawing of it from
// above, and its particulars.
function placard(pen, w, h) {
  pen.fillStyle = '#14202B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#C49A3A';
  pen.lineWidth = Math.max(2, w * 0.004);
  pen.strokeRect(w * 0.02, h * 0.03, w * 0.96, h * 0.94);
  const left = w * 0.06;
  const words = (string, y, size, weight, color, room = w * 0.55) => text(pen, string, left, y, { font: fitFont(pen, string, room, Math.round(h * size), FACE, weight, 1), color, base: 'middle' });
  words('ON DISPLAY', h * 0.12, 0.06, 600, '#C49A3A');
  words('INVISIBLE JET', h * 0.25, 0.14, 700, '#F2F2EE');
  words('Swing-wing strike jet, two seats side by side', h * 0.38, 0.055, 500, '#D8DCE0');
  pen.fillStyle = '#C49A3A';
  pen.fillRect(left, h * 0.45, w * 0.55, Math.max(2, h * 0.006));
  const facts = ['Serial 0889', 'Span 13.9 m, wings spread', 'Length 16.7 m with the probe', 'Two afterburning engines', 'Please do not touch the aircraft'];
  facts.forEach((fact, i) => words(fact, h * (0.53 + i * 0.085), 0.05, 500, i === facts.length - 1 ? '#E8C21E' : '#E9ECE4'));
  // The jet from above, nose up, from plan.js: the fuselage's width down its length, the wings,
  // the tailerons and the fin's line.
  const cx = w * 0.805;
  const scale = Math.min((h * 0.8) / (NOSE.probe - NOZZLES.exit), (w * 0.3) / (2 * WING.outer[1][0]));
  const at = (x, z) => [cx + x * scale, (h - (NOSE.probe - NOZZLES.exit) * scale) / 2 + (NOSE.probe - z) * scale];
  pen.strokeStyle = '#E9ECE4';
  pen.lineWidth = Math.max(1.5, w * 0.003);
  const outline = (points) => {
    pen.beginPath();
    points.forEach(([x, z], i) => (i ? pen.lineTo(...at(x, z)) : pen.moveTo(...at(x, z))));
    pen.closePath();
    pen.stroke();
  };
  const sides = BODY.map(([z, , a]) => [Math.max(a, z < INTAKE.lip && z > INTAKE.end ? INTAKE.outer * 0.95 : 0), z]);
  outline([...sides, ...sides.slice().reverse().map(([x, z]) => [-x, z])]);
  for (const s of [1, -1]) {
    outline([...WING.glove, ...WING.outer.slice(1, 3)].map(([x, z]) => [s * x, z]));
    outline(TAIL.plane.map(([x, z]) => [s * x, z]));
  }
  pen.beginPath();
  pen.moveTo(...at(0, NOSE.probe));
  pen.lineTo(...at(0, NOSE.tip));
  pen.stroke();
}

///////////////
// What moves
///////////////

// The canopy swings up about its back hinge, and the ladder unfolds from its head on the rail
// down to the deck, its treads coming into view as it reaches each (ajar 0 shut to 1 open).
export function doors(ajar, parts) {
  if (!parts?.state) return;
  if (ajar === parts.state.ajar) return;
  parts.state.ajar = ajar;
  parts.canopy.rotation.x = -CANOPY.open * between(ajar, ...TIMING.canopy);
  const out = between(ajar, ...TIMING.ladder);
  for (const rail of parts.rails) {
    rail.scale.y = Math.max(0.001, out);
    rail.visible = out > 0;
  }
  for (const tread of parts.treads) tread.rung.visible = out > 0 && out >= tread.at - 1e-6;
}

// How the jet is at rest on its berth with no one near: gone since long ago, its outline faint,
// nothing of its cockpit or its lamps showing.
export const LONG_AGO = -1e9;
export const AT_REST = { show: OUTLINE.rest, near: 0, flare: 0, crew: false, dip: 1 };

// How the jet is seen at t: solid, breaking up from `vanishAt` (null: never made to vanish),
// invisible, or coming back from `backAt`. `look` (invisiblejet.js's visibility()) says the rest:
// `show`, how strong the outline is, 0 to 1; `near`, how close to the eye it still shows, 0 not
// within 4 m to 1 within half a metre; `flare`, how far the glints flare besides the vanish's own
// flare; `crew`, whether the cockpit and the lamps show while the hull is gone; `dip`, how much of
// the vanish is left at this flicker of boarding. Without it the outline is at full and the
// cockpit always shows. The glints sit at GLOW.rest of their brightness (or GLOW.seated with the
// owner in a seat) and flare to full; the hull's skin and shadow go with it, the shell comes up
// as it goes, and the afterburners fade.
export function outline(parts, drive = {}, vanishAt = null, t = drive.t ?? 0, backAt = null, look = {}) {
  const s = parts?.state;
  if (!s) return;
  const { show = 1, near = 0, flare = 0, crew = true, dip = 1 } = look;
  const level = drive.seated ? GLOW.seated : GLOW.rest;
  const glare = Math.max(sparkle(t, vanishAt, backAt), flare);
  for (const line of parts.lines) line.material.opacity = line.base * (level + (1 - level) * glare);
  const k = gone(t, vanishAt, backAt) * dip;
  const seen = `${k}|${show}|${near}|${crew}`;
  if (seen === s.seen) return;
  s.seen = seen;
  const shown = crew || k < 0.999;
  parts.crew.visible = shown;
  for (const light of parts.lights) light.visible = shown;
  parts.shell.material.uniforms.uShow.value = k * show;
  parts.shell.material.uniforms.uNear.value = near;
  for (const mesh of parts.shell.meshes) mesh.visible = k * show > 0.002;
  parts.shell.glass.material.opacity = 0.42 * k * show;
  parts.shell.glass.visible = k * show > 0.002;
  if (k === s.gone) return;
  s.gone = k;
  parts.veil.uGone.value = k;
  parts.skin.opacity = 1 - k;
  for (const mesh of parts.casters) mesh.castShadow = k < 0.3;
  if (s.shown) burn(parts);                         // the afterburners, once they have been lit
}

// The afterburners: dark on the berth, a glow with a crew aboard, growing through the lift into a
// plume, full in flight, easing back as it lands. Only with someone aboard (kit.aboard).
export function engines(parts, drive = {}) {
  const s = parts?.state;
  if (!s) return;
  let level = 0;
  if (aboard(drive)) {
    const phase = drive.phase ?? 'docked';
    const flight = drive.flight ?? 0;
    level = phase === 'docked' ? IDLE : phase === 'lift' || phase === 'land' ? IDLE + (1 - IDLE) * flight : 1;
  }
  if (level === s.burn) return;
  s.burn = level;
  burn(parts);
}

// Paint the burners from the state: how hard they burn, and how far gone the jet is.
function burn(parts) {
  const s = parts.state;
  const shown = s.burn * (1 - 0.92 * s.gone);
  const key = shown.toFixed(3);
  if (key === s.shown) return;
  s.shown = key;
  const { cores, petals, flames, plume } = parts.burners;
  cores.material.opacity = Math.min(1, shown * 1.3);
  cores.visible = shown > 0.003;
  petals.material.emissive.set(PAL.burn).multiplyScalar(0.55 * shown);
  for (const flame of flames) {
    flame.material.opacity = 0.8 * shown;
    flame.visible = shown > 0.003;
  }
  const push = clamp((s.burn - IDLE) / (1 - IDLE));
  plume.material.opacity = 0.75 * shown;
  plume.scale.set(1, 1, 0.35 + 2.6 * push);
  plume.visible = shown > 0.003;
}

///////////////
// The cockpit, from outside
///////////////

// The cockpit as the hull shows it through its canopy and once it is invisible (15, 21): the two
// grey seats with their red headrests, the centre column between them with its lit panels and
// pipes, and the two hoods over the panel, plainly built. They are never dissolved. Returns the
// group.
export function cockpit(g) {
  const crew = new THREE.Group();
  g.add(crew);
  const mats = seatMats();
  for (const x of [SEATS.x, -SEATS.x]) seat(crew, x, mats, false);
  column(crew, mats, false);
  hoods(crew, Object.assign(paint(PAL.hood, 0.75), { side: THREE.DoubleSide }));
  return crew;
}
