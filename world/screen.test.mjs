// The session window reads an agent's screen through digest(). These hold it to showing the
// agent's own words in full and folding only a tool's output, in a pane of any width: the
// captures in fixtures-narrow are real screens from panes 25 to 106 columns wide, where
// Claude Code breaks its own lines.
//
//   node --test world/screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, blocksOf, spansOf, unmarked, plainOf } from './screen.js';

const screen = (...lines) => lines.join('\n');
const capture = (name) => digest(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures-narrow', `${name}.txt`), 'utf8'), null);
const texts = (view, kind) => view.items.filter((item) => item.kind === kind).map((item) => item.text);
const NARROW = ['glass-holo-54', 'ranger-54', 'driver-55', 'pefix-28'];

test('prose after a table is what the agent said, in full', () => {
  const view = digest(screen(
    '❯ how full are the disks',
    '',
    '⏺ Here is where the space went.',
    '',
    '  ┌─────┬──────────┐',
    '  │ 1   │ Caches   │',
    '  └─────┴──────────┘',
    '',
    '  Current state:',
    '  - This Mac: 74 GiB free.',
    '  - Tower: 287 GiB free.',
    '',
    '  1. Gate commands that grow the disk.',
    '     - Below the critical line, refuse builds.',
  ), null);
  const said = view.items.filter((item) => item.kind === 'said');
  assert.equal(view.items.filter((item) => item.kind === 'did').length, 0);
  assert.ok(said.some((item) => item.text.includes('Current state:') && item.text.includes('Tower: 287 GiB free.')));
  assert.ok(said.some((item) => item.text.includes('Below the critical line, refuse builds.')));
});

test('prose after a tool result is what the agent said', () => {
  const view = digest(screen(
    '❯ check it',
    '',
    '⏺ Bash(ls -la)',
    '  ⎿  total 8',
    '     a.txt',
    '',
    '  Two things stand out.',
  ), null);
  assert.deepEqual(view.items.map((item) => item.kind), ['you', 'did', 'said']);
  assert.equal(view.items[1].more, 2);
  assert.equal(view.items[2].text, 'Two things stand out.');
});

test('a tool output that goes on past a blank line stays folded under the tool', () => {
  const view = digest(screen(
    '❯ run it',
    '',
    '⏺ Bash(make)',
    '  ⎿  building',
    '',
    '     done in 3s',
    '     ok',
  ), null);
  assert.deepEqual(view.items.map((item) => item.kind), ['you', 'did', 'did']);
  assert.equal(view.items[2].more, 1);
});

test('a tool call a narrow pane broke over several lines reads as its whole command', () => {
  const view = capture('glass-holo-54');
  const shell = texts(view, 'did').filter((text) => text.startsWith('Shell command:'));
  assert.equal(shell.length, 4);
  for (const text of shell) assert.match(text, /^Shell command: cd '\/Users\/owner\/herdr-ships\/glass-holo\/\w+' && \S/);
  assert.ok(shell.includes("Shell command: cd '/Users/owner/herdr-ships/glass-holo/wt' && git status --short && git diff --stat"));
  // The lines the call went on over are not the tool's output.
  assert.equal(view.items.find((item) => item.text.endsWith('git diff --stat')).more, 9);
  assert.ok(texts(capture('pefix-28'), 'did').includes('Update: ~/her…/lean.test.mjs'));
});

test('a command a tool is running is read whole, not as its first word', () => {
  const view = capture('glass-holo-54');
  assert.match(view.doing, /^\$ cd '\/Users\/owner\/herdr-ships\/glass-holo\/rig' && PORT=4811 .* grep -E "\^SEQ\|rror"$/);
});

test('a word the pane cut at its edge is put back together, and two words are not', () => {
  const glass = capture('glass-holo-54').items.map((item) => item.text).join('\n');
  assert.ok(glass.includes('head -c 1500 /Users/owner/herdr-ships/glass-holo/implementation-notes'));
  assert.ok(glass.includes('/Users/owner/herdr-ships/glass-holo/truth/whole-after 2>&1'));
  assert.ok(glass.includes('/Users/owner/herdr-ships/glass-holo/truth/seq-after 2>&1'));
  // A line that fills the row exactly and goes on with a plain word is a break between words.
  assert.ok(glass.includes('wall-clock walk means work 3.13/3.10/4.19 ms vs main'));
  assert.ok(glass.includes('Starting final truth runs in the background'));
  const lean = capture('pefix-28').items.map((item) => item.text).join('\n');
  assert.ok(lean.includes("cd '/Users/owner/herdr-ships/helm-lod/wt' && node --test $(git ls-files"));
  assert.ok(lean.includes('Status: 7/7 new tests pass (world/lean.test.mjs). Running the full suite'));
  const ranger = capture('ranger-54').items.map((item) => item.text).join('\n');
  assert.ok(ranger.includes("HERDR_WORLD_FLEET='/Users/owner'/herdr-world/fleet.json PORT=4812"));
});

test('the spinner a narrow pane wraps is the working line, not three other lines', () => {
  const view = capture('glass-holo-54');
  assert.equal(view.working, 'Run final static and sequence truth, awaited');
  assert.ok(!view.items.some((item) => /Spinning|tokens\)|awaited/.test(item.text)));
});

