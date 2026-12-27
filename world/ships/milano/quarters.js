// Quill's quarters, under the cockpit to port of the forward wall, through the round arch from the
// lounge (frames 37 to 39): the stereo wall forward, its wood panel set among padded orange-brown
// rolls; the red padded wall inboard with its ladder; the orange roll-cushion chair before the
// stereo. Its measurements are plan.js's (LAYOUT, AREAS.quarters, DOORWAYS.quarters); design.md
// beside this file says what each follows.
//
// The stereo wall (37, 38): the wood-grain panel in its brushed-metal frame, the cassette in the
// middle in a silver window with five piano keys under it, a VU meter each side with a big chrome
// knob under it and two small knobs under that, a chrome grab handle at each end, stickers on the
// wood. Above and below it, banks of orange-brown leather rolls; beside it, dark rolls behind the
// vent panel with its lamp strip, the US flag patch, the smiley badge and the trading cards, the
// orange-haired troll doll on the ledge, and the two curved glass cubbies. Inboard, the red quilted
// wall with its ladder (a fitting, not a way anywhere) and the round lamp in its grey frame (39);
// conduit along the ceiling, racks of canisters on the lining.
//
// It owns the forward wall's port end, with the arch (ways.js builds the wall's starboard end and
// middle), and builds it into the quarters' zone, not the lounge's: the arch's doorway is in view
// whenever the wall is, so the quarters are drawn with it, and the lounge's triangles stay the
// lounge's own.
//
// The tape is one state for the whole ship, own.tape (parts.quarters.tape, which the cockpit may
// read): the keys play and stop it and step to the next track, the reels turn and the meters swing
// while it plays, and the control's tip says the track. There is no sound and no display.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the quarters and the arch (plan.js)
//   build({ zones })       builds into zones.quarters and returns what idle moves
//   controls               the tape's play / stop and next, the troll doll and berth curtain
//   idle(t, own, drive)    the tape, reels and meters, the troll, the stereo's lamp and the curtain
import { THREE, std, basic, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { wear, palette, relief, occlude, smoothed } from '../../../storyboard/shipkit.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, DECK, ROOF, WAIST, WALL, FORE, QUARTERS_END, LAYOUT, TRACKS, wallAt } from './plan.js';
import { LAMP, FACE, lit, materials, hash, unit, bin, quad, cube, rod, pipe, mesh, ringFrame, rolls, squareLamp, dot } from './kit.js';

export const AREAS = ALL_AREAS.quarters;
export const DOORWAYS = ALL_DOORWAYS.quarters;

///////////////
// Measurements
///////////////

const TAU = Math.PI * 2;
const ARCH = LAYOUT.arch;
const AY = DECK + ARCH.high - ARCH.r;               // the middle of the arch's circle, its crown ARCH.high over the floor
const RIM = 0.3;                                    // the arch frame's band outside the opening
const LIP = 0.08;                                   // the raised lip round the opening, inside the band
const JAMB = 0.45;                                  // the forward wall's middle (ways.js) ends here; the opening keeps outboard of it
const CLEAR = 0.34;                                 // and the frame outboard of the ladder's rail on the wall's middle
const INBOARD = WALL / 2;                           // the partition's face toward the quarters (ways.js builds the partition)
const AFT = FORE + WALL / 2;                        // the forward wall's face toward the quarters
const FRONT = QUARTERS_END;                         // the stereo wall's face
const MID = 6.5;                                    // the lining's middle station
const [SX, SY, SZ] = LAYOUT.stereo.at;              // the wood panel's middle, and its face
const WOOD = { w: LAYOUT.stereo.w, h: LAYOUT.stereo.h };
const RAIL = { w: 0.02, proud: 0.015 };             // the brushed-metal frame round the wood
// The stereo wall's bands of rolls, bottom to top: orange-brown below the ledge, dark behind the
// panel, orange-brown above to the ceiling.
const BANDS = { low: [LAYOUT.rolls.y[0], SY - 0.215], mid: [SY - 0.2, SY + 0.2], high: [SY + 0.215, LAYOUT.rolls.y[1]] };
const BULGE = 0.025;                                // how far a roll bulges off the wall
const LEDGE = { y: SY - 0.2, z: FRONT - 0.15 };     // the ledge under the panel the troll sits on: its top and its front
const WINDOW = { y: SY + 0.008, w: 0.165, h: 0.14, z: SZ - 0.012 };                 // the silver window round the cassette and its keys
const CASSETTE = { w: 0.112, h: 0.07, y: 0.024 };                                   // the cassette in it, its middle over the window's
const HUBS = { apart: 0.0235, y: 0.003, hub: 0.0085, empty: 0.009, full: 0.0165 };  // its two hubs and the packs on them
const KEYS = ['REW', 'PLAY', 'FF', 'STOP', 'EJECT'];
const KEY = { w: 0.022, h: 0.028, pitch: 0.026, y: -0.044, down: 0.006 };
const METER = { x: 0.205, y: 0.045, w: 0.1, h: 0.056 };     // the VU meters either side of the window
const KNOB = { x: 0.19, y: -0.035, r: 0.035 };              // the big chrome knob under each
const SMALL = { x: [0.215, 0.165], y: -0.105, r: 0.016 };   // and the two small ones under that
const HANDLE = { x: 0.29, y: [0.03, -0.095] };              // the chrome grab handles
const SPEED = 0.0476;                               // the tape's run past the heads, metres a second
const FAST = 12;                                    // and how many times that winding on
const TRACK_SECONDS = 200;                          // the length of a track
const BEAT = 0.5;                                   // the music's beat, for the meters
const RED_WALL = LAYOUT.redWall;
const PAD_X = RED_WALL.x;                           // the red wall's face
const LADDER = { x: RED_WALL.x + 0.25, z: [RED_WALL.z[0] + 0.35, RED_WALL.z[1] - 0.35] };
const [CHAIR_X, CHAIR_Z] = LAYOUT.rollChair;
const BERTH = LAYOUT.berth;
const CURTAIN_OPEN = 0.16;
const CURTAIN_SECONDS = 0.85;
const TROLL = [SX + WOOD.w / 2 + RAIL.w + 0.04, LEDGE.y, FRONT - 0.1];             // the troll doll on the ledge, beside the panel
const CUBBY = { x: [0.4, 0.74], y: [SY + 0.1, SY - 0.085], r: 0.073 };               // the two curved glass cubbies inboard of the panel

///////////////
// Small helpers
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, k) => a + (b - a) * k;

// A group named for a control, its middle at `at`, so the control is pointed at and reached there.
function part(parent, name, at) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// A three.js shape baked into a bin: turned about x, then y, then z, and moved to `at`.
function put(into, geometry, at, turn = [0, 0, 0]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.rotateX(turn[0]);
  g.rotateY(turn[1]);
  g.rotateZ(turn[2]);
  g.translate(...at);
  into.position.push(...g.attributes.position.array);
  into.normal.push(...g.attributes.normal.array);
  into.uv.push(...g.attributes.uv.array);
}

// A turned fitting with a stepped or rounded profile, gathered into one material. The light runs
// smoothly from one step of the profile to the next where it turns less than CREASE.
const CREASE = 0.8;
function turned(into, a, b, profile, sides = 20) {
  const d = sub(b, a);
  const axis = unit(d);
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const around = (k) => add(scale(side, Math.cos(k * TAU / sides)), scale(up, Math.sin(k * TAU / sides)));
  // How each step of the profile faces, as an angle from straight out toward the far end.
  const long = Math.hypot(...d);
  const lean = profile.slice(1).map(([h, r], i) => Math.atan2(profile[i][1] - r, (h - profile[i][0]) * long));
  const between = (i, j) => (lean[j] === undefined || Math.abs(lean[i] - lean[j]) > CREASE ? lean[i] : (lean[i] + lean[j]) / 2);
  const at = (r, h, n) => add(add(a, scale(d, h)), scale(n, r));
  const facing = (n, t) => add(scale(n, Math.cos(t)), scale(axis, Math.sin(t)));
  for (let i = 1; i < profile.length; i += 1) {
    const [[h0, r0], [h1, r1]] = [profile[i - 1], profile[i]];
    const [t0, t1] = [between(i - 1, i - 2), between(i - 1, i)];
    for (let k = 0; k < sides; k += 1) {
      const [u, v] = [around(k), around(k + 1)];
      quad(into, [at(r0, h0, u), at(r0, h0, v), at(r1, h1, v), at(r1, h1, u)], facing(add(u, v), lean[i - 1]), undefined, [facing(u, t0), facing(v, t0), facing(v, t1), facing(u, t1)]);
    }
  }
}

// A round knuckle where two round bars meet, so neither shows its open end.
const knuckle = (into, at, r) => put(into, new THREE.SphereGeometry(r, 12, 6), at);

// Strips of loose faces, each gathered for a material of its own, with the light running smoothly
// over all of them together: `strips` is [bin, where it goes] pairs.
function flowing(strips, crease = 0.9) {
  const all = strips.flatMap(([from]) => from.position);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
  const normals = smoothed(geometry, crease).attributes.normal.array;
  let start = 0;
  for (const [from, into] of strips) {
    into.position.push(...from.position);
    into.normal.push(...normals.slice(start, start + from.position.length));
    into.uv.push(...from.uv);
    start += from.position.length;
  }
}

// A flat outline in the x-y plane as a slab `deep` thick across z, its aft face at `z`; its edges
// eased by `ease`, inside the outline.
function slab(parent, outline, z, deep, material, name = '', ease = 0) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const made = new THREE.Mesh(smoothed(new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * ease, bevelEnabled: ease > 0, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2, curveSegments: 1 }), CREASE), material);
  made.position.z = z + ease;
  made.name = name;
  parent.add(made);
  return made;
}

// A flat picture on the stereo wall, facing aft: its middle [x, y, z] (+x is the viewer's left), its
// size, and the cell of the atlas it shows; `tilt` turns it in its own plane.
function decal(into, [x, y, z], w, h, [u0, v0, u1, v1], tilt = 0) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const at = (du, dv) => [x - (du * c - dv * s), y + (du * s + dv * c), z];
  quad(into, [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)], [0, 0, -1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// How everything in the room is worn (wear.js): soiled and rubbed by hard use, lit by no glow of
// its own but by the lamps and the room's fill. The photographed surfaces are laid over it.
const ROOM = 'milano-quarters';
const WORN = { ship: ROOM, room: 'room', ahead: 0, tint: '#FFF0DE', dirt: '#3A2C20', scale: 2, grime: 0.42, chips: 0.015, relief: 0.3, contrast: 1.4 };
const SOFT = { chips: 0, relief: 0.15, grime: 0.35, spread: 0.15 };
const PLATES = { set: 'panels', setScale: 1.3, setStrength: [0.3, 1.5, 0.9], mirror: 0.25, relief: 0.2 };
const STEEL = { set: 'steel', setScale: 0.9, setStrength: [0.5, 1, 0.9], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2], mirror: 0.4 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.9, 3, 1.4], mirror: 0.2 };
const HIDE = { ...SOFT, set: 'leather', setScale: 0.5, setStrength: [1, 3, 1.4], fill: 1.2 };
const CLOTH = { ...SOFT, set: 'canvas', setScale: 0.3, setStrength: [0.8, 1.8, 0.8], fill: 1.2 };
const BOARDS = { ...SOFT, set: 'veneer', setScale: 0.5, setStrength: [1.2, 1, 1.2], mirror: 0.15 };
const PRINT = { ...SOFT, grime: 0.25 };
// The set each of the room's own materials takes, and the kit's as they are used here.
const SURFACES = {
  metal: STEEL, lining: PLATES, plates: PLATES, dark: ENAMEL, machinery: BRUSHED, pale: ENAMEL, recess: ENAMEL, hub: ENAMEL,
  roll: HIDE, darkRoll: HIDE, leather: HIDE, pad: { ...HIDE, setScale: 0.35 }, linen: CLOTH, curtain: { ...CLOTH, setScale: 0.4 },
  suit: { ...CLOTH, setScale: 0.08 }, skin: PRINT, hair: PRINT,
};

// A material showing a canvas, shaded by the room's lamps and fill; `surface` how it is worn.
function painted(texture, { rough = 0.7, cut = false, surface = PRINT } = {}) {
  const made = std('#FFFFFF', { rough, flat: false });
  made.map = texture;
  if (cut) made.alphaTest = 0.5;
  return wear(made, { ...WORN, ...surface });
}

function servicePlate(title, code) {
  return (pen, w, h) => {
    pen.fillStyle = '#353D44';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#697378';
    pen.lineWidth = h * 0.07;
    pen.strokeRect(w * 0.035, h * 0.07, w * 0.93, h * 0.86);
    for (const [words, y, size] of [[title, 0.34, 0.28], [code, 0.68, 0.2]]) {
      text(pen, words, w * 0.5, h * y, { font: fitFont(pen, words, w * 0.78, Math.floor(h * size), FACE), color: '#D2D5CD', align: 'center', base: 'middle' });
    }
  };
}

