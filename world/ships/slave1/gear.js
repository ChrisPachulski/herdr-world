// What is fitted to Slave I's hull (design.md, part "gear"): the two wings in their ring housings
// with the white piston and the bent strut in each arched recess (frames 01, 11-15, 17); the twin
// blasters on their ball mounts either side of the tip, standing up while it lies landed (01, 02,
// 05, 08, 09); the three exhausts in the back plate, a long slot over two round nozzles, with their
// white-orange burn and the warm wash it throws on the deck (03, 17, 19, 20, 24, 25); the four
// landing legs splayed out to flat feet (04-06); the long ramp down the tail, lit along both sides
// between its solid rails (04-07); and the door in the doorway at its head with the machinery round
// it (06, 07). plan.js gives where each goes; hull.js builds the skin they are fitted to.
//
// build() is called by slave1.js after hull.js's, into the same group, and returns the parts the
// swing, the doors and the burn move: { ramp, door, flame, plumes, wash } (flight.js, boarding.js).
import { THREE, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg, ground } from '../stock.js';
import { WING, GUNS, ENGINES, LEGS, FOOT, DOOR, RAMP, BASE, RIM_TOP, zAt, uAt, body, bodyTopAt } from './plan.js';
import { LAMP, ENGINE, lit, hullSkins, bin, quad, cube, lampRow, mesh, unit } from './kit.js';

const TAU = Math.PI * 2;

///////////////
// Round parts and loops
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);

// One triangle through three corners, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(facing);
  const order = dot(cross(sub(b, a), sub(c, a)), n) >= 0 ? [a, b, c] : [a, c, b];
  for (const p of order) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
  }
}

// The band between two loops of corners the same length, each face turned to its corners' normals.
function band(into, a, b, na, nb = na) {
  for (let k = 0; k < a.length; k += 1) {
    const j = (k + 1) % a.length;
    const normals = [na[k], na[j], nb[j], nb[k]];
    quad(into, [a[k], a[j], b[j], b[k]], normals.reduce(add, [0, 0, 0]), undefined, normals);
  }
}

// A loop closed by a fan from its middle, facing `facing`.
function fan(into, centre, loop, facing) {
  for (let k = 0; k < loop.length; k += 1) tri(into, centre, loop[k], loop[(k + 1) % loop.length], facing);
}

