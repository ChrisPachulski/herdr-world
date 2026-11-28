// The ways ships fly through the hangar (airway.js), kept for the layout each was laid in. Where
// the page can have a worker they are laid on it (routeworker.js), so asking never stalls a frame;
// elsewhere (the tests) at once.
import { wayFor, askData, wayOf } from './airway.js';

export function createRoutes() {
  let worker = null;
  const kept = new Map();                           // `key` -> way
  const asked = new Map();                          // message id -> key, while it is being laid
  let next = 0;
  try {
    worker = new Worker(new URL('./routeworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const key = asked.get(data.id);
      asked.delete(data.id);
      if (data.error) console.error(`FAILED: laying a way off the page's thread: ${data.error}`);
      else kept.set(key, wayOf(data.way));
    };
    worker.onerror = () => {
      worker = null;
      asked.clear();
    };
  } catch {
    worker = null;
  }
  const waiting = (key) => [...asked.values()].includes(key);

  return {
    // The way kept for `key`, or null.
    get(key) {
      return kept.get(key) ?? null;
    },
    // Have the way for `ask` (wayFor's question) in `plan` laid and kept for `key`.
    ask(key, plan, ask) {
      if (kept.has(key) || waiting(key)) return;
      if (!worker) {
        kept.set(key, wayFor(plan, ask));
        return;
      }
      const id = next;
      next += 1;
      asked.set(id, key);
      try {
        worker.postMessage({ id, plan, ask: askData(ask) });
      } catch (error) {
        // A plan that cannot be sent is laid here instead.
        console.error(`FAILED: sending a way to be laid off the page's thread: ${error}`);
        asked.delete(id);
        kept.set(key, wayFor(plan, ask));
      }
    },
    // The way for `key`, laid here and now if it is not kept.
    now(key, plan, ask) {
      if (!kept.has(key)) kept.set(key, wayFor(plan, ask));
      return kept.get(key);
    },
    // Forget every way not laid in the layout `stamp` names.
    keepOnly(stamp) {
      for (const key of kept.keys()) if (!key.startsWith(`${stamp}:`)) kept.delete(key);
    },
  };
}
