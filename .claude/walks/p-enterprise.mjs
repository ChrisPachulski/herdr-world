// Matched shots of the USS Enterprise as it is built now: one picture of our ship for each frame
// of the reference board (refs/enterprise/board.md), the camera put where it best matches that
// frame's view. Outside, the berthed hull is shot from the frame's angle and framing, the other
// ships hidden and the hull lifted off its cradle when the frame looks up from under it; inside,
// the owner is beamed aboard and each frame's camera is set in the room where the frame's camera
// stands, looking where it looks. The beam frames are taken as the beam plays on boarding, the
// warp frames in the real jump from the captain's chair. Then each pair is built: the reference
// frame left, ours right, both 600 px high, each half labelled.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-enterprise.mjs <shots dir>      (OUT=<dir> for ours/<NN>.png)
//   ONLY=01,02,25 ...                                                    only those frames
//
// The page is set to the frames' shape (1280 x 533). Every overlay is hidden while shooting, so
// only the world is in the picture. A camera given here takes over from the walker's for the
// moment of the shot only: in the hull's own measures ('ship'; real metres from the saucer's
// leading edge, x to port, y up from the saucer's middle plane, z forward, so the saucer's centre
// is z -63.5) or the rooms' ('room', plan.js).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, copyFile } from 'node:fs/promises';
const rig = (file) => process.env.LANE || process.env.RIG_DIR
  ? pathToFileURL(path.join(process.env.RIG_DIR ?? path.join(process.env.LANE, '..', 'rig'), file)).href
  : new URL(file, import.meta.url).href;
const { rep, until, key, closePanel } = await import(rig('common.mjs'));
const { berth } = await import(rig('walk-with-berth.mjs'));

const SHIP = 'enterprise';
const workspace = path.dirname(process.env.LANE);
const SHOTS = process.env.SHOTS_DIR ?? path.join(workspace, 'shots');
const OUT = process.env.OUT ?? path.join(workspace, 'ours');
const PAIRS = process.env.PAIRS ?? path.join(workspace, 'pairs');
const REFS = path.join(workspace, '..', 'refs', SHIP);
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 533;                              // the frames' 1600 x 666
const LEVEL = 7.8, BOW = 13.65, SCALE = 0.09;         // hull.js: the saucer's middle plane, its leading edge, model metres per real metre

// Frames with nothing of ours to match: what is shown in their place.
export const MISSING = {
  20: 'construction context; completed hull on its berth',
};

///////////////
// The hull's axes
///////////////

// A point in real metres from the saucer's leading edge, in the hull's own metres.
const ship = ([x, y, z]) => [x * SCALE, LEVEL + y * SCALE, BOW + z * SCALE];
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// A camera `dist` real metres from `look`, off the flank `side` (+1 port, -1 starboard), `az`
// radians toward the nose and `el` up from the flank; its head toward up, then turned `roll`
// radians about the line of sight (positive turns the picture clockwise).
function orbit({ look, side = 1, az = 0, el = 0, dist, roll = 0, fov, lift = 0 }) {
  const d = norm([side * Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]);
  const target = ship(look);
  const at = target.map((v, i) => v + dist * SCALE * d[i]);
  const view = d.map((v) => -v);
  let up = norm(cross(cross(view, [0, 1, 0]), view));
  const right = cross(view, up);
  const c = Math.cos(roll), s = Math.sin(roll);
  up = up.map((v, i) => c * v - s * right[i]);
  return { at, look: target, up, fov, lift };
}

// A camera at a point of the ship (real metres) looking at another.
const view = ({ at, look, fov, up = [0, 1, 0], lift = 0 }) => ({ at: ship(at), look: ship(look), up, fov, lift });

