// The tube and starboard galley lead into the sunken lounge. A wooden gallery spans the aft couch
// and its octagonal hatch opens onto a shallow service recess. Frames 29–38 and 45 in design.md
// guide these spaces, with concept 01 supplying the galley fittings beyond the round opening.
import { THREE, std, basic, canvasTex, sign, text, fitFont, glow } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { LIVING_AREAS, LIVING_DOORWAYS, LIVING_LAYOUT as LAYOUT, PLATFORM, LOUNGE, GALLERY, LIVING_COUCH as COUCH, NOSE, livingStairY, galleryStairY } from './plan.js';
import { LAMPS, FACE, hash, bin, quad, block, cube, rod, pipe, meshes, hitBox, plate, wall, roundDoorway, ring, pipeRun, painted, grime, weep, seamWear, lamp, fill, gate, surfaces, merge } from './kit.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const ease = (p) => {
  const q = clamp(p);
  return q * q * (3 - 2 * q);
};
const span = (p, a, b) => ease((p - a) / (b - a));
const mix = (a, b, f) => a + (b - a) * f;
const mixed = (a, b, f) => a.map((v, i) => mix(v, b[i], f));

///////////////
// Measures
///////////////

const P = LAYOUT.pathway;
const RD = LAYOUT.round;
const KD = LAYOUT.kitchenDoor;
const K = LAYOUT.kitchen;
const V = LAYOUT.living;
const LS = LAYOUT.livingStair;
const GS = LAYOUT.galleryStair;
const GL = LAYOUT.gallery;
const HT = LAYOUT.hatch;
const T = LAYOUT.table;
const BONSAI = LAYOUT.bonsai;
const [POOL, ROUND_LAMP, TEAL] = LAYOUT.livingLamps;
const [TUBE_LAMP, FLAME_LAMP] = LAYOUT.kitchenLamps;

const F = LOUNGE;            // the living room's main floor
const KF = PLATFORM;         // the pathway's floor, the kitchen's and the platform's
const CEIL = V.ceiling;      // the living room's ceiling, over both its floors
const KCEIL = K.ceiling;      // the galley's crown
const LIP = V.edge - NOSE;   // the platform's nosed edge, where its face drops to the main floor
const SPIN = 0.25;           // how fast the pathway's hoops turn out in space, rad/s

// The circular skin uses angles measured from port. The starboard side opens into the galley.
const ARC = Math.asin(P.axis / P.r);
const SKIN = [-ARC, PI + ARC];
const FACETS = 44;
const facet = (k) => SKIN[0] + ((SKIN[1] - SKIN[0]) * k) / FACETS;
const onTube = (a, r, z) => [P.x + Math.cos(a) * r, P.axis + Math.sin(a) * r, z];
const COLLAR = { x: P.x - P.walk, z: [KD.z - 1.38, KD.z + 1.38], y: 1.09, r: 1.12 };
const BRANCH_ANGLE = Array.from({ length: FACETS }, (_, k) => facet(k)).find((a) => a > PI * 0.73);
const BRANCH_TOP = onTube(BRANCH_ANGLE, P.r, KD.z);
const inCollar = (z, by = 0) => z > COLLAR.z[0] - by && z < COLLAR.z[1] + by;
const HOOPS = Array.from({ length: Math.round((P.fore - P.aft) / P.hoops) }, (_, i) => P.fore - P.hoops * (i + 0.5));
const STANDING = HOOPS.filter((z) => !inCollar(z, 0.12));

// The TV: the tall dark-grey set, its screen on its aft face (frames 29, 34), 4 by 3.
const TV = { x: LAYOUT.tv.at[0], z: LAYOUT.tv.at[1], wide: LAYOUT.tv.half[0] * 2, deep: LAYOUT.tv.half[1] * 2, tall: LAYOUT.tv.tall };
const SCREEN = { w: 0.64, h: 0.48, x: TV.x, y: F + 0.66, z: TV.z - TV.deep / 2 - 0.054 };

// The gallery: its stair's open side, the landing's front edge and its rail, the hatch's middle.
const STAIR_SIDE = GS.z[0] + 0.05;   // the stair's rail and stringer, half way between the lounge's walk and the stair's
const LANDING_EDGE = GL.z[0] + 0.1;  // the landing's front edge, under its rail
const CORNER = GS.head - 0.15;       // where the stair's rail turns along the landing's front
const HATCH = [HT.at[0], HT.at[1] + HT.tall / 2 + 0.05, HT.at[2]];

export const AREAS = LIVING_AREAS;
export const DOORWAYS = LIVING_DOORWAYS;

///////////////
// Small makers
///////////////

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles; `frame`, a
// matrix, carries the piece on from there (a couch built about its own middle).
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], frame = null) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  if (frame) shape.applyMatrix4(frame);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...(shape.attributes.uv?.array ?? new Array(shape.attributes.position.count * 2).fill(0)));
  shape.dispose();
  geometry.dispose();
}

// A matrix that stands a piece built about its own middle at `at`, turned `yaw` about y: its own +z
// comes round to face the way it looks.
const frameAt = (at, yaw) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));

// A box `w` by `h` by `d` with its edges rounded by `r`: a set's case, a fridge. With `crown`, how far
// the middle of each of its faces swells out along x, y and z, it is a stuffed cushion.
function cushion(w, h, d, r = Math.min(w, h, d) * 0.3, crown = null) {
  const half = [w / 2, h / 2, d / 2];
  const rr = Math.min(r, ...half.map((v) => v * 0.98));
  if (!crown) return roundedBox(w, h, d, rr, 2);
  const turns = [1, Math.tan(PI / 8), 0];
  const across = [...turns.map((t) => [-t, -1]), [0, -0.45], [0, 0.45], ...[...turns].reverse().map((t) => [t, 1])];
  const positions = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      const corner = ([tu, su], [tv, sv]) => {
        const long = Math.hypot(tu, tv, 1);
        const p = [0, 0, 0];
        p[axis] = side * (rr / long + half[axis] - rr + crown[axis] * (1 - su * su) * (1 - sv * sv));
        p[u] = (tu / long) * rr + su * (half[u] - rr);
        p[v] = (tv / long) * rr + sv * (half[v] - rr);
        return p;
      };
      for (let i = 1; i < across.length; i += 1) {
        for (let j = 1; j < across.length; j += 1) {
          const [a, b, c, e] = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([p, q]) => corner(across[p], across[q]));
          for (const p of side > 0 ? [a, b, c, a, c, e] : [a, c, b, a, e, c]) positions.push(...p);
        }
      }
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), 1.2);
}

// The heap `bins` with its normals smoothed over every turn of less than `crease`, put into `into`.
function soften(into, bins, crease = 0.8) {
  const { normal } = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(bins.position, 3)), crease).attributes;
  into.position.push(...bins.position);
  into.normal.push(...normal.array);
  into.uv.push(...bins.uv);
}

// The rounded end of a rod of radius `r` at `at`, pointing `dir`.
const UP = new THREE.Vector3(0, 1, 0);
function cap(into, at, dir, r) {
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize());
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(...at), turn, new THREE.Vector3(1, 1, 1));
  put(into, lathe([[r, 0], [r * 0.75, r * 0.3], [0, r * 0.42]], 14), [0, 0, 0], [0, 0, 0], [1, 1, 1], frame);
}
const minus = (a, b) => a.map((v, i) => v - b[i]);
function cappedRod(into, a, b, r, sides) {
  rod(into, a, b, r, sides);
  cap(into, a, minus(a, b), r);
  cap(into, b, minus(b, a), r);
}

// A turned shape from [radius, height] points, bottom up, `sides` round.
const lathe = (points, sides = 16) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);

// A round blob `size` across each way about `at`: a foliage pad, a pepper.
const ovoid = (into, at, size, turn = [0, 0, 0], seg = [12, 8], frame = null) => put(into, new THREE.SphereGeometry(1, seg[0], seg[1]), at, turn, size, frame);

// A flat sheet in a plane: the outline [[a, b], ...] with holes, each point put in the room by
// `place(a, b)`, facing `normal`.
function sheet(into, outline, holes, place, normal) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const flat = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]);
    const tri = flat.map(([a, b]) => place(a, b));
    const e1 = tri[1].map((v, d) => v - tri[0][d]);
    const e2 = tri[2].map((v, d) => v - tri[0][d]);
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = c[0] * normal[0] + c[1] * normal[1] + c[2] * normal[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...normal);
      into.uv.push(flat[k][0], flat[k][1]);
    }
  }
  geometry.dispose();
}

// A circle of `sides` points about [ca, cb], as [a, b], starting at `from`.
const circle = (r, sides = 32, ca = 0, cb = 0, from = 0) => Array.from({ length: sides }, (_, i) => [ca + r * Math.cos(from + (i / sides) * TAU), cb + r * Math.sin(from + (i / sides) * TAU)]);

// An outline [[a, b], ...], counter-clockwise, drawn in by `by` all round.
function inset(points, by) {
  return points.map((p, i) => {
    const [before, after] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]];
    const inward = ([a, b], [c, d]) => {
      const l = Math.hypot(c - a, d - b) || 1;
      return [-(d - b) / l, (c - a) / l];
    };
    const [m, n] = [inward(before, p), inward(p, after)];
    const k = by / Math.max(0.6, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
  });
}

const areaOf = (points) => points.reduce((sum, [a, b], i) => {
  const [c, d] = points[(i + 1) % points.length];
  return sum + (a * d - c * b) / 2;
}, 0);

// A raised plate: an outline standing from `low` to `high` off the plane that `place(a, b, h)` puts it
// in, its rim eased by `ease` so the light rolls over it, with `holes` through its face.
function raised(into, outline, place, low, high, ease = 0.008, holes = []) {
  const points = areaOf(outline) > 0 ? outline : [...outline].reverse();
  const top = inset(points, ease);
  const zero = place(0, 0, 0);
  const way = (a, b, h) => minus(place(a, b, h), zero);
  const up = way(0, 0, 1);
  points.forEach(([a, b], i) => {
    const j = (i + 1) % points.length;
    const [c, d] = points[j];
    const l = Math.hypot(c - a, d - b);
    if (l < 1e-5) return;
    const out = way((d - b) / l, -(c - a) / l, 0);
    const brow = high - ease;
    if (brow > low + 1e-6) quad(into, [place(a, b, low), place(c, d, low), place(c, d, brow), place(a, b, brow)], out);
    quad(into, [place(a, b, brow), place(c, d, brow), place(...top[j], high), place(...top[i], high)],
      out.map((v, k) => v + up[k]), undefined, [out, out, up, up]);
  });
  sheet(into, top, holes, (a, b) => place(a, b, high), up);
}

// An upright prism on a floor plan of [x, z] corners, from y0 to y1: its sides, its eased rim and its
// top, no foot.
const prism = (into, points, y0, y1, holes = []) => raised(into, points, (x, z, h) => [x, h, z], y0, y1, Math.min(0.009, (y1 - y0) * 0.35), holes);

// The corners of an outline rounded off, `by` from each corner.
function filleted(points, by) {
  return points.flatMap((p, i) => {
    const toward = (q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [p[0] + ((q[0] - p[0]) * by) / l, p[1] + ((q[1] - p[1]) * by) / l];
    };
    const a = toward(points[(i + points.length - 1) % points.length]);
    const c = toward(points[(i + 1) % points.length]);
    return [0, 1 / 3, 2 / 3, 1].map((t) => [0, 1].map((d) => (1 - t) ** 2 * a[d] + 2 * t * (1 - t) * p[d] + t * t * c[d]));
  });
}

// The pressed panels of the living room's walls: over each two metres of wall two tall plates with cut
// corners, standing off the wall with eased rims and a dome-headed bolt by each corner.
// `span` and `rise` are the stretch of wall they cover; `keep` a round opening they stop
// short of: its middle and how far it reaches in a direction.
function panelling(into, span, rise, place, keep = null, hidden = () => false) {
  const PROUD = 0.02;
  for (let i = Math.floor(span[0] / 2); i * 2 < span[1]; i += 1) for (const side of [[0.08, 0.96], [1.04, 1.92]]) {
    const [a0, a1] = [Math.max(i * 2 + side[0], span[0] + 0.03), Math.min(i * 2 + side[1], span[1] - 0.03)];
    if (a1 - a0 < 0.16) continue;
    for (let j = Math.floor(rise[0] / 2); j * 2 < rise[1]; j += 1) {
      const [b0, b1] = [Math.max(j * 2 + 0.06, rise[0] + 0.03), Math.min(j * 2 + 1.94, rise[1] - 0.03)];
      if (b1 - b0 < 0.16 || hidden(a0, a1, b0, b1)) continue;
      const k = Math.min(0.14, (a1 - a0) / 3, (b1 - b0) / 3);
      let outline = [[a0 + k, b0], [a1 - k, b0], [a1, b0 + k], [a1, b1 - k], [a1 - k, b1], [a0 + k, b1], [a0, b1 - k], [a0, b0 + k]];
      const inside = ([a, b], more = 0) => keep && Math.hypot(a - keep.at[0], b - keep.at[1]) < keep.reach(Math.atan2(b - keep.at[1], a - keep.at[0])) + more;
      const bolts = [];
      const h = k * 0.72;
      for (const a of [a0 + h, a1 - h]) for (const b of [b0 + h, b1 - h]) bolts.push([a, b]);
      if (keep) {
        const fine = outline.flatMap((p, n) => {
          const q = outline[(n + 1) % outline.length];
          const count = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.04));
          return Array.from({ length: count }, (_, t) => [mix(p[0], q[0], t / count), mix(p[1], q[1], t / count)]);
        });
        if (fine.some((p) => inside(p))) {
          outline = fine.map((p) => {
            if (!inside(p)) return p;
            const turn = Math.atan2(p[1] - keep.at[1], p[0] - keep.at[0]);
            const reach = keep.reach(turn);
            return [keep.at[0] + Math.cos(turn) * reach, keep.at[1] + Math.sin(turn) * reach];
          });
          if (areaOf(outline) < 0.45 * (a1 - a0) * (b1 - b0)) continue;
        }
      }
      raised(into, outline, place, 0, PROUD, 0.013);
      for (const [a, b] of bolts) if (!inside([a, b], 0.04)) bolt(into, a, b, PROUD, place);
    }
  }
}

function bolt(into, a, b, h, place, r = 0.013) {
  const zero = place(0, 0, 0);
  const up = minus(place(0, 0, 1), zero);
  const rim = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU), Math.sin((i / 8) * TAU)]);
  rim.forEach(([c, d], i) => {
    const [e, f] = rim[(i + 1) % 8];
    const out = [[c, d], [e, f]].map(([u, v]) => minus(place(u, v, 0), zero));
    quad(into, [place(a + c * r, b + d * r, h), place(a + e * r, b + f * r, h), place(a + e * r * 0.55, b + f * r * 0.55, h + r * 0.5), place(a + c * r * 0.55, b + d * r * 0.55, h + r * 0.5)],
      out[0].map((v, k) => v + out[1][k] + up[k]), undefined, [out[0], out[1], up, up]);
  });
  sheet(into, rim.map(([c, d]) => [a + c * r * 0.55, b + d * r * 0.55]), [], (u, v) => place(u, v, h + r * 0.5), up);
}

// The four corners of a box in plan, for plate().
const box4 = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

///////////////
// Materials
///////////////

// The olive sleeve's scuffs sit between the drawn seams.
function tubePanel(pen, w, h) {
  pen.fillStyle = '#716C4E';
  pen.fillRect(0, 0, w, h);
  seamWear(pen, w, h, 29);
}

// The pathway's centre channel: a dark slot with steel bars across it.
function channelGrille(pen, w, h) {
  pen.fillStyle = '#101317';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4A525A';
  for (let y = 0; y < h; y += h / 10) pen.fillRect(0, y, w, h / 22);
}

// One metre of the living room's floor: grey-blue tiles half a metre square, dark grout, each tile
// a little lighter or darker, scuffs.
function floorTiles(pen, w, h) {
  pen.fillStyle = '#3A434C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const v = Math.round(92 + 12 * hash(i * 7 + j * 3 + 11));
      pen.fillStyle = `rgb(${v - 8}, ${v + 4}, ${v + 18})`;
      pen.fillRect(i * w / 2 + 2, j * h / 2 + 2, w / 2 - 4, h / 2 - 4);
    }
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(26, 30, 36, 0.18)' : 'rgba(220, 230, 240, 0.1)';
    pen.fillRect(w * hash(i + 501), h * hash(i + 607), 2 + 10 * hash(i + 703), 1.2);
  }
  grime(pen, w, h, 0, 3, 71);
}

// Two metres of the living room's wall behind its pressed panels (panelling): brown, rust weeping from
// the top, scuffs at the seams.
function brownPanels(pen, w, h) {
  pen.fillStyle = '#674B3B';
  pen.fillRect(0, 0, w, h);
  weep(pen, w, h, 4, 13);
  seamWear(pen, w, h, 37);
}

// A small wall lamp's fluted lens, brightest over its bulb: `hot` there, `rim` at its edge.
const lens = (hot, rim, flutes = 9) => (pen, w, h) => {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.62);
  light.addColorStop(0, hot);
  light.addColorStop(1, rim);
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < flutes; i += 1) {
    pen.fillStyle = 'rgba(60, 40, 20, 0.16)';
    pen.fillRect((i * w) / flutes, 0, (w / flutes) * 0.3, h);
  }
};
function lit(draw) {
  const material = basic('#FFFFFF');
  material.map = canvasTex(64, 64, draw);
  return material;
}

function galleyPlates(pen, w, h) {
  pen.fillStyle = '#635740';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8A7C55';
  pen.fillRect(1, 1, w - 2, h - 2);
  for (const x of [5, w - 5]) for (const y of [6, h - 6]) {
    pen.fillStyle = '#514834';
    pen.fillRect(x - 1, y - 1, 3, 3);
    pen.fillStyle = '#B0A17B';
    pen.fillRect(x, y - 1, 1, 1);
  }
  seamWear(pen, w, h, 91);
  weep(pen, w, h, 3, 82);
}

