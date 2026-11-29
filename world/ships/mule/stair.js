// The Mule's way in (area well): the crew stair in the cab's belly, the shaft it climbs, and the
// landing at its top.
//
// The stair is an airstair that is also the hatch's door: folded, it lies flat in a recess in the
// cab's belly, its underside skin flush with the belly and stencilled. Opened, it cracks down on
// its latches with a puff from the seal, swings down forward on its hinge across the hatch's aft
// edge until its foot pad meets the deck, its handrails rise from beside the stringers and the
// foot pad unfolds; the treads stay level all the way, pivoting on the stringers. Nine open
// treads of tread plate with black-and-yellow nosings, two deep stringers, a gas strut either
// side at the hinge, STEP on the pad. Over the hatch the stair rises inside a shaft walled up to
// the cab's ceiling, its walls lined with orange-lit stowage cubbies and lit from above; the
// owner climbs it facing aft, steps off the top tread onto the landing at the back of the cab and
// turns round. The landing's edge at the hatch is black and yellow; grab bars stand at the shaft's
// aft corners; the hatch lever is on the port one.
//
// The stair and the shaft are built twice from one builder: once on the hull, where the owner
// climbs it from the deck, and once in the room, where it is seen from the landing; both move
// together (doors). Everything is in the hull's own coordinates (plan.js).
import { THREE, std, box, cyl, glow, sign, text, canvasTex } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { WELL, DOORS, STAIR, HATCH, SHAFT, FLOOR, CAB, TIMING, CEILING, LIP } from './plan.js';
import { PAL, STENCIL, mats, lit, tube, hazard, stencil, decal, lamp, bake } from './kit.js';

export const AREAS = [WELL];
export const DOORWAYS = DOORS.stair;

///////////////
// Measurements
///////////////

const [, HY, HZ] = STAIR.hinge;
const DOWN = STAIR.down;                            // the stair's slope once down
const LEN = (HY - 0.02 - 0.3 * Math.cos(DOWN)) / Math.sin(DOWN);  // the stringers' length: their lower corner clears the deck
const CRACK = 0.05;                                 // how far the latches let it drop before it swings
const RAIL = 0.92;                                  // the handrails' height over the nosings

// A point given where it is once the stair is down, in the hull, as a point of the stair's own
// frame (the hinge at its origin, the stringers along +z).
function local(y, z) {
  const dy = y - HY;
  const dz = z - HZ;
  const c = Math.cos(DOWN);
  const s = Math.sin(DOWN);
  return [dy * c + dz * s, -dy * s + dz * c];
}

