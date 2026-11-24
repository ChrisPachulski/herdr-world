// Matched shots of Slave I as it is built now, one for each frame of its reference board
// (refs/slave1/board.md), then each pair: the reference frame on the left, ours on the right, the
// same height. Outside, the berthed hull is orbited at the frame's angle and framing, with the
// other ships put out of sight and the hull turned on its berth so the camera stands in the open
// aisle (the bay's back wall is 13 m behind the base). In flight the hull is posed on its berth by
// its own code (hull.js upright, the gear folded, the thrusters lit), lifted clear of the deck, as
// flight.js poses it while it flies. Inside, the owner boards and the camera stands where the
// frame's camera stands; the seat view is taken from the pilot's seat.
//
//   PORT=4774 UNCAP=1 node run.mjs "" p-slave1.mjs <outdir>
//
// OURS (default <rig>/../ours), PAIRS (default <rig>/../pairs) and REFS (default
// <rig>/../../refs/slave1/frames) say where the pictures go and come from.
import path from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { berthed, install, alone, pose, bare, orbit, SHIP } from './shoot-slave1.mjs';
import { board, until, walkTo, closePanel, rep } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OURS = process.env.OURS || path.resolve(here, '..', 'ours');
const SHOTS = process.env.SHOTS || path.resolve(here, '..', 'shots');
const PAIRS = process.env.PAIRS || path.resolve(here, '..', 'pairs');
const REFS = process.env.REFS || path.resolve(here, '..', '..', 'refs', SHIP, 'frames');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;    // a few frames, by number
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1600;                                     // the reference frames' shape, 1600 x 680
const H = 680;

// The camera on the far side of its target from the bay's back wall: the hull is turned on its berth
// by this much so a camera at azimuth `az` of the hull stands at 45 degrees in the bay, in the aisle.
const spinFor = (az) => 45 - az;
// A look point moved across the view, so the hull stands to one side of the picture as it does in
// the frame: k metres to the right of the target (negative to the left), for a camera at `az`.
function aside(view, k) {
  const a = (view.az * Math.PI) / 180;
  const r = [Math.cos(a), 0, -Math.sin(a)];
  return { ...view, look: view.look.map((v, i) => v - k * r[i]) };
}
const at = (target, az, el, dist, fov, extra = {}) => ({ ...orbit(target, az, el, dist, fov, extra), az });