///////////////
// The pictures
///////////////

// The wood of the stereo's panel, its grain running across, with its stickers (37) and the two
// small label plates under the knobs. u and v are across and down the wood, r in metres.
const WOOD_STICKERS = [
  { u: 0.05, v: 0.1, r: 0.016, kind: 'disc', fill: '#E8C53A', rim: '#B83228' },
  { u: 0.125, v: 0.08, r: 0.02, kind: 'blob', fill: '#F2EEE4', ink: '#C0392B' },
  { u: 0.1, v: 0.22, r: 0.014, kind: 'disc', fill: '#C0392B', rim: '#F2EEE4' },
  { u: 0.37, v: 0.14, r: 0.018, kind: 'blob', fill: '#F2EEE4', ink: '#8A5A3A' },
  { u: 0.66, v: 0.2, r: 0.017, kind: 'disc', fill: '#E9E6DA', rim: '#2E5A9A' },
  { u: 0.33, v: 0.76, r: 0.015, kind: 'disc', fill: '#D44A3A', rim: '#F2EEE4' },
  { u: 0.385, v: 0.9, r: 0.013, kind: 'square', fill: '#E8A33A', rim: '#F2EEE4' },
  { u: 0.625, v: 0.8, r: 0.019, kind: 'blob', fill: '#F2EEE4', ink: '#3A7AB8' },
  { u: 0.685, v: 0.9, r: 0.012, kind: 'disc', fill: '#2F8A4A', rim: '#E8E0C0' },
];

function sticker(pen, x, y, r, { kind, fill, rim, ink }, seed) {
  if (kind === 'disc') {
    pen.fillStyle = rim;
    dot(pen, x, y, r);
    pen.fillStyle = fill;
    dot(pen, x, y, r * 0.78);
    pen.fillStyle = 'rgba(30,20,10,0.55)';
    dot(pen, x + r * 0.15, y - r * 0.1, r * 0.25);
    return;
  }
  if (kind === 'square') {
    pen.fillStyle = rim;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    pen.fillStyle = fill;
    pen.fillRect(x - r * 0.8, y - r * 0.8, 1.6 * r, 1.6 * r);
    return;
  }
  // A die-cut cartoon: a white outline round a coloured figure.
  pen.fillStyle = fill;
  pen.beginPath();
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * TAU;
    const rr = r * (0.75 + 0.35 * hash(seed, k));
    pen[k ? 'lineTo' : 'moveTo'](x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  pen.closePath();
  pen.fill();
  pen.fillStyle = ink;
  dot(pen, x, y - r * 0.2, r * 0.38);
  pen.fillRect(x - r * 0.28, y, r * 0.56, r * 0.5);
}

function woodFace(pen, w, h) {
  const finish = pen.createLinearGradient(0, 0, w, h * 0.74);
  finish.addColorStop(0, '#49382B');
  finish.addColorStop(0.31, '#69513B');
  finish.addColorStop(0.62, '#5C4432');
  finish.addColorStop(1, '#47392D');
  pen.fillStyle = finish;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 1700; i += 1) {
    const y = hash(i, 3) * h;
    const x = hash(i, 6) * w - w * 0.24;
    const length = w * (0.04 + hash(i, 9) ** 2 * 0.66);
    const dark = hash(i, 4) > 0.45;
    pen.strokeStyle = dark ? `rgba(30,20,12,${0.06 + 0.18 * hash(i, 7)})` : `rgba(187,145,101,${0.08 + 0.22 * hash(i, 8)})`;
    pen.lineWidth = 0.5 + 1.1 * hash(i, 5);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.bezierCurveTo(x + length * 0.36, y + (hash(i, 14) - 0.5) * 13, x + length * 0.71, y - (hash(i, 16) - 0.5) * 9, x + length, y + (hash(i, 10) - 0.5) * 4);
    pen.stroke();
  }
  const px = w / WOOD.w;
  WOOD_STICKERS.forEach((s, i) => sticker(pen, s.u * w, s.v * h, s.r * px, s, i + 1));
  for (const s of WOOD_STICKERS) {
    for (let i = 0; i < 25; i += 1) {
      const angle = hash(i, s.u * 173) * TAU;
      const distance = (0.55 + 0.47 * hash(i, s.v * 317)) * s.r * px;
      pen.fillStyle = i % 3 ? 'rgba(104,83,62,0.37)' : 'rgba(209,191,151,0.52)';
      pen.fillRect(s.u * w + Math.cos(angle) * distance, s.v * h + Math.sin(angle) * distance, 2 + hash(i, 63) * 3, 1.4);
    }
  }
  const contact = (x, y, radius, seed) => {
    const stain = pen.createRadialGradient(x, y, radius * 0.32, x, y, radius);
    stain.addColorStop(0, 'rgba(35,22,17,0.40)');
    stain.addColorStop(0.54, 'rgba(173,131,90,0.38)');
    stain.addColorStop(1, 'rgba(146,110,76,0)');
    pen.fillStyle = stain;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    for (let i = 0; i < 42; i += 1) {
      const a = hash(i, seed) * TAU;
      const r = (0.54 + 0.48 * hash(i, seed + 5)) * radius;
      pen.fillStyle = i % 4 ? 'rgba(217,183,135,0.35)' : 'rgba(26,19,14,0.41)';
      pen.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.5 + hash(i, seed + 6) * 7, 1 + hash(i, seed + 7));
    }
  };
  for (const side of [-1, 1]) {
    const at = (x, y, r, seed) => contact(w / 2 + side * x * px, h / 2 - y * px, r * px, seed + side * 7);
    at(KNOB.x, KNOB.y, 0.062, 24);
    for (const x of SMALL.x) at(x, SMALL.y, 0.029, 33 + x * 17);
    for (const y of HANDLE.y) at(HANDLE.x, y, 0.038, 51 - y * 18);
  }
  for (let i = -2; i <= 2; i += 1) {
    const radius = i === -1 || i === 1 ? 0.034 : 0.020;
    contact(w / 2 + i * KEY.pitch * px, h * 0.72, px * radius, 74 + i);
  }
  // The label plates under the small knobs: pale, with dark printing.
  const off = (SMALL.x[0] + SMALL.x[1]) / 2 / WOOD.w;
  for (const u of [0.5 - off, 0.5 + off]) {
    const [pw, ph] = [0.06 * px, 0.012 * px];
    const [x, y] = [u * w - pw / 2, h * 0.955 - ph / 2];
    pen.fillStyle = '#D8D4C8';
    pen.fillRect(x, y, pw, ph);
    const name = u < 0.5 ? 'BASS   TREBLE' : 'LEVEL   BAL';
    text(pen, name, x + pw * 0.5, y + ph * 0.5, { font: fitFont(pen, name, pw * 0.88, Math.floor(ph * 0.58), FACE), color: '#39352F', align: 'center', base: 'middle' });
  }
}

function glassFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const flash = pen.createLinearGradient(0, 0, w, h * 0.9);
  flash.addColorStop(0, 'rgba(200,223,235,0.28)');
  flash.addColorStop(0.35, 'rgba(200,223,235,0.07)');
  flash.addColorStop(0.46, 'rgba(226,235,244,0.28)');
  flash.addColorStop(0.51, 'rgba(226,235,244,0.1)');
  flash.addColorStop(1, 'rgba(141,166,177,0.17)');
  pen.fillStyle = flash;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(222,230,224,0.26)';
  pen.lineWidth = h * 0.035;
  pen.strokeRect(w * 0.016, h * 0.015, w * 0.968, h * 0.97);
}

function brushedFace(pen, w, h) {
  const cx = w / 2, cy = h / 2;
  pen.fillStyle = '#676561';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * TAU;
    const light = 99 + Math.floor(42 * Math.cos(a * 2 + 0.86) + 17 * Math.cos(a + 1.8) + 7 * hash(i, 7));
    pen.fillStyle = `rgb(${light + 8},${light + 5},${light})`;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, w, a, a + TAU / 94);
    pen.fill();
  }
  for (let r = 4; r < w / 2; r += 3) {
    pen.strokeStyle = r % 2 ? 'rgba(236,233,221,0.18)' : 'rgba(45,42,39,0.16)';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 95; i += 1) {
    const angle = TAU * hash(i, 81);
    const r = w * (0.21 + 0.27 * hash(i, 86));
    const contact = Math.cos(angle + 0.55) ** 4;
    pen.fillStyle = i % 3 ? `rgba(46,39,33,${0.11 + 0.24 * contact})` : `rgba(236,225,205,${0.14 + 0.43 * contact})`;
    pen.fillRect(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, 1 + 4 * hash(i, 87), 1.2);
  }
  // Keep the square texture under the round metal cap.
  pen.globalCompositeOperation = 'destination-in';
  pen.fillStyle = '#FFFFFF';
  dot(pen, cx, cy, w / 2 - 1);
  pen.globalCompositeOperation = 'source-over';
}

function pianoKey() {
  const face = bin();
  const ring = (w, h, z) => [[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]];
  const [w, h] = [KEY.w / 2, KEY.h / 2];
  const inside = ring(w, h, 0.01);
  const rim = ring(w, h, -0.011);
  const top = ring(w * 0.88, h * 0.87, -0.014);
  quad(face, inside, [0, 0, 1]);
  quad(face, top, [0, 0, -1]);
  const normals = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  for (let i = 0; i < rim.length; i += 1) {
    const j = (i + 1) % rim.length;
    quad(face, [inside[i], inside[j], rim[j], rim[i]], normals[i]);
    quad(face, [rim[i], rim[j], top[j], top[i]], [normals[i][0], normals[i][1], -1]);
  }
  return face;
}

function keyFinish(pen, w, h) {
  const patina = pen.createRadialGradient(w * 0.43, h * 0.32, 1, w * 0.48, h * 0.43, w * 0.72);
  patina.addColorStop(0, '#E1DACC');
  patina.addColorStop(0.54, '#ABA99E');
  patina.addColorStop(1, '#777972');
  pen.fillStyle = patina;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 95; i += 1) {
    const x = w * hash(i, 41);
    const y = h * hash(i, 42);
    pen.fillStyle = i % 3 ? 'rgba(63,58,50,0.16)' : 'rgba(245,228,200,0.23)';
    pen.fillRect(x, y, 1 + hash(i, 11) * 6, 0.8);
  }
}

// A VU meter's face, lit from behind: the scale over the pivot, its red end, and the dark housing
// over the pivot at the bottom (37).
function meterFace(pen, w, h) {
  const paper = pen.createLinearGradient(0, 0, 0, h);
  paper.addColorStop(0, '#A9A18A');
  paper.addColorStop(0.6, '#D2C7A4');
  paper.addColorStop(1, '#ABA387');
  pen.fillStyle = paper;
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h * 1.02, h * 0.78];
  pen.strokeStyle = '#3A3226';
  pen.lineWidth = Math.max(1, h * 0.02);
  pen.beginPath();
  pen.arc(cx, cy, r, -Math.PI / 2 - 0.72, -Math.PI / 2 + 0.72);
  pen.stroke();
  pen.strokeStyle = '#B8322A';
  pen.lineWidth = h * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r, -Math.PI / 2 + 0.32, -Math.PI / 2 + 0.72);
  pen.stroke();
  pen.strokeStyle = '#3A3226';
  pen.lineWidth = Math.max(1, h * 0.018);
  for (let i = 0; i <= 10; i += 1) {
    const a = -Math.PI / 2 - 0.72 + (1.44 * i) / 10;
    const long = i % 5 === 0 ? 1.16 : 1.09;
    pen.beginPath();
    pen.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    pen.lineTo(cx + r * long * Math.cos(a), cy + r * long * Math.sin(a));
    pen.stroke();
  }
  for (const [name, x] of [['−20', 0.23], ['0', 0.62], ['+3', 0.77]]) {
    text(pen, name, w * x, h * 0.34, { font: fitFont(pen, name, w * 0.12, Math.floor(h * 0.095), FACE), color: '#4E4638', align: 'center', base: 'middle' });
  }
  text(pen, 'VU', cx, h * 0.6, { font: fitFont(pen, 'VU', w * 0.2, Math.round(h * 0.18), FACE, 700), color: '#3A3226', align: 'center', base: 'middle' });
  pen.fillStyle = '#2A241C';
  pen.fillRect(cx - w * 0.13, h * 0.74, w * 0.26, h * 0.26);
}

