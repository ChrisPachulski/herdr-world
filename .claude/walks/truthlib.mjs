// The whole visible mirror's truth, for any glass (flat panes or one curved sheet): every pixel of
// the glass seen is given the hall as a true mirror at that pixel shows it, by drawing the world
// from the eye mirrored across that pixel's own tangent plane. The glass's pixels are grouped by
// their plane (normal bearing and offset, in small steps), each group drawn once from its mirrored
// eye (a camera that is the eye's mirror image, drawn the right way round and read back flipped
// left for right) with all behind its plane cut away, and its pixels read back. The glass's own
// reflection alone (uRaw 1) is read from the eye, and the two compared over every glass pixel.
// Runs in the page: wholeTruth() gives { mean, soft, big, pixels, groups, png, strips }.
export function installTruth() {
  const whole = async (opts = {}) => {
    const { THREE } = await import('/storyboard/rig.js');
    const M = await import('/world/mirror.js');
    const w = window.herdrWorld;
    const { renderer, scene, camera } = w;
    const outer = M.mirrorMaterials().outer;
    const gl = renderer.getContext();
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const W = size.x;
    const H = size.y;
    const step = opts.step ?? 0.002;
    const CZ = (await import('/world/bowl.js')).CZ;
    camera.updateMatrixWorld();
    // The id pass: where the glass is the first solid thing seen, its normal toward the eye and its
    // plane's offset, into a float target. What is drawn see-through is left out.
    const glass = [];
    scene.traverse((o) => { if (o.isMesh && o.material === outer && o.visible) glass.push(o); });
    const idMat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vW; varying vec3 vN; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'varying vec3 vW; varying vec3 vN; void main() { vec3 N = normalize(vN); if (dot(N, vW - cameraPosition) > 0.0) N = -N; gl_FragColor = vec4(N.x, N.z, dot(N, vW), -7.0); }',
    });
    const hidden = [];
    scene.traverse((o) => {
      if (!o.visible || !o.material) return;
      if ([].concat(o.material).some((m) => m.transparent)) { hidden.push(o); }
    });
    hidden.forEach((o) => { o.visible = false; });
    const kept = glass.map((o) => o.material);
    glass.forEach((o) => { o.material = idMat; });
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: true });
    const before = renderer.getRenderTarget();
    const clearAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(rt);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(scene, camera);
    const id = new Float32Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, id);
    renderer.setRenderTarget(before);
    renderer.setClearAlpha(clearAlpha);
    glass.forEach((o, i) => { o.material = kept[i]; });
    hidden.forEach((o) => { o.visible = true; });
    rt.dispose();
    // Group the glass's pixels by plane.
    const groups = new Map();
    for (let i = 0; i < W * H; i += 1) {
      if (id[i * 4 + 3] > -6) continue;
      const nx = id[i * 4];
      const nz = id[i * 4 + 1];
      const d = id[i * 4 + 2];
      const a = Math.atan2(nx, nz);
      // The plane's offset from the hall's middle: the same all along the curved face, so a group is
      // one stretch of one surface (the face, a leaf 3 cm behind it, a corner).
      const key = Math.round(a / step) + ':' + Math.round((d - nz * CZ) / 0.01);
      let g = groups.get(key);
      if (!g) { g = { a: 0, d: 0, n: 0, px: [], x0: W, x1: -1, y0: H, y1: -1 }; groups.set(key, g); }
      g.a += a; g.d += d; g.n += 1; g.px.push(i);
      const x = i % W; const y = Math.floor(i / W);
      if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (y < g.y0) g.y0 = y; if (y > g.y1) g.y1 = y;
    }
    // A group of fewer than opts.least pixels is left out and its pixels with it (a tight corner
    // seen close gives every pixel its own plane: thousands of drawings, and the page loses its GL
    // context before they are made). opts.dry: the groups counted by size, nothing drawn.
    const least = opts.least ?? 1;
    let left = 0;
    for (const [key, g] of groups) if (g.n < least) { left += g.n; groups.delete(key); }
    if (opts.dry) {
      const sizes = [1, 10, 100, 1000, 10000].map((n) => [n, [...groups.values()].filter((g) => g.n >= n).length]);
      return { groups: groups.size, left, sizes };
    }
    const truth = new Uint8Array(W * H * 4);
    const mask = new Uint8Array(W * H);
    const at = camera.getWorldPosition(new THREE.Vector3());
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    const planes = renderer.clippingPlanes;
    const ship = (view) => {
      const px = renderer.getPixelRatio() * window.innerHeight;
      if (w.podium.hologram) { const u = w.podium.hologram(px); u?.draw?.(renderer, view); }
      else if (w.podium.reflect) w.podium.reflect(view, px);
    };
    const autoClear = renderer.autoClear;
    let drawn = 0;
    for (const g of groups.values()) {
      const a = g.a / g.n;
      const d = g.d / g.n;
      const N = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const on = N.clone().multiplyScalar(d);
      const flip = (v) => v.clone().sub(N.clone().multiplyScalar(2 * v.dot(N)));
      const twin = camera.clone();
      twin.position.copy(at.clone().sub(N.clone().multiplyScalar(2 * (at.dot(N) - d))));
      twin.up.copy(flip(up));
      twin.lookAt(twin.position.clone().add(flip(ahead)));
      twin.updateMatrixWorld(true);
      renderer.clippingPlanes = [new THREE.Plane(N, -d)];
      renderer.setRenderTarget(null);
      // Only the mirrored box this group covers is drawn and read.
      const fx0 = W - 1 - g.x1; const fx1 = W - 1 - g.x0;
      renderer.setScissorTest(true);
      renderer.setScissor(fx0, g.y0, fx1 - fx0 + 1, g.y1 - g.y0 + 1);
      renderer.autoClear = true;
      renderer.render(scene, twin);
      ship(twin);
      const bw = fx1 - fx0 + 1; const bh = g.y1 - g.y0 + 1;
      const buf = new Uint8Array(bw * bh * 4);
      gl.readPixels(fx0, g.y0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for (const i of g.px) {
        const x = i % W; const y = Math.floor(i / W);
        const j = ((y - g.y0) * bw + (W - 1 - x - fx0)) * 4;
        truth[i * 4] = buf[j]; truth[i * 4 + 1] = buf[j + 1]; truth[i * 4 + 2] = buf[j + 2]; truth[i * 4 + 3] = 255;
        mask[i] = 1;
      }
      drawn += 1;
    }
    renderer.setScissorTest(false);
    renderer.autoClear = autoClear;
    renderer.clippingPlanes = planes;
    // The glass from the eye: its reflection alone, then as seen.
    const read = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    // The reflection alone: what is drawn see-through in front of the glass left out.
    outer.uniforms.uRaw.value = 1;
    hidden.forEach((o) => { o.visible = false; });
    renderer.render(scene, camera);
    hidden.forEach((o) => { o.visible = true; });
    const raw = read();
    outer.uniforms.uRaw.value = 0;
    renderer.render(scene, camera);
    w.podium.render?.();
    const seen = read();
    // The comparison, also after a 2 px blur of both (what is left there is wrong in shape, not a
    // hair-thin line one pixel over), and in thirds across the screen.
    const blur = (src) => {
      const out = new Float32Array(W * H * 3);
      const tmp = new Float32Array(W * H * 3);
      const R = 2;
      for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) for (let c = 0; c < 3; c += 1) {
        let s = 0; let n = 0;
        for (let k = -R; k <= R; k += 1) { const xx = x + k; if (xx < 0 || xx >= W) continue; s += src[(y * W + xx) * 4 + c]; n += 1; }
        tmp[(y * W + x) * 3 + c] = s / n;
      }
      for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) for (let c = 0; c < 3; c += 1) {
        let s = 0; let n = 0;
        for (let k = -R; k <= R; k += 1) { const yy = y + k; if (yy < 0 || yy >= H) continue; s += tmp[(yy * W + x) * 3 + c]; n += 1; }
        out[(y * W + x) * 3 + c] = s / n;
      }
      return out;
    };
    // Blur only within the glass: what lies outside it is taken as the truth's own there.
    const rawIn = new Uint8Array(raw);
    for (let i = 0; i < W * H; i += 1) if (!mask[i]) { rawIn[i * 4] = 0; rawIn[i * 4 + 1] = 0; rawIn[i * 4 + 2] = 0; }
    const ts = blur(truth);
    const rs = blur(rawIn);
    let sum = 0; let ssum = 0; let n = 0; let big = 0;
    const thirds = [[0, 0], [0, 0], [0, 0]];
    for (let i = 0; i < W * H; i += 1) {
      if (!mask[i]) continue;
      const dd = (Math.abs(truth[i * 4] - raw[i * 4]) + Math.abs(truth[i * 4 + 1] - raw[i * 4 + 1]) + Math.abs(truth[i * 4 + 2] - raw[i * 4 + 2])) / 3;
      sum += dd; n += 1; if (dd > 40) big += 1;
      ssum += (Math.abs(ts[i * 3] - rs[i * 3]) + Math.abs(ts[i * 3 + 1] - rs[i * 3 + 1]) + Math.abs(ts[i * 3 + 2] - rs[i * 3 + 2])) / 3;
      const t3 = Math.min(2, Math.floor(((i % W) / W) * 3));
      thirds[t3][0] += dd; thirds[t3][1] += 1;
    }
    let png = null;
    if (opts.png !== false) {
      // The picture: the truth on the glass over the frame dimmed | the glass's reflection alone
      // there | the frame as the owner sees it. Rows flipped from GL's bottom-up.
      const c = document.createElement('canvas'); c.width = W * 3; c.height = H;
      const g2 = c.getContext('2d');
      const img = g2.createImageData(W * 3, H);
      for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
        const i = (H - 1 - y) * W + x;
        for (let p = 0; p < 3; p += 1) {
          const src = p === 0 ? truth : p === 1 ? raw : seen;
          const o = (y * W * 3 + p * W + x) * 4;
          const k = p < 2 && !mask[i] ? 0.35 : 1;
          const s = p === 0 && !mask[i] ? raw : src;
          img.data[o] = s[i * 4] * k; img.data[o + 1] = s[i * 4 + 1] * k; img.data[o + 2] = s[i * 4 + 2] * k; img.data[o + 3] = 255;
        }
      }
      g2.putImageData(img, 0, 0);
      g2.fillStyle = '#FFFFFF'; g2.font = '700 22px sans-serif';
      g2.fillText('TRUE MIRROR', 16, 30); g2.fillText('THIS GLASS, REFLECTION ONLY', W + 16, 30); g2.fillText('AS SEEN', W * 2 + 16, 30);
      png = c.toDataURL('image/png');
    }
    window.__truth = { truth, raw, seen, mask, W, H };
    return { mean: n ? sum / n : null, soft: n ? ssum / n : null, big: n ? big / n : null, pixels: n, groups: drawn, left, thirds: thirds.map(([s, k]) => (k ? s / k : null)), png };
  };
  // A page's first capture is thrown away: taken again at once it comes some thousands of pixels
  // nearer the truth (what the first draws for the first time is not all there yet).
  let taken = false;
  window.wholeTruth = async (opts = {}) => {
    if (!taken && !opts.dry) await whole(opts);
    taken = taken || !opts.dry;
    return whole(opts);
  };
}

