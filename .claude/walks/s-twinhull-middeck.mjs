// The Twinhull's middeck shot from the places of its reference frames (refs/twinhull/board.md):
// the locker wall square on with the avionics boxes beside it (frame 36), the galley corner and the
// inboard wall's rails, extinguisher and rack (frame 37), the airlock hatch straight on, then worked
// open onto the chamber and the side hatch (frame 24); and the room end to end both ways, and from
// the bay through the door. The airlock is worked by pointing at it, as the owner works it.
//
//   BERTH=twinhull PORT=<port> UNCAP=1 node run.mjs "" s-twinhull-middeck.mjs <outdir>
//
// ONLY=<name,name,...> shoots only those views. FPS=1 measures the frame rate at the end views.
// BARE=1 hides every overlay, for pairs with the reference frames.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { until, fps } from './common.mjs';

const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/twinhull/plan.js')).href);
const { MAIN, CEIL, LAYOUT } = P;
const A = LAYOUT.airlock.at;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

// Each view: where the feet stand, what the eye looks at.
const VIEWS = [
  { name: 'md-36-lockers', at: [-3.95, MAIN, 2.4], look: [-5.07, MAIN + 1.2, 2.9] },
  { name: 'md-36-wall', at: [-3.4, MAIN, 1.1], look: [-5.07, MAIN + 1.0, 1.4] },
  { name: 'md-37-galley', at: [-3.4, MAIN, -3.4], look: [-4.3, MAIN + 1.15, -6.4] },
  { name: 'md-37-inboard', at: [-4.55, MAIN, -0.4], look: [-2.55, MAIN + 1.1, 0.4] },
  { name: 'md-24-hatch', at: [A[0], MAIN, 3.2], look: [A[0], A[1], A[2]] },
  { name: 'md-aft', at: [-3.8, MAIN, 3.9], look: [-3.8, MAIN + 1.1, -6.4], fps: 'Twinhull: middeck, looking aft from the airlock' },
  { name: 'md-fore', at: [-3.3, MAIN, -5.7], look: [-3.9, MAIN + 1.2, 4.4], fps: 'Twinhull: middeck, looking forward from the galley' },
  { name: 'md-inboard', at: [-4.6, MAIN, -4.2], look: [-2.55, MAIN + 1.0, -4.2], fps: 'Twinhull: middeck, the inboard wall square on (no port in view)' },
  { name: 'md-lamp', at: [-3.3, MAIN, 0.4], look: [-3.8, CEIL, 1.8] },
];

export default async ({ page, wait, shot, stand, look, point, press, where }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('twinhull', 'middeck')));
  const inside = await until(page, (r) => r.where === 'room', 150000);
  console.log('inside', JSON.stringify(inside));
  await wait(2500);
  if (process.env.BARE === '1') {
    await page.evaluate(() => {
      const view = document.getElementById('view');
      for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
    });
  }
  const take = async (view) => {
    if (ONLY && !ONLY.has(view.name)) return;
    await stand(view.at, 0);
    await wait(400);
    await look(view.look);
    await wait(1200);
    await shot(view.name);
    if (view.fps && process.env.FPS === '1') await fps(page, view.fps);
  };
  for (const view of VIEWS) await take(view);
  // The airlock worked open by pointing at it, from in front of it.
  if (!ONLY || ONLY.has('md-24-open')) {
    await stand([A[0], MAIN, 3.2], 0);
    await wait(400);
    await look([A[0], A[1], A[2]]);
    await wait(800);
    const aimed = await point('twinhull-airlock');
    console.log('pointing at the airlock:', aimed?.pointing ?? null);
    await page.mouse.down();
    await page.mouse.up();
    await wait(2600);
    const swung = () => page.evaluate(() => (window.herdrWorld.voyage.scene() ?? window.herdrWorld.scene).getObjectByName('twinhull-airlock')?.children[0].rotation.y ?? null);
    let angle = await swung();
    console.log('after the click, the hatch stands at', angle);
    if (!(angle > 1)) {
      console.log('FAILED: the click did not open it; working it by its id');
      await press('middeck-airlock');
      await wait(2600);
      angle = await swung();
      console.log('pressed, the hatch stands at', angle);
    }
    await shot('md-24-open');
    await stand([-3.4, MAIN, 3.75], 0);
    await wait(400);
    await look([-4.9, A[1], 5.1]);
    await wait(1200);
    await shot('md-24-open-side');
  }
  // From the bay, in through the door: the port opposite.
  if (!ONLY || ONLY.has('md-door')) {
    await stand([-1.4, MAIN, LAYOUT.doors.z], 0);
    await wait(400);
    await look([-5.05, MAIN + 1.1, LAYOUT.doors.z]);
    await wait(1200);
    await shot('md-door');
  }
  console.log('final', JSON.stringify(await where()));
};
