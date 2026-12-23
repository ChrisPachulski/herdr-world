// Standing rules: what is proposed from the log, what a rule set would have done over it, and
// what is written into a settings file. Every machine, folder and question here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fold } from './waits.mjs';
import { propose, replay, askedSince, bashCommand, risky, claudeRule, codexRule, mergeAllow, settingsFile, readSettings, WHERE_SCRIPT, READ_SCRIPT, WRITE_SCRIPT, LEAST } from './rules.mjs';

const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime();
const DAY = 86400000;
const options = (command, folder) => [['1', 'Yes'], ['2', `Yes, and don't ask again for ${command.split(' ').slice(0, 2).join(' ')} commands in ${folder}`], ['3', 'No, and tell Claude what to do differently (esc)']];
let n = 0;
// One made-up wait as a bridge would log it: asked `command` in `cwd`, answered with `key` on
// this page (or, with no key, in the terminal).
function waited({ machine = 'studio', cwd = '/home/me/src/billing', kind = 'claude', command = 'npm test', at = T0, key = '1', wants }) {
  n += 1;
  const id = `${machine}/w1:p1#${n}`;
  const q = `${kind}:${command}:${cwd}`;
  const opts = options(command, cwd);
  return [
    { t: 'wait', id, at, machine, pane: 'w1:p1', seq: n, kind, cwd, folder: cwd.replace('/home/me', '~'), by: 'tower' },
    { t: 'ask', id, at: at + 1000, q, question: 'Do you want to proceed?', options: opts, wants: wants ?? `Bash command\n${command}\nA made-up reason`, by: 'tower' },
    ...(key ? [{ t: 'answer', id, at: at + 60000, key, label: key === 'esc' ? 'Cancel' : opts.find(([k]) => k === key)[1], via: 'desk', q, by: 'tower' }] : []),
    { t: 'end', id, at: at + 61000, to: 'working', by: 'tower' },
  ];
}
const week = { from: T0 - 7 * DAY, to: T0 + DAY };

test('a command asked three times and answered Yes each time is proposed, in plain words', () => {
  const waits = fold([0, 1, 2, 3].flatMap((i) => waited({ at: T0 - i * DAY })));
  const [rule, ...rest] = propose(waits, week);
  assert.equal(rest.length, 0);
  assert.deepEqual([rule.machine, rule.kind, rule.tool, rule.cwd, rule.command, rule.rule, rule.yes, rule.asked], ['studio', 'claude', 'Claude Code', '/home/me/src/billing', 'npm test', 'Bash(npm test)', 4, 4]);
  assert.equal(rule.words, 'In ~/src/billing, let Claude Code run \u201cnpm test\u201d without asking.');
  assert.equal(rule.basis, 'Asked 4 times in the last 7 days. You answered Yes every time, and never No.');
  assert.equal(LEAST, 3);
  assert.deepEqual(propose(fold([0, 1].flatMap((i) => waited({ at: T0 - i * DAY }))), week), [], 'twice is not yet a habit');
});

test('one refusal, in any week of the log read, and the rule is not proposed', () => {
  const events = [...[0, 1, 2, 3, 4].flatMap((i) => waited({ at: T0 - i * DAY })), ...waited({ at: T0 - 5 * DAY, key: '3' })];
  assert.deepEqual(propose(fold(events), week), []);
  assert.deepEqual(propose(fold([...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY })), ...waited({ at: T0 - 3 * DAY, key: 'esc' })]), week), []);
});

test('a rule is for one command in one folder on one machine for one tool', () => {
  const events = [
    ...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY })),
    ...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY, cwd: '/home/me/src/docs' })),
    ...[0, 1].flatMap((i) => waited({ at: T0 - i * DAY, machine: 'laptop' })),
    ...[0, 1].flatMap((i) => waited({ at: T0 - i * DAY, command: 'npm test --watch' })),
    ...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY, kind: 'codex', command: 'cargo test' })),
  ];
  const rules = propose(fold(events), week);
  assert.deepEqual(rules.map((rule) => [rule.machine, rule.cwd, rule.kind, rule.command]).sort(), [
    ['studio', '/home/me/src/billing', 'claude', 'npm test'],
    ['studio', '/home/me/src/billing', 'codex', 'cargo test'],
    ['studio', '/home/me/src/docs', 'claude', 'npm test'],
  ]);
  assert.equal(rules.find((rule) => rule.kind === 'codex').rule, 'prefix_rule(pattern = ["cargo", "test"], decision = "allow")');
});

