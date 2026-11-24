// The way on and off the Twinhull, timed as the owner plays it (contract.md, "Walking in"): look at
// the ship from the aisle and press F, and they stand just inside after a short dip to dark, never
// stopped outside; Esc from the bay, and walk out from under her. Then the porch way: set down at
// the foot of the stair, it comes down by itself, and W alone walks them up and in.
//
//   BERTH=twinhull SHOT_HUD=1 PORT=<port> UNCAP=1 node run.mjs "" e-twinhull-entry.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const common = await import(pathToFileURL(path.resolve('common.mjs')).href);
const { rep, key, until, closePanel } = common;

// What is on screen this frame: where the owner is, how far the stair is down, the toast, the dark.
const now = (page) => page.evaluate(() => {
  const { voyage, camera, walker } = window.herdrWorld;
  const r = voyage.report();
  const drive = voyage.drive();
  const seen = (id) => {
    const el = document.getElementById(id);
    return el && !el.hidden && getComputedStyle(el).display !== 'none' ? el.textContent.trim().slice(0, 90) : '';
  };
  return {
    ms: Math.round(performance.now()),
    mode: r.mode,
    cabin: r.cabin?.mode,
    where: r.cabin?.where,
    feet: r.cabin?.feet?.map((v) => +v.toFixed(2)),
    ajar: +drive.ajar.toFixed(2),
    toast: seen('toast'),
    target: seen('target'),
    eye: camera.position.toArray().map((v) => +v.toFixed(2)),
    walker: walker.position.toArray().map((v) => +v.toFixed(2)),
  };
});

// Put the walker on the deck at a point of the ship's berth, looking at her.
const stand = (page, from) => page.evaluate(([at]) => {
  const { sorties, walker } = window.herdrWorld;
  const found = sorties.list().find((entry) => entry.id === 'twinhull' && entry.state === 'docked');
  if (!found) return null;
  const { craft } = sorties.craft(found.key);
  const Vector3 = walker.position.constructor;
  craft.updateWorldMatrix(true, false);
  walker.go(craft.localToWorld(new Vector3(...at)), craft.localToWorld(new Vector3(0, 4, 4)), 0);
  return found.key;
}, [from]);

const LOOKING = [-10, 2.3, 11];                  // off her starboard bow, clear of the ship berthed ahead of her
const INSIDE_MS = 1500;                          // F to inside: a 0.2 s dip plus the frames around it

export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((entry) => entry.id === 'twinhull'), null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  const bad = [];
  const expect = (label, ok) => {
    console.log(`${ok ? 'PASS' : 'FAILED:'} ${label}`);
    if (!ok) bad.push(label);
  };

  // Look at her and press F: just inside, without stopping on the porch or being told to do anything.
  console.log('berth', await stand(page, LOOKING));
  await wait(1200);
  await shot('entry-1-looking');
  const from = await now(page);
  console.log('looking', JSON.stringify(from));
  await key(page, 'KeyF');
  let aboard = null;
  let outside = false;
  let told = '';
  for (let i = 0; i < 80; i += 1) {
    const s = await now(page);
    if (i % 4 === 0) console.log(' ', JSON.stringify(s));
    if (s.where === 'porch') outside = true;
    if (/press f/i.test(s.toast)) told = s.toast;
    if (s.where === 'room') {
      aboard = s;
      break;
    }
    await wait(50);
  }
  expect('looking at her names her', /twinhull/i.test(from.target));
  expect(`inside on F alone (${aboard ? aboard.ms - from.ms : '-'} ms)`, !!aboard && aboard.ms - from.ms <= INSIDE_MS);
  expect('never stopped outside on the way in', !outside);
  expect('nothing on screen tells them to press F', !told);
  await shot('entry-2-inside');

  // Up to the bay, then out by Esc.
  await page.keyboard.down('KeyW');
  await wait(420);
  await page.keyboard.up('KeyW');
  await shot('entry-3-bay');
  await closePanel(page);
  await key(page, 'Escape');
  let stale = 0;
  let midway = false;
  for (let i = 0; i < 24; i += 1) {
    const s = await now(page);
    console.log('  out', JSON.stringify(s));
    // On the deck again while the dark lifts, and the picture still taken from where they stood in the room.
    if (s.mode === 'base' && Math.hypot(s.eye[0] - s.walker[0], s.eye[2] - s.walker[2]) > 1) {
      stale += 1;
      if (!midway) await shot('exit-0-dark-lifting');
      midway = true;
    }
    if (s.mode === 'base' && s.cabin === 'none') break;
    await wait(50);
  }
  if (stale) console.log(`WARNING: world/cabin.js 'leaving' drew the deck from the room's camera as the dark lifted (${stale} samples)`);
  await wait(600);
  const out = await now(page);
  expect('Esc lands on the deck', out.mode === 'base');
  await shot('exit-1-deck');
  await page.keyboard.down('KeyW');
  await wait(1500);
  await page.keyboard.up('KeyW');
  const off = await now(page);
  expect('walks on from where Esc left them', Math.hypot(off.eye[0] - out.eye[0], off.eye[2] - out.eye[2]) > 1);
  console.log('off', JSON.stringify(off));
  await shot('exit-2-walked-off');

  // The porch way: set down at the foot of the stair, it comes down unasked, W alone walks up and in.
  await page.evaluate(() => window.herdrWorld.voyage.drop('twinhull', 'porch'));
  const there = await until(page, (r) => r.where === 'porch', 30000, 100);
  expect('set down on the porch', there.where === 'porch');
  await wait(700);
  await shot('entry-4-porch');
  let down = await now(page);
  for (let i = 0; i < 60 && down.ajar < 1; i += 1) {
    await wait(100);
    down = await now(page);
  }
  expect(`the stair comes down by itself (${down.ajar})`, down.ajar === 1);
  await page.keyboard.down('KeyW');
  const walked = await until(page, (r) => r.where === 'room', 15000, 100);
  await page.keyboard.up('KeyW');
  expect('up the stair and inside on W alone', walked.where === 'room');
  await shot('entry-5-walked-in');
  console.log(bad.length ? `ENTRY FAILED: ${bad.join('; ')}` : 'ENTRY PASSED', JSON.stringify(await rep(page)).slice(0, 80));
};
