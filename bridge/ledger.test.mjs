// The log of waits as a running bridge keeps it: against the stand-in fleet of tests/fixture.mjs,
// whose one machine, two sessions and questions are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fixture, connect } from '../tests/fixture.mjs';

const logged = (keep) => {
  const dir = path.join(keep, 'waits');
  return readdirSync(dir).sort().flatMap((name) => readFileSync(path.join(dir, name), 'utf8').trim().split('\n').map((line) => JSON.parse(line)));
};

test('a wait, its question, the answer sent from the desk and its end are on disk, and in the day\'s picture', { timeout: 30000 }, async (t) => {
  const { base, state, save, keep } = await fixture(t);
  const { until, frame, keys } = await connect(t, base);
  const first = await until((agent) => agent.dialog?.question === 'Read A?');
  assert.equal((await keys({ seq: first.seq, revision: 'not the one shown', via: 'desk' })).status, 409);
  assert.equal((await keys({ seq: first.seq, revision: first.dialog.revision, via: 'desk', group: 3 })).status, 200);
  state.agents[0].agent_status = 'working';
  state.agents[0].state_change_seq = 10;
  save();
  const told = await frame((picture) => picture.ledger.ended.length === 1);
  const [start, end, how, floor] = told.ledger.ended[0];
  assert.deepEqual([how, floor, end >= start], ['desk', 1, true]);  // a floor: the pane already waited when the bridge came up
  const events = logged(keep);
  assert.deepEqual(events.map((event) => event.t), ['wait', 'ask', 'refused', 'answer', 'end']);
  const [wait, ask, refused, answer, ended] = events;
  assert.deepEqual([wait.id, wait.machine, wait.pane, wait.seq, wait.floor, wait.name, wait.spaceName, wait.kind, wait.cwd], ['demo/w1:p1#1', 'demo', 'w1:p1', 1, true, 'Alpha', 'Synthetic', 'agent', '/sample']);
  assert.deepEqual([ask.question, ask.options], ['Read A?', [['1', 'Yes'], ['2', 'No']]]);
  assert.deepEqual([refused.via, answer.key, answer.label, answer.via, answer.group, answer.q, ended.to], ['desk', '1', 'Yes', 'desk', 3, ask.q, 'working']);
  assert.equal(statSync(path.join(keep, 'waits')).mode & 0o777, 0o700);
  for (const name of readdirSync(path.join(keep, 'waits'))) assert.equal(statSync(path.join(keep, 'waits', name)).mode & 0o777, 0o600);
});

test('a restarted bridge goes on counting a wait from when it began, and closes one that ended while it was down', { timeout: 30000 }, async (t) => {
  const one = await fixture(t);
  const before = await connect(t, one.base);
  await before.until((agent) => agent.dialog?.question === 'Read A?');
  // A second session stops for the owner while the bridge watches, so its start is known.
  one.state.agents[1].agent_status = 'blocked';
  one.state.agents[1].state_change_seq = 20;
  one.state.screens['w1:p2'] = 'Read B?\n1. Yes\n2. No';
  one.save();
  const seen = await before.frame((picture) => picture.machines[0].workspaces[0].agents[1].dialog?.question === 'Read B?');
  const beta = seen.machines[0].workspaces[0].agents[1];
  assert.equal(beta.approx, false);
  await one.stop();
  // While the bridge is down the first session is answered in its own terminal.
  one.state.agents[0].agent_status = 'idle';
  one.state.agents[0].state_change_seq = 21;
  one.save();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const two = await fixture(t, { from: one });
  const after = await connect(t, two.base);
  const again = await after.frame((picture) => picture.machines[0].workspaces[0]?.agents[1]?.status === 'blocked');
  const still = again.machines[0].workspaces[0].agents[1];
  assert.deepEqual([still.since, still.approx], [beta.since, false], 'the wait kept its start through the restart');
  const events = logged(two.keep);
  assert.deepEqual(events.filter((event) => event.id === 'demo/w1:p2#20').map((event) => event.t), ['wait', 'ask']);
  const closed = events.find((event) => event.t === 'end' && event.id === 'demo/w1:p1#1');
  assert.deepEqual([closed.floor, closed.at >= beta.since + 1000], [true, true]);
});

// A stand-in for the claude command: it notes that it was asked, and answers in the form asked for.
function standIn(home, reply) {
  const bin = path.join(home, 'claude-stand-in.mjs');
  writeFileSync(bin, `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
let read = '';
process.stdin.on('data', (chunk) => { read += chunk; });
process.stdin.on('end', () => {
  appendFileSync(new URL('asked', import.meta.url), JSON.stringify(read) + '\\n');
  console.log(${JSON.stringify(reply)});
});
`, { mode: 0o755 });
  return bin;
}

test('no model is asked for a suggestion unless the owner has turned suggestions on', { timeout: 30000 }, async (t) => {
  const home = mkdtempSync(path.join(tmpdir(), 'advice-off-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const bin = standIn(home, 'ANSWER: 1\nREASON: Made up.');
  const { base } = await fixture(t, { env: { HERDR_WORLD_CLAUDE: bin } });
  const { until, frame } = await connect(t, base);
  await until((agent) => agent.dialog?.question === 'Read A?');
  const told = await frame((picture) => picture.machines[0].workspaces[0].agents[0].facts);
  await new Promise((resolve) => setTimeout(resolve, 2500));
  assert.equal(told.suggesting, false);
  assert.equal(told.machines[0].workspaces[0].agents[0].advice, null);
  assert.equal(existsSync(path.join(home, 'asked')), false, 'the claude command was never started');
});

test('with suggestions on, a waiting question gets one on its card and in the log, and it is never sent', { timeout: 30000 }, async (t) => {
  const home = mkdtempSync(path.join(tmpdir(), 'advice-on-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const bin = standIn(home, 'ANSWER: 1\nREASON: It only reads the made-up file A and changes nothing.');
  const { base, keep, inputs } = await fixture(t, { env: { HERDR_WORLD_CLAUDE: bin, HERDR_WORLD_SUGGEST: 'on' } });
  const { frame } = await connect(t, base);
  const told = await frame((picture) => picture.machines[0].workspaces[0]?.agents[0]?.advice);
  assert.equal(told.suggesting, true);
  assert.deepEqual(told.machines[0].workspaces[0].agents[0].advice, { key: '1', reason: 'It only reads the made-up file A and changes nothing.' });
  const asked = readFileSync(path.join(home, 'asked'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(asked.length, 1);
  assert.match(asked[0], /^Agent tool: agent\nFolder: \/sample\n/);
  assert.match(asked[0], /The question: Read A\?\nThe answers on offer:\n1\. Yes\n2\. No$/);
  const advice = logged(keep).filter((event) => event.t === 'advice');
  assert.deepEqual(advice.map((event) => [event.id, event.key, event.reason]), [['demo/w1:p1#1', '1', 'It only reads the made-up file A and changes nothing.']]);
  assert.deepEqual(inputs(), [], 'advice is words on a card: nothing was sent to the agent');
});
