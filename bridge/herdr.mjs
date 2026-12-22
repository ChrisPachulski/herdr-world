// The one place the bridge speaks to Herdr.
//
//   node bridge/herdr.mjs           says which Herdr this machine has and whether its answers
//                                   are in a shape herdr-world knows; exits 1 when they are not
//
// The bridge needs sixteen things of Herdr (CALLS). Two Herdrs answer them in different words:
//
//   classic   the terminal Herdr, the `herdr` command, 0.9.x. Checked against the released
//             0.9.5 binary (bridge/recorded/herdr-0.9.5.json is its own output).
//   core      herdr-core, the `hc` command the desktop app runs on, 0.1.x. Spoken to through
//             `hc connect`, its JSON-RPC API, one request a process. Checked against its
//             published schema only (bridge/recorded/herdr-core-0.1.23.json says exactly what):
//             no released hc could be run where this was written.
//
// Whatever the Herdr, the rest of the bridge sees one shape: the classic one, workspaces of
// tabs of panes, since that is what it was written on. A core terminal labelled by the
// desktop app (`herdr.space`, `herdr.tab`) stands in the space and tab the app shows it in;
// one that is not stands in a space of its folder.
//
// Two rules hold here and nowhere else. An answer in a shape this file does not know is an
// error that names what was wrong, never a guess; and nothing is sent to a machine (a key, a
// reply, a new or closed session, a name) unless the last picture read from that machine was
// in a known shape from a known version. `sure(label)` says which, and why not.
import { execFile, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CALLS = Object.freeze([
  'machines', 'snapshot', 'read', 'prompt', 'keys', 'paneGet', 'paneRead', 'paneRun', 'paneClose', 'paneRename',
  'tabCreate', 'tabClose', 'tabRename', 'spaceCreate', 'spaceClose', 'spaceRename',
]);
// The calls that change something on a machine: refused while that machine's shape is not known.
export const SENDS = Object.freeze(['prompt', 'keys', 'paneRun', 'paneClose', 'paneRename', 'tabCreate', 'tabClose', 'tabRename', 'spaceCreate', 'spaceClose', 'spaceRename']);
export const STATUSES = Object.freeze(['idle', 'working', 'blocked', 'done', 'unknown']);

// The versions each way of speaking is known for. `from` is the oldest that has every call
// (`herdr --machine` came with 0.9.1), `below` the first that is another line altogether, and
// `checked` the newest one this file was held against. A version between `checked` and `below`
// is spoken to, with a warning, and its answers are checked as every answer is.
export const KNOWN = Object.freeze({
  classic: { name: 'Herdr', command: 'herdr', from: '0.9.1', below: '0.10.0', checked: '0.9.5' },
  core: { name: 'herdr-core', command: 'hc', from: '0.1.17', below: '0.2.0', checked: '0.1.23', generation: 1 },
});
// What the bridge needs of herdr-core's API; `hello` lists what a core has.
export const CORE_METHODS = Object.freeze(['terminal.list', 'terminal.get', 'terminal.read', 'terminal.send', 'terminal.keys', 'terminal.kill', 'terminal.run', 'terminal.label', 'machine.list']);

const CALL_TIMEOUT = 10000;
// Where a call's machine sits among its arguments: after what it is about, and after what is
// sent there when something is. Second unless listed here.
const LABEL_AT = Object.freeze({ read: 2, prompt: 2, keys: 2, paneRead: 2, paneRun: 2, paneRename: 2, tabRename: 2, spaceRename: 2 });

// An error of Herdr's own, or of this file's, with the words for the page in `message`.
// `code` is Herdr's word for it where it gave one (`agent_blocked`, `not_found`), `unsure`
// when this file refused to send, `shape` when an answer was not one it knows.
export class HerdrError extends Error {
  constructor(message, extra = {}) {
    super(message);
    this.name = 'HerdrError';
    Object.assign(this, extra);
  }
}

// The herdr command could not be started at all: it is not installed, or not where
// HERDR_BIN says, or not runnable. Any other failure is Herdr's own answer.
export function notInstalled(error) {
  return error?.code === 'ENOENT' || error?.code === 'EACCES';
}

// Herdr reports a failure as JSON on stderr; give back its message when it parses.
export function reason(error) {
  if (error instanceof HerdrError && !error.stderr) return error.message;
  try {
    const parsed = JSON.parse(String(error.stderr).trim().split('\n').pop());
    return parsed.error?.message || parsed.error?.code || error.message;
  } catch {
    return error.message;
  }
}

function numbers(version) {
  const hit = String(version ?? '').match(/^(\d+)\.(\d+)\.(\d+)/);
  return hit ? hit.slice(1, 4).map(Number) : null;
}

// -1, 0 or 1 as version `a` is older than, the same as or newer than `b`; null when either is no version.
export function compareVersions(a, b) {
  const [x, y] = [numbers(a), numbers(b)];
  if (!x || !y) return null;
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

// What `--version` printed, as which Herdr and which version: `herdr 0.9.5` or `hc 0.1.23`.
// Null for anything else.
export function readVersion(text) {
  const hit = String(text ?? '').trim().split('\n')[0].match(/^(herdr|hc)\s+v?(\d+\.\d+\.\d+)(\S*)/);
  return hit ? { kind: hit[1] === 'hc' ? 'core' : 'classic', version: hit[2], build: hit[3] } : null;
}

// Where a version stands for its kind: `known`, `newer` (past the one checked, same line),
// or `unknown` with the reason, when nothing may be read or sent.
export function standing(kind, version) {
  const line = KNOWN[kind];
  if (!line) return { state: 'unknown', why: 'it is not a Herdr this bridge knows' };
  if (compareVersions(version, line.from) === null) return { state: 'unknown', why: `${line.name} did not give a version herdr-world can read` };
  if (compareVersions(version, line.from) < 0) return { state: 'unknown', why: `${line.name} ${version} is older than ${line.from}, the oldest herdr-world can speak to; update it` };
  if (compareVersions(version, line.below) >= 0) return { state: 'unknown', why: `${line.name} ${version} is newer than any herdr-world knows (it was checked against ${line.checked}); update herdr-world` };
  if (compareVersions(version, line.checked) > 0) return { state: 'newer', why: `${line.name} ${version} is newer than ${line.checked}, the one herdr-world was checked against; its answers are checked as they come` };
  return { state: 'known', why: null };
}

// ---- shapes ----
// Each check gives the first thing wrong with a value, in words, or null. Fields this file
// does not read are never looked at: Herdr adds fields between versions.
const isText = (value) => typeof value === 'string';
const isOpt = (value, test) => value === undefined || value === null || test(value);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const kindOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'a list' : typeof value === 'object' ? 'an object' : `a ${typeof value}`);

function fields(what, value, rules) {
  if (!isObject(value)) return `${what} was ${kindOf(value)}, not an object`;
  for (const [name, [test, words]] of Object.entries(rules)) if (!test(value[name])) return `${what} has no ${name} that is ${words} (it was ${kindOf(value[name])})`;
  return null;
}

function each(what, list, check) {
  if (!Array.isArray(list)) return `${what} was ${kindOf(list)}, not a list`;
  for (let i = 0; i < list.length; i += 1) {
    const wrong = check(`${what}[${i}]`, list[i]);
    if (wrong) return wrong;
  }
  return null;
}

const TEXT = [(value) => isText(value) && value.length > 0, 'text'];
const MAYBE_TEXT = [(value) => isOpt(value, isText), 'text or nothing'];
const MAYBE_NUMBER = [(value) => isOpt(value, Number.isFinite), 'a number or nothing'];
const MAYBE_FLAG = [(value) => isOpt(value, (flag) => typeof flag === 'boolean'), 'true, false or nothing'];
const STATUS = [(value) => STATUSES.includes(value), `one of ${STATUSES.join(', ')}`];

// A classic `api snapshot`, as the bridge reads it. Gives what is wrong with it, or null.
export function snapshotProblem(snapshot) {
  if (!isObject(snapshot)) return `the snapshot was ${kindOf(snapshot)}, not an object`;
  return each('workspaces', snapshot.workspaces, (what, item) => fields(what, item, { workspace_id: TEXT, label: MAYBE_TEXT, number: [Number.isFinite, 'a number'] }))
    ?? (snapshot.tabs === undefined ? null : each('tabs', snapshot.tabs, (what, item) => fields(what, item, { tab_id: TEXT, workspace_id: TEXT, label: MAYBE_TEXT })))
    ?? each('panes', snapshot.panes, (what, item) => fields(what, item, { pane_id: TEXT, workspace_id: TEXT, agent: MAYBE_TEXT, cwd: MAYBE_TEXT, label: MAYBE_TEXT }))
    ?? each('agents', snapshot.agents, (what, item) => fields(what, item, {
      pane_id: TEXT, workspace_id: TEXT, tab_id: MAYBE_TEXT, agent_status: STATUS, state_change_seq: MAYBE_NUMBER,
      name: MAYBE_TEXT, agent: MAYBE_TEXT, terminal_title_stripped: MAYBE_TEXT, cwd: MAYBE_TEXT, focused: MAYBE_FLAG,
    }));
}

// What a classic create gave back: a workspace's and a tab's `{ workspace?, tab, root_pane }`.
export function createdProblem(result, withSpace) {
  if (!isObject(result)) return `the answer was ${kindOf(result)}, not an object`;
  return (withSpace ? fields('workspace', result.workspace, { workspace_id: TEXT }) : null)
    ?? fields('tab', result.tab, { tab_id: TEXT })
    ?? fields('root_pane', result.root_pane, { pane_id: TEXT });
}

// The words herdr-core's programs report (OSC 7501), as the bridge's five. `error` is shown as
// unsure: the agent stopped on something, and the owner may type to it, which a `blocked`
// agent refuses.
const CORE_STATES = { idle: 'idle', working: 'working', blocked: 'blocked', done: 'done', error: 'unknown' };

// One terminal of herdr-core's `terminal.list`, as the bridge reads it.
function terminalProblem(what, terminal) {
  return fields(what, terminal, {
    address: TEXT, labels: [isObject, 'an object'], cwd: [isText, 'text'], state: [(value) => value === 'live' || value === 'finished', '"live" or "finished"'],
    name: MAYBE_TEXT, title: MAYBE_TEXT, parent: MAYBE_TEXT, status_ms: MAYBE_NUMBER, turn: MAYBE_NUMBER,
  }) ?? (terminal.status === undefined || terminal.status === null ? null : fields(`${what}.status`, terminal.status, {
    state: [(value) => Object.hasOwn(CORE_STATES, value), `one of ${Object.keys(CORE_STATES).join(', ')}`],
  }));
}

export function listProblem(list) {
  if (!isObject(list)) return `the list was ${kindOf(list)}, not an object`;
  return each('terminals', list.terminals, terminalProblem)
    ?? (list.machines === undefined ? null : each('machines', list.machines, (what, item) => fields(what, item, { name: TEXT, state: TEXT })));
}

// ---- herdr-core, read as spaces, tabs and panes ----
const short = (text, length) => createHash('sha1').update(text).digest('hex').slice(0, length);
// The labels this bridge writes on core terminals. `herdr.*` are the desktop app's own.
export const LABEL = Object.freeze({ space: 'herdr.space', tab: 'herdr.tab', seen: 'herdr.seen', in: 'herdr-world.in', name: 'herdr-world.name', tabName: 'herdr-world.tab', spaceName: 'herdr-world.space' });

// Which space and tab a core terminal stands in. The desktop app's labels come first; then
// this bridge's own, for a session it started beside one that had none; a helper an agent
// started stands with its parent; anything else stands in a space of its folder, a tab to itself.
function placeOf(terminal, byAddress, depth = 0) {
  const labels = terminal.labels ?? {};
  if (labels[LABEL.space]) return { space: `app:${labels[LABEL.space]}`, tab: `app:${labels[LABEL.tab] || terminal.address}` };
  if (labels[LABEL.in]) return { space: labels[LABEL.in], tab: `own:${terminal.address}` };
  const parent = terminal.parent && depth < 8 ? byAddress.get(terminal.parent) : null;
  if (parent) return { space: placeOf(parent, byAddress, depth + 1).space, tab: `own:${terminal.address}` };
  return { space: `cwd:${terminal.cwd}`, tab: `own:${terminal.address}` };
}

const spaceId = (key) => `c${short(key, 16)}`;
const tabId = (space, key) => `${spaceId(space)}:t${short(key, 10)}`;
const paneId = (space, address) => `${spaceId(space)}:p${address}`;
// The terminal's address inside a pane id made here: what follows `:p`.
export const addressOf = (pane) => String(pane).slice(String(pane).indexOf(':p') + 2);

// The names the desktop app gave its spaces and tabs, from its `herdr-app` document:
// { spaces: [{ id, name, tabs: [{ id, name }] }] }. Anything else is read as no names.
export function appNames(value) {
  const names = { spaces: new Map(), tabs: new Map() };
  for (const space of Array.isArray(value?.spaces) ? value.spaces : []) {
    if (!isObject(space) || !isText(space.id)) continue;
    if (isText(space.name) && space.name) names.spaces.set(space.id, space.name);
    for (const tab of Array.isArray(space.tabs) ? space.tabs : []) if (isObject(tab) && isText(tab.id) && isText(tab.name) && tab.name) names.tabs.set(tab.id, tab.name);
  }
  return names;
}

// herdr-core's list, for one machine (`label`, or none for this one), as a classic snapshot,
// with `places`: what each id made here stands for, so a later call can name the terminals.
export function coreSnapshot(list, label, names = appNames(null), version = '') {
  const prefix = label ? `${label}/` : '';
  const mine = list.terminals
    .filter((terminal) => terminal.state === 'live' && (label ? terminal.address.startsWith(prefix) : !terminal.address.includes('/')))
    .map((terminal) => ({ ...terminal, address: terminal.address.slice(prefix.length), parent: terminal.parent?.startsWith(prefix) ? terminal.parent.slice(prefix.length) : terminal.parent }))
    .sort((a, b) => (a.created_ms ?? 0) - (b.created_ms ?? 0));
  const byAddress = new Map(mine.map((terminal) => [terminal.address, terminal]));
  const snapshot = { version, workspaces: [], tabs: [], panes: [], agents: [] };
  const places = { spaces: new Map(), tabs: new Map() };
  for (const terminal of mine) {
    const { space, tab } = placeOf(terminal, byAddress);
    const labels = terminal.labels;
    const folder = terminal.foreground?.cwd || terminal.cwd;
    if (!places.spaces.has(spaceId(space))) {
      places.spaces.set(spaceId(space), { key: space, terminals: [] });
      const given = mine.map((other) => (placeOf(other, byAddress).space === space ? other.labels[LABEL.spaceName] : '')).find(Boolean);
      const named = given || (space.startsWith('app:') ? names.spaces.get(space.slice(4)) : '') || folder.replace(/\/+$/, '').split('/').pop() || '~';
      snapshot.workspaces.push({ workspace_id: spaceId(space), label: named, number: snapshot.workspaces.length + 1 });
    }
    places.spaces.get(spaceId(space)).terminals.push(terminal.address);
    if (!places.tabs.has(tabId(space, tab))) {
      places.tabs.set(tabId(space, tab), { key: tab, terminals: [] });
      const named = labels[LABEL.tabName] || (tab.startsWith('app:') ? names.tabs.get(tab.slice(4)) : '') || '';
      snapshot.tabs.push({ tab_id: tabId(space, tab), workspace_id: spaceId(space), label: named });
    }
    places.tabs.get(tabId(space, tab)).terminals.push(terminal.address);
    const said = terminal.status?.state ?? null;
    const program = terminal.status?.app || terminal.foreground?.name || path.basename(String(terminal.argv?.[0] ?? '')) || 'agent';
    snapshot.panes.push({ pane_id: paneId(space, terminal.address), workspace_id: spaceId(space), tab_id: tabId(space, tab), agent: said ? program : null, cwd: folder, label: labels[LABEL.name] || null });
    if (!said) continue;                              // a program that reports no status is a shell, not an agent
    // The desktop app's rule for finished and standing by (herdr-app docs/labels.md): at rest,
    // it is finished while its turn is past the last one a person looked at.
    const seen = Number(labels[LABEL.seen]);
    const atRest = said === 'idle' || said === 'done';
    const status = atRest && labels[LABEL.seen] !== undefined && labels[LABEL.seen] !== '' && Number.isFinite(seen) ? ((terminal.turn ?? 0) > seen ? 'done' : 'idle') : CORE_STATES[said];
    snapshot.agents.push({
      pane_id: paneId(space, terminal.address), tab_id: tabId(space, tab), workspace_id: spaceId(space), agent_status: status,
      // Core numbers no state changes; when the state last changed serves as well, since it
      // only has to differ from one state to the next.
      state_change_seq: terminal.status_ms ?? terminal.turn ?? 0,
      name: terminal.name ?? null, agent: program, terminal_title_stripped: terminal.title || terminal.status?.title || '', cwd: folder, focused: false,
    });
  }
  return { snapshot, places };
}

// ---- starting the command ----
// Run `bin` with `argv`; `input`, when given, goes to its standard input. Gives what it printed.
export function execOnce(bin, argv, { timeout = CALL_TIMEOUT, input = null } = {}) {
  return new Promise((resolve, reject) => {
    const child = execFile(bin, argv, { timeout, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (!error) {
        resolve(stdout);
        return;
      }
      const said = (stderr || '').trim().split('\n').pop() || (error.killed ? 'no answer in time' : 'no answer');
      reject(Object.assign(new Error(said.slice(0, 300)), { stderr, stdout, code: error.code }));
    });
    if (input !== null) child.stdin?.end(input);
  });
}

// One request over `hc connect`: herdr-core's API as JSON-RPC, a message a line. The answer
// to this request is the first line that carries its id; the process is then let go.
function rpcOnce(bin, method, params, { timeout = CALL_TIMEOUT } = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(bin, ['connect'], { stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      reject(error);
      return;
    }
    let out = '';
    let said = '';
    let settled = false;
    const settle = (finish, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin.destroy();
      child.kill();
      finish(value);
    };
    const timer = setTimeout(() => settle(reject, new HerdrError('no answer in time', { code: 'timeout' })), timeout);
    child.on('error', (error) => settle(reject, error));
    child.stdin.on('error', () => {});                // the core went away mid-write: its exit says why
    child.stderr.on('data', (chunk) => (said += chunk));
    child.stdout.on('data', (chunk) => {
      out += chunk;
      for (let at = out.indexOf('\n'); at !== -1; at = out.indexOf('\n')) {
        const line = out.slice(0, at);
        out = out.slice(at + 1);
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          settle(reject, new HerdrError(`hc connect answered with a line that is not JSON: ${line.slice(0, 120)}`, { code: 'shape' }));
          return;
        }
        if (message?.id !== 1) continue;              // a notification, not the answer
        if (message.error) settle(reject, new HerdrError(String(message.error.message ?? 'herdr-core refused').slice(0, 300), { code: message.error.data?.kind ?? String(message.error.code ?? 'error'), hint: message.error.data?.hint ?? '' }));
        else settle(resolve, message.result);
      }
    });
    child.on('close', () => settle(reject, new HerdrError((said.trim().split('\n').pop() || 'hc connect ended without an answer').slice(0, 300), { code: 'closed' })));
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })}\n`);
  });
}

// ---- the two ways of speaking ----
function parse(text, what) {
  try {
    return JSON.parse(text);
  } catch {
    throw new HerdrError(`Herdr's answer to ${what} was not JSON`, { code: 'shape' });
  }
}

