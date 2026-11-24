// Slave I's skin: the Firespray-31 patrol and attack craft, modelled on Slave I (Star Wars), at
// true size, lying on its back face as it lands in the films (frames 01, 02): the broad red end
// toward +z, the narrow tip toward -z, the front face (canopy and fuselage) up. plan.js gives
// every measurement; gear.js fits the wings, the guns, the exhaust throats and their burn, the
// legs, the ramp and the door to this skin; flight.js swings the whole hull up to standing.
//
// What is built here, as the frames show it:
// - The body, the red dish: a thick, deep dome at the broad end standing on a hard, crisp rim,
//   thinning down the tail to two lobes either side of the ramp's channel, ribbed fins round the
//   tail's rim, a round-arched recess low in each flank of the broad end for the wing's housing,
//   and the back face's plate under it all, grey-brown and sooted, with its round fitting.
// - The fuselage, the green slab riding on top: a squared superelliptic section from the
//   junction housing at the broad end, overhanging the ramp from the doorway on, out to the
//   squared, slanted tip face; irregular plates over it, the flank hatch open on its red bay, and
//   the small lit window low on its back.
// - The canopy: one big tinted bubble in its green band, with the two seats lying back under it
//   and the red display beside them, as a landed ship shows them (frame 31).
// - The doorway's face where the fuselage's underside meets the body, its frame lit.
import { THREE, cyl, std } from '../../../storyboard/rig.js';
import { zAt, BASE, RIM_TOP, RIM_IN, body, bodyTopAt, fuselage, FUSE_START, TIP_FACE, SQUARE, CANOPY, ARCH, ENGINES, DOOR, RAMP, LAYOUT, LONG, tread, standing } from './plan.js';
import { PAINT, LAMP, hullSkins, wornPaint, surfaces, lit, hash, bin, block, cube, bar, mesh } from './kit.js';

// The doors are boarding.js's: the door in the doorway at the ramp's head.
export { doors } from './boarding.js';

// The ramp is gear.js's now. Kept, doing nothing, while hold.js still imports it.
export function rampBody() {}

