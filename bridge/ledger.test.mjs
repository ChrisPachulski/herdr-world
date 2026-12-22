// The log of waits as a running bridge keeps it: against the stand-in fleet of tests/fixture.mjs,
// whose one machine, two sessions and questions are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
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
