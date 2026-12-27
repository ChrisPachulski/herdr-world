// A bare bentwood stand just inside the doors. The crown hoop braces four double-ended
// scrolls. Each touches the post at the back of its lower bend.
import { THREE } from '../../../storyboard/rig.js';
import { TAU } from './kit.js';
import { look, shade, yard, sector, ball } from './ironwork.js';
import { plain } from './worn.js';
import { LANDING, COAT } from './plan.js';

const WOOD = look('#795E48', 0, 0.63);
const RUBBED = shade(WOOD, 1.45);
const HOOP = 1.603;

const out = (a, r, y) => [r * Math.sin(a), r * Math.cos(a), y];
// One leg: out from the pole, down in an S to the floor, and a small curl at its foot.
const leg = (a) => [[0.03, 0.62], [0.07, 0.5], [0.15, 0.34], [0.24, 0.16], [0.3, 0.05], [0.35, 0.025], [0.39, 0.05], [0.385, 0.09], [0.36, 0.085]].map(([r, y]) => out(a, r, y));
// From the lower peg, back to the post, over the hoop and round into a little crook.
const hook = (a) => [
  [0.157, -0.154], [0.118, -0.177], [0.071, -0.171], [0.034, -0.134],
  [0.024, -0.083], [0.046, -0.04], [0.091, -0.015], [0.148, 0],
  [0.232, 0.012], [0.278, 0.034], [0.296, 0.071], [0.289, 0.103],
  [0.265, 0.118], [0.241, 0.112], [0.229, 0.091],
].map(([r, h]) => out(a, r, HOOP + h));

// The post narrows above the legs. Two small beads under the acorn pick up the light.
const post = [
  [0.03, 0.42], [0.036, 0.46], [0.034, 0.6], [0.043, 0.63], [0.043, 0.65, RUBBED],
  [0.028, 0.68], [0.02, 1.1], [0.018, 1.462], [0.021, 1.477], [0.021, 1.548],
  [0.018, 1.562], [0.018, 1.744], [0.022, 1.754], [0.023, 1.764, RUBBED],
  [0.017, 1.771], [0.014, 1.78], [0.021, 1.787], [0.022, 1.793, RUBBED],
  [0.019, 1.797], [0.026, 1.804], [0.029, 1.816, RUBBED], [0.028, 1.822],
  [0.022, 1.826], [0.021, 1.837], [0.016, 1.847], [0.008, 1.854], [0, 1.855],
].map(([r, h, wood = WOOD]) => [r, h, wood, 1.1]);

export function build({ zones }) {
  const stand = new THREE.Group();
  stand.name = 'tardis-coatstand';
  stand.position.set(COAT[0], LANDING, COAT[1]);
  zones.console.add(stand);
  const wood = yard(stand, 'tardis-coatstand', { keep: true });
  const [sides, segs] = plain ? [6, 12] : [8, 18];
  wood.metal(sector(0), (c) => {
    c.turned(0, 0, post, plain ? 12 : 24);
    // Four curled legs, and the ring that holds them, bent from one length of wood.
    for (let i = 0; i < 4; i += 1) c.pipe(leg((i / 4) * TAU + Math.PI / 4), (u) => 0.028 - 0.011 * u, shade(WOOD, 0.9 + 0.08 * i), sides, segs, { open: 1.2 });
    c.pipe(Array.from({ length: 25 }, (_, i) => out((i / 24) * TAU, 0.17, 0.3)), 0.014, WOOD, sides, plain ? 20 : 36, { open: 1.2 });
    c.pipe(Array.from({ length: 25 }, (_, i) => out((i / 24) * TAU, 0.148, HOOP + 0.016)), 0.01, WOOD, sides, plain ? 24 : 48, { open: 1.4 });
    for (let i = 0; i < 4; i += 1) {
      const points = hook(i * TAU / 4 + 0.27);
      c.pipe(points, (u) => 0.011 - 0.0045 * u, WOOD, sides, plain ? 28 : 52, { open: 1.45 });
      ball(c, ...points[0], 0.0115, RUBBED, 10);
      ball(c, ...points.at(-1), 0.007, RUBBED, 10);
    }
  });
  wood.done();
  return {};
}