// The cassette, Awesome Mix Vol. 1, as it sits in the window (37, 38): its smoky shell, the cream
// label with the orange and red stripes and the hand-written title, the window in the middle and the
// two hub holes left clear, so the packs and the hubs behind them show through.
function cassetteFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#4A4440';
  pen.fillRect(0, 0, w, h);
  const [lx, ly, lw, lh] = [w * 0.06, h * 0.08, w * 0.88, h * 0.66];
  pen.fillStyle = '#EDE6D6';
  pen.fillRect(lx, ly, lw, lh);
  ['#E07A3A', '#D45A34', '#C23A30', '#E8A04A'].forEach((c, i) => {
    pen.fillStyle = c;
    pen.fillRect(lx, ly + lh * (0.62 + 0.07 * i), lw, lh * 0.04);
  });
  const title = 'Awesome Mix Vol. 1';
  text(pen, title, lx + lw * 0.06, ly + lh * 0.22, { font: fitFont(pen, title, lw * 0.6, Math.round(lh * 0.2), '"Marker Felt", "Comic Sans MS", cursive', 400), color: '#2A3A6A', base: 'middle' });
  // The window between the hubs and the hub holes, clear.
  const [hx, hy, hr] = [w / 2, h / 2 - (HUBS.y / CASSETTE.h) * h, (HUBS.hub / CASSETTE.w) * w * 1.25];
  pen.clearRect(w * 0.36, hy - h * 0.12, w * 0.28, h * 0.24);
  for (const s of [-1, 1]) {
    pen.save();
    pen.globalCompositeOperation = 'destination-out';
    dot(pen, hx + s * (HUBS.apart / CASSETTE.w) * w, hy, hr);
    pen.restore();
  }
  pen.fillStyle = '#3A3634';
  pen.fillRect(w * 0.2, h * 0.8, w * 0.6, h * 0.16);
}

// What is stuck round the stereo, each a cell of one atlas: [name, width, height, draw].
const CARD_COLOURS = [['#C0392B', '#F0E2C0'], ['#2F7A4A', '#E8E0C8'], ['#E0A03A', '#F2EEE4'], ['#3A6AB8', '#F0ECE0'], ['#8A3A8A', '#F2E6D8'], ['#D46A2A', '#EEE6D2']];

function card(colours, seed) {
  return (pen, w, h) => {
    const [edge, ground] = colours;
    pen.fillStyle = edge;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = ground;
    pen.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.66);
    // A figure on it, and the name strip under it.
    pen.fillStyle = ['#7A4A2A', '#3A5A8A', '#A83A2A', '#4A7A3A'][seed % 4];
    dot(pen, w * (0.4 + 0.2 * hash(seed, 1)), h * 0.26, Math.min(w, h) * 0.14);
    pen.fillRect(w * 0.3, h * 0.36, w * 0.4, h * 0.3);
    pen.fillStyle = '#F6F2E6';
    pen.fillRect(w * 0.08, h * 0.77, w * 0.84, h * 0.15);
    pen.fillStyle = '#3A3226';
    pen.fillRect(w * 0.14, h * 0.82, w * 0.5, h * 0.05);
  };
}

function flag(pen, w, h) {
  pen.fillStyle = '#E8D8A8';
  pen.fillRect(0, 0, w, h);
  const [x0, y0, fw, fh] = [w * 0.07, h * 0.1, w * 0.86, h * 0.8];
  for (let i = 0; i < 13; i += 1) {
    pen.fillStyle = i % 2 ? '#F4F0E8' : '#B8262C';
    pen.fillRect(x0, y0 + (fh * i) / 13, fw, fh / 13 + 0.5);
  }
  pen.fillStyle = '#2A3A78';
  pen.fillRect(x0, y0, fw * 0.42, fh * (7 / 13));
  pen.fillStyle = '#F4F0E8';
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 5; c += 1) dot(pen, x0 + fw * 0.42 * ((c + 0.5) / 5), y0 + fh * (7 / 13) * ((r + 0.5) / 4), Math.max(1, w * 0.008));
}

function smiley(pen, w, h) {
  const r = Math.min(w, h) / 2;
  pen.fillStyle = '#E8C030';
  dot(pen, w / 2, h / 2, r * 0.98);
  pen.fillStyle = '#2A2010';
  dot(pen, w / 2 - r * 0.32, h / 2 - r * 0.22, r * 0.11);
  dot(pen, w / 2 + r * 0.32, h / 2 - r * 0.22, r * 0.11);
  pen.strokeStyle = '#2A2010';
  pen.lineWidth = r * 0.1;
  pen.beginPath();
  pen.arc(w / 2, h / 2 + r * 0.02, r * 0.55, 0.2 * Math.PI, 0.8 * Math.PI);
  pen.stroke();
}

function badge(pen, w, h) {
  const r = Math.min(w, h) / 2;
  pen.fillStyle = '#E8E4D8';
  dot(pen, w / 2, h / 2, r * 0.98);
  pen.fillStyle = '#2E5A9A';
  dot(pen, w / 2, h / 2, r * 0.7);
  pen.fillStyle = '#E8C030';
  dot(pen, w / 2, h / 2, r * 0.28);
}

function apple(pen, w, h) {
  const r = Math.min(w, h) / 2;
  pen.fillStyle = '#C42A22';
  dot(pen, w / 2 - r * 0.22, h / 2 + r * 0.1, r * 0.62);
  dot(pen, w / 2 + r * 0.22, h / 2 + r * 0.1, r * 0.62);
  pen.fillStyle = '#3A7A2A';
  pen.fillRect(w / 2, h * 0.04, r * 0.12, r * 0.4);
}

