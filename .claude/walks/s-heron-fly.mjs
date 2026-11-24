// The Heron's flight from the helm seat, shot at each leg of its course (plan.js course, burn.js):
// winding up and lifting off the berth, the climb, the cruise with the station below the canopy,
// the braking burn with the planet rising in the chin windows; the ship from outside in orbit (V);
// and coming home, the approach and the landing burn. Then the frame rate seated in orbit.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "drop=heron:flight" s-heron-fly.mjs <outdir>
//
// Copy beside the rig's common.mjs to run (the rig's README).
import { rep, until, key, fps, closePanel } from './common.mjs';

const phase = (page) => page.evaluate(() => window.herdrWorld.voyage.drive().phase);

export default async ({ page, wait, shot, press, face }) => {
  await page.waitForFunction(() => window.herdrWorld?.voyage?.drive?.()?.zone, null, { timeout: 150000 }).catch(() => {});
  let r = await rep(page);
  if (r.zone !== 'flight') {
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
    await page.click('#enter-go').catch(() => {});
    await page.evaluate(() => window.herdrWorld.voyage.drop('heron', 'flight'));
    r = await until(page, (x) => x.zone === 'flight', 120000);
  }
  await wait(2000);
  await closePanel(page);
  await press('helm');
  await wait(2200);
  await closePanel(page);
  console.log('seated', (await rep(page)).sitting);
  await key(page, 'KeyT');
  await until(page, (x) => x.phase === 'lift', 20000);
  const started = Date.now();
  for (const at of [1200, 2600, 4000]) {
    await wait(Math.max(0, at - (Date.now() - started)));
    if ((await phase(page)) !== 'lift') break;
    await shot(`fly-lift-${at}`);
  }
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const jumped = Date.now();
  for (const [name, at] of [['climb', 1200], ['pitch', 2600], ['cruise', 4800], ['flip', 7200], ['brake', 9300], ['brake-late', 10800]]) {
    await wait(Math.max(0, at - (Date.now() - jumped)));
    if ((await phase(page)) !== 'jump') break;
    await shot(`fly-jump-${name}`);
  }
  await until(page, (x) => x.phase === 'orbit', 120000);
  await wait(2500);
  await closePanel(page);
  await shot('fly-orbit-seat');
  await fps(page, 'Heron: seated in orbit');
  await key(page, 'KeyV');
  await wait(2500);
  await shot('fly-orbit-outside');
  await key(page, 'KeyV');
  await wait(1200);
  await press('home');
  await until(page, (x) => x.phase === 'jump', 120000);
  await until(page, (x) => x.phase === 'drop', 120000);
  await wait(1500);
  await shot('fly-home-drop');
  await until(page, (x) => x.phase === 'land', 120000);
  await wait(1500);
  await shot('fly-home-land');
  await until(page, (x) => x.phase === 'docked', 120000);
  await wait(1500);
  await closePanel(page);
  await shot('fly-home-docked');
  console.log('final', JSON.stringify(await rep(page)));
};
