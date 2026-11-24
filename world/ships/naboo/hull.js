// The Naboo royal starship's hull, outside. Nose toward +z, port toward +x, landing gear on y = 0.
// As The Phantom Menace shows it (refs/naboo, frames 01 to 17): one thin, flat lens of mirror
// chrome with a sharp chine all round, a wide, flat, rounded blade at the nose widening steadily aft
// into the two swept wings with no break between body and wing, closing between the wings in a
// rounded trailing edge; the bridge dome a low hump faired into the spine at mid-length, five small
// dark panes across its forward face; at each wing's end a fat, front-heavy mirror bulb with a cone
// at its front, pinching behind into a long fairing that glows at its stern point, a thin spike
// behind, the wing thinning and curling up into it as a swan neck from behind the bulb; four long,
// curved, jointed legs with clawed feet, two under the forward body and one under each pod; under
// the belly six round lamps, a pair of round bulges and the gear's machinery; on top one long
// astromech slot aft beside the starboard pod's fairing; no lamps, markings or paint anywhere, as
// the real ship carries none.
//
// The lines (the long section, the planform, the dome, the pods and where the feet stand) are
// lines.js's, read from the film's near profile; this file only builds them. It is built at 26.3 m
// nose to tail, about 0.35 of the true 76 m, to fit its berth; the rooms inside are built at true
// human measure (plan.js). The boarding ramp lies flush in a shallow housing under the belly ahead
// of the dome and swings down on its aft edge until its forward lip rests on the deck; the owner
// walks aft up it into the hold. Its measurements are exported for the files that build the inside.
import { THREE, basic, cyl, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { mirror, liveSurroundings, HULL, TONE, GLOWS, bin, quad, rod, mesh, roundel } from './kit.js';
import { KEEL, SPINE, CHINE, HALF, WING, DOME, POD, POD_PROFILE, FEET } from './lines.js';

export const HOLE = [1.0, 6.6];                     // the ramp's opening in the belly, aft and fore
export const RAMP = HOLE[1] - HOLE[0];              // the ramp's length
export const RAMP_HALF = 0.95;                      // half the ramp's width, its slab
export const TREAD_HALF = 0.75;                     // half the width of its dark tread, between the lit side bands
const HOLE_HALF = 0.97;                             // half the opening's width in the belly
const HOUSING = 1.2;                                // half the width of the shallow housing the ramp hangs in

///////////////
// The lines
///////////////

// A smooth curve through stations [z, value] that never overshoots them.
function curve(stations) {
  const sorted = stations.slice().sort((a, b) => a[0] - b[0]);
  const xs = sorted.map((s) => s[0]);
  const ys = sorted.map((s) => s[1]);
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((x, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    return (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x) => {
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const h = xs[k + 1] - xs[k];
    const t = Math.min(1, Math.max(0, (x - xs[k]) / h));
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

const keel = curve(KEEL);
const spine = curve(SPINE);
const chine = curve(CHINE);
const span = curve(HALF);
const NOSE = KEEL[0][0];                            // the nose tip, z
const TAIL = KEEL.at(-1)[0];                        // the body's rounded trailing edge, z

export const belly = (z) => keel(z);                // the underside along the middle line
export const roof = (z) => spine(z);                // the top along the middle line, the dome left off
export const width = (z) => Math.max(0, span(z));   // half the body's width at its chine

// The bridge dome: a smooth hump on the spine, highest at its crest, faired in all round.
function domeAt(x, z) {
  if (z >= DOME.from || z <= DOME.to || Math.abs(x) >= DOME.half) return 0;
  const t = z >= DOME.crest ? (DOME.from - z) / (DOME.from - DOME.crest) : (z - DOME.to) / (DOME.crest - DOME.to);
  return DOME.rise * Math.sin((Math.PI / 2) * t) ** 1.3 * (1 - (x / DOME.half) ** 2) ** 1.05;   // a shallow fillet at its foot, so no dark ring of hangar floor lies round it
}

// The skin's height at x on section z: the crown over the chine, fuller than the belly under it, the
// two meeting at the chine in a sharp edge (frames 02, 03).
export function over(x, z) {
  const u = Math.min(1, Math.abs(x) / Math.max(width(z), 1e-6));
  const c = chine(z);
  return c + (spine(z) - c) * (1 - u ** 2.4) + domeAt(x, z);
}
export function under(x, z) {
  const u = Math.min(1, Math.abs(x) / Math.max(width(z), 1e-6));
  const c = chine(z);
  return c - (c - keel(z)) * (1 - u ** 2);
}

// The ramp: its hinge at the opening's aft edge, its tread's plane 0.1 m inside the belly there; the
// turn that sets its foot on the deck, where that foot lands, and the height of its tread along z
// once it is down.
export const HINGE_Y = belly(HOLE[0]) + 0.1;
export const DOWN = Math.asin((HINGE_Y - 0.1) / RAMP);
export const FOOT = HOLE[0] + RAMP * Math.cos(DOWN);
export const tread = (z) => HINGE_Y - (z - HOLE[0]) * Math.tan(DOWN);
// The turn of the ramp's hinge with the doors `ajar` open, 0 shut to 1 down.
export const rampTurn = (ajar) => DOWN * Math.min(1, Math.max(0, ajar));
const SLAB = 0.12;                                  // the slab's thickness under its tread
export const FLUSH = HINGE_Y - SLAB;                // the housing's flat underside, flush with the shut slab
export const HOUSING_HALF = HOUSING;

// Where the pilot sits in the hull, the view before anyone is aboard: under the bridge dome, behind
// its five panes. plan.js places the helm in the room on its own.
export const SEAT = {
  eye: [0.45, 3.02, -0.1],
  look: [0.45, 2.9, 20.0],
  light: { color: '#FFE6C4', intensity: 1 },
};

///////////////
// The ramp's face
///////////////

// Round white lamps along both lit side bands of the ramp, metres from its head (frames 15, 16).
export const RAMP_LAMPS = { across: 0.85, along: [0.55, 1.65, 2.75, 3.85, 4.95], r: 0.055 };
const PEAK = 1.9;                                   // how far from the head the stripes end in their points
const SPREAD = 2.7;                                 // where the chevrons' edges reach the side bands

// The ramp's tread seen from above, its head at the top of the canvas and its foot at the bottom,
// across the slab's full width (frames 16, 17): pale grey side bands where the lamps sit, the dark
// tread between them; near the head the side bands step in on a slanting edge to a narrow dark run,
// and the two pale stripes that run up the tread from its foot end in points against those edges,
// the chevron that makes an A of them. Seams across it every metre or so. hull.js paints the slab
// with it and ramp.js the room's tread, so the two read as one ramp through the doorway.
export function rampPaint(pen, w, h) {
  const X = (x) => ((x + RAMP_HALF) / (2 * RAMP_HALF)) * w;
  const Y = (d) => (d / RAMP) * h;
  const shape = (points, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, d], i) => (i ? pen.lineTo(X(x), Y(d)) : pen.moveTo(X(x), Y(d))));
    pen.closePath();
    pen.fill();
  };
  const line = (from, to, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(X(from[0]), Y(from[1]));
    pen.lineTo(X(to[0]), Y(to[1]));
    pen.stroke();
  };
  pen.fillStyle = '#62666C';
  pen.fillRect(0, 0, w, h);
  const N = 0.3;
  const C = TREAD_HALF;
  shape([[-N, 0], [N, 0], [N, PEAK], [C, SPREAD], [C, RAMP], [-C, RAMP], [-C, SPREAD], [-N, PEAK]], '#36393E');
  // The panels of the tread and the bands, seamed across.
  for (let d = 0.95; d < RAMP; d += 0.95) line([-RAMP_HALF, d], [RAMP_HALF, d], 'rgba(20, 22, 26, 0.55)', 2);
  for (const s of [-1, 1]) {
    line([s * C, SPREAD], [s * C, RAMP], 'rgba(20, 22, 26, 0.7)', 3);
    line([s * (RAMP_HALF - 0.02), 0], [s * (RAMP_HALF - 0.02), RAMP], 'rgba(20, 22, 26, 0.6)', 3);
    // The slanting edge where the side band steps in, caught pale, and the stripe up to it.
    line([s * N, PEAK], [s * C, SPREAD], '#B9BBBA', 3);
    line([s * N, 0], [s * N, PEAK], 'rgba(20, 22, 26, 0.7)', 3);
    shape([[s * 0.19, RAMP - 0.12], [s * 0.29, RAMP - 0.12], [s * 0.29, PEAK + 0.05], [s * 0.24, PEAK - 0.12], [s * 0.19, PEAK + 0.05]], TONE.stripe);
    // The narrow dark run up to the head, two fine lines down it.
    line([s * 0.1, 0], [s * 0.1, PEAK + 0.2], 'rgba(150, 154, 160, 0.45)', 2);
  }
  // The rolled lip across the foot.
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, Y(RAMP - 0.1), w, Y(0.1));
}

// The ramp's tread, painted as rampPaint and faintly lit by its own picture, so its stripes and
// side bands still read in the shade under the belly, as the bay's light shows them (frames 16, 17).
export function treadMaterial() {
  const picture = canvasTex(256, 768, rampPaint);
  picture.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: picture, emissive: '#FFFFFF', emissiveMap: picture, emissiveIntensity: 0.32, roughness: 0.6, metalness: 0.2 });
}

