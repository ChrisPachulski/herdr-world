// Records what the Herdr on this machine answers to the calls the bridge reads, for
// bridge/herdr.test.mjs to hold the adapter against. Every call here only reads.
//
//   node tests/record-herdr.mjs herdr      writes tests/recorded/herdr-<version>.json
//   node tests/record-herdr.mjs hc         writes tests/recorded/hc-<version>.json
//
// What is written keeps the shape and nothing else: keys, types, numbers, the program's own fixed
// words (a state, a type, an agent's kind), and which id is the same as which other. Every other
// text, names, titles, folders, machines, commands and screens among them, is replaced by a made-up
// one of no meaning, and every time by a made-up time. Read the file before committing it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { talk } from '../bridge/herdr-core.mjs';

const bin = process.argv[2] ?? 'herdr';
const FIXED = new Set(['agent_status', 'state', 'type', 'agent', 'app', 'kind', 'version', 'screen', 'how', 'why', 'reason', 'jsonrpc', 'direction']);
const WORDS = /^[a-z][a-z0-9_-]{0,23}$/;
const ids = new Map();
const counts = {};
const made = (kind) => (counts[kind] = (counts[kind] ?? 0) + 1);

// An id keeps its form, w1:p2 or t1b, with made-up numbers, the same for the same id.
function idOf(text) {
  if (ids.has(text)) return ids.get(text);
  const pair = text.match(/^(w[0-9A-Za-z]+):([pt])[0-9A-Za-z]+$/);
  const next = pair ? idOf(pair[1]) + ':' + pair[2] + made(pair[1] + pair[2]) : /^w[0-9A-Za-z]+$/.test(text) ? 'w' + made('w') : /^t[0-9][0-9a-z]*$/.test(text) ? 't' + (9 + made('t')).toString(36).replace(/^(?=[a-z])/, '1') : 'id-' + made('id');
  ids.set(text, next);
  return next;
}

function scrub(value, key = '') {
  if (Array.isArray(value)) return value.map((item) => scrub(item, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [key === 'labels' && !/^herdr\./.test(name) ? 'label-' + made('label') : name, scrub(item, name)]));
  if (typeof value === 'number') return /_ms$|^at$|pid$/.test(key) ? 1700000000000 + made('time') * 1000 : value;
  if (typeof value !== 'string') return value;
  if (FIXED.has(key) && (WORDS.test(value) || /^\d+\.\d+\.\d+$/.test(value))) return value;
  if (/^(w[0-9A-Za-z]+(:[pt][0-9A-Za-z]+)?|t[0-9][0-9a-z]*)$/.test(value)) return idOf(value);
  if (/(^|_)id$|^value$|^target$/.test(key)) return idOf(value);
  if (/cwd|folder/.test(key)) return value === '' ? '' : '/home/demo/work/folder-' + String(idOf(value)).replace('id-', '');
  if (value === '') return '';
  return 'made-up text';
}

const version = execFileSync(bin, ['--version'], { encoding: 'utf8' }).trim();
const number = version.match(/\d+\.\d+\.\d+/)[0];
const recorded = { of: version, note: 'Shapes only: every name, title, folder, id, time and screen is made up (tests/record-herdr.mjs).' };
if (/^hc /.test(version)) {
  const calls = [['terminal.list', {}], ['doc.get', { name: 'herdr-app' }], ['machine.list', {}]];
  const [list, doc, machines] = await talk(bin, calls, 15000);
  const first = list.terminals.find((item) => item.status)?.address;
  const [get, read] = await talk(bin, [['terminal.get', { terminal: first }], ['terminal.read', { terminal: first, lines: 0 }]], 15000);
  Object.assign(recorded, scrub({ 'terminal.list': list, 'doc.get': doc, 'machine.list': machines, 'terminal.get': get, 'terminal.read': read }));
} else {
  const ask = (...argv) => JSON.parse(execFileSync(bin, argv, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
  const snapshot = ask('api', 'snapshot');
  const pane = snapshot.result.snapshot.agents[0]?.pane_id;
  Object.assign(recorded, scrub({ 'api snapshot': snapshot, 'machine list': ask('machine', 'list', '--json'), ...(pane && { 'pane get': ask('pane', 'get', pane) }) }));
}
mkdirSync(new URL('./recorded/', import.meta.url), { recursive: true });
const file = new URL('./recorded/' + version.split(' ')[0] + '-' + number + '.json', import.meta.url);
writeFileSync(file, JSON.stringify(recorded, null, 1) + '\n');
console.log('wrote ' + file.pathname);
