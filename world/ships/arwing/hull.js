// The Arwing's hull, built from the measurements in plan.js and the solids kit.js lofts from them.
// A broad, deep chisel wedge of a pod, flat on top with hard chines and a raised centre spine, a
// bare grey metal cap over its tip and a small dark opening at its foot where the guns sit; one
// long narrow hexagon of dark blue glass over the seat in a white frame, a short green lamp strip
// at its aft top, hinged there; a white tail fin standing straight up behind it to its crown and
// ending in a spike aft; two tall upright blue blades tight either side of the pod, lozenges
// pointed at both ends, with grey slots along each face; from each blade a narrow swept wing that
// slopes gently down and out, then bends up at the gull kink to a yellow-gold spike trailing aft of
// the tail, three small teeth on its trailing part; a small hexagonal outlet in a pale cowling
// under the fin. White, with grey panel seams; the markings as plain shapes in plain colours (a
// disc either side of the canopy's back half, dashes on the nose's shoulders, a mark on each side
// of the fin); no emblem and no lettering.
//
// It lies flat on the deck on the blunt keels of its blades (plan.js): no gear.
//
// build(g, m) builds it and returns the parts the rest moves; doors(ajar, parts) and canopy(parts)
// swing the canopy (kit.js motion says how far); diffusers(parts, drive) lights the engine with
// what the ship is doing. airframe(g, m, look) is the ship alone, for the flight (burn.js), where it
// is the Arwing seen round the canopy and the wingmen.
import { THREE, std, basic, glow } from '../../../storyboard/rig.js';
import { BURN } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { PAL, batch, motion, canopyTurn, canopyRings, canopyFrame, loftShape, skinRing, skinRings, WELL_RINGS, bladeRing, bladeRings, wingPanel, finShape } from './kit.js';
import { SKIN, SPINE, CAP, HINGE, LAMP, BLADE, WINGS, wingAt, TEETH, TAILFIN, OUTLET, GUN, FAIRING, MARKS } from './plan.js';

const OFF = new THREE.Color('#16202C');             // the engine's outlet, cold
const HOT = new THREE.Color(BURN);

///////////////
// Measures
///////////////

// A row of a table of sections (SKIN, BLADE.rows) at z, each value in line between its neighbours.
export function rowAt(rows, z) {
  const found = rows.findIndex((row) => row[0] > z);
  const i = found < 0 ? rows.length - 1 : Math.max(1, found);
  const [a, b] = [rows[i - 1], rows[i]];
  const k = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  return a.map((v, j) => v + (b[j] - v) * k);
}

// A plain mark laid on the pod's upper flank (between the shoulder chine and the top's edge) at
// [x, , z] on the pilot's left, mirrored to `side`: `geometry` stands along +y and is turned so
// that +y is the flank's outward normal there.
function onFlank(kit, geometry, material, [x, , z], side) {
  const [, , , , , s, ys, t, yt] = rowAt(SKIN, z);
  const u = (s - x) / (s - t);
  const normal = new THREE.Vector2(yt - ys, s - t).normalize();
  const [px, py] = [s + (t - s) * u + normal.x * 0.012, ys + (yt - ys) * u + normal.y * 0.012];
  kit.add(geometry, material, side * px, py, z, 0, 0, -side * Math.atan2(normal.x, normal.y));
}

// A thin band `wide` along z round a closed outline in its section's plane (z = 0).
function seamShape(outline, wide) {
  const v = [];
  const n = outline.length;
  for (let j = 0; j < n; j += 1) {
    const [p, q] = [outline[j], outline[(j + 1) % n]];
    v.push(p[0], p[1], -wide / 2, q[0], q[1], -wide / 2, q[0], q[1], wide / 2, p[0], p[1], -wide / 2, q[0], q[1], wide / 2, p[0], p[1], wide / 2);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  shape.computeVertexNormals();
  return shape;
}

// An outline grown by `k` about the point [cx, cy].
const grown = (outline, k, cx, cy) => outline.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);

///////////////
// The ship
///////////////

