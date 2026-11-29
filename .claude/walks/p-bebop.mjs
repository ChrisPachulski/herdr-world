// The Bebop matched to her reference board: for each frame of refs/bebop/board.md, our ship from
// where that frame's camera stands, written to <outdir>/<NN>.png; then each pair, the frame left
// and ours right at one height, to <ship dir>/pairs/<NN>.jpg.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-bebop.mjs <ship dir>/ours
//
// Outside, the berthed hull is drawn from a camera of the shot's own, placed in the hull's
// metres (+z the nose, +x port, the hangar deck at y = 0), with the other ships hidden for that one
// picture; the frames in open space are drawn the same way round her in orbit, from the system's
// scene. On the flight deck and inside, the owner stands where the frame's camera stands and looks
// where it looks, and the view is drawn again from the live camera with no HUD over it. The seat
// view is from Jet's seat at the helm, and the gate frames from it in the jump.
//
// The berth is made in this page before it loads, as walk-with-berth.mjs does. Python's Pillow
// (python3 -I) builds the pairs, as ImageMagick is not on every machine. -I leaves the user's own
// site-packages off the path, where pip install --user puts Pillow, so the script appends that
// folder after the standard library's when Pillow is not found without it. SHIP_DIR (default ~/herdr-ships/bebop) and REFS (default
// ~/herdr-ships/refs/bebop) say where the pairs go and where the frames are.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { rep, route, until, key, board, aim, fps } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'bebop';
const HERE = path.join(os.homedir(), 'herdr-ships');
const SHIP_DIR = process.env.SHIP_DIR || path.join(HERE, SHIP);
const REFS = process.env.REFS || path.join(HERE, 'refs', SHIP);
const OURS = path.resolve(process.argv[4] || path.join(SHIP_DIR, 'ours'));
const PAIRS = path.join(SHIP_DIR, 'pairs');
const SHOTS = path.join(SHIP_DIR, 'shots');

// What each of ours shows, for the label over its half; 'missing' where the ship has nothing of
// the frame and the shot is the nearest place.
const SAID = {};

// The window over the view closes with Esc, and only while it is open (the page says so on the body,
// data-panel): the panel is a fixed grid, so the rig's offsetParent test never sees it open, and an
// Esc with none open would stand the owner up and out of the ship.
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => document.body.dataset.panel === 'open');
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// Outside, round the berthed hull: [NN, camera, target, fov, roll in degrees, label].
const BERTHED = [
  ['01', [17, 3.0, 5.5], [0, 4.2, 7.5], 46, 0, 'port bow, low (berthed; no sea)'],
  ['02', [0, 3.8, 31], [0, 4.8, 0], 30, 0, 'head-on, from the deck'],
  ['03', [0, 3.6, -26], [0, 5.0, -6], 48, 0, 'straight from astern'],
  ['06', [7.5, 0.8, -15.5], [3, 4.5, -6], 62, 0, 'from aft and low, port'],
  ['09', [7, 22, 15], [0, 3.0, 5.5], 46, 22, 'flight deck from above, banked'],
  ['10', [10, 4.2, 0.3], [3.7, 4.0, 0.3], 28, 0, 'the BeBop marking, port flank of the head'],
  ['11', [6.5, 3.5, -2.0], [2.75, 6.0, -6.5], 50, 0, 'the gear on top from below, port'],
  ['12', [-9, 11, -1], [0, 8.5, -7], 46, 0, 'nearest: the powerhand on top (no anchor crane)'],
  ['13', [11, 0.7, -9], [5.2, 2.6, -6.5], 55, 0, 'missing: no landed stance on pylons (nearest: her port nacelle from low)'],
  ['24', [0, 4.9, 8.5], [0, 4.9, 3.0], 40, 0, 'the bridge glass from outside'],
];

