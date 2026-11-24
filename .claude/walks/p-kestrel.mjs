// Matched shots of the Kestrel as it is, a walked ship: for each frame of the reference board
// (refs/kestrel/board.md, photographs of real craft of its kind), the camera put where it best
// matches that frame's view of our ship, and a pair made of the frame (left) and our shot (right),
// the same height. Outside, the camera orbits the berthed hull at the frame's angle, with the other
// ships and whatever of the hangar stands in the line of sight hidden; a frame taken in the air or
// a drawing hides the hangar too, against the frame's sky. The way aboard is shot on foot at the
// porch with the doors opened by F (ladder down, canopy over); the rooms (the open cockpit, the
// hold, the seat) by dropping into them (voyage.drop) with the camera pinned in the room's
// coordinates, which are the hull's; the flight out from the helm seat with T, take-off, the burn and
// orbit from the seat (the flight view draws no outside hull), then home.
//
//   BERTH=kestrel PORT=<port> UNCAP=1 node run.mjs "" p-kestrel.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render and prerender,
// in this page only, and each shot is the size of its frame, 600 px high. The berth is this page's
// own (w-kestrel.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the frames are read
// from REFS (default ../../refs/kestrel).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, closePanel } from './common.mjs';
import { docked, find } from './w-kestrel.mjs';

const SHIP = 'kestrel';
const { PAD, HOLD: HOLDPLAN } = await import(path.join(process.env.LANE, 'world/ships/kestrel/plan.js'));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width is its frame's

// Views in the hull's coordinates (+z the nose, +x the pilot's left, the side the owner boards
// from; the deck y = 0). `sky` hides the hangar and sets the background, for a frame in the air or
// a drawing; `up` is the camera's up where the frame is rolled; `note` is added to our half's
// label.
const OUTSIDE = [
  { n: '01', eye: [-5.5, 1.7, 6.5], look: [0, 2.7, -1], fov: 58 },
  { n: '02', eye: [-15, 2.2, -5], look: [0, 2.6, 0.5], fov: 45 },
  { n: '03', eye: [-21, 3.0, 4], look: [0, 2.6, 0.5], fov: 38 },
  { n: '04', eye: [21, 1.5, 0.5], look: [0, 2.8, 0], fov: 42, sky: '#3D86D8', note: 'on its berth, the hangar hidden' },
  { n: '05', eye: [9, -11, 2], look: [0, 2.6, 0], fov: 50, up: [0.35, 1, 0], sky: '#6B70C8', note: 'on its berth from below, the hangar hidden' },
  { n: '06', eye: [0, 70, 0], look: [0, 2.6, 0], fov: 21, up: [0, 0, -1], sky: '#FFFFFF', note: 'plan from above' },
  { n: '07', eye: [9, 2.6, 10], look: [0.5, 2.6, -0.5], fov: 52 },
  { n: '08', eye: [12, 2.0, 9], look: [0, 2.4, 0], fov: 50 },
  { n: '09', eye: [1.3, 3.0, 9.8], look: [0, 2.9, 3], fov: 58 },
  { n: '10', eye: [0, 1.8, -26], look: [0, 3.0, 0], fov: 38, sky: '#5D6A78', note: 'dead astern, the hangar hidden' },
  { n: '11', eye: [-26, 3.5, 0], look: [0, 2.7, 0], fov: 36 },
  { n: '12', eye: [-20, 1.3, 1], look: [0, 2.7, 0.5], fov: 40 },
  { n: '13', eye: [-6, 1.2, 8], look: [0, 3.2, 0], fov: 60 },
  { n: '14', eye: [-12, 7, 0], look: [0, 2.8, 0], fov: 45 },
  { n: '15', eye: [17, 2.0, 0], look: [0, 2.6, -0.8], fov: 40 },
  { n: '16', eye: [-10, 1.7, 9], look: [0, 2.6, -1], fov: 46 },
  { n: '17', eye: [-5, -12, 14], look: [0, 2.6, -0.5], fov: 45, sky: '#7E93AC', note: 'on its berth from below, the hangar hidden' },
  { n: '18', eye: [-3.5, 4.0, 1.5], look: [0, 3.6, 3.0], fov: 55 },
  { n: '19', eye: [-7, 2.0, 6.5], look: [0, 2.6, 4.0], fov: 55 },
  { n: '20', eye: [4.0, 4.2, 3.8], look: [0.3, 3.6, 2.4], fov: 55 },
  { n: '25', eye: [11, 2.4, -7], look: [0, 3.0, -1.5], fov: 50, note: 'cargo door shut (opened from inside the hold, kestrel-cargo; the open door is not shot from outside)' },
  { n: '28', eye: [3.0, 4.0, 5.5], look: [0, 3.7, 2.2], fov: 45 },
];

