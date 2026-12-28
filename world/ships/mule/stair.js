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
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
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

///////////////
// Eased parts
///////////////

// The room's copy of the stair and the shaft is eased (`k.fine`); the hull's, which has few
// triangles to spare, keeps its cut edges.

// A box in the place box() would put it, its edges rolled to `r` where the build is eased.
function block(parent, k, w, h, d, r, material, x, y, z, steps = 1) {
  if (!k.fine) return box(parent, w, h, d, material, x, y, z, false);
  return solid(parent, roundedBox(w, h, d, r, steps), material, x, y, z);
}

function solid(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A shape without the faces no one can see: only those whose middle passes `seen` stay.
function pared(shape, seen) {
  const kept = { position: [], normal: [] };
  const part = shape.index ? shape.toNonIndexed() : shape;
  const { position, normal } = part.attributes;
  const mid = (at, i, c) => (at.array[i + c] + at.array[i + 3 + c] + at.array[i + 6 + c]) / 3;
  for (let i = 0; i < position.array.length; i += 9) {
    if (!seen([0, 1, 2].map((c) => mid(position, i, c)), [0, 1, 2].map((c) => mid(normal, i, c)))) continue;
    kept.position.push(...position.array.slice(i, i + 9));
    kept.normal.push(...normal.array.slice(i, i + 9));
  }
  const out = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(kept)) out.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  return out;
}

// The painted panels a wall is lined with, over a dark backing that shows in the joints between
// them: a grid between the edges `across` and `up`, its middle at `face` along the way it looks.
// `way` is 'x', 'y' or 'z' with a sign, the way the panels look; each has a screw at every corner.
const PROUD = 0.01;                                 // how far the panels stand off the wall
const JOINT = 0.012;
function lining(parent, wall, dark, way, face, across, up, screws = null) {
  const axis = way[1];
  const s = way[0] === '-' ? -1 : 1;
  // From along the wall, up it and off it to the hull's own axes.
  const put = (a, b, off) => (axis === 'x' ? [face + s * off, b, a] : axis === 'z' ? [a, b, face + s * off] : [a, face + s * off, b]);
  const size = (a, b, off) => (axis === 'x' ? [off, b, a] : axis === 'z' ? [a, b, off] : [a, off, b]);
  const [a0, a1, b0, b1] = [across[0], across.at(-1), up[0], up.at(-1)];
  box(parent, ...size(a1 - a0 - JOINT * 2, b1 - b0 - JOINT * 2, 0.004), dark, ...put((a0 + a1) / 2, (b0 + b1) / 2, 0), false);
  for (let i = 1; i < across.length; i += 1) {
    for (let j = 1; j < up.length; j += 1) {
      const [w, h] = [across[i] - across[i - 1] - JOINT, up[j] - up[j - 1] - JOINT];
      const [a, b] = [(across[i] + across[i - 1]) / 2, (up[j] + up[j - 1]) / 2];
      const off = 'xyz'.indexOf(axis);
      solid(parent, pared(roundedBox(...size(w, h, PROUD * 2), 0.009), (at) => at[off] * s > -0.002), wall, ...put(a, b, 0));
      if (!screws) continue;
      for (const sa of [-1, 1]) {
        for (const sb of [-1, 1]) screw(parent, screws, put(a + sa * (w / 2 - 0.035), b + sb * (h / 2 - 0.035), PROUD), put(0, 0, 1).map((v, n) => v - put(0, 0, 0)[n]), 0.0075);
      }
    }
  }
}

// A low domed screw head at `at`, looking `way`.
function screw(parent, material, at, way, r) {
  const mesh = solid(parent, new THREE.ConeGeometry(r, r * 0.55, 6, 1, true), material, ...at);
  const out = new THREE.Vector3(...way);
  mesh.quaternion.setFromUnitVectors(UP, out);
  mesh.position.addScaledVector(out, r * 0.27);
}