///////////////
// Surfaces
///////////////

// A surface from a grid of points, rows along the hull and columns across it, its faces turned
// toward `out` (a direction, at the grid's middle). `skip(i, j)` leaves out the patch after row i,
// column j.
function sheet(parent, rows, material, out, skip = () => false) {
  const n = rows[0].length;
  const places = [];
  for (const row of rows) for (const p of row) places.push(...p);
  const order = [];
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      if (skip(i, j)) continue;
      const a = i * n + j;
      order.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  const mid = Math.floor(rows.length / 2) * n + Math.floor(n / 2);
  const normal = new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal, mid);
  if (normal.dot(new THREE.Vector3(...out)) < 0) {
    const flipped = [];
    for (let k = 0; k < order.length; k += 3) flipped.push(order[k], order[k + 2], order[k + 1]);
    geometry.setIndex(flipped);
    geometry.computeVertexNormals();
  }
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = true;
  made.receiveShadow = true;
  parent.add(made);
  return made;
}

// A flat shape laid on the skin: an oval (or with `square`, a rectangle) `hx` across and `hz` along
// about [x, z], following `skin` and lifted `lift` off it, as a fan of `n` triangles. `face` is +1 on
// the top skin, -1 on the belly.
function decal(into, skin, x, z, hx, hz, lift, face, n = 14, square = false) {
  const at = (px, pz) => [px, skin(px, pz) + face * lift, pz];
  const c = at(x, z);
  const rim = [];
  if (square) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k += 1) {
      const [a, b] = corners[k];
      const [p, q] = corners[(k + 1) % 4];
      for (let i = 0; i < n / 4; i += 1) {
        const t = i / (n / 4);
        rim.push(at(x + hx * (a + (p - a) * t), z + hz * (b + (q - b) * t)));
      }
    }
  } else {
    for (let k = 0; k < n; k += 1) rim.push(at(x + hx * Math.cos((k / n) * Math.PI * 2), z + hz * Math.sin((k / n) * Math.PI * 2)));
  }
  for (let k = 0; k < rim.length; k += 1) {
    const [p, q] = [rim[k], rim[(k + 1) % rim.length]];
    const corners = [c, p, q];
    const e = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const f = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
    const ny = e[2] * f[0] - e[0] * f[2];
    for (const at3 of ny * face >= 0 ? corners : [c, q, p]) {
      into.position.push(...at3);
      into.normal.push(0, face, 0);
      into.uv.push(0, 0);
    }
  }
}

