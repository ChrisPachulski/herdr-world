// Lower deck of Slave I: the ramp's rounded vestibule, passage and passenger hold.
// The floor and controls stay registered to plan.js. The DK cutaway places the hold
// below the cockpit. The interior fittings use the generated hold cutaway where the
// footage stops at the door.
import { THREE, std, sign, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, LAYOUT, LADDER, CAGE_DOOR, BUNK, DOOR, HOLD_Y, DECK, tread } from './plan.js';
import { LAMP, lit, hash, flicker, surfaces, barReadout, bin, quad, block, cube, bar, lampRow, mesh, unit } from './kit.js';

export const AREAS = ALL_AREAS.hold;
export const DOORWAYS = ALL_DOORWAYS.hold;

///////////////
// Measurements
///////////////

const TAU = Math.PI * 2;
const Y = HOLD_Y;                                   // the floor of all three
const VEST = LAYOUT.vestibule;                      // inside the doorway
const PASS = LAYOUT.passage;
const HOLD = LAYOUT.hold;
// The passage's ceiling plate is built a little over the plan's, which is the walking eye's own
// height (HOLD_Y + 1.7): its ribs and pipes hang under it, close over the head.
const LOW = Math.max(PASS.ceiling, Y + 2.0);
const HATCH = {                                     // the hatch in the hold's ceiling, from the aft wall to the cockpit floor's opening
  x: [LAYOUT.ladder.hatch.at[0] - LAYOUT.ladder.hatch.half[0], LAYOUT.ladder.hatch.at[0] + LAYOUT.ladder.hatch.half[0]],
  z: [HOLD.z[0], LAYOUT.ladder.hatch.at[1] + LAYOUT.ladder.hatch.half[1]],
  floor: LAYOUT.ladder.hatch.at[1] - LAYOUT.ladder.hatch.half[1],
};
const CAGES = LAYOUT.cages;
const SLAB = LAYOUT.carbonite;
const LOCKER = LAYOUT.locker;
const CHARGES = LAYOUT.charges;
const BED = LAYOUT.bunk;
const CELL = { wide: CAGE_DOOR.shut.half[1] * 2, open: -Math.PI / 2 };  // the middle cage's door: its width from the hinge, and how far it swings
const GREEN = '#4BFF7A';                            // a lamp that says all is well

// The cubic ease the cabin moves the doors by.
const ease = (a) => (a < 0.5 ? 4 * a ** 3 : 1 - (-2 * a + 2) ** 3 / 2);

///////////////
// Shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing, uv = () => [0, 0]) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const [p, q, r] = dot(n, facing) >= 0 ? [a, b, c] : [a, c, b];
  const out = dot(n, facing) >= 0 ? n : n.map((v) => -v);
  for (const point of [p, q, r]) {
    into.position.push(...point);
    into.normal.push(...out);
    into.uv.push(...uv(point));
  }
}

// A closed drum from a to b: `sides` faces round it, a flat at the top when `phase` is half a side,
// and a cap at each end.
function drum(into, a, b, r, sides = 8, phase = 0) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const ring = (c, k) => {
    const t = phase + (k / sides) * TAU;
    return [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  };
  for (let k = 0; k < sides; k += 1) {
    const t = phase + ((k + 0.5) / sides) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    quad(into, [ring(a, k), ring(b, k), ring(b, k + 1), ring(a, k + 1)], out);
    tri(into, b, ring(b, k), ring(b, k + 1), axis);
    tri(into, a, ring(a, k), ring(a, k + 1), axis.map((v) => -v));
  }
}

// Upright walls: across the ship at z, and along it at x, their faces toward `facing`; a ceiling
// facing down and a floor facing up.
const across = (into, z, x0, x1, y0, y1, facing) => quad(into, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, facing]);
const along = (into, x, z0, z1, y0, y1, facing) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0]);
const overhead = (into, y, x0, x1, z0, z1) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, -1, 0]);
const floor = (into, y, x0, x1, z0, z1) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0]);

// A box standing `deep` proud of the side wall at x = s * wall (s 1 to port, -1 to starboard),
// from y0 to y1 and z0 to z1, open against the wall.
function onWall(into, s, wall, deep, [y0, y1], [z0, z1]) {
  cube(into, [s * (wall - deep / 2), (y0 + y1) / 2, (z0 + z1) / 2], [deep, y1 - y0, z1 - z0], [s > 0 ? '+u' : '-u']);
}
// The same off an end wall at z, standing out toward `dir` (1 toward +z).
function onEnd(into, z, dir, deep, [x0, x1], [y0, y1]) {
  cube(into, [(x0 + x1) / 2, (y0 + y1) / 2, z + (dir * deep) / 2], [x1 - x0, y1 - y0, deep], [dir > 0 ? '-w' : '+w']);
}

// A row of lamps in a dark slot on a wall facing `facing`, from a to b, a little proud of it.
function lampSlot(into, colour, a, b, n, size, facing) {
  const out = unit(facing);
  const along = unit(sub(b, a));
  const across = unit(cross(out, along));
  const mid = [0, 1, 2].map((d) => (a[d] + b[d]) / 2 + out[d] * 0.006);
  const long = Math.hypot(...sub(b, a)) / 2 + size;
  block(into.black, mid, [along, across, out], [long, size, 0.006], ['-w']);
  lampRow(into[colour], [0, 1, 2].map((d) => a[d] + out[d] * 0.012), [0, 1, 2].map((d) => b[d] + out[d] * 0.012), n, size, facing, 0.008);
}

// Louvres on a wall facing `facing` ([+-1, 0, 0] or [0, 0, +-1]): a plate with `n` dark slots,
// upright or lying.
function louvre(into, at, facing, w, h, n, upright) {
  const out = unit(facing);
  const side = [-out[2], 0, out[0]];
  const axes = [side, [0, 1, 0], out];
  block(into.plate, at, axes, [w / 2, h / 2, 0.008], ['-w']);
  for (let k = 0; k < n; k += 1) {
    const f = (k + 0.5) / n - 0.5;
    const c = [0, 1, 2].map((d) => at[d] + out[d] * 0.01 + (upright ? side[d] * f * w * 0.86 : 0) + (upright ? 0 : (d === 1 ? f * h * 0.86 : 0)));
    block(into.black, c, axes, upright ? [w * 0.028, h * 0.42, 0.003] : [w * 0.42, h * 0.03, 0.003], ['-w']);
  }
}

// Small red lights on a wall facing `facing`.
function pins(into, points, facing) {
  const out = unit(facing);
  const side = [-out[2], 0, out[0]];
  for (const p of points) block(into.redLamp, p.map((v, d) => v + out[d] * 0.005), [side, [0, 1, 0], out], [0.011, 0.011, 0.005], ['-w']);
}

// A blaster rifle standing on its butt at `b` (its own group's coordinates), barrel up.
function rifle(into, b) {
  const [x, y, z] = b;
  cube(into.rifle, [x, y + 0.13, z], [0.04, 0.26, 0.045]);
  cube(into.rifle, [x, y + 0.47, z], [0.055, 0.42, 0.05]);
  cube(into.rifle, [x + 0.045, y + 0.38, z], [0.05, 0.1, 0.03]);
  cube(into.rifle, [x - 0.045, y + 0.56, z], [0.05, 0.1, 0.028]);
  bar(into.steel, [x, y + 0.68, z], [x, y + 1.12, z], 0.012, 6);
  drum(into.rifle, [x + 0.05, y + 0.48, z], [x + 0.05, y + 0.68, z], 0.016, 6);
  drum(into.steel, [x, y + 1.08, z], [x, y + 1.15, z], 0.018, 6);
}

// A named group at [x, y, z], for a control to point at.
function part(parent, name, at = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// A point light with its fitting's lens, kept so idle() can make it stutter now and then.
function lamp(g, own, into, colour, intensity, reach, at, size, seed) {
  cube(into.gunmetal, [at[0], at[1] + 0.03, at[2]], [size[0] + 0.08, 0.06, size[1] + 0.08]);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(size[0], 0.016, size[1]), lit(colour));
  lens.position.set(at[0], at[1] - 0.008, at[2]);
  lens.userData.colour = new THREE.Color(colour);
  g.add(lens);
  const light = new THREE.PointLight(colour, intensity, reach, 1.6);
  light.position.set(at[0], at[1] - 0.2, at[2]);
  g.add(light);
  own.lamps.push({ light, base: intensity, lens, seed });
}

// A drawn face that shows its own light: a readout or a panel of keys, facing `yaw`.
function screen(parent, w, h, draw, at, yaw, ppm = 420) {
  const [x, y, z] = at;
  return sign(parent, w, h, draw, { x, y, z, ry: yaw, ppm });
}

///////////////
// Drawn faces
///////////////

