// The Iron Giant ride as the owner sees it, recorded on a fixed clock: the page's clock is stepped
// a thirtieth of a second each frame drawn, whatever the frame costs, and every EVERY-th frame
// (default 9, 0.3 s) is read off the canvas with what the voyage is doing. The approach and his
// kneel, up his fingers into the palm, the lift to the shoulder, the seat, the take-off, the burn,
// orbit, home, the landing, and being set down again.
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-giant-ride.mjs <outdir>
//
// Frames go to <outdir>/rec/<n>.jpg with <outdir>/rec/labels.tsv.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked } from './w-irongiant.mjs';

const SHIP = 'irongiant';
const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/irongiant/plan.js')).href);
const { PAD, TIP, KNUCKLE_Z } = P;
const at = (x, z, y = 0) => [x, y, z];
const EVERY = Number(process.env.EVERY || 9);

export default async ({ page, wait, evalIn, press }) => {
  const dir = path.join(path.resolve(process.argv[4]), 'rec');
  mkdirSync(dir, { recursive: true });
  const tsv = path.join(dir, 'labels.tsv');
  writeFileSync(tsv, 'n\tsec\tstep\tphase\tflight\tzone\twhere\tsitting\twatch\tcam\n');
  let n = 0;
  let step = 'start';
  await page.setViewportSize({ width: 960, height: 600 });
  await docked(page);
  // The fixed clock, and the recorder in the page's render.
  await evalIn((every) => {
    const w = window.herdrWorld;
    const raf = window.requestAnimationFrame.bind(window);
    let shown = null;
    let frames = 0;
    w.rec = { on: false, list: [], every, sec: 0 };
    window.requestAnimationFrame = (draw) => raf((stamp) => {
      if (shown === null) shown = stamp;
      shown += 1000 / 30;
      draw(shown);
    });
    const { renderer, camera } = w;
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, cam) => {
      const done = render(scene, cam);
      if (cam === camera) {
        frames += 1;
        if (w.rec.on) w.rec.sec += 1 / 30;
        if (w.rec.on && frames % w.rec.every === 0) {
          const d = w.voyage.drive();
          const r = w.voyage.report();
          const c = camera.getWorldPosition(camera.position.clone());
          w.rec.list.push({ img: renderer.domElement.toDataURL('image/jpeg', 0.72), sec: w.rec.sec, phase: d.phase, flight: +(d.flight ?? 0).toFixed(2), zone: r.cabin?.zone ?? d.zone, where: r.cabin?.where, sitting: r.cabin?.sitting, watch: r.watch ?? '', cam: [c.x, c.y, c.z].map((v) => v.toFixed(1)).join(',') });
        }
      }
      return done;
    };
  }, EVERY);
  const flush = async () => {
    const got = await evalIn(() => window.herdrWorld.rec.list.splice(0));
    for (const f of got) {
      const name = String(n).padStart(4, '0');
      writeFileSync(path.join(dir, name + '.jpg'), Buffer.from(f.img.split(',')[1], 'base64'));
      appendFileSync(tsv, [name, f.sec.toFixed(2), step, f.phase, f.flight, f.zone, f.where, f.sitting, f.watch, f.cam].join('\t') + '\n');
      n += 1;
    }
  };
  const mark = async (s) => {
    await flush();
    step = s;
    console.log('step', s, 'at frame', n);
  };
  const recording = (on) => evalIn((o) => { window.herdrWorld.rec.on = o; }, on);
  // Flushed every few seconds while it waits, so the page never holds many pictures.
  const hold = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await wait(Math.min(2000, end - Date.now()));
      await flush();
    }
  };
  const waitFor = async (pred, ms) => {
    const end = Date.now() + ms;
    for (;;) {
      const r = await until(page, pred, Math.min(3000, Math.max(0, end - Date.now())));
      await flush();
      if (!r.timedOut || Date.now() >= end) return r;
    }
  };

  // Recorded from the moment of boarding: straight into his palm, the carry starts as the beam ends.
  await recording(true);
  await mark('1-board');
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  if (process.env.ONLY_BOARD) {
    await hold(9000);
    await flush();
    console.log('frames', n);
    return;
  }
  await mark('1-approach');
  await walkTo(page, at(PAD[0], TIP.z + 1.0), { label: 'tips' });
  await hold(5000);
  await mark('2-into-palm');
  await route(page, [at(PAD[0], TIP.z - 0.3), at(PAD[0], KNUCKLE_Z + 0.2), at(PAD[0], PAD[2])], { label: 'fingers', tol: 0.25 });
  const inHand = await waitFor((r) => r.where === 'room' && !r.beaming, 15000);
  console.log('in hand', inHand.where, inHand.zone);
  await hold(2500);
  await walkTo(page, at(PAD[0] - 0.45, KNUCKLE_Z - 0.2), { label: 'off pad', tol: 0.18 });
  await mark('3-lift');
  await press('ig-lift');
  const up = await waitFor((r) => r.zone === 'shoulder' && !r.going, 30000);
  console.log('on the shoulder', up.zone);
  await hold(3000);
  await mark('4-seat');
  // Boarded by the beam, the carry already sits the owner on the shoulder; a click on its hand-hold
  // there would stand them up again.
  if (!(await rep(page)).sitting) await press('ig-shoulder');
  await waitFor((r) => !!r.sitting, 8000);
  await closePanel(page);
  await hold(3000);
  await mark('5-takeoff');
  await press('ig-fly');
  await waitFor((r) => r.phase === 'jump', 90000);
  await mark('6-burn');
  await waitFor((r) => r.phase === 'orbit', 90000);
  await hold(2500);
  await closePanel(page);
  await mark('7-home');
  await press('ig-home');
  await waitFor((r) => r.phase === 'drop' || r.phase === 'land', 120000);
  await mark('8-landing');
  await waitFor((r) => r.phase === 'docked', 120000);
  await hold(3000);
  await closePanel(page);
  await mark('9-setdown');
  // Home, the owner is back on his shoulder; up from the seat first if they sit, by its own
  // hand-hold, as a click there does.
  if ((await rep(page)).sitting) await press('ig-shoulder');
  await waitFor((r) => !r.sitting, 6000);
  await hold(1200);
  await press('ig-down');
  await waitFor((r) => r.zone === 'hand' && !r.going, 30000);
  await waitFor((r) => r.where === 'porch' && !r.beaming, 15000);
  await hold(3000);
  await recording(false);
  await flush();
  console.log('frames', n);
  console.log('final', JSON.stringify(await rep(page)));
};
