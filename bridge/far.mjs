// The way to another machine's Herdr: one ssh that stays up.
//
// Herdr's socket (bridge/line.mjs) is a file on the machine Herdr runs on. ssh can carry a
// socket file from there to here (`-L here.sock:there.sock`), so one long-lived ssh gives the
// bridge the far Herdr's socket as if it were its own: the subscription, every read of the
// picture and every read of a pane's screen are connections through it, and no program is
// started for any of them on either machine.
//
// The same ssh runs a very small loop on the far side: FAR below, a few lines of plain sh
// that are sent with the command and need nothing put on that machine. It finds Herdr, says
// where Herdr's socket is, and then answers the bridge's ticks. On a tick it can read that
// machine's own bridge's pairings (berths.json) and send them when they have changed, which
// is what the bridge used to start an ssh every twenty seconds to fetch. It uses only what
// the shell has built in, so a tick starts no program there either. It ends when the ssh
// does and leaves nothing behind.
//
// Where the far sshd will not carry a socket file (AllowStreamLocalForwarding no), the loop
// does more: on a tick it takes Herdr's picture with the `herdr` command there, compares it
// with the last one it sent and sends it only when it differs. The changes themselves still
// come as they happen, over a second ssh that speaks to Herdr's socket through Herdr's own
// `remote-api-bridge`, so the loop is only ticked when something changed and on the beat.
// That costs a `herdr` start on the far side per change, and none here. A Herdr too old for
// `remote-api-bridge` gets the loop on a fast beat alone.
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { ask as askHerdr, dial, wire } from './line.mjs';

// The far side. `mode` and `sess` are set in a line put before it (script below). It is read
// by /bin/sh from its standard input, so the bridge's own lines come in on descriptor 3 and
// every program it starts is given /dev/null to read.
//
// It says: `H <path>` where the herdr command is, `C <word>` what `remote-api-bridge --check`
// answered, `S <json>` Herdr's own `status server --json`, `R` once it is ready, then for
// each tick `t <n> <what>` from the bridge: `s <json>` the picture when it was asked for (`s`
// in <what>) and differs from the last one sent, `f <n>` when it was asked for and Herdr gave
// none, `b <json>` that machine's berths.json when it was asked for (`b`) and has changed (the
// first time always, empty when there is none), `S <json>` Herdr's status again when that was
// asked for (`r`), and always `t <n>` last. `X <why>` and it ends when Herdr is not there at all.
export const FAR = `set -f
h=
for c in "$(command -v herdr 2>/dev/null)" "$HOME/.local/bin/herdr" /opt/homebrew/bin/herdr /usr/local/bin/herdr /home/linuxbrew/.linuxbrew/bin/herdr "$HOME/.nix-profile/bin/herdr" /run/current-system/sw/bin/herdr; do
  case "$c" in
    */mise/shims/herdr) continue ;;
    /*) ;;
    *) continue ;;
  esac
  if [ -x "$c" ]; then h=$c; break; fi
done
if [ -z "$h" ]; then printf 'X %s\\n' 'Herdr was not found there'; exit 3; fi
cap=$("$h" $sess remote-api-bridge --check </dev/null 2>/dev/null)
st=$("$h" $sess status server --json </dev/null 2>/dev/null)
printf 'H %s\\n' "$h"
printf 'C %s\\n' "$cap"
printf 'S %s\\n' "$st"
printf 'R\\n'
if [ "$mode" = hello ]; then exit 0; fi
last=
told='?'
f="$HOME/.config/herdr-world/berths.json"
while IFS= read -r line <&3; do
  set -- $line
  case "$1" in
    t)
      case "$3" in *s*)
        snap=$("$h" $sess api snapshot </dev/null 2>/dev/null)
        if [ -z "$snap" ]; then printf 'f %s\\n' "$2"
        elif [ "$snap" != "$last" ]; then last=$snap; printf 's %s\\n' "$snap"; fi ;;
      esac
      case "$3" in *b*)
        now=
        if [ -r "$f" ]; then while IFS= read -r l || [ -n "$l" ]; do now="$now$l"; done < "$f"; fi
        if [ "$now" != "$told" ]; then told=$now; printf 'b %s\\n' "$now"; fi ;;
      esac
      case "$3" in *r*)
        st=$("$h" $sess status server --json </dev/null 2>/dev/null)
        printf 'S %s\\n' "$st" ;;
      esac
      printf 't %s\\n' "$2" ;;
    q) exit 0 ;;
  esac
done
`;

