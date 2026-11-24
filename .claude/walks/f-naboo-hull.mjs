// Frame rate of the Naboo royal starship's hull and ramp from outside, against the Falcon's corridor
// in the same run: on the porch with the ramp lowered, looking up it through the doorway; then
// inside at the head of the ramp looking down it. SHIP=falcon measures the Falcon's corridor alone.
import { until, fps, board, closePanel, rep } from './common.mjs';
import { docked } from './w-naboo.mjs';

export default async ({ page, wait, evalIn }) => {
  console.log('berth', await docked(page, wait));
  if (process.env.SHIP === 'falcon') {
    await wait(2500);
    await page.click('#enter-go').catch(() => {});
    await wait(1500);
    console.log('drop', await evalIn(() => window.herdrWorld.voyage.drop('falcon', 'corridor')));
    await until(page, (r) => r.where === 'room', 150000);
    await closePanel(page);
    await wait(3000);
    await fps(page, 'falcon corridor');
    return;
  }
  console.log('board', JSON.stringify(await board(page, wait, 'naboo')));
  await page.mouse.click(640, 400);
  await until(page, (r) => r.ajar >= 0.99, 20000);
  console.log('ajar', (await rep(page)).ajar);
  await closePanel(page);
  await wait(3000);
  await fps(page, 'naboo porch, ramp down');
};
