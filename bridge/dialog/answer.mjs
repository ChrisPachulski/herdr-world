// Giving an answer. The owner picked an answer on a question the page showed them; this turns
// that into keys so that the pick cannot end up as a different answer.
//
// Herdr has no "send this key only if the question is still the same", so a check always comes
// before a send and the pane can change in between. The way out is to make every key but the
// last one harmless wherever it lands, and to pick the last one for what it does when it loses:
//
//   - A numbered or plain list (Claude Code, Codex, Gemini): the highlight is walked to the
//     answer with the arrow keys, one key a call, and the screen is read back after each. Only
//     when a fresh read shows the same question with the highlight on the owner's answer is Enter
//     sent, alone. A number key is never sent: it would act on whatever question is there, read
//     or not. Whether Up goes round at the top differs from list to list, so the walk counts on
//     nothing and goes by what it reads.
//   - An answer the tool itself marks "(esc)", and OpenCode's Reject: Esc, with no walk. Esc
//     refuses or cancels in all five tools; it approves nothing anywhere.
//   - Aider reads a line: the answer's first letter is typed (no Enter), read back, and then the
//     rest of the word and Enter go in one call. On a new question with nothing typed, the rest
//     of a word alone ("es", "o") is not an answer: Aider says so and asks again (recorded).
//   - OpenCode: Left and Right walk its answers, read back by their colour, then Enter.
//
// What is left, and cannot be closed from here: a list question that is answered somewhere
// else and replaced by another in the moment between the last read and Enter gets that Enter,
// which takes whatever the new question highlights. sim.mjs counts exactly that.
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
  const moves = TOOLS[now.tool].facts.moves;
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
  await send([TOOLS[now.tool].facts.accept]);
  return { sent: true, calls, how: 'enter' };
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
