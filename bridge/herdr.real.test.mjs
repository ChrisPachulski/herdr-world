// The bridge held to a real, released Herdr: no stand-in for Herdr anywhere in this file.
//
//   HERDR_REAL_BIN=<a released herdr binary> node --test bridge/herdr.real.test.mjs
//
// Without HERDR_REAL_BIN every test here is skipped. With it, that Herdr is started headless
// in a home of its own (bridge/recorded/real.mjs), and the only made-up thing is the agent:
// tests/standin/claude, a script that draws a permission prompt and writes down the keys it
// gets. Herdr itself decides that it is an agent and that it is waiting; the bridge reads its
// question through Herdr, sends the owner's answer through Herdr, and the script's own log
// shows the key arrived. CI runs this against Herdr 0.9.5 on Linux and macOS
// (.github/workflows/ci.yml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';
import { createHerdr, reason, snapshotProblem } from './herdr.mjs';
import { startReal, eventually, STANDIN } from './recorded/real.mjs';
import { startBridge } from '../tests/fixture.mjs';

const bin = process.env.HERDR_REAL_BIN ? path.resolve(process.env.HERDR_REAL_BIN) : null;
const skip = bin ? false : 'set HERDR_REAL_BIN to a released herdr binary to run this';
const logged = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : []);

test('the adapter makes every one of its calls of a real Herdr, and a key reaches the pane', { skip }, async (t) => {
  const real = await startReal(bin);
  t.after(real.stop);
  // The adapter starts `herdr` with this process's own environment.
  Object.assign(process.env, real.env);
  const log = path.join(real.home, 'keys.log');
  const herdr = createHerdr({ bin });
  const found = await herdr.probe();
  assert.equal(found.kind, 'classic');
  assert.notEqual(found.state, 'unknown', found.why ?? '');
  assert.deepEqual(await herdr.machines(), []);
  assert.deepEqual((await herdr.snapshot(null, 20000)).workspaces, []);
  const space = await herdr.spaceCreate({ name: 'Made Up Space' }, null, 20000);
  const pane = space.root_pane.pane_id;
  assert.deepEqual(await herdr.paneGet(pane, null), { agent: null, status: 'unknown' });
  await herdr.paneRun(pane, `STANDIN_LOG=${log} ${STANDIN}`, null, 20000);
  await eventually(async () => (await herdr.paneGet(pane, null)).status === 'blocked');
  const picture = await herdr.snapshot(null, 20000);
  assert.equal(snapshotProblem(picture), null);
  assert.deepEqual(picture.agents.map((agent) => [agent.pane_id, agent.agent, agent.agent_status]), [[pane, 'claude', 'blocked']]);
  assert.equal(picture.workspaces[0].label, 'Made Up Space');
  assert.match(await herdr.read(pane, { source: 'visible', lines: 120 }, null), /Do you want to proceed\?\n ❯ 1\. Yes/);
  assert.match(await herdr.paneRead(pane, 8, null), /1\. Yes/);
  await assert.rejects(herdr.prompt(pane, 'a made-up reply', null, 20000), (error) => /blocked/.test(reason(error)));
  await herdr.keys(pane, ['down'], null, 20000);
  await herdr.keys(pane, ['1'], null, 20000);
  await eventually(() => logged(log).includes('31'));
  assert.deepEqual(logged(log).slice(0, 4), ['1b', '5b', '42', '31'], 'Down, then 1, as a terminal sends them');
  await eventually(async () => (await herdr.paneGet(pane, null)).status === 'idle');
  await herdr.prompt(pane, '-a made-up reply that starts with a dash', null, 20000);
  await eventually(() => logged(log).some((line) => line.startsWith('line: ')));
  assert.equal(logged(log).find((line) => line.startsWith('line: ')), 'line:  -a made-up reply that starts with a dash', 'typed as words, behind the space the adapter puts before a dash');
  const tab = await herdr.tabCreate({ workspace: space.workspace.workspace_id, cwd: real.home }, null, 20000);
  await herdr.tabRename(tab.tab.tab_id, 'Made Up Tab', null, 20000);
  await herdr.paneRename(tab.root_pane.pane_id, 'Made Up Pane', null, 20000);
  await herdr.spaceRename(space.workspace.workspace_id, 'Made Up Again', null, 20000);
  const named = await herdr.snapshot(null, 20000);
  assert.equal(named.workspaces[0].label, 'Made Up Again');
  assert.equal(named.tabs.find((entry) => entry.tab_id === tab.tab.tab_id).label, 'Made Up Tab');
  assert.equal(named.panes.find((entry) => entry.pane_id === tab.root_pane.pane_id).label, 'Made Up Pane');
  await herdr.paneRename(tab.root_pane.pane_id, null, null, 20000);
  assert.equal((await herdr.snapshot(null, 20000)).panes.find((entry) => entry.pane_id === tab.root_pane.pane_id).label ?? null, null);
  await herdr.tabClose(tab.tab.tab_id, null, 20000);
  await herdr.paneClose(pane, null, 20000);
  assert.deepEqual((await herdr.snapshot(null, 20000)).workspaces, [], 'the workspace went with its last pane');
  const second = await herdr.spaceCreate({ name: 'Made Up Two' }, null, 20000);
  await herdr.spaceClose(second.workspace.workspace_id, null, 20000);
  assert.deepEqual((await herdr.snapshot(null, 20000)).workspaces, []);
});

