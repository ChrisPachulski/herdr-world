// The Ebon Hawk's hull: Dynamic-class freighter, modelled on the Ebon Hawk (Star Wars: Knights of
// the Old Republic). Nose toward +z, landing gear on y = 0, at true size, built to the lines in
// plan.js (FORM): 24 m from the engines to the cockpit block's bow and 20.4 m across the pods.
// Facing the nose, the ship's left hand (port) is +x.
//
// As the games show it (frames 01-16, 42, 44 of the reference board): a flat half-disc after body
// in weathered white-grey plates, dark rust stripes fanning over it from the middle to the stern
// and one rust arc band concentric with it (03), its rim faceted, a band of vents round its edge
// (08, 44), its belly in recessed panels (04); the forward body between the pods, the ramp's slot
// in its starboard side; the two tall chamfered pods in rust-red with a grey-white middle to their
// flanks, a dark band recessed along their outer faces (05, 07, 11, 14); between the spine and each
// pod the grey-green tube housing, U-shaped frames with their rounded ends forward round a bundle of
// ribbed tubes (05, 06, 12, 13); the tall cockpit block, two stacked boxes, rust-brown below and
// rust-red above, with the glazing recessed between them, its front in a six-sided frame of
// diagonal struts round trapezoid panes and its sides glazed in braced bays (10, 11, 12); the
// raised spine and the two engine boxes over the disc (03), the round nozzles at their after ends
// with their lips and the bar across both (15, 42, 44); the beam guns at the pods' after ends (01,
// 02, 07, 17), the turret's dome with its twin barrels on the spine (02, 03), the probe under the
// bow (13); and the twin-strut legs on sled pads (07, 10, 11). The ramp (ramp.js) and the landing
// jets and engine fire (flight.js) are their own files'.
//
// Everything is built into heaps of triangles, one per material, so the hull draws in a few calls;
// the panelling, stripes and grime are painted on canvases and mapped in hull metres.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { FORM, SEAT, HINGE, RAMP_HALF, RAMP_LONG } from './plan.js';
import { HULL, skins, skinUV, bin, quad, block, rod, hash, unit } from './kit.js';
import { ramp } from './ramp.js';
import { fires, jets, bellyAt } from './flight.js';

export { SEAT };
export { doors } from './ramp.js';
export { burn } from './flight.js';

const P = Math.PI;
const D = P / 180;
const { disc, body, pods, block: cab, spine, engines, housings, slot, guns, turret, probe, legs } = FORM;

///////////////
// The paint
///////////////

// The planform the top and the belly are painted over, in hull metres: x across, z along.
const PLAN_X = [-10.4, 10.4];
const PLAN_Z = [-12.0, 3.0];
const planU = (x) => (x - PLAN_X[0]) / (PLAN_X[1] - PLAN_X[0]);
const planV = (z) => (z - PLAN_Z[0]) / (PLAN_Z[1] - PLAN_Z[0]);

// A colour as css, darkened or lightened by k.
const shade = (color, k = 1, alpha = 1) => {
  const c = new THREE.Color(color).convertLinearToSRGB();   // canvas pixels are sRGB, Color holds linear
  const v = (n) => Math.max(0, Math.min(255, Math.round(n * 255 * k)));
  return `rgba(${v(c.r)}, ${v(c.g)}, ${v(c.b)}, ${alpha})`;
};

