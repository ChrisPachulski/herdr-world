// Checks on the hall's still meshes gathered for the owner's own view (still.js): a docked ship
// drawn in a few meshes with the same triangles in the same places and every face's own paint, the
// scene left as found between drawings, a ship that moves whole kept gathered, what moves within
// it drawn by itself, shadows cast as before, and what cannot be gathered left alone.
//
//   node --test world/still.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { createStill, STILL } = await import('./still.js');
const { buildShip } = await import('./ships/index.js');

const RULES = { ...STILL.rules, budget: Infinity, steady: 1 };   // every set due is laid in the pass it falls due
const shown = (object) => {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
};
// What a drawing of `scene` would draw: its shown meshes, and their triangles where they stand,
// each as its three corners' places in the world.
function drawn(scene) {
  const meshes = [];
  scene.traverse((object) => { if (object.isMesh && shown(object)) meshes.push(object); });
  return meshes;
}
function triangles(meshes) {
  const v = new THREE.Vector3();
  const out = [];
  for (const mesh of meshes) {
    const place = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const n = index ? index.count : place.count;
    for (let i = 0; i < n; i += 3) {
      const corners = [];
      for (let c = 0; c < 3; c += 1) corners.push(...v.fromBufferAttribute(place, index ? index.getX(i + c) : i + c).applyMatrix4(mesh.matrixWorld).toArray());
      out.push(corners);
    }
  }
  return out;
}
// Whether two lists hold the same faces: each of `b` is one of `a` not yet taken, its corners in
// the same order round and within `tol` metres. Gives '' or what was not found.
function sameFaces(a, b, tol = 2e-5) {
  if (a.length !== b.length) return `${a.length} faces against ${b.length}`;
  const CELL = 0.02;
  const cellOf = (f) => [Math.floor((f[0] + f[3] + f[6]) / 3 / CELL), Math.floor((f[1] + f[4] + f[7]) / 3 / CELL), Math.floor((f[2] + f[5] + f[8]) / 3 / CELL)];
  const cells = new Map();
  a.forEach((face, k) => {
    const key = cellOf(face).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(k);
  });
  const taken = new Uint8Array(a.length);
  const alike = (f, g, turn) => {
    for (let c = 0; c < 9; c += 1) if (Math.abs(f[(c + turn * 3) % 9] - g[c]) > tol) return false;
    return true;
  };
  for (const face of b) {
    const [x, y, z] = cellOf(face);
    let found = -1;
    search: for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      for (const k of cells.get([x + dx, y + dy, z + dz].join()) ?? []) {
        if (!taken[k] && (alike(a[k], face, 0) || alike(a[k], face, 1) || alike(a[k], face, 2))) {
          found = k;
          break search;
        }
      }
    }
    if (found < 0) return 'a face drawn at ' + face.map((n) => n.toFixed(4)).join(' ') + ' is none of the ship\'s own';
    taken[found] = 1;
  }
  return '';
}
// A hall with one ship in it, and passes of the view over it.
function hall(id = 'rocinante') {
  const scene = new THREE.Scene();
  const craft = buildShip(id);
  craft.position.set(12, 0, -30);
  craft.rotation.y = 0.7;
  scene.add(craft);
  const still = createStill(scene, { rules: RULES });
  const pass = (look) => {
    still.dress();
    try {
      return look ? look() : null;
    } finally {
      still.undress();
    }
  };
  return { scene, craft, still, pass };
}

test('a docked ship is drawn in a fraction of its meshes, the same triangles in the same places', () => {
  const { scene, pass } = hall();
  scene.updateMatrixWorld(true);
  const before = drawn(scene);
  const faces = triangles(before);
  pass();
  pass();
  const after = pass(() => {
    const meshes = drawn(scene);
    return { count: meshes.length, gathered: meshes.filter((mesh) => mesh.name === 'gathered').length, faces: triangles(meshes) };
  });
  assert.ok(after.gathered > 0 && after.count * 4 < before.length, `${before.length} meshes are drawn as ${after.count}`);
  assert.equal(sameFaces(faces, after.faces), '');
});

test('between drawings the scene is as it was found: nothing hidden, nothing added', () => {
  const { scene, pass } = hall();
  scene.updateMatrixWorld(true);
  const before = drawn(scene);
  const children = scene.children.length;
  for (let k = 0; k < 4; k += 1) pass();
  assert.equal(scene.children.length, children);
  assert.deepEqual(drawn(scene), before);
  assert.equal(scene.matrixWorldAutoUpdate, true);
  let stray = 0;
  scene.traverse((object) => { if (object.name === 'gathered') stray += 1; });
  assert.equal(stray, 0, 'a gathered mesh was left in the scene');
});

