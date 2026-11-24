// Prints each zone's triangles and lamps and each part's spent count for the Serenity's interior.
//   node .claude/walks/tally-serenity.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const load = (file) => import(pathToFileURL(path.join(root, file)).href);
const { THREE } = await load('storyboard/rig.js');
const { SHIPS } = await load('world/ships/index.js');

const spec = SHIPS.find((ship) => ship.id === 'serenity') ?? SHIPS.serenity;
const scene = new THREE.Scene();
scene.updateMatrixWorld(true);
spec.interior.build(scene, () => {});
for (const child of scene.children) {
  if (!child.userData.zone) continue;
  let triangles = 0;
  let lights = 0;
  child.traverse((item) => {
    if (item.isPointLight) lights += 1;
    if (item.isMesh && item.geometry?.attributes?.position) triangles += (item.geometry.index ? item.geometry.index.count : item.geometry.attributes.position.count) / 3;
  });
  console.log(`${child.userData.zone}: ${Math.round(triangles)} triangles, ${lights} lamps`);
}
console.log('spent', JSON.stringify(scene.userData.spent ?? {}));
