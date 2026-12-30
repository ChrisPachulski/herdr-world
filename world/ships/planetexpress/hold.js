// The cargo hold on the lower deck (36, 37): modelled in Blender over its stills (blender/hold.py,
// hold.glb) and put into the ship here. The riveted walls bowed like the hull, the purple ribs with
// their lightening holes, the planked deck, the dome lamps, the crate and the litter tray.
//
// What this file adds to the model: the shaft behind its after doorway and the companionway's ladder,
// up it to the hatch room's well; and the package marked DO NOT OPEN on the floor to port, whose flaps
// open on a tiny universe that rises out of it and turns (after "The Farnsworth Parabox"). The doors to
// the nose stair and their button are stair.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, the package's and the ladder's controls, and idle, which turns the universe.
import { THREE, basic, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL, hash, cushion } from './kit.js';
import { roomModel, read, sketch, hitBox } from './model.js';
import { OWN, PLACES, HOLD_Y, LAYOUT, COMPANION, LADDER, DOOR, GROW } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.hold;

const BYTES = await read(new URL('./hold.glb', import.meta.url));
const TONE = { bulkhead: '#495550', plank: '#8F9D9C', joint: '#273032', frame: '#493B41', plate: '#6B6B6B', rail: '#773E36', liner: '#295458' };
const PARCEL = LAYOUT.hold.package;                 // the DO NOT OPEN package
const CARTON = { w: 0.6, h: 0.5, flap: 2.05 };      // its width and height, and how far its flaps swing open
const UNIVERSE = { count: 400, r: 0.3, rise: 0.62, turn: 0.32 };

///////////////
// The shaft and its ladder
///////////////

function shaft(zone, paint) {
  const { at: [wx, wz], shaft: { x: [x0, x1], z: [z0, z1], high }, rungs } = COMPANION;
  const top = HOLD_Y + high;
  const kit = sketch();
  kit.box([x0, HOLD_Y - 0.06, z0], [x1, HOLD_Y, z1 + 0.1], TONE.joint);
  for (let k = 0; k < 7; k += 1) kit.box([x0 + 0.005 + k * 0.243, HOLD_Y - 0.02, z0], [x0 + 0.238 + k * 0.243, HOLD_Y + 0.002, z1 + 0.1], TONE.plank);
  kit.box([x0 - 0.04, HOLD_Y, z0], [x0, top + 0.1, z1], TONE.bulkhead);
  kit.box([x1, HOLD_Y, z0], [x1 + 0.04, top + 0.1, z1], TONE.bulkhead);
  kit.box([x0, HOLD_Y, z0 - 0.04], [x1, top + 0.1, z0], TONE.plate);
  // Overhead, round the well's own liner, which comes down to it from the hatch room.
  const r = 0.62;
  kit.box([x0, top, z0], [wx - r, top + 0.06, z1], TONE.frame).box([wx + r, top, z0], [x1, top + 0.06, z1], TONE.frame);
  kit.box([wx - r, top, z0], [wx + r, top + 0.06, wz - r], TONE.frame).box([wx - r, top, wz + r], [wx + r, top + 0.06, z1], TONE.frame);
  // The purple band along the foot of its walls, as the hold has it.
  for (const [a, b] of [[x0, x0 + 0.015], [x1 - 0.015, x1]]) kit.box([a, HOLD_Y, z0], [b, HOLD_Y + 0.16, z1], '#3A324A');
  // The ladder: two rails from the deck up into the well, a rung every 0.29 m, its feet and its stays.
  const half = 0.23;
  for (const side of [-1, 1]) {
    kit.rod([wx + side * half, HOLD_Y, rungs], [wx + side * half, -0.06, rungs], 0.028, TONE.rail, 14);
    kit.box([wx + side * half - 0.05, HOLD_Y, rungs - 0.05], [wx + side * half + 0.05, HOLD_Y + 0.03, rungs + 0.05], TONE.frame);
    for (const y of [0.6, 1.8]) kit.rod([wx + side * half, HOLD_Y + y, rungs], [wx + side * half, HOLD_Y + y, z0], 0.018, TONE.rail, 10);
  }
  for (let y = HOLD_Y + 0.3; y < -0.1; y += 0.29) kit.rod([wx - half, y, rungs], [wx + half, y, rungs], 0.02, TONE.rail, 12);
  kit.done(zone, 'pe-companionway', paint);
  hitBox(zone, 'pe-well-up', [0.7, 2.3, 0.24], [wx, HOLD_Y + 1.3, rungs]);
}

