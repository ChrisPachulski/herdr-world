// Duck Dodgers' ship's kit: the palette read off the series' frames, the shared materials, the
// lettering, and the fittings more than one part draws with. Every part of the ship and its rooms
// takes its colours from here.
//
// The series draws clean cel colour with dark blue ink and a soft transition into shade. `cel`
// supplies the shade and `inked` supplies the outline. Outside, a pale silver-grey body trimmed
// in teal, white nacelles with a pink rim, cream lamps and ports, purple-blue windows and small
// navigation lights. Inside, the bridge is teal and blue-green under a deep blue shadow,
// lime-green glass, pink, red and orange lights; each room off it has its own wash: the
// transporter room and the briefing room green, the port bay passage blue, the cargo hold
// yellow, the energy core yellow-green.
import { THREE, std, basic, ink } from '../../../storyboard/rig.js';
import { BRIDGE } from './plan.js';

///////////////
// Palette
///////////////

export const PAL = {
  // The hull (01, 02, 06, 07, 09, 11, 12)
  hull: '#D9DBD8',                                  // the silver-grey body, lit
  hullShade: '#9EA3A6',                             // its shade, cool
  ink: '#1B2A55',                                   // the dark blue ink line round every shape
  teal: '#0F93B2',                                  // the top stripe, the canopies' trim, the turret's cap
  tealDeep: '#0B5465',                              // the flank band, the panels along the back and belly
  tealPale: '#8FE3EA',                              // the pylons' upper face, the nacelles' panels
  tealBand: '#016D7E',                              // the pylons' darker band
  tealFlank: '#126A7C',                             // the flank band, deep teal as 01, 12 show it under the world's light
  pod: '#A6C2C2',                                   // the fin's grey-teal teardrop pod (02)
  white: '#F4F5F2',                                 // the nacelles, the turret's ball
  pink: '#D9A6CC',                                  // the rim round each nacelle's bowl
  amber: '#F2B13A',                                 // each nacelle's glowing bowl, lit
  amberDeep: '#3B2C26',                             // the same, cold: a dark intake
  violet: '#C9B8FF',                                // the nacelle flame
  violetWhite: '#F4F0FF',                           // its core
  window: '#5C53D4',                                // the nacelles' square windows
  windowDark: '#2C2771',
  cream: '#D4E4B4',                                 // the portholes and the flank lamps, lit
  creamLit: '#F4FFD2',                              // the canopies' ovals lit
  green: '#17C02E',                                 // the flank light and the nacelle face light
  slot: '#05070C',                                  // the flank slot's black
  tube: '#5C6E86',                                  // the grey tube in the slot
  steel: '#2C5D8F',                                 // the small swept fins' steel blue
  steelLight: '#4F86BD',
  hatch: '#0B112F',                                 // the turret's square hatch
  beam: '#7FF2FF',                                  // the cyan weapon beam
  // The bridge (14 to 33, 41 to 44)
  floor: '#4A8A8C',                                 // the speckled grey-teal floor
  floorLit: '#8EE0C8',                              // where the centre light falls on it (16)
  inlay: '#153A53',                                 // the dark inlaid outline and the line to the door
  wall: '#285B83',                                  // the blue walls and rear wall
  wallDeep: '#113455',                              // their shadow
  ceiling: '#071028',                               // the dark ribbed ceiling panels
  ceilingLit: '#36D0C8',                            // the ceiling panel lit pale cyan (42, 43)
  frame: '#123A6E',                                 // the window's frame and struts
  frameLit: '#4E8FB8',                              // their lit edge
  console: '#1F3D57',                               // the console's dark slate (29, 32)
  consoleTop: '#24505E',                            // its slate-teal desk
  consoleDark: '#0A1C2C',                           // its kick and recesses
  cone: '#2E7D61',                                  // the green cones by the door, speckled
  coneRing: '#1E5E8E',                              // their teal-blue rings
  door: '#307D87',                                  // the rear door's teal leaves (19)
  disc: '#124E73',                                  // the darker blue disc across the split (19)
  chair: '#0F978C',                                 // the captain's chair, teal
  chairDeep: '#0B6E70',                             // its shade
  plinth: '#123A4A',                                // its dark stepped plinth
  stand: '#1D6682',                                 // the stands' sloped panels
  standPost: '#0B1A22',
  mushroom: '#3C9092',                              // the mushroom-cap lamps
  lime: '#67D554',                                  // the green ribbed domes, the screens' green
  limeLit: '#B6F07A',
  screenGreen: '#8FDD5E',                           // the crosshair, strip, grid and radar screens
  orange: '#E0612E',                                // the two orange domes with a cross
  red: '#E82A0F',                                   // red buttons and lights
  pinkLight: '#FE80BF',                             // pink lights and tabs
  magenta: '#D93AC8',                               // the row of magenta buttons, the triangle lamps
  yellow: '#FFE45A',                                // the radar dome's starburst
  screenFrame: '#14202E',                           // the viewscreen's heavy frame
  screenRim: '#79DABC',                             // its cyan rim
  screenGrey: '#C6BFB7',                            // its black-and-white picture
  space: '#24569B',                                 // space through the window (32)
  // The rooms off the bridge
  passage: '#2A8C8C',                               // the teal passage behind the door (18)
  passageDeep: '#0B4A4E',
  transporter: '#5B9177',                           // the transporter room's green (36)
  transporterDeep: '#2D3D41',
  glass: '#9FE0B0',                                 // the bell and the capsules
  bead: '#E4F49A',                                  // the lit beads
  transporterBeam: '#D6FFB8',                      // the wash and the rings at the beam pads
  briefing: '#30745B',                              // the briefing room's green (34, 35)
  briefingDeep: '#1C3D36',
  portbay: '#4982C7',                               // the port bay passage's blue (38)
  portbayDeep: '#284085',
  portbayLight: '#7FB2EA',
  cargo: '#B8C340',                                 // the cargo hold's yellow riveted wall (39)
  cargoDeep: '#6E7524',
  cargoFrame: '#B2561A',                            // the oval door's orange frame
  cargoGlass: '#8DB6C4',
  coreGlow: '#D8FF6A',                              // the energy core's crystal (37)
  coreWash: '#9DD016',
  coreColumn: '#0B4A22',
};

