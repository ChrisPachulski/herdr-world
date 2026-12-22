// What a ship's sounds are worked out from: its engines, read from the measures its Blender hull is
// built by (<id>/blender/measures.py), and its bulk, from sizes.json. Nothing is copied here, so a
// hull that is measured anew sounds anew.
import { readFileSync } from 'node:fs';

const SHIPS = new URL('../', import.meta.url);

// The value a measures.py gives a name. It reads the plain part of Python those files are written
// in (numbers, strings, tuples, lists, dicts, sums, names and what is taken out of them by [ ]);
// a name worked out any other way is an error that says so.
export function measuresOf(source) {
  const found = new Map();
  for (const hit of source.matchAll(/^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*=(?!=)/gm)) {
    const names = hit[1].split(',').map((name) => name.trim());
    names.forEach((name, part) => found.set(name, { at: hit.index + hit[0].length, part: names.length > 1 ? part : null }));
  }
  const values = new Map([['TAU', Math.PI * 2], ['PI', Math.PI]]);
  const busy = new Set();
  return function measure(name) {
    if (found.has(name) && !busy.has(name)) {
      const { at, part } = found.get(name);
      busy.add(name);
      try {
        const value = valueAt(source, at, measure, name);
        return part === null ? value : value[part];
      } finally { busy.delete(name); }
    }
    if (values.has(name)) return values.get(name);
    throw Error(`measures.py has no plain ${name}`);
  };
}

