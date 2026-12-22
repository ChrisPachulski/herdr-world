// The README's shots, in the order they are taken: where to stand, what to press and what to keep.
// Each opens a page of its own on the demo. `name` is the film, or the first picture, it makes;
// `stills` are pictures taken on the way. Everything is done with the page's own keys and the feet
// the page gives, on the ships the made-up fleet has berthed (demo/tasks.mjs).
import { HEAD, LANDING, SEAT } from '../../world/ships/tardis/plan.js';

const HALL = -88;                                   // the middle of the round hangar, on z
const FILM = { width: 1600, height: 900 };
const WIDE = { width: 1600, height: 900, scale: 2 };
const WINDOW = { width: 1120, height: 630, scale: 2 };
const LARGE = { width: 1920, height: 1080 };
const POINTERS = '#control-tip, #crosshair, #target, #toast';
const ease = (t) => t * t * (3 - 2 * t);

const round = (turn, far) => [Math.sin(turn) * far, 0, HALL + Math.cos(turn) * far];
// Stand in the hangar at `from`, `up` metres above the deck, facing `to`.
const stand = (page, from, to, up = 0) => page.evaluate(([a, b, lift]) => {
  const { walker } = window.herdrWorld;
  const V = walker.position.constructor;
  walker.go(new V(...a), new V(...b), 0, lift);
}, [from, to, up]);

const isOpen = (page) => page.evaluate(() => document.body.dataset.panel === 'open');
const question = (page) => page.locator('#panel-question').textContent();
// Escape goes back a step at a time, so an open window may take more than one.
async function shut(page, tries = 3) {
  if (tries && await isOpen(page)) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await shut(page, tries - 1);
  } else await page.evaluate(() => document.activeElement?.blur?.());
}
// N goes on to the next that waits, until its question is the one looked for.
async function onTo(page, asked, tries = 8) {
  if (asked.test(await question(page))) return;
  if (!tries) throw new Error('no session asks ' + asked);
  await page.keyboard.press('KeyN');
  await page.waitForTimeout(4500);
  await onTo(page, asked, tries - 1);
}

// Draw `seconds` of the page's own time, so what comes next is seen however slow the machine is.
async function steady({ pass, go }, seconds) {
  await pass(seconds);
  await go();
}

// The page says one is aboard before it has drawn a frame from there, so a few seconds of its time
// are drawn before anything is done or kept.
async function aboard(at, ship) {
  await at.page.evaluate((id) => window.herdrWorld.voyage.drop(id), ship);
  await at.until('standing aboard ' + ship, (now) => ['porch', 'room'].includes(now.where) && !now.beaming);
  await steady(at, 3);
}
// Aboard `ship` and in its pilot's seat, as N takes one there.
async function toHelm(at, ship) {
  await aboard(at, ship);
  await at.page.keyboard.press('KeyN');
  await at.until('the helm of ' + ship, (now) => now.sitting && !now.going);
  await shut(at.page);
  await at.hide(POINTERS);
  await steady(at, 3);                              // the cabin is seated before it is drawn from the seat
}

// From the helm to `rest` seconds into orbit, in one film. `cuts` are stretches passed over
// unfilmed: { phase, after, seconds }, `after` seconds into the phase.
async function flight(at, name, { cuts = [], rest = 3 } = {}) {
  const film = at.film(name);
  let phase = null;
  let since = 0;
  try {
    await film.take(60, async (i) => {
      if (i === 15) await at.page.keyboard.press('KeyT');
      const now = (await at.report()).phase;
      if (now !== phase) {
        console.log('        ' + name + ' at ' + (i / 30).toFixed(1) + ' s: ' + now);
        phase = now;
        since = i;
      }
      const cut = cuts.find((item) => item.phase === phase && i - since === Math.round(item.after * 30));
      if (cut) await at.pass(cut.seconds);
      return phase === 'orbit' && i - since >= rest * 30 ? 'cut' : null;
    });
    if (phase !== 'orbit') throw new Error(name + ' ended in ' + phase + ', not in orbit');
    await film.wrap();
  } catch (error) {
    film.drop();
    throw error;
  }
}
// The ship from outside, `seconds` on in its orbit, with the space's card.
async function fromOutside({ page, wait, pass, go, still }, name, seconds) {
  await page.setViewportSize(LARGE);
  await wait(500);
  await page.keyboard.press('KeyV');
  await wait(1500);
  await shut(page);
  await pass(seconds);
  await still(name);
  await go();
}

