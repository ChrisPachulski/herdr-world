import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adviceOf, advicePrompt, createAdvice, fromLog } from './advice.mjs';
import { FACTS, FACTS_WAIT, factsOf } from './facts.mjs';

const OPTIONS = [{ key: '1', label: 'Yes' }, { key: '2', label: "Yes, and don't ask again for npm test commands" }, { key: '3', label: 'No, and tell Claude what to do differently' }];
const DAY = 86400000;
const agent = { key: 'tower/w1:p1', kind: 'claude', folder: '~/sample', seq: 4 };
const past = (command, verdict, more = {}) => ({ at: 1, machine: 'tower', kind: 'claude', folder: '~/sample', same: 's', command, offered: true, verdict, key: verdict === 'no' ? '3' : '1', label: verdict === 'no' ? 'No' : 'Yes', ...more });
const ask = (command, more = {}) => ({ revision: 'r', same: 's', command, question: 'Do you want to proceed?', wants: 'Bash command\nRun it\n\n' + command, options: OPTIONS, ...more });

function home(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'advice-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const sh = (HOME) => (machine, script, input) => new Promise((resolve, reject) => {
  try {
    resolve(execFileSync('/bin/sh', ['-c', script], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME, GIT_CONFIG_NOSYSTEM: '1' } }));
  } catch (error) {
    reject(new Error(String(error.stderr).trim().split('\n').pop()));
  }
});

test('the log suggests what was always answered, never a yes that was once refused or that is the owner\'s to read', () => {
  const yes = past('npm test', 'yes');
  assert.deepEqual(fromLog([yes, yes, yes], agent, ask('npm test')), { answer: '1', why: 'You have said yes to this command 3 times, and never no.' });
  assert.equal(fromLog([yes], agent, ask('npm test')).answer, null, 'once is no habit');
  assert.equal(fromLog([yes, yes, past('npm test', 'no')], agent, ask('npm test')).answer, null);
  assert.equal(fromLog([past('npm test', 'no')], agent, ask('npm test')).answer, '3');
  const push = past('git push', 'yes');
  assert.deepEqual([fromLog([push, push, push], agent, ask('git push')).answer, /read it/.test(fromLog([push, push, push], agent, ask('git push')).why)], [null, true]);
  assert.equal(fromLog([yes, yes], { ...agent, kind: 'codex' }, ask('npm test')), null, 'another kind of agent asks another question');
  assert.equal(fromLog([past(null, null)], agent, ask(null)), null);
  const pick = past(null, 'other', { key: '2', label: 'Redis' });
  assert.equal(fromLog([pick, pick], agent, ask(null, { options: [{ key: '1', label: 'Postgres' }, { key: '2', label: 'Redis' }] })).answer, '2');
  assert.equal(fromLog([past(null, 'yes'), past(null, 'yes')], agent, ask(null)).answer, null, 'a script is not suggested a yes');
});

test('what a model says is kept to three short lines, one of the question\'s own answers and no unsafe yes', () => {
  const reply = (answer) => 'TOUCHES: Reads the tests.\nANSWER: ' + answer + '\nWHY: It only checks.';
  assert.deepEqual(adviceOf(reply('1'), ask('npm test')), { touches: 'Reads the tests.', answer: '1', why: 'It only checks.' });
  assert.equal(adviceOf(reply('1'), ask('npm test'), true).answer, null, 'refused before');
  assert.equal(adviceOf(reply('2'), ask('npm test')).answer, null, 'a yes to more than this one question');
  assert.equal(adviceOf(reply('1'), ask('git push origin main')).answer, null);
  assert.equal(adviceOf(reply('1'), ask(null, { wants: 'Bash command\nTidy up\n\nfor f in *; do\n  rm "$f"\ndone' })).answer, null);
  assert.equal(adviceOf(reply('3'), ask('git push')).answer, '3');
  assert.equal(adviceOf(reply('9'), ask('npm test')).answer, null);
  assert.equal(adviceOf(reply('10'), ask('npm test')).answer, null, 'ten is not one');
  assert.equal(adviceOf(reply('10'), ask(null, { wants: '', options: [{ key: '1', label: 'Red' }, { key: '10', label: 'Blue' }] })).answer, '10');
  assert.equal(adviceOf(reply('NONE'), ask('npm test')).answer, null);
  assert.equal(adviceOf('Sure! I would say yes.', ask('npm test')), null);
  assert.ok(adviceOf('TOUCHES: ' + 'x '.repeat(900) + '\nANSWER: 1\nWHY: \x1b[31mred', ask('npm test')).touches.length <= 220);
  assert.match(advicePrompt(agent, ask('npm test'), { changed: factsOf('--status\n## side\n M a.js\n?? "b c.js"\n--stat\n 1 file changed, 4 insertions(+), 2 deletions(-)\n--end\n'), past: '' }), /Changed there so far: 2 files \(a.js, b c.js\)\n/);
});

