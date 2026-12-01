// The Tug's work gear on the hull: the grapple arm on its turret on the port bow with its tongs
// and the hot billet they carry, the furnace mouth on the tank's forward dome, and the towing
// winch, the fairlead, the tow line and hook and the bollards on the working deck aft. The arm
// follows the cab's grapple lever: pose() works it toward the pose the cab asks for (ARM in
// plan.js).
//
// The arm is a forging manipulator's tongs on a space arm's joints (frames 35, 38, 39): a slewing
// turret with a hazard band and a yoke, a boxed boom raised by twin rams, a boxed forearm folded
// by a third ram on a crank, work lamps, a wrist block of three joints, an end effector with
// amber rim lamps, and a pair of heavy jaws that close on the billet and hook under it. At rest it
// folds forward over the bow and sets the billet in the forked claw rest that stands out past the
// fender. One throw of the lever at a time: `reach` sets the billet down on the rest, lets go and
// stretches out ahead with the jaws open; `feed` comes back, takes the billet, swings round aft
// over the port side and pushes it into the furnace mouth; `stow` draws it out, swings it back and
// sets it down on the rest. The mouth is a heat-blued collar in a sooted flange, glowing
// orange-yellow to a white-hot back (39). The winch is a tug's towing winch (40): wire wound on a
// drum between two flanges, a red brake band with its handwheel, a warping head, the gear case and
// the hydraulic motor with its valve block and hoses, on a worn yellow frame; its line runs aft
// over a roller fairlead to the tow hook at the stern.
//
// The yaw and grip of each of ARM.poses are kept and `stow` is kept whole. The lift, bend and
// pitch of `reach` and `feed` are solved here from where the tongs must be: the angles in plan.js
// put the tongs at z 15.3, past the berth, and the wrist inside the tank.
import { THREE, std, box, cyl, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { PAL, lit, chevrons, stencil, tube, gather, compact } from './kit.js';
import { ARM, FORGE, WINCH, FAIRLEAD, BOLLARDS, LEVEL, HULL } from './plan.js';

///////////////
// The arm's poses
///////////////

const [SX, SY, SZ] = ARM.shoulder;
const RISE = SY - ARM.base[1];                      // the shoulder's pin over the turret's foot
const GRIP_AT = 0.85;                               // down the tongs from their root to where the jaws close on the billet
const HAND = ARM.wrist + GRIP_AT;                   // from the wrist's joint to the billet's middle
const BILLET = FORGE.billet;
const OPEN = 0.5;                                   // how far each jaw swings out when open, radians
const MOUTH = {
  x: FORGE.at[0],
  y: FORGE.at[1],
  flange: FORGE.at[2] - 0.02,                       // the sooted flange's middle, half sunk in the dome
  back: FORGE.at[2] + 0.07,                         // the furnace's glowing back
  front: FORGE.at[2] + 0.6,                         // the heat-blued collar's lip
  r: FORGE.r,
  collar: FORGE.r + 0.17,
};

// The angles that put the billet's middle at `at` [x, y, z] with the tongs `wrist` radians from
// level (minus is down); only its height and its distance out along `yaw` count. The boom and
// the forearm meet elbow up.
export function solve(yaw, at, wrist, grip) {
  const a = ARM.boom;
  const b = ARM.forearm;
  const out = (at[0] - SX) * Math.sin(yaw) + (at[2] - SZ) * Math.cos(yaw) - HAND * Math.cos(wrist);
  const up = at[1] - SY - HAND * Math.sin(wrist);
  const d = Math.min(a + b - 1e-6, Math.hypot(out, up));
  const lift = Math.atan2(up, out) + Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const bend = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b));
  return { yaw, lift, bend, pitch: lift - bend - wrist, grip };
}

// Where a pose puts the billet's middle, [x, y, z] in the hull.
export function billetAt({ yaw, lift, bend, pitch }) {
  const fore = lift - bend;
  const wrist = fore - pitch;
  const out = ARM.boom * Math.cos(lift) + ARM.forearm * Math.cos(fore) + HAND * Math.cos(wrist);
  const up = ARM.boom * Math.sin(lift) + ARM.forearm * Math.sin(fore) + HAND * Math.sin(wrist);
  return [SX + out * Math.sin(yaw), SY + up, SZ + out * Math.cos(yaw)];
}

const STOW = { ...ARM.poses.stow };
const DOWN = STOW.lift - STOW.bend - STOW.pitch;    // the tongs hang straight down at rest
const REST = billetAt(STOW);                        // the billet's middle in the claw rest
const SUNK = BILLET.len / 2 - 0.08;                 // how far past the collar's lip the billet's middle stands
const FEED_AT = [SX, MOUTH.y, MOUTH.front + SUNK];

// The places the arm stops at: `clear` lifts the tongs off the rest, `door` holds the billet out
// in front of the furnace mouth before it goes in.
export const PLACES = {
  stow: STOW,
  clear: solve(STOW.yaw, [REST[0], REST[1] + 0.8, REST[2] + 0.35], DOWN, STOW.grip),
  reach: solve(ARM.poses.reach.yaw, [SX + 0.42, LEVEL.deck + 0.35, 13.15], -1.25, ARM.poses.reach.grip),
  door: solve(ARM.poses.feed.yaw, [FEED_AT[0], FEED_AT[1], FEED_AT[2] + 0.75], DOWN, ARM.poses.feed.grip),
  feed: solve(ARM.poses.feed.yaw, FEED_AT, DOWN, ARM.poses.feed.grip),
};

