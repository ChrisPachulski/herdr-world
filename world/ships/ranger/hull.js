// The Ranger's hull, as it stands on its berth: a flat, faceted lifting body with the quilted
// white thermal blanket on top and the black heat tiles of a shuttle underneath, a row of small
// angular windows round the cabin at the nose, short wings aft with drooping tips, the engine
// block with two main bells and two smaller ones, the docking collar on its back by which the
// Endurance holds it, and four short struts tucked close under the belly.
//
// The side hatch is on the port side facet, behind the rear seats. Its sill is the chine and its
// top runs over the shoulder crease onto the roof, so the door is bent along the crease. Opened
// (doors), it cracks with a puff of vapour from its seal, swings out and forward on its fore
// hinge, and a short ladder swings down from the sill and telescopes to the deck. The hatch well
// between the skin and the doorway is built from outside by vestibule(). The landing jets under
// the belly lift it, then the main engines light (engines).
import { THREE, std, basic, box, cyl, glow, sign, text } from '../../../storyboard/rig.js';
import { slab, fin, nav, barrel } from '../../../storyboard/shipkit.js';
import { between, fade, hinge, leg } from '../stock.js';
import { PAL, FACE, skins, scaled, studio, padding, gather, compact, stencil, rings, loft, glazed, hatched, patch, strip, surf, onBand, bar, point, overU, tri, meshes, flatUv, sideUv, sec } from './kit.js';
import { GLASS, HATCH, WING_TOP, WING_LOW, WING, GEAR, JETS, BELLS, COLLAR, FLOOR, LADDER, TIMING, THRESHOLD } from './plan.js';

const RED = '#FF4B3E';
const GREEN = '#52FF8A';
const JET = '#CFE2FF';                              // the landing jets' blue-white
const FLAME = '#FFE0B4';                            // the main engines' hot white
const REST = 1e-4;                                  // the scale an unlit plume is shrunk to

///////////////
// The ladder
///////////////

// The ladder hangs on a hinge just under the sill. Stowed it lies inward under the hatch well;
// let down it stands from the hinge to its feet on the deck. Its treads are where the porch's
// floor has them: level, each LADDER.tread deep from the ladder's line inward.
const PIVOT = [LADDER.head, FLOOR - 0.1];                   // the hinge, x and y, at the middle of the ladder's band
const DOWN = Math.atan2(LADDER.foot - PIVOT[0], PIVOT[1]);  // the ladder's lean from upright, let down
const STOW = -Math.PI / 2 + 0.15;                           // stowed: lying inward, a little down
const EXT = 0.95;                                           // how far the lower half slides out along the ladder
const WIDE = LADDER.z1 - LADDER.z0;

// A point of the let-down ladder, given in the hull's x and y, in the hinge's own coordinates.
function local(x, y) {
  const [dx, dy] = [x - PIVOT[0], y - PIVOT[1]];
  return [dx * Math.cos(DOWN) + dy * Math.sin(DOWN), -dx * Math.sin(DOWN) + dy * Math.cos(DOWN)];
}

// A bar of the let-down ladder from (xa, ya) to (xb, yb) in the hull's x and y, at z off the
// ladder's middle; t thick across, deep in depth.
function rail(parent, xa, ya, xb, yb, z, t, deep, material) {
  const [a, b] = [local(xa, ya), local(xb, yb)];
  const mesh = box(parent, deep, Math.hypot(b[0] - a[0], b[1] - a[1]), t, material, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, false);
  mesh.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
  return mesh;
}

// A level tread whose top is at y, from the ladder's line at x inward.
function tread(parent, x, y, material) {
  const [cx, cy] = local(x - LADDER.tread / 2, y - 0.02);
  const mesh = box(parent, LADDER.tread, 0.04, WIDE - 0.08, material, cx, cy, 0, false);
  mesh.rotation.z = -DOWN;
  return mesh;
}

function ladder(g, steel, dark) {
  const pivot = hinge(g, PIVOT[0], PIVOT[1], (LADDER.z0 + LADDER.z1) / 2);
  pivot.rotation.z = STOW;
  const lineX = (y) => LADDER.head + ((FLOOR - y) / FLOOR) * (LADDER.foot - LADDER.head);
  // The upper half, on the hinge: two stringers from the sill down, and the top two treads.
  const upper = new THREE.Group();
  pivot.add(upper);
  for (const s of [-1, 1]) rail(upper, lineX(FLOOR) - 0.08, FLOOR - 0.04, lineX(0.92) - 0.08, 0.92, s * (WIDE / 2 - 0.02), 0.035, 0.1, steel);
  for (const k of [3, 4]) tread(upper, lineX(k * LADDER.rise), k * LADDER.rise, dark);
  // The lower half, which slides out along the upper: its stringers just inside the upper's, the
  // bottom two treads and the feet.
  const lower = new THREE.Group();
  pivot.add(lower);
  for (const s of [-1, 1]) {
    rail(lower, lineX(1.0) - 0.06, 1.0, lineX(0.04), 0.04, s * (WIDE / 2 - 0.06), 0.03, 0.08, steel);
    const [fx, fy] = local(lineX(0.02), 0.02);
    box(lower, 0.16, 0.04, 0.12, dark, fx, fy, s * (WIDE / 2 - 0.06), false).rotation.z = -DOWN;   // a foot
  }
  for (const k of [1, 2]) tread(lower, lineX(k * LADDER.rise), k * LADDER.rise, dark);
  compact(upper);
  compact(lower);
  lower.position.y = EXT;
  return { pivot, upper, lower };
}

