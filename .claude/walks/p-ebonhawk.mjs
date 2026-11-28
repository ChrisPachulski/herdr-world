// Matched shots of the Ebon Hawk: for each frame of the reference board
// (herdr-ships/refs/ebonhawk/board.md) the camera is put where that frame's camera stands, as near
// as the world allows, and the picture is written to <ours>/<NN>.png. Outside, the camera
// is set round the berthed hull at the frame's angle, every other ship hidden; inside, the owner
// boards, stands where the frame's camera stands and looks where it looks. The flight shots
// include the astern jump, the view in orbit and three stages of lift off the berth.
//
// The berth is made in this page before it loads, as walk-with-berth.mjs makes it, so the script
// runs as it stands: PORT=<port> UNCAP=1 node run.mjs "" p-ebonhawk.mjs <dir>/ours-raw
// The pictures go to OURS (default <dir>/ours, beside this rig), named by frame number.
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { until, key } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'ebonhawk';
const here = path.dirname(fileURLToPath(import.meta.url));
const OURS = process.env.OURS || path.join(here, '..', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;          // a few frames only, for a retake

// The window over the view closes with Esc. rig/common.mjs's closePanel asks the panel for an
// offsetParent, which a fixed panel never has, so it never presses; this one asks only if it shows.
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// Outside: eye and look in the ship's own coordinates (metres, nose +z, port +x, deck y = 0).
// `ramp` lowers the ramp, `cruise` burns the engines at orbit level, `up` is the picture's up
// (for a view straight down), `bare` puts the hangar away round the hull.
const OUTSIDE = [
  ['01', { eye: [-11, 13, 17], look: [0, 3, 0] }],                                                    // front three-quarter from above, starboard bow nearest
  ['02', { eye: [-13, 7.5, 16], look: [0, 3.5, 0] }],                                                 // bow three-quarter from above
  ['03', { eye: [-11, 10, -13], look: [0, 3, -1], bare: true }],                                      // from above and astern, starboard quarter
  ['04', { eye: [8, -16, 27], look: [0, 2.4, 0], bare: true }],                                       // well below and ahead of the bow, up at the whole belly
  ['05', { eye: [-10, 1.7, 27], look: [0, 2.6, 1] }],                                                 // landed, bow toward the camera and right
  ['06', { eye: [-22, 3, 6], look: [0, 3, 1], bare: true }],                                          // the starboard flank, bow right
  ['07', { eye: [-14, 1.7, 19], look: [-1.6, 2.6, 2], ramp: true }],                                  // starboard bow quarter, low, the ramp and gear down
  ['08', { eye: [-19, 0.6, -1], look: [0, 3.2, 0], bare: true }],                                     // the flank, low
  ['09', { eye: [-12, 26, 24], look: [0, 2, 0] }],                                                    // from high above and ahead
  ['10', { eye: [0, 1.7, 21], look: [0, 3.6, 3], ramp: true, bare: true }],                           // head-on at standing height, the ramp down
  ['11', { eye: [-7.5, 1.3, 15.5], look: [0.5, 3.4, 8.5], bare: true }],                              // the starboard bow quarter, low: the cockpit block at the right, the tubes at the left
  ['12', { eye: [-10.5, 1.3, 14], look: [-1.5, 3.3, 7], bare: true }],                                // low at the starboard flank: the tube cap, the glazed band, a leg
  ['13', { eye: [21, 2.8, 1], look: [0, 3, 1], bare: true }],                                         // side profile, bow left
  ['14', { eye: [-7, 1.0, 15], look: [0, 5.5, 2], bare: true }],                                      // below the bow quarter, looking up
  ['15', { eye: [-3, 5, -52], look: [0, 3.4, -6], fov: 26, cruise: true, bare: true, gear: true }],   // from astern at cruise
  ['46', { eye: [-9, 12, 16], look: [0, 3, 0], bare: true }],                                         // the concept sketch: from above and in front, the whole ship
  ['47', { eye: [4.6, 7.5, 13.5], look: [4.2, 3.4, 6.5], bare: true }],                               // close from above at the forward edge: block, pod and the deck between
  ['17', { eye: [0, 35, 0], look: [0, 0, 0], up: [0, 0, 1], bare: true, plan: true }],                // the planform and active floor, bow up
  ['18', { eye: [0, 35, 0], look: [0, 0, 0], up: [0, 0, 1], bare: true, plan: true }],                // the same, for the game's map
  ['43', { eye: [28, 18, -38], look: [0, 3.5, -3], fov: 30, cruise: true, bare: true, gear: true }],  // the flight pose from above the port quarter
  ['44', { eye: [0, 3.5, -55], look: [0, 3.5, -7], fov: 23, cruise: true, bare: true, gear: true }],  // dead astern at cruise
];

// Inside: where the feet stand (the room's coordinates, deck y = 0) and the point looked at.
const INSIDE = [
  ['19', { at: [0.3, 0, 7.8], look: [0, 1.0, 11.0] }],                                // the cockpit from the back
  ['20', { at: [-0.6, 0, 7.6], look: [1.0, 0.9, 11.0] }],                             // from the starboard side of the doorway, across the seats
  ['22', { at: [0, 0, 7.3], look: [0, 0.8, 10.6] }],                                  // the whole cockpit, clean
  ['23', { at: [0, 0, 7.3], look: [1.9, 1.1, 7.9] }],                                 // the galaxy map console as you come in
  ['24', { at: [1.0, 0, 7.9], look: [1.9, 1.1, 7.9] }],                               // its screen
  ['25', { at: [-0.6, 0, -2.7], look: [0.6, 0.4, 1.0] }],                             // the main hold's table and bench from the aft side
  ['26', { at: [0.55, 0, -3.10], look: [0.3, 0.88, 1.5], fov: 72 }],                  // the hold, wide: table, bench, the counter and the ring doors
  ['27', { at: [-2.4, 0, -1.5], look: [1.6, 1.1, 1.0] }],                             // the hold toward the forward-port wall
  ['28', { at: [0.2, 0, -2.85], look: [0, 1.3, 0.2], press: 'hold-holo' }],           // the table's hologram
  ['29', { at: [1.2, 0, 0.9], look: [1.0, 1.2, 2.8] }],                               // a round doorway out of the hold, close
  ['30', { at: [0, 0, -3.9], look: [0, 1.0, -9.0] }],                                 // the aft corridor and its side openings
  ['31', { at: [-7.2, 0, 3.85], look: [-7.9, 1.0, 0.8] }],                            // the starboard quarters, from the far end
  ['32', { at: [-6.9, 0, 1.0], look: [-8.2, 0.9, 4.4] }],                             // the starboard quarters, from the door
  ['33', { at: [7.0, 0, 1.0], look: [8.2, 0.9, 4.4] }],                               // the port quarters, from the door: bays down the outboard wall
  ['34', { at: [2.0, 0, -4.2], look: [4.3, 0.9, -2.0] }],                             // the med bay from its aft end: bench, panels and bed
  ['35', { at: [-4.8, 0, -5.35], look: [-6.8, 0.45, -5.1], fov: 75 }],                // the entire swoop and the adjacent working floor
  ['36', { at: [-4.7, 0, -4.6], look: [-6.4, 1.0, -7.9] }],                           // the garage across the room, toward the aft racks
  ['37', { at: [4.7, 0, -6.7], look: [6.65, 0.91, -7.1], fov: 75 }],                  // the cargo hold's open floor and curved wall
  ['38', { at: [-1.28, 0, 5.30], look: [-1.44, 1.30, 3.84], fov: 77 }],               // the communications room and ceiling gear from the entry aisle
  ['39', { at: [0, 0, -7.95], look: [0, 1.15, -10.5], fov: 77 }],                     // both machinery faces from inside the engine room
  ['40', { at: [0.8, 0, -8.8], look: [0, 0.8, -10.4], press: 'engine-hyperdrive' }],  // the hyperdrive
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
  const rendered = async (nn) => {
    await page.waitForFunction((name) => !!window.__shotFrames?.[name], nn, { timeout: 30000 });
    const data = await evalIn((name) => window.__shotFrames[name].split(',')[1], nn);
    const file = path.join(OURS, `${nn}.png`);
    await writeFile(file, Buffer.from(data, 'base64'));
    console.log(`shot ${file}`);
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
    window.__shotFrames = {};
    renderer.render = (scene, cam) => {
      for (const [o] of window.__hidden ?? []) o.visible = false;                   // the bay's own tick puts its holograms back; they stay away while the frame is drawn
      const e = window.__eye;
      if (e && cam === camera) {
        cam.position.set(...e.at);
        cam.up.set(...e.up);
        cam.lookAt(...e.look);
        cam.updateMatrixWorld();
      }
      const originalFov = camera.fov;
      const angle = e?.fov ?? window.__shotFov;
      if (cam === camera && angle) {
        camera.fov = angle;
        camera.updateProjectionMatrix();
      }
      draw(scene, cam);
      if (cam === camera && renderer.getRenderTarget() === null) {
        window.__capture?.(scene, cam, renderer.domElement);
      }
      if (cam === camera && angle) {
        camera.fov = originalFov;
        camera.updateProjectionMatrix();
      }
    };
  });
  const eyeAt = (v) => evalIn(([k, w]) => {
    const { sorties } = window.herdrWorld;
    const t = sorties.track(k);
    const world = ([x, y, z]) => [t.home.x + t.forward.z * x + t.forward.x * z, t.home.y + y, t.home.z - t.forward.x * x + t.forward.z * z];
    const turn = ([x, y, z]) => [t.forward.z * x + t.forward.x * z, y, -t.forward.x * x + t.forward.z * z];
    window.__eye = { at: world(w.eye), look: world(w.look), up: turn(w.up ?? [0, 1, 0]), fov: w.fov };
  }, [key0, v]);
  const eyeOff = () => evalIn(() => { window.__eye = null; window.herdrWorld.camera.up.set(0, 1, 0); });
  const deckPlan = (nn) => evalIn(async ([k, name]) => {
    const { default: ship } = await import('/world/ships/ebonhawk.js');
    const { standAt, hullMap } = await import('/world/floorplan.js');
    const plan = ship.interior.plan;
    const { toShip } = hullMap(plan);
    const { sorties } = window.herdrWorld;
    const t = sorties.track(k);
    const cells = [];
    const routes = new Set(['ramp', 'corridor', 'aft', 'engine', 'garage-service', 'port-service']);
    for (let iz = -112; iz <= 118; iz += 1) for (let ix = -100; ix <= 100; ix += 1) {
      const [x, z] = [ix / 10, iz / 10];
      const floor = standAt(plan, x, z, 0, true);
      if (floor) cells.push([toShip([x, 0, z]), routes.has(floor.area)]);
    }
    window.__capture = (scene, camera, canvas) => {
      const output = document.createElement('canvas');
      output.width = canvas.width;
      output.height = canvas.height;
      const ctx = output.getContext('2d');
      ctx.drawImage(canvas, 0, 0);
      ctx.fillStyle = 'rgba(7, 16, 25, 0.51)';
      ctx.fillRect(0, 0, output.width, output.height);
      const v = camera.position.clone();
      const screen = ([x, y, z]) => {
        v.set(t.home.x + t.forward.z * x + t.forward.x * z, t.home.y + y, t.home.z - t.forward.x * x + t.forward.z * z).project(camera);
        return [(v.x + 1) * output.width / 2, (1 - v.y) * output.height / 2];
      };
      const [ax] = screen([0, 1.5, 0]);
      const [bx] = screen([0.1, 1.5, 0]);
      const size = Math.abs(bx - ax) + 0.33;
      for (const [point, route] of cells) {
        const [x, y] = screen(point);
        ctx.fillStyle = route ? 'rgba(109, 221, 231, 0.81)' : 'rgba(186, 220, 228, 0.58)';
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      ctx.fillStyle = '#FFF1C6';
      for (const doorway of plan.doorways) {
        const [x, y] = screen(toShip([doorway.at[0], 0, doorway.at[2]]));
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      ctx.fillStyle = '#DFEFF2';
      ctx.font = '22px sans-serif';
      ctx.fillText('Walkable deck', 28, 42);
      ctx.font = '16px sans-serif';
      ctx.fillText('Cyan  ·  Main passages and shortcuts', 28, 66);
      ctx.fillText('Gold  ·  Doorways', 28, 87);
      window.__shotFrames[name] = output.toDataURL();
      window.__capture = null;
    };
  }, [key0, nn]);
  // The ship's own ramp and engines, through its hull module's exports.
  const hull = (ajar, level) => evalIn(async ([k, a, b]) => {
    const { doors, burn } = await import('/world/ships/ebonhawk/hull.js');
    const { orbitBurn } = await import('/world/ships/ebonhawk/flight.js');
    const parts = window.herdrWorld.sorties.craft(k)?.craft.userData.parts;
    if (!parts) return false;
    if (a !== null) doors(a, parts);
    if (b === 'cruise') orbitBurn(parts);
    else if (b !== null) burn(parts, b);
    return true;
  }, [key0, ajar, level]);
  const stow = (up) => evalIn(async ([k, folded]) => {
    const { setGear } = await import('/world/ships/index.js');
    const craft = window.herdrWorld.sorties.craft(k)?.craft;
    if (craft) setGear(craft, folded ? 1 : 0);
  }, [key0, up]);

  // The hangar put away round the hull, for a frame whose camera stood past its walls or over its
  // roof: everything drawn but the ship itself hidden, and shown again after.
  await evalIn((k) => { window.__craft = window.herdrWorld.sorties.craft(k)?.craft ?? null; }, key0);
  const bare = (on) => evalIn((show) => {
    const { scene } = window.herdrWorld;
    const craft = window.__craft;
    if (!show) {
      for (const [o, was] of window.__hidden ?? []) o.visible = was;
      window.__hidden = null;
      return;
    }
    const own = new Set();
    craft?.traverse((o) => own.add(o));
    window.__hidden = [];
    scene.traverse((o) => {
      if (own.has(o) || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      window.__hidden.push([o, o.visible]);
      o.visible = false;
    });
  }, on);
  await shown(false);
  for (const [nn, v] of OUTSIDE) {
    if (ONLY && !ONLY.has(nn)) continue;
    if (v.ramp) await hull(1, null);
    if (v.cruise) await hull(null, 'cruise');
    if (v.gear) await stow(true);
    if (v.bare) await bare(true);
    await eyeAt(v);
    if (v.plan) {
      await wait(1600);
      await deckPlan(nn);
      await rendered(nn);
    } else {
      await take(nn, 1600);
    }
    if (v.bare) await bare(false);
    if (v.gear) await stow(false);
    if (v.ramp) await hull(0, null);
    if (v.cruise) await hull(null, 0.15);
  }
  await eyeOff();

  // Aboard: up the ramp into the room, then every room's frames.
  const boarded = await evalIn((id) => window.herdrWorld.voyage.drop(id), SHIP);
  if (!boarded) throw new Error('Cannot board the Ebon Hawk');
  const cabin = await until(page, (r) => r.ship === SHIP && r.where === 'room', 60000);
  if (cabin.timedOut) throw new Error('The Ebon Hawk cabin did not load');
  await wait(1500);
  for (const [nn, v] of INSIDE) {
    if (ONLY && !ONLY.has(nn)) continue;
    await page.mouse.move(640, 400);
    if (!await stand(v.at, 0)) throw new Error(`Frame ${nn} cannot stand at ${v.at}`);
    await wait(1200);
    const feet = await evalIn(() => { const f = window.herdrWorld.voyage.drive().feet; return [f.x, f.y, f.z]; });
    if (Math.hypot(feet[0] - v.at[0], feet[2] - v.at[2]) > 0.15) throw new Error(`Frame ${nn} camera shifted from ${v.at} to ${feet}`);
    if (v.press) {
      await press(v.press);
      await wait(2600);
      await closePanel(page);
    }
    await look(v.look);
    await wait(500);
    await look(v.look);                                                              // turned again just before the picture
    const asked = await evalIn(() => window.herdrWorld.voyage.drive().feet.pitch);
    await evalIn((fov) => { window.__shotFov = fov; }, v.fov ?? null);
    await take(nn, 0);
    await evalIn(() => { window.__shotFov = null; });
    const held = await evalIn(() => window.herdrWorld.voyage.drive().feet.pitch);
    if (Math.abs(held - asked) > 0.05) throw new Error(`frame ${nn}: head pitch drifted from ${asked.toFixed(2)} to ${held.toFixed(2)}`);
  }

  if (ONLY && !['41', '42', '45'].some((n) => ONLY.has(n))) return;

  // Take off from the pilot's seat, capture the exterior jump and return by the galaxy map.
  await stand([1.05, 0, 9.15], Math.PI);
  await press('cockpit-pilot');
  await until(page, (r) => !!r.sitting, 8000);
  await wait(1200);
  await closePanel(page);
  if (!ONLY || ONLY.has('45')) {
    await evalIn(() => {
      window.__capture = (scene, camera, canvas) => {
        const { voyage } = window.herdrWorld;
        const flare = scene.getObjectByName('ebonhawk-jump-flare');
        const streak = scene.getObjectByName('ebonhawk-jump-streak');
        if (voyage.report().watch !== 'jump' || !flare?.visible || !streak?.visible || flare.material.opacity < 0.98) return;
        window.__shotFrames['45'] = canvas.toDataURL();
        window.__capture = null;
      };
    });
  }
  await key(page, 'KeyT');
  const lifting = await until(page, (r) => r.phase === 'lift', 20000);
  if (lifting.timedOut) throw new Error('The Ebon Hawk did not take off');
  if (!ONLY || ONLY.has('45')) {
    await until(page, (r) => r.phase === 'jump', 120000);
    await rendered('45');
  }
  await until(page, (r) => r.phase === 'orbit', 120000);
  await wait(2500);
  await closePanel(page);
  if (!ONLY || ONLY.has('43') || ONLY.has('44')) {
    await key(page, 'KeyV');
    await wait(2500);
    await take('orbit', 600);
    await key(page, 'KeyV');
    await wait(1500);
  }
  if (!ONLY || ONLY.has('41')) {
    await take('helm-orbit', 0);
    await key(page, 'Escape');
    if (!await stand([0, 0, 7.3], Math.PI)) throw new Error('Cannot stand at the cockpit entrance in orbit');
    await look([0, 0.95, 10.6]);
    await take('22-orbit', 600);
    if (!await stand([0.2, 2.7, -5.45], Math.PI)) throw new Error('Cannot stand at the gunner seat');
    await press('aft-gunner');
    const gunner = await until(page, (r) => r.ship === SHIP && r.zone === 'turret' && !!r.sitting, 8000);
    if (gunner.timedOut) throw new Error('The gunner seat did not engage in orbit');
    await take('41', 0);
    await key(page, 'Escape');
    if (!await stand([1.05, 0, 9.15], Math.PI)) throw new Error('Cannot return to the helm');
    await press('cockpit-pilot');
  }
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
  if (ONLY && !ONLY.has('42')) return;

  // The lift-off, as the bay flies any ship out: from astern as it rises on its jets (42), then
  // the ship called home again.
  await shown(false);
  await bare(true);
  await eyeAt({ eye: [0, 3.8, -42], look: [0, 4.9, -4], fov: 30 });
  await page.mouse.move(640, 400);
  await wait(800);
  await evalIn((k) => {
    const { sorties } = window.herdrWorld;
    const thresholds = [['42-start', 0.65], ['42', 1.65], ['42-rise', 2.6]];
    window.__capture = (scene, camera, canvas) => {
      const t = sorties.track(k);
      if (t?.state !== 'lifting') return;
      const frame = thresholds[0];
      if (frame && t.at.y - t.home.y >= frame[1]) {
        thresholds.shift();
        window.__shotFrames[frame[0]] = canvas.toDataURL();
      }
      if (thresholds.length === 0) window.__capture = null;
    };
    sorties.launch(k, 'trial');
  }, key0);
  await page.waitForFunction((k) => window.herdrWorld.sorties.list().find((s) => s.key === k)?.state === 'lifting', key0, { timeout: 20000, polling: 20 });
  for (const frame of ['42-start', '42', '42-rise']) await rendered(frame);
  await bare(false);
  await evalIn((k) => window.herdrWorld.sorties.skip(k), key0);
  await wait(500);
  await evalIn((k) => window.herdrWorld.sorties.recall(k), key0);
  await page.waitForFunction((k) => window.herdrWorld.sorties.list().find((s) => s.key === k)?.state === 'docked', key0, { timeout: 120000 });
  await eyeOff();
  await hull(null, 0.15);
  console.log('docked again');
};
