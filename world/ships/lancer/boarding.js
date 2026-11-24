// The Lancer's way in, built on the hull: the ladder's well and its door in the port flank under the
// sill, the four-section telescoping ladder in its yellow, and the canopy on its starboard hinge with
// the fixed windscreen ahead of it. doors(ajar) plays it: the door swings open on its aft edge, the
// ladder slides out of its well, rises, swings its step plate over and settles its hooks on the port
// sill, then telescopes down to the deck; the canopy swings up and over to starboard on its gas
// strut. Shutting runs it all back, last out first in. At rest (ajar 0) everything is home: the
// ladder stowed in its well behind the shut door and the canopy down.
//
// The ladder's rungs stand where the plan's treads are (plan.js, LADDER and ladderY), each in the
// middle of its tread, so the feet climb what the eye sees. The canopy's glass and frame are built
// from kit.js, as the room's are, so the two line up. Coordinates are the hull's: +z the nose, +x
// port.
import { THREE, std, box } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { SILL, HINGE, OPEN, WELL, LADDER, TIMING, halfAt, glassHalf } from './plan.js';
import { PAL, mats, batch, bar, rebar, patchShape, glassShape, canopyRows, screenRows, canopyFrame, screenFrame, stencil, lettering } from './kit.js';

// The ladder deployed: its lean from upright, the rails' length from the step plate to the deck,
// and where the rails meet the plate. Each section's length, how far each runs out of the one above
// at full reach, and each section's half-width (each nests inside the one above).
export const PHI = Math.atan((LADDER.foot - LADDER.head) / SILL);   // 25.9 degrees
const LENGTH = SILL / Math.cos(PHI);                                // 3.11
const TOP = [LADDER.head - LADDER.tread / 2, SILL];                 // [0.835, 2.80]
const SECTION = 0.95;
const DROP = (LENGTH - SECTION) / (LADDER.sections - 1);            // 0.72: each overlaps the next by 0.23
const HALF = [0.25, 0.24, 0.23, 0.22];
// The ladder stowed upright in its well, its rails' top at STOW; slid out of the well to x OUT;
// lifted LIFT over the sill while the plate swings over it.
const STOW = [0.64, 2.595];
const OUT = 1.04;
const LIFT = 0.14;
// The step plate: how far it runs inboard of the rails' top to its hooks, and outboard past them.
const PLATE = { in: TOP[0] - LADDER.hooks + 0.04, out: LADDER.head - TOP[0], half: 0.25, thick: 0.03 };
const HOLDS = 0.85;                                                  // the handholds' height over the plate
// The door's hinge on its aft edge, on the skin at mid-height, and the canopy strut's fixed end on
// the starboard sill aft, and its end on the canopy (in the canopy's own coordinates).
const DOOR_MID = (WELL.y0 + WELL.y1) / 2;
const DOOR_HINGE = [halfAt(WELL.z0, DOOR_MID) + 0.006, DOOR_MID, WELL.z0 - 0.012];
const STRUT_FOOT = [-0.48, 2.66, 1.32];
const STRUT_HEAD = [0.16, 0.36, 1.50];

// Where each rung is: [section, distance down that section's rails], for treads 1 to risers - 1.
// A rung k sits at height k * rise, under the middle of its tread.
const RUNGS = Array.from({ length: LADDER.risers - 1 }, (_, i) => {
  const k = i + 1;
  const d = (SILL - k * LADDER.rise) / Math.cos(PHI);
  const s = Math.min(LADDER.sections - 1, Math.floor(d / DROP));
  return [s, d - s * DROP];
});

///////////////
// Building
///////////////