// What these rooms wear of their own over the ship's grains (kit.js): each is drawn as it is, not joined
// with others of its kind.
const WORN = { ship: 'bebop', room: 'room', ahead: 0, dirt: '#4A2C16', bare: '#9A948C', scale: 2, contrast: 1.4 };
const DRESSED = new Set();
function dressed(material, how) {
  DRESSED.add(material);
  return wear(material, { ...WORN, ...how });
}
const HIDE = { set: 'leather', setScale: 0.42, setStrength: [1.5, 7, 2.4], grime: 0.45, chips: 0, relief: 0.15, spread: 0.2, mirror: 0.3, fill: 1.15 };
const BRASS = { set: 'metal', setScale: 0.35, setStrength: [0.9, 2, 1.3], grime: 0.35, chips: 0, relief: 0.2, spread: 0.2, mirror: 1.1, fill: 1.5 };

let made = null;
function materials() {
  if (made) return made;
  const s = surfaces();
  const panels = painted(brownPanels, [256, 256], { rough: 0.8, metal: 0.08, bump: 0.006 });
  panels.map.repeat.set(0.5, 0.5);  // one canvas over two metres of wall
  made = {
    ...s,
    tubeSkin: painted(tubePanel, [128, 128], { rough: 0.6, metal: 0.35, bump: 0.005 }),
    channel: painted(channelGrille, [64, 64], { rough: 0.6, metal: 0.5, metre: true }),
    tiles: painted(floorTiles, [128, 128], { rough: 0.7, metal: 0.1, bump: 0.006, metre: true }),
    panels,
    panelFace: dressed(std('#755743', { rough: 0.66, metal: 0.12 }), { set: 'steel', setScale: 1.6, setStrength: [0.38, 0.9, 0.7], grime: 0.55, chips: 0.02, relief: 0.4, mirror: 0.3, fill: 1.2 }),
    kitchenTile: painted(galleyPlates, [128, 128], { rough: 0.67, metal: 0.22, metre: true }),
    roundFrame: std('#6F6C44', { rough: 0.6, metal: 0.35 }),
    ceiling: std('#2A2420', { rough: 0.9, metal: 0.1 }),
    beam: std('#3B2C21', { rough: 0.8, metal: 0.1 }),
    trim: std('#3F2B1F', { rough: 0.8, metal: 0.05 }),
    shell: std('#515762', { rough: 0.54, metal: 0.28 }),
    tvGrey: std('#4A4A59', { rough: 0.53, metal: 0.25 }),
    tableGrey: std('#657B8C', { rough: 0.4, metal: 0.42 }),
    tableEdge: std('#92A9B8', { rough: 0.36, metal: 0.46 }),
    doorBlue: std('#8C9AAA', { rough: 0.47, metal: 0.38 }),
    brass: dressed(std('#A97836', { rough: 0.36, metal: 0.45 }), BRASS),
    brassEdge: dressed(std('#DAB779', { rough: 0.29, metal: 0.53 }), BRASS),
    step: std('#4A4C4E', { rough: 0.7, metal: 0.35 }),
    doorDark: std('#3C4146', { rough: 0.55, metal: 0.4 }),
    cabTop: std('#575A5E', { rough: 0.5, metal: 0.35 }),
    cabinet: std('#687175', { rough: 0.64, metal: 0.26 }),
    couchYellow: dressed(std('#D7B155', { rough: 0.62, metal: 0.02 }), HIDE),
    couchShade: std('#98733D', { rough: 0.86 }),
    laptop: std('#504A45', { rough: 0.55, metal: 0.28 }),
    key: std('#BDB8A3', { rough: 0.78 }),
    steelWall: std('#596A75', { rough: 0.7, metal: 0.24 }),
    woodRail: std('#8B5A38', { rough: 0.56 }),
    dark: std('#24282A', { rough: 0.6, metal: 0.45 }),
    chrome: std('#B9BFBC', { rough: 0.33, metal: 0.43 }),
    black: std('#151515', { rough: 0.55, metal: 0.1 }),
    rubber: std('#1A1A1A', { rough: 0.9 }),
    red: std('#B2302A', { rough: 0.55, metal: 0.2 }),
    leaf: std('#3D5C2A', { rough: 0.9 }),
    leafLight: std('#5E8A38', { rough: 0.9 }),
    bark: std('#5B4431', { rough: 0.9 }),
    soil: std('#3A2E20', { rough: 1 }),
    tray: std('#3B2A1E', { rough: 0.7 }),
    paper: std('#E4DED0', { rough: 0.9 }),
    cardBack: std('#A8352E', { rough: 0.85 }),
    mug: std('#CBC6B6', { rough: 0.45, metal: 0.05 }),
    ashtray: std('#9A6A2E', { rough: 0.3, metal: 0.1 }),
    butt: std('#E9E4D8', { rough: 0.8 }),
    fridge: std('#E2E0D8', { rough: 0.5, metal: 0.15 }),
    formica: std('#BDB49A', { rough: 0.55, metal: 0.05 }),
    vinyl: std('#A8352A', { rough: 0.6, metal: 0.05 }),
    pepperGreen: std('#3C8B2A', { rough: 0.35, metal: 0.05 }),
    pepperRed: std('#BC261A', { rough: 0.35, metal: 0.05 }),
    stem: std('#56722E', { rough: 0.8 }),
    plateWhite: std('#E8E4D8', { rough: 0.4, metal: 0.05 }),
    grate: std('#2A2D2C', { rough: 0.5, metal: 0.6 }),
    cans: std('#9C3D2C', { rough: 0.5, metal: 0.4 }),
    jar: std('#C9A65A', { rough: 0.4, metal: 0.05 }),
    blue: std('#3D5F86', { rough: 0.5, metal: 0.3 }),
    lampYellow: lit(lens('#FFF3C4', '#E9A53C')),
    lampBlue: lit(lens('#E2F1FF', '#5C9BE6')),
    tealGlow: basic('#6FE6D2'),
    roundGlow: basic('#E4F0FF'),
    warmBulb: lit(lens('#FFF6DC', '#F0BE72', 0)),
    tubeGlow: basic('#F2F8EC'),
    pilot: basic('#5E9CFF'),
  };
  return made;
}

// A heap for each of `names`.
const heaps = (names) => Object.fromEntries(names.map((name) => [name, bin()]));

// What a group holds now, in triangles.
function triangles(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

///////////////
// The pathway
///////////////

function tubeSkin(into) {
  const cuts = [P.fore, ...COLLAR.z, P.aft].sort((a, b) => b - a);
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const [z0, z1] = [cuts[i], cuts[i + 1]];
    for (let k = 0; k < FACETS; k += 1) {
      const [a0, a1] = [facet(k), facet(k + 1)];
      if (a0 >= BRANCH_ANGLE - 1e-6 && inCollar((z0 + z1) / 2)) continue;
      const n = (a) => [-Math.cos(a), -Math.sin(a), 0];
      const [u0, u1] = [a0 * P.r, a1 * P.r];
      quad(into, [onTube(a0, P.r, z0), onTube(a1, P.r, z0), onTube(a1, P.r, z1), onTube(a0, P.r, z1)],
        n((a0 + a1) / 2), [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], [n(a0), n(a1), n(a1), n(a0)]);
    }
  }
}

// An annular return swept round as one curve, the corners of its section eased: `faces` are those that
// show, the front with its outer side.
function collarBand(into, center, [u, v, w], r, thick, deep, sides, faces = ['front', 'back', 'inside'], flatSill = false, shape = (p) => p) {
  const at = (a, rad, depth) => shape(center.map((c, i) => c + rad * (u[i] * Math.cos(a) + v[i] * Math.sin(a)) + w[i] * depth));
  const inner = r - thick;
  const half = deep / 2;
  const e = Math.min(0.022, thick * 0.3, half * 0.55);
  // The section, a run at a time: from and to as [radius, depth], and the way it faces at each.
  const section = [];
  for (const [part, s] of [['front', 1], ['back', -1]]) if (faces.includes(part)) {
    section.push([[r, -s * half], [r, s * (half - e)], [1, 0], [1, 0]], [[r, s * (half - e)], [r - e, s * half], [1, 0], [0, s]],
      [[r - e, s * half], [inner + e, s * half], [0, s], [0, s]]);
    if (faces.includes('inside')) section.push([[inner + e, s * half], [inner, s * (half - e)], [0, s], [-1, 0]]);
  }
  const lip = (part) => (faces.includes(part) ? half - e : half);
  if (faces.includes('inside')) section.push([[inner, lip('front')], [inner, -lip('back')], [-1, 0], [-1, 0]]);
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(TAU * i) / sides, (TAU * (i + 1)) / sides];
    if (flatSill && Math.max(at(a, inner, 0)[1], at(b, inner, 0)[1]) < KF + 0.19) continue;
    const normal = (turn, [out, along]) => u.map((n, j) => out * (n * Math.cos(turn) + v[j] * Math.sin(turn)) + along * w[j]);
    for (const [from, to, n0, n1] of section) {
      const normals = [normal(a, n0), normal(a, n1), normal(b, n1), normal(b, n0)];
      quad(into, [at(a, ...from), at(a, ...to), at(b, ...to), at(b, ...from)],
        [0, 1, 2].map((d) => normals.reduce((sum, n) => sum + n[d], 0)), undefined, normals);
    }
  }
}

// A round doorway through a wall (kit.js) with its opening and its frame turned finer.
function roundPort(into, frame, spec) {
  const { across = 'z', at, mid, y, r, deep } = spec;
  roundDoorway(into, bin(), { ...spec, sides: 72 });
  const axes = across === 'z' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
  collarBand(frame, across === 'z' ? [mid, y, at] : [at, y, mid], axes, r + 0.16, 0.16, deep, 72);
}

function pathwayEnds(b) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const [z, normal] of [[P.fore - 0.015, -1], [P.aft + 0.015, 1]]) {
    const outline = circle(P.r + 0.03, 72, P.x, P.axis);
    const hole = circle(RD.r, 72, P.x, RD.y);
    sheet(b.hatchGrey, outline, [hole], (x, y) => [x, y, z], [0, 0, normal]);
    const face = normal > 0 ? 'front' : 'back';
    collarBand(b.roundFrame, [P.x, RD.y, z + normal * 0.065], axes, RD.r + 0.09, 0.12, 0.1, 72, [face, 'inside']);
    collarBand(b.steel, [P.x, RD.y, z + normal * 0.12], axes, RD.r + 0.015, 0.027, 0.014, 72, [face]);
  }
}

function pathwayFloor(b) {
  const out = P.walk + 0.015;
  for (const s of [-1, 1]) {
    plate(b.plate, box4(P.x + s * 0.012, P.x + s * (out - 0.16), P.aft, P.fore), KF, 1);
    const edges = s < 0 ? [[P.aft, COLLAR.z[0]], [COLLAR.z[1], P.fore]] : [[P.aft, P.fore]];
    for (const [z0, z1] of edges) {
      plate(b.channel, box4(P.x + s * (out - 0.16), P.x + s * out, z0, z1), KF - 0.023, 1);
      cube(b.steel, 0.026, 0.025, z1 - z0, P.x + s * (out - 0.15), KF - 0.013, (z0 + z1) / 2, ['-v']);
    }
  }
  cube(b.steel, 0.036, 0.022, P.fore - P.aft, P.x, KF - 0.012, (P.fore + P.aft) / 2, ['-v']);
  for (const z of [P.fore + 0.12, P.aft]) {
    cube(b.sill, 1.54, 0.025, 0.64, P.x, KF - 0.003, z, ['-v']);
  }
}

function galleyCollar(b) {
  const [z0, z1] = COLLAR.z;
  const { x, y, r } = COLLAR;
  const entry = K.x[0];
  const high = BRANCH_TOP[1];
  const skin = (y) => P.x - Math.sqrt(Math.max(0, P.r ** 2 - (y - P.axis) ** 2));
  const recess = (y) => Math.min(0, skin(y) - x) * 0.7;
  const follow = ([px, y, z]) => [px + recess(y), y, z];
  // The crown of the branch follows the last surviving facet of the barrel.
  quad(b.tubeSkin, [[BRANCH_TOP[0], high, z0], follow([x, high, z0]), follow([x, high, z1]), [BRANCH_TOP[0], high, z1]], [0, -1, 0]);
  for (const [z, facing] of [[z0, 1], [z1, -1]]) {
    const edge = [];
    for (let i = 0; i <= FACETS; i += 1) if (facet(i) >= BRANCH_ANGLE - 1e-6) {
      edge.push(onTube(facet(i), P.r, z).slice(0, 2));
    }
    const returnEdge = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = mix(KF, high, t);
      return [x + recess(y), y];
    });
    sheet(b.tubeSkin, [...edge, ...returnEdge], [], (u, v) => [u, v, z], [0, 0, facing]);
  }
  rod(b.roundFrame, follow([x + 0.014, high - 0.018, z0]), follow([x + 0.014, high - 0.018, z1]), 0.017, 8);
  const inner = circle(r, 72).map(([u, v]) => [u + KD.z, Math.max(KF - 0.025, v + y)]);
  const outer = [[z0, KF - 0.04], [z1, KF - 0.04], [z1, high], [z0, high]];
  sheet(b.tubeSkin, outer, [inner], (u, v) => follow([x, v, u]), [1, 0, 0]);
  for (let i = 0; i < inner.length; i += 1) {
    const [u0, v0] = inner[i];
    const [u1, v1] = inner[(i + 1) % inner.length];
    if (v0 < KF && v1 < KF) continue;
    quad(b.tubeSkin, [follow([x, v0, u0]), [entry, v0, u0], [entry, v1, u1], follow([x, v1, u1])], [0, y - (v0 + v1) / 2, KD.z - (u0 + u1) / 2],
      [[r * (i / 11.46), 0], [r * (i / 11.46), 0.8], [r * ((i + 1) / 11.46), 0.8], [r * ((i + 1) / 11.46), 0]],
      [[v0, u0], [v0, u0], [v1, u1], [v1, u1]].map(([v, u]) => [0, (y - v) / r, (KD.z - u) / r]));
  }
  const axes = [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
  collarBand(b.roundFrame, [x + 0.012, y, KD.z], axes, r + 0.09, 0.105, 0.085, 72, ['front', 'inside'], true, follow);
  collarBand(b.steel, [x + 0.060, y, KD.z], axes, r + 0.01, 0.023, 0.012, 72, ['front'], true, follow);
  plate(b.plate, box4(P.x - (P.walk - 0.16), entry, KD.z - 1.11, KD.z + 1.11), KF, 1);
  cube(b.sill, 0.16, 0.02, 1.62, x + 0.07, KF - 0.004, KD.z, ['-v']);
  for (const side of [-1, 1]) {
    const z = KD.z + side * (r + 0.14);
    cube(b.steel, 0.11, 0.21, 0.14, ...follow([x + 0.02, y + 0.08, z]), ['-u']);
    rod(b.dark, follow([x + 0.09, y + 0.02, z]), follow([x + 0.09, y + 0.15, z]), 0.028, 8);
  }
}

function tubeFittings(b) {
  const z0 = P.aft + 0.26;
  const z1 = P.fore - 0.25;
  for (const side of [-1, 1]) {
    const a = side > 0 ? 0.08 : PI - 0.08;
    const low = side > 0 ? -0.42 : PI + 0.42;
    const pipeEnd = COLLAR.z[1] + 1.25;
    const runs = side > 0 ? [[z0, pipeEnd]] : [[z0, COLLAR.z[0] - 0.04], [COLLAR.z[1] + 0.04, pipeEnd]];
    for (const [a0, a1] of runs) {
      cappedRod(b.pipe, onTube(a, 1.51, a0), onTube(a, 1.51, a1), 0.034, 8);
      cappedRod(b.pipe, onTube(low, 1.49, a0), onTube(low, 1.49, a1), 0.046, 8);
    }
    for (const z of HOOPS) {
      if (z > pipeEnd || (side < 0 && inCollar(z, 0.11))) continue;
      const axis = [[0, 0, 1], [-side * Math.sin(a), side * Math.cos(a), 0], [side * Math.cos(a), side * Math.sin(a), 0]];
      for (const bend of [-1, 1]) {
        const end = onTube(a + side * bend * 0.17, P.r - 0.018, z + bend * 0.08);
        const start = onTube(a, 1.49, z);
        const heading = end.map((n, i) => n - start[i]);
        const length = Math.hypot(...heading);
        const u = heading.map((n) => n / length);
        const v = [u[1], -u[0], 0];
        const m = Math.hypot(...v);
        const w = v.map((n) => n / m);
        block(b.steel, mixed(start, end, 0.5), [u, w, [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]],
          [length / 2, 0.018, 0.028]);
      }
      block(b.clamp, onTube(low, 1.51, z), axis, [0.043, 0.031, 0.072]);
    }
  }
  for (const a of [1.24, 1.93]) {
    for (const z of [P.fore - 1.15, P.fore - 3.35, P.aft + 1.25]) {
      const points = Array.from({ length: 7 }, (_, i) => onTube(a + 0.065 * Math.sin(i * PI / 6), 1.64 - 0.22 * Math.sin(i * PI / 6), z + (i - 3) * 0.19));
      pipe(b.rubber, points, 0.016, 5);
      cap(b.rubber, points[0], minus(points[0], points[1]), 0.016);
      cap(b.rubber, points[6], minus(points[6], points[5]), 0.016);
    }
  }

  // Curved inspection plate with a single raised switch and keeper screws.
  const a0 = 0.68;
  const a1 = 1.18;
  const z = P.fore - 3.15;
  const n = (a) => [-Math.cos(a), -Math.sin(a), 0];
  for (let i = 0; i < 8; i += 1) {
    const u = mix(a0, a1, i / 8);
    const v = mix(a0, a1, (i + 1) / 8);
    quad(b.roundFrame, [onTube(u, 1.659, z - 0.42), onTube(v, 1.659, z - 0.42), onTube(v, 1.659, z + 0.42), onTube(u, 1.659, z + 0.42)],
      n((u + v) / 2), undefined, [n(u), n(v), n(v), n(u)]);
  }
  for (const a of [a0 + 0.04, a1 - 0.04]) for (const side of [-1, 1]) {
    rod(b.steel, onTube(a, 1.66, z + side * 0.37), onTube(a, 1.646, z + side * 0.37), 0.014, 5);
  }
  const turn = a0 + 0.22;
  rod(b.dark, onTube(turn, 1.669, z - 0.24), onTube(turn, 1.61, z - 0.24), 0.079, 12);
  rod(b.steel, onTube(turn, 1.609, z - 0.24), onTube(turn, 1.575, z - 0.24), 0.04, 10);
}