// Hand-lettered signs, as the series letters CARGO HOLD and PORT BA...: tall narrow capitals.
export const HAND = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// What the world paints the ship with where it draws it itself: the silver-grey body, teal trim.
export const PAINT = { hull: PAL.hull, plate: PAL.tealDeep, dark: PAL.ink, rough: 0.6, metal: 0 };

///////////////
// Numbers
///////////////

export const TAU = Math.PI * 2;
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
// 0 to 1 as p goes from a to b, eased.
export const ramp = (p, a, b) => smooth((p - a) / (b - a));
// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
// A point at a bearing (atan2(x, z)) and radius about [x, z], at height y.
export const polar = (bearing, r, y = 0, at = [0, 0]) => [at[0] + r * Math.sin(bearing), y, at[1] + r * Math.cos(bearing)];

///////////////
// Materials
///////////////

// A shadow and a lit plateau with a short rolloff where they meet.
let tones = null;
function toneMap() {
  if (tones) return tones;
  const values = [122, 122, 122, 148, 197, 242, 255, 255];
  const colors = new Uint8Array(values.flatMap((value) => [value, value, value, 255]));
  tones = new THREE.DataTexture(colors, values.length, 1, THREE.RGBAFormat);
  tones.minFilter = THREE.LinearFilter;
  tones.magFilter = THREE.LinearFilter;
  tones.generateMipmaps = false;
  tones.needsUpdate = true;
  return tones;
}

// A flat cel colour with a soft two-tone shade, made once for each colour and option.
const cels = new Map();
export function cel(color, { map = null, side = THREE.FrontSide, emissive = null, opacity } = {}) {
  const key = `${color}|${map?.uuid ?? ''}|${side}|${emissive ?? ''}|${opacity ?? ''}`;
  if (cels.has(key)) return cels.get(key);
  const material = new THREE.MeshToonMaterial({
    color,
    map,
    gradientMap: toneMap(),
    side,
    emissive: emissive ?? 0x000000,
    transparent: opacity !== undefined,
    opacity: opacity ?? 1,
  });
  cels.set(key, material);
  return material;
}

// Something that gives its own light: a lamp, a lit screen, a glowing dome.
export const lit = (color, o = {}) => basic(color, { fog: false, ...o });

