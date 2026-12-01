// The Kestrel's markings and lamps, laid on the hull from outside (design.md section 3; frames 07,
// 08, 09, 15, 16, 18, 19, 20, 22, 24).
//
//   build(g, m, parts)     lays the livery, the registration, the stencils and the weathering on
//                          the hull group and sets the lamps in it; returns the marks idle works
//                          (the entry keeps them as parts.marks)
//   idle(t, marks, drive)  the lamps with what the ship is doing: nav and tail lamps steady once it
//                          is powered, the beacons flashing while the engines run, the strobes
//                          double-flashing in flight, the landing lamp lit in the lift and the land
//
// A working courier's paint (frames 15, 16): a plain white body and one strong colour, the
// operator's orange, on the fins and tip fairings (the hull builds them in it); a black anti-glare
// panel over the nose (07, 09); a thin orange cheatline under the canopy rails; the operator,
// FARLINE PARCEL, an invented carrier like no real one, on the hump over the hold and small on the
// fins' inner faces; the registration KS-07 on the fins and the nose. The stencils of a jet a crew
// climbs into (18, 19, 20, 24): the yellow RESCUE arrow pointing down at the canopy release with
// its placard, WARNING triangles and red-and-white DANGER chevrons at the intakes, the crew's roles
// (never their names) under the rails, NO STEP and the walkway, BEWARE OF BLAST by the nozzles, the
// lift ports and the nose thrusters, the kick steps, the ladder's bay door, panel numbers.
// Weathering is painted, not built: soot aft of the nozzles, staining behind the lift ports, grime
// along the panel lines aft of the wing roots, scuffs on the walkway and a slight unevenness
// across the heat tiles.
//
// Every picture is drawn once on one sheet (kit.stencil letters the stencils) and laid on the skin
// as one mesh, one draw call: each patch is a grid of points cast onto the hull as built, so it
// stands 6 mm proud of whatever the hull part made there, never under it, and polygon offset keeps
// it off the skin. The ladder's bay door moves, so its LADDER is a kit.lettering decal of its own
// on the door. The lamps are kit.lit lenses with glow sprites; no point lights.
import { THREE, std, glow, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { PAL, FACE, batch, lit, stencil, lettering, decal, hash, clamp, motion } from './kit.js';
import {
  sectionAt, WING, leAt, teAt, wingTop, wingThick, NACELLE, NOZZLE, LIFTS, RCS, FIN, TAIL, NOSE,
  CARGO, KICK, WALKWAY, LADDER, WINDSCREEN, GEAR,
} from './plan.js';
import { level } from './burn.js';
import * as hull from './hull.js';

const PROUD = 0.006;                                // how far a decal stands off the skin
const INK = '#1E2226';                              // the stencils' black
const NAVY = '#1F2A36';                             // the operator's dark
const RED = '#C8342A';                              // PAL.danger, as paint
const LIGHT = '#F4F4F0';                            // white paint on a placard

///////////////
// The skin
///////////////

// The hull as built, as a list of triangles in the hull group's own coordinates, so a decal can be
// cast onto it: every mesh under `roots` but, under g itself, what moves (the canopy, the cargo
// door, the gear and its doors), what stays on the deck, glass and the lit parts.
function skinOf(g, roots, moving) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert();
  const into = new THREE.Matrix4();
  const meshes = [];
  const mats = [];
  const skip = (o) => {
    for (let at = o; at && at !== g; at = at.parent) if (!at.visible || at.userData.gear || at.userData.ground || moving.has(at)) return true;
    const material = o.material;
    return Array.isArray(material) || material.transparent || material.isMeshBasicMaterial;
  };
  for (const root of roots) {
    root.traverse((o) => {
      if (o.isMesh && !(root === g && skip(o))) meshes.push(o);
    });
  }
  const count = meshes.reduce((sum, o) => sum + Math.floor((o.geometry.index ?? o.geometry.attributes.position).count / 3), 0);
  const tri = new Float32Array(count * 9);
  let w = 0;
  for (const o of meshes) {
    const e = into.multiplyMatrices(back, o.matrixWorld).elements;
    const at = o.geometry.attributes.position;
    const index = o.geometry.index?.array;
    const corners = index ? index.length : at.count;
    for (let i = 0; i < corners - (corners % 3); i += 1) {
      const v = index ? index[i] : i;
      const [x, y, z] = [at.getX(v), at.getY(v), at.getZ(v)];
      tri[w] = e[0] * x + e[4] * y + e[8] * z + e[12];
      tri[w + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      tri[w + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      w += 3;
      if (i % 3 === 0) mats.push(o.material);
    }
  }
  const box = new Float32Array(count * 6);
  for (let k = 0; k < count; k += 1) {
    for (let c = 0; c < 3; c += 1) {
      const a = tri[k * 9 + c];
      const b = tri[k * 9 + 3 + c];
      const d = tri[k * 9 + 6 + c];
      box[k * 6 + c] = Math.min(a, b, d);
      box[k * 6 + 3 + c] = Math.max(a, b, d);
    }
  }
  return { tri, box, count, mats };
}

// The triangles of the skin that reach into the box lo..hi, by number.
function near(sk, lo, hi) {
  const found = [];
  for (let k = 0; k < sk.count; k += 1) {
    const b = k * 6;
    if (sk.box[b] <= hi[0] && sk.box[b + 3] >= lo[0] && sk.box[b + 1] <= hi[1] && sk.box[b + 4] >= lo[1] && sk.box[b + 2] <= hi[2] && sk.box[b + 5] >= lo[2]) found.push(k);
  }
  return found;
}

// The first point of the skin on the line from `from` along `way` (a unit vector) within `reach`,
// among the triangles `list`, with the skin's normal there turned to face back along the line.
function cast(sk, list, from, way, reach) {
  let best = reach;
  let normal = null;
  let found = -1;
  const t = sk.tri;
  const [wx, wy, wz] = way;
  for (const k of list) {
    const i = k * 9;
    const ax = t[i + 3] - t[i];                     // the triangle's two edges from its first corner
    const ay = t[i + 4] - t[i + 1];
    const az = t[i + 5] - t[i + 2];
    const bx = t[i + 6] - t[i];
    const by = t[i + 7] - t[i + 1];
    const bz = t[i + 8] - t[i + 2];
    const qx = wy * bz - wz * by;
    const qy = wz * bx - wx * bz;
    const qz = wx * by - wy * bx;
    const det = ax * qx + ay * qy + az * qz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = from[0] - t[i];
    const sy = from[1] - t[i + 1];
    const sz = from[2] - t[i + 2];
    const u = (sx * qx + sy * qy + sz * qz) / det;
    if (u < -1e-6 || u > 1 + 1e-6) continue;
    const rx = sy * az - sz * ay;
    const ry = sz * ax - sx * az;
    const rz = sx * ay - sy * ax;
    const v = (wx * rx + wy * ry + wz * rz) / det;
    if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const d = (bx * rx + by * ry + bz * rz) / det;
    if (d <= 1e-6 || d >= best) continue;
    best = d;
    normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    found = k;
  }
  if (!normal) return null;
  const len = Math.hypot(...normal) || 1;
  const facing = normal[0] * way[0] + normal[1] * way[1] + normal[2] * way[2] > 0 ? -1 : 1;
  return { at: from.map((v, c) => v + way[c] * best), normal: normal.map((v) => (facing * v) / len), material: sk.mats[found] };
}

// One point of the skin: where the line from `from` along `way` first meets it.
function hit(sk, from, way, reach = 2) {
  const len = Math.hypot(...way) || 1;
  const unit = way.map((v) => v / len);
  const to = from.map((v, c) => v + unit[c] * reach);
  const lo = from.map((v, c) => Math.min(v, to[c]) - 0.01);
  const hi = from.map((v, c) => Math.max(v, to[c]) + 0.01);
  return cast(sk, near(sk, lo, hi), from, unit, reach);
}

// Whether the skin where gen(0.5, 0.5) casts is dark: the heat tiles (the material the belly is
// made of, `sk.tiles`) or any dark paint. Lettering there is painted light.
function darkAt(sk, gen) {
  const c = gen(0.5, 0.5);
  const found = c.from ? hit(sk, c.from, c.way, 1.8) : null;
  if (!found) return false;
  const color = found.material.color;
  return found.material === sk.tiles || 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b < 0.18;
}

///////////////
// The sheet
///////////////

// One canvas every picture is drawn on, each in a box of its own. `take(w, h, draw)` keeps a box of
// w by h pixels; `paint()` draws every box once all are taken. Where a box's point s across and t
// up lies is kept in pixels (`spot`) and made texture coordinates (`uv`) once the sheet's height is
// known.
function sheet(wide = 2048) {
  const PAD = 6;
  const boxes = [];
  let x = 0;
  let y = 0;
  let row = 0;
  let tall = 0;
  const made = { high: 256 };
  made.take = (w, h, draw) => {
    const [bw, bh] = [Math.min(wide - 2 * PAD, Math.ceil(w)), Math.max(4, Math.ceil(h))];
    if (x + bw + 2 * PAD > wide) {
      x = 0;
      y += row;
      row = 0;
    }
    const box = { x: x + PAD, y: y + PAD, w: bw, h: bh, draw };
    box.spot = (s, t) => [box.x + s * box.w, box.y + (1 - t) * box.h];
    x += bw + 2 * PAD;
    row = Math.max(row, bh + 2 * PAD);
    tall = Math.max(tall, y + row);
    boxes.push(box);
    return box;
  };
  made.uv = (spots) => {
    made.high = Math.max(256, Math.ceil(tall / 128) * 128);
    return spots.map((v, i) => (i % 2 ? 1 - v / made.high : v / wide));
  };
  made.paint = () => canvasTex(wide, made.high, (pen) => {
    pen.clearRect(0, 0, wide, made.high);
    for (const box of boxes) {
      pen.save();
      pen.translate(box.x, box.y);
      pen.beginPath();
      pen.rect(0, 0, box.w, box.h);
      pen.clip();
      box.draw(pen, box.w, box.h);
      pen.restore();
    }
  });
  return made;
}

// Words centred in the box x, y, w, h (pixels) in the stencil face, as large as fits both ways.
function words(pen, said, x, y, w, h, color = INK) {
  let size = h * 0.8;
  for (let tries = 0; tries < 40; tries += 1) {
    pen.font = `700 ${Math.round(size)}px ${FACE}`;
    pen.letterSpacing = `${Math.max(1, Math.round(size * 0.1))}px`;
    const width = pen.measureText(said).width;
    pen.letterSpacing = '0px';
    if (width <= w * 0.96 || size <= 6) break;
    size *= 0.92;
  }
  stencil(pen, said, x + w / 2, y + h / 2 + size * 0.36, size, color, 'center');
}

// A filled polygon through [x, y] pixel points.
function shape(pen, pts, color) {
  pen.fillStyle = color;
  pen.beginPath();
  pts.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
}

///////////////
// Patches
///////////////

// A picture laid on the skin: a grid of cols by rows cells, each corner where gen(s, t) says (s
// across the picture, t up it, both 0 to 1): either { from, way } cast onto the skin or { at,
// normal } given. Its triangles go into `out` with the box's spots; a cell with a corner that found
// no skin is left out, and counted.
function lay(sk, out, box, cols, rows, gen, reach = 1.6) {
  const corners = [];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) corners.push({ s: i / cols, t: j / rows, ...gen(i / cols, j / rows) });
  }
  const casts = corners.filter((c) => c.from);
  for (const c of casts) {
    const len = Math.hypot(...c.way) || 1;
    c.way = c.way.map((v) => v / len);
  }
  let list = [];
  if (casts.length) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const c of casts) {
      for (let k = 0; k < 3; k += 1) {
        const end = c.from[k] + c.way[k] * reach;
        lo[k] = Math.min(lo[k], c.from[k], end) - 0.02;
        hi[k] = Math.max(hi[k], c.from[k], end) + 0.02;
      }
    }
    list = near(sk, lo, hi);
  }
  const normals = [];
  const points = corners.map((c, k) => {
    if (c.at) {
      const len = Math.hypot(...c.normal) || 1;
      normals[k] = c.normal.map((v) => v / len);
      return c.at.map((v, n) => v + normals[k][n] * PROUD);
    }
    const found = cast(sk, list, c.from, c.way, reach);
    normals[k] = found?.normal;
    return found ? found.at.map((v, n) => v + found.normal[n] * PROUD) : null;
  });
  const at = (i, j) => j * (cols + 1) + i;
  // A flat cell between corners on a bulging skin would dip under it: each corner is lifted by the
  // most the skin rises over the cells round it, sampled at each cell's middle, the middles of its
  // edges and along the diagonal its two triangles share.
  if (casts.length === corners.length) {
    const lift = points.map(() => 0);
    const SAMPLES = [[0.5, 0.5, 0, 2], [0.25, 0.25, 0, 2], [0.75, 0.75, 0, 2], [0.5, 0, 0, 1], [1, 0.5, 1, 2], [0.5, 1, 3, 2], [0, 0.5, 0, 3]];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const quad = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        if (quad.some((k) => !points[k])) continue;
        const n = [0, 1, 2].map((c) => quad.reduce((sum, k) => sum + normals[k][c], 0) / 4);
        const rays = SAMPLES.map(([ds, dt]) => gen((i + ds) / cols, (j + dt) / rows));
        const lo = [0, 1, 2].map((m) => Math.min(...rays.map((c) => Math.min(c.from[m], c.from[m] + c.way[m] * reach))) - 0.02);
        const hi = [0, 1, 2].map((m) => Math.max(...rays.map((c) => Math.max(c.from[m], c.from[m] + c.way[m] * reach))) + 0.02);
        const few = list.filter((q) => {
          const e = q * 6;
          return sk.box[e] <= hi[0] && sk.box[e + 3] >= lo[0] && sk.box[e + 1] <= hi[1] && sk.box[e + 4] >= lo[1] && sk.box[e + 2] <= hi[2] && sk.box[e + 5] >= lo[2];
        });
        for (const [r, [ds, dt, a, b]] of SAMPLES.entries()) {
          const c = rays[r];
          const len = Math.hypot(...c.way) || 1;
          const found = cast(sk, few, c.from, c.way.map((v) => v / len), reach);
          if (!found) continue;
          const k = a === 0 && b === 2 ? (ds + dt) / 2 : 0.5;  // how far along from corner a to b
          const flat = points[quad[a]].map((v, m) => v + (points[quad[b]][m] - v) * k);
          const sag = found.at.reduce((sum, v, m) => sum + (v + found.normal[m] * PROUD - flat[m]) * n[m], 0);
          if (sag > 0) for (const q of quad) lift[q] = Math.max(lift[q], Math.min(0.04, sag));
        }
      }
    }
    points.forEach((p, k) => p && lift[k] && p.forEach((v, m) => (p[m] = v + normals[k][m] * lift[k])));
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const quad = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      if (quad.some((k) => !points[k])) {
        out.missed += 1;
        continue;
      }
      for (const k of [quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]]) {
        out.position.push(...points[k]);
        out.spot.push(...box.spot(corners[k].s, corners[k].t));
      }
    }
  }
}

