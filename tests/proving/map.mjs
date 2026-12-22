// The scoreboard's map of a ship: every charted floor seen from above, a grid point to a
// pixel and each area in its own colour, with where the walk went and where the floor probe
// missed laid over it by the page. Floors over one another are drawn the higher over the lower.
import { png } from './png.mjs';

// Colours apart enough to tell twelve rooms by, and repeated for the ships with more.
const HUES = ['#4E79A7', '#F28E2B', '#59A14F', '#B07AA1', '#76B7B2', '#EDC948', '#9C755F', '#FF9DA7', '#86BCB6', '#D37295', '#8CD17D', '#B6992D'];

export function mapOf(laid, marks, track) {
  const nodes = laid.floors.nodes.filter((node) => !node.post).sort((a, b) => a.y - b.y);
  if (!nodes.length) return null;
  let [i0, i1, j0, j1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const node of nodes) [i0, i1, j0, j1] = [Math.min(i0, node.i), Math.max(i1, node.i), Math.min(j0, node.j), Math.max(j1, node.j)];
  const [width, height] = [i1 - i0 + 1, j1 - j0 + 1];
  const areas = laid.plan.areas.map((area, n) => ({ id: area.id, name: area.name ?? area.id, colour: HUES[n % HUES.length] }));
  const rgb = new Map(areas.map((area) => [area.id, [1, 3, 5].map((at) => parseInt(area.colour.slice(at, at + 2), 16))]));
  const pixels = new Uint8Array(width * height * 4);
  for (const node of nodes) {
    // +z is drawn up the page and +x to the left, as the ship is seen from above with its nose up.
    const at = ((j1 - node.j) * width + (i1 - node.i)) * 4;
    const [r, g, b] = rgb.get(node.area) ?? [128, 128, 128];
    pixels.set([r, g, b, 255], at);
  }
  const step = 0.1;
  const place = ([x, z]) => [Number((i1 - x / step + 0.5).toFixed(1)), Number((j1 - z / step + 0.5).toFixed(1))];
  return {
    width, height, png: png(width, height, pixels).toString('base64'), areas,
    track: track.map(place),
    marks: marks.slice(0, 4000).map(([x, z, kind]) => [...place([x, z]), kind]),
    spawns: laid.plan.areas.map((area) => ({ id: area.id, at: place([area.spawn.at[0], area.spawn.at[2]]) })),
  };
}
