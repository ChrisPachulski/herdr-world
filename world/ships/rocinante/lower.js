// The airlock deck aft of the chamber: the locker room. Holden's, Naomi's, Alex's and Amos's
// vac-suit lockers on the dorsal wall with their names stencilled over them, each holding a Martian
// navy suit with its helmet on, the rack of mag boots under them, the gun locker on the starboard
// wall behind its mesh doors, the sealed hatch down to the machine shop with its panel, the suit
// status board in the corner, the oxygen bottles strapped to the keel wall, the deck's AIRLOCK
// placard over the inner doors, the foot of the keel ladder marked out on the deck and the lift's
// sign, the conduits overhead and the grab handles a crew in free fall pulls themselves along by.
// The deck's shell, floor, ceiling, ladder, lift and lamps are spine.js's; the chamber and its
// doors are hatch.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the airlock deck (plan.js)
//   build({ zones })       builds into zones.airlock and returns what the controls move
//   controls               the four suit lockers and the gun locker, each opened and shut again
import { THREE, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, meshes, mesh, cube, rod, pipe, quad, block, hitBox, placard, screenFrame, bars, FACE, LAMPS, SCREEN, COLOURS } from './kit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, wall } from './plan.js';

export const AREAS = ALL.lower;
export const DOORWAYS = WAYS.lower;

const PI = Math.PI;
const TAU = PI * 2;
const smooth = (p) => p * p * (3 - 2 * p);
const R2 = Math.SQRT1_2;

///////////////
// Measures
///////////////

const LK = LAYOUT.lockers;
const GUN = LAYOUT.gunLocker;
const [HX, , HZ] = LAYOUT.floorHatch;
const LINE = wall(1.5);                             // the lining: its half beam, dorsal and keel faces, chamfer
const OWNERS = [                                    // read left to right from the room
  { id: 'holden', name: 'HOLDEN', label: "Holden's vac suit locker: open or shut it" },
  { id: 'nagata', name: 'NAGATA', label: "Naomi's vac suit locker: open or shut it" },
  { id: 'kamal', name: 'KAMAL', label: "Alex's vac suit locker: open or shut it" },
  { id: 'burton', name: 'BURTON', label: "Amos's vac suit locker: open or shut it" },
];
const WIDE = 0.9;                                   // a suit locker's width
const PITCH = (LK.x[1] - LK.x[0] - WIDE) / (OWNERS.length - 1);
const FRONT = LINE.zf - 0.6;                        // the lockers' front face
const BACK = LINE.zf - 0.02;                        // and their back
const BASE = 0.42;                                  // their floor, over the boot rack
const TOP = BASE + 2.1;                             // their roof
const SWING = 1.75;                                 // how far a door swings open, radians (100 degrees)
// The gun locker's body, standing out from the starboard wall.
const CAB = { x: [GUN.x - 0.45, LINE.hw - 0.02], z: GUN.z, high: 1.95 };
// The middle of each suit locker; the first is at the +x end, the reader's left facing the wall.
const lockerX = (i) => LK.x[1] - WIDE / 2 - i * PITCH;

///////////////
// Drawn faces
///////////////

// A suit locker's door: grey plate, a red band, the view port at the helmet with the visor seen
// through it, the suit's three status lamps, a latch on its free edge and louvres at its foot.
// The free edge is drawn on the left: the door hangs on its right as it is faced.
function lockerDoor(pen, w, h) {
  pen.fillStyle = '#3E4851';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#232A31';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.05, h * 0.02, w * 0.9, h * 0.96);
  for (const y of [0.36, 0.72]) {
    pen.fillStyle = '#2C343C';
    pen.fillRect(w * 0.05, h * y, w * 0.9, h * 0.006);
  }
  pen.fillStyle = '#0B1116';
  pen.fillRect(w * 0.26, h * 0.07, w * 0.48, h * 0.13);
  pen.fillStyle = '#B9C2C8';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.15, w * 0.15, PI, TAU);
  pen.fill();
  pen.fillStyle = '#16232C';
  pen.fillRect(w * 0.38, h * 0.12, w * 0.24, h * 0.05);
  pen.fillStyle = COLOURS.trim;
  pen.fillRect(w * 0.05, h * 0.26, w * 0.9, h * 0.025);
  text(pen, 'VAC SUIT', w * 0.5, h * 0.32, { font: `700 ${Math.round(w * 0.11)}px ${FACE}`, color: '#D5DBDF', align: 'center', base: 'middle', track: '2px' });
  ['O2', 'PWR', 'SEAL'].forEach((word, k) => {
    const x = w * (0.32 + k * 0.18);
    pen.fillStyle = LAMPS.green;
    pen.fillRect(x - w * 0.03, h * 0.43, w * 0.06, h * 0.012);
    text(pen, word, x, h * 0.465, { font: `600 ${Math.round(w * 0.06)}px ${FACE}`, color: '#9FB3BF', align: 'center', base: 'middle' });
  });
  pen.fillStyle = '#1A1F24';
  pen.fillRect(w * 0.1, h * 0.47, w * 0.06, h * 0.14);
  pen.fillStyle = '#7E878F';
  pen.fillRect(w * 0.115, h * 0.49, w * 0.03, h * 0.1);
  for (let k = 0; k < 6; k += 1) {
    pen.fillStyle = '#20272D';
    pen.fillRect(w * 0.22, h * (0.84 + k * 0.018), w * 0.56, h * 0.008);
  }
}

// The names over the lockers, each centred over its own.
function nameBoard(pen, w, h) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.trim;
  pen.fillRect(0, h * 0.9, w, h * 0.06);
  const span = LK.x[1] - LK.x[0] + 0.1;
  OWNERS.forEach((owner, i) => {
    const u = (LK.x[1] + 0.05 - lockerX(i)) / span;
    const font = fitFont(pen, owner.name, w * 0.18, Math.round(h * 0.62), FACE, 700, 6);
    text(pen, owner.name, w * u, h * 0.47, { font, color: '#E8ECEF', align: 'center', base: 'middle', track: '6px' });
  });
}

// The suit board: each suit's oxygen, power and seal, and whether its locker stands open.
function suitBoard(open) {
  return (pen, w, h) => {
    screenFrame(pen, w, h, 'EVA SUITS  ·  AIRLOCK 1');
    const rows = [[0.98, 0.96], [1.0, 0.91], [0.97, 0.88], [0.93, 0.99]];
    OWNERS.forEach((owner, i) => {
      const y = h * (0.32 + i * 0.16);
      text(pen, owner.name, w * 0.05, y, { font: `700 ${Math.round(h * 0.085)}px ${FACE}`, color: SCREEN.caption, base: 'middle', track: '2px' });
      bars(pen, w * 0.34, y - h * 0.05, w * 0.3, h * 0.12, rows[i], SCREEN.cyan);
      const out = open[i];
      text(pen, out ? 'OPEN' : 'SEALED', w * 0.93, y, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: out ? SCREEN.amber : LAMPS.green, align: 'right', base: 'middle', track: '2px' });
    });
  };
}

