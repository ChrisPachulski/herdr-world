// Matched shots of Anvil's way aboard (anvil/ramp.js), each paired with its reference frame where
// one matches (refs/anvil/board.md, frames 17 to 23, 29): from the porch, the ramp shut (its
// underside lit) and then lowered with F; from astern with the camera pinned in the hull's
// coordinates, the ramp down (17, 18, 19, 20 at night, 21); up the treads into the bay and, in
// the room, aft to the open doorway (22, 23, 29), the crew chief's station, the jump lamps red
// while the ramp moves and green once it is down, the shut ramp's face from the bay, and the view
// from the crew chief's seat. The lever and the seat are pointed at, not pressed blind.
//
//   cd <dir>/rig && BERTH=anvil PORT=<port> UNCAP=1 node run.mjs "" p-ramp.mjs <ours dir>
//
// Pairs go to PAIRS (default ../pairs beside this rig); the frames are read from REFS.
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { board, closePanel, face, until, rep, route, walkTo, key, fps } from './common.mjs';
import { pair } from './p-anvil.mjs';

const SHIP = 'anvil';
const SILL = -5.2;                                                  // plan.js SILL_Z

// Outside, in the hull's coordinates (+z the nose, the deck y = 0, -x the starboard flank).
const OUTSIDE = [
  { n: '17', eye: [0, 1.8, -19], look: [0, 2.6, -4], fov: 40 },
  { n: '18', eye: [0, 1.1, -10.8], look: [0, 0.6, -6.6], fov: 56 },
  { n: '19', eye: [-3.2, 2.4, -20], look: [0, 3.5, -5], fov: 52 },
  { n: '20', eye: [0, 1.6, -30], look: [0, 3, -3], fov: 34, sky: '#05070C', note: 'the frame is a C-130 at night; the hangar hidden' },
  { n: '21', eye: [-2.6, 2.0, -11.8], look: [0, 2.6, -4], fov: 62, note: 'the frame is a CH-47' },
  { n: 'stern-well', eye: [0.4, 1.4, -9.6], look: [0, 3.0, -6.6], fov: 62 },
];

// In the room (the bay's floor y = 0): where the feet stand and where the eye looks.
const INSIDE = [
  { n: '22', at: [0, 0, -1.2], look: [0, 1.4, -8], fov: 70 },
  { n: '29', at: [0.3, 0, -0.6], look: [0, 1.3, -8], fov: 62, note: 'the frame is a C-130' },
  { n: '23', at: [-0.4, 0, -3.8], look: [0.2, 0.6, -10], fov: 70, note: 'on the berth' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});
const unbare = (page) => page.evaluate(() => {
  for (const el of document.body.querySelectorAll('*')) el.style.visibility = '';
});

