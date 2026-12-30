// The way in, from inside: the pair of slatted sliding doors in the hold's forward bulkhead, at the
// head of the nose stair. The leaves and the bulkhead are the hold's model's (hold.js); here are what
// works them: the lamp beside them (red shut, green open), the button, and the leaves' slide as the
// doors on the hull slide (doors).
//
// It also lights the doorway from outside while boarding (cockpit: the lamp over the doors in the
// shaft and the hold's light spilling out down the stair).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the hold's area is hold.js's
//   build({ zones })       builds into zones.hold and returns what idle moves
//   controls               the doors' button
//   idle(t, own, drive)    the lamp beside the doors
//   doors(ajar, own)       the leaves, as the doors open (planetexpress.js calls it)
//   cockpit(g, m, parts)   what it adds round the hull outside while boarding
import { THREE, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL } from './kit.js';
import { sketch, hitBox } from './model.js';
import { BOARDING, STAIR, PLACES, DOOR, LOW, SHAFT } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const TRAVEL = 0.87;                                // how far each leaf slides: its own width, and a hair
const PANEL = [1.42, 1.24, 0.04];                   // the button's plate on the bulkhead, in the hold's model: on the right facing the doors
const LAMP = [1.42, 1.86, 0.04];                    // and the lamp over it
const SHUT = new THREE.Color(PAL.red);
const OPEN = new THREE.Color(PAL.green);

export function build({ zones, parts }) {
  const { model } = parts.hold;
  const fixed = new THREE.Group();
  fixed.name = 'pe-stair-fittings';
  fixed.position.set(...PLACES.hold.at);
  fixed.rotation.y = PLACES.hold.turn;
  zones.hold.add(fixed);
  const kit = sketch();
  const [x, y, z] = PANEL;
  kit.box([x - 0.12, y - 0.17, 0], [x + 0.12, y + 0.17, z - 0.012], '#273032');
  kit.box([x - 0.105, y - 0.155, 0], [x + 0.105, y + 0.155, z], '#646565');
  kit.box([x - 0.08, y - 0.13, z], [x + 0.08, y - 0.09, z + 0.008], PAL.yellow);
  kit.box([LAMP[0] - 0.09, LAMP[1] - 0.09, 0], [LAMP[0] + 0.09, LAMP[1] + 0.09, LAMP[2] - 0.01], '#273032');
  kit.done(fixed, 'pe-stair-plate', model.paint);
  const push = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24).rotateX(Math.PI / 2), basic(PAL.green, { fog: false }));
  push.position.set(x, y + 0.04, z + 0.02);
  fixed.add(push);
  hitBox(fixed, 'pe-stair-button', [0.34, 0.44, 0.16], [x, y, z + 0.02]);
  const lamp = new THREE.Mesh(roundedBox(0.12, 0.12, 0.05, 0.02), basic(PAL.red, { fog: false }));
  lamp.position.set(...LAMP);
  fixed.add(lamp);
  const halo = glow(fixed, PAL.red, 0.4, LAMP[0], LAMP[1], LAMP[2] + 0.06, 0.6);
  return { door: [model.nodes.door_right, model.nodes.door_left], push, lamp, halo, ajar: null, until: -1 };
}

export const controls = [
  {
    id: 'stair-door',
    part: 'pe-stair-button',
    kind: 'button',
    act: 'doors',
    label: 'Doors: open or shut the nose stair',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.push) own.push.position.z = PANEL[2] + 0.02 - 0.02 * (between(p, 0, 0.4) - between(p, 0.6, 1));
    },
  },
];

// The lamp beside the doors: red while they are shut, green once open, pulsing while they move.
export function idle(t, own, drive = {}) {
  if (!own?.lamp) return;
  const ajar = drive.ajar ?? 0;
  if (own.ajar !== null && Math.abs(ajar - own.ajar) > 1e-5) own.until = t + 0.25;
  own.ajar = ajar;
  const beat = t < own.until ? 0.35 + 0.65 * Math.max(0, Math.sin(t * Math.PI * 2 * 2)) : 1;
  own.lamp.material.color.copy(SHUT).lerp(OPEN, between(ajar, 0.4, 0.6)).multiplyScalar(beat);
  own.halo.material.color.copy(own.lamp.material.color);
}

// The leaves from the hold, as the doors open (ajar 0 shut to 1 open), with the hull's (hull.js):
// fully apart before the feet may pass at 0.6. The first goes to starboard, the second to port; the
// hold's model stands turned about, so its own x runs the other way.
export function doors(ajar, own) {
  if (!own?.door) return;
  const k = between(ajar, ...BOARDING.slide);
  own.door.forEach((leaf, i) => { leaf.position.x = (i ? -1 : 1) * TRAVEL * k; });
}

///////////////
// Outside: the doorway lit from within
///////////////

// How far the hull's doors have slid apart, 0 shut to 1 open.
const opened = (parts) => {
  const leaf = parts?.door?.[0];
  if (!leaf) return 0;
  return Math.min(1, Math.max(0, (Math.abs(leaf.position.x) - DOOR.half / 2) / BOARDING.travel));
};

// The hold's warm light spilling out of the doorway and down the stair as the doors slide apart,
// a soft glow in the doorway, and the lamp on the shaft's ceiling over the doors, red while they
// are shut and green once open.
export function cockpit(g, m, parts = {}) {
  const pool = canvasTex(128, 128, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, 0, 0, w / 2, 0, h);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.4, 'rgba(255,255,255,0.3)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  });
  const spill = basic('#FFE6C0', { additive: true, fog: false });
  spill.map = pool;
  spill.opacity = 0;
  // A sheet laid along the stair's nosings, from the sill down four steps.
  const run = BOARDING.litSteps * STAIR.tread;
  const drop = BOARDING.litSteps * STAIR.rise;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2 * STAIR.half - 0.08, Math.hypot(run, drop)), spill);
  sheet.rotation.set(-Math.PI / 2 + Math.atan2(drop, run), 0, 0);
  sheet.position.set(0, LOW - drop / 2 + 0.012, DOOR.z + run / 2);
  g.add(sheet);
  const haze = glow(g, '#FFE6C0', 1.6, 0, LOW + 1.0, DOOR.z + 0.15, 0);
  const lamp = new THREE.Mesh(roundedBox(0.16, 0.03, 0.08, 0.012), basic(PAL.red, { fog: false }));
  lamp.position.set(0, SHAFT.top - 0.02, DOOR.z + 0.2);
  g.add(lamp);
  const halo = glow(g, PAL.red, 0.45, 0, SHAFT.top - 0.08, DOOR.z + 0.2, 0.6);
  const update = () => {
    const k = opened(parts);
    spill.opacity = 0.45 * k;
    haze.material.opacity = 0.3 * k;
    lamp.material.color.copy(SHUT).lerp(OPEN, k);
    halo.material.color.copy(lamp.material.color);
  };
  for (const piece of [sheet, haze, lamp, halo]) piece.onBeforeRender = update;
  update();
  return {};
}
