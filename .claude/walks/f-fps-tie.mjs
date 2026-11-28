// The Falcon corridor and TIE seat at the rig's normal resolution, in one browser session.
import { board, face, fps, polar, until } from './common.mjs';
import { closePanel, docked } from './w-tie.mjs';

export default async ({ page, wait }) => {
  await docked(page, 'falcon');
  await board(page, wait, 'falcon');
  const corridor = await page.evaluate(() => window.herdrWorld.voyage.goTo([-7.18, 0, 2.02]));
  if (!corridor) throw new Error('Falcon corridor sample needs a walkable camera position');
  await face(page, polar(-1.6, 7.45, 1.4), 0);
  await wait(700);
  await fps(page, 'Falcon: ring corridor');

  const cockpit = await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'));
  if (!cockpit) throw new Error('Falcon cockpit sample needs the cockpit area');
  await wait(700);
  await closePanel(page);
  await fps(page, 'Falcon: cockpit');

  const { key } = await docked(page, 'tie');
  await page.click('#enter-go').catch(() => {});
  const boarded = await page.evaluate((key) => window.herdrWorld.voyage.helm(key), key);
  if (!boarded) throw new Error('TIE sample could not board straight to the helm');
  const seat = await until(page, (report) => report.sitting === 'tie-seat' && report.phase === 'docked', 20000);
  if (seat.timedOut) throw new Error('TIE sample could not reach the docked seat');
  await closePanel(page);
  await wait(900);
  await fps(page, 'TIE: seated in the cockpit');
};
