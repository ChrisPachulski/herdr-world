// How the glide in to the Twinhull's porch goes, logged every half second.
import { rep } from './common.mjs';

export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('start', JSON.stringify(await rep(page)));
  console.log('ship', JSON.stringify(await page.evaluate(() => window.herdrWorld.sorties.list().filter((s) => s.id === 'twinhull').map((s) => ({ key: s.key, state: s.state })))));
  console.log('boarded', await page.evaluate(() => window.herdrWorld.voyage.drop('twinhull')));
  for (let i = 0; i < 40; i += 1) {
    const r = await rep(page);
    console.log(i / 2, r.where, r.zone, r.mode, r.vmode, r.going, JSON.stringify(r.feet), r.ajar);
    if (i === 6 || i === 20) await shot(`board-${i}`);
    await wait(500);
  }
};
