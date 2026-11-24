// The frame rate in the Bebop's pathway against the Falcon's ring corridor, in one page: both
// berthed, each dropped into in turn, 5 s of frames standing in each.
//
//   PORT=<port> UNCAP=1 node run.mjs "" <this file> <outdir>
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const RIG = path.join(os.homedir(), 'herdr-ships', 'bebop', 'rig');

export default async ({ page, wait, stand, look }) => {
  const { until, closePanel, fps, polar } = await import(pathToFileURL(path.join(RIG, 'common.mjs')).href);
  const { berth } = await import(pathToFileURL(path.join(RIG, 'walk-with-berth.mjs')).href);
  await berth(page, 'bebop');
  await berth(page, 'falcon');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => ['bebop', 'falcon'].every((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked')), null, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  await wait(3000);
  const into = async (id, area) => {
    await page.evaluate(([i, a]) => window.herdrWorld.voyage.drop(i, a), [id, area]);
    await until(page, (r) => r.where === 'room', 30000);
    await closePanel(page);
  };
  await into('falcon', 'corridor');
  await stand(polar(-1.3, 7.45));
  await wait(2000);
  const falcon = await fps(page, 'Falcon: ring corridor');
  await page.evaluate(() => window.herdrWorld.voyage.leave?.());
  await into('bebop', 'living');
  await stand([0, 0, -21.0]);
  await look([0, 1.2, -30]);
  await wait(2000);
  const bebop = await fps(page, 'Bebop: pathway');
  console.log(`FPS falcon corridor ${JSON.stringify(falcon)} bebop pathway ${JSON.stringify(bebop)}`);
};
