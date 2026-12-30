// The airlock deck, as the show has it (frames 17 to 22 of the reference board): modelled in Blender
// (blender/lockers.py, lockers.glb) and put into the room here. The pressure lock through the port
// flank, its leaves and its status panel, and past its inner doors the suit store: five backlit
// bays with a suit in each, a bench before them, and the deck lit through its plates.
//
// The model runs inboard along its own +z; it is turned a quarter to stand along the room's +x, its
// docking collar at the end of a short tube from the hull's doorway.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, the two pairs of doors by the lock (airlock.js), what the status panel and the suit board
// read, the glazing of the suit bays, which swings open, the gun locker (armoury.js), the hatch in the
// deck down to the machine shop, and the ship's trunk in the recess on the keel side with the ladder
// up and down and the lift (trunk.js).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the airlock's zone and returns what idle moves
//   controls                 the lock's panels, the suit bays, the gun locker and the deck's hatch
//   idle(t, own, drive)      the status panel and the lock's lamps, and the lamps in battle
//   doors(ajar, own, side)   a pair of the lock's doors, set by rocinante.js
//   cockpit(g)               the lamps round the doorway outside while boarding
import { THREE, basic, glow, text } from '../../../storyboard/rig.js';
import { roundedBox } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LOCKERS, SHOP, SILL_OVERLAP, inLockers } from './plan.js';
import { hitBox, bars, lifted, FACE, LAMPS, SCREEN } from './kit.js';
import { read, deckModel, roomLamps, flatGlass, livePane, shaft, blank, callPanel } from './model.js';
import { redraw } from './faces.js';
import { glowing, castOf, lit } from './cast.js';
import { trunk, tunnel } from './trunk.js';
import { gunLocker } from './armoury.js';
import { command, interlock } from './airlock.js';
import { SILL, DOOR } from './hull.js';

export const AREAS = ALL.airlock;
export const DOORWAYS = WAYS.airlock;

const BYTES = await read(new URL('./lockers.glb', import.meta.url));

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => p * p * (3 - 2 * p);

// The lamps that light the room, at the model's own fittings: the lock's ceiling and its ribs' cyan
// strips, the wash over the docking collar, the backs of the suit bays, the lit deck, the strips in
// the suit store's ceiling, and the uprights at its far end and by the trunk.
const ROOM_LAMPS = [
  { at: [0.1, 2.1, 1.6], color: '#86CEE2', power: 7.0, reach: 5 },
  { at: [-0.85, 0.9, 2.2], color: '#58C4EC', power: 1.3, reach: 3 },
  { at: [0, 1.5, -1.9], color: '#78B4CC', power: 6.0, reach: 4 },
  { at: [2.35, 1.4, 5.3], color: '#DCEFE8', power: 2.6, reach: 4 },
  { at: [2.2, 1.4, 6.9], color: '#DCEFE8', power: 2.2, reach: 4 },
  { at: [0, 0.45, 5.9], color: '#A8E0E2', power: 4.4, reach: 3.6 },
  { at: [0.7, 2.4, 5.6], color: '#7CC8DE', power: 7.0, reach: 5.5 },
  { at: [-1.7, 2.4, 5.4], color: '#7CC8DE', power: 5.0, reach: 5 },
  { at: [-0.1, 1.2, 7.2], color: '#58C4EC', power: 3.0, reach: 3.5 },
  { at: [-3.1, 1.7, 5.9], color: '#A8D4E8', power: 1.4, reach: 3 },
];
const CHAMBER = 0;                                  // the first is the lock's, which takes the cycle's colour
const BAYS = [3, 4];                                // the suit bays' light, which stays white at battle stations
// The inner leaves carry a deep blue shade from their baking: drawn paler and warmer, they are the show's grey (frame 20).
const PALER = [2.6, 1.6, 1.35];
const BATTLE = /^lamp_(strip|pin)/;
const LOW = inLockers([0.1, 2.1, 0.7]);             // where it hangs, dimmed, while both pairs of doors are shut: over the outer pair
const INTERLOCK = 1;                                // and the ribs' own, which goes red with it
const CRIMSON = new THREE.Color('#FF1034');
const GREEN = new THREE.Color(LAMPS.green);
const AMBER = new THREE.Color(LAMPS.amber);

