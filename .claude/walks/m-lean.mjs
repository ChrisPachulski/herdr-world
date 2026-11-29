// Measures drawing the hangar lean (world/lean.js) against drawing it as before, and shows the
// picture is the same. Run through the walk rig, one seat or one standing place at a time:
//
//   PORT=<port> UNCAP=1 SHIP=planetexpress SEAT=bridge-helm node run.mjs "lean=0" m-lean.mjs <out>
//   PORT=<port> UNCAP=1 POSE=gallery node run.mjs "lean=0" m-lean.mjs <out>
//
// SHIP, SEAT   sit there (the ship is berthed in this page if no bridge berths it), the feet put
// STAND        in that area of its rooms first (a seat's zone is drawn only with the feet in it); or
// POSE         stand in the hangar: plaza (where the owner arrives), gallery (10 m out from the
//              crew gallery's glass), station (the hall's middle, facing the station), jet (before
//              the Invisible Jet)
// EXTRA        ships berthed in this page as well, comma separated (invisiblejet: its glass hull
//              is what the transmission pass is drawn for)
// YAWS         head turns from the pose, radians, comma separated (default 0)
// PHASES       of diff, timeab, warp, plain (default all four; warp only where POSE is set)
// RUNS, FRAMES, BLOCK, BLOCKS   plain loads of each kind, frames of each; frames a block, blocks
//
// diff    the page drawn as before (?lean=0), its lean twin built beside it by the calls the build
//         makes; the clock held, one frame drawn as before, again (to show a frame repeats), lean,
//         each of the two steps alone (the station's frame merged, the transmission pass cut),
//         and as before once more; the canvas read back each time and compared pixel by pixel.
// timeab  the same page left to run, as before and lean in turns of BLOCK frames, so the
//         machine's load falls on both alike; the least frame of each block is kept.
// steps   the same, in turns of as before, each of the two steps alone, and lean.
// warp    the curved glass's own pass (warp.js) drawn as before and lean: its draws and triangles.
// plain   the page loaded lean and as before in turn, RUNS times each, FRAMES frames measured.
//
// Each frame: the frame function's own time (cpu), the time until the GPU has finished it (a
// one-pixel read after the frame forces the wait), GPU time from timer queries where the browser
// has them, draw calls and triangles. Writes <out>/lean-<name>.json and the pictures.
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
import { until, board, closePanel } from './common.mjs';

// JOBS: several of these in one browser, as a JSON list of { ship, seat, stand, pose, yaws, phases }.
const JOBS = process.env.JOBS ? JSON.parse(process.env.JOBS) : [{
  ship: process.env.SHIP, seat: process.env.SEAT, stand: process.env.STAND, pose: process.env.POSE,
  yaws: (process.env.YAWS || '0').split(',').map(Number), phases: (process.env.PHASES || 'diff,timeab,warp,plain').split(','),
}];
const EXTRA = (process.env.EXTRA || '').split(',').filter(Boolean);
let SHIP = '';
let SEAT = '';
let POSE = '';
let STAND = null;                                   // where the feet are put before sitting: an area's id, or [x, y, z]
let YAWS = [0];
let PHASES = [];
let NAME = '';
let EVERY = false;                                  // this job's timing too with Serenity's pictures drawn every frame
function configure(job) {
  EVERY = !!job.every;
  SHIP = job.ship || '';
  SEAT = job.seat || '';
  POSE = job.pose || '';
  STAND = job.stand ? (String(job.stand).startsWith('[') ? JSON.parse(job.stand) : job.stand) : null;
  YAWS = job.yaws ?? [0];
  PHASES = job.phases ?? ['diff', 'timeab', 'warp', 'plain'];
  NAME = SHIP || POSE;
}
const RUNS = +(process.env.RUNS || 3);
const FRAMES = +(process.env.FRAMES || 240);
const BLOCK = +(process.env.BLOCK || 20);
const BLOCKS = +(process.env.BLOCKS || 24);
const PORT = Number(process.env.PORT);
const OUT = path.resolve(process.argv[4] || '.');
const T0 = Date.now();
const say = (...words) => console.log('[' + String(Math.round((Date.now() - T0) / 1000)).padStart(4) + ' s]', ...words);

