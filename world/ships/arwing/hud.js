// The Arwing's HUD and panel screens: the frameless combiner glass
// over the glare shield (the shield bar and the hit count at its top left, the boost bar and the
// nova bombs at its bottom centre, two reticles of open corner brackets round the nose line, a
// horizon tick either side that turns with a roll) and the four panel screens (systems, with the
// ship's plan in wireframe; radar, comm, status), each repainted only when its numbers change.
// Following frames 11–13, 19 and 46–50 in colour and placement, everything is drawn
// from generic shapes and this world's own wording with kit.js's hudFrame, barGauge, brackets and
// stencil; no emblem, logo, lettering or character.
//
//   LAYOUT                           where each screen sits and how big it is, for the panel round them
//   build(zone, own)                 builds the glass and the screens into `zone`; returns them, and
//                                    hangs them on own.hud when `own` is given; own.layout moves any
//   idle(t, screens, drive)          repaints what has changed and turns the radar's sweep
//   pressComm(screens, p)            the comm button pressed in over a control's p, 0 to 1
//   repaint(item, key, draw, data)   redraws one canvas only when `key` has changed
//
// Every screen turns to face the seated eye, so it reads square from the seat. The panel screens
// are named for the controls that work them (arwing-status, arwing-comm, arwing-radar): each is a
// group, so the comm button and the radar's sweep are worked with their screens.
//
// Everything is in the hull's own coordinates (plan.js): the room is the hull at scale 1. +x is the
// pilot's left, so a canvas's left edge is toward +x.
import { THREE, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { PAL, FACE, hash, lit, surfaces, batch, motion, hudFrame, barGauge, brackets, stencil, LASERS } from './kit.js';
import { HELM, STATUS, SKIN, BUBBLE, BLADE, WINGS, TAILFIN, NOSE, TAIL, GUN, OUTLET, atBerth } from './plan.js';

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

// The glass sits on the glare shield's tongue, its middle a little under the eye's line, leaning
// back by `lean`; the panel screens sit in a row below the shield's lip, from the pilot's left (+x)
// to the right: the systems screen, the radar in the middle, the comm screen and the status screen,
// which is the room's monitor (plan.js STATUS, set down under the shield's lip). `size` is width
// and height in metres; `ppm`, the canvas's pixels a metre, fine enough that a session's name
// reads sharp from the seat.
export const LAYOUT = {
  glass: { at: atBerth([0, 3.035, 1.09]), size: [0.36, 0.25], ppm: 1100, lean: 0.2, opacity: 0.7 },
  systems: { at: atBerth([0.265, 2.74, 1.10]), size: [0.19, 0.14], ppm: 1300 },
  radar: { at: atBerth([0.06, 2.74, 1.11]), size: [0.16, 0.16], ppm: 1200 },
  comm: { at: atBerth([-0.115, 2.745, 1.11]), size: [0.15, 0.12], ppm: 1300 },
  status: { at: atBerth([STATUS[0], 2.75, STATUS[2]]), size: [0.20, 0.15], ppm: 1300 },
};
// The nova bombs carried, shown on the glass and the systems screen.
export const NOVA = 3;
// The HUD is repainted at most this often, in seconds: 20 times a second.
export const HUD_EVERY = 0.05;
// The comm waveform's frames a second while it runs.
const WAVE_RATE = 12;
// How far the radar's face stands out of its mount, clear of the round bezel the panel sets
// behind it (cockpit.js), whose face stands 2 mm out.
const RADAR_PROUD = 0.005;

// The words for a session's state and the ship's phase, and the colour of each state's lamp.
const HUE = { blocked: PAL.red, done: PAL.green, unknown: PAL.amber, working: PAL.blue, idle: '#8FA0B4' };
const WORD = { blocked: 'NEEDS YOU', done: 'DONE', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDBY' };
const PHASE = { docked: 'DOCKED', lift: 'LAUNCH', jump: 'CRUISE', vortex: 'CRUISE', drop: 'APPROACH', land: 'LANDING', orbit: 'ORBIT' };
// The HUD's green at an alpha.
const hud = (a) => `rgba(124,255,158,${a})`;

///////////////
// Screens
///////////////

// The yaw and pitch (Euler YXZ) that turn a face toward the seated eye from `at`, leaning back by
// `lean` more.
function facing(at, eye, lean) {
  const [dx, dy, dz] = eye.map((v, i) => v - at[i]);
  return new THREE.Euler(-(Math.atan2(dy, Math.hypot(dx, dz)) + lean), Math.atan2(dx, dz), 0, 'YXZ');
}

// A group at `at` turned to face the eye: its children are placed in the face's own coordinates,
// x to the right and y up as the pilot sees it, z toward the pilot.
function mount(parent, name, at, eye, lean = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  group.rotation.copy(facing(at, eye, lean));
  parent.add(group);
  return group;
}

// A screen of w by h metres with its own canvas, ppm pixels a metre; `round` cuts it to a disc;
// `additive` makes it light laid over what lies behind it, as a HUD's symbols are. Repainted
// through repaint(); `every`, the least time between repaints.
function display(parent, name, [w, h], ppm, { round = false, every = 0, color = '#FFFFFF', additive = false, opacity = 1 } = {}) {
  const transparent = additive || opacity < 1;
  const texture = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), () => {});
  const shape = round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, h);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color,
    toneMapped: false,
    fog: false,
    transparent,
    opacity,
    depthWrite: !transparent,
    side: transparent ? THREE.DoubleSide : THREE.FrontSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const screen = new THREE.Mesh(shape, material);
  screen.name = name;
  parent.add(screen);
  return { screen, texture, shown: null, at: -Infinity, every, paints: 0, w, h };
}

