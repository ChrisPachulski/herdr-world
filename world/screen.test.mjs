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
import { digest } from './screen.js';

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
