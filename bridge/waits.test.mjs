import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHearing, createWaits, dayOf, figures, parseLines, rebuild, sameness } from './waits.mjs';
import { parseDialog } from './live.mjs';
import { connect, fixture } from '../tests/fixture.mjs';

const MIN = 60000;
const NOON = new Date(2026, 0, 15, 12).getTime();

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'waits-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const linesOf = (dir) => readdirSync(dir).filter((name) => name.endsWith('.jsonl')).sort().flatMap((name) => parseLines(readFileSync(join(dir, name), 'utf8')));

// One bridge as the server drives it, on a clock of the test's own. Each look is every agent of
// one machine: pane -> [status, seq, screen].
function bridge(dir, by) {
  const waits = createWaits({ dir, by });
  const held = new Map();
  return {
    waits,
    look(now, agents, machine = 'hub') {
      for (const [pane, [status, seq, screen]] of Object.entries(agents)) {
        const key = machine + '/' + pane;
        const was = held.get(key);
        if (!was || was.status !== status || was.seq !== seq) held.set(key, { status, seq, since: now, approx: !was });
        waits.saw(key, held.get(key), !was, { kind: 'claude', name: pane, space: 'w1', folder: '~/sample' }, now);
        if (status === 'blocked') waits.asked({ key, seq, kind: 'claude', folder: '~/sample' }, { ...parseDialog(screen, 'claude'), revision: by + key + seq + screen }, screen, now);
      }
      const live = new Set(Object.keys(agents).map((pane) => machine + '/' + pane));
      waits.polled(machine, live, now);
      for (const key of held.keys()) if (key.startsWith(machine + '/') && !live.has(key)) held.delete(key);
      return held;
    },
    // A send as /api/keys carries one, answered with status after took ms of the real clock.
    send(pane, seq, screen, key, { status = 200, via = 'desk', code } = {}) {
      const res = { statusCode: status, end() {} };
      waits.watch(res, '/api/keys', { machine: 'hub', pane, seq, revision: by + 'hub/' + pane + seq + screen, keys: [key], via });
      res.end(JSON.stringify(status === 200 ? { ok: true } : { code, error: 'no' }));
    },
  };
}
const ASK = (command) => ['─'.repeat(60), ' Bash command', '', '   ' + command, '', ' Do you want to proceed?', ' \u276f 1. Yes', '   2. No', '', ' esc to cancel'].join('\n');

test('time in a state is restored after a restart, and a state that changed meanwhile starts again', (t) => {
  const dir = folder(t);
  const first = bridge(dir, 'a');
  first.look(NOON, { 'w1:p1': ['idle', 1], 'w1:p2': ['working', 2] });
  first.look(NOON + MIN, { 'w1:p1': ['blocked', 3, ASK('ls')], 'w1:p2': ['working', 2] });
  const again = bridge(dir, 'a').look(NOON + 20 * MIN, { 'w1:p1': ['blocked', 3, ASK('ls')], 'w1:p2': ['idle', 9] });
  assert.deepEqual(again.get('hub/w1:p1'), { status: 'blocked', seq: 3, since: NOON + MIN, approx: false });
  assert.deepEqual(again.get('hub/w1:p2'), { status: 'idle', seq: 9, since: NOON + 20 * MIN, approx: true });
  const { waits } = rebuild(linesOf(dir));
  assert.equal(waits.length, 1);
  assert.equal(waits[0].questions.length, 1, 'the same question is written once over a restart');
  assert.equal(waits[0].end, null);
});

