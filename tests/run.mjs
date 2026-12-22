// Quick feedback for bridge and session changes, or the full geometry and flight suite, with the
// pilots' clearance against their ships' real hulls (tests/clearance.test.mjs).
// Keep the test fleet independent of any machine's saved configuration.
// `tmux` runs the bridge's tests with the test fleet stood up in a real tmux server and the
// bridge given bridge/herdr-tmux.mjs as its herdr command (tests/tmux-fixture.mjs).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const suite = process.argv[2] ?? 'fast';
const fast = new Set(['answer-keys', 'audition', 'corner', 'desk', 'queue', 'drafts', 'fleet', 'founder', 'graphics', 'screen', 'sessions', 'sound', 'turns', 'words', 'people/cast', 'ships/sound/foundry']);
const tests = (dir) => readdirSync(join(root, dir), { recursive: true })
  .filter((file) => file.endsWith('.test.mjs'))
  .filter((file) => (suite === 'tmux' ? dir === 'bridge' : suite === 'all' || dir === 'bridge' || dir === 'bin' || dir === 'docs' || fast.has(file.slice(0, -'.test.mjs'.length))))
  .map((file) => join(dir, file));

if (!['fast', 'all', 'tmux'].includes(suite)) {
  console.error('Usage: node tests/run.mjs [fast|all|tmux]');
  process.exitCode = 1;
} else {
  const files = [...tests('bin'), ...tests('bridge'), ...tests('docs'), ...tests('world'), ...tests('tests')].sort();
  console.log(`${suite} · ${files.length} test files`);
  const run = spawnSync(process.execPath, ['--test', ...files], {
    cwd: root, stdio: 'inherit',
    env: { ...process.env, HERDR_WORLD_FLEET: join(root, 'fleet.example.json'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_KEEP: join(root, '.planning', 'test-keep'), ...(suite === 'tmux' && { HERDR_WORLD_TESTS_OVER: 'tmux' }) },
  });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
