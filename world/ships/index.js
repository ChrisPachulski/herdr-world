// Every ship in the stable. Each lives in a file of its own beside this one and keeps the
// contract in contract.md: how it is built, how the owner boards it, and what is seen
// from its seat. The first twelve are original designs; the rest are modelled on
// well-known ships the owner named.
import { THREE } from '../../storyboard/rig.js';
import { kit } from '../../storyboard/shipkit.js';
import kestrel from './kestrel.js';
import mule from './mule.js';
import lancer from './lancer.js';
import halo from './halo.js';
import twinhull from './twinhull.js';
import anvil from './anvil.js';
import tug from './tug.js';
import manta from './manta.js';
import spindle from './spindle.js';
import heron from './heron.js';
import wasp from './wasp.js';
import trident from './trident.js';
import rocinante from './rocinante.js';
import slave1 from './slave1.js';
import ebonhawk from './ebonhawk.js';
import falcon from './falcon.js';
import enterprise from './enterprise.js';
import arwing from './arwing.js';
import milano from './milano.js';
import naboo from './naboo.js';
import dodgers from './dodgers.js';
import hailmary from './hailmary.js';
import ranger from './ranger.js';
import endurance from './endurance.js';
import invisiblejet from './invisiblejet.js';
import tardis from './tardis.js';
import tardis2 from './tardis2.js';
import irongiant from './irongiant.js';
import serenity from './serenity.js';
import tie from './tie.js';
import planetexpress from './planetexpress.js';
import razorcrest from './razorcrest.js';
import bebop from './bebop.js';

export const SHIPS = [kestrel, mule, lancer, halo, twinhull, anvil, tug, manta, spindle, heron, wasp, trident, rocinante, slave1, ebonhawk, falcon, enterprise, arwing, milano, naboo, dodgers, hailmary, ranger, endurance, invisiblejet, tardis, irongiant, serenity, tie, planetexpress, razorcrest, bebop, tardis2];

// One ship, ready to stand on a berth. The hull is a group of its own inside the craft, so it
// can be hidden while the owner is aboard. `accent` recolours the trim, as a bay does;
// without it the ship wears its own. `livery` selects a paint scheme on ships that offer one.
// What build() returns (its moving parts) is kept on the craft for the boarding scene.
export function buildShip(id, accent, { livery } = {}) {
  const spec = SHIPS.find((ship) => ship.id === id);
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