const SWING = 2.4;                                  // seconds to swing from one place to another
const SET = 0.8;                                    // to set the billet down, lift it off, push it in or draw it out
const CLOSE = 0.5;                                  // for the jaws to close or open
const HOP = 0.1;                                    // how far a swing lifts the boom at its middle, radians

// The keys the arm passes through from `place`, carrying the billet or not, to `target`, the jaws
// ending at `grip`. Stow and feed carry the billet; reach goes out empty, so the billet is set
// down on the rest first, and taken up again on the way to the furnace.
function route(place, held, target, grip) {
  const keys = [];
  let at = place;
  let carrying = held;
  let jaws = held ? 1 : 0;
  const go = (to, seconds) => {
    if (to === at) return;
    keys.push({ to, seconds, grip: jaws, held: carrying, after: carrying, swing: seconds === SWING });
    at = to;
  };
  const close = (to, take) => {
    if (to === jaws && take === carrying) return;
    keys.push({ to: at, seconds: CLOSE, grip: to, held: false, after: take, swing: false });
    jaws = to;
    carrying = take;
  };
  const want = target !== 'reach';
  if (want !== carrying) {
    if (at === 'feed') go('door', SET);
    if (at !== 'stow') {
      if (want && jaws !== 0) close(0, false);
      if (at !== 'clear') go('clear', SWING);
      go('stow', SET);
    }
    close(want ? 1 : 0, want);
    if (target !== 'stow') go('clear', SET);
  } else {
    if (at === 'stow' && target !== 'stow') go('clear', SET);
    if (at === 'feed' && target !== 'feed') go('door', SET);
  }
  if (target === 'stow' && at !== 'stow') {
    if (at !== 'clear') go('clear', SWING);
    go('stow', SET);
  }
  if (target === 'feed' && at !== 'feed') {
    if (at !== 'door') go('door', SWING);
    go('feed', SET);
  }
  if (target === 'reach') go('reach', SWING);
  if (!carrying) close(grip, false);
  return keys;
}

// The pose `p` of the way from `a` to `b`; a swing lifts the boom over its middle, the tongs kept
// at their angle.
function mixed(a, b, p, swing) {
  const v = {};
  for (const key of ['yaw', 'lift', 'bend', 'pitch', 'grip']) v[key] = a[key] + (b[key] - a[key]) * p;
  if (swing) {
    const hop = HOP * Math.sin(Math.PI * p);
    v.lift += hop;
    v.pitch += hop;
  }
  return v;
}

// Where the arm is at `t` on its route: its pose, whether the billet is in the jaws, and the place
// it is at or going to.
function along(state, t) {
  let from = state.from;
  let start = state.start;
  for (const key of state.keys) {
    const to = { ...PLACES[key.to], grip: key.grip };
    if (t < start + key.seconds) return { pose: mixed(from, to, between(t, start, start + key.seconds), key.swing), held: key.held, place: key.to };
    from = to;
    start += key.seconds;
  }
  const last = state.keys[state.keys.length - 1];
  return { pose: from, held: last ? last.after : state.held, place: last ? last.to : state.place };
}

///////////////
// Textures
///////////////

