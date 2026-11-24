// Serenity's hull: Firefly-class transport, modelled on Serenity (Firefly). Nose toward +z, landing
// gear on y = 0. The real ship is about 82 m long; here she is 26 m, a little under a third of true
// size, so she fits her berth. Facing the nose, the ship's left hand (port) is +x.
//
// As the footage has her (frames 01 to 11, 44, 45 of the reference board): a long, low, faceted
// wedge of a head with the bridge's glass set into its upper slope; a deep, wide, flat-topped neck
// with the long canopy window on top; a short fat mid-body with the cargo door in its flat face
// under the neck and a shuttle recessed into each flank; a round rear section, ribbed in bands,
// closing in a dome of radial ribs and slots round a small hub. She sits low on stubby gear, a
// curved skid under her stern; the engine pods are fat ribbed drums on short horizontal pylons from
// the body's widest point, resting level. Her plating is metallic grey in panels, patched, seamed
// and a little rusted. Her name is painted small on the flank under the neck's root. The drive is
// dark on the berth; on a burn a ring of pale lamps lights round the dome, and as the burn kicks in
// a yellow-green-white flare bursts off it with radial shafts; coasting in orbit it glows violet.
// The pods throw a pale downwash on the deck as they thrust down to lift and land.
//
// The lines are in lines.js and the ramp in ramp.js; this file plates and fits them out. Most of
// the hull is gathered into a few heaps of plain triangles, one for each surface, so she is drawn
// in a few calls from outside and from in.
import { THREE, basic, std, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { BODY, NECK, HEAD, REAR, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP, rampY, swingOf, runOf, WINDOWS, onHead, SEAT, POD, REST, DRIVE, SKID, GLASS, CANOPY, onSkin } from './lines.js';
import { build as buildRamp, lower } from './ramp.js';

// The lines and the ramp moved to lines.js and ramp.js; they are handed on from here as before, for
// the files that still read them here.
export { BODY, NECK, HEAD, REAR, REAR as BULB, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP, rampY, swingOf, runOf, lower, WINDOWS, onHead, SEAT };

const TAU = Math.PI * 2;
const MID = Math.PI / 2;                                             // the top of a section
const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
const HAN = '"PingFang TC", "PingFang SC", "Hiragino Sans", "Noto Sans CJK TC", sans-serif';
const TILE = 7.2;                                                    // metres of hull one tile of the plating covers

// The hull's own colours, as the ship file paints it: metallic grey plate.
export const PAINT = { hull: '#9A9C98', plate: '#7C7E7A', dark: '#34363A', rough: 0.6, metal: 0.25 };
export const ACCENT = '#9A4B2C';

// The tones of her plates, carried on each facet's corners and laid under the plating's seams.
const TONE = {
  base: new THREE.Color('#9C9E9A'),   // the grey of most plates
  light: new THREE.Color('#A3A5A0'),  // a newer plate
  plate: new THREE.Color('#939591'),  // a darker one
  patch: new THREE.Color('#767875'),  // a patch over a hole
  dust: new THREE.Color('#97958E'),   // dusted low down
  belly: new THREE.Color('#8A8B87'),  // the underside
  dark: new THREE.Color('#3C3E42'),   // recesses, struts, grilles
  iron: new THREE.Color('#5A5C5E'),   // fittings
  hazard: new THREE.Color('#C9A227'), // the yellow over the cargo door
  lamp: new THREE.Color('#FFF3D8'),   // hull lamps
  amber: new THREE.Color('#FFC874'),  // the lamps by the cargo door
  port: new THREE.Color('#FF4B3E'),   // the port pod's lamp
  board: new THREE.Color('#52FF8A'),  // the starboard pod's
  white: new THREE.Color('#FFFFFF'),
};

// A fixed scatter: the same number every time for the same i.
function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const clamp = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

///////////////
// Heaps of triangles
///////////////

// A heap gathers plain triangles for one material, each with its own colour on its corners, and
// its texture coordinates: its own, or laid flat on the hull's metres along whichever axis its face
// is turned to, so the plating keeps one size everywhere.
const heap = () => ({ position: [], normal: [], uv: [], color: [] });
const ab = new THREE.Vector3();
const ac = new THREE.Vector3();
function tri(into, a, b, c, colour, uv = null) {
  ab.subVectors(b, a);
  ac.subVectors(c, a);
  ab.cross(ac);
  const long = ab.length();
  if (long < 1e-9) return;
  ab.divideScalar(long);
  into.position.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < 3; i += 1) {
    into.normal.push(ab.x, ab.y, ab.z);
    into.color.push(colour.r, colour.g, colour.b);
  }
  if (uv) {
    into.uv.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1]);
    return;
  }
  const [x, y, z] = [Math.abs(ab.x), Math.abs(ab.y), Math.abs(ab.z)];
  for (const p of [a, b, c]) {
    if (x >= y && x >= z) into.uv.push(p.z / TILE, p.y / TILE);
    else if (y >= z) into.uv.push(p.x / TILE, p.z / TILE);
    else into.uv.push(p.x / TILE, p.y / TILE);
  }
}

// A three.js shape put into a heap, moved by `matrix`; `own` keeps its texture coordinates.
const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function put(into, geometry, colour, matrix = null, own = false) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (matrix) flat.applyMatrix4(matrix);
  const p = flat.attributes.position;
  const t = flat.attributes.uv;
  for (let i = 0; i + 2 < p.count; i += 3) {
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, i + 1);
    C.fromBufferAttribute(p, i + 2);
    tri(into, A, B, C, colour, own && t ? [0, 1, 2].map((j) => [t.getX(i + j), t.getY(i + j)]) : null);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}

// A heap made into one mesh.
function finish(parent, into, material, name = '', shadow = true) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(into.color, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// Where a shape is put: at a point, turned by Euler angles, scaled.
const placed = (at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale));
const UP = new THREE.Vector3(0, 1, 0);

// A box, and a round or square bar from a to b (`sides` 4 for a square one).
const cube = (into, colour, w, h, d, at, turn = [0, 0, 0]) => put(into, new THREE.BoxGeometry(w, h, d), colour, placed(at, turn));
function bar(into, colour, a, b, r, sides = 6, ends = false, r1 = r) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const long = way.length();
  if (long < 1e-6) return;
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize());
  const matrix = new THREE.Matrix4().compose(from.clone().addScaledVector(way, 0.5), turn, new THREE.Vector3(1, 1, 1));
  put(into, new THREE.CylinderGeometry(r1, r, long, sides, 1, !ends), colour, matrix);
}
// A bar through points in turn.
function bars(into, colour, points, r, sides = 4) {
  for (let i = 0; i + 1 < points.length; i += 1) bar(into, colour, points[i], points[i + 1], r, sides);
}

///////////////
// On the skin
///////////////