///////////////
// The side hatch
///////////////

// The door's outline on the hull: the side facet from the chine to the shoulder, and the strip of
// the roof facet above it, as [band a, band b, [z, u] corners].
function hatchFacets() {
  const over = overU((HATCH.fore + HATCH.aft) / 2);
  return [
    [2, 1, [[HATCH.fore, 0], [HATCH.fore, 1], [HATCH.aft, 1], [HATCH.aft, 0]], sideUv],
    [1, 0, [[HATCH.fore, 0], [HATCH.fore, over], [HATCH.aft, over], [HATCH.aft, 0]], flatUv],
  ];
}

// The door: its white quilted skin a little proud of the hull, the rubber seal round its edges,
// a handle near its aft edge outside; inside, its padded liner in a frame of ribs, the latch dogs
// along its aft edge and sill, the inner handle and the placard, so the lining swings out with
// it. Built where it lies shut, inside a group whose origin is the hinge at the chine, so the
// group turns it about its fore edge.
function door(g, top, m, dark) {
  const at = new THREE.Vector3(...point(HATCH.fore, 2));
  const axis = new THREE.Vector3(...point(HATCH.fore, 1)).sub(at).normalize();
  const pivot = new THREE.Group();
  pivot.position.copy(at);
  g.add(pivot);
  const leaf = new THREE.Group();
  leaf.position.copy(at).negate();
  pivot.add(leaf);
  const facets = hatchFacets();
  for (const [a, b, corners, uv] of facets) {
    patch(leaf, a, b, corners, 0.02, top, { uv, shadow: true });
    patch(leaf, a, b, corners, -0.03, m.liner, { facing: -1, uv });
  }
  // The edges round it, between the skin and the inner face.
  const sets = new Map();
  const edge = (z0, u0, z1, u1, a, b) => {
    const p = [surf(z0, a, b, u0, 0.02).at, surf(z1, a, b, u1, 0.02).at, surf(z1, a, b, u1, -0.03).at, surf(z0, a, b, u0, -0.03).at].map((v) => v.toArray());
    tri(sets, 0, dark, p[0], p[1], p[2], [0, 1, 0], flatUv);
    tri(sets, 0, dark, p[0], p[2], p[3], [0, 1, 0], flatUv);
  };
  const over = facets[1][2][1][1];
  for (const z of [HATCH.fore, HATCH.aft]) {
    edge(z, 0, z, 1, 2, 1);
    edge(z, 0, z, over, 1, 0);
  }
  edge(HATCH.fore, 0, HATCH.aft, 0, 2, 1);
  edge(HATCH.fore, over, HATCH.aft, over, 1, 0);
  const edges = meshes(leaf, sets, false)[0];
  edges.material = dark.clone();
  edges.material.side = THREE.DoubleSide;
  // The handle, a recessed bar near the aft edge at waist height.
  const grip = onBand(leaf, HATCH.aft + 0.16, 2, 1, 0.52, 0.03);
  box(grip, 0.06, 0.2, 0.04, m.dark, 0, 0, 0, false);
  // Inside: the ribs round the liner and across it, the latch dogs, the inner handle and placard.
  const inner = (z, u, lift, a = 2, b = 1) => surf(z, a, b, u, -lift).at.toArray();
  const [fz, az] = [HATCH.fore - 0.05, HATCH.aft + 0.05];
  // The ribs stop short of the hinge: swung open, the hinge side faces the sill's fore end, and a
  // rib there would stand within the near plane of an eye on the sill.
  const hz = HATCH.fore - 0.15;
  for (const [p, q] of [[[az, 0.04], [az, 0.97]], [[hz, 0.04], [az, 0.04]], [[hz, 0.97], [az, 0.97]], [[hz, 0.5], [az, 0.5]]]) {
    bar(leaf, inner(p[0], p[1], 0.045), inner(q[0], q[1], 0.045), 0.04, m.rib);
  }
  for (const u of [0.18, 0.5, 0.82]) {
    bar(leaf, inner(az + 0.02, u, 0.05), inner(az - 0.05, u, 0.05), 0.05, m.latch);
  }
  for (const z of [fz - 0.25, az + 0.25]) bar(leaf, inner(z, 0.06, 0.05), inner(z, -0.02, 0.05), 0.05, m.latch);
  const handle = onBand(leaf, az + 0.2, 2, 1, 0.66, -0.03);
  box(handle, 0.035, 0.3, 0.03, m.latch, 0, 0, -0.075, false);
  for (const dy of [-0.13, 0.13]) box(handle, 0.03, 0.03, 0.06, m.latch, 0, dy, -0.045, false);
  const card = onBand(leaf, (fz + az) / 2 + 0.06, 2, 1, 0.28, -0.035);
  card.rotateY(Math.PI);
  sign(card, 0.48, 0.15, (pen, w, h) => {
    pen.fillStyle = '#E6E7E4';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#43474D';
    pen.lineWidth = 3;
    pen.strokeRect(2, 2, w - 4, h - 4);
    pen.fillStyle = '#C21F1A';
    pen.fillRect(4, 4, w - 8, h * 0.3);
    stencil(pen, 'SIDE HATCH', w / 2, h * 0.2, h * 0.22, '#FFFFFF', 'center', w * 0.86);
    stencil(pen, 'PULL HANDLE  -  PUSH OUT', w / 2, h * 0.64, h * 0.2, '#1E2125', 'center', w * 0.9);
  }, { ppm: 400 });
  compact(leaf);
  // Which way round the fore edge the door turns to swing out (+x) rather than in.
  const corner = new THREE.Vector3(...point(HATCH.aft, 1)).sub(at);
  const turned = corner.clone().applyAxisAngle(axis, 0.5);
  const way = turned.x > corner.x ? 1 : -1;
  return { pivot, axis, way };
}

