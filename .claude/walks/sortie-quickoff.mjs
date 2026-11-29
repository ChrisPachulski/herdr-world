// A take-off of the Falcon as soon as the page has loaded (the falcon-plan brief): the page opens
// with the owner at its helm (?drop=falcon:helm) and T is pressed the moment the seat is taken,
// so the take-off races the laying of the ships' ways on the worker (routes.js). Every frame from
// then until it is out of the hangar is read in the page: what it is doing, its own flight clock,
// whether its way is laid, and where its hull is. Pictures are taken from the lift on, for reading
// by eye; none while it winds up, so no picture holds the page then.
//
//   PORT=<port> UNCAP=1 node run.mjs "drop=falcon:helm" sortie-quickoff.mjs <outdir>
//
// It prints QUICKOFF PASSED when the ship left without waiting (its wind-up, by its own clock, no
// longer than sorties.js gives it), got away, and at no frame came within the air it keeps of
// anything in the hall (flightkit.mjs struck, the check the sortie paths tests make, here on the
// real fleet's hangar); QUICKOFF FAILED otherwise, with what failed.
import { rep, until, key, closePanel } from './common.mjs';

const SHIP = process.env.SHIP ?? 'falcon';
const WIND = 4;                                     // seconds a ship spools up on its berth (sorties.js)
const LATE = 0.25;                                  // seconds over that its wind-up may run: a few frames

export default async ({ page, wait, shot }) => {
  // The reader, from the first moment: one entry a frame for the ship.
  await page.evaluate((id) => {
    const world = window.herdrWorld;
    const frames = [];
    window.quickoff = { frames, done: false, pieces: [], pressed: null, listed: null, laid: null };
    let pieces = -1;
    let since = Infinity;
    let state = null;
    let last = performance.now();
    const read = async () => {
      const now = performance.now();
      const entry = world.sorties.list().find((item) => item.id === id);
      const track = entry ? world.sorties.track(entry.key) : null;
      if (track) {
        window.quickoff.listed ??= now;
        if (track.path) window.quickoff.laid ??= now;
        const berth = world.fleet.berths().find((item) => item.id === id);
        if (window.quickoff.pressed !== null && berth && track.state !== 'docked' && track.state !== 'away') {
          // Its hull's parts as they are posed, found again when what it is doing changes and
          // five times a second (flightkit.mjs flyLayout).
          since += (now - last) / 1000;
          if (window.quickoff.hullPieces && (track.state !== state || since > 0.2)) {
            window.quickoff.pieces.push(window.quickoff.hullPieces(berth.craft).map(({ turn, box }) => [turn.toArray(), box.min.toArray(), box.max.toArray()]));
            pieces = window.quickoff.pieces.length - 1;
            since = 0;
          }
          state = track.state;
          berth.craft.updateMatrixWorld(true);
          frames.push({ now, state: track.state, t: track.t, laid: !!track.path, at: track.at.toArray(), matrix: berth.craft.matrixWorld.toArray(), pieces });
        }
        if (window.quickoff.pressed !== null && (track.state === 'away' || now - window.quickoff.pressed > 90000)) window.quickoff.done = true;
      }
      last = now;
      if (!window.quickoff.done) requestAnimationFrame(read);
    };
    import('/world/hullbox.js').then((module) => { window.quickoff.hullPieces = module.hullPieces; });
    requestAnimationFrame(read);
  }, SHIP);
  const sat = await until(page, (r) => !!r.sitting && !r.going, 150000);
  if (!sat.sitting) throw new Error('never sat at the helm');
  await closePanel(page);
  await page.evaluate(() => { window.quickoff.pressed = performance.now(); });
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  // Pictures once it has lifted: until then nothing holds the page.
  await page.waitForFunction(() => window.quickoff.done || ['lifting', 'outbound'].includes(window.quickoff.frames.at(-1)?.state), null, { timeout: 60000, polling: 50 });
  for (let k = 1; k <= 36; k += 1) {
    if (await page.evaluate(() => window.quickoff.done)) break;
    const now = await page.evaluate(() => window.quickoff.frames.at(-1));
    // Out past the mouth there is nothing more of the hall to see.
    if (now && now.at[2] < -260) break;
    await shot(`quickoff-${String(k).padStart(2, '0')}-${now?.state ?? 'none'}`);
    await wait(350);
  }
  await page.waitForFunction(() => window.quickoff.done, null, { timeout: 120000, polling: 100 });

  // Read the frames in the page, with the tests' own check of a hull against the hall.
  const read = await page.evaluate(async (id) => {
    const K = await import('/world/flightkit.mjs');
    const { THREE } = K;
    const world = window.herdrWorld;
    const { frames, pieces, pressed, listed, laid } = window.quickoff;
    const berth = world.fleet.berths().find((item) => item.id === id);
    const plan = world.fleet.plan();
    const field = K.fieldOf(K.clutterOf(plan, { own: berth.berth }));
    const held = { updateMatrixWorld() {}, matrixWorld: new THREE.Matrix4() };
    const struck = [];
    let unchecked = 0;
    for (const frame of frames) {
      if (frame.pieces < 0) {
        unchecked += 1;
        continue;
      }
      held.matrixWorld.fromArray(frame.matrix);
      const solids = pieces[frame.pieces].map(([turn, min, max]) => K.solidOfHull(held, new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), new THREE.Quaternion(...turn)));
      const hits = K.struck({ state: frame.state, berth: berth.berth, solids, field, plan, at: new THREE.Vector3(...frame.at), apart: [] });
      for (const hit of hits) struck.push(`${frame.state} t ${frame.t.toFixed(2)}: ${hit}`);
    }
    const states = [];
    for (const frame of frames) if (states.at(-1)?.[0] !== frame.state) states.push([frame.state, +((frame.now - pressed) / 1000).toFixed(2)]);
    const winding = frames.filter((frame) => frame.state === 'winding');
    return {
      frames: frames.length,
      unchecked,
      listedAt: +(listed / 1000).toFixed(2),
      pressedAt: +(pressed / 1000).toFixed(2),
      wayLaidAt: laid === null ? null : +(laid / 1000).toFixed(2),
      laidAfterPress: laid === null ? null : +((laid - pressed) / 1000).toFixed(2),
      woundFor: winding.length ? +Math.max(...winding.map((frame) => frame.t)).toFixed(3) : null,
      states,
      away: world.sorties.list().find((item) => item.id === id)?.state === 'away',
      struck: struck.length,
      first: struck.slice(0, 12),
    };
  }, SHIP);
  console.log('QUICKOFF READ', JSON.stringify(read));
  const bad = [];
  if (read.woundFor === null) bad.push('no frame of the wind-up was read');
  else if (read.woundFor > WIND + LATE) bad.push(`it wound up for ${read.woundFor} s, waiting for its way`);
  if (!read.away) bad.push('it never got away');
  if (read.struck) bad.push(`${read.struck} frames within its air of something: ${read.first.join(' | ')}`);
  if (read.unchecked > 5) bad.push(`${read.unchecked} frames could not be checked`);
  console.log(bad.length ? `QUICKOFF FAILED: ${bad.join('; ')}` : 'QUICKOFF PASSED');
  if (bad.length) throw new Error(`quickoff: ${bad.join('; ')}`);
  await until(page, (r) => r.phase === 'orbit', 150000);
  console.log('orbit', (await rep(page)).phase);
};