// Each hull frame: where the camera stands against the ship, read off the frame.
const HULL = [
  ['01', orbit({ look: [0, -25, -105], side: 1, az: 0.59, el: -0.18, dist: 189, fov: 32, lift: 8 })],
  ['02', orbit({ look: [0, 6, -26], side: 1, az: 1.45, el: 0.5, dist: 30, fov: 55 })],                         // the lettering close, above and ahead
  ['03', view({ at: [7, -24, -180], look: [0, -1.3, -131], fov: 49 })],
  ['04', orbit({ look: [0, -36.5, -222], side: 1, az: -Math.PI / 2, el: 0.07, dist: 39, fov: 43 })],
  ['05', view({ at: [9, 13, -153], look: [0, 4, -106], fov: 46 })],
  ['06', orbit({ look: [17, -4, -178], side: 1, az: -0.62, el: -0.24, dist: 115, fov: 46 })],
  ['08', view({ at: [-13, -25, -184], look: [0, -1.5, -130], fov: 50, lift: 12 })],
  ['12', orbit({ look: [0, -11, -200], side: 1, az: -1.54, el: 0.018, dist: 252, fov: 30 })],
  ['14', view({ at: [-14, 10, -95], look: [-33, 6, -141], fov: 50 })],                                         // a nacelle's front end past the saucer's edge
  ['17', orbit({ look: [0, -24, -118], side: -1, az: 1.24, el: -0.24, dist: 207, fov: 32, lift: 8 })],
  ['18', view({ at: [0, 12.5, 53], look: [0, -0.5, -100], fov: 30 })],
  ['19', view({ at: [40, -6, -325], look: [33, 6.5, -289], fov: 45, lift: 6 })],                              // a nacelle's aft end from astern and below
  ['20', orbit({ look: [0, -30, -100], side: 1, az: 0.2, el: 0.05, dist: 360, fov: 30 })],                     // missing: the hull as a whole on its deck
  ['46', orbit({ look: [0, 6.8, -64], side: 1, az: 0.15, el: 0.09, dist: 48, fov: 47 })],                       // low over the saucer's top
  ['47', orbit({ look: [0, -20, -115], side: 1, az: 0.9, el: -0.55, dist: 100, fov: 45, lift: 10 })],           // the neck from below and ahead

  ['49', view({ at: [40, -8, -312], look: [33, 6.5, -289], fov: 51 })],                              // a nacelle's aft radial light from astern
];

// The rooms, in the rooms' metres (plan.js): the camera's place, what it looks at and the field of
// view, and where the feet stand so the room's zone is drawn.
const STAND = {
  bridge: [0, 12.2, -66.5], transporter: [-13.5, -5.4, -46.5], sickbay: [13.88, -5.4, -84.9], engineering: [0, -44, -146],
  deck6: [-10, -5.4, -52], lift: [0, -1.8, -71],
  'shuttle-hall': [0, -43.8, -196.8],
  quarters: [15.9, -1.8, -48.6], briefing: [-13.0, -1.8, -77.5],
};
const ROOM = [
  ['24', 'transporter', { at: [-16, -4.15, -47.7], look: [-16, -4.20, -52.6], fov: 53 }],
  ['25', 'transporter', { at: [-16, -4.7, -49.8], look: [-16, -2.0, -53.4], fov: 70 }],                        // up at the ceiling over the dais
  ['27', 'transporter', { at: [-16.5, -3.88, -46.13], look: [-13.25, -3.91, -46.02], fov: 50 }],
  ['28', 'transporter', { at: [-13.15, -3.86, -46.61], look: [-13.15, -4.40, -45.60], fov: 64 }],
  ['31', 'deck6', { at: [-10, -3.9, -49], look: [-10, -4.2, -56], fov: 70 }],                                  // the corridor, curved walls and vault
  ['32', 'deck6', { at: [-10.01, -3.70, -50.04], look: [-10.14, -3.99, -45.53], fov: 67 }],
  ['29', 'lift', { at: [-0.61, -0.35, -71.24], look: [0.88, -0.67, -71.09], fov: 72 }],
  ['33', 'bridge', { at: [0.4, 13.9, -68.4], look: [-0.6, 13.1, -61.5], fov: 66 }],                            // wide from the rear, the chair on its platform, the helm at left
  ['54', 'bridge', { at: [-3.4, 13.7, -60.6], look: [2.2, 13.0, -65.5], fov: 68 }],                            // across the bridge from the helm side
  ['35', 'bridge', { at: [0, 13.9, -57.9], look: [0, 13.2, -67.5], fov: 62 }],                                 // from the viewscreen looking aft

  ['36', 'bridge', { at: [0.1, 13.75, -59.8], look: [0, 13.4, -67], fov: 58 }],                                // over the helm console's top, the rear wall behind
  ['37', 'bridge', { at: [2.9, 13.76, -60.44], look: [-1.85, 13.55, -64.2], fov: 59 }],
  ['56', 'bridge', { at: [1.3, 14.02, -66.13], look: [-3.65, 14.01, -64.31], fov: 59 }],
  ['38', 'bridge', { at: [1.52, 14.28, -62.95], look: [2.38, 13.91, -68.65], fov: 59 }],
  ['39', 'bridge', { at: [0.37, 13.9, -62.61], look: [0.01, 13.89, -59], fov: 61 }],
  ['53', 'bridge', { at: [0, 13.55, -66.0], look: [0, 13.3, -70.8], fov: 62 }],                                // the lift door from the bridge
  ['42', 'sickbay', { at: [16.3, -3.69, -76.02], look: [16.85, -4.12, -82.9], fov: 62 }],                        // the ward from its end, beds along the right
  ['57', 'sickbay', { at: [17.03, -3.64, -85.15], look: [17.03, -3.59, -87.88], fov: 46 }],                      // the diagnostic surround square on
  ['60', 'quarters', { at: [19.8, -0.10, -50.6], look: [13.9, -0.48, -49.5], fov: 64 }],                       // cabin, generated concept for comparison
  ['61', 'briefing', { at: [-12.95, -0.10, -76.9], look: [-18.5, -0.9, -77.5], fov: 62 }],                     // briefing from the doorway
  ['58', 'engineering', { at: [1.30, -42.05, -159.45], look: [1.48, -40.15, -148.4], fov: 69 }],
  ['44', 'engineering', { at: [-5.91, -39.94, -147.28], look: [1.0, -42.44, -151.62], fov: 60 }],
  ['43', 'engineering', { at: [0.21, -42.64, -148.72], look: [0.18, -42.51, -152.13], up: [-0.11, 0.99, 0], fov: 59 }],
  ['51', 'shuttle-hall', { at: [-2.85, -42.05, -196.9], look: [2.6, -40.91, -188.7], fov: 67 }],                              // across the paired trusses and overhead pipes
];