// A star chart in a cubby: blue, with its grid, rings and stars.
function chart(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#0E2A52';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(120,180,240,0.55)';
    pen.lineWidth = Math.max(1, h * 0.012);
    for (let i = 1; i < 8; i += 1) {
      pen.beginPath();
      pen.moveTo((w * i) / 8, 0);
      pen.lineTo((w * i) / 8, h);
      pen.stroke();
    }
    for (const k of [0.25, 0.45]) {
      pen.beginPath();
      pen.arc(w * (0.3 + 0.4 * hash(seed, 2)), h * 0.55, h * k * 1.6, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = '#DCEBFF';
    for (let i = 0; i < 40; i += 1) dot(pen, hash(seed, i) * w, hash(seed + 7, i) * h, Math.max(1, h * 0.012 * (1 + hash(i, seed))));
  };
}

// Pack the pictures into one canvas: each gets a cell [u0, v0, u1, v1].
function atlas(items, ppm = 1400, width = 1024) {
  let [x, y, row] = [0, 0, 0];
  const cells = items.map(([, w, h]) => {
    const [cw, ch] = [Math.ceil(w * ppm), Math.ceil(h * ppm)];
    if (x + cw > width) [x, y, row] = [0, y + row + 4, 0];
    const cell = [x, y, cw, ch];
    x += cw + 4;
    row = Math.max(row, ch);
    return cell;
  });
  const height = 2 ** Math.ceil(Math.log2(y + row + 4));
  const texture = canvasTex(width, height, (pen) => {
    pen.clearRect(0, 0, width, height);
    items.forEach(([, , , draw], i) => {
      const [cx, cy, cw, ch] = cells[i];
      pen.save();
      pen.translate(cx, cy);
      draw(pen, cw, ch);
      pen.restore();
    });
  });
  const uv = Object.fromEntries(items.map(([name], i) => {
    const [cx, cy, cw, ch] = cells[i];
    return [name, [cx / width, 1 - (cy + ch) / height, (cx + cw) / width, 1 - cy / height]];
  }));
  return { texture, uv };
}

// The quilted red padding (39), one tile of it: diamonds stitched into the red.
function quilt(pen, w, h) {
  pen.fillStyle = '#7E2A20';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(40,8,4,0.7)';
  pen.lineWidth = w * 0.03;
  for (const s of [-1, 1]) {
    for (let k = -2; k <= 2; k += 1) {
      pen.beginPath();
      pen.moveTo(k * w * 0.5, s > 0 ? 0 : h);
      pen.lineTo(k * w * 0.5 + w, s > 0 ? h : 0);
      pen.stroke();
    }
  }
  // Each diamond stands up softly at its middle.
  for (const [x, y] of [[0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) {
    const swell = pen.createRadialGradient(x * w, y * h, 0, x * w, y * h, w * 0.34);
    swell.addColorStop(0, 'rgba(200,90,70,0.24)');
    swell.addColorStop(1, 'rgba(200,90,70,0)');
    pen.fillStyle = swell;
    pen.fillRect(0, 0, w, h);
  }
}

///////////////
// The shell: the arch in the forward wall, the lining, floor and ceiling
///////////////

// The arch's edge at radius r round its middle as [x, y] points, from the floor inboard over the
// crown to the floor outboard: cut at the floor, kept outboard of `low` and inside the lining.
function archEdge(r, low, steps = 64) {
  const drop = Math.asin(Math.min(1, (AY - DECK) / r));
  const [a0, a1] = [Math.PI + drop, -drop];
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const y = Math.max(DECK, AY + r * Math.sin(a));
    points.push([Math.min(wallAt(FORE, y) - 0.03, Math.max(low, ARCH.x + r * Math.cos(a))), y]);
  }
  return points;
}

// The forward wall's port end with the arch cut through it, as two outlines (below and above where
// the opening meets the wall's middle), and the arch's frame round the opening: a band, and a raised
// lip round the opening standing deeper; bolts and small lamps round the band, the switch panel.
function arch(zone, M, into) {
  // The wall is cut a little wider than the throat, which lines the cut and must not lie in it; nor
  // in the end of the wall's middle, inboard (ways.js).
  const opening = archEdge(ARCH.r + 0.012, JAMB);
  const flat = opening.map(([x], i) => (x <= JAMB + 1e-6 ? i : -1)).filter((i) => i >= 0);
  const [i0, i1] = [flat[0], flat[flat.length - 1]];
  const lining = [[wallAt(FORE, DECK), DECK], [wallAt(FORE, WAIST), WAIST], [wallAt(FORE, ROOF), ROOF]];
  slab(zone, [[JAMB, DECK], ...opening.slice(0, i0 + 1)], FORE - WALL / 2, WALL, M.wall);
  slab(zone, [...opening.slice(i1), ...lining, [JAMB, ROOF]], FORE - WALL / 2, WALL, M.wall, 'milano-quarters-wall');
  // Broad pressed cheeks frame a stepped, bevelled lip and a continuous steel throat.
  const edge = (r, low, dz) => archEdge(ARCH.r + r, low).map(([x, y]) => [x, y, FORE + dz]);
  const throat = (inside, outside, bin, normal) => {
    for (let i = 1; i < inside.length; i += 1) quad(bin, [inside[i - 1], inside[i], outside[i], outside[i - 1]], normal(i));
  };
  for (const s of [-1, 1]) {
    const front = () => [0, 0, s];
    const strips = [];
    const face = (inside, outside, into) => {
      const strip = bin();
      throat(inside, outside, strip, front);
      strips.push([strip, into]);
    };
    const outer = edge(RIM, CLEAR, s * 0.094);
    const shoulder = edge(RIM - 0.034, CLEAR + 0.012, s * 0.13);
    const cheek = edge(LIP, JAMB - 0.05, s * 0.138);
    const edgeLip = edge(LIP - 0.018, JAMB - 0.032, s * 0.162);
    const trim = edge(0.018, JAMB - 0.01, s * 0.162);
    const bore = edge(0, JAMB + 0.004, s * 0.138);
    face(outer, shoulder, into.machinery);
    face(shoulder, cheek, into.metal);
    face(cheek, edgeLip, into.dark);
    face(edgeLip, trim, into.pale);
    face(trim, bore, into.machinery);
    flowing(strips);
  }
  const bore = edge(0, JAMB + 0.004, -0.138);
  const lined = bin();
  throat(bore, edge(0, JAMB + 0.004, 0.138), lined, (i) => [ARCH.x - bore[i][0], AY - bore[i][1], 0]);
  flowing([[lined, into.machinery]]);
  const round = (r, a) => [ARCH.x + r * Math.cos(a), AY + r * Math.sin(a)];
  for (const a of [-0.45, -0.12, 0.68, 1.1, 1.48, 1.77, 2.08, 2.45]) {
    const [x, y] = round(ARCH.r + RIM * 0.58, a);
    if (x < CLEAR + 0.04 || x > wallAt(FORE, y) - 0.08 || y > ROOF - 0.02) continue;
    for (const s of [-1, 1]) {
      const z = FORE + s * 0.14;
      put(into.pale, new THREE.CylinderGeometry(0.017, 0.017, 0.008, 6), [x, y, z], [Math.PI / 2, 0, a]);
      const seam = (r) => [...round(ARCH.r + r, a), FORE + s * 0.144];
      rod(into.dark, seam(0.1), seam(0.25), 0.005);
    }
  }
  // The switch panel and paired hydraulic feeds on the lounge face (39).
  const [px, py] = round(ARCH.r + RIM * 0.5, 0.36);
  const switches = part(zone, 'milano-arch-switches', [px, py, FORE - 0.148]);
  switches.rotation.z = 0.36;
  const back = bin(), face = bin(), toggles = bin(), labels = bin();
  cube(back, [0, 0, 0], [0.141, 0.31, 0.034]);
  cube(face, [0, 0, -0.025], [0.116, 0.278, 0.018]);
  for (const x of [-0.037, 0, 0.037]) {
    cube(back, [x, -0.046, -0.035], [0.023, 0.059, 0.005]);
    rod(toggles, [x, -0.06, -0.038], [x, -0.034, -0.055], 0.008);
  }
  decal(labels, [0, 0.042, -0.036], 0.102, 0.064, [0, 0, 1, 1]);
  mesh(switches, back, M.machinery);
  mesh(switches, face, M.dark);
  mesh(switches, toggles, M.chrome);
  mesh(switches, labels, painted(canvasTex(112, 70, servicePlate('ACCESS', 'AUX / MAIN'))));
  const bulbs = bin();
  for (const [x, y] of [[0.032, 0.108], [-0.034, -0.105]]) cube(bulbs, [x, y, -0.038], [0.013, 0.02, 0.012]);
  mesh(switches, bulbs, lit(LAMP.amber));
  const caseAt = [2.82, DECK + 0.54, FORE - 0.17];
  cube(into.metal, caseAt, [0.35, 0.54, 0.22]);
  cube(into.machinery, [2.82, caseAt[1], caseAt[2] - 0.12], [0.288, 0.42, 0.04]);
  for (const x of [2.69, 2.95]) rod(into.pale, [x, DECK + 0.33, FORE - 0.31], [x, DECK + 0.75, FORE - 0.31], 0.014);
  for (const [x, r] of [[2.76, 0.039], [2.9, 0.031]]) {
    const a = [x, DECK + 0.81, FORE - 0.2];
    const b = [x - (x > 2.8 ? 0.18 : 0.09), DECK + 1.77, FORE - 0.12];
    hydraulic(into, a, b, r);
    pipe(into.dark, b, [b[0] - 0.2, ROOF - 0.05, FORE - 0.08], r * 0.72, 8);
  }
}

// The lining on the port side from z0 to z1, floor to ceiling, facing in.
function lining(into, z0, z1) {
  const ring = (z) => [DECK, WAIST, ROOF].map((y) => [wallAt(z, y), y, z]);
  const [a, b] = [ring(z0), ring(z1)];
  for (let i = 0; i < 2; i += 1) quad(into, [a[i], b[i], b[i + 1], a[i + 1]], [-1, 0, 0]);
}

function shell(zone, M, into) {
  // The floor and the ceiling, out to the lining; the sill through the arch; seams across the
  // floor's plates.
  const stations = [AFT, MID, FRONT];
  for (let i = 0; i < 2; i += 1) {
    const [z0, z1] = [stations[i], stations[i + 1]];
    quad(into.deck, [[INBOARD, DECK, z0], [wallAt(z0, DECK), DECK, z0], [wallAt(z1, DECK), DECK, z1], [INBOARD, DECK, z1]], [0, 1, 0]);
    quad(into.dark, [[INBOARD, ROOF, z0], [wallAt(z0, ROOF), ROOF, z0], [wallAt(z1, ROOF), ROOF, z1], [INBOARD, ROOF, z1]], [0, -1, 0]);
    lining(into.lining, z0, z1);
  }
  quad(into.pale, [[0.8, DECK + 0.004, FORE - 0.17], [2.2, DECK + 0.004, FORE - 0.17], [2.2, DECK + 0.004, AFT + 0.02], [0.8, DECK + 0.004, AFT + 0.02]], [0, 1, 0]);
  for (const z of [5.6, 6.8, 7.9]) quad(into.dark, [[INBOARD, DECK + 0.002, z - 0.012], [wallAt(z, DECK), DECK + 0.002, z - 0.012], [wallAt(z, DECK), DECK + 0.002, z + 0.012], [INBOARD, DECK + 0.002, z + 0.012]], [0, 1, 0]);
  // The lining's ribs, following it up from the floor and across the ceiling.
  for (const z of [5.5, 7.15]) {
    const at = (y) => [wallAt(z, y) - 0.04, y, z];
    rod(into.machinery, at(DECK), at(WAIST), 0.07);
    rod(into.machinery, at(WAIST), at(ROOF), 0.07);
    rod(into.machinery, [INBOARD + 0.02, ROOF - 0.04, z], [wallAt(z, ROOF) - 0.02, ROOF - 0.04, z], 0.07);
  }
  // The inboard wall: grey plates either side of the red wall, and its seams.
  const plate = (z0, z1) => quad(into.plates, [[INBOARD + 0.004, DECK, z0], [INBOARD + 0.004, DECK, z1], [INBOARD + 0.004, ROOF, z1], [INBOARD + 0.004, ROOF, z0]], [1, 0, 0]);
  plate(AFT, RED_WALL.z[0]);
  plate(RED_WALL.z[1], FRONT);
  for (const y of [DECK + 0.4, WAIST + 0.45]) {
    rod(into.dark, [INBOARD + 0.01, y, AFT], [INBOARD + 0.01, y, RED_WALL.z[0]], 0.02);
    rod(into.dark, [INBOARD + 0.01, y, RED_WALL.z[1]], [INBOARD + 0.01, y, FRONT], 0.02);
  }
  // The stereo wall itself behind its rolls, and its dark kick plate under them.
  slab(zone, [[INBOARD, DECK], [wallAt(FRONT, DECK), DECK], [wallAt(FRONT, WAIST), WAIST], [wallAt(FRONT, ROOF), ROOF], [INBOARD, ROOF]], FRONT, WALL, M.wall);
  cube(into.dark, [(INBOARD + wallAt(FRONT, DECK)) / 2, (DECK + BANDS.low[0]) / 2, FRONT - 0.03], [wallAt(FRONT, DECK) - INBOARD, BANDS.low[0] - DECK, 0.06]);
}

///////////////
// The stereo wall, frames 37 and 38
///////////////

// A bank of rolls across the stereo wall from y0 to y1, `count` of them, from x0 out to x1 or to the
// lining, each as wide as the lining lets it be.
function bank(into, y0, y1, count, x0, x1 = Infinity) {
  const pitch = (y1 - y0) / count;
  for (let i = 0; i < count; i += 1) {
    const [ya, yb] = [y0 + i * pitch, y0 + (i + 1) * pitch];
    const out = Math.min(x1, Math.min(wallAt(FRONT, ya), wallAt(FRONT, yb)) - 0.01);
    rolls(into, [out, ya, FRONT - 0.002], [-1, 0, 0], [0, 1, 0], out - x0, pitch, 1, [0, 0, -1], BULGE);
  }
}

function stereo(zone, M, into, own, mats) {
  // The rolls: orange-brown below the ledge and above the panel to the ceiling, dark behind the
  // panel's band; metal rims between the bands, the grey posts that divide the lower bank.
  bank(into.roll, BANDS.low[0], BANDS.low[1], 7, INBOARD);
  bank(into.darkRoll, BANDS.mid[0], BANDS.mid[1], 6, INBOARD);
  bank(into.roll, BANDS.high[0], BANDS.high[1], 11, INBOARD);
  const across = (y, h, deep) => cube(into.pale, [(INBOARD + wallAt(FRONT, y)) / 2, y, FRONT - deep / 2], [wallAt(FRONT, y) - INBOARD - 0.02, h, deep]);
  across(BANDS.mid[1] + 0.008, 0.016, 0.07);
  across(BANDS.low[0] - 0.008, 0.016, 0.07);
  for (const x of [1.06, 0.62]) cube(into.pale, [x, (BANDS.low[0] + BANDS.low[1]) / 2, FRONT - 0.04], [0.03, BANDS.low[1] - BANDS.low[0], 0.08]);
  // The ledge under the panel's band, from the cubbies out past the vent panel.
  const ledge = [0.5, wallAt(FRONT, LEDGE.y) - 0.02];
  cube(into.pale, [(ledge[0] + ledge[1]) / 2, LEDGE.y - 0.008, (LEDGE.z + FRONT) / 2], [ledge[1] - ledge[0], 0.016, FRONT - LEDGE.z]);
  cube(into.dark, [(ledge[0] + ledge[1]) / 2, LEDGE.y - 0.03, LEDGE.z + 0.01], [ledge[1] - ledge[0], 0.03, 0.02]);

  // The panel: dark behind the wood, the wood with its stickers, the brushed-metal frame round it
  // with the slotted tab over the middle of its top.
  const [hw, hh] = [WOOD.w / 2, WOOD.h / 2];
  cube(into.dark, [SX, SY, (SZ + FRONT) / 2 + 0.001], [WOOD.w + 2 * RAIL.w, WOOD.h + 2 * RAIL.w, FRONT - SZ - 0.002]);
  const wood = new THREE.Mesh(new THREE.PlaneGeometry(WOOD.w, WOOD.h), painted(canvasTex(Math.round(WOOD.w * 1500), Math.round(WOOD.h * 1500), woodFace), { rough: 0.59, surface: BOARDS }));
  wood.position.set(SX, SY, SZ);
  wood.rotation.y = Math.PI;
  wood.name = 'milano-stereo-wood';
  zone.add(wood);
  const railZ = SZ - RAIL.proud / 2 + 0.008;
  const railD = RAIL.proud + 0.02;
  for (const s of [-1, 1]) {
    cube(into.machinery, [SX, SY + s * (hh + RAIL.w / 2), railZ + 0.005], [WOOD.w + 2 * RAIL.w, RAIL.w + 0.005, railD]);
    cube(into.chrome, [SX, SY + s * (hh + RAIL.w / 2), railZ], [WOOD.w + 2 * RAIL.w, RAIL.w * 0.77, railD]);
    const rail = [[hw + 0.018, -hh], [hw - 0.006, -hh], [hw - 0.006, -0.064], [hw - 0.012, -0.055], [hw - 0.012, 0.052], [hw - 0.006, 0.064], [hw - 0.006, hh], [hw + 0.018, hh]];
    slab(zone, rail.map(([x, y]) => [SX + s * x, SY + y]), railZ - railD / 2, railD, M.chrome, '', 0.003);
  }
  const tab = [[-0.16, 0.007], [-0.137, -0.017], [0.137, -0.017], [0.16, 0.007]];
  slab(zone, tab.map(([x, y]) => [SX + x, SY + hh + y]), railZ - railD / 2 - 0.002, railD, M.chrome, '', 0.003);
  for (const [x0, n] of [[-0.115, 5], [-0.039, 9], [0.078, 5]]) for (let k = 0; k < n; k += 1) cube(into.dark, [SX + x0 + 0.009 * k, SY + hh - 0.002, railZ - 0.022], [0.0028, 0.01, 0.004]);

  // The silver window, the cassette in it with its reels, and the keys under it: the window and the
  // cassette are the control that plays and stops the tape, the keys the one that steps to the next.
  const win = part(zone, 'milano-tape-deck', [SX, WINDOW.y, WINDOW.z]);
  const frame = bin();
  const [ww, wh] = [WINDOW.w / 2, WINDOW.h / 2];
  for (const s of [-1, 1]) {
    cube(frame, [0, s * (wh - 0.006), -0.012], [WINDOW.w, 0.012, 0.043]);
    cube(frame, [s * (ww - 0.006), 0, -0.012], [0.012, WINDOW.h - 0.024, 0.043]);
  }
  cube(frame, [0, -0.026, -0.015], [WINDOW.w - 0.02, 0.008, 0.035]);
  mesh(win, frame, M.chrome);
  const recess = bin();
  quad(recess, [[ww, -wh, 0.01], [-ww, -wh, 0.01], [-ww, wh, 0.01], [ww, wh, 0.01]], [0, 0, -1]);
  mesh(win, recess, mats.recess);
  const mounts = bin();
  for (const s of [-1, 1]) {
    cube(mounts, [s * 0.058, CASSETTE.y + 0.015, 0.001], [0.013, 0.065, 0.014]);
    cube(mounts, [s * 0.057, CASSETTE.y - 0.031, -0.004], [0.019, 0.007, 0.011]);
    put(mounts, new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8), [s * 0.061, 0.051, -0.008], [Math.PI / 2, 0, 0]);
  }
  cube(mounts, [0, -0.015, -0.005], [0.058, 0.005, 0.012]);
  mesh(win, mounts, M.machinery);
  const cassette = new THREE.Mesh(new THREE.PlaneGeometry(CASSETTE.w, CASSETTE.h), painted(canvasTex(448, 280, cassetteFace), { rough: 0.5, cut: true }));
  cassette.position.set(0, CASSETTE.y, 0);
  cassette.rotation.y = Math.PI;
  win.add(cassette);
  own.reels = [-1, 1].map((s) => {
    const hub = new THREE.Group();
    hub.position.set(s * HUBS.apart, CASSETTE.y + HUBS.y, 0.0035);
    win.add(hub);
    const wound = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.002, 32).rotateX(Math.PI / 2), mats.tapeBrown);
    const radius = s > 0 ? HUBS.empty : HUBS.full;
    wound.scale.set(radius, radius, 1);
    wound.position.z = 0.0025;
    hub.add(wound);
    const teeth = bin();
    put(teeth, new THREE.CylinderGeometry(HUBS.hub * 0.7, HUBS.hub * 0.7, 0.003, 6), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 3; k += 1) put(teeth, new THREE.BoxGeometry(HUBS.hub * 1.6, 0.0022, 0.003), [0, 0, 0], [0, 0, (k / 3) * Math.PI]);
    mesh(hub, teeth, mats.hub);
    const axles = bin();
    put(axles, new THREE.CylinderGeometry(0.003, 0.0027, 0.002, 8), [0, 0, -0.0025], [Math.PI / 2, 0, 0]);
    mesh(hub, axles, M.dark);
    return { hub, pack: wound };
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.w - 0.025, 0.08), mats.meterGlass);
  pane.position.set(0, CASSETTE.y - 0.002, -0.024);
  pane.rotation.y = Math.PI;
  win.add(pane);
  const keys = part(zone, 'milano-tape-keys', [SX, WINDOW.y + KEY.y, WINDOW.z - 0.004]);
  own.keys = {};
  const keyMaterial = mats.pale.clone();
  keyMaterial.map = canvasTex(128, 128, keyFinish);
  wear(keyMaterial, { ...WORN, ...ENAMEL, setScale: 0.2 });
  const first = mesh(keys, pianoKey(), keyMaterial);
  KEYS.forEach((name, i) => {
    const key = i === 0 ? first : first.clone();
    key.position.set((2 - i) * KEY.pitch, 0, 0);
    if (i > 0) keys.add(key);
    own.keys[name] = key;
  });
  const ends = bin();
  for (const s of [-1, 1]) cube(ends, [s * (2.5 * KEY.pitch + 0.006), 0, 0.002], [0.01, KEY.h, 0.018]);
  mesh(keys, ends, M.chrome);

  // The VU meters, lit, in their bezels, with their needles; the knobs; the handles and the small
  // toggles over them; the pen left on the ledge.
  const faces = bin(), covers = bin(), caps = bin();
  const meterTex = canvasTex(Math.round(METER.w * 2000), Math.round(METER.h * 2000), meterFace);
  own.needles = [];
  for (const s of [-1, 1]) {
    const [mx, my] = [SX + s * METER.x, SY + METER.y];
    const [mw, mh] = [METER.w / 2, METER.h / 2];
    cube(into.dark, [mx, my, SZ + 0.001], [METER.w + 0.026, METER.h + 0.024, 0.006]);
    quad(faces, [[mx + mw, my - mh, SZ - 0.004], [mx - mw, my - mh, SZ - 0.004], [mx - mw, my + mh, SZ - 0.004], [mx + mw, my + mh, SZ - 0.004]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    decal(covers, [mx, my, SZ - 0.014], METER.w + 0.003, METER.h + 0.003, [0, 0, 1, 1]);
    for (const t of [-1, 1]) {
      cube(into.chrome, [mx, my + t * (mh + 0.004), SZ - 0.01], [METER.w + 0.019, 0.007, 0.016]);
      cube(into.machinery, [mx + t * (mw + 0.005), my, SZ - 0.009], [0.009, METER.h, 0.016]);
    }
    const pivot = new THREE.Group();
    pivot.position.set(mx, my - METER.h * 0.46, SZ - 0.007);
    zone.add(pivot);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.0016, METER.h * 0.78, 0.001), mats.needle);
    needle.position.y = METER.h * 0.39;
    pivot.add(needle);
    pivot.rotation.z = -0.72;
    own.needles.push(pivot);
    const [kx, ky] = [SX + s * KNOB.x, SY + KNOB.y];
    const k = KNOB.r;
    turned(into.chrome, [kx, ky, SZ], [kx, ky, SZ - 0.047], [[0, k], [0.18, k], [0.29, k * 0.86], [0.36, k * 0.76], [0.87, k * 0.67], [0.95, k * 0.645], [1, k * 0.59]], 32);
    decal(caps, [kx, ky, SZ - 0.047], k * 1.2, k * 1.2, [0, 0, 1, 1]);
    for (const dx of SMALL.x) {
      const [x, y, r] = [SX + s * dx, SY + SMALL.y, SMALL.r];
      turned(into.chrome, [x, y, SZ], [x, y, SZ - 0.022], [[0, r * 1.05], [0.8, r], [0.94, r * 0.95], [1, r * 0.85]], 24);
      decal(caps, [x, y, SZ - 0.022], r * 1.72, r * 1.72, [0, 0, 1, 1]);
      cube(into.dark, [x + r * 0.6, y, SZ - 0.0225], [r * 0.44, 0.0017, 0.002]);
    }
    const hx = SX + s * HANDLE.x;
    const path = [[0.009, HANDLE.y[0] + 0.008], [0.024, HANDLE.y[0] + 0.004],
      [0.032, HANDLE.y[0] - 0.008], [0.032, HANDLE.y[0] - 0.024],
      [0.032, HANDLE.y[1] + 0.024], [0.032, HANDLE.y[1] + 0.008],
      [0.024, HANDLE.y[1] - 0.004], [0.009, HANDLE.y[1] - 0.008]];
    for (let i = 1; i < path.length; i += 1) {
      const at = ([z, y]) => [hx, SY + y, SZ - z];
      pipe(i >= 3 && i <= 5 ? into.chrome : into.machinery, at(path[i - 1]), at(path[i]), 0.0068, 8);
    }
    for (const y of HANDLE.y) put(into.chrome, new THREE.CylinderGeometry(0.011, 0.012, 0.009, 16), [hx, SY + y, SZ - 0.0035], [Math.PI / 2, 0, 0]);
    cube(into.dark, [hx, SY + 0.07, SZ - 0.003], [0.012, 0.026, 0.006]);
    cube(into.chrome, [hx, SY + 0.074, SZ - 0.009], [0.006, 0.01, 0.008]);
  }
  own.faces = mesh(zone, faces, new THREE.MeshBasicMaterial({ map: meterTex, color: '#FFFFFF', fog: false, toneMapped: false }));
  mesh(zone, covers, mats.meterGlass);
  mesh(zone, caps, painted(canvasTex(160, 160, brushedFace), { rough: 0.41, cut: true }));
  put(into.dark, new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), [SX - 0.06, LEDGE.y + 0.006, LEDGE.z + 0.05], [0, 0, Math.PI / 2]);
  put(into.chrome, new THREE.CylinderGeometry(0.0055, 0.002, 0.04, 8), [SX - 0.13, LEDGE.y + 0.006, LEDGE.z + 0.05], [0, 0, Math.PI / 2]);

  // The vent panel beside the stereo, outboard: its grille of slats in a dark slot, the brackets
  // either side of it; under it, in the lower bank, the panel with its lamp strip; the same at the
  // inboard end.
  const vent = { x: [1.7, 1.87], y: [BANDS.mid[0] + 0.01, BANDS.mid[1] + 0.01] };
  const vx = (vent.x[0] + vent.x[1]) / 2;
  cube(into.pale, [vx, (vent.y[0] + vent.y[1]) / 2, FRONT - 0.03], [vent.x[1] - vent.x[0], vent.y[1] - vent.y[0], 0.06]);
  cube(into.dark, [vx, (vent.y[0] + vent.y[1]) / 2 - 0.01, FRONT - 0.061], [0.05, 0.28, 0.004]);
  for (let k = 0; k < 14; k += 1) cube(into.machinery, [vx, vent.y[0] + 0.065 + 0.02 * k, FRONT - 0.066], [0.046, 0.007, 0.006]);
  for (const s of [-1, 1]) {
    for (const y of [vent.y[1] - 0.1, vent.y[1] - 0.17]) {
      const bx = vx + s * 0.058;
      rod(into.machinery, [bx - 0.012, y - 0.02, FRONT - 0.064], [bx - 0.012, y + 0.01, FRONT - 0.064], 0.007);
      rod(into.machinery, [bx + 0.012, y - 0.02, FRONT - 0.064], [bx + 0.012, y + 0.01, FRONT - 0.064], 0.007);
      rod(into.machinery, [bx - 0.012, y + 0.01, FRONT - 0.064], [bx + 0.012, y + 0.01, FRONT - 0.064], 0.007);
    }
  }
  cube(into.machinery, [vx, vent.y[1] - 0.025, FRONT - 0.063], [0.13, 0.03, 0.006]);
  const ventLabel = bin();
  decal(ventLabel, [vx, vent.y[1] - 0.025, FRONT - 0.067], 0.105, 0.021, [0, 0, 1, 1]);
  mesh(zone, ventLabel, painted(canvasTex(160, 32, servicePlate('RECIRC', 'AIR'))));
  for (const x0 of [1.7, 0.3]) {
    const [x1, y0, y1] = [x0 + 0.18, BANDS.low[1] - 0.29, BANDS.low[1] - 0.02];
    cube(into.pale, [(x0 + x1) / 2, (y0 + y1) / 2, FRONT - 0.035], [x1 - x0, y1 - y0, 0.07]);
    const cells = [[0.5, 0.8, 0.8, 0.012], [0.18, 0.61, 0.12, 0.017], [0.42, 0.61, 0.12, 0.017], [0.75, 0.61, 0.21, 0.01], [0.25, 0.41, 0.29, 0.013], [0.58, 0.41, 0.12, 0.018], [0.82, 0.41, 0.12, 0.018], [0.25, 0.22, 0.22, 0.008]];
    for (const [i, [u, v, w, h]] of cells.entries()) {
      const x = x1 - u * (x1 - x0), y = y0 + v * (y1 - y0);
      cube(into.dark, [x, y, FRONT - 0.071], [w * (x1 - x0) + 0.008, h + 0.007, 0.007]);
      cube(i === 0 ? into.warm : i === 4 ? into.green : into.pale, [x, y, FRONT - 0.076], [w * (x1 - x0), h, 0.006]);
    }
  }

  // The two curved glass cubbies at the inboard end of the panel's band, one over the other: dark
  // inside with a star chart, a curved glass front, chrome caps at their ends and a sill under each.
  const glass = bin();
  for (const cy of CUBBY.y) {
    const [[x0, x1], r, z] = [CUBBY.x, CUBBY.r, FRONT - 0.002];
    cube(into.dark, [(x0 + x1) / 2, cy, FRONT - 0.021], [x1 - x0, 2 * r, 0.04]);
    const sides = 20;
    for (let k = 0; k < sides; k += 1) {
      const [a, b] = [(k / sides) * Math.PI, ((k + 1) / sides) * Math.PI];
      const at = (x, t) => [x, cy + r * Math.cos(t), z - r * Math.sin(t)];
      const m = (a + b) / 2;
      quad(glass, [at(x0, a), at(x1, a), at(x1, b), at(x0, b)], [0, Math.cos(m), -Math.sin(m)], [[1, 1 - k / sides], [0, 1 - k / sides], [0, 1 - (k + 1) / sides], [1, 1 - (k + 1) / sides]]);
    }
    for (const x of [x0, x1]) put(into.chrome, new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.017, 24, 1, false, Math.PI / 2, Math.PI), [x, cy, z], [0, 0, Math.PI / 2]);
    cube(into.pale, [(x0 + x1) / 2, cy + r, z - 0.018], [x1 - x0, 0.009, 0.031]);
    cube(into.chrome, [(x0 + x1) / 2, cy - r - 0.004, z - 0.04], [x1 - x0, 0.008, 0.08]);
    const itemX = cy > SY ? [0.53, 0.62] : [0.49, 0.65];
    for (const [i, x] of itemX.entries()) {
      const y = cy - 0.033 + 0.004 * i;
      const itemZ = z - 0.054;
      put(into.machinery, new THREE.CylinderGeometry(0.021, 0.027, 0.05, 18), [x, y, itemZ]);
      put(into.chrome, new THREE.CylinderGeometry(0.019, 0.021, 0.007, 18), [x, y + 0.026, itemZ]);
    }
  }
  mesh(zone, glass, mats.meterGlass, 'milano-cubbies');

  // Stuck round the stereo: the US flag patch, the smiley badge and the round badge, the trading
  // cards, the apple on the vent panel; and the star charts in the cubbies.
  const pictures = atlas([
    ['flag', 0.095, 0.058, flag],
    ['smiley', 0.056, 0.056, smiley],
    ['badge', 0.034, 0.034, badge],
    ['apple', 0.036, 0.036, apple],
    ...CARD_COLOURS.map((colours, i) => [`card${i}`, i % 3 === 1 ? 0.09 : 0.055, i % 3 === 1 ? 0.056 : 0.085, card(colours, i)]),
    ['chart0', 0.34, 0.12, chart(3)],
    ['chart1', 0.34, 0.12, chart(5)],
  ]);
  const stuck = bin();
  const z = FRONT - BULGE - 0.004;
  decal(stuck, [2.04, 3.44, z], 0.095, 0.058, pictures.uv.flag, -0.04);
  decal(stuck, [2.075, 3.36, z], 0.056, 0.056, pictures.uv.smiley);
  decal(stuck, [2.02, 3.365, z - 0.001], 0.034, 0.034, pictures.uv.badge);
  decal(stuck, [1.82, 3.4, FRONT - 0.062], 0.036, 0.036, pictures.uv.apple);
  decal(stuck, [1.915, 3.565, z], 0.055, 0.085, pictures.uv.card0, 0.03);
  decal(stuck, [1.955, 3.49, z - 0.002], 0.09, 0.056, pictures.uv.card1, -0.06);
  decal(stuck, [1.92, 3.32, z], 0.055, 0.085, pictures.uv.card2, 0.05);
  decal(stuck, [1.79, 3.31, FRONT - 0.071], 0.055, 0.085, pictures.uv.card3, -0.03);
  decal(stuck, [0.8, 3.5, z], 0.09, 0.056, pictures.uv.card4, 0.05);
  decal(stuck, [0.8, 3.37, z], 0.055, 0.085, pictures.uv.card5, -0.04);
  CUBBY.y.forEach((cy, i) => decal(stuck, [(CUBBY.x[0] + CUBBY.x[1]) / 2, cy, FRONT - 0.043], CUBBY.x[1] - CUBBY.x[0] - 0.02, 2 * CUBBY.r - 0.02, pictures.uv[`chart${i}`]));
  mesh(zone, stuck, painted(pictures.texture, { rough: 0.75, cut: true }), 'milano-stereo-stickers');

  // The troll doll on the ledge, its orange hair standing up, in its checked pyjamas (37).
  own.troll = part(zone, 'milano-troll', TROLL);
  own.troll.rotation.y = Math.PI;
  troll(own.troll, mats);
}