// The way aboard, on foot at the porch once F has opened the doors (ladder down, canopy over).
const HELD = [
  { n: '21', eye: [1.2, 1.0, 13], look: [0.8, 3.2, 1], fov: 50, note: 'ladder down, canopy over on its far hinge' },
  { n: '22', eye: [5.5, 1.8, 3.0], look: [2.6, 2.0, 0.8], fov: 65, note: 'the ladder down, from its own (+x) side' },
  { n: '23', eye: [9.5, 2.2, 6], look: [1.0, 3.3, 1.2], fov: 48 },
  { n: '24', eye: [9, 2.4, 10], look: [0.5, 3.2, 1], fov: 45 },
];

// Dropped into the cockpit, standing, the canopy open (the room's coordinates are the hull's).
const STANDING = [
  { n: '26', eye: [1.2, 4.0, 1.6], look: [-0.2, 3.3, 2.6], fov: 75, note: 'over the sill, the canopy open' },
  { n: '29', eye: [0.95, 4.1, 2.85], look: [0, 3.1, 1.95], fov: 75, note: 'over the sill, the canopy open' },
];

// Dropped into the hold, standing (the eye 1.7 m over the floor at 1.62).
const HOLD = [
  { n: '36', eye: [0, 3.32, -1.4], look: [0, 2.75, 1.2], fov: 75, note: 'aft in the hold looking forward: lockers, hatch, cockpit beyond' },
  { n: '37', eye: [0.62, 3.32, 0.15], look: [0.66, 2.71, 1.16], fov: 70, note: 'the lockers port of the hatch, labels and latches' },
  { n: '38', eye: [0, 3.32, 0.9], look: [0, 2.4, -5.1], fov: 70, note: 'the hold looking aft: ribs, rails, the light line' },
  { n: '40', eye: [0, 3.32, -4.95], look: [0, 1.9, 1.2], fov: 80, note: 'tie-down tracks and rings down the floor' },
];

// Seated in the left seat, docked, the canopy shut, the hangar ahead.
const SEATED = [
  { n: '27', eye: [0, 3.62, 2.3], look: [0, 3.25, 3.0], fov: 55 },
  { n: '30', eye: [0, 3.9, 1.55], look: [0, 3.35, 4.2], fov: 75 },
  { n: '31', eye: [0, 3.6, 2.35], look: [0, 3.25, 3.1], fov: 62 },
  { n: '32', eye: [0.1, 3.7, 1.95], look: [0, 3.35, 3.3], fov: 70 },
  { n: '33', eye: [-0.25, 3.9, 2.1], look: [0.4, 3.05, 2.9], fov: 72 },
  { n: '34', eye: [0.44, 3.32, 2.25], look: [0.3, 3.05, 4.6], fov: 82, note: 'from the helm eye' },
];

// From the seat during the flight out: the windows view and the burn.
const FLIGHT = [
  { n: '35', eye: [0.44, 3.32, 2.25], look: [0.44, 3.4, 6], fov: 88, note: 'from the helm eye, the flight out' },
];

