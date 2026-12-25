// The wardrobe's clothes and parlour pieces modelled elsewhere and kept here as .glb files (PROVENANCE says
// where each came from): a chaise longue, a stack of two steamer trunks, a navy frock coat on a
// mannequin and a wine coat with frogging and a belt on another; and two pictures made to tile,
// its carpet's field and its piers' bronze. The library's: its reading table, chair, wing
// armchair, globe, green-shaded reading lamp and stack of books, and its rug's picture. Each file is one mesh with one material lit as a real
// surface is: a colour map, a metal-and-roughness map and a normal map, each at most 1024 px. It is in metres, Y up, with its
// origin at the centre of its footprint on the floor. A file is read once and every copy shares
// its geometry and its material. The pool's: its palm and its bench. The room reads them after it is built, and never at the lowest
// graphics level; until a file is read, and if it cannot be, the room shows its own hand-built
// piece in its place (wardrobe.js, library.js).
//
// The bytes are fetched from the bridge in the browser and read from disk under node (hullglb.js
// read); the geometry is the ships' own reader's (glb.js parse); the maps are decoded where there
// is a page to decode them (createImageBitmap). Under node a mesh has no maps, which is all the
// triangle check asks of it.
import { THREE } from '../../../../storyboard/rig.js';
import { parse, unpack } from '../../glb.js';
import { read } from '../../hullglb.js';

// Each file, the most triangles and bytes it may have (props.test.mjs holds the files to them), and
// the turn about its upright that brings it into a piece's own frame as wardrobe.js draws one:
// along +x (its scrolled end, for the chaise), its back to +z and its front to -z, toward the room.
export const PROPS = {
  chaise: { file: 'chaise.glb', triangles: 5500, bytes: 700000, turn: Math.PI / 2 },
  trunks: { file: 'trunks.glb', triangles: 2500, bytes: 700000, turn: Math.PI / 2 },
  mannequin: { file: 'mannequin.glb', triangles: 8000, bytes: 700000, turn: Math.PI },
  mannequin2: { file: 'mannequin2.glb', triangles: 8000, bytes: 700000, turn: Math.PI },
  // The library's (library.js furnish): the table turned so its length runs along +x, the chair
  // and the armchair so their backs are to -z and they face +z; the globe, the reading lamp and
  // the stack of books as they come.
  table: { file: 'table.glb', triangles: 4000, bytes: 700000, turn: Math.PI / 2 },
  chair: { file: 'chair.glb', triangles: 2500, bytes: 400000, turn: -Math.PI / 2 },
  armchair: { file: 'armchair.glb', triangles: 5000, bytes: 700000, turn: -Math.PI / 2 },
  globe: { file: 'globe.glb', triangles: 4000, bytes: 700000, turn: 0 },
  lamp: { file: 'lamp.glb', triangles: 2500, bytes: 400000, turn: 0 },
  books: { file: 'books.glb', triangles: 1500, bytes: 400000, turn: 0 },
  // The pool's (pool.js furnish): a potted palm drawn at each of its four corners, its pot inside
  // the plan's footprint for the pot; and the slatted bench along the far wall, its length along
  // +x and its back to +z, bare (pool.js lays its towels on it).
  palm: { file: 'palm.glb', triangles: 3500, bytes: 700000, turn: 0 },
  bench: { file: 'bench.glb', triangles: 3000, bytes: 500000, turn: 0 },
  // The wardrobe's clothes, each with its front to +z. Hung from the rails, their origin at the
  // rail inside the hanger's hook (`hung`): four plain cloths the room dyes (`dyed`), and ten in
  // their own colours. Then the long coat on the dress form, the hat stand, and the outfits on
  // the rail by the mirror, which the figure in the mirror wears too, standing on their feet.
  tailcoat: { file: 'tailcoat.glb', triangles: 600, bytes: 200000, turn: 0, hung: true, dyed: true },
  greatcoat: { file: 'greatcoat.glb', triangles: 600, bytes: 200000, turn: 0, hung: true, dyed: true },
  frockcoat: { file: 'frockcoat.glb', triangles: 600, bytes: 200000, turn: 0, hung: true, dyed: true },
  gown: { file: 'gown.glb', triangles: 600, bytes: 200000, turn: 0, hung: true, dyed: true },
  duster: { file: 'duster.glb', triangles: 600, bytes: 200000, turn: 0, hung: true },
  brocade: { file: 'brocade.glb', triangles: 600, bytes: 250000, turn: 0, hung: true },
  hussar: { file: 'hussar.glb', triangles: 600, bytes: 200000, turn: 0, hung: true },
  smoking: { file: 'smoking.glb', triangles: 600, bytes: 200000, turn: 0, hung: true },
  navygold: { file: 'navygold.glb', triangles: 600, bytes: 250000, turn: 0, hung: true },
  lace: { file: 'lace.glb', triangles: 1050, bytes: 350000, turn: 0, hung: true },
  claret: { file: 'claret.glb', triangles: 600, bytes: 250000, turn: 0, hung: true },
  paisley: { file: 'paisley.glb', triangles: 600, bytes: 300000, turn: 0, hung: true },
  greengold: { file: 'greengold.glb', triangles: 600, bytes: 250000, turn: 0, hung: true },
  tweed: { file: 'tweed.glb', triangles: 600, bytes: 350000, turn: 0, hung: true },
  form: { file: 'form.glb', triangles: 5000, bytes: 700000, turn: 0 },
  hatstand: { file: 'hatstand.glb', triangles: 4000, bytes: 700000, turn: 0 },
  'fit-pinstripe': { file: 'fit-pinstripe.glb', triangles: 3000, bytes: 600000, turn: 0 },
  'fit-blue': { file: 'fit-blue.glb', triangles: 3000, bytes: 600000, turn: 0 },
  'fit-leather': { file: 'fit-leather.glb', triangles: 3000, bytes: 600000, turn: 0 },
  'fit-cricket': { file: 'fit-cricket.glb', triangles: 4500, bytes: 600000, turn: 0 },
  'fit-scarf': { file: 'fit-scarf.glb', triangles: 3000, bytes: 600000, turn: 0 },
  'fit-eleventh': { file: 'fit-eleventh.glb', triangles: 7500, bytes: 700000, turn: 0 },
  'fit-own': { file: 'fit-own.glb', triangles: 3000, bytes: 600000, turn: 0 },
};

