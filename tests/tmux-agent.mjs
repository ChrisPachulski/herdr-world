// A scripted agent for a real tmux pane. It is no agent: it draws the screen it is told to and
// writes down every key that reaches it, so a test can show that an answer went to this pane
// and to no other.
//
//   node tests/tmux-agent.mjs <screen file> <log file> <pane name> [ms a line]
//
// The screen file's text is drawn whole whenever the file changes; with `ms a line` it is drawn
// a line at a time that far apart, so that a read of the pane can catch it half drawn. Each key is added to the log
// file as a line of JSON in the shape tests/fixture.mjs keeps: a key press as
// { cmd: 'send-keys', pane, args: [key] }, and text that was pasted and then sent with Enter
// as { cmd: 'prompt', pane, args: [text] }. It asks for pasted text to be marked, as Claude
// Code and Codex do, which is how it tells a pasted reply from keys.
import { appendFileSync, readFileSync, watch } from 'node:fs';

const [screenFile, logFile, pane, slow] = process.argv.slice(2);
const KEYS = { '\r': 'enter', '\n': 'enter', '\x1b': 'esc', '\t': 'tab', ' ': 'space', '\x7f': 'backspace', '\x1b[A': 'up', '\x1b[B': 'down', '\x1b[C': 'right', '\x1b[D': 'left', '\x1bOA': 'up', '\x1bOB': 'down', '\x1bOC': 'right', '\x1bOD': 'left' };
const OPEN = '\x1b[200~';
const CLOSE = '\x1b[201~';

let shown = null;
let drawing = 0;                                    // which draw is under way: a newer one ends an older
async function draw() {
  let text;
  try {
    text = readFileSync(screenFile, 'utf8');
  } catch {
    return;                                         // being replaced: the next look finds it
  }
  if (text === shown) return;
  shown = text;
  const mine = (drawing += 1);
  if (!Number(slow)) {
    process.stdout.write(`\x1b[2J\x1b[H${text.replace(/\n/g, '\r\n')}`);
    return;
  }
  process.stdout.write('\x1b[2J\x1b[H');
  for (const line of text.split('\n')) {
    await new Promise((resolve) => setTimeout(resolve, Number(slow)));
    if (mine !== drawing) return;
    process.stdout.write(`${line}\r\n`);
  }
}

const note = (cmd, args) => appendFileSync(logFile, `${JSON.stringify({ cmd, pane, args })}\n`);

let pending = '';                                   // input not yet made sense of
let pasted = null;                                  // text pasted and not yet sent
function take() {
  while (pending) {
    if (pending.startsWith(OPEN)) {
      const end = pending.indexOf(CLOSE);
      if (end < 0) return;                          // the rest of the paste is still coming
      pasted = (pasted ?? '') + pending.slice(OPEN.length, end).replace(/\r\n?/g, '\n');
      pending = pending.slice(end + CLOSE.length);
      continue;
    }
    // A paste's opening mark may arrive in pieces.
    if (OPEN.startsWith(pending) && pending.length > 1) return;
    const key = Object.keys(KEYS).filter((code) => pending.startsWith(code)).sort((a, b) => b.length - a.length)[0] ?? pending[0];
    pending = pending.slice(key.length);
    const name = KEYS[key] ?? key;
    if (pasted !== null && name === 'enter') note('prompt', [pasted]);
    else note('send-keys', [name]);
    pasted = null;
  }
}

process.stdout.write('\x1b[?2004h');
process.stdin.setRawMode?.(true);
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  pending += chunk;
  // Esc on its own is a key; Esc at the head of an arrow key or a paste is not. Wait a moment
  // to see which, as a terminal program does.
  setTimeout(take, pending === '\x1b' || OPEN.startsWith(pending) ? 40 : 0);
});
process.stdin.resume();
draw();
try {
  watch(screenFile, draw);
} catch {
  // no file watching here: the timer below is enough
}
setInterval(draw, 60);
