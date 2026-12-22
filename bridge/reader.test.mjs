// The reader against real screens (bridge/screens), whole and damaged.
//   node --test bridge/reader.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readScreen } from './reader.mjs';
import { count, judge, score, screens } from './screens/score.mjs';
import { truthOf } from './screens/truth.mjs';

const named = (row) => `${row.tool} ${row.version} ${row.scene} ${row.size}${row.inks ? ' with colours' : ''}`;

test('on every recorded screen no button is on a wrong key, none is invented, and with colours each is read whole or not at all', () => {
  const rows = score(readScreen);
  assert.ok(rows.length >= 600, `${rows.length} reads`);
  const all = count(rows);
  assert.deepEqual([all['wrong key'], all.invented], [0, 0]);
  const inks = rows.filter((row) => row.inks);
  assert.deepEqual(inks.filter((row) => row.kind === 'partly').map(named), []);
  // Unread are only the first run's theme picker and panes too short to show a dialog to its end.
  assert.deepEqual(inks.filter((row) => row.kind === 'unread' && row.scene !== 'theme' && Number(row.size.split('x')[1]) > 20).map(named), []);
  assert.ok(count(inks).right / inks.length >= 0.97, `${count(inks).right} of ${inks.length} right`);
});

test('a screen that has lost lines off its top or its foot gives no button for a wrong key', () => {
  let reads = 0;
  for (const row of screens().filter((item) => item.inks)) {
    const truth = truthOf(row.tool, row.scene, row.size);
    const lines = row.screen.split('\n');
    for (let lost = 1; lost < lines.length; lost += 1) {
      for (const [end, part] of [['top', lines.slice(lost)], ['foot', lines.slice(0, -lost)]]) {
        const read = readScreen(part.join('\n'), row.tool);
        const kind = judge(read, truth, '');
        reads += 1;
        assert.ok(kind !== 'wrong key' && kind !== 'invented', `${named(row)} without ${lost} lines at the ${end}: ${kind} ${JSON.stringify(read.options)}`);
      }
    }
  }
  assert.ok(reads > 10000, `${reads} damaged screens`);
});

// Two dialogs of one kind torn at a wrapped answer cannot be told from a whole one by any reader;
// there the second look before a key goes out (answer.mjs) is what keeps it from landing.
test('a screen caught half painted, the top of one dialog over the foot of another kind, never mixes their answers', () => {
  const rows = screens().filter((row) => row.inks && !row.scene.includes('.')).map((row) => ({ ...row, kind: readScreen(row.screen, row.tool).kind }));
  let reads = 0;
  for (const above of rows) {
    for (const below of rows.filter((row) => row.tool === above.tool && row.version === above.version && row.size === above.size && row.kind !== above.kind)) {
      const top = above.screen.split('\n');
      const foot = below.screen.split('\n');
      for (let keep = 4; keep < foot.length; keep += 9) {
        const read = readScreen([...top.slice(0, -keep), ...foot.slice(-keep)].join('\n'), above.tool);
        reads += 1;
        // Whatever is offered for a key is what one of the two dialogs has on it, never words of neither.
        const words = (truth, key) => truth?.options.find((option) => option.key === key);
        for (const option of read.options) {
          const said = option.label.replace(/\s+/g, '');
          const real = [above, below].map((row) => words(truthOf(row.tool, row.scene, row.size), option.key)).filter(Boolean).map((entry) => `${entry.label}${entry.detail}`.replace(/\s+/g, ''));
          assert.ok(real.some((entry) => entry.startsWith(said)), `${named(above)} over ${keep} lines of ${below.scene}: ${option.key} ${option.label}`);
        }
      }
    }
  }
  assert.ok(reads > 800, `${reads} torn screens`);
});

test('a picture boxed beside the answers is none of their words, and a table in a command stays whole', () => {
  const rule = '─'.repeat(60);
  const pick = readScreen([rule, '  Ask · Layout', '', '  Which layout?', '  \u{276f} 1. Sidebar      ┌────┬─────┐', '    2. Top bar      │ nav│ page│', '    3. Type something else', '', '  enter to select · esc to cancel'].join('\n'), 'claude');
  assert.deepEqual(pick.options.map((option) => option.label), ['Sidebar', 'Top bar', 'Type something else']);
  const dash = '╌'.repeat(60);
  const run = readScreen([rule, ' Bash command', '', dash, " echo 'one   │ two'", dash, '', ' Do you want to proceed?', ' \u{276f} 1. Yes', '   2. No', '', ' tab to amend · esc to cancel'].join('\n'), 'claude');
  assert.equal(run.command, "echo 'one   │ two'");
});