// A turned part: `rings` are [radius, height] from its foot up.
const turned = (rings, sides = 14) => smoothed(new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), sides), Math.max(0.7, (Math.PI * 2) / sides + 0.1));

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
  map.wrapT = THREE.RepeatWrapping;
  // Painted on the gritty strip a tread's edge is given for the boots.
  return wear(new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), { ship: 'mule', room: 'room', ahead: 0, scale: 1.1, grime: 0.45, chips: 0.01, relief: 0.2, spread: 0.2, dirt: '#33291E', set: 'grit', setScale: 0.3, setStrength: [0.5, 1.4, 1] });
}

// The nosing's strip with its edges rolled, the stripes running on over the edge from its top down
// its front.
function nosingShape(w, h, d) {
  const shape = pared(roundedBox(w, h, d, 0.006), (at, n) => n[1] > -0.5 && n[2] > -0.5);
  const at = shape.attributes.position;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) uv.set([at.getX(i) / w + 0.5, (at.getY(i) - at.getZ(i)) / d], i * 2);
  return shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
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
    block(pivot, k, 0.06, 0.3, LEN, 0.012, k.steel, sx, -0.15, LEN / 2);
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
    if (k.fine) solid(tread, nosingShape(STAIR.half * 2, 0.044, 0.05), nosing, 0, 0, STAIR.going / 2 - 0.0251);
    else box(tread, STAIR.half * 2, 0.044, 0.05, nosing, 0, 0, STAIR.going / 2 - 0.0251, false);
    box(tread, 0.03, 0.08, STAIR.going - 0.01, k.steel, -STAIR.half - 0.02, -0.02, 0, false);
    box(tread, 0.03, 0.08, STAIR.going - 0.01, k.steel, STAIR.half + 0.02, -0.02, 0, false);
    if (k.fine) bake(tread);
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
    // The handrail's two ends turn over in a ball, not a sawn pipe.
    if (k.fine) for (const end of [tops[0], tops.at(-1)]) solid(rail, new THREE.SphereGeometry(0.0245, 10, 5), k.steel, ...end);
    const mid = tops.map(([x, y, z]) => [x, y * 0.5, z - post[1] * RAIL * 0.5]);
    tube(rail, mid[0], mid[mid.length - 1], 0.016, k.steel, 6);
    if (k.fine) bake(rail);
    rails.push({ rail, side });
  }
  // The foot pad, hinged at the stringers' foot: rubber on a steel plate, STEP on it.
  const pad = new THREE.Group();
  const [py, pz] = local(0.0355, STAIR.foot - 0.05);                // a plate no thicker than the feet may step on: its top within 5 cm of the deck
  pad.position.set(0, py, pz);
  pivot.add(pad);
  block(pad, k, 1.0, 0.025, 0.4, 0.008, k.steel, 0, 0, 0);
  box(pad, 0.96, 0.02, 0.36, k.rubber, 0, -0.0225, 0, false);
  stencil(pad, 'STEP', 0.08, { color: PAL.hazard, at: { x: 0, y: 0.0145, z: 0, rx: -Math.PI / 2 } });
  // The gas struts from the belly to the stringers, one each side, set each frame.
  const struts = [-1, 1].map((side) => ({
    from: new THREE.Vector3(side * 0.42, HY - 0.12, HZ - 0.25),
    at: [side * 0.42, -0.18, 0.62],
    body: tube(parent, [0, 0, 0], [0, 1, 0], 0.035, k.steel, k.fine ? 18 : 8),
    rod: tube(parent, [0, 0, 0], [0, 1, 0], 0.018, k.dark, k.fine ? 12 : 6),
  }));
  if (k.fine) bake(pivot);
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
  // Their back is one picture behind the lattice: each hole lit by a lamp under the shelf over it.
  sign(parent, cols * cw, rows * ch, (pen, w, h) => cubbyLight(pen, w, h, cols, rows), { x: face - 0.021, y: top - (rows * ch) / 2, z: (z0 + z1) / 2, ry: -Math.PI / 2, ppm: 160, fog: false });
  if (k.fine) {
    cubbyGlow(parent, face, top, z0 + 0.1, cols, rows, cw, ch);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) box(parent, 0.02, 0.008, cw - 0.07, k.strip, face - 0.034, top - r * ch - 0.0165, z0 + 0.1 + (c + 0.5) * cw, false);
  }
  for (let r = 0; r <= rows; r += 1) box(parent, 0.14, 0.025, z1 - z0 - 0.2, k.dark, face - 0.07, top - r * ch, (z0 + z1) / 2, false);
  for (let c = 0; c <= cols; c += 1) box(parent, 0.14, rows * ch, 0.025, k.dark, face - 0.07, top - (rows * ch) / 2, z0 + 0.1 + c * cw, false);
  // The starboard wall, facing the cubbies: a first-aid box, two hi-vis vests on a hook rail and a
  // torch in its clip, as a crew hatch keeps them to hand (15).
  const wall = -SHAFT.half + 0.005;
  const aid = std('#E9E6DE', { rough: 0.6 });
  if (k.fine) {
    // The box in two halves, base and lid, a dark seal between them and a catch over it.
    const [y, z] = [FLOOR.cab + 1.25, z0 + 0.35];
    solid(parent, pared(roundedBox(0.056, 0.22, 0.3, 0.014), (at) => at[0] > -0.02), aid, wall + 0.024, y, z);
    solid(parent, pared(roundedBox(0.056, 0.22, 0.3, 0.02, 2), (at) => at[0] > -0.02), aid, wall + 0.072, y, z);
    box(parent, 0.012, 0.212, 0.292, k.dark, wall + 0.05, y, z, false);
    for (const dz of [-0.08, 0.08]) solid(parent, roundedBox(0.045, 0.012, 0.034, 0.005), k.steel, wall + 0.05, y + 0.109, z + dz);
  } else box(parent, 0.1, 0.22, 0.3, aid, wall + 0.05, FLOOR.cab + 1.25, z0 + 0.35, false);
  for (const [h, d] of [[0.14, 0.04], [0.04, 0.14]]) box(parent, 0.01, h, d, std(PAL.danger, { rough: 0.6 }), wall + 0.105, FLOOR.cab + 1.25, z0 + 0.35, false);
  if (k.fine) {
    tube(parent, [wall + 0.05, FLOOR.cab + 1.62, z0 + 0.66], [wall + 0.05, FLOOR.cab + 1.62, z0 + 1.24], 0.011, k.steel, 12);
    for (const dz of [0.68, 0.95, 1.22]) {
      solid(parent, turned([[0.024, 0], [0.024, 0.005], [0.012, 0.01], [0.011, 0.045]], 12), k.steel, wall + 0.006, FLOOR.cab + 1.62, z0 + dz).rotation.z = -Math.PI / 2;
    }
  } else box(parent, 0.03, 0.03, 0.6, k.dark, wall + 0.015, FLOOR.cab + 1.62, z0 + 0.95, false);
  const vest = std('#F06A12', { rough: 0.9 });
  const tape = std('#D9DCD6', { rough: 0.5, metal: 0.3 });
  for (const dz of [0.78, 1.1]) {
    if (k.fine) {
      const hang = [wall + 0.045, FLOOR.cab + 1.35, z0 + dz];
      solid(parent, vestShape(-0.27, 0.27, 9), vest, ...hang);
      for (const y of [-0.15, -0.03]) solid(parent, vestShape(y - 0.018, y + 0.018, 1, 0.003), tape, ...hang);
      solid(parent, vestShape(-0.265, 0.17, 6, 0.002, 0.04), k.dark, ...hang);
      continue;
    }
    box(parent, 0.06, 0.5, 0.26, vest, wall + 0.045, FLOOR.cab + 1.33, z0 + dz, false);
    box(parent, 0.065, 0.035, 0.265, tape, wall + 0.045, FLOOR.cab + 1.2, z0 + dz, false);
    box(parent, 0.065, 0.035, 0.265, tape, wall + 0.045, FLOOR.cab + 1.32, z0 + dz, false);
  }
  if (k.fine) solid(parent, turned([[0, -0.1], [0.021, -0.1], [0.024, -0.095], [0.024, 0.03], [0.022, 0.035], [0.024, 0.04], [0.033, 0.062], [0.034, 0.095], [0.028, 0.098], [0, 0.092]], 12), k.dark, wall + 0.045, FLOOR.cab + 0.85, z0 + 1.15);
  else cyl(parent, 0.025, 0.03, 0.2, k.dark, wall + 0.04, FLOOR.cab + 0.85, z0 + 1.15, 8, false);
  box(parent, 0.02, 0.05, 0.08, k.steel, wall + 0.01, FLOOR.cab + 0.85, z0 + 1.15, false);
  // The forward wall's inside, which the landing faces through the doorway: the stair's breaker
  // panel, its yellow placard and the red emergency lamp over them.
  const fore = z1 - (k.fine ? 0.036 : 0.004);
  if (k.fine) foreWall(parent, k, fore);
  sign(parent, 0.52, 0.42, breakers, { x: 0, y: FLOOR.cab + 1.62, z: fore, ry: Math.PI, ppm: 420 });
  stencil(parent, 'CREW STAIR\nLOWER: LEVER DOWN, LAMP GREEN\nONE ON THE STAIR AT A TIME', 0.04, { color: PAL.hazardInk, ground: PAL.hazard, at: { x: 0, y: FLOOR.cab + 1.18, z: fore, ry: Math.PI } });
  if (!k.fine) box(parent, 0.13, 0.05, 0.02, k.red, 0, y1 - 0.22, fore - 0.01, false);
  // The black and yellow round the opening at the belly, and a STEP mark at the top tread's edge.
  hazard(parent, SHAFT.half * 2, 0.06, { x: 0, y: y0 + 0.2, z: z1 - 0.005, ry: Math.PI });
  for (const side of [-1, 1]) hazard(parent, z1 - z0, 0.06, { x: side * (SHAFT.half - 0.002), y: y0 + 0.2, z: (z0 + z1) / 2, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
  if (k.fine) {
    // The walls' lining, clear of the stripes at the belly, and the lid's.
    const y = y0 + 0.25;
    const long = [z0 + 0.01, (z0 + z1) / 2, z1 - 0.01];
    for (const side of [-1, 1]) lining(parent, k.wall, k.dark, side > 0 ? '-x' : '+x', side * SHAFT.half, long, [y, FLOOR.cab + 0.7, FLOOR.cab + 1.74, y1 - 0.01], k.steel);
    lining(parent, k.wall, k.dark, '-z', z1, [-SHAFT.half + 0.012, SHAFT.half - 0.012], [y, FLOOR.cab + 0.7, FLOOR.cab + 1.34, y1 - 0.01], k.steel);
    lining(parent, k.wall, k.dark, '-y', y1, [-SHAFT.half + 0.012, 0, SHAFT.half - 0.012], [z0 + 0.01, z1 - 0.012], k.steel);
    // The lamp's cage: a ring of round bar and two hoops across it under the lens.
    const [x, h, z] = [0, y1 - 0.105, (z0 + z1) / 2];
    solid(parent, new THREE.TorusGeometry(0.115, 0.006, 5, 20).rotateX(Math.PI / 2), k.steel, x, h, z);
    for (const turn of [0, Math.PI / 2]) solid(parent, new THREE.TorusGeometry(0.115, 0.005, 5, 12, Math.PI).rotateX(Math.PI).scale(1, 0.45, 1).rotateY(turn), k.steel, x, h, z);
  }
  return lamp(parent, [0, y1 - 0.04, (z0 + z1) / 2], { face: 'down', size: 0.2, color: PAL.glow, guard: !k.fine, halo: 0.5, opacity: 0.35 });
}

// What the forward wall carries stands on plates of its own: the breakers' box with a real button in
// each of its rows' holes, the placard's plate, and the emergency lamp's lens in its bezel.
function foreWall(parent, k, fore) {
  const deep = SHAFT.z1 - fore - 0.001;
  const plate = (w, h, y) => {
    solid(parent, pared(roundedBox(w, h, deep, 0.009), (at) => at[2] < 0.005), k.dark, 0, FLOOR.cab + y, fore + 0.001 + deep / 2);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(parent, k.steel, [sx * (w / 2 - 0.013), FLOOR.cab + y + sy * (h / 2 - 0.013), fore + 0.001], [0, 0, -1], 0.006);
  };
  plate(0.575, 0.475, 1.62);
  plate(0.775, 0.225, 1.18);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const out = r === 1 && c === 4 ? 0.026 : 0.013;    // the tripped one stands out
      const knob = solid(parent, turned([[0.0095, 0], [0.009, out - 0.002], [0, out]], 8), k.button, 0.26 - 0.52 * (0.12 + c * 0.152), FLOOR.cab + 1.62 + 0.21 - 0.42 * (0.33 + r * 0.24), fore);
      knob.rotation.x = -Math.PI / 2;
    }
  }
  const y = SHAFT.top - 0.185;                      // its bezel just clear of the breakers' plate
  solid(parent, roundedBox(0.18, 0.09, 0.03, 0.012), k.dark, 0, y, fore + 0.012);
  solid(parent, roundedBox(0.13, 0.05, 0.04, 0.018, 2), k.alarm, 0, y, fore - 0.004);
}

