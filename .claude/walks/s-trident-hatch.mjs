// The Trident's way in and airlock, shot from where their reference frames stand
// (refs/trident/board.md: 17, 18, 19 the porch and ladder; 22 the hatch from inside; 23 the
// airlock; 37 the cargo net; 39 the inner hatch from the bay), and its controls worked: the crew
// hatch shut and opened from inside by pointing at it and at the cycle panel, the panel's lamps
// following. From where boarding leaves the owner in the slot, up the ladder as the hatch opens,
// round the airlock, into the bay and back out the way it came.
//
//   PORT=<port> UNCAP=1 BERTH=trident node run.mjs "" s-trident-hatch.mjs <outdir>
import path from 'node:path';
import { walkTo, route, until, legs, board, face, fps } from './common.mjs';

const SHIP = 'trident';
const P = await import(path.join(process.env.LANE, 'world/ships/trident/plan.js'));
const { HATCH, LADDER, BLOCK, LAYOUT, DECK } = P;
const X = HATCH.x;
const F = DECK.main;

export default async ({ page, wait, shot, look, stand, where, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const settle = (test, ms = 12000) => until(page, test, ms);
  const work = async (part, label) => {
    const at = await point(part);
    const ok = at?.pointing === part;
    await leg(`${label}: pointing at ${part}`, { ok }, null);
    if (ok) await page.keyboard.press('KeyF');
    return ok;
  };
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('porch (the way in)', { ok: true }, 'porch');

  // Outside: the hatch shut from the slot, then open from the ladder's foot, from the slot and
  // from beside the port prong.
  await face(page, [X, 2.8, BLOCK.front], 0.12);
  await wait(900);
  await shot('h-17-shut');
  await leg('to the ladder foot', await walkTo(page, [X, 0, LADDER.foot + 0.45], { label: 'foot' }));
  const opened = await settle((r) => r.ajar >= 0.99);
  await leg('the hatch opens as the owner walks up', { ok: opened.ajar >= 0.99 }, null);
  await face(page, [X, 1.4, LADDER.head], -0.15);
  await wait(900);
  await shot('h-18-ladder');
  await leg('back into the slot', await walkTo(page, [X - 0.1, 0, 2.4], { label: 'slot' }));
  await face(page, [X, 2.6, BLOCK.front], 0.1);
  await wait(900);
  await shot('h-17-open');
  await leg('beside the port prong', await walkTo(page, [4.4, 0, 2.6], { label: 'prong' }));
  await face(page, [X, 2.3, -1.9], 0.05);
  await wait(900);
  await shot('h-19-side');
  await leg('back to the ladder', await route(page, [[X, 0, 2.0], [X, 0, LADDER.foot + 0.4]], { label: 'ladder' }));
  await fps(page, 'Trident: the way in, the ladder foot looking up');

  // Up and in: the airlock from just inside the hatch, looking aft (frame 23).
  await leg('up the ladder and across the porch into the airlock', await route(page, [[X, 0, LADDER.head + 0.2], [X, 0, BLOCK.front - 0.6]], { label: 'in', tol: 0.3 }), 'airlock');
  await stand([X, F, -2.85], 0);
  await look([1.6, F + 1.25, -4.7]);
  await wait(900);
  await shot('h-23-airlock');
  await fps(page, 'Trident: the airlock looking aft');

  // The gear sets and the window, the net, the cycle panel.
  await stand([1.15, F, -3.6], -PI2());
  await look([3.0, F + 1.1, -3.6]);
  await wait(700);
  await shot('h-suits');
  await stand([1.0, F, -3.2], 0);
  await look([2.55, F + 1.0, -4.6]);
  await wait(700);
  await shot('h-37-net');
  await stand([1.55, F, -4.0], PI2());
  await look([0.45, 3.1, -4.3]);
  await wait(700);
  await shot('h-cycle-open');

  // Shut the hatch from inside by pointing at it, and look at its inner face (frame 22).
  await stand([X, F, -3.75], Math.PI);
  await look([X, F + 1.05, BLOCK.front]);
  await wait(500);
  if (await work('trident-hatch', 'shut the crew hatch')) {
    const shut = await settle((r) => r.ajar <= 0.01);
    await leg('the crew hatch shuts from inside', { ok: shut.ajar <= 0.01 }, null);
  }
  await wait(900);
  await shot('h-22-hatch-inside');
  await stand([1.55, F, -4.0], PI2());
  await look([0.45, 3.1, -4.3]);
  await wait(700);
  await shot('h-cycle-shut');

  // Open it again from the cycle panel; the panel shows it opening.
  if (await work('trident-cycle', 'open from the cycle panel')) {
    await wait(700);
    await shot('h-cycle-moving');
    const again = await settle((r) => r.ajar >= 0.99);
    await leg('the cycle panel opens the crew hatch', { ok: again.ajar >= 0.99 }, null);
  }
  await stand([X - 0.3, F, -3.9], Math.PI);
  await look([X + 0.3, F + 1.0, BLOCK.front]);
  await wait(900);
  await shot('h-22-open-inside');

  // Through the inner hatch into the bay, and its face from the bay (frame 39).
  await stand([LAYOUT.inner.x, F, -4.2], 0);
  await leg('aft through the inner hatch', await route(page, [[LAYOUT.inner.x, 0, -5.3]], { label: 'inner' }), 'bay');
  await stand([LAYOUT.inner.x, F, -6.4], Math.PI);
  await look([LAYOUT.inner.x, F + 1.15, LAYOUT.inner.z]);
  await wait(900);
  await shot('h-39-bay-face');
  const at = await where();
  console.log('drawn from the bay', JSON.stringify(at.drawn));

  // And out the way it came.
  await leg('forward through the inner hatch to the airlock', await route(page, [[LAYOUT.inner.x, 0, -5.0], [LAYOUT.inner.x, 0, -4.2], [X, 0, -3.2]], { label: 'airlock' }), 'airlock');
  await leg('out over the porch and down the ladder', await route(page, [[X, 0, BLOCK.front + 0.3], [X, 0, LADDER.foot + 0.4], [X, 0, 1.5]], { label: 'out' }));
  sum(['airlock', 'bay']);
};

function PI2() {
  return Math.PI / 2;
}
