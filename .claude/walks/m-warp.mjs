// Measures the curved glass's own pass (world/warp.js, drawn by mirror.js drawWarp): what it draws,
// by what is drawn, and what it costs. Run through the walk rig:
//
//   PORT=<port> UNCAP=1 node run.mjs "" m-warp.mjs <out>
//
// EXTRA    ships berthed in this page as well, comma separated (invisiblejet: its glass hull is
//          what three's transmission pass is drawn for)
// SPOTS    of door-14m, between-10m, grazing-4m, close-2m, far-26m, lane-end, ramp (default all)
//          and jet (before the glass where the Invisible Jet shows in it); default all
// PHASES   of census, diff, cost (default all three)
// MODES    the ways of drawing the pass that are measured (default all): before (as it was drawn:
//          every mesh by itself, three's transmission pass too), and each step alone: clear (a hull
//          of glass drawn clear, no transmission pass), gather (still meshes of one material laid
//          into one), same (materials alike in everything share a draw), finish (materials alike
//          but for colour, glow and finish share one), sheer (see-through meshes gathered too);
//          and lean (all of them, as the page draws it)
//
// census   at each spot, in each mode, the pass drawn by hand, the eye a step aside each time: its
//          draws and triangles by what is drawn (each ship, the station, each part of the hall),
//          by the picture drawn into (the glass's own, or one three draws on the way: the
//          transmission pass), by kind of object and material; its CPU and GPU time.
// diff     at each spot the clock held and one frame drawn as before, again (to show a frame
//          repeats), in each mode, and as before once more; the canvas read back each time and
//          compared with the first pixel by pixel. Also as before with nothing left out for being
//          small (MIRROR.warpLeast 0): gathered meshes are drawn whole, small parts and all.
// cost     the whole frame (the glass's pass, the hall, the podium) drawn by hand through three
//          motions (glass-holo's: along the glass 10 m out, straight at it from 22 m, a turn on
//          the spot), as before and lean in turn, three times each; each frame's least time kept.
//
// Writes <out>/warp.json and, for each spot, diff-<spot>-before.png, -lean.png, -lean-mask.png (every
// differing pixel in red) and -<mode>-where.png (the part that differs as before, in the mode, and
// marked, side by side).
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const EXTRA = (process.env.EXTRA || '').split(',').filter(Boolean);
const SPOTS = process.env.SPOTS ? process.env.SPOTS.split(',') : null;
const PHASES = (process.env.PHASES || 'census,diff,cost').split(',');
const ALL = {
  before: { clear: false, on: false },
  clear: { clear: true, on: false },
  gather: { clear: false, on: true, share: 'none', sheer: false },
  same: { clear: false, on: true, share: 'same', sheer: false },
  finish: { clear: false, on: true, share: 'finish', sheer: false },
  sheer: { clear: false, on: true, share: 'none', sheer: true },
  lean: { clear: true, on: true, share: 'finish', sheer: true },
};
const MODES = (process.env.MODES || Object.keys(ALL).join(',')).split(',').filter((m) => ALL[m]);
const PORT = Number(process.env.PORT);
const OUT = path.resolve(process.argv[4] || '.');
const T0 = Date.now();
const say = (...words) => console.log('[' + String(Math.round((Date.now() - T0) / 1000)).padStart(4) + ' s]', ...words);

// Ships berthed in this page only, on this machine's bay, where no bridge berths them (m-lean.mjs).
async function berthAll(page, ships) {
  if (!ships.length) return;
  await page.addInitScript((list) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
      for (const ship of list) {
        if (state.machines.some((m) => m.workspaces.some((w) => w.ship === ship))) continue;
        const live = bay.workspaces.filter((w) => w.agents.length);
        const lender = live[0] ?? null;
        const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
        const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
        if (!free.length) continue;
        bay.workspaces.push({
          id: 'local' + ship, label: ship + ' (this page)', shells: 0, latest: lender?.latest ?? null,
          agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship, slot: free[0],
          system: lender?.system ?? ship + ' trial', custom: lender?.custom ?? null,
        });
      }
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => { add(state); return update.call(value.fleet, state); };
      },
    });
  }, ships);
}

