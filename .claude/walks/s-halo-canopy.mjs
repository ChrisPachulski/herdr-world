// The Halo's canopy shot from where the cameras of its reference frames stood (refs/halo/board.md):
// shut from above and ahead (29) and from the side (02), from the porch shut and open, open from
// the port bow (21, 22) and from beside the starboard sill (28), the cameras level with the cockpit
// as the frames' were; then in the room, the canopy shut, from the seat (33), the head level and
// raised to the bow (34). Then the pairs, the reference left and ours right.
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" s-halo-canopy.mjs <outdir>
//
// Copy it into the rig first: it reads common.mjs beside it. PAIRS names the folder the pairs go
// to (default <outdir>/pairs); ONLY a comma list of shot names. NOPORTAL=1 leaves the doorway's
// box out of the shots round the hull: it shows the room as seen from the owner's own eye, so
// from a camera put elsewhere it lies out of place.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { until, key, board } from './common.mjs';

const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', 'halo', 'frames');

// name, the reference frame it is set beside, where: 'hull' (a camera in the ship's metres round
// the berthed hull), 'porch' (the owner's own view), 'seat' (the seat's own view, the head raised
// by holding the cursor at the top edge `up` milliseconds).
const SHOTS = [
  { name: 'c29', ref: '29-canopy-outside-close.jpg', kind: 'hull', at: [1.2, 10.5, 8.5], look: [0, 6.0, 1.8], fov: 42 },
  { name: 'c02', ref: '02-side-profile-landed-skids.jpg', kind: 'hull', at: [-7.5, 7.1, 1.8], look: [0, 6.95, 1.8], fov: 40 },
  { name: 'c-porch', kind: 'porch' },
  { name: 'o-porch', kind: 'porch', open: true },
  { name: 'o21', ref: '21-canopy-open-rear-hinge.jpg', kind: 'hull', open: true, at: [3.6, 6.9, 6.2], look: [0, 7.3, 1.2], fov: 50 },
  { name: 'o22', ref: '22-canopy-open-colour.jpg', kind: 'hull', open: true, at: [1.9, 7.4, 4.4], look: [0, 7.4, 1.0], fov: 60 },
  { name: 'o28', ref: '28-over-sill-into-seat.jpg', kind: 'hull', open: true, at: [-1.3, 7.7, 2.3], look: [0.2, 7.2, 0.7], fov: 60 },
  { name: 's33', ref: '33-pilots-eye-scope.jpg', kind: 'seat', up: 0 },
  { name: 's33-up', ref: '34-cockpit-wide-canopy-bow.jpg', kind: 'seat', up: 320 },
];

