// Faults for the live line, on the made-up fleet (world.mjs).
//
//   node tests/sim/faults.mjs --dir <an empty folder> [--port 4266] [--only sleeps,stalls,...]
//
// Two bridges watch one made-up fleet, each with a page open: the bridge as it was (polling
// alone) and the bridge with its live line. Of the four other machines, three let ssh carry
// their Herdr's socket and one (m4) does not, so its far loop does the reading. One fault after another is put on a machine while
// its sessions stop at made-up questions: a machine that sleeps and wakes, an ssh that stalls
// for thirty seconds, a far side that sends half a message, a Herdr that restarts, two changes
// in one tick, a machine under load. The whole time, and after each fault, it checks what the
// line must never do:
//
// - show a session in an older state than the polling bridge shows it, for longer than the
//   polling span (the two bridges poll out of step, so one poll's span is allowed);
// - miss a wait: every stop the polling bridge showed, the line's page showed too;
// - be left wrong: when the fault is over, both pages show every session as it is.
//
// These are this repository's own faults for finding bugs. They are not a score.
import { asks } from '../fixture.mjs';
import { mkdirSync } from 'node:fs';
import { agentIn, createWorld, openPage, startBridge } from './world.mjs';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const dir = arg('dir', null);
if (!dir) {
  console.error('Usage: node tests/sim/faults.mjs --dir <an empty folder> [--port 4266] [--only quiet,sleeps,stalls,half,restart,twice,load,farload]');
  process.exit(1);
}
const port = Number(arg('port', 4266));
const only = arg('only', '').split(',').filter(Boolean);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const QUESTION = asks('Read the made-up sample file?');
const SPAN = { local: 2000, remote: 4000 };          // the polling spans (PACE.watched in bridge/server.mjs)
const SLACK = 1500;                                 // ms on top for a poll's own round trip on a shared, busy test machine

mkdirSync(dir, { recursive: true });
const world = await createWorld({ dir, latency: 20, handshake: 250, machines: [{ id: 'm0', local: true }, { id: 'm1', bridge: true }, { id: 'm2' }, { id: 'm3' }, { id: 'm4', noForward: true }] });
const bridges = { old: await startBridge(world, { port, line: false }), new: await startBridge(world, { port: port + 1, line: true }) };
const pages = { old: await openPage(bridges.old.base), new: await openPage(bridges.new.base) };
const results = [];
const blocks = [];
let worstBehind = { ms: 0, key: null };

const truthOf = (machine, pane) => {
  const found = machine.herdr.state.panes.find((item) => item.pane_id === pane);
  return found?.agent ? { status: found.agent_status, seq: found.seq } : null;
};
const everyKey = () => world.machines.flatMap((machine) => machine.panes.map((pane) => ({ machine, pane, key: `${machine.id}/${pane}` })));

// Watch both pages all the while: how long the line's page stays behind the polling one.
const behindSince = new Map();
const watcher = setInterval(() => {
  const now = Date.now();
  for (const { machine, key } of everyKey()) {
    const was = agentIn(pages.old.latest(), key);
    const is = agentIn(pages.new.latest(), key);
    if (was && (!is || is.seq < was.seq)) {
      if (!behindSince.has(key)) behindSince.set(key, now);
      const ms = now - behindSince.get(key);
      if (ms > worstBehind.ms) worstBehind = { ms, key, span: machine.local ? SPAN.local : SPAN.remote };
    } else behindSince.delete(key);
  }
}, 50);

// A session stops at a question. Notes when each page shows it, or that it never did before
// the session moved on.
function block(machine, pane, note) {
  const key = `${machine.id}/${pane}`;
  const at = Date.now();
  const seq = machine.herdr.set(pane, 'blocked', QUESTION);
  const entry = { key, seq, at, note, local: machine.local, old: null, new: null, ended: null };
  for (const who of ['old', 'new']) {
    pages[who].until((picture) => {
      const agent = agentIn(picture, key);
      return agent?.status === 'blocked' && agent.seq === seq;
    }, 120000, `${key} waiting`).then((shown) => {
      if (entry.ended === null || shown.at <= entry.ended) entry[who] = shown.at - at;
    }, () => {});
  }
  blocks.push(entry);
  return entry;
}

