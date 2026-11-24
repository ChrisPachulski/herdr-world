// The Heron's thruster quads as the pilot sees them (hull.js quadOf): seated at the helm on the berth,
// the view ahead and each quarter-light's top, where a quad stands off its chamfer outside.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "drop=heron:flight" s-heron-quads.mjs <outdir>
//
// Copy beside the rig's common.mjs to run (the rig's README).
import path from 'node:path';
import { rep, until, closePanel } from './common.mjs';

const plan = await import(path.join(process.env.LANE, 'world/ships/heron/plan.js'));
const F = plan.DECKS.flight;

// Where the camera is turned to from the seat, in the room.
const VIEWS = [
  ['seat', [0, F + 0.62, 20]],
  ['quarter-right', [-1.9, F + 2.0, 1.9]],
  ['quarter-left', [1.9, F + 2.0, 1.9]],
];

export default async ({ page, wait, shot, press }) => {
  await page.waitForFunction(() => window.herdrWorld?.voyage?.drive?.()?.zone, null, { timeout: 150000 }).catch(() => {});
  let r = await rep(page);
  if (r.zone !== 'flight') {
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
    await page.click('#enter-go').catch(() => {});
    await page.evaluate(() => window.herdrWorld.voyage.drop('heron', 'flight'));
    r = await until(page, (x) => x.zone === 'flight', 120000);
  }
  console.log('in', r.zone);
  await wait(2500);
  await closePanel(page);
  await press('helm');
  await wait(2200);
  await closePanel(page);
  // A seated head turns only by the keys; the camera is turned to a point just before each frame.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const render = w.renderer.render.bind(w.renderer);
    w.renderer.render = (scene, cam) => {
      if (cam === w.camera && window.quadHold) {
        cam.lookAt(...window.quadHold);
        cam.updateMatrixWorld(true);
      }
      return render(scene, cam);
    };
  });
  const panel = await page.addStyleTag({ content: '#panel, #cockpit { visibility: hidden !important; }' });
  for (const [name, to] of VIEWS) {
    await page.evaluate((at) => (window.quadHold = at), to);
    await wait(900);
    await shot(`quads-${name}`);
  }
  await panel.evaluate((n) => n.remove()).catch(() => {});
  await page.evaluate(() => (window.quadHold = null));
};
