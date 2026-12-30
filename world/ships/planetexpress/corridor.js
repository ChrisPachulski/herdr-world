// The main hall (16, 30): modelled in Blender over its stills (blender/hall.py, hall.glb) and put into
// the ship here. The curved hull with its portholes to starboard, the panelled inboard wall to port,
// the ochre wall and its slate door at the after end, and the bridge's door at the forward one.
//
// What this file adds to the model: the live glass of the portholes; the two openings in the inboard
// wall forward of all the stills show of it, one onto the blue room's door and one onto the short side
// passage to the galley, lined in the hall's own frames, panels and deck; and the after door, whose two
// leaves, the hall's and the hatch room's, slide as one.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, and idle, which works the door.
import { THREE } from '../../../storyboard/rig.js';
import { roomModel, read, sketch, windowPane } from './model.js';
import { door, slide } from './doors.js';
import { OWN, PLACES, LAYOUT, SIDE, LOUNGE_DOOR, GALLEY_DOOR } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.corridor;

const BYTES = await read(new URL('./hall.glb', import.meta.url));

// How much of its light each of the model's colours has in 30, the hall with its lamps low: the model
// has 16's colours, two to four times as bright. The lamps themselves keep all of theirs.
const LOW = {
  hull: 0.33, hullTop: 0.3, hullLow: 0.33, seamLight: 0.33, rib: 0.42, ribLight: 0.45, ribEdge: 0.5, rim: 0.4, rimStep: 0.35, pipe: 0.35,
  floor: 0.25, seam: 0.5, floorLight: 0.25, stain: 0.45, endwall: 0.22, endFrame: 0.32, jamb: 0.32, door: 0.36, windowRim: 0.4, windowGlass: 0.6, glassLight: 0.5, kickPlate: 0.4,
  unit: 0.33, switch: 0.36, red: 0.5, panel: 0.33, panelLit: 0.22, frame: 0.42, pier: 0.4, grille: 0.42, grilleDark: 0.5, ceiling: 0.23, beam: 0.36, lampHouse: 0.6,
};
// The game's hall stands halfway between the two stills, in linear light.
const LIGHT = Object.fromEntries(Object.entries(LOW).map(([name, low]) => [name, (1 + low) / 2]));
// The hall's own colours, as its model has them, each in the light of the model's part it goes with.
const TONES = {
  frame: '#58483A', frameDark: '#3A2D1E', panel: '#7D755F', panelLight: '#938A70', floor: '#532E34', seam: '#230E13',
  rib: '#304F4A', ribLight: '#467E6F', grille: '#456B69', ceiling: '#5E5E45', beam: '#38291A', lamp: '#D9F08A', ochre: '#675320', blue: '#0C3A50',
};
const GOES_WITH = { frameDark: 'frame', panelLight: 'panel', ochre: 'endFrame', blue: 'door' };
const TONE = Object.fromEntries(Object.entries(TONES).map(([name, color]) => [name, new THREE.Color(color).multiplyScalar(LIGHT[GOES_WITH[name] ?? name] ?? 1)]));
const WALL = [1.12, 1.79];                          // the inboard wall, from the foot of its slope to its back
const BLUE = { z: LOUNGE_DOOR.at[2], half: 0.66, high: 2.45 };
const [S0, S1] = SIDE.z;

///////////////
// The openings and the side passage
///////////////

// The inboard wall's face, foot to head, [x, y]: it leans out at the foot and in at the head.
const FACE_LINE = [[1.46, 0], [1.695, 0.66], [1.695, 1.921], [1.194, 2.6]];
const faceAt = (y) => {
  const k = FACE_LINE.findIndex(([, top]) => top >= y);
  const [[x0, y0], [x1, y1]] = [FACE_LINE[Math.max(0, k - 1)], FACE_LINE[Math.max(1, k)]];
  return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
};
// A piece of a doorway's lining from `y0` to `y1` and `z0` to `z1`, its front standing `proud` of the wall's face.
function facing(kit, [y0, y1], [z0, z1], proud, color, back = 1.8) {
  const front = [y0, ...FACE_LINE.map(([, y]) => y).filter((y) => y > y0 && y < y1), y1].map((y) => new THREE.Vector2(faceAt(y) - proud, y));
  const shape = new THREE.Shape([...front, new THREE.Vector2(back, y1), new THREE.Vector2(back, y0)]);
  kit.put(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), color, null, (n) => (Math.abs(n.z) > 0.5 ? 0.86 : n.y < -0.5 ? 0.74 : 1));
}