// Two directions square to `axis` and to each other.
function square(axis) {
  const w = unit(axis);
  const side = unit(cross(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [side, cross(side, w)];
}

// A round part turned about the line from `a` along `axis`: `profile` is [[along, radius], ...],
// walked with the solid on its left (out along the side, then in over the end), so each band faces
// away from the inside. A radius of 0 closes that end with a fan. `closed` joins the last step to
// the first, for a ring.
function lathe(into, a, axis, profile, sides = 12, closed = false) {
  const w = unit(axis);
  const [s, t] = square(w);
  const dirs = Array.from({ length: sides }, (_, k) => {
    const th = (k / sides) * TAU;
    return add(times(s, Math.cos(th)), times(t, Math.sin(th)));
  });
  const ring = ([h, r]) => dirs.map((d) => add(add(a, times(w, h)), times(d, r)));
  const steps = closed ? profile.length : profile.length - 1;
  for (let i = 0; i < steps; i += 1) {
    const p = profile[i];
    const q = profile[(i + 1) % profile.length];
    const dh = q[0] - p[0];
    const dr = q[1] - p[1];
    const l = Math.hypot(dh, dr) || 1;
    const normals = dirs.map((d) => unit(add(times(w, -dr / l), times(d, dh / l))));
    if (p[1] < 1e-6 || q[1] < 1e-6) {
      const [tip, rim] = p[1] < 1e-6 ? [p, q] : [q, p];
      fan(into, add(a, times(w, tip[0])), ring(rim), normals.reduce(add, [0, 0, 0]));
    } else {
      band(into, ring(p), ring(q), normals);
    }
  }
}

// A rod with closed ends from a to b.
function rod(into, a, b, r, sides = 8) {
  const l = Math.hypot(...sub(b, a));
  lathe(into, a, sub(b, a), [[0, 0], [0, r], [l, r], [l, 0]], sides);
}

// A flat stadium in the plane of the deck at height y about (x, z): its straight part runs along
// x, `half` either side of the middle to the ends of its round ends of radius `r`, and it is grown
// all round by `grow`. Its corners and their normals, out from the middle.
function stadium(x, z, half, r, y, grow = 0, n = 10) {
  const R = r + grow;
  const L = half - r;
  const points = [];
  const normals = [];
  for (const [cx, from] of [[x + L, -Math.PI / 2], [x - L, Math.PI / 2]]) {
    for (let k = 0; k <= n; k += 1) {
      const th = from + (Math.PI * k) / n;
      points.push([cx + R * Math.cos(th), y, z + R * Math.sin(th)]);
      normals.push([Math.cos(th), 0, Math.sin(th)]);
    }
  }
  return { points, normals };
}

// An eight-cornered block, its near face's four corners round and then its far face's in the same
// order, for a rail that slopes or tapers.
function hexa(into, c) {
  const mid = times(c.reduce(add, [0, 0, 0]), 1 / 8);
  for (const face of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) {
    const corners = face.map((k) => c[k]);
    quad(into, corners, sub(times(corners.reduce(add, [0, 0, 0]), 1 / 4), mid));
  }
}

// A long bar of square section from a to b, `w` across and `h` high: an edge strip.
function strip(into, a, b, w, h) {
  const corners = (p) => [[p[0] - w / 2, p[1], p[2]], [p[0] + w / 2, p[1], p[2]], [p[0] + w / 2, p[1] + h, p[2]], [p[0] - w / 2, p[1] + h, p[2]]];
  hexa(into, [...corners(a), ...corners(b)]);
}

///////////////
// The wings
///////////////

// One wing, to the side `s` (1 port, -1 starboard), built about its pivot (frames 11-15, 17): the
// ring housing round the pivot with a dark bore and a boss in it, and the blade out from it, a
// chunky block thickest down its middle, its edges stepped thinner and cut with rows of slots, and
// its outer end stepped in twice. Lying flat when built; flight.upright turns it about x.
function wing(g, s, skins) {
  const group = new THREE.Group();
  group.name = s > 0 ? 'wing-port' : 'wing-starboard';
  group.position.set(s * WING.pivot[0], WING.pivot[1], WING.pivot[2]);
  g.add(group);
  const paint = bin();
  const slots = bin();
  const out = [s, 0, 0];
  const R = WING.ring;
  // The housing: a big half-sphere sunk into the broad end's flank, open to the side, its rim a
  // heavy lip, dark inside round the pivot's boss (01, 02, 11, 13, 15).
  const shell = bin();
  const bowl = bin();
  const RIM = 0.6;                                  // the lip's plane, out from the pivot
  const arc = (r, k0, k1, n) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (Math.PI / 2) * (k0 + ((k1 - k0) * i) / n);
    return [RIM - r * Math.cos(a), r * Math.sin(a)];
  });
  lathe(shell, [0, 0, 0], out, [[RIM - R, 0], ...arc(R, 0.08, 1, 7), [RIM + 0.12, R * 0.97], [RIM + 0.12, R * 0.86]], 12);
  lathe(bowl, [0, 0, 0], out, [...arc(R * 0.86, 1, 0.1, 6).map(([h, r]) => [h + 0.12, r]), [RIM + 0.12 - R * 0.86, 0]], 12);
  lathe(paint, [s * 0.06, 0, 0], out, [[0, 0], [0, 0.55], [0.7, 0.55], [0.85, 0.38], [0.85, 0]], 12);
  mesh(group, shell, skins.housing, 'wing-housing');
  mesh(group, bowl, skins.grille, 'wing-housing-bowl');
  // The blade, from its root flange out to its stepped tip.
  const inner = WING.span[0] - WING.pivot[0];
  const tip = WING.span[1] - WING.pivot[0];
  const { chord, thick } = WING;
  const spine = chord * 0.6;
  const edge = (chord - spine) / 2;
  const across = (a, b) => [(s * (a + b)) / 2, b - a];
  cube(paint, [s * (inner + 0.15), 0, 0], [0.3, thick * 0.75, chord * 1.12]);
  const [sx, sw] = across(inner + 0.3, tip - 0.8);
  cube(paint, [sx, 0, 0], [sw, thick, spine]);
  const [ex, ew] = across(inner + 0.3, tip - 1.2);
  for (const side of [1, -1]) cube(paint, [ex, 0, (side * (spine + edge)) / 2], [ew, thick * 0.72, edge]);
  const [t1x, t1w] = across(tip - 0.8, tip - 0.4);
  cube(paint, [t1x, 0, 0.12], [t1w, thick * 0.82, chord * 0.72]);
  const [t2x, t2w] = across(tip - 0.4, tip);
  cube(paint, [t2x, 0, 0.28], [t2w, thick * 0.62, chord * 0.45]);
  // Slots: rows across both stepped edges, top and bottom, and two grooves down the spine.
  for (let k = 0; k < 6; k += 1) {
    const at = inner + 0.6 + k * ((tip - 1.6 - inner - 0.6) / 5);
    for (const side of [1, -1]) {
      for (const face of [1, -1]) {
        const y = face * (thick * 0.36 + 0.02);
        const z = (side * (spine + edge)) / 2;
        quad(slots, [[s * (at - 0.08), y, z - 0.16], [s * (at + 0.08), y, z - 0.16], [s * (at + 0.08), y, z + 0.16], [s * (at - 0.08), y, z + 0.16]], [0, face, 0]);
      }
    }
  }
  for (const z of [-spine * 0.3, spine * 0.3]) {
    for (const face of [1, -1]) {
      const y = face * (thick / 2 + 0.02);
      quad(slots, [[s * (inner + 0.45), y, z - 0.04], [s * (tip - 0.95), y, z - 0.04], [s * (tip - 0.95), y, z + 0.04], [s * (inner + 0.45), y, z + 0.04]], [0, face, 0]);
    }
  }
  mesh(group, paint, skins.wing, 'wing');
  mesh(group, slots, skins.grille, 'wing-slots');
  return group;
}