// The disc's top and the forward body's, seen from above (03, 17): weathered white-grey plates laid
// in rings and spokes round the disc's middle and in rows forward of it, small darker plates and
// hatches, the dark rust stripes fanning aft from the middle to the rim, the one rust arc band, and
// grime streaked out toward the rim.
function topside(pen, w, h) {
  const at = (x, z) => [planU(x) * w, (1 - planV(z)) * h];
  const ppm = w / (PLAN_X[1] - PLAN_X[0]);
  const [cx, cz] = disc.at;
  const polar = (r, b) => at(cx + r * Math.sin(b), cz + r * Math.cos(b));
  const sector = (r0, r1, b0, b1, steps = 6) => {
    pen.beginPath();
    for (let k = 0; k <= steps; k += 1) pen.lineTo(...polar(r1, b0 + ((b1 - b0) * k) / steps));
    for (let k = steps; k >= 0; k -= 1) pen.lineTo(...polar(r0, b0 + ((b1 - b0) * k) / steps));
    pen.closePath();
  };
  pen.fillStyle = shade(HULL.hull);
  pen.fillRect(0, 0, w, h);
  // The plates of the disc, ring by ring, each its own tone, the seams dark.
  const rings = [0, 1.4, 2.7, 3.9, 5.0, 6.1, 7.0, 8.0, 9.1, 10.4];
  pen.lineWidth = Math.max(1, ppm * 0.03);
  pen.strokeStyle = 'rgba(40, 38, 36, 0.55)';
  for (let i = 0; i < rings.length - 1; i += 1) {
    const n = 4 + i * 4;
    for (let j = 0; j < n; j += 1) {
      const b0 = P / 2 + (P * j) / n;
      const b1 = P / 2 + (P * (j + 1)) / n;
      sector(rings[i], rings[i + 1], b0, b1);
      pen.fillStyle = shade(HULL.hull, 0.86 + 0.2 * hash(i * 53 + j * 7));
      pen.fill();
      pen.stroke();
      // Now and then a smaller plate inset in it, a shade darker.
      if (hash(i * 31 + j * 11 + 3) > 0.62) {
        const bm = (b0 + b1) / 2;
        const span = (b1 - b0) * 0.28;
        sector(rings[i] + 0.15, rings[i + 1] - 0.15, bm - span, bm + span, 3);
        pen.fillStyle = shade(HULL.plate, 0.92 + 0.12 * hash(i * 17 + j));
        pen.fill();
        pen.stroke();
      }
    }
  }
  // The forward body's top in rows of plates.
  for (let row = 0; row < 3; row += 1) {
    const z0 = disc.at[1] + row * 1.45;
    let x = -body.half;
    let col = 0;
    while (x < body.half) {
      const wide = 1.1 + 1.6 * hash(row * 13 + col * 29 + 7);
      const [px, py] = at(x, z0 + 1.45);
      pen.fillStyle = shade(HULL.hull, 0.86 + 0.2 * hash(row * 37 + col * 3 + 1));
      pen.fillRect(px, py, wide * ppm, 1.45 * ppm);
      pen.strokeRect(px, py, wide * ppm, 1.45 * ppm);
      x += wide;
      col += 1;
    }
  }
  // Greebles: small hatches and vents scattered over the plates.
  for (let i = 0; i < 90; i += 1) {
    const r = 1.6 + 8.2 * hash(i + 211);
    const b = P / 2 + P * hash(i + 307);
    const [px, py] = polar(r, b);
    const wide = (0.25 + 0.7 * hash(i + 401)) * ppm;
    const tall = (0.2 + 0.45 * hash(i + 503)) * ppm;
    pen.fillStyle = hash(i + 601) > 0.5 ? 'rgba(48, 50, 52, 0.75)' : shade(HULL.plate, 0.8, 0.85);
    pen.fillRect(px - wide / 2, py - tall / 2, wide, tall);
    if (hash(i + 701) > 0.6) {
      pen.fillStyle = 'rgba(20, 22, 24, 0.8)';
      for (let k = 0; k < 4; k += 1) pen.fillRect(px - wide / 2 + 2, py - tall / 2 + (tall * (k + 0.5)) / 4.5, wide - 4, Math.max(1, tall / 12));
    }
  }
  // The dark rust stripes fanning aft from near the middle to the rim, each widening outward; and
  // the arc band concentric with the stern.
  const stripe = (b, w0, w1) => {
    const edge = (r, half, s) => at(cx + r * Math.sin(b) + s * half * Math.cos(b), cz + r * Math.cos(b) - s * half * Math.sin(b));
    pen.beginPath();
    pen.moveTo(...edge(1.9, w0, -1));
    pen.lineTo(...edge(disc.r + 0.3, w1, -1));
    pen.lineTo(...edge(disc.r + 0.3, w1, 1));
    pen.lineTo(...edge(1.9, w0, 1));
    pen.closePath();
    pen.fillStyle = shade(HULL.accent, 0.82);
    pen.fill();
  };
  for (const a of [40, 64, 88]) for (const side of [-1, 1]) stripe(P + side * a * D, 0.28, 0.55);
  sector(5.4, 6.3, P / 2 + 0.02, 1.5 * P - 0.02, 48);
  pen.fillStyle = shade(HULL.rust, 0.95);
  pen.fill();
  // Wear on the paint: rust blotches and lighter scuffs, and grime streaked out toward the rim.
  for (let i = 0; i < 260; i += 1) {
    const r = 2 + 8.4 * hash(i + 1301);
    const b = P / 2 + P * hash(i + 1409);
    const [px, py] = polar(r, b);
    const size = (0.05 + 0.35 * hash(i + 1511)) * ppm;
    pen.fillStyle = hash(i + 1601) > 0.55 ? `rgba(70, 40, 26, ${0.12 + 0.22 * hash(i + 1709)})` : `rgba(210, 206, 196, ${0.1 + 0.18 * hash(i + 1801)})`;
    pen.beginPath();
    pen.arc(px, py, size, 0, 2 * P);
    pen.fill();
  }
  for (let i = 0; i < 120; i += 1) {
    const b = P / 2 + P * hash(i + 2101);
    const r0 = 2 + 6 * hash(i + 2203);
    const long = 0.8 + 2.4 * hash(i + 2309);
    const [x0, y0] = polar(r0, b);
    const [x1, y1] = polar(Math.min(disc.r, r0 + long), b);
    const grime = pen.createLinearGradient(x0, y0, x1, y1);
    grime.addColorStop(0, 'rgba(34, 30, 26, 0)');
    grime.addColorStop(1, `rgba(34, 30, 26, ${0.15 + 0.2 * hash(i + 2411)})`);
    pen.strokeStyle = grime;
    pen.lineWidth = (0.04 + 0.1 * hash(i + 2503)) * ppm;
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
}

// The belly seen from below (04): darker grey plates, big rectangular panels recessed into them,
// each shadowed along two edges and lit along the others, and grime.
function underside(pen, w, h) {
  const at = (x, z) => [planU(x) * w, (1 - planV(z)) * h];
  const ppm = w / (PLAN_X[1] - PLAN_X[0]);
  pen.fillStyle = shade(HULL.plate, 0.92);
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30, 30, 32, 0.6)';
  pen.lineWidth = Math.max(1, ppm * 0.03);
  for (let row = 0, z = PLAN_Z[1]; z > PLAN_Z[0]; row += 1) {
    const deep = 1.2 + 1.1 * hash(row * 7 + 1);
    let x = PLAN_X[0];
    for (let col = 0; x < PLAN_X[1]; col += 1) {
      const wide = 1.0 + 2.0 * hash(row * 31 + col * 17 + 5);
      const [px, py] = at(x, z);
      pen.fillStyle = shade(HULL.plate, 0.84 + 0.16 * hash(row * 11 + col * 23));
      pen.fillRect(px, py, wide * ppm, deep * ppm);
      pen.strokeRect(px, py, wide * ppm, deep * ppm);
      x += wide;
    }
    z -= deep;
  }
  // The recessed panels, mirrored either side of the centre line.
  const recess = (x, z, wide, deep) => {
    const [px, py] = at(x - wide / 2, z + deep / 2);
    const [pw, ph] = [wide * ppm, deep * ppm];
    const lip = 0.12 * ppm;
    pen.fillStyle = 'rgba(34, 36, 40, 1)';
    pen.fillRect(px, py, pw, ph);
    pen.fillStyle = 'rgba(20, 21, 24, 1)';
    pen.fillRect(px, py, pw, lip);
    pen.fillRect(px, py, lip, ph);
    pen.fillStyle = shade(HULL.plate, 1.15);
    pen.fillRect(px, py + ph - lip * 0.6, pw, lip * 0.6);
    pen.fillRect(px + pw - lip * 0.6, py, lip * 0.6, ph);
    pen.fillStyle = 'rgba(70, 72, 76, 1)';
    for (let k = 1; k < 4; k += 1) pen.fillRect(px + lip, py + (ph * k) / 4, pw - 2 * lip, Math.max(1, lip * 0.25));
  };
  for (const side of [-1, 1]) {
    for (const [x, z, wide, deep] of [[2.6, 1.0, 2.4, 2.6], [4.6, -3.8, 2.0, 3.2], [2.2, -6.6, 1.6, 2.4], [6.4, -5.2, 1.5, 2.2], [1.2, -2.8, 1.0, 1.6]]) recess(side * x, z, wide, deep);
  }
  for (let i = 0; i < 70; i += 1) {
    const [px, py] = at(PLAN_X[0] + 20.8 * hash(i + 3101), PLAN_Z[0] + 15 * hash(i + 3203));
    pen.fillStyle = `rgba(30, 28, 26, ${0.1 + 0.2 * hash(i + 3307)})`;
    pen.beginPath();
    pen.arc(px, py, (0.1 + 0.5 * hash(i + 3401)) * ppm, 0, 2 * P);
    pen.fill();
  }
}