// On the body's side `side` (+1 port, -1 starboard), read as a sign painted there: from `fore` to
// `aft`, its bottom and top low(z) and high(z); cast straight in from the side. Port reads toward
// the tail, starboard toward the nose; `along` keeps s running from the nose on both sides, for a
// band that is not words.
const flank = (side, fore, aft, low, high, along = false) => (s, t) => {
  const z = side > 0 || along ? fore - s * (fore - aft) : aft + s * (fore - aft);
  const y = low(z) + t * (high(z) - low(z));
  return { from: [side * (sectionAt(z).hw + 0.7), y, z], way: [-side, 0, 0] };
};
const stay = (y) => () => y;

// On a fin's face (`face` +1 the outer, -1 the inner), from h0 to h1 up from its root, w long round
// the middle zc; read as seen from that face's side.
const finFace = (side, face, h0, h1, zc, w) => (s, t) => {
  const c = FIN.cant;
  const up = [side * Math.sin(c), Math.cos(c), 0];
  const out = [face * side * Math.cos(c), -face * Math.sin(c), 0];
  const h = h0 + t * (h1 - h0);
  const z = zc - face * side * (s - 0.5) * w;
  const base = [side * FIN.at[0] + up[0] * h, FIN.at[1] + up[1] * h, z];
  return { from: base.map((v, k) => v + out[k] * 0.6), way: out.map((v) => -v) };
};

