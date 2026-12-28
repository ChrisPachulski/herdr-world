// The helm: what the ship is flown from, on the bridge (refs/planetexpress/board.md, frames 21, 22,
// 23, 26, 27 and 29). The window band's glass across the front, the window strip on top of the nose
// seen from inside, a live window (userData.outside); the captain's chair in the middle of the room,
// an olive wing-back shell round a brown quilted cushion on one pedestal (21, 26); the control
// column just ahead of it, a grey hooded post carrying the yoke with its two red grips, a green
// gauge, toggles and red buttons (22, 27), and the course-home button under its flip guard on its
// starboard side; and the throttle stand on its port side, its panel holding two black paddles
// with red stripes, a green dial and red, blue and yellow buttons (29). The warm key light hangs
// over the room behind the chair, so the chair, the column and the stations' faces are lit from
// where the owner comes in. The rest of the bridge (the lining, the overhang and its monitors, the
// stations and crew seats, the bulkhead and its door) is bridge.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the bridge's area is bridge.js's
//   build({ zones })       builds into zones.bridge and returns what idle moves
//   controls               the captain's chair (the helm), the throttle (depart), course home
//   idle(t, own, drive)    the throttle's follow-through and its dial, the guard, the lamps and the
//                          home button
import { THREE, basic, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL, FACE, lit, batch, cushion, cel } from './kit.js';
import { WIN, HELM, LAYOUT, toRoom, winAt } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const ROOM = LAYOUT.bridge;
const LIFT = -0.04;                                      // the glass inside the hull's skin, hull metres: where bridge.js's lining runs, so they meet
// The glass's grid: columns across, hull x (each pane's edges among them), and rows from head to sill.
const ACROSS = [-1.3, -1.1, -0.9, -0.75, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.75, 0.9, 1.1, 1.3].map((x) => (x * WIN.half) / 1.3);
const DOWN = 10;
// The key light, warm, high over the room behind the chair.
const KEY = { color: PAL.lamp, power: 2.4, reach: 9, at: [0, 2.2, 7.9] };
// The chair (21, 26): its place, and its shell's width, height and lean back.
const CHAIR = { at: ROOM.chair, wide: 0.76, tall: 1.12, lean: 0.14 };
// The column (22, 27): its place, its width across, and the yoke's hub: its height, and where it
// stands along the room from the column's middle (toward the chair is -z).
const COLUMN = { at: ROOM.pedestal, wide: 0.34, hub: [0.94, -0.2] };
// The throttle stand (29): its place, its width and depth, its panel's height at front and back, how
// far its edges are rolled over, and how far it stands proud of that width and depth.
const STAND = { at: ROOM.throttle, wide: 0.26, deep: 0.36, front: 0.78, back: 0.86, roll: 0.034, proud: 0.012 };
// The paddles: their turn about x at rest (leaning back toward the captain), given by a push, and
// at full throw.
const THROTTLE = { rest: -0.35, give: 0.35, full: 0.45 };
const GUARD = { shut: 0, open: -1.9 };                   // the flip guard over the course-home button: its turn about x
const PLATE = { wide: 0.12, high: 0.14, corner: 0.02, rim: 0.011 }; // the course-home button's plate, and the raised rim round it
const BUTTON = 0.012;                                    // the course-home button's rise off its plate
const HOME_DIM = '#5A1A14';                              // the course-home button, unlit
const HOME_LIT = new THREE.Color('#FF5A3E');             // and glowing while the ship is set for home
const HOME_OFF = new THREE.Color(HOME_DIM);
// The helm's colours, read off the frames: the chair's olive shell and brown cushion (21, 26), the
// column's grey and the yoke's dark red (22, 27), the throttle panel's grey green (29).
const TONE = {
  shell: '#857832',
  shellDark: '#5C5120',
  cushion: '#6A4A28',
  seam: '#3E2A16',
  pedestal: '#33393B',
  column: '#5E6168',
  columnDark: '#3D4045',
  yoke: '#6E2A26',
  grip: '#B83A30',
  panel: '#3B5A54',
  paddle: '#17191B',
  stripe: '#D8352C',
};

