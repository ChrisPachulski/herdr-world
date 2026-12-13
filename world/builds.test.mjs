// Checks on the queue that builds hulls ahead of their ships (builds.js): one build to a task, a
// build that throws does not stop the rest, and the wait ends with the last build.
//
//   node --test world/builds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuilds, readyShips } from './builds.js';

// A task counter: a channel of its own posts itself a message, and each message moves it on.
function taskClock() {
  const channel = new MessageChannel();
  const clock = { task: 0, stop: () => channel.port1.close() };
  channel.port1.onmessage = () => {
    clock.task += 1;
    channel.port2.postMessage(0);
  };
  channel.port2.postMessage(0);
  return clock;
}

// console.error, counted rather than shown, while `run` runs.
async function countErrors(run) {
  const said = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args);
  try {
    await run();
  } finally {
    console.error = said;
  }
  return errors;
}

test('builds asked for at once each run in a task of their own, in the order asked', async () => {
  const clock = taskClock();
  const builds = createBuilds();
  const seen = [];
  try {
    await Promise.all(Array.from({ length: 8 }, (_, i) => builds.add(() => {
      seen.push([i, clock.task]);
      return true;
    })));
  } finally {
    clock.stop();
  }
  assert.equal(seen.length, 8);
  seen.forEach(([i], at) => assert.equal(i, at));
  for (let i = 1; i < seen.length; i += 1) assert.ok(seen[i][1] > seen[i - 1][1], `builds ${i - 1} and ${i} ran in one task`);
});

test('a build that throws is said once and the rest still run', async () => {
  const builds = createBuilds();
  const ran = [];
  const errors = await countErrors(() => Promise.all([0, 1, 2, 3].map((i) => builds.add(() => {
    if (i === 1) throw new Error('no hull');
    ran.push(i);
    return true;
  }))));
  assert.equal(ran.join(), '0,2,3');
  assert.equal(errors.length, 1);
});

test('the wait for the builds ends only after the last of them has run', async () => {
  const builds = createBuilds();
  let ran = 0;
  const waits = Array.from({ length: 5 }, () => builds.add(() => {
    ran += 1;
    return true;
  }));
  await Promise.all(waits);
  assert.equal(ran, 5);
});

test('jobs that built nothing leave the task to the next', async () => {
  const clock = taskClock();
  const builds = createBuilds();
  const seen = [];
  try {
    await Promise.all([false, false, true, false, true].map((built) => builds.add(() => {
      seen.push(clock.task);
      return built;
    })));
  } finally {
    clock.stop();
  }
  assert.equal(new Set(seen.slice(0, 3)).size, 1, 'the first build waited behind jobs that built nothing');
  assert.ok(seen[3] > seen[2], 'a job ran in the same task as a build before it');
  assert.equal(seen[3], seen[4], 'a build waited behind a job that built nothing');
});

// The step of hangar.js update that makes a state's ships ready (readyShips), with the real
// fleet and the real ship files. The hull lettering is drawn on a canvas; one that draws nothing
// stands in, as in world/fleet.test.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { SHIPS, loadShip } = await import('./ships/index.js');
const { createFleet } = await import('./fleet.js');

const machineOf = (id, slot, ships) => ({
  id, slot, name: id, accent: '#3399ff', online: true, source: 'test',
  workspaces: ships.map((ship, i) => ({ id: `${id}-${i}`, label: `space ${i}`, ship, agents: [{ key: `${id}:${i}`, status: 'idle', since: 0 }] })),
});
// Five ships on two machines, the TIE fighter on both.
const STATE = { machines: [machineOf('one', 'near-left', ['kestrel', 'tie', 'mule']), machineOf('two', 'hub', ['tie', 'wasp'])] };
const without = (state, gone) => ({ machines: state.machines.map((machine) => ({ ...machine, workspaces: machine.workspaces.filter((workspace) => workspace.ship !== gone) })) });

