// Shots of the console room's back steps, the hidden way into the corridors and the corridor
// behind it, each from a spot worked out from the plan the bridge serves, so the same views are
// taken as the layout changes.
//   PORT=<port> UNCAP=1 node run.mjs "" s-tardis-mouth.mjs <out dir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ready, boardIn } from './w-tardis.mjs';

const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const { PIT, WALL, STEPS, LEVEL, HALLS, MOUTH } = PLAN;
const [FROM, HUB] = HALLS.hall;
const LONG = FROM[1] - HUB[1];                      // the corridor's length, mouth to hub
const on = (k) => FROM[1] - LONG * k;               // a point k of the way down it

// [name, where the feet stand, what the eye looks at]
const VIEWS = [
  ['1-steps-owner', [0, 0, STEPS.top + 0.45], [0, PIT - 0.6, STEPS.bottom - 0.4]],
  ['2-steps-level', [0, 0, STEPS.top + 0.45], [0, PIT + 1.3, -WALL]],
  ['3-platform-far', [0.9, 0, -1.9], [0, PIT + 1.3, -WALL]],
  ['4-pit-foot', [0, PIT, STEPS.bottom - 0.25], [0, PIT + 1.5, -WALL]],
  ['5-pit-side', [3.6, PIT, -3.4], [0, PIT + 1.5, -WALL]],
  ['6-pit-other-side', [-4.6, PIT, -2.2], [0, PIT + 1.5, -WALL]],
  ['7-hall-in', [0, LEVEL, on(0.08)], [0, LEVEL + 1.5, HUB[1]]],
  ['8-hall-mid', [0, LEVEL, on(0.5)], [0, LEVEL + 1.5, HUB[1]]],
  ['9-hall-back', [0, LEVEL, on(0.9)], [0, LEVEL + 1.5, FROM[1]]],
  ['10-hub', [0, LEVEL, on(0.95)], [0, LEVEL + 1.5, HUB[1] - 6]],
];

export default async ({ page, wait, shot, stand, look }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await ready(page, wait);
  console.log('board', JSON.stringify(await boardIn(page, wait)));
  await wait(1500);
  console.log('hall', JSON.stringify({ from: FROM, hub: HUB, long: LONG }));
  for (const [name, at, to] of VIEWS) {
    await stand(at, 0);
    await wait(400);
    await look(to);
    await wait(2200);
    await shot(name);
  }
  // The hidden leaf giving to a walk into it (a plan with no MOUTH has no such leaf): from the foot
  // of the back steps, W held at the wall; the leaf part way up, the way open, the look back from
  // the corridor, and the wall again once the owner has walked back into the room.
  if (!MOUTH) return;
  const leaf = () => page.evaluate(() => {
    const l = window.herdrWorld.voyage.scene().getObjectByName('tardis-mouth-leaf');
    return { shown: l.visible, moved: Number(l.position.length().toFixed(2)) };
  });
  await stand([0, PIT, STEPS.bottom - 0.3], 0);
  await look([0, PIT + 1.6, -WALL]);
  await wait(1500);
  console.log('before the walk into it', JSON.stringify(await leaf()));
  await shot('11-leaf-shut-close');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.herdrWorld.voyage.scene().getObjectByName('tardis-mouth-leaf').position.y > 1.2, null, { timeout: 15000, polling: 16 });
  await page.keyboard.up('KeyW');
  console.log('giving', JSON.stringify(await leaf()));
  await shot('12-leaf-giving');
  await page.waitForFunction(() => !window.herdrWorld.voyage.scene().getObjectByName('tardis-mouth-leaf').visible, null, { timeout: 15000, polling: 50 });
  await wait(300);
  await shot('13-way-open');
  await stand([0, LEVEL, -(WALL + MOUTH.deep + 3)], 0);
  await look([0, LEVEL + 1.5, 0]);
  await wait(1200);
  await shot('14-looking-back');
  await stand([3.4, PIT, -3.2], 0);
  await look([0, PIT + 1.5, -WALL]);
  await wait(3000);
  console.log('after the owner is back in the room', JSON.stringify(await leaf()));
  await shot('15-wall-again');
};
