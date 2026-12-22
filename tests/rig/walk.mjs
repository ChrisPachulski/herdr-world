// Walking with held keys: the yaw is turned toward the target (as the mouse would) and W is held
// down until the feet are near it. Nothing is placed: the feet get there by walking.
import { nowOf } from './clock.mjs';
export const rep = (page) => page.evaluate(() => {
  const r = window.herdrWorld.voyage.report();
  const d = window.herdrWorld.voyage.drive();
  return { ...r.cabin, vmode: r.mode, view: r.view, phase: d.phase, outside: d.outside };
});
// How near the stride from a to b came to the target, across x and z. At walking pace a poll
// can move the feet 0.3 m, so a tight waypoint can be crossed between two polls.
export function passed(a, b, target) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const span = dx * dx + dz * dz;
  const k = span > 0 ? Math.min(1, Math.max(0, ((target[0] - a.x) * dx + (target[2] - a.z) * dz) / span)) : 0;
  return Math.hypot(a.x + k * dx - target[0], a.z + k * dz - target[2]);
}
// One look at the feet, run in the page: it says whether the waypoint is reached and, only if it is
// not, turns the feet toward it (as the mouse would). The order is the point. Turning first turned
// the feet round at a waypoint they had just passed, and W comes up a frame after the verdict, so on
// a slow frame they walked back up to 0.275 m: in again through the doorway they had just left
// (Kestrel, 2026-11-30). A waypoint that is reached or passed leaves the heading alone, and that
// last frame carries the feet on the way they were going.
// Playwright sends it to the page as text, so it uses nothing outside itself (the stride is
// `passed`, written out); walk.test.mjs runs it in node against a stand-in for the page.
export function poll({ target, tol, where = null, from = null, last = null }) {
  const voyage = window.herdrWorld.voyage;
  const f = voyage.drive().feet;
  const at = { x: f.x, y: f.y, z: f.z, where: voyage.report().cabin.where };
  const tx = target[0];
  const tz = target[2];
  let near = Math.hypot(at.x - tx, at.z - tz);
  if (last) {
    const dx = at.x - last.x;
    const dz = at.z - last.z;
    const span = dx * dx + dz * dz;
    const k = span > 0 ? Math.min(1, Math.max(0, ((tx - last.x) * dx + (tz - last.z) * dz) / span)) : 0;
    near = Math.min(near, Math.hypot(last.x + k * dx - tx, last.z + k * dz - tz));
  }
  const crossed = !!where && from !== where && at.where === where;
  const reached = near < tol || crossed;
  if (!reached) f.yaw = Math.atan2(-(tx - at.x), -(tz - at.z));
  return { ...at, reached };
}
// `where` names an area whose threshold is the goal (the room up a ramp, the porch past a sill): the
// walk ends where the feet cross into it. Only crossing counts: feet that start in that area walk to
// the waypoint itself, so standing on the porch never marks a porch waypoint reached.
export async function walkTo(page, target, { tol = 0.45, timeout = 90000, label = '', where = null } = {}) {
  const t0 = nowOf(page);                          // the page's own time while its clock is held (clock.mjs)
  const done = (r) => ({ ok: true, at: [r.x, r.y, r.z], where: r.where });
  // The first look faces the target before stepping off, so the first stride does not go the old
  // way. Feet that stand on the waypoint already are left as they are: no turn, and no W.
  let r = await page.evaluate(poll, { target, tol });
  if (r.reached) return done(r);
  const from = where ? r.where : null;
  if (where && from === where) console.log(`  walk ${label}: already in ${where}, walking to the waypoint itself`);
  let stuck = 0;
  await page.keyboard.down('KeyW');
  try {
    for (;;) {
      const last = r;
      await page.waitForTimeout(60);
      r = await page.evaluate(poll, { target, tol, where, from, last });
      if (r.reached) return done(r);
      if (Math.hypot(r.x - last.x, r.z - last.z) < 0.005) stuck += 1; else stuck = 0;
      if (stuck > 80 || nowOf(page) - t0 > timeout) {
        console.log(`  walk ${label} STOPPED at ${[r.x, r.y, r.z].map((v) => v.toFixed(2))} where ${r.where} (target ${target.map((v) => v.toFixed(2))})`);
        return { ok: false, at: [r.x, r.y, r.z], where: r.where };
      }
    }
  } finally {
    await page.keyboard.up('KeyW');
  }
}
// Every waypoint is walked to; `where` applies to the last one only, so crossing into the area early
// on does not mark the rest reached.
export async function route(page, points, opts = {}) {
  for (const [i, p] of points.entries()) {
    const where = i === points.length - 1 ? opts.where ?? null : null;
    const got = await walkTo(page, p, { ...opts, where, label: `${opts.label ?? ''}#${i}` });
    if (!got.ok) return got;
  }
  const r = await rep(page);
  return { ok: true, at: r.feet, where: r.where };
}
export async function until(page, test, timeout = 60000, every = 200) {
  const t0 = nowOf(page);
  for (;;) {
    const r = await rep(page);
    if (test(r)) return r;
    if (nowOf(page) - t0 > timeout) return { ...r, timedOut: true };
    await page.waitForTimeout(every);
  }
}
export async function key(page, code, ms = 80) {
  await page.keyboard.down(code);
  await page.waitForTimeout(ms);
  await page.keyboard.up(code);
}