// The wait log and the desk's advice take a question as the reader read it: moving the pointer or
// ticking an answer makes no other question of it, and one that could not be read, or whose cursor
// is in a text field, is grouped with nothing and advised on by nobody. On recorded screens.
//
//   node --test bridge/readings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAdvice } from './advice.mjs';
import { parseDialog } from './live.mjs';
import { screens } from './screens/score.mjs';
import { createWaits, parseLines, rebuild } from './waits.mjs';
import { plainOf } from '../world/screen.js';

const agent = { key: 'hub/w1:p1', seq: 3, kind: 'claude', folder: '~/sample' };
const recorded = (scene, size = '100x44') => screens().find((row) => row.tool === 'claude' && row.version === '2.1.354' && row.scene === scene && row.size === size && row.inks).screen;

function log(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'readings-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const waits = createWaits({ dir, by: 'a' });
  let now = Date.now() - 60000;
  waits.saw(agent.key, { status: 'blocked', seq: 3, since: now, approx: false }, true, agent, now);
  return {
    waits,
    // One read of the pane, as readDialog in server.mjs hands it on.
    see(screen) {
      const dialog = { ...parseDialog(screen, 'claude'), revision: 'r' + (now += 1000) };
      waits.asked(agent, dialog, plainOf(screen), now);
      return dialog;
    },
    send(dialog, key) {
      const res = { statusCode: 200, end() {} };
      waits.watch(res, '/api/keys', { machine: 'hub', pane: 'w1:p1', seq: 3, revision: dialog.revision, keys: [key], via: 'desk' });
      res.end('{"ok":true}');
    },
    kept: () => rebuild(readdirSync(dir).filter((name) => name.endsWith('.jsonl')).sort().flatMap((name) => parseLines(readFileSync(path.join(dir, name), 'utf8')))).waits[0],
  };
}

test('a pointer that moves asks no new question', (t) => {
  const one = log(t);
  const seen = ['bashdown', 'bashdown.Down', 'bashdown.Down_Down', 'bashdown.Down_Down_Down'].map((scene) => one.see(recorded(scene)));
  assert.deepEqual(seen.map((dialog) => [dialog.sure, dialog.same, dialog.alone]), seen.map(() => [true, seen[0].same, false]));
  assert.equal(seen[0].command, 'touch sample.txt');
  assert.equal(one.kept().questions.length, 1);
});

test('ticking answers asks no new question, and the key that sends them is written down by its name', (t) => {
  const one = log(t);
  const seen = ['askmulti', 'askmultik.2', 'askmultik.2_4'].map((scene) => one.see(recorded(scene, '40x44')));
  assert.ok(seen.every((dialog) => dialog.sure && dialog.sends && dialog.same === seen[0].same));
  one.send(seen[2], 'enter');
  const wait = one.kept();
  assert.equal(wait.questions.length, 1);
  assert.deepEqual(wait.sends.map((send) => [send.key, send.label]), [['enter', seen[2].sends.label]]);
});

test('a screen that could not be read is written down once however it changes, the same as no other, and shows no command', (t) => {
  const one = log(t);
  const seen = ['Something odd (1s)', 'Something odd (2s)', 'Something else again'].map((screen) => one.see(screen));
  assert.ok(seen.every((dialog) => dialog.sure === false && dialog.alone && dialog.command === undefined));
  one.see(recorded('bash'));
  assert.deepEqual(one.kept().questions.map((asked) => asked.question), ['', 'Do you want to proceed?']);
});

test('a change to a file is no command, though the reader keeps its lines', (t) => {
  assert.equal(log(t).see(recorded('edit')).command, undefined);
});

test('nothing is advised on a question that could not be read or that is being typed into, nor is it asked of a model', async (t) => {
  const { waits, see } = log(t);
  const dir = mkdtempSync(path.join(tmpdir(), 'readings-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const calls = [];
  const advice = createAdvice({ dir, waits, writes: false, publish() {}, waiting: () => [], ask: async (prompt) => { calls.push(prompt); return ''; }, shell: async (...args) => { calls.push(args); return ''; } });
  advice.choose('claude');
  for (const [dialog, told] of [[see('Something odd'), false], [see(recorded('asktype.4')), false], [see(recorded('ask')), true]]) {
    advice.look('hub', agent, { ...dialog, advice: { answer: '1' } });
    dialog.advice = { answer: '1', why: 'from before' };
    advice.look('hub', agent, dialog);
    assert.equal(dialog.advice !== undefined, told);
    if (!told) assert.deepEqual(calls, []);
  }
});
