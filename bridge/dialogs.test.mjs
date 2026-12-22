// What the bridge makes of a real recorded dialog, and how its answer reaches the pane.
//   node --test bridge/dialogs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialogs, parseDialog } from './live.mjs';
import { asName } from './server.mjs';
import { screens } from './screens/score.mjs';
import { digest } from '../world/screen.js';
import { fixture, connect } from '../tests/fixture.mjs';

const pane = { key: 'hub/w1:p2', status: 'blocked', seq: 6, kind: 'claude' };
const recorded = (scene, size = '100x44') => screens().find((row) => row.tool === 'claude' && row.scene === scene && row.size === size && row.inks).screen;

test('a dot that blinks beside a running call above the dialog leaves the owner\'s answer good', async () => {
  const dialogs = createDialogs();
  const screen = recorded('bash');
  const blink = screen.replace(/^(?:\x1b\[[0-9;]*m)*[⏺ ](?:\x1b\[[0-9;]*m)* (?=(?:\x1b\[[0-9;]*m)*Creating)/m, (dot) => (dot.includes('⏺') ? dot.replace('⏺', ' ') : dot.replace(' ', '⏺')));
  assert.notEqual(blink, screen);
  await dialogs.read(pane, async () => screen);
  const receipt = { seq: 6, revision: dialogs.get(pane).revision };
  await dialogs.read(pane, async () => blink);
  assert.ok(dialogs.matches(pane, receipt));
  await dialogs.read(pane, async () => recorded('bashrm'));
  assert.equal(dialogs.matches(pane, receipt), false);
});

test('a screen that could not be read is read again, a read one is not, and an unread one keeps its receipt while nothing changes', async () => {
  const dialogs = createDialogs();
  await dialogs.read(pane, async () => 'something it does not know');
  assert.equal(dialogs.get(pane).sure, false);
  assert.ok(dialogs.needsRead(pane));
  const receipt = { seq: 6, revision: dialogs.get(pane).revision };
  await dialogs.read(pane, async () => 'something it does not know');
  assert.ok(dialogs.matches(pane, receipt));
  await dialogs.read(pane, async () => recorded('ask'));
  assert.equal(dialogs.needsRead(pane), false);
  assert.equal(dialogs.matches(pane, receipt), false);
});

test('the page is given the command, the reason and the answers, and not the reader\'s own marks', async () => {
  const dialogs = createDialogs();
  await dialogs.read(pane, async () => recorded('bashlong', '28x50'));
  const dialog = dialogs.get(pane);
  assert.match(dialog.wants, /^Bash command\n[^]*echo finished$/);
  assert.equal(dialog.why, "A variable in this command can't be checked before it runs");
  assert.deepEqual(dialog.options.map((option) => option.key), ['1', '2', '3']);
  assert.equal('seal' in dialog || 'pointer' in dialog, false);
  assert.ok(dialogs.reading(pane).seal);
});

test('a dialog in a narrow pane is cut out of the conversation above it, its broken question too', () => {
  const screen = recorded('edit', '28x50');
  const words = digest(screen, parseDialog(screen, 'claude').question).items.map((item) => item.text).join('\n');
  assert.doesNotMatch(words, /accept edits|line three/);
});

// The stand-in herdr of tests/fixture.mjs, with a pane that draws Claude Code's dialog and moves its
// pointer when the bridge moves it.
async function waiting(t, scene) {
  const it = await fixture(t, { plain: true });
  const plain = recorded(scene).replace(/\x1b\[[0-9;]*m/g, '');
  const at = (pointer) => plain.replace(/^( *)\u{276f} (?=\d\.)/mu, '$1  ').replace(new RegExp(`^( *)  (?=${pointer}\\.)`, 'mu'), '$1\u{276f} ');
  let pointer = 1;
  it.state.agents[0].agent = 'claude';
  it.state.screens['w1:p1'] = at(1);
  it.save();
  let heard = 0;
  const watch = setInterval(() => {
    for (const { args } of it.inputs().slice(heard)) {
      heard += 1;
      if (args.every((key) => key === 'down')) it.state.screens['w1:p1'] = at(pointer += args.length);
      it.save();
    }
  }, 15);
  t.after(() => clearInterval(watch));
  return it;
}

test('the bridge answers a Claude Code dialog by moving its pointer, looking again, and taking the row', { timeout: 20000 }, async (t) => {
  const it = await waiting(t, 'bash');
  const { until, keys } = await connect(t, it.base);
  const agent = await until((entry) => entry.dialog?.question === 'Do you want to proceed?');
  assert.equal(agent.dialog.options.length, 4);
  const at = { seq: agent.seq, revision: agent.dialog.revision };
  assert.equal((await keys({ ...at, keys: ['7'] })).status, 409);
  assert.deepEqual(it.inputs(), [], 'a key that answers nothing there is not sent');
  const next = await until((entry) => entry.dialog?.revision);
  assert.equal((await keys({ seq: next.seq, revision: next.dialog.revision, keys: ['3'] })).status, 200);
  assert.deepEqual(it.inputs().map((input) => input.args), [['down', 'down'], ['up', 'down', 'enter']]);
});

test('a name that opens with a dash reaches herdr as a name and not as one of its options', { timeout: 20000 }, async (t) => {
  assert.deepEqual(['--clear', '-h', 'Notes', 'a - b'].map(asName), [' --clear', ' -h', 'Notes', 'a - b']);
  const it = await fixture(t, { plain: true });
  it.state.tabs = [{ workspace_id: 'w1', tab_id: 'w1:t1' }];
  for (const agent of it.state.agents) agent.tab_id = 'w1:t1';
  it.save();
  const { until, post } = await connect(t, it.base);
  await until((agent) => agent.tab?.shared);
  assert.equal((await post('/api/rename', { pane: 'w1:p1', name: '--clear' })).status, 200);
  assert.equal((await post('/api/rename', { workspace: 'w1', name: '-h' })).status, 200);
  assert.equal((await post('/api/rename', { pane: 'w1:p1', name: ' ' })).status, 200);
  assert.deepEqual(it.inputs().map((input) => [input.pane, ...input.args]), [['w1:p1', ' --clear'], ['w1', ' -h'], ['w1:p1', '--clear']]);
});
