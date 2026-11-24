// The TIE/ln's hull at true size: the ball cockpit hung between two tall flat wings on two short
// pylons, as A New Hope has it (frames 01, 02, 04, 07, 09-11, 14, 16, 17 of the reference board).
//
// The wings: each a six-sided solar panel with a flat top edge and a flat bottom edge, its fore and
// aft sides bent out to a point at mid-height; a pale rim round its edge; six broad spars from the
// hub, one level to each side point and four to the corners of the top and bottom edges, running
// into the corners of a raised six-sided hub boss, layered and dense with small plates and bolts
// on both faces. The panels near black with a faint blue cast, ruled with fine ridges.
//
// The pylons: flat-plated wedges, deep where they leave the ball and tapering hard toward the
// wing, a block on each near the ball, and a short round cuff into the hub, where the spars
// converge on it and a few small struts brace it.
//
// The ball: pale blue-grey. Forward, the round viewport in a raised collar ringed with bolts, the
// octagon with a flat side on top and eight thin struts out to the round frame, dark glass between;
// two small muzzles set into its lower rim. On top, the hatch lid nearly flush, a ring of dark
// slots round it and a ribbed panel on each upper flank. Astern, a raised round boss with a
// six-sided dark opening, the seam and hinges of the rear hatch on it, and two small red lamps low
// on the ball. A few seams and small fittings over the rest; no markings.
//
// The gantry and the cradles the ship stands in are in gantry.js. engines(drive) lights the stern
// lamps in flight; guns(since) draws the bolts out of the muzzles after each shot.
import { THREE, std, basic, place, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { PAL, batch, hexPlate, onBall, inset, solarFace, hash } from './kit.js';
import {
  CY, R, WX, HZ, RV, PANEL, HEX, FRAME, OUTER, WINDOW, MUZZLES, MUZZLE, CROWN, STERN, PYLON, HATCH, LIP,
} from './plan.js';

const TAU = Math.PI * 2;
const MIDDLE = new THREE.Vector3(0, CY, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// Measures of the hull's own small parts, read from the frames; the plan's numbers are in plan.js.
const COLLAR = { face: 0.05, bolts: 16 };                                // the viewport collar's face, this far ahead of the opening's plane, and its bolts
const SLOT_RIB = 0.10;                                                   // the pale rib between two of the crown's slots (14: slots wide, ribs narrow)
const LID = { thick: 0.03, rise: 0.07, dome: 0.42 };                     // the lid's disc, its low dome's rise and the dome's foot
const SHOT = { life: 0.4, speed: 70, long: 6, core: 0.06, halo: 0.22 };  // a bolt: seconds seen, m/s, its length, its core's and halo's radius

///////////////
// Helpers
///////////////

// The matrix that sets a part on the ball's skin at `p`: its x level round the ball, its y up the
// skin toward the top, its z out of the skin, `lift` off it.
function onSkin(p, lift = 0) {
  const n = new THREE.Vector3(...p).sub(MIDDLE).normalize();
  const east = new THREE.Vector3().crossVectors(Math.abs(n.y) > 0.99 ? Z : Y, n).normalize();
  const up = new THREE.Vector3().crossVectors(n, east);
  const at = MIDDLE.clone().addScaledVector(n, R + lift);
  return new THREE.Matrix4().makeBasis(east, up, n).setPosition(at);
}

// A point on the ball by its angle `t` down from straight up and its bearing `w` round from the
// nose toward +x, `r` from the middle.
const fromTop = (r, t, w) => [r * Math.sin(t) * Math.sin(w), CY + r * Math.cos(t), r * Math.sin(t) * Math.cos(w)];

// The matrix that turns a part's +y to `dir` and sets it at `at`.
function along(at, dir) {
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().normalize());
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(1, 1, 1));
}

