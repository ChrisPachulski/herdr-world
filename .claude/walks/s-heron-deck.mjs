// Pictures of the Heron's mid deck, equipment bay and ladder (world/ships/heron/deck.js), each from
// the camera place of its reference frames on the board (refs/heron/board.md): the HLS crew deck from
// above (31), the padded hatch and quilted wall (22), the bolted round hatch (12, 21), the LM's
// equipment walls from the back of the cabin (26) and the rungs on two rails (24); and the views the
// owner gets walking the decks. The owner is dropped into each area and the camera is held at each
// view, in the room's coordinates, by wrapping the page's render in this page only.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" s-heron-deck.mjs <outdir>
//
// ONLY=<name,name,...> takes only those pictures. WORK=1 then works the mid deck's docking hatch
// and its finds from where the owner stands, each pointed at first (the pointing must name the
// control), and takes each part way through its move.
import path from 'node:path';
import { until, closePanel, fps } from './common.mjs';

const plan = await import(path.join(process.env.LANE, 'world/ships/heron/plan.js'));
const { DECKS, LAYOUT, HALF } = plan;
const [B, M, F] = [DECKS.bay, DECKS.mid, DECKS.flight];

// Each view: the area to drop into, the eye, what it looks at, the lens, and `up` for a view
// straight down.
const VIEWS = [
  { name: 'mid-31-above', area: 'mid', eye: [0.55, M + 2.42, 0.1], look: [0.55, M, 0.1001], fov: 108, up: [0, 0, 1] },
  { name: 'mid-22-dock', area: 'mid', eye: [-0.2, M + 1.62, -0.55], look: [HALF.mid, M + 1.25, 0.2], fov: 68 },
  { name: 'mid-bench', area: 'mid', eye: [1.25, M + 1.6, -0.6], look: [0.1, M + 1.0, HALF.mid], fov: 68 },
  { name: 'mid-galley', area: 'mid', eye: [1.1, M + 1.62, 0.9], look: [-0.3, M + 1.0, -HALF.mid], fov: 68 },
  { name: 'mid-port', area: 'mid', eye: [0.45, M + 1.62, 1.0], look: [0.75, M + 1.4, 3.0], fov: 60 },
  { name: 'mid-24-well', area: 'mid', eye: [0.0, M + 1.65, 0.6], look: [LAYOUT.ladder.x, M + 0.3, -1.6], fov: 68 },
  { name: 'bay-26-forward', area: 'bay', eye: [0.3, B + 1.65, -1.2], look: [0.0, B + 1.0, HALF.bay], fov: 75 },
  { name: 'bay-racks', area: 'bay', eye: [0.6, B + 1.6, 1.0], look: [-0.8, B + 1.0, -HALF.bay], fov: 68 },
  { name: 'bay-bunks', area: 'bay', eye: [-0.8, B + 1.6, -0.6], look: [HALF.bay, B + 0.9, 0.9], fov: 68 },
  { name: 'bay-recess', area: 'bay', eye: [0.9, B + 1.6, -0.2], look: [-HALF.bay, B + 1.1, 0.4], fov: 68 },
  { name: 'bay-tools', area: 'bay', eye: [0.6, B + 1.6, -0.6], look: [1.89, B + 1.35, -1.89], fov: 60 },
  { name: 'bay-cover', area: 'bay', eye: [0.4, B + 1.7, 1.0], look: [LAYOUT.engineCover.at[0], B, LAYOUT.engineCover.at[1]], fov: 62 },
  { name: 'flight-head', area: 'flight', eye: [-0.4, F + 1.7, 0.4], look: [LAYOUT.ladder.x, F + 0.4, -1.4], fov: 68 },
];

// The mid deck's controls worked from the owner's own eye: where to stand, the point looked at,
// the part pointed at, and how long into its move the picture is taken.
const WORK = [
  { id: 'docking-hatch', part: 'hn-deck-dock', stand: [1.15, M, -0.2], at: [HALF.mid, LAYOUT.docking.y, 0], ms: 1300 },
  { id: 'flight-log', part: 'hn-deck-log', stand: [0.55, M, 0.75], at: [0.8, M + 0.45, 1.66], ms: 1500 },
  { id: 'thermos', part: 'hn-deck-thermos', stand: [0.15, M, -0.75], at: [-0.12, M + 1.0, -1.63], ms: 800 },
  { id: 'stowage-net', part: 'hn-deck-net', stand: [0.85, M, 0.85], at: [1.66, M + 1.2, 1.66], ms: 250 },
];

// Hold the camera at a view from now on, put in place before every picture taken with it.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    camera.position.set(...p.eye);
    camera.up.set(...(p.up ?? [0, 1, 0]));
    camera.lookAt(...p.look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  };
  // The windows' pass draws the outside from the camera before the room is drawn: it is held there too.
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    return render(scene, cam);
  };
}, view);

export default async ({ page, wait, shot, stand, look, point, press }) => {
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  let area = null;
  for (const view of VIEWS.filter((v) => !only || only.has(v.name))) {
    if (view.area !== area) {
      await pin(page, null);
      if (area === null) {
        console.log('drop', view.area, await page.evaluate((a) => window.herdrWorld.voyage.drop('heron', a), view.area));
        await until(page, (r) => r.vmode === 'aboard', 90000);
        await wait(2500);
        await closePanel(page);
      }
      await page.evaluate(([at]) => window.herdrWorld.voyage.goTo(at), [[view.eye[0], view.area === 'bay' ? B : view.area === 'mid' ? M : F, view.eye[2]]]);
      await wait(800);
      area = view.area;
      if (process.env.FPS === '1') await fps(page, `Heron ${area}`);
    }
    await pin(page, view);
    await wait(900);
    await shot(view.name);
  }
  await pin(page, null);
  if (process.env.WORK !== '1') return;
  if (area === null) {
    console.log('drop', 'mid', await page.evaluate(() => window.herdrWorld.voyage.drop('heron', 'mid')));
    await until(page, (r) => r.vmode === 'aboard', 90000);
    await wait(2500);
    await closePanel(page);
  }
  for (const w of WORK) {
    await stand(w.stand);
    await wait(500);
    await look(w.at);
    await wait(500);
    const aimed = await point(w.part);
    console.log(`work ${w.id}: pointing ${aimed?.pointing ?? 'nothing'}${aimed?.pointing === w.id ? '' : '  MISSED'}`);
    await press(w.id);
    await wait(w.ms);
    await shot(`work-${w.id}`);
    await wait(3000);
  }
};