// On a wing's top, cast down: across x0..x1 (read toward port, as seen from ahead of the wing), z
// from zc - h / 2 to zc + h / 2, the words' tops toward the trailing edge.
const wingTopAt = (x0, x1, zc, h) => (s, t) => {
  const x = x0 + s * (x1 - x0);
  return { from: [x, wingTop(x) + 0.8, zc + h / 2 - t * h], way: [0, -1, 0] };
};

// Under the belly, cast up: w long round zc, h across round x; read from the side it is on.
const belly = (side, x, zc, w, h) => (s, t) => ({
  from: [x - side * (t - 0.5) * h, 0.5, zc + side * (s - 0.5) * w],
  way: [0, 1, 0],
});

///////////////
// Pictures
///////////////

// The anti-glare panel: across the nose's top from the windscreen forward, its half-width a share
// of the patch's own, broad and then rounded off short of the pitot.
const GLARE = { aft: WINDSCREEN.base[0] + 0.03, fore: NOSE - 0.45 };
const glareWide = (z) => Math.min(0.86, sectionAt(z).hw * 0.96);
const glareShare = (k) => (k < 0.7 ? 0.9 : 0.9 * Math.sqrt(Math.max(0, 1 - ((k - 0.7) / 0.3) ** 2)));

// The cheatline's middle: a gentle arc under the canopy rail from the cargo door's front edge to
// the nose, highest under the cockpit.
const CHEAT = { aft: CARGO.z[1] + 0.05, fore: 5.9, crest: 3.0, top: 2.62, wide: 0.045 };
const cheatAt = (z) => CHEAT.top - (z < CHEAT.crest ? 0.30 * ((z - CHEAT.crest) / (CHEAT.crest - CHEAT.aft)) ** 2 : 0.32 * ((z - CHEAT.crest) / (CHEAT.fore - CHEAT.crest)) ** 2);

function drawWordmark(pen, w, h) {
  const track = Math.round(h * 0.03);
  const font = fitFont(pen, 'FARLINE PARCEL', w * 0.96, Math.round(h * 0.82), FACE, 800, track);
  pen.font = font;
  pen.letterSpacing = `${track}px`;
  const one = pen.measureText('FARLINE ').width;
  const all = pen.measureText('FARLINE PARCEL').width;
  pen.letterSpacing = '0px';
  const x = (w - all) / 2;
  text(pen, 'FARLINE', x, h * 0.84, { font, color: NAVY, track: `${track}px` });
  text(pen, 'PARCEL', x + one, h * 0.84, { font, color: PAL.accent, track: `${track}px` });
}

