// The way in, aft: the stern ramp, as a tactical transport's is built (refs/anvil/board.md, frames
// 17 to 23, 29, 39). Outside, shut, it is the underside of the upswept tail, a plate stiffened by
// beams; over it the upper door hangs from its hinge under the tail cone. As it opens the upper
// door swings up and forward into the tail on its hinge arms, pushed by its jack, and the ramp
// swings down on its hinge at the sill until its lip rests on the deck, its slope 16.7 degrees, its
// two toe plates folding down flat onto the deck and a thin strut each side drawing out from the lip
// up to the door frame. Its walking face is raised tread panels with cleats between two kerbs, a
// row of hinge pins along its lip. The stern well over it is lined, ribbed and piped, so the open
// stern shows structure and not the sky; the door floods on the frame's upper corners light the
// tread and throw a pool on the deck. The owner walks up its treads and over the sill into the bay.
//
// This file builds both sides of it. Outside, on the hull (stern, lower): the ramp leaf, its toe
// plates and struts, the upper door with its arms and jack, the stern well's lining, the doorway's
// frame with the ramp's hinge fittings, the floods and the pool. Inside, in the room (the area
// 'ramp', in the bay's zone): the sill with its hazard stripe, the doorway's frame and the aft wall
// round it, the shut ramp and the well behind it as the bay sees them while the ramp is up, the
// crew chief's station on the starboard wall (his jump seat facing aft, his panel with the ramp
// lever, the jump lamps' test switch and the intercom handset), the jump lamps over the doorway, red
// to port and green to starboard, and the ramp's lamp. The ramp's leaf, the well and the upper door
// are drawn by the same makers on both sides, so the room's shut ramp is the hull's.
//
// The hull side is in the hull's coordinates; the room side in the room's (plan.js), the hull's
// moved down by DECK.
import { THREE, std, basic, glow, sign, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, RAMP, UPPER, SILL_Z, STERN, LAYOUT, FLOOR, rampTurn, upperTurn, sectionAt, rampLine, DECK } from './plan.js';
import { bin, quad, block, cube, rod, pipe, mesh, hitBox, surfaces, section, hazardEdge, unit, wallPlate, COLOURS, LAMPS, FACE } from './kit.js';

const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (p) => {
  const k = clamp(p);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The crew chief's seat stands mostly over the bay's floor, out of reach of the ramp area's block
// that keeps the feet out of it. The ramp area lays a floor of its own under the seat, so the block
// holds there, with a gap round the seated eye (as the bay's sit-in seats have).
const CHIEF = LAYOUT.chief;
function chiefBlocks() {
  const [bx, bz] = CHIEF.block.at;
  const [hx, hz] = CHIEF.block.half;
  const [ex, ez] = CHIEF.seat;
  const g = 0.06;
  const rect = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2] });
  const [x0, x1, z0, z1] = [bx - hx, bx + hx, bz - hz, bz + hz];
  return {
    floor: { ...rect(x0, x1 + 0.04, z0, z1), y: FLOOR },
    blocks: [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)],
  };
}
const HELD = chiefBlocks();
export const AREAS = PLAN_AREAS.ramp.map((area) => ({
  ...area,
  shapes: [...area.shapes, HELD.floor],
  blocks: [...(area.blocks ?? []).filter((b) => b.at !== CHIEF.block.at), ...HELD.blocks],
}));
export const DOORWAYS = PLAN_DOORWAYS.ramp;

///////////////
// Measures
///////////////

const LONG = RAMP.long;
const WIDE = RAMP.wide / 2;                    // the leaf's half width, kerbs and all
const TREAD = RAMP.half;                       // the tread's half width, inside the kerbs
const THICK = RAMP.thick;
const SINK = 0.03;                             // the leaf's plate under its raised tread panels
const KERB = 0.08;                             // how high the kerbs stand over the tread
const TOE = RAMP.toe;
const TILT = RAMP.tilt;
const FRAME = LAYOUT.frame;                    // the doorway's inner faces: half width, height, depth
const BAND = 0.12;                             // the frame's width round the cut corners
const HULL_FRAME = 0.1;                        // how far aft of the sill the frame's face stands outside
const STRUT_TOP = [1.5, 2.66, -7.95];          // where each strut meets the door frame, in the hull (port; x mirrored)
const STRUT_FOOT = [1.51, 0.1, -LONG + 0.12];  // and its lug on the kerb at the lip, in the ramp's hinge frame
const JACK_TOP = [0, 3.86, -7.05];             // the upper door's jack on the well's ceiling, in the hull
const JACK_FOOT = [0, -0.5, 0.05];             // and on the door's inner face, in its hinge frame
const FLOOD = '#FFF1D6';
const FLOOD_OFF = '#4A463C';
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// A point given in a hinge's frame (x across, y and z turned about x by `turn`), in its parent's.
const swung = ([hx, hy, hz], turn, [x, y, z]) => [hx + x, hy + y * Math.cos(turn) - z * Math.sin(turn), hz + y * Math.sin(turn) + z * Math.cos(turn)];

// The doorway's opening as the bay sees it, in the room, [x, y] round from the port foot over the
// top to the starboard foot: the frame's half width and height, its upper corners cut along the
// bay's wall where it leans in to the ceiling, a frame's width inside it.
const OPENING = (() => {
  const ring = section(SILL_Z, { inset: 0.3, split: 1 }).points;
  const [s, r] = [ring[2], ring[3]];
  const d = unit([r[0] - s[0], r[1] - s[1], 0]);
  const n = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
  const p = [s[0] + BAND * n[0], s[1] + BAND * n[1]];
  const [h, top] = [FRAME.half, FRAME.high];
  const ya = p[1] + ((h - p[0]) / d[0]) * d[1];
  const xb = p[0] + ((top - p[1]) / d[1]) * d[0];
  if (!(ya < top && xb < h && xb > 0)) return [[h, 0], [h, top], [-h, top], [-h, 0]];
  return [[h, 0], [h, ya], [xb, top], [-xb, top], [-h, ya], [-h, 0]];
})();

///////////////
// Makers both sides share
///////////////

// One flat face through an outline of [x, y] points at z, facing +z (1) or -z (-1).
function flat(into, outline, z, facing) {
  const tris = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [a, b, c] of tris) {
    const p = [a, b, c].map((k) => [outline[k][0], outline[k][1], z]);
    const turn = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
    for (const k of turn * facing >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...p[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(p[k][0], p[k][1]);
    }
  }
}

// A frame's face: the band between an outer outline (from its port foot over to its starboard foot)
// and the opening inside it, open at the foot; `dy` moves the opening up.
function band(outer, dy = 0) {
  const [left, right] = [outer[0][1], outer[outer.length - 1][1]];
  const inner = OPENING.map(([x, y], i) => [x, i === 0 ? left : i === OPENING.length - 1 ? right : y + dy]).reverse();
  return [...outer, ...inner];
}

// The opening's sides and top, each as its ends a and b, its run d and the way into the opening n.
function edges(dy = 0) {
  const out = [];
  for (let i = 0; i < OPENING.length - 1; i += 1) {
    const [a, b] = [OPENING[i], OPENING[i + 1]];
    const d = unit([b[0] - a[0], b[1] - a[1], 0]);
    out.push({ a: [a[0], a[1] + dy], b: [b[0], b[1] + dy], d, n: [-d[1], d[0], 0] });
  }
  return out;
}

