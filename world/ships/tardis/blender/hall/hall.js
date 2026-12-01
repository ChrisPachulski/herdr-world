// The corridors' wall board as Blender bakes it (hall.py beside this file): the same tile
// corridors.js paints, its roundels sunk and its plates proud, laid on the walls' own material in
// place of the painted relief, so the corridors, the wardrobe and the zero room keep every triangle.
import { THREE } from '../../../../../storyboard/rig.js';

const at = (name) => new URL(name, import.meta.url).href;
const ONDISK = new URL(import.meta.url).protocol === 'file:';   // the tests build the room in node, with no image loader

// The material corridors.js surfaces() makes for the wall, known by its tint and its relief.
function isWall(material) {
  return material?.bumpScale === 1.5 && material.color?.getHexString() === 'a8b4a6' && material.emissiveMap;
}

export function hall(scene) {
  if (ONDISK) return;
  let wall = null;
  scene.traverse((o) => {
    if (!wall && o.isMesh) wall = [o.material].flat().find(isWall) ?? null;
  });
  if (!wall || wall.userData.grown) return;
  const load = (name, srgb) => {
    const tex = new THREE.TextureLoader().load(at(name));
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  };
  wall.map = load('./hall-color.jpg', true);
  wall.emissiveMap = load('./hall-glow.jpg', true);   // sRGB, as corridors.js's canvas is
  wall.normalMap = load('./hall-normal.jpg', false);
  wall.bumpMap = null;
  wall.userData.grown = true;
  wall.needsUpdate = true;
}