// The plug: the hull's own skin over the opening, there while the door is shut so the hull is
// whole from every side; and the dark pressure seal round the opening, which stays.
function plugAndSeal(g, top, black) {
  const plug = new THREE.Group();
  g.add(plug);
  for (const [a, b, corners, uv] of hatchFacets()) patch(plug, a, b, corners, 0, top, { uv, shadow: true });
  compact(plug);
  const over = overU((HATCH.fore + HATCH.aft) / 2);
  const w = 0.04;
  const [f, af] = [HATCH.fore, HATCH.aft];
  patch(g, 2, 1, [[f + w, 0], [f + w, 1], [f, 1], [f, 0]], 0.006, black);
  patch(g, 2, 1, [[af, 0], [af, 1], [af - w, 1], [af - w, 0]], 0.006, black);
  patch(g, 1, 0, [[f + w, 0], [f + w, over + 0.03], [f, over + 0.03], [f, 0]], 0.006, black);
  patch(g, 1, 0, [[af, 0], [af, over + 0.03], [af - w, over + 0.03], [af - w, 0]], 0.006, black);
  patch(g, 1, 0, [[f + w, over], [f + w, over + 0.03], [af - w, over + 0.03], [af - w, over]], 0.006, black);
  // The seal's flash as the hatch cracks: an icy line round the door's edge, over the skin so it
  // shows on the white hull, unseen at rest.
  const flash = basic('#8FD6FF', { transparent: true, opacity: 0, fog: false });
  const rim = new THREE.Group();
  g.add(rim);
  const line = (a, b) => bar(rim, surf(a[0], a[1], a[2], a[3], 0.035).at.toArray(), surf(b[0], b[1], b[2], b[3], 0.035).at.toArray(), 0.05, flash);
  for (const z of [f, af]) {
    line([z, 2, 1, 0], [z, 2, 1, 1]);
    line([z, 1, 0, 0], [z, 1, 0, over]);
  }
  line([f, 1, 0, over], [af, 1, 0, over]);
  line([f, 2, 1, 0], [af, 2, 1, 0]);
  compact(rim);
  // And the puffs of vapour that jet from the aft seam and the top seam.
  const puffs = [[af, 2, 1, 0.35, 0], [af, 2, 1, 0.75, 0.5], [(f + af) / 2, 1, 0, over, 1], [f - 0.2, 1, 0, over, 0.8]].map(([z, a, b, u, k]) => {
    const { at, n } = surf(z, a, b, u, 0.05);
    const sprite = glow(g, '#B4BFCA', 0.4, at.x, at.y, at.z, 0);
    sprite.material.blending = THREE.NormalBlending;  // vapour, grey on the white hull and pale on the dark hangar
    sprite.visible = false;
    return { sprite, at, n, k };
  });
  return { plug, flash, puffs };
}

