// Rooms' shade is worked out here, off the page's thread, so it slows no frame (shade.js asks, a
// room at a time; shadecells.js does the work). What is asked and what is answered change hands
// without a copy.
import { cells } from './shadecells.js';

self.onmessage = ({ data: { id, ...asked } }) => {
  try {
    const steps = cells(asked);
    let step = steps.next();
    while (!step.done) step = steps.next();
    self.postMessage({ id, ...step.value }, [step.value.data.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error?.stack ?? error) });
  }
};
