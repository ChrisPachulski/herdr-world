import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, connect } from '../tests/fixture.mjs';

test('the bridge refuses stale, missing and simultaneous approvals, even before the next snapshot', { timeout: 20000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  const first = await until((a) => a.dialog?.question === 'Read A?');
  assert.equal((await keys({})).status, 409);
  const old = { seq: first.seq, revision: first.dialog.revision };
  state.screens['w1:p1'] = 'Read B?\n1. Yes\n2. No';
  save();
  assert.equal((await keys(old)).status, 409);
  const next = await until((a) => a.dialog?.question === 'Read B?' && a.seq === state.agents[0].state_change_seq);
  assert.equal((await keys(old)).status, 409);
  assert.deepEqual(inputs(), []);
  const current = { seq: next.seq, revision: next.dialog.revision };
  const both = await Promise.all([keys(current), keys(current)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['1'] }]);
  state.agents[0].agent_status = 'working';
  state.agents[0].state_change_seq++;
  save();
  assert.equal((await keys(current)).status, 409);
  assert.equal(inputs().length, 1);
});

test('a stop for Grok goes out as Ctrl C while its screen shows a running turn, and not at all once it does not', { timeout: 20000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const box = '\n  ╭────╮\n  │ >  │\n  ╰────╯';
  Object.assign(state.agents[1], { agent: 'grok', agent_status: 'working' });
  state.screens['w1:p2'] = '    \u2838 Responding… 11s     12s [stop]' + box;
  save();
  const { until, keys } = await connect(t, base);
  await until((agent) => agent.dialog?.revision);
  const request = { pane: 'w1:p2', seq: state.agents[1].state_change_seq, stop: true, keys: ['esc'] };
  assert.equal((await keys(request)).status, 200);
  assert.match(JSON.stringify(await inputs()), /ctrl\+c/);
  const sent = JSON.stringify(await inputs());
  state.screens['w1:p2'] = '     Worked for 0.2s' + box;
  save();
  assert.equal((await keys(request)).status, 409);
  assert.equal(JSON.stringify(await inputs()), sent, 'a second one would quit Grok');
});

test('an interrupt is specific to the working pane and cannot become a dialog cancellation', { timeout: 20000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  await until((agent) => agent.dialog?.revision);
  const request = { pane: 'w1:p2', seq: state.agents[1].state_change_seq, stop: true, keys: ['esc'] };
  assert.equal((await keys(request)).status, 200);
  state.agents[1].agent_status = 'blocked';
  state.agents[1].state_change_seq++;
  state.screens['w1:p2'] = 'Choose a color?\n1. Gold\n2. Silver';
  save();
  assert.equal((await keys(request)).status, 409);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p2', args: ['esc'] }]);
});