let pictures = null;
function textures() {
  if (pictures) return pictures;
  pictures = {
    // The billet: white-hot at its heart, orange to dull red at its ends, flakes of scale on it.
    billet: canvasTex(16, 128, (pen, w, h) => {
      const heat = pen.createLinearGradient(0, 0, 0, h);
      for (const [at, color] of [[0, '#9A2A16'], [0.2, '#E8561C'], [0.36, '#FFA436'], [0.5, '#FFF6E2'], [0.64, '#FFA436'], [0.8, '#E8561C'], [1, '#9A2A16']]) heat.addColorStop(at, color);
      pen.fillStyle = heat;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = 'rgba(64, 18, 8, 0.55)';
      for (const [x, y, rw, rh] of [[0.1, 0.05, 0.5, 0.04], [0.45, 0.14, 0.45, 0.03], [0.05, 0.27, 0.35, 0.03], [0.5, 0.73, 0.4, 0.03], [0.1, 0.84, 0.55, 0.04], [0.4, 0.94, 0.5, 0.03]]) pen.fillRect(x * w, y * h, rw * w, rh * h);
    }),
    // The furnace's back: white-hot in the middle, through yellow and orange to a dark red rim.
    back: canvasTex(128, 128, (pen, w, h) => {
      const heat = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      for (const [at, color] of [[0, '#FFF8E8'], [0.3, '#FFD068'], [0.62, '#FF8A26'], [0.88, '#C8401A'], [1, '#6A1E0E']]) heat.addColorStop(at, color);
      pen.fillStyle = heat;
      pen.fillRect(0, 0, w, h);
    }),
    // The furnace's inside wall: bright at the back, darkening to the lip.
    wall: canvasTex(8, 64, (pen, w, h) => {
      const heat = pen.createLinearGradient(0, h, 0, 0);
      for (const [at, color] of [[0, '#FFB040'], [0.45, '#E8601E'], [1, '#4A160A']]) heat.addColorStop(at, color);
      pen.fillStyle = heat;
      pen.fillRect(0, 0, w, h);
    }),
    // The flange round the mouth: soot-black at the opening, heat-blued, then bare steel at its rim.
    soot: canvasTex(128, 128, (pen, w, h) => {
      const burn = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      for (const [at, color] of [[0, '#141110'], [0.62, '#1B1715'], [0.78, '#3E3650'], [0.9, '#6A6478'], [1, '#8A8E96']]) burn.addColorStop(at, color);
      pen.fillStyle = burn;
      pen.fillRect(0, 0, w, h);
    }),
    // Steel wire rope wound on the drum: turns with a groove between them, the lay of the strands.
    rope: canvasTex(64, 128, (pen, w, h) => {
      pen.fillStyle = '#7C8086';
      pen.fillRect(0, 0, w, h);
      const turn = h / 8;
      for (let i = 0; i < 8; i += 1) {
        const y = i * turn;
        pen.fillStyle = '#383B40';
        pen.fillRect(0, y, w, turn * 0.2);
        pen.strokeStyle = '#A6AAB0';
        pen.lineWidth = 1.5;
        for (let x = -turn; x < w; x += 7) {
          pen.beginPath();
          pen.moveTo(x, y + turn);
          pen.lineTo(x + turn * 0.8, y + turn * 0.2);
          pen.stroke();
        }
      }
    }),
    // Worn yellow paint with rust through it: the warping head and the winch's frame.
    worn: canvasTex(64, 64, (pen, w, h) => {
      pen.fillStyle = PAL.yellow;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = PAL.rust;
      for (const [x, y, rw, rh] of [[0.05, 0.1, 0.3, 0.22], [0.5, 0.05, 0.18, 0.4], [0.3, 0.55, 0.45, 0.18], [0.78, 0.6, 0.2, 0.35], [0, 0.8, 0.25, 0.2]]) pen.fillRect(x * w, y * h, rw * w, rh * h);
      pen.fillStyle = '#5A3420';
      for (const [x, y, rw, rh] of [[0.12, 0.16, 0.12, 0.08], [0.55, 0.2, 0.08, 0.15], [0.42, 0.6, 0.2, 0.06]]) pen.fillRect(x * w, y * h, rw * w, rh * h);
    }),
    // The grapple fixture's plate seen from above: a toothed ring at the rim, a bolt circle inside it,
    // the cam's lobes marked in white.
    dial: canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = '#8A9098';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#3A4046';
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * 0.5, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#B4BAC2';
      for (let i = 0; i < 36; i += 1) {
        const a = (i / 36) * Math.PI * 2;
        pen.save();
        pen.translate(w / 2 + Math.cos(a) * w * 0.455, h / 2 + Math.sin(a) * w * 0.455);
        pen.rotate(a);
        pen.fillRect(-w * 0.035, -w * 0.02, w * 0.07, w * 0.04);
        pen.restore();
      }
      pen.fillStyle = '#5A6068';
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#D8DCE2';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        pen.beginPath();
        pen.arc(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * w * 0.3, w * 0.025, 0, Math.PI * 2);
        pen.fill();
      }
      pen.strokeStyle = '#F2F2EE';
      pen.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
        pen.beginPath();
        pen.moveTo(w / 2 + Math.cos(a) * w * 0.14, h / 2 + Math.sin(a) * w * 0.14);
        pen.lineTo(w / 2 + Math.cos(a) * w * 0.27, h / 2 + Math.sin(a) * w * 0.27);
        pen.stroke();
      }
    }),
    // Hazard chevrons round the turret's skirt.
    band: canvasTex(256, 32, (pen, w, h) => chevrons(pen, w, h, { stripe: 16 })),
  };
  for (const key of ['rope', 'band']) {
    pictures[key].wrapS = THREE.RepeatWrapping;
    pictures[key].wrapT = THREE.RepeatWrapping;
  }
  pictures.rope.repeat.set(10, 3);
  pictures.band.repeat.set(4, 1);
  return pictures;
}

function mats(m) {
  const pics = textures();
  const mapped = (picture, o) => {
    const material = std('#FFFFFF', o);
    material.map = picture;
    return material;
  };
  const glowing = (picture, o = {}) => {
    const material = lit('#FFFFFF');
    material.map = picture;
    if (o.side) material.side = o.side;
    return material;
  };
  return {
    arm: std(PAL.yellow, { rough: 0.5, metal: 0.15 }),
    joint: std('#3C4249', { rough: 0.55, metal: 0.35 }),
    steel: std('#C4CAD2', { rough: 0.25, metal: 0.75 }),
    ram: std('#4A5058', { rough: 0.5, metal: 0.4 }),
    hose: std(PAL.fender, { rough: 0.85 }),
    plate: m.plate,
    dark: m.dark,
    band: mapped(pics.band, { rough: 0.6 }),
    dial: mapped(pics.dial, { rough: 0.45, metal: 0.5 }),
    billet: glowing(pics.billet),
    back: glowing(pics.back),
    wall: glowing(pics.wall, { side: THREE.BackSide }),
    soot: mapped(pics.soot, { rough: 0.95 }),
    heat: std(PAL.heat, { rough: 0.35, metal: 0.6 }),
    rope: mapped(pics.rope, { rough: 0.6, metal: 0.4 }),
    worn: mapped(pics.worn, { rough: 0.75, metal: 0.1, side: THREE.DoubleSide }),
    brake: std('#4E2A24', { rough: 0.7, metal: 0.2 }),
    red: std(PAL.red, { rough: 0.55 }),
    yellow: std(PAL.yellow, { rough: 0.6 }),
    cool: lit(PAL.cool),
    amber: lit(PAL.amber),
  };
}

