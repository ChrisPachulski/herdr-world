// Paired views of the live Arwing. Run from its private rig with ONLY=01,07 to select frames.
// Neutral views use the production hull and gear path. Range shots use the current room's
// targets and ordnance after working its controls.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { docked, closePanel } from './w-arwing.mjs';

const { until } = await import(pathToFileURL(path.resolve('common.mjs')).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.resolve(process.env.LANE, '..', '..', 'refs', 'arwing');
const PAIRS = process.env.PAIRS || path.resolve(process.env.LANE, '..', 'pairs');
const { HELM, FLIGHT_HELM, atBerth } = await import(pathToFileURL(path.resolve(process.env.LANE, 'world/ships/arwing/plan.js')).href);
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((n) => n.trim().padStart(2, '0'))) : null;
const H = 600;
const GREY = '#7F7F7F';
const BLACK = '#080B13';
const SKY = '#576E94';
const FILM = [0, 1.8, 0.9];
const WALKER = [0, 2.7, -0.8];
const fighter = (eye, options = {}) => ({ eye, look: FILM, sky: GREY, fold: 1, fit: 0.88, ...options });
const walker = (eye, options = {}) => ({ eye, look: WALKER, sky: BLACK, fold: 0, fit: 0.82, ...options });
const seat = (fov, look = FLIGHT_HELM.look) => ({ eye: HELM.eye, look: atBerth(look), fov });

const STATIC = {
  '01': fighter([0, 1.8, 60], { fit: 0.94 }),
  '02': fighter([56, 5.6, 28.9]),
  '03': fighter([0, 60, 0.9], { up: [0, 0, -1], fit: 0.87 }),
  '04': fighter([21, 39, 24]),
  '05': fighter([13, 14.1, 45], { roll: 0.56 }),
  '06': fighter([-21, 9, 44], { fit: 0.93 }),
  '07': fighter([2.7, 7.0, 17.5], { formation: 'flight', fit: 0, fov: 53, look: [0, 3.7, -3] }),
  '08': fighter([-4.7, 4.45, 11.8], { fit: 0, fov: 52, hangar: true, cabin: true, look: [-0.26, 2.06, 3.28] }),
  '09': fighter([-7, 8.9, -29], { up: [0.38, 0.925, 0], fit: 0.73, sky: BLACK, power: 0.75 }),
  '14': fighter([-12, 7.2, -23], { roll: -0.22, bank: -0.48, fit: 0, fov: 44, look: [3, 4.3, 8], relay: true, sky: SKY, power: 0.72 }),
  '15': walker([-7.4, 4.25, 12.7], { sky: SKY, formation: 'walker', fit: 0, fov: 55, look: [-0.9, 3.05, -2.6], relay: true }),
  '16': walker([-11, 5, 23], { fit: 0.89 }),
  '17': walker([-18, 4.5, 16], { sky: '#102035' }),
  '18': walker([-14, 4.3, 14], { hangar: true, fit: 0, fov: 38 }),
  '20': walker([-30, 5.6, 17], { look: [0, 3.6, -0.4], halfHeight: 5.5 }),
  '21': walker([-12, 7.5, 19], { hangar: true, open: true, park: true, fit: 0, fov: 53, look: [-0.9, 2.4, 2.2] }),
  '22': walker([-16, 9.5, 22], { hangar: true, open: true, park: true, fit: 0, fov: 48, look: [-0.6, 2.1, 1.4] }),
  '25': fighter([0.18, 3.90, 4.08], { cabin: true, fit: 0, fov: 45, look: [0, 2.82, 0.20], sky: '#253548' }),
  '27': fighter([11, 14, 35], { sky: BLACK, up: [-0.34, 0.94, 0] }),
  '28': fighter([1.4, 3.5, -25], { fit: 0.76, sky: '#364151' }),
  '31': fighter([-11, 13, 30]),
  '36': fighter([13, 14.1, 45], { sky: BLACK, roll: 0.56 }),
  '37': walker([-7, 3.7, 25]),
  '38': walker([-28, 5.6, 16.7], { fold: 0.50, fit: 0.89 }),
  '39': fighter([12, 25, 30], { sky: BLACK, up: [-0.32, 0.94, 0] }),
  '40': walker([12, 6.4, 26], { sky: GREY, fold: 0.39, fit: 0.89 }),
  '41': walker([-20, 7.5, -11], { sky: GREY }),
  '42': fighter([35, 2.6, 0.9], { sky: '#E2E5E6' }),
  '43': walker([-22, 15, 14], { fold: 0.69, sky: '#E2E5E6' }),
  '44': walker([-21, 4, 13], { sky: '#E2E5E6' }),
  '45': walker([-7, 2.7, 5], { fit: 0, fov: 36, look: [-2, 1.5, -0.55], sky: '#CBD0D2' }),
};