// Redraw one screen's canvas with draw(pen, width, height, data), only when `key` differs from
// what it shows, and for a screen with `every`, no sooner than that after its last repaint (data.t,
// seconds). Returns whether it drew.
export function repaint(item, key, draw, data = {}) {
  if (!item?.texture || item.shown === key) return false;
  const t = data?.t;
  if (item.every && Number.isFinite(t) && t >= item.at && t - item.at < item.every) return false;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return false;
  item.shown = key;
  if (Number.isFinite(t)) item.at = t;
  item.paints = (item.paints ?? 0) + 1;
  draw(pen, canvas.width, canvas.height, data);
  item.texture.needsUpdate = true;
  return true;
}

// Where the ship's nose line, from the seated eye straight ahead, crosses the glass: in the
// canvas's own fractions, 0 to 1 from its left and its top.
function boresight(group, [w, h], eyeAt) {
  group.updateMatrix();
  const eye = new THREE.Vector3(...eyeAt);
  const ahead = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion);
  const reach = group.position.clone().sub(eye).dot(normal) / ahead.dot(normal);
  const hit = eye.addScaledVector(ahead, reach);
  const local = hit.applyMatrix4(group.matrix.clone().invert());
  return [clamp(local.x / w + 0.5), clamp(0.5 - local.y / h)];
}

const sightPoint = new THREE.Vector3();
const sightNormal = new THREE.Vector3();
const sightTurn = new THREE.Quaternion();
const sightBearing = new THREE.Vector3();

// Where the eye's line through a world-space point passes through the actual combiner.
export function sightAt(screens, eye, target) {
  const mount = screens?.mounts.glass;
  if (!mount) return null;
  mount.getWorldPosition(sightPoint);
  sightNormal.set(0, 0, 1).applyQuaternion(mount.getWorldQuaternion(sightTurn));
  sightBearing.subVectors(target, eye);
  const along = sightBearing.dot(sightNormal);
  if (along >= -1e-6) return null;
  const reach = sightPoint.sub(eye).dot(sightNormal) / along;
  if (reach <= 0) return null;
  mount.worldToLocal(sightPoint.copy(eye).addScaledVector(sightBearing, reach));
  const x = 0.5 + sightPoint.x / screens.glass.w;
  const y = 0.5 - sightPoint.y / screens.glass.h;
  if (x < 0.06 || x > 0.94 || y < 0.08 || y > 0.88) return null;
  return [Math.round(200 * x) / 200, Math.round(140 * y) / 140];
}

///////////////
// Drawings
///////////////

// `words` in the largest font up to `size` px that fits `room` px, cut short with an ellipsis when
// even the smallest is too wide. Returns { words, font }.
function fitted(pen, words, room, size) {
  const font = fitFont(pen, words, room, size, FACE, 700, 0);
  pen.font = font;
  const wide = (line) => pen.measureText(line)?.width || 0;
  let cut = words;
  while (cut.length > 1 && wide(cut === words ? cut : `${cut}...`) > room) cut = cut.slice(0, -1).trimEnd();
  return { words: cut === words ? words : `${cut}...`, font };
}

// A hexagon of radius r round (x, y), a flat side up.
function hexagon(pen, x, y, r) {
  pen.beginPath();
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6;
    if (k) pen.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else pen.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  pen.closePath();
}

// The boost bar's colour as it empties: pale blue, then amber, then red.
const boostHue = (meter) => (meter > 0.5 ? PAL.boostBar : meter > 0.2 ? PAL.amber : PAL.red);