// A thin line laid on the skin, a strip `wide` across, from [x, z] to [x, z].
function seam(into, skin, from, to, wide, lift, face = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.6));
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const l = Math.hypot(dx, dz) || 1;
  const [nx, nz] = [(-dz / l) * (wide / 2), (dx / l) * (wide / 2)];
  for (let i = 0; i < steps; i += 1) {
    const [x0, z0] = [from[0] + (dx * i) / steps, from[1] + (dz * i) / steps];
    const [x1, z1] = [from[0] + (dx * (i + 1)) / steps, from[1] + (dz * (i + 1)) / steps];
    const p = (x, z) => [x, skin(x, z) + face * lift, z];
    quad(into, [p(x0 - nx, z0 - nz), p(x0 + nx, z0 + nz), p(x1 + nx, z1 + nz), p(x1 - nx, z1 - nz)], [0, face, 0]);
  }
}

///////////////
// The body
///////////////

// Stations along the body, close at the rounded nose and over the dome, with the ramp's opening on
// stations of its own so its edges are straight.
function stations() {
  const list = [];
  for (let z = NOSE; z > TAIL; ) {
    list.push(z);
    z -= z > 13.3 ? 0.12 : z > 12.0 ? 0.25 : z > 11 ? 0.4 : z < 2.6 && z > -3.6 ? 0.3 : z < -6.6 ? 0.25 : 0.55;
  }
  list.push(TAIL, ...HOLE, SLOT.fore, SLOT.aft);
  list.sort((a, b) => b - a);
  return list.filter((z, i) => i === 0 || list[i - 1] - z > 0.08);
}

// Across the crown, as fractions of the half width: close over the middle, where the dome is.
const CROWN = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.64, 0.74, 0.83, 0.91, 0.97, 1];
// The astromech slot (frames 08, 39): one long recess in the upper skin aft, starboard, beside the
// pod's fairing, between two of the crown's columns (fractions of the half width) and two stations,
// `deep` under the skin, its lift waiting empty at its aft end.
const SLOT = { fore: -3.55, aft: -5.75, outer: 0.83, inner: 0.64, deep: 0.3, lift: 0.8 };

// Across the belly: the ramp's opening on columns of its own, then on out to the chine.
function bellyColumns(w) {
  const inner = [0, Math.min(HOLE_HALF / 2, 0.25 * w), Math.min(HOLE_HALF, 0.5 * w)];
  const last = inner[2];
  const outer = [0.12, 0.26, 0.42, 0.58, 0.73, 0.86, 0.95, 1].map((f) => last + (w - last) * f);
  const half = [...inner, ...outer];
  return [...half.slice(1).reverse().map((x) => -x), ...half];
}

function body(g, chrome) {
  const zs = stations();
  const top = zs.map((z) => {
    const w = width(z);
    const xs = [...CROWN.slice(1).reverse().map((f) => -f * w), ...CROWN.map((f) => f * w)];
    return xs.map((x) => [x, over(x, z), z]);
  });
  // The astromech slot's opening, starboard, aft: the patches between its columns over its length.
  const cut = [CROWN.length - 1 - CROWN.indexOf(SLOT.outer), CROWN.length - 1 - CROWN.indexOf(SLOT.inner)];
  const made = sheet(g, top, chrome, [0, 1, 0], (i, j) => zs[i] <= SLOT.fore + 1e-6 && zs[i + 1] >= SLOT.aft - 1e-6 && j >= cut[0] && j < cut[1]);
  const low = zs.map((z) => bellyColumns(width(z)).map((x) => [x, under(x, z), z]));
  const n = low[0].length;
  const centre = (n - 1) / 2;
  sheet(g, low, chrome, [0, -1, 0], (i, j) => zs[i] <= HOLE[1] + 1e-6 && zs[i + 1] >= HOLE[0] - 1e-6 && j >= centre - 2 && j < centre + 2);
  return made;
}

// The slot's trough under its opening: walls down from the skin's cut edges to a level floor, dark
// machinery inside, and the lift's pale plate at its aft end with a seam across it.
function trough(g, mats) {
  const into = { wall: bin(), floor: bin(), lift: bin() };
  const zs = [SLOT.fore, ...stations().filter((z) => z < SLOT.fore - 1e-6 && z > SLOT.aft + 1e-6), SLOT.aft];
  const edge = (f, z) => [-f * width(z), over(-f * width(z), z), z];
  const low = Math.min(...zs.flatMap((z) => [SLOT.outer, SLOT.inner].map((f) => edge(f, z)[1]))) - SLOT.deep;
  const foot = (p) => [p[0], low, p[2]];
  for (let k = 0; k < zs.length - 1; k += 1) {
    const [z0, z1] = [zs[k], zs[k + 1]];
    for (const [f, faces] of [[SLOT.outer, [1, 0, 0]], [SLOT.inner, [-1, 0, 0]]]) {
      const [p, q] = [edge(f, z0), edge(f, z1)];
      quad(into.wall, [p, q, foot(q), foot(p)], faces);
    }
    const corners = [edge(SLOT.outer, z0), edge(SLOT.inner, z0), edge(SLOT.inner, z1), edge(SLOT.outer, z1)].map(foot);
    quad(z1 < SLOT.aft + SLOT.lift ? into.lift : into.floor, corners, [0, 1, 0]);
  }
  for (const [z, faces] of [[SLOT.fore, [0, 0, -1]], [SLOT.aft, [0, 0, 1]]]) {
    const [p, q] = [edge(SLOT.outer, z), edge(SLOT.inner, z)];
    quad(into.wall, [p, q, foot(q), foot(p)], faces);
  }
  const z = SLOT.aft + SLOT.lift;
  const [p, q] = [edge(SLOT.outer, z), edge(SLOT.inner, z)].map((e) => [e[0], low + 0.012, z]);
  quad(into.wall, [p, q, [q[0], q[1], z - 0.03], [p[0], p[1], z - 0.03]], [0, 1, 0]);
  mesh(g, into.wall, mats.edge, 'naboo-astromech-slot');
  mesh(g, into.floor, mats.recess, 'naboo-astromech-floor');
  mesh(g, into.lift, mats.lift, 'naboo-astromech-lift');
}

