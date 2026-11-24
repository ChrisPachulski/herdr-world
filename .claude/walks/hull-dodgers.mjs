// Matched shots of Duck Dodgers' hull as built now: one picture of our hull for each hull frame of
// the reference board (refs/dodgers/board.md), the camera put in the hull's own metres (+z the nose,
// +y up, +x port) where the frame's camera stands. Only the camera moves, for the moment of each shot.
//   BERTH=dodgers PORT=<port> UNCAP=1 node run.mjs "" hull-dodgers.mjs <outdir>     (ONLY=01,02 for some)
import path from 'node:path';
import { board, fps } from './common.mjs';

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const SHOTS = [
  ['01', { at: [-5.8, 3.4, 6.5], look: [-1.5, 3.6, 5.3], fov: 50 }],
  ['02', { at: [32, 4.2, 2.5], look: [0, 4.4, 2.5], fov: 40 }],
  ['03', { at: [9, 3.6, -14], look: [3, 3.6, -6], fov: 50, burn: true }],
  ['04', { at: [5, 17, -15], look: [0, 3.6, -2], fov: 60 }],
  ['05', { at: [14, 1, -24], look: [0, 3.6, 0], fov: 40 }],
  ['06', { at: [6, 1.2, -13], look: [2.8, 3.4, -6.5], fov: 60 }],
  ['07', { at: [3.5, 3.4, -15], look: [3.8, 3.4, -8.5], fov: 55 }],
  ['08', { at: [-4, -10, 8], look: [0, 3.6, 2], fov: 45, lift: 12 }],
  ['09', { at: [2.4, 0.2, 3.4], look: [0, 1.3, 5.6], fov: 55, lift: 8 }],
  ['10', { at: [-2.6, 0.3, 8.2], look: [0, 1.3, 5.6], fov: 55, lift: 8 }],
  ['11', { at: [-3.8, 5.6, -7.2], look: [-1.3, 4.3, -7.1], fov: 55 }],
  ['13', { at: [-5, 2.2, 18.5], look: [0, 3.4, 12], fov: 55 }],
  ['40', { at: [10, 7.5, -12], look: [0, 4, 0], fov: 55, burn: true }],
];

export default async ({ page, wait, shot, evalIn }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log('board', JSON.stringify(await board(page, wait, 'dodgers')));
  await wait(1200);
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'dodgers' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__others = world.sorties.list().filter((e) => e.key !== s.key).map((e) => world.sorties.craft(e.key)?.craft).filter(Boolean);
    window.__shot = null;
    const cam = world.camera;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      window.__craft.updateWorldMatrix(true, false);
      window.__craft.localToWorld(at);
      window.__craft.localToWorld(look);
      cam.position.copy(at);
      cam.up.set(0, 1, 0);
      cam.lookAt(look);
      if (want.fov && cam.fov !== want.fov) { cam.fov = want.fov; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
    };
    const pre = world.voyage.prerender;
    world.voyage.prerender = (r) => { apply(); return pre.call(world.voyage, r); };
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (scene, camera) => {
      if (!window.__shot || camera !== cam) return render(scene, camera);
      apply();
      const hidden = window.__others.filter((o) => o.visible);
      hidden.forEach((o) => { o.visible = false; });
      const hull = window.__craft.userData.hull;
      const shown = hull?.visible;
      if (hull) hull.visible = true;
      const out = render(world.scene, camera);
      if (hull) hull.visible = shown;
      hidden.forEach((o) => { o.visible = true; });
      return out;
    };
  });
  const out = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'dodgers', 'hullshots');
  for (const [nn, s] of SHOTS) {
    if (ONLY && !ONLY.has(nn)) continue;
    if (s.lift) await evalIn((y) => { window.__craft.position.y += y; window.__craft.updateMatrixWorld(true); }, s.lift);
    await evalIn((x) => { window.__shot = x; }, s);
    await wait(900);
    await shot(`h${nn}`);
    if (s.lift) await evalIn((y) => { window.__craft.position.y -= y; window.__craft.updateMatrixWorld(true); }, s.lift);
  }
  if (process.env.FPS) {
    for (const [nn, label] of [['02', 'whole hull in profile'], ['40', 'hull from above the flank, near']]) {
      await evalIn((x) => { window.__shot = x; }, SHOTS.find((e) => e[0] === nn)[1]);
      await wait(1000);
      await fps(page, `Dodgers: ${label}`);
    }
  }
  await evalIn(() => { window.__shot = null; });
};
