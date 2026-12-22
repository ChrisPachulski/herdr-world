// A stand-in for ssh, for the simulator (tests/sim/world.mjs). It hands the command it was
// given, and what it reads, to the simulator's network, which runs the command as the far
// machine and carries the bytes back late, or not at all, as it has been told to. `-L
// here:there` is honoured for socket files: a connection to `here` becomes one to `there` on
// the far machine. Every run is written to starts.log.
import net from 'node:net';
import { appendFileSync, chmodSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.SIM_DIR;
const args = process.argv.slice(2);
const who = process.env.SIM_WHO || '';
appendFileSync(join(dir, 'starts.log'), `${JSON.stringify({ t: Date.now(), what: 'ssh', on: 'bridge', who, argv: args.map((arg) => arg.slice(0, 60)) })}\n`);
const forwards = [];
let target = null;
let command = '';
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '-o') i += 1;
  else if (args[i] === '-L') forwards.push(args[i += 1]);
  else if (args[i].startsWith('-')) continue;
  else {
    target = args[i];
    command = args.slice(i + 1).join(' ');
    break;
  }
}
const network = join(dir, 'net.sock');
const listeners = [];
const quit = (code) => {
  for (const [server, file] of listeners) {
    server.close();
    try {
      unlinkSync(file);
    } catch {
      // gone already
    }
  }
  process.exit(code);
};
process.on('SIGTERM', () => quit(255));
process.on('SIGINT', () => quit(255));

for (const forward of forwards) {
  const [here, there] = forward.split(':');
  if (existsSync(here)) unlinkSync(here);
  const server = net.createServer((local) => {
    const far = net.connect(network);
    far.on('error', () => local.destroy());
    local.on('error', () => far.destroy());
    far.write(`${JSON.stringify({ kind: 'forward', target, path: there })}\n`);
    local.pipe(far);
    // A far sshd that will not carry a socket file: a real ssh says so on its error output,
    // each time a connection is tried, and the connection finds nobody there.
    far.once('data', (first) => {
      if (first.toString() === '!refused\n') {
        process.stderr.write('channel 2: open failed: administratively prohibited: open failed\n');
        local.destroy();
        return;
      }
      local.write(first);
      far.pipe(local);
    });
    local.on('close', () => far.destroy());
    far.on('close', () => local.destroy());
  });
  server.listen(here, () => chmodSync(here, 0o600));
  listeners.push([server, here]);
}

const conn = net.connect(network);
let buffer = '';
let code = 255;
conn.setEncoding('utf8');
conn.on('error', () => {
  process.stderr.write('ssh: could not reach the simulator\n');
  quit(255);
});
conn.on('data', (chunk) => {
  buffer += chunk;
  for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
    const frame = JSON.parse(buffer.slice(0, at));
    buffer = buffer.slice(at + 1);
    if (frame.o) process.stdout.write(Buffer.from(frame.o, 'base64'));
    else if (frame.e) process.stderr.write(Buffer.from(frame.e, 'base64'));
    else if ('x' in frame) code = frame.x;
  }
});
conn.on('close', () => quit(code));
conn.write(`${JSON.stringify({ kind: 'ssh', who, target, command })}\n`);
process.stdin.on('data', (chunk) => conn.write(`${JSON.stringify({ i: chunk.toString('base64') })}\n`));
process.stdin.on('end', () => conn.write(`${JSON.stringify({ end: true })}\n`));
process.stdin.on('error', () => {});