// The terminal Herdr: one `herdr` command a call, `--machine <label>` in front for another machine.
function classic(exec) {
  const run = (args, label, timeout) => exec([...(label ? ['--machine', label] : []), ...args], { timeout });
  const result = async (args, label, timeout, what) => parse(await run(args, label, timeout), what).result;
  const created = async (args, label, timeout, what, withSpace) => {
    const made = await result(args, label, timeout, what);
    const wrong = createdProblem(made, withSpace);
    if (wrong) throw new HerdrError(`Herdr made ${what} but answered in a shape herdr-world does not know: ${wrong}`, { code: 'shape' });
    return made;
  };
  return {
    machines: async () => parse(await run(['machine', 'list', '--json']), 'its saved machines'),
    async snapshot(label, timeout) {
      const snapshot = parse(await run(['api', 'snapshot'], label, timeout), 'a snapshot')?.result?.snapshot;
      const wrong = snapshotProblem(snapshot);
      if (wrong) throw new HerdrError(`Herdr answered in a shape herdr-world does not know: ${wrong}`, { code: 'shape' });
      return { snapshot, version: snapshot.version };
    },
    read: (pane, { source = 'visible', lines = 80, ansi = false }, label) => run(['agent', 'read', pane, '--source', source, '--lines', String(lines), ...(ansi ? ['--format', 'ansi'] : [])], label),
    // A leading space keeps a reply that starts with a dash from being read as an option.
    prompt: (pane, text, label, timeout) => run(['agent', 'prompt', pane, text.startsWith('-') ? ` ${text}` : text], label, timeout),
    keys: (pane, keys, label, timeout) => run(['agent', 'send-keys', pane, ...keys], label, timeout),
    async paneGet(pane, label) {
      const found = (await result(['pane', 'get', pane], label, undefined, 'a pane'))?.pane;
      if (!isObject(found)) throw new HerdrError('Herdr answered for a pane in a shape herdr-world does not know', { code: 'shape' });
      return { agent: found.agent || null, status: found.agent_status ?? null };
    },
    paneRead: (pane, lines, label) => run(['pane', 'read', pane, '--source', 'visible', '--lines', String(lines)], label),
    paneRun: (pane, line, label, timeout) => run(['pane', 'run', pane, line], label, timeout),
    paneClose: (pane, label, timeout) => run(['pane', 'close', pane], label, timeout),
    paneRename: (pane, name, label, timeout) => run(['pane', 'rename', pane, ...(name ? [name] : ['--clear'])], label, timeout),
    tabCreate: ({ workspace, cwd }, label, timeout) => created(['tab', 'create', '--workspace', workspace, ...(cwd ? ['--cwd', cwd] : []), '--no-focus'], label, timeout, 'a tab', false),
    tabClose: (tab, label, timeout) => run(['tab', 'close', tab], label, timeout),
    tabRename: (tab, name, label, timeout) => run(['tab', 'rename', tab, name], label, timeout),
    spaceCreate: ({ name }, label, timeout) => created(['workspace', 'create', '--label', name, '--no-focus'], label, timeout, 'a workspace', true),
    spaceClose: (workspace, label, timeout) => run(['workspace', 'close', workspace], label, timeout),
    spaceRename: (workspace, name, label, timeout) => run(['workspace', 'rename', workspace, name], label, timeout),
  };
}