// The door's control: a dark face, two red readouts and a block of dark keys round the button.
function doorPanel(pen, w, h) {
  pen.fillStyle = '#15191D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3B444D';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.03, h * 0.02, w * 0.94, h * 0.96);
  barReadout(pen, w * 0.12, h * 0.07, w * 0.76, h * 0.07, 0.65, 12);
  barReadout(pen, w * 0.12, h * 0.17, w * 0.76, h * 0.07, 0.3, 12);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      pen.fillStyle = '#2A3036';
      pen.fillRect(w * (0.14 + c * 0.26), h * (0.66 + r * 0.1), w * 0.2, h * 0.075);
      pen.fillStyle = 'rgba(160, 172, 184, 0.35)';
      pen.fillRect(w * (0.14 + c * 0.26), h * (0.66 + r * 0.1), w * 0.2, h * 0.012);
    }
  }
}

// The slab's readout: a slow red trace of the life held in it, and the levels it keeps, filling
// as a check runs (`p`, 0 to 1, or null when no check is running).
function slabReadout(pen, w, h, p = null) {
  pen.fillStyle = '#0D0B0B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A2A26';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92);
  pen.strokeStyle = 'rgba(255, 60, 40, 0.25)';
  pen.lineWidth = 1;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.05, h * (k / 6));
    pen.lineTo(w * 0.55, h * (k / 6));
    pen.stroke();
  }
  pen.strokeStyle = LAMP.red;
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.beginPath();
  const reach = p === null ? 1 : Math.max(0.04, p);
  const steps = Math.max(2, Math.round(80 * reach));
  for (let i = 0; i <= steps; i += 1) {
    const u = i / 80;
    const beat = (u * 2.5) % 1;
    const y = beat > 0.45 && beat < 0.55 ? -Math.sin(((beat - 0.45) / 0.1) * Math.PI) * 0.3 : 0;
    const x = w * 0.06 + w * 0.48 * u;
    if (i) pen.lineTo(x, h * (0.55 + y));
    else pen.moveTo(x, h * (0.55 + y));
  }
  pen.stroke();
  const levels = [0.62, 0.48, 0.8];
  levels.forEach((level, k) => barReadout(pen, w * 0.6, h * (0.14 + k * 0.27), w * 0.35, h * 0.18, p === null ? level : level * Math.min(1, p * 1.2), 10));
}

// The charges' arming panel: three rows of dark keys and a red readout over them.
function armingPanel(pen, w, h) {
  pen.fillStyle = '#14181C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A424A';
  pen.lineWidth = h * 0.03;
  pen.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h * 0.94);
  barReadout(pen, w * 0.06, h * 0.1, w * 0.88, h * 0.16, 0.55, 18);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const x = w * (0.07 + c * 0.148);
      const y = h * (0.38 + r * 0.19);
      pen.fillStyle = '#262C32';
      pen.fillRect(x, y, w * 0.12, h * 0.14);
      pen.fillStyle = r === 0 && c < 2 ? '#B8281A' : 'rgba(150, 162, 174, 0.3)';
      pen.fillRect(x, y, w * 0.12, h * 0.025);
    }
  }
}

// Folded sheet with scuffed fasteners. The same wear is visible on the floor grates,
// structural ribs and hand-height service covers.
function sheet(pen, w, h, colour, slots = 0) {
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, w * 0.35, h);
  shade.addColorStop(0, 'rgba(213,186,156,0.13)');
  shade.addColorStop(0.48, 'rgba(35,28,25,0.09)');
  shade.addColorStop(1, 'rgba(26,21,18,0.28)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = 2;
  pen.strokeStyle = 'rgba(10,12,13,0.6)';
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.strokeStyle = 'rgba(198,173,143,0.31)';
  pen.strokeRect(5, 5, w - 10, h - 10);
  for (let i = 0; i < 780; i += 1) {
    const x = w * hash(i, 58);
    const y = h * hash(i, 61);
    pen.fillStyle = i % 4 ? 'rgba(11,13,12,0.14)' : 'rgba(199,186,169,0.18)';
    pen.fillRect(x, y, 0.5 + 2.7 * hash(i, 62), 0.5 + 1.9 * hash(i, 63));
  }
  for (let i = 0; i < slots; i += 1) {
    const x = w * (0.08 + 0.84 * i / slots);
    pen.fillStyle = '#211F1E';
    pen.fillRect(x, h * 0.08, w * 0.58 / slots, h * 0.84);
    pen.fillStyle = '#726457';
    pen.fillRect(x + w * 0.58 / slots, h * 0.08, 1.5, h * 0.84);
    for (const f of [0.32, 0.68]) {
      pen.fillStyle = '#4B423B';
      pen.fillRect(x, h * f, w * 0.58 / slots + 1, 2);
    }
  }
  for (const x of [11, w - 11]) {
    for (const y of [11, h - 11]) {
      pen.fillStyle = '#222123';
      pen.fillRect(x - 3, y - 3, 6, 6);
      pen.fillStyle = '#9B8D7E';
      pen.fillRect(x - 2, y - 2, 4, 2);
    }
  }
}

function panelMetal(colour, slots = 0) {
  const material = std('#FFFFFF', { rough: 0.76, metal: 0.24 });
  material.map = canvasTex(256, 256, (pen, w, h) => sheet(pen, w, h, colour, slots));
  return material;
}

function carbonMetal() {
  const material = std('#5C676D', { rough: 0.79, metal: 0.39, flat: false });
  material.bumpMap = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 5400; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(55,55,55,0.38)' : 'rgba(210,210,210,0.36)';
      pen.fillRect(w * hash(i, 67), h * hash(i, 68), 1 + 2 * hash(i, 69), 1 + 2 * hash(i, 73));
    }
  });
  material.bumpMap.colorSpace = THREE.NoColorSpace;
  material.bumpScale = 0.032;
  return material;
}

function holdMaterials() {
  const S = surfaces();
  return {
    tread: panelMetal('#57524D', 29),
    deck: panelMetal('#5C5752'),
    skin: panelMetal('#48494A'),
    inset: panelMetal('#494D4D'),
    panel: panelMetal('#5C5B55'),
    gunmetal: std('#474847', { rough: 0.76, metal: 0.26 }),
    plate: std('#6C6964', { rough: 0.66, metal: 0.36 }),
    steel: std('#7A7E7F', { rough: 0.56, metal: 0.46, flat: false }),
    pipe: std('#535652', { rough: 0.64, metal: 0.34, flat: false }),
    bezel: std('#3B3835', { rough: 0.73, metal: 0.23 }),
    black: std('#242424', { rough: 0.85 }),
    mattress: std('#665E56', { rough: 0.94, flat: false }),
    cloth: std('#67604D', { rough: 0.95 }),
    harness: S.harness,
    rifle: std('#363D40', { rough: 0.58, metal: 0.36 }),
    charge: std('#777163', { rough: 0.58, metal: 0.34, flat: false }),
    brass: std('#99794C', { rough: 0.58, metal: 0.32 }),
    carbonite: carbonMetal(),
    red: S.red,
    orange: lit(LAMP.orange),
    redLamp: lit(LAMP.red),
    yellow: lit(LAMP.yellow),
    doorway: lit('#FFE1BD'),
    foot: lit('#B17D48'),
  };
}

function gather(M, keys = Object.keys(M)) {
  return Object.fromEntries(keys.map((key) => [key, bin()]));
}

const fittingsMetal = std('#FFFFFF', { rough: 0.71, metal: 0.30, flat: false });
fittingsMetal.vertexColors = true;

function fit(g, name, into, M) {
  const fittings = bin();
  const tint = [];
  for (const [key, geometry] of Object.entries(into)) {
    const material = M[key];
    if (!geometry.position.length) continue;
    if (!material.isMeshStandardMaterial || material.map || material.bumpMap || key === 'steel' || key === 'mattress') {
      mesh(g, geometry, material, `${name}-${key}`);
      continue;
    }
    for (let i = 0; i < geometry.position.length; i += 3) {
      fittings.position.push(geometry.position[i], geometry.position[i + 1], geometry.position[i + 2]);
      fittings.normal.push(geometry.normal[i], geometry.normal[i + 1], geometry.normal[i + 2]);
      fittings.uv.push(0, 0);
      tint.push(material.color.r, material.color.g, material.color.b);
    }
  }
  const assembled = mesh(g, fittings, fittingsMetal, `${name}-fittings`);
  assembled?.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
}