async function load(page, query = '') {
  await page.goto('http://127.0.0.1:' + PORT + '/' + (query ? '?' + query : ''), { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.herdrWorld?.voyage, null, { timeout: 120000 });
  await page.waitForFunction(() => window.herdrWorld?.fleet?.plan?.()?.terrace, null, { timeout: 90000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.state === 'docked'), null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  await page.click('#enter-go').catch(() => {});
  await page.waitForTimeout(3000);
}

// The spots the glass is judged from (glass-holo's five, a lane end and a ramp): [name, feet, looking at].
export async function spots(page) {
  return page.evaluate(async () => {
    const { baysOf, galleryOf, CZ } = await import('/world/bowl.js');
    const plan = window.herdrWorld.fleet.plan();
    const g = galleryOf(plan);
    const pos = (phi, r) => [Math.sin(phi) * r, CZ + Math.cos(phi) * r];
    const [b0, b1] = baysOf(plan).map((b) => b.phi);
    const mid = (b0 + b1) / 2;
    const ramp = plan.ramps[0].phi;
    const jet = window.herdrWorld.sorties.list().find((s) => s.id === 'invisiblejet');
    const phis = baysOf(plan).map((b) => b.phi);
    const jetPhi = jet ? Math.min(Math.max(Math.atan2(jet.home.x, jet.home.z - CZ), Math.min(...phis) - 0.2), Math.max(...phis) + 0.2) : mid;
    return [
      ['jet', pos(jetPhi, g.r0 - 7), pos(jetPhi, g.r0), 2.6],
      ['door-14m', pos(b0, g.r0 - 14), pos(b0, g.r0), 2.6],
      ['between-10m', pos(mid, g.r0 - 10), pos(mid, g.r0), 2.6],
      ['grazing-4m', pos(b1 - 0.06, g.r0 - 4), pos(b1 + 0.18, g.r0), 2.4],
      ['close-2m', pos(mid + 0.1, g.r0 - 2), pos(mid + 0.13, g.r0), 2.0],
      ['far-26m', pos(b0 + 0.2, g.r0 - 26), pos(b0 + 0.2, g.r0), 3.0],
      ['lane-end', pos(g.ends + 0.25, g.r0 - 12), pos(g.ends, g.r0), 2.4],
      ['ramp', pos(ramp + 0.12, g.r0 - 12), pos(ramp, g.r0), 2.6],
    ];
  });
}
export async function standAt(page, [, [x, z], [lx, lz], ly], settle = 4000) {
  await page.evaluate(([x, z, lx, ly, lz]) => {
    const { walker } = window.herdrWorld;
    const V = walker.position.constructor;
    walker.go(new V(x, 0, z), new V(lx, ly, lz), 0);
  }, [x, z, lx, ly, lz]);
  await page.waitForTimeout(settle);
}

// In the page: window.__warp.set(mode) draws the pass that way from the next pass on.
async function modes(page) {
  await page.evaluate(async (all) => {
    const M = await import('/world/mirror.js');
    const G = await import('/world/gather.js');
    window.__warp = {
      all,
      mode: null,
      set(name, least = 2, keep = false) {
        const mode = all[name];
        M.MIRROR.warpClear = mode.clear;
        M.MIRROR.warpLeast = least;
        G.GATHER.on = mode.on;
        if (mode.share) G.GATHER.share = mode.share;
        if (mode.sheer !== undefined) G.GATHER.sheer = mode.sheer;
        if (this.mode !== name && !keep) M.gather.clear();  // laid anew, as on a page that always drew this way
        this.mode = name;
      },
      // Whether all that can be gathered is: nothing laid in this pass, and none waiting but what moves.
      laid: -1,
      whole() {
        if (!G.GATHER.on) return true;
        const s = M.warpStats.gather ?? {};
        const still = s.builds === this.laid && s.asked > 0;
        this.laid = s.builds;
        return still;
      },
    };
  }, ALL);
}

// The pass drawn by hand in each mode, each draw counted by what it is.
async function census(page) {
  return page.evaluate(async (names) => {
    const M = await import('/world/mirror.js');
    const { renderer, scene, camera, walker } = window.herdrWorld;
    const gl = renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const raf = window.requestAnimationFrame;
    const held = [];
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
    await new Promise((done) => setTimeout(done, 400));
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const paced = [M.MIRROR.warpIdle, M.MIRROR.warpEvery];
    M.MIRROR.warpIdle = 1;
    M.MIRROR.warpEvery = 1;
    const draw = renderer.renderBufferDirect;
    const render = renderer.render;
    let tally = null;
    let first = null;                               // the picture the hall's render was begun into
    const kindOf = (object) => {
      if (object.name === 'gathered') return 'gathered';
      for (let at = object; at; at = at.parent) {
        if (at.userData?.spec) return 'ship:' + (at.userData.spec.id ?? at.name);
        if (at.name === 'station') return 'station';
      }
      return 'hall';
    };
    const add = (into, key, tris) => { const row = (into[key] ??= [0, 0]); row[0] += 1; row[1] += tris; };
    renderer.render = function (sc, cam) {
      if (tally && sc === scene && first === null) first = renderer.getRenderTarget();
      return render.call(this, sc, cam);
    };
    renderer.renderBufferDirect = (cam, sc, geometry, material, object, group) => {
      if (tally && sc === scene) {
        const count = group ? group.count : (geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0);
        const tris = object.isMesh ? Math.round((Number.isFinite(count) ? count : 0) / 3) * (object.isInstancedMesh ? object.count : 1) : 0;
        const pass = renderer.getRenderTarget() === first ? 'glass' : 'other';
        add(tally.pass, pass, tris);
        add(tally.kind, pass + ' ' + kindOf(object), tris);
        const type = object.isInstancedMesh ? 'instanced' : object.isSkinnedMesh ? 'skinned' : object.isMesh ? 'mesh' : object.isSprite ? 'sprite' : object.isPoints ? 'points' : object.isLine ? 'line' : object.type;
        const mat = material.isShaderMaterial ? 'shader' : (material.transmission > 0 ? 'transmissive' : material.transparent ? 'transparent' : 'opaque');
        add(tally.type, pass + ' ' + (object.name === 'gathered' ? 'gathered' : type) + ' ' + mat, tris);
        if (object.name !== 'gathered' && pass === 'glass') add(tally.why, (object.isMesh ? M.gather.why(object) || 'waiting' : type) + ' (' + kindOf(object) + ')', tris);
      }
      return draw(cam, sc, geometry, material, object, group);
    };
    let k = 0;
    const once = async (timed) => {
      k += 1;
      camera.position.copy(walker.position);
      camera.position.x += (k % 5) * 0.01;          // a step aside, so the pass is drawn again
      camera.updateMatrix();
      camera.updateMatrixWorld(true);
      gl.finish();
      renderer.info.reset();
      tally = timed ? { pass: {}, kind: {}, type: {}, why: {} } : null;
      first = null;
      const q = timed && ext ? gl.createQuery() : null;
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const t = performance.now();
      const drew = M.tickMirror(renderer, scene, camera, k / 60, true);
      const cpu = performance.now() - t;
      if (q) gl.endQuery(ext.TIME_ELAPSED_EXT);
      gl.finish();
      const wall = performance.now() - t;
      let gpu = null;
      if (q) {
        for (let tries = 0; tries < 60 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); tries += 1) await wait(5);
        if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      }
      const done = tally;
      tally = null;
      return { drew, cpu, wall, gpu, drawn: M.warpStats.drawn, triangles: M.warpStats.triangles, culled: M.warpStats.culled, cut: M.warpStats.cut, ms: { ...M.warpStats.ms }, gather: { ...M.warpStats.gather }, ...done };
    };
    const out = {};
    for (const name of names) {
      window.__warp.set(name);
      // Drawn until nothing more is gathered for twelve passes running (at most 200).
      let whole = 0;
      let warm = 0;
      for (; warm < 200 && whole < 12; warm += 1) {
        await once(false);
        whole = window.__warp.whole() ? whole + 1 : 0;
      }
      const used = [];
      for (let i = 0; i < 10; i += 1) { const row = await once(true); if (row.drew) used.push(row); }
      const least = (key) => { const v = used.map((x) => x[key]).filter((x) => x != null); return v.length ? +Math.min(...v).toFixed(2) : null; };
      const mid = (key) => { const v = used.map((x) => x[key]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? +v[Math.floor(v.length / 2)].toFixed(2) : null; };
      const last = used[used.length - 1];
      const sorted = (o) => Object.fromEntries(Object.entries(o ?? {}).sort((a, b) => b[1][0] - a[1][0]));
      out[name] = {
        warm, passes: used.length, drawn: mid('drawn'), triangles: mid('triangles'), culled: mid('culled'), cut: mid('cut'),
        cpu: [least('cpu'), mid('cpu')], wall: [least('wall'), mid('wall')], gpu: [least('gpu'), mid('gpu')],
        parts: Object.fromEntries(['plan', 'walk', 'setup', 'render'].map((part) => [part, Math.min(...used.map((x) => x.ms[part]))])),
        gather: last?.gather, memory: { ...renderer.info.memory }, pass: last?.pass, kind: sorted(last?.kind), type: sorted(last?.type), why: sorted(last?.why),
      };
    }
    window.__warp.set('lean');
    renderer.renderBufferDirect = draw;
    renderer.render = render;
    M.MIRROR.warpIdle = paced[0];
    M.MIRROR.warpEvery = paced[1];
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    return out;
  }, MODES);
}

// One frame drawn over and over with the clock held: as before, in each mode, as before again.
async function diff(page, label) {
  const got = await page.evaluate(async (names) => {
    const M = await import('/world/mirror.js');
    const w = window.herdrWorld;
    const r = w.renderer;
    const gl = r.getContext();
    const W = gl.drawingBufferWidth;
    const H = gl.drawingBufferHeight;
    const raf = window.requestAnimationFrame;
    let held = [];
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
    await new Promise((done) => setTimeout(done, 500));
    const now = performance.now.bind(performance);
    const day = Date.now;
    const random = Math.random;
    const T = now();
    const D = day();
    performance.now = () => T;
    Date.now = () => D;
    const paced = [M.MIRROR.warpIdle, M.MIRROR.warpEvery];
    M.MIRROR.warpIdle = 1;                          // the glass's picture taken in every frame drawn here
    M.MIRROR.warpEvery = 1;
    const frame = () => {
      let seed = 12345;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const callbacks = held;
      held = [];
      for (const cb of callbacks) cb(T);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { px, calls: r.info.render.calls, tris: r.info.render.triangles, pass: M.warpStats.drawn, gather: { ...M.warpStats.gather } };
    };
    const same = (x, y) => { for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return false; return true; };
    // A mode's frame: drawn until all that can be gathered is, and two frames running are the same
    // picture (a shader still compiling is drawn with once it is ready).
    const settled = (name, least = 2) => {
      window.__warp.set(name, least);
      let a = frame();
      let steady = 0;
      let tries = 0;
      for (; tries < 80; tries += 1) {
        const b = frame();
        steady = window.__warp.whole() && same(a.px, b.px) ? steady + 1 : 0;
        a = b;
        if (steady >= 8) break;
      }
      a.tries = tries;
      a.whole = steady >= 8;
      return a;
    };
    frame();                                        // the first takes up the time since the last real frame
    const a = settled('before');
    const frames = {};
    for (const name of names) if (name !== 'before') frames[name] = settled(name);
    const whole = settled('before', 0);             // as before, nothing left out for being small
    // The measure of what a float's worth does: as before, the eye a hundredth of a millimetre aside.
    w.walker.feet.x += 1e-5;
    const nudged = settled('before', 0);
    w.walker.feet.x -= 1e-5;
    const leanWhole = names.includes('lean') ? settled('lean', 0) : null;
    const c = settled('before');
    window.__warp.set('lean');
    M.MIRROR.warpIdle = paced[0];
    M.MIRROR.warpEvery = paced[1];
    performance.now = now;
    Date.now = day;
    Math.random = random;
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    const compare = (x, y) => {
      let pixels = 0; let max = 0; let x0 = W; let y0 = H; let x1 = -1; let y1 = -1;
      const by = [0, 0, 0, 0];                      // pixels off by 1, 2 to 3, 4 to 15, 16 or more
      for (let i = 0; i < x.length; i += 4) {
        const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]));
        if (!d) continue;
        pixels += 1;
        if (d > max) max = d;
        by[d === 1 ? 0 : d < 4 ? 1 : d < 16 ? 2 : 3] += 1;
        const p = i / 4; const px = p % W; const py = H - 1 - Math.floor(p / W);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      return { pixels, max, by, box: pixels ? [x0, y0, x1, y1] : null };
    };
    const encode = async (canvas) => {
      const buf = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
      return btoa(s);
    };
    const png = async (px) => {
      const canvas = new OffscreenCanvas(W, H);
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y += 1) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
      for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
      ctx.putImageData(img, 0, 0);
      return encode(canvas);
    };
    // The picture dimmed, with every pixel that differs in red.
    const mask = (x, y) => {
      const m = new Uint8Array(x.length);
      for (let i = 0; i < x.length; i += 4) {
        const d = x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2];
        m[i] = d ? 255 : x[i] >> 2; m[i + 1] = d ? 0 : x[i + 1] >> 2; m[i + 2] = d ? 0 : x[i + 2] >> 2; m[i + 3] = 255;
      }
      return m;
    };
    // Where pixels differ: that part of the picture as before, in the mode, and marked, side by side, enlarged.
    const sheet = async (x, y, box) => {
      const pad = 14;
      const x0 = Math.max(0, box[0] - pad); const y0 = Math.max(0, box[1] - pad);
      const cw = Math.min(W, box[2] + pad + 1) - x0; const ch = Math.min(H, box[3] + pad + 1) - y0;
      const scale = Math.max(1, Math.min(8, Math.floor(560 / Math.max(cw, ch))));
      const out = new OffscreenCanvas((cw * 3 + 8) * scale, ch * scale);
      const ctx = out.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, out.width, out.height);
      [x, y, mask(x, y)].forEach((px, k) => {
        const part = new OffscreenCanvas(cw, ch);
        const img = part.getContext('2d').createImageData(cw, ch);
        for (let row = 0; row < ch; row += 1) {
          const from = ((H - 1 - (y0 + row)) * W + x0) * 4;
          img.data.set(px.subarray(from, from + cw * 4), row * cw * 4);
        }
        for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
        part.getContext('2d').putImageData(img, 0, 0);
        ctx.drawImage(part, k * (cw + 4) * scale, 0, cw * scale, ch * scale);
      });
      return encode(out);
    };
    const rows = {};
    const pngs = { before: await png(a.px) };
    for (const [name, f] of Object.entries(frames)) {
      const differs = compare(a.px, f.px);
      rows[name] = { calls: f.calls, pass: f.pass, tris: f.tris, whole: f.whole, gathered: f.gather.gathered ?? 0, shown: f.gather.shown ?? 0, waiting: f.gather.waiting ?? 0, tries: f.tries, differs, fromWhole: compare(whole.px, f.px) };
      if (name === 'lean' || name === 'clear') pngs[name] = await png(f.px);
      if (name === 'lean') pngs['lean-mask'] = await png(mask(a.px, f.px));
      if (differs.box) pngs[name + '-where'] = await sheet(a.px, f.px, differs.box);
    }
    const e = w.camera.matrixWorld.elements;
    return {
      size: [W, H], facing: [-e[8], -e[9], -e[10]].map((v) => +v.toFixed(3)),
      before: { calls: a.calls, pass: a.pass, tris: a.tris, tries: a.tries },
      repeat: compare(a.px, c.px), modes: rows,
      wholeVsBefore: compare(a.px, whole.px), nudgedVsWhole: compare(whole.px, nudged.px), leanVsWhole: leanWhole ? compare(whole.px, frames.lean.px) : null, leanWholeVsWhole: leanWhole ? compare(whole.px, leanWhole.px) : null,
      pngs,
    };
  }, MODES);
  for (const [name, data] of Object.entries(got.pngs)) writeFileSync(path.join(OUT, 'diff-' + label + '-' + name + '.png'), Buffer.from(data, 'base64'));
  delete got.pngs;
  say('DIFF', label, JSON.stringify(got));
  return got;
}