const LIST_FOR = 1000;                              // ms one reading of core's whole list serves every machine's poll
const NAMES_FOR = 30000;                            // ms the desktop app's names for its spaces and tabs are kept

// herdr-core: one `hc connect` request a call. A terminal on another machine is `label/t7`
// to this machine's core, which carries the call there itself.
function core(rpc) {
  const at = (label, address) => (label ? `${label}/${address}` : address);
  const places = new Map();                           // label -> what the ids in its last snapshot stand for
  const names = new Map();                            // label -> { at, names }
  let listed = null;                                  // { at, list }: core answers for every machine at once
  const fresh = (prefix) => `${prefix}${randomBytes(16).toString('hex')}`;
  const call = (method, params, timeout) => {
    if (method !== 'terminal.list' && method !== 'terminal.read' && method !== 'terminal.get' && method !== 'doc.get' && method !== 'machine.list') listed = null;
    return rpc(method, params, { timeout });
  };
  const list = (timeout) => {
    if (!listed || Date.now() - listed.at > LIST_FOR) listed = { at: Date.now(), list: call('terminal.list', {}, timeout) };
    return listed.list;
  };
  // The desktop app's names are for show only: a core without the app, or a document in a
  // shape of its own, simply gives none.
  const namesFor = async (label) => {
    const kept = names.get(label ?? '');
    if (kept && Date.now() - kept.at < NAMES_FOR) return kept.names;
    const read = await call('doc.get', { name: 'herdr-app', ...(label && { on: label }) }).catch(() => null);
    const found = appNames(read?.value);
    names.set(label ?? '', { at: Date.now(), names: found });
    return found;
  };
  const known = (label, kind, id) => {
    const found = places.get(label ?? '')?.[kind].get(id);
    if (!found) throw new HerdrError('That is no longer there.', { code: 'not_found' });
    return found;
  };
  const text = async (pane, label, history, keep) => {
    const read = await call('terminal.read', { terminal: at(label, addressOf(pane)), lines: history });
    if (!isObject(read) || !isText(read.text)) throw new HerdrError('herdr-core answered a read in a shape herdr-world does not know', { code: 'shape' });
    return keep ? read.text.replace(/\n+$/, '').split('\n').slice(-keep).join('\n') : read.text;
  };
  const started = async (params, label, timeout, space, tab) => {
    const made = await call('terminal.run', { ...params, ...(label && { on: label }), no_parent: true }, timeout);
    if (!isObject(made) || !isText(made.address)) throw new HerdrError('herdr-core started a terminal but answered in a shape herdr-world does not know', { code: 'shape' });
    const address = made.address.slice(label ? label.length + 1 : 0);
    // Known at once, before the next snapshot, so the launcher can be typed into it.
    const mine = places.get(label ?? '') ?? { spaces: new Map(), tabs: new Map() };
    places.set(label ?? '', mine);
    if (!mine.spaces.has(spaceId(space))) mine.spaces.set(spaceId(space), { key: space, terminals: [] });
    mine.spaces.get(spaceId(space)).terminals.push(address);
    mine.tabs.set(tabId(space, tab), { key: tab, terminals: [address] });
    return { workspace: { workspace_id: spaceId(space) }, tab: { tab_id: tabId(space, tab) }, root_pane: { pane_id: paneId(space, address) } };
  };
  const labelAll = (addresses, labels, label, timeout) => Promise.all(addresses.map((address) => call('terminal.label', { terminal: at(label, address), labels }, timeout)));
  const killAll = (addresses, label, timeout) => Promise.all(addresses.map((address) => call('terminal.kill', { terminal: at(label, address) }, timeout)));
  return {
    async machines() {
      const found = await call('machine.list', {});
      if (!isObject(found) || !Array.isArray(found.machines)) throw new HerdrError('herdr-core answered for its machines in a shape herdr-world does not know', { code: 'shape' });
      // A short-lived sandbox an agent added is no machine of the fleet. One reached by a
      // command of its own, not ssh, has no ssh target for the bridge's own errands.
      return found.machines.filter((machine) => isObject(machine) && isText(machine.name) && !machine.temporary).map((machine) => ({ label: machine.name, enabled: true, target: machine.via ? '' : machine.target ?? '' }));
    },
    async snapshot(label, timeout) {
      const read = await list(timeout);
      const wrong = listProblem(read);
      if (wrong) throw new HerdrError(`herdr-core answered in a shape herdr-world does not know: ${wrong}`, { code: 'shape' });
      const line = label ? (read.machines ?? []).find((machine) => machine.name === label) : null;
      if (label && !line) throw new HerdrError(`herdr-core has no machine called ${label}`, { code: 'machine_unknown' });
      if (line && line.state !== 'connected') throw new HerdrError(`${label} is ${String(line.state).replace(/_/g, ' ')}${line.why ? `: ${line.why}` : ''}`, { code: 'unavailable' });
      const made = coreSnapshot(read, label, await namesFor(label), line?.version ?? '');
      places.set(label ?? '', made.places);
      return { snapshot: made.snapshot, version: label ? line.version ?? null : null };
    },
    // Core hands over the screen as plain words; history is read only when asked for.
    read: (pane, { source = 'visible', lines = 80 }, label) => text(pane, label, source === 'visible' ? 0 : lines, source === 'visible' ? lines : 0),
    // Core itself refuses a send to a program waiting at a dialog (`blocked`), as classic Herdr does.
    prompt: async (pane, words, label, timeout) => JSON.stringify(await call('terminal.send', { terminal: at(label, addressOf(pane)), text: words }, timeout)),
    keys: async (pane, keys, label, timeout) => JSON.stringify(await call('terminal.keys', { terminal: at(label, addressOf(pane)), keys }, timeout)),
    async paneGet(pane, label) {
      const found = await call('terminal.get', { terminal: at(label, addressOf(pane)) });
      const wrong = terminalProblem('the terminal', found);
      if (wrong) throw new HerdrError(`herdr-core answered in a shape herdr-world does not know: ${wrong}`, { code: 'shape' });
      const said = found.status?.state ?? null;
      return { agent: said ? found.status.app || found.foreground?.name || 'agent' : null, status: said ? CORE_STATES[said] : null };
    },
    paneRead: (pane, lines, label) => text(pane, label, 0, lines),
    // A line for a shell: pasted and entered, as `hc send` does for a person.
    paneRun: async (pane, line, label, timeout) => JSON.stringify(await call('terminal.send', { terminal: at(label, addressOf(pane)), text: line }, timeout)),
    paneClose: (pane, label, timeout) => call('terminal.kill', { terminal: at(label, addressOf(pane)) }, timeout),
    // Core's terminals keep the name they were started under, and the desktop app keeps its
    // tabs' and spaces' names in a document of its own, so a name given here is kept as a
    // label on the terminals it names: herdr-world shows it, the app's own names stand as they are.
    paneRename: (pane, name, label, timeout) => call('terminal.label', { terminal: at(label, addressOf(pane)), labels: { [LABEL.name]: name ?? '' } }, timeout),
    tabCreate({ workspace, cwd }, label, timeout) {
      const space = known(label, 'spaces', workspace).key;
      const tab = space.startsWith('app:') ? `app:${fresh('t')}` : null;
      // Beside the desktop app's sessions it carries the app's labels, so the app shows it too.
      const labels = tab ? { [LABEL.space]: space.slice(4), [LABEL.tab]: tab.slice(4), [LABEL.seen]: '0' } : { [LABEL.in]: space };
      return started({ ...(cwd && { cwd }), labels }, label, timeout, space, tab ?? `own:pending-${fresh('')}`).then((made) => {
        if (tab) return made;
        // A tab to itself is known by its terminal's address, which only core could give.
        const address = addressOf(made.root_pane.pane_id);
        const mine = places.get(label ?? '');
        mine.tabs.set(tabId(space, `own:${address}`), { key: `own:${address}`, terminals: [address] });
        return { ...made, tab: { tab_id: tabId(space, `own:${address}`) } };
      });
    },
    tabClose: (tab, label, timeout) => killAll(known(label, 'tabs', tab).terminals, label, timeout),
    tabRename: (tab, name, label, timeout) => labelAll(known(label, 'tabs', tab).terminals, { [LABEL.tabName]: name ?? '' }, label, timeout),
    spaceCreate({ name }, label, timeout) {
      const [space, tab] = [fresh('s'), fresh('t')];
      return started({ labels: { [LABEL.space]: space, [LABEL.tab]: tab, [LABEL.seen]: '0', [LABEL.spaceName]: name } }, label, timeout, `app:${space}`, `app:${tab}`);
    },
    spaceClose: (workspace, label, timeout) => killAll(known(label, 'spaces', workspace).terminals, label, timeout),
    spaceRename: (workspace, name, label, timeout) => labelAll(known(label, 'spaces', workspace).terminals, { [LABEL.spaceName]: name ?? '' }, label, timeout),
  };
}

