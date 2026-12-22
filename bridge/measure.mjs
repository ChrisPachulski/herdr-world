// Measures the live line against polling on the real fleet, for as long as it is left running.
//
//   node bridge/measure.mjs [hours, default 24] [--ports 4181,4182] [--out report.json] [--warmup 30]
//
// It starts two bridges of its own beside the one in use, each on a spare port with a
// throwaway keep folder and naming off, and holds a page open on each so both look as often
// as they do when watched: one as the bridge was, polling alone (HERDR_WORLD_LINE=off), and
// one with its live line. They read the same fleet file and the same machines the real bridge
// does. They only read: nothing is typed into any agent, no ship is claimed, and the real
// bridge's own files are not touched. While it runs, the polling bridge does poll every
// machine as the old bridge did, so the fleet carries that load once more for the day.
//
// It writes down every time a session is shown waiting, by each bridge, and at the end (or at
// Ctrl-C) prints and saves:
//
// - programs started an hour by each bridge, from each bridge's own count;
// - processor time each bridge used (its own; the programs it started are counted, not timed);
// - for every wait both showed, how much sooner the line showed it than polling did;
// - waits only one of them showed (a short wait can be over before a poll comes round);
// - each machine's line: how it is reached, how often it fell, and how long a read of the
//   picture takes there and back.
//
// Herdr's events carry no time of their own, so the delay from the moment an agent stopped to
// the page cannot be read off the stream. What can be said from this is its upper part: a
// change is on the page one read of the picture after its event arrives, and the event leaves
// Herdr within about a tenth of a second (Herdr 0.9.5, measured on its Linux build).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flag = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const hours = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 24;
const ports = flag('ports', '4181,4182').split(',').map(Number);
const warmup = Number(flag('warmup', 30)) * 1000;     // ms the two bridges are given to find the fleet before the clock starts
const out = flag('out', path.join(process.cwd(), `herdr-world-measure-${new Date().toISOString().slice(0, 10)}.json`));
const WAYS = { polling: { port: ports[0], env: { HERDR_WORLD_LINE: 'off' } }, line: { port: ports[1], env: {} } };

// The spread of a list of numbers, or null for none.
export function spread(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)];
  return { n: sorted.length, least: sorted[0], median: at(0.5), p90: at(0.9), p99: at(0.99), most: sorted.at(-1) };
}

// What the two bridges' notes come to. `seen` is way -> Map of `<agent key>#<seq>` -> when it
// was first shown waiting; `first` and `last` are way -> the bridge's own report at the start
// and the end.
export function summarize(seen, first, last, tookMs) {
  const hoursRun = tookMs / 3600000;
  const both = [...seen.line.keys()].filter((key) => seen.polling.has(key));
  const sooner = both.map((key) => seen.polling.get(key) - seen.line.get(key));
  const byMachine = {};
  for (const key of both) (byMachine[key.split('/')[0]] ??= []).push(seen.polling.get(key) - seen.line.get(key));
  const way = (name) => ({
    programsStartedAnHour: Math.round((last[name].starts.all - first[name].starts.all) / hoursRun),
    programsStarted: Object.fromEntries(Object.entries(last[name].starts.total).map(([kind, count]) => [kind, count - (first[name].starts.total[kind] ?? 0)])),
    processorSecondsAnHour: Math.round(((last[name].cpu.user + last[name].cpu.system) - (first[name].cpu.user + first[name].cpu.system)) / 1e6 / hoursRun),
  });
  return {
    hours: Number(hoursRun.toFixed(2)),
    polling: way('polling'),
    line: way('line'),
    waitsBothShowed: both.length,
    lineSoonerByMs: spread(sooner),
    lineSoonerByMsByMachine: Object.fromEntries(Object.entries(byMachine).map(([id, list]) => [id, spread(list)])),
    lineLaterByOverAQuarterSecond: sooner.filter((ms) => ms < -250).length,
    waitsOnlyTheLineShowed: [...seen.line.keys()].filter((key) => !seen.polling.has(key)).length,
    waitsOnlyPollingShowed: [...seen.polling.keys()].filter((key) => !seen.line.has(key)).length,
    lines: last.line.machines.map((machine) => ({ machine: machine.id, source: machine.source, ...(machine.line ? { state: machine.line.state, via: machine.line.via, fell: machine.line.falls, reason: machine.line.reason, readTookMs: machine.line.trip } : { state: 'none' }) })),
  };
}

function say(report) {
  const ms = (s) => (s ? `median ${s.median} ms (least ${s.least}, 90th ${s.p90}, most ${s.most})` : 'nothing to compare');
  console.log(`\nherdr-world, the live line against polling, over ${report.hours} hours on this fleet`);
  console.log(`  programs started an hour:   polling ${report.polling.programsStartedAnHour}   the line ${report.line.programsStartedAnHour}`);
  console.log(`  processor seconds an hour:  polling ${report.polling.processorSecondsAnHour}   the line ${report.line.processorSecondsAnHour}   (each bridge's own)`);
  console.log(`  waits both showed: ${report.waitsBothShowed}; the line showed them sooner by ${ms(report.lineSoonerByMs)}`);
  for (const [id, s] of Object.entries(report.lineSoonerByMsByMachine)) console.log(`    ${id.padEnd(14)} sooner by median ${s.median} ms, least ${s.least} ms, most ${s.most} ms (${s.n})`);
  console.log(`  the line later than polling by over a quarter second: ${report.lineLaterByOverAQuarterSecond} waits`);
  console.log(`  waits only the line showed: ${report.waitsOnlyTheLineShowed}; waits only polling showed: ${report.waitsOnlyPollingShowed}`);
  for (const line of report.lines) console.log(`    ${line.machine.padEnd(14)} ${line.state === 'none' ? 'no line' : `${line.state} (${line.via}), fell ${line.fell} times${line.reason ? `, last: ${line.reason}` : ''}; a read of the picture takes ${line.readTookMs?.median ?? '?'} ms (99th ${line.readTookMs?.p99 ?? '?'} ms)`}`);
}

