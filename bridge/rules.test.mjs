import test from 'node:test';
import assert from 'node:assert/strict';
import { casesOf, commandOf, foretell, keptBack, propose, replay, verdictOf, withLine } from './rules.mjs';

const HOUR = 3600000;
const START = new Date(2026, 0, 12, 9).getTime();
const SOLID = '─'.repeat(100);
const DASH = '╌'.repeat(100);
const dialog = (command, rule = SOLID, dash = DASH) => [rule, ' Bash command', ' Run the tests', '', dash, ...command.split('\n').map((line) => ' ' + line), dash, '', ' Do you want to proceed?', ' > 1. Yes', '   2. No'].join('\n');
const codex = (...command) => ['• I will run it.', '', '  Would you like to run the following command?', '', '  Reason: it needs to run outside the sandbox', '', '  $ ' + command.join('\n    '), '', '› 1. Yes, proceed (y)', '  2. No, and tell Codex what to do differently (esc)'].join('\n');

test('a command is taken off a dialog only when it is there to the letter', () => {
  assert.equal(commandOf(dialog('npm test -- --watch=false')), 'npm test -- --watch=false');
  assert.equal(commandOf(dialog('│ a | b')), 'a | b');
  assert.equal(commandOf(dialog('npm test\nrm -r build')), null, 'two lines are a script');
  assert.equal(commandOf(dialog('npm test …')), null);
  assert.equal(commandOf(dialog('x'.repeat(40), '─'.repeat(41), '╌'.repeat(41))), null, 'a line as wide as the pane may go on under it');
  assert.equal(commandOf([SOLID, ' Edit file', ' a.js', DASH, ' 1 +b', DASH, ' Do you want to make this edit to a.js?', ' > 1. Yes'].join('\n')), null);
  assert.equal(commandOf([SOLID, ' Bash command', '', '   npm test', '   Run the tests', '', ' Do you want to proceed?', ' > 1. Yes'].join('\n')), null, 'without its rules nothing tells the command from its description');
  assert.equal(commandOf(codex('npm test')), 'npm test');
  assert.equal(commandOf(codex('npm test', '&& git push')), null);
  assert.equal(commandOf('Read A?\n1. Yes\n2. No'), null);
});

test('an answer is read as a yes, a no or something else', () => {
  assert.deepEqual([['1', 'Yes'], ['2', "Yes, and don't ask again for npm test commands in ~/a"], ['3', 'No, and tell Claude what to do differently'], ['esc', ''], ['2', 'Redis'], ['1', '']].map(([key, label]) => verdictOf(key, label)), ['yes', 'yes', 'no', 'no', 'other', null]);
});

test('nothing that deletes, publishes, reaches out or runs words as a program can become a rule', () => {
  for (const command of ['rm -rf build', '/bin/rm a', 'git push', 'git commit', 'git reset --hard', 'npm run deploy', 'npm run db:drop', 'npm publish', 'npx thing', 'npm exec thing', 'node -e x', 'python3 -c x', 'curl example.com', 'ssh box ls', 'sudo ls',
    'FOO=1 npm test', 'npm test && ls', 'npm test > out', 'ls *', 'echo $HOME', 'npm test\nls', 'env ls', 'cargo publish', 'make release', 'npm  test', '', '-x', 'a'.repeat(201)]) assert.ok(keptBack(command), command);
  for (const command of ['npm test', 'npm test -- src/a.test.js', 'cargo build --release', 'git status', 'git diff --stat', 'node --test', 'node tests/run.mjs fast', 'pytest -k name', 'ls -la']) assert.equal(keptBack(command), null, command);
});