// ---- the adapter ----
// `bin` is the command to try; with none given, `herdr` and then `hc`. `standIn`, for the
// demo fleet, answers in the classic words from inside this process, and then no command is
// started at all. `exec` and `rpc` are for tests.
export function createHerdr({ bin = null, standIn = null, exec = execOnce, rpc = rpcOnce, warn = (line) => console.error(line) } = {}) {
  let found = standIn ? { kind: 'classic', version: standIn.version, bin: 'the demo stand-in', state: 'known', why: null } : null;
  let probing = null;
  let speaks = standIn ? classic((argv) => standIn.handle(argv)) : null;
  const trust = new Map();                            // label -> { ok, why }: whether that machine's last picture was one this file knows
  const told = new Set();                             // warnings given once

  const once = (line) => {
    if (told.has(line)) return;
    told.add(line);
    warn(line);
  };

  // Ask the command what it is. `found` is then one of: a known Herdr; `missing` (no such
  // command); `unknown`, with why, when nothing is read from it or sent to it.
  async function probe() {
    if (standIn) return found;
    const tries = bin ? [bin] : [KNOWN.classic.command, KNOWN.core.command];
    let unknown = null;
    for (const command of tries) {
      let printed;
      try {
        printed = await exec(command, ['--version'], { timeout: CALL_TIMEOUT });
      } catch (error) {
        if (notInstalled(error)) continue;
        unknown ??= { kind: null, version: null, bin: command, state: 'unknown', why: `\`${command} --version\` failed: ${error.message}` };
        continue;
      }
      const read = readVersion(printed);
      if (!read) {
        unknown ??= { kind: null, version: null, bin: command, state: 'unknown', why: `\`${command} --version\` said "${String(printed).trim().split('\n')[0].slice(0, 80)}", which is no Herdr herdr-world knows` };
        continue;
      }
      const stands = standing(read.kind, read.version);
      found = { ...read, bin: command, ...stands };
      if (found.state !== 'unknown' && read.kind === 'core') {
        // herdr-core says which generation of its protocol it speaks and what it can do.
        try {
          const hello = await rpc(command, 'hello', { generation: KNOWN.core.generation }, { timeout: CALL_TIMEOUT });
          const lacks = Array.isArray(hello?.methods) ? CORE_METHODS.filter((method) => !hello.methods.includes(method)) : CORE_METHODS;
          if (hello?.generation !== KNOWN.core.generation) found = { ...found, state: 'unknown', why: `herdr-core speaks generation ${hello?.generation} of its protocol, and herdr-world knows generation ${KNOWN.core.generation}` };
          else if (lacks.length) found = { ...found, state: 'unknown', why: `herdr-core ${read.version} does not offer ${lacks.join(', ')}, which herdr-world needs` };
        } catch (error) {
          found = { ...found, state: 'unknown', why: `herdr-core did not answer hello: ${error.message}` };
        }
      }
      speaks = found.state === 'unknown' ? null : read.kind === 'core' ? core((method, params, options) => rpc(command, method, params, options)) : classic((argv, options) => exec(command, argv, options));
      return found;
    }
    found = unknown ?? { kind: null, version: null, bin: tries[0], state: 'missing', why: `Herdr was not found (looked for ${tries.join(', then ')})` };
    speaks = null;
    return found;
  }

  // Probe once, and again after a miss: Herdr may be installed while the bridge runs.
  async function ready() {
    if (standIn) return;
    if (!found || found.state === 'missing') {
      probing ??= probe().finally(() => (probing = null));
      await probing;
    }
    if (found.state === 'missing') throw Object.assign(new HerdrError(found.why), { code: 'ENOENT' });
    if (found.state === 'unknown') throw new HerdrError(`${found.why}. Nothing is read from it or sent to it.`, { code: 'unsure' });
  }

  const key = (label) => label ?? '';
  const adapter = {
    probe,
    // What was found, for start-up to say and for a test to read.
    get found() {
      return found;
    },
    // Whether a key or a reply may go to that machine now, and if not, why.
    sure(label) {
      if (!found || found.state === 'missing' || found.state === 'unknown') return { ok: false, why: found?.why ?? 'Herdr has not been asked yet' };
      return trust.get(key(label)) ?? { ok: false, why: 'that machine has not been read yet' };
    },
    async machines() {
      await ready();
      return speaks.machines();
    },
    // Whether a live line (bridge/line.mjs) may be opened: only to the terminal Herdr, in a
    // version this file knows. herdr-core has no such socket, and the demo has no Herdr at all.
    lineable() {
      return !standIn && found?.kind === 'classic' && (found.state === 'known' || found.state === 'newer');
    },
    // Where this machine's Herdr listens, for the live line: `herdr status server --json`.
    async status() {
      await ready();
      if (!adapter.lineable()) throw new HerdrError('only the terminal Herdr has a socket for the live line', { code: 'unsure' });
      return parse(await exec(found.bin, ['status', 'server', '--json'], { timeout: CALL_TIMEOUT }), 'where it listens');
    },
    // A picture that came by the live line and not by this file's own call. It is held to the
    // same checks as `snapshot` below, and carries that machine's sends the same way.
    heard(label, snapshot) {
      if (!adapter.lineable()) throw new HerdrError(found?.why ?? 'Herdr has not been asked which it is yet', { code: 'unsure' });
      try {
        const wrong = snapshotProblem(snapshot);
        if (wrong) throw new HerdrError(`Herdr answered in a shape herdr-world does not know: ${wrong}`, { code: 'shape' });
        if (snapshot.version === undefined) throw new HerdrError('Herdr answered in a shape herdr-world does not know: the snapshot names no version', { code: 'shape' });
        const stands = standing(found.kind, snapshot.version);
        if (stands.state === 'unknown') throw new HerdrError(`${stands.why}. Nothing is read from it or sent to it.`, { code: 'unsure' });
        if (stands.state === 'newer') once(`WARNING: ${label ? `${label}: ` : ''}${stands.why}`);
        trust.set(key(label), { ok: true, why: null });
      } catch (error) {
        trust.set(key(label), { ok: false, why: error.message });
        throw error;
      }
    },
    async snapshot(label, timeout) {
      await ready();
      try {
        const { snapshot, version } = await speaks.snapshot(label, timeout);
        // Each machine's Herdr says its own version in its picture, where it says one at all:
        // another machine may run another release than this one.
        const stands = version ? standing(found.kind, version) : { state: 'known', why: null };
        if (version === undefined && found.kind === 'classic') throw new HerdrError('Herdr answered in a shape herdr-world does not know: the snapshot names no version', { code: 'shape' });
        if (stands.state === 'unknown') throw new HerdrError(`${stands.why}. Nothing is read from it or sent to it.`, { code: 'unsure' });
        if (stands.state === 'newer') once(`WARNING: ${label ? `${label}: ` : ''}${stands.why}`);
        trust.set(key(label), { ok: true, why: null });
        return snapshot;
      } catch (error) {
        // A picture in a shape this file does not know takes that machine's sends with it. A
        // read that only failed (a slow machine, a line that dropped) leaves them as they
        // were: the bridge reads the session again before it sends anything.
        if (error.code === 'shape' || error.code === 'unsure') trust.set(key(label), { ok: false, why: error.message });
        throw error;
      }
    },
  };
  for (const name of CALLS) {
    if (adapter[name]) continue;
    adapter[name] = async (...args) => {
      await ready();
      const label = args[LABEL_AT[name] ?? 1] ?? null;
      if (SENDS.includes(name)) {
        const { ok, why } = adapter.sure(label);
        if (!ok) throw new HerdrError(`Nothing was sent: ${why}`, { code: 'unsure' });
      }
      return speaks[name](...args);
    };
  }
  return adapter;
}

