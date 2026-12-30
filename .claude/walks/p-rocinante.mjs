// Matched shots of the Rocinante: one picture of our ship for each frame of the reference board
// (refs/rocinante/board.md), the camera put where it best matches that frame's view. Outside, the
// berthed hull is shot from the frame's angle and framing (the ship flies nose first, so the camera
// is rolled to bring her long axis level where the frame has her level, and left upright for the
// frames of her standing on her tail); the drive is lit for the burn frames. Inside, the owner
// boards, stands where the frame's camera stands and looks where it looks; the seat views are
// taken from the seat; the battle frames in the red battle light the drive's push brings on.
// Then each pair is built: the reference frame left, ours right, both 600 px high, each half labelled.
//
//   PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/p-rocinante.mjs <shots dir>
//   ONLY=01,02,25 ...                                                   only those frames
//   PAIRS=<dir> and OUT=<dir>                                           override the pairshots output
//
// Every picture is read off the canvas as the world is drawn, so no overlay is in it. A camera
// given here takes over from the walker's for the moment of the shot only: in the hull's metres
// (+y up the tower to the nose, +z the dorsal face, port -x) or the room's. A deck's stills are taken
// from the cameras its model was solved through in Blender (cameras-rocinante.mjs), never from numbers here. If no bridge berths a
// Rocinante, one is berthed in this page only (w-rocinante.mjs) first.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { kit, pair, frame } from './pairkit.mjs';

const lane = process.env.LANE || path.resolve(import.meta.dirname, '../..');
const rig = process.env.ROCI_RIG || path.resolve(lane, '..', 'rig');
const rigModule = (file) => import(pathToFileURL(path.join(rig, file)).href);
const { until, key, board, closePanel } = await rigModule('common.mjs');
const { DECKS, HELM, inOps, inLockers, SHOP } = await import(path.join(lane, 'world/ships/rocinante/plan.js'));
const { stillCameras } = await import(path.join(lane, '.claude/walks/cameras-rocinante.mjs'));

// The walk's own page-only berth, which makes room in a full bay.
const { docked } = await import('./w-rocinante.mjs');

const SHIP = 'rocinante';
const shipRoot = path.resolve(lane, '..');
const PAIRS = process.env.PAIRS || path.join(shipRoot, 'pairs');
const OUT = process.env.OUT || path.join(shipRoot, 'ours');
const REFS = process.env.REFS || path.resolve(shipRoot, '..', 'refs', SHIP);
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const D = DECKS;

// A camera in the hull's metres, rolled so the hull's axis lies level with the nose to the left or
// right in the picture ('left' | 'right'), or left upright (null). `roll` turns it further, in radians.
const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function hullView({ eye, look, fov, nose = null, roll = 0, sky = null, near = null, orbit = false }) {
  const f = norm([look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]]);
  let up = null;
  if (nose) {
    const n = [0, 1, 0];
    const perp = norm(n.map((x, i) => x - dot(n, f) * f[i]));
    const r = nose === 'left' ? perp.map((x) => -x) : perp;
    up = cross(r, f);
    if (roll) {
      const c = Math.cos(roll), s = Math.sin(roll);
      const k = cross(f, up);
      up = up.map((x, i) => x * c + k[i] * s);
    }
    up = [up[0], up[1], up[2]];
  }
  return { eye, look, fov, up: up ?? undefined, sky: sky ?? undefined, near: near ?? undefined, frame: orbit ? 'orbit' : 'hull' };
}

