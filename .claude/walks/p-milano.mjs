// Matched shots of the Milano: one picture of our ship for each frame of the reference board
// (refs/milano/board.md), the camera put where it best matches that frame's view. Outside, the
// berthed hull is shot from the frame's angle and framing (posed and lit as the frame shows it: the
// wings raised on the berth, flat or fanned in flight, the pods burning); inside, the owner boards,
// is stood in the frame's room, and the camera is put where the frame's camera stands and looks
// where it looks, in the room's metres (the hull's own: +z the nose, port +x, the main deck at
// y 2.2, the cockpit floor at y 4.85). Each picture is read off the canvas as the world is drawn,
// with no HUD over it, to <ship dir>/ours/<NN>.png; then each pair, the frame left and ours right
// at one height, to <ship dir>/pairs/<NN>.jpg (ffmpeg, as ImageMagick is not on every machine).
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-milano.mjs <ignored>        (ONLY=01,02,25 for those frames)
//
// A Milano the bridge does not berth is berthed in this page only (walk-with-berth.mjs).
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { rep, until, board, key, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
import { kit } from './pairkit.mjs';

const SHIP = 'milano';
const HERE = path.join(os.homedir(), 'herdr-ships');
const SHIP_DIR = process.env.SHIP_DIR || path.join(HERE, SHIP);
const REFS = process.env.REFS || path.join(HERE, 'refs', SHIP);
const OURS = process.env.OUT || path.join(SHIP_DIR, 'ours');
const PAIRS = process.env.PAIRS || path.join(SHIP_DIR, 'pairs');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.trim().padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const SAID = {};                                    // what each of ours shows, the words under its half
const MISSING = {};                                 // frames with nothing of ours to match: what is missing

// Outside, in the hull's metres (+z the nose, port +x, the hangar deck y 0, the belly at 1.85, the
// canopy's crown at 7, the wings out to x +-10.7): [NN, eye, look at, horizontal field of view in
// degrees, { k: pose 0 berth, 0.4 high V, 1 flat, 1.3 blades fanned; burn: pod glow 0..1; sky: a
// colour to draw the hull alone on; up: the picture's up, as a point; said }].
const HULL = [
  ['01', [-8.0, 2.25, 27], [0, 4.75, 2.8], 63, { said: 'both raised wings and the prow from near deck height' }],
  ['02', [-7.2, 8.4, 5.0], [-0.8, 6.1, 7.0], 76, { said: 'port-side glazing, cowl slots and cheek fittings' }],
  ['03', [15.0, 2.27, 10.15], [4.7, 3.9, 4.12], 63, { said: 'the full port marking and the row of wing muzzles' }],
  ['04', [1.5, 58, 10], [0, 4, -0.7], 75, { k: 1.11, up: [0.68, 0, -1], sky: '#565A61', said: 'the complete planform from above, banked across the frame with both tips visible' }],
  ['05', [17, 30, -39], [0, 4.2, 0], 66, { k: 1.25, up: [0.12, 1, 0.13], sky: '#5A5A60', said: 'above and astern, across the wing layers and engine shoulders' }],
  ['06', [0.5, -13, 115], [0, 4.1, 0], 49, { k: 1.3, burn: 1, sky: '#4B4036', said: 'head-on from below with the cruise fan and four intake lights' }],
  ['07', [2, -3, 96], [0, 5.8, 0], 50, { k: 0.4, swivel: 0.78, burn: 1, sky: '#6E6455', said: 'the widened lift fan with the nozzles tilted down' }],
  ['08', [-4, 3.8, 13.5], [-0.3, 6.3, 8.7], 56, { said: 'the canopy from low, ahead and to one side, the hull round it' }],
  ['09', [0.8, 10.7, 21], [0, 5.9, 7.5], 65, { k: 1, said: 'ahead and above the four windshield panes, with cowl and both shoulders' }],
  ['10', [12, -34, 11], [0, 2.9, 0], 84, { k: 1.3, burn: 1, up: [0.7, 0, 1], sky: '#3A4452', said: 'rolled underside with the rings across the belly and wing roots' }],
  ['11', [11, -1, 2], [4.5, 3.6, -2.5], 70, { k: 0.78, burn: 1, sky: '#4A5362', said: 'under the wing root and the pod, from below (hull alone)' }],
  ['14', [3, -13, -97], [0, 5.8, -2], 45, { k: 0.4, swivel: 0.32, burn: 1, sky: '#3C4048', said: 'from far astern and below, with the complete lift fan' }],
  ['17', [14, 9, 20], [0, 4.5, 2], 44, { k: 1.3, burn: 1, sky: '#3A3320', miss: 'the crash landing in a burst of gold light and debris', said: 'the ship in flight, blades fanned, pods lit (hull alone)' }],
  ['28', [-6, 6.2, 5.5], [-1.7, 6.0, 7.6], 46, { said: 'the canopy side pane from outside, the rear stations inside' }],
  ['40', [-5.8, 6.6, 5.9], [-1.1, 5.95, 6.1], 56, { said: 'side canopy frame, with a full rear seat and its controls behind the glass' }],
];

// Inside, in the room's metres. The owner is stood in `area` (the zone drawn is the one the feet are
// in), the camera at `eye` looking at `look`: [NN, area, eye, look, horizontal field of view, { said,
// before: a control to work first, feet: where to stand, if not the area's spawn }].
const INSIDE = [
  ['18', 'bay', [-1.53, 3.9, 5.73], [-1.25, 2.48, 6.62], 108, { said: 'the open hatch, hinge barrel and ladder from standing height', before: 'ways-hatch' }],
  ['19', 'bay', [-1.8, 3.6, 5.6], [-0.9, 4.4, 7.2], 60, { said: 'the bay\'s low ceiling of hoses and conduit (nearest place; no opening to a forest)', miss: 'the forest opening of the Berhert wreck' }],
  ['20', 'cockpit', [0.04, 6.42, 7.62], [0.13, 5.94, 10.5], 115, { said: 'from behind the pilot seats with the rim, visors and flight instruments' }],
  ['21', 'cockpit', [0.17, 6.46, 7.46], [0.10, 6.07, 10.54], 120, { said: 'standing view of the wraparound frame and the central console' }],
  ['22', 'cockpit', [0.1, 6.5, 9.7], [0, 5.9, 5.0], 66, { said: 'from the console looking aft: the front seats, the raised centre seat, the aisle' }],
  ['23', 'cockpit', [0, 6.5, 7.9], [0, 5.7, 9.6], 50, { said: 'the console between the front seats: screens, gauges, switches' }],
  ['24', 'cockpit', [-0.1, 5.9, 9.2], [0.7, 5.6, 8.55], 50, { said: 'the pilot\'s seat rolls and hand grips, close' }],
  ['25', 'cockpit', [0.5, 6.4, 7.9], [0.9, 5.7, 5.9], 62, { said: 'the rear stations from the front' }],
  ['26', 'cockpit', [-0.3, 6.3, 8.0], [-0.3, 5.6, 5.9], 70, { said: 'the rear stations at an angle' }],
  ['27', 'cockpit', [0.68, 6.55, 6.37], [0.06, 5.08, 4.23], 91, { said: 'from the standing bypass toward the pale deck plates and the aft hatch threshold' }],
  ['29', 'lounge', [1.4, 3.7, 2.6], [2.65, 3.2, 3.8], 55, { feet: [1.9, 2.2, 2.4], said: 'Groot\'s pot on the console by the arch' }],
  ['30', 'lounge', [0, 3.6, -3.2], [0, 3.3, 3.0], 74, { feet: [0, 2.2, -2.6], said: 'the lounge forward through the ring frame: table, chairs, the ladder on the far wall' }],
  ['31', 'lounge', [2.15, 3.81, 0.2], [-1.1, 3.25, 0.97], 120, { feet: [1.91, 2.2, 0.40], said: 'across the lounge with a drum, table, screen and the starboard work run' }],
  ['32', 'lounge', [0, 3.7, 3.2], [0, 3.5, -4.6], 72, { feet: [0, 2.2, 0.4], said: 'aft from the table end: both drums and the window of triangles at the end' }],
  ['33', 'lounge', [0, 3.48, -1.65], [0, 3.50, -4.66], 77, { feet: [0, 2.2, -2.6], said: 'the whole aft window, its heavy junctions and the layered view beyond' }],
  ['35', 'lounge', [0.30, 3.9, 0.54], [0.10, 3.43, 3.55], 85, { feet: [0.30, 2.2, 0.54], said: 'a caller on the glass above the post lamp, cups and tablet, with the arch beyond', click: 'milano-holo-screen' }],
  ['36', 'lounge', [-2.02, 3.72, 1.38], [-2.24, 3.29, 4.39], 82, { feet: [-1.9, 2.2, 0.2], said: 'down the work run to the blue door, past the bench, struts and ceiling lamps' }],
  ['37', 'quarters', [1.22, 3.48, 7.60], [1.25, 3.44, 8.4], 107, { said: 'the whole stereo wall, dressing and cubbies from ahead of the roll chair' }],
  ['38', 'quarters', [1.25, 3.5, 7.25], [1.25, 3.45, 8.34], 34, { said: 'the tape deck close: the cassette, the meter, the knobs' }],
  ['39', 'quarters', [2.16, 3.65, 5.47], [0.55, 3.40, 5.64], 104, { said: 'the arch and service lamp beside the red ladder backing in the quarters' }],
];
const HEIGHT = 700;
const aspects = {};
const refOf = (nn) => readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${nn}-`));
const aspect = (nn) => {
  if (aspects[nn]) return aspects[nn];
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', path.join(REFS, 'frames', refOf(nn))], { encoding: 'utf8' });
  const [w, h] = ['pixelWidth', 'pixelHeight'].map((k) => Number(out.match(new RegExp(`${k}: (\\d+)`))[1]));
  return (aspects[nn] = w / h);
};
const vfov = (h, a) => (2 * Math.atan(Math.tan((h * Math.PI) / 360) / a) * 180) / Math.PI;

export default async ({ page, wait, stand, press, point, evalIn, where }) => {
  mkdirSync(OURS, { recursive: true });
  mkdirSync(PAIRS, { recursive: true });
  const taken = [];
  // A Milano to board: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await wait(1500);
  const berthed = await evalIn(() => window.herdrWorld.sorties.list().some((s) => s.id === 'milano' && s.state === 'docked'));
  if (!berthed) {
    await berth(page, SHIP);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'milano' && s.state === 'docked'), null, { timeout: 120000 });
    console.log('berthed a Milano in this page');
  }
  await page.click('#enter-go').catch(() => {});
  await wait(3500);
  const k = kit(page, { ship: SHIP });
  await k.hold();
  await evalIn(() => {
    // The hull's kit (its pose and its burn) is kept on the group the hull was built into.
    window.kitMilano = null;
    window.kitCraft.traverse((o) => { if (!window.kitMilano && o.userData?.milano) window.kitMilano = o.userData.milano; });
  });
  const info = await evalIn(() => ({ milano: !!window.kitMilano, pose: typeof window.kitMilano?.pose, burn: typeof window.kitMilano?.burn }));
  console.log('hull kit', JSON.stringify(info));

  const pose = (kk, burn, swivel = 0) => evalIn(([a, b, c]) => {
    const m = window.kitMilano;
    m?.pose?.(a, c);
    m?.burn?.(b);
  }, [kk, burn, swivel]);
  const gear = (fold) => evalIn(async (f) => {
    try {
      const { setGear } = await import('/world/ships/index.js');
      setGear(window.kitCraft, f);
    } catch (e) { console.log('no gear', e.message); }
  }, fold);

  // 1. The berthed hull, from outside.
  for (const [nn, eye, look, hfov, o] of HULL) {
    if (!want(nn)) continue;
    const a = aspect(nn);
    await k.size(a, HEIGHT);
    await pose(o.k ?? 0, o.burn ?? 0, o.swivel);
    if (o.sky) await gear(1);
    const view = { eye, look, up: o.up, fov: vfov(hfov, a), frame: 'hull', sky: o.sky, near: 0.1 };
    await k.clear(view);
    await k.pin(view);
    await wait(700);
    await k.snap(path.join(OURS, `${nn}.png`));
    taken.push(nn);
    SAID[nn] = o.said;
    if (o.miss) MISSING[nn] = o.miss;
    await k.restore();
    if (o.sky) await gear(0);
    await pose(0, 0);
  }

  // 2. Board, and shoot the rooms. (The kit's wrapper round the draw is put in even when no hull shot ran.)
  await k.pin(null);
  const insideWanted = INSIDE.some(([nn]) => want(nn));
  if (insideWanted) {
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    await evalIn(() => {
      const w = window.herdrWorld;
      const { camera } = w;
      // The camera of a room shot is held at the room's own metres, in place of the walker's.
      w.pinPlace = () => {
        const p = w.pinned;
        if (!p || !p.room) return;
        const V = camera.position.constructor;
        camera.position.set(...p.eye);
        camera.up.set(0, 1, 0);
        camera.lookAt(new V(...p.look));
        if (camera.fov !== p.fov || camera.near !== 0.05) {
          camera.fov = p.fov;
          camera.near = 0.05;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld(true);
      };
    });
    const opened = new Set();
    for (const [nn, area, eye, look, hfov, o] of INSIDE) {
      if (!want(nn)) continue;
      const a = aspect(nn);
      await k.size(a, HEIGHT);
      const yaw = Math.atan2(-(look[0] - eye[0]), -(look[2] - eye[2]));
      await evalIn(() => { window.herdrWorld.pinned = null; });
      const ok = await stand(o.feet ?? area, yaw);
      if (!ok) console.log(`  ${nn}: could not stand in ${area}`);
      await wait(900);
      if (o.before && !opened.has(o.before)) {
        await press(o.before);
        opened.add(o.before);
        await until(page, (r) => r.ajar >= 0.97, 8000);
      }
      await evalIn((v) => { window.herdrWorld.pinned = v; }, { room: true, eye, look, fov: vfov(hfov, a) });
      await wait(1100);
      if (o.click) {
        const target = await point(o.click);
        if (target?.pointing !== 'deck-holo' || !target.screen) throw new Error(`Cannot point at the holo display for ${nn}`);
        await page.mouse.click(...target.screen);
        await page.waitForFunction(() => {
          const screen = window.herdrWorld.voyage.scene().getObjectByName('milano-holo-screen');
          return screen.children[0].visible === false && screen.children[1].visible === true;
        });
      }
      await k.snap(path.join(OURS, `${nn}.png`));
      taken.push(nn);
      SAID[nn] = o.said;
      if (o.miss) MISSING[nn] = o.miss;
    }
    await evalIn(() => { window.herdrWorld.pinned = null; });
  }

  // 3. The pairs, the frame left and ours right, both 600 high, each under its label.
  const FONT = ['/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(existsSync);
  const tmp = path.join(os.tmpdir(), `milano-pair-${process.pid}`);
  mkdirSync(tmp, { recursive: true });
  const half = (i, name, text, label) => {
    const f = path.join(tmp, `${name}.txt`);
    writeFileSync(f, text);
    return `[${i}]scale=-2:600,pad=iw:676:0:76:color=#111111,drawtext=fontfile='${FONT}':textfile='${f}':fontcolor=#F2F2F2:fontsize=19:line_spacing=3:x=8:y=8[${label}]`;
  };
  const wrap = (text, n) => text.replace(new RegExp(`(.{1,${n}})(\\s+|$)`, 'g'), '$1\n').trim();
  for (const nn of taken.sort()) {
    const ours = path.join(OURS, `${nn}.png`);
    const ref = path.join(REFS, 'frames', refOf(nn));
    const width = Math.round(600 * aspect(nn));
    const chars = Math.max(20, Math.floor(width / 10.5));
    const left = wrap(`${nn} reference: ${refOf(nn).slice(3, -4)}`, chars);
    const right = wrap(`${nn} ours${MISSING[nn] ? ` -- missing: ${MISSING[nn]}. Nearest place: ` : ': '}${SAID[nn]}`, chars);
    const file = path.join(PAIRS, `${nn}.jpg`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', ref, '-i', ours, '-filter_complex', `${half(0, `l${nn}`, left, 'a')};${half(1, `r${nn}`, right, 'b')};[a][b]hstack`, '-frames:v', '1', '-q:v', '3', file]);
    console.log('pair', file);
  }
  rmSync(tmp, { recursive: true, force: true });
  console.log('taken', taken.join(','));
};