// A day by script: when each pane truly blocked, what it asked, and when it was let go. The
// bridge looks every 20 seconds, is off for ten minutes at noon, and sees all but that.
const DAY = [
  { pane: 'w1:p1', from: 1, asks: [[0, 'npm test']], to: 4 },
  { pane: 'w1:p2', from: 2, asks: [[0, 'git push'], [3, 'git push --force']], to: 14 },
  { pane: 'w1:p1', from: 30, asks: [[0, 'npm run build']], to: 52 },
  { pane: 'w2:p7', from: 31, asks: [[0, 'rm -r build']], to: 33, gone: true },
  { pane: 'w1:p2', from: 70, asks: [[0, 'npm test']], to: null },
];
const until = 90;
function screenAt(minute) {
  const agents = {};
  for (const pane of ['w1:p1', 'w1:p2', 'w2:p7']) {
    const list = DAY.filter((item) => item.pane === pane);
    const past = list.filter((item) => item.from <= minute);
    const now = past.at(-1);
    const waiting = now && (now.to === null || minute < now.to);
    if (now?.gone && !waiting) continue;
    const seq = 10 + past.length * 2 - (waiting ? 1 : 0);
    agents[pane] = waiting ? ['blocked', seq, ASK(now.asks.filter(([at]) => now.from + at <= minute).at(-1)[1])] : ['working', seq];
  }
  return agents;
}
function play(dir, by, { every = 1 / 3, offset = 0, off = [Infinity, 0] } = {}) {
  let one = bridge(dir, by);
  let was = false;
  for (let minute = offset; minute <= until; minute += every) {
    if (minute >= off[0] && minute < off[1]) {
      was = true;
      continue;
    }
    if (was) one = bridge(dir, by);
    was = false;
    one.look(NOON + minute * MIN, screenAt(minute));
  }
}
function faithful(waits, slack) {
  assert.equal(waits.length, DAY.length);
  for (const item of DAY) {
    const wait = waits.find((entry) => entry.pane === item.pane && Math.abs(entry.since - NOON - item.from * MIN) <= slack);
    assert.ok(wait, item.pane + ' at ' + item.from);
    assert.deepEqual(wait.questions.map((entry) => entry.wants ?? entry.question).length, item.asks.length, item.pane + ' questions');
    if (item.to === null) assert.equal(wait.end, null);
    else {
      assert.ok(Math.abs(wait.end.at - NOON - item.to * MIN) <= slack, item.pane + ' end');
      assert.equal(wait.end.to === 'gone', !!item.gone);
    }
  }
}

test('a scripted day is rebuilt from the log, over a restart in the middle of a wait', (t) => {
  const dir = folder(t);
  play(dir, 'a', { off: [35, 45] });
  const book = rebuild(linesOf(dir));
  faithful(book.waits, 21000);
  const sums = figures(book, NOON, NOON + until * MIN);
  assert.equal(sums.answered, 3);
  assert.ok(Math.abs(sums.median - 12) < 0.5 && Math.abs(sums.worst - 22) < 0.5, JSON.stringify(sums));
  assert.equal(sums.waiting, 1);
});

test('two bridges on one pane count each wait and question once, whichever order their lines come in', (t) => {
  const a = folder(t);
  const b = folder(t);
  play(a, 'a', { off: [35, 45] });
  play(b, 'b', { every: 1, offset: 0.4 });
  const [one, two] = [linesOf(a), linesOf(b)];
  const alone = figures(rebuild(one), NOON, NOON + until * MIN);
  for (const events of [[...one, ...two], [...two, ...one], [...one, ...two, ...one]]) {
    const book = rebuild(events);
    faithful(book.waits, 21000);
    const sums = figures(book, NOON, NOON + until * MIN);
    assert.equal(sums.answered, alone.answered);
    assert.equal(sums.questions, alone.questions);
    assert.ok(Math.abs(sums.hours - alone.hours) < 0.02);
  }
});