// A vest as it hangs, from `low` to `high` over its middle: broad at the hem, cut in at the arms, thin
// at its edges, falling in folds. `off` stands a tape sewn on it that far proud; `wide` gives one
// narrow strip down its front instead of the whole width.
function vestShape(low, high, rows, off = 0, wide = 0) {
  const shape = new THREE.BoxGeometry(1, 1, 1, 1, rows, wide ? 2 : 10);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const y = low + (at.getY(i) + 0.5) * (high - low);
    const t = y / 0.27;
    const arm = between(t, 0.25, 0.6);
    const half = 0.138 - 0.045 * arm + 0.012 * between(t, 0.7, 1) + off;
    const z = at.getZ(i) * 2 * (wide ? wide * 0.12 : half);
    const u = z / half;
    const front = at.getX(i) > 0;
    const plump = Math.sqrt(Math.max(0, 1 - u ** 4)) * (1 - 0.65 * between(t, 0.55, 1)) * (1 - 0.35 * between(-t, 0.85, 1));
    const fold = 0.005 * Math.sin(u * 8 + t * 1.5) * (1 - arm);
    at.setXYZ(i, front ? -0.02 + 0.05 * plump + fold + off : -0.03, y, z);
  }
  return pared(smoothed(shape, 1), (middle) => middle[0] > -0.0295);
}

