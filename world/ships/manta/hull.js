// The Manta's hull, outside: one lofted skin with the hump blended in and the drooped spoon nose,
// the intake slots in the leading edge with their lips and splitters, the nacelles running aft over
// and under the four engines and closing round their exposed jet pipes, the beaver tail between the
// inner pipes (the ramp's outer face), the canted fins on the tips with the lamps in their fairings,
// the windows in the hump's flanks, the fittings on the spine, and the livery: a slate back with its
// plates, panel lines and weathering, a pale belly, MT-18, the house mark and the stencils. And the
// cockpit well and the hold as they are seen from outside, which manta.js hides while the owner is in
// the rooms. The gear is gear.js's; the ladder, its slot, the walkway paint, the step and the canopy
// are boarding.js's; the burn is flight.js's.
//
// Frames (refs/manta/board.md): 01-06, 10-17 (a blended flying wing: the hump, the planform, thin
// pale panel and walkway lines on a dark back, small stencils), 07 and 08 (the Vulcan's four round
// jet pipes out of the trailing edge, its nacelles as long bulges under the wing), 09 and 12 (slot
// intakes in the leading edge beside the nose, split between two engines), 45 (a bell of fine dark
// tubes ringed by pale hoops), 05 (soot behind the exhausts), 21 and 41 (stencils, a RESCUE arrow, the
// registration), 42 (a wingtip lamp behind a clear lens in a chrome bezel).
//
// Everything is in the hull's coordinates (plan.js).
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { NOSE, TAIL, TIP, TIP_LE, TIP_TE, CANOPY, ENGINES, INTAKES, LAMPS, PORTS, RAMP, HOLD, COCKPIT, DECK, WELL, STEP_Y, SEAT_PAN, le, te, chord, yle, skinTop, skinBottom, canopyHalf, rampTurn } from './plan.js';
import { PAL, COCKPIT as DESK, HOLD as CARGO, STENCIL, hullSurfaces, houseMark, hash, bin, quad, cube, block, rod, bar, mesh, unit } from './kit.js';

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a, b, k) => a + (b - a) * k;

///////////////
// Measures
///////////////

const EDGE = 1e-4;                                  // how far inside the planform the skin's points are taken
const SEAM = 1.15;                                  // where the centre body's columns meet the wing's
const CUT = TAIL + 0.9;                             // the bays round the jet pipes are cut back to here
const FAIR = TAIL + 3.0;                            // and the nacelles start closing round the pipes here
const BAY = [SEAM, 3.75];                           // the bays' inner and outer walls, |x|
const PIPES = ENGINES.filter(({ at }) => at[0] > 0).map(({ at }) => at[0]);  // the engines' |x|
const { at: [, AXIS, MOUTH], r: BORE, from: NACELLE } = ENGINES[0];
const HUG = BORE + 0.1;                             // how close the nacelle's skin comes round a pipe at the cut
const LIPS = INTAKES[0].x;                          // an intake's inner and outer lips, |x|
const GAPE = INTAKES[0].tall / 2;                   // half its mouth's height
const DUCT = 0.38;                                  // how far its duct is seen to run back
const SPLIT = (LIPS[0] + LIPS[1]) / 2;              // the splitter between its two engines
const FACE_Z = TAIL - 0.005;                        // the beaver tail: the ramp's outer face, shut
const SILL = 3.0;                                   // the canopy's opening in the skin runs from here to its foot
const FUEL = [3.15, 0.5];                           // the fuel and service hatch on the port root, [x, z]

///////////////
// The skin's shape
///////////////

// The skin is plan.js's, with what only the outside needs: the nacelles standing proud over and
// under the engines from where they begin, a cap rising over the tail so the shut ramp tucks under
// it, the skin closing round the pipes from FAIR to the cut, and the intakes' mouths held open.
function bulge(u, z, under) {
  let rise = 0;
  for (const xe of PIPES) {
    const k = Math.abs(u - xe) / 0.62;
    if (k >= 1) continue;
    const from = under && xe > 2.5 ? -3.3 : NACELLE;                    // under the wing, the outer one starts behind the main gear's bay
    rise = Math.max(rise, (under ? 0.08 : 0.12) * smooth(from, from - 1.2, z) * (1 - k * k) ** 2);
  }
  return rise;
}
const cap = (u, z) => 0.24 * smooth(-5.6, TAIL, z) * (1 - smooth(1.0, 1.45, u));
// How far above and below the pipes' axis the nacelles' skin stands at the cut.
function hug(u) {
  let h = 0.25;
  for (const xe of PIPES) {
    const d = Math.abs(u - xe);
    if (d < HUG) h = Math.max(h, Math.sqrt(HUG * HUG - d * d));
  }
  return h;
}
const closing = (u, z) => smooth(FAIR, CUT, z) * smooth(BAY[0] - 0.05, BAY[0] + 0.5, u) * (1 - smooth(BAY[1] - 0.25, BAY[1], u));
const MID = (LIPS[0] + LIPS[1]) / 2;
const HALF_MOUTH = (LIPS[1] - LIPS[0]) / 2;
// An intake's mouth: half its height at |x| = u, an oval fullest at the middle and closing at both ends.
const gape = (u) => {
  const t = (u - MID) / HALF_MOUTH;
  return Math.abs(t) >= 1 ? 0 : GAPE * (1 - t * t) ** 0.45;
};
const within = (x, z) => clamp(z, te(x) + EDGE, le(x) - EDGE);

function topY(x, z) {
  const u = Math.min(Math.abs(x), TIP);
  const zz = within(u, z);
  const y = mix(skinTop(u, zz) + bulge(u, zz, false) + cap(u, zz), AXIS + hug(u), closing(u, zz));
  const o = gape(u);
  return o > 0 ? Math.max(y, yle(u) + o) : y;
}
function bottomY(x, z) {
  const u = Math.min(Math.abs(x), TIP);
  const zz = within(u, z);
  const y = mix(skinBottom(u, zz) - bulge(u, zz, true), AXIS - hug(u), closing(u, zz));
  const o = gape(u);
  return o > 0 ? Math.min(y, yle(u) - o) : y;
}
const surface = (under) => (under ? bottomY : topY);

// The skin's normal at [x, z], out of the hull.
function normalAt(x, z, under = false) {
  const f = surface(under);
  const h = 0.01;
  const y = f(x, z);
  const a = f(x, z + h) - y;
  const b = f(x + h, z) - y;
  const n = unit([-h * b, h * h, -a * h]);
  return under ? n.map((v) => -v) : n;
}
const onSkin = (x, z, lift = 0, under = false) => [x, surface(under)(x, z) + (under ? -lift : lift), z];

///////////////
// The loft
///////////////

// The skin is lofted in two pieces for each face, joined along x = SEAM: the centre body, whose
// columns follow the canopy's edge so its opening is cut true, with rows across it at fixed z behind
// the nose; and the wing out to the tip, whose rows run from the leading edge to the trailing edge,
// stopping at the cut where the bays are.
const NOSE_ROWS = [0, 0.015, 0.05, 0.1, 0.16, 0.23, 0.31, 0.41, 0.54, 0.7, 0.85, 1];         // the nose: from its edge back to the windscreen's foot
const CENTRE_ROWS = {
  top: [6.2, 5.95, 5.7, 5.5, 5.25, 5.0, 4.6, 4.15, 3.7, 3.35, SILL, 2.6, 2.0, 1.2, 0.3, -0.8, -2.0, -3.2, -4.4, -5.4, -6.0, CUT, RAMP.hinge[2], TAIL],
  bottom: [6.0, 5.0, 4.0, 3.0, 1.5, -0.5, -2.5, -4.5, CUT, RAMP.hinge[2], TAIL],
};
const CENTRE_COLUMNS = {                            // 0 to 1 across the canopy, 1 to 2 from its edge out to SEAM
  top: [0, 0.18, 0.36, 0.54, 0.72, 0.88, 1, 1.4, 1.75, 2],
  bottom: [0, 0.4, 0.75, 1, 1.75, 2],
};
const WING_ROWS = [0, 0.01, 0.04, 0.1, 0.22, 0.45, 0.72, 1, 1.33, 1.67, 2, 2.35, 2.7, 3, 3.5, 4];
const AT_CUT = WING_ROWS.indexOf(3);
const MOUTH_X = [...Array(7).keys()].map((i) => MID - HALF_MOUTH * Math.cos((Math.PI * i) / 6));      // the oval's columns, crowded at its ends
const WING_COLUMNS = [SEAM, 1.3, 1.5, 1.8, 2.1, 2.45, LIPS[0] - 0.02, ...MOUTH_X, BAY[1], LIPS[1] + 0.02, 4.5, 5.2, 6.3, 7.8, 9.2, TIP]
  .sort((a, b) => a - b)
  .filter((x, i, all) => i === 0 || x - all[i - 1] > 1e-3);

// A point of the centre body: u across, a row of the nose (v) or across it (z).
function centre(u, row) {
  const front = canopyHalf(CANOPY.fore);
  if (row.v !== undefined) {
    const x = u <= 1 ? u * front : mix(front, SEAM, u - 1);
    return [x, le(x) - row.v * (le(x) - CANOPY.fore)];
  }
  const h = canopyHalf(clamp(row.z, CANOPY.hinge[2], CANOPY.fore));
  return [u <= 1 ? u * h : mix(h, SEAM, u - 1), row.z];
}
// The z of a row of the wing at x: v 0 to 1 round the leading edge, 1 to 2 to where the nacelles
// start closing, 2 to 3 to the cut, 3 to 4 on to the trailing edge (the bays stop at 3).
function wingZ(x, v) {
  const a = le(x);
  const b = te(x);
  const d = Math.min(2.4, 0.3 * (a - b));
  const k = clamp((a - b - d - 0.4) / 4);
  const m = b + (FAIR - TAIL) * k;
  const n = b + (CUT - TAIL) * k;
  if (v <= 1) return a - v * d;
  if (v <= 2) return mix(a - d, m, v - 1);
  if (v <= 3) return mix(m, n, v - 2);
  return mix(n, b, v - 3);
}
const wingRows = (x) => (x < BAY[1] - 1e-9 ? AT_CUT + 1 : WING_ROWS.length);
const along = ([x, z]) => (le(x) - z) / chord(x);