// One shared stripe texture for the nosings, laid on each tread's front edge.
function nosingMaterial() {
  const map = canvasTex(256, 16, (pen, w, h) => {
    pen.fillStyle = PAL.hazard;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = PAL.hazardInk;
    for (let x = -h; x < w + h; x += h * 2) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h, h);
      pen.lineTo(x + 2 * h, 0);
      pen.lineTo(x + h, 0);
      pen.closePath();
      pen.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
}

///////////////
// The stair
///////////////

// The stair, folded, hung on its hinge in `parent`. `k` holds its materials: tread, steel, dark,
// skin, rubber. Returns what pose() moves.
function buildStair(parent, k) {
  const pivot = new THREE.Group();
  pivot.position.set(0, HY, HZ);
  pivot.name = 'mule-stair';
  parent.add(pivot);
  const nosing = nosingMaterial();
  // The stringers, deep channels either side, and the skin under them: the belly's own panel.
  for (const sx of [-STAIR.rail, STAIR.rail]) {
    box(pivot, 0.06, 0.3, LEN, k.steel, sx, -0.15, LEN / 2, false);
    box(pivot, 0.1, 0.03, LEN, k.dark, sx, -0.015, LEN / 2, false);
  }
  box(pivot, HATCH.half * 2, 0.03, LEN, k.skin, 0, -0.33, LEN / 2, false);
  stencil(pivot, 'CREW STAIR\nSTAND CLEAR', 0.09, { color: PAL.stencil, at: { x: 0, y: -0.35, z: LEN * 0.6, rx: Math.PI / 2, rz: Math.PI / 2 } });
  // The treads, each on its own pivot so it stays level as the stair swings.
  const treads = [];
  for (let n = 1; n < STAIR.risers; n += 1) {
    const [ly, lz] = local(n * STAIR.rise - 0.02, HZ + (STAIR.risers - 0.5 - n) * STAIR.going);
    const tread = new THREE.Group();
    tread.position.set(0, ly, lz);
    pivot.add(tread);
    // The plate runs back under the tread above, and the nosing out to a hair short of the nosing
    // line (on the line itself the plan's floor is already the tread below), so no crack opens between
    // treads where the plan's floor changes height. The nosing stands 2 mm proud of the plate above
    // and below and 5 mm in front, so its stripes show from the deck as from the landing.
    box(tread, STAIR.half * 2, 0.04, STAIR.going + 0.015, k.tread, 0, 0, -0.0125, false);
    box(tread, STAIR.half * 2, 0.044, 0.05, nosing, 0, 0, STAIR.going / 2 - 0.0251, false);
    box(tread, 0.03, 0.08, STAIR.going - 0.01, k.steel, -STAIR.half - 0.02, -0.02, 0, false);
    box(tread, 0.03, 0.08, STAIR.going - 0.01, k.steel, STAIR.half + 0.02, -0.02, 0, false);
    treads.push(tread);
  }
  // The handrails, folded flat outward along the stringers until the stair is down. Their posts
  // stand upright once it is.
  const rails = [];
  const post = [Math.cos(DOWN), -Math.sin(DOWN)];   // the upright, in the stair's frame
  for (const side of [-1, 1]) {
    const rail = new THREE.Group();
    rail.position.set(side * STAIR.rail, 0, 0);
    pivot.add(rail);
    const tops = [];
    for (const lz of [0.35, 1.3, 2.3, LEN - 0.1]) {
      const top = [0, post[0] * RAIL, lz + post[1] * RAIL];
      tube(rail, [0, 0, lz], top, 0.022, k.steel, 8);
      tops.push(top);
    }
    for (let i = 0; i < tops.length - 1; i += 1) tube(rail, tops[i], tops[i + 1], 0.024, k.steel, 8);
    const mid = tops.map(([x, y, z]) => [x, y * 0.5, z - post[1] * RAIL * 0.5]);
    tube(rail, mid[0], mid[mid.length - 1], 0.016, k.steel, 6);
    rails.push({ rail, side });
  }
  // The foot pad, hinged at the stringers' foot: rubber on a steel plate, STEP on it.
  const pad = new THREE.Group();
  const [py, pz] = local(0.0355, STAIR.foot - 0.05);                // a plate no thicker than the feet may step on: its top within 5 cm of the deck
  pad.position.set(0, py, pz);
  pivot.add(pad);
  box(pad, 1.0, 0.025, 0.4, k.steel, 0, 0, 0, false);
  box(pad, 0.96, 0.02, 0.36, k.rubber, 0, -0.0225, 0, false);
  stencil(pad, 'STEP', 0.08, { color: PAL.hazard, at: { x: 0, y: 0.0145, z: 0, rx: -Math.PI / 2 } });
  // The gas struts from the belly to the stringers, one each side, set each frame.
  const struts = [-1, 1].map((side) => ({
    from: new THREE.Vector3(side * 0.42, HY - 0.12, HZ - 0.25),
    at: [side * 0.42, -0.18, 0.62],
    body: tube(parent, [0, 0, 0], [0, 1, 0], 0.035, k.steel, 8),
    rod: tube(parent, [0, 0, 0], [0, 1, 0], 0.018, k.dark, 6),
  }));
  return { pivot, treads, rails, pad, struts };
}

const UP = new THREE.Vector3(0, 1, 0);
const A = new THREE.Vector3();
const B = new THREE.Vector3();

// Set a tube made 1 m long along +y to run from a to b.
function stretch(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, a.distanceTo(b), 1);
  mesh.quaternion.setFromUnitVectors(UP, B.copy(b).sub(a).normalize());
}

