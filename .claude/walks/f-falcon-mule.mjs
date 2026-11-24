// The Falcon's corridor frame rate in this rig, for comparing a ship's against: dropped straight into
// the corridor, then 5 s counted with requestAnimationFrame, the same count common.mjs's fps() takes.
export default async ({ page, wait }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('falcon', 'corridor')));
  await page.waitForFunction(() => { const c = window.herdrWorld.voyage.report().cabin; return c?.zone === 'corridor' || c?.where === 'corridor' || c?.inRoom; }, null, { timeout: 240000 });
  console.log('in', JSON.stringify(await page.evaluate(() => window.herdrWorld.voyage.report().cabin)));
  await wait(2500);
  const r = await page.evaluate(() => new Promise((done) => {
    let frames = 0;
    let worst = 0;
    const start = performance.now();
    let last = start;
    const tick = (now) => {
      frames += 1;
      worst = Math.max(worst, now - last);
      last = now;
      if (now - start < 5000) requestAnimationFrame(tick);
      else done({ fps: +(frames / ((now - start) / 1000)).toFixed(1), worst: +worst.toFixed(1), tris: window.herdrWorld.renderer.info.render.triangles, calls: window.herdrWorld.renderer.info.render.calls });
    };
    requestAnimationFrame(tick);
  }));
  console.log('FPS Falcon: corridor', JSON.stringify(r));
};
