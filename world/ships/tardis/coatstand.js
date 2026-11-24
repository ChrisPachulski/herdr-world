// The coat stand inside the doors, against the wall right of them (frame 34): a bare bentwood
// stand in dark, near black brown wood, its pole on four curled legs with a ring round them, a
// turned finial at the top and under it six hooks bent out and down and curled up at their tips.
// Nothing hangs on it.
import { THREE, std } from '../../../storyboard/rig.js';
import { TAU, heap } from './kit.js';
import { LANDING, COAT } from './plan.js';

const TALL = 1.9;                                   // the top of the finial above the landing
const HOOKS = { count: 6, y: 1.66, reach: 0.25, turn: 0.3 };  // the hooks: how many, where they leave the pole, how far out, the first one's bearing

///////////////
// Shapes
///////////////

// A bentwood member: a round tube along a smooth curve through `points`, thinning from r0 to r1.
function bent(points, r0, r1, segs, sides) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(curve, segs, 1, sides, false);
  const position = geometry.attributes.position;
  const centre = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    curve.getPointAt(i / segs, centre);
    const r = r0 + (r1 - r0) * (i / segs);
    for (let j = 0; j <= sides; j += 1) {
      const k = i * (sides + 1) + j;
      point.fromBufferAttribute(position, k).sub(centre).multiplyScalar(r).add(centre);
      position.setXYZ(k, point.x, point.y, point.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

// One leg: out from the pole, down in an S to the floor, and a small curl at its foot.
function legPoints(a) {
  const at = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  return [at(0.03, 0.62), at(0.07, 0.5), at(0.15, 0.34), at(0.24, 0.16), at(0.3, 0.05), at(0.35, 0.025), at(0.39, 0.05), at(0.385, 0.09), at(0.36, 0.085)];
}

// One hook: out from the pole and down, round the bottom of its bend, up, and curled outward at
// its tip (frame 34).
function hookPoints(a, y, reach) {
  const at = (r, h) => [r * Math.sin(a), y + h, r * Math.cos(a)];
  return [at(0.02, 0.1), at(0.07, 0.07), at(reach * 0.45, -0.04), at(reach * 0.75, -0.1), at(reach * 0.95, -0.05), at(reach, 0.04), at(reach * 0.93, 0.11), at(reach * 0.99, 0.15), at(reach * 1.08, 0.14), at(reach * 1.12, 0.09)];
}

///////////////
// The stand
///////////////

export function build({ zones }) {
  const stand = new THREE.Group();
  stand.name = 'tardis-coatstand';
  stand.position.set(COAT[0], LANDING, COAT[1]);
  zones.console.add(stand);
  const wood = std('#4E301A', { rough: 0.4, metal: 0.05, flat: false, emissive: '#3A2212', ei: 0.35 });  // dark bentwood with a warm glow of its own, so it stands out of the dark wall (34)
  const pile = heap(stand);
  // The pole, a collar near the top and the turned finial: a ball and a short spire.
  pile.put(wood, new THREE.CylinderGeometry(0.026, 0.034, TALL - 0.14, 10, 1, true), [0, (TALL - 0.14) / 2, 0]);
  pile.put(wood, new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), [0, HOOKS.y + 0.12, 0]);
  pile.put(wood, new THREE.SphereGeometry(0.055, 10, 7), [0, TALL - 0.09, 0], [0, 0, 0], [1, 1.2, 1]);
  pile.put(wood, new THREE.ConeGeometry(0.022, 0.06, 8), [0, TALL - 0.03, 0]);
  // Four curled legs, and the ring that holds them, bent from one length of wood.
  for (let i = 0; i < 4; i += 1) pile.put(wood, bent(legPoints((i / 4) * TAU + Math.PI / 4), 0.03, 0.018, 12, 5), [0, 0, 0]);
  pile.put(wood, new THREE.TorusGeometry(0.17, 0.016, 5, 20).rotateX(Math.PI / 2), [0, 0.3, 0]);
  // The six hooks, all at one height, evenly round the pole.
  for (let i = 0; i < HOOKS.count; i += 1) pile.put(wood, bent(hookPoints(HOOKS.turn + (i * TAU) / HOOKS.count, HOOKS.y, HOOKS.reach), 0.024, 0.013, 12, 5), [0, 0, 0]);
  pile.done();
  return {};
}
