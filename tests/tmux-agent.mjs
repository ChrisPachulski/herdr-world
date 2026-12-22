#!/usr/bin/env node
// A coding agent's terminal with no agent behind it, for tests over a real tmux server. Run
// under the name of the agent it stands for ("claude"), it draws the screen it finds in the
// folder it is given each time that changes, moves the pointer of a question on it as Claude Code
// does, and writes down every byte typed into it (.typed), and what that amounts to (.amounts): the
// same, but with the moves and the Enter that take a question's answer put as that answer's number.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , folder, pane] = process.argv;
const at = (name) => join(folder, `${pane.replace(':', '_')}.${name}`);
let shown = '';
let lines = [];
let [amounts, moves] = ['', ''];
const ANSWER = /^ [ \u{276f}] \d+\. /u;
function draw() {
  let text;
  try {
    text = readFileSync(at('screen'), 'utf8');
  } catch {
    return;                                         // nothing to draw yet
  }
  if (text === shown) return;
  shown = text;
  const { title, lines: drawn } = JSON.parse(text);
  lines = drawn;
  process.stdout.write(`\x1b]2;${title}\x07\x1b[H\x1b[2J\x1b[3J${lines.join('\r\n')}`, () => writeFileSync(at('drawn'), text));
}

// Up from the first answer goes to the last, and Down on the last stays.
function typed(keys) {
  const rows = lines.flatMap((line, i) => (ANSWER.test(line) ? [i] : []));
  let on = rows.findIndex((row) => lines[row][1] !== ' ');
  for (const [key] of keys.matchAll(/\x1b\[[AB]|[\s\S]/g)) {
    if (on >= 0 && key.length > 1) {
      on = key.endsWith('A') ? (on || rows.length) - 1 : Math.min(rows.length - 1, on + 1);
      moves += key;
    } else {
      amounts += on >= 0 && key === '\r' ? String(on + 1) : moves + key;
      moves = '';
    }
  }
  writeFileSync(at('amounts'), amounts + moves);
  if (on < 0 || lines[rows[on]][1] !== ' ') return;
  lines = lines.map((line, i) => (rows.includes(i) ? ` ${i === rows[on] ? '\u{276f}' : ' '}${line.slice(2)}` : line));
  process.stdout.write(`\x1b[H\x1b[2J${lines.join('\r\n')}`);
}
process.stdin.setRawMode(true);
process.stdin.on('data', (bytes) => {
  appendFileSync(at('typed'), bytes);
  typed(String(bytes));
});
process.stdout.write('\x1b[?2004h');                // as an agent does: pastes come marked
setInterval(draw, 20);
draw();
