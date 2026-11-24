// Matched shots of the TARDIS: one picture of our ship for each frame of the reference board
// (refs/tardis/board.md), the camera put where it best matches that frame's view. Outside, the
// berthed police box is shot from the frame's angle and framing, its doors shut or open as the
// frame has them, and the two materialising frames with the box held part way through its fade;
// inside, the owner walks in through the doors and each frame's camera is set in the console
// room where the frame's camera stands, looking where it looks. The green flight light is shot as
// the room heaves on take-off, the vortex and the box in space as the flight shows them. Then
// each pair is built: the reference frame left, ours right, both 600 px high, each half labelled.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-tardis.mjs <shots dir>      (OUT=<dir> for ours/<NN>.png)
//   ONLY=01,02,25 ...                                                   only those frames
//
// The page is set to the frames' shape (1600 x 924). Every overlay is hidden while shooting, so
// only the world is in the picture. A camera given here takes over from the walker's for the
// moment of the shot only: in the box's metres ('ship', moved with the hull) or the room's
// ('room'). The TARDIS is made ready to fly in this page only, as w-tardis.mjs does (ready()).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, copyFile } from 'node:fs/promises';
import { rep, walkTo, until, key, polar, aim as aimAt } from './common.mjs';
import { ready, boardIn, shut } from './w-tardis.mjs';

const SHIPS = path.join(process.env.HOME, 'herdr-ships');
const OUT = process.env.OUT || path.join(SHIPS, 'tardis', 'ours');
const PAIRS = process.env.PAIRS || path.join(SHIPS, 'tardis', 'pairs');
const REFS = path.join(SHIPS, 'refs', 'tardis', 'frames');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 739;  // the frames' 1600 x 924
// Frames with nothing of ours to match: what is shown in their place.
const MISSING = {};

// A camera outside, round the box: `a` the bearing from its middle (0 the doors, toward +x
// positive), `d` how far, `h` how high, `ly` the height looked at, `s` how far the box is moved
// right in the picture, in metres at the box.
const orbit = ({ a, d, h, ly, s = 0, fov }) => {
  const right = [Math.cos(a), -Math.sin(a)];
  return { at: [d * Math.sin(a), h, d * Math.cos(a)], look: [-s * right[0], ly, -s * right[1]], fov };
};

// The shots outside, in the box's metres: doors toward +z, its middle at x 0, z 0, 5.8 m to the
// top of its lamp. `open` shots are taken with the doors open; `fade` with the box that far
// through its dematerialisation (0 solid, 1 gone).
const BOX = [
  ['01', orbit({ a: 0.35, d: 16, h: 2.6, ly: 2.8, s: 2.4, fov: 22 })],                         // front three-quarter, the right side, box right of centre
  ['02', orbit({ a: -0.12, d: 24, h: 1.8, ly: 3.2, s: -1.6, fov: 22 })],                       // near square on, a little of the left side, far
  ['03', orbit({ a: -0.75, d: 16, h: 1.6, ly: 4.1, s: 0, fov: 37 })],                          // the front and the left side, low
  ['05', { at: [2.3, 6.6, 2.9], look: [-3.36, 1.8, -16.2], fov: 55 }],                         // from just over a corner, the roof low left
  ['06', { at: [0.35, 3.75, 4.55], look: [0.35, 3.73, 0], fov: 30 }],                          // the sign and the windows close, the plate's top below
  ['08', { at: [1.2, 2.9, 4.3], look: [1.1, 2.9, 1.45], fov: 39 }],                            // the front close, the plate at the left edge
  ['09', orbit({ a: 0.6, d: 13, h: 2.4, ly: 2.9, s: 3.8, fov: 29 })],                          // the front and the right side, box right
  ['10', orbit({ a: -0.5, d: 6.5, h: 1.8, ly: 2.6, s: 1.0, fov: 42 })],                        // close, the front and the left side, top cropped
  ['11', orbit({ a: 0, d: 18, h: 2.2, ly: 2.9, s: -0.4, fov: 30 })],                           // square on, full height
  ['35', { ...orbit({ a: 0.15, d: 10, h: 2.6, ly: 2.6, s: 0, fov: 42 }), fade: 0.45 }],        // materialising, half there
  ['36', { ...orbit({ a: -0.3, d: 20, h: 1.0, ly: 2.6, s: -4, fov: 32 }), fade: 0.6 }],        // materialising, faint, far
  ['04', { ...orbit({ a: -0.35, d: 12.5, h: 2.2, ly: 2.9, s: -1.6, fov: 33 }), open: true }],  // three-quarter, the right door open
  ['07', { at: [-0.06, 2.84, 2.45], look: [-0.06, 2.84, 1.45], fov: 40, open: true }],         // the plate close, the room through the door
  ['12', { at: [0.7, 2.7, 2.4], look: [-0.1, 2.5, -2.5], fov: 60, open: true }],               // in through the open doorway
];

