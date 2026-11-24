// The Tug's grapple fixture, shot from outside: the arm as built (stowed) and, in a view named
// r*, with the arm's joints turned in the page to the `reach` pose over the fixture. VIEWS is JSON
// [[name, eye, look, fov]], eye and look in the ship's own coordinates.
//   BERTH=tug VIEWS='[...]' PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/g-tug.mjs <outdir>
const SHIP = 'tug';
const VIEWS = JSON.parse(process.env.VIEWS || '[]');
export default async ({ page, wait, shot }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  const made = await page.evaluate(async (id) => {
    const { sorties, renderer } = window.herdrWorld;
    for (const s of sorties.list()) { const f = sorties.craft(s.key); if (f) f.craft.visible = s.id === id; }
    const craft = sorties.craft(sorties.list().find((s) => s.id === id).key).craft;
    const style = document.createElement('style');
    style.textContent = 'body > *:not(#view) { visibility: hidden !important; }';
    document.head.append(style);
    const draw = renderer.render.bind(renderer);
    renderer.render = (scene, cam) => {
      const v = window.shotCam;
      if (v) { craft.updateWorldMatrix(true, false); cam.position.copy(craft.localToWorld(cam.position.clone().set(...v.eye))); cam.lookAt(craft.localToWorld(cam.position.clone().set(...v.look))); cam.fov = v.fov; cam.updateProjectionMatrix(); }
      draw(scene, cam);
    };
    const [G, plan] = await Promise.all([import('/world/ships/tug/grapple.js'), import('/world/ships/tug/plan.js')]);
    const [bx, by, bz] = plan.ARM.base;
    let yaw = null;
    craft.traverse((o) => { if (o.isGroup && !yaw && Math.abs(o.position.x - bx) < 1e-6 && Math.abs(o.position.y - by) < 1e-6 && Math.abs(o.position.z - bz) < 1e-6) yaw = o; });
    const sub = (p, z) => p.children.find((c) => c.isGroup && Math.abs(c.position.z - z) < 1e-6 && c.position.x === 0);
    const shoulder = yaw.children.find((c) => c.isGroup && c.position.y > 0.1);
    const elbow = sub(shoulder, plan.ARM.boom);
    const wrist = sub(elbow, plan.ARM.forearm);
    window.reachPose = () => {
      const p = G.PLACES.reach;
      yaw.rotation.y = p.yaw; shoulder.rotation.x = -p.lift; elbow.rotation.x = p.bend; wrist.rotation.x = p.pitch;
      for (const j of wrist.children) if (j.userData.side) j.rotation.y = j.userData.side * 0.5 * (1 - p.grip);
      for (const j of wrist.children) if (j.isGroup && !j.userData.side && Math.abs(j.position.z - 1.55) < 0.01) j.visible = false;
      craft.traverse((o) => { if (o.isGroup && !o.visible && o.parent === yaw.parent) o.visible = true; });
    };
    return !!wrist;
  }, SHIP).catch((e) => String(e));
  console.log('setup', made);
  let reached = false;
  for (const [n, eye, look, fov] of VIEWS) {
    if (n.startsWith('r') && !reached) { await page.evaluate(() => window.reachPose()); reached = true; }
    await page.evaluate(([e, l, f]) => { window.shotCam = { eye: e, look: l, fov: f }; }, [eye, look, fov]);
    await wait(800);
    await shot(n);
  }
};
