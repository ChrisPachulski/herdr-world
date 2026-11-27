// The way aboard the Endurance from the hangar: the gantry stair behind the ring up to the Ranger
// docked across the hub's aft face, and the hatch in the Ranger's top that opens onto its airlock.
//
// In the film the crew board on the pad, before the launch, into the Ranger that docks with the
// Endurance in orbit (design.md); there is no stair to the hub. Here the ship stands on its cradle in
// the hangar, so a plain grey gantry stands behind the ring, ground equipment left behind when she
// flies: one straight flight from the deck, coming from aft and +x so the wheel hides it from the
// aisle, and a platform at the sill's height before the hatch. The hatch's leaf is hung in the hull
// (it turns with the ring and the craft docked at its hub) and swings out beside the way in.
//
// Everything here is in the hull's coordinates (plan.js).
import { THREE, std, basic, glow } from '../../../storyboard/rig.js';
import { ground, hinge } from '../stock.js';
import { HUB, GANTRY, SILL, OPENING, HATCH, BOARDING_PORT, RANGER } from './plan.js';
import { bin, block, rod, mesh, quad, band, flat, reveal, hatchFace, dockingFace } from './kit.js';

const GREY = '#8C9196';      // the gantry's paint, a plain hangar grey
const TREAD = '#5E6368';     // its treads
const LEAF = '#3E4247';      // the hatch leaf, the Ranger's dark grey (07, 15)

///////////////
// The gantry
///////////////

// The flight's frame: one axis down the flight from its head, one across it, one up.
const DOWN = [GANTRY.dir[0], 0, GANTRY.dir[1]];
const ACROSS = [-GANTRY.dir[1], 0, GANTRY.dir[0]];
const UP = [0, 1, 0];
const along = (s, side = 0, y = 0) => [GANTRY.head[0] + DOWN[0] * s + ACROSS[0] * side, y, GANTRY.head[1] + DOWN[2] * s + ACROSS[2] * side];