// Labels on the pairs, in a font found on this machine.
const FONT = [process.env.FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:\\Windows\\Fonts\\arial.ttf'].find((f) => f && existsSync(f));
const MISSING = new Set();                          // frames with nothing in our ship to match

function pairUp(nn) {
  const ref = readdirSync(REFS).find((f) => f.startsWith(`${nn}-`));
  const ours = path.join(OURS, `${nn}.png`);
  if (!ref || !existsSync(ours)) {
    console.log(`  pair ${nn}: ${ref ? 'no shot of ours' : 'no reference frame'}`);
    return;
  }
  const label = (text) => [...(FONT ? ['-font', FONT] : []), '-gravity', 'north', '-background', '#111', '-splice', '0x44', '-fill', 'white', '-pointsize', '26', '-annotate', '+0+8', text];
  const out = path.join(PAIRS, `${nn}.jpg`);
  execFileSync('magick', [
    '(', path.join(REFS, ref), '-resize', 'x600', ...label(`reference ${nn}: ${ref.replace(/^\d+-/, '').replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', 'x600', ...label(`ours ${nn}${MISSING.has(nn) ? ' (missing)' : ''}`), ')',
    '+append', '-quality', '88', out,
  ]);
  console.log(`pair ${out}`);
}

export default async ({ page, wait }) => {
  await mkdir(OURS, { recursive: true });
  await mkdir(PAIRS, { recursive: true });
  await mkdir(SHOTS, { recursive: true });
  await page.setViewportSize({ width: W, height: H });
  await berthed(page);
  await wait(2500);
  await install(page);
  await alone(page);
  const shoot = async (nn, view, settle) => (want(nn) ? bare(page, path.join(OURS, `${nn}.png`), view, settle) : null);

  ///////////////
  // Landed, outside
  ///////////////
  let p = await pose(page, {});
  const LAND = p.mid;                               // the lying hull's middle
  const landed = async (nn, view, extra = {}) => {
    if (!want(nn)) return;
    await pose(page, { spin: spinFor(view.az), ...extra });
    await shoot(nn, view);
  };
  // 01, 02: the true side profile, the broad end to the left, the camera low.
  await landed('01', at([LAND[0], LAND[1] - 0.5, LAND[2]], -90, 3, 27, 34));
  await landed('02', aside(at([LAND[0], LAND[1] - 1.0, LAND[2] + 1.5], -92, 1, 24, 36), -3));
  // 03: three-quarter from the broad end, low, the thrusters lit under the hull.
  await landed('03', at([LAND[0], LAND[1] - 0.5, LAND[2] + 1], -128, 3, 23, 38), { burn: 1 });
  // 08: the narrow tip close, from low in front of it: its end face, the guns on their ball mounts
  // either side (plan.js: tip at z -11, GUNS.mount at u 20.4).
  await landed('08', at([0, 6.4, -10.6], 165, 6, 4.2, 50));
  // 06: the base end lifting off, the ramp down (the hull's own doors()), the gear part folded and
  // the thrusters lit. 04 and 05, the ramp down on the berth, are taken once boarded, below.
  await landed('06', at([0, 4.5, -5], 180, 4, 17, 50), { ramp: 1, burn: 1, gear: 0.3, lift: 0.6 });

  ///////////////
  // In flight, posed on the berth
  ///////////////
  const flying = async (nn, view, extra = {}) => {
    if (!want(nn)) return;
    await pose(page, { swing: 1, gear: 1, burn: 1, clear: 3, spin: spinFor(view.az), ...extra });
    await shoot(nn, view);
  };
  p = await pose(page, { swing: 1, gear: 1, burn: 1, clear: 3 });
  const UP = p.mid;                                 // the standing hull's middle
  console.log('standing middle', JSON.stringify(UP));
  // The gun mount and the flank hatch, standing: the lying hull's points turned through the swing
  // (plan.js standing(1)) and measured from the standing hull's middle.
  const CANNONS = [UP[0], UP[1] - 9.65, UP[2] + 2.65];
  const HATCH = [UP[0] + 1.45, UP[1] - 5.7, UP[2] + 1.6];
  await flying('09', at(CANNONS, 35, -32, 6, 55), { clear: 8 });
  await flying('10', at(HATCH, 80, 4, 4.5, 50));
  // 26: through the canopy from outside, head-on, at the pilot's head: the room's own coordinates
  // are the standing hull's, so the red display (plan.js LAYOUT.display) and the seats are where the
  // room has them.
  await flying('26', { frame: 'hull', eye: [-0.3, 5.9, 8.8], look: [-0.7, 5.55, 5.0], fov: 40, az: 0 });
  await flying('11', at(UP, 28, -6, 40, 40));
  await flying('12', at(UP, -62, 6, 36, 42), { swing: 0.7 });
  await flying('13', at(UP, -95, 0, 42, 40));
  await flying('14', at(UP, 8, -30, 30, 46), { clear: 8 });
  await flying('15', aside(at(UP, -32, 14, 40, 40, { roll: 0.3 }), 8));
  await flying('16', at([0, 4.6, 9.8], 0, -20, 9, 60), { clear: 6 });
  await flying('17', at(UP, 180, 0, 36, 42));
  await flying('18', at(UP, 168, 32, 30, 48, { roll: -0.25 }));
  await flying('19', at(UP, 190, -38, 26, 52), { clear: 8 });
  await flying('20', at(UP, 176, 6, 46, 38));
  await flying('21', aside(at(UP, 166, 3, 58, 34), 10));

  ///////////////
  // The take-off, one fixed camera on the berth
  ///////////////
  // Side on from starboard, the broad end to the left, below the hull as the Cloud City pad's
  // camera is, while the hull lifts level and swings upright by its own code (flight.js).
  // From starboard and a little behind, so the back face swings toward the camera (24) and the
  // hull ends with its engines toward it as it leaves (25).
  // From starboard and behind (-160 degrees of the hull; the berth frame turns with the hull's spin),
  // so the back face swings toward the camera through the turn (24) and the hull ends back-face-on
  // with its exhausts lit as it leaves (25).
  const SIDE = { ...orbit([0, 12, 0], -160, -6, 56, 40), frame: 'berth' };
  const lifting = async (nn, k, gear, clear) => {
    if (!want(nn)) return;
    await pose(page, { swing: k, gear, burn: 1, clear, spin: spinFor(-160) });
    await shoot(nn, SIDE);
  };
  await lifting('22', 0.04, 0.6, 2.6);
  await lifting('23', 0.3, 1, 3.5);
  await lifting('24', 0.8, 1, 4.5);
  await lifting('25', 1, 1, 5.5);
  await pose(page, {});
  await alone(page, false);

  ///////////////
  // Aboard
  ///////////////
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await alone(page);
  await walkTo(page, [0, 0, -7.0], { label: 'foot', tol: 0.3 });
  await until(page, (r) => r.ajar >= 0.99, 15000);
  await wait(800);
  // 04, 05: the base end with the ramp down, the room drawn through the hatchway. The hull is turned on
  // its berth only for the picture and back before a step is taken.
  const spinBoarded = (deg) => page.evaluate(([id, d]) => {
    const w = window.herdrWorld;
    const key = w.sorties.list().find((s) => s.id === id)?.key;
    const craft = w.sorties.craft(key)?.craft;
    if (craft) craft.rotation.set(0, (d * Math.PI) / 180, 0);
  }, [SHIP, deg]);
  for (const [nn, view] of [['04', at([0, 1.5, -8.5], 180, 38, 32, 42)], ['05', at([0, 3.5, -6.5], 180, 10, 22, 48)]]) {
    if (!want(nn)) continue;
    await spinBoarded(spinFor(180));
    await shoot(nn, view, 1200);
  }
  await spinBoarded(0);
  await wait(400);
  // 07: on the ramp, close, looking up it to the lit doorway (the ramp's tread at z is y = 2 - (-2.1 - z) * 0.3125).
  await walkTo(page, [0, 0, -4.0], { label: 'ramp' });
  await wait(1200);
  await shoot('07', { frame: 'hull', eye: [0.62, 1.9, -4.6], look: [-0.15, 2.7, -2.1], fov: 58 }, 1200);
  // Up into the doorway and the rooms: a wide view of each area, to <shots>.
  await walkTo(page, [0, 0, -2.4], { label: 'door', where: 'ramp', tol: 0.3 });
  await walkTo(page, [0, 0, -1.4], { label: 'in', tol: 0.2 });
  await wait(1500);
  const room = (eye, look, fov) => ({ frame: 'room', eye, look, fov });
  const area = (name, view) => bare(page, path.join(SHOTS, `${name}.png`), view, 1000);
  await area('area-ramp-doorway', room([0, 3.7, -0.9], [0, 3.1, -2.4], 70));
  await area('area-ramp-vestibule', room([0.1, 3.7, -2.0], [0, 3.3, -0.3], 66));
  await area('area-passage', room([0, 3.7, -0.5], [0, 3.1, 2.6], 70));
  await area('area-hold-port', room([-0.4, 3.7, 3.2], [2.1, 3.0, 5.2], 74));
  await area('area-hold-starboard', room([0.5, 3.7, 3.2], [-2.2, 3.1, 4.8], 74));
  await area('area-hold-forward', room([0, 3.7, 3.2], [0, 3.0, 6.5], 74));
  await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'));
  await until(page, (r) => r.zone === 'cockpit', 20000);
  await wait(1500);
  await area('area-cockpit', room([0.2, 6.2, 3.1], [0, 5.4, 5.6], 78));
  // The cockpit, for frames 27 to 35, placed for the room's coordinates in plan.js.
  await shoot('27', room([-0.1, 5.75, 3.05], [0.1, 5.45, 5.5], 72), 1200);
  await shoot('28', room([-0.5, 5.5, 5.55], [-0.5, 5.4, 4.6], 52));
  await shoot('29', room([-0.5, 5.6, 5.2], [-0.5, 5.6, 4.5], 46));
  await shoot('30', room([-0.2, 5.75, 3.3], [0.0, 5.3, 4.5], 62));
  await shoot('31', room([1.0, 5.55, 3.2], [-0.9, 5.4, 5.0], 60));
  await shoot('32', room([-0.3, 5.9, 4.2], [-0.2, 5.5, 5.5], 40));
  await shoot('33', room([-0.9, 5.7, 4.9], [0.0, 5.3, 5.6], 52));
  await shoot('34', room([-0.4, 5.7, 4.7], [-0.4, 5.15, 5.4], 36));
  // 35: the seat view, from the pilot's seat.
  if (want('35')) {
    await page.evaluate(() => window.herdrWorld.voyage.press('cockpit-seat'));
    await until(page, (r) => !!r.sitting, 10000);
    await wait(2500);
    await closePanel(page);
    await page.mouse.move(W / 2, H / 2);
    await shoot('35', null, 1200);
    console.log('seated', JSON.stringify((await rep(page)).sitting));
  }

  ///////////////
  // The pairs
  ///////////////
  for (let n = 1; n <= 35; n += 1) {
    const nn = String(n).padStart(2, '0');
    if (want(nn)) pairUp(nn);
  }
};