// The ladder: a pivot at the rails' top, four sections under it that slide down its rails, and the
// step plate with its hooks and handholds on a hinge of its own at the top.
function ladder(g) {
  const M = mats();
  const pivot = hinge(g, STOW[0], STOW[1], LADDER.mid);
  const sections = [];
  for (let s = 0; s < LADDER.sections; s += 1) {
    const part = new THREE.Group();
    pivot.add(part);
    const b = batch();
    const half = HALF[s];
    for (const side of [-1, 1]) {
      b.bar([0, 0, side * half], [0, -SECTION, side * half], 0.032, 0.032, M.ladder);
      // The sleeve at the section's foot that the next one runs in, and the collar at its head.
      b.bar([0, -SECTION + 0.02, side * half], [0, -SECTION + 0.09, side * half], 0.05, 0.05, M.ladder);
    }
    // Each rung is a flat tread, level whatever the ladder's lean, its top at the height the plan's
    // floor has there (ladderY) and as deep as its tread, so the feet stand on what the eye sees.
    for (const [at, d] of RUNGS) {
      if (at !== s) continue;
      const [ux, uy] = [Math.sin(PHI) * 0.012, Math.cos(PHI) * 0.012];
      b.add(new THREE.BoxGeometry(LADDER.tread, 0.024, half * 2), M.ladder, -ux, -d - uy, 0, 0, 0, -PHI);
    }
    if (s === 0) {
      // The red pads that rest the ladder against the skin, inboard of the rails near the top.
      for (const side of [-1, 1]) b.bar([-0.035, -0.18, side * half], [-0.035, -0.36, side * half], 0.04, 0.06, M.pad);
    }
    if (s === LADDER.sections - 1) {
      for (const side of [-1, 1]) b.bar([0, -SECTION + 0.005, side * half], [0, -SECTION - 0.005, side * half], 0.09, 0.07, M.rubber);   // the feet
    }
    b.done(part, false);
    sections.push(part);
  }
  // The step plate, folded down along the rails while stowed, out flat over the sill once up: its
  // tread, the hooks that grip the sill rail, and the handholds that run up from its outboard end.
  const step = new THREE.Group();
  pivot.add(step);
  const b = batch();
  b.bar([-PLATE.in, -PLATE.thick / 2, 0], [PLATE.out, -PLATE.thick / 2, 0], PLATE.half * 2, PLATE.thick, M.ladder);
  b.bar([-PLATE.in + 0.03, 0.002, 0], [PLATE.out - 0.02, 0.002, 0], PLATE.half * 1.7, 0.004, M.rubber);
  for (const z of [-0.17, 0.17]) {
    b.bar([-PLATE.in, -0.01, z], [-PLATE.in - 0.02, -0.01, z], 0.04, 0.03, M.ladder);
    b.bar([-PLATE.in - 0.02, -0.01, z], [-PLATE.in - 0.02, -0.09, z], 0.03, 0.04, M.ladder);
    b.bar([-PLATE.in - 0.02, -0.09, z], [-PLATE.in + 0.01, -0.09, z], 0.03, 0.04, M.rubber);
  }
  b.done(step, false);
  const holds = new THREE.Group();
  holds.position.x = PLATE.out - 0.03;
  step.add(holds);
  const h = batch();
  for (const side of [-1, 1]) {
    h.tube([0, 0, side * PLATE.half], [0, HOLDS, side * PLATE.half], 0.016, M.ladder, 6);
    h.tube([0, HOLDS, side * PLATE.half], [-0.2, HOLDS + 0.02, side * PLATE.half], 0.016, M.ladder, 6);
    h.bar([-0.02, HOLDS - 0.25, side * PLATE.half], [-0.02, HOLDS - 0.05, side * PLATE.half], 0.04, 0.04, M.rubber);
  }
  h.done(holds, false);
  return { pivot, sections, step, holds };
}

