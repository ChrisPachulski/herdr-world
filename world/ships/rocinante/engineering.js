// The reactor deck, as the show has it (frame 21 of the reference board): modelled in Blender
// (blender/engineering.py, engineering.glb) and put into the room here. The ladder comes down onto a
// lit landing between dark panelled bays; past it the deck runs round the reactor, with its ring of
// lamps and the terminal on its crank.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, what the terminal reads, the ring, which breathes with the reactor, and the lit way up to the shop.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills engineering's zone and returns what idle moves
//   controls                 the ladder up and the terminal
//   idle(t, own, drive)      the ring, and the lamps in battle
import { THREE, basic, canvasTex, std } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, ENGINEERING, SHOP } from './plan.js';
import { bin, cube, hitBox, mesh, quad, rod } from './kit.js';
import { read, deckModel, roomLamps, livePane } from './model.js';
import { readings, redraw } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.engineering;
export const DOORWAYS = WAYS.engineering;

const BYTES = await read(new URL('./engineering.glb', import.meta.url));
const MAPS = { panel_map: ['engineering-panel', 1], plate_map: ['engineering-plate', 1], tread_map: ['engineering-tread', 1] };  // blender/<name>-color.jpg and -normal.jpg, and the metres a tile covers

// The lamps that light the room, at the model's own fittings: the cyan strips along the head of
// either bay, the three pilots' light on the landing, the blue washes under the deck, the reactor's
// ring, the warm lamps low on the pier, and the strips' light on the far end.
const ROOM_LAMPS = [
  { at: [-2.6, 2.5, 0.4], color: '#3CCBD6', power: 5.0, reach: 5.5 },
  { at: [1.9, 2.6, 0.6], color: '#3CCBD6', power: 3.8, reach: 5.5 },
  { at: [-0.3, 1.75, -0.65], color: '#B4DCD2', power: 14.0, reach: 4.5 },
  { at: [-2.5, -0.55, 0.0], color: '#2787FF', power: 1.8, reach: 3 },
  { at: [1.9, -0.55, 0.1], color: '#2787FF', power: 2.2, reach: 3.4 },
  { at: [-1.56, 1.9, 1.79], color: '#AFCFFF', power: 1.1, reach: 2.4 },
  { at: [-1.4, 0.35, 2.95], color: '#FFE0C4', power: 1.8, reach: 2.4 },
  { at: [-0.4, 0.5, 2.2], color: '#FFE8D0', power: 1.6, reach: 2.6 },
  { at: [-2.7, 1.7, 3.3], color: '#58A8AE', power: 4.0, reach: 4 },
  { at: [0.6, 2.3, 3.4], color: '#78BCC0', power: 6.2, reach: 7 },
];
const WHITE = [2, 5, 6, 7];                         // the landing's, the ring's and the warm lamps, which stay as they are at battle stations
const BATTLE = /^lamp(Cyan|Cells|Blue|Pilot|Way)/;

// The reactor's jacket is polished steel, which shows the room round it: the dark bays, the cyan strips
// drawn out down its side, the paler pier and the warm lamps low before it. A picture of them as seen
// from the drum, all the way round (its middle toward +x, +z three quarters across) and from overhead
// down to underfoot.
const JACKET = { nickel: ['#4E626B', 0.3], spun: ['#6F9098', 0.28], rim: ['#5A747C', 0.3], collar: ['#2A3A42', 0.3] };
const PAINT = {
  ...Object.fromEntries(Object.entries(JACKET).map(([name, [color, rough]]) => [name, { color, finish: [rough, 0.84] }])),
};
const MIRROR = 4;                                    // how strongly it shows it
function surroundings(pen, w, h) {
  pen.fillStyle = '#06141A';
  pen.fillRect(0, 0, w, h);
  const wash = (x, y, rx, ry, color) => {
    pen.save();
    pen.translate(w * x, h * y);
    pen.scale(w * rx, h * ry);
    const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = light;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  };
  wash(0.5, 0.05, 0.6, 0.35, 'rgba(40,110,122,0.7)');
  wash(0.84, 0.50, 0.035, 0.42, 'rgba(130,190,200,0.85)');
  wash(0.93, 0.50, 0.02, 0.4, 'rgba(60,140,150,0.8)');
  wash(0.55, 0.50, 0.018, 0.4, 'rgba(120,215,230,0.95)');
  wash(0.48, 0.55, 0.05, 0.4, 'rgba(30,80,120,0.7)');
  wash(0.80, 0.80, 0.10, 0.22, 'rgba(255,226,196,0.95)');
  wash(0.62, 0.86, 0.10, 0.16, 'rgba(190,175,150,0.6)');
  pen.fillStyle = '#16D6F2';
  for (const x of [0.12, 0.33]) pen.fillRect(w * x, h * 0.33, w * 0.12, h * 0.03);
}