///////////////
// Sweeping a skin along the ship
///////////////

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A skin swept through stations along the ship: ring(u) gives the section at u as points
// [x, y, z], the same number at every station, running from low on the port side up and over
// toward the middle, so the skin faces out; a null in the ring breaks it there into separate
// strips, so the edge between them is crisp. `flip` turns it to face the other way. Its uvs are
// in metres over `size`: across the ring by the distance round it, and along the ship by each
// strand's own length, or with `metric` by the stations themselves (metres along the ship), so the
// strands of a skin whose rings shrink toward an end do not shear the tile against one another.
// `shift` moves the tile. `shade(u, j, point)` gives each point a colour.
function sweep(stations, ring, { size = 4, shade = null, flip = false, metric = false, shift = [0, 0] } = {}) {
  const rings = stations.map((u) => ring(u));
  const position = [];
  const uv = [];
  const color = [];
  const index = [];
  const runs = [];
  let run = [];
  rings[0].forEach((point, j) => {
    if (point === null) {
      if (run.length > 1) runs.push(run);
      run = [];
    } else run.push(j);
  });
  if (run.length > 1) runs.push(run);
  for (const strip of runs) {
    const start = position.length / 3;
    const along = strip.map(() => 0);
    rings.forEach((points, i) => {
      let around = 0;
      strip.forEach((j, k) => {
        const p = points[j];
        if (k > 0) around += dist(points[strip[k - 1]], p);
        if (i > 0) along[k] += dist(rings[i - 1][j], p);
        position.push(...p);
        uv.push((metric ? stations[i] - stations[0] : along[k]) / size + shift[0], around / size + shift[1]);
        if (shade) color.push(...shade(stations[i], j, p));
      });
    });
    const n = strip.length;
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let k = 0; k < n - 1; k += 1) {
        const a = start + i * n + k;
        const b = a + n;
        if (flip) index.push(a, b + 1, b, a, a + 1, b + 1);
        else index.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (shade) geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// A swept skin for each side: built to port, and again to starboard with its tile moved, so the
// paint is not a mirror image about the middle.
function sides(stations, ring, o = {}) {
  return [1, -1].map((s) => sweep(stations, (u) => ring(u).map((p) => (p ? [s * p[0], p[1], p[2]] : null)), { metric: true, ...o, flip: (s < 0) !== !!o.flip, shift: s < 0 ? [0.37, 0.61] : [0, 0] }));
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const [A, B, C] = [a, b, c].map((p) => new THREE.Vector3(...p));
  const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
  const order = n.dot(new THREE.Vector3(...facing)) >= 0 ? [a, b, c] : [a, c, b];
  const out = n.dot(new THREE.Vector3(...facing)) >= 0 ? n : n.negate();
  for (const p of order) {
    into.position.push(...p);
    into.normal.push(out.x, out.y, out.z);
    into.uv.push(0, 0);
  }
}

// A flat fan of triangles round `points`, all in about one plane, turned to face `facing`.
function fan(into, points, facing) {
  const c = [0, 1, 2].map((d) => points.reduce((sum, p) => sum + p[d], 0) / points.length);
  for (let k = 0; k < points.length; k += 1) {
    const a = points[k];
    const b = points[(k + 1) % points.length];
    if (dist(a, b) > 1e-6) tri(into, c, a, b, facing);
  }
}

// Skins whose points are shaded carry their colours.
function painted(material) {
  const made = material.clone();
  made.vertexColors = true;
  return made;
}

// A mesh of one skin, casting and taking shadow.
function skin(parent, geometry, material, name) {
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  made.castShadow = true;
  made.receiveShadow = true;
  parent.add(made);
  return made;
}

///////////////
// The body: the red dish
///////////////

const LIP = 0.12;                                   // how far the rim's hard edge stands out past the dome
const LEDGE = 0.04;                                 // and how far its top stands over RIM_TOP
const FOOT = 0.16;                                  // the rim's outer face starts this far over the back plate
const ARCH_BACK = 3.1;                              // the back wall of the arched recess, out from the middle
const ARCH_R = (ARCH.u[1] - ARCH.u[0]) / 2;         // the arch's radius
const ARCH_MID = (ARCH.u[0] + ARCH.u[1]) / 2;
const ARCH_Y = ARCH.high - ARCH_R;                  // the middle of its round head
const CHANNEL = RAMP.channel;                       // half the ramp's channel between the lobes
const FLOOR_END = DOOR.u + (tread(DOOR.z) - 0.25 - BASE) / Math.tan(RAMP.down);  // where the channel's floor comes down to the back plate
const DOME_STEPS = 8;                               // steps of the dome from the rim to the crest
const TAIL = 18.89;                                 // just short of the tail's rim, where the body closes
const HOLLOW = DOOR.u - 2.5;                        // from here the dome stops at the channel's walls, clear of the doorway's hollow

// Where the channel's floor is, under the ramp, at u: a quarter metre under its tread, down to
// the back plate; past that the channel is open to the deck.
const channelFloor = (u) => Math.max(BASE, tread(zAt(u)) - 0.25);
// How far in from the middle the dome stops at u: at the crest, or at the channel's wall.
const inner = (u) => (u >= HOLLOW ? CHANNEL : 0);
// How far in from the middle the back plate stops at u.
const plateIn = (u) => (u >= FLOOR_END ? CHANNEL : 0);
// Whether a point of the broad end's flank at (u, y) is inside the arched recess.
const inArch = (u, y) => Math.abs(u - ARCH_MID) < ARCH_R && y < ARCH_Y + Math.sqrt(ARCH_R ** 2 - (u - ARCH_MID) ** 2);

// The rim's outward direction in plan at u, to port: square to its edge, so it closes round
// the apex.
function outward(u) {
  if (body(u).half < 1e-3) return [0, 1];
  const [a, b] = [Math.max(u - 0.02, 0), Math.min(u + 0.02, TAIL)];
  const slope = (body(b).half - body(a).half) / (b - a);
  const l = Math.hypot(1, slope);
  return [1 / l, slope / l];
}
// A point `off` out from the rim's edge at u, at height y, to port.
function rimAt(u, off, y) {
  const [nx, nz] = outward(u);
  return [body(u).half + off * nx, y, zAt(u) + off * nz];
}

// Where the lobes end, either side of the ramp: where the rim closes in to the channel's wall.
const LOBE_END = (() => {
  let u = 17;
  while (body(u + 0.01).half > CHANNEL + 0.12) u += 0.01;
  return u;
})();

// The stations the body is swept through: close round the apex, every 0.42 m past the arched
// recess, two at the doorway where the channel opens and two where its floor comes down.
const BODY_STATIONS = [
  0, 0.05, 0.15, 0.3, 0.5, 0.75, 1.0, 1.3, 1.7, 2.1, 2.5,
  ...Array.from({ length: 18 }, (_, k) => 2.85 + k * 0.42),
  HOLLOW - 1e-3, HOLLOW, 10.6, 11.1, 11.6, 12.1, DOOR.u - 1e-3, DOOR.u,
  13.2, 13.8, 14.4, 15.0, 15.6, 16.1, FLOOR_END - 1e-3, FLOOR_END, 16.9, 17.4, 17.8, 18.2, LOBE_END,
].sort((a, b) => a - b);
const LOBE_STATIONS = BODY_STATIONS.filter((u) => u >= DOOR.u);

// The dome's section at u, to port: from the rim up to the crest (or the channel's wall).
// Inside the arched recess it is pushed in to the recess's back wall, its second point making
// the recess's floor.
function domeRing(u) {
  const b = body(u);
  const z = zAt(u);
  const reach = Math.acos(Math.min(1, inner(u) / Math.max(b.half, 1e-6)));
  const points = [[b.half, RIM_TOP, z], [b.half, RIM_TOP + 1e-3, z]];
  for (let k = 1; k <= DOME_STEPS; k += 1) {
    const a = (reach * k) / DOME_STEPS;
    points.push([b.half * Math.cos(a), RIM_TOP + (b.top - RIM_TOP) * Math.sin(a), z]);
  }
  return points.map((p, j) => (j > 0 && p[0] > ARCH_BACK && inArch(u, p[1]) ? [ARCH_BACK, p[1], z] : p));
}

// The rim, each face crisp: its underside from the back plate's edge, its outer face, its top.
function rimRing(u) {
  const plate = rimAt(u, -RIM_IN, BASE);
  plate[0] = Math.max(plate[0], plateIn(u));
  const foot = rimAt(u, LIP, BASE + FOOT);
  const top = rimAt(u, LIP, RIM_TOP + LEDGE);
  const ledge = rimAt(u, -0.03, RIM_TOP + LEDGE);
  return [plate, foot, null, foot, top, null, top, ledge];
}

// The back plate under the body, from the middle (or the channel) out to the rim's underside.
function plateRing(u) {
  const edge = rimAt(u, -RIM_IN, BASE);
  edge[0] = Math.max(edge[0], plateIn(u));
  const from = plateIn(u);
  return Array.from({ length: 4 }, (_, k) => [from + ((edge[0] - from) * k) / 3, BASE, zAt(u) + ((edge[2] - zAt(u)) * k) / 3]);
}
// Soot on the back plate, thickest round the three exhausts and fading out from them (17, 18, 20).
function sootShade(u, j, [x]) {
  const ax = Math.abs(x);
  const slot = Math.hypot(Math.max(0, ax - ENGINES.slot.half), u - ENGINES.slot.u);
  const nozzle = Math.hypot(ax - ENGINES.nozzles.x, u - ENGINES.nozzles.u) - ENGINES.nozzles.r;
  const d = Math.max(0, Math.min(slot, nozzle));
  const k = 1 - 0.8 * Math.exp(-((d / 1.2) ** 2)) - 0.15 * Math.exp(-(((u - 10) / 4) ** 2));
  return [k, k * 0.96, k * 0.92];
}

// A lobe's wall down into the channel.
function wallRing(u) {
  const z = zAt(u);
  return [[CHANNEL, bodyTopAt(CHANNEL, u) ?? RIM_TOP, z], [CHANNEL, channelFloor(u), z]];
}

// Each point of the dome a shade: dark in the recess, grimy toward the rim, in the fuselage's
// shadow under its overhang.
function domeShade(u, j, [x, y]) {
  if (j > 0 && inArch(u, y) && Math.abs(Math.abs(x) - ARCH_BACK) < 1e-6) return [0.3, 0.27, 0.26];
  let k = 1 - 0.18 * Math.max(0, 1 - (y - RIM_TOP) / 0.6);
  if (u > DOOR.u && Math.abs(x) < 2.2) k *= 0.82;
  return [k, k, k];
}

function buildBody(g, skins) {
  const dome = painted(skins.body);
  for (const geometry of sides(BODY_STATIONS, domeRing, { size: skins.body.userData.metres, shade: domeShade })) skin(g, geometry, dome, 'slave1-dish');
  for (const geometry of sides(BODY_STATIONS, rimRing, { size: skins.rim.userData.metres })) skin(g, geometry, skins.rim, 'slave1-rim');
  const soot = painted(skins.back);
  for (const geometry of sides(BODY_STATIONS, plateRing, { size: skins.back.userData.metres, shade: sootShade })) skin(g, geometry, soot, 'slave1-back-plate');
  for (const geometry of sides(LOBE_STATIONS, wallRing, { size: skins.back.userData.metres })) skin(g, geometry, skins.back, 'slave1-channel-wall');

  // The channel's floor under the ramp, from the doorway down to the back plate.
  const floorAt = LOBE_STATIONS.filter((u) => u <= FLOOR_END);
  skin(g, sweep(floorAt, (u) => [[CHANNEL, channelFloor(u), zAt(u)], [-CHANNEL, channelFloor(u), zAt(u)]], { size: skins.back.userData.metres }), skins.back, 'slave1-channel-floor');

  // Each lobe's blunt end, closing the dome, the rim and the wall.
  const ends = bin();
  for (const s of [1, -1]) {
    const [plate, foot, , , top, , , ledge] = rimRing(LOBE_END);
    const outline = [foot, top, ledge, ...domeRing(LOBE_END).slice(1), [CHANNEL, BASE, zAt(LOBE_END)], plate];
    fan(ends, outline.map(([x, y, z]) => [s * x, y, z]), [0, 0, -1]);
  }
  mesh(g, ends, skins.rim, 'slave1-lobe-ends');

  // The ribbed fins round the tail's rim, square to it (frames 05, 09).
  const fins = bin();
  const tall = RIM_TOP + LEDGE - BASE - FOOT;
  for (let u = 10.4; u < LOBE_END - 0.15; u += 0.56) {
    const [nx, nz] = outward(u);
    const [x, , z] = rimAt(u, LIP + 0.08, 0);
    for (const s of [1, -1]) block(fins, [s * x, BASE + FOOT + tall / 2, z], [[-nz * s, 0, nx], [0, 1, 0], [s * nx, 0, nz]], [0.025, tall / 2, 0.08], ['-w']);
  }
  mesh(g, fins, skins.rim, 'slave1-fins');

  // The round fitting on the back face at the top of the broad end (frame 17): a plate, a dark
  // boss in it and a cross over that.
  const z = zAt(ENGINES.fitting.u);
  const r = ENGINES.fitting.r;
  cyl(g, r, r, 0.08, skins.back, 0, BASE - 0.04, z, 18, false).name = 'slave1-fitting';
  cyl(g, r * 0.66, r * 0.66, 0.16, skins.dark, 0, BASE - 0.08, z, 14, false).name = 'slave1-fitting-boss';
  const cross = bin();
  cube(cross, [0, BASE - 0.17, z], [r * 1.5, 0.05, 0.14], ['+v']);
  cube(cross, [0, BASE - 0.17, z], [0.14, 0.05, r * 1.5], ['+v']);
  mesh(g, cross, skins.grille, 'slave1-fitting-cross');
}

// The back face's machinery (17, 18, 20, 21): raised panels of every size packed over the plate
// clear of the three exhausts and the round fitting, pipes running along its lower half and
// across its top, and plates over the fuselage's underside, all near-black grey-brown.
function clearOfExhausts(x, u, pad) {
  const ax = Math.abs(x);
  const { slot, nozzles, fitting } = ENGINES;
  if (Math.abs(u - slot.u) < slot.wide / 2 + pad && ax < slot.half + slot.wide / 2 + pad) return false;
  if (Math.hypot(ax - nozzles.x, u - nozzles.u) < nozzles.r + pad + 0.2) return false;
  return Math.hypot(x, u - fitting.u) > fitting.r + pad;
}
function onPlate(x, u) {
  const b = body(u);
  return !!b && Math.abs(x) < b.plate - 0.15 && (u < FLOOR_END - 0.2 || Math.abs(x) > CHANNEL + 0.15);
}
const PANELS = 30;                                  // raised panels on the back plate
function buildBackRelief(g, skins) {
  const raised = bin();
  const deep = bin();
  const pipes = bin();
  let placed = 0;
  for (let k = 0; k < 160 && placed < PANELS; k += 1) {
    const long = 0.35 + 1.1 * hash(k, 41);
    const wide = 0.3 + 0.9 * hash(k, 42);
    const u = 0.6 + 15.4 * hash(k, 43);
    const x = (hash(k, 44) * 2 - 1) * 4.6;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * wide) / 2, u + (b * long) / 2]);
    if (!corners.every(([cx, cu]) => onPlate(cx, cu) && clearOfExhausts(cx, cu, 0.12))) continue;
    const drop = 0.03 + 0.06 * hash(k, 45);
    placed += 1;
    cube(hash(k, 46) < 0.6 ? raised : deep, [x, BASE - drop / 2, zAt(u)], [wide, drop, long], ['+v']);
  }
  for (const x of [-2.9, -2.5, -2.1, 2.1, 2.5, 2.9]) {
    let from = null;
    for (let u = 9.6; u <= 16.2; u += 0.1) {
      const ok = onPlate(x, u) && clearOfExhausts(x, u, 0.2);
      if (ok && from === null) from = u;
      if ((!ok || u + 0.1 > 16.2) && from !== null) {
        if (u - from > 0.6) bar(pipes, [x, BASE - 0.09, zAt(from)], [x, BASE - 0.09, zAt(u - 0.1)], 0.055, 4);
        from = null;
      }
    }
  }
  for (const u of [3.3, 3.75]) {
    const half = body(u).plate - 0.3;
    bar(pipes, [-half, BASE - 0.08, zAt(u)], [half, BASE - 0.08, zAt(u)], 0.05, 4);
  }
  // Plates over the fuselage's underside, from the doorway to the tip face.
  const e = 0.05;
  for (let k = 0; k < 8; k += 1) {
    const u = DOOR.u + 0.6 + (TIP_FACE.u[0] - DOOR.u - 1.0) * hash(k, 51);
    if (Math.abs(u - ENGINES.window.u) < 0.6) continue;
    const half = fuselage(u).half - 0.25;
    const wide = 0.3 + 0.7 * hash(k, 52);
    const x = (hash(k, 53) * 2 - 1) * Math.max(0, half - wide / 2);
    const rise = (fuselage(u + e).under - fuselage(u - e).under) / (2 * e);
    const along = new THREE.Vector3(0, -rise, 1).normalize().toArray();
    const down = new THREE.Vector3(0, -1, -rise).normalize().toArray();
    block(hash(k, 54) < 0.5 ? raised : deep, [x, fuselage(u).under - 0.025, zAt(u)], [[1, 0, 0], along, down], [wide / 2, 0.3 + 0.4 * hash(k, 55), 0.025], ['-w']);
  }
  mesh(g, raised, skins.backRaised, 'slave1-back-panels');
  mesh(g, deep, skins.grille, 'slave1-back-machinery');
  mesh(g, pipes, skins.dark, 'slave1-back-pipes');
}

