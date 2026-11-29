// The ways ships fly through the hangar (airway.js), kept for the layout each was laid in. Where
// the page can have a worker they are laid on it (routeworker.js), one at a time, the most
// wanted first, so asking never stalls a frame; elsewhere (the tests) at once.
import { wayFor, askData, wayOf } from './airway.js';

// How much a way is wanted: for a ship taking off now, for one away that will want its way home,
// for one on its berth that may take off.
export const NOW = 0;
export const SOON = 1;
export const LATER = 2;

export function createRoutes() {
  let worker = null;
  const kept = new Map();                           // `key` -> way
  const queue = [];                                 // asks not yet sent, the most wanted first: { key, plan, ask, want }
  let laying = null;                                // the key the worker is laying now
  let stamp = null;                                 // the layout the kept ways are for
  try {
    worker = new Worker(new URL('./routeworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.error) console.error(`FAILED: laying a way off the page's thread: ${data.error}`);
      else if (laying && (stamp === null || laying.startsWith(`${stamp}:`))) kept.set(laying, wayOf(data.way));
      laying = null;
      send();
    };
    worker.onerror = () => {
      worker = null;
      laying = null;
      queue.length = 0;
    };
  } catch {
    worker = null;
  }
  // The next ask to the worker, if it is free.
  function send() {
    if (!worker || laying !== null || !queue.length) return;
    const { key, plan, ask, want } = queue.shift();
    laying = key;
    try {
      worker.postMessage({ plan, ask: askData(ask) });
    } catch (error) {
      // A plan that cannot be sent is laid here instead, if it is wanted before long.
      console.error(`FAILED: sending a way to be laid off the page's thread: ${error}`);
      laying = null;
      if (want < LATER) kept.set(key, wayFor(plan, ask));
      send();
    }
  }

  return {
    // The way kept for `key`, or null.
    get(key) {
      return kept.get(key) ?? null;
    },
    // Whether the way for `key` is kept, or being laid, or waiting to be.
    known(key) {
      return kept.has(key) || laying === key || queue.some((entry) => entry.key === key);
    },
    // Have the way for `ask` (wayFor's question) in `plan` laid and kept for `key`, as much as
    // it is `want`ed. With no worker, at once; or, wanted only LATER, not at all.
    ask(key, plan, ask, want = NOW) {
      if (kept.has(key) || laying === key) return;
      const queued = queue.find((entry) => entry.key === key);
      if (queued) {
        if (want < queued.want) {
          queued.want = want;
          queue.sort((a, b) => a.want - b.want);
        }
        return;
      }
      if (!worker) {
        if (want < LATER) kept.set(key, wayFor(plan, ask));
        return;
      }
      queue.push({ key, plan, ask, want });
      queue.sort((a, b) => a.want - b.want);
      send();
    },
    // The way for `key`, laid here and now if it is not kept.
    now(key, plan, ask) {
      if (!kept.has(key)) {
        const queued = queue.findIndex((entry) => entry.key === key);
        if (queued >= 0) queue.splice(queued, 1);
        kept.set(key, wayFor(plan, ask));
      }
      return kept.get(key);
    },
    // Forget every way not laid in the layout `next` names, and every ask for another.
    keepOnly(next) {
      stamp = next;
      for (const key of kept.keys()) if (!key.startsWith(`${next}:`)) kept.delete(key);
      for (let i = queue.length - 1; i >= 0; i -= 1) if (!queue[i].key.startsWith(`${next}:`)) queue.splice(i, 1);
    },
  };
}
