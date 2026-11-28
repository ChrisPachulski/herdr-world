// The Bebop's frame rate in her biggest views, for the same run as f-fps.mjs (the Falcon's ring corridor):
// the berth is made in this page before it loads, as walk-with-berth.mjs does.
//
//   PORT=<port> UNCAP=1 node run.mjs "" f-bebop.mjs <outdir>
import { fps, board } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const VIEWS = [
  ['hangar, looking aft', [0.0, 0, -1.3], [0.5, 2.2, -14.0]],
  ['bridge, from behind the helm', [1.0, 4.75, -4.6], [0.0, 5.9, 4.0]],
  ['living room, from the platform', [-0.3, 0, -31.0], [0.0, -1.0, -38.5]],
];
export default async ({ page, wait, stand, look }) => {
  await berth(page, 'bebop');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'bebop' && s.state === 'docked'), null, { timeout: 120000 });
  console.log('board', JSON.stringify(await board(page, wait, 'bebop')));
  for (const [name, feet, at] of VIEWS) {
    await stand(feet);
    await wait(800);
    await look(at);
    await wait(800);
    console.log('FPS-BEBOP', name, JSON.stringify(await fps(page, 'Bebop: ' + name)));
  }
};