test('every face keeps its own paint: colour, glow, finish and shine on its corners, the baked shade beside them', () => {
  const scene = new THREE.Scene();
  const ship = new THREE.Group();
  ship.userData.spec = { id: 'test' };
  scene.add(ship);
  const env = new THREE.Texture();
  const paints = [
    new THREE.MeshStandardMaterial({ color: '#C03020', roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.5, vertexColors: true, emissive: '#C03020', emissiveIntensity: 0.03 }),
    new THREE.MeshStandardMaterial({ color: '#8A9099', roughness: 0.4, metalness: 1, envMap: env, envMapIntensity: 0.55, vertexColors: true, emissive: '#8A9099', emissiveIntensity: 0.04 }),
  ];
  for (let i = 0; i < 6; i += 1) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(24 * 3).fill(0.25 + i * 0.1), 3));
    const mesh = new THREE.Mesh(geometry, paints[i % 2]);
    mesh.position.set(i * 2, 0, 0);
    ship.add(mesh);
  }
  const still = createStill(scene, { rules: RULES });
  still.dress(); still.undress(); still.dress();
  const made = drawn(scene);
  assert.equal(made.length, 1, 'the two paints differ only in what the corners can carry');
  const g = made[0].geometry.attributes;
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  for (let box = 0; box < 6; box += 1) {
    // lay() keeps the boxes in the order of their materials' numbers: the three of each paint together.
    const v = box * 24;
    const paint = paints[box < 3 ? 0 : 1];
    assert.ok(near(g.gatherTint.getX(v), paint.color.r) && near(g.gatherTint.getY(v), paint.color.g) && near(g.gatherTint.getZ(v), paint.color.b), 'colour');
    assert.ok(near(g.gatherGlow.getX(v), paint.emissive.r * paint.emissiveIntensity), 'glow');
    assert.ok(near(g.gatherFinish.getX(v), paint.roughness) && near(g.gatherFinish.getY(v), paint.metalness), 'finish');
    assert.ok(near(g.gatherShine.getX(v), paint.envMapIntensity), 'shine');
  }
  const shades = new Set(Array.from({ length: 6 }, (_, box) => g.color.getX(box * 24).toFixed(2)));
  assert.equal(shades.size, 6, 'each box keeps its own baked shade');
  assert.equal(made[0].material.vertexColors, true);
  assert.equal(made[0].material.envMapIntensity, 1);
  still.undress();
});

test('a ship that moves whole stays gathered and its gathered meshes go with it', () => {
  const { scene, craft, pass } = hall('kestrel');
  pass();
  pass();
  const count = pass(() => drawn(scene).length);
  for (let step = 1; step <= 5; step += 1) {
    craft.position.x += 1.5;
    craft.position.y += 0.4;
    craft.rotation.y += 0.11;
    const now = pass(() => {
      const meshes = drawn(scene);
      return { count: meshes.length, faces: triangles(meshes) };
    });
    assert.equal(now.count, count, 'the ship came apart as it moved, at step ' + step);
    scene.updateMatrixWorld(true);
    assert.equal(sameFaces(triangles(drawn(scene)), now.faces, 1e-4), '', 'its gathered meshes are not where its own meshes are, at step ' + step);
  }
});

test('what moves within a ship is drawn by itself, the rest stays gathered', () => {
  const { scene, craft, pass } = hall('rocinante');
  pass();
  pass();
  const count = pass(() => drawn(scene).length);
  const part = craft.userData.hull.getObjectByName('cargo_lid');
  assert.ok(part, 'the hull has no cargo_lid to move');
  let pieces = 0;
  part.traverse((object) => { if (object.isMesh) pieces += 1; });
  for (let step = 0; step < 6; step += 1) {
    part.rotation.x += 0.05;
    pass();
  }
  scene.updateMatrixWorld(true);
  const faces = triangles(drawn(scene));
  const now = pass(() => {
    const meshes = drawn(scene);
    return { count: meshes.length, loose: meshes.filter((mesh) => mesh.name !== 'gathered' && part.getObjectById(mesh.id)).length, faces: triangles(meshes) };
  });
  assert.equal(now.loose, pieces, 'the lid\'s own pieces are drawn by themselves');
  assert.ok(now.count < count + pieces + 8, `${now.count} meshes drawn, from ${count}`);
  assert.equal(sameFaces(faces, now.faces), '');
});

test('a gathered mesh casts a shadow only if its meshes did, and see-through or labelled meshes are left alone', () => {
  const scene = new THREE.Scene();
  const LABELS = 3;
  const paint = new THREE.MeshStandardMaterial({ color: '#445566' });
  const glass = new THREE.MeshStandardMaterial({ color: '#445566', transparent: true, opacity: 0.4 });
  const box = (material, x, cast) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.position.x = x;
    mesh.castShadow = cast;
    scene.add(mesh);
    return mesh;
  };
  for (let i = 0; i < 4; i += 1) box(paint, i * 2, true);
  for (let i = 0; i < 3; i += 1) box(paint, 20 + i * 2, false);
  const panes = [box(glass, 40, false), box(glass, 42, false)];
  const sign = box(paint, 50, false);
  sign.layers.enable(LABELS);
  const still = createStill(scene, { labels: LABELS, rules: RULES });
  still.dress(); still.undress(); still.dress();
  const made = drawn(scene);
  const gathered = made.filter((mesh) => mesh.name === 'gathered');
  assert.deepEqual(gathered.map((mesh) => [mesh.castShadow, mesh.geometry.index.count / 36]).sort(), [[false, 3], [true, 4]]);
  for (const mesh of [...panes, sign]) assert.ok(made.includes(mesh), 'a mesh that cannot be gathered was hidden');
  assert.equal(made.length, 2 + 3);
  still.undress();
});
