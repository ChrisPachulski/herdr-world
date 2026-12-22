import test from 'node:test';
import assert from 'node:assert/strict';
import { asks, fixture, connect } from '../tests/fixture.mjs';

test('the bridge refuses stale, missing and simultaneous approvals, even before the next snapshot', { timeout: 20000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  const first = await until((a) => a.dialog?.question === 'Read A?');
  assert.equal((await keys({})).status, 409);
  const old = { seq: first.seq, revision: first.dialog.revision };
  state.screens['w1:p1'] = asks('Read B?');
  save();
  assert.equal((await keys(old)).status, 409);
  const next = await until((a) => a.dialog?.question === 'Read B?');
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

test('an interrupt is specific to the working pane and cannot become a dialog cancellation', { timeout: 20000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  await until((agent) => agent.dialog?.revision);
  const request = { pane: 'w1:p2', seq: 2, stop: true, keys: ['esc'] };
  assert.equal((await keys(request)).status, 200);
  state.agents[1].agent_status = 'blocked';
  state.agents[1].state_change_seq++;
  state.screens['w1:p2'] = asks('Choose a color?', ['Gold', 'Silver']);
  save();
  assert.equal((await keys(request)).status, 409);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p2', args: ['esc'] }]);
});

test('an answer is walked to with the arrow keys and read back before its own number is sent; the page cannot name a key', { timeout: 90000 }, async (t) => {
  const { base, state, save, inputs, reload } = await fixture(t);
  const { until, keys } = await connect(t, base);
  state.screens['w1:p1'] = asks('Delete the sample?', ['Yes', 'Yes, always', 'No, keep it']);
  save();
  const shown = await until((a) => a.dialog?.question === 'Delete the sample?');
  assert.deepEqual(shown.dialog.options.map((option) => [option.key, option.label, option.on]), [['1', 'Yes', true], ['2', 'Yes, always', false], ['3', 'No, keep it', false]]);
  const receipt = { seq: shown.seq, revision: shown.dialog.revision };
  // The page may not name a key for a question the bridge has read, and may not ask for an answer that is not there.
  assert.equal((await keys({ ...receipt, keys: ['1'] })).status, 400);
  assert.equal((await keys({ ...receipt, keys: ['enter'] })).status, 400);
  assert.equal((await keys({ ...receipt, answer: 3 })).status, 400);
  assert.deepEqual(inputs(), []);
  const sent = await keys({ ...receipt, answer: 2 });
  assert.equal(sent.status, 200);
  assert.deepEqual((await sent.json()).keys, [['down'], ['down'], ['3']]);
  assert.deepEqual(inputs().map((entry) => entry.args), [['down'], ['down'], ['3']]);
  reload();
  assert.equal(state.agents[0].agent_status, 'working', 'the stand-in took the number as its answer');
});

test('a list that does not answer to its numbers gets Enter, but only once a move proves the number went through', { timeout: 90000 }, async (t) => {
  const { base, state, save, inputs, reload } = await fixture(t);
  const { until, keys } = await connect(t, base);
  state.numbers = false;
  state.screens['w1:p1'] = asks('Trust the sample folder?', ['Trust and continue', 'Quit']);
  save();
  const shown = await until((a) => a.dialog?.question === 'Trust the sample folder?');
  const sent = await keys({ seq: shown.seq, revision: shown.dialog.revision, answer: 0 });
  assert.equal(sent.status, 200);
  assert.deepEqual(await sent.json().then((body) => [body.how, body.keys]), ['enter', [['1'], ['down'], ['up', 'enter']]]);
  reload();
  assert.equal(state.agents[0].agent_status, 'working');
});

test('an answer the agent marks (esc) is sent as Esc, and Cancel is Esc too', { timeout: 90000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  state.screens['w1:p1'] = asks('Run it?', ['Yes', 'No, and tell Claude what to do differently (esc)']);
  save();
  const shown = await until((a) => a.dialog?.question === 'Run it?');
  assert.equal((await keys({ seq: shown.seq, revision: shown.dialog.revision, answer: 1 })).status, 200);
  assert.deepEqual(inputs().map((entry) => entry.args), [['esc']]);
  await until((a) => a.status === 'working');
  state.agents[0].agent_status = 'blocked';
  state.agents[0].state_change_seq = shown.seq + 2;
  state.screens['w1:p1'] = asks('Run it again?', ['Yes', 'No']);
  save();
  const again = await until((a) => a.dialog?.question === 'Run it again?');
  assert.equal((await keys({ seq: again.seq, revision: again.dialog.revision, keys: ['esc'] })).status, 200);
  assert.deepEqual(inputs().map((entry) => entry.args), [['esc'], ['esc']]);
});

test('a highlight that will not move where it was sent gets no answering key', { timeout: 90000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  // Codex's pointer: the stand-in does not move it, as a tool that ignored the key would not.
  state.screens['w1:p1'] = ['', '  Would you like to run the following command?', '', '  $ rm -rf build', '', '', '› 1. Yes, proceed (y)', '  2. Yes, and don\'t ask again (p)', '  3. No, and tell Codex what to do differently (esc)', '', '  Press enter to confirm or esc to cancel'].join('\n');
  save();
  const shown = await until((a) => a.dialog?.question === 'Would you like to run the following command?');
  assert.equal(shown.dialog.tool, 'codex');
  const stuck = await keys({ seq: shown.seq, revision: shown.dialog.revision, answer: 1 });
  assert.equal(stuck.status, 409);
  assert.deepEqual(await stuck.json().then((body) => [body.why, body.moved]), ['stuck', 1]);
  assert.deepEqual(inputs().map((entry) => entry.args), [['down']], 'one harmless move, no answering key');
});

test('a question the page cannot read takes bare moving keys and Enter, bound to that very screen, and never a number', { timeout: 90000 }, async (t) => {
  const { base, state, save, inputs } = await fixture(t);
  const { until, keys } = await connect(t, base);
  state.screens['w1:p1'] = 'Options:\n  1. Delete the production database\n  2. Keep everything as is\n\nProceed? [y/N]';
  save();
  const shown = await until((a) => a.dialog?.unread);
  assert.deepEqual(shown.dialog.options, []);
  assert.equal(shown.dialog.tail.at(-1), 'Proceed? [y/N]');
  const receipt = { seq: shown.seq, revision: shown.dialog.revision };
  assert.equal((await keys({ ...receipt, keys: ['1'] })).status, 400);
  assert.equal((await keys({ ...receipt, keys: ['y'] })).status, 400);
  assert.equal((await keys({ ...receipt, answer: 0 })).status, 400);
  assert.equal((await keys({ ...receipt, keys: ['down'] })).status, 200);
  assert.deepEqual(inputs().map((entry) => entry.args), [['down']]);
});

test('a name that Herdr would read as one of its own options is refused before Herdr is called', { timeout: 90000 }, async (t) => {
  const { base, calls } = await fixture(t);
  const { until, post } = await connect(t, base);
  await until((a) => a.dialog?.revision);
  for (const name of ['--clear', '--machine=other', '-h']) {
    const pane = await post('/api/rename', { machine: 'demo', pane: 'w1:p1', name });
    assert.equal(pane.status, 400, name);
    assert.match((await pane.json()).error, /read that name as one of its own options/);
    assert.equal((await post('/api/rename', { machine: 'demo', workspace: 'w1', name })).status, 400, name);
  }
  assert.deepEqual(calls().filter((argv) => argv.includes('rename')), []);
  // A name of several words that starts with a dash is a name, and goes to Herdr as one argument.
  await post('/api/rename', { machine: 'demo', workspace: 'w1', name: '-starts with a dash' });
  assert.deepEqual(calls().filter((argv) => argv.includes('rename')), [['workspace', 'rename', 'w1', '-starts with a dash']]);
});