// Ships berthed in this page only, on this machine's bay, where no bridge berths them
// (walk-with-berth.mjs, for several ships at once).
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

async function load(page, lean) {
  await page.goto('http://127.0.0.1:' + PORT + '/?lean=' + lean, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.herdrWorld?.voyage, null, { timeout: 120000 });
  // Serenity keeps her docked pictures a moment (outside.js dockedPicture, hangarHz): here every
  // frame draws them, so a held clock cannot leave a picture standing from before.
  if (process.env.EVERY === '1') {
    await page.evaluate(async () => {
      for (const id of ['serenity', 'ebonhawk', 'ranger']) {
        const spec = (await import('/world/ships/' + id + '.js')).default;
        const kept = spec.interior?.flight?.dockedPicture ?? spec.dockedPicture;
        if (kept) kept.interval = -1;
        const screen = spec.interior?.flight?.screen;
        if (screen?.hangarHz) screen.hangarHz = 0;
      }
    });
  }
}

// The pose taken: seated in the ship, or standing in the hangar.
async function take(page, wait, press) {
  const docked = () => page.evaluate(() => window.herdrWorld.sorties.list().filter((s) => s.state === 'docked').map((s) => s.id));
  if (SHIP) {
    await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
    await wait(3000);
    const boarded = await board(page, wait, SHIP);
    if (STAND) {
      await page.evaluate(([at]) => window.herdrWorld.voyage.goTo(at, typeof at === 'string' ? null : Math.PI), [STAND]);
      await wait(900);
    }
    await press(SEAT);
    const sat = await until(page, (r) => r.sitting === SEAT, 15000);
    await closePanel(page);
    const mid = await page.evaluate(() => { const b = document.getElementById('view').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.mouse.move(mid[0], mid[1]);
    await wait(5000);
    const drawn = await page.evaluate(() => ({ calls: window.herdrWorld.renderer.info.render.calls, tris: window.herdrWorld.renderer.info.render.triangles }));
    if (sat.sitting !== SEAT || drawn.calls < 20) throw new Error('not seated with the room in view: ' + JSON.stringify({ sitting: sat.sitting ?? null, drawn }));
    return { boarded, sitting: sat.sitting, drawn, docked: await docked() };
  }
  await page.waitForFunction(() => window.herdrWorld?.fleet?.plan?.()?.terrace, null, { timeout: 90000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.state === 'docked'), null, { timeout: 120000 });
  await wait(3000);
  await page.click('#enter-go').catch(() => {});
  await wait(3000);
  const stood = await page.evaluate(async (pose) => {
    const { baysOf, galleryOf, CZ } = await import('/world/bowl.js');
    const { THREE } = await import('/storyboard/rig.js');
    const w = window.herdrWorld;
    const V = THREE.Vector3;
    const plan = w.fleet.plan();
    if (pose === 'gallery') {
      const r0 = galleryOf(plan).r0;
      const [b0, b1] = baysOf(plan).map((b) => b.phi);
      const m = (b0 + b1) / 2;
      w.walker.go(new V(Math.sin(m) * (r0 - 10), 0, CZ + Math.cos(m) * (r0 - 10)), new V(Math.sin(m) * r0, 2.6, CZ + Math.cos(m) * r0), 0);
    } else if (pose === 'station') {
      const box = new THREE.Box3().setFromObject(w.scene.getObjectByName('station'));
      w.walker.go(new V(0, 0, CZ + 12), box.getCenter(new V()), 0);
    } else if (pose.startsWith('jet')) {
      // Before the Invisible Jet: 22 m from it toward the hall's middle, or "jet@<metres>".
      const jet = w.sorties.list().find((s) => s.id === 'invisiblejet');
      if (!jet) return { pose, missing: 'invisiblejet' };
      const far = Number(pose.split('@')[1] || 22);
      const to = new V(0, 0, CZ).sub(jet.home).setY(0);
      if (to.length() < 1) to.set(0, 0, 1);
      to.normalize();
      w.walker.go(jet.home.clone().addScaledVector(to, far).setY(0), jet.home.clone().setY(jet.home.y + 3), 0);
    }
    return { pose, at: w.walker.position.toArray().map((v) => +v.toFixed(2)) };
  }, POSE);
  await wait(4000);
  return { ...stood, docked: await docked() };
}

// Turns the head by "by" radians from where the pose left it.
async function turn(page, wait, by, base) {
  if (SHIP) await page.evaluate(([y]) => { window.herdrWorld.voyage.drive().feet.yaw = y; }, [base + by]);
  else {
    await page.evaluate(async ([y]) => {
      const { THREE } = await import('/storyboard/rig.js');
      const w = window.herdrWorld;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(w.camera.quaternion).applyAxisAngle(new THREE.Vector3(0, 1, 0), y);
      w.walker.go(w.walker.position, w.walker.position.clone().addScaledVector(dir, 30), 0);
    }, [by]);
  }
  await wait(2500);
}

// In the page: the lean twin of what is drawn as before, built hidden beside it by the call the
// build makes (station.js leanStation), and window.__lean.set(on) to show one or the other and
// cut the transmission pass or not.
async function twins(page) {
  return page.evaluate(async () => {
    const station = await import('/world/station.js');
    const cut = await import('/world/transmission.js');
    const w = window.herdrWorld;
    const tris = (m) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    const st = w.scene.getObjectByName('station');
    const twin = st.clone(true);
    twin.traverse((o) => { if (o.isMesh) o.geometry = o.geometry.clone(); });   // the merge disposes of what it takes
    const before = new Set(twin.children);
    const kinds = station.leanStation(twin);
    for (const child of [...twin.children]) if (before.has(child)) twin.remove(child);   // the twin is the merged frame alone
    // What the merge took, in the station as it stands: every plain mesh not kept.
    const users = new Map();
    st.traverse((o) => { if (o.isMesh) users.set(o.material, (users.get(o.material) ?? 0) + 1); });
    const kept = (o) => { for (let p = o; p && p !== st; p = p.parent) if (p.userData.keep) return true; return false; };
    const gone = [];
    st.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && users.get(o.material) > 1 && !kept(o)) gone.push(o); });
    twin.visible = false;
    st.parent.add(twin);
    window.__lean = {
      // on: true or false for both steps, or the one step to take alone: 'cut' or 'station'.
      set(on) {
        const does = (step) => on === true || on === step;
        cut.cutting.on = does('cut');
        for (const m of gone) m.visible = !does('station');
        twin.visible = does('station');
      },
    };
    window.__lean.set(false);
    return { station: { meshes: gone.length, merged: twin.children.length, kinds, tris: [gone.reduce((n, m) => n + tris(m), 0), twin.children.reduce((n, m) => n + tris(m), 0)] } };
  });
}

