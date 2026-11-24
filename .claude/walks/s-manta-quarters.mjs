// The Manta's companion, quarters and airlock, shot from where the reference frames' cameras stand
// (refs/manta/board.md: 37 the middeck's lockers and lining, 38 its locker wall and galley, 39 the
// airlock hatch, 40 the sleeper cab's bunk), and from the companion's foot and head; then every
// control of these rooms worked and shot again, and the frame rate read once in the quarters.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" s-manta-quarters.mjs <outdir>
//
// ONLY=<name,name,...> shoots only those views. Points are in the Manta's own coordinates (+z the
// nose, +x the port side), read from world/ships/manta/plan.js in the lane.
import path from 'node:path';
import { until, fps, closePanel } from './common.mjs';

const P = await import(path.join(process.env.LANE, 'world/ships/manta/plan.js'));
const { DECK, WELL, AIRLOCK } = P;

// Where the feet stand, and the point looked at, for each view.
const VIEWS = [
  { name: 'q-37-lockers', at: [-0.35, DECK, 1.3], look: [0.95, 2.95, 0.35] },
  { name: 'q-38-galley', at: [-0.15, DECK, 0.35], look: [0.95, 2.3, -0.35] },
  { name: 'q-40-bunk', at: [0.45, DECK, -0.55], look: [-0.9, 1.7, 0.55] },
  { name: 'q-39-inner', at: [0.1, DECK, 1.0], look: [0, 1.95, AIRLOCK.z[1]] },
  { name: 'a-39-outer', at: [-0.55, DECK, -1.35], look: [0.72, 2.0, -1.3] },
  { name: 'a-aft', at: [0, DECK, -0.98], look: [0, 1.9, AIRLOCK.z[0] - 1] },
  { name: 'a-starboard', at: [0.55, DECK, -1.35], look: [-0.78, 2.25, -1.35] },
  { name: 'c-foot', at: [0, DECK, 1.1], look: [0, 3.7, 2.7] },
  { name: 'c-head', at: [0, WELL, 3.45], look: [0, 1.2, 0.9] },
];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait, shot, stand, look, press, point, where }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'manta'), null, { timeout: 90000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('manta', 'quarters')));
  await until(page, (r) => r.mode === 'seated' || r.mode === 'aboard', 90000).catch(() => null);
  await wait(2500);
  await closePanel(page);
  console.log('where', JSON.stringify(await where()));
  const view = async (v, suffix = '') => {
    console.log('stand', v.name, await stand(v.at, 0));
    await look(v.look);
    await wait(1100);
    await shot(`${v.name}${suffix}`);
  };
  for (const v of VIEWS) if (!ONLY || ONLY.has(v.name)) await view(v);
  if (ONLY && !ONLY.has('controls')) return;
  // Every control, worked from where the owner would stand, pointed at first where it can be.
  const by = Object.fromEntries(VIEWS.map((v) => [v.name, v]));
  const work = async (id, part, from, seconds = 1.4) => {
    await stand(from.at, 0);
    await look(from.look);
    await wait(500);
    const aimed = part ? await point(part) : null;
    console.log('point', id, JSON.stringify(aimed?.pointing ?? null));
    console.log('press', id, await press(id));
    await wait(seconds * 1000);
  };
  await work('quarters-curtain', 'quarters-curtain', by['q-40-bunk']);
  await work('quarters-lamp', 'quarters-lamp', by['q-40-bunk']);
  await shot('q-40-bunk-drawn-dark');
  await work('quarters-curtain', 'quarters-curtain', by['q-40-bunk']);
  await work('quarters-lamp', 'quarters-lamp', by['q-40-bunk']);
  await work('quarters-locker', 'quarters-locker', by['q-38-galley']);
  await work('quarters-table', 'quarters-table', by['q-38-galley']);
  await work('quarters-oven', 'quarters-oven', by['q-38-galley']);
  await shot('q-38-galley-worked');
  await work('quarters-water', 'quarters-water', { at: [0.3, DECK, -0.62], look: [1.04, 2.0, -0.63] }, 0.9);
  await shot('q-water-filling');
  await wait(1500);
  await work('airlock-gauge', 'airlock-gauge', { at: [-0.3, DECK, -1.45], look: [-0.665, 2.4, AIRLOCK.z[1]] }, 0.4);
  await shot('a-panel');
  await work('airlock-wheel', 'airlock-wheel', by['a-39-outer'], 0.7);
  await shot('a-wheel-turning');
  await work('quarters-bunk', 'quarters-bunk', by['q-40-bunk'], 1.8);
  console.log('sat', JSON.stringify(await where()));
  await shot('q-bunk-seated');
  await page.keyboard.press('Escape');
  await wait(800);
  await stand([0.2, DECK, 0.6], Math.PI);
  await look([0.2, 2.3, -2]);
  await wait(1200);
  await fps(page, 'Manta: in the quarters, looking aft through the airlock');
};