function tally(root) {
  let triangles = 0;
  root.traverse((o) => {
    if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return triangles;
}

export function build({ scene, zones }) {
  const own = { lamps: [], spent: {}, cage: { shut: { ...CAGE_DOOR.shut }, open: { ...CAGE_DOOR.open } } };
  const M = holdMaterials();
  own.running = M.orange;
  scene.add(new THREE.HemisphereLight('#B5CBDA', '#494340', 0.83));

  const parts = [
    ['ramp', 'slave1-doorway', doorway],
    ['passage', 'slave1-passage', passage],
    ['hold', 'slave1-hold', hold],
  ];
  for (const [id, name, builder] of parts) {
    const room = part(zones[id], name);
    const into = gather(M);
    builder(room, own, into, M);
    fit(room, name, into, M);
    own.spent[id] = tally(room);
  }
  return own;
}

// Stations from the port skirting round the rounded corners and across the crown.
// The straight crown keeps full headroom over the walking line.
function section(half, top, rx, ry, z) {
  const side = (s, a) => [s * (half - rx + rx * Math.cos(a)), top - ry + ry * Math.sin(a), z];
  const arc = Array.from({ length: 7 }, (_, i) => Math.PI * i / 12);
  return [
    [-half, Y, z], ...arc.map((a) => side(-1, a)),
    ...arc.slice().reverse().map((a) => side(1, a)), [half, Y, z],
  ];
}

function lining(into, a, b) {
  for (let i = 0; i < a.length - 1; i += 1) {
    const [p, q] = [a[i], a[i + 1]];
    quad(into, [p, q, b[i + 1], b[i]], [q[1] - p[1], p[0] - q[0], 0]);
  }
}

function collar(into, inner, outer, facing) {
  for (let i = 0; i < inner.length - 1; i += 1) {
    quad(into, [inner[i], inner[i + 1], outer[i + 1], outer[i]], [0, 0, facing]);
  }
}

function arch(into, z, half, top, rx, ry, wide, edge = 0.05) {
  const front = section(half - edge, top - edge, rx, ry, z - wide / 2);
  const back = section(half - edge, top - edge, rx, ry, z + wide / 2);
  const skinFront = section(half + 0.025, top + 0.025, rx, ry, z - wide / 2);
  const skinBack = section(half + 0.025, top + 0.025, rx, ry, z + wide / 2);
  lining(into.gunmetal, front, back);
  collar(into.gunmetal, front, skinFront, -1);
  collar(into.gunmetal, back, skinBack, 1);

  const lip = section(half - edge - 0.017, top - edge - 0.017, rx, ry, z - wide / 2 - 0.009);
  const trim = section(half - edge + 0.006, top - edge + 0.006, rx, ry, z - wide / 2 - 0.009);
  collar(into.plate, lip, trim, -1);
}

function deckPanels(into, xs, zs, grates) {
  floor(into.black, Y - 0.007, xs[0], xs.at(-1), zs[0], zs.at(-1));
  for (let j = 1; j < zs.length; j += 1) {
    for (let i = 1; i < xs.length; i += 1) {
      const bin = grates(i, j) ? into.tread : into.deck;
      floor(bin, Y, xs[i - 1] + 0.009, xs[i] - 0.009, zs[j - 1] + 0.009, zs[j] - 0.009);
    }
  }
}

function wallCover(into, s, x, a, b, low, high) {
  onWall(into.bezel, s, x, 0.06, [low, high], [a, b]);
  onWall(into.panel, s, x - 0.06, 0.015, [low + 0.025, high - 0.025], [a + 0.025, b - 0.025]);
  for (const z of [a + 0.085, b - 0.085]) {
    cube(into.gunmetal, [s * (x - 0.08), high - 0.045, z], [0.034, 0.067, 0.1]);
    cube(into.plate, [s * (x - 0.101), low + 0.09, z], [0.04, 0.065, 0.045]);
  }
}

function conduit(into, points, radius) {
  for (let i = 1; i < points.length; i += 1) bar(into.pipe, points[i - 1], points[i], radius, 8);
}

function doorway(g, own, into, M) {
  const [z0, z1] = VEST.z;
  const { half: W, ceiling: top } = VEST;
  const end = section(W, top, 0.34, 0.44, z1);
  lining(into.skin, section(W, top, 0.34, 0.44, z0), end);
  deckPanels(into, [-W, -0.57, 0.57, W], [z0, -1.83, -1.21, z1], (i, j) => i === 2 && j > 1);
  cube(into.steel, [0, Y - 0.011, z0 + 0.052], [1.71, 0.023, 0.108]);

  // Narrow outer lip, inset gasket and load-bearing inner arch.
  arch(into, z0 + 0.105, W, top + 0.03, 0.33, 0.42, 0.19, 0.064);
  arch(into, z0 + 0.29, W - 0.015, top, 0.38, 0.47, 0.12, 0.066);
  const throat = passageSection(z1);
  collar(into.gunmetal, throat, end, -1);
  collar(into.gunmetal, throat, end, 1);
  arch(into, z1 + 0.01, PASS.half + 0.02, LOW + 0.012, 0.28, 0.34, 0.09, 0.043);

  // Five round amber indicators under the brow and red lenses on the jambs.
  const fascia = z0 + 0.045;
  cube(into.gunmetal, [0, top - 0.105, fascia], [0.65, 0.12, 0.082]);
  for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) {
    drum(into.bezel, [x, top - 0.105, fascia], [x, top - 0.105, fascia - 0.052], 0.042, 8);
    drum(into.orange, [x, top - 0.105, fascia - 0.052], [x, top - 0.105, fascia - 0.059], 0.027, 8);
  }
  for (const s of [-1, 1]) {
    const x = s * (W - 0.05);
    for (const y of [Y + 0.57, Y + 1.13, Y + 1.54]) {
      cube(into.bezel, [x, y, fascia + 0.01], [0.11, 0.13, 0.075]);
      drum(into.plate, [x, y, fascia - 0.021], [x, y, fascia - 0.042], 0.033, 8);
      drum(into.redLamp, [x, y, fascia - 0.041], [x, y, fascia - 0.048], 0.016, 8);
    }
    wallCover(into, s, W, -1.9, -0.7, Y + 0.1, Y + 0.63);
    conduit(into, [[s * 0.89, Y + 0.08, -1.91], [s * 0.89, Y + 0.47, -1.91],
      [s * 0.82, Y + 0.65, -1.76], [s * 0.82, Y + 0.65, -0.66]], 0.025);
    conduit(into, [[s * 0.59, 3.91, -1.86], [s * 0.63, 3.89, -1.52],
      [s * 0.57, 3.90, -1.19], [s * 0.51, 3.91, z1]], 0.029);
  }

  // Port sockets and starboard control bank.
  wallCover(into, 1, W, -1.82, -0.84, 2.67, 3.66);
  const face = W - 0.076;
  drum(into.gunmetal, [face, 3.14, -1.37], [face - 0.036, 3.14, -1.37], 0.315, 8, Math.PI / 8);
  drum(into.plate, [face - 0.036, 3.14, -1.37], [face - 0.05, 3.14, -1.37], 0.284, 8, Math.PI / 8);
  for (const dz of [-0.074, 0.074]) {
    for (const dy of [-0.155, -0.052, 0.052, 0.155]) {
      drum(into.bezel, [face - 0.05, 3.14 + dy, -1.37 + dz], [face - 0.062, 3.14 + dy, -1.37 + dz], 0.033, 8);
      drum(into.black, [face - 0.062, 3.14 + dy, -1.37 + dz], [face - 0.064, 3.14 + dy, -1.37 + dz], 0.018, 6);
    }
  }
  lampSlot(into, 'orange', [face, 3.52, -1.67], [face, 3.52, -1.06], 6, 0.036, [-1, 0, 0]);
  louvre(into, [face, 3.03, -0.99], [-1, 0, 0], 0.17, 0.5, 5, false);
  wallCover(into, -1, W, -1.54, -0.69, 2.68, 3.57);
  const starboard = -face;
  lampSlot(into, 'yellow', [starboard, 2.88, -1.29], [starboard, 3.27, -1.29], 4, 0.031, [1, 0, 0]);
  louvre(into, [starboard, 3.12, -0.96], [1, 0, 0], 0.24, 0.44, 7, false);
  pins(into, [[starboard, 3.43, -1.29], [starboard, 3.43, -1.18]], [1, 0, 0]);

  const control = part(g, 'slave1-ramp-control');
  const mount = bin();
  onWall(mount, -1, W, 0.12, [2.78, 3.44], [-1.91, -1.56]);
  mesh(control, mount, M.gunmetal, 'slave1-ramp-control-box');
  screen(control, 0.28, 0.6, doorPanel, [-W + 0.122, 3.11, -1.735], Math.PI / 2, 360);
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.068, 0.095), lit('#FF9A3A'));
  button.position.set(-W + 0.138, 3.1, -1.735);
  control.add(button);
  own.pad = button;
  own.padRest = button.position.x;
  own.sill = lit(LAMP.amber);
  const status = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.027, 0.049), own.sill);
  status.position.set(-W + 0.131, 3.24, -1.735);
  control.add(status);

  lamp(g, own, into, '#FFD1A5', 3.5, 3.0, [-0.23, top - 0.036, -1.56], [0.38, 0.075], 11);
}

const passageHalf = (z) => PASS.half + 0.035 * (z - PASS.z[0]) / (PASS.z[1] - PASS.z[0]);
const passageSection = (z) => section(passageHalf(z), LOW, 0.28, 0.34, z);

function strip(into, x, y, z, length, litFace = 'doorway') {
  cube(into.bezel, [x, y + 0.025, z], [0.135, 0.064, length + 0.10]);
  cube(into.plate, [x, y - 0.003, z], [0.11, 0.023, length + 0.036]);
  cube(into[litFace], [x, y - 0.017, z], [0.052, 0.012, length]);
  for (const d of [-1, 1]) cube(into.gunmetal, [x, y - 0.02, z + d * length * 0.39], [0.084, 0.015, 0.016]);
}