// A unit box with its corners moved by `move(u, v, w)` (each -0.5 or 0.5), flat-faced.
function shaped(move) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setXYZ(i, ...move(p.getX(i), p.getY(i), p.getZ(i)));
  geometry.deleteAttribute('normal');  // worked out again, face by face, once merged
  return geometry;
}

// A flat-sided block running along x from x0 to x1, its cross-section [y, z, tall, deep] (middle
// and size) at each end: the pylon's wedge, and the plates and ribs that follow its taper.
function wedge(x0, [y0, z0, h0, d0], x1, [y1, z1, h1, d1]) {
  if (x0 > x1) return wedge(x1, [y1, z1, h1, d1], x0, [y0, z0, h0, d0]);
  return shaped((u, v, w) => {
    const t = u + 0.5;
    const lerp = (a, b) => a + (b - a) * t;
    return [lerp(x0, x1), lerp(y0, y1) + v * lerp(h0, h1), lerp(z0, z1) + w * lerp(d0, d1)];
  });
}

// A six-sided outline ([z, y] in the wing's plane) with any holes, extruded `deep` across x and
// centred on x = 0.
function slab(outline, holes, deep) {
  const shape = new THREE.Shape();
  outline.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([z, y]) => new THREE.Vector2(z, y))));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(deep / 2, 0, 0);
  return geometry;
}

///////////////
// The wings
///////////////