// One frame drawn four times over with the clock held: as before, as before, lean, as before.
async function diff(page, label) {
  const got = await page.evaluate(async () => {
    const M = await import('/world/mirror.js');
    const cutMod = await import('/world/transmission.js');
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
    const render = r.render;
    let into = [];
    r.render = (scene, camera) => { const t = r.getRenderTarget(); into.push(t ? (t.texture?.name || 'target') : 'canvas'); return render(scene, camera); };
    const frame = (on) => {
      window.__lean.set(on);
      let seed = 12345;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      into = [];
      const callbacks = held;
      held = [];
      for (const cb of callbacks) cb(T);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const pictures = {};
      for (const name of into) pictures[name] = (pictures[name] ?? 0) + 1;
      return { px, calls: r.info.render.calls, tris: r.info.render.triangles, pictures };
    };
    frame(false);                                   // the first takes up the time since the last real frame
    // Drawn as before until two frames running are the same picture: a shader still compiling
    // when the frames began is drawn with once it is ready.
    const same = (x, y) => { for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return false; return true; };
    let a = frame(false);
    let a2 = frame(false);
    let settled = 0;
    while (!same(a.px, a2.px) && settled < 12) { settled += 1; a = a2; a2 = frame(false); }
    const b = frame(true);
    const alone = {};
    for (const step of ['cut', 'station']) alone[step] = frame(step);
    // The cut alone again, with less and more allowed for the glass turning on screen (transmission.js CUT.turn).
    const margins = {};
    if (cutMod.CUT) {
      const kept = cutMod.CUT.turn;
      for (const allowed of [0, 0.25, 0.5, 1]) { cutMod.CUT.turn = allowed; margins[allowed] = frame('cut'); }
      cutMod.CUT.turn = kept;
    }
    const c = frame(false);
    r.render = render;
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
    const png = async (px) => {
      const canvas = new OffscreenCanvas(W, H);
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y += 1) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
      for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
      ctx.putImageData(img, 0, 0);
      const buf = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
      return btoa(s);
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
    // Where pixels differ: that part of the picture as before, lean, and marked, side by side, enlarged.
    const sheet = async (box) => {
      const pad = 14;
      const x0 = Math.max(0, box[0] - pad); const y0 = Math.max(0, box[1] - pad);
      const cw = Math.min(W, box[2] + pad + 1) - x0; const ch = Math.min(H, box[3] + pad + 1) - y0;
      const scale = Math.max(1, Math.min(8, Math.floor(560 / Math.max(cw, ch))));
      const out = new OffscreenCanvas((cw * 3 + 8) * scale, ch * scale);
      const ctx = out.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, out.width, out.height);
      [a.px, b.px, mask(a.px, b.px)].forEach((px, k) => {
        const part = new OffscreenCanvas(cw, ch);
        const img = part.getContext('2d').createImageData(cw, ch);
        for (let y = 0; y < ch; y += 1) {
          const from = ((H - 1 - (y0 + y)) * W + x0) * 4;
          img.data.set(px.subarray(from, from + cw * 4), y * cw * 4);
        }
        for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
        part.getContext('2d').putImageData(img, 0, 0);
        ctx.drawImage(part, k * (cw + 4) * scale, 0, cw * scale, ch * scale);
      });
      const buf = new Uint8Array(await (await out.convertToBlob()).arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
      return btoa(s);
    };
    const differs = compare(a.px, b.px);
    const bad = [...w.camera.matrixWorld.elements].some((v) => !Number.isFinite(v));
    const e = w.camera.matrixWorld.elements;
    return {
      size: [W, H], bad, settled, facing: [-e[8], -e[9], -e[10]].map((v) => +v.toFixed(3)),
      before: { calls: a2.calls, tris: a2.tris, pictures: a2.pictures }, lean: { calls: b.calls, tris: b.tris, pictures: b.pictures },
      repeat: compare(a.px, a2.px), leanVsBefore: differs, backVsBefore: compare(a.px, c.px),
      alone: Object.fromEntries(Object.entries(alone).map(([step, f]) => [step, { calls: f.calls, tris: f.tris, differs: compare(a.px, f.px) }])),
      cutTurn: Object.fromEntries(Object.entries(margins).map(([allowed, f]) => [allowed, { calls: f.calls, tris: f.tris, differs: compare(a.px, f.px) }])),
      pngBefore: await png(a.px), pngLean: await png(b.px), pngMask: await png(mask(a.px, b.px)), pngSheet: differs.box ? await sheet(differs.box) : null,
    };
  });
  writeFileSync(path.join(OUT, 'diff-' + label + '-before.png'), Buffer.from(got.pngBefore, 'base64'));
  writeFileSync(path.join(OUT, 'diff-' + label + '-lean.png'), Buffer.from(got.pngLean, 'base64'));
  writeFileSync(path.join(OUT, 'diff-' + label + '-mask.png'), Buffer.from(got.pngMask, 'base64'));
  if (got.pngSheet) writeFileSync(path.join(OUT, 'diff-' + label + '-where.png'), Buffer.from(got.pngSheet, 'base64'));
  delete got.pngBefore; delete got.pngLean; delete got.pngMask; delete got.pngSheet;
  say('DIFF', label, JSON.stringify(got));
  return got;
}