///////////////
// Drawings
///////////////

// The column's gauge (22): a green dial with its ticks and a pointer, and the face round it.
function gauge(pen, w, h) {
  const c = [w / 2, h / 2];
  const r = Math.min(w, h) * 0.46;
  pen.fillStyle = '#202326';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4FA36A';
  pen.beginPath();
  pen.arc(...c, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#123820';
  pen.lineWidth = r * 0.07;
  for (let k = 0; k <= 8; k += 1) {
    const a = Math.PI * (0.8 + (1.4 * k) / 8);
    pen.beginPath();
    pen.moveTo(c[0] + Math.cos(a) * r * 0.7, c[1] + Math.sin(a) * r * 0.7);
    pen.lineTo(c[0] + Math.cos(a) * r * 0.9, c[1] + Math.sin(a) * r * 0.9);
    pen.stroke();
  }
  pen.strokeStyle = '#F4F1D0';
  pen.lineWidth = r * 0.08;
  pen.beginPath();
  pen.moveTo(...c);
  pen.lineTo(c[0] + Math.cos(Math.PI * 1.35) * r * 0.75, c[1] + Math.sin(Math.PI * 1.35) * r * 0.75);
  pen.stroke();
}

// The throttle's dial (29): a green face with its scale; the needle is a part of its own.
function dial(pen, w, h) {
  const c = [w / 2, h / 2];
  const r = Math.min(w, h) * 0.46;
  pen.fillStyle = '#26302E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5FCB7E';
  pen.beginPath();
  pen.arc(...c, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#0F3A1E';
  pen.lineWidth = r * 0.06;
  pen.beginPath();
  pen.arc(...c, r * 0.8, Math.PI * 0.8, Math.PI * 2.2);
  pen.stroke();
  for (let k = 0; k <= 10; k += 1) {
    const a = Math.PI * (0.8 + (1.4 * k) / 10);
    pen.beginPath();
    pen.moveTo(c[0] + Math.cos(a) * r * 0.62, c[1] + Math.sin(a) * r * 0.62);
    pen.lineTo(c[0] + Math.cos(a) * r * 0.8, c[1] + Math.sin(a) * r * 0.8);
    pen.stroke();
  }
}

// The plate round the course-home button: its name, stencilled.
function homePlate(pen, w, h) {
  pen.fillStyle = '#1B1A2B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.hazard;
  pen.lineWidth = h * 0.06;
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  text(pen, 'HOME', w * 0.5, h * 0.88, { font: `800 ${Math.round(h * 0.16)}px ${FACE}`, color: '#FFE2B8', align: 'center', track: '2px' });
}

///////////////
// Rounded shapes
///////////////

// A closed outline through `points`, each of its corners turned on a curve that starts `r` short of it.
function rounded(points, r, path = new THREE.Shape()) {
  const corners = points.map(([x, y]) => new THREE.Vector2(x, y));
  const short = (from, to) => from.clone().add(to.clone().sub(from).setLength(r));
  corners.forEach((corner, i) => {
    const into = short(corner, corners.at(i - 1));
    const out = short(corner, corners[(i + 1) % corners.length]);
    if (i) path.lineTo(into.x, into.y);
    else path.moveTo(into.x, into.y);
    path.quadraticCurveTo(corner.x, corner.y, out.x, out.y);
  });
  path.closePath();
  return path;
}

// The corners of a rectangle w by h round the origin.
const rectangle = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

// A drawing's flat card cut to rounded corners: the plane's own drawing, at the plane's own size.
function roundCard(w, h, r) {
  const card = new THREE.ShapeGeometry(rounded(rectangle(w, h), r), 3);
  const at = card.attributes.position;
  for (let i = 0; i < at.count; i += 1) card.attributes.uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  return card;
}

// A push button facing +z, `r` across its middle and `deep` through, its face rolled over at the edge.
function pushButton(r, deep) {
  const roll = deep * 0.4;
  const edge = Array.from({ length: 3 }, (_, i) => {
    const a = (Math.PI / 2) * (i / 2);
    return new THREE.Vector2(r - roll + roll * Math.cos(a), deep / 2 - roll + roll * Math.sin(a));
  });
  return new THREE.LatheGeometry([new THREE.Vector2(r, -deep / 2), ...edge, new THREE.Vector2(0, deep / 2)], 20).rotateX(Math.PI / 2);
}

///////////////
// The window's glass
///////////////

// The window band's glass: the strip on top of the nose from its head to its sill, seen from
// inside at true size, on the same skin as bridge.js's lining round it. A live window.
function glass(zone) {
  const position = [];
  const index = [];
  for (let i = 0; i <= DOWN; i += 1) for (const x of ACROSS) position.push(...toRoom(winAt(x, i / DOWN, LIFT)));
  const cols = ACROSS.length;
  for (let i = 0; i < DOWN; i += 1) {
    for (let j = 0; j < cols - 1; j += 1) {
      const a = i * cols + j;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const pane = new THREE.Mesh(geometry, basic('#CFEFFF', { opacity: 0.1, side: THREE.DoubleSide, fog: false }));
  pane.name = 'pe-window';
  pane.userData.outside = 'window';
  zone.add(pane);
  return pane;
}

///////////////
// The captain's chair
///////////////

// The captain's chair (21, 26): a round foot and one pedestal; the seat pan, its olive tray and
// its brown cushion; the tall olive shell behind, a U open at the front with a wing standing
// forward from each side of it, and inside it the back cushion quilted in rolls; and the arms. Only
// the seat, arms and pedestal are the control the owner points at; the back is not.
function chair(zone, m) {
  const [x, z] = CHAIR.at;
  const seat = new THREE.Group();
  seat.position.set(x, 0, z);
  zone.add(seat);
  const picked = new THREE.Group();
  picked.name = 'pe-captain-chair';
  seat.add(picked);
  const low = batch();
  low.add(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 20), m.pedestal, 0, 0.03, 0);
  low.add(new THREE.CylinderGeometry(0.07, 0.1, 0.36, 14), m.pedestal, 0, 0.24, 0);
  low.add(new THREE.CylinderGeometry(0.2, 0.16, 0.05, 18), m.pedestal, 0, 0.43, 0);
  low.add(cushion(0.66, 0.6, 0.08, 0.08, 0.025), m.shell, 0, 0.47, 0.02, 0, Math.PI / 2);
  low.add(cushion(0.56, 0.52, 0.12, 0.1, 0.05), m.cushion, 0, 0.56, 0.04, 0, Math.PI / 2);
  low.add(new THREE.BoxGeometry(0.5, 0.012, 0.012), m.seam, 0, 0.62, 0.04);
  for (const side of [-1, 1]) {
    low.add(new THREE.BoxGeometry(0.05, 0.18, 0.05), m.pedestal, side * 0.35, 0.6, 0.12);
    low.add(cushion(0.12, 0.1, 0.5, 0.04, 0.03), m.shell, side * 0.36, 0.74, 0.03);
    low.add(new THREE.BoxGeometry(0.08, 0.016, 0.14), m.shellDark, side * 0.36, 0.795, 0.18);
    for (let k = 0; k < 3; k += 1) low.add(new THREE.BoxGeometry(0.026, 0.014, 0.026), lit([PAL.green, PAL.yellow, PAL.red][(k + (side > 0 ? 0 : 1)) % 3]), side * 0.36, 0.806, 0.14 + k * 0.04);
  }
  low.done(picked);

  const back = batch();
  const { wide, tall, lean } = CHAIR;
  const half = wide / 2;
  // the shell: a U seen from above, open toward the window, extruded up its height
  const u = new THREE.Shape();
  u.moveTo(-half, 0.12);
  u.lineTo(-half, -0.1);
  u.quadraticCurveTo(-half, -0.2, -half + 0.1, -0.2);
  u.lineTo(half - 0.1, -0.2);
  u.quadraticCurveTo(half, -0.2, half, -0.1);
  u.lineTo(half, 0.12);
  u.lineTo(half - 0.06, 0.12);
  u.lineTo(half - 0.06, -0.12);
  u.lineTo(-half + 0.06, -0.12);
  u.lineTo(-half + 0.06, 0.12);
  u.lineTo(-half, 0.12);
  const shell = new THREE.ExtrudeGeometry(u, { depth: tall, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 6 });
  shell.rotateX(-Math.PI / 2);
  back.add(shell, m.shell, 0, 0.5, -0.24, 0, -lean);
  // the shell's top, rounded over
  back.add(new THREE.CylinderGeometry(0.1, 0.1, wide - 0.04, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), m.shell, 0, 0.5 + tall * Math.cos(lean), -0.28 - tall * Math.sin(lean));
  // the wings, standing forward and out from the shell's sides at head height
  for (const side of [-1, 1]) back.add(cushion(0.06, 0.62, 0.26, 0.03, 0.02), m.shell, side * (half - 0.01), 1.2, -0.17 - 0.7 * Math.tan(lean), side * 0.32);
  // the quilted back cushion: rolls across inside the shell, and the buttons between them
  for (let k = 0; k < 7; k += 1) {
    const y = 0.68 + k * 0.13;
    const zk = -0.26 - (y - 0.5) * Math.tan(lean);
    back.add(new THREE.CylinderGeometry(0.07, 0.07, wide - 0.16, 12).rotateZ(Math.PI / 2).scale(1, 0.95, 0.7), m.cushion, 0, y, zk);
    for (const dx of [-0.16, 0, 0.16]) back.add(new THREE.SphereGeometry(0.014, 6, 4), m.seam, dx, y - 0.065, zk + 0.04);
  }
  back.done(seat);
  return seat;
}

///////////////
// The column and the throttle
///////////////

// The control column (22, 27): a grey hooded post, seen from the side a tall foot rising to a hood
// that leans back toward the chair, extruded across; the yoke on its hub out of the hood's back, a
// dark red bar bent up at each end into a red grip; the green gauge, the toggles and the red
// buttons on the hood's sloping back; and on its starboard side the course-home button on its plate
// under the flip guard.
function column(zone, m) {
  const [x, z] = COLUMN.at;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  zone.add(group);
  const kit = batch();
  // the side profile in (z, y), +z toward the window
  const side = new THREE.Shape([
    new THREE.Vector2(-0.2, 0),
    new THREE.Vector2(0.18, 0),
    new THREE.Vector2(0.16, 0.12),
    new THREE.Vector2(0.1, 0.12),
    new THREE.Vector2(0.08, 0.82),
    new THREE.Vector2(0.02, 0.96),
    new THREE.Vector2(-0.14, 0.92),
    new THREE.Vector2(-0.16, 0.74),
    new THREE.Vector2(-0.1, 0.62),
    new THREE.Vector2(-0.1, 0.12),
    new THREE.Vector2(-0.18, 0.12),
  ]);
  const body = new THREE.ExtrudeGeometry(side, { depth: COLUMN.wide, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  body.translate(0, 0, -COLUMN.wide / 2).rotateY(-Math.PI / 2);
  kit.add(body, m.column);
  kit.add(new THREE.BoxGeometry(COLUMN.wide + 0.06, 0.04, 0.42), m.columnDark, 0, 0.02, -0.01);
  // the hood's back, from (-0.16, 0.74) up to (-0.14, 0.92): a face leaning back toward the chair
  const face = new THREE.Group();
  face.position.set(0, 0.83, -0.17);
  face.rotation.x = Math.atan2(0.02, 0.18);
  group.add(face);
  const fittings = batch();
  fittings.add(new THREE.BoxGeometry(COLUMN.wide - 0.04, 0.16, 0.012), m.columnDark, 0, 0, -0.006);
  for (let k = 0; k < 4; k += 1) {
    fittings.add(new THREE.BoxGeometry(0.018, 0.03, 0.012), m.steel, -0.13 + k * 0.03, -0.045, -0.016);
    fittings.add(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 6), m.steel, -0.13 + k * 0.03, -0.035, -0.03, 0, -0.6);
  }
  for (const dx of [0.09, 0.13]) fittings.add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10).rotateX(Math.PI / 2), m.red, dx, -0.045, -0.014);
  fittings.done(face);
  sign(face, 0.09, 0.09, gauge, { x: 0.01, y: 0.025, z: -0.014, ry: Math.PI, ppm: 900 });
  const lamps = [-0.13, -0.1, -0.07].map((dx, k) => {
    const lamp = new THREE.Mesh(roundedBox(0.02, 0.014, 0.01, 0.005), lit([PAL.green, PAL.yellow, PAL.red][k]));
    lamp.position.set(dx, 0.045, -0.014);
    face.add(lamp);
    return lamp;
  });
  // the yoke: its hub out of the hood toward the chair, the bar across, and the grips up from it
  const [hy, hz] = COLUMN.hub;
  kit.add(new THREE.CylinderGeometry(0.035, 0.04, 0.1, 12).rotateX(Math.PI / 2), m.columnDark, 0, hy, hz + 0.05);
  kit.add(new THREE.BoxGeometry(0.42, 0.045, 0.05), m.yoke, 0, hy, hz - 0.01);
  for (const s of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(0.05, 0.08, 0.05), m.yoke, s * 0.21, hy + 0.02, hz - 0.01);
    kit.add(new THREE.CylinderGeometry(0.028, 0.03, 0.15, 10), m.grip, s * 0.21, hy + 0.13, hz - 0.01);
    kit.add(new THREE.SphereGeometry(0.03, 10, 6, 0, TAU, 0, Math.PI / 2), m.grip, s * 0.21, hy + 0.205, hz - 0.01);
  }
  kit.done(group);

  // course home, on the column's starboard side (-x), its plate facing out to that side
  const home = new THREE.Group();
  home.name = 'pe-home';
  home.position.set(-COLUMN.wide / 2 - 0.03, 0.62, -0.02);
  home.rotation.y = -Math.PI / 2;
  group.add(home);
  const { wide, high, corner, rim } = PLATE;
  const plate = sign(home, wide, high, homePlate, { z: 0.002, ppm: 700 });
  plate.geometry.dispose();
  plate.geometry = roundCard(wide, high, corner);
  const roll = 0.003;
  const raised = rounded(rectangle(wide - roll * 2, high - roll * 2), corner - roll);
  raised.holes.push(rounded(rectangle(wide - (rim - roll) * 2, high - (rim - roll) * 2), corner - rim + roll, new THREE.Path()));
  const frame = new THREE.ExtrudeGeometry(raised, { depth: 0.002, bevelEnabled: true, bevelSize: roll, bevelThickness: roll, bevelSegments: 1, curveSegments: 3 });
  home.add(new THREE.Mesh(smoothed(frame, 0.9), m.rim));
  const button = new THREE.Mesh(pushButton(0.025, 0.02), basic(HOME_DIM, { fog: false }));
  button.position.set(0, 0.012, BUTTON);
  home.add(button);
  const guard = new THREE.Group();
  guard.position.set(0, 0.052, 0.03);
  home.add(guard);
  const cover = new THREE.ExtrudeGeometry(rounded(rectangle(0.07, 0.07), 0.014), { depth: 0.02, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 4 });
  const lid = new THREE.Mesh(cover.translate(0, 0, -0.01), basic('#E0B030', { opacity: 0.55, fog: false }));
  lid.position.set(0, -0.04, 0);
  guard.add(lid);
  return { lamps, button, guard };
}

// The throttle stand (29), on the column's port side: a dark post under a panel sloping up toward
// the window; on the panel the two black paddles, each striped red down its faces, on one pivot (the
// part the owner pulls), the green dial with its needle, and red, blue and yellow buttons.
function throttle(zone, m) {
  const [x, z] = STAND.at;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  zone.add(group);
  const kit = batch();
  const { wide, deep, front, back } = STAND;
  // the post's outline seen from the side, drawn in by the roll of its edges less the 0.012 it stands
  // proud of its width and depth; its foot runs on under the deck, so the roll there is out of sight
  const { roll, proud } = STAND;
  const inset = roll - proud;
  const side = rounded([[-deep / 2 + inset, -inset], [deep / 2 - inset, -inset], [deep / 2 - inset, back - inset], [-deep / 2 + inset, front - inset]], 0.02);
  const body = new THREE.ExtrudeGeometry(side, { depth: wide - inset * 2, bevelEnabled: true, bevelSize: roll, bevelThickness: roll, bevelSegments: 3, curveSegments: 3 });
  body.translate(0, 0, inset - wide / 2).rotateY(-Math.PI / 2);
  kit.add(smoothed(body, 0.9), m.columnDark);
  kit.done(group);
  const top = new THREE.Group();
  top.position.set(0, (front + back) / 2 + 0.013, 0);
  top.rotation.x = -Math.atan2(back - front, deep);
  group.add(top);
  const parts = batch();
  parts.add(new THREE.BoxGeometry(wide + 0.01, 0.012, deep + 0.01), m.panel, 0, -0.006, 0);
  parts.add(new THREE.BoxGeometry(0.16, 0.02, 0.08), m.columnDark, 0, 0.01, -0.06);
  for (const [dx, dz, tone] of [[-0.09, 0.07, '#E03A30'], [-0.04, 0.07, '#3E7FE0'], [0.01, 0.07, '#F2C53A'], [-0.09, 0.12, '#F2C53A'], [-0.04, 0.12, '#E03A30']]) {
    parts.add(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 10), lit(tone), dx, 0.007, dz);
  }
  parts.done(top);
  sign(top, 0.1, 0.1, dial, { x: 0.075, y: 0.002, z: 0.1, rx: -Math.PI / 2, ppm: 900 });
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.003, 0.036).translate(0, 0, 0.018), basic('#10140F', { fog: false }));
  needle.position.set(0.075, 0.006, 0.1);
  top.add(needle);
  // the paddles, on their pivot across the slot
  const pivot = new THREE.Group();
  pivot.name = 'pe-throttle';
  pivot.position.set(0, 0.02, -0.06);
  pivot.rotation.x = THROTTLE.rest;
  top.add(pivot);
  const paddles = batch();
  for (const dx of [-0.035, 0.035]) {
    paddles.add(cushion(0.05, 0.2, 0.03, 0.02, 0.008), m.paddle, dx, 0.1, 0);
    paddles.add(new THREE.BoxGeometry(0.014, 0.15, 0.004), m.stripe, dx, 0.1, -0.016);
    paddles.add(new THREE.BoxGeometry(0.014, 0.15, 0.004), m.stripe, dx, 0.1, 0.016);
  }
  paddles.add(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8).rotateZ(Math.PI / 2), m.steel, 0, 0, 0);
  paddles.done(pivot);
  const lamps = [-0.1, -0.075].map((dx, k) => {
    const lamp = new THREE.Mesh(roundedBox(0.016, 0.01, 0.016, 0.005), lit([PAL.green, PAL.red][k]));
    lamp.position.set(dx, 0.005, -0.14);
    top.add(lamp);
    return lamp;
  });
  return { throttle: pivot, needle, lamps };
}

