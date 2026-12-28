// Ranger geometry, apertures and walkable floor in hull metres. +z points forward and +x to port.
import { FENCE } from './fence.js';

export const TILE = 2.4;

// A seat blocked round a gap where its seated eye is, so the eye is over the floor though the
// feet cannot walk into the seat: its back, the front of its cushion and its sides. The back and
// the headrest stand under a standing eye, so the feet come right up to them and the aisle
// between two seats is half a metre wide.
const seatBlocks = ([x, , z]) => [
  { kind: 'rect', at: [x, z - 0.32], half: [0.33, 0.16] },    // the back and headrest
  { kind: 'rect', at: [x, z + 0.215], half: [0.32, 0.155] },  // the cushion's front
  { kind: 'rect', at: [x - 0.25, z], half: [0.07, 0.15] },    // and its sides
  { kind: 'rect', at: [x + 0.25, z], half: [0.07, 0.15] },
];

const deck = 0.54;
const stern = -10.6;
const nose = 11.6;
const tip = 7.2;
const tipZ = -9.45;
const sternHalf = 4.55;
const joins = { dock: -6.6, cabin: -4.55, cockpit: 0.3 };
const throat = [0, 3.21, -5.6];
const steps = { run: 0.68, half: 0.77, rise: deck / 2, ready: 0.97 };
const threshold = {
  ship: [0, deck, stern],
  room: [0, deck, stern],
  out: Math.PI,
  half: 0.9,
  high: 2,
  hollow: { wide: 1.8, high: 2, deep: 0.32 },
};
const foot = (x, z, facing = Math.PI) => ({ at: [x, deck, z], facing });
const rectangle = (half, aft, fore) => ({ kind: 'rect', at: [0, (aft + fore) / 2], half: [half, (fore - aft) / 2], y: deck });
const block = (x, z, hx, hz) => ({ kind: 'rect', at: [x, z], half: [hx, hz] });

const pilot = (x) => ({
  at: [x, deck, 2.05],
  eye: [x, deck + 1.4, 2.05],
  look: [x, deck + 1.42, 12],
  stand: [Math.sign(x) * 0.25, deck, 1.18],
});
const passenger = (x) => ({
  at: [x, deck, -1.65],
  eye: [x, deck + 1.39, -1.65],
  look: [-x, deck + 1.34, -1.65],
  stand: [Math.sign(x) * 0.50, deck, -1.65],
  facing: Math.sign(x) * Math.PI / 2,
});
const seats = { cooper: pilot(0.69), brand: pilot(-0.69), doyle: passenger(1.10), romilly: passenger(-1.10) };
// The crew seats sit by the sloping wall, so their pockets are only a hand wide: the eye there is
// still over the floor, and the standing eye never comes closer to the skin than the near plane.
const pocketBlocks = ([x, , z]) => [
  { kind: 'rect', at: [x, z - 0.27], half: [0.33, 0.21] },
  { kind: 'rect', at: [x, z + 0.215], half: [0.32, 0.155] },
  { kind: 'rect', at: [x - 0.13, z], half: [0.07, 0.15] },
  { kind: 'rect', at: [x + 0.13, z], half: [0.07, 0.15] },
];
const inwardSeatBlocks = ({ at, facing }) => {
  const [x, , z] = at;
  const side = Math.sign(x);
  return pocketBlocks(at).map(({ at: [bx, bz], half }) =>
    ({ kind: 'rect', at: [x - side * (bz - z), z + side * (bx - x)], half, turn: facing }));
};

const doorways = {
  airlockDock: { id: 'airlock-dock', between: ['airlock', 'dock'], at: [0, deck, joins.dock], span: [1.85, 2.07], facing: Math.PI },
  dockCabin: { id: 'dock-cabin', between: ['dock', 'cabin'], at: [0, deck, joins.cabin], span: [1.45, 2.0], facing: Math.PI },
  cabinCockpit: { id: 'cabin-cockpit', between: ['cabin', 'cockpit'], at: [0, deck, joins.cockpit], span: [2.4, 2.07], facing: Math.PI },
};

