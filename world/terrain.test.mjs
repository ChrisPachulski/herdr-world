// The solid worlds' ground: every kind of world and moon the rosters can draw has something to draw it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, MOONS } from './systems.js';
import { solid, worldMaterial } from './terrain.js';
import { lightOf } from './heavens.js';
import { THREE } from '../storyboard/rig.js';

const GAS = ['banded', 'storm', 'haze'];

test('every world is either a gas world or one terrain.js can lay out, and every moon is solid', () => {
  for (const { kind } of WORLDS) assert.notEqual(solid(kind), GAS.includes(kind), kind);
  for (const { kind } of MOONS) assert.ok(solid(kind), kind);
});

test('a world and a moon are lit by the lights they are given, and wait bare until they are baked', () => {
  const light = lightOf({ sun: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 100, moons: 8 });
  for (const moon of [false, true]) {
    const { uniforms } = worldMaterial(light, { air: '#88AACC', moon, moons: 8 });
    assert.equal(uniforms.sun, light.sun);
    assert.equal(uniforms.moons, light.moons);
    assert.equal(uniforms.skin.value, null);
    assert.equal(uniforms.lie.value, null);
  }
});