// The jump's exterior chase and the following forward view.
const FLIGHT = ['22', '48', '50'];
// The beam frames, taken while the two-pad circuit test runs.
const BEAM = ['26', '52'];
const BOOTH = { at: [-15.82, -4.01, -46.89], look: [-16.1, -4.12, -52.0], fov: 58 };

export default async ({ page, wait, shot, press, evalIn, stand }) => {
  await mkdir(OUT, { recursive: true });
  await mkdir(SHOTS, { recursive: true });
  const taken = [];
  const snap = async (nn, settle = 700, as = nn) => {
    await wait(settle);
    const file = await shot(`p${as}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the frame is drawn: in the hull's metres ('ship',
  // moved with the hull wherever it is) or the room's ('room'), the hangar drawn in place of the
  // room when asked ('hangar'), the other ships hidden when asked ('alone').
  await evalIn(async () => {
    const { THREE } = await import('/storyboard/rig.js');
    const { shuttleApproach } = await import('/world/ships/enterprise/flight.js');
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'enterprise' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__others = world.sorties.list().filter((e) => e.key !== s.key).map((e) => world.sorties.craft(e.key)?.craft).filter(Boolean);
    window.__shot = null;
    // Control the photographed hail without touching the live session or its status.
    window.__photoCaller = null;
    const drive = world.voyage.drive();
    Object.defineProperty(drive, 'cloister', {
      configurable: true,
      get: () => Boolean(window.__photoCaller),
      set() {},
    });
    let sessions = drive.sessions;
    Object.defineProperty(drive, 'sessions', {
      configurable: true,
      get: () => window.__photoCaller ? [window.__photoCaller, ...sessions] : sessions,
      set(value) { sessions = value; },
    });
    const cam = world.camera;
    window.__shotFov = cam.fov;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      const up = cam.up.clone().set(...(want.up ?? [0, 1, 0]));
      if (want.space === 'ship') {
        if (want.arrivalTime != null) shuttleApproach(window.__craft.userData.parts, want.arrivalTime, 'docked');
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
        up.transformDirection(window.__craft.matrixWorld);
      }
      cam.position.copy(at);
      cam.up.copy(up).normalize();
      cam.lookAt(look);
      if (want.fov && cam.fov !== want.fov) {
        cam.fov = want.fov;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
    };
    const pre = world.voyage.prerender;
    world.voyage.prerender = (r) => {
      apply();
      return pre.call(world.voyage, r);
    };
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (scene, camera) => {
      if (!window.__shot || camera !== cam) return render(scene, camera);
      apply();
      const hidden = window.__shot.alone ? window.__others.filter((o) => o.visible) : [];
      hidden.forEach((o) => { o.visible = false; });
      let out;
      if (!window.__shot.hangar) out = render(scene, camera);
      else {
        // The hull on show, alone against the dark: everything else in the hangar hidden, since
        // the frames show the ship in space. The cabin hides the hull while the owner is in the room.
        const hull = window.__craft.userData.hull;
        const shown = hull?.visible;
        if (hull) hull.visible = true;
        const equipment = [];
        if (window.__shot.freeHull) hull?.traverse((child) => {
          if (!child.userData.ground || !child.visible) return;
          equipment.push(child);
          child.visible = false;
        });
        if (!window.__own) { window.__own = new Set(); window.__craft.traverse((o) => window.__own.add(o)); }
        const away = [];
        world.scene.traverse((o) => {
          if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !window.__own.has(o)) { o.visible = false; away.push(o); }
        });
        const { background, fog } = world.scene;
        world.scene.background = new THREE.Color('#04060A');
        world.scene.fog = null;
        out = render(world.scene, camera);
        world.scene.background = background;
        world.scene.fog = fog;
        away.forEach((o) => { o.visible = true; });
        if (hull) hull.visible = shown;
        for (const item of equipment) item.visible = true;
      }
      hidden.forEach((o) => { o.visible = true; });
      return out;
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => {
    window.__shot = null;
    const cam = window.herdrWorld.camera;
    cam.up.set(0, 1, 0);
    cam.fov = window.__shotFov;
    cam.updateProjectionMatrix();
  });
  const lift = (h) => evalIn((y) => { window.__craft.position.y += y; window.__craft.updateMatrixWorld(true); }, h);

  // Board by transporter. The circuit test lights two individual pads for the reference shots.
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await evalIn((id) => window.herdrWorld.voyage.drop(id), SHIP);
  await until(page, (r) => r.where === 'room' && !r.beaming, 60000);
  await wait(1100);
  for (const nn of BEAM) {
    if (!want(nn)) continue;
    await aim({ ...BOOTH, space: 'room' });
    await press('transporter-circuits');
    await page.waitForFunction((energy) => {
      const bank = window.herdrWorld.voyage.scene()?.getObjectByName('enterprise-transporter-beams');
      return (bank?.children.filter((pad) => pad.userData.energy >= energy).length ?? 0) >= 2;
    }, nn === '26' ? 0.28 : 0.66, { timeout: 6000, polling: 16 });
    await snap(nn, 0);
    await free();
    await wait(3800);
  }
  console.log('aboard', JSON.stringify(await rep(page)));

  // Outside: the hull in the hangar, drawn in place of the room, the other ships hidden.
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (s.lift) await lift(s.lift);
    if (nn === '12' || nn === '14') await evalIn(async (level) => {
      const { burn } = await import('/world/ships/enterprise/flight.js');
      burn(window.__craft.userData.parts, level);
    }, nn === '12' ? 0.58 : 0.84);
    const camera = { ...s, space: 'ship', alone: true, hangar: true, freeHull: nn !== '20' };
    if (nn === '04') {
      for (const [name, arrivalTime] of [['04-approach', 4.2], ['04', 5.22], ['04-inside', 5.85]]) {
        await aim({ ...camera, arrivalTime });
        await snap(name, 250);
      }
    } else await snap(nn, 500);
    if (nn === '12' || nn === '14') await evalIn(async () => {
      const { burn } = await import('/world/ships/enterprise/flight.js');
      burn(window.__craft.userData.parts, 0);
    });
    if (s.lift) await lift(-s.lift);
  }
  await free();

  // The rooms.
  for (const [nn, room, s] of ROOM) {
    if (!want(nn)) continue;
    await stand(nn === '53' ? [0, 12.6, -68.4] : STAND[room], nn === '53' ? 0 : null);
    await wait(500);
    await aim({ ...s, space: 'room' });
    if (nn === '39') {
      const waitForHail = (visible) => page.waitForFunction((show) => {
        const scene = window.herdrWorld.voyage.scene();
        return scene?.getObjectByName('enterprise-bridge-incoming-hail')?.visible === show
          && scene?.getObjectByName('enterprise-bridge-main-viewer')?.visible === !show;
      }, visible);
      await waitForHail(false);
      await snap('39-live', 150);
      await evalIn(() => { window.__photoCaller = { key: 'capture', name: 'Dock Operations', status: 'blocked' }; });
      await waitForHail(true);
      await snap(nn, 150);
      await evalIn(() => { window.__photoCaller = null; });
      await waitForHail(false);
      await snap('39-restored', 150);
    } else await snap(nn, 900);
    await free();
  }

  const sit = async (seat) => {
    await stand(STAND.bridge, null);
    if (!await press(seat)) throw Error('Seat unavailable: ' + seat);
    const settled = await until(page, (r) => r.sitting === seat, 8000);
    if (settled.sitting !== seat) throw Error('Seat did not settle: ' + seat);
    await closePanel(page);
    await wait(550);
  };
  const depart = async () => {
    await key(page, 'KeyT');
    const lift = await until(page, (r) => r.phase === 'lift', 5000);
    if (lift.phase === 'lift') return;
    await page.locator('#cockpit-spaces button.go:not(:disabled)').first().evaluate((button) => button.click());
    const picked = await until(page, (r) => r.phase === 'lift', 20000);
    if (picked.phase !== 'lift') throw Error('Departure did not lift');
  };
  const returnToBerth = async () => {
    const orbit = await until(page, (r) => r.phase === 'orbit', 240000);
    if (orbit.phase !== 'orbit') throw Error('Departure did not reach orbit');
    await closePanel(page);
    await press('bridge-nav');
    const docked = await until(page, (r) => r.phase === 'docked', 300000);
    if (docked.phase !== 'docked') throw Error('The ship did not return to its berth');
    await closePanel(page);
    await key(page, 'Escape');
  };

  if (want('34') || FLIGHT.some(want)) {
    await sit('bridge-chair');
    if (want('34')) await snap('34', 300);
    if (FLIGHT.some(want)) {
      await depart();
      if (want('48')) {
        await page.waitForFunction(() => {
          const ship = window.herdrWorld.sorties.track(window.__key);
          return ship?.state === 'outbound' && ship.t >= 1.1;
        }, null, { timeout: 20000, polling: 16 });
        await aim({ ...orbit({ look: [0, -17, -144], side: 1, az: -0.72, el: -0.13, dist: 238, fov: 37 }), space: 'ship' });
        await snap('48', 100);
        await free();
      }
      if (want('22') || want('50')) {
        await page.waitForFunction(() => window.herdrWorld.voyage.report().watch === 'jump', null, { timeout: 120000, polling: 20 });
        await wait(900);
        if (want('22')) await snap('22', 0);
        await page.waitForFunction(() => {
          const voyage = window.herdrWorld.voyage;
          return voyage.drive().phase === 'jump' && voyage.report().watch === null;
        }, null, { timeout: 6000, polling: 20 });
        await wait(650);
        if (want('50')) await snap('50', 0);
      }
      await returnToBerth();
    } else {
      await key(page, 'Escape');
    }
  }
  if (want('55')) {
    await sit('bridge-helm-seat');
    await depart();
    await page.waitForFunction(() => {
      const { voyage, sorties } = window.herdrWorld;
      const ship = sorties.track(window.__key);
      const traffic = window.__craft.userData.parts.power.escort;
      return ship?.state === 'lifting' && ship.t >= 2.3 && traffic.visible && voyage.report().watch === null;
    }, null, { timeout: 20000, polling: 16 });
    await snap('55', 0);
    await returnToBerth();
  }
  console.log('taken', taken.join(','));

  // The pairs: the frame left, ours right, both 600 px high, each half labelled.
  const { pair } = await import(pathToFileURL(path.join(process.env.LANE, '.claude', 'walks', 'pairkit.mjs')).href);
  const { readdirSync } = await import('node:fs');
  const nns = readdirSync(path.join(REFS, 'frames')).map((f) => f.slice(0, 2));
  for (const nn of nns) {
    if (!want(nn)) continue;
    const ours = path.join(OUT, `${nn}.png`);
    const note = nn === '49' ? 'ours 49: aft optic shown, reference orientation uncertain'
      : MISSING[Number(nn)] ? `ours ${nn}: ${MISSING[Number(nn)]}` : `ours ${nn}`;
    const file = pair(nn, ours, { refs: REFS, out: PAIRS, right: note });
    console.log(file ? `pair ${file}` : `FAILED: no pair for ${nn}`);
  }
};
