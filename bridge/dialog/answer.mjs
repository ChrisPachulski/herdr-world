// Giving an answer. The owner picked an answer on a question the page showed them; this turns
// that into keys so that the pick cannot end up as a different answer.
//
// Herdr has no "send this key only if the question is still the same", so a look always comes
// before a key and the pane can change in between. What can be done about it is to make every
// key but the last harmless wherever it lands, and to choose the last for what it does when it
// loses. By kind of question:
//
//   - Numbered answers (Claude Code, Codex, Gemini). The highlight is walked to the answer with
//     the arrow keys, one key a call, and the screen is read back after each, so the tool itself
//     shows its highlight on the row the reader took the label from. Then the answer's own
//     number goes, alone. It is never sent blind: by then the reader has proved it stands beside
//     that label and the tool has shown its highlight there. It is the number and not Enter
//     because of what each does when it loses (sim.mjs measures this): if another hand moves
//     the highlight in the last moment, Enter takes the wrong answer of the right question and
//     the number still takes the right one; on a new question Enter takes its first answer,
//     which approves, whatever the owner picked, and the number takes the answer in the same
//     place; in the reply box Enter can send a half-written reply and a number only leaves a
//     character there.
//     Not every numbered list answers to its numbers (on Codex's trust list "1" only moves the
//     highlight). If the question still stands, one more move proves the number went through
//     and did nothing (a tool takes its keys in order), and only then is Enter used.
//   - Answers with no number (Claude Code's trust question), or numbered 10 and up: the moves
//     that take the highlight from where a fresh look shows it straight to the answer, and
//     Enter, in one call. Herdr writes a call's keys in one piece and the tools take them in
//     order (recorded on Claude Code, Codex and Gemini), so none of our own keys can still be
//     on its way when Enter lands. Going straight there never passes an end of the list, so it
//     does not matter whether this list goes round.
//   - An answer the tool itself marks "(esc)", and OpenCode's Reject: Esc, with no walk. Esc
//     refuses or cancels in all five tools; it approves nothing anywhere.
//   - OpenCode shows what an answer covers only while it is highlighted. So a pick that is not
//     highlighted yet only moves the highlight there; the page then shows the question as it
//     reads now and the owner picks again to send Enter.
//   - Aider reads a line: the answer's first letter is typed (no Enter), read back, and then the
//     rest of the word and Enter go in one call. On a new question with nothing typed, the rest
//     of a word alone ("es", "o") is not an answer: Aider says so and asks again (recorded).
//
// What is left, and cannot be closed with keys: a question that is answered somewhere else and
// replaced by another in the moment between the last look and the answering key gets that
// key. sim.mjs counts exactly that. Only the tool itself can tie an answer to one question.
import { TOOLS } from './index.mjs';

const pointer = (dialog) => dialog.options.findIndex((option) => option.on);

// Whether `now` is the question the owner saw: the same screen but for where the highlight is.
export const same = (seen, now) => !!now && !now.unread && now.signature === seen.signature;