// The lamps' light on the floor and the sides of each cubby, dying away toward its mouth.
function cubbyGlow(parent, face, top, from, cols, rows, cw, ch) {
  const [back, mouth, edge] = [face - 0.022, face - 0.128, 0.0135];
  const position = [];
  const normal = [];
  const uv = [];
  const lay = (a, b, n) => {                        // from the back edge a-b out to the mouth
    const [c, d] = [[mouth, a[1], a[2]], [mouth, b[1], b[2]]];
    for (const [p, u] of [[a, 0], [b, 0], [d, 1], [a, 0], [d, 1], [c, 1]]) {
      position.push(...p);
      normal.push(...n);
      uv.push(u, 0.5);
    }
  };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const [low, high] = [top - (r + 1) * ch + edge, top - r * ch - edge];
      const [near, far] = [from + c * cw + edge, from + (c + 1) * cw - edge];
      lay([back, low, near], [back, low, far], [0, 1, 0]);
      lay([back, low, near], [back, high, near], [0, 0, 1]);
      lay([back, low, far], [back, high, far], [0, 0, -1]);
    }
  }
  const shape = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  const map = canvasTex(64, 4, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const fall = pen.createLinearGradient(0, 0, w, 0);
    fall.addColorStop(0, 'rgba(226,124,34,0.75)');
    fall.addColorStop(0.45, 'rgba(200,100,26,0.3)');
    fall.addColorStop(1, 'rgba(190,90,20,0)');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  });
  solid(parent, shape, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }), 0, 0, 0);
}

