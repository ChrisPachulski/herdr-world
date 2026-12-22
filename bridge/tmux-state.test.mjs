// Reading an agent's state from its screen: real screens first, then screens made up to
// find the reader's edges. The made-up ones say so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stateOf, settle, differs, shotOf, READ } from './tmux-state.mjs';
import { frame } from '../tests/tmux-fixture.mjs';

const kept = (name) => readFileSync(new URL(`fixtures-tmux/${name}.txt`, import.meta.url), 'utf8');
const narrow = (name) => readFileSync(new URL(`../world/fixtures-narrow/${name}.txt`, import.meta.url), 'utf8');
const status = (screen, kind) => stateOf(screen, kind).status;

test('real Claude Code screens are read for what they show', () => {
  // world/fixtures-narrow: the owner's own panes, 25 to 109 columns wide.
  assert.equal(status(narrow('wide-109'), 'claude'), 'working');
  assert.equal(status(narrow('glass-holo-54'), 'claude'), 'working', 'its working line is broken over three lines');
  assert.equal(status(narrow('driver-55'), 'claude'), 'idle');
  assert.deepEqual(stateOf(narrow('ranger-54'), 'claude'), { status: 'idle', mark: '', stopped: true });
  assert.deepEqual(stateOf(narrow('pefix-28'), 'claude'), { status: 'idle', mark: '', stopped: true });
  // fixtures-tmux: Claude Code 2.1.356 from its first start to its prompt, in a tmux pane.
  assert.equal(status(kept('claude-prompt'), 'claude'), 'idle');
  assert.equal(status(kept('claude-trust-folder'), 'claude'), 'blocked');
  assert.equal(status(kept('claude-theme'), 'claude'), 'unknown', 'a set-up screen is not a question known here');
  assert.equal(status(kept('claude-security-notes'), 'claude'), 'unknown', 'numbered notes with nothing to pick are no question');
});

test('Codex screens kept by its own test suite are read for what they show', () => {
  for (const name of ['codex-approval-exec', 'codex-approval-patch', 'codex-approval-network', 'codex-approval-over-working', 'codex-question-options']) assert.equal(status(kept(name), 'codex'), 'blocked', name);
  for (const name of ['codex-working', 'codex-working-partial-answer', 'codex-working-exec', 'codex-working-queued']) assert.equal(status(kept(name), 'codex'), 'working', name);
  assert.equal(status(kept('codex-prompt'), 'codex'), 'idle');
  assert.equal(status(kept('codex-permissions-menu'), 'codex'), 'unknown', 'a menu its owner opened is not the agent asking');
});

test('the screens the test fleet draws read as the states they stand for (made up)', () => {
  for (const kind of READ) {
    assert.equal(status(frame('blocked', 'Read A?\n1. Yes\n2. No', kind), kind), 'blocked', kind);
    assert.equal(status(frame('working', 'Working on the sample.', kind), kind), 'working', kind);
    assert.equal(status(frame('idle', 'All done.', kind), kind), 'idle', kind);
    assert.equal(status(frame('done', 'All done.', kind), kind), 'idle', `${kind}: finished is not on any screen`);
  }
  assert.equal(status(frame('blocked', 'Which?\n> One\n  Two'), 'claude'), 'blocked', 'a list picked with the arrow keys');
});

test('a screen is never read as working while a question is up', () => {
  const spinners = ['\u273b Working\u2026 (3s \u00b7 esc to interrupt)', '\u2022 Working (3s \u2022 esc to interrupt)', '  esc to interrupt', '\u23fa Thinking for 4s, working\u2026 (ctrl+o to expand)'];
  const questions = [
    ['claude', kept('claude-trust-folder')], ['claude', frame('blocked', 'Read A?\n1. Yes\n2. No')], ['claude', frame('blocked', 'Which?\n> One\n  Two')],
    ['codex', kept('codex-approval-exec')], ['codex', kept('codex-approval-network')], ['codex', kept('codex-question-options')], ['codex', frame('blocked', 'Read A?\n1. Yes\n2. No', 'codex')],
  ];
  for (const [kind, question] of questions) {
    for (const spinner of spinners) {
      // The working line left over the question, under it, and in the middle of it.
      const lines = question.split('\n');
      const middle = [...lines.slice(0, 2), spinner, ...lines.slice(2)].join('\n');
      for (const screen of [`${spinner}\n\n${question}`, `${question}\n${spinner}`, middle]) assert.notEqual(status(screen, kind), 'working', `${kind}: ${spinner}`);
    }
  }
  // A question drawn under a screen that was working a moment ago, as when its prompt box
  // has just gone: both agents' real working screens with a question put at their foot.
  for (const working of [narrow('wide-109'), narrow('glass-holo-54')]) {
    const asked = `${working.split('\n').slice(0, -12).join('\n')}\n${kept('claude-trust-folder')}`;
    assert.equal(status(asked, 'claude'), 'blocked');
  }
  for (const working of [kept('codex-working'), kept('codex-working-exec')]) assert.equal(status(`${working}\n${kept('codex-approval-exec')}`, 'codex'), 'blocked');
  // And a prompt box with a list of answers under it is not known to be either.
  assert.equal(status(`${frame('working', 'Busy.')}\n\n \u276f 1. Yes\n   2. No\n\n Esc to cancel`, 'claude'), 'unknown');
  assert.equal(status(` Read A?\n \u276f 1. Yes\n   2. No\n\n Esc to cancel\n\n${frame('working', 'Busy.')}`, 'claude'), 'unknown', 'nor is one with a list of answers just over it');
});

