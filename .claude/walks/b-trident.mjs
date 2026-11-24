// The Trident boarded as the owner boards it: look at it, press F, hold W. From ahead in the aisle
// and from off each bow: seconds to the porch, seconds until the hatch and ladder take the feet,
// seconds until the owner is in the airlock, the sharpest swing of the view, the toast shown on
// arriving and any moment the eye was inside the hull on the way up. Then out again: on foot, Esc
// from the room and Esc from the porch. Pictures keep the prompts (SHOT_HUD=1), to see the glitches.
//
//   PORT=<port> UNCAP=1 SHOT_HUD=1 BERTH=trident node run.mjs "" b-trident.mjs <outdir>
import path from 'node:path';

const { HATCH, LADDER, BLOCK, TIMING } = await import(path.join(process.env.LANE, 'world/ships/trident/plan.js'));
const STARTS = { ahead: [0, 19], port: [12, 10], starboard: [-12, 10] };   // where the owner looks at it from, in the hull's x and z

const berthed = (page) => page.evaluate(() => {
  const found = window.herdrWorld.sorties.list().find((s) => s.id === 'trident' && s.state === 'docked');
  if (!found) return null;
  const t = window.herdrWorld.sorties.track(found.key);
  return { key: found.key, at: [t.at.x, t.at.y, t.at.z], fwd: [t.forward.x, t.forward.z] };
});
const sample = (page, berth) => page.evaluate(({ at, fwd }) => {
  const { camera, voyage } = window.herdrWorld;
  const r = voyage.report();
  const look = camera.getWorldDirection(camera.position.clone());
  const dx = camera.position.x - at[0];
  const dz = camera.position.z - at[2];
  const toast = document.getElementById('toast');
  return {
    t: performance.now(),
    mode: r.mode,
    cabin: r.cabin?.mode,
    where: r.cabin?.where,
    x: dx * fwd[1] - dz * fwd[0],
    y: camera.position.y - at[1],
    z: dx * fwd[0] + dz * fwd[1],
    look: [look.x, look.y, look.z],
    ajar: voyage.drive()?.ajar ?? 0,
    toast: toast && !toast.hidden ? toast.textContent : '',
  };
}, berth);
const swing = (a, b) => (Math.acos(Math.min(1, a.look[0] * b.look[0] + a.look[1] * b.look[1] + a.look[2] * b.look[2])) * 180) / Math.PI;

export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'trident' && s.state === 'docked'), null, { timeout: 90000 });
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  const berth = await berthed(page);
  const settle = async () => {
    for (let i = 0; i < 6; i += 1) {
      if ((await sample(page, berth)).mode === 'base') return;
      await page.keyboard.press('Escape');
      await wait(1100);
    }
  };
  for (const [name, [x, z]] of Object.entries(STARTS)) {
    await settle();
    await page.evaluate(({ at, fwd, x: across, z: ahead }) => {
      const { camera, walker } = window.herdrWorld;
      const V = camera.position.constructor;
      walker.go(new V(at[0] + across * fwd[1] + ahead * fwd[0], 0, at[2] - across * fwd[0] + ahead * fwd[1]), new V(at[0], 2.6, at[2]), 0);
    }, { ...berth, x, z });
    await wait(1000);
    await shot(`board-${name}-0-look`);
    const start = await sample(page, berth);
    if (!(await page.evaluate((key) => window.herdrWorld.voyage.board(key), berth.key))) {
      console.log('BOARD FAILED', name);
      continue;
    }
    await page.keyboard.down('KeyW');
    const got = { swing: 0, jump: 0, inside: 0, toast: '' };
    const when = {};
    let last = start;
    let walked = false;
    for (let i = 0; i < 400; i += 1) {
      await wait(40);
      const now = await sample(page, berth);
      const s = +((now.t - start.t) / 1000).toFixed(2);
      if (now.cabin === 'seated' && when.porch === undefined) {
        when.porch = s;
        got.toast = now.toast;
        await shot(`board-${name}-1-porch`);
        await page.keyboard.up('KeyW');
        await page.keyboard.down('KeyW');
      }
      if (when.porch !== undefined && now.ajar >= TIMING.walk && when.open === undefined) {
        when.open = s;
        await shot(`board-${name}-2-open`);
      }
      if (when.porch === undefined) {
        if (Math.abs(now.x) < BLOCK.half && now.z < BLOCK.front && now.z > BLOCK.back && now.y > BLOCK.belly) got.inside += 1;
        const dt = (now.t - last.t) / 1000;
        if (dt > 0.02) got.swing = Math.max(got.swing, Math.round(swing(last, now) / dt));
        got.jump = Math.max(got.jump, +Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z).toFixed(2));
      }
      last = now;
      if (now.where === 'room') {
        when.room = s;
        walked = true;
        break;
      }
    }
    await page.keyboard.up('KeyW');
    await wait(700);
    await shot(`board-${name}-3-aboard`);
    console.log(`${walked ? 'REACHED' : 'NOT REACHED'}  board from ${name}`, JSON.stringify({ when, ...got, at: [last.x, last.y, last.z].map((v) => +v.toFixed(2)) }));
    if (!walked) continue;
    const before = await sample(page, berth);
    if (name === 'ahead') {
      await page.evaluate(() => { const { feet } = window.herdrWorld.voyage.drive(); feet.yaw = Math.PI; feet.pitch = 0; });
      await page.keyboard.down('KeyW');
      for (let i = 0; i < 100; i += 1) {
        await wait(50);
        const now = await sample(page, berth);
        if (now.where === 'porch' && now.z > LADDER.foot + 0.6) break;
      }
      await page.keyboard.up('KeyW');
      await wait(500);
      await shot('exit-walked-1-deck');
      console.log('EXIT on foot', JSON.stringify(await sample(page, berth)));
      const porch = await sample(page, berth);
      await page.keyboard.press('Escape');
      await wait(700);
      const deck = await sample(page, berth);
      await shot('exit-walked-2-released');
      console.log('EXIT Esc from the porch', JSON.stringify({ mode: deck.mode, jump: +Math.hypot(deck.x - porch.x, deck.y - porch.y, deck.z - porch.z).toFixed(2), swing: Math.round(swing(porch, deck)) }));
    } else {
      await page.keyboard.press('Escape');
      await wait(250);
      await shot(`exit-${name}-1-leaving`);
      await wait(1300);
      const deck = await sample(page, berth);
      await shot(`exit-${name}-2-deck`);
      console.log('EXIT Esc from the room', name, JSON.stringify({ mode: deck.mode, at: [deck.x, deck.y, deck.z].map((v) => +v.toFixed(2)), swing: Math.round(swing(before, deck)), hatch: HATCH.x }));
    }
  }
};
