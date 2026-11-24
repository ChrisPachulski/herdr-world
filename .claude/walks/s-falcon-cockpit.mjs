// The Falcon's cockpit passage and cockpit, shot and worked: the passage from its mouth and from
// its middle, the doorway in the back bulkhead from the passage, the view from the helm, and from
// the helm every control the pilot must reach is pointed at (it must answer to that control's id).
// Then each of the other seats is sat in and stood up from.
//
//   BERTH=falcon PORT=<port> UNCAP=1 node run.mjs "" s-falcon-cockpit.mjs <outdir>
import { board, closePanel, fps, face, polar } from './common.mjs';

const CX = -10.746666666666666;                     // plan.js COCKPIT.cx
const BACK = 10.933333333333332;                    // plan.js COCKPIT.back
const EYE = [CX + 0.66, 1.22, 13.22];               // plan.js HELM.eye

export default async ({ page, wait, shot, press, stand, look, point, where, evalIn }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  // The frame rate in the ring corridor by the well passage, the walk's yardstick, as w-falcon.mjs
  // measures it.
  await stand(polar(-0.35, 6.4), 0);
  await wait(500);
  await face(page, polar(-1.6, 7.45, 1.4), 0);
  await wait(900);
  await fps(page, 'Falcon: ring corridor by the well passage');
  // The passage: from just inside its mouth looking along it, from its middle looking forward to
  // the bulkhead, and close to the doorway.
  await stand('tube', null);
  await wait(800);
  const tube = await where();
  console.log('tube at', JSON.stringify(tube.feet));
  await shot('tube-middle');
  await stand([CX, 0, BACK - 2.2], Math.PI);
  await wait(600);
  await look([CX, 1.1, BACK + 2]);
  await wait(600);
  await shot('tube-door');
  await fps(page, 'Falcon: cockpit passage, looking at the doorway');

  // The cockpit: from the doorway looking forward, from the front looking aft.
  await stand([CX, 0, BACK + 0.6], Math.PI);
  await wait(600);
  await look([CX, 1.2, 16]);
  await wait(600);
  await shot('cockpit-from-door');
  await fps(page, 'Falcon: cockpit, from the doorway');
  await stand([CX, 0, 13.2], 0);
  await wait(600);
  await look([CX, 1.3, 10]);
  await wait(600);
  await shot('cockpit-aft');

  // The helm.
  await stand('cockpit', Math.PI);
  await wait(500);
  console.log('helm', await press('cockpit-helm'));
  await wait(2200);
  await closePanel(page);
  await wait(600);
  const seated = await where();
  console.log('seated', JSON.stringify(seated.sitting ?? null), 'feet', JSON.stringify(seated.feet));
  await shot('helm');
  await fps(page, 'Falcon: seated at the helm');
  // Point at each control the pilot works from the seat, at the middle of what is drawn of it,
  // the cursor brought back to the middle of the screen between, since a cursor left at an edge
  // turns the seated head.
  const middleOf = (name) => evalIn((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = o.position.clone().set(x, y, z).applyMatrix4(m.matrixWorld);
        [v.x, v.y, v.z].forEach((c, i) => { lo[i] = Math.min(lo[i], c); hi[i] = Math.max(hi[i], c); });
      }
    });
    const box = document.getElementById('view').getBoundingClientRect();
    const onScreen = (v) => [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
    const v = o.position.clone().set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    const at = [v.x, v.y, v.z];
    v.project(camera);
    const pivot = o.getWorldPosition(o.position.clone()).project(camera);
    return { at, ndc: [v.x, v.y, v.z], screen: onScreen(v), pivot: onScreen(pivot) };
  }, name);
  const size = page.viewportSize();
  const aimAt = async (part, id) => {
    await page.mouse.move(size.width / 2, size.height / 2);
    await wait(250);
    // Turn the head toward the control the way the owner does, the cursor held at the edge of the
    // view on its side, until it sits in the middle of the view, clear of the seat's card at the
    // lower left.
    const NEAR = 0.12;
    let m = await middleOf(part);
    if (!m) return console.log(`  point ${part}: FAIL (no such part)`);
    for (let turn = 0; turn < 16 && (Math.abs(m.ndc[0]) > NEAR || Math.abs(m.ndc[1]) > NEAR); turn += 1) {
      const sx = Math.abs(m.ndc[0]) > NEAR ? Math.sign(m.ndc[0]) : 0;
      const sy = Math.abs(m.ndc[1]) > NEAR ? -Math.sign(m.ndc[1]) : 0;
      await page.mouse.move(size.width / 2 + sx * (size.width / 2 - 2), size.height / 2 + sy * (size.height / 2 - 2));
      await wait(160);
      await page.mouse.move(size.width / 2, size.height / 2);
      await wait(150);
      m = await middleOf(part);
    }
    if (m.ndc[2] > 1 || Math.abs(m.ndc[0]) > 0.84 || Math.abs(m.ndc[1]) > 0.84) return console.log(`  point ${part}: FAIL (not in view, ndc ${m.ndc.map((c) => c.toFixed(2))})`);
    // The middle of an open shape (a yoke's horns) can be air: then its pivot, which is solid.
    let pointing = null;
    for (const [x, y] of [m.screen, m.pivot]) {
      await page.mouse.move(x, y);
      await wait(300);
      pointing = (await where()).pointing ?? null;
      if (pointing === id) break;
    }
    if (pointing !== id) await shot(`missed-${part}`);
    await page.mouse.move(size.width / 2, size.height / 2);
    console.log(`  point ${part}:`, pointing === id ? 'PASS' : `FAIL (${JSON.stringify(pointing)} at ${m.screen.map(Math.round)}, pivot ${m.pivot.map(Math.round)})`);
  };
  for (const [part, id] of [
    ['falcon-display', 'cockpit-sessions'],
    ['falcon-alarm', 'cockpit-alarm'],
    ['falcon-yoke-pilot', 'cockpit-yoke-pilot'],
    ['falcon-navicomputer', 'cockpit-navicomputer'],
    ['falcon-lever', 'cockpit-hyperspace'],
    ['falcon-home', 'cockpit-home'],
  ]) await aimAt(part, id);
  await page.keyboard.press('Escape');
  await wait(1200);
  console.log('stood up', JSON.stringify((await where()).sitting ?? null));

  // Standing by the helm: the overhead panel, the row of switches, the deflector switch.
  for (const [part, id] of [
    ['falcon-overhead', 'cockpit-overhead'],
    ['falcon-switches', 'cockpit-switches'],
    ['falcon-deflector', 'cockpit-deflector'],
    ['falcon-yoke-copilot', 'cockpit-yoke-copilot'],
  ]) {
    await stand([CX + 0.05, 0, 12.75], Math.PI);
    await wait(400);
    const m = await middleOf(part);
    await look(m.at);
    await wait(500);
    await aimAt(part, id);
  }
  await look([CX + 0.4, 2.3, 13.6]);
  await wait(500);
  await shot('overhead-standing');

  // Every other seat: sit, then stand up again.
  for (const id of ['cockpit-copilot', 'cockpit-aft-port', 'cockpit-aft-starboard']) {
    await stand([CX, 0, 12.7], Math.PI);
    await wait(400);
    await press(id);
    await wait(1800);
    const sat = (await where()).sitting ?? null;
    await shot(`seat-${id}`);
    await page.keyboard.press('Escape');
    await wait(1200);
    const after = (await where()).sitting ?? null;
    console.log(`  seat ${id}:`, sat === id && after === null ? 'PASS' : `FAIL (sat ${JSON.stringify(sat)}, after ${JSON.stringify(after)})`);
  }
};
