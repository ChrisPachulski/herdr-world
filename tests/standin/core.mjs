// A stand-in for herdr-core, for tests. It is not a recording: no released `hc` could be run
// where this was written. It answers the API's methods the bridge uses with records written
// by hand to herdr-core's published schema, and every request it is given and every answer it
// gives is held to that schema (bridge/recorded/herdr-core-0.1.23.openrpc.json), so a request
// the real core would not know, or an answer it could not give, fails the test that made it.
// Its terminals, machines and screens are made up.
import { readFileSync } from 'node:fs';
import { requestProblem, resultProblem } from './schema.mjs';

export const DOCUMENT = JSON.parse(readFileSync(new URL('../../bridge/recorded/herdr-core-0.1.23.openrpc.json', import.meta.url), 'utf8'));

const refuse = (kind, message) => Object.assign(new Error(message), { rpc: { code: -32000, message, data: { kind, hint: '' } } });

// A terminal as the stand-in keeps it: what the bridge may read, and the screen it shows.
export const terminal = (address, more = {}) => ({ address, machine: '', labels: {}, argv: ['claude'], cwd: '/home/made-up/project', status: null, status_ms: null, turn: 0, name: null, title: '', parent: null, created_ms: 1797900000000 + Number(address.replace(/\D/g, '')), text: '', state: 'live', ...more });

// The made-up fleet the tests start from: this core and one saved machine, `box`. Two
// sessions stand in a space the desktop app made (one waiting at a question), a helper one of
// them started, a session and a shell in a plain folder, and one session on the other machine.
export function madeUpState() {
  const app = { 'herdr.space': 's0123456789abcdef0123456789abcdef', 'herdr.seen': '0' };
  return {
    version: '0.1.23', generation: 1, sent: [],
    machines: [{ name: 'box', target: 'made-up@box', id: 'core-box', host: 'box', version: '0.1.23', state: 'connected' }],
    docs: { 'herdr-app': { version: 3, value: { spaces: [{ id: app['herdr.space'], name: 'Made Up Billing', folder: '/home/made-up/billing', tabs: [{ id: 'taaaa', name: 'Migrate Invoices' }, { id: 'tbbbb', name: '' }] }] } } },
    terminals: [
      terminal('t1', { labels: { ...app, 'herdr.tab': 'taaaa' }, cwd: '/home/made-up/billing', status: { state: 'blocked', app: 'claude', kind: 'permission' }, status_ms: 1797900100000, turn: 2, title: 'Migrate the made-up invoices', // The question as Claude Code lays one out, so the bridge's reader takes it.
        text: ['', '─'.repeat(60), ' Run the made-up migration?', ' ❯ 1. Yes', '   2. No', '', ' Esc to cancel'].join('\n') }),
      terminal('t2', { labels: { ...app, 'herdr.tab': 'tbbbb' }, cwd: '/home/made-up/billing', status: { state: 'working', app: 'claude' }, status_ms: 1797900200000, turn: 1, text: 'Working on the made-up tests.' }),
      terminal('t3', { parent: 't2', cwd: '/home/made-up/billing/tmp', status: { state: 'idle', app: 'codex' }, status_ms: 1797900300000, turn: 4, labels: { 'herdr.seen': '4' }, text: 'A made-up helper at rest.' }),
      terminal('t4', { cwd: '/home/made-up/notes', status: { state: 'error', app: 'claude' }, status_ms: 1797900400000, turn: 1, text: 'A made-up error.' }),
      terminal('t5', { cwd: '/home/made-up/notes', argv: ['zsh'], text: '$ ' }),
      terminal('t7', { machine: 'box', cwd: '/srv/made-up', status: { state: 'done', app: 'claude' }, status_ms: 1797900500000, turn: 3, text: 'The made-up work is done.' }),
    ],
  };
}

