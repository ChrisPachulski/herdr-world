// What an agent is doing, read from its screen alone, for the tmux stand-in (herdr-tmux.mjs).
//
// Herdr tells the bridge each agent's state; tmux only has the pane's screen. stateOf() is the
// one place that reads it: it gives 'working', 'blocked' (a question is up), 'idle' (it is at
// its prompt) or 'unknown', and never guesses. Two rules come before all others:
//
//   - 'working' is said only when the screen shows the agent's own prompt box with its
//     working line, so a question, which takes the prompt box away, is never read as work;
//   - whatever is not recognised is 'unknown', which the page shows as unsure.
//
// It is built on the reader the page already has: digest() in world/screen.js finds Claude
// Code's working line and parseDialog() in dialog/old.mjs finds a question's answers. That is
// the bridge's earlier, looser reader, used here only to tell that a question is up, so that a
// pane is never said to be working while it asks. What the question says and which answers may
// be sent is the bridge's own stricter reading (bridge/dialog/index.mjs), made afterwards.
//
// What each agent's screen looks like was taken from: for Claude Code, the five real screens in
// world/fixtures-narrow, Claude Code 2.1.356 from its first start to its prompt (its "Trust this
// folder?" question among them, in bridge/fixtures-tmux) and the dialogs the bridge's own tests
// are written against; for Codex, the screens Codex's own test suite keeps (openai/codex,
// codex-rs/tui/src/**/snapshots), a few of which are in bridge/fixtures-tmux. Neither was
// checked against sessions recorded while an agent worked.
import { createHash } from 'node:crypto';
import { digest } from '../world/screen.js';
import { parseDialog } from './dialog/old.mjs';

const POINTER = '[\u276f\u203a>]';                    // the mark an agent draws beside the answer Enter takes
const POINTED = new RegExp(`^\\s*(?:[│┃]\\s*)?${POINTER}\\s*\\d{1,2}\\.\\s+\\S`);
const NUMBERED = /^\s*(?:[│┃]\s*)?\d{1,2}\.\s+\S/;
const RULE = /^\s*[─━]{10,}/;                       // the rules Claude Code draws over and under its prompt
const BOX_TOP = /^\s*╭─{8,}/;                       // an older Claude Code draws a box round it instead
const BOX_END = /^\s*╰─{8,}/;
const PROMPT = /^\s?(?:│\s*)?[\u276f>!](?:\s|$)/;    // the prompt's first line: ❯, or ! in shell mode
const INTERRUPT = /\besc(?: twice)? to interrupt\b/i;
// The hints an agent prints under a question it is waiting at.
const ASKING = /\b(?:esc to cancel|enter to (?:select|confirm|submit)|press enter to confirm)\b/i;

const tidy = (screen) => screen.replace(/\r/g, '').replace(/\s+$/, '').split('\n').map((line) => line.replace(/\s+$/, ''));

// A screen as it is compared with another: the same text gives the same number, whatever
// spaces trail its lines. The pointer's place counts.
export function shotOf(screen) {
  return createHash('sha256').update(tidy(String(screen ?? '')).join('\n')).digest('hex').slice(0, 24);
}

// What tells one question from the next while an agent waits: the conversation that stands
// over the question, as one number. When an agent is answered in its own terminal, works on and
// asks again between two looks, both looks find a question; the conversation over it has grown,
// and that is how the second is known to be new. The question itself is left out, so a pointer
// moved, or a question redrawn in place, is no new state; the bridge binds each answer to the
// whole screen itself (live.mjs), and sendKeys in herdr-tmux.mjs checks it once more.
function markOf(over) {
  return createHash('sha256').update(over.join('\n')).digest('hex').slice(0, 16);
}

// Whether the last lines of `lines` hold a list of answers with the pointer on one of them:
// numbered answers, or rows lined up under a pointer, as parseDialog reads them.
function asksIn(lines) {
  const foot = lines.filter((line) => line.trim()).slice(-16);
  if (!foot.length) return false;
  const dialog = parseDialog(foot.join('\n'));
  if (dialog.options.length >= 2) return foot.some((line) => POINTED.test(line)) || foot.some((line) => ASKING.test(line));
  return dialog.options.length === 0 && dialog.choices.length >= 2 && foot.some((line) => ASKING.test(line));
}

// Claude Code's prompt box at the foot of its screen: the rule over it and the rule under it,
// with the owner's typing between, the first line of it behind the prompt mark. Null when the
// screen has none, as when a question has taken its place.
function claudeBox(lines) {
  for (let under = lines.length - 1; under >= 1; under -= 1) {
    const boxed = BOX_END.test(lines[under]);
    if (!boxed && !RULE.test(lines[under])) continue;
    for (let over = under - 2; over >= Math.max(0, under - 16); over -= 1) {
      if (!(boxed ? BOX_TOP : RULE).test(lines[over])) continue;
      if (PROMPT.test(lines[over + 1])) return { over, under };
      break;
    }
  }
  return null;
}

function claudeState(lines, screen) {
  const box = claudeBox(lines);
  if (!box) {
    // No prompt box: a question stands where it was, or this is a screen not known here.
    if (!asksIn(lines)) return { status: 'unknown', mark: '' };
    // The question's own part of the screen starts at the last rule drawn right across it.
    let top = lines.length - 1;
    while (top >= 0 && !RULE.test(lines[top])) top -= 1;
    return { status: 'blocked', mark: markOf(lines.slice(0, Math.max(0, top))) };
  }
  // A list of answers inside the box, under it or just over it is neither a prompt nor a
  // question known here.
  const near = [lines.slice(box.over + 1, box.under), lines.slice(box.under + 1), lines.slice(Math.max(0, box.over - 14), box.over)];
  if (near.some(asksIn)) return { status: 'unknown', mark: '' };
  const working = digest(screen).working !== null || lines.slice(box.under + 1).some((line) => INTERRUPT.test(line));
  if (working) return { status: 'working', mark: '' };
  // Stopped by its owner, it says so over the box: that is standing by, not a finished turn.
  const stopped = lines.slice(Math.max(0, box.over - 8), box.over).some((line) => /^\s*⎿\s+Interrupted\b/.test(line));
  return { status: 'idle', mark: '', stopped };
}

