// Hit testing belongs to the 3D view. The session window can open without a renderer.
import { THREE } from '../storyboard/rig.js';
import { CZ as HUB_Z, DAIS } from './bowl.js';
import { bayConsoles, bayLead } from './bays.js';
import { shipReach, createSight, REACH } from './facing.js';
import { pilotOpens, takesAim } from './people/pilots.js';

export function createTargets({ camera, fleet, ships, away, pilots }) {
  const forward = new THREE.Vector3();
  const toward = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const ray = new THREE.Ray();
  const struck = createSight(() => performance.now() / 1000);  // the hull of a ship whose box the owner stands in, asked a few times a second
  // The podium as a box in the world, for the line of sight to strike.
  const podiumBox = new THREE.Box3(new THREE.Vector3(-DAIS, 0, HUB_Z - DAIS), new THREE.Vector3(DAIS, 7.5, HUB_Z + DAIS));

  // What the dot in the middle of the view is on: the hull of a docked ship, the sign over
  // its berth, or the ship podium, whichever the line of sight strikes first. A sign and its
  // ship are the same thing to face: F boards the ship. A waiting session's projection hangs
  // before its ship and never stops that: N answers it, and so does F with no ship behind it.
  // Only when the line strikes nothing does the ship nearest to it count.
  function face() {
    camera.getWorldDirection(forward);
    ray.set(camera.position, forward);
    const docked = away() ? [] : ships().filter((ship) => ship.state === 'docked');
    let best = null;
    let bestAt = Infinity;
    let craft = null;
    let nearest = Infinity;
    let solid = Infinity;                           // the nearest struck that the owner does not stand inside: a pilot is faced before it
    // A ship's pilot on the deck (people/pilots.js aimed), weighed against what is struck below.
    const man = !away() ? pilots()?.aimed(camera.position, forward) : null;
    const strike = (reach, ship) => {
      if (reach >= nearest) return;
      nearest = reach;
      craft = ship;
    };
    for (const entry of fleet.entries()) {
      if (!entry.sign) continue;
      const closing = forward.dot(entry.sign.face);
      const reach = closing ? toward.subVectors(entry.sign.at, camera.position).dot(entry.sign.face) / closing : -1;
      if (reach <= 0 || reach >= 60) continue;
      hit.copy(camera.position).addScaledVector(forward, reach).sub(entry.sign.at);
      if (Math.abs(hit.dot(entry.sign.right)) < entry.sign.w / 2 + 0.3 && Math.abs(hit.y) < entry.sign.h / 2 + 0.3 && reach < bestAt) {
        best = entry;
        bestAt = reach;
      }
    }
    for (const ship of docked) {
      // Standing within a ship's box, just got out of it, the line leaves the box whichever way
      // it points: there the ship is faced only when the line strikes its hull (facing.js).
      const reach = shipReach(ray, ship, REACH, struck);
      if (reach !== null) strike(reach, ship);
      // A ship's box struck before a pilot, who may stand inside it under a wing or a saucer,
      // takes the aim from the pilot only where the hull itself is struck first.
      if (reach !== null && man && reach < man.reach) {
        const hullAt = ship.box.containsPoint(camera.position) ? reach : struck(ray, ship.hull, REACH);
        if (hullAt !== null) solid = Math.min(solid, hullAt);
      }
    }
    for (const space of fleet.spaces()) {
      if (!ray.intersectBox(space.box, hit)) continue;
      const ship = docked.find((item) => item.key === space.berth);
      const reach = hit.distanceTo(camera.position);
      if (ship && reach < 110) strike(reach, ship);
      if (ship && reach < 110 && !space.box.containsPoint(camera.position)) solid = Math.min(solid, reach);
    }
    let podiumHit = false;
    if (!away() && ray.intersectBox(podiumBox, hit)) {
      const reach = hit.distanceTo(camera.position);
      if (!podiumBox.containsPoint(camera.position)) solid = Math.min(solid, reach);
      if (reach < 48 && reach < nearest && reach < bestAt) {
        nearest = reach;
        best = null;
        craft = null;
        podiumHit = true;
      }
    }
    // A crew bay's console, read from close by, comes before anything seen through the glass.
    let bayHit = null;
    if (!away()) {
      for (const desk of bayConsoles()) {
        const closing = forward.dot(desk.face);
        if (closing >= 0 || toward.subVectors(camera.position, desk.at).dot(desk.face) <= 0) continue;
        const reach = toward.subVectors(desk.at, camera.position).dot(desk.face) / closing;
        if (reach <= 0 || reach > 6) continue;
        hit.copy(camera.position).addScaledVector(forward, reach).sub(desk.at);
        if (Math.abs(hit.dot(desk.right)) < desk.w / 2 + 0.2 && Math.abs(hit.dot(desk.up)) < desk.h / 2 + 0.2) bayHit = desk;
      }
    }
    if (bayHit) {
      best = null;
      craft = null;
      podiumHit = false;
    }
    // A ship's pilot on the deck, before anything behind it (people/pilots.js aimed): struck, or
    // the dot near it when no sign is struck; a hull, a name or the podium struck nearer than it
    // keeps the aim, but not a name's box or the podium's that the owner stands inside (whose
    // reach is nought whichever way the owner looks).
    const pilotHit = !bayHit && takesAim(man, solid, best ? bestAt : Infinity) ? man : null;
    if (pilotHit) {
      best = null;
      craft = null;
      podiumHit = false;
    }
    if (!best && !craft && !podiumHit && !bayHit && !pilotHit) {
      // Nothing is under the dot. Take the ship nearest to it.
      let closest = 0.9;
      for (const ship of docked) {
        toward.set(ship.home.x - camera.position.x, ship.home.y + Math.min(6, ship.tall * 0.45) - camera.position.y, ship.home.z - camera.position.z);
        const far = toward.length();
        const dot = toward.dot(forward) / far;
        if (far < 110 && dot > closest) {
          closest = dot;
          craft = ship;
        }
      }
    }
    return { best, craft, podiumHit, bayHit, pilotHit };
  }

  function nearestDocked() {
    camera.getWorldDirection(forward);
    let pick = null;
    let most = -Infinity;
    for (const ship of ships()) {
      if (ship.state !== 'docked') continue;
      toward.set(ship.home.x - camera.position.x, 0, ship.home.z - camera.position.z);
      const far = toward.length() || 1;
      const score = toward.dot(forward) / far - far / 300;
      if (score > most) {
        most = score;
        pick = ship;
      }
    }
    return pick;
  }

  function sightOf(entry) {
    return entry.sign ? new THREE.Vector3(entry.sign.at.x, entry.sign.at.y - 1.5, entry.sign.at.z) : entry.aim.clone();
  }

  return { face, nearestDocked, sightOf, bayLead, pilotOpens };
}
