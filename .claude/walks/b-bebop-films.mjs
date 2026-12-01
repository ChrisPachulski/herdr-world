// The Bebop's films, held at chosen moments from the helm (copy beside run.mjs in the rig): the clock the page draws by is slowed
// (and stopped for each shot) through requestAnimationFrame. STEP=0 flies once at the real pace.
import { board, closePanel, until, rep } from './common.mjs';

const STEP = process.env.STEP !== '0';

export default async ({ page, wait, shot, press, evalIn }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'bebop' && s.state === 'docked'), null, { timeout: 120000 });
  const ids = await evalIn(async () => {
    const spec = (await import('/world/ships/bebop.js')).default;
    const gate = await import('/world/ships/bebop/gate.js');
    const c = spec.interior.controls;
    const f = spec.interior.flight;
    const orig = f.arrivalBurn;
    window.__arr = { calls: 0, seen: [] };
    f.arrivalBurn = (parts, p) => {
      const a = window.__arr;
      a.calls += 1;
      let o = parts.nozzles;
      while (o?.parent) o = o.parent;
      a.inVoyage = o === window.herdrWorld.voyage.scene?.();
      a.rootIsScene = !!o?.isScene;
      a.rootChildren = o?.children?.length;
      a.root = o?.name || o?.type;
      window.__arrParts = parts;
      orig(parts, p);
      if (a.calls % 10 === 1) a.seen.push([+p.toFixed(3), +parts.nozzles.beamMaterial.uniforms.intensity.value.toFixed(3), parts.nozzles.material.color.getHexString()]);
    };
    const raf = window.requestAnimationFrame.bind(window);
    let real = null;
    let shown = null;
    window.__rate = 1;
    window.requestAnimationFrame = (draw) => raf((stamp) => {
      if (real === null) [real, shown] = [stamp, stamp];
      shown += (stamp - real) * window.__rate;
      real = stamp;
      draw(shown);
    });
    return { depart: c.find((x) => x.act === 'depart')?.id, home: c.find((x) => x.act === 'home')?.id, out: gate.SECONDS.out, back: gate.SECONDS.home };
  });
  console.log('controls', JSON.stringify(ids));
  await board(page, wait, 'bebop');
  await page.addStyleTag({ content: '#cockpit, #orbit, #control-tip { visibility: hidden !important; }' });
  await page.keyboard.press('KeyN');
  const sat = await until(page, (r) => !!r.sitting && !r.going, 30000);
  await wait(1800);
  await closePanel(page);
  await wait(500);
  console.log('helm', JSON.stringify({ sitting: sat.sitting, zone: sat.zone }));
  const clock = Date.now();
  const phases = [];
  const phaseIs = async (want, timeout = 180000) => {
    await page.waitForFunction((p) => window.herdrWorld.voyage.drive().phase === p, want, { timeout, polling: 20 });
    phases.push(want);
    console.log(`phase ${want} at ${((Date.now() - clock) / 1000).toFixed(1)} s`);
  };
  const rate = (r) => evalIn((k) => { window.__rate = k; }, r);
  const leg = async (tag, targets) => {
    await rate(0.2);
    for (const [name, p] of targets) {
      await page.waitForFunction((q) => { const d = window.herdrWorld.voyage.drive(); return d.phase !== 'jump' || (d.jump ?? 0) >= q; }, p, { timeout: 120000, polling: 'raf' });
      await rate(0);
      const at = await evalIn(() => window.herdrWorld.voyage.drive().jump);
      await wait(500);
      await shot(`${tag}-${name}`);
      console.log('shot', tag, name, 'p', at);
      await rate(0.2);
    }
    await rate(1);
  };
  await shot('0-docked');
  if (!(await press(ids.depart))) throw new Error('depart did not work');
  await phaseIs('lift', 60000);
  await phaseIs('jump');
  if (STEP) {
    const s = ids.out;
    await leg('out', [['t08.45-burst', 8.45 / s], ['t10', 10 / s], ['t12', 12 / s], ['last', 0.997]]);
  }
  await phaseIs('drop', 60000);
  if (STEP) {
    await rate(0.1);
    await wait(300);
    await shot('out-drop');
    console.log('arrival mid-drop', JSON.stringify(await evalIn(() => window.__arr)));
    console.log('nozzles as drawn mid-drop', JSON.stringify(await evalIn(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { const n = window.__arrParts.nozzles; done({ beam: n.beamMaterial.uniforms.intensity.value, colour: n.material.color.getHexString(), craftIsShip: window.__arrParts === window.herdrWorld.voyage.ship?.()?.craft?.userData?.parts }); }))))));
    await rate(1);
  }
  await phaseIs('orbit');
  console.log('arrival at orbit', JSON.stringify(await evalIn(() => window.__arr)));
  await wait(400);
  console.log('nozzles as drawn in orbit', JSON.stringify(await evalIn(() => { const n = window.__arrParts.nozzles; return { beam: n.beamMaterial.uniforms.intensity.value, colour: n.material.color.getHexString() }; })));
  await wait(2500);
  await closePanel(page);
  await shot('out-orbit');
  if (!(await press(ids.home))) throw new Error('home did not work');
  await phaseIs('lift', 60000);
  await phaseIs('jump');
  if (STEP) {
    const s = ids.back;
    await leg('home', [['t00.5', 0.5 / s], ['t01.5', 1.5 / s], ['t06-lane', 6 / s], ['t08.45-exit', 8.45 / s], ['t10', 10 / s], ['t11', 11 / s], ['observe-p0.82', 0.82], ['observe-p0.90', 0.9], ['observe-p0.99', 0.99]]);
  }
  await phaseIs('docked', 240000);
  await wait(2500);
  await closePanel(page);
  await shot('home-docked');
  console.log('phases', phases.join(' '));
  console.log('final', JSON.stringify(await rep(page)));
  console.log('SHOTS DONE');
};
