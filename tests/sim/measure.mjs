// The live line against polling, measured on the made-up fleet (world.mjs).
//
//   node tests/sim/measure.mjs --dir <an empty folder> [--minutes 10] [--latency 20] [--handshake 250] [--port 4262]
//
// It starts one made-up fleet (this machine and four others, two sessions each) and two bridges
// on it with a page open on each: the bridge as it was, polling alone (HERDR_WORLD_LINE=off),
// and the bridge with its live line. Then, machine by machine and over and over, it makes a
// session stop at a made-up question and times how long each bridge's page takes to show the
// session waiting and to show its question; and it counts the programs each bridge started,
// here and on the far machines, and the processor time each used.
//
// What this says is how the two ways compare on the same made-up events with the delays
// given on the command line. It says nothing of the owner's machines: for those,
// `node bridge/measure.mjs` measures the real fleet.
import { asks } from '../fixture.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { agentIn, createWorld, openPage, startBridge } from './world.mjs';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const dir = arg('dir', null);
if (!dir) {
  console.error('Usage: node tests/sim/measure.mjs --dir <an empty folder> [--minutes 10] [--latency 20] [--handshake 250] [--port 4262]');
  process.exit(1);
}
const minutes = Number(arg('minutes', 10));
const latency = Number(arg('latency', 20));
const handshake = Number(arg('handshake', 250));
const port = Number(arg('port', 4262));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const QUESTION = asks('Read the made-up sample file?');

// Processor time a process has used, and that of the programs it started and waited for, in
// ms, from /proc. Null where there is no /proc.
function cpuOf(pid) {
  try {
    const fields = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').pop().split(' ');
    const tick = 10;                                // ms in a clock tick on Linux
    return { own: (Number(fields[11]) + Number(fields[12])) * tick, started: (Number(fields[13]) + Number(fields[14])) * tick };
  } catch {
    return null;
  }
}

function spread(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)];
  return { n: sorted.length, p50: at(0.5), p90: at(0.9), p99: at(0.99), max: sorted.at(-1) };
}