///////////////
// The lock
///////////////

// The model's leaves stand parted; each shuts by this much toward the middle.
const PAIRS = { outer: ['door_outer', 'door_outer_R', 0.918], inner: ['door_inner', 'door_inner_R', 0.919] };

export function doors(ajar, own, side = 'outer') {
  const shut = 1 - (side === 'outer' ? smooth(clamp(ajar / 0.6)) : smooth(ajar));
  for (const leaf of own?.[side] ?? []) {
    leaf.position.x = leaf.userData.shut * shut;
    const { shoe } = leaf.userData;
    if (!shoe) continue;
    const back = clamp((Math.abs(leaf.userData.shut) * (1 - shut) - SHOE.from) / (SHOE.to - SHOE.from));
    shoe.scale.z = 1 + (SHOE.thin - 1) * back;
    shoe.position.set(-SHOE.inset * back, 0, SHOE.front * (1 - shoe.scale.z) + SHOE.back * back);
  }
}

// The locking shoe down the edge of the inner leaf beside the status panel stands 0.3 m out from the
// leaf's middle, and the leaf parks in the 0.13 m behind that panel. So the shoe draws back into the
// leaf as it opens, from `from` to `to` metres of its way, before its edge comes to the panel: what
// stands before `cut` goes `back` from its `front`, is pressed `thin`, and goes `inset` in
// from the leaf's edge, whose face it would flicker through. In the model's metres.
const SHOE = { cut: 3.42, front: 3.25, back: 0.182, thin: 0.8, inset: 0.008, from: 0.47, to: 0.61 };
function hangShoe(leaf) {
  const shoe = new THREE.Group();
  shoe.name = 'roci-door-shoe';
  for (const mesh of [...leaf.children]) {
    const { index, attributes } = mesh.geometry;
    const [stays, goes] = [[], []];
    for (let i = 0; i < index.count; i += 3) {
      const face = [0, 1, 2].map((k) => index.getX(i + k));
      (face.some((at) => attributes.position.getZ(at) < SHOE.cut) ? goes : stays).push(...face);
    }
    if (!goes.length) continue;
    const part = (faces) => {
      const made = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(attributes)) made.setAttribute(name, attribute);
      made.setIndex(faces);
      return made;
    };
    shoe.add(new THREE.Mesh(part(goes), mesh.material));
    if (stays.length) mesh.geometry = part(stays);
    else mesh.removeFromParent();
  }
  leaf.add(shoe);
  leaf.userData.shoe = shoe;
}