// Inside each housing's dark opening (frame 01): the white piston rising to the wing's root, and
// the bent strut lying low under it.
function recess(white, dark, s) {
  const foot = [s * 4.6, 1.5, 3.6];
  const mid = [s * 4.62, 1.95, 3.85];
  const head = [s * 4.62, 2.4, 4.15];
  rod(white, foot, mid, 0.17, 10);
  rod(dark, lerp(foot, mid, 0.95), head, 0.075, 8);
  cube(dark, foot, [0.36, 0.22, 0.36]);
  cube(dark, head, [0.22, 0.2, 0.26]);
  const a = [s * 4.7, 1.3, 5.3];
  const knee = [s * 5.0, 1.15, 4.6];
  const b = [s * 4.8, 1.25, 3.7];
  rod(dark, a, knee, 0.12, 8);
  rod(dark, knee, b, 0.1, 8);
  lathe(dark, add(knee, [0, 0, -0.18]), [0, 0, 1], [[0, 0], [0, 0.17], [0.36, 0.17], [0.36, 0]], 10);
}

///////////////
// The guns
///////////////

// A twin-barrel blaster on its ball mount to the side `s` of the tip (frames 01, 02, 08, 09): the
// round mount let into the fuselage's side, the ball, the gun's body on it and the two barrels,
// stepped down to their muzzles, standing up the way the front face leads.
function gun(dark, metal, s) {
  const [x, y, z] = [s * GUNS.mount[0], GUNS.mount[1], GUNS.mount[2]];
  const r = GUNS.ball;
  lathe(dark, [s * (GUNS.mount[0] - 0.45), y, z], [s, 0, 0], [[0, 0], [0, r * 1.2], [0.28, r * 1.2], [0.36, r], [0.36, 0]], 14);
  const steps = 6;
  lathe(metal, [x, y - r, z], [0, 1, 0], Array.from({ length: steps + 1 }, (_, k) => {
    const th = (Math.PI * k) / steps;
    return [r * (1 - Math.cos(th)), r * Math.sin(th)];
  }), 10);
  cube(metal, [x, y + r + 0.12, z], [0.34, 0.34, 0.6]);
  cube(dark, [x + s * 0.2, y + r + 0.08, z + 0.05], [0.12, 0.26, 0.32]);
  const from = y + r + 0.29;
  const long = y + r + GUNS.long - from;
  for (const dz of [-GUNS.barrels, GUNS.barrels]) {
    lathe(metal, [x, from, z + dz], [0, 1, 0], [[0, 0], [0, 0.1], [long * 0.28, 0.1], [long * 0.32, 0.065], [long * 0.9, 0.065], [long * 0.9, 0.085], [long, 0.085], [long, 0]], 8);
  }
  cube(dark, [x, from + long * 0.6, z], [0.12, 0.1, GUNS.barrels * 2]);
}

