// The Wasp's way on and off as the owner meets it, with the page's own HUD left in: boarded with
// no stop into the seat, out of it, and aboard again with F while looking at the ship; then again,
// skipped with Space. PASSED needs the seat reached each time with no stop on the porch, no toast
// asking for anything, and the canopy shut over the seated owner.
//
//   PORT=<port> UNCAP=1 SHOT_HUD=1 LANE=<worktree> node run.mjs "" b-wasp-entry.mjs <outdir>
import { rep, closePanel, key } from './common.mjs';
import { docked } from './w-wasp.mjs';

const toast = (page) => page.evaluate(() => {
  const el = document.getElementById('toast');
  return el && !el.hidden ? el.textContent.trim() : '';
});

export default async ({ page, wait, shot }) => {
  const bad = [];
  const need = (ok, what) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
    if (!ok) bad.push(what);
  };
  // Follow one boarding to the seat, a picture each half second, watching for a stop on the porch.
  const follow = async (name, skip = false) => {
    const start = Date.now();
    let porch = false;
    let asked = '';
    let i = 0;
    let r = await rep(page);
    if (skip) await key(page, 'Space');
    while (!r.sitting && Date.now() - start < 90000) {
      await wait(500);
      r = await rep(page);
      if (r.where === 'porch') porch = true;
      asked ||= await toast(page);
      i += 1;
      if (!skip) await shot(`${name}-${String(i).padStart(2, '0')}`);
      console.log(name, i, JSON.stringify({ mode: r.mode, t: r.t, where: r.where, ajar: r.ajar, sitting: r.sitting }));
    }
    need(r.sitting === 'wasp-seat', `${name}: ends in the seat (${((Date.now() - start) / 1000).toFixed(1)} s)`);
    need(!porch, `${name}: no stop on the porch`);
    need(!asked, `${name}: nothing asked (${asked})`);
    await shot(`${name}-seat`);
    await closePanel(page);
    await wait(150);
    await shot(`${name}-seat-shutting`);
    console.log(name, 'window closed', JSON.stringify(await rep(page)));
    await wait(2600);
    await shot(`${name}-seat-shut`);
    r = await rep(page);
    console.log(name, 'settled', JSON.stringify(r));
    need(r.ajar === 0 && r.sitting === 'wasp-seat', `${name}: the canopy is shut over the seated owner (${r.ajar}, ${r.sitting})`);
  };
  const out = async (name) => {
    await key(page, 'Escape');
    await wait(250);
    await shot(`${name}-up-1`);
    await wait(2300);
    await shot(`${name}-up-2`);
    const r = await rep(page);
    need(!r.sitting && r.ajar === 1 && r.where === 'room', `${name}: Esc stands up on the sill with the canopy open`);
    await key(page, 'Escape');
    await wait(1400);
    await shot(`${name}-deck`);
    need((await rep(page)).mode === 'none', `${name}: Esc again is out on the deck`);
  };

  const ship = await docked(page);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  await page.evaluate((id) => window.herdrWorld.voyage.board(id), ship);
  await follow('far');
  await out('far');
  // Out on the deck the owner stands inside the Wasp's own box, facing away from the doors
  // (cabin.js exitPose), where F offers whatever lies beyond the box rather than the ship they
  // stand in (hud.js): a few steps on, out of it, then turned round to the ship, as the owner
  // would, before F.
  const inBox = () => page.evaluate((id) => {
    const { sorties, camera } = window.herdrWorld;
    return !!sorties.list().find((s) => s.key === id)?.box?.containsPoint(camera.position);
  }, ship);
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 60 && (await inBox()); i += 1) await wait(50);
  await wait(250);
  await page.keyboard.up('KeyW');
  console.log('near stepped out of the box', !(await inBox()));
  await page.evaluate((id) => {
    const { sorties, walker } = window.herdrWorld;
    const craft = sorties.craft(id)?.craft;
    if (!craft) return;
    const v = craft.localToWorld(craft.position.clone().set(0, 1.2, 0.68));     // the pod's flank under the cockpit
    const p = walker.position;
    walker.face(Math.atan2(-(v.x - p.x), -(v.z - p.z)), Math.atan2(v.y - p.y, Math.hypot(v.x - p.x, v.z - p.z)));
  }, ship);
  await wait(400);
  await shot('near-00-facing');
  const faced = await page.evaluate(() => document.getElementById('target')?.textContent.trim() ?? '');
  console.log('near facing', JSON.stringify(faced));
  need(/wasp/i.test(faced), `near: turned round to the Wasp, F offered on it (${faced})`);
  await key(page, 'KeyF');
  await follow('near');
  await out('near');
  await page.evaluate((id) => window.herdrWorld.voyage.board(id), ship);
  await follow('skip', true);
  await out('skip');
  console.log(bad.length ? `ENTRY FAILED: ${bad.join('; ')}` : 'ENTRY PASSED');
};
