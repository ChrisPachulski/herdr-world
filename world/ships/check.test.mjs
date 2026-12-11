import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from './check.mjs';
import { THREE } from '../../storyboard/rig.js';

// A box is 12 triangles.
const box = () => new THREE.BoxGeometry(1, 1, 1);

test('a plain mesh counts its triangles once', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(box(), new THREE.MeshBasicMaterial()));
  assert.equal(measure(root).triangles, 12);
});

test('an instanced mesh counts its triangles once for every copy it draws', () => {
  const root = new THREE.Group();
  root.add(new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 126));
  const made = measure(root);
  assert.equal(made.triangles, 12 * 126);
  assert.equal(made.meshes, 1);
});

test('an instanced mesh drawing fewer copies than it holds counts only those it draws', () => {
  const root = new THREE.Group();
  const coats = new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 126);
  coats.count = 40;
  root.add(coats);
  assert.equal(measure(root).triangles, 12 * 40);
});

test('an unindexed instanced geometry counts its points in threes, once for every copy', () => {
  const root = new THREE.Group();
  root.add(new THREE.InstancedMesh(box().toNonIndexed(), new THREE.MeshBasicMaterial(), 3));
  assert.equal(measure(root).triangles, (36 / 3) * 3);   // 36 points make 12 triangles, three copies of them
});

test('measuring what is on show leaves out a hidden instanced mesh', () => {
  const root = new THREE.Group();
  const shown = new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 5);
  const hidden = new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 7);
  hidden.visible = false;
  root.add(shown, hidden);
  assert.equal(measure(root, true).triangles, 12 * 5);
  assert.equal(measure(root).triangles, 12 * 12);
});
