// Spindle's archive, walked and shot: dropped into the aisle, each bay shot from where its
// reference frames stand (35 and 39 down the aisle, 38 the lockers, 41 the reels, 40 the disc,
// 37 the rack faces, 34 a column of record screens), the readers and the locker worked and
// their pictures taken while they read, the aisle's rate measured once looking aft.
//
//   BERTH=spindle PORT=<port> UNCAP=1 node run.mjs "" w-archive.mjs <out>
import { rep, until, walkTo, fps } from './common.mjs';

const F = 5.867;                                     // the archive's floor (plan.js F)

export default async ({ page, wait, shot, press, stand, look, point, where }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(1500);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('spindle', 'archive')));
  const inside = await until(page, (r) => r.zone === 'archive', 90000);
  console.log('inside', JSON.stringify({ zone: inside.zone, where: inside.where, timedOut: inside.timedOut }));
  await wait(2500);
  await page.addStyleTag({ content: '#compass, #crosshair, #control-tip, #keys, #link, #new-space { visibility: hidden !important; }' });
  const at = async (xyz, aim, name, settle = 700) => {
    await stand([xyz[0], F, xyz[2]]);
    await wait(250);
    await look(aim);
    await wait(settle);
    await shot(name);
  };
  // Down the aisle, aft from the ring frame (35, 39, 36).
  await at([0, 0, 4.7], [0, F + 1.4, -8], 'a35-aisle-aft');
  await at([0, 0, -7.5], [0, F + 1.4, 5], 'a39-aisle-fore');
  // Bay I: the lockers (38), the locker opened.
  await at([-0.45, 0, 3.7], [0.98, F + 1.25, 3.7], 'a38-lockers');
  await stand([-0.3, F, 3.2]);
  await wait(200);
  await look([0.98, F + 1.45, 3.75]);
  await wait(300);
  const lp = await point('sp-archive-locker');
  console.log('locker pointing', JSON.stringify(lp?.pointing));
  await press('locker');
  await wait(1400);
  await shot('a38-locker-open');
  await press('locker');
  // Bay II: the reels and drives (41), read.
  await at([-0.5, 0, 1.1], [0.98, F + 1.1, 1.1], 'a41-reels');
  await stand([0.45, F, 1.1]);
  await wait(200);
  await look([-0.98, F + 1.3, 1.1]);
  await wait(300);
  const rp = await point('sp-archive-reader-2');
  console.log('reader 2 pointing', JSON.stringify(rp?.pointing));
  await press('bay-2');
  await wait(900);
  await shot('a34-screens-reading');
  await look([0.98, F + 1.0, 1.1]);
  await wait(900);
  await shot('a41-reels-turning');
  // Bay III: the disc (40).
  await at([-0.4, 0, -1.5], [0.98, F + 1.23, -1.5], 'a40-disc');
  await press('bay-3');
  await wait(1200);
  await at([0.1, 0, -0.9], [-0.98, F + 1.2, -1.5], 'a40-sleeves');
  // Bay IV: the racks (37).
  await at([-0.45, 0, -4.1], [0.98, F + 1.0, -4.1], 'a37-racks');
  await at([0.45, 0, -4.1], [-0.98, F + 1.0, -4.1], 'a37-racks-starboard');
  // Bay V: the shelves (39).
  await at([0, 0, -5.0], [0, F + 1.2, -8.0], 'a39-shelves');
  await at([-0.45, 0, -6.7], [0.98, F + 1.1, -6.7], 'a39-shelves-port');
  // The screens of bay I close (34).
  await at([0.35, 0, 3.7], [-0.98, F + 1.35, 3.7], 'a34-screens');
  for (const n of [1, 2, 3, 4, 5]) console.log(`bay-${n}`, await press(`bay-${n}`));
  // The rate, looking aft from the ring frame.
  await stand([0, F, 4.7]);
  await wait(300);
  await look([0, F + 1.4, -8]);
  await wait(1500);
  await fps(page, 'Spindle archive aisle, looking aft');
  console.log('final', JSON.stringify(await where()));
};
