// Matched shots of the Ebon Hawk: for each frame of the reference board
// (herdr-ships/refs/ebonhawk/board.md) the camera is put where that frame's camera stands, as near
// as the world allows, and the picture is written to <ours>/<NN>.png. Outside, the camera
// is set round the berthed hull at the frame's angle, every other ship hidden; inside, the owner
// boards, stands where the frame's camera stands and looks where it looks; the jump from the
// pilot's seat; the flight from outside in orbit; the lift off the berth and the landing as any
// ship flies out of its bay. Frames with nothing in the ship to match (the comms room, the gun
// turret) get the nearest place. Nothing of the ship is changed; the ramp, the engines' glow and
// the flight are the ship's own, worked through its own exports and the page's controls.
//
// The berth is made in this page before it loads, as walk-with-berth.mjs makes it, so the script
// runs as it stands: PORT=<port> UNCAP=1 node run.mjs "" p-ebonhawk.mjs <dir>/ours-raw
// The pictures go to OURS (default <dir>/ours, beside this rig), named by frame number.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { until, key, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'ebonhawk';
const here = path.dirname(fileURLToPath(import.meta.url));
const OURS = process.env.OURS || path.join(here, '..', 'ours');

// Outside: eye and look in the ship's own coordinates (metres, nose +z, port +x, deck y = 0).
// `ramp` lowers the ramp for the picture, `burn` lights the engines full, `up` is the picture's up
// (for a view straight down), `bare` puts the hangar away round the hull.
const OUTSIDE = [
  ['01', { eye: [-11, 13, 17], look: [0, 3, 0] }],                             // front three-quarter from above, starboard bow nearest
  ['02', { eye: [-13, 7.5, 16], look: [0, 3.5, 0] }],                          // bow three-quarter from above
  ['03', { eye: [-11, 10, -13], look: [0, 3, -1], bare: true }],               // from above and astern, starboard quarter
  ['04', { eye: [3, -11, 16], look: [0, 2, -1] }],                             // well below and ahead of the bow, up at the whole belly
  ['05', { eye: [-17, 4, 18], look: [0, 3, 1] }],                              // landed, bow toward the camera and right
  ['06', { eye: [-22, 3, 6], look: [0, 3, 1] }],                               // the starboard flank, bow right
  ['07', { eye: [-11, 1.0, 15], look: [-2.5, 3.6, 4], ramp: true }],           // starboard bow quarter, low, the ramp down
  ['08', { eye: [-19, 0.6, -1], look: [0, 3.2, 0] }],                          // the flank, low
  ['09', { eye: [-12, 26, 24], look: [0, 2, 0] }],                             // from high above and ahead
  ['10', { eye: [0, 1.7, 21], look: [0, 3.6, 3], ramp: true }],                // head-on at standing height, the ramp down
  ['11', { eye: [-2.0, 1.7, 15.5], look: [-1.0, 3.6, 8], ramp: true }],        // close under the cockpit pod
  ['12', { eye: [-10.5, 1.7, 13], look: [-3, 3.6, 7] }],                       // under the starboard flank toward the pod
  ['13', { eye: [17, 2.6, 1], look: [0, 3, 1] }],                              // side profile, bow left
  ['14', { eye: [-7, 1.0, 15], look: [0, 5.5, 2] }],                           // below the bow quarter, looking up
  ['15', { eye: [0, 4.5, -24], look: [0, 3.6, -6], burn: true, bare: true }],  // from astern, the engines lit
  ['17', { eye: [0, 30, 0], look: [0, 0, 0], up: [0, 0, 1], bare: true }],     // the planform from straight above, bow up
  ['18', { eye: [0, 30, 0], look: [0, 0, 0], up: [0, 0, 1], bare: true }],     // the same, for the game's map
];