// Codex: the line it draws while it works, and the line the owner types on.
// The working line is its own: a bullet at the left edge, what it is on, and how long it has
// been at it in brackets, with what else is going on after a dot. Nothing Codex keeps in the
// conversation ends that way.
const CODEX_WORKING = /^\u2022 \S.*\((?:\d+h )?(?:\d+m )?\d+s(?: \u2022 [^)]*)?\)(?:\s+\u00b7.*)?$/;
const CODEX_TYPING = /^\u203a(?:\s|$)/;
const CODEX_ASKING = /\b(?:press enter to confirm or esc to cancel|enter to submit answer)\b/i;

function codexState(lines) {
  // The composer is the last line behind › at the left edge; under it stand only its own
  // further lines and the footer, all indented. An earlier › line is something the owner said.
  let at = lines.length - 1;
  while (at >= 0 && !(CODEX_TYPING.test(lines[at]) && !POINTED.test(lines[at]))) at -= 1;
  const under = at < 0 ? [] : lines.slice(at + 1).filter((line) => line.trim());
  const composer = at >= 0 && under.length <= 8 && under.every((line) => /^\s{2,}\S/.test(line)) && !asksIn(lines.slice(at));
  if (!composer) {
    const foot = lines.filter((line) => line.trim()).slice(-16);
    if (!foot.some((line) => CODEX_ASKING.test(line))) return { status: 'unknown', mark: '' };
    // Codex indents a question and what it is about; the conversation over it starts at the
    // left edge. The pointer's row is at the left edge too, and is part of the question.
    let last = lines.length - 1;
    while (last >= 0 && !(/^\S/.test(lines[last]) && !POINTED.test(lines[last]) && !NUMBERED.test(lines[last]))) last -= 1;
    return { status: 'blocked', mark: markOf(lines.slice(0, last + 1)) };
  }
  // Between the working line and the composer Codex lists what is queued, which can be long.
  const over = lines.slice(Math.max(0, at - 40), at);
  if (asksIn(lines.slice(Math.max(0, at - 8), at)) || over.some((line) => CODEX_ASKING.test(line))) return { status: 'unknown', mark: '' };
  const working = over.some((line) => CODEX_WORKING.test(line)) || under.some((line) => INTERRUPT.test(line));
  if (working) return { status: 'working', mark: '' };
  const stopped = over.some((line) => /^■\s+Conversation interrupted\b/.test(line));
  return { status: 'idle', mark: '', stopped };
}

const READERS = { claude: claudeState, codex: codexState };

// The kinds of agent whose screens can be read here. Any other agent is always 'unknown'.
export const READ = Object.keys(READERS);

// What the agent of kind `kind` is doing, from the text of its visible screen:
// { status, mark, stopped }. `status` is 'working', 'blocked', 'idle' or 'unknown'. `mark`
// tells one question from the next while it is 'blocked' and is '' otherwise. `stopped` is true
// when it is at its prompt because its owner interrupted it.
export function stateOf(screen, kind) {
  const read = READERS[kind];
  const text = typeof screen === 'string' ? screen : '';
  if (!read || !text.trim()) return { status: 'unknown', mark: '', stopped: false };
  let state;
  try {
    state = read(tidy(text), text);
  } catch {
    state = { status: 'unknown', mark: '' };          // a screen the reader fell over is not one it knows
  }
  return { status: state.status, mark: state.mark, stopped: state.stopped === true };
}

// What the bridge is told, given what was told last time (`was`: { status, mark } or null) and
// two reads of the screen a moment apart (`first`, `second`; the second is null when the first
// said nothing new). A screen caught half drawn reads differently twice, so a change counts
// only when both reads agree. When they do not, what was told last stands if either read still
// says it, with one exception: an agent that was not at a question is never still called
// working, or standing by, once either read has seen one. Anything else is 'unknown'.
//
// 'done' is not on any screen: it is an agent that was seen working and is now at its prompt,
// and it stays 'done' until someone looks at the pane (`seen`) or it starts again. An agent
// first seen at its prompt, or one its owner interrupted, is 'idle'.
export function settle(was, first, second, seen = false) {
  const prior = was?.status ?? null;
  const base = prior === 'done' ? 'idle' : prior;     // what the screen itself said last time
  let now = first;
  if (second && (second.status !== first.status || second.mark !== first.mark)) {
    const still = [first, second].find((read) => read.status === base && (base !== 'blocked' || read.mark === was.mark));
    const asked = first.status === 'blocked' || second.status === 'blocked';
    now = still && (base === 'blocked' || !asked) ? still : { status: 'unknown', mark: '' };
  }
  if (now.status !== 'idle') return { status: now.status, mark: now.mark };
  if (prior === 'working' && !now.stopped && !seen) return { status: 'done', mark: '' };
  if (prior === 'done' && !seen) return { status: 'done', mark: '' };
  return { status: 'idle', mark: '' };
}

// Whether a first read says something other than what the bridge was last told, so that the
// screen is read once more before it is believed.
export function differs(was, read) {
  if (!was) return read.status !== 'idle' && read.status !== 'unknown';
  const base = was.status === 'done' ? 'idle' : was.status;
  return base !== read.status || (read.status === 'blocked' && was.mark !== read.mark);
}