function gantry(g) {
  const yard = ground(g);
  yard.name = 'endurance-gantry';
  const frame = bin();
  const treads = bin();
  const { deck, platform, wide, risers, run, rise, long, landing } = GANTRY;
  const half = wide / 2;
  // The platform before the hatch, and its four legs.
  const px = (platform.x[0] + platform.x[1]) / 2;
  const pz = (platform.z[0] + platform.z[1]) / 2;
  const pw = platform.x[1] - platform.x[0];
  const pd = platform.z[1] - platform.z[0];
  block(treads, [px, deck - 0.05, pz], [[1, 0, 0], UP, [0, 0, 1]], [pw / 2, 0.05, pd / 2]);
  for (const [x, z] of [[platform.x[0] + 0.1, platform.z[0] + 0.1], [platform.x[1] - 0.1, platform.z[0] + 0.1], [platform.x[0] + 0.1, platform.z[1] - 0.25], [platform.x[1] - 0.1, platform.z[1] - 0.25]]) {
    block(frame, [x, (deck - 0.1) / 2, z], [[1, 0, 0], UP, [0, 0, 1]], [0.07, (deck - 0.1) / 2, 0.07], ['+v', '-v']);
  }
  // Its rails on the three sides away from the hatch, open where the flight's landing runs off its
  // aft corner.
  const top = deck + 1.05;
  const x0 = platform.x[0] + 0.03;
  const x1 = platform.x[1] - 0.03;
  const z0 = platform.z[0] + 0.03;
  const z1 = platform.z[1] - 0.12;
  const gap = [-0.35, -2.4];  // where the aft rail stops short of the landing, and the side rail
  for (const [a, b] of [[[x0, top, z0], [gap[0], top, z0]], [[x0, top, z0], [x0, top, z1]], [[x1, top, gap[1]], [x1, top, z1]]]) rod(frame, a, b, 0.025, 5);
  for (const [x, z] of [[x0, z0], [gap[0], z0], [x0, z1], [x1, z1], [x1, gap[1]]]) rod(frame, [x, deck, z], [x, top, z], 0.022, 4);
  // The flight: its landing, its treads, its two stringers and the rail either side.
  block(treads, along(landing / 2, 0, deck - 0.05), [DOWN, UP, ACROSS], [landing / 2 + 0.02, 0.05, half + 0.04]);
  for (let k = 0; k < risers; k += 1) {
    const s = landing + (k + 0.5) * run;
    const y = deck - rise * (k + 1) + 0.02;
    block(treads, along(s, 0, y), [DOWN, UP, ACROSS], [run / 2 + 0.01, 0.02, half], ['-v', '+u']);
  }
  const flight = long - landing;
  const slope = unitOf([DOWN[0] * flight, -deck, DOWN[2] * flight]);
  const normal = cross(ACROSS, slope);
  const height = (s) => deck * (1 - Math.max(0, s - landing) / flight);
  for (const side of [-half - 0.04, half + 0.04]) {
    const mid = along(landing + flight / 2, side, deck / 2 + 0.05);
    block(frame, mid, [slope, normal, ACROSS], [Math.hypot(flight, deck) / 2 - 0.15, 0.14, 0.03]);
    rod(frame, along(0.1, side, deck + 0.95), along(landing, side, deck + 0.95), 0.025, 5);
    rod(frame, along(landing, side, deck + 0.95), along(long, side, 0.95), 0.025, 5);
    for (const s of [0.1, landing, landing + flight / 2, long - 0.1]) rod(frame, along(s, side, height(s)), along(s, side, height(s) + 0.95), 0.022, 4);
  }
  // Two legs under the flight's middle, so it does not hang from its ends.
  for (const side of [-half, half]) {
    const at = along(long * 0.45, side);
    block(frame, [at[0], (deck * 0.55) / 2, at[2]], [[1, 0, 0], UP, [0, 0, 1]], [0.06, (deck * 0.55) / 2, 0.06], ['+v', '-v']);
  }
  mesh(yard, frame, std(GREY, { rough: 0.7, metal: 0.3 }), 'endurance-gantry-frame');
  mesh(yard, treads, std(TREAD, { rough: 0.85, metal: 0.2 }), 'endurance-gantry-treads');
  return yard;
}