// The well in the port flank and the door over it, hung on its aft edge.
function well(g) {
  const M = mats();
  const depth = WELL.deep;
  const skin = halfAt((WELL.z0 + WELL.z1) / 2, DOOR_MID);
  // The recess: a box seen from inside, its outer face open, a little proud of the skin so its rim
  // closes on the cut-out; two guide rails the ladder rides on, down its back wall.
  box(g, depth + 0.04, WELL.y1 - WELL.y0, WELL.z1 - WELL.z0, M.well, skin - depth / 2 + 0.02, DOOR_MID, (WELL.z0 + WELL.z1) / 2, false);
  const b = batch();
  for (const z of [LADDER.mid - 0.12, LADDER.mid + 0.12]) b.bar([skin - depth + 0.03, WELL.y0 + 0.05, z], [skin - depth + 0.03, WELL.y1 - 0.05, z], 0.02, 0.03, M.metal);
  b.done(g, false);
  // The door: a shell on the skin, its inner frame, the latch on its forward edge, the stay that
  // holds it open, the red stripe and its stencil.
  const door = hinge(g, ...DOOR_HINGE);
  const shell = new THREE.Mesh(patchShape(1, WELL.z0 - 0.01, WELL.z1 + 0.01, WELL.y0 - 0.01, WELL.y1 + 0.01, 0.006, [3, 4]), std(PAL.hull, { rough: 0.62, metal: 0.05, flat: false, side: THREE.DoubleSide }));
  shell.position.set(-DOOR_HINGE[0], -DOOR_HINGE[1], -DOOR_HINGE[2]);
  door.add(shell);
  const f = batch();
  const at = (y, z) => [halfAt(z, y) - DOOR_HINGE[0] - 0.012, y - DOOR_HINGE[1], z - DOOR_HINGE[2]];
  const corners = [[WELL.y0 + 0.04, WELL.z0 + 0.03], [WELL.y1 - 0.04, WELL.z0 + 0.03], [WELL.y1 - 0.04, WELL.z1 - 0.03], [WELL.y0 + 0.04, WELL.z1 - 0.03]];
  for (let i = 0; i < 4; i += 1) f.bar(at(...corners[i]), at(...corners[(i + 1) % 4]), 0.025, 0.04, M.dark, 0.04);
  f.bar(at(DOOR_MID, WELL.z1 - 0.05), at(DOOR_MID, WELL.z1 - 0.12), 0.03, 0.06, M.metal);
  f.bar(at(DOOR_MID + 0.2, WELL.z0 + 0.06), at(DOOR_MID + 0.2, WELL.z0 + 0.34), 0.018, 0.018, M.metal);
  f.done(door, false);
  const stripe = stencil(door, 0.5, 0.09, (pen, w, h) => {
    pen.fillStyle = PAL.accent;
    pen.fillRect(0, 0, w, h);
    lettering(['LADDER'], PAL.white)(pen, w, h);
  }, { x: halfAt((WELL.z0 + WELL.z1) / 2, WELL.y1 - 0.14) + 0.012 - DOOR_HINGE[0], y: WELL.y1 - 0.14 - DOOR_HINGE[1], z: (WELL.z0 + WELL.z1) / 2 - DOOR_HINGE[2], ry: Math.PI / 2, transparent: false });
  stripe.material.side = THREE.DoubleSide;
  return door;
}

// The canopy on its starboard hinge: the glass, its frame, the orange seal along its base, the
// lock hooks on its port rail; the hinge knuckles on the sill; the gas strut that holds it up.
function canopy(g) {
  const M = mats();
  const mount = hinge(g, HINGE[0], HINGE[1], HINGE[2]);
  const rows = canopyRows(0);
  const glass = new THREE.Mesh(glassShape(canopyRows(2), HINGE, 10), M.glass);
  glass.renderOrder = 2;
  mount.add(glass);
  const b = batch();
  canopyFrame(b, M.frame);
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < rows.length; i += 1) {
      const [a, c] = [rows[i], rows[i + 1]];
      b.bar([side * (a.half - 0.035) - HINGE[0], SILL - 0.005 - HINGE[1], a.z], [side * (c.half - 0.035) - HINGE[0], SILL - 0.005 - HINGE[1], c.z], 0.02, 0.018, M.seal, 0.02);
    }
  }
  for (const z of [1.55, 2.40, 3.10]) {
    const x = glassHalf(z) - HINGE[0] - 0.04;
    b.bar([x, -0.01, z - 0.03], [x, -0.07, z - 0.03], 0.02, 0.05, M.metal);
    b.bar([x, -0.07, z - 0.03], [x - 0.04, -0.07, z - 0.03], 0.02, 0.05, M.metal);
  }
  b.done(mount, false);
  const k = batch();
  for (const z of [1.45, 2.35, 3.20]) k.tube([HINGE[0], HINGE[1] + 0.01, z - 0.07], [HINGE[0], HINGE[1] + 0.01, z + 0.07], 0.022, M.metal, 8);
  k.done(g, false);
  const strut = bar(g, STRUT_FOOT, [STRUT_FOOT[0], STRUT_FOOT[1] + 0.3, STRUT_FOOT[2]], 0.03, 0.03, M.metal);
  strut.visible = false;
  return { mount, glass, strut };
}

