// Matched shots of Slave I's cockpit for frames 26-35 (refs/slave1/board.md), placed for the room's
// coordinates in plan.js (pod z 2.85 to 6.0, seats at z 4.6 and 4.38, console z 5.15 to 5.95).
//
//   PORT=4774 UNCAP=1 node run.mjs "" p-slave1-cockpit.mjs <outdir>
//
// OURS and PAIRS say where the pictures and the pairs go; ONLY picks frames by number.
import path from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { berthed, install, alone, pose, bare, orbit, SHIP } from './shoot-slave1.mjs';
import { board, until, closePanel, rep } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OURS = process.env.OURS || path.resolve(here, '..', 'cockpit-out');
const REFS = process.env.REFS || path.resolve(here, '..', '..', 'refs', SHIP, 'frames');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1600;
const H = 680;

function pairUp(nn) {
  const ref = readdirSync(REFS).find((f) => f.startsWith(`${nn}-`));
  const ours = path.join(OURS, `${nn}.png`);
  if (!ref || !existsSync(ours)) return;
  const out = path.join(OURS, `pair-${nn}.jpg`);
  execFileSync('magick', ['(', path.join(REFS, ref), '-resize', 'x600', ')', '(', ours, '-resize', 'x600', ')', '+append', '-quality', '85', out]);
  console.log(`pair ${out}`);
}

export default async ({ page, wait }) => {
  await mkdir(OURS, { recursive: true });
  await page.setViewportSize({ width: W, height: H });
  await berthed(page);
  await wait(2500);
  await install(page);
  await alone(page);
  const shoot = async (nn, view, settle) => (want(nn) ? bare(page, path.join(OURS, `${nn}.png`), view, settle) : null);
  // 26: through the canopy from outside, landed, along the pod.
  await pose(page, {});
  if (want('26')) await shoot('26', { frame: 'hull', eye: [-0.9, 8.2, 9.8], look: [-0.5, 5.7, 5.4], fov: 40 });
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await alone(page);
  await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'));
  await until(page, (r) => r.zone === 'cockpit', 20000);
  await wait(1500);
  const room = (eye, look, fov) => ({ frame: 'room', eye, look, fov });
  await shoot('27', room([-0.1, 5.75, 3.05], [0.1, 5.45, 5.5], 72), 1200);
  await shoot('28', room([-0.5, 5.5, 5.55], [-0.5, 5.4, 4.6], 52));
  await shoot('29', room([-0.5, 5.6, 5.2], [-0.5, 5.6, 4.5], 46));
  await shoot('30', room([-0.2, 5.75, 3.3], [0.0, 5.3, 4.5], 62));
  await shoot('31', room([1.0, 5.55, 3.2], [-0.9, 5.4, 5.0], 60));
  await shoot('32', room([-0.3, 5.9, 4.2], [-0.2, 5.5, 5.5], 40));
  await shoot('33', room([-0.9, 5.7, 4.9], [0.0, 5.3, 5.6], 52));
  await shoot('34', room([-0.4, 5.7, 4.7], [-0.4, 5.15, 5.4], 36));
  if (want('35')) {
    await page.evaluate(() => window.herdrWorld.voyage.press('cockpit-seat'));
    await until(page, (r) => !!r.sitting, 10000);
    await wait(2500);
    await closePanel(page);
    await page.mouse.move(W / 2, H / 2);
    await shoot('35', null, 1200);
    console.log('seated', JSON.stringify((await rep(page)).sitting));
  }
  for (let n = 26; n <= 35; n += 1) if (want(String(n))) pairUp(String(n));
};