function targetCues(pen, w, h, u, v) {
  for (const [x, y] of v.enemy ?? []) brackets(pen, x * w, y * h, 9 * u, 4 * u, '#FF6057', 1.8 * u);
  if (v.target) {
    const [x, y] = [v.target[0] * w, v.target[1] * h];
    const locked = v.lock === 'locked';
    brackets(pen, x, y, (locked ? 29 : 25) * u, 9 * u, locked ? PAL.reticle : '#FF6057', 2.7 * u);
    if (locked) {
      brackets(pen, x, y, 18 * u, 6 * u, v.walker ? '#A0EE76' : '#FF6057', 2.2 * u);
    }
    if (locked && !v.walker) {
      pen.strokeStyle = '#FFE37D';
      pen.lineWidth = 1.7 * u;
      pen.beginPath();
      pen.arc(x, y, 10.8 * u, 0, TAU);
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        pen.moveTo(x + 8 * u * dx, y + 8 * u * dy);
        pen.lineTo(x + 14 * u * dx, y + 14 * u * dy);
      }
      pen.stroke();
    }
  }
  for (const wing of v.wings ?? []) {
    if (!wing.at) continue;
    const x = clamp(wing.at[0], 0.08, 0.92) * w;
    const y = Math.max(40 * u, wing.at[1] * h - 13 * u);
    pen.fillStyle = '#2051AA';
    pen.beginPath();
    pen.moveTo(x - 8 * u, y - 8 * u);
    pen.lineTo(x + 8 * u, y - 8 * u);
    pen.lineTo(x, y + 5 * u);
    pen.closePath();
    pen.fill();
    stencil(pen, wing.id, x, y, 9 * u, '#DFF6FF', 'center');
    barGauge(pen, x - 12 * u, y - 14 * u, 24 * u, 3 * u, wing.hp, { color: '#BD8AFF', back: '#21172E' });
  }
}

function radioCue(pen, w, h, u, v) {
  if (!v.radio) return;
  const at = [12 * u, h - 63 * u];
  pen.fillStyle = 'rgba(5,16,29,0.82)';
  pen.fillRect(...at, w * 0.57, 22 * u);
  pen.fillStyle = v.radio.id ? '#413364' : '#19475C';
  pen.fillRect(...at, 21 * u, 22 * u);
  if (v.radio.id) {
    pen.save();
    pen.translate(at[0] + 10.5 * u, at[1] + 11.5 * u);
    pen.scale(u, u);
    pen.fillStyle = '#A7B9D9';
    pen.beginPath();
    pen.moveTo(-7, 9);
    pen.lineTo(-6, 4);
    pen.lineTo(-4, 2);
    pen.arc(0, -3, 6, Math.PI * 0.83, Math.PI * 2.17);
    pen.lineTo(4, 2);
    pen.lineTo(6, 4);
    pen.lineTo(7, 9);
    pen.fill();
    pen.fillStyle = '#1F4267';
    pen.fillRect(-4.5, -5, 9, 3.5);
    pen.fillStyle = '#8DF6EB';
    pen.fillRect(v.radio.id === 'A' ? -3.5 : 0, -4.5, 3.5, 1.1);
    pen.restore();
  } else stencil(pen, 'R', at[0] + 10.5 * u, at[1] + 15 * u, 13 * u, '#D9EEFF', 'center');
  const line = fitted(pen, v.radio.message.toUpperCase(), w * 0.57 - 32 * u, 11 * u);
  text(pen, line.words, at[0] + 28 * u, at[1] + 15 * u, { font: line.font, color: '#D9EEFF' });
}