// One facet of the band of vents round the rim (08, 44): dark louvres between light frames.
function vents(pen, w, h) {
  pen.fillStyle = '#2B2E31';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = shade(HULL.plate, 0.75);
  pen.fillRect(0, 0, w, h * 0.1);
  pen.fillRect(0, h * 0.9, w, h * 0.1);
  pen.fillRect(0, 0, w * 0.04, h);
  pen.fillRect(w * 0.96, 0, w * 0.04, h);
  for (let k = 0; k < 9; k += 1) {
    const y = h * (0.15 + 0.08 * k);
    pen.fillStyle = '#16181A';
    pen.fillRect(w * 0.06, y, w * 0.88, h * 0.035);
    pen.fillStyle = '#4A4E52';
    pen.fillRect(w * 0.06, y + h * 0.035, w * 0.88, h * 0.012);
  }
}

// The ribbing of the tubes in the housings (06, 12), ring after ring along their length.
function ribs(pen, w, h) {
  for (let x = 0; x < w; x += 1) {
    const k = 0.55 + 0.45 * Math.cos((x / w) * 2 * P);
    pen.fillStyle = shade(HULL.ribbed, 0.7 + 0.9 * k);
    pen.fillRect(x, 0, 1, h);
  }
}

// The hull's own materials, made once: kit.js's skins for the plating, and the painted top, belly,
// vents and tube ribs.
const GLOW = 0.22;                                  // how much a painted map lights itself
let paint = null;
function paints() {
  if (paint) return paint;
  const skin = skins();
  const painted = (w, h, draw, o = {}) => {
    const map = canvasTex(w, h, draw);
    if (o.repeat) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(...o.repeat);
    }
    return lift(std('#FFFFFF', { rough: o.rough ?? 0.7, metal: o.metal ?? 0, flat: o.flat ?? true }), map);
  };
  // A painted map lit a little from within as well, so its panels still read on the side away from
  // the light; the hangar's sky and ground light alone leave the rust there near black.
  const lift = (made, map) => {
    made.map = map;
    made.emissiveMap = map;
    made.emissive.set('#FFFFFF');
    made.emissiveIntensity = GLOW;
    return made;
  };
  // The plating in kit.js's skins, laid on a matte coat: bare of metal, as the other hulls are.
  const coat = (from, rough = 0.66) => lift(std('#FFFFFF', { rough, metal: 0 }), from.map);
  paint = {
    white: coat(skin.white),
    rust: coat(skin.rust),
    brown: coat(skin.brown),
    tube: coat(skin.tube, 0.55),
    top: painted(2048, 1476, topside),
    belly: painted(1024, 738, underside),
    vent: painted(128, 128, vents, { repeat: [1, 1] }),
    ribbed: painted(64, 8, ribs, { repeat: [28, 1], rough: 0.5, metal: 0.15, flat: false }),
    dark: std(HULL.dark, { rough: 0.6, metal: 0.1 }),
    gun: std('#6A6F74', { rough: 0.5, metal: 0.2 }),
    frame: std('#4A2C1E', { rough: 0.6, metal: 0.2 }),
    glass: std(HULL.glass, { rough: 0.12, metal: 0.65 }),
  };
  return paint;
}

///////////////
// Shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const v of flip ? [a, c, b] : [a, b, c]) into.position.push(...v);
  for (let k = 0; k < 3; k += 1) into.normal.push(...(flip ? n.map((v) => -v) : n));
  into.uv.push(0, 0, 1, 0, 1, 1);
}

// A box between two corners, each face put in the heap `faces` names for it ('+x', '-x', '+y',
// '-y', '+z', '-z'), else in `faces.all`; a face whose heap is null is left off.
function slab(faces, [x0, y0, z0], [x1, y1, z1]) {
  const names = { '+x': '+u', '-x': '-u', '+y': '+v', '-y': '-v', '+z': '+w', '-z': '-w' };
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const half = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2];
  for (const [name, own] of Object.entries(names)) {
    const into = name in faces ? faces[name] : faces.all;
    if (into) block(into, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half, Object.values(names).filter((other) => other !== own));
  }
}

// The section of a box with its corners cut by ch, as [x, y] points round.
const octagon = ([x0, x1], [y0, y1], ch) => [[x0 + ch, y0], [x1 - ch, y0], [x1, y0 + ch], [x1, y1 - ch], [x1 - ch, y1], [x0 + ch, y1], [x0, y1 - ch], [x0, y0 + ch]];

// A solid lofted fore and aft through sections, each { z, pts } with the same number of [x, y]
// points round, closed at both ends. `pick(i, k)` names the heap for the face between section i
// and i + 1 along edge k, `pick(-1)` and `pick(last)` those of the after and forward ends; null
// leaves a face off.
function loft(sections, pick) {
  const rings = sections.map(({ z, pts }) => pts.map(([x, y]) => [x, y, z]));
  const n = rings[0].length;
  const area = sections[0].pts.reduce((sum, [x, y], k) => {
    const [x2, y2] = sections[0].pts[(k + 1) % n];
    return sum + x * y2 - x2 * y;
  }, 0);
  const out = (a, b) => (area > 0 ? [b[1] - a[1], a[0] - b[0], 0] : [a[1] - b[1], b[0] - a[0], 0]);
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const into = pick(i, k);
      if (into) quad(into, [rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]], out(sections[i].pts[k], sections[i].pts[(k + 1) % n]));
    }
  }
  for (const [ring, end, sign] of [[rings[0], -1, -1], [rings[rings.length - 1], rings.length - 1, 1]]) {
    const into = pick(end);
    if (!into) continue;
    const middle = [0, 1, 2].map((d) => ring.reduce((sum, v) => sum + v[d], 0) / n);
    for (let k = 0; k < n; k += 1) tri(into, middle, ring[k], ring[(k + 1) % n], [0, 0, sign]);
  }
}

// A hoop of quads round an axis along z through [x, y]: from radius r0 at z0 to r1 at z1, facing
// out from the axis ('out'), in toward it ('in') or along `face` ([0, 0, +-1]) for a flat ring.
function hoop(into, [x, y], r0, z0, r1, z1, sides, face = 'out') {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * 2 * P);
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const m = [(ca + cb) / 2, (sa + sb) / 2, 0];
    const facing = face === 'out' ? m : face === 'in' ? m.map((v) => -v) : face;
    const normals = face === 'out' ? [[ca, sa, 0], [cb, sb, 0], [cb, sb, 0], [ca, sa, 0]] : null;
    quad(into, [[x + r0 * ca, y + r0 * sa, z0], [x + r0 * cb, y + r0 * sb, z0], [x + r1 * cb, y + r1 * sb, z1], [x + r1 * ca, y + r1 * sa, z1]], facing, undefined, normals);
  }
}

