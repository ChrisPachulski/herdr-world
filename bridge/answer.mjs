// Sends an answer so that a lost race is harmless.
//
// Herdr has no "press this only if the screen is still that one", so between the bridge's last look
// at a question and the key's arrival the question can change under it: someone answers it at the
// terminal, and the next one is up. A number that lands on the wrong question answers it. So a
// number is never sent to a tool whose lists are known. Its pointer is moved instead, which answers
// nothing, the screen is read again, and only then does one write of a few keys take the answer.
// Those keys give the owner's answer only from where the pointer was just put, and a question that
// has just come up has its pointer on its first answer. There the same keys end on its last one:
// "No" for a permission, the empty text field for a question. In an input box, where the dialog is
// gone, they send nothing. Every line of that was tried on the real tools (see HOW).
//
// Left open for Grok: one of 300,000 simulated timings approved an unseen card. Grok was held up for
// seconds while its card was replaced twice, the first time by the very same one.
//
// What this cannot do is take a key back: a question that changed in that instant may be refused
// though nobody refused it. It is never approved, and never answered with another question's answer.

import { drawn } from './reader.mjs';

const FAR = 60;                                     // more moves than any list has rows: something else is on the screen
const LOOKS = 24;                                   // times the screen is read for a pointer that was moved
const PAUSE = 60;                                   // ms before each of them: the tool has to draw it first
const OWED = 30000;                                 // ms a move that was never seen to happen may still be waiting
const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// How each tool takes an answer from the row `row` of `last`: where the pointer has to stand first,
// and the keys that then take the row. `marks` is true where rows are ticked and not taken.
//   Claude Code 2.1.352 to 2.1.355: Up from the first row goes to the last; Down on the last stays.
//   Up, Down, Enter therefore takes the row the pointer is on, but from the first row it ends on the
//   last; in the input box Up fetches the last prompt and Down puts it back, so Enter sends nothing.
//   The first row is taken from the second with Up, Enter; in the input box Enter comes before the
//   fetched prompt is there, since Herdr writes one send's keys as one, and sends nothing.
//   Codex CLI 0.177.1 and 0.179.0: both ends go round, so a row is taken from the one below it, or
//   the last from the first. A space does nothing in a list; four of them before Enter make the
//   input box take the Enter for part of a paste, which starts a new line and sends nothing. The
//   lists it opens on, before there is a conversation, are another kind (`notice`): there the
//   pointer goes to the row and Enter takes it. A list that may have answers its pane does not show
//   has no known last row (count null), and its last one in sight is then not taken: the row below
//   it is never seen.
//   Grok 1.0.122: both ends stay, and the last row turns every later question off, so the keys must
//   not end there. A space does nothing on any row but the refusal, which it opens for writing; from
//   then on Up, Down and Space are kept inside and Enter refuses. A card that has just come up has
//   its pointer on the plain yes, or above it on the "always" answer last given, so four times Down
//   and Space are caught by its refusal. From the refusal itself, or under it, they go to the last
//   row instead, and Up counts back from there to the answer. The refusal is taken from the yes
//   above it, and with the same keys is refused from any row. Only the first card after Grok starts can
//   have its pointer on the refusal (a setting of its own), and a card that comes after another is not
//   the first. In the input box they send nothing. Tab is never used: there it takes up the prompt
//   Grok suggests. A question of the agent's own that came up instead would be given an answer, as
//   it has no refusal; that takes the card being answered elsewhere and the next call being asked at once.
export const HOW = {
  claude(row, last, marks) {
    const take = marks ? 'space' : 'enter';
    return row === 1 ? { from: Math.min(2, last), keys: last > 1 ? ['up', take] : [take] } : { from: row, keys: ['up', 'down', take] };
  },
  codex(row, last, marks, kind) {
    if (kind === 'notice') return { from: row, keys: ['enter'] };
    return { from: row === last ? 1 : row + 1, keys: ['up', 'space', 'space', 'space', 'space', 'enter'] };
  },
  grok(row, last, marks, kind, refusal) {
    const trap = Array(4).fill(['down', 'space']).flat();
    return { from: row === refusal ? refusal - 1 : refusal, keys: [...trap, ...Array(last - row).fill('up'), 'enter'] };
  },
};

// The keys that stop a turn at work, or null when `screen` does not show one. Esc does it in every
// tool but Grok (1.0.122), where only Ctrl C does; there a second one with nothing running quits
// Grok, so it is only sent while the line over the input box still has its [stop].
export function stopKeys(tool, screen = '') {
  if (tool !== 'grok') return ['esc'];
  return drawn(screen).lines.some(({ text }) => /^ {2,5}[\u2800-\u28ff◆◇◈] .*\[stop\]$/.test(text)) ? ['ctrl+c'] : null;
}

