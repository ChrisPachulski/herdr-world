// The Heron's flight deck frame rate seated at the helm on its berth, set beside the Falcon's cockpit
// seat on its berth in the same page: both look out at the hangar, so the hangar's own cost is in
// both. The Heron is measured as built, then with its panel screen's camera narrowed to `NARROW`
// degrees (plan.js SCREEN, changed in this page only, to see what a narrower camera would save),
// then with the screen dark and with every window and screen dark (the room alone).
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" p-heron-seat-rate.mjs <outdir>
//
// Copy beside the rig's common.mjs to run (the rig's README).
import { rep, until, fps, closePanel } from './common.mjs';

const NARROW = Number(process.env.NARROW || 30);

// Into a ship's area, then into its seat; the camera held on the seat's own look.
async function seat(page, wait, press, ship, area, control) {
  await page.evaluate(([s, a]) => window.herdrWorld.voyage.drop(s, a), [ship, area]);
  await until(page, (x) => x.zone && x.where === 'room', 150000);
  await wait(2500);
  await closePanel(page);
  await press(control);
  await wait(2500);
  await closePanel(page);
  const r = await rep(page);
  console.log('seated', ship, JSON.stringify(r.sitting ?? null));
  await wait(1500);
}

export default async ({ page, wait, press, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 1, null, { timeout: 90000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await seat(page, wait, press, 'falcon', 'cockpit', 'cockpit-helm');
  await shot('rate-falcon-seat');
  await fps(page, 'Falcon: cockpit seat on its berth');
  await page.keyboard.press('Escape');
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(1500);
  await seat(page, wait, press, 'heron', 'flight', 'helm');
  await shot('rate-heron-seat');
  await fps(page, 'Heron: helm seat on its berth');
  const was = await page.evaluate(async (fov) => {
    const plan = await import(`${location.origin}/world/ships/heron/plan.js`);
    const before = plan.SCREEN.fov;
    plan.SCREEN.fov = fov;
    return before;
  }, NARROW);
  await wait(1200);
  await shot('rate-heron-seat-narrow');
  await fps(page, `Heron: helm seat, the screen's camera at ${NARROW} degrees (was ${was})`);
  await page.evaluate(async (fov) => {
    const plan = await import(`${location.origin}/world/ships/heron/plan.js`);
    plan.SCREEN.fov = fov;
  }, was);
  const dark = (what) => page.evaluate((w) => {
    window.herdrWorld.voyage.scene().traverse((o) => {
      if (o.userData?.outside && (w === 'all' || o.userData.outside === w)) o.visible = false;
    });
  }, what);
  await dark('screen');
  await wait(1000);
  await fps(page, 'Heron: helm seat, the screen dark');
  await dark('all');
  await wait(1000);
  await fps(page, 'Heron: helm seat, the room alone');
  console.log('final', JSON.stringify(await rep(page)));
};
