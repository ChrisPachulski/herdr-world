// gzip copies of the bridge's large static files, kept in memory.
//
// A response never waits for compression: the first answer for a file after the bridge starts
// is the raw file, and the file is then queued to be packed in the background, one at a time.
// Once its gzip copy is ready, later answers for the same file and etag send that copy. Nothing
// is kept on disk and nothing is packed at start. A copy is kept only when it is smaller than
// the file, and the copies together never pass `most` bytes: the one stored longest ago goes first.
import path from 'node:path';
import zlib from 'node:zlib';

export const PACKABLE = new Set(['.js', '.mjs', '.css', '.json', '.glb', '.svg']);

// True when the accept-encoding header lists gzip with a q that is not 0. `*` does not count.
export function acceptsGzip(header) {
  if (typeof header !== 'string') return false;
  return header.split(',').some((part) => {
    const [name, ...params] = part.split(';').map((piece) => piece.trim());
    if (name.toLowerCase() !== 'gzip') return false;
    const q = params.find((param) => /^q\s*=/i.test(param));
    if (!q) return true;
    const value = Number(q.slice(q.indexOf('=') + 1).trim());
    return Number.isFinite(value) && value > 0;
  });
}

export function createPacked({ most = 128 * 1024 * 1024, least = 1024, level = 6 } = {}) {
  const stored = new Map();                 // file -> { etag, bytes }, oldest first
  const queued = new Map();                 // file + etag -> data, waiting to be packed
  let total = 0;
  let running = false;
  let waiters = [];

  const keyOf = (file, etag) => file + '\0' + etag;

  function drop(file) {
    const entry = stored.get(file);
    if (!entry) return;
    total -= entry.bytes.length;
    stored.delete(file);
  }

  function keep(file, etag, bytes) {
    drop(file);
    if (bytes.length > most) return;
    while (total + bytes.length > most && stored.size) drop(stored.keys().next().value);
    stored.set(file, { etag, bytes });
    total += bytes.length;
  }

  function compress(data) {
    return new Promise((resolve) => {
      try {
        zlib.gzip(data, { level }, (error, result) => resolve(error ? null : result));
      } catch {
        resolve(null);
      }
    });
  }

  async function run() {
    if (running) return;
    running = true;
    try {
      while (queued.size) {
        const [key, job] = queued.entries().next().value;
        const result = await compress(job.data);
        queued.delete(key);
        if (result && result.length < job.data.length) keep(job.file, job.etag, result);
      }
    } catch {
      // A failure stores nothing; the file is simply served raw.
    } finally {
      running = false;
      queued.clear();
      const done = waiters;
      waiters = [];
      for (const resolve of done) resolve();
    }
  }

  return {
    take(file, etag) {
      const entry = stored.get(file);
      if (!entry) return null;
      if (entry.etag !== etag) {
        drop(file);
        return null;
      }
      return entry.bytes;
    },
    pack(file, etag, data) {
      try {
        if (stored.get(file)?.etag === etag) return;
        const key = keyOf(file, etag);
        if (queued.has(key)) return;
        queued.set(key, { file, etag, data });
        run();
      } catch {
        // Never throws to the caller.
      }
    },
    idle() {
      if (!running && !queued.size) return Promise.resolve();
      return new Promise((resolve) => waiters.push(resolve));
    },
    wants(req, file, size) {
      return PACKABLE.has(path.extname(file).toLowerCase()) && size >= least && acceptsGzip(req?.headers?.['accept-encoding']);
    },
  };
}