///////////////
// Shapes
///////////////

// A cylinder of radius r and length `long` lying along x (or z), its middle at (x, y, z).
function across(parent, r, long, material, x, y, z, sides = 12, along = 'x') {
  const mesh = cyl(parent, r, r, long, material, x, y, z, sides, false);
  if (along === 'x') mesh.rotation.z = Math.PI / 2;
  else mesh.rotation.x = Math.PI / 2;
  return mesh;
}

// An open tube (no ends) of radius r lying along x (or z), seen from outside.
function sleeve(parent, r, long, material, x, y, z, sides = 16, along = 'x') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, long, sides, 1, true), material);
  mesh.position.set(x, y, z);
  if (along === 'x') mesh.rotation.z = Math.PI / 2;
  else mesh.rotation.x = Math.PI / 2;
  parent.add(mesh);
  return mesh;
}

// A plate of lettering or hazard paint on a face, drawn by `draw`, turned `ry` from facing +z.
function plaque(parent, w, h, draw, at, ry, ppm = 220) {
  return sign(parent, w, h, draw, { x: at[0], y: at[1], z: at[2], ry, ppm });
}

// Black stencil on yellow paint, each line fitted inside the plate.
const lettering = (lines) => (pen, w, h) => {
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h);
  lines.forEach(([words, size], i) => stencil(pen, words, w * 0.5, (h * (i + 0.5)) / lines.length, h * size, PAL.ink, 'center', w * 0.88));
};

// A hydraulic ram: its barrel from one end and its rod from the other, both re-aimed every frame
// in the arm's plane. `twin` puts a second one as far the other side of the middle.
function ram(parent, mats, { barrel, rod, r, twin = 0 }) {
  const make = (long, radius, material, sides) => {
    const group = new THREE.Group();
    parent.add(group);
    for (const x of twin ? [-twin, twin] : [0]) cyl(group, radius, radius, long, material, x, long / 2, 0, sides, false);
    compact(group);
    return group;
  };
  return { barrel: make(barrel, r, mats.ram, 8), rod: make(rod, r * 0.55, mats.steel, 6) };
}

// Aims a ram from a to b, both in its parent's coordinates, in a plane of constant x.
function aim(one, a, b) {
  const angle = Math.atan2(b.z - a.z, b.y - a.y);
  one.barrel.position.copy(a);
  one.barrel.rotation.x = angle;
  one.rod.position.copy(b);
  one.rod.rotation.x = angle + Math.PI;
}

///////////////
// The arm
///////////////

// The turret: a slewing ring and a drum with a hazard band, the yoke that carries the shoulder's
// pin, the power pack behind it as a counterweight, the lug the lift rams stand on, its plate.
function turret(parent, mats) {
  const body = new THREE.Group();
  parent.add(body);
  const { r, high } = ARM.turret;
  cyl(body, r + 0.12, r + 0.16, 0.18, mats.joint, 0, 0.09, 0, 12, false);
  cyl(body, r, r, high - 0.18, mats.arm, 0, 0.18 + (high - 0.18) / 2, 0, 12, false);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.26, 12, 1, true), mats.band);
  skirt.position.set(0, 0.36, 0);
  body.add(skirt);
  for (const x of [-0.36, 0.36]) box(body, 0.12, 0.72, 1.0, mats.arm, x, high + 0.3, 0.02, false);
  across(body, 0.16, 0.96, mats.joint, 0, RISE, 0, 10);
  box(body, 1.1, 0.62, 0.55, mats.plate, 0, high + 0.22, -0.82, false);
  box(body, 0.9, 0.12, 0.42, mats.joint, 0, high + 0.56, -0.82, false);
  box(body, 0.86, 0.22, 0.24, mats.joint, 0, 0.95, r - 0.08, false);
  compact(body);
  plaque(parent, 0.94, 0.3, lettering([['GRAPPLE  1', 0.55]]), [0, high + 0.2, -1.1], Math.PI, 240);
}

// The boom, from the shoulder's pin to the elbow's: a boxed girder between two boxed joints, the
// lugs its rams act on, a hose along its top edge, the arm camera on the elbow, its lettering on
// both sides.
function boom(parent, mats) {
  const body = new THREE.Group();
  parent.add(body);
  const long = ARM.boom;
  box(body, 0.56, 0.66, 0.56, mats.joint, 0, 0, 0, false);
  box(body, 0.5, 0.6, long - 0.62, mats.arm, 0, 0, long / 2, false);
  box(body, 0.62, 0.72, 0.62, mats.joint, 0, 0, long, false);
  box(body, 0.78, 0.18, 0.32, mats.joint, 0, -0.38, 1.4, false);
  box(body, 0.26, 0.2, 0.3, mats.joint, 0, 0.38, 2.0, false);
  tube(body, [0.27, 0.25, 0.35], [0.27, 0.25, long - 0.35], 0.04, mats.hose, 5);
  box(body, 0.18, 0.15, 0.26, mats.joint, 0, 0.43, long + 0.1, false);
  box(body, 0.1, 0.1, 0.03, mats.steel, 0, 0.43, long + 0.24, false);
  compact(body);
  const words = lettering([['TG-16   FORGE GRAPPLE', 0.4], ['SWL 40 T', 0.3]]);
  plaque(parent, 1.9, 0.4, words, [-0.252, -0.02, long / 2], -Math.PI / 2, 200);
  plaque(parent, 1.9, 0.4, words, [0.252, -0.02, long / 2], Math.PI / 2, 200);
}

