// hullglb.js under node, with no document: a hull read from a .glb comes back by its nodes'
// names on their pivots, every mesh painted, and a leg made from one of its nodes folds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { read, hull, legs, grounded, gathered, charted, shareOf, copied } from './hullglb.js';
import { stanceOf, setGear } from './index.js';

const MODEL = new URL('./tardis/blender/box/box.glb', import.meta.url);
const BYTES = await read(MODEL);

// The nodes of the .glb as its JSON names them.
function nodesOf(url) {
  const bytes = readFileSync(url);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')).nodes;
}

const PAINTS = {
  blue: { color: '#1B3D6E', kind: 'paint' },
  steel: { color: '#8A9099', kind: 'metal' },
  window: { color: '#0A0E14', kind: 'glass' },
  lamp: { color: '#EAF4FF', kind: 'lamp' },
};

test('nothing here needs a document', () => {
  assert.equal(typeof document, 'undefined');
  assert.equal(typeof window, 'undefined');
});

test('every node comes back by its name, on its pivot', () => {
  const g = new THREE.Group();
  const { root, nodes } = hull(g, BYTES, PAINTS);
  assert.equal(root.parent, g);
  for (const node of nodesOf(MODEL)) {
    const got = nodes[node.name];
    assert.ok(got, 'no node ' + node.name);
    const at = node.translation ?? [0, 0, 0];
    at.forEach((value, i) => assert.ok(Math.abs(got.position.getComponent(i) - value) < 1e-6, node.name + ' is off its pivot'));
  }
});

test('every mesh has a material, and lamps and glass cast no shadow', () => {
  const g = new THREE.Group();
  const warned = [];
  const warn = console.warn;
  console.warn = (...line) => warned.push(line);
  hull(g, BYTES, { ...PAINTS, other: { color: '#555555' } });
  console.warn = warn;
  let meshes = 0;
  g.traverse((child) => {
    if (!child.isMesh) return;
    meshes += 1;
    assert.ok(child.material?.isMaterial, child.name + ' has no material');
    const kind = child.material.userData.kind;
    assert.equal(child.castShadow, kind !== 'lamp' && kind !== 'glass', child.name + ' casts a shadow wrongly');
    assert.ok(child.geometry.attributes.color, child.name + ' carries no shade');
  });
  assert.ok(meshes > 0);
  assert.equal(warned.length, 0, 'warned under node');
});

test('two hulls from one model share its geometry', () => {
  const [a, b] = [new THREE.Group(), new THREE.Group()];
  const one = hull(a, BYTES, PAINTS);
  const two = hull(b, BYTES, PAINTS);
  assert.equal(one.nodes.left.geometry, two.nodes.left.geometry);
  assert.notEqual(one.nodes.left, two.nodes.left);
});

test('a leg made from a node folds, and ground equipment is marked', () => {
  const craft = new THREE.Group();
  const shell = new THREE.Group();
  craft.add(shell);
  const made = hull(shell, BYTES, PAINTS, { scale: 2 });
  const before = made.nodes.left.getWorldPosition(new THREE.Vector3());
  const { left } = legs(made, { left: [0, 3, 0] });
  grounded(made, ['right']);
  craft.userData = { hull: shell, parts: {} };
  craft.updateMatrixWorld(true);
  assert.ok(made.nodes.left.getWorldPosition(new THREE.Vector3()).distanceTo(before) < 1e-6, 'the leg moved when it was marked');
  const stance = stanceOf(craft);
  assert.equal(stance.gear.length, 1);
  assert.equal(stance.ground.length, 1);
  setGear(craft, 1);
  assert.equal(left.visible, false);
  assert.ok(left.scale.x < 0.01);
  setGear(craft, 0);
  assert.equal(left.visible, true);
  assert.equal(left.scale.x, 1);
});

// Plating: what can be told of it with no page to draw in.
test('under node a plated paint is drawn as its plain one, asked for once', () => {
  let asked = 0;
  const own = new THREE.MeshBasicMaterial({ color: '#123456' });
  const paints = {
    ...PAINTS,
    blue: { plain: () => { asked += 1; return own; }, plated: { finish: 'polished' } },
    steel: { color: '#8A9099', kind: 'metal', plated: {} },
  };
  const [plain, plated] = [new THREE.Group(), new THREE.Group()];
  hull(plain, BYTES, PAINTS);
  const made = hull(plated, BYTES, paints);
  hull(new THREE.Group(), BYTES, paints);
  assert.equal(asked, 1);
  assert.equal(made.plated, null);
  const meshes = (g) => { const list = []; g.traverse((o) => o.isMesh && list.push(o)); return list; };
  const [a, b] = [meshes(plain), meshes(plated)];
  assert.ok(b.some((mesh) => mesh.userData.surface.paint === 'blue'));
  b.forEach((mesh, i) => {
    assert.equal(mesh.geometry, a[i].geometry, 'its shape was changed');
    if (mesh.userData.surface.paint === 'blue') assert.equal(mesh.material, own);
    if (mesh.userData.surface.paint === 'steel') assert.equal(mesh.material.userData.kind, 'metal');
  });
});