const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

// A .glb's JSON and its binary chunk.
function chunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let json = null;
  let bin = null;
  for (let at = 12; at < bytes.byteLength;) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) json = JSON.parse(new TextDecoder().decode(body));
    else if (kind === BIN_CHUNK) bin = body;
    at += 8 + length;
  }
  return { json, bin };
}

// A texture of the file as a picture's bytes and its kind, by the texture's index.
function picture({ json, bin }, index) {
  const image = json.images[json.textures[index].source];
  const view = json.bufferViews[image.bufferView];
  const start = view.byteOffset ?? 0;
  return { type: image.mimeType, data: bin.subarray(start, start + view.byteLength) };
}

// A map from a picture, or null where there is no page to decode it. The file's own up and down:
// glTF counts v from the picture's top, as the uv here do (made()).
async function mapOf(file, index, colour) {
  if (index === undefined || typeof createImageBitmap === 'undefined') return null;
  const { type, data } = picture(file, index);
  const bitmap = await createImageBitmap(new Blob([data], { type }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const map = new THREE.Texture(bitmap);
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// One file read: its geometry, its material with its maps, its triangles and its box.
async function made(prop) {
  const bytes = await unpack(await read(new URL('./' + prop.file, import.meta.url)));   // plain, for picture()
  const file = chunks(bytes);
  const meshes = [];
  for (const node of parse(bytes, () => null)) node.traverse((child) => child.isMesh && meshes.push(child));
  if (meshes.length !== 1) throw new Error(prop.file + ' has ' + meshes.length + ' meshes, not one');
  const geometry = meshes[0].geometry;
  // glb.js turns v over for the canvases drawn here; these maps are the file's own, so back again.
  const uv = geometry.attributes.uv;
  for (let i = 1; i < uv.array.length; i += 2) uv.array[i] = 1 - uv.array[i];
  geometry.computeBoundingBox();
  const spec = file.json.materials?.[0] ?? {};
  const pbr = spec.pbrMetallicRoughness ?? {};
  const [map, worn, bumps] = await Promise.all([
    mapOf(file, pbr.baseColorTexture?.index, true),
    mapOf(file, pbr.metallicRoughnessTexture?.index, false),
    mapOf(file, spec.normalTexture?.index, false),
  ]);
  const material = new THREE.MeshStandardMaterial({ roughness: pbr.roughnessFactor ?? 1, metalness: pbr.metallicFactor ?? 1 });
  if (map) material.map = map;
  if (worn) material.roughnessMap = material.metalnessMap = worn;
  if (bumps) {
    material.normalMap = bumps;
    material.normalScale.set(1, -1);                // as three's own reader does for a mesh with no tangents
  }
  const index = geometry.index;
  return { geometry, material, triangles: (index ? index.count : geometry.attributes.position.count) / 3, box: geometry.boundingBox.clone(), turn: prop.turn };
}

// A picture beside this file (carpet.jpg, bronze.jpg), read once: a promise of an ImageBitmap, or of
// null where there is no page to decode it.
const PICTURES = new Map();
export function loadPicture(name) {
  if (!PICTURES.has(name)) {
    PICTURES.set(name, read(new URL('./' + name, import.meta.url)).then((bytes) => (typeof createImageBitmap === 'undefined' ? null : createImageBitmap(new Blob([bytes], { type: name.endsWith('.webp') ? 'image/webp' : 'image/jpeg' })))));
  }
  return PICTURES.get(name);
}

const READ = new Map();
// A prop by name, read once: a promise of { geometry, material, triangles, box, turn }.
export function loadProp(name) {
  if (!READ.has(name)) READ.set(name, made(PROPS[name]));
  return READ.get(name);
}

// The prop drawn at each of `frames` (each a Matrix4 taking the file's own frame into the room's),
// with its own material or `material`: one mesh for one frame, an instanced one for more, so
// copies cost one draw.
export function placed(prop, frames, material = prop.material) {
  if (frames.length === 1) {
    const mesh = new THREE.Mesh(prop.geometry, material);
    frames[0].decompose(mesh.position, mesh.quaternion, mesh.scale);
    return mesh;
  }
  const mesh = new THREE.InstancedMesh(prop.geometry, material, frames.length);
  frames.forEach((frame, i) => mesh.setMatrixAt(i, frame));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
