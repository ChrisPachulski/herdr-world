// What the page shows when things go wrong, with the line and by polling alone, side by side:
//   node tests/stream-faults.mjs [fault ...]
// Two bridges watch the same simulated machines, one of them with HERDR_WORLD_LINE=off, which polls
// as the bridge did before there was a line. For each fault it prints how long each page took to
// show a blocked agent. It fails when the page with the line never shows one, or shows it later
// than polling did by more than one look on that machine may take. With CONTROL=1 both bridges poll,
// which shows how far apart two that only poll are by chance.
import { loadavg } from 'node:os';
import { simulate, nap, percentile } from './simfleet.mjs';

const SLACK = 1000;                                 // ms: a page and a process waiting their turn on a loaded machine
const sim = await simulate({ remotes: 2 });
const [local, near, far] = sim.machines;
const faults = {
  'a machine sleeps 20 s and wakes': async () => {
    sim.link(1, 'down');
    await nap(20000);
    sim.link(1, 'up');
    return [[near, near.set('w1:p1', 'blocked'), 'w1:p1']];
  },
  'a 30 s stall, an agent blocking in the middle of it': async () => {
    sim.link(1, 'stall');
    await nap(15000);
    const seq = near.set('w1:p2', 'blocked');
    const at = nap(15000).then(() => sim.link(1, 'up'));
    return [[near, seq, 'w1:p2'], at];
  },
  'half a message, then nothing, for 5 s': async () => {
    near.faults = { half: true };
    await nap(1500);
    const seq = near.set('w1:p3', 'blocked');
    nap(3500).then(() => (near.faults = {}));
    return [[near, seq, 'w1:p3']];
  },
  'half a message, then the end, for 5 s': async () => {
    local.faults = { cut: true };
    await nap(1500);
    const seq = local.set('w1:p3', 'blocked');
    nap(3500).then(() => (local.faults = {}));
    return [[local, seq, 'w1:p3']];
  },
  'Herdr restarts here': async () => {
    await local.restart(1500);
    return [[local, local.set('w1:p1', 'blocked'), 'w1:p1']];
  },
  'Herdr restarts on another machine': async () => {
    await far.restart(1500);
    return [[far, far.set('w1:p1', 'blocked'), 'w1:p1']];
  },
  'two agents block in one tick, one of them twice': async () => {
    far.set('w1:p2', 'blocked');
    far.set('w1:p2', 'working');
    return [[far, far.set('w1:p2', 'blocked'), 'w1:p2'], [far, far.set('w1:p3', 'blocked'), 'w1:p3']];
  },
  'an agent starts and blocks at once': async () => {
    const pane = far.add('blocked');
    return [[far, far.agents.at(-1).seq, pane]];
  },
  'a machine at load 100, each answer 4 s late': async () => {
    far.faults = { slow: 4000 };
    await nap(12000);
    const seq = far.set('w1:p4', 'blocked');
    nap(20000).then(() => (far.faults = {}));
    return [[far, seq, 'w1:p4']];
  },
  'the news is lost, though reads still answer': async () => {
    local.faults = { mute: true };
    const seq = local.set('w1:p4', 'blocked');
    nap(6000).then(() => (local.faults = {}));
    return [[local, seq, 'w1:p4']];
  },
};