// Whether `now` is still the question `then` was, wherever its pointer is and however far its list
// has scrolled: the same words above the answers, and the same words on every answer both show.
export function same(then, now) {
  if (then.sure !== now.sure || then.kind !== now.kind || then.seal !== now.seal || then.count !== now.count) return false;
  if ((then.typing === undefined) !== (now.typing === undefined)) return false;
  if (!now.sure) return true;
  if (JSON.stringify(then.choices.map((row) => row.label)) !== JSON.stringify(now.choices.map((row) => row.label))) return false;
  const were = new Map(then.options.map((option) => [option.key, JSON.stringify(option)]));
  return now.options.every((option) => !were.has(option.key) || were.get(option.key) === JSON.stringify(option));
}

// Where a dialog's pointer stands and how many rows it goes over. The row that sends a ticked list
// is the one after its last answer; a list without numbers is counted from its top.
function rowsOf(dialog) {
  if (dialog.choices.length) return { at: dialog.choices.findIndex((row) => row.on) + 1, last: dialog.choices.length };
  const last = (dialog.count === null ? FAR : dialog.count ?? 0) + (dialog.sends ? 1 : 0);   // null: more answers than the pane shows, nobody knows how many
  return { at: dialog.pointer === 'sends' ? last : dialog.pointer ?? 0, last };
}

// What pressing `key` means on `dialog`: { press } for keys that answer nothing or only refuse and
// are sent as they are, { row } for an answer, { row, stop } for one that is a text field and is only
// gone to, or null when the key answers nothing there.
export function meaning(dialog, key, tool) {
  if (!dialog.sure) return { press: [key] };        // the owner reads the screen itself, and presses what it says
  // Grok's Esc leaves a card unanswered with its keyboard elsewhere; it is only the way out of a reply being written.
  if (tool === 'grok' && key === 'esc' && dialog.typing === undefined) return null;
  if (['up', 'down', 'left', 'right', 'esc'].includes(key)) return { press: [key] };
  const option = dialog.options.find((entry) => entry.key === key);
  const { at, last } = rowsOf(dialog);
  if (key === 'enter') {
    if (dialog.sends) return { row: last };
    if (dialog.choices.length) return { row: at };
    return dialog.typing === undefined ? null : { press: ['enter'] };
  }
  if (!option) return null;
  const row = option.row ?? Number(key);
  const field = tool === 'claude' && row === dialog.count && (!!dialog.sends || (dialog.kind === 'ask' && !/^Submit answers/.test(dialog.options[0]?.label)) || dialog.kind === 'plan');
  return { row, ...(field && { stop: true }), ...(dialog.sends && { marks: true }) };
}

// Answer the question `seen` with `key`. `look` reads the pane's dialog now, and `press` sends keys
// to it in one write. Resolves to { sent: true }, { changed: true } when the question is no longer
// the one that was seen, { none: true } when the key answers nothing on it, or { stuck: true } when
// its pointer was not seen to go where it was sent; nothing is answered in the last three.
//
// A tool that is held up takes its keys late, all of them, in order. So the pointer is moved once
// and never again until that move has been seen: a second try on top of a late first one would end
// on another row. `owed` is an object the caller keeps for the pane, where a move not yet seen is
// noted for the next call.
export async function answer({ tool, seen, key, look, press, owed = {}, wait = rest, clock = Date.now }) {
  const what = meaning(seen, key, tool);
  if (!what) return { none: true };
  // Moving onto a text field and off it changes whether the dialog is one that is typed into.
  const still = (now) => now && same({ ...seen, typing: now.typing, options: now.typing === undefined ? seen.options : [] }, now);
  let now = await look();
  if (!now || !same(seen, now)) return { changed: true };
  const waiting = () => owed.seal === now.seal && owed.at === rowsOf(now).at && clock() < owed.until;
  if (what.press) {
    if (key === 'up' || key === 'down') {
      if (waiting()) return { stuck: true };
      const { at, last } = rowsOf(now);
      if (at && last > 1 && !(key === 'down' && at === last)) Object.assign(owed, { seal: now.seal, at, until: clock() + OWED });
    }
    await press(what.press);
    return { sent: true };
  }
  if (!Object.hasOwn(HOW, tool)) return { none: true };
  const { last } = rowsOf(now);
  const { from, keys } = what.stop ? { from: what.row, keys: null } : HOW[tool](what.row, last, what.marks, now.kind, now.refusal);
  const { at } = rowsOf(now);
  if (!at || Math.abs(from - at) > FAR || waiting()) return { stuck: true };
  if (at !== from) {
    Object.assign(owed, { seal: now.seal, at, until: clock() + OWED });
    await press(Array(Math.abs(from - at)).fill(from > at ? 'down' : 'up'));
    for (let looks = 0; rowsOf(now).at !== from; looks += 1) {
      if (looks === LOOKS) return { stuck: true };
      await wait(PAUSE);
      now = await look();
      if (!still(now)) return { changed: true };
    }
  }
  owed.until = 0;
  if (keys) await press(keys);
  return { sent: true };
}
