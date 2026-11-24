// Frame rate once at a ship's porch, its hull seen from the berth: WHICH=bebop (the default) or
// WHICH=falcon, one ship to a page. The porch takes in the whole bay, so compare porch with porch.
//
//   WHICH=<bebop|falcon> PORT=<port> UNCAP=1 BERTH=bebop node run.mjs "" f-porch.mjs <outdir>
import { fps, board, closePanel } from './common.mjs';

const WHICH = process.env.WHICH || 'bebop';

export default async ({ page, wait, shot }) => {
  await board(page, wait, WHICH);
  await closePanel(page);
  await wait(2500);
  await shot(`fps-${WHICH}-porch`);
  await fps(page, `${WHICH}: porch, the hull from the berth`);
};
