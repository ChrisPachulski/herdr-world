// The Lancer's bays: the gear, its wells and doors, the intake ducts, the nozzle's inside and the
// spine's access panel are all the model's (hull.glb, built by blender/gear.py, body.py and
// powerplant.py). This file hands the three legs to hullglb.js legs(), so the sortie folds them,
// and swings the four gear doors and the open spine panel, each a node of the model modelled open
// as it stands on the berth, shut as the gear comes up.
//
// Frames 05, 11, 13, 14, 17, 37 and 38 of the reference board show these on real craft of the
// Lancer's kind. They make it believable; none is copied.
//
// What this file gives:
//   outside(g, m, made)             finds the model's legs and doors and returns what idle moves
//   idle(t, own, drive)             every frame aboard: the gear doors and the open spine panel
import { THREE } from '../../../storyboard/rig.js';
import { legs as fold } from '../hullglb.js';
import { GEAR } from './plan.js';
import { smooth } from './kit.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const DEG = Math.PI / 180;

const AWAY = ['lift', 'jump', 'vortex', 'drop', 'orbit'];
const FOLD = 3.2;                                  // seconds into the lift by which the sortie has folded the legs (wind 1.5 + lift 1.4)
const SWING = 1.6;                                 // seconds the doors take by the phase, when nothing folds the legs

// Each door node, the hinge line it turns about (measures.py DOOR_NOSE_HINGE, DOOR_MAIN_HINGE,
// mirrored for starboard; the spine panel's along z) and the angle that shuts it from open.
const DOORS = [
  ['door_nose_l', [[0.28, 1.307, 4.30], [0.28, 1.464, 5.70]], -98.5],
  ['door_nose_r', [[-0.28, 1.307, 4.30], [-0.28, 1.464, 5.70]], 98.5],
  ['door_main_l', [[0.70, 1.33, -4.30], [0.70, 1.31, -2.50]], 114.0],
  ['door_main_r', [[-0.70, 1.33, -4.30], [-0.70, 1.31, -2.50]], -114.0],
  ['hatch_spine', [[0, 0, 0], [0, 0, 1]], 71.6],
];

export function outside(g, m, made) {
  const legs = [];
  const doors = [];
  if (made) {
    const groups = fold(made, { gear_nose: GEAR.nose.into, gear_l: [1.05, 1.62, -3.40], gear_r: [-1.05, 1.62, -3.40] });
    legs.push(groups.gear_nose, groups.gear_l, groups.gear_r);
    for (const [name, [a, b], shut] of DOORS) {
      const swing = made.nodes[name];
      if (!swing) continue;
      swing.userData.axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      doors.push({ swing, shut: shut * DEG, open: 0 });
    }
  }
  // Nothing of the bays is drawn in code now; the group stays for what reads it.
  const bays = new THREE.Group();
  g.add(bays);
  return { doors, legs, bays };
}

// Every frame aboard: the gear doors and the open spine panel swing shut as the gear comes up and
// open as it comes down. While the sortie folds the legs (setGear scales them) the doors follow
// the nose leg; when nothing folds them in view, they follow the phase: shut once the lift has
// had time to fold the gear, open from the landing on.
export function idle(t, own, drive = {}) {
  if (!own?.doors || !own.legs.length) return;
  const dt = own.last === undefined ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const nose = own.legs[0];
  const folded = nose.visible ? clamp(1 - nose.scale.x) : 1;
  own.away = AWAY.includes(drive.phase) ? (own.away ?? 0) + dt : 0;
  const goal = own.away > FOLD ? 1 : 0;
  const was = own.shut ?? 0;
  own.shut = folded > 0.001 ? folded : clamp(was + clamp(goal - was, -dt / SWING, dt / SWING));
  const k = smooth(own.shut);
  for (const d of own.doors) d.swing.quaternion.setFromAxisAngle(d.swing.userData.axis, lerp(d.open, d.shut, k));
  own.bays.visible = k < 0.97;
}