// The ramp's leaf in its hinge's frame: x across, its walking face at y = 0 looking up when it is
// down, running aft along -z from the hinge to its lip at -LONG. `b` holds a heap for each surface:
// base (the plate), tread (the raised panels), bar (cleats and rails), kerb, pin (hinge knuckles,
// lugs), and under (the stiffened underside, left out when `under` is false).
function leaf(b, { under = true } = {}) {
  // The plate, its top under the panels.
  block(b.base, [0, -(SINK + THICK) / 2, -LONG / 2], AX, [WIDE, (THICK - SINK) / 2, LONG / 2], under ? [] : ['-v']);
  // The raised tread panels: three lanes, each in three lengths, the centre lane narrower.
  const lanes = [[-TREAD + 0.02, -0.36], [-0.31, 0.31], [0.36, TREAD - 0.02]];
  const cuts = [0.08, 1.12, 2.16, LONG - 0.14];
  for (const [x0, x1] of lanes) {
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const [z0, z1] = [-cuts[i] - 0.02, -cuts[i + 1] + 0.02];
      block(b.tread, [(x0 + x1) / 2, -SINK / 2, (z0 + z1) / 2], AX, [(x1 - x0) / 2, SINK / 2, (z0 - z1) / 2], ['-v']);
    }
  }
  // Cleats across the outer lanes; two rails down the centre lane.
  for (let k = 0; k < 10; k += 1) {
    const z = -(0.24 + k * 0.3);
    for (const [x0, x1] of [lanes[0], lanes[2]]) block(b.bar, [(x0 + x1) / 2, 0.006, z], AX, [(x1 - x0) / 2 - 0.05, 0.006, 0.02], ['-v']);
  }
  for (const x of [-0.18, 0.18]) block(b.bar, [x, 0.008, -LONG / 2], AX, [0.025, 0.008, LONG / 2 - 0.12], ['-v']);
  // The kerbs either side, stepping down at the lip; a lug on each for its strut.
  for (const side of [-1, 1]) {
    const x = side * (TREAD + (WIDE - TREAD) / 2);
    block(b.kerb, [x, (KERB - SINK) / 2, -LONG / 2 + 0.1], AX, [(WIDE - TREAD) / 2, (KERB + SINK) / 2, LONG / 2 - 0.1], ['-v']);
    block(b.kerb, [x, -SINK / 2, -LONG + 0.1], AX, [(WIDE - TREAD) / 2, SINK / 2, 0.1], ['-v']);
    cube(b.pin, 0.07, 0.06, 0.1, side * STRUT_FOOT[0], STRUT_FOOT[1], STRUT_FOOT[2]);
  }
  // The lip's beam across the end, under the face.
  block(b.base, [0, -(SINK + THICK + 0.06) / 2, -LONG + 0.08], AX, [WIDE - 0.02, (THICK + 0.06 - SINK) / 2, 0.09], ['+v']);
  // The row of hinge pins along the lip that the toe plates hang from.
  for (let i = 0; i < 10; i += 1) {
    const x = -TREAD + 0.1 + (i * (2 * TREAD - 0.2)) / 9;
    rod(b.pin, [x - 0.1, -0.02, -LONG], [x + 0.1, -0.02, -LONG], 0.028, 6);
  }
  // The knuckles of its hinge at the sill, between the frame's own.
  for (const [x0, x1] of [[-WIDE + 0.06, -1.08], [-0.3, 0.3], [1.08, WIDE - 0.06]]) rod(b.pin, [x0, -0.06, 0], [x1, -0.06, 0], 0.05, 6);
  if (!under) return;
  // The underside: beams along it and across it.
  for (const x of [-1.35, -0.6, 0.6, 1.35]) block(b.under, [x, -THICK - 0.03, -LONG / 2], AX, [0.04, 0.03, LONG / 2 - 0.2], ['+v']);
  for (const z of [-1.1, -2.2]) block(b.under, [0, -THICK - 0.025, z], AX, [WIDE - 0.1, 0.025, 0.04], ['+v']);
}

// The two toe plates in their hinge's frame at the lip: flat plates running on aft (-z) from the
// pins, each with two cleats.
function toes(into) {
  for (const side of [-1, 1]) {
    const [x0, x1] = side > 0 ? [0.08, TREAD] : [-TREAD, -0.08];
    block(into, [(x0 + x1) / 2, 0.007, -TOE / 2], AX, [(x1 - x0) / 2, 0.012, TOE / 2], []);
    for (const z of [-0.1, -0.21]) block(into, [(x0 + x1) / 2, 0.023, z], AX, [(x1 - x0) / 2 - 0.05, 0.004, 0.012], ['-v']);
  }
}

// Soft parts for what the hand and the eye meet close to: a box with its edges rounded to `r`, a
// stuffed pad, a domed button and a woven strap, each put in a heap as the kit's own parts are.
function soft(into, w, h, d, x, y, z, r, steps = 2) {
  const { position, normal } = roundedBox(w, h, d, r, steps).attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0.5, 0.5);
  }
}

// A pad as wide, high and deep as the box it fills, its sides swollen and its corners full.
const power = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function pad(into, w, h, d, x, y, z, e = 0.4, round = 32, tall = 16) {
  const at = (i, j) => {
    const [a, b] = [(i / round) * 2 * PI, (j / tall - 0.5) * PI];
    const way = (k) => [power(Math.cos(b), k) * power(Math.cos(a), k), power(Math.sin(b), k), power(Math.cos(b), k) * power(Math.sin(a), k)];
    const [p, n] = [way(e), way(2 - e)];
    return [[x + (p[0] * w) / 2, y + (p[1] * h) / 2, z + (p[2] * d) / 2], unit([n[0] / w, n[1] / h, n[2] / d])];
  };
  for (let i = 0; i < round; i += 1) {
    for (let j = 0; j < tall; j += 1) {
      const c = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      for (const k of [...(j ? [0, 1, 3] : []), ...(j < tall - 1 || !j ? [1, 2, 3] : [])]) {
        into.position.push(...c[k][0]);
        into.normal.push(...c[k][1]);
        into.uv.push(0.5, 0.5);
      }
    }
  }
}

// A dome of `radius` standing `high` off a face looking along `n`, stretched to `wide` across.
function dome(into, c, n, radius, high, { wide = 1, sides = 20, rings = 4, shade = null } = {}) {
  const across = unit(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : cross([0, 1, 0], n));
  const up = cross(n, across);
  const at = (i, j) => {
    const [a, b] = [(i / sides) * 2 * PI, (j / rings) * (PI / 2)];
    const [s, h] = [Math.cos(b) * radius, Math.sin(b) * high];
    const way = [Math.cos(a) * s * wide, Math.sin(a) * s];
    const lean = [(Math.cos(a) * Math.cos(b)) / (radius * wide), (Math.sin(a) * Math.cos(b)) / radius, Math.sin(b) / high];
    return [[0, 1, 2].map((k) => c[k] + across[k] * way[0] + up[k] * way[1] + n[k] * h), unit([0, 1, 2].map((k) => across[k] * lean[0] + up[k] * lean[1] + n[k] * lean[2])), j / rings];
  };
  for (let i = 0; i < sides; i += 1) {
    for (let j = 0; j < rings; j += 1) {
      const p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const k of j < rings - 1 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        into.position.push(...p[k][0]);
        into.normal.push(...p[k][1]);
        into.uv.push(0.5, 0.5);
        if (shade) into.color.push(...Array(3).fill(shade(p[k][2])));
      }
    }
  }
}

// A strap laid along a run of points, `half` its width to either side along `wide`, thin, its edges
// rolled, seen from both sides.
function strap(into, points, wide, half, thick = 0.0022) {
  const rim = [[1, 0], [0.88, 1], [-0.88, 1], [-1, 0], [-0.88, -1], [0.88, -1]];
  const rings = points.map((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], wide));
    return rim.map(([u, v]) => [[0, 1, 2].map((k) => p[k] + wide[k] * half * u + n[k] * thick * v), unit([0, 1, 2].map((k) => n[k] * v + wide[k] * (v ? 0.25 * Math.sign(u) : u)))]);
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < rim.length; k += 1) {
      const l = (k + 1) % rim.length;
      const c = [rings[i][k], rings[i][l], rings[i + 1][l], rings[i + 1][k]];
      quad(into, c.map(([p]) => p), unit([0, 1, 2].map((d) => c[0][1][d] + c[1][1][d])), undefined, c.map(([, n]) => n));
    }
  }
}
const curved = (points, steps) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(steps).map((p) => p.toArray());

// Webbing woven over a frame: `m` straps along `u` and `n` along `v` from the corner `o`, over and
// under each other along the face's way out `w`, the middle hanging `sag` behind it.
function weave(into, o, u, v, w, [long, tall], [m, n], sag) {
  const at = (a, b, lift) => [0, 1, 2].map((k) => o[k] + u[k] * long * a + v[k] * tall * b + w[k] * (lift - sag * 16 * a * (1 - a) * b * (1 - b)));
  const run = (count, along) => {
    const stops = [0, 1];
    for (let i = 0; i < count; i += 1) stops.push((i + 0.5) / count, ...(i ? [i / count] : []));
    return stops.sort((a, b) => a - b).map((s) => [s, (s * count) % 1 === 0 ? 0 : (Math.floor(s * count) + along) % 2 ? 0.0032 : -0.0032]);
  };
  for (let i = 0; i < m; i += 1) strap(into, run(n, i).map(([s, lift]) => at(s, (i + 0.5) / m, lift)), v, (tall / m) * 0.46);
  for (let i = 0; i < n; i += 1) strap(into, run(m, i + 1).map(([s, lift]) => at((i + 0.5) / n, s, lift)), u, (long / n) * 0.46);
}

// The photographed grain laid over what this file makes for itself: worked hard, as the kit's own.
const WORN = { ship: 'anvil', room: 'room', ahead: 0, scale: 1.2, grime: 0.4, chips: 0, relief: 0.25, spread: 0.2, dirt: '#24231C', bare: '#8E938C' };
const FACED = { ...WORN, set: 'plastic', setScale: 0.4, setStrength: [1, 3, 1.4], grime: 0.15, relief: 0.1, fill: 4 };

// A placard or a stencil painted on: lit by the room's lamps, not from within.
function painted(made) {
  const { map, transparent } = made.material;
  made.material.dispose();
  made.material = std('#FFFFFF', { rough: 0.6, metal: 0.1, flat: false });
  Object.assign(made.material, { map, transparent, depthWrite: !transparent });
  wear(made.material, FACED);
  return made;
}

// What the door floods light on the hull, each worn in its grain, and how much of the floods' light it
// takes as they come on: it comes in through the wear's fill, so it lies on the relief and the grime.
const FLOODED = {
  tread: { fill: 6, how: { set: 'plate', setScale: 0.5, setStrength: [0.7, 1.8, 0.8], chips: 0.02 } },
  plate: { fill: 3, how: { set: 'painted', setScale: 0.9, setStrength: [0.02, 0.7, 0.3], chips: 0.02 } },
  primer: { fill: 3, how: { set: 'panels', setScale: 1.6, setStrength: [0.18, 0.7, 0.6], low: 0.3 } },
  ribs: { fill: 3, how: { set: 'painted', setScale: 1.1, setStrength: [0.035, 0.5, 0.15], chips: 0.008 } },
};
function floodlit(name, material) {
  material.flatShading = false;
  material.emissive.set('#000000');
  material.emissiveMap = null;
  return wear(material, { ...WORN, tint: FLOOD, ...FLOODED[name].how });
}
function flood(name, material, lit) {
  const finish = material?.userData.wear?.wearFinish;                // none at the lowest graphics level, where nothing is worn
  if (finish) finish.value.w = 1 + (FLOODED[name].fill - 1) * lit;
}

