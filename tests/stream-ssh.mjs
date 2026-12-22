// The line to another machine over the real OpenSSH, not the simulated one:
//   node tests/stream-ssh.mjs [port]
// A private sshd is started on 127.0.0.1 with keys made for the run, and every command that comes
// through it is run in the simulated machine's folder, so nothing outside the run is reached. It
// prints how soon a blocked agent shows, and again after Herdr restarts behind the connection,
// after the connection is cut, while it is stalled, and what is left when the bridge is killed.
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { loadavg, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { simulate, nap, percentile } from './simfleet.mjs';

const port = Number(process.argv[2] ?? 4871);
const SSHD = '/usr/sbin/sshd';
if (!existsSync(SSHD)) {
  console.log('not run: there is no sshd here');
  process.exit(1);
}
const dir = mkdtempSync(join(tmpdir(), 'hk-'));
const at = (name) => join(dir, name);
for (const name of ['host', 'mine']) execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'sample', '-f', at(name)]);
writeFileSync(at('config'), `Host m1
  HostName 127.0.0.1
  Port ${port}
  User ${userInfo().username}
  IdentityFile ${at('mine')}
  IdentitiesOnly yes
  IdentityAgent none
  UserKnownHostsFile ${at('known')}
  StrictHostKeyChecking accept-new
  LogLevel ERROR
`);
writeFileSync(at('ssh'), `#!/bin/bash
words=(); for word in "$@"; do words+=("\${word/#someone@/}"); done
exec /usr/bin/ssh -F '${at('config')}' "\${words[@]}"
`, { mode: 0o700 });
const sim = await simulate({ remotes: 1, ssh: at('ssh') });
const [, far] = sim.machines;
writeFileSync(at('entry'), `#!/bin/sh
export HOME='${join(sim.top, 'm1')}' SIM_DIR=m1 PATH='${join(sim.top, 'bin')}':"$PATH"
exec /bin/sh -c "$SSH_ORIGINAL_COMMAND"
`, { mode: 0o700 });
writeFileSync(at('keys'), `command="${at('entry')}",no-pty,no-agent-forwarding,no-X11-forwarding ${execFileSync('cat', [at('mine.pub')])}`);
chmodSync(at('keys'), 0o600);
writeFileSync(at('sshd'), `Port ${port}
ListenAddress 127.0.0.1
HostKey ${at('host')}
AuthorizedKeysFile ${at('keys')}
PidFile none
UsePAM no
StrictModes no
PasswordAuthentication no
KbdInteractiveAuthentication no
LogLevel ERROR
`);
const sshd = spawn(SSHD, ['-D', '-e', '-f', at('sshd')], { stdio: ['ignore', 'ignore', 'inherit'] });
const table = () => execFileSync('ps', ['-axo', 'pid=,ppid=,command=']).toString().trim().split('\n').map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(([, pid, ppid, command]) => ({ pid: Number(pid), ppid: Number(ppid), command }));
const under = (pid, all = table()) => all.filter((item) => item.ppid === pid).flatMap((item) => [item, ...under(item.pid, all)]);
const there = () => under(sshd.pid);
const here = () => table().filter((item) => item.command.includes(at('config')));
const signal = (list, name) => list.forEach(({ pid }) => { try { process.kill(pid, name); } catch {} });
let failed = 0;
const say = (good, text) => {
  failed += good ? 0 : 1;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${text} (load ${loadavg()[0].toFixed(0)})`);
};
try {
  for (let i = 0; i < 50; i += 1) {
    const answered = await new Promise((resolve) => { const s = connect(port, '127.0.0.1', () => { s.destroy(); resolve(true); }); s.on('error', () => resolve(false)); });
    if (answered) break;
    await nap(100);
  }
  const bridge = await sim.bridge();
  const page = await bridge.page();
  let turn = 0;
  const block = async (ms = 60000) => {
    const pane = `w1:p${1 + (turn++ % 4)}`;
    const began = Date.now();
    const seq = far.set(pane, 'blocked');
    const shown = await page.until((now) => now.agent('bravo', pane)?.seq === seq && now.agent('bravo', pane).status === 'blocked', ms);
    far.set(pane, 'working');
    await nap(200 + Math.random() * 600);
    return shown && shown - began;
  };
  const listening = async (ms) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (far.watching) return true;
      await nap(50);
    }
    return false;
  };
  say(await listening(20000), 'the line came up over the real ssh');
  const took = [];
  for (let i = 0; i < 20; i += 1) took.push(await block());
  say(took.every((ms) => ms !== null && ms < 1000), `20 blocks: median ${percentile(took, 0.5)} ms, worst ${Math.max(...took)} ms`);
  const starts = bridge.starts().filter(({ file }) => file.endsWith('ssh'));
  say(starts.length <= 4, `${starts.length} ssh starts so far: ${starts.map(({ args }) => args.filter((word) => /^-[GMO]$|^cat/.test(word)).join(' ') || 'one of its own').join(', ')}`);

  await far.restart(1500);
  say((await block()) < 5000 && (await listening(20000)), 'Herdr restarted behind the connection: a block showed and the line came back');
  say((await block()) < 1000, 'and the next one came over the line');

  signal(there(), 'SIGKILL');
  const cut = await block();
  say(cut !== null && cut < 6000, `the connection was cut: a block showed after ${cut} ms`);
  say(await listening(30000), 'the line came back after the cut');

  signal(here().filter(({ command }) => command.includes(' -M ')), 'SIGKILL');
  const killed = await block();
  say(killed !== null && killed < 6000, `the ssh here was killed: a block showed after ${killed} ms`);
  await nap(1000);
  say(await listening(30000), 'the line came back, though the killed ssh left its socket behind');

  const stalled = there();
  signal(stalled, 'SIGSTOP');
  const late = await block();
  say(late !== null && late < 6000, `the connection stalled: a block showed after ${late} ms`);
  await nap(17000);
  signal(stalled, 'SIGCONT');
  say(await listening(30000), 'the line came back after the stall');
  await nap(3000);
  say(there().filter(({ command }) => /entry|\bsh\b/.test(command)).length <= 2, `${there().length} processes on the far side with one connection open`);

  bridge.child.kill('SIGKILL');
  await nap(3000);
  say(!here().length && !there().length, `the bridge was killed: ${here().length} ssh left here, ${there().length} processes on the far side`);
  if (failed) console.log(bridge.log());
} finally {
  await sim.end().catch(() => {});
  signal([...there(), ...here()], 'SIGKILL');
  sshd.kill();
  rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all held');
process.exitCode = failed ? 1 : 0;