function desk(t, { waits: cases = [], shell, ask: asker = null, writes = true, folders = true, dialog = ask('npm test') } = {}) {
  const dir = join(home(t), 'keep');
  let n = 0;
  const others = [];
  const book = { waits: cases.map((command, i) => ({ machine: 'tower', kind: 'claude', folder: '~/sample/deep', since: i * DAY, end: { at: i * DAY + 2, to: 'working' }, answered: i * DAY + 1, via: 'desk',
    questions: [{ at: i * DAY, same: 'q' + i, question: '?', command, options: OPTIONS }], sends: [{ at: i * DAY + 1, same: 'q' + i, key: '1', label: 'Yes', result: 'sent' }] })) };
  const calls = [];
  const made = () => createAdvice({ dir, writes, folders, ask: asker, publish: () => { n += 1; }, waits: { version: () => 1, book: () => book },
    waiting: () => [{ machine: 'tower', agent, dialog }, ...others], shell: (...args) => { calls.push(args); return shell ? shell(...args) : Promise.reject(new Error('no')); } });
  return { dir, dialog, calls, others, made, advice: made(), published: () => n };
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

test('advice is off until it is turned on, and off it reads and asks nothing', async (t) => {
  let asked = 0;
  const one = desk(t, { waits: ['npm test', 'npm test'], ask: async () => { asked += 1; return ''; } });
  one.advice.look('tower', agent, one.dialog);
  await settled();
  assert.deepEqual([one.advice.level(), one.dialog.advice, one.calls.length, asked], ['off', undefined, 0, 0]);
  assert.equal(one.advice.choose('all').status, 400);
  assert.equal(one.advice.choose('log').status, 200);
  await settled();
  assert.equal(one.dialog.advice.answer, '1');
  assert.equal(asked, 0, 'your past answers ask no model');
  one.advice.look('tower', agent, one.dialog);
  await settled();
  assert.equal(one.calls.length, 1, 'the folder is read once for a question');
  assert.deepEqual(one.calls[0], ['tower', "sh -s -- \"$HOME\"/'sample'", FACTS, FACTS_WAIT], 'by a script on standard input, with the folder its one quoted word');
  assert.equal(one.made().level(), 'log', 'kept over a restart');
  one.advice.choose('off');
  assert.equal(one.dialog.advice, undefined);
  assert.equal(desk(t).advice.choose('claude').status, 409, 'no Claude on this machine');
});

test('a folder is read only while its question waits, one at a time on a machine, never on a made-up fleet, and a failure says nothing', async (t) => {
  let open = 0;
  let most = 0;
  const said = '--status\n## side...origin/side [ahead 2]\n M a.js\n--stat\n 1 file changed, 4 insertions(+), 2 deletions(-)\n--end\n';
  const slow = async () => {
    most = Math.max(most, open += 1);
    await new Promise((resolve) => setTimeout(resolve, 10));
    open -= 1;
    return said;
  };
  const one = desk(t, { shell: slow });
  const twin = ask('npm test', { same: 'other' });
  one.others.push({ machine: 'tower', agent: { ...agent, key: 'tower/w1:p2' }, dialog: twin });
  one.advice.choose('log');
  await settled();
  assert.deepEqual([one.calls.length, most], [2, 1]);
  assert.deepEqual(one.dialog.advice.changed, { branch: 'side', ahead: 2, files: 1, names: ['a.js'], added: 4, removed: 2 });
  assert.deepEqual(twin.advice.changed, one.dialog.advice.changed);
  const gone = desk(t, { shell: slow });
  gone.others.push({ machine: 'tower', agent: { ...agent, key: 'tower/w1:p2' }, dialog: ask('npm test', { same: 'other' }) });
  gone.advice.choose('log');
  gone.others.length = 0;
  await settled();
  assert.equal(gone.calls.length, 1, 'one answered meanwhile is not read');
  for (const shell of [async () => { throw new Error('no answer in time'); }, async () => '', async () => 'fatal: not a git repository']) {
    const none = desk(t, { shell });
    none.advice.choose('log');
    await settled();
    assert.deepEqual([none.calls.length, none.dialog.advice.changed, none.dialog.advice.error], [1, undefined, undefined]);
  }
  const demo = desk(t, { shell: slow, folders: false });
  demo.advice.choose('log');
  await settled();
  assert.deepEqual([demo.calls.length, demo.dialog.advice.changed], [0, undefined]);
});

test('Claude is asked only what the log cannot say, and its failure leaves the question as it was', async (t) => {
  const prompts = [];
  const model = async (prompt) => { prompts.push(prompt); return 'TOUCHES: Reads.\nANSWER: 1\nWHY: Safe.'; };
  const known = desk(t, { waits: ['npm test', 'npm test'], ask: model });
  known.advice.choose('claude');
  await settled();
  assert.equal(prompts.length, 0);
  const fresh = desk(t, { ask: model });
  fresh.advice.choose('claude');
  await settled();
  assert.deepEqual([prompts.length, fresh.dialog.advice.answer, fresh.dialog.advice.touches, fresh.dialog.advice.thinking], [1, '1', 'Reads.', undefined]);
  const two = desk(t, { ask: model });
  two.advice.choose('claude');
  await settled();
  const twin = ask('npm test');
  two.others.push({ machine: 'studio', agent: { ...agent, key: 'studio/w1:p1' }, dialog: twin });
  two.advice.look('studio', two.others[0].agent, twin);
  await settled();
  assert.deepEqual([prompts.length, twin.advice.answer], [2, '1'], 'the same question from two sessions is asked about once');
  const partly = desk(t, { ask: model, dialog: ask('npm test', { partly: true }) });
  partly.advice.choose('claude');
  await settled();
  assert.equal(prompts.length, 2, 'half a question is not asked about');
  const broken = desk(t, { ask: async () => { throw new Error('no answer'); } });
  broken.advice.choose('claude');
  await settled();
  assert.deepEqual([broken.dialog.advice.answer, broken.dialog.advice.thinking], [null, undefined]);
});

test('an approved rule goes into the repository\'s own settings in a scratch home, only as it was read, and comes out again', async (t) => {
  const HOME = home(t);
  const deep = join(HOME, 'sample', 'deep');
  mkdirSync(deep, { recursive: true });
  execFileSync('git', ['init', '-q', join(HOME, 'sample')]);
  const one = desk(t, { waits: ['npm test', 'npm test', 'npm test'], shell: sh(HOME) });
  const list = (await one.advice.rules({ do: 'list' })).payload;
  assert.deepEqual(list.score, { asked: 3, known: 3, right: 3, wrong: 0, unseen: 0 });
  const [{ id }] = list.rules;
  const settings = join(HOME, 'sample', '.claude', 'settings.local.json');
  const { payload: read } = await one.advice.rules({ do: 'look', id });
  assert.deepEqual(read, { file: settings, line: 'Bash(npm test)' });
  assert.equal(existsSync(settings), false, 'looking writes nothing');
  assert.equal((await one.advice.rules({ do: 'write', id })).status, 409, 'nothing is written unread');
  assert.equal((await one.advice.rules({ do: 'write', id, ...read, line: 'Bash(*)' })).status, 409);
  assert.equal(existsSync(settings), false);
  // A file of the owner's own, behind a link, keeps its link, its rights and all it held.
  mkdirSync(join(HOME, 'sample', '.claude'));
  const real = join(HOME, 'mine.json');
  writeFileSync(real, '{\n  "model": "opus"\n}\n');
  chmodSync(real, 0o640);
  symlinkSync(real, settings);
  assert.equal((await one.advice.rules({ do: 'write', id, ...read })).status, 200);
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), { model: 'opus', permissions: { allow: ['Bash(npm test)'] } });
  assert.ok(lstatSync(settings).isSymbolicLink());
  assert.equal(statSync(real).mode & 0o777, 0o640);
  const after = (await one.advice.rules({ do: 'list' })).payload;
  assert.deepEqual([after.rules.length, after.approved.length, after.score.right], [0, 1, 3]);
  assert.equal((await one.advice.rules({ do: 'undo', id, ...read })).status, 200);
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), { model: 'opus', permissions: { allow: [] } });
  assert.equal((await one.advice.rules({ do: 'list' })).payload.approved.length, 0);
});

