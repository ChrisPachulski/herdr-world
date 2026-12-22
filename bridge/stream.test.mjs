// The bridge on a made-up fleet (tests/sim/world.mjs): this machine, one whose ssh carries its
// Herdr's socket, and one whose sshd will not. Every name and question here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentIn, createWorld, openPage, startBridge } from '../tests/sim/world.mjs';
import { asks } from '../tests/fixture.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Laid out as Claude Code lays a question out, so the bridge's reader takes it.
const QUESTION = asks('Read the made-up sample file?');

// The programs started that have nothing to do with one machine: m2's far loop reads with the
// herdr command there, and its screens are still read the old way.
const notAbout = (id, starts) => starts.filter((item) => item.on !== id && !JSON.stringify(item.argv ?? []).includes(id)).map((item) => [item.on, item.what, item.argv]);

async function fleet(t, { line = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hw-sim-'));
  const world = await createWorld({ dir, latency: 5, handshake: 20, machines: [{ id: 'm0', local: true }, { id: 'm1', bridge: true }, { id: 'm2', noForward: true }] });
  mkdirSync(join(world.machine('m1').home, '.config', 'herdr-world'), { recursive: true });
  writeFileSync(join(world.machine('m1').home, '.config', 'herdr-world', 'berths.json'), '{\n  "m1": {}\n}\n');
  const bridge = await startBridge(world, { line });
  const page = await openPage(bridge.base);
  t.after(async () => {
    page.close();
    await bridge.stop();
    await world.stop();
    rmSync(dir, { recursive: true, force: true });
  });
  const lines = async () => Object.fromEntries((await page.get('/api/line')).machines.map((machine) => [machine.id, machine.line]));
  const live = async (ids, limit = 20000) => {
    const end = Date.now() + limit;
    for (;;) {
      const now = await lines();
      if (ids.every((id) => now[id]?.state === 'live')) return now;
      if (Date.now() > end) throw new Error(`not every line came up: ${JSON.stringify(now)}\n${bridge.err()}`);
      await pause(100);
    }
  };
  return { world, bridge, page, lines, live, dir };
}

test('every machine comes onto a live line, and a stop is shown with its question at once and with no program started', async (t) => {
  const { world, bridge, page, live } = await fleet(t);
  const lines = await live(['m0', 'm1', 'm2']);
  assert.equal(lines.m0.via, 'socket');
  assert.equal(lines.m1.via, 'ssh');
  assert.equal(lines.m2.via, 'far loop', 'a far sshd that will not carry a socket leaves the reading to the far loop');
  await page.until((picture) => picture.machines.find((machine) => machine.id === 'm1')?.berthedBy === 'its own bridge', 10000, 'm1\'s pairings, read by its far loop');
  await pause(500);
  world.clearStarts();
  for (const id of ['m0', 'm1']) {
    const machine = world.machine(id);
    const key = `${id}/${machine.panes[0]}`;
    const at = Date.now();
    const seq = machine.herdr.set(machine.panes[0], 'blocked', QUESTION);
    const shown = await page.until((picture) => agentIn(picture, key)?.seq === seq && agentIn(picture, key).dialog?.question, 5000, `${key} and its question`);
    assert.equal(shown.got, 'Read the made-up sample file?');
    assert.ok(shown.at - at < 1000, `${key} took ${shown.at - at} ms`);
  }
  await pause(2500);
  const quiet = world.starts().all;
  // The one thing still started for a stop: the answering desk reads what the waiting agent's
  // folder has changed (bridge/facts.mjs), by sh here and over an ssh of its own on another machine.
  const folderRead = ([, what, argv]) => what === 'sh' || (what === 'ssh' && /^sh -s -- /.test(argv?.at(-1) ?? ''));
  assert.deepEqual(notAbout('m2', quiet).filter((item) => !folderRead(item)), [], 'on live lines nothing else is started here, nor on the machine whose socket is carried');
  // The far loop reads the picture with the herdr command there, once on each beat and once
  // for each change, and a pane's screen on that machine is still read the old way.
  const far = world.machine('m2');
  const seq = far.herdr.set(far.panes[0], 'blocked', QUESTION);
  await page.until((picture) => agentIn(picture, `m2/${far.panes[0]}`)?.seq === seq, 5000, 'the stop on the machine read by its far loop');
  assert.equal(bridge.err().includes('live line fell'), false, bridge.err());
});

test('an answer goes to a session on a live line as before: the question read over the line is the one verified', async (t) => {
  const { world, page, live } = await fleet(t);
  await live(['m0', 'm1']);
  for (const id of ['m0', 'm1']) {
    const machine = world.machine(id);
    const pane = machine.panes[1];
    const seq = machine.herdr.set(pane, 'blocked', QUESTION);
    const shown = await page.until((picture) => agentIn(picture, `${id}/${pane}`)?.seq === seq && agentIn(picture, `${id}/${pane}`).dialog?.revision, 5000, 'the question');
    const response = await fetch(`${page.base}/api/keys`, {
      method: 'POST',
      headers: { 'x-herdr-world': page.token, origin: page.base, 'content-type': 'application/json' },
      body: JSON.stringify({ machine: id, pane, answer: 0, seq, revision: shown.got }),
    });
    assert.equal(response.status, 200, await response.text());
    // The page says which answer; the bridge reads the pane and sends that answer's own number
    // first. (The stand-in pane does not move on, so the bridge then tries one move to see.)
    const sent = readFileSync(join(world.dir, 'input.log'), 'utf8').trim().split('\n').map((line) => JSON.parse(line)).filter((item) => item.on === id && item.pane === pane);
    assert.deepEqual(sent[0], { on: id, cmd: 'send-keys', pane, args: ['1'] });
  }
});

test('an open session window reads its screen over the line: no program is started for it', async (t) => {
  const { world, page, live } = await fleet(t);
  await live(['m0', 'm1']);
  await pause(300);
  for (const id of ['m0', 'm1']) {
    const machine = world.machine(id);
    machine.herdr.screen(machine.panes[0], 'A made-up reply.\nWorking on the sample.');
    world.clearStarts();
    // A working session is read from its recent lines, a waiting one from what is on its screen.
    const working = await page.get(`/api/read?machine=${id}&pane=${machine.panes[0]}&lines=160`);
    assert.equal(working.text.trim(), 'A made-up reply.\nWorking on the sample.');
    const seq = machine.herdr.set(machine.panes[0], 'blocked', QUESTION);
    await page.until((picture) => agentIn(picture, `${id}/${machine.panes[0]}`)?.seq === seq, 5000, 'the stop');
    const waiting = await page.get(`/api/read?machine=${id}&pane=${machine.panes[0]}&lines=160`);
    assert.equal(waiting.text.trim(), QUESTION);
    assert.deepEqual(notAbout('m2', world.starts().all), [], `${id}: reads over the line start nothing`);
  }
});

test('a machine that goes silent is polled as before, and is back on its line when it answers', async (t) => {
  const { world, bridge, page, lines, live } = await fleet(t);
  await live(['m0', 'm1']);
  const machine = world.machine('m1');
  world.clearStarts();
  machine.sleep();
  const end = Date.now() + 8000;
  while (!world.starts().all.some((item) => item.what === 'herdr' && item.on === 'bridge' && item.argv.join(' ') === '--machine m1 api snapshot')) {
    assert.ok(Date.now() < end, `no poll of the silent machine within the polling span and a half: ${JSON.stringify(await lines())}`);
    await pause(50);
  }
  assert.match(bridge.err(), /m1's live line fell \(no answer in 2000 ms\); it is polled as before/);
  assert.equal(page.latest().machines.find((item) => item.id === 'm1').online, true, 'one silence is not a machine gone dark');
  const seq = machine.herdr.set(machine.panes[0], 'blocked', QUESTION);
  machine.wake();
  await page.until((picture) => agentIn(picture, `m1/${machine.panes[0]}`)?.seq === seq, 10000, 'the stop that happened as it woke');
  await live(['m1']);
  const again = machine.herdr.set(machine.panes[1], 'blocked', QUESTION);
  const at = Date.now();
  const shown = await page.until((picture) => agentIn(picture, `m1/${machine.panes[1]}`)?.seq === again, 5000, 'a stop once the line is back');
  assert.ok(shown.at - at < 1000);
});

test('HERDR_WORLD_LINE=off is the bridge as it was: no line, every machine polled', async (t) => {
  const { world, page, lines } = await fleet(t, { line: false });
  await page.until((picture) => picture.machines.every((machine) => machine.online), 15000, 'every machine');
  assert.deepEqual(await lines(), { m0: null, m1: null, m2: null });
  assert.equal((await page.get('/api/line')).on, false);
  world.clearStarts();
  await pause(4500);
  const polls = world.starts().all.filter((item) => item.on === 'bridge' && item.argv?.includes('snapshot'));
  assert.ok(polls.length >= 3, 'this machine every two seconds, the others every four');
});
