// The ship's trunk, as a modelled deck opens onto it where its own model has no ladder: a recess
// behind the deck's entry with the ladder on its back wall, through a hatch in its floor and one in
// its ceiling, lit from its corners; and the lift's two leaves, which slide shut across its mouth.
import { THREE, basic, std } from '../../../storyboard/rig.js';
import { bin, cube, mesh, quad, rod, hitBox } from './kit.js';

let made = null;
const paints = () => (made ??= {
  wall: std('#27313A', { rough: 0.72, metal: 0.05 }),
  frame: std('#4A5865', { rough: 0.55, metal: 0.2 }),
  dark: std('#0A0E12', { rough: 0.8 }),
  steel: std('#93A4AC', { rough: 0.38, metal: 0.55 }),
  strip: basic('#CDEBFA', { fog: false }),
  red: std('#5E1A22', { rough: 0.5, metal: 0.1 }),
});

// The trunk behind an opening `half` either side of `at` [x, y, z] and `high` to its head, whose
// back is `deep` off, facing `turn` (0 toward +z), in `zone`, named for `deck`. Gives the lift's
// leaves, as spine.js slides them.
export function trunk(zone, deck, { at, turn = 0, half, high, deep = 1.15 }) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  zone.add(root);
  const bins = Object.fromEntries(Object.keys(paints()).map((name) => [name, bin()]));
  const [side, back] = [half + 0.12, -deep];
  quad(bins.wall, [[-side, 0, back], [side, 0, back], [side, high, back], [-side, high, back]], [0, 0, 1]);
  for (const s of [-1, 1]) {
    quad(bins.wall, [[s * side, 0, back], [s * side, 0, 0], [s * side, high, 0], [s * side, high, back]], [-s, 0, 0]);
    // A raised panel on the wall in its red line, and a lit strip up the corner.
    cube(bins.red, 0.012, high * 0.62, deep * 0.62, s * (side - 0.006), high * 0.5, back * 0.48);
    cube(bins.frame, 0.026, high * 0.6, deep * 0.58, s * (side - 0.013), high * 0.5, back * 0.48);
    cube(bins.strip, 0.03, high * 0.72, 0.03, s * (side - 0.05), high * 0.5, back + 0.05);
    cube(bins.frame, 0.07, high, 0.07, s * (side - 0.035), high / 2, back + 0.02);
  }
  quad(bins.dark, [[-side, 0, 0], [side, 0, 0], [side, 0, back], [-side, 0, back]], [0, 1, 0]);
  quad(bins.dark, [[-side, high, 0], [side, high, 0], [side, high, back], [-side, high, back]], [0, -1, 0]);
  // The hatches round the ladder, and the ladder through them.
  const [w, z0, z1] = [0.36, back + 0.04, back + 0.72];
  for (const y of [0.012, high - 0.012]) {
    for (const s of [-1, 1]) cube(bins.frame, 0.05, 0.024, z1 - z0, s * w, y, (z0 + z1) / 2);
    cube(bins.frame, w * 2 + 0.05, 0.024, 0.05, 0, y, z1);
  }
  const face = back + 0.17;
  for (const s of [-1, 1]) {
    rod(bins.steel, [s * 0.24, 0, face], [s * 0.24, high, face], 0.021, 8);
    for (const y of [0.35, high - 0.35]) cube(bins.steel, 0.03, 0.03, 0.16, s * 0.24, y, back + 0.08);
  }
  for (let y = 0.24; y < high - 0.05; y += 0.27) rod(bins.steel, [-0.24, y, face], [0.24, y, face], 0.014, 6);
  for (const [name, into] of Object.entries(bins)) mesh(root, into, paints()[name], `roci-trunk-${name}`);

  // The lift's leaves, kept either side of the mouth behind the deck's own wall.
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    leaf.position.set(s * (side + half / 2 + 0.02), 0, -0.03);
    const plates = { frame: bin(), wall: bin(), red: bin() };
    cube(plates.frame, half, high, 0.04, 0, high / 2, 0);
    for (const [y, tall] of [[high * 0.29, high * 0.42], [high * 0.74, high * 0.36]]) {
      cube(plates.red, half * 0.76, tall, 0.012, 0, y, 0.024);
      cube(plates.wall, half * 0.72, tall - 0.03, 0.02, 0, y, 0.026);
    }
    for (const [name, into] of Object.entries(plates)) mesh(leaf, into, paints()[name]);
    Object.assign(leaf.userData, { rest: leaf.position.x, side: -s, travel: side + 0.02 });
    root.add(leaf);
    return leaf;
  });
  hitBox(root, `roci-ladder-up-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.72, face + 0.04);
  hitBox(root, `roci-ladder-down-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.26, face + 0.04);
  return leaves;
}