// Take-off from the helm seat with T, shot as the ship goes through each state of its flight out
// (sorties.js): winding up on the berth, lifting, outbound. Each is shot from outside with V (the
// outside view), the camera standing at `watch` on the deck in the berth's coordinates and turned on
// the hull as it goes; `note` says what the frame shows there.
const LAUNCH = [
  { n: '41', state: 'winding', watch: [-9, 1.6, 9], fov: 50, note: 'winding up on the berth, from the deck off the starboard bow (V, the outside view); no carrier aircraft' },
  { n: '44', state: 'lifting', watch: [7, 9, -15], fov: 55, note: 'lifting off, from the gallery astern and above' },
  { n: '42', state: 'lifting', delay: 1600, watch: [-14, 0.9, -2], fov: 50, note: 'lifting off, gear folding, from the deck abeam and below; no carrier aircraft' },
  { n: '43', state: 'outbound', watch: [0, 1.8, -24], fov: 45, note: 'outbound, from the deck dead astern; no carrier aircraft' },
];

// In orbit, from the seat (the flight draws the room and the sky through the windows).
const ORBIT = [
  { n: '39', eye: [0.44, 3.32, 2.25], look: [-0.9, 3.45, 5], fov: 75, note: 'in orbit, from the helm eye (the hold has no window on space)' },
];

// Hold the camera at a view from now on, placed before every picture taken with it. A view in the
// hull's coordinates follows the hull (window.kCraft) wherever it goes; `orbit` follows the hull
// drawn in orbit instead; `watch` is a point fixed where the berthed hull's coordinates put it
// (window.kHome), looking at the hull. `only` draws only what is on layer 31 (the hull and the
// lights), for a frame against its sky.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const hullIn = (scene) => {
    if (w.orbitScene !== scene) {
      w.orbitScene = scene;
      w.orbitCraft = null;
      scene.traverse((o) => {
        if (!w.orbitCraft && o.userData?.spec?.id === 'kestrel') w.orbitCraft = o;
      });
    }
    return w.orbitCraft;
  };
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return;
    const craft = p.orbit ? hullIn(scene) : w.kCraft;
    if (!craft) return;
    craft.updateWorldMatrix(true, false);
    const at = p.watch ? new V(...p.watch).applyMatrix4(w.kHome) : craft.localToWorld(new V(...p.eye));
    const look = p.watch ? craft.localToWorld(new V(0, 2.6, 0)) : craft.localToWorld(new V(...p.look));
    const up = new V(...(p.up ?? [0, 1, 0])).transformDirection(p.watch ? w.kHome : craft.matrixWorld);
    camera.position.copy(at);
    camera.up.copy(up);
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);
    camera.updateMatrixWorld(true);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place(scene);
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab && w.pinned) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// Hold the camera at a view in the room's (the hull's) coordinates, before the windows and the room
// are drawn; a picture asked for is read off the canvas straight after the room is drawn.
const rpin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  w.cpin = v;
  if (w.cpinWrapped) return;
  w.cpinWrapped = true;
  const { camera, renderer, voyage } = w;
  const pre = voyage.prerender.bind(voyage);
  voyage.prerender = (r) => {
    const p = w.cpin;
    if (p) {
      camera.position.set(...p.eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(...p.look);
      if (camera.fov !== p.fov) {
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
    }
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    const done = render(scene, cam);
    if (cam === camera && w.cgrab && w.cpin && scene === voyage.scene()) {
      const take = w.cgrab;
      w.cgrab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in the air, everything but the hull itself (its ground equipment too), against
// its sky.
const clear = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { sorties, scene } = w;
  for (const o of w.kHidden ?? []) o.visible = true;
  w.kHidden = [];
  if (w.kSky === undefined) w.kSky = { background: scene.background, fog: scene.fog };
  scene.background = w.kSky.background;
  scene.fog = w.kSky.fog;
  const craft = w.kCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.id === 'kestrel' ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.kHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      w.kHidden.push(o);
    }
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          w.kHidden.push(o);
        }
        return;
      }
      o.layers.enable(31);
      o.children.forEach(mark);
    };
    mark(craft);
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    let tone = null;
    craft.traverse((o) => {
      if (!tone && o.material?.color) tone = o.material.color.clone();
    });
    scene.background = tone.set(v.sky);
    scene.fog = null;
    return w.kHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye).applyMatrix4(w.kHome);                // the berthed hull's coordinates, also once it has lifted
  const pts = [];
  for (let x = -7; x <= 7; x += 1.75) for (let z = -8; z <= 8; z += 2) for (const y of [0.5, 2.5, 4.5, 5.5]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && eye.y > 0.2) continue;
    for (const to of pts) {
      const d = to.clone().sub(eye);
      const far = d.length();
      d.normalize();
      let lo = 0;
      let hi = far - 0.5;
      let hit = true;
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-9) {
          if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
          continue;
        }
        let a = (b.min[k] - eye[k]) / d[k];
        let c = (b.max[k] - eye[k]) / d[k];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
        if (lo > hi) hit = false;
      }
      if (hit) {
        o.visible = false;
        w.kHidden.push(o);
        break;
      }
    }
  }
  return w.kHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky given back.
