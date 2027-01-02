// herdr-core (hc), answering in the words of Herdr 0.9.5's command, for herdr.mjs.
//
// hc keeps terminals, on this machine and on those added to it, and nothing else: no workspaces,
// no tabs and no focus. It is asked over `hc connect`, its JSON-RPC pipe, whose methods and fields
// are fixed for a protocol generation ("the API only grows"), where what its command prints is
// not. One pipe is opened for each command and shut after it.
//
// What stands for what:
//   an agent         a terminal whose program reports a status (OSC 7501); the rest are shells
//   its pane         hc:p7 for the terminal t7
//   its state        the program's own word. idle after a turn nobody has looked at is done, by the
//                    herdr.seen label the Herdr apps share; error is unknown, which the page calls unsure
//   its change count when that word last changed
//   a workspace      the space of the Herdr app the terminal is in (the app's own document, or its
//                    herdr.space label), else one made from here (a label), else the one its
//                    parent is in, else its folder
//   a name           given here it is kept in a label of ours on the terminals, and shown here
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { homedir } from 'node:os';

export const GENERATION = 1;
const NEEDS = ['terminal.list', 'terminal.get', 'terminal.read', 'terminal.keys', 'terminal.send', 'terminal.run', 'terminal.kill', 'terminal.rm', 'terminal.label', 'doc.get', 'machine.list'];
const ADDRESS = /^t[0-9][0-9a-z]*$/;
const MINE = { space: 'herdr-world.space', spaceName: 'herdr-world.space-name', tab: 'herdr-world.tab', name: 'herdr-world.name' };
const WORDS = { working: 'working', blocked: 'blocked', idle: 'idle', done: 'done', error: 'unknown' };

const fail = (code, message) => Object.assign(new Error(message), { code });
const short = (letter, text) => letter + createHash('sha256').update(text).digest('hex').slice(0, 15);
const paneOf = (address) => 'hc:p' + address.slice(1);
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function addressOf(pane) {
  const address = 't' + String(pane ?? '').replace(/^hc:p/, '');
  if (!/^hc:p/.test(pane ?? '') || !ADDRESS.test(address)) throw fail('herdr_not_known', 'That is not a terminal of herdr-core.');
  return address;
}

// One pipe to the core: `calls` is a list of [method, params], or a function given the results so
// far that gives the next one, or null. Gives the results in order; the first error ends it.
// A call marked 'optional' gives null in place of its error.
export function talk(bin, calls, timeout) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['connect'], { stdio: ['pipe', 'pipe', 'pipe'] });
    const steps = [['hello', { generation: GENERATION }], ...calls];
    const results = [];
    let buffer = '';
    let said = '';
    let over = false;
    let typing = false;
    const end = (error) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      child.stdin.end();
      const kill = setTimeout(() => child.kill(), 1000);
      child.once('close', () => clearTimeout(kill));
      if (error) reject(error);
      else resolve(results.slice(1));
    };
    const timer = setTimeout(() => {
      child.kill();
      end(fail('ETIMEDOUT', typing ? 'herdr-core took it but did not say in time that it was typed. It may still arrive: look at the screen before sending it again' : 'no answer in time'));
    }, timeout);
    const next = () => {
      let step = steps[results.length];
      if (typeof step === 'function') {
        try {
          step = step(results.slice(1));
        } catch (error) {
          end(error);
          return;
        }
      }
      if (!step) {
        end();
        return;
      }
      typing = step[0] === 'terminal.send' || step[0] === 'terminal.keys';
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: results.length + 1, method: step[0], params: step[1] ?? {} }) + '\n');
    };
    child.on('error', (error) => end(error));
    child.stdin.on('error', () => {});
    child.stderr.on('data', (chunk) => (said = (said + chunk).slice(-2000)));
    child.on('close', () => end(new Error(said.trim().split('\n').pop().slice(0, 300) || 'herdr-core closed the line')));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      for (let at = buffer.indexOf('\n'); at >= 0 && !over; at = buffer.indexOf('\n')) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        let answer;
        try {
          answer = JSON.parse(line);
        } catch {
          end(fail('herdr_not_known', 'herdr-core answered in something other than JSON'));
          return;
        }
        if (answer.id !== results.length + 1) continue;   // a notification, or nothing that was asked
        if (answer.error) {
          if (steps[results.length]?.[2] !== 'optional') {
            end(fail(answer.error.data?.kind ?? 'core', String(answer.error.message ?? 'herdr-core refused').slice(0, 300)));
            return;
          }
        }
        if (!results.length) {
          const fault = helloFault(answer.result);
          if (fault) {
            end(fail('herdr_not_known', fault));
            return;
          }
        }
        results.push(answer.result ?? null);
        next();
      }
    });
    next();
  });
}

