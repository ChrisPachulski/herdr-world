// Tracing a ship for the podium's projection: build it, leave out what it stands on, and
// flatten every surface and edge into plain arrays in units of its longest side. It runs in
// holoworker.js, off the page's thread, and on the page's thread where workers cannot.
// The arrays and the numbers beside them are all a worker can hand back; hologram.js makes
// them into geometry.
import { THREE } from '../storyboard/rig.js';
import { shipFacts } from './holofacts.js';
import { buildShip, hideGround } from './ships/index.js';

// The meshes a ship is seen by: everything shown, the landing gear down as it stands on
// its berth, and none of what it stands on that is not its own (the TIE's gantry, a
// cradle, a ladder; contract.md, "What it stands on"), each with its place in the ship.
export function hullParts(craft) {
  hideGround(craft);
  craft.updateMatrixWorld(true);
  const parts = [];
  craft.traverse((child) => {
    if (!child.isMesh) return;
    let shown = child.visible;
    child.traverseAncestors((up) => {
      if (!up.visible) shown = false;
    });
    if (!shown || !child.geometry.attributes.position) return;
    if (child.isInstancedMesh) {
      for (let i = 0; i < child.count; i += 1) {
        const each = new THREE.Matrix4();
        child.getMatrixAt(i, each);
        parts.push({ geometry: child.geometry, matrix: each.premultiply(child.matrixWorld) });
      }
    } else {
      parts.push({ geometry: child.geometry, matrix: child.matrixWorld });
    }
  });
  return parts;
}

// The box round those meshes, in the ship's own metres, and its size as sizes.json gives
// a size: nose and tail from the middle, half width, height and reach below the deck.
export function hullSize(parts) {
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const { geometry, matrix } of parts) {
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) bounds.expandByPoint(v.fromBufferAttribute(position, i).applyMatrix4(matrix));
  }
  return { bounds, size: { fore: bounds.max.z, aft: -bounds.min.z, half: Math.max(-bounds.min.x, bounds.max.x), tall: bounds.max.y, below: Math.max(0, -bounds.min.y) } };
}

// Every surface of a ship as triangles and every edge as line ends, with the ship centred
// over the origin, standing on it, and scaled so its longest side is 1.
export function traceShip(id) {
  const craft = buildShip(id);
  const parts = hullParts(craft);
  const { bounds, size: sizes } = hullSize(parts);
  const size = bounds.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z, 0.1);
  const centre = bounds.getCenter(new THREE.Vector3());
  const fit = new THREE.Matrix4().makeScale(1 / span, 1 / span, 1 / span).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -bounds.min.y, -centre.z));
  const faces = [];
  const normals = [];
  const lines = [];
  const place = new THREE.Matrix4();
  const turn = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const edgesOf = new Map();                        // one set of edges per geometry, however often it is placed
  for (const { geometry, matrix } of parts) {
    const position = geometry.attributes.position;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const normal = geometry.attributes.normal;
    const index = geometry.index;
    place.multiplyMatrices(fit, matrix);
    turn.getNormalMatrix(place);
    const count = index ? index.count : position.count;
    for (let k = 0; k < count; k += 1) {
      const i = index ? index.getX(k) : k;
      v.fromBufferAttribute(position, i).applyMatrix4(place);
      faces.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      normals.push(v.x, v.y, v.z);
    }
    if (!edgesOf.has(geometry)) edgesOf.set(geometry, new THREE.EdgesGeometry(geometry, 28));
    const ends = edgesOf.get(geometry).attributes.position;
    for (let i = 0; i < ends.count; i += 1) {
      v.fromBufferAttribute(ends, i).applyMatrix4(place);
      lines.push(v.x, v.y, v.z);
    }
  }
  for (const edges of edgesOf.values()) edges.dispose();
  craft.traverse((child) => {
    if (child.isMesh || child.isSprite || child.isLine || child.isPoints) {
      child.geometry?.dispose();
      for (const material of [].concat(child.material ?? [])) {
        material.map?.dispose();
        material.dispose();
      }
    }
  });
  return {
    id,
    facts: shipFacts(craft.userData.spec, sizes),
    faces: new Float32Array(faces),
    normals: new Float32Array(normals),
    lines: new Float32Array(lines),
    fit: fit.toArray(),
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
    sizes,
  };
}