// The stern well's section at z in the hull: from the port wall's foot (on the shut ramp's line) up
// the wall, over the ceiling and down the starboard wall, `inset` inside its lining.
function wellRing(z, inset = 0) {
  const s = sectionAt(z);
  const low = rampLine(z) + 0.05;
  const x = WIDE - 0.05 - inset;
  const port = [[x, low], [x, Math.max(low + 0.1, s.shoulder[0] - 0.12 - inset)], [s.roof[1] - 0.08 - inset, s.roof[0] - 0.1 - inset]];
  return [...port, ...port.slice().reverse().map(([px, py]) => [-px, py])];
}

// The stern well inside the tail, from the sill aft to the upper door's hinge, `dy` up: its lining
// facing in (b.lining), ribs round it and stringers along it (b.rib), pipes and a cable run down each
// wall (b.pipe), its end over the door's hinge, and the brackets the struts and the jack hang from.
function well(b, dy = 0) {
  const steps = 8;
  const at = (z, inset = 0) => wellRing(z, inset).map(([x, y]) => [x, y + dy]);
  const zAt = (i) => SILL_Z + ((STERN.end - SILL_Z) * i) / steps;
  for (let i = 0; i < steps; i += 1) {
    const [z0, z1] = [zAt(i), zAt(i + 1)];
    const [a, c] = [at(z0), at(z1)];
    for (let k = 0; k < a.length - 1; k += 1) {
      const d = [a[k + 1][0] - a[k][0], a[k + 1][1] - a[k][1]];
      quad(b.lining, [[...a[k], z0], [...c[k], z1], [...c[k + 1], z1], [...a[k + 1], z0]], unit([-d[1], d[0], 0]));
    }
  }
  // Ribs round it: a band standing in from the lining on each facet.
  for (const z of [-5.75, -6.45, -7.15, -7.85]) {
    const ring = at(z, 0.035);
    for (let k = 0; k < ring.length - 1; k += 1) {
      const [p, q] = [ring[k], ring[k + 1]];
      const d = unit([q[0] - p[0], q[1] - p[1], 0]);
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      block(b.rib, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z], [d, [-d[1], d[0], 0], [0, 0, 1]], [long / 2, 0.035, 0.045], ['-v', '+u', '-u']);
    }
  }
  // A stringer down each wall, two pipes and a cable run under it; two stringers along the ceiling.
  const [zf, za] = [SILL_Z - 0.05, STERN.end + 0.05];
  const [fore, aft] = [at(zf), at(za)];
  for (const side of [-1, 1]) {
    const [foot, high] = side > 0 ? [0, 1] : [fore.length - 1, fore.length - 2];
    const x = fore[foot][0] - side * 0.03;
    const top = [fore[high][1], aft[high][1]];
    const along = unit([0, top[1] - top[0], za - zf]);
    block(b.rib, [x, (top[0] + top[1]) / 2 - 0.32, (zf + za) / 2], [[1, 0, 0], unit(cross(along, [1, 0, 0])), along], [0.03, 0.04, Math.hypot(top[1] - top[0], za - zf) / 2], [side > 0 ? '+u' : '-u']);
    pipe(b.pipe, [[x - side * 0.05, top[0] - 0.12, zf], [x - side * 0.05, top[1] - 0.12, za]], 0.025, 6);
    pipe(b.pipe, [[x - side * 0.05, top[0] - 0.5, zf], [x - side * 0.05, top[1] - 0.5, za]], 0.018, 6);
    pipe(b.pipe, [[x - side * 0.04, top[0] - 0.62, zf], [x - side * 0.04, top[1] - 0.62, za]], 0.03, 5);
  }
  const roof = [fore[2][1], aft[2][1]];
  for (const x of [-0.45, 0.45]) block(b.rib, [x, (roof[0] + roof[1]) / 2 - 0.035, (zf + za) / 2], [[1, 0, 0], [0, 1, 0], unit([0, roof[1] - roof[0], za - zf])], [0.035, 0.035, Math.hypot(roof[1] - roof[0], za - zf) / 2], ['+v']);
  // The well's end over the upper door's hinge, facing forward.
  const end = at(STERN.end);
  const low = UPPER.hinge[1] + dy - 0.04;
  for (const [i, j] of [[1, 2], [2, 3], [3, 4]]) quad(b.lining, [[end[i][0], low, STERN.end], [end[i][0], end[i][1], STERN.end], [end[j][0], end[j][1], STERN.end], [end[j][0], low, STERN.end]], [0, 0, 1]);
  // The jack's bracket on the ceiling; each strut's bracket on the wall at the door frame.
  cube(b.rib, 0.16, 0.06, 0.14, JACK_TOP[0], JACK_TOP[1] + dy + 0.03, JACK_TOP[2]);
  for (const side of [-1, 1]) cube(b.rib, 0.06, 0.1, 0.1, side * (STRUT_TOP[0] + 0.02), STRUT_TOP[1] + dy + 0.02, STRUT_TOP[2]);
}

// The upper door in its hinge's frame: hanging along -y from its top edge to the shut ramp's lip,
// its outer skin to -z (b.skin), its inner face to +z (b.inner) with stiffeners across and down it
// (b.rib), its hinge knuckles, the two hinge arms on its inner face and the jack's lug (b.pin).
// The upper door's outer skin as seen from the deck: its panel lines along and across, rivet rows
// beside them, the doublers under its hinge arms and a jacking pad.
function doorLines(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30, 33, 29, 0.85)';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  for (const k of [0.3, 0.7]) {
    pen.beginPath();
    pen.moveTo(k * w, 3);
    pen.lineTo(k * w, h - 3);
    pen.stroke();
  }
  for (const k of [0.34, 0.66]) {
    pen.beginPath();
    pen.moveTo(3, k * h);
    pen.lineTo(w - 3, k * h);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(30, 33, 29, 0.7)';
  for (const k of [0.3, 0.7]) for (let y = 10; y < h - 6; y += 9) pen.fillRect(k * w + 5, y, 2, 2);
  for (const k of [0.34, 0.66]) for (let x = 10; x < w - 6; x += 9) pen.fillRect(x, k * h + 5, 2, 2);
  pen.fillStyle = 'rgba(52, 56, 50, 0.6)';
  for (const k of [0.12, 0.88]) pen.fillRect(k * w - 10, 3, 20, h * 0.3);
  pen.strokeRect(w / 2 - 14, h * 0.48, 28, 18);
}

function door(b) {
  const half = WIDE - 0.08;
  const long = UPPER.long;
  if (b.skin) block(b.skin, [0, -long / 2, -0.02], AX, [half, long / 2, 0.02], ['+w']);
  block(b.inner, [0, -long / 2, 0.02], AX, [half, long / 2, 0.02], ['-w']);
  for (const y of [-0.22, -0.48, -0.74]) block(b.rib, [0, y, 0.06], AX, [half - 0.1, 0.025, 0.025], ['-w']);
  for (const x of [-0.95, 0, 0.95]) block(b.rib, [x, -long / 2, 0.065], AX, [0.025, long / 2 - 0.06, 0.03], ['-w']);
  for (const [x0, x1] of [[-half + 0.1, -0.7], [-0.2, 0.2], [0.7, half - 0.1]]) rod(b.pin, [x0, 0, 0.02], [x1, 0, 0.02], 0.04, 6);
  for (const x of [-1.2, 1.2]) pipe(b.pin, [[x, 0.02, 0.06], [x, -0.12, 0.2], [x, -0.42, 0.12], [x, -0.58, 0.06]], 0.03, 6);
  cube(b.pin, 0.1, 0.08, 0.06, JACK_FOOT[0], JACK_FOOT[1], JACK_FOOT[2] + 0.03);
}

///////////////
// Outside: the stern
///////////////

// A rod of unit length up +y from its foot, set between two points each time it is placed (span).
const ROD = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
const UPWARD = new THREE.Vector3(0, 1, 0);
const LINE = new THREE.Vector3();
function bar(parent, radius, material, name) {
  const made = new THREE.Mesh(ROD, material);
  made.name = name;
  made.userData.radius = radius;
  made.scale.set(radius, 1, radius);
  parent.add(made);
  return made;
}
function span(made, a, b, most = Infinity) {
  LINE.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const long = LINE.length();
  made.position.set(...a);
  if (long > 1e-6) made.quaternion.setFromUnitVectors(UPWARD, LINE.multiplyScalar(1 / long));
  made.scale.set(made.userData.radius, Math.max(1e-3, Math.min(long, most)), made.userData.radius);
  return long;
}