// The grey EVA handrails fore and aft of the hatch, and the small HATCH stencil by the handle
// with a red arrow pointing to it.
function railsAndStencil(g, steel) {
  for (const z of [HATCH.fore + 0.22, HATCH.aft - 0.22]) {
    const [a, b] = [surf(z, 2, 1, 0.22, 0.08).at.toArray(), surf(z, 2, 1, 0.78, 0.08).at.toArray()];
    bar(g, a, b, 0.035, steel);
    for (const u of [0.22, 0.78]) bar(g, surf(z, 2, 1, u, 0.0).at.toArray(), surf(z, 2, 1, u, 0.08).at.toArray(), 0.03, steel);
  }
  sign(onBand(g, HATCH.aft - 0.62, 2, 1, 0.5, 0.012), 0.46, 0.16, (pen, w, h) => {
    pen.fillStyle = '#C21F1A';
    pen.beginPath();
    pen.moveTo(w * 0.02, h * 0.5);
    pen.lineTo(w * 0.2, h * 0.12);
    pen.lineTo(w * 0.2, h * 0.34);
    pen.lineTo(w * 0.32, h * 0.34);
    pen.lineTo(w * 0.32, h * 0.66);
    pen.lineTo(w * 0.2, h * 0.66);
    pen.lineTo(w * 0.2, h * 0.88);
    pen.closePath();
    pen.fill();
    stencil(pen, 'HATCH', w * 0.66, h * 0.52, h * 0.6, '#4A4E54', 'center', w * 0.6);
  }, { transparent: true, ppm: 300 });
}

///////////////
// Markings
///////////////

