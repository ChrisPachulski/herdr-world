// How much the page draws: one of four levels, low, medium, high and ultra, chosen on the page
// and kept by the bridge for this machine (graphics.json in its keep folder). The bridge writes
// the kept level into the page's meta tag; `?graphics=<level>` overrides it for one visit, to
// compare. Each level is a row of SETTINGS, read where the renderer is made (main.js). Ultra is
// the picture as it was drawn before there were levels.
export const LEVELS = ['low', 'medium', 'high', 'ultra'];
export const DEFAULT = 'medium';

// The level for this visit: the query's, else the kept one, else medium. A word that is not one
// of the four counts as none.
export function levelFrom(saved, search) {
  const asked = new URLSearchParams(search ?? '').get('graphics');
  if (LEVELS.includes(asked)) return asked;
  if (LEVELS.includes(saved)) return saved;
  return DEFAULT;
}

// What each level draws. Every row has the same keys:
// antialias: whether edges are smoothed as the renderer is made;
// pixelRatio: the most device pixels drawn per CSS pixel;
// shadows: whether the hangar casts shadows;
// glow: whether the hangar is drawn with its glow (`?glow=0` still turns it off);
// mirror: whether the curved glass reflects the hall (mirror.js, warp.js). Off, three's shared
//   shader chunks are never patched, so every program is far cheaper to compile, and the glass is
//   drawn as plain dark glass that shines with the hangar's light. Turning it on takes a reload;
// transmission: whether a glass hull (the Invisible Jet's) shows what is behind it through
//   three's transmission pass; off, the hull is drawn as solid glossy glass and the pass is skipped;
// views: whether a ship's rooms the owner stands facing are built and compiled before boarding
//   (hangar.js readyFaced) from anywhere in the hall; off, only from beside the ship, and not where
//   its rooms take seconds to build (interior.slow): those wait until it is boarded, with a pause
//   then. The sky and the cabin's windows (voyage.prerender) are drawn at every level: a flight
//   cannot go on without them;
// crew: whether the crew roams the hall: the droids, and the pilots by their ships (people/pilots.js).
//   Scenery only: nothing is chosen or seen through it.
// The podium's projection of the ship on show is drawn at every level: it is how a ship is seen
// and chosen there, so it is not a setting.
export const SETTINGS = Object.freeze({
  low: Object.freeze({ antialias: false, pixelRatio: 1, shadows: false, glow: false, mirror: false, transmission: false, views: false, crew: false }),
  medium: Object.freeze({ antialias: false, pixelRatio: 1, shadows: true, glow: false, mirror: false, transmission: false, views: false, crew: true }),
  high: Object.freeze({ antialias: true, pixelRatio: 1.5, shadows: true, glow: true, mirror: false, transmission: true, views: true, crew: true }),
  ultra: Object.freeze({ antialias: true, pixelRatio: 2, shadows: true, glow: true, mirror: true, transmission: true, views: true, crew: true }),
});

// In Node, for the tests and the bridge, there is no page: no meta tag and no query.
const saved = globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content;
export const LEVEL = levelFrom(saved, globalThis.location?.search ?? '');
export const GRAPHICS = SETTINGS[LEVEL];

// Keep a level for this machine. Resolves with the level the bridge kept; rejects with the
// bridge's reason when it refuses, or when it does not answer.
export async function choose(level, token) {
  const response = await fetch('/api/graphics', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-herdr-world': token },
    body: JSON.stringify({ level }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The bridge refused the level (${response.status}).`);
  return data.level;
}

// While reading, keep the simulation at the same rate as a resting deck. Only
// the picture behind the window slows down. Carry fractional frame times over
// on high-refresh screens, but never make up for a pause or a hidden tab.
export function createCadence() {
  let rate = 0;
  let tickAt = 0;
  let drawAt = 0;
  return (now, { hidden, active, panel }) => {
    const next = hidden ? 0 : active ? Infinity : panel ? 8 : 30;
    if (next !== rate) {
      rate = next;
      tickAt = drawAt = now;
    }
    if (!rate) return null;
    if (active) return { draw: true };
    if (now + 0.5 < tickAt) return null;
    const advance = (at, step) => (at + step <= now + 0.5 ? now : at) + step;
    tickAt = advance(tickAt, 1000 / 30);
    const draw = now + 0.5 >= drawAt;
    if (draw) drawAt = advance(drawAt, 1000 / rate);
    return { draw };
  };
}