function pathway(zone, M) {
  const b = heaps(['tubeSkin', 'plate', 'channel', 'dark', 'pipe', 'steel', 'clamp', 'rubber', 'roundFrame', 'hatchGrey', 'tubeLight', 'sill']);
  tubeSkin(b.tubeSkin);
  pathwayEnds(b);
  pathwayFloor(b);
  galleyCollar(b);
  tubeFittings(b);
  meshes(zone, b, M, 'pathway');

  // The sleeve turns in orbit. Its end collars, floor and galley junction are fixed.
  const spin = new THREE.Group();
  spin.position.set(P.x, P.axis, 0);
  spin.name = 'bebop-pathway-hoops';
  zone.add(spin);
  const h = heaps(['tube', 'tubeLight', 'dark']);
  for (const z of STANDING) {
    collarBand(h.tube, [0, 0, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.r + 0.013, 0.036, 0.027, 72, ['inside']);
  }
  for (const a of [0.55, PI - 0.55, PI + 0.55, TAU - 0.55]) {
    const point = (r, z) => [r * Math.cos(a), r * Math.sin(a), z];
    const intervals = [[P.fore - 0.23, COLLAR.z[1] + 0.15], [COLLAR.z[0] - 0.15, P.aft + 0.23]];
    for (const [near, far] of intervals) cappedRod(h.tube, point(P.r - 0.025, near), point(P.r - 0.025, far), 0.017, 4);
    for (let i = 0; i < STANDING.length; i += 2) {
      const z = STANDING[i] - 0.34 + (Math.cos(a) > 0 ? 0.13 : -0.13);
      const q = (turn, offset, r) => [r * Math.cos(a + turn), r * Math.sin(a + turn), z + offset];
      const n = [-Math.cos(a), -Math.sin(a), 0];
      quad(h.dark, [q(-0.095, -0.055, 1.659), q(0.095, -0.055, 1.659), q(0.095, 0.055, 1.659), q(-0.095, 0.055, 1.659)], n);
      quad(h.tubeLight, [q(-0.083, -0.018, 1.646), q(0.083, -0.018, 1.646), q(0.083, 0.018, 1.646), q(-0.083, 0.018, 1.646)], n);
    }
  }
  meshes(spin, h, { ...M, tubeLight: basic('#E9F4EF', { fog: false }) }, 'pathway-hoops');
  const light = lamp(zone, [P.x, 2.21, P.aft + 2.2], '#D0DCE1', { power: 6.9, reach: 14, decay: 1.05 });
  return { group: spin, speed: 0, light };
}

///////////////
// The kitchen
///////////////

// Galley fittings are laid out from the passage wall outward in local metres, then reflected into
// starboard. Reverse the triangle winding with the normals so the interior faces remain visible.
function mirrorGalley(bins) {
  for (const { position, normal, uv } of Object.values(bins)) {
    for (const data of [position, normal]) {
      for (let i = 0; i < data.length; i += 3) data[i] *= -1;
    }
    for (const [data, stride] of [[position, 3], [normal, 3], [uv, 2]]) {
      for (let i = stride; i < data.length; i += stride * 3) for (let j = 0; j < stride; j += 1) {
        [data[i + j], data[i + stride + j]] = [data[i + stride + j], data[i + j]];
      }
    }
  }
}

function galleyLocal({ at: [x, z], ...fitting }) {
  return { ...fitting, at: [-x, z] };
}

function galleyShell(b, x0, x1, zf, za) {
  plate(b.plate, box4(x0, x1, zf, za), KF, 1);
  const section = [[x0, KCEIL], [x0 + 0.55, KCEIL + 0.10], [x1 - 0.78, KCEIL + 0.1],
    [x1 - 0.51, KCEIL + 0.045], [x1 - 0.28, KCEIL - 0.10], [x1 - 0.11, KCEIL - 0.29],
    [x1, KCEIL - 0.53], [x1, KF]];
  for (let i = 0; i < section.length - 1; i += 1) {
    const [[x, y], [a, h]] = section.slice(i, i + 2);
    quad(b.kitchenTile, [[x, y, zf], [a, h, zf], [a, h, za], [x, y, za]], [h - y, x - a, 0]);
  }
  for (const [z, side] of [[zf, -1], [za, 1]]) {
    const end = [[x0, KF], ...section];
    sheet(b.kitchenTile, end, [], (x, y) => [x, y, z], [0, 0, side]);
  }
  for (const z of [zf - 0.29, zf - 1.45, za + 1.28, za + 0.24]) {
    for (let i = 0; i < section.length - 1; i += 1) {
      const [[x, y], [a, h]] = section.slice(i, i + 2);
      const inset = (v, up) => [v - Math.max(0, v - x1 + 0.6) * 0.075, up - 0.034, z];
      rod(b.roundFrame, inset(x, y), inset(a, h), 0.043, 6);
    }
  }
  roundPort(b.kitchenTile, b.roundFrame, {
    across: 'x', at: x0, from: za, to: zf, low: KF, high: KCEIL, facing: 1,
    mid: KD.z, y: COLLAR.y, r: COLLAR.r, deep: 0.12,
  });
}

function rangeHood(b, x, z, wide) {
  const low = 1.54;
  const high = 1.99;
  const front = z + 0.59;
  const left = x - wide / 2;
  const right = x + wide / 2;
  quad(b.steel, [[left, low, front], [right, low, front], [right, high, z + 0.27], [left, high, z + 0.27]], [0, 1, 1]);
  for (const [end, normal] of [[left, -1], [right, 1]]) {
    quad(b.steel, [[end, low, z + 0.03], [end, low, front], [end, high, z + 0.27], [end, high, z + 0.03]], [normal, 0, 0]);
  }
  cube(b.dark, wide, 0.026, 0.53, x, low - 0.013, z + 0.303, ['+v']);
  cube(b.steel, wide + 0.03, 0.058, 0.042, x, low - 0.012, front + 0.009, ['-w']);
  for (let i = 0; i < 14; i += 1) {
    cube(b.steel, 0.012, 0.008, 0.26, left + (i + 0.5) * wide / 14, low - 0.03, z + 0.21, ['+v']);
  }
  cube(b.tubeGlow, wide * 0.62, 0.012, 0.04, x, low - 0.03, front - 0.119, ['+v']);
  for (const dx of [-0.18, 0.18]) {
    rod(b.steel, [x + dx, high - 0.04, z + 0.17], [x + dx, KCEIL + 0.08, z + 0.17], 0.092, 12);
    for (const y of [high + 0.12, KCEIL - 0.07]) {
      rod(b.clamp, [x + dx, y - 0.022, z + 0.17], [x + dx, y + 0.022, z + 0.17], 0.101, 10);
    }
  }
}

function kitchen(zone, M) {
  const b = heaps(['plate', 'kitchenTile', 'roundFrame', 'pipe', 'clamp', 'range', 'grate',
    'chrome', 'dark', 'black', 'counter', 'steel', 'cabinet', 'cabTop', 'fridge', 'formica',
    'vinyl', 'plateWhite', 'pepperGreen', 'pepperRed', 'stem', 'brass', 'tubeGlow', 'pilot',
    'cans', 'jar', 'blue', 'wood', 'red', 'paper']);
  const [x0, x1] = K.x.map((x) => -x);
  const [zf, za] = K.z;
  galleyShell(b, x0, x1, zf, za);
  // A steel skirting round the foot of the walls, and cold pipes along the fore wall's head.
  cube(b.steel, x1 - x0, 0.1, 0.02, (x0 + x1) / 2, KF + 0.05, zf - 0.01, ['+w', '-v']);
  cube(b.steel, 0.02, 0.1, zf - za, x1 - 0.01, KF + 0.05, (zf + za) / 2, ['+u', '-v']);
  pipeRun(b.pipe, b.clamp, [[x0 + 0.05, KCEIL - 0.12, zf - 0.14], [x1 - 0.12, KCEIL - 0.12, zf - 0.14], [x1 - 0.12, KCEIL - 0.12, za + 0.14]], 0.05, { every: 1.2, reach: 0.07, toward: [0, 1, 0], sides: 8 });

  // The oven has a recessed window, four knobs, a cast grate and a two-stack extractor hood.
  const R = galleyLocal(LAYOUT.stove);
  const top = KF + 0.86;
  const front = R.at[1] + R.half[1];
  cube(b.range, R.half[0] * 2, 0.86, R.half[1] * 2, R.at[0], KF + 0.43, R.at[1], ['-v', '-w']);
  cube(b.steel, R.half[0] * 2 - 0.16, 0.48, 0.035, R.at[0], KF + 0.36, front + 0.011, ['-w']);
  cube(b.dark, R.half[0] * 2 - 0.38, 0.29, 0.012, R.at[0], KF + 0.35, front + 0.033, ['-w']);
  cube(b.pilot, 0.3, 0.03, 0.004, R.at[0], KF + 0.49, front + 0.012, ['-w']);
  rod(b.chrome, [R.at[0] - 0.45, KF + 0.62, front + 0.05], [R.at[0] + 0.45, KF + 0.62, front + 0.05], 0.012, 6);
  for (const dx of [-0.45, 0.45]) rod(b.chrome, [R.at[0] + dx, KF + 0.62, front], [R.at[0] + dx, KF + 0.62, front + 0.05], 0.008, 4);
  for (let i = 0; i < 4; i += 1) {
    const x = R.at[0] - 0.42 + i * 0.28;
    put(b.chrome, new THREE.CylinderGeometry(0.049, 0.049, 0.018, 10), [x, KF + 0.76, front + 0.014], [PI / 2, 0, 0]);
    put(b.dark, new THREE.CylinderGeometry(0.037, 0.041, 0.036, 10), [x, KF + 0.76, front + 0.027], [PI / 2, 0, 0]);
    cube(b.plateWhite, 0.007, 0.021, 0.004, x, KF + 0.777, front + 0.047, ['-w']);
  }
  for (let i = 0; i < 6; i += 1) rod(b.grate, [R.at[0] - R.half[0] + 0.05, top + 0.01, R.at[1] - R.half[1] + 0.07 + i * 0.1], [R.at[0] + R.half[0] - 0.05, top + 0.01, R.at[1] - R.half[1] + 0.07 + i * 0.1], 0.007, 4);
  for (const [x, r] of [[R.at[0], 0.12], [R.at[0] - 0.48, 0.075], [R.at[0] + 0.48, 0.075]]) {
    put(b.brass, new THREE.TorusGeometry(r, 0.02, 6, 16), [x, top + 0.025, R.at[1]], [PI / 2, 0, 0]);
    put(b.dark, new THREE.CylinderGeometry(r * 0.5, r * 0.7, 0.05, 10), [x, top, R.at[1]]);
  }
  rangeHood(b, R.at[0], za, R.half[0] * 2 - 0.02);
  cube(b.steel, 1.42, 0.67, 0.02, R.at[0], KF + 1.2, za + 0.011, ['-w']);
  // The wok on the big burner, its handle toward the room and peppers in it; a pot on a small one.
  const wokY = top + 0.07;
  put(b.steel, lathe([[0, 0], [0.08, 0.01], [0.17, 0.05], [0.23, 0.1], [0.225, 0.105], [0.165, 0.058], [0.078, 0.018], [0, 0.008]], 32), [R.at[0], wokY, R.at[1]]);
  rod(b.steel, [R.at[0], wokY + 0.1, R.at[1] + 0.22], [R.at[0], wokY + 0.12, R.at[1] + 0.3], 0.01, 5);
  rod(b.wood, [R.at[0], wokY + 0.12, R.at[1] + 0.3], [R.at[0], wokY + 0.16, R.at[1] + 0.48], 0.018, 6);
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.3;
    const r = 0.03 + 0.08 * hash(i + 171);
    put(i % 3 ? b.pepperGreen : b.pepperRed, new THREE.BoxGeometry(0.05, 0.008, 0.016), [R.at[0] + Math.cos(a) * r, wokY + 0.022 + 0.01 * hash(i + 173), R.at[1] + Math.sin(a) * r], [0, a, 0.2]);
  }
  put(b.chrome, lathe([[0, 0], [0.11, 0], [0.11, 0.16], [0.103, 0.16], [0.103, 0.006], [0, 0.006]], 32), [R.at[0] - 0.48, top + 0.05, R.at[1]]);
  put(b.dark, lathe([[0, 0.17], [0.115, 0.16], [0.11, 0.17], [0.02, 0.185], [0.02, 0.2], [0, 0.2]], 32), [R.at[0] - 0.48, top + 0.05, R.at[1]]);

  // The steel counter along the port wall: cupboard doors, the top with the sink let into it, a
  // gooseneck tap, a chopping board; cupboards on the wall over it and a shelf of tins and jars.
  const C = galleyLocal(LAYOUT.counter);
  const [cx0, cx1] = [C.at[0] - C.half[0], C.at[0] + C.half[0]];
  const [cz0, cz1] = [C.at[1] - C.half[1], C.at[1] + C.half[1]];
  const ctop = KF + 0.9;
  cube(b.counter, x1 - cx0, 0.85, cz1 - cz0, (cx0 + x1) / 2, KF + 0.425, C.at[1], ['-v', '+u', '+v']);
  const sink = { z: C.at[1] + 0.3, half: 0.3, x: [cx0 + 0.1, cx1 - 0.08] };
  const slab = (z0, z1, xa = cx0 - 0.02, xb = x1) => cube(b.steel, xb - xa, 0.05, Math.abs(z1 - z0), (xa + xb) / 2, ctop - 0.025, (z0 + z1) / 2, ['+u', '-v']);
  slab(cz1 + 0.02, sink.z + sink.half);
  slab(sink.z - sink.half, cz0 - 0.02);
  slab(sink.z + sink.half, sink.z - sink.half, cx0 - 0.02, sink.x[0]);
  slab(sink.z + sink.half, sink.z - sink.half, sink.x[1], x1);
  const deep = 0.18;
  cube(b.dark, sink.x[1] - sink.x[0], 0.01, sink.half * 2, (sink.x[0] + sink.x[1]) / 2, ctop - deep, sink.z, ['-v']);
  wall(b.steel, { across: 'z', at: sink.z + sink.half, from: sink.x[0], to: sink.x[1], low: ctop - deep, high: ctop, facing: -1 });
  wall(b.steel, { across: 'z', at: sink.z - sink.half, from: sink.x[0], to: sink.x[1], low: ctop - deep, high: ctop, facing: 1 });
  wall(b.steel, { across: 'x', at: sink.x[0], from: sink.z - sink.half, to: sink.z + sink.half, low: ctop - deep, high: ctop, facing: 1 });
  wall(b.steel, { across: 'x', at: sink.x[1], from: sink.z - sink.half, to: sink.z + sink.half, low: ctop - deep, high: ctop, facing: -1 });
  pipe(b.chrome, [[cx1 - 0.04, ctop, sink.z], [cx1 - 0.04, ctop + 0.3, sink.z], [cx1 - 0.12, ctop + 0.36, sink.z], [cx1 - 0.22, ctop + 0.3, sink.z], [cx1 - 0.22, ctop + 0.24, sink.z]], 0.013, 6);
  for (const dz of [-0.1, 0.1]) put(b.red, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), [cx1 - 0.05, ctop + 0.03, sink.z + dz]);
  const doors = 5;
  const door = (cz1 - cz0 - 0.1) / doors;
  for (let i = 0; i < doors; i += 1) {
    const z = cz1 - 0.05 - door * (i + 0.5);
    put(b.roundFrame, roundedBox(0.036, 0.66, door - 0.05, 0.007), [cx0, KF + 0.45, z]);
    cappedRod(b.chrome, [cx0 - 0.036, KF + 0.68, z - 0.1], [cx0 - 0.036, KF + 0.68, z + 0.1], 0.008, 8);
    if (i === 1 || i === 4) for (let k = 0; k < 5; k += 1) {
      cube(b.dark, 0.005, 0.014, 0.24, cx0 - 0.0195, KF + 0.23 + k * 0.032, z, ['+u']);
    }
  }
  cube(b.wood, 0.34, 0.025, 0.46, C.at[0] - 0.05, ctop + 0.012, cz0 + 0.45, ['-v']);
  cube(b.steel, 0.03, 0.006, 0.26, C.at[0] - 0.12, ctop + 0.028, cz0 + 0.5, ['-v']);
  cube(b.black, 0.03, 0.014, 0.1, C.at[0] - 0.12, ctop + 0.03, cz0 + 0.68, ['-v']);
  for (let i = 0; i < 3; i += 1) ovoid(i ? b.pepperGreen : b.pepperRed, [C.at[0] + 0.05 - 0.04 * i, ctop + 0.04, cz0 + 0.35 + 0.07 * i], [0.03, 0.012, 0.03], [0, 0, 0], [8, 3]);
  // The wall cupboards and the shelf under them.
  const [ux0, uy0, uy1] = [x1 - 0.34, KF + 1.63, KF + 2.27];
  cube(b.cabinet, x1 - ux0, uy1 - uy0, cz1 - cz0 - 0.4, (ux0 + x1) / 2, (uy0 + uy1) / 2, C.at[1] - 0.2, ['+u']);
  cube(b.dark, 0.006, uy1 - uy0 - 0.08, cz1 - cz0 - 0.46, ux0 - 0.003, (uy0 + uy1) / 2, C.at[1] - 0.2, ['+u']);
  cube(b.dark, 0.07, 0.035, 0.98, ux0 + 0.062, uy0 - 0.018, sink.z, ['+v']);
  cube(b.tubeGlow, 0.045, 0.014, 0.87, ux0 + 0.062, uy0 - 0.042, sink.z, ['+v']);
  for (let i = 0; i < 4; i += 1) {
    const z = cz1 - 0.4 - ((cz1 - cz0 - 0.4) * (i + 0.5)) / 4;
    put(b.cabinet, roundedBox(0.036, uy1 - uy0 - 0.05, (cz1 - cz0 - 0.4) / 4 - 0.022, 0.008), [ux0, (uy0 + uy1) / 2, z]);
    cappedRod(b.chrome, [ux0 - 0.034, uy0 + 0.08, z - 0.05], [ux0 - 0.034, uy0 + 0.08, z + 0.05], 0.007, 8);
  }
  const shelfY = KF + 1.3;
  cube(b.steel, 0.24, 0.025, cz1 - cz0 - 0.6, x1 - 0.12, shelfY, C.at[1] - 0.2, ['+u']);
  for (let i = 0; i < 9; i += 1) {
    const z = cz1 - 0.5 - i * 0.28;
    const tall = 0.1 + 0.07 * hash(i + 191);
    const kind = i % 3;
    put(kind === 0 ? b.cans : kind === 1 ? b.jar : b.blue, new THREE.CylinderGeometry(0.04, 0.04, tall, 20), [x1 - 0.13, shelfY + 0.012 + tall / 2, z]);
    put(b.chrome, new THREE.CylinderGeometry(0.042, 0.042, 0.015, 20), [x1 - 0.13, shelfY + 0.013 + tall, z]);
  }
  cube(b.steel, 0.27, 0.035, 2.63, x1 - 0.16, KF + 1.61, C.at[1] - 0.2, ['+v']);
  cube(b.tubeGlow, 0.069, 0.01, 1.6, x1 - 0.26, KF + 1.587, C.at[1] - 0.1, ['+v']);
  rod(b.chrome, [cx0 - 0.045, ctop - 0.17, sink.z - 0.24], [cx0 - 0.045, ctop - 0.17, sink.z + 0.22], 0.013, 8);
  put(b.paper, cushion(0.025, 0.34, 0.29, 0.012), [cx0 - 0.063, ctop - 0.33, sink.z], [0, 0, 0.035]);
  for (const z of [sink.z - 0.12, sink.z + 0.12]) {
    cube(b.cabTop, 0.002, 0.28, 0.015, cx0 - 0.078, ctop - 0.335, z, ['+u']);
  }
  const rackZ = Math.min(cz1 - 0.27, sink.z + 0.57);
  cube(b.steel, 0.36, 0.025, 0.29, C.at[0] - 0.045, ctop + 0.014, rackZ, ['-v']);
  for (let i = 0; i < 6; i += 1) {
    const at = rackZ - 0.116 + i * 0.046;
    pipe(b.chrome, [[cx0 + 0.087, ctop + 0.028, at], [cx0 + 0.087, ctop + 0.16, at],
      [cx1 - 0.09, ctop + 0.16, at], [cx1 - 0.09, ctop + 0.028, at]], 0.005, 5);
  }
  for (const z of [rackZ - 0.119, rackZ + 0.119]) {
    rod(b.chrome, [cx0 + 0.085, ctop + 0.078, z], [cx1 - 0.085, ctop + 0.078, z], 0.008, 5);
  }
  for (let i = 0; i < 3; i += 1) {
    put(b.plateWhite, new THREE.CylinderGeometry(0.093 - i * 0.005, 0.093 - i * 0.005, 0.012, 28),
      [C.at[0] - 0.046, ctop + 0.121, rackZ - 0.076 + i * 0.07], [PI / 2 - 0.22, 0, 0]);
  }

  // The white fridge in the starboard aft corner: rounded, its two doors and their handles, a few
  // magnets and a note.
  const FR = galleyLocal(LAYOUT.fridge);
  const fh = 1.75;
  put(b.fridge, cushion(FR.half[0] * 2, fh, FR.half[1] * 2, 0.06), [FR.at[0], KF + fh / 2, FR.at[1]]);
  const ff = FR.at[1] + FR.half[1];
  cube(b.dark, FR.half[0] * 2 - 0.1, 0.012, 0.01, FR.at[0], KF + 1.2, ff + 0.002, ['-w']);
  for (const [y0, y1] of [[KF + 1.3, KF + 1.6], [KF + 0.4, KF + 1.05]]) {
    rod(b.chrome, [FR.at[0] + 0.3, y0, ff + 0.05], [FR.at[0] + 0.3, y1, ff + 0.05], 0.013, 6);
    for (const y of [y0, y1]) rod(b.chrome, [FR.at[0] + 0.3, y, ff], [FR.at[0] + 0.3, y, ff + 0.05], 0.008, 4);
  }
  for (let i = 0; i < 4; i += 1) cube(i % 2 ? b.red : b.blue, 0.05, 0.05, 0.012, FR.at[0] - 0.2 + 0.11 * i, KF + 1.45 + 0.08 * hash(i + 201), ff + 0.006, ['-w']);
  cube(b.paper, 0.14, 0.18, 0.004, FR.at[0] - 0.12, KF + 1.36, ff + 0.004, ['-w']);
  cube(b.black, FR.half[0] * 2 - 0.08, 0.06, 0.02, FR.at[0], KF + 0.05, ff + 0.01, ['-v', '-w']);

  // The small table, a diner chair of chrome and red vinyl each side of it, and the plate of bell
  // peppers, green and red, lobed, each with its stem.
  const KT = galleyLocal(LAYOUT.kitchenTable);
  const tY = KF + 0.74;
  put(b.formica, roundedBox(KT.half[0] * 2, 0.034, KT.half[1] * 2, 0.012, 2), [KT.at[0], tY - 0.017, KT.at[1]]);
  cube(b.chrome, KT.half[0] * 2 + 0.01, 0.025, KT.half[1] * 2 + 0.01, KT.at[0], tY - 0.045, KT.at[1], ['+v', '-v']);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(b.chrome, [KT.at[0] + sx * (KT.half[0] - 0.06), KF, KT.at[1] + sz * (KT.half[1] - 0.06)], [KT.at[0] + sx * (KT.half[0] - 0.06), tY - 0.05, KT.at[1] + sz * (KT.half[1] - 0.06)], 0.016, 6);
  const one = [1, 1, 1];
  for (const s of [-1, 1]) {
    const diner = frameAt([KT.at[0] + s * (KT.half[0] + 0.24), KF, KT.at[1] + s * 0.06], s * -PI / 2 + 0.1 * s);
    put(b.vinyl, cushion(0.42, 0.07, 0.42, 0.03, [0, 0.012, 0]), [0, 0.46, 0], [0, 0, 0], one, diner);
    put(b.vinyl, cushion(0.4, 0.26, 0.06, 0.028, [0, 0, 0.01]), [0, 0.8, -0.19], [-0.1, 0, 0], one, diner);
    for (const sx of [-1, 1]) {
      put(b.chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.92, 12), [sx * 0.18, 0.46, -0.19], [-0.06, 0, 0], one, diner);
      put(b.chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.43, 12), [sx * 0.18, 0.215, 0.17], [0, 0, 0], one, diner);
    }
  }
  const dish = [KT.at[0] + 0.05, tY, KT.at[1] + 0.05];
  put(b.plateWhite, lathe([[0, 0], [0.09, 0], [0.15, 0.018], [0.145, 0.022], [0.088, 0.008], [0, 0.008]], 32), dish);
  const peppers = [[0, 0, 0, 1], [0.07, 0.02, 0.04, 0], [-0.06, 0.03, 0.05, 1], [0.03, -0.07, 0.03, 0], [-0.05, -0.05, 0.1, 1], [0.01, 0.0, 0.0, 0]];
  peppers.forEach(([dx, dz, tilt, green], i) => {
    const g = new THREE.SphereGeometry(1, 10, 7);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k += 1) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      const lobe = 1 + 0.13 * Math.cos(4 * Math.atan2(z, x)) * (1 - Math.abs(y) * 0.6);
      const taper = y < 0 ? 1 + y * 0.25 : 1;
      p.setXYZ(k, x * lobe * taper, y, z * lobe * taper);
    }
    g.computeVertexNormals();
    const at = [dish[0] + dx, dish[1] + (i === 5 ? 0.11 : 0.058), dish[2] + dz];
    put(green ? b.pepperGreen : b.pepperRed, g, at, [tilt, i, tilt * 0.5], [0.045, 0.05, 0.045]);
    put(b.stem, new THREE.CylinderGeometry(0.006, 0.01, 0.03, 5), [at[0], at[1] + 0.06, at[2]], [tilt * 0.5, 0, 0.3]);
  });

  // The rail of ladles and spatulas on the aft wall, port of the hood.
  const railZ = za + 0.07;
  const [rx0, rx1] = [R.at[0] + R.half[0] + 0.25, cx0 - 0.1];
  const railY = KF + 1.55;
  rod(b.chrome, [rx0, railY, railZ], [rx1, railY, railZ], 0.012, 6);
  for (const x of [rx0 + 0.03, rx1 - 0.03]) rod(b.chrome, [x, railY, railZ], [x, railY, za], 0.01, 4);
  for (let i = 0; i < 4; i += 1) {
    const x = rx0 + 0.1 + i * ((rx1 - rx0 - 0.2) / 3);
    const long = 0.26 + 0.06 * hash(i + 221);
    rod(i % 2 ? b.black : b.wood, [x, railY - 0.01, railZ], [x, railY - long, railZ], 0.009, 5);
    const end = railY - long;
    if (i % 2) put(b.steel, lathe([[0, 0], [0.04, 0.01], [0.055, 0.04], [0.05, 0.042], [0.036, 0.014], [0, 0.006]], 32), [x, end - 0.04, railZ + 0.03], [PI / 2 - 0.3, 0, 0]);
    else put(b.steel, new THREE.BoxGeometry(0.075, 0.1, 0.004), [x, end - 0.05, railZ], [0, 0.1 * i, 0]);
  }

  // The fluorescent tube in its housing.
  const [lampX, , lz] = TUBE_LAMP;
  const lx = -lampX;
  cube(b.steel, 1.3, 0.05, 0.16, lx, KCEIL - 0.025, lz, ['+v']);
  put(b.tubeGlow, new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), [lx, KCEIL - 0.075, lz], [0, 0, PI / 2]);
  for (const dx of [-0.62, 0.62]) cube(b.dark, 0.03, 0.05, 0.06, lx + dx, KCEIL - 0.07, lz);
  mirrorGalley(b);
  const { kitchenTile: tiled } = meshes(zone, b, M, 'kitchen');
  smoothed(tiled.geometry, 0.62);  // the vault's bends are one curve; its plates were mapped facet by facet

  // The stove's flame: a flaring ring of blowtorch blue with a pale core, out until lit; steam off
  // the wok; the knob it is worked by.
  const flame = new THREE.Group();
  flame.position.set(-R.at[0], top + 0.03, R.at[1]);
  flame.name = 'bebop-stove-flame';
  zone.add(flame);
  const blue = basic('#2F6BFF', { additive: true, opacity: 0.8, fog: false, side: THREE.DoubleSide });
  const core = basic('#BFE6FF', { additive: true, opacity: 0.9, fog: false, side: THREE.DoubleSide });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 0.09, 16, 1, true), blue);
  outer.position.y = 0.045;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.05, 12, 1, true), core);
  inner.position.y = 0.025;
  const jets = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 12, 1, true), blue);
  jets.rotation.x = PI;
  jets.position.y = 0.03;
  flame.add(outer, inner, jets);
  flame.scale.setScalar(0.001);
  flame.visible = false;
  const steam = Array.from({ length: 5 }, (_, i) => glow(zone, '#E6EEF0', 0.25 + 0.05 * i, -R.at[0] + 0.05 * Math.sin(i * 2), wokY + 0.15, R.at[1] + 0.04 * Math.cos(i * 3), 0));
  const halo = glow(zone, '#5C9CFF', 0.7, -R.at[0], top + 0.08, R.at[1], 0);
  hitBox(zone, 'bebop-stove', R.half[0] * 2, 0.4, 0.3, -R.at[0], KF + 0.75, front);
  return { flame, steam, halo, wokY, level: 0 };
}

