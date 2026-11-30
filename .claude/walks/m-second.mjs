// Measures what the curved glass's further drawings cost (world/mirror.js drawWarp: what the hollow
// glass shows more than once, drawn each time it shows): the whole frame drawn by hand through
// glass-holo's three motions and one more along the wall, each way of drawing in turn. Run through
// the walk rig:
//
//   PORT=<port> UNCAP=1 node run.mjs "" m-second.mjs <out>
//
// WAYS     JSON, { name: MIRROR settings }: the ways of drawing compared (default: once, with
//          MIRROR.second false, and each time it shows, as the page draws it)
// ROUNDS   times each way is drawn through each motion (default 3); each way's quietest round is kept
//
// The motions: along the glass 10 m out, straight at it from 22 m, a turn on the spot 10 m out
// (glass-holo's, as m-warp.mjs measures them), and along the glass 2 m out, looking along it,
// where the glass past the parting is in view the whole way. Writes <out>/second.json.
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const WAYS = JSON.parse(process.env.WAYS || '{"once":{"second":false},"each":{"second":true}}');
const ROUNDS = Number(process.env.ROUNDS || 3);
const OUT = path.resolve(process.argv[4] || '.');

export default async ({ page, wait }) => {
  page.setDefaultTimeout(5000);                     // every long wait here names its own
  mkdirSync(OUT, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.fleet?.plan?.()?.terrace, null, { timeout: 90000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.state === 'docked'), null, { timeout: 120000 });
  await wait(3000);
  await page.click('#enter-go').catch(() => {});
  await wait(3000);
  const result = await page.evaluate(async ([ways, rounds]) => {
    const { baysOf, galleryOf, CZ } = await import('/world/bowl.js');
    const M = await import('/world/mirror.js');
    const { renderer, scene, camera, podium } = window.herdrWorld;
    const plan = window.herdrWorld.fleet.plan();
    const r0 = galleryOf(plan).r0;
    const [b0, b1] = baysOf(plan).map((b) => b.phi);
    const V = camera.position.constructor;
    const at = (phi, r, y) => new V(Math.sin(phi) * r, y, CZ + Math.cos(phi) * r);
    const gl = renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const raf = window.requestAnimationFrame;
    const held = [];
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
    await new Promise((done) => setTimeout(done, 400));
    const base = JSON.parse(JSON.stringify(M.MIRROR));
    const mid = (b0 + b1) / 2;
    const motions = {
      along: (t) => { const a = b0 - 0.12 + (1.4 * t) / (r0 - 10); return [at(a, r0 - 10, 1.6), at(a, r0, 2.4)]; },
      toward: (t) => { const r = r0 - 22 + 1.4 * t; return [at(mid, Math.min(r, r0 - 3), 1.6), at(mid, r0, 2.2)]; },
      turn: (t) => { const yaw = (50 * Math.PI / 180) * Math.sin(t * 1.25); const e = at(mid, r0 - 10, 1.6); const d = at(mid, r0, 2.4).sub(e); d.applyAxisAngle(new V(0, 1, 0), yaw); return [e, e.clone().add(d)]; },
      wall: (t) => { const a = mid - 0.1 + (1.4 * t) / (r0 - 2); return [at(a, r0 - 2, 2.3), at(a + 0.35, r0, 2.0)]; },
    };
    const names = Object.keys(ways);
    const out = {};
    for (const [name, way] of Object.entries(motions)) {
      const runs = Object.fromEntries(names.map((n) => [n, []]));
      for (let round = 0; round < rounds * names.length; round += 1) {
        const mode = names[round % names.length];
        Object.assign(M.MIRROR, base, ways[mode]);
        const frames = [];
        const queries = [];
        for (let f = -40; f < 600; f += 1) {
          const t = Math.max(f, 0) / 60;
          const [e, look] = way(t);
          camera.position.copy(e);
          camera.lookAt(look);
          camera.updateMatrix();
          camera.updateMatrixWorld(true);
          gl.finish();
          renderer.info.reset();
          const q = ext && f >= 0 ? gl.createQuery() : null;
          if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
          const t0 = performance.now();
          const drew = M.tickMirror(renderer, scene, camera, t);
          const t1 = performance.now();
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
          podium.render(false);
          const t2 = performance.now();
          if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
          gl.finish();
          if (f >= 0) frames.push({ all: performance.now() - t0, cpu: t2 - t0, glass: t1 - t0, drew, pass: drew ? M.warpStats.drawn : 0, more: drew ? M.warpStats.second?.drawings ?? 0 : 0, moreDraws: drew ? M.warpStats.second?.drawn ?? 0 : 0, triangles: drew ? M.warpStats.triangles : 0 });
        }
        await new Promise((done) => setTimeout(done, 200));
        queries.forEach((q, i) => { if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) frames[i].gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); });
        runs[mode].push(frames);
      }
      // Each way's quietest round (the one with the least mean frame): a pass falls on different
      // frames from round to round, so frames are not compared one by one.
      const row = {};
      const mean = (xs) => { const v = xs.filter(Number.isFinite); return +(v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(2); };
      for (const [mode, passes] of Object.entries(runs)) {
        const rounds = passes.map((frames) => ({ frames, mean: mean(frames.map((f) => f.all)) }));
        const best = rounds.reduce((a, b) => (b.mean < a.mean ? b : a)).frames;
        const sorted = best.map((f) => f.all).sort((a, b) => a - b);
        const drawnIn = best.filter((f) => f.drew);
        row[mode] = {
          frames: best.length, mean: mean(best.map((f) => f.all)), median: +sorted[sorted.length >> 1].toFixed(2), tenthWorst: +sorted[Math.floor(sorted.length * 0.9)].toFixed(2), worst: +sorted[sorted.length - 1].toFixed(2),
          rounds: rounds.map((round) => round.mean), cpuMean: mean(best.map((f) => f.cpu)), glassMean: mean(best.map((f) => f.glass)), gpuMean: mean(best.map((f) => f.gpu)),
          passes: drawnIn.length, passMs: mean(drawnIn.map((f) => f.glass)), passDraws: mean(drawnIn.map((f) => f.pass)), triangles: mean(drawnIn.map((f) => f.triangles)),
          withMore: drawnIn.filter((f) => f.more > 0).length, moreDraws: mean(drawnIn.filter((f) => f.more > 0).map((f) => f.moreDraws)),
        };
      }
      out[name] = row;
    }
    Object.assign(M.MIRROR, base);
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    return out;
  }, [WAYS, ROUNDS]);
  for (const [motion, row] of Object.entries(result)) console.log('COST', motion, JSON.stringify(row));
  writeFileSync(path.join(OUT, 'second.json'), JSON.stringify(result, null, 1));
  console.log('DONE', path.join(OUT, 'second.json'));
};