// At a glance from the seat: shield and score above, boost and inventory below, and only the
// symbols that concern the current aim or a tracked object over the view itself.
function drawGlass(pen, w, h, v) {
  pen.clearRect(0, 0, w, h);
  const u = w / 400;
  const [cx, cy] = [v.sight[0] * w, v.sight[1] * h];
  const hot = v.firing;
  const green = hot ? '#DAFFC7' : PAL.reticle;
  pen.shadowColor = 'rgba(0,0,0,0.85)';
  pen.shadowBlur = 3 * u;

  // The horizon: a short tick either side of the far reticle, turned by the roll, inside the
  // glass at every turn.
  pen.save();
  pen.translate(cx, cy);
  pen.rotate(-v.roll);
  pen.strokeStyle = 'rgba(109,255,106,0.45)';
  pen.lineWidth = 2 * u;
  for (const [x0, x1] of [[-72, -58], [58, 72]]) {
    pen.beginPath();
    pen.moveTo(x0 * u, 0);
    pen.lineTo(x1 * u, 0);
    pen.stroke();
  }
  pen.restore();

  // The reticles. The far one: four corner brackets and an arrow point in at each side's middle.
  const far = (36 - 4 * v.boost) * u;
  if (v.lock !== 'locked') {
    brackets(pen, cx, cy, far, 12 * u, green, (hot ? 3.6 : 3.1) * u);
    brackets(pen, cx, cy, (16 + 6 * v.boost) * u, 6 * u, green, 1.8 * u);
  }
  targetCues(pen, w, h, u, v);

  // The shield's orange fill empties on impact. The small session warning keeps its own line.
  const warn = v.hurt ? PAL.red : null;
  const [sx, sy, sw, sh] = [12 * u, 10 * u, 132 * u, 14 * u];
  pen.fillStyle = 'rgba(5,15,25,0.68)';
  pen.fillRect(sx - 7 * u, sy - 4 * u, sw + 13 * u, 63 * u);
  pen.fillStyle = 'rgba(60,40,10,0.5)';
  pen.fillRect(sx, sy, sw, sh);
  const shield = pen.createLinearGradient(0, sy, 0, sy + sh);
  shield.addColorStop(0, '#FFF0A1');
  shield.addColorStop(0.42, '#FFD351');
  shield.addColorStop(1, '#F78B27');
  pen.fillStyle = warn ?? shield;
  pen.fillRect(sx + 2 * u, sy + 2 * u, (sw - 4 * u) * clamp(v.shield), sh - 4 * u);
  pen.strokeStyle = warn ?? '#F4EEDC';
  pen.lineWidth = 1.5 * u;
  pen.strokeRect(sx, sy, sw, sh);
  pen.fillRect(sx - 3 * u, sy - 1 * u, 3 * u, sh + 2 * u);

  // The hit count under it: three large cyan numerals, the word under the gold rings beside them.
  const count = String(v.hits % 1000).padStart(3, '0');
  text(pen, count, sx, 64 * u, { font: fitFont(pen, count, 72 * u, Math.round(40 * u), FACE, 700, 0), color: PAL.hits });
  for (let k = 0; k < 3; k += 1) {
    pen.strokeStyle = PAL.ring;
    pen.lineWidth = 2.2 * u;
    pen.beginPath();
    pen.arc((95 + k * 13) * u, 37 * u, 5 * u, 0, TAU);
    pen.stroke();
    if (k < v.rings) {
      pen.fillStyle = PAL.ring;
      pen.beginPath();
      pen.arc((95 + k * 13) * u, 37 * u, 2.6 * u, 0, TAU);
      pen.fill();
    }
  }
  stencil(pen, 'HITS', 89 * u, 62 * u, 13 * u, PAL.hits);
  if (v.hit) stencil(pen, 'HIT CONFIRMED', 151 * u, 34 * u, 10 * u, '#B9F7FF');
  if (v.cloister) stencil(pen, 'NEEDS YOU', sx, 80 * u, 11 * u, v.flash ? PAL.red : PAL.amber);

  // The boost, bottom centre: a pale blue bar in a thin frame, draining amber and then red; its
  // frame blinks amber when a boost is asked for before it has refilled.
  const [bw, bh] = [150 * u, 11 * u];
  const [bx, by] = [w / 2 - bw / 2, h - 22 * u];
  pen.fillStyle = 'rgba(10,30,50,0.5)';
  pen.fillRect(bx, by, bw, bh);
  pen.fillStyle = boostHue(v.meter);
  pen.fillRect(bx + 2 * u, by + 2 * u, (bw - 4 * u) * clamp(v.meter), bh - 4 * u);
  pen.strokeStyle = v.denied ? PAL.amber : '#DDEAF4';
  pen.lineWidth = 1.5 * u;
  pen.strokeRect(bx, by, bw, bh);
  pen.fillStyle = '#DDEAF4';
  pen.fillRect(w / 2 - 1 * u, by + bh, 2 * u, 3 * u);

  // The nova bombs just over it: a small dark red hexagon in a gold edge for each one carried, a
  // gold hexagon at its heart.
  for (let k = 0; k < NOVA; k += 1) {
    const x = w / 2 + (k - (NOVA - 1) / 2) * 22 * u;
    const carried = k < v.nova;
    hexagon(pen, x, by - 13 * u, 8.5 * u);
    pen.fillStyle = carried ? '#5E1216' : '#181922';
    pen.fill();
    pen.strokeStyle = carried ? (v.armed ? '#FFEAAF' : PAL.ring) : '#666B78';
    pen.lineWidth = 2 * u;
    pen.stroke();
    if (carried) stencil(pen, 'N', x, by - 9 * u, 10 * u, '#FFE4AC', 'center');
  }
  radioCue(pen, w, h, u, v);
  pen.shadowColor = 'rgba(0,0,0,0)';
  pen.shadowBlur = 0;
}