// In the page: each frame of the world's own frame function measured into window.__frames.
async function meter(page) {
  await page.evaluate(() => {
    if (window.__frames) return;
    const w = window.herdrWorld;
    const r = w.renderer;
    const gl = r.getContext();
    const px = new Uint8Array(4);
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const S = window.__frames = { list: [], on: false, mode: null, pending: [], timer: !!ext, windows: 0 };
    const render = r.render;
    r.render = (scene, camera) => { if (r.getRenderTarget()?.texture?.name === 'outside-window') S.windows += 1; return render(scene, camera); };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => (cb.name !== 'frame' ? raf(cb) : raf((time) => {
      let q = null;
      if (ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
      S.windows = 0;
      const t0 = performance.now();
      cb(time);
      const cpu = performance.now() - t0;
      if (q) gl.endQuery(ext.TIME_ELAPSED_EXT);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const rec = { cpu, wall: performance.now() - t0, calls: r.info.render.calls, tris: r.info.render.triangles, window: S.windows, mode: S.mode };
      if (q) S.pending.push([q, rec]);
      S.pending = S.pending.filter(([query, at]) => {
        if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return true;
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) at.gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(query);
        return false;
      });
      if (S.on) S.list.push(rec);
      S.each?.(rec);
    }));
  });
}

