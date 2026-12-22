#!/usr/bin/env node
// A coding agent's terminal with no agent behind it, for tests over a real tmux server. Run
// under the name of the agent it stands for ("claude"), it draws the screen it finds in the
// folder it is given each time that changes, and writes down every byte typed into it.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , folder, pane] = process.argv;
const at = (name) => join(folder, `${pane.replace(':', '_')}.${name}`);
let shown = '';
function draw() {
  let text;
  try {
    text = readFileSync(at('screen'), 'utf8');
  } catch {
    return;                                         // nothing to draw yet
  }
  if (text === shown) return;
  shown = text;
  const { title, lines } = JSON.parse(text);
  process.stdout.write(`\x1b]2;${title}\x07\x1b[H\x1b[2J\x1b[3J${lines.join('\r\n')}`, () => writeFileSync(at('drawn'), text));
}
process.stdin.setRawMode(true);
process.stdin.on('data', (bytes) => appendFileSync(at('typed'), bytes));
process.stdout.write('\x1b[?2004h');                // as an agent does: pastes come marked
setInterval(draw, 20);
draw();
