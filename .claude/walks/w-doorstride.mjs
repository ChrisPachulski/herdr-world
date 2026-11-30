// Walks out and in through a ship's doors at the slowest frame the world moves by, where a floor
// that ran on past the doorway for less than that frame's stride once stopped the owner (the
// Heron's gate, the Planet Express ship's stair doors, the Twinhull's stair). The page is held to
// one frame every 52 ms, so every stride is the longest there is, and the feet are set down at
// several places before the open doors and walked at them with W held.
//
//   SHIP=heron,planetexpress PORT=<port> node run.mjs "" w-doorstride.mjs out
//
// SHIP is one ship or several with commas between; left out, every ship walked into is walked.
// Each ship is berthed in this page only (walk-with-berth.mjs) unless a bridge berths it already.
// Which walks are tried comes from the same walk without a browser (world/ships/doorways.mjs):
// only places it gets through are walked here, and every one of them must go through here too.
import { berth } from './walk-with-berth.mjs';
import { board, closePanel, rep, until } from './common.mjs';

const GAP = 52;                                     // milliseconds between frames: just over the 0.05 s a frame is held to
const SHARES = [0, -0.5, 0.5];                      // places across the doorway, as shares of its half width
const BACKS = [0.3, 0.23, 0.16, 0.09];              // hull metres before the doorway that a walk starts

// Hold the page to one frame every `gap` ms (0 lets it run), and count the frames.
const pace = (page, gap) => page.evaluate((ms) => {
  if (!window.doorstride) {
    const raf = window.requestAnimationFrame.bind(window);
    const told = { gap: 0, frames: [] };
    window.doorstride = told;
    window.requestAnimationFrame = (frame) => {
      const run = (now) => {
        told.frames.push(performance.now());
        if (told.frames.length > 400) told.frames.splice(0, 200);
        frame(now);
      };
      return told.gap ? setTimeout(() => raf(run), told.gap) : raf(run);
    };
  }
  window.doorstride.gap = ms;
  window.doorstride.frames.length = 0;
}, gap);

// The middle gap between the frames drawn since pace() was last called, in ms.
const gapOf = (page) => page.evaluate(() => {
  const at = window.doorstride.frames;
  const gaps = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b);
  return gaps.length ? +gaps[gaps.length >> 1].toFixed(1) : null;
});

// The walks to try at a ship's doors: where each starts, and what the walk without a browser makes of it.
const walksOf = (page, ship, shares, backs) => page.evaluate(async ([id, across, back]) => {
  const spec = (await import(`/world/ships/${id}.js`)).default;
  const { footing } = await import('/world/ships/doorways.mjs');
  const { FRAME } = await import('/world/floorplan.js');
  const feet = footing(spec.interior);
  const [doors] = feet.ways;
  const walks = [];
  for (const share of across) {
    for (const far of back) {
      for (const going of ['out', 'in']) {
        const start = feet.before(doors, going, share * (doors.half - 0.01), far);
        if (start) walks.push({ going, share, far, start, model: feet.walk({ ...start }, FRAME), whole: feet.walk({ ...start }, FRAME, true) });
      }
    }
  }
  return walks;
}, [ship, shares, backs]);

const put = (page, start) => page.evaluate((at) => {
  const feet = window.herdrWorld.voyage.drive().feet;
  Object.assign(feet, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, pitch: 0 });
}, start);

const ajar = (page) => page.evaluate(() => window.herdrWorld.voyage.drive().ajar ?? 0);

// Hold W until the feet are through the doors or two seconds have gone.
async function hold(page, from) {
  await page.keyboard.down('KeyW');
  try {
    const got = await until(page, (r) => r.where !== from, 2000, 25);
    return { through: !got.timedOut, where: got.where, feet: got.feet };
  } finally {
    await page.keyboard.up('KeyW');
  }
}

export const pin = true;