const stat = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!s.length) return null;
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, least: +s[0].toFixed(2), p50: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2) };
};
const sum = (frames) => ({ frames: frames.length, cpu: stat(frames.map((f) => f.cpu)), wall: stat(frames.map((f) => f.wall)), gpu: stat(frames.map((f) => f.gpu)), calls: stat(frames.map((f) => f.calls)), tris: stat(frames.map((f) => f.tris)) });

// FRAMES frames of the page as it runs.
async function plain(page, wait) {
  await meter(page);
  await wait(1500);
  await page.evaluate(() => { window.__frames.list = []; window.__frames.on = true; });
  await page.waitForFunction((n) => window.__frames.list.length >= n, FRAMES, { timeout: 600000, polling: 500 });
  await wait(600);
  const frames = await page.evaluate(() => { const S = window.__frames; S.on = false; return S.list; });
  const drawn = frames.filter((f) => f.window > 0);
  return { timer: await page.evaluate(() => window.__frames.timer), all: sum(frames), windowDrawn: SHIP ? sum(drawn) : null };
}

// As before and lean in turns of BLOCK frames, BLOCKS blocks; the first three frames of a block
// are let go by. Of each block the least frame is kept: what the frame costs when nothing else
// has the machine.
async function timeab(page, wait, modes = ['before', 'lean']) {
  await meter(page);
  await page.evaluate(([block, modes]) => {
    const S = window.__frames;
    const show = (mode) => window.__lean.set(mode === 'before' ? false : mode === 'lean' ? true : mode);
    let n = 0;
    let at = 0;
    S.list = [];
    S.mode = modes[0];
    show(modes[0]);
    S.each = () => {
      n += 1;
      if (n % block !== 0) return;
      at = (at + 1) % modes.length;
      show(modes[at]);
      S.mode = modes[at];
    };
    S.block = block;
  }, [BLOCK, modes]);
  await wait(2500);                                 // both kinds drawn a few times first: buffers made, shaders warm
  await page.evaluate(() => { const S = window.__frames; S.list = []; S.on = true; });
  await page.waitForFunction((n) => window.__frames.list.length >= n, BLOCK * BLOCKS * (modes.length / 2), { timeout: 900000, polling: 500 });
  const frames = await page.evaluate(() => { const S = window.__frames; S.on = false; S.each = null; S.mode = null; window.__lean.set(false); return S.list; });
  // Blocks: runs of one mode.
  const blocks = [];
  for (const f of frames) {
    const last = blocks[blocks.length - 1];
    if (last && last.mode === f.mode) last.frames.push(f);
    else blocks.push({ mode: f.mode, frames: [f] });
  }
  const out = {};
  for (const mode of modes) {
    const mine = blocks.filter((b) => b.mode === mode && b.frames.length > 6).map((b) => b.frames.slice(3));
    const leastOf = (key, pick = (f) => true) => mine.map((fs) => { const v = fs.filter(pick).map((f) => f[key]).filter((x) => x != null); return v.length ? Math.min(...v) : null; });
    const all = mine.flat();
    const drawn = (f) => !SHIP || f.window > 0;
    out[mode] = {
      blocks: mine.length,
      leastOfBlock: { cpu: stat(leastOf('cpu', drawn)), wall: stat(leastOf('wall', drawn)), gpu: stat(leastOf('gpu', drawn)) },
      all: sum(all),
      windowDrawn: SHIP ? sum(all.filter((f) => f.window > 0)) : null,
    };
  }
  return out;
}