///////////////
// The fuselage: the green slab
///////////////

const ROUND = [25, 50].map((d) => (d * Math.PI) / 180);    // the corner's points, round from the side
const ACROSS = [0.72, 0.58, 0.44, 0.3, 0.15, 0];            // the top's points, out from the middle as a share of the half width
const TUB = 5.15;                                           // the floor of the well under the canopy
const CANOPY_MID = (CANOPY.u[0] + CANOPY.u[1]) / 2;
const CANOPY_LONG = (CANOPY.u[1] - CANOPY.u[0]) / 2;

// Where the fuselage's sides run down into the body, under the body's skin.
const buried = (u, h) => Math.min((bodyTopAt(h * 0.98, u) ?? RIM_TOP) - 0.45, fuselage(u).top - 1.2);
// The fuselage's section at u with its underside at `b`: its half width, its top, how high its
// straight side runs (yc) and how far its rounded top stands over that (hu), and the chamfer of
// its underside's edge (c).
function section(f, b) {
  const tall = Math.max(0, f.top - b);
  const hu = Math.min(0.95, 0.45 * tall);
  return { h: f.half, t: f.top, b, hu, c: Math.min(0.16, 0.12 * tall), yc: f.top - hu };
}
const sectionAt = (u) => {
  const f = fuselage(u);
  return section(f, f.under ?? buried(u, f.half));
};
// The top of the fuselage at (x, u), over its rounded section.
function topAt(x, u) {
  const s = sectionAt(u);
  return s.yc + s.hu * Math.max(0, 1 - (Math.abs(x) / s.h) ** SQUARE) ** (1 / SQUARE);
}
// How far a point (x, u) is into the canopy, grown by `grow`: under 1 inside its outline.
const canopyReach = (x, u, grow = 0) => Math.hypot((u - CANOPY_MID) / (CANOPY_LONG + grow), x / (CANOPY.half + grow));