// A troll doll sitting at its group's origin, facing +z: its round body in pyjamas, its head with
// its tiny eyes and broad nose, its big ears, and its orange hair standing straight up off its crown
// and fanning out wide.
function troll(parent, mats) {
  const [skin, suit, locks, features] = [bin(), bin(), bin(), bin()];
  const blob = (into, c, r, sides = 12) => {
    const levels = Array.from({ length: 7 }, (_, i) => -Math.cos((i / 6) * Math.PI));
    const way = (a, b) => [Math.cos(a) * Math.sqrt(1 - b * b), b, Math.sin(a) * Math.sqrt(1 - b * b)];
    const at = (a, b) => way(a, b).map((v, d) => c[d] + r[d] * v);
    const normal = (a, b) => unit(way(a, b).map((v, d) => v / r[d]));
    for (let k = 0; k < sides; k += 1) {
      const [a0, a1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      for (let i = 1; i < levels.length; i += 1) {
        const spots = [[a0, levels[i - 1]], [a1, levels[i - 1]], [a1, levels[i]], [a0, levels[i]]];
        quad(into, spots.map((s) => at(...s)), way((a0 + a1) / 2, (levels[i - 1] + levels[i]) / 2), undefined, spots.map((s) => normal(...s)));
      }
    }
  };
  blob(suit, [0, 0.045, 0], [0.036, 0.045, 0.03]);
  blob(skin, [0, 0.112, 0.002], [0.033, 0.031, 0.031]);
  for (const s of [-1, 1]) {
    blob(skin, [s * 0.036, 0.118, -0.002], [0.012, 0.018, 0.006], 10);
    blob(skin, [s * 0.017, 0.008, 0.03], [0.014, 0.009, 0.022], 10);
    blob(suit, [s * 0.038, 0.05, 0.006], [0.012, 0.03, 0.012], 10);
    blob(skin, [s * 0.04, 0.022, 0.014], [0.009, 0.009, 0.009], 8);
    cube(features, [s * 0.012, 0.122, 0.031], [0.007, 0.008, 0.004]);
  }
  blob(skin, [0, 0.106, 0.033], [0.008, 0.007, 0.006], 8);
  cube(features, [0, 0.094, 0.031], [0.02, 0.003, 0.004]);
  for (const y of [0.025, 0.05, 0.075]) cube(features, [0, y, 0.031], [0.05, 0.003, 0.002]);
  blob(locks, [0, 0.151, -0.008], [0.039, 0.023, 0.032], 12);
  for (let k = 0; k < 15; k += 1) {
    const a = (k / 15) * TAU;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const root = [0.021 * c, 0.155, 0.018 * n - 0.008];
    const mid = [0.05 * c, 0.195 + 0.02 * hash(k, 8), 0.032 * n - 0.008];
    const tip = [(0.055 + 0.018 * hash(k, 3)) * c, 0.197 + 0.07 * hash(k, 9), 0.045 * n - 0.008];
    for (const side of [[0.004 * n, 0, -0.004 * c], [0, 0.005, 0]]) {
      quad(locks, [sub(root, scale(side, 1.8)), add(root, scale(side, 1.8)), add(mid, side), sub(mid, side)], [c, 0.4, n]);
      quad(locks, [sub(mid, side), add(mid, side), tip, tip], [c, 0.4, n]);
    }
  }
  mesh(parent, skin, mats.skin, 'milano-troll-body');
  mesh(parent, suit, mats.suit, 'milano-troll-suit');
  mesh(parent, locks, mats.hair, 'milano-troll-hair');
  mesh(parent, features, mats.ink, 'milano-troll-face');
}

///////////////
// The equipment recess, red wall and ladder (39)
///////////////

// One quilted pad on the red wall, puffed out at its middle, between z0 and z1, y0 and y1.
function pillow(into, [z0, z1], [y0, y1], puff) {
  // Finer toward its edges, where it turns in to the frame.
  const steps = [0, 0.03, 0.1, 0.25, 0.5, 0.75, 0.9, 0.97, 1];
  const swell = (k) => Math.sin(Math.PI * k) ** 0.45;
  const at = ([i, j]) => [PAD_X + puff * swell(i) * swell(j), lerp(y0, y1, j), lerp(z0, z1, i)];
  const strip = bin();
  for (let i = 1; i < steps.length; i += 1) {
    for (let j = 1; j < steps.length; j += 1) {
      const spots = [[steps[i - 1], steps[j - 1]], [steps[i], steps[j - 1]], [steps[i], steps[j]], [steps[i - 1], steps[j]]];
      quad(strip, spots.map(at), [1, 0, 0], spots.map(([u, v]) => [lerp(z0, z1, u) * 3, lerp(y0, y1, v) * 3]));
    }
  }
  flowing([[strip, into]], 1.2);
}

function inboard(zone, M, into, mats) {
  // The red wall: quilted pads in a dark frame, floor to ceiling.
  const zs = [RED_WALL.z[0], lerp(RED_WALL.z[0], RED_WALL.z[1], 0.5), RED_WALL.z[1]];
  const ys = [DECK + 0.53, DECK + 1.17, DECK + 1.81, ROOF - 0.04];
  const pads = bin();
  for (let i = 1; i < zs.length; i += 1) for (let j = 1; j < ys.length; j += 1) pillow(pads, [zs[i - 1] + 0.006, zs[i] - 0.006], [ys[j - 1] + 0.006, ys[j] - 0.006], 0.023);
  mesh(zone, pads, mats.pad, 'milano-red-wall');
  cube(into.dark, [(INBOARD + PAD_X) / 2, (DECK + ROOF) / 2, (RED_WALL.z[0] + RED_WALL.z[1]) / 2], [PAD_X - INBOARD, ROOF - DECK, RED_WALL.z[1] - RED_WALL.z[0]]);
  for (const z of zs) rod(into.dark, [PAD_X + 0.01, DECK, z], [PAD_X + 0.01, ROOF, z], 0.035);
  for (const y of ys) rod(into.dark, [PAD_X + 0.01, y, RED_WALL.z[0]], [PAD_X + 0.01, y, RED_WALL.z[1]], 0.014);
  cube(into.metal, [PAD_X + 0.01, DECK + 0.28, (zs[0] + zs[2]) / 2], [0.05, 0.51, zs[2] - zs[0]]);

  // The ladder against it: grey rails standing off the wall on brackets, flat treads with lipped
  // fronts, up to a shut hatch in the ceiling.
  for (const z of LADDER.z) {
    pipe(into.machinery, [LADDER.x, DECK + 0.06, z], [LADDER.x, ROOF - 0.03, z], 0.025, 8);
    for (const y of [DECK + 0.55, ROOF - 0.45]) {
      rod(into.machinery, [PAD_X + 0.05, y, z], [LADDER.x, y, z], 0.035);
      cube(into.pale, [LADDER.x, y, z], [0.058, 0.035, 0.056]);
    }
  }
  for (let y = DECK + 0.3; y < ROOF - 0.15; y += 0.3) {
    const z = (LADDER.z[0] + LADDER.z[1]) / 2;
    const w = LADDER.z[1] - LADDER.z[0];
    cube(into.machinery, [LADDER.x, y, z], [0.122, 0.026, w]);
    cube(into.pale, [LADDER.x + 0.062, y + 0.002, z], [0.012, 0.023, w - 0.046]);
    for (const dz of [-0.16, 0, 0.16]) cube(into.dark, [LADDER.x + 0.021, y + 0.014, z + dz], [0.065, 0.003, 0.045]);
  }
  const [hz0, hz1, hx0, hx1] = [LADDER.z[0] - 0.08, LADDER.z[1] + 0.08, PAD_X + 0.06, LADDER.x + 0.22];
  for (const [a, b] of [[[hx0, hz0], [hx1, hz0]], [[hx1, hz0], [hx1, hz1]], [[hx1, hz1], [hx0, hz1]], [[hx0, hz1], [hx0, hz0]]]) rod(into.machinery, [a[0], ROOF - 0.03, a[1]], [b[0], ROOF - 0.03, b[1]], 0.06);
  quad(into.dark, [[hx0, ROOF - 0.01, hz0], [hx1, ROOF - 0.01, hz0], [hx1, ROOF - 0.01, hz1], [hx0, ROOF - 0.01, hz1]], [0, -1, 0]);

  // A tilted octagonal bulkhead lamp is visible from the lounge through the arch.
  const lamp = part(zone, 'milano-quarters-round-lamp', [0.39, DECK + 1.13, 5.52]);
  lamp.rotation.y = 2.37;
  const plate = bin(), seal = bin(), lens = bin();
  cube(plate, [0, -0.32, -0.067], [0.34, 0.66, 0.1]);
  cube(plate, [0, 0.57, -0.067], [0.34, 0.69, 0.1]);
  const rim = [[0.255, -0.0275], [0.232, 0.012], [0.226, 0.022], [0.214, 0.0275], [0, 0.0275]].map(([r, h]) => new THREE.Vector2(r, h));
  put(plate, smoothed(new THREE.LatheGeometry(rim, 8), 0.7), [0, 0, 0], [Math.PI / 2, 0, Math.PI / 8]);
  ringFrame(seal, [0, 0, 0.036], 0.139, 0.174, 0.036, -Infinity, { sides: 20 });
  turned(lens, [0, 0, 0.047], [0, 0, 0.078], [[0, 0.138], [0.3, 0.128], [0.6, 0.108], [0.82, 0.076], [0.95, 0.038], [1, 0]], 32);
  const plateFace = bin();
  quad(plateFace, [[-0.108, 0.38, -0.014], [0.108, 0.38, -0.014], [0.108, 0.54, -0.014], [-0.108, 0.54, -0.014]], [0, 0, 1]);
  for (const s of [-1, 1]) for (const y of [-0.112, 0.112]) cube(seal, [s * 0.146, y, 0.026], [0.013, 0.013, 0.006]);
  mesh(lamp, plate, M.pale);
  mesh(lamp, seal, M.dark);
  mesh(lamp, lens, mats.lens);
  mesh(lamp, plateFace, painted(canvasTex(140, 104, servicePlate('SERVICE', 'LAMP / 04'))));
}

// Stepped hydraulic sleeves with a projecting collar at each end and a narrow exposed rod.
function hydraulic(into, a, b, r, sides = 12) {
  const at = (f) => add(a, scale(sub(b, a), f));
  pipe(into.pale, a, b, r * 0.57, sides);
  for (const [f0, f1, width] of [[0.06, 0.24, 1.31], [0.24, 0.47, 0.98], [0.47, 0.51, 1.2], [0.67, 0.72, 1.15], [0.77, 0.86, 1.28]]) {
    const radius = r * width;
    turned(into.machinery, at(f0), at(f1), [[0, r * 0.55], [0.1, radius * 0.86], [0.24, radius], [0.76, radius], [0.9, radius * 0.86], [1, r * 0.55]], sides);
  }
}

function equipment(zone, M, into) {
  // The shoulder is open in front of its rails. The dark hull skin sits behind the brackets.
  const [z0, z1] = [5.35, 6.94];
  const railX = (z, y) => wallAt(z, y) - 0.11;
  const skin = bin(), labels = bin();
  for (const y of [DECK + 1.53, DECK + 1.88]) {
    const at = (z, dy = 0) => [railX(z, y), y + dy, z];
    const a = at(z0, -0.138), b = at(z1, -0.138);
    const c = at(z1, 0.115), d = at(z0, 0.115);
    quad(skin, [a, b, c, d].map((p) => add(p, [0.085, 0, 0])), [-1, 0, 0]);
    rod(into.machinery, a, b, 0.041);
    rod(into.machinery, c, d, 0.027);
    for (const z of [z0, 5.92, 6.49, z1]) {
      const plate = at(z, -0.012);
      rod(into.machinery, at(z, -0.13), at(z, 0.115), 0.037);
      cube(into.pale, add(plate, [-0.017, 0, 0]), [0.035, 0.15, 0.07]);
      for (const dy of [-0.052, 0.052]) cube(into.dark, add(plate, [-0.036, dy, 0]), [0.008, 0.014, 0.015]);
    }
    const offset = y > 4 ? 0.055 : 0.083;
    const start = add(at(z0 + 0.09), [-offset, -0.007, 0]);
    const end = add(at(z1 - 0.07), [-offset, -0.007, 0]);
    hydraulic(into, start, end, 0.037);
    pipe(into.dark, add(start, [-0.04, -0.075, 0]), add(end, [-0.04, -0.075, 0]), 0.023, 6);
  }
  const [labelX, labelY, labelZ] = [railX(6.05, 3.75) - 0.125, 3.69, 6.05];
  quad(labels, [[labelX, labelY - 0.032, labelZ - 0.088], [labelX, labelY - 0.032, labelZ + 0.088], [labelX, labelY + 0.032, labelZ + 0.088], [labelX, labelY + 0.032, labelZ - 0.088]], [-1, 0, 0]);
  mesh(zone, skin, M.dark);
  mesh(zone, labels, painted(canvasTex(160, 60, servicePlate('PRESSURE', 'PORT MANIFOLD'))));
  // Bundled conduit leaves the rack and bends up across the head of the recess.
  for (const [i, x] of [0.68, 0.81, 1.6].entries()) {
    const route = [[x, ROOF - 0.08, AFT + 0.05], [x - 0.045 * i, ROOF - 0.11, 5.45], [x + 0.05, ROOF - 0.12, 6.9], [x + 0.04, ROOF - 0.08, 7.9]];
    for (let k = 1; k < route.length; k += 1) pipe(i === 1 ? into.dark : into.machinery, route[k - 1], route[k], 0.021 + i * 0.003, 7);
    for (const z of [5.22, 6.35, 7.65]) cube(into.pale, [x, ROOF - 0.105, z], [0.085, 0.055, 0.036]);
  }
  for (const [x, r] of [[1.08, 0.025], [1.21, 0.029]]) {
    hydraulic(into, [x, ROOF - 0.43, 5.79], [x, ROOF - 0.04, 5.82], r);
  }
}

///////////////
// The roll chair, frame 39
///////////////

// The five-roll chair sits within its plan footprint, turned toward the outboard recess.
function chair(zone, M, mats) {
  const seat = part(zone, 'milano-quarters-roll-chair', [CHAIR_X, DECK, CHAIR_Z]);
  seat.rotation.y = 0.58;
  const into = fittings();
  const [CX, y, CZ, w] = [0, 0, 0, 0.245];
  turned(into.dark, [CX, y, CZ], [CX, y + 0.04, CZ], [[0, 0.27], [0.4, 0.264], [0.75, 0.253], [0.94, 0.24], [1, 0.225], [1, 0]], 36);
  turned(into.machinery, [CX, y + 0.02, CZ], [CX, y + 0.45, CZ], [[0, 0.101], [0.06, 0.081], [0.12, 0.067], [0.19, 0.057], [0.45, 0.046], [0.78, 0.041], [0.88, 0.05], [0.95, 0.064], [1, 0.081]], 24);
  cube(into.machinery, [CX, y + 0.45, CZ + 0.02], [0.49, 0.03, 0.42]);
  // A cushion roll: domed ends and a slack middle.
  const dome = [0, 0.35, 0.7, 1.1, Math.PI / 2].map((a) => [0.11 * (1 - Math.cos(a)), Math.sin(a)]);
  const outline = [...dome, [0.5, 0.985], ...dome.map(([h, r]) => [1 - h, r]).reverse()];
  const cushion = (half, yy, zz, r) => turned(into.leather, [-half, yy, zz], [half, yy, zz], outline.map(([h, k]) => [h, k * r]), 18);
  for (const z of [CZ - 0.12, CZ + 0.013, CZ + 0.146]) cushion(w, y + 0.52, z, 0.066);
  const back = (k) => [y + 0.66 + 0.15 * k, CZ - 0.2 - 0.025 * k];
  for (let k = 0; k < 5; k += 1) {
    const [by, bz] = back(k);
    cushion(w, by, bz, 0.074);
  }
  const [hy, hz] = back(5.6);
  cushion(0.15, hy, hz, 0.064);
  for (const s of [-1, 1]) {
    const x = CX + s * (w + 0.02);
    const [ty, tz] = back(5.2);
    pipe(into.pale, [x, y + 0.45, CZ + 0.24], [x, y + 0.5, CZ - 0.2], 0.018, 6);
    pipe(into.pale, [x, y + 0.5, CZ - 0.2], [x, ty, tz], 0.018, 6);
    pipe(into.pale, [x, y + 0.75, CZ - 0.2], [x, y + 0.73, CZ + 0.105], 0.016, 6);
    pipe(into.pale, [x, y + 0.73, CZ + 0.105], [x, y + 0.47, CZ + 0.105], 0.016, 6);
    cube(into.dark, [x, y + 0.767, CZ - 0.04], [0.045, 0.021, 0.25]);
    for (const at of [[x, y + 0.45, CZ + 0.24], [x, y + 0.5, CZ - 0.2], [x, ty, tz], [x, y + 0.73, CZ + 0.105]]) knuckle(into.pale, at, 0.0185);
  }
  pipe(into.pale, [CX - w - 0.02, hy - 0.08, hz + 0.02], [CX + w + 0.02, hy - 0.08, hz + 0.02], 0.016, 6);
  finish(seat, into, M, mats);
}

///////////////
// The sleep recess
///////////////

function beddingFace(pen, w, h) {
  pen.fillStyle = '#625B54';
  pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) {
    pen.fillStyle = y % 2 ? 'rgba(215,199,172,0.12)' : 'rgba(18,14,10,0.15)';
    pen.fillRect(0, y, w, 1);
  }
  for (const u of [0.15, 0.18, 0.23]) {
    pen.fillStyle = u === 0.18 ? '#8B5F4D' : '#76564B';
    pen.fillRect(w * u, 0, w * 0.016, h);
  }
  for (let i = 0; i < 8; i += 1) {
    pen.strokeStyle = 'rgba(20,16,13,0.13)';
    pen.beginPath();
    pen.moveTo(w * i / 7, 0);
    pen.quadraticCurveTo(w * (i + 0.6) / 8, h / 2, w * (i - 0.25) / 7, h);
    pen.stroke();
  }
}

