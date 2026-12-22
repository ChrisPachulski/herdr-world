// A whole fleet over plain tmux: one bridge, this machine's tmux server, another machine's reached
// by ssh, and a machine that does not answer. Every action of the page is done on the far one.
//
// The ssh here is a stand-in that runs what it is given in a folder of its own. With
// HERDR_WORLD_SSH_TEST=localhost the real ssh carries it instead, to a machine that must share
// this one's files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenOf } from './fixture-tmux.mjs';

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const skip = spawnSync('tmux', ['-V']).error ? 'tmux is not installed' : false;
const carrier = process.env.HERDR_WORLD_SSH_TEST ?? '';

test('every action of the page works on a machine that has tmux and no Herdr, over ssh', { skip, timeout: 120000 }, async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'tmux-fleet-'));
  const far = join(home, 'far');
  const bin = join(home, 'bin');
  const folder = join(home, 'far.agents');          // what the far agents draw, and what was typed into them
  for (const each of [far, bin, folder, join(home, 'near.agents'), join(far, 'deck work')]) mkdirSync(each);
  const run = (file, body) => writeFileSync(file, body, { mode: 0o700 });
  const tmux = (socket, ...args) => execFileSync('tmux', ['-u', '-S', join(home, socket), '-f', '/dev/null', ...args], {
    env: { PATH: `${bin}${delimiter}${process.env.PATH}`, HOME: far, AGENTS: join(home, socket.replace('.tmux', '.agents')), SHELL: '/bin/sh', TERM: 'xterm-256color' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trimEnd();
  t.after(() => {
    for (const socket of ['near.tmux', 'far.tmux']) try { tmux(socket, 'kill-server'); } catch { /* it had gone already */ }
    rmSync(home, { recursive: true, force: true });
  });

  // The agent the owner's launcher starts: it draws what a test puts there, first an empty box.
  symlinkSync(here('tmux-agent.mjs'), join(home, 'claude'));
  const draw = (pane, status, said) => {
    writeFileSync(join(folder, `${pane}.part`), JSON.stringify(screenOf(status, said)));
    renameSync(join(folder, `${pane}.part`), join(folder, `${pane}.screen`));
  };
  writeFileSync(join(home, 'first.screen'), JSON.stringify(screenOf('done', 'Ready.')));
  run(join(bin, 'claude'), `#!/bin/sh\ncp '${home}/first.screen' "$AGENTS/$TMUX_PANE.screen"\nexec '${process.execPath}' '${home}/claude' "$AGENTS" "$TMUX_PANE"\n`);
  run(join(bin, 'ssh'), `#!/bin/sh
echo "$*" >> '${home}/ssh.asked'
while [ "$1" = -o ]; do shift 2; done
target=$1; shift
[ "$target" = gone ] && { echo 'ssh: connect to host gone: Operation timed out' >&2; exit 255; }
${carrier ? `exec /usr/bin/ssh -o BatchMode=yes -o ConnectTimeout=8 '${carrier}' "export HOME='${far}'; $*"` : `exec env -i HOME='${far}' PATH=/usr/bin:/bin sh -c "$*"`}
`);
  // A Herdr of the far machine's own, which nothing here has any business with.
  mkdirSync(join(far, '.local', 'bin'), { recursive: true });
  run(join(far, '.local', 'bin', 'herdr'), `#!/bin/sh\necho "$*" >> '${home}/herdr.asked'\necho '{"server":{"socket":"${home}/none.sock"}}'\n`);
  writeFileSync(join(far, '.profile'), `PATH='${bin}':$PATH\n`);     // a new shell there is a login shell, which sets PATH anew
  const typed = (pane) => (existsSync(join(folder, `${pane}.typed`)) ? readFileSync(join(folder, `${pane}.typed`), 'utf8') : '');

  const start = (socket, session) => tmux(socket, 'new-session', '-d', '-x', '120', '-y', '40', '-s', session, '-P', '-F', '#{pane_id}', 'exec claude');
  start('near.tmux', 'here');
  const asked = start('far.tmux', 'Deck work');
  for (const end = Date.now() + 10000; !tmux('far.tmux', 'capture-pane', '-p', '-t', asked).includes('Ready.');) if (Date.now() > end) assert.fail('The agent did not start');
  draw(asked, 'blocked', 'Delete old.txt?\n1. Yes\n2. No');

  const machines = join(home, 'machines.json');
  writeFileSync(machines, JSON.stringify([{ label: 'studio', target: 'me@studio', socket: join(home, 'far.tmux') }, { label: 'attic', target: 'gone' }]));
  const example = JSON.parse(readFileSync(here('../fleet.example.json')));
  const place = (i, id, match) => ({ ...example.machines[i], id, name: id.toUpperCase(), short: id.toUpperCase(), match: [match], bridge: false });
  writeFileSync(join(home, 'fleet.json'), JSON.stringify({ ...example, names: false, launchers: ['claude', 'nothing'], machines: [place(0, 'near', hostname().split('.')[0].toLowerCase()), place(1, 'far', 'studio'), place(2, 'dark', 'attic')] }));

  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve) => { socket.close(resolve); });
  const base = `http://127.0.0.1:${port}`;
  const bridge = spawn(process.execPath, [here('../bridge/server.mjs')], {
    env: { PATH: `${bin}${delimiter}${process.env.PATH}`, HOME: home, PORT: String(port), HERDR_BIN: here('../bridge/herdr-tmux.mjs'), HERDR_TMUX_SOCKET: join(home, 'near.tmux'), HERDR_TMUX_MACHINES: machines,
      HERDR_WORLD_NAMES: 'off', HERDR_WORLD_FLEET: join(home, 'fleet.json'), HERDR_WORLD_KEEP: join(home, 'keep') },
  });
  const closed = once(bridge, 'close');
  t.after(async () => { bridge.kill(); await closed; });
  bridge.stderr.resume();
  await new Promise((resolve, reject) => {
    bridge.stdout.on('data', (chunk) => { if (String(chunk).includes(base)) resolve(); });
    bridge.once('close', () => reject(new Error('The bridge stopped at startup')));
  });

  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  assert.ok(token, 'the bridge gives this account its page');
  const post = async (what, body) => {
    const answer = await fetch(`${base}/api/${what}`, { method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' }, body: JSON.stringify({ machine: 'far', ...body }) });
    return { status: answer.status, ...(await answer.json()) };
  };
  const reader = (await fetch(`${base}/events?t=${token}`)).body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let rest = '';
  let last;
  // The next picture the page would get in which this holds.
  const until = async (holds) => {
    for (const end = Date.now() + 30000; ;) {
      if (Date.now() > end) assert.fail(`That did not come about. The last picture: ${JSON.stringify(last)}`);
      const at = rest.indexOf('\n\n');
      if (at < 0) {
        const { value, done } = await reader.read();
        if (done) throw new Error('The stream ended');
        rest += value;
        continue;
      }
      const frame = rest.slice(0, at);
      rest = rest.slice(at + 2);
      if (!frame.startsWith('data: ')) continue;
      last = JSON.parse(frame.slice(6));
      const by = Object.fromEntries(last.machines.map((machine) => [machine.id, { ...machine, agents: machine.workspaces.flatMap((space) => space.agents) }]));
      const got = holds(by);
      if (got) return got;
    }
  };

  const [question, dark] = await until(({ near, far: there, dark: gone }) => near.agents.length === 1 && gone.error && there.agents[0]?.dialog?.revision && [there.agents[0], gone]);
  assert.equal(question.status, 'blocked');
  assert.equal(question.dialog.question, 'Delete old.txt?');
  assert.equal(dark.online, false);
  assert.match(dark.error, /Operation timed out/);

  const { pane } = question;
  assert.equal((await post('prompt', { pane, text: 'hello' })).code, 'agent_blocked');
  assert.equal((await post('keys', { pane, keys: ['1'], seq: question.seq, revision: question.dialog.revision })).status, 200);
  const took = '\x1b[B\x1b[A\r';                     // its pointer moved off the first answer, and once that was seen, back on and Enter
  assert.equal(typed(asked), took);
  draw(asked, 'done', 'Deleted.');
  await until(({ far: there }) => there.agents[0]?.status === 'done' || there.agents[0]?.status === 'idle');
  assert.equal((await post('prompt', { pane, text: "Now it's\nthe other; one;" })).status, 200);
  assert.equal(typed(asked), `${took}\x1b[200~Now it's\nthe other; one;\x1b[201~\r`);

  const second = await post('open', { pane, launcher: 'claude' });
  assert.equal(second.status, 200, second.error);
  const other = second.key.slice('far/'.length);
  await until(({ far: there }) => there.agents.length === 2);
  assert.equal((await post('rename', { pane: other, name: 'Second look' })).status, 200);
  assert.ok(tmux('far.tmux', 'list-windows', '-a', '-F', '#{window_name}').split('\n').includes('Second look'));
  const none = await post('open', { pane, launcher: 'nothing' });
  assert.equal(none.status, 502);
  assert.match(none.error, /not found/);
  assert.equal(tmux('far.tmux', 'list-windows', '-a').split('\n').length, 2, 'no stray shell is left');
  assert.equal((await post('close', { pane: other, sure: true })).status, 200);
  assert.equal(tmux('far.tmux', 'list-windows', '-a').split('\n').length, 1);

  const space = await post('open', { ship: last.free[0], folder: '~/deck work', launcher: 'claude', name: 'v2: new deck' });
  assert.equal(space.status, 200, space.error);
  const made = await until(({ far: there }) => there.workspaces.find((item) => item.agents.some((agent) => `far/${agent.pane}` === space.key)));
  assert.equal(made.name ?? made.label, 'v2: new deck');
  assert.match(tmux('far.tmux', 'list-panes', '-a', '-F', '#{pane_current_path}'), /\/far\/deck work$/m);
  assert.equal((await post('rename', { workspace: made.id, name: 'Old deck' })).status, 200);
  assert.match(tmux('far.tmux', 'list-sessions', '-F', '#{session_name}'), /^Old deck$/m);
  assert.equal(tmux('near.tmux', 'list-panes', '-a').split('\n').length, 1, 'nothing was done on this machine');
  assert.ok(!existsSync(join(home, 'herdr.asked')), 'over tmux the far machine\'s own Herdr is never asked');
  assert.doesNotMatch(readFileSync(join(home, 'ssh.asked'), 'utf8'), /(?:^|\s)-M\s/, 'and no connection is kept open to reach one');
});