function drawRescue(pen, w, h) {
  // A yellow band with RESCUE down it, its arrowhead pointing down at the release door below.
  const band = w * 0.62;
  const left = (w - band) / 2;
  const foot = h * 0.66;
  shape(pen, [[left, 0], [left + band, 0], [left + band, foot], [w * 0.98, foot], [w / 2, h * 0.8], [w * 0.02, foot], [left, foot]], PAL.rescue);
  pen.strokeStyle = INK;
  pen.lineWidth = Math.max(1, w * 0.025);
  pen.strokeRect(left, 0, band, foot);
  const letters = 'RESCUE';
  const step = (foot - h * 0.04) / letters.length;
  [...letters].forEach((c, i) => words(pen, c, left, h * 0.02 + i * step, band, step, INK));
  // The release door: a yellow-edged square, a black T-handle in it.
  const d = Math.min(w * 0.7, h * 0.16);
  const dx = (w - d) / 2;
  const dy = h - d - h * 0.01;
  pen.fillStyle = PAL.rescue;
  pen.fillRect(dx, dy, d, d);
  pen.fillStyle = '#2A2F35';
  pen.fillRect(dx + d * 0.12, dy + d * 0.12, d * 0.76, d * 0.76);
  pen.fillStyle = PAL.rescue;
  pen.fillRect(dx + d * 0.25, dy + d * 0.3, d * 0.5, d * 0.12);
  pen.fillRect(dx + d * 0.44, dy + d * 0.3, d * 0.12, d * 0.42);
}

function drawPlacard(pen, w, h) {
  pen.fillStyle = PAL.rescue;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = INK;
  pen.lineWidth = Math.max(2, h * 0.06);
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  words(pen, 'CANOPY RELEASE', w * 0.06, h * 0.1, w * 0.88, h * 0.42);
  words(pen, 'PULL HANDLE', w * 0.06, h * 0.5, w * 0.88, h * 0.4);
}

// A red triangle standing on its point, WARNING across its top, fine print under it; on dark tiles
// (`dark`) edged in white, as paint on a dark skin is, so it does not sink into them.
function drawWarning(dark) {
  return (pen, w, h) => {
    const edge = dark ? Math.max(2, w * 0.035) : 0;
    if (dark) shape(pen, [[0, 0], [w, 0], [w / 2, h]], LIGHT);
    shape(pen, [[edge * 1.7, edge], [w - edge * 1.7, edge], [w / 2, h - edge * 2.2]], RED);
    words(pen, 'WARNING', w * 0.16, h * 0.05, w * 0.68, h * 0.17, LIGHT);
    pen.fillStyle = LIGHT;
    for (let i = 0; i < 4; i += 1) {
      const y = h * (0.3 + i * 0.1);
      const half = (w / 2) * (1 - y / h) * 0.7;
      pen.fillRect(w / 2 - half, y, 2 * half, Math.max(1, h * 0.025));
    }
  };
}

// The intake chevron: two red arms meeting at the intake's side (`point` 'right' on the port side,
// where the tail is to the right, 'left' on the starboard), JET and INTAKE on the arms in white,
// DANGER and an arrow in the open mouth, clear of both arms: red on white paint, white on the
// dark tiles (`dark`), where the arms are edged in white too.
function drawChevron(point, dark) {
  return (pen, w, h) => {
    const flip = point === 'left';
    const X = (x) => (flip ? w - x : x);
    const tip = [X(w * 0.96), h * 0.5];
    const ends = [[X(w * 0.04), h * 0.12], [X(w * 0.04), h * 0.88]];
    const arm = h * 0.18;
    const bar = (end, half, color) => {
      const dx = tip[0] - end[0];
      const dy = tip[1] - end[1];
      const len = Math.hypot(dx, dy);
      const nx = (-dy / len) * half;
      const ny = (dx / len) * half;
      shape(pen, [[end[0] + nx, end[1] + ny], [tip[0] + nx, tip[1] + ny], [tip[0] - nx, tip[1] - ny], [end[0] - nx, end[1] - ny]], color);
    };
    if (dark) for (const end of ends) bar(end, arm * 0.5 + h * 0.03, LIGHT);
    for (const end of ends) bar(end, arm * 0.5, RED);
    for (const end of ends) {
      const dx = tip[0] - end[0];
      const dy = tip[1] - end[1];
      const len = Math.hypot(dx, dy);
      pen.save();
      pen.translate((end[0] + tip[0]) / 2, (end[1] + tip[1]) / 2);
      let a = Math.atan2(dy, dx);
      if (a > Math.PI / 2) a -= Math.PI;
      if (a < -Math.PI / 2) a += Math.PI;
      pen.rotate(a);
      words(pen, end[1] < h / 2 ? 'JET' : 'INTAKE', -len * 0.3, -arm * 0.45, len * 0.6, arm * 0.9, LIGHT);
      pen.restore();
    }
    words(pen, flip ? '< DANGER' : 'DANGER >', flip ? w * 0.56 : w * 0.06, h * 0.41, w * 0.38, h * 0.18, dark ? LIGHT : RED);
  };
}

function drawBeware(pen, w, h) {
  pen.fillStyle = LIGHT;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = RED;
  pen.lineWidth = Math.max(2, h * 0.06);
  pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
  words(pen, 'BEWARE', w * 0.08, h * 0.1, w * 0.84, h * 0.4);
  words(pen, 'OF BLAST', w * 0.08, h * 0.5, w * 0.84, h * 0.4);
}

function drawNoStep(pen, w, h) {
  words(pen, 'NO STEP', 0, 0, w, h * 0.78);
  pen.fillStyle = INK;
  pen.fillRect(w * 0.04, h * 0.84, w * 0.92, Math.max(2, h * 0.08));
}