// A dome over [x, y, z] of radius r: `sides` round and `rows` up to its crown.
function dome(into, [x, y, z], r, sides, rows) {
  const point = (i, j) => {
    const a = (i / sides) * 2 * P;
    const e = (j / rows) * (P / 2);
    return [x + r * Math.cos(e) * Math.cos(a), y + r * Math.sin(e), z + r * Math.cos(e) * Math.sin(a)];
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < sides; i += 1) {
      const corners = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      const out = sub(corners[0], [x, y, z]);
      if (j === rows - 1) tri(into, corners[0], corners[1], corners[2], out);
      else quad(into, corners, out);
    }
  }
}

// A strip of width w from a to b on a flat face, a hair off it along `normal`, facing out only: a
// frame member on glass, seen from outside and not from within.
function strip(into, a, b, w, normal) {
  const along = unit(sub(b, a));
  const across = unit(cross(normal, along)).map((v) => (v * w) / 2);
  const lift = normal.map((v) => v * 0.012);
  const at = (p, s) => [0, 1, 2].map((d) => p[d] + s * across[d] + lift[d]);
  quad(into, [at(a, -1), at(b, -1), at(b, 1), at(a, 1)], normal);
}

// A heap made into one mesh in its material, its faces mapped: 'skin' in hull metres on the plane
// each face is most square to, 'plan' over the planform painting, else as built.
function heap(parent, into, material, map = 'skin', shadow = true) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  if (map === 'skin') skinUV(geometry);
  if (map === 'plan') {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, planU(position.getX(i)), planV(position.getZ(i)));
  }
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = shadow;
  made.receiveShadow = shadow;
  parent.add(made);
  return made;
}

///////////////
// The disc and the forward body
///////////////