function passage(g, own, into, M) {
  const [z0, z1] = PASS.z;
  const ribs = [-0.21, 0.54, 1.35, 2.17];
  const bays = [z0, ...ribs, z1];
  deckPanels(into, [-PASS.half, -0.49, 0.49, PASS.half], [z0, -0.19, 0.56, 1.36, 2.18, z1], (i, j) => i === 2 && j !== 4);

  for (let i = 1; i < bays.length; i += 1) {
    const [a, b] = [bays[i - 1], bays[i]];
    lining(i % 2 ? into.skin : into.inset, passageSection(a), passageSection(b));
  }
  for (const z of ribs) {
    arch(into, z, passageHalf(z), LOW, 0.28, 0.34, 0.11);
    cube(into.plate, [0, Y - 0.008, z], [1.54, 0.018, 0.046]);
    for (const s of [-1, 1]) {
      cube(into.bezel, [s * 0.724, 2.18, z], [0.14, 0.33, 0.16]);
      cube(into.foot, [s * 0.65, 2.22, z], [0.012, 0.032, 0.063]);
      cube(into.plate, [s * 0.728, 3.36, z], [0.09, 0.09, 0.17]);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 2; i < bays.length - 1; i += 1) {
      const a = bays[i - 1] + 0.085;
      const b = bays[i] - 0.085;
      const wall = passageHalf(a);
      wallCover(into, s, wall, a, b, Y + 0.14, 2.62 + (i % 2) * 0.07);
      if (s === -1 || i !== 2) wallCover(into, s, wall, a, b, 2.98, 3.55);
    }
    conduit(into, [[s * 0.65, 2.75, z0], [s * 0.65, 2.75, 0.52], [s * 0.71, 2.84, 0.73],
      [s * 0.71, 2.84, 1.9], [s * 0.68, 2.76, 2.15], [s * 0.68, 2.76, z1]], 0.032);
    conduit(into, [[s * 0.43, 3.89, z0], [s * 0.45, 3.88, 0.42], [s * 0.50, 3.86, 1.12],
      [s * 0.55, 3.84, 1.72], [s * 0.50, 3.87, z1]], 0.027);
    conduit(into, [[s * 0.54, 3.85, z0], [s * 0.59, 3.81, 0.71], [s * 0.61, 3.79, 1.67],
      [s * 0.58, 3.80, z1]], 0.018);
    for (const z of [-0.15, 0.63, 1.45, 2.25]) {
      drum(into.steel, [s * 0.70, 2.8, z - 0.022], [s * 0.70, 2.8, z + 0.022], 0.046, 8);
    }
  }

  // Recessed scanner tubes and a return chute. Both stay on the far side of the skirting.
  for (const [s, z] of [[1, 0.94], [-1, 1.76]]) {
    const x = s * 0.733;
    cube(into.bezel, [s * 0.784, 3.24, z], [0.11, 0.77, 0.27]);
    drum(into.steel, [x, 2.95, z], [x, 3.53, z], 0.061, 10);
    for (const y of [3.01, 3.47]) drum(into.pipe, [x, y - 0.025, z], [x, y + 0.025, z], 0.073, 10);
    cube(into.black, [s * 0.668, 3.25, z], [0.013, 0.21, 0.055]);
    cube(into.orange, [s * 0.659, 3.25, z], [0.011, 0.14, 0.016]);
    louvre(into, [s * 0.735, 2.43, z], [-s, 0, 0], 0.26, 0.25, 5, false);
  }
  const access = part(g, 'slave1-passage-service');
  cube(into.bezel, [-0.73, 3.25, 1.01], [0.047, 0.36, 0.41]);
  screen(access, 0.35, 0.30, armingPanel, [-0.705, 3.25, 1.01], Math.PI / 2, 320);

  // Inspection hatch sunk into the walking surface.
  drum(into.bezel, [0, Y - 0.023, 1.77], [0, Y + 0.001, 1.77], 0.29, 16);
  drum(into.plate, [0, Y + 0.001, 1.77], [0, Y + 0.004, 1.77], 0.265, 16);
  drum(into.gunmetal, [0, Y + 0.004, 1.77], [0, Y + 0.009, 1.77], 0.224, 16);
  for (const z of [1.7, 1.84]) cube(into.black, [0, Y + 0.01, z], [0.12, 0.004, 0.023]);

  strip(into, 0.49, 3.85, 0.05, 0.26);
  strip(into, -0.52, 3.84, 1.88, 0.31);
  lamp(g, own, into, '#FFE1C3', 4.3, 3.8, [0.29, 3.93, 0.97], [0.104, 0.39], 17);
}

function holdSection(z) {
  return section(HOLD.half, HOLD.ceiling, 0.32, 0.30, z);
}

function hold(g, own, into, M) {
  const [z0, z1] = HOLD.z;
  const { half: W, ceiling: top } = HOLD;
  const ribs = [3.69, 4.72, 5.77, 6.7];
  const bays = [z0, ...ribs, z1];

  deckPanels(into, [-W, -1.54, -0.56, 0.56, 1.54, W],
    [z0, 3.36, 4.34, 5.31, 6.19, z1], (i, j) => (i + j) % 3 !== 0);
  cube(into.gunmetal, [0, Y - 0.008, z0 + 0.015], [1.7, 0.022, 0.074]);

  // At the hatch the crown's central strip is replaced by three panels with a slot between.
  const aft = holdSection(z0);
  const forward = holdSection(z1);
  const crown = [aft[7][0], aft[8][0]];
  for (let i = 1; i < bays.length; i += 1) {
    const a = holdSection(bays[i - 1]);
    const b = holdSection(bays[i]);
    const plate = i % 2 ? into.skin : into.inset;
    lining(plate, a.slice(0, 8), b.slice(0, 8));
    lining(plate, a.slice(8), b.slice(8));
    if (i > 1) overhead(plate, top, ...crown, bays[i - 1], bays[i]);
  }
  overhead(into.skin, top, crown[0], HATCH.x[0], z0, bays[1]);
  overhead(into.skin, top, HATCH.x[1], crown[1], z0, bays[1]);
  overhead(into.skin, top, ...HATCH.x, HATCH.z[1], bays[1]);
  collar(into.inset, passageSection(z0), aft, 1);
  collar(into.inset, passageSection(z0), aft, -1);
  const endUV = ([x, y]) => [(x + W) / (2 * W), (y - Y) / (top - Y)];
  for (let i = 0; i < forward.length; i += 1) {
    tri(into.skin, [0, 3.14, z1], forward[i], forward[(i + 1) % forward.length], [0, 0, -1], endUV);
  }
  arch(into, z0 + 0.039, passageHalf(z0), LOW, 0.28, 0.34, 0.124);
  for (const z of ribs) arch(into, z, W, top, 0.32, 0.30, 0.105, 0.055);

  for (const s of [-1, 1]) {
    onWall(into.bezel, s, W, 0.048, [Y, 2.13], [z0, z1]);
    for (const d of [0, 0.11]) {
      conduit(into, [[s * (2.29 - d), 3.97 + d * 0.34, z0], [s * (2.24 - d), 4.01, 4.0],
        [s * (2.18 - d), 4.026, 5.88], [s * (2.31 - d), 3.94, z1]], 0.023 + d * 0.06);
    }
  }
  for (const [x, z] of [[-1.21, 3.35], [-0.57, 4.4], [0.28, 5.1], [0.76, 6.35]]) {
    cube(into.bezel, [x, top - 0.032, z], [0.47, 0.07, 0.46]);
    cube(into.inset, [x, top - 0.073, z], [0.42, 0.023, 0.39]);
    for (const s of [-1, 1]) bar(into.plate, [x + s * 0.18, top - 0.092, z - 0.17], [x + s * 0.18, top - 0.092, z + 0.17], 0.012, 4);
  }

  // The guard's station and a fold-down seat sit in the recess alongside the ladder.
  const service = part(g, 'slave1-guard-station', [1.88, Y, z0]);
  const bench = gather(M, ['gunmetal', 'plate', 'steel', 'mattress', 'bezel']);
  cube(bench.gunmetal, [0, 0.44, 0.39], [0.94, 0.08, 0.37]);
  for (const x of [-0.32, 0, 0.32]) {
    pad(bench.mattress, [x, 0.498, 0.39], [0.305, 0.095, 0.36], 0.021);
  }
  for (const x of [-0.35, 0.35]) {
    bar(bench.steel, [x, 0.16, 0.09], [x, 0.43, 0.49], 0.025, 6);
    cube(bench.plate, [x, 0.22, 0.1], [0.09, 0.23, 0.043]);
  }
  cube(bench.bezel, [0.13, 1.33, 0.085], [0.55, 0.45, 0.16]);
  cube(bench.plate, [0.13, 1.33, 0.169], [0.52, 0.42, 0.045]);
  for (const x of [-0.15, 0.41]) cube(bench.gunmetal, [x, 1.27, 0.116], [0.031, 0.16, 0.088]);
  fit(service, service.name, bench, M);
  screen(service, 0.47, 0.35, armingPanel, [0.13, 1.33, 0.193], 0, 400);
  for (const [a, b] of [[-2.35, -1.62], [-1.56, -0.95]]) {
    onEnd(into.bezel, z0, 1, 0.075, [a, b], [2.15, 3.61]);
    onEnd(into.panel, z0, 1, 0.024, [a + 0.03, b - 0.03], [2.19, 3.57]);
    louvre(into, [(a + b) / 2, 2.53, z0 + 0.105], [0, 0, 1], (b - a) * 0.77, 0.33, 6, false);
  }
  pins(into, [[-1.14, 3.47, z0 + 0.102], [-1.2, 3.47, z0 + 0.102]], [0, 0, 1]);

  // Shutter and storage shelf behind the bunk, with an inset task lamp.
  onEnd(into.bezel, z1, -1, 0.095, [-1.39, 1.38], [2.61, 3.72]);
  for (let i = 0; i < 11; i += 1) {
    const y = 2.68 + i * 0.082;
    onEnd(into.gunmetal, z1 - 0.093, -1, 0.029, [-1.3, 1.29], [y, y + 0.065]);
  }
  for (const [a, b] of [[-2.3, -1.49], [1.47, 2.28]]) {
    onEnd(into.bezel, z1, -1, 0.068, [a, b], [2.23, 3.68]);
    onEnd(into.panel, z1 - 0.067, -1, 0.015, [a + 0.043, b - 0.043], [2.27, 3.64]);
    louvre(into, [(a + b) / 2, 2.51, z1 - 0.089], [0, 0, -1], 0.46, 0.28, 5, false);
  }
  cube(into.plate, [0, 3.7, z1 - 0.145], [2.71, 0.065, 0.27]);
  cube(into.bezel, [0, 3.66, z1 - 0.18], [0.54, 0.035, 0.14]);
  cube(into.doorway, [0, 3.638, z1 - 0.18], [0.42, 0.01, 0.048]);
  for (const x of [-1.19, 1.17]) cube(into.plate, [x, 3.61, z1 - 0.091], [0.08, 0.16, 0.08]);
  for (const x of [-2.38, 2.38]) {
    conduit(into, [[x, 2.14, z1 - 0.07], [x, 3.57, z1 - 0.07],
      [x * 0.94, 3.89, z1 - 0.10], [x * 0.77, 4.04, z1 - 0.14]], 0.047);
  }

  for (const [id, name, builder] of [
    ['ladder', 'slave1-ladder-bay', hatch],
    ['cells', 'slave1-cells', cages],
    ['carbonite', 'slave1-carbonite-rack', carbonite],
    ['storage', 'slave1-storage', locker],
    ['charges', 'slave1-charge-storage', charges],
    ['bunk', 'slave1-bunk-bay', bunk],
  ]) {
    const subgroup = part(g, name);
    const fittings = gather(M);
    builder(subgroup, own, fittings, M);
    fit(subgroup, name, fittings, M);
    own.spent[id] = tally(subgroup);
  }

  for (const z of [4.19, 5.23, 6.22]) strip(into, 1.66, 4.132, z, 0.27);
  strip(into, -1.7, 4.125, 3.06, 0.28);
  strip(into, -1.78, 4.125, 5.83, 0.34);
  lamp(g, own, into, '#FFE1C2', 4.1, 4.6, [0.58, 4.155, 4.09], [0.32, 0.097], 23);
  lamp(g, own, into, '#FFE6CC', 4.6, 4.8, [-0.63, 4.155, 5.71], [0.43, 0.093], 29);
  lamp(g, own, into, '#DFE6EA', 3.8, 4.3, [-1.27, 4.155, 3.76], [0.29, 0.096], 31);
}