// Soft smudges at [x, y, r, alpha] (pixels), each a radial fade.
function smudges(pen, spots, color = '20,18,16') {
  for (const [x, y, r, a] of spots) {
    const fade = pen.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, `rgba(${color},${a})`);
    fade.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = fade;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

// The heat tiles' unevenness: `n` cells across, each a little lighter or darker, none whose world
// point place(s, t) ([x, z]) lies inside `holes` ([x, z, r]: the wells, which open); and staining
// streaked aft of each lift port ([s, t from, t to]).
function drawTiles(place, holes, n, streaks = []) {
  return (pen, w, h) => {
    const m = Math.max(4, Math.round((n * h) / w));
    for (let j = 0; j < m; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const [x, z] = place((i + 0.5) / n, 1 - (j + 0.5) / m);
        if (holes.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r)) continue;
        const k = hash(i * 37 + j * 101 + 7);
        pen.fillStyle = k > 0.5 ? `rgba(255,255,255,${(0.02 + 0.08 * (k - 0.5)).toFixed(3)})` : `rgba(0,0,0,${(0.05 + 0.22 * (0.5 - k)).toFixed(3)})`;
        pen.fillRect((i * w) / n, (j * h) / m, w / n + 0.5, h / m + 0.5);
      }
    }
    for (const [s, t0, t1] of streaks) {
      const fade = pen.createLinearGradient(0, (1 - t0) * h, 0, (1 - t1) * h);
      fade.addColorStop(0, 'rgba(70,50,32,0.55)');
      fade.addColorStop(1, 'rgba(70,50,32,0)');
      pen.fillStyle = fade;
      const half = w * 0.05;
      pen.fillRect(s * w - half, (1 - t0) * h, 2 * half, (t0 - t1) * h);
    }
  };
}

///////////////
// Lamps
///////////////

const UP = new THREE.Vector3(0, 1, 0);

// A lens at `at` looking along `dir`: a dome of radius r (squashed by `flat` along dir), kit.lit
// while it shines and a tinted glass at rest, a glow sprite just in front of it.
function lens(parent, at, dir, r, color, rest, glowSize, flat = 1, round = 8) {
  const off = std(rest, { rough: 0.15, metal: 0.1 });
  const on = lit(color);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, round, round > 8 ? 3 : 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, flat, 1), off);
  const way = new THREE.Vector3(...dir).normalize();
  mesh.quaternion.setFromUnitVectors(UP, way);
  mesh.position.set(...at);
  mesh.castShadow = false;
  parent.add(mesh);
  const spot = way.clone().multiplyScalar(r * 0.6).add(mesh.position);
  const halo = glow(parent, color, glowSize, spot.x, spot.y, spot.z, 0);
  return { mesh, on, off, halo };
}

// A lamp lit k, 0 dark to 1 full.
function shine(lamp, k) {
  if (!lamp) return;
  lamp.mesh.material = k > 0.35 ? lamp.on : lamp.off;
  lamp.halo.material.opacity = clamp(k);
}

// The nav lamps, the strobes, the tail lamp, the beacons on the hump and the belly, and the landing
// lamp on the nose leg.
function lamps(g, sk, parts) {
  const out = { nav: [], strobes: [], beacons: [], tail: null, landing: null };
  const fixed = batch();
  const housing = std('#2A2E33', { rough: 0.6, metal: 0.4 });
  const tipY = wingTop(WING.tip) - wingThick(WING.tip) / 2;
  for (const side of [1, -1]) {
    // In the tip tank's lamp recess (hull.js LAMP), looking outboard and a little forward: red to
    // port (+x). With no recess given, where the tip's skin is, outboard and forward.
    const recess = hull.LAMP?.at;
    const dir = recess ? [side, 0, 0.27] : [side * 0.75, 0, 0.66];
    const aim = recess ? [side * recess[0], recess[1], recess[2]] : [side * (WING.fairing - 0.1), tipY, leAt(WING.tip) - 0.2];
    const found = recess ? null : hit(sk, aim.map((v, k) => v + dir[k] * 1.2), dir.map((v) => -v), 2);
    const at = found ? found.at.map((v, k) => v - found.normal[k] * 0.015) : aim.map((v, k) => v + (dir[k] / Math.hypot(...dir)) * 0.005);
    out.nav.push(lens(g, at, found?.normal ?? dir, 0.045, side > 0 ? PAL.red : PAL.green, side > 0 ? '#5E1712' : '#124C2A', 0.75, 0.8, 10));
    // The strobe aft of it on the fairing's side.
    const zStrobe = teAt(WING.tip) + 0.35;
    const seen = hit(sk, [side * (WING.fairing + 1), tipY, zStrobe], [-side, 0, 0], 2);
    const sat = seen ? seen.at.map((v, k) => v - seen.normal[k] * 0.01) : [side * WING.fairing, tipY, zStrobe];
    out.strobes.push(lens(g, sat, seen?.normal ?? [side, 0, 0], 0.035, '#F4F8FF', '#B9C0C8', 1.6, 0.9));
  }
  // The tail lamp, white, on the tail cap between the nozzles.
  const tailY = sectionAt(TAIL).mid;
  const back = hit(sk, [0, tailY, TAIL - 1.5], [0, 0, 1], 3);
  out.tail = lens(g, back ? back.at : [0, tailY, TAIL], back?.normal ?? [0, 0, -1], 0.045, '#FFF6E8', '#C8C4BC', 0.6, 0.9);
  // The red beacons: on the hump's top ahead of the antenna blade, and under the belly between the
  // lift ports.
  for (const [y, way, z] of [[6, -1, 0.6], [0.3, 1, -2.5]]) {
    const found = hit(sk, [0, y, z], [0, way, 0], 6);
    const s = sectionAt(z);
    const at = found ? found.at : [0, way < 0 ? s.top : s.belly, z];
    const dir = found?.normal ?? [0, -way, 0];
    const base = new THREE.CylinderGeometry(0.075, 0.085, 0.035, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...dir)));
    fixed.add(base, housing, ...at.map((v, k) => v + dir[k] * 0.01));
    out.beacons.push(lens(g, at.map((v, k) => v + dir[k] * 0.025), dir, 0.058, PAL.red, '#5A1612', 1.1, 1.25, 10));
  }
  fixed.done(g, false);
  // The landing lamp on the front of the nose leg's strut, in the leg's group so it folds with it.
  const nose = parts?.legs?.nose;
  if (nose) {
    const [, zLeg] = GEAR.nose.at;
    const y = GEAR.nose.r * 2 + 0.38;
    const own = skinOf(g, [nose], new Set());
    const front = hit(own, [0, y, zLeg + 1.5], [0, 0, -1], 1.6);
    const z = (front ? front.at[2] : zLeg + 0.07) + 0.04;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.085, 8).rotateX(Math.PI / 2), housing);
    can.position.set(0, y, z);
    can.castShadow = false;
    nose.add(can);
    out.landing = lens(nose, [0, y, z + 0.04], [0, 0, 1], 0.045, '#FFF4DC', '#C9C6BE', 1.6, 0.35);
  }
  return out;
}

