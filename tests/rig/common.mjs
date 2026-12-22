// Shared for the integrated walks: which areas of a ship's plan the feet stand in, a leg log,
// frame counts, closing a panel, and turning the head.
import { rep, passed, walkTo, route, until, key } from './walk.mjs';
export { rep, passed, walkTo, route, until, key };
import { nowOf } from './clock.mjs';
export { nowOf };
export const polar = (a, r, y = 0) => [r * Math.sin(a), y, r * Math.cos(a)];
export const areaAt = (page, ship) => page.evaluate(async (id) => {
  const kept = (window.__rigPlans ??= {});         // imported once: later looks take no time of the page's
  const [{ within }, spec] = await (kept[id] ??= Promise.all([import('/world/floorplan.js'), import(`/world/ships/${id}.js`).then((file) => file.default)]));
  const f = window.herdrWorld.voyage.drive().feet;
  const hits = [];
  for (const area of spec.interior.plan.areas) {
    for (const shape of area.shapes) {
      const y = shape.floor ? shape.floor(f.x, f.z) : shape.y;
      if (y !== null && y !== undefined && Math.abs(y - f.y) < 0.3 && within(shape, f.x, f.z)) { hits.push(area.id); break; }
    }
  }
  return hits;
}, ship);
export function legs(page, ship) {
  const all = [];
  const seen = new Set();
  const leg = async (label, got, want = null) => {
    const areas = await areaAt(page, ship);
    areas.forEach((a) => seen.add(a));
    const r = await rep(page);
    const ok = got.ok !== false && (!want || areas.includes(want) || r.where === want || r.zone === want);
    all.push({ label, ok });
    const feet = Array.isArray(r.feet) ? r.feet.map((v) => +(+v).toFixed(2)) : r.feet;
    console.log(`${ok ? 'REACHED' : 'NOT REACHED'}  ${label}  ${JSON.stringify({ areas, zone: r.zone, where: r.where, feet })}`);
    return ok;
  };
  const sum = (wanted) => {
    console.log('AREAS STOOD IN:', [...seen].join(', '));
    console.log('AREAS MISSED:', wanted.filter((a) => !seen.has(a)).join(', ') || 'none');
    const bad = all.filter((l) => !l.ok);
    console.log(bad.length ? `WALK FAILED: ${bad.map((l) => l.label).join('; ')}` : `WALK PASSED (${all.length} legs)`);
  };
  return { leg, sum, seen };
}
// The window over the view closes with Esc (hud.js uses the press up there, so it does not also
// stand the owner up from a seat); the old #panel-close button is gone. Dodgers, Rocinante and
// Serenity each lost walks to the old click and fixed their own copies on 2026-11-27.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    // #panel is position: fixed, so its offsetParent is always null: open means shown and laid out.
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};
export async function face(page, at, pitch = null) {
  return page.evaluate(([a, p]) => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = Math.atan2(-(a[0] - f.x), -(a[2] - f.z));
    f.pitch = p ?? Math.atan2(a[1] - (f.y + 1.7), Math.hypot(a[0] - f.x, a[2] - f.z));
  }, [at, pitch]);
}
// Turn the head straight at a named part, from where the eye really is. On foot in a room the
// camera stands over the feet at the eye's height, which is not always 1.7 m: a room grown from its
// hull comes back to the hull's measure near its doorway and the eye with it (cabin.js stature,
// about 2.2 m beside the Rocinante's airlock buttons), and a plan may set its own (eyeAt). Two
// pictures are let draw first, so the camera stands over the feet as they are now. Anywhere else
// (the porch, a seat) the camera is not over the feet in the room's own measure, and 1.7 m is kept.
export async function aim(page, part) {
  return page.evaluate(async (n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), new Promise((done) => setTimeout(done, 500))]);
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    const f = voyage.drive().feet;
    const cabin = voyage.report().cabin;
    const over = camera.position.y - f.y;
    const eye = cabin?.where === 'room' && !cabin.sitting && over > 0.3 && over < 4 ? over : 1.7;
    f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
    f.pitch = Math.atan2(v.y - (f.y + eye), Math.hypot(v.x - f.x, v.z - f.z));
    return [v.x, v.y, v.z];
  }, part);
}
// The ships of the hall in place and everything about them read, the page still running freely, and
// then its clock held: every walk begins from the same picture (clock.mjs).
export async function settled(page, ship = null) {
  if (!page.steady) return;
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => (!id || s.id === id) && s.state === 'docked'), ship, { timeout: 120000 }).catch(() => {});
  await page.quiet();
  await page.steady.hold();
}
// Frames drawn in 5 s, counted with requestAnimationFrame, with the slowest frame. With the page's
// clock held, what this machine takes to paint each of 60 frames instead: the middle one gives the rate.
export const rates = [];
export async function fps(page, where) {
  if (page.steady?.held()) {
    const took = await page.steady.cost(60);
    const drawn = await page.evaluate(() => ({ tris: window.herdrWorld.renderer.info.render.triangles, calls: window.herdrWorld.renderer.info.render.calls }));
    const r = { fps: +(1000 / took[30]).toFixed(1), worst: +took[59].toFixed(1), ...drawn };
    rates.push([where, r]);
    console.log('FPS', where, JSON.stringify(r));
    return r;
  }
  const r = await page.evaluate(() => new Promise((done) => {
    let frames = 0;
    let worst = 0;
    const start = performance.now();
    let last = start;
    const tick = (now) => {
      frames += 1;
      worst = Math.max(worst, now - last);
      last = now;
      if (now - start < 5000) requestAnimationFrame(tick);
      else done({ fps: +(frames / ((now - start) / 1000)).toFixed(1), worst: +worst.toFixed(1), tris: window.herdrWorld.renderer.info.render.triangles, calls: window.herdrWorld.renderer.info.render.calls });
    };
    requestAnimationFrame(tick);
  }));
  rates.push([where, r]);
  console.log('FPS', where, JSON.stringify(r));
  return r;
}
export async function board(page, wait, ship) {
  // The ship standing docked, not a set wait (2.5 s of every boarding till 2026-11-30); the way in
  // is clicked only while it shows, so a second boarding does not wait out a click on nothing.
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 60000 }).catch(() => {});
  if (await page.isVisible('#enter-go')) await page.click('#enter-go', { timeout: 15000 }).catch(() => {});
  await wait(200);
  const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), ship);
  // A drop lands on the porch or straight in a room, as the ship's boarding says; waiting for the
  // porch alone sat out the whole 150 s on every ship that lands inside.
  const stood = await until(page, (r) => r.ship === ship && (r.where === 'porch' || r.where === 'room') && !r.beaming, 150000);
  if (stood.timedOut) console.log('BOARD TIMED OUT', JSON.stringify({ ship, where: stood.where, beaming: stood.beaming }));
  return { boarded, where: stood.where, timedOut: !!stood.timedOut };
}