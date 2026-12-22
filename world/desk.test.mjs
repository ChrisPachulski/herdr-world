// The desk's own wording. Its behaviour in a page is checked in tests/browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { factsLine, recordLine } from './desk.js';

test('what an agent has changed so far is said in one line', () => {
  assert.equal(factsLine(null), '');
  assert.equal(factsLine({ repo: '' }), 'Its folder is not a git repository.');
  assert.equal(factsLine({ error: 'no answer in time' }), 'Its folder could not be read: no answer in time');
  assert.equal(factsLine({ repo: 'app', branch: 'main', changed: 0, untracked: 0, ahead: 0 }), 'On main: nothing changed.');
  assert.equal(factsLine({ repo: 'app', branch: 'feature/x', changed: 3, insertions: 120, deletions: 33, untracked: 2, ahead: 1 }), 'On feature/x: 3 files changed (+120 \u221233), 2 new, 1 commit not pushed.');
  assert.equal(factsLine({ repo: 'app', branch: '', changed: 1, insertions: 0, deletions: 0, untracked: 0, ahead: 4 }), 'On no branch: 1 file changed, 4 commits not pushed.');
});

test('how the owner answered a question before is said as it was, refusals included', () => {
  assert.equal(recordLine(null), '');
  assert.equal(recordLine({ asked: 3, answers: [] }), '');
  assert.equal(recordLine({ asked: 1, answers: [['1', 'Yes', 1]] }), 'You answered this once before: \u201c1 Yes\u201d.');
  assert.equal(recordLine({ asked: 7, answers: [['1', 'Yes', 7]] }), 'You answered this 7 times before, always: \u201c1 Yes\u201d.');
  assert.equal(recordLine({ asked: 5, answers: [['1', 'Yes', 3], ['3', 'No', 1], ['esc', 'Cancel', 1]] }), 'You answered this 5 times before: \u201c1 Yes\u201d 3 times, \u201c3 No\u201d 1 time, \u201cEsc\u201d 1 time.');
});
