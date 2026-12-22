// The five readers against every screen in fixtures/. What each screen really asks is in
// fixtures/truth.json; where the screens came from is in fixtures/README.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { proven, readDialog, toolOf } from './index.mjs';
import { linesOf } from './screen.mjs';
import { TRUTH, judge, newReading, oldReading, screenOf, tally } from './score.mjs';

test('no screen gets a label on a different key, and none gets invented buttons', () => {
  const counts = tally(newReading);
  assert.equal(counts['wrong-key'] ?? 0, 0);
  assert.equal(counts.invented ?? 0, 0);
  assert.equal(counts.blind ?? 0, 0);
  // One recorded screen is read with its keys right and a long label cut short (see truth.json).
  assert.equal(counts.partial ?? 0, TRUTH.filter((entry) => entry.reads === 'partial').length);
});

for (const entry of TRUTH) {
  const wanted = !entry.expect ? 'honest' : entry.reads === false ? 'cannot-read' : entry.reads === 'partial' ? 'partial' : 'right';
  test(`${entry.file}: ${wanted}`, () => {
    const dialog = readDialog(screenOf(entry));
    assert.equal(judge(entry.expect, newReading(screenOf(entry))), wanted, dialog.unread);
    if (wanted === 'partial') return;
    if (wanted !== 'right') {
      // Cannot read means the raw foot of the screen, the reason, and no answers at all.
      assert.equal(dialog.options.length, 0);
      assert.ok(dialog.unread);
      assert.ok(dialog.tail.length || !screenOf(entry).trim());
      return;
    }
    assert.equal(dialog.tool, entry.expect.tool);
    assert.equal(dialog.kind, entry.expect.kind);
    assert.equal(dialog.options.findIndex((option) => option.on), entry.expect.on, 'the highlighted answer');
    assert.equal(dialog.options.findIndex((option) => option.esc), entry.expect.esc ?? -1, 'the answer Esc gives');
    assert.match(dialog.signature, /^[0-9a-f]{64}$/);
  });
}

test('the same question with the highlight elsewhere has the same signature; another question has another', () => {
  const at = (name) => readDialog(screenOf(TRUTH.find((entry) => entry.file.endsWith(name))));
  assert.equal(at('gemini-0.74.1-trust-w100.txt').signature, at('gemini-0.74.1-trust-w100-on2.txt').signature);
  assert.equal(at('codex-0.179.0-signin-w100.txt').signature, at('codex-0.179.0-signin-w100-on2.txt').signature);
  assert.equal(at('claude-2.x-bash.txt').signature, at('claude-2.x-bash-on2.txt').signature);
  assert.equal(at('aider-0.86.2-gitignore-w100.txt').typed, '');
  assert.equal(at('aider-0.86.2-gitignore-typed-n-w100.txt').typed, 'n');
  assert.notEqual(at('gemini-0.74.1-trust-w100.txt').signature, at('gemini-0.74.1-trust-w60.txt').signature);
  assert.notEqual(at('codex-exec-reason.txt').signature, at('codex-exec-no-reason.txt').signature);
});

test('the second check catches a reader that slips', () => {
  const entry = TRUTH.find((item) => item.file.endsWith('codex-exec-reason.txt'));
  const lines = linesOf(screenOf(entry));
  const dialog = readDialog(screenOf(entry));
  assert.ok(proven(dialog, lines));
  const broken = (change) => {
    const copy = { ...dialog, options: dialog.options.map((option) => ({ ...option })) };
    change(copy.options);
    return proven(copy, lines);
  };
  assert.equal(broken((options) => { [options[0].label, options[2].label] = [options[2].label, options[0].label]; }), false, 'labels swapped');
  assert.equal(broken((options) => { options[1].key = '3'; }), false, 'a key changed');
  assert.equal(broken((options) => { options[2].line -= 1; }), false, 'an answer read from another row');
  assert.equal(broken((options) => { options[1].on = true; }), false, 'two highlighted');
  assert.equal(broken((options) => { options.shift(); }), false, 'the first answer dropped');
  assert.equal(broken((options) => { options[0].label = 'Yes, keep everything safe'; }), false, 'a label from elsewhere');
});

test('the tool Herdr names is only a hint', () => {
  assert.equal(toolOf('claude'), 'claude');
  assert.equal(toolOf('herdr:opencode'), 'opencode');
  assert.equal(toolOf('agent'), null);
  const entry = TRUTH.find((item) => item.file.endsWith('codex-exec-reason.txt'));
  assert.equal(readDialog(screenOf(entry), { hint: 'claude' }).tool, 'codex');
});

test('a screen read with its styling reads the same as without', () => {
  const entry = TRUTH.find((item) => item.file.endsWith('gemini-0.74.1-trust-w100.txt'));
  const styled = screenOf(entry).split('\n').map((line) => `\x1b[38;5;250m${line}\x1b[0m`).join('\n');
  assert.deepEqual(readDialog(styled).options, readDialog(screenOf(entry)).options);
});

test('the old reader, on the same screens, mislabels keys and invents buttons', () => {
  const counts = tally(oldReading);
  assert.ok(counts['wrong-key'] >= 1 && counts.invented >= 1 && counts.blind >= 1, JSON.stringify(counts));
});

test('nothing at all on the screen is not a question', () => {
  for (const screen of ['', '\n\n', '   ']) {
    const dialog = readDialog(screen);
    assert.ok(dialog.unread);
    assert.equal(dialog.options.length, 0);
  }
});