// The hatch down to the machine shop, its plate seen from above: stencils either side of the
// wheel, toward the keel the way the hatch is approached.
function hatchPlate(pen, w, h) {
  pen.fillStyle = '#2A3036';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#161A1E';
  pen.lineWidth = w * 0.02;
  pen.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  pen.fillStyle = '#353C43';
  for (let k = 0; k < 9; k += 1) pen.fillRect(w * (0.1 + k * 0.1), h * 0.08, w * 0.012, h * 0.1);
  text(pen, 'MACHINE SHOP', w * 0.5, h * 0.24, { font: `700 ${Math.round(h * 0.085)}px ${FACE}`, color: COLOURS.yellow, align: 'center', base: 'middle', track: '3px' });
  text(pen, 'ENGINEERING', w * 0.5, h * 0.76, { font: `700 ${Math.round(h * 0.085)}px ${FACE}`, color: COLOURS.yellow, align: 'center', base: 'middle', track: '3px' });
  text(pen, 'SEALED  ·  NOT UNDER THRUST', w * 0.5, h * 0.87, { font: `600 ${Math.round(h * 0.05)}px ${FACE}`, color: '#B7BFC4', align: 'center', base: 'middle', track: '2px' });
}

// The hatch's panel on the wall: its state and the reactor's below.
// The builder's plate riveted to the bulkhead: the hull she was laid down as, before she was the
// Rocinante, engraved in brushed steel (its brushing is the material's, PRINT).
function builderPlate(pen, w, h) {
  pen.fillStyle = '#8A9198';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5056';
  pen.lineWidth = h * 0.03;
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  pen.fillStyle = '#5A6066';
  for (const [x, y] of [[0.05, 0.12], [0.95, 0.12], [0.05, 0.88], [0.95, 0.88]]) {
    pen.beginPath();
    pen.arc(w * x, h * y, h * 0.035, 0, Math.PI * 2);
    pen.fill();
  }
  const line = (words, y, high, weight, color, track) => {
    const font = fitFont(pen, words, w * 0.8, Math.round(h * high), FACE, weight, track);
    text(pen, words, w * 0.5, h * y, { font, color, align: 'center', base: 'middle', track: `${track}px` });
  };
  line('MCRN  TACHI', 0.3, 0.2, 700, '#22272C', 6);
  line('CORVETTE CLASS  ·  HULL ECF 270', 0.56, 0.1, 600, '#2C3238', 3);
  line('MARTIAN CONGRESSIONAL REPUBLIC NAVY', 0.76, 0.075, 600, '#3A4046', 2);
}

function hatchPanel(pen, w, h) {
  screenFrame(pen, w, h, '');
  text(pen, 'DECK HATCH', w * 0.5, h * 0.14, { font: `700 ${Math.round(h * 0.08)}px ${FACE}`, color: SCREEN.caption, align: 'center', base: 'middle', track: '2px' });
  text(pen, 'D1 / D0', w * 0.5, h * 0.25, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: SCREEN.dim, align: 'center', base: 'middle', track: '2px' });
  pen.fillStyle = '#3A0E0A';
  pen.fillRect(w * 0.15, h * 0.36, w * 0.7, h * 0.18);
  text(pen, 'SEALED', w * 0.5, h * 0.45, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: LAMPS.battle, align: 'center', base: 'middle', track: '3px' });
  text(pen, 'BELOW', w * 0.5, h * 0.64, { font: `600 ${Math.round(h * 0.055)}px ${FACE}`, color: SCREEN.dim, align: 'center', base: 'middle', track: '2px' });
  text(pen, 'MACHINE SHOP', w * 0.5, h * 0.73, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: SCREEN.caption, align: 'center', base: 'middle', track: '1px' });
  text(pen, 'REACTOR  ·  DRIVE', w * 0.5, h * 0.82, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: SCREEN.caption, align: 'center', base: 'middle', track: '1px' });
}

// The deck at the ladder's foot: a striped border and the climb's stencil, read facing the rungs.
function ladderFoot(pen, w, h) {
  pen.fillStyle = COLOURS.black;
  pen.fillRect(0, 0, w, h);
  const band = w * 0.08;
  for (let x = -h; x < w + h; x += band * 2) {
    pen.fillStyle = COLOURS.yellow;
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x + band, 0);
    pen.lineTo(x + band + h, h);
    pen.lineTo(x + h, h);
    pen.fill();
  }
  pen.fillStyle = '#30363C';
  pen.fillRect(band, band, w - band * 2, h - band * 2);
  text(pen, 'LADDER', w * 0.5, h * 0.3, { font: `700 ${Math.round(w * 0.16)}px ${FACE}`, color: '#D9DDE0', align: 'center', base: 'middle', track: '4px' });
  text(pen, 'DECKS 2 - 6', w * 0.5, h * 0.44, { font: `600 ${Math.round(w * 0.09)}px ${FACE}`, color: '#9FB3BF', align: 'center', base: 'middle', track: '3px' });
  text(pen, 'KEEP CLEAR', w * 0.5, h * 0.75, { font: `700 ${Math.round(w * 0.1)}px ${FACE}`, color: COLOURS.yellow, align: 'center', base: 'middle', track: '3px' });
}

// The gun locker's stencil on its header.
function gunHeader(pen, w, h) {
  pen.fillStyle = '#20262C';
  pen.fillRect(0, 0, w, h);
  text(pen, 'SMALL ARMS', w * 0.06, h * 0.52, { font: `700 ${Math.round(h * 0.56)}px ${FACE}`, color: '#E8ECEF', base: 'middle', track: '4px' });
  text(pen, 'AUTH REQUIRED', w * 0.94, h * 0.52, { font: `600 ${Math.round(h * 0.36)}px ${FACE}`, color: COLOURS.yellow, align: 'right', base: 'middle', track: '2px' });
}

///////////////
// Shapes
///////////////

// Part of a sphere about c of radius r, from polar angle t0 to t1 (0 the top) and round from a0 to
// a1 (0 toward +z), faceted.
function dome(into, [cx, cy, cz], r, { t0 = 0, t1 = PI, a0 = 0, a1 = TAU, rings = 5, sides = 10 } = {}) {
  const at = (t, a) => [cx + r * Math.sin(t) * Math.sin(a), cy + r * Math.cos(t), cz + r * Math.sin(t) * Math.cos(a)];
  for (let i = 0; i < rings; i += 1) {
    const [ta, tb] = [t0 + ((t1 - t0) * i) / rings, t0 + ((t1 - t0) * (i + 1)) / rings];
    for (let j = 0; j < sides; j += 1) {
      const [aa, ab] = [a0 + ((a1 - a0) * j) / sides, a0 + ((a1 - a0) * (j + 1)) / sides];
      const [tm, am] = [(ta + tb) / 2, (aa + ab) / 2];
      const out = [Math.sin(tm) * Math.sin(am), Math.cos(tm), Math.sin(tm) * Math.cos(am)];
      quad(into, [at(tb, aa), at(tb, ab), at(ta, ab), at(ta, aa)], out);
    }
  }
}

