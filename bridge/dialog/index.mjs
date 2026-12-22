// One reading of a waiting agent's screen: which tool is asking, what it asks, and its answers,
// each tied to the row of the screen it was read from. Five readers, one per tool; a screen is
// read only when exactly one of them recognises its foot, and then checked a second time by a
// rule that shares no code with the readers. Anything else is "cannot read", with the reason and
// the raw foot of the screen, and never a guess.
import { createHash } from 'node:crypto';
import { foot, linesOf, plain, squeeze } from './screen.mjs';
import * as claude from './claude.mjs';
import * as codex from './codex.mjs';
import * as gemini from './gemini.mjs';
import * as opencode from './opencode.mjs';
import * as aider from './aider.mjs';

export const TOOLS = { claude, codex, gemini, opencode, aider };
const READERS = [claude, codex, gemini, opencode, aider];

// The tool Herdr says is running in the pane, as one of ours, or null. Only a hint: the screen
// decides, since a pane named for one tool can be running another.
export function toolOf(kind) {
  const word = String(kind ?? '').toLowerCase();
  return /claude/.test(word) ? 'claude' : /codex/.test(word) ? 'codex' : /gemini/.test(word) ? 'gemini' : /open-?code/.test(word) ? 'opencode' : /aider/.test(word) ? 'aider' : null;
}

function unread(lines, why, tool = null) {
  return { tool, toolName: tool ? TOOLS[tool].name : '', kind: 'unread', question: '', wants: '', options: [], choices: [], context: [], tail: foot(lines), unread: why };
}

// The second look. For every answer the reader gave: the row it names holds that answer's
// number, a dot and the start of its label, in that order, the numbers run from 1, and one answer
// is highlighted. A reader that slips (or is broken on purpose in a test) is caught here.
export function proven(dialog, lines) {
  if (!dialog.options.length || dialog.options.filter((option) => option.on).length !== 1) return false;
  return dialog.options.every((option, i) => {
    const row = lines[option.line];
    if (typeof row !== 'string') return false;
    const start = squeeze(option.label).slice(0, 24);
    if (dialog.kind === 'numbered') {
      if (option.key !== String(i + 1)) return false;
      const at = row.indexOf(`${option.key}. `);
      // The row holds the label's start, or (a long label the pane wrapped) the row's words begin the label.
      const rest = squeeze(row.slice(at + option.key.length + 2));
      return at >= 0 && !/\d/.test(row.slice(0, at)) && (rest.startsWith(start) || rest.length >= 3 && squeeze(option.label).startsWith(rest));
    }
    // Aider's one line may be broken over several by a narrow pane, in the middle of a word.
    if (dialog.kind === 'line') return 'ynasd'.includes(option.key) && option.key.length === 1 && lines.slice(option.line, option.line + option.span).join('').includes(`(${option.key.toUpperCase()})`);
    return squeeze(row).includes(start);
  });
}

// The screen with everything that only says where the highlight is taken out: the pointer in
// front of an answer, and what has been typed after Aider's colon. Two screens that differ in
// nothing else are the same question; this is what an answer is bound to.
function settled(dialog, lines) {
  const out = [...lines];
  for (const option of dialog.options) {
    if (dialog.kind === 'numbered' || dialog.kind === 'list') out[option.line] = out[option.line].replace(/^((?:\s*[│┃║])*\s*)[❯›●>](?= )/, '$1 ');
  }
  if (dialog.kind === 'line' && dialog.typed) {
    const at = dialog.options[0].line + dialog.options[0].span - 1;
    out[at] = out[at].slice(0, out[at].length - dialog.typed.length);
  }
  return out.map((line) => line.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
}

// Read a screen. `screen` may carry the terminal's styling; `hint` is the tool Herdr names.
// Gives back the question, its answers and `signature`, or `unread` with the reason.
export function readDialog(screen, { hint = null } = {}) {
  const lines = linesOf(screen);
  const ansi = /\x1b\[/.test(String(screen)) ? String(screen) : null;
  const sign = (text) => createHash('sha256').update(text).digest('hex');
  const claims = [];
  for (const reader of READERS) {
    let got = null;
    try {
      got = reader.read(lines, { ansi });
    } catch {
      got = { unread: `the ${reader.name} reader failed on this screen` };
    }
    if (got) claims.push({ reader, got });
  }
  const reads = claims.filter((claim) => !claim.got.unread);
  const fail = (why, tool) => ({ ...unread(lines, why, tool), hint: toolOf(hint), signature: sign(lines.join('\n').replace(/\s+$/, '')) });
  if (reads.length > 1) return fail('two tools’ readers both claim this screen');
  if (!reads.length) {
    return claims.length ? fail(claims[0].got.unread, claims.length === 1 ? claims[0].reader.id : null) : fail('no question this page knows how to read is at the foot of the screen');
  }
  const { reader, got } = reads[0];
  const dialog = {
    tool: reader.id,
    toolName: reader.name,
    kind: got.kind,
    question: got.question,
    wants: got.wants ?? '',
    options: got.options.map((option) => ({ ...option, label: option.label.slice(0, 200), detail: (option.detail ?? '').slice(0, 600) })),
    ...(got.kind === 'line' && { typed: got.typed }),
    choices: [],
    context: [],
    tail: foot(lines),
    unread: '',
    hint: toolOf(hint),
  };
  if (!dialog.question) return fail('the question itself could not be found above its answers', reader.id);
  if (!proven(dialog, lines)) return fail('the reading did not check out against the screen', reader.id);
  return { ...dialog, signature: sign(settled(dialog, lines)) };
}

// What the page is given: the reading without the bookkeeping that only the bridge uses.
export function shown(dialog) {
  const { signature, hint, ...rest } = dialog;
  return { ...rest, options: dialog.options.map(({ line, span, at, word, ...option }) => option) };
}

export { plain };
