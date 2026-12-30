// The helm: what the ship is flown from, on the bridge (21 to 23, 27, 29). The chair, the hooded
// column with its yoke and the lever at its right hand are the bridge's model's (bridge.js); this file
// is what answers to a hand there: the captain's chair to sit in; the lever, which fires the dark
// matter engine, and with it the two paddles of the throttle on the starboard console; and the
// course-home button under its flip guard, on the helm's panel. It also hangs the window's glass, a
// live window (userData.outside).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the bridge's area is bridge.js's
//   build({ parts })       builds onto the bridge's model and returns what idle moves
//   controls               the captain's chair (the helm), the throttle (depart), course home
//   idle(t, own, drive)    the lever's follow-through and the home button
import { THREE, basic, sign, text } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { PAL, FACE } from './kit.js';
import { hitBox, windowPane, turnAbout } from './model.js';
import { HELM } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

// The lever turns about its boot, leaning back toward the captain at rest and thrown forward to the
// stop; the paddles about their slots. Each { node, pivot, turn: [at rest, thrown] } in the bridge's model.
const LEVERS = [
  { node: 'helm_lever', pivot: [-0.42, 0.2, 3.76], turn: [-0.3, 0] },
  { node: 'throttle', pivot: [-2.108, 0.79, 4.456], turn: [-0.18, 0.52] },
  { node: 'throttle_right', pivot: [-2.236, 0.79, 4.456], turn: [-0.18, 0.52] },
];
const GIVE = 0.35;                                       // how much of its throw a push gives it
const HOME = { at: [0.09, 1.038, 3.594], lean: 0.245 };       // the course-home plate, on the panel under the hood's lip
const PLATE = [0.13, 0.1];
const BUTTON = 0.012;                                    // the button's rise off its plate
const GUARD = -1.9;                                      // the flip guard's turn, open
const HOME_LIT = new THREE.Color('#FF5A3E');             // the button glowing while the ship is set for home
const HOME_OFF = new THREE.Color('#5A1A14');
// The window's glass: a bow of radius 3.52 about this point, its two ends run straight aft, head to foot.
const GLASS = { r: 3.52, z: 3.75, aft: 1.9, y: [0.8, 2.3] };

// The plate round the course-home button: its name, stencilled.
function homePlate(pen, w, h) {
  pen.fillStyle = '#1B1A2B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.hazard;
  pen.lineWidth = h * 0.06;
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  text(pen, 'HOME', w * 0.5, h * 0.88, { font: `800 ${Math.round(h * 0.2)}px ${FACE}`, color: '#FFE2B8', align: 'center', track: '2px' });
}

function glass(root) {
  const { r, z, aft, y } = GLASS;
  const bow = Array.from({ length: 49 }, (_, k) => { const a = Math.PI / 2 - (Math.PI * k) / 48; return [r * Math.sin(a), z + r * Math.cos(a)]; });
  const line = [[r, aft], ...bow, [-r, aft]];
  return windowPane(root, 'pe-window', y.map((high) => line.map(([x, at]) => [x, high, at])));
}

function homeButton(root) {
  const home = new THREE.Group();
  home.name = 'pe-home';
  home.position.set(...HOME.at);
  home.rotation.set(HOME.lean, Math.PI, 0, 'YXZ');
  root.add(home);
  sign(home, ...PLATE, homePlate, { z: 0.002, ppm: 900, fog: false });
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.02, 24).rotateX(Math.PI / 2), basic('#5A1A14', { fog: false }));
  button.position.set(0, 0.012, BUTTON);
  home.add(button);
  const guard = new THREE.Group();
  guard.position.set(0, 0.046, 0.026);
  home.add(guard);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.062, 0.012).translate(0, -0.034, 0), basic('#E0B030', { opacity: 0.55, fog: false }));
  guard.add(lid);
  return { home, button, guard };
}

export function build({ parts }) {
  const { root, nodes } = parts.bridge.model;
  const pane = glass(root);
  hitBox(root, 'pe-captain-chair', [0.72, 1.3, 0.9], [0.12, 0.8, 2.98]);
  hitBox(root, 'pe-throttle', [0.19, 0.44, 0.24], [-0.42, 0.5, 3.68]);
  const made = {
    pane,
    ...homeButton(root),
    levers: LEVERS.map((lever) => ({ ...lever, node: nodes[lever.node] })),
    lever: { level: 0, pushed: 0 },
    homing: false,
    last: null,
  };
  pull(made);
  return made;
}

// Put the levers where the throw has them.
function pull(own) {
  const thrown = Math.max(own.lever.pushed, own.lever.level);
  for (const { node, pivot, turn: [rest, far] } of own.levers) turnAbout(node, pivot, 'x', rest + (far - rest) * thrown);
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
      if (!own?.levers) return;
      own.lever.pushed = GIVE * (1 - (1 - p) ** 2);
      pull(own);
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
      own.guard.rotation.x = GUARD * (between(p, 0, 0.3) - between(p, 0.75, 1));
      own.button.position.z = BUTTON - 0.01 * (between(p, 0.35, 0.45) - between(p, 0.55, 0.7));
      if (p >= 1) own.homing = true;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// How far through its throw the lever stands for what the ship is doing: up with the lift, full
// through the burn, easing back once it is out, and home at rest.
function throttleFor({ phase = 'docked', flight = 0 }) {
  if (phase === 'lift') return GIVE + (1 - GIVE) * 0.5 * flight;
  if (phase === 'jump') return 1;
  if (phase === 'drop' || phase === 'land') return 0.5 * flight;
  return 0;
}

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  // The lever follows the flight, a little behind it, and the push's give fades once flying.
  own.lever.level += (throttleFor(drive) - own.lever.level) * Math.min(1, dt * 3);
  if ((drive.phase ?? 'docked') !== 'docked') own.lever.pushed = Math.max(0, own.lever.pushed - dt * 0.5);
  pull(own);
  // The course-home button glows, pulsing, while the ship is set for home, from the press until it is
  // back on its berth.
  if (drive.phase === 'docked' && drive.outside !== 'orbit') own.homing = false;
  own.button.material.color.copy(HOME_OFF).lerp(HOME_LIT, own.homing ? 0.65 + 0.35 * Math.sin(t * Math.PI * 2 * 0.8) : 0);
}
