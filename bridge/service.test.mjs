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
import { rsyncArgs, localArgs, LOCAL } from './service.mjs';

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

// 2026-12-31: a copy takes the original's last commit, and the ships' pilots and crew are not in a
// commit (world/people/.gitignore), so a copy had none until its folder was carried over by hand,
// and never heard of a change to it.
test('what the repository leaves out comes along too: the pilots and crew, as they stand at the original', () => {
  assert.deepEqual(LOCAL, ['world/people/cast']);
  const args = localArgs('someone@host:herdr-world/', '/here/herdr-world', 'world/people/cast');
  assert.equal(args.at(-2), 'someone@host:herdr-world/world/people/cast/');
  assert.equal(args.at(-1), `${path.join('/here/herdr-world', 'world/people/cast')}${path.sep}`);
  assert.ok(args.includes('--delete'), 'kept the same as the original\'s');
  assert.equal(localArgs('someone@host:herdr-world', '/here', 'world/people/cast').at(-2), 'someone@host:herdr-world/world/people/cast/', 'with or without the slash');
  assert.equal(localArgs('someone@host:', '/here', 'world/people/cast').at(-2), 'someone@host:world/people/cast/', 'an original that is the home folder itself');
});

test('rsync with these words makes that folder the original\'s and touches nothing beside it', { skip: !hasRsync && 'rsync is not installed' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'herdr-world-local-'));
  try {
    const origin = path.join(dir, 'origin');
    const here = path.join(dir, 'here');
    const [theirs, mine] = [path.join(origin, 'world', 'people', 'cast'), path.join(here, 'world', 'people', 'cast')];
    for (const folder of [theirs, mine]) mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(theirs, 'aboard.json'), 'seven');
    writeFileSync(path.join(theirs, 'new.glb'), 'model');
    writeFileSync(path.join(mine, 'aboard.json'), 'five');
    writeFileSync(path.join(mine, 'gone.glb'), 'old');
    writeFileSync(path.join(here, 'world', 'people', 'kept.js'), 'code');
    writeFileSync(path.join(here, 'fleet.json'), 'mine');
    execFileSync('rsync', localArgs(origin, here, LOCAL[0]), { stdio: 'ignore' });
    assert.equal(readFileSync(path.join(mine, 'aboard.json'), 'utf8'), 'seven');
    assert.equal(readFileSync(path.join(mine, 'new.glb'), 'utf8'), 'model');
    assert.equal(existsSync(path.join(mine, 'gone.glb')), false, 'what the original no longer has goes');
    assert.equal(readFileSync(path.join(here, 'world', 'people', 'kept.js'), 'utf8'), 'code');
    assert.equal(readFileSync(path.join(here, 'fleet.json'), 'utf8'), 'mine');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
