// The pilots' figures' rooms kept between visits (reach.js, figure.js keepRooms): what is kept, what
// is read back and when it is refused. The store is one over a Map here: node has no IndexedDB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFigure, workOnFigure, envelopeOf, figurePoses, keepRooms, reachKey, REACH_VERSION } from './figure.js';
import { checksumOf, digestOf, WAIT } from './reach.js';
import { SCALE } from './pilots.js';

// Node decodes no images: a map inside a figure is read for its size alone (as people.test.mjs).
globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async (blob) => {
  const b = new Uint8Array(await blob.arrayBuffer());
  const word = (i) => (b[i] << 8) | b[i + 1];
  if (b[0] === 0x89) return { width: (word(16) << 16) | word(18), height: (word(20) << 16) | word(22), close() {} };
  for (let i = 2; i + 9 < b.length; i += 2 + word(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return { width: word(i + 7), height: word(i + 5), close() {} };
  throw new Error('a map that is neither PNG nor JPEG');
};

const STANDIN = new URL('./standin.glb', import.meta.url);
const PILOT = new URL('./pilot.glb', import.meta.url);
const bytesOf = (url) => {
  const bytes = readFileSync(url);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};
const read = (url = STANDIN) => readFigure(bytesOf(url));
const workAll = (f, scale = SCALE) => { while (workOnFigure(f, scale, 1000)); };
const names = (f) => [...f.clips.keys()].sort();
const sumOf = (f, scale = SCALE) => checksumOf(names(f).map((name) => envelopeOf(f, name, scale)));
const flush = async () => { for (let i = 0; i < 3; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };

// A store over a Map, as the IndexedDB one: every record copied in and out.
function mapStore() {
  const rooms = new Map();
  return {
    rooms,
    count: (figure) => rooms.get(figure)?.size ?? 0,
    all: async (figure) => [...(rooms.get(figure)?.values() ?? [])].map((record) => structuredClone(record)),
    put: async (record) => {
      if (!rooms.has(record.figure)) rooms.set(record.figure, new Map());
      rooms.get(record.figure).set(record.scale + '|' + record.clip, structuredClone(record));
    },
    delete: async (figure) => { rooms.delete(figure); },
  };
}
// console.warn caught while fn runs: what it said.
async function warnings(fn) {
  const said = [];
  const plain = console.warn;
  console.warn = (...args) => said.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.warn = plain;
  }
  return said;
}

// The stand-in worked out with nothing kept: what every test compares with.
keepRooms(null);
const base = await read();
workAll(base);
const BASE = { sum: sumOf(base), poses: figurePoses(base).poses, clips: base.clips.size, key: reachKey(base.digest) };
// Its rooms as kept, worked out once more with a store.
const filled = mapStore();
keepRooms(filled);
workAll(await read());
await flush();
keepRooms(null);
const keptFrom = (store = filled) => [...store.rooms.get(BASE.key).values()].map((record) => structuredClone(record));
const storeWith = (records) => {
  const store = mapStore();
  for (const record of records) store.put(record);
  return store;
};

test("a figure read from a file has a digest of its bytes: SHA-256 where crypto.subtle is, a plain hash of its own where not", async () => {
  const bytes = bytesOf(STANDIN);
  assert.equal(base.digest, 'sha256:' + createHash('sha256').update(new Uint8Array(bytes)).digest('hex'));
  const plain = await digestOf(bytes, null);
  assert.match(plain, /^plain:[0-9a-f]{16}-[0-9a-f]+$/);
  assert.equal(await digestOf(new Uint8Array(bytes), null), plain, 'the same for a view of the bytes');
  assert.notEqual(await digestOf(bytesOf(PILOT), null), plain);
});

test("every room finished is kept under the figure's key, its scale and its clip, and none for a figure with no digest", async () => {
  assert.equal(filled.count(BASE.key), BASE.clips);
  for (const name of names(base)) assert.ok(filled.rooms.get(BASE.key).has(SCALE + '|' + name), name);
  const record = filled.rooms.get(BASE.key).get(SCALE + '|idle');
  assert.equal(record.version, REACH_VERSION);
  assert.ok(BASE.key.includes(base.digest) && BASE.key.includes(String(REACH_VERSION)));
  const store = mapStore();
  keepRooms(store);
  try {
    const f = await read();
    delete f.digest;                                // as a figure a test builds by hand
    workAll(f);
    await flush();
    assert.equal(store.rooms.size, 0);
  } finally {
    keepRooms(null);
  }
});

test('a figure read again has its kept rooms finished: not one pose worked out, and they equal the rooms worked out', async () => {
  const store = storeWith(keptFrom());
  keepRooms(store);
  try {
    const f = await read();
    for (const name of names(f)) assert.ok(envelopeOf(f, name, SCALE)?.done, name);
    assert.equal(workOnFigure(f, SCALE, 1000), 0);
    const counts = figurePoses(f);
    assert.equal(counts.poses, 0);
    assert.equal(counts.kept, BASE.clips);
    assert.equal(counts.checked, BASE.clips, 'posed once a clip to check its rooms');
    assert.equal(sumOf(f), BASE.sum);
    assert.ok(BASE.poses > 50 * BASE.clips, 'the worked-out figure took ' + BASE.poses + ' poses');
  } finally {
    keepRooms(null);
  }
});

// One clip's kept room spoilt: every kept room of the figure is thrown away, deleted from the store,
// said once, and worked out again to the same rooms, which are kept afresh.
const SPOILS = {
  'a sector past its slab\'s reach': (r) => { r.sectors[5 * 120 + 7] = r.reach[5] + 0.5; },
  'a reach under its sectors': (r) => { r.reach[3] *= 0.9; },
  'a most that is not the most of the reach': (r) => { r.most += 0.01; },
  'a sectors array cut short': (r) => { r.sectors = r.sectors.slice(0, 1000); },
  'a reach one slab long': (r) => { r.reach = r.reach.slice(0, 1); },
  'a value not a number': (r) => { r.sectors[10] = NaN; },
  'a value under nought': (r) => { r.sectors[0] = -0.2; },
  'every value too small by half': (r) => { r.reach = r.reach.map((v) => v / 2); r.sectors = r.sectors.map((v) => v / 2); r.most /= 2; },
};
for (const [what, spoil] of Object.entries(SPOILS)) {
  test('a kept room with ' + what + ' throws away every kept room of its figure, and they are worked out again', async () => {
    const records = keptFrom();
    spoil(records.find((record) => record.clip === 'walk'));
    const store = storeWith(records);
    keepRooms(store);
    try {
      let f;
      const said = await warnings(async () => {
        f = await read();
        await flush();
      });
      assert.equal(said.length, 1, said.join(' / '));
      for (const name of names(f)) assert.equal(envelopeOf(f, name, SCALE), null, name);
      assert.equal(store.count(BASE.key), 0, 'deleted from the store');
      workAll(f);
      await flush();
      assert.equal(figurePoses(f).poses, BASE.poses);
      assert.equal(figurePoses(f).kept, 0);
      assert.equal(sumOf(f), BASE.sum);
      assert.equal(store.count(BASE.key), BASE.clips, 'kept afresh');
    } finally {
      keepRooms(null);
    }
  });
}

test("a store that never answers holds up a figure's reading no longer than the wait, and the next not at all", async () => {
  const store = { all: () => new Promise(() => {}), put: async () => {}, delete: async () => {} };
  keepRooms(store);
  try {
    const gone = new Promise((_, no) => setTimeout(() => no(new Error('the reading waited past 20 s')), 20000).unref());
    const f = await Promise.race([read(), gone]);
    const g = await Promise.race([read(), gone]);
    for (const name of names(f)) assert.equal(envelopeOf(f, name, SCALE), null, name);
    workAll(f);
    assert.equal(figurePoses(f).poses, BASE.poses);
    assert.equal(sumOf(f), BASE.sum);
    assert.ok(g.clips.size === BASE.clips);
    assert.ok(WAIT > 0 && WAIT <= 300);
  } finally {
    keepRooms(null);
  }
});

test('a store that throws or refuses changes nothing, and a refused keeping is said once', async () => {
  const bad = new Error('no room here');
  const stores = {
    throwing: { all: () => { throw bad; }, put: () => { throw bad; }, delete: () => { throw bad; } },
    refusing: { all: async () => { throw bad; }, put: async () => { throw bad; }, delete: async () => { throw bad; } },
    nonsense: { all: async () => 'not a list', put: async () => {}, delete: async () => {} },
  };
  for (const [how, store] of Object.entries(stores)) {
    keepRooms(store);
    try {
      let f;
      const said = await warnings(async () => {
        f = await read();
        workAll(f);
        await flush();
      });
      assert.ok(said.length <= 1, how + ': ' + said.join(' / '));
      assert.equal(figurePoses(f).poses, BASE.poses, how);
      assert.equal(sumOf(f), BASE.sum, how);
    } finally {
      keepRooms(null);
    }
  }
});

test('rooms kept at another scale or under another version are not read', async () => {
  const store = storeWith(keptFrom());
  keepRooms(store);
  try {
    const f = await read();
    for (const name of names(f)) assert.equal(envelopeOf(f, name, SCALE * 1.25), null, name);
    workAll(f, SCALE * 1.25);
    assert.equal(figurePoses(f).poses, BASE.poses, 'every pose at the other scale worked out');
  } finally {
    keepRooms(null);
  }
  const older = keptFrom().map((record) => ({ ...record, figure: reachKey(base.digest, REACH_VERSION - 1), version: REACH_VERSION - 1 }));
  const newer = keptFrom().map((record) => ({ ...record, figure: reachKey(base.digest, REACH_VERSION + 1), version: REACH_VERSION + 1 }));
  keepRooms(storeWith([...older, ...newer]));
  try {
    const f = await read();
    for (const name of names(f)) assert.equal(envelopeOf(f, name, SCALE), null, name);
    workAll(f);
    assert.equal(figurePoses(f).poses, BASE.poses);
  } finally {
    keepRooms(null);
  }
});

test('an answer that comes after the wait fills only the rooms not finished by then', async () => {
  let answer;
  const late = new Promise((resolve) => { answer = resolve; });
  keepRooms({ all: () => late, put: async () => {}, delete: async () => {} }, { wait: 20 });
  try {
    const f = await read();
    for (const name of names(f)) assert.equal(envelopeOf(f, name, SCALE), null, name);
    while (workOnFigure(f, SCALE, 1000, ['ease'], { only: true }));
    workOnFigure(f, SCALE, 3, ['walk'], { only: true });
    const ease = envelopeOf(f, 'ease', SCALE);
    assert.ok(ease && !envelopeOf(f, 'walk', SCALE));
    const before = figurePoses(f).poses;
    answer(keptFrom());
    await flush();
    assert.equal(envelopeOf(f, 'ease', SCALE), ease, 'the room finished before the answer is kept as it was');
    assert.ok(envelopeOf(f, 'walk', SCALE)?.kept, 'the walk, three poses in, is the kept room');
    for (const name of names(f)) assert.ok(envelopeOf(f, name, SCALE), name);
    assert.equal(figurePoses(f).kept, BASE.clips - 1);
    assert.equal(workOnFigure(f, SCALE, 1000), 0);
    assert.equal(figurePoses(f).poses, before);
    assert.equal(sumOf(f), BASE.sum);
  } finally {
    keepRooms(null);
  }
});

// The pin: the committed figures' rooms at the hall's scale, as a checksum taken at REACH_VERSION.
// A change to how a room is worked out changes it; then raise REACH_VERSION, so rooms kept in a
// browser under the old way are never read again, and write the new checksums here.
const PINNED = { version: 1, standin: 'fcfcddccd74c8dd0', pilot: 'ec663730c01df59e' };
test("the committed figures' rooms are as they were when REACH_VERSION was set", async () => {
  keepRooms(null);
  const sums = {};
  for (const [name, url] of [['standin', STANDIN], ['pilot', PILOT]]) {
    const f = await read(url);
    workAll(f);
    sums[name] = sumOf(f);
  }
  const told = 'the reach of a figure has changed (' + JSON.stringify(sums) + '): raise REACH_VERSION in figure.js and write the new checksums and version in PINNED here';
  assert.equal(REACH_VERSION, PINNED.version, told);
  assert.equal(sums.standin, PINNED.standin, told);
  assert.equal(sums.pilot, PINNED.pilot, told);
});