// One spot a page: a page that takes several loses its GL context (three then logs "Shader Error
// 0 / 1282" and the means read 60 and up). For each name the page is loaded again, the hall
// waited for and entered, the truth installed, what moves by itself held, and "body(name)" run.
export async function eachSpot({ page, wait, evalIn }, names, body) {
  // The sky outside is set by the wall clock (space.js: the sun goes round the hangar, and the
  // hall's light with it), so two runs an hour apart are two scenes. For space.js alone the clock
  // stands at SKY_AT (seconds) in every page of the run; all else keeps the real time.
  await page.addInitScript((at) => {
    const real = Date.now.bind(Date);
    Date.now = () => (new Error().stack.includes('/world/space.js') ? at * 1000 : real());
  }, Number(process.env.SKY_AT || 1764500000));
  for (const name of names) {
    await page.reload({ waitUntil: 'domcontentloaded' });  // the page's own streams keep "load" waiting for minutes
    await page.waitForFunction(() => window.herdrWorld?.fleet?.plan?.()?.terrace, null, { timeout: 90000 });
    await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.state === 'docked'), null, { timeout: 120000 }).catch(() => console.log('no ship docked'));
    await wait(3000);
    await page.click('#enter-go', { timeout: 5000 }).catch(() => {});  // not asked for again in a page loaded a second time
    await wait(1500);
    await evalIn(installTruth);
    await evalIn(() => {
      const w = window.herdrWorld;
      const canvas = w.renderer.domElement;
      canvas.addEventListener('webglcontextlost', () => console.log('context lost at ' + performance.now().toFixed(0)));
      w.crew.tick = () => {};
      w.podium.tick = () => {};
    });
    await body(name);
  }
}
