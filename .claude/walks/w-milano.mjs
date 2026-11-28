// The Milano on the merged branch, walked with held keys: boarded the way the world boards it (the
// owner is put in the hatch bay, the belly hatch under the feet), every area of the plan walked in
// turn (the bay, through the hex door into the lounge, the drums, the window aft, Groot's console,
// the round arch into Quill's quarters, the stereo wall), the ladder up to the cockpit, every seat
// sat in, every control worked once (those the owner must reach from a seat by pointing at the
// part), take off, the jump, orbit, home, stand up, and back down the ladders and out through the
// belly hatch. A Milano the bridge does not berth is berthed in this page only, here.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-milano.mjs <out>
import { rep, walkTo, route, until, key, legs, fps, board, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
const lane = process.env.LANE;
const P = await import(path.join(lane, 'world/ships/milano/plan.js'));
const { DECK, COCKPIT, HATCH, LAYOUT, HELM, SEATS, CLIMB, OPEN } = P;

export default async ({ page, wait, shot, point, look, evalIn, where }) => {
  const { leg, sum } = legs(page, 'milano');
  // The window over the view, shut with Esc while it is shown (the shared closePanel looks at
  // offsetParent, which a fixed panel never has), so the keys go to the world and not to its text box.
  const shut = async () => {
    for (let k = 0; k < 3; k += 1) {
      const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && p.getBoundingClientRect().width > 0; });
      if (!open) break;
      await page.keyboard.press('Escape');
      await wait(500);
    }
    await page.evaluate(() => document.activeElement?.blur?.());
  };
  // A Milano to board: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await wait(1500);
  const berthed = await evalIn(() => window.herdrWorld.sorties.list().some((s) => s.id === 'milano' && s.state === 'docked'));
  if (!berthed) {
    await berth(page, 'milano');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'milano' && s.state === 'docked'), null, { timeout: 120000 });
    console.log('berthed a Milano in this page');
  }
  // From a seat the head is turned as the owner would, by dragging the view (the mouse events the
  // world listens to), until the part is well inside the picture.
  const turnTo = async (part) => {
    for (let k = 0; k < 10; k += 1) {
      const need = await evalIn((n) => {
        const { voyage, camera } = window.herdrWorld;
        const o = voyage.scene().getObjectByName(n);
        if (!o) return null;
        o.updateWorldMatrix(true, true);
        const v = o.getWorldPosition(o.position.clone()).project(camera);
        const t = Math.tan((camera.fov * Math.PI) / 360);
        return { x: v.x, y: v.y, behind: v.z > 1, yaw: Math.atan(v.x * t * camera.aspect), pitch: Math.atan(v.y * t) };
      }, part);
      if (!need) return null;
      if (!need.behind && Math.abs(need.x) < 0.6 && Math.abs(need.y) < 0.6) return need;
      const dx = need.behind ? 250 : Math.max(-300, Math.min(300, need.yaw / 0.0022));
      const dy = need.behind ? 0 : Math.max(-300, Math.min(300, -need.pitch / 0.0022));
      await evalIn(([mx, my]) => {
        const canvas = window.herdrWorld.renderer.domElement;
        canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: mx, movementY: my, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      }, [dx, dy]);
      await wait(200);
    }
    return null;
  };
  // The pointer moved onto a control's part, then, where the part's own middle is empty air (a
  // ladder between its rails), over each of the part's meshes in turn, as the owner would feel
  // about for it; gives what is pointed at.
  const reach = async (id, part, seated = false) => {
    if (seated) await turnTo(part);
    else await aim(page, part);
    await wait(250);
    const got = await point(part);
    if (got?.pointing === id) return got.pointing;
    const spots = await evalIn((n) => {
      const { voyage, camera } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      const out = [];
      if (!o) return out;
      const box = document.getElementById('view').getBoundingClientRect();
      o.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const pos = m.geometry.attributes.position;
        const index = m.geometry.index;
        const tris = index ? index.count / 3 : pos.count / 3;
        const stride = Math.max(1, Math.floor(tris / 60));
        m.updateWorldMatrix(true, false);
        for (let t = 0; t < tris; t += stride) {
          const c = m.position.clone().set(0, 0, 0);
          for (let i = 0; i < 3; i += 1) c.add(m.position.clone().fromBufferAttribute(pos, index ? index.getX(t * 3 + i) : t * 3 + i));
          const v = m.localToWorld(c.multiplyScalar(1 / 3)).project(camera);
          if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95) out.push([box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height]);
        }
      });
      return out;
    }, part);
    for (const [x, y] of spots) {
      await page.mouse.move(x, y);
      await wait(120);
      const now = (await where()).pointing;
      if (now === id) return now;
    }
    return (await where()).pointing;
  };
  // A control worked once: the pointer moved onto its part, the control found under it, then worked.
  const control = async (label, id, part, { seated = false } = {}) => {
    const found = await reach(id, part, seated);
    if (found === id) {
      await page.mouse.down();
      await page.mouse.up();
    }
    await wait(700);
    return leg(`${label}: ${id} (pointing ${found ?? 'nothing'})`, { ok: found === id });
  };
  console.log('board', JSON.stringify(await board(page, wait, 'milano')));
  await leg('boarded: in the hatch bay over the belly hatch', { ok: true }, 'bay');
  await wait(900);
  await shot('milano-1-bay');
  await fps(page, 'Milano: hatch bay on boarding');

  // The hatch bay: its switch, the hatch open and shut again, and round its walls.
  await control('hatch switch', 'ways-hatch', 'milano-hatch-switch');
  await until(page, (r) => r.ajar === 1, 8000);
  await aim(page, 'milano-hatch-rim');
  await shot('milano-1b-bay-hatch-open');
  await control('hatch switch again', 'ways-hatch', 'milano-hatch-switch');
  await wait(1500);
  await leg('round the hatch bay', await route(page, [[-0.6, 0, 5.3], [-1.9, 0, 5.5], [-1.25, 0, 5.0]], { label: 'bay', tol: 0.3 }), 'bay');

  // Through the hex door into the lounge, down the side run and the aisle to the window aft.
  await leg('through the hex door into the lounge', await route(page, [[-1.9, 0, 4.9], [-1.9, 0, 4.1], [-1.9, 0, 3.4]], { label: 'hex', tol: 0.3 }), 'lounge');
  await shot('milano-2-lounge-from-hex');
  await control('holo communications', 'deck-holo', 'milano-holo-screen');
  const call = await evalIn(() => {
    const screen = window.herdrWorld.voyage.scene().getObjectByName('milano-holo-screen');
    return !screen.children[0].visible && screen.children[1].visible;
  });
  await leg('holo display changed to the call', { ok: call });
  await leg('down the side run to the bench', await route(page, [[-1.8, 0, 2.2], [-1.8, 0, 0.8]], { label: 'side run', tol: 0.3 }), 'lounge');
  await leg('past the table and the ring frame to the window', await route(page, [[-0.6, 0, 0.2], [0, 0, -0.5], [0, 0, -2.0], [0, 0, -3.2]], { label: 'aisle', tol: 0.3 }), 'lounge');
  await aim(page, 'milano-window');
  await wait(700);
  await shot('milano-3-window');
  await fps(page, 'Milano: lounge, at the window looking aft (largest room)');
  await leg('back past the ring frame to the table', await route(page, [[0, 0, -0.6], [1.9, 0, 0.5], [1.9, 0, 1.4]], { label: 'table', tol: 0.3 }), 'lounge');
  await control('puzzle cube', 'deck-cube', 'milano-cube');
  await leg('forward along the drum side to Groot\'s console', await route(page, [[1.9, 0, 2.6], [1.9, 0, 3.1]], { label: 'groot', tol: 0.3 }), 'lounge');
  await control('Groot', 'deck-groot', 'milano-groot');

  // Through the round arch into Quill's quarters, to the stereo wall.
  await leg('through the round arch into the quarters', await route(page, [[1.5, 0, 4.1], [1.4, 0, 4.9], [1.3, 0, 5.6]], { label: 'arch', tol: 0.3 }), 'quarters');
  await leg('across the quarters to the stereo wall', await route(page, [[1.3, 0, 6.3], [1.3, 0, 6.8]], { label: 'stereo', tol: 0.3 }), 'quarters');
  await aim(page, 'milano-tape-deck');
  await wait(700);
  await shot('milano-4-stereo');
  await control('tape deck play', 'quarters-tape', 'milano-tape-deck');
  await control('tape deck next', 'quarters-next', 'milano-tape-keys');
  await control('troll doll', 'quarters-troll', 'milano-troll');
  await control('tape deck stop', 'quarters-tape', 'milano-tape-deck');
  await leg('back out through the arch', await route(page, [[1.3, 0, 6.2], [1.4, 0, 5.0], [1.5, 0, 4.2], [1.3, 0, 3.6]], { label: 'arch out', tol: 0.3 }), 'lounge');

  // The ladder up the lounge's forward wall to the cockpit.
  await leg('to the foot of the ladder', await route(page, [[0.6, 0, 3.4], [0, 0, 3.75]], { label: 'ladder foot', tol: 0.25 }), 'lounge');
  await aim(page, 'milano-ladder');
  await control('ladder up to the cockpit', 'ways-up', 'milano-ladder');
  const up = await until(page, (r) => r.zone === 'cockpit' && !r.going, 20000);
  await leg('climbed to the cockpit', { ok: up.zone === 'cockpit' }, 'cockpit');

  // The cockpit: down the aisle past the rear stations and the raised seat to the front.
  await leg('aft end of the cockpit to the rear stations', await route(page, [[0, 0, 5.4], [0, 0, 6.1]], { label: 'rear', tol: 0.3 }), 'cockpit');
  await control('rear station, port', 'cockpit-rear-port', 'milano-rear-port');
  await key(page, 'Escape'); await wait(800);
  await control('rear station, starboard', 'cockpit-rear-starboard', 'milano-rear-starboard');
  await key(page, 'Escape'); await wait(800);
  await leg('on to the centre seat', await route(page, [[0, 0, 6.5]], { label: 'centre', tol: 0.3 }), 'cockpit');
  await control('centre seat', 'cockpit-centre', 'milano-centre-seat');
  await key(page, 'Escape'); await wait(800);
  await leg('forward between the front seats', await route(page, [[0.72, 0, 6.6], [0.72, 0, 7.9], [0.2, 0, 8.0], [0, 0, 8.05]], { label: 'front', tol: 0.3 }), 'cockpit');
  await shot('milano-5-cockpit-aisle');
  await control('co-pilot seat', 'cockpit-copilot', 'milano-copilot-seat');
  await wait(1800);
  // The comms console stands before the co-pilot; from the pilot's eye the throttle housing hides it,
  // so it is worked from this seat, the head turned as the owner would.
  await control('comms from the co-pilot seat', 'cockpit-reply', 'milano-comms', { seated: true });
  await shut();
  await key(page, 'Escape'); await wait(800);
  await control('pilot seat', 'cockpit-seat', 'milano-pilot-seat');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await shut();
  await wait(900);
  await shot('milano-6-helm-seated');
  await fps(page, 'Milano: seated at the helm');
  await evalIn(() => {
    const { renderer } = window.herdrWorld;
    const render = renderer.render;
    const frames = [];
    let sampler;
    let last;
    let calls = 0;
    let triangles = 0;
    let passes = 0;
    renderer.render = function (...args) {
      render.apply(this, args);
      calls += renderer.info.render.calls;
      triangles += renderer.info.render.triangles;
      passes += 1;
    };
    const sample = (now) => {
      if (last !== undefined && passes) frames.push({ ms: now - last, calls, triangles, passes });
      last = now;
      calls = triangles = passes = 0;
      sampler = requestAnimationFrame(sample);
    };
    sampler = requestAnimationFrame(sample);
    window.finishMilanoHelmSample = () => {
      cancelAnimationFrame(sampler);
      renderer.render = render;
      delete window.finishMilanoHelmSample;
      return frames;
    };
  });
  // Every control within the owner's reach from the seat, pointed at as the owner would.
  let helmFrames;
  try {
    for (const [id, part] of [['cockpit-sessions', 'milano-sessions-screen'], ['cockpit-alarm', 'milano-alarm'], ['cockpit-switches', 'milano-switch-bank'], ['cockpit-scanner', 'milano-scope'], ['cockpit-launch', 'milano-throttle'], ['cockpit-home', 'milano-nav']]) {
      if (id === 'cockpit-launch' || id === 'cockpit-home') {
        const found = await reach(id, part, true);
        await leg(`seat: point at ${id} (pointing ${found ?? 'nothing'})`, { ok: found === id });
        continue;
      }
      await control(id, id, part, { seated: true });
      await shut();
    }
  } finally {
    helmFrames = await evalIn(() => window.finishMilanoHelmSample());
  }
  const output = path.resolve(process.argv[4]);
  const sorted = helmFrames.map(({ ms }) => ms).sort((a, b) => a - b);
  if (sorted.length) {
    const mean = (key) => helmFrames.reduce((total, frame) => total + frame[key], 0) / helmFrames.length;
    console.log('FPS Milano: working the helm', JSON.stringify({
      fps: 1000 / mean('ms'), p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1], maxMs: sorted.at(-1),
      calls: mean('calls'), triangles: mean('triangles'), passes: mean('passes'),
    }));
  }
  await writeFile(path.join(output, 'milano-helm-frames.json'), JSON.stringify(helmFrames));
  await evalIn(() => {
    const { renderer, sorties } = window.herdrWorld;
    const { key } = sorties.list().find(({ id }) => id === 'milano');
    const { body, blades } = sorties.craft(key).craft.userData.parts;
    const gear = body.children.find((child) => child.userData.gear);
    const stream = renderer.domElement.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    const telemetry = [];
    let last = -Infinity;
    recorder.addEventListener('dataavailable', (event) => chunks.push(event.data));
    recorder.start();
    const sample = (now) => {
      if (recorder.state !== 'recording') return;
      if (now - last >= 120) {
        const { state, t } = sorties.track(key);
        const { k, s, level } = body.userData.milano;
        telemetry.push({ state, t, pose: k, swivel: s, burn: level, gear: gear.scale.x, feather: blades[0].rotation.y });
        last = now;
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    window.finishMilanoDeparture = () => new Promise((resolve) => {
      recorder.addEventListener('stop', () => {
        stream.getTracks().forEach((track) => track.stop());
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve({ telemetry, video: reader.result.split(',')[1] }), { once: true });
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      }, { once: true });
      recorder.stop();
    });
  });
  await control('launch from the helm', 'cockpit-launch', 'milano-throttle', { seated: true });
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const departure = await evalIn(() => window.finishMilanoDeparture());
  await writeFile(path.join(output, 'milano-departure.webm'), Buffer.from(departure.video, 'base64'));
  await writeFile(path.join(output, 'milano-departure.json'), JSON.stringify(departure.telemetry, null, 2));
  await leg('departure shows the gear folding and the nozzles swivelling under burn', {
    ok: departure.telemetry.some(({ state, gear, swivel, burn }) => state === 'lifting' && gear < 0.75 && swivel > 0.4 && burn > 0.4)
      && departure.telemetry.some(({ state, pose, gear }) => state === 'charging' && pose > 1.1 && gear < 0.04),
  });
  await leg('the fan opens in outbound flight before jump charging', {
    ok: departure.telemetry.some(({ state, pose }) => state === 'outbound' && pose > OPEN - 0.02),
  });
  await wait(1400);
  await shot('milano-7-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with T, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await shut();
  await shot('milano-8-orbit-canopy');
  await control('return from orbit', 'cockpit-home', 'milano-nav', { seated: true });
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav computer, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await shut();
  await key(page, 'Escape');
  await wait(800);
  const stood = await rep(page);
  await leg('stood up', { ok: !stood.sitting });

  // Back down: the floor hatch, the lounge, the hex door, and out down the belly ladder.
  await leg('to the floor hatch', await route(page, [[0.2, 0, 8.0], [0.72, 0, 7.9], [0.72, 0, 6.6], [0, 0, 5.4], [0, 0, 4.95]], { label: 'hatch', tol: 0.25 }), 'cockpit');
  await control('ladder down to the lounge', 'ways-down', 'milano-floor-hatch');
  const down = await until(page, (r) => r.zone === 'lounge' && !r.going, 20000);
  await leg('climbed down to the lounge', { ok: down.zone === 'lounge' }, 'lounge');
  await leg('across the lounge to the hex door', await route(page, [[-0.8, 0, 3.8], [-1.9, 0, 3.8], [-1.9, 0, 5.0], [-1.9, 0, 5.3]], { label: 'to hex', tol: 0.3 }), 'bay');
  await leg('to the hatch', await route(page, [[-1.25, 0, 5.2]], { label: 'to hatch', tol: 0.3 }), 'bay');
  if ((await rep(page)).ajar < 1) await control('open the hatch before descent', 'ways-hatch', 'milano-hatch-switch');
  const ready = await until(page, (r) => r.ajar === 1, 8000);
  await leg('hatch and ladder open before descent', { ok: ready.ajar === 1 });
  await control('belly ladder down and out', 'ways-leave', 'milano-hatch-rim');
  const out = await until(page, (r) => !r.going && r.feet?.[1] < 1, 30000);
  await leg('down the ladder rungs', { ok: !out.timedOut }, 'tube');
  await leg('out from under the nose to the porch', await route(page, [[-1.25, 0, 7.4], [-1.25, 0, 9.0], [-1.25, 0, 10.25]], { label: 'porch', tol: 0.3 }), 'porch');
  await look([HATCH.at[0], 1.55, HATCH.at[1]]);
  await wait(900);
  await shot('milano-9-porch-under-the-nose');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['tube', 'bay', 'lounge', 'quarters', 'cockpit']);
};