///////////////
// The wings and their swan necks
///////////////

// Along the span x, from inside the body out into the pod: the leading and trailing edges (lines.js
// WING), the thickness thinning to the tip and swelling a little in the neck, and the height of its
// middle, level with the chine and curling up into the pod's inboard flank behind the bulb.
const [LEAD_ROOT, LEAD_TIP] = WING.lead;
const [TRAIL_ROOT, TRAIL_TIP] = WING.trail;
const TIP = LEAD_TIP[0];
const INTO = POD.x - 0.35;                          // how far the neck runs on into the pod
const smooth = (t) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
function lead(x) {
  if (x <= LEAD_ROOT[0]) return LEAD_ROOT[1];
  if (x <= TIP) return LEAD_ROOT[1] + (LEAD_TIP[1] - LEAD_ROOT[1]) * (1 - (1 - (x - LEAD_ROOT[0]) / (TIP - LEAD_ROOT[0])) ** 1.4);
  return LEAD_TIP[1] - 0.4 * ((x - TIP) / (INTO - TIP));
}
function trail(x) {
  if (x <= TRAIL_ROOT[0]) return TRAIL_ROOT[1];
  if (x <= TIP) return TRAIL_ROOT[1] + (TRAIL_TIP[1] - TRAIL_ROOT[1]) * ((x - TRAIL_ROOT[0]) / (TIP - TRAIL_ROOT[0])) ** 1.2;
  return TRAIL_TIP[1] + 0.6 * ((x - TIP) / (INTO - TIP));
}
const thick = (x) => (x <= 2.4 ? WING.root : x <= TIP ? WING.root + (WING.tip - WING.root) * smooth((x - 2.4) / (TIP - 2.4)) : WING.tip + 0.07 * smooth((x - TIP) / (INTO - TIP)));
// The swan neck: the wing dips under the chine past the body, then curls up into the pod (02, 09, 14).
const level = (x) => {
  const t = (x - 2.6) / (INTO - 2.6);
  return 2.26 - 0.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, t / 0.75))) + (POD.y - 2.2) * smooth((t - 0.4) / 0.6);
};
const SPAN = [1.2, 1.8, 2.3, 2.7, 3.0, 3.25, 3.48, 3.68, 3.86, 4.02, 4.17, 4.32, 4.45, INTO];
const CHORD = Array.from({ length: 13 }, (_, i) => (1 - Math.cos((Math.PI * i) / 12)) / 2);

function wings(g, chrome) {
  for (const side of [-1, 1]) {
    for (const face of [1, -1]) {
      const rows = CHORD.map((v) => SPAN.map((x) => {
        const z = lead(x) + (trail(x) - lead(x)) * v;
        return [side * x, level(x) + face * (thick(x) / 2) * Math.sin(Math.PI * v) ** 0.6, z];
      }));
      sheet(g, rows, chrome, [0, face, 0]);
    }
  }
}

///////////////
// The engine pods
///////////////

const pod = curve(POD_PROFILE);
const STERN = -10.25;                               // where the pod's fairing ends in its glowing stern point
const TAIL_TIP = POD_PROFILE.at(-1)[0];             // the stern point's tip, z
const CONE = -0.3;                                  // where the cone at the pod's front meets the bulb
const ROUND = 24;                                   // points round each pod

// A body of revolution along z about [x, y]: radius r at each z of `zs`, its faces outward.
function lathe(parent, x, y, zs, r, material) {
  const outline = zs.slice().sort((a, b) => a - b).map((z) => new THREE.Vector2(Math.max(0, r(z)), z));
  const geometry = new THREE.LatheGeometry(outline, ROUND);
  geometry.rotateX(Math.PI / 2);
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, 0);
  made.castShadow = true;
  parent.add(made);
  return made;
}

// A thin dark band round a pod at z, a seam in the chrome.
function ring(parent, x, y, z, r, material) {
  const made = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, ROUND, 1, true), material);
  made.rotation.x = Math.PI / 2;
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

const IDLE = new THREE.Color('#FFD3E6');            // the stern points' pink-white glow, landed (frame 03)
const CORE = new THREE.Color('#5C86FF');            // the blue of the burning disc over the stern, in flight (frame 12)
const HOT = new THREE.Color('#86AEFF');             // their blue-white burn in flight (frames 10, 12)
const WASH = '#A77BFF';                             // the repulsors' violet wash, lifting and landing (frame 01)
const PORT_FLARE = new THREE.Color('#C3A2FF');      // the flares head-on in flight: violet-white to port,
const STARBOARD_FLARE = new THREE.Color('#FFD27A'); // yellow-white to starboard, hiding the hull (frame 14)