// A log by script: [hours in, folder, command, verdict, more].
let n = 0;
const OFFER = [{ key: '1', label: 'Yes' }, { key: '2', label: "Yes, and don't ask again for these commands" }, { key: '3', label: 'No' }];
function waitOf([at, folder, command, verdict, { kind = 'claude', machine = 'tower', offer = true } = {}]) {
  const since = START + at * HOUR;
  const same = 'q' + (n += 1);
  const key = { yes: '1', no: '3' }[verdict];
  return {
    machine, kind, folder, since, end: { at: since + 1000, to: 'working' }, answered: since + 900, via: key ? 'desk' : 'terminal',
    questions: [{ at: since, same, question: 'Do you want to proceed?', command, options: offer ? OFFER : [OFFER[0], OFFER[2]] }],
    sends: key ? [{ at: since + 900, same, key, label: OFFER.find((item) => item.key === key).label, result: 'sent' }] : [],
  };
}
const log = (...list) => casesOf(list.map(waitOf));
const rulesOf = (cases) => propose(cases).map((rule) => [rule.machine, rule.folder, rule.line]);

test('three yeses to one command on two days make a rule, two do not, nor three on one day, and one no anywhere stops it', () => {
  const yes = [[0, '~/a', 'npm run docs', 'yes'], [1, '~/a', 'npm run docs', 'yes'], [24, '~/a', 'npm run docs', 'yes']];
  assert.deepEqual(rulesOf(log(...yes)), [['tower', '~/a', 'Bash(npm run docs)']]);
  assert.deepEqual(rulesOf(log(...[0, 1, 2, 3, 4].map((at) => [at, '~/a', 'npm run docs', 'yes']))), [], 'five in one sitting are one day');
  assert.equal(rulesOf(log([13, '~/a', 'npm run docs', 'yes'], [14, '~/a', 'npm run docs', 'yes'], [16, '~/a', 'npm run docs', 'yes'])).length, 1, 'the night between them makes two days');
  assert.deepEqual(rulesOf(log(...yes, [25, '~/b', 'npm run docs', 'yes', { machine: 'studio' }], [1, '~/b', 'npm run docs', 'yes', { machine: 'studio' }], [2, '~/b', 'npm run docs', 'yes', { machine: 'studio' }])).length, 2);
  assert.deepEqual(rulesOf(log(...[0, 1, 24, 48].map((at) => [at, '~/a', 'git push', 'yes']))), [], 'git push is never put');
  assert.deepEqual(rulesOf(log(...yes.slice(1))), []);
  assert.deepEqual(rulesOf(log(...yes, [3, '~/b', 'npm run docs', 'no', { machine: 'studio' }])), []);
  assert.deepEqual(rulesOf(log(...yes, [3, '~/a', 'npm run docs && git push', 'no'])), [], 'a no to something that begins with it counts as well');
  assert.deepEqual(rulesOf(log(...yes.slice(1), [3, '~/b', 'npm run docs', 'yes'])), [], 'a rule holds in one folder, so the yeses are counted there');
  assert.deepEqual(rulesOf(log(...yes.map(([at, folder, command, verdict]) => [at, folder, command, verdict, { offer: false }]))), [], 'the agent did not offer to stop asking, so a rule would not stop it');
  assert.deepEqual(rulesOf(log(...yes.map(([at, , command, verdict]) => [at, '~', command, verdict]))), []);
});

test('only a command that checks or builds is put with anything after it, and then its exact ones are not put too', () => {
  const cases = log([0, '~/a', 'npm test -- a', 'yes'], [1, '~/a', 'npm test -- a', 'yes'], [2, '~/a', 'npm test -- a', 'yes'], [27, '~/a', 'npm test -- b', 'yes'],
    [4, '~/a', 'node tools/a.mjs one', 'yes'], [5, '~/a', 'node tools/a.mjs two', 'yes'], [30, '~/a', 'node tools/a.mjs three', 'yes']);
  assert.deepEqual(rulesOf(cases), [['tower', '~/a', 'Bash(npm test *)']]);
  assert.equal(propose(cases)[0].says, 'In ~/a and the rest of its repository, let Claude Code run npm test, with anything after it.');
});