// A padded slab with tapered edges and a top that lies just proud of the stitched seam.
function bedding(into, [cx, cy, cz], [wide, high, long]) {
  // Each ring's height and how far in from the full outline it stands, as a share of the height.
  const shapes = [[0, 0.45], [0.1, 0.16], [0.28, 0], [0.62, 0], [0.82, 0.12], [0.93, 0.32], [0.98, 0.62], [1, 1.1]];
  const corner = Math.min(wide, long) * 0.13;
  const ring = (height, inset) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => [0, 1, 2, 3, 4].map((k) => {
    const a = (q + k / 4) * (Math.PI / 2);
    const off = inset * high * 0.55;
    const r = Math.max(corner - off, 0.01);
    const [x, z] = [wide / 2 - off - r, long / 2 - off - r];
    return [cx + sx * x + r * Math.cos(a), cy + high * (height - 0.5), cz + sz * z + r * Math.sin(a)];
  }));
  const rings = shapes.map(([height, inset]) => ring(height, inset));
  const strip = bin();
  const over = (corners) => corners.map(([x, , z]) => [(z - cz) / long + 0.5, (x - cx) / wide + 0.5]);
  for (let i = 1; i < rings.length; i += 1) {
    const [a, b] = [rings[i - 1], rings[i]];
    for (let k = 0; k < a.length; k += 1) {
      const next = (k + 1) % a.length;
      const corners = [a[k], a[next], b[next], b[k]];
      quad(strip, corners, [a[k][0] + a[next][0] - 2 * cx, i > 3 ? high * 4 : 0, a[k][2] + a[next][2] - 2 * cz], over(corners));
    }
  }
  const top = rings[rings.length - 1];
  for (let k = 0; k < top.length; k += 1) {
    const corners = [top[k], top[(k + 1) % top.length], [cx, top[k][1], cz], [cx, top[k][1], cz]];
    quad(strip, corners, [0, 1, 0], over(corners));
  }
  flowing([[strip, into]], 1);
}

