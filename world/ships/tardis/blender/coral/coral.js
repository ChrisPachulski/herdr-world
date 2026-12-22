// The console room's coral struts and the console's six legs as Blender grows them on (coral.py
// beside this file writes coral.glb and its two maps): the inside's own coral given the set's long
// tendons and swellings, baked onto pieces about as light as the first build's, so the room keeps
// its budget. Each piece keeps the first build's material, so the room's light, its flight wash and
// the coral's own glow go on as before; the tendons come from the normal map, the crevices' shade
// from the occlusion map, which darkens the coral's own glow there too.
import { THREE } from '../../../../../storyboard/rig.js';
import { parse, unpack } from '../../../glb.js';

const MODEL = new URL('./coral.glb', import.meta.url);
const ONDISK = MODEL.protocol === 'file:';
// The file is packed as every model here is (world/blender/pack.mjs), so it is unpacked first.
const BYTES = await unpack(ONDISK
  ? new Uint8Array((await import('node:fs')).readFileSync(MODEL))
  : new Uint8Array(await (await fetch(MODEL)).arrayBuffer()));
const SKINS = ['sand', 'coral', 'dark'];            // the order coral.js adds them to the room

// coral.js's three skins: the only vertex-coloured meshes whose bump it raises to 1.8.
const strut = (o) => o.isMesh && o.material.vertexColors && o.material.bumpScale === 1.8;
// The console's six legs: the sand clone console.js lights a little, #6E6048 at 0.16.
const leg = (o) => o.isMesh && o.material.emissive?.getHexString() === '6e6048' && Math.abs(o.material.emissiveIntensity - 0.16) < 1e-6;

let maps = null;
function mapsOnce() {
  if (maps || ONDISK) return maps;
  const load = (name) => {
    const tex = new THREE.TextureLoader().load(new URL(name, import.meta.url).href);
    tex.colorSpace = THREE.NoColorSpace;
    tex.channel = 1;                                // the bake's own uv, the second
    tex.anisotropy = 8;
    return tex;
  };
  maps = { normal: load('./coral-normal.jpg'), ao: load('./coral-ao.jpg') };
  return maps;
}

function dress(material) {
  const m = mapsOnce();
  if (!m || material.userData.grown) return;
  material.userData.grown = true;
  material.normalMap = m.normal;                    // the tendons; it takes the place of the tiled bump
  material.aoMap = m.ao;
  material.emissiveMap = m.ao;                      // the coral's own glow kept out of its crevices
  material.roughness = 0.62;                        // a waxy sheen down the tendons, as the set's coral catches the lamps (19, 39)
  material.needsUpdate = true;
}

export function coral(scene) {
  const struts = [];
  const legs = [];
  scene.traverse((o) => { if (strut(o)) struts.push(o); else if (leg(o)) legs.push(o); });
  if (struts.length !== SKINS.length) return [];
  const grown = {};
  for (const node of parse(BYTES, () => null)) node.traverse((o) => { if (o.isMesh) grown[o.name] = o.geometry; });
  const swap = (mesh, name) => {
    if (!grown[name]) return;
    mesh.geometry.dispose();
    mesh.geometry = grown[name];
    dress(mesh.material);
  };
  struts.forEach((mesh, k) => swap(mesh, SKINS[k]));
  legs.forEach((mesh, k) => {
    swap(mesh, 'leg' + k);
    mesh.material.vertexColors = false;             // the legs were never coloured: the export's white stands in
  });
  return [...struts, ...legs];
}
