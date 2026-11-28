// One wide view of every area of the USS Enterprise: the owner is beamed aboard, put at the area's
// walkable point nearest one corner, and looks along the room toward the walkable point farthest
// from it, at the height of the eyes. Frame rate and draw load are read in the largest rooms.
//   BERTH=enterprise PORT=<port> UNCAP=1 node run.mjs "" s-enterprise-areas.mjs <shots dir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const rig = (file) => process.env.LANE || process.env.RIG_DIR
  ? pathToFileURL(path.join(process.env.RIG_DIR ?? path.join(process.env.LANE, '..', 'rig'), file)).href
  : new URL(file, import.meta.url).href;
const { until, fps } = await import(rig('common.mjs'));
const lane = (file) => pathToFileURL(path.join(process.env.LANE, file)).href;
const { default: enterprise } = await import(lane('world/ships/enterprise.js'));
const { floorsAt, standAt, within } = await import(lane('world/floorplan.js'));
const plan = enterprise.interior.plan;
const BIG = new Set(['bridge', 'engineering', 'shuttlebay']);

function spots(area) {
  const found = [];
  for (const shape of area.shapes) {
    const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
    const pts = shape.points ?? [];
    const [cx, cz] = shape.at ?? [0, 0];
    const r = kind === 'circle' ? shape.r : kind === 'ring' ? shape.r1 : kind === 'rect' ? Math.hypot(...shape.half) : 0;
    const x0 = pts.length ? Math.min(...pts.map((p) => p[0])) - (shape.half ?? 0) : cx - r;
    const x1 = pts.length ? Math.max(...pts.map((p) => p[0])) + (shape.half ?? 0) : cx + r;
    const z0 = pts.length ? Math.min(...pts.map((p) => p[1])) - (shape.half ?? 0) : cz - r;
    const z1 = pts.length ? Math.max(...pts.map((p) => p[1])) + (shape.half ?? 0) : cz + r;
    for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) {
      if (!within(shape, x, z) || (shape.holes ?? []).some((h) => within(h, x, z))) continue;
      const y = shape.floor ? shape.floor(x, z) : shape.y ?? 0;
      const here = standAt(plan, x, z, y, true);
      if (here && here.area === area.id && Math.abs(here.y - y) < 1e-6) found.push([x, y, z]);
    }
  }
  return found;
}

export default async ({ page, wait, shot, evalIn }) => {
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id), 'enterprise');
  await until(page, (r) => r.where === 'room' && !r.beaming, 60000);
  await wait(800);
  for (const area of plan.areas) {
    const all = spots(area);
    if (!all.length) { console.log('no spots', area.id); continue; }
    const xs = all.map((p) => p[0]);
    const zs = all.map((p) => p[2]);
    const corner = [Math.min(...xs), Math.min(...zs)];
    const from = all.reduce((a, b) => (Math.hypot(a[0] - corner[0], a[2] - corner[1]) <= Math.hypot(b[0] - corner[0], b[2] - corner[1]) ? a : b));
    const far = all.reduce((a, b) => (Math.hypot(a[0] - from[0], a[2] - from[2]) >= Math.hypot(b[0] - from[0], b[2] - from[2]) ? a : b));
    await evalIn(([a, b]) => {
      const { voyage } = window.herdrWorld;
      voyage.goTo(a, null);
      const f = voyage.drive().feet;
      f.yaw = Math.atan2(-(b[0] - f.x), -(b[2] - f.z));
      f.pitch = -0.05;
    }, [from, far]);
    await wait(1500);
    await shot('area-' + area.id);
    if (BIG.has(area.id)) await fps(page, 'Enterprise: ' + area.id + ' wide');
  }
};