function pods(g, chrome, seamDark) {
  const burns = [];
  const bulb = [CONE, -0.55, -0.8, -1.1, -1.5, -1.9, -2.3, -2.75, -3.2, -3.7, -4.2, -4.85, -5.5, -6.25, -7.0, -7.75, -8.5, -9.1, -9.6, -9.95, STERN];
  for (const side of [-1, 1]) {
    const [x, y] = [side * POD.x, POD.y];
    lathe(g, x, y, [POD_PROFILE[0][0], 0.0, CONE], pod, chrome);
    lathe(g, x, y, bulb, pod, chrome);
    // The seams: where the cone meets the bulb, and round the fairing behind it (frame 08).
    for (const z of [CONE - 0.01, -4.0, -7.4]) ring(g, x, y, z, pod(z) + 0.003, seamDark);
    // The stern point, glowing; the spike behind it; the halo round the burning face and the flare
    // thrown in flight, seen from any side.
    const face = new THREE.MeshBasicMaterial({ color: IDLE.clone(), toneMapped: false });
    lathe(g, x, y, [STERN, (STERN + TAIL_TIP) / 2, TAIL_TIP], (z) => pod(z) + 0.004, face);
    // The hard round disc of the burn across the fairing's whole stern face (frame 12).
    const disc = new THREE.Mesh(new THREE.CircleGeometry(pod(STERN) + 0.01, ROUND), face);
    disc.position.set(x, y, STERN - 0.02);
    disc.rotation.y = Math.PI;
    g.add(disc);
    const spike = cyl(g, 0.045, 0.006, POD.spike[0] - POD.spike[1], chrome, x, y, (POD.spike[0] + POD.spike[1]) / 2, 8, false);
    spike.rotation.x = Math.PI / 2;
    const halo = glow(g, '#FFFFFF', 1.6, x, y, STERN - 0.2, 0.5);
    const core = glow(g, '#FFFFFF', 1, x, y, STERN - 0.12, 0);
    const flare = glow(g, '#FFFFFF', 1, x, y, TAIL_TIP - 0.25, 0);
    halo.material.color.copy(IDLE);
    core.material.color.copy(CORE);
    // The flare blinds only an eye nearly straight astern of the pod (frame 14); from off the axis the
    // burning disc and its halo show round the stern (frame 12).
    const astern = new THREE.Vector3();
    const axis = new THREE.Vector3();
    flare.onBeforeRender = (renderer, scene, camera) => {
      flare.getWorldPosition(astern);
      astern.subVectors(camera.position, astern).normalize();
      axis.set(0, 0, -1).transformDirection(g.matrixWorld);
      const k = Math.min(1, Math.max(0, (astern.dot(axis) - 0.95) / 0.04));
      flare.material.opacity = (flare.userData.burning ?? 0) * k * k * (3 - 2 * k);
    };
    burns.push({ face, halo, core, flare, tint: side > 0 ? PORT_FLARE : STARBOARD_FLARE });
  }
  return burns;
}

///////////////
// The belly, and what is set in the skin
///////////////

function skinWork(g, mats) {
  const into = { lamp: bin(), bay: bin(), seam: bin(), glass: bin(), lift: bin() };
  // Six round lamps set flush in the mirrored belly (frame 07).
  for (const [x, z] of [[0.62, 9.9], [-0.62, 9.9], [1.55, -1.9], [-1.55, -1.9], [1.25, -5.4], [-1.25, -5.4]]) {
    decal(into.seam, under, x, z, 0.2, 0.2, 0.005, -1, 14);
    decal(into.lamp, under, x, z, 0.13, 0.13, 0.009, -1, 14);
  }
  // The small oval port on each flank behind the nose (frames 01, 02).
  for (const s of [-1, 1]) {
    decal(into.seam, over, s * 1.42, 6.4, 0.17, 0.3, 0.008, 1, 16);
    decal(into.glass, over, s * 1.42, 6.4, 0.12, 0.24, 0.012, 1, 16);
  }
  // Two short dark slots on the upper body by the dome (frame 06).
  for (const s of [-1, 1]) decal(into.glass, over, s * 1.72, -0.75, 0.035, 0.3, 0.01, 1, 8, true);
  // The long, shallow panel on the forward upper face, either side of the middle (frame 02).
  for (const s of [-1, 1]) {
    const outline = [[0.32, 11.3], [0.95, 11.45], [1.62, 7.0], [0.62, 7.0]].map(([x, z]) => [s * x, z]);
    for (let k = 0; k < 4; k += 1) seam(into.seam, over, outline[k], outline[(k + 1) % 4], 0.03, 0.006);
  }
  // The astromech slot: one long recess along the upper hull aft beside the starboard pod's
  // fairing, its lift waiting empty at its floor, fine seams round it (frame 08).
  // The recess itself is cut in the skin (body, trough); these are the seams round it.
  const [a, b] = [SLOT.inner - 0.04, SLOT.outer + 0.04];
  const along = [SLOT.fore + 0.15, ...stations().filter((z) => z < SLOT.fore && z > SLOT.aft), SLOT.aft - 0.15];
  const x = (f, z) => -f * width(z);
  for (const f of [a, b]) for (let k = 0; k < along.length - 1; k += 1) seam(into.seam, over, [x(f, along[k]), along[k]], [x(f, along[k + 1]), along[k + 1]], 0.022, 0.007);
  for (const z of [along[0], along.at(-1)]) seam(into.seam, over, [x(a, z), z], [x(b, z), z], 0.022, 0.007);
  mesh(g, into.lamp, mats.lamp, 'naboo-belly-lamps');
  mesh(g, into.seam, mats.seam, 'naboo-seams');
  mesh(g, into.glass, mats.glass, 'naboo-ports');
  // A pair of round bulges under the body between the legs (frame 09).
  for (const s of [-1, 1]) {
    const z = -1.0;
    const x = s * 0.85;
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mats.chrome);
    bulge.scale.y = 0.7;
    bulge.position.set(x, under(x, z) + 0.06, z);
    g.add(bulge);
  }
  // Under each wing by its pod, the dark struts and the cluster of parts the gear folds into (01, 09).
  const gear = bin();
  for (const s of [-1, 1]) {
    const y = level(3.6) - thick(3.6) / 2;
    for (const [x, z, hx, hy, hz] of [[3.55, -4.1, 0.22, 0.12, 0.5], [3.3, -4.9, 0.14, 0.09, 0.28], [3.8, -3.6, 0.1, 0.08, 0.2]]) {
      const [cx, cy, cz] = [s * x, y - hy + 0.02, z];
      quad(gear, [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], [0, -1, 0]);
      for (const k of [-1, 1]) {
        quad(gear, [[cx + k * hx, cy - hy, cz - hz], [cx + k * hx, cy + hy, cz - hz], [cx + k * hx, cy + hy, cz + hz], [cx + k * hx, cy - hy, cz + hz]], [k, 0, 0]);
        quad(gear, [[cx - hx, cy - hy, cz + k * hz], [cx + hx, cy - hy, cz + k * hz], [cx + hx, cy + hy, cz + k * hz], [cx - hx, cy + hy, cz + k * hz]], [0, 0, k]);
      }
    }
    rod(gear, [s * 3.2, y - 0.02, -3.3], [s * 3.75, y - 0.3, -4.6], 0.035, 6);
    rod(gear, [s * 3.95, y - 0.02, -3.2], [s * 3.6, y - 0.26, -4.5], 0.03, 6);
  }
  mesh(g, gear, mats.dark, 'naboo-wing-gear');
}