const SPACE = '#03040A';
const DAY = '#9FB0BF';
// The shots outside, in the hull's metres: the tail at y 0 (the drive bell under 2.3), the
// engineering block to 7, the crew section to 14.6, the nose to 19.7; +z the dorsal face, -x port;
// the airlock's door in the port flank at y 3.3 to 5.4.
const DUSK = '#587A8C';
const HULL = [
  ['01', { eye: [19.5, 11, -6.0], look: [0, 11.2, 0], fov: 36, nose: 'left', roll: -0.12, sky: SPACE, season: 2 }],
  ['02', { eye: [19, -0.6, -7.5], look: [0, 10.0, 0], fov: 43, nose: 'left', roll: 0.34, sky: SPACE, season: 2 }],
  ['03', { eye: [6, -7.4, 7.5], look: [0, 5.0, 0], fov: 39, nose: 'right', roll: -0.1, sky: SPACE }],
  ['04', { eye: [-40, 17, 8], look: [0, 9.5, 0], fov: 33, nose: 'left', roll: 0.19, sky: SPACE, ring: true }],
  ['05', { eye: [9, 0.5, 8], look: [0, 5.8, 0], fov: 40, nose: 'left', roll: 0.7, sky: SPACE, vents: 0.85 }],
  ['06', { eye: [26, 15, -8], look: [0, 8.9, 0], fov: 32, nose: 'right', roll: 0.14, sky: SPACE, burn: 1, planet: true }],
  ['07', { eye: [-5.8, 11, -4.8], look: [0.10, 16.2, -0.32], fov: 52, nose: 'right', roll: -0.28, sky: DAY, clouds: true }],
  ['08', { eye: [2.85, 21, -13.7], look: [0, 12.30, -0.8], fov: 47, nose: 'left', roll: -0.56, sky: DAY, clouds: true }],
  ['09', { eye: [-2.5, 20, 13], look: [0, 8.7, 0.8], fov: 41, nose: 'left', roll: -0.66, sky: DAY, vents: 0.7, terrain: -48, clouds: true }],
  ['26', { eye: [-9, 1, 10], look: [0, 3.5, 0], fov: 44, sky: SPACE, burn: 1 }],
  ['38', { eye: [0.82, 11.6, 10.4], look: [0.32, 4.42, 1.1], fov: 44, nose: 'left', roll: 1.50, sky: SPACE, vents: 0.78 }],
  ['12', { eye: [-3.50, 5.85, -1.82], look: [-2.30, 11.85, -1.03], fov: 39, sky: DAY, keepGround: true, terrain: -1 }],
  ['14', { eye: [-12.8, 1.55, -17], look: [-7.0, 5.85, 0], fov: 37, sky: DUSK, keepGround: true, terrain: 3.86, doors: true }],
  ['13', { eye: [-5.55, 5.14, 3.76], look: [-3.16, 4.48, 0.25], fov: 55, sky: DUSK, keepGround: true, terrain: -1, doors: true }],
];

