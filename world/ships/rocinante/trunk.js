// The ship's trunk, as a modelled deck opens onto it where its own model has no ladder: a recess
// behind the deck's entry with the ladder on its back wall, through a hatch in its floor and one in
// its ceiling, lit from its corners; and the lift's two leaves, which slide shut across its mouth.
// The same recess without a ladder is what lies behind a door that is looked through and not walked
// through, and a bulkhead closes the end of a deck its model leaves open.
import { THREE, basic, std } from '../../../storyboard/rig.js';
import { bin, cube, mesh, pipe, quad, rod, hitBox } from './kit.js';

let made = null;
const paints = () => (made ??= {
  wall: std('#27313A', { rough: 0.72, metal: 0.05 }),
  frame: std('#4A5865', { rough: 0.55, metal: 0.2 }),
  dark: std('#0A0E12', { rough: 0.8 }),
  steel: std('#93A4AC', { rough: 0.38, metal: 0.55 }),
  strip: basic('#CDEBFA', { fog: false }),
  red: std('#5E1A22', { rough: 0.5, metal: 0.1 }),
});

// Everything in `bins` as meshes in `parent`, each in its paint.
function paintIn(parent, bins, name) {
  for (const [key, into] of Object.entries(bins)) if (into.position.length) mesh(parent, into, paints()[key], name && `${name}-${key}`);
}

// The recess's walls, deck and ceiling into `bins`: `side` either side, `high`, back to `back`.
function recess(bins, side, high, back) {
  const deep = -back;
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
}

// Two raised panels in their red lines, one over the other, `w` wide on a face at `z` about `x`.
function panels(plates, x, w, high, z) {
  for (const [y, tall] of [[high * 0.29, high * 0.42], [high * 0.74, high * 0.36]]) {
    cube(plates.red, w * 0.76, tall, 0.012, x, y, z + 0.004);
    cube(plates.wall, w * 0.72, tall - 0.03, 0.02, x, y, z + 0.006);
  }
}

function stood(parent, at, turn) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  parent.add(root);
  return root;
}
const heaps = () => Object.fromEntries(Object.keys(paints()).map((name) => [name, bin()]));

// What is seen through a door the feet do not go through: the recess alone, a panelled wall at its back.
export function alcove(parent, { at, turn = 0, half, high, deep = 0.9 }) {
  const bins = heaps();
  recess(bins, half + 0.04, high, -deep);
  panels(bins, 0, half * 1.7, high, -deep + 0.004);
  paintIn(stood(parent, at, turn), bins);
}

// A tube through `sections`, each { z, half, high } across and up from its floor's middle, clad between
// a rib at each and lit along both sides; its floor runs from `floor[0]` to `floor[1]`, `tread` either side.
export function tunnel(parent, sections, { floor, tread }) {
  const bins = heaps();
  const CUT = 0.32;                                 // how far its upper corners are cut off
  const outline = ({ z, half, high }) => [[-half, 0, z], [-half, high - CUT, z], [-half + CUT, high, z], [half - CUT, high, z], [half, high - CUT, z], [half, 0, z]];
  const inward = [[1, 0, 0], [0.7, -0.7, 0], [0, -1, 0], [-0.7, -0.7, 0], [-1, 0, 0]];
  sections.forEach((section, i) => {
    const near = outline(section);
    pipe(bins.frame, near, 0.055, 8);
    if (!i) return;
    const far = outline(sections[i - 1]);
    inward.forEach((way, k) => quad(bins.wall, [near[k], near[k + 1], far[k + 1], far[k]], way));
    for (const k of [0, 5]) {
      const lift = ([x, , z], from) => [x * 0.97, 0.12, z + (from - z) * 0.14];
      rod(bins.strip, lift(near[k], far[k][2]), lift(far[k], near[k][2]), 0.018, 6);
      const rail = ([x, , z]) => [x * 0.95, 1.05, z];
      rod(bins.red, rail(near[k]), rail(far[k]), 0.022, 8);
    }
  });
  quad(bins.dark, [[-tread, -0.004, floor[0]], [tread, -0.004, floor[0]], [tread, -0.004, floor[1]], [-tread, -0.004, floor[1]]], [0, 1, 0]);
  paintIn(parent, bins, 'roci-tunnel');
}

// A bulkhead across the end of a deck, `half` either side of `at` and `high`: two shut leaves in
// their frame between plain plates, a lit strip either side.
export function bulkhead(parent, { at, turn = 0, half, high }) {
  const bins = heaps();
  quad(bins.wall, [[-half, 0, 0], [half, 0, 0], [half, high, 0], [-half, high, 0]], [0, 0, 1]);
  for (const s of [-1, 1]) {
    cube(bins.frame, 0.58, 2.08, 0.05, s * 0.3, 1.05, 0.03);
    panels(bins, s * 0.3, 0.56, 2.1, 0.056);
    cube(bins.frame, 0.11, 2.26, 0.1, s * 0.66, 1.13, 0.05);
    cube(bins.strip, 0.035, 1.1, 0.02, s * 0.95, 1.15, 0.012);
  }
  cube(bins.frame, 1.43, 0.11, 0.1, 0, 2.2, 0.05);
  paintIn(stood(parent, at, turn), bins);
}

// The trunk behind an opening `half` either side of `at` [x, y, z] and `high` to its head, whose
// back is `deep` off, facing `turn` (0 toward +z), in `zone`, named for `deck`; its floor runs on
// `apron` out of the opening, to where the deck's own begins. Gives the lift's
// leaves, as spine.js slides them.
export function trunk(zone, deck, { at, turn = 0, half, high, deep = 1.15, apron = 0 }) {
  const root = stood(zone, at, turn);
  const bins = heaps();
  const [side, back] = [half + 0.12, -deep];
  recess(bins, side, high, back);
  quad(bins.dark, [[-side, 0, 0], [side, 0, 0], [side, 0, apron], [-side, 0, apron]], [0, 1, 0]);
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
  paintIn(root, bins, 'roci-trunk');

  // The lift's leaves, kept either side of the mouth behind the deck's own wall.
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    leaf.position.set(s * (side + half / 2 + 0.02), 0, -0.03);
    const plates = { frame: bin(), wall: bin(), red: bin() };
    cube(plates.frame, half, high, 0.04, 0, high / 2, 0);
    panels(plates, 0, half, high, 0.02);
    paintIn(leaf, plates);
    Object.assign(leaf.userData, { rest: leaf.position.x, side: -s, travel: side + 0.02 });
    root.add(leaf);
    return leaf;
  });
  hitBox(root, `roci-ladder-up-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.72, face + 0.04);
  hitBox(root, `roci-ladder-down-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.26, face + 0.04);
  return leaves;
}