export function helloFault(hello) {
  if (hello?.generation !== GENERATION) return 'This herdr-core speaks protocol generation ' + JSON.stringify(hello?.generation ?? null) + ', and herdr-world knows generation ' + GENERATION + '.';
  const lacks = NEEDS.filter((method) => !hello.methods?.includes?.(method));
  return lacks.length ? 'This herdr-core has no ' + lacks.join(', ') + ', which herdr-world needs.' : null;
}

// The first thing about a list of terminals that is not as the API has it, or null.
export function listFault(list) {
  if (!Array.isArray(list?.terminals) || !Array.isArray(list?.machines)) return 'it holds no terminals or no machines';
  for (const item of list.terminals) {
    if (!isObject(item) || typeof item.address !== 'string' || !ADDRESS.test(item.address.split('/').pop())) return 'a terminal has no address of a form herdr-world knows';
    if (item.state !== 'live' && item.state !== 'finished') return 'a terminal is neither live nor finished';
    if (typeof item.cwd !== 'string' || !isObject(item.labels)) return 'a terminal has no folder or no labels';
    if (item.status !== null && item.status !== undefined && typeof item.status.state !== 'string') return 'a status has no state';
    if (item.status_ms !== null && item.status_ms !== undefined && !Number.isInteger(item.status_ms)) return 'a status has no time';
  }
  return null;
}

// The Herdr app's spaces, from its document: terminal address -> { space, tab }. The document is
// the app's own and may change; one that does not read as spaces with tabs gives none.
function appPlaces(value) {
  const places = new Map();
  const spaces = new Map();
  const terminals = (node, found = []) => {
    if (Array.isArray(node)) for (const item of node) terminals(item, found);
    else if (isObject(node)) for (const [key, item] of Object.entries(node)) {
      if (key === 'terminal' && typeof item === 'string') found.push(item);
      else terminals(item, found);
    }
    return found;
  };
  for (const space of Array.isArray(value?.spaces) ? value.spaces : []) {
    if (typeof space?.id !== 'string' || !Array.isArray(space.tabs)) continue;
    spaces.set(space.id, { name: typeof space.name === 'string' ? space.name : '', order: spaces.size });
    for (const tab of space.tabs) {
      if (typeof tab?.id !== 'string') continue;
      for (const address of terminals(tab.root)) places.set(address, { space: space.id, tab: { id: tab.id, name: typeof tab.name === 'string' ? tab.name : '' } });
    }
  }
  return { places, spaces };
}

function stateOf(terminal) {
  const word = terminal.status.state;
  const state = Object.hasOwn(WORDS, word) ? WORDS[word] : word;
  const seen = terminal.labels['herdr.seen'];
  if ((state === 'idle' || state === 'done') && /^\d+$/.test(seen ?? '')) return (terminal.turn ?? 0) > Number(seen) ? 'done' : 'idle';
  return state;
}

function agentOf(terminal, pane) {
  if (!terminal.status) return pane;
  const app = String(terminal.status.app ?? '').toLowerCase();
  const title = String(terminal.status.title || terminal.title || '');
  return {
    ...pane,
    agent: app.match(/claude|codex|gemini|grok/)?.[0] ?? (app.slice(0, 40) || 'agent'),
    agent_status: stateOf(terminal),
    name: terminal.name ?? undefined,
    state_change_seq: terminal.status_ms ?? 0,
    terminal_title: title,
    terminal_title_stripped: title.replace(/^[^\p{L}\p{N}]+\s+/u, ''),
  };
}

