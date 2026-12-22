// The far side of a line: the small loop is run here by /bin/sh as it would be over ssh,
// against a made-up herdr command in a scratch home. Nothing here reaches another machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFarWay, FAR, hereSocket, quote, script, sshArgs, wrap } from './far.mjs';
import { wire } from './line.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A scratch home with a herdr command that answers from files in it.
function home(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hw-far-'));
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin', 'herdr'), `#!/bin/sh
echo "$*" >> "$HOME/calls"
case "$*" in
  "remote-api-bridge --check") [ -f "$HOME/old" ] && exit 2; echo herdr-api-bridge-v1 ;;
  "status server --json") cat "$HOME/status.json" 2>/dev/null ;;
  "api snapshot") [ -f "$HOME/slow" ] && sleep 0.4; cat "$HOME/snapshot.json" 2>/dev/null ;;
esac
`);
  chmodSync(join(dir, 'bin', 'herdr'), 0o755);
  writeFileSync(join(dir, 'status.json'), '{"status":"running","running":true,"version":"0.9.5","socket":"/made/up/herdr.sock"}\n');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Run the far side as ssh would hand it over, and talk to it in lines.
function far(t, dir, mode) {
  const proc = spawn('/bin/sh', ['-c', wrap(script(mode))], { env: { PATH: `${join(dir, 'bin')}:/usr/bin:/bin`, HOME: dir }, stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = [];
  let ended = false;
  const conn = wire(proc.stdout, proc.stdin, () => proc.kill());
  conn.lines((line) => lines.push(line));
  proc.on('close', () => (ended = true));
  proc.stdin.on('error', () => {});
  t.after(() => proc.kill());
  const until = async (check, what) => {
    for (let i = 0; i < 400; i += 1) {
      if (check()) return;
      await pause(10);
    }
    throw new Error(`${what} did not happen; the far side said ${JSON.stringify(lines)}`);
  };
  return { proc, lines, conn, until, ended: () => ended };
}

test('the far side names Herdr, its socket and what it can do, and a hello run ends there', async (t) => {
  const dir = home(t);
  const side = far(t, dir, 'hello');
  await side.until(() => side.ended(), 'the hello run ending');
  assert.deepEqual(side.lines, [`H ${join(dir, 'bin', 'herdr')}`, 'C herdr-api-bridge-v1', 'S {"status":"running","running":true,"version":"0.9.5","socket":"/made/up/herdr.sock"}', 'R']);
});

test('the far loop answers ticks, sends the pairings only when they change, and ends with its input', async (t) => {
  const dir = home(t);
  const side = far(t, dir, 'line');
  await side.until(() => side.lines.includes('R'), 'the far side being ready');
  const from = side.lines.length;
  side.conn.send('t 1 b');
  await side.until(() => side.lines.includes('t 1'), 'tick 1');
  assert.deepEqual(side.lines.slice(from), ['b ', 't 1'], 'no berths.json yet: said once, as nothing');
  side.conn.send('t 2 b');
  await side.until(() => side.lines.includes('t 2'), 'tick 2');
  assert.deepEqual(side.lines.slice(from + 2), ['t 2'], 'unchanged: only the tick is answered');
  mkdirSync(join(dir, '.config', 'herdr-world'), { recursive: true });
  writeFileSync(join(dir, '.config', 'herdr-world', 'berths.json'), '{\n  "far": {\n    "w1": { "ship": "kestrel", "label": "made up" }\n  }\n}\n');
  side.conn.send('t 3 b');
  await side.until(() => side.lines.includes('t 3'), 'tick 3');
  const told = side.lines.find((line) => line.startsWith('b {'));
  assert.deepEqual(JSON.parse(told.slice(2)), { far: { w1: { ship: 'kestrel', label: 'made up' } } });
  const calls = () => spawnSyncText('cat', [join(dir, 'calls')]);
  const before = (await calls()).split('\n').filter(Boolean).length;
  side.conn.send('t 4 b');
  await side.until(() => side.lines.includes('t 4'), 'tick 4');
  assert.equal((await calls()).split('\n').filter(Boolean).length, before, 'a tick that only reads the pairings starts no herdr');
  side.proc.stdin.end();
  await side.until(() => side.ended(), 'the far side ending with its input');
});

function spawnSyncText(command, args) {
  return new Promise((resolve) => {
    const proc = spawn(command, args);
    let out = '';
    proc.stdout.on('data', (chunk) => (out += chunk));
    proc.on('close', () => resolve(out));
  });
}

test('asked for the picture, the far loop sends it only when it differs from the last one it sent', async (t) => {
  const dir = home(t);
  const side = far(t, dir, 'line');
  await side.until(() => side.lines.includes('R'), 'the far side being ready');
  side.conn.send('t 1 s');
  await side.until(() => side.lines.includes('f 1') || side.lines.includes('t 1'), 'tick 1');
  assert.ok(side.lines.includes('f 1'), 'Herdr gave nothing: the loop says so');
  writeFileSync(join(dir, 'snapshot.json'), '{"id":"cli:api:snapshot","result":{"snapshot":{"agents":[],"panes":[],"workspaces":[]}}}\n');
  side.conn.send('t 2 s');
  await side.until(() => side.lines.includes('t 2'), 'tick 2');
  assert.equal(side.lines.filter((line) => line.startsWith('s ')).length, 1);
  side.conn.send('t 3 s');
  await side.until(() => side.lines.includes('t 3'), 'tick 3');
  assert.equal(side.lines.filter((line) => line.startsWith('s ')).length, 1, 'the same picture is not sent twice');
  writeFileSync(join(dir, 'snapshot.json'), '{"id":"cli:api:snapshot","result":{"snapshot":{"agents":[{"pane_id":"w1:p1"}],"panes":[],"workspaces":[]}}}\n');
  side.conn.send('t 4 sr');
  await side.until(() => side.lines.includes('t 4'), 'tick 4');
  assert.equal(side.lines.filter((line) => line.startsWith('s ')).length, 2);
  assert.ok(side.lines.at(-2).startsWith('S {'), 'and Herdr\'s status again when that is asked for');
});

test('a far side with no Herdr says so and ends', async (t) => {
  const dir = home(t);
  rmSync(join(dir, 'bin', 'herdr'));
  const side = far(t, dir, 'line');
  await side.until(() => side.ended(), 'the far side ending');
  assert.deepEqual(side.lines, ['X Herdr was not found there']);
});

test('what goes to ssh keeps the script out of the login shell\'s hands', () => {
  const command = wrap(script('line', 'agents'));
  assert.match(command, /^\/bin\/sh -c 'exec 3<&0; echo [A-Za-z0-9+/=]+ \| \(base64 --decode/);
  const text = Buffer.from(command.match(/echo ([A-Za-z0-9+/=]+)/)[1], 'base64').toString('utf8');
  assert.ok(text.startsWith("mode=line\nsess='--session agents'\n"));
  assert.ok(text.endsWith(FAR));
  assert.ok(script('hello', 'x; rm -rf ~').startsWith("mode=hello\nsess=''\n"), 'a session name that is no name is not sent');
  assert.ok(script('line', 'default').includes("sess=''"));
  assert.equal(quote("it's"), "'it'\\''s'");
  const args = sshArgs('someone@far', 'true', { here: '/h.sock', there: '/t.sock' });
  assert.deepEqual(args.slice(-4), ['-L', '/h.sock:/t.sock', 'someone@far', 'true']);
  assert.ok(args.includes('BatchMode=yes') && args.includes('ExitOnForwardFailure=yes'));
});

test('the carried socket lives in the keep folder, or where its path is short enough', () => {
  assert.equal(hereSocket('/home/someone/.config/herdr-world', 'far'), '/home/someone/.config/herdr-world/lines/far.sock');
  const deep = hereSocket(`/tmp/${'x'.repeat(90)}/keep`, 'far', '/tmp');
  assert.match(deep, /^\/tmp\/herdr-world-\d+-[0-9a-f]{10}\/far\.sock$/);
  assert.ok(Buffer.byteLength(deep) < 100);
});

// The way itself, with /bin/sh standing in for ssh: the command is run here as the far account.
function localSsh(dir, log) {
  return (command, args) => {
    log.push(args);
    const at = args.indexOf('someone@far');
    return spawn('/bin/sh', ['-c', args[at + 1]], { env: { PATH: `${join(dir, 'bin')}:/usr/bin:/bin`, HOME: dir }, stdio: ['pipe', 'pipe', 'pipe'] });
  };
}

test('the way asks where the far socket is once, then opens one ssh that carries it and ticks', async (t) => {
  const dir = home(t);
  const log = [];
  const told = [];
  const counted = [];
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), onTold: (text) => told.push(text), count: (kind) => counted.push(kind), start: localSsh(dir, log) });
  t.after(() => way.stop());
  await way.ready(5000);
  assert.equal(log.length, 2, 'a hello, then the ssh that stays');
  assert.ok(!log[0].includes('-L'));
  assert.equal(log[1][log[1].indexOf('-L') + 1], `${join(dir, 'lines', 'far.sock')}:/made/up/herdr.sock`);
  assert.deepEqual(counted, ['ssh', 'ssh']);
  assert.deepEqual(way.state(), { mode: 'forward', up: true, there: '/made/up/herdr.sock', herdr: join(dir, 'bin', 'herdr') });
  assert.equal(way.reads, true);
  assert.equal(way.snapshot, undefined, 'the picture is asked for over the carried socket, not of the loop');
  for (let i = 0; i < 200 && !told.length; i += 1) await pause(10);
  assert.deepEqual(told, [''], 'the first tick says there are no pairings there');
  await way.ready(5000);
  assert.equal(log.length, 2, 'a way that is up starts nothing more');
});

test('a far sshd that will not carry a socket puts the reading on the far loop', async (t) => {
  const dir = home(t);
  const log = [];
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, log) });
  t.after(() => way.stop());
  await way.ready(5000);
  // Nothing answers at the carried socket (no ssh made it here), though Herdr says it runs there.
  way.failed(new Error('ENOENT'));
  way.failed(new Error('ENOENT'));
  for (let i = 0; i < 300 && way.state().mode !== 'loop'; i += 1) await pause(10);
  assert.equal(way.state().mode, 'loop');
  writeFileSync(join(dir, 'snapshot.json'), '{"id":"cli:api:snapshot","result":{"snapshot":{"agents":[],"panes":[],"workspaces":[]}}}\n');
  await way.ready(5000);
  assert.ok(!log.at(-1).includes('-L'), 'the ssh is opened again without a socket to carry');
  assert.equal(way.reads, false);
  assert.equal(way.quiet, false, 'the changes still come as they happen, over Herdr\'s own remote-api-bridge');
  assert.equal(way.via(), 'far loop');
  assert.equal(JSON.parse(await way.snapshot(3000)).result.snapshot.agents.length, 0);
  assert.equal(JSON.parse(await way.snapshot(3000)).result.snapshot.agents.length, 0, 'an unchanged picture is given again from the last one sent');
});

test('a Herdr too old to be spoken to over ssh is read on a quick beat', async (t) => {
  const dir = home(t);
  writeFileSync(join(dir, 'old'), '');
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, []) });
  t.after(() => way.stop());
  await way.ready(5000);
  way.failed(new Error('closed before answering'));
  way.failed(new Error('closed before answering'));
  for (let i = 0; i < 300 && way.state().mode !== 'loop'; i += 1) await pause(10);
  await way.ready(5000);
  assert.equal(way.quiet, true);
  assert.equal(way.beat(), 500);
  assert.equal(way.via(), 'far loop on a beat');
});

test('a far Herdr that is not running is no reason to give up the carried socket', async (t) => {
  const dir = home(t);
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, []) });
  t.after(() => way.stop());
  await way.ready(5000);
  writeFileSync(join(dir, 'status.json'), '{"status":"not_running","running":false,"socket":"/made/up/herdr.sock"}\n');
  way.failed(new Error('closed before answering'));
  way.failed(new Error('closed before answering'));
  await pause(400);
  assert.equal(way.state().mode, 'forward');
  assert.equal(way.state().up, true, 'the ssh is kept for Herdr\'s return');
});

test('a far side that is only slow keeps its ssh; one silent try after try gets a new one', async (t) => {
  const dir = home(t);
  const log = [];
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, log) });
  t.after(() => way.stop());
  await way.ready(5000);
  const quiet = Object.assign(new Error('no answer in 2000 ms'), { quiet: true });
  for (let i = 0; i < 3; i += 1) way.failed(quiet);
  assert.equal(way.state().up, true, 'three late answers: the same ssh stands');
  await way.ready(5000);
  assert.equal(log.length, 2);
  way.failed(quiet);
  assert.equal(way.state().up, false, 'the fourth in a row: it is let go');
  await way.ready(5000);
  assert.equal(log.length, 3, 'and the next try opens a new one, straight to the socket it already knows');
  way.failed(Object.assign(new Error('half a message'), { soft: true }));
  assert.equal(way.state().up, true, 'half a message says nothing against the ssh');
});

test('a slow far side is asked for the picture one tick at a time: none is sent while it owes an answer', async (t) => {
  const dir = home(t);
  const way = createFarWay({ id: 'far', target: 'someone@far', here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, []) });
  t.after(() => way.stop());
  await way.ready(5000);
  way.failed(new Error('ENOENT'));
  way.failed(new Error('ENOENT'));
  for (let i = 0; i < 300 && way.state().mode !== 'loop'; i += 1) await pause(10);
  writeFileSync(join(dir, 'snapshot.json'), '{"id":"cli:api:snapshot","result":{"snapshot":{"agents":[],"panes":[],"workspaces":[]}}}\n');
  await way.ready(5000);
  await way.snapshot(3000);
  const asked = async () => (await spawnSyncText('cat', [join(dir, 'calls')])).split('\n').filter((line) => line === 'api snapshot').length;
  const before = await asked();
  writeFileSync(join(dir, 'slow'), '');
  await assert.rejects(way.snapshot(100), /no answer from the far side in 100 ms/);
  const second = way.snapshot(3000);
  const third = way.snapshot(3000);
  await pause(150);
  assert.equal(await asked(), before + 1, 'the loop is still on the first: the others have not been sent');
  await assert.rejects(way.snapshot(50), /no answer from the far side in 50 ms/, 'one that cannot be sent in its time says so');
  assert.equal(JSON.parse(await second).result.snapshot.agents.length, 0);
  assert.equal(JSON.parse(await third).result.snapshot.agents.length, 0);
  assert.equal(await asked(), before + 3);
});

test('a saved target that ssh could take for an option is never given to ssh', async (t) => {
  const dir = home(t);
  const log = [];
  for (const target of ['-oProxyCommand=touch${IFS}x', 'some one@far', '', undefined]) {
    const way = createFarWay({ id: 'far', target, here: join(dir, 'lines', 'far.sock'), start: localSsh(dir, log) });
    await assert.rejects(way.ready(1000), /not one the line can use/);
    way.stop();
  }
  assert.equal(log.length, 0, 'no ssh was started');
});