function unblock(machine, pane) {
  const entry = blocks.findLast((item) => item.key === `${machine.id}/${pane}` && item.ended === null);
  if (entry) entry.ended = Date.now();
  return machine.herdr.set(pane, 'working', 'Working on the sample.');
}

// Both pages show every session as it is.
async function settled(limit = 60000) {
  const right = (page) => everyKey().every(({ machine, pane, key }) => {
    const truth = truthOf(machine, pane);
    const shown = agentIn(page.latest(), key);
    return truth ? shown && shown.status === truth.status && shown.seq === truth.seq : !shown;
  });
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (right(pages.old) && right(pages.new)) return true;
    await pause(100);
  }
  return false;
}

async function scenario(name, what, run) {
  if (only.length && !only.includes(name)) return;
  const from = blocks.length;
  const behindFrom = worstBehind.ms;
  worstBehind = { ms: 0, key: null };
  const began = Date.now();
  let error = null;
  try {
    await run();
  } catch (caught) {
    error = caught;
  }
  const ok = await settled();
  const mine = blocks.slice(from);
  // A stop that was over before either page could have been told of it is nobody's miss.
  const missed = mine.filter((item) => item.old !== null && item.new === null);
  const behind = worstBehind;
  const allowed = (behind.span ?? SPAN.remote) + SLACK;
  const pass = !error && ok && !missed.length && behind.ms <= allowed;
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${what} (${((Date.now() - began) / 1000).toFixed(0)} s)`);
  for (const item of mine) console.log(`        ${item.key.padEnd(9)} ${item.note.padEnd(46)} polling ${item.old === null ? 'never' : `${item.old} ms`.padStart(8)}   line ${item.new === null ? 'never' : `${item.new} ms`.padStart(8)}`);
  console.log(`        longest the line's page was behind the polling page: ${behind.ms} ms${behind.key ? ` (${behind.key})` : ''}, allowed ${allowed} ms`);
  if (error) console.log(`        stopped: ${error.message}`);
  if (!ok) console.log('        the pages did not come to show every session as it is within a minute');
  if (missed.length) console.log(`        stops the polling page showed and the line's page never did: ${missed.map((item) => item.key).join(', ')}`);
  worstBehind = { ms: Math.max(behindFrom, behind.ms), key: behind.key };
  for (const { machine, pane } of everyKey()) if (truthOf(machine, pane)?.status === 'blocked') unblock(machine, pane);
  await settled();
  await pause(1500);
}

