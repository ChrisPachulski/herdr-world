// What the bridge costs and how soon it tells the page, on the simulated fleet:
//   node tests/stream-numbers.mjs [seconds open] [seconds closed] [blocks] [server.mjs to run]
// It counts every process the bridge starts, its processor time, and the delay from an agent
// blocking to the page showing it, on this machine and on the others.
import { execFileSync } from 'node:child_process';
import { loadavg } from 'node:os';
import { simulate, nap, percentile } from './simfleet.mjs';

const [open = 120, closed = 120, blocks = 40] = process.argv.slice(2, 5).map(Number);
const sim = await simulate({ remotes: 4 });
const bridge = await sim.bridge({ server: process.argv[5] });
const cpu = () => execFileSync('ps', ['-o', 'time=', '-p', String(bridge.child.pid)]).toString().trim().split(/[:-]/).reduce((sum, part) => sum * 60 + Number(part), 0);
const load = () => `load ${loadavg().map((n) => n.toFixed(0)).join(' ')}`;
const kinds = (starts) => Object.entries(starts.reduce((sum, { file, args }) => {
  const words = [file.split('/').pop(), ...args.filter((arg) => /^-[GMO]$/.test(arg) || !/^[A-Z]+$|=|^-|^\//.test(arg)).slice(0, 2)].join(' ').slice(0, 40);
  return { ...sum, [words]: (sum[words] ?? 0) + 1 };
}, {})).map(([kind, n]) => `${kind}: ${n}`).join(', ');
async function span(name, seconds) {
  const [from, spent] = [Date.now(), cpu()];
  await nap(seconds * 1000);
  const starts = bridge.starts(from);
  console.log(`${name}: ${starts.length} process starts in ${seconds} s, ${Math.round((starts.length * 3600) / seconds)} an hour; bridge processor ${(((cpu() - spent) / seconds) * 100).toFixed(2)}% (${load()})`);
  console.log(`  ${kinds(starts)}`);
}
const show = (name, list) => list.length && console.log(`${name}: ${list.length} blocks, median ${percentile(list, 0.5)} ms, 99th percentile ${percentile(list, 0.99)} ms, worst ${Math.max(...list)} ms (${load()})`);

try {
  const page = await bridge.page();
  await page.until((now) => ['alpha', 'bravo', 'charlie', 'delta', 'echo'].every((id) => now.machine(id)?.online), 30000);
  // One machine is seen, then goes to sleep for the rest of the run.
  await nap(3000);
  sim.link(4, 'down');
  await page.until((now) => !now.machine('echo').online, 120000);
  const delays = [[], [], [], []];
  let missed = 0;
  for (let n = 0; n < blocks; n += 1) {
    const i = n % 4;
    const [machine, pane] = [sim.machines[i], `w1:p${1 + (n >> 2) % 4}`];
    await nap(300 + Math.random() * 2000);
    const at = Date.now();
    const seq = machine.set(pane, 'blocked');
    const shown = await page.until((now) => now.agent(machine.name.toLowerCase(), pane)?.seq === seq, 30000);
    if (shown) delays[i].push(shown - at);
    else missed += 1;
    machine.set(pane, 'working');
  }
  show('this machine', delays[0]);
  show('the others', delays.slice(1).flat());
  console.log(`missed: ${missed} of ${blocks}`);
  await span('page open', open);
  page.close();
  await nap(1000);
  await span('no page', closed);
} finally {
  await sim.end();
}