// The five small dark panes across the dome's forward face (frames 01, 02): each a trapezoid on the
// skin, the outer ones leaning out, `tall` high about the panes' line.
function panes(g, glass) {
  const into = bin();
  const { count, wide, tall } = DOME.panes;
  const pitch = wide + 0.09;
  // Where, going aft from the dome's front, the skin at x rises to height h.
  const reach = (x, h) => {
    let lo = DOME.crest;
    let hi = DOME.from;
    for (let i = 0; i < 30; i += 1) {
      const mid = (lo + hi) / 2;
      if (over(x, mid) > h) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  // Each pane's head sits a little under the dome's crown at its x and its foot `tall` below, so
  // the outer panes follow the dome's fall to its sides and all five stand on its forward face.
  const at = (x, below) => {
    const z = reach(x, over(x, DOME.crest) - below);
    return [x, over(x, z) + 0.012, z + 0.01];
  };
  for (let k = 0; k < count; k += 1) {
    const c = (k - (count - 1) / 2) * pitch;
    const lean = c * 0.14;
    const foot = [c - wide / 2, c + wide / 2];
    const head = [c - wide * 0.38 + lean, c + wide * 0.38 + lean];
    quad(into, [at(foot[0], 0.1 + tall), at(foot[1], 0.1 + tall), at(head[1], 0.1), at(head[0], 0.1)], [0, 0.5, 1]);
  }
  mesh(g, into, glass, 'naboo-dome-panes');
}

///////////////
// The landing gear
///////////////

// A flat, tapering blade from a to b: `w0` wide at a and `w1` at b across the leg's own plane (the
// plane through it and `side`), `t` thick along `side`.
function blade(into, a, b, w0, w1, t, side = [1, 0, 0]) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const across = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
  const l = Math.hypot(...across) || 1;
  const u = across.map((v) => v / l);
  const at = (p, w, k, j) => [0, 1, 2].map((i) => p[i] + u[i] * (w / 2) * k + side[i] * (t / 2) * j);
  const c = [[a, w0], [b, w1]].flatMap(([p, w]) => [at(p, w, -1, -1), at(p, w, 1, -1), at(p, w, 1, 1), at(p, w, -1, 1)]);
  const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 3, 2, 1], [4, 5, 6, 7]];
  const mid = [0, 1, 2].map((i) => (a[i] + b[i]) / 2);
  for (const f of faces) {
    const corners = f.map((k) => c[k]);
    const centre = [0, 1, 2].map((i) => corners.reduce((sum, q) => sum + q[i], 0) / 4);
    quad(into, corners, [centre[0] - mid[0], centre[1] - mid[1], centre[2] - mid[2]]);
  }
}

// One leg (frames 02, 09, 16, 17): from a dark mount in the skin a broad, flat chrome blade down to
// one clear knee joint, a hydraulic ram from the mount to the lower blade, and the lower blade
// tapering down and back to a single long pointed foot lying on the deck, its point aft. The lower
// blade turns on the knee (`shin`), so it folds up toward the hull as the gear goes. The leg's bay,
// a dark recess round its mount, is part of the leg and closes with it.
function gearLeg(g, mats, { hip, knee, ankle, toe, heel, bay }) {
  const unit = leg(g, hip);
  const heap = { chrome: bin(), dark: bin() };
  if (bay) {
    decal(heap.dark, under, hip[0], hip[2], bay[0], bay[1], 0.008, -1, 16);
  }
  blade(heap.dark, [hip[0], hip[1] + 0.12, hip[2]], [hip[0], hip[1] - 0.1, hip[2]], 0.5, 0.42, 0.22);
  blade(heap.chrome, [hip[0], hip[1] - 0.06, hip[2]], knee, 0.36, 0.26, 0.09);
  rod(heap.dark, [knee[0] - 0.1, knee[1], knee[2]], [knee[0] + 0.1, knee[1], knee[2]], 0.12, 12);
  const ram = [hip[0], hip[1] - 0.05, hip[2] - 0.3 * Math.sign(knee[2] - ankle[2] || 1)];
  const low = [0, 1, 2].map((d) => knee[d] + (ankle[d] - knee[d]) * 0.45);
  rod(heap.dark, ram, [0, 1, 2].map((d) => ram[d] + (low[d] - ram[d]) * 0.55), 0.045, 8);
  mesh(unit, heap.chrome, mats.chrome, 'naboo-leg');
  mesh(unit, heap.dark, mats.dark, 'naboo-leg-joints');
  const shin = new THREE.Group();
  shin.position.set(...knee);
  unit.add(shin);
  const local = (p) => [p[0] - knee[0], p[1] - knee[1], p[2] - knee[2]];
  const part = { chrome: bin(), dark: bin() };
  blade(part.chrome, local(knee), local(ankle), 0.26, 0.15, 0.08);
  rod(part.chrome, local([0, 1, 2].map((d) => ram[d] + (low[d] - ram[d]) * 0.5)), local(low), 0.028, 8);
  rod(part.dark, local([ankle[0] - 0.08, ankle[1], ankle[2]]), local([ankle[0] + 0.08, ankle[1], ankle[2]]), 0.07, 10);
  // The foot: a long flat plate on the deck, pointed aft, its heel rounded under the ankle.
  const foot = [heel, [toe[0], 0.06, (heel[2] + toe[2]) / 2], toe];
  blade(part.chrome, local(foot[0]), local(foot[1]), 0.3, 0.26, 0.07, [0, 1, 0]);
  blade(part.chrome, local(foot[1]), local(foot[2]), 0.26, 0.02, 0.05, [0, 1, 0]);
  blade(part.chrome, local(ankle), local(foot[1]), 0.12, 0.1, 0.06);
  mesh(shin, part.chrome, mats.chrome, 'naboo-leg-shin');
  mesh(shin, part.dark, mats.dark, 'naboo-leg-ankle');
  return { unit, shin, fold: -Math.sign(ankle[2] - knee[2] || -1) };
}