test('answers given in a terminal count neither for nor against, and are said', () => {
  const events = [...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY })), ...[3, 4].flatMap((i) => waited({ at: T0 - i * DAY, key: null }))];
  const [rule] = propose(fold(events), week);
  assert.deepEqual([rule.yes, rule.unknown, rule.asked], [3, 2, 5]);
  assert.equal(rule.basis, 'Asked 5 times in the last 7 days. You answered Yes 3 times here, and never No. 2 more were answered in a terminal, where the log cannot see what was pressed.');
  assert.deepEqual(propose(fold([0, 1, 2, 3].flatMap((i) => waited({ at: T0 - i * DAY, key: null }))), week), [], 'what was only ever answered in a terminal proposes nothing');
});

test('commands that destroy, publish or reach out are never proposed, however often they were approved', () => {
  for (const command of ['rm -rf build', 'git push origin main', 'sudo make install', 'npm publish', 'terraform apply plan.bin', 'curl https://example.invalid/x', 'docker compose up -d db', 'git commit -m wip --no-verify', 'make deploy', 'npx prisma migrate deploy', 'gh pr merge 4']) {
    assert.equal(risky(command), true, command);
    assert.deepEqual(propose(fold([0, 1, 2, 3].flatMap((i) => waited({ at: T0 - i * DAY, command }))), week), [], command);
  }
  for (const command of ['npm test', 'npm run lint', 'pytest tests/unit -q', 'cargo build --release', 'go test ./...', 'git status', 'git diff', 'make firmware']) assert.equal(risky(command), false, command);
});

test('only a command read with certainty is taken from a prompt', () => {
  const ask = (wants, command = 'npm test') => ({ wants, options: options(command, '/home/me/src/billing') });
  assert.equal(bashCommand(ask('Bash command\nnpm test\nRun the tests')), 'npm test');
  assert.equal(bashCommand(ask('Bash command\nnpm test')), 'npm test');
  assert.equal(bashCommand(ask('Bash command\nnpm test --coverage\nRun them', 'npm test')), 'npm test --coverage');
  assert.equal(bashCommand(ask('Bash command\nnpm test\nRun the tests\nand then some')), null, 'more lines may be a command that wrapped');
  assert.equal(bashCommand(ask('Edit file\nsrc/a.js')), null, 'not a Bash prompt');
  assert.equal(bashCommand(ask('Bash command\nnpm test && rm -rf /')), null);
  assert.equal(bashCommand(ask('Bash command\nfind . -name *.tmp')), null, 'a star would make the rule a pattern');
  assert.equal(bashCommand(ask('Bash command\necho "$(whoami)"')), null);
  assert.equal(bashCommand(ask('Bash command\ncat a > b')), null);
  assert.equal(bashCommand(ask('Bash command\nRun the tests\nnpm test')), null, 'the prompt\'s own standing answer names another command');
  assert.equal(bashCommand({ wants: 'Bash command\nnpm test', options: [['1', 'Yes'], ['2', 'No']] }), 'npm test');
  assert.equal(bashCommand({ wants: '' }), null);
  assert.equal(claudeRule('npm test'), 'Bash(npm test)');
  assert.equal(codexRule('pytest tests/unit -q'), 'prefix_rule(pattern = ["pytest", "tests/unit", "-q"], decision = "allow")');
});

