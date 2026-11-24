// Duck Dodgers' ship from its deck pad: what boarding faces, then the hull aimed at from the pad.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>
import { board, aim, rep } from './common.mjs';

export default async ({ page, wait, shot, evalIn }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'dodgers')));
  await wait(2500);
  console.log('feet', JSON.stringify((await rep(page)).feet));
  await shot('d01-boarding-faces');
  console.log('body at', JSON.stringify(await aim(page, 'dodgers-body')));
  await wait(500);
  await shot('d02-aimed-at-the-body');
  console.log('pad at', JSON.stringify(await aim(page, 'dodgers-deck-pad')));
  await wait(500);
  await shot('d03-aimed-at-the-deck-pad');
  console.log('look', JSON.stringify(await evalIn(() => { const f = window.herdrWorld.voyage.drive().feet; return [f.yaw, f.pitch]; })));
};
