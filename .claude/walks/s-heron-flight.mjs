// The Heron's flight deck, shot from where each cockpit frame of the reference board stands
// (refs/heron/board.md, frames 26 to 33): from the back of the deck over the seat (26), the panel
// beside the canopy from the seat (27), the wide view from the aft corner (28), the ground through
// the chin window (29), the view from the seat (30), the seat from in front (32) and from the side
// (33); the seat from aft, the jump seat, a chin window's sill, the overhead, the racks and the
// suit. Then the frame rate standing and seated, and, with FLY=1, the burn through the canopy.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "drop=heron:flight" s-heron-flight.mjs <outdir>
//
// Copy beside the rig's common.mjs to run (the rig's README).
import path from 'node:path';
import { rep, until, key, fps, closePanel } from './common.mjs';

const plan = await import(path.join(process.env.LANE, 'world/ships/heron/plan.js'));
const { DECKS, HELM } = plan;
const F = DECKS.flight;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = (name) => !ONLY || ONLY.has(name);

// The yaw and pitch that look from an eye at a point.
const aim = (eye, at) => [Math.atan2(-(at[0] - eye[0]), -(at[2] - eye[2])), Math.atan2(at[1] - eye[1], Math.hypot(at[0] - eye[0], at[2] - eye[2]))];

export default async ({ page, wait, shot, press, stand, face }) => {
  await page.waitForFunction(() => window.herdrWorld?.voyage?.drive?.()?.zone, null, { timeout: 150000 }).catch(() => {});
  let r = await rep(page);
  if (r.zone !== 'flight') {
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
    await page.click('#enter-go').catch(() => {});
    await page.evaluate(() => window.herdrWorld.voyage.drop('heron', 'flight'));
    r = await until(page, (x) => x.zone === 'flight', 120000);
  }
  console.log('in', JSON.stringify({ zone: r.zone, where: r.where, feet: r.feet }));
  await wait(2500);
  await closePanel(page);
  // Standing, round the deck.
  const standing = [
    ['26-aft', [0, F, -1.6], [0, F + 1.25, 1.6]],
    ['28-corner', [-1.05, F, -1.5], [0.4, F + 0.95, 1.6]],
    ['32-seat-front', [0.35, F, 0.72], [0, F + 0.75, -0.45]],
    ['33-seat-side', [0.85, F, 0.35], [0, F + 0.85, -0.3]],
    ['seat-back', [0.2, F, -1.0], [0, F + 0.9, -0.3]],
    ['jump-seat', [-0.55, F, -0.15], [-1.6, F + 0.8, -1.0]],
    ['sill', [0.55, F, 0.75], [1.12, F + 0.15, 1.7]],
    ['racks-port', [-0.35, F, 0.45], [-1.6, F + 1.05, 0.7]],
    ['racks-stbd', [0.55, F, 0.35], [1.6, F + 1.15, 0.55]],
    ['suit', [0.35, F, -0.35], [1.85, F + 1.15, -0.85]],
    ['overhead', [-0.5, F, 0.3], [0, F + 2.6, 0.75]],
  ];
  for (const [name, at, to] of standing) {
    if (!want(name)) continue;
    await stand(at, 0);
    await wait(500);
    const [yaw, pitch] = aim([at[0], at[1] + 1.7, at[2]], to);
    await face(yaw, pitch);
    await wait(700);
    await shot(`flight-${name}`);
  }
  if (want('fps')) {
    await stand([-0.75, F, -0.75], 0);
    await wait(400);
    await face(Math.PI, -0.1);
    await wait(1500);
    await fps(page, 'Heron: flight deck standing, from the spawn');
  }
  // Seated at the helm.
  await press('helm');
  await wait(2200);
  await closePanel(page);
  const seated = await rep(page);
  console.log('seated', seated.sitting);
  const eye = HELM.eye;
  const sitting = [
    ['30-seat', [0, F + 0.62, 20]],
    ['27-panel-left', [0.3, F + 0.89, 1.33]],
    ['29-chin', [1.07, F + 0.55, 2.04]],
    ['shelf', [0, F + 0.8, 1.15]],
    ['sight', [0, F + 2.4, 0.75]],
    ['right', [-1.6, F + 1.1, 0.8]],
  ];
  // A seated head turns only by the keys; for a shot the camera is turned to a point just before
  // each frame is drawn instead, from where the seat put it.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const render = w.renderer.render.bind(w.renderer);
    w.renderer.render = (scene, cam) => {
      if (cam === w.camera && window.flightHold) {
        cam.lookAt(...window.flightHold);
        cam.updateMatrixWorld(true);
      }
      return render(scene, cam);
    };
  });
  console.log('seated eye', JSON.stringify(await page.evaluate(() => window.herdrWorld.camera.position.toArray().map((v) => +v.toFixed(3)))));
  for (const [name, to] of sitting) {
    if (!want(name)) continue;
    await page.evaluate((at) => (window.flightHold = at), to);
    await wait(700);
    await shot(`flight-${name}`);
    // The same without the seat's sessions list over the console's lower left.
    if (name === '30-seat') {
      const panel = await page.addStyleTag({ content: '#panel, #cockpit { visibility: hidden !important; }' });
      await wait(300);
      await shot(`flight-${name}-bare`);
      await panel.evaluate((n) => n.remove()).catch(() => {});
    }
  }
  await page.evaluate(() => (window.flightHold = null));
  if (want('fps')) {
    await wait(1200);
    await fps(page, 'Heron: seated at the helm');
  }
  // Where the seated frame's draw calls go: all of it, then with the screen dark, then with the
  // windows dark too (the room alone).
  if (want('diag')) {
    const split = (what) => page.evaluate((w) => {
      const scene = window.herdrWorld.voyage.scene();
      scene.traverse((o) => {
        if (o.userData?.outside && (w === 'all' || o.userData.outside === w)) o.visible = false;
      });
    }, what);
    await split('screen');
    await wait(800);
    await fps(page, 'Heron: seated, the screen dark');
    await split('all');
    await wait(800);
    await fps(page, 'Heron: seated, the room alone');
    await page.evaluate(() => window.herdrWorld.voyage.scene().traverse((o) => {
      if (o.userData?.outside) o.visible = true;
    }));
  }
  if (process.env.FLY === '1') {
    await face(Math.PI, Math.atan2(-0.58, 20.3));
    await key(page, 'KeyT');
    await until(page, (x) => x.phase === 'lift', 20000);
    await wait(4000);
    await shot('flight-lift');
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
    await wait(2000);
    await shot('flight-burn-climb');
    await wait(3500);
    await shot('flight-burn-cruise');
    await wait(4000);
    await shot('flight-burn-brake');
    await face(...aim(eye, [1.07, F + 0.55, 2.04]));
    await wait(600);
    await shot('flight-burn-chin');
  }
  console.log('final', JSON.stringify(await rep(page)));
};
