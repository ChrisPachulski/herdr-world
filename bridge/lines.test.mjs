// Which machines a real bridge keeps a line open to, on the simulated fleet.
//   node --test bridge/lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linesFor } from './server.mjs';
import { nap, simulate } from '../tests/simfleet.mjs';

test('the line to this machine is on, and those to others only when the fleet file or one run says so', () => {
  const [none, own, all] = [{ here: false, others: false }, { here: true, others: false }, { here: true, others: true }];
  for (const [config, word, want] of [[{}, undefined, own], [{ lines: false }, undefined, own], [{ lines: 'yes' }, undefined, own], [{ lines: true }, undefined, all],
    [{}, 'all', all], [{ lines: true }, 'own', own], [{ lines: true }, 'off', none], [{}, 'off', none], [{}, '', own]]) assert.deepEqual(linesFor(config, { HERDR_WORLD_LINE: word }), want, JSON.stringify([config, word]));
  assert.equal(JSON.parse(readFileSync(new URL('../fleet.example.json', import.meta.url))).lines, false);
});

for (const [name, lines, env, others] of [['with nothing said', false, {}, false], ['with HERDR_WORLD_LINE=all', false, { HERDR_WORLD_LINE: 'all' }, true], ['with "lines": true', true, {}, true]]) {
  test(name + (others ? ' an ssh is kept open to another machine' : ' no ssh is kept open, and another machine is still seen to change'), { timeout: 90000 }, async (t) => {
    const sim = await simulate({ remotes: 1, agents: 2, lines });
    t.after(() => sim.end());
    const [here, there] = sim.machines;
    const bridge = await sim.bridge({ env });
    const page = await bridge.page();
    t.after(() => page.close());
    assert.ok(await page.until((now) => now.machine('alpha')?.online && now.machine('bravo')?.online, 30000));
    for (let i = 0; i < 300 && !(here.asked.subscribe && (there.asked.subscribe || !others)); i += 1) await nap(100);
    assert.ok(here.asked.subscribe >= 1, 'the line to this machine');
    there.set('w1:p1', 'blocked');
    assert.ok(await page.until((now) => now.agent('bravo', 'w1:p1')?.dialog?.question, 30000), 'its question is shown');
    assert.equal((there.asked.subscribe ?? 0) > 0, others);
    assert.equal(bridge.starts().some(({ args }) => args.includes('-M')), others, 'an ssh that stays');
  });
}