// The room (plan.js), at the set's size: the console's middle at x 0, z 0, the platform the floor
// at y 0 and 3.5 m out; the ramp up to the landing (y 0.35) and the doors at z 6.0; the jump seat
// at [1.72, -0.78]; the six struts in the pit 4.05 m out; the wall 6.2 m out, upright to 2.3 m
// and leaning in to the canopy at 4.5 m; the ladder at bearing -1.75 up to the stair's landing
// (y 1.7), and the stair from there round the wall back to the gallery over the doors' left (y 2.75).
const ROOM = [
  ['14', { at: [1.9, 1.7, -1.0], look: [-1.2, 1.9, 6.0], fov: 50 }],                        // the doors from across the room, the console at right
  ['15', { at: [0.2, 2.05, 5.6], look: [-2.2, 0.8, 0.3], fov: 70 }],                        // from the doors down the walkway to the console, the stair at left
  ['16', { at: polar(-1.1, 2.9, 3.4), look: [0.3, 0, -0.3], fov: 64 }],                    // from high over the platform's edge, clear of the struts, the seat beyond the console
  ['17', { at: [-1.6, 0.9, 2.1], look: [0.6, 2.8, -1.0], fov: 64 }],                        // wide and low
  ['18', { at: [0.6, 2.05, 4.6], look: [-0.2, 1.4, 0], fov: 56 }],                          // from near the doors past a strut
  ['19', { at: polar(1.0, 3.0, 1.2), look: [-0.3, 1.3, -0.4], fov: 62 }],                   // past two struts, low
  ['20', { at: [0, 1.95, 4.4], look: [0, 2.5, -2], fov: 72 }],                              // the whole room square on, from the walkway's head between the near struts
  ['21', { at: polar(0.9, 3.2, 1.5), look: [0.3, 1.7, -0.2], fov: 56 }],                    // the console square on, the seat at right
  ['22', { at: polar(2.35, 2.4, 3.8), look: [0.15, 0.5, 0], fov: 62 }],                     // from high and to one side, the seat lower right
  ['23', { at: [1.0, 4.1, 1.1], look: [0, 0, 0], fov: 72 }],                                // from under the canopy looking down
  ['24', { at: [0.3, 3.4, 1.3], look: [0, 0, 0.2], fov: 70 }],                              // straight down past the rotor
  ['26', { at: [3.1, 1.7, 2.2], look: [0.5, 1.1, -1.0], fov: 50 }],                         // the console at left, the seat at right
  ['27', { at: [-0.8, 1.75, 1.75], look: [1.3, 1.3, -0.65], fov: 55 }],                     // the monitor close at left, the seat behind
  ['28', { part: 'tardis-flight', off: [-0.24, 0.1, 0.42], aim: [0, 0.06, 0], fov: 34 }],   // the helm's cast block close, low
  ['29', { at: [-1.5, 1.5, 0.75], look: [-0.4, 1.0, 0.15], fov: 52 }],                      // one side of the console close, the keys
  ['30', { at: [-2.4, 1.75, 2.3], look: [-3.0, 1.3, -1.6], fov: 62 }],                    // the wall ladder at left behind a strut, the console's green top at right
  ['31', { at: [1.15, 1.9, 0.9], look: [0, 1.9, 0], fov: 45 }],                             // the rotor close, its foot
  ['32', { at: [0.75, 4.1, -0.5], look: [0, 1.3, 0.1], fov: 60 }],                          // down the rotor from above
  ['33', { at: [0.7, 1.5, 2.3], look: [3.2, 1.6, -2.6], fov: 55 }],                         // the roundel wall, the console left and the seat in front
  ['34', { at: [0.0, 1.9, 3.6], look: [1.0, 1.55, 5.9], fov: 50 }],                         // the coat stand against the wall, level
  ['39', { at: polar(1.05, 3.15, 1.25), look: [0, 1.1, 0], fov: 62 }],                      // wide and low across the platform from just inside the foam rail
  ['40', { at: polar(-2.45, 4.7, 1.2), look: polar(-2.2, 6.2, 1.3), fov: 55 }],            // the wall close, level, clear of the landing's beams, the ladder side at right
  ['41', { at: polar(2.094, 3.9, 1.5), look: polar(2.094, 6.2, 1.45), fov: 50 }],           // a panel with its roundel pair and the lamp bars on the band
  ['42', { part: 'tardis-monitor', back: 0.42, lift: 0.02, fov: 42 }],                      // the monitor's screen close
  ['43', { at: polar(1.135, 1.55, 1.72), look: [-1.2, 1.3, -3.04], fov: 45 }],             // over the console top, the rotor's foot at left, the lamp shelf behind
  ['44', { at: [0.2, 2.05, 5.6], look: [-2.2, 2.0, 0.6], fov: 72 }],                         // from the doors' end down the walkway, the stair at left, the struts' X
  ['45', { at: polar(2.9, 1.0, 1.3), look: [0, 1.3, 0], fov: 44 }],                          // the rotor's foot close and level, the saucers and the bells under them
];