// The ship's plan as the systems screen draws it, in metres: [x, z] polylines, each closed, from
// plan.js. The pod's shoulder outline and its top's edges, a line across at each section; the
// canopy; the blades' lozenges and their ridges; the wing panels and spikes; the tail fin.
function planLines() {
  const pod = [...SKIN.map((row) => [row[5], row[0]]), ...[...SKIN].reverse().map((row) => [-row[5], row[0]])];
  const top = [...SKIN.map((row) => [row[7], row[0]]), ...[...SKIN].reverse().map((row) => [-row[7], row[0]])];
  const ribs = SKIN.slice(1, -1).map((row) => [[row[5], row[0]], [-row[5], row[0]]]);
  const canopy = [...BUBBLE.map((row) => [row[1], row[0]]), ...[...BUBBLE].reverse().map((row) => [-row[1], row[0]])];
  const zf = Math.max(...TAILFIN.outline.map(([z]) => z));
  const za = Math.min(...TAILFIN.outline.map(([z]) => z));
  const fin = [[0, zf], [TAILFIN.root * 0.5, zf - 0.6], [TAILFIN.top, za + 0.3], [0, za], [-TAILFIN.top, za + 0.3], [-TAILFIN.root * 0.5, zf - 0.6]];
  const closed = [pod, top, canopy, fin];
  const open = [...ribs];
  for (const side of [1, -1]) {
    const rows = BLADE.rows;
    closed.push([...rows.map(([z, w]) => [side * (BLADE.x + w), z]), ...[...rows].reverse().map(([z, w]) => [side * (BLADE.x - w), z])]);
    open.push(rows.map(([z]) => [side * BLADE.x, z]));
    for (const panel of ['inner', 'outer', 'spike']) closed.push(WINGS[panel].map(([x, z]) => [side * x, z]));
  }
  return { closed, open };
}
const PLAN = planLines();

// The systems screen (frame 30, lineage): the ship's plan in green wireframe, nose up, the
// guns' muzzles lit as they fire and the outlet as it boosts, and the shield's readout under it.
function drawSystems(pen, w, h, v) {
  hudFrame(pen, w, h, { title: 'SYSTEMS', color: PAL.screenGreen, back: '#03110A', edge: '#1E4A2A' });
  const u = w / 100;
  const short = v.walker ? 'WALKER' : v.green ? 'GREEN TWIN' : 'TWIN LASER';
  stencil(pen, short, w - 6 * u, h * 0.13, 7 * u, 'rgba(108,255,106,0.78)', 'right');
  const [top, bottom] = [17 * u, h - 28 * u];
  const k = Math.min((w - 12 * u) / (2 * WINGS.tip[0]), (bottom - top) / (NOSE - TAIL));
  const [cx, cy] = [w / 2, (top + bottom) / 2 + ((NOSE + TAIL) / 2) * k];
  const at = ([x, z]) => [cx - x * k, cy - z * k];
  const line = (points, closed, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    points.forEach((p, i) => (i ? pen.lineTo(...at(p)) : pen.moveTo(...at(p))));
    if (closed) pen.closePath();
    pen.stroke();
  };
  for (const points of PLAN.open) line(points, false, 'rgba(108,255,106,0.4)', Math.max(1, 0.5 * u));
  for (const points of PLAN.closed) line(points, true, PAL.screenGreen, Math.max(1, 0.8 * u));
  pen.fillStyle = v.firing ? '#EAFFF0' : 'rgba(108,255,106,0.5)';
  for (const side of [1, -1]) {
    const [x, y] = at([side * GUN.x, GUN.z]);
    pen.fillRect(x - 1.2 * u, y - 1.2 * u, 2.4 * u, 2.4 * u);
  }
  const [ox, oy] = at([OUTLET.at[0], OUTLET.at[2]]);
  pen.fillStyle = v.boost ? `rgba(191,228,255,${0.4 + 0.6 * v.boost})` : 'rgba(108,255,106,0.5)';
  pen.beginPath();
  pen.arc(ox, oy, (1.5 + 2.5 * v.boost) * u, 0, TAU);
  pen.fill();

  stencil(pen, v.lock === 'locked' ? 'LOCK 1' : 'LOCK 0', 6 * u, h - 16 * u, 6.4 * u, PAL.screenGreen);
  stencil(pen, `NOVA ${v.nova}`, w - 6 * u, h - 16 * u, 6.4 * u, PAL.ring, 'right');

  // The shield's readout along the foot: its word, a segmented bar and its share, each in its
  // own room.
  const warn = v.flash === 1 ? PAL.red : v.flash === 2 ? PAL.amber : null;
  const hue = warn ?? PAL.screenGreen;
  const y = h - 6 * u;
  const size = 7.5 * u;
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  const word = (pen.measureText('SHIELD')?.width || 0) + 6 * Math.max(1, Math.round(size * 0.12));
  const share = `${Math.round(clamp(v.shield) * 100)}%`;
  const room = (pen.measureText(share)?.width || 0) + 4 * Math.max(1, Math.round(size * 0.12));
  stencil(pen, 'SHIELD', 6 * u, y, size, hue);
  const [x0, x1] = [6 * u + word + 3 * u, w - 6 * u - room - 3 * u];
  barGauge(pen, x0, y - size * 0.8, Math.max(4 * u, x1 - x0), size * 0.8, v.shield, { segments: 10, color: hue, back: '#06200F', edge: '#2E6B46' });
  stencil(pen, share, w - 6 * u, y, size, hue, 'right');
}

