// Duck Dodgers' ship, the core only, before its parts are built: boarded, beamed in from the deck
// pad by F, the transporter room, the bridge from its door, seated at the helm, then beamed back
// out by the transporter lever. Shots of each, frame counts in the two largest places.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>
import { rep, until, board, fps, face } from './common.mjs';

export default async ({ page, wait, shot, press, stand }) => {
  const got = await board(page, wait, 'dodgers');
  console.log('board', JSON.stringify(got));
  await wait(1500);
  await shot('c01-porch-on-the-pad');
  await page.keyboard.press('KeyF');
  await wait(1200);
  await shot('c02-beaming-in');
  const inside = await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  console.log('aboard', JSON.stringify(inside));
  await wait(800);
  await shot('c03-transporter-room');
  console.log('to bridge', await stand('bridge'));
  await wait(800);
  await shot('c04-bridge-from-the-door');
  await fps(page, 'Dodgers: bridge from the door');
  console.log('sit', await press('helm'));
  await until(page, (r) => r.sitting, 8000).catch(() => {});
  await wait(1500);
  await shot('c05-seated-at-the-helm');
  await fps(page, 'Dodgers: seated at the helm');
  await press('helm');
  await wait(1000);
  console.log('to pad', await stand('transporter'));
  await wait(500);
  console.log('beam', await press('beam'));
  await wait(1500);
  await shot('c06-beaming-out');
  const out = await until(page, (r) => r.where === 'porch' && !r.beaming, 30000);
  console.log('out', JSON.stringify(out));
  await wait(800);
  await face(page, [0, 3.6, 2]);
  await shot('c07-back-on-the-deck-pad');
  console.log('final', JSON.stringify(await rep(page)));
};