// One metre of the stern well's lining, as the open stern shows it (frame 21): primer plate in
// panels, each with a lightening hole flanged round its edge, rivet rows on the seams, a cable
// clipped along, grime low. Mapped in metres (kit.js mesh).
function wellPlate(pen, w, h) {
  wallPlate(pen, w, h, '#5F6A59');
  pen.fillStyle = 'rgba(16, 18, 14, 0.55)';
  pen.fillRect(0, h * 0.5 - 2, w, 4);
  pen.fillRect(w * 0.5 - 2, 0, 4, h);
  for (const [u, v] of [[0.25, 0.25], [0.75, 0.75]]) {
    const [x, y, r] = [w * u, h * v, w * 0.13];
    pen.fillStyle = '#7C8775';
    pen.beginPath();
    pen.ellipse(x, y, r + 7, r * 0.72 + 7, 0, 0, 2 * PI);
    pen.fill();
    pen.fillStyle = '#121410';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.72, 0, 0, 2 * PI);
    pen.fill();
    pen.fillStyle = 'rgba(150, 160, 140, 0.35)';
    pen.beginPath();
    pen.ellipse(x - r * 0.25, y + r * 0.2, r * 0.45, r * 0.22, 0, 0, 2 * PI);
    pen.fill();
  }
  for (const [u, v] of [[0.75, 0.25], [0.25, 0.75]]) {
    pen.fillStyle = '#3E453A';
    pen.fillRect(w * u - w * 0.12, h * v - h * 0.08, w * 0.24, h * 0.16);
    pen.fillStyle = '#C9A21E';
    pen.fillRect(w * u - w * 0.1, h * v - h * 0.05, w * 0.2, h * 0.025);
  }
  pen.fillStyle = 'rgba(214, 220, 204, 0.4)';
  for (let k = 0; k < 16; k += 1) {
    pen.beginPath();
    pen.arc(((k + 0.5) * w) / 16, h * 0.5 - 7, 2, 0, 2 * PI);
    pen.arc(w * 0.5 + 7, ((k + 0.5) * h) / 16, 2, 0, 2 * PI);
    pen.fill();
  }
  pen.strokeStyle = '#1C1E1A';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(0, h * 0.42);
  pen.bezierCurveTo(w * 0.3, h * 0.44, w * 0.6, h * 0.4, w, h * 0.42);
  pen.stroke();
  for (const u of [0.15, 0.6]) {
    pen.fillStyle = '#9AA092';
    pen.fillRect(w * u, h * 0.42 - 6, 8, 12);
  }
}
let wellMap = null;
function lining() {
  wellMap ??= (() => {
    const map = canvasTex(256, 256, wellPlate);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  })();
  const material = std('#FFFFFF', { rough: 0.8, metal: 0.15, flat: false });
  material.map = wellMap;
  material.userData.metrePlate = true;
  return material;
}

// The light the floods throw on the deck: a soft oval, brightest at the ramp's foot.
let poolMap = null;
function pool() {
  poolMap ??= canvasTex(128, 128, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.45);
    r.addColorStop(0, 'rgba(255,241,214,0.9)');
    r.addColorStop(0.45, 'rgba(255,236,200,0.35)');
    r.addColorStop(1, 'rgba(255,236,200,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  });
  const material = basic(FLOOD, { opacity: 0, additive: true });
  material.map = poolMap;
  return material;
}

// NO STEP, twice, stencilled along a strip in `ink`.
const noStep = (ink) => (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  for (const u of [0.25, 0.75]) {
    pen.font = fitFont(pen, 'NO STEP', w * 0.4, h * 0.82, FACE, 700);
    pen.fillText('NO STEP', w * u, h / 2);
  }
};

// The ramp, the upper door, the well, the frame and the floods on the hull. Returns { ramp, upper,
// floods, sternKit }: what lower() moves.
export function stern(g, m, made = null, paints = null) {
  if (made) return modelStern(g, made, paints);
  const plate = m.plate;
  const tread = floodlit('tread', std('#33362F', { rough: 0.95, metal: 0.1 }));
  const metal = std('#7C817A', { rough: 0.45, metal: 0.6 });
  const steel = std('#B9BDB4', { rough: 0.3, metal: 0.75, flat: false });
  // The shut ramp's underside and the upper door's skin face the deck: lit a little from within so
  // they read as painted plate from the porch, not as a black hole under the tail.
  const under = m.plate.clone();
  under.emissive.copy(m.plate.color).multiplyScalar(0.34);
  const skin = m.hull.clone();
  skin.emissive.copy(m.hull.color).multiplyScalar(0.55);
  const primer = floodlit('primer', lining());
  const ribs = floodlit('ribs', std(COLOURS.rib, { rough: 0.7, metal: 0.35 }));
  const pipes = std('#8A8E86', { rough: 0.5, metal: 0.4, flat: false });
  const frame = std('#5A6157', { rough: 0.7, metal: 0.35 });
  const lens = basic(FLOOD_OFF);

  // The ramp leaf on its hinge at the sill, its toe plates on their pins at the lip.
  const ramp = hinge(g, ...RAMP.hinge);
  ramp.name = 'anvil-ramp';
  const leafBins = { base: bin(), tread: bin(), bar: bin(), kerb: bin(), pin: bin(), under: bin() };
  leaf(leafBins);
  const leafMats = { base: plate, tread, bar: metal, kerb: plate, pin: m.dark, under };
  for (const [name, into] of Object.entries(leafBins)) mesh(ramp, into, leafMats[name], `anvil-ramp-${name}`);
  const toe = new THREE.Group();
  toe.name = 'anvil-ramp-toes';
  toe.position.set(0, 0, -LONG);
  ramp.add(toe);
  const toeBin = bin();
  toes(toeBin);
  mesh(toe, toeBin, plate, 'anvil-ramp-toe-plates');

  // The upper door on its hinge under the tail cone, NO STEP along its lower edge.
  const upper = hinge(g, ...UPPER.hinge);
  upper.name = 'anvil-upper-door';
  const doorBins = { skin: bin(), inner: bin(), rib: bin(), pin: bin() };
  door(doorBins);
  const doorMats = { skin, inner: plate, rib: ribs, pin: m.dark };
  for (const [name, into] of Object.entries(doorBins)) mesh(upper, into, doorMats[name], `anvil-upper-${name}`);
  sign(upper, 1.6, 0.1, noStep('rgba(28, 30, 26, 0.85)'), { y: -UPPER.long + 0.1, z: -0.042, ry: PI, ppm: 160, transparent: true });
  // Its skin's panel lines and rivet rows, and the hinge arms' doublers, so the raised door keeps its
  // form from the porch (frame 17).
  sign(upper, 2 * (WIDE - 0.08), UPPER.long - 0.04, doorLines, { y: -UPPER.long / 2, z: -0.0415, ry: PI, ppm: 90, transparent: true });

  // The well inside the tail and its ceiling lamp's plate; the doorway's frame round the sill, its
  // inner faces; the fittings the ramp's hinge turns in and its pin.
  const wellBins = { lining: bin(), rib: bin(), pipe: bin() };
  well(wellBins);
  const ceiling = sectionAt(-6.4).roof[0] - 0.13;
  quad(wellBins.rib, [[-0.2, ceiling, -6.2], [0.2, ceiling, -6.2], [0.2, ceiling, -6.6], [-0.2, ceiling, -6.6]], [0, -1, 0]);
  const frameBins = { frame: bin(), pin: bin() };
  flat(frameBins.frame, band(wellRing(SILL_Z), DECK), SILL_Z - HULL_FRAME, -1);
  for (const { a, b, n } of edges(DECK)) quad(frameBins.frame, [[...a, SILL_Z - HULL_FRAME], [...b, SILL_Z - HULL_FRAME], [...b, SILL_Z], [...a, SILL_Z]], n);
  for (const x of [-0.69, 0.69]) block(frameBins.pin, [x, DECK - 0.09, SILL_Z - 0.02], AX, [0.34, 0.07, 0.06], ['+v']);
  rod(frameBins.pin, [-WIDE + 0.04, DECK - 0.06, SILL_Z], [WIDE - 0.04, DECK - 0.06, SILL_Z], 0.022, 6);
  // The floods on the frame's upper corners, aimed down the ramp, and their lenses with the well
  // lamp's in a mesh of their own, lit while the doors are open.
  const floods = [];
  const lenses = bin();
  for (const [x, y] of LAYOUT.floods) {
    const [fx, fy, fz] = [x, y + DECK, SILL_Z - HULL_FRAME - 0.07];
    block(frameBins.pin, [fx, fy, fz], [[1, 0, 0], unit([0, 1, 0.45]), unit([0, -0.45, 1])], [0.11, 0.065, 0.07], ['-w']);
    quad(lenses, [[fx - 0.08, fy - 0.075, fz - 0.05], [fx + 0.08, fy - 0.075, fz - 0.05], [fx + 0.08, fy + 0.015, fz - 0.09], [fx - 0.08, fy + 0.015, fz - 0.09]], unit([0, -0.45, -1]));
    floods.push(glow(g, FLOOD, 0.9, fx, fy - 0.05, fz - 0.14, 0));
  }
  quad(lenses, [[-0.16, ceiling - 0.005, -6.24], [0.16, ceiling - 0.005, -6.24], [0.16, ceiling - 0.005, -6.56], [-0.16, ceiling - 0.005, -6.56]], [0, -1, 0]);
  const wellMats = { lining: primer, rib: ribs, pipe: pipes };
  for (const [name, into] of Object.entries(wellBins)) mesh(g, into, wellMats[name], `anvil-stern-well-${name}`);
  mesh(g, frameBins.frame, frame, 'anvil-stern-frame');
  mesh(g, frameBins.pin, m.dark, 'anvil-stern-fittings');
  mesh(g, lenses, lens, 'anvil-stern-lenses');

  // The struts, each drawn out of its sleeve; the upper door's jack, a barrel and its rod.
  const struts = [-1, 1].map((side) => ({
    side,
    sleeve: bar(g, 0.03, metal, 'anvil-ramp-strut-sleeve'),
    rod: bar(g, 0.016, steel, 'anvil-ramp-strut'),
  }));
  const jack = { barrel: bar(g, 0.045, metal, 'anvil-upper-jack'), rod: bar(g, 0.022, steel, 'anvil-upper-jack-rod') };

  // The pool the floods throw on the deck at the ramp's foot.
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), pool());
  spill.rotation.x = -PI / 2;
  spill.position.set(0, 0.012, RAMP.foot - 0.9);                     // under the toe plates' tops, so it lights the deck and not them
  spill.name = 'anvil-ramp-pool';
  spill.renderOrder = 2;
  g.add(spill);

  const parts = { ramp, upper, floods, sternKit: { toe, struts, jack, spill, tread, primer, ribs, lens } };
  lower(parts, 0);
  return parts;
}