// Hold the camera at a view, in the hull's coordinates of the Anvil in the scene being drawn,
// placed before every picture after everything else has moved it; null lets it go.
const pin = (page, view) => page.evaluate(([id, v]) => {
  const w = window.herdrWorld;
  const { camera, renderer } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinFov === undefined) w.pinFov = camera.fov;
  if (!v && camera.fov !== w.pinFov) {
    camera.fov = w.pinFov;
    camera.updateProjectionMatrix();
  }
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const craftIn = (scene) => {
    let found = null;
    scene?.traverse((o) => {
      if (!found && o.userData?.spec?.id === id && o.userData.hull) found = o;
    });
    return found;
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    const p = w.pinned;
    if (cam === camera && p) {
      const craft = craftIn(scene);
      if (craft) {
        craft.updateMatrixWorld(true);
        const V = camera.position.constructor;
        camera.position.copy(craft.localToWorld(new V(...p.eye)));
        camera.up.set(0, 1, 0);
        camera.lookAt(craft.localToWorld(new V(...p.look)));
        if (camera.fov !== p.fov) {
          camera.fov = p.fov;
          camera.updateProjectionMatrix();
        }
        if (p.only) camera.layers.set(31);
        camera.updateMatrixWorld(true);
      }
    }
    const done = render(scene, cam);
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, [SHIP, view]);

// For a frame in the open: everything but the hull and the lights hidden, against its sky.
const sky = (page, colour) => page.evaluate(([id, c]) => {
  const { scene } = window.herdrWorld;
  window.rampHidden ??= [];
  if (!c) {
    for (const o of window.rampHidden) o.visible = true;
    window.rampHidden = [];
    if (window.rampSky) Object.assign(scene, window.rampSky);
    return 0;
  }
  window.rampSky ??= { background: scene.background, fog: scene.fog };
  let craft = null;
  scene.traverse((o) => {
    if (!craft && o.userData?.spec?.id === id && o.userData.hull) craft = o;
  });
  const own = new Set();
  craft?.traverse((o) => {
    own.add(o);
    o.layers.enable(31);
  });
  scene.traverse((o) => {
    if (o.isLight) o.layers.enable(31);
    else if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) {
      o.visible = false;
      window.rampHidden.push(o);
    }
  });
  scene.background = scene.background?.clone?.().set?.(c) ?? null;
  scene.fog = null;
  return window.rampHidden.length;
}, [SHIP, colour]);

// A picture read off the canvas in the frame it is drawn, written to <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 30000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 30 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

const ajar = async (page) => (await rep(page)).ajar ?? 0;
const fovTo = (page, fov) => page.evaluate((f) => {
  const { camera } = window.herdrWorld;
  window.herdrWorld.pinFov ??= camera.fov;
  camera.fov = f ?? window.herdrWorld.pinFov;
  camera.updateProjectionMatrix();
}, fov ?? null);

