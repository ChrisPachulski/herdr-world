// The living worlds: which real place lies where on each, and that all their pictures are there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SETS, MADE_OF, AIR_TOP, LOW_PATH, GAS_PATH, layOut, looksOf, beltsOf, createLiving } from './living.js';
import { WORLDS, MOONS } from './systems.js';
import { lightOf } from './heavens.js';
import { THREE } from '../storyboard/rig.js';

const seeds = Array.from({ length: 300 }, (_, i) => 'planet/space ' + i);

test('a seed always lays out the same world, and no two seeds the same one', () => {
  for (const seed of seeds) assert.deepEqual(layOut(seed), layOut(seed));
  assert.equal(new Set(seeds.map((seed) => JSON.stringify(layOut(seed)))).size, seeds.length);
});

test('along the ship\'s path no place lies beside itself, once round and back to the start', () => {
  for (const seed of seeds) {
    const path = layOut(seed).slice(0, 8).map((cell) => cell.place);
    path.forEach((place, i) => assert.notEqual(place, path[(i + 1) % 8], seed));
    for (const place of path) assert.ok(SETS.coast.places[place], seed);
  }
});

test('every kind of world and moon is made of a set of places', () => {
  for (const { kind } of [...WORLDS, ...MOONS]) assert.ok(SETS[MADE_OF[kind]], kind);
});

test('a gas world always wears the same belts, and no two worlds the same ones', () => {
  for (const kind of ['banded', 'storm', 'haze']) {
    const strips = seeds.map((seed) => beltsOf(kind, 200, seed).join());
    assert.equal(new Set(strips).size, seeds.length, kind);
    assert.equal(strips[0], beltsOf(kind, 200, seeds[0]).join());
  }
});

test('every place has its colours and its lie, and there are both halves of the weather', () => {
  for (const name of [...Object.values(SETS).flatMap(({ places }) => places).flatMap((place) => [place, place + '-lie']), 'weather-0', 'weather-1', ...Object.keys(SETS).flatMap((set) => [set + '-small', set + '-small-lie'])]) assert.ok(existsSync(new URL('./living/' + name + '.webp', import.meta.url)), name);
});

test('the ship goes round clear of the air, and the world is lit by the lights it is given', () => {
  for (const path of [LOW_PATH, GAS_PATH]) assert.ok(path.clear > AIR_TOP && path.far > path.clear);
  const light = lightOf({ sun: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 100, moons: 8 });
  const living = createLiving(light, { kind: 'garden', hue: 100, seed: 'x', radius: 100, turn: new THREE.Quaternion() });
  assert.equal(living.mesh.material.uniforms.sun, light.sun);
  living.tick(0.1, new THREE.PerspectiveCamera());
  living.dispose();
  for (const kind of Object.keys(MADE_OF)) assert.equal(looksOf(kind, 200, 'x').ramp.length, 3);
});