// The stair at `ajar` (0 folded, 1 down).
function pose(s, ajar) {
  if (!s) return;
  const crack = between(ajar, ...TIMING.crack);
  const swing = between(ajar, ...TIMING.swing);
  const angle = DOWN * swing;
  s.pivot.position.y = HY - CRACK * crack * (1 - swing);
  s.pivot.rotation.x = angle;
  for (const tread of s.treads) tread.rotation.x = -angle;
  const rise = between(ajar, ...TIMING.rails);
  for (const { rail, side } of s.rails) rail.rotation.z = -side * (Math.PI / 2) * (1 - rise);
  s.pad.rotation.x = -angle + (1 - between(ajar, ...TIMING.pad)) * 1.3;
  s.pivot.updateMatrix();
  for (const strut of s.struts) {
    A.set(...strut.at).applyMatrix4(s.pivot.matrix);
    const mid = B.copy(strut.from).lerp(A, 0.55).clone();
    stretch(strut.body, strut.from, mid);
    stretch(strut.rod, mid, A.clone());
  }
}

///////////////
// The shaft
///////////////

// The shaft round the stair over the hatch, from the belly up to the cab's ceiling: its two side
// walls and its forward wall, cream inside, the stowage cubbies on the port wall lit orange from
// within, the first-aid box, vests and torch on the starboard wall, the breaker panel, placard and
// emergency lamp on the forward wall, a lamp in the lid. `k` holds the materials of the build it is
// in: the hull's or the room's.
function buildShaft(parent, k) {
  const z0 = SHAFT.z0;
  const z1 = SHAFT.z1;
  const y0 = CAB.belly;
  const y1 = SHAFT.top;
  const h = y1 - y0;
  for (const side of [-1, 1]) box(parent, 0.05, h, z1 - z0, k.wall, side * (SHAFT.half + 0.025), y0 + h / 2, (z0 + z1) / 2, false);
  box(parent, SHAFT.half * 2 + 0.1, h, 0.05, k.wall, 0, y0 + h / 2, z1 + 0.025, false);
  box(parent, SHAFT.half * 2 + 0.1, 0.05, z1 - z0 + 0.05, k.wall, 0, y1 + 0.025, (z0 + z1) / 2, false);
  // The cubbies: a lattice of square pigeonholes on the port wall, lit orange from inside.
  const cols = 4;
  const rows = 3;
  const cw = (z1 - z0 - 0.2) / cols;
  const ch = 0.22;
  const top = FLOOR.cab + 1.55;
  const face = SHAFT.half - 0.005;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const z = z0 + 0.1 + (c + 0.5) * cw;
      const y = top - (r + 0.5) * ch;
      box(parent, 0.02, ch - 0.04, cw - 0.04, k.cubby, face - 0.01, y, z, false);
    }
  }
  for (let r = 0; r <= rows; r += 1) box(parent, 0.14, 0.025, z1 - z0 - 0.2, k.dark, face - 0.07, top - r * ch, (z0 + z1) / 2, false);
  for (let c = 0; c <= cols; c += 1) box(parent, 0.14, rows * ch, 0.025, k.dark, face - 0.07, top - (rows * ch) / 2, z0 + 0.1 + c * cw, false);
  // The starboard wall, facing the cubbies: a first-aid box, two hi-vis vests on a hook rail and a
  // torch in its clip, as a crew hatch keeps them to hand (15).
  const wall = -SHAFT.half + 0.005;
  box(parent, 0.1, 0.22, 0.3, std('#E9E6DE', { rough: 0.6 }), wall + 0.05, FLOOR.cab + 1.25, z0 + 0.35, false);
  for (const [h, d] of [[0.14, 0.04], [0.04, 0.14]]) box(parent, 0.01, h, d, std(PAL.danger, { rough: 0.6 }), wall + 0.105, FLOOR.cab + 1.25, z0 + 0.35, false);
  box(parent, 0.03, 0.03, 0.6, k.dark, wall + 0.015, FLOOR.cab + 1.62, z0 + 0.95, false);
  const vest = std('#F06A12', { rough: 0.9 });
  const tape = std('#D9DCD6', { rough: 0.5, metal: 0.3 });
  for (const dz of [0.78, 1.1]) {
    box(parent, 0.06, 0.5, 0.26, vest, wall + 0.045, FLOOR.cab + 1.33, z0 + dz, false);
    box(parent, 0.065, 0.035, 0.265, tape, wall + 0.045, FLOOR.cab + 1.2, z0 + dz, false);
    box(parent, 0.065, 0.035, 0.265, tape, wall + 0.045, FLOOR.cab + 1.32, z0 + dz, false);
  }
  cyl(parent, 0.025, 0.03, 0.2, k.dark, wall + 0.04, FLOOR.cab + 0.85, z0 + 1.15, 8, false);
  box(parent, 0.02, 0.05, 0.08, k.steel, wall + 0.01, FLOOR.cab + 0.85, z0 + 1.15, false);
  // The forward wall's inside, which the landing faces through the doorway: the stair's breaker
  // panel, its yellow placard and the red emergency lamp over them.
  const fore = z1 - 0.004;
  sign(parent, 0.52, 0.42, breakers, { x: 0, y: FLOOR.cab + 1.62, z: fore, ry: Math.PI, ppm: 420 });
  stencil(parent, 'CREW STAIR\nLOWER: LEVER DOWN, LAMP GREEN\nONE ON THE STAIR AT A TIME', 0.04, { color: PAL.hazardInk, ground: PAL.hazard, at: { x: 0, y: FLOOR.cab + 1.18, z: fore, ry: Math.PI } });
  box(parent, 0.13, 0.05, 0.02, k.red, 0, y1 - 0.22, fore - 0.01, false);
  // The black and yellow round the opening at the belly, and a STEP mark at the top tread's edge.
  hazard(parent, SHAFT.half * 2, 0.06, { x: 0, y: y0 + 0.2, z: z1 - 0.005, ry: Math.PI });
  for (const side of [-1, 1]) hazard(parent, z1 - z0, 0.06, { x: side * (SHAFT.half - 0.002), y: y0 + 0.2, z: (z0 + z1) / 2, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
  return lamp(parent, [0, y1 - 0.04, (z0 + z1) / 2], { face: 'down', size: 0.2, color: PAL.glow, guard: true, halo: 0.5, opacity: 0.35 });
}

// The shaft's breaker panel: the stair's and the hatch's circuit breakers in rows, one tripped.
function breakers(pen, w, h) {
  pen.fillStyle = '#3A4046';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#15181B';
  pen.lineWidth = w * 0.014;
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - pen.lineWidth * 2, h - pen.lineWidth * 2);
  text(pen, 'STAIR / HATCH  C/B', w / 2, h * 0.11, { font: `700 ${Math.round(h * 0.08)}px ${STENCIL}`, color: PAL.ink, align: 'center', base: 'middle' });
  const names = ['ACT', 'LATCH', 'RAIL', 'PAD', 'LAMP', 'SEAL'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const x = w * (0.12 + c * 0.152);
      const y = h * (0.33 + r * 0.24);
      pen.fillStyle = '#0C0D0F';
      pen.beginPath();
      pen.arc(x, y, h * 0.052, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = r === 1 && c === 4 ? '#E8E4DA' : '#BDB8AA';
      pen.fillRect(x - h * 0.014, y - (r === 1 && c === 4 ? h * 0.075 : h * 0.035), h * 0.028, h * 0.05);
      text(pen, `${names[c]} ${r + 1}`, x, y + h * 0.085, { font: `600 ${Math.round(h * 0.04)}px ${STENCIL}`, color: PAL.ink, align: 'center', base: 'middle' });
    }
  }
}

