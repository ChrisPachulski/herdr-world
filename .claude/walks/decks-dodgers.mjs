// Duck Dodgers' ship, the aft passage, port bay passage and cargo hold (decks.js), shot from where
// frames 18, 38 and 39 of the reference board stand, plus a wider look at each area and the way
// into each. Boarded, beamed in, then stood in each area by the room's own goTo.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>
import { until, board } from './common.mjs';

// [name, where, facing (yaw), pitch]: the camera places, the feet in the room's metres.
const PLACES = [
  ['d18-passage-from-bridge', [0, 0, -3.3], 0, 0.02],            // 18: the open rear door and the passage's far wall
  ['d18b-vestibule', [0, 0, -5.6], 0, 0.0],                      // the vestibule looking aft to the cross passage
  ['d18c-cross-starboard', [0, 0, -7.95], Math.PI / 2, 0.0],     // the cross passage toward the transporter
  ['d18d-cross-port', [0, 0, -7.95], -Math.PI / 2, 0.0],         // and toward the port bay arch
  ['d38-port-bay', [7.55, 0, -11.2], -Math.PI / 2 + 0.38, 0.12],  // 38: the window wall, the sign at top right
  ['d38b-bay-aft', [8.5, 0, -9.0], 0.0, 0.0],                     // down the passage toward the core
  ['d38c-bay-fore', [8.5, 0, -22.0], Math.PI, 0.0],              // back up it
  ['d39-cargo', [4.3, 0, -26.1], Math.PI / 2 - 0.25, 0.03],       // 39: the tall oval door and its sign
  ['d39b-cargo-hall', [5.0, 0, -27.0], Math.PI / 2, 0.0],        // the door square on
  ['d39c-cargo-back', [0.6, 0, -27.0], -Math.PI / 2, 0.0],       // from the door toward the way in
];

export default async ({ page, wait, shot, press, stand, face, pitchTo }) => {
  const got = await board(page, wait, 'dodgers');
  console.log('board', JSON.stringify(got));
  await wait(1200);
  await page.keyboard.press('KeyF');
  await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await wait(800);
  for (const [name, at, yaw, pitch] of PLACES) {
    console.log(name, JSON.stringify(await stand(at, yaw)));
    await face(yaw, pitch);
    await wait(900);
    await shot(name);
  }
  console.log('controls', await press('cargo-door'));
  await wait(1200);
  await shot('d39d-wheel-worked');
};