// A saved machine's ssh target as it may be given to ssh: one word that ssh cannot take for
// an option of its own.
export const TARGET = /^[^-\s][^\s]{0,254}$/;

// A Herdr session's name as it may go into the far side's command line.
export const SESSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

// The far side's text for one run: `hello` only says where Herdr is, `line` stays and ticks.
export function script(mode, session) {
  const sess = typeof session === 'string' && SESSION.test(session) && session !== 'default' ? `--session ${session}` : '';
  return `mode=${mode === 'hello' ? 'hello' : 'line'}\nsess='${sess}'\n${FAR}`;
}

// One word for a POSIX shell, whatever is in it.
export function quote(word) {
  return `'${String(word).replace(/'/g, "'\\''")}'`;
}

// The command given to ssh for a script. ssh hands its command to the account's login shell,
// which need not be a POSIX one, so the script travels as base64 and is read by /bin/sh from
// its standard input, with what the bridge sends kept on descriptor 3. This is how Herdr
// itself sends its scripts to a saved machine.
export function wrap(text) {
  const encoded = Buffer.from(text, 'utf8').toString('base64');
  return `/bin/sh -c 'exec 3<&0; echo ${encoded} | (base64 --decode 2>/dev/null || base64 -d 2>/dev/null || base64 -D 2>/dev/null) | /bin/sh -s'`;
}

// Where the far Herdr's socket is put on this machine: in the bridge's own folder, which only
// this account can enter. A socket file's whole path may be about a hundred characters and no
// more, so a keep folder too deep for that sends it to a folder of this account's in the
// system's temporary one instead.
export function hereSocket(keepDir, id, tmp = os.tmpdir()) {
  const inKeep = path.join(keepDir, 'lines', `${id}.sock`);
  if (Buffer.byteLength(inKeep) <= 96) return inKeep;
  const tag = crypto.createHash('sha256').update(keepDir).digest('hex').slice(0, 10);
  return path.join(tmp, `herdr-world-${os.userInfo().uid}-${tag}`, `${id}.sock`);
}

// What ssh is started with for a line: it never asks for a password, gives up on a far side
// that does not answer, notices a dead link by itself, and ends rather than stay up without
// the socket it was asked to carry.
export function sshArgs(target, command, forward = null) {
  return [
    '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-o', 'ServerAliveInterval=5', '-o', 'ServerAliveCountMax=3',
    '-o', 'ExitOnForwardFailure=yes', '-o', 'StreamLocalBindUnlink=yes', '-o', 'Compression=yes', '-T',
    ...(forward ? ['-L', `${forward.here}:${forward.there}`] : []),
    target, command,
  ];
}

const TICK = 5000;                                  // ms between ticks when nothing else asks for one
const DEMOTED_FOR = 600000;                         // ms the loop does the reading before a carried socket is tried again
const SILENT = 4;                                   // silent tries after which a new ssh is started
const QUICK_BEAT = 500;                             // ms between pictures where the far Herdr has no stream of changes
const SOCKET = /^\/[^\u0000-\u0020\u007f:]{1,200}$/;  // a far socket's path as ssh can be given it
const BRIDGED = 'herdr-api-bridge-v1';              // what a Herdr that has remote-api-bridge answers to --check
const REFUSED = /administratively prohibited|forwarding (?:is )?disabled|open failed: (?:unknown channel|not permitted)/i;
const NOT_THERE = ['ECONNREFUSED', 'ENOENT', 'ECONNRESET', 'closed before answering', 'closed before the subscription started', 'closed'];

