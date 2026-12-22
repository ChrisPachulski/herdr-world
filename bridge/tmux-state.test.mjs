import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, pack, readScreen, seconds, statusOf, steady, unpack } from './tmux-state.mjs';

const RULE = '─'.repeat(80);
const box = (typed = '', under = '  ? for shortcuts') => [RULE, `\u276f ${typed}`, RULE, under];
const claude = (lines, title = '\u2733 Sample') => readScreen({ kind: 'claude', screen: lines.join('\n'), title });
const codex = (lines, title = 'sample') => readScreen({ kind: 'codex', screen: lines.join('\n'), title });
const permission = (command, on = 1) => ['\u276f clean up', '', '⏺ Bash(' + command + ')', '', RULE, ' Bash command', '', ' ' + command, '', ' Do you want to proceed?',
  ...['Yes', 'Yes, and don’t ask again', 'No'].map((said, i) => ` ${on === i + 1 ? '\u276f' : ' '} ${i + 1}. ${said}`), '', on === 1 ? ' tab to amend · esc to cancel' : ' esc to cancel'];
const approval = (command) => ['› clean up', '', '    ▸ Running ' + command, '', '  Would you like to run the following command?', '', '  $ ' + command, '',
  '› 1. Yes, proceed (y)', '  2. No, and tell Codex what to do differently (esc)', '', '  Press enter to confirm or esc to cancel'];

test('Claude Code: each state is read from what its screen shows', () => {
  const cases = [
    ['working', ['\u276f go', '', '\u273b Pondering… (1m 5s · ↓ 20 tokens)', '  ⎿  Tip: a tip', '', ...box()]],
    ['working', ['\u276f go', '', '\u273b Pondering… (12s · ↓ 20 tokens)', '', ...box('1')]],
    ['working', ['\u276f go', '', '⏺ Half an answer', '', ...box('', '  esc to interrupt')]],
    ['idle', ['\u276f go', '', '⏺ Done.', '', '\u273b Baked for 9s · done 9:13 PM', '', ...box()]],
    ['idle', ['\u273b Baked for 9s · done 9:13 PM', '', ...box('1. half a reply')]],
    ['idle', ['⏺ Two ways:', '', '  1. Yes, the first', '  2. No, the second', '', '  Do you want to proceed?', '', ...box()]],
    ['blocked', permission('rm old.txt')],
    ['blocked', permission('rm old.txt', 3)],
    ['blocked', [RULE, ' Trust this folder?', '', ' \u276f No, exit', '   Yes, I trust this folder', '', ' enter to confirm · esc to cancel']],
    ['blocked', [RULE, '  Ask · Colour', '', '  Which colour?', '', '  \u276f 1. Gold', '       Warm', '    2. Silver', '       Cool', '', '  ↑/↓ to navigate · enter to select · esc to cancel']],
    ['unknown', ['$ ls', 'one.txt  two.txt', '$']],
    ['unknown', ['  Showing detailed transcript · ctrl+o to toggle']],
    ['unknown', ['']],
    // The list of commands stands where the spinner would be: at work or not cannot be seen.
    ['unknown', ['\u276f go', '', '⏺', '', '  \u276f /resume     Resume a session', '    /review     Review a change', RULE, '\u276f /re', RULE, '  ? for shortcuts']],
    ['unknown', ['⏺ Done.', '', '\u273b Baked for 9s', '', '    + note.txt', '    * helper (agent)     Looks things up', RULE, '\u276f @', RULE, '  ? for shortcuts']],
    ['idle', ['\u276f /model', '  ⎿  Kept the model', '                                                  a notice at the right', ...box()]],
    ['working', ['  \u276f /resume     Resume a session', RULE, '\u276f /re', RULE, '  esc to interrupt']],
    ['idle', ['\u276f /resume', '  ⎿  Resume cancelled', '', ...box()]],
  ];
  for (const [state, lines] of cases) assert.equal(claude(lines).state, state, lines.join('\n'));
});

test('a question outranks every sign of work, in the title and over it', () => {
  assert.equal(claude(['\u273b Pondering… (12s · ↓ 20 tokens)', ...permission('rm old.txt')], '◐ Sample').state, 'blocked');
  assert.equal(codex(['• Working (2s • esc to interrupt)', ...approval('rm old.txt')], '⠧ sample').state, 'blocked');
  assert.equal(codex(['› Ask Codex to do anything', '  sample'], '[ ! ] Action Required | sample').state, 'blocked');
  // A turning title over a screen that shows no input box is no proof of work: a question may be under it.
  assert.equal(claude(['  Showing detailed transcript · ctrl+o to toggle'], '◐ Sample').state, 'unknown');
});

test('a title that turns is work even with nothing turning on the screen', () => {
  assert.equal(claude(['⏺ Two helpers are still at it.', '', ...box()], '◑ Sample').state, 'working');
  assert.equal(codex(['• Half an answer', RULE, '› Ask Codex to do anything', RULE, '  sample'], '⠼ sample').state, 'working');
});