// One wing: the solar panel, the rim, the six spars and the hub on both faces.
function wing(g, kit, m, side, skin, frame) {
  const x = side * WX;
  const out = (d) => x + side * d;  // d off the wing's plane, outward
  const inn = (d) => x - side * d;  // and inward, toward the ball

  // The panel, both faces ruled by the solar drawing, its edge dark and hidden in the rim.
  const panel = slab(inset(HEX, 0.02), [], PANEL);
  const p = panel.attributes.position;
  const uv = panel.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getZ(i) + HZ) / (2 * HZ), (p.getY(i) + RV) / (2 * RV));
  place(g, new THREE.Mesh(panel, [skin, m.dark]), x, CY, 0);

  // The rim: its outer edge on the panel's, FRAME.rim wide, FRAME.rimDeep across.
  kit.add(slab(HEX, [inset(HEX, FRAME.rim)], FRAME.rimDeep), frame, x, CY, 0);

  // The six spars, each from inside the hub through one of its corners to the middle of the rim.
  const ends = inset(HEX, FRAME.rim * 0.55);
  const dirs = HEX.map(([z, y]) => [z / Math.hypot(z, y), y / Math.hypot(z, y)]);
  dirs.forEach(([dz, dy], i) => {
    const s = FRAME.hub * 0.5;
    kit.bar([x, CY + dy * s, dz * s], [x, CY + ends[i][1], ends[i][0]], FRAME.sparDeep, FRAME.spar, frame);
  });

  // The hub boss through the wing, as deep as the rim, its corners on the spars' lines.
  const face = FRAME.rimDeep / 2;
  kit.add(hexPlate(FRAME.hub, FRAME.rimDeep), frame, x, CY, 0);

  // Outside: a second raised layer, the round boss with a groove and a pale layered centre, small
  // plates round the layer and bolt heads on it, all within OUTER of the wing's plane.
  const layer = (OUTER - face) * 0.55;
  const top = OUTER - face - layer - 0.014;
  kit.add(hexPlate(FRAME.hubInner, layer), m.hull, out(face + layer / 2), CY, 0);
  kit.add(new THREE.CylinderGeometry(FRAME.boss, FRAME.boss, top, 24).rotateZ(Math.PI / 2), m.plate, out(face + layer + top / 2), CY, 0);
  const disc = (r0, r1, material) => kit.add(new THREE.RingGeometry(r0, r1, 24).rotateY((side * Math.PI) / 2), material, out(OUTER - 0.013), CY, 0);
  disc(FRAME.boss * 0.7, FRAME.boss * 0.74, m.dark);
  // The boss's face: a pale raised cap at its middle, a hex plate on it, and small plates round it.
  const cap = (r, h, at, segments, material) => kit.add(new THREE.CylinderGeometry(r, r, h, segments).rotateZ(Math.PI / 2), material, out(at + h / 2), CY, 0);
  cap(FRAME.boss * 0.5, 0.006, OUTER - 0.014, 24, m.hull);
  cap(FRAME.boss * 0.3, 0.006, OUTER - 0.008, 6, m.plate);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6;
    const r = FRAME.boss * 0.6;
    kit.add(new THREE.BoxGeometry(0.012, 0.07, 0.11), k % 2 ? m.hull : m.plate, out(OUTER - 0.008), CY + r * Math.cos(a), r * Math.sin(a), 0, 0, 0);
  }
  for (let k = 0; k < 12; k += 1) {
    const a = (k * TAU) / 12 + TAU / 24;  // between the spars' lines
    const r = (FRAME.hub * 0.87 + FRAME.hubInner) / 2;
    const long = 0.13 + 0.1 * hash(k + side * 31);
    kit.add(new THREE.BoxGeometry(0.022, 0.1 + 0.07 * hash(k + 7), long), m.hull, out(face + 0.011), CY + Math.sin(a) * r, Math.cos(a) * r, 0, -a);
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6 + TAU / 12;
    const r = (FRAME.hubInner * 0.9 + FRAME.boss) / 2 + 0.03;
    kit.add(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 6).rotateZ(Math.PI / 2), m.dark, out(face + layer + 0.009), CY + Math.sin(a) * r, Math.cos(a) * r);
  }

  // Inside, no plain plate: the spars carry on across the hub's face as raised ribs converging on
  // the pylon's cuff, small blocks between them, and four small struts from the cuff out to the
  // diagonal spars.
  dirs.forEach(([dz, dy], i) => {
    const rib = inn(face + 0.015);
    kit.bar([rib, CY + dy * FRAME.hub * 0.95, dz * FRAME.hub * 0.95], [rib, CY + dy * PYLON.cuff.r, dz * PYLON.cuff.r], 0.03, FRAME.spar * 0.55, m.plate);
    const [nz, ny] = dirs[(i + 1) % 6];
    const a = Math.atan2(ny + dy, nz + dz);
    const r = FRAME.hub * 0.62;
    kit.add(new THREE.BoxGeometry(0.04, 0.12, 0.16), m.hull, inn(face + 0.02), CY + Math.sin(a) * r, Math.cos(a) * r, 0, -a);
    kit.add(new THREE.BoxGeometry(0.03, 0.05, 0.05), m.dark, inn(face + 0.045), CY + Math.sin(a) * r * 0.75, Math.cos(a) * r * 0.75);
    if (dy === 0) return;
    const from = [inn(face + PYLON.cuff.long * 0.75), CY + dy * PYLON.cuff.r * 0.9, dz * PYLON.cuff.r * 0.9];
    const to = [inn(FRAME.sparDeep / 2 + 0.01), CY + dy * FRAME.hub * 1.45, dz * FRAME.hub * 1.45];
    kit.bar(from, to, 0.045, 0.045, m.hull, 0.02);
  });
}

///////////////
// The pylons
///////////////

// How tall and deep a pylon is at |x|, from where it leaves the ball to its cuff.
function pylonAt(ax) {
  const t = (ax - PYLON.from) / (PYLON.to - PYLON.from);
  return [PYLON.root[0] + (PYLON.tip[0] - PYLON.root[0]) * t, PYLON.root[1] + (PYLON.tip[1] - PYLON.root[1]) * t];
}