// The half-disc: lathed round its middle over the after half in 24 facets, from the flat top out
// over the chamfer to the rim, the band of vents set in round the rim between a lip above and
// below, then in under the chamfered belly to the flat.
function after(h) {
  const [cx, cz] = disc.at;
  const N = 24;
  const R = disc.r;
  const IN = R - 0.2;                               // the vent band, set in
  const [r0, r1] = disc.rim;
  const profile = [
    [0, disc.top],
    [disc.flat, disc.top, h.top],                   // the flat top
    [R, r1, h.top],                                 // the chamfer down to the rim
    [R, r1 - 0.2, h.white],                         // the upper lip
    [IN, r1 - 0.2, h.dark],
    [IN, r0 + 0.2, h.vent],                         // the vents
    [R, r0 + 0.2, h.dark],
    [R, r0, h.white],                               // the lower lip
    [disc.under, disc.belly, h.belly],              // the chamfered belly
    [0, disc.belly, h.belly],                       // the flat belly
  ];
  const at = (r, b, y) => [cx + r * Math.sin(b), y, cz + r * Math.cos(b)];
  for (let k = 0; k < N; k += 1) {
    const [b0, b1] = [P / 2 + (P * k) / N, P / 2 + (P * (k + 1)) / N];
    const bm = (b0 + b1) / 2;
    for (let i = 1; i < profile.length; i += 1) {
      const [ra, ya] = profile[i - 1];
      const [rb, yb, into] = profile[i];
      const [nr, ny] = [-(yb - ya), rb - ra];
      const facing = [nr * Math.sin(bm), ny, nr * Math.cos(bm)];
      if (ra === 0) tri(into, at(0, b0, ya), at(rb, b0, yb), at(rb, b1, yb), facing);
      else if (rb === 0) tri(into, at(ra, b0, ya), at(ra, b1, ya), at(0, b0, yb), facing);
      else quad(into, [at(ra, b0, ya), at(ra, b1, ya), at(rb, b1, yb), at(rb, b0, yb)], facing, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  // Low hatches raised on the flat top between the stripes, [bearing from aft, radius, wide, long].
  for (const [a, r, wide, long] of [[22, 3.4, 0.9, 1.3], [52, 4.4, 0.8, 1.1], [76, 3.2, 0.7, 0.9], [28, 6.6, 1.0, 0.7], [76, 6.6, 0.8, 0.6]]) {
    for (const side of [-1, 1]) {
      const b = P + side * a * D;
      const [x, , z] = at(r, b, 0);
      slab({ all: h.white, '-y': null }, [x - wide / 2, disc.top, z - long / 2], [x + wide / 2, disc.top + 0.08, z + long / 2]);
    }
  }
}

// The forward body between the pods, the disc's section carried forward from its straight edge,
// open from the ground to the slot's roof where the ramp passage runs forward to the ramp; and the
// low body forward of it to the cockpit block, under the spine, between the tube housings.
function forward(h) {
  const [s0, s1] = [slot.x - slot.half, slot.x + slot.half];
  const faces = { '+y': h.top, '-y': h.belly, all: h.white };
  slab(faces, [s1, body.belly, body.z[0]], [body.half, body.top, body.z[1]]);
  slab(faces, [-body.half, body.belly, body.z[0]], [s0, body.top, body.z[1]]);
  slab(faces, [s0, body.belly, body.z[0]], [s1, body.top, slot.z[0]]);
  slab({ ...faces, '-y': h.dark }, [s0, slot.roof, slot.z[0]], [s1, body.top, slot.z[1]]);
  // The dark band across the body's face under the housings, behind the ramp and the legs.
  slab({ all: null, '+z': h.dark }, [-body.half + 0.1, body.belly + 0.15, body.z[1]], [s0 - 0.02, housings.y[0] - 0.1, body.z[1] + 0.03]);
  slab({ all: null, '+z': h.dark }, [s1 + 0.02, body.belly + 0.15, body.z[1]], [body.half - 0.1, housings.y[0] - 0.1, body.z[1] + 0.03]);
  // Forward of it to the block, under the spine.
  const span = [-cab.half, cab.half];
  loft([
    { z: body.z[1] - 0.1, pts: octagon(span, [body.belly, body.top - 0.1], 0.3) },
    { z: cab.z[0] + 0.05, pts: octagon(span, [body.belly, body.top - 0.1], 0.3) },
  ], (i, k) => (i !== 0 ? null : k === 0 || k === 1 || k === 7 ? h.brown : k >= 3 && k <= 5 ? h.rust : h.white));
}

///////////////
// The pods
///////////////

// A pod's section at [inner, outer] x and [low, high] y (05, 07, 10, 11, 17): chamfered under
// both edges and broadly over its outer top edge, the dark band recessed along its outer face.
// For the starboard pod the x are negative; the order round stays the same.
function podSection(xi, xo, y0, y1, s, [b0, b1, deep] = [2.45, 2.95, 0.3]) {
  const o = (x) => s * x;
  return [
    [o(xi + 0.4), y0], [o(xo - 0.7), y0], [o(xo), y0 + 0.7], [o(xo), b0], [o(xo - deep), b0 + 0.08], [o(xo - deep), b1 - 0.08],
    [o(xo), b1], [o(xo), y1 - 0.9], [o(xo - 1.1), y1], [o(xi + 0.3), y1], [o(xi), y1 - 0.3], [o(xi), y0 + 0.4],
  ];
}

// The channel down the middle of each pod's outer flank, [bottom, top, depth]: the grey-green
// housing the ribbed tubes lie in, seen lengthwise from the side and the bow quarter (07, 13).
const CHANNEL = [1.75, 3.65, 1.0];

// In the channel, the bundle (07, 13): two long ribbed tubes laid fore and aft, the grey-green
// U-frame round them with its rounded end forward, and a lip along the frame's open after side.
function tubeBundle(h, s, xo) {
  const [b0, b1] = CHANNEL;
  const yc = (b0 + b1) / 2;
  const r = (b1 - b0) / 2 - 0.08;
  const [za, zc] = [0.5, 5.34 - r];                 // the bundle's after end, the U cap's middle
  const [xa, xb] = [s * (xo - 0.95), s * (xo - 0.12)];
  const [lo, hi] = [Math.min(xa, xb), Math.max(xa, xb)];
  for (const ty of [yc - 0.36, yc + 0.36]) rod(h.ribbed, [s * (xo - 0.5), ty, za], [s * (xo - 0.5), ty, zc + 0.15], 0.3, 12);
  // The U: rails along the top and bottom of the bundle, round the forward end.
  const path = [[za, yc + r]];
  for (let k = 0; k <= 12; k += 1) {
    const a = P / 2 - (P * k) / 12;
    path.push([zc + r * Math.cos(a), yc + r * Math.sin(a)]);
  }
  path.push([za, yc - r]);
  const rim = 0.16;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [p, q] = [path[i], path[i + 1]];
    const n = unit([0, q[0] - p[0], -(q[1] - p[1])]);
    const inset = (v, k) => [v[0] - n[2] * k, v[1] - n[1] * k];
    const [pi, qi] = [inset(p, rim), inset(q, rim)];
    const pt = (x, [z, y]) => [x, y, z];
    quad(h.tube, [pt(lo, p), pt(hi, p), pt(hi, q), pt(lo, q)], [0, n[1], n[2]]);
    quad(h.tube, [pt(lo, pi), pt(hi, pi), pt(hi, qi), pt(lo, qi)], [0, -n[1], -n[2]]);
    quad(h.tube, [pt(s > 0 ? hi : lo, p), pt(s > 0 ? hi : lo, q), pt(s > 0 ? hi : lo, qi), pt(s > 0 ? hi : lo, pi)], [s, 0, 0]);
  }
}

// Each pod lofted from the disc's edge to its blunt nose: its top chamfered down and its outer
// corner cut back over the last of its length (07, 17). Rust-red, the middle of its flanks grey-
// white, its belly rust-brown, the band dark. A small fitting points forward from the band at each
// nose (07, 14), and the beam guns stand off the pods' after ends (01, 02, 07, 17).
function podsPart(h) {
  const [xi, xo] = pods.x;
  const [y0, y1] = pods.y;
  const nose = pods.z[1];
  const flank = (i, k) => {
    if (i < 0 || i > 3) return h.rust;
    if (k === 0 || k === 1 || k === 11) return h.brown;
    if (k >= 3 && k <= 5) return i === 1 ? h.tube : h.dark;
    if (k === 7 || k === 8 || k === 9) return h.rust;
    return i === 1 ? h.white : h.rust;
  };
  for (const s of [-1, 1]) {
    loft([
      { z: pods.z[0], pts: podSection(xi, xo, y0, y1, s) },
      { z: 0.4, pts: podSection(xi, xo, y0, y1, s) },
      { z: 0.46, pts: podSection(xi, xo, y0, y1, s, CHANNEL) },
      { z: 5.34, pts: podSection(xi, xo, y0, y1, s, CHANNEL) },
      { z: 5.4, pts: podSection(xi, xo, y0, y1, s) },
      { z: nose - pods.nose, pts: podSection(xi, xo, y0, y1 - 0.35, s) },
      { z: nose, pts: podSection(xi, xo - 1.4, y0 + 0.25, y1 - 1.1, s) },
    ], (i, k) => flank(i < 0 ? i : i === 0 ? 0 : i <= 3 ? 1 : i - 2, k));
    tubeBundle(h, s, xo);
    // A raised seam up each flank between the rust ends and the grey middle.
    const [sx0, sx1] = [s * (xo - 0.02), s * (xo + 0.04)];
    for (const z of [0.4, 5.4]) {
      slab({ all: h.dark, '-z': null, '+z': null }, [Math.min(sx0, sx1), y0 + 0.75, z - 0.06], [Math.max(sx0, sx1), 2.43, z + 0.06]);
      slab({ all: h.dark, '-z': null, '+z': null }, [Math.min(sx0, sx1), 2.97, z - 0.06], [Math.max(sx0, sx1), y1 - 0.95, z + 0.06]);
    }
    // Two hatches raised on the pod's top.
    for (const [z0, z1] of [[-0.8, 0.9], [2.4, 4.6]]) slab({ all: h.rust, '-y': null }, [s > 0 ? xi + 0.6 : -xo + 1.4, y1, z0], [s > 0 ? xo - 1.4 : -xi - 0.6, y1 + 0.07, z1]);
    // The nose fitting: a mount in the band and a short barrel forward.
    const nx = s * (xo - 2.0);
    slab({ all: h.gun }, [nx - 0.18, 2.5, nose - 0.3], [nx + 0.18, 2.9, nose + 0.2]);
    rod(h.gun, [nx, 2.7, nose + 0.2], [nx, 2.7, nose + 1.0], 0.07, 8);
    rod(h.dark, [nx, 2.7, nose + 0.95], [nx, 2.7, nose + 1.1], 0.09, 8);
    // The beam gun: its bracket off the pod's after end, the breech, and twin barrels forward.
    const gx = s * guns.x;
    const [bx0, bx1] = [s * (xo - 0.05), s * (guns.x - 0.1)];
    slab({ all: h.gun }, [Math.min(bx0, bx1), guns.y - 0.25, guns.z - 0.55], [Math.max(bx0, bx1), guns.y + 0.25, guns.z + 0.35]);
    rod(h.gun, [gx, guns.y, guns.z - 0.75], [gx, guns.y, guns.z + 0.6], 0.15, 10);
    slab({ all: h.dark }, [gx - 0.12, guns.y - 0.12, guns.z - 0.9], [gx + 0.12, guns.y + 0.12, guns.z - 0.75]);
    for (const dx of [-0.08, 0.08]) {
      rod(h.dark, [gx + dx, guns.y, guns.z + 0.6], [gx + dx, guns.y, guns.z + guns.long - 0.6], 0.045, 8);
      rod(h.gun, [gx + dx, guns.y, guns.z + guns.long - 0.75], [gx + dx, guns.y, guns.z + guns.long - 0.6], 0.06, 8);
    }
  }
}

///////////////
// The cockpit block
///////////////

// Two stacked boxes, rust-brown below and rust-red above, their fronts' edges cut back, their sides
// grey-white from the block's after end to the forward rust; the glazed band recessed between
// them across the front and wrapping its forward sides (10, 11, 12), solid aft of the side glazing.
// The glass carries its frame on its outer face: across the front the six-sided frame, a bar
// across the middle and a diagonal strut from each end of it up and down to the corners round the
// trapezoid panes (11); along each side posts with braces between them (12); a post at each corner.
function blockPart(h) {
  const span = [-cab.half, cab.half];
  const [g0, g1] = cab.glass;
  const front = cab.z[1];
  const box = ([y0, y1], low) => {
    const tone = low ? h.brown : h.rust;
    loft([
      { z: cab.z[0], pts: octagon(span, [y0, y1], 0.22) },
      { z: front - 1.6, pts: octagon(span, [y0, y1], 0.22) },
      { z: front - 0.22, pts: octagon(span, [y0, y1], 0.22) },
      { z: front, pts: octagon([span[0] + 0.16, span[1] - 0.16], [y0 + (low ? 0.16 : 0.1), y1 - (low ? 0.1 : 0.16)], 0.12) },
    ], (i, k) => (i === 0 && (k === 2 || k === 6) ? h.white : tone));
  };
  box([cab.y[0], g0], true);
  box([g1, cab.y[1]], false);
  // The band, solid aft of the side glazing; the glass forward of it, recessed.
  const inset = cab.half - cab.recess;
  slab({ '+y': null, '-y': null, '-z': null, all: h.white }, [-cab.half, g0, cab.z[0]], [cab.half, g1, cab.sides[0]]);
  const glassFront = front - cab.recess;
  quad(h.glass, [[-inset, g0, glassFront], [inset, g0, glassFront], [inset, g1, glassFront], [-inset, g1, glassFront]], [0, 0, 1]);
  for (const s of [-1, 1]) quad(h.glass, [[s * inset, g0, cab.sides[0]], [s * inset, g0, glassFront], [s * inset, g1, glassFront], [s * inset, g1, cab.sides[0]]], [s, 0, 0]);
  // The front frame.
  const fz = [0, 0, 1];
  const mid = (g0 + g1) / 2;
  const at = (x, y) => [x, y, glassFront];
  strip(h.frame, at(-1.45, mid), at(1.45, mid), 0.09, fz);
  for (const s of [-1, 1]) {
    strip(h.frame, at(s * 1.45, mid), at(s * 1.78, g1 - 0.02), 0.08, fz);
    strip(h.frame, at(s * 1.45, mid), at(s * (inset - 0.08), g0 + 0.02), 0.08, fz);
    strip(h.frame, at(s * (inset - 0.05), g0), at(s * (inset - 0.05), g1), 0.1, fz);
  }
  strip(h.frame, at(-inset, g1 - 0.04), at(inset, g1 - 0.04), 0.08, fz);
  strip(h.frame, at(-inset, g0 + 0.04), at(inset, g0 + 0.04), 0.08, fz);
  // The side frames: posts, and a brace across each bay, alternately.
  const posts = [cab.sides[0] + 0.05, 9.55, 10.5, glassFront - 0.06];
  for (const s of [-1, 1]) {
    const n = [s, 0, 0];
    const on = (z, y) => [s * inset, y, z];
    posts.forEach((z, i) => {
      strip(h.frame, on(z, g0), on(z, g1), 0.1, n);
      if (i < posts.length - 1) strip(h.frame, on(z, i % 2 ? g1 : g0), on(posts[i + 1], i % 2 ? g0 : g1), 0.07, n);
    });
    strip(h.frame, on(cab.sides[0], g1 - 0.04), on(glassFront, g1 - 0.04), 0.07, n);
    strip(h.frame, on(cab.sides[0], g0 + 0.04), on(glassFront, g0 + 0.04), 0.07, n);
  }
  // On the roof, a raised hatch and a dark slot aft of it (02); a vent low on each side.
  slab({ all: h.rust, '-y': null }, [-0.75, cab.y[1], 8.6], [0.75, cab.y[1] + 0.1, 10.0]);
  slab({ all: h.dark, '-y': null }, [-0.5, cab.y[1], 7.0], [0.5, cab.y[1] + 0.03, 8.1]);
  for (const s of [-1, 1]) slab({ all: null, [s > 0 ? '+x' : '-x']: h.vent }, [s * cab.half - 0.02, 1.15, 7.0], [s * cab.half + 0.02, 1.9, 9.2]);
}

///////////////
// Over the disc: the spine, the engines, the turret
///////////////

// The raised spine box on the centre line from the stern to the block, rust-topped with grey
// sides, a hatch and two vent boxes along it; the two raised engine boxes either side of it over
// the after disc, rising from it forward and ending aft in the round nozzles, each nozzle a
// housing with a lip round its mouth and a dark throat, and the bar across both (03, 15, 44); the
// turret's dome on the spine over the turret access, with its twin barrels (02, 03).
function topsides(h) {
  const tone = (i, k) => (i < 0 || i > 1 ? h.rust : k >= 3 && k <= 5 ? h.rust : h.white);
  const sy = [disc.top - 0.2, spine.top];
  loft([
    { z: spine.z[0], pts: octagon([-spine.half + 0.25, spine.half - 0.25], [sy[0], sy[1] - 0.5], 0.12) },
    { z: spine.z[0] + 0.8, pts: octagon([-spine.half, spine.half], sy, 0.28) },
    { z: spine.z[1], pts: octagon([-spine.half, spine.half], sy, 0.28) },
  ], tone);
  slab({ all: h.rust, '-y': null }, [-0.8, spine.top, 3.0], [0.8, spine.top + 0.12, 4.6]);
  for (const [z0, z1] of [[-1.6, 0.4], [-9.4, -7.6]]) slab({ all: h.white, '-y': null, '+y': h.vent }, [-0.7, spine.top, z0], [0.7, spine.top + 0.22, z1]);
  // The engine boxes and the nozzles.
  const { half, z: [ez0, ez1], top } = engines.box;
  const back = engines.z + 0.9;                     // where a box meets its nozzle's housing
  const housing = engines.r + 0.18;                 // the housing's radius
  for (const s of [-1, 1]) {
    const x = s * engines.x;
    const span = [x - half, x + half];
    loft([
      { z: ez1, pts: octagon([x - half * 0.6, x + half * 0.6], [disc.top - 0.15, disc.top + 0.15], 0.08) },
      { z: ez1 - 1.9, pts: octagon(span, [disc.top - 0.3, top], 0.35) },
      { z: back, pts: octagon(span, [engines.y - housing + 0.08, top], 0.35) },
    ], tone);
    // Dark grilles along each box's flanks (03).
    for (const side of [-1, 1]) {
      const fx = x + side * half;
      slab({ all: null, [side > 0 ? '+x' : '-x']: h.vent }, [fx - 0.02, disc.top + 0.05, ez0 + 1.6], [fx + 0.02, top - 0.5, ez1 - 2.4]);
    }
    const c = [x, engines.y];
    hoop(h.white, c, housing, back, housing, engines.z + 0.15, 24, 'out');
    hoop(h.gun, c, housing + 0.04, back - 0.25, housing + 0.04, back - 0.45, 24, 'out');
    hoop(h.gun, c, housing + 0.05, engines.z + 0.15, housing + 0.05, engines.z + 0.02, 24, 'out');
    hoop(h.gun, c, housing + 0.05, engines.z + 0.02, engines.r - 0.02, engines.z + 0.02, 24, [0, 0, -1]);
    hoop(h.dark, c, engines.r - 0.02, engines.z + 0.02, engines.r - 0.2, engines.z + 0.4, 24, 'in');
  }
  // The bar across both nozzles, its knuckles, and its bracket to the stern.
  const barZ = engines.z - 0.12;
  const reach = engines.x + housing;
  rod(h.gun, [-reach, engines.y, barZ], [reach, engines.y, barZ], 0.12, 12);
  for (const s of [-1, 1]) slab({ all: h.dark }, [s * reach - 0.1, engines.y - 0.16, barZ - 0.12], [s * reach + 0.1, engines.y + 0.16, barZ + 0.12]);
  slab({ all: h.gun }, [-0.3, engines.y - 0.18, barZ], [0.3, engines.y + 0.18, spine.z[0] + 0.2]);
  // The turret: its ring, a low rust dome, the gun's mantlet and twin barrels forward off its port
  // side, kept under the gunner's eye line, a sight on top.
  const [tx, tz] = turret.at;
  dome(h.rust, [tx, turret.y + 0.1, tz], turret.r * 0.85, 16, 5);
  for (let k = 0; k < 16; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / 16) * 2 * P);
    const r = turret.r + 0.08;
    quad(h.gun, [[tx + r * Math.cos(a), turret.y, tz + r * Math.sin(a)], [tx + r * Math.cos(b), turret.y, tz + r * Math.sin(b)], [tx + r * Math.cos(b), turret.y + 0.12, tz + r * Math.sin(b)], [tx + r * Math.cos(a), turret.y + 0.12, tz + r * Math.sin(a)]], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)]);
  }
  slab({ all: h.gun }, [tx + 0.3, turret.y + 0.12, tz + 0.5], [tx + 0.86, turret.y + 0.44, tz + 1.0]);
  for (const dx of [0.45, 0.71]) rod(h.dark, [tx + dx, turret.y + 0.28, tz + 1.0], [tx + dx, turret.y + 0.28, tz + 2.6], 0.055, 8);
  slab({ all: h.dark }, [tx - 0.12, turret.y + 0.9, tz - 0.25], [tx + 0.12, turret.y + 1.0, tz + 0.15]);
}