// Faults and changes of state at random on every machine for two minutes, the same ones for both
// pages. A change is shown when the page shows that state or a later one of the same agent.
const SOAK = 120000;
async function soak(pages) {
  let seed = Number(process.env.SEED ?? 1);
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const until = Date.now() + SOAK;
  const older = pages.map((page) => page.older);
  const waits = [];
  const log = [];                                   // each fault: what, where, from and to, in ms from the start
  const start = Date.now();
  const trouble = async (machine, i) => {
    while (Date.now() < until) {
      await nap(4000 + random() * 8000);
      const kind = pick(['mute', 'half', 'cut', 'slow', ...(i ? ['stall', 'down'] : [])]);
      const link = kind === 'stall' || kind === 'down';
      if (link) sim.link(i, kind);
      else machine.faults = { [kind]: kind === 'slow' ? 3000 : true };
      const entry = { kind, id: machine.name.toLowerCase(), from: Date.now() - start };
      log.push(entry);
      await nap(1000 + random() * 7000);
      entry.to = Date.now() - start;
      if (link) sim.link(i, 'up');
      else machine.faults = {};
    }
  };
  const troubles = sim.machines.map(trouble);
  while (Date.now() < until) {
    await nap(200 + random() * 1200);
    const machine = pick(sim.machines);
    const pane = pick(machine.agents).pane;
    const status = pick(['blocked', 'working', 'idle']);
    const seq = machine.set(pane, status);
    const at = Date.now();
    const id = machine.name.toLowerCase();
    waits.push(Promise.all(pages.map((page) => page.until((now) => now.agent(id, pane)?.seq >= seq, 90000).then((shown) => shown && shown - at))).then((took) => ({ id, pane, status, took, at: at - start })));
  }
  await Promise.all(troubles);
  const all = await Promise.all(waits);
  const blocked = all.filter(({ status }) => status === 'blocked');
  const missed = blocked.filter(({ took }) => took[0] === null).length;
  const late = all.filter(({ took }) => took[0] === null || (took[1] !== null && took[0] - took[1] > 4000 + 3000 + SLACK));
  const back = pages[0].older - older[0];
  for (const { id, pane, status, took, at } of late) {
    const near = log.filter((entry) => entry.id === id && entry.from < at + (took[0] ?? 90000) && entry.to > at - 20000).map(({ kind, from, to }) => `${kind} ${from}-${to}`);
    console.log(`     late: ${id} ${pane} ${status} at ${at}: with the line ${took[0]} ms, polling ${took[1]} ms; faults there: ${near.join(', ') || 'none'}`);
  }
  const spread = (list, i) => `median ${percentile(list.map(({ took }) => took[i] ?? 90000), 0.5)} ms, 99th percentile ${percentile(list.map(({ took }) => took[i] ?? 90000), 0.99)} ms`;
  const bad = missed || late.length || back;
  failed += bad ? 1 : 0;
  console.log(`${bad ? 'FAIL' : 'ok  '} faults at random for ${SOAK / 1000} s, seed ${process.env.SEED ?? 1}: ${all.length} changes, ${blocked.length} of them blocks, ${missed} missed; ${late.length} shown later than polling by more than a look; ${back} went back to an older state (load ${loadavg()[0].toFixed(0)})`);
  console.log(`     with the line ${spread(all, 0)}; polling ${spread(all, 1)}; later than polling at worst by ${Math.max(...all.map(({ took }) => (took[0] ?? 90000) - (took[1] ?? 90000)))} ms`);
}

let failed = 0;

// Polling hides a line that never comes back, so that is looked for by itself: soon after a fault
// every machine's news is listened to again.
async function lineBack(name) {
  if (process.env.CONTROL) return;
  const from = Date.now();
  const down = () => sim.machines.filter((machine) => !machine.watching && !Object.keys(machine.faults).length);
  while (down().length && Date.now() - from < 10000) await nap(50);
  if (!down().length) return;
  failed += 1;
  console.log(`FAIL ${name}: no line to ${down().map((machine) => machine.name).join(', ')} 10 s after it`);
}

try {
  const bridges = [await sim.bridge({ env: process.env.CONTROL ? { HERDR_WORLD_LINE: 'off' } : {} }), await sim.bridge({ env: { HERDR_WORLD_LINE: 'off' } })];
  const pages = await Promise.all(bridges.map((bridge) => bridge.page()));
  const calm = () => Promise.all(pages.map((page) => page.until((now) => ['alpha', 'bravo', 'charlie'].every((id) => now.machine(id)?.online) && !now.state.machines.some((machine) => machine.workspaces.some((space) => space.agents.some((agent) => agent.status === 'blocked'))), 60000)));
  const only = process.argv.slice(2);
  for (const [name, fault] of Object.entries(faults).filter(([name]) => !only.length || only.some((word) => name.includes(word)))) {
    await calm();
    await nap(5000);
    const made = await fault();
    const blocks = made.filter(Array.isArray);
    const began = Date.now();
    // Every block is waited for from the same moment, so that one is not timed by another's wait.
    const waits = blocks.map(([machine, seq, pane]) => {
      const id = machine.name.toLowerCase();
      // Shown means the state and, for the owner to answer it, its question.
      return Promise.all(pages.map((page) => page.until((now) => now.agent(id, pane)?.seq === seq && now.agent(id, pane).status === 'blocked' && now.agent(id, pane).dialog?.question, 90000).then((at) => at && at - began)));
    });
    for (const [i, [machine]] of blocks.entries()) {
      const took = await waits[i];
      const pace = (machine === local ? 2000 : 4000) + (machine.faults.slow ?? 0);
      const bad = took[0] === null || (took[1] !== null && took[0] > took[1] + SLACK && took[0] - took[1] > pace);
      failed += bad ? 1 : 0;
      console.log(`${bad ? 'FAIL' : 'ok  '} ${name}: with the line ${took[0]} ms, polling ${took[1]} ms (load ${loadavg()[0].toFixed(0)})`);
    }
    await Promise.all(made.filter((item) => !Array.isArray(item)));
    await nap(3500);
    await lineBack(name);
    for (const machine of sim.machines) for (const agent of machine.agents) if (agent.status === 'blocked') machine.set(agent.pane, 'working');
  }
  if (!only.length || only.includes('soak')) {
    await soak(pages);
    await lineBack('faults at random');
  }
  if (failed) console.log(bridges[0].log());
} finally {
  await sim.end();
}
console.log(failed ? `${failed} failed` : 'every blocked agent was shown');
process.exitCode = failed ? 1 : 0;