///////////////
// The living room
///////////////

// The room's shell: the platform's grey plate and the main floor's tiles, the ceiling and its
// beams, the brown panelled walls with the round door in the fore one, pilasters, and the platform's
// face with its panel doors.
function shell(b) {
  plate(b.plate, box4(V.x[0], V.x[1], V.fore, LIP), PLATFORM, 1);
  plate(b.tiles, box4(V.x[0], V.x[1], LIP, V.aft), F, 1);
  plate(b.ceiling, box4(V.x[0], V.x[1], V.fore, V.aft), CEIL, -1);
  for (const z of [V.fore - 1.2, V.fore - 3.7, V.aft + 1.0]) {
    cube(b.beam, V.x[1] - V.x[0], 0.11, 0.16, 0, CEIL - 0.055, z, ['+v']);
  }
  roundPort(b.panels, b.roundFrame, {
    across: 'z', at: V.fore - 0.055, from: V.x[0], to: V.x[1], low: PLATFORM,
    high: CEIL, facing: -1, mid: P.x, y: RD.y, r: RD.r, deep: 0.05,
  });
  const aftWall = [[V.x[0], F], [V.x[1], F], [V.x[1], CEIL], [V.x[0], CEIL]];
  sheet(b.panels, aftWall, [hatchProfile(0.006)], (x, y) => [x, y, V.aft], [0, 0, 1]);
  wall(b.panels, { across: 'x', at: V.x[0], from: V.aft, to: V.fore, low: F, high: CEIL, facing: 1 });
  wall(b.panels, { across: 'x', at: V.x[1], from: V.aft, to: V.fore, low: F, high: CEIL, facing: -1 });
  // The pressed panels over them, clear of the round door and of the hatch.
  panelling(b.panelFace, [V.x[0], V.x[1]], [PLATFORM, CEIL - 0.1], (a, y, h) => [a, y, V.fore - 0.055 - h], { at: [P.x, RD.y], reach: () => RD.r + 0.2 });
  const [hx, hy] = HATCH;
  const frame = hatchProfile(0.16);
  const reach = (turn) => Math.max(0, ...frame.map(([x, y], i) => {
    const [c, d] = frame[(i + 1) % frame.length];
    const [px, py, ex, ey] = [x - hx, y - hy, c - x, d - y];
    const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
    const across = ux * ey - uy * ex;
    if (Math.abs(across) < 1e-9) return 0;
    const far = (px * ey - py * ex) / across;
    const along = (px * uy - py * ux) / across;
    return along >= -1e-6 && along <= 1 + 1e-6 ? far : 0;
  }));
  panelling(b.panelFace, [V.x[0], V.x[1]], [F, CEIL - 0.1], (a, y, h) => [a, y, V.aft + h], { at: [hx, hy], reach });
  for (const [x, s] of [[V.x[0], 1], [V.x[1], -1]]) {
    panelling(b.panelFace, [V.aft, V.fore], [F, CEIL - 0.1], (a, y, h) => [x + s * h, y, a], null, (a0, a1, b0, b1) => b1 <= PLATFORM && a0 >= LIP);
  }
  // Pilasters up the side walls and a band along their heads.
  for (const [x, s] of [[V.x[0], 1], [V.x[1], -1]]) {
    for (const z of [-30.9, -33.0, -35.2, -37.4]) cube(b.trim, 0.06, CEIL - F, 0.11, x + s * 0.03, (CEIL + F) / 2, z, [s > 0 ? '-u' : '+u']);
    cube(b.trim, 0.05, 0.16, V.fore - V.aft, x + s * 0.025, CEIL - 0.08, (V.fore + V.aft) / 2, [s > 0 ? '-u' : '+u', '+v']);
  }
  for (const x of [V.x[0] + 0.44, -1.3, V.x[1] - 0.22]) {
    cube(b.trim, 0.11, CEIL - F, 0.06, x, (CEIL + F) / 2, V.aft + 0.03, ['-w']);
  }
  cube(b.trim, V.x[1] - V.x[0], 0.16, 0.05, (V.x[0] + V.x[1]) / 2, CEIL - 0.08, V.aft + 0.025, ['-w', '+v']);
  // The platform's face, grey, its panel doors, and a kick plate at its foot.
  wall(b.cabinet, { across: 'z', at: LIP, from: V.x[0], to: V.x[1], low: F, high: PLATFORM, facing: -1 });
  for (let x = V.x[0] + 0.6; x < V.x[1] - 0.3; x += 0.9) {
    if (x > LS.x[0] - 0.1 && x < LS.x[1] + 0.1) continue;
    cube(b.dark, 0.05, 0.7, 0.006, x, F + 0.49, LIP - 0.003, ['+w']);
    const wide = Math.min(0.9, V.x[1] - 0.04 - x) - 0.03;
    if (wide > 0.3 && !(x + 0.9 > LS.x[0] - 0.1 && x < LS.x[1] + 0.1)) put(b.cabinet, roundedBox(wide, 0.7, 0.036, 0.009), [x + 0.015 + wide / 2, F + 0.49, LIP]);
    put(b.black, new THREE.CylinderGeometry(0.018, 0.018, 0.012, 16), [x + 0.12, F + 0.75, LIP - 0.022], [PI / 2, 0, 0]);
  }
  cube(b.dark, V.x[1] - V.x[0], 0.12, 0.01, (V.x[0] + V.x[1]) / 2, F + 0.06, LIP - 0.005, ['+w', '-v']);
  cube(b.dark, V.x[1] - V.x[0], 0.012, 0.012, (V.x[0] + V.x[1]) / 2, PLATFORM - 0.03, LIP - 0.006, ['+w']);

  // Pressed steel panels break up the adjoining brown bulkhead behind the landing.
  for (const [x0, x1, y0, y1, z0, z1] of [
    [2.95, 3.13, 1.24, 3.33, V.aft, V.aft + 0.105],
    [-3.11, -2.56, 0.53, 2.74, V.aft, V.aft + 0.12],
  ]) {
    const cut = 0.15;
    const outline = [[x0, y0 + cut], [x0 + cut, y0], [x1, y0], [x1, y1 - cut], [x1 - cut, y1], [x0, y1]];
    sheet(b.steelWall, outline, [], (x, y) => [x, y, z1], [0, 0, 1]);
    for (let i = 0; i < outline.length; i += 1) {
      const [x, y] = outline[i];
      const [a, h] = outline[(i + 1) % outline.length];
      rod(b.trim, [x, y, z1 + 0.003], [a, h, z1 + 0.003], 0.016, 4);
      ovoid(b.trim, [x, y, z1 + 0.003], [0.016, 0.016, 0.016], [0, 0, 0], [8, 5]);
    }
    for (const y of [y0 + 0.24, y1 - 0.21]) {
      rod(b.dark, [(x0 + x1) / 2, y, z1], [(x0 + x1) / 2, y, z1 + 0.01], 0.012, 6);
      rod(b.trim, [x0 + 0.03, y, z0 + 0.01], [x0 + 0.03, y, z1], 0.014, 4);
    }
  }
}