// The forearm, from the elbow's pin to the wrist: the pin, the crank its ram works, a boxed
// girder, a hose, the two work lamps that light the tongs, a hazard band near the wrist.
function forearm(parent, mats) {
  const body = new THREE.Group();
  parent.add(body);
  const long = ARM.forearm;
  across(body, 0.18, 0.78, mats.joint, 0, 0, 0, 10);
  box(body, 0.3, 0.5, 0.24, mats.joint, 0, 0.22, -0.14, false);
  box(body, 0.42, 0.5, long - 0.55, mats.arm, 0, 0, 0.3 + (long - 0.55) / 2, false);
  box(body, 0.5, 0.56, 0.3, mats.joint, 0, 0, long - 0.1, false);
  tube(body, [-0.23, 0.21, 0.4], [-0.23, 0.21, long - 0.3], 0.035, mats.hose, 5);
  for (const x of [-0.12, 0.12]) {
    box(body, 0.2, 0.16, 0.24, mats.joint, x, 0.33, 0.7, false);
    box(body, 0.16, 0.12, 0.02, mats.cool, x, 0.33, 0.83, false);
  }
  compact(body);
  for (const x of [-0.12, 0.12]) glow(parent, PAL.cool, 0.8, x, 0.33, 0.9, 0.5);
  const band = (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.45) });
  for (const [x, ry] of [[-0.212, -Math.PI / 2], [0.212, Math.PI / 2]]) plaque(parent, 0.7, 0.36, band, [x, -0.02, long - 0.65], ry, 160);
}

// The wrist and the tongs: the pitch joint across, the yaw joint, the roll joint, the end
// effector with its amber rim lamps and the jaws' hinge block; the two jaws, each on its hinge;
// the billet across them. Returns the jaws and the billet.
function tongs(parent, mats) {
  const body = new THREE.Group();
  parent.add(body);
  const w = ARM.wrist;
  across(body, 0.25, 0.64, mats.joint, 0, 0, 0, 10);
  box(body, 0.42, 0.42, 0.28, mats.arm, 0, 0, 0.3, false);
  across(body, 0.23, 0.2, mats.joint, 0, 0, 0.55, 10, 'z');
  across(body, 0.3, 0.06, mats.joint, 0, 0, w + 0.03, 10, 'z');
  across(body, 0.26, 0.26, mats.plate, 0, 0, w + 0.19, 10, 'z');
  for (const x of [-0.29, 0.29]) box(body, 0.05, 0.08, 0.08, mats.amber, x, 0, w + 0.14, false);
  box(body, 0.64, 0.3, 0.14, mats.joint, 0, 0, w + 0.36, false);
  compact(body);
  const hingeAt = w + 0.32;
  const length = ARM.tongs - 0.32;
  const jaws = [-1, 1].map((side) => {
    const jaw = new THREE.Group();
    jaw.position.set(side * (BILLET.side / 2 + 0.05), 0, hingeAt);
    parent.add(jaw);
    box(jaw, 0.1, 0.34, length - 0.08, mats.steel, 0, 0, (length - 0.08) / 2, false);
    box(jaw, 0.12, 0.34, 0.1, mats.steel, -side * 0.1, 0, length - 0.05, false);
    box(jaw, 0.14, 0.36, 0.12, mats.joint, side * 0.02, 0, 0.06, false);
    compact(jaw);
    jaw.userData.side = side;
    return jaw;
  });
  // The billet across the jaws, in the arm's plane: lying fore and aft when the tongs hang down.
  const billet = new THREE.Group();
  billet.position.set(0, 0, HAND);
  parent.add(billet);
  box(billet, BILLET.side, BILLET.len, BILLET.side, mats.billet, 0, 0, 0, false);
  glow(billet, PAL.forge, 2.2, 0, 0, 0, 0.5);
  return { jaws, billet };
}

///////////////
// The claw rest and the forge
///////////////

// The claw rest on the bow: a pedestal on the deck behind the bow face, two rails out over the
// fender to a stop, two U saddles the billet lies in with room for the jaws between them.
function rest(parent, mats, at) {
  const [x, y, z] = at;
  const under = y - BILLET.side / 2;                // the billet's underside
  const top = under - 0.06;                         // the rails' top
  const z0 = HULL.bow - 0.45;
  const z1 = z + BILLET.len / 2 + 0.12;
  box(parent, 0.92, top - LEVEL.deck, 0.5, mats.yellow, x, (top + LEVEL.deck) / 2, z0 + 0.25, false);
  for (const side of [-1, 1]) box(parent, 0.1, 0.12, z1 - z0, mats.yellow, x + side * 0.2, top - 0.06, (z0 + z1) / 2, false);
  for (const dz of [-0.47, 0.47]) {
    box(parent, 0.74, 0.07, 0.16, mats.joint, x, under - 0.035, z + dz, false);
    for (const side of [-1, 1]) box(parent, 0.1, 0.22, 0.16, mats.joint, x + side * (BILLET.side / 2 + 0.05), under + 0.11, z + dz, false);
  }
  box(parent, 0.5, 0.22, 0.08, mats.dark, x, top - 0.02, z1 + 0.04, false);
  sign(parent, 0.48, 0.18, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.6) }), { x, y: top - 0.02, z: z1 + 0.081, ppm: 200 });
}