///////////////
// The engines
///////////////

const LIP = 0.15;                                   // how far the cowls stand down from the back plate
const THROAT = 0.05;                                // how far up into the cowl each burning face sits

// The three throats in the back plate (frames 17, 19, 20): the long slot over the two round
// nozzles, each a cowl standing down from the plate round a burning face set up inside it. The
// faces are one mesh, `flame`, whose colour flight.burn runs from cold to hot.
function engines(g, skins) {
  const cowl = bin();
  const face = bin();
  const { slot, nozzles } = ENGINES;
  const sz = zAt(slot.u);
  const r = slot.wide / 2;
  const lip = BASE - LIP;
  const outer = [stadium(0, sz, slot.half, r, BASE + 0.02, 0.18), stadium(0, sz, slot.half, r, lip + 0.04, 0.18)];
  const rim = stadium(0, sz, slot.half, r, lip, 0.05);
  const bore = [stadium(0, sz, slot.half, r, lip), stadium(0, sz, slot.half, r, BASE - THROAT)];
  band(cowl, outer[0].points, outer[1].points, outer[0].normals);
  band(cowl, outer[1].points, rim.points, outer[0].normals.map((n) => unit(add(n, [0, -1.5, 0]))));
  band(cowl, rim.points, bore[0].points, rim.points.map(() => [0, -1, 0]));
  band(cowl, bore[0].points, bore[1].points, bore[0].normals.map((n) => times(n, -1)));
  fan(face, [0, BASE - THROAT, sz], bore[1].points, [0, -1, 0]);
  const nz = zAt(nozzles.u);
  for (const s of [1, -1]) {
    const R = nozzles.r;
    const at = [s * nozzles.x, BASE + 0.02, nz];
    lathe(cowl, at, [0, -1, 0], [[0, R + 0.22], [LIP * 0.75, R + 0.17], [LIP + 0.02, R + 0.1], [LIP + 0.02, R], [THROAT + 0.02, R * 0.96]], 20);
    lathe(face, add(at, [0, -THROAT - 0.02, 0]), [0, -1, 0], [[0, 0], [0, R * 0.96]], 20);
  }
  mesh(g, cowl, skins.grille, 'engine-cowls');
  return mesh(g, face, lit(ENGINE.cold), 'flame');
}