///////////////
// The tube housings
///////////////

// The U of a housing in side view, [z, y] round its outer (r 0.75) or inner (r 0.55) edge: along
// the top from the forward body's face, round the rounded front, back along the bottom.
function uPath(r, top, bottom) {
  const zc = housings.z[1] - 0.75;
  const yc = (housings.y[0] + housings.y[1]) / 2;
  const pts = [[body.z[1], top]];
  for (let k = 0; k <= 8; k += 1) {
    const a = P / 2 - (P * k) / 8;
    pts.push([zc + r * Math.cos(a), yc + r * Math.sin(a)]);
  }
  pts.push([body.z[1], bottom]);
  return pts;
}

// Between the spine and each pod, the grey-green housing (05, 06, 10, 11, 12, 13): a U-shaped frame
// down each side, its rounded end forward, a hood between them over the bundle of ribbed tubes and
// a lip under their forward ends, open underneath where the ramp comes down; each tube ends forward
// in a chamfered cap, a rail across the caps. Nothing in the starboard housing's middle comes
// lower than its frames, clear of the owner's head on the way up the ramp.
function housingsPart(h) {
  const [y0, y1] = housings.y;
  const outer = uPath(0.75, y1, y0);
  const inner = uPath(0.55, y1 - 0.2, y0 + 0.2);
  const pt = (x, [z, y]) => [x, y, z];
  const band = (xa, xb, from, to, sides) => {
    for (let i = from; i < to; i += 1) {
      const [p, q] = [outer[i], outer[i + 1]];
      const [pi, qi] = [inner[i], inner[i + 1]];
      const facing = [0, q[0] - p[0], -(q[1] - p[1])];
      quad(h.tube, [pt(xa, p), pt(xb, p), pt(xb, q), pt(xa, q)], facing);
      quad(h.tube, [pt(xa, pi), pt(xb, pi), pt(xb, qi), pt(xa, qi)], facing.map((v) => -v));
      if (sides) {
        quad(h.tube, [pt(xa, p), pt(xa, q), pt(xa, qi), pt(xa, pi)], [-1, 0, 0]);
        quad(h.tube, [pt(xb, p), pt(xb, q), pt(xb, qi), pt(xb, pi)], [1, 0, 0]);
      }
    }
  };
  const last = outer.length - 1;
  const zEnd = housings.z[1] - 0.72;
  for (const s of [-1, 1]) {
    const [lo, hi] = [Math.min(s * housings.x[0], s * housings.x[1]), Math.max(s * housings.x[0], s * housings.x[1])];
    band(lo, lo + 0.4, 0, last, true);
    band(hi - 0.4, hi, 0, last, true);
    band(lo + 0.4, hi - 0.4, 0, 3, false);
    band(lo + 0.4, hi - 0.4, last - 2, last, false);
    // The tubes, three across in two rows, ribbed, each with its cap; the rail across their ends.
    for (const ty of [y0 + 0.5, y1 - 0.5]) {
      for (const f of [0.2, 0.5, 0.8]) {
        const tx = lo + 0.4 + (hi - lo - 0.8) * f;
        rod(h.ribbed, [tx, ty, body.z[1]], [tx, ty, zEnd], 0.24, 10);
        hoop(h.gun, [tx, ty], 0.24, zEnd, 0.15, zEnd + 0.22, 8, 'out');
        hoop(h.gun, [tx, ty], 0.15, zEnd + 0.22, 0, zEnd + 0.22, 8, [0, 0, 1]);
      }
    }
    slab({ all: h.dark }, [lo + 0.4, (y0 + y1) / 2 - 0.05, zEnd - 0.05], [hi - 0.4, (y0 + y1) / 2 + 0.05, zEnd + 0.1]);
  }
}