mkdirSync(dir, { recursive: true });
const world = await createWorld({
  dir,
  latency,
  handshake,
  machines: [{ id: 'm0', local: true }, { id: 'm1', bridge: true }, { id: 'm2' }, { id: 'm3' }, { id: 'm4' }],
});
mkdirSync(join(world.machine('m1').home, '.config', 'herdr-world'), { recursive: true });
writeFileSync(join(world.machine('m1').home, '.config', 'herdr-world', 'berths.json'), '{\n  "m1": {}\n}\n');
const bridges = { old: await startBridge(world, { port, line: false }), new: await startBridge(world, { port: port + 1, line: true }) };
const pages = { old: await openPage(bridges.old.base), new: await openPage(bridges.new.base) };
const samples = [];
let failed = null;
try {
  // Both pages show every session before anything is timed, and the new bridge is on its lines.
  for (const page of Object.values(pages)) for (const machine of world.machines) await page.until((picture) => agentIn(picture, `${machine.id}/${machine.panes[0]}`), 60000, `${machine.id}'s sessions`);
  await pause(5000);
  const lines = (await pages.new.get('/api/line')).machines.map((machine) => `${machine.id}: ${machine.line?.state} (${machine.line?.via})`);
  console.log(`lines before the run: ${lines.join(', ')}`);
  world.clearStarts();
  const cpu0 = { old: cpuOf(bridges.old.child.pid), new: cpuOf(bridges.new.child.pid) };
  const began = Date.now();
  const until = began + minutes * 60000;

  // One machine's rounds: a session stops at a question, both pages show it, it goes on working.
  async function rounds(machine) {
    let turn = 0;
    while (Date.now() < until) {
      const pane = machine.panes[(turn += 1) % machine.panes.length];
      const key = `${machine.id}/${pane}`;
      await pause(300 + Math.random() * 1700);
      const at = Date.now();
      const seq = machine.herdr.set(pane, 'blocked', QUESTION);
      const seen = (page) => Promise.all([
        page.until((picture) => {
          const agent = agentIn(picture, key);
          return agent?.status === 'blocked' && agent.seq === seq;
        }, 60000, `${key} waiting`),
        page.until((picture) => {
          const agent = agentIn(picture, key);
          return agent?.status === 'blocked' && agent.seq === seq && agent.dialog?.question;
        }, 60000, `${key}'s question`),
      ]);
      const [was, now] = await Promise.all([seen(pages.old), seen(pages.new)]);
      samples.push({ machine: machine.id, local: machine.local, old: was[0].at - at, new: now[0].at - at, oldAsked: was[1].at - at, newAsked: now[1].at - at });
      await pause(200 + Math.random() * 800);
      const back = machine.herdr.set(pane, 'working', 'Working on the sample.');
      await Promise.all(Object.values(pages).map((page) => page.until((picture) => agentIn(picture, key)?.seq === back, 60000, `${key} working again`)));
    }
  }
  await Promise.all(world.machines.map(rounds));

  const took = Date.now() - began;
  const hours = took / 3600000;
  const report = { made: 'on a made-up fleet; the delays are the ones given, not measured anywhere', minutes: took / 60000, latency, handshake, machines: world.machines.length, sessions: world.machines.reduce((sum, machine) => sum + machine.panes.length, 0), lines, ways: {} };
  for (const who of ['old', 'new']) {
    const starts = world.starts(who);
    const cpu1 = cpuOf(bridges[who].child.pid);
    const said = await pages[who].get('/api/line');
    report.ways[who] = {
      startsHerePerHour: Math.round(starts.here / hours),
      startsThere: starts.there,
      startsTherePerHour: Math.round(starts.there / hours),
      hereBy: starts.hereBy,
      thereBy: starts.thereBy,
      bridgeCountedItself: said.starts.all,
      cpuMsPerMinute: cpu1 && { bridge: Math.round((cpu1.own - cpu0[who].own) / (took / 60000)), programsItStarted: Math.round((cpu1.started - cpu0[who].started) / (took / 60000)) },
      waiting: { thisMachine: spread(samples.filter((item) => item.local).map((item) => item[who])), otherMachines: spread(samples.filter((item) => !item.local).map((item) => item[who])), all: spread(samples.map((item) => item[who])) },
      question: { thisMachine: spread(samples.filter((item) => item.local).map((item) => item[`${who}Asked`])), otherMachines: spread(samples.filter((item) => !item.local).map((item) => item[`${who}Asked`])), all: spread(samples.map((item) => item[`${who}Asked`])) },
      lineFalls: said.machines.map((machine) => machine.line?.falls ?? null),
    };
  }
  report.neverLater = { blocks: samples.length, newLaterThanOld: samples.filter((item) => item.new > item.old + 50).length };
  writeFileSync(join(dir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(dir, 'samples.json'), `${JSON.stringify(samples)}\n`);
  const line = (label, s) => (s ? `${label.padEnd(34)} n ${String(s.n).padStart(4)}   median ${String(s.p50).padStart(5)} ms   90th ${String(s.p90).padStart(5)} ms   99th ${String(s.p99).padStart(5)} ms   worst ${String(s.max).padStart(5)} ms` : `${label.padEnd(34)} no blocks`);
  console.log(`\nMade-up fleet: ${report.machines} machines, ${report.sessions} sessions, ${latency} ms each way, ${handshake} ms to open an ssh, ${report.minutes.toFixed(1)} minutes, a page open on each bridge.`);
  for (const who of ['old', 'new']) {
    const way = report.ways[who];
    console.log(`\n${who === 'old' ? 'Polling alone (the bridge as it was)' : 'The live line'}`);
    console.log(line('  waiting shown, this machine', way.waiting.thisMachine));
    console.log(line('  waiting shown, other machines', way.waiting.otherMachines));
    console.log(line('  question shown, this machine', way.question.thisMachine));
    console.log(line('  question shown, other machines', way.question.otherMachines));
    console.log(`  programs started an hour: ${way.startsHerePerHour} by the bridge (${JSON.stringify(way.hereBy)} in the run), ${way.startsTherePerHour} on the other machines (${JSON.stringify(way.thereBy)})`);
    if (way.cpuMsPerMinute) console.log(`  processor time a minute: ${way.cpuMsPerMinute.bridge} ms in the bridge, ${way.cpuMsPerMinute.programsItStarted} ms in the stand-in programs it started`);
  }
  console.log(`\nBlocks the live line showed more than 50 ms later than polling did: ${report.neverLater.newLaterThanOld} of ${report.neverLater.blocks}.`);
  console.log(`Written to ${join(dir, 'report.json')}`);
} catch (error) {
  failed = error;
} finally {
  for (const page of Object.values(pages)) page.close();
  for (const bridge of Object.values(bridges)) {
    if (failed || process.env.SIM_SAY) console.error(`--- ${bridge.who} bridge said:\n${bridge.out()}${bridge.err()}`);
    await bridge.stop();
  }
  await world.stop();
}
if (failed) {
  console.error(`FAILED: ${failed.message}`);
  process.exit(1);
}
process.exit(0);
