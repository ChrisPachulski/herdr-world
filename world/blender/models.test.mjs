// The models build.py writes, as the page reads them: every set is there with the things the
// page asks it for, every surface carries the shade Blender baked, and no set has grown past
// what the hall can draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../storyboard/rig.js';
import { has, whole, piece, paint } from './models.js';

const SETS = {
  bay: { most: 62000, things: ['thruster', 'cradle', 'hoist', 'bench', 'console', 'rack', 'crate_a', 'crate_b', 'crate_c', 'crate_d', 'crate_e', 'crate_f', 'bin_a', 'bin_b'] },
  hall: { most: 62000, things: ['podium', 'stores', 'door_left', 'door_right', 'lifter'] },
  station: { most: 135000, things: ['tower', 'spine', 'wheel', 'wings', 'arms'] },
  craft: { most: 11000, things: ['shuttle', 'rock_1', 'rock_2', 'rock_3', 'rock_4', 'rock_5', 'rock_6'] },
};

const trianglesOf = (root) => {
  let n = 0;
  root.traverse((child) => {
    if (child.isMesh) n += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return n;
};

for (const [set, { most, things }] of Object.entries(SETS)) {
  test(set + '.glb holds its things, shaded, within ' + most + ' triangles', () => {
    assert.ok(has(set), 'no ' + set + '.glb: build it with build.py');
    const all = whole(set);
    let meshes = 0;
    let darkest = 1;
    all.traverse((child) => {
      if (!child.isMesh) return;
      meshes += 1;
      assert.ok(child.material.name, 'a mesh of ' + set + ' has no paint name');
      const shade = child.geometry.attributes.color;
      // The shade as Blender wrote it, not the white the reader gives a mesh that came without one.
      assert.ok(shade && !(shade.array instanceof Float32Array), child.material.name + ' in ' + set + ' has no baked shade');
      for (let i = 0; i < shade.count; i += 1) darkest = Math.min(darkest, shade.getX(i));
    });
    assert.ok(meshes > 0);
    assert.ok(darkest < 0.6, 'nothing in ' + set + ' is in shade: its darkest corner is ' + darkest);
    assert.ok(trianglesOf(all) <= most, trianglesOf(all) + ' triangles');
    for (const name of things) {
      const thing = piece(set, name);
      assert.deepEqual(thing.position.toArray(), [0, 0, 0]);
      assert.ok(trianglesOf(thing) > 0, name + ' is empty');
    }
  });
}

test('a prop stands on the floor about its own origin, and a painted copy shares the set\'s geometry', () => {
  const bench = piece('bay', 'bench');
  const box = new THREE.Box3().setFromObject(bench);
  assert.ok(Math.abs(box.min.y) < 0.02, 'the bench stands at ' + box.min.y);
  assert.ok(Math.abs((box.min.x + box.max.x) / 2) < 0.2);
  const first = [];
  const second = [];
  piece('bay', 'rack').traverse((child) => child.isMesh && first.push(child.geometry));
  paint(piece('bay', 'rack'), {}, new THREE.MeshBasicMaterial()).traverse((child) => child.isMesh && second.push(child.geometry));
  assert.ok(first.length > 0);
  assert.deepEqual(first.map((g) => g.uuid), second.map((g) => g.uuid));
  assert.throws(() => piece('bay', 'no such thing'), /has no/);
});

test('the habitat wheel turns about its hub', () => {
  const wheel = whole('station').getObjectByName('wheel');
  assert.deepEqual(wheel.position.toArray().map((v) => Math.round(v)), [0, 118, 387]);
  const box = new THREE.Box3().setFromObject(wheel);
  assert.ok(Math.abs((box.max.x - box.min.x) / 2 - 187) < 4, 'the wheel is ' + (box.max.x - box.min.x) + ' across');
});