test('a question whose top has scrolled off the pane is still a question (made up)', () => {
  const tall = [' and the last of a long command that began above the top of the pane', '', ' Do you want to proceed?', ' \u276f 1. Yes', "   2. Yes, and don't ask again", '   3. No, and tell Claude what to do differently (esc)', '', ' Esc to cancel \u00b7 Tab to amend'].join('\n');
  assert.equal(status(tall, 'claude'), 'blocked');
  assert.equal(status(' \u276f 1. Yes\n   2. No', 'claude'), 'blocked', 'only its answers are left on a pane two lines high');
  assert.equal(status('\u203a 1. Yes, proceed (y)\n  2. No, and tell Codex what to do differently (esc)\n\n  Press enter to confirm or esc to cancel', 'codex'), 'blocked');
});

test('numbered lines in what an agent said are not a question (made up)', () => {
  const said = ['\u23fa Two ways to do it:', '', '  1. Yes, rewrite the parser', '  2. No, patch the old one', '', '\u2500'.repeat(40), '\u276f ', '\u2500'.repeat(40), '  ? for shortcuts'].join('\n');
  assert.equal(status(said, 'claude'), 'idle');
  const codex = ['\u2022 Two ways to do it:', '  1. Yes, rewrite the parser', '  2. No, patch the old one', '', '\u203a Ask Codex to do anything', '', '  gpt-5 default \u00b7 /tmp/project', '  ? for shortcuts'].join('\n');
  assert.equal(status(codex, 'codex'), 'idle');
  // The owner's own typing may hold anything, a list of answers included.
  const typed = ['\u23fa Ready.', '', '\u2500'.repeat(40), '\u276f pick one of', '  \u276f 1. Yes', '    2. No', '\u2500'.repeat(40), '  ? for shortcuts'].join('\n');
  assert.equal(status(typed, 'claude'), 'unknown', 'a prompt that looks like a question is not called either');
});

test('what is not recognised is unknown, whatever is in the pane', () => {
  assert.equal(status('', 'claude'), 'unknown');
  assert.equal(status('   \n\n', 'codex'), 'unknown');
  assert.equal(status('user@host:~$ ls\nREADME.md\nuser@host:~$ ', 'claude'), 'unknown', 'a shell where an agent was expected');
  assert.equal(status(kept('claude-prompt'), 'gemini'), 'unknown', 'an agent whose screens are not read here');
  assert.equal(status(kept('claude-prompt'), undefined), 'unknown');
  assert.equal(status(kept('codex-working'), 'claude'), 'unknown', "another agent's screen");
  // Half of a screen, as a read in the middle of a redraw can find it.
  const half = frame('working', 'Working on the sample.').split('\n').slice(0, 5).join('\n');
  assert.equal(status(half, 'claude'), 'unknown', 'the prompt box is not all there yet');
  assert.equal(status(42, 'claude'), 'unknown');
});

test('moving the pointer is the same question, and a conversation that has moved on is a new one', () => {
  const first = stateOf(kept('claude-trust-folder'), 'claude');
  const moved = stateOf(kept('claude-trust-folder-moved'), 'claude');
  assert.equal(first.mark, moved.mark);
  assert.notEqual(shotOf(kept('claude-trust-folder')), shotOf(kept('claude-trust-folder-moved')), 'the whole screen still tells them apart');
  const question = frame('blocked', 'Run the tests?\n1. Yes\n2. No');
  const before = stateOf(`\u23fa Edited parser.js\n\n${question}`, 'claude');
  const after = stateOf(`\u23fa Edited parser.js\n\n\u23fa Ran 12 tests\n\n${question}`, 'claude');
  assert.equal(before.status, 'blocked');
  assert.notEqual(before.mark, after.mark);
  assert.equal(stateOf(`\u23fa Edited parser.js\n\n${frame('blocked', 'Delete the old one?\n1. Yes\n2. No')}`, 'claude').mark, before.mark, 'a question redrawn in place is left to the check of the whole screen');
  const codex = (over) => stateOf(`${over}\n${kept('codex-approval-exec')}`, 'codex').mark;
  assert.notEqual(codex('\u2022 Explored\n  \u2514 Read a.rs'), codex('\u2022 Explored\n  \u2514 Read a.rs\n\n\u2022 Ran cargo test'));
  assert.equal(shotOf('a  \nb\n\n\n'), shotOf('a\nb'), 'trailing spaces and empty lines at the foot do not make a screen another screen');
});