// Two visible treads and the platform edge make the three rises into the pit.
function steps(b) {
  const [sx0, sx1] = LS.x;
  const low = LS.top - (LS.risers - 1) * LS.run;
  for (let k = 1; k < LS.risers; k += 1) {
    const riser = low + (k - 1) * LS.run;
    const y = livingStairY(riser + LS.run / 2);
    const end = k < LS.risers - 1 ? riser + LS.run - NOSE : LIP;
    cube(b.step, sx1 - sx0, y - F, end - (riser - NOSE), (sx0 + sx1) / 2, (F + y) / 2, (riser - NOSE + end) / 2, ['-v', '+w']);
    cube(b.dark, sx1 - sx0 - 0.02, 0.035, 0.008, (sx0 + sx1) / 2, y - 0.02, riser - NOSE - 0.004, ['+w']);
  }
}

// The gold-brass tube rail along the platform's edge either side of the steps: a top rail and a
// middle one on posts that kink out over the edge (frame 30).
function brassRail(b) {
  const z = V.edge + 0.12;
  for (const [a, c] of [[V.x[0] + 0.06, LS.x[0] - 0.05], [LS.x[1] + 0.05, V.x[1] - 0.06]]) {
    const mid = (a + c) / 2;
    put(b.brassEdge, cushion(c - a, 0.048, 0.10, 0.023), [mid, PLATFORM + 1.0, z - 0.062]);
    cube(b.brass, c - a - 0.025, 0.025, 0.065, mid, PLATFORM + 0.971, z - 0.06, ['+v']);
    rod(b.brassEdge, [a, PLATFORM + 0.51, z - 0.062], [c, PLATFORM + 0.51, z - 0.062], 0.012, 6);
    const n = Math.max(1, Math.round((c - a) / 1.0));
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((c - a) * i) / n;
      kinkedPost(b.brass, x, PLATFORM, z, 0.96, 0.085);
      cube(b.step, 0.129, 0.019, 0.117, x, PLATFORM + 0.01, z, ['-v']);
    }
  }
}

// A flat tube of a post with rounded sides, swept up through its two soft bends.
function kinkedPost(into, x, low, z, high, wide) {
  const [half, deep, r] = [wide / 2, 0.024, 0.017];
  const section = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], i) => [0, 1, 2].map((k) => {
    const turn = (i + k / 2) * (PI / 2);
    return [sx * (half - r) + Math.cos(turn) * r, sz * (deep - r) + Math.sin(turn) * r, Math.cos(turn), Math.sin(turn)];
  }));
  const bend = (f) => ease((f - 0.4) / 0.18) * -0.06;
  const rows = [0, 0.4, 0.43, 0.46, 0.49, 0.52, 0.55, 0.58, 1];
  const slope = (f) => (bend(f + 0.01) - bend(f - 0.01)) / (0.02 * high);
  for (let i = 1; i < rows.length; i += 1) for (let k = 0; k < section.length; k += 1) {
    const ends = [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i, k]].map(([row, n]) => [rows[row], section[n % section.length]]);
    const normals = ends.map(([f, [, , nx, nz]]) => {
      const l = Math.hypot(1, nz * slope(f));
      return [nx / l, (-nz * slope(f)) / l, nz / l];
    });
    quad(into, ends.map(([f, [px, pz]]) => [x + px, low + high * f, z + bend(f) + pz]), [0, 1, 2].map((d) => normals.reduce((sum, n) => sum + n[d], 0)), undefined, normals);
  }
}

// A couch, `wide` across and `deep`, with `seats` cushions, its front toward `yaw`: a grey plinth,
// a grey shell round its back and its ends, yellow seat and back cushions and rounded yellow arms
// (frames 29 to 31).
function sofa(b, [x, z], yaw, wide, deep, seats, arms = true) {
  const m = frameAt([x, F, z], yaw);
  const one = [1, 1, 1];
  const [hw, hd] = [wide / 2, deep / 2];
  put(b.shell, cushion(wide - 0.016, 0.25, deep - 0.035, 0.029), [0, 0.135, -0.012], [0, 0, 0], one, m);
  put(b.shell, cushion(wide - 0.025, 0.8, 0.13, 0.055), [0, 0.435, -hd + 0.072], [-0.04, 0, 0], one, m);
  const inset = arms ? 0.24 : 0.08;
  put(b.couchShade, cushion(wide - inset * 2 + 0.028, 0.22, deep - 0.12, 0.064), [0, 0.3, 0.028], [0, 0, 0], one, m);
  // A seat and a back cushion to each place, stuffed a little proud in the middle.
  for (let i = 0; i < seats; i += 1) {
    const place = (i + 0.5) / seats - 0.5;
    put(b.couchYellow, cushion((wide - inset * 2) / seats - 0.006, 0.19, deep - 0.16, 0.055, [0, 0.016, 0.006]), [(wide - inset * 2) * place, 0.35, 0.041], [0.04, 0, 0], one, m);
    put(b.couchYellow, cushion((wide - inset * 1.05) / seats - 0.006, 0.58, 0.22, 0.066, [0, 0.008, 0.02]), [(wide - inset * 1.05) * place, 0.59, -hd + 0.17], [-0.12, 0, 0], one, m);
  }
  for (const s of [-1, 1]) {
    if (arms) {
      put(b.couchShade, cushion(0.24, 0.36, deep - 0.07, 0.065), [s * (hw - 0.13), 0.33, 0.016], [0, 0, 0], one, m);
      put(b.couchYellow, cushion(0.26, 0.195, deep - 0.10, 0.086, [0.004, 0.008, 0.006]), [s * (hw - 0.138), 0.465, 0.022], [-0.06, 0, 0], one, m);
    }
    put(b.dark, new THREE.BoxGeometry(0.145, 0.07, 0.012), [s * (hw - 0.2), 0.137, hd - 0.024], [0, 0, 0], one, m);
    put(b.steelWall, new THREE.BoxGeometry(0.092, 0.012, 0.005), [s * (hw - 0.2), 0.146, hd - 0.016], [0, 0, 0], one, m);
    for (let i = 0; i < 3; i += 1) {
      put(b.couchShade, new THREE.BoxGeometry(0.014, 0.003, 0.013),
        [s * (hw - inset * 0.64 - i * 0.022), arms ? 0.557 - i * 0.002 : 0.431, hd - 0.17], [0.08, 0.2, -s * 0.14], one, m);
    }
  }
}

// A chamfered steel box, with the far end raised above the work surface.
function table(b, zone) {
  const [x, z] = T.at;
  const [hx, hz] = T.half;
  const lower = T.top - 0.052;
  const cut = 0.1;
  const outline = (inset) => [
    [x - hx + inset, z - hz + cut], [x - hx + cut, z - hz + inset],
    [x + hx - cut, z - hz + inset], [x + hx - inset, z - hz + cut],
    [x + hx - inset, z + hz - cut], [x + hx - cut, z + hz - inset],
    [x - hx + cut, z + hz - inset], [x - hx + inset, z + hz - cut],
  ];
  prism(b.dark, outline(0.062), F, F + 0.074);
  prism(b.tableGrey, outline(0.022), F + 0.074, lower - 0.044);
  const rim = outline(0);
  const bore = [x + 0.05, z - 0.27];
  const hole = circle(0.045, 20, ...bore);
  prism(b.tableEdge, rim, lower - 0.04, lower, [hole]);
  const shoulder = [
    [x + 0.23, z - hz], ...rim.slice(2, 6), [x + 0.23, z + hz],
    [x + 0.23, z + 0.17], [x + 0.13, z + 0.12], [x + 0.13, z - 0.12],
  ];
  prism(b.tableGrey, shoulder, lower + 0.002, T.top);
  put(b.dark, new THREE.CircleGeometry(0.046, 20), [bore[0], lower - 0.039, bore[1]], [-PI / 2, 0, 0]);
  ring(b.shell, [bore[0], lower - 0.014, bore[1]], [[1, 0, 0], [0, 0, 1]], 0.046, { thick: 0.009, deep: 0.024, sides: 16 });

  for (const s of [-1, 1]) {
    const front = z + s * (hz - 0.019);
    cube(b.shell, 0.46, 0.24, 0.013, x - 0.44, F + 0.22, front, [s > 0 ? '-w' : '+w']);
    for (let i = 0; i < 5; i += 1) cube(b.dark, 0.32, 0.016, 0.01, x - 0.44, F + 0.147 + i * 0.035, front + s * 0.009, [s > 0 ? '-w' : '+w']);
    for (const dx of [-0.75, 0.3, 0.74]) {
      const y = lower - 0.026;
      put(b.dark, new THREE.CylinderGeometry(0.016, 0.016, 0.011, 8), [x + dx, y, z + s * hz], [PI / 2, 0, 0]);
    }
  }
  const end = x - hx + 0.008;
  pipe(b.shell, [[end, F + 0.29, z - 0.2], [end - 0.008, F + 0.18, z - 0.2],
    [end - 0.014, F + 0.14, z - 0.15], [end - 0.014, F + 0.14, z + 0.15],
    [end - 0.008, F + 0.18, z + 0.2], [end, F + 0.29, z + 0.2]], 0.012, 6);

  // Game pieces and cups remain around the computer, clear of the access bore.
  for (let i = 0; i < 7; i += 1) {
    put(i % 3 ? b.paper : b.cardBack, new THREE.BoxGeometry(0.056, 0.003, 0.086),
      [x - 0.80 + 0.23 * hash(i + 31), lower + 0.002 + i * 0.0035, z - 0.27 + 0.23 * hash(i + 41)],
      [0, hash(i + 51) * PI, 0]);
  }
  const tray = [x - 0.8, z + 0.205];
  cube(b.woodRail, 0.243, 0.022, 0.26, tray[0], lower + 0.011, tray[1], ['-v']);
  cube(b.leaf, 0.216, 0.004, 0.233, tray[0], lower + 0.024, tray[1], ['-v']);
  for (const s of [-1, 1]) {
    cube(b.woodRail, 0.016, 0.025, 0.26, tray[0] + s * 0.114, lower + 0.0325, tray[1], ['-v']);
    cube(b.woodRail, 0.212, 0.025, 0.016, tray[0], lower + 0.0325, tray[1] + s * 0.122, ['-v']);
  }
  for (let i = 0; i < 2; i += 1) {
    const dx = tray[0] - 0.032 + 0.065 * i;
    const dz = tray[1] - 0.028 + 0.045 * i;
    cube(b.paper, 0.025, 0.025, 0.025, dx, lower + 0.039, dz, ['-v']);
    for (const [px, pz] of [[-1, -1], [1, 1]]) {
      cube(b.dark, 0.004, 0.0012, 0.004, dx + px * 0.006, lower + 0.052, dz + pz * 0.006, ['-v']);
    }
  }
  put(b.red, new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10), [x + 0.71, T.top + 0.06, z + 0.18]);
  put(b.chrome, new THREE.CylinderGeometry(0.032, 0.032, 0.005, 10), [x + 0.71, T.top + 0.122, z + 0.18]);
  const cup = [x + 0.45, T.top, z + 0.22];
  put(b.mug, lathe([[0, 0], [0.038, 0], [0.042, 0.095], [0.036, 0.095], [0.034, 0.02], [0, 0.02]], 32), cup);
  put(b.mug, new THREE.TorusGeometry(0.026, 0.007, 4, 8, PI), [cup[0] - 0.045, cup[1] + 0.05, cup[2]], [0, 0, PI / 2]);
  const ash = [x + 0.8, T.top, z - 0.16];
  put(b.ashtray, lathe([[0, 0], [0.067, 0], [0.077, 0.03], [0.064, 0.03], [0.052, 0.012], [0, 0.012]], 32), ash);
  for (let i = 0; i < 2; i += 1) {
    rod(b.butt, [ash[0], ash[1] + 0.017, ash[2]], [ash[0] + Math.cos(i * 2.2) * 0.065, ash[1] + 0.029, ash[2] + Math.sin(i * 2.2) * 0.065], 0.005, 4);
  }
  clamshell(b, zone, [x - 0.4, lower, z + 0.03]);
}

function clamshell(b, zone, [x, y, z]) {
  const hingeZ = z + 0.135;
  const lidY = y + 0.234;
  const lidZ = hingeZ + 0.035;
  const tilt = 0.22;
  put(b.laptop, cushion(0.55, 0.074, 0.38, 0.018), [x, y + 0.041, z]);
  cube(b.dark, 0.48, 0.013, 0.22, x, y + 0.077, z - 0.04, ['-v']);
  for (let row = 0; row < 4; row += 1) for (let col = 0; col < 13; col += 1) {
    cube(col % 5 === 0 ? b.shell : b.key, 0.023, 0.009, 0.022,
      x - 0.213 + col * 0.032, y + 0.086, z + 0.03 - row * 0.033, ['-v']);
  }
  cube(b.key, 0.16, 0.008, 0.022, x - 0.051, y + 0.086, z - 0.1, ['-v']);
  for (const s of [-1, 1]) {
    rod(b.shell, [x + s * 0.16, y + 0.083, hingeZ], [x + s * 0.244, y + 0.083, hingeZ], 0.028, 10);
    for (let i = 0; i < 5; i += 1) cube(b.dark, 0.002, 0.014, 0.011, x + s * 0.276, y + 0.038, z - 0.096 + i * 0.027);
  }
  put(b.laptop, cushion(0.55, 0.327, 0.047, 0.018), [x, lidY, lidZ], [tilt, PI, 0]);
  for (const s of [-1, 1]) {
    rod(b.brass, [x + s * 0.264, y + 0.09, hingeZ - 0.015], [x + s * 0.264, lidY + 0.15, lidZ + 0.032], 0.014, 6);
  }
  cube(b.pilot, 0.018, 0.007, 0.004, x + 0.21, y + 0.043, z - 0.19, ['+w']);
  const display = sign(zone, 0.467, 0.245, (pen, w, h) => {
    pen.fillStyle = '#151725';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#2F4060';
    pen.fillRect(w * 0.02, h * 0.045, w * 0.96, h * 0.19);
    line(pen, 'LOCAL INDEX', w, h, 0.063, 0.139, 0.75, 0.12, FACE, 700, '#CBDCEC');
    for (let i = 0; i < 6; i += 1) {
      const at = h * (0.28 + i * 0.102);
      pen.fillStyle = i === 2 ? '#A0B6C8' : '#4B617B';
      pen.fillRect(w * 0.055, at, w * (0.3 + hash(i + 672) * 0.17), h * 0.025);
    }
    pen.strokeStyle = '#596B8F';
    pen.lineWidth = 1.5;
    pen.strokeRect(w * 0.55, h * 0.29, w * 0.4, h * 0.58);
    for (let i = 0; i < 18; i += 1) {
      const tall = h * (0.09 + hash(i + 724) * 0.25);
      pen.fillStyle = i % 3 ? '#875D64' : '#D49C82';
      pen.fillRect(w * (0.57 + i * 0.02), h * 0.79 - tall, w * 0.011, tall);
    }
  }, { x, y: lidY + 0.005, z: lidZ - 0.028, rx: tilt, ry: PI, ppm: 740 });
  display.name = 'bebop-portable-display';
}