// The three legs at lines.js's feet: one under the forward body just ahead of the ramp's foot, and
// one under each pod; every leg angled down and back to a foot pointed aft.
function gear(g, mats) {
  return FEET.map(([fx, fz]) => {
    if (fz > 0) {
      return gearLeg(g, mats, {
        hip: [fx, under(fx, fz + 1.0) + 0.04, fz + 1.0],
        knee: [fx, 1.05, fz + 1.3],
        ankle: [fx, 0.16, fz + 0.15],
        heel: [fx, 0.04, fz + 0.4],
        toe: [fx, 0.03, fz - 0.95],
        bay: [0.42, 0.7],
      });
    }
    const hipY = POD.y - pod(-2.3) + 0.06;
    return gearLeg(g, mats, {
      hip: [fx, hipY, -2.3],
      knee: [fx, 0.95, -2.05],
      ankle: [fx, 0.16, fz + 0.15],
      heel: [fx, 0.04, fz + 0.4],
      toe: [fx, 0.03, fz - 0.95],
    });
  });
}

///////////////
// The ramp and its housing
///////////////

// The ramp, laid out from its hinge toward its foot: the slab, its tread painted as the film's (dark
// with the two pale stripes ending in their chevron, pale lit side bands), its outer face chrome and
// flush with the housing when shut, a rolled lip across its foot, and the round lamps along both
// side bands, lit only while the ramp is down.
function rampSlab(parent, mats) {
  const into = { face: bin(), under: bin(), side: bin() };
  const [w, l] = [RAMP_HALF, RAMP];
  quad(into.face, [[-w, 0, 0], [w, 0, 0], [w, 0, l], [-w, 0, l]], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  quad(into.under, [[-w, -SLAB, 0], [w, -SLAB, 0], [w, -SLAB, l], [-w, -SLAB, l]], [0, -1, 0]);
  for (const s of [-1, 1]) quad(into.side, [[s * w, -SLAB, 0], [s * w, 0, 0], [s * w, 0, l], [s * w, -SLAB, l]], [s, 0, 0]);
  quad(into.side, [[-w, -SLAB, 0], [w, -SLAB, 0], [w, 0, 0], [-w, 0, 0]], [0, 0, -1]);
  mesh(parent, into.face, mats.tread, 'naboo-ramp-tread');
  mesh(parent, into.under, mats.chrome, 'naboo-ramp-skin');
  mesh(parent, into.side, mats.edge, 'naboo-ramp-edges');
  const lip = cyl(parent, 0.065, 0.065, 2 * w, mats.edge, 0, -SLAB + 0.065, l - 0.065, 12, false);
  lip.rotation.z = Math.PI / 2;
  const lamps = new THREE.Group();
  lamps.visible = false;
  parent.add(lamps);
  const glowing = bin();
  for (const s of [-1, 1]) for (const d of RAMP_LAMPS.along) roundel(glowing, [s * RAMP_LAMPS.across, 0.006, d], [0, 1, 0], RAMP_LAMPS.r, 10);
  mesh(lamps, glowing, mats.lamp, 'naboo-ramp-lamps');
  return lamps;
}

// The shallow housing under the belly the ramp hangs in (frames 10, 15): round the opening a flat
// chrome face flush with the shut slab, faired out on every side into the belly's curve in the same
// chrome, so that shut it reads as one unbroken mirror and nothing stands proud as a box.
function housing(g, chrome) {
  const into = bin();
  const [aft, fore] = [HOLE[0] - 0.15, HOLE[1]];
  const along = [aft, ...Array.from({ length: 9 }, (_, i) => HOLE[0] + (RAMP * i) / 8)];
  const skin = (x, z) => under(x, z) + 0.01;
  const out = HOUSING + 0.9;
  for (let i = 0; i < along.length - 1; i += 1) {
    const [z0, z1] = [along[i], along[i + 1]];
    for (const s of [-1, 1]) {
      const a = z0 < HOLE[0] - 1e-6 ? 0 : s * HOLE_HALF;
      quad(into, [[a, FLUSH, z0], [s * HOUSING, FLUSH, z0], [s * HOUSING, FLUSH, z1], [a, FLUSH, z1]], [0, -1, 0]);
      quad(into, [[s * HOUSING, FLUSH, z0], [s * out, skin(out, z0), z0], [s * out, skin(out, z1), z1], [s * HOUSING, FLUSH, z1]], [0, -1, 0]);
    }
  }
  const back = aft - 1.1;
  const front = fore + 1.1;
  const across = [-out, -HOUSING, -HOLE_HALF, 0, HOLE_HALF, HOUSING, out];
  for (let i = 0; i < across.length - 1; i += 1) {
    const [x0, x1] = [across[i], across[i + 1]];
    const lowAt = (x) => (Math.abs(x) <= HOUSING + 1e-6 ? FLUSH : skin(x, aft));
    quad(into, [[x0, lowAt(x0), aft], [x1, lowAt(x1), aft], [x1, skin(x1, back), back], [x0, skin(x0, back), back]], [0, -1, 0]);
    if (Math.abs(x0) >= HOLE_HALF - 1e-6 && Math.abs(x1) >= HOLE_HALF - 1e-6) {
      const lowF = (x) => (Math.abs(x) <= HOUSING + 1e-6 ? FLUSH : skin(x, fore));
      quad(into, [[x0, lowF(x0), fore], [x1, lowF(x1), fore], [x1, skin(x1, front), front], [x0, skin(x0, front), front]], [0, -1, 0]);
    }
  }
  mesh(g, into, chrome, 'naboo-ramp-housing');
}

///////////////
// Build
///////////////

const BURN_REST = 0.3;                              // how bright the engines show at rest on the berth

export function build(g) {
  const chrome = mirror(HULL.chrome, 0.04, 1, { shine: 1.1 });
  const mats = {
    chrome,
    dark: mirror('#62676E', 0.32, 0.8, { shine: 0.9 }),
    seam: new THREE.MeshStandardMaterial({ color: '#3C4148', roughness: 0.4, metalness: 0.7 }),
    glass: mirror(HULL.visor, 0.08, 0.85, { shine: 0.8 }),
    lamp: basic(GLOWS.white, { fog: false }),
    tread: treadMaterial(),
    recess: new THREE.MeshStandardMaterial({ color: '#15171B', roughness: 0.75, metalness: 0.3 }),
    bay: new THREE.MeshStandardMaterial({ color: TONE.machinery, emissive: '#2A2D32', roughness: 0.6, metalness: 0.3 }),
    lift: new THREE.MeshStandardMaterial({ color: '#2B2E33', roughness: 0.6, metalness: 0.5 }),
    edge: mirror('#3E4248', 0.42, 0.6, { shine: 0.7 }),
  };

  const top = body(g, chrome);
  trough(g, mats);
  wings(g, chrome);
  const burns = pods(g, chrome, mats.seam);
  skinWork(g, mats);
  panes(g, mats.glass);
  const legs = gear(g, mats);
  housing(g, chrome);
  // The chrome shows the scene it is in, caught from the middle of the body over the dome.
  top.onBeforeRender = liveSurroundings(g, [chrome, mats.dark, mats.glass, mats.edge], chrome, [0, 2.6, -0.5]);

  // The repulsors' wash on the deck under the belly and round the hull, lifting and landing: unseen
  // and shrunk away on the berth and in flight.
  const haze = basic(WASH, { additive: true, opacity: 0, fog: false });
  haze.map = canvasTex(128, 128, (pen, w, h) => {                       // soft all the way out: a haze on the ground, no rim
    const fade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, '#FFFFFF');
    fade.addColorStop(0.45, '#8C8C8C');
    fade.addColorStop(1, '#000000');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), haze);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, 0.5);
  pool.scale.set(0.01, 0.01, 1);
  pool.visible = false;
  g.add(pool);
  const auras = [[0, 2.3, 0.5], [POD.x, 0.7, -3.0], [-POD.x, 0.7, -3.0]].map(([x, y, z]) => {
    const made = glow(g, WASH, 1, x, y, z, 0);
    made.scale.setScalar(0.01);
    return made;
  });

  // The boarding ramp lies flush in its housing and swings down from its aft edge.
  const ramp = hinge(g, 0, HINGE_Y, HOLE[0]);
  const strip = rampSlab(ramp, mats);
  const parts = { ramp, strip, burns, legs, wash: { pool, auras } };
  burn(parts, BURN_REST, 0);
  return parts;
}

