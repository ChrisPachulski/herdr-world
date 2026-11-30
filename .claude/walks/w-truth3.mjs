// The curved glass against the true mirror (truthlib.mjs), one spot a page, once for each way of
// drawing named in MODES, back to back at each spot. Run through the walk rig:
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-truth3.mjs <dir>
//
// MODES   JSON, { name: MIRROR settings } (default {"main":{}}: as the page draws it)
// SPOTS   names, comma separated (default all): glass-holo's five (door-14m, between-10m,
//         grazing-4m, close-2m, far-26m), three closer and at a slant (close-1m, slant-3m,
//         slant-2m-right), and lane-3m: in the lane into the gallery, outside the hollow arc's
//         circle, looking across the hall at the arc's far side
//
// Writes <dir>/<spot>-<mode>.png (truth | glass | as seen), <spot>-<mode>.err (for each pixel how
// far the glass is from the truth, 255 where there is no glass) and <spot>-<mode>.truth (the truth
// itself, three bytes a pixel), both for truth-compare.mjs to read two runs', between the first mode and each other <spot>-<mode>-changed.png (green nearer the truth, red
// further), and truth.json.
import { eachSpot } from './truthlib.mjs';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export default async (ctx) => {
  const { page, evalIn, wait } = ctx;
  page.setDefaultTimeout(600000);
  // The browser's own complaints of the GL (run.mjs counts the page's console.error only): the first few.
  let said = 0;
  page.on('console', (m) => { if (/context|WebGL|GL_INVALID/i.test(m.text()) && (said += 1) <= 8) console.log('CONSOLE', m.text().slice(0, 500)); });
  const modes = JSON.parse(process.env.MODES || '{"main":{}}');
  const names = ['door-14m', 'between-10m', 'grazing-4m', 'close-2m', 'far-26m', 'close-1m', 'slant-3m', 'slant-2m-right', 'lane-3m'];
  const only = process.env.SPOTS ? process.env.SPOTS.split(',') : names;
  const dir = path.resolve(process.argv[4] || '.');
  mkdirSync(dir, { recursive: true });
  const kept = path.join(dir, 'truth.json');
  const rows = existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')).rows : {};
  let info = null;
  const began = Date.now();
  const at = () => Math.round((Date.now() - began) / 1000) + ' s';
  await eachSpot(ctx, names.filter((name) => only.includes(name)), async (name) => {
    info = await evalIn(async () => {
      const { baysOf, galleryOf, CZ } = await import('/world/bowl.js');
      const { glassLine } = await import('/world/bays.js');
      const plan = window.herdrWorld.fleet.plan();
      const line = glassLine(plan);
      const lane = line.pieces[0];
      return { r0: galleryOf(plan).r0, bays: baysOf(plan).map((b) => b.phi), CZ, lane: { long: lane.long, mid: line.at(lane.long / 2) }, ships: window.herdrWorld.sorties.list().map((s) => s.id + ':' + s.state) };
    });
    const pos = (phi, r) => [Math.sin(phi) * r, info.CZ + Math.cos(phi) * r];
    const [b0, b1] = info.bays;
    const mid = (b0 + b1) / 2;
    const [lx, lz, lnx, lnz] = info.lane.mid;
    const spots = {
      'door-14m': [pos(b0, info.r0 - 14), pos(b0, info.r0), 2.6],
      'between-10m': [pos(mid, info.r0 - 10), pos(mid, info.r0), 2.6],
      'grazing-4m': [pos(b1 - 0.06, info.r0 - 4), pos(b1 + 0.18, info.r0), 2.4],
      'close-2m': [pos(mid + 0.1, info.r0 - 2), pos(mid + 0.13, info.r0), 2.0],
      'far-26m': [pos(b0 + 0.2, info.r0 - 26), pos(b0 + 0.2, info.r0), 3.0],
      'close-1m': [pos(mid + 0.1, info.r0 - 1.2), pos(mid + 0.16, info.r0), 1.8],
      'slant-3m': [pos(mid - 0.05, info.r0 - 3), pos(mid + 0.3, info.r0), 2.0],
      'slant-2m-right': [pos(mid + 0.2, info.r0 - 2), pos(mid - 0.1, info.r0), 2.0],
      // In the lane, 3 m before the middle of the gallery's straight wall: outside the circle the
      // hollow arc is part of, looking through the hall's middle at the arc's far side.
      'lane-3m': [[lx + 3 * lnx, lz + 3 * lnz], [0, info.CZ], 2.4],
    };
    const [[x, z], [tx, tz], ty] = spots[name];
    await evalIn(([x, z, tx, ty, tz]) => {
      const { walker } = window.herdrWorld;
      const V = walker.position.constructor;
      walker.go(new V(x, 0, z), new V(tx, ty, tz), 0);
    }, [x, z, tx, ty, tz]);
    await wait(4000);
    const cam = await evalIn(() => { const c = window.herdrWorld.camera; const e = c.matrixWorld.elements; return { eye: [e[12], e[13], e[14]], ahead: [-e[8], -e[9], -e[10]] }; });
    console.log('CAM', name, at(), JSON.stringify(cam), 'from the hall\'s middle', Math.hypot(cam.eye[0], cam.eye[2] - info.CZ).toFixed(2), 'the glass at', info.r0.toFixed(2));
    rows[name] = {};
    for (const [mode, set] of Object.entries(modes)) {
      // The glass's picture drawn this way until all that can be gathered is, then a few frames more.
      const stats = await evalIn(async (set) => {
        const M = await import('/world/mirror.js');
        Object.assign(M.MIRROR, set);
        const frame = () => new Promise((d) => requestAnimationFrame(d));
        let laid = -1;
        let steady = 0;
        for (let k = 0; k < 600 && steady < 24; k += 1) { await frame(); const b = M.warpStats.gather?.builds; steady = b === laid ? steady + 1 : 0; laid = b; }
        for (let k = 0; k < 12; k += 1) await frame();
        return { drawn: M.warpStats.drawn, drawings: (M.warpStats.second?.drawings ?? 0) + 1 };
      }, set);
      console.log('DRAWN', name, mode, at(), JSON.stringify(stats));
      // From the lane the tight corner beside the eye gives each of its pixels a plane of its own,
      // some thousands: the truth there is taken in coarser steps of the glass's bearing, and the
      // planes with under ten pixels left out (the row's "left" counts them).
      const out = await evalIn(async (opts) => {
        const got = await window.wholeTruth(opts);
        const t = window.__truth;
        const { W, H } = t;
        const d3 = (p, q, i) => (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2])) / 3;
        // How far each pixel of the glass is from the truth, 255 where there is no glass.
        const err = new Uint8Array(W * H);
        for (let i = 0; i < W * H; i += 1) err[i] = t.mask[i] ? Math.min(254, Math.round(d3(t.truth, t.raw, i * 4))) : 255;
        const rgb = new Uint8Array(W * H * 3);
        for (let i = 0; i < W * H; i += 1) { rgb[i * 3] = t.truth[i * 4]; rgb[i * 3 + 1] = t.truth[i * 4 + 1]; rgb[i * 3 + 2] = t.truth[i * 4 + 2]; }
        const packed = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32766) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32766)); return btoa(s); };
        let versus = null;
        if (window.__first) {
          // Against the first mode: the pixels this mode drew otherwise (by more than 6 of 255 in
          // some channel), and how many of them came nearer the truth or went further by more than 4.
          const a = window.__first.raw;
          const b = t.raw;
          const map = new Uint8ClampedArray(W * H * 4);
          let n = 0; let was = 0; let now = 0; let nearer = 0; let further = 0;
          for (let i = 0; i < W * H; i += 1) {
            const o = ((H - 1 - Math.floor(i / W)) * W + (i % W)) * 4;
            map[o + 3] = 255;
            if (!t.mask[i]) continue;
            const j = i * 4;
            const e0 = d3(t.truth, a, j);
            const e1 = d3(t.truth, b, j);
            if (Math.max(Math.abs(a[j] - b[j]), Math.abs(a[j + 1] - b[j + 1]), Math.abs(a[j + 2] - b[j + 2])) > 6) {
              n += 1; was += e0; now += e1;
              if (e1 < e0 - 4) nearer += 1;
              if (e1 > e0 + 4) further += 1;
              map[o] = e1 > e0 + 4 ? 255 : 40; map[o + 1] = e1 < e0 - 4 ? 255 : 40; map[o + 2] = 40;
            } else map[o] = map[o + 1] = map[o + 2] = b[j] >> 2;
          }
          const c = document.createElement('canvas');
          c.width = W; c.height = H;
          c.getContext('2d').putImageData(new ImageData(map, W, H), 0, 0);
          versus = { changed: n, was: n ? +(was / n).toFixed(2) : 0, now: n ? +(now / n).toFixed(2) : 0, nearer, further, map: c.toDataURL('image/png') };
        } else window.__first = { raw: new Uint8Array(t.raw) };
        return { ...got, W, H, err: packed(err), truth: packed(rgb), versus };
      }, name === 'lane-3m' ? { step: 0.01, least: 10 } : {});
      writeFileSync(path.join(dir, name + '-' + mode + '.png'), Buffer.from(out.png.split(',')[1], 'base64'));
      writeFileSync(path.join(dir, name + '-' + mode + '.err'), Buffer.from(out.err, 'base64'));
      writeFileSync(path.join(dir, name + '-' + mode + '.truth'), Buffer.from(out.truth, 'base64'));
      const row = { mean: +(out.mean ?? -1).toFixed(2), pixels: out.pixels, left: out.left, size: [out.W, out.H], thirds: out.thirds.map((v) => +(v ?? 0).toFixed(2)), ...stats };
      if (out.versus) {
        writeFileSync(path.join(dir, name + '-' + mode + '-changed.png'), Buffer.from(out.versus.map.split(',')[1], 'base64'));
        delete out.versus.map;
        row.versus = out.versus;
      }
      rows[name][mode] = row;
      console.log('WHOLE', name, mode, JSON.stringify(row), at());
    }
    writeFileSync(kept, JSON.stringify({ info, rows }, null, 1));
  });
};
