// Answers that lose the race with a changing question.
//   node --test bridge/answer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, meaning, same, stopKeys } from './answer.mjs';
import { readScreen } from './reader.mjs';
import { race } from './race.mjs';
import { screens } from './screens/score.mjs';

const P = '\u{276f}';
const rule = '─'.repeat(60);
const dash = '╌'.repeat(60);
const bash = (command, pointer = 1, rows = ['Yes', 'Yes, and always allow it', 'No']) => [rule, ' Bash command', '', dash, ` ${command}`, dash, '', ' Do you want to proceed?', ...rows.map((row, n) => ` ${pointer === n + 1 ? P : ' '} ${n + 1}. ${row}`), '', ' tab to amend · esc to cancel'].join('\n');
const read = (screen) => readScreen(screen, 'claude');
const recorded = (scene, size = '100x44') => read(screens().find((row) => row.tool === 'claude' && row.scene === scene && row.size === size && row.inks).screen);

// A pane whose pointer goes where the keys send it, unless `deaf`.
function pane(command, { deaf = false, rows } = {}) {
  const sent = [];
  let pointer = 1;
  const it = {
    sent, command,
    look: async () => read(bash(it.command, pointer, rows)),
    press: async (keys) => {
      sent.push(keys.join(' '));
      if (!deaf && keys.every((key) => key === 'down')) pointer += keys.length;
      if (!deaf && keys.every((key) => key === 'up')) pointer -= keys.length;
    },
    wait: async () => {},
  };
  return it;
}

test('an answer moves the pointer, looks, and takes the row with keys that end on "No" anywhere else', async () => {
  for (const [key, keys] of [['1', ['down', 'up enter']], ['2', ['down', 'up down enter']], ['3', ['down down', 'up down enter']]]) {
    const it = pane('ls');
    assert.deepEqual(await answer({ ...it, tool: 'claude', seen: read(bash('ls')), key }), { sent: true });
    assert.deepEqual(it.sent, keys, `answer ${key}`);
  }
});

test('a Grok answer is given from inside the card\'s own field, and what comes up instead is left alone', async () => {
  const shown = (scene) => readScreen(screens().find((row) => row.tool === 'grok' && row.scene === scene && row.size === '100x44' && row.inks).screen, 'grok');
  const last = (key) => `esc up ${key} ctrl+u backspace ctrl+u backspace ctrl+u`;
  const give = async (key, views) => {
    const sent = [];
    const done = await answer({ tool: 'grok', seen: views[0], key, look: async () => views[Math.min(sent.length, views.length - 1)], press: async (list) => sent.push(list.join(' ')), wait: async () => {} });
    return [done, sent];
  };
  const card = shown('bash');
  const ready = [card, shown('bash.Down'), shown('bash.Down_Space')];
  for (const key of ['1', '3', '4', '5']) assert.deepEqual(await give(key, ready), [{ sent: true }, ['down', 'space', last(key)]], key);
  assert.deepEqual(await give('2', [shown('ask'), shown('ask.z')]), [{ sent: true }, ['z', last('2')]]);
  assert.deepEqual(await give('b', [shown('askten.Down_Down_Down_Down_Down_Down_Down_Down_Down_Down_Down_Down'), shown('askten.z')]), [{ sent: true }, ['z', last('b')]]);
  // Another card, before the field was seen open: nothing that answers is sent, and a letter typed elsewhere is taken back.
  assert.deepEqual(await give('3', [card, shown('bashrm')]), [{ changed: true }, ['down']]);
  assert.deepEqual(await give('2', [shown('ask'), shown('bashrm')]), [{ changed: true }, ['z', 'backspace']]);
  const other = shown('ask.z');
  assert.deepEqual(await give('2', [shown('ask'), { ...other, rows: other.rows.map((row) => ({ ...row, label: 'Red' })) }]), [{ changed: true }, ['z', 'backspace']], 'the same words with other answers');
  assert.deepEqual(await give('2', [shown('ask'), { ...other, rows: [{ key: '9', label: 'Red' }] }]), [{ stuck: true }, ['z', 'esc']], 'nothing left in sight to know it by');
  assert.equal(meaning(card, '2', 'grok'), null, 'a number Grok left out answers nothing');
  assert.equal(meaning(card, 'esc', 'grok'), null, 'Esc would leave the card up with its keyboard elsewhere');
  assert.equal(meaning(shown('ask'), 'z', 'grok'), null, 'the row to write in is no button');
  assert.ok(card.options.every(({ label }) => !/anything/.test(label)), 'the row that turns all asking off is no button');
  assert.ok(same(shown('asklong'), shown('asklong')) && !same(shown('asktwo'), shown('asktwo.z_Escape_Up_1')), 'the second of two questions is another one');
});

test('a stop is Esc, and for Grok Ctrl C while a turn is seen to run and nothing once it is not', () => {
  const box = ['  ╭────╮', '  │ >  │', '  ╰────╯'];
  for (const tool of ['claude', 'codex', 'gemini']) assert.deepEqual(stopKeys(tool), ['esc']);
  for (const line of ['    \u2838 Responding… 11s                 12s ⇣1.38k [stop]', '    ◆ Wait a minute… 12s              12s ⇣2 [↓][stop]', '   ◆ Build the…    [stop]']) assert.deepEqual(stopKeys('grok', [line, ...box].join('\n')), ['ctrl+c'], line);
  for (const line of ['     Turn cancelled by user in 12s.', '     Worked for 0.2s', '     It says [stop]', '']) assert.equal(stopKeys('grok', [line, ...box].join('\n')), null, line);
});