// The radar's face: rings and cross lines, the Arwing at the middle as a small chevron, a blip for
// each session in its state's colour, and in flight the three wingmen in their diamond.
function drawRadar(pen, w, h, v) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  pen.fillStyle = '#020C10';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(124,255,158,0.45)';
  pen.lineWidth = Math.max(1, w * 0.01);
  for (const k of [0.32, 0.62, 0.94]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.94);
  pen.lineTo(cx, cy + r * 0.94);
  pen.moveTo(cx - r * 0.94, cy);
  pen.lineTo(cx + r * 0.94, cy);
  pen.stroke();
  pen.fillStyle = PAL.blue;
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.09);
  pen.lineTo(cx - r * 0.07, cy + r * 0.06);
  pen.lineTo(cx + r * 0.07, cy + r * 0.06);
  pen.closePath();
  pen.fill();
  const dot = (x, y, color, size = 0.05) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(cx + x * r, cy + y * r, r * size, 0, TAU);
    pen.fill();
  };
  if (v.wingmen) for (const [x, y] of [[-0.42, 0.05], [0.42, 0.05], [0, -0.5]]) dot(x, y, PAL.blue, 0.045);
  v.blips.forEach(([key, status]) => {
    const bearing = hash(key) * TAU;
    const range = 0.3 + 0.55 * hash(key + 0.5);
    dot(Math.sin(bearing) * range, -Math.cos(bearing) * range, HUE[status] ?? HUE.unknown);
  });
}