// Inside: where the feet stand (the room's coordinates, deck y = 0) and the point looked at.
const INSIDE = [
  ['19', { at: [0.3, 0, 7.8], look: [0, 1.0, 11.0] }],                                // the cockpit from the back
  ['20', { at: [0, 0, 6.6], look: [0.2, 1.0, 11.0] }],                                // from the cockpit's doorway
  ['21', { at: [-0.4, 0, 8.4], look: [1.9, 1.1, 7.8] }],                              // the after part, the galaxy map bank
  ['22', { at: [0, 0, 7.3], look: [0, 0.8, 10.6] }],                                  // the whole cockpit, clean
  ['23', { at: [0, 0, 7.3], look: [1.9, 1.1, 7.9] }],                                 // the galaxy map console as you come in
  ['24', { at: [1.0, 0, 7.9], look: [1.9, 1.1, 7.9] }],                               // its screen
  ['25', { at: [-1.5, 0, 1.0], look: [0.3, 0.4, -2.0] }],                             // the main hold's table and bench
  ['26', { at: [-1.6, 0, 0.6], look: [2.4, 1.0, -3.0] }],                             // the hold looking aft to port
  ['27', { at: [-2.2, 0, 0.2], look: [2.1, 1.0, 1.2] }],                              // the hold toward the forward-port workstation
  ['28', { at: [0, 0, 1.6], look: [0, 1.1, -0.4], press: 'hold-holo' }],              // the table's hologram
  ['29', { at: [1.2, 0, 0.9], look: [1.0, 1.2, 2.8] }],                               // a round doorway out of the hold, close
  ['30', { at: [0, 0, -1.4], look: [0, 1.0, -9.0] }],                                 // from the hold, through the aft ring down the corridor
  ['31', { at: [-7.2, 0, 1.0], look: [-8.8, 0.9, 3.6] }],                             // the starboard quarters
  ['32', { at: [7.2, 0, 1.0], look: [8.8, 0.9, 3.6] }],                               // the port quarters
  ['33', { at: [6.9, 0, 2.0], look: [8.6, 0.4, 1.3] }],                               // a bunk from its foot
  ['34', { at: [2.0, 0, -4.2], look: [4.3, 0.9, -2.0] }],                             // the med bay from its aft end: bench, panels and bed
  ['35', { at: [-4.4, 0, -4.4], look: [-6.0, 0.5, -6.4] }],                           // the garage and the swoop
  ['36', { at: [-6.0, 0, -6.6], look: [-5.0, 0.5, -4.6] }],                           // the swoop's nose from aft
  ['37', { at: [4.6, 0, -6.0], look: [5.8, 0.4, -7.4] }],                             // the cargo stores
  ['38', { at: [-0.8, 0, 5.5], look: [-1.7, 1.0, 3.5] }],                             // the communications room
  ['39', { at: [0, 0, -6.4], look: [0, 1.0, -10.5] }],                                // the engine room through its ring, from the corridor
  ['40', { at: [0.8, 0, -8.8], look: [0, 0.8, -10.4], press: 'engine-hyperdrive' }],  // the hyperdrive
  ['41', { at: [0.2, 2.7, -5.45], look: [0, 3.6, -1.0] }],                            // the gun turret's view forward
];

