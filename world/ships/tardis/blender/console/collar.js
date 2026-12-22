// The console's collar as Blender models it (collar.py beside this file writes collar.glb and its
// pictures): its 108 slots cut in, its grooves scored and its paint cracked and grimed in Blender,
// all baked onto tardis/console.js's own collar profile at twice its faces round. It takes the
// place of that collar's lathe and keeps its material, so the room's light and glow fall on it as
// before.
import { THREE } from '../../../../../storyboard/rig.js';
import { parse, unpack } from '../../../glb.js';

const MODEL = new URL('./collar.glb', import.meta.url);
const ONDISK = MODEL.protocol === 'file:';
// The file is packed as every model here is (world/blender/pack.mjs), so it is unpacked first.
const BYTES = await unpack(ONDISK
  ? new Uint8Array((await import('node:fs')).readFileSync(MODEL))
  : new Uint8Array(await (await fetch(MODEL)).arrayBuffer()));

// The first collar: the lathe turned from tardis/console.js's COLLAR profile, foot [1.12, 0.66].
const first = (o) => o.isMesh && o.geometry.type === 'LatheGeometry'
  && o.geometry.parameters.points.length === 15
  && o.geometry.parameters.points[0].x === 1.12 && o.geometry.parameters.points[0].y === 0.66;

export function collar(scene) {
  let was = null;
  scene.traverse((o) => { if (!was && first(o)) was = o; });
  if (!was) return null;
  let model = null;
  for (const node of parse(BYTES, () => was.material)) node.traverse((o) => { if (!model && o.isMesh) model = o; });
  was.geometry.dispose();
  was.geometry = model.geometry;
  const mat = was.material.clone();
  if (!ONDISK) {
    const load = (name, srgb) => {
      const tex = new THREE.TextureLoader().load(new URL(name, import.meta.url).href);
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    mat.map = load('./collar-color.jpg', true);
    mat.emissiveMap = mat.map;
    mat.normalMap = load('./collar-normal.jpg', false);
  }
  mat.needsUpdate = true;
  was.material = mat;
  return was;
}