export default async ({ page, wait }) => {
  const asked = (process.env.SHIP ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  const ships = asked.length ? asked : await page.evaluate(async () => (await import('/world/ships/index.js')).SHIPS.filter((spec) => spec.interior?.entry === 'walk').map((spec) => spec.id));
  const failed = [];
  let walked = 0;
  for (const ship of ships) {
    const fail = (why) => {
      failed.push(`${ship}: ${why}`);
      console.log(`NOT REACHED  ${ship}: ${why}`);
    };
    try {
      await berth(page, ship);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
      await wait(500);
      const aboard = await board(page, wait, ship);
      if (aboard.timedOut) {
        fail('not boarded');
        continue;
      }
      await closePanel(page);
      for (let k = 0; k < 4 && (await rep(page)).sitting; k += 1) {
        await page.keyboard.press('Escape');
        await wait(600);
      }
      const walks = (await walksOf(page, ship, SHARES, BACKS)).filter((walk) => walk.model === 'through');
      const first = walks.find((walk) => walk.going === 'out');
      if (!first) {
        fail('the walk without a browser gets no walk out through the doors');
        continue;
      }
      // Before the doors, facing them: they open as the owner comes near. Looking away and back
      // makes that a fresh coming near, for an owner set down close to them already.
      await put(page, { ...first.start, yaw: first.start.yaw + Math.PI });
      await wait(400);
      await put(page, first.start);
      let open = false;
      for (let t = 0; t < 80 && !open; t += 1) {
        open = await ajar(page) >= 0.999;
        if (!open) await wait(150);
      }
      if (!open) {
        fail(`the doors did not open (ajar ${(await ajar(page)).toFixed(2)})`);
        continue;
      }
      await pace(page, GAP);
      await wait(600);
      const slow = await gapOf(page);
      // Out and in by turns, each walk from the side the owner is on. When the walks one way run
      // out, the first of them is walked again, uncounted, to bring the owner back for the rest.
      const todo = { out: walks.filter((walk) => walk.going === 'out'), in: walks.filter((walk) => walk.going === 'in') };
      const back = { out: todo.out[0], in: todo.in[0] };
      let through = 0;
      let refusedBefore = 0;
      const stopped = [];
      for (let turns = 0; (todo.out.length || todo.in.length) && turns < 3 * walks.length; turns += 1) {
        const here = (await rep(page)).where;
        const going = here === 'room' ? 'out' : 'in';
        const counted = todo[going].length > 0;
        const walk = counted ? todo[going].shift() : back[going];
        if (!walk) {
          stopped.push(`no walk ${going} to come back by, with ${todo.out.length + todo.in.length} walks left`);
          break;
        }
        await put(page, walk.start);
        await wait(120);
        const got = await hold(page, here);
        await wait(120);
        if (!counted) {
          if (got.through) continue;
          stopped.push(`the walk ${going} to come back by stopped, with ${todo.out.length + todo.in.length} walks left`);
          break;
        }
        walked += 1;
        if (walk.whole !== 'through') refusedBefore += 1;
        if (got.through) through += 1;
        else stopped.push(`${walk.going} from ${walk.far} m, ${walk.share} of the half width off the middle: stopped at ${JSON.stringify((got.feet ?? []).map((v) => +(+v).toFixed(3)))}`);
      }
      const frames = await gapOf(page);
      await pace(page, 0);
      const line = `${through} of ${walks.length} walks through the doors with frames ${frames ?? slow} ms apart (${refusedBefore} of them refused by one stride a frame)`;
      if (stopped.length || through !== walks.length || !(frames >= 50)) fail(`${line}; ${stopped.slice(0, 4).join('; ')}${frames >= 50 ? '' : '; the frames were not held to 50 ms'}`);
      else console.log(`REACHED  ${ship}: ${line}`);
    } catch (error) {
      fail(String(error.message).split('\n')[0]);
      await pace(page, 0).catch(() => {});
    }
  }
  console.log(failed.length ? `WALK FAILED: ${failed.join(' | ')}` : `WALK PASSED (${ships.length} ships, ${walked} walks)`);
};
