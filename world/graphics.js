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
// glow: whether the hangar is drawn with its glow (`?glow=0` still turns it off).
export const SETTINGS = Object.freeze({
  low: Object.freeze({ antialias: false, pixelRatio: 0.75, shadows: false, glow: false }),
  medium: Object.freeze({ antialias: true, pixelRatio: 1, shadows: true, glow: false }),
  high: Object.freeze({ antialias: true, pixelRatio: 1.5, shadows: true, glow: true }),
  ultra: Object.freeze({ antialias: true, pixelRatio: 2, shadows: true, glow: true }),
});

// In Node, for the tests and the bridge, there is no page: no meta tag and no query.
const saved = globalThis.document?.querySelector('meta[name="herdr-world-graphics"]')?.content;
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