// The terminal's glass, long side up its slope: `u` across it from the reader's left, `v` up it.
const [FOOT, ACROSS, UP] = [[-0.682, 1.451, 0.972], [0.091, 0.026, 0.206], [0.289, 0.404, -0.179]];
const GLASS = { point: (u, v) => FOOT.map((at, d) => at + ACROSS[d] * u + UP[d] * v), out: [-0.73, 0.63, 0.25], columns: 1 };
const TITLE = 'REACTOR STATUS';

// The way up to the shop, over the hole in the model's ceiling: its four walls lit by a strip round their
// head, the shop's hatch shut over them, and the ladder run on up to it. No lamp of the room reaches in,
// so the walls carry the strip's light on them, drawn: brightest under it, dying away toward the room.
const WAY = { half: 0.506, z: [-0.236, 0.861], foot: 3.1, head: 4.58, strip: 4.3 };
function wayLight(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, '#3A5A63'], [0.19, '#86B4BE'], [0.32, '#4F7680'], [0.62, '#29434B'], [1, '#182A31']]) light.addColorStop(at, color);
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  const line = (x, y, wide, high) => {
    pen.fillStyle = 'rgba(4,12,16,0.75)';
    pen.fillRect(x, y, wide, high);
    pen.fillStyle = 'rgba(200,236,244,0.18)';
    pen.fillRect(x + (wide < high ? wide : 0), y + (wide < high ? 0 : high), wide < high ? 2 : wide, wide < high ? high : 2);
  };
  for (const at of [0.34, 0.68]) line(0, h * at, w, 4);
  line(w * 0.5, h * 0.34, 4, h * 0.66);
  for (const x of [0.06, 0.44, 0.56, 0.94]) {
    for (const y of [0.38, 0.64, 0.72, 0.96]) {
      pen.fillStyle = 'rgba(3,10,14,0.8)';
      pen.beginPath();
      pen.arc(w * x, h * y, 4, 0, Math.PI * 2);
      pen.fill();
    }
  }
}
function wayUp(root, lamp) {
  const { half: x, z: [z0, z1], foot, head, strip } = WAY;
  const lined = basic(globalThis.document ? '#FFFFFF' : '#4F7680', { fog: false });
  if (globalThis.document) lined.map = canvasTex(512, 768, wayLight);
  lined.name = 'lampWay';
  const [walls, steel, lit, lid] = [bin(), bin(), bin(), bin()];
  const middle = (z0 + z1) / 2;
  for (const side of [-1, 1]) {
    quad(walls, [[side * x, foot, z0], [side * x, foot, z1], [side * x, head, z1], [side * x, head, z0]], [-side, 0, 0]);
    const z = side < 0 ? z0 : z1;
    quad(walls, [[-x, foot, z], [x, foot, z], [x, head, z], [-x, head, z]], [0, 0, -side]);
    // The strip in its channel, and the hatch's rim over it.
    cube(steel, 0.03, 0.07, z1 - z0, side * (x - 0.015), strip, middle);
    cube(steel, x * 2 - 0.06, 0.07, 0.03, 0, strip, z - side * 0.015);
    const [low, high, by, off] = [strip - 0.015, strip + 0.015, side * (x - 0.032), z - side * 0.032];
    quad(lit, [[by, low, z0 + 0.05], [by, low, z1 - 0.05], [by, high, z1 - 0.05], [by, high, z0 + 0.05]], [-side, 0, 0]);
    quad(lit, [[0.05 - x, low, off], [x - 0.05, low, off], [x - 0.05, high, off], [0.05 - x, high, off]], [0, 0, -side]);
    cube(steel, 0.05, 0.05, z1 - z0, side * (x - 0.025), head - 0.025, middle);
    cube(steel, x * 2 - 0.1, 0.05, 0.05, 0, head - 0.025, z - side * 0.025);
    rod(steel, [side * 0.212, 3.2, 0.007], [side * 0.212, head - 0.1, 0.007], 0.014, 12);
    cube(steel, 0.025, 0.025, 0.007 - z0, side * 0.212, 3.86, (0.007 + z0) / 2);
  }
  for (let y = 3.504; y < head - 0.12; y += 0.297) rod(steel, [-0.212, y, 0.007], [0.212, y, 0.007], 0.012, 10);
  quad(lid, [[-x, head, z0], [x, head, z0], [x, head, z1], [-x, head, z1]], [0, -1, 0]);
  for (const side of [-0.24, 0.24]) cube(steel, 0.05, 0.03, z1 - z0 - 0.1, side, head - 0.015, middle);
  cube(steel, 0.25, 0.014, 0.018, 0, head - 0.07, middle);
  rod(steel, [0, head, middle], [0, head - 0.08, middle], 0.02, 12);
  mesh(root, walls, lined, 'roci-way-walls');
  mesh(root, lid, std('#5C727B', { rough: 0.6, metal: 0.2, emissive: '#1B2F36' }), 'roci-way-lid');
  const metal = std('#8FA0A8', { rough: 0.4, metal: 0.5, emissive: '#16262C', flat: false });
  mesh(root, steel, metal, 'roci-way-steel');
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 6, 16).rotateX(Math.PI / 2), metal);
  wheel.position.set(0, head - 0.07, middle);
  root.add(wheel);
  mesh(root, lit, lamp, 'roci-way-strip');
  return lined;
}

