import { THREE } from '../../../storyboard/rig.js';

// Mesh.raycast checks the mesh bounds first. Group consecutive triangles below that
// root so rejecting a leaf skips 64 triangles without changing the order of hits.
const leafSize = 3 * 64;
const vertexCount = geometry => geometry.index?.count ?? geometry.attributes.position.count;

function buildLeafBounds(geometry, box, vertex) {
  const count = vertexCount(geometry);
  const bounds = new Float64Array(6 * Math.ceil(count / leafSize));
  for (let first = 0, offset = 0; first < count; first += leafSize, offset += 6) {
    box.makeEmpty();
    const end = Math.min(first + leafSize, count);
    for (let i = first; i < end; i++) {
      const index = geometry.index ? geometry.index.getX(i) : i;
      box.expandByPoint(vertex.fromBufferAttribute(geometry.attributes.position, index));
    }
    box.expandByScalar(1e-9);
    box.min.toArray(bounds, offset);
    box.max.toArray(bounds, offset + 3);
  }
  return bounds;
}

export function indexProbeMeshes(meshes) {
  const leaves = new WeakMap();
  const box = new THREE.Box3();
  const vertex = new THREE.Vector3();
  const native = THREE.Mesh.prototype;

  // The vendored Mesh.raycast supplies the local ray after its bounds checks.
  function intersectLeaves(caster, hits, ray) {
    const geometry = this.geometry;
    let bounds = leaves.get(geometry);
    if (!bounds) {
      bounds = buildLeafBounds(geometry, box, vertex);
      leaves.set(geometry, bounds);
    }
    const { start, count } = geometry.drawRange;
    const end = Math.min(start + count, vertexCount(geometry));
    try {
      for (let first = 0, offset = 0; first < end; first += leafSize, offset += 6) {
        if (first + leafSize <= start) continue;
        box.min.fromArray(bounds, offset);
        box.max.fromArray(bounds, offset + 3);
        if (!ray.intersectsBox(box)) continue;
        const from = Math.max(first, start);
        geometry.setDrawRange(from, Math.min(first + leafSize, end) - from);
        native._computeIntersections.call(this, caster, hits, ray);
      }
    } finally {
      geometry.setDrawRange(start, count);
    }
  }

  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    if (vertexCount(geometry) <= leafSize || Array.isArray(mesh.material) || mesh.raycast !== native.raycast ||
        mesh._computeIntersections !== native._computeIntersections || geometry.morphAttributes.position ||
        geometry.drawRange.start % 3 !== 0) continue;
    mesh._computeIntersections = intersectLeaves;
  }
}