// io.look()   a fresh read of the pane: the dialog as readDialog gives it, or null when the
//             agent is no longer waiting at the same question number.
// io.send(k)  one Herdr send-keys call with these keys. Herdr writes a call's keys in one piece.
// io.wait(ms) a pause, for the tool to draw.
// Gives back { sent, calls: [[keys], ...], why } where `why` says what stopped it.
export async function deliver(seen, index, io, { settle = 150, patience = 2 } = {}) {
  const calls = [];
  const send = async (keys) => {
    calls.push(keys);
    await io.send(keys);
  };
  const stop = (why) => ({ sent: false, calls, why });
  let now = await io.look();
  if (!same(seen, now)) return stop('changed');
  const target = now.options[index];
  if (!target || seen.options[index]?.label !== target.label) return stop('changed');

  if (target.esc) {
    await send(['esc']);
    return { sent: true, calls, how: 'esc' };
  }

  if (now.kind === 'line') {
    // Aider. Bring what is typed to exactly the answer's first letter.
    const word = target.word;
    for (let n = 0; now.typed !== word[0]; n += 1) {
      if (n > 12) return stop('stuck');
      const before = now.typed;
      await send([before === '' ? word[0] : 'backspace']);
      for (let tries = 0; ; tries += 1) {
        await io.wait(settle);
        now = await io.look();
        if (!same(seen, now)) return stop('changed');
        if (now.typed !== before) break;
        if (tries >= patience) return stop('stuck');
      }
      if (before === '' ? now.typed !== word[0] : now.typed !== before.slice(0, -1)) return stop('stuck');
    }
    await send([...word.slice(1), 'enter']);
    return { sent: true, calls, how: 'word' };
  }

  // A list. Walk the highlight to the answer, reading back after every key.
  const { moves, accept } = TOOLS[now.tool].facts;
  const walk = async () => {
    for (let n = 0; pointer(now) !== index; n += 1) {
      if (n >= now.options.length * 2) return stop('stuck');
      const before = pointer(now);
      await send([before < index ? moves.down : moves.up]);
      for (let tries = 0; ; tries += 1) {
        await io.wait(settle);
        now = await io.look();
        if (!same(seen, now)) return stop('changed');
        if (pointer(now) !== before) break;
        if (tries >= patience) return stop('stuck');
      }
    }
    return null;
  };
  // Enter takes whatever is highlighted when the tool gets to it, so the moves that put the
  // highlight on the answer go in the same call, counted from the look just taken.
  const enter = async () => {
    const at = pointer(now);
    await send([...Array(Math.abs(index - at)).fill(index > at ? moves.down : moves.up), accept]);
    return { sent: true, calls, how: 'enter' };
  };
  if (TOOLS[now.tool].facts.unfolds && pointer(now) !== index) {
    const at = pointer(now);
    await send(Array(Math.abs(index - at)).fill(index > at ? moves.down : moves.up));
    return stop('moved');
  }
  if (now.kind !== 'numbered' || !/^[1-9]$/.test(target.key)) return enter();
  const halted = await walk();
  if (halted) return halted;
  await send([target.key]);
  // Not every numbered list answers to its numbers: on Codex's trust list "1" only moves the
  // highlight. So look again. A question that is gone, or another one, means it was taken.
  for (const pause of [settle, settle * 4]) {
    await io.wait(pause);
    now = await io.look();
    if (!same(seen, now)) return { sent: true, calls, how: 'number' };
  }
  // Still the same question. Enter may only follow once the number is known to have gone
  // through and done nothing, or it could land on whatever the number brings up. A tool takes
  // its keys in the order they came, so one more move settles it: if the highlight moves and
  // the question is still here, the number came first and was not an answer.
  const at = pointer(now);
  await send([at < now.options.length - 1 ? moves.down : moves.up]);
  for (let tries = 0; ; tries += 1) {
    await io.wait(settle);
    now = await io.look();
    if (!same(seen, now)) return { sent: true, calls, how: 'number' };
    if (pointer(now) !== at) break;
    // No move either: the tool is not taking keys just now. The number is in and may yet answer.
    if (tries >= patience) return { sent: true, calls, how: 'number', unsure: true };
  }
  // The number did nothing here. Before Enter, the highlight must be seen at rest: the same in
  // two looks a pause apart, so that the move just made is not still on its way.
  for (let tries = 0, last = -1; ; tries += 1) {
    await io.wait(settle * 2);
    now = await io.look();
    if (!same(seen, now)) return stop('changed');
    if (pointer(now) === last) break;
    last = pointer(now);
    if (tries > patience + 1) return stop('stuck');
  }
  return enter();
}

// The keys the page may send, one at a time, to a question it could not read: the owner reads
// the raw foot of the screen and moves or accepts there. No number and no letter: on a screen
// nobody has read, those are a guess.
export const RAW_KEYS = new Set(['up', 'down', 'left', 'right', 'tab', 'enter', 'esc']);

// One bare key, sent only if a fresh read shows the very same screen.
export async function deliverKey(seen, key, io) {
  const now = await io.look();
  if (!now || now.signature !== seen.signature) return { sent: false, calls: [], why: 'changed' };
  await io.send([key]);
  return { sent: true, calls: [[key]], how: 'key' };
}
