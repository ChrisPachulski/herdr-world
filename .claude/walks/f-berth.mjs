// The berth's cost: the Lancer boarded to its porch stand (the berth in view), fps with the berth
// shown and with it hidden, draw calls and triangles each way.
//
//   PORT=<port> UNCAP=1 node run.mjs "" f-berth.mjs <outdir>
import { fps, board } from './common.mjs';
import { docked } from './w-lancer.mjs';

export default async ({ page, wait, shot }) => {
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await board(page, wait, 'lancer');
  await wait(2500);
  await shot('porch');
  await fps(page, 'Lancer: porch stand, berth shown');
  const hid = await page.evaluate(() => {
    const { sorties } = window.herdrWorld;
    const s = sorties.list().find((e) => e.id === 'lancer');
    const craft = sorties.craft(s.key).craft;
    const own = [];
    craft.traverse((o) => { if (o.userData.ground && o.children.some((c) => c.isMesh && c.geometry.attributes.uv)) own.push(o); });
    window.berthHidden = own;
    for (const o of own) o.visible = false;
    return own.length;
  });
  console.log('hid ground groups', hid);
  await wait(800);
  await fps(page, 'Lancer: porch stand, berth hidden');
  await page.evaluate(() => { for (const o of window.berthHidden) o.visible = true; });
};
