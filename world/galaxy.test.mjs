// The galaxy map's worlds: two thousand of them, each its own, and each what a ship finds there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MANY, ACROSS, worlds, found, homesOf } from './galaxy.js';
import { skyOf, systemOf } from './systems.js';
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

const fleet = (home = null) => ({ machines: [
  { id: 'studio', workspaces: [{ id: 'w1', label: 'Reading list', system: 'reading-list', custom: null, home }, { id: 'w2', label: 'Notes', system: 'notes', custom: { planet: { kind: 'lava', hue: 12 } }, home: null }] },
  { id: 'attic', workspaces: [{ id: 'w1', label: 'Notes', system: 'notes', custom: null, home: null }] },
] });

test("a space's own planet is on the map as a ship finds it, at a place of its own that never moves", () => {
  const homes = homesOf(fleet());
  assert.equal(homes.length, 3);
  assert.equal(new Set(homes.map(({ i }) => i)).size, 3, 'two spaces of one name on two machines are two planets');
  for (const own of homes) {
    const { planet } = systemOf(own.seed, own.custom);
    assert.deepEqual([own.planet, own.kind, own.ringed, own.name, own.kept], [planet, planet.kind, !!planet.ring, own.home.label, false]);
    assert.ok([...worlds(), ...homes].every((other) => other === own || Math.hypot(other.x - own.x, other.y - own.y) >= 0.018), own.name);
  }
  assert.equal(homes.find(({ seed }) => seed === 'studio/notes').kind, 'lava', 'with the choices the fleet file lays over it');
  assert.deepEqual(homesOf(fleet()), homes);
  assert.deepEqual(homesOf(null), []);
});

test('a world kept for a space is its planet, and answers to its own name, its space and "yours"', () => {
  const homes = homesOf(fleet(7));
  const kept = homes.find((world) => world.kept);
  assert.deepEqual(kept, { ...worlds()[7], home: { machine: 'studio', workspace: 'w1', label: 'Reading list' }, kept: true });
  assert.deepEqual(skyOf('studio', fleet(7).machines[0].workspaces[0]), { seed: worlds()[7].seed, custom: null });
  const every = [...worlds().filter(({ i }) => i !== 7), ...homes];
  assert.equal(found('yours', every).length, 3);
  assert.deepEqual(found('reading list', every), [kept]);
  assert.ok(found(worlds()[7].name, every).includes(kept));
});

test('the globes are kept on one sheet, in whole rows', () => {
  assert.equal(MANY % ACROSS, 0);
  assert.ok(existsSync(new URL('./living/galaxy.webp', import.meta.url)));
});