// The comm screen: the channel in stencil, the session's name, and its waveform, moving while it
// works or waits on the owner and flat while it is quiet. No face is shown.
function drawComm(pen, w, h, v) {
  hudFrame(pen, w, h, { title: 'COMM', color: '#7CCBFF' });
  const u = w / 100;
  stencil(pen, v.channel, w - 6 * u, 13 * u, 9 * u, PAL.amber, 'right');
  const name = fitted(pen, v.name || (v.empty ? 'NO SPACE YET' : 'NO SIGNAL'), 88 * u, Math.round(13 * u));
  text(pen, name.words, 6 * u, 32 * u, { font: name.font, color: '#E6F2FF' });
  if (v.word) stencil(pen, v.word, 6 * u, 44 * u, 7.5 * u, v.hue);
  const mid = 64 * u;
  pen.strokeStyle = 'rgba(124,203,255,0.25)';
  pen.lineWidth = Math.max(1, u * 0.6);
  pen.strokeRect(5 * u, mid - 16 * u, 90 * u, 32 * u);
  pen.strokeStyle = v.running ? PAL.hud : 'rgba(124,255,158,0.4)';
  pen.lineWidth = Math.max(1, u * 1.2);
  pen.beginPath();
  for (let k = 0; k <= 60; k += 1) {
    const x = (6 + (88 * k) / 60) * u;
    const f = k / 60;
    const swing = v.running ? Math.sin(f * 19 + v.frame * 1.7) * 0.55 + Math.sin(f * 41 - v.frame * 2.3) * 0.3 + Math.sin(f * 7 + v.frame * 0.9) * 0.15 : 0;
    const envelope = Math.sin(f * Math.PI);
    const y = mid - swing * envelope * 13 * u;
    if (k) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

// The status screen: the sessions, each with a lamp in its state's colour and the state's word, or
// how to start a space.
function drawStatus(pen, w, h, v) {
  hudFrame(pen, w, h, { title: '', back: PAL.screen });
  const u = w / 100;
  pen.fillStyle = 'rgba(124,203,255,0.16)';
  pen.fillRect(0, 0, w, 15 * u);
  stencil(pen, 'STATUS', 4 * u, 11 * u, 9 * u, PAL.blue);
  stencil(pen, PHASE[v.phase] ?? 'DOCKED', w - 4 * u, 11 * u, 8 * u, '#CFE4FF', 'right');
  if (v.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.62, { font: fitFont(pen, words, w * 0.92, Math.round(12 * u), FACE, 700, 0), color: '#E6F2FF', align: 'center' });
    return;
  }
  if (!v.sessions.length) {
    stencil(pen, 'NO SESSIONS', w / 2, h * 0.62, 11 * u, PAL.blue, 'center');
    return;
  }
  const most = 3;
  const shown = v.sessions.slice(0, v.sessions.length > most ? most - 1 : most);
  const slot = (h - 17 * u) / most;
  shown.forEach((entry, i) => {
    const y = 17 * u + slot * (i + 0.72);
    const hue = HUE[entry.status] ?? HUE.unknown;
    pen.fillStyle = hue;
    pen.fillRect(4 * u, y - 7.5 * u, 6 * u, 6 * u);
    const word = WORD[entry.status] ?? WORD.unknown;
    const wordFont = `700 ${Math.round(8 * u)}px ${FACE}`;
    pen.font = wordFont;
    const room = w - 20 * u - (pen.measureText(word)?.width || 0);
    const name = fitted(pen, `${i + 1} ${entry.name ?? ''}`, Math.max(10 * u, room), Math.round(11 * u));
    text(pen, name.words, 13 * u, y, { font: name.font, color: '#E6F2FF' });
    text(pen, word, w - 4 * u, y, { font: wordFont, color: hue, align: 'right' });
  });
  if (v.sessions.length > most) stencil(pen, `+ ${v.sessions.length - shown.length} MORE`, 13 * u, 17 * u + slot * (most - 0.28), 8 * u, PAL.blue);
}

///////////////
// Build
///////////////

// Build the combiner glass and the four panel screens into `zone`. `own`, when given, may carry
// `layout` (any of LAYOUT's entries to move) and gets the screens as own.hud.
export function build(zone, own = null) {
  const at = { ...LAYOUT, ...(own?.layout ?? {}) };
  const eye = own?.panelEye ?? HELM.eye;
  const s = surfaces();
  const parts = batch();

  // The combiner glass, frameless: no rail, foot or edge round it, so its symbols float in the
  // view. Under it, set down into the glare shield's tongue, the projector: a low dark box with a
  // faint green lens on its top. The glass is clear wherever no symbol is drawn, and each symbol
  // with its dark halo is laid over the view, so it reads against bright things behind it too.
  const g = at.glass;
  const mountGlass = mount(zone, 'arwing-hud', g.at, eye, g.lean);
  const glass = display(mountGlass, 'arwing-hud-glass', g.size, g.ppm, { every: HUD_EVERY, opacity: g.opacity });
  glass.screen.renderOrder = 2;
  const gh = g.size[1];
  parts.add(new THREE.BoxGeometry(0.16, 0.022, 0.07), s.dark, 0, -gh / 2 - 0.011, -0.045);
  parts.done(mountGlass, false);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.05), lit('#2E6B46'));
  lens.rotation.x = -Math.PI / 2;
  lens.position.set(0, -gh / 2 + 0.0005, -0.045);
  mountGlass.add(lens);
  const sight = boresight(mountGlass, g.size, eye);

  // The panel screens, each a group named for its control.
  const systemsMount = mount(zone, 'arwing-systems', at.systems.at, eye);
  const systems = display(systemsMount, 'arwing-systems-screen', at.systems.size, at.systems.ppm);
  const radarMount = mount(zone, 'arwing-radar', at.radar.at, eye);
  const radar = display(radarMount, 'arwing-radar-screen', at.radar.size, at.radar.ppm, { round: true });
  radar.screen.position.z = RADAR_PROUD;
  const rim = new THREE.Mesh(new THREE.RingGeometry(at.radar.size[0] / 2, at.radar.size[0] / 2 + 0.008, 32), s.frame);
  rim.position.z = RADAR_PROUD + 0.001;
  radarMount.add(rim);
  const sweep = new THREE.Mesh(
    new THREE.CircleGeometry(at.radar.size[0] * 0.47, 6, Math.PI / 2, 0.9),
    new THREE.MeshBasicMaterial({ color: PAL.hud, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }),
  );
  sweep.name = 'arwing-radar-sweep';
  sweep.position.z = RADAR_PROUD + 0.0015;
  radarMount.add(sweep);
  const commMount = mount(zone, 'arwing-comm', at.comm.at, eye);
  const comm = display(commMount, 'arwing-comm-screen', at.comm.size, at.comm.ppm);
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.012), lit(PAL.blue));
  button.name = 'arwing-comm-button';
  button.position.set(at.comm.size[0] / 2 - 0.022, -at.comm.size[1] / 2 - 0.016, 0.004);
  button.userData.rest = button.position.z;
  commMount.add(button);
  const statusMount = mount(zone, 'arwing-status', at.status.at, eye);
  const status = display(statusMount, 'arwing-status-screen', at.status.size, at.status.ppm);

  const screens = { glass, sight, systems, radar, sweep, comm, button, status, mounts: { glass: mountGlass, systems: systemsMount, radar: radarMount, comm: commMount, status: statusMount } };
  idle(0, screens, {});
  if (own && typeof own === 'object') own.hud = screens;
  return screens;
}

