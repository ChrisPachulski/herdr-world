// Sample both ships on the same bridge in one browser, using page-local berths if needed.
//   PORT=<port> UNCAP=1 node run.mjs "" /path/to/f-endurance-compare.mjs <out>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { berthHere } from './berth-endurance.mjs';

const { fps, polar, until, key } = await import(pathToFileURL(path.join(path.dirname(process.argv[1]), 'common.mjs')).href);

async function panelAway(page) {
  const open = await page.evaluate(() => document.getElementById('panel')?.hidden === false);
  if (open) await page.keyboard.press('Escape');
}

export default async ({ page, wait, stand, look, press }) => {
  await berthHere(page, 'falcon', 'endurance');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => ['falcon', 'endurance'].every((ship) =>
    window.herdrWorld?.sorties.list().some(({ id, state }) => id === ship && state === 'docked')), null, { timeout: 60_000 });
  await page.click('#enter-go').catch(() => {});

  const drop = (ship, area, at) => page.evaluate(([id, zone, point]) =>
    window.herdrWorld.voyage.drop(id, zone, point), [ship, area, at]);
  if (!await drop('falcon', 'corridor', polar(-0.35, 6.4))) throw new Error('Could not board the Falcon corridor');
  const corridor = await until(page, ({ zone }) => zone === 'corridor', 20_000);
  if (corridor.zone !== 'corridor') throw new Error('Falcon corridor did not load');
  await panelAway(page);
  await look(polar(-1.6, 7.45, 1.4), 0);
  await wait(2500);
  const baseline = await fps(page, 'Falcon: ring corridor by the well passage');
  const sample = async (label) => {
    const measured = await fps(page, `Endurance: ${label}`);
    console.log('relative to Falcon', JSON.stringify({
      fpsPercent: Math.round(measured.fps / baseline.fps * 100),
      frameMs: Math.round(10_000 / measured.fps) / 10,
      calls: measured.calls - baseline.calls,
      triangles: measured.tris - baseline.tris,
    }));
  };
  await page.keyboard.press('Escape');
  await wait(1200);

  if (!await drop('endurance')) throw new Error('Could not board Endurance from the deck');
  const boarding = await until(page, ({ zone }) => zone === 'airlock', 20_000);
  if (boarding.zone !== 'airlock') throw new Error('Endurance airlock did not load');
  await panelAway(page);
  await sample('first boarding, airlock');

  const { tars, target } = await page.evaluate(async () => {
    const { AREAS, LAYOUT, RING_Y } = await import('/world/ships/endurance/plan.js');
    return {
      tars: AREAS.dock.find(({ id }) => id === 'tunnel').anchors.tars,
      target: [LAYOUT.tars.at[0], RING_Y + 1.15, LAYOUT.tars.at[2]],
    };
  });
  if (!await stand(tars.at, tars.facing)) throw new Error('Could not reach the tunnel for the TARS benchmark');
  await look(target);
  await wait(500);
  await sample('tunnel, TARS folded');
  if (!await press('tars')) throw new Error('Could not unfold TARS');
  await wait(2800);
  await sample('tunnel, TARS unfolded');

  if (!await stand([2.0, 0, 1.2])) throw new Error('Could not reach the cockpit benchmark');
  await look([4.5, 1.0, 1.2]);
  await wait(1500);
  await sample('cockpit, behind the seats');
  if (!await stand([2.35, 0, 0.5], -Math.PI / 2) || !await press('pilot')) throw new Error('Could not sit in the pilot seat');
  const seated = await until(page, ({ sitting }) => sitting === 'pilot', 10_000);
  if (seated.sitting !== 'pilot') throw new Error('Pilot seat did not settle');
  await panelAway(page);
  if (!await press('launch')) throw new Error('Could not launch Endurance');
  const lift = await until(page, ({ phase }) => phase === 'lift', 20_000);
  if (lift.phase !== 'lift') throw new Error('Endurance did not lift');
  await key(page, 'Space');
  const orbit = await until(page, ({ phase }) => phase === 'orbit', 120_000);
  if (orbit.phase !== 'orbit') throw new Error('Endurance did not reach orbit');
  await panelAway(page);
  if (!await press('spin')) throw new Error('Could not spin the ring in orbit');
  await wait(8500);
  await sample('pilot view in spinning orbit');
};
