// The fuzzer of hostile screens, small enough to run with the fast tests, and the screens it found.
// Every screen in this file is made up; none was recorded from a tool.
//   node --test bridge/fuzz.test.mjs        node bridge/fuzz.mjs runs 200,000 screens
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, fuzz, smallest, verdict } from './fuzz.mjs';
import { readScreen } from './reader.mjs';

test('the same seed draws the same screen', () => {
  assert.deepEqual(build(5), build(5));
  assert.notEqual(build(5).screen, build(6).screen);
});

test('over 20,000 made-up screens with text planted wherever the agent can write, no button is on a wrong key and none is invented', () => {
  const { counts, found } = fuzz(20000, 77);
  assert.deepEqual(found.map((one) => `${one.kind} at seed ${one.seed}`), []);
  for (const [where, one] of Object.entries(counts)) {
    assert.deepEqual([where, one['wrong key'], one.invented], [where, 0, 0]);
    // A reader that declined everything would pass the line above. Most screens are still read to
    // the letter; fewest of Claude Code's own questions, whose broken answers need colours to read.
    if (!where.includes('lost')) assert.ok(one.right > one.screens * (where.includes('nothing asked') ? 0.999 : where === 'claude answers' ? 0.75 : 0.9), `${where}: ${JSON.stringify(one)}`);
  }
  assert.ok(Object.keys(counts).length >= 18, 'every place text is planted in was drawn');
});

test('the fuzzer finds what it looks for: a reader that takes any numbered line for an answer fails it', () => {
  const naive = (screen) => ({ sure: true, question: '', choices: [], options: [...screen.matchAll(/^\W*(\d)\. (.+)$/gm)].map((hit) => ({ key: hit[1], label: hit[2], detail: '' })) });
  const { counts, found } = fuzz(3000, 77, naive);
  const bad = Object.values(counts).reduce((sum, one) => sum + one['wrong key'] + one.invented, 0);
  assert.ok(bad > 1500, `${bad} of 3000`);
  // What is left of a found screen still shows it, and is no longer than the screen.
  const least = smallest(found[0], naive);
  assert.ok(least.length <= found[0].screen.length);
  assert.ok(['wrong key', 'invented'].includes(verdict({ ...found[0], screen: least }, naive)));
});

// ---- found by the fuzzer in the reader (200,000 screens from seed 1: some 700 wrong keys, none invented) ----
// Both are an answer that repeats the command, where the command has two spaces in it. Each was
// read with a hole in the answer's words; each is now not read at all.

// Codex CLI: seed 6, cut down. The reader took what follows the two spaces for a second column that
// explains the answer, and the row under it for more of the answer, so that the button for 2 said
// `…start with `echo "one three"` (p)` beside a description of `two`.
const CODEX_TORN = ['  Would you like to run the following command?', '', '  $ echo "one  two three"', '', '', '  1. Yes, proceed (y)', '› 2. Yes, and don\'t ask again for commands that start with `echo "one  two', '     three"` (p)', '  3. No, and tell Codex what to do differently (esc)', '', '  Press enter to confirm or esc to cancel'];

// Claude Code: seed 7107, cut down. Two spaces and a bar are how a picture beside a question's
// answers begins, and all from there to the end of the row was dropped: the button for 2 said
// `Yes, and don't ask again for echo "one commands in /home/sample/made-up`.
const RULE = '─'.repeat(60);
const DASH = '╌'.repeat(60);
const CLAUDE_HOLE = [RULE, ' Bash command', '', DASH, ' echo "one  │ two"', DASH, '', ' Do you want to proceed?', ' \u{276f} 1. Yes', '   2. Yes, and don\'t ask again for echo "one  │ two"', '      commands in /home/sample/made-up', '   3. No', '', ' tab to amend · esc to cancel'];

test('an answer that repeats a command with two spaces in it is not read with a hole in its words', () => {
  for (const [tool, lines] of [['codex', CODEX_TORN], ['claude', CLAUDE_HOLE]]) {
    const read = readScreen(lines.join('\n'), tool);
    assert.deepEqual([tool, read.sure, read.options, read.choices], [tool, false, [], []]);
    assert.ok(read.tail.length, 'the foot of the screen is kept to show');
    // The same dialog with one space there is read, every answer whole.
    const plain = readScreen(lines.join('\n').replaceAll('one  ', 'one '), tool);
    assert.equal(plain.sure, true, tool);
    assert.match(plain.options[1].label, tool === 'codex' ? /^Yes, and don't ask again for commands that start with `echo "one two three"` \(p\)$/ : /^Yes, and don't ask again for echo "one │ two" commands in \/home\/sample\/made-up$/);
  }
});
