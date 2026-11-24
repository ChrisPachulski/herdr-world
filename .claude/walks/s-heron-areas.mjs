// One wide view per area of the Heron's rooms, from just inside the way in toward the far side, into
// ../shots. BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" s-heron-areas.mjs <outdir>
import path from 'node:path';
import { board, closePanel } from './common.mjs';

const plan = await import(path.join(process.env.LANE, 'world/ships/heron/plan.js'));
const { DECKS } = plan;
const VIEWS = [
  ['lift', [-5.8, DECKS.cage, 0], [-4.4, 1.2, 0.6]],
  ['airlock', [-1.5, DECKS.mid, 0], [-1.0, DECKS.mid + 1.5, 0]],
  ['mid', [0.1, DECKS.mid, 0.3], [0.2, DECKS.mid + 1.3, -1.7]],
  ['bay', [0.3, DECKS.bay, -0.1], [-0.5, DECKS.bay + 1.0, 1.0]],
  ['flight', [-0.75, DECKS.flight, -0.75], [0, DECKS.flight + 1.5, 2.0]],
];
export default async ({ page, wait, shot, stand, look }) => {
  await board(page, wait, 'heron');
  for (const [area, at, to] of VIEWS) {
    await page.evaluate(([a]) => window.herdrWorld.voyage.goTo(a, null), [area]);
    await wait(1500);
    await stand(at);
    await look(to);
    await closePanel(page);
    await wait(1200);
    await shot(`wide-${area}`);
  }
};