// The point of a loft at angle a round it and z, `out` beyond its skin, and the way its skin faces
// there.
const skinAt = (rings, a, z, out = 0) => new THREE.Vector3(...onSkin(rings, a, z, out));
function normalAt(rings, a, z) {
  const e = 0.01;
  const across = skinAt(rings, a + e, z).sub(skinAt(rings, a - e, z));
  const along = skinAt(rings, a, z + e).sub(skinAt(rings, a, z - e));
  return across.cross(along).normalize();
}
// The angle round a loft's section at z where its skin is at height y, on the port side (side 1)
// or starboard (-1).
function angleAt(rings, z, y, side = 1) {
  const ring = ringAt(rings, z);
  let [low, high] = [-MID, MID];
  for (let i = 0; i < 32; i += 1) {
    const mid = (low + high) / 2;
    if (rim(ring, mid)[1] < y) low = mid;
    else high = mid;
  }
  const a = (low + high) / 2;
  return side > 0 ? a : Math.PI - a;
}
// A matrix that stands a shape on the skin: its +z out along the skin's facing, its +y as near up
// (or forward, on a top) as the skin lets it.
function onto(rings, a, z, out = 0) {
  const n = normalAt(rings, a, z);
  const up = Math.abs(n.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : UP;
  const matrix = new THREE.Matrix4().lookAt(n, new THREE.Vector3(), up);
  matrix.setPosition(skinAt(rings, a, z, out));
  return matrix;
}
// How far the underside of a loft is above the deck at x, z.
function bellyAt(rings, x, z) {
  const [, cy, hw, , bottom, above, below = above] = ringAt(rings, z);
  const k = Math.min(1, Math.abs(x) / hw) ** below;
  return cy - bottom * (1 - k) ** (1 / below);
}

// A patch of a loft's skin between angles a0 and a1 and from z0 to z1, `out` beyond it: a pane of
// glass, a stripe of paint, a grille. `uv` gives it its own texture coordinates, 0 to 1 over it.
function patch(into, rings, [a0, a1], [z0, z1], out, colour, steps = [2, 2], uv = false) {
  const [na, nz] = steps;
  const at = (i, j) => skinAt(rings, a0 + ((a1 - a0) * i) / na, z0 + ((z1 - z0) * j) / nz, out);
  const st = (i, j) => [i / na, j / nz];
  for (let i = 0; i < na; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      tri(into, at(i, j), at(i + 1, j), at(i + 1, j + 1), colour, uv ? [st(i, j), st(i + 1, j), st(i + 1, j + 1)] : null);
      tri(into, at(i, j), at(i + 1, j + 1), at(i, j + 1), colour, uv ? [st(i, j), st(i + 1, j + 1), st(i, j + 1)] : null);
    }
  }
}

// A six-sided panel on a loft's skin, long along z with its ends pointed: from z0 to z1, `half` the
// angle either side of `mid`, its points `point` metres long. Its own texture coordinates.
function hexPanel(into, rings, mid, half, [z0, z1], point, out, colour, matrix = null) {
  const rows = 6;
  const cols = 4;
  const at = (u, v) => {
    const z = z0 + (z1 - z0) * v;
    const reach = Math.min(1, (z - z0) / point, (z1 - z) / point);
    const p = skinAt(rings, mid + half * reach * (2 * u - 1), z, out);
    return matrix ? p.applyMatrix4(matrix) : p;
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const [u0, u1, v0, v1] = [i / cols, (i + 1) / cols, j / rows, (j + 1) / rows];
      tri(into, at(u0, v0), at(u1, v0), at(u1, v1), colour, [[u0, v0], [u1, v0], [u1, v1]]);
      tri(into, at(u0, v0), at(u1, v1), at(u0, v1), colour, [[u0, v0], [u1, v1], [u0, v1]]);
    }
  }
}

///////////////
// The lofts
///////////////

// A loft's sections at the given stations.
const stations = (rings, zs) => zs.map((z) => ringAt(rings, z));

// The skin through sections in z order, `around` points round each. `tone(r, k, a)` colours the
// facet between sections r and r + 1 at step k (a its middle angle), or null leaves it open;
// `uv(r, k)` gives it its own texture coordinates. `ends` caps the first and last section.
// `matrix` moves it.
function loft(into, rings, around, tone, { ends = [false, false], uv = null, matrix = null } = {}) {
  const at = rings.map((ring) => Array.from({ length: around + 1 }, (_, k) => {
    const p = new THREE.Vector3(...rim(ring, (TAU * k) / around));
    return matrix ? p.applyMatrix4(matrix) : p;
  }));
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let k = 0; k < around; k += 1) {
      const colour = tone(r, k, (TAU * (k + 0.5)) / around);
      if (!colour) continue;
      const [a, b, c, d] = [at[r][k], at[r][k + 1], at[r + 1][k + 1], at[r + 1][k]];
      const own = uv?.(r, k);
      tri(into, a, b, c, colour, own ? [own[0], own[1], own[2]] : null);
      tri(into, a, c, d, colour, own ? [own[0], own[2], own[3]] : null);
    }
  }
  ends.forEach((on, end) => {
    if (!on) return;
    const r = end ? rings.length - 1 : 0;
    const centre = new THREE.Vector3(0, rings[r][1], rings[r][0]);
    if (matrix) centre.applyMatrix4(matrix);
    for (let k = 0; k < around; k += 1) {
      const colour = tone(end ? rings.length - 2 : 0, k, (TAU * (k + 0.5)) / around) ?? TONE.plate;
      if (end) tri(into, centre, at[r][k], at[r][k + 1], colour);
      else tri(into, centre, at[r][k + 1], at[r][k], colour);
    }
  });
}

// The tone of one plate, picked by a hash of where it is: mostly grey in a few shades, a patch here
// and there, dust low down, and the underside darker.
function plateTone(seed, r, k, a) {
  const h = hash(seed * 977 + r * 61 + k * 17);
  const s = Math.sin(a);
  const shade = 0.96 + 0.08 * hash(seed * 31 + r * 7 + k * 3);
  let colour = TONE.base;
  if (s < -0.75) colour = TONE.belly;
  else if (h < 0.02) colour = TONE.patch;
  else if (h < 0.17 && s < -0.2) colour = TONE.dust;
  else if (h < 0.27) colour = TONE.light;
  else if (h < 0.42) colour = TONE.plate;
  return colour.clone().multiplyScalar(shade);
}

// A raised band round a loft from z0 to z1, standing `out` proud of its skin.
function band(into, rings, [z0, z1], out, around, colour) {
  const loops = [[z0, 0], [z0, out], [z1, out], [z1, 0]].map(([z, o]) => Array.from({ length: around + 1 }, (_, k) => skinAt(rings, (TAU * k) / around, z, o)));
  for (let r = 0; r < 3; r += 1) {
    for (let k = 0; k < around; k += 1) {
      const [a, b, c, d] = [loops[r][k], loops[r][k + 1], loops[r + 1][k + 1], loops[r + 1][k]];
      tri(into, a, b, c, colour);
      tri(into, a, c, d, colour);
    }
  }
}

///////////////
// The plating
///////////////

