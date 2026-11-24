// Close shots of the Arwing's berth (berth.js): the green scissor-lift work platform from outboard
// and from ahead, the padded lip and bumper on the nose's shoulder, the tanks and the service cart
// off the right bow, and the berth as the owner first sees it from where boarding brings them to
// stand. The camera is held at each view in the hull's coordinates, as p-arwing.mjs holds it; the
// other ships are hidden, the hangar is left as it is. The berth is this page's own (w-arwing.mjs).
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-arwing-berth.mjs <outdir>
//
// ONLY=<name,name,...> shoots only those views.
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { docked } from './w-arwing.mjs';

const SHIP = 'arwing';
const { PORCH } = await import(path.join(process.env.LANE, 'world/ships/arwing/plan.js'));

// The views, in the hull's coordinates (+z the nose, +x the pilot's left, the deck y = 0).
const VIEWS = [
  { n: 'berth-porch', eye: PORCH.stand, look: [1.2, 1.6, 2.0], fov: 62 },
  { n: 'berth-lift-outboard', eye: [8.6, 2.6, 5.8], look: [3.0, 1.5, 2.3], fov: 50 },
  { n: 'berth-lift-fore', eye: [2.9, 1.9, 7.6], look: [2.5, 1.5, 2.3], fov: 56 },
  { n: 'berth-lip', eye: [1.9, 3.5, 4.4], look: [0.8, 2.4, 2.3], fov: 50 },
  { n: 'berth-tanks', eye: [-3.0, 2.6, 2.0], look: [-8.2, 1.0, -5.6], fov: 55 },
  { n: 'berth-cart', eye: [-2.4, 1.7, 9.4], look: [-4.4, 0.6, 6.2], fov: 52 },
  { n: 'berth-deck', eye: [9.0, 9.0, 16.5], look: [-1.0, 0.0, 3.0], fov: 60 },
];

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  for (const other of sorties.list()) {
    const made = other.key === s.key ? null : sorties.craft(other.key)?.craft;
    if (made) made.visible = false;
  }
  return { eye: at(v.eye), look: at(v.look), fov: v.fov };
}, [SHIP, view]);

// Hold the camera at a view: put in place before every picture, after everything else has moved
// it; a picture asked for is read off the canvas straight after the world is drawn into it.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    camera.position.set(...p.eye);
    camera.lookAt(new camera.position.constructor(...p.look));
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// Every HTML overlay hidden: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || 'out');
  mkdirSync(dir, { recursive: true });
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    await pin(page, await toWorld(page, view));
    await bare(page);
    await wait(1400);
    const data = await page.evaluate(() => new Promise((done) => {
      window.herdrWorld.grab = done;
      setTimeout(() => done(null), 20000);
    }));
    if (!data) throw new Error(`FAILED: no frame drawn for ${view.n} in 20 s`);
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  }
};
