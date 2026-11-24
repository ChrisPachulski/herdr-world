// Duck Dodgers' ship: the transporter room, the energy core and the briefing room shot from where
// frames 36, 37, 34 and 35 of the reference board stand, after boarding and beaming in.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>
import { until, board, face } from './common.mjs';

export default async ({ page, wait, shot, stand }) => {
  await board(page, wait, 'dodgers');
  await wait(1000);
  await page.keyboard.press('KeyF');
  await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await wait(500);
  const at = async (name, where, look, pitch = null) => {
    await stand(where, null);
    await wait(300);
    await face(page, look, pitch);
    await wait(900);
    await shot(name);
  };
  await at('t36-transporter', [-7.9, 0, -7.95], [-13.2, 1.6, -7.95], 0.02);
  await at('t36b-transporter-close', [-10.0, 0, -7.95], [-13.2, 1.6, -7.95], 0.1);
  await at('c37-core', [8.5, 0, -24.8], [8.5, 1.3, -27], 0.1);
  await at('c37b-core-low', [8.5, 0, -25.0], [8.5, 1.8, -27], 0.5);
  await at('b35-lectern', [1.2, 0, -19.4], [3.0, 1.0, -16.5], -0.1);
  await at('b34-door', [-0.5, 0, -17.2], [7.2, 1.4, -16.5], 0.02);
  await at('b34b-recesses', [3.0, 0, -16.5], [0, 1.4, -20.4], 0.0);
};
