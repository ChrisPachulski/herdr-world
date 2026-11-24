// Matched shots of the Lancer's berth (berth.js): each berth frame of the reference board
// (refs/lancer/board.md) beside our shot from its camera place, plus two views of our own (the
// berth from above, the cart close). The hull stands docked on a page-local berth (w-lancer.mjs).
//
//   PORT=<port> UNCAP=1 BERTH=lancer node run.mjs "" p-berth.mjs <ours dir>
//
// ONLY=<n,...> shoots only those. Pairs go to PAIRS (default ../pairs-berth beside this rig).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { docked } from './w-lancer.mjs';
import { kit, frame, pair } from './pairkit.mjs';

const SHIP = 'lancer';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs-berth');

// Each view: n (a board frame, or a name of our own), eye, look, fov, aspect for our own views.
const VIEWS = [
  { n: '10', eye: [-13, 1.9, 13], look: [0, 1.6, 0.5], fov: 36, note: 'starboard front: blanks, pitot cover, cart, extinguisher, chocks' },
  { n: '11', eye: [-2.6, 0.55, 9.5], look: [0, 2.2, 3], fov: 64, note: 'under the nose: blanks, nose chocks, lead-in line, stop bar' },
  { n: '13', eye: [-4.0, 0.7, -1.5], look: [-1.8, 0.9, -4.0], fov: 70, note: 'the tool drum by the starboard main leg' },
  { n: '37', eye: [-4.8, 1.3, 2.6], look: [-2.3, 1.4, 4.3], fov: 72, note: 'starboard intake blank, receptacle and cable, the power cart beyond' },
  { n: '39', eye: [12, 1.5, 12], look: [0, 1.5, 0], fov: 45, note: 'the lead-in line, stop bar and stand-off box' },
  { n: 'top', eye: [0.01, 30, 0.5], look: [0, 0, 0.5], fov: 48, aspect: 1, note: 'the berth from above' },
  { n: 'cart', eye: [-0.6, 1.7, 9.6], look: [-3.3, 0.7, 6.8], fov: 50, aspect: 1.5, note: 'the cart, its panel and cable' },
  { n: 'nose', eye: [-1.6, 1.9, 10.6], look: [0, 1.9, 9.1], fov: 45, aspect: 1.5, note: 'the pitot cover and its tag' },
  { n: 'blank', eye: [-2.4, 1.5, 4.2], look: [-1.2, 1.7, 1.3], fov: 50, aspect: 1.5, note: 'the starboard blank and its streamer' },
  { n: 'plug', eye: [-2.2, 1.2, 5.2], look: [-0.7, 1.3, 3.7], fov: 50, aspect: 1.5, note: 'the receptacle and its plug' },
  { n: 'fire', eye: [-3.6, 1.5, 8.6], look: [-5.3, 0.8, 5.5], fov: 50, aspect: 1.5, note: 'the extinguisher on its stand' },
];

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours-berth'));
  const k = kit(page, { ship: SHIP });
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('held', await k.hold());
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    const ref = /^\d+$/.test(view.n) ? frame(REFS, view.n) : null;
    await k.size(ref ? ref.aspect : view.aspect);
    console.log(view.n, 'hid', await k.clear(view));
    await k.pin({ ...view, frame: 'hull' });
    await wait(1300);
    const file = await k.snap(path.join(dir, `${view.n}.png`));
    console.log('shot', file);
    if (ref) console.log('pair', pair(view.n, file, { refs: REFS, out: PAIRS, right: `ours ${view.n}: ${view.note}` }));
  }
  await k.pin(null);
  await k.restore();
};