test('an answer is counted where it was sent from, and refused and failed sends are kept', (t) => {
  const dir = folder(t);
  const one = bridge(dir, 'a');
  const now = Date.now();
  const at = (minutes) => now + minutes * MIN;
  one.look(at(-9), { 'w1:p1': ['working', 1], 'w1:p2': ['working', 1], 'w1:p3': ['working', 1] });
  one.look(at(-6), { 'w1:p1': ['blocked', 2, ASK('ls')], 'w1:p2': ['blocked', 2, ASK('pwd')], 'w1:p3': ['blocked', 2, ASK('id')] });
  one.send('w1:p1', 2, ASK('ls'), '1', { status: 409, code: 'question_changed' });
  one.send('w1:p1', 2, ASK('ls'), 'down');
  one.send('w1:p1', 2, ASK('ls'), '1');
  one.send('w1:p2', 2, ASK('pwd'), 'esc', { via: 'window' });
  one.send('w1:p3', 2, ASK('id'), '2', { status: 502 });
  one.look(at(0.01), { 'w1:p1': ['working', 3], 'w1:p2': ['idle', 3], 'w1:p3': ['blocked', 2, ASK('id')] });
  one.look(at(4), { 'w1:p1': ['working', 3], 'w1:p2': ['idle', 3], 'w1:p3': ['working', 3] });
  const { waits } = rebuild(linesOf(dir));
  assert.deepEqual(waits.map((wait) => wait.via).sort(), ['desk', 'terminal', 'window']);
  const [first] = waits;
  assert.deepEqual(first.sends.map((send) => [send.key, send.label, send.result, send.code]), [['1', 'Yes', 'refused', 'question_changed'], ['down', '', 'sent', null], ['1', 'Yes', 'sent', null]]);
  const sums = figures(rebuild(linesOf(dir)), at(-60), at(5));
  assert.deepEqual([sums.answered, sums.sent, sums.refused, sums.failed], [3, 3, 1, 1]);
  assert.ok(Math.abs(sums.desk - 1 / 3) < 1e-9);
});

test('a wait that ended with nobody watching is no answer, and its hours stop when it was last seen', (t) => {
  const dir = folder(t);
  const one = bridge(dir, 'a');
  one.look(NOON, { 'w1:p1': ['working', 1] });
  for (let minute = 1; minute <= 7; minute += 1) one.look(NOON + minute * MIN, { 'w1:p1': ['blocked', 2, ASK('ls')] });
  bridge(dir, 'a').look(NOON + 600 * MIN, { 'w1:p1': ['working', 3] });
  const book = rebuild(linesOf(dir));
  assert.equal(book.waits[0].unsure, true);
  const sums = figures(book, NOON, NOON + 700 * MIN);
  assert.equal(sums.worst, null);
  assert.ok(Math.abs(sums.hours - 0.1) < 0.001);
});

test('a line cut short by a kill loses only itself, and the files are this account\'s alone', (t) => {
  const dir = folder(t);
  const now = Date.now();
  bridge(dir, 'a').look(now, { 'w1:p1': ['blocked', 2, ASK('ls')] });
  const file = join(dir, dayOf(now) + '.jsonl');
  writeFileSync(file, readFileSync(file, 'utf8') + '{"at":12,"t":"en');
  bridge(dir, 'a').look(now + 1000, { 'w1:p1': ['working', 3] });
  assert.deepEqual(linesOf(dir).map((event) => event.t), ['blocked', 'question', 'end']);
  assert.equal(statSync(file).mode & 0o077, 0);
});

test('questions are the same only when every letter of the dialog, the agent and its folder are', () => {
  const agent = { kind: 'claude', folder: '~/sample' };
  const long = 'node build.mjs ' + 'x'.repeat(230);
  const talk = '\u23fa Something else was said here.\n\n';
  const same = (a, b, x = agent, y = agent) => sameness(x, a).same === sameness(y, b).same;
  assert.ok(same(talk + ASK('npm test'), ASK('npm test')), 'the conversation above is not the question');
  assert.ok(!same(ASK(long + 'a'), ASK(long + 'b')), 'past where the display cuts a line');
  assert.ok(!same(ASK('rm a b'), ASK('rm a  b')));
  assert.ok(!same(ASK('ls'), ASK('ls').replace('2. No', '2. Never')));
  assert.ok(!same(ASK('ls'), ASK('ls'), agent, { ...agent, folder: '~/other' }));
  assert.ok(!same(ASK('ls'), ASK('ls'), agent, { ...agent, kind: 'codex' }));
  assert.equal(sameness(agent, ASK('ls')).alone, false);
  assert.equal(sameness(agent, ASK('ls') .replace('ls', 'ls\n   … +12 lines (ctrl+e to expand)')).alone, true, 'part of it is hidden');
  assert.equal(sameness(agent, Array.from({ length: 30 }, (_, i) => '  line ' + i).join('\n') + '\n 1. Yes\n 2. No').alone, true, 'its top is off the screen');
});