// One pylon: the wedge, raised plates on its fore and aft faces and under it, two ribs along its
// top, the block near the ball, and the cuff into the hub.
function pylon(kit, m, side) {
  const X = (ax) => side * ax;
  const run = (a0, a1, f, material) => kit.add(wedge(X(a0), f(a0), X(a1), f(a1)), material);
  const tall = (ax) => pylonAt(ax)[0];
  const deep = (ax) => pylonAt(ax)[1];
  run(PYLON.from, PYLON.to, (ax) => [CY, 0, tall(ax), deep(ax)], m.hull);
  for (const face of [-1, 1]) {
    for (const [a0, a1] of [[PYLON.from + 0.12, PYLON.block.at + 0.4], [PYLON.block.at + 0.46, PYLON.to - 0.1]]) {
      run(a0, a1, (ax) => [CY, face * (deep(ax) / 2 + 0.008), tall(ax) * 0.72, 0.016], m.plate);
    }
    run(PYLON.block.at + 0.3, PYLON.to - 0.05, (ax) => [CY + tall(ax) / 2 + 0.02, face * deep(ax) * 0.22, 0.04, 0.045], m.plate);
  }
  run(PYLON.from + 0.2, PYLON.to - 0.15, (ax) => [CY - tall(ax) / 2 - 0.008, 0, 0.016, deep(ax) * 0.6], m.plate);
  // The stepped plates on the pylon's top near the ball, sunk into the wedge so its top line runs
  // on (02, 04): a low wide plate, a narrower one on it, a dark vent on the outer step, and a
  // raised plate on each face under them (14).
  const [bx, by, bz] = PYLON.block.size;
  const lift = CY + tall(PYLON.block.at) / 2 + by / 2 - 0.08;
  kit.add(new THREE.BoxGeometry(bx, by, bz), m.plate, X(PYLON.block.at), lift, 0);
  kit.add(new THREE.BoxGeometry(bx * 0.6, by * 0.6, bz * 0.7), m.plate, X(PYLON.block.at - bx * 0.1), lift + by * 0.75, 0);
  kit.add(new THREE.BoxGeometry(0.02, by * 0.5, bz * 0.5), m.dark, X(PYLON.block.at + bx / 2 + 0.005), lift, 0);
  for (const face of [-1, 1]) kit.add(new THREE.BoxGeometry(bx * 0.8, tall(PYLON.block.at) * 0.4, 0.03), m.plate, X(PYLON.block.at), CY + tall(PYLON.block.at) * 0.12, face * (deep(PYLON.block.at) / 2 + 0.02));
  // The cuff, round, into the hub, with a band at its pylon end.
  const lay = (geometry) => geometry.rotateZ((-side * Math.PI) / 2);
  kit.add(lay(new THREE.CylinderGeometry(PYLON.cuff.r, PYLON.cuff.r, PYLON.cuff.long, 18)), m.plate, X(PYLON.to + PYLON.cuff.long / 2), CY, 0);
  kit.add(lay(new THREE.CylinderGeometry(PYLON.cuff.r + 0.025, PYLON.cuff.r + 0.025, 0.06, 18)), m.hull, X(PYLON.to + 0.04), CY, 0);
}

///////////////
// The ball
///////////////

