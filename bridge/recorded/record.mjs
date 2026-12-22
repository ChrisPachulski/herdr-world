// Records what a real Herdr answers to every call the bridge makes of it.
//
//   node bridge/recorded/record.mjs <a released herdr binary>
//
// It starts that Herdr headless in a home of its own (bridge/recorded/real.mjs), makes a
// workspace, runs the made-up stand-in agent in a pane (tests/standin/claude), and then makes
// each of the bridge's sixteen calls and a few that fail, as bridge/herdr.mjs words them. What
// each printed and how it ended is written to bridge/recorded/herdr-<version>.json, with the
// scratch home's path written as <home> and nothing else changed.
// bridge/herdr.test.mjs holds the adapter to that file.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startReal, eventually, STANDIN } from './real.mjs';

const bin = process.argv[2];
if (!bin) {
  console.error('Usage: node bridge/recorded/record.mjs <a released herdr binary>');
  process.exit(1);
}
const real = await startReal(path.resolve(bin));
const calls = [];
const pane = (out) => JSON.parse(out.stdout).result;
try {
  const record = async (call, argv, note) => {
    const out = await real.run(argv);
    calls.push({ call, ...(note && { note }), argv, code: out.code, stdout: out.stdout, stderr: out.stderr });
    return out;
  };
  const version = (await record('version', ['--version'])).stdout.trim().split(' ').pop();
  await record('machines', ['machine', 'list', '--json'], 'no machine is saved in the scratch home');
  await record('snapshot', ['api', 'snapshot'], 'before anything is open');
  const space = pane(await record('spaceCreate', ['workspace', 'create', '--label', 'Made Up Space', '--no-focus']));
  const first = space.root_pane.pane_id;
  await record('paneGet', ['pane', 'get', first], 'a shell: no agent in it');
  const log = path.join(real.home, 'keys.log');
  await record('paneRun', ['pane', 'run', first, `STANDIN_LOG=${log} ${STANDIN}`], 'starts the made-up stand-in agent');
  await eventually(async () => JSON.parse((await real.run(['pane', 'get', first])).stdout).result.pane.agent_status === 'blocked');
  await record('paneGet', ['pane', 'get', first], 'the stand-in at its made-up question: Herdr itself calls it claude and blocked');
  await record('snapshot', ['api', 'snapshot'], 'one workspace, one agent waiting');
  await record('paneRead', ['pane', 'read', first, '--source', 'visible', '--lines', '8']);
  await record('read', ['agent', 'read', first, '--source', 'visible', '--lines', '120']);
  await record('read', ['agent', 'read', first, '--source', 'recent-unwrapped', '--lines', '60', '--format', 'ansi'], 'with the terminal\'s styling');
  await record('prompt', ['agent', 'prompt', first, 'a made-up reply'], 'refused: the agent is at a dialog');
  await record('keys', ['agent', 'send-keys', first, 'down'], 'moves the pointer');
  await record('keys', ['agent', 'send-keys', first, '1'], 'answers the made-up question');
  await eventually(() => readFileSync(log, 'utf8').includes('31'));
  await eventually(async () => JSON.parse((await real.run(['pane', 'get', first])).stdout).result.pane.agent_status !== 'blocked', 15000).catch(() => {});
  await record('paneGet', ['pane', 'get', first], 'after the answer');
  await record('prompt', ['agent', 'prompt', first, 'a made-up reply'], 'to the stand-in at rest');
  await record('prompt', ['agent', 'prompt', first, ' -a reply that starts with a dash'], 'the leading space the bridge puts before a dash');
  const tab = pane(await record('tabCreate', ['tab', 'create', '--workspace', space.workspace.workspace_id, '--cwd', real.home, '--no-focus']));
  await record('tabRename', ['tab', 'rename', tab.tab.tab_id, 'Made Up Tab']);
  await record('paneRename', ['pane', 'rename', tab.root_pane.pane_id, 'Made Up Pane']);
  await record('paneRename', ['pane', 'rename', tab.root_pane.pane_id, '--clear'], 'hands the name back');
  await record('spaceRename', ['workspace', 'rename', space.workspace.workspace_id, 'Made Up Again']);
  await record('snapshot', ['api', 'snapshot'], 'two tabs, one of them a shell');
  await record('tabClose', ['tab', 'close', tab.tab.tab_id]);
  await record('paneGet', ['pane', 'get', 'w9:p9'], 'a pane that is not there');
  await record('read', ['agent', 'read', 'w9:p9', '--source', 'visible', '--lines', '5'], 'an agent that is not there');
  await record('snapshot', ['--machine', 'nosuch', 'api', 'snapshot'], 'a machine that is not saved');
  await record('paneClose', ['pane', 'close', first], 'the workspace goes with its last pane');
  const second = pane(await record('spaceCreate', ['workspace', 'create', '--label', 'Made Up Two', '--no-focus']));
  await record('spaceClose', ['workspace', 'close', second.workspace.workspace_id]);
  const scrub = (text) => text.split(real.home).join('<home>').split(path.dirname(STANDIN)).join('<standin>');
  const file = fileURLToPath(new URL(`herdr-${version}.json`, import.meta.url));
  const body = {
    what: `What the released Herdr ${version} binary printed for each call the bridge makes, recorded by bridge/recorded/record.mjs. The workspace, the agent and its question are made up (tests/standin/claude).`,
    herdr: version, platform: `${process.platform} ${process.arch}`, recorded: new Date().toISOString().slice(0, 10),
    keys: readFileSync(log, 'utf8').trim().split('\n'),
    calls: calls.map((entry) => ({ ...entry, argv: entry.argv.map(scrub), stdout: scrub(entry.stdout), stderr: scrub(entry.stderr) })),
  };
  writeFileSync(file, `${JSON.stringify(body, null, 1)}\n`);
  console.log(`recorded ${calls.length} calls of Herdr ${version} in ${file}`);
} finally {
  await real.stop();
}