///////////////
// Under the hull
///////////////

// The landing gear: under each pod, under the cockpit block and two aft under the disc, each a
// pair of screw-jack struts from a mount plate under the hull to a knuckle on a flat sled pad with
// upturned ends, braced by an angled strut, all of one leg folding away together (07, 10, 11).
function gear(g, paint) {
  for (const [x, z] of legs) {
    const top = bellyAt(x, z);
    const foot = leg(g);
    const metal = bin();
    const dark = bin();
    slab({ all: metal }, [x - 0.36, 0, z - 0.8], [x + 0.36, 0.07, z + 0.8]);
    for (const s of [-1, 1]) {
      const along = unit([0, 0.21, s * 0.3]);
      const up = unit([0, 0.3, -s * 0.21]);
      block(metal, [x, 0.14, z + s * 0.95], [[1, 0, 0], up, along], [0.36, 0.035, 0.18]);
    }
    slab({ all: dark }, [x - 0.2, 0.07, z - 0.28], [x + 0.2, 0.24, z + 0.28]);
    slab({ all: dark }, [x - 0.36, top - 0.12, z - 0.36], [x + 0.36, top, z + 0.36]);
    const long = top - 0.12 - 0.24;
    for (const dx of [-0.17, 0.17]) {
      rod(metal, [x + dx, 0.22, z], [x + dx, top - 0.12, z], 0.06, 8);
      rod(dark, [x + dx, 0.24 + long * 0.5, z], [x + dx, top - 0.12, z], 0.095, 8);
    }
    rod(metal, [x, 0.22, z - 0.6], [x, top - 0.15, z + 0.08], 0.05, 6);
    heap(foot, metal, paint.gun);
    heap(foot, dark, paint.dark);
  }
}