// One tile of her plating: courses of panels of uneven height, each panel of its own length and
// some split again across, so no two runs line up; fine dark seams with rivets along some edges, a
// low-contrast shade per panel, then streaks run down from the seams and broad soft scorch and dust
// over all, never patches of another colour (frames 01, 02, 05). Drawn pale, for each facet's tone
// to be laid under it; it wraps at every edge.
function plating(pen, w, h) {
  pen.fillStyle = '#DADBD7';
  pen.fillRect(0, 0, w, h);
  const tall = Array.from({ length: 13 }, (_, i) => 0.35 + 1.4 * hash(i + 11) ** 2);
  const sum = tall.reduce((s, v) => s + v, 0);
  let y = 0;
  const seam = (x, top, wide, high) => {
    pen.strokeStyle = 'rgba(46, 48, 50, 0.6)';
    pen.lineWidth = 1.5;
    pen.strokeRect(x + 0.75, top + 0.75, wide - 1.5, high - 1.5);
  };
  tall.forEach((t, row) => {
    const high = (h * t) / sum;
    let x = w * hash(row + 31);
    const end = x + w;
    let n = 0;
    while (x < end - 1) {
      const wide = Math.min(end - x, (w / 9) * (0.3 + 2.2 * hash(row * 17 + n + 51) ** 1.5));
      const v = Math.round(212 + 14 * hash(row * 5 + n * 3 + 91));
      const split = hash(row * 3 + n + 211) < 0.3 ? 0.3 + 0.4 * hash(row + n * 9 + 5) : 0;
      for (const dx of [0, -w]) {
        pen.fillStyle = `rgb(${v}, ${v + 1}, ${v - 2})`;
        pen.fillRect(x + dx, y, wide, high);
        if (split) {
          pen.fillStyle = `rgb(${v - 5}, ${v - 4}, ${v - 6})`;
          pen.fillRect(x + dx, y + high * split, wide, high * (1 - split));
          seam(x + dx, y + high * split, wide, high * (1 - split));
        }
        seam(x + dx, y, wide, high);
        if (hash(row * 3 + n + 111) < 0.45) {
          pen.fillStyle = 'rgba(50, 50, 52, 0.55)';
          for (let rx = x + dx + 6; rx < x + dx + wide - 4; rx += 10) {
            pen.beginPath();
            pen.arc(rx, y + 5, 1.3, 0, TAU);
            pen.fill();
          }
        }
      }
      x += wide;
      n += 1;
    }
    y += high;
  });
  // Streaks run down from the seams.
  for (let i = 0; i < 70; i += 1) {
    const gx = w * hash(i + 301);
    const gy = h * hash(i + 401);
    const run = h * (0.03 + 0.14 * hash(i + 501));
    const streak = pen.createLinearGradient(0, gy, 0, gy + run);
    streak.addColorStop(0, `rgba(58, 54, 48, ${0.1 + 0.16 * hash(i + 551)})`);
    streak.addColorStop(1, 'rgba(58, 54, 48, 0)');
    pen.fillStyle = streak;
    pen.fillRect(gx, gy, 1 + 6 * hash(i + 601), run);
  }
  // Broad soft scorch and dust.
  for (let i = 0; i < 14; i += 1) {
    const [cx, cy, r] = [w * hash(i + 801), h * hash(i + 901), w * (0.05 + 0.14 * hash(i + 1001))];
    const dark = hash(i + 1101) < 0.5;
    const blot = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
    blot.addColorStop(0, dark ? 'rgba(40, 36, 32, 0.16)' : 'rgba(150, 138, 118, 0.14)');
    blot.addColorStop(1, 'rgba(40, 36, 32, 0)');
    pen.fillStyle = blot;
    pen.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}

// The slots between the dome's ribs: dark recesses, crossed by dim slats.
function slats(pen, w, h) {
  pen.fillStyle = '#26272A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    const y = (h * i) / 4;
    pen.fillStyle = '#5C5B56';
    pen.fillRect(4, y + h * 0.05, w - 8, h * 0.09);
    pen.fillStyle = '#6E6E6A';
    pen.fillRect(4, y + h * 0.14, w - 8, h * 0.03);
  }
  pen.fillStyle = 'rgba(20, 20, 22, 0.8)';
  pen.fillRect(0, 0, 4, h);
  pen.fillRect(w - 4, 0, 4, h);
}

// The glass of the shuttles' windows and the hatch on the body's top: dark, ruled in a pale grid
// (frame 05).
function gridGlass(pen, w, h) {
  const fill = pen.createLinearGradient(0, 0, w, h);
  fill.addColorStop(0, '#4A4F53');
  fill.addColorStop(1, '#25292C');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(176, 180, 182, 0.55)';
  pen.lineWidth = 3;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 6, 0);
    pen.lineTo((w * i) / 6, h);
    pen.stroke();
  }
  for (let i = 1; i < 4; i += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * i) / 4);
    pen.lineTo(w, (h * i) / 4);
    pen.stroke();
  }
  pen.strokeStyle = 'rgba(176, 180, 182, 0.5)';
  pen.lineWidth = 4;
  pen.strokeRect(w * 0.25, h * 0.3, w * 0.5, h * 0.42);
}

// A soft light fading along its length: bright at the foot (the canvas's bottom), gone at the tip,
// soft at the sides. For the flare's shafts and the downwash.
function shaft(pen, w, h) {
  const along = pen.createLinearGradient(0, h, 0, 0);
  along.addColorStop(0, 'rgba(255, 255, 255, 1)');
  along.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  along.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = along;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'destination-in';
  const across = pen.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, 'rgba(255, 255, 255, 0)');
  across.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  across.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// Her name as it is painted on her forward flank (frame 11): a worn red-brown round painted on the
// plates, the characters 寧靜 brushed over it in a darker red-brown, and SERENITY in white
// hand-brushed capitals across it, running out past the round's edge either side. The canvas is
// twice as wide as it is tall; the round fills most of its height in the middle.
const BRUSH = '"Marker Felt", "Chalkboard SE", "Bradley Hand", "Comic Sans MS", fantasy';
function emblem(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, h * 0.44];
  // The round, brushed on: a few overlapping strokes, ragged at the edge.
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = `rgba(${118 + 12 * hash(k + 3)}, ${66 + 10 * hash(k + 7)}, 46, ${0.24 + 0.08 * hash(k + 9)})`;
    pen.beginPath();
    pen.ellipse(cx + r * 0.05 * (hash(k + 11) - 0.5), cy + r * 0.05 * (hash(k + 13) - 0.5), r * (0.94 + 0.06 * hash(k + 17)), r * (0.92 + 0.06 * hash(k + 19)), hash(k + 23), 0, TAU);
    pen.fill();
  }
  // Worn through to the plate in flecks.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = `rgba(0, 0, 0, ${0.3 + 0.5 * hash(i + 71)})`;
    pen.beginPath();
    pen.arc(cx + 2 * r * (hash(i + 73) - 0.5), cy + 2 * r * (hash(i + 79) - 0.5), 1 + 5 * hash(i + 83), 0, TAU);
    pen.fill();
  }
  pen.globalCompositeOperation = 'source-over';
  text(pen, '寧', cx - r * 0.42, cy - r * 0.05, { font: `700 ${Math.round(r * 0.9)}px ${HAN}`, color: 'rgba(96, 34, 22, 0.75)', align: 'center', base: 'alphabetic' });
  text(pen, '靜', cx + r * 0.42, cy - r * 0.05, { font: `700 ${Math.round(r * 0.9)}px ${HAN}`, color: 'rgba(96, 34, 22, 0.75)', align: 'center', base: 'alphabetic' });
  // The letters, brushed: laid down in a few passes off true, then dry streaks cut through them.
  const size = Math.round(h * 0.3);
  const font = `700 ${size}px ${BRUSH}`;
  const ly = cy + size * 0.36;
  text(pen, 'SERENITY', cx + 3, ly + 4, { font, color: 'rgba(28, 24, 20, 0.35)', align: 'center', track: '6px' });
  for (let k = 0; k < 4; k += 1) text(pen, 'SERENITY', cx + 3 * (hash(k + 31) - 0.5), ly + 3 * (hash(k + 37) - 0.5), { font, color: `rgba(238, 234, 224, ${0.5 + 0.15 * k})`, align: 'center', track: '6px' });
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = `rgba(0, 0, 0, ${0.25 + 0.4 * hash(i + 41)})`;
    pen.fillRect(w * 0.04 + w * 0.92 * hash(i + 43), ly - size * (0.85 * hash(i + 47)), w * (0.02 + 0.06 * hash(i + 53)), 1 + 2 * hash(i + 59));
  }
  pen.globalCompositeOperation = 'source-over';
}

