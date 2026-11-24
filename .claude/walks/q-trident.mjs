// The Trident's galley and crew quarters, shot where their reference frames were taken (frames 40
// and 41 on refs/trident/board.md; the galley has none) and from every side a walker sees them:
// boarded into the page's own berth, the owner is put at each spot and turned to look. The booth's
// folding doors are shot open and shut, the bunk and the stool from their seats, and the frame rate
// is read once in each room. Copy into the rig beside common.mjs and run there:
//
//   PORT=<port> UNCAP=1 BERTH=trident node run.mjs "" q-trident.mjs <outdir>
import { board, fps, until } from './common.mjs';

const F = 1.85;  // the main deck

// [name, where the feet stand, what the eye looks at]
const VIEWS = [
  ['q-galley-counter', [-1.8, F, -4.45], [-1.9, 2.85, -2.7]],
  ['q-galley-window', [-0.1, F, -4.4], [-3.0, 3.0, -3.3]],
  ['q-galley-airlock-wall', [-2.6, F, -4.35], [0.25, 3.0, -3.5]],
  ['q-galley-from-bay', [-1.8, F, -5.7], [-1.8, 2.9, -3.0]],
  ['q-lobby-41', [-0.55, F, -9.575], [1.4, 3.45, -9.575]],
  ['q-lobby-aft', [0, F, -9.25], [0, 2.95, -10.6]],
  ['q-booth-40', [1.15, F, -9.35], [1.9, 2.45, -10.45]],
  ['q-booth-window', [2.3, F, -9.35], [3.0, 3.1, -9.9]],
  ['q-booth-inner', [2.6, F, -9.5], [0.8, 3.1, -10.1]],
  ['q-booth-pilot-40', [-1.15, F, -9.35], [-1.9, 2.45, -10.45]],
  ['q-lobby-pilot', [0.55, F, -9.575], [-1.4, 3.45, -9.575]],
];

export default async ({ page, wait, shot, stand, look, press, where }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'trident')));
  for (const [name, at, target] of VIEWS) {
    const ok = await stand(at, 0);
    await look(target);
    await wait(900);
    console.log(name, 'stood', ok, JSON.stringify((await where()).zone ?? null));
    await shot(name);
    if (name === 'q-galley-counter') await fps(page, 'Trident: the galley, at its counter');
    if (name === 'q-lobby-41') {
      await fps(page, 'Trident: the crew quarters, the lobby');
      await press('trident-booth-surveyor');
      await wait(1600);
      await shot('q-lobby-41-shut');
      await press('trident-booth-surveyor');
      await wait(1600);
    }
  }
  // The seats: the stool at the counter, the surveyor's bunk.
  for (const [id, back] of [['trident-stool', [-1.6, F, -4.3]], ['trident-bunk-surveyor', [1.6, F, -9.55]]]) {
    await stand(back, 0);
    await wait(300);
    await press(id);
    await until(page, (r) => r.cabin?.sitting || r.sitting, 4000).catch(() => null);
    await wait(1500);
    await shot(`q-seat-${id.replace('trident-', '')}`);
    await page.keyboard.press('Escape');  // stand up; once only, a second would leave the ship
    await wait(1000);
  }
};