// The stern from the model: the ramp, its toe plates and the upper door are its nodes, the well, its
// ribs and the floods' lenses its paints; the struts, the jack, the floods' glows and the pool are
// the page's. The ramp's tread is lit by the meshes under its node, not by the paint (the side
// steps share it).
function modelStern(g, made, paints) {
  const metal = std('#7C817A', { rough: 0.45, metal: 0.6 });
  const steel = std('#B9BDB4', { rough: 0.3, metal: 0.75, flat: false });
  // The ramp and the upper door each ride in a hinge on the node's pivot, the node turned back by its
  // shut angle inside it: the hinge's frame is today's (the ramp along -z, the door hanging down -y),
  // so lower() turns it as it always did and the door's markings sit on the door.
  const hinged = (node, shut, name) => {
    const hinge = new THREE.Group();
    hinge.name = name;
    hinge.position.copy(node.position);
    node.parent.add(hinge);
    hinge.add(node);
    node.position.set(0, 0, 0);
    node.rotation.x = -shut;
    return hinge;
  };
  const ramp = hinged(made.nodes.ramp, RAMP.shut, 'anvil-ramp-hinge');
  const upper = hinged(made.nodes.upper_door, UPPER.shut, 'anvil-upper-hinge');
  const toe = made.nodes.ramp_toes;
  // The model draws each paint in a copy of its own (hullglb.js), told by its colour. What the floods
  // light is worn in copies for the stern alone: the side steps and the body wear the same paints.
  const drawnIn = (paint) => (child) => child.material.name === 'paint' && child.material.color.equals(paint.color);
  const own = (name, root, is) => {
    const meshes = [];
    root.traverse((child) => {
      if (child.isMesh && is(child)) meshes.push(child);
    });
    const worn = meshes.length ? floodlit(name, meshes[0].material.clone()) : null;
    for (const child of meshes) child.material = worn;
    return worn;
  };
  const lit = {
    tread: own('tread', ramp, drawnIn(paints.tread)),
    plate: own('plate', ramp, (child) => child.name === 'anvil-hull-plate'),
    primer: own('primer', g, drawnIn(paints.primer)),
    ribs: own('ribs', g, drawnIn(paints.rib)),
  };
  sign(upper, 1.6, 0.1, noStep('rgba(28, 30, 26, 0.85)'), { y: -UPPER.long + 0.1, z: -0.042, ry: PI, ppm: 160, transparent: true });
  sign(upper, 2 * (WIDE - 0.08), UPPER.long - 0.04, doorLines, { y: -UPPER.long / 2, z: -0.0415, ry: PI, ppm: 90, transparent: true });
  const floods = [];
  for (const [x, y] of LAYOUT.floods) floods.push(glow(g, FLOOD, 0.9, x, y + DECK - 0.05, SILL_Z - HULL_FRAME - 0.21, 0));
  const struts = [-1, 1].map((side) => ({
    side,
    sleeve: bar(g, 0.03, metal, 'anvil-ramp-strut-sleeve'),
    rod: bar(g, 0.016, steel, 'anvil-ramp-strut'),
  }));
  const jack = { barrel: bar(g, 0.045, metal, 'anvil-upper-jack'), rod: bar(g, 0.022, steel, 'anvil-upper-jack-rod') };
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), pool());
  spill.rotation.x = -PI / 2;
  spill.position.set(0, 0.012, RAMP.foot - 0.9);
  spill.name = 'anvil-ramp-pool';
  spill.renderOrder = 2;
  g.add(spill);
  const parts = { ramp, upper, floods, sternKit: { toe, struts, jack, spill, ...lit, lens: paints.flood, model: true } };
  lower(parts, 0);
  return parts;
}

// The ramp and the upper door on the hull with the doors `ajar` open: the door lifts on its jack,
// the ramp comes down, its toe plates fold from standing on its lip to flat on the deck, its struts
// draw out; the floods, the well's lamp and the pool come on once it opens.
export function lower(parts, ajar) {
  const turn = rampTurn(ajar);
  const lift = upperTurn(ajar);
  if (parts?.ramp) parts.ramp.rotation.x = turn;
  if (parts?.upper) parts.upper.rotation.x = lift;
  const lit = smooth((ajar - 0.02) / 0.25);
  for (const halo of parts?.floods ?? []) halo.material.opacity = 0.9 * lit;
  const kit = parts?.sternKit;
  if (!kit) return;
  kit.toe.rotation.x = lerp(PI / 2, TILT, smooth((ajar - 0.55) / 0.45)) - (kit.model ? PI / 2 : 0);
  for (const { side, sleeve, rod: inner } of kit.struts) {
    const top = [side * STRUT_TOP[0], STRUT_TOP[1], STRUT_TOP[2]];
    const foot = swung(RAMP.hinge, turn, [side * STRUT_FOOT[0], STRUT_FOOT[1], STRUT_FOOT[2]]);
    const long = span(inner, foot, top);
    span(sleeve, top, foot, 0.55);
    inner.visible = sleeve.visible = long > 0.35;
  }
  const foot = swung(UPPER.hinge, lift, JACK_FOOT);
  span(kit.jack.rod, foot, JACK_TOP);
  span(kit.jack.barrel, JACK_TOP, foot, 0.6);
  kit.spill.material.opacity = 0.75 * lit;
  kit.spill.visible = lit > 0.001;
  for (const name of Object.keys(FLOODED)) flood(name, kit[name], lit);
  kit.lens.color.set(lit > 0.5 ? FLOOD : FLOOD_OFF);
}

///////////////
// Inside: the doorway, the sill, the shut ramp
///////////////

// The doorway as the bay sees it: the aft wall round the opening (the bay's lining closed off at
// the sill), the frame's inner faces back to the sill, a raised lip round the opening, hazard paint
// on the frame's feet, NO STEP over the top; the sill with its threshold bar and hazard stripe.
function doorway(b, zone) {
  const face = SILL_Z + FRAME.deep;
  flat(b.wall, band(section(SILL_Z, { inset: 0.22, split: 1 }).points), face, 1);
  for (const { a, b: e, d, n } of edges()) {
    quad(b.rib, [[...a, SILL_Z], [...e, SILL_Z], [...e, face], [...a, face]], n);
    const long = Math.hypot(e[0] - a[0], e[1] - a[1]);
    const mid = [(a[0] + e[0]) / 2 - n[0] * 0.025, (a[1] + e[1]) / 2 - n[1] * 0.025];
    block(b.frame, [mid[0], mid[1], face + 0.025], [d, [-n[0], -n[1], 0], [0, 0, 1]], [long / 2 + 0.025, 0.025, 0.025], ['-w']);
  }
  // Hazard paint up the feet of the frame's inner faces.
  for (const side of [-1, 1]) {
    const x = side * (FRAME.half - 0.002);
    quad(b.hazard, [[x, 0.02, SILL_Z + 0.01], [x, 0.02, face - 0.01], [x, 0.5, face - 0.01], [x, 0.5, SILL_Z + 0.01]], [-side, 0, 0], [[0, 0], [0, 1], [0.33, 1], [0.33, 0]]);
  }
  // The sill: a threshold bar on the hinge line, bolted down; the hazard stripe on a plate inboard.
  block(b.tube, [0, 0.0125, SILL_Z + 0.06], AX, [FRAME.half, 0.0125, 0.06], ['-v']);
  for (const x of [-1.0, -0.33, 0.33, 1.0]) {
    soft(b.frame, 0.06, 0.008, 0.06, x, 0.029, SILL_Z + 0.06, 0.004, 1);
    dome(b.tube, [x, 0.032, SILL_Z + 0.06], [0, 1, 0], 0.018, 0.009);
  }
  quad(b.floor, [[-FRAME.half + 0.02, 0.006, SILL_Z + 0.12], [FRAME.half - 0.02, 0.006, SILL_Z + 0.12], [FRAME.half - 0.02, 0.006, SILL_Z + 0.6], [-FRAME.half + 0.02, 0.006, SILL_Z + 0.6]], [0, 1, 0]);
  hazardEdge(b.hazard, [-FRAME.half + 0.02, SILL_Z + 0.2], [FRAME.half - 0.02, SILL_Z + 0.2], 0.009, 0.14);
  // NO STEP over the doorway.
  const top = OPENING[Math.floor(OPENING.length / 2) - 1];
  painted(sign(zone, Math.min(1.6, 2 * top[0] - 0.1), 0.07, noStep(COLOURS.stencil), { x: 0, y: FRAME.high + 0.045, z: face + 0.002, ppm: 260, transparent: true })).name = 'anvil-ramp-nostep';
}