// The triangles between two columns of [x, z] points, each run from the leading edge aft, stepping
// down whichever is behind by `key`; columns of one grid step together, row by row.
function strip(tris, a, b, key = (p, i) => i) {
  let i = 0;
  let j = 0;
  while (i < a.length - 1 || j < b.length - 1) {
    const down = j === b.length - 1 || (i < a.length - 1 && key(a[i + 1], i + 1) <= key(b[j + 1], j + 1));
    if (down) {
      tris.push([a[i], b[j], a[i + 1]]);
      i += 1;
    } else {
      tris.push([a[i], b[j], b[j + 1]]);
      j += 1;
    }
  }
}

// The column at SEAM, holding the rows of both pieces, down to `to`.
function seam(rows, to) {
  const zs = [...rows.map((row) => centre(2, row)[1]), ...WING_ROWS.slice(0, AT_CUT + 1).map((v) => wingZ(SEAM, v))].sort((a, b) => b - a);
  return zs.filter((z, i) => (i === 0 || zs[i - 1] - z > 1e-3) && z >= to - 1e-6).map((z) => [SEAM, z]);
}

// The triangles of one face of the skin, port half, as [x, z] corners facing out of the hull's top
// (or, for the belly, its bottom, once turned over).
function faceOf(under) {
  const tris = [];
  const name = under ? 'bottom' : 'top';
  const rows = [...NOSE_ROWS.map((v) => ({ v })), ...CENTRE_ROWS[name].map((z) => ({ z }))];
  const cols = CENTRE_COLUMNS[name];
  const fore = NOSE_ROWS.length - 1;
  const aft = NOSE_ROWS.length + CENTRE_ROWS.top.indexOf(SILL);
  const ramp = NOSE_ROWS.length + CENTRE_ROWS[name].indexOf(RAMP.hinge[2]);
  const open = cols.indexOf(1);
  for (let c = 0; c < cols.length - 2; c += 1) {
    const a = rows.map((row) => centre(cols[c], row));
    const b = rows.map((row) => centre(cols[c + 1], row));
    for (let i = 0; i < rows.length - 1; i += 1) {
      if (!under && c + 1 <= open && i >= fore && i + 1 <= aft) continue;                       // the canopy's opening
      if (under && b[i][0] <= RAMP.half + 1e-6 && i >= ramp) continue;                           // the ramp's
      tris.push([a[i], b[i], a[i + 1]], [a[i + 1], b[i], b[i + 1]]);
    }
  }
  strip(tris, rows.map((row) => centre(cols[cols.length - 2], row)), seam(rows, TAIL), (p) => along(p));
  const wing = WING_COLUMNS.map((x) => WING_ROWS.slice(0, wingRows(x)).map((v) => [x, wingZ(x, v)]));
  strip(tris, seam(rows, CUT), wing[1], (p) => along(p));
  for (let c = 1; c < wing.length - 1; c += 1) {
    const n = Math.min(wing[c].length, wing[c + 1].length);
    strip(tris, wing[c].slice(0, n), wing[c + 1].slice(0, n));
  }
  return tris;
}

// One face of the skin, both halves, as a mesh: each point once, its normal the mean of the faces
// round it, its uv where it falls on the face's painted chart.
function skinMesh(parent, under, material) {
  const f = surface(under);
  const position = [];
  const index = [];
  const seen = new Map();
  const point = ([x, z]) => {
    const zz = within(x, z);
    const p = [x, f(x, zz), zz];
    const key = p.map((v) => Math.round(v * 1e5)).join(',');
    if (!seen.has(key)) {
      seen.set(key, position.length / 3);
      position.push(...p);
    }
    return seen.get(key);
  };
  for (const [a, b, c] of faceOf(under)) {
    for (const side of [1, -1]) {
      const [i, j, k] = [a, b, c].map(([x, z]) => point([side * x, z]));
      if (i === j || j === k || i === k) continue;
      if ((side < 0) !== under) index.push(i, k, j);
      else index.push(i, j, k);
    }
  }
  const count = position.length / 3;
  const normal = new Float32Array(count * 3);
  const P = (i) => position.slice(i * 3, i * 3 + 3);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [P(index[t]), P(index[t + 1]), P(index[t + 2])];
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    for (let k = 0; k < 3; k += 1) for (let d = 0; d < 3; d += 1) normal[index[t + k] * 3 + d] += n[d];
  }
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    normal.set(unit([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]]), i * 3);
    const [x, , z] = P(i);
    uv[i * 2] = under ? (x + TIP) / (2 * TIP) : (TIP - x) / (2 * TIP);
    uv[i * 2 + 1] = (z - TAIL) / (NOSE - TAIL);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = under ? 'belly' : 'back';
  parent.add(made);
  return made;
}

///////////////
// Shapes
///////////////

// One triangle or quad with a normal at each corner, wound to face the way they point.
function facet(into, corners, normals, uvs) {
  const sum = normals.reduce((s, n) => [s[0] + n[0], s[1] + n[1], s[2] + n[2]], [0, 0, 0]);
  if (corners.length === 4) {
    quad(into, corners, sum, uvs, normals);
    return;
  }
  const e = corners.map((p) => [p[0] - corners[0][0], p[1] - corners[0][1], p[2] - corners[0][2]]);
  const n = [e[1][1] * e[2][2] - e[1][2] * e[2][1], e[1][2] * e[2][0] - e[1][0] * e[2][2], e[1][0] * e[2][1] - e[1][1] * e[2][0]];
  const order = n[0] * sum[0] + n[1] * sum[1] + n[2] * sum[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(...(uvs ? uvs[k] : [0, 0]));
  }
}

// A body of revolution about the line through [x, y] along z. `profile` is [r, z] points, traced
// outside first and in last; each segment is a band of `sides` faces with its own slope, so its
// edges stay crisp, its normal (-dz, dr) out of the side it is seen from.
function lathe(into, x, y, profile, sides) {
  let v = 0;
  for (let k = 0; k < profile.length - 1; k += 1) {
    const [r0, z0] = profile[k];
    const [r1, z1] = profile[k + 1];
    const len = Math.hypot(r1 - r0, z1 - z0) || 1;
    const [nr, nz] = [-(z1 - z0) / len, (r1 - r0) / len];
    const at = (r, z, t) => [x + r * Math.cos(t), y + r * Math.sin(t), z];
    const nm = (t) => [nr * Math.cos(t), nr * Math.sin(t), nz];
    for (let j = 0; j < sides; j += 1) {
      const [a, b] = [j, j + 1].map((i) => (i / sides) * TAU);
      const [ua, ub] = [j / sides, (j + 1) / sides];
      if (r0 < 1e-6) facet(into, [at(0, z0, a), at(r1, z1, a), at(r1, z1, b)], [nm(a), nm(a), nm(b)], [[ua, v], [ua, v + len], [ub, v + len]]);
      else if (r1 < 1e-6) facet(into, [at(r0, z0, a), at(0, z1, a), at(r0, z0, b)], [nm(a), nm(a), nm(b)], [[ua, v], [ua, v + len], [ub, v]]);
      else facet(into, [at(r0, z0, a), at(r1, z1, a), at(r1, z1, b), at(r0, z0, b)], [nm(a), nm(a), nm(b), nm(b)], [[ua, v], [ua, v + len], [ub, v + len], [ub, v]]);
    }
    v += len;
  }
}

// A flat piece laid on the skin about [x, z], `w` across and `h` along `up` (a direction the piece's
// top turns toward), lifted off the skin a little; a grid of `nu` by `nv` faces bent to the skin.
// `cell` is the part of a texture it shows, [u0, v0, u1, v1].
function onto(into, x, z, w, h, up, cell, o = {}) {
  const under = !!o.under;
  const lift = o.lift ?? 0.006;
  const n = normalAt(x, z, under);
  const c = onSkin(x, z, 0, under);
  const d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2];
  const tu = unit([up[0] - d * n[0], up[1] - d * n[1], up[2] - d * n[2]]);
  const tr = [tu[1] * n[2] - tu[2] * n[1], tu[2] * n[0] - tu[0] * n[2], tu[0] * n[1] - tu[1] * n[0]];
  const [nu, nv] = [o.nu ?? 2, o.nv ?? 1];
  const grid = [];
  for (let j = 0; j <= nv; j += 1) {
    const row = [];
    for (let i = 0; i <= nu; i += 1) {
      const a = i / nu - 0.5;
      const b = j / nv - 0.5;
      const p = [0, 1, 2].map((k) => c[k] + tr[k] * a * w + tu[k] * b * h);
      row.push({ p: onSkin(p[0], p[2], lift, under), n: normalAt(p[0], p[2], under), uv: [mix(cell[0], cell[2], a + 0.5), mix(cell[1], cell[3], b + 0.5)] });
    }
    grid.push(row);
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      facet(into, q.map((e) => e.p), q.map((e) => e.n), q.map((e) => e.uv));
    }
  }
}

