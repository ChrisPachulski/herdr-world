// The podium's projection traces ships here, off the page's thread, so picking a ship never
// stalls a frame (hologram.js asks; holotrace.js does the work). A ship's hull lettering is
// drawn on a canvas, which a worker has no document to make; a canvas that draws nothing
// stands in, as in world/ships/sizes.mjs, since only the shapes are wanted.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
let loading;

self.onmessage = async ({ data: { id } }) => {
  try {
    loading ??= Promise.all([import('./holotrace.js'), import('./ships/index.js')]);
    const [{ traceShip }, { loadShip }] = await loading;
    await loadShip(id);
    const out = traceShip(id);
    self.postMessage(out, [out.faces.buffer, out.normals.buffer, out.lines.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
};
