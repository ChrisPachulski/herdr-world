// Checks on how `node bridge/service.mjs update` copies an origin that is not a git checkout:
// as it stands, but never over this machine's own fleet.json.
//
//   node --test bridge/service.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { rsyncArgs } from './service.mjs';

const hasRsync = (() => {
  try {
    execFileSync('rsync', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

// The audit of 2026-12-02: the copy kept out .git and .impeccable only, so the origin's own
// fleet.json overwrote this machine's.
test('the copy as it stands keeps out .git, .impeccable and the top-level fleet.json', () => {
  const args = rsyncArgs('someone@host:herdr-world/', '/here/herdr-world');
  const excluded = args.flatMap((word, at) => (args[at - 1] === '--exclude' ? [word] : []));
  assert.deepEqual(excluded, ['.git', '.impeccable', '/fleet.json']);
  assert.equal(args.at(-2), 'someone@host:herdr-world/');
  assert.equal(args.at(-1), `/here/herdr-world${path.sep}`);
  assert.equal(rsyncArgs('someone@host:herdr-world', '/here').at(-2), 'someone@host:herdr-world/', 'a folder given without its slash is still copied as its contents');
});

test('rsync with these words leaves this fleet.json alone and copies a deeper one', { skip: !hasRsync && 'rsync is not installed' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'herdr-world-update-'));
  try {
    const origin = path.join(dir, 'origin');
    const here = path.join(dir, 'here');
    for (const folder of [path.join(origin, '.git'), path.join(origin, 'world', 'ships'), here]) mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(origin, 'fleet.json'), 'theirs');
    writeFileSync(path.join(origin, '.git', 'HEAD'), 'ref');
    writeFileSync(path.join(origin, 'world', 'ships', 'fleet.json'), 'deeper');
    writeFileSync(path.join(origin, 'README.md'), 'new');
    writeFileSync(path.join(here, 'fleet.json'), 'mine');
    for (const from of [origin, `${origin}/`]) {
      execFileSync('rsync', rsyncArgs(from, here), { stdio: 'ignore' });
      assert.equal(readFileSync(path.join(here, 'fleet.json'), 'utf8'), 'mine', from);
      assert.equal(readFileSync(path.join(here, 'README.md'), 'utf8'), 'new', from);
      assert.equal(readFileSync(path.join(here, 'world', 'ships', 'fleet.json'), 'utf8'), 'deeper', from);
      assert.equal(existsSync(path.join(here, '.git')), false, from);
      assert.equal(existsSync(path.join(here, 'origin')), false, from);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
