// A stand-in for the herdr command, for the simulator (tests/sim/world.mjs). It answers the
// calls the bridge and its far side make, from the stand-in Herdr of the machine it is run
// "on": SIM_MACHINE when the simulator ran it as that machine's far side, else the machine
// the bridge is on. With --machine it goes over the simulator's network as an ssh would.
// Every run is written to starts.log, which is how the simulator counts programs started.
import net from 'node:net';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.SIM_DIR;
const world = JSON.parse(readFileSync(join(dir, 'world.json'), 'utf8'));
let argv = process.argv.slice(2);
const who = process.env.SIM_WHO || '';
appendFileSync(join(dir, 'starts.log'), `${JSON.stringify({ t: Date.now(), what: 'herdr', on: process.env.SIM_MACHINE || 'bridge', who, argv })}\n`);
let machine = null;
if (argv[0] === '--machine') {
  machine = argv[1];
  argv = argv.slice(2);
}
if (argv[0] === '--session') argv = argv.slice(2);
const on = process.env.SIM_MACHINE || world.local;
const socket = world.machines[on]?.socket;
const [group, cmd, ...rest] = argv;
const quote = (word) => `'${String(word).replace(/'/g, "'\\''")}'`;

function fail(code, message) {
  process.stderr.write(`${JSON.stringify({ id: `cli:${group}:${cmd}`, error: { code, message } })}\n`);
  process.exit(1);
}

// One question to the stand-in Herdr, as its socket takes them. Gives the answering line.
function ask(method, params) {
  return new Promise((resolve, reject) => {
    const conn = net.connect(socket);
    let buffer = '';
    conn.setEncoding('utf8');
    conn.on('data', (chunk) => (buffer += chunk));
    conn.on('error', () => reject(new Error(`no herdr server is running at ${socket}`)));
    conn.on('close', () => resolve(buffer.split('\n')[0]));
    conn.write(`${JSON.stringify({ id: `cli:${group}:${cmd}`, method, params })}\n`);
  });
}

if (machine) {
  // As Herdr does for a saved machine: the same command, run on that machine over ssh.
  const entry = Object.entries(world.machines).find(([id, item]) => id === machine || item.label === machine);
  if (!entry) fail('machine_not_found', `no saved machine ${machine}`);
  const conn = net.connect(join(dir, 'net.sock'));
  let buffer = '';
  let code = 255;
  conn.setEncoding('utf8');
  conn.on('error', () => fail('ssh_failed', 'ssh: could not reach the simulator'));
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
  conn.on('close', () => process.exit(code));
  conn.write(`${JSON.stringify({ kind: 'ssh', who, target: entry[1].target, command: `herdr ${argv.map(quote).join(' ')}` })}\n`);
  conn.write(`${JSON.stringify({ end: true })}\n`);
} else if (group === '--version') {
  // As Herdr 0.9.5 does: the bridge asks which Herdr this is before anything else.
  console.log('herdr 0.9.5');
} else if (group === 'machine' && cmd === 'list') {
  const saved = Object.entries(world.machines).filter(([id]) => id !== world.local).map(([id, item]) => ({ id: `ssh_${id}`, label: item.label, target: item.target, session: 'default', enabled: true, selected: false }));
  console.log(JSON.stringify(saved, null, 2));
} else if (group === 'status' && cmd === 'server') {
  const running = await new Promise((resolve) => {
    if (!existsSync(socket)) return resolve(false);
    const conn = net.connect(socket);
    conn.on('connect', () => (conn.destroy(), resolve(true)));
    conn.on('error', () => resolve(false));
  });
  console.log(JSON.stringify({ status: running ? 'running' : 'not_running', running, version: '0.9.5', protocol: 22, socket }));
} else if (group === 'remote-api-bridge') {
  if (world.machines[on].old) {
    process.stderr.write('unknown command: remote-api-bridge\n');
    process.exit(2);
  }
  if (cmd === '--check') console.log('herdr-api-bridge-v1');
  else {
    const conn = net.connect(socket);
    conn.on('error', () => process.exit(1));
    conn.on('close', () => process.exit(0));
    process.stdin.pipe(conn);
    conn.pipe(process.stdout);
  }
} else if (group === 'api' && cmd === 'snapshot') {
  try {
    console.log(await ask('session.snapshot', {}));
  } catch (error) {
    fail('server_not_running', error.message);
  }
} else if (group === 'agent' && cmd === 'read') {
  const at = (flag) => rest[rest.indexOf(flag) + 1];
  try {
    const said = JSON.parse(await ask('agent.read', { target: rest[0], source: (at('--source') || 'recent').replace(/-/g, '_'), lines: Number(at('--lines')) || undefined, ...(rest.includes('--format') && { format: at('--format') }) }));
    if (said.error) fail(said.error.code, said.error.message);
    process.stdout.write(said.result.read.text);
  } catch (error) {
    fail('server_not_running', error.message);
  }
} else if (group === 'agent' && ['send-keys', 'prompt'].includes(cmd)) {
  appendFileSync(join(dir, 'input.log'), `${JSON.stringify({ on, cmd, pane: rest[0], args: rest.slice(1) })}\n`);
  console.log('{}');
} else console.log('{}');
