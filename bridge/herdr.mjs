// Every call the bridge makes to Herdr goes through here, and nowhere else.
//
// A caller asks in the words of Herdr 0.9.5's own command (run(['agent', 'read', pane, ...],
// machine)) and gets what that command prints. Behind that stands one of three programs, told
// apart by what it answers to --version:
//
//   herdr 0.9.x   the terminal Herdr, asked as it stands
//   hc 0.x        herdr-core, the runtime of the Herdr app, asked over hc connect (herdr-core.mjs)
//   herdr-tmux    plain tmux in Herdr's place (herdr-tmux.mjs), which comes with this bridge and
//                 answers in the same words
//
// What only reads goes over a line to that machine's Herdr where one is open (line.mjs), and the
// command is started when the line breaks or is late. Either way the answer is held to the same
// shape, and only the terminal Herdr has a socket a line can be opened to.
//
// What is not known is not guessed at. A version neither of these was written for, or an answer
// that is not in the shape this file knows, is refused in words that say so, and until that
// program or that machine gives an answer that is known again nothing is typed into it: no key, no
// reply, no launcher, no name, no close.
import { execFile } from 'node:child_process';
import { createCore } from './herdr-core.mjs';
import { first } from './line.mjs';

export const PANE = /^[A-Za-z0-9]+:p[0-9A-Za-z]+$/;
export const STATES = new Set(['idle', 'working', 'blocked', 'done', 'unknown']);
const AGAIN = 60000;                                // ms before the version is asked again, for a Herdr updated under a running bridge
const SOON = 5000;                                  // and when it was not known
const READS = new Set(['machine list', 'status --json', 'api snapshot', 'agent read', 'pane read', 'pane get']);
const KNOWN = 'herdr-world knows Herdr 0.9.5 to 0.9.x and herdr-core (hc) from 0.1.21';

const refusal = (message, code = 'herdr_not_known') => Object.assign(new Error(message), { code });

// What a program says it is: { kind: 'herdr' | 'hc' | 'tmux', version }, or { problem } in words.
export function identify(text) {
  const said = String(text ?? '').trim().split('\n')[0].slice(0, 80);
  if (/^herdr-tmux(?: |$)/.test(said)) return { kind: 'tmux', version: 'of this bridge' };
  const [, name, major, minor, patch] = said.match(/^(herdr|hc) v?(\d+)\.(\d+)\.(\d+)(?![\d.])/) ?? [];
  if (!name) return { problem: 'The Herdr command does not say a version herdr-world can read' + (said ? ' (it said "' + said + '")' : '') + '. ' + KNOWN + '.' };
  const version = [major, minor, patch].join('.');
  const [a, b, c] = [major, minor, patch].map(Number);
  const known = name === 'herdr' ? a === 0 && b === 9 && c >= 5 : a === 0 && (b > 1 || (b === 1 && c >= 21));
  return known ? { kind: name, version } : { problem: 'This is ' + name + ' ' + version + ', which herdr-world was not written for. ' + KNOWN + '.' };
}

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.length > 0;

// The first thing about a snapshot that is not as Herdr 0.9.5 gives it, or null.
export function snapshotFault(answer) {
  const snapshot = answer?.result?.snapshot;
  if (!isObject(snapshot)) return 'it holds no result.snapshot';
  for (const list of ['workspaces', 'tabs', 'panes', 'agents']) if (!Array.isArray(snapshot[list])) return 'its ' + list + ' are not a list';
  if (snapshot.version !== undefined && !identify('herdr ' + snapshot.version).kind) return 'it is from Herdr ' + String(snapshot.version).slice(0, 40) + ', which herdr-world was not written for';
  const spaces = new Set();
  for (const space of snapshot.workspaces) {
    if (!isObject(space) || !isText(space.workspace_id) || !Number.isFinite(space.number)) return 'a workspace has no workspace_id or no number';
    spaces.add(space.workspace_id);
  }
  for (const tab of snapshot.tabs) if (!isObject(tab) || !isText(tab.tab_id) || !isText(tab.workspace_id)) return 'a tab has no tab_id or no workspace_id';
  for (const list of ['panes', 'agents']) for (const item of snapshot[list]) {
    const what = list === 'panes' ? 'a pane' : 'an agent';
    if (!isObject(item) || !isText(item.pane_id) || !PANE.test(item.pane_id)) return what + ' has no pane_id of a form herdr-world knows';
    if (!spaces.has(item.workspace_id)) return what + ' is in a workspace that is not listed';
  }
  const seen = new Set();
  for (const agent of snapshot.agents) {
    if (seen.has(agent.pane_id)) return 'two agents are in one pane';
    seen.add(agent.pane_id);
    if (!isText(agent.agent_status)) return 'an agent has no agent_status';
    if (agent.state_change_seq !== undefined && !Number.isInteger(agent.state_change_seq)) return 'an agent has a state_change_seq that is not a whole number';
  }
  return null;
}

