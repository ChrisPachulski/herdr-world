// What the inside is built from that comes out the same every time, worked out the first time a page builds it
// and kept for every build after: numbers, and nothing of the build that made them. A mesh, a material, a texture
// or a geometry kept here would keep the whole of a dropped inside with it, so a geometry is kept as its arrays
// (numbers) and each build is given one of its own over them (solid). Nothing may write into those arrays: what
// moves its points or repaints them as it runs takes a copy, or is not kept. Each key is a constant of the code,
// so there are only ever as many as the code names.
import { THREE } from '../../../storyboard/rig.js';

const kept = new Map();
export const known = (key) => kept.get(key);
export function once(key, make) {
  if (!kept.has(key)) kept.set(key, make());
  return kept.get(key);
}

// A geometry as its numbers alone.
export const numbers = (geometry) => ({
  attributes: Object.entries(geometry.attributes).map(([name, { array, itemSize, normalized }]) => [name, array, itemSize, normalized]),
  index: geometry.index?.array ?? null,
  groups: geometry.groups.map((group) => ({ ...group })),
  box: geometry.boundingBox?.clone() ?? null,
  sphere: geometry.boundingSphere?.clone() ?? null,
});
// A geometry of a build's own over those numbers.
export function solid({ attributes, index, groups, box, sphere }) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, array, size, normalized] of attributes) geometry.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  for (const { start, count, materialIndex } of groups) geometry.addGroup(start, count, materialIndex);
  geometry.boundingBox = box?.clone() ?? null;
  geometry.boundingSphere = sphere?.clone() ?? null;
  return geometry;
}
// The geometry 'make' gives, made once: every build gets its own over the same numbers.
export const shaped = (key, make) => solid(once(key, () => numbers(make())));