// The back of the cubbies, all in one: orange, brightest under the lamp at each hole's head.
function cubbyLight(pen, w, h, cols, rows) {
  const [cw, ch] = [w / cols, h / rows];
  for (let r = 0; r < rows; r += 1) {
    const fall = pen.createLinearGradient(0, r * ch, 0, (r + 1) * ch);
    fall.addColorStop(0, '#FFB765');
    fall.addColorStop(0.3, '#E8862A');
    fall.addColorStop(1, '#7A3A0C');
    pen.fillStyle = fall;
    pen.fillRect(0, r * ch, w, ch);
  }
  for (let c = 0; c < cols; c += 1) {
    const side = pen.createLinearGradient(c * cw, 0, (c + 1) * cw, 0);
    side.addColorStop(0, 'rgba(50,20,4,0.6)');
    side.addColorStop(0.3, 'rgba(50,20,4,0)');
    side.addColorStop(0.7, 'rgba(50,20,4,0)');
    side.addColorStop(1, 'rgba(50,20,4,0.6)');
    pen.fillStyle = side;
    pen.fillRect(c * cw, 0, cw, h);
  }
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
      pen.fillStyle = '#BDB8AA';
      pen.fillRect(x - h * 0.014, y - h * 0.025, h * 0.028, h * 0.05);
      text(pen, `${names[c]} ${r + 1}`, x, y + h * 0.085, { font: `600 ${Math.round(h * 0.04)}px ${STENCIL}`, color: PAL.ink, align: 'center', base: 'middle' });
    }
  }
}