export default async ({ page, wait, point, press, where }) => {
  const dir = path.resolve(process.argv[4]);
  const made = [];
  const size = (w, h) => page.setViewportSize({ width: w, height: h });
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  await pin(page, null);

  // From the porch, the ramp shut: its underside and the upper door's skin must not read black.
  await size(1200, 800);
  await face(page, [0, 2.4, -6.0], 0.12);
  await wait(1200);
  await bare(page);
  await snap(page, dir, 'porch-shut');
  await unbare(page);

  // F lowers the ramp; the jump lamps' red is caught in the room later, here the floods coming on.
  for (let k = 0; k < 3 && (await ajar(page)) < 0.01; k += 1) {
    await wait(1500);
    await key(page, 'KeyF');
    for (let i = 0; i < 40 && (await ajar(page)) < 0.99; i += 1) await wait(250);
  }
  console.log('ajar', (await ajar(page)).toFixed(2));
  await face(page, [0, 1.6, -4.0], 0.0);
  await wait(800);
  await bare(page);
  await snap(page, dir, 'porch-open');

  // Astern, the camera pinned.
  for (const view of OUTSIDE) {
    await size(view.n.length === 2 ? 1000 : 1200, 640);
    await sky(page, view.sky ?? null);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov, only: !!view.sky });
    await wait(1200);
    const file = await snap(page, dir, view.n);
    if (/^\d+$/.test(view.n)) made.push([view.n, file, { note: view.note ?? null }]);
  }
  await sky(page, null);
  await pin(page, null);
  await unbare(page);
  await size(1280, 800);

  // Up the treads over the sill into the bay.
  console.log('up', JSON.stringify(await route(page, [[0, 0, -7.6], [0, 0, SILL + 0.3]], { label: 'up', tol: 0.15 })));
  console.log('in', JSON.stringify(await walkTo(page, [0, 0, -3.0], { label: 'bay' })));
  console.log('where', JSON.stringify(await where()));

  // Aft to the open doorway, from the frames' places.
  for (const view of INSIDE) {
    await page.evaluate(([at]) => window.herdrWorld.voyage.goTo(at, null), [view.at]);
    await wait(500);
    await face(page, view.look);
    await fovTo(page, view.fov);
    await wait(900);
    await bare(page);
    const file = await snap(page, dir, view.n);
    made.push([view.n, file, { note: view.note ?? null }]);
    await unbare(page);
  }
  await fovTo(page, null);

  // The crew chief's station from the bay, the ramp down: green over the doorway.
  await page.evaluate(() => window.herdrWorld.voyage.goTo([-0.4, 0, -3.3], null));
  await wait(500);
  await face(page, [-1.5, 1.1, -4.6]);
  await wait(900);
  await bare(page);
  await snap(page, dir, 'chief-station');
  await unbare(page);
  await face(page, [0, 2.35, SILL]);
  await wait(700);
  await bare(page);
  await snap(page, dir, 'lamps-down');
  await unbare(page);
  await page.evaluate(() => window.herdrWorld.voyage.goTo([-0.9, 0, -4.0], null));
  await wait(500);
  await face(page, [-1.6, 1.15, -4.45]);
  await wait(700);
  await bare(page);
  await snap(page, dir, 'chief-panel');
  await unbare(page);

  // The lever, pointed at and clicked: the ramp comes up, red flashing over the doorway.
  const lever = await point('anvil-ramp-lever');
  console.log('pointing at the lever:', JSON.stringify(lever));
  console.log(lever?.pointing === 'ramp-lever' ? 'PASS the lever is reached' : 'FAIL the lever is not reached');
  await press('ramp-lever');
  await wait(700);
  console.log('ajar after the lever', (await ajar(page)).toFixed(2));
  await page.evaluate(() => window.herdrWorld.voyage.goTo([0, 0, -2.4], null));
  await face(page, [0, 2.2, SILL]);
  for (let i = 0; i < 6; i += 1) {
    await wait(330);
    const a = await ajar(page);
    if (a > 0.05 && a < 0.95) {
      await bare(page);
      await snap(page, dir, `lamps-moving-${i}`);
      await unbare(page);
    }
  }
  for (let i = 0; i < 40 && (await ajar(page)) > 0.001; i += 1) await wait(250);
  console.log('ajar shut', (await ajar(page)).toFixed(3));
  await wait(600);
  await bare(page);
  await snap(page, dir, 'shut-from-bay');
  await unbare(page);
  await fps(page, 'Anvil: the bay aft, the ramp shut');

  // The jump lamps' test switch, pointed at.
  await page.evaluate(() => window.herdrWorld.voyage.goTo([-0.9, 0, -4.0], null));
  await wait(400);
  await face(page, [-1.6, 1.15, -4.45]);
  await wait(500);
  const test = await point('anvil-ramp-jumplamps');
  console.log('pointing at the test switch:', JSON.stringify(test));
  console.log(test?.pointing === 'ramp-jumplamps' ? 'PASS the test switch is reached' : 'FAIL the test switch is not reached');
  await press('ramp-jumplamps');
  await wait(600);
  await face(page, [0, 2.35, SILL]);
  await wait(500);
  await bare(page);
  await snap(page, dir, 'lamps-test');
  await unbare(page);
  await press('ramp-jumplamps');

  // The crew chief's seat, pointed at and sat in.
  await page.evaluate(() => window.herdrWorld.voyage.goTo([-0.6, 0, -3.6], null));
  await wait(400);
  await face(page, [-1.33, 0.7, -4.55]);
  await wait(500);
  const seat = await point('anvil-ramp-chief-seat');
  console.log('pointing at the seat:', JSON.stringify(seat));
  console.log(seat?.pointing === 'ramp-chief-seat' ? 'PASS the seat is reached' : 'FAIL the seat is not reached');
  await press('ramp-chief-seat');
  await wait(1800);
  await closePanel(page);
  console.log('seated', JSON.stringify(await where()));
  await bare(page);
  await snap(page, dir, 'chief-seated');
  await unbare(page);

  for (const [n, file, opts] of made) console.log('pair', pair(n, file, opts));
};
