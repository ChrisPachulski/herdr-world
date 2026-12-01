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

// The gantry and the hatch's leaf are the model's (hull.js build: the leaf on its hinge, the gantry
// left on the berth); the hull hands the hatch over.
export function build(g, body, hatch) {
  return { hatch };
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