// The same for the few other answers that are read for what is in them. `asked` is the pane.
export function answerFault(doing, answer, asked) {
  const result = answer?.result;
  if (doing === 'pane get') return !isObject(result?.pane) ? 'it holds no result.pane' : result.pane.pane_id !== undefined && result.pane.pane_id !== asked ? 'it is about another pane' : null;
  if (!PANE.test(result?.root_pane?.pane_id ?? '')) return 'it names no pane';
  if (doing === 'workspace create') return isText(result.workspace?.workspace_id) ? null : 'it names no workspace';
  return isText(result.tab?.tab_id) ? null : 'it names no tab';
}

function execute(bin, argv, timeout) {
  return new Promise((resolve, reject) => {
    execFile(bin, argv, { timeout, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (!error) {
        resolve(stdout);
        return;
      }
      const said = (stderr || '').trim().split('\n').pop() || (error.killed ? 'no answer in time' : 'no answer');
      reject(Object.assign(new Error(said.slice(0, 300)), { stderr, stdout, code: error.code, late: error.killed === true }));
    });
  });
}

const missing = (error) => error.code === 'ENOENT' || error.code === 'EACCES';

// Where a Herdr says its socket is, from what `herdr status --json` printed, or null.
export function socketOf(text) {
  const socket = JSON.parse(text).server?.socket;
  return isText(socket) ? socket : null;
}