function unitOf(a) {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

///////////////
// The hatch
///////////////

// The hatch's opening in the Ranger's top as an outline, [x, y] from the middle of its sill:
// rounded at the head, square at the foot. `grow` metres larger all round.
export function outline(grow = 0, steps = 5) {
  const half = OPENING.half + grow;
  const high = OPENING.high + grow;
  const r = OPENING.corner + grow;
  const points = [[-half, 0], [half, 0]];
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * (Math.PI / 2);
    points.push([half - r + r * Math.cos(t), high - r + r * Math.sin(t)]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const t = Math.PI / 2 + (i / steps) * (Math.PI / 2);
    points.push([-half + r + r * Math.cos(t), high - r + r * Math.sin(t)]);
  }
  return points;
}

// The leaf overlaps the sill and turns on the hull's +x jamb. The outboard face has its own collar
// and latch tracks (17). Inboard it is the Ranger's pressure door.
function leaf(body) {
  const pivot = hinge(body, ...HATCH.hinge);
  pivot.name = 'endurance-hatch-hinge';
  const middle = SILL[0] - HATCH.hinge[0];
  const points = outline(0.05).map(([x, y]) => [middle + x, y]);
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: HATCH.thick, bevelEnabled: false, curveSegments: 4 });
  geometry.translate(0, 0, -HATCH.thick);
  const [wide, tall] = [2 * (OPENING.half + 0.05), OPENING.high + 0.05];
  const made = new THREE.Mesh(geometry, std(LEAF, { rough: 0.55, metal: 0.25 }));
  const outside = -HATCH.thick - 0.002;
  const faces = [[0.002, 1, hatchFace(wide, tall)], [outside, -1, dockingFace(wide, tall, BOARDING_PORT)]];
  for (const [z, normal, map] of faces) {
    map.repeat.set(1 / wide, 1 / tall);
    map.offset.set(wide / 2 - middle, 0).multiply(map.repeat);
    const sheet = flat(points, (x, y) => [x, y, z], [0, 0, normal]);
    const skin = std('#FFFFFF', { rough: 0.55, metal: 0.15 });
    skin.map = map;
    const side = new THREE.Mesh(sheet, skin);
    side.name = 'endurance-hatch-face';
    made.add(side);
  }
  const { y, radius, lip, depth } = BOARDING_PORT;
  const circle = (r) => Array.from({ length: 24 }, (_, i) => {
    const t = (i * Math.PI) / 12;
    return [middle + r * Math.cos(t), y + r * Math.sin(t)];
  });
  const inner = circle(radius - lip);
  const rim = circle(radius);
  const into = bin();
  band(into, inner, rim, (x, h) => [x, h, outside - depth], [0, 0, -1]);
  reveal(into, inner, (x, h, d) => [x, h, outside - depth + d], depth, [middle, y]);
  for (let i = 0; i < rim.length; i += 1) {
    const [a, b] = [rim[i], rim[(i + 1) % rim.length]];
    const outward = [a[0] + b[0] - 2 * middle, a[1] + b[1] - 2 * y, 0];
    quad(into, [[...a, outside], [...b, outside], [...b, outside - depth], [...a, outside - depth]], outward);
  }
  mesh(made, into, std('#8C959A', { rough: 0.45, metal: 0.45 }), 'endurance-hatch-docking-ring');
  made.name = 'endurance-hatch-leaf';
  pivot.add(made);
  return pivot;
}

// The gantry and the hatch, in the hull `g` whose turning body is `body` (hull.js build).
export function build(g, body) {
  gantry(g);
  return { hatch: leaf(body) };
}

// Open or shut the hatch: `ajar` from 0, shut over the opening, to 1, swung out beside the way in.
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (p) => Math.min(1, Math.max(0, p));
export function doors(parts, ajar) {
  const k = smooth(clamp(ajar));
  if (parts?.hatch) parts.hatch.rotation.y = -HATCH.open * k;
  const lit = parts?.lit;
  if (lit) {
    lit.pool.material.opacity = 0.2 * k;
    lit.pool.visible = k > 0.01;
    lit.halo.material.opacity = 0.4 * k;
    lit.halo.visible = k > 0.01;
  }
}

// What is seen round the hatch from outside once it opens: the airlock's light round the opening's
// rim, its pool on the platform and a soft halo. Hung about the hub's axis, so it turns with the
// ring (endurance.js idle).
export function cockpit(root, m, parts) {
  const spinner = new THREE.Group();
  spinner.position.set(HUB[0], HUB[1], 0);
  root.add(spinner);
  const g = new THREE.Group();
  g.position.set(-HUB[0], -HUB[1], 0);
  spinner.add(g);
  const into = bin();
  const edge = (grow) => {
    const points = outline(grow, 6);
    return [[points[1][0], 0.1], ...points.slice(2), [points[0][0], 0.1]];
  };
  band(into, edge(0.015), edge(0.045), (x, y) => [SILL[0] + x, SILL[1] + y, RANGER.top - 0.014], [0, 0, -1]);
  mesh(g, into, basic('#E6EEF2', { fog: false }), 'endurance-hatch-rim');
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2 * OPENING.half + 0.3, 1.3), basic('#E6EEF2', { opacity: 0, additive: true, fog: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(SILL[0], GANTRY.deck + 0.015, RANGER.top - 0.75);
  pool.visible = false;
  g.add(pool);
  const halo = glow(g, '#E6EEF2', 2.0, SILL[0], SILL[1] + 1.0, RANGER.top - 0.25, 0);
  halo.visible = false;
  if (parts) parts.lit = { pool, halo };
  return { pool, halo, spinner };
}