// The ramp, the well behind it and the upper door, as the bay sees them past the sill: the hull's,
// drawn again in the room and moved with the doors, so from inside the bay runs on down the ramp's
// tread, its kerbs and toe plates as it lowers (frames 22, 23, 29).
function shut(zone, shared) {
  const group = new THREE.Group();
  group.name = 'anvil-ramp-shut';
  zone.add(group);
  const leafGroup = new THREE.Group();
  leafGroup.position.set(0, 0, SILL_Z);
  leafGroup.rotation.x = RAMP.shut;
  leafGroup.name = 'anvil-ramp-room-leaf';
  group.add(leafGroup);
  const lb = { base: bin(), tread: bin(), bar: bin(), kerb: bin(), pin: bin() };
  leaf(lb, { under: false });
  const lm = { base: shared.stringer, tread: shared.roller, bar: shared.tube, kerb: shared.rib, pin: shared.frame };
  for (const [name, into] of Object.entries(lb)) mesh(leafGroup, into, lm[name], `anvil-ramp-shut-${name}`);
  const toeGroup = new THREE.Group();
  toeGroup.position.set(0, 0, -LONG);
  toeGroup.rotation.x = PI / 2;
  leafGroup.add(toeGroup);
  const tb = bin();
  toes(tb);
  mesh(toeGroup, tb, shared.tube, 'anvil-ramp-shut-toes');
  const hung = [UPPER.hinge[0], UPPER.hinge[1] - DECK, UPPER.hinge[2]];
  const doorGroup = new THREE.Group();
  doorGroup.position.set(...hung);
  doorGroup.rotation.x = UPPER.shut;
  group.add(doorGroup);
  group.userData.moving = { leaf: leafGroup, toe: toeGroup, upper: doorGroup };
  const db = { inner: bin(), rib: bin(), pin: bin() };
  door(db);
  const dm = { inner: shared.wall, rib: shared.rib, pin: shared.frame };
  for (const [name, into] of Object.entries(db)) mesh(doorGroup, into, dm[name], `anvil-ramp-shut-door-${name}`);
  const wb = { lining: bin(), rib: bin(), pipe: bin() };
  well(wb, -DECK);
  const foot = swung(hung, UPPER.shut, JACK_FOOT);
  const top = [JACK_TOP[0], JACK_TOP[1] - DECK, JACK_TOP[2]];
  rod(wb.pipe, top, foot, 0.022, 6);
  const toward = unit([foot[0] - top[0], foot[1] - top[1], foot[2] - top[2]]);
  rod(wb.rib, top, top.map((v, i) => v + toward[i] * 0.6), 0.045, 8);
  const wm = { lining: shared.wall, rib: shared.rib, pipe: shared.duct };
  for (const [name, into] of Object.entries(wb)) mesh(group, into, wm[name], `anvil-ramp-shut-well-${name}`);
  return group;
}

///////////////
// Inside: the crew chief's station
///////////////

// His jump seat on the starboard wall, facing aft down the ramp: a tube frame from the floor, olive
// webbing on its pan and back, a headrest, a four-point harness; beside him on the wall the
// intercom handset in its cradle, its coiled cord down to the jack box.
function chiefSeat(b) {
  const [ex, ez] = CHIEF.seat;
  const [x0, x1] = [ex - 0.23, ex + 0.23];
  const [back, front] = [ez + 0.23, ez - 0.21];
  const pan = 0.45;
  const top = 1.2;
  for (const x of [x0, x1]) {
    rod(b.tube, [x, 0, back], [x, top, back], 0.02, 6);
    rod(b.tube, [x, pan, back], [x, pan, front], 0.018, 6);
    rod(b.tube, [x, pan, front], [x, 0, front + 0.08], 0.018, 6);
    rod(b.tube, [x, 0.12, back], [x, 0.12, front + 0.08], 0.014, 5);
    cube(b.frame, 0.05, 0.03, 0.08, x, 0.015, back);
    cube(b.frame, 0.05, 0.03, 0.06, x, 0.015, front + 0.08);
  }
  rod(b.tube, [x0, top, back], [x1, top, back], 0.02, 6);
  rod(b.tube, [x0, pan, front], [x1, pan, front], 0.018, 6);
  rod(b.tube, [x0, 0.88, back], [x1, 0.88, back], 0.016, 6);
  for (const y of [0.3, 1.05]) rod(b.frame, [x0, y, back], [-1.6, y, back], 0.018, 5);
  // The webbing on the pan and the back, woven strap over strap and hanging a little between the tubes.
  weave(b.strap, [x0 + 0.01, pan + 0.012, front], [1, 0, 0], [0, 0, 1], [0, 1, 0], [x1 - x0 - 0.02, back - front - 0.01], [6, 6], 0.014);
  weave(b.strap, [x0 + 0.01, pan + 0.06, back - 0.012], [1, 0, 0], [0, 1, 0], [0, 0, -1], [x1 - x0 - 0.02, top - pan - 0.14], [9, 6], 0.012);
  // The headrest and the harness: shoulder straps down the back to the buckle on the pan, the lap
  // belt's halves in to it from the sides.
  pad(b.strap, 0.27, 0.14, 0.07, ex, top - 0.02, back - 0.03, 0.5, 24, 12);
  for (const side of [-1, 1]) {
    const x = ex + side * 0.09;
    strap(b.strap, curved([[x, top - 0.08, back - 0.03], [x, 0.9, back - 0.03], [x, pan + 0.2, back - 0.05], [x - side * 0.02, pan + 0.08, back - 0.085], [ex + side * 0.035, pan + 0.035, back - 0.18]], 16), [1, 0, 0], 0.023);
    strap(b.strap, curved([[ex + side * 0.21, pan + 0.03, back - 0.1], [ex + side * 0.12, pan + 0.024, back - 0.15], [ex + side * 0.03, pan + 0.032, back - 0.19]], 8), unit([side * 0.45, 0, 1]), 0.022);
  }
  soft(b.yellow, 0.075, 0.018, 0.065, ex, pan + 0.036, back - 0.19, 0.008, 2);
  dome(b.red, [ex, pan + 0.044, back - 0.19], [0, 1, 0], 0.014, 0.006);
  // The intercom: its cradle on the wall beside the seat, the handset in it, the coiled cord.
  const [hx, hy, hz] = [-1.575, 1.36, ez - 0.27];                    // clear of the bay's rib at z -4.55
  soft(b.shade, 0.05, 0.24, 0.1, hx, hy, hz, 0.014, 2);
  soft(b.shade, 0.035, 0.17, 0.04, hx + 0.045, hy, hz, 0.016, 2);
  for (const dy of [-0.1, 0.1]) soft(b.shade, 0.05, 0.055, 0.078, hx + 0.05, hy + dy, hz, 0.022, 2);
  soft(b.red, 0.012, 0.03, 0.02, hx + 0.062, hy, hz, 0.005, 2);
  const coil = [];
  const [c0, c1] = [hy - 0.14, 0.86];
  for (let i = 0; i <= 81; i += 1) {
    const k = i / 81;
    const a = k * 9 * 2 * PI;
    coil.push([hx + 0.05 + 0.018 * Math.cos(a), lerp(c0, c1, k), hz + 0.018 * Math.sin(a)]);
  }
  pipe(b.shade, coil, 0.005, 4);
  soft(b.panel, 0.05, 0.12, 0.1, -1.575, 0.8, hz, 0.014, 2);
}