// A slab w by h by d from the corner at the origin to +x, +y and -z, its -z face mapped with the
// whole of a texture seen from -z, every other face with one corner of it.
function slab(into, w, h, d) {
  quad(into, [[0, 0, -d], [w, 0, -d], [w, h, -d], [0, h, -d]], [0, 0, -1], [[1, 0], [0, 0], [0, 1], [1, 1]]);
  const plain = [[0.01, 0.99], [0.01, 0.99], [0.01, 0.99], [0.01, 0.99]];
  quad(into, [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], [0, 0, 1], plain);
  quad(into, [[0, 0, 0], [0, 0, -d], [0, h, -d], [0, h, 0]], [-1, 0, 0], plain);
  quad(into, [[w, 0, 0], [w, 0, -d], [w, h, -d], [w, h, 0]], [1, 0, 0], plain);
  quad(into, [[0, h, 0], [w, h, 0], [w, h, -d], [0, h, -d]], [0, 1, 0], plain);
  quad(into, [[0, 0, 0], [w, 0, 0], [w, 0, -d], [0, 0, -d]], [0, -1, 0], plain);
}

const UP = new THREE.Vector3(0, 1, 0);

// Everything of a geometry put into a heap, moved by `matrix`. The heaps' materials are laid on by
// projection, so its map is left at nothing.
function put(into, geometry, matrix) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  if (matrix) part.applyMatrix4(matrix);
  for (const v of part.attributes.position.array) into.position.push(v);
  for (const v of part.attributes.normal.array) into.normal.push(v);
  for (let i = 0; i < part.attributes.position.count; i += 1) into.uv.push(0, 0);
  part.dispose();
}

// A moulded part: a box w by h by d about [x, y, z], turned by `turn`, its edges rolled to `radius`.
function soft(into, w, h, d, x, y, z, radius, { turn = 0, steps = 1 } = {}) {
  put(into, roundedBox(w, h, d, radius, steps), new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
}

// A small part of the same kind, its edges eased as the kit's blocks are.
function chip(into, w, h, d, x, y, z, turn = 0) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  block(into, [x, y, z], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [w / 2, h / 2, d / 2]);
}

// A part turned on a lathe: `profile` lists [radius, distance] from its foot at `base` out along `way`.
function turned(into, profile, base, way, sides = 12) {
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...way));
  const at = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(...base);
  put(into, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), at);
}

// The lathe's profile of a closed round bar `long` with eased ends; and of a screw's head.
const bar = (r, long, ease = r * 0.35) => [[0, 0], [r - ease, 0], [r - ease * 0.3, ease * 0.3], [r, ease], [r, long - ease], [r - ease * 0.3, long - ease * 0.3], [r - ease, long], [0, long]];
const SCREW = [[0.008, 0], [0.007, 0.003], [0, 0.005]];

// A plate sawn to an outline of [z, y] corners about [x, y, z] and `thick` across the room, its edges
// rolled to `ease`.
function sawn(into, outline, thick, [x, y, z], ease = 0.006) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(-a, b)));
  const depth = thick - 2 * ease;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 1 });
  geometry.translate(0, 0, -depth / 2);
  put(into, smoothed(geometry, 0.85), new THREE.Matrix4().makeRotationY(PI / 2).setPosition(x, y, z));
}

// A webbing strap `high` tall about height y, laid along a run of [x, z] points with the room on its left.
function strap(into, run, y, high, thick = 0.004) {
  const rows = run.map(([x, z], i) => {
    const [a, b] = [run[Math.max(0, i - 1)], run[Math.min(run.length - 1, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [-(b[1] - a[1]) / long, 0, (b[0] - a[0]) / long];
    return { n, back: [x, z], face: [x + n[0] * thick, z + n[2] * thick] };
  });
  const [low, top] = [y - high / 2, y + high / 2];
  for (let i = 1; i < rows.length; i += 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    const at = ([x, z], level) => [x, level, z];
    for (const [p, n] of [[at(a.face, low), a.n], [at(b.face, low), b.n], [at(b.face, top), b.n], [at(a.face, low), a.n], [at(b.face, top), b.n], [at(a.face, top), a.n]]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(0, 0);
    }
    quad(into, [at(a.back, top), at(a.face, top), at(b.face, top), at(b.back, top)], [0, 1, 0]);
    quad(into, [at(a.back, low), at(a.face, low), at(b.face, low), at(b.back, low)], [0, -1, 0]);
  }
}

// How a printed plate is finished: enamel, or the builder's brushed steel, lit by the room's lamps as
// the wall it hangs on is.
const WORN = { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', bare: '#8C949A', scale: 1.3, grime: 0.3, relief: 0.2, spread: 0.2 };
const PRINT = {
  enamel: { rough: 0.55, metal: 0.1, wear: { ...WORN, chips: 0.002, mirror: 0.25, set: 'plastic', setScale: 0.5, setStrength: [1, 2, 1.4] } },
  steel: { rough: 0.42, metal: 0.2, wear: { ...WORN, chips: 0, mirror: 0.5, set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2] } },
};
function printed(draw, w, h, finish) {
  const material = std('#FFFFFF', { rough: finish.rough, metal: finish.metal, flat: false });
  material.map = canvasTex(Math.round(w), Math.round(h), draw);
  return wear(material, finish.wear);
}

// A rim of four rolled bars `wide` across standing `deep` proud round a face w by h about [x, y, z],
// which looks along `ry`.
function rim(into, w, h, [x, y, z], ry, wide, deep) {
  const [right, out] = [[Math.cos(ry), -Math.sin(ry)], [Math.sin(ry), Math.cos(ry)]];
  const lift = deep / 2 - 0.004;
  for (const s of [-1, 1]) {
    chip(into, w + wide * 2, wide, deep, x + out[0] * lift, y + s * (h + wide) / 2, z + out[1] * lift, ry);
    const side = s * (w + wide) / 2;
    chip(into, wide, h, deep, x + right[0] * side + out[0] * lift, y, z + right[1] * side + out[1] * lift, ry);
  }
}

// A stencilled plate hung on a wall: its print, set in a moulded tray with a rolled rim, and the four
// screws that hold it.
function plaque(zone, bins, w, h, draw, { x, y, z, ry = 0, ppm, finish = PRINT.enamel, tray = 'dark', wide = 0.014 }) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), printed(draw, w * ppm, h * ppm, finish));
  face.position.set(x, y, z);
  face.rotation.y = ry;
  zone.add(face);
  const [right, out] = [[Math.cos(ry), -Math.sin(ry)], [Math.sin(ry), Math.cos(ry)]];
  chip(bins[tray], w + wide, h + wide, 0.03, x - out[0] * 0.017, y, z - out[1] * 0.017, ry);
  rim(bins[tray], w, h, [x, y, z], ry, wide, 0.014);
  const inset = Math.min(0.03, h * 0.13);
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      const side = u * (w / 2 - inset);
      turned(bins.steel, SCREW, [x + right[0] * side, y + v * (h / 2 - inset), z + right[1] * side], [out[0], 0, out[1]], 8);
    }
  }
}