// The way to Herdr. `over` gives { asked, patience, late } for a call that reads while a line to
// its machine is open: the answer on its way, the ms to wait for it before the command is started
// beside it, and what to call when the command was sooner. `bins` are the commands to try, the first that is there being used: the one
// HERDR_BIN names, or herdr and then hc. `say` is told, once each, of what is not known, and `tell` which program was found.
export function createHerdr({ bins = ['herdr', 'hc'], say = (line) => console.error(line), tell = (line) => console.log(line), exec = execute, core = createCore, now = Date.now, over = () => null } = {}) {
  let found = null;                                 // { bin, kind, version } of a program that is known, or { problem }
  let asked = 0;
  let heard = 0;                                    // when this machine's Herdr last gave a snapshot of a version that is known
  let asking = null;
  let runtime = null;
  const doubted = new Map();                        // machine label, or '' for this one -> what was wrong with its last snapshot
  const strange = new Map();                        // the same -> panes in a state this file has no word for
  const told = new Set();
  const once = (line) => {
    if (told.has(line)) return;
    told.add(line);
    say(line);
  };

  async function look() {
    let gone = null;
    for (const bin of bins) {
      let text;
      try {
        text = await exec(bin, ['--version'], 10000);
      } catch (error) {
        if (missing(error)) {
          gone = error;
          continue;
        }
        // Too busy to answer is no news about which program it is.
        if (error.late) {
          if (found?.kind) return found;
          return { problem: 'Herdr did not say its version in time' };
        }
        text = '';
      }
      return { bin, ...identify(text) };
    }
    return { gone };
  }

  // Which program this is, asked again now and then. For a call that only reads, a snapshot that
  // has just said its version will do.
  async function known(reads = false) {
    if (found && now() - (reads && found.kind ? Math.max(asked, heard) : asked) < (found.kind ? AGAIN : SOON)) return found;
    asking ??= look().then((next) => {
      if (next.kind && (next.kind !== found?.kind || next.bin !== found?.bin)) runtime = next.kind === 'hc' ? core({ bin: next.bin }) : null;
      if (next.kind && next.version !== found?.version) tell('asking ' + next.bin + ', which is ' + { herdr: 'Herdr ', hc: 'herdr-core ', tmux: "plain tmux in Herdr's place, by the stand-in " }[next.kind] + next.version);
      if (next.problem) once('FAILED: ' + next.problem + ' Nothing is read from it and nothing is sent to it.');
      found = next;
      asked = now();
    }).finally(() => {
      asking = null;
    });
    await asking;
    return found;
  }

  function checked(argv, label, text) {
    const doing = argv[0] + ' ' + argv[1];
    if (!['api snapshot', 'pane get', 'workspace create', 'tab create'].includes(doing)) return text;
    const at = label ?? '';
    let answer = null;
    let fault = null;
    if (!text.trim()) throw new Error('no answer');   // a busy Herdr now and then prints nothing: no answer, not a strange one
    try {
      answer = JSON.parse(text);
    } catch {
      fault = 'it is not JSON';
    }
    fault ??= doing === 'api snapshot' ? snapshotFault(answer) : answerFault(doing, answer, argv[2]);
    if (fault) {
      const line = 'The answer of ' + (label ? label + "'s" : "this machine's") + ' Herdr to ' + doing + ' is not in a shape herdr-world knows: ' + fault;
      if (doing === 'api snapshot') doubted.set(at, line);
      once('FAILED: ' + line + '. Nothing is sent to it until it is.');
      throw refusal(line);
    }
    if (doing !== 'api snapshot') return text;
    doubted.delete(at);
    if (!at && answer.result.snapshot.version) heard = now();
    const odd = answer.result.snapshot.agents.filter((agent) => !STATES.has(agent.agent_status));
    strange.set(at, new Set(odd.map((agent) => agent.pane_id)));
    if (!odd.length) return text;
    for (const agent of odd) {
      once('WARNING: Herdr says an agent is "' + agent.agent_status.slice(0, 40) + '", a state herdr-world does not know. It is shown as unsure, and nothing is typed into it.');
      agent.agent_status = 'unknown';
    }
    return JSON.stringify(answer);
  }

  // Start one command, on the saved machine `label` or on this one, and give what it printed.
  async function command(argv, label, timeout) {
    const program = await known(READS.has(argv[0] + ' ' + argv[1]));
    if (program.gone) throw program.gone;
    if (program.problem) throw refusal(program.problem);
    const doing = argv[0] + ' ' + argv[1];
    const at = label ?? '';
    if (!READS.has(doing)) {
      if (doubted.has(at)) throw refusal(doubted.get(at) + '. Nothing was sent.');
      if (argv[0] === 'agent' && strange.get(at)?.has(argv[2])) throw refusal('Herdr says this session is in a state herdr-world does not know, so nothing was sent. Answer it in Herdr.');
    }
    return runtime ? runtime.run(argv, label, timeout) : exec(program.bin, [...(label ? ['--machine', label] : []), ...argv], timeout);
  }

  const lineTo = (argv, label, timeout) => (READS.has(argv[0] + ' ' + argv[1]) ? over(argv, label, timeout) : null);

  // The same, over the line to that machine first when it only reads and the line is open.
  async function run(argv, label = null, timeout = 10000) {
    const line = lineTo(argv, label, timeout);
    return checked(argv, label, await (line ? first(line.asked, line.patience, () => command(argv, label, timeout), line.late) : command(argv, label, timeout)));
  }

  // Over the line alone, for a second look beside one that hangs: it starts nothing.
  async function overLine(argv, label = null, timeout = 10000) {
    const line = lineTo(argv, label, timeout);
    if (!line) throw new Error('no line to it is open');
    return checked(argv, label, await line.asked);
  }

  return { run, overLine, known, lined: () => found?.kind === 'herdr', name: () => found?.bin ?? bins[0] };
}