function flag(reversed) {
  return (pen, w, h) => {
    for (let i = 0; i < 13; i += 1) {
      pen.fillStyle = i % 2 ? '#F4F4F4' : '#B22234';
      pen.fillRect(0, (i * h) / 13, w, h / 13 + 1);
    }
    const [cw, ch] = [w * 0.4, (h * 7) / 13];
    const cx = reversed ? w - cw : 0;
    pen.fillStyle = '#3C3B6E';
    pen.fillRect(cx, 0, cw, ch);
    pen.fillStyle = '#FFFFFF';
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        pen.beginPath();
        pen.arc(cx + (cw * (c + 0.5)) / 6, (ch * (r + 0.5)) / 5, h * 0.014, 0, Math.PI * 2);
        pen.fill();
      }
    }
  };
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const { top, belly } = skins(m);
  const black = std(PAL.black, { rough: 0.95 });
  const hole = basic('#06070A');
  const nozzle = std('#4B4F55', { rough: 0.45, metal: 0.6 });
  const steel = std('#9DA3AA', { rough: 0.4, metal: 0.5 });
  const dark = std('#3A3E44', { rough: 0.8 });
  const sheen = studio();
  const visor = std('#07090C', { rough: 0.12, metal: 0.6 });
  visor.envMap = sheen;
  const mullion = std('#24282D', { rough: 0.5 });
  const liner = std('#C9CDD1', { rough: 0.9 });
  liner.map = padding();
  const parts3 = { ...m, liner, rib: std('#8E949B', { rough: 0.5, metal: 0.4 }), latch: std('#5B6068', { rough: 0.4, metal: 0.6 }) };
  // What never moves is built into `still` and merged by material at the end.
  const still = new THREE.Group();
  g.add(still);

  // The body, white above and black below the chines; the nose cap black, the tail base dark.
  // The window band is left open here and closed by the black surround below; the side hatch's
  // opening is left open and the roof facet over it built again.
  const zs = [...new Set([...rings(13.4, -10.8), HATCH.fore, HATCH.aft])].sort((a, b) => b - a);
  loft(still, zs, (k) => (k >= 2 && k <= 4 ? belly : top), { caps: { front: belly, back: m.dark }, skip: (za, zb, k) => glazed(za, zb, k) || hatched(za, zb, k) });
  strip(still, HATCH.fore, HATCH.aft, overU((HATCH.fore + HATCH.aft) / 2), 1, top, 0, 1, 0);

  // The window band, the Ranger's face: one gloss black visor wrapping the front of the cabin
  // and down each shoulder, its panes (two across the front, two down each shoulder) parted by
  // thin dark mullions, as the film's windows lie flush and dark in the hull.
  const [fore, aft] = GLASS;
  for (const [a, b] of [[7, 0], [0, 1], [6, 7]]) patch(still, a, b, [[fore, 0], [fore, 1], [aft, 1], [aft, 0]], 0.004, visor);
  const post = (a, b, z0, u0, z1, u1) => bar(still, surf(z0, a, b, u0, 0.012).at.toArray(), surf(z1, a, b, u1, 0.012).at.toArray(), 0.05, mullion);
  post(7, 0, 11.55, 0.5, 10.5, 0.5);
  for (const [a, b] of [[0, 1], [6, 7]]) {
    post(a, b, 11.1, 0.02, 11.06, 0.98);
    post(a, b, 10.6, 0.02, 10.56, 0.98);
  }
  for (const [a, b] of [[7, 0], [0, 1], [6, 7]]) {
    post(a, b, fore, 0.0, fore, 1.0);
    post(a, b, aft, 0.0, aft, 1.0);
  }

  // Panel seams across the back; grey access panels down the spine, on the shoulders and on the
  // nose deck, broken up as the film's blanket is; black striping along the spine.
  for (const z of [8.2, 5.2, -2.6, -6.2, -9.4]) for (const [a, b] of [[6, 7], [7, 0], [0, 1]]) patch(still, a, b, [[z + 0.025, 0], [z + 0.025, 1], [z - 0.025, 1], [z - 0.025, 0]], 0.006, black);
  patch(still, 7, 0, [[-3.0, 0.12], [-3.0, 0.88], [-8.6, 0.88], [-8.6, 0.12]], 0.008, m.plate);
  for (const [a, b] of [[0, 1], [6, 7]]) patch(still, a, b, [[-5.0, 0.2], [-5.0, 0.8], [-9.6, 0.8], [-9.6, 0.2]], 0.008, m.plate);
  const panels = [
    [7, 0, 7.9, 6.6, 0.3, 0.7], [7, 0, 4.6, 3.4, 0.18, 0.46], [7, 0, 4.6, 3.6, 0.56, 0.82], [7, 0, -0.4, -2.2, 0.3, 0.7],
    [7, 0, 12.3, 11.85, 0.35, 0.65], [0, 1, 9.6, 8.6, 0.25, 0.75], [6, 7, 9.6, 8.6, 0.25, 0.75],
    [0, 1, 4.2, 2.9, 0.3, 0.8], [6, 7, 4.2, 2.9, 0.2, 0.7], [0, 1, 0.2, -1.6, 0.25, 0.65], [6, 7, 0.2, -1.6, 0.35, 0.75],
  ];
  for (const [a, b, z0, z1, u0, u1] of panels) patch(still, a, b, [[z0, u0], [z0, u1], [z1, u1], [z1, u0]], 0.008, m.plate);
  for (const u of [0.47, 0.53]) patch(still, 7, 0, [[9.6, u], [9.6, u + 0.012], [-10.4, u + 0.012], [-10.4, u]], 0.009, black);

  // Thruster ports, small recessed nozzles: three down each side of the nose, two on the nose
  // deck, two at each tail corner.
  const port = (a, b, z, u) => {
    const at = onBand(still, z, a, b, u, 0.0);
    cyl(at, 0.075, 0.075, 0.03, m.plate, 0, 0, 0, 12, false).rotation.x = Math.PI / 2;
    cyl(at, 0.05, 0.035, 0.032, hole, 0, 0, 0.002, 12, false).rotation.x = Math.PI / 2;
  };
  for (const [a, b] of [[1, 2], [5, 6]]) for (const z of [11.85, 12.15, 12.45]) port(a, b, z, 0.48);
  for (const u of [0.34, 0.66]) port(7, 0, 12.3, u);
  for (const [a, b] of [[0, 1], [6, 7]]) for (const z of [-9.7, -10.0]) port(a, b, z, 0.5);

  // The wings: quilted white over black tiles, the tips turned down.
  const wingTop = scaled(top);
  const wingLow = scaled(belly);
  for (const s of [-1, 1]) {
    slab(still, WING_TOP, 0.12, wingTop, WING.top, s < 0);
    slab(still, WING_LOW, 0.14, wingLow, WING.low, s < 0);
    const tip = hinge(still, s * WING.tip, 1.93, 0);
    tip.rotation.z = s * WING.droop;
    fin(tip, [[-7.5, 0.04], [-9.85, 0.04], [-9.85, -0.95], [-8.75, -0.95]], 0.1, m.hull, 0);
    box(still, 3.0, 0.02, 0.05, black, s * 5.3, 1.99, -9.0, false);   // the elevon's hinge line
    nav(g, s * 7.3, 1.96, -8.7, s > 0 ? RED : GREEN);
  }

  // The tail: the engine block, two main bells and two smaller ones, and the body flap under them.
  box(still, 7.4, 1.9, 0.16, m.dark, 0, 2.75, -10.86);
  for (const [x, y, z, r] of BELLS) {
    const big = r > 0.5;
    barrel(still, big ? 0.5 : 0.26, r * 1.11, big ? 1.15 : 0.7, nozzle, x, y, z + (big ? 0.57 : 0.35), big ? 20 : 14);
    cyl(still, r, r, 0.02, hole, x, y, z, big ? 20 : 14, false).rotation.x = Math.PI / 2;
  }
  box(still, 5.4, 0.16, 1.0, black, 0, 1.52, -11.3);
  nav(g, 0, 4.2, -10.75, '#FFFFFF');

  // The docking collar on the back, over the airlock, by which it mates with the Endurance.
  cyl(still, 1.0, 1.06, 0.26, m.plate, 0, COLLAR.y - 0.02, COLLAR.z, 24);
  cyl(still, COLLAR.r, COLLAR.r, 0.3, m.dark, 0, COLLAR.y, COLLAR.z, 24, false);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    box(still, 0.14, 0.12, 0.2, m.accent, Math.sin(a) * 0.9, COLLAR.y + 0.15, COLLAR.z + Math.cos(a) * 0.9, false).rotation.y = a;
  }
  box(still, 0.04, 0.32, 0.5, m.dark, 0, 4.56, -4.5, false);

  // The gear bays in the belly, and the gear, short and tucked close under it: each strut an oleo
  // with its torque links, a drag brace back to the belly, a round foot pad, and the bay doors.
  for (const [x, z] of GEAR) {
    const under = sec(z)[8];
    box(still, 0.86, 0.02, 1.0, hole, x, under - 0.008, z, false);
    for (const dz of [-0.45, 0.45]) box(still, 0.86, 0.04, 0.04, dark, x, under - 0.02, z + dz, false);
    const unit = leg(g);
    cyl(unit, 0.12, 0.12, 0.3, steel, x, under - 0.15, z, 10);
    cyl(unit, 0.075, 0.075, under - 0.35, nozzle, x, (under - 0.3 + 0.08) / 2 + 0.02, z, 10);
    const side = Math.sign(x) || 1;
    const fwd = z > 0 ? 1 : -1;
    strut3(unit, [x, under - 0.32, z + fwd * 0.04], [x, (under - 0.3) / 2 + 0.05, z + fwd * 0.16], 0.035, steel);
    strut3(unit, [x, (under - 0.3) / 2 + 0.05, z + fwd * 0.16], [x, 0.3, z + fwd * 0.04], 0.035, steel);
    strut3(unit, [x, 0.32, z], [x, under - 0.03, z - fwd * 0.55], 0.05, steel);
    strut3(unit, [x, 0.32, z], [x - side * 0.35, under - 0.03, z], 0.04, steel);
    cyl(unit, 0.32, 0.36, 0.08, steel, x, 0.04, z, 16);
    cyl(unit, 0.1, 0.12, 0.2, nozzle, x, 0.16, z, 10);
    for (const dx of [-0.44, 0.44]) box(unit, 0.03, 0.5, 0.95, black, x + dx, under - 0.27, z, false);
    compact(unit);
  }

  // The landing jets: four dark grilles in the belly, unlit at rest. Lit, each throws a blue-white
  // plume down onto the deck.
  const jets = JETS.map(([x, z]) => {
    const under = sec(z)[8];
    box(still, 0.9, 0.03, 0.62, hole, x, under - 0.012, z, false);
    for (let i = -2; i <= 2; i += 1) box(still, 0.86, 0.035, 0.03, dark, x, under - 0.03, z + i * 0.12, false);
    const fire = hinge(g, x, under - 0.03, z);     // shrunk to the grille while unlit, so nothing hangs below
    const plume = cyl(fire, 0.22, 0.48, 0.95, basic(JET, { additive: true, opacity: 0, fog: false }), 0, -0.49, 0, 12, false);
    const halo = glow(fire, JET, 1.6, 0, -0.3, 0, 0);
    fire.visible = false;
    fire.scale.setScalar(REST);
    return { fire, plume, halo };
  });

  // The main engines' fire, unlit at rest: a cone out of each bell and a glow at its lip.
  const flames = BELLS.map(([x, y, z, r]) => {
    const fire = hinge(g, x, y, z);               // shrunk to the lip while unlit
    const cone = cyl(fire, r * 0.25, r * 0.85, r * 3.4, basic(FLAME, { additive: true, opacity: 0, fog: false }), 0, 0, -r * 1.7, 16, false);
    cone.rotation.x = -Math.PI / 2;
    const halo = glow(fire, FLAME, r * 4.2, 0, 0, -0.3, 0);
    fire.visible = false;
    fire.scale.setScalar(REST);
    return { fire, cone, halo };
  });

  // Markings on each side: the flag, union toward the nose, the name, and the service stencils:
  // the rescue arrow to the hatch, a caution by the nose thrusters, the fill ports aft, NO STEP on
  // the wings.
  for (const [a, b, s] of [[2, 1, 1], [5, 6, -1]]) {
    sign(onBand(still, 8.25, a, b, 0.6, 0.03), 0.8, 0.42, flag(s < 0), { ppm: 160 });
    sign(onBand(still, 2.6, a, b, 0.55, 0.03), 2.6, 0.5, (pen, w, h) => {
      text(pen, 'RANGER', w / 2, h * 0.55, { font: `700 ${Math.round(h * 0.78)}px ${FACE}`, color: PAL.hullInk, align: 'center', base: 'middle', track: `${Math.round(h * 0.18)}px` });
    }, { transparent: true, ppm: 120 });
    sign(onBand(still, 11.35, a, b, 0.2, 0.012), 0.6, 0.12, stencilled('DANGER  RCS JETS', '#C21F1A'), { transparent: true, ppm: 300 });
    sign(onBand(still, -4.4, a, b, 0.3, 0.012), 0.5, 0.26, fillPort(s > 0 ? 'O2 FILL' : 'H2 FILL'), { ppm: 300 });
    sign(onBand(still, -7.2, a, b, 0.3, 0.012), 0.5, 0.26, fillPort(s > 0 ? 'N2 VENT' : 'H2O DUMP'), { ppm: 300 });
  }
  sign(onBand(still, 5.1, 2, 1, 0.42, 0.012), 0.7, 0.24, rescue, { transparent: true, ppm: 300 });
  for (const s of [-1, 1]) {
    const tag = new THREE.Group();
    tag.position.set(s * 4.6, WING.top + 0.003, -5.4);
    tag.rotation.set(-Math.PI / 2, 0, s * Math.PI / 2);
    still.add(tag);
    sign(tag, 0.9, 0.18, stencilled('NO STEP', '#4A4E54'), { transparent: true, ppm: 260 });
    sign(onBand(still, 6.5 - s * 0.3, 7, 0, s > 0 ? 0.25 : 0.75, 0.012), 0.5, 0.11, stencilled('NO STEP', '#4A4E54'), { transparent: true, ppm: 300 });
  }

  // The side hatch: the plug and its seal, the door on its fore hinge, the handrails and the
  // stencil; and the ladder stowed under the sill.
  const { plug, flash, puffs } = plugAndSeal(g, top, black);
  const hatch = door(g, top, parts3, dark);
  railsAndStencil(still, steel);
  const steps = ladder(g, steel, dark);

  // What never moves, merged by material.
  for (const mesh of gather(still, g)) {
    const shown = !mesh.material.transparent;
    mesh.castShadow = shown;
    mesh.receiveShadow = shown;
  }

  const parts = { door: hatch.pivot, swing: { axis: hatch.axis, way: hatch.way }, plug, flash, puffs, ladder: steps.pivot, lower: steps.lower, jets, flames, state: { ajar: -1, jets: -1, mains: -1 } };
  doors(0, parts);
  return parts;
}