// Out in orbit, round her in the system's scene: [NN, camera, target, fov, roll, burn, label].
const ORBIT = [
  ['04', [17, 13, -25], [0, 3.6, 0], 40, -14, null, 'close rear three-quarter from above, port aft, in orbit'],
  ['05', [17, 13, -25], [0, 3.6, 0], 40, -14, 1, 'the same, nozzles at full burn'],
  ['07', [-4, -6, -28], [0, 5.0, -6], 45, 0, 1, 'from behind and below, nozzles lit'],
  ['08', [0, 25, -50], [0, 3.0, 0], 25, 0, 0.6, 'above and behind, small, in orbit'],
  ['41', [-12, 9, 18], [0, 4.5, 0], 45, 12, null, 'starboard bow from above, in orbit (no gate lane)'],
];

// On the flight deck, in the hull's metres, the planking at y 3.6: [NN, feet, look at, label]. Nearest
// the gate first: the cabin rolls it down once the feet are 7 m from its sill (cabin.js FAR_DOORS,
// the sill at z 3.0), so the furthest shot stays inside that.
const DECK = [
  ['16', [0.9, 3.6, 4.8], [-0.6, 4.6, 1.0], 'at the open gate, looking in'],
  ['18', [0.9, 3.6, 5.5], [0, 6.0, 3.2], 'the gate opening from outside, its head'],
  ['15', [2.4, 3.6, 8.6], [-0.4, 5.0, 3.6], 'the gate from outside, port side'],
  ['17', [1.3, 3.6, 6.0], [1.9, 3.1, 12.0], 'the deck edge, along the port bulwark'],
  ['14', [0, 3.6, 9.8], [0, 7.2, 3.0], 'from the deck, aft at the head, gate up'],
];

// Inside, in the room's metres (the gate's sill at the origin, +z out of the gate, port toward +x):
// [NN, feet, look at (a point, or a part by its name), label, a control to work first].
const INSIDE = [
  ['19', [0.4, 0, -1.5], [-3.5, 2.0, -9.0], 'the hangar wide, the Swordfish II'],
  ['20', [0.6, 0, -3.4], [-3.3, 1.8, -8.2], 'the Swordfish II, front three-quarter'],
  ['22', [-3.2, 0, -15.5], [-6.9, 1.8, -13.2], 'the starboard aft corner: ladder, crate, cage'],
  ['21', [4.45, 4.75, -12.0], [2.7, 2.4, -6.5], 'the catwalk over the Hammerhead'],
  ['38', [1.4, 1.3, -37.6], [1.95, 1.8, -38.65], 'the gallery\'s octagonal hatch, close, from the landing'],
  ['36', [0, 0, -27.0], [0, 1.1, -20.5], 'the pathway, looking forward'],
  ['37', [-0.2, 0, -23.5], [-0.4, 0.3, -30.5], 'the pathway, aft to the living room'],
  ['32', [-0.3, 0, -30.8], [-0.5, -0.9, -37.0], 'into the living room from the pathway door'],
  ['30', [-1.5, 0, -31.5], [0.0, -0.7, -36.6], 'the couches and table from the platform'],
  ['33', [-0.8, 0, -32.0], [0.0, -1.0, -36.4], 'the table from above, the platform edge'],
  ['29', [2.2, -1.2, -33.8], [-2.4, -0.2, -39.0], 'the living room wide, couch facing'],
  ['31', [2.5, -1.2, -33.9], [-1.6, -0.4, -37.5], 'the couch, the gallery stair behind'],
  ['34', [-1.9, -1.2, -36.4], [1.8, 1.9, -41.0], 'the gallery and its hatch from the couch'],
  ['35', [1.2, -1.2, -36.2], [3.0, 2.1, -40.0], 'the gallery rail from below'],
  ['39', [-5.3, 0, -17.2], [-5.9, 1.1, -20.0], 'the porthole door in the hangar end wall'],
  ['45', [0.0, -1.2, -36.4], 'bebop-tv', 'the TV, on, from the armchair end', 'living-tv'],
  ['40', [-5.9, 0, -20.8], [-5.9, 1.2, -22.8], 'the airlock and its outer hatch'],
  ['44', [-1.1, 4.75, -3.2], 'bebop-comm-screen', 'the overhead screens'],
  ['23', [1.0, 4.75, -4.6], [0, 6.5, 0.4], 'the bridge from behind the helm'],
  ['27', [-0.5, 4.75, -0.6], [-0.3, 6.4, 0.7], 'at the bridge windows'],
  ['26', [0.0, 4.75, -3.6], [-2.0, 5.7, -3.4], 'the grid console, the screens overhead, the stool'],
  ['25', [0.0, 4.75, -0.65], [0, 5.9, -2.5], 'the helm from in front'],
];

