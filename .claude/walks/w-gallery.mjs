// Walk the owner up to the crew gallery's glass with the glass's own pass drawing: before each
// bay's door, from 12 m out up to the glass and out again. Where the owner stops and turns to the
// glass the pass is read: that it is drawn, that the hall's still meshes are gathered in it
// (world/gather.js), and how many draws it takes. Prints REACHED / STOPPED per waypoint and
// GALLERY PASSED or GALLERY FAILED at the end.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-gallery.mjs <out>
//
// MOST   the most draws the pass may take once the hall is gathered (default 1600)
// SHOTS  a name: a picture at each place the pass is read
import { passed } from './walk.mjs';

const MOST = Number(process.env.MOST || 1600);

async function walkTo(page, target, tol = 0.5, timeout = 40000) {
  const t0 = Date.now();
  let last = null;
  let stuck = 0;
  await page.keyboard.down('KeyW');
  try {
    for (;;) {
      const r = await page.evaluate(([tx, tz]) => {
        const w = window.herdrWorld.walker;
        const f = w.feet;
        w.face(Math.atan2(-(tx - f.x), -(tz - f.z)), 0);
        return { x: f.x, y: f.y, z: f.z };
      }, target);
      if (Math.hypot(r.x - target[0], r.z - target[1]) < tol) return { ok: true, at: r };
      if (last && passed(last, r, [target[0], 0, target[1]]) < tol) return { ok: true, at: r };
      stuck = last && Math.hypot(r.x - last.x, r.z - last.z) < 0.005 ? stuck + 1 : 0;
      last = r;
      if (stuck > 25 || Date.now() - t0 > timeout) return { ok: false, at: r };
      await page.waitForTimeout(40);
    }
  } finally {
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(150);
  }
}

export default async ({ page, wait, shot }) => {
  page.setDefaultTimeout(5000);                     // every long wait here names its own
  await page.waitForFunction(() => window.herdrWorld?.fleet?.plan?.()?.terrace, null, { timeout: 90000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.state === 'docked'), null, { timeout: 120000 });
  await wait(1200);                                 // main.js compiles the hangar a second after the ships stand
  await page.click('#enter-go').catch(() => {});
  await wait(300);
  // Each bay's door stands in the glass: the way is laid in the bay's own frame (u along the glass,
  // v in through the door), as the BAYS walk's is, on the line before the door, which is kept clear.
  const ROUTE = [['far', 0, -12, true], ['near', 0, -3.2, true], ['out', 0, -9, true]];
  const bays = await page.evaluate(async (route) => {
    const { baysOf, inBay } = await import('/world/bowl.js');
    return baysOf(window.herdrWorld.fleet.plan()).map((bay) => ({ machine: bay.machine, glass: inBay(bay, 0, 0), points: route.map(([label, u, v, read]) => [label, ...inBay(bay, u, v), read]) }));
  }, ROUTE);
  console.log('bays ' + bays.map((bay) => bay.machine).join(' '));
  const failed = [];
  let most = 0;
  for (const bay of bays) {
    const [sx, sz] = bay.points[0].slice(1);
    await page.evaluate(([x, z, lx, lz]) => {
      const { walker } = window.herdrWorld;
      const V = walker.position.constructor;
      walker.go(new V(x, 0, z), new V(lx, 2.3, lz), 0);
    }, [sx, sz, bay.glass[0], bay.glass[1]]);
    await wait(800);
    for (const [name, x, z, read] of bay.points) {
      const label = bay.machine + ':' + name;
      const got = await walkTo(page, [x, z]);
      const feet = [got.at.x, got.at.z].map((v) => +v.toFixed(2));
      console.log('  ' + (got.ok ? 'REACHED' : 'STOPPED') + ' ' + label + ' at ' + JSON.stringify(feet) + ' want [' + x.toFixed(2) + ', ' + z.toFixed(2) + ']');
      if (!got.ok) {
        failed.push(label + ' (stopped)');
        await page.evaluate(([px, pz, lx, lz]) => { const { walker } = window.herdrWorld; const V = walker.position.constructor; walker.go(new V(px, 0, pz), new V(lx, 2.3, lz), 0); }, [x, z, bay.glass[0], bay.glass[1]]);
      }
      if (!read) continue;
      // Facing the glass there, and a moment for the pass to settle on what it gathers.
      await page.evaluate(([tx, tz]) => { const w = window.herdrWorld.walker; w.face(Math.atan2(-(tx - w.feet.x), -(tz - w.feet.z)), 0.05); }, [bay.glass[0] + (x - bay.points[1][1]), bay.glass[1] + (z - bay.points[1][2])]);
      await wait(2500);
      const pass = await page.evaluate(async () => {
        const M = await import('/world/mirror.js');
        const { GATHER } = await import('/world/gather.js');
        return { warp: M.MIRROR.warp, clear: M.MIRROR.warpClear, on: GATHER.on, drawn: M.warpStats.drawn, triangles: M.warpStats.triangles, gather: M.warpStats.gather, frame: window.herdrWorld.renderer.info.render.calls };
      });
      console.log('  PASS ' + label + ' ' + JSON.stringify(pass));
      // While the hall is being laid again (the fleet has changed) its meshes are drawn one by one: not counted.
      const laid = pass.on && (pass.gather?.waiting ?? 0) < 200;
      if (laid) most = Math.max(most, pass.drawn);
      if (!pass.warp || !pass.drawn) failed.push(label + ' (the glass\'s pass is not drawn)');
      else if (pass.on && !(pass.gather?.gathered > 0)) failed.push(label + ' (nothing gathered)');
      else if (laid && pass.drawn > MOST) failed.push(label + ' (' + pass.drawn + ' draws in the pass, over ' + MOST + ')');
      if (process.env.SHOTS) await shot(process.env.SHOTS + '-' + label);
    }
  }
  console.log('most draws in the pass at a waypoint: ' + most);
  console.log(failed.length ? 'GALLERY FAILED: ' + failed.join('; ') : 'GALLERY PASSED');
  if (failed.length) throw new Error('gallery walk failed');
};
