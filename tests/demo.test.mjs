// The made-up fleet: its screens read by the page's own reader as real ones are, the bridge run on
// it end to end, and nothing of it able to reach a real Herdr.
//
//   node --test tests/demo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseDialog } from '../bridge/live.mjs';
import { digest, meterOf, plainOf, topicOf } from '../world/screen.js';
import { FLEET } from '../demo/tasks.mjs';
import { fieldOf, machineAt, play } from '../demo/play.mjs';
import { startDemo } from '../demo/start.mjs';
import { tokenOf } from './fixture.mjs';

const START = Date.parse('2026-01-05T09:00:00Z');
const sessions = FLEET.flatMap((machine) => machine.spaces.flatMap((space) => space.sessions.map((session) => ({ machine, session }))));

test('five machines and twenty sessions, at least one of them waiting when the demo starts', () => {
  assert.equal(FLEET.length, 5);
  assert.equal(sessions.length, 20);
  const now = sessions.map(({ session }) => play(session, 0).status);
  assert.ok(now.filter((status) => status === 'blocked').length >= 3, now.join(' '));
  assert.ok(now.filter((status) => status === 'working').length >= 5, now.join(' '));
});

test('every screen of an hour of the demo is read as a real one: question, answers, work and gauges', () => {
  const seen = { blocked: 0, working: 0, done: 0, idle: 0 };
  const asked = new Set();
  for (const machine of FLEET) {
    const events = [];
    for (let clock = 0; clock < 3600; clock += 31) {
      const { panes } = machineAt(machine, events, { start: START, now: START + clock * 1000 });
      for (const pane of panes) {
        const where = machine.id + ' ' + pane.id + ' at ' + clock + ' s';
        const text = plainOf(pane.screen);
        const { status, question } = pane.now;
        seen[status] += 1;
        const dialog = status === 'blocked' ? parseDialog(pane.screen, 'claude') : null;
        const view = digest(pane.screen, dialog?.question);
        assert.equal(view.plain, false, where + ' is not read as a conversation');
        assert.ok(topicOf(view)?.text, where + ' has no topic');
        assert.deepEqual(view.items.filter((item) => item.kind === 'other'), [], where + ' has lines the reader does not know');
        if (status === 'blocked') {
          asked.add(question.ask);
          assert.equal(dialog.sure, true, where + ' is not read');
          assert.equal(dialog.question, question.ask, where);
          const send = (key) => events.push({ at: START + clock * 1000, machine: machine.id, command: ['agent', 'send-keys', pane.id, key] });
          if (pane.now.pointer === fieldOf(question)) {
            assert.equal(dialog.typing, question.options.at(-1)[0], where);
            send('up');
            continue;
          }
          assert.deepEqual(dialog.options.map((option) => option.key), question.options.map((_, i) => String(i + 1)), where);
          dialog.options.forEach((option, i) => {
            assert.equal(option.label, question.options[i][0], where);
            if (question.options[i][1]) assert.equal(option.detail, question.options[i][1], where);
          });
          if (question.command) assert.ok(view.wants.includes(question.command), where + ' does not say what it wants to run');
          // Answered now and then, each answer in its turn, so every branch is walked.
          if (clock % 2 === 0) send(String(1 + (clock % question.options.length)));
        } else {
          assert.equal(Boolean(view.working), status === 'working', where + ' is ' + status + ' and reads as ' + (view.working || 'at rest'));
          const meter = meterOf(text);
          assert.ok(meter?.gauges.some((gauge) => gauge.name === 'ctx'), where + ' has no gauge');
        }
      }
    }
    assert.ok(!events.length || events.length > 3, machine.id + ' was hardly answered');
  }
  for (const [status, times] of Object.entries(seen)) assert.ok(times > 50, status + ' was seen ' + times + ' times');
  assert.ok(asked.size >= 4, [...asked].join(' | '));
});

test('a session answers to its keys, its words and its stop key, and each change of state is newer', () => {
  const { session } = sessions.find((item) => item.session.name === 'Rate limits');
  const at = (clock, ...inputs) => play(session, clock, inputs);
  assert.equal(at(5).status, 'blocked');
  assert.equal(at(5, { t: 3, keys: ['down'] }).pointer, 1);
  assert.equal(at(5, { t: 3, keys: ['up'] }).pointer, 3);
  assert.equal(at(5, { t: 3, keys: ['down', 'down', 'down', 'down', 'down'] }).pointer, 3, 'the last row is the last');
  assert.deepEqual([at(5, { t: 3, keys: ['4', '1', 'enter'] })].map(({ status, pointer }) => [status, pointer]), [['blocked', 3]], 'its text field takes no number for an answer');
  const second = at(60, { t: 2, keys: ['down'] }, { t: 3, keys: ['enter'] });
  assert.equal(second.status, 'done');
  assert.match(JSON.stringify(second.items), /Each address now has/);
  assert.equal(at(5, { t: 3, keys: ['2'] }).status, 'working');
  assert.equal(at(9, { t: 3, keys: ['2'] }, { t: 8, keys: ['esc'] }).status, 'idle');
  assert.equal(at(5, { t: 3, keys: ['esc'] }).status, 'idle');
  assert.equal(at(5, { t: 3, text: 'hello' }).status, 'blocked', 'words do not answer a dialog');
  const told = at(20, { t: 3, keys: ['1'] }, { t: 4, text: 'and tell support' });
  assert.match(JSON.stringify(told.items), /and tell support.*made-up session/);
  let last = -1;
  for (let clock = 0; clock < 900; clock += 1) {
    const { changes } = play(session, clock, [{ t: 30, keys: ['1'] }]);
    assert.ok(changes >= last, 'the count of changes went back');
    last = changes;
  }
  assert.ok(last > 6, 'it goes on to another task');
});