let failed = null;
try {
  for (const page of Object.values(pages)) for (const { key } of everyKey()) await page.until((picture) => agentIn(picture, key), 60000, key);
  await pause(5000);
  const m = (id) => world.machine(id);

  await scenario('quiet', 'nothing wrong: a stop on each machine', async () => {
    for (const machine of world.machines) {
      block(machine, machine.panes[0], 'a healthy line');
      await pause(700);
    }
    await pause(5000);
  });

  await scenario('sleeps', 'a machine sleeps for twelve seconds and wakes', async () => {
    block(m('m1'), m('m1').panes[0], 'a tenth of a second before it sleeps');
    await pause(100);
    m('m1').sleep();
    await pause(12000);
    m('m1').wake();
    block(m('m1'), m('m1').panes[1], 'the moment it wakes');
    await pause(9000);
    unblock(m('m1'), m('m1').panes[0]);
    await pause(300);
    block(m('m1'), m('m1').panes[0], 'nine seconds after it woke');
    await pause(6000);
  });

  await scenario('stalls', 'ssh to a machine stalls for thirty seconds', async () => {
    m('m2').stall(30000);
    await pause(1000);
    block(m('m2'), m('m2').panes[0], 'one second into the stall');
    await pause(27000);
    block(m('m2'), m('m2').panes[1], 'two seconds before it ends');
    await pause(12000);
    unblock(m('m2'), m('m2').panes[0]);
    await pause(1500);
    block(m('m2'), m('m2').panes[0], 'ten seconds after it ended');
    await pause(6000);
  });

  await scenario('half', 'the far side sends half a message: then ends, then runs on, then hangs', async () => {
    for (const [then, pane] of [['close', 0], ['go', 1], ['hang', 0]]) {
      m('m3').herdr.faults.half = 1;
      m('m3').herdr.faults.halfThen = then;
      block(m('m3'), m('m3').panes[pane], `half a message, then ${then}`);
      await pause(200);
      if (then === 'go') unblock(m('m3'), m('m3').panes[0]);
      await pause(7000);
      block(m('m3'), m('m3').panes[1 - pane], `the next stop after it (${then})`);
      await pause(6000);
      for (const item of m('m3').panes) if (truthOf(m('m3'), item).status === 'blocked') unblock(m('m3'), item);
      await pause(5000);
    }
    m('m3').herdr.faults.half = 0;
  });

  await scenario('restart', 'Herdr restarts: on a machine whose socket is carried, on one read by its far loop, on this one', async () => {
    for (const id of ['m1', 'm4', 'm0']) {
      block(m(id), m(id).panes[0], 'just before Herdr quits');
      await pause(300);
      await m(id).herdr.stop({ forget: true });
      await pause(4000);
      await m(id).herdr.start();
      await pause(500);
      // Its agents are found again, as after a real restart, and one stops at a question.
      for (const pane of m(id).panes) m(id).herdr.set(pane, 'working', 'Working on the sample.');
      await pause(300);
      block(m(id), m(id).panes[1], 'just after Herdr is back');
      await pause(9000);
      block(m(id), m(id).panes[0], 'nine seconds after it is back');
      await pause(6000);
    }
  });

  await scenario('twice', 'two changes in one tick', async () => {
    for (const id of ['m0', 'm1']) {
      block(m(id), m(id).panes[0], 'two sessions stop in the same tick (1)');
      block(m(id), m(id).panes[1], 'two sessions stop in the same tick (2)');
      await pause(6000);
      unblock(m(id), m(id).panes[0]);
      block(m(id), m(id).panes[0], 'goes on and stops again in the same tick');
      unblock(m(id), m(id).panes[1]);
      await pause(6000);
    }
  });

  await scenario('load', 'a machine at load 100: slow answers, and some with nothing in them', async () => {
    m('m2').load(true);
    for (let round = 0; round < 5; round += 1) {
      block(m('m2'), m('m2').panes[round % 2], `under load, round ${round + 1}`);
      await pause(9000);
      unblock(m('m2'), m('m2').panes[round % 2]);
      await pause(2000);
    }
    m('m2').load(false);
    await pause(4000);
    block(m('m2'), m('m2').panes[0], 'four seconds after the load is gone');
    await pause(6000);
  });

  await scenario('farload', 'the same load on the machine read by its far loop', async () => {
    m('m4').load(true);
    for (let round = 0; round < 5; round += 1) {
      block(m('m4'), m('m4').panes[round % 2], `under load, round ${round + 1}`);
      await pause(9000);
      unblock(m('m4'), m('m4').panes[round % 2]);
      await pause(2000);
    }
    m('m4').load(false);
    await pause(4000);
    block(m('m4'), m('m4').panes[0], 'four seconds after the load is gone');
    await pause(6000);
  });

  const said = await pages.new.get('/api/line');
  console.log(`\nthe lines at the end: ${said.machines.map((machine) => `${machine.id} ${machine.line?.state} (${machine.line?.via}, fell ${machine.line?.falls}×)`).join(', ')}`);
  const starts = { old: world.starts('old'), new: world.starts('new') };
  console.log(`programs started through all of it: polling ${starts.old.here} here and ${starts.old.there} there; the line ${starts.new.here} here and ${starts.new.there} there`);
} catch (error) {
  failed = error;
} finally {
  clearInterval(watcher);
  for (const page of Object.values(pages)) page.close();
  for (const bridge of Object.values(bridges)) {
    if (failed || process.env.SIM_SAY) console.error(`--- ${bridge.who} bridge said:\n${bridge.out()}${bridge.err()}`);
    await bridge.stop();
  }
  await world.stop();
}
if (failed) console.error(`FAILED: ${failed.message}`);
const bad = results.filter((item) => !item.pass);
console.log(bad.length || failed ? `\n${bad.length} of ${results.length} faults FAILED` : `\nall ${results.length} faults passed`);
process.exit(bad.length || failed ? 1 : 0);