// Counts each ship's hulls built from now on, at its file's own build.
function countBuilds() {
  const counts = new Map();
  const kept = SHIPS.map((spec) => [spec, spec.build]);
  for (const [spec, build] of kept) {
    if (!build) continue;
    spec.build = (...args) => {
      counts.set(spec.id, (counts.get(spec.id) ?? 0) + 1);
      return build(...args);
    };
  }
  return { of: (id) => counts.get(id) ?? 0, stop: () => kept.forEach(([spec, build]) => { spec.build = build; }) };
}

// A fleet and what the step is given, as hangar.js gives it; `load` stands in for loadShip.
function stepFor(load = loadShip) {
  const fleet = createFleet({ dress() {} }, () => {}, { scene: new THREE.Scene() });
  const made = [];
  const loads = [];
  const failures = [];
  const step = {
    fleet, made, loads, failures, newest: STATE,
    args: {
      loadShip: (id) => {
        loads.push(id);
        return load(id);
      },
      prepare: (id, state) => {
        const craft = fleet.prepare(id, state);
        made.push([id, craft]);
        return craft;
      },
      builds: createBuilds(),
      unavailable: new Set(),
      failed: (id, error) => failures.push([id, error]),
    },
  };
  step.args.newest = () => step.newest;
  step.run = (state) => readyShips({ ...step.args, state });
  return step;
}

const refuse = (bad) => (id) => (id === bad ? Promise.reject(new Error('no file')) : loadShip(id));

test('every ship wanted is built ahead once, and stands in the very hull built', async () => {
  const count = countBuilds();
  try {
    const step = stepFor();
    await step.run(STATE);
    step.fleet.update(STATE);
    const berths = step.fleet.berths();
    assert.equal(berths.length, 5);
    const hulls = step.made.map(([, craft]) => craft).filter(Boolean);
    assert.equal(hulls.length, 5);
    for (const berth of berths) assert.ok(hulls.includes(berth.craft), `${berth.machine}:${berth.id} stands in a hull not built ahead`);
    assert.equal(new Set(berths.map((berth) => berth.craft)).size, 5, 'two ships stand in one hull');
    for (const id of ['kestrel', 'mule', 'wasp']) assert.equal(count.of(id), 1, `${id} was built ${count.of(id)} times`);
    assert.equal(count.of('tie'), 2);
  } finally {
    count.stop();
  }
});

test('a ship held by two machines gets two builds', async () => {
  const step = stepFor();
  await step.run(STATE);
  const ties = step.made.filter(([id]) => id === 'tie');
  assert.equal(ties.length, 2);
  assert.ok(ties[0][1] && ties[1][1] && ties[0][1] !== ties[1][1], 'two hulls were not built');
});

test('a ship whose file does not load is marked unavailable and said once, and the rest are built', async () => {
  const step = stepFor(refuse('mule'));
  await step.run(STATE);
  assert.ok(step.args.unavailable.has('mule'));
  assert.equal(step.failures.length, 1);
  assert.equal(step.failures[0][0], 'mule');
  assert.equal(step.made.filter(([id]) => id === 'mule').length, 0);
  assert.equal(step.made.filter(([, craft]) => craft).length, 4);
  await step.run(STATE);
  assert.equal(step.failures.length, 1, 'the failure was said again on the next state');
});

test('a ship already unavailable is not loaded again', async () => {
  const step = stepFor();
  step.args.unavailable.add('kestrel');
  await step.run(STATE);
  assert.equal(step.loads.includes('kestrel'), false);
  assert.equal(step.made.some(([id]) => id === 'kestrel'), false);
  assert.equal(step.failures.length, 0);
});

test('each build asks the newest state: a ship it no longer wants is not built', async () => {
  const step = stepFor();
  const running = step.run(STATE);
  step.newest = without(STATE, 'wasp');
  await running;
  const wasp = step.made.filter(([id]) => id === 'wasp');
  assert.equal(wasp.length, 1, 'the build for the wasp was not asked');
  assert.ok(wasp[0][1] === null, 'a hull the newest state does not want was built');
  assert.equal(step.made.filter(([, craft]) => craft).length, 4);
});

test('the step resolves only after its builds have run', async () => {
  const step = stepFor();
  await step.run(STATE);
  assert.equal(step.made.length, 5);
});
