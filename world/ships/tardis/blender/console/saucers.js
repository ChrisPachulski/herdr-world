// The time rotor's two saucers with their paint crazed in Blender (saucers.py beside this file
// writes saucers.glb and its two maps): the first saucers' own shape, triangle for triangle, on
// Blender's unwrap, with the crazing, the chips and the grime baked into a colour map and the
// cracks into a normal map. The plates keep the first build's material, its glow and its flight
// wash, with the new maps in place of the drawn one.
import { THREE } from '../../../../../storyboard/rig.js';
import { parse, unpack } from '../../../glb.js';

const MODEL = new URL('./saucers.glb', import.meta.url);
const ONDISK = MODEL.protocol === 'file:';
// The file is packed as every model here is (world/blender/pack.mjs), so it is unpacked first.
const BYTES = await unpack(ONDISK
  ? new Uint8Array((await import('node:fs')).readFileSync(MODEL))
  : new Uint8Array(await (await fetch(MODEL)).arrayBuffer()));

// The first saucers: console.js's two eight-point lathes that start 2 cm out from the middle.
const first = (o) => o.isMesh && o.geometry.type === 'LatheGeometry'
  && o.geometry.parameters.points.length === 8 && o.geometry.parameters.points[0].x === 0.02;

export function saucers(scene) {
  const was = [];
  scene.traverse((o) => { if (first(o)) was.push(o); });
  const grown = {};
  for (const node of parse(BYTES, () => null)) node.traverse((o) => { if (o.isMesh) grown[o.name] = o.geometry; });
  if (!was.length) return [];
  const mat = was[0].material.clone();
  if (!ONDISK) {
    const load = (name, srgb) => {
      const tex = new THREE.TextureLoader().load(new URL(name, import.meta.url).href);
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    mat.map = load('./saucers-color.jpg', true);
    mat.emissiveMap = mat.map;
    mat.normalMap = load('./saucers-normal.jpg', false);
  }
  mat.needsUpdate = true;
  was.forEach((mesh, k) => {
    if (!grown['saucer' + k]) return;
    mesh.geometry.dispose();
    mesh.geometry = grown['saucer' + k];
    mesh.material = mat;
  });
  return was;
}