// The ball: its skin, the viewport, the crown, the after face, the seams and fittings, and the
// muzzles. Returns the lid, the stern lamps and the bolts.
function ball(g, kit, m) {
  // The skin, open forward for the viewport and on top under the hatch collar.
  const opening = Math.asin(WINDOW.r / R);
  const skin = new THREE.SphereGeometry(R, 44, 22, 0, TAU, opening, Math.PI - opening).rotateX(Math.PI / 2).toNonIndexed();
  const keep = [];
  const pos = skin.attributes.position;
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    if (cy > 0 && Math.hypot(cx, cz) < HATCH.hole + 0.08) continue;  // under the hatch collar
    keep.push(i, i + 1, i + 2);
  }
  const cut = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const from = skin.attributes[name];
    const n = from.itemSize;
    const to = new Float32Array(keep.length * n);
    keep.forEach((v, k) => to.set(from.array.subarray(v * n, v * n + n), k * n));
    cut.setAttribute(name, new THREE.BufferAttribute(to, n));
  }
  skin.dispose();
  const shell = m.hull.clone();
  shell.flatShading = false;
  place(g, new THREE.Mesh(cut, shell), 0, CY, 0);

  viewport(g, kit, m);
  const lid = crown(g, kit, m);
  const stern = after(g, kit, m);
  surface(kit, m);

  // The muzzles, each a short collar turned halfway from the skin toward the nose and a dark bore.
  const bore = basic('#06080A');
  const mouths = MUZZLES.map((at) => {
    const n = new THREE.Vector3(...at).sub(MIDDLE).normalize();
    const axis = n.clone().add(Z).normalize();
    kit.put(new THREE.CylinderGeometry(MUZZLE.collar, MUZZLE.collar * 1.15, 0.12, 14), m.plate, along(at, axis));
    const mouth = new THREE.Vector3(...at).addScaledVector(axis, 0.061);
    kit.put(new THREE.CircleGeometry(MUZZLE.r, 12).rotateX(-Math.PI / 2), bore, along(mouth.toArray(), axis));
    return mouth.addScaledVector(axis, 0.01);
  });
  return { lid, stern, bolts: cannons(g, mouths) };
}

// The viewport: dark glass in the opening, the raised collar with its bolts, the octagon and the
// eight struts out to the round frame. The glass faces outward only, so from the seat the view
// through the opening stays open.
function viewport(g, kit, m) {
  const opening = Math.asin(WINDOW.r / R);
  const glass = new THREE.SphereGeometry(R - 0.006, 40, 5, 0, TAU, 0, opening).rotateX(Math.PI / 2);
  place(g, new THREE.Mesh(glass, std('#141C26', { rough: 0.22, metal: 0.4, flat: false })), 0, CY, 0, false);
  const face = WINDOW.plane + COLLAR.face;
  const foot = Math.sqrt(R * R - WINDOW.collar * WINDOW.collar) - 0.02;
  const zed = (geometry) => geometry.rotateX(Math.PI / 2);
  kit.add(zed(new THREE.CylinderGeometry(WINDOW.collar, WINDOW.collar, face - foot, 48, 1, true)), m.hull, 0, CY, (face + foot) / 2);
  kit.add(new THREE.RingGeometry(WINDOW.r, WINDOW.collar, 48), m.plate, 0, CY, face);
  const well = std(PAL.gunmetal, { rough: 0.5, metal: 0.3, side: THREE.BackSide });
  kit.add(zed(new THREE.CylinderGeometry(WINDOW.r, WINDOW.r, face - WINDOW.plane + 0.03, 48, 1, true)), well, 0, CY, (face + WINDOW.plane - 0.03) / 2);
  for (let k = 0; k < COLLAR.bolts; k += 1) {
    const a = ((k + 0.5) * TAU) / COLLAR.bolts;
    const r = (WINDOW.r + WINDOW.collar) / 2;
    kit.add(zed(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 6)), m.dark, Math.sin(a) * r, CY + Math.cos(a) * r, face + 0.009);
  }
  // The round frame at the opening, the octagon and the struts, all WINDOW.strut wide.
  const inner = Math.asin(WINDOW.octagon / R);
  const s = WINDOW.strut;
  for (let k = 0; k < 8; k += 1) {
    const b = WINDOW.outside + (k * Math.PI) / 4;
    kit.bar(onBall(R + 0.012, inner, b), onBall(R + 0.012, opening, b), s, s, m.hull, s);
    kit.bar(onBall(R + 0.014, inner, b), onBall(R + 0.014, inner, b + Math.PI / 4), s, s * 1.2, m.hull, s);
  }
  kit.add(new THREE.TorusGeometry(WINDOW.r - 0.01, s / 2, 4, 48), m.hull, 0, CY, WINDOW.plane + 0.01);
}