// A rounded oblong round [x, z] on the skin, `w` along the hull and `h` up the flank, as `k`
// points; it gives back a function of its size and lift off the skin.
function oblong(x, z, w, h, k = 12) {
  const n = normalAt(x, z);
  const c = onSkin(x, z);
  const fore = unit([-n[2] * n[0], -n[2] * n[1], 1 - n[2] * n[2]]);
  let up = [n[1] * fore[2] - n[2] * fore[1], n[2] * fore[0] - n[0] * fore[2], n[0] * fore[1] - n[1] * fore[0]];
  if (up[1] < 0) up = up.map((v) => -v);
  return (ww = w, hh = h, lift = 0) => [...Array(k).keys()].map((i) => {
    const t = (i / k) * TAU;
    const [cs, sn] = [Math.cos(t), Math.sin(t)];
    const a = (Math.sign(cs) * Math.abs(cs) ** 0.5 * ww) / 2;
    const b = (Math.sign(sn) * Math.abs(sn) ** 0.5 * hh) / 2;
    const p = [0, 1, 2].map((d) => c[d] + fore[d] * a + up[d] * b);
    return onSkin(p[0], p[2], lift);
  });
}

///////////////
// Paint
///////////////

// The planform drawn on a canvas `w` wide: where [x, z] falls, seen from above (port on the left,
// the nose up) or from below (starboard on the left, the nose up). `m` is pixels a metre.
function chart(w, under) {
  const m = w / (2 * TIP);
  return { m, at: (x, z) => [(under ? x + TIP : TIP - x) * m, (NOSE - z) * m] };
}
function trace(pen, c, points, close = true) {
  pen.beginPath();
  points.forEach(([x, z], i) => {
    const [px, py] = c.at(x, z);
    if (i) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  });
  if (close) pen.closePath();
}
const rect = ([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const mirrored = (list) => list.flatMap(([x0, x1, z0, z1]) => [[x0, x1, z0, z1], [-x1, -x0, z0, z1]]);
// A line along the span `back` metres behind the leading edge, or (`fromTail`) ahead of the
// trailing edge, from x0 out to x1.
const spanwise = (x0, x1, back, fromTail = false, n = 16) => [...Array(n + 1).keys()].map((i) => {
  const x = mix(x0, x1, i / n);
  return [x, fromTail ? te(Math.abs(x)) + back : le(Math.abs(x)) - back];
});
function words(pen, c, text, x, z, size, color, alpha = 1) {
  const [px, py] = c.at(x, z);
  pen.save();
  pen.translate(px, py);
  pen.font = `700 ${Math.round(size * c.m)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.globalAlpha = alpha;
  pen.fillStyle = color;
  pen.fillText(text, 0, 0);
  pen.restore();
}
// Fine weathering: streaks blown aft over the skin, the same every time.
function streaks(pen, c, color, count, alpha, seed) {
  pen.save();
  pen.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    const x = (hash(seed + i * 3) * 2 - 1) * TIP * 0.98;
    const z0 = le(Math.abs(x)) - hash(seed + i * 3 + 1) * chord(Math.abs(x)) * 0.9;
    const z1 = Math.max(te(Math.abs(x)) + 0.05, z0 - 0.4 - hash(seed + i * 3 + 2) * 2.2);
    pen.globalAlpha = alpha * (0.4 + hash(seed + i * 7));
    pen.lineWidth = Math.max(1, c.m * 0.012 * (1 + hash(seed + i * 5) * 3));
    trace(pen, c, [[x, z0], [x + 0.03, z1]], false);
    pen.stroke();
  }
  pen.restore();
}
// Soot, darkest at [x, z], fading over r metres, drawn out fore and aft by `stretch`.
function soot(pen, c, x, z, r, alpha, stretch = 1) {
  const [px, py] = c.at(x, z);
  pen.save();
  pen.translate(px, py);
  pen.scale(1, stretch);
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, r * c.m);
  g.addColorStop(0, `rgba(27, 23, 20, ${alpha})`);
  g.addColorStop(0.55, `rgba(27, 23, 20, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(27, 23, 20, 0)');
  pen.fillStyle = g;
  pen.fillRect(-r * c.m, -r * c.m, r * c.m * 2, r * c.m * 2);
  pen.restore();
}

// The plates of the back, darker and lighter, the access doors over the engines among them.
const DARK_PLATES = mirrored([
  [0.05, 0.5, 2.75, 1.6], [0.05, 0.55, 1.0, -0.3], [0.05, 0.6, -1.7, -3.0], [0.05, 0.7, -3.4, -5.0],
  [1.45, 2.15, -2.5, -4.1], [2.75, 3.45, -2.5, -4.1],
  [1.7, 2.45, 3.2, 1.7], [2.7, 3.6, 1.3, -0.3],
  [5.0, 5.9, 1.0, -0.3], [6.6, 7.4, -0.9, -2.0], [8.3, 8.9, -2.0, -2.8],
]);
const PALE_PLATES = mirrored([[4.2, 4.9, -1.4, -3.0], [6.0, 6.5, 0.3, -0.7], [0.08, 0.4, -5.4, -6.6], [3.9, 4.6, 2.2, 1.0]]);
const ELEVONS = [[4.6, 7.3], [7.5, 9.9]];          // the elevons along the outer trailing edge, [x0, x1]

function paintBack(pen, w, h) {
  const c = chart(w, false);
  pen.fillStyle = PAL.hull;
  pen.fillRect(0, 0, w, h);
  // Sun-faded slate along the leading edge, softer further back.
  pen.save();
  pen.filter = `blur(${Math.round(c.m * 0.15)}px)`;
  for (const side of [-1, 1]) {
    for (const [depth, alpha] of [[1.5, 0.4], [0.7, 0.6]]) {
      const edge = spanwise(0, side * TIP, -0.05, false, 40);
      const back = edge.map(([x, z]) => [x, z - depth * (0.35 + 0.65 * clamp(chord(Math.abs(x)) / 8))]).reverse();
      trace(pen, c, [...edge, ...back]);
      pen.globalAlpha = alpha;
      pen.fillStyle = PAL.faded;
      pen.fill();
    }
  }
  // The pale patches on each wing's shoulder, a manta's.
  pen.filter = `blur(${Math.round(c.m * 0.22)}px)`;
  for (const side of [-1, 1]) {
    trace(pen, c, [[1.9, 3.4], [2.7, 4.3], [3.6, 3.9], [5.2, 2.2], [5.7, 1.1], [4.4, 0.9], [3.1, 1.7], [2.1, 2.5]].map(([x, z]) => [side * x, z]));
    pen.globalAlpha = 0.42;
    pen.fillStyle = PAL.patch;
    pen.fill();
  }
  pen.restore();
  // Plates.
  for (const [list, color, alpha] of [[DARK_PLATES, PAL.plate, 0.85], [PALE_PLATES, PAL.faded, 0.5]]) {
    for (const r of list) {
      trace(pen, c, rect(r));
      pen.globalAlpha = alpha;
      pen.fillStyle = color;
      pen.fill();
      pen.globalAlpha = 0.55;
      pen.strokeStyle = PAL.line;
      pen.lineWidth = 1.4;
      pen.stroke();
    }
  }
  // Panel lines: the leading edge's skin, the spars, the ribs, the elevons, the centre body's seams.
  pen.globalAlpha = 0.5;
  pen.strokeStyle = PAL.line;
  pen.lineWidth = 1.3;
  for (const side of [-1, 1]) {
    trace(pen, c, spanwise(side * 1.25, side * TIP, 0.85), false);
    pen.stroke();
    trace(pen, c, spanwise(side * 3.9, side * TIP, 1.25, true), false);
    pen.stroke();
    for (const x of [1.6, 2.45, 3.9, 5.4, 6.9, 8.4, 9.7]) {
      trace(pen, c, [[side * x, le(x) - 0.85], [side * x, te(x) + (x > 3.9 ? 1.25 : 0.1)]], false);
      pen.stroke();
    }
    for (const [a, b] of ELEVONS) {
      trace(pen, c, [[side * a, te(a)], ...spanwise(side * a, side * b, 0.9, true, 6), [side * b, te(b)]], false);
      pen.stroke();
    }
    trace(pen, c, [[side * 0.62, 2.8], [side * 0.62, TAIL + 0.15]], false);
    pen.stroke();
    trace(pen, c, [[side * 1.25, 6.0], [side * 1.25, CUT]], false);
    pen.stroke();
  }
  for (const z of [2.8, 0.2, -1.4, -3.2, -5.2]) {
    trace(pen, c, [[-1.25, z], [1.25, z]], false);
    pen.stroke();
  }
  // Rivet rows along the spars.
  pen.globalAlpha = 0.3;
  pen.fillStyle = PAL.line;
  for (const side of [-1, 1]) {
    for (const back of [0.95, 3.2]) {
      for (let x = 1.4; x < TIP - 0.2; x += 0.16) {
        const [px, py] = c.at(side * x, le(x) - back);
        pen.fillRect(px - 1, py - 1, 2, 2);
      }
    }
  }
  // Weathering: grime streaks aft, and soot round the bays and on the tail.
  streaks(pen, c, '#1E262C', 320, 0.12, 11);
  streaks(pen, c, PAL.faded, 120, 0.1, 71);
  for (const side of [-1, 1]) {
    for (const xe of PIPES) {
      soot(pen, c, side * xe, CUT + 0.15, 0.85, 0.55, 1.6);
      soot(pen, c, side * (xe + 0.65), CUT - 0.2, 0.5, 0.35, 1.4);
    }
    soot(pen, c, side * 1.05, TAIL + 0.35, 0.55, 0.45, 1.8);
    soot(pen, c, side * 4.0, te(4.0) + 0.3, 0.6, 0.35, 1.5);
  }
  // A fine mint line along the canopy's sill.
  pen.globalAlpha = 0.9;
  pen.strokeStyle = PAL.accent;
  pen.lineWidth = Math.max(2, c.m * 0.022);
  for (const side of [-1, 1]) {
    const line = [...Array(21).keys()].map((i) => {
      const z = mix(CANOPY.hinge[2] + 0.04, CANOPY.fore - 0.02, i / 20);
      return [side * (canopyHalf(z) + 0.06), z];
    });
    trace(pen, c, line, false);
    pen.stroke();
  }
  // The nose, seen close from the seat: panel seams across it, the avionics hatch, the name.
  pen.globalAlpha = 0.7;
  pen.strokeStyle = PAL.line;
  pen.lineWidth = Math.max(1.5, c.m * 0.012);
  for (const z0 of [7.3, 6.6, 5.9]) {
    let reach = 0;
    while (le(reach + 0.02) >= z0) reach += 0.02;
    trace(pen, c, [...Array(25).keys()].map((i) => [mix(-reach, reach, i / 24), z0 - 0.06 * (1 - ((i / 12) - 1) ** 2)]), false);
    pen.stroke();
  }
  trace(pen, c, [[0, 7.3], [0, 5.0]], false);
  pen.stroke();
  trace(pen, c, rect([-0.42, 0.42, 6.55, 5.95]));
  pen.stroke();
  words(pen, c, 'MANTA', 0, 7.0, 0.34, PAL.stencil, 0.85);   // big enough to read from above and from the walkway
  words(pen, c, 'AVIONICS', 0, 5.7, 0.1, PAL.stencil, 0.7);
  // The flush antenna strip along the spine.
  trace(pen, c, rect([-0.05, 0.05, 0.6, -0.95]));
  pen.fillStyle = '#1B2126';
  pen.fill();
  // The registration on both wings, the house mark ahead of it on the starboard, all a little worn.
  words(pen, c, 'MT-18', 5.9, -0.9, 1.05, PAL.stencil, 0.86);
  words(pen, c, 'MT-18', -5.9, -2.75, 0.85, PAL.stencil, 0.86);
  const [hx, hy] = c.at(-5.9, -0.6);
  const size = 1.5 * c.m;
  pen.save();
  pen.globalAlpha = 0.9;
  pen.translate(hx - size / 2, hy - size / 2);
  houseMark(pen, size, size);
  pen.restore();
  streaks(pen, c, PAL.hull, 90, 0.18, 131);
  pen.globalAlpha = 1;
}

function paintBelly(pen, w, h) {
  const c = chart(w, true);
  pen.fillStyle = PAL.under;
  pen.fillRect(0, 0, w, h);
  // Plates a shade either side of the pale.
  const plates = [
    ...mirrored([[0.1, 0.9, 3.6, 1.2], [0.1, 0.9, 0.6, -2.2], [1.5, 2.2, -3.4, -5.6], [2.8, 3.5, -3.6, -5.6], [4.6, 5.6, 0.8, -1.2], [6.6, 7.5, -1.2, -2.6]]).map((r) => [r, '#ADB2B0']),
    ...mirrored([[1.2, 1.9, 2.6, 0.4], [5.8, 6.4, 1.4, 0.4], [8.0, 8.8, -1.6, -2.6]]).map((r) => [r, '#C6CAC8']),
  ];
  for (const [r, color] of plates) {
    trace(pen, c, rect(r));
    pen.globalAlpha = 0.8;
    pen.fillStyle = color;
    pen.fill();
    pen.globalAlpha = 0.7;
    pen.strokeStyle = PAL.lineUnder;
    pen.lineWidth = 1;
    pen.stroke();
  }
  // Panel lines: the leading edge, the spars, the ribs, the nacelles' doors, the elevons.
  pen.globalAlpha = 0.65;
  pen.strokeStyle = PAL.lineUnder;
  pen.lineWidth = 1;
  for (const side of [-1, 1]) {
    trace(pen, c, spanwise(side * 1.25, side * TIP, 0.7), false);
    pen.stroke();
    trace(pen, c, spanwise(side * 3.9, side * TIP, 1.25, true), false);
    pen.stroke();
    for (const x of [1.25, 2.45, 3.9, 5.4, 6.9, 8.4]) {
      trace(pen, c, [[side * x, le(x) - 0.7], [side * x, te(x) + (x > 3.9 ? 1.25 : 0.1)]], false);
      pen.stroke();
    }
    for (const xe of PIPES) {
      trace(pen, c, [[side * (xe - 0.4), NACELLE], [side * (xe - 0.4), CUT], [side * (xe + 0.4), CUT], [side * (xe + 0.4), NACELLE]], false);
      pen.stroke();
    }
  }
  // The gear's doors, shut, as they lie flush once the legs are folded away: the long nose door on
  // the centreline edged red at its front, and a door each side over the mains.
  pen.globalAlpha = 0.9;
  pen.lineWidth = 2;
  pen.strokeStyle = '#7C8280';
  trace(pen, c, rect([-0.32, 0.32, 6.5, 4.4]));
  pen.stroke();
  pen.strokeStyle = PAL.red;
  trace(pen, c, [[-0.32, 6.5], [0.32, 6.5]], false);
  pen.stroke();
  pen.strokeStyle = '#7C8280';
  for (const side of [-1, 1]) {
    trace(pen, c, rect([side * 2.75, side * 3.85, -1.55, -3.25]));
    pen.stroke();
  }
  // Grime: streaks over the whole belly and aft of the gear, soot behind the bays.
  streaks(pen, c, '#6E6A60', 260, 0.12, 211);
  pen.save();
  pen.strokeStyle = '#5E5A52';
  pen.lineWidth = c.m * 0.06;
  pen.globalAlpha = 0.12;
  for (const [x, z0, z1] of [[0, 4.3, 2.2], [-3.3, -3.3, -5.6], [3.3, -3.3, -5.6]]) {
    for (let k = -2; k <= 2; k += 1) {
      trace(pen, c, [[x + k * 0.12, z0], [x + k * 0.14, z1]], false);
      pen.stroke();
    }
  }
  pen.restore();
  for (const side of [-1, 1]) {
    for (const xe of PIPES) soot(pen, c, side * xe, CUT + 0.15, 0.8, 0.5, 1.6);
    soot(pen, c, side * 1.05, TAIL + 0.35, 0.5, 0.35, 1.8);
  }
  // The registration under the port wing.
  words(pen, c, 'MT-18', 5.9, -0.9, 1.05, PAL.ink, 0.82);
  pen.globalAlpha = 1;
}

// The stencils, each in its own cell of one sheet: [x, y, w, h] in pixels of SHEET.
const SHEET = [1024, 512];
const CELLS = {
  nostep: [0, 0, 256, 80],
  rescue: [256, 0, 256, 160],
  hatch: [512, 0, 256, 256],
  jack: [768, 0, 192, 96],
  danger: [0, 160, 384, 96],
  ports: [384, 160, 128, 64],
  ramp: [512, 256, 256, 96],
};
const cellUV = (name) => {
  const [x, y, w, h] = CELLS[name];
  return [x / SHEET[0], 1 - (y + h) / SHEET[1], (x + w) / SHEET[0], 1 - y / SHEET[1]];
};
function paintStencils(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const label = (text, x, y, size, color, weight = 700) => {
    pen.font = `${weight} ${size}px ${STENCIL}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = color;
    pen.fillText(text, x, y);
  };
  const shape = (points, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.closePath();
    pen.fill();
  };
  // NO STEP in a thin box.
  {
    const [x, y, cw, ch] = CELLS.nostep;
    pen.strokeStyle = PAL.stencil;
    pen.lineWidth = 3;
    pen.strokeRect(x + 6, y + 8, cw - 12, ch - 16);
    label('NO STEP', x + cw / 2, y + ch / 2 + 2, 44, PAL.stencil);
  }
  // RESCUE under a red arrow pointing up to the canopy, edged yellow, and how the canopy is opened.
  {
    const [x, y, cw] = CELLS.rescue;
    const cx = x + cw / 2;
    const arrow = (k, top) => [[cx, y + top], [cx + 70 * k, y + 46], [cx + 34 * k, y + 46], [cx + 34 * k, y + 96], [cx - 34 * k, y + 96], [cx - 34 * k, y + 46], [cx - 70 * k, y + 46]];
    shape(arrow(1, 4), '#E8C21E');
    shape(arrow(0.8, 14), PAL.red);
    label('RESCUE', cx, y + 112, 30, PAL.stencil);
    label('1. PUSH BUTTON TO OPEN DOOR', cx, y + 136, 16, PAL.stencil, 600);
    label('2. PULL HANDLE TO LIFT CANOPY', cx, y + 152, 16, PAL.stencil, 600);
  }
  // The fuel and service hatch: a plate, its hinge, two latches, FUEL and the grade.
  {
    const [x, y, cw, ch] = CELLS.hatch;
    pen.fillStyle = '#3C4A54';
    pen.fillRect(x + 10, y + 10, cw - 20, ch - 20);
    pen.strokeStyle = PAL.line;
    pen.lineWidth = 4;
    pen.strokeRect(x + 10, y + 10, cw - 20, ch - 20);
    pen.strokeStyle = '#1A2025';
    pen.lineWidth = 3;
    pen.strokeRect(x + 18, y + 18, cw - 36, ch - 36);
    pen.fillStyle = '#7C8A92';
    pen.fillRect(x + 22, y + 24, 14, ch - 48);
    for (const yy of [y + 60, y + ch - 76]) {
      pen.fillStyle = '#1A2025';
      pen.fillRect(x + cw - 64, yy, 36, 16);
      pen.fillStyle = PAL.stencil;
      pen.fillRect(x + cw - 60, yy + 5, 28, 6);
    }
    shape([[x + cw / 2, y + 56], [x + cw / 2 + 26, y + 100], [x + cw / 2 - 26, y + 100]], PAL.red);
    label('FUEL', x + cw / 2, y + 138, 50, PAL.stencil);
    label('JP-9 / SERVICE', x + cw / 2, y + 180, 22, PAL.stencil, 600);
  }
  // JACK POINT, dark on the pale belly, under a triangle.
  {
    const [x, y, cw] = CELLS.jack;
    shape([[x + cw / 2, y + 6], [x + cw / 2 + 24, y + 44], [x + cw / 2 - 24, y + 44]], PAL.ink);
    label('JACK POINT', x + cw / 2, y + 70, 30, PAL.ink);
  }
  // DANGER, JET INTAKE, in red behind each intake.
  {
    const [x, y, cw, ch] = CELLS.danger;
    pen.strokeStyle = PAL.red;
    pen.lineWidth = 5;
    pen.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
    label('DANGER', x + cw / 2, y + 34, 34, PAL.red);
    label('JET INTAKE: KEEP CLEAR', x + cw / 2, y + 68, 24, PAL.red, 600);
  }
  // Two static ports: chrome discs with their holes, ringed red.
  {
    const [x, y, cw, ch] = CELLS.ports;
    const disc = (cx, cy, r, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.fill();
    };
    for (const cx of [x + cw * 0.27, x + cw * 0.73]) {
      disc(cx, y + ch / 2, 27, PAL.red);
      disc(cx, y + ch / 2, 20, '#C9CED2');
      for (let k = 0; k < 6; k += 1) disc(cx + Math.cos((k / 6) * TAU) * 9, y + ch / 2 + Math.sin((k / 6) * TAU) * 9, 2.6, '#1A1E22');
    }
  }
  // CARGO RAMP and KEEP CLEAR on the beaver tail.
  {
    const [x, y, cw] = CELLS.ramp;
    label('CARGO RAMP', x + cw / 2, y + 30, 36, PAL.stencil);
    label('KEEP CLEAR WHEN LOWERING', x + cw / 2, y + 66, 20, PAL.stencil, 600);
  }
}

// The fine tubes of a jet pipe's bell, round it.
function paintTubes(pen, w, h) {
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i += 1) {
    const x = (i / 64) * w;
    pen.fillStyle = '#454A4F';
    pen.fillRect(x + 1, 0, w / 64 - 3, h);
    pen.fillStyle = '#15181B';
    pen.fillRect(x, 0, 1, h);
  }
}

// The ramp's outer face, the beaver tail: the belly's pale grey, two plates a shade darker, the
// lettering in ink, hazard stripes along its foot, a little soot down its sides from the pipes
// beside it. It is lit from within (drawn() glow) so it reads mid-grey in the hangar's dark.
function paintTail(pen, w, h) {
  pen.fillStyle = '#AEB3B1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#7C8280';
  pen.lineWidth = 2;
  for (const [y, t] of [[0.06, 0.2], [0.5, 0.26]]) {
    pen.globalAlpha = 1;
    pen.fillStyle = '#A2A8A6';
    pen.fillRect(w * 0.1, h * y, w * 0.8, h * t);
    pen.globalAlpha = 0.8;
    pen.strokeRect(w * 0.1, h * y, w * 0.8, h * t);
  }
  pen.globalAlpha = 1;
  pen.fillStyle = PAL.ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `700 ${Math.round(w * 0.11)}px ${STENCIL}`;
  pen.fillText('CARGO RAMP', w / 2, h * 0.36);
  pen.font = `700 ${Math.round(w * 0.055)}px ${STENCIL}`;
  pen.fillText('KEEP CLEAR WHEN LOWERING', w / 2, h * 0.43);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = i % 2 ? '#141414' : '#E3B522';
    pen.beginPath();
    pen.moveTo((i / 12) * w, h);
    pen.lineTo(((i + 1) / 12) * w, h);
    pen.lineTo(((i + 1) / 12) * w + w / 24, h * 0.95);
    pen.lineTo((i / 12) * w + w / 24, h * 0.95);
    pen.closePath();
    pen.fill();
  }
  for (const x of [0, w]) {
    const g = pen.createLinearGradient(x, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(27, 23, 20, 0.4)');
    g.addColorStop(0.3, 'rgba(27, 23, 20, 0.1)');
    g.addColorStop(1, 'rgba(27, 23, 20, 0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  }
}
// The ramp's inner face: a tread plate with yellow edges.
function paintTread(pen, w, h) {
  pen.fillStyle = '#5C6266';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i += 1) {
    const y = ((i + 0.5) / 14) * h;
    pen.fillStyle = '#7A8186';
    pen.fillRect(w * 0.08, y - 3, w * 0.84, 6);
    pen.fillStyle = '#3E4447';
    pen.fillRect(w * 0.08, y + 3, w * 0.84, 2);
  }
  pen.fillStyle = CARGO.aisle;
  pen.fillRect(0, 0, w * 0.05, h);
  pen.fillRect(w * 0.95, 0, w * 0.05, h);
}

// The cockpit's panel and side consoles as seen through the canopy: [x, y, w, h] cells of a 512
// sheet, the panel on top, the consoles' tops below.
const DESK_CELLS = { panel: [0, 0, 512, 320], port: [0, 320, 512, 80], starboard: [0, 416, 512, 80] };
function paintDesk(pen, w, h) {
  pen.fillStyle = '#0E1114';
  pen.fillRect(0, 0, w, h);
  const [, , pw, ph] = DESK_CELLS.panel;
  pen.fillStyle = DESK.panelDark;
  pen.fillRect(0, 0, pw, ph);
  const screen = (x, y, sw, sh, tint) => {
    pen.fillStyle = '#1B1F22';
    pen.fillRect(x - 6, y - 6, sw + 12, sh + 12);
    pen.fillStyle = '#071012';
    pen.fillRect(x, y, sw, sh);
    pen.strokeStyle = tint;
    pen.globalAlpha = 0.85;
    pen.lineWidth = 2;
    for (let i = 1; i < 5; i += 1) {
      pen.beginPath();
      pen.moveTo(x + 8, y + (sh * i) / 5);
      pen.lineTo(x + 8 + (sw - 16) * (0.4 + 0.5 * hash(x + i)), y + (sh * i) / 5);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  };
  screen(196, 90, 120, 100, DESK.lit.green);
  screen(52, 100, 104, 86, DESK.lit.blue);
  screen(356, 100, 104, 86, DESK.lit.blue);
  for (const [x, y] of [[60, 236], [118, 236], [394, 236], [452, 236]]) {
    pen.fillStyle = '#1B1F22';
    pen.beginPath();
    pen.arc(x, y, 24, 0, TAU);
    pen.fill();
    pen.strokeStyle = DESK.letter;
    pen.lineWidth = 2;
    for (let k = 0; k < 10; k += 1) {
      const t = (k / 10) * TAU;
      pen.beginPath();
      pen.moveTo(x + Math.cos(t) * 17, y + Math.sin(t) * 17);
      pen.lineTo(x + Math.cos(t) * 22, y + Math.sin(t) * 22);
      pen.stroke();
    }
  }
  pen.fillStyle = DESK.lit.amber;
  pen.fillRect(232, 34, 48, 22);
  pen.fillStyle = DESK.yellow;
  pen.fillRect(196, 222, 120, 26);
  pen.fillStyle = '#141414';
  for (let i = 0; i < 6; i += 1) pen.fillRect(200 + i * 20, 222, 8, 26);
  pen.fillStyle = DESK.letter;
  pen.fillRect(24, 40, 10, 40);
  for (const [name, color] of [['port', DESK.lit.green], ['starboard', DESK.lit.red]]) {
    const [x, y, cw, ch] = DESK_CELLS[name];
    pen.fillStyle = DESK.panel;
    pen.fillRect(x, y, cw, ch);
    for (let i = 0; i < 14; i += 1) {
      pen.fillStyle = i % 4 === 0 ? color : DESK.letter;
      pen.fillRect(x + 20 + i * 34, y + 16 + (i % 2) * 26, 10, 14);
    }
  }
}

// The hold's forward bulkhead seen at the end of it: the outer airlock hatch and the strip lamp.
function paintBulkhead(pen, w, h) {
  pen.fillStyle = CARGO.frame;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = CARGO.quilt;
  pen.fillRect(w * 0.04, h * 0.12, w * 0.92, h * 0.86);
  pen.fillStyle = '#FFF1D6';
  pen.fillRect(w * 0.1, h * 0.03, w * 0.8, h * 0.05);
  const r = w * 0.19;
  for (const [grow, color] of [[6, '#C9B23A'], [0, '#E4E7E4']]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(w / 2, h * 0.36, r + grow, Math.PI, 0);
    pen.lineTo(w / 2 + r + grow, h);
    pen.lineTo(w / 2 - r - grow, h);
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#20272C';
  pen.beginPath();
  pen.arc(w / 2, h * 0.42, r * 0.28, 0, TAU);
  pen.fill();
}

// Every lamp's glow in one draw call: soft additive points, each in its colour at its strength.
function glowPoints(parent, list) {
  const map = canvasTex(64, 64, (pen) => {
    const r = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, 64, 64);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([, x, y, z]) => [x, y, z]), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(([color, , , , k]) => new THREE.Color(color).multiplyScalar(k * 1.1).toArray()), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    map, size: 0.62, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
  }));
  points.name = 'lamp glows';
  points.frustumCulled = false;
  parent.add(points);
}

// A material drawn on a canvas, mapped by the uvs of what it covers: lit, or (lit false) drawn as it
// is; a decal is laid over the skin without fighting it.
function drawn(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  if (o.lit === false) return new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const material = std('#FFFFFF', { rough: o.rough ?? 0.62, metal: o.metal ?? 0.18, flat: false });
  material.map = map;
  if (o.glow) {                                     // a fill from below, as the deck's bounce lights a pale belly
    material.emissive = new THREE.Color('#FFFFFF');
    material.emissiveMap = map;
    material.emissiveIntensity = o.glow;
  }
  if (o.decal) {
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -4;
    material.polygonOffsetUnits = -4;
  }
  return material;
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const s = hullSurfaces();
  const paint = {
    back: drawn(paintBack, [2048, 1536]),
    belly: drawn(paintBelly, [1024, 768], { rough: 0.7, metal: 0.1, glow: 0.2 }),
    stencils: drawn(paintStencils, SHEET, { rough: 0.7, decal: true }),
    tubes: drawn(paintTubes, [512, 16], { rough: 0.45, metal: 0.6 }),
    tail: drawn(paintTail, [512, 576], { rough: 0.8, metal: 0.05, glow: 0.38 }),
    tread: drawn(paintTread, [128, 256], { rough: 0.8, metal: 0.25 }),
  };
  const slate = std(PAL.hull, { rough: 0.62, metal: 0.18, flat: false });
  const plate = std(PAL.plate, { rough: 0.66, metal: 0.18 });
  const shade = std('#3C444A', { rough: 0.8, metal: 0.15 });          // the bays' walls and the header over the ramp: a lit slate, not black
  shade.emissive = new THREE.Color('#2A3238');       // the hangar's dark would leave the tail's walls black
  plate.emissive = new THREE.Color('#222A30');
  const hoop = std('#C3C8CA', { rough: 0.6, metal: 0.12 });          // pale stiffener hoops and lips, as frame 45's read
  const seal = std('#5A6971', { rough: 0.5, metal: 0.25 });          // the window frames, a shade off the slate

  // The skin, back and belly.
  skinMesh(g, false, paint.back);
  skinMesh(g, true, paint.belly);

  // Where the skin is cut: the tail's blunt edge either side of the ramp and along the wing's root
  // where it is still deep; the walls and bulkheads of the bays round the jet pipes; the sill under
  // the ramp's hinge and the sides of the recess under it; the header the shut ramp tucks under.
  const walls = bin();
  const bays = bin();
  const outboard = WING_COLUMNS.filter((x) => x >= BAY[1]);
  const inboard = WING_COLUMNS.filter((x) => x <= BAY[1]);
  for (const side of [-1, 1]) {
    const edge = (x, z) => [onSkin(side * x, z, 0, true), onSkin(side * x, z)];
    const close = (into, x0, z0, x1, z1, facing) => {
      const [a0, a1] = edge(x0, z0);
      const [b0, b1] = edge(x1, z1);
      if (a1[1] - a0[1] > 2e-3 || b1[1] - b0[1] > 2e-3) quad(into, [a0, b0, b1, a1], facing);
    };
    close(walls, RAMP.half, TAIL, SEAM, TAIL, [0, 0, -1]);
    for (let i = 0; i < outboard.length - 1; i += 1) close(walls, outboard[i], te(outboard[i]), outboard[i + 1], te(outboard[i + 1]), [side * 0.3, 0, -1]);
    for (const [x, zs, facing] of [[SEAM, [CUT, RAMP.hinge[2], TAIL], side], [BAY[1], [3, 3.5, 4].map((v) => wingZ(BAY[1], v)), -side]]) {
      for (let i = 0; i < zs.length - 1; i += 1) close(walls, x, zs[i], x, zs[i + 1], [facing, 0, 0]);
    }
    for (let i = 0; i < inboard.length - 1; i += 1) close(bays, inboard[i], CUT, inboard[i + 1], CUT, [0, 0, -1]);
    const low = bottomY(side * RAMP.half, RAMP.hinge[2]);
    const x = side * RAMP.half;
    quad(bays, [[x, low, RAMP.hinge[2]], [x, low, FACE_Z], [x, RAMP.hinge[1], FACE_Z], [x, RAMP.hinge[1], RAMP.hinge[2]]], [-side, 0, 0]);
  }
  {
    const [z, low, high] = [RAMP.hinge[2], bottomY(0, RAMP.hinge[2]), RAMP.hinge[1]];
    quad(bays, [[-RAMP.half, low, z], [RAMP.half, low, z], [RAMP.half, high, z], [-RAMP.half, high, z]], [0, 0, -1]);
    const [w, y0, y1, zz] = [RAMP.half + 0.02, HOLD.roof, topY(0, TAIL) - 0.004, FACE_Z + 0.025];
    quad(bays, [[-w, y0, zz], [w, y0, zz], [w, y1, zz], [-w, y1, zz]], [0, 0, -1]);
  }
  mesh(g, walls, plate, 'tail');

  // The four jet pipes: dark bells of fine tubes out of collars in the bays' bulkheads, each ringed
  // by three pale hoops, a lip at the mouth and the turbine's face deep inside.
  const bells = bin();
  const hoops = bin();
  const lipTube = hoops;
  const flare = (z) => mix(BORE - 0.035, BORE, clamp((z - (CUT - 0.1)) / (MOUTH + 0.03 - (CUT - 0.1))));
  for (const { at: [x, y] } of ENGINES) {
    lathe(bells, x, y, [
      [HUG - 0.04, CUT + 0.1],                      // the collar, run into the bulkhead
      [HUG - 0.04, CUT - 0.08],
      [BORE - 0.035, CUT - 0.1],                    // the bell, flaring to its mouth
      [BORE, MOUTH + 0.03],
      [BORE + 0.012, MOUTH],                        // the lip
      [BORE - 0.03, MOUTH],
      [BORE - 0.08, CUT - 0.2],                     // the inside, narrowing in
      [0, CUT - 0.2],                               // the turbine's face
    ], 12);
    for (const z of [CUT - 0.32, CUT - 0.58, CUT - 0.84]) {
      const r = flare(z);
      lathe(hoops, x, y, [[r - 0.002, z + 0.035], [r + 0.024, z], [r - 0.002, z - 0.035]], 12);
    }
  }
  mesh(g, bells, paint.tubes, 'jet pipes');

  // The intakes: a faired slot cut into each leading edge, an oval 0.5 m tall at its middle and closing
  // at its ends (the skin above and below is held open by gape()), its lips a round pale tube about
  // 0.12 m thick, its throat dark and running back, and a splitter between its two engines.
  const throat = bin();
  const cheeks = bin();
  const square = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const side of [-1, 1]) {
    const ring = (back, k, scale = 1) => MOUTH_X.map((x) => [side * x, yle(x) + k * gape(x) * scale, le(x) - back]);
    const [top, low, inTop, inLow] = [ring(0.03, 1), ring(0.03, -1), ring(DUCT, 1, 0.8), ring(DUCT, -1, 0.8)];
    for (let i = 0; i < MOUTH_X.length - 1; i += 1) {
      quad(throat, [top[i], top[i + 1], inTop[i + 1], inTop[i]], [0, -1, 0]);
      quad(throat, [low[i], low[i + 1], inLow[i + 1], inLow[i]], [0, 1, 0]);
      quad(throat, [inLow[i], inLow[i + 1], inTop[i + 1], inTop[i]], [0, 0, 1]);
      rod(lipTube, top[i], top[i + 1], 0.058, 5);
      rod(lipTube, low[i], low[i + 1], 0.058, 5);
    }
    block(cheeks, [side * SPLIT, yle(SPLIT), le(SPLIT) - DUCT / 2 - 0.03], square, [0.012, GAPE - 0.04, DUCT / 2 + 0.03]);
    block(lipTube, [side * SPLIT, yle(SPLIT), le(SPLIT) - 0.04], square, [0.018, GAPE - 0.05, 0.014]);          // the splitter's pale leading edge
  }
  mesh(g, throat, std('#14191D', { rough: 0.9, metal: 0.1 }), 'intakes');

  // The fins: canted in over the tips, each standing on the fairing along its tip, mint along its
  // leading edge. In each fairing the lamp, behind a clear lens in a chrome bezel.
  const fins = cheeks;                              // the slate pieces go in one mesh: cheeks, fins and fairings
  const letters = bin();
  const mint = bin();
  const fairings = cheeks;
  const bezels = bin();
  const glows = [];                                 // the lamps' glows, one draw call in all
  const domes = bin();
  const FIN = { root: [TIP_LE - 0.25, TIP_TE + 0.1], tip: [TIP_LE - 1.05, TIP_TE + 0.2], tall: 1.0, cant: 0.26, thick: [0.09, 0.04] };
  const SECTION = [[0, 0], [0.08, 0.62], [0.3, 1], [0.7, 0.72], [1, 0], [0.7, -0.72], [0.3, -1], [0.08, -0.62]];
  for (const [side, lamp] of [[1, LAMPS.port], [-1, LAMPS.starboard]]) {
    const fy = (topY(side * (TIP - EDGE), -2.1) + bottomY(side * (TIP - EDGE), -2.1)) / 2;
    const fx = side * (TIP - 0.02);
    lathe(fairings, fx, fy, [[0, TIP_LE + 0.06], [0.05, TIP_LE + 0.01], [0.082, TIP_LE - 0.12], [0.085, TIP_LE - 0.4], [0.085, TIP_TE + 0.3], [0.05, TIP_TE + 0.03], [0, TIP_TE - 0.04]], 8);
    const upward = [-side * Math.sin(FIN.cant), Math.cos(FIN.cant), 0];
    const across = [Math.cos(FIN.cant), side * Math.sin(FIN.cant), 0];
    const ring = (k) => {
      const [z0, z1] = k ? FIN.tip : FIN.root;
      const base = [fx + upward[0] * FIN.tall * k, fy + 0.07 + upward[1] * FIN.tall * k];
      const half = FIN.thick[k] / 2;
      return SECTION.map(([f, t]) => [base[0] + across[0] * t * half, base[1] + across[1] * t * half, mix(z0, z1, f)]);
    };
    const [r0, r1] = [ring(0), ring(1)];
    const middle = [fx, fy + 0.07, (FIN.root[0] + FIN.root[1]) / 2];
    for (let i = 0; i < SECTION.length; i += 1) {
      const j = (i + 1) % SECTION.length;
      const out = [0, 1, 2].map((d) => (r0[i][d] + r0[j][d]) / 2 - middle[d]);
      quad(i === 0 || j === 0 ? mint : fins, [r0[i], r0[j], r1[j], r1[i]], out);
    }
    for (let i = 1; i < SECTION.length - 1; i += 1) facet(fins, [r1[0], r1[i], r1[i + 1]], [upward, upward, upward]);
    // MT-18 on both faces of the fin (frames 07, 10), read from either side.
    for (const face of [1, -1]) {
      const at = (k, z) => {
        const half = mix(FIN.thick[0], FIN.thick[1], k) / 2 + 0.004;
        return [fx + upward[0] * FIN.tall * k + across[0] * face * half, fy + 0.07 + upward[1] * FIN.tall * k + across[1] * face * half, z];
      };
      const [k0, k1, za, zb] = [0.12, 0.4, -1.98, -2.84];
      const out = across.map((v) => v * face);
      const readsAft = face * side > 0;                                   // the outer face of the port fin reads with the nose on the right
      const u = (z) => (readsAft ? (za - z) / (za - zb) : (z - zb) / (za - zb));
      quad(letters, [at(k0, za), at(k0, zb), at(k1, zb), at(k1, za)], out, [[u(za), 0], [u(zb), 0], [u(zb), 1], [u(za), 1]]);
    }
    // The lamp: a D lens on the fairing's outer face, in its bezel, and its glow.
    const lens = [side * (TIP + 0.055), lamp.at[1] - 0.01, lamp.at[2]];
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 3), basic(lamp.color, { fog: false }));
    shell.scale.set(0.03, 0.045, 0.12);
    shell.position.set(...lens);
    shell.name = side > 0 ? 'port lamp' : 'starboard lamp';
    g.add(shell);
    block(bezels, [side * (TIP + 0.062), lens[1], lens[2]], square, [0.008, 0.058, 0.14]);
    glows.push([lamp.color, side * (TIP + 0.07), lens[1], lens[2], 0.75]);
  }
  mesh(g, cheeks, slate, 'slate parts');
  mesh(g, mint, m.accent, 'fin edges');
  const finMark = new THREE.MeshStandardMaterial({ map: canvasTex(512, 160, (pen, w, hh) => {
    pen.clearRect(0, 0, w, hh);
    pen.fillStyle = PAL.stencil;
    pen.font = `700 ${Math.round(hh * 0.8)}px ${STENCIL}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('MT-18', w / 2, hh / 2 + 4);
  }), transparent: true, alphaTest: 0.4, roughness: 0.7, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mesh(g, letters, finMark, 'fin lettering');

  // On the spine: the two red beacons on their bases, and a blade antenna aft of the hump.
  const blade = bays;
  for (const [x, y, z] of LAMPS.beacons) {
    block(bezels, [x, y + 0.012, z], square, [0.07, 0.014, 0.07]);
    const dome = new THREE.SphereGeometry(0.05, 6, 2, 0, TAU, 0, Math.PI / 2).toNonIndexed();
    for (let i = 0; i < dome.attributes.position.count; i += 1) {
      domes.position.push(x + dome.attributes.position.getX(i), y + 0.025 + 1.3 * dome.attributes.position.getY(i), z + dome.attributes.position.getZ(i));
      domes.normal.push(dome.attributes.normal.getX(i), dome.attributes.normal.getY(i), dome.attributes.normal.getZ(i));
      domes.uv.push(0, 0);
    }
    glows.push(['#FF3B2F', x, y + 0.08, z, 0.55]);
  }
  mesh(g, domes, basic('#FF3B2F', { fog: false }), 'beacons');
  glowPoints(g, glows);
  {
    const y0 = topY(0, -2.65);
    const vane = [[0, y0 - 0.01, -2.4], [0, y0 - 0.01, -2.95], [0, y0 + 0.24, -3.07], [0, y0 + 0.24, -2.89]];
    for (const k of [1, -1]) quad(blade, vane, [k, 0, 0]);
  }

  // The windows in the hump's flanks: a frame standing on the skin round each, its reveal going in
  // to the pane (the pane is the well's, so it is put away with it).
  const frames = bin();
  const panes = [];
  for (const [x, , z] of [PORTS.bunk, ...PORTS.cockpit]) {
    const bunk = z < 2;
    const shape = oblong(x, z, bunk ? 0.5 : 0.4, 0.2);
    const outer = shape(bunk ? 0.6 : 0.5, 0.3, 0.018);
    const inner = shape(undefined, undefined, 0.018);
    const deep = shape(undefined, undefined, 0.004);
    const n = normalAt(x, z);
    const c = onSkin(x, z, 0.018);
    for (let i = 0; i < outer.length; i += 1) {
      const j = (i + 1) % outer.length;
      quad(frames, [outer[i], outer[j], inner[j], inner[i]], n);
      const mid = [0, 1, 2].map((d) => (inner[i][d] + inner[j][d]) / 2);
      quad(frames, [inner[i], inner[j], deep[j], deep[i]], [0, 1, 2].map((d) => c[d] - mid[d]));
    }
    panes.push({ x, z, deep });
  }
  mesh(g, bays, shade, 'bays');
  mesh(g, hoops, hoop, 'hoops');
  mesh(g, frames, seal, 'window frames');
  mesh(g, bezels, s.chrome, 'bezels');

  // The stencils and fittings laid on the skin: RESCUE under each canopy rail, NO STEP on the
  // nacelles and the outer wings, DANGER behind each intake, the fuel hatch on the port root, the
  // static ports on the nose, JACK POINT under the belly.
  const marks = bin();
  const [up, fore, aft] = [[0, 1, 0], [0, 0, 1], [0, 0, -1]];
  onto(marks, -1.2, 3.95, 0.42, 0.26, up, cellUV('rescue'), { nv: 2 });
  onto(marks, 1.2, 4.35, 0.42, 0.26, up, cellUV('rescue'), { nv: 2 });
  for (const side of [-1, 1]) {
    for (const [x, z] of [[2.45, -5.2], [6.3, -3.3], [8.6, -3.25]]) onto(marks, side * x, z, 0.64, 0.2, fore, cellUV('nostep'));
    onto(marks, side * SPLIT, le(SPLIT) - 0.62, 0.8, 0.2, aft, cellUV('danger'));
    onto(marks, side * 0.98, 6.62, 0.26, 0.13, up, cellUV('ports'), { nu: 1 });
    onto(marks, side * 3.3, -1.25, 0.4, 0.2, fore, cellUV('jack'), { under: true });
  }
  onto(marks, ...FUEL, 0.6, 0.6, fore, cellUV('hatch'), { nv: 2 });
  onto(marks, 0, 4.55, 0.4, 0.2, fore, cellUV('jack'), { under: true });
  mesh(g, marks, paint.stencils, 'stencils');

  // The ramp: a hinge group at its hinge line, its leaf built along +y from the hinge with its outer
  // face toward -z. Shut, the leaf is a wedge whose outer face stands upright in the tail between the
  // inner pipes, the beaver tail, with the white tail lamp on it; down, its tread plate is the way up.
  const ramp = hinge(g, ...RAMP.hinge);
  {
    const [sn, cs] = [Math.sin(RAMP.shut), Math.cos(RAMP.shut)];
    const local = ([x, y, z]) => {
      const [dy, dz] = [y - RAMP.hinge[1], z - RAMP.hinge[2]];
      return [x, dy * cs + dz * sn, -dy * sn + dz * cs];
    };
    const outer = (y) => (FACE_Z - RAMP.hinge[2] - y * sn) / cs;
    const half = RAMP.half - 0.01;
    const L = RAMP.long;
    const toe = (FACE_Z - RAMP.hinge[2] + 0.02 * cs) / sn;          // where the wedge thins to its toe plate
    const out = [0, -sn, -cs];                                      // the outer face's normal
    const along = [0, cs, -sn];                                     // and up it
    const inner = bin();
    const face = bin();
    const rim = face;                                // its edges and hinge rods share the face's paint
    quad(inner, [[-half, 0, 0], [half, 0, 0], [half, L, 0], [-half, L, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    quad(face, [[-half, 0, outer(0)], [half, 0, outer(0)], [half, toe, -0.02], [-half, toe, -0.02]], out, [[1, 0], [0, 0], [0, toe / L], [1, toe / L]]);
    quad(face, [[-half, toe, -0.02], [half, toe, -0.02], [half, L, -0.02], [-half, L, -0.02]], [0, 0, -1], [[1, toe / L], [0, toe / L], [0, 1], [1, 1]]);
    quad(rim, [[-half, 0, 0], [half, 0, 0], [half, 0, outer(0)], [-half, 0, outer(0)]], [0, -1, 0]);
    quad(rim, [[-half, L, 0], [half, L, 0], [half, L, -0.02], [-half, L, -0.02]], [0, 1, 0]);
    for (const x of [-half, half]) {
      quad(rim, [[x, 0, 0], [x, 0, outer(0)], [x, toe, -0.02], [x, toe, 0]], [Math.sign(x), 0, 0]);
      quad(rim, [[x, toe, 0], [x, toe, -0.02], [x, L, -0.02], [x, L, 0]], [Math.sign(x), 0, 0]);
    }
    for (const x of [-0.75, 0, 0.75]) rod(rim, [x - 0.14, 0, -0.04], [x + 0.14, 0, -0.04], 0.055, 8);
    mesh(ramp, inner, paint.tread, 'ramp');
    mesh(ramp, face, paint.tail, 'beaver tail');
    const lamp = local([0, LAMPS.tail.at[1], FACE_Z]);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 4), basic(LAMPS.tail.color, { fog: false }));
    lens.position.set(...lamp);
    lens.scale.set(1.4, 0.8, 0.6);
    ramp.add(lens);
    const ring = bin();
    block(ring, lamp, [[1, 0, 0], along, out], [0.09, 0.055, 0.008]);
    mesh(ramp, ring, s.chrome);
    glow(ramp, LAMPS.tail.color, 0.6, ...local([0, LAMPS.tail.at[1], LAMPS.tail.at[2] - 0.03]), 0.8);
  }
  ramp.rotation.x = rampTurn(0);

  // What is seen from outside of the cockpit well and the hold, put away while the owner is in the
  // rooms (manta.js): the well under the canopy, its seat, panel and consoles; the hold's ribbed
  // inside through the ramp's opening; the window panes.
  const well = new THREE.Group();
  well.name = 'well';
  g.add(well);
  buildWell(well, panes);
  return { ramp, well };
}

// The cockpit well and the hold, as seen from outside.
function buildWell(well, panes) {
  const lining = std('#3B4A47', { rough: 0.8, metal: 0.1 });
  const [wx0, wx1] = COCKPIT.well.x;
  const [, wz1] = COCKPIT.well.z;
  const back = SILL;
  // The well's walls from its floor up to the canopy's edge, the back wall, the floor, the side
  // consoles at hip height.
  const walls = bin();
  const zs = [back, 3.6, 4.2, 4.8, COCKPIT.panel.z, 5.7, 6.1, CANOPY.fore - 0.02];
  const edge = (side, z) => [side * canopyHalf(z), topY(side * canopyHalf(z), z) - 0.004, z];
  for (const side of [-1, 1]) {
    for (let i = 0; i < zs.length - 1; i += 1) quad(walls, [[side * wx1, WELL, zs[i]], [side * wx1, WELL, zs[i + 1]], edge(side, zs[i + 1]), edge(side, zs[i])], [-side, 0, 0]);
  }
  const rear = [-1, -0.5, 0, 0.5, 1].map((u) => [u * canopyHalf(back), topY(u * canopyHalf(back), back) - 0.004, back]);
  for (let i = 0; i < rear.length - 1; i += 1) quad(walls, [[rear[i][0] * 0.86, WELL, back], [rear[i + 1][0] * 0.86, WELL, back], rear[i + 1], rear[i]], [0, 0, 1]);
  quad(walls, [[wx0, WELL, back], [wx1, WELL, back], [wx1, WELL, wz1], [wx0, WELL, wz1]], [0, 1, 0]);
  for (const side of [-1, 1]) cube(walls, wx1 - COCKPIT.console.x[0], STEP_Y - WELL, 1.7, (side * (wx1 + COCKPIT.console.x[0])) / 2, (STEP_Y + WELL) / 2, 4.3, ['-v', side > 0 ? '+u' : '-u', '+w']);
  mesh(well, walls, lining);
  // The panel's face and the consoles' tops, drawn; the glare shield and its hood over the panel.
  const faces = bin();
  const cell = (name) => {
    const [x, y, w, h] = DESK_CELLS[name];
    return [[x / 512, 1 - (y + h) / 512], [(x + w) / 512, 1 - (y + h) / 512], [(x + w) / 512, 1 - y / 512], [x / 512, 1 - y / 512]];
  };
  const pz = COCKPIT.panel.z;
  const top = COCKPIT.panel.top;
  quad(faces, [[0.74, WELL + 0.1, pz + 0.02], [-0.74, WELL + 0.1, pz + 0.02], [-0.74, top, pz - 0.08], [0.74, top, pz - 0.08]], [0, 0, -1], cell('panel'));
  for (const [side, name] of [[1, 'port'], [-1, 'starboard']]) {
    const [x0, x1] = [side * COCKPIT.console.x[0], side * wx1];
    quad(faces, [[x0, STEP_Y + 0.002, 5.15], [x0, STEP_Y + 0.002, 3.45], [x1, STEP_Y + 0.002, 3.45], [x1, STEP_Y + 0.002, 5.15]], [0, 1, 0], cell(name));
  }
  mesh(well, faces, drawn(paintDesk, [512, 512], { lit: false }));
  const coaming = bin();
  const foot = (x) => [x, topY(x, CANOPY.fore - 0.06) - 0.01, CANOPY.fore - 0.06];
  quad(coaming, [[-0.78, top, pz - 0.1], [0.78, top, pz - 0.1], foot(0.46), foot(-0.46)], [0, 1, 0]);
  cube(coaming, 1.62, 0.05, 0.16, 0, top + 0.02, pz - 0.12);
  mesh(well, coaming, std(DESK.shield, { rough: 0.9, metal: 0 }));
  // The seat: its pan, its back raked aft, the headbox, the side rails, the harness and the yellow
  // handle over it; the stick between the knees.
  const sz = COCKPIT.seat[1];
  const cushion = bin();
  const frame = bin();
  const straps = bin();
  const handle = bin();
  const rake = 0.22;
  const raked = [[1, 0, 0], [0, Math.cos(rake), -Math.sin(rake)], [0, Math.sin(rake), Math.cos(rake)]];
  cube(cushion, 0.5, 0.12, 0.5, 0, SEAT_PAN - 0.06, sz + 0.02);
  block(cushion, [0, SEAT_PAN + 0.45, sz - 0.3], raked, [0.25, 0.45, 0.07]);
  block(frame, [0, SEAT_PAN + 1.02, sz - 0.46], raked, [0.18, 0.15, 0.11]);
  for (const side of [-1, 1]) {
    block(frame, [side * 0.29, SEAT_PAN + 0.4, sz - 0.25], raked, [0.03, 0.55, 0.06]);
    bar(straps, [side * 0.1, SEAT_PAN + 0.82, sz - 0.32], [side * 0.06, SEAT_PAN + 0.12, sz - 0.12], 0.05, 0.012);
  }
  bar(handle, [-0.08, SEAT_PAN + 1.2, sz - 0.4], [0.08, SEAT_PAN + 1.2, sz - 0.4], 0.035, 0.03);
  rod(frame, [0, WELL + 0.1, 4.78], [0, STEP_Y + 0.18, 4.74], 0.02, 6);
  cube(frame, 0.05, 0.12, 0.06, 0, STEP_Y + 0.24, 4.74);
  mesh(well, cushion, std(DESK.seat, { rough: 0.85, metal: 0 }));
  mesh(well, frame, std('#2B3238', { rough: 0.7, metal: 0.2 }));
  mesh(well, straps, std(DESK.harness, { rough: 0.9, metal: 0 }));
  mesh(well, handle, std(DESK.yellow, { rough: 0.55, metal: 0.05 }));

  // The hold through the ramp's opening: its deck, walls and roof facing in, hoop frames along it,
  // roller tracks, and the forward bulkhead at its far end with the airlock hatch and a strip lamp.
  const hold = bin();
  const ribs = bin();
  const [hx, hz0, hz1] = [RAMP.half + 0.02, FACE_Z + 0.01, HOLD.z[1]];
  quad(hold, [[-hx, DECK, RAMP.hinge[2]], [hx, DECK, RAMP.hinge[2]], [hx, DECK, hz1], [-hx, DECK, hz1]], [0, 1, 0]);
  quad(hold, [[-hx, HOLD.roof, hz0], [hx, HOLD.roof, hz0], [hx, HOLD.roof, hz1], [-hx, HOLD.roof, hz1]], [0, -1, 0]);
  for (const side of [-1, 1]) quad(hold, [[side * hx, DECK, hz0], [side * hx, DECK, hz1], [side * hx, HOLD.roof, hz1], [side * hx, HOLD.roof, hz0]], [-side, 0, 0]);
  for (let z = RAMP.hinge[2] + 0.45; z < hz1 - 0.2; z += 0.6) {
    for (const side of [-1, 1]) quad(ribs, [[side * (hx - 0.03), DECK, z - 0.04], [side * (hx - 0.03), DECK, z + 0.04], [side * (hx - 0.03), HOLD.roof, z + 0.04], [side * (hx - 0.03), HOLD.roof, z - 0.04]], [-side, 0, 0]);
    quad(ribs, [[-hx, HOLD.roof - 0.03, z - 0.04], [hx, HOLD.roof - 0.03, z - 0.04], [hx, HOLD.roof - 0.03, z + 0.04], [-hx, HOLD.roof - 0.03, z + 0.04]], [0, -1, 0]);
  }
  for (const x of [-0.6, 0.6]) quad(ribs, [[x - 0.05, DECK + 0.01, RAMP.hinge[2]], [x + 0.05, DECK + 0.01, RAMP.hinge[2]], [x + 0.05, DECK + 0.01, hz1], [x - 0.05, DECK + 0.01, hz1]], [0, 1, 0]);
  mesh(well, hold, std('#4A5156', { rough: 0.85, metal: 0.1 }));
  mesh(well, ribs, std(CARGO.frame, { rough: 0.6, metal: 0.35 }));
  const far = bin();
  quad(far, [[hx, DECK, hz1 - 0.01], [-hx, DECK, hz1 - 0.01], [-hx, HOLD.roof, hz1 - 0.01], [hx, HOLD.roof, hz1 - 0.01]], [0, 0, -1]);
  mesh(well, far, drawn(paintBulkhead, [256, 224], { lit: false }));

  // The window panes from outside: dark glass in each frame.
  const glass = bin();
  for (const { x, z, deep } of panes) {
    const c = onSkin(x, z, 0.004);
    const n = normalAt(x, z);
    for (let i = 0; i < deep.length; i += 1) facet(glass, [c, deep[i], deep[(i + 1) % deep.length]], [n, n, n]);
  }
  mesh(well, glass, std('#0C1317', { rough: 0.12, metal: 0.7 }));
}

// The ramp to `k`, 0 shut to 1 down.
export function rampTo(parts, k) {
  if (parts?.ramp) parts.ramp.rotation.x = rampTurn(k);
}