// A cushion made from two inset faces and a raised midsection.
function pad(into, [x, y, z], [w, h, d], bevel) {
  const ring = (level, inset) => [
    [-1, -1], [-1, 1], [1, 1], [1, -1],
  ].map(([s, t]) => [x + s * (w / 2 - inset), y + level, z + t * (d / 2 - inset)]);
  const bottom = ring(-h / 2, bevel);
  const lower = ring(-h / 2 + bevel, 0);
  const upper = ring(h / 2 - bevel, 0);
  const top = ring(h / 2, bevel);
  for (const [a, b] of [[bottom, lower], [lower, upper], [upper, top]]) {
    for (let i = 0; i < a.length; i += 1) {
      const j = (i + 1) % a.length;
      const outward = [a[i][0] + a[j][0] - 2 * x, 0, a[i][2] + a[j][2] - 2 * z];
      quad(into, [a[i], a[j], b[j], b[i]], outward);
    }
  }
  quad(into, top, [0, 1, 0]);
  quad(into, bottom, [0, -1, 0]);
}

function hatch(g, own, into, M) {
  const [x0, x1] = HATCH.x;
  const [z0, z1] = HATCH.z;
  const top = HOLD.ceiling;
  const centre = (x0 + x1) / 2;
  const width = x1 - x0;
  along(into.inset, x0, z0, z1, top, DECK, 1);
  along(into.inset, x1, z0, z1, top, DECK, -1);
  across(into.inset, z1, x0, x1, top, DECK, -1);
  across(into.inset, z0, x0, x1, top, DECK, 1);
  overhead(into.gunmetal, DECK - 0.01, x0, x1, z0, HATCH.floor);
  for (const y of [top - 0.035, DECK - 0.037]) {
    cube(into.steel, [centre, y, z1 + 0.016], [width + 0.1, 0.052, 0.064]);
    for (const x of [x0 - 0.025, x1 + 0.025]) cube(into.plate, [x, y, (z0 + z1) / 2], [0.059, 0.053, z1 - z0 + 0.062]);
  }
  cube(into.bezel, [x1 + 0.094, top - 0.062, z1 - 0.16], [0.095, 0.072, 0.21]);
  cube(into.doorway, [x1 + 0.094, top - 0.100, z1 - 0.16], [0.039, 0.008, 0.128]);
  cube(into.foot, [centre, DECK - 0.052, z0 + 0.019], [0.25, 0.015, 0.025]);
  onEnd(into.bezel, z0, 1, 0.034, [x0 - 0.07, x1 + 0.08], [Y + 0.03, top]);
  onEnd(into.inset, z0 + 0.031, 1, 0.011, [x0 - 0.02, x1 + 0.016], [Y + 0.13, top - 0.12]);
  for (const y of [2.48, 3.1, 3.73]) {
    onEnd(into.gunmetal, z0 + 0.042, 1, 0.018, [x0 + 0.06, x1 - 0.06], [y, y + 0.035]);
  }

  // The rails kick forward above the top rung into the hatch opening.
  const { x, z, rails, rungs } = LAYOUT.ladder;
  const ladder = part(g, 'slave1-ladder', [x, Y, z]);
  const steps = gather(M, ['steel', 'pipe', 'plate']);
  const high = DECK - Y;
  const bend = HATCH.floor - z + 0.07;
  for (const s of [-1, 1]) {
    const rail = s * rails / 2;
    drum(steps.steel, [rail, 0.02, 0], [rail, high - 0.52, 0], 0.025, 10);
    bar(steps.steel, [rail, high - 0.52, 0], [rail, high - 0.13, bend], 0.025, 10);
    drum(steps.steel, [rail, high - 0.13, bend], [rail, high - 0.025, bend], 0.025, 10);
    cube(steps.plate, [rail, 0.015, 0], [0.095, 0.03, 0.13]);
    for (const y of [0.43, 1.81]) {
      bar(steps.pipe, [rail, y, -0.02], [rail, y, z0 - z + 0.04], 0.021, 8);
      cube(steps.plate, [rail, y, z0 - z + 0.045], [0.081, 0.11, 0.036]);
    }
  }
  for (let i = 1; i <= rungs; i += 1) {
    const y = high * i / (rungs + 1);
    const reach = Math.max(0, y - high + 0.52) / 0.39 * bend;
    drum(steps.steel, [-rails / 2, y, reach], [rails / 2, y, reach], 0.022, 8);
    for (const d of [-0.12, 0.12]) {
      bar(steps.plate, [d - 0.025, y, reach], [d + 0.025, y, reach], 0.023, 8);
    }
  }
  fit(ladder, ladder.name, steps, M);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(rails + 0.15, high, 0.13), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, high / 2, 0.03);
  hit.name = 'slave1-ladder-hit';
  ladder.add(hit);
}

