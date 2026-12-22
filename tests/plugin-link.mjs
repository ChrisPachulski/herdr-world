// The Herdr plugin, held to a real Herdr: the manifest linked, its actions listed, its demo
// pane opened, and the bridge that pane runs found answering.
//
//   node tests/plugin-link.mjs <a released herdr binary>
//
// It links this checkout as a local plugin (`herdr plugin link`), which is how Herdr checks a
// manifest without fetching anything, in a scratch home of its own (bridge/recorded/real.mjs).
// What `herdr plugin install owner/repo` adds to that, the clone from GitHub and the build
// step, is not run here.
import { createServer } from 'node:net';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startReal, eventually } from '../bridge/recorded/real.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) {
  console.error('Usage: node tests/plugin-link.mjs <a released herdr binary>');
  process.exit(1);
}
const socket = createServer();
socket.listen(0, '127.0.0.1');
await once(socket, 'listening');
const port = Number(process.env.PORT) || socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const real = await startReal(path.resolve(process.argv[2]), { PORT: String(port) });
let failed = false;
const must = (ok, what) => {
  console.log(`${ok ? 'ok' : 'FAILED'}: ${what}`);
  failed ||= !ok;
};
const json = (out) => {
  try {
    return JSON.parse(out.stdout).result;
  } catch {
    return null;
  }
};
try {
  const linked = await real.run(['plugin', 'link', root]);
  must(linked.code === 0 && json(linked)?.plugin?.enabled === true, `Herdr linked the plugin from its manifest${linked.code ? `: ${(linked.stderr || linked.stdout).trim()}` : ''}`);
  const actions = json(await real.run(['plugin', 'action', 'list', '--plugin', 'herdr-world']))?.actions ?? [];
  must(actions.map((action) => action.action_id).sort().join(' ') === 'demo open', `it lists the plugin's two actions (${actions.map((action) => action.action_id).join(', ')})`);
  await real.run(['workspace', 'create', '--label', 'Made Up', '--no-focus']);
  const opened = await real.run(['plugin', 'pane', 'open', '--plugin', 'herdr-world', '--entrypoint', 'demo', '--no-focus']);
  must(opened.code === 0 && json(opened)?.plugin_pane?.pane?.label === 'herdr-world demo', 'it opened the plugin\'s demo pane');
  const status = await eventually(() => fetch(`http://127.0.0.1:${port}/`).then((response) => response.status).catch(() => null), 20000).catch(() => null);
  must(status === 200, `the bridge that pane runs serves the demo fleet's page on port ${port}`);
  await real.run(['plugin', 'action', 'invoke', 'herdr-world.demo']);
  const log = await eventually(async () => (json(await real.run(['plugin', 'log', 'list', '--plugin', 'herdr-world', '--limit', '1']))?.logs ?? []).find((entry) => entry.status !== 'running'), 20000).catch(() => null);
  must(log?.status === 'succeeded' && log.stdout.includes(`http://127.0.0.1:${port}`), `its demo action found that bridge and named its address (${log?.status}: ${(log?.stdout || log?.stderr || '').trim()})`);
  for (const pane of json(await real.run(['api', 'snapshot']))?.snapshot.panes ?? []) await real.run(['pane', 'close', pane.pane_id]);
} finally {
  await real.stop();
}
process.exit(failed ? 1 : 0);