// The TV: the tall dark-grey set, its back to the door (frames 29, 32, 34): a slot for a handle,
// two round holes and a hatch on its back; on its aft face the bezel round the screen, a row of keys
// and two knobs, and a speaker grille.
function television(b) {
  put(b.tvGrey, cushion(TV.wide, TV.tall, TV.deep, 0.05), [TV.x, F + TV.tall / 2, TV.z]);
  const back = TV.z + TV.deep / 2;
  const face = TV.z - TV.deep / 2;
  cube(b.shell, 0.224, 0.086, 0.015, TV.x + 0.12, F + 0.83, back + 0.006, ['-w']);
  cube(b.black, 0.177, 0.045, 0.008, TV.x + 0.12, F + 0.834, back + 0.018, ['-w']);
  cube(b.black, 0.05, 0.10, 0.01, TV.x - 0.27, F + 0.79, back + 0.004, ['-w']);
  for (const [x, y, r] of [[TV.x + 0.24, F + 0.70, 0.035], [TV.x - 0.06, F + 0.55, 0.022]]) {
    put(b.black, new THREE.CylinderGeometry(r, r, 0.01, 12), [x, y, back + 0.004], [PI / 2, 0, 0]);
  }
  const [hx, hy, hw, hh] = [TV.x - 0.12, F + 0.3, 0.3, 0.42];
  for (const [w, h, x, y] of [[hw, 0.014, hx, hy + hh / 2], [hw, 0.014, hx, hy - hh / 2], [0.014, hh, hx - hw / 2, hy], [0.014, hh, hx + hw / 2, hy]]) cube(b.black, w, h, 0.008, x, y, back + 0.003, ['-w']);
  put(b.shell, cushion(SCREEN.w + 0.094, SCREEN.h + 0.09, 0.045, 0.021), [SCREEN.x, SCREEN.y, face - 0.018]);
  cube(b.black, SCREEN.w + 0.024, SCREEN.h + 0.021, 0.006, SCREEN.x, SCREEN.y, face - 0.044, ['+w', '-w']);
  const lip = (w, h, x, y) => cube(b.dark, w, h, 0.013, x, y, face - 0.042, ['+w']);
  for (const s of [-1, 1]) {
    lip(SCREEN.w + 0.03, 0.014, SCREEN.x, SCREEN.y + s * (SCREEN.h / 2 + 0.007));
    lip(0.014, SCREEN.h - 0.006, SCREEN.x + s * (SCREEN.w / 2 + 0.007), SCREEN.y);
  }
  for (let i = 0; i < 4; i += 1) cube(i ? b.black : b.shell, 0.058, 0.027, 0.014, TV.x - 0.25 + i * 0.077, F + 0.33, face - 0.012, ['+w']);
  for (const x of [TV.x + 0.14, TV.x + 0.25]) {
    put(b.shell, new THREE.CylinderGeometry(0.035, 0.041, 0.025, 12), [x, F + 0.33, face - 0.018], [PI / 2, 0, 0]);
  }
  for (let i = 0; i < 5; i += 1) cube(b.black, 0.51, 0.012, 0.008, TV.x - 0.04, F + 0.12 + i * 0.027, face - 0.006, ['+w']);
  cube(b.pilot, 0.02, 0.012, 0.004, TV.x + 0.31, F + 0.23, face - 0.008, ['+w']);
}

// The built-in grey cabinets along both side walls, the height of the bonsai's tray: a top, door
// seams and handles, a drawer line under the top.
function cabinets(b) {
  const top = BONSAI[1];
  for (const c of LAYOUT.cabinets) {
    const [x0, x1] = c.x;
    const [z0, z1] = [Math.min(...c.z), Math.max(...c.z)];
    const s = x0 > 0 ? -1 : 1;
    const front = s < 0 ? x0 : x1;
    cube(b.cabinet, x1 - x0, top - 0.03 - F, z1 - z0, (x0 + x1) / 2, (F + top - 0.03) / 2, (z0 + z1) / 2, ['-v', s < 0 ? '+u' : '-u']);
    cube(b.cabTop, x1 - x0 + 0.02, 0.03, z1 - z0 + 0.02, (x0 + x1) / 2 + s * 0.01, top - 0.015, (z0 + z1) / 2, [s < 0 ? '+u' : '-u']);
    const n = Math.round((z1 - z0) / 0.62);
    // Each bay's door and the drawer over it, plates with eased edges and a shadow between them.
    const bay = (z1 - z0) / n;
    cube(b.dark, 0.006, top - F - 0.14, z1 - z0 - 0.03, front + s * 0.003, (F + 0.09 + top - 0.05) / 2, (z0 + z1) / 2, [s < 0 ? '+u' : '-u']);
    for (let i = 0; i < n; i += 1) {
      const z = z0 + bay * (i + 0.5);
      put(b.cabinet, roundedBox(0.03, top - F - 0.31, bay - 0.018, 0.007), [front, F + 0.1 + (top - F - 0.31) / 2, z]);
      put(b.cabinet, roundedBox(0.03, 0.145, bay - 0.018, 0.007), [front, top - 0.12, z]);
    }
    for (let i = 0; i < n; i += 1) {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
      cappedRod(b.chrome, [front + s * 0.028, top - 0.3, z - 0.08], [front + s * 0.028, top - 0.3, z + 0.08], 0.008, 8);
    }
    cube(b.dark, 0.008, 0.08, z1 - z0, front + s * 0.004, F + 0.04, (z0 + z1) / 2, [s < 0 ? '+u' : '-u', '-v']);
  }
}

// The lamps' fittings: the round dish over the couches, the teal lamp on the starboard wall by the
// platform, and the small yellow and blue lamps let into the walls (frame 31).
function fittings(b) {
  put(b.dark, lathe([[0.05, 0], [0.32, -0.02], [0.36, -0.08], [0.34, -0.1], [0.3, -0.06], [0.05, -0.04]], 32), [POOL[0], CEIL, POOL[2]]);
  put(b.warmBulb, new THREE.CircleGeometry(0.28, 40), [POOL[0], CEIL - 0.06, POOL[2]], [PI / 2, 0, 0]);
  const tx = V.x[0];
  put(b.dark, roundedBox(0.16, 0.56, 0.24, 0.022, 2), [tx, TEAL[1], TEAL[2]]);
  cube(b.tealGlow, 0.01, 0.46, 0.15, tx + 0.085, TEAL[1], TEAL[2], ['-u']);
  for (let i = 0; i < 4; i += 1) cube(b.dark, 0.012, 0.012, 0.17, tx + 0.092, TEAL[1] - 0.18 + i * 0.12, TEAL[2], ['-u']);
  const lights = [
    ['x', V.x[0], -36.2, F + 2.7, 'lampYellow'], ['x', V.x[0], -38.25, F + 2.0, 'lampYellow'], ['x', V.x[0], -37.3, F + 1.35, 'lampBlue'],
    ['x', V.x[1], -34.6, F + 2.6, 'lampYellow'], ['x', V.x[1], -32.0, F + 2.3, 'lampBlue'], ['z', V.aft, V.x[0] + 0.73, F + 2.4, 'lampYellow'], ['z', V.aft, V.x[0] + 0.25, F + 1.5, 'lampBlue'],
  ];
  for (const [across, at, along, y, glowing] of lights) {
    const s = across === 'x' ? (at < 0 ? 1 : -1) : 1;
    if (across === 'x') {
      put(b.dark, roundedBox(0.08, 0.22, 0.3, 0.016, 2), [at, y, along]);
      for (const e of [-1, 1]) {
        put(b.dark, roundedBox(0.026, 0.026, 0.27, 0.01), [at + s * 0.046, y + e * 0.086, along]);
        put(b.dark, roundedBox(0.026, 0.19, 0.026, 0.01), [at + s * 0.046, y, along + e * 0.126]);
      }
      cube(b[glowing], 0.008, 0.15, 0.23, at + s * 0.044, y, along, [s > 0 ? '-u' : '+u']);
    } else {
      put(b.dark, roundedBox(0.3, 0.22, 0.08, 0.016, 2), [along, y, at]);
      for (const e of [-1, 1]) {
        put(b.dark, roundedBox(0.27, 0.026, 0.026, 0.01), [along, y + e * 0.086, at + 0.046]);
        put(b.dark, roundedBox(0.026, 0.19, 0.026, 0.01), [along + e * 0.126, y, at + 0.046]);
      }
      cube(b[glowing], 0.23, 0.15, 0.008, along, y, at + 0.044, ['-w']);
    }
  }
}

///////////////
// The gallery
///////////////

// The wooden stair along the aft wall, rising to port: its treads, each nosed over the one below,
// closed risers, a stringer along its open side, mustard rails on posts up that side and a handrail
// on the wall; the landing at its head, its fascia and its wooden rail of kinked posts (frames 29,
// 34, 35); the octagonal hatch on the landing with its round door and three-spoked wheel; the round
// lamp over it.
function gallery(b) {
  const [zs, zw] = [GS.z[0] + 0.04, GS.z[1] + 0.01];
  for (let k = 1; k < GS.risers; k += 1) {
    const riser = GS.foot + (k - 1) * GS.run;
    const y = galleryStairY(riser + GS.run / 2);
    cube(b.woodRail, GS.run + NOSE, 0.05, zs - zw, riser - NOSE + (GS.run + NOSE) / 2, y - 0.025, (zs + zw) / 2);
    cube(b.trim, 0.02, GS.rise - 0.05, zs - zw - 0.04, riser + 0.01, y - 0.05 - (GS.rise - 0.05) / 2, (zs + zw) / 2, ['+u']);
  }
  // The stringer up the open side, from the foot to the landing.
  const head = GS.foot + (GS.risers - 1) * GS.run;
  const a = [GS.foot + 0.08, F + 0.05, STAIR_SIDE];
  const c = [head, GALLERY - 0.12, STAIR_SIDE];
  const along = [c[0] - a[0], c[1] - a[1], 0];
  const long = Math.hypot(...along);
  block(b.woodRail, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, STAIR_SIDE], [along.map((v) => v / long), [-along[1] / long, along[0] / long, 0], [0, 0, 1]], [long / 2, 0.11, 0.02]);
  // The mustard rails: a newel at the foot, posts on every other tread, the handrail and a middle
  // rail sloping with the stair to the corner post at the landing.
  const railAt = (x, up) => [x, galleryStairY(Math.min(x, head - 0.01)) + up, STAIR_SIDE];
  const posts = [GS.foot + 0.05, ...Array.from({ length: 4 }, (_, i) => GS.foot + GS.run * (2 * i + 1.5)), CORNER];
  for (const x of posts) {
    const y0 = x >= head ? GALLERY : galleryStairY(x);
    cube(b.mustard, 0.05, 0.95, 0.05, x, y0 + 0.475, STAIR_SIDE);
  }
  const foot = railAt(GS.foot + 0.05, 0.95);
  const top = [CORNER, GALLERY + 0.95, STAIR_SIDE];
  block(b.mustard, mixed(foot, top, 0.5), [[top[0] - foot[0], top[1] - foot[1], 0].map((v) => v / Math.hypot(top[0] - foot[0], top[1] - foot[1])), [-(top[1] - foot[1]), top[0] - foot[0], 0].map((v) => v / Math.hypot(top[0] - foot[0], top[1] - foot[1])), [0, 0, 1]], [Math.hypot(top[0] - foot[0], top[1] - foot[1]) / 2, 0.035, 0.035]);
  pipe(b.mustard, [railAt(GS.foot + 0.05, 0.48), [CORNER, GALLERY + 0.48, STAIR_SIDE]], 0.02, 6);
  // The handrail on the wall, on brackets.
  const wallRail = (x) => [x, galleryStairY(Math.min(x, head - 0.01)) + 0.9, GS.z[1] + 0.08];
  pipe(b.mustard, [wallRail(GS.foot + 0.1), wallRail(head - 0.05)], 0.022, 6);
  for (const x of [GS.foot + 0.4, (GS.foot + head) / 2, head - 0.3]) rod(b.mustard, wallRail(x), [x, wallRail(x)[1], GS.z[1] + 0.002], 0.012, 4);

  // The landing: its deck from the stair's head along the wall, its front edge under the rail, the
  // fascia along that edge, and the joists under it.
  const [lx0, lx1] = [head - NOSE, GL.x[1]];
  cube(b.woodRail, lx1 - lx0, 0.12, zs - zw, (lx0 + lx1) / 2, GALLERY - 0.06, (zs + zw) / 2, ['+u']);
  cube(b.woodRail, lx1 - CORNER + 0.03, 0.12, LANDING_EDGE - zs, (CORNER - 0.03 + lx1) / 2, GALLERY - 0.06, (LANDING_EDGE + zs) / 2, ['+u', '-w']);
  cube(b.trim, lx1 - CORNER + 0.04, 0.03, 0.02, (CORNER - 0.04 + lx1) / 2, GALLERY - 0.135, LANDING_EDGE + 0.01, ['-w']);
  // Joists under the deck, front to wall, and a beam along its front edge.
  for (let x = CORNER + 0.3; x < lx1 - 0.1; x += 0.55) cube(b.woodRail, 0.07, 0.1, LANDING_EDGE - zw - 0.04, x, GALLERY - 0.17, (LANDING_EDGE + zw) / 2 - 0.02, ['+v']);
  cube(b.trim, lx1 - CORNER, 0.1, 0.08, (CORNER + lx1) / 2, GALLERY - 0.17, LANDING_EDGE - 0.06, ['+v']);
  // The broad cap and kinked posts make a continuous edge from the stair to the wall.
  const rz = LANDING_EDGE - 0.028;
  for (let i = 0; i <= 4; i += 1) {
    const x = mix(CORNER + 0.035, lx1 - 0.085, i / 4);
    kinkedPost(b.woodRail, x, GALLERY, rz + 0.045, 0.966, 0.14);
  }
  cube(b.woodRail, lx1 - CORNER, 0.067, 0.133, (CORNER + lx1) / 2, GALLERY + 0.972, rz, ['-w']);
  cube(b.brassEdge, lx1 - CORNER - 0.012, 0.012, 0.121, (CORNER + lx1) / 2, GALLERY + 1.009, rz);
  cube(b.brass, lx1 - CORNER - 0.02, 0.028, 0.044, (CORNER + lx1) / 2, GALLERY + 0.5, rz + 0.013);
  cube(b.woodRail, 0.062, 0.053, rz - STAIR_SIDE + 0.02, CORNER, GALLERY + 0.97, (rz + STAIR_SIDE) / 2);
  cube(b.brass, 0.037, 0.023, rz - STAIR_SIDE, CORNER, GALLERY + 0.48, (rz + STAIR_SIDE) / 2);
}

function hatchProfile(offset = 0) {
  const [x, y] = HATCH;
  const half = HT.wide / 2 + offset;
  const tall = HT.tall / 2 + offset;
  const cut = 0.28 + offset * 0.55;
  return filleted([[-half + cut, -tall], [half - cut, -tall], [half, -tall + cut], [half, tall - cut],
    [half - cut, tall], [-half + cut, tall], [-half, tall - cut], [-half, -tall + cut]]
    .map(([u, v]) => [x + u, y + v]), 0.05);
}

// A step of the hatch's surround between two outlines, the inner at `back` and the outer at `front`,
// rolled over like a pressing at whichever stands prouder.
function hatchStep(into, inner, outer, front, back, facing = 1) {
  const STEPS = 5;
  const swell = (front - back) * facing > 0;  // the outer outline stands proud
  const at = (i, k) => {
    const turn = (k / STEPS) * (PI / 2);
    const [low, high, z0, z1] = swell ? [inner, outer, back, front] : [outer, inner, front, back];
    const t = 1 - Math.cos(turn);
    return [mix(low[i][0], high[i][0], t), mix(low[i][1], high[i][1], t), mix(z0, z1, Math.sin(turn))];
  };
  const rolled = bin();
  for (let i = 0; i < inner.length; i += 1) for (let k = 0; k < STEPS; k += 1) {
    const j = (i + 1) % inner.length;
    quad(rolled, [at(i, k), at(i, k + 1), at(j, k + 1), at(j, k)], [0, 0, facing]);
  }
  soften(into, rolled, 0.7);
}