// The way to the saved machine at `target`. `here` is where its Herdr's socket goes on this
// machine. `onTold(text)` is given that machine's berths.json each time it has changed, and
// null each time a tick found it as it was. `onLost(why)` is called when the ssh ends by
// itself, `count(kind)` is told of every program started, and `start` stands in for spawn in a test.
export function createFarWay({ id, target, session, here, onTold = () => {}, onLost = () => {}, count = () => {}, start = spawn, clock = Date.now }) {
  let child = null;                                 // the ssh that stays
  let hello = null;                                 // what the far side said of itself on that ssh: { herdr, cap, status }
  let there = null;                                 // the far Herdr's socket, once it has said
  let mode = 'forward';                             // forward: the socket is carried here. loop: the far side reads for us
  let demotedAt = 0;
  let strikes = 0;                                  // tries in a row on which the carried socket did not answer though ssh was up
  let ticker = null;
  let tick = 0;
  let pending = new Map();                          // tick number -> { resolve, reject, timer, what }
  let lastSnap = null;                              // the last picture the loop sent
  let owed = null;                                  // the tick asking for the picture that the loop has not answered yet
  let free = [];                                    // who waits for the loop to be free to ask it for the picture
  let said = '';                                    // what ssh last wrote to its error output
  let stopped = false;
  let silent = 0;                                   // tries in a row that got no answer in time over the same ssh
  const sess = typeof session === 'string' && SESSION.test(session) && session !== 'default' ? `--session ${session} ` : '';

  function run(command, forward) {
    count('ssh');
    return start('ssh', sshArgs(target, command, forward), { stdio: ['pipe', 'pipe', 'pipe'] });
  }

  function heard(into, line) {
    if (line.startsWith('H ')) into.herdr = line.slice(2);
    else if (line.startsWith('C ')) into.cap = line.slice(2).trim();
    else if (line.startsWith('S ')) {
      try {
        into.status = JSON.parse(line.slice(2));
      } catch {
        into.status = null;                         // Herdr said nothing that parses: it is taken as not running
      }
    }
  }

  function socketOf(found) {
    const status = found.status;
    if (!found.herdr) throw new Error('the far side did not say where Herdr is');
    if (!status || status.running === false || typeof status.socket !== 'string' || !status.socket.startsWith('/')) throw new Error('Herdr is not running there');
    // The path goes to ssh as `here:there`: one that holds a colon or anything but plain
    // printing characters cannot be carried, and is not tried.
    if (!SOCKET.test(status.socket)) throw new Error('Herdr\'s socket there has a path ssh cannot carry');
    return status.socket;
  }

  // One run of the far side that only says where Herdr is, and ends.
  function ask(deadline) {
    return new Promise((resolve, reject) => {
      const found = {};
      let done = false;
      let err = '';
      const proc = run(wrap(script('hello', session)), null);
      const finish = (settle, value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        proc.kill();
        settle(value);
      };
      const timer = setTimeout(() => finish(reject, Object.assign(new Error(`no answer over ssh in ${deadline} ms`), { quiet: true })), deadline);
      proc.stderr.on('data', (chunk) => (err = (err + chunk).slice(-2000)));
      proc.stdin.on('error', () => {});
      proc.on('error', (error) => finish(reject, error));
      const conn = wire(proc.stdout, proc.stdin, () => proc.kill());
      conn.lines((line) => {
        if (line.startsWith('X ')) finish(reject, new Error(line.slice(2)));
        else if (line === 'R') finish(resolve, found);
        else heard(found, line);
      });
      conn.closed(() => finish(reject, new Error(err.trim().split('\n').pop() || 'ssh ended before the far side answered')));
    });
  }

  function drop(why) {
    const was = child;
    child = null;
    hello = null;
    clearInterval(ticker);
    ticker = null;
    for (const [, wait] of pending) {
      clearTimeout(wait.timer);
      wait.reject(new Error(why));
    }
    pending = new Map();
    for (const waiter of free) {
      clearTimeout(waiter.timer);
      waiter.go();                                  // finds the ssh gone and says so
    }
    free = [];
    owed = null;
    lastSnap = null;
    if (was) was.kill();
    if (mode === 'forward') {
      try {
        unlinkSync(here);
      } catch {
        // ssh took it away itself, or never made it.
      }
    }
  }

  // Tick the far loop, asking for `what`, and wait for it to say the tick is done. The loop
  // takes its ticks one at a time, and a tick that asks for the picture starts a herdr there:
  // on a slow machine such ticks would pile up behind one another. So a new one is not sent
  // while the loop still owes an answer to the last, however long ago the bridge stopped
  // waiting for that answer; it is sent when the loop is free, if that is within `deadline`.
  function send(what, deadline) {
    return new Promise((resolve, reject) => {
      if (!child || !hello) {
        reject(new Error('no ssh to the far side'));
        return;
      }
      const proc = child;
      const late = () => reject(Object.assign(new Error(`no answer from the far side in ${deadline} ms`), { quiet: true }));
      const go = () => {
        if (child !== proc) {
          reject(new Error('no ssh to the far side'));
          return;
        }
        const n = (tick += 1);
        const timer = setTimeout(() => {
          pending.delete(n);
          late();
        }, Math.max(1, until - clock()));
        pending.set(n, { resolve, reject, timer, what, told: false });
        if (what.includes('s')) owed = n;
        child.stdin.write(`t ${n} ${what}\n`);
      };
      const until = clock() + deadline;
      if (!what.includes('s') || owed === null) {
        go();
        return;
      }
      const waiter = { go, timer: setTimeout(() => {
        free = free.filter((item) => item !== waiter);
        late();
      }, deadline) };
      free.push(waiter);
    });
  }

  // The far loop has answered the tick it owed: the next one waiting to ask for the picture goes.
  function answered(n) {
    if (n !== owed) return;
    owed = null;
    const next = free.shift();
    if (!next) return;
    clearTimeout(next.timer);
    next.go();
  }

  // Start the ssh that stays, and wait for its far side to say it is ready.
  function open(deadline) {
    return new Promise((resolve, reject) => {
      const found = {};
      let ready = false;
      if (mode === 'forward') {
        mkdirSync(path.dirname(here), { recursive: true, mode: 0o700 });
        chmodSync(path.dirname(here), 0o700);
        if (existsSync(here)) unlinkSync(here);
      }
      const proc = run(wrap(script('line', session)), mode === 'forward' ? { here, there } : null);
      child = proc;
      said = '';
      const timer = setTimeout(() => {
        if (ready) return;
        if (child === proc) drop('no answer over ssh');
        reject(Object.assign(new Error(`no answer over ssh in ${deadline} ms`), { quiet: true }));
      }, deadline);
      proc.stderr.on('data', (chunk) => {
        said = (said + chunk).slice(-2000);
      });
      proc.stdin.on('error', () => {});
      proc.on('error', (error) => {
        clearTimeout(timer);
        if (child === proc) drop(error.message);
        if (!ready) reject(error);
      });
      const conn = wire(proc.stdout, proc.stdin, () => proc.kill());
      conn.lines((line) => {
        if (child !== proc) return;
        const tag = line.slice(0, 2);
        if (!ready) {
          if (tag === 'X ') {
            clearTimeout(timer);
            drop(line.slice(2));
            reject(new Error(line.slice(2)));
          } else if (line === 'R') {
            clearTimeout(timer);
            ready = true;
            hello = found;
            resolve(found);
          } else heard(found, line);
          return;
        }
        if (tag === 's ') lastSnap = line.slice(2);
        else if (tag === 'S ') heard(hello, line);
        else if (tag === 'b ' || line === 'b') {
          for (const wait of pending.values()) wait.told = true;
          onTold(line.slice(2));
        } else if (tag === 'f ' || tag === 't ') {
          const n = Number(line.slice(2));
          const wait = pending.get(n);
          answered(n);
          if (!wait) return;
          pending.delete(n);
          clearTimeout(wait.timer);
          if (wait.what.includes('b') && !wait.told) onTold(null);
          if (wait.what.includes('s') && (tag === 'f ' || lastSnap === null)) wait.reject(new Error('Herdr gave no snapshot there'));
          else wait.resolve(lastSnap);
        }
      });
      conn.closed(() => {
        clearTimeout(timer);
        if (child !== proc) return;
        const why = said.trim().split('\n').pop() || 'ssh ended';
        drop(why);
        if (!ready) reject(new Error(why));
        else if (!stopped) onLost(why);
      });
    });
  }

  function demote(why) {
    mode = 'loop';
    demotedAt = clock();
    strikes = 0;
    drop(why);
  }

  const streams = () => hello?.cap === BRIDGED;
  return {
    get reads() {
      return mode === 'forward';
    },
    // No stream of changes at all: the far Herdr is too old to be spoken to over ssh.
    get quiet() {
      return mode === 'loop' && !streams();
    },
    via: () => (mode === 'forward' ? 'ssh' : streams() ? 'far loop' : 'far loop on a beat'),
    // How often a way with no stream of changes wants the picture read while somebody watches.
    beat: () => (mode === 'loop' && !streams() ? QUICK_BEAT : null),
    async ready(deadline) {
      if (stopped) throw new Error('stopped');
      if (typeof target !== 'string' || !TARGET.test(target)) throw new Error('the saved ssh target is not one the line can use');
      if (mode === 'loop' && clock() - demotedAt > DEMOTED_FOR) {
        // Long enough on the loop: see whether the socket can be carried after all.
        mode = 'forward';
        strikes = 0;
        if (child) drop('trying the carried socket again');
      }
      if (child && hello) return;
      if (child) drop('starting again');
      if (mode === 'forward' && !there) there = socketOf(await ask(deadline));
      let found = await open(deadline);
      if (mode === 'forward') {
        const now = socketOf(found);
        if (now !== there) {
          // Herdr's socket is somewhere else than it was: carry the one it names now.
          there = now;
          drop('the far socket moved');
          found = await open(deadline);
        }
      } else if (!found.status || found.status.running === false) {
        drop('Herdr is not running there');
        throw new Error('Herdr is not running there');
      }
      ticker = setInterval(() => {
        send('b', TICK * 2).catch(() => {});
      }, TICK);
      ticker.unref?.();
      send('b', TICK * 2).catch(() => {});
    },
    connect() {
      if (mode === 'forward') return dial(here);
      if (!hello?.herdr) throw new Error('no ssh to the far side');
      // The far loop reads the picture; the changes come over an ssh of their own, straight
      // from Herdr's socket by way of its own remote-api-bridge.
      const proc = run(wrap(`exec ${quote(hello.herdr)} ${sess}remote-api-bridge <&3\n`), null);
      proc.stdin.on('error', () => {});
      proc.on('error', () => {});
      proc.stderr.on('data', () => {});
      return wire(proc.stdout, proc.stdin, () => proc.kill());
    },
    // The loop's reading of the picture, for a far side whose socket cannot be carried here.
    get snapshot() {
      if (mode === 'forward') return undefined;
      return (deadline) => send('s', deadline);
    },
    // A try at the line came to nothing. When ssh says the far side refused to carry the
    // socket, the far loop takes over the reading. When ssh is up and twice running nothing
    // answered at the carried socket, the far loop is asked whether Herdr runs, and if it
    // does, at that very socket, the socket is asked for the least thing there is: nobody
    // there either means the far sshd does not carry socket files, and the loop takes over.
    // If Herdr is only away, or only slow, the ssh and its socket are kept.
    failed(error) {
      if (error?.soft) return;                      // half a message, or a subscription Herdr turned down: nothing against the ssh
      const dead = NOT_THERE.includes(error?.message);
      if (mode === 'forward' && child && hello && dead) {
        if (REFUSED.test(said)) {
          demote('the far side does not carry a socket');
          return;
        }
        strikes += 1;
        if (strikes < 2) return;                    // ssh itself is up: it is kept, and Herdr may only be restarting
        const proc = child;
        const still = () => child === proc && mode === 'forward';
        send('r', TICK).then(() => {
          if (!still()) return;
          const status = hello.status;
          if (!status || status.running === false || typeof status.socket !== 'string') strikes = 0;
          else if (status.socket !== there) {
            there = status.socket;
            drop('the far socket moved');
          } else {
            // Herdr runs, at the socket ssh was asked to carry. A Herdr under load also hangs
            // up without a word now and then, so the carried socket is asked the least thing
            // there is: only if that too finds nobody there is the socket not being carried.
            askHerdr(() => dial(here), 'ping', {}, TICK).then(() => {
              strikes = 0;
            }, (error) => {
              if (still() && NOT_THERE.includes(error?.message)) demote('the far side does not carry a socket');
            });
          }
        }, () => {});
        return;
      }
      strikes = 0;
      // No answer in time says the far side is slow, asleep or cut off. ssh finds a dead link
      // by itself within a quarter of a minute and ends; until then the same ssh is kept, so a
      // slow machine costs no new ssh per try. One that stays silent try after try is replaced.
      silent = error?.quiet && child && hello ? silent + 1 : SILENT;
      if (silent >= SILENT && child) {
        silent = 0;
        drop('starting again after a failed try');
      }
    },
    worked() {
      strikes = 0;
      silent = 0;
    },
    stop() {
      stopped = true;
      drop('stopped');
    },
    state: () => ({ mode, up: !!(child && hello), there, herdr: hello?.herdr ?? null }),
  };
}