// The dark blue ink line round a shape, the series' outline: an inverted shell `thick` metres out.
export function inked(mesh, thick = 0.03) {
  return ink(mesh, thick, PAL.ink);
}

// A speckled surface, as the series paints its floors, cones and the chair's upholstery: `base`
// flecked with `fleck`, tiled `repeat` times. Made once for each.
const speckles = new Map();
export function speckle(base, fleck, repeat = 4, density = 0.06) {
  const key = `${base}|${fleck}|${repeat}|${density}`;
  if (speckles.has(key)) return speckles.get(key);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext('2d');
  pen.fillStyle = base;
  pen.fillRect(0, 0, size, size);
  pen.fillStyle = fleck;
  const count = Math.round(size * size * density * 0.05);
  for (let i = 0; i < count; i += 1) {
    pen.globalAlpha = 0.18 + 0.35 * hash(i * 3 + 3);
    pen.fillRect(Math.floor(hash(i * 3 + 1) * size), Math.floor(hash(i * 3 + 2) * size), 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  speckles.set(key, texture);
  return texture;
}

// The materials the rooms share, made once.
let shared = null;
export function mats() {
  if (shared) return shared;
  shared = {
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
    ink: lit(PAL.ink),
    bridgeFloor: cel('#FFFFFF', { map: speckle(PAL.floor, '#B8F0F0', 6) }),
    wall: cel(PAL.wall),
    ceiling: cel(PAL.ceiling, { side: THREE.DoubleSide }),
    passage: cel(PAL.passage),
    transporter: cel(PAL.transporter),
    briefing: cel(PAL.briefing),
    portbay: cel(PAL.portbay),
    cargo: cel(PAL.cargo),
    core: cel(PAL.coreWash),
    glass: lit(PAL.space, { opacity: 0.12, side: THREE.DoubleSide }),
    lamp: lit('#E8FFF6'),
  };
  return shared;
}

// A placeholder material, the plain grey a part's floor and ceiling are blocked out in until the
// part is built.
let grey = null;
export const blockGrey = () => {
  grey ??= std('#7C8A92', { rough: 0.9 });
  return grey;
};

///////////////
// Fittings
///////////////

// The same material shaded smoothly, for the round fittings: a room's own may be drawn flat-faced,
// which shows every side of a tube. Made once for each; its colour and light are the original's.
const smoothOnes = new WeakMap();
function smoothShaded(material) {
  if (!material.flatShading) return material;
  if (!smoothOnes.has(material)) {
    const round = material.clone();
    round.flatShading = false;
    smoothOnes.set(material, round);
  }
  return smoothOnes.get(material);
}

// The side of a stub, a rod shorter than it is thick, along y about the origin: open at both ends,
// each rim rolled over inside the stub's own length and radius.
function stubSide(r, length, around) {
  const roll = Math.min(r * 0.16, length * 0.3);
  const rim = [0, 1, 2, 3].map((i) => (i * Math.PI) / 6);
  const at = (a, end) => new THREE.Vector2(r - roll + roll * Math.cos(a), end * (length / 2 - roll + roll * Math.sin(a)));
  return new THREE.LatheGeometry([...rim.toReversed().map((a) => at(a, -1)), ...rim.map((a) => at(a, 1))], around);
}

// A round rod from a to b in the parent's own coordinates, radius r, at least `around` sides: a
// thin wire has ten, anything thicker enough that its outline reads as round.
const UP = new THREE.Vector3(0, 1, 0);
export function rod(parent, a, b, r, material, around = 8) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const length = along.length();
  const sides = Math.max(around, r < 0.015 ? 10 : r < 0.06 ? 20 : 28);
  const geometry = length < r * 2 ? stubSide(r, length, sides) : new THREE.CylinderGeometry(r, r, length, sides, 1, true);
  const mesh = new THREE.Mesh(geometry, smoothShaded(material));
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, along.normalize());
  parent.add(mesh);
  return mesh;
}

