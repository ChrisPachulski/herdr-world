// Every walk-in ship's doorway, from outside and from inside, doors open: for each ship in SHIP (a
// comma list) berth it in this page, stand the owner at spots before and behind the doorway, and
// for each spot log what every doorway box is doing, what lies behind its face, and shoot the view
// with the box and without it.
//
//   SHIP=<a,b,c> PORT=<port> UNCAP=1 node run.mjs "" p-doorways.mjs <outdir>
import { berth } from './walk-with-berth.mjs';
import { key, until } from './common.mjs';
import { boxes, hide, behind, standUp, doors } from './doorway.mjs';

const SHIPS = (process.env.SHIP || '').split(',').filter(Boolean);

// The ship's doorway and the spots to look from, worked out in the page from its plan.
const spots = (page, id) => page.evaluate(async (ship) => {
  const { doorwayOf, within, onStorey, hullMap, placeAt, boardingSpot } = await import('/world/floorplan.js');
  const spec = (await import('/world/ships/' + ship + '.js')).default;
  const plan = spec.interior.plan;
  const t = plan.threshold;
  const map = hullMap(plan);
  const scale = map.scale;
  const out = t.out ?? 0;
  const into = out + map.turn;
  const outside = [];
  for (const d of [1.5, 0.35]) {
    const x = t.ship[0] + d * Math.sin(out);
    const z = t.ship[2] + d * Math.cos(out);
    let y = null;
    try { y = plan.porch?.floor?.(x, z, 1) ?? null; } catch { y = null; }
    if (y === null && d < 1) y = t.ship[1];
    if (y !== null) outside.push({ name: 'out-' + d, at: [x, y, z], look: [t.ship[0], t.ship[1] + t.high / 2, t.ship[2]] });
  }
  const centre = [t.room[0], t.room[1] + t.high * scale / 2, t.room[2]];
  const beyond = [t.room[0] + 3 * Math.sin(into), t.room[1] + t.high * scale / 2, t.room[2] + 3 * Math.cos(into)];
  const inside = [];
  for (const d of [0.3, 1.2, 2.5]) {
    const x = t.room[0] - d * scale * Math.sin(into);
    const z = t.room[2] - d * scale * Math.cos(into);
    if (placeAt(plan, x, z, t.room[1], true)) inside.push({ name: 'in-' + d, at: [x, t.room[1], z], look: beyond });
  }
  const spot = boardingSpot(plan, map);
  inside.push({ name: 'in-boarding', at: spot.at, look: centre });
  // The room's floor past the doorway's plane and beside the opening: the nearest spot to the box and the furthest within 6 m.
  const past = [];
  for (const area of plan.areas) for (const shape of area.shapes) {
    const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
    const [cx, cz] = shape.at ?? [0, 0];
    const xs = shape.points ? shape.points.map((p) => p[0]) : [cx];
    const zs = shape.points ? shape.points.map((p) => p[1]) : [cz];
    const pad = kind === 'circle' ? shape.r : kind === 'ring' ? shape.r1 : kind === 'rect' ? Math.hypot(...shape.half) : shape.half ?? 0;
    for (let x = Math.min(...xs) - pad; x <= Math.max(...xs) + pad; x += 0.08) for (let z = Math.min(...zs) - pad; z <= Math.max(...zs) + pad; z += 0.08) {
      if (!within(shape, x, z)) continue;
      const y = shape.floor ? shape.floor(x, z, 1) : shape.y;
      if (y === null || y === undefined || !onStorey(t, y, scale)) continue;
      const d = doorwayOf(t.room, into, x, z);
      if (d.out < 0.08 || Math.abs(d.across) < t.half * scale + 0.05) continue;
      if (!placeAt(plan, x, z, y, true)) continue;
      past.push({ at: [+x.toFixed(2), y, +z.toFixed(2)], off: Math.hypot(d.out - 0.25, Math.abs(d.across) - t.half * scale), area: area.id });
    }
  }
  past.sort((a, b) => a.off - b.off);
  if (past.length) {
    const near = past[0];
    const far = past.filter((p) => p.off <= 6).pop();
    inside.push({ name: 'past-near', at: near.at, look: [centre[0] + 0.25 * Math.sin(into), centre[1], centre[2] + 0.25 * Math.cos(into)], area: near.area });
    if (far && far !== near) inside.push({ name: 'past-far', at: far.at, look: [centre[0] + 0.25 * Math.sin(into), centre[1], centre[2] + 0.25 * Math.cos(into)], area: far.area });
  }
  return { threshold: { ship: t.ship, room: t.room, out, turn: map.turn, scale, half: t.half, high: t.high, hollow: t.hollow ?? null }, glass: !!spec.interior.glass, stand: plan.porch?.stand ?? null, outside, inside, past: past.length };
}, id);