export function build({ zones, parts }) {
  const zone = zones.engineering;
  const model = deckModel(zone, BYTES, { at: ENGINEERING.at, maps: MAPS, paint: PAINT, gain: { lampRing: 2.2 } });
  const { root, materials } = model;
  const own = { model, burnAt: null, lights: roomLamps(zone, ENGINEERING.at, ROOM_LAMPS), glows: glowing(materials, BATTLE), ring: materials.lampRing, ringRest: materials.lampRing.color.clone() };
  own.glows.push(...glowing({ way: wayUp(root, materials.lampPilot) }, BATTLE));
  own.jacket = Object.keys(JACKET).map((name) => materials[name]);
  const round = globalThis.document ? canvasTex(512, 256, surroundings) : null;
  if (round) round.mapping = THREE.EquirectangularReflectionMapping;
  for (const material of own.jacket) Object.assign(material, { envMap: round, envMapIntensity: MIRROR, vertexColors: false });
  parts.spine.lights.engineering = own.lights;      // spine.js's idle gives them the ship's cast with every other deck's
  own.monitor = livePane(root, GLASS, readings(TITLE, 'CONTAINMENT NOMINAL'), { off: 0.004, ppm: 1100 });
  hitBox(root, 'roci-reactor-status', 0.4, 0.45, 0.4, ...GLASS.point(0.5, 0.5));
  hitBox(root, 'roci-engineering-up', 0.6, 1.9, 0.16, 0, 1.3, 0);
  return own;
}

export const controls = [
  { id: 'engineering-up', part: 'roci-engineering-up', kind: 'ladder', act: 'go', label: 'Climb up to the machine shop', to: SHOP.fromBelow },
  {
    id: 'reactor-status', part: 'roci-reactor-status', kind: 'button', label: 'Reactor: check containment',
    move(p, own, state) {
      if (p === 1) redraw(own?.monitor, readings(TITLE, state.on ? 'SELF-CHECK PASSED' : 'CONTAINMENT NOMINAL', state.on));
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.lights) return;
  const cast = castOf(t, own, drive);
  lit(own, cast, (i) => WHITE.includes(i));
  for (const material of own.jacket) material.envMapIntensity = cast.battle ? 0.3 * MIRROR : MIRROR;  // the cyan it shows is out at battle stations
  own.ring.color.copy(own.ringRest).multiplyScalar(0.87 + 0.13 * Math.sin(t * 1.4));
}