function galleryHatch(zone, b, M) {
  const [hx, hy, hz] = HATCH;
  const axes = [[1, 0, 0], [0, 1, 0]];
  const opening = hatchProfile(-0.011);
  const lip = hatchProfile(0.058);
  const trim = hatchProfile(0.132);
  const rear = hz - 1.06;
  hatchStep(b.doorDark, lip, trim, hz + 0.013, hz + 0.10);
  hatchStep(b.doorBlue, opening, lip, hz + 0.10, hz + 0.033);
  const reverse = hz - 0.14;
  hatchStep(b.doorDark, lip, trim, reverse, reverse - 0.05, -1);
  hatchStep(b.doorBlue, opening, lip, reverse - 0.05, reverse + 0.015, -1);
  const wall = [[hx - 1.6, hy - 1.33], [hx + 1.6, hy - 1.33], [hx + 1.6, hy + 1.3], [hx - 1.6, hy + 1.3]];
  sheet(b.steelWall, wall, [trim], (x, y) => [x, y, reverse], [0, 0, -1]);
  const [foot, sides] = [bin(), bin()];
  for (let i = 0; i < opening.length; i += 1) {
    const [[x, y], [u, v]] = [opening[i], opening[(i + 1) % opening.length]];
    const side = y < hy - 0.86 && v < hy - 0.86 ? foot : sides;
    quad(side, [[x, y, hz + 0.033], [u, v, hz + 0.033], [u, v, rear], [x, y, rear]],
      [hx - (x + u) / 2, hy - (y + v) / 2, 0]);
  }
  soften(b.steelWall, foot, 0.5);
  soften(b.hatchGrey, sides, 0.5);
  sheet(b.steelWall, opening, [], (x, y) => [x, y, rear], [0, 0, 1]);
  cube(b.doorDark, 0.93, 0.77, 0.036, hx - 0.03, hy + 0.045, rear + 0.018, ['-w']);
  for (let i = 0; i < 6; i += 1) {
    cube(b.hatchGrey, 0.79, 0.023, 0.014, hx - 0.03, hy - 0.18 + i * 0.08, rear + 0.044, ['-w']);
  }
  cube(b.roundGlow, 0.61, 0.047, 0.031, hx - 0.015, hy + 0.625, rear + 0.046, ['-w']);
  cube(b.lampYellow, 0.038, 0.13, 0.027, hx - 0.5, hy - 0.20, rear + 0.018, ['-w']);
  for (const s of [-1, 1]) {
    const x = hx + s * (HT.wide / 2 + 0.148);
    pipe(b.doorBlue, [[x, hy - 0.36, hz + 0.025], [x, hy - 0.32, hz + 0.125],
      [x, hy + 0.33, hz + 0.125], [x, hy + 0.36, hz + 0.025]], 0.027, 8);
    for (const y of [hy - 0.36, hy + 0.36]) {
      put(b.doorDark, new THREE.CylinderGeometry(0.045, 0.045, 0.039, 20), [x, y, hz + 0.027], [PI / 2, 0, 0]);
    }
    pipe(b.doorBlue, [[x, hy - 0.36, reverse], [x, hy - 0.32, reverse - 0.105],
      [x, hy + 0.33, reverse - 0.105], [x, hy + 0.36, reverse]], 0.027, 8);
  }

  const pivot = new THREE.Group();
  pivot.name = 'bebop-gallery-hatch';
  const hinge = 0.65;
  pivot.position.set(hx + hinge, hy, hz + 0.074);
  zone.add(pivot);
  const leaf = heaps(['doorDark', 'doorBlue', 'hatchGrey']);
  const axis = -hinge;
  put(leaf.doorDark, new THREE.CylinderGeometry(0.688, 0.688, 0.077, 72), [axis, 0, 0], [PI / 2, 0, 0]);
  collarBand(leaf.doorBlue, [axis, 0, 0.052], [...axes, [0, 0, 1]], 0.761, 0.13, 0.05, 72);
  collarBand(leaf.doorBlue, [axis, 0, -0.049], [...axes, [0, 0, 1]], 0.759, 0.126, 0.037, 72);
  cube(leaf.doorBlue, 1.15, 0.134, 0.04, axis, 0, 0.064, ['-w']);
  cube(leaf.doorBlue, 1.13, 0.135, 0.042, axis, 0, -0.06, ['+w']);
  for (const s of [-1, 1]) {
    cube(leaf.doorBlue, 0.096, 0.49, 0.039, axis, s * 0.305, 0.064, ['-w']);
  }
  ring(leaf.hatchGrey, [axis, 0, 0.096], axes, 0.158, { thick: 0.032, deep: 0.028, sides: 40 });
  for (const a of [PI / 6, PI * 5 / 6, PI * 3 / 2]) {
    rod(leaf.hatchGrey, [axis, 0, 0.095], [axis + Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.095], 0.018, 5);
  }
  for (const y of [-0.34, 0.34]) {
    rod(leaf.hatchGrey, [0.029, y - 0.093, 0], [0.029, y + 0.093, 0], 0.061, 8);
    cube(b.doorBlue, 0.16, 0.10, 0.18, hx + hinge + 0.066, hy + y, hz - 0.001, ['+u']);
  }
  meshes(pivot, leaf, M, 'gallery-leaf');
  merge(pivot, new Set(Object.values(M)));

  const [lx, ly] = HT.lamp;
  put(b.doorDark, new THREE.CylinderGeometry(0.129, 0.15, 0.098, 40), [lx, ly, hz + 0.049], [PI / 2, 0, 0]);
  ring(b.doorBlue, [lx, ly, hz + 0.1], axes, 0.128, { thick: 0.027, deep: 0.028, sides: 40 });
  put(b.roundGlow, new THREE.CircleGeometry(0.106, 40), [lx, ly, hz + 0.104]);
  cube(b.doorBlue, 0.195, 0.012, 0.012, lx, ly, hz + 0.116);
  cube(b.doorBlue, 0.012, 0.194, 0.012, lx, ly, hz + 0.119);
  return pivot;
}

///////////////
// Jet's bonsai
///////////////

// On the port cabinet: a tray, the shallow oval pot in blue glaze on four little feet, the soil
// and moss, a twisted trunk and its branches, five foliage pads, and eight untidy sprigs poking out
// of the pads, each a group that the shears can take; the shears lie on the tray.
const SPRIGS = [
  { pad: 0, dir: [-0.9, 0.5, 0.2] }, { pad: 1, dir: [0.9, 0.45, -0.1] }, { pad: 2, dir: [0.1, 1, 0.3] }, { pad: 3, dir: [-0.3, 0.6, -0.9] },
  { pad: 4, dir: [0.4, 0.7, 0.8] }, { pad: 0, dir: [-0.6, 0.6, -0.7] }, { pad: 2, dir: [-0.5, 0.9, -0.2] }, { pad: 1, dir: [0.6, 0.5, 0.7] },
];
const ORDER = [2, 5, 1, 7, 0, 4, 3, 6];  // which sprig each click takes, first to eighth
const PADS = [[-0.11, 0.17, 0.02, 0.085], [0.11, 0.21, -0.02, 0.075], [0.0, 0.3, 0.0, 0.08], [-0.03, 0.24, -0.07, 0.06], [0.04, 0.2, 0.07, 0.06]];

function bonsai(zone, M) {
  const [bx, ty, bz] = BONSAI;
  const b = heaps(['tray', 'pot', 'soil', 'leafLight', 'bark', 'leaf']);
  cube(b.tray, 0.3, 0.02, 0.42, bx, ty + 0.01, bz, ['-v']);
  const potY = ty + 0.02;
  put(b.pot, lathe([[0, 0.008], [0.1, 0.008], [0.115, 0.02], [0.12, 0.07], [0.128, 0.078], [0.112, 0.078], [0.108, 0.06], [0, 0.06]], 32), [bx, potY, bz], [0, 0, 0], [1, 1, 1.3]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(b.pot, 0.03, 0.012, 0.03, bx + sx * 0.06, potY + 0.006, bz + sz * 0.1, ['-v']);
  put(b.soil, new THREE.CircleGeometry(0.106, 16), [bx, potY + 0.062, bz], [-PI / 2, 0, 0], [1, 1.3, 1]);
  for (let i = 0; i < 5; i += 1) ovoid(b.leafLight, [bx + 0.05 * Math.sin(i * 2.1), potY + 0.064, bz - 0.08 + 0.04 * i], [0.02, 0.006, 0.025], [0, i, 0], [6, 3]);
  // The trunk, twisting up and thinning, and branches out to the pads.
  const trunk = [[0, 0.065, 0.02], [0.01, 0.11, 0.035], [-0.01, 0.16, -0.01], [0.0, 0.2, -0.03], [0.0, 0.25, 0.01], [0.0, 0.29, 0.0]];
  for (let i = 0; i < trunk.length - 1; i += 1) {
    const a = [bx + trunk[i][0], potY + trunk[i][1], bz + trunk[i][2]];
    const c = [bx + trunk[i + 1][0], potY + trunk[i + 1][1], bz + trunk[i + 1][2]];
    rod(b.bark, a, c, 0.024 - i * 0.003, 7);
  }
  ovoid(b.bark, [bx, potY + 0.07, bz + 0.02], [0.035, 0.02, 0.04], [0, 0, 0], [8, 4]);
  const branchFrom = [2, 3, 4, 3, 2];
  PADS.forEach(([z, y, x, r], i) => {
    const from = trunk[branchFrom[i]];
    rod(b.bark, [bx + from[0], potY + from[1], bz + from[2]], [bx + x * 0.8, potY + y - 0.01, bz + z * 0.8], 0.008, 5);
    put(i % 2 ? b.leafLight : b.leaf, new THREE.IcosahedronGeometry(1, 1), [bx + x, potY + y, bz + z], [0, i, 0], [r, r * 0.45, r * 1.15]);
    put(i % 2 ? b.leaf : b.leafLight, new THREE.IcosahedronGeometry(1, 0), [bx + x * 1.1, potY + y + r * 0.25, bz + z * 1.1], [0, i * 2, 0], [r * 0.6, r * 0.3, r * 0.7]);
  });
  meshes(zone, b, M, 'living-bonsai');

  // The sprigs, each at its base on its pad's rim, and where it lies once cut, along the tray's
  // two long edges.
  const sprigs = SPRIGS.map((s, i) => {
    const [z, y, x, r] = PADS[s.pad];
    const len = Math.hypot(...s.dir);
    const dir = [s.dir[2] / len, s.dir[1] / len, s.dir[0] / len];
    const home = [bx + x + dir[0] * r * 0.7, potY + y + dir[1] * r * 0.25, bz + z + dir[2] * r * 0.8];
    const group = new THREE.Group();
    group.position.set(...home);
    group.name = `bebop-bonsai-sprig-${i}`;
    zone.add(group);
    const h = heaps(['bark', 'leafLight']);
    rod(h.bark, [0, 0, 0], dir.map((v) => v * 0.05), 0.003, 4);
    put(h.leafLight, new THREE.IcosahedronGeometry(1, 0), dir.map((v) => v * 0.055), [i, i * 0.7, 0], [0.02, 0.014, 0.022]);
    put(h.leafLight, new THREE.IcosahedronGeometry(1, 0), dir.map((v, d) => v * 0.035 + (d === 1 ? 0.008 : 0)), [0, i, 0.5], [0.013, 0.01, 0.014]);
    meshes(group, h, M, `living-sprig-${i}`);
    const rest = [bx + (i % 2 ? 0.115 : -0.115), ty + 0.024, i < 4 ? bz - 0.18 + 0.035 * i : bz + 0.075 + 0.035 * (i - 4)];
    return { group, home, rest, tilt: [PI / 2, (i * 1.3) % PI, 0] };
  });

  // Jet's shears: two blades on a pivot with big ring handles, lying on the tray's corner.
  const shears = new THREE.Group();
  shears.name = 'bebop-bonsai-shears';
  zone.add(shears);
  const halves = [-1, 1].map((s) => {
    const half = new THREE.Group();
    shears.add(half);
    const h = heaps(['chrome', 'black']);
    put(h.chrome, new THREE.BoxGeometry(0.07, 0.003, 0.012), [0.035, s * 0.0016, s * 0.003], [0, s * 0.05, 0]);
    rod(h.black, [0, 0, 0], [-0.04, 0, -s * 0.012], 0.004, 4);
    put(h.black, new THREE.TorusGeometry(0.016, 0.0045, 4, 10), [-0.055, 0, -s * 0.02], [PI / 2, 0, 0]);
    meshes(half, h, M, 'living-shears');
    return half;
  });
  const shearRest = [bx - 0.06, ty + 0.026, bz + 0.15];
  shears.position.set(...shearRest);
  shears.rotation.set(0, 2.2, 0);
  hitBox(zone, 'bebop-bonsai', 0.34, 0.4, 0.46, bx, ty + 0.2, bz);
  return { sprigs, shears, halves, shearRest, grown: SPRIGS.length };
}

// The bonsai after `count` clicks, the last of them `p` of the way through: the sprigs already
// taken lie on the tray, the one being taken is snipped and falls, the rest stand; every ninth
// click they are all grown back.
function trim(own, p, count) {
  const tree = own?.bonsai;
  if (!tree) return;
  const k = count % 9;
  const taking = k === 0 ? -1 : ORDER[k - 1];
  const gone = new Set(ORDER.slice(0, Math.max(0, k - 1)));
  const cut = span(p, 0.42, 0.85);
  tree.sprigs.forEach((s, i) => {
    const g = s.group;
    if (k === 0) {
      g.position.set(...s.home);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(0.25 + 0.75 * ease(p));
    } else if (gone.has(i)) {
      g.position.set(...s.rest);
      g.rotation.set(...s.tilt);
      g.scale.setScalar(1);
    } else if (i === taking) {
      const at = mixed(s.home, s.rest, cut);
      at[1] += 0.06 * Math.sin(PI * cut);
      g.position.set(...at);
      g.rotation.set(...s.tilt.map((v) => v * cut));
      g.scale.setScalar(1);
    } else {
      g.position.set(...s.home);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);
    }
  });
  tree.grown = k === 0 ? SPRIGS.length : SPRIGS.length - (k - 1) - (p >= 0.42 ? 1 : 0);
  // The shears: up to the sprig, closing on it, back to the tray.
  const target = taking >= 0 ? tree.sprigs[taking].home : [tree.shearRest[0] - 0.05, tree.shearRest[1] + 0.2, tree.shearRest[2] - 0.12];
  const go = span(p, 0, 0.3) * (1 - span(p, 0.6, 0.95));
  tree.shears.position.set(...mixed(tree.shearRest, [target[0] - 0.04, target[1] + 0.005, target[2]], go));
  tree.shears.rotation.set(0, mix(2.2, PI * 0.4, go), mix(0, -0.4, go));
  const open = go * (k === 0 ? 1 : 1 - span(p, 0.3, 0.42));
  tree.halves[0].rotation.y = -0.35 * open;
  tree.halves[1].rotation.y = 0.35 * open;
}

///////////////
// The TV and its bounty cards
///////////////

// The bounty programme's cards, as frame 45 lays one out. Every name and figure is made up.
const SERIF = '"Rockwell", "Clarendon", "Georgia", serif';
const CARDS = [
  { name: 'ORSON VANTA', reward: '2,500,000', id: 'K31704RTX', height: '5 FEET 11 INCHES', weight: '182 POUNDS', age: '41', home: 'GANYMEDE', record: ['FUEL DEPOT ROBBERY', 'ARMED HOLD-UP', 'ESCAPE FROM CUSTODY.'] },
  { name: 'DUKE SALTER', reward: '4,800,000', id: 'B20561MQA', height: '6 FEET 4 INCHES', weight: '231 POUNDS', age: '29', home: 'THE BELT', record: ['SHIP HIJACKING', 'SMUGGLING', 'ASSAULT ON AN OFFICER.'] },
  { name: 'MAMA LUCHA', reward: '12,000,000', id: 'R88213LCV', height: '5 FEET 3 INCHES', weight: '139 POUNDS', age: '52', home: 'MARS', record: ['RACKETEERING', 'TRAFFICKING', 'BRIBERY OF OFFICIALS.'] },
];
const KEYS = ['OPEN', 'CLOSE', 'LOCK', 'EXIT'];

// A panel with its corners cut by `k`, filled, and edged.
function plaque(pen, x, y, w, h, k, fillStyle, edge = null, width = 2) {
  pen.beginPath();
  pen.moveTo(x + k, y);
  pen.lineTo(x + w - k, y);
  pen.lineTo(x + w, y + k);
  pen.lineTo(x + w, y + h - k);
  pen.lineTo(x + w - k, y + h);
  pen.lineTo(x + k, y + h);
  pen.lineTo(x, y + h - k);
  pen.lineTo(x, y + k);
  pen.closePath();
  pen.fillStyle = fillStyle;
  pen.fill();
  if (edge) {
    pen.lineWidth = width;
    pen.strokeStyle = edge;
    pen.stroke();
  }
}

// The picture tube's look over whatever it shows: scan lines and the dark rim of the glass.
function tube(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
  const rim = pen.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.66);
  rim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rim.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  pen.fillStyle = rim;
  pen.fillRect(0, 0, w, h);
}

// Off: dark grey glass with the room's light caught in it.
function screenOff(pen, w, h) {
  pen.fillStyle = '#23272C';
  pen.fillRect(0, 0, w, h);
  const shine = pen.createLinearGradient(0, 0, w, h);
  shine.addColorStop(0, 'rgba(200, 210, 225, 0.22)');
  shine.addColorStop(0.35, 'rgba(200, 210, 225, 0.05)');
  shine.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, w, h);
  tube(pen, w, h);
}

// Static between channels: grey snow and a rolling bar, the same for the same frame.
function screenStatic(pen, w, h, frame) {
  pen.fillStyle = '#4A4E4C';
  pen.fillRect(0, 0, w, h);
  const cell = 8;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const v = Math.round(60 + 180 * hash(frame * 977 + x * 13 + y * 7));
      pen.fillStyle = `rgb(${v}, ${v}, ${v})`;
      pen.fillRect(x, y, cell, cell / 2);
    }
  }
  pen.fillStyle = 'rgba(255, 255, 255, 0.18)';
  pen.fillRect(0, ((frame * 37) % 100) * h * 0.01, w, h * 0.12);
  tube(pen, w, h);
}

// One line of text fitted to its plate: the largest size up to `size` (a fraction of h) that keeps
// it inside `room` (a fraction of w).
function line(pen, words, w, h, x, y, room, size, family, weight, color, align = 'left') {
  text(pen, words, x * w, y * h, { font: fitFont(pen, words, room * w, Math.round(size * h), family, weight, 0), color, align, base: 'middle' });
}