// One machine's terminals as a snapshot of Herdr 0.9.5: `list` from terminal.list, `doc` the
// value of the app's document on that machine, `machine` its name here or null for this one.
export function snapshotOf(list, doc, machine = null) {
  const own = list.terminals
    .filter((item) => item.state === 'live' && (machine ? item.address.startsWith(machine + '/') : !item.address.includes('/')))
    .map((item) => ({ ...item, address: item.address.split('/').pop(), parent: item.parent?.split('/').pop() ?? null }));
  const byAddress = new Map(own.map((item) => [item.address, item]));
  const { places, spaces: named } = appPlaces(doc);
  const placeOf = (item, seen = new Set()) => {
    const shown = places.get(item.address);
    if (shown) return { space: short('a', shown.space), app: shown.space, tab: shown.tab };
    const app = item.labels['herdr.space'];
    if (app) return { space: short('a', app), app, tab: item.labels['herdr.tab'] ? { id: item.labels['herdr.tab'], name: '' } : null };
    if (/^[A-Za-z0-9]{1,24}$/.test(item.labels[MINE.space] ?? '')) return { space: item.labels[MINE.space], tab: null };
    seen.add(item.address);
    const parent = byAddress.get(item.parent);
    if (parent && !seen.has(parent.address)) return { ...placeOf(parent, seen), tab: null };
    return { space: short('f', item.cwd), tab: null };
  };
  const spaces = new Map();
  const tabs = new Map();
  const panes = [];
  for (const item of own) {
    const place = placeOf(item);
    const space = spaces.get(place.space) ?? { id: place.space, app: place.app, terminals: [], tabs: 0 };
    spaces.set(place.space, space);
    space.terminals.push(item);
    const tabId = place.tab ? 'app:' + place.tab.id : 'hc:t' + item.address.slice(1);
    if (!tabs.has(tabId)) {
      space.tabs += 1;
      tabs.set(tabId, { tab_id: tabId, workspace_id: space.id, number: space.tabs, label: place.tab?.name || String(space.tabs), focused: false, pane_count: 0, agent_status: 'unknown' });
    }
    const tab = tabs.get(tabId);
    tab.pane_count += 1;
    if (item.labels[MINE.tab]) tab.label = item.labels[MINE.tab];
    const cwd = item.foreground?.cwd || item.cwd;
    const pane = agentOf(item, {
      pane_id: paneOf(item.address), terminal_id: item.address, workspace_id: space.id, tab_id: tabId, focused: false, agent_status: 'unknown', revision: 0,
      cwd, foreground_cwd: cwd, ...(item.labels[MINE.name] && { label: item.labels[MINE.name] }),
    });
    if (tab.agent_status === 'unknown') tab.agent_status = pane.agent_status;
    panes.push(pane);
  }
  const order = (space) => named.get(space.app)?.order ?? named.size;
  const folder = (space) => space.terminals[0].cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || 'home';
  const workspaces = [...spaces.values()].sort((a, b) => order(a) - order(b)).map((space, i) => ({
    workspace_id: space.id, number: i + 1, focused: false, agent_status: 'unknown', active_tab_id: panes.find((pane) => pane.workspace_id === space.id).tab_id,
    pane_count: space.terminals.length, tab_count: space.tabs,
    label: space.terminals.map((item) => item.labels[MINE.spaceName]).find(Boolean) || named.get(space.app)?.name || folder(space),
  }));
  return { version: '0.9.5', protocol: 22, focused_pane_id: null, focused_tab_id: null, focused_workspace_id: null, layouts: [], workspaces, tabs: [...tabs.values()], panes, agents: panes.filter((pane) => pane.agent) };
}

// Where ssh reaches an added machine, or null where hc goes another way (a command of its own).
export function sshTarget({ target, via }) {
  if (via || typeof target !== 'string' || !/^[A-Za-z0-9_[\]][^\s]*$/.test(target)) return null;
  return /^[^/]*[^:/]:\d+$/.test(target) ? 'ssh://' + target : target;
}

