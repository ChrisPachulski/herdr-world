// Short rays through a fixed room must find exactly the surfaces the full scene does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../storyboard/rig.js';
import { roomProbe } from './probe.mjs';

test('room probes keep the closest hit on indexed, plain, mirrored, grouped and instanced meshes', () => {
  const room = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const box = new THREE.BoxGeometry(2.1, 1.2, 1.5, 8, 7, 6);
  const plain = new THREE.Mesh(box.toNonIndexed(), material);
  plain.position.set(2, 0.5, 1);
  plain.scale.set(-1, 2, 0.8);
  plain.rotation.z = 0.4;
  const groups = new THREE.Mesh(box, Array(6).fill(material));
  groups.position.set(2, -1.5, 0);
  const repeat = new THREE.InstancedMesh(box, material, 2);
  repeat.setMatrixAt(0, new THREE.Matrix4().makeTranslation(1, 3, 0));
  repeat.setMatrixAt(1, new THREE.Matrix4().makeTranslation(-3, 0, 1));
  const indexed = new THREE.Mesh(box, material);
  indexed.rotation.y = 0.6;
  room.add(indexed, plain, groups, repeat);
  room.updateMatrixWorld(true);
  const cast = roomProbe(room.children);
  const ray = new THREE.Raycaster();
  const found = new Set();
  for (let i = 0; i < 600; i++) {
    const origin = new THREE.Vector3(Math.sin(i * 4.7) * 3.8, Math.cos(i * 0.47) * 3.5, 1.8);
    const direction = new THREE.Vector3(Math.sin(i) * 0.2, Math.cos(i) * 0.2, -1).normalize();
    const limit = 0.5 + i % 4;
    ray.set(origin, direction);
    ray.far = limit;
    const expected = ray.intersectObjects(room.children, false)[0] ?? null;
    const hit = cast(origin, direction, limit);
    assert.equal(hit?.object.id, expected?.object.id, 'ray ' + i);
    if (hit) {
      assert.ok(hit.point.distanceTo(expected.point) < 1e-7);
      assert.ok(Math.abs(hit.distance - expected.distance) < 1e-7);
      found.add(hit.object.id);
    }
  }
  assert.equal(found.size, 4);
});