function cellLeaf(into, w, high) {
  for (const z of [0.037, w - 0.037]) {
    cube(into.gunmetal, [0, high / 2, z], [0.074, high - 0.1, 0.066]);
    cube(into.plate, [-0.04, high / 2, z + 0.016], [0.01, high - 0.18, 0.018]);
  }
  for (const y of [0.09, high - 0.1]) {
    cube(into.gunmetal, [0, y, w / 2], [0.073, 0.078, w - 0.022]);
    cube(into.plate, [-0.041, y + 0.02, w / 2], [0.011, 0.015, w - 0.052]);
  }
  for (const y of [high * 0.46, high * 0.8]) cube(into.plate, [-0.017, y, w / 2], [0.038, 0.027, w - 0.12]);
  for (let i = 1; i <= 12; i += 1) {
    const z = 0.062 + (w - 0.124) * i / 13;
    bar(into.steel, [0.006, 0.12, z], [0.006, high - 0.129, z], 0.0125, 6);
  }
  for (const y of [0.33, 1.56]) {
    cube(into.plate, [-0.024, y, 0.047], [0.09, 0.14, 0.071]);
    drum(into.pipe, [-0.045, y - 0.086, 0.012], [-0.045, y + 0.086, 0.012], 0.023, 8);
  }
  cube(into.gunmetal, [-0.053, 1.02, w - 0.088], [0.066, 0.213, 0.129]);
  cube(into.plate, [-0.088, 1.02, w - 0.088], [0.018, 0.17, 0.1]);
  cube(into.bezel, [-0.1, 0.99, w - 0.075], [0.01, 0.076, 0.023]);
  for (const y of [0.951, 1.09]) cube(into.steel, [-0.101, y, w - 0.113], [0.01, 0.012, 0.012]);
}

function cages(g, own, into, M) {
  const [front, back] = CAGES.x;
  const height = CAGES.high;
  const top = Y + height;
  const depth = back - front;
  own.cageLamps = [];
  for (const z of CAGES.z) {
    cube(into.gunmetal, [front + 0.002, Y + height / 2, z], [0.117, height, 0.085]);
    cube(into.plate, [front - 0.062, Y + height / 2, z], [0.014, height - 0.12, 0.03]);
    cube(into.gunmetal, [front + 0.39, top - 0.055, z], [0.78, 0.08, 0.065]);
    cube(into.gunmetal, [front + depth / 2, Y + 0.055, z], [depth, 0.083, 0.06]);
    for (let i = 1; i <= 8; i += 1) {
      const x = front + 0.09 + 0.082 * i;
      bar(into.pipe, [x, Y + 0.1, z], [x, top - 0.11, z], 0.011, 6);
    }
  }
  for (let i = 0; i < 3; i += 1) {
    const [a, b] = [CAGES.z[i], CAGES.z[i + 1]];
    const c = (a + b) / 2;
    const fixed = i !== 1;
    cube(into.gunmetal, [front + 0.01, top + 0.016, c], [0.14, 0.104, b - a]);
    cube(into.plate, [front - 0.065, top + 0.02, c], [0.014, 0.048, b - a - 0.105]);
    floor(into.tread, Y + 0.006, front + 0.035, back - 0.046, a + 0.04, b - 0.043);
    overhead(into.inset, top - 0.065, front + 0.058, back - 0.21, a + 0.04, b - 0.043);
    wallCover(into, 1, back, a + 0.08, b - 0.08, Y + 0.18, top - 0.26);
    louvre(into, [back - 0.083, 3.49, c], [-1, 0, 0], 0.36, 0.22, 6, false);
    const shackle = [back - 0.12, 3.21, c];
    drum(into.plate, [back - 0.073, 3.25, c], [back - 0.118, 3.25, c], 0.035, 8);
    for (let k = 0; k < 10; k += 1) {
      const p = (n) => [shackle[0], shackle[1] + 0.041 * Math.cos(n * TAU / 10), c + 0.041 * Math.sin(n * TAU / 10)];
      bar(into.steel, p(k), p(k + 1), 0.008, 5);
    }

    const [x, z] = fixed ? [front, a + 0.05] : CAGE_DOOR.hinge;
    const leaf = hinge(g, x, Y, z);
    leaf.name = fixed ? `slave1-cell-${i + 1}` : 'slave1-cage-door';
    const width = fixed ? b - a - 0.10 : CELL.wide;
    const frame = gather(M, ['gunmetal', 'steel', 'plate', 'pipe', 'bezel']);
    cellLeaf(frame, width, height);
    fit(leaf, leaf.name, frame, M);
    if (!fixed) own.door = leaf;
    const lampMat = lit(LAMP.red);
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.019, 0.021), lampMat);
    key.position.set(-0.107, 1.061, width - 0.067);
    leaf.add(key);
    const status = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.021, 0.064), lampMat);
    status.position.set(front - 0.077, top + 0.022, c + 0.26);
    g.add(status);
    own.cageLamps.push(status);
  }
  own.cageOpen = false;
  cube(into.gunmetal, [back - 0.104, 2.41, 5.25], [0.208, 0.068, 0.66]);
  pad(into.mattress, [back - 0.114, 2.459, 5.25], [0.225, 0.07, 0.65], 0.025);
  for (const z of [5.01, 5.49]) bar(into.plate, [back - 0.05, 2.18, z], [back - 0.17, 2.39, z], 0.019, 6);
}

// Inboard-facing plate with clipped, bevelled corners.
function bevelPlate(into, [x, y, z], depth, height, width, bevel) {
  const ring = (front, h, w, c) => [
    [-h + c, -w], [h - c, -w], [h, -w + c], [h, w - c],
    [h - c, w], [-h + c, w], [-h, w - c], [-h, -w + c],
  ].map(([dy, dz]) => [front, y + dy, z + dz]);
  const back = ring(x - depth / 2, height / 2, width / 2, bevel * 1.65);
  const edge = ring(x + depth / 2 - bevel, height / 2, width / 2, bevel * 1.65);
  const face = ring(x + depth / 2, height / 2 - bevel, width / 2 - bevel, bevel);
  for (let i = 0; i < face.length; i += 1) {
    const j = (i + 1) % face.length;
    const n = [0, edge[i][1] + edge[j][1] - 2 * y, edge[i][2] + edge[j][2] - 2 * z];
    quad(into, [back[i], back[j], edge[j], edge[i]], n);
    quad(into, [edge[i], edge[j], face[j], face[i]], [1, n[1], n[2]]);
    tri(into, [x + depth / 2, y, z], face[i], face[j], [1, 0, 0]);
    tri(into, [x - depth / 2, y, z], back[i], back[j], [-1, 0, 0]);
  }
}

function carbonField(into, x, y, z, w, h) {
  const rows = 26;
  const cols = 12;
  const point = (i, j) => {
    const u = i / cols;
    const v = j / rows;
    const mask = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const folds = Math.sin(u * 8 + v * 5) * Math.cos(u * 5 - v * 23)
      + 0.48 * Math.sin(u * 26 + 3 * Math.sin(v * 14) - v * 9);
    const dy = (v - 0.5) * h;
    const dz = (u - 0.5) * w;
    return [x + mask * (0.017 + 0.026 * folds + 0.012 * hash(i + j * cols, 19)), y + dy, z + dz];
  };
  const normal = (i, j) => unit(cross(
    sub(point(i, Math.min(rows, j + 1)), point(i, Math.max(0, j - 1))),
    sub(point(Math.min(cols, i + 1), j), point(Math.max(0, i - 1), j)),
  ));
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const coords = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      quad(into, coords.map(([a, b]) => point(a, b)), [1, 0, 0],
        coords.map(([a, b]) => [a / cols, b / rows]), coords.map(([a, b]) => normal(a, b)));
    }
  }
}