// The crew chief's panel and the lever's quadrant forward of it share one housing on the wall. The
// panel's face: a title, the jump lamps' test switch, the ramp's two tell-tales, the intercom's
// knob, a warning placard; the switch and the tell-tales are real parts set on it.
const JUMP_X = Math.min(0.84, Math.abs(OPENING[2][0]) - 0.12);
const PANEL = { w: 0.26, h: 0.42 };
const QUADRANT = { w: 0.14, h: 0.26 };
// The lever's quadrant hangs under the panel, not forward of it where plan.js puts the lever: the
// bay's rib at z -3.8 stands there and would hide it.
const LEVER = [CHIEF.lever[0], CHIEF.panel[1] - PANEL.h / 2 - QUADRANT.h / 2 - 0.02, CHIEF.panel[2]];
const PANEL_AT = (u, v) => [CHIEF.panel[0] + 0.045, CHIEF.panel[1] + (0.5 - v) * PANEL.h, CHIEF.panel[2] - (u - 0.5) * PANEL.w];
const SWITCH_UV = [0.74, 0.33];
const TELLS = [{ uv: [0.5, 0.55], word: 'MOVING' }, { uv: [0.8, 0.55], word: 'DOWN' }];
function panelFace(pen, w, h) {
  pen.fillStyle = COLOURS.panel;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(200, 204, 196, 0.25)';
  pen.lineWidth = 2;
  pen.strokeRect(4, 4, w - 8, h - 8);
  pen.fillStyle = COLOURS.yellow;
  pen.fillRect(8, 8, w - 16, h * 0.12);
  pen.fillStyle = '#161712';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'RAMP / JUMP', w - 30, h * 0.085, FACE, 700);
  pen.fillText('RAMP / JUMP', w / 2, 8 + h * 0.06);
  const label = (words, u, v, size, align, most) => {
    pen.fillStyle = COLOURS.stencil;
    pen.textAlign = align;
    pen.font = fitFont(pen, words, most, size, FACE, 700);
    pen.fillText(words, w * u, h * v);
  };
  // The jump lamps' test switch: its guard ring and its two places.
  label('JUMP LT', 0.07, SWITCH_UV[1], h * 0.055, 'left', w * 0.48);
  pen.strokeStyle = '#8E938C';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(w * SWITCH_UV[0], h * SWITCH_UV[1], w * 0.08, 0, 2 * PI);
  pen.stroke();
  label('TEST', SWITCH_UV[0], SWITCH_UV[1] - 0.085, h * 0.034, 'center', w * 0.22);
  label('OFF', SWITCH_UV[0], SWITCH_UV[1] + 0.085, h * 0.034, 'center', w * 0.22);
  // The ramp's tell-tales and their words.
  label('RAMP', 0.07, 0.47, h * 0.05, 'left', w * 0.3);
  for (const { uv, word } of TELLS) {
    pen.fillStyle = '#121412';
    pen.beginPath();
    pen.arc(w * uv[0], h * uv[1], w * 0.06, 0, 2 * PI);
    pen.fill();
    label(word, uv[0], uv[1] + 0.08, h * 0.032, 'center', w * 0.26);
  }
  // The intercom's volume knob.
  label('ICS', 0.07, 0.75, h * 0.055, 'left', w * 0.3);
  label('VOL', 0.5, 0.75, h * 0.032, 'center', w * 0.18);
  pen.fillStyle = '#121412';
  pen.beginPath();
  pen.arc(w * 0.76, h * 0.75, w * 0.08, 0, 2 * PI);
  pen.fill();
  pen.strokeStyle = COLOURS.stencil;
  pen.beginPath();
  pen.moveTo(w * 0.76, h * 0.75);
  pen.lineTo(w * 0.8, h * 0.715);
  pen.stroke();
  // The placard at the foot.
  pen.fillStyle = '#E6E2D2';
  pen.fillRect(w * 0.06, h * 0.855, w * 0.88, h * 0.1);
  pen.fillStyle = COLOURS.red;
  pen.textAlign = 'center';
  pen.font = fitFont(pen, 'KEEP CLEAR OF RAMP', w * 0.82, h * 0.06, FACE, 700);
  pen.fillText('KEEP CLEAR OF RAMP', w / 2, h * 0.905);
  pen.fillStyle = '#5A5E58';
  for (const [u, v] of [[0.04, 0.03], [0.96, 0.03], [0.04, 0.97], [0.96, 0.97]]) {
    pen.beginPath();
    pen.arc(w * u, h * v, 3, 0, 2 * PI);
    pen.fill();
  }
}

// The ramp lever's quadrant: its slot, UP forward, DN aft, hazard paint at its foot.
function quadrantFace(pen, w, h) {
  pen.fillStyle = '#262A28';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.yellow;
  for (let i = 0; i < 6; i += 1) pen.fillRect((i * w) / 6, h - 10, w / 12, 10);
  pen.strokeStyle = '#0C0D0C';
  pen.lineWidth = w * 0.07;
  pen.beginPath();
  pen.arc(w / 2, h * 0.62, w * 0.36, PI * 1.18, PI * 1.82);
  pen.stroke();
  pen.fillStyle = COLOURS.stencil;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'UP', w * 0.3, h * 0.12, FACE, 700);
  pen.fillText('UP', w * 0.2, h * 0.1);
  pen.font = fitFont(pen, 'DN', w * 0.3, h * 0.12, FACE, 700);
  pen.fillText('DN', w * 0.8, h * 0.1);
  pen.font = fitFont(pen, 'RAMP', w * 0.8, h * 0.11, FACE, 700);
  pen.fillText('RAMP', w / 2, h * 0.8);
}

// The housing on the starboard wall, the panel's face and the quadrant's on it, the test switch,
// the two tell-tales and the lever. Returns the moving parts.
function chiefPanel(zone, b) {
  const [px, py, pz] = CHIEF.panel;
  const [lx, ly, lz] = LEVER;
  const [z0, z1] = [pz - PANEL.w / 2 - 0.02, pz + PANEL.w / 2 + 0.02];
  const [y0, y1] = [ly - QUADRANT.h / 2 - 0.02, py + PANEL.h / 2 + 0.02];
  soft(b.panel, 0.07, y1 - y0, z1 - z0, px, (y0 + y1) / 2, (z0 + z1) / 2, 0.018, 3);
  const face = px + 0.036;
  painted(sign(zone, PANEL.w, PANEL.h, panelFace, { x: face, y: py, z: pz, ry: PI / 2, ppm: 800 })).name = 'anvil-ramp-chief-panel';
  painted(sign(zone, QUADRANT.w, QUADRANT.h, quadrantFace, { x: face, y: ly, z: lz, ry: PI / 2, ppm: 700 })).name = 'anvil-ramp-quadrant';
  // A bead round each face, a screw in the panel's corners, and collars round the lamps and the switch.
  for (const [y, z, w, h] of [[py, pz, PANEL.w, PANEL.h], [ly, lz, QUADRANT.w, QUADRANT.h]]) {
    const [dy, dz] = [h / 2, w / 2];
    pipe(b.frame, [[face, y - dy, z - dz], [face, y + dy, z - dz], [face, y + dy, z + dz], [face, y - dy, z + dz], [face, y - dy, z - dz]], 0.0035, 8);
  }
  const onFace = (u, v) => [face, ...PANEL_AT(u, v).slice(1)];
  for (const [u, v] of [[0.045, 0.028], [0.955, 0.028], [0.045, 0.972], [0.955, 0.972]]) dome(b.tube, onFace(u, v), [1, 0, 0], 0.005, 0.0025, { sides: 12, rings: 3 });
  for (const [uv, r] of [[SWITCH_UV, 0.019], ...TELLS.map((tell) => [tell.uv, 0.0145])]) {
    const [cx, cy, cz] = onFace(...uv);
    pipe(b.tube, Array.from({ length: 21 }, (_, i) => [cx + 0.002, cy + r * Math.sin((i * PI) / 10), cz + r * Math.cos((i * PI) / 10)]), 0.0025, 6);
  }
  // The intercom's volume knob, a real one, its mark up and aft as it is drawn.
  const knob = onFace(0.76, 0.75);
  rod(b.frame, knob, [knob[0] + 0.014, knob[1], knob[2]], 0.017, 24);
  dome(b.frame, [knob[0] + 0.014, knob[1], knob[2]], [1, 0, 0], 0.017, 0.004, { sides: 24 });
  block(b.tube, [knob[0] + 0.018, knob[1] + 0.006, knob[2] - 0.006], [[1, 0, 0], [0, 1, -1], [0, 1, 1]], [0.0012, 0.007, 0.0012]);
  const metal = surfaces().tube.clone();
  metal.color.set('#B9BDB4');
  // The jump lamps' test switch: a toggle in its collar, its bat tipped up for TEST.
  const toggle = new THREE.Group();
  toggle.name = 'anvil-ramp-jumplamps';
  toggle.position.set(...PANEL_AT(...SWITCH_UV));
  zone.add(toggle);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.02, 24), metal);
  collar.rotation.z = PI / 2;
  collar.position.x = 0.01;
  toggle.add(collar);
  const pivot = new THREE.Group();
  pivot.position.x = 0.02;
  toggle.add(pivot);
  const bat = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.036, 6, 16).translate(0, 0.0225, 0), metal);
  bat.rotation.z = -PI / 2;
  pivot.add(bat);
  hitBox(toggle, 'anvil-ramp-jumplamps-reach', 0.1, 0.12, 0.12, 0.03, 0, 0);
  // The ramp's tell-tales: amber while it moves, green once it is down.
  const tells = TELLS.map(({ uv }, i) => {
    const lit = basic(i ? '#163A20' : '#3A2A0C');
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.013, 20, 8, 0, 2 * PI, 0, PI / 2).scale(1, 0.7, 1), lit);
    lens.rotation.z = -PI / 2;
    lens.position.set(...onFace(...uv));
    lens.name = `anvil-ramp-tell-${i ? 'down' : 'moving'}`;
    zone.add(lens);
    return lit;
  });
  // The ramp lever on its pivot in front of the quadrant, its red grip out from the wall.
  const lever = new THREE.Group();
  lever.name = 'anvil-ramp-lever';
  lever.position.set(lx, ly, lz);
  zone.add(lever);
  soft(b.frame, 0.03, 0.05, 0.05, lx - 0.006, ly, lz, 0.01, 2);
  const handle = new THREE.Group();
  lever.add(handle);
  handle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.16, 20).translate(0, 0.08, 0), metal));
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.062, 8, 24), surfaces().red.clone());
  grip.rotation.z = PI / 2;
  grip.position.set(0.045, 0.16, 0);
  handle.add(grip);
  hitBox(lever, 'anvil-ramp-lever-reach', 0.16, 0.3, 0.16, 0.04, 0.1, 0);
  return { lever: handle, toggle: pivot, tells };
}

