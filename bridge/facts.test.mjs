// Reading what an agent has changed, against real git in a scratch folder. The project is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseFacts, readFactsHere, quoted, factsCommand, FACTS_SCRIPT, FILES } from './facts.mjs';

function repo(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'facts-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const folder = path.join(dir, "it's a project");     // a quote and spaces in the name, on purpose
  mkdirSync(folder);
  const git = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=Made Up', '-c', 'user.email=made@up.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  writeFileSync(path.join(folder, 'a.txt'), 'one\ntwo\n');
  writeFileSync(path.join(folder, 'b.txt'), 'gone soon\n');
  git('add', '.');
  git('commit', '-q', '-m', 'A made-up first commit');
  return { dir, folder, git };
}

test('a folder\'s branch, changed and new files and the size of the change are read, and nothing is written', async (t) => {
  const { folder, git } = repo(t);
  git('checkout', '-q', '-b', 'feature/made-up');
  writeFileSync(path.join(folder, 'a.txt'), 'one\n2\nthree\n');
  rmSync(path.join(folder, 'b.txt'));
  writeFileSync(path.join(folder, 'new file.md'), 'new\n');
  const index = statSync(path.join(folder, '.git', 'index')).mtimeMs;
  const before = readFileSync(path.join(folder, '.git', 'index'));
  const facts = await readFactsHere(folder);
  assert.deepEqual([facts.repo, facts.root, facts.main, facts.branch, facts.ahead, facts.changed, facts.untracked, facts.insertions, facts.deletions, facts.last],
    ["it's a project", folder, folder, 'feature/made-up', 0, 2, 1, 2, 2, 'A made-up first commit']);
  assert.deepEqual(facts.files, [{ state: 'changed', path: 'a.txt' }, { state: 'deleted', path: 'b.txt' }, { state: 'new', path: 'new file.md' }]);
  assert.equal(statSync(path.join(folder, '.git', 'index')).mtimeMs, index, 'git status did not refresh the index');
  assert.deepEqual(readFileSync(path.join(folder, '.git', 'index')), before);
});

test('a worktree names the main checkout, where the repository\'s local settings are kept', async (t) => {
  const { dir, folder, git } = repo(t);
  const tree = path.join(dir, 'tree');
  git('worktree', 'add', '-q', '-b', 'side', tree);
  const facts = await readFactsHere(path.join(tree));
  assert.deepEqual([facts.root, facts.main, facts.branch], [tree, folder, 'side']);
});

test('a folder outside a repository, one that is not there and one with an unusable name each say so', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'facts-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(await readFactsHere(dir), { repo: '' });
  assert.deepEqual(await readFactsHere(path.join(dir, 'nowhere')), { error: 'the folder is not there' });
  assert.deepEqual(await readFactsHere('relative/path'), { error: 'the folder has a name the bridge will not use' });
  assert.deepEqual(await readFactsHere('/a\nb'), { error: 'the folder has a name the bridge will not use' });
});

test('a repository\'s own hooks and helpers are not run for the bridge', async (t) => {
  const { dir, folder, git } = repo(t);
  const proof = path.join(dir, 'ran');
  const helper = path.join(dir, 'helper.sh');
  writeFileSync(helper, `#!/bin/sh\ntouch '${proof.replace(/'/g, `'\\''`)}'\n`, { mode: 0o755 });
  git('config', 'core.fsmonitor', helper);
  git('config', 'diff.external', helper);
  writeFileSync(path.join(folder, 'a.txt'), 'changed\n');
  const facts = await readFactsHere(folder);
  assert.equal(facts.changed, 1);
  assert.throws(() => statSync(proof), 'neither the file-watcher hook nor the external diff ran');
});

test('only a quoted folder goes into the command for another machine, and the script holds no quote of its own', () => {
  assert.equal(quoted("/srv/it's here"), "'/srv/it'\\''s here'");
  assert.equal(factsCommand('/srv/app; rm -rf ~'), "sh -s -- '/srv/app; rm -rf ~'");
  assert.equal(factsCommand('~/app'), null);
  assert.equal(factsCommand('/srv/$(reboot)'), "sh -s -- '/srv/$(reboot)'");
  // The command the far side runs is one shell word after `--`: the folder cannot end it.
  const word = quoted("/x'; touch /tmp/pwned; '");
  assert.equal(execFileSync('sh', ['-c', `printf %s ${word}`], { encoding: 'utf8' }), "/x'; touch /tmp/pwned; '");
  assert.equal(FACTS_SCRIPT.includes("'"), false);
});

test('what git printed is read line by line, and a long list of files is counted, not shown whole', () => {
  const status = ['## main...origin/main [ahead 2, behind 1]', ...Array.from({ length: 20 }, (_, i) => ` M src/file-${i}.js`), '?? notes.md'].join('\n');
  const facts = parseFacts(`--top\n/srv/app\n--common\n/srv/app/.git\n--status\n${status}\n--stat\n 20 files changed, 310 insertions(+), 4 deletions(-)\n--last\nTidy up\n--end\n`);
  assert.deepEqual([facts.branch, facts.ahead, facts.behind, facts.changed, facts.untracked, facts.insertions, facts.deletions, facts.files.length, facts.more], ['main', 2, 1, 20, 1, 310, 4, FILES, 9]);
  assert.deepEqual(parseFacts('--top\n/srv/app\n--common\n/srv/app/.git\n--status\n## HEAD (no branch)\n--stat\n--last\nx\n--end\n').branch, '');
  assert.deepEqual(parseFacts('--top\n/srv/app\n--common\n\n--status\n## No commits yet on main\n?? a\n--stat\n--last\n--end\n').branch, 'main');
  assert.deepEqual(parseFacts('--top\n/srv/app\n--comm'), { error: 'git gave no whole answer' });
  assert.deepEqual(parseFacts(''), { error: 'git gave no whole answer' });
});
