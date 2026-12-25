// The galaxy map's worlds: two thousand of them, each its own, and each what a ship finds there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MANY, ACROSS, worlds, found } from './galaxy.js';
import { systemOf } from './systems.js';
import { layOut, beltsOf } from './living.js';

test('there are two thousand worlds, no two with one name, one seed or one face', () => {
  const all = worlds();
  assert.equal(all.length, MANY);
  for (const own of [({ name }) => name, ({ seed }) => seed]) assert.equal(new Set(all.map(own)).size, MANY);
  const faces = all.map(({ seed }) => {
    const { planet } = systemOf(seed);
    return planet.kind + layOut(planet.seed).map((cell) => [cell.place, +cell.flipX, +cell.flipY].join('')).join() + (['banded', 'storm', 'haze'].includes(planet.kind) ? beltsOf(planet.kind, planet.hue, planet.seed).join() : '');
  });
  assert.equal(new Set(faces).size, MANY);
});

test('every world lies in the galaxy, and none on top of another', () => {
  const all = worlds();
  for (const { x, y, name } of all) assert.ok(Math.hypot(x, y) <= 1.001, name);
  let least = Infinity;
  for (let i = 0; i < all.length; i += 1) for (let j = 0; j < i; j += 1) least = Math.min(least, Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y));
  assert.ok(least >= 0.018, String(least));
});

test('what the map says of a world is what its system holds', () => {
  for (const { seed, kind, ringed, says } of worlds()) {
    const system = systemOf(seed);
    assert.equal(system.planet.kind, kind);
    assert.equal(!!system.planet.ring, ringed);
    assert.equal(says.includes('ringed'), ringed);
    assert.equal(says[1], ['', 'one sun', 'two suns', 'three suns'][system.suns.length]);
  }
});

test('a search keeps the worlds that answer to every word', () => {
  assert.equal(found('').length, MANY);
  const some = found('ocean RINGED');
  assert.ok(some.length > 0 && some.every(({ kind, ringed }) => kind === 'ocean' && ringed));
  assert.equal(some.length, worlds().filter(({ kind, ringed }) => kind === 'ocean' && ringed).length);
  assert.ok(found(worlds()[7].name).includes(worlds()[7]));
  assert.equal(found('no such world').length, 0);
});

test('the globes are kept on one sheet, in whole rows', () => {
  assert.equal(MANY % ACROSS, 0);
  assert.ok(existsSync(new URL('./living/galaxy.webp', import.meta.url)));
});