// A grab handle standing off a wall: a bar from a to b held `off` out along `out`, bent round into its
// two legs, each on a turned flange.
function handle(bins, a, b, out, off = 0.08) {
  const long = Math.hypot(...b.map((v, k) => v - a[k]));
  const along = b.map((v, k) => (v - a[k]) / long);
  const bend = 0.045;
  const at = (p, up, away) => p.map((v, k) => v + along[k] * up + out[k] * away);
  const arc = Array.from({ length: 6 }, (_, k) => [bend * (1 - Math.cos((k / 5) * PI / 2)), off - bend + bend * Math.sin((k / 5) * PI / 2)]);
  pipe(bins.trim, [a, ...arc.map(([up, away]) => at(a, up, away)), ...arc.reverse().map(([up, away]) => at(b, -up, away)), b], 0.016, 8);
  for (const p of [a, b]) turned(bins.steel, [[0.034, 0], [0.034, 0.006], [0.030, 0.010], [0.020, 0.011], [0.015, 0.018]], p, out);
}

// An oxygen bottle stood at [x, z]: its rolled foot, its domed shoulder with the red band under it,
// the neck's collar, the valve and its handwheel.
function bottle(bins, x, z) {
  const shoulder = Array.from({ length: 6 }, (_, k) => [0.034 + 0.056 * Math.cos((k / 5) * PI / 2), 0.835 + 0.08 * Math.sin((k / 5) * PI / 2)]);
  const up = [0, 1, 0];
  turned(bins.white, [[0.07, 0.04], [0.085, 0.048], [0.09, 0.062], ...shoulder], [x, 0, z], up, 18);
  turned(bins.trim, [[0.0895, 0.753], [0.092, 0.756], [0.092, 0.804], [0.0895, 0.807]], [x, 0, z], up, 18);
  turned(bins.steel, [[0.046, 0.9], [0.046, 0.92], [0.041, 0.928], [0.026, 0.93], [0.024, 0.985], [0.009, 0.994], [0.009, 1.012], [0, 1.014]], [x, 0, z], up);
  put(bins.trim, new THREE.TorusGeometry(0.032, 0.0065, 5, 12), new THREE.Matrix4().makeRotationX(PI / 2).setPosition(x, 1.006, z));
  rod(bins.steel, [x, 0.958, z], [x, 0.958, z + 0.05], 0.012, 8);
  rod(bins.trim, [x - 0.031, 1.006, z], [x + 0.031, 1.006, z], 0.004, 8);
}

// An equipment case w by h by d stood at y, its front to +z: a ribbed body, the lid over its seal, two
// draw latches at `latches` and a carrying handle between them.
function kitCase(bins, w, h, d, x, y, z, latches) {
  const seam = h * 0.6;
  const front = z + d / 2;
  soft(bins.dark, w, seam - 0.003, d, x, y + (seam - 0.003) / 2, z, 0.022);
  soft(bins.dark, w, h - seam - 0.003, d, x, y + (h + seam + 0.003) / 2, z, 0.022);
  cube(bins.black, w - 0.02, 0.03, d - 0.02, x, y + seam, z);
  for (const u of [-0.4, 0.4]) {
    cube(bins.dark, 0.034, seam - 0.03, 0.014, x + u * w, y + seam / 2, front + 0.002);
    cube(bins.dark, 0.034, h - seam - 0.026, 0.014, x + u * w, y + (h + seam) / 2, front + 0.002);
    cube(bins.dark, 0.034, 0.012, d - 0.05, x + u * w, y + h, z, ['-v']);
  }
  for (const at of latches) {
    cube(bins.steel, 0.036, 0.052, 0.012, at, y + seam, front + 0.004);
    cube(bins.steel, 0.024, 0.012, 0.012, at, y + seam - 0.016, front + 0.011, ['-w']);
  }
  const mid = (latches[0] + latches[1]) / 2;
  const grip = y + seam - 0.035;
  pipe(bins.black, [[mid - 0.055, grip, front - 0.004], [mid - 0.055, grip - 0.006, front + 0.022], [mid + 0.055, grip - 0.006, front + 0.022], [mid + 0.055, grip, front - 0.004]], 0.008, 8);
}

// An ammo can `long` along the wall at [x, y, z], its middle: a rolled body with a stamped front, the
// lid's lip and its bail handle.
function ammoCan(bins, long, x, y, z) {
  soft(bins.dark, 0.17, 0.16, long - 0.01, x, y - 0.005, z, 0.014);
  cube(bins.dark, 0.18, 0.026, long, x, y + 0.062, z);
  cube(bins.dark, 0.012, 0.08, long - 0.07, x - 0.085, y - 0.02, z);
  cube(bins.steel, 0.01, 0.05, 0.034, x - 0.091, y + 0.05, z);
  const reach = long * 0.25;
  pipe(bins.steel, [[x, y + 0.07, z - reach], [x, y + 0.1, z - reach], [x, y + 0.1, z + reach], [x, y + 0.07, z + reach]], 0.006, 8);
}

// A Martian navy vac suit stood in its locker at x, on the locker's floor, facing -z: boots, legs,
// the hard shell over the torso with its red band, the life-support pack on its back, arms at its
// sides, the collar ring, and the helmet with its dark visor.
function suit(bins, x, z) {
  const y = BASE + 0.02;
  for (const s of [-1, 1]) {
    const lx = x + s * 0.1;
    cube(bins.black, 0.13, 0.05, 0.27, lx, y + 0.025, z - 0.04);
    cube(bins.dark, 0.13, 0.14, 0.2, lx, y + 0.12, z - 0.01);
    rod(bins.white, [lx, y + 0.18, z], [lx, y + 0.52, z], 0.065, 6);
    cube(bins.dark, 0.12, 0.1, 0.05, lx, y + 0.53, z - 0.065);
    rod(bins.white, [lx, y + 0.56, z], [lx + s * 0.01, y + 0.92, z], 0.078, 6);
    // The arm: upper arm, elbow, forearm and glove.
    const sx = x + s * 0.27;
    rod(bins.white, [sx, y + 1.47, z], [sx + s * 0.03, y + 1.15, z - 0.01], 0.06, 6);
    cube(bins.dark, 0.1, 0.07, 0.1, sx + s * 0.03, y + 1.14, z - 0.01);
    rod(bins.white, [sx + s * 0.03, y + 1.13, z - 0.01], [sx + s * 0.02, y + 0.87, z - 0.05], 0.055, 6);
    cube(bins.dark, 0.08, 0.13, 0.1, sx + s * 0.02, y + 0.8, z - 0.05);
    cube(bins.trim, 0.1, 0.05, 0.12, sx, y + 1.42, z);
  }
  cube(bins.canvas, 0.36, 0.2, 0.24, x, y + 0.96, z);
  cube(bins.white, 0.46, 0.5, 0.28, x, y + 1.3, z);
  cube(bins.white, 0.38, 0.26, 0.04, x, y + 1.36, z - 0.155);
  cube(bins.trim, 0.47, 0.045, 0.29, x, y + 1.17, z);
  cube(bins.dark, 0.12, 0.08, 0.03, x + 0.08, y + 1.4, z - 0.18);
  cube(bins.dark, 0.4, 0.56, 0.14, x, y + 1.33, z + 0.2);
  cube(bins.steel, 0.3, 0.05, 0.3, x, y + 1.58, z);
  dome(bins.white, [x, y + 1.76, z], 0.165, { t1: PI * 0.78, rings: 5, sides: 10 });
  dome(bins.visor, [x, y + 1.76, z], 0.172, { t0: 0.95, t1: 1.8, a0: PI - 0.95, a1: PI + 0.95, rings: 2, sides: 5 });
}