// The burn's glow (17, 19, 25): white cores in the throats and an orange bloom round them, and a
// wide soft halo over the whole back face, large enough at full burn to hide it from afar. Hidden
// until flight.burn lights it.
function plumes(g) {
  const group = new THREE.Group();
  group.name = 'plumes';
  g.add(group);
  const sz = zAt(ENGINES.slot.u);
  const nz = zAt(ENGINES.nozzles.u);
  for (const x of [-1.5, 0, 1.5]) glow(group, ENGINE.core, 1.7, x, BASE - 0.3, sz, 0.9);
  for (const s of [1, -1]) glow(group, ENGINE.core, 2.0, s * ENGINES.nozzles.x, BASE - 0.35, nz, 0.9);
  glow(group, ENGINE.bloom, 4.6, 0, BASE - 0.7, sz, 0.7);
  for (const s of [1, -1]) glow(group, ENGINE.bloom, 3.4, s * ENGINES.nozzles.x, BASE - 0.7, nz, 0.7);
  glow(group, '#A8521C', 8.0, 0, BASE - 1.2, (sz + nz) / 2, 0.35);
  // The blooms and the halo fade as the view turns off the back face, so from the side they
  // do not hang beside the hull as a lamp would (13). flight.burn keeps each one's lit opacity.
  const eye = new THREE.Vector3();
  const at = new THREE.Vector3();
  const back = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  group.children.slice(5).forEach((sprite) => {
    sprite.onBeforeRender = (renderer, scene, camera) => {
      camera.getWorldPosition(eye);
      sprite.getWorldPosition(at);
      group.getWorldQuaternion(facing);
      back.set(0, -1, 0).applyQuaternion(facing);
      const k = Math.max(0, eye.sub(at).normalize().dot(back));
      sprite.material.opacity = (sprite.userData.lit ?? sprite.material.opacity) * k * k * k;
    };
  });
  group.visible = false;
  return group;
}

