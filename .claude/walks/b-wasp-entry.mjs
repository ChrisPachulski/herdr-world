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
    await wait(2600);
    await shot(`${name}-seat-shut`);
    r = await rep(page);
    need(r.ajar === 0, `${name}: the canopy is shut over the seat (${r.ajar})`);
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
  await key(page, 'KeyF');
  await follow('near');
  await out('near');
  await page.evaluate((id) => window.herdrWorld.voyage.board(id), ship);
  await follow('skip', true);
  await out('skip');
  console.log(bad.length ? `ENTRY FAILED: ${bad.join('; ')}` : 'ENTRY PASSED');
};
