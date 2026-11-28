// Ships' ways through the hangar are laid here, off the page's thread, so a take-off never stalls
// a frame (routes.js asks; airway.js does the work).
const loading = import('./airway.js');

self.onmessage = async ({ data: { id, plan, ask } }) => {
  try {
    const { wayFor, askOf, wayData } = await loading;
    self.postMessage({ id, way: wayData(wayFor(plan, askOf(ask))) });
  } catch (error) {
    self.postMessage({ id, error: String(error?.stack ?? error) });
  }
};