// The upper part of a section, to port: up the side from the middle of its height, round the
// corner and over the top to the middle.
function upper(s, z) {
  const p = 2 / SQUARE;
  return [
    [s.h, s.yc, z],
    ...ROUND.map((a) => [s.h * Math.cos(a) ** p, s.yc + s.hu * Math.sin(a) ** p, z]),
    ...ACROSS.map((k) => [s.h * k, s.yc + s.hu * Math.max(0, 1 - k ** SQUARE) ** (1 / SQUARE), z]),
  ];
}

// Forward of the doorway: open below, its sides running down into the body, the canopy's well
// pressed into its top.
function forwardRing(u) {
  const s = sectionAt(u);
  const z = zAt(u);
  const points = [[s.h, s.b, z], ...upper(s, z)];
  return points.map((p, j) => (j > 1 && canopyReach(p[0], u) < 1 ? [p[0], TUB, z] : p));
}
// From the doorway to the tip: closed below by its flat underside, which past TIP_FACE is the
// slanted tip face, the underside's edge crisp.
function aftRing(u) {
  const s = sectionAt(u);
  const z = zAt(u);
  const corner = [s.h - s.c, s.b, z];
  return [[0, s.b, z], corner, null, corner, [s.h, s.b + s.c, z], ...upper(s, z)];
}
// The well under the canopy is dark; the rest takes the paint as it is.
const fuselageShade = (u, j, [x, y]) => (y <= TUB + 1e-6 && canopyReach(x, u) < 1 ? [0.09, 0.09, 0.1] : [1, 1, 1]);