// A doorway's lining through the inboard wall, z0 to z1 and `high`: two jambs and a head that follow
// the wall's lean, with a dark line round the frame.
function lining(kit, z0, z1, high) {
  const wide = 0.09;
  for (const [a, b] of [[z0 - wide, z0], [z1, z1 + wide]]) facing(kit, [0, high + wide], [a, b], 0.03, TONE.frame);
  facing(kit, [high, high + wide], [z0, z1], 0.03, TONE.frame);
  for (const [a, b] of [[z0 - wide - 0.012, z0 - wide], [z1 + wide, z1 + wide + 0.012]]) facing(kit, [0, high + wide + 0.012], [a, b], 0.012, TONE.frameDark);
  facing(kit, [high + wide, high + wide + 0.012], [z0 - wide, z1 + wide], 0.012, TONE.frameDark);
}

// The deck from the hall through the opening to the blue room's own, and what is seen past the
// doorway's edges from the blue room, whose own doorway is taller: the back of the hall's wall.
function threshold(kit) {
  const [z0, z1] = [BLUE.z - BLUE.half, BLUE.z + BLUE.half];
  kit.box([1.4, -0.03, z0 - 0.02], [PLACES.blueroom.at[0] + 1.17, -0.002, z1 + 0.02], TONE.floor);
  kit.box([1.79, -0.02, z0], [1.81, 0.0005, z1], TONE.seam);
  // Under the leaves, which stand out at the foot: the sides of the way through, while they are shut.
  // They stay behind the blue room's wall: out to its foot, and above that to its upright.
  for (const [a, b] of [[z0 - 0.05, z0 - 0.008], [z1 + 0.008, z1 + 0.05]]) {
    for (const [low, high, out] of [[-0.02, 0.2, 1.17], [0.2, 0.4, 1.1], [0.4, 0.6, 1.03], [0.6, 0.95, 1]]) kit.box([1.8, low, a], [PLACES.blueroom.at[0] + out, high, b], TONE.blue);
  }
  kit.box([1.801, BLUE.high, z0 - 0.7], [1.84, 3.6, z1 + 0.7], TONE.rib);
  for (const [a, b] of [[z0 - 0.7, z0], [z1, z1 + 0.7]]) kit.box([1.801, 0, a], [1.84, BLUE.high, b], TONE.rib);
}

// Between the hall's after door and the hatch room's lower doorway behind it: the head of the way through.
function aftHead(kit) {
  kit.box([-2.4, 2.02, 0.69], [-0.6, 2.62, 0.757], TONE.ochre);
  // and the sill under each end door, between the hall's deck and the next room's
  kit.box([-2.16, -0.03, 0.68], [-0.84, -0.003, 0.87], TONE.seam);
  kit.box([-0.66, -0.03, 14.32], [0.66, -0.003, 14.62], TONE.seam);
}