// A round bar from a to b.
function strut3(parent, a, b, r, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = cyl(parent, r, r, from.distanceTo(to), material, 0, 0, 0, 8, false);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// A stencil in one colour, on nothing.
function stencilled(words, color) {
  return (pen, w, h) => stencil(pen, words, w / 2, h / 2, h * 0.7, color, 'center', w * 0.94);
}

// A fill or vent port's plate: a grey square with its cap and its name.
function fillPort(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#9DA3AA';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3A3E44';
    pen.lineWidth = 3;
    pen.strokeRect(2, 2, w - 4, h - 4);
    pen.fillStyle = '#3A3E44';
    pen.beginPath();
    pen.arc(w * 0.22, h / 2, h * 0.3, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#6E737A';
    pen.beginPath();
    pen.arc(w * 0.22, h / 2, h * 0.2, 0, Math.PI * 2);
    pen.fill();
    stencil(pen, words, w * 0.68, h / 2, h * 0.3, '#1A1C20', 'center', w * 0.56);
  };
}

// The rescue arrow aft of the hatch: a yellow chevron arrow and its legend.
function rescue(pen, w, h) {
  pen.fillStyle = '#E8B21C';
  pen.beginPath();
  pen.moveTo(w * 0.98, h * 0.5);
  pen.lineTo(w * 0.8, h * 0.08);
  pen.lineTo(w * 0.8, h * 0.3);
  pen.lineTo(w * 0.04, h * 0.3);
  pen.lineTo(w * 0.04, h * 0.7);
  pen.lineTo(w * 0.8, h * 0.7);
  pen.lineTo(w * 0.8, h * 0.92);
  pen.closePath();
  pen.fill();
  stencil(pen, 'RESCUE', w * 0.42, h * 0.51, h * 0.32, '#1A1C20', 'center', w * 0.66);
}

///////////////
// The way in
///////////////

// The way in, as the doors open (ajar 0 shut to 1 open) or shut: the hatch cracks and its seal
// flashes and puffs, the door swings out and forward on its fore hinge, the ladder swings down
// from under the sill, and its lower half slides out to the deck. Shutting runs it backward.
export function doors(ajar, parts) {
  if (!parts?.state || parts.state.ajar === ajar) return;
  parts.state.ajar = ajar;
  const flash = fade(ajar, TIMING.crack[0], 0.06, TIMING.crack[1]);
  parts.flash.opacity = flash;
  parts.flash.visible = flash > 0.002;
  const puff = between(ajar, 0.01, TIMING.crack[1] + 0.06);
  for (const { sprite, at, n, k } of parts.puffs) {
    const o = 0.95 * Math.sin(Math.PI * puff) ** 0.7;
    sprite.material.opacity = o;
    sprite.visible = o > 0.003;
    sprite.position.copy(at).addScaledVector(n, 0.05 + (0.7 + 0.25 * k) * puff);
    sprite.position.y += 0.35 * puff * k;
    sprite.scale.setScalar(0.4 + (1.6 + 0.5 * k) * puff);
  }
  const swing = between(ajar, ...TIMING.swing);
  parts.door.quaternion.setFromAxisAngle(parts.swing.axis, parts.swing.way * HATCH.swing * swing);
  parts.plug.visible = ajar <= TIMING.swing[0];
  parts.ladder.rotation.z = STOW + (DOWN - STOW) * between(ajar, ...TIMING.ladder);
  parts.ladder.visible = ajar > TIMING.ladder[0];
  parts.lower.position.y = EXT * (1 - between(ajar, ...TIMING.reach));
}

// Where the ladder's feet stand once the doors are open, in the hull: for the tests.
export function ladderFoot(parts) {
  parts.ladder.updateWorldMatrix(true, true);
  const box3 = new THREE.Box3().setFromObject(parts.lower, true);
  return { x: box3.max.x, y: box3.min.y };
}

// The hatch well from outside, between the open hatch and the doorway: the sill plate across its
// floor, its fore and aft walls from the skin back to the doorway, the ceiling under the roof's
// edge and a rubber seal along the sill. Unseen while the door is shut; framed by the open hatch,
// the cabin shows live through the doorway beyond it.
export function vestibule(g) {
  const wall = std('#4A4F56', { rough: 0.85, side: THREE.DoubleSide });
  const plate = std('#6E737A', { rough: 0.6, metal: 0.3 });
  const x = THRESHOLD.ship[0];
  const sets = new Map();
  for (const z of [HATCH.fore, HATCH.aft]) {
    const over = overU(z);
    const chine = point(z, 2);
    const shoulder = point(z, 1);
    const edge = surf(z, 1, 0, over).at.toArray();
    const outline = [[x, FLOOR, z], chine, shoulder, edge, [x, edge[1], z]];
    for (let i = 1; i < outline.length - 1; i += 1) tri(sets, 0, wall, outline[0], outline[i], outline[i + 1], [0, 0, z === HATCH.fore ? -1 : 1], flatUv);
  }
  const roof = (z) => surf(z, 1, 0, overU(z)).at.toArray();
  const [rf, ra] = [roof(HATCH.fore), roof(HATCH.aft)];
  tri(sets, 0, wall, [x, rf[1], HATCH.fore], rf, ra, [0, -1, 0], flatUv);
  tri(sets, 0, wall, [x, rf[1], HATCH.fore], ra, [x, ra[1], HATCH.aft], [0, -1, 0], flatUv);
  meshes(g, sets, false);
  const sill = point((HATCH.fore + HATCH.aft) / 2, 2)[0];
  box(g, sill - x, 0.04, HATCH.fore - HATCH.aft, plate, (sill + x) / 2, FLOOR - 0.02, (HATCH.fore + HATCH.aft) / 2, false);
  box(g, 0.05, 0.05, HATCH.fore - HATCH.aft, std('#1A1C1F', { rough: 0.95 }), sill - 0.02, FLOOR + 0.005, (HATCH.fore + HATCH.aft) / 2, false);
  for (let i = 0; i < 4; i += 1) box(g, 0.02, 0.006, HATCH.fore - HATCH.aft - 0.1, std('#3A3E44', { rough: 0.9 }), x + 0.15 + i * 0.2, FLOOR + 0.003, (HATCH.fore + HATCH.aft) / 2, false);
  return {};
}

///////////////
// The engines
///////////////

// The engines from what the ship is doing (drive): dark on the berth and in orbit. Lifting, it
// rises on its landing jets first, and the main engines light once the lift is half done, as the
// script has it: "The gear LIFTS the Ranger ... A fiery BLAST sends the Ranger clear". In the
// run the main engines burn; landing, the jets again, the mains dying away.
export function engines(parts, drive = {}) {
  const s = parts?.state;
  if (!s) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  let jets = 0;
  let mains = 0;
  if (phase === 'lift') {
    jets = 1 - 0.6 * between(flight, 0.7, 1);
    mains = between(flight, 0.45, 0.6);
  } else if (phase === 'land') {
    jets = 1;
    mains = between(flight, 0.6, 0.85);
  } else if (phase === 'jump' || phase === 'vortex' || phase === 'drop') {
    mains = 1;
  }
  if (Math.abs(jets - s.jets) > 1e-4) {
    s.jets = jets;
    for (const { fire, plume, halo } of parts.jets) {
      plume.material.opacity = 0.45 * jets;
      halo.material.opacity = 0.8 * jets;
      fire.visible = jets > 0.003;
      if (fire.visible) fire.scale.set(1, 0.5 + 0.5 * jets, 1);
      else fire.scale.setScalar(REST);
    }
  }
  if (Math.abs(mains - s.mains) > 1e-4) {
    s.mains = mains;
    for (const { fire, cone, halo } of parts.flames) {
      cone.material.opacity = 0.55 * mains;
      halo.material.opacity = 0.9 * mains;
      fire.visible = mains > 0.003;
      if (fire.visible) fire.scale.set(1, 1, 0.4 + 0.6 * mains);
      else fire.scale.setScalar(REST);
    }
  }
}
