// Which docked ship the dot in the middle of the view is on (hud.js paintFacing): the nearest one
// the line of sight strikes. From outside a ship's box the box is what is struck. From inside it
// the box says nothing, since the line leaves it whichever way it points, and inside it is where
// getting out sets the owner down on nearly every ship: the porch is under a wing, between two
// hulls, inside a ring, and the box is the whole hull's, squared to the hall. There the ship is
// faced when the line strikes its hull itself, and not otherwise. It was left out altogether
// once, and F on the ship just left offered whichever ship stood behind it.
import { THREE } from '../storyboard/rig.js';

export const REACH = 110;                           // metres from which a ship can be faced

// Light, not matter: a glow, a flame or a plume drawn added onto what is behind it. Glass is matter.
const isLight = (material) => [material].flat().every((m) => m.blending === THREE.AdditiveBlending);
const caster = new THREE.Raycaster();
const solid = [];

// How far along `ray` the line strikes `hull` (a ship's own group of meshes, as it is posed and
// shown now), or null when it misses it or strikes it past `reach`.
export function hullStruck(ray, hull, reach = REACH) {
  if (!hull) return null;
  solid.length = 0;
  const gather = (object) => {
    if (!object.visible) return;
    if (object.isMesh && !isLight(object.material)) solid.push(object);
    for (const child of object.children) gather(child);
  };
  gather(hull);
  caster.ray.copy(ray);
  caster.near = 0;
  caster.far = reach;
  const hit = caster.intersectObjects(solid, false)[0];
  solid.length = 0;
  return hit ? hit.distance : null;
}

// How far along `ray` the line strikes a docked ship ({ box, hull }), or null: its box from
// outside it, its hull from inside. `struck` is hullStruck, or what stands in for it.
const at = new THREE.Vector3();
export function shipReach(ray, ship, reach = REACH, struck = hullStruck) {
  if (ship.box.containsPoint(ray.origin)) return struck(ray, ship.hull, reach);
  if (!ray.intersectBox(ship.box, at)) return null;
  const far = at.distanceTo(ray.origin);
  return far < reach ? far : null;
}

// The nearest of `docked` the line strikes, as { ship, reach }, or null.
export function shipFaced(ray, docked, reach = REACH, struck = hullStruck) {
  let best = null;
  for (const ship of docked) {
    const far = shipReach(ray, ship, reach, struck);
    if (far !== null && (!best || far < best.reach)) best = { ship, reach: far };
  }
  return best;
}

// hullStruck for a view that is asked every frame: a hull is asked again only when the line has
// moved and `every` seconds have passed since it was last asked (`now`, the page's clock in
// seconds), so walking about inside a ship's box costs a few strikes a second and standing still
// costs none.
export function createSight(now, every = 0.08) {
  const last = new WeakMap();                       // hull -> { origin, direction, at, far }
  return (ray, hull, reach = REACH) => {
    if (!hull) return null;
    const was = last.get(hull);
    const t = now();
    if (was && (t - was.at < every || (was.origin.distanceToSquared(ray.origin) < 1e-8 && was.direction.distanceToSquared(ray.direction) < 1e-10))) return was.far;
    const far = hullStruck(ray, hull, reach);
    last.set(hull, { origin: ray.origin.clone(), direction: ray.direction.clone(), at: t, far });
    return far;
  };
}