const face = (page, at) => page.evaluate((a) => {
  const f = window.herdrWorld.voyage.drive().feet;
  f.yaw = Math.atan2(-(a[0] - f.x), -(a[2] - f.z));
  f.pitch = Math.atan2(a[1] - (f.y + 1.7), Math.hypot(a[0] - f.x, a[2] - f.z));
}, at);

export default async ({ page, wait, shot, stand, where }) => {
  for (const ship of SHIPS) {
    try {
      await berth(page, ship);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 150000 });
      await wait(1500);
      await page.click('#enter-go', { timeout: 3000 }).catch(() => {});
      await wait(500);
      const info = await spots(page, ship);
      console.log('SHIP', ship, JSON.stringify({ threshold: info.threshold, glass: info.glass, past: info.past }));
      const view = async (tag, side) => {
        await wait(700);
        const state = await boxes(page);
        const cabin = await where();
        console.log('POSE', tag, JSON.stringify({ feet: cabin.feet, where: cabin.where, zone: cabin.zone, ajar: cabin.ajar, eye: state.eye }));
        for (const b of state.found) {
          if (!b.shown) continue;
          const lies = b.ahead > 0.03 ? await behind(page, b.uuid) : null;
          const stale = b.ahead < 0.002;
          console.log('  BOX', JSON.stringify({ pose: tag, scene: b.scene, ahead: b.ahead, size: b.size, picture: b.picture, stale, lies }));
        }
        await shot(tag);
        for (const b of state.found.filter((entry) => entry.shown)) {
          await hide(page, b.uuid, true);
          await wait(300);
          await shot(tag + '-without-' + b.scene + '-box');
          await hide(page, b.uuid, false);
        }
      };
      // Outside first: on the porch, doors open.
      const dropped = await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'porch'), ship);
      const on = await until(page, (r) => r.ship === ship && r.where === 'porch', 30000);
      if (!dropped || on.timedOut) console.log('PORCH not reached', ship, JSON.stringify({ dropped, where: on.where }));
      else {
        const set = await doors(page, where, true);
        console.log('DOORS', ship, 'porch', set ? 'open' : 'NOT OPEN', (await where()).ajar);
        await face(page, info.threshold.ship.map((v, i) => (i === 1 ? v + info.threshold.high / 2 : v)));
        await view(ship + '-out-stand');
        for (const pose of info.outside) {
          await page.evaluate((p) => {
            const f = window.herdrWorld.voyage.drive().feet;
            [f.x, f.y, f.z] = p.at;
          }, pose);
          await face(page, pose.look);
          await view(ship + '-' + pose.name);
        }
      }
      // Then inside.
      let entered = false;
      for (const pose of info.inside) {
        const stood = await stand(pose.at);
        if (!stood) { console.log('POSE', ship + '-' + pose.name, 'no floor there'); continue; }
        if (!entered) {
          entered = true;
          await wait(500);
          await standUp(page, where);
          await stand(pose.at);
          const set = await doors(page, where, true);
          console.log('DOORS', ship, 'room', set ? 'open' : 'NOT OPEN', (await where()).ajar);
          await stand(pose.at);
        }
        await face(page, pose.look);
        await view(ship + '-' + pose.name);
      }
    } catch (error) {
      console.log('SHIP FAILED', ship, String(error.message).split('\n')[0]);
    }
  }
};