// A bounty card (frame 45): the grey-violet console frame with the OPEN, CLOSE, LOCK and EXIT keys
// down its left; the portrait panel with the reward over it and the ID under it, the portrait left
// an empty silhouette frame; WANTED CRIMINAL and the name; height and weight, age and home, the
// criminal record; the retina, voice print and DNA finger print panels along the foot.
function wanted(pen, w, h, card) {
  pen.fillStyle = '#211E36';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120, 116, 170, 0.22)';
  pen.lineWidth = 2;
  for (let x = 0.12; x < 1; x += 0.11) {
    pen.beginPath();
    pen.moveTo(x * w, 0);
    pen.lineTo(x * w, h);
    pen.stroke();
  }
  const fastener = (x, y, radius = 0.006) => {
    pen.fillStyle = '#18172B';
    pen.strokeStyle = '#968D9F';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.arc(x * w, y * h, h * radius, 0, TAU);
    pen.fill();
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x * w - h * radius * 0.55, y * h + h * radius * 0.22);
    pen.lineTo(x * w + h * radius * 0.55, y * h - h * radius * 0.22);
    pen.stroke();
  };
  // The keys down the left.
  plaque(pen, 0.012 * w, 0.03 * h, 0.1 * w, 0.1 * h, 6, '#45426A', '#8F8CB8');
  line(pen, 'NEXT', w, h, 0.062, 0.062, 0.085, 0.036, SERIF, 700, '#C9C6E8', 'center');
  line(pen, 'PAGE', w, h, 0.062, 0.1, 0.085, 0.036, SERIF, 700, '#C9C6E8', 'center');
  KEYS.forEach((key, i) => {
    const y = 0.15 + i * 0.078;
    plaque(pen, 0.012 * w, y * h, 0.1 * w, 0.06 * h, 5, '#45426A', '#8F8CB8');
    line(pen, key, w, h, 0.062, y + 0.031, 0.08, 0.034, SERIF, 700, '#C9C6E8', 'center');
  });
  ['SORT', 'FIND', 'SEND', 'DATA'].forEach((key, i) => {
    const y = 0.5 + i * 0.065;
    plaque(pen, 0.012 * w, y * h, 0.1 * w, 0.05 * h, 4, '#3A3860', '#6E6C98');
    line(pen, key, w, h, 0.062, y + 0.026, 0.08, 0.026, FACE, 700, '#8E8CB4', 'center');
  });
  // The portrait panel: the reward over it, an empty silhouette frame, the ID under it.
  plaque(pen, 0.135 * w, 0.1 * h, 0.4 * w, 0.6 * h, 14, '#55527A', '#8C89B4', 3);
  plaque(pen, 0.155 * w, 0.125 * h, 0.36 * w, 0.55 * h, 10, '#1B1830');
  line(pen, `₩ ${card.reward}`, w, h, 0.335, 0.19, 0.33, 0.075, FACE, 800, '#F4F2FF', 'center');
  const [cx, cy] = [0.335 * w, 0.42 * h];
  pen.fillStyle = '#2C2846';
  pen.strokeStyle = '#6A66A0';
  pen.lineWidth = 3;
  pen.setLineDash([8, 6]);
  pen.beginPath();
  pen.arc(cx, cy - 0.06 * h, 0.075 * h, 0, TAU);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx - 0.13 * w, 0.62 * h);
  pen.quadraticCurveTo(cx - 0.12 * w, 0.47 * h, cx, 0.46 * h);
  pen.quadraticCurveTo(cx + 0.12 * w, 0.47 * h, cx + 0.13 * w, 0.62 * h);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.setLineDash([]);
  line(pen, card.id, w, h, 0.335, 0.645, 0.3, 0.058, FACE, 800, '#F4F2FF', 'center');
  // The red tell-tales along the top, and the ID line under the panel.
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = i % 3 ? '#B9483C' : '#5E2A28';
    pen.fillRect((0.3 + i * 0.022) * w, 0.035 * h, 0.016 * w, 0.04 * h);
  }
  line(pen, 'ID no.', w, h, 0.28, 0.74, 0.07, 0.034, FACE, 600, '#A8A6C8');
  line(pen, card.id, w, h, 0.36, 0.742, 0.17, 0.038, FACE, 700, '#C8C6E4');
  // WANTED CRIMINAL and the name.
  plaque(pen, 0.565 * w, 0.03 * h, 0.41 * w, 0.15 * h, 10, '#34315A', '#77749F');
  line(pen, 'WANTED CRIMINAL /', w, h, 0.59, 0.07, 0.36, 0.044, SERIF, 700, '#BFEBDD');
  line(pen, card.name, w, h, 0.59, 0.133, 0.37, 0.064, SERIF, 800, '#FFAE45');
  // Height and weight; age and home.
  const label = (words, x, y) => {
    pen.strokeStyle = '#D0483C';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo((x - 0.025) * w, (y - 0.015) * h);
    pen.lineTo((x - 0.01) * w, (y + 0.012) * h);
    pen.stroke();
    line(pen, words, w, h, x, y, 0.16, 0.038, SERIF, 700, '#CFEDE4');
  };
  plaque(pen, 0.565 * w, 0.2 * h, 0.41 * w, 0.18 * h, 10, '#2E2B50', '#6E6B98');
  label('HEIGHT', 0.615, 0.235);
  line(pen, card.height, w, h, 0.64, 0.275, 0.32, 0.044, FACE, 700, '#E8F4F0');
  label('WEIGHT', 0.705, 0.315);
  line(pen, card.weight, w, h, 0.73, 0.352, 0.23, 0.044, FACE, 700, '#E8F4F0');
  plaque(pen, 0.6 * w, 0.4 * h, 0.375 * w, 0.12 * h, 10, '#2E2B50', '#6E6B98');
  label('AGE', 0.645, 0.433);
  line(pen, ':', w, h, 0.73, 0.433, 0.02, 0.04, FACE, 700, '#CFEDE4');
  line(pen, card.age, w, h, 0.76, 0.433, 0.18, 0.044, FACE, 700, '#E8F4F0');
  label('DOML', 0.645, 0.485);
  line(pen, ':', w, h, 0.73, 0.485, 0.02, 0.04, FACE, 700, '#CFEDE4');
  line(pen, card.home, w, h, 0.76, 0.485, 0.2, 0.044, FACE, 700, '#E8F4F0');
  // The criminal record.
  plaque(pen, 0.565 * w, 0.54 * h, 0.41 * w, 0.21 * h, 10, '#2E2B50', '#6E6B98');
  line(pen, 'CRIMINAL RECORD', w, h, 0.6, 0.575, 0.35, 0.042, SERIF, 700, '#CFEDE4');
  card.record.forEach((entry, i) => line(pen, entry, w, h, 0.6, 0.625 + i * 0.04, 0.36, 0.036, FACE, 700, '#E8F4F0'));
  // The retina, voice print and DNA finger print panels.
  const panel = (x, wide, title) => {
    plaque(pen, x * w, 0.78 * h, wide * w, 0.2 * h, 10, '#2A2748', '#6E6B98');
    line(pen, title, w, h, x + 0.015, 0.805, wide - 0.03, 0.032, FACE, 600, '#9C9AC0');
  };
  panel(0.13, 0.17, 'RETINA');
  pen.fillStyle = '#121425';
  pen.fillRect(0.143 * w, 0.827 * h, 0.143 * w, 0.135 * h);
  for (const [r, c] of [[0.065, '#1A2448'], [0.05, '#3F5FA8'], [0.033, '#24356A'], [0.014, '#0C1020']]) {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(0.215 * w, 0.9 * h, r * h, 0, TAU);
    pen.fill();
  }
  panel(0.315, 0.29, 'VOICE PRINT');
  pen.fillStyle = '#151323';
  pen.fillRect(0.326 * w, 0.827 * h, 0.268 * w, 0.135 * h);
  for (let i = 0; i < 42; i += 1) {
    const x = (0.33 + i * 0.0063) * w;
    const tall = (0.015 + 0.055 * Math.abs(Math.sin(i * 0.55)) * (0.4 + 0.6 * hash(i + 911))) * h;
    pen.fillStyle = `hsl(${(i * 9 + 200) % 360}, 70%, 62%)`;
    pen.fillRect(x, 0.9 * h - tall, 0.0035 * w, tall * 2);
  }
  panel(0.625, 0.25, 'DNA FINGER PRINT');
  pen.fillStyle = '#131727';
  pen.fillRect(0.636 * w, 0.827 * h, 0.228 * w, 0.135 * h);
  for (let r = 0; r < 8; r += 1) {
    for (let i = 0; i < 6; i += 1) {
      if (hash(r * 7 + i * 3 + 401) < 0.35) continue;
      pen.fillStyle = r % 2 ? '#8FE0D8' : '#6FB8D8';
      pen.fillRect((0.645 + i * 0.035) * w, (0.835 + r * 0.017) * h, 0.026 * w, 0.005 * h);
    }
  }
  // Knobs down the right edge.
  for (const y of [0.2, 0.3, 0.55, 0.65]) {
    pen.fillStyle = '#4E4B74';
    pen.beginPath();
    pen.arc(0.988 * w, y * h, 0.012 * w, 0, TAU);
    pen.fill();
  }
  for (const [x, y] of [[0.145, 0.12], [0.525, 0.122], [0.145, 0.675], [0.525, 0.676],
    [0.573, 0.05], [0.963, 0.05], [0.584, 0.345], [0.957, 0.348],
    [0.577, 0.563], [0.962, 0.724], [0.144, 0.798], [0.33, 0.796], [0.858, 0.798]]) fastener(x, y);
  tube(pen, w, h);
}

// The set's screen: a canvas redrawn as the channel changes, and the glow it throws when on.
function tvScreen(zone) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 576;
  const pen = canvas.getContext('2d');
  screenOff(pen, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), material);
  screen.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  screen.rotation.y = PI;
  screen.name = 'bebop-tv-screen';
  zone.add(screen);
  const halo = glow(zone, '#A9B4FF', 0.8, SCREEN.x, SCREEN.y, SCREEN.z - 0.055, 0);
  hitBox(zone, 'bebop-tv', TV.wide, TV.tall, TV.deep, TV.x, F + TV.tall / 2, TV.z);
  return { pen, size: [canvas.width, canvas.height], map, material, halo, showing: 0, drawn: 'off' };
}

// What the set shows after `count` clicks, the last `p` of the way through: 0 off, 1 to 3 the
// cards, -1 static.
function tune(own, p, count) {
  const tv = own?.tv;
  if (!tv) return;
  const k = count % 4;
  const [w, h] = tv.size;
  let want;
  if (k === 0) want = p < 0.35 ? `static:${Math.floor(p * 40)}` : 'off';
  else want = p < 0.45 ? `static:${Math.floor(p * 40)}` : `card:${k - 1}`;
  tv.showing = want === 'off' ? 0 : want.startsWith('card') ? k : -1;
  if (want === tv.drawn) return;
  tv.drawn = want;
  if (want === 'off') screenOff(tv.pen, w, h);
  else if (want.startsWith('static')) screenStatic(tv.pen, w, h, Number(want.split(':')[1]) + count * 50);
  else wanted(tv.pen, w, h, CARDS[k - 1]);
  tv.map.needsUpdate = true;
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const M = materials();
  const walk = zones.pathway;
  const lounge = zones.living;
  const cook = zones.kitchen;
  const spent = {};

  const spin = pathway(walk, M);
  spent.pathway = triangles(walk);

  let before = triangles(cook);
  const stove = kitchen(cook, M);
  const lights = {
    range: lamp(cook, [FLAME_LAMP[0], 1.47, K.z[1] + 0.48], '#FFE2AD', { power: 2.9, reach: 4.2, decay: 1.5 }),
    flame: lamp(cook, FLAME_LAMP, LAMPS.flame, { power: 0, reach: 4, decay: 1.6 }),
  };
  spent.kitchen = triangles(cook) - before;

  before = triangles(lounge);
  const b = heaps(['plate', 'tiles', 'ceiling', 'beam', 'panels', 'panelFace', 'trim', 'roundFrame', 'cabinet',
    'cabTop', 'step', 'dark', 'black', 'brass', 'brassEdge', 'shell', 'couchYellow', 'couchShade',
    'tableGrey', 'tableEdge', 'steelWall', 'paper', 'cardBack', 'red', 'mug', 'ashtray', 'butt', 'woodRail', 'leaf',
    'tvGrey', 'pilot', 'chrome', 'warmBulb', 'tealGlow', 'lampYellow', 'lampBlue', 'laptop', 'key']);
  shell(b);
  steps(b);
  brassRail(b);
  sofa(b, LAYOUT.couch.at, 0, LAYOUT.couch.half[0] * 2, LAYOUT.couch.half[1] * 2, 3);
  sofa(b, LAYOUT.couch2.at, PI, LAYOUT.couch2.half[0] * 2, LAYOUT.couch2.half[1] * 2, 3);
  sofa(b, LAYOUT.armchair.at, PI / 2, LAYOUT.armchair.half[1] * 2, LAYOUT.armchair.half[0] * 2, 1, false);
  table(b, lounge);
  television(b);
  cabinets(b);
  fittings(b);
  meshes(lounge, b, M, 'living');
  const tree = bonsai(lounge, M);
  const tv = tvScreen(lounge);
  hitBox(lounge, 'bebop-couch', LAYOUT.couch.half[0] * 2, 0.8, LAYOUT.couch.half[1] * 2, LAYOUT.couch.at[0], F + 0.4, LAYOUT.couch.at[1]);
  glow(lounge, '#FFE2A8', 1.05, POOL[0], CEIL - 0.12, POOL[2], 0.2);
  lights.pool = lamp(lounge, POOL, '#FFE5BC', { power: 18, reach: 7.5, decay: 1.43 });
  lights.teal = lamp(lounge, TEAL, '#B2D9F3', { power: 10, reach: 8, decay: 1.26 });
  lights.round = lamp(lounge, ROUND_LAMP, '#CBDDFF', { power: 7.1, reach: 6.6, decay: 1.27 });
  spent.living = triangles(lounge) - before;

  before = triangles(lounge);
  const g = heaps(['woodRail', 'trim', 'mustard', 'hatchGrey', 'doorDark', 'doorBlue', 'dark',
    'roundGlow', 'lampYellow', 'steelWall', 'brass', 'brassEdge']);
  gallery(g);
  const hatch = galleryHatch(lounge, g, M);
  meshes(lounge, g, M, 'gallery');
  glow(lounge, '#B6D8FF', 0.57, HT.lamp[0], HT.lamp[1], V.aft + 0.12, 0.21);
  spent.gallery = triangles(lounge) - before;

  const fills = {
    pathway: fill(walk, 2.5, '#D9E3F0', '#635B49'),
    living: fill(lounge, 1.3, '#B9CCD9', '#675D51'),
    kitchen: fill(cook, 2.6, '#E6DDC7', '#746954'),
  };
  // Join what never changes into a few meshes in each zone.
  const statics = new Set(Object.values(M).filter((material) => !DRESSED.has(material)));
  merge(walk, statics);
  merge(lounge, statics);
  merge(cook, statics);

  return { spin, bonsai: tree, tv, stove, hatch, lights, fills, spent, last: null, stoveOn: false };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'living-couch',
    part: 'bebop-couch',
    kind: 'seat',
    act: 'sit',
    label: 'Couch: stretch out like Spike',
    seconds: 0.6,
    seat: { eye: COUCH.eye, look: COUCH.look, stand: COUCH.stand },
  },
  {
    id: 'living-bonsai',
    part: 'bebop-bonsai',
    kind: 'tool',
    label: 'Bonsai: trim a sprig',
    seconds: 0.9,
    tip: (own) => (own?.bonsai?.grown === 0 ? 'Bonsai: trimmed bare; look again' : 'Bonsai: trim a sprig'),
    move: (p, own, state) => trim(own, p, state.count),
  },
  {
    id: 'living-tv',
    part: 'bebop-tv',
    kind: 'screen',
    label: 'TV: the bounty programme',
    seconds: 0.6,
    tip: (own) => (own?.tv?.showing === 3 ? 'TV: switch it off' : own?.tv?.showing > 0 ? 'TV: the next bounty' : 'TV: the bounty programme'),
    move: (p, own, state) => tune(own, p, state.count),
  },
  {
    id: 'kitchen-stove',
    part: 'bebop-stove',
    kind: 'knob',
    label: 'Stove: light the burner',
    seconds: 0.6,
    tip: (own) => (own?.stoveOn ? 'Stove: put out the burner' : 'Stove: light the burner'),
    move: (p, own, state) => {
      if (!own?.stove) return;
      own.stoveOn = !!state.on;
      own.stove.level = state.on ? ease(p) : 1 - ease(p);
    },
  },
];

///////////////
// Idle
///////////////

// Every frame: the rooms' fill while the owner is in them, the hoops turning in space, the set's
// glow, and the flame's flicker with the steam off the wok.
export function idle(t, own, drive = {}) {
  if (!own?.spin) return;
  gate(own.fills, drive);
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const turning = ['jump', 'drop', 'orbit'].includes(drive.phase);
  own.spin.speed += ((turning ? SPIN : 0) - own.spin.speed) * Math.min(1, dt * 0.5);
  own.spin.group.rotation.z = (own.spin.group.rotation.z + own.spin.speed * dt) % TAU;
  const feet = drive.feet;
  const [hx, , hz] = HATCH;
  const distance = feet ? Math.hypot(feet.x - hx, feet.z - hz) : Infinity;
  const nearHatch = feet && feet.y >= GALLERY - 0.04 && distance < 1.28;
  own.hatch.rotation.y = mix(own.hatch.rotation.y, nearHatch ? -0.76 : 0, Math.min(1, dt * 6));
  const tv = own.tv;
  const on = tv.showing !== 0;
  const flicker = 0.92 + 0.05 * Math.sin(t * 31) + 0.03 * Math.sin(t * 7.3);
  tv.material.color.setScalar(on ? flicker : 1);
  tv.halo.material.opacity = on ? 0.1 * flicker : 0;
  const s = own.stove;
  const lit = s.level;
  const roar = 0.85 + 0.1 * Math.sin(t * 23) + 0.05 * Math.sin(t * 61);
  const wide = Math.max(0.001, lit * (0.95 + 0.05 * roar));
  s.flame.visible = lit > 0.01;
  s.flame.scale.set(wide, Math.max(0.001, lit * roar), wide);
  s.flame.rotation.y = (t * 1.7) % TAU;
  s.halo.material.opacity = 0.5 * lit * roar;
  own.lights.flame.intensity = 2.6 * lit * roar;
  s.steam.forEach((puff, i) => {
    const f = (t * 0.22 + i / s.steam.length) % 1;
    puff.position.y = s.wokY + 0.12 + f * 0.6;
    puff.position.x = LAYOUT.stove.at[0] + 0.06 * Math.sin(t * 0.8 + i * 1.9) * (0.3 + f);
    puff.scale.setScalar(0.18 + 0.35 * f);
    puff.material.opacity = 0.35 * lit * Math.sin(PI * f);
  });
}
