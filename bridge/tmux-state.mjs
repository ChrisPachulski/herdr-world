// What a coding agent is doing, told from its terminal alone, for a multiplexer that does not
// say (bridge/herdr-tmux.mjs). Two parts, neither of which touches a terminal:
//
//   readScreen({ kind, screen, title })   what one screen shows
//   advance(before, seen, now, watched)   what that means after what was seen last time
//
// The rule is to say nothing that is not on the screen. A question comes first: while one is up
// the agent is never working, whatever its title or its spinner says. An agent is idle only
// when its input box can be seen with nothing going on over it. Anything else, a screen of
// another program or an agent whose layout is not known here, is unknown, and the page shows it
// as unsure.
//
// A reader of questions made elsewhere can stand in for one here: READERS holds one function
// for each kind of agent, given the screen's lines with the empty ones left out, the title, and
// which of those lines had no empty one over it.
import { createHash } from 'node:crypto';

const RULE = /^\s?[─━]{8,}/;                         // a full rule: the input box's edges, a dialog's top
const POINTED = /^\s*[\u276f›]\s+\S/;                // the row the pointer is on
const NUMBERED = /^\s*(?:[\u276f›>]\s*)?\d\.\s+\S/;  // an answer pressed by its number
const FOOT = /\b(?:esc(?:ape)?|enter|return|tab|space) to\b|↑\/↓/i;  // what a dialog's last line says of its keys
const TURNING = /^[◐◓◑◒\u2801-\u28ff]/;              // a title that turns while its agent works
const STOPPABLE = /\besc to interrupt\b/i;
const digest = (text) => createHash('sha1').update(text.replace(/\s+/g, '')).digest('hex').slice(0, 12);

// Seconds in "1h 2m 5s", "52m 23s" or "7s"; null when the time shown has no seconds in it.
export function seconds(text) {
  const hit = String(text ?? '').match(/(?:(\d+)h\s*)?(?:(\d+)m\s*)?(\d+)s\b/);
  return hit ? Number(hit[1] ?? 0) * 3600 + Number(hit[2] ?? 0) * 60 + Number(hit[3]) : null;
}

// The dialog at the foot of a screen, or null. It is at the foot when its answers, or the line
// saying which keys it takes, are among the last lines and no input box is drawn under them:
// an agent may well end a message with "1. Yes" and "2. No", but its box is under that.
function dialog(lines) {
  let foot = -1;
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 6); i -= 1) if (FOOT.test(lines[i]) && !STOPPABLE.test(lines[i])) { foot = i; break; }
  const from = Math.max(0, lines.length - 40);
  let first = -1;
  let last = -1;
  let pointed = -1;
  for (let i = from; i < lines.length; i += 1) {
    if (RULE.test(lines[i])) first = last = pointed = -1;
    if (NUMBERED.test(lines[i])) { if (first < 0) first = i; last = i; }
    if (POINTED.test(lines[i])) pointed = i;
  }
  const numbered = last >= 0 && pointed >= first && lines.length - 1 - last <= 12;
  if (!(foot >= 0 && pointed >= 0) && !numbered) return null;
  // Its top is the rule over it, or the last line of the conversation, whichever is nearer.
  let top = first >= 0 ? first : pointed;
  while (top > 0 && !RULE.test(lines[top - 1]) && !/^\s{0,4}[›•▸\u2714\u2717⏺●⎿]/.test(lines[top - 1])) top -= 1;
  // Where the pointer stands, what is ticked and the line of keys change without the question
  // changing.
  const text = lines.slice(top).filter((line) => !FOOT.test(line)).map((line) => line.replace(/^(\s*)[\u276f›>]\s/, '$1').replace(/\[[ \u2714\u2713xX]\]|[\u2714\u2713]/g, '')).join('\n');
  return { state: 'blocked', ask: digest(text) };
}

const nothing = { state: 'unknown' };

// Whether a list hangs over the input box whose top edge is at row top: the commands, files or
// agents offered as somebody types. It stands where the spinner and the last turn's closing line
// would be, so neither work nor its end can be seen. An empty row is over the box otherwise;
// close[i] says that line i had none over it. row is what a row of the list looks like.
function covered(lines, top, close, row) {
  for (let i = top - 1; i >= 0 && close[i + 1]; i -= 1) if (row.test(lines[i])) return true;
  return false;
}