test('the whole bridge on a real Herdr: a question read, answered from the page\'s side, a reply typed, a session started, renamed and closed', { skip }, async (t) => {
  // Every pane's shell finds the stand-in as `claude`, the launcher the page will type, and
  // every stand-in writes to the one log, named by where the server's home turns out to be.
  const again = await startReal(bin, { PATH: `${path.dirname(STANDIN)}:${process.env.PATH}` });
  t.after(again.stop);
  const log = path.join(again.home, 'keys.log');
  const example = JSON.parse(readFileSync(new URL('../fleet.example.json', import.meta.url), 'utf8'));
  const fleet = path.join(again.home, 'fleet.json');
  writeFileSync(fleet, JSON.stringify({ ...example, names: false, machines: [{ ...example.machines[0], id: 'here', name: 'HERE', short: 'HERE', bridge: undefined, match: [hostname().split('.')[0].toLowerCase()] }] }));
  const space = JSON.parse((await again.run(['workspace', 'create', '--label', 'Made Up Space', '--no-focus'])).stdout).result;
  await again.run(['pane', 'run', space.root_pane.pane_id, `export STANDIN_LOG=${log}; claude`]);
  const bridge = await startBridge(t, { env: { ...again.env, HERDR_BIN: bin, HERDR_WORLD_NAMES: 'off', HERDR_WORLD_FLEET: fleet, HERDR_WORLD_KEEP: path.join(again.home, 'keep') } });
  const agents = (state) => state.machines[0].workspaces.flatMap((item) => item.agents);
  const asked = await bridge.until((state) => agents(state).find((agent) => agent.dialog?.revision));
  assert.match(bridge.said(), /speaking to Herdr \d+\.\d+\.\d+ through/);
  assert.deepEqual([asked.pane, asked.status, asked.kind], [space.root_pane.pane_id, 'blocked', 'claude']);
  assert.equal(asked.dialog.question, 'Do you want to proceed?');
  assert.equal(asked.dialog.wants, 'Bash command\nrm -rf build/made-up\nRemove the made-up build output');
  assert.deepEqual(asked.dialog.options.map((option) => [option.key, option.label]), [['1', 'Yes'], ['2', 'No, and tell Claude what to do differently (esc)']]);
  // A typed reply is refused at a question; an answer for another question is refused; the one shown is sent.
  assert.equal((await bridge.post('/api/prompt', { machine: 'here', pane: asked.pane, text: 'hello' })).status, 409);
  assert.equal((await bridge.post('/api/keys', { machine: 'here', pane: asked.pane, keys: ['1'], seq: asked.seq, revision: 'another' })).status, 409);
  assert.deepEqual(logged(log), []);
  const sent = await bridge.post('/api/keys', { machine: 'here', pane: asked.pane, keys: ['1'], seq: asked.seq, revision: asked.dialog.revision });
  assert.equal(sent.status, 200, await sent.text());
  await eventually(() => logged(log).includes('31'));
  assert.deepEqual(logged(log), ['31'], 'the one key the owner chose, and nothing else, reached the pane');
  const rested = await bridge.until((state) => agents(state).find((agent) => agent.pane === asked.pane && ['idle', 'done'].includes(agent.status)));
  const replied = await bridge.post('/api/prompt', { machine: 'here', pane: rested.pane, text: 'a made-up reply', confirmFocused: true });
  assert.equal(replied.status, 200, await replied.text());
  await eventually(() => logged(log).includes('line: a made-up reply'));
  // A new session beside it, with the launcher typed into a new tab by name.
  const opened = await bridge.post('/api/open', { machine: 'here', workspace: space.workspace.workspace_id, launcher: 'claude' });
  const made = await opened.json();
  assert.equal(opened.status, 200, JSON.stringify(made));
  const pane = made.key.split('/')[1];
  // Herdr lists the new program as an agent at once and reads its screen as waiting a moment later.
  await bridge.until((state) => agents(state).find((agent) => agent.pane === pane && agent.status === 'blocked'));
  const renamed = await bridge.post('/api/rename', { machine: 'here', pane, name: 'Made Up Second' });
  assert.equal(renamed.status, 200, await renamed.text());
  const shown = await bridge.until((state) => agents(state).find((agent) => agent.pane === pane && agent.tab?.label === 'Made Up Second'));
  assert.equal(shown.status, 'blocked');
  assert.equal((await bridge.post('/api/close', { machine: 'here', pane, sure: true, confirmFocused: true })).status, 200);
  await bridge.until((state) => (agents(state).some((agent) => agent.pane === pane) ? null : state));
});
