import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { connect, fixture } from '../tests/fixture.mjs';

test('a real bridge sends nothing when advice is on, and gives it with the question', { timeout: 60000 }, async (t) => {
  const { base, state, save, inputs, keep } = await fixture(t, { env: { HERDR_WORLD_CLAUDE: '/nonexistent/claude' } });
  const { until } = await connect(t, base);
  await until((a) => a.dialog?.question === 'Read A?');
  assert.equal(existsSync(join(keep, 'advice.json')), false);
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)[1];
  const post = async (action, body) => (await fetch(base + action, { method: 'POST', headers: { 'content-type': 'application/json', 'x-herdr-world': token, origin: base }, body: JSON.stringify(body) })).json();
  assert.deepEqual(await post('/api/advice', { level: 'log' }), { level: 'log' });
  assert.deepEqual((await post('/api/rules', { do: 'list' })).rules, []);
  assert.equal((await post('/api/rules', { do: 'write', id: 'x' })).error, 'That rule is no longer on the list. Look at it again.');
  state.screens['w1:p1'] = 'Read B?\n1. Yes\n2. No';
  save();
  const next = await until((a) => a.dialog?.question === 'Read B?');
  assert.deepEqual([next.dialog.advice.answer, next.dialog.advice.by], [null, 'log']);
  assert.deepEqual(inputs(), []);
});
