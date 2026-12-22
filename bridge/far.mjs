// One ssh to another machine, kept open and shared. It carries three things: a small shell there
// that this bridge asks for what it would otherwise start an ssh for each time, Herdr's own socket
// on that machine, brought here for a line (bridge/line.mjs), and the bridge's other ssh commands,
// which go through it as a control master. Nothing is installed or left running there: the shell
// is sh, it runs only while this ssh does, and it ends when the bridge does.
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { socketOf } from './herdr.mjs';

const QUIET = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8'];
// Two missed answers, five seconds apart, end an ssh whose other end has gone to sleep.
const ALIVE = ['-o', 'ServerAliveInterval=5', '-o', 'ServerAliveCountMax=2'];
const OPEN_WAIT = 20000;                            // ms for the ssh to open and its shell to answer

// Where ssh keeps the shared connections' sockets: a folder of this bridge's own, named by its
// process so that one left by a bridge that was killed is cleared by the next. The path has to be
// short, since a socket's may not pass about 100 characters.
export function socketDir(top = tmpdir(), pid = process.pid) {
  for (const name of readdirSync(top)) {
    const owner = name.match(/^hw-(\d+)-\w{6}$/)?.[1];
    if (!owner || Number(owner) === pid) continue;
    try {
      process.kill(Number(owner), 0);
    } catch (error) {
      if (error.code === 'ESRCH') rmSync(path.join(top, name), { recursive: true, force: true });
    }
  }
  return mkdtempSync(path.join(top, `hw-${pid}-`));
}

// Ask Herdr there where its socket is. ssh gives a shorter PATH than a login shell, so the places
// herdr is installed to are looked in as well. `session` is the saved machine's, by name.
export function findSocket(session) {
  const named = session && session !== 'default' && /^[A-Za-z0-9._-]+$/.test(session) ? ` --session ${session}` : '';
  return `h=$(command -v herdr) || for h in "$HOME/.local/bin/herdr" /opt/homebrew/bin/herdr /usr/local/bin/herdr /home/linuxbrew/.linuxbrew/bin/herdr "$HOME/.cargo/bin/herdr"; do [ -x "$h" ] && break; done; "$h"${named} status --json`;
}

// Print a file there only when it is not as it was last printed: the shell keeps what it sent.
// `whole` asks for all of it whatever was sent, for when the last of it could not be used.
export function changed(file, whole = false) {
  return `${whole ? 'sent=; ' : ''}if n=$(cat ${file} 2>&1); then if [ "x$n" = "$sent" ]; then echo same; else sent="x$n"; printf 'new\\n%s\\n' "$n"; fi; else sent=; printf '%s\\n' "$n"; false; fi`;
}

