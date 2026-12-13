// The pilots' figures' rooms (figure.js workOnFigure) kept between visits. A room depends only on
// the figure's file, the scale it is shown at and the code that works it out, so once worked out it
// is kept in the browser's IndexedDB (DATABASE) and read again with the figure the next time the
// page loads, and the pilots come out without posing their figures again.
//
// A room is kept under its figure's key (figure.js reachKey: the code's REACH_VERSION, three's
// REVISION, a digest of the figure file's bytes and the constants a room is worked out with), its
// scale and its clip's name. figure.js asks for a figure's rooms as the figure is read, checks what
// comes back (soundRoom here, and the figure posed in the middle of each clip there) and puts the
// rooms that pass on the figure as finished; it keeps each room it finishes. The store is any object
// with all(figure), put(record) and delete(figure), each giving a promise: openRooms gives the one
// over IndexedDB, a test one over a Map.

export const DATABASE = 'herdr-world-reach';         // the database's name, as the browser's storage lists it
export const WAIT = 300;                            // milliseconds a figure's reading waits for its kept rooms, at the most
const ROOMS = 'rooms';

// A digest of a figure file's bytes (an ArrayBuffer or a view of one): SHA-256 where the page has
// crypto.subtle, else (a page served over plain http from another host) a plain hash of its own.
// The two never give the same string, so a room kept under one is never read under the other.
export async function digestOf(bytes, subtle = globalThis.crypto?.subtle) {
  const view = ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes);
  if (subtle) {
    try {
      const hash = new Uint8Array(await subtle.digest('SHA-256', view));
      return 'sha256:' + [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // a subtle that refuses falls to the plain hash
    }
  }
  return 'plain:' + plainDigest(view);
}

// Two 32-bit hashes of the bytes (FNV-1a and a multiply-and-shift of its own) and their count.
export function plainDigest(view) {
  let a = 0x811c9dc5;
  let b = 0x9747b28c ^ view.length;
  for (let i = 0; i < view.length; i += 1) {
    const c = view[i];
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b ^ c, 0x5bd1e995);
    b ^= b >>> 15;
  }
  const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b) + '-' + view.length.toString(16);
}

// A kept room as a room, or null when it is not sound: both arrays of the right length, every value
// finite and not negative, each slab's reach the most of its sectors and most the most of the
// reach. The arrays are copied into Float32Arrays, as a worked out room holds them.
export function soundRoom(record, slabs, bins) {
  if (!record || record.reach?.length !== slabs || record.sectors?.length !== slabs * bins) return null;
  const reach = Float32Array.from(record.reach);
  const sectors = Float32Array.from(record.sectors);
  for (const value of reach) if (!(Number.isFinite(value) && value >= 0)) return null;
  for (const value of sectors) if (!(Number.isFinite(value) && value >= 0)) return null;
  for (let slab = 0; slab < slabs; slab += 1) {
    let most = 0;
    for (let bin = 0; bin < bins; bin += 1) most = Math.max(most, sectors[slab * bins + bin]);
    if (most !== reach[slab]) return null;
  }
  if (typeof record.most !== 'number' || record.most !== Math.max(...reach)) return null;
  return { reach, sectors, most: record.most };
}

// A checksum of rooms (each { reach, sectors, most }, in a steady order), their values rounded to
// 1e-4 m: two sets of rooms that agree to a tenth of a millimetre give the same string.
export function checksumOf(rooms) {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  const add = (value) => {
    const n = Math.round(value * 1e4);
    a = Math.imul(a ^ (n & 0xffff), 16777619);
    a = Math.imul(a ^ (n >>> 16), 16777619);
    b = Math.imul(b ^ n, 0x5bd1e995);
    b ^= b >>> 15;
  };
  for (const room of rooms) {
    if (!room) {
      add(-1);
      continue;
    }
    room.reach.forEach(add);
    room.sectors.forEach(add);
    add(room.most);
  }
  const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b);
}

// The store over the browser's IndexedDB, or null where it has none (node). Rooms of a version
// older than version are deleted as the database is opened. Each call opens the database once,
// at its first use; a database that will not open answers every call with an error, which figure.js
// takes for nothing kept.
export function openRooms(version, idb = globalThis.indexedDB, name = DATABASE) {
  if (!idb) return null;
  let opened = null;
  const open = () => (opened ??= new Promise((resolve, reject) => {
    const request = idb.open(name, 1);
    request.onupgradeneeded = () => {
      const rooms = request.result.createObjectStore(ROOMS, { keyPath: 'id' });
      rooms.createIndex('figure', 'figure');
      rooms.createIndex('version', 'version');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      // The rooms of older versions, by their index: nothing is read when there are none.
      const tx = db.transaction(ROOMS, 'readwrite');
      const old = tx.objectStore(ROOMS).index('version').openKeyCursor(IDBKeyRange.upperBound(version, true));
      old.onsuccess = () => {
        const cursor = old.result;
        if (!cursor) return;
        cursor.source.objectStore.delete(cursor.primaryKey);
        cursor.continue();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('the database ' + name + ' is blocked by another page'));
  }));
  const done = (request, tx) => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('aborted'));
  });
  return {
    async all(figure) {
      const tx = (await open()).transaction(ROOMS, 'readonly');
      return done(tx.objectStore(ROOMS).index('figure').getAll(figure), tx);
    },
    async put(record) {
      const tx = (await open()).transaction(ROOMS, 'readwrite');
      tx.objectStore(ROOMS).put({ ...record, id: record.figure + '|' + record.scale + '|' + record.clip });
      return done(null, tx);
    },
    async delete(figure) {
      const tx = (await open()).transaction(ROOMS, 'readwrite');
      const rooms = tx.objectStore(ROOMS);
      const keys = rooms.index('figure').openKeyCursor(IDBKeyRange.only(figure));
      keys.onsuccess = () => {
        const cursor = keys.result;
        if (!cursor) return;
        rooms.delete(cursor.primaryKey);
        cursor.continue();
      };
      return done(null, tx);
    },
  };
}