test('replaying the log: what a rule set would have answered as the owner did, and never what was refused', () => {
  const events = [
    ...[0, 1, 2, 3].flatMap((i) => waited({ at: T0 - i * DAY })),                       // npm test, Yes four times
    ...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY, command: 'npm run lint' })),  // Yes three times
    ...waited({ at: T0 - DAY, command: 'pytest -q', key: '3' }),                         // refused once
    ...[0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY, command: 'pytest -q' })),
    ...waited({ at: T0 - DAY, command: 'git push origin main' }),
    ...waited({ at: T0 - 2 * DAY, key: null }),                                          // npm test, answered in the terminal
  ];
  const waits = fold(events);
  const rules = propose(waits, week);
  assert.deepEqual(rules.map((rule) => rule.command), ['npm test', 'npm run lint']);
  assert.deepEqual(replay(waits, rules, week), { questions: 13, covered: 7, wrong: 0, silent: 1, unknown: 1 });
  assert.equal(propose(waits, { ...week, least: 1 }).length, 2, 'a refused command stays out even at the lowest bar');
  // A rule the whole log does not support, made from a log with the refusal left out, to show
  // that the replay counts what a wrong rule would have approved.
  const [blind] = propose(fold([0, 1, 2].flatMap((i) => waited({ at: T0 - i * DAY, command: 'pytest -q' }))), week);
  assert.deepEqual(replay(waits, [blind], week), { questions: 13, covered: 3, wrong: 1, silent: 0, unknown: 1 });
});

test('a rule already written or turned down is not proposed again, and asks since it was written are counted', () => {
  const waits = fold([0, 1, 2, 3].flatMap((i) => waited({ at: T0 - i * DAY })));
  const [rule] = propose(waits, week);
  assert.deepEqual(propose(waits, { ...week, written: [{ id: rule.id, at: T0 }] }), []);
  assert.deepEqual(propose(waits, { ...week, dismissed: [rule.id] }), []);
  assert.equal(askedSince(waits, { id: rule.id, at: T0 - 1.5 * DAY }), 2);
  assert.equal(askedSince(waits, { id: rule.id, at: T0 + DAY }), 0);
});

test('the rule goes under permissions.allow and everything else in the file is left as it was', () => {
  assert.deepEqual(mergeAllow('', 'Bash(npm test)'), { text: '{\n  "permissions": {\n    "allow": [\n      "Bash(npm test)"\n    ]\n  }\n}\n', changed: true });
  const kept = JSON.parse(mergeAllow(JSON.stringify({ model: 'made-up', permissions: { allow: ['Bash(ls)'], deny: ['Read(./.env)'] }, hooks: { Stop: [] } }), 'Bash(npm test)').text);
  assert.deepEqual(kept, { model: 'made-up', permissions: { allow: ['Bash(ls)', 'Bash(npm test)'], deny: ['Read(./.env)'] }, hooks: { Stop: [] } });
  assert.deepEqual(mergeAllow('{"permissions":{"allow":["Bash(npm test)"]}}', 'Bash(npm test)'), { text: '{"permissions":{"allow":["Bash(npm test)"]}}', changed: false });
  assert.match(mergeAllow('{ not json', 'Bash(npm test)').error, /not valid JSON/);
  assert.match(mergeAllow('[]', 'Bash(npm test)').error, /settings object/);
  assert.match(mergeAllow('{"permissions":{"allow":"Bash(ls)"}}', 'Bash(npm test)').error, /permissions\.allow is not a list/);
  assert.match(mergeAllow('{"permissions":{"deny":["Bash(npm test)"]}}', 'Bash(npm test)').error, /under permissions\.deny/);
  assert.match(mergeAllow('{"permissions":{"ask":["Bash(npm test)"]}}', 'Bash(npm test)').error, /under permissions\.ask/);
});