export function createFar({ target, session, dir, onDown = () => {} }) {
  // The socket this connection is shared by. Each has a new one: an ssh that was killed leaves its
  // file behind, and the next could not take the same path.
  let control = null;
  let child = null;
  let up = false;
  let opening = null;
  let queue = [];                                   // what has been asked of the shell, oldest first
  let heard = '';
  let said = '';
  let brought = null;                               // Herdr's socket there and here, while this connection lasts

  // The shell ended, or stopped making sense: everything asked of it has failed.
  function end(why) {
    if (!child) return;
    const [was, waiting, told] = [child, queue, up];
    child = null;
    up = false;
    queue = [];
    heard = '';
    brought = null;
    was.kill();
    for (const asked of waiting) asked.fail(new Error(why));
    if (told) onDown(why);
  }

  function hear(chunk) {
    heard += chunk;
    while (queue.length) {
      const found = heard.match(new RegExp(`\n${queue[0].mark} (\\d+)\n`));
      if (!found) return;
      const asked = queue.shift();
      const text = heard.slice(0, found.index);
      heard = heard.slice(found.index + found[0].length);
      if (found[1] === '0') asked.pass(text);
      else asked.fail(new Error(text.trim().split('\n').pop().slice(0, 300) || `it ended with ${found[1]}`));
    }
  }

  // Run `command` in the shell there and give what it printed. One that does not answer in time
  // ends the connection, since what comes after it could not be told apart.
  function tell(command, timeout = 15000) {
    return new Promise((resolve, reject) => {
      if (!child) {
        reject(new Error('no connection'));
        return;
      }
      const mark = randomBytes(8).toString('hex');
      const timer = setTimeout(() => end('no answer in time'), timeout);
      const done = (settle) => (value) => {
        clearTimeout(timer);
        settle(value);
      };
      queue.push({ mark, pass: done(resolve), fail: done(reject) });
      child.stdin.write(`{ ${command}\n} </dev/null 2>&1\nprintf '\\n%s %s\\n' ${mark} "$?"\n`);
    });
  }

  // Open the connection, once for all who ask while it opens.
  function open() {
    if (up) return Promise.resolve();
    opening ??= (async () => {
      if (control) rmSync(control, { force: true });
      control = path.join(dir, randomBytes(3).toString('hex'));
      const mine = spawn('ssh', ['-M', '-S', control, ...QUIET, ...ALIVE, '-o', 'ControlPersist=no', '-T', target, 'exec sh'], { stdio: ['pipe', 'pipe', 'pipe'] });
      child = mine;
      said = '';
      const gone = (why) => child === mine && end(why);
      mine.stdout.setEncoding('utf8');
      mine.stdout.on('data', (chunk) => child === mine && hear(chunk));
      mine.stderr.on('data', (chunk) => (said = `${said}${chunk}`.slice(-2000)));
      mine.stdin.on('error', () => {});
      mine.on('error', (error) => gone(error.message));
      mine.on('close', () => gone(said.trim().split('\n').pop().slice(0, 300) || 'the connection ended'));
      // Whatever a shell's own start-up prints comes before this answer and is dropped with it.
      await tell(':', OPEN_WAIT);
      up = true;
    })().finally(() => (opening = null));
    return opening;
  }

  return {
    open,
    tell,
    get up() {
      return up;
    },
    // For the bridge's other ssh commands to this machine: go through this connection.
    through: () => (up ? ['-S', control] : []),
    // Whether Herdr's socket there has been brought here over the connection that is open.
    get brought() {
      return Boolean(brought);
    },
    // Herdr's socket there, as a socket here. Brought once, since it stays good when Herdr restarts;
    // `again` asks Herdr there once more where it is.
    async socket(again = false) {
      await open();
      if (brought && !again) return brought.here;
      const there = socketOf(await tell(findSocket(session)));
      if (typeof there !== 'string' || !/^\/[^:\n]+$/.test(there)) throw new Error('Herdr there did not say where its socket is');
      if (brought?.there === there) return brought.here;
      const here = path.join(dir, randomBytes(3).toString('hex'));
      await new Promise((resolve, reject) => {
        execFile('ssh', ['-S', control, ...QUIET, '-O', 'forward', '-L', `${here}:${there}`, target], { timeout: 10000 }, (error, stdout, stderr) => (error ? reject(new Error(stderr.trim() || error.message)) : resolve()));
      });
      brought = { there, here };
      return here;
    },
    close: (why = 'closed') => end(why),
  };
}

// Whether another machine can be reached at all, without starting anything: its ssh port takes a
// connection or it does not. A machine that is asleep can then be asked often at no cost. The
// answer is only given where it has been right before: null, "cannot say", until this port has
// taken a connection, for a machine reached through another host or by a
// command, and where this system keeps the bridge's own connections off the network.
// `right` is what is remembered of that from before, and `remember` is told when it changes.
export function createKnock(target, { settings = sshSettings, wait = 3000, right = false, remember = () => {} } = {}) {
  let where;
  const once = (host, port) => new Promise((resolve) => {
    const socket = connect({ host, port, timeout: wait });
    const done = (answer) => () => {
      socket.destroy();
      resolve(answer);
    };
    socket.on('connect', done(true));
    socket.on('timeout', done(false));
    socket.on('error', done(false));
  });
  const knock = async () => {
    where ??= settings(target);
    const at = await where;
    if (!at) return null;
    const answered = await once(at.host, at.port);
    if (answered && !right) remember((right = true));
    return answered || (right ? false : null);
  };
  // The machine has just answered by ssh itself, so a port that does not is not to be believed.
  const check = async () => {
    where ??= settings(target);
    const at = await where;
    const answered = Boolean(at) && (await once(at.host, at.port));
    if (answered !== right) remember((right = answered));
  };
  return { knock, check, get right() { return right; } };
}

// Where ssh would connect to, by its own settings; null when that is not a plain connection.
function sshSettings(target) {
  return new Promise((resolve) => {
    execFile('ssh', ['-G', target], { timeout: 10000 }, (error, stdout) => {
      const of = (name) => stdout?.match(new RegExp(`^${name} (.+)$`, 'm'))?.[1];
      const plain = ['proxycommand', 'proxyjump'].every((name) => !of(name) || of(name) === 'none');
      resolve(!error && plain && of('hostname') ? { host: of('hostname'), port: Number(of('port') ?? 22) } : null);
    });
  });
}