const restore = (page) => page.evaluate(() => {
  const w = window.herdrWorld;
  for (const o of w.kHidden ?? []) o.visible = true;
  w.kHidden = [];
  if (w.kSky) {
    w.scene.background = w.kSky.background;
    w.scene.fog = w.kSky.fog;
  }
});

// The board's frame file for a number.
const frames = path.join(REFS, 'frames');
const refOf = (n) => readdirSync(frames).find((f) => f.startsWith(`${n}-`));

// The page sized to the frame's shape, 600 px high.
async function fit(page, n) {
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, refOf(n))], { encoding: 'utf8' }).trim().split(' ').map(Number);
  await page.setViewportSize({ width: Math.round((H * w) / h), height: H });
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn; <dir>/<n>.png.
async function snap(page, dir, n, room = false) {
  const data = await page.evaluate((r) => new Promise((done) => {
    window.herdrWorld[r ? 'cgrab' : 'grab'] = done;
    setTimeout(() => done(null), 30000);
  }), room);
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 30 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// A font magick can find, for the labels.
function font() {
  for (const f of ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']) if (existsSync(f)) return f;
  return null;
}

// The pair for frame n: the reference left, ours right, both 600 px high, each under a label
// wrapped to its own half's width in a band the same height on both, so nothing is clipped.
function pair(n, ours, { note }) {
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const ref = refOf(n);
  const wide = (file) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return Math.round((H * w) / h);
  };
  const half = (file, text) => {
    const w = wide(file);
    return ['(', '(', '-size', `${w}x64`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', text.length * 10 > w * 1.8 ? '16' : '20', '-gravity', 'center', `caption:${text}`, ')', '(', file, '-resize', `x${H}`, ')', '-append', ')'];
  };
  const ourText = note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    ...half(path.join(frames, ref), `reference ${ref.replace(/\.jpg$/, '')}`),
    ...half(ours, ourText),
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { note: view.note ?? null }]);
  let shipKey = null;
  const setup = async () => {
    shipKey = await docked(page);
    console.log('berthed', shipKey);
    await page.click('#enter-go').catch(() => {});
    await wait(1500);
    await evalIn((k) => {
      const craft = window.herdrWorld.sorties.craft(k).craft;
      craft.updateWorldMatrix(true, false);
      window.herdrWorld.kCraft = craft;
      window.herdrWorld.kHome = craft.matrixWorld.clone();
    }, shipKey);
  };
  await setup();

  // Outside, on the berth.
  for (const view of wanted(OUTSIDE)) {
    await fit(page, view.n);
    const hidden = await clear(page, { eye: view.eye, sky: view.sky ?? null });
    await pin(page, { ...view, only: !!view.sky });
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  await restore(page);

  const held = wanted(HELD);
  const standing = wanted(STANDING);
  const hold = wanted(HOLD);
  const seated = wanted(SEATED);
  const flight = wanted(FLIGHT);
  const launch = wanted(LAUNCH);
  const orbit = wanted(ORBIT);
  // The first drop boards the ship into a room; after that the owner is walked to the next one.
  let aboard = false;
  const room = async (area) => {
    if (!aboard) {
      console.log('drop', area, await evalIn(([k, a]) => window.herdrWorld.voyage.drop(k, a), [shipKey, area]));
      aboard = true;
    } else {
      console.log('goTo', area, await evalIn((at) => window.herdrWorld.voyage.goTo(at, null), area === 'hold' ? [0, HOLDPLAN.floor, -1.0] : [0, PAD, 2.25]));
    }
    const r = await until(page, (x) => x.where === 'room' && x.zone === area, 60000);
    console.log('in', r.zone);
    await wait(2500);
  };

  // Standing in the open cockpit.
  if (standing.length) {
    await room('cockpit');
    for (const view of standing) {
      await fit(page, view.n);
      await rpin(page, view);
      await wait(900);
      keep(view, await snap(page, dir, view.n, true));
    }
    await rpin(page, null);
  }

  // Standing in the hold.
  if (hold.length) {
    await room('hold');
    for (const view of hold) {
      await fit(page, view.n);
      await rpin(page, view);
      await wait(900);
      keep(view, await snap(page, dir, view.n, true));
    }
    await rpin(page, null);
  }

  // Seated in the left seat, docked.
  if (seated.length || flight.length || launch.length || orbit.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await room('cockpit');
    console.log('sit', await evalIn(() => window.herdrWorld.voyage.press('kestrel-seat-left')));
    const sat = await until(page, (x) => !!x.sitting, 15000);
    console.log('sitting', sat.sitting);
    await wait(3200);
    await closePanel(page);
    await wait(600);
  }
  for (const view of seated) {
    await fit(page, view.n);
    await rpin(page, view);
    await wait(1200);
    keep(view, await snap(page, dir, view.n, true));
  }
  await rpin(page, null);

  // Take-off from the helm seat with T: shot from the seat as the ship goes through its states,
  // then in the burn, then orbit and home.
  if (flight.length || launch.length || orbit.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await closePanel(page);
    await key(page, 'KeyT');
    await wait(300);
    await key(page, 'KeyV');
    const shot = new Set();
    const t0 = Date.now();
    while (shot.size < launch.length && Date.now() - t0 < 60000) {
      const state = await evalIn((k) => window.herdrWorld.sorties.track(k)?.state ?? null, shipKey);
      const due = launch.filter((v) => !shot.has(v.n) && (v.state === state || (state === 'outbound' && v.state !== 'outbound') || ['charging', 'jumping'].includes(state)));
      for (const view of due) {
        if (view.delay) await wait(view.delay);
        await fit(page, view.n);
        await pin(page, view);
        await wait(250);
        console.log(view.n, 'at', state);
        keep(view, await snap(page, dir, view.n));
        shot.add(view.n);
      }
      await wait(60);
    }
    await pin(page, null);
    await key(page, 'KeyV');
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const view of flight) {
      await fit(page, view.n);
      await rpin(page, view);
      await wait(1500);
      console.log(view.n, 'phase', JSON.stringify((await rep(page)).phase));
      keep(view, await snap(page, dir, view.n, true));
    }
    await rpin(page, null);
    const up = await until(page, (r) => r.vmode === 'orbit', 150000);
    console.log('orbit', up.vmode);
    await wait(3000);
    for (const view of orbit) {
      await fit(page, view.n);
      await rpin(page, view);
      await wait(1200);
      keep(view, await snap(page, dir, view.n, true));
    }
    await rpin(page, null);
    await key(page, 'KeyB');
    const home = await until(page, (r) => r.vmode === 'base', 120000);
    console.log('home', home.vmode);
  }

  // The way aboard: on foot at the porch, the doors opened with F (ladder down, canopy over).
  // (The page is loaded again first: a ship boarded into a room cannot be boarded to the porch.)
  if (held.length) {
    await page.reload({ waitUntil: 'load' });
    await setup();
    await page.setViewportSize({ width: 1280, height: 800 });
    console.log('board', await evalIn((k) => window.herdrWorld.voyage.drop(k), shipKey));
    await until(page, (r) => r.where === 'porch', 150000);
    await wait(800);
    console.log('doors', JSON.stringify((await find(page)).ajar));
    await wait(1200);
    for (const view of held) {
      await fit(page, view.n);
      const hidden = await clear(page, { eye: view.eye, sky: null });
      await pin(page, view);
      await wait(1500);
      console.log(view.n, 'hid', hidden);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    await restore(page);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
