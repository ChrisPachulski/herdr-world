// Same button labels can belong to two completely different requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as live from './live.mjs';
import { asks } from '../tests/fixture.mjs';

const pane = { key: 'hub/w1:p2', status: 'blocked', seq: 6 };
const other = { ...pane, seq: 7 };
const question = (name) => asks('Read ' + name + '?');

test('the last read wins even if an older question finishes later, including on the same sequence', async () => {
  for (const next of [other, pane]) {
    const dialogs = live.createDialogs();
    const slow = Promise.withResolvers();
    const earlier = dialogs.read(pane, () => slow.promise);
    assert.equal(dialogs.get(pane), null);
    await dialogs.read(next, async () => question('B'));
    slow.resolve(question('A'));
    await earlier;
    assert.equal(dialogs.get(next).question, 'Read B?');
    if (next === other) assert.equal(dialogs.get(pane), null);
    dialogs.delete(pane.key);
    assert.equal(dialogs.get(next), null);
  }
});

test('only a current question, sequence and pane can accept an answer, even if labels are unchanged', async () => {
  const dialogs = live.createDialogs();
  await dialogs.read(pane, async () => question('A'));
  const receipt = { seq: 6, revision: dialogs.get(pane).revision };
  assert.ok(receipt.revision);
  assert.ok(dialogs.matches(pane, receipt));
  assert.equal(dialogs.matches(pane, {}), false);
  assert.equal(dialogs.matches(other, receipt), false);
  assert.equal(dialogs.matches({ ...pane, status: 'working' }, receipt), false);
  assert.equal(dialogs.matches({ ...pane, key: 'hub/w2:p3' }, receipt), false);
  await dialogs.read(pane, async () => question('A'));
  assert.ok(dialogs.matches(pane, receipt), 'an unchanged read leaves a selection alone');
  await dialogs.read(pane, async () => question('B'));
  assert.equal(dialogs.matches(pane, receipt), false);
  await dialogs.read(pane, async () => question('A'));
  assert.equal(dialogs.matches(pane, receipt), false, 'returning to the same text is a new decision');
});

test('moving the highlight is not a new question: the receipt stands and the page is shown where it is', async () => {
  const dialogs = live.createDialogs();
  await dialogs.read(pane, async () => asks('Read it?', ['Yes', 'Always', 'No'], 0));
  const receipt = { seq: 6, revision: dialogs.get(pane).revision };
  await dialogs.read(pane, async () => asks('Read it?', ['Yes', 'Always', 'No'], 2));
  assert.ok(dialogs.matches(pane, receipt));
  assert.deepEqual(dialogs.get(pane).options.map((option) => option.on), [false, false, true]);
  assert.equal(dialogs.seen(pane).options[2].line > 0, true, 'the bridge keeps the row each answer was read from');
  assert.equal(dialogs.get(pane).options[2].line, undefined, 'and the page is not sent it');
});

test('a question this page cannot read is shown as its raw foot, with the reason and no answers', async () => {
  const dialogs = live.createDialogs();
  await dialogs.read(pane, async () => 'Options:\n  1. Delete the production database\n  2. Keep everything as is\n\nProceed? [y/N]');
  const dialog = dialogs.get(pane);
  assert.equal(dialog.question, '');
  assert.deepEqual(dialog.options, []);
  assert.ok(dialog.unread);
  assert.deepEqual(dialog.tail.slice(-1), ['Proceed? [y/N]']);
  assert.ok(dialog.revision, 'its bare keys are still bound to this very screen');
});

test('a change of command or of an unread screen invalidates an answer and an unreadable dialog fails closed', async () => {
  const dialogs = live.createDialogs();
  for (const [before, after] of [[asks('Read it?', ['Yes', 'No'], 0, 'open notes'), asks('Read it?', ['Yes', 'No'], 0, 'open docs')], ['Which?\n> One\n  Two', 'Which?\n  One\n> Two']]) {
    await dialogs.read(pane, async () => before);
    const receipt = { seq: 6, revision: dialogs.get(pane).revision };
    await dialogs.read(pane, async () => after);
    assert.equal(dialogs.matches(pane, receipt), false);
  }
  await dialogs.read(pane, async () => { throw Error('unavailable'); });
  assert.ok(dialogs.get(pane).error);
  assert.equal(dialogs.matches(pane, { seq: 6 }), false);
  assert.ok(dialogs.needsRead(pane));
  const slow = Promise.withResolvers();
  const started = dialogs.read(pane, () => slow.promise);
  assert.equal(dialogs.needsRead(pane), false);
  dialogs.delete(pane.key);
  slow.resolve('outdated');
  await started;
  assert.equal(dialogs.get(pane), null);
});

