// The Manta's landing gear, shot from where the camera of each gear frame stands (refs/manta/board.md:
// 18 the nose leg close from ahead and to port, 19 a main leg and its door from ahead and inboard,
// 20 head-on and low under the nose, 21 a main door side-on with the wheels under it), and the same
// hull from straight below with the gear down and with it folded away, so the shut bays show.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" g-manta-gear.mjs <outdir>
//
// Copy it into the rig beside run.mjs. Every view is in the hull's own coordinates (+z the nose, +x
// port). The camera is held by wrapping the page's render, in this page only; the other ships and
// whatever of the hangar stands in the way are hidden. Nothing is sent to the bridge.
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const SHIP = 'manta';
const VIEWS = [
  { n: '18', eye: [1.5, 0.85, 8.3], look: [-0.15, 0.62, 5.5], fov: 58, size: [900, 600] },
  { n: '19', eye: [2.3, 0.5, 1.2], look: [3.7, 0.95, -2.4], fov: 62, size: [900, 600] },
  { n: '20', eye: [0, 1.25, 12.5], look: [0, 0.85, 4.5], fov: 50, size: [900, 600] },
  { n: '21', eye: [8.2, 1.05, -2.3], look: [3.6, 1.0, -2.3], fov: 42, size: [900, 600] },
  { n: 'below-down', eye: [0, -12, 0.5], look: [0, 1, 0.5], up: [0, 0, 1], fov: 55, size: [900, 600], bare: true },
  { n: 'below-up', eye: [0, -12, 0.5], look: [0, 1, 0.5], up: [0, 0, 1], fov: 55, size: [900, 600], bare: true, up_: true },
  { n: 'side-up', eye: [14, 1.2, 1.0], look: [0, 1.4, 0.5], fov: 50, size: [900, 600], bare: true, up_: true },
];

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || 'out');
  mkdirSync(dir, { recursive: true });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1200);
  await page.evaluate((id) => {
    const w = window.herdrWorld;
    const s = w.sorties.list().find((entry) => entry.id === id);
    const craft = w.sorties.craft(s.key).craft;
    craft.updateMatrixWorld(true);
    w.gearShots = { craft, home: craft.matrixWorld.clone(), hidden: [] };
    for (const el of document.body.querySelectorAll('*')) if (el !== document.getElementById('view') && !el.contains(document.getElementById('view'))) el.style.visibility = 'hidden';
    const { camera, renderer } = w;
    const place = () => {
      const p = w.gearShots.pin;
      if (!p) return;
      const V = camera.position.constructor;
      camera.position.copy(new V(...p.eye));
      camera.up.set(...(p.up ?? [0, 1, 0])).normalize();
      camera.lookAt(new V(...p.look));
      camera.up.set(0, 1, 0);
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
    };
    const pre = w.voyage.prerender;
    w.voyage.prerender = (r) => {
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
  }, SHIP);

  for (const view of VIEWS) {
    await page.setViewportSize({ width: view.size[0], height: view.size[1] });
    await page.evaluate((v) => {
      const w = window.herdrWorld;
      const G = w.gearShots;
      const { craft, home } = G;
      for (const o of G.hidden) o.visible = true;
      G.hidden = [];
      const own = new Set();
      craft.traverse((o) => own.add(o));
      // Gear down or folded: the leg groups shown or hidden, the ground equipment with them.
      craft.traverse((o) => {
        if (o.userData?.gear || o.userData?.ground) o.visible = !v.up_;
      });
      w.scene.traverse((o) => {
        if (own.has(o) || !(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.visible) return;
        const box = new o.position.constructor();
        if (v.bare) {
          o.visible = false;
          G.hidden.push(o);
          return;
        }
        o.geometry?.computeBoundingBox?.();
        if (!o.geometry?.boundingBox) return;
        const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
        if (b.max.y <= 0.05) return;                                  // the deck stays
        const c = b.getCenter(box);
        const local = craft.worldToLocal(c.clone());
        if (Math.abs(local.x) < 14 && local.z > -10 && local.z < 16) {
          o.visible = false;
          G.hidden.push(o);
        }
      });
      for (const s of w.sorties.list()) {
        const made = s.key && w.sorties.craft(s.key)?.craft;
        if (made && made !== craft && made.visible) {
          made.visible = false;
          G.hidden.push(made);
        }
      }
      const V = w.camera.position.constructor;
      const at = (p) => new V(...p).applyMatrix4(home).toArray();
      const dir = (p) => new V(...p).transformDirection(home).toArray();
      G.pin = { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov };
    }, view);
    await wait(1200);
    const data = await page.evaluate(() => new Promise((done) => {
      window.herdrWorld.grab = done;
      setTimeout(() => done(null), 15000);
    }));
    if (!data) throw new Error(`FAILED: no frame drawn for ${view.n}`);
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log('shot', file);
  }
  await page.evaluate(() => {
    const w = window.herdrWorld;
    w.gearShots.craft.traverse((o) => {
      if (o.userData?.gear || o.userData?.ground) o.visible = true;
    });
  });
};
