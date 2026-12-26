// No two books in the TARDIS are alike. Every number any room may take a book from is gone through for a
// title and volume or a look that another has; then the whole ship is built and every book drawn in it
// listed, room by room, and none may be drawn twice.
//
//   node --test world/ships/tardis/books.test.mjs
//   node world/ships/tardis/books.test.mjs --mend      writes books/mended.js anew, after a change to the words or the looks
//   node world/ships/tardis/books.test.mjs --list [room]     prints the titles of the books drawn
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => { kept[key] = value; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { ROOMS, LARGE, nameOf, keyOf, setOf, roomOf } = await import('./books/titles.js');
const { lookOf, lookKey } = await import('./books/look.js');
const { MENDED, REPAINTED } = await import('./books/mended.js');
const every = Object.values(ROOMS).flatMap(({ from, many }) => Array.from({ length: many }, (_, k) => from + k));

// The numbers whose 'key' an earlier number has, as [number, that number].
function alike(key, numbers = every) {
  const seen = new Map(), found = [];
  for (const n of numbers) {
    const k = key(n);
    if (seen.has(k)) found.push([n, seen.get(k), k]); else seen.set(k, n);
  }
  return found;
}
const title = (n) => keyOf(nameOf(n)), look = (n) => lookKey(lookOf(n));

async function drawn() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  const numbers = [], seen = new Set();
  const look = (root) => root?.traverse?.((child) => { if (!seen.has(child)) { seen.add(child); numbers.push(...(child.userData.books ?? [])); } });
  look(scene);
  for (const door of Object.values(inner.corridors?.rooms ?? {})) look(door.room?.group);
  return numbers;
}

if (process.argv.includes('--mend')) {
  const code = (kept) => { const runs = []; for (const [n, k] of Object.entries(kept).map(([n, k]) => [Number(n), k]).sort((a, b) => a[0] - b[0])) (runs[k - 1] ??= []).push(n); return '[' + Array.from(runs, (run = []) => { let was = 0; return "'" + run.map((n) => { const step = (n - was).toString(36); was = n; return step; }).join(' ') + "'"; }).join(', ') + ']'; };
  for (const [kept, key, most] of [[MENDED, title, 7], [REPAINTED, look, 40]]) {
    for (const n of Object.keys(kept)) delete kept[n];
    for (let round = 0; round < 60; round += 1) {
      const found = alike(key);
      if (!found.length) break;
      const done = new Set();                         // a set moves on once a round, however many of its volumes met another's
      for (const [n, other] of found) {
        const hand = nameOf(n).hand && key === title;
        const who = hand ? other : n, lead = setOf(who)?.first ?? who;
        if (!done.has(lead)) kept[lead] = ((kept[lead] ?? 0) % most) + 1;
        done.add(lead);
      }
      console.log('round', round, 'alike', found.length, 'mended', Object.keys(kept).length);
    }
  }
  const file = new URL('./books/mended.js', import.meta.url);
  const was = await readFile(file, 'utf8');
  await writeFile(file, was.replace(/export const MENDED = [^\n]*/, () => 'export const MENDED = read(' + code(MENDED) + ');').replace(/export const REPAINTED = [^\n]*/, () => 'export const REPAINTED = read(' + code(REPAINTED) + ');'));
} else if (process.argv.includes('--list')) {
  const room = process.argv[process.argv.indexOf('--list') + 1];
  for (const n of (await drawn()).sort((a, b) => a - b)) if (!room || roomOf(n) === room) { const own = nameOf(n); console.log([n, roomOf(n), own.title + (own.volume ? ', vol. ' + own.volume + (own.part ? ': ' + own.part : '') : ''), own.author, own.foot].join('\t')); }
} else {
  test('no two of the numbers books are taken from give the same title and volume', () => {
    assert.deepEqual(alike(title).slice(0, 10), [], 'mend them: node world/ships/tardis/books.test.mjs --mend');
  });

  test('no two of them give the same look: binding, colours, size, bands, rules and tool', () => {
    assert.deepEqual(alike(look).slice(0, 10), [], 'mend them: node world/ships/tardis/books.test.mjs --mend');
  });

  test('no pattern of words is worn thin: titles that begin alike are few', () => {
    const starts = new Map();
    let many = 0;
    for (const n of every) { const set = setOf(n); if (set?.k) continue; many += 1; const start = title(n).split(' ').slice(0, 2).join(' '); starts.set(start, (starts.get(start) ?? 0) + 1); }
    const [most, times] = [...starts].sort((a, b) => b[1] - a[1])[0];
    assert.ok(times < many * 0.02, 'too many begin "' + most + '": ' + times + ' of ' + many);
  });

  test('no book is drawn twice anywhere in the ship', async () => {
    const numbers = await drawn();
    const rooms = {};
    for (const n of numbers) rooms[roomOf(n)] = (rooms[roomOf(n)] ?? 0) + 1;
    console.log('books drawn in the TARDIS: ' + numbers.length + ', no two alike; ' + Object.entries(rooms).map(([room, many]) => room + ' ' + many).join(', '));
    const hand = numbers.filter((n) => nameOf(n).hand).length;
    console.log(hand + ' of them with titles written by hand');
    assert.ok(numbers.length > 30000 && hand > 250, 'there are books');
    for (const [name, n] of Object.entries(LARGE)) assert.ok(numbers.includes(n), 'the great book is in its place: ' + name);
    for (const [what, key] of [['number', (n) => n], ['title and volume', title], ['look', look]]) assert.deepEqual(alike(key, numbers).slice(0, 10), [], 'drawn twice, by ' + what);
  });
}
