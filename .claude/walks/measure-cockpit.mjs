// Builds the Twinhull's interior without a browser and reports the pod's triangles by area,
// its point lights, and the parts its controls name.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => { kept[key] = value; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { THREE } = await import(path.join(root, 'storyboard', 'rig.js'));
const { SHIPS } = await import(path.join(root, 'world', 'ships', 'index.js'));
const spec = SHIPS.find((s) => s.id === 'twinhull');
const scene = new THREE.Scene();
const built = spec.interior.build(scene, spec.paint ?? {});
let pod = null;
scene.traverse((o) => { if (o.userData?.spentBy) pod = o; });
let tris = 0;
let lights = 0;
pod.traverse((o) => {
  if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  if (o.isPointLight) lights += 1;
});
console.log('spentBy', pod.userData.spentBy, 'pod zone triangles', Math.round(tris), 'point lights', lights);
const cockpit = await import(path.join(root, 'world', 'ships', 'twinhull', 'cockpit.js'));
for (const c of cockpit.controls) console.log(c.id, c.part, !!scene.getObjectByName(c.part));