export const VIEWS = Object.fromEntries([
  ...Object.keys(STATIC), '10', '11', '12', '13', '19', '29', '30', '33', '34', '46', '47', '48', '49', '50',
].map((n) => [n, {}]));
Object.assign(VIEWS, {
  '07': { note: 'four Herdr airframes in formation' },
  '10': { note: 'banked boost and twin blue fire in the Herdr orbital range' },
  '11': { note: 'blue twin tracks in the Herdr orbital range' },
  '12': { note: 'green twin tracks in the Herdr orbital range' },
  '13': { note: 'Nova detonation in the Herdr orbital range' },
  '19': { note: 'a planted stride in the Walker course' },
  '20': { note: 'three intermediate poses on departure and return' },
  '21': { note: 'open service pose and folded fighter' },
  '22': { note: 'open service pose and folded fighter' },
  '25': { note: 'closed glass, empty seat' },
  '33': { note: 'Herdr systems panel and Nova inventory' },
  '46': { note: 'wingmate health and radio cue in the orbital range' },
  '47': { note: 'target acquisition in the orbital range' },
  '48': { note: 'twin blue tracks seen through the canopy' },
  '49': { note: 'single green shot from the moving Walker' },
  '50': { note: 'nested brackets on the live Walker course target' },
});

const frameOf = (n) => readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${n}-`));
function widthOf(n) {
  const file = path.join(REFS, 'frames', frameOf(n));
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], { encoding: 'utf8' });
  return Math.round(H * Number(/pixelWidth: (\d+)/.exec(out)[1]) / Number(/pixelHeight: (\d+)/.exec(out)[1]));
}

export function pair(n, ours, { note } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const helper = [path.join(HERE, 'pair-arwing.py'), path.resolve('pair.py')].find(existsSync);   // the archived copy is pair-arwing.py; the rig's own is pair.py
  if (!helper) throw new Error('The pair compositor (pair-arwing.py here, pair.py in the rig) is missing');
  execFileSync('python3', ['-I', helper, path.join(REFS, 'frames', ref), ours, out, `reference ${path.parse(ref).name}`, note ? `ours ${n} (${note})` : `ours ${n}`]);
  return out;
}

async function install(page) {
  await page.evaluate(async () => {
    const w = window.herdrWorld;
    const { THREE, basic, box, cyl, std } = await import('/storyboard/rig.js');
    const { buildShip, setGear } = await import('/world/ships/index.js');
    const { airframe, burnExterior } = await import('/world/ships/arwing/hull.js');
    const { trainingState } = await import('/world/ships/arwing/combat.js');
    const { motion } = await import('/world/ships/arwing/kit.js');
    const { OPEN, WALKER_RISE } = await import('/world/ships/arwing/plan.js');
    const { renderer, camera, voyage } = w;
    const lab = new THREE.Scene();
    const fill = new THREE.HemisphereLight('#EDF5FF', '#77859E', 1.85);
    const key = new THREE.DirectionalLight('#FFF1E1', 2.25);
    key.position.set(-7, 12, 7);
    const rim = new THREE.DirectionalLight('#B6D7FF', 1.15);
    rim.position.set(6, 3, -9);
    lab.add(fill, key, rim);

    const craft = buildShip('arwing');
    const { paint, parts, spec } = craft.userData;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: '#343F50', roughness: 0.86 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.024, 22);
    lab.add(craft, floor);
    const fittings = new THREE.Group();
    spec.cockpit(fittings, paint, parts);
    lab.add(fittings);
    const relay = new THREE.Group();
    const deck = std('#344957', { rough: 0.72 });
    const alloy = std('#9DAEBC', { rough: 0.61, metal: 0.18 });
    const dark = std('#384C65', { rough: 0.70 });
    const signal = basic('#67DAFF');
    box(relay, 58, 0.7, 78, deck, 0, -0.37, 0, false);
    for (const x of [-9.8, 9.8]) {
      box(relay, 0.43, 0.018, 59, signal, x, -0.01, -2, false);
      for (let z = -33; z <= 28; z += 12) box(relay, 0.40, 0.85, 0.4, alloy, x * 1.27, 0.46, z, false);
    }
    const tower = new THREE.Group();
    relay.add(tower);
    cyl(tower, 2.2, 3.6, 1.2, alloy, 0, 0.6, 0, 6, false);
    for (const x of [-1.15, 1.15]) {
      const mast = box(tower, 1.55, 15, 2.2, x < 0 ? dark : alloy, x, 7.6, 0, false);
      mast.rotation.z = -x * 0.075;
      box(tower, 0.17, 9.7, 0.04, signal, x * 0.98, 7.0, 1.13, false).rotation.z = mast.rotation.z;
    }
    box(tower, 9.6, 0.72, 3.2, dark, 0, 15.1, 0, false);
    for (const side of [-1, 1]) {
      box(tower, 2.75, 2.75, 0.57, alloy, side * 2.9, 16.6, 0, false).rotation.z = -side * 0.19;
      box(tower, 2.05, 0.12, 0.05, signal, side * 2.9, 16.75, 0.3, false).rotation.z = -side * 0.19;
    }
    lab.add(relay);
    const formation = {
      flight: [[-13.5, 7, -22, -0.28, -0.34], [12.4, 9.2, -32, 0.20, 0.24], [10, 1.2, -54, -0.12, 0.29]],
      walker: [[-14.4, 9.6, -30, 0.34, -0.38], [16, 11.8, -24, -0.29, 0.26]],
    };
    const wingmates = formation.flight.map(() => {
      const set = new THREE.Group();
      const air = airframe(set, paint, { detail: false });
      set.userData.airframe = air;
      lab.add(set);
      return set;
    });

    // Fit orthographically in camera coordinates so the same pose has a predictable margin.
    const vector = (at) => new THREE.Vector3(...at);
    function lens(view) {
      const { x, y } = renderer.getSize(new THREE.Vector2());
      const aspect = x / y;
      const halfHeight = view.halfHeight ?? 1;
      const cam = (view.fit || view.halfHeight) ? new THREE.OrthographicCamera(-aspect * halfHeight, aspect * halfHeight, halfHeight, -halfHeight, 0.1, 300)
        : new THREE.PerspectiveCamera(view.fov, aspect, 0.1, 300);
      cam.position.copy(vector(view.eye));
      if (view.up) cam.up.copy(vector(view.up));
      cam.lookAt(vector(view.look));
      if (view.roll) cam.rotateZ(view.roll);
      cam.updateMatrixWorld(true);
      if (view.fit) {
        const bounds = new THREE.Box2();
        const point = new THREE.Vector3();
        const p = new THREE.Vector2();
        const transform = new THREE.Matrix4();
        lab.updateMatrixWorld(true);
        const subjects = view.formation ? [craft, ...wingmates] : [craft];
        for (const subject of subjects) subject.traverseVisible((obj) => {
          if (!obj.isMesh) return;
          transform.multiplyMatrices(cam.matrixWorldInverse, obj.matrixWorld);
          const positions = obj.geometry.getAttribute('position');
          for (let i = 0; i < positions.count; i += 1) {
            point.fromBufferAttribute(positions, i).applyMatrix4(transform);
            bounds.expandByPoint(p.set(point.x, point.y));
          }
        });
        const span = bounds.getSize(new THREE.Vector2());
        const mid = bounds.getCenter(new THREE.Vector2());
        const half = Math.max(span.x / aspect, span.y) / (2 * view.fit);
        Object.assign(cam, { left: mid.x - half * aspect, right: mid.x + half * aspect, top: mid.y + half, bottom: mid.y - half });
        cam.updateProjectionMatrix();
      }
      return cam;
    }

    const render = renderer.render.bind(renderer);
    let pinned = null;
    let foldRun = null;
    const thresholds = [[0.20, 0.48, 0.74], [0.74, 0.48, 0.20]];
    const sampleFold = () => {
      if (!foldRun) return;
      const { ship, view, rows } = foldRun;
      const fold = ship.userData.parts.fold;
      for (const [i, row] of rows.entries()) {
        if (i && rows[0].length !== thresholds[0].length) break;
        const at = thresholds[i][row.length];
        if (i ? fold > at || at === undefined : fold < at || at === undefined) continue;
        row.push({ fold, png: w.arwingShot.render({ ...view, fold, fit: 0 }) });
        break;
      }
    };
    const place = () => {
      if (!pinned) return;
      camera.position.copy(vector(pinned.eye));
      camera.up.set(0, 1, 0);
      camera.lookAt(vector(pinned.look));
      camera.fov = pinned.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
    };
    const pre = voyage.prerender;
    voyage.prerender = (r) => { place(); return pre(r); };
    renderer.render = (scene, cam) => {
      if (cam === camera) place();
      const drawn = render(scene, cam);
      if (cam === camera) w.arwingGrab?.();
      if (cam === camera) sampleFold();
      return drawn;
    };
    const readRange = () => trainingState(voyage.scene());
    w.arwingShot = {
      pin(view) { pinned = view; },
      range: readRange,
      motion,
      render(view) {
        setGear(craft, view.fold ?? 1);
        craft.rotation.z = view.bank ?? 0;
        if (view.open) parts.canopy.rotation.x = -OPEN;
        else parts.canopy.rotation.x = 0;
        parts.stand.visible = !!view.hangar;
        floor.visible = !!view.hangar;
        relay.visible = !!view.relay;
        relay.position.z = view.formation === 'walker' ? -17 : 21;
        tower.position.set(view.formation === 'walker' ? 14 : 17, 0, view.formation === 'walker' ? -28 : 7);
        fittings.visible = !!view.open || !!view.cabin;
        fittings.position.y = (view.fold === 0 ? 0 : -WALKER_RISE);
        if (view.cabin && !view.hangar) {
          craft.userData.parts.sides.forEach(({ upper, lower, pivot }) => { upper.visible = lower.visible = pivot.visible = false; });
        }
        burnExterior(parts, view.power ?? 0);
        lab.background = new THREE.Color(view.hangar ? '#27374B' : view.sky ?? '#080B13');
        fill.intensity = view.hangar ? 1.18 : 1.85;
        key.intensity = view.hangar ? 2.7 : 2.25;
        rim.intensity = view.hangar ? 1.65 : 1.15;
        const positions = formation[view.formation] ?? [];
        wingmates.forEach((ship, i) => {
          const spot = positions[i];
          ship.visible = !!spot;
          if (!spot) return;
          const [x, y, z, bank, heading] = spot;
          ship.position.set(x, y, z);
          ship.rotation.set(0, heading, bank);
          burnExterior(ship.userData.airframe, 0.76);
        });
        if (view.park) {
          const second = wingmates[0];
          second.position.set(-7.6, -0.22, 7.4);
          second.rotation.set(0, 0.82, 0);
          second.scale.setScalar(0.70);
          second.visible = true;
          burnExterior(second.userData.airframe, 0);
        }
        const range = view.range ? readRange() : null;
        const course = range?.range === 'walker';
        const rover = course ? range.walker.set : null;
        const previous = [];
        const mount = (object) => {
          previous.push([object, object.parent, object.visible]);
          lab.add(object);
          object.visible = true;
        };
        if (range) {
          mount(range.arena);
          if (rover) mount(rover);
          craft.visible = !course;
          range.course.set.visible = course;
          range.station.set.visible = !course;
        }
        const effectsRoll = range?.effects.rotation.z;
        if (range && view.bank && view.tracks) range.effects.rotation.z = view.bank;
        const follow = course && view.follow ? range.walk.distance : 0;
        const track = ([x, y, z]) => [x, y, z + follow];
        const cam = lens({ ...view, eye: track(view.eye), look: track(view.look) });
        const turned = [];
        if (range) range.effects.traverseVisible((item) => {
          if (!item.isMesh || item.parent !== range.effects) return;
          turned.push([item, item.quaternion.clone()]);
          item.quaternion.copy(cam.quaternion);
        });
        let data;
        try {
          render(lab, cam);
          data = renderer.domElement.toDataURL('image/png');
        } finally {
          for (const [item, q] of turned) item.quaternion.copy(q);
          for (const [object, parent, visible] of previous) {
            parent.add(object);
            object.visible = visible;
          }
          if (range) range.effects.rotation.z = effectsRoll;
          craft.visible = true;
          if (view.cabin && !view.hangar) craft.userData.parts.sides.forEach(({ upper, lower, pivot }) => { upper.visible = lower.visible = pivot.visible = true; });
          if (view.park) {
            const second = wingmates[0];
            second.rotation.set(0, -0.27, -0.18);
            second.scale.setScalar(1);
          }
        }
        return data;
      },
      watchFold(view) {
        const entry = w.sorties.list().find((ship) => ship.id === 'arwing' && ship.state === 'docked');
        const ship = entry && w.sorties.craft(entry.key)?.craft;
        if (!ship) throw new Error('No docked hull for the fold recording');
        foldRun = { ship, view, rows: [[], []] };
      },
      async foldSheet() {
        const { rows } = foldRun;
        foldRun = null;
        if (rows.some((row, i) => row.length !== thresholds[i].length)) throw new Error('The sortie missed one or more fold samples');
        const canvas = document.createElement('canvas');
        canvas.width = renderer.domElement.width;
        canvas.height = renderer.domElement.height;
        const g = canvas.getContext('2d');
        const bw = canvas.width / thresholds[0].length;
        const bh = canvas.height / 2;
        g.fillStyle = '#080B13';
        g.fillRect(0, 0, canvas.width, canvas.height);
        for (const [row, pictures] of rows.entries()) {
          for (const [col, { fold, png }] of pictures.entries()) {
            const image = new Image();
            image.src = png;
            await image.decode();
            const scale = Math.min(bw * 0.98 / image.width, bh * 0.82 / image.height);
            const width = image.width * scale;
            const height = image.height * scale;
            g.drawImage(image, col * bw + (bw - width) / 2, row * bh + (bh - height) / 2, width, height);
            g.fillStyle = '#BDCEDD';
            g.font = '20px sans-serif';
            g.textAlign = 'center';
            g.fillText(`${Math.round(fold * 100)}%`, (col + 0.5) * bw, (row + 1) * bh - 18);
          }
        }
        return { sheet: canvas.toDataURL('image/png'), rows };
      },
    };
  });
}

const wanted = (n) => !ONLY || ONLY.has(n);
const any = (frames) => frames.some(wanted);
const size = (page, n) => page.setViewportSize({ width: widthOf(n), height: H });
const pin = (page, view) => page.evaluate((v) => window.herdrWorld.arwingShot.pin(v), view);

export default async ({ page, wait, press }) => {
  const dir = path.resolve(process.argv[4]);
  mkdirSync(dir, { recursive: true });
  const save = (n, data) => {
    const file = path.join(dir, `${n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    if (VIEWS[n]) console.log('pair', pair(n, file, VIEWS[n]));
    else console.log('shot', file);
  };
  const live = async (n, { tracks = 0, maxTrackLength = Infinity, stride = null, blast = null, view = null, trigger = null, companion = null } = {}) => {
    const [primary, cockpit] = await page.evaluate((shot) => new Promise((resolve, reject) => {
      const w = window.herdrWorld;
      const stage = w.arwingShot;
      const timer = setTimeout(() => { w.arwingGrab = null; reject(new Error('No matching game frame drawn')); }, 12000);
      w.arwingGrab = () => {
        const range = stage.range();
        if (shot.tracks && !range?.volleys.some((volley) => volley.tracks.filter(({ set }) =>
          set.visible && set.scale.z >= 8 && set.scale.z <= shot.maxTrackLength).length === shot.tracks)) return;
        if (shot.stride !== null && Math.abs(range.walk.stride % 1 - shot.stride) > 0.10) return;
        if (shot.blast !== null && (range.t - range.hitAt < shot.blast || !range.ring.visible ||
            !range.ordnance.some((bomb) => bomb.lit && bomb.flare.visible) ||
            !range.targets.some((target) => target.set.visible && range.t < target.backAt))) return;
        w.arwingGrab = null;
        clearTimeout(timer);
        const cockpit = !shot.view || shot.companion ? w.renderer.domElement.toDataURL('image/png') : null;
        resolve([shot.view ? stage.render(shot.view) : cockpit, cockpit]);
      };
      if (shot.trigger) w.voyage.press(shot.trigger);
    }), { tracks, maxTrackLength, stride, blast, view, trigger, companion });
    save(n, primary);
    if (companion) save(companion, cockpit);
  };
  const lab = async (n, view) => save(n, await page.evaluate((v) => {
    return window.herdrWorld.arwingShot.render(v);
  }, view));
  const rangeWhen = (what, value = null) => page.waitForFunction(([name, argument]) => {
    const w = window.herdrWorld;
    const range = w.arwingShot.range();
    if (!range) return false;
    if (name === 'hits') return range.hits >= argument;
    if (name === 'lock') return range.lock.status === argument && range.hud.combat.lock === argument;
    if (name === 'wing') return range.radio?.wing?.hp < 1 && range.t < range.radio.until;
    if (name === 'ship') return range.shield < 1;
    return range.range === name;
  }, [what, value], { timeout: 13000, polling: 20 });

  await docked(page);
  await page.click('#enter-go').catch(() => {});
  await install(page);
  for (const [n, view] of Object.entries(STATIC)) {
    if (n === '20' || !wanted(n)) continue;
    await size(page, n);
    await wait(120);
    await lab(n, view);
  }

  const walkerViews = ['19', '49', '50'];
  const orbitViews = ['10', '11', '12', '13', '46', '47', '48'];
  if (!any([...walkerViews, ...orbitViews, '20', '29', '30', '33', '34'])) return;
  const sat = await page.evaluate(() => {
    const w = window.herdrWorld;
    const ship = w.sorties.list().find((entry) => entry.id === 'arwing' && entry.state === 'docked');
    return ship && w.voyage.helm(ship.key);
  });
  if (!sat) throw new Error('Arwing helm unavailable');
  const seated = await until(page, (r) => r.sitting && r.ship === 'arwing', 12000);
  if (seated.timedOut) throw new Error('Arwing seat not reached');
  await closePanel(page);
  await page.evaluate(() => {
    const canvas = document.getElementById('view');
    for (const el of document.body.querySelectorAll('*')) {
      if (el !== canvas && !el.contains(canvas)) el.style.visibility = 'hidden';
    }
  });
  await wait(2350);
  for (const [n, look, fov] of [['29', [0, 2.35, 2.8], 72], ['30', [0, 2.55, 1.6], 46], ['33', [-0.3, 2.78, 1.1], 34]]) {
    if (!wanted(n)) continue;
    await size(page, n);
    await pin(page, seat(fov, look));
    await live(n);
  }
  if (any(walkerViews)) {
    await pin(page, seat(59));
    await press('arwing-range');
    await rangeWhen('walker');
    if (wanted('50')) {
      await size(page, '50');
      await rangeWhen('lock', 'locked');
      await live('50');
    }
    if (any(['19', '49'])) {
      const course = { eye: [-7.9, 4.4, -15.5], look: [1, 2.9, 9.2], fov: 51, range: true, follow: true };
      await size(page, wanted('49') ? '49' : '19');
      await press('arwing-advance');
      if (wanted('19')) {
        await live('19', { view: course, stride: 0.25 });
        await live('19-alternate', { view: course, stride: 0.75 });
      }
      if (wanted('49')) {
        await rangeWhen('lock', 'locked');
        await live('49', { tracks: 1, view: course, trigger: 'arwing-fire' });
        await rangeWhen('hits', 1);
        await live('49-impact');
      }
    }
    await press('arwing-range');
  }

  if (!any([...orbitViews, '20', '34'])) return;
  if (wanted('34')) await size(page, '34');
  else if (wanted('20')) await size(page, '20');
  await pin(page, seat(62));
  if (wanted('20')) await page.evaluate((view) => window.herdrWorld.arwingShot.watchFold(view), STATIC['20']);
  await press('arwing-throttle');
  if (wanted('34')) {
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
    await wait(240);
    await live('34');
  }
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  if (orbit.timedOut) throw new Error('Arwing did not reach orbit');
  if (any(orbitViews)) {
    await pin(page, seat(58));
    await press('arwing-range');
    await rangeWhen('fighter');
    if (wanted('46')) {
      await size(page, '46');
      await live('46-before');
      await rangeWhen('wing');
      await live('46');
      await rangeWhen('ship');
      await live('46-shield');
      await rangeWhen('lock', 'locked');
      await press('arwing-fire');
      await rangeWhen('hits', 1);
      await live('46-score');
    }
    if (wanted('47')) {
      await size(page, '47');
      await pin(page, null);
      if (wanted('46')) {
        await press('arwing-range');
        await rangeWhen(null);
        await press('arwing-range');
        await rangeWhen('fighter');
      }
      await rangeWhen('lock', 'locked');
      await wait(100);
      await live('47');
      const aim = await page.evaluate(() => window.herdrWorld.arwingShot.range().aim.toArray());
      await page.keyboard.down('KeyQ');
      try {
        await page.waitForFunction((before) => {
          const range = window.herdrWorld.arwingShot.range();
          const dot = before.reduce((sum, v, i) => sum + v * range.aim.getComponent(i), 0);
          return dot < Math.cos(0.14) && range.lock.status === 'idle' && range.hud.combat.lock === 'idle';
        }, aim, { timeout: 5000 });
      } finally {
        await page.keyboard.up('KeyQ');
      }
      await wait(100);
      await rangeWhen('lock', 'idle');
      await live('47-released');
      await page.keyboard.down('KeyE');                                  // turn the head back to where 47 found it
      try {
        await page.waitForFunction((before) => {
          const range = window.herdrWorld.arwingShot.range();
          return before.reduce((sum, v, i) => sum + v * range.aim.getComponent(i), 0) > Math.cos(0.02);
        }, aim, { timeout: 5000, polling: 'raf' });
      } finally {
        await page.keyboard.up('KeyE');
      }
      await pin(page, seat(58));
    }
    const rear = { eye: [-10.5, 7.6, -27], look: [0, 2.6, 10], up: [0.38, 0.92, 0], fov: 39, range: true, power: 1 };
    const pass = { ...rear, eye: [1.1, 11.7, -21], look: [0, 1.5, 8.8], up: [0, 1, 0], fov: 50, bank: -0.40, tracks: true };
    if (wanted('10')) {
      await size(page, '10');
      await press('arwing-boost');
      await page.waitForFunction(() => window.herdrWorld.arwingShot.motion.boost > 0.3, null, { timeout: 6000, polling: 20 });
      await live('10', { tracks: 2, maxTrackLength: 17, view: pass, trigger: 'arwing-fire' });
      await wait(850);
    }
    if (any(['11', '12', '48'])) {
      for (const n of ['11', '48', '12']) {
        if (!wanted(n)) continue;
        await size(page, n);
        if (n === '12') await press('arwing-laser-mode');
        await live(n, { tracks: 2, view: n === '48' ? null : pass, trigger: 'arwing-fire' });
        await wait(850);
      }
      if (wanted('12')) await press('arwing-laser-mode');
    }
    if (wanted('13')) {
      await size(page, '13');
      await pin(page, seat(58));
      await press('arwing-range');
      await rangeWhen(null);
      await press('arwing-range');
      await rangeWhen('fighter');
      await wait(1500);
      await rangeWhen('lock', 'locked');
      await live('13-three');
      await press('arwing-bomb');
      await page.waitForFunction(() => window.herdrWorld.arwingShot.range().armed);
      await wait(650);
      await press('arwing-bomb');
      const detonation = { ...rear, look: [-0.2, 2.8, 18], fov: 38 };
      await live('13-front-early', { view: detonation, blast: 0.04 });
      await live('13', { view: detonation, blast: 0.30, companion: '13-two' });
    }
    await press('arwing-range');
  }
  await pin(page, null);
  await press('arwing-nav');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  if (home.timedOut) throw new Error('Arwing did not return to the berth');
  if (wanted('20')) {
    await size(page, '20');
    const { sheet, rows } = await page.evaluate(() => window.herdrWorld.arwingShot.foldSheet());
    save('20', sheet);
    for (const [i, row] of rows.entries()) for (const { fold, png } of row) {
      const direction = i === 0 ? 'fold' : 'extend';
      save(`20-${direction}-${Math.round(fold * 100)}`, png);
    }
  }
};
