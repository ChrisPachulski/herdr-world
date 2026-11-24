// The Twinhull's pod, shot: dropped onto the flight deck, the camera held where each of the pod's
// reference frames stands (the hatch from above, 22; beside and behind the seat, 25 and 26; the
// wide view from aft, 29; up at the overhead console, 30; the aft station, 31; the side console,
// 32; from the seat, 33; the lockers, 36), each shot put beside its frame; then the controls pointed
// at from where the owner would reach them, the cabin lights put out from the overhead switch and on
// again, the aft monitor switched off and on, and the frame rate looking forward and aft.
//
//   BERTH=twinhull PORT=<port> UNCAP=1 node run.mjs "" s-twinhull-cockpit.mjs <outdir>
//
// ONLY=<name,name,...> takes only those shots (22, 25, ..., controls, fps). Every measure is
// twinhull/plan.js's, read from the lane the bridge serves.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { until, fps, closePanel } from './common.mjs';

const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/twinhull/plan.js')).href);
const { LAYOUT, HELM, POD } = P;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const REFS = process.env.REFS || path.join(process.cwd(), '..', '..', 'refs', 'twinhull', 'frames');   // the reference frames
const PAIRS = process.env.PAIRS || path.join(process.cwd(), '..', 'pairs');                       // where the matched pairs go
const [HX, HZ] = LAYOUT.hatch.at;

// Each frame's camera in the pod: eye, look and field of view, in the room's coordinates.
const VIEWS = [
  { n: '22', eye: [HX + 0.05, POD + 1.45, HZ - 0.95], look: [HX, POD - 0.3, HZ + 0.1], fov: 70, note: 'the floor hatch from above' },
  { n: '25', eye: [0.62, POD + 1.25, 3.35], look: [-0.15, POD + 0.5, 4.75], fov: 80, note: 'beside the seat, looking forward' },
  { n: '26', eye: [0.3, POD + 1.5, 2.45], look: [0, POD + 0.7, 4.6], fov: 70, note: 'behind the seat' },
  { n: '29', eye: [0, POD + 1.6, 1.65], look: [0, POD + 0.85, 4.7], fov: 75, note: 'one seat, from aft' },
  { n: '30', eye: [0.1, POD + 1.05, 2.75], look: [0, POD + 1.9, 3.75], fov: 70, note: 'up at the overhead console' },
  { n: '31', eye: [0.15, POD + 1.45, 0.95], look: [0, POD + 0.9, LAYOUT.aftWall], fov: 78, note: 'the aft station' },
  { n: '32', eye: [-0.35, POD + 1.35, 3.0], look: [-1.15, POD + 0.75, 3.55], fov: 62, note: 'the starboard console' },
  { n: '33', eye: HELM.eye, look: [0, HELM.eye[1] - 0.25, 9.0], fov: 75, note: 'from the seat' },
  { n: '36', eye: [-0.35, POD + 1.45, 0.75], look: [1.2, POD + 0.75, -0.6], fov: 68, note: 'the port lockers' },
];

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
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

// The frame (left) and our shot (right), each 600 px high under its label, side by side.
function pair(n, ours, note) {
  const face = font();
  const name = existsSync(REFS) ? readdirSync(REFS).find((f) => f.startsWith(`${n}-`)) : null;
  if (!name || !existsSync(ours)) return null;
  const ref = path.join(REFS, name);
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const half = (file, words) => ['(', '-size', '900x72', '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${words}`, '(', file, '-resize', 'x600', ')', '-gravity', 'center', '-append', ')'];
  execFileSync('magick', [...half(ref, `reference ${path.basename(ref, '.jpg')}`), ...half(ours, `ours ${n} (${note})`), '-background', '#111111', '+append', '-quality', '88', out]);
  return out;
}

// Hold the camera at a view in the room until let go (null), put in place each time the world is
// drawn, after the room has placed it.
const hold = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer } = w;
  w.held = v;
  if (w.heldFov === undefined) w.heldFov = camera.fov;
  if (!v && camera.fov !== w.heldFov) {
    camera.fov = w.heldFov;
    camera.updateProjectionMatrix();
  }
  if (w.holdWrapped) return;
  w.holdWrapped = true;
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    const h = w.held;
    if (h && cam === camera) {
      camera.position.set(...h.eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(...h.look);
      if (camera.fov !== h.fov) {
        camera.fov = h.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
    }
    return render(scene, cam);
  };
}, view);

