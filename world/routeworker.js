// Ships' ways through the hangar are laid here, off the page's thread, so a take-off never stalls
// a frame (routes.js asks, one at a time; airway.js does the work).
const loading = import('./airway.js');

self.onmessage = async ({ data: { plan, ask } }) => {
  try {
    const { wayFor, askOf, wayData } = await loading;
    self.postMessage({ way: wayData(wayFor(plan, askOf(ask))) });
  } catch (error) {
    self.postMessage({ error: String(error?.stack ?? error) });
  }
};
