// The sky outside the hangar's glass, checked where the page draws it: that every shader three made
// compiled, that three's sky box is drawn to the screen without a GL error and is seen (the sky made
// 300 times as bright lights the picture), and that no frame shows the clear colour in its place:
// on foot running and turning through the plaza, again with the shadows drawn every frame, and
// through a take-off watched from outside to past the mouth. Three's shadow pass leaves the clear
// colour white, so a sky box that does not draw shows as a white sky in every frame that drew the
// shadows: a flash on foot, the whole of a take-off (warp.js patchChunks, shaderchunks.test.mjs).
//
//   PORT=<port> UNCAP=1 node run.mjs "at=6,-69&look=0,14,-400" m-sky.mjs <outdir>
//
// It prints SKY PASSED, or FAILED: with what failed. A frame counts as white when more than WHITE
// of it is near white; with the sky drawn the most measured was 0.02.
import { until, key, closePanel } from './common.mjs';

const SHIP = process.env.SHIP ?? 'falcon';
const WHITE = 0.08;

export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((ship) => ship.state === 'docked'), null, { timeout: 150000 });
  await page.evaluate((limit) => {
    const { renderer } = window.herdrWorld;
    const gl = renderer.getContext();
    const sky = window.skyCheck = { box: null, shadows: 0 };
    // The share of the picture on the canvas that is near white.
    const bright = () => {
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const px = new Uint8Array(w * h * 4);
      renderer.setRenderTarget(null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i] >= 225 && px[i + 1] >= 225 && px[i + 2] >= 225) n += 1;
      return n / (w * h);
    };
    // The shadow pass, counted when it draws.
    const shadow = renderer.shadowMap.render;
    renderer.shadowMap.render = function (...args) {
      if (renderer.shadowMap.enabled && (renderer.shadowMap.autoUpdate || renderer.shadowMap.needsUpdate) && args[0].length > 0) sky.shadows += 1;
      return shadow.apply(this, args);
    };
    // Three's sky box as it is drawn to the screen: the GL error its draw leaves, if any.
    const draw = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const box = sky.box && material?.uniforms?.backgroundIntensity !== undefined && geometry?.type === 'BoxGeometry' && !renderer.getRenderTarget();
      if (!box) return draw.call(this, camera, scene, geometry, material, object, group);
      while (gl.getError() !== gl.NO_ERROR) { /* what came before is not the box's */ }
      draw.call(this, camera, scene, geometry, material, object, group);
      sky.box.push(gl.getError());
      return undefined;
    };
    // One frame: the box's draws to the screen, and the share of the picture near white.
    sky.read = () => new Promise((done) => {
      sky.box = [];
      requestAnimationFrame(() => {
        const box = sky.box;
        sky.box = null;
        done({ box, bright: +bright().toFixed(3) });
      });
    });
    // Frames counted until the function it gives is called: how many, how many drew the shadows
    // again, how many were white, and the most of any that was near white.
    sky.count = () => {
      const out = { frames: 0, shadowFrames: 0, white: 0, most: 0 };
      let going = true;
      let before = sky.shadows;
      const step = () => {
        if (!going) return;
        const share = bright();
        out.frames += 1;
        if (sky.shadows > before) out.shadowFrames += 1;
        before = sky.shadows;
        if (share > limit) out.white += 1;
        out.most = Math.max(out.most, +share.toFixed(3));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      return () => {
        going = false;
        return out;
      };
    };
    sky.unrunnable = () => renderer.info.programs.filter((program) => program.diagnostics?.runnable === false).map((program) => program.name + ': ' + (program.diagnostics.vertexShader.log || program.diagnostics.fragmentShader.log || program.diagnostics.programLog).split('\n')[0]);
  }, WHITE);
  const bad = [];
  const counted = async (ms, during = null) => {
    await page.evaluate(() => { window.skyCheck.stop = window.skyCheck.count(); });
    if (during) await during();
    else await wait(ms);
    return page.evaluate(() => window.skyCheck.stop());
  };
  // Running through the plaza, turning all the while, the head a little up.
  const run = async (ms) => {
    for (const code of ['ShiftLeft', 'KeyW', 'KeyE']) await page.keyboard.down(code);
    await wait(ms);
    for (const code of ['KeyE', 'KeyW', 'ShiftLeft']) await page.keyboard.up(code);
  };
  const stand = (look) => page.evaluate(async (at) => {
    const { THREE } = await import('/storyboard/rig.js');
    window.herdrWorld.walker.go(new THREE.Vector3(6, 0, -69), new THREE.Vector3(...at), 0);
  }, look);

  // On foot in the plaza, looking up through the dome, the glass hull out of view.
  await stand([-294, 260, -69]);
  await wait(700);
  const plain = await page.evaluate(() => window.skyCheck.read());
  await shot('sky-foot');
  if (plain.box.length !== 1) bad.push('the sky box was drawn to the screen ' + plain.box.length + ' times in a frame, not once');
  if (plain.box.some((error) => error !== 0)) bad.push('drawing the sky box left GL error ' + plain.box.join(', '));
  await page.evaluate(() => { window.herdrWorld.scene.backgroundIntensity = 300; });
  await wait(300);
  const lit = await page.evaluate(() => window.skyCheck.read());
  await shot('sky-foot-x300');
  await page.evaluate(() => { window.herdrWorld.scene.backgroundIntensity = 1; });
  if (lit.bright < 0.3) bad.push('the sky made 300 times as bright lit ' + lit.bright + ' of the picture: the sky box is not seen');

  // Running and turning: as the page runs, then with the shadows drawn again every frame.
  await stand([-294, 110, -69]);
  await wait(700);
  const moving = await counted(0, () => run(5000));
  await shot('sky-foot-ran');
  if (moving.frames < 30) bad.push('only ' + moving.frames + ' frames were read running on foot');
  if (moving.white) bad.push(moving.white + ' of ' + moving.frames + ' frames running on foot were white (' + moving.shadowFrames + ' drew the shadows)');
  await page.evaluate(() => { window.skyCheck.every = setInterval(() => { window.herdrWorld.renderer.shadowMap.needsUpdate = true; }, 1); });
  await wait(200);
  const shadowed = await counted(0, async () => {
    await run(1500);
    await shot('sky-foot-running-shadows');
    await run(1500);
  });
  await page.evaluate(() => clearInterval(window.skyCheck.every));
  if (shadowed.frames < 30) bad.push('only ' + shadowed.frames + ' frames were read running with the shadows drawn every frame');
  if (shadowed.white) bad.push(shadowed.white + ' of ' + shadowed.frames + ' frames running on foot were white with the shadows drawn every frame');

  // The ship flown is SHIP when it is on a berth. The fleet's pairings are live, so the ship this walk
  // names when none is given is not always berthed: it then gives way to the first ship that is (the
  // police box aside: it has no helm). A ship asked for by name does not give way.
  let ship = SHIP;
  let docked = [];
  for (let k = 0; k < 50; k += 1) {
    docked = await page.evaluate(() => window.herdrWorld.sorties.list().filter((entry) => entry.state === 'docked').map((entry) => entry.id));
    if (docked.includes(SHIP)) break;
    await wait(200);
  }
  if (!docked.includes(SHIP)) {
    if (process.env.SHIP) throw new Error(SHIP + ' is not on a berth; on berths: ' + (docked.join(' ') || 'none'));
    ship = docked.find((id) => id !== 'tardis');
    if (!ship) throw new Error('no ship on a berth to fly');
  }
  console.log('ship ' + ship + (ship === SHIP ? '' : ' (' + SHIP + ' is not on a berth)'));

  // The helm, then the take-off watched from outside.
  for (let k = 0; k < 50; k += 1) {
    if (await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'helm'), ship)) break;
    await wait(200);
  }
  const sat = await until(page, (r) => !!r.sitting && !r.going, 150000);
  if (!sat.sitting) throw new Error('never sat at the helm');
  await closePanel(page);
  await wait(1000);
  await shot('sky-helm');
  await key(page, 'KeyT');
  await until(page, (r) => r.phase === 'lift', 20000);
  const flight = () => page.evaluate((id) => {
    const world = window.herdrWorld;
    const entry = world.sorties.list().find((item) => item.id === id);
    const track = entry ? world.sorties.track(entry.key) : null;
    return track ? { state: track.state, z: +track.at.z.toFixed(1) } : null;
  }, ship);
  await page.waitForFunction((id) => {
    const world = window.herdrWorld;
    const entry = world.sorties.list().find((item) => item.id === id);
    return ['lifting', 'outbound', 'away'].includes(entry && world.sorties.track(entry.key)?.state);
  }, ship, { timeout: 60000, polling: 50 });
  const flown = await counted(0, async () => {
    for (let k = 1; k <= 30; k += 1) {
      const now = await flight();
      if (!now || now.state === 'away' || now.z < -260) break;
      await shot('sky-flight-' + String(k).padStart(2, '0') + '-' + now.state);
      await wait(300);
    }
  });
  if (flown.frames < 100) bad.push('only ' + flown.frames + ' frames of the take-off were read');
  if (flown.white) bad.push(flown.white + ' of ' + flown.frames + ' frames of the take-off were white');
  const unrunnable = await page.evaluate(() => window.skyCheck.unrunnable());
  if (unrunnable.length) bad.push(unrunnable.length + ' shaders did not compile: ' + unrunnable.slice(0, 4).join(' | '));
  console.log('SKY READ ' + JSON.stringify({ plain, lit, moving, shadowed, flown, unrunnable: unrunnable.length }));
  console.log(bad.length ? 'FAILED: ' + bad.join('; ') : 'SKY PASSED');
  if (bad.length) throw new Error('sky: ' + bad.join('; '));
};
