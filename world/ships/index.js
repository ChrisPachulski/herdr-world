// Every ship in the stable. Each lives in a file of its own beside this one and keeps the
// contract in contract.md: how it is built, how the owner boards it, and what is seen
// from its seat. The first twelve are original designs; the rest are modelled on
// well-known ships the owner named.
import { THREE } from '../../storyboard/rig.js';
import { kit } from '../../storyboard/shipkit.js';
import { CATALOG } from './catalog.js';

// The deck needs names for the whole fleet, but a ship's code and hull only
// when it has a berth. The projector runs the same loader in its own worker.
export const SHIPS = CATALOG.slice();
const loading = new Map();

// A test that imports a ship by name beside this file starts that ship first, and the ship reads
// its hull with a top-level await. Node 26.15 then answers the import below while the ship is
// still being evaluated, and reading its default export throws. So wait for the export: at most
// a minute, after which the ship's own failure is the news.
async function evaluated(module) {
  for (const until = Date.now() + 60000; ;) {
    try {
      return module.default;
    } catch (error) {
      if (!(error instanceof ReferenceError) || Date.now() > until) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}
export async function loadShip(id) {
  const index = CATALOG.findIndex((ship) => ship.id === id);
  if (index < 0) throw Error('Unknown ship ' + id);
  if (!loading.has(id)) {
    loading.set(id, import(`./${id}.js`).then(async (module) => {
      const ship = await evaluated(module);
      if (ship.id !== id || typeof ship.build !== 'function') throw Error('Invalid ship ' + id);
      SHIPS[index] = ship;
      return ship;
    }));
  }
  return loading.get(id);
}

// The offline contract checker, size measurements and tests build ships synchronously.
if (import.meta.url.startsWith('file:')) await Promise.all(CATALOG.map(({ id }) => loadShip(id)));

// One ship, ready to stand on a berth. The hull is a group of its own inside the craft, so it
// can be hidden while the owner is aboard. `accent` recolours the trim, as a bay does;
// without it the ship wears its own. `livery` selects a paint scheme on ships that offer one.
// What build() returns (its moving parts) is kept on the craft for the boarding scene.
export function buildShip(id, accent, { livery } = {}) {
  const spec = SHIPS.find((ship) => ship.id === id);
  if (!spec?.build) throw Error(`Ship ${id} has not loaded yet`);
  const craft = new THREE.Group();
  const hull = new THREE.Group();
  craft.add(hull);
  const paint = kit(accent ?? spec.accent, spec.paint);
  if (livery !== undefined) paint.livery = livery;
  const parts = spec.build(hull, paint) ?? {};
  craft.userData = { spec, hull, parts, paint };
  parts.poseGear?.(0);
  return craft;
}

// What a ship stands on. A ship's file marks its landing gear and whatever stays on the
// berth (contract.md); this finds both, once, while the ship is at rest.
export function stanceOf(craft) {
  if (craft.userData.stance) return craft.userData.stance;
  const { hull } = craft.userData;
  const gear = [];
  const ground = [];
  craft.updateWorldMatrix(true, true);
  const visit = (object) => {
    if (object.userData.gear) {
      const box = new THREE.Box3().setFromObject(object);
      if (box.isEmpty()) return;
      const into = object.userData.gear.into
        ? object.parent.worldToLocal(hull.localToWorld(new THREE.Vector3(...object.userData.gear.into)))
        : object.parent.worldToLocal(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2));
      gear.push({ object, into, reach: object.position.clone().sub(into), scale: object.scale.clone() });
    } else if (object.userData.ground) {
      ground.push({ object, parent: object.parent, at: object.position.clone(), turn: object.quaternion.clone(), scale: object.scale.clone() });
    } else {
      for (const child of object.children) visit(child);
    }
  };
  visit(hull);
  craft.userData.stance = { gear, ground };
  return craft.userData.stance;
}

// Fold the landing gear away: `up` runs from 0, down and locked, to 1, gone into the hull.
// An articulated hull can own that whole motion through the same progress, including its links.
export function setGear(craft, up) {
  const k = Math.min(1, Math.max(0, up));
  const pose = craft.userData.parts?.poseGear;
  if (pose) {
    pose(k);
    return;
  }
  const left = 1 - k * k * (3 - 2 * k);
  for (const leg of stanceOf(craft).gear) {
    const fold = leg.object.userData.gear.fold;
    if (fold) {
      fold(1 - left);
      continue;
    }
    leg.object.visible = left > 0.03;
    leg.object.scale.copy(leg.scale).multiplyScalar(Math.max(left, 0.001));
    leg.object.position.copy(leg.into).addScaledVector(leg.reach, left);
  }
}

// Leave the ground equipment standing on `berth` (anything that does not move with the
// ship), take it back when the ship is home, or put it out of sight for a ship that is
// shown somewhere with no berth under it.
export function leaveGround(craft, berth) {
  for (const item of stanceOf(craft).ground) berth.attach(item.object);
}

export function takeGround(craft) {
  for (const item of stanceOf(craft).ground) {
    item.parent.add(item.object);
    item.object.position.copy(item.at);
    item.object.quaternion.copy(item.turn);
    item.object.scale.copy(item.scale);
    item.object.visible = true;
  }
}

export function hideGround(craft) {
  for (const item of stanceOf(craft).ground) item.object.visible = false;
}