///////////////
// The hull's markings
///////////////


// One normal for every corner standing at the same point: the mean of the faces that meet there, so
// a decal draped over the curved skin shades as smoothly as the paint under it, not facet by facet.
function smoothNormals(geometry) {
  const at = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const key = (i) => `${Math.round(at.getX(i) * 1000)},${Math.round(at.getY(i) * 1000)},${Math.round(at.getZ(i) * 1000)}`;
  const sum = new Map();
  for (let i = 0; i < at.count; i += 1) {
    const k = key(i);
    const n = sum.get(k) ?? [0, 0, 0];
    n[0] += normal.getX(i);
    n[1] += normal.getY(i);
    n[2] += normal.getZ(i);
    sum.set(k, n);
  }
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = sum.get(key(i));
    const len = Math.hypot(x, y, z) || 1;
    normal.setXYZ(i, x / len, y / len, z / len);
  }
  normal.needsUpdate = true;
}
export function build(g, m, parts = {}) {
  const moving = new Set([parts.canopy, parts.cargo, ...(parts.doors ?? []), ...(parts.swung ?? [])].filter(Boolean));
  const sk = skinOf(g, [g], moving);
  sk.tiles = hit(sk, [0, 0.3, -1.8], [0, 1, 0], 3)?.material ?? null;
  const ink = (gen) => (darkAt(sk, gen) ? LIGHT : INK);
  const sh = sheet();
  const out = { position: [], spot: [], missed: 0 };
  // A picture of w by h pixels drawn by `draw`, laid by each of `gens` on cols by rows cells.
  const put = (w, h, draw, cols, rows, gens, reach) => {
    const box = sh.take(w, h, draw);
    for (const gen of gens) lay(sk, out, box, cols, rows, gen, reach);
    return box;
  };
  const sides = [1, -1];

  // Weathering first, so the paint over it reads on top. Soot on the tail cap between the nozzles,
  // darkest beside them and low down.
  put(180, 165, (pen, w, h) => {
    smudges(pen, [[0, h * 0.62, w * 0.55, 0.7], [w, h * 0.62, w * 0.55, 0.7], [w / 2, h, w * 0.5, 0.45], [w / 2, h * 0.5, w * 0.3, 0.25]]);
  }, 4, 4, [(s, t) => ({ from: [0.6 - 1.2 * s, 2.15 + t * 1.1, TAIL - 1.0], way: [0, 0, 1] })], 2.2);
  // Soot and exhaust staining under each nacelle, darkest at the nozzle, streaked forward.
  put(126, 224, (pen, w, h) => {
    const fade = pen.createLinearGradient(0, h, 0, 0);
    fade.addColorStop(0, 'rgba(22,20,18,0.78)');
    fade.addColorStop(0.45, 'rgba(40,34,28,0.35)');
    fade.addColorStop(1, 'rgba(40,34,28,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i += 1) {
      const x = w * (0.08 + 0.1 * i + 0.03 * hash(i + 3));
      const long = h * (0.35 + 0.45 * hash(i + 11));
      const streak = pen.createLinearGradient(0, h, 0, h - long);
      streak.addColorStop(0, 'rgba(30,26,22,0.45)');
      streak.addColorStop(1, 'rgba(30,26,22,0)');
      pen.fillStyle = streak;
      pen.fillRect(x, h - long, w * 0.035, long);
    }
  }, 4, 4, sides.map((side) => (s, t) => {
    const a = ((-120 + s * 100) * Math.PI) / 180;
    const dir = [side * Math.cos(a), Math.sin(a), 0];
    const z = NACELLE.z1 + NOZZLE.long + 0.05 + t * 1.6;
    return { from: [side * NACELLE.x + dir[0] * 1.1, NACELLE.y + dir[1] * 1.1, z], way: dir.map((v) => -v) };
  }), 1.4);
  // The heat tiles under the body: a little uneven, stained aft of each lift port. Across the
  // belly's flat (s), from the tail to short of the nose leg's well (t).
  const bellyZ = [TAIL + 0.8, GEAR.nose.well[2] - 0.7];
  const bellyWide = (z) => sectionAt(z).hw * 0.72;
  const bellyAt = (s, t) => {
    const z = bellyZ[0] + t * (bellyZ[1] - bellyZ[0]);
    return [(s - 0.5) * 2 * bellyWide(z), z];
  };
  const tOf = (z) => (z - bellyZ[0]) / (bellyZ[1] - bellyZ[0]);
  const streaks = LIFTS.map(([x, z]) => [0.5 + x / (2 * bellyWide(z)), tOf(z), tOf(z - 1.1)]);
  put(96, 480, drawTiles(bellyAt, [], 12, streaks), 6, 10, [(s, t) => {
    const [x, z] = bellyAt(s, t);
    return { from: [x, 0.5, z], way: [0, 1, 0] };
  }], 2.2);
  // And under each wing inboard of mid-span, clear of the main gear's well and the ladder's bay.
  for (const side of sides) {
    const x1 = side > 0 ? LADDER.x - LADDER.half - 0.1 : (WING.root + WING.tip) / 2;
    const wingAt = (s, t) => {
      const x = WING.root + 0.05 + s * (x1 - WING.root - 0.05);
      const z0 = teAt(x) + 0.05;
      return [x, z0 + t * (leAt(x) - 0.05 - z0)];
    };
    const holes = [[GEAR.main.well[0], GEAR.main.well[2], 0.55]];
    put(110, 160, drawTiles(wingAt, holes, 14), 4, 5, [(s, t) => {
      const [x, z] = wingAt(s, t);
      return { from: [side * x, 0.5, z], way: [0, 1, 0] };
    }], 1.6);
  }
  // Grime along the panel lines on the lower body side aft of the wing roots: under the cargo door
  // on the port side.
  for (const side of sides) {
    const top = side > 0 ? CARGO.sill - 0.04 : 2.15;
    put(280, (top - 1.38) * 140, (pen, w, h) => {
      const fade = pen.createLinearGradient(0, h, 0, 0);
      fade.addColorStop(0, 'rgba(48,42,36,0.32)');
      fade.addColorStop(1, 'rgba(48,42,36,0)');
      pen.fillStyle = fade;
      pen.fillRect(0, 0, w, h);
      for (let i = 1; i < 4; i += 1) {
        const x = (w * i) / 4;
        const line = pen.createLinearGradient(x - 6, 0, x + 6, 0);
        line.addColorStop(0, 'rgba(40,36,30,0)');
        line.addColorStop(0.5, 'rgba(40,36,30,0.4)');
        line.addColorStop(1, 'rgba(40,36,30,0)');
        pen.fillStyle = line;
        pen.fillRect(x - 6, 0, 12, h);
      }
      pen.fillStyle = 'rgba(40,36,30,0.3)';
      pen.fillRect(0, h * 0.55, w, Math.max(2, h * 0.025));
    }, 4, 3, [flank(side, teAt(WING.root) + 0.1, NACELLE.z0 - 0.1, stay(1.38), stay(top), true)]);
  }
  // Scuffs on the walkway's grit, laid on it (the way aboard builds it on the wing's top).
  const walkTop = (x) => wingTop(x) + 0.007;
  const dihedral = [-WING.dihedral, 1, 0];
  put(440, 110, (pen, w, h) => {
    for (let i = 0; i < 60; i += 1) {
      const x = w * hash(i * 3 + 1);
      const y = h * (0.1 + 0.8 * hash(i * 5 + 2));
      const len = w * (0.02 + 0.05 * hash(i + 4));
      const tilt = (hash(i + 8) - 0.5) * 0.5;
      pen.strokeStyle = `rgba(190,188,180,${(0.10 + 0.16 * hash(i + 9)).toFixed(3)})`;
      pen.lineWidth = 1 + 1.5 * hash(i + 6);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + len, y + len * tilt);
      pen.stroke();
    }
    smudges(pen, [[w * 0.2, h * 0.5, h * 0.7, 0.1], [w * 0.55, h * 0.45, h * 0.6, 0.08]], '190,188,180');
  }, 1, 1, [(s, t) => {
    const x = WALKWAY.x[0] + 0.08 + s * (WALKWAY.x[1] - WALKWAY.x[0] - 0.18);
    return { at: [x, walkTop(x), WALKWAY.z[0] + 0.1 + t * 0.45], normal: dihedral };
  }]);

  // The livery. The anti-glare panel over the nose, from the windscreen forward.
  put(240, 340, (pen, w, h) => {
    const rows = 40;
    const left = [];
    const right = [];
    for (let i = 0; i <= rows; i += 1) {
      const k = i / rows;
      const half = glareShare(k) / 2;
      left.push([w * (0.5 - half), h * (1 - k)]);
      right.unshift([w * (0.5 + half), h * (1 - k)]);
    }
    shape(pen, [...left, ...right], PAL.glare);
  }, 10, 6, [(s, t) => {
    const z = GLARE.aft + t * (GLARE.fore - GLARE.aft);
    return { from: [(s - 0.5) * 2 * glareWide(z), 4.4, z], way: [0, -1, 0] };
  }], 2.5);
  // The cheatline, tapering to a point at its nose end.
  put(600, 24, (pen, w, h) => {
    shape(pen, [[0, h * 0.75], [w * 0.07, 0], [w, 0], [w, h], [w * 0.07, h]], PAL.accent);
  }, 22, 1, sides.map((side) => flank(side, CHEAT.fore, CHEAT.aft, (z) => cheatAt(z) - CHEAT.wide / 2, (z) => cheatAt(z) + CHEAT.wide / 2, true)));
  // FARLINE PARCEL on the hump over the hold, above the wing and forward of the cargo door.
  put(1240, 194, drawWordmark, 4, 8, sides.map((side) => flank(side, 0.75, CARGO.z[1] + 0.1, stay(2.6), stay(3.06))));
  // On the fins: KS-07 on each outer face, a small FARLINE on each inner face above it.
  const chord = (h) => [FIN.outline[0][0] + (FIN.outline[3][0] - FIN.outline[0][0]) * (h / FIN.outline[3][1]), FIN.outline[1][0] + (FIN.outline[2][0] - FIN.outline[1][0]) * (h / FIN.outline[2][1])];
  const mid = (h) => chord(h).reduce((a, b) => a + b) / 2;
  put(380, 120, (pen, w, h) => words(pen, 'KS-07', 0, 0, w, h), 4, 2, sides.map((side) => finFace(side, 1, 0.55, 0.85, mid(0.7), 0.95)));
  put(288, 72, (pen, w, h) => words(pen, 'FARLINE', 0, 0, w, h, NAVY), 4, 1, sides.map((side) => finFace(side, -1, 1.12, 1.3, mid(1.21), 0.72)));
  // KS-07 on both sides of the nose, aft of the thruster ports, under the cheatline: white where
  // the heat tiles come up under it.
  const reg = sides.map((side) => flank(side, RCS[0][2] - 0.62, RCS[0][2] - 1.82, stay(2.0), stay(2.27)));
  put(504, 113, (pen, w, h) => words(pen, 'KS-07', 0, 0, w, h, ink(reg[0])), 5, 5, reg);

  // The stencils. The rescue arrow on the port side under the rail, pointing down at the canopy
  // release door, and the placard beside it.
  put(120, 432, drawRescue, 1, 8, [flank(1, 3.82, 3.62, stay(1.84), stay(2.56))]);
  put(350, 98, drawPlacard, 2, 2, [flank(1, 4.36, 3.86, stay(1.86), stay(2.0))]);
  // WARNING triangles over each intake, the DANGER chevrons beside each intake's mouth.
  for (const side of sides) {
    const warning = flank(side, 3.28, 2.98, stay(2.16), stay(2.44));
    const chevron = flank(side, 3.4, 2.66, stay(1.76), stay(2.12));
    put(180, 168, drawWarning(darkAt(sk, warning)), 2, 3, [warning]);
    put(444, 216, drawChevron(side > 0 ? 'right' : 'left', darkAt(sk, chevron)), 4, 3, [chevron]);
  }
  // The crew's roles under the rails, beside each seat: never a name.
  for (const side of sides) {
    const gen = flank(side, 3.22, 2.6, stay(2.69), stay(2.79));
    put(434, 70, (pen, w, h) => words(pen, side > 0 ? 'PILOT' : 'COURIER', 0, 0, w, h, ink(gen)), 4, 2, [gen]);
  }
  // KICK STEP under each kick step's recess.
  for (const step of KICK) {
    const gen = flank(1, step.z[1] - 0.03, step.z[0] + 0.03, stay(step.y - 0.1), stay(step.y - 0.03));
    put(196, 49, (pen, w, h) => words(pen, 'KICK STEP', 0, 0, w, h, ink(gen)), 2, 1, [gen]);
  }
  // NO STEP on each wing outboard of the walkway and aft of it; WALKWAY inside its outline.
  const noStep = sh.take(224, 56, drawNoStep);
  for (const side of sides) {
    const outboard = 4.6;
    const inboard = 1.8;
    const zOut = leAt(outboard) - 0.3 * (leAt(outboard) - teAt(outboard));
    lay(sk, out, noStep, 2, 1, wingTopAt(side * outboard - 0.28, side * outboard + 0.28, zOut, 0.14));
    lay(sk, out, noStep, 2, 1, wingTopAt(side * inboard - 0.28, side * inboard + 0.28, WALKWAY.z[0] - 0.5, 0.14));
  }
  put(360, 48, (pen, w, h) => words(pen, 'WALKWAY', 0, 0, w, h, '#D9DBDD'), 1, 1, [(s, t) => {
    const x = 1.95 + s * 0.9;
    return { at: [x, walkTop(x) + 0.001, 1.33 - t * 0.12], normal: dihedral };
  }]);
  // BEWARE OF BLAST by each nozzle, each nose thruster and each lift port.
  const beware = sh.take(204, 90, drawBeware);
  for (const side of sides) {
    const zn = NACELLE.z1 + NOZZLE.long + 0.25;
    lay(sk, out, beware, 2, 1, (s, t) => ({ from: [side * (NACELLE.x + 1.2), NACELLE.y + 0.02 + t * 0.15, side > 0 ? zn + 0.34 - s * 0.34 : zn + s * 0.34], way: [-side, 0, 0] }), 1.8);
    lay(sk, out, beware, 2, 1, flank(side, RCS[0][2] - 0.08, RCS[0][2] - 0.42, stay(2.12), stay(2.27)));
  }
  for (const [x, z] of LIFTS) lay(sk, out, beware, 2, 1, belly(Math.sign(x), x, z + 0.42, 0.34, 0.15), 1.6);
  // Panel numbers by the access panels: the nose's, the hump's over the wordmark, the nacelles'.
  for (const side of sides) {
    const tag = side > 0 ? 'L' : 'R';
    for (const [said, fore, y] of [[`12${tag}`, 4.47, 2.36], [`31${tag}`, -1.5, 3.2], [`44${tag}`, NACELLE.z0 - 0.5, NACELLE.y - 0.3]]) {
      const gen = fore < NACELLE.z0
        ? (s, t) => ({ from: [side * (NACELLE.x + 1.2), y + t * 0.05, side > 0 ? fore - s * 0.12 : fore - 0.12 + s * 0.12], way: [-side, 0, 0] })
        : flank(side, fore, fore - 0.12, stay(y), stay(y + 0.05));
      put(72, 30, (pen, w, h) => words(pen, said, 0, 0, w, h, ink(gen)), 1, 1, [gen], 1.8);
    }
  }

  // All of it as one mesh, lit as the paint is, standing off the skin.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(sh.uv(out.spot), 2));
  geometry.computeVertexNormals();
  smoothNormals(geometry);
  const material = new THREE.MeshStandardMaterial({
    map: sh.paint(),
    roughness: 0.5,
    metalness: 0.05,
    flatShading: false,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const paint = new THREE.Mesh(geometry, material);
  paint.name = 'kestrel-markings';
  paint.castShadow = false;
  paint.receiveShadow = true;
  paint.renderOrder = 1;
  g.add(paint);

  const marks = { paint, lamps: lamps(g, sk, parts), bay: () => parts.boarding?.bay, ladder: null, missed: out.missed };
  marks.ladder = ladderMark(marks);
  return marks;
}

// LADDER on the ladder bay's door, which the way aboard builds after the markings: laid on the
// door's underside the first time the door is there to lay it on, upright as the door hangs open.
function ladderMark(marks) {
  const bay = marks.bay?.();
  const door = bay?.isMesh ? bay : bay?.children.find((child) => child.isMesh);
  if (!door) return null;
  door.geometry.computeBoundingBox();
  const under = door.geometry.boundingBox.min.y;
  const mark = decal(door, lettering('LADDER', 0.34, 0.09, INK, 420), 0.34, 0.09, [0, under, 0], [0, -1, 0], [1, 0, 0]);
  mark.name = 'kestrel-ladder-mark';
  return mark;
}

///////////////
// The lamps at work
///////////////

const FLASH = { beacon: 1.0, lit: 0.14, strobe: 1.2, blink: 0.05, gap: 0.16 };  // seconds

export function idle(t, marks, drive = {}) {
  const lamp = marks?.lamps;
  if (!lamp) return;
  marks.ladder ??= ladderMark(marks);
  const phase = drive.phase ?? motion.phase;
  const powered = motion.shut > 0 || phase !== 'docked';
  const running = level(drive) > 0;
  for (const nav of lamp.nav) shine(nav, powered ? 1 : 0);
  shine(lamp.tail, powered ? 1 : 0);
  // The beacons turn once a second, the belly's half a turn behind the top's.
  lamp.beacons.forEach((beacon, i) => {
    const beat = (((t + i * 0.5) % FLASH.beacon) + FLASH.beacon) % FLASH.beacon;
    shine(beacon, running ? clamp(1 - beat / FLASH.lit) : 0);
  });
  const c = ((t % FLASH.strobe) + FLASH.strobe) % FLASH.strobe;
  const strobe = phase !== 'docked' && (c < FLASH.blink || (c > FLASH.gap && c < FLASH.gap + FLASH.blink)) ? 1 : 0;
  for (const tip of lamp.strobes) shine(tip, strobe);
  shine(lamp.landing, phase === 'lift' || phase === 'land' ? 1 : 0);
}