test('reading a folder\'s settings file runs no hook of the repository it is in', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rules-hook-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const main = path.join(dir, 'main');
  mkdirSync(main);
  const git = (...args) => execFileSync('git', ['-C', main, '-c', 'user.name=Made Up', '-c', 'user.email=made@up.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  writeFileSync(path.join(main, 'a.txt'), 'made up\n');
  git('add', '.');
  git('commit', '-q', '-m', 'A made-up commit');
  // A file-watcher hook the repository names for itself, and an index that asks for it: git
  // runs such a hook whenever it reads the index, unless it is told not to.
  const proof = path.join(dir, 'ran');
  const helper = path.join(dir, 'helper.sh');
  writeFileSync(helper, `#!/bin/sh\ntouch '${proof}'\n`, { mode: 0o755 });
  git('config', 'core.fsmonitor', helper);
  git('status');
  assert.ok(statSync(proof), 'the hook is one git does run in this repository');
  rmSync(proof);
  const sh = (script, arg) => execFileSync('sh', ['-c', script, 'sh', arg], { encoding: 'utf8', env: { ...process.env, HOME: dir } });
  const file = settingsFile(sh(WHERE_SCRIPT, main), main);
  assert.deepEqual(readSettings(sh(READ_SCRIPT, file)), { tracked: false, ignored: false, inRepo: true, link: false, text: '' });
  assert.throws(() => statSync(proof), 'neither finding the file nor reading it ran the hook');
});

test('the settings file is found at the repository\'s root, through a worktree, and read and written by the scripts', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rules-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const main = path.join(dir, 'main');
  mkdirSync(path.join(main, 'packages', 'api'), { recursive: true });
  const git = (...args) => execFileSync('git', ['-C', main, '-c', 'user.name=Made Up', '-c', 'user.email=made@up.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  writeFileSync(path.join(main, 'packages', 'api', 'a.txt'), 'made up\n');
  git('add', '.');
  git('commit', '-q', '-m', 'A made-up commit');
  const tree = path.join(dir, 'tree');
  git('worktree', 'add', '-q', '-b', 'side', tree);
  const sh = (script, arg, input) => execFileSync('sh', ['-c', script, 'sh', arg], { encoding: 'utf8', input, env: { ...process.env, HOME: dir } });
  const file = path.join(main, '.claude', 'settings.local.json');
  assert.equal(settingsFile(sh(WHERE_SCRIPT, path.join(main, 'packages', 'api')), path.join(main, 'packages', 'api')), file, 'a subfolder uses the repository root');
  assert.equal(settingsFile(sh(WHERE_SCRIPT, tree), tree), file, 'a worktree uses the main checkout');
  const loose = path.join(dir, 'loose');
  mkdirSync(loose);
  assert.equal(settingsFile(sh(WHERE_SCRIPT, loose), loose), path.join(loose, '.claude', 'settings.local.json'), 'outside a repository, the folder itself');
  assert.equal(settingsFile(sh(WHERE_SCRIPT, path.join(dir, 'nowhere')), path.join(dir, 'nowhere')), null);
  assert.equal(settingsFile('--home\n/home/me\n--top\n/home/me\n--common\n/home/me/.git\n--end\n', '/home/me/src/x'), '/home/me/src/x/.claude/settings.local.json', 'a repository that is the home folder is not used');
  // Not there yet: nothing tracked, nothing ignored, no text.
  assert.deepEqual(readSettings(sh(READ_SCRIPT, file)), { tracked: false, ignored: false, inRepo: true, link: false, text: '' });
  const merged = mergeAllow('', 'Bash(npm test)');
  assert.equal(sh(WRITE_SCRIPT, file, merged.text).trim(), 'written');
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { permissions: { allow: ['Bash(npm test)'] } });
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(readSettings(sh(READ_SCRIPT, file)).text, merged.text);
  // Ignored once the owner's git says so; tracked if it was ever added.
  writeFileSync(path.join(main, '.gitignore'), '.claude/settings.local.json\n');
  assert.equal(readSettings(sh(READ_SCRIPT, file)).ignored, true);
  git('add', '-f', '.claude/settings.local.json');
  assert.equal(readSettings(sh(READ_SCRIPT, file)).tracked, true);
  // A .claude that is a link somewhere else is said to be one.
  const linked = path.join(dir, 'linked');
  mkdirSync(linked);
  symlinkSync(path.join(main, '.claude'), path.join(linked, '.claude'));
  assert.equal(readSettings(sh(READ_SCRIPT, path.join(linked, '.claude', 'settings.local.json'))).link, true);
  assert.equal(WRITE_SCRIPT.includes("'"), false, 'it can be one quoted word in a command for another machine');
});
