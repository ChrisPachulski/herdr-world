// Matched shots of the Spindle's inside, one for each inside frame of its reference board
// (refs/spindle/board.md: 21 to 39, 41), the five room shots, and the frame rate at the pilot's
// seat; then the pairs, the reference left, ours right, as p-spindle.mjs makes them.
//
//   BERTH=spindle PORT=<port> UNCAP=1 node run.mjs "" p-inside.mjs <outdir>
//
// The owner is stood where each frame's camera stands, in the room's own metres (plan.js), and
// turned to look at what the frame shows. Pairs go to <outdir>/pairs/<NN>.jpg; ONLY=22,35 takes
// just those.
import path from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { board, fps, until, closePanel } from './common.mjs';
import { pair, font } from './p-spindle.mjs';

const F = 5.867;                                    // the main floor (plan.js F)
const CF = 7.067;                                   // the flight deck (plan.js CF)
const PADZ = 6.133;                                 // the pad's middle (plan.js LAYOUT.pad)

const FRAMES = {
  '21': { feet: [0.3, F, 7.5], look: [0, F + 0.4, 6.1], ref: 'Orion: the hatch from inside', ours: 'the floor hatch round the lift pad, from the stations' },
  '22': { feet: [0, F, -6.4], look: [0, F + 1.0, -8.0], ref: 'ISS hatch: window, lever, WARNING plate', ours: 'the aft hatch: window, lever, WARNING plate' },
  '23': { feet: [-0.4, F, 7.1], look: [0, F - 0.4, PADZ], ref: 'Shuttle floor hatch from above', ours: 'the lift hatch in the floor, looking down' },
  '24': { feet: [0, CF, 10.9], look: [0, CF + 0.9, 13.0], ref: 'Shuttle aft station, a wall of panels', ours: 'the panel from behind the seat' },
  '25': { feet: [0.2, CF, 9.7], look: [0, CF + 0.8, 12.8], ref: 'Shuttle flight deck from aft', ours: 'the flight deck from aft: seat, panel, consoles' },
  '26': { feet: [0, F + 0.8, 9.1], look: [0, CF + 0.6, 12.5], ref: 'E-3 cockpit from the door', ours: 'the cockpit from the stair: pilot seat, jump seat' },
  '27': { feet: [0, CF, 11.05], look: [0, CF + 0.7, 12.9], ref: 'Apollo LM panel close', ours: 'the centre panel close' },
  '28': { feet: [0.3, CF, 11.0], look: [0, CF + 0.95, 12.6], ref: 'Apollo CM panel, three wings', ours: 'the panel\'s three wings' },
  '29': { feet: [0, CF, 11.1], look: [0, CF + 1.0, 12.7], ref: 'Crew Dragon screens in a bezel', ours: 'the screens in the panel' },
  '30': { feet: [0, CF, 11.0], look: [0, CF + 2.3, 13.2], ref: 'ISS Cupola panes in black frames', ours: 'the canopy\'s panes and frames' },
  '31': { feet: [0.2, CF, 11.0], look: [0.5, CF + 1.2, 13.6], ref: 'Cupola work station at night', ours: 'the panel and canopy from the seat\'s side' },
  '32': { feet: [0.5, CF, 11.9], look: [0, CF + 0.7, 11.85], ref: 'Crew Dragon seats: shells, tan cushions', ours: 'the pilot\'s chair from beside it' },
  '33': { feet: [0.3, F, 8.3], look: [-0.9, F + 0.8, 6.6], ref: 'E-3 console row down the cabin', ours: 'the reading stations down the vestibule' },
  '34': { feet: [0.2, F, 7.65], look: [-1.05, F + 0.9, 7.65], ref: 'E-3 console close', ours: 'a reading station close' },
  '35': { feet: [0, F, 4.6], look: [0, F + 1.0, -8.0], ref: 'ISS lab aisle, dim, lit by screens', ours: 'the archive aisle, aft' },
  '36': { feet: [0, F, 6.3], look: [0, F + 1.1, 0], ref: 'MPLM through a round hatch frame', ours: 'the archive through the ring frame' },
  '37': { feet: [-0.3, F, -4.1], look: [1.0, F + 1.0, -4.1], ref: 'Columbus rack faces and labels', ours: 'bay IV\'s rack faces' },
  '38': { feet: [-0.3, F, 3.7], look: [1.0, F + 1.0, 3.7], ref: 'Shuttle middeck locker wall', ours: 'bay I\'s lockers' },
  '39': { feet: [0, F, -5.0], look: [0, F + 1.0, -7.8], ref: 'Bookmobile shelved aisle', ours: 'bay V\'s shelves down to the aft hatch' },
  '41': { feet: [-0.3, F, 1.1], look: [1.0, F + 1.2, 1.1], ref: 'Tape drives and racked reels', ours: 'bay II\'s drives and reels' },
};

// The room shots: each area as the owner first sees it.
const ROOMS = {
  'lift-wide': { feet: [0.35, F, 7.25], look: [0, 0.8, PADZ] },
  'vestibule-wide': { feet: [0.4, F, 5.5], look: [-0.3, F + 0.9, 8.3] },
  'cockpit-wide': { feet: [0, F + 0.8, 9.1], look: [0, CF + 0.7, 12.6] },
  'archive-wide': { feet: [0.2, F, 4.7], look: [0, F + 1.0, -3.0] },
  'core-wide': { feet: [0.4, F, -8.5], look: [-0.2, F + 1.2, -11.8] },
};

export default async ({ page, wait, shot, press, stand, look }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'spindle')));
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('spindle', 'vestibule')));
  console.log('in', JSON.stringify(await until(page, (r) => r.inRoom && r.zone === 'vestibule', 60000)));
  await wait(2000);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const at = async (name, f) => {
    const ok = await stand(f.feet, Math.PI);
    await look(f.look);
    await wait(1200);
    console.log(name, 'stood', ok);
    await shot(name);
  };
  for (const [nn, f] of Object.entries(FRAMES)) if (!only || only.includes(nn)) await at(nn, f);
  if (!only) {
    for (const [name, f] of Object.entries(ROOMS)) await at(name, f);
    // The frame rate where the owner flies from: stood at the seat's side, then in the seat.
    await stand([0.3, CF, 10.8], Math.PI);
    await wait(1500);
    console.log('helm', await press('helm'));
    await wait(3000);
    await closePanel(page);
    await wait(1500);
    await fps(page, 'Spindle: the pilot seat');
    await shot('seat');
  }
  const out = path.resolve(process.argv[4]);
  const pairs = path.join(out, 'pairs');
  mkdirSync(pairs, { recursive: true });
  const face = font();
  for (const nn of Object.keys(FRAMES)) {
    const mine = path.join(out, `${nn}.png`);
    if ((only && !only.includes(nn)) || !existsSync(mine)) continue;
    pair(nn, FRAMES[nn], mine, path.join(pairs, `${nn}.jpg`), face);
    console.log(`pair ${path.join(pairs, `${nn}.jpg`)}`);
  }
};