const areas = {
  airlock: {
    id: 'airlock', name: 'Rear airlock', zone: 'airlock', budget: 22000, lights: 2, headroom: 2.12,
    spawn: foot(0, stern + 0.85),
    shapes: [rectangle(1.15, stern + 0.42, joins.dock), { ...rectangle(0.72, stern - 0.12, stern + 0.42), door: true }],
    blocks: [block(-1.05, -8.1, 0.16, 0.8), block(1.05, -8.1, 0.16, 0.8)],
    anchors: { hatch: foot(-0.72, -10.13, 0), locker: foot(0.95, -8.1), floorHatch: foot(0, -7.82) },
  },
  dock: {
    id: 'dock', name: 'Docking trunk', zone: 'dock', budget: 22500, lights: 2, headroom: 2.15,
    spawn: foot(0, -5.6),
    shapes: [rectangle(1.15, joins.dock - 0.01, joins.cabin)],
    blocks: [block(-0.93, joins.cabin - 0.05, 0.20, 0.14), block(0.93, joins.cabin - 0.05, 0.20, 0.14)],
    anchors: { trunk: foot(0, -5.6), control: foot(-0.82, -5.45, -Math.PI / 2) },
  },
  cabin: {
    id: 'cabin', name: 'Crew cabin', zone: 'cabin', budget: 49000, lights: 3, headroom: 2.2,
    spawn: foot(0, -2.42),
    shapes: [rectangle(1.95, joins.cabin - 0.01, joins.cockpit)],
    blocks: [
      ...inwardSeatBlocks(seats.doyle), ...inwardSeatBlocks(seats.romilly),
      block(-0.73, -3.85, 0.29, 0.27),
      block(-1.34, joins.cabin + 0.06, 0.61, 0.18), block(1.34, joins.cabin + 0.06, 0.61, 0.18),
      block(-1.58, joins.cockpit - 0.10, 0.36, 0.14), block(1.58, joins.cockpit - 0.10, 0.36, 0.14),
    ],
    anchors: {
      doyle: foot(seats.doyle.at[0], seats.doyle.at[2], seats.doyle.facing),
      romilly: foot(seats.romilly.at[0], seats.romilly.at[2], seats.romilly.facing),
      tars: foot(-0.74, -3.76), rail: foot(0, -0.55),
    },
  },
  cockpit: {
    id: 'cockpit', name: 'Cockpit', zone: 'cockpit', budget: 79000, lights: 3, headroom: 2.15,
    spawn: foot(0, 1),
    shapes: [rectangle(1.48, joins.cockpit - 0.01, 3.9)],
    blocks: [
      ...seatBlocks(seats.cooper.at), ...seatBlocks(seats.brand.at),
      block(0, 3.10, 0.30, 0.68),
      block(-1.34, 2.75, 0.15, 0.88), block(1.34, 2.75, 0.15, 0.88),
      block(-0.77, 3.5, 0.42, 0.37), block(0.77, 3.5, 0.42, 0.37),
    ],
    anchors: { cooper: foot(0.69, 2.05), brand: foot(-0.69, 2.05), stack: foot(0, 3.1) },
  },
};

// The starboard panes mirror these corners in reverse order. Both the skin and
// the cockpit liner cut to these edges. Keep the reveals out of each live pane.
const portPanes = {
  'roof-aft': [[0.24, 2.78, 0.78], [1.01, 2.68, 0.94], [0.97, 2.75, 1.76], [0.26, 2.83, 1.84]],
  'roof-fore': [[0.25, 2.83, 1.96], [0.96, 2.75, 1.88], [0.91, 2.72, 2.67], [0.27, 2.78, 2.74]],
  'front-high': [[0.28, 2.66, 3.08], [1.10, 2.56, 3.14], [1.20, 2.10, 3.83], [0.23, 2.05, 3.91]],
  shoulder: [[1.12, 2.54, 2.46], [1.37, 2.35, 2.59], [1.45, 2.08, 3.46], [1.18, 2.17, 3.60]],
  'front-low': [[0.46, 1.96, 3.90], [0.97, 1.97, 3.91], [0.96, 1.51, 4.06], [0.49, 1.51, 4.06]],
};
const panes = Object.fromEntries(Object.entries(portPanes).flatMap(([id, points]) => [
  [`port-${id}`, points],
  [`starboard-${id}`, points.map(([x, y, z]) => [-x, y, z]).reverse()],
]));

const porch = {
  stand: [0.35, 2.3, -14],
  look: [0, 1.45, stern],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= steps.half && z > stern && z <= stern + 0.3) return open >= steps.ready ? deck : null;   // through the doorway, onto the room's floor
    if (Math.abs(x) <= steps.half && z >= stern - steps.run && z <= stern) {
      return open >= steps.ready ? (z >= stern - steps.run / 2 ? deck : steps.rise) : null;
    }
    const edge = z < tipZ
      ? sternHalf + (tip - sternHalf) * (z - stern) / (tipZ - stern)
      : tip * (nose - z) / (nose - tipZ);
    return z >= stern && z <= nose && Math.abs(x) <= edge ? null : 0;
  },
  blocks: [-1, 1].map((side) => ({ at: [side * 7.18, -9.55], r: 0.28, high: 0.4 })),
  away: 18,
};

for (const [id, cells] of Object.entries(FENCE)) {
  const kept = cells.map(([x, z, hx, hz]) => block(x, z, hx, hz));
  if (areas[id]) areas[id].blocks.push(...kept);
  else porch.blocks.push(...kept.map((cell) => ({ ...cell, high: 0.6 })));
}

export const LAYOUT = {
  deck, nose, stern, sternHalf, tip, tipZ, climb: 0.45, eye: 1.7, joins, threshold, steps, porch, seats, areas, doorways, panes,
  status: [-0.96, 1.68, 3.05],
  collar: { at: throat, radius: 0.75, inner: 1.96 },
  keel: 0.4,
  engines: [-2.65, 2.65].map((x) => ({ at: [x, 1.47, stern + 0.12], width: 2.9, height: 1.55 })),
  gear: [-1, 1].map((side) => ({ pivot: [side * 6.74, 0.65, -9.25], foot: [side * 7.18, 0, -9.55] })),
  thrusters: [-1.16, 1.16].map((x) => [x, 1.26, 7.4]),
  screen: {
    at: [3.85, 2.65, -2.0], look: [1.3, 1.9, 27], fov: 55,
    orbit: { at: [3.85, 2.65, -2.0], look: [5.8, -28, 27], fov: 60 },
  },
  budget: { airlock: 44500, cabin: 49000, cockpit: 79000, entry: 2500, seen: 153500 },
};
