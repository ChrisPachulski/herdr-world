// hullglb.js under node, with no document: a hull read from a .glb comes back by its nodes'
// names on their pivots, every mesh painted, and a leg made from one of its nodes folds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { read, hull, legs, grounded } from './hullglb.js';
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
