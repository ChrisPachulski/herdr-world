// Matched shots of the Milano's cockpit (frames 20 to 28 of refs/milano/board.md): the owner dropped
// into the cockpit, the camera held where each frame's camera stands, looking where it looks, and a
// pair made of the frame (left) and our shot (right). Then seated at the helm: the view out through
// the canopy, the throttles, the jump and orbit through the canopy, and home. Frame 28 is taken from
// outside, beside the canopy on the berth. Also the frame rate seated at the helm.
//
//   BERTH=milano PORT=<port> UNCAP=1 node run.mjs "" <this file> <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. Pairs go to PAIRS (default ../pairs beside the rig), the
// frames are read from REFS (default ../../refs/milano). The camera is held by wrapping the page's
// render, in this page only; nothing is written to the bridge.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { rep, until, closePanel } from './common.mjs';

const SHIP = 'milano';
const RIG = process.cwd();                                                    // run.mjs is run from the rig
const { docked } = await import(pathToFileURL(path.join(RIG, 'w-milano.mjs')).href);
const REFS = process.env.REFS || path.join(RIG, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(RIG, '..', 'pairs');
const { DECK, ROOF } = await import(path.join(process.env.LANE, 'world/ships/milano/plan.js'));
const W = 1410;                                                               // the frames' 2.35 to 1
const H = 600;

// Inside the hatch bay, in the room's coordinates (the hull's). `stand` is where the feet are put,
// so the bay is the zone drawn. Frame 18 looks down at the hatch from behind a climber; 19 up at the
// ceiling's hoses; 36 along the bay to the hex door.
const INSIDE = [
  { n: '18', stand: [-1.2, DECK, 5.4], eye: [-1.25, DECK + 1.55, 5.45], look: [-1.25, DECK - 0.1, 6.5], fov: 62, note: 'the belly hatch; no crew modelled' },
  { n: '18b', stand: [-1.2, DECK, 5.4], eye: [-1.25, DECK + 0.9, 5.7], look: [-1.25, DECK + 1.0, 7.5], fov: 62, note: 'the door on its hinge and the frame' },
  { n: '19', stand: [-1.0, DECK, 5.6], eye: [-0.5, DECK + 1.9, 5.0], look: [-1.3, ROOF - 0.3, 6.6], fov: 66, note: 'the bay ceiling; the frame is the wreck' },
  { n: '36', stand: [-1.2, DECK, 6.8], eye: [-0.4, DECK + 1.55, 7.2], look: [-1.9, DECK + 1.0, 4.6], fov: 62, note: 'the hex door from the bay' },
  { n: '36b', stand: [-1.5, DECK, 3.6], eye: [-2.2, DECK + 1.5, 3.2], look: [-1.5, DECK + 1.0, 4.8], fov: 62, note: 'the hex door from the lounge, shut' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});
const unbare = (page) => page.evaluate(() => {
  for (const el of document.body.querySelectorAll('*')) el.style.visibility = '';
});

// Hold the camera at a view from now on, put in place before every picture drawn with it.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    camera.position.set(...p.eye);
    camera.lookAt(new V(...p.look));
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

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  return { eye: at(v.eye), look: at(v.look), fov: v.fov };
}, [SHIP, view]);

// The font for the pairs' labels.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, labelled.
function pair(n, ours, note) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n.replace(/[a-z]$/, '')}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '22', '-splice', '0x40', '-annotate', '+0+8', text];
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${ref.replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', 'x600', ...label(note ? `ours ${n} (${note})` : `ours ${n}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// A picture of the world read off the canvas in the frame it is drawn.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 20000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 20 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(RIG, '..', 'ours'));
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  const dropped = await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'hatch'), SHIP);
  console.log('dropped', dropped, JSON.stringify((await until(page, (r) => r.zone === 'hatch', 60000)).zone));
  await press('ways-hatch');
  await wait(3000);
  console.log('ajar', JSON.stringify((await rep(page)).ajar));
  for (const view of wanted(INSIDE)) {
    await pin(page, null);
    const facing = Math.atan2(-(view.look[0] - view.eye[0]), -(view.look[2] - view.eye[2]));
    await page.evaluate(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand, facing]);
    await wait(700);
    await pin(page, view);
    if (process.env.PROBE) {
      console.log('probe', JSON.stringify(await page.evaluate(() => {
        const w = window.herdrWorld;
        const c = w.camera;
        const V = c.position.constructor;
        const d = new V();
        c.getWorldDirection(d);
        const out = [];
        const q = new V();
        for (const dist of [1.8, 2.4, 3.0, 3.6]) {
          const t = c.position.clone().add(d.clone().multiplyScalar(dist));
          w.scene.traverse((o) => {
            if (!o.isMesh || !o.visible || !o.geometry) return;
            o.geometry.computeBoundingSphere();
            const sp = o.geometry.boundingSphere;
            q.copy(sp.center).applyMatrix4(o.matrixWorld);
            const r = sp.radius * o.matrixWorld.getMaxScaleOnAxis();
            if (q.distanceTo(t) < r + 0.2 && r < 3) out.push([dist, o.geometry.type, o.name, o.material.type, +r.toFixed(2), o.parent && o.parent.name]);
          });
        }
        return out.slice(0, 60);
      })));
    }
    await closePanel(page);
    await bare(page);
    await wait(1200);
    made.push([view.n, await snap(page, dir, view.n), view.note]);
  }
  for (const [n, file, note] of made) console.log('pair', pair(n, file, note));
};
