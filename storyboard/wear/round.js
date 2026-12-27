// Soft edges for any ship's parts: smooth normals over loose triangles, and a box with rounded
// edges and corners, so a lamp rolls round an edge and no part reads as a cut card.
import { THREE } from '../rig.js';

// Smooth normals for a geometry made of loose triangles: a corner shares its normal with the
// faces round it that turn less than `crease` radians from its own, the larger faces counting for
// more, so a flat stays flat and the narrow faces of a bevel roll the light round the edge.
export function smoothed(geometry, crease = 0.7) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  const at = part.attributes.position.array;
  const faces = [];
  const corners = new Map();
  for (let i = 0; i < at.length; i += 9) {
    const [bx, by, bz, cx, cy, cz] = [3, 4, 5, 6, 7, 8].map((k) => at[i + k] - at[i + (k % 3)]);
    const n = [by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx];
    const area = Math.hypot(...n);
    faces.push({ n, area });
    for (let k = 0; k < 3; k += 1) {
      const key = [0, 1, 2].map((c) => Math.round(at[i + k * 3 + c] * 2e4)).join();
      if (!corners.has(key)) corners.set(key, []);
      corners.get(key).push(i / 3 + k);
    }
  }
  const normals = new Float32Array(at.length);
  const least = Math.cos(crease);
  for (const ends of corners.values()) {
    for (const end of ends) {
      const own = faces[Math.floor(end / 3)];
      const sum = [0, 0, 0];
      for (const other of ends) {
        const { n, area } = faces[Math.floor(other / 3)];
        if (n[0] * own.n[0] + n[1] * own.n[1] + n[2] * own.n[2] < least * area * own.area) continue;
        for (let c = 0; c < 3; c += 1) sum[c] += n[c];
      }
      const long = Math.hypot(...sum) || 1;
      for (let c = 0; c < 3; c += 1) normals[end * 3 + c] = sum[c] / long;
    }
  }
  part.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return part;
}

// A box whose edges and corners are rounded to `radius`, each edge in twice `steps` faces.
export function roundedBox(w, h, d, radius, steps = 1) {
  const half = [w / 2, h / 2, d / 2];
  const r = Math.min(radius, ...half);
  // Across a face: the turn of the near edge, the flat, the turn of the far one.
  const turns = Array.from({ length: steps + 1 }, (_, i) => Math.tan((Math.PI / 4) * (1 - i / steps)));
  const across = [...turns.map((t) => [-t, -1]), ...turns.reverse().map((t) => [t, 1])];
  const positions = [];
  const normals = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      const corner = ([tu, su], [tv, sv]) => {
        const long = Math.hypot(tu, tv, 1);
        const n = [0, 0, 0];
        n[axis] = side / long;
        n[u] = tu / long;
        n[v] = tv / long;
        const p = n.map((value) => value * r);
        p[axis] += side * (half[axis] - r);
        p[u] += su * (half[u] - r);
        p[v] += sv * (half[v] - r);
        return [p, n];
      };
      for (let i = 1; i < across.length; i += 1) {
        for (let j = 1; j < across.length; j += 1) {
          const [a, b, c, e] = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([p, q]) => corner(across[p], across[q]));
          for (const [p, n] of side > 0 ? [a, b, c, a, c, e] : [a, c, b, a, e, c]) {
            positions.push(...p);
            normals.push(...n);
          }
        }
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}