// Her name painted on the upper forward flank of the body, over the shuttle, on each side: a patch
// of the skin `a` round and `z` along, its letters reading from the nose aft to port and from the
// tail forward to starboard, as one reads them standing off each side.
const NAME = { a: [0.33, 0.82], z: [-0.7, 3.0] };
function nameplate(into, side) {
  const [na, nz] = [6, 8];
  const [a0, a1] = side > 0 ? NAME.a : [Math.PI - NAME.a[1], Math.PI - NAME.a[0]];
  const [z0, z1] = NAME.z;
  const at = (i, j) => skinAt(BODY, a0 + ((a1 - a0) * i) / na, z0 + ((z1 - z0) * j) / nz, 0.035);
  const st = (i, j) => [side > 0 ? 1 - j / nz : j / nz, side > 0 ? i / na : 1 - i / na];
  for (let i = 0; i < na; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      tri(into, at(i, j), at(i + 1, j), at(i + 1, j + 1), TONE.white, [st(i, j), st(i + 1, j), st(i + 1, j + 1)]);
      tri(into, at(i, j), at(i + 1, j + 1), at(i, j + 1), TONE.white, [st(i, j), st(i + 1, j + 1), st(i, j + 1)]);
    }
  }
}

///////////////
// The glass
///////////////

// The bridge's glass: each pane of lines.js GLASS a patch of the head's skin, framed by struts along
// its edges, and the centre post up the middle; the canopy along the neck's top, framed and barred.
// Dark from outside, warm with the bridge's light behind.
function glazing(skin, frame, glass) {
  const seen = new Set();
  const edge = (rings, [a0, a1], [z0, z1], out, r) => {
    const key = [a0, a1, z0, z1].map((v) => v.toFixed(3)).join();
    if (seen.has(key)) return;
    seen.add(key);
    const points = Array.from({ length: 4 }, (_, i) => skinAt(rings, a0 + ((a1 - a0) * i) / 3, z0 + ((z1 - z0) * i) / 3, out).toArray());
    bars(frame, TONE.dark, points, r);
  };
  for (const pane of GLASS.panes) {
    patch(glass, HEAD, pane.a, pane.z, 0.025, TONE.white, [3, 3]);
    const [a0, a1] = pane.a;
    const [z0, z1] = pane.z;
    edge(HEAD, [a0, a1], [z0, z0], 0.05, 0.06);
    edge(HEAD, [a0, a1], [z1, z1], 0.05, 0.06);
    edge(HEAD, [a0, a0], [z0, z1], 0.05, 0.06);
    edge(HEAD, [a1, a1], [z0, z1], 0.05, 0.06);
  }
  const { post } = GLASS;
  patch(skin, HEAD, post.a, post.z, 0.07, TONE.iron, [1, 4]);
  for (const a of post.a) edge(HEAD, [a, a], post.z, 0.05, 0.045);
  // The canopy on the neck's top.
  patch(glass, NECK, CANOPY.a, CANOPY.z, 0.025, TONE.white, [3, 3]);
  const [c0, c1] = CANOPY.a;
  const [d0, d1] = CANOPY.z;
  for (const z of [d0, d0 + (d1 - d0) / 3, d0 + (2 * (d1 - d0)) / 3, d1]) edge(NECK, [c0, c1], [z, z], 0.05, 0.05);
  for (const a of [c0, MID, c1]) edge(NECK, [a, a], [d0, d1], 0.05, a === MID ? 0.035 : 0.05);
}

///////////////
// The engine pods
///////////////

// A pod's outline from its exhaust (z -2.6) to its intake (z 2.6), [radius, z], turned round its
// axis: the exhaust's lip, the ribbed rings of its after half, the fat drum, the cowl rounding in to
// the intake's lip and into its throat (frames 02, 06, 07).
const POD_LINE = [
  [0.62, -2.6], [0.92, -2.6], [1.08, -2.44],
  [1.18, -2.32], [1.31, -2.24], [1.31, -2.02], [1.18, -1.95],
  [1.2, -1.8], [1.35, -1.72], [1.35, -1.5], [1.21, -1.43],
  [1.23, -1.28], [1.39, -1.2], [1.39, -0.98], [1.26, -0.91],
  [1.42, -0.78], [1.45, -0.58], [1.45, 1.0],
  [1.4, 1.6], [1.3, 2.05], [1.14, 2.42], [1.0, 2.6],
  [0.88, 2.56], [0.84, 2.3],
];

// One pod, built about its pivot: the drum, the grilled intake with its spinner, the exhaust's
// nozzle and its glowing disc, a rail along its top, its running lamp; and the downwash it throws.
function pod(g, side, materials) {
  const { skin, bare, lamps, exhaust, plume } = materials;
  const [px, py, pz] = POD.pivot;
  const turn = hinge(g, side * px, py, pz);
  const drum = heap();
  const dark = heap();
  const lit = heap();
  const outline = new THREE.LatheGeometry(POD_LINE.map(([r, z]) => new THREE.Vector2(r, z)), 18);
  outline.rotateX(Math.PI / 2);
  let k = 0;
  const flat = outline.toNonIndexed();
  const p = flat.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, i + 1);
    C.fromBufferAttribute(p, i + 2);
    const ribbed = Math.min(A.z, B.z, C.z) < -0.75;
    const shade = ribbed ? TONE.plate : (hash(side * 37 + k * 5) < 0.2 ? TONE.light : TONE.base);
    tri(drum, A, B, C, shade.clone().multiplyScalar(0.95 + 0.08 * hash(k + side * 13)));
    k += 1;
  }
  outline.dispose();
  flat.dispose();
  // The intake: its dark throat, a grille of bars across it and the spinner in the middle.
  put(dark, new THREE.CircleGeometry(0.86, 18), TONE.dark, placed([0, 0, 2.3]));
  for (const y of [-0.5, -0.17, 0.17, 0.5]) cube(drum, TONE.iron, 2 * Math.sqrt(0.84 * 0.84 - y * y), 0.06, 0.06, [0, y, 2.42]);
  cube(drum, TONE.iron, 0.06, 1.66, 0.06, [0, 0, 2.42]);
  bar(dark, TONE.iron, [0, 0, 2.32], [0, 0, 2.72], 0.26, 8, true, 0.05);
  // The exhaust, closed by the disc that glows.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.66, 18), exhaust);
  disc.position.z = -2.5;
  disc.rotation.y = Math.PI;
  turn.add(disc);
  // A rail and a fairing along the top, the pivot's collar on the inboard side, the running lamp.
  cube(drum, TONE.plate, 0.34, 0.2, 2.2, [0, 1.47, 0.3]);
  cube(drum, TONE.iron, 0.16, 0.12, 2.6, [side * -0.9, 1.15, 0.2], [0, 0, side * 0.68]);
  bar(dark, TONE.dark, [side * -1.38, 0, 0], [side * -1.58, 0, 0], 0.5, 12, true);
  cube(lit, side > 0 ? TONE.port : TONE.board, 0.12, 0.12, 0.12, [side * 0.75, 1.12, 2.2]);
  finish(turn, drum, skin, `serenity-pod-${side > 0 ? 'port' : 'starboard'}`);
  finish(turn, dark, bare, '', false);
  finish(turn, lit, lamps, '', false);
  const blue = glow(turn, '#9CC8FF', 3.0, 0, 0, -2.9, 0);
  blue.userData.size = 3.0;
  // The downwash: a pale cone of dust and heat from the exhaust, as long as the pod stands over the
  // deck; drawn only while the pods thrust down.
  const cone = new THREE.CylinderGeometry(0.85, 3.2, 7, 14, 1, true);
  cone.rotateX(Math.PI / 2);
  cone.translate(0, 0, -2.6 - 3.5);
  const wash = new THREE.Mesh(cone, plume);
  wash.renderOrder = 4;
  turn.add(wash);
  const dust = glow(turn, '#E8E6DE', 9, 0, 0, -8.5, 0);
  dust.userData.size = 9;
  return { turn, blue, wash, dust };
}