// The side passage: the hall's deck, tan panels in brown frames over a grille on both walls, a lamp
// down its ceiling, and the galley's doorway in its forward wall.
function sidePassage(kit) {
  const [x0, x1] = [1.6, SIDE.x[1]];
  const { high } = SIDE;
  const [door0, door1] = [GALLEY_DOOR.at[0] - 0.7, GALLEY_DOOR.at[0] + 0.7];
  kit.box([x0, -0.03, S0], [x1, 0, S1], TONE.floor);
  for (const x of [3.6, 5.6]) kit.box([x, 0, S0], [x + 0.02, 0.002, S1], TONE.seam);
  kit.box([x0, high, S0], [x1, high + 0.04, S1], TONE.beam);
  for (const [a, b] of [[1.95, 3.7], [3.85, 5.6], [5.75, 7.5]]) {
    kit.box([a, high - 0.012, S0 + 0.12], [b, high, S1 - 0.12], TONE.ceiling);
    kit.box([a + 0.3, high - 0.03, (S0 + S1) / 2 - 0.07], [b - 0.3, high - 0.01, (S0 + S1) / 2 + 0.07], TONE.lamp);
  }
  // A bay of a wall from a to b, on the wall at z facing `way`.
  const bay = (a, b, z, way) => {
    const at = (off) => z + way * off;
    kit.box([a, 0, z], [b, high, z - way * 0.04], TONE.frame);
    const [p, q] = [a + 0.09, b - 0.09];
    kit.box([p, 0.72, z], [q, high - 0.16, at(0.008)], TONE.frameDark);
    kit.box([p + 0.02, 0.74, z], [q - 0.02, high - 0.18, at(0.018)], TONE.panel);
    kit.box([p + 0.02, high - 0.194, z], [q - 0.02, high - 0.18, at(0.022)], TONE.panelLight);
    kit.box([p, 0.14, z], [q, 0.58, at(0.012)], TONE.ribLight);
    for (let k = 0; k < 6; k += 1) kit.box([p + 0.06, 0.2 + k * 0.058, z], [q - 0.06, 0.234 + k * 0.058, at(0.024)], TONE.grille);
  };
  const run = (from, to, z, way) => {
    const count = Math.max(1, Math.round((to - from) / 1.05));
    for (let k = 0; k < count; k += 1) bay(from + ((to - from) * k) / count, from + ((to - from) * (k + 1)) / count, z, way);
  };
  run(1.8, x1, S0, 1);
  run(1.8, door0 - 0.1, S1, -1);
  kit.box([door1 + 0.1, 0, S1], [x1, high, S1 + 0.04], TONE.frame);
  kit.box([x1, 0, S0], [x1 + 0.04, high, S1], TONE.frame);
  kit.box([x1 - 0.012, 0.72, S0 + 0.12], [x1, high - 0.16, S1 - 0.12], TONE.panel);
  // the galley's door surround
  for (const [a, b] of [[door0 - 0.1, door0 + 0.012], [door1 - 0.012, door1 + 0.1]]) kit.box([a, 0, S1 - 0.03], [b, high, S1 + 0.075], TONE.rib);
  kit.box([door0, high - 0.04, S1 - 0.03], [door1, high, S1 + 0.075], TONE.rib);
  kit.box([door0, -0.03, S1 - 0.01], [door1, -0.003, S1 + 0.17], TONE.seam);
}

///////////////
// Building
///////////////

export function build({ zones, parts }) {
  const zone = zones.corridor;
  const model = roomModel(zone, BYTES, {
    place: PLACES.hall,
    name: 'hall',
    light: LIGHT,
    cut: [
      [WALL, [0.004, BLUE.high], [BLUE.z - BLUE.half, BLUE.z + BLUE.half]],
      [WALL, [0.004, SIDE.high - 0.1], [S0, S1]],
    ],
  });
  const kit = sketch();
  lining(kit, BLUE.z - BLUE.half, BLUE.z + BLUE.half, BLUE.high);
  lining(kit, S0, S1, SIDE.high - 0.1);
  threshold(kit);
  aftHead(kit);
  sidePassage(kit);
  kit.done(zone, 'pe-hall-openings', model.paint);

  // The portholes' glass, leaning with the hull's curve.
  const ports = Object.assign(zone.clone(false), { name: 'pe-hall-ports', userData: {} });
  zone.add(ports);
  // Round, and across the back of the bore, a hair wider than it and drawn in on its forward side: past
  // the bore's lip the rim sinks behind the glass.
  const { half: [high, wide], lean } = LAYOUT.hall.glass;
  const turns = Array.from({ length: 41 }, (_, k) => (k * Math.PI) / 20);
  for (const [x, y, z] of LAYOUT.hall.ports) {
    windowPane(ports, 'pe-porthole', [0, 1].map((r) => turns.map((a) => {
      const out = r * (1.002 - 0.012 * Math.max(0, Math.cos(a)) ** 16);
      const [up, along] = [out * high * Math.sin(a), out * wide * Math.cos(a)];
      return [x - 0.001 + lean[0] * up + lean[1] * along, y + up, z + along];
    })));
  }

  const { nodes } = parts.hatch.model;
  return {
    model,
    // The after door: the hall's slate leaf and the hatch room's behind it, both run inboard into the wall.
    doors: [door('hatch', [{ node: model.nodes.door_aft, run: [1.3, 0] }, { node: nodes.door_hall, run: [-1.64, 0] }, { node: nodes.hall_panel, run: [1.42, 0] }])],
    last: null,
  };
}

export const controls = [];

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive.feet, dt);
}
