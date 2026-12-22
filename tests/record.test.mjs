// The recorder makes every picture and film the README shows, and nothing it does not.
//
//   node --test tests/record.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLEET } from '../demo/tasks.mjs';
import { SHOTS } from '../docs/record/shots.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('one shot for each picture and film in the README, each made once', () => {
  const shown = [...read('README.md').matchAll(/docs\/media\/([\w-]+)\.(?:webp|avif)/g)].map(([, name]) => name);
  const made = SHOTS.flatMap((shot) => [shot.name, ...(shot.stills ?? [])]);
  assert.equal(new Set(made).size, made.length, 'a name is made twice');
  assert.deepEqual([...made].sort(), [...new Set(shown)].sort());
});

test('the ships and sessions the shots name are in the made-up fleet', () => {
  const spaces = FLEET.flatMap((machine) => machine.spaces);
  for (const ship of ['falcon', 'endurance', 'tardis']) assert.ok(spaces.some((space) => space.ship === ship), ship + ' has no berth');
  const falcon = spaces.find((space) => space.ship === 'falcon');
  assert.ok(falcon.sessions.some((session) => session.name === 'Upload retries'));
  assert.ok(spaces.some((space) => space.sessions.some((session) => session.tasks.some((task) => /limit requests/.test(task.question?.ask)))));
});