// The fairing that takes the ramp's plate when it is shut: a cheek either side of it under the
// starboard housing, from the housing's underside down past the plate, so the shut plate reads as
// the floor of a bay under the housing and not a shelf (07, 10: the ramp hangs from under the
// housing, between pod and block). The cheeks stand clear of the plate's swing and of the way up.
function fairing(h) {
  const reach = HINGE[2] + RAMP_LONG + 0.08;
  for (const s of [-1, 1]) {
    const x = slot.x + s * (RAMP_HALF + 0.09);
    slab({ all: h.white, '+y': null }, [x - 0.04, HINGE[1] - 0.16, body.z[1]], [x + 0.04, housings.y[0], reach]);
    slab({ all: h.dark, '+y': null }, [x - 0.05, HINGE[1] - 0.2, body.z[1]], [x + 0.05, HINGE[1] - 0.14, reach + 0.02]);
  }
}

// The probe hanging below the bow (13): a collar under the block, the thin mast, a small fork.
function probePart(h) {
  const [x, z] = probe.at;
  slab({ all: h.dark }, [x - 0.09, probe.y[1] - 0.05, z - 0.09], [x + 0.09, cab.y[0], z + 0.09]);
  rod(h.gun, [x, probe.y[1] - 0.05, z], [x, probe.y[0] + 0.06, z], 0.03, 6);
  slab({ all: h.gun }, [x - 0.16, probe.y[0] + 0.04, z - 0.025], [x + 0.16, probe.y[0] + 0.08, z + 0.025]);
  for (const dx of [-0.14, 0.14]) slab({ all: h.gun }, [x + dx - 0.02, probe.y[0], z - 0.02], [x + dx + 0.02, probe.y[0] + 0.05, z + 0.02]);
}

///////////////
// Build
///////////////

export function build(g, m) {
  const paint = paints();
  const h = Object.fromEntries(Object.keys(paint).map((name) => [name, bin()]));
  after(h);
  forward(h);
  podsPart(h);
  blockPart(h);
  topsides(h);
  housingsPart(h);
  fairing(h);
  probePart(h);
  const mapping = { top: 'plan', belly: 'plan', vent: 'own', ribbed: 'own' };
  for (const name of Object.keys(h)) heap(g, h[name], paint[name], mapping[name] ?? 'skin', name !== 'frame' && name !== 'glass');
  gear(g, paint);

  const fire = fires(g, [[engines.x, engines.y, engines.z - 0.01], [-engines.x, engines.y, engines.z - 0.01]], engines.r);

  // The landing lamps under the pods' noses and the block, out once the ship is airborne.
  const lamps = [];
  const lens = basic('#FFF1DA', { fog: false });
  for (const [x, y, z] of [[8.15, pods.y[0], 6.9], [-8.15, pods.y[0], 6.9], [0, cab.y[0], 11.0]]) {
    const lamp = glow(g, '#FFF0D8', 1.4, x, y - 0.1, z, 0.55);
    lamp.userData.rest = 0.55;
    lamps.push(lamp);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), lens);
    disk.rotation.x = Math.PI / 2;
    disk.position.set(x, y - 0.01, z);
    g.add(disk);
  }

  const { ramp: swing, spill, strips } = ramp(g, m);
  const row = jets(g);
  // Outside, the jets fire from the hull's own height over its berth while the bay lifts or lands
  // it; aboard, flying() fires them from the cabin's drive.
  const berth = { y: null, x: 0, z: 0 };
  const watch = g.children.find((child) => child.isMesh);
  if (watch) {
    watch.onBeforeRender = () => {
      const e = g.matrixWorld.elements;
      if (berth.y === null) [berth.x, berth.y, berth.z] = [e[12], e[13], e[14]];
      const rise = e[13] - berth.y;
      row.userData.lift = rise > 0.04 && rise < 7 && Math.hypot(e[12] - berth.x, e[14] - berth.z) < 1.5;
      row.visible = row.userData.lift || !!row.userData.aboard;
    };
  }
  return { ramp: swing, spill, strips, glows: fire.glows, ring: fire.ring, core: fire.core, jets: row, lamps };
}