export default async ({ page, wait, shot, press, stand, look, evalIn, where, point }) => {
  const want = (name) => !ONLY || ONLY.has(name);
  const dir = path.resolve(process.argv[4] || '.');
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'twinhull' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await evalIn(() => window.herdrWorld.voyage.drop('twinhull', 'flightdeck')));
  const inside = await until(page, (r) => r.zone === 'pod', 120000);
  console.log('in', JSON.stringify(inside));
  await wait(2500);
  await page.addStyleTag({ content: 'body > *:not(#view):not(:has(#view)) { visibility: hidden !important; }' });
  await stand([0, POD, 2.2]);
  await closePanel(page);

  for (const view of VIEWS) {
    if (!want(view.n)) continue;
    await hold(page, view);
    await wait(900);
    const file = await shot(`pod-${view.n}`);
    console.log('pair', pair(view.n, file, view.note));
  }
  await hold(page, null);

  if (want('controls')) {
    // Each control pointed at from where the owner stands to reach it: [part, stand, look].
    const reach = [
      ['twinhull-pilot-seat', [-0.75, POD, 2.95], [0, POD + 0.7, 3.62]],
      ['twinhull-throttle', [-0.75, POD, 3.05], [-0.56, POD + 0.75, 3.87]],
      ['twinhull-lift', [0.35, POD, 2.9], [0.45, POD + 0.5, 3.7]],
      ['twinhull-nav', [-0.3, POD, 3.0], [0.55, POD + 0.9, 4.6]],
      ['twinhull-screen', [-0.3, POD, 3.0], [0, POD + 0.9, 4.6]],
      ['twinhull-hatch', [HX, POD, HZ - 0.7], [HX, POD, HZ]],
      ['twinhull-cabin-lights', [-0.45, POD, 3.1], [-0.22, LAYOUT.overhead.y, 3.765]],
      ['twinhull-aft-monitor', [0.4, POD, -0.6], [0.55, POD + 1.35, -1.68]],
      ['twinhull-jump-seat', [-0.4, POD, 0.6], [-1.1, POD + 0.6, 0.6]],
    ];
    for (const [part, at, toward] of reach) {
      await stand(at);
      await look(toward);
      await wait(500);
      const got = await point(part);
      console.log('point', part, JSON.stringify(got?.pointing ?? null));
    }
    const lamps = () => evalIn(() => {
      const found = [];
      for (const name of ['zone:cabin', 'zone:middeck']) window.herdrWorld.voyage.scene().getObjectByName(name)?.traverse((o) => {
        if (o.isPointLight) found.push(Number(o.intensity.toFixed(2)));
      });
      return found;
    });
    console.log('lamps below before', JSON.stringify(await lamps()));
    await stand([-0.45, POD, 3.1]);
    await look([-0.22, LAYOUT.overhead.y, 3.765]);
    await press('pod-cabin-lights');
    await wait(900);
    console.log('lamps below after the switch', JSON.stringify(await lamps()));
    await shot('pod-cabin-switch-off');
    await press('pod-cabin-lights');
    await wait(900);
    console.log('lamps below after again', JSON.stringify(await lamps()));
    await stand([0.4, POD, -0.6]);
    await look([0.55, POD + 1.2, -1.68]);
    await press('pod-aft-monitor');
    await wait(700);
    await shot('pod-aft-monitor-off');
    await press('pod-aft-monitor');
    await wait(700);
    await shot('pod-aft-monitor-on');
    await stand([0.2, POD, 2.6]);
    await look([-0.56, POD + 0.75, 3.87]);
    await press('pod-throttle');
    await wait(300);
    await shot('pod-throttle-moving');
    await wait(1500);
    await press('pod-lift');
    await wait(500);
    await shot('pod-lift-moving');
    await wait(1500);
  }

  if (want('fps')) {
    await stand([0, POD, 1.6]);
    await look([0, POD + 0.9, 4.7]);
    await wait(1500);
    await fps(page, 'Twinhull: flight deck, looking forward');
    await look([0, POD + 0.9, LAYOUT.aftWall]);
    await wait(1000);
    await fps(page, 'Twinhull: aft station, looking aft');
  }
  console.log('final', JSON.stringify(await where()));
};
