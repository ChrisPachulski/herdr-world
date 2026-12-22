// The ssh kept open to another machine, tried with a stand-in for ssh that runs sh here, and the
// knock that says whether a machine is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { changed, createFar, createKnock, findSocket, socketDir } from './far.mjs';
import { createHearing, dayOf } from './waits.mjs';

const sh = (command, env = process.env) => new Promise((resolve) => execFile('/bin/sh', ['-c', command], { env }, (error, stdout) => resolve({ code: error?.code ?? 0, stdout })));

// A folder with an ssh in it that notes its words and runs what it is told to run, first on PATH.
function standIn(t, body = 'for last; do :; done; exec sh -c "$last"') {
  const dir = mkdtempSync(path.join(tmpdir(), 'far-'));
  writeFileSync(path.join(dir, 'ssh'), `#!/bin/sh\necho "$*" >> "\${0%/*}/asked"\ncase "$*" in *"-O forward"*) exit 0;; esac\n${body}\n`);
  chmodSync(path.join(dir, 'ssh'), 0o700);
  const was = process.env.PATH;
  process.env.PATH = `${dir}:${was}`;
  t.after(() => {
    process.env.PATH = was;
    rmSync(dir, { recursive: true, force: true });
  });
  return { dir, asked: () => readFileSync(path.join(dir, 'asked'), 'utf8').trim().split('\n') };
}

test('one ssh answers many questions, in order, each with its own words and its own failure', async (t) => {
  const { dir, asked } = standIn(t);
  const far = createFar({ target: 'someone@sample', dir });
  assert.deepEqual(far.through(), [], 'nothing goes through a connection that is not open');
  await Promise.all([far.open(), far.open()]);
  const [one, two, bad] = await Promise.allSettled([far.tell('echo one; echo more'), far.tell('printf two'), far.tell('echo it is gone >&2; false')]);
  assert.equal(one.value, 'one\nmore\n');
  assert.equal(two.value, 'two');
  assert.equal(bad.reason.message, 'it is gone');
  assert.equal(far.through()[0], '-S');
  far.close();
  assert.equal(far.up, false);
  assert.equal(asked().length, 1, 'one ssh was started for all of it');
});

test('what a login prints first is not taken for an answer', async (t) => {
  const { dir } = standIn(t, 'echo Welcome to the sample machine; exec sh');
  const far = createFar({ target: 'someone@sample', dir });
  await far.open();
  assert.equal(await far.tell('echo here'), 'here\n');
  far.close();
});

test('a question that is not answered in time ends the connection and fails all that wait, once', async (t) => {
  const { dir } = standIn(t);
  const downs = [];
  const far = createFar({ target: 'someone@sample', dir, onDown: (why) => downs.push(why) });
  await far.open();
  const [slow, behind] = await Promise.allSettled([far.tell('sleep 2', 100), far.tell('echo late')]);
  assert.equal(slow.reason.message, 'no answer in time');
  assert.equal(behind.reason.message, 'no answer in time');
  assert.equal(far.up, false);
  assert.deepEqual(downs, ['no answer in time']);
  await far.open();
  assert.equal(await far.tell('echo again'), 'again\n', 'and it can be opened again');
  far.close();
});

test('a connection that is opened again does not use the socket of the one before', async (t) => {
  const { dir, asked } = standIn(t);
  const far = createFar({ target: 'someone@sample', dir });
  const control = async () => {
    await far.open();
    const at = far.through()[1];
    far.close();
    return at;
  };
  const first = await control();
  writeFileSync(first, '');
  assert.notEqual(await control(), first);
  assert.ok(!existsSync(first), 'what a killed ssh left is cleared');
  assert.equal(asked().length, 2);
});

test('an ssh that is refused says why, in the last line it wrote', async (t) => {
  const { dir } = standIn(t, 'echo "a banner" >&2; echo "Permission denied (publickey)." >&2; exit 255');
  await assert.rejects(createFar({ target: 'someone@sample', dir }).open(), /Permission denied \(publickey\)\.$/);
});

test('Herdr is found off the short PATH ssh gives, and its socket is brought here once', async (t) => {
  const { dir, asked } = standIn(t);
  mkdirSync(path.join(dir, '.local', 'bin'), { recursive: true });
  writeFileSync(path.join(dir, '.local', 'bin', 'herdr'), '#!/bin/sh\necho "{\\"server\\":{\\"socket\\":\\"/sample/$*.sock\\"}}"\n', { mode: 0o700 });
  const env = { HOME: dir, PATH: '/usr/bin:/bin' };
  assert.equal(JSON.parse((await sh(findSocket(), env)).stdout).server.socket, '/sample/status --json.sock');
  assert.equal(JSON.parse((await sh(findSocket('work'), env)).stdout).server.socket, '/sample/--session work status --json.sock');
  assert.ok(!findSocket('a; rm x').includes('rm x'), 'a session that is not a plain name is not put on a command line');
  writeFileSync(path.join(dir, 'herdr'), readFileSync(path.join(dir, '.local', 'bin', 'herdr')), { mode: 0o700 });
  const far = createFar({ target: 'someone@sample', dir });
  const here = await far.socket();
  assert.equal(await far.socket(), here);
  far.close();
  assert.equal(asked().filter((line) => line.includes('-O forward')).length, 1);
});