test('the owner\'s status rows under the conversation are furniture, however the pane breaks them', () => {
  for (const name of NARROW) {
    const view = capture(name);
    assert.equal(view.items.filter((item) => item.kind === 'other').length, 0, name);
    assert.ok(!view.items.some((item) => /MS365|EXPIRED|fleet \d|git \d|commit \d/.test(item.text)), name);
  }
});

test('the agent\'s tool summary is one item and its hint is dropped, wherever it wraps', () => {
  const view = capture('glass-holo-54');
  assert.ok(texts(view, 'said').includes('Thought for 12s, read 1 file, listed 1 directory, recalled 1 memory'));
  assert.equal(texts(capture('pefix-28'), 'said').filter((text) => text === 'Thought for 4s').length, 1);
  for (const name of NARROW) assert.ok(!capture(name).items.some((item) => /ctrl\+o|recaps in/.test(item.text)), name);
});

test('a wide pane reads as before, with its wrapped calls whole and no tip under the spinner', () => {
  const view = capture('wide-109');
  assert.equal(view.working, 'Wait for mirror or flight lane to finish');
  assert.equal(view.items.filter((item) => item.kind === 'other').length, 0);
  assert.ok(!view.items.some((item) => item.text.startsWith('Tip:')));
  assert.ok(texts(view, 'did').some((text) => text.startsWith("Shell command: ssh -o ConnectTimeout=8 southgate \"grep -cE 'Leave anything for the owner|resolve every listed file' ~/herdr-ships/driver.md; ")));
});

// The terminal's styling as Herdr hands it over: each piece resets, then sets what it needs.
const bold = (words) => `\x1b[0m\x1b[1m${words}\x1b[0m`;
const code = (words) => `\x1b[0m\x1b[38;2;177;185;249m${words}\x1b[0m`;
const grey = (words) => `\x1b[0m\x1b[38;2;153;153;153m${words}\x1b[0m`;
const quote = (words) => `\x1b[0m\x1b[2m▎ \x1b[0m\x1b[3m${words}\x1b[0m`;
const kinds = (view) => view.items.map((item) => item.kind);

test('a table the agent draws is one table: its head, its rows, each cell\'s broken lines joined', () => {
  const view = digest(screen(
    '❯ where does this leave us',
    '',
    '⏺ Here is the draft for both threads.',
    '',
    '  ┌────────────────┬──────────────────────────┬──────┐',
    '  │     Thread     │         Comment          │ Kind │',
    '  ├────────────────┼──────────────────────────┼──────┤',
    '  │ 1, on the      │ "Can we frame these more │      │',
    '  │ "Question"     │ precisely, for example   │ Edit │',
    '  │ header         │ how much x changes?"     │      │',
    '  ├────────────────┼──────────────────────────┼──────┤',
    '  │ 2, on "Opens"  │ "Add a column please."   │ Edit │',
    '  └────────────────┴──────────────────────────┴──────┘',
    '',
    '  Nothing has been applied yet.',
  ), null);
  assert.deepEqual(kinds(view), ['you', 'said', 'table', 'said']);
  const table = view.items[2];
  assert.deepEqual(table.head, ['Thread', 'Comment', 'Kind']);
  assert.deepEqual(table.rows, [
    ['1, on the "Question" header', '"Can we frame these more precisely, for example how much x changes?"', 'Edit'],
    ['2, on "Opens"', '"Add a column please."', 'Edit'],
  ]);
  assert.equal(view.items[3].text, 'Nothing has been applied yet.');
});

test('a table whose top has scrolled off has rows and no head', () => {
  const view = digest(screen(
    '  │ boosters  │ 41 │',
    '  ├───────────┼────┤',
    '  │ bundles   │ 12 │',
    '  └───────────┴────┘',
    '',
    '  Those are the two that moved.',
    '',
    '❯ and the decks',
  ), null);
  assert.deepEqual(kinds(view), ['table', 'said', 'you']);
  assert.equal(view.items[0].head, null);
  assert.deepEqual(view.items[0].rows, [['boosters', '41'], ['bundles', '12']]);
});

test('a table that fills the screen keeps every column: its bars are not a second pane', () => {
  const rows = Array.from({ length: 14 }, (_, n) => [
    '  ├──────────────────────────────────────────────┼──────────────────────┤',
    `  │ Question ${n + 1} is long enough to need a second    │ opens with the       │`,
    '  │ line and a third one before it comes to      │ brand on its own     │',
    `  │ its end.                                     │ date, row ${String(n + 1).padEnd(2)}         │`,
  ]).flat();
  const view = digest(screen(
    '⏺ All fourteen.',
    '',
    '  ┌──────────────────────────────────────────────┬──────────────────────┐',
    '  │                   Question                   │        Opens         │',
    ...rows,
    '  └──────────────────────────────────────────────┴──────────────────────┘',
    '',
    '❯ thanks',
  ), null);
  const table = view.items.find((item) => item.kind === 'table');
  assert.deepEqual(table.head, ['Question', 'Opens']);
  assert.equal(table.rows.length, 14);
  assert.equal(table.rows[13][1], 'opens with the brand on its own date, row 14');
});

