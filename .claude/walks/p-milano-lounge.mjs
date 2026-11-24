// Matched shots of the Milano's lounge (frames 29 to 36 of refs/milano/board.md): the owner dropped
// into the lounge, the camera held where each frame's camera stands, looking where it looks, and a
// pair made of the frame (left) and our shot (right). Also the frame rate in the largest view.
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
import { until, closePanel, fps } from './common.mjs';

const SHIP = 'milano';
const RIG = process.cwd();                                                    // run.mjs is run from the rig
const { docked } = await import(pathToFileURL(path.join(RIG, 'w-milano.mjs')).href);
const REFS = process.env.REFS || path.join(RIG, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(RIG, '..', 'pairs');
const { DECK: D } = await import(path.join(process.env.LANE, 'world/ships/milano/plan.js'));
const W = 1410;                                                               // the frames' 2.35 to 1
const H = 600;

// Inside the lounge, in the room's coordinates (the hull's). `stand` is where the feet are put, so
// the lounge is the zone drawn.
const STAND = [0, D, 0.5];
const INSIDE = [
  { n: '29', eye: [1.5, D + 1.3, 2.3], look: [2.65, D + 1.2, 3.7], fov: 50, note: 'no Groot animation; no crew modelled' },
  { n: '30', eye: [0, D + 1.55, -2.7], look: [0, D + 0.9, 4.0], fov: 60 },
  { n: '31', eye: [0.5, D + 1.75, 3.2], look: [-0.3, D + 0.8, -3.0], fov: 66 },
  { n: '32', eye: [0, D + 1.55, 2.3], look: [0, D + 1.3, -4.6], fov: 66 },
  { n: '33', eye: [0, D + 1.5, -1.2], look: [0, D + 1.4, -4.6], fov: 50 },
  { n: '34', eye: [0.3, D + 1.6, 0.4], look: [-0.9, D + 1.7, 3.35], fov: 55 },
  { n: '35', eye: [0.6, D + 1.6, -0.75], look: [-0.9, D + 1.2, 1.3], fov: 55 },
  { n: '36', eye: [-1.0, D + 1.6, 0.6], look: [-2.2, D + 1.0, 4.4], fov: 60 },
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
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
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

  // Into the lounge.
  const dropped = await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'lounge'), SHIP);
  const inside = await until(page, (r) => r.zone === 'lounge', 60000);
  console.log('dropped', dropped, JSON.stringify(inside));
  for (const view of wanted(INSIDE)) {
    await pin(page, null);
    const facing = Math.atan2(-(view.look[0] - view.eye[0]), -(view.look[2] - view.eye[2]));
    await page.evaluate(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [STAND, facing]);
    await wait(600);
    await pin(page, view);
    await closePanel(page);
    await bare(page);
    await wait(1200);
    made.push([view.n, await snap(page, dir, view.n), view.note]);
  }
  await pin(page, null);
  await unbare(page);
  await pin(page, INSIDE[1]);
  await bare(page);
  await wait(800);
  await fps(page, 'Milano: the lounge, the largest view');

  for (const [n, file, note] of made) if (/^\d+$/.test(n)) console.log('pair', pair(n, file, note));
};