// The command a hearing asks for, run by a real shell in a scratch home, as ssh would run it.
function elsewhere(t) {
  const home = folder(t);
  const dir = join(home, '.config', 'herdr-world', 'waits');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(home, '.config', 'herdr-world', 'berths.json'), '{"hub":{"w1":{"ship":"mule"}}}\n');
  return { dir, run: (command) => execFileSync('/bin/sh', ['-c', command], { env: { PATH: process.env.PATH, HOME: home }, encoding: 'utf8' }) };
}
const PAIRINGS = 'cat ~/.config/herdr-world/berths.json';

test('another bridge\'s log comes behind its pairings, read on from where the last read ended, a whole line at a time', (t) => {
  const { dir, run } = elsewhere(t);
  const heard = [];
  const hearing = createHearing({ hear: (events) => heard.push(events) });
  const line = (p, at) => JSON.stringify({ at, by: 'b', t: 'blocked', m: 'hub', p, seq: 1, since: at });
  const [old, now] = [NOON - 24 * 60 * MIN, NOON];
  writeFileSync(join(dir, dayOf(old) + '.jsonl'), line('w1:p0', old) + '\n');
  writeFileSync(join(dir, dayOf(now) + '.jsonl'), line('w1:p1', now) + '\n' + line('w1:p2', now).slice(0, 20));
  const asked = [];
  const look = (at) => {
    asked.push(hearing.behind('b', PAIRINGS, MIN, at));
    return JSON.parse(hearing.take('b', run(asked.at(-1))));
  };
  assert.equal(look(now).hub.w1.ship, 'mule');
  assert.deepEqual(heard.at(-1).map((event) => event.p).sort(), ['w1:p0', 'w1:p1']);
  assert.equal(look(now + 1000).hub.w1.ship, 'mule', 'between two reads of the log the pairings still come');
  assert.equal(asked[1], PAIRINGS);
  writeFileSync(join(dir, dayOf(now) + '.jsonl'), line('w1:p1', now) + '\n' + line('w1:p2', now) + '\n');
  look(now + MIN);
  assert.deepEqual(heard.at(-1).map((event) => event.p).sort(), ['w1:p0', 'w1:p1', 'w1:p2']);
  look(now + 2 * MIN);
  assert.equal(heard.length, 2, 'nothing new is told twice');
  assert.equal(asked.at(-1).match(/tail/g).length, 1, 'a day that is over and read whole is asked for no more');
});

test('a machine with pairings and no wait log still gives its pairings', (t) => {
  const { dir, run } = elsewhere(t);
  rmSync(dir, { recursive: true });
  const hearing = createHearing({ hear: () => assert.fail('nothing was heard') });
  assert.equal(JSON.parse(hearing.take('b', run(hearing.behind('b', PAIRINGS, 0, NOON)))).hub.w1.ship, 'mule');
});