test('a file is sent when it has changed and not when it is as it was, and a missing one fails', async (t) => {
  const { dir } = standIn(t);
  const file = path.join(dir, 'kept.json');
  const far = createFar({ target: 'someone@sample', dir });
  await far.open();
  await assert.rejects(far.tell(changed(file)), /No such file/);
  writeFileSync(file, '{"a": "it\'s \\\\ 100%"}\n');
  assert.equal(await far.tell(changed(file)), 'new\n{"a": "it\'s \\\\ 100%"}\n');
  assert.equal(await far.tell(changed(file)), 'same\n');
  writeFileSync(file, '{"a": 2}\n');
  assert.equal(await far.tell(changed(file)), 'new\n{"a": 2}\n');
  assert.equal(await far.tell(changed(file, true)), 'new\n{"a": 2}\n', 'one that could not be used is sent whole when asked for again');
  writeFileSync(file, '');
  assert.equal(await far.tell(changed(file)), 'new\n\n', 'an empty file is a change, not the same');
  far.close();
});

test('the wait log comes behind the pairings over the connection that is kept, which stays open and as it was', async (t) => {
  const { dir, asked } = standIn(t, 'HOME="${0%/*}"; export HOME; exec sh');
  const keep = path.join(dir, '.config', 'herdr-world');
  const far = createFar({ target: 'someone@sample', dir });
  await far.open();
  const heard = [];
  const hearing = createHearing({ hear: (events) => heard.push(events) });
  const pairings = '~/.config/herdr-world/berths.json';
  const look = async () => hearing.take('b', await far.tell(hearing.behind('b', changed(pairings), 0)));
  mkdirSync(keep, { recursive: true });
  writeFileSync(path.join(keep, 'berths.json'), '{"a":1}\n');
  assert.equal((await look()).trim(), 'new\n{"a":1}', 'a machine with no wait log gives its pairings');
  assert.equal(await far.tell('pwd'), `${process.cwd()}\n`, 'and the shell is where it was');
  mkdirSync(path.join(keep, 'waits'));
  const now = Date.now();
  writeFileSync(path.join(keep, 'waits', `${dayOf(now)}.jsonl`), `${JSON.stringify({ at: now, by: 'b', t: 'blocked', m: 'b', p: 'w1:p1', seq: 1, since: now })}\n`);
  assert.equal((await look()).trim(), 'same', 'what is new in the log comes with pairings that are not');
  assert.deepEqual(heard.map((events) => events.length), [1]);
  assert.equal((await look()).trim(), 'same');
  assert.equal(heard.length, 1);
  assert.equal(asked().length, 1, 'one ssh carried all of it');
  far.close();
});

test('an empty file read first is not said to be as it was', async (t) => {
  const { dir } = standIn(t);
  writeFileSync(path.join(dir, 'kept.json'), '');
  const far = createFar({ target: 'someone@sample', dir });
  await far.open();
  assert.equal(await far.tell(changed(path.join(dir, 'kept.json'))), 'new\n\n');
  far.close();
});

test('a knock is believed only where it has been right before', async () => {
  const port = createServer((socket) => socket.end()).listen(0, '127.0.0.1');
  await once(port, 'listening');
  const at = { host: '127.0.0.1', port: port.address().port };
  const kept = [];
  const knock = createKnock('sample', { settings: async () => at, remember: (right) => kept.push(right) });
  assert.equal(await knock.knock(), true);
  await new Promise((resolve) => port.close(resolve));
  assert.equal(await knock.knock(), false, 'it answered before, so silence means it is away');
  assert.equal(await createKnock('sample', { settings: async () => at }).knock(), null, 'it never answered here, so silence says nothing');
  assert.equal(await createKnock('sample', { settings: async () => null }).knock(), null, 'one reached through another host cannot be knocked at');
  await knock.check();
  assert.equal(knock.right, false, 'ssh reached it though its port does not answer: a knock is no longer believed');
  assert.deepEqual(kept, [true, false]);
});

test('the sockets folder of a bridge that is gone is cleared, and that of one that runs is not', (t) => {
  const top = mkdtempSync(path.join(tmpdir(), 'far-'));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const [gone, alive, other] = ['hw-99999999-abcdef', `hw-${process.ppid}-abcdef`, 'hw-notes'];
  for (const name of [gone, alive, other]) mkdirSync(path.join(top, name));
  const mine = socketDir(top);
  assert.ok(!existsSync(path.join(top, gone)));
  for (const name of [alive, other]) assert.ok(existsSync(path.join(top, name)));
  assert.match(path.basename(mine), new RegExp(`^hw-${process.pid}-`));
});