///////////////
// Every frame
///////////////

// How bright the engines burn, 0 cold to 1 full, and how strong the repulsors' wash is, 0 to 1. At
// rest the stern points glow pink-white (dimmer with the ramp down); in flight they whiten to a blue
// burn with a halo and a flare seen from any side. The wash lights the deck violet under the hull.
// The legs' shins fold up at the knee as the gear goes up.
export function burn(parts, level, wash = 0) {
  const k = Math.min(1, Math.max(0, level));
  const hot = Math.min(1, Math.max(0, (k - BURN_REST) / (1 - BURN_REST)));
  const idle = Math.min(1, k / BURN_REST);
  for (const { face, halo, core, flare, tint } of parts?.burns ?? []) {
    face.color.copy(IDLE).lerp(HOT, hot).multiplyScalar(0.55 + 0.45 * Math.max(idle, hot));
    halo.material.color.copy(IDLE).lerp(HOT, hot);
    halo.material.opacity = 0.22 + 0.33 * idle + 0.45 * hot;
    halo.scale.setScalar(1.3 + 3.2 * hot);
    // In flight a blue-white disc the full width of the pod's rear burns over the stern (frame 12).
    if (core) {
      core.material.opacity = 0.95 * hot;
      core.scale.setScalar(0.01 + 2.6 * hot);
    }
    flare.material.color.copy(tint ?? HOT);
    flare.userData.burning = Math.min(1, 1.1 * hot);
    flare.material.opacity = flare.userData.burning;
    flare.scale.setScalar(0.01 + 15 * hot ** 1.5);
  }
  const w = Math.min(1, Math.max(0, wash));
  if (parts?.wash) {
    const { pool, auras } = parts.wash;
    pool.visible = w > 0.01;
    pool.material.opacity = 0.42 * w;
    pool.scale.set(0.01 + 5.2 * w, 0.01 + 11.5 * w, 1);
    auras[0].material.opacity = 0.32 * w;
    auras[0].scale.setScalar(0.01 + 15 * w);
    for (const aura of auras.slice(1)) {
      aura.material.opacity = 0.55 * w;
      aura.scale.setScalar(0.01 + 4.2 * w);
    }
  }
  for (const { unit, shin, fold } of parts?.legs ?? []) {
    const up = unit.visible ? 1 - Math.min(1, Math.max(0, unit.scale.x)) : 1;
    shin.rotation.x = fold * 1.35 * Math.min(1, up * 1.6);
  }
}
export const restBurn = BURN_REST;