test('a rule is not written with the switch off, into a file it cannot read, or for the home folder', async (t) => {
  const HOME = home(t);
  mkdirSync(join(HOME, 'sample', 'deep'), { recursive: true });
  const waits = ['npm test', 'npm test', 'npm test'];
  const off = desk(t, { waits, shell: sh(HOME), writes: false });
  const [{ id }] = (await off.advice.rules({ do: 'list' })).payload.rules;
  const { payload: read } = await off.advice.rules({ do: 'look', id });
  assert.equal((await off.advice.rules({ do: 'write', id, ...read })).status, 409);
  assert.equal(existsSync(read.file), false);
  const on = desk(t, { waits, shell: sh(HOME) });
  mkdirSync(join(HOME, 'sample', 'deep', '.claude'));
  writeFileSync(read.file, '{ // my own notes\n}');
  const out = await on.advice.rules({ do: 'write', id, ...read });
  assert.deepEqual([out.status, readFileSync(read.file, 'utf8')], [502, '{ // my own notes\n}']);
  // The home folder as a repository, as some keep their dotfiles: the rule stays in the project.
  execFileSync('git', ['init', '-q', HOME]);
  assert.equal((await on.advice.rules({ do: 'look', id })).payload.file, read.file);
});

test('a settings file that changed since it was read is left alone', async (t) => {
  const HOME = home(t);
  mkdirSync(join(HOME, 'sample', 'deep', '.claude'), { recursive: true });
  const name = join(HOME, 'sample', 'deep', '.claude', 'settings.local.json');
  const run = sh(HOME);
  const one = desk(t, { waits: ['npm test', 'npm test', 'npm test'], shell: async (machine, script, input) => {
    if (input) writeFileSync(name, '{"theirs":1}');
    return run(machine, script, input);
  } });
  const [{ id }] = (await one.advice.rules({ do: 'list' })).payload.rules;
  const { payload: read } = await one.advice.rules({ do: 'look', id });
  const out = await one.advice.rules({ do: 'write', id, ...read });
  assert.match(out.payload.error, /changed meanwhile/);
  assert.equal(readFileSync(name, 'utf8'), '{"theirs":1}');
});