// The crown: the hatch collar and its well, the lid on its hinge, the ring of slots and the two
// ribbed panels. Returns the lid's hinge.
function crown(g, kit, m) {
  const r0 = HATCH.lid + 0.02;
  const r1 = r0 + 0.06;
  const foot = CY + Math.sqrt(R * R - r1 * r1) - 0.02;
  kit.add(new THREE.CylinderGeometry(r0, r1, LIP - foot, 36, 1, true), m.plate, 0, (LIP + foot) / 2, 0);
  kit.add(new THREE.RingGeometry(HATCH.hole, r0, 36).rotateX(-Math.PI / 2), m.plate, 0, LIP, 0);
  const well = std('#1E2228', { rough: 0.8, side: THREE.BackSide });
  place(g, new THREE.Mesh(new THREE.CylinderGeometry(HATCH.hole, HATCH.hole, 0.3, 24, 1, true), well), 0, LIP - 0.15, 0, false);

  // The lid, nearly flush: a disc on the rim and a low dome on it, a seam round the dome's foot,
  // six bolt heads and the hinge's knuckle. Its far edge and dome stay inside what gantry.js
  // swings open (LEAN).
  const lid = hinge(g, 0, LIP, HATCH.hinge);
  const parts = batch();
  const c = -HATCH.hinge;
  parts.add(new THREE.CylinderGeometry(HATCH.lid, HATCH.lid, LID.thick, 36), m.hull, 0, LID.thick / 2, c);
  const bend = (LID.dome * LID.dome + LID.rise * LID.rise) / (2 * LID.rise);
  parts.add(new THREE.SphereGeometry(bend, 36, 3, 0, TAU, 0, Math.asin(LID.dome / bend)), m.hull, 0, LID.thick + LID.rise - bend, c);
  parts.add(new THREE.RingGeometry(LID.dome, LID.dome + 0.014, 36).rotateX(-Math.PI / 2), m.dark, 0, LID.thick + 0.001, c);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6 + TAU / 12;
    parts.add(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 6), m.dark, Math.sin(a) * 0.45, LID.thick + 0.008, c + Math.cos(a) * 0.45);
  }
  parts.add(new THREE.BoxGeometry(0.16, 0.05, 0.08), m.plate, 0, 0.025, -0.03);
  parts.done(lid);

  // The slots: CROWN.slots of them round the collar, from CROWN.from to CROWN.to down from the top,
  // dark, wider at the foot, pale ribs of skin SLOT_RIB wide between.
  const mid = (CROWN.from + CROWN.to) / 2;
  const long = R * (CROWN.to - CROWN.from);
  const wide = (t) => (TAU * R * Math.sin(t)) / CROWN.slots - SLOT_RIB;
  for (let k = 0; k < CROWN.slots; k += 1) {
    const slot = shaped((u, v, w) => [u * (v > 0 ? wide(CROWN.from) : wide(CROWN.to)), v * long, w * 0.03]);
    kit.put(slot, m.dark, onSkin(fromTop(R, mid, (k + 0.5) * (TAU / CROWN.slots)), -0.004));
  }
  // The ribbed panels on the upper flanks, toward the after quarter.
  const { a, b, w, h, count } = CROWN.ribs;
  for (const s of [-1, 1]) {
    const at = onBall(R, a, s * b);
    kit.put(new THREE.BoxGeometry(w, h, 0.04), m.plate, onSkin(at));
    for (let k = 0; k < count; k += 1) {
      const across = (k - (count - 1) / 2) * (w / count) * 0.92;
      kit.put(new THREE.BoxGeometry(0.026, h * 0.82, 0.03), m.hull, onSkin(at, 0.03).multiply(new THREE.Matrix4().makeTranslation(across, 0, 0)));
    }
  }
  return lid;
}