// A carbine stood butt down in the rack at z, its side to the room: the shaped stock, the receiver
// with its magazine and grip, the slotted hand guard, the sights and the barrel; a shotgun is longer,
// with its tube under the barrel.
const STOCK = [[-0.055, 0.12], [0.046, 0.12], [0.055, 0.14], [0.044, 0.3], [0.036, 0.43], [-0.03, 0.43], [-0.034, 0.34], [-0.055, 0.25]];
const RECEIVER = [[-0.036, 0.41], [0.042, 0.41], [0.052, 0.45], [0.052, 0.76], [0.042, 0.79], [-0.03, 0.79], [-0.036, 0.75]];
const GRIP = [[-0.03, 0.51], [-0.03, 0.56], [-0.105, 0.485], [-0.1, 0.45], [-0.082, 0.44]];
const MAGAZINE = [[-0.03, 0.59], [-0.03, 0.655], [-0.08, 0.662], [-0.122, 0.68], [-0.13, 0.63], [-0.085, 0.604]];
function longGun(bins, x, z, shotgun = false) {
  const at = [x, 0, z];
  sawn(bins.black, STOCK, 0.044, at, 0.009);
  cube(bins.black, 0.05, 0.018, 0.106, x, 0.121, z - 0.004);
  sawn(bins.dark, RECEIVER, 0.056, at, 0.007);
  cube(bins.steel, 0.062, 0.09, 0.034, x, 0.645, z + 0.006);
  sawn(bins.black, GRIP, 0.034, at, 0.008);
  if (!shotgun) sawn(bins.black, MAGAZINE, 0.032, at, 0.006);
  const guard = shotgun ? [0.84, 1.04] : [0.79, 1.09];
  soft(bins.dark, 0.058, guard[1] - guard[0], 0.074, x, (guard[0] + guard[1]) / 2, z, 0.014);
  for (let y = guard[0] + 0.05; y < guard[1] - 0.03; y += 0.066) cube(bins.black, 0.062, 0.026, 0.036, x, y, z, ['+v', '-v']);
  sawn(bins.black, [[0.04, 0.5], [0.058, 0.51], [0.058, 0.76], [0.04, 0.78]], 0.022, at, 0.004);
  cube(bins.black, 0.03, 0.05, 0.03, x, 0.55, z + 0.066);
  const top = shotgun ? 1.36 : 1.3;
  const muzzle = [[0.0125, -0.24], [0.0125, top - 1.09], [0.0185, top - 1.082], [0.0185, top - 1.004], [0.0165, top - 1], [0.009, top - 1], [0.008, top - 1.03]];
  turned(bins.black, muzzle, [x, 1, z + (shotgun ? 0.014 : 0)], [0, 1, 0], 10);
  if (shotgun) turned(bins.steel, bar(0.017, 0.45), [x, 0.77, z - 0.022], [0, 1, 0], 10);
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const zone = zones.airlock;
  const mats = surfaces();
  const live = lamps();
  const visor = std('#0E1A22', { rough: 0.18, metal: 0.75 });
  const bins = { rib: bin(), bulkhead: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), white: bin(), canvas: bin(), pad: bin(), deck: bin(), visor: bin(), strip: bin(), caution: bin(), amber: bin(), red: bin() };
  const own = { lockers: {}, guns: null, board: null, open: OWNERS.map(() => false) };

  // The suit lockers: a row of four on a plinth over the boot rack, between frames, each with a
  // lamp inside its roof, its suit on its back wall and its door hung on its right as faced.
  const depth = BACK - FRONT;
  const mid = (FRONT + BACK) / 2;
  const span = LK.x[1] - LK.x[0];
  const centre = (LK.x[0] + LK.x[1]) / 2;
  cube(bins.rib, span + 0.16, 0.08, depth + 0.04, centre, TOP + 0.04, mid);
  cube(bins.rib, span + 0.16, 0.06, depth + 0.04, centre, BASE - 0.03, mid);
  OWNERS.forEach((owner, i) => {
    const x = lockerX(i);
    for (const s of [-1, 1]) cube(bins.rib, 0.04, TOP - BASE, depth, x + s * (WIDE / 2 - 0.02), (BASE + TOP) / 2, mid);
    cube(bins.pad, WIDE - 0.08, TOP - BASE - 0.1, 0.03, x, (BASE + TOP) / 2, BACK - 0.02, ['+w']);
    cube(bins.strip, WIDE - 0.2, 0.025, 0.05, x, TOP - 0.03, FRONT + 0.12);
    cube(bins.steel, 0.5, 0.04, 0.06, x, BASE + 1.62, BACK - 0.08);
    suit(bins, x, mid - 0.04);
    // The door, on its hinge at the locker's -x edge, swung toward the room as it opens.
    const hinge = new THREE.Group();
    hinge.position.set(x - WIDE / 2 + 0.03, BASE + 0.02, FRONT);
    zone.add(hinge);
    const face = bin();
    slab(face, WIDE - 0.06, TOP - BASE - 0.04, 0.03);
    const material = std('#FFFFFF', { rough: 0.6, metal: 0.3 });
    material.map = canvasTex(150, 360, lockerDoor);
    mesh(hinge, face, material, `roci-locker-door-${owner.id}`);
    own.lockers[owner.id] = { hinge, open: 0, index: i };
    hitBox(zone, `roci-locker-${owner.id}`, WIDE - 0.1, 1.9, 0.3, x, BASE + 1.05, FRONT - 0.2);
  });
  // Frames between the lockers' fronts, and the name board over them.
  for (let i = 0; i <= OWNERS.length; i += 1) {
    const x = (i < OWNERS.length ? lockerX(i) : lockerX(i - 1) - PITCH) + PITCH / 2;
    cube(bins.rib, PITCH - WIDE + 0.04, TOP - BASE + 0.1, 0.06, x, (BASE + TOP) / 2, FRONT + 0.01);
  }
  sign(zone, span + 0.1, 0.22, nameBoard, { x: centre, y: TOP + 0.2, z: FRONT - 0.01, ry: PI, ppm: 240 });

  // The mag-boot rack under the lockers: a shelf with a lip, a pair of boots under each locker with
  // their magnet lamps.
  cube(bins.deck, span + 0.1, 0.03, depth, centre, 0.06, mid);
  cube(bins.steel, span + 0.1, 0.05, 0.03, centre, 0.13, FRONT + 0.02);
  for (const x of [LK.x[0], centre, LK.x[1]]) cube(bins.rib, 0.05, BASE - 0.06, depth - 0.1, x, BASE / 2, mid);
  OWNERS.forEach((owner, i) => {
    for (const s of [-1, 1]) {
      const x = lockerX(i) + s * 0.12;
      cube(bins.black, 0.14, 0.06, 0.32, x, 0.105, mid - 0.04);
      cube(bins.steel, 0.12, 0.025, 0.28, x, 0.087, mid - 0.04);
      cube(bins.dark, 0.13, 0.2, 0.17, x, 0.235, mid + 0.04);
      cube(bins.dark, 0.13, 0.08, 0.14, x, 0.175, mid - 0.13);
      cube(bins.canvas, 0.135, 0.04, 0.18, x, 0.3, mid + 0.04);
      cube(bins.amber, 0.03, 0.02, 0.01, x, 0.2, mid - 0.205);
    }
  });

  // The suit board on the dorsal-starboard corner, redrawn as lockers open and shut.
  const corner = [LINE.hw - LINE.c / 2 - 0.035 * R2, LINE.zf - LINE.c / 2 - 0.035 * R2];
  soft(bins.dark, 1.04, 0.68, 0.03, corner[0] + 0.035 * R2, 1.55, corner[1] + 0.035 * R2, 0.012, { turn: -PI * 0.75 });
  rim(bins.dark, 0.96, 0.6, [corner[0], 1.55, corner[1]], -PI * 0.75, 0.032, 0.026);
  own.board = sign(zone, 0.96, 0.6, suitBoard(own.open), { x: corner[0], y: 1.55, z: corner[1], ry: -PI * 0.75, ppm: 300, fog: false });

  // The gun locker on the starboard wall: its body, the rifles in their rack and the shotgun, ammo
  // cans on the shelf over them, the keypad, the stencilled header, and the two mesh doors.
  const [cx0, cx1] = CAB.x;
  const [cz0, cz1] = CAB.z;
  const cw = cx1 - cx0;
  const cmid = (cz0 + cz1) / 2;
  for (const z of [cz0 + 0.02, cz1 - 0.02]) soft(bins.rib, cw, CAB.high, 0.04, (cx0 + cx1) / 2, CAB.high / 2, z, 0.014, { steps: 2 });
  soft(bins.rib, cw, 0.18, cz1 - cz0, (cx0 + cx1) / 2, CAB.high - 0.09, cmid, 0.02, { steps: 2 });
  soft(bins.rib, cw, 0.1, cz1 - cz0, (cx0 + cx1) / 2, 0.05, cmid, 0.02);
  cube(bins.bulkhead, 0.02, CAB.high, cz1 - cz0 - 0.08, cx1 - 0.01, CAB.high / 2, cmid, ['+u']);
  cube(bins.strip, 0.03, 0.02, cz1 - cz0 - 0.2, cx0 + 0.08, CAB.high - 0.2, cmid);
  soft(bins.steel, 0.06, 0.06, cz1 - cz0 - 0.1, cx1 - 0.12, 1.02, cmid, 0.016);
  soft(bins.steel, 0.12, 0.04, cz1 - cz0 - 0.1, cx1 - 0.1, 0.12, cmid, 0.012);
  // A rubber fork on the rail either side of each barrel.
  for (const dz of [0.2, 0.44, 0.68, 0.92, 1.18]) for (const s of [-1, 1]) cube(bins.black, 0.07, 0.034, 0.02, cx1 - 0.155, 1.02, cz0 + dz + s * 0.05, ['+u']);
  [0.0, 0.24, 0.48, 0.72].forEach((dz) => longGun(bins, cx1 - 0.14, cz0 + 0.2 + dz));
  longGun(bins, cx1 - 0.14, cz0 + 1.18, true);
  soft(bins.rib, cw - 0.04, 0.03, cz1 - cz0 - 0.08, (cx0 + cx1) / 2 + 0.02, 1.45, cmid, 0.01);
  [[0.25, 0.3], [0.62, 0.3], [1.02, 0.22]].forEach(([dz, l]) => {
    ammoCan(bins, l, cx1 - 0.15, 1.55, cz0 + dz);
  });
  // The keypad on its side: a moulded box, its lamp and three rows of keys.
  soft(bins.dark, 0.12, 0.2, 0.03, cx0 + 0.1, 1.2, cz1 + 0.015, 0.011, { steps: 2 });
  cube(bins.red, 0.06, 0.018, 0.01, cx0 + 0.1, 1.27, cz1 + 0.031);
  for (const row of [0, 1, 2]) for (const col of [-1, 0, 1]) cube(bins.steel, 0.02, 0.02, 0.012, cx0 + 0.1 + col * 0.028, 1.14 + row * 0.03, cz1 + 0.033, ['-w']);
  plaque(zone, bins, cz1 - cz0 - 0.1, 0.14, gunHeader, { x: cx0 - 0.005, y: CAB.high - 0.09, z: cmid, ry: -PI / 2, ppm: 420, wide: 0.01 });
  const high = CAB.high - 0.3;
  const leafWide = (cz1 - cz0) / 2 - 0.03;
  own.guns = [cz0 + 0.02, cz1 - 0.02].map((hz, k) => {
    const s = k === 0 ? 1 : -1;
    const hinge = new THREE.Group();
    hinge.position.set(cx0 - 0.02, 0.11, hz);
    zone.add(hinge);
    const grille = bin();
    for (const z of [0.02, leafWide - 0.02]) soft(grille, 0.03, high, 0.04, 0, high / 2, s * z, 0.011);
    for (const y of [0.02, high / 2, high - 0.02]) soft(grille, 0.028, 0.04, leafWide - 0.01, 0, y, s * leafWide / 2, 0.011);
    for (let z = 0.1; z < leafWide - 0.05; z += 0.08) rod(grille, [0, 0.02, s * z], [0, high - 0.02, s * z], 0.0065, 8);
    for (const y of [high * 0.25, high * 0.75]) rod(grille, [0, y, s * 0.03], [0, y, s * (leafWide - 0.03)], 0.0065, 8);
    // The latch's box and its lever, and the knuckles the leaf hangs by.
    soft(grille, 0.04, 0.22, 0.03, -0.03, high * 0.55, s * (leafWide - 0.08), 0.011);
    turned(grille, bar(0.011, 0.034), [-0.045, high * 0.58, s * (leafWide - 0.08)], [-1, 0, 0], 8);
    cube(grille, 0.012, 0.11, 0.022, -0.078, high * 0.58 - 0.035, s * (leafWide - 0.08));
    for (const y of [0.16, high / 2 + 0.14, high - 0.16]) turned(grille, bar(0.013, 0.09), [-0.016, y - 0.045, s * 0.006], [0, 1, 0], 8);
    mesh(hinge, grille, mats.rib, `roci-gun-leaf-${k}`);
    hinge.userData.turn = -s * SWING;
    return hinge;
  });
  hitBox(zone, 'roci-gun-locker', 0.3, high, cz1 - cz0 - 0.1, cx0 - 0.12, 0.11 + high / 2, cmid);

  // The sealed hatch down to the machine shop: its striped coaming, the plate with its stencils,
  // hinges on its keel edge, the dogging wheel; and its panel on the wall over it.
  const hh = 0.42;
  // The stripes repeat along each strip's length: along x for the two across the keel, along z for
  // the two either side.
  const stripe = (x0, z0, x1, z1) => {
    const n = Math.max(x1 - x0, z1 - z0) * 4;
    const uv = x1 - x0 >= z1 - z0 ? [[0, 0], [n, 0], [n, 1], [0, 1]] : [[0, 0], [0, 1], [n, 1], [n, 0]];
    quad(bins.caution, [[x0, 0.006, z0], [x1, 0.006, z0], [x1, 0.006, z1], [x0, 0.006, z1]], [0, 1, 0], uv);
  };
  const [hx0, hx1, hz0, hz1] = [HX - hh, HX + hh, HZ - hh, HZ + hh];
  stripe(hx0 - 0.09, hz0 - 0.09, hx1 + 0.09, hz0);
  stripe(hx0 - 0.09, hz1, hx1 + 0.09, hz1 + 0.09);
  stripe(hx0 - 0.09, hz0, hx0, hz1);
  stripe(hx1, hz0, hx1 + 0.09, hz1);
  for (const s of [-1, 1]) {
    cube(bins.steel, hh * 2, 0.025, 0.03, HX, 0.0125, HZ + s * (hh - 0.015));
    cube(bins.steel, 0.03, 0.025, hh * 2 - 0.06, HX + s * (hh - 0.015), 0.0125, HZ);
    rod(bins.steel, [HX + s * 0.22 - 0.08, 0.024, hz0 + 0.02], [HX + s * 0.22 + 0.08, 0.024, hz0 + 0.02], 0.016, 6);
  }
  const plate = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.75, metalness: 0.35, flatShading: true });
  plate.map = canvasTex(256, 256, hatchPlate);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(hh * 2 - 0.06, hh * 2 - 0.06), plate);
  top.position.set(HX, 0.014, HZ);
  top.rotation.x = -PI / 2;
  zone.add(top);
  const wheel = 0.13;
  const ring = Array.from({ length: 11 }, (_, k) => [HX + wheel * Math.cos((k / 10) * TAU), 0.03, HZ + wheel * Math.sin((k / 10) * TAU)]);
  pipe(bins.steel, ring, 0.012, 5);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + PI / 4;
    rod(bins.steel, [HX, 0.03, HZ], [HX + wheel * Math.cos(a), 0.03, HZ + wheel * Math.sin(a)], 0.009, 4);
  }
  cube(bins.dark, 0.06, 0.03, 0.06, HX, 0.025, HZ);
  const ventral = [LINE.hw - LINE.c / 2 - 0.035 * R2, LINE.zb + LINE.c / 2 + 0.035 * R2];
  const [vx, vz] = [ventral[0] + 0.035 * R2, ventral[1] - 0.035 * R2];
  soft(bins.dark, 0.4, 0.54, 0.03, vx, 1.47, vz, 0.012, { turn: -PI / 4 });
  // Its cover, for when nothing is shown on it: a raised plate with louvres, screwed at its corners.
  const cover = (across, y, out) => [vx + (across - out) * R2, 1.47 + y, vz + (across + out) * R2];
  soft(bins.rib, 0.33, 0.47, 0.014, ...cover(0, 0, 0.018), 0.006, { turn: -PI / 4 });
  for (let k = 0; k < 4; k += 1) chip(bins.dark, 0.22, 0.016, 0.014, ...cover(0, 0.02 - k * 0.034, 0.024), -PI / 4);
  for (const u of [-1, 1]) for (const v of [-1, 1]) turned(bins.steel, SCREW, cover(u * 0.143, v * 0.212, 0.025), [-R2, 0, R2], 8);
  sign(zone, 0.34, 0.46, hatchPanel, { x: ventral[0], y: 1.47, z: ventral[1], ry: -PI / 4, ppm: 300, fog: false });
  // The lamp over it, a glass dome in a turned bezel.
  turned(bins.steel, [[0.036, 0], [0.036, 0.022], [0.033, 0.027], [0.025, 0.027]], cover(0, 0.33, 0.005), [-R2, 0, R2], 16);
  turned(bins.red, [[0.026, 0], [0.025, 0.01], [0.019, 0.019], [0.01, 0.024], [0, 0.026]], cover(0, 0.33, 0.026), [-R2, 0, R2], 14);

  // The keel wall between the bulkhead and the ladder: oxygen bottles strapped in a rack and a
  // shelf of cases over them.
  const kz = LINE.zb + 0.14;
  const stood = [-2.0, -1.78, -1.56, -1.34];
  for (const x of stood) bottle(bins, x, kz);
  // Each strap runs from the wall round the end bottle, across the fronts of them all and back.
  const round = Array.from({ length: 7 }, (_, k) => [0.0925 * Math.cos((k / 6) * PI / 2), 0.0925 * Math.sin((k / 6) * PI / 2)]);
  const run = [[stood[0] - 0.0925, kz - 0.13], ...round.map(([a, b]) => [stood[0] - a, kz + b]), ...[...round].reverse().map(([a, b]) => [stood[3] + a, kz + b]), [stood[3] + 0.0925, kz - 0.13]];
  for (const y of [0.3, 0.68]) {
    strap(bins.canvas, run, y, 0.05);
    cube(bins.steel, 0.07, 0.064, 0.014, -1.67, y, kz + 0.098);
    turned(bins.steel, bar(0.007, 0.07), [-1.705, y, kz + 0.108], [1, 0, 0], 10);
  }
  soft(bins.rib, 0.9, 0.04, 0.24, -1.67, 0.04, kz, 0.012);
  soft(bins.rib, 1.0, 0.03, 0.26, -1.65, 1.38, LINE.zb + 0.13, 0.01);
  for (const x of [-2.04, -1.26]) sawn(bins.rib, [[0, 0], [0, -0.16], [0.03, -0.15], [0.21, -0.02], [0.21, 0]], 0.02, [x, 1.367, LINE.zb + 0.01], 0.005);
  kitCase(bins, 0.42, 0.24, 0.22, -1.9, 1.395, LINE.zb + 0.13, [-2.02, -1.78]);
  kitCase(bins, 0.36, 0.18, 0.22, -1.42, 1.395, LINE.zb + 0.13, [-1.52, -1.32]);

  // The ladder's foot marked out on the deck, read facing the rungs; and the lift's sign over its
  // door.
  const { well: W, lift: F } = LAYOUT;
  const foot = printed(ladderFoot, 300, 450, { rough: 0.8, metal: 0.3, wear: { ...WORN, grime: 0.5, chips: 0.006, mirror: 0.2, set: 'steel', setScale: 1.2, setStrength: [0.6, 1.1, 0.9] } });
  const marking = new THREE.Mesh(new THREE.PlaneGeometry(W.x[1] - W.x[0], W.z[1] - W.z[0]), foot);
  marking.position.set((W.x[0] + W.x[1]) / 2, 0.005, (W.z[0] + W.z[1]) / 2);
  marking.rotation.x = -PI / 2;
  zone.add(marking);
  plaque(zone, bins, 0.92, 0.3, (pen, w, h) => placard(pen, w, h, 'CREW LIFT', 'DECKS 1 - 5  ·  OPS'), { x: F.door, y: 2.72, z: F.z[1] + 0.045, ppm: 400 });

  // The AIRLOCK placard over the inner doors, on the locker room's face of the bulkhead.
  const bx = LAYOUT.inner.x;
  plaque(zone, bins, 1.2, 0.38, (pen, w, h) => placard(pen, w, h, 'AIRLOCK', 'INNER DOOR  ·  CHECK SEAL'), { x: bx + 0.045, y: 2.72, z: 0, ry: PI / 2, ppm: 400 });
  plaque(zone, bins, 0.56, 0.28, builderPlate, { x: bx + 0.045, y: 1.95, z: -2.0, ry: PI / 2, ppm: 900, finish: PRINT.steel, tray: 'steel', wide: 0.01 });

  // Grab handles: either side of the inner doors clear of where their leaves slide, by the
  // ladder's foot, on the lift's shaft and by the lockers.
  handle(bins, [bx + 0.04, 0.95, -1.6], [bx + 0.04, 1.75, -1.6], [1, 0, 0]);
  handle(bins, [bx + 0.04, 0.95, 2.25], [bx + 0.04, 1.75, 2.25], [1, 0, 0]);
  handle(bins, [W.x[0] - 0.25, 0.9, LINE.zb + 0.01], [W.x[0] - 0.25, 1.9, LINE.zb + 0.01], [0, 0, 1]);
  handle(bins, [F.x[0] - 0.04, 0.9, -1.55], [F.x[0] - 0.04, 1.8, -1.55], [-1, 0, 0]);
  handle(bins, [LK.x[1] + 0.3, 1.0, LINE.zf - 0.01], [LK.x[1] + 0.3, 1.8, LINE.zf - 0.01], [0, 0, -1]);

  // Conduits overhead: a run along the dorsal wall over the lockers and one along the starboard
  // wall, on brackets.
  for (const [dy, r] of [[0, 0.04], [0.11, 0.028], [-0.1, 0.022]]) {
    rod(bins.steel, [-2.25, 2.86 + dy, LINE.zf - 0.12], [LINE.hw - LINE.c - 0.05, 2.86 + dy, LINE.zf - 0.12], r, 6);
    rod(bins.rib, [LINE.hw - 0.12, 2.86 + dy, LINE.zb + LINE.c + 0.05], [LINE.hw - 0.12, 2.86 + dy, LINE.zf - LINE.c - 0.05], r, 6);
  }
  for (const x of [-1.8, -0.4, 1.0, 2.4]) cube(bins.rib, 0.05, 0.32, 0.12, x, 2.85, LINE.zf - 0.08);
  for (const z of [-1.2, 0.2, 1.6]) cube(bins.rib, 0.12, 0.32, 0.05, LINE.hw - 0.08, 2.85, z);
  // A clamp round each conduit at every bracket, and a union with its collar half way between two.
  const clamp = (r) => [[r, 0], [r + 0.009, 0.005], [r + 0.009, 0.065], [r, 0.07]];
  const union = (r) => [[r, 0], [r + 0.006, 0.034], [r + 0.013, 0.04], [r + 0.013, 0.064], [r + 0.006, 0.07], [r, 0.104]];
  for (const [dy, r] of [[0, 0.04], [0.11, 0.028], [-0.1, 0.022]]) {
    for (const x of [-1.8, -0.4, 1.0, 2.4]) turned(bins.dark, clamp(r), [x - 0.035, 2.86 + dy, LINE.zf - 0.12], [1, 0, 0], 10);
    for (const z of [-1.2, 0.2, 1.6]) turned(bins.dark, clamp(r), [LINE.hw - 0.12, 2.86 + dy, z - 0.035], [0, 0, 1], 10);
    turned(bins.steel, union(r), [0.3 + dy * 2, 2.86 + dy, LINE.zf - 0.12], [1, 0, 0]);
    turned(bins.rib, union(r), [LINE.hw - 0.12, 2.86 + dy, 0.85 + dy * 2], [0, 0, 1]);
  }

  meshes(zone, bins, { ...mats, visor, strip: live.strip, caution: live.caution, amber: live.amber, red: live.red }, 'airlock-lockers');
  return own;
}