test('a Codex rule is for the whole machine, and only ever one of the wide ones', () => {
  const kind = { kind: 'codex' };
  const cases = log([0, '~/a', 'cargo test', 'yes', kind], [1, '~/b', 'cargo test', 'yes', kind], [26, '~/c', 'cargo test', 'yes', kind], [3, '~/c', 'cargo doc', 'yes', kind], [4, '~/c', 'cargo doc', 'yes', kind], [29, '~/c', 'cargo doc', 'yes', kind]);
  assert.deepEqual(rulesOf(cases), [['tower', null, 'prefix_rule(pattern = ["cargo", "test"], decision = "allow")']]);
  assert.match(propose(cases)[0].says, /every folder on this machine/);
});

test('the replay counts what a rule answers as the owner did, what it gets wrong and what nobody recorded', () => {
  const cases = log([0, '~/a', 'npm test', 'yes'], [1, '~/a', 'npm test', 'yes'], [24, '~/a', 'npm test', 'yes'], [25, '~/a', 'npm test', null], [26, '~/a', 'git push', 'yes'], [27, '~/a', null, 'no'], [28, '~/a', 'ls -la', 'yes']);
  assert.deepEqual(replay(cases, propose(cases)), { asked: 7, known: 6, right: 3, wrong: 0, unseen: 1 });
  const [rule] = propose(cases);
  assert.deepEqual([rule.yes, rule.unseen], [3, 1]);
  assert.equal(replay(log([33, '~/a', 'npm test', 'no']), [rule]).wrong, 1);
});

test('looking ahead is not needed: a day is answered by the rules of the days before it', () => {
  const cases = log([0, '~/a', 'npm test', 'yes'], [1, '~/a', 'npm test', 'yes'], [2, '~/a', 'npm test', 'yes'], [24, '~/a', 'npm test', 'yes'], [48, '~/a', 'npm test', 'yes'], [49, '~/a', 'npm test', 'no'], [72, '~/a', 'npm test', 'yes']);
  assert.deepEqual(foretell(cases), { asked: 7, known: 7, right: 1, wrong: 1, unseen: 0 }, 'the second day is still answered by the owner, since the first alone gives no rule');
});

test('a question that gave way to another was answered by the key sent for it, and one still open is no case', () => {
  const [first, second] = [waitOf([0, '~/a', 'npm test', 'yes']), waitOf([0.0001, '~/a', 'npm run lint', null])];
  const wait = { ...first, questions: [...first.questions, ...second.questions], sends: first.sends.map((send) => ({ ...send, at: first.since + 100 })), via: 'terminal' };
  assert.deepEqual(casesOf([wait]).map((item) => item.verdict), ['yes', null]);
  assert.deepEqual(casesOf([{ ...wait, end: null, answered: null }]).map((item) => item.verdict), ['yes']);
});

test('a line goes into the settings of either tool once, comes out again, and leaves the rest alone', () => {
  const own = '{\n    "model": "opus",\n    "permissions": {\n        "deny": ["Read(.env)"],\n        "allow": ["Bash(ls *)"]\n    }\n}\n';
  const line = 'Bash(npm test)';
  const on = withLine('claude', own, line, true);
  assert.deepEqual(JSON.parse(on), { model: 'opus', permissions: { deny: ['Read(.env)'], allow: ['Bash(ls *)', line] } });
  assert.match(on, /^\{\n {4}"model"/);
  assert.equal(withLine('claude', on, line, true), on);
  assert.deepEqual(JSON.parse(withLine('claude', on, line, false)), JSON.parse(own));
  assert.deepEqual(JSON.parse(withLine('claude', '', line, true)), { permissions: { allow: [line] } });
  assert.equal(withLine('claude', own, line, false), own);
  for (const bad of ['{ // mine\n}', '[]', '{"permissions":[]}', '{"permissions":{"allow":"x"}}']) assert.throws(() => withLine('claude', bad, line, true), /left as it is|left as it was/);
  const rule = 'prefix_rule(pattern = ["cargo", "test"], decision = "allow")';
  const file = withLine('codex', '', rule, true);
  assert.match(file, /^# .*\n/);
  assert.equal(withLine('codex', file, rule, true), file);
  const two = withLine('codex', file, rule.replace('cargo', 'go'), true);
  assert.equal(withLine('codex', two, rule, false), file.replace('cargo', 'go'));
});