// The comm button pressed in and back out as its control runs, p from 0 to 1.
export function pressComm(screens, p) {
  const button = screens?.button ?? screens?.hud?.button;
  if (!button) return;
  button.position.z = button.userData.rest - 0.006 * Math.sin(Math.PI * clamp(p));
}

///////////////
// Every frame
///////////////

// The session the comm screen is on: the first that waits on the owner, else the first at work,
// else the first.
function onComm(sessions) {
  const i = Math.max(0, sessions.findIndex((entry) => entry.status === 'blocked'));
  const working = sessions.findIndex((entry) => entry.status === 'working');
  const at = sessions[i]?.status === 'blocked' || working < 0 ? i : working;
  return { entry: sessions[at] ?? null, channel: `CH ${at + 1}` };
}

// Repaint what has changed and turn the radar's sweep, quicker out of the hangar.
export function paintCombat(t, screens, drive = {}) {
  const cloister = !!drive.cloister;
  const combat = screens.combat ?? {};
  const flash = cloister ? 1 + (Math.floor(t * 4) % 2) : 0;
  const denied = t - motion.denied >= 0 && t - motion.denied < 0.45;
  const view = {
    ...combat,
    t,
    sight: combat.aim ?? screens.sight,
    roll: Math.round(motion.roll * 40) / 40,
    boost: Math.round(motion.boost * 20) / 20,
    meter: Math.round(motion.meter * 40) / 40,
    shield: combat.shield ?? 1,
    flash,
    cloister,
    hits: combat.hits ?? 0,
    rings: Math.min(3, Math.floor((combat.hits ?? 0) / 3)),
    nova: combat.nova ?? NOVA,
    denied,
    firing: combat.firing ?? (t - motion.firedAt >= 0 && t - motion.firedAt < LASERS.flight),
  };
  const key = JSON.stringify([
    view.sight, view.roll, view.boost, view.meter, view.flash, view.cloister, view.shield, view.hits,
    view.nova, view.denied, view.firing, view.lock, view.target, view.enemy, view.wings, view.radio,
    view.armed, view.hit, view.hurt,
  ]);
  repaint(screens.glass, key, drawGlass, view);
  const systems = [view.boost, view.firing, view.hurt, view.shield, view.nova, view.walker, view.lock, view.green];
  repaint(screens.systems, systems.join('|'), drawSystems, { ...view, flash: view.hurt ? 1 : 0 });
}

export function idle(t, screens, drive = {}) {
  if (!screens?.glass) return;
  const phase = drive.phase ?? motion.phase ?? 'docked';
  const sessions = drive.sessions ?? [];
  const away = phase !== 'docked' || drive.outside === 'orbit';
  if (!screens.combat) paintCombat(t, screens, drive);

  // The radar: a blip for each session, and the wingmen in flight.
  const wingmen = phase === 'jump' || phase === 'vortex';
  const blips = sessions.map((entry, i) => [i + 1 + (String(entry.key ?? entry.name ?? '').length % 7) * 0.13, entry.status]);
  repaint(screens.radar, JSON.stringify([wingmen, blips]), drawRadar, { wingmen, blips });
  screens.sweep.rotation.z = -t * (away ? 2.6 : 1.4);

  // The comm screen: the waveform runs while its session works or waits on the owner.
  const { entry, channel } = onComm(sessions);
  const running = !!entry && (entry.status === 'blocked' || entry.status === 'working');
  const frame = running ? Math.floor(t * WAVE_RATE) : 0;
  const comm = { name: entry?.name ?? '', channel, word: entry ? WORD[entry.status] ?? WORD.unknown : '', hue: HUE[entry?.status] ?? HUE.unknown, running, frame, empty: !!drive.empty };
  repaint(screens.comm, JSON.stringify([comm.name, channel, comm.word, running, frame, comm.empty]), drawComm, comm);

  // The status screen: every session and its state.
  repaint(screens.status, JSON.stringify([phase, !!drive.empty, sessions.map((s) => [s.key, s.name, s.status])]), drawStatus, { phase, sessions, empty: !!drive.empty });
}
