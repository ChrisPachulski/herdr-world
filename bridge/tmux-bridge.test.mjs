// The bridge itself, unchanged, over the tmux stand-in: what the owner does on the page
// happens in a real tmux server. The fleet is the test fleet of tests/fixture.mjs stood up in
// tmux (tests/tmux-fixture.mjs). The launcher is a word no real command has, `hwtestagent`: a
// scripted agent with a made-up screen, on the panes' PATH only, so no real agent can be
// started by this test, whatever is installed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, fixture } from '../tests/fixture.mjs';
import { frame, hasTmux } from '../tests/tmux-fixture.mjs';

const skip = hasTmux() ? false : 'tmux is not installed here';

test('a new space, a new session, names, a reply and a close from the page all happen in tmux', { skip, timeout: 120000 }, async (t) => {
  const bin = mkdtempSync(join(tmpdir(), 'herdr-tmux-bin-'));
  const before = { PATH: process.env.PATH, over: process.env.HERDR_WORLD_TESTS_OVER };
  t.after(() => {
    process.env.PATH = before.PATH;
    if (before.over === undefined) delete process.env.HERDR_WORLD_TESTS_OVER;
    else process.env.HERDR_WORLD_TESTS_OVER = before.over;
    rmSync(bin, { recursive: true, force: true });
  });
  const log = join(bin, 'input');
  writeFileSync(join(bin, 'screen'), frame('idle', 'Ready.'));
  writeFileSync(join(bin, 'hwtestagent'), `#!/bin/bash\nexec -a claude ${process.execPath} ${fileURLToPath(new URL('../tests/tmux-agent.mjs', import.meta.url))} ${join(bin, 'screen')} ${log} "$TMUX_PANE"\n`);
  chmodSync(join(bin, 'hwtestagent'), 0o700);
  process.env.PATH = `${bin}:${process.env.PATH}`;
  process.env.HERDR_WORLD_TESTS_OVER = 'tmux';

  const { base, over } = await fixture(t);
  // A new pane's shell must keep the PATH it is given: a login shell would put its own first.
  over.tmux('set-option', '-g', 'default-command', 'bash --noprofile --norc');
  const { until } = await connect(t, base);
  await until((agent) => agent.dialog?.question === 'Read A?');
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)[1];
  const post = async (path, body) => {
    const answer = await fetch(base + path, { method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' }, body: JSON.stringify({ machine: 'demo', ...body }) });
    return { status: answer.status, ...(await answer.json()) };
  };
  // The bridge answers a new space or session as soon as its agent is up; its picture of the
  // machine has it a poll later, as the page learns of it. Ask again until it is there.
  const once = async (path, body) => {
    for (let tries = 0; ; tries += 1) {
      const answer = await post(path, body);
      if (answer.status !== 404 || tries > 40) return answer;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };
  const sessions = () => over.tmux('list-sessions', '-F', '#{session_name}').trim().split('\n');
  const panes = () => over.tmux('list-panes', '-a', '-F', '#{pane_id} #{session_name}/#{window_index} #{window_name}').trim().split('\n');

  // A new space: a tmux session named for its folder, its shell sent there, the launcher typed.
  const space = await post('/api/open', { ship: 'mule', folder: '~/sample', launcher: 'hwtestagent' });
  assert.deepEqual([space.status, space.key, space.waiting], [200, 'demo/w2:p1', false], space.error);
  assert.deepEqual(sessions(), ['Synthetic', 'sample']);
  // A new session beside the second agent: a window in its tmux session, in its folder.
  const session = await post('/api/open', { pane: 'w1:p2', launcher: 'hwtestagent' });
  assert.deepEqual([session.status, session.key], [200, 'demo/w1:p3'], session.error);
  const added = panes().find((line) => line.includes(' Synthetic/2 '));
  assert.ok(added, 'a third window in the first tmux session');
  const paneId = added.split(' ')[0];
  assert.equal(over.tmux('display-message', '-p', '-t', paneId, '#{pane_current_path}').trim(), over.tmux('display-message', '-p', '-t', over.made.panes.get('w1:p2').id, '#{pane_current_path}').trim());

  // Names go to tmux: the session's, and the window's.
  assert.equal((await once('/api/rename', { workspace: 'w2', name: 'Parser work' })).status, 200);
  assert.equal((await once('/api/rename', { pane: 'w1:p3', name: 'Left hand' })).status, 200);
  assert.deepEqual(sessions(), ['Parser work', 'Synthetic']);
  assert.ok(panes().includes(`${paneId} Synthetic/2 Left hand`));

  // A reply is typed into that pane and no other, and its screen is read back.
  const reply = await post('/api/prompt', { pane: 'w1:p3', text: 'hello there' });
  assert.equal(reply.status, 200, reply.error);
  const read = await (await fetch(`${base}/api/read?machine=demo&pane=w1:p3`, { headers: { 'x-herdr-world': token } })).json();
  assert.match(read.text, /Ready\./);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepEqual(over.inputs(), []);
  assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)), [{ cmd: 'prompt', pane: paneId, args: ['hello there'] }]);
  // A typed reply is refused at a question, by the bridge and before it by nothing else.
  assert.equal((await post('/api/prompt', { pane: 'w1:p1', text: 'yes' })).status, 409);

  // Closing the session ends its pane in tmux.
  assert.equal((await post('/api/close', { pane: 'w1:p3' })).status, 400, 'not without being sure');
  assert.equal((await post('/api/close', { pane: 'w1:p3', sure: true })).status, 200);
  assert.ok(!panes().some((line) => line.startsWith(`${paneId} `)));
});