export function createCore({ bin, ask = talk }) {
  const ends = (rows, lines) => rows.replace(/\s+$/, '').split('\n').slice(-lines).join('\n') + '\n';
  const at = (machine, pane) => (machine ? machine + '/' : '') + addressOf(pane);
  // A machine's terminals now, with what the app's document says of them.
  const look = async (machine, timeout) => {
    const [list, doc] = await ask(bin, [['terminal.list', {}], ['doc.get', { name: 'herdr-app', ...(machine && { on: machine }) }, 'optional']], timeout);
    const fault = listFault(list);
    if (fault) throw fail('herdr_not_known', "herdr-core's list of terminals is not in a shape herdr-world knows: " + fault);
    if (machine) {
      const line = list.machines.find((item) => item?.name === machine);
      if (!line) throw new Error('herdr-core has no machine named ' + machine);
      if (line.state !== 'connected') throw new Error(line.state === 'needs_login' ? 'it needs a login: hc machine login ' + machine : 'herdr-core is ' + line.state + (line.why ? ': ' + String(line.why).slice(0, 200) : ''));
    }
    return snapshotOf(list, doc?.value, machine);
  };
  const start = async (machine, params, labels, timeout) => {
    const [made] = await ask(bin, [['terminal.run', { no_parent: true, labels, ...(machine ? { on: machine } : {}), ...params }]], timeout);
    const address = String(made?.address ?? '').split('/').pop();
    if (!ADDRESS.test(address)) throw fail('herdr_not_known', 'herdr-core started a terminal and did not name it');
    return address;
  };
  const shut = async (machine, panes, timeout) => {
    for (const pane of panes) await ask(bin, [['terminal.kill', { terminal: at(machine, pane) }], ['terminal.rm', { terminal: at(machine, pane) }]], timeout).catch((error) => {
      if (error.code !== 'not_found' && error.code !== 'finished') throw error;
    });
  };
  const label = async (machine, panes, labels, timeout) => {
    if (!panes.length) throw fail('not_found', 'That is no longer there.');
    await ask(bin, panes.map((pane) => ['terminal.label', { terminal: at(machine, pane.pane_id), labels }]), timeout);
  };
  const json = (result) => JSON.stringify({ id: 'hc', result });

  async function run(argv, machine, timeout) {
    const [group, verb, target, ...rest] = argv;
    const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
    switch (group + ' ' + verb) {
      case 'machine list': {
        const [{ machines }] = await ask(bin, [['machine.list', {}]], timeout);
        if (!Array.isArray(machines)) throw fail('herdr_not_known', "herdr-core's list of machines is not a list");
        return JSON.stringify(machines.filter((item) => typeof item?.name === 'string').map((item) => ({ id: item.name, label: item.name, target: sshTarget(item), session: item.session ?? null, enabled: true, selected: false })));
      }
      case 'api snapshot':
        return json({ type: 'session_snapshot', snapshot: await look(machine, timeout) });
      case 'agent read':
      case 'pane read': {
        const lines = Math.max(1, Number(flag('--lines')) || 50);
        const [read] = await ask(bin, [['terminal.read', { terminal: at(machine, target), lines: flag('--source') === 'visible' ? 0 : lines }]], timeout);
        if (typeof read?.text !== 'string') throw fail('herdr_not_known', 'herdr-core gave a screen with no text');
        return ends(read.text, lines);
      }
      case 'pane get': {
        const [terminal] = await ask(bin, [['terminal.get', { terminal: at(machine, target) }]], timeout);
        if (!isObject(terminal) || !isObject(terminal.labels)) throw fail('herdr_not_known', 'herdr-core gave a terminal in a shape herdr-world does not know');
        return json({ type: 'pane', pane: agentOf(terminal, { pane_id: target, agent_status: 'unknown' }) });
      }
      // hc keys looks at nothing before it presses them, so the terminal is asked for first, on the
      // same line: one that has ended, or whose program reports no state, is sent nothing.
      case 'agent send-keys':
        await ask(bin, [['terminal.get', { terminal: at(machine, target) }], ([now]) => {
          if (now?.state !== 'live' || !['blocked', 'working'].includes(now.status?.state)) throw fail('question_changed', 'The session is no longer waiting or working, so no key was sent.');
          return ['terminal.keys', { terminal: at(machine, target), keys: rest }];
        }], timeout);
        return json({ type: 'ok' });
      case 'agent prompt':
        // hc refuses a blocked program itself, and holds the words while somebody's own are unsent.
        await ask(bin, [['terminal.get', { terminal: at(machine, target) }], ([now]) => {
          if (now?.state !== 'live' || !now.status) throw fail('not_found', 'No agent is running there any more, so nothing was sent.');
          if (now.status.state === 'blocked') throw fail('blocked', 'This agent is waiting at a dialog. Answer it with a key instead.');
          return ['terminal.send', { terminal: at(machine, target), text: rest[0] }];
        }], timeout);
        return json({ type: 'ok' });
      case 'pane run':
        await ask(bin, [['terminal.send', { terminal: at(machine, target), text: rest[0] }]], timeout);
        return json({ type: 'ok' });
      case 'workspace create': {
        const space = 'hw' + randomBytes(6).toString('hex');
        const address = await start(machine, machine ? {} : { cwd: homedir() }, { [MINE.space]: space, [MINE.spaceName]: flag('--label') ?? 'home' }, timeout);
        return json({ type: 'workspace_created', workspace: { workspace_id: space }, tab: { tab_id: 'hc:t' + address.slice(1) }, root_pane: { pane_id: paneOf(address) } });
      }
      case 'tab create': {
        const space = flag('--workspace');
        const snapshot = await look(machine, timeout);
        const beside = snapshot.panes.find((pane) => pane.workspace_id === space);
        if (!beside) throw fail('not_found', 'That workspace is no longer there.');
        // A space of the Herdr app gets the new terminal as a tab of its own there too.
        const [there, doc] = await ask(bin, [['terminal.get', { terminal: at(machine, beside.pane_id) }], ['doc.get', { name: 'herdr-app', ...(machine && { on: machine }) }, 'optional']], timeout);
        const app = appPlaces(doc?.value).places.get(addressOf(beside.pane_id))?.space ?? there?.labels?.['herdr.space'];
        const labels = app ? { 'herdr.space': app, 'herdr.tab': 'hw' + randomBytes(8).toString('hex') } : { [MINE.space]: space, ...(/^hw/.test(space) && { [MINE.spaceName]: snapshot.workspaces.find((item) => item.workspace_id === space).label }) };
        const address = await start(machine, { ...(flag('--cwd') && { cwd: flag('--cwd') }) }, labels, timeout);
        return json({ type: 'tab_created', tab: { tab_id: 'hc:t' + address.slice(1) }, root_pane: { pane_id: paneOf(address) } });
      }
      case 'pane close':
        await shut(machine, [target], timeout);
        return json({ type: 'ok' });
      case 'tab close':                              // only ever a tab made here a moment ago, which holds one terminal
        await shut(machine, ['hc:p' + String(target).replace(/^hc:t/, '')], timeout);
        return json({ type: 'ok' });
      case 'workspace close': {                      // the same: the terminals made here for that space, and no others
        if (!/^hw[0-9a-f]{12}$/.test(target)) throw fail('refused', 'Only a space made from here can be closed from here.');
        const { panes } = await look(machine, timeout);
        await shut(machine, panes.filter((pane) => pane.workspace_id === target).map((pane) => pane.pane_id), timeout);
        return json({ type: 'ok' });
      }
      case 'pane rename':
        await label(machine, [{ pane_id: target }], { [MINE.name]: rest[0] === '--clear' ? '' : rest[0] }, timeout);
        return json({ type: 'ok' });
      case 'tab rename':
      case 'workspace rename': {
        const tab = group === 'tab';
        const { panes } = await look(machine, timeout);
        await label(machine, panes.filter((pane) => (tab ? pane.tab_id : pane.workspace_id) === target), { [tab ? MINE.tab : MINE.spaceName]: rest[0] ?? '' }, timeout);
        return json({ type: 'ok' });
      }
      default:
        throw fail('herdr_not_known', 'herdr-world has no way to ask herdr-core for ' + group + ' ' + verb);
    }
  }
  return { run };
}