test('a question that stands is read again less and less often, and a new one soon', (t) => {
  for (const [every, tick, most] of [[{ least: 20000, most: 300000 }, 20000, 20], [{ least: 6000, most: 45000 }, 2000, 88]]) {
    const waits = createWaits({ dir: folder(t), by: 'a' });
    let reads = 0;
    const agents = [1, 2, 3, 4, 5].map((n) => ({ key: 'hub/w1:p' + n, seq: 1, kind: 'claude', folder: '~/sample' }));
    const ask = (agent, now, command = 'ls') => waits.asked(agent, { ...parseDialog(ASK(command), 'claude'), revision: agent.key + command }, ASK(command), now);
    for (const agent of agents) {
      waits.saw(agent.key, { status: 'blocked', seq: 1, since: NOON, approx: false }, true, agent, NOON);
      ask(agent, NOON);
    }
    for (let now = NOON; now < NOON + 60 * MIN; now += tick) for (const agent of agents) if (waits.due(agent.key, now, every)) {
      reads += 1;
      ask(agent, now);
    }
    assert.ok(reads / 5 <= most, reads + ' reads');
    // A new question on the same state is looked at soon again.
    const later = NOON + 61 * MIN;
    ask(agents[0], later, 'pwd');
    assert.ok(waits.due(agents[0].key, later + every.least, every));
    assert.ok(!waits.due(agents[0].key, later + every.least + 1, every), 'a look that fails waits its turn');
  }
});

test('posts that name no machine or pane go through the wait log untouched and are not in it', { timeout: 60000 }, async (t) => {
  const { base, keep } = await fixture(t);
  const { until } = await connect(t, base);
  await until((a) => a.dialog?.question === 'Read A?');
  const token = (await (await fetch(base + '/')).text()).match(/name="herdr-world-token" content="([^"]+)"/)[1];
  const post = async (action, body) => {
    const res = await fetch(base + action, { method: 'POST', headers: { 'content-type': 'application/json', 'x-herdr-world': token, origin: base }, body: JSON.stringify(body) });
    return [res.status, await res.json()];
  };
  assert.deepEqual(await post('/api/graphics', { level: 'high' }), [200, { level: 'high' }]);
  assert.equal((await post('/api/launchers', { launchers: [{ name: 'claude', engine: 'Claude', checks: 'reviewed', says: '', runs: 'claude' }] }))[0], 200);
  for (const action of ['/api/keys', '/api/prompt', '/api/close']) {
    for (const body of [{}, { keys: ['1'] }, { machine: 'demo' }, { pane: 'w1:p1' }, { machine: 7, pane: { a: 1 } }]) assert.equal((await post(action, body))[0], 404, action);
  }
  assert.equal((await post('/api/nothing', {}))[0], 404);
  assert.equal(linesOf(join(keep, 'waits')).filter((event) => event.t === 'answer').length, 0);
});

test('a real bridge logs a question that changes under one state, the send and the end, and picks the wait up after a restart', { timeout: 90000 }, async (t) => {
  const { base, state, save, keep, restart } = await fixture(t, { plain: true });
  const { until, keys } = await connect(t, base);
  await until((a) => a.dialog?.question === 'Read A?');
  state.screens['w1:p1'] = 'Read B?\n1. Yes\n2. No';
  save();
  const second = await until((a) => a.dialog?.question === 'Read B?');
  await restart();
  const back = await connect(t, base);
  const third = await back.until((a) => a.dialog?.question === 'Read B?');
  assert.equal(third.since, second.since);
  assert.equal((await back.keys({ seq: third.seq, revision: 'stale', via: 'desk' })).status, 409);
  assert.equal((await back.keys({ seq: third.seq, revision: third.dialog.revision, via: 'desk' })).status, 200);
  state.agents[0].agent_status = 'working';
  state.agents[0].state_change_seq = 9;
  save();
  await back.until((a) => a.status === 'working');
  const { waits } = rebuild(linesOf(join(keep, 'waits')));
  const [wait] = waits.filter((item) => item.pane === 'w1:p1');
  assert.deepEqual(wait.questions.map((item) => item.question), ['Read A?', 'Read B?']);
  assert.deepEqual(wait.sends.map((send) => [send.key, send.label, send.result, send.via]), [['1', '', 'refused', 'desk'], ['1', 'Yes', 'sent', 'desk']]);
  assert.equal(wait.via, 'desk');
  assert.equal(wait.end.to, 'working');
});