// Start one of the two bridges and hold a page open on it. Every picture the page is sent
// is looked through for who is waiting: `noted(key, when)` is told of each.
async function startBridge(name, { port, env }, keep, noted, closed) {
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(root, 'bridge', 'server.mjs')], { env: { ...process.env, ...env, PORT: String(port), HERDR_WORLD_KEEP: keep, HERDR_WORLD_NAMES: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const bridge = { child, get: null };
  let said = '';
  child.stderr.on('data', (chunk) => (said = (said + chunk).slice(-4000)));
  try {
    await new Promise((resolve, reject) => {
      let text = '';
      child.stdout.on('data', (chunk) => {
        text += chunk;
        if (text.includes(base)) resolve();
      });
      child.once('error', reject);
      child.once('close', () => reject(new Error(`the ${name} bridge did not start on port ${port}: ${said.trim().split('\n').pop() || 'no reason given'}`)));
    });
    const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
    if (!token) throw new Error(`the ${name} bridge did not give this account its page`);
    bridge.get = async (route) => (await fetch(base + route, { headers: { 'x-herdr-world': token } })).json();
    const response = await fetch(`${base}/events?t=${token}`);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    (async () => {
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read().catch(() => ({ done: true }));
        if (done) break;
        buffer += value;
        for (let at = buffer.indexOf('\n\n'); at >= 0; at = buffer.indexOf('\n\n')) {
          const frame = buffer.slice(0, at);
          buffer = buffer.slice(at + 2);
          if (!frame.startsWith('data: ')) continue;
          const now = Date.now();
          for (const machine of JSON.parse(frame.slice(6)).machines) for (const workspace of machine.workspaces) for (const agent of workspace.agents) {
            if (agent.status === 'blocked') noted(`${agent.key}#${agent.seq}`, now);
          }
        }
      }
      closed();
    })();
  } catch (error) {
    child.kill();
    throw error;
  }
  return bridge;
}

async function main() {
  const until = Date.now() + hours * 3600000;
  const kept = [];
  const bridges = {};
  const seen = { polling: new Map(), line: new Map() };
  const before = { polling: new Set(), line: new Set() };  // waits already showing when the clock started: not timed
  const first = {};
  const last = {};
  let began = 0;
  let over = false;
  const tidy = () => {
    for (const bridge of Object.values(bridges)) bridge.child.kill();
    for (const dir of kept) rmSync(dir, { recursive: true, force: true });
  };

  async function finish(why) {
    if (over) return;
    over = true;
    try {
      for (const name of Object.keys(WAYS)) last[name] = await bridges[name]?.get?.('/api/line').catch(() => last[name]) ?? last[name];
      if (began && first.polling && first.line && last.polling && last.line) {
        const report = { ...summarize(seen, first, last, Date.now() - began), ended: why, at: new Date().toISOString(), host: os.hostname() };
        say(report);
        writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });   // it names the sessions: the owner's alone
        console.log(`\nwritten to ${out}`);
      } else console.log('stopped before anything was measured');
    } finally {
      tidy();
      process.exit(0);
    }
  }
  process.on('SIGINT', () => finish('stopped by hand'));
  process.on('SIGTERM', () => finish('stopped'));

  try {
    for (const [name, how] of Object.entries(WAYS)) {
      const keep = mkdtempSync(path.join(os.tmpdir(), `herdr-world-measure-${name}-`));
      kept.push(keep);
      bridges[name] = await startBridge(name, how, keep, (key, now) => {
        if (!began) before[name].add(key);
        else if (!before.polling.has(key) && !before.line.has(key) && !seen[name].has(key)) seen[name].set(key, now);
      }, () => finish(`the ${name} bridge's page closed`));
    }
  } catch (error) {
    tidy();
    throw error;
  }
  // Time for both to find the fleet and for the lines to come up, then the clock starts.
  console.log(`two bridges are up on ports ${ports.join(' and ')}; measuring for ${hours} hours, starting ${warmup / 1000} seconds from now (Ctrl-C ends it early and still reports)`);
  await new Promise((resolve) => setTimeout(resolve, warmup));
  for (const name of Object.keys(WAYS)) first[name] = await bridges[name].get('/api/line');
  began = Date.now();
  const tick = setInterval(async () => {
    for (const name of Object.keys(WAYS)) last[name] = await bridges[name].get('/api/line').catch(() => last[name]);
    if (Date.now() >= until) {
      clearInterval(tick);
      finish('ran its time');
    }
  }, Math.min(60000, Math.max(1000, hours * 3600000 / 4)));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`FAILED: ${error.message}`);
    process.exit(1);
  });
}
