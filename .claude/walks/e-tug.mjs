// The Tug's way on and off, as an owner does it who knows nothing of the ship: look at it and
// board, then only hold W; no F, no turning. From the aisle, from either side and from the stern
// quarter: where the glide takes the eye (never into or under the hull), how long to the landing, how long
// from there to inside, and what is asked on arriving. Then Esc from the room and from up on the
// landing: each sets the owner down on the hangar deck, outside the hull.
//
//   cd <dir>/rig && SHOT_HUD=1 BERTH=tug PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/e-tug.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { until, rep } = await import(pathToFileURL(path.join(process.cwd(), 'common.mjs')).href);
const { HULL, LEVEL, STAIRWELL } = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/tug/plan.js')).href);
// Where the owner stands to board: [x, z] in the ship's coordinates, and whether Esc is pressed
// from the landing (or else from the room).
const FROM = [['front', 1, 26, false], ['port', 12.5, 9, true], ['starboard', -12.5, 9, false], ['quarter', -12.5, -5, true]];

export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  const failed = [];
  const need = (ok, words) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${words}`);
    if (!ok) failed.push(words);
  };
  for (const [name, x, z, early] of FROM) {
    const began = await page.evaluate(([at, hull, level, slot]) => {
      const { sorties, walker, camera, voyage } = window.herdrWorld;
      const found = sorties.list().find((entry) => entry.id === 'tug' && entry.state === 'docked');
      if (!found) return false;
      const { craft } = sorties.craft(found.key);
      craft.updateWorldMatrix(true, false);
      const V = camera.position.constructor;
      walker.go(craft.localToWorld(new V(at[0], 2.3, at[1])), craft.localToWorld(new V(0, 4, 3)), 0);
      window.tugEye = { in: [], steps: 0, watch: true, start: performance.now() };
      const look = () => {
        if (!window.tugEye.watch) return;
        const p = craft.worldToLocal(camera.position.clone());
        const box = Math.abs(p.x) < hull.half && p.z > hull.stern && p.z < hull.bow && p.y < level.deck;
        const open = p.x > slot.x0 - 0.05 && p.x < slot.x1 + 0.05 && p.z > slot.z0 - 0.2;
        window.tugEye.steps += 1;
        if (box && !open) window.tugEye.in.push(p.toArray().map((v) => +v.toFixed(2)));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      return voyage.board(found.key);
    }, [[x, z], HULL, LEVEL, STAIRWELL]);
    need(began, `${name}: boards`);
    if (!began) continue;
    await wait(1400);
    await shot(`e-tug-${name}-1-glide`);
    const stood = await until(page, (r) => r.where === 'room', 90000, 60);
    const eye = await page.evaluate(() => {
      window.tugEye.watch = false;
      window.tugEye.ms = Math.round(performance.now() - window.tugEye.start);
      return window.tugEye;
    });
    console.log(`GLIDE ${name} ${eye.ms} ms, ${eye.steps} pictures`);
    need(stood.where === 'room' && stood.zone === 'cab', `${name}: carried in one move into the cab, no key pressed`);
    need(!eye.in.length, `${name}: the eye stays out of and from under the hull (${eye.in.length} pictures in it ${JSON.stringify(eye.in.slice(0, 3))})`);
    await wait(500);
    await shot(`e-tug-${name}-2-arrived`);
    await page.keyboard.press('Escape');
    const off = await until(page, (r) => r.vmode === 'base', 8000, 100);
    need(off.vmode === 'base', `${name}: Esc gets off`);
    await wait(2000);
    const down = await page.evaluate(() => {
      const { sorties, camera } = window.herdrWorld;
      const found = sorties.list().find((entry) => entry.id === 'tug');
      return sorties.craft(found.key).craft.worldToLocal(camera.position.clone()).toArray();
    });
    need(down[1] < 2.6 && down[2] > HULL.fender && down[2] < 14.6, `${name}: Esc sets down on the hangar deck, clear of the hull (${down.map((v) => v.toFixed(1))})`);
    await shot(`e-tug-${name}-4-off`);
  }
  console.log(failed.length ? `ENTRY FAILED (${failed.length})` : 'ENTRY PASSED');
};
