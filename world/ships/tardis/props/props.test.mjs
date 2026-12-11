// The wardrobe's modelled pieces and pictures (props.js, PROVENANCE): each file is a plain glTF
// binary of one mesh within its triangles and bytes, its maps and the pictures at most 1024 px, and
// in the room each piece stands on the plan's footprint for it in place of its hand-built stand-in.
//
//   node --test world/ships/tardis/props/props.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

// The room draws on canvases; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
// Node decodes no images: a picture is read for its size alone, from its PNG or JPEG header, as
// people.test.mjs reads a figure's maps.
globalThis.createImageBitmap ??= async (blob) => {
  const b = new Uint8Array(await blob.arrayBuffer());
  const word = (i) => (b[i] << 8) | b[i + 1];
  if (b[0] === 0x89) return { width: (word(16) << 16) | word(18), height: (word(20) << 16) | word(22), close() {} };
  for (let i = 2; i + 9 < b.length; i += 2 + word(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return { width: word(i + 7), height: word(i + 5), close() {} };
  throw new Error('a picture that is neither PNG nor JPEG');
};

const { THREE } = await import('../../../../storyboard/rig.js');
const { PROPS, loadProp, loadPicture } = await import('./props.js');
const { PARLOUR, WARDROBE, LEVEL } = await import('../plan.js');
const tardis = (await import('../../tardis.js')).default;

const PICTURE_BYTES = 600000;
const SLACK = 0.005;                                // metres: a model's own middle may sit a few millimetres off its box's

test('each props file is one mesh with one material, within its triangles and bytes, its maps at most 1024 px', async () => {
  for (const [name, prop] of Object.entries(PROPS)) {
    const url = new URL('./' + prop.file, import.meta.url);
    const bytes = readFileSync(url);
    assert.ok(statSync(url).size <= prop.bytes, name + ' is ' + statSync(url).size + ' bytes');
    const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + bytes.readUInt32LE(12))));
    assert.equal(json.meshes.length, 1, name + ' meshes');
    assert.equal(json.meshes[0].primitives.length, 1, name + ' primitives');
    assert.equal(json.materials.length, 1, name + ' materials');
    assert.deepEqual(json.extensionsRequired ?? [], [], name + ' asks for no extension');
    const made = await loadProp(name);
    assert.ok(made.triangles > 0 && made.triangles <= prop.triangles, name + ' has ' + made.triangles + ' triangles');
    for (const map of [made.material.map, made.material.roughnessMap, made.material.normalMap]) {
      assert.ok(map, name + ' has its colour, metal-rough and normal maps');
      assert.ok(map.image.width <= 1024 && map.image.height <= 1024, name + ' map ' + map.image.width);
    }
    // In metres, standing on the floor about its middle.
    const box = made.box;
    assert.ok(Math.abs(box.min.y) < 0.01 && Math.abs(box.min.x + box.max.x) < 0.02 && Math.abs(box.min.z + box.max.z) < 0.02, name + ' origin');
  }
});

test('each picture is a JPEG at most 1024 px and 600 KB', async () => {
  for (const name of ['carpet.jpg', 'bronze.jpg']) {
    const url = new URL('./' + name, import.meta.url);
    assert.ok(statSync(url).size <= PICTURE_BYTES, name);
    const picture = await loadPicture(name);
    assert.ok(picture.width <= 1024 && picture.height <= 1024 && picture.width >= 512, name + ' ' + picture.width);
  }
});

const scene = new THREE.Scene();
tardis.interior.build(scene);
const before = new Set();
scene.traverse((child) => child.name && before.add(child.name));
await scene.userData.ready;

test('the hand-built pieces stand until the models are read, and then give way to them', () => {
  for (const name of ['wardrobe-standin-chaise', 'wardrobe-standin-trunks', 'wardrobe-standin-forms']) {
    assert.ok(before.has(name), name + ' was built');
    assert.equal(scene.getObjectByName(name), undefined, name + ' is gone');
  }
  for (const name of ['wardrobe-chaise', 'wardrobe-trunks', 'wardrobe-form-0', 'wardrobe-form-1']) {
    assert.ok(!before.has(name), name + ' was not built at once');
    assert.ok(scene.getObjectByName(name)?.isMesh, name + ' is in the room');
  }
  assert.equal(scene.getObjectByName('wardrobe-trunks').count, 2, 'both trunk groups are one instanced mesh');
});

test('the second mannequin wears its own wine coat (mannequin2.glb), not a copy of the first', async () => {
  const [first, second] = [await loadProp('mannequin'), await loadProp('mannequin2')];
  assert.equal(scene.getObjectByName('wardrobe-form-0').geometry, first.geometry);
  assert.equal(scene.getObjectByName('wardrobe-form-1').geometry, second.geometry);
  assert.notEqual(first.geometry, second.geometry);
});

// The corners of a placed copy's box, in the frame of a piece standing at `at` turned to `a`
// (u along it, v across).
function cornersIn(mesh, k, at, a) {
  const matrix = new THREE.Matrix4();
  if (mesh.isInstancedMesh) mesh.getMatrixAt(k, matrix);
  else matrix.copy(mesh.updateMatrix() ?? mesh.matrix);
  const box = mesh.geometry.boundingBox;
  const out = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(matrix);
    const [dx, dz] = [p.x - at[0], p.z - at[2]];
    out.push({ u: dx * Math.cos(a) - dz * Math.sin(a), v: dx * Math.sin(a) + dz * Math.cos(a), y: p.y - at[1] });
  }
  return out;
}

test('each model stands on the floor within the plan\'s footprint for its piece', () => {
  const [cx, cz] = WARDROBE.at;
  const placeOf = ({ a, r }) => [cx + r * Math.sin(a), LEVEL, cz + r * Math.cos(a)];
  const pieces = [
    ['wardrobe-chaise', 0, PARLOUR.chaise],
    ['wardrobe-trunks', 0, PARLOUR.trunks],
    ['wardrobe-trunks', 1, PARLOUR.cases],
  ];
  for (const [name, k, spec] of pieces) {
    const at = placeOf(spec);
    for (const { u, v, y } of cornersIn(scene.getObjectByName(name), k, at, spec.a + (spec.turn ?? 0))) {
      assert.ok(Math.abs(u) <= spec.half[0] + SLACK && Math.abs(v) <= spec.half[1] + SLACK, name + ' ' + k + ' reaches ' + u.toFixed(3) + ', ' + v.toFixed(3));
      assert.ok(y > -0.02, name + ' stands on the floor');
    }
  }
  PARLOUR.forms.forEach((spec, k) => {
    const at = placeOf(spec);
    for (const { u, v } of cornersIn(scene.getObjectByName('wardrobe-form-' + k), 0, at, spec.a)) assert.ok(Math.hypot(u, v) <= 0.5 * (spec.grow ?? 1) + SLACK, 'form ' + k);
  });
});