test('a change is believed only when two reads agree, and a question seen once is never called working', () => {
  const working = { status: 'working', mark: '', stopped: false };
  const idle = { status: 'idle', mark: '', stopped: false };
  const unknown = { status: 'unknown', mark: '', stopped: false };
  const asked = (mark) => ({ status: 'blocked', mark, stopped: false });
  assert.equal(differs({ status: 'working', mark: '' }, working), false);
  assert.equal(differs({ status: 'working', mark: '' }, idle), true);
  assert.equal(differs({ status: 'done', mark: '' }, idle), false, 'finished is at its prompt already');
  assert.equal(differs({ status: 'blocked', mark: 'a' }, asked('b')), true);
  assert.equal(differs(null, idle), false);
  assert.equal(differs(null, working), true);
  // Both reads agree: the change stands.
  assert.deepEqual(settle({ status: 'working', mark: '' }, asked('a'), asked('a')), { status: 'blocked', mark: 'a' });
  // A screen caught half drawn: one read is off, the other still says what was said before.
  assert.deepEqual(settle({ status: 'working', mark: '' }, unknown, working), { status: 'working', mark: '' });
  assert.deepEqual(settle({ status: 'working', mark: '' }, idle, working), { status: 'working', mark: '' });
  // A question in either read and no agreement: unknown, never working.
  assert.deepEqual(settle({ status: 'working', mark: '' }, asked('a'), working), { status: 'unknown', mark: '' });
  assert.deepEqual(settle({ status: 'working', mark: '' }, working, asked('a')), { status: 'unknown', mark: '' });
  assert.deepEqual(settle({ status: 'idle', mark: '' }, idle, asked('a')), { status: 'unknown', mark: '' });
  assert.deepEqual(settle({ status: 'done', mark: '' }, asked('a'), idle), { status: 'unknown', mark: '' });
  // The same question in one read, and a screen in the middle of a redraw in the other: it is
  // still that question. Being told of a question a moment too long does no harm.
  assert.deepEqual(settle({ status: 'blocked', mark: 'a' }, unknown, asked('a')), { status: 'blocked', mark: 'a' });
  assert.deepEqual(settle({ status: 'blocked', mark: 'a' }, asked('a'), working), { status: 'blocked', mark: 'a' });
  assert.deepEqual(settle({ status: 'blocked', mark: 'a' }, asked('b'), asked('c')), { status: 'unknown', mark: '' });
  assert.deepEqual(settle({ status: 'blocked', mark: 'a' }, asked('b'), unknown), { status: 'unknown', mark: '' });
  // Neither read says what was said before, and they disagree.
  assert.deepEqual(settle({ status: 'blocked', mark: 'a' }, working, idle), { status: 'unknown', mark: '' });
});

test('finished is an agent seen working that is now at its prompt, until someone looks', () => {
  const idle = { status: 'idle', mark: '', stopped: false };
  const stopped = { status: 'idle', mark: '', stopped: true };
  assert.equal(settle(null, idle, null).status, 'idle', 'first seen at its prompt: standing by');
  assert.equal(settle({ status: 'working', mark: '' }, idle, idle).status, 'done');
  assert.equal(settle({ status: 'done', mark: '' }, idle, null).status, 'done', 'it stays finished');
  assert.equal(settle({ status: 'done', mark: '' }, idle, null, true).status, 'idle', 'until its pane is looked at');
  assert.equal(settle({ status: 'working', mark: '' }, idle, idle, true).status, 'idle', 'watched as it finished');
  assert.equal(settle({ status: 'working', mark: '' }, stopped, stopped).status, 'idle', 'stopped by its owner is not finished');
  assert.equal(settle({ status: 'idle', mark: '' }, idle, null).status, 'idle');
  assert.equal(settle({ status: 'blocked', mark: 'a' }, idle, idle).status, 'idle', 'a question turned down');
  assert.equal(settle({ status: 'done', mark: '' }, { status: 'working', mark: '', stopped: false }, { status: 'working', mark: '', stopped: false }).status, 'working');
});
