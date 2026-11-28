// Matched shots of Slave I as it is built now, one for each frame of its reference board
// (refs/slave1/board.md), then each pair: the reference frame on the left, ours on the right, the
// same height. Outside, the berthed hull is orbited at the frame's angle and framing, with the
// other ships put out of sight and the hull turned on its berth so the camera stands in the open
// aisle (the bay's back wall is 13 m behind the base). In flight the hull is posed on its berth by
// its own code (hull.js upright, the gear folded, the thrusters lit), lifted clear of the deck, as
// flight.js poses it while it flies. Inside, the owner boards and the camera stands where the
// frame's camera stands; the seat view is taken from the pilot's seat.
//
//   PORT=4774 UNCAP=1 node run.mjs "" <worktree>/.claude/walks/p-slave1.mjs <outdir>
//
// OURS (default <rig>/../ours), PAIRS (default <rig>/../pairs) and REFS (default
// <rig>/../../refs/slave1/frames) say where the pictures go and come from.
import path from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { berthed, install, alone, pose, bare, orbit, SHIP } from './shoot-slave1.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const scratch = process.env.LANE ? path.resolve(process.env.LANE, '..') : path.resolve(here, '..');
const OURS = process.env.OURS || process.env.OUT || path.join(scratch, 'ours');
const SHOTS = process.env.SHOTS || path.join(scratch, 'shots');
const PAIRS = process.env.PAIRS || path.join(scratch, 'pairs');
const REFS = process.env.REFS || path.resolve(scratch, '..', 'refs', SHIP, 'frames');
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
const part = (name, eye, look, fov, extra = {}) => ({ frame: 'part', part: name, eye, look, fov, ...extra });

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
    '(', ours, '-resize', 'x600', ...label(`ours ${nn}`), ')',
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
  await landed('01', at([LAND[0], LAND[1] - 0.5, LAND[2]], 90, 3, 27, 34), { slab: true });
  await landed('02', aside(at([LAND[0], LAND[1] - 1.0, LAND[2] + 1.5], 92, 1, 24, 36), 3));
  // 03: three-quarter from the broad end, low, the thrusters lit under the hull.
  await landed('03', at([LAND[0], 2.4, LAND[2] + 1], 109, -4, 24, 40), { burn: 1, wash: 1, lift: 0.84 });
  // 36: the wing housing close, from port, low: the round arch with its flange ring, the piston
  // inside it and the green shoulder round it (plan.js WING.pivot, ARCH).
  await landed('36', at([4.65, 3.05, 5.38], 62, 8, 7.1, 51), { neutral: true });
  // 08: the landed side profile at the narrow tip: the fuselage's slanted end face, the gun on its ball
  // mount standing up from it, and the round-arched housing in the broad end at the far side.
  await landed('08', aside(at([LAND[0], LAND[1] - 0.2, LAND[2] - 1.5], 90, 2, 24, 36), 2));
  // 06: early lift with the doorway open, the ramp down and the gear still deployed.
  const jango = { livery: 'jango', neutral: true };
  await landed('04', at([0, 1.9, -7.1], 172, 34, 31, 38), { ...jango, ramp: 1 });
  await landed('05', at([0, 3.15, -6.4], 177, 13, 22, 44), { ...jango, ramp: 1 });
  await landed('06', at([0, 3.6, -5.3], 166, -8, 19, 44), { ...jango, ramp: 1, burn: 1, wash: 1, lift: 1.12 });
  await landed('07', at([0, 3.5, -6.4], 180, 4, 20, 41), { ...jango, ramp: 1 });

  ///////////////
  // In flight, posed on the berth
  ///////////////
  const flying = async (nn, view, extra = {}) => {
    if (!want(nn)) return;
    await pose(page, { swing: 1, stow: 1, gear: 1, burn: 1, clear: 3, spin: spinFor(view.az), ...extra });
    await shoot(nn, view);
  };
  p = await pose(page, { swing: 1, stow: 1, gear: 1, burn: 1, clear: 3 });
  const UP = p.mid;                                 // the standing hull's middle
  console.log('standing middle', JSON.stringify(UP));
  const bay = (eye, aim, fov, extra) => part('charge-bay', eye, aim, fov, extra);
  if (want('09')) {
    await pose(page, { swing: 1, stow: 1, gear: 1, clear: 7, spin: -33, bay: 1, neutral: true });
    await shoot('09', bay([4.3, 2.1, -5.3], [0, 0.47, -1.6], 53, { near: 0.05 }));
  }
  if (want('10')) {
    await pose(page, { ...jango, swing: 1, stow: 1, gear: 1, clear: 4, spin: -35, bay: 1 });
    await shoot('10', bay([3.45, 1.12, -2.08], [0.09, 0.63, -0.45], 49, { near: 0.05 }));
  }
  if (want('38')) {
    await pose(page, { ...jango, neutral: false, swing: 1, stow: 1, gear: 1, clear: 7, spin: -40, bay: 1, staged: true });
    const depth = await page.evaluate(async () => (await import('/world/ships/slave1/plan.js')).CHARGE_BAY.depth);
    await shoot('38', bay([0.102 - depth, 0.02, 0], [1.1, -0.02, 0], 103, { near: 0.025 }));
  }
  // 26: through the canopy from outside, looking across the low sill with the hull landed.
  await landed('26', { frame: 'hull', eye: [2.1, 9.05, -1.6], look: [0.02, 7.18, 3.3], fov: 37, az: 160 }, jango);
  await flying('11', at(UP, 28, -6, 40, 40));
  await flying('12', at(UP, -10, -25, 28, 46, { roll: 0.25 }), { clear: 8, neutral: true });
  await flying('13', at(UP, -47, 0, 42, 40));
  await flying('14', at([UP[0], UP[1] - 0.5, UP[2]], 29, -18, 37, 44), { clear: 8, neutral: true });
  await flying('15', aside(at(UP, -32, 14, 40, 40, { roll: 0.3 }), 2));
  // 16: look just over the low sill, close enough to resolve both louvre banks.
  await landed('16', { frame: 'hull', eye: [-0.13, 9.0, -2.6], look: [0.02, 7.18, 3.3], fov: 36, az: 180 }, jango);
  await flying('17', at(UP, 180, 0, 36, 42));
  await flying('18', at(UP, 168, 32, 30, 48, { roll: -0.25 }));
  await flying('19', at([UP[0], UP[1] + 2.4, UP[2]], 200, -30, 19, 51), { clear: 8 });
  await flying('20', at(UP, 176, 6, 46, 38));
  // 37: the back face close, the long slot and the nozzles lit and the bolted plates between them.
  await flying('29', at([UP[0], UP[1] + 2.4, UP[2]], 205, 14, 13, 50), { clear: 8, neutral: true });
  await flying('37', at([UP[0] - 0.65, UP[1] + 3.74, UP[2]], 157, -8, 9.5, 47, { roll: 0.26 }), { ...jango, neutral: false });
  await flying('21', aside(at(UP, 166, 3, 58, 34), 10), { tone: 'cool' });

  await pose(page, {});
  const cockpit = ['27', '28', '30', '31', '32', '33', '34', '35'];
  const takeoff = ['22', '23', '24', '25'];
  if (!ONLY || [...cockpit, ...takeoff].some(want)) {
    const room = (eye, look, fov) => ({ frame: 'room', eye, look, fov, near: 0.045 });
    const fitting = (name, eye, look, fov) => part(name, eye, look, fov, { room: true, near: 0.025 });
    const berthView = orbit([0, 10.7, -0.6], 139, 11, 34, 48);
    const { key, fixed } = await page.evaluate(([id, view]) => {
      const world = window.herdrWorld;
      const { key } = world.sorties.list().find((s) => s.id === id);
      const craft = world.sorties.craft(key).craft;
      craft.updateWorldMatrix(true, false);
      const toWorld = (point) => craft.localToWorld(craft.position.clone().set(...point)).toArray();
      if (!world.voyage.drop(id, 'cockpit')) throw new Error('Slave I could not be boarded for photography');
      return { key, fixed: { ...view, frame: 'world', eye: toWorld(view.eye), look: toWorld(view.look) } };
    }, [SHIP, berthView]);
    await page.waitForFunction(() => window.herdrWorld.voyage.scene()?.getObjectByName('slave1-station-pivot'));

    await shoot('31', room([0.94, 5.82, 4.39], [-0.50, 5.55, 4.73], 70));
    await shoot('28', fitting('slave1-comms', [0.06, -0.02, 0.61], [0, -0.02, 0], 47));
    await shoot('32', fitting('slave1-scope', [-0.21, 0.09, 0.86], [-0.17, 0, 0], 52));
    await shoot('33', fitting('slave1-scope', [-0.59, -0.08, 0.86], [-0.1, -0.21, 0], 48));
    await shoot('34', fitting('slave1-scope', [-0.035, 0.015, 0.48], [0, 0, 0], 38));

    if (['27', '30', '35', ...takeoff].some(want)) {
      await page.evaluate(() => {
        if (!window.herdrWorld.voyage.press('cockpit-seat')) throw new Error('Could not sit at the helm');
      });
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().seated);
      await page.evaluate(([key, canopy]) => {
        const world = window.herdrWorld;
        if (canopy) window.__slave1Departure = { room: world.voyage.scene(), craft: world.sorties.craft(key).craft };
        const panel = document.getElementById('panel');
        if (panel && !panel.hidden && getComputedStyle(panel).display !== 'none') {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
        }
        document.activeElement?.blur?.();
        world.voyage.press('cockpit-launch');
      }, [key, want('35')]);
      await page.waitForFunction((id) => window.herdrWorld.sorties.track(id)?.state === 'winding', key);
      const ready = await page.addStyleTag({ content: '#shade { visibility: hidden !important; }' });
      try {
        // Pause only the sortie clock at each shutter release. The same launch drives every pose.
        for (const [nn, state, after] of [['22', 'lifting', 1.10], ['23', 'lifting', 1.72], ['24', 'lifting', 2.23], ['35', 'lifting', 2.94], ['25', 'outbound', 1.14]]) {
          if (!want(nn)) continue;
          await page.waitForFunction(([id, phase, time]) => {
            const { sorties } = window.herdrWorld;
            const track = sorties.track(id);
            if (track?.state !== phase || track.t < time) return false;
            window.__slave1Tick = sorties.tick;
            sorties.tick = () => {};
            return true;
          }, [key, state, after], { timeout: 25000, polling: 'raf' });
          try {
            const view = nn === '35'
              ? { ...room([-0.47, 5.73, 4.49], [-0.26, 6.03, 6.08], 62), frame: 'departure' }
              : fixed;
            await shoot(nn, view, nn === '35' ? 450 : 100);
          } finally {
            await page.evaluate((canopy) => {
              window.herdrWorld.sorties.tick = window.__slave1Tick;
              delete window.__slave1Tick;
              if (!canopy) return;
              const capture = window.__slave1Departure;
              for (const [object, material, order] of capture.before ?? []) {
                object.material = material;
                object.renderOrder = order;
              }
              capture.windows?.dispose();
              delete window.__slave1Departure;
            }, nn === '35');
          }
        }
      } finally {
        await ready.evaluate((node) => node.remove());
      }
      if (['27', '30'].some(want)) {
        await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'orbit', null, { timeout: 90000 });
        await shoot('27', room([0.22, 5.47, 5.96], [0, 5.52, 4.34], 68));
        await shoot('30', room([-0.05, 5.85, 6.0], [0.02, 5.46, 4.43], 73));
      }
    }
  }

  for (let n = 1; n <= 38; n += 1) {
    const nn = String(n).padStart(2, '0');
    if (want(nn)) pairUp(nn);
  }
};