// The part of the status panel that is live, between its two pairs of keys: whether the inner doors
// are locked, and the air in the lock. In the model's own pinks, as the show has it.
const PINK = { ground: '#0C2231', rim: '#D5548B', fill: '#7E2850', ice: '#B9F7FB', lime: '#A9D98A' };
const LIVE = { v0: 0.285, v1: 0.765 };
const statusFace = ({ inner, outer, pressure, equalizing }) => (pen, w, h) => {
  const words = (line, x, y, size, color, align = 'center') => text(pen, line, w * x, h * y,
    { font: `700 ${Math.round(h * size)}px ${FACE}`, color, align, base: 'middle', track: '1px' });
  pen.fillStyle = PINK.ground;
  pen.fillRect(0, 0, w, h);
  const state = equalizing ? 'EQUALIZING' : inner > 0 ? 'OPEN' : outer > 0 ? 'SEALED' : 'LOCKED';
  words(outer > 0 ? 'OUTER DOORS OPEN' : 'AIRLOCK INNER DOORS STATUS', 0.5, 0.055, 0.066, PINK.ice);
  pen.fillStyle = inner > 0 ? '#2E7F5C' : PINK.rim;
  pen.fillRect(w * 0.08, h * 0.125, w * 0.84, h * 0.255);
  pen.strokeStyle = PINK.lime;
  pen.lineWidth = h * 0.012;
  pen.strokeRect(w * 0.07, h * 0.11, w * 0.86, h * 0.285);
  words(state, 0.5, 0.255, 0.13, PINK.ice);
  for (const [y, name, value, line] of [
    [0.51, 'OXYGEN/CO2', 0.8 * pressure, `${(0.8 * pressure).toFixed(1)} ATMOSPHERE`],
    [0.8, 'PRESSURE', 0.92 * pressure, `${Math.round(100 * pressure)}% EQUALIZED`],
  ]) {
    words(name, 0.07, y - 0.025, 0.045, PINK.lime, 'left');
    pen.fillStyle = PINK.rim;
    pen.fillRect(w * 0.06, h * (y + 0.01), w * 0.88, h * 0.008);
    pen.fillStyle = PINK.lime;
    for (let i = 0; i <= 50; i += 1) pen.fillRect(w * (0.06 + i * 0.0172), h * (y + 0.022), w * 0.003, h * (i % 5 ? 0.012 : 0.022));
    pen.fillStyle = PINK.fill;
    pen.fillRect(w * 0.065, h * (y + 0.06), w * 0.87 * value, h * 0.12);
    pen.strokeStyle = PINK.rim;
    pen.lineWidth = h * 0.008;
    pen.strokeRect(w * 0.06, h * (y + 0.055), w * 0.88, h * 0.13);
    words(line, 0.5, y + 0.122, 0.062, PINK.ice);
  }
};
// The keys the model draws over and under it, each where it is on the panel's glass.
const KEYS = [['inner', true, 0.21, 0.84], ['inner', false, 0.77, 0.84], ['outer', true, 0.21, 0.16], ['outer', false, 0.77, 0.16]];

///////////////
// The suit bays
///////////////

const OWNERS = [
  ['holden', 'airlock-suit', "Holden's suit bay: open or shut it"],
  ['nagata', 'airlock-suit-nagata', "Naomi's suit bay: open or shut it"],
  ['kamal', 'airlock-suit-kamal', "Alex's suit bay: open or shut it"],
  ['burton', 'airlock-suit-burton', "Amos's suit bay: open or shut it"],
];
const SWING = 1.6;                                  // how far a bay's glazing swings open, radians
const LID = 1.45;                                   // and the hatch's lid

// The bays' glazing, each a pane of the model's own (pane_1 to pane_5, its foot's two corners first),
// hung on its edge in a steel frame.
const PANES = 5;
function hangBays(root, nodes) {
  const steel = new THREE.MeshStandardMaterial({ color: '#6E828E', roughness: 0.4, metalness: 0.5 });
  const bays = {};
  for (let i = 0; i < PANES; i += 1) {
    const mesh = nodes[`pane_${i + 1}`];
    const { position } = mesh.geometry.attributes;
    mesh.removeFromParent();
    const [a, b] = [0, 1].map((k) => [position.getX(k), position.getZ(k)]);
    const [low, high] = [position.getY(0), position.getY(2)];
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bay = new THREE.Group();
    bay.position.set(a[0], low, a[1]);
    bay.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    root.add(bay);
    const hinge = new THREE.Group();
    bay.add(hinge);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(wide, high - low), mesh.material);
    glass.position.set(wide / 2, (high - low) / 2, 0);
    hinge.add(glass);
    const bar = (w, h, x, y) => {
      const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.022), steel);
      made.position.set(x, y, 0);
      hinge.add(made);
    };
    for (const x of [0.011, wide - 0.011]) bar(0.022, high - low, x, (high - low) / 2);
    for (const y of [0.011, high - low - 0.011]) bar(wide, 0.022, wide / 2, y);
    const [owner] = OWNERS[i] ?? ['spare'];
    if (owner !== 'spare') hitBox(bay, `roci-locker-${owner}`, wide - 0.06, high - low, 0.16, wide / 2, (high - low) / 2, 0);
    bays[owner] = { hinge, open: 0 };
  }
  return bays;
}