const FORWARD = [
  FUSE_START, FUSE_START + 0.15, FUSE_START + 0.3, FUSE_START + 0.45,
  ...Array.from({ length: 20 }, (_, k) => FUSE_START + 0.6 + k * 0.3),
  9.5, 10.0, 10.6, 11.2, 11.9, DOOR.u,
];
const AFT = [DOOR.u, 13.4, 14.2, 15.0, 15.8, 16.6, 17.4, 18.2, 19.0, 19.7, TIP_FACE.u[0]];
const TIP = [TIP_FACE.u[0], 20.6, 20.9, 21.2, LONG];

// The junction housing where the fuselage leaves the broad end (frame 03): a rounded hood a
// little proud of it, its nose coming down onto the dome's crest, with a collar at its back.
// Each station is [u, how far proud of the fuselage], from FUSE_START.
const HOUSING = [[-0.7, 0], [-0.58, 0], [-0.44, 0], [-0.3, 0], [-0.15, 0], [0, 0.1], [0.2, 0.1], [0.4, 0.07], [0.55, 0.03], [0.6, 0]].map(([u, proud]) => [FUSE_START + u, proud]);
function housingRing(u) {
  const proud = HOUSING.find(([at]) => Math.abs(at - u) < 1e-9)[1];
  const f = fuselage(Math.max(u, FUSE_START));
  const z = zAt(u);
  if (u < FUSE_START) {
    const k = Math.sqrt(Math.max(0, 1 - ((FUSE_START - u) / 0.75) ** 2));
    const crest = body(u).top;
    const s = section({ half: 0.04 + (f.half + 0.14) * k, top: crest + (f.top + 0.12 - crest) * k }, crest - 0.8);
    return [[s.h, s.b, z], ...upper(s, z)];
  }
  const s = section({ half: f.half + proud, top: f.top + proud * 0.85 }, buried(u, f.half));
  return [[s.h, s.b, z], ...upper(s, z)];
}

function buildFuselage(g, skins) {
  const paint = painted(skins.fuselage);
  const size = skins.fuselage.userData.metres;
  for (const geometry of sides(FORWARD, forwardRing, { size, shade: fuselageShade })) skin(g, geometry, paint, 'slave1-fuselage');
  for (const geometry of sides(AFT, aftRing, { size })) skin(g, geometry, skins.fuselage, 'slave1-fuselage-aft');
  for (const geometry of sides(TIP, aftRing, { size })) skin(g, geometry, skins.fuselage, 'slave1-tip');
  for (const geometry of sides(HOUSING.map(([u]) => u), housingRing, { size: skins.band.userData.metres })) skin(g, geometry, skins.band, 'slave1-junction');

  // A panel line down each side under the top's round, from over the broad end to the tip (01).
  const seams = bin();
  for (const s of [1, -1]) {
    for (let k = 0; k < 6; k += 1) {
      const [a, b] = [7.2 + k * 2.15, 7.2 + (k + 1) * 2.15 - 0.08].map((u) => [s * (fuselage(u).half + 0.01), sectionAt(u).yc - 0.22, zAt(u)]);
      bar(seams, a, b, 0.035, 4);
    }
  }
  mesh(g, seams, skins.grille, 'slave1-seams');

  // The tip face (08): two vent slots and a round port set in it.
  const slant = new THREE.Vector3(0, TIP_FACE.y[1] - TIP_FACE.y[0], -(TIP_FACE.u[1] - TIP_FACE.u[0])).normalize();
  const face = [0, slant.z, -slant.y];             // out of the face: down and toward the tip
  const on = (k, x, off) => {
    const u = TIP_FACE.u[0] + (TIP_FACE.u[1] - TIP_FACE.u[0]) * k;
    const y = TIP_FACE.y[0] + (TIP_FACE.y[1] - TIP_FACE.y[0]) * k;
    return [x + face[0] * off, y + face[1] * off, zAt(u) + face[2] * off];
  };
  const tip = bin();
  for (const x of [-0.55, 0.55]) block(tip, on(0.3, x, 0.02), [[1, 0, 0], slant.toArray(), face], [0.32, 0.07, 0.03], ['-w']);
  // Its vents, packed in rows either side of the port and under the slots (08).
  for (const k of [0.12, 0.45, 0.55, 0.65, 0.75]) {
    for (const x of k < 0.3 ? [-0.2, 0.2] : [-0.72, 0.72]) block(tip, on(k, x, 0.015), [[1, 0, 0], slant.toArray(), face], [k < 0.3 ? 0.08 : 0.2, 0.025, 0.02], ['-w']);
  }
  bar(tip, on(0.62, 0, 0), on(0.62, 0, 0.05), 0.24, 12);
  mesh(g, tip, skins.grille, 'slave1-tip-fittings');
  // The ochre stripe round the face's edge (08).
  const stripe = bin();
  const edge = TIP_FACE.u.map((u) => fuselage(u).half - 0.08);
  bar(stripe, on(0.06, -edge[0], 0.02), on(0.06, edge[0], 0.02), 0.045, 4);
  for (const sx of [-1, 1]) bar(stripe, on(0.06, sx * edge[0], 0.02), on(0.9, sx * edge[1], 0.02), 0.045, 4);
  mesh(g, stripe, std(PAINT.ochre, { rough: 0.8, metal: 0.1 }), 'slave1-tip-stripe');
  const port = bin();
  const c = on(0.62, 0, 0.045);
  const round = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2;
    return [c[0] + 0.2 * Math.cos(a), c[1] + 0.2 * Math.sin(a) * slant.y, c[2] + 0.2 * Math.sin(a) * slant.z];
  });
  fan(port, round, face);
  mesh(g, port, skins.dark, 'slave1-tip-port');

  // The small lit window low on the fuselage's back (frame 17), in a dark frame.
  const u = ENGINES.window.u;
  const [wx, wu] = ENGINES.window.half;
  const e = 0.05;
  const rise = (fuselage(u + e).under - fuselage(u - e).under) / (2 * e);
  const along = new THREE.Vector3(0, -rise, 1).normalize().toArray();
  const down = new THREE.Vector3(0, -1, -rise).normalize().toArray();
  const under = fuselage(u).under;
  const surround = bin();
  block(surround, [0, under - 0.02, zAt(u)], [[1, 0, 0], along, down], [wx + 0.08, wu + 0.08, 0.03], ['-w']);
  mesh(g, surround, skins.dark, 'slave1-window-frame');
  const pane = bin();
  block(pane, [0, under - 0.045, zAt(u)], [[1, 0, 0], along, down], [wx, wu, 0.01], ['-w']);
  mesh(g, pane, lit(LAMP.doorway), 'slave1-window');
}

