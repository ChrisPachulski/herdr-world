// Checks on the crew's two Blender models and on how the page stands them.
//
//   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { parse } from '../ships/glb.js';
import { astromech, protocol, stance, LEAN } from './model.js';

const box = (object) => new THREE.Box3().setFromObject(object, true);
const meshes = (kind) => {
  const found = [];
  for (const node of parse(new Uint8Array(readFileSync(new URL('./' + kind + '.glb', import.meta.url))), (m) => ({ name: m.name }))) node.traverse((child) => child.isMesh && found.push(child));
  return found;
};

// Twelve of them are drawn at once, and every surface is multiplied by its baked shade: a model
// written without it would be drawn unshaded, and one that has grown would slow the hall.
for (const [kind, most] of [['astromech', 40000], ['protocol', 46000]]) {
  test('the ' + kind + ' model carries its baked shade on every surface and stays within its triangles', () => {
    const all = meshes(kind);
    assert.ok(all.length > 0);
    for (const mesh of all) assert.ok(mesh.geometry.attributes.color, mesh.name + ' (' + mesh.material.name + ') has no baked shade');
    const triangles = all.reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0);
    assert.ok(triangles <= most, kind + ' has ' + triangles + ' triangles, over ' + most);
  });
}

test('an astromech stands 1.09 m tall on two feet, its centre leg drawn up out of sight', () => {
  const droid = astromech('#DDE1E6', '#1F3E9E');
  droid.frame.position.y = -stance(droid, 0);
  droid.root.updateMatrixWorld(true);
  assert.equal(droid.centre.leg.visible, false);
  for (const { foot } of droid.legs) assert.ok(Math.abs(box(foot).min.y) < 0.003, 'an outer foot is off the floor by ' + box(foot).min.y);
  const top = box(droid.head).max.y;
  assert.ok(top > 1.08 && top < 1.14, 'the dome tops out at ' + top);
});

test('rolling, an astromech leans back with all three feet flat on the floor and the centre one leading', () => {
  const droid = astromech('#DDE1E6', '#1F3E9E');
  const upright = box(droid.head).getCenter(new THREE.Vector3());
  droid.frame.position.y = -stance(droid, 1);
  droid.root.updateMatrixWorld(true);
  assert.equal(droid.centre.leg.visible, true);
  const feet = [...droid.legs.map(({ foot }) => box(foot)), box(droid.centre.foot)];
  for (const foot of feet) assert.ok(Math.abs(foot.min.y) < 0.004, 'a foot is off the floor by ' + foot.min.y);
  const middle = feet.map((foot) => foot.getCenter(new THREE.Vector3()).z);
  assert.ok(middle[2] > middle[0] + 0.2 && middle[2] > middle[1] + 0.2, 'the centre foot does not lead: ' + middle);
  const leaning = box(droid.head).getCenter(new THREE.Vector3());
  assert.ok(leaning.z < upright.z - 0.05, 'the dome has not gone back');
  assert.ok(Math.abs(droid.body.rotation.x + LEAN) < 1e-9);
});

test('a protocol droid stands 1.75 m tall on the floor, with the joints the crew poses', () => {
  const droid = protocol('#E9B04A', '#C6CACF');
  droid.root.updateMatrixWorld(true);
  const whole = box(droid.frame);
  assert.ok(Math.abs(whole.min.y) < 0.003, 'its soles are off the floor by ' + whole.min.y);
  assert.ok(whole.max.y > 1.74 && whole.max.y < 1.78, 'it stands ' + whole.max.y);
  assert.equal(droid.legs.length, 2);
  assert.equal(droid.arms.length, 2);
  for (const { hip, knee } of droid.legs) assert.ok(knee.parent === hip && hip.position.y > 0.8 && knee.position.y < -0.3);
  for (const { shoulder, elbow } of droid.arms) assert.ok(elbow.parent === shoulder && shoulder.parent === droid.torso);
  assert.ok(droid.head.parent === droid.torso);
  assert.ok(droid.hand < -0.3, 'the hand hangs ' + droid.hand + ' under the elbow');
  // Its right side comes first, at -x.
  assert.ok(droid.legs[0].hip.position.x < 0 && droid.arms[0].shoulder.position.x < 0);
});
