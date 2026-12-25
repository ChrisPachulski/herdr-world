// A running bridge and the worlds kept on another machine, over the simulated ssh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { simulate } from '../tests/simfleet.mjs';

test('a world kept on another machine\'s bridge is taken in, shown and kept here', async (t) => {
  const sim = await simulate({ remotes: 1, agents: 1 });
  t.after(() => sim.end());
  const there = join(sim.top, 'm1', '.config', 'herdr-world');
  writeFileSync(join(there, 'berths.json'), JSON.stringify({ bravo: { w1: { ship: 'mule', slot: 0, label: 'sample', system: 'sample' } } }));
  writeFileSync(join(there, 'worlds.json'), JSON.stringify({ 'bravo/sample': { world: 77, at: Date.now() } }));
  const bridge = await sim.bridge({ keep: 'keep' });
  const page = await bridge.page();
  t.after(() => page.close());
  assert.ok(await page.until((now) => now.machine('bravo')?.workspaces[0]?.home === 77, 20000), bridge.log());
  assert.equal(JSON.parse(readFileSync(join(sim.top, 'keep', 'worlds.json'), 'utf8'))['bravo/sample'].world, 77);
});

test('a machine whose bridge keeps no worlds is read without a warning', async (t) => {
  const sim = await simulate({ remotes: 1, agents: 1 });
  t.after(() => sim.end());
  const bridge = await sim.bridge();
  const page = await bridge.page();
  t.after(() => page.close());
  assert.ok(await page.until((now) => now.machine('bravo')?.workspaces.length, 20000), bridge.log());
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.doesNotMatch(bridge.log(), /could not take in/);
});