function valueAt(source, start, measure, name) {
  const TOKEN = /[ \t]*(?:#[^\n]*)?(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|([A-Za-z_][\w.]*)|'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|(\*\*|\/\/|[-+*/()[\]{}:,])|(\n)|($))/y;
  let at = start;
  let deep = 0;
  let token;
  const fail = () => { throw Error(`${name} in measures.py is not a plain value near "${source.slice(at, at + 24).split('\n')[0]}"`); };
  const next = () => {
    do {
      TOKEN.lastIndex = at;
      const hit = TOKEN.exec(source);
      if (!hit) fail();
      at = TOKEN.lastIndex;
      const [, number, word, single, double, sign, line] = hit;
      token = number !== undefined ? { number: Number(number) } : word !== undefined ? { word }
        : single !== undefined || double !== undefined ? { string: single ?? double } : sign ? { sign } : { end: true, line: Boolean(line) };
    } while (token.line && deep > 0);
  };
  const is = (sign) => token.sign === sign;
  const take = (sign) => { if (!is(sign)) fail(); next(); };
  const list = (close) => {
    const items = [];
    let commas = 0;
    while (!is(close)) {
      items.push(sum());
      if (is(',')) { commas += 1; next(); } else if (!is(close)) fail();
    }
    deep -= 1;
    next();
    return { items, commas };
  };
  function atom() {
    let value;
    if (token.number !== undefined) { value = token.number; next(); }
    else if (token.string !== undefined) { value = token.string; next(); }
    else if (token.word !== undefined) {
      const { word } = token;
      const plain = { None: null, True: true, False: false, 'math.pi': Math.PI, 'math.tau': Math.PI * 2 };
      value = word in plain ? plain[word] : measure(word);
      next();
      if (is('(')) fail();
    } else if (is('(')) {
      deep += 1; next();
      const { items, commas } = list(')');
      value = items.length === 1 && !commas ? items[0] : items;
    } else if (is('[')) { deep += 1; next(); value = list(']').items; }
    else if (is('{')) {
      deep += 1; next();
      value = {};
      while (!is('}')) {
        const key = sum(); take(':');
        value[key] = sum();
        if (is(',')) next(); else if (!is('}')) fail();
      }
      deep -= 1; next();
    } else fail();
    while (is('[')) {
      deep += 1; next();
      const key = sum();
      deep -= 1; take(']');
      value = Array.isArray(value) && key < 0 ? value.at(key) : value?.[key];
      if (value === undefined) fail();
    }
    return value;
  }
  const signed = () => {
    if (is('-')) { next(); return -signed(); }
    if (is('+')) { next(); return signed(); }
    const base = atom();
    if (!is('**')) return base;
    next();
    return base ** signed();
  };
  const product = () => {
    let value = signed();
    while (is('*') || is('/') || is('//')) {
      const { sign } = token; next();
      const by = signed();
      value = sign === '*' ? value * by : sign === '/' ? value / by : Math.floor(value / by);
    }
    return value;
  };
  function sum() {
    let value = product();
    while (is('+') || is('-')) {
      const { sign } = token; next();
      const by = product();
      value = sign === '+' ? value + by : value - by;
    }
    return value;
  }
  next();
  const first = sum();
  if (!is(',')) { if (!token.end) fail(); return first; }
  const row = [first];                              // a tuple with no brackets round it
  while (is(',')) { next(); if (token.end) break; row.push(sum()); }
  if (!token.end) fail();
  return row;
}

const pair = (x, r) => [{ x, r }, { x: -x, r }];

// Where each ship's measures give its engines: x across the ship (+ is port) and the exit's radius
// r, in metres. `mains` drive it; `lifts` are how many nozzles raise it off its berth.
const ENGINES = {
  kestrel: (m) => ({ mains: pair(m('NACELLE').x, m('NOZZLE').r), lifts: m('LIFTS').length }),
  mule: (m) => ({ mains: m('MAINS').map((row) => ({ x: row[1], r: row[4] })), lifts: m('LIFTS').length }),
  lancer: (m) => ({ mains: [{ x: 0, r: m('NOZZLE').wet }], lifts: 0 }),
  halo: (m) => ({ mains: [{ x: 0, r: m('MAIN').exit }, ...m('RING_ENGINES').angles.map((a) => ({ x: m('RING_ENGINES').at * Math.sin(a), r: m('RING_ENGINES').r }))], lifts: m('PODS').lift.length * m('LIFT').dz.length }),
  twinhull: (m) => ({ mains: [...pair(m('DRIVE_HULL').at[0], m('DRIVE_HULL').r), ...pair(m('DRIVE_BRIDGE').at[0], m('DRIVE_BRIDGE').r)], lifts: 2 * m('LIFT').z.length }),
  anvil: (m) => ({ mains: pair(m('POD').x, Math.min(...m('POD_NOZZLE').map(([r]) => r))), lifts: 2 }),   // its two pods turn to lift it
  tug: (m) => ({ mains: m('BELLS').map(([x]) => ({ x, r: m('BELL_R') })), lifts: m('LIFT').length }),
  manta: (m) => ({ mains: m('ENGINE_X').flatMap((x) => pair(x, m('BORE'))), lifts: 0 }),
  spindle: (m) => ({ mains: m('ENGINES').map(([x]) => ({ x, r: m('BELL_EXIT_R') })), lifts: m('LIFTERS').length }),
  heron: (m) => ({ mains: [{ x: 0, r: m('BELL').r[1] }], lifts: 0 }),
  wasp: (m) => ({ mains: pair(m('POD').x, m('POD').lip), lifts: 0 }),       // the duct its fan turns in
  trident: (m) => ({ mains: pair(m('ENGINE').x, m('ENGINE').r), lifts: m('JETS').length }),
};
export const ORIGINALS = Object.keys(ENGINES);       // the first twelve of index.js, in its order

const SOLID = 0.18;                                 // how much of the box round a hull is hull
const WEIGHT = 0.25;                                // tonnes to a cubic metre of it: a hollow craft

// { id, mains: [{ x, r }], lifts, long, wide, tall, mass }: metres and tonnes. The mass is reckoned
// from the ship's bounds, there being no other; it only has to put the ships in the right order.
export function factsOf(id, { sizes = JSON.parse(readFileSync(new URL('sizes.json', SHIPS), 'utf8')), measures } = {}) {
  if (!Object.hasOwn(ENGINES, id)) throw Error(`${id} is not one of the original designs: ${ORIGINALS.join(', ')}`);
  const source = measures ?? readFileSync(new URL(`${id}/blender/measures.py`, SHIPS), 'utf8');
  const { mains, lifts } = ENGINES[id](measuresOf(source));
  for (const { x, r } of mains) if (!(r > 0) || !Number.isFinite(x)) throw Error(`${id}'s measures give an engine no size`);
  const size = sizes[id];
  const long = size.fore + size.aft;
  const wide = size.half * 2;
  return { id, mains, lifts, long, wide, tall: size.tall, mass: long * wide * size.tall * SOLID * WEIGHT };
}
