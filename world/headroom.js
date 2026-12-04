// What a raised head meets: the faces drawn round the owner on foot, gathered once for a jump
// (cabin.js) and then asked along short lines, straight up from the eye and across at the top of
// the head. The rooms' plans say where the feet go, not how high a room is (a few say it in their
// own words, the Ranger's areas as `headroom`); the faces drawn are what the eye would pass
// through, so the head is kept under those, as canopy.test.mjs keeps it under a shut canopy.
// Nothing here touches the page.
import { THREE } from '../storyboard/rig.js';

// Whether a mesh's material is drawn as something there: not hidden, not a glow of added light,
// not all but clear.
const drawn = (material) => material.visible !== false && material.blending !== THREE.AdditiveBlending && !(material.transparent && material.opacity < 0.05);

// Every face of what is drawn under `root`, in the coordinates `toFrame` takes the world to, that
// reaches into `box` ({ min: [x, y, z], max: [x, y, z] } in those coordinates): nine numbers to a
// face. A group the page hides is left out with all it holds, but for a zone's group (userData.zone),
// which the room hides and shows as the owner moves through it; so are the meshes in `skip` (a
// doorway's picture of the other side). Sprites, lines and points are not faces.
export function gatherFaces(root, toFrame, box, skip = new Set()) {
  const want = new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max));
  const out = [];
  const m = new THREE.Matrix4();
  const one = new THREE.Matrix4();
  const bounds = new THREE.Box3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const [x0, y0, z0] = box.min;
  const [x1, y1, z1] = box.max;
  const visit = (object) => {
    if (skip.has(object)) return;
    if (object !== root && !object.visible && !object.userData.zone) return;
    if (object.isMesh && !object.isSprite && [].concat(object.material).some(drawn)) {
      const geometry = object.geometry;
      const position = geometry.attributes.position;
      if (position) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const index = geometry.index;
        const n = index ? index.count : position.count;
        const copies = object.isInstancedMesh ? object.count : 1;
        for (let k = 0; k < copies; k += 1) {
          m.multiplyMatrices(toFrame, object.matrixWorld);
          if (object.isInstancedMesh) m.multiply(object.getMatrixAt(k, one) ?? one);
          if (!bounds.copy(geometry.boundingBox).applyMatrix4(m).intersectsBox(want)) continue;
          for (let i = 0; i + 2 < n; i += 3) {
            a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(m);
            b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(m);
            c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(m);
            if (Math.max(a.x, b.x, c.x) < x0 || Math.min(a.x, b.x, c.x) > x1) continue;
            if (Math.max(a.y, b.y, c.y) < y0 || Math.min(a.y, b.y, c.y) > y1) continue;
            if (Math.max(a.z, b.z, c.z) < z0 || Math.min(a.z, b.z, c.z) > z1) continue;
            out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          }
        }
      }
    }
    for (const child of object.children) visit(child);
  };
  visit(root);
  return Float32Array.from(out);
}

// How far along the line from `from` to `to` ([x, y, z] each) it first meets one of `faces`,
// from either side: metres from `from`, or Infinity when it meets none before `to`.
export function firstHit(faces, from, to) {
  const [ox, oy, oz] = from;
  let dx = to[0] - ox;
  let dy = to[1] - oy;
  let dz = to[2] - oz;
  const length = Math.hypot(dx, dy, dz);
  if (!length) return Infinity;
  dx /= length;
  dy /= length;
  dz /= length;
  const lx = Math.min(ox, to[0]);
  const hx = Math.max(ox, to[0]);
  const ly = Math.min(oy, to[1]);
  const hy = Math.max(oy, to[1]);
  const lz = Math.min(oz, to[2]);
  const hz = Math.max(oz, to[2]);
  let best = Infinity;
  for (let i = 0; i < faces.length; i += 9) {
    const ax = faces[i];
    const ay = faces[i + 1];
    const az = faces[i + 2];
    const bx = faces[i + 3];
    const by = faces[i + 4];
    const bz = faces[i + 5];
    const cx = faces[i + 6];
    const cy = faces[i + 7];
    const cz = faces[i + 8];
    if ((ax > hx && bx > hx && cx > hx) || (ax < lx && bx < lx && cx < lx)) continue;
    if ((ay > hy && by > hy && cy > hy) || (ay < ly && by < ly && cy < ly)) continue;
    if ((az > hz && bz > hz && cz > hz) || (az < lz && bz < lz && cz < lz)) continue;
    // Moller and Trumbore's test, either face.
    const e1x = bx - ax;
    const e1y = by - ay;
    const e1z = bz - az;
    const e2x = cx - ax;
    const e2y = cy - ay;
    const e2z = cz - az;
    const px = dy * e2z - dz * e2y;
    const py = dz * e2x - dx * e2z;
    const pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const sx = ox - ax;
    const sy = oy - ay;
    const sz = oz - az;
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t >= 0 && t <= length && t < best) best = t;
  }
  return best;
}