export default async ({ page, wait, shot, press }) => {
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const want = (s) => !only || only.has(s.name);
  console.log('board', JSON.stringify(await board(page, wait, 'halo')));
  await wait(1500);
  await page.addStyleTag({ content: '#cockpit, #orbit, #tags, #skip, #link, #compass, #crosshair, #new-space, #control-tip, #panel, #keys { visibility: hidden !important; }' });
  // A camera put in the ship's metres (round the hull) or the room's, just before each frame is
  // drawn, so whatever placed the camera this frame is overruled.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const found = w.sorties.list().find((s) => s.id === 'halo');
    w.__halo = w.sorties.craft(found.key).craft;
    w.__fov = w.camera.fov;
    const r = w.renderer;
    const draw = r.render.bind(r);
    const V = w.camera.position.constructor;
    const Q = w.camera.quaternion.constructor;
    r.render = (scene, cam) => {
      const s = window.__cam;
      if (s && cam === w.camera) {
        const craft = w.__halo;
        if (s.room) {
          cam.position.set(...s.at);
          cam.up.set(0, 1, 0);
          cam.lookAt(new V(...s.look));
        } else {
          craft.updateWorldMatrix(true, false);
          cam.position.copy(craft.localToWorld(new V(...s.at)));
          cam.up.set(0, 1, 0).applyQuaternion(craft.getWorldQuaternion(new Q()));
          cam.lookAt(craft.localToWorld(new V(...s.look)));
        }
        if (cam.fov !== s.fov) {
          cam.fov = s.fov;
          cam.updateProjectionMatrix();
        }
        cam.updateMatrixWorld();
        // The doorway's box shows the room as drawn from the owner's own eye, not this camera's,
        // so with NOPORTAL it is left out of the shot rather than shown out of place.
        if (s.noPortal && !s.room) {
          const hidden = [];
          scene.traverse((o) => {
            if (o.isMesh && o.visible && o.renderOrder === -1 && o.material?.isShaderMaterial && o.geometry?.type === 'BoxGeometry') hidden.push(o);
          });
          for (const o of hidden) o.visible = false;
          const out = draw(scene, cam);
          for (const o of hidden) o.visible = true;
          return out;
        }
      }
      return draw(scene, cam);
    };
  });
  const setCam = (s) => page.evaluate((c) => { window.__cam = c; }, { ...s, noPortal: !!process.env.NOPORTAL });
  const clearCam = () => page.evaluate(() => {
    const w = window.herdrWorld;
    window.__cam = null;
    w.camera.up.set(0, 1, 0);
    w.camera.fov = w.__fov;
    w.camera.updateProjectionMatrix();
  });
  const taken = [];
  const take = async (s) => {
    taken.push({ ...s, file: await shot(s.name) });
  };

  // ---- outside: shut, then open ----
  for (const open of [false, true]) {
    if (open) {
      await key(page, 'KeyF');
      const opened = await until(page, (r) => r.ajar >= 0.99, 20000);
      console.log('opened', !opened.timedOut);
      await wait(600);
    }
    for (const s of SHOTS.filter((x) => (x.kind === 'hull' || x.kind === 'porch') && !!x.open === open && want(x))) {
      if (s.kind === 'hull') await setCam(s);
      await wait(700);
      await take(s);
      await clearCam();
    }
  }

  // ---- in the room, the canopy shut ----
  const inRoom = SHOTS.filter((x) => (x.kind === 'room' || x.kind === 'seat') && want(x));
  if (inRoom.length) {
    const went = await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'));
    console.log('in the room', went);
    await wait(800);
    await press('halo-canopy');
    const shut = await until(page, (r) => r.ajar <= 0.01, 20000);
    console.log('shut', !shut.timedOut);
    await wait(500);
    for (const s of inRoom.filter((x) => x.kind === 'room')) {
      await setCam({ ...s, room: true });
      await wait(700);
      await take(s);
      await clearCam();
    }
    const seats = inRoom.filter((x) => x.kind === 'seat');
    if (seats.length) {
      await press('halo-seat');
      await until(page, (r) => r.sitting === 'halo-seat', 15000);
      await wait(1500);
      await key(page, 'Escape').catch(() => {});
      await page.evaluate(() => {
        const close = document.getElementById('panel-close');
        if (close && close.offsetParent) close.click();
        document.activeElement?.blur?.();
      });
      await wait(800);
      for (const s of seats) {
        if (s.up) {
          await page.mouse.move(640, 2);
          await wait(s.up);
          await page.mouse.move(640, 400);
        }
        await wait(700);
        await take(s);
      }
    }
  }
  pairs(taken.filter((s) => s.ref), process.env.PAIRS || path.join(path.dirname(taken[0]?.file ?? '.'), 'pairs'));
};

// The pairs: the reference frame left, ours right, both 600 px high, each half labelled.
function pairs(list, dir) {
  mkdirSync(dir, { recursive: true });
  const fonts = [process.env.FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:\\Windows\\Fonts\\arial.ttf'];
  const font = fonts.find((f) => f && existsSync(f));
  for (const s of list) {
    const ref = path.join(REFS, s.ref);
    if (!existsSync(ref) || !existsSync(s.file)) continue;
    const half = (file, label) => ['(', file, '-resize', 'x600', '-background', '#15181C', '-gravity', 'North', '-splice', '0x34', ...(font ? ['-font', font] : []), '-fill', '#F2F4F6', '-pointsize', '19', '-annotate', '+0+7', label, ')'];
    const out = path.join(dir, `${s.name}.jpg`);
    execFileSync('magick', [...half(ref, `reference ${s.ref.replace(/\.jpg$/, '')}`), ...half(s.file, `ours ${s.name}`), '+append', '-quality', '88', out]);
    console.log(`pair ${out}`);
  }
}