// The ship alone, merged by material: pod, nose cap, gun opening, blades, wings, fin, outlet,
// markings, and the canopy on its hinge. `look` may give the canopy's glass (the wingmen's is dark
// and opaque). Returns the canopy's hinge and the outlet (nozzle, also burner: its disc and its
// bloom, cold and unlit on the berth).
export function airframe(g, m, look = {}) {
  const white = m.hull;
  const seam = std(PAL.line, { rough: 0.6 });
  const metal = std(PAL.metal, { rough: 0.35, metal: 0.6 });
  const blade = std(PAL.blade, { rough: 0.4, metal: 0.05 });
  const bladeLine = std(PAL.bladeLine, { rough: 0.5 });
  const slot = std(PAL.slot, { rough: 0.5, metal: 0.3 });
  const spike = std(PAL.spike, { rough: 0.35, metal: 0.4 });
  const orange = std(PAL.orange, { rough: 0.5 });
  const red = std(PAL.mark, { rough: 0.5 });
  const hole = std('#0E1116', { rough: 0.9 });
  const glass = look.glass ?? std(PAL.canopy, { rough: 0.08, metal: 0.55, emissive: '#081A34', ei: 0.4, opacity: 0.86 });
  const kit = batch();
  const none = new THREE.Matrix4();

  // The pod, open over the cockpit well; panel seams round it fore and aft of the well; the grey
  // spine plate down the nose's top; the bare metal cap over the tip; the small fairing under the
  // belly; the dark opening at the foot of the nose where the guns sit.
  kit.put(loftShape(skinRings(), (i, j) => i >= WELL_RINGS[0] && i < WELL_RINGS[1] && (j === 1 || j === 2)), white, none);
  for (const z of [-3.0, 3.9, 5.1, 6.1]) {
    const row = rowAt(SKIN, z);
    kit.put(seamShape(grown(skinRing(row), 1.012, 0, (row[2] + row[8]) / 2), 0.024), seam, new THREE.Matrix4().makeTranslation(0, 0, z));
  }
  for (let i = 6; i + 2 < SKIN.length; i += 1) {
    const [a, b] = [SKIN[i], SKIN[i + 1]];
    kit.bar([0, a[8] + SPINE + 0.012, a[0] + 0.02], [0, b[8] + SPINE * Math.min(1, b[7] / 0.3) + 0.012, Math.min(b[0], CAP)], 0.16, 0.02, m.plate);
  }
  const capRows = [rowAt(SKIN, CAP), ...SKIN.filter((row) => row[0] > CAP)];
  kit.put(loftShape(capRows.map((row) => ({ z: row[0], pts: grown(skinRing(row), 1.03, 0, (row[2] + row[8]) / 2) }))), metal, none);
  kit.add(new THREE.BoxGeometry(GUN.x * 2 + 0.2, 0.12, 0.3), hole, 0, GUN.y + 0.04, GUN.z - 0.08);
  kit.add(new THREE.BoxGeometry(FAIRING.half * 2, FAIRING.low + 0.08, FAIRING.z1 - FAIRING.z0), m.plate, 0, SKIN[4][2] - FAIRING.low / 2 + 0.02, (FAIRING.z0 + FAIRING.z1) / 2);

  for (const side of [-1, 1]) {
    // The blade: a royal blue lozenge, a darker seam round it a little in from each end, and four
    // grey slots along the upper part of each face.
    kit.put(loftShape(bladeRings(side)), blade, none);
    for (const z of [-2.75, 3.2]) {
      const row = rowAt(BLADE.rows, z);
      kit.put(seamShape(grown(bladeRing(row, side), 1.03, side * BLADE.x, row[3]).map(([x, y]) => [x, Math.max(0.01, y)]), 0.03), bladeLine, new THREE.Matrix4().makeTranslation(0, 0, z));
    }
    for (const face of [1, -1]) {
      for (const [z0, z1] of [[-2.35, -1.65], [-1.35, -0.65], [-0.35, 0.35], [0.65, 1.35]]) {
        const ends = [z0, z1].map((z) => {
          const [, w, , ym, yt] = rowAt(BLADE.rows, z);
          const u = 0.42;
          const normal = new THREE.Vector2(yt - ym, w).normalize();
          return [side * BLADE.x + face * (w * (1 - u) + normal.x * 0.02), ym + (yt - ym) * u + normal.y * 0.02, z];
        });
        kit.bar(ends[0], ends[1], 0.06, 0.06, slot);
      }
    }

    // The wing: the inner panel to the gull kink, the outer one bent up from it, the gold spike
    // at the tip; three small square teeth on its trailing part.
    kit.put(wingPanel(WINGS.inner, side), white, none);
    kit.put(wingPanel(WINGS.outer, side), white, none);
    kit.put(wingPanel(WINGS.spike, side), spike, none);
    const [tw, tl, th] = TEETH.size;
    for (const [x, z] of TEETH.at) {
      const { y, thick } = wingAt(x);
      kit.add(new THREE.BoxGeometry(tw, th, tl), m.plate, side * x, y + thick / 2 + th / 2 - 0.02, z);
    }

    // The markings: the disc on the pod's flank beside the canopy's back half, the two dashes on
    // the nose's shoulder, the mark on the fin's face.
    onFlank(kit, new THREE.CylinderGeometry(MARKS.disc.r, MARKS.disc.r, 0.01, 18), orange, MARKS.disc.at, side);
    const [dl, dh] = MARKS.dashes.size;
    for (const at of MARKS.dashes.at) onFlank(kit, new THREE.BoxGeometry(dh, 0.01, dl), orange, at, side);
    const [, fy, fz] = MARKS.fin.at;
    const ys = TAILFIN.outline.map(([, y]) => y);
    const [low, high] = [Math.min(...ys), Math.max(...ys)];
    const half = TAILFIN.root + (TAILFIN.top - TAILFIN.root) * ((fy - low) / (high - low));
    const lean = Math.atan((TAILFIN.root - TAILFIN.top) / (high - low));
    kit.add(new THREE.BoxGeometry(0.01, MARKS.fin.size[1], MARKS.fin.size[0]), red, side * (half + 0.012), fy, fz, 0, 0, side * lean);
  }

  // The tail fin, white, on the centre line.
  kit.put(finShape(), white, none);

  // The engine's outlet under the fin: a pale hexagonal cowling and the dark hexagonal mouth in
  // it; the burner disc deep in the mouth, cold on the berth and lit in flight (diffusers).
  const [ox, oy, oz] = OUTLET.at;
  const mouth = oz - OUTLET.deep + 0.06;
  kit.add(new THREE.CylinderGeometry(OUTLET.cowl, OUTLET.cowl * 1.08, OUTLET.deep, 6).rotateX(Math.PI / 2), m.plate, ox, oy, oz - OUTLET.deep / 2 + 0.06, 0, 0, Math.PI / 6);
  kit.add(new THREE.CylinderGeometry(OUTLET.r, OUTLET.r, 0.02, 6).rotateX(Math.PI / 2), hole, ox, oy, mouth - 0.012, 0, 0, Math.PI / 6);
  kit.done(g, true);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(OUTLET.r * 0.8, OUTLET.r * 0.8, 0.02, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), basic(BURN, { fog: false }));
  disc.position.set(ox, oy, mouth - 0.03);
  disc.material.color.copy(OFF);
  g.add(disc);
  const flame = glow(g, BURN, 3.2, ox, oy, mouth - 0.4, 0);
  const nozzle = { disc, flame };

  // The canopy: one long narrow hexagon of dark blue glass with an open underside, hinged at its
  // aft top; its frame white (kit.js canopyFrame); the green lamp strip across its aft top.
  const canopy = hinge(g, ...HINGE);
  canopy.name = 'arwing-hull-canopy';
  const [hx, hy, hz] = HINGE;
  const top = batch();
  top.put(loftShape(canopyRings(), (i, j) => j === 4), glass, none);
  canopyFrame(top, white, 0, 1.2);
  top.add(new THREE.BoxGeometry(LAMP.wide, 0.03, 0.05), basic(PAL.lamp, { fog: false }), LAMP.at[0] - hx, LAMP.at[1] - hy + 0.02, LAMP.at[2] - hz);
  top.done(canopy, false);
  return { canopy, nozzle, burner: nozzle };
}