// The whole frame by hand through glass-holo's three motions, as before and lean in turn.
async function cost(page) {
  return page.evaluate(async () => {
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
    const motions = {
      along: (t) => { const a = b0 - 0.12 + (1.4 * t) / (r0 - 10); return [at(a, r0 - 10, 1.6), at(a, r0, 2.4)]; },
      toward: (t) => { const r = r0 - 22 + 1.4 * t; const m = (b0 + b1) / 2; return [at(m, Math.min(r, r0 - 3), 1.6), at(m, r0, 2.2)]; },
      turn: (t) => { const yaw = (50 * Math.PI / 180) * Math.sin(t * 1.25); const m = (b0 + b1) / 2; const e = at(m, r0 - 10, 1.6); const d = at(m, r0, 2.4).sub(e); d.applyAxisAngle(new V(0, 1, 0), yaw); return [e, e.clone().add(d)]; },
    };
    const result = {};
    for (const [name, way] of Object.entries(motions)) {
      const runs = { before: [], lean: [] };
      for (let round = 0; round < 6; round += 1) {
        const mode = round % 2 ? 'lean' : 'before';
        window.__warp.set(mode, 2, true);           // what is gathered is kept from one lean round to the next: laid once, as in the page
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
          if (f >= 0) frames.push({ all: performance.now() - t0, cpu: t2 - t0, glass: t1 - t0, drew, pass: drew ? M.warpStats.drawn : 0, calls: renderer.info.render.calls });
        }
        await new Promise((done) => setTimeout(done, 200));
        queries.forEach((q, i) => { if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) frames[i].gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); });
        runs[mode].push(frames);
      }
      const row = {};
      for (const [mode, passes] of Object.entries(runs)) {
        const least = (key) => passes[0].map((_, i) => Math.min(...passes.map((p) => p[i]?.[key]).filter((v) => v != null)));
        const mean = (xs) => +(xs.filter(Number.isFinite).reduce((a, b) => a + b, 0) / Math.max(1, xs.filter(Number.isFinite).length)).toFixed(2);
        const all = least('all');
        const sorted = [...all].sort((a, b) => a - b);
        const drawnIn = passes[0].filter((f) => f.drew);
        row[mode] = {
          frames: all.length, mean: mean(all), median: +sorted[sorted.length >> 1].toFixed(2), tenthWorst: +sorted[Math.floor(sorted.length * 0.9)].toFixed(2), worst: +sorted[sorted.length - 1].toFixed(2),
          cpuMean: mean(least('cpu')), glassMean: mean(least('glass')), gpuMean: mean(least('gpu')),
          passes: drawnIn.length, passDraws: mean(drawnIn.map((f) => f.pass)), calls: mean(passes[0].map((f) => f.calls)),
          firstRunWorst: +Math.max(...passes[0].map((f) => f.all)).toFixed(2), firstRunMean: mean(passes[0].map((f) => f.all)),
        };
      }
      result[name] = row;
    }
    window.__warp.set('lean');
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    return result;
  });
}