function claude(lines, title, close) {
  // The input box: two rules, the line under the first starting with the prompt's own mark.
  let bottom = lines.length - 1;
  while (bottom >= 0 && !RULE.test(lines[bottom])) bottom -= 1;
  let top = bottom - 1;
  while (top >= 0 && bottom - top < 40 && !RULE.test(lines[top])) top -= 1;
  const box = top >= 0 && RULE.test(lines[top]) && /^[\u276f>!#&]/.test(lines[top + 1] ?? '') && bottom > top + 1;
  if (!box) return dialog(lines) ?? nothing;
  // Under the box stand its status rows. Answers there are a menu's, opened under the box.
  const under = lines.slice(bottom + 1);
  const menu = under.some((line) => POINTED.test(line)) && dialog(under);
  if (menu) return menu;
  // Above it, the newest of a spinner's line, still going, and a finished turn's last line.
  let turn = null;
  let ended = '';
  for (let i = top - 1; i >= 0 && !turn && !ended; i -= 1) {
    if (/^[·\u2722\u2733\u2736\u273b\u273d*]\s+\S.*…/.test(lines[i])) turn = { state: 'working', turn: seconds(lines[i].slice(lines[i].indexOf('…')) + (lines[i + 1]?.startsWith('  ') && !lines[i].includes(')') ? lines[i + 1] : '')) };
    else ended = lines[i].match(/^[\u2722\u2733\u2736\u273b\u273d*]\s+(\S+ for [\dhms ]+(?:· done [\d:]+(?: [AP]M)?)?)/)?.[1] ?? '';
  }
  if (turn) return turn;
  if (under.some((line) => STOPPABLE.test(line)) || TURNING.test(title)) return { state: 'working', turn: null };
  if (covered(lines, top, close, /^ {2,4}[^\s⎿]/)) return nothing;
  return { state: 'idle', ended: ended && digest(ended) };
}

function codex(lines, title, close) {
  const asked = /^\[ . \] Action Required/.test(title);
  const found = dialog(lines);
  let prompt = lines.length - 1;
  while (prompt >= 0 && !/^›(?:\s|$)/.test(lines[prompt])) prompt -= 1;
  const under = lines.slice(prompt + 1);
  // Its input box starts with the mark at the edge and has only itself, a rule and a status
  // row or two under it. A message of the owner's, higher up, starts with the same mark.
  const framed = RULE.test(lines[prompt - 1] ?? '') && under.some((line) => RULE.test(line));
  const box = prompt >= 0 && (framed || !NUMBERED.test(lines[prompt])) && !under.some((line) => /^[•▸\u2714\u2717■\u26a0]/.test(line)) && (RULE.test(lines[prompt - 1] ?? '') || under.length <= 8);
  if (found && !(box && !asked)) return found;
  if (asked) return { state: 'blocked', ask: digest(lines.slice(-20).join('\n')) };
  if (!box) return nothing;
  let ended = '';
  for (let i = prompt - 1; i >= 0; i -= 1) {
    if (/^\s*[•◦]\s+\S.*\(.*esc to interrupt/i.test(lines[i])) return { state: 'working', turn: seconds(lines[i]) };
    ended = lines[i].match(/^\s*(?:[▸─]\s*)?(Worked for [\dhms ]+(?:• [\d:]+(?: [AP]M)?)?)/)?.[1] ?? '';
    if (ended) break;
  }
  if (under.some((line) => STOPPABLE.test(line)) || TURNING.test(title)) return { state: 'working', turn: null };
  if (RULE.test(lines[prompt - 1] ?? '') && covered(lines, prompt - 1, close, /^(?: {2}|› )\S/)) return nothing;
  return { state: 'idle', ended: ended && digest(ended) };
}

export const READERS = { claude, codex };

// Claude Code's screen with the blink taken out of it. The mark of a tool at work goes on and off
// about twice a second, also over a question, and the bridge takes a screen that differs in
// anything for another question. A tool's first line stands over its output (⎿); its mark is on.
export function steady(lines) {
  const out = [...lines];
  out.forEach((line, i) => {
    if (!/^\s{2}⎿/.test(line)) return;
    let head = i - 1;
    while (head > 0 && /^\s{3,}\S/.test(out[head])) head -= 1;
    if (/^ {2}[^\s⎿]/.test(out[head] ?? '') && !out[head - 1]?.trim()) out[head] = `⏺ ${out[head].slice(2)}`;
  });
  return out;
}

// What one screen shows: { state, ask, turn, ended }. state is 'blocked', 'working', 'idle' or
// 'unknown'; ask stands for the question that is up, the same for the same question wherever
// the pointer is; turn is how many seconds the turn has run, when the screen says; ended stands
// for the last finished turn's closing line, when it can be seen.
export function readScreen({ kind, screen, title = '' }) {
  const rows = String(screen ?? '').split('\n').map((line) => line.replace(/\u00a0/g, ' ').trimEnd());
  const lines = rows.filter(Boolean);
  const close = rows.flatMap((row, i) => (row ? [!!rows[i - 1]] : []));
  const read = READERS[kind] ?? ((all) => dialog(all) ?? nothing);
  return { ask: '', turn: null, ended: '', ...(lines.length ? read(lines, title, close) : nothing) };
}

// The memory of one pane: { seq, state, ask, start, ended, busy, fresh }. A look moves seq on
// when the state is another one, and also when the state's name is the same but what it stands
// for is not: another question, a turn begun after the last one seen, a turn finished between
// two looks. seq is the time of the look that saw the change, in ms, and never goes back, so
// it says which session moved last and a number once given never stands for something else.
//
// before: the memory, or null on the first look. now: ms on the observer's clock. at: the span,
// in seconds on the terminal's own clock, in which the screen was read. watched: someone has
// the pane in front of them.
const SLACK = 8;                                    // seconds a screen's count of its turn may lag on a loaded machine
export function advance(before, seen, now, watched, at = [now / 1000, now / 1000]) {
  const start = seen.state === 'working' && seen.turn !== null ? Math.round(at[1] - seen.turn) : null;
  const next = { seq: now, state: seen.state, ask: seen.ask, start, ended: seen.ended, busy: seen.state === 'working' || seen.state === 'blocked', fresh: false };
  if (!before) return next;
  // Between two known states an unknown one keeps what was going on, so an agent that finished
  // behind a screen that could not be read is still told as finished.
  if (seen.state === 'unknown') next.busy = before.busy;
  if (!next.ended) next.ended = before.ended;
  const laterTurn = before.start !== null && start !== null && at[0] - seen.turn > before.start + SLACK;
  const unseenTurn = seen.state === 'idle' && !!seen.ended && !!before.ended && seen.ended !== before.ended;
  const moved = before.state !== seen.state || (seen.state === 'blocked' && before.ask !== seen.ask) || laterTurn || unseenTurn;
  if (!moved) return { ...before, start: before.start ?? start, ended: next.ended, fresh: before.fresh && !watched };
  next.seq = Math.max(now, before.seq + 1);
  next.fresh = seen.state === 'idle' && !watched && (before.busy || unseenTurn);
  return next;
}

// The state in Herdr's words. A turn that finished with nobody at the pane is done until
// somebody has it in front of them.
export function statusOf(memory) {
  return memory.state === 'idle' && memory.fresh ? 'done' : memory.state;
}

// The memory as one word, plain enough to stand in any shell and any tmux format.
export function pack({ seq, state, ask, start, ended, busy, fresh }) {
  return ['1', seq, state, ask || '-', start ?? '-', ended || '-', busy ? 'b' : '-', fresh ? 'f' : '-'].join('.');
}

export function unpack(word) {
  const [version, seq, state, ask, start, ended, busy, fresh] = String(word ?? '').split('.');
  if (version !== '1' || !/^\d+$/.test(seq) || !['working', 'blocked', 'idle', 'unknown'].includes(state) || fresh === undefined) return null;
  return { seq: Number(seq), state, ask: ask === '-' ? '' : ask, start: start === '-' ? null : Number(start), ended: ended === '-' ? '' : ended, busy: busy === 'b', fresh: fresh === 'f' };
}
