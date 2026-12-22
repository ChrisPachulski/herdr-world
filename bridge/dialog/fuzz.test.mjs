// The injection fuzzer, small enough to run with the fast tests. `node bridge/dialog/fuzz.mjs`
// runs 200,000 screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, run, verdict } from './fuzz.mjs';
import { oldReading } from './score.mjs';

test('text planted where the agent can write never puts a label on another key and never makes a button', () => {
  const { counts, failures } = run(6000, 77);
  assert.deepEqual(failures.map((fail) => `${fail.got} at seed ${fail.seed}`), []);
  const all = Object.values(counts);
  assert.equal(all.reduce((sum, row) => sum + row['wrong-key'] + row.invented, 0), 0);
  // Declining everything would pass the line above; most planted screens are still read right.
  // (Hints planted in a description are declined more often: they look like the foot of a question.)
  for (const [where, share] of [['above', 0.95], ['command', 0.95], ['forged+command', 0.95], ['description', 0.7]]) {
    assert.ok(counts[where].right > counts[where].cases * share, `${where}: ${JSON.stringify(counts[where])}`);
  }
  assert.equal(counts['no question'].right, 0);
  assert.equal(counts['no question'].declined, counts['no question'].cases);
});

test('the fuzzer finds what it looks for: the old reader fails it', () => {
  const { counts } = run(3000, 77, oldReading);
  const bad = Object.values(counts).reduce((sum, row) => sum + row['wrong-key'] + row.invented, 0);
  assert.ok(bad > 100, String(bad));
});

test('a case is the same for the same seed', () => {
  assert.deepEqual(build(5), build(5));
  assert.ok(['right', 'declined'].includes(verdict(build(5))));
});