// The suit board on its bracket by the lock: each suit's oxygen, power and seal, and whether its bay
// stands open. Its glass is the model's (screen_suits), whose own drawing it takes the place of.
const BOARD = { point: (u, v) => [0.783 + 0.588 * u, 1.355 + 0.39 * v, 3.703 + 0.179 * u], out: [-0.291, 0, 0.957], columns: 1 };
const SUITS = [['holden', 0.98, 0.96], ['nagata', 1.0, 0.91], ['kamal', 0.97, 0.88], ['burton', 0.93, 0.99], ['spare', 1.0, 1.0]];
const openBays = (own) => SUITS.map(([owner]) => own.bays[owner].open > 0.02);
const suitBoard = (open) => (pen, w, h) => {
  const words = (line, x, y, size, color, align = 'left') => text(pen, line, w * x, h * y,
    { font: `700 ${Math.round(h * size)}px ${FACE}`, color, align, base: 'middle', track: '1px' });
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  words('SUIT STATUS', 0.05, 0.12, 0.12, SCREEN.caption);
  SUITS.forEach(([owner, ...levels], i) => {
    const y = 0.3 + i * 0.148;
    words(owner.toUpperCase(), 0.05, y, 0.085, SCREEN.caption);
    bars(pen, w * 0.36, h * (y - 0.045), w * 0.3, h * 0.11, levels, SCREEN.cyan);
    words(open[i] ? 'OPEN' : 'SEALED', 0.95, y, 0.08, open[i] ? SCREEN.amber : LAMPS.green, 'right');
  });
};

///////////////
// The hatch in the deck
///////////////

// The lid down to the machine shop, hung on its edge by the wall, and the dark shaft under it.
function hangHatch(root, lid) {
  const { at: [x, z], half } = LOCKERS.hatch;
  const hinge = new THREE.Group();
  hinge.position.set(x - half[0], -0.004, 0);       // let in, so the feet pass over its wheel
  lid.position.x = -hinge.position.x;
  hinge.add(lid);
  root.add(hinge);
  shaft(root, LOCKERS.hatch, -0.1, -1.3);
  hitBox(root, 'roci-shop-down', half[0] * 2, 0.1, half[1] * 2, x, 0.03, z);
  return hinge;
}

///////////////
// Building
///////////////