// The pylon a pod hangs from: from the body's widest point straight out to the pod's pivot, a heavy
// fairing at the root, a beam to the pivot's boss, a housing over it and a brace under it (frames
// 06, 07, 08).
function pylon(skin, dark, side) {
  const [px, py, pz] = POD.pivot;
  const { y, z: [z0, z1], root } = POD.pylon;
  const reach = px - POD.r + 0.1;
  const long = Math.abs(z1 - z0);
  const mid = (z0 + z1) / 2;
  cube(skin, TONE.plate, 1.8, 1.1, long + 0.2, [side * (root + 0.7), y, mid]);
  cube(skin, TONE.base, Math.max(0.3, reach - root - 1.4), 0.8, long * 0.8, [side * ((root + 1.4 + reach) / 2), y, mid]);
  cube(skin, TONE.light, 1.2, 0.32, long * 0.5, [side * (reach - 1.0), y + 0.32, mid]);
  cube(dark, TONE.dark, 0.9, 0.08, long * 0.6, [side * (root + 1.6), y + 0.22, mid]);
  bar(dark, TONE.dark, [side * (root - 0.1), y - 1.0, pz], [side * (reach - 0.6), y - 0.12, pz], 0.09, 6);
  bar(skin, TONE.iron, [side * (reach - 0.55), py, pz], [side * (px - POD.r + 0.02), py, pz], 0.44, 12, true);
}

///////////////
// The drive
///////////////

// The dome at the stern: its slots between radial ribs, crossed by slats; the raised ribs from the
// rim to the hub; the collar round the rim with its ring of lamps; and the hub with the core's
// ports in it (frames 06, 07, 08, 44).
const DOME = [-12.2, -12.12, -11.95, -11.75, -11.5, -11.3, -10.85, -10.4, -10.0];
const SPOKES = 12;                                                    // ribs round the dome
const DOME_ROUND = SPOKES * 3;                                        // facets round it: a rib and two slots for each
function dome(skin, slots, frame, lampHeap) {
  const rings = stations(REAR, DOME);
  loft(skin, rings, DOME_ROUND, (r, k, a) => (k % 3 === 0 ? plateTone(9, r, k, a) : null));
  loft(slots, rings, DOME_ROUND, (r, k) => (k % 3 === 0 ? null : TONE.white.clone().multiplyScalar(0.55 + 0.15 * hash(r * 7 + k))), {
    uv: (r, k) => {
      const [v0, v1] = [(3 * r) / (rings.length - 1), (3 * (r + 1)) / (rings.length - 1)];
      const [u0, u1] = k % 3 === 1 ? [0, 1] : [1, 0];
      return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    },
  });
  for (let i = 0; i < SPOKES; i += 1) {
    const a = (TAU * (3 * i + 0.5)) / DOME_ROUND;
    const points = [-10.05, -10.6, -11.1, -11.5, -11.85, -12.1].map((z) => skinAt(REAR, a, z, 0.06).toArray());
    bars(skin, TONE.light, points, 0.11, 4);
  }
  // The ring of broad lamp panels set in the shell itself round its wide ring, short of the dome,
  // dark when cold (frames 07, 44), between two narrow bands.
  const { z: [z0, z1], lamps } = DRIVE.rim;
  for (let i = 0; i < lamps; i += 1) {
    const a = (TAU * i) / lamps;
    patch(lampHeap, REAR, [a + 0.06, a + TAU / lamps - 0.06], [z0, z1], 0.02, TONE.white, [3, 1]);
  }
  band(frame, REAR, [z0 - 0.14, z0 - 0.02], 0.07, 32, TONE.iron);
  band(frame, REAR, [z1 + 0.02, z1 + 0.14], 0.07, 32, TONE.iron);
  // The hub, its ports and its ring.
  bar(skin, TONE.plate, [0, DRIVE.y, -12.05], [0, DRIVE.y, -12.36], DRIVE.hub.r, 12, true, DRIVE.hub.r * 0.9);
  put(frame, new THREE.TorusGeometry(DRIVE.hub.r * 0.75, 0.05, 4, 12), TONE.dark, placed([0, DRIVE.y, -12.37]));
  for (const [x, y] of [[0, 0], [0.34, 0.12], [-0.34, 0.12], [0.2, -0.3], [-0.2, -0.3]]) {
    bar(frame, TONE.dark, [x, DRIVE.y + y, -12.34], [x, DRIVE.y + y, -12.39], 0.12, 8, true);
  }
}

// The flare that bursts off the dome as a burn kicks in (frame 45): shafts of yellow-green-white
// light thrown out from between its ribs, two crossed blades each, fading along their length.
const SHAFTS = 8;
function flare(g, material) {
  const group = new THREE.Group();
  group.position.set(0, DRIVE.y, DRIVE.hub.z);
  g.add(group);
  const points = [];
  const uvs = [];
  for (let i = 0; i < SHAFTS; i += 1) {
    const a = (TAU * (i + 0.25)) / SHAFTS;
    const way = new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a) * 0.9, -0.45).normalize();
    const foot = new THREE.Vector3(Math.cos(a) * 1.1, Math.sin(a) * 1.1, -0.05);
    const tip = foot.clone().addScaledVector(way, 9);
    const side = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    for (const across of [side, way.clone().cross(side).normalize()]) {
      const corners = [
        foot.clone().addScaledVector(across, -0.45), foot.clone().addScaledVector(across, 0.45),
        tip.clone().addScaledVector(across, 2.0), tip.clone().addScaledVector(across, -2.0),
      ];
      for (const j of [0, 1, 2, 0, 2, 3]) points.push(...corners[j].toArray());
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const blades = new THREE.Mesh(geometry, material);
  blades.renderOrder = 5;
  group.add(blades);
  const burst = glow(group, '#F2FFD2', 11, 0, 0, -0.2, 0);
  burst.userData.size = 11;
  return { group, burst };
}

///////////////
// What she stands on, and the shuttles
///////////////

// A stubby leg up into the belly: its housing, a short strut and a broad foot, gathered in a group
// of its own that folds into the housing as she lifts.
function stub(g, material, x, z) {
  const belly = bellyAt(BODY, x, z);
  const group = leg(g, [x, belly + 0.15, z]);
  const parts = heap();
  cube(parts, TONE.dark, 0.7, 0.3, 0.95, [x, belly + 0.08, z]);
  bar(parts, TONE.iron, [x, 0.1, z], [x, belly, z], 0.12, 8);
  bar(parts, TONE.dark, [x, 0.12, z + 0.3], [x * 0.85, belly, z - 0.25], 0.06, 6);
  cube(parts, TONE.dark, 0.8, 0.1, 1.0, [x, 0.05, z]);
  cube(parts, TONE.iron, 0.3, 0.12, 0.3, [x, 0.15, z]);
  finish(group, parts, material, '', false);
}

