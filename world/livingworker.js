// Reads the living worlds' pictures (living.js) away from the page, which would stop for each one:
// fetched, decoded, brought to size and cut into strips here, then handed over. Asked with
// { id, urls, wide, high, strip }: `strip` pixels wide each, or 0 for the plain bytes of them all.
const PLAIN = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
let last = Promise.resolve();                        // one at a time, so a few big pictures never crowd the memory

async function read({ id, urls, wide, high, strip }) {
  try {
    const strips = [];
    const bytes = strip ? null : new Uint8Array(wide * high * 4 * urls.length);
    for (const [i, url] of urls.entries()) {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(`${url} did not come (${answer.status})`);
      const picture = await createImageBitmap(await answer.blob(), { ...PLAIN, resizeWidth: wide, resizeHeight: high, resizeQuality: 'high' });
      if (strip) for (let x = 0; x < wide; x += strip) strips.push({ x: i * wide + x, picture: await createImageBitmap(picture, x, 0, Math.min(strip, wide - x), high, PLAIN) });
      else {
        const g = new OffscreenCanvas(wide, high).getContext('2d', { willReadFrequently: true });
        g.drawImage(picture, 0, 0);
        bytes.set(g.getImageData(0, 0, wide, high).data, i * wide * high * 4);
      }
      picture.close();
    }
    self.postMessage({ id, strips, bytes }, strip ? strips.map(({ picture }) => picture) : [bytes.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
}
self.onmessage = ({ data }) => { last = last.then(() => read(data)); };