export default async ({ page, wait, press, stand, evalIn }) => {
  await mkdir(OUT, { recursive: true });
  const k = kit(page, { ship: SHIP });
  const taken = [];

  // A Rocinante to board: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await wait(1500);
  const berthed = await evalIn((id) => window.herdrWorld.sorties.list().some((s) => s.id === id && s.state === 'docked'), SHIP);
  if (!berthed) {
    await docked(page);
    console.log('berthed a Rocinante in this page');
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // The room's camera: applied just before the frame is drawn, as the falcon's is.
  await evalIn(async () => {
    const world = window.herdrWorld;
    const hull = await import('/world/ships/rocinante/hull.js');
    const { vent } = await import('/world/ships/rocinante/drive.js');
    window.__shipPhoto = (parts, shot) => {
      hull.livery(parts, shot.season ?? 4);
      if (shot.live) return;
      hull.burn(parts, shot.burn ?? 0);
      vent(parts, shot.vents ?? 0);
      hull.doors(shot.doors ? 1 : 0, parts);
    };
    window.__shot = null;
    const cam = world.camera;
    const nearAt = cam.near;
    const apply = () => {
      const want = window.__shot;
      if (!want) {
        if (cam.near !== nearAt) {
          cam.near = nearAt;
          cam.updateProjectionMatrix();
        }
        return;
      }
      cam.position.set(...want.at);
      for (const leaf of want.open ?? []) world.voyage.scene().getObjectByName(leaf).position.x = 0;
      cam.up.set(...(want.up ?? [0, 1, 0]));
      cam.lookAt(cam.position.clone().set(...want.look));
      cam.up.set(0, 1, 0);
      const near = want.near ?? nearAt;
      if ((want.fov && cam.fov !== want.fov) || cam.near !== near) {
        cam.fov = want.fov ?? cam.fov;
        cam.near = near;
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
      if (camera === cam && window.__shot) apply();
      if (camera === cam && window.__hullShot) {
        const craft = window.__hullShot.live ? world.pinOrbit : window.kitCraft;
        if (craft) window.__shipPhoto(craft.userData.parts, window.__hullShot);
      }
      return render(scene, camera);
    };
    window.__hullShot = null;
  });
  // The dock she stands on and her legs put away, as she is in flight: for the frames of her in space.
  const bare = (on) => evalIn(async (hide) => {
    const { setGear } = await import('/world/ships/index.js');
    const craft = window.kitCraft;
    craft.traverse((o) => { if (o.userData.ground) o.visible = !hide; });
    setGear(craft, hide ? 1 : 0);
  }, on);
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => { window.__shot = null; });

  // One frame's picture, the page set to the frame's own shape.
  const size = async (nn) => {
    const ref = frame(REFS, nn);
    await k.size(ref ? ref.aspect : 16 / 9, 720);        // 1280 or 1440 across, so the shape is the still's to the pixel
  };
  const writePair = (nn, file) => console.log('pair', pair(nn, file, { refs: REFS, out: PAIRS, right: `ours ${nn}` }));
  const capture = async (nn, deferPair = false) => {
    const file = path.join(OUT, `${nn}.png`);
    await k.snap(file);
    taken.push(nn);
    if (!deferPair) writePair(nn, file);
    return file;
  };

  const snap = async (nn, settle = 650) => {
    await size(nn);
    await wait(settle);
    return capture(nn);
  };

  // The room: board, the airlock deck.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await k.hold();
  await k.pin(null);                                       // the render wrap that reads the pictures
  await evalIn(() => {
    const drive = window.herdrWorld.voyage.drive();
    Object.defineProperty(drive, 'cloister', { get: () => false, set: () => {}, configurable: true });
  });
  const inRoom = async (nn, { feet, at, look, up, fov = 60, near, open }) => {
    if (!want(nn)) return;
    if (feet) await stand(feet, null);
    await aim({ at, look, up, fov, near, open });
    if (process.env.LAMPS) console.log('lamps', nn, JSON.stringify(await evalIn(() => ({ zone: window.herdrWorld.voyage.report().zone, pool: window.herdrWorld.voyage.scene()?.children.filter((o) => o.isPointLight || o.isHemisphereLight).map((o) => +o.intensity.toFixed(2)) }))));
    await snap(nn);
    await free();
  };
  const needs = (list) => list.some(want);
  await wait(3000);                                        // the room's shaders are made as it is boarded; a picture taken before they are first used is unlit
  const still = stillCameras();
  const deckShot = (nn, feet) => inRoom(nn, { feet, ...still(nn) });
  const shut = (name) => page.waitForFunction((leaf) => Math.abs(window.herdrWorld.voyage.scene()?.getObjectByName(leaf)?.position.x ?? 0) > 0.9175, name, { timeout: 8000, polling: 'raf' });
  if (needs(['18', '19', '20'])) {                         // in the lock, facing along neither pair of its doors, with both shut
    await stand(inLockers([-0.7, 0, 1.5]), 0);
    await press('airlock-inner-close');
    await press('airlock-outer-close');
    await shut('door_inner');
    await shut('door_outer');
  }
  await deckShot('18', null);
  await deckShot('19', null);
  if (want('20')) {
    await aim(still('20'));
    await size('20');
    await press('airlock-inner-open');
    await page.waitForFunction(() => {                     // the leaves 0.66 m apart, as they pass
      const x = Math.abs(window.herdrWorld.voyage.scene()?.getObjectByName('door_inner')?.position.x ?? 0);
      return x > 0.45 && x < 0.72;
    }, null, { timeout: 8000, polling: 'raf' });
    await capture('20');
    await free();
  }
  await deckShot('22', 'airlock');
  // From out in the gangway, 8.7 m before the lock with both its doors open, as blender/lockers.py takes it:
  // the near plane is brought up to the model's own face, past the room's tube to the hull's doorway.
  await inRoom('17', { feet: 'airlock', ...still('17'), near: 7.4, open: ['door_inner', 'door_inner_R', 'door_outer', 'door_outer_R'] });
  if (needs(['21', '44', '45'])) {
    await stand('airlock', null);
    await press('shop-down');
    await until(page, (r) => r.zone === 'shop' && !r.going, 8000);
    await deckShot('44', null);
    await deckShot('45', null);
    if (want('21')) {
      await stand(SHOP.fromBelow.at, Math.PI);
      await press('engineering-down');
      await until(page, (r) => r.zone === 'engineering' && !r.going, 8000);
      await deckShot('21', null);
    }
  }

  if (needs(HULL.map(([nn]) => nn))) {
    await key(page, 'Escape');
    await wait(800);
    await until(page, (r) => !r.inRoom, 8000);
    for (const [nn, s] of HULL) {
      if (!want(nn)) continue;
      const view = hullView(s);
      if (!s.keepGround) await bare(true);
      await k.clear(view);
      await k.pin(view);
      await evalIn(async (shot) => {
        window.__hullShot = shot;
        const { landingSite, gate, ilus, overcast } = await import('/world/ships/rocinante/approach.js');
        const { hash } = await import('/world/ships/rocinante/kit.js');
        const { THREE } = await import('/storyboard/rig.js');
        const stage = new THREE.Group();
        window.__photoScenery = stage;
        window.kitCraft.add(stage);
        if (shot.terrain !== undefined) {
          const site = landingSite(stage);
          if (shot.keepGround) site.scale.set(0.9, 0.07, 0.9);
          site.position.y = shot.terrain;
        }
        if (shot.ring) {
          const ring = gate(stage);
          ring.position.set(24, -13, 7);
          ring.lookAt(...shot.eye);
          ring.scale.setScalar(0.43);
        }
        if (shot.planet) ilus(stage).position.set(-78, -76, -1);
        if (shot.clouds) {
          const cloud = overcast(stage);
          cloud.scale.setScalar(0.076);
          cloud.visible = true;
        } else if (shot.sky === '#03040A') {
          const stars = [];
          for (let i = 0; i < 3300; i += 1) {
            const y = 400 * (2 * hash(i * 3 + 40) - 1);
            const angle = 2 * Math.PI * hash(i * 3 + 41);
            const r = Math.sqrt(400 ** 2 - y ** 2);
            stars.push(r * Math.cos(angle), y, r * Math.sin(angle));
          }
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
          stage.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#728194', size: 1.15, sizeAttenuation: false, depthWrite: false })));
        }
        stage.traverse((part) => part.layers.enable(31));
      }, s);
      await snap(nn, 500);
      await evalIn(async () => {
        const { disposeScenery } = await import('/world/ships/rocinante/approach.js');
        disposeScenery(window.__photoScenery);
        window.__hullShot = null;
        window.__shipPhoto(window.kitCraft.userData.parts, {});
      });
      await k.restore();
      if (!s.keepGround) await bare(false);
    }
    if (needs(['10', '11', '15', '16', '23', '24', '25', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '39', '40', '41', '42', '43'])) {
      await evalIn(() => window.herdrWorld.voyage.drop('rocinante', 'galley'));
      await until(page, (r) => r.inRoom && r.zone === 'galley', 8000);
    }
  }

  for (const nn of ['23', '24', '25', '27', '28']) await deckShot(nn, 'ops');
  for (const nn of ['35', '36', '37']) await deckShot(nn, 'galley');
  if (want('40')) {                                        // Holden's door is shut in 40
    await stand('cabins', null);
    await press('cabins-holden');
  }
  // The show's camera stood 1.9 m behind the cabin's wall, which its set had taken away: the same faces
  // blender/cabins.py strikes for its own picture (the wall, the berth and the desk before the camera)
  // are left out of ours for this one picture.
  const strike = (on) => evalIn((hide) => {
    const struck = (x, y, z) => (x > 3.701 && z > 6.378 && z < 8.971) || z < 5.94 || (x > 1.951 && x < 3.701 && z < 7.46 && y < 0.9);
    const left = (x, y, z) => x > 4.251 && x < 5.011 && z > 6.04 && z < 6.77 && y > 0.713 && y < 0.775;
    window.herdrWorld.voyage.scene().getObjectByName('door_end').parent.getObjectByName('cabins').traverse(({ geometry }) => {
      if (!geometry?.index) return;
      if (!hide) {
        geometry.setIndex(geometry.userData.whole);
        return;
      }
      const { index, attributes: { position } } = geometry;
      geometry.userData.whole = index;
      const middle = (i) => ['getX', 'getY', 'getZ'].map((axis) => [0, 1, 2].reduce((sum, k) => sum + position[axis](index.getX(i + k)) / 3, 0));
      const kept = [];
      for (let i = 0; i < index.count; i += 3) if (left(...middle(i)) || !struck(...middle(i))) kept.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      geometry.setIndex(kept);
    });
  }, on);
  if (want('40')) await strike(true);
  await deckShot('40', 'cabins');
  if (want('40')) await strike(false);
  if (want('40')) await press('cabins-holden');
  for (const nn of ['41', '42']) await deckShot(nn, 'cabins');
  for (const nn of ['39', '43']) await deckShot(nn, 'medbay');  // 39 from beyond the room's end wall, cut away by the near plane
  // The panes of glass before the pilot are up in 34.
  if (want('31')) {                                        // the projection before the pilot is up while he is in his couch
    await stand('cockpit', null);
    await press('cockpit-pilot');
    await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin.sitting === 'cockpit-pilot');
  }
  await deckShot('31', null);
  if (want('31')) {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(600);
  }
  await deckShot('33', 'cockpit');
  if (want('34')) {
    await stand('cockpit', null);
    await press('cockpit-touch');
    await deckShot('34', 'cockpit');
    await press('cockpit-touch');
  }
  await inRoom('10', { feet: 'ops', at: inOps([2.55, 1.40, 7.12]), look: inOps([3.45, 1.36, 7.13]), fov: 41 });

  // The launch and cargo shots use the actual controls, mirrored onto the orbit hull.
  const liveHull = async (nn, shot, action) => {
    await size(nn);
    await key(page, 'KeyV');
    await k.pin(hullView({ ...shot, orbit: true }));
    await evalIn((data) => { window.__hullShot = { live: true, ...data }; }, shot);
    await page.waitForFunction(() => !!window.herdrWorld.pinOrbit);
    await action();
    await capture(nn);
    await evalIn(() => {
      window.__shipPhoto(window.herdrWorld.pinOrbit.userData.parts, { live: true });
      window.__hullShot = null;
    });
    await k.pin(null);
    await key(page, 'KeyV');
  };

  if (needs(['11', '15', '16', '29', '30', '32'])) {
    if (want('16')) {
      await stand('cargo', 0);
      await press('cargo-hatch');
    }
    await stand('cockpit', Math.PI);
    await wait(500);
    await press('cockpit-pilot');
    await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin.sitting === 'cockpit-pilot');
    await closePanel(page);
    await press('cockpit-burn');
    const phase = (name) => page.waitForFunction((target) => window.herdrWorld.voyage.drive().phase === target,
      name, { timeout: 120000, polling: 20 });
    if (needs(['29', '30', '32'])) {
      await phase('jump');
      await wait(1600);
      await key(page, 'Escape');
      await deckShot('32', 'cockpit');
      await deckShot('29', 'ops');
      await deckShot('30', 'ops');
    }
    if (needs(['11', '15', '16'])) {
      await phase('orbit');
      await closePanel(page);
    }
    const parts = (part) => page.waitForFunction((name) => {
      const value = window.herdrWorld.pinOrbit?.userData.parts?.[name];
      return name === 'cargoLid' ? value?.rotation.x < -2 : value?.visible && value.position.z > 0.46;
    }, part, { timeout: 8000, polling: 'raf' });
    if (want('15')) {
      await liveHull('15', { eye: [1.88, 14.70, -4.12], look: [-0.12, 15.32, -1.98], fov: 47, nose: 'right', roll: 0.21, season: 2 }, async () => {
        await press('ops-pdc');
        await parts('torpedo');
      });
    }
    if (want('16')) {
      await liveHull('16', { eye: [-0.10, 4.85, 5.15], look: [0.52, 6.66, 1.76], fov: 47 }, () => parts('cargoLid'));
    }
    if (want('11')) {
      await stand('cockpit', Math.PI);
      await aim({ at: HELM.eye, look: HELM.look, fov: 61 });
      await size('11');
      await press('cockpit-nav');
      await phase('jump');
      const descentAt = await evalIn(() => window.herdrWorld.voyage.drive().t + 8.78);
      await page.waitForFunction((at) => window.herdrWorld.voyage.drive().t >= at, descentAt, { polling: 'raf' });
      await k.snap(path.join(OUT, '11-descent-cameras.png'));
      await free();
      await page.waitForFunction(() => window.herdrWorld.voyage.report().watch === 'approach');
      await wait(475);
      const descent = await capture('11', true);
      await page.waitForFunction(() => {
        const wake = window.herdrWorld.voyage.scene()?.getObjectByName('epstein-descent-wake');
        const gear = wake?.parent.children.find((piece) => piece.userData.gear);
        return gear?.visible && gear.scale.x > 0.36;
      }, null, { timeout: 8000, polling: 'raf' });
      await k.snap(path.join(OUT, '11-gear-deploying.png'));
      await phase('land');
      await k.snap(path.join(OUT, '11-berth-settle.png'));
      writePair('11', descent);
      await phase('docked');
      await closePanel(page);
      const stillSeated = await evalIn(() => !!window.herdrWorld.voyage.report().cabin.sitting);
      if (stillSeated) await key(page, 'Escape');
      await key(page, 'Escape');
      await until(page, (r) => !r.inRoom, 8000);
      const berthView = hullView({ eye: [-14, 2.2, -20], look: [-1.8, 6.1, 0], fov: 48 });
      await k.pin(berthView);
      await k.snap(path.join(OUT, '11-berthed.png'));
      await k.pin(null);
    }
  }
  console.log('taken', taken.sort().join(','));
};