// ---- the bridge on it ----
async function open(t, options) {
  const demo = await startDemo(options);
  const reader = {};
  t.after(async () => {
    await reader.cancel?.().catch(() => {});
    await demo.stop();
    rmSync(demo.folder, { recursive: true, force: true });
  });
  const token = await tokenOf(demo.base);
  const stream = (await fetch(demo.base + '/events?t=' + token)).body.pipeThrough(new TextDecoderStream()).getReader();
  reader.cancel = () => stream.cancel();
  let buffer = '';
  const until = async (test) => {
    for (;;) {
      const end = buffer.indexOf('\n\n');
      if (end < 0) {
        const { value, done } = await stream.read();
        if (done) throw new Error('the stream ended');
        buffer += value;
        continue;
      }
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (!frame.startsWith('data: ')) continue;
      const state = JSON.parse(frame.slice(6));
      const found = test(state, state.machines.flatMap((machine) => machine.workspaces.flatMap((space) => space.agents.map((agent) => ({ ...agent, machine: machine.id, space: space.id })))));
      if (found) return found;
    }
  };
  const post = async (path, body) => {
    const answer = await fetch(demo.base + path, { method: 'POST', headers: { 'x-herdr-world': token, origin: demo.base, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: answer.status, ...(await answer.json()) };
  };
  const sent = () => readFileSync(demo.log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  return { demo, token, until, post, sent };
}

test('the bridge shows the whole made-up fleet, and an answer goes to the input log and is acted on', async (t) => {
  const { until, post, sent } = await open(t);
  const waiting = await until((state, agents) => state.demo === true && state.machines.every((machine) => machine.online) && agents.length === 20 && agents.filter((agent) => agent.dialog?.revision).length >= 3 && agents);
  const asking = waiting.find((agent) => agent.dialog?.revision && agent.machine !== 'tower');
  assert.equal(asking.dialog.options.length >= 3, true);
  assert.equal((await post('/api/prompt', { machine: asking.machine, pane: asking.pane, text: 'hello' })).code, 'agent_blocked');
  assert.equal((await post('/api/keys', { machine: asking.machine, pane: asking.pane, keys: ['1'], seq: asking.seq, revision: 'stale' })).code, 'question_changed');
  assert.deepEqual(sent(), [], 'nothing refused is sent');
  const done = await post('/api/keys', { machine: asking.machine, pane: asking.pane, keys: ['1'], seq: asking.seq, revision: asking.dialog.revision });
  assert.equal(done.status, 200, done.error);
  assert.deepEqual(sent().map(({ machine, command }) => [machine, ...command]), [[asking.machine, 'agent', 'send-keys', asking.pane, 'down'], [asking.machine, 'agent', 'send-keys', asking.pane, 'up', 'enter']], 'as the bridge answers Claude Code: the pointer is moved, looked at, and only then the row is taken');
  await until((state, agents) => agents.find((agent) => agent.key === asking.key)?.status === 'working');
});

test('a new space, a new session, names and closing all stay inside the demo', async (t) => {
  const { until, post, sent } = await open(t);
  await until((state) => state.machines.every((machine) => machine.online));
  const space = await post('/api/open', { machine: 'studio', ship: 'heron', folder: '~/work/new thing', launcher: 'claude', name: 'new thing' });
  assert.equal(space.status, 200, space.error);
  const agent = await until((state, agents) => agents.find((item) => item.key === space.key));
  assert.equal(agent.folder, '~/work/new thing');
  const beside = await post('/api/open', { machine: 'studio', workspace: agent.space, launcher: 'claude' });
  assert.equal(beside.status, 200, beside.error);
  assert.match((await post('/api/open', { machine: 'studio', workspace: agent.space, launcher: 'nosuch' })).error, /command not found/);
  assert.equal((await post('/api/rename', { machine: 'studio', workspace: agent.space, name: 'renamed' })).status, 200);
  await until((state) => state.machines.find((machine) => machine.id === 'studio').workspaces.some((item) => item.label === 'renamed' && item.agents.length === 2));
  assert.equal((await post('/api/prompt', { machine: 'studio', pane: agent.pane, text: 'say hello' })).status, 200);
  assert.equal((await post('/api/close', { machine: 'studio', pane: agent.pane, sure: true })).status, 200);
  await until((state, agents) => !agents.some((item) => item.key === agent.key));
  assert.ok(sent().every((event) => event.machine === 'studio'));
});

test('nothing in the demo can start a real herdr, hc or ssh, and it leaves only its input log', async (t) => {
  for (const file of ['herdr.mjs', 'play.mjs', 'tasks.mjs']) assert.doesNotMatch(readFileSync(new URL('../demo/' + file, import.meta.url), 'utf8'), /child_process|node:net|node:http|fetch\(/, file);
  const { demo, token } = await open(t);
  // An image for a made-up machine has nowhere to go: it has no address.
  const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
  const answer = await fetch(demo.base + '/api/attach?machine=studio&pane=w1:p1', { method: 'POST', headers: { 'x-herdr-world': token, origin: demo.base, 'content-type': 'image/png' }, body: png });
  assert.notEqual(answer.status, 200);
  await demo.stop();
  assert.equal(existsSync(demo.folder), false, 'an unused demo leaves nothing behind');
  assert.ok(dirname(demo.log) === demo.folder);
});