function carbonite(g, own, into, M) {
  const [sx, sy, sz] = SLAB.at;
  const [depth, tall, wide] = SLAB.size;
  const face = sx + depth / 2;
  const back = sx - depth / 2;
  const foot = sy - tall / 2;
  const head = sy + tall / 2;
  const slab = part(g, 'slave1-carbonite-panel');
  const cast = gather(M, ['bezel', 'carbonite', 'gunmetal', 'plate', 'steel', 'black']);
  bevelPlate(cast.bezel, [sx - 0.025, sy, sz], depth - 0.075, tall, wide, 0.039);
  const field = face - 0.021;
  carbonField(cast.carbonite, field, sy + 0.058, sz, wide - 0.22, tall - 0.43);
  for (const s of [-1, 1]) {
    const z = sz + s * (wide / 2 - 0.061);
    bevelPlate(cast.plate, [face - 0.037, sy, z], 0.105, tall - 0.045, 0.121, 0.017);
    bevelPlate(cast.gunmetal, [face + 0.004, sy + 0.058, z], 0.053, 1.44, 0.055, 0.013);
    for (const y of [foot + 0.135, sy - 0.63, sy + 0.74, head - 0.076]) {
      drum(cast.steel, [face + 0.021, y, z], [face + 0.028, y, z], 0.012, 6);
    }
  }
  for (const y of [foot + 0.12, head - 0.078]) {
    bevelPlate(cast.gunmetal, [face - 0.027, y, sz], 0.104, 0.143, wide - 0.12, 0.016);
  }
  bevelPlate(cast.bezel, [face + 0.003, foot + 0.141, sz], 0.08, 0.161, wide - 0.31, 0.016);
  own.slabLamps = [lit('#5A1410'), lit('#5A3A14'), lit(GREEN)];
  const lamps = own.slabLamps.map(() => bin());
  for (const s of [-1, 1]) {
    const z = sz + s * (wide / 2 - 0.106);
    for (const y of [foot + 0.42, head - 0.29]) {
      bevelPlate(cast.gunmetal, [face - 0.035, y, z], 0.12, 0.195, 0.105, 0.012);
      cube(cast.black, [face + 0.029, y, z], [0.012, 0.135, 0.06]);
      for (let i = 0; i < lamps.length; i += 1) {
        cube(lamps[i], [face + 0.037, y + (i - 1) * 0.04, z], [0.011, 0.02, 0.029]);
      }
    }
  }
  fit(slab, 'slave1-carbonite-casting', cast, M);
  lamps.forEach((geometry, i) => mesh(slab, geometry, own.slabLamps[i], `slave1-carbonite-lamps-${i}`));
  own.readout = screen(slab, wide - 0.37, 0.119, slabReadout, [face + 0.045, foot + 0.141, sz], Math.PI / 2, 680);

  // Floor-mounted cradle, twin stays and four captive latches at the ends of the slab.
  bevelPlate(into.gunmetal, [sx + 0.035, Y + 0.067, sz], 0.67, 0.134, wide + 0.17, 0.018);
  for (const s of [-1, 1]) {
    const z = sz + s * (wide / 2 + 0.045);
    cube(into.bezel, [back + 0.028, sy, z], [0.102, 2.08, 0.105]);
    drum(into.pipe, [back + 0.103, foot + 0.27, z], [back + 0.103, head - 0.2, z], 0.029, 10);
    for (const y of [foot + 0.19, head - 0.11]) {
      cube(into.gunmetal, [sx + 0.025, y, z], [0.43, 0.106, 0.113]);
      cube(into.plate, [face + 0.012, y, z - s * 0.035], [0.095, 0.14, 0.087]);
      bar(into.steel, [face + 0.049, y - 0.05, z], [face + 0.049, y + 0.05, z], 0.015, 8);
    }
    conduit(into, [[back + 0.17, foot + 0.54, z], [back + 0.16, foot + 0.3, z],
      [back + 0.035, foot + 0.12, z + s * 0.09], [back + 0.035, Y + 0.06, z + s * 0.14]], 0.013);
  }
}

function locker(g, own, into, M) {
  const [lx, lz] = LOCKER.at;
  const [hx, hz] = LOCKER.half;
  const back = lx - hx;
  const front = back + 0.43;
  const a = lz - hz + 0.025;
  const b = a + 0.435;
  const height = 1.84;
  const locker = part(g, 'slave1-locker', [back, Y, a]);
  const body = gather(M, ['gunmetal', 'panel', 'steel', 'rifle', 'cloth', 'bezel', 'plate']);
  const depth = front - back;
  const width = b - a;
  for (const z of [0.019, width - 0.019]) cube(body.gunmetal, [depth / 2, height / 2, z], [depth, height, 0.038]);
  for (const y of [0.083, height - 0.024]) cube(body.gunmetal, [depth / 2, y, width / 2], [depth, 0.048, width]);
  cube(body.panel, [0.032, height / 2, width / 2], [0.042, height, width - 0.072]);
  cube(body.plate, [depth / 2, 0.14, width / 2], [depth + 0.008, 0.036, width]);
  for (const y of [1.31, 1.63]) cube(body.steel, [depth / 2, y, width / 2], [depth - 0.05, 0.024, width - 0.08]);
  pad(body.cloth, [0.20, 1.39, width * 0.51], [0.24, 0.133, 0.28], 0.023);
  for (const z of [0.123, width - 0.104]) rifle(body, [0.17, 0.16, z]);
  fit(locker, locker.name, body, M);

  own.leaves = [];
  const half = width / 2;
  for (const [s, z] of [[1, 0], [-1, width]]) {
    const leaf = hinge(locker, depth, 0.123, z);
    const bin = gather(M, ['panel', 'gunmetal', 'black', 'steel', 'plate']);
    bevelPlate(bin.gunmetal, [0.015, 0.84, s * half / 2], 0.064, 1.66, half - 0.013, 0.01);
    cube(bin.panel, [0.049, 0.84, s * half / 2], [0.011, 1.55, half - 0.042]);
    for (const y of [0.23, 1.39]) {
      louvre(bin, [0.056, y, s * half / 2], [1, 0, 0], 0.139, 0.205, 5, false);
    }
    const handle = s * (half - 0.045);
    bar(bin.steel, [0.083, 0.70, handle], [0.083, 0.94, handle], 0.011, 8);
    for (const y of [0.70, 0.94]) bar(bin.plate, [0.055, y, handle], [0.083, y, handle], 0.009);
    for (const y of [0.18, 1.52]) cube(bin.plate, [0.04, y, s * 0.013], [0.064, 0.08, 0.032]);
    fit(leaf, 'slave1-locker-leaf', bin, M);
    own.leaves.push({ leaf, s });
  }

  const rack = part(g, 'slave1-rifle-rack');
  const bins = gather(M, ['gunmetal', 'panel', 'plate', 'steel', 'rifle', 'bezel']);
  const c = b + 0.051;
  const d = lz + hz - 0.015;
  const centre = (c + d) / 2;
  const span = d - c;
  cube(bins.panel, [back + 0.037, 2.86, centre], [0.057, 1.53, span]);
  for (const z of [c, d]) cube(bins.gunmetal, [back + 0.092, 2.86, z], [0.14, 1.54, 0.045]);
  for (const y of [Y + 0.113, 3.15]) {
    cube(bins.gunmetal, [back + 0.135, y, centre], [0.22, 0.07, span + 0.04]);
    cube(bins.plate, [back + 0.256, y + 0.019, centre], [0.023, 0.029, span + 0.04]);
  }
  const spots = [0.18, 0.5, 0.82].map((f) => c + span * f);
  for (const z of spots) {
    cube(bins.bezel, [back + 0.15, 2.17, z], [0.12, 0.034, 0.059]);
  }
  for (const z of [spots[0], spots[2]]) rifle(bins, [back + 0.16, Y + 0.17, z]);
  fit(rack, rack.name, bins, M);
  const holder = part(rack, 'slave1-rifle-held', [back + 0.16, Y + 0.17, centre]);
  own.rifle = part(holder, 'slave1-rifle-lift');
  const loose = gather(M, ['rifle', 'steel']);
  rifle(loose, [0, 0, 0]);
  fit(own.rifle, 'slave1-rifle', loose, M);
}

function charges(g, own, into, M) {
  const [cx, cz] = CHARGES.at;
  const long = CHARGES.long;
  const [x0, x1] = [cx - 0.23, cx + 0.25];
  const rack = part(g, 'slave1-charges');
  const fittings = gather(M, ['gunmetal', 'plate', 'brass', 'steel', 'charge', 'bezel', 'panel']);
  own.charges = [];
  cube(fittings.panel, [x0, 2.92, cz], [0.07, 1.74, long]);
  for (const z of [cz - long / 2, cz + long / 2]) {
    cube(fittings.gunmetal, [cx, 2.91, z], [x1 - x0, 1.81, 0.052]);
    cube(fittings.plate, [x1 + 0.006, 2.91, z], [0.036, 1.81, 0.044]);
  }
  for (const shelf of [2.22, 2.79]) {
    cube(fittings.gunmetal, [cx, shelf, cz], [x1 - x0, 0.067, long]);
    cube(fittings.plate, [x1, shelf, cz], [0.047, 0.084, long]);
    for (const i of [-1, 0, 1]) {
      const z = cz + 0.331 * i;
      const y = shelf + 0.171;
      for (const d of [-0.091, 0.091]) cube(fittings.bezel, [cx, shelf + 0.046, z + d], [0.32, 0.037, 0.075]);
      drum(fittings.charge, [x0 + 0.032, y, z], [x1 - 0.041, y, z], 0.138, 12);
      for (const x of [x0 + 0.11, x1 - 0.12]) {
        bar(fittings.brass, [x - 0.017, y, z], [x + 0.017, y, z], 0.143, 12);
      }
      drum(fittings.plate, [x1 - 0.041, y, z], [x1 - 0.021, y, z], 0.113, 12);
      drum(fittings.bezel, [x1 - 0.021, y, z], [x1 - 0.01, y, z], 0.075, 10);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.023, 0.053), lit(LAMP.red));
      lamp.position.set(x1 - 0.006, y, z);
      rack.add(lamp);
      own.charges.push(lamp);
    }
  }
  bevelPlate(fittings.gunmetal, [x1 - 0.046, 3.53, cz], 0.095, 0.34, 0.77, 0.02);
  fit(rack, rack.name, fittings, M);
  screen(rack, 0.68, 0.25, armingPanel, [x1 + 0.004, 3.53, cz], Math.PI / 2, 410);
  for (const z of [cz - 0.35, cz + 0.35]) {
    conduit(into, [[x0, 3.7, z], [x0, 3.85, z], [x0 + 0.13, 3.99, z]], 0.021);
  }
}