test('healthy polls do not redraw the fleet, a new listener and a lost machine still get the latest time', () => {
  let builds = 0;
  const machine = { id: 'demo', online: true, lastSeen: 100, workspaces: [] };
  const out = live.createStream(() => {
    builds++;
    return { machines: [machine] };
  });
  const page = () => ({ rows: [], write(line) { this.rows.push(JSON.parse(line.slice(6)).machines[0]); } });
  const first = page();
  const second = page();
  out.publish();
  assert.equal(builds, 0, 'nothing to serialize without a viewer');
  out.connect(first);
  machine.lastSeen = 200;
  out.publish();
  out.connect(second);
  assert.equal(second.rows[0].lastSeen, 200);
  machine.workspaces.push({ agents: [pane] });
  out.publish();
  machine.lastSeen = 300;
  out.publish();
  machine.online = false;
  out.publish();
  assert.deepEqual(first.rows.map((r) => [r.lastSeen, r.workspaces.length, r.online]), [[100, 0, true], [200, 1, true], [300, 1, false]]);
  out.disconnect(first);
  out.disconnect(second);
  machine.online = true;
  out.connect(first);
  machine.online = false;
  out.publish();
  assert.equal(first.rows.at(-1).online, false, 'no stale deduplication on reconnect');
});

test('a question whose surroundings cannot be summarised is still shown and can still be answered', async () => {
  const dialogs = live.createDialogs(() => { throw Error('no summary'); });
  await dialogs.read(pane, async () => question('A'));
  const dialog = dialogs.get(pane);
  assert.equal(dialog.error, undefined);
  assert.equal(dialog.question, 'Read A?');
  assert.equal(dialog.topic, null);
  assert.ok(dialogs.matches(pane, { seq: 6, revision: dialog.revision }));
  assert.equal(dialogs.needsRead(pane), false);
});

test('questions that differ past the displayed 200 characters still invalidate the old receipt', async () => {
  const dialogs = live.createDialogs();
  const text = 'x'.repeat(250);
  await dialogs.read(pane, async () => question(text + 'A'));
  const first = { seq: 6, revision: dialogs.get(pane).revision };
  await dialogs.read(pane, async () => question(text + 'B'));
  assert.equal(dialogs.matches(pane, first), false);
});

test('one snapshot preserves workspace-local tab order, ties, labels, shell counts and missing tabs', () => {
  const snapshot = {
    workspaces: [{ workspace_id: 'a' }, { workspace_id: 'b' }, { workspace_id: 'empty' }],
    panes: [
      { workspace_id: 'b', pane_id: 'b:p1', cwd: '/b' },
      { workspace_id: 'a', pane_id: 'a:p1', agent: 'one', label: 'First' },
      { workspace_id: 'a', pane_id: 'a:p2', agent: 'two', cwd: '/a' },
      { workspace_id: 'a', pane_id: 'a:p3', cwd: '/other' },
    ],
    tabs: [
      { workspace_id: 'a', tab_id: 'a:t1' }, { workspace_id: 'b', tab_id: 'b:t8' },
      { workspace_id: 'a', tab_id: 'a:t2', label: 'Docs' },
    ],
    agents: [
      { workspace_id: 'a', tab_id: 'gone', pane_id: 'a:p2', state_change_seq: 2 },
      { workspace_id: 'a', tab_id: 'a:t2', pane_id: 'a:p1', state_change_seq: 2 },
    ],
  };
  const index = live.indexSnapshot(snapshot);
  const a = index.get('a');
  assert.equal(a.folder, '/a');
  assert.equal(a.shells, 1);
  assert.equal(index.get('b').folder, '/b');
  assert.equal(index.get('b').shells, 1);
  assert.equal(index.get('empty').latest, null);
  assert.equal(a.latest, 'a:p1');
  assert.deepEqual(a.list.map((r) => [r.agent.pane_id, r.label, r.tab?.place]), [['a:p1', 'First', 2], ['a:p2', null, undefined]]);
});

test('a read that overtakes another still finds an unchanged question unchanged', async () => {
  const dialogs = live.createDialogs();
  await dialogs.read(pane, async () => question('A'));
  const receipt = { seq: 6, revision: dialogs.get(pane).revision };
  // A routine second look is in flight when the owner's answer arrives and the bridge reads
  // the screen again to check it. Neither read saw anything new.
  const slow = Promise.withResolvers();
  const routine = dialogs.read(pane, () => slow.promise);
  await dialogs.read(pane, async () => question('A'));
  assert.ok(dialogs.matches(pane, receipt), 'the pick still stands');
  slow.resolve(question('A'));
  await routine;
  assert.ok(dialogs.matches(pane, receipt));
  // And a changed screen is still a changed question, whichever read finds it.
  const late = Promise.withResolvers();
  const stale = dialogs.read(pane, () => late.promise);
  await dialogs.read(pane, async () => question('B'));
  assert.equal(dialogs.matches(pane, receipt), false);
  late.resolve(question('A'));
  await stale;
  assert.equal(dialogs.matches(pane, receipt), false, 'the older read does not bring the old receipt back');
});