// The furnace mouth on the tank's forward dome: the sooted flange, the heat-blued collar and its
// lip, the glowing wall and back inside it, its warmth, and the plate over it.
function forge(parent, mats) {
  const { x, y } = MOUTH;
  across(parent, MOUTH.r + 0.43, 0.16, mats.soot, x, y, MOUTH.flange, 16, 'z');
  const deep = MOUTH.front - MOUTH.flange;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(MOUTH.collar, MOUTH.collar + 0.04, deep, 16, 1, true), mats.heat);
  shell.position.set(x, y, MOUTH.flange + deep / 2);
  shell.rotation.x = Math.PI / 2;
  parent.add(shell);
  const lip = new THREE.Mesh(new THREE.RingGeometry(MOUTH.r, MOUTH.collar, 16), mats.heat);
  lip.position.set(x, y, MOUTH.front);
  parent.add(lip);
  const inside = MOUTH.front - MOUTH.back;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(MOUTH.r, MOUTH.r, inside, 16, 1, true), mats.wall);
  wall.position.set(x, y, MOUTH.back + inside / 2);
  wall.rotation.x = Math.PI / 2;
  parent.add(wall);
  const back = new THREE.Mesh(new THREE.CircleGeometry(MOUTH.r, 16), mats.back);
  back.position.set(x, y, MOUTH.back);
  parent.add(back);
  glow(parent, PAL.forge, 2.6, x, y, MOUTH.front + 0.15, 0.55);
  sign(parent, 0.66, 0.15, (pen, w, h) => {
    pen.fillStyle = '#1A1817';
    pen.fillRect(0, 0, w, h);
    stencil(pen, 'FURNACE   1250 C', w * 0.5, h * 0.54, h * 0.62, PAL.amber, 'center', w * 0.9);
  }, { x, y: y + MOUTH.r + 0.29, z: MOUTH.flange + 0.085, ppm: 260 });
}

///////////////
// The winch, the fairlead, the hook and the bollards
///////////////

// The towing winch athwartships on the aft deck (40): its frame and two pedestals with their
// bearings, the warping head at the outboard end, the brake drum with its red band and its
// handwheel, the two flanges with the wire wound between, the gear case and the hydraulic motor
// with its valve block and hoses, its plate.
function winch(parent, mats) {
  const [, y, z] = WINCH.axis;
  const mid = (WINCH.x0 + WINCH.x1) / 2;
  const deep = WINCH.z1 - WINCH.z0;
  for (const dz of [-deep / 2 + 0.1, deep / 2 - 0.1]) box(parent, WINCH.x1 - WINCH.x0, 0.16, 0.16, mats.worn, mid, LEVEL.deck + 0.08, z + dz, false);
  for (const x of [WINCH.x0 + 0.1, WINCH.x1 - 0.1]) box(parent, 0.14, 0.16, deep - 0.1, mats.worn, x, LEVEL.deck + 0.08, z, false);
  for (const x of [-3.98, -1.48]) {
    box(parent, 0.12, y - LEVEL.deck + 0.05, deep - 0.3, mats.worn, x, (y + LEVEL.deck) / 2, z, false);
    across(parent, 0.21, 0.22, mats.joint, x, y, z, 5);
  }
  const head = new THREE.Mesh(new THREE.LatheGeometry([[0.44, 0], [0.42, 0.05], [0.29, 0.15], [0.26, 0.27], [0.3, 0.35], [0.36, 0.4]].map(([r, h]) => new THREE.Vector2(r, h)), 8), mats.worn);
  head.position.set(WINCH.x0, y, z);
  head.rotation.z = -Math.PI / 2;
  parent.add(head);
  across(parent, 0.7, 0.28, mats.brake, -3.76, y, z, 8);
  sleeve(parent, 0.735, 0.18, mats.red, -3.76, y, z, 10);
  for (const x of [-3.57, -2.03]) across(parent, WINCH.flange, 0.08, mats.yellow, x, y, z, 8);
  sleeve(parent, WINCH.drum + 0.15, 1.46, mats.rope, -2.8, y, z, 10);
  across(parent, 0.68, 0.42, mats.yellow, -1.78, y, z, 8);
  across(parent, 0.34, 0.3, mats.joint, -1.27, y, z, 8);
  box(parent, 0.16, 0.3, 0.34, mats.joint, WINCH.x1 + 0.12, y + 0.05, z + 0.08, false);
  box(parent, 0.04, 0.42, 0.04, mats.red, WINCH.x1 + 0.17, y + 0.36, z + 0.16, false);
  for (const dz of [-0.06, 0.1]) {
    tube(parent, [-1.17, y - 0.12, z + dz], [-1.08, y - 0.55, z + dz + 0.5], 0.04, mats.hose, 5);
    tube(parent, [-1.08, y - 0.55, z + dz + 0.5], [-1.15, LEVEL.deck, z + dz + 0.62], 0.04, mats.hose, 5);
  }
  // The brake's handwheel over the drum on its screw.
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 3, 8), mats.dark);
  wheel.position.set(-3.84, y + 1.0, z);
  wheel.rotation.y = Math.PI / 2;
  parent.add(wheel);
  for (const turn of [Math.PI / 4, (3 * Math.PI) / 4]) box(parent, 0.04, 0.54, 0.04, mats.dark, -3.84, y + 1.0, z, false).rotation.x = turn;
  box(parent, 0.05, 0.3, 0.05, mats.dark, -3.84, y + 0.73, z, false);
  sign(parent, 1.1, 0.22, lettering([['TOW WINCH   SWL 60 T', 0.55]]), { x: -2.8, y: LEVEL.deck + 0.27, z: WINCH.z1 - 0.04, ppm: 220 });
}