function berth(zone, M, into, own, mats) {
  const [x, z] = BERTH.at;
  const [wide, long] = BERTH.half;
  const bed = part(zone, 'milano-berth', [x, DECK, z]);
  bed.rotation.y = BERTH.turn;
  cube(into.metal, [0.014, 0.27, 0], [wide * 2 - 0.038, 0.17, long * 2 - 0.036]);
  cube(into.machinery, [0.016, 0.35, 0], [wide * 2 - 0.037, 0.035, long * 2 - 0.023]);
  for (const dz of [-0.61, 0, 0.61]) {
    cube(into.dark, [-wide + 0.047, 0.19, dz], [0.036, 0.095, 0.42]);
    cube(into.pale, [-wide + 0.042, 0.19, dz], [0.014, 0.013, 0.15]);
    rod(into.machinery, [-wide + 0.061, 0.04, dz - 0.19], [-wide + 0.039, 0.343, dz - 0.19], 0.044);
  }
  const mattress = bin(), blanket = bin(), cushion = bin();
  bedding(mattress, [0, 0.407, 0], [0.68, 0.135, 1.82]);
  bedding(blanket, [-0.009, 0.482, -0.19], [0.672, 0.067, 1.37]);
  bedding(cushion, [0.023, 0.54, 0.64], [0.49, 0.12, 0.31]);
  mesh(bed, mattress, mats.linen);
  mesh(bed, blanket, painted(canvasTex(512, 256, beddingFace), { rough: 0.94, surface: CLOTH }));
  mesh(bed, cushion, mats.linen);
  const edge = -wide + 0.015;
  for (const dz of [-long, long]) {
    rod(into.machinery, [edge, 0.33, dz], [edge, 1.94, dz], 0.045);
    rod(into.metal, [edge, 1.94, dz], [0.2, 1.72, dz], 0.043);
    cube(into.pale, [edge, 1.91, dz], [0.09, 0.08, 0.066]);
  }
  const grip = part(bed, 'milano-berth-curtain', [edge - 0.008, 0, -long + 0.025]);
  const runner = bin(), drape = bin(), lead = bin();
  pipe(runner, [0, 1.93, 0], [0, 1.93, long * 2 - 0.05], 0.016, 8);
  for (const dz of [0.07, 0.87, 1.73]) cube(runner, [0, 1.95, dz], [0.056, 0.039, 0.036]);
  mesh(grip, runner, M.chrome);
  const width = long * 2 - 0.05;
  const strip = (u, v) => {
    const fold = Math.cos(u * TAU * 7);
    const out = 0.05 * Math.min(1, v / 0.94);         // it hangs clear of the mattress's edge
    return [0.015 - out + (0.016 + v * 0.006) * fold, 1.89 - 1.51 * v + Math.sin(u * TAU * 2) * 0.012 * v, u * width];
  };
  const folds = bin();
  for (let k = 0; k < 84; k += 1) {
    const [u0, u1] = [k / 84, (k + 1) / 84];
    for (const [v0, v1] of [[0, 0.07], [0.07, 0.94], [0.94, 1]]) quad(folds, [strip(u0, v0), strip(u1, v0), strip(u1, v1), strip(u0, v1)], [-1, 0, 0], [[u0, 1 - v0], [u1, 1 - v0], [u1, 1 - v1], [u0, 1 - v1]]);
  }
  flowing([[folds, drape]], 1.2);
  const cloth = mesh(grip, drape, mats.curtain, 'milano-berth-drape');
  cloth.scale.z = CURTAIN_OPEN;
  const pull = part(grip, 'milano-berth-curtain-pull', [0, 0, width * CURTAIN_OPEN]);
  pipe(lead, [-0.032, 1.24, 0], [-0.032, 1.43, 0], 0.014, 8);
  for (const y of [1.24, 1.43]) {
    pipe(lead, [-0.035, y, 0], [0.012, y, 0], 0.011, 6);
    knuckle(lead, [-0.032, y, 0], 0.0145);
  }
  mesh(pull, lead, M.chrome);
  own.curtain = { cloth, pull, width, start: 0, from: CURTAIN_OPEN, to: CURTAIN_OPEN };

  // A recessed rail and reading strip under the outboard shoulder, above the pillow.
  cube(into.machinery, [0.086, 1.32, 0.75], [0.35, 0.082, 0.08]);
  cube(into.warm, [0.086, 1.298, 0.704], [0.28, 0.022, 0.022]);
  finish(bed, into, M, mats);
}