// The warm wash the burn throws on the deck under the engines as it lifts (03, 06): two soft pools
// of light on the deck, left on the berth when the ship flies (ground). Shown by flight.burn.
let pool = null;
function wash(g) {
  pool ??= canvasTex(128, 128, (pen, w, h) => {
    const warm = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    warm.addColorStop(0, 'rgba(255, 255, 255, 1)');
    warm.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
    warm.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = warm;
    pen.fillRect(0, 0, w, h);
  });
  const group = ground(g);
  group.name = 'wash';
  const centre = (zAt(ENGINES.slot.u) + zAt(ENGINES.nozzles.u)) / 2;
  for (const [wide, long, opacity, y] of [[12, 13, 0.55, 0.03], [19, 19, 0.3, 0.02]]) {
    const pane = bin();
    quad(pane, [[-wide / 2, y, centre - long / 2], [wide / 2, y, centre - long / 2], [wide / 2, y, centre + long / 2], [-wide / 2, y, centre + long / 2]], [0, 1, 0]);
    const material = new THREE.MeshBasicMaterial({ color: ENGINE.wash, map: pool, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    mesh(group, pane, material, 'wash');
  }
  group.visible = false;
  return group;
}

///////////////
// The legs
///////////////

// One landing leg (frames 04-06), to the side `s`, in its own group so the world folds it into its
// root in flight: a hip on the body, the strut splayed out and down, its sleeve over the upper half
// and its rod below, a brace from lower on the body to the strut, and the flat round foot.
function landingLeg(g, { root, foot }, s, i, skins) {
  const R = [s * root[0], root[1], root[2]];
  const F = [s * foot[0], 0, foot[2]];
  const group = leg(g, R);
  group.name = 'leg';
  const dark = bin();
  const metal = bin();
  const ankle = [F[0], 0.48, F[2]];
  const sleeve = lerp(R, ankle, 0.5);
  // The hip, and its mount back into the body's dome.
  const inward = Math.abs(R[0]) - 0.75;
  const anchor = [s * inward, (bodyTopAt(inward, uAt(R[2])) ?? RIM_TOP) - 0.2, R[2]];
  rod(dark, anchor, R, 0.2, 6);
  lathe(dark, add(R, [0, 0, -0.25]), [0, 0, 1], [[0, 0], [0, 0.26], [0.5, 0.26], [0.5, 0]], 8);
  rod(dark, R, sleeve, 0.18, 8);
  rod(metal, lerp(R, ankle, 0.45), ankle, 0.1, 6);
  // The brace, from low on the body beside the hip to the sleeve's foot.
  const z = R[2] + (i === 0 ? 0.9 : -0.9);
  const half = body(uAt(z))?.half ?? Math.abs(R[0]);
  rod(metal, [s * (half - 0.25), RIM_TOP + 0.15, z], lerp(R, ankle, 0.48), 0.065, 6);
  // The ankle and the foot pad.
  lathe(dark, add(ankle, [0, 0, -0.18]), [0, 0, 1], [[0, 0], [0, 0.15], [0.36, 0.15], [0.36, 0]], 6);
  lathe(dark, F, [0, 1, 0], [[0, 0], [0, FOOT], [0.12, FOOT], [0.2, FOOT * 0.45], [0.5, 0.2], [0.5, 0]], 12);
  mesh(group, dark, skins.dark, 'leg');
  mesh(group, metal, skins.gun, 'leg-rod');
  return group;
}

///////////////
// The ramp and the door
///////////////

const RAIL_IN = RAMP.half + 0.1;                    // the rails' inner face, across
const LAMPS = 9;                                    // lamps along each side

// The ramp (frames 04-07), on its hinge at the doorway's sill, the plate along -z and turned down
// to rest its foot on the deck: the tread plate with its grip bars, the solid rail down each side
// standing lower toward the foot, the row of lamps along both sides at the rails' feet and a lit
// strip along each rail's inner edge, and under it the beams and the hinge.
function ramp(g, skins) {
  const group = new THREE.Group();
  group.name = 'ramp';
  group.position.set(...RAMP.hinge);
  g.add(group);
  const L = RAMP.long;
  const plate = bin();
  const dark = bin();
  const lamps = bin();
  const W = RAMP.wide / 2;
  hexa(plate, [[-W, -0.14, 0], [W, -0.14, 0], [W, 0, 0], [-W, 0, 0], [-W, -0.03, -L], [W, -0.03, -L], [W, 0, -L], [-W, 0, -L]]);
  for (let k = 0; k < 14; k += 1) cube(dark, [0, 0.008, -0.3 - k * ((L - 0.6) / 13)], [2 * RAMP.half - 0.1, 0.016, 0.05], ['-v']);
  for (const s of [1, -1]) {
    const x0 = s * RAIL_IN;
    const x1 = s * RAMP.rail;
    const [h0, h1] = [0.42, 0.16];
    hexa(plate, [[x0, 0, 0], [x1, 0, 0], [x1, h0, 0], [x0, h0, 0], [x0, 0, -L], [x1, 0, -L], [x1, h1, -L], [x0, h1, -L]]);
    // The lit strip along the rail's inner edge, and the lamps at its foot.
    strip(lamps, [x0 - s * 0.02, h0 - 0.1, -0.05], [x0 - s * 0.02, h1 - 0.1, -L + 0.05], 0.03, 0.05);
    lampRow(lamps, [s * (RAIL_IN - 0.05), 0.0, -0.25], [s * (RAIL_IN - 0.05), 0.0, -L + 0.3], LAMPS, 0.07, [0, 1, 0], 0.03);
    // The beam under it.
    cube(dark, [s * 0.5, -0.2, -L * 0.36], [0.14, 0.14, L * 0.68], ['+v']);
  }
  for (let k = 0; k < 4; k += 1) cube(dark, [0, -0.2, -0.6 - (k * (L * 0.6)) / 3], [1.3, 0.12, 0.12], ['+v']);
  lathe(dark, [-RAMP.wide / 2 + 0.05, -0.08, 0], [1, 0, 0], [[0, 0], [0, 0.11], [RAMP.wide - 0.1, 0.11], [RAMP.wide - 0.1, 0]], 8);
  mesh(group, plate, skins.tread, 'ramp');
  mesh(group, dark, skins.dark, 'ramp-beams');
  mesh(group, lamps, lit(LAMP.doorway), 'ramp-lamps');
  group.rotation.x = -RAMP.down;
  return group;
}

// The door (frames 06, 07): a group at the hull's origin holding the leaf, built shut just inside
// the doorway's face, which boarding.doors slides up into the fuselage; and, fixed round it, the
// guides it runs in, the two rams either side of the opening and their small red lamps.
function door(g, skins) {
  const group = new THREE.Group();
  group.name = 'door';
  g.add(group);
  const leaf = bin();
  const ribs = bin();
  const { sill, half, high } = DOOR;
  const z = DOOR.z + 0.07;
  const face = z - 0.045;
  cube(leaf, [0, sill + high / 2, z], [2 * half + 0.12, high + 0.06, 0.09]);
  for (const y of [0.35, 0.85, 1.35, 1.8]) cube(ribs, [0, sill + y, face - 0.02], [2 * half - 0.3, 0.1, 0.04], ['+w']);
  cube(ribs, [0, sill + high / 2, face - 0.025], [0.06, high - 0.2, 0.05], ['+w']);
  for (const s of [1, -1]) cube(ribs, [s * (half - 0.08), sill + high / 2, face - 0.02], [0.08, high - 0.1, 0.04], ['+w']);
  mesh(group, leaf, skins.grille, 'door');
  mesh(group, ribs, skins.dark, 'door-ribs');
  const frame = bin();
  const rams = bin();
  const lamps = bin();
  for (const s of [1, -1]) {
    cube(frame, [s * (half + 0.07), sill + high / 2 + 0.6, DOOR.z + 0.08], [0.1, high + 1.2, 0.16]);
    const x = s * (half + 0.3);
    rod(rams, [x, sill + 0.75, DOOR.z - 0.16], [x, sill + 1.55, DOOR.z - 0.16], 0.075, 8);
    rod(frame, [x, sill + 1.5, DOOR.z - 0.16], [x, sill + high - 0.05, DOOR.z - 0.16], 0.04, 6);
    cube(frame, [x, sill + 0.7, DOOR.z - 0.1], [0.2, 0.14, 0.14]);
    cube(frame, [x, sill + high - 0.05, DOOR.z - 0.1], [0.18, 0.12, 0.14]);
    lampRow(lamps, [x, sill + 1.7, DOOR.z - 0.04], [x, sill + 1.9, DOOR.z - 0.04], 2, 0.06, [0, 0, -1], 0.02);
  }
  mesh(g, frame, skins.dark, 'door-guides');
  mesh(g, rams, skins.strut, 'door-rams');
  mesh(g, lamps, lit(LAMP.red), 'door-lamps');
  return group;
}

///////////////
// The whole
///////////////

// Fit the gear to the hull built in `g`; `m` is the ship's materials and `skin` what hull.js's
// build returned, neither needed here.
export function build(g, m, skin = {}) {
  const skins = hullSkins();
  g.userData.wings ??= [];
  const white = bin();
  const dark = bin();
  const metal = bin();
  for (const s of [1, -1]) {
    g.userData.wings.push(wing(g, s, skins));
    recess(white, dark, s);
    gun(dark, metal, s);
  }
  mesh(g, white, skins.strut, 'pistons');
  mesh(g, dark, skins.dark, 'recess-gear');
  mesh(g, metal, skins.gun, 'guns');
  const flame = engines(g, skins);
  LEGS.forEach((spec, i) => {
    for (const s of [1, -1]) landingLeg(g, spec, s, i, skins);
  });
  return {
    ramp: ramp(g, skins),
    door: door(g, skins),
    flame,
    plumes: plumes(g),
    wash: wash(g),
  };
}