export default async ({ page, wait, shot, press, point, stand, evalIn }) => {
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const snap = async (nn) => {
    await wait(900);
    const file = await shot(`p${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };

  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await ready(page, wait);
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the frame is drawn.
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'tardis' && e.state === 'docked');  // the one ready() made
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__shot = null;
    const cam = world.camera;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      if (want.space === 'ship') {
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
      }
      cam.position.copy(at);
      cam.up.set(0, 1, 0);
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
      if (camera === cam) window.__drawn = scene === world.scene ? 'hangar' : 'room';
      if (window.__shot && camera === cam) apply();
      return render(scene, camera);
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => { window.__shot = null; });
  // The box part way through its fade, as its own depart.frame draws it; 0 puts it back.
  const fade = (p) => evalIn(async (q) => {
    const { default: spec } = await import('/world/ships/tardis.js');
    spec.depart.frame(q, window.__craft.userData.parts);
  }, p);

  // Outside: board (just inside the doors), step out to the porch, shoot the box shut, then open
  // its doors and shoot it open. The hangar is drawn only while the owner stands outside.
  console.log('board', JSON.stringify(await boardIn(page, wait)));
  await walkTo(page, [0.52, 0, 12], { label: 'out', where: 'porch' });
  await walkTo(page, [0.52, 0, 5.6], { label: 'off the box' });
  if ((await rep(page)).ajar > 0) await press('doors');
  console.log('doors shut outside', (await until(page, (x) => x.ajar <= 0, 15000)).ajar);
  // What stands round the berth and is not the ship is hidden while the box is shot: the berth's
  // sign (and any projection over it), beside the box under the same anchor, and the roaming
  // droids, each a group carrying its soft shadow disc (crew.js shade()).
  const clutter = (hide) => evalIn((h) => {
    const world = window.herdrWorld;
    const craft = window.__craft;
    const out = [];
    const here = craft.getWorldPosition(craft.position.clone());
    const near = (o) => o.getWorldPosition(o.position.clone()).distanceTo(here) < 15;
    if (craft.parent && craft.parent !== world.scene) for (const o of craft.parent.children) if (o !== craft && !o.isLight && near(o)) out.push(o);
    for (const o of world.scene.children) {
      if (o.children.some((c) => c.isMesh && c.geometry?.type === 'CircleGeometry' && Math.abs((c.material?.opacity ?? 1) - 0.34) < 0.01)) out.push(o);
    }
    // The berth's own name plate on the deck in front of the box, wherever it hangs: a small
    // drawn board within 9 m of the box that is no part of it.
    // Hidden whole: the highest group over the board that does not also hold the box.
    const holds = new Set();
    for (let p = craft; p; p = p.parent) holds.add(p);
    const mine = (o) => { for (let p = o; p; p = p.parent) if (p === craft) return true; return false; };
    const boards = [];
    world.scene.traverse((o) => {
      if (!(o.isMesh || o.isSprite) || mine(o) || !o.material?.map?.image) return;
      const image = o.material.map.image;
      if (!(image.getContext || image instanceof ImageBitmap)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius * Math.max(...o.getWorldScale(o.scale.clone()).toArray()) > 9) return;
      if (o.getWorldPosition(o.position.clone()).distanceTo(here) < 24) boards.push(o);
    });
    for (const o of boards) {
      let p = o;
      while (p.parent && p.parent !== world.scene && !holds.has(p.parent)) p = p.parent;
      if (!out.includes(p)) out.push(p);
      // The board's plinth, legs and brackets stand beside it in the same group: within 4 m of it
      // and no part of the box.
      const at = p.getWorldPosition(p.position.clone());
      for (const q of p.parent?.children ?? []) {
        if (q === p || holds.has(q) || mine(q) || q.isLight || out.includes(q)) continue;
        if (q.getWorldPosition(q.position.clone()).distanceTo(at) > 4) continue;
        let size = 0;                                       // small pieces only, never the deck it stands on
        q.traverse((m) => {
          if (!m.geometry) return;
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          size = Math.max(size, m.geometry.boundingSphere.radius * Math.max(...m.getWorldScale(m.scale.clone()).toArray()));
        });
        if (size < 2.5) out.push(q);
      }
    }
    for (const o of out) {
      if (h) { o.userData.shotWas ??= o.visible; o.visible = false; } else if (o.userData.shotWas !== undefined) { o.visible = o.userData.shotWas; delete o.userData.shotWas; }
    }
    return out.length;
  }, hide);
  console.log('hidden round the berth', await clutter(true));
  let open = false;
  for (const [nn, s] of BOX) {
    if (!want(nn)) continue;
    if (s.open && !open) {
      await walkTo(page, [0.52, 0, 3.0], { label: 'to the doors' });
      const r = await until(page, (x) => x.ajar >= 1, 15000);
      console.log('doors', r.ajar);
      open = true;
    }
    if (s.fade) await fade(s.fade);
    await aim({ ...s, space: 'ship' });
    await snap(nn);
    await free();
    if (s.fade) await fade(0);
  }
  await clutter(false);

  // Inside: through the doors as the owner walks them.
  if (!open) await walkTo(page, [0.52, 0, 3.0], { label: 'to the doors' });
  await walkTo(page, [0.52, 0, 0.3], { label: 'in', where: 'room' });
  await wait(1200);
  console.log('aboard', JSON.stringify(await rep(page)));
  // The cloister bell rings whenever a lent session is blocked, washing the room red; the frames
  // show the room at rest, so it is held off in this page for the pairs.
  console.log('cloister pinned off', await evalIn(() => {
    const drive = window.herdrWorld.voyage.drive();
    Object.defineProperty(drive, 'cloister', { get: () => false, set: () => {}, configurable: true });
    return drive.cloister;
  }));
  await stand([0, 0, 2.6], 0);
  await wait(800);

  // The doors shut from inside, close; then every view of the room.
  if (want('13')) {
    if ((await rep(page)).ajar > 0) await press('doors');
    const r = await until(page, (x) => x.ajar <= 0, 15000);
    console.log('doors shut', r.ajar);
    await aim({ space: 'room', at: [0.12, 1.9, 4.45], look: [0.1, 1.8, 6.0], fov: 54 });
    await snap('13');
    await free();
  }
  // A shot set by a part of the room: `back` metres out along the way its face looks and `lift`
  // up, looking at it; or `off` from it, looking at `aim` from it.
  const byPart = (s) => evalIn(({ part, back = 0, lift = 0, off = null, aim = [0, 0, 0] }) => {
    const o = window.herdrWorld.voyage.scene().getObjectByName(part);
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const c = o.getWorldPosition(o.position.clone());
    const look = [c.x + aim[0], c.y + aim[1], c.z + aim[2]];
    if (off) return { at: [c.x + off[0], c.y + off[1], c.z + off[2]], look };
    const n = o.getWorldDirection(o.position.clone());
    return { at: [c.x + n.x * back, c.y + n.y * back + lift, c.z + n.z * back], look };
  }, s);
  for (const [nn, s] of ROOM) {
    if (!want(nn)) continue;
    const placed = s.part ? await byPart(s) : null;
    if (s.part) console.log(nn, s.part, JSON.stringify(placed));
    await aim({ ...s, ...placed, space: 'room' });
    await snap(nn);
    await free();
  }

  // Flight: from the helm, the lever pointed at and worked with F. The green light as the room
  // heaves, the vortex as the flight shows it, and in orbit the scanner's view of the box in space.
  if (['25', '37', '38'].some(want)) {
    await stand([0, 0, 1.75], 0);
    await wait(600);
    await aimAt(page, 'tardis-flight');
    await wait(300);
    const got = await point('tardis-flight');
    console.log('point', JSON.stringify(got));
    await key(page, 'KeyF');
    await until(page, (r) => r.phase === 'lift', 20000);
    await wait(600);
    if (want('25')) {
      // The room heaves while the lift lasts; shoot once it is the room that is drawn.
      const drawn = await page.waitForFunction(() => window.__drawn === 'room' && window.herdrWorld.voyage.drive().phase === 'lift', null, { timeout: 4000, polling: 50 }).then(() => 'room', () => 'not the room');
      console.log('25 drawn', drawn);
      await aim({ space: 'room', at: [-1.8, 1.3, 2.6], look: [0.2, 2.2, 0], fov: 64 });
      await snap('25');
      await free();
    }
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'vortex', null, { timeout: 120000, polling: 50 });
    await wait(1500);
    // The flight's names are titles laid over the picture, like every other overlay the shots
    // hide; frame 38 is the vortex with none on screen, and one card follows the next with no gap.
    if (want('38')) {
      await page.evaluate(() => window.herdrWorld.voyage.scene()?.traverse((o) => { if (o.isMesh && o.renderOrder === 5) o.layers.set(31); }));
      await snap('38');
    }
    const orbitAt = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('phase', orbitAt.phase);
    await wait(2000);
    await shut(page);
    if (want('37')) {
      await press('scanner');
      await wait(2500);
      await snap('37');
      await key(page, 'KeyV');
      await wait(600);
    }
    await stand([0, 0, 1.75], 0);
    await wait(400);
    await aimAt(page, 'tardis-handbrake');
    await wait(300);
    console.log('point', JSON.stringify(await point('tardis-handbrake')));
    await key(page, 'KeyF');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }
  console.log('taken', taken.join(','));

  // The pairs: the reference frame left, ours right, both 600 px high, each half labelled.
  await mkdir(PAIRS, { recursive: true });
  const font = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(existsSync) ?? 'DejaVu-Sans';
  const label = (file, text) => ['(', file, '-resize', 'x600', '-gravity', 'NorthWest', '-font', font, '-pointsize', '24', '-fill', 'white', '-undercolor', '#000000B0', '-annotate', '+12+10', ` ${text} `, ')'];
  for (const ref of readdirSync(REFS).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort()) {
    const nn = ref.slice(0, 2);
    if (!want(nn)) continue;
    const ours = path.join(OUT, `${nn}.png`);
    if (!existsSync(ours)) {
      console.log(`FAILED: no ${ours}`);
      continue;
    }
    const note = MISSING[nn] ? `ours ${nn} -- ${MISSING[nn]}` : `ours ${nn}`;
    const pair = path.join(PAIRS, `${nn}.jpg`);
    execFileSync('magick', [...label(path.join(REFS, ref), `reference ${ref.replace(/\.jpg$/, '')}`), ...label(ours, note), '-background', '#111', '+append', '-quality', '88', pair]);
    console.log(`pair ${pair}`);
  }
};