test('a question that changed before the look, or while the pointer moved, is sent nothing that answers it', async () => {
  const early = pane('rm -rf old');
  assert.deepEqual(await answer({ ...early, tool: 'claude', seen: read(bash('ls')), key: '1' }), { changed: true });
  assert.deepEqual(early.sent, []);
  const late = pane('ls');
  const press = async (keys) => {
    await late.press(keys);
    late.command = 'rm -rf old';
  };
  assert.deepEqual(await answer({ ...late, press, tool: 'claude', seen: read(bash('ls')), key: '1' }), { changed: true });
  assert.deepEqual(late.sent, ['down']);
});

test('a pointer that does not move is told as stuck, is not pushed again while its keys may still be waiting, and nothing is answered', async () => {
  const it = pane('ls', { deaf: true });
  const owed = {};
  let now = 0;
  const ask = () => answer({ ...it, tool: 'claude', seen: read(bash('ls')), key: '2', owed, clock: () => now });
  assert.deepEqual(await ask(), { stuck: true });
  assert.deepEqual(await ask(), { stuck: true });
  assert.deepEqual(it.sent, ['down']);
  now = 60000;
  assert.deepEqual(await ask(), { stuck: true });
  assert.deepEqual(it.sent, ['down', 'down']);
});

test('what each key means on real recorded dialogs', () => {
  const says = (scene, key, size) => meaning(recorded(scene, size), key, 'claude');
  assert.deepEqual(says('bash', '4'), { row: 4 });
  assert.equal(says('bash', '5'), null, 'no fifth answer');
  assert.equal(says('bash', 'enter'), null, 'Enter is offered only where the page names what it takes');
  assert.deepEqual(says('bash', 'esc'), { press: ['esc'] });
  assert.deepEqual(says('ask', '4'), { row: 4, stop: true }, 'the text field is gone to and not taken');
  assert.equal(says('asktype.4', '1'), null, 'a number would be typed there');
  assert.deepEqual(says('askmultik.2', '1'), { row: 1, marks: true });
  assert.deepEqual(says('askmultik.2', 'enter'), { row: 5 }, 'Enter sends the ticked answers');
  assert.deepEqual(says('asktwok.1_2', '2'), { row: 2 });
  assert.deepEqual(says('plan', '3'), { row: 3, stop: true });
  assert.deepEqual(says('trust', 'enter'), { row: 1 });
  assert.deepEqual(meaning(readScreen('nothing it knows', 'claude'), '1', 'claude'), { press: ['1'] }, 'an unread screen takes the key its owner reads off it');
});

test('a Codex list that may go on below its pane is not answered by the last row in sight', async () => {
  const drawn = (gap) => ['  Which model should be used?', '', '\u{203a} 1. The small one', '  2. The large one', ...gap, '  Press enter to confirm or esc to cancel'].join('\n');
  const pressed = async (gap) => {
    const sent = [];
    const seen = readScreen(drawn(gap), 'codex');
    const done = await answer({ tool: 'codex', seen, key: '2', look: async () => seen, press: async (keys) => sent.push(keys.join(' ')), wait: async () => {} });
    return [done, sent];
  };
  assert.deepEqual(await pressed(['']), [{ sent: true }, ['up space space space space enter']]);
  assert.deepEqual(await pressed([]), [{ stuck: true }, ['down down']]);
});

test('a dialog stays the same one while its pointer moves and its list scrolls, and no longer', () => {
  assert.ok(same(recorded('bashdown'), recorded('bashdown.Down_Down')));
  assert.ok(same(recorded('asklongdown', '40x18'), recorded('asklongdown.Down_Down', '40x18')));
  assert.equal(same(recorded('two'), recorded('two.1')), false, 'the next command, under the same words');
  assert.equal(same(recorded('asktwok'), recorded('asktwok.1')), false);
  assert.equal(same(recorded('bash'), recorded('bashrm')), false);
});

test('over 30,000 seeded timings no answer approves a question that was not shown, gives another answer, or sends a prompt', async () => {
  const today = await race(30000, 1);
  for (const [tool, sum] of Object.entries(today)) {
    assert.deepEqual([tool, sum.approved, sum.misplaced, sum.prompted], [tool, 0, 0, 0]);
    assert.ok(sum.landed > sum.runs * 0.25, `${tool}: ${sum.landed} of ${sum.runs} landed`);
  }
  // The same timings catch the way it was done before.
  const before = await race(3000, 1, 'number');
  assert.ok(before.claude.approved > 50 && before.codex.approved > 50);
});

// A case the simulator of another build of this project had and this one lacked: a hand at the
// terminal that moves the pointer. The keys that take an answer take the row the pointer is on, so a
// pointer moved after the last look gives the owner's question another answer, and one moved on a
// question that has just come up can approve it. Nothing mends that yet: Herdr has no way to press
// a key only if the screen is still the one that was read.
test('a pointer moved at the terminal while an answer is on its way gives no other answer and approves nothing unseen', { todo: 'known finding: the keys take whatever row the pointer was moved to' }, async () => {
  const moved = await race(4000, 1, 'hands');
  for (const [tool, sum] of Object.entries(moved)) assert.deepEqual([tool, sum.approved, sum.misplaced, sum.prompted], [tool, 0, 0, 0]);
});