// The fixed windscreen: its glass and frame; the canopy's front arch closes on its arch.
function windscreen(g) {
  const M = mats();
  const glass = new THREE.Mesh(glassShape(screenRows(2), [0, 0, 0], 10), M.glass);
  glass.renderOrder = 2;
  g.add(glass);
  const b = batch();
  screenFrame(b, M.frame);
  b.done(g, false);
  return glass;
}

// Everything the way in puts on the hull. Returns what doors() moves.
export function outside(g, m) {
  const door = well(g);
  const { pivot, sections, step, holds } = ladder(g);
  const { mount, glass, strut } = canopy(g);
  const screen = windscreen(g);
  const parts = { door, ladder: pivot, sections, step, holds, canopy: mount, glass, screen, strut };
  doors(0, parts);
  return parts;
}

///////////////
// Moving
///////////////

const HEAD = new THREE.Vector3();
// The way in at `ajar` (0 shut, 1 open): the door; the ladder slides out of its well, lifts clear
// over the sill, opens its step plate out flat while it is still outboard of the skin, swings in
// and leans to its rake with the plate kept level, and settles the hooks down over the sill rail;
// the handholds run up and the sections telescope to the deck; the canopy and its strut.
export function doors(ajar, parts) {
  if (!parts?.ladder) return;
  const [r0, r1] = TIMING.rise;
  const span = r1 - r0;
  const out = between(ajar, ...TIMING.out);
  const lift = between(ajar, r0, r0 + 0.45 * span);
  const unfold = between(ajar, r0 + 0.3 * span, r0 + 0.6 * span);
  const swing = between(ajar, r0 + 0.5 * span, r0 + 0.85 * span);
  const settle = between(ajar, r0 + 0.8 * span, r1);
  const up = between(ajar, r0 + 0.85 * span, r1);
  const reach = between(ajar, ...TIMING.reach);
  parts.door.rotation.y = WELL.open * between(ajar, ...TIMING.door);
  parts.ladder.position.x = STOW[0] + (OUT - STOW[0]) * out + (TOP[0] - OUT) * swing;
  parts.ladder.position.y = STOW[1] + (TOP[1] + LIFT - STOW[1]) * lift - LIFT * settle;
  parts.ladder.rotation.z = PHI * swing;
  parts.step.rotation.z = (Math.PI / 2) * (1 - unfold) - PHI * swing;
  parts.holds.scale.y = 0.06 + 0.94 * up;
  parts.holds.visible = up > 0.001;
  parts.sections.forEach((section, i) => {
    section.position.y = -i * DROP * reach;
  });
  const turn = OPEN * between(ajar, ...TIMING.canopy);
  parts.canopy.rotation.z = turn;
  // The strut runs from the sill to the canopy's inner face, and is out of sight once it is down.
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  HEAD.set(STRUT_HEAD[0] * c - STRUT_HEAD[1] * s + HINGE[0], STRUT_HEAD[0] * s + STRUT_HEAD[1] * c + HINGE[1], STRUT_HEAD[2]);
  parts.strut.visible = turn > 0.08;
  if (parts.strut.visible) rebar(parts.strut, STRUT_FOOT, HEAD.toArray());
}

// Where the ladder's feet are now, in the hull's coordinates (for the tests and the walk).
export function ladderFoot(parts) {
  const foot = parts.sections[parts.sections.length - 1];
  foot.updateWorldMatrix(true, false);
  return new THREE.Vector3(0, -SECTION, 0).applyMatrix4(foot.matrixWorld);
}