// The curved glass's pass drawn by hand, as before and lean in turns: its draws and triangles.
async function warp(page) {
  return page.evaluate(async () => {
    const M = await import('/world/mirror.js');
    const { renderer, scene, camera, walker } = window.herdrWorld;
    const gl = renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const raf = window.requestAnimationFrame;
    const held = [];
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
    await new Promise((done) => setTimeout(done, 400));
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const rows = { before: [], lean: [] };
    const paced = [M.MIRROR.warpIdle, M.MIRROR.warpEvery];
    M.MIRROR.warpIdle = 1;                          // the pass drawn at every call here
    M.MIRROR.warpEvery = 1;
    const draw = renderer.renderBufferDirect;
    let kinds = null;
    renderer.renderBufferDirect = (cam, sc, geometry, material, object, group) => {
      if (kinds && sc) {
        let kind = 'hall';
        for (let at = object; at; at = at.parent) {
          if (at.userData?.spec) { kind = 'ships'; break; }
          if (at.name === 'station') { kind = 'station'; break; }
        }
        kinds[kind] = (kinds[kind] ?? 0) + 1;
      }
      return draw(cam, sc, geometry, material, object, group);
    };
    let k = 0;
    for (let round = 0; round < 12; round += 1) {
      const on = round % 2 === 1;
      window.__lean.set(on);
      for (let i = 0; i < 4; i += 1) {
        k += 1;
        camera.position.copy(walker.position);
        camera.position.x += (k % 5) * 0.01;        // a step aside, so the pass is drawn again
        camera.updateMatrix();
        camera.updateMatrixWorld(true);
        gl.finish();
        renderer.info.reset();
        kinds = {};
        const q = ext ? gl.createQuery() : null;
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
        const row = { drew, cpu, wall, gpu, drawn: M.warpStats.drawn, triangles: M.warpStats.triangles, culled: M.warpStats.culled, cut: M.warpStats.cut, render: M.warpStats.ms.render, kinds };
        kinds = null;
        if (round >= 2 && i > 0 && drew) rows[on ? 'lean' : 'before'].push(row);   // the first rounds cut and hook what the pass needs
      }
    }
    renderer.renderBufferDirect = draw;
    M.MIRROR.warpIdle = paced[0];
    M.MIRROR.warpEvery = paced[1];
    window.__lean.set(false);
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    const least = (list, key) => { const v = list.map((x) => x[key]).filter((x) => x != null); return v.length ? +Math.min(...v).toFixed(2) : null; };
    const mid = (list, key) => { const v = list.map((x) => x[key]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? +v[Math.floor(v.length / 2)].toFixed(2) : null; };
    const brief = (list) => ({ passes: list.length, drew: list.every((x) => x.drew), drawn: mid(list, 'drawn'), triangles: mid(list, 'triangles'), culled: mid(list, 'culled'), cut: mid(list, 'cut'), kinds: list[list.length - 1]?.kinds, cpuLeast: least(list, 'cpu'), cpuMid: mid(list, 'cpu'), wallLeast: least(list, 'wall'), wallMid: mid(list, 'wall'), gpuLeast: least(list, 'gpu'), gpuMid: mid(list, 'gpu') });
    return { warpOn: M.MIRROR.warp, before: brief(rows.before), lean: brief(rows.lean) };
  });
}

// Which step of drawing a frame by hand changes what is drawn: for finding fault with diff().
async function debug(page) {
  return page.evaluate(async () => {
    const w = window.herdrWorld;
    const r = w.renderer;
    const log = [];
    const note = (what) => log.push({ what, calls: r.info.render.calls, tris: r.info.render.triangles, mode: w.voyage.report().mode, view: w.voyage.report().view, sitting: w.voyage.report().cabin?.sitting ?? null, scene: !!w.voyage.scene() });
    note('running');
    const raf = window.requestAnimationFrame;
    let held = [];
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
    await new Promise((done) => setTimeout(done, 500));
    note('held: ' + held.map((cb) => cb.name || 'anon').join(','));
    const run = (t) => { const callbacks = held; held = []; for (const cb of callbacks) cb(t); };
    const now = performance.now.bind(performance);
    run(now());
    note('by hand, clock running');
    await new Promise((done) => setTimeout(done, 30));
    run(now());
    note('by hand again, 30 ms on');
    const T = now();
    run(T);
    note('by hand, same instant as the clock');
    run(T);
    note('by hand, no time passed');
    performance.now = () => T;
    run(T);
    note('performance.now held');
    run(T);
    note('performance.now held, again');
    const day = Date.now;
    const D = day();
    Date.now = () => D;
    run(T);
    note('Date.now held too');
    performance.now = now;
    Date.now = day;
    run(now());
    note('clocks running again');
    window.requestAnimationFrame = raf;
    for (const cb of held) raf(cb);
    await new Promise((done) => setTimeout(done, 300));
    note('running again');
    return log;
  });
}

export default async (ctx) => {
  ctx.page.setDefaultTimeout(5000);                 // every long wait here names its own; the rig's optional clicks give up soon
  mkdirSync(OUT, { recursive: true });
  await berthAll(ctx.page, [...new Set([...JOBS.map((job) => job.ship), ...EXTRA].filter(Boolean))]);
  const failed = [];
  for (const [i, job] of JOBS.entries()) {
    configure(job);
    try {
      await one(ctx, String(i + 1).padStart(2, '0') + '-' + NAME);
    } catch (error) {
      failed.push(NAME);
      say('JOB STOPPED', NAME, PHASES.join(','), error.message);
    }
  }
  if (failed.length) throw new Error('jobs stopped: ' + failed.join(', '));
};

async function one({ page, wait, shot, press }, tag) {
  const result = { name: NAME, seat: SEAT || null, yaws: YAWS, phases: PHASES };
  const save = () => writeFileSync(path.join(OUT, 'lean-' + tag + '.json'), JSON.stringify(result, null, 1));
  if (PHASES.some((p) => ['diff', 'timeab', 'warp', 'debug', 'steps'].includes(p))) {
    process.env.EVERY = PHASES.includes('diff') || EVERY ? '1' : '';
    await load(page, 0);
    result.pose = await take(page, wait, press);
    say('POSE', JSON.stringify(result.pose));
    result.twins = await twins(page);
    say('TWINS', JSON.stringify(result.twins));
    if (PHASES.includes('debug')) {
      await shot('debug-' + tag);
      for (const row of await debug(page)) say('DEBUG', JSON.stringify(row));
    }
    if (PHASES.includes('diff')) {
      result.diff = {};
      const base = SHIP ? await page.evaluate(() => window.herdrWorld.voyage.drive().feet.yaw) : 0;
      let turned = 0;
      for (const yaw of YAWS) {
        if (yaw !== turned) { await turn(page, wait, SHIP ? yaw : yaw - turned, base); turned = yaw; }
        result.diff[yaw] = await diff(page, tag + '-yaw' + yaw);
        save();
      }
      if (turned) await turn(page, wait, SHIP ? 0 : -turned, base);
    }
    if (PHASES.includes('warp') && POSE) {
      result.warp = await warp(page);
      say('WARP', JSON.stringify(result.warp));
      save();
    }
    if (PHASES.includes('steps')) {
      // Each step alone, between as before and both, in turns: what each one saves.
      result.steps = await timeab(page, wait, ['before', 'cut', 'station', 'lean']);
      say('STEPS', JSON.stringify(result.steps));
      save();
    }
    if (PHASES.includes('timeab')) {
      if (process.env.EVERY === '1' && !EVERY) {
        // Timed as the owner has it: her docked pictures kept their moment.
        process.env.EVERY = '';
        await load(page, 0);
        result.poseTimed = await take(page, wait, press);
        result.twinsTimed = await twins(page);
      }
      result.timeab = await timeab(page, wait);
      say('TIMEAB', JSON.stringify(result.timeab));
      save();
    }
  }
  if (PHASES.includes('plain')) {
    process.env.EVERY = '';
    result.plain = { before: [], lean: [] };
    for (let run = 0; run < RUNS; run += 1) {
      for (const lean of [0, 1]) {
        await load(page, lean);
        const pose = await take(page, wait, press);
        const got = await plain(page, wait);
        got.docked = pose.docked.length;
        got.sitting = pose.sitting ?? null;
        result.plain[lean ? 'lean' : 'before'].push(got);
        say('PLAIN', lean ? 'lean' : 'before', run, JSON.stringify(got));
        if (run === 0) await shot('plain-' + tag + '-' + (lean ? 'lean' : 'before'));
        save();
      }
    }
  }
  save();
  say('DONE', path.join(OUT, 'lean-' + tag + '.json'));
}