test('a number is no answer while the cursor stands in a text field', () => {
  const typed = score(readScreen).filter((row) => row.truth?.typing !== undefined);
  assert.ok(typed.length >= 20);
  for (const row of typed) assert.deepEqual([row.read.options, typeof row.read.typing], [[], 'string'], named(row));
});

test('words that only look like a dialog are not one: in a conversation, under other text, or with a number missing', () => {
  for (const [tool, screen] of [
    ['claude', 'Which?\n\n1. One\n2. Two'],
    ['claude', ' Do you want to proceed?\n \u{276f} 1. Yes\n   3. No\n\n esc to cancel'],
    ['claude', ' Do you want to proceed?\n \u{276f} 1. Yes\n \u{276f} 2. No\n\n esc to cancel'],
    ['claude', ' Do you want to proceed?\n \u{276f} 1. Yes\n   2. No\n\n esc to cancel\n\nand then it said'],
    ['codex', 'Which?\n\n1. One\n2. Two'],
    ['codex', '  Would you like to run the following command?\n\n  $ ls\n\n  1. Yes\n  2. No\n\n  Press enter to confirm or esc to cancel'],
    ['', 'Which of these?\n\n1. One\n2. Two\n\nTell me the number and I will go on.'],
    ['', 'It did this:\n\n• 1. One\n• 2. Two'],
    ['opencode', '△ Permission required\n\n  Allow once   Allow always   Reject       enter confirm'],
  ]) {
    const read = readScreen(screen, tool);
    assert.deepEqual([read.sure, read.options, read.choices], [false, [], []], screen);
    assert.ok(read.tail.length, 'the foot of the screen is kept to show');
  }
});

// Drawn from Gemini CLI's own source, not recorded: its boxes, its dot and its own words.
const gemini = (rows) => ['╭──────────────────────────────────────╮', '│ ? Shell  Remove the old build        │', '│ ╭──────────────────────────────────╮ │', '│ │ rm -rf build/old                 │ │', '│ ╰──────────────────────────────────╯ │', '│ Allow execution of [Shell]?          │', '│                                      │', ...rows.map((row) => `│ ${row.padEnd(37)}│`), '╰──────────────────────────────────────╯'].join('\n');

test('Gemini CLI answers are taken only in its own words, in order, ending with its refusal', () => {
  const read = readScreen(gemini(['● 1. Allow once', '  2. Allow for this session', '  3. No, suggest changes (esc)']), 'gemini');
  assert.equal(read.question, 'Allow execution of [Shell]?');
  assert.equal(read.command, 'rm -rf build/old');
  assert.deepEqual(read.options.map((option) => [option.key, option.label]), [['1', 'Allow once'], ['2', 'Allow for this session'], ['3', 'No, suggest changes (esc)']]);
  for (const rows of [['● 1. Allow once', '  2. Allow for this session'], ['● 1. Keep it all', '  2. No, suggest changes (esc)'], ['  1. Allow once', '  2. No, suggest changes (esc)'], ['● 1. Allow once', '  3. No, suggest changes (esc)']]) {
    assert.equal(readScreen(gemini(rows), 'gemini').sure, false, rows.join(' / '));
  }
});

test("Aider's one-line question is read with its letters, at any width, until something has been typed", () => {
  const read = readScreen('notes.md\nAdd file to the chat? (Y)es/(N)o/(A)ll/(S)kip all/(D)on\'t\nask again [Yes]:', 'aider');
  assert.equal(read.question, 'Add file to the chat?');
  assert.deepEqual(read.options.map((option) => `${option.key} ${option.label}`), ['y Yes', 'n No', 'a All', 's Skip all', "d Don't ask again"]);
  assert.equal(readScreen('Add file to the chat? (Y)es/(N)o [Yes]: n', 'aider').sure, false);
});

test('a tool this bridge does not know is read only when a plain numbered list ends its screen under a question', () => {
  const read = readScreen('Read A?\n1. Yes\n2. No');
  assert.deepEqual([read.sure, read.question, read.options.map((option) => option.key + option.label)], [true, 'Read A?', ['1Yes', '2No']]);
  const pick = readScreen('Which?\n> One\n  Two');
  assert.deepEqual([pick.sure, pick.choices], [true, [{ label: 'One', on: true }, { label: 'Two', on: false }]]);
});