///////////////
// Controls
///////////////

// The suit board shows each locker open or sealed; it is drawn again only when that changes.
function showOpen(own) {
  const now = OWNERS.map((owner) => own.lockers[owner.id].open > 0.02);
  if (now.every((v, i) => v === own.open[i])) return;
  own.open = now;
  const map = own.board?.material?.map;
  if (!map?.image?.getContext) return;
  suitBoard(now)(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

// Open a suit locker's door with a click and shut it with the next.
function swing(own, id, p, state) {
  const door = own?.lockers?.[id];
  if (!door) return;
  const k = smooth(p);
  door.open = state?.on ? k : 1 - k;
  door.hinge.rotation.y = SWING * door.open;
  showOpen(own);
}

export const controls = [
  ...OWNERS.map((owner) => ({
    id: owner.id === 'holden' ? 'airlock-suit' : `airlock-suit-${owner.id}`,
    part: `roci-locker-${owner.id}`,
    kind: 'door',
    label: owner.label,
    seconds: 0.9,
    move: (p, own, state) => swing(own, owner.id, p, state),
  })),
  {
    id: 'airlock-guns',
    part: 'roci-gun-locker',
    kind: 'door',
    label: 'Gun locker: open or shut it',
    seconds: 1.0,
    move: (p, own, state) => {
      const k = state?.on ? smooth(p) : 1 - smooth(p);
      for (const leaf of own?.guns ?? []) leaf.rotation.y = leaf.userData.turn * k;
    },
  },
];
