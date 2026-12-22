// The live line against a stand-in Herdr (tests/sim/herdr.mjs) that answers as Herdr 0.9.5
// does and can be made to misbehave. Names and questions here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { answerOf, createLine, createLocalWay, LIFECYCLE, LIFECYCLE_EARLY, panesOf, subscribeRequest, wire } from './line.mjs';
import { createHerdr } from '../tests/sim/herdr.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(check, limit = 4000, what = 'the condition') {
  const end = Date.now() + limit;
  for (;;) {
    const got = check();
    if (got) return got;
    if (Date.now() > end) throw new Error(`${what} did not come true in ${limit} ms`);
    await pause(5);
  }
}

// One made-up machine with a space, a waiting session and a working one, and a line to it.
async function rig(t, { every = 5000, deadline = 400 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hw-line-'));
  const herdr = createHerdr({ socket: join(dir, 'h.sock') });
  const space = herdr.space('Synthetic');
  const alpha = herdr.session(space, { status: 'working', name: 'Alpha (made up)', screen: 'Working on the sample.' });
  const beta = herdr.session(space, { status: 'idle', name: 'Beta (made up)' });
  await herdr.start();
  const seen = [];
  const states = [];
  const way = createLocalWay({ status: async () => ({ running: herdr.running(), socket: herdr.socket }) });
  const pace = { every, deadline };
  const line = createLine({
    name: 'demo',
    way,
    pace: () => pace,
    onSnapshot: (snapshot, about) => seen.push({ snapshot, about, at: Date.now() }),
    onState: (state, why) => states.push({ state, why, at: Date.now() }),
  });
  t.after(async () => {
    line.stop();
    herdr.wake();
    await herdr.stop();
    rmSync(dir, { recursive: true, force: true });
  });
  const status = (pane) => seen.at(-1)?.snapshot.agents.find((agent) => agent.pane_id === pane)?.agent_status;
  return { herdr, line, seen, states, pace, space, alpha, beta, status };
}

test('the request names every lifecycle change and each pane by itself', () => {
  const request = subscribeRequest(['w1:p1', 'w1:p2']);
  assert.equal(request.method, 'events.subscribe');
  assert.equal(request.params.subscriptions.length, LIFECYCLE.length + 2);
  assert.deepEqual(request.params.subscriptions.at(-1), { type: 'pane.agent_status_changed', pane_id: 'w1:p2' });
  assert.deepEqual(panesOf({ panes: [{ pane_id: 'w2:p1' }, { pane_id: 'w1:p9' }, {}] }), ['w1:p9', 'w2:p1']);
});

test('half a message is never handed on as a line', async () => {
  const stream = new PassThrough();
  const conn = wire(stream, stream, () => stream.destroy());
  const lines = [];
  let closed = null;
  conn.lines((line) => lines.push(line));
  conn.closed((why) => (closed = why));
  stream.write('{"a":1}\n{"b":');
  stream.end();
  await until(() => closed);
  assert.deepEqual(lines, ['{"a":1}']);
  assert.equal(closed, 'half a message');
  assert.throws(() => answerOf('{"id":"x","result":{"snap'), /half a message/);
  assert.throws(() => answerOf('{"id":"x","error":{"code":"pane_not_found","message":"pane w9:p9 not found"}}'), /pane w9:p9 not found/);
});

test('a line comes up, and a block is heard when it happens, not on the beat', async (t) => {
  const { herdr, line, seen, states, alpha, status } = await rig(t);
  line.start();
  await until(() => line.live());
  assert.equal(states.at(-1).state, 'live');
  assert.equal(status(alpha), 'working');
  await pause(50);
  const before = seen.length;
  const at = Date.now();
  const seq = herdr.set(alpha, 'blocked', 'Read A?\n1. Yes\n2. No');
  await until(() => status(alpha) === 'blocked');
  assert.ok(Date.now() - at < 300, `the block took ${Date.now() - at} ms with a five-second beat`);
  assert.equal(seen.at(-1).snapshot.agents.find((agent) => agent.pane_id === alpha).state_change_seq, seq);
  assert.ok(seen.length > before);
  assert.equal(await line.read(alpha, 120), 'Read A?\n1. Yes\n2. No\n', 'a read over the line is the screen as the command prints it');
  assert.equal(await line.read(alpha, 2, 'recent-unwrapped', 'ansi'), '1. Yes\n2. No\n', 'the command\'s name for a source is put as the socket names it');
});

test('a session started later is heard too: the subscription is renewed to name its pane', async (t) => {
  const { herdr, line, space, status } = await rig(t);
  line.start();
  await until(() => line.live());
  const gamma = herdr.session(space, { status: 'working', name: 'Gamma (made up)' });
  await until(() => status(gamma) === 'working');
  await until(() => herdr.counts().subscribes >= 2, 2000, 'a second subscription');
  await pause(60);
  herdr.set(gamma, 'blocked');
  await until(() => status(gamma) === 'blocked', 1000, 'the new session to be seen waiting');
});

test('a change Herdr sends no event for is seen on the beat', async (t) => {
  const { herdr, line, seen, alpha } = await rig(t, { every: 150, deadline: 300 });
  line.start();
  await until(() => line.live());
  herdr.label(alpha, 'Renamed (made up)');
  await until(() => seen.at(-1).snapshot.panes.find((pane) => pane.pane_id === alpha).label === 'Renamed (made up)', 1500);
});

test('a picture that is letter for letter the last one is marked unchanged', async (t) => {
  const { line, seen } = await rig(t, { every: 60, deadline: 300 });
  line.start();
  await until(() => line.live());
  await until(() => seen.length >= 4);
  assert.equal(seen[0].about.changed, true);
  assert.ok(seen.slice(1).every((item) => item.about.changed === false));
});

test('two changes in one tick both show, and the last one stands', async (t) => {
  const { herdr, line, alpha, beta, status, seen } = await rig(t);
  line.start();
  await until(() => line.live());
  herdr.set(alpha, 'blocked');
  herdr.set(beta, 'blocked');
  await until(() => status(alpha) === 'blocked' && status(beta) === 'blocked', 1000);
  herdr.set(alpha, 'working');
  const seq = herdr.set(alpha, 'blocked');
  herdr.set(beta, 'idle');
  await until(() => status(beta) === 'idle' && seen.at(-1).snapshot.agents.find((agent) => agent.pane_id === alpha).state_change_seq === seq, 1000);
  assert.equal(status(alpha), 'blocked');
});

test('refresh waits for a read begun after it was asked', async (t) => {
  const { herdr, line, alpha, status } = await rig(t);
  herdr.faults.delay = 40;
  line.start();
  await until(() => line.live());
  herdr.label(alpha, 'quiet change');                // no event: only a new read can show the next line
  herdr.state.panes.find((pane) => pane.pane_id === alpha).agent_status = 'blocked';
  assert.equal(await line.refresh(), true);
  assert.equal(status(alpha), 'blocked');
});

test('half a message and then the end costs the line a moment, never a wrong picture', async (t) => {
  const { herdr, line, states, alpha, status } = await rig(t, { every: 200, deadline: 250 });
  line.start();
  await until(() => line.live());
  herdr.faults.half = 1;
  herdr.faults.halfThen = 'close';
  herdr.set(alpha, 'blocked');
  await until(() => states.some((item) => item.state === 'down'), 3000, 'the line to fall');
  assert.match(states.find((item) => item.state === 'down').why, /half a message/);
  await until(() => line.live() && status(alpha) === 'blocked', 3000, 'the line to come back with the block showing');
});

test('half a message run into the next one is not read as either', async (t) => {
  const { herdr, line, states, alpha, beta, status } = await rig(t, { every: 200, deadline: 250 });
  line.start();
  await until(() => line.live());
  herdr.faults.half = 1;
  herdr.faults.halfThen = 'go';
  herdr.set(alpha, 'blocked');
  herdr.set(beta, 'blocked');
  await until(() => states.some((item) => item.state === 'down'), 3000, 'the line to fall');
  await until(() => line.live() && status(alpha) === 'blocked' && status(beta) === 'blocked', 3000, 'both blocks to show');
});

test('a subscription that stops mid-message and hangs is found deaf and opened afresh', async (t) => {
  const { herdr, line, alpha, beta, status } = await rig(t, { every: 150, deadline: 250 });
  line.start();
  await until(() => line.live());
  herdr.faults.half = 1;
  herdr.faults.halfThen = 'hang';
  herdr.set(alpha, 'blocked');
  await until(() => status(alpha) === 'blocked', 1000, 'the beat to show the block the event never announced');
  await until(() => line.info().renewals >= 1 && herdr.counts().subscribes >= 2, 3000, 'a new subscription');
  await pause(150);
  const at = Date.now();
  herdr.set(beta, 'blocked');
  await until(() => status(beta) === 'blocked', 1000);
  assert.ok(Date.now() - at < 120, 'the next change is heard as it happens again');
});

test('when Herdr quits the line says so within its beat and deadline, and comes back with Herdr', async (t) => {
  const { herdr, line, states, alpha, status } = await rig(t, { every: 150, deadline: 150 });
  line.start();
  await until(() => line.live());
  const at = Date.now();
  await herdr.stop();
  await until(() => states.at(-1).state === 'down', 1000);
  assert.ok(Date.now() - at <= 150 + 150 + 100, 'the fall is known at once: the subscription closed');
  herdr.set(alpha, 'blocked');
  await herdr.start();
  await until(() => line.live() && status(alpha) === 'blocked', 5000);
});

test('a machine that goes silent is given up within the beat and the deadline, and nothing late is shown', async (t) => {
  const { herdr, line, states, seen, alpha, status } = await rig(t, { every: 150, deadline: 150 });
  line.start();
  await until(() => line.live());
  await pause(20);
  const at = Date.now();
  herdr.sleep();
  await until(() => states.at(-1).state === 'down', 2000);
  const took = Date.now() - at;
  assert.ok(took <= 150 + 150 + 120, `silence was noticed after ${took} ms`);
  assert.match(states.at(-1).why, /no answer/);
  const shown = seen.length;
  herdr.set(alpha, 'blocked');
  await pause(200);
  assert.equal(seen.length, shown, 'a line that is down hands nothing on');
  herdr.wake();
  await until(() => line.live() && status(alpha) === 'blocked', 5000);
});

test('events Herdr says it lost bring a new subscription and a fresh picture', async (t) => {
  const { herdr, line, alpha, status } = await rig(t);
  line.start();
  await until(() => line.live());
  herdr.state.panes.find((pane) => pane.pane_id === alpha).agent_status = 'blocked';   // changed, and the event for it lost
  herdr.lose();
  await until(() => line.live() && status(alpha) === 'blocked', 3000);
});

test('a Herdr under load that drops snapshots never leaves a wrong picture standing', async (t) => {
  const { herdr, line, alpha, beta, status } = await rig(t, { every: 100, deadline: 150 });
  herdr.faults.drop = 0.2;
  herdr.faults.delay = () => Math.random() * 80;
  line.start();
  for (let round = 0; round < 4; round += 1) {
    const want = round % 2 ? 'working' : 'blocked';
    herdr.set(alpha, want);
    herdr.set(beta, want === 'blocked' ? 'idle' : 'blocked');
    // The line falls each time a snapshot comes back as nothing, and tries again; whenever it
    // is live, what it last handed on is what is true.
    await until(() => line.live() && status(alpha) === want && status(beta) !== want, 15000, `round ${round}`);
  }
});

test('a read that fails after the line fell and came back does not bring the new line down', async (t) => {
  const { herdr, line, states, alpha, status } = await rig(t, { every: 5000, deadline: 600 });
  line.start();
  await until(() => line.live());
  // One read is kept waiting past its deadline; meanwhile the line is told its way is gone,
  // and comes straight back, well before that deadline passes.
  let slow = 1;
  herdr.faults.delay = () => (slow-- > 0 ? 1500 : 0);
  line.kick();
  await pause(40);
  line.lost('the way went away');
  await until(() => line.live(), 2000, 'the line to come back');
  const falls = states.filter((item) => item.state === 'down').length;
  await pause(600);                                  // the kept read's deadline passes in here
  assert.equal(states.filter((item) => item.state === 'down').length, falls, 'the late failure belonged to the line that was');
  assert.equal(line.live(), true);
  herdr.set(alpha, 'blocked');
  await until(() => status(alpha) === 'blocked', 1000);
});

test('a poll that got through hurries a fallen line back, a few times and no more', async (t) => {
  const { herdr, line, states } = await rig(t, { every: 100, deadline: 150 });
  line.start();
  await until(() => line.live());
  // Herdr goes, and stays gone long enough for the line's own tries to be far apart.
  await herdr.stop();
  await until(() => states.at(-1).state === 'down');
  await pause(2200);                                 // tries so far at 0.25, 0.5 and 1 s; the next is 2 s off
  await herdr.start();
  const tries = line.info().tries;
  line.nudge();
  await until(() => line.live(), 1000, 'the hurried try to bring the line up');
  assert.equal(line.info().tries, tries + 1);
  // A line that keeps falling soon after it comes up is not hurried for ever.
  for (let round = 0; round < 8; round += 1) {
    await herdr.stop();
    await until(() => !line.live());
    await herdr.start();
    line.nudge();
    await pause(80);
  }
  const hurried = line.info().tries;
  line.nudge();
  line.nudge();
  await pause(50);
  assert.ok(line.info().tries <= hurried + 1, 'the hurrying is spent until the line has stood steady again');
});

test('a line that has never carried its machine is not hurried at all', async (t) => {
  const { herdr, line } = await rig(t, { every: 100, deadline: 150 });
  await herdr.stop();
  line.start();
  await pause(400);
  const tries = line.info().tries;
  line.nudge();
  await pause(30);
  assert.equal(line.info().tries, tries);
});

test('a stopped line hands nothing on and asks nothing more', async (t) => {
  const { herdr, line, seen, alpha } = await rig(t, { every: 50, deadline: 200 });
  line.start();
  await until(() => line.live());
  line.stop();
  const shown = seen.length;
  const asked = herdr.counts().connections;
  herdr.set(alpha, 'blocked');
  await pause(200);
  assert.equal(seen.length, shown);
  assert.equal(herdr.counts().connections, asked);
  assert.equal(await line.refresh(), false);
});

test('the local way asks where the socket is once, and again only when nothing answers there', async () => {
  let asked = 0;
  let now = 1000;
  let said = { running: true, socket: '/nowhere/herdr.sock' };
  const way = createLocalWay({ status: async () => (asked += 1, said), clock: () => now });
  await way.ready();
  await way.ready();
  assert.equal(asked, 1);
  way.failed(new Error('ENOENT'));
  await way.ready();
  assert.equal(asked, 1, 'asking again is not due yet: the path kept is tried');
  now += 121000;
  said = { running: false, socket: '/nowhere/herdr.sock' };
  await assert.rejects(way.ready(), /not running/);
  assert.equal(asked, 2);
  await way.ready();
  assert.equal(asked, 2, 'until asking is due again the path Herdr named is simply tried');
});

test('a Herdr that does not know every change asked for is asked for the ones it had early on', async (t) => {
  const { herdr, line, alpha, status } = await rig(t);
  herdr.faults.known = new Set(LIFECYCLE_EARLY);
  line.start();
  await until(() => line.live(), 3000);
  assert.ok(herdr.counts().subscribes >= 2, 'the full list was turned down first');
  herdr.set(alpha, 'blocked');
  await until(() => status(alpha) === 'blocked', 1000);
});
