// The wardrobe's, the library's and the pool's modelled pieces and pictures (props.js, PROVENANCE): each file is a plain glTF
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
const { PARLOUR, WARDROBE, LEVEL, TABLE, ARMCHAIRS, ARMCHAIR_R, POOL } = await import('../plan.js');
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
    assert.deepEqual(json.extensionsRequired, ['EXT_meshopt_compression'], name + ' is compressed as world/blender/pack.py leaves it, and asks for nothing else');
    const made = await loadProp(name);
    assert.ok(made.triangles > 0 && made.triangles <= prop.triangles, name + ' has ' + made.triangles + ' triangles');
    for (const map of [made.material.map, made.material.roughnessMap, made.material.normalMap]) {
      assert.ok(map, name + ' has its colour, metal-rough and normal maps');
      assert.ok(map.image.width <= 1024 && map.image.height <= 1024, name + ' map ' + map.image.width);
    }
    // In metres, standing on the floor about its middle, or hung with its hook over the rail.
    const box = made.box;
    if (prop.hung) assert.ok(box.max.y > 0 && box.max.y < 0.03 && box.min.y < -0.7 && box.min.x < -0.1 && box.max.x > 0.1, name + ' hangs from its hook');
    else assert.ok(Math.abs(box.min.y) < 0.01 && Math.abs(box.min.x + box.max.x) < 0.02 && Math.abs(box.min.z + box.max.z) < 0.02, name + ' origin');
  }
});

test('each picture is a JPEG at most 1024 px and 600 KB', async () => {
  for (const name of ['carpet.jpg', 'bronze.jpg', 'rug.jpg']) {
    const url = new URL('./' + name, import.meta.url);
    assert.ok(statSync(url).size <= PICTURE_BYTES, name);
    const picture = await loadPicture(name);
    assert.ok(picture.width <= 1024 && picture.height <= 1024 && picture.width >= 512, name + ' ' + picture.width);
  }
});

test('the galleries\' row of coats is a WebP at most 3072 px and 700 KB', () => {
  const url = new URL('./coats.webp', import.meta.url);
  const bytes = readFileSync(url);
  assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP');
  assert.ok(bytes.length <= 700000, bytes.length + ' bytes');
});

const scene = new THREE.Scene();
const inner = tardis.interior.build(scene);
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

test('the clothes on the rails, the dress form, the hat stand and the outfits give way to their models, and the figure in the mirror wears them', () => {
  const coats = [];
  scene.traverse((child) => child.name === 'wardrobe-coats' && coats.push(child));
  assert.equal(coats.length, 14, 'one mesh for each cut');
  assert.ok(coats.reduce((sum, mesh) => sum + mesh.count, 0) > 200, 'the rails are full');
  let old = 0;
  scene.traverse((child) => { if (child.name === 'tardis-wardrobe-front-row' || child.name === 'standin') old += 1; });
  assert.equal(old, 0, 'no hand-built coat or outfit is left');
  assert.ok(scene.getObjectByName('wardrobe-dress-form')?.isMesh && scene.getObjectByName('wardrobe-hatstand')?.isMesh);
  for (const id of ['pinstripe', 'blue', 'leather', 'cricket', 'scarf', 'eleventh']) {
    assert.equal(scene.getObjectByName('wardrobe-fit-' + id).parent.name, 'wardrobe-outfit-' + id, id + ' hangs where it is tried on');
    assert.equal(scene.getObjectByName('wardrobe-worn-' + id).visible, false, id + ' is not worn yet');
  }
  assert.equal(scene.getObjectByName('wardrobe-worn-own').visible, true, 'the owner is in their own clothes');
});