///////////////
// The canopy, and what shows through it
///////////////

const AROUND = 24;                                  // points round the canopy
const GLASS = {
  far: 0.82,                                        // its opacity from flight distance
  close: 0.38,                                      // and close up
  near: [5, 13],                                    // the distances over which it clears, metres
  shine: '#6E68C8',                                 // its highlight
};

function buildCanopy(g, skins) {
  // The bubble: rings out from its middle, standing CANOPY.bulge over the fuselage's top.
  const at = (k, a, grow, over) => {
    const x = (CANOPY.half + grow) * k * Math.sin(a);
    const u = CANOPY_MID + (CANOPY_LONG + grow) * k * Math.cos(a);
    return [x, topAt(x, u) + over, zAt(u)];
  };
  const round = (make) => Array.from({ length: AROUND + 1 }, (_, i) => make((i / AROUND) * Math.PI * 2));
  const bubble = sweep([0, 0.3, 0.55, 0.75, 0.9, 1], (k) => round((a) => {
    const p = at(k, a, 0, 0.06);
    p[1] += CANOPY.bulge * Math.sqrt(Math.max(0, 1 - k * k));
    return p;
  }), { size: 2, flip: true });
  // Dark from any distance, its purple-blue sheen on it (11, 14, 15); clearer only close up, where
  // the seats show through it (26).
  const glass = skins.glass.clone();
  glass.transparent = true;
  glass.opacity = GLASS.far;
  glass.depthWrite = false;
  glass.emissive.set(PAINT.sheen);
  glass.emissiveIntensity = 0.1;
  const pane = skin(g, bubble, glass, 'slave1-canopy');
  pane.castShadow = false;
  pane.userData.outside = 'window';
  const eye = new THREE.Vector3();
  const mid = new THREE.Vector3();
  pane.onBeforeRender = (renderer, scene, camera) => {
    camera.getWorldPosition(eye);
    mid.copy(bubble.boundingSphere.center).applyMatrix4(pane.matrixWorld);
    const k = Math.min(1, Math.max(0, (eye.distanceTo(mid) - GLASS.near[0]) / (GLASS.near[1] - GLASS.near[0])));
    glass.opacity = GLASS.close + (GLASS.far - GLASS.close) * k * k * (3 - 2 * k);
  };

  // The long highlight down one flank of the bubble, purple-blue (11, 14).
  const streak = sweep([0.5, 0.6, 0.7], (k) => Array.from({ length: 8 }, (_, i) => {
    const p = at(k, 0.75 + i * 0.18, 0, 0.08);
    p[1] += CANOPY.bulge * Math.sqrt(Math.max(0, 1 - k * k));
    return p;
  }), { size: 2, flip: true });
  const shine = new THREE.MeshBasicMaterial({ color: GLASS.shine, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  skin(g, streak, shine, 'slave1-canopy-shine').castShadow = false;

  // The green band round it, raised a little at its inner edge (16), and under its inner edge a
  // collar down into the well, so the well's edge shows as one smooth line.
  const band = sweep([0, 1], (t) => round((a) => (t ? at(1, a, CANOPY.band, 0.02) : at(1, a, 0, 0.09))), { size: skins.band.userData.metres, flip: true });
  skin(g, band, skins.band, 'slave1-canopy-band');
  const collar = sweep([0, 1], (t) => round((a) => {
    const p = at(1, a, 0, 0.09);
    if (t) p[1] = TUB + 0.02;
    return p;
  }), { size: 2 });
  const wall = skins.dark.clone();
  wall.side = THREE.DoubleSide;
  skin(g, collar, wall, 'slave1-canopy-collar');

  // The sill across the bubble's lower end in flight, low under the glass, and the two struts
  // from it up the bubble's sides (16, 26).
  const frame = bin();
  const su = CANOPY_MID + CANOPY_LONG * 0.72;
  const sy = topAt(0, su);
  cube(frame, [0, sy + 0.07, zAt(su)], [CANOPY.half * 1.5, 0.14, 0.22]);
  for (const x of [-1, 1]) bar(frame, [x * CANOPY.half * 0.72, sy + 0.12, zAt(su)], [x * CANOPY.half * 0.62, topAt(0, CANOPY_MID) + 0.2, zAt(CANOPY_MID + 0.4)], 0.05, 6);
  mesh(g, frame, skins.dark, 'slave1-canopy-sill');

  // The seats lying back under it and the red display beside them, as the landed ship shows
  // them through the canopy (frame 31): the room's seats where the hull carries them, turned
  // with it from standing to lying.
  const { quaternion, position } = standing(1);
  const lying = new THREE.Group();
  lying.quaternion.copy(quaternion).invert();
  lying.position.copy(position).applyQuaternion(lying.quaternion).negate();
  lying.name = 'slave1-seats-lying';
  g.add(lying);
  const inside = surfaces();
  const seats = bin();
  const posts = bin();
  const sleeves = bin();
  for (const [x, y, z] of [LAYOUT.pilot, LAYOUT.second]) {
    bar(posts, [x, y, z], [x, y + 0.45, z], 0.07, 6);
    cube(seats, [x, y + 0.52, z + 0.02], [0.56, 0.12, 0.5]);
    cube(seats, [x, y + 0.98, z - 0.25], [0.56, 0.84, 0.12]);
    for (const side of [-1, 1]) {
      bar(posts, [x + side * 0.31, y + 0.45, z - 0.3], [x + side * 0.31, y + 1.5, z - 0.3], 0.03, 5);
      bar(sleeves, [x + side * 0.31, y + 0.62, z - 0.3], [x + side * 0.31, y + 1.0, z - 0.3], 0.048, 6);
    }
    const disc = cyl(lying, 0.26, 0.26, 0.08, inside.seat, x, y + 1.5, z - 0.3, 12, false);
    disc.rotation.x = Math.PI / 2;
  }
  mesh(lying, seats, inside.seat, 'slave1-seats');
  mesh(lying, posts, inside.steel, 'slave1-seat-posts');
  mesh(lying, sleeves, inside.sleeve, 'slave1-seat-sleeves');
  // The console overhead of them, its round red instruments toward the seats, and the tall red
  // display on the starboard wall in its frame (26, 31).
  const desk = bin();
  const bezel = bin();
  const red = bin();
  const { z: [c0, c1], half, top } = LAYOUT.console;
  cube(desk, [0, top - 0.12, (c0 + c1) / 2], [half * 1.6, 0.24, c1 - c0 - 0.3]);
  for (let k = 0; k < 5; k += 1) bar(red, [-0.7 + k * 0.35, top - 0.12, c0 + 0.13], [-0.7 + k * 0.35, top - 0.12, c0 + 0.11], 0.08, 10);
  const { x: dx, z: dz, y: [y0, y1] } = LAYOUT.display;
  cube(bezel, [dx - 0.02, (y0 + y1) / 2, dz], [0.06, y1 - y0 + 0.12, 0.5]);
  cube(red, [dx + 0.02, (y0 + y1) / 2, dz], [0.02, y1 - y0, 0.38], ['-u']);
  mesh(lying, desk, inside.panel, 'slave1-console-lying');
  mesh(lying, bezel, inside.bezel, 'slave1-display-frame');
  mesh(lying, red, lit(LAMP.display), 'slave1-display-lying');
}

///////////////
// The doorway, the hatch, and the plates over the skin
///////////////

function buildDoorway(g, skins) {
  // The face where the fuselage's underside meets the body, cut by the doorway: from the
  // channel's floor and the lobes' tops up to the lintel, the fuselage's underside.
  const f = fuselage(DOOR.u);
  const lintel = f.under;
  const floor = channelFloor(DOOR.u);
  const curve = (from, to) => Array.from({ length: 5 }, (_, k) => {
    const x = from + ((to - from) * k) / 4;
    return [x, bodyTopAt(x, DOOR.u)];
  });
  const outline = [
    [-f.half, lintel], ...curve(-f.half, -CHANNEL), [-CHANNEL, floor], [CHANNEL, floor], ...curve(CHANNEL, f.half), [f.half, lintel],
    [DOOR.half, lintel], [DOOR.half, DOOR.sill], [-DOOR.half, DOOR.sill], [-DOOR.half, lintel],
  ];
  const face = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  const uvs = face.attributes.uv;
  const size = skins.back.userData.metres;
  for (let i = 0; i < uvs.count; i += 1) uvs.setXY(i, uvs.getX(i) / size, uvs.getY(i) / size);
  face.rotateY(Math.PI);
  face.translate(0, 0, DOOR.z);
  skin(g, face, skins.back, 'slave1-doorway-face');

  // Its frame, dark and proud of the face, with lamp strips down both jambs and under the
  // lintel (04-06).
  const surround = bin();
  const lamps = bin();
  const tall = lintel - DOOR.sill;
  for (const s of [-1, 1]) {
    cube(surround, [s * (DOOR.half + 0.13), DOOR.sill + tall / 2, DOOR.z - 0.03], [0.22, tall - 0.06, 0.06], ['+w']);
    cube(lamps, [s * (DOOR.half + 0.025), DOOR.sill + tall / 2, DOOR.z - 0.04], [0.05, tall - 0.12, 0.08], ['+w']);
  }
  cube(lamps, [0, lintel - 0.01, DOOR.z - 0.07], [DOOR.half * 2, 0.02, 0.1], ['+v']);
  mesh(g, surround, skins.dark, 'slave1-doorway-frame');
  mesh(g, lamps, lit(LAMP.doorway), 'slave1-doorway-lamps');
}

// The flank hatch on the starboard side over the bay of seismic charges (09, 10), shut on the
// berth as every landed frame shows it: its door flush in a dark seam.
const HATCH = { u: [15.9, 17.0], y: [5.0, 5.8] };

function buildHatch(g, skins) {
  const mid = (HATCH.u[0] + HATCH.u[1]) / 2;
  const long = HATCH.u[1] - HATCH.u[0];
  const high = HATCH.y[1] - HATCH.y[0];
  const ym = (HATCH.y[0] + HATCH.y[1]) / 2;
  const e = 0.05;
  const taper = (fuselage(mid + e).half - fuselage(mid - e).half) / (2 * e);
  const along = new THREE.Vector3(taper, 0, 1).normalize().toArray();
  const out = new THREE.Vector3(-1, 0, taper).normalize().toArray();
  const x = -fuselage(mid).half;
  const at = (off) => [x + out[0] * off, ym, zAt(mid) + out[2] * off];
  const seam = bin();
  block(seam, at(0.01), [along, [0, 1, 0], out], [long / 2 + 0.03, high / 2 + 0.03, 0.01], ['-w']);
  mesh(g, seam, skins.dark, 'slave1-hatch-seam');
  const door = bin();
  block(door, at(0.025), [along, [0, 1, 0], out], [long / 2, high / 2, 0.012], ['-w']);
  mesh(g, door, skins.fuselage, 'slave1-hatch-door');
}

// Plates over the fuselage, of every size and nowhere in rows: a shade darker or the same green,
// proud of the skin (01, 11, 12).
function buildPlates(g, skins) {
  const darker = bin();
  const same = bin();
  const e = 0.05;
  for (let k = 0; k < 44; k += 2) {
    const long = 0.7 + 1.6 * hash(k, 3);
    const wide = 0.4 + 0.8 * hash(k, 4);
    const u = FUSE_START + 1 + long / 2 + (19.6 - FUSE_START - 1 - long) * hash(k, 5);
    const s = hash(k, 1) < 0.5 ? 1 : -1;
    const into = hash(k, 8) < 0.55 ? darker : same;
    const f = fuselage(u);
    if (hash(k, 2) < 0.3) {
      // On the top, clear of the canopy.
      const x = s * (0.15 + (f.half - 0.45 - wide / 2) * hash(k, 6));
      if (canopyReach(x, u, CANOPY.band + Math.max(long, wide) / 2 + 0.1) < 1) continue;
      const rise = (topAt(x, u + e) - topAt(x, u - e)) / (2 * e);
      const along = new THREE.Vector3(0, -rise, 1).normalize().toArray();
      const up = new THREE.Vector3(0, 1, rise).normalize().toArray();
      block(into, [x, topAt(x, u) + 0.015, zAt(u)], [[1, 0, 0], along, up], [wide / 2, long / 2, 0.025], ['-w']);
    } else {
      // On a side, between the body (or the underside) and the top's round.
      const sec = sectionAt(u);
      const low = (f.under === null ? bodyTopAt(f.half, u) ?? RIM_TOP : f.under + sec.c) + 0.15;
      const room = sec.yc - 0.32 - low;
      if (room < wide) continue;
      if (s < 0 && u + long / 2 > HATCH.u[0] - 0.2 && u - long / 2 < HATCH.u[1] + 0.2) continue;
      const y = low + wide / 2 + (room - wide) * hash(k, 7);
      const taper = (fuselage(u + e).half - fuselage(u - e).half) / (2 * e);
      const along = new THREE.Vector3(-s * taper, 0, 1).normalize().toArray();
      const out = new THREE.Vector3(s, 0, taper).normalize().toArray();
      block(into, [s * (f.half + 0.012), y, zAt(u)], [along, [0, 1, 0], out], [long / 2, wide / 2, 0.025], ['-w']);
    }
  }
  mesh(g, darker, skins.band, 'slave1-plates');
  mesh(g, same, skins.fuselage, 'slave1-plates-worn');
}

///////////////
// The hull
///////////////

// Build the skin into `g`. What moves is gear.js's; nothing here moves.
// The livery as the frames show it, duller than the shared tile: chips close in tone to the coat
// they wear through, so the skin reads as weathered plate and not as camouflage (01, 02, 11).
function liveryOf(shared) {
  const coat = (o, rough = 0.85, metal = 0.05) => {
    const material = std('#FFFFFF', { rough, metal, flat: false });
    material.map = wornPaint(o);
    material.userData.metres = o.size;
    return material;
  };
  // The back face: near-black grey-brown and untiled, its soot in its points and its relief
  // in the machinery over it (17, 18).
  const plain = (colour) => {
    const material = std(colour, { rough: 0.9, metal: 0.1, flat: false });
    material.userData.metres = 4;
    return material;
  };
  return {
    ...shared,
    fuselage: coat({ base: '#566048', panel: '#4A5440', chips: ['#7A7D70', '#A4A292'], stain: 'rgba(48, 42, 28, 0.9)', streaks: 1.5, patches: 4, seed: 3, size: 8 }),
    band: coat({ base: '#4E5C44', panel: '#44503B', chips: ['#6E7264'], patches: 2, seed: 5, size: 4 }),
    body: coat({ base: '#4E2018', panel: '#3E1710', chips: ['#8A877E', '#B3AE9E'], stain: 'rgba(138, 104, 46, 0.95)', patches: 5, seed: 7, size: 8 }),
    rim: coat({ base: PAINT.oxblood, panel: '#34120C', chips: ['#5A3A30'], patches: 2, seed: 9, size: 4 }, 0.8, 0.15),
    back: plain(PAINT.back),
    backRaised: plain('#3A342D'),
  };
}

export function build(g) {
  const skins = liveryOf(hullSkins());
  buildBody(g, skins);
  buildBackRelief(g, skins);
  buildFuselage(g, skins);
  buildCanopy(g, skins);
  buildDoorway(g, skins);
  buildHatch(g, skins);
  buildPlates(g, skins);
  return {};
}
