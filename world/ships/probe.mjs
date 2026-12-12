// Short ray tests in a fixed, already posed room. A merged floor or ceiling can
// span the room, so checking only a mesh's bounds still visits all its triangles
// at every footstep. Split large static meshes into local batches of indices.
// Share the original vertex data, material and transform, then let the ordinary
// raycaster decide the actual hits. Only point, distance and object are used.
import { THREE } from '../../storyboard/rig.js';

function* batches(mesh) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index?.count ?? position.count;
  if (count < 300 || Array.isArray(mesh.material) || mesh.raycast !== THREE.Mesh.prototype.raycast ||
      geometry.drawRange.start || geometry.drawRange.count < count || geometry.morphAttributes.position) {
    yield mesh;
    return;
  }
  const regions = new Map();
  const point = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let i = 0; i + 2 < count; i += 3) {
    box.makeEmpty();
    for (let k = i; k < i + 3; k++) box.expandByPoint(point.fromBufferAttribute(position, index ? index.getX(k) : k));
    box.getCenter(point).applyMatrix4(mesh.matrixWorld);
    const key = [point.x, point.y, point.z].map((v) => Math.floor(v * 2)).join(',');
    if (!regions.has(key)) regions.set(key, { box: new THREE.Box3(), indices: [] });
    const batch = regions.get(key);
    batch.box.union(box);
    for (let k = i; k < i + 3; k++) batch.indices.push(index ? index.getX(k) : k);
  }
  for (const { box, indices } of regions.values()) {
    const piece = new THREE.BufferGeometry();
    piece.setAttribute('position', position);
    piece.setIndex(indices);
    piece.boundingBox = box.expandByScalar(1e-7);
    piece.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const proxy = new THREE.Mesh(piece, mesh.material);
    proxy.layers.mask = mesh.layers.mask;
    proxy.matrixWorld.copy(mesh.matrixWorld);
    yield proxy;
  }
}

export function roomProbe(meshes) {
  const buckets = new Map();
  function eachCell(x, z, x1, z1, visit) {
    for (let i = Math.floor(Math.min(x, x1)); i <= Math.floor(Math.max(x, x1)); i++) {
      for (let j = Math.floor(Math.min(z, z1)); j <= Math.floor(Math.max(z, z1)); j++) visit(i + ',' + j);
    }
  }
  for (const original of meshes) {
    for (const mesh of batches(original)) {
      const shape = mesh.isInstancedMesh ? mesh : mesh.geometry;
      if (!shape.boundingBox) shape.computeBoundingBox();
      const box = shape.boundingBox.clone().applyMatrix4(mesh.matrixWorld).expandByScalar(1e-7);
      if (box.isEmpty()) continue;
      const entry = { mesh, box, original, seen: 0 };
      eachCell(box.min.x, box.min.z, box.max.x, box.max.z, (key) => {
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(entry);
      });
    }
  }
  const caster = new THREE.Raycaster();
  const hits = [];
  let call = 0;
  return (from, direction, far) => {
    call++;
    caster.set(from, direction);
    caster.far = far;
    let closest = null;
    eachCell(from.x, from.z, from.x + far * direction.x, from.z + far * direction.z, (key) => {
      for (const entry of buckets.get(key) ?? []) {
        if (entry.seen === call) continue;
        entry.seen = call;
        if (entry.box.distanceToPoint(from) > caster.far || !caster.ray.intersectsBox(entry.box)) continue;
        hits.length = 0;
        caster.intersectObject(entry.mesh, false, hits);
        if (hits.length && (!closest || hits[0].distance < closest.distance)) {
          closest = hits[0];
          closest.object = entry.original;
          caster.far = closest.distance;
        }
      }
    });
    return closest;
  };
}