// What only the room has of the shaft: panels screwed to the walls' outer faces, which the aisles
// pass, scuffed at the foot, and NO STOWAGE ON HATCH to starboard.
function dressShaft(parent, k) {
  for (const side of [-1, 1]) {
    lining(parent, k.wall, k.dark, side > 0 ? '+x' : '-x', side * (SHAFT.half + 0.05), [SHAFT.z0 + 0.02, (SHAFT.z0 + SHAFT.z1) / 2, SHAFT.z1 + 0.03], [FLOOR.cab + 0.02, FLOOR.cab + 1.05, SHAFT.top - 0.01], k.steel);
    const x = side * (SHAFT.half + 0.052 + PROUD);
    decal(parent, SHAFT.z1 - SHAFT.z0 - 0.1, SHAFT.top - FLOOR.cab - 0.1, { seed: side > 0 ? 11 : 12, scuffs: true }, { x, y: (FLOOR.cab + SHAFT.top) / 2, z: (SHAFT.z0 + SHAFT.z1) / 2, ry: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  stencil(parent, 'NO STOWAGE\nON HATCH', 0.045, { color: PAL.stencil, at: { x: -(SHAFT.half + 0.056 + PROUD), y: FLOOR.cab + 1.5, z: (SHAFT.z0 + SHAFT.z1) / 2, ry: -Math.PI / 2 } });
}

///////////////
// On the hull
///////////////

// The stair, the shaft and the coaming round the hatch, on the hull. Returns { stair, well }.
export function hull(g, hm) {
  const k = {
    tread: wear(std(PAL.floor, { rough: 0.7, metal: 0.4 }), { ship: 'mule', room: 'room', ahead: 0, fill: 0, scale: 1.1, grime: 0.5, chips: 0.004, relief: 0.25, spread: 0.2, dirt: '#33291E', set: 'plate', setScale: 0.5, setStrength: [0.8, 1.6, 1] }),
    steel: hm.steel,
    dark: hm.dark,
    skin: hm.paint,
    rubber: hm.rubber,
    // The shaft's walls on the hull have no lamp of their own to light them (the hull has no point
    // lights), so they carry the warm light of the lamp in the lid as a glow of their own.
    wall: wear(new THREE.MeshStandardMaterial({ color: PAL.wall, roughness: 0.8, emissive: new THREE.Color('#5E5442') }), { ship: 'mule', room: 'room', ahead: 0, fill: 0, scale: 1.1, grime: 0.32, chips: 0, relief: 0.25, spread: 0.2, dirt: '#33291E', set: 'plastic', setScale: 0.6, setStrength: [1.5, 2.2, 1.8] }),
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
  const k = { tread: m.floor, steel: m.steel, dark: m.trim, skin: std(PAL.paint, { rough: 0.72 }), rubber: m.rubber, wall: m.wall, fine: true, strip: lit('#FFD08A'), button: std('#BDB8AA', { rough: 0.55 }), alarm: std(PAL.red, { rough: 0.25, emissive: PAL.red, ei: 0.3, flat: false }) };
  const flight = buildStair(zone, k);
  const fixed = new THREE.Group();
  zone.add(fixed);
  buildShaft(fixed, k);
  dressShaft(fixed, k);
  // The landing: tread plate from the cab's aft wall to the hatch's edge, black and yellow there.
  const z0 = CAB.aft;
  const z1 = HATCH.z0;
  const half = CAB.half - CAB.wall;
  box(fixed, half * 2, 0.08, z1 - z0 + LIP, m.floor, 0, FLOOR.cab - 0.04, (z0 + z1 + LIP) / 2, false);
  box(fixed, SHAFT.half * 2, FLOOR.cab - CAB.belly, 0.04, m.trim, 0, (FLOOR.cab + CAB.belly) / 2, z1 - 0.02, false);
  hazard(fixed, SHAFT.half * 2 + 0.1, 0.12, { x: 0, y: FLOOR.cab + 0.002, z: z1 - 0.07, rx: -Math.PI / 2 });
  // Grab bars up the shaft's aft corners, to pull up by.
  for (const side of [-1, 1]) {
    tube(fixed, [side * (SHAFT.half - 0.06), FLOOR.cab + 0.15, z1 + 0.06], [side * (SHAFT.half - 0.06), FLOOR.cab + 1.75, z1 + 0.06], 0.02, m.steel, 14);
    // Its ends turn in to the wall, each on a flange.
    for (const y of [0.15, 1.75]) {
      const [x, h, z] = [side * (SHAFT.half - 0.06), FLOOR.cab + y, z1 + 0.06];
      solid(fixed, new THREE.SphereGeometry(0.0202, 10, 5), m.steel, x, h, z);
      solid(fixed, turned([[0.036, 0.008], [0.036, 0.014], [0.02, 0.02], [0.02, 0.06]], 12), m.steel, side * SHAFT.half, h, z).rotation.z = side * Math.PI / 2;
    }
    box(fixed, 0.1, 1.9, 0.08, m.trim, side * (SHAFT.half + 0.05), FLOOR.cab + 0.95, z1 - 0.04, false);
  }
  // The header across the posts' heads, which the warning is painted on.
  solid(fixed, roundedBox(SHAFT.half * 2 + 0.2, 0.15, 0.05, 0.012), m.wall, 0, FLOOR.cab + 1.955, z1 - 0.032);
  stencil(fixed, 'MIND THE HATCH', 0.06, { color: PAL.stencil, ppm: 700, at: { x: 0, y: FLOOR.cab + 1.95, z: z1 - 0.06, ry: Math.PI } });
  // The hatch lever: a box on the port corner post with its handle and a lamp, red while shut.
  const lever = new THREE.Group();
  lever.position.set(SHAFT.half + 0.12, FLOOR.cab + 1.15, z1 - 0.12);
  lever.name = 'mule-hatch-lever';
  zone.add(lever);
  solid(lever, roundedBox(0.16, 0.26, 0.1, 0.014), m.console, 0, 0, 0);
  box(lever, 0.05, 0.2, 0.006, m.ink, 0, -0.02, -0.0505, false);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(lever, m.steel, [sx * 0.064, sy * 0.114, -0.05], [0, 0, -1], 0.006);
  solid(lever, turned([[0.03, 0], [0.03, 0.005], [0.026, 0.01], [0.021, 0.008]]), m.trim, 0.045, 0.085, -0.05).rotation.x = -Math.PI / 2;
  const handle = new THREE.Group();
  handle.position.set(0, 0.05, -0.06);
  lever.add(handle);
  solid(handle, roundedBox(0.028, 0.18, 0.022, 0.008), m.danger, 0, -0.09, 0);
  solid(handle, turned([[0, -0.045], [0.013, -0.045], [0.018, -0.039], [0.0165, 0], [0.018, 0.039], [0.013, 0.045], [0, 0.045]]), m.ink, 0, -0.18, 0).rotation.z = Math.PI / 2;
  const status = solid(lever, turned([[0.022, 0], [0.02, 0.009], [0.012, 0.015], [0, 0.017]]), lit(PAL.red), 0.045, 0.085, -0.052);
  status.rotation.x = -Math.PI / 2;
  status.userData.keep = true;
  stencil(lever, 'STAIR', 0.035, { color: PAL.ink, at: { x: 0, y: 0.165, z: -0.051, ry: Math.PI } });
  bake(lever);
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