export const SHOTS = [
  { name: 'hangar', view: WIDE, async take({ page, wait, hide, still }) {
    await hide(POINTERS);
    await stand(page, round(0.35, 78), [0, 0, HALL - 6], 30);
    await wait(5000);
    await still('hangar');
  } },
  { name: 'needs-you', view: WIDE, async take({ page, wait, hide, still }) {
    await hide(POINTERS);
    const sign = await page.evaluate(() => {
      const { holo, sign: { at, face, right } } = window.herdrWorld.fleet.entries().find((entry) => entry.space?.ship.id === 'falcon');
      return holo && { at: at.toArray(), face: face.toArray(), right: right.toArray() };
    });
    if (!sign) throw new Error('no question stands over the Falcon');
    const { at, face, right } = sign;
    await stand(page, [at[0] + face[0] * 20 + right[0] * 5, 0, at[2] + face[2] * 20 + right[2] * 5], [at[0] - right[0] * 3, at[1] - 2.5, at[2] - right[2] * 3], 9);   // the Falcon's berth is up on the terrace
    await wait(5000);
    await still('needs-you');
  } },
  { name: 'session-permission', stills: ['session-working', 'session-choices'], view: WINDOW, async take({ page, wait, hide, still }) {
    await hide(POINTERS);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.body.dataset.panel === 'open' && document.querySelector('#panel-question')?.textContent, null, { timeout: 60000 });
    await wait(4500);
    await still('session-permission');
    await page.locator('#panel-tabs button', { hasText: 'Upload retries' }).click();
    await wait(4500);
    await still('session-working');
    await onTo(page, /limit requests/);
    await still('session-choices');
  } },
  { name: 'hero', view: FILM, async take({ page, wait, hide, film }) {
    await hide(POINTERS);
    const glide = 7 * 30;
    const set = (i) => {
      const k = ease(Math.min(1, i / (glide - 1)));
      const [x, , z] = round(0.9 - 1.5 * k, 84 - 40 * k);
      return page.evaluate(([x, y, z, tx, ty, tz]) => {
        const { walker } = window.herdrWorld;
        Object.assign(walker.feet, { x, y: 0, z });
        walker.position.set(x, y, z);
        walker.face(Math.atan2(x - tx, z - tz), Math.atan2(ty - y, Math.hypot(tx - x, tz - z)));
      }, [x, 42 - 30 * k, z, 0, 2 - k, HALL - 2 * k]);
    };
    await stand(page, round(0.9, 84), [0, 0, HALL], 42);
    await set(0);
    await wait(4000);
    const hero = film('hero');
    let answer = null;
    try {
      await hero.take(11.5, async (i) => {
        if (i < glide) await set(i);
        if (i === glide + 6) await page.keyboard.press('Tab');
        if (i >= glide + 45 && !answer && await isOpen(page)) {
          answer = await page.evaluate(() => {
            const box = document.querySelector('#panel-keys button')?.getBoundingClientRect();
            return box?.width ? [box.x + box.width / 2, box.y + box.height / 2] : null;
          });
        }
        if (answer && i <= glide + 90) {
          const k = ease(Math.max(0, Math.min(1, (i - glide - 45) / 45)));
          await page.mouse.move(800 + (answer[0] - 800) * k, 450 + (answer[1] - 450) * k);
        }
      });
      if (!answer) throw new Error('no question opened');
      await hero.wrap();
    } catch (error) {
      hero.drop();
      throw error;
    }
  } },
  { name: 'falcon-lightspeed', stills: ['falcon-cockpit', 'falcon-orbit'], view: FILM, async take(at) {
    await at.page.setViewportSize(LARGE);
    await toHelm(at, 'falcon');
    await at.still('falcon-cockpit');
    await at.page.setViewportSize(FILM);
    await steady(at, 1);
    await flight(at, 'falcon-lightspeed', { cuts: [{ phase: 'lift', after: 3, seconds: 3 }, { phase: 'lift', after: 10, seconds: 4 }] });
    await fromOutside(at, 'falcon-orbit', 6);
  } },
  { name: 'endurance-wormhole', stills: ['endurance-orbit'], view: FILM, async take(at) {
    await toHelm(at, 'endurance');
    await flight(at, 'endurance-wormhole', { cuts: [{ phase: 'lift', after: 3, seconds: 2 }, { phase: 'lift', after: 13, seconds: 3 }, { phase: 'jump', after: 1, seconds: 3 }] });
    await fromOutside(at, 'endurance-orbit', 6);
  } },
  { name: 'tardis', stills: ['tardis-console'], view: FILM, async take(at) {
    const { page, wait, report, hide, still, film } = at;
    await aboard(at, 'tardis');
    await hide(POINTERS + ', #compass, #cockpit, #orbit, #tags, #panel');
    const put = (where, facing) => page.evaluate(([a, yaw]) => window.herdrWorld.voyage.goTo(a, yaw), [where, facing]);
    const head = (yaw, pitch) => page.evaluate(([y, p]) => Object.assign(window.herdrWorld.voyage.drive().feet, { yaw: y, pitch: p }), [yaw, pitch]);
    await put([0, 0, 1.75], 0);
    await head(0, -0.2);
    await steady(at, 3);
    const { where } = await report();
    if (where !== 'room') throw new Error('not in the console room but at ' + where);
    await still('tardis-console');

    // Out through the doors on foot, then the film: in again, and up to the console.
    // Turn the head a share of the way to a spot on the floor, and say how far off the spot is.
    const turnTo = (x, z, share, pitch = null) => page.evaluate(([x, z, share, pitch]) => {
      const { feet } = window.herdrWorld.voyage.drive();
      const off = Math.atan2(feet.x - x, feet.z - z) - feet.yaw;
      feet.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * share;
      if (pitch !== null) feet.pitch += (pitch - feet.pitch) * 0.05;
      return Math.hypot(feet.x - x, feet.z - z);
    }, [x, z, share, pitch]);
    const walk = async (x, z, area = null) => {
      await turnTo(x, z, 1);
      await page.keyboard.down('KeyW');
      await page.waitForFunction(([x, z, area]) => {
        const { voyage } = window.herdrWorld;
        const { feet } = voyage.drive();
        feet.yaw = Math.atan2(feet.x - x, feet.z - z);
        return Math.hypot(feet.x - x, feet.z - z) < 0.4 || (area && voyage.report().cabin.where === area);
      }, [x, z, area], { timeout: 60000 }).finally(() => page.keyboard.up('KeyW'));
    };
    await put([0, LANDING, HEAD + 0.5], Math.PI);
    await wait(1000);
    await walk(0, 12, 'porch');
    await walk(0, 5);
    await turnTo(0, 0, 1);
    if ((await report()).ajar < 0.5) await page.keyboard.press('KeyF');
    await wait(2500);
    const tardis = film('tardis');
    try {
      let inside = false;
      await page.keyboard.down('KeyW');
      await tardis.take(6, async () => {
        if ((await report()).where === 'porch') await turnTo(0, 0.3, 0.3);
        else if (inside) await turnTo(0, 0, 0.1, 0.17);
        else {
          inside = await turnTo(0.1, HEAD + 0.5, 0.3) < 0.45;
          if (inside) await page.keyboard.up('KeyW');
        }
      });
      await page.keyboard.up('KeyW');
      if (!inside) throw new Error('the walk did not come in through the doors');
      await put([0, 0, SEAT.eye[2]], 0);
      await head(0, -0.1);
      await wait(1000);
      let since = null;
      await tardis.take(40, async (i) => {
        if (i === 12 && !await page.evaluate(() => window.herdrWorld.voyage.press('flight'))) throw new Error('the lever did not work');
        if (since === null && (await report()).phase === 'orbit') since = i;
        return since !== null && i - since >= 60 ? 'cut' : null;
      });
      if (since === null) throw new Error('it did not reach orbit');
      await tardis.wrap();
    } catch (error) {
      tardis.drop();
      throw error;
    }
  } },
];