///////////////
// Building it
///////////////

const fittingNames = ['metal', 'lining', 'plates', 'dark', 'pale', 'chrome', 'machinery', 'deck', 'roll', 'darkRoll', 'leather', 'white', 'warm', 'red', 'green', 'amber'];
const fittings = () => Object.fromEntries(fittingNames.map((name) => [name, bin()]));

function finish(group, into, M, mats) {
  const palette = { ...M, ...mats, white: lit(LAMP.square), warm: lit(LAMP.warm), red: lit(LAMP.red), green: lit(LAMP.green), amber: lit(LAMP.amber) };
  for (const [name, geometry] of Object.entries(into)) mesh(group, geometry, palette[name]);
}

export function build({ zones }) {
  const M = materials();
  M.chrome.color.set('#A5A39A');
  M.chrome.roughness = 0.43;
  // The room's fill: what the lamps' light throws back off the walls and the deck.
  palette(ROOM, {
    sky: new THREE.Color('#C6D0DC').multiplyScalar(1.1),
    ground: new THREE.Color('#A08A74').multiplyScalar(0.8),
  });
  for (const made of Object.values(M)) if (made.userData.wearWith) wear(made, { ...made.userData.wearWith, ship: ROOM, tint: WORN.tint, fill: 1 });
  M.wall = wear(std('#555C63', { rough: 0.65, metal: 0.35, flat: false }), { ...WORN, ...PLATES });
  const zone = zones.quarters;
  const own = { seen: { tape: 0, next: 0, curtain: 0 }, now: 0, poke: 0, lamps: {} };
  own.tape = tape();
  const padTex = canvasTex(128, 128, quilt);
  padTex.wrapS = THREE.RepeatWrapping;
  padTex.wrapT = THREE.RepeatWrapping;
  const mats = {
    metal: std('#59636C', { rough: 0.64, metal: 0.22 }),
    lining: std('#59636C', { rough: 0.64, metal: 0.22 }),
    plates: std('#747D87', { rough: 0.56, metal: 0.24 }),
    dark: std('#262D34', { rough: 0.73 }),
    machinery: std('#747D87', { rough: 0.52, metal: 0.24 }),
    pale: std('#989E9F', { rough: 0.58, metal: 0.26 }),
    roll: std('#78513A', { rough: 0.7 }),
    darkRoll: std('#3B352C', { rough: 0.72 }),
    leather: std('#81543D', { rough: 0.62 }),
    pad: Object.assign(std('#FFFFFF', { rough: 0.72 }), { map: padTex, normalMap: relief(padTex.image, { strength: 1.6, wrap: true }) }),
    recess: std('#31302C', { rough: 0.8 }),
    tapeBrown: std('#3A2418', { rough: 0.4 }),
    hub: std('#B8AD91', { rough: 0.5 }),
    needle: basic('#1E1A16'),
    meterGlass: Object.assign(basic('#E6ECED', { opacity: 0.72, depthWrite: false }), { map: canvasTex(128, 88, glassFace) }),
    lens: std('#D4D1C5', { rough: 0.7, emissive: '#D1D7D9', ei: 0.67, flat: false }),
    linen: std('#9B8D7A', { rough: 0.96 }),
    curtain: std('#774B3D', { rough: 0.94, side: THREE.DoubleSide }),
    skin: std('#D9A58A', { rough: 0.8 }),
    suit: std('#BDB29A', { rough: 0.9 }),
    hair: std('#BE733C', { rough: 1, side: THREE.DoubleSide }),
    ink: std('#2A1A14', { rough: 0.6 }),
  };
  for (const [name, surface] of Object.entries(SURFACES)) wear(mats[name], { ...WORN, ...surface });

  const threshold = part(zone, 'milano-round-threshold', [0, 0, 0]);
  const shellBins = fittings();
  shell(threshold, M, shellBins);
  arch(threshold, M, shellBins);
  finish(threshold, shellBins, M, mats);

  const wall = part(zone, 'milano-stereo-wall', [0, 0, 0]);
  const wallBins = fittings();
  stereo(wall, M, wallBins, own, mats);
  finish(wall, wallBins, M, mats);

  const recess = part(zone, 'milano-equipment-recess', [0, 0, 0]);
  const recessBins = fittings();
  inboard(recess, M, recessBins, mats);
  equipment(recess, M, recessBins);
  chair(recess, M, mats);
  squareLamp(recessBins.white, [1.25, ROOF - 0.012, MID], 0.2);
  cube(recessBins.dark, [1.25, ROOF - 0.006, MID], [0.3, 0.012, 0.3]);
  // Its moulded frame, standing round the glass.
  for (const s of [-1, 1]) {
    cube(recessBins.pale, [1.25 + s * 0.118, ROOF - 0.015, MID], [0.04, 0.03, 0.276]);
    cube(recessBins.pale, [1.25, ROOF - 0.015, MID + s * 0.118], [0.2, 0.03, 0.04]);
  }
  finish(recess, recessBins, M, mats);

  const sleeping = part(zone, 'milano-berth-recess', [0, 0, 0]);
  berth(sleeping, M, fittings(), own, mats);

  // The light: the square lamp over the middle of the room, and a warm lamp over the stereo that
  // lights its panel and comes up a little while the tape plays.
  const light = (colour, power, reach, at) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.6);
    lamp.position.set(...at);
    zone.add(lamp);
    return { light: lamp, power };
  };
  own.lamps.room = light('#D5E5FF', 4.1, 6, [1.34, ROOF - 0.39, 5.55]);
  own.lamps.stereo = light('#FFE2BC', 1.9, 3.4, [SX + 0.22, SY + 0.51, FRONT - 0.66]);
  // The room's own shade (shade.js), less what moves: the curtain, the troll and the tape's parts.
  const moving = [own.curtain.cloth, own.curtain.pull, own.troll, ...own.reels.map(({ hub }) => hub), ...own.needles, ...Object.values(own.keys)];
  occlude(zone, { skip: moving, wide: 0.18, strength: 0.58 });
  return own;
}

///////////////
// The tape
///////////////

// The ship's one tape: Awesome Mix Vol. 1, in Quill's deck.
export function tape() {
  return {
    playing: false,
    track: 0,
    into: 0,
    now: 0,
    wound: 0,
    supply: 0,
    take: 0,
    fast: false,
    fastUntil: -1,
    press() {
      this.playing = !this.playing;
    },
    skip() {
      this.track = (this.track + 1) % TRACKS.length;
      this.into = 0;
      this.fastUntil = this.now + 0.9;
      this.playing = true;
    },
  };
}

// The radius of the tape wound on a hub holding `k` of it.
const pack = (k) => Math.sqrt(HUBS.empty ** 2 + (HUBS.full ** 2 - HUBS.empty ** 2) * k);

// Run the tape on to t: the track plays on, the next starts when one ends (wrapping, as the deck
// turns the tape over at the end of the side), and the hubs turn at the speed the packs on them give.
export function runTape(tp, t) {
  const dt = Math.min(0.1, Math.max(0, t - tp.now));
  tp.now = t;
  tp.fast = t < tp.fastUntil;
  if (tp.playing && !tp.fast) {
    tp.into += dt;
    if (tp.into >= TRACK_SECONDS) {
      tp.into -= TRACK_SECONDS;
      tp.track = (tp.track + 1) % TRACKS.length;
    }
  }
  tp.wound = (tp.track + tp.into / TRACK_SECONDS) / TRACKS.length;
  const run = tp.fast ? SPEED * FAST : tp.playing ? SPEED : 0;
  tp.supply += (run / pack(1 - tp.wound)) * dt;
  tp.take += (run / pack(tp.wound)) * dt;
  return tp;
}

// The track the deck is on, as its controls' tips say it.
export function playing(tp) {
  const [title, artist] = TRACKS[tp.track];
  return `"${title}", ${artist} (${tp.track + 1} of ${TRACKS.length})`;
}

///////////////
// The controls
///////////////

// Whether this is a new press of a control: each is counted by the cabin.
function fresh(own, id, state) {
  const count = state?.count ?? 0;
  if (count === own.seen[id]) return false;
  own.seen[id] = count;
  return true;
}

// The troll's wobble once its hair is ruffled, `p` from 0 to 1: a quick rock that dies away.
export const wobble = (p) => 0.42 * Math.exp(-3.5 * p) * Math.sin(TAU * 3 * p);

// A key pressed in and let out over a press, `p` from 0 to 1.
const pressed = (p) => KEY.down * Math.sin(Math.PI * Math.min(1, Math.max(0, p * 1.2)));

export const controls = [
  {
    id: 'quarters-tape',
    part: 'milano-tape-deck',
    kind: 'button',
    label: 'Tape deck: play / stop Awesome Mix Vol. 1',
    tip: (own) => (!own?.tape ? 'Tape deck: play / stop Awesome Mix Vol. 1' : `Tape deck: ${own.tape.playing ? 'stop' : 'play'} ${playing(own.tape)}`),
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.tape) return;
      if (fresh(own, 'tape', state)) own.tape.press();
      const stop = own.keys?.STOP;
      if (stop) stop.position.z = own.tape.playing ? 0 : pressed(p);
    },
  },
  {
    id: 'quarters-next',
    part: 'milano-tape-keys',
    kind: 'button',
    label: 'Tape deck: next track',
    tip: (own) => (own?.tape ? `Tape deck: next track. Now ${playing(own.tape)}` : 'Tape deck: next track'),
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.tape) return;
      if (fresh(own, 'next', state)) own.tape.skip();
      const key = own.keys?.FF;
      if (key) key.position.z = pressed(p);
    },
  },
  {
    id: 'quarters-troll',
    part: 'milano-troll',
    kind: 'find',
    label: 'Troll doll: ruffle its hair',
    seconds: 1.6,
    move: (p, own) => {
      if (own) own.poke = p < 1 ? wobble(p) : 0;
    },
  },
  {
    id: 'quarters-curtain',
    part: 'milano-berth-curtain-pull',
    kind: 'curtain',
    label: 'Bunk curtain',
    seconds: CURTAIN_SECONDS,
    move(_p, own, state) {
      if (!own?.curtain || !fresh(own, 'curtain', state)) return;
      own.curtain.start = own.now;
      own.curtain.from = own.curtain.cloth.scale.z;
      own.curtain.to = state.on ? 1 : CURTAIN_OPEN;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The tape runs and the reels turn, PLAY stays down while it plays, the needles swing to the music,
// the stereo's lamp comes up a little; the troll rocks when its hair is ruffled and trembles as the
// ship shakes.
export function idle(t, own, drive = {}) {
  if (!own?.tape) return;
  own.now = t;
  const curtain = own.curtain;
  if (curtain && curtain.cloth.scale.z !== curtain.to) {
    const p = Math.min(1, Math.max(0, (t - curtain.start) / CURTAIN_SECONDS));
    const slide = lerp(curtain.from, curtain.to, p * p * (3 - 2 * p));
    curtain.cloth.scale.z = slide;
    curtain.pull.position.z = curtain.width * slide;
  }
  const tp = runTape(own.tape, t);
  (own.reels ?? []).forEach(({ hub, pack: wound }, i) => {
    hub.rotation.z = i ? tp.take : tp.supply;
    const r = pack(i ? tp.wound : 1 - tp.wound);
    wound.scale.set(r, r, 1);
  });
  const music = tp.playing && !tp.fast;
  if (own.keys) own.keys.PLAY.position.z = music ? KEY.down : 0;
  own.needles?.forEach((needle, i) => {
    const s = tp.into + i * 0.13;
    const beat = Math.exp(-((s % BEAT) / BEAT) * 6);
    const level = music ? Math.min(1, 0.35 + 0.18 * Math.sin(s * 2.3 + i) + 0.12 * Math.sin(s * 7.1 + 2 * i) + 0.3 * beat) : 0;
    needle.rotation.z = -0.72 + 1.44 * level;
  });
  const stereoLamp = own.lamps?.stereo;
  if (stereoLamp) stereoLamp.light.intensity = stereoLamp.power * (music ? 1.2 : 1);
  if (own.troll) {
    const shake = Math.min(1, Math.max(0, drive.shake ?? 0));
    const tremble = shake * 0.12 * Math.sin(t * 23) * Math.sin(t * 7.3);
    own.troll.rotation.z = (own.poke ?? 0) + tremble;
    own.troll.rotation.x = 0.5 * (own.poke ?? 0) * Math.sin(t * 9);
  }
}