// A torus lying in its own xy plane at [x, y, z], at least `radial` sides to its tube and `around`
// round it.
export function ring(parent, radius, tube, material, x, y, z, radial = 6, around = 24) {
  const geometry = new THREE.TorusGeometry(radius, tube, Math.max(radial, 8), Math.max(around, radius < 0.2 ? 28 : 64));
  const mesh = new THREE.Mesh(geometry, smoothShaded(material));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// An undrawn target to point at: boxes [w, h, d, x, y, z] in a group named `name`, placed at the
// first box's middle. A click on any of them is a click on the thing it stands for.
export function pick(parent, name, boxes) {
  const group = new THREE.Group();
  group.name = name;
  const [, , , ox, oy, oz] = boxes[0];
  group.position.set(ox, oy, oz);
  for (const [w, h, d, x, y, z] of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats().hidden);
    mesh.position.set(x - ox, y - oy, z - oz);
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

// A curved wall seen from inside: an open cylinder of radius r about [x, z] from y0 to y1, between
// bearings a0 and a1 (atan2(x, z)). Its faces point outward, so it takes a material drawn on its
// back side (cel(color, { side: THREE.BackSide })) to be seen from inside.
export function wallArc(parent, at, r, y0, y1, a0, a1, material, segments = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, segments, 1, true, a0, a1 - a0), material);
  mesh.position.set(at[0], (y0 + y1) / 2, at[1]);
  parent.add(mesh);
  return mesh;
}

// The floor of one walkable shape of the plan, drawn at its height: a circle, a ring, or a rect
// (paths and polygons are a part's own). `lift` raises it; `down` turns it to face down, as a
// ceiling at that height.
export function floorOf(parent, shape, material, { lift = 0, down = false } = {}) {
  // Circles and rings are drawn a little past their edges, so the straight sides of the drawn
  // polygon never fall inside the walkable round edge: well past on a deck, only by the polygon's
  // own shortfall on a raised step or pad, which must not overhang the floor round it.
  const past = (shape.y ?? 0) > 0 ? 0.004 : 0.06;
  let geometry = null;
  if (shape.kind === 'circle') geometry = new THREE.CircleGeometry(shape.r + past, 48);
  else if (shape.kind === 'ring') {
    // The ring's angles run round its own plane, which turning it up or down maps onto bearings
    // one way or the other.
    const whole = shape.a0 === undefined;
    const start = down ? Math.PI / 2 - shape.a1 : shape.a0 - Math.PI / 2;
    geometry = new THREE.RingGeometry(Math.max(0, shape.r0 - past), shape.r1 + past, 48, 1, whole ? 0 : start, whole ? TAU : shape.a1 - shape.a0);
  } else if (shape.kind === 'rect') geometry = new THREE.PlaneGeometry(shape.half[0] * 2, shape.half[1] * 2);
  if (!geometry) return null;
  geometry.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(shape.at[0], (shape.y ?? 0) + lift, shape.at[1]);
  if (shape.kind === 'rect') mesh.rotation.y = shape.turn ?? 0;
  parent.add(mesh);
  return mesh;
}

// A part's placeholder for one area until the part is built: the area's floor, a ceiling over it
// at `high`, and a ring of lamps hung just under the ceiling, well clear of a standing eye. It
// keeps the plan walkable and the check able to count the room; the part replaces it.
export function blockout(zone, area, high = 2.9) {
  const group = new THREE.Group();
  group.name = `dodgers-blockout-${area.id}`;
  zone.add(group);
  for (const shape of area.shapes) {
    floorOf(group, shape, blockGrey());
    floorOf(group, { ...shape, y: 0 }, mats().ceiling, { lift: high, down: true });
  }
  const [first] = area.shapes;
  const [cx, cz] = first.at;
  const reach = first.kind === 'rect' ? Math.min(...first.half) * 0.6 : (first.r ?? first.r1) * 0.5;
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mats().lamp);
    lamp.position.set(cx + reach * Math.sin(a), high - 0.25, cz + reach * Math.cos(a));
    group.add(lamp);
  }
  return group;
}

// The bridge's console ring's front face at a bearing, for the parts that place things on it.
export const consoleAt = (bearing, y = BRIDGE.console.top) => polar(bearing, BRIDGE.console.r0, y);

///////////////
// Lettering
///////////////

// Hand-lettered capitals on a sign: `size` in pixels, ink-coloured unless told.
export function hand(pen, words, x, y, size, { fill = PAL.ink, align = 'center', base = 'middle', weight = 600 } = {}) {
  pen.font = `${weight} ${Math.round(size)}px ${HAND}`;
  pen.textAlign = align;
  pen.textBaseline = base;
  pen.fillStyle = fill;
  pen.fillText(words, x, y);
}
