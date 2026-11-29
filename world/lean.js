// Whether the hangar is drawn lean: the station's fixed frame drawn as a handful of meshes
// (station.js), and the transmission pass cut to what glass reads (transmission.js). Neither
// changes what is meant to be seen, but the owner saw space turn white on take-off and white flashes
// in the hangar after it was merged (2026-11-29), so it is off until that is found: `?lean=1` turns it on.
const query = globalThis.location?.search ?? '';
export const LEAN = new URLSearchParams(query).get('lean') === '1';