// The roller fairlead at the stern the line runs through: its base, two cheeks, two upright
// rollers and the one it runs over.
function fairlead(parent, mats) {
  const [x, , z] = FAIRLEAD.at;
  const [hx, hz] = FAIRLEAD.half;
  box(parent, hx * 2, 0.08, hz * 2, mats.dark, x, LEVEL.deck + 0.04, z, false);
  for (const side of [-1, 1]) box(parent, 0.12, 0.6, hz * 2, mats.yellow, x + side * (hx - 0.06), LEVEL.deck + 0.38, z, false);
  for (const side of [-1, 1]) cyl(parent, 0.11, 0.11, 0.52, mats.steel, x + side * 0.24, LEVEL.deck + 0.34, z, 6, false);
  across(parent, 0.12, hx * 2 - 0.24, mats.steel, x, LEVEL.deck + 0.2, z - 0.05, 6);
}

// The tow line from the top of the drum aft over the fairlead's roller and over the stern, and
// the hook at its end hung on the stern's edge.
function towLine(parent, mats) {
  const [x, y, z] = WINCH.axis;
  const over = [x, LEVEL.deck + 0.33, FAIRLEAD.at[2] - 0.05];
  const edge = [x, LEVEL.deck + 0.12, HULL.stern - 0.04];
  tube(parent, [x, y + WINCH.drum + 0.14, z - 0.25], over, 0.045, mats.steel, 5);
  tube(parent, over, edge, 0.045, mats.steel, 5);
  box(parent, 0.14, 0.2, 0.1, mats.dark, x, LEVEL.deck - 0.04, HULL.stern - 0.09, false);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 3, 8, Math.PI * 1.35), mats.red);
  hook.position.set(x, LEVEL.deck - 0.32, HULL.stern - 0.12);
  hook.rotation.set(0, Math.PI / 2, Math.PI * 0.75);
  parent.add(hook);
}

// A pair of mooring bitts on a base plate, their heads flared to hold the line.
function bollard(parent, mats, x, z) {
  box(parent, 0.34, 0.06, 0.8, mats.dark, x, LEVEL.deck + 0.03, z, false);
  for (const dz of [-0.2, 0.2]) cyl(parent, 0.15, 0.12, 0.44, mats.yellow, x, LEVEL.deck + 0.28, z + dz, 6, false);
}

///////////////
// The grapple fixture
///////////////

// The fixture the arm takes hold of (36): a round plate on a service pylon on the berth, a toothed
// ring and bolt circle on its face, a three-lobed cam at its middle with the post the tongs close
// on, amber lamps at the rim and the red tag that says to remove it before flight. It stands where
// the `reach` pose puts the tongs, in a ground group, so it stays on the berth as the ship leaves.
function fixture(parent, mats) {
  const [x, y, z] = billetAt(PLACES.reach);
  const top = y - 0.42;                             // the plate's face, under the jaws
  const stand = new THREE.Group();
  stand.position.set(x, 0, z);
  parent.add(stand);
  // Hangar equipment, not the ship's: a grey post with hazard bands on a braced base, its service
  // box at the foot.
  cyl(stand, 0.62, 0.7, 0.16, mats.dark, 0, 0.08, 0, 8, false);
  cyl(stand, 0.17, 0.26, top - 0.45, mats.steel, 0, 0.16 + (top - 0.45) / 2, 0, 6, false);
  for (const [y, h] of [[0.75, 0.5], [top - 0.75, 0.3]]) cyl(stand, 0.25, 0.25, h, mats.yellow, 0, y, 0, 6, false);
  box(stand, 1.0, 0.08, 0.08, mats.dark, 0, 0.45, 0, false).rotation.set(0, Math.PI / 2, 0.62);
  box(stand, 0.36, 0.5, 0.24, mats.dark, 0.32, 0.41, -0.42, false);
  cyl(stand, 0.36, 0.18, 0.3, mats.joint, 0, top - 0.25, 0, 8, false);
  cyl(stand, 0.56, 0.56, 0.1, mats.dial, 0, top - 0.05, 0, 12, false);
  // The cam: three lobes round the post.
  const lobes = [];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const r = 0.2 + 0.07 * Math.cos(3 * a);
    lobes.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const cam = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(lobes), { depth: 0.1, bevelEnabled: false }), mats.heat);
  cam.rotation.x = -Math.PI / 2;
  cam.position.set(0, top, 0);
  stand.add(cam);
  cyl(stand, 0.15, 0.15, 0.62, mats.steel, 0, top + 0.1 + 0.31, 0, 8, false);
    for (const a of [0.5, 2.1, 3.7, 5.3]) box(stand, 0.1, 0.06, 0.1, mats.amber, Math.cos(a) * 0.5, top + 0.03, Math.sin(a) * 0.5, false);
  sign(stand, 0.54, 0.13, (pen, w, h) => {
    pen.fillStyle = PAL.red;
    pen.fillRect(0, 0, w, h);
    stencil(pen, 'REMOVE BEFORE FLIGHT', w * 0.5, h * 0.5, h * 0.5, '#F2F2EE', 'center', w * 0.9);
  }, { x: 0, y: top - 0.2, z: 0.58, ppm: 240 });
  compact(stand);
}

