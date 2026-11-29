// What of a hull still reaches down to the deck, for check.mjs and the ships' own tests. A ship
// that stands partly on its own hull beside gear that folds says where (contract.md, `rests`);
// this sorts every point of the hull under `under` metres into those over one of those places and
// those anywhere else.
import { within } from '../floorplan.js';

// `root` is the hull as it flies: the gear up, the ground equipment out of sight. `rests` are
// shapes as world/floorplan.js has them ([x, z] in the hull's coordinates). Gives the lowest
// point over each rest (null where the hull does not come down that far) and the lowest
// anywhere else as { y, at: [x, z] }, or null.
export function lowPoints(THREE, root, rests = [], under = 0.2) {
  root.updateMatrixWorld(true);
  const hidden = (object) => {
    for (let at = object; at && at !== root.parent; at = at.parent) if (!at.visible) return true;
    return false;
  };
  const found = { stray: null, rests: rests.map(() => null) };
  const point = new THREE.Vector3();
  const one = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  root.traverse((child) => {
    if (!child.isMesh || hidden(child)) return;
    const points = child.geometry.attributes.position;
    for (let copy = 0; copy < (child.isInstancedMesh ? child.count : 1); copy += 1) {
      world.copy(child.matrixWorld);
      if (child.isInstancedMesh) {
        child.getMatrixAt(copy, one);
        world.multiply(one);
      }
      for (let i = 0; i < points.count; i += 1) {
        point.fromBufferAttribute(points, i).applyMatrix4(world);
        if (!(point.y < under)) continue;
        const rest = rests.findIndex((shape) => within(shape, point.x, point.z));
        if (rest >= 0) found.rests[rest] = Math.min(found.rests[rest] ?? Infinity, point.y);
        else if (!found.stray || point.y < found.stray.y) found.stray = { y: point.y, at: [point.x, point.z] };
      }
    }
  });
  return found;
}