// What start-up says about the Herdr it found: lines for the log, and whether they are an error.
export function foundLines(found) {
  if (!found || found.state === 'missing') return { error: false, lines: [`WARNING: ${found?.why ?? 'Herdr was not found'}. Install it from https://herdr.dev, or set HERDR_BIN. \`node bridge/server.mjs --demo\` shows a made-up fleet without it.`] };
  if (found.state === 'unknown') return { error: true, lines: [`ERROR: ${found.why}.`, 'ERROR: herdr-world reads nothing from this Herdr and sends nothing to it, since it cannot tell what its answers mean. Every machine is shown dark with this reason.'] };
  const line = KNOWN[found.kind];
  return { error: false, lines: [`  speaking to ${line.name} ${found.version} through \`${found.bin}\`${found.kind === 'core' ? ' connect' : ''}`, ...(found.state === 'newer' ? [`WARNING: ${found.why}`] : [])] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const herdr = createHerdr({ bin: process.env.HERDR_BIN || null });
  const found = await herdr.probe();
  const said = foundLines(found);
  for (const line of said.lines) console.log(line.trim());
  if (found.state === 'known' || found.state === 'newer') {
    try {
      const snapshot = await herdr.snapshot(null, 20000);
      console.log(`its picture of this machine is in a known shape: ${snapshot.workspaces.length} workspace${snapshot.workspaces.length === 1 ? '' : 's'}, ${snapshot.agents.length} agent${snapshot.agents.length === 1 ? '' : 's'}`);
    } catch (error) {
      console.log(`${error.code === 'shape' || error.code === 'unsure' ? 'ERROR' : 'WARNING'}: ${reason(error)}`);
      process.exitCode = error.code === 'shape' || error.code === 'unsure' ? 1 : 0;
    }
  }
  if (said.error) process.exitCode = 1;
}
