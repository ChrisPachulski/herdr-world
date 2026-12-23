// Reading a waiting agent's folder, against real git in a scratch folder. The project is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { placeOf } from './advice.mjs';
import { FACTS, NAMES, ROWS, factsCommand, factsOf } from './facts.mjs';

// As the bridge runs it (server.mjs, shellOn): /bin/sh is given the command, and the script on its standard input.
// `far` is the same for another machine: ssh hands its shell one line, which starts /bin/sh there.
const read = (folder, HOME = '/nowhere', far = false) => new Promise((resolve) => {
  const command = factsCommand(placeOf(folder));
  const child = execFile('/bin/sh', ['-c', far ? "/bin/sh -c '" + command.replace(/'/g, "'\\''") + "'" : command], { env: { ...process.env, HOME }, timeout: 20000 }, (error, stdout) => resolve(stdout));
  child.stdin.end(FACTS);
});

function repo(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'facts-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const folder = path.join(dir, 'a made-up project');     // spaces in the name, on purpose
  mkdirSync(folder);
  const git = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=Made Up', '-c', 'user.email=made@up.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  writeFileSync(path.join(folder, 'a.txt'), 'one\ntwo\n');
  writeFileSync(path.join(folder, 'b.txt'), 'gone soon\n');
  git('add', '.');
  git('commit', '-q', '-m', 'A made-up first commit');
  return { dir, folder, git };
}
// A helper that leaves a file behind when it is run.
function helper(dir, name, then = '') {
  const proof = path.join(dir, name + '-ran');
  const file = path.join(dir, name + '.sh');
  writeFileSync(file, '#!/bin/sh\ntouch "' + proof + '"\n' + then, { mode: 0o755 });
  return { proof, file };
}

test('a folder\'s branch and its changed and new files are read, from the home folder too, and nothing is written', async (t) => {
  const { dir, folder, git } = repo(t);
  git('checkout', '-q', '-b', 'feature/made-up');
  writeFileSync(path.join(folder, 'a.txt'), 'one\n2\nthree\n');
  rmSync(path.join(folder, 'b.txt'));
  writeFileSync(path.join(folder, 'new file.md'), 'new\n');
  const index = path.join(folder, '.git', 'index');
  const [stamp, before] = [statSync(index).mtimeMs, readFileSync(index)];
  const facts = factsOf(await read(folder));
  assert.deepEqual(facts, { branch: 'feature/made-up', ahead: 0, files: 3, names: ['a.txt', 'b.txt', 'new file.md'], added: 2, removed: 2 });
  assert.deepEqual(factsOf(await read('~/a made-up project', dir)), facts, 'a folder named from home is found by the shell there');
  assert.deepEqual([factsOf(await read(folder, dir, true)), factsOf(await read('~/a made-up project', dir, true))], [facts, facts], 'and the same through another machine\'s shell');
  assert.equal(statSync(index).mtimeMs, stamp, 'git status did not refresh the index');
  assert.deepEqual(readFileSync(index), before);
});

test('a folder outside a repository, and one that is not there, say nothing', async (t) => {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'facts-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(await read(dir), '');
  assert.equal(await read(path.join(dir, 'nowhere')), '');
  assert.equal(factsOf(''), null);
});

test('a repository\'s own file-watcher hook and external diff are not run for the bridge', async (t) => {
  const { dir, folder, git } = repo(t);
  const { proof, file } = helper(dir, 'hook');
  git('config', 'core.fsmonitor', file);
  git('config', 'diff.external', file);
  writeFileSync(path.join(folder, 'a.txt'), 'changed\n');
  execFileSync('git', ['-C', folder, 'status', '--porcelain'], { stdio: 'pipe' });
  assert.equal(existsSync(proof), true, 'the hook is a real one: git as it comes runs it');
  rmSync(proof);
  assert.equal(factsOf(await read(folder)).files, 1);
  assert.equal(existsSync(proof), false, 'neither the file-watcher hook nor the external diff ran');
});

test('a repository that names a filter of its own is not read at all, since git would run it', async (t) => {
  const { dir, folder, git } = repo(t);
  const { proof, file } = helper(dir, 'filter', 'cat\n');
  writeFileSync(path.join(folder, '.gitattributes'), '* filter=made-up\n');
  writeFileSync(path.join(folder, 'a.txt'), 'changed\n');
  assert.equal(factsOf(await read(folder)).files, 2, 'attributes alone run nothing');
  // Named in a file the repository's settings take in, where a look at those settings alone would miss it.
  writeFileSync(path.join(dir, 'more.cfg'), '[filter "made-up"]\n\tclean = ' + file + '\n');
  git('config', 'include.path', path.join(dir, 'more.cfg'));
  assert.equal(await read(folder), '');
  assert.equal(existsSync(proof), false, 'the filter did not run');
});

test('a filter the machine itself names is switched off for the read, so it takes no orders from the repository', async (t) => {
  const { dir, folder } = repo(t);
  const { proof, file } = helper(dir, 'machine-filter', 'cat\n');
  // The machine's own settings, as git-lfs writes them: here in a made-up home folder.
  writeFileSync(path.join(dir, '.gitconfig'), '[filter "made-up"]\n\tclean = ' + file + '\n\trequired = true\n');
  writeFileSync(path.join(folder, '.gitattributes'), '* filter=made-up\n');
  writeFileSync(path.join(folder, 'a.txt'), 'changed\n');
  execFileSync('git', ['-C', folder, 'status', '--porcelain'], { stdio: 'pipe', env: { ...process.env, HOME: dir } });
  assert.equal(existsSync(proof), true, 'the filter is a real one: git as it comes runs it');
  rmSync(proof);
  assert.equal(factsOf(await read(folder, dir)).files, 2);
  assert.equal(existsSync(proof), false, 'the machine\'s filter did not run');
});

test('a repository that says it is a partial clone is not read at all, since git would fetch what is missing by a way the repository names', async (t) => {
  const { dir, folder, git } = repo(t);
  const { proof, file } = helper(dir, 'fetch', 'exit 1\n');
  const blob = String(git('rev-parse', 'HEAD:a.txt')).trim();
  writeFileSync(path.join(folder, 'a.txt'), 'changed\n');
  // A made-up remote whose way in is the helper, and one file of the last commit gone missing.
  git('remote', 'add', 'origin', path.join(dir, 'made-up-remote'));
  git('config', 'remote.origin.uploadpack', file);
  git('config', 'remote.origin.promisor', 'true');
  git('config', 'extensions.partialClone', 'origin');
  rmSync(path.join(folder, '.git', 'objects', blob.slice(0, 2), blob.slice(2)));
  try { execFileSync('git', ['-C', folder, 'diff', '--shortstat', 'HEAD'], { stdio: 'pipe' }); } catch {}
  assert.equal(existsSync(proof), true, 'the fetch is a real one: git as it comes runs the helper');
  rmSync(proof);
  assert.equal(await read(folder), '');
  // And with the repository's word that it is partial taken out of the way of the first guard,
  // git is still told not to fetch.
  const script = FACTS.replace('extensions[.]partialclone|remote[.].*[.](promisor|partialclonefilter)', 'made-up-never');
  assert.notEqual(script, FACTS);
  await new Promise((resolve) => { const child = execFile('/bin/sh', ['-c', factsCommand(placeOf(folder))], { env: { ...process.env, HOME: '/nowhere' }, timeout: 20000 }, () => resolve()); child.stdin.end(script); });
  assert.equal(existsSync(proof), false, 'nothing was fetched');
});

test('only the folder, as one quoted word, is in the command, and the script holds no quote of its own', () => {
  assert.equal(factsCommand(placeOf('/srv/app')), "sh -s -- '/srv/app'");
  assert.equal(factsCommand(placeOf('~/my app')), "sh -s -- \"$HOME\"/'my app'");
  for (const folder of ['/srv/app; rm -rf ~', '/srv/$(reboot)', "/srv/it's", '/a\nb', 'relative/path']) assert.throws(() => placeOf(folder), /cannot use/);
  assert.equal(FACTS.includes("'"), false);
  for (const guard of ['--no-optional-locks', '--no-pager', 'core.fsmonitor=false', 'core.hooksPath=/dev/null', '--no-ext-diff', '--no-textconv', '--ignore-submodules=all']) assert.ok(FACTS.includes(guard), guard);
});

test('what git printed is read row by row, a long list is counted and cut, and half an answer is none', () => {
  const rows = (n) => Array.from({ length: n }, (_, i) => ' M src/file-' + i + '.js');
  const said = (status) => '--status\n' + status.join('\n') + '\n--stat\n 20 files changed, 310 insertions(+), 4 deletions(-)\n--end\n';
  const facts = factsOf(said(['## main...origin/main [ahead 2, behind 1]', ...rows(20), 'R  old name.js -> "new name.js"', '?? notes.md']));
  assert.deepEqual([facts.branch, facts.ahead, facts.files, facts.names.length, facts.added, facts.removed, facts.atLeast], ['main', 2, 22, NAMES, 310, 4, undefined]);
  assert.equal(factsOf(said(['## main', 'R  old name.js -> "new name.js"'])).names[0], 'new name.js');
  assert.equal(factsOf(said(['## HEAD (no branch)'])).branch, '');
  assert.equal(factsOf(said(['## No commits yet on main', '?? a'])).branch, 'main');
  assert.deepEqual([factsOf(said(['## main', ...rows(ROWS + 1)])).files, factsOf(said(['## main', ...rows(ROWS + 1)])).atLeast], [ROWS, true]);
  assert.deepEqual(factsOf(said(['## ' + 'x'.repeat(500), ' M a\x1b[31mb.js'])), { branch: 'x'.repeat(120), ahead: 0, files: 1, names: ['a [31mb.js'], added: 310, removed: 4 });
  assert.equal(factsOf('--status\n## main\n M a.js\n--stat\n'), null, 'cut off before its end');
  assert.equal(factsOf('--status\n--stat\n--end\n'), null);
});
