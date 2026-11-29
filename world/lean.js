// Whether the hangar is drawn lean: the station's fixed frame drawn as a handful of meshes
// (station.js), the transmission pass cut to what glass reads (transmission.js), and the curved
// glass's own pass drawn from the hall's still meshes gathered, a hull of glass clear in it
// (gather.js, mirror.js). None changes what is seen; `?lean=0` draws it all as before, to compare.
// (The white sky seen after it was first merged, 2026-11-29, was three's sky box not drawing:
// warp.js patchChunks, shaderchunks.test.mjs.)
const query = globalThis.location?.search ?? '';
export const LEAN = new URLSearchParams(query).get('lean') !== '0';
