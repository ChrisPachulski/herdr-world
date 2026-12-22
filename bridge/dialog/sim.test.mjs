// The timing simulator, small enough to run with the fast tests. The million-schedule run is
// `node bridge/dialog/sim.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chance, run, schedule } from './sim.mjs';

const TOOLS = ['claude', 'codex', 'gemini', 'opencode', 'aider'];
const count = 2500;

test('the same seed gives the same schedule', async () => {
  const a = await schedule(42, { tool: 'codex', way: 'new', others: 'any' });
  const b = await schedule(42, { tool: 'codex', way: 'new', others: 'any' });
  assert.deepEqual(a, b);
  assert.equal(chance(7).next(), chance(7).next());
});

test('with nothing else at the pane between the last look and the answering key, no key goes wrong on any tool', async () => {
  for (const tool of TOOLS) {
    const out = await run({ tool, way: 'new', others: 'before', count, seed: 1000 });
    assert.equal(out.misdelivered, 0, `${tool}: ${JSON.stringify(out)}`);
    assert.ok(out.answered > count / 2, `${tool} answers most of the time: ${JSON.stringify(out)}`);
    assert.ok(out.refused > 0, `${tool} refuses when the question changed first`);
  }
});

test('every schedule of the new way ends answered right, refused, or booked as gone wrong; none is lost', async () => {
  for (const tool of TOOLS) {
    const out = await run({ tool, way: 'new', others: 'any', count, seed: 5000 });
    assert.equal(out.sent + out.refused, count);
  }
});

test('the old way goes wrong when the question is replaced in the last moment', async () => {
  let wrong = 0;
  for (const tool of ['claude', 'codex', 'gemini']) wrong += (await run({ tool, way: 'old', others: 'any', count, seed: 1000 })).misdelivered;
  assert.ok(wrong > 0);
});

test('what is left of the new way when another hand acts in the last moment, by what the answering key is', async () => {
  // A number is not thrown by a moved highlight: on the tools that number their answers, the
  // owner's own question never takes a different answer.
  for (const tool of ['codex', 'gemini']) {
    const out = await run({ tool, way: 'new', others: 'any', count, seed: 9000 });
    assert.equal(out.wrong ?? 0, 0, `${tool}: ${JSON.stringify(out)}`);
  }
  // Aider: a new question never takes the rest of a word as an answer; it says so and asks again.
  const aider = await run({ tool: 'aider', way: 'new', others: 'any', count: count * 2, seed: 9000 });
  assert.equal((aider.unseenApproved ?? 0) + (aider.unseenRefused ?? 0) + (aider.wrong ?? 0), 0, JSON.stringify(aider));
  assert.ok(aider.unseenToldNo > 0);
});