test('the fez goes from its block to the head of the figure in the mirror, over whatever is worn, and back', () => {
  const control = tardis.interior.controls.find(({ part }) => part === 'find:fez');
  const [block, worn] = [inner.eggs.finds.fez.own, inner.wardrobe.figure.fez];
  assert.ok(scene.getObjectByName('find:fez'), 'it is in the room');
  assert.equal(control.tip(inner), 'This one is a fez. Fezzes are cool');
  assert.deepEqual([block.visible, worn.visible], [true, false]);
  for (const p of [0, 0.5, 1]) control.move(p, inner, { count: 1, on: true });
  assert.deepEqual([block.visible, worn.visible], [false, true]);
  assert.equal(control.tip(inner), 'The fez: put it back');
  for (const p of [0, 0.5, 1]) control.move(p, inner, { count: 2, on: false });
  assert.deepEqual([block.visible, worn.visible, block.position.length() < 1e-9], [true, false, true]);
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

// The library's: the corners of each placed copy's box in the room's own frame (through every
// group it hangs in), and in the reading table's frame (x along it, z across, from its middle).
const BOARD = LEVEL + 0.85;                         // the table's top (library.js)
const zoneOf = (mesh) => { let at = mesh; while (at && !at.userData?.zone) at = at.parent; return at; };
function roomCorners(mesh, k) {
  scene.updateMatrixWorld(true);
  const matrix = new THREE.Matrix4();
  if (mesh.isInstancedMesh) mesh.getMatrixAt(k, matrix);
  matrix.premultiply(mesh.matrixWorld).premultiply(zoneOf(mesh).matrixWorld.clone().invert());
  const box = mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox() ?? mesh.geometry.boundingBox;
  const out = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) out.push(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
  return out;
}
const onTable = (p) => {
  const [dx, dz] = [p.x - TABLE.at[0], p.z - TABLE.at[1]];
  return { u: dx * Math.cos(TABLE.turn) - dz * Math.sin(TABLE.turn), v: dx * Math.sin(TABLE.turn) + dz * Math.cos(TABLE.turn), y: p.y };
};

test('the library\'s hand-built table, chairs, armchairs, globe, lamps and books give way to its models once they are read', () => {
  for (const name of ['table', 'chairs', 'books', 'armchairs']) {
    assert.ok(before.has('tardis-library-standin-' + name), name + ' stand-in was built');
    assert.equal(scene.getObjectByName('tardis-library-standin-' + name), undefined, name + ' stand-in is gone');
  }
  for (const [name, count] of [['table', 1], ['chairs', 3], ['armchairs', 3], ['globe-model', 1], ['lamp-0', 1], ['lamp-1', 1], ['books', 1]]) {
    const mesh = scene.getObjectByName('tardis-library-' + name);
    assert.ok(!before.has('tardis-library-' + name), name + ' was not built at once');
    assert.ok(mesh?.isMesh, name + ' is in the room');
    assert.equal(mesh.isInstancedMesh ? mesh.count : 1, count, name + ' copies, one mesh');
  }
  // The globe's and the lamps' own groups hold the models and nothing hand-built but each lamp's bulb and halo.
  assert.deepEqual(scene.getObjectByName('tardis-library-globe').children.map((child) => child.name), ['tardis-library-globe-model']);
  assert.equal(scene.getObjectByName('tardis-library-lamp').children.filter((child) => child.isMesh && !child.name && child.geometry.type !== 'SphereGeometry').length, 0, 'the hand-built lamp is gone');
});

test('each of the library\'s models stands within the plan\'s footprint for it', () => {
  const [hx, hz] = TABLE.half;
  // The table on its own footprint, from the floor to its top.
  for (const p of roomCorners(scene.getObjectByName('tardis-library-table'), 0).map(onTable)) {
    assert.ok(Math.abs(p.u) <= hx + SLACK && Math.abs(p.v) <= hz + SLACK, 'table reaches ' + p.u.toFixed(3) + ', ' + p.v.toFixed(3));
    assert.ok(p.y > LEVEL - 0.02 && p.y < BOARD + SLACK, 'table from the floor to its top');
  }
  // The chairs inside the table's block (plan.js: its half grown 0.1 along and 0.55 across).
  for (let k = 0; k < 3; k += 1) {
    for (const p of roomCorners(scene.getObjectByName('tardis-library-chairs'), k).map(onTable)) {
      assert.ok(Math.abs(p.u) <= hx + 0.1 && Math.abs(p.v) <= hz + 0.55, 'chair ' + k + ' reaches ' + p.u.toFixed(3) + ', ' + p.v.toFixed(3));
      assert.ok(p.y > LEVEL - 0.02, 'chair ' + k + ' on the floor');
    }
  }
  // The armchairs, full size, each within its place (plan.js blocks each at ARMCHAIR_R and the clearance).
  ARMCHAIRS.forEach(({ at: [x, z] }, k) => {
    const tall = Math.max(...roomCorners(scene.getObjectByName('tardis-library-armchairs'), k).map((p) => p.y)) - LEVEL;
    assert.ok(tall > 1.1 && tall < 1.25, 'armchair ' + k + ' stands ' + tall.toFixed(2) + ' m high');
    for (const p of roomCorners(scene.getObjectByName('tardis-library-armchairs'), k)) {
      assert.ok(Math.hypot(p.x - x, p.z - z) <= ARMCHAIR_R + SLACK, 'armchair ' + k + ' reaches ' + Math.hypot(p.x - x, p.z - z).toFixed(3));
      assert.ok(p.y > LEVEL - 0.02, 'armchair ' + k + ' on the floor');
    }
  });
  // The globe, the lamps and the books on the table's top, within it.
  for (const [name, count] of [['globe-model', 1], ['lamp-0', 1], ['lamp-1', 1], ['books', 1]]) {
    for (let k = 0; k < count; k += 1) {
      for (const p of roomCorners(scene.getObjectByName('tardis-library-' + name), k).map(onTable)) {
        assert.ok(Math.abs(p.u) <= hx && Math.abs(p.v) <= hz, name + ' ' + k + ' reaches ' + p.u.toFixed(3) + ', ' + p.v.toFixed(3));
        assert.ok(p.y > BOARD - 0.02, name + ' ' + k + ' stands on the top');
      }
    }
  }
});

// The pool's: the corners' palms and the bench under the roundel on the far wall (pool.js furnish).
const POTS = [-1, 1].flatMap((sz) => [-1, 1].map((sx) => [POOL.at[0] + sx * (POOL.half[0] - 0.45), POOL.at[1] - sz * (POOL.half[1] - 0.45)]));
const POT_REACH = 0.28;                             // the pot's footprint in plan.js (pots)
const POT_TALL = 0.6;                               // metres: what of a palm is its pot

test('the pool\'s hand-built palms and bench give way to their models once they are read', () => {
  for (const name of ['palms', 'bench']) {
    assert.ok(before.has('tardis-pool-standin-' + name), name + ' stand-in was built');
    assert.equal(scene.getObjectByName('tardis-pool-standin-' + name), undefined, name + ' stand-in is gone');
  }
  for (const [name, count] of [['palm', 4], ['bench', 1]]) {
    const mesh = scene.getObjectByName('tardis-pool-' + name);
    assert.ok(!before.has('tardis-pool-' + name), name + ' was not built at once');
    assert.ok(mesh?.isMesh, name + ' is in the room');
    assert.equal(mesh.isInstancedMesh ? mesh.count : 1, count, name + ' copies, one mesh');
  }
});

test('each of the pool\'s palms stands in its pot\'s footprint, each turned its own way, and the bench within its block, off the far wall', () => {
  const palms = scene.getObjectByName('tardis-pool-palm');
  scene.updateMatrixWorld(true);
  const into = zoneOf(palms).matrixWorld.clone().invert();
  const position = palms.geometry.attributes.position;
  const turns = new Set();
  for (let k = 0; k < palms.count; k += 1) {
    const matrix = new THREE.Matrix4();
    palms.getMatrixAt(k, matrix);
    matrix.premultiply(palms.matrixWorld).premultiply(into);
    turns.add(new THREE.Euler().setFromRotationMatrix(matrix, 'YXZ').y.toFixed(2));
    const feet = [];
    for (let i = 0; i < position.count; i += 1) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix);
      if (p.y < LEVEL + POT_TALL) feet.push(p);
    }
    const pot = POTS.find(([x, z]) => feet.every((p) => Math.hypot(p.x - x, p.z - z) <= POT_REACH + SLACK));
    assert.ok(pot, 'palm ' + k + ' stands within a pot\'s footprint');
    assert.ok(Math.min(...feet.map((p) => p.y)) > LEVEL - 0.02, 'palm ' + k + ' on the floor');
  }
  assert.equal(turns.size, 4, 'each palm turned its own way');
  const [cx, z0] = [POOL.at[0], POOL.at[1] - POOL.half[1]];
  for (const p of roomCorners(scene.getObjectByName('tardis-pool-bench'), 0)) {
    assert.ok(Math.abs(p.x - cx) <= 1.65 + SLACK && p.z >= z0 + 0.02 && p.z <= z0 + 0.86 + SLACK, 'bench reaches ' + (p.x - cx).toFixed(3) + ', ' + (p.z - z0).toFixed(3));
    assert.ok(p.y > LEVEL - 0.02, 'bench on the floor');
  }
});