export function build({ zones, parts }) {
  const zone = zones.airlock;
  const model = deckModel(zone, BYTES, { at: LOCKERS.at, turn: LOCKERS.turn, gain: { lamp_deck: 0.3, screen_status: 0.115 } });
  const { root, nodes, materials } = model;
  // The way in from the hull's doorway, as tall as that is, to the model's docking collar: over it the
  // eye comes down from the hull's scale to the room's (floorplan.js).
  const door = -LOCKERS.tube;
  tunnel(root, [{ z: door, half: 0.95, high: 3.12 }, { z: door * 0.72, half: 1.2, high: 2.9 }, { z: -1.22, half: 1.41, high: 2.52 }],
    { floor: [door - SILL_OVERLAP, -0.6], tread: 1.0 });
  const own = {
    model, now: 0, burnAt: null, lock: interlock(), sealed: 1, hung: inLockers(ROOM_LAMPS[CHAMBER].at), shown: '',
    lights: roomLamps(zone, [0, 0, 0], ROOM_LAMPS.map((lamp) => ({ ...lamp, at: inLockers(lamp.at) }))),
    glows: glowing(materials, BATTLE),
    telltale: materials.screen_ink,
    bays: hangBays(root, nodes),
    guns: gunLocker(root, LOCKERS.guns, Math.PI), gunsOpen: 0, gunSwing: null, lift: null,
    hatch: hangHatch(root, nodes.floor_hatch),
  };
  blank(nodes.screen_suits);
  own.suits = openBays(own);
  own.board = livePane(root, BOARD, suitBoard(own.suits), { off: 0.005, ppm: 900 });
  parts.spine.lights.airlock = own.lights;          // spine.js's idle gives them the ship's cast with every other deck's
  for (const [side, [left, right, shut]] of Object.entries(PAIRS)) {
    own[side] = [[left, -shut], [right, shut]].map(([name, by]) => Object.assign(nodes[name], { userData: { shut: by } }));
    doors(0, own, side);
  }
  for (const mesh of own.inner.flatMap((leaf) => leaf.children)) {
    if (!mesh.material.isMeshStandardMaterial || mesh.material.transparent) continue;
    mesh.material = mesh.material.clone();
    mesh.material.color.multiply(new THREE.Color(...PALER));
  }
  hangShoe(nodes.door_inner_R);

  // The status panel: its keys each a box to point at, and what it reads drawn live between them.
  const glass = flatGlass(nodes.screen_status, 'screen_status');
  own.status = livePane(root, glass, statusFace(own.lock), { ...LIVE, off: 0.003, ppm: 1200 });
  for (const [side, open, u, v] of KEYS) hitBox(root, `roci-airlock-${side}-${open ? 'open' : 'close'}`, 0.12, 0.1, 0.08, ...glass.point(u, v));
  hitBox(root, 'roci-cycle', 0.22, 0.34, 0.12, 1.915, 1.59, 3.85);

  // The recess on the keel side opens onto the ship's trunk.
  parts.spine.lifts.airlock = trunk(root, 'airlock', { at: [-3.66, 0, 5.875], turn: Math.PI / 2, half: 0.74, high: 2.28, apron: 0.56 });
  callPanel(root, [-3.36, 1.22, 5.135]);
  hitBox(root, 'roci-lift-airlock', 0.2, 0.36, 0.14, -3.36, 1.22, 5.18);
  return own;
}

// From outside while boarding, in the hull's coordinates: the lamp along the sill and the two in the
// dock collar's jambs, and the warm light spilling from the doorway.
export function cockpit(g) {
  const strip = basic(LAMPS.strip, { fog: false });
  const x = SILL[0] - 0.12;
  const lampAt = (w, h, d, material, y, z) => {
    const made = new THREE.Mesh(roundedBox(w, h, d, Math.min(w, h, d) * 0.45), material);
    made.position.set(x, y, z);
    g.add(made);
  };
  lampAt(0.06, 0.03, DOOR.half * 2 - 0.1, strip, DOOR.y0 + 0.02, 0);
  for (const side of [-1, 1]) lampAt(0.04, 0.5, 0.04, basic(LAMPS.amber, { fog: false }), DOOR.y0 + 1.6, side * (DOOR.half + 0.12));
  glow(g, '#FFE2B8', 1.6, x - 0.2, DOOR.y0 + 0.4, 0, 0.35);
  return {};
}

///////////////
// Controls and every frame
///////////////

const swung = (p, state) => (state?.on ? smooth(p) : 1 - smooth(p));
// The gun locker's leaves, `open` of their way. One of them, open, stands over the deck's hatch, so the
// hatch shuts them before its lid lifts, and the next press opens them again whatever it last did.
function swingGuns(own, open) {
  own.gunsOpen = open;
  for (const leaf of own.guns) leaf.rotation.y = leaf.userData.turn * open;
}
const CLEARING = 0.25;                              // the part of the way down in which they shut
// Ask something of the lock once for each press.
const pressed = (own, key, count, ask) => {
  if (!own?.lock || own.lock.counts[key] === count) return;
  own.lock.counts[key] = count;
  ask(own.lock);
};

