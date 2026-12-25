// The solar systems are worked out by rule. These hold the rules to what they promise.
//
//   node --test world/systems.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { systemOf, skyOf, moonOf, STARS, WORLDS, FEATURES } from './systems.js';

const seeds = Array.from({ length: 400 }, (_, i) => `studio/space ${i}`);

test("a space's system comes from its own seed, or from the world kept for it", () => {
  assert.deepEqual(skyOf('studio', { label: ' Notes ' }), { seed: 'studio/notes', custom: null });
  assert.deepEqual(skyOf('studio', { label: 'x', system: 'notes #2', custom: { ring: false }, home: null }), { seed: 'studio/notes #2', custom: { ring: false } });
  assert.deepEqual(skyOf('studio', { label: 'x', system: 'notes', custom: { ring: false }, home: 0 }), { seed: 'galaxy/0', custom: null });
});

test('one seed always gives the same system', () => {
  assert.deepEqual(systemOf('studio/reading-list'), systemOf('studio/reading-list'));
  assert.deepEqual(moonOf(systemOf('studio/reading-list'), 3), moonOf(systemOf('studio/reading-list'), 3));
});

test('two seeds give two systems', () => {
  const look = (seed) => JSON.stringify(systemOf(seed));
  assert.notEqual(look('studio/reading-list'), look('tower/reading-list'));
  assert.equal(new Set(seeds.map(look)).size, seeds.length);
});

test('a system has one to three suns from the roster, and the rules reach every kind of star and world', () => {
  const kinds = new Set(STARS.map((star) => star.kind));
  const counts = new Set();
  const stars = new Set();
  const worlds = new Set();
  for (const seed of seeds) {
    const system = systemOf(seed);
    assert.ok(system.suns.length >= 1 && system.suns.length <= 3);
    for (const sun of system.suns) {
      assert.ok(kinds.has(sun.kind));
      assert.ok(Math.abs(Math.hypot(...sun.dir) - 1) < 1e-9, 'a sun hangs at a direction on the sky');
      stars.add(sun.kind);
    }
    counts.add(system.suns.length);
    worlds.add(system.planet.kind);
  }
  assert.deepEqual([...counts].sort(), [1, 2, 3]);
  assert.equal(stars.size, STARS.length);
  assert.equal(worlds.size, WORLDS.length);
});

test('some systems have each feature and some do not, and a ringed planet has no belt', () => {
  const systems = seeds.map((seed) => systemOf(seed));
  for (const feature of FEATURES) {
    const have = systems.filter((system) => system.features.some((item) => item.id === feature.id)).length;
    assert.ok(have > 0 && have < systems.length, `${feature.id}: ${have} of ${systems.length}`);
  }
  assert.ok(systems.some((system) => system.planet.ring));
  for (const system of systems) if (system.planet.ring) assert.ok(!system.features.some((item) => item.id === 'belt'));
});

test('moons lie further out one after another, clear of the planet and of each other', () => {
  for (const seed of seeds.slice(0, 60)) {
    const system = systemOf(seed);
    let reach = system.planet.radius * 2.9;         // the belt and the ring lie inside this
    for (let n = 0; n < 9; n += 1) {
      const moon = moonOf(system, n);
      assert.ok(moon.far - moon.radius > reach, `moon ${n} of ${seed} starts at ${moon.far - moon.radius}, inside ${reach}`);
      reach = moon.far + moon.radius;
    }
  }
});

test('hand-made choices are laid over what the rules made', () => {
  const plain = systemOf('studio/reading-list');
  const made = systemOf('studio/reading-list', { suns: ['blue giant', 'red dwarf', 'white dwarf'], planet: { kind: 'lava', hue: 12 }, ring: false, belt: false, features: ['comet'] });
  assert.deepEqual(made.suns.map((sun) => sun.kind), ['blue giant', 'red dwarf', 'white dwarf']);
  assert.equal(made.planet.kind, 'lava');
  assert.equal(made.planet.radius, plain.planet.radius);
  assert.equal(made.planet.ring, null);
  assert.ok(!made.features.some((item) => item.id === 'belt'));
  assert.ok(made.features.some((item) => item.id === 'comet'));
  assert.deepEqual(made.sky, plain.sky);
});