///////////////
// Outside
///////////////

// Outside, on the hull: the arm (held in its rest pose), the claw rest, the furnace mouth, the
// winch, the fairlead, the line and hook and the bollards. Returns what pose() moves.
export function outside(g, m) {
  const k = mats(m);

  // The arm: each joint a group in the one before, so pose() turns them.
  const yaw = new THREE.Group();
  yaw.position.set(...ARM.base);
  g.add(yaw);
  turret(yaw, k);
  const shoulder = new THREE.Group();
  shoulder.position.set(0, RISE, 0);
  yaw.add(shoulder);
  boom(shoulder, k);
  const elbow = new THREE.Group();
  elbow.position.set(0, 0, ARM.boom);
  shoulder.add(elbow);
  forearm(elbow, k);
  const wrist = new THREE.Group();
  wrist.position.set(0, 0, ARM.forearm);
  elbow.add(wrist);
  const { jaws, billet } = tongs(wrist, k);
  const rams = {
    lift: ram(yaw, k, { barrel: 1.2, rod: 1.25, r: 0.11, twin: 0.33 }),
    elbow: ram(shoulder, k, { barrel: 1.3, rod: 1.35, r: 0.1 }),
  };

  // The billet as it lies on the rest once the jaws let it go: where the rest pose puts it.
  const parts = { yaw, shoulder, elbow, wrist, jaws, billet, rams, laid: null, state: null, mats: k };
  apply(parts, STOW, true);
  g.updateMatrixWorld(true);
  const laid = new THREE.Group();
  new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(billet.matrixWorld).decompose(laid.position, laid.quaternion, laid.scale);
  g.add(laid);
  box(laid, BILLET.side, BILLET.len, BILLET.side, k.billet, 0, 0, 0, false);
  glow(laid, PAL.forge, 2.2, 0, 0, 0, 0.5);
  laid.visible = false;
  parts.laid = laid;

  // What stands still, merged by material: the rest, the forge, the winch and its gear.
  const fixed = new THREE.Group();
  g.add(fixed);
  rest(fixed, k, laid.position.toArray());
  forge(fixed, k);
  winch(fixed, k);
  fairlead(fixed, k);
  towLine(fixed, k);
  for (const [x, z] of BOLLARDS) bollard(fixed, k, x, z);
  gather(fixed, g);
  fixture(ground(g), k);
  return parts;
}

// Sets the arm in a pose: the turret, the boom, the forearm and the wrist turned, the jaws open
// or shut, the rams re-aimed, the billet in the jaws or on the rest.
function apply(parts, at, held) {
  parts.yaw.rotation.y = at.yaw;
  parts.shoulder.rotation.x = -at.lift;
  parts.elbow.rotation.x = at.bend;
  parts.wrist.rotation.x = at.pitch;
  for (const jaw of parts.jaws) jaw.rotation.y = jaw.userData.side * OPEN * (1 - Math.min(1, Math.max(0, at.grip)));
  parts.billet.visible = held;
  if (parts.laid) parts.laid.visible = !held;
  parts.shoulder.updateMatrix();
  parts.elbow.updateMatrix();
  const into = (group, p) => p.applyMatrix4(group.matrix);
  aim(parts.rams.lift, new THREE.Vector3(0, 0.95, ARM.turret.r - 0.1), into(parts.shoulder, new THREE.Vector3(0, -0.42, 1.4)));
  aim(parts.rams.elbow, new THREE.Vector3(0, 0.42, 2.0), into(parts.elbow, new THREE.Vector3(0, 0.42, -0.2)));
}

// Every frame aboard: the arm toward `arm.target` (stow, reach or feed) by way of the places it
// stops at, and the jaws toward `arm.grip`, from the cab's lever; `t` is the time in seconds.
// With no arm given, the rest pose: folded over the bow, the billet held on the claw rest.
export function pose(parts, arm, t = 0) {
  if (!parts?.yaw) return;
  if (!arm || !ARM.poses[arm.target]) {
    if (parts.state !== 'rest') apply(parts, STOW, true);
    parts.state = 'rest';
    return;
  }
  const said = `${arm.target}:${arm.at}:${arm.count}:${arm.grip}`;
  if (!parts.state || parts.state === 'rest') parts.state = { said: `stow:${-Infinity}:0:${STOW.grip}`, from: { ...STOW }, start: -Infinity, keys: [], held: true, place: 'stow' };
  if (parts.state.said !== said) {
    const now = along(parts.state, t);
    const grip = arm.grip ?? ARM.poses[arm.target].grip;
    const start = Number.isFinite(arm.at) ? Math.min(arm.at, t) : t;
    parts.state = { said, from: now.pose, start, keys: route(now.place, now.held, arm.target, grip), held: now.held, place: now.place };
  }
  const { pose: at, held } = along(parts.state, t);
  apply(parts, at, held);
}