function bunk(g, own, into, M) {
  const [x, z] = BED.at;
  const long = BED.long;
  const bed = part(g, 'slave1-bunk', [x, Y, z]);
  const fittings = gather(M, ['gunmetal', 'plate', 'steel', 'bezel', 'mattress', 'cloth', 'harness']);
  cube(fittings.gunmetal, [0, 0.196, 0], [long, 0.18, 0.65]);
  cube(fittings.plate, [0, 0.291, -0.28], [long, 0.05, 0.076]);
  cube(fittings.bezel, [0, 0.197, -0.328], [long - 0.26, 0.11, 0.021]);
  for (const d of [-0.88, 0, 0.88]) {
    cube(fittings.plate, [d, 0.198, -0.345], [0.095, 0.059, 0.017]);
    bar(fittings.steel, [d - 0.045, 0.19, -0.36], [d + 0.045, 0.19, -0.36], 0.011, 6);
    bar(fittings.gunmetal, [d, 0.051, 0.245], [d, 0.154, -0.235], 0.036, 6);
  }
  pad(fittings.mattress, [0, 0.381, 0], [long - 0.105, 0.14, 0.583], 0.035);
  pad(fittings.cloth, [0.83, 0.465, 0.002], [0.678, 0.05, 0.545], 0.019);
  for (const d of [0.58, 0.95, 1.12]) {
    bar(fittings.harness, [d, 0.485, -0.224], [d, 0.485, 0.24], 0.008, 4);
  }
  pad(fittings.mattress, [-0.9, 0.482, 0.064], [0.42, 0.085, 0.383], 0.024);
  fit(bed, bed.name, fittings, M);
}

///////////////
// Controls, and every frame aboard
///////////////

const SHOW = { red: new THREE.Color(LAMP.red), amber: new THREE.Color(LAMP.amber), green: new THREE.Color(GREEN), orange: new THREE.Color(LAMP.orange) };
const DIM = [new THREE.Color('#5A1410'), new THREE.Color('#5A3A14'), new THREE.Color(GREEN)];
const OFF = new THREE.Color('#141414');

// Redraw the slab's readout.
function showReadout(own, p) {
  const map = own?.readout?.material?.map;
  const canvas = map?.image;
  const pen = canvas?.getContext?.('2d');
  if (!pen) return;
  slabReadout(pen, canvas.width, canvas.height, p);
  map.needsUpdate = true;
}

export const controls = [
  {
    id: 'hold-ramp',
    part: 'slave1-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Door control: open or shut the door',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pad) own.pad.position.x = own.padRest - 0.012 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'hold-cage',
    part: 'slave1-cage-door',
    kind: 'door',
    label: 'Cage door: open or shut',
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.door) return;
      own.cageOpen = !!state?.on;
      const e = ease(p);
      const swung = own.cageOpen ? e : 1 - e;
      own.door.rotation.y = CELL.open * swung;
      // The doorway is passable once the door is well open, and the leaf stops whoever walks
      // into it while it stands out in the hold.
      own.cage.shut.low = swung > 0.6 ? Infinity : -Infinity;
      own.cage.open.low = swung > 0.2 ? -Infinity : Infinity;
    },
  },
  {
    id: 'hold-carbonite',
    part: 'slave1-carbonite-panel',
    kind: 'panel',
    label: 'Carbonite: check the hibernation readout',
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.slabLamps) return;
      own.checking = p < 1;
      // Each lamp blinks red, then amber, then holds green.
      const stage = p < 1 / 3 ? SHOW.red : p < 2 / 3 ? SHOW.amber : SHOW.green;
      const on = p >= 2 / 3 || Math.floor(p * 18) % 2 === 0;
      for (const material of own.slabLamps) material.color.copy(on ? stage : OFF);
      const drawn = p < 1 ? Math.floor(p * 30) : 'done';
      if (own.drawn !== drawn) {
        own.drawn = drawn;
        showReadout(own, p < 1 ? p : null);
      }
    },
  },
  {
    id: 'hold-locker',
    part: 'slave1-locker',
    kind: 'door',
    label: 'Weapons locker: open or shut',
    seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.leaves) return;
      const e = ease(p);
      const open = state?.on ? e : 1 - e;
      for (const { leaf, s } of own.leaves) leaf.rotation.y = s * 1.75 * open;
    },
  },
  {
    id: 'hold-rifles',
    part: 'slave1-rifle-rack',
    kind: 'rack',
    label: 'Rifle rack: lift a rifle out or put it back',
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.rifle) return;
      const e = ease(p);
      const out = state?.on ? e : 1 - e;
      own.rifle.position.set(0.32 * out, 0.3 * out, 0);
      own.rifle.rotation.z = -0.45 * out;
    },
  },
  {
    id: 'hold-charges',
    part: 'slave1-charges',
    kind: 'panel',
    label: 'Seismic charges: run the arming check',
    seconds: 3.0,
    move: (p, own) => {
      if (!own?.charges) return;
      // Each charge in turn shows amber, then holds green; once all have answered they go back to
      // red, safe.
      const step = Math.floor(p * (own.charges.length + 0.5));
      own.charges.forEach((light, i) => {
        const shows = p >= 1 ? SHOW.red : i < step ? SHOW.green : i === step && Math.floor(p * 24) % 2 === 0 ? SHOW.amber : SHOW.red;
        light.material.color.copy(shows);
      });
    },
  },
  {
    id: 'hold-bunk',
    part: 'slave1-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Bunk: sit',
    seat: BUNK,
  },
  { id: 'hold-ladder', part: 'slave1-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb to the cockpit', to: { ...LADDER.up, seconds: 2.6, how: 'climb' } },
];

// The door control's lamp says whether the door is open; each lamp stutters for a moment once in
// a while; the slab's lamps glow low, the green one breathing; the orange rows and the cage lamps
// go red while a session waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own?.lamps) return;
  const ajar = Math.min(1, Math.max(0, drive.ajar ?? 0));
  own.sill.color.copy(ajar >= 0.97 ? SHOW.green : SHOW.amber);

  for (const { light, base, lens, seed } of own.lamps) {
    const dip = flicker(t, seed);
    if (light.intensity === base * dip) continue;
    light.intensity = base * dip;
    lens.material.color.copy(lens.userData.colour).multiplyScalar(0.35 + 0.65 * dip);
  }

  const alarm = !!drive.cloister;
  const flash = 0.5 + 0.5 * Math.sin(t * TAU * 1.2);
  if (alarm) own.running.color.copy(SHOW.orange).lerp(SHOW.red, flash);
  else own.running.color.copy(SHOW.orange);
  own.cageLamps.forEach((lens, i) => {
    if (alarm) lens.material.color.copy(SHOW.red).multiplyScalar(0.3 + 0.7 * flash);
    else lens.material.color.copy(i === 1 && own.cageOpen ? SHOW.green : SHOW.red);
  });

  if (!own.checking) {
    own.slabLamps.forEach((material, k) => material.color.copy(DIM[k]));
    own.slabLamps[2].color.multiplyScalar(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * Math.PI * 0.8)));
  }
}

///////////////
// Outside, while boarding
///////////////

// The warm light of the doorway, seen from the ramp while the owner boards: a glow in the opening
// and the light it throws down the head of the ramp, both as bright as the door is open (the door
// is gear.js's, `parts.door`, which slides up DOOR.lift as it opens).
export function cockpit(g, m, parts = {}) {
  const howOpen = () => (parts?.door ? Math.min(1, Math.max(0, parts.door.position.y / DOOR.lift)) : 1);
  // A soft glow laid flat in the doorway's plane, so nothing cuts it with a straight edge.
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (pen, w, h) => {
      const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255, 220, 170, 0.9)');
      r.addColorStop(0.4, 'rgba(255, 170, 90, 0.35)');
      r.addColorStop(1, 'rgba(255, 140, 60, 0)');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
    }),
    color: '#FFC890',
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  }));
  halo.position.set(0, DOOR.sill + DOOR.high * 0.76, DOOR.z - 0.08);
  halo.scale.set(1.56, 1.17, 1);
  halo.raycast = () => {};
  g.add(halo);

  // The spill down the tread: brightest at the sill, fading over a metre and a half.
  const long = 1.6;
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.2, long), new THREE.MeshBasicMaterial({
    map: canvasTex(16, 128, (pen, w, h) => {
      const r = pen.createLinearGradient(0, 0, 0, h);
      r.addColorStop(0, 'rgba(255, 150, 80, 0)');
      r.addColorStop(1, 'rgba(255, 190, 120, 0.55)');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
    }),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  const mid = DOOR.z - long / 2;
  spill.position.set(0, tread(mid) + 0.02, mid);
  spill.rotation.x = -Math.PI / 2 - Math.atan2(DOOR.sill - tread(DOOR.z - 1), 1);
  spill.raycast = () => {};
  g.add(spill);

  for (const [made, most] of [[halo, 0.24], [spill, 0.75]]) {
    made.onBeforeRender = () => {
      made.material.opacity = most * howOpen();
    };
  }
  return {};
}