// Every triangle of a shape: its three corners, and what `name` holds at them.
const facesOf = (geometry, name) => Array.from({ length: geometry.index.count / 3 }, (_, t) => [0, 1, 2].map((k) => {
  const attribute = geometry.attributes[name];
  return Array.from({ length: attribute.itemSize }, (__, j) => attribute.getComponent(geometry.index.getX(t * 3 + k), j));
}));

test('a layout is laid on a hull without a triangle more or moved, and none is smeared across a turn', () => {
  const drum = new THREE.CylinderGeometry(1, 1, 4, 24).rotateX(Math.PI / 2);   // along z
  const box = new THREE.BoxGeometry(2, 1, 3).deleteAttribute('normal');
  box.setAttribute('normal', new THREE.BoxGeometry(2, 1, 3).attributes.normal);
  const cases = [
    [drum, { from: 'round', about: [[0, 0, 1]] }],
    [box, {}],
    [drum.clone(), { from: 'side' }],
    [box.clone(), { from: 'above' }],
  ];
  for (const [shape, how] of cases) {
    const made = charted(shape, new THREE.Matrix4(), how, 0.5);
    assert.deepEqual(facesOf(made, 'position'), facesOf(shape, 'position'), how.from);
    assert.equal(charted(shape, new THREE.Matrix4(), how, 0.5), made, 'charted twice');
    assert.equal(shape.attributes.uv1, undefined, 'the model\'s own shape was changed');
    const at = facesOf(made, 'position');
    facesOf(made, 'uv1').forEach((uv, t) => {
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
        const far = Math.hypot(...at[t][i].map((v, k) => v - at[t][j][k])) / (0.5 * 6);
        assert.ok(Math.hypot(uv[i][0] - uv[j][0], uv[i][1] - uv[j][1]) <= far * 1.5 + 1e-6, `${how.from}: a face is stretched`);
      }
    });
  }
});

test('a mirrored layout reads the same on both sides', () => {
  const wing = new THREE.PlaneGeometry(8, 4, 8, 2).rotateX(-Math.PI / 2);
  const made = charted(wing, new THREE.Matrix4(), { layout: { a: [-4, 4], b: [-2, 2], mirrored: true } }, 1);
  const { position, uv1 } = made.attributes;
  for (let i = 0; i < position.count; i += 1) {
    assert.ok(Math.abs(uv1.getX(i) - position.getX(i) / 4) < 1e-6);
    assert.ok(Math.abs(uv1.getY(i) - (position.getZ(i) + 2) / 4) < 1e-6);
  }
});

test("a ship's pictures are held to its budget", () => {
  const mb = (list) => list.reduce((sum, [w, h]) => sum + (w * h * 16) / 3 / 1e6, 0);
  const [wanted, held] = [[[2048, 1536], [1024, 1024]], [[512, 512]]];
  assert.equal(shareOf([[256, 256]], [], 20), 1, 'a small one was made smaller');
  const k = shareOf(wanted, held, 12);
  assert.ok(k < 1);
  const all = mb([...held, ...wanted.map((size) => size.map((v) => v * k))]);
  assert.ok(all <= 12 && all > 11.5, 'came to ' + all);
});

test('lines are gathered from drawing functions, closed where they are closed', () => {
  const lines = gathered((line) => line([[0, 0], [1, 0]]), (line) => line([[0, 0], [1, 0], [1, 1]], true));
  assert.deepEqual(lines, [[[0, 0], [1, 0]], [[0, 0], [1, 0], [1, 1], [0, 0]]]);
});

test("a copy of a hull's paint is a paint of its own, and leaves the first as it was", () => {
  const { root } = hull(new THREE.Group(), BYTES, PAINTS);
  let first = null;
  root.traverse((o) => { if (o.isMesh && o.userData.surface.paint === 'blue') first = o.material; });
  const kept = first.userData;
  const copy = copied(first);
  assert.notEqual(copy, first);
  assert.equal(copy.color.getHex(), first.color.getHex());
  assert.equal(first.userData, kept);
  assert.equal(copy.userData.kind, 'paint');
});
