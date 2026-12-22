// The rig's own bridge (stand.mjs): any ship at a berth on a fleet that does not exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stand, madeUp } from './stand.mjs';
import { CATALOG } from '../../world/ships/catalog.js';

// The first picture the bridge sends in which its one machine has answered.
async function first(base) {
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  const reader = (await fetch(`${base}/events?t=${token}`)).body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (let text = ''; ;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('the stream ended');
      text += value;
      for (let at = text.indexOf('\n\n'); at >= 0; at = text.indexOf('\n\n')) {
        const frame = text.slice(0, at);
        text = text.slice(at + 2);
        const state = frame.startsWith('data: ') ? JSON.parse(frame.slice(6)) : null;
        if (state?.machines[0].online) return state;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

test('every ship of the stable can be berthed, eight at a time, each on its own space with sessions', { timeout: 120000 }, async () => {
  const ids = CATALOG.map((ship) => ship.id);
  assert.equal(ids.length, 32);
  for (let i = 0; i < ids.length; i += 8) {
    const some = ids.slice(i, i + 8);
    const bridge = await stand(some);
    try {
      const { machines } = await first(bridge.base);
      assert.equal(machines.length, 1);
      assert.deepEqual(machines[0].workspaces.map((space) => space.ship).sort(), [...some].sort());
      assert.ok(machines[0].workspaces.every((space) => space.agents.length === 2 && Number.isInteger(space.slot)));
      assert.ok(machines[0].workspaces.every((space) => space.agents.every((agent) => agent.status !== 'blocked')), 'nothing waits on the owner');
    } finally {
      await bridge.close();
    }
  }
});

test('the fleet is made up: the example\'s first machine, no naming, and never the owner\'s port', async () => {
  const example = JSON.parse(readFileSync(new URL('../../fleet.example.json', import.meta.url)));
  const { fleet, berths } = madeUp(['tug'], example, 'Some-Host.local');
  assert.deepEqual(fleet.machines.map((machine) => [machine.name, machine.match]), [[example.machines[0].name, ['some-host']]]);
  assert.equal(fleet.names, false);
  assert.equal(berths[example.machines[0].id].w1.ship, 'tug');
  await assert.rejects(stand(['tug'], { port: 4180 }), /owner's own bridge/);
});