///////////////
// Built, and moved
///////////////

// The ship as it lies on its berth, on its blades' keels. The work platform beside it is the
// berth's (berth.js), which arwing.js builds and hands on as parts.stand and parts.gate.
export function build(g, m) {
  const parts = airframe(g, m);
  doors(0, parts);
  return parts;
}

// The canopy at the turn kit.js motion gives it, and the gate's leaf swung in as far as the
// engine has the way in open.
export function canopy(parts) {
  if (parts?.canopy) parts.canopy.rotation.x = canopyTurn();
  if (parts?.gate) parts.gate.rotation.y = (Math.PI / 2) * motion.ajar;
}

// The way in, as the engine opens the "doors" (ajar 0 shut to 1 open, eased) or shuts them: the
// canopy lifts about its back edge, or comes down.
export function doors(ajar, parts) {
  motion.ajar = Math.min(1, Math.max(0, ajar));
  canopy(parts);
}

const burning = new THREE.Color();

// The engine. On the berth the outlet is cold and nothing glows; it lights with the lift, burns
// blue-white in flight, and a boost flares its bloom.
export function diffusers(parts, drive = {}) {
  if (!parts?.burner) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  let power = 0;
  if (phase === 'lift' || phase === 'land') power = flight;
  else if (phase !== 'docked') power = 1;
  const flare = motion.boost;
  const burn = Math.min(1, Math.max(power, 0.7 * flare));
  parts.burner.disc.material.color.copy(burning.copy(OFF).lerp(HOT, burn));
  parts.burner.flame.material.opacity = 0.75 * burn * (1 + 0.4 * flare);
}