// The jump lamps over the doorway: red to port, green to starboard, set out along the header's flat
// top past the spine's ducts (x 0.6 in bay.js), which would run into them at plan.js's places; each
// in a housing hung from the header with a hood over it, its lens to the bay and to the ramp.
// Returns each lamp's lens material, its halos and its two colours.
function jumpLamps(zone, b) {
  const colours = [['#3A1410', LAMPS.jump], ['#123A1E', LAMPS.go]];
  return LAYOUT.jumpLamps.map(([px, y, z], i) => {
    const x = Math.sign(px) * JUMP_X;
    soft(b.shade, 0.2, 0.15, 0.11, x, y + 0.01, z, 0.022, 2);
    cube(b.frame, 0.04, FRAME.high - (y + 0.085), 0.04, x, (FRAME.high + y + 0.085) / 2, z);
    for (const dz of [-1, 1]) {
      soft(b.shade, 0.18, 0.02, 0.05, x, y + 0.075, z + dz * 0.075, 0.009, 2);
      const face = z + dz * 0.056;
      pipe(b.frame, Array.from({ length: 29 }, (_, k) => [x + 0.073 * Math.cos((k * PI) / 14), y + 0.005 + 0.052 * Math.sin((k * PI) / 14), face]), 0.005, 6);
    }
    // A domed lens either side, brightest at its crown and falling off into its rim.
    const lit = basic(colours[i][0]);
    lit.vertexColors = true;
    const domes = { ...bin(), color: [] };
    for (const dz of [-1, 1]) dome(domes, [0, 0, dz * 0.054], [0, 0, dz], 0.05, 0.02, { wide: 1.4, sides: 28, rings: 6, shade: (k) => 0.35 + 0.65 * smooth(k * 1.2) });
    const lens = new THREE.Mesh(new THREE.BufferGeometry(), lit);
    for (const name of ['position', 'normal', 'color']) lens.geometry.setAttribute(name, new THREE.Float32BufferAttribute(domes[name], 3));
    lens.position.set(x, y + 0.005, z);
    lens.name = `anvil-ramp-jumplamp-${i ? 'green' : 'red'}`;
    zone.add(lens);
    const halos = [1, -1].map((dz) => glow(zone, colours[i][1], 0.42, x, y, z + dz * 0.12, 0));
    return { lit, halos, on: new THREE.Color(colours[i][1]), off: new THREE.Color(colours[i][0]) };
  });
}

// The ramp's lamp: a caged fitting hung under the spine just forward of the doorway, and its light.
function rampLamp(zone, b) {
  const [x, y, z] = LAYOUT.rampLamp;
  const light = new THREE.PointLight(LAMPS.bay, 1.5, 8, 1.6);
  light.position.set(x, y - 0.03, z);
  zone.add(light);
  soft(b.shade, 0.24, 0.04, 0.4, x, y + 0.045, z, 0.014, 2);
  soft(b.bulb, 0.15, 0.015, 0.32, x, y + 0.018, z, 0.007, 2);
  for (const dz of [-0.12, 0, 0.12]) pipe(b.frame, [[x - 0.1, y + 0.03, z + dz], [x - 0.1, y - 0.01, z + dz], [x + 0.1, y - 0.01, z + dz], [x + 0.1, y + 0.03, z + dz]], 0.004, 4);
  return light;
}

// A red bag of kit hung on the port wall by the doorway, as the frames show them on the walls aft.
function kitBag(b) {
  const [x, y, z] = [1.5, 1.22, SILL_Z + FRAME.deep + 0.22];
  pad(b.bag, 0.12, 0.44, 0.3, x, y, z, 0.42, 36, 16);
  pad(b.bag, 0.1, 0.07, 0.26, x - 0.02, y - 0.235, z, 0.5, 24, 10);
  // Two straps buckled round it, drawn in a little over its corners.
  for (const dz of [-0.08, 0.08]) {
    const round = Array.from({ length: 41 }, (_, i) => [x + 0.061 * power(Math.cos((i * PI) / 20), 0.42), y + 0.221 * power(Math.sin((i * PI) / 20), 0.42), z + dz]);
    strap(b.web, round, [0, 0, 1], 0.015);
    soft(b.tube, 0.008, 0.03, 0.042, x - 0.064, y + 0.06, z + dz, 0.004, 2);
  }
  rod(b.frame, [x + 0.02, y + 0.22, z], [x + 0.02, y + 0.32, z], 0.01, 4);
  soft(b.frame, 0.03, 0.03, 0.08, 1.58, y + 0.33, z, 0.012, 2);
}

export function build({ zones }) {
  const zone = zones.bay;
  const shared = surfaces();
  const b = { wall: bin(), rib: bin(), frame: bin(), floor: bin(), hazard: bin(), tube: bin(), webbing: bin(), strap: bin(), yellow: bin(), red: bin(), shade: bin(), panel: bin(), bulb: bin(), bag: bin(), web: bin() };
  // The kit bag's red canvas and its dark straps are the webbing's cloth in other colours.
  const [bag, web] = [COLOURS.red, '#2C2F2C'].map((colour) => {
    const cloth = shared.strap.clone();
    cloth.color.set(colour);
    return cloth;
  });
  const cloths = { ...shared, bag, web };
  doorway(b, zone);
  chiefSeat(b);
  const station = chiefPanel(zone, b);
  const jump = jumpLamps(zone, b);
  const light = rampLamp(zone, b);
  kitBag(b);
  for (const [name, into] of Object.entries(b)) mesh(zone, into, cloths[name], `anvil-ramp-${name}`);
  hitBox(zone, 'anvil-ramp-chief-seat', 0.5, 0.95, 0.5, CHIEF.seat[0], 0.62, CHIEF.seat[1]);
  return { ...station, jump, light, shut: shut(zone, shared), test: false, kick: 0 };
}

///////////////
// Controls, and every frame aboard
///////////////

const LEVER_UP = 0.42;     // the lever's lean, forward, with the ramp up
const LEVER_DOWN = -0.42;  // and aft, with it down
const BAT = 0.5;           // the test switch's bat, tipped up on test and down off

export const controls = [
  {
    id: 'ramp-lever',
    part: 'anvil-ramp-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Ramp lever: raise or lower the ramp',
    seconds: 0.6,
    move: (p, own) => {
      if (own) own.kick = Math.sin(PI * p);
    },
  },
  {
    id: 'ramp-jumplamps',
    part: 'anvil-ramp-jumplamps',
    kind: 'switch',
    label: 'Jump lamps: test',
    tip: (own) => (own?.test ? 'Jump lamps: on test, click to end it' : 'Jump lamps: test them'),
    seconds: 0.25,
    move: (p, own, state) => {
      if (!own) return;
      own.test = !!state?.on;
      if (own.toggle) own.toggle.rotation.z = own.test ? BAT : -BAT;
    },
  },
  {
    id: 'ramp-chief-seat',
    part: 'anvil-ramp-chief-seat',
    kind: 'seat',
    act: 'sit',
    label: "Crew chief's seat: sit, facing the ramp",
    seat: { eye: [CHIEF.seat[0], 1.25, CHIEF.seat[1]], look: [-0.1, 0.9, -10.5], stand: [...AREAS[0].anchors.chief.at] },
  },
];

// The shut ramp's face shows only while the ramp is up; the jump lamps: red flashing while it moves,
// green once it is down, both lit while on test; the panel's tell-tales the same; the lever leans
// forward with the ramp up and aft with it down, nudged as it is worked.
export function idle(t, own, drive = {}) {
  if (!own?.shut) return;
  const ajar = drive.ajar ?? 0;
  doors(ajar, own);
  const moving = ajar > 0.01 && ajar < 0.99;
  const flash = Math.floor(t * 3) % 2 === 0;
  const red = own.test || (moving && flash);
  const green = own.test || ajar >= 0.99;
  const [port, starboard] = own.jump;
  port.lit.color.copy(red ? port.on : port.off);
  starboard.lit.color.copy(green ? starboard.on : starboard.off);
  for (const halo of port.halos) halo.material.opacity = red ? 0.85 : 0;
  for (const halo of starboard.halos) halo.material.opacity = green ? 0.85 : 0;
  own.tells[0].color.set(moving || own.test ? '#FFB43A' : '#3A2A0C');
  own.tells[1].color.set(ajar >= 0.99 || own.test ? LAMPS.go : '#163A20');
  if (own.toggle) own.toggle.rotation.z = own.test ? BAT : -BAT;
  if (own.lever) own.lever.rotation.x = lerp(LEVER_UP, LEVER_DOWN, smooth(ajar)) + 0.1 * (own.kick ?? 0);
}

// The room's side of the doors, with the doors `ajar` open; the hull's side is lower().
export function doors(ajar, own) {
  const moving = own?.shut?.userData.moving;
  if (!moving) return;
  moving.leaf.rotation.x = rampTurn(ajar);
  moving.toe.rotation.x = lerp(PI / 2, TILT, smooth((ajar - 0.55) / 0.45));
  moving.upper.rotation.x = upperTurn(ajar);
}

// Nothing is hung round the hull while boarding: the ramp and the stern are the hull's own.
export function cockpit() {
  return {};
}
