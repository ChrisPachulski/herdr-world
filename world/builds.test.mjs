// Checks on the queue that builds hulls ahead of their ships (builds.js): one build to a task, a
// build that throws does not stop the rest, and the wait ends with the last build.
//
//   node --test world/builds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuilds } from './builds.js';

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