// The curved skid under the stern (frame 02): a fin through lines.js SKID's points, its lowest on
// the deck, and the arms that tie its upturned tail to the dome.
function skid(into) {
  const curve = new THREE.CatmullRomCurve3(SKID.points.map(([z, y]) => new THREE.Vector3(0, y, z)));
  const n = 16;
  const half = SKID.thick / 2;
  const at = Array.from({ length: n + 1 }, (_, i) => {
    const p = curve.getPoint(i / n);
    return [[half, p.y, p.z], [-half, p.y, p.z], [-half, p.y + SKID.deep, p.z], [half, p.y + SKID.deep, p.z]].map((q) => new THREE.Vector3(...q));
  });
  for (let i = 0; i < n; i += 1) {
    for (let s = 0; s < 4; s += 1) {
      const [a, b] = [at[i][s], at[i][(s + 1) % 4]];
      const [c, d] = [at[i + 1][(s + 1) % 4], at[i + 1][s]];
      tri(into, a, c, b, TONE.plate);
      tri(into, a, d, c, TONE.plate);
    }
  }
  for (const [ring, flip] of [[at[0], false], [at[n], true]]) {
    if (flip) {
      tri(into, ring[0], ring[2], ring[1], TONE.plate);
      tri(into, ring[0], ring[3], ring[2], TONE.plate);
    } else {
      tri(into, ring[0], ring[1], ring[2], TONE.plate);
      tri(into, ring[0], ring[2], ring[3], TONE.plate);
    }
  }
  const tail = curve.getPoint(0.94);
  bar(into, TONE.iron, [0, tail.y + SKID.deep, tail.z], [0, bellyAt(REAR, 0, -11.9) + 0.2, -11.9], 0.1, 6);
  const knee = curve.getPoint(0.78);
  bar(into, TONE.iron, [0, knee.y + SKID.deep, knee.z], [0, bellyAt(REAR, 0, -11.2) + 0.1, -11.2], 0.12, 6);
}

// The shuttle's shape, in its own coordinates: long along z, its top (+y) turned out from the
// flank once it is set in its recess.
const SHUTTLE = [
  [-1.65, 0, 0.55, 0.22, 0.3, 2.4],
  [-1.3, 0, 0.82, 0.34, 0.36, 2.8],
  [0.9, 0, 0.88, 0.36, 0.36, 2.8],
  [1.4, 0, 0.68, 0.28, 0.3, 2.6],
  [1.65, 0, 0.34, 0.12, 0.2, 2.4],
];
// A shuttle recessed into each flank of the mid-body, flush with the skin (frames 02, 05): a dark
// bay framed in the plating, the shuttle's pale shell in it, its angular window ruled in a grid.
const BAY = { y: [3.0, 4.8], z: [-0.5, 2.8] };
function shuttle(skin, dark, grid, side) {
  const [y0, y1] = BAY.y;
  const [z0, z1] = BAY.z;
  const ym = (y0 + y1) / 2;
  const zm = (z0 + z1) / 2;
  const skinX = Math.max(...[y0, ym, y1].flatMap((y) => [z0, zm, z1].map((z) => halfAt(ringAt(BODY, z), y))));
  cube(dark, TONE.iron, 0.05, y1 - y0 + 0.1, z1 - z0 + 0.1, [side * (skinX + 0.02), ym, zm]);
  for (const y of [y0 - 0.12, y1 + 0.12]) cube(skin, TONE.iron, 0.16, 0.14, z1 - z0 + 0.5, [side * (halfAt(ringAt(BODY, zm), y) + 0.05), y, zm]);
  for (const z of [z0 - 0.17, z1 + 0.17]) cube(skin, TONE.iron, 0.16, y1 - y0 + 0.4, 0.14, [side * (halfAt(ringAt(BODY, z), ym) + 0.05), ym, z]);
  const matrix = placed([side * (skinX - 0.1), ym, zm], [0, 0, -side * MID]);
  loft(skin, SHUTTLE, 16, (r, k, a) => plateTone(7 + side, r, k, a), { ends: [true, true], matrix });
  hexPanel(grid, SHUTTLE, MID, 0.3, [0.35, 1.05], 0.25, 0.02, TONE.white, matrix);  // a small angular window, forward
}

///////////////
// The drive's glow, the pods' turn, the downwash
///////////////

// How the drive shows, by what she is doing (`mood`): 'cold', dark on her berth (frame 02); 'lift',
// the pods' exhausts burning blue as she lifts and lands, the rim's lamps faint; 'burn', the ring of
// pale lamps lit round the dome's rim and the core glowing as the drive burns, `level` 0.4 to 1,
// and on the kick (`flare`, 0 to 1) the yellow-green-white flare bursting off the dome with its
// shafts (frames 44, 45); 'orbit', the soft violet of the drive coasting (frame 09).
const LIT = {
  pale: new THREE.Color('#F2DE8E'),
  white: new THREE.Color('#FBF0BE'),
  violet: new THREE.Color('#B48CFF'),
  blue: new THREE.Color('#9CC8FF'),
  cold: new THREE.Color('#1E2328'),
  core: new THREE.Color('#F6FFD8'),
};
export function burn(parts, level, flare = 0, mood = level > 0 ? 'burn' : 'cold') {
  const drive = parts?.drive;
  if (!drive) return;
  const k = clamp(level);
  const f = clamp(flare);
  const show = (sprite, opacity, colour = null, size = 1) => {
    sprite.material.opacity = Math.min(1, opacity);
    sprite.visible = opacity > 0.004;
    sprite.scale.setScalar(sprite.visible ? sprite.userData.size * size : 1e-4);
    if (colour) sprite.material.color.copy(colour);
  };
  let [rim, tint, core, pods, podTint, violet] = [0, LIT.pale, 0, 0, LIT.blue, 0];
  if (mood === 'lift') [rim, core, pods] = [0.35 * (k / 0.4), 0.25 * (k / 0.4), 0.35 + 1.4 * k];
  else if (mood === 'burn') [rim, tint, core, pods] = [1.2 + 1.6 * k, LIT.pale.clone().lerp(LIT.white, k), 0.3 + 0.6 * k, 0.4 + 0.5 * k];
  else if (mood === 'orbit') [rim, tint, pods, podTint, violet] = [0.7, LIT.violet.clone().lerp(LIT.pale, 0.3), 0.45, LIT.violet, 0.4 + k];
  drive.lamps.emissive.copy(rim > 0 ? tint : LIT.cold);
  drive.lamps.emissiveIntensity = rim;
  show(drive.core, core + 0.6 * f, LIT.core, 1 + 0.6 * f);
  show(drive.halo, 0.45 * core + 0.5 * f, LIT.core, 1 + f);
  show(drive.violet, violet, LIT.violet);
  drive.exhaust.color.copy(pods > 0 ? LIT.cold.clone().lerp(podTint, Math.min(1, pods)) : LIT.cold);
  for (const sprite of drive.exhausts) show(sprite, 0.55 * pods, podTint);
  const on = f > 0.01;
  drive.flare.visible = on;
  drive.flare.scale.setScalar(on ? 0.55 + 0.6 * f : 1e-4);
  drive.shafts.opacity = f;
  show(drive.burst, 0.9 * f, null, 0.6 + 0.6 * f);
}

// The engine pods' turn about their pivots: REST (level) on the berth, thrust down to lift and land.
export function turnPods(parts, angle) {
  for (const pod of parts?.pods ?? []) pod.rotation.x = Number.isFinite(angle) ? angle : REST;
}

///////////////
// Build
///////////////

