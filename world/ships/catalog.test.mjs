import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from './catalog.js';
import { SHIPS, loadShip } from './index.js';

test('the session list and the docked ships agree on every name, role and guest', async () => {
  assert.equal(new Set(CATALOG.map((item) => item.id)).size, 32);
  assert.deepEqual(CATALOG, SHIPS.map(({ id, name, role, after }) => ({ id, name, role, after })));
  assert.equal((await loadShip('kestrel')) === SHIPS[0], true, 'loads share the same spec');
  await assert.rejects(loadShip('unlisted'));
});
