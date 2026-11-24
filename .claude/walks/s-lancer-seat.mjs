// Matched shots of the Lancer's ejection seat: for each seat frame of the reference board
// (refs/lancer frames 25, 28, 30, 32 and 33), the camera put where that frame's camera stands,
// in the cockpit, and a pair made of the frame (left) and our shot (right). Frames 32 and 33 show
// a seat out of its aircraft, so for them everything of the room but the seat is hidden. Two more
// shots have no frame: the seat seen from the seat's own eye, looking down at the pan, and the
// helmet on the sill.
//
//   BERTH=lancer PORT=<port> UNCAP=1 node run.mjs "" <this file> <ours dir>
//
// The room is boarded with voyage.drop onto the sill with the canopy open; the camera is held at a
// view in the room's coordinates (the hull's: +z the nose, +x the pilot's left) by wrapping the
// page's render, in this page only. Pairs go to PAIRS (default <ours dir>/pairs), the frames are
// read from REFS (default ~/herdr-ships/refs/lancer).
import path from 'node:path';
import os from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pair, frame } from './pairkit.mjs';

const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', 'lancer');

// Each view: n (a frame's number, or a name), eye, look, fov (vertical), bare (the seat alone).
const VIEWS = [
  { n: '25', eye: [0.50, 3.80, 1.85], look: [-0.10, 2.55, 2.75], fov: 62, note: 'down into the cockpit over the port sill' },
  { n: '28', eye: [0.52, 3.70, 1.35], look: [0.0, 2.55, 2.55], fov: 58, note: 'from above and behind the port sill' },
  { n: '30', eye: [0.50, 3.05, 2.30], look: [0.05, 2.70, 1.80], fov: 60, note: 'the port side of the seat in its tub, from over the sill' },
  { n: '32', eye: [0.55, 2.95, 3.25], look: [0.0, 2.72, 2.0], fov: 45, bare: true, note: 'the seat alone, from ahead and to its left' },
  { n: '33', eye: [-0.45, 3.45, 3.20], look: [0.0, 2.55, 2.05], fov: 50, bare: true, note: 'the seat alone, from ahead, right and above' },
  { n: 'pan', eye: [0.0, 3.02, 2.03], look: [0.0, 2.28, 2.62], fov: 62, note: 'from the seated eye, looking down at the pan' },
  { n: 'helmet', eye: [0.10, 3.25, 2.25], look: [0.42, 2.86, 1.66], fov: 50, note: 'the helmet on the sill' },
];

export default async ({ page, wait, shot, evalIn, where, press }) => {
  const dir = path.resolve(process.argv[4] || 'ours');
  const out = process.env.PAIRS || path.join(dir, 'pairs');
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'lancer' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  console.log('dropped', await evalIn(() => window.herdrWorld.voyage.drop('lancer', 'sill')));
  await wait(4000);
  const r = await where();
  console.log('where', JSON.stringify({ mode: r.mode, where: r.where, zone: r.zone, feet: r.feet }));
  console.log('ajar', await evalIn(() => window.herdrWorld.voyage.drive().ajar), 'phase', await evalIn(() => window.herdrWorld.voyage.drive().phase));
  console.log('camera', JSON.stringify(await evalIn(() => window.herdrWorld.camera.position.toArray())));

  // Hold the camera at a view, in the room's own coordinates, before every picture of the room.
  await evalIn(() => {
    const w = window.herdrWorld;
    const { camera, renderer, voyage } = w;
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, cam) => {
      const v = w.seatPin;
      if (v && cam === camera && scene === voyage.scene()) {
        camera.position.set(...v.eye);
        camera.up.set(0, 1, 0);
        camera.lookAt(...v.look);
        camera.fov = v.fov;
        camera.near = 0.02;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        // The seat alone: every mesh of the room that does not lie wholly about the seat hidden.
        const keep = { min: [-0.62, 1.70, 1.40], max: [0.62, 3.50, 2.95] };
        if (w.seatGround === undefined) w.seatGround = scene.background;
        scene.background = v.bare ? w.seatGrey : w.seatGround;
        scene.traverse((o) => {
          if (!o.isMesh) return;
          if (o.userData.seatShown === undefined) o.userData.seatShown = o.visible;
          if (!v.bare) {
            o.visible = o.userData.seatShown;
            return;
          }
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
          const inside = ['x', 'y', 'z'].every((k, i) => b.min[k] >= keep.min[i] && b.max[k] <= keep.max[i]);
          o.visible = o.userData.seatShown && inside;
        });
      }
      const done = render(scene, cam);
      if (v && cam === camera && scene === voyage.scene() && w.seatGrab) {
        const take = w.seatGrab;
        w.seatGrab = null;
        take(renderer.domElement.toDataURL('image/png'));
      }
      return done;
    };
  });
  await evalIn(async () => {
    const { THREE } = await import('/storyboard/rig.js');
    window.herdrWorld.seatGrey = new THREE.Color('#A7ABAF');
  });

  for (const view of VIEWS) {
    const ref = /^\d+$/.test(view.n) ? frame(REFS, view.n) : null;
    const high = 700;
    await page.setViewportSize({ width: Math.round(high * (ref?.aspect ?? 1.6)), height: high });
    await evalIn((v) => { window.herdrWorld.seatPin = v; }, view);
    await wait(1200);
    const data = await page.evaluate(() => new Promise((done) => { window.herdrWorld.seatGrab = done; }));
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log('shot', file);
    if (ref) console.log('pair', pair(view.n, file, { refs: REFS, out, right: `ours ${view.n}: ${view.note}` }));
  }
  await evalIn(() => { window.herdrWorld.seatPin = null; });

  // The seat worked as the owner works it: pointed at from the sill, sat in, stood up from.
  const sat = await press('lancer-seat');
  await wait(2500);
  const s = await where();
  console.log('seat pressed', sat, 'mode', s.mode, 'sitting', JSON.stringify(s.sitting ?? null));
};
