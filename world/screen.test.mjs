// The session window reads an agent's screen through digest(). These hold it to showing the
// agent's own words in full and folding only a tool's output.
//
//   node --test world/screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { digest } from './screen.js';

const screen = (...lines) => lines.join('\n');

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