// The after face: the raised boss, the six-sided opening, the rear hatch's seam and hinges and a
// ring of bolts; the two red lamps low on the ball. Returns what engines() lights.
function after(g, kit, m) {
  const face = -(R + STERN.rise);
  const back = -Math.sqrt(R * R - STERN.boss * STERN.boss) + 0.04;
  const aft = (geometry) => geometry.rotateX(-Math.PI / 2);  // a cylinder's +y turned astern
  kit.add(aft(new THREE.CylinderGeometry(STERN.boss - 0.035, STERN.boss, back - face, 36)), m.plate, 0, CY, (face + back) / 2);
  const ring = (r0, r1, material, d, n = 36) => kit.add(new THREE.RingGeometry(r0, r1, n).rotateY(Math.PI), material, 0, CY, face - d);
  ring(STERN.opening, STERN.opening + 0.05, m.hull, 0.004, 6);
  ring(STERN.boss - 0.12, STERN.boss - 0.105, m.dark, 0.002);
  const hole = std('#0A0D12', { rough: 0.9, side: THREE.BackSide });
  kit.add(aft(new THREE.CylinderGeometry(STERN.opening, STERN.opening, 0.14, 6, 1, true)).rotateZ(Math.PI / 2), hole, 0, CY, face + 0.07);
  kit.add(new THREE.CircleGeometry(STERN.opening, 6).rotateY(Math.PI), basic('#05070A'), 0, CY, face + 0.14);
  for (const k of [-1, 1]) kit.add(new THREE.BoxGeometry(0.08, 0.05, 0.04), m.dark, k * 0.13, CY + STERN.boss - 0.1, face - 0.02);
  for (let k = 0; k < 8; k += 1) {
    const a = ((k + 0.5) * TAU) / 8;
    const r = STERN.boss - 0.06;
    kit.add(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6).rotateX(Math.PI / 2), m.dark, Math.sin(a) * r, CY + Math.cos(a) * r, face - 0.007);
  }
  // The lamps, each in a dark bezel, glowing in their own light.
  const lamp = basic(DIM.getStyle(), { fog: false });
  const glows = [];
  for (const at of STERN.lamps) {
    const n = new THREE.Vector3(...at).sub(MIDDLE).normalize();
    kit.put(new THREE.CylinderGeometry(STERN.lamp + 0.014, STERN.lamp + 0.02, 0.03, 12), m.dark, along(at, n));
    const bulb = new THREE.Vector3(...at).addScaledVector(n, 0.016);
    kit.put(new THREE.SphereGeometry(STERN.lamp, 10, 6, 0, TAU, 0, Math.PI / 2), lamp, along(bulb.toArray(), n));
    const halo = bulb.clone().addScaledVector(n, 0.05);
    glows.push(glow(g, BRIGHT.getStyle(), 0.22, halo.x, halo.y, halo.z, 0));
  }
  return { lamp, glows, level: null };
}

// The skin's seams and small fittings: a seam round the crown under the slots, one round the after
// boss, and a scatter of small plates, each set port and starboard.
function surface(kit, m) {
  const seam = (radius, transform) => kit.put(new THREE.TorusGeometry(radius, 0.011, 3, 44), m.dark, transform);
  const top = CROWN.to + 0.1;
  seam(R * Math.sin(top), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, CY + R * Math.cos(top), 0));
  const aft = Math.asin((STERN.boss + 0.16) / R);
  seam(R * Math.sin(aft), new THREE.Matrix4().setPosition(0, CY, -R * Math.cos(aft)));
  // [a, b, wide, tall, proud], b toward -x, clear of the viewport, the crown, the pylons' roots,
  // the after boss and the lamps.
  const fittings = [
    [1.25, 2.45, 0.10, 0.06, 0.03], [1.60, 2.70, 0.14, 0.06, 0.03], [2.05, 2.45, 0.06, 0.06, 0.05],
    [2.25, 2.10, 0.12, 0.08, 0.03], [2.45, 1.55, 0.10, 0.14, 0.04], [2.10, 0.85, 0.08, 0.12, 0.03],
    [2.40, 0.55, 0.16, 0.06, 0.03], [1.85, 2.95, 0.12, 0.05, 0.03],
  ];
  for (const [a, b, w, h, d] of fittings) {
    for (const s of [-1, 1]) kit.put(new THREE.BoxGeometry(w, h, d * 2), m.plate, onSkin(onBall(R, a, s * b)));
  }
  kit.put(new THREE.BoxGeometry(0.22, 0.12, 0.06), m.plate, onSkin(onBall(R, 2.0, Math.PI)));
}