const record = ({ machine, text, ...kept }) => ({ ...kept, address: machine ? `${machine}/${kept.address}` : kept.address, parent: kept.parent && machine ? `${machine}/${kept.parent}` : kept.parent, screen: 'exact', cols: 200, rows: 120, reported: kept.status !== null, keep: false, pid: 4242 });

// Answer one request, changing `state` as the real core would. Throws what the core would
// refuse with, or an Error naming how the request or the answer strays from the schema.
export function answer(state, method, params = {}) {
  const wrongRequest = requestProblem(DOCUMENT, method, params);
  if (wrongRequest) throw new Error(`a request herdr-core's schema does not allow: ${wrongRequest}`);
  const find = (address) => {
    const [machine, bare] = address.includes('/') ? address.split('/') : ['', address];
    if (machine && !state.machines.some((entry) => entry.name === machine)) throw refuse('machine_unknown', `no machine ${machine}`);
    const found = state.terminals.find((entry) => entry.machine === machine && entry.address === bare);
    if (!found) throw refuse('not_found', `no terminal ${address}`);
    return found;
  };
  const made = (() => {
    if (method === 'hello') {
      if (params.generation !== undefined && params.generation !== null && params.generation !== state.generation) throw refuse('unsupported_generation', `this core speaks generation ${state.generation}`);
      return { generation: state.generation, version: state.version, core: { id: 'core-made-up', name: 'made-up' }, framed: false, methods: state.methods ?? DOCUMENT.methods.map((entry) => entry.name), features: [] };
    }
    if (method === 'machine.list') return { machines: state.machines };
    if (method === 'terminal.list') return { terminals: state.terminals.filter((entry) => entry.state === 'live' || params.all).map(record), hidden_finished: 0, machines: state.machines };
    if (method === 'doc.get') return state.docs[params.name] && !params.on ? state.docs[params.name] : { value: null, version: 0 };
    if (method === 'terminal.run') {
      const address = `t${Math.max(...state.terminals.map((entry) => Number(entry.address.replace(/\D/g, '')))) + 1}`;
      const fresh = terminal(address, { machine: params.on ?? '', labels: params.labels ?? {}, cwd: params.cwd ?? '/home/made-up', argv: params.argv ?? ['zsh'], text: '$ ' });
      state.terminals.push(fresh);
      return record(fresh);
    }
    const found = find(params.terminal);
    if (method === 'terminal.get') return record(found);
    if (method === 'terminal.read') return { text: `${found.text}\n`, complete: true, how: 'screen' };
    if (method === 'terminal.kill') return record(Object.assign(found, { state: 'finished', status: null }));
    if (method === 'terminal.label') {
      for (const [name, value] of Object.entries(params.labels)) {
        if (value === '') delete found.labels[name];
        else found.labels[name] = value;
      }
      return record(found);
    }
    if (method === 'terminal.send') {
      if (found.status?.state === 'blocked' && !params.force) throw refuse('blocked', `${params.terminal} is blocked: answer its dialog with keys`);
      state.sent.push({ method, terminal: params.terminal, text: params.text });
      // A launcher typed into a shell starts a made-up agent there.
      if (!found.status) Object.assign(found, { status: { state: 'idle', app: params.text.split(' ').pop() }, status_ms: 1797900600000 });
      return { turn: found.turn, status: found.status?.state ?? null, started: null };
    }
    if (method === 'terminal.keys') {
      state.sent.push({ method, terminal: params.terminal, keys: params.keys });
      const before = found.status?.state ?? null;
      if (before === 'blocked' && params.keys.includes('1')) Object.assign(found, { status: { ...found.status, state: 'working', kind: null }, status_ms: found.status_ms + 1000 });
      return { turn: found.turn, status: before };
    }
    throw new Error(`the stand-in core does not do ${method}`);
  })();
  const wrongResult = resultProblem(DOCUMENT, method, made);
  if (wrongResult) throw new Error(`the stand-in's answer strays from herdr-core's schema: ${wrongResult}`);
  return made;
}
