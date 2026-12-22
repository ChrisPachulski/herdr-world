// Quick feedback for bridge and session changes, or the full geometry and flight suite, with the
// pilots' clearance against their ships' real hulls (tests/clearance.test.mjs).
// Keep the test fleet independent of any machine's saved configuration.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const suite = process.argv[2] ?? 'fast';
const fast = new Set(['answer-keys', 'corner', 'desk', 'drafts', 'fleet', 'founder', 'graphics', 'screen', 'sessions', 'turns', 'words', 'people/cast']);
const tests = (dir) => readdirSync(join(root, dir), { recursive: true })
  .filter((file) => file.endsWith('.test.mjs'))
  .filter((file) => suite === 'all' || dir === 'bridge' || fast.has(file.slice(0, -'.test.mjs'.length)))
  .map((file) => join(dir, file));

if (!['fast', 'all'].includes(suite)) {
  console.error('Usage: node tests/run.mjs [fast|all] [options of node --test]');
  process.exitCode = 1;
} else {
  const files = [...tests('bridge'), ...tests('world'), ...tests('tests')].sort();
  console.log(`${suite} · ${files.length} test files`);
  const run = spawnSync(process.execPath, ['--test', ...process.argv.slice(3), ...files], {   // such as --test-concurrency=2
    cwd: root, stdio: 'inherit',
    env: { ...process.env, HERDR_WORLD_FLEET: join(root, 'fleet.example.json'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_KEEP: join(root, '.planning', 'test-keep') },
  });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