// The two bolts, hidden until the pilot fires: each a yellow-white core in a green halo, leaving
// its muzzle straight ahead.
function cannons(g, mouths) {
  const core = basic(PAL.core, { fog: false });
  const halo = basic(PAL.laser, { additive: true, opacity: 0.7, fog: false });
  const list = mouths.map((from) => {
    const bolt = new THREE.Group();
    for (const [r, material] of [[SHOT.core, core], [SHOT.halo, halo]]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, false).rotateX(Math.PI / 2), material);
      rod.renderOrder = 2;
      bolt.add(rod);
    }
    place(g, bolt, from.x, from.y, from.z, false);
    bolt.visible = false;
    return { bolt, from };
  });
  return { list, halo };
}

export function build(g, m) {
  // The solar panels: the drawing's near black lifted to read a dark blue-grey with its ridges,
  // cool under every light and never quite black in shade (09, 11, 17); the rim, spars and hubs a touch self-lit, so they stand
  // pale against the panels on the wing's shaded face too (01, 16).
  const skin = std('#9AA6B8', { rough: 0.75, metal: 0 });
  skin.map = canvasTex(560, 680, solarFace);
  skin.color.setRGB(1.1, 1.25, 1.8);
  skin.emissiveMap = skin.map;
  skin.emissive.setRGB(0.15, 0.18, 0.28);
  const frame = m.plate.clone();
  frame.emissive.set('#34363B');
  const kit = batch();
  const parts = ball(g, kit, m);
  for (const side of [-1, 1]) {
    pylon(kit, m, side);
    wing(g, kit, m, side, skin, frame);
  }
  kit.done(g);
  return parts;
}

const DIM = new THREE.Color('#7A1610');     // the stern lamps docked
const BRIGHT = new THREE.Color('#FF3A26');  // and in flight
const lamping = new THREE.Color();

// The stern lamps: dim docked, a touch brighter with a pilot aboard, brightening through the lift
// to a small red point with a faint glow the whole time the ship is flying.
export function engines(parts, drive = {}) {
  const stern = parts?.stern;
  if (!stern) return;
  const phase = drive.phase ?? 'docked';
  let level = 1;
  if (phase === 'docked') level = drive.zone === 'cockpit' ? 0.2 : 0;
  else if (phase === 'lift' || phase === 'land') level = 0.2 + 0.8 * (drive.flight ?? 0);
  if (level === stern.level) return;
  stern.level = level;
  stern.lamp.color.copy(lamping.copy(DIM).lerp(BRIGHT, level));
  for (const halo of stern.glows) halo.material.opacity = 0.55 * level;
}

// The cannons: for SHOT.life seconds after each shot (`since`, in seconds), two parallel bolts run
// out of the muzzles straight ahead, fading as they go; hidden otherwise.
export function guns(parts, since = Infinity) {
  const bolts = parts?.bolts;
  if (!bolts) return;
  const on = since >= 0 && since < SHOT.life;
  for (const { bolt } of bolts.list) bolt.visible = on;
  if (!on) return;
  const head = 0.3 + SHOT.speed * since;
  const tail = Math.max(0, head - SHOT.long);
  for (const { bolt, from } of bolts.list) {
    bolt.position.z = from.z + (head + tail) / 2;
    bolt.scale.z = head - tail;
  }
  bolts.halo.opacity = 0.75 * Math.sqrt(1 - since / SHOT.life);
}