export default async ({ page, wait, stand, look, press, evalIn }) => {
  await mkdir(OURS, { recursive: true });
  // A picture with nothing over the view: every element but the canvas hidden while it is taken.
  const take = async (nn, settle = 900) => {
    await page.mouse.move(640, 400);
    await wait(settle);
    await closePanel(page);
    const cover = await page.addStyleTag({ content: 'body > *:not(#view) { visibility: hidden !important; }' });
    await wait(120);
    const file = path.join(OURS, `${nn}.png`);
    await page.screenshot({ path: file });
    await cover.evaluate((n) => n.remove()).catch(() => {});
    console.log(`shot ${file}`);
    return file;
  };

  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const key0 = await evalIn((id) => window.herdrWorld.sorties.list().find((s) => s.id === id)?.key ?? null, SHIP);
  console.log('berthed', key0);

  // Every other ship hidden while the hull is shot from outside.
  const shown = (on) => evalIn(([k, show]) => {
    const { sorties } = window.herdrWorld;
    for (const s of sorties.list()) {
      const held = s.key === k ? null : sorties.craft(s.key);
      if (held) held.craft.visible = show;
    }
  }, [key0, on]);
  // The hangar's eye put at a point in the ship's coordinates, turned onto its berth. The walker
  // keeps its feet inside the hangar and on the deck, so the camera itself is set just before each
  // picture of the hangar is drawn, wherever the frame's camera stood (off the deck, past a wall).
  await evalIn(() => {
    const { renderer, camera } = window.herdrWorld;
    const draw = renderer.render.bind(renderer);
    window.__eye = null;
    renderer.render = (scene, cam) => {
      const e = window.__eye;
      if (e && cam === camera) {
        cam.position.set(...e.at);
        cam.up.set(...e.up);
        cam.lookAt(...e.look);
        cam.updateMatrixWorld();
      }
      draw(scene, cam);
    };
  });
  const eyeAt = (v) => evalIn(([k, w]) => {
    const { sorties } = window.herdrWorld;
    const t = sorties.track(k);
    const world = ([x, y, z]) => [t.home.x + t.forward.z * x + t.forward.x * z, t.home.y + y, t.home.z - t.forward.x * x + t.forward.z * z];
    const turn = ([x, y, z]) => [t.forward.z * x + t.forward.x * z, y, -t.forward.x * x + t.forward.z * z];
    window.__eye = { at: world(w.eye), look: world(w.look), up: turn(w.up ?? [0, 1, 0]) };
  }, [key0, v]);
  const eyeOff = () => evalIn(() => { window.__eye = null; window.herdrWorld.camera.up.set(0, 1, 0); });
  // The ship's own ramp and engines, through its hull module's exports.
  const hull = (ajar, level) => evalIn(async ([k, a, b]) => {
    const { doors, burn } = await import('/world/ships/ebonhawk/hull.js');
    const parts = window.herdrWorld.sorties.craft(k)?.craft.userData.parts;
    if (!parts) return false;
    if (a !== null) doors(a, parts);
    if (b !== null) burn(parts, b);
    return true;
  }, [key0, ajar, level]);

  // The hangar put away round the hull, for a frame whose camera stood past its walls or over its
  // roof: everything drawn but the ship itself hidden, and shown again after.
  await evalIn((k) => { window.__craft = window.herdrWorld.sorties.craft(k)?.craft ?? null; }, key0);
  const bare = (on) => evalIn((show) => {
    const { scene } = window.herdrWorld;
    const craft = window.__craft;
    if (!show) {
      for (const o of window.__hidden ?? []) o.visible = true;
      window.__hidden = null;
      return;
    }
    const own = new Set();
    craft?.traverse((o) => own.add(o));
    window.__hidden = [];
    scene.traverse((o) => {
      if (own.has(o) || !(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.visible) return;
      o.visible = false;
      window.__hidden.push(o);
    });
  }, on);
  await shown(false);
  for (const [nn, v] of OUTSIDE) {
    if (v.ramp) await hull(1, null);
    if (v.burn) await hull(null, 1);
    if (v.bare) await bare(true);
    await eyeAt(v);
    await take(nn, 1600);
    if (v.bare) await bare(false);
    if (v.ramp) await hull(0, null);
    if (v.burn) await hull(null, 0.15);
  }
  await eyeOff();

  // Aboard: up the ramp into the room, then every room's frames.
  await evalIn((id) => window.herdrWorld.voyage.drop(id), SHIP);
  await until(page, (r) => r.where === 'porch', 150000);
  await wait(1200);
  await stand([-5, 0, 2.1], 0);
  await until(page, (r) => r.where === 'room', 60000);
  await wait(1500);
  for (const [nn, v] of INSIDE) {
    await page.mouse.move(640, 400);
    await stand(v.at, 0);
    await wait(1200);
    const feet = await evalIn(() => { const f = window.herdrWorld.voyage.drive().feet; return [f.x, f.y, f.z]; });
    if (Math.hypot(feet[0] - v.at[0], feet[2] - v.at[2]) > 0.15) console.log(`WARNING: frame ${nn} stands at ${feet.map((x) => x.toFixed(2))}, not ${v.at}`);
    if (v.press) {
      await press(v.press);
      await wait(2600);
      await closePanel(page);
    }
    await look(v.look);
    await wait(500);
    await look(v.look);                                                              // turned again just before the picture
    const asked = await evalIn(() => window.herdrWorld.voyage.drive().feet.pitch);
    await take(nn, 0);
    const held = await evalIn(() => window.herdrWorld.voyage.drive().feet.pitch);
    if (Math.abs(held - asked) > 0.05) throw new Error(`frame ${nn}: head pitch drifted from ${asked.toFixed(2)} to ${held.toFixed(2)}`);
  }

  // The flight: in the pilot's seat, take off with T, the jump through the windscreen, orbit, the
  // ship from outside there, and home from the galaxy map.
  await stand([1.05, 0, 9.15], Math.PI);
  await press('cockpit-pilot');
  await until(page, (r) => !!r.sitting, 8000);
  await wait(1200);
  await closePanel(page);
  await key(page, 'KeyT');
  await until(page, (r) => r.phase === 'lift', 20000);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1200);
  await take('45', 0);
  await until(page, (r) => r.phase === 'orbit', 120000);
  await wait(2500);
  await closePanel(page);
  await key(page, 'KeyV');
  await wait(2500);
  console.log('outside view', JSON.stringify(await evalIn(() => window.herdrWorld.voyage.report().view)));
  // The outside view sits astern of the ship: dead astern as it opens, then turned a little with Q
  // so the ship climbs away over the planet.
  await take('44', 600);
  await page.keyboard.down('KeyQ');
  await wait(Number(process.env.TURN_MS || 260));
  await page.keyboard.up('KeyQ');
  await take('43', 900);
  await key(page, 'KeyV');
  await wait(1500);
  await press('cockpit-navmap');
  await until(page, (r) => r.phase === 'docked', 150000);
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await until(page, (r) => !r.sitting, 5000);
  for (let i = 0; i < 6 && (await until(page, () => true)).vmode !== 'base'; i += 1) {
    await key(page, 'Escape');
    await wait(1500);
  }
  console.log('left', (await until(page, () => true)).vmode);

  // Lift and landing, as the bay flies any ship out: from the port side as it lifts, and from
  // astern as it settles back onto its berth.
  await shown(false);
  await hull(null, 1);
  await eyeAt({ eye: [20, 4, 0], look: [0, 6.5, 0] });
  await page.mouse.move(640, 400);
  await wait(800);
  await evalIn((k) => window.herdrWorld.sorties.launch(k, 'trial'), key0);
  await page.waitForFunction((k) => window.herdrWorld.sorties.list().find((s) => s.key === k)?.state === 'lifting', key0, { timeout: 20000, polling: 20 });
  await wait(250);
  await take('16', 0);
  await evalIn((k) => window.herdrWorld.sorties.skip(k), key0);
  await wait(500);
  await bare(true);
  await eyeAt({ eye: [0, 3.5, -19], look: [0, 4.0, -4] });
  await evalIn((k) => window.herdrWorld.sorties.recall(k), key0);
  await page.waitForFunction((k) => window.herdrWorld.sorties.list().find((s) => s.key === k)?.state === 'landing', key0, { timeout: 60000, polling: 20 });
  await wait(500);
  await take('42', 0);
  await bare(false);
  await page.waitForFunction((k) => window.herdrWorld.sorties.list().find((s) => s.key === k)?.state === 'docked', key0, { timeout: 30000 });
  await eyeOff();
  await hull(null, 0.15);
  console.log('docked again');
};