export const controls = [
  ...OWNERS.map(([owner, id, label]) => ({
    id, part: `roci-locker-${owner}`, kind: 'door', label, seconds: 0.9,
    move: (p, own, state) => {
      const bay = own?.bays?.[owner];
      if (!bay) return;
      bay.open = swung(p, state);
      bay.hinge.rotation.y = SWING * bay.open;
      const suits = openBays(own);
      if (suits.join() === own.suits.join()) return;
      own.suits = suits;
      redraw(own.board, suitBoard(suits));
    },
  })),
  {
    id: 'airlock-guns', part: 'roci-gun-locker', kind: 'door', label: 'Gun locker: open or shut it', seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.guns) return;
      if (own.gunSwing?.count !== state?.count) own.gunSwing = { count: state?.count, from: own.gunsOpen, to: own.gunsOpen > 0.5 ? 0 : 1 };
      const { from, to, stopped } = own.gunSwing;
      if (!stopped) swingGuns(own, from + (to - from) * smooth(p));
    },
  },
  {
    id: 'airlock-cycle', part: 'roci-cycle', kind: 'button', label: 'Airlock: cycle the doors',
    move: (p, own, { count }) => pressed(own, 'cycle', count, (lock) => command(lock, lock.want === 'inner' ? 'outer' : 'inner')),
  },
  ...KEYS.map(([side, open]) => ({
    id: `airlock-${side}-${open ? 'open' : 'close'}`,
    part: `roci-airlock-${side}-${open ? 'open' : 'close'}`,
    kind: 'button',
    label: `Airlock: ${open ? 'open' : 'close'} ${side} doors`,
    move: (p, own, { count }) => pressed(own, side + open, count, (lock) => command(lock, side, open)),
  })),
  {
    id: 'shop-down', part: 'roci-shop-down', kind: 'ladder', act: 'go', label: 'Deck hatch: climb down to the machine shop', seconds: 1.4,
    to: SHOP.foot,
    move: (p, own, state) => {
      if (!own?.hatch) return;
      if (own.lift?.count !== state?.count) own.lift = { count: state?.count, guns: own.gunsOpen };
      const { guns } = own.lift;
      const wait = guns > 0 ? CLEARING : 0;
      if (wait) {
        if (own.gunSwing) own.gunSwing.stopped = true;
        swingGuns(own, guns * (1 - smooth(Math.min(1, p / wait))));
      }
      own.hatch.rotation.z = p > wait ? LID * lifted((p - wait) / (1 - wait)) : 0;
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.lock) return;
  const since = Math.min(0.1, Math.max(0, t - own.now));
  own.now = t;
  const { lock } = own;
  const shown = [lock.inner > 0, lock.outer > 0, Math.round(lock.pressure * 50), lock.equalizing].join();
  if (shown !== own.shown) {
    own.shown = shown;
    redraw(own.status, statusFace(lock));
  }
  // The keypads' status keys and the lock's lamp are green with a pair of doors open and amber while it cycles.
  const color = Math.max(lock.inner, lock.outer) >= 0.99 ? GREEN : AMBER;
  own.telltale.color.copy(color);
  own.lights[CHAMBER].color.lerp(color, 0.2);
  // Sealed at both ends, the lock's work lamp goes down and the interlock's red comes up (frame 18),
  // until one of the pairs is asked to open.
  const sealed = lock.inner === 0 && lock.outer === 0 && !lock.want ? 1 : 0;
  own.sealed += Math.sign(sealed - own.sealed) * Math.min(Math.abs(sealed - own.sealed), since / 0.4);
  own.lights[CHAMBER].intensity *= 1 - 0.68 * own.sealed;
  own.lights[CHAMBER].position.set(...own.hung.map((v, d) => v + (LOW[d] - v) * own.sealed));
  own.lights[INTERLOCK].color.lerp(CRIMSON, 0.7 * own.sealed);
  own.lights[INTERLOCK].intensity *= 1 - 0.4 * own.sealed;
  lit(own, castOf(t, own, drive), (i) => BAYS.includes(i));
}