export default async ({ page, wait, shot }) => {
  page.setDefaultTimeout(5000);                     // every long wait here names its own
  mkdirSync(OUT, { recursive: true });
  await berthAll(page, EXTRA);
  await load(page, process.env.QUERY || '');
  await modes(page);
  const docked = await page.evaluate(() => window.herdrWorld.sorties.list().map((s) => s.id + ':' + s.state));
  say('SHIPS', docked.join(' '));
  const all = await spots(page);
  const result = { docked, modes: MODES, spots: {} };
  const save = () => writeFileSync(path.join(OUT, 'warp.json'), JSON.stringify(result, null, 1));
  for (const spot of all) {
    if (SPOTS && !SPOTS.includes(spot[0])) continue;
    await standAt(page, spot);
    const got = {};
    if (PHASES.includes('census')) {
      got.census = await census(page);
      for (const [mode, c] of Object.entries(got.census)) say('CENSUS', spot[0], mode, JSON.stringify({ drawn: c.drawn, triangles: c.triangles, culled: c.culled, cpu: c.cpu, gpu: c.gpu, parts: c.parts, pass: c.pass, gather: c.gather, warm: c.warm }));
    }
    if (PHASES.includes('diff')) got.diff = await diff(page, spot[0]);
    await shot('spot-' + spot[0]);
    result.spots[spot[0]] = got;
    save();
  }
  if (PHASES.includes('cost')) {
    result.cost = await cost(page);
    for (const [motion, row] of Object.entries(result.cost)) say('COST', motion, JSON.stringify(row));
    save();
  }
  say('DONE', path.join(OUT, 'warp.json'));
};