test('Codex: each state is read from what its screen shows', () => {
  const foot = [RULE, '› Ask Codex to do anything', RULE, '  sample default · ~/work'];
  assert.equal(codex(['› go', '', '• Working (1m 02s • esc to interrupt)', '', ...foot]).state, 'working');
  assert.equal(codex(['› go', '', '• Half an answer', '', ...foot, '  ← for agents · esc to interrupt']).state, 'working');
  assert.equal(codex(['› go', '', '• Done.', '', '  Worked for 5s • 9:13 PM', '', ...foot]).state, 'idle');
  assert.equal(codex(approval('rm old.txt')).state, 'blocked');
  const list = ['› go', '', '› /model     choose the model', '  /mcp       list the tools', RULE, '› /m', RULE, '  sample'];
  assert.equal(codex(list).state, 'unknown');
  assert.equal(codex(list, '⠼ sample').state, 'working');
  assert.equal(codex(['• Done.', '', '  Worked for 5s', '', RULE, '› 1. half a reply', RULE, '  sample']).state, 'idle');
  assert.equal(codex(['$ ls', 'one.txt', '$']).state, 'unknown');
});

test('an agent whose layout is not known is unknown, or waiting when a list of answers is up', () => {
  assert.equal(readScreen({ kind: 'gemini', screen: 'Thinking...' }).state, 'unknown');
  assert.equal(readScreen({ kind: 'gemini', screen: ' Allow this?\n › 1. Yes\n   2. No\n' }).state, 'blocked');
});

test('a question is the same one wherever the pointer stands, and another in other words', () => {
  assert.equal(claude(permission('rm old.txt', 1)).ask, claude(permission('rm old.txt', 2)).ask);
  assert.notEqual(claude(permission('rm old.txt')).ask, claude(permission('rm new.txt')).ask);
  assert.notEqual(codex(approval('rm old.txt')).ask, codex(approval('rm new.txt')).ask);
});

test('a tool at work reads the same with its mark on and off', () => {
  const screen = (mark) => ['\u276f go', '', `${mark} Running the sample command`, '  ⎿  $ one two', '     three', '', '  Ran 1 shell command', '', `${mark} Bash(one`, '      two)', '  ⎿  Running…', '', ...permission('rm old.txt').slice(4)];
  assert.deepEqual(steady(screen(' ')), screen('⏺'));
  assert.deepEqual(steady(screen('⏺')), screen('⏺'));
  const table = ['⏺ Said.', '', '  a line of its own', '', '  another'];
  assert.deepEqual(steady(table), table);
});

test('the change sequence moves with what is seen and never goes back', () => {
  const seen = (state, more = {}) => ({ state, ask: '', turn: null, ended: '', ...more });
  const first = advance(null, seen('working', { turn: 5 }), 1000_000, false);
  assert.equal(first.seq, 1000_000);
  assert.equal(advance(first, seen('working', { turn: 25 }), 1020_000, false).seq, first.seq, 'the same turn, later');
  assert.ok(advance(first, seen('working', { turn: 3 }), 1060_000, false).seq > first.seq, 'a turn begun since');
  const asked = advance(first, seen('blocked', { ask: 'a' }), 1030_000, false);
  assert.ok(asked.seq > first.seq);
  assert.equal(advance(asked, seen('blocked', { ask: 'a' }), 1040_000, false).seq, asked.seq);
  assert.ok(advance(asked, seen('blocked', { ask: 'b' }), 1040_000, false).seq > asked.seq, 'another question');
  assert.ok(advance(asked, seen('working'), 500, false).seq > asked.seq, 'a clock set back');
});

test('a turn that ends unseen is done until somebody has the pane in front of them', () => {
  const seen = (state, ended = '') => ({ state, ask: '', turn: null, ended });
  const idle = advance(null, seen('idle', 'one'), 1000, false);
  assert.equal(statusOf(idle), 'idle', 'nothing was seen to finish');
  const missed = advance(idle, seen('idle', 'two'), 2000, false);
  assert.equal(statusOf(missed), 'done', 'a turn begun and finished between two looks');
  assert.equal(statusOf(advance(missed, seen('idle', ''), 3000, false)), 'done');
  const looked = advance(missed, seen('idle', 'two'), 3000, true);
  assert.equal(statusOf(looked), 'idle');
  assert.equal(looked.seq, missed.seq, 'looking changes nothing the agent did');
  const work = advance(looked, seen('working'), 4000, false);
  const lost = advance(work, seen('unknown'), 5000, false);
  assert.equal(statusOf(lost), 'unknown');
  assert.equal(statusOf(advance(lost, seen('idle', 'three'), 6000, false)), 'done');
  assert.equal(statusOf(advance(work, seen('idle', 'three'), 6000, true)), 'idle');
});

test('a memory survives being written down, and anything else is no memory', () => {
  const memory = advance(null, { state: 'blocked', ask: 'ab12', turn: null, ended: '' }, 1234, false);
  assert.deepEqual(unpack(pack(memory)), memory);
  assert.match(pack(memory), /^[\w.-]+$/);
  for (const other of ['', undefined, 'nonsense', '1.x.idle.-.-.-.-.-', '2.5.idle.-.-.-.-.-', '1.5.gone.-.-.-.-.-']) assert.equal(unpack(other), null);
});

test('the time a turn has run is read in seconds, or not at all', () => {
  assert.deepEqual(['7s', '52m 23s', '1h 2m 5s', '4m', '', null].map(seconds), [7, 3143, 3725, null, null, null]);
});