// One wide view of each area, for shots/: [area, feet, look at].
const WIDE = [
  ['hangar', [0.0, 0, -1.3], [0.5, 2.2, -14.0]],
  ['catwalk', [4.45, 4.75, -12.0], [4.45, 5.4, -4.6]],
  ['airlock', [-5.9, 0, -20.8], [-5.9, 1.2, -22.8]],
  ['bridge', [1.8, 4.75, -4.8], [-0.5, 6.2, 0.4]],
  ['pathway', [0, 0, -21.5], [0, 1.2, -29.5]],
  ['kitchen', [-2.4, 0, -26.2], [-5.5, 1.0, -28.5]],
  ['living', [-0.3, 0, -31.0], [0.0, -1.0, -38.5]],
  ['gallery', [2.6, 1.3, -37.9], [-1.0, 0.0, -34.0]],
];

export default async ({ page, wait, stand, look, press, evalIn }) => {
  mkdirSync(OURS, { recursive: true });

  // Draw the view again now from the live camera and keep it: what the owner sees, no HUD.
  const grab = async (nn) => {
    const url = await page.evaluate(() => {
      const W = window.herdrWorld;
      W.voyage.prerender(W.renderer);
      W.renderer.render(W.voyage.scene() ?? W.scene, W.camera);
      return W.renderer.domElement.toDataURL('image/png');
    });
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  };
  // Draw her from a camera of our own, in the hull's metres: in the hangar (the berthed hull) or
  // in orbit (the system's scene). Every other ship and the crew are hidden for the picture.
  const outside = async (nn, at, target, fov, roll, burn = null, orbit = false) => {
    const url = await page.evaluate(async ({ id, at, target, fov, roll, burn, orbit }) => {
      const W = window.herdrWorld;
      const scene = orbit ? W.voyage.scene() : W.scene;
      let craft = null;
      if (orbit) {
        scene.traverse((o) => {
          if (!craft && o.userData?.spec?.id === id && o.userData.hull) craft = o;
        });
      } else {
        const key = W.sorties.list().find((s) => s.id === id)?.key;
        craft = W.sorties.craft(key)?.craft ?? null;
      }
      if (!craft) return null;
      const hidden = [];
      scene.traverse((o) => {
        if (o !== craft && o.visible && o.userData?.spec && o.userData.hull) {
          o.visible = false;
          hidden.push(o);
        }
      });
      const Cam = W.camera.constructor;
      const V = W.camera.position.constructor;
      craft.updateWorldMatrix(true, true);
      const p = (v) => craft.localToWorld(new V(...v));
      const cam = new Cam(fov, W.camera.aspect, orbit ? 0.5 : 0.1, orbit ? 44000 : 4000);
      cam.layers.mask = W.camera.layers.mask;
      cam.up.copy(p([0, 1, 0]).sub(p([0, 0, 0])).normalize());
      cam.position.copy(p(at));
      cam.lookAt(p(target));
      cam.rotateZ((roll * Math.PI) / 180);
      cam.updateMatrixWorld();
      let hull = null;
      if (burn !== null) {
        hull = await import('/world/ships/bebop/hull.js');
        hull.burn(craft.userData.parts, burn);
      }
      W.renderer.render(scene, cam);
      const shot = W.renderer.domElement.toDataURL('image/png');
      if (hull) hull.burn(craft.userData.parts, 0);
      for (const o of hidden) o.visible = true;
      return shot;
    }, { id: SHIP, at, target, fov, roll, burn, orbit });
    if (!url) {
      console.log(`  ${nn}: no Bebop found to draw`);
      return;
    }
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  };

  // Berth her in this page, and let the hangar settle.
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  await wait(4000);

  // 1. The berthed hull from outside.
  for (const [nn, at, target, fov, roll, said] of BERTHED) {
    await outside(nn, at, target, fov, roll);
    SAID[nn] = said;
  }

  // 2. Board (she lands the owner in the hangar behind the gate), out under the gate to the flight deck, roll the gate up, and the deck frames.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  await route(page, [[0, 0, -0.4], [0, 0, 1.0], [0.4, 0, 5.0]], { label: 'out', where: 'porch' });
  const onDeck = await rep(page);
  console.log('on deck', JSON.stringify(onDeck.feet));
  await evalIn(() => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = 0;
    f.pitch = 0.1;
  });
  await wait(600);
  // Walking up to the gate may already roll it up, and F is a toggle: press it only when the gate is
  // not on its way up, and once more if it still has not risen.
  const a0 = (await rep(page)).ajar;
  await wait(700);
  const a1 = (await rep(page)).ajar;
  if (!(a1 > a0 + 0.005 || a1 > 0.95)) await key(page, 'KeyF');
  let up = await until(page, (r) => r.ajar > 0.95, 12000);
  if (!(up.ajar > 0.95)) {
    await key(page, 'KeyF');
    up = await until(page, (r) => r.ajar > 0.95, 12000);
  }
  console.log('gate', (+up.ajar).toFixed(2));
  for (const [nn, feet, target, said] of DECK) {
    await evalIn(([x, y, z]) => {
      const f = window.herdrWorld.voyage.drive().feet;
      f.x = x;
      f.y = y;
      f.z = z;
    }, feet);
    await look(target);
    await wait(1200);
    const ajar = (await rep(page)).ajar;
    console.log(`  ${nn}: gate ${(+ajar).toFixed(2)}`);
    await grab(nn);
    SAID[nn] = said;
  }

  // 3. Inside, room by room.
  await evalIn((id) => window.herdrWorld.voyage.drop(id, 'hangar'), SHIP);
  await until(page, (r) => r.where === 'room', 30000);
  await closePanel(page);
  for (const [nn, feet, target, said, first] of INSIDE) {
    const ok = await stand(feet);
    if (!ok) console.log(`  ${nn}: could not stand at ${JSON.stringify(feet)}`);
    if (first) {
      await press(first);
      await wait(1500);
    }
    if (typeof target === 'string') await aim(page, target);
    else await look(target);
    await wait(1500);
    await grab(nn);
    SAID[nn] = said;
    if (nn === '23') await fps(page, 'Bebop: the bridge from behind the helm');
  }

  // 3b. One wide view of each area, and the frame rate in the largest (the hangar).
  mkdirSync(SHOTS, { recursive: true });
  for (const [area, feet, target] of WIDE) {
    const ok = await stand(feet);
    if (!ok) console.log(`  wide ${area}: could not stand at ${JSON.stringify(feet)}`);
    await look(target);
    await wait(1500);
    await grab(`wide-${area}`);
    const url = await page.evaluate(() => {
      const W = window.herdrWorld;
      W.voyage.prerender(W.renderer);
      W.renderer.render(W.voyage.scene() ?? W.scene, W.camera);
      return W.renderer.domElement.toDataURL('image/png');
    });
    writeFileSync(path.join(SHOTS, `${area}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${path.join(SHOTS, `${area}.png`)}`);
    if (area === 'hangar') {
      await wait(1500);
      await fps(page, 'Bebop: the hangar, looking aft');
    }
  }

  // 4. Jet's seat, his view from it, and out through the gate.
  await stand([0.95, 4.75, -2.75]);
  await press('bridge-helm');
  await until(page, (r) => r.sitting === 'bridge-helm', 8000);
  await closePanel(page);
  await wait(1800);
  await grab('28');
  SAID['28'] = 'from Jet\'s seat at the helm';
  await press('bridge-throttle');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  // The jump runs 10 s (bebop/gate.js): the gate's ring nears the edges of the view at 3 s, the
  // flash at 3.2 s; the exit gate passes over at 8 to 8.6 s, with its smaller flash at 8.45 s.
  const t0 = Date.now();
  const at = async (s) => {
    const left = t0 + s * 1000 - Date.now();
    if (left > 0) await wait(left);
  };
  await at(2.6);
  await grab('42');
  SAID['42'] = 'the gate ahead, from the helm, going in';
  await at(8.4);
  await grab('43');
  SAID['43'] = 'the exit gate and its flash, from the helm';
  await until(page, (r) => r.phase === 'orbit', 120000);
  await wait(1500);
  await closePanel(page);
  await press('bridge-repeater');
  const out = await until(page, (r) => r.view === 'outside', 8000);
  if (out.view !== 'outside') await key(page, 'KeyV');
  await wait(2500);

  // 5. Round her in orbit.
  for (const [nn, at, target, fov, roll, burn, said] of ORBIT) {
    await outside(nn, at, target, fov, roll, burn, true);
    SAID[nn] = said;
  }

  // 6. The pairs: the frame left, ours right, both 600 high, each labelled.
  mkdirSync(PAIRS, { recursive: true });
  const font = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(existsSync) ?? '';
  // One pair: both halves 600 high, a 34 px strip over each with its label, side by side.
  const MAKE = [
    'import site, sys',
    'try:',
    '    from PIL import Image, ImageDraw, ImageFont',
    'except ImportError:',
    '    sys.path.append(site.getusersitepackages())',
    '    from PIL import Image, ImageDraw, ImageFont',
    'ref, ours, out, font, l1, l2 = sys.argv[1:7]',
    'f = ImageFont.truetype(font, 20) if font else ImageFont.load_default()',
    'def half(path, label):',
    '    im = Image.open(path).convert("RGB")',
    '    im = im.resize((round(im.width * 600 / im.height), 600), Image.LANCZOS)',
    '    cv = Image.new("RGB", (im.width, 634), (21, 21, 21))',
    '    cv.paste(im, (0, 34))',
    '    ImageDraw.Draw(cv).text((8, 6), label, fill="white", font=f)',
    '    return cv',
    'a, b = half(ref, l1), half(ours, l2)',
    'o = Image.new("RGB", (a.width + b.width, 634))',
    'o.paste(a, (0, 0)); o.paste(b, (a.width, 0))',
    'o.save(out, quality=85)',
  ].join('\n');
  const frames = readdirSync(path.join(REFS, 'frames')).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  for (const frame of frames) {
    const nn = frame.slice(0, 2);
    const ours = path.join(OURS, `${nn}.png`);
    if (!existsSync(ours)) {
      console.log(`PAIR ${nn}: no shot of ours`);
      continue;
    }
    const said = SAID[nn] ?? '';
    execFileSync('python3', ['-I', '-c', MAKE, path.join(REFS, 'frames', frame), ours, path.join(PAIRS, `${nn}.jpg`), font,
      `${nn} reference: ${frame.slice(3, -4)}`, `${nn} ours${said.startsWith('missing') ? '' : ':'} ${said}`]);
    console.log(`PAIR ${path.join(PAIRS, `${nn}.jpg`)}`);
  }
};