///////////////
// build
///////////////

export function build({ zones }) {
  const zone = zones.bridge;
  const m = {
    shell: cel(TONE.shell),
    shellDark: cel(TONE.shellDark),
    cushion: cel(TONE.cushion),
    seam: cel(TONE.seam, { floor: 0.4 }),
    pedestal: cel(TONE.pedestal, { floor: 0.35 }),
    column: cel(TONE.column),
    columnDark: cel(TONE.columnDark, { floor: 0.35 }),
    yoke: cel(TONE.yoke),
    grip: cel(TONE.grip),
    rim: cel(PAL.hazard),
    red: lit('#E03A30'),
    steel: cel('#9AA2A6'),
    panel: cel(TONE.panel),
    paddle: cel(TONE.paddle, { floor: 0.45 }),
    stripe: cel(TONE.stripe, { floor: 0.5 }),
  };
  const pane = glass(zone);
  const seat = chair(zone, m);
  const helm = column(zone, m);
  const lever = throttle(zone, m);
  const key = new THREE.PointLight(KEY.color, KEY.power, KEY.reach, 1.2);
  key.position.set(...KEY.at);
  zone.add(key);
  return {
    pane,
    seat,
    throttle: lever.throttle,
    needle: lever.needle,
    button: helm.button,
    guard: helm.guard,
    lamps: [...helm.lamps, ...lever.lamps],
    key,
    lever: { angle: THROTTLE.rest, pushed: 0, at: null },
    homing: false,
    last: null,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'bridge-helm',
    part: 'pe-captain-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit at the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'bridge-throttle',
    part: 'pe-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: fire the dark matter engine',
    seconds: 0.5,
    // The push only gives: the rest of its throw comes as the ship lifts and burns (idle).
    move: (p, own) => {
      if (!own?.throttle) return;
      own.lever.pushed = THROTTLE.give * (1 - (1 - p) ** 2);
      own.throttle.rotation.x = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * Math.max(own.lever.pushed, own.lever.level ?? 0);
    },
  },
  {
    id: 'bridge-home',
    part: 'pe-home',
    kind: 'button',
    act: 'home',
    label: 'Course: home to Planet Express',
    seconds: 0.9,
    // The guard lifts, the button goes in and comes out, and the guard drops back over it.
    move: (p, own) => {
      if (!own?.guard) return;
      own.guard.rotation.x = GUARD.open * (between(p, 0, 0.3) - between(p, 0.75, 1));
      own.button.position.z = BUTTON - 0.01 * (between(p, 0.35, 0.45) - between(p, 0.55, 0.7));
      if (p >= 1) own.homing = true;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// How far through its throw the throttle stands for what the ship is doing: up with the lift, full
// through the burn, easing back once it is out, and home at rest.
function throttleFor(drive) {
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  if (phase === 'lift') return THROTTLE.give + (1 - THROTTLE.give) * 0.5 * flight;
  if (phase === 'jump') return 1;
  if (phase === 'drop' || phase === 'land') return 0.5 * flight;
  return 0;
}

export function idle(t, own, drive = {}) {
  if (!own?.throttle) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  // The paddles follow the flight, a little behind it, and the push's give fades once flying; the
  // dial's needle reads where they stand.
  const want = throttleFor(drive);
  own.lever.level = (own.lever.level ?? 0) + (want - (own.lever.level ?? 0)) * Math.min(1, dt * 3);
  if ((drive.phase ?? 'docked') !== 'docked') own.lever.pushed = Math.max(0, own.lever.pushed - dt * 0.5);
  const thrown = Math.max(own.lever.pushed, own.lever.level);
  own.throttle.rotation.x = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * thrown;
  own.needle.rotation.y = Math.PI * (0.7 - 1.4 * thrown);
  // The lamps step in a fixed pattern; the course-home button glows, pulsing, while the ship is
  // set for home, from the press until it is back on its berth.
  own.lamps.forEach((lamp, k) => {
    lamp.visible = Math.floor(t * 1.5 + k * 1.7) % 3 !== 0;
  });
  if (drive.phase === 'docked' && drive.outside !== 'orbit') own.homing = false;
  const glowing = own.homing ? 0.65 + 0.35 * Math.sin(t * Math.PI * 2 * 0.8) : 0;
  own.button.material.color.copy(HOME_OFF).lerp(HOME_LIT, glowing);
}