// The nose stair's doorway is a hand narrower than the model's: a jamb each side.
function jambs(kit) {
  const half = DOOR.half * GROW;
  for (const side of [-1, 1]) kit.box([side * half, 0, -0.07], [side * 0.88, 2.12, -0.035], TONE.frame);
}

///////////////
// The package
///////////////

// The package's side: brown card, a band of tape, and DO NOT OPEN in black marker.
function doNotOpen(pen, w, h) {
  pen.fillStyle = PAL.cardboard;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9A271';
  pen.fillRect(0, 0, w, h * 0.1);
  pen.save();
  pen.translate(w / 2, h * 0.58);
  pen.rotate(-0.06);
  const font = fitFont(pen, 'DO NOT', w * 0.8, Math.round(h * 0.26), '"Marker Felt", "Comic Sans MS", sans-serif', 800);
  text(pen, 'DO NOT', 0, -h * 0.06, { font, color: '#151515', align: 'center' });
  text(pen, 'OPEN', 0, h * 0.24, { font, color: '#151515', align: 'center' });
  pen.restore();
}

// The four walls of a square carton `w` across, its upright corners turned, from a profile of
// [in from its side, height] points; each side shows the whole of a drawing.
function cartonWall(w, h, profile) {
  const steps = 4;
  const turn = 0.026;
  const position = [];
  const uv = [];
  const index = [];
  const across = [-1, 1].flatMap((end) => Array.from({ length: steps + 1 }, (_, k) => [end, (Math.PI / 4) * (end < 0 ? k / steps - 1 : k / steps)]));
  for (let side = 0; side < 4; side += 1) {
    const [cos, sin] = [Math.cos(side * Math.PI / 2), Math.sin(side * Math.PI / 2)];
    for (const [inset, y] of profile) {
      for (const [end, a] of across) {
        const x = end * (w / 2 - turn) + (turn - inset) * Math.sin(a);
        const z = w / 2 - turn + (turn - inset) * Math.cos(a);
        position.push(x * cos + z * sin, y, z * cos - x * sin);
        uv.push(0.5 + x / w, y / h);
      }
    }
    const n = across.length;
    const from = side * n * profile.length;
    for (let j = 1; j < profile.length; j += 1) {
      for (let i = 1; i < n; i += 1) {
        const a = from + (j - 1) * n + i - 1;
        index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return smoothed(geometry, 1.0);
}
// The DO NOT OPEN package: an open-topped box of brown card, its four flaps hinged at its top
// edges, and in it the tiny universe of "The Farnsworth Parabox": 400 stars in two spiral arms
// round a soft violet core, which rises out of the box as the flaps open.
function parcel(zone) {
  const [px, py, pz] = PARCEL;
  const { w, h } = CARTON;
  const group = new THREE.Group();
  group.name = 'pe-do-not-open';
  group.position.set(px, py, pz);
  group.rotation.y = 0.2;
  zone.add(group);
  const card = basic('#B08650', { fog: false });
  const label = basic('#FFFFFF', { fog: false });
  label.map = canvasTex(256, 216, doNotOpen);
  const inside = basic('#7A5C3A', { fog: false });
  const wall = 0.012;
  // The label on each side, running round the box's rounded corners and over its rim to the darker
  // card inside.
  group.add(new THREE.Mesh(cartonWall(w + wall, h, [[0, 0], [0, h - 0.005], [0.003, h - 0.001], [wall - 0.003, h - 0.001], [wall, h - 0.005]]), label));
  group.add(new THREE.Mesh(cartonWall(w + wall, h, [[wall, h - 0.005], [wall, 0]]), inside));
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, wall, w), inside);
  bottom.position.set(0, wall / 2, 0);
  group.add(bottom);
  // The flaps: the outer pair hinged along the edges at +-x meet in the middle; the inner pair,
  // hinged at +-z, lie under them.
  const flaps = [];
  const tape = basic('#C9A271', { fog: false });
  for (const side of [-1, 1]) {
    const outer = new THREE.Group();
    outer.position.set(side * (w / 2), h + 0.006, 0);
    group.add(outer);
    const lid = new THREE.Mesh(cushion(w / 2 - 0.004, w - 0.004, 0.008, 0.02).rotateX(-Math.PI / 2), card);
    lid.position.set(-side * (w / 4), 0, 0);
    outer.add(lid);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.004, w - 0.044), tape);
    seam.position.set(-side * (w / 2 - 0.022), 0.005, 0);
    outer.add(seam);
    flaps.push({ hinge: outer, axis: 'z', sign: -side, outer: true });
    const inner = new THREE.Group();
    inner.position.set(0, h - 0.003, side * (w / 2));
    group.add(inner);
    const under = new THREE.Mesh(cushion(w - 0.03, w / 2 - 0.04, 0.008, 0.02).rotateX(-Math.PI / 2), inside);
    under.position.set(0, 0, -side * (w / 4 - 0.02));
    inner.add(under);
    flaps.push({ hinge: inner, axis: 'x', sign: side, outer: false });
  }
  // The universe: a disc of stars in two arms wound round its middle, placed by hash.
  const universe = new THREE.Group();
  universe.name = 'pe-parcel-universe';
  universe.position.set(0, h * 0.5, 0);
  universe.visible = false;
  group.add(universe);
  const disc = new THREE.Group();
  disc.rotation.set(0.42, 0, 0.18);
  universe.add(disc);
  const position = new Float32Array(UNIVERSE.count * 3);
  const colour = new Float32Array(UNIVERSE.count * 3);
  const tint = new THREE.Color();
  const core = new THREE.Color('#FFE9D0');
  const arm = new THREE.Color('#9C86FF');
  const rim = new THREE.Color('#7FD8FF');
  for (let i = 0; i < UNIVERSE.count; i += 1) {
    const s = hash(i + 0.5) ** 0.75;
    const r = UNIVERSE.r * (0.04 + 0.96 * s);
    const a = (i % 2) * Math.PI + s * 7.5 + (hash(i * 1.7 + 41) - 0.5) * (0.35 + 0.6 * (1 - s));
    position[i * 3] = r * Math.cos(a);
    position[i * 3 + 1] = (hash(i * 2.3 + 17) - 0.5) * 0.05 * (1 - s);
    position[i * 3 + 2] = r * Math.sin(a);
    tint.copy(core).lerp(s < 0.5 ? arm : rim, Math.min(1, s * 1.6)).multiplyScalar(0.7 + 0.3 * hash(i * 3.9 + 5));
    colour.set([tint.r, tint.g, tint.b], i * 3);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.BufferAttribute(position, 3));
  stars.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  const dot = canvasTex(32, 32, (pen, cw, ch) => {
    const g = pen.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, cw, ch);
  });
  const points = new THREE.Points(stars, new THREE.PointsMaterial({ size: 0.022, map: dot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  disc.add(points);
  const heart = glow(disc, '#B48CFF', 0.32, 0, 0, 0, 0.9);
  const haze = glow(disc, '#6F5CFF', 0.85, 0, 0, 0, 0.35);
  // The light of it, on the flaps and in the box.
  const spill = glow(group, '#B48CFF', 0.9, 0, h + 0.05, 0, 0);
  return { group, flaps, universe, disc, heart, haze, spill, open: 0 };
}

// How far the package is open (0 shut to 1 open): the outer flaps swing up and back first, the
// inner pair after them, and the universe rises once they are out of its way.
function unpack(own) {
  const carton = own?.parcel;
  if (!carton) return;
  const open = carton.open;
  for (const flap of carton.flaps) {
    const swing = CARTON.flap * (flap.outer ? between(open, 0, 0.45) : between(open, 0.2, 0.6));
    flap.hinge.rotation[flap.axis] = flap.sign * swing;
  }
  const rise = between(open, 0.45, 1);
  carton.universe.visible = rise > 0.001;
  carton.universe.position.y = CARTON.h * 0.5 + (CARTON.h * 0.5 + UNIVERSE.rise) * rise;
  carton.universe.scale.setScalar(0.15 + 0.85 * rise);
  carton.spill.material.opacity = 0.3 * between(open, 0.3, 0.7);
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.hold;
  const model = roomModel(zone, BYTES, { place: PLACES.hold, name: 'hold' });
  const kit = sketch();
  jambs(kit);
  kit.done(model.root, 'pe-stair-jambs', model.paint);
  shaft(zone, model.paint);
  return { model, parcel: parcel(zone) };
}

export const controls = [
  {
    id: 'hold-package',
    part: 'pe-do-not-open',
    kind: 'box',
    label: 'Package: DO NOT OPEN',
    seconds: 1.6,
    // Each click opens it or folds it shut again.
    move: (p, own, state) => {
      if (!own?.parcel) return;
      own.parcel.open = state?.on ? p : 1 - p;
      unpack(own);
    },
  },
  { id: 'well-up', part: 'pe-well-up', kind: 'ladder', act: 'go', label: 'Companionway: climb up to the hatch room', to: LADDER.up },
];

// The universe in the box turns.
export function idle(t, own) {
  const carton = own?.parcel;
  if (!carton?.universe.visible) return;
  carton.disc.rotation.y = t * UNIVERSE.turn;
  carton.heart.material.opacity = 0.75 + 0.15 * Math.sin(t * 1.3);
}