export function build(g, m) {
  // Her surfaces: the plated skin, bare dark metal, the hull lamps, the glass, the glass ruled in a
  // grid, the dome's slots, the ring of rim lamps; and what glows only while she flies.
  const plates = canvasTex(1024, 1024, plating);
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  const skinMaterial = std('#FFFFFF', { rough: PAINT.rough, metal: PAINT.metal });
  skinMaterial.vertexColors = true;
  skinMaterial.map = plates;
  const bareMaterial = std('#FFFFFF', { rough: 0.55, metal: 0.3 });
  bareMaterial.vertexColors = true;
  const lampMaterial = basic('#FFFFFF', { fog: false });
  lampMaterial.vertexColors = true;
  const glassMaterial = std('#0A0E12', { rough: 0.12, metal: 0.55, emissive: '#1A2430', ei: 0.05 });
  const gridMaterial = std('#FFFFFF', { rough: 0.25, metal: 0.4 });
  gridMaterial.map = canvasTex(384, 256, gridGlass);
  const slotTexture = canvasTex(64, 256, slats);
  slotTexture.wrapT = THREE.RepeatWrapping;
  const slotMaterial = std('#FFFFFF', { rough: 0.6, metal: 0.3 });
  slotMaterial.vertexColors = true;
  slotMaterial.map = slotTexture;
  const rimMaterial = std('#3E3E3A', { rough: 0.5, metal: 0.3 });  // dark when cold
  const exhaust = basic('#1E2328', { fog: false });
  const soft = canvasTex(32, 128, shaft);
  const shaftMaterial = basic('#EAF8BC', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  shaftMaterial.map = soft;
  const plumeMaterial = basic('#E9ECEA', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  plumeMaterial.map = soft;

  const skin = heap();
  const dark = heap();
  const lamps = heap();
  const glass = heap();
  const grid = heap();
  const slots = heap();
  const rimLamps = heap();

  // The head: a long, low wedge of flat angled plates, sixteen round so its facets read as plates with
  // hard edges between, a peaked spine, a hard chine and a blunt beak (frames 01, 04).
  loft(skin, stations(HEAD, [7.4, 8.0, 8.6, 9.3, 10.0, 10.7, 11.4, 12.0, 12.6, 13.0, 13.4, 13.65, 13.85, 13.95, 14.0]), 16, (r, k, a) => plateTone(3, r, k, a), { ends: [false, true] });
  // The neck: deep, wide and flat-topped, from its root on the body's top to the head, its last
  // section the head's first so the two run on without a seam; capped behind, over the body.
  loft(skin, [...stations(NECK, [0.6, 1.4, 2.2, 2.85, 3.5, 4.5, 5.5, 6.05, 6.6, 7.0]), HEAD[0]], 16, (r, k, a) => plateTone(2, r, k, a), { ends: [true, false] });
  // The mid-body, short and fat, its belly a hand over the deck, pinching in to the waist behind.
  loft(skin, stations(BODY, [-3.2, -2.7, -2.2, -1.6, -1.0, -0.4, 0.25, 0.9, 1.5, 2.25, 3.0, 3.5]), 32, (r, k, a) => plateTone(1, r, k, a));
  // The rear bulb, round, from inside the body through the waist to the dome.
  loft(skin, stations(REAR, [-10.0, -9.4, -8.7, -8.0, -7.3, -6.6, -5.9, -5.2, -4.6, -4.0, -3.4, -2.6]), 32, (r, k, a) => plateTone(4, r, k, a));
  // Its bands: the collar at the waist, and one round the widest ring where the pylons leave it.
  band(skin, REAR, [-4.6, -4.1], 0.14, 32, TONE.plate);
  band(skin, REAR, [-8.15, -7.85], 0.1, 32, TONE.plate);
  dome(skin, slots, dark, rimLamps);

  // The face of the belly under the neck, with the cargo door in it: its jambs and lintel, the
  // yellow over the door and a lamp either side.
  const face = BODY[BODY.length - 1];
  const edge = Array.from({ length: 32 }, (_, k) => {
    const [x, y] = rim(face, (TAU * k) / 32);
    return new THREE.Vector2(x, y);
  });
  const outline = new THREE.Shape(edge);
  const [dx, dy, dh] = [DOOR.half, SILL[1], DOOR.high];
  outline.holes.push(new THREE.Path([new THREE.Vector2(-dx, dy), new THREE.Vector2(dx, dy), new THREE.Vector2(dx, dy + dh), new THREE.Vector2(-dx, dy + dh)]));
  put(skin, new THREE.ExtrudeGeometry(outline, { depth: 0.1, bevelEnabled: false }), TONE.plate, placed([0, 0, SILL[2] - 0.1]));
  for (const side of [-1, 1]) {
    cube(dark, TONE.dark, 0.16, dh + 0.1, 0.16, [side * (dx + 0.08), dy + dh / 2, SILL[2] + 0.04]);
    cube(lamps, TONE.amber, 0.12, 0.2, 0.06, [side * (dx + 0.08), dy + dh - 0.3, SILL[2] + 0.14]);
    cube(skin, TONE.plate, 0.5, 1.6, 0.12, [side * (dx + 0.6), dy + 1.0, SILL[2] + 0.02]);
  }
  cube(dark, TONE.dark, 2 * dx + 0.5, 0.18, 0.16, [0, dy + dh + 0.09, SILL[2] + 0.04]);
  for (let i = 0; i < 6; i += 1) cube(skin, i % 2 ? TONE.dark : TONE.hazard, 0.42, 0.08, 0.02, [-1.25 + i * 0.5, dy + dh + 0.09, SILL[2] + 0.13]);

  // The glass of the bridge and the canopy.
  glazing(skin, dark, glass);

  // The head's fittings (frame 01): the crest of antennae on its spine, a mast with its lamp, the
  // dish, the dark chin under the nose with its lamps, and the small round lamps along the lower edge
  // of the head and the neck.
  for (let i = 0; i < 6; i += 1) {
    const z = 9.3 + i * 0.3;
    const x = i % 2 ? 0.2 : -0.2;
    const foot = [x, topAt(HEAD, x, z) - 0.02, z];
    bar(dark, TONE.iron, foot, [x, foot[1] + 0.62 + 0.12 * (i % 3), z - 0.36], 0.025, 4);
  }
  const mast = [-0.75, topAt(HEAD, 0.75, 8.9) - 0.02, 8.9];
  bar(dark, TONE.iron, mast, [mast[0], mast[1] + 1.1, mast[2] - 0.15], 0.03, 5);
  cube(lamps, TONE.port, 0.1, 0.1, 0.1, [mast[0], mast[1] + 1.12, mast[2] - 0.15]);
  const dishAt = [0.95, topAt(HEAD, 0.95, 9.4), 9.4];
  bar(dark, TONE.iron, dishAt, [dishAt[0], dishAt[1] + 0.32, dishAt[2]], 0.05, 6);
  put(skin, new THREE.CylinderGeometry(0.42, 0.1, 0.14, 12), TONE.light, placed([dishAt[0], dishAt[1] + 0.38, dishAt[2] + 0.05], [0.55, 0, 0]));
  bar(dark, TONE.iron, [dishAt[0], dishAt[1] + 0.45, dishAt[2] + 0.08], [dishAt[0], dishAt[1] + 0.75, dishAt[2] + 0.32], 0.02, 4);
  const chin = bellyAt(HEAD, 0, 13.1);
  cube(skin, TONE.plate, 1.5, 0.3, 1.3, [0, chin + 0.08, 12.95]);  // the stepped chin
  cube(skin, TONE.belly, 1.1, 0.22, 0.7, [0, chin - 0.1, 12.85]);
  for (const side of [-1, 1]) cube(lamps, TONE.lamp, 0.16, 0.1, 0.06, [side * 0.4, chin + 0.12, 13.62]);
  for (const side of [-1, 1]) {
    const low = side > 0 ? -0.5 : Math.PI + 0.5;
    for (const z of [8.3, 9.7, 11.1, 12.4]) put(lamps, new THREE.CircleGeometry(0.07, 10), TONE.lamp, onto(HEAD, low, z, 0.03));
    for (const z of [4.3, 5.9]) put(lamps, new THREE.CircleGeometry(0.07, 10), TONE.lamp, onto(NECK, low, z, 0.03));
    // Long strakes along the head's lower flank.
    const strake = side > 0 ? -0.15 : Math.PI + 0.15;
    patch(skin, HEAD, [strake - 0.12, strake + 0.12].sort((p, q) => p - q), [8.0, 12.2], 0.05, TONE.plate, [1, 4]);
  }

  // The neck's top and flanks (frames 01, 05): grilles behind the canopy, a hatch, the conduits along
  // its upper edges, and two round ports on each flank.
  for (const side of [-1, 1]) {
    const across = side > 0 ? [MID - 0.75, MID - 0.25] : [MID + 0.25, MID + 0.75];
    patch(dark, NECK, across, [1.1, 2.7], 0.015, TONE.dark, [2, 1]);
    for (let i = 0; i < 6; i += 1) {
      const z = 1.22 + i * 0.27;
      bar(skin, TONE.iron, skinAt(NECK, across[0], z, 0.05).toArray(), skinAt(NECK, across[1], z, 0.05).toArray(), 0.03, 4);
    }
    const conduit = side > 0 ? MID - 1.05 : MID + 1.05;
    bars(dark, TONE.iron, [0.9, 2.2, 3.5, 4.8, 6.1, 7.2].map((z) => skinAt(NECK, conduit, z, 0.07).toArray()), 0.06, 6);
    const flank = side > 0 ? 0.2 : Math.PI - 0.2;
    for (const z of [4.4, 5.0]) put(dark, new THREE.CircleGeometry(0.17, 10), TONE.dark, onto(NECK, flank, z, 0.02));
    for (const z of [4.4, 5.0]) put(skin, new THREE.TorusGeometry(0.19, 0.035, 4, 10), TONE.iron, onto(NECK, flank, z, 0.02));
  }
  cube(skin, TONE.light, 0.9, 0.08, 0.7, [0, topAt(NECK, 0, 3.0) + 0.02, 3.0]);

  // The body's top (frames 05, 10): the long hatch ruled in a grid, the white lamp on the spine, and
  // her name painted on each flank under the neck's root (frame 11).
  hexPanel(grid, BODY, MID, 0.26, [-2.9, -1.2], 0.45, 0.03, TONE.white);
  cube(skin, TONE.iron, 0.36, 0.12, 0.36, [0, topAt(BODY, 0, -0.5) + 0.02, -0.5]);
  put(lamps, new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), TONE.white, placed([0, topAt(BODY, 0, -0.5) + 0.1, -0.5]));
  const name = heap();
  for (const side of [-1, 1]) nameplate(name, side);
  const nameMaterial = std('#FFFFFF', { rough: 0.8, metal: 0.1 });
  nameMaterial.map = canvasTex(1024, 512, emblem);
  nameMaterial.transparent = true;
  nameMaterial.depthWrite = false;
  nameMaterial.polygonOffset = true;
  nameMaterial.polygonOffsetFactor = -2;
  nameMaterial.side = THREE.DoubleSide;
  finish(g, name, nameMaterial, 'serenity-name', false);

  // The rear section (frame 02): its row of small windows on each flank, and the grille on its top.
  for (const side of [-1, 1]) {
    const a = side > 0 ? 0.42 : Math.PI - 0.42;
    for (let i = 0; i < 8; i += 1) {
      const z = -6.5 - i * 0.4;
      patch(glass, REAR, [a - 0.04, a + 0.04], [z - 0.09, z + 0.09], 0.02, TONE.white, [1, 1]);
    }
  }
  patch(dark, REAR, [MID - 0.22, MID + 0.22], [-8.9, -6.4], 0.02, TONE.dark, [2, 2]);
  for (let i = 0; i < 7; i += 1) {
    const z = -6.6 - i * 0.33;
    bar(skin, TONE.iron, skinAt(REAR, MID - 0.22, z, 0.05).toArray(), skinAt(REAR, MID + 0.22, z, 0.05).toArray(), 0.035, 4);
  }

  // The shuttles, the pylons, the skid.
  for (const side of [-1, 1]) {
    shuttle(skin, dark, grid, side);
    pylon(skin, dark, side);
  }

  // Each heap made into one mesh.
  finish(g, skin, skinMaterial, 'serenity-hull');
  finish(g, dark, bareMaterial, 'serenity-hull-dark');
  finish(g, lamps, lampMaterial, '', false);
  finish(g, glass, glassMaterial, 'serenity-hull-glass', false);
  finish(g, grid, gridMaterial, '', false);
  finish(g, slots, slotMaterial, 'serenity-dome', false);
  finish(g, rimLamps, rimMaterial, 'serenity-rim-lamps', false);

  // The stubby gear, two pairs under the belly.
  for (const [x, z] of [[-2.1, 0.9], [2.1, 0.9], [-2.1, -4.3], [2.1, -4.3]]) stub(g, bareMaterial, x, z);
  // The skid under the stern folds up with the gear.
  const skidHeap = heap();
  skid(skidHeap);
  finish(leg(g, [0, 3.2, -9.0]), skidHeap, skinMaterial, 'serenity-skid', false);

  // The cargo ramp: shut, it stands in the door; it swings down from its foot on its two rams, then
  // runs its tread out to the deck.
  const { ramp, tread, rams } = buildRamp(g, m.plate, m.dark);

  // The engine pods on their pivots, and what glows at the stern.
  const pods = [];
  const exhausts = [];
  const plumes = [];
  for (const side of [1, -1]) {
    const made = pod(g, side, { skin: skinMaterial, bare: bareMaterial, lamps: lampMaterial, exhaust, plume: plumeMaterial });
    pods.push(made.turn);
    exhausts.push(made.blue);
    plumes.push(made);
  }
  const at = (size, colour, z) => {
    const sprite = glow(g, colour, size, 0, DRIVE.y, z, 0);
    sprite.userData.size = size;
    return sprite;
  };
  const core = at(4.2, '#F6FFD8', -12.42);
  const halo = at(9.5, '#F6FFD8', -12.3);
  const violet = at(8.5, '#B48CFF', -12.35);
  const { group: flareGroup, burst } = flare(g, shaftMaterial);

  // The downwash under the pods, 0 to 1.
  const wash = (amount) => {
    const k = clamp(amount);
    const on = k > 0.01;
    plumeMaterial.opacity = 0.42 * k;
    for (const { wash: cone, dust } of plumes) {
      cone.visible = on;
      cone.scale.setScalar(on ? 1 : 1e-4);
      dust.material.opacity = 0.5 * k;
      dust.visible = on;
      dust.scale.setScalar(on ? dust.userData.size * (0.7 + 0.3 * k) : 1e-4);
    }
  };

  const parts = {
    ramp,
    tread,
    rams,
    pods,
    drive: { lamps: rimMaterial, core, halo, violet, exhaust, exhausts, flare: flareGroup, shafts: shaftMaterial, burst },
    wash,
  };
  lower(parts, 0);
  turnPods(parts, REST);
  burn(parts, 0, 0, 'cold');
  wash(0);
  return parts;
}