test('a table left in bars and dashes is a table too, and a tool\'s boxed output is not', () => {
  const view = digest(screen(
    '⏺ Bash(psql -c "select a, b from t")',
    '  ⎿  ┌───┬───┐',
    '     │ a │ b │',
    '     └───┴───┘',
    '',
    '⏺ By year:',
    '',
    '  | Year | Dollars |',
    '  |------|---------|',
    '  | 2025 | 410     |',
    '  | 2026 | 520     |',
  ), null);
  const tables = view.items.filter((item) => item.kind === 'table');
  assert.equal(tables.length, 1);
  assert.deepEqual(tables[0].head, ['Year', 'Dollars']);
  assert.deepEqual(tables[0].rows, [['2025', '410'], ['2026', '520']]);
});

test('the terminal\'s styling comes through: headings, bold, code, a quotation, and its own grey notes', () => {
  const styled = screen(
    `\x1b[0m\x1b[38;2;153;153;153m\x1b[48;2;55;55;55m❯ \x1b[0m\x1b[38;2;255;255;255m\x1b[48;2;55;55;55mwhat changed\x1b[0m\x1b[48;2;55;55;55m      `,
    '',
    `  ${grey('Thought for ')}\x1b[0m\x1b[1m\x1b[38;2;153;153;153m4s${grey(' (ctrl+o to expand)')}`,
    '',
    `\x1b[0m\x1b[38;2;255;255;255m⏺ \x1b[0mTwo things, both in ${code('world/screen.js')}.\r`,
    '\r',
    `  ${bold('Draft replacement')}\r`,
    '\r',
    `  ${bold('What has to be true.')} Both groups move together before the\r`,
    '  launch, and I check that first.\r',
    '\r',
    `  ${quote('The estimate is the change at stores that sell the brand')}\r`,
    `  ${quote('minus the change at stores that do not.')}\r`,
    '  \x1b[0m\x1b[2m▎\x1b[0m\r',
    `  ${quote('It is a percent of each store\'s own level.')}\r`,
    '\r',
    `  - ${bold('Stores choose.')} A fixed difference is removed.\r`,
    '  - A difference in trend is not.\r',
  );
  const view = digest(styled, null);
  assert.deepEqual(kinds(view), ['you', 'did', 'said']);
  assert.equal(view.items[0].text, 'what changed');
  assert.equal(view.items[1].text, 'Thought for 4s');
  const blocks = blocksOf(view.items[2].text);
  assert.deepEqual(blocks.map((block) => [block.kind, block.lines.length]), [['para', 1], ['head', 1], ['para', 1], ['quote', 3], ['para', 2]]);
  assert.deepEqual(spansOf(blocks[0].lines[0]), [{ text: 'Two things, both in ', bold: false, em: false, code: false }, { text: 'world/screen.js', bold: false, em: false, code: true }, { text: '.', bold: false, em: false, code: false }]);
  assert.equal(unmarked(blocks[1].lines[0]), 'Draft replacement');
  assert.deepEqual(spansOf(blocks[2].lines[0]).map((run) => [run.text, run.bold]), [['What has to be true.', true], [' Both groups move together before the launch, and I check that first.', false]]);
  assert.deepEqual(blocks[3].lines.map(unmarked), ['The estimate is the change at stores that sell the brand minus the change at stores that do not.', '', 'It is a percent of each store\'s own level.']);
  assert.ok(spansOf(blocks[3].lines[0]).every((run) => run.em || !run.text.trim()));
  assert.deepEqual(blocks[4].lines.map(unmarked), ['- Stores choose. A fixed difference is removed.', '- A difference in trend is not.']);
  // The same screen without its styling reads to the same words.
  const bare = digest(plainOf(styled), null);
  assert.equal(unmarked(view.items[2].text), bare.items.findLast((item) => item.kind === 'said').text);
});

test('a styled table keeps its cells\' styling and none of the screen\'s codes', () => {
  const view = digest(screen(
    `\x1b[0m\x1b[38;2;255;255;255m⏺ \x1b[0mThe draft.\r`,
    '\r',
    '  ┌──────────┬───────────────┐\r',
    `  │ ${bold('Thread')}   │ ${bold('Edit')}          │\r`,
    '  ├──────────┼───────────────┤\r',
    `  │ 1        │ New ${code('use')} column │\r`,
    '  └──────────┴───────────────┘\r',
  ), null);
  const table = view.items[1];
  assert.deepEqual(table.head.map(unmarked), ['Thread', 'Edit']);
  assert.ok(spansOf(table.head[0]).every((run) => run.bold));
  assert.deepEqual(spansOf(table.rows[0][1]).map((run) => [run.text, run.code]), [['New ', false], ['use', true], [' column', false]]);
  assert.equal(table.text, 'Thread | Edit\n1 | New use column');
});