// What only the room has of the shaft: panel seams and rivets on the walls' outer faces, which the
// aisles pass, and NO STOWAGE ON HATCH to starboard.
function dressShaft(parent) {
  for (const side of [-1, 1]) {
    const x = side * (SHAFT.half + 0.052);
    decal(parent, SHAFT.z1 - SHAFT.z0 - 0.1, SHAFT.top - FLOOR.cab - 0.1, { seed: side > 0 ? 11 : 12, seams: [0.45, 0.7], rivets: true, scuffs: true }, { x, y: (FLOOR.cab + SHAFT.top) / 2, z: (SHAFT.z0 + SHAFT.z1) / 2, ry: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  stencil(parent, 'NO STOWAGE\nON HATCH', 0.045, { color: PAL.stencil, at: { x: -(SHAFT.half + 0.056), y: FLOOR.cab + 1.5, z: (SHAFT.z0 + SHAFT.z1) / 2, ry: -Math.PI / 2 } });
}

///////////////
// On the hull
///////////////

// The stair, the shaft and the coaming round the hatch, on the hull. Returns { stair, well }.
export function hull(g, hm) {
  const k = {
    tread: std(PAL.floor, { rough: 0.7, metal: 0.4 }),
    steel: hm.steel,
    dark: hm.dark,
    skin: hm.paint,
    rubber: hm.rubber,
    // The shaft's walls on the hull have no lamp of their own to light them (the hull has no point
    // lights), so they carry the warm light of the lamp in the lid as a glow of their own.
    wall: new THREE.MeshStandardMaterial({ color: PAL.wall, roughness: 0.8, emissive: new THREE.Color('#5E5442') }),
    cubby: lit('#E07A1E'),
    red: lit(PAL.red),
  };
  const stair = buildStair(g, k);
  const fixed = new THREE.Group();
  g.add(fixed);
  const shaftLamp = buildShaft(fixed, k);
  // The coaming round the opening in the belly: a lip a hand deep, black and yellow underneath.
  const lip = 0.05;
  const len = HATCH.z1 - HATCH.z0;
  for (const side of [-1, 1]) box(fixed, lip, 0.08, len, hm.dark, side * (HATCH.half + lip / 2), CAB.belly - 0.04, (HATCH.z0 + HATCH.z1) / 2, false);
  box(fixed, HATCH.half * 2 + lip * 2, 0.08, lip, hm.dark, 0, CAB.belly - 0.04, HATCH.z0 - lip / 2, false);
  hazard(fixed, HATCH.half * 2 + lip * 2, 0.05, { x: 0, y: CAB.belly - 0.081, z: HATCH.z0 - lip / 2, rx: Math.PI / 2 });
  for (const side of [-1, 1]) hazard(fixed, 0.05, len, { x: side * (HATCH.half + lip / 2), y: CAB.belly - 0.081, z: (HATCH.z0 + HATCH.z1) / 2, rx: Math.PI / 2 });
  decal(fixed, HATCH.half * 2 + 0.4, 0.5, { seed: 7, scuffs: true, chips: 6 }, { x: 0, y: CAB.belly - 0.085, z: HATCH.z0 - 0.3, rx: Math.PI / 2 });
  bake(fixed);
  // The light down through the open hatch onto the stair and the deck.
  const spill = glow(g, PAL.glow, 2.6, 0, CAB.belly - 0.3, (HATCH.z0 + HATCH.z1) / 2, 0);
  const puff = glow(g, '#E8ECF0', 1.6, 0, CAB.belly - 0.1, (HATCH.z0 + HATCH.z1) / 2 + 0.4, 0);
  pose(stair, 0);
  return { stair, well: { spill, puff, lamp: shaftLamp } };
}

///////////////
// In the room
///////////////

export function build({ zones }) {
  const zone = zones.cab;
  const m = mats();
  const k = { tread: m.floor, steel: m.steel, dark: m.trim, skin: std(PAL.paint, { rough: 0.72 }), rubber: m.rubber, wall: m.wall, cubby: lit('#E07A1E'), red: m.red };
  const flight = buildStair(zone, k);
  const fixed = new THREE.Group();
  zone.add(fixed);
  buildShaft(fixed, k);
  dressShaft(fixed);
  // The landing: tread plate from the cab's aft wall to the hatch's edge, black and yellow there.
  const z0 = CAB.aft;
  const z1 = HATCH.z0;
  const half = CAB.half - CAB.wall;
  box(fixed, half * 2, 0.08, z1 - z0 + LIP, m.floor, 0, FLOOR.cab - 0.04, (z0 + z1 + LIP) / 2, false);
  box(fixed, SHAFT.half * 2, FLOOR.cab - CAB.belly, 0.04, m.trim, 0, (FLOOR.cab + CAB.belly) / 2, z1 - 0.02, false);
  hazard(fixed, SHAFT.half * 2 + 0.1, 0.12, { x: 0, y: FLOOR.cab + 0.002, z: z1 - 0.07, rx: -Math.PI / 2 });
  // Grab bars up the shaft's aft corners, to pull up by.
  for (const side of [-1, 1]) {
    tube(fixed, [side * (SHAFT.half - 0.06), FLOOR.cab + 0.15, z1 + 0.06], [side * (SHAFT.half - 0.06), FLOOR.cab + 1.75, z1 + 0.06], 0.02, m.steel, 8);
    box(fixed, 0.1, 1.9, 0.08, m.trim, side * (SHAFT.half + 0.05), FLOOR.cab + 0.95, z1 - 0.04, false);
  }
  stencil(fixed, 'MIND THE HATCH', 0.06, { color: PAL.stencil, at: { x: 0, y: FLOOR.cab + 1.95, z: z1 - 0.06, ry: Math.PI } });
  // The hatch lever: a box on the port corner post with its handle and a lamp, red while shut.
  const lever = new THREE.Group();
  lever.position.set(SHAFT.half + 0.12, FLOOR.cab + 1.15, z1 - 0.12);
  lever.name = 'mule-hatch-lever';
  zone.add(lever);
  box(lever, 0.16, 0.26, 0.1, m.console, 0, 0, 0, false);
  const handle = new THREE.Group();
  handle.position.set(0, 0.05, -0.06);
  lever.add(handle);
  box(handle, 0.03, 0.18, 0.03, m.danger, 0, -0.09, 0, false);
  box(handle, 0.08, 0.035, 0.035, m.ink, 0, -0.18, 0, false);
  const status = box(lever, 0.04, 0.04, 0.02, lit(PAL.red), 0.04, 0.1, -0.055, false);
  stencil(lever, 'STAIR', 0.035, { color: PAL.ink, at: { x: 0, y: 0.165, z: -0.051, ry: Math.PI } });
  bake(fixed);
  const light = new THREE.PointLight(PAL.glow, 2.2, 6, 1.6);
  light.position.set(0, SHAFT.top - 0.3, (SHAFT.z0 + SHAFT.z1) / 2);
  zone.add(light);
  pose(flight, 0);
  return { flight, lever: { handle, status }, pull: 0 };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'mule-hatch',
    part: 'mule-hatch-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Crew stair: lower or raise',
    seconds: 0.8,
    move: (p, own) => {
      if (!own?.lever) return;
      own.lever.handle.rotation.x = -0.9 * Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame
///////////////

// The stair, on the hull and in the room, and what goes with it: the seal's puff as it cracks,
// the light spilling down through the open hatch, the lever's lamp.
export function doors(ajar, parts, own) {
  pose(parts?.stair, ajar);
  pose(own?.flight, ajar);
  const well = parts?.well;
  if (well) {
    well.spill.material.opacity = 0.55 * between(ajar, 0.2, 0.7);
    well.puff.material.opacity = 0.6 * Math.sin(Math.PI * between(ajar, 0, 0.2));
  }
  if (own?.lever) own.lever.status.material.color.set(ajar > 0.95 ? PAL.green : ajar > 0.02 ? PAL.amber : PAL.red);
}

export function idle() {}

// Nothing is added round the hull while boarding: the stair and the lit shaft are the hull's.
export function cockpit() {
  return {};
}
