// The bridge (20 to 25, 27 to 29): modelled in Blender over its stills (blender/bridge.py, bridge.glb)
// and put into the ship here. The round room under its ring of blue lights, the captain's chair behind
// the hooded helm, Fry's seat ahead of it at the radar and the other at the screen with its two levers,
// the two monitors hung overhead, the ship's eye by the arched door and the great window all across.
//
// What this file adds to the model is what is live: every session on the left monitor over the chair,
// the course on the right one and the ship's state on the starboard screen; the radar's sweep; the
// caution lamp on the helm's hood, lit while a session waits on the owner; and the arched door. What
// the ship is flown by, and the window's glass, are helm.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, the seats' and the screens' controls, and idle.
import { THREE, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { FACE, hash } from './kit.js';
import { roomModel, read, hitBox } from './model.js';
import { door, slide } from './doors.js';
import { OWN, PLACES, CREW } from './plan.js';
import { SECONDS as BURN, shine } from './darkmatter.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.bridge;

const BYTES = await read(new URL('./bridge.glb', import.meta.url));
const TAU = Math.PI * 2;
const PHASE = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'DARK MATTER DRIVE', drop: 'ARRIVING', land: 'LANDING', orbit: 'IN ORBIT' };
const STATE_HUE = { blocked: '#FF5A4A', done: '#6DFFA8', unknown: '#FFD24A', working: '#6CC6FF', idle: '#A8C8BC' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const GLOW = '#D8F0EF';

// The live faces, each on a screen of the model's, a hair in front of it: the screen's node, the face's
// name, how much of the screen's own edge it leaves, and pixels a metre. All face aft.
const SCREENS = {
  sessions: { name: 'pe-display', node: 'screen_over_port', edge: 0.022, ppm: 1500 },
  nav: { name: 'pe-nav', node: 'screen_over_stbd', edge: 0.022, ppm: 1200 },
  status: { name: 'pe-status', node: 'screen_right', edge: 0.036, ppm: 1000 },
};
// The lever the helm has at its right hand and what else of the fixed model moves (helm.js).
const LOOSE = { helm_lever: { box: [[-0.53, -0.34], [0.15, 0.7], [3.64, 3.86]], of: ['lip', 'ruby'] } };
const FLICKER = ['lampGreen', 'lampEye'];
const CAUTION = [0.05, 1.13, 3.7];

///////////////
// Live faces
///////////////

function crt(pen, w, h) {
  const glass = pen.createLinearGradient(0, 0, w * 0.16, h);
  glass.addColorStop(0, '#517A8D');
  glass.addColorStop(0.33, '#34556E');
  glass.addColorStop(1, '#234157');
  pen.fillStyle = glass;
  pen.fillRect(0, 0, w, h);
}

function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The sessions: every session of the spaces berthed, its state lamp, its name and its state.
function drawSessions(pen, w, h, view) {
  crt(pen, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(124,224,176,0.16)';
  pen.fillRect(0, 0, w, 56 * u);
  text(pen, 'SESSIONS', 18 * u, 40 * u, { font: `700 ${Math.round(32 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(3 * u)}px` });
  const phase = PHASE[view.phase] ?? 'DOCKED';
  text(pen, phase, w - 18 * u, 40 * u, { font: fitFont(pen, phase, w * 0.46, Math.round(24 * u), FACE, 600, 2), color: '#FFC9A8', align: 'right', track: `${Math.round(2 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.58, { font: fitFont(pen, words, w * 0.9, Math.round(44 * u), FACE, 700, 1), color: GLOW, align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: GLOW, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 70 * u) / most;
    shown.forEach((entry, i) => {
      const y = 66 * u + slot * (i + 0.66);
      const hue = STATE_HUE[entry.status] ?? STATE_HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(28 * u, y - 9 * u, 9 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(24 * u)}px ${FACE}`;
      const room = w - 70 * u - pen.measureText(word).width - 32 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      pen.font = fitFont(pen, name, room, Math.round(30 * u), FACE, 700, 0);
      pen.textAlign = 'left';
      pen.textBaseline = 'alphabetic';
      pen.fillStyle = GLOW;
      pen.fillText(name, 48 * u, y, room);
      text(pen, word, w - 18 * u, y, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, 66 * u + slot * (most - 0.34), { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The course plot: Earth on the left, the destination on the right, and the course between them.
// Docked, the ship sits on Earth at the company's dock; on the way out the course is drawn and the
// ship runs along it with the burn; in orbit it goes round the destination; with the course set
// for home the course runs back the other way.
function drawNav(pen, w, h, view) {
  crt(pen, w, h);
  pen.strokeStyle = 'rgba(124,224,176,0.2)';
  pen.lineWidth = Math.max(1, h / 300);
  for (let x = 0; x <= w; x += w / 10) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y <= h; y += h / 7) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const earth = [w * 0.2, h * 0.64];
  const there = [w * 0.8, h * 0.44];
  const r = h * 0.11;
  pen.fillStyle = '#3D7FB5';
  pen.beginPath();
  pen.arc(...earth, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#6DCB8E';
  pen.beginPath();
  pen.arc(earth[0] - r * 0.3, earth[1] - r * 0.2, r * 0.45, 0, TAU);
  pen.fill();
  pen.fillStyle = '#D98A4E';
  pen.beginPath();
  pen.arc(...there, r * 0.85, 0, TAU);
  pen.fill();
  text(pen, 'EARTH', earth[0], earth[1] + r + h * 0.1, { font: `700 ${Math.round(h * 0.08)}px ${FACE}`, color: GLOW, align: 'center', track: '2px' });
  const bow = (k) => {
    const [a, b] = view.home ? [there, earth] : [earth, there];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * h * 0.2];
  };
  const plotted = view.phase !== 'docked' || view.home;
  if (plotted) {
    pen.strokeStyle = view.home ? '#FFD24A' : '#FF8A5C';
    pen.lineWidth = h * 0.025;
    pen.setLineDash([h * 0.05, h * 0.04]);
    pen.beginPath();
    for (let k = 0; k <= 24; k += 1) pen.lineTo(...bow(k / 24));
    pen.stroke();
    pen.setLineDash([]);
  }
  let ship = view.home ? there : earth;
  if (view.phase === 'orbit') {
    const a = view.t * 0.8;
    ship = [there[0] + Math.cos(a) * r * 1.6, there[1] + Math.sin(a) * r * 1.6];
    pen.strokeStyle = 'rgba(230,255,244,0.5)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(...there, r * 1.6, 0, TAU);
    pen.stroke();
  } else if (plotted && view.phase !== 'docked') {
    ship = bow(view.along);
  }
  pen.fillStyle = '#FF4B3E';
  pen.beginPath();
  pen.arc(...ship, h * 0.045, 0, TAU);
  pen.fill();
  const head = view.home ? 'COURSE: HOME' : view.phase === 'docked' ? 'DOCKED: NEW NEW YORK' : 'COURSE: DELIVERY';
  text(pen, 'NAV', w * 0.05, h * 0.15, { font: `800 ${Math.round(h * 0.1)}px ${FACE}`, color: '#FFC9A8', track: '2px' });
  text(pen, head, w * 0.95, h * 0.15, { font: fitFont(pen, head, w * 0.7, Math.round(h * 0.09), FACE, 700, 2), color: GLOW, align: 'right', track: '2px' });
  scan(pen, w, h);
}

// The starboard station's readout: what the ship is doing, and its dark matter, hull and cargo.
function drawStatus(pen, w, h, view) {
  crt(pen, w, h);
  pen.fillStyle = 'rgba(108,198,255,0.14)';
  pen.fillRect(0, 0, w, h * 0.25);
  const word = PHASE[view.phase] ?? 'DOCKED';
  text(pen, word, w / 2, h * 0.17, { font: fitFont(pen, word, w * 0.9, Math.round(h * 0.13), FACE, 800, 2), color: GLOW, align: 'center', track: '2px' });
  const rows = [['DARK MATTER', 0.78, '#C9B8FF'], ['HULL', 0.64, '#6DFFA8'], ['CARGO', 0.4, '#FFD24A']];
  rows.forEach(([name, level, color], k) => {
    const y = h * (0.36 + k * 0.21);
    text(pen, name, w * 0.06, y + h * 0.08, { font: fitFont(pen, name, w * 0.36, Math.round(h * 0.1), FACE, 700, 1), color: GLOW });
    pen.fillStyle = '#1E3540';
    pen.fillRect(w * 0.45, y, w * 0.49, h * 0.1);
    pen.fillStyle = color;
    pen.fillRect(w * 0.45, y, w * 0.49 * level, h * 0.1);
  });
  scan(pen, w, h);
}

// A live face on one of the model's screens, redrawn when what it shows changes (repaint).
function display(root, nodes, { name, node, edge, ppm }) {
  const box = new THREE.Box3();
  for (const { geometry } of nodes[node].children) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
  }
  const [w, h] = [box.max.x - box.min.x - edge, box.max.y - box.min.y - edge];
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const material = basic('#FFFFFF', { fog: false });
  material.map = texture;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), material);
  mesh.name = name;
  mesh.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.min.z - 0.004);
  root.add(mesh);
  return { mesh, texture, shown: '' };
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// The radar's sweep: a pale wedge turning over its face, a hair in front of it.
function sweeper(root, node) {
  const face = node.children[0].geometry;
  face.computeBoundingBox();
  const middle = face.boundingBox.getCenter(new THREE.Vector3());
  const toward = new THREE.Vector3(CREW[0].middle[0], middle.y, CREW[0].middle[1]).sub(middle).normalize();
  const plate = new THREE.Group();
  plate.position.copy(middle).addScaledVector(toward, 0.03);
  plate.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), toward);
  root.add(plate);
  const wedge = new THREE.Mesh(new THREE.CircleGeometry(0.17, 12, 0, 0.7), basic('#FFE9A0', { opacity: 0.4, fog: false, side: THREE.DoubleSide }));
  wedge.name = 'pe-radar-sweep';
  plate.add(wedge);
  return wedge;
}

///////////////
// Building
///////////////

export function build({ zones, parts }) {
  const model = roomModel(zones.bridge, BYTES, { place: PLACES.bridge, name: 'bridge', apart: FLICKER, loose: LOOSE });
  const { root, nodes } = model;
  const faces = Object.fromEntries(Object.entries(SCREENS).map(([key, screen]) => [key, display(root, nodes, screen)]));
  for (const { side, middle: [x, z] } of CREW) hitBox(root, `pe-seat-${side}`, [0.8, 1.2, 0.8], [x, 0.66, z]);
  const caution = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 10, 0, TAU, 0, Math.PI / 2), basic('#88483F', { fog: false }));
  caution.name = 'pe-caution';
  caution.position.set(...CAUTION);
  root.add(caution);
  return {
    model,
    ...faces,
    sweep: sweeper(root, nodes.screen_radar),
    lamps: FLICKER.map((name) => ({ material: model.lamps[name], rest: model.lamps[name].color.clone() })),
    caution,
    // The hall's slate leaf runs inboard into the end wall; the bridge's two blue halves part before it.
    door: door('bridge', [
      { node: nodes.door_stbd, run: [-0.61, 0] },
      { node: nodes.door_port, run: [0.61, 0] },
      { node: parts.corridor.model.nodes.door_fore, run: [-1.31, 0] },
    ]),
    sky: new THREE.Color(),
    last: null,
    jumpAt: null,
    settled: 'docked',
    homeward: false,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  ...CREW.map(({ id, side, eye, look, stand }) => ({
    id, part: `pe-seat-${side}`, kind: 'seat', act: 'sit', label: side === 'port' ? "Fry's seat: sit at the radar" : 'Crew seat: sit at the levers', seat: { eye, look, stand },
  })),
  { id: 'bridge-display', part: 'pe-display', kind: 'screen', act: 'sessions', label: 'Monitor: every session', seconds: 0.4 },
  {
    id: 'bridge-caution',
    part: 'pe-caution',
    kind: 'button',
    act: 'sessions',
    label: 'Caution: lit while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.caution) own.caution.position.y = CAUTION[1] - 0.012 * Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}, inner = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const alarm = !!drive.cloister;
  slide([own.door], drive.feet, dt);

  // Which way the ship is going: home once it lifts from orbit, out once it lifts from the dock.
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  own.homeward = flying && own.settled === 'orbit';
  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / (own.homeward ? BURN.home : BURN.out));

  // The radar sweeps; the ceiling's green lamps and the ship's eye breathe, quicker in flight.
  own.sweep.rotation.z = -t * (flying ? 4 : 1.6);
  own.lamps.forEach(({ material, rest }, k) => material.color.copy(rest).multiplyScalar(0.93 + 0.07 * Math.sin(t * (flying ? 5 : 1.6) + k * 2 + hash(k))));

  // The caution lamp, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF2A1A' : alarm ? '#9D4A39' : '#5E2A24');

  // The room, washed by the burn's light through its window, and by the alarm.
  const sky = phase === 'jump' ? shine(p, !own.homeward) : { amount: 0, color: '#FFFFFF' };
  own.sky.set(sky.color).multiplyScalar(1.4 * sky.amount);
  own.model.paint.color.setRGB(1 + own.sky.r + (flash ? 0.16 : 0), 1 + own.sky.g, 1 + own.sky.b);

  // The screens, painted again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const home = own.homeward || !!inner?.helm?.homing;
  const view = { phase, sessions, empty: !!drive.empty, t, home, along: 0 };
  repaint(own.sessions, JSON.stringify([phase, view.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, view);
  if (phase === 'lift') view.along = 0.06 * flight;
  else if (phase === 'jump') view.along = 0.06 + 0.88 * p;
  else if (phase === 'drop' || phase === 'land') view.along = 0.94 + 0.06 * (1 - flight);
  repaint(own.nav, [phase, home, Math.round(view.along * 60), phase === 'orbit' ? Math.floor(t * 4) : ''].join('|'), drawNav, view);
  repaint(own.status, phase, drawStatus, view);
}
