// Matched shots of the Lancer's cockpit: for each cockpit frame of the reference board (refs/lancer
// frames 25 to 36), the camera put where that frame's camera stands, in the room, and a pair made of
// the frame (left) and our shot (right). Then three shots with no frame: the panel from the seated
// eye in flight (the HUD's symbology and the screens painting), the left console from over the
// throttle, and the right console from over the stick.
//
//   BERTH=lancer PORT=<port> UNCAP=1 node run.mjs "" <this file> <ours dir>
//
// The room is boarded with voyage.drop onto the sill; the camera is held at a view in the room's
// coordinates (the hull's: +z the nose, +x the pilot's left) by wrapping the page's render, in this
// page only. Pairs go to PAIRS (default <ours dir>/pairs), the frames are read from REFS (default
// ~/herdr-ships/refs/lancer).
import path from 'node:path';
import os from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pair, frame } from './pairkit.mjs';

const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', 'lancer');

// Each view: n (a frame's number, or a name), eye, look, fov (vertical).
const VIEWS = [
  { n: '25', eye: [0.75, 3.95, 1.75], look: [0, 2.6, 2.75], fov: 62, note: 'down into the cockpit over the port sill' },
  { n: '26', eye: [0.45, 3.35, 2.05], look: [-0.05, 2.55, 2.9], fov: 55, note: 'the panel from over the port sill' },
  { n: '27', eye: [-0.15, 3.0, 2.25], look: [-0.15, 2.5, 2.85], fov: 60, note: 'the right screen and the stick, close' },
  { n: '28', eye: [1.0, 4.0, 1.2], look: [0, 2.7, 2.7], fov: 50, note: 'from above and behind the port sill' },
  { n: '29', eye: [0.75, 3.25, 2.0], look: [0, 2.8, 3.2], fov: 60, note: 'the panel and the glare shield, wide' },
  { n: '31', eye: [0.05, 2.95, 2.25], look: [0, 2.55, 2.9], fov: 55, note: 'the panel close' },
  { n: '34', eye: [0, 3.02, 2.03], look: [0.32, 3.38, 3.3], fov: 70, note: 'from the seat, up and left at the arch and mirror' },
  { n: '35', eye: [0.1, 4.6, 2.3], look: [0, 2.3, 2.3], fov: 60, note: 'straight down into the tub' },
  { n: '36', eye: [0.05, 3.6, 1.8], look: [0, 2.6, 2.9], fov: 60, note: 'over the headbox at the panel' },
  { n: 'helm', eye: [0, 3.02, 2.03], look: [0, 2.78, 3.4], fov: 62, note: 'from the seated eye on the deck' },
  { n: 'left', eye: [0.1, 3.25, 2.0], look: [0.4, 2.45, 2.3], fov: 55, note: 'the left console and the throttle' },
  { n: 'right', eye: [0.0, 3.25, 2.0], look: [-0.4, 2.45, 2.35], fov: 55, note: 'the right console, the stick and the arm rest' },
];

export default async ({ page, wait, evalIn, where }) => {
  const dir = path.resolve(process.argv[4] || 'ours');
  const out = process.env.PAIRS || path.join(dir, 'pairs');
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'lancer' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  console.log('dropped', await evalIn(() => window.herdrWorld.voyage.drop('lancer', 'sill')));
  await wait(4000);
  const r = await where();
  console.log('where', JSON.stringify({ mode: r.mode, where: r.where, zone: r.zone, feet: r.feet, ajar: r.ajar }));

  // Hold the camera at a view, in the room's own coordinates, before every picture of the room.
  await evalIn(() => {
    const w = window.herdrWorld;
    const { camera, renderer, voyage } = w;
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, cam) => {
      const v = w.roomPin;
      if (v && cam === camera && scene === voyage.scene()) {
        camera.position.set(...v.eye);
        camera.up.set(0, 1, 0);
        camera.lookAt(...v.look);
        camera.fov = v.fov;
        camera.near = 0.02;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
      }
      const done = render(scene, cam);
      if (v && cam === camera && scene === voyage.scene() && w.roomGrab) {
        const take = w.roomGrab;
        w.roomGrab = null;
        take(renderer.domElement.toDataURL('image/png'));
      }
      return done;
    };
  });

  for (const view of VIEWS) {
    const ref = /^\d+$/.test(view.n) ? frame(REFS, view.n) : null;
    const high = 700;
    await page.setViewportSize({ width: Math.round(high * (ref?.aspect ?? 1.6)), height: high });
    await evalIn((v) => { window.herdrWorld.roomPin = v; }, view);
    await wait(1200);
    const data = await page.evaluate(() => new Promise((done) => { window.herdrWorld.roomGrab = done; }));
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log('shot', file);
    if (ref) console.log('pair', pair(view.n, file, { refs: REFS, out, right: `ours ${view.n}: ${view.note}` }));
  }
  await evalIn(() => { window.herdrWorld.roomPin = null; });
};
