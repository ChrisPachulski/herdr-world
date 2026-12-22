// The sender, step by step, against a small stand-in pane drawn as each tool draws itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readDialog } from './index.mjs';
import { RAW_KEYS, deliver, deliverKey } from './answer.mjs';
import { ASKS, draw } from './sim.mjs';

// A pane: `live` is what the simulator's drawing takes; `keys` says what each key does to it.
function pane(tool, ask, keys) {
  const live = { mode: 'ask', id: 1, ask, at: tool === 'aider' ? -1 : 0, typed: '', said: [], box: '', gone: false };
  const calls = [];
  const io = {
    look: async () => (live.gone ? null : readDialog(draw(tool, live))),
    send: async (batch) => {
      calls.push(batch);
      for (const key of batch) keys(key, live);
    },
    wait: async () => {},
  };
  return { live, calls, io, seen: readDialog(draw(tool, live)) };
}
// A list that goes round, takes its numbers, Enter and Esc.
const list = (count, { numbers = true } = {}) => (key, live) => {
  if (key === 'down' || key === 'right') live.at = (live.at + 1) % count;
  else if (key === 'up' || key === 'left') live.at = (live.at + count - 1) % count;
  else if (key === 'enter' || key === 'esc' || numbers && /^\d$/.test(key)) live.gone = true;
};
const claude = ASKS.claude[3];                // plan approval: three numbered answers, none marked (esc)
const trust = ASKS.claude.find((ask) => ask.plain);

test('a numbered answer: one move a call, the screen read back after each, then its number', async () => {
  const { seen, io, calls } = pane('claude', claude, list(3));
  const out = await deliver(seen, 2, io);
  assert.deepEqual([out.sent, out.how, calls], [true, 'number', [['down'], ['down'], ['3']]]);
});

test('the highlighted answer needs no move', async () => {
  const { seen, io, calls } = pane('claude', claude, list(3));
  assert.deepEqual([(await deliver(seen, 0, io)).how, calls], ['number', [['1']]]);
});

test('an answer marked (esc) is Esc and nothing else', async () => {
  const { seen, io, calls } = pane('claude', ASKS.claude[0], list(3));
  assert.equal(seen.options[2].esc, true);
  assert.deepEqual([(await deliver(seen, 2, io)).how, calls], ['esc', [['esc']]]);
});

test('a question that is not the one the owner saw gets no key at all', async () => {
  const first = pane('claude', claude, list(3));
  const other = pane('claude', ASKS.claude[0], list(3));
  const out = await deliver(first.seen, 0, other.io);
  assert.deepEqual([out.sent, out.why, other.calls], [false, 'changed', []]);
  const gone = pane('claude', claude, list(3));
  gone.live.gone = true;
  assert.deepEqual([(await deliver(gone.seen, 0, gone.io)).why, gone.calls], ['changed', []]);
});

test('a question replaced while the highlight is walked gets the moves and no answering key', async () => {
  const { seen, io, calls, live } = pane('claude', claude, (key, state) => {
    list(3)(key, state);
    if (key === 'down') state.ask = ASKS.claude[0];        // another question is there after the first move
  });
  const out = await deliver(seen, 2, io);
  assert.deepEqual([out.sent, out.why, calls], [false, 'changed', [['down']]]);
  assert.equal(live.gone, false);
});

test('a highlight that does not move stops the walk', async () => {
  const { seen, io, calls } = pane('claude', claude, () => {});
  const out = await deliver(seen, 1, io);
  assert.deepEqual([out.sent, out.why, calls], [false, 'stuck', [['down']]]);
});

test('a list that does not answer to its numbers: a move proves the number went through, then the moves back and Enter in one call', async () => {
  const { seen, io, calls, live } = pane('claude', claude, list(3, { numbers: false }));
  const out = await deliver(seen, 0, io);
  assert.deepEqual([out.sent, out.how, calls], [true, 'enter', [['1'], ['down'], ['up', 'enter']]]);
  assert.equal(live.gone, true);
});

test('a tool that takes no keys at all after the number gets no Enter', async () => {
  const { seen, io, calls } = pane('claude', claude, () => {});
  const out = await deliver(seen, 0, io);
  assert.deepEqual([out.sent, out.how, out.unsure, calls], [true, 'number', true, [['1'], ['down']]]);
});

test('a list with no numbers: the moves from where it stands and Enter, in one call', async () => {
  const { seen, io, calls } = pane('claude', trust, list(2));
  assert.equal(seen.kind, 'list');
  assert.deepEqual([(await deliver(seen, 1, io)).how, calls], ['enter', [['down', 'enter']]]);
});

test('OpenCode: a pick that is not highlighted only moves there, so the owner reads what it covers; then Enter', async () => {
  const { seen, io, calls, live } = pane('opencode', ASKS.opencode[0], list(3));
  const moved = await deliver(seen, 1, io);
  assert.deepEqual([moved.sent, moved.why, calls], [false, 'moved', [['right']]]);
  assert.equal(live.at, 1);
  const now = readDialog(draw('opencode', live));
  assert.deepEqual([(await deliver(now, 1, io)).how, calls.at(-1)], ['enter', ['enter']]);
  const reject = pane('opencode', ASKS.opencode[0], list(3));
  assert.deepEqual([(await deliver(reject.seen, 2, reject.io)).how, reject.calls], ['esc', [['esc']]]);
});

const typing = (key, live) => {
  if (key === 'enter') live.gone = true;
  else if (key === 'backspace') live.typed = live.typed.slice(0, -1);
  else live.typed += key;
};

test('Aider: the first letter, read back, then the rest of the word and Enter in one call', async () => {
  const yes = pane('aider', ASKS.aider[0], typing);
  assert.deepEqual([(await deliver(yes.seen, 0, yes.io)).how, yes.calls], ['word', [['y'], ['e', 's', 'enter']]]);
  const no = pane('aider', ASKS.aider[0], typing);
  assert.deepEqual((await deliver(no.seen, 1, no.io), no.calls), [['n'], ['o', 'enter']]);
  const never = pane('aider', ASKS.aider[0], typing);
  assert.deepEqual((await deliver(never.seen, 2, never.io), never.calls), [['d'], ['o', 'n', 'enter']]);
});

test('Aider: what someone already typed is taken out first, a letter a call', async () => {
  const { seen, io, calls, live } = pane('aider', ASKS.aider[0], typing);
  live.typed = 'ye';
  await deliver(seen, 1, io);
  assert.deepEqual(calls, [['backspace'], ['backspace'], ['n'], ['o', 'enter']]);
});

test('Aider: a letter that does not show after its colon stops it before Enter', async () => {
  const { seen, io, calls } = pane('aider', ASKS.aider[0], () => {});
  const out = await deliver(seen, 0, io);
  assert.deepEqual([out.sent, out.why, calls], [false, 'stuck', [['y']]]);
});

test('a bare key goes only to the very screen it was pressed for, and no number or letter is one', async () => {
  const { seen, io, calls, live } = pane('claude', claude, list(3));
  assert.deepEqual([(await deliverKey(seen, 'esc', io)).sent, calls], [true, [['esc']]]);
  live.gone = false;
  live.ask = ASKS.claude[0];
  assert.deepEqual([(await deliverKey(seen, 'esc', io)).sent, calls.length], [false, 1]);
  assert.ok(['up', 'down', 'left', 'right', 'tab', 'enter', 'esc'].every((key) => RAW_KEYS.has(key)));
  assert.ok(['1', '9', 'y', 'n', 'a', 'space', 'backspace'].every((key) => !RAW_KEYS.has(key)));
});
