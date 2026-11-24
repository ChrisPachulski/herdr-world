// The Manta's hold, shot from the places its reference frames were taken from (refs/manta/board.md:
// 26, 31 to 34), the ramp shut and down, with the ramp lever pointed at and worked, the frame rate
// counted once looking aft with the ramp down, and the hold's state read back from the page.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" s-manta-hold.mjs <outdir>
//
// Every point is in the Manta's own coordinates (+z the nose, +x the port side), read from
// world/ships/manta/plan.js in the lane.
import path from 'node:path';
import { until, fps } from './common.mjs';

const P = await import(path.join(process.env.LANE, 'world/ships/manta/plan.js'));
const { DECK, HOLD } = P;

// The hold's part of the room, as the page holds it.
const held = (page) => page.evaluate(() => {
  const voyage = window.herdrWorld.voyage;
  let own = null;
  (voyage.scene() ?? window.herdrWorld.scene).traverse((o) => {
    if (o.name === 'hold-ramp-window') own = { window: o.visible };
  });
  const r = voyage.report().cabin;
  return { ...own, zone: r.zone, feet: r.feet, pointing: r.pointing };
});

export default async ({ page, wait, shot, press, stand, look, point }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'manta'), null, { timeout: 60000 });
  await wait(1500);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const dropped = await page.evaluate(() => window.herdrWorld.voyage.drop('manta', 'hold', [0, 0.95, -6.55], Math.PI));
  console.log('dropped', dropped);
  await until(page, (r) => r.zone === 'hold', 60000);
  await wait(2500);
  // Frames 31, 32, 34: from the aft end looking forward down the aisle.
  await stand([0, DECK, -6.6], Math.PI);
  await look([0, DECK + 1.0, HOLD.z[1]], -0.12);
  await wait(900);
  await shot('h31-aft-looking-forward');
  // Frame 33: the bladders chained down, close.
  await stand([-0.15, DECK, -4.05], 0);
  await look([0.62, DECK + 0.6, -5.1]);
  await wait(700);
  await shot('h33-bladders');
  // The starboard cargo from aft of it: crates, drums, bags.
  await stand([0.3, DECK, -6.3], Math.PI);
  await look([-0.8, DECK + 0.5, -4.2]);
  await wait(700);
  await shot('h34-starboard-cargo');
  // Frame 32: the seats folded against the port wall.
  await stand([-0.25, DECK, -4.75], Math.PI);
  await look([1.0, DECK + 0.75, -3.2]);
  await wait(700);
  await shot('h32-seats');
  // The ramp shut behind its net, from forward.
  await stand([0, DECK, -2.4], 0);
  await look([0, DECK + 1.0, HOLD.z[0]], -0.05);
  await wait(700);
  await shot('h26-forward-looking-aft-shut');
  console.log('shut', JSON.stringify(await held(page)));
  await fps(page, 'Manta: in the hold, looking aft, the ramp shut');
  // The lever, pointed at from the aisle by the hatch.
  await stand([0.15, DECK, -2.75], Math.PI);
  await look([0.92, DECK + 0.95, HOLD.z[1]]);
  await wait(700);
  await shot('h-lever-shut');
  const aim = await point('hold-ramp-lever');
  console.log('point', JSON.stringify(aim));
  await press('hold-ramp');
  await wait(1800);
  await shot('h-lever-moving');
  await wait(3200);
  await shot('h-lever-down');
  // Frame 26, the other way: from forward, looking aft out of the open ramp.
  await stand([0, DECK, -2.4], 0);
  await look([0, DECK + 0.6, HOLD.z[0] - 2], -0.08);
  await wait(1200);
  await shot('h26-forward-looking-aft-open');
  console.log('open', JSON.stringify(await held(page)));
  await fps(page, 'Manta: in the hold, looking aft, the ramp down');
  await stand([0, DECK, -6.1], 0);
  await look([0, 0.4, -8.8]);
  await wait(900);
  await shot('h26-ramp-down-close');
  // And back up.
  await stand([0.15, DECK, -2.75], Math.PI);
  await press('hold-ramp');
  await wait(4800);
  await stand([0, DECK, -2.4], 0);
  await look([0, DECK + 1.0, HOLD.z[0]], -0.05);
  await wait(700);
  await shot('h26-raised-again');
  console.log('raised', JSON.stringify(await held(page)));
};
