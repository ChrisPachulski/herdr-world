// The core room at the tail, behind the aft hatch (design.md, "core"; frames 10, 13, 22, 35, 44).
// The core's conduit runs aft along the crown from the hatch and comes down out of it into the
// core column: a glass cylinder from floor to ceiling on a bolted plinth, a bright rod at its heart
// inside shells of light graded white to blue-violet to deep blue at the edge (13), bands of light
// running down it, a cage of ribs and hoops round the glass, and a ribbed collar at each end. On
// the aft bulkhead the three engine breeches stand in their triangle, one high and two low (10),
// each a bolted flange, a ribbed drum and a dome with a sight glass at its throat that glows with
// the burn (44), on a dark thrust structure, with a dial to each. On the port side the propulsion
// station shows the main engines and the four lift thrusters; on the starboard side the core
// station holds PLATTER SELECT I to V, five lit keys that spin a platter up on the hull, the core
// level gauge and the platters' screen. Forward of each station a rack face, labelled and plated.
//
// The aft hatch at z -8.0 (22): a round-cornered opening in a bulkhead with a lit frame round it,
// and its leaf, a grey hatch with a small round window, a lever on each face, a WARNING plate and
// a valve. The leaf is built in the archive's zone and swings aft into the core room on its starboard
// hinge when the owner is in the archive within 3 m of it or in the core room, and shuts
// otherwise, so the core room, two doorways from the vestibule, is never an undrawn hole at the
// end of the aisle. Its lever shuts it by hand until the owner comes to it again.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the core room; the aft hatch from the archive
//   build({ zones })       builds into zones.core, and the hatch's leaf, jamb and forward face into
//                          zones.archive; returns what idle moves
//   controls               platter-1 to platter-5 (flight.js nudge), core (flight.js pulse), hatch
//   idle(t, own, drive)    the column, the breeches, the keys, the screens and the leaf
//   cockpit(g, m, parts)   nothing outside
import { THREE, std, basic, sign, text, fitFont, glow, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, cube, block, rod, quad, plate, hitBox, lamp, circle, unit, screen, redraw, titled, warning, danger, section, conduit, FACE, INK, LAMPS, COLOURS, VOLUMES } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, F, AXIS, LINING, halfAt } from './plan.js';
import { levels, nudge, pulse, ASKED } from './flight.js';

export const AREAS = PLAN_AREAS.core;
export const DOORWAYS = PLAN_DOORWAYS.core;

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);

///////////////
// Measurements
///////////////

const H = LAYOUT.aftHatch;                          // the hatch: z, half its width, its height
const WALL = 0.1;                                   // half the hatch bulkhead's thickness
const RIM = 0.14;                                   // the hatch surround's width round the opening
const PROUD = 0.05;                                 // how far the surround stands off the bulkhead
const AFT = LAYOUT.bulkhead;                        // the aft bulkhead, where the breeches stand
const [CX, CZ] = LAYOUT.column.at;                  // the core column's middle
const CR = LAYOUT.column.r;                         // its glass
const CROWN = AXIS + LINING;                        // the crown inside
const GLASS = [F + 0.36, CROWN - 0.36];             // the glass, from the low collar to the high one
export const OPEN = 100 * (PI / 180);               // the leaf's turn when open, aft into the core room
const SWING = 0.6;                                  // seconds the leaf takes to open or shut
const REACH = 3;                                    // the leaf opens for an owner this near it in the archive
const NEAR = 1.3;                                   // a leaf shut by hand opens again this near it
const LEAF = { w: 1.2, h: 1.98, thick: 0.07, foot: 0.015 };
const HINGE = [-H.half - 0.1, H.z - WALL - PROUD - LEAF.thick / 2];
const SPIN = 2.5;                                   // seconds a platter spins up for once its key is worked (flight.js want)
const REFRESH = 0.25;                               // seconds between redraws of the screens
const STATION = { x: 1.025, y: F + 0.89, z: -10.5, half: 0.98, run: 0.45, rise: 0.18 };
const WELL = 0.245 - 0.47 * 0.49;                   // how far up a desk its keys and lamps sit, by its drawing
const KEYS = VOLUMES.map((n, i) => ({ n, z: -10.22 - i * 0.14 }));
const HOLDS = ['logs and charts', 'the tape reels', 'the master disc', 'the rack records', 'the bound volumes'];
// The breeches in their triangle on the aft bulkhead: [x, y, flange radius, how far the dome stands out].
const BREECHES = [[0, F + 2.0, 0.3, 0.27], [0.75, F + 0.62, 0.34, 0.32], [-0.75, F + 0.62, 0.34, 0.32]];
// Each breech's dial, and the core's feed dial: [x, y, what it reads].
const THROAT = '#8A5A34';                           // a sight glass on the berth: an ember behind gold
const DIALS = [[0.52, F + 1.55, 'ENG 1'], [1.25, F + 1.2, 'ENG 2'], [-1.25, F + 1.2, 'ENG 3'], [-0.52, F + 1.55, 'CORE FEED']];

///////////////
// Shapes
///////////////

const CURVE = 16;                                   // the straight pieces a round corner is drawn in

// A rectangle from x0 to x1 and y0 to y1 with its top corners rounded by `top` and its foot's by
// `foot`, as [x, y, the angle it faces] corners going round counter-clockwise; the top corners in
// `seg` straight pieces, the foot's in `low`.
function rounded(x0, x1, y0, y1, top, foot = top, seg = CURVE, low = seg) {
  const out = [];
  const corners = [[x1 - top, y1 - top, 0, top], [x0 + top, y1 - top, PI / 2, top], [x0 + foot, y0 + foot, PI, foot], [x1 - foot, y0 + foot, PI * 1.5, foot]];
  corners.forEach(([cx, cy, a0, r], i) => {
    const steps = i < 2 ? seg : low;
    for (let k = 0; k <= steps; k += 1) {
      const a = a0 + (k / steps) * (PI / 2);
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), a]);
    }
  });
  return out;
}

// The opening's outline grown by g all round.
const opening = (g = 0, seg = 18) => rounded(-H.half - g, H.half + g, F - g, F + H.high + g, 0.2 + g, 0.06 + g, seg, 2);

// A circle of radius r about [x, y], counter-clockwise.
const ring = (r, [x, y], sides = 56) => circle(r, sides).map(([u, v]) => [x + u, y + v]).reverse();

// The spine's cross-section above the height y0 at radius r: the arc over the crown and the chord
// across at y0, counter-clockwise.
function section2d(y0, r = LINING + 0.02, sides = 112) {
  const reach = Math.acos(clamp((y0 - AXIS) / r, -1, 1));
  return Array.from({ length: sides + 1 }, (_, k) => {
    const a = reach - (2 * reach * k) / sides;
    return [r * Math.sin(a), AXIS + r * Math.cos(a)];
  });
}

// A flat face at z across `outline` ([x, y] corners) with `holes` cut out of it, facing +z
// (facing 1) or -z (-1). Its texture is laid a metre to a metre.
function face(into, outline, holes, z, facing) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const turn = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
    const order = turn * facing >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// The edge round a counter-clockwise outline from z0 to z1: facing in (a hole's jamb) or out (a
// slab's edge), lit as a curve where the outline turns gently. `skip(a, b)` leaves a side off.
function band(into, outline, z0, z1, out = false, skip = () => false) {
  const n = outline.length;
  const facing = outline.map((a, i) => {
    const b = outline[(i + 1) % n];
    const d = [b[0] - a[0], b[1] - a[1]];
    return Math.hypot(...d) < 1e-6 ? null : unit(out ? [d[1], -d[0], 0] : [-d[1], d[0], 0]);
  });
  const between = (p, q) => (p && q && p[0] * q[0] + p[1] * q[1] > 0.8 ? unit([p[0] + q[0], p[1] + q[1], 0]) : p);
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % n]];
    if (!facing[i] || skip(a, b)) continue;
    const [na, nb] = [between(facing[i], facing[(i + n - 1) % n]), between(facing[i], facing[(i + 1) % n])];
    absorb(into, skin([[[a[0], a[1], z0, ...na], [b[0], b[1], z0, ...nb]], [[a[0], a[1], z1, ...na], [b[0], b[1], z1, ...nb]]]));
  }
}

// A grid of points, each [x, y, z] with the normal it is lit by, made into a surface.
function skin(rows) {
  const [position, normal, uv] = [[], [], []];
  for (let j = 1; j < rows.length; j += 1) {
    for (let i = 1; i < rows[j].length; i += 1) {
      const four = [rows[j - 1][i - 1], rows[j - 1][i], rows[j][i], rows[j][i - 1]];
      for (const tri of [[four[0], four[1], four[2]], [four[0], four[2], four[3]]]) {
        const [p, q] = [1, 2].map((k) => [0, 1, 2].map((d) => tri[k][d] - tri[0][d]));
        const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
        if (Math.hypot(...n) < 1e-10) continue;
        const lit = [3, 4, 5].map((d) => tri[0][d] + tri[1][d] + tri[2][d]);
        const out = n[0] * lit[0] + n[1] * lit[1] + n[2] * lit[2] >= 0;
        for (const v of out ? tri : [tri[0], tri[2], tri[1]]) {
          position.push(v[0], v[1], v[2]);
          normal.push(v[3], v[4], v[5]);
          uv.push(v[0], v[1]);
        }
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// A cut through a part, [x, y] corners with the part on the left hand going along it, its corners
// eased by `ease`: a list of [x, y, nx, ny].
function eased(corners, ease, steps) {
  const way = corners.slice(1).map(([x, y], i) => {
    const d = [x - corners[i][0], y - corners[i][1]];
    const long = Math.hypot(...d);
    return { long, d: [d[0] / long, d[1] / long] };
  });
  const out = [[...corners[0], way[0].d[1], -way[0].d[0]]];
  for (let i = 1; i < way.length; i += 1) {
    const [a, b] = [way[i - 1], way[i]];
    const turn = Math.atan2(a.d[0] * b.d[1] - a.d[1] * b.d[0], a.d[0] * b.d[0] + a.d[1] * b.d[1]);
    const cut = Math.min(ease, a.long * (i === 1 ? 1 : 0.48), b.long * (i === way.length - 1 ? 1 : 0.48));
    const r = cut / Math.tan(turn / 2);
    const n = [a.d[1], -a.d[0]];
    const middle = [corners[i][0] - a.d[0] * cut - n[0] * r, corners[i][1] - a.d[1] * cut - n[1] * r];
    for (let k = 0; k <= steps; k += 1) {
      const [c, q] = [Math.cos((turn * k) / steps), Math.sin((turn * k) / steps)];
      const m = [n[0] * c - n[1] * q, n[0] * q + n[1] * c];
      out.push([middle[0] + m[0] * r, middle[1] + m[1] * r, ...m]);
    }
  }
  const last = way.at(-1).d;
  out.push([...corners.at(-1), last[1], -last[0]]);
  return out;
}

// A rounded block drawn in toward its +z face, `lean` metres a side for each metre along z: its sides
// then look away from what it stands on, and a lamp behind it never grazes them.
function drawn(geometry, lean) {
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    position.setX(i, x - Math.sign(x) * lean * (position.getZ(i) + 0.03));
    const n = unit([normal.getX(i), normal.getY(i), normal.getZ(i) + lean * Math.abs(normal.getX(i))]);
    normal.setXYZ(i, ...n);
  }
  return geometry;
}

// A part turned on a lathe about y: `corners` are [radius, y] up its outside, eased.
function turned(corners, { ease = 0.008, steps = 1, sides = 16 } = {}) {
  return skin(eased(corners, ease, steps).map(([r, y, nr, ny]) => Array.from({ length: sides + 1 }, (_, k) => {
    const [s, c] = [Math.sin((k / sides) * TAU), Math.cos((k / sides) * TAU)];
    return [r * s, y, r * c, nr * s, ny, nr * c];
  })));
}

// A moulding run round a round-cornered outline: `outline(g)` is that outline grown by g (rounded),
// `corners` the moulding's cut as [g, z], eased. `skip(a, b)` leaves a side off.
function moulding(into, outline, corners, { ease = 0.008, steps = 1, skip = () => false, ...where } = {}) {
  const cut = eased(corners, ease, steps);
  const lines = cut.map(([g]) => outline(g));
  const n = lines[0].length;
  const at = (j, i) => {
    const [, z, ng, nz] = cut[j];
    const [x, y, a] = lines[j][i % n];
    return [x, y, z, ng * Math.cos(a), ng * Math.sin(a), nz];
  };
  for (let i = 0; i < n; i += 1) {
    if (skip(lines[0][i], lines[0][(i + 1) % n])) continue;
    absorb(into, skin(cut.map((_, j) => [at(j, i), at(j, i + 1)])), where);
  }
}

// A raised frame round a card `w` by `h`, `wide` across and standing `proud` of what it is on.
const framed = (into, w, h, wide, proud, where) => moulding(into, (g) => rounded(-w / 2 - g, w / 2 + g, -h / 2 - g, h / 2 + g, 0.014 + g, 0.014 + g, 5), [[wide, 0], [wide, proud], [0, proud], [-0.003, 0]], { ease: proud * 0.45, ...where });

// A bolt's domed head standing on a face, in `sides` faces.
const bolt = (into, r, high, where, sides = 12) => absorb(into, turned([[r, 0], [r, high], [0, high]], { ease: high, sides }), where);

// A pipe through `points`, drawn round its bends.
function bent(into, points, radius, bend = 0.07, sides = 12) {
  const path = new THREE.CurvePath();
  const at = points.map((p) => new THREE.Vector3(...p));
  let from = at[0];
  for (let i = 1; i < at.length - 1; i += 1) {
    const cut = (to) => at[i].clone().lerp(to, Math.min(0.45, bend / at[i].distanceTo(to)));
    const [a, b] = [cut(at[i - 1]), cut(at[i + 1])];
    path.add(new THREE.LineCurve3(from, a));
    path.add(new THREE.QuadraticBezierCurve3(a, at[i], b));
    from = b;
  }
  path.add(new THREE.LineCurve3(from, at.at(-1)));
  absorb(into, new THREE.TubeGeometry(path, 18, radius, sides, false));
}

// A three.js shape put into a heap, stretched by `scale` along its own axes, turned by `turn`
// (Euler) or laid along `axes`, and moved to `at`.
const placing = new THREE.Matrix4();
function absorb(into, geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], axes = null } = {}) {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  if (axes) placing.makeBasis(...axes.map((axis) => new THREE.Vector3(...axis))).setPosition(...at);
  else placing.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale));
  if (!loose.attributes.uv) loose.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(loose.attributes.position.count * 2), 2));
  loose.applyMatrix4(placing);
  for (const [name, list] of [['position', into.position], ['normal', into.normal], ['uv', into.uv]]) {
    for (const v of loose.attributes[name].array) list.push(v);
  }
  if (loose !== geometry) loose.dispose();
  geometry.dispose();
}

// A card cut to round corners of radius r, its drawing left the size it was: `keep` is how much of
// the card's width and height is left.
function softened(made, w, h, r, [kw, kh] = [w, h]) {
  const cut = new THREE.ShapeGeometry(new THREE.Shape(rounded(-kw / 2, kw / 2, -kh / 2, kh / 2, r, r, r > 0.03 ? 12 : 5).map(([x, y]) => new THREE.Vector2(x, y))));
  const { position, uv } = cut.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  made.geometry.dispose();
  made.geometry = cut;
  return made;
}

// What the room's own surfaces are made of, worn as the kit's are (kit.js, KEPT): painted plates,
// and the black rubber of seals, clamps and grips. The rubber's relief is left out: it is laid from the
// side a face looks to, and where that changes, halfway round a clamp's rolled edge, it tipped the
// light into a hairline of bright specks.
const WORN = { ship: 'spindle', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0, relief: 0.1, spread: 0.12, dirt: '#2E2A26' };
const PAINT = { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [1.2, 1.6, 1.2], mirror: 0.1 };
function paint(map, rough = 0.6) {
  const made = std('#FFFFFF', { rough, metal: 0.05, flat: false });
  made.map = map;
  return wear(made, PAINT);
}
let seal = null;
const fabric = () => {
  seal ??= wear(std(COLOURS.dark, { rough: 0.85, flat: false }), { ...WORN, relief: 0, set: 'rubber', setScale: 0.5, setStrength: [0.5, 0, 1] });
  return { ...surfaces(), rubber: seal };
};

// A flat panel drawn by `draw`, its middle at `at`, facing `normal` with its top toward `up`: a
// painted plate under the room's lamps, or with `lit` a face that shines. `keep` is how much of its
// width and height is left (softened).
function panel(parent, w, h, draw, at, normal, up, ppm = 300, { lit = false, keep = [w, h], r = Math.min(0.012, w * 0.12, h * 0.12) } = {}) {
  const made = softened(sign(parent, w, h, draw, { ppm, fog: false }), w, h, r, keep);
  if (!lit) {
    const { map } = made.material;
    made.material.dispose();
    made.material = paint(map);
  }
  const z = new THREE.Vector3(...normal).normalize();
  const y = new THREE.Vector3(...up).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  made.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  made.position.set(...at);
  return made;
}

// The sloped desk of a station on side s (1 port, -1 starboard): its rise toward the wall, its
// face's normal, and a point on it `du` up the slope from its middle line, `dn` off it, at z.
const slope = (s) => unit([s * STATION.run, STATION.rise, 0]);
const deskNormal = (s) => unit([-s * STATION.rise, STATION.run, 0]);
function onDesk(s, z, du = 0, dn = 0) {
  const [u, n] = [slope(s), deskNormal(s)];
  return [s * STATION.x + u[0] * du + n[0] * dn, STATION.y + u[1] * du + n[1] * dn, z];
}
// Where along a station's drawing, 0 to 1 left to right as its viewer sees it, a z lies; and back.
const across = (s, z) => (s > 0 ? z - (STATION.z - STATION.half) : (STATION.z + STATION.half) - z) / (2 * STATION.half);
const alongZ = (s, k) => (s > 0 ? STATION.z - STATION.half + k * 2 * STATION.half : STATION.z + STATION.half - k * 2 * STATION.half);

///////////////
// Drawing
///////////////

// A rack face (37): white, fastener rows down both edges, black labels (the first with a Velcro
// square beside it), round sockets, a vent grille and a plate.
function rackFace(words, plated, sockets) {
  return (pen, w, h) => {
    pen.fillStyle = COLOURS.white;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#A9AAA4';
    pen.lineWidth = Math.max(2, w * 0.006);
    pen.strokeRect(w * 0.01, h * 0.01, w * 0.98, h * 0.98);
    pen.fillStyle = '#9C9D97';
    const step = Math.min(w, h) * 0.06;
    for (let y = step; y < h - step / 2; y += step) {
      for (const x of [w * 0.03, w * 0.97]) {
        pen.beginPath();
        pen.arc(x, y, Math.max(1.5, Math.min(w, h) * 0.008), 0, TAU);
        pen.fill();
      }
    }
    words.forEach(([word, u, v, size], i) => {
      const tall = h * size;
      pen.font = fitFont(pen, word, w * 0.48, Math.round(tall * 0.66), FACE, 700, 1);
      pen.letterSpacing = '1px';
      const wide = Math.min(w * 0.56, pen.measureText(word).width + tall * 0.8);
      pen.letterSpacing = '0px';
      pen.fillStyle = '#1C1E21';
      pen.fillRect(w * u - wide / 2, h * v - tall / 2, wide, tall);
      text(pen, word, w * u, h * v + tall * 0.24, { font: pen.font, color: '#F1F0EA', align: 'center', track: '1px' });
      if (i === 0) {
        pen.fillStyle = COLOURS.velcro;
        pen.fillRect(w * u + wide / 2 + tall * 0.4, h * v - tall / 2, tall, tall);
      }
    });
    const r = Math.min(w, h) * 0.06;
    for (const [u, v] of sockets) {
      pen.fillStyle = '#C9CBC6';
      pen.beginPath();
      pen.arc(w * u, h * v, r, 0, TAU);
      pen.fill();
      pen.strokeStyle = '#6E7176';
      pen.lineWidth = 3;
      pen.stroke();
    }
    pen.fillStyle = '#C9CBC6';
    for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.6, h * (0.52 + k * 0.035), w * 0.3, h * 0.014);
    if (plated) {
      const [kind, u, v] = plated;
      const ph = h * 0.1;
      const pw = Math.min(w * 0.42, ph * 3.2);
      pen.save();
      pen.translate(w * u - pw / 2, h * v - ph / 2);
      (kind === 'danger' ? danger('DANGER') : warning('WARNING'))(pen, pw, ph);
      pen.restore();
    }
  };
}

// A station's sloped desk: a grey panel in a cream surround with its groups ruled and captioned
// in white (27, 28). `groups` are [caption, from, to] along the desk (0 to 1), `marks` what is
// drawn on it: ['toggle' | 'guard' | 'well' | 'drum', at, 'caption' or 'caption|digits'].
function deskFace(groups, marks) {
  return (pen, w, h) => {
    pen.fillStyle = COLOURS.surround;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = COLOURS.panel;
    pen.fillRect(w * 0.006, h * 0.05, w * 0.988, h * 0.9);
    for (const [caption, from, to] of groups) {
      pen.strokeStyle = '#E8E8E2';
      pen.lineWidth = 2;
      pen.strokeRect(w * from + 4, h * 0.25, w * (to - from) - 8, h * 0.62);
      pen.font = fitFont(pen, caption, w * (to - from) - 24, Math.round(h * 0.13), FACE, 700, 2);
      const tw = pen.measureText(caption).width + 14;
      pen.fillStyle = COLOURS.panel;
      pen.fillRect(w * (from + to) / 2 - tw / 2, h * 0.17, tw, h * 0.16);
      text(pen, caption, w * (from + to) / 2, h * 0.29, { font: pen.font, color: '#F4F4EE', align: 'center', track: '2px' });
    }
    for (const [kind, at, words] of marks) {
      const [caption, digits] = words.split('|');
      const x = w * at;
      const y = h * 0.47;
      if (kind === 'toggle' || kind === 'guard') {
        pen.fillStyle = '#D9D9D3';
        pen.beginPath();
        pen.arc(x, y, h * 0.07, 0, TAU);
        pen.fill();
        if (kind === 'guard') {
          pen.strokeStyle = '#C8261E';
          pen.lineWidth = 3;
          pen.strokeRect(x - h * 0.11, y - h * 0.19, h * 0.22, h * 0.3);
        }
      } else if (kind === 'well') {
        pen.fillStyle = '#1F2226';
        pen.fillRect(x - h * 0.13, y - h * 0.11, h * 0.26, h * 0.22);
      } else if (kind === 'drum') {
        pen.fillStyle = '#16181B';
        pen.fillRect(x - h * 0.2, y - h * 0.1, h * 0.4, h * 0.2);
        text(pen, digits ?? '000', x, y + h * 0.06, { font: `700 ${Math.round(h * 0.15)}px ${FACE}`, color: '#F1F0EA', align: 'center', track: '3px' });
      }
      pen.font = fitFont(pen, caption, w * 0.066, Math.round(h * 0.1), FACE, 700, 1);
      text(pen, caption, x, h * 0.8, { font: pen.font, color: '#F4F4EE', align: 'center', track: '1px' });
    }
  };
}

// A dial (27): a white face with its ticks and red line, its name under it, black round it. The
// needle is its own mesh.
function dialFace(name) {
  return (pen, w, h) => {
    const r = w * 0.46;
    const [cx, cy] = [w / 2, w / 2];
    pen.fillStyle = '#1C1E21';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#ECEBE4';
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#1C1E21';
    for (let k = 0; k <= 10; k += 1) {
      const a = PI * 0.75 + (k / 10) * PI * 1.5;
      const inner = k % 5 === 0 ? 0.7 : 0.8;
      pen.lineWidth = k % 5 === 0 ? 3 : 1.5;
      pen.beginPath();
      pen.moveTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      pen.lineTo(cx + Math.cos(a) * r * inner, cy + Math.sin(a) * r * inner);
      pen.stroke();
    }
    pen.strokeStyle = '#C8261E';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.arc(cx, cy, r * 0.86, PI * 0.75 + PI * 1.5 * 0.85, PI * 0.75 + PI * 1.5);
    pen.stroke();
    text(pen, 'PC %', cx, cy + r * 0.5, { font: `700 ${Math.round(r * 0.22)}px ${FACE}`, color: '#3A3D42', align: 'center' });
    pen.font = fitFont(pen, name, w * 0.9, Math.round((h - w) * 0.7), FACE, 700, 1);
    text(pen, name, cx, w + (h - w) * 0.72, { font: pen.font, color: '#F1F0EA', align: 'center', track: '1px' });
  };
}

// The core level gauge's scale: a glass tube, ticked 0 to 100, its title over it. The lit fill is
// its own mesh, over the tube.
const TUBE = { u: [0.3, 0.5], v: [0.2, 0.92] };
function levelFace(pen, w, h) {
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, w, h);
  pen.font = fitFont(pen, 'CORE LEVEL', w * 0.9, Math.round(h * 0.075), FACE, 700, 2);
  text(pen, 'CORE LEVEL', w / 2, h * 0.11, { font: pen.font, color: INK.cyan, align: 'center', track: '2px' });
  pen.fillStyle = '#0B1A26';
  pen.fillRect(w * TUBE.u[0], h * TUBE.v[0], w * (TUBE.u[1] - TUBE.u[0]), h * (TUBE.v[1] - TUBE.v[0]));
  pen.strokeStyle = INK.dim;
  pen.lineWidth = 2;
  pen.strokeRect(w * TUBE.u[0] - 2, h * TUBE.v[0] - 2, w * (TUBE.u[1] - TUBE.u[0]) + 4, h * (TUBE.v[1] - TUBE.v[0]) + 4);
  for (let k = 0; k <= 10; k += 1) {
    const y = h * (TUBE.v[1] - (k / 10) * (TUBE.v[1] - TUBE.v[0]));
    pen.fillStyle = k >= 9 ? INK.red : INK.dim;
    pen.fillRect(w * 0.54, y - 1, w * (k % 5 === 0 ? 0.14 : 0.08), 2);
    if (k % 5 === 0) text(pen, `${k * 10}`, w * 0.94, y + h * 0.018, { font: `700 ${Math.round(h * 0.05)}px ${FACE}`, color: INK.caption, align: 'right' });
  }
}

// A bar on a screen, `k` full, in `color`.
function bar(pen, x, y, w, h, k, color) {
  pen.fillStyle = '#0E2231';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = color;
  pen.fillRect(x, y, w * clamp(k), h);
}

// The main engines' screen: the three bells in their triangle, lit by the burn, and each one's
// chamber pressure.
function enginesFace(now) {
  return (pen, w, h) => {
    const burn = now.engines > 0.02;
    const font = (k) => `700 ${Math.round(h * k)}px ${FACE}`;
    titled(pen, w, h, 'MAIN ENGINES');
    text(pen, burn ? 'BURN' : 'SAFED', w * 0.95, h * 0.13, { font: font(0.075), color: burn ? INK.violet : INK.green, align: 'right', track: '1px' });
    const [cx, cy, r] = [w * 0.22, h * 0.56, h * 0.11];
    const at = [[cx, cy - h * 0.15], [cx + w * 0.1, cy + h * 0.12], [cx - w * 0.1, cy + h * 0.12]];
    at.forEach(([x, y], i) => {
      pen.fillStyle = burn ? `rgba(201, 166, 255, ${0.25 + 0.75 * now.engines})` : '#13202B';
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.fill();
      pen.strokeStyle = INK.dim;
      pen.lineWidth = 2;
      pen.stroke();
      text(pen, `${i + 1}`, x, y + r * 0.4, { font: `700 ${Math.round(r * 1.1)}px ${FACE}`, color: burn ? '#0A0F18' : INK.caption, align: 'center' });
    });
    for (let i = 0; i < 3; i += 1) {
      const y = h * (0.3 + i * 0.17);
      const pc = Math.round(100 * clamp(now.engines * (1 - 0.02 * i)));
      text(pen, `ENG ${i + 1}`, w * 0.45, y + h * 0.06, { font: font(0.065), color: INK.caption });
      bar(pen, w * 0.6, y + h * 0.01, w * 0.22, h * 0.06, pc / 100, burn ? INK.violet : INK.dim);
      text(pen, `${pc}%`, w * 0.95, y + h * 0.06, { font: font(0.065), color: INK.caption, align: 'right' });
    }
    text(pen, burn ? 'GIMBAL FREE   THROTTLE UP' : 'GIMBAL LOCKED   ON BERTH', w * 0.05, h * 0.94, { font: font(0.055), color: INK.dim, track: '1px' });
  };
}

// The lift thrusters' screen: the belly from below, the spine and platters II and IV with the four
// nozzles under their hubs, and each nozzle's burn.
function liftersFace(now) {
  return (pen, w, h) => {
    const firing = now.lifters > 0.02;
    const font = (k) => `700 ${Math.round(h * k)}px ${FACE}`;
    titled(pen, w, h, 'LIFT THRUSTERS');
    text(pen, firing ? 'FIRING' : 'STOWED', w * 0.95, h * 0.13, { font: font(0.075), color: firing ? INK.amber : INK.green, align: 'right', track: '1px' });
    const y = h * 0.56;
    pen.fillStyle = '#1E3344';
    pen.fillRect(w * 0.05, y - h * 0.05, w * 0.36, h * 0.1);
    const nozzles = [];
    for (const [x, n] of [[w * 0.15, 'II'], [w * 0.31, 'IV']]) {
      pen.fillStyle = '#2A4357';
      pen.fillRect(x - w * 0.012, y - h * 0.28, w * 0.024, h * 0.56);
      text(pen, n, x, y - h * 0.3, { font: font(0.05), color: INK.dim, align: 'center' });
      for (const dy of [-1, 1]) nozzles.push([x, y + dy * h * 0.13]);
    }
    nozzles.forEach(([x, ny], i) => {
      pen.fillStyle = firing ? `rgba(255, 196, 107, ${0.3 + 0.7 * now.lifters})` : '#13202B';
      pen.beginPath();
      pen.arc(x, ny, h * 0.045, 0, TAU);
      pen.fill();
      pen.strokeStyle = INK.caption;
      pen.lineWidth = 1.5;
      pen.stroke();
      text(pen, `${i + 1}`, x + w * 0.04, ny + h * 0.02, { font: font(0.05), color: INK.dim, align: 'center' });
    });
    for (let i = 0; i < 4; i += 1) {
      const ry = h * (0.26 + i * 0.13);
      const k = Math.round(100 * now.lifters);
      text(pen, `LT ${i + 1}`, w * 0.47, ry + h * 0.055, { font: font(0.06), color: INK.caption });
      bar(pen, w * 0.6, ry + h * 0.01, w * 0.22, h * 0.055, k / 100, firing ? INK.amber : INK.dim);
      text(pen, `${k}%`, w * 0.95, ry + h * 0.055, { font: font(0.06), color: INK.caption, align: 'right' });
    }
    text(pen, 'CANT 20 DEG OUT   UNDER II AND IV', w * 0.05, h * 0.95, { font: font(0.05), color: INK.dim, track: '1px' });
  };
}

// The platters' screen: each platter's turn in rpm, those spun up flagged, and the core's level.
function plattersFace(now) {
  return (pen, w, h) => {
    const font = (k) => `700 ${Math.round(h * k)}px ${FACE}`;
    titled(pen, w, h, 'CORE  /  PLATTERS');
    text(pen, now.kick ? 'PULSE' : 'STEADY', w * 0.95, h * 0.13, { font: font(0.075), color: now.kick ? INK.violet : INK.green, align: 'right', track: '1px' });
    VOLUMES.forEach((n, i) => {
      const y = h * (0.23 + i * 0.112);
      const rpm = Math.round(now.rpm[i]);
      text(pen, n, w * 0.07, y + h * 0.065, { font: font(0.075), color: INK.cyan, align: 'center' });
      text(pen, `VOL ${n}`, w * 0.14, y + h * 0.062, { font: font(0.055), color: INK.dim });
      bar(pen, w * 0.32, y + h * 0.02, w * 0.36, h * 0.05, rpm / 30, now.asked[i] ? INK.violet : INK.cyan);
      text(pen, `${rpm} RPM`, w * 0.84, y + h * 0.065, { font: font(0.06), color: INK.caption, align: 'right' });
      if (now.asked[i]) text(pen, 'SPIN', w * 0.97, y + h * 0.065, { font: font(0.05), color: INK.violet, align: 'right' });
    });
    text(pen, 'CORE', w * 0.05, h * 0.94, { font: font(0.07), color: INK.cyan, track: '2px' });
    bar(pen, w * 0.22, h * 0.895, w * 0.5, h * 0.055, now.core, INK.violet);
    text(pen, `${Math.round(100 * now.core)}%`, w * 0.84, h * 0.94, { font: font(0.07), color: INK.caption, align: 'right' });
  };
}

// A platter key's lit face: its numeral on the core's colour.
function keyFace(n) {
  return (pen, w, h) => {
    pen.fillStyle = '#D9F7FF';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#5FB8D0';
    pen.lineWidth = Math.max(2, w * 0.06);
    pen.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
    pen.font = fitFont(pen, n, w * 0.8, Math.round(h * 0.6), FACE, 800, 1);
    text(pen, n, w / 2, h * 0.7, { font: pen.font, color: '#10303C', align: 'center' });
  };
}

// The hatch's latch plate: UNLATCH and LATCH either side of the lever's hub (22).
function latchFace(pen, w, h) {
  pen.fillStyle = '#C9CBC6';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.48, 0, TAU);
  pen.fill();
  pen.fillStyle = '#F4F4EE';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.4, 0, TAU);
  pen.fill();
  text(pen, 'UNLATCH', w / 2, h * 0.26, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: '#2B2E33', align: 'center' });
  text(pen, 'LATCH', w / 2, h * 0.84, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: '#2B2E33', align: 'center' });
}

// The hatch's WARNING plate (22): yellow with black corners and rule, the word and two lines.
function hatchWarning(pen, w, h) {
  pen.fillStyle = '#E7B416';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1E21';
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (x ? -1 : 1) * h * 0.35, y);
    pen.lineTo(x, y + (y ? -1 : 1) * h * 0.35);
    pen.fill();
  }
  pen.strokeStyle = '#1C1E21';
  pen.lineWidth = Math.max(2, h * 0.04);
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  pen.font = fitFont(pen, 'WARNING', w * 0.6, Math.round(h * 0.3), FACE, 800, 2);
  text(pen, 'WARNING', w / 2, h * 0.4, { font: pen.font, color: '#1C1E21', align: 'center', track: '2px' });
  ['EQUALIZE PRESSURE BEFORE UNLATCHING.', 'KEEP CLEAR OF THE CORE COLUMN.'].forEach((line, i) => {
    pen.font = fitFont(pen, line, w * 0.82, Math.round(h * 0.15), FACE, 700, 0);
    text(pen, line, w / 2, h * (0.63 + i * 0.19), { font: pen.font, color: '#1C1E21', align: 'center' });
  });
}

// A black plate with white lettering, each line made to fit inside the plate.
function tag(lines, { paper = '#1C1E21', ink = '#F1F0EA', weight = 700 } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = paper;
    pen.fillRect(0, 0, w, h);
    const tall = h / lines.length;
    lines.forEach((line, i) => {
      pen.font = fitFont(pen, line, w * 0.88, Math.round(tall * 0.62), FACE, weight, 1);
      text(pen, line, w / 2, tall * (i + 0.72), { font: pen.font, color: ink, align: 'center', track: '1px' });
    });
  };
}

// The core column's light as frame 13 shows it, across the glass: white-hot down the middle,
// blue-violet, deep blue at the glass.
function beamFace(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, 0);
  const stops = [[0, 'rgba(30, 38, 140, 0.62)'], [0.16, 'rgba(52, 58, 205, 0.8)'], [0.3, 'rgba(104, 84, 250, 0.92)'], [0.41, 'rgba(176, 160, 255, 1)'], [0.47, 'rgba(236, 232, 255, 1)']];
  for (const [k, colour] of stops) {
    shade.addColorStop(k, colour);
    shade.addColorStop(1 - k, colour);
  }
  shade.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// Light running down the column: bands of white, strongest down the middle and gone at the glass.
function flowFace(pen, w, h) {
  const bands = pen.createLinearGradient(0, 0, 0, h);
  bands.addColorStop(0, 'rgba(255, 255, 255, 0)');
  bands.addColorStop(0.35, 'rgba(255, 255, 255, 1)');
  bands.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  bands.addColorStop(0.62, 'rgba(255, 255, 255, 1)');
  bands.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = bands;
  pen.fillRect(0, 0, w, h);
  const across = pen.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, 'rgba(255, 255, 255, 0)');
  across.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  across.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.globalCompositeOperation = 'destination-in';
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// A breech's sight glass: the throat lit gold at its middle, dark at the rim (10).
function throatFace(pen, w, h) {
  const shade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  shade.addColorStop(0, '#FFFFFF');
  shade.addColorStop(0.35, '#F4D9A0');
  shade.addColorStop(0.75, '#9A6A3A');
  shade.addColorStop(1, '#2A1C12');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// The thrust structure's face on the aft bulkhead: grey tiles in a grid, each a slightly
// different grey, with dark seams and a fastener at each corner (10). Half a metre square.
function tileFace(pen, w, h) {
  const n = 2;
  const shades = ['#D2D4D6', '#C3C6C9', '#CBCDCF', '#BABDC1'];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = shades[(i + 2 * j) % shades.length];
      pen.fillRect((i * w) / n, (j * h) / n, w / n, h / n);
    }
  }
  pen.strokeStyle = '#55595F';
  pen.lineWidth = Math.max(2, w * 0.012);
  for (let k = 0; k <= n; k += 1) {
    pen.beginPath();
    pen.moveTo((k * w) / n, 0);
    pen.lineTo((k * w) / n, h);
    pen.moveTo(0, (k * h) / n);
    pen.lineTo(w, (k * h) / n);
    pen.stroke();
  }
  pen.fillStyle = '#6E7176';
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      for (const [u, v] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) {
        pen.beginPath();
        pen.arc(((i + u) * w) / n, ((j + v) * h) / n, w * 0.008, 0, TAU);
        pen.fill();
      }
    }
  }
}

// The core level's fill: white at its top, blue-violet, deep blue at its foot (13).
function fillFace(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#FFFFFF');
  shade.addColorStop(0.35, '#B7A8FF');
  shade.addColorStop(0.75, '#5A4BE0');
  shade.addColorStop(1, '#22308F');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// The core's light on the deck round the column.
function poolFace(pen, w, h) {
  const shade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  shade.addColorStop(0, 'rgba(201, 194, 255, 1)');
  shade.addColorStop(0.45, 'rgba(117, 100, 255, 0.55)');
  shade.addColorStop(1, 'rgba(60, 75, 214, 0)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

///////////////
// The parts
///////////////

// The hatch bulkhead at z -8.0: on each face the lining's cream panels, a proud band round the
// lining, the surround round the opening with its fasteners, its dark seal, its lit edge, and a lit
// band round its outside that shows past the shut leaf down the aisle (35). The
// forward face, the jamb and the sill plate are the archive's (seen down the aisle); the aft face
// the core room's. Below the floor the faces run on out of sight, so nothing meets the floor's edge.
function bulkhead(zones, own) {
  const outline = section2d(F - 0.25);
  const lip = section2d(F - 0.2, LINING - 0.1);
  own.frame = basic(LAMPS.core, { fog: false });
  const z0 = (s) => H.z + s * WALL;
  const low = (a, b) => a[1] < F + 1e-3 && b[1] < F + 1e-3;
  for (const [zone, s] of [[zones.archive, 1], [zones.core, -1]]) {
    const into = { lining: bin(), rib: bin(), dark: bin(), rubber: bin() };
    const glow = bin();
    const side = { at: [0, 0, z0(s)], turn: [0, s > 0 ? 0 : PI, 0], skip: low };
    const z = z0(s);
    face(into.lining, lip, [opening(RIM)], z, s);
    face(into.rib, outline, [lip], z + s * 0.04, s);
    band(into.rib, lip, z, z + s * 0.04, false, low);
    moulding(into.rib, opening, [[RIM, 0], [RIM, PROUD], [0.012, PROUD]], { ...side, ease: 0.014 });
    moulding(into.rubber, opening, [[0.014, PROUD + 0.004], [0, PROUD + 0.004], [0, PROUD - 0.03]], { ...side, ease: 0.008 });
    face(glow, opening(0.035), [opening(0.014)], z + s * (PROUD + 0.002), s);
    face(glow, opening(RIM + 0.045), [opening(RIM)], z + s * 0.003, s);
    opening(RIM - 0.035, 5).forEach(([x, y], i) => {
      if (i % 2 === 0 && y > F + 0.05) bolt(into.dark, 0.011, 0.009, { at: [x, y, z + s * PROUD], turn: [s * (PI / 2), 0, 0] });
    });
    meshes(zone, into, fabric(), s > 0 ? 'core-hatch-fore' : 'core-hatch-aft');
    mesh(zone, glow, own.frame, `sp-core-hatch-frame-${s > 0 ? 'fore' : 'aft'}`);
  }
  const through = { rib: bin(), rail: bin(), dark: bin() };
  band(through.rib, opening(), H.z - WALL - PROUD + 0.03, H.z + WALL + PROUD - 0.03, false, low);
  plate(through.rail, [[-H.half, H.z - WALL - PROUD], [H.half, H.z - WALL - PROUD], [H.half, H.z + WALL + PROUD], [-H.half, H.z + WALL + PROUD]], F + 0.004);
  for (const dz of [-0.09, 0, 0.09]) cube(through.dark, 2 * H.half - 0.12, 0.004, 0.02, 0, F + 0.007, H.z + dz);
  meshes(zones.archive, through, surfaces(), 'core-hatch-jamb');
}

// The leaf: built about its hinge on the starboard edge of the surround's aft face, in the
// archive's zone. A grey hatch with round corners and a dark seal round its edge, a round window
// in a bolted bezel through it, two stiffening ribs a face, and on each face a lever on its hub;
// forward a latch plate, the WARNING plate and the pressure valve, aft the hatch's name and a
// DANGER plate. Its hinge knuckles stay on the surround.
function leaf(zone, own) {
  const group = new THREE.Group();
  group.position.set(HINGE[0], F, HINGE[1]);
  zone.add(group);
  const { w, h, thick, foot } = LEAF;
  const t = thick / 2;
  const shape = (g) => rounded(-g, w + g, foot - g, h + g, 0.22 + g, 0.08 + g, 18, 8);
  const win = { at: [w * 0.5, 1.3], r: 0.08 };
  const hole = ring(win.r, win.at);
  const into = { rib: bin(), dark: bin(), steel: bin(), rubber: bin() };
  moulding(into.rubber, shape, [[-0.012, -t], [0, -t], [0, t], [-0.012, t]], { ease: 0.012 });
  band(into.dark, hole, -t, t);
  for (const s of [1, -1]) {
    face(into.rib, shape(-0.012), [hole], s * t, s);
    const turn = [s * (PI / 2), 0, 0];
    absorb(into.dark, turned([[win.r + 0.045, 0], [win.r + 0.045, 0.014], [win.r, 0.014]], { ease: 0.007, steps: 2, sides: 56 }), { at: [...win.at, s * t], turn });
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU;
      bolt(into.steel, 0.008, 0.006, { at: [win.at[0] + Math.cos(a) * (win.r + 0.023), win.at[1] + Math.sin(a) * (win.r + 0.023), s * (t + 0.014)], turn });
    }
    for (const y of [0.55, 1.82]) cube(into.rib, w - 0.3, 0.035, 0.024, w / 2, y, s * (t + 0.004), [s > 0 ? '-w' : '+w']);
  }
  absorb(into.dark, turned([[0.05, 0], [0.05, 0.05], [0, 0.05]], { sides: 28 }), { at: [0.36, 0.42, t], turn: [PI / 2, 0, 0] });
  absorb(into.steel, turned([[0.04, 0], [0.035, 0.03], [0, 0.03]], { sides: 28 }), { at: [0.36, 0.42, t + 0.045], turn: [PI / 2, 0, 0] });
  meshes(group, into, fabric(), 'core-leaf');
  const glass = new THREE.Mesh(new THREE.CircleGeometry(win.r, 56), basic('#2A2450', { opacity: 0.55, side: THREE.DoubleSide }));
  glass.position.set(win.at[0], win.at[1], 0);
  group.add(glass);
  // A lever on each face, on its hub by the leaf's free edge: an arm toward the hinge with a grip
  // hanging from its end. Each turns about its hub when the lever is worked.
  own.levers = [1, -1].map((s) => {
    const hub = new THREE.Group();
    hub.position.set(w - 0.22, 1.0, s * (t + 0.03));
    group.add(hub);
    const arm = { steel: bin(), rubber: bin() };
    absorb(arm.steel, turned([[0.055, -0.02], [0.05, 0.02], [0, 0.02]], { sides: 28 }), { turn: [s * (PI / 2), 0, 0] });
    absorb(arm.steel, roundedBox(0.26, 0.032, 0.022, 0.01, 2), { at: [-0.13, 0, s * 0.025] });
    absorb(arm.rubber, new THREE.CapsuleGeometry(0.02, 0.1, 5, 16), { at: [-0.25, -0.06, s * 0.03] });
    meshes(hub, arm, fabric(), 'core-lever');
    return hub;
  });
  panel(group, 0.16, 0.16, latchFace, [w - 0.22, 1.0, t + 0.002], [0, 0, 1], [0, 1, 0], 900, { r: 0.0765, keep: [0.1532, 0.1532] });
  panel(group, 0.26, 0.095, hatchWarning, [0.42, 1.64, t + 0.004], [0, 0, 1], [0, 1, 0], 1400);
  panel(group, 0.36, 0.06, tag(['SP-09  AFT HATCH  /  CORE']), [w - 0.42, 1.64, -t - 0.004], [0, 0, -1], [0, 1, 0], 1200);
  panel(group, 0.18, 0.06, tag(['DANGER'], { paper: '#C8261E', ink: '#FFFFFF', weight: 800 }), [w - 0.42, 1.55, -t - 0.004], [0, 0, -1], [0, 1, 0], 1200);
  hitBox(group, 'sp-core-hatch', 0.45, 0.4, thick + 0.16, w - 0.3, 1.0, 0);
  own.leaf = group;
  const knuckles = { steel: bin() };
  for (const y of [0.35, 1.62]) {
    absorb(knuckles.steel, turned([[0, -0.1], [0.03, -0.1], [0.03, 0.1], [0, 0.1]], { sides: 18 }), { at: [HINGE[0], F + y, HINGE[1]] });
    cube(knuckles.steel, 0.09, 0.16, 0.03, HINGE[0] - 0.04, F + y, H.z - WALL - PROUD - 0.015);
  }
  meshes(zone, knuckles, surfaces(), 'core-hinge');
}

// The core column at [CX, CZ]: a bolted plinth ringed on the deck in yellow and black, a ribbed
// collar at each end of the glass, the housing at the crown that the conduit comes down into, the
// cage of ribs and hoops round the glass; inside it the bright rod and three shells of light,
// white to blue-violet to deep blue (13), two of them with bands running down; the glass itself
// with its seams; the light it pours on the deck; its halo.
function column(zone, own) {
  const into = { dark: bin(), steel: bin(), rib: bin(), rail: bin(), white: bin(), rubber: bin() };
  const at = (y) => [CX, y, CZ];
  absorb(into.dark, turned([[0.57, 0], [0.55, 0.14], [0, 0.14]], { ease: 0.025, steps: 3, sides: 96 }), { at: at(F) });
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    bolt(into.steel, 0.02, 0.018, { at: [CX + Math.sin(a) * 0.49, F + 0.14, CZ + Math.cos(a) * 0.49] });
  }
  for (const [y0, y1] of [[F + 0.14, GLASS[0]], [GLASS[1], GLASS[1] + 0.2]]) {
    absorb(into.steel, turned([[0, y0], [0.42, y0], [0.42, y1], [0, y1]], { ease: 0.014, steps: 2, sides: 96 }), { at: at(0) });
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * TAU;
      absorb(into.rubber, drawn(roundedBox(0.03, y1 - y0 - 0.02, 0.06, 0.011, 2), 0.1), { at: [CX + Math.sin(a) * 0.43, (y0 + y1) / 2, CZ + Math.cos(a) * 0.43], turn: [0, a, 0] });
    }
  }
  const top = GLASS[1] + 0.2;
  absorb(into.dark, turned([[0.355, top], [0.46, top], [0.5, CROWN + 0.06]], { ease: 0.02, steps: 2, sides: 96 }), { at: at(0) });
  absorb(into.white, turned([[0.46, -0.015], [0.505, -0.015], [0.505, 0.015], [0.46, 0.015]], { ease: 0.01, sides: 96 }), { at: at(top + 0.06) });
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU + PI / 8;
    const [x, z] = [CX + Math.sin(a) * (CR + 0.03), CZ + Math.cos(a) * (CR + 0.03)];
    rod(into.rib, [x, GLASS[0], z], [x, GLASS[1], z], 0.014, 14);
  }
  for (let k = 1; k <= 5; k += 1) absorb(into.rib, new THREE.TorusGeometry(CR + 0.03, 0.012, 8, 64), { at: at(GLASS[0] + ((GLASS[1] - GLASS[0]) * k) / 6), turn: [PI / 2, 0, 0] });
  const segs = 28;
  for (let i = 0; i < segs; i += 1) {
    const [a0, a1] = [(i / segs) * TAU, ((i + 1) / segs) * TAU];
    const pt = (a, r) => [CX + r * Math.sin(a), F + 0.004, CZ + r * Math.cos(a)];
    for (let k = 0; k < 3; k += 1) {
      const [b0, b1] = [k, k + 1].map((step) => a0 + ((a1 - a0) * step) / 3);
      quad(i % 2 ? into.dark : into.rail, [pt(b0, 0.6), pt(b1, 0.6), pt(b1, 0.7), pt(b0, 0.7)], [0, 1, 0]);
    }
  }
  meshes(zone, into, fabric(), 'core-column');
  // The conduit's light down the housing's forward face, bent round it, where it comes down out of the crown.
  const trough = bin();
  for (let k = -10; k < 10; k += 1) {
    const [[x0, z0], [x1, z1]] = [k, k + 1].map((i) => [CX + i * 0.02, CZ + Math.sqrt(0.503 ** 2 - (i * 0.02) ** 2)]);
    quad(trough, [[x0, top + 0.08, z0], [x1, top + 0.08, z1], [x1, CROWN - 0.04, z1], [x0, CROWN - 0.04, z0]], [0, 0, 1]);
  }
  own.trough = basic(LAMPS.core, { fog: false });
  mesh(zone, trough, own.trough, 'sp-core-trough');
  // Inside the glass: the bright rod, and the light graded across the column from white at the rod
  // to deep blue at the glass (13), on planes through the axis that turn to face the owner (idle),
  // the steady light first, the bands running down it over it, the glass last.
  const tall = GLASS[1] - GLASS[0];
  const mid = (GLASS[0] + GLASS[1]) / 2;
  own.rod = basic('#FFFFFF', { fog: false });
  const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, tall + 0.3, 20, 1, true), own.rod);
  heart.position.set(CX, mid, CZ);
  zone.add(heart);
  const flow = canvasTex(32, 128, flowFace);
  flow.wrapT = THREE.RepeatWrapping;
  flow.repeat.set(1, 3);
  own.beams = [
    new THREE.MeshBasicMaterial({ map: canvasTex(128, 8, beamFace), transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ map: flow, color: '#E4DCFF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }),
  ].map((material, i) => {
    const made = new THREE.Mesh(new THREE.PlaneGeometry(2 * CR - 0.01, tall), material);
    made.position.set(CX, mid, CZ);
    made.renderOrder = 1 + i;
    zone.add(made);
    return made;
  });
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(CR, CR, tall, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#B8C4FF', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.set(CX, mid, CZ);
  pane.renderOrder = 3;
  zone.add(pane);
  const seams = bin();
  for (const a of [PI / 2 - 0.5, -PI / 2 + 0.5, PI - 0.4, 0.4]) {
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const [ex, ez] = [sz * 0.006, -sx * 0.006];
    const r = CR + 0.002;
    quad(seams, [[CX + sx * r - ex, GLASS[0], CZ + sz * r - ez], [CX + sx * r + ex, GLASS[0], CZ + sz * r + ez], [CX + sx * r + ex, GLASS[1], CZ + sz * r + ez], [CX + sx * r - ex, GLASS[1], CZ + sz * r - ez]], [sx, 0, sz]);
  }
  mesh(zone, seams, basic('#E8F8FF', { opacity: 0.5, fog: false }), 'sp-core-seams');
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, poolFace), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  pool.rotation.x = -PI / 2;
  pool.position.set(CX, F + 0.008, CZ);
  zone.add(pool);
  own.pool = pool.material;
  own.halo = glow(zone, '#9C8CFF', 2.2, CX, F + 1.25, CZ, 0.3);
  hitBox(zone, 'sp-core-column', 1.0, CROWN - F, 1.0, CX, (F + CROWN) / 2, CZ);
}

// The aft bulkhead at AFT: its face, the dark thrust structure linking the three breeches, the
// breeches themselves (backing ring, bolted flange, ribbed drum with its manifolds, flattened dome,
// sight glass at its throat), their feed ducts into the bulkhead and the deck, the dials, the plates
// and the keep-clear stripe on the deck before them.
function breeches(zone, own) {
  const into = { dark: bin(), steel: bin(), rib: bin(), white: bin(), rail: bin() };
  const tiled = bin();
  face(tiled, section2d(F - 0.05), [], AFT, 1);
  const tiles = canvasTex(256, 256, tileFace);
  tiles.wrapS = THREE.RepeatWrapping;
  tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(2, 2);
  const plated = std('#FFFFFF', { rough: 0.6, metal: 0.25, flat: false });
  plated.map = tiles;
  mesh(zone, tiled, wear(plated, { ...WORN, grime: 0.35, set: 'metal', setScale: 0.5, setStrength: [1, 1.4, 1.2], mirror: 0.3 }), 'sp-core-thrust-plate');
  const beam = (a, b, wide = 0.09) => {
    const d = [b[0] - a[0], b[1] - a[1], 0];
    const l = Math.hypot(d[0], d[1]);
    block(into.dark, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, AFT + 0.03], [d, [-d[1], d[0], 0], [0, 0, 1]], [l / 2, wide / 2, 0.03], ['-w']);
  };
  const [hi, port, star] = BREECHES;
  beam(hi, port);
  beam(hi, star);
  beam(port, star);
  beam(port, [port[0] + 0.1, F]);
  beam(star, [star[0] - 0.1, F]);
  beam([0, hi[1]], [0, F + 2.3], 0.12);
  own.throat = new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, throatFace), color: THROAT, toneMapped: false, fog: false });
  const sight = bin();
  for (const [x, y, r, out] of BREECHES) {
    const c = (dz) => [x, y, AFT + dz];
    const out90 = { turn: [PI / 2, 0, 0] };
    absorb(into.dark, turned([[r + 0.06, 0], [r + 0.06, 0.05], [r - 0.02, 0.05]], { ease: 0.016, steps: 2, sides: 48 }), { at: c(0), ...out90 });
    absorb(into.steel, turned([[r, 0.05], [r, 0.1], [r - 0.08, 0.1]], { ease: 0.014, steps: 2, sides: 48 }), { at: c(0), ...out90 });
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * TAU;
      bolt(into.dark, 0.017, 0.018, { at: [x + Math.cos(a) * (r - 0.033), y + Math.sin(a) * (r - 0.033), AFT + 0.1], ...out90 });
    }
    const drum = r - 0.06;
    const deep = out - 0.1 - drum * 0.45;
    absorb(into.rib, new THREE.CylinderGeometry(drum, drum, deep, 48, 1, true), { at: c(0.1 + deep / 2), turn: [PI / 2, 0, 0] });
    for (const k of [0.3, 0.75]) absorb(into.dark, new THREE.TorusGeometry(drum + 0.006, 0.012, 6, 40), { at: c(0.1 + deep * k) });
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU + PI / 4;
      const [mx, my] = [x + Math.cos(a) * (drum + 0.012), y + Math.sin(a) * (drum + 0.012)];
      rod(into.dark, [mx, my, AFT + 0.1], [mx, my, AFT + 0.1 + deep], 0.012, 5);
    }
    absorb(into.steel, new THREE.SphereGeometry(drum, 48, 8, 0, TAU, 0, PI / 2), { at: c(0.1 + deep), turn: [PI / 2, 0, 0], scale: [1, 0.45, 1] });
    absorb(sight, new THREE.CircleGeometry(0.075, 32), { at: c(0.1 + deep + drum * 0.45 + 0.003) });
    absorb(into.steel, turned([[0.092, -0.02], [0.092, 0.012], [0.073, 0.012], [0.073, 0]], { ease: 0.007, sides: 32 }), { at: c(0.1 + deep + drum * 0.45), ...out90 });
  }
  for (const s of [1, -1]) {
    bent(into.white, [[s * 0.2, hi[1] + 0.12, AFT + 0.16], [s * 0.38, hi[1] + 0.12, AFT + 0.16], [s * 0.5, hi[1] + 0.02, AFT + 0.04]], 0.04);
    const [x, y, r] = s > 0 ? port : star;
    bent(into.white, [[x + s * (r - 0.12), y - 0.12, AFT + 0.18], [x + s * (r + 0.08), y - 0.22, AFT + 0.18], [x + s * (r + 0.12), F - 0.02, AFT + 0.12]], 0.045);
    bent(into.steel, [[x, y - r + 0.04, AFT + 0.12], [x - s * 0.05, F + 0.08, AFT + 0.16], [x - s * 0.08, F - 0.02, AFT + 0.16]], 0.02, 0.05, 10);
  }
  const half = halfAt(F) - 0.05;
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    const [x0, x1] = [-half + (2 * half * i) / stripes, -half + (2 * half * (i + 1)) / stripes];
    plate(i % 2 ? into.dark : into.rail, [[x0, -12.52], [x1, -12.52], [x1 + 0.04, -12.42], [x0 + 0.04, -12.42]], F + 0.005);
  }
  for (const [x, y] of DIALS) {
    framed(into.dark, 0.17, 0.215, 0.012, 0.014, { at: [x, y - 0.02, AFT + 0.001] });
    absorb(into.steel, turned([[0.087, 0], [0.087, 0.012], [0.077, 0.012]], { ease: 0.005, sides: 32 }), { at: [x, y, AFT + 0.003], turn: [PI / 2, 0, 0] });
  }
  meshes(zone, into, surfaces(), 'core-breeches');
  mesh(zone, sight, own.throat, 'sp-core-throats');
  const needle = basic('#C8261E', { fog: false });
  own.needles = DIALS.map(([x, y, name]) => {
    panel(zone, 0.17, 0.215, dialFace(name), [x, y - 0.02, AFT + 0.004], [0, 0, 1], [0, 1, 0], 700);
    const made = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.065).translate(0, 0.026, 0), needle);
    made.position.set(x, y, AFT + 0.008);
    zone.add(made);
    return made;
  });
  panel(zone, 0.5, 0.075, tag(['MAIN ENGINES  1  2  3']), [0, F + 0.66, AFT + 0.065], [0, 0, 1], [0, 1, 0], 700);
  panel(zone, 0.34, 0.11, tag(['THRUST STRUCTURE', 'NO STEP']), [0, F + 1.4, AFT + 0.065], [0, 0, 1], [0, 1, 0], 700);
}

// A station on side s (1 port, -1 starboard) from z -11.48 to -9.52: a white cabinet with its rack
// face and kick plate, the sloped grey desk, the upright of dark bezel the screens are set in with
// white cheeks at its ends, the hood with its lamp strip over them, and the station's name plate.
function station(zone, s, desk, front, name, marks, screens) {
  const into = { white: bin(), dark: bin(), lamp: bin(), surround: bin(), steel: bin(), red: bin() };
  const { z: zc, half } = STATION;
  cube(into.white, 0.78, 0.78, 2 * half, s * (0.82 + 0.39), F + 0.39, zc);
  cube(into.dark, 0.02, 0.08, 2 * half - 0.04, s * 0.815, F + 0.04, zc);
  const [u, n] = [slope(s), deskNormal(s)];
  const axes = [u, n, [0, 0, s]];
  absorb(into.surround, roundedBox(0.5, 0.05, 2 * half, 0.022, 3), { at: onDesk(s, zc, 0, -0.025), axes });
  // What stands out of the desk: toggles on their collars, red guards over the switches that want
  // one, and a frame round each lamp's or key's well and each counter.
  for (const [kind, k] of marks) {
    const at = onDesk(s, alongZ(s, k), WELL, 0.002);
    if (kind === 'toggle') {
      absorb(into.steel, turned([[0.024, 0], [0.024, 0.008], [0.01, 0.008], [0.008, 0.016], [0, 0.016]], { ease: 0.004, sides: 16 }), { at, axes });
      absorb(into.steel, new THREE.CapsuleGeometry(0.0065, 0.04, 3, 8).translate(0, 0.026, 0).rotateZ(-0.45), { at, axes });
    } else if (kind === 'guard') {
      absorb(into.red, roundedBox(0.09, 0.034, 0.05, 0.012, 2), { at: onDesk(s, alongZ(s, k), WELL + 0.008, 0.01), axes });
    } else {
      // The frame's own x runs along the desk, its z off it.
      const [w, h] = kind === 'drum' ? [0.196, 0.098] : [0.094, 0.082];
      framed(into.dark, w, h, 0.01, 0.01, { at, axes: [[0, 0, s], u, n] });
    }
  }
  // A dark frame round each screen on the upright.
  for (const [w, h, z] of screens) framed(into.dark, w, h, 0.024, 0.022, { at: [s * 1.2195, F + 1.32, z], turn: [0, -s * (PI / 2), 0] });
  cube(into.dark, 0.05, 0.74, 2 * half, s * 1.245, F + 1.34, zc);
  absorb(into.white, roundedBox(0.2, 0.035, 2 * half, 0.015, 2), { at: [s * 1.16, F + 1.725, zc] });
  quad(into.lamp, [[s * 1.07, F + 1.706, zc - half + 0.05], [s * 1.07, F + 1.706, zc + half - 0.05], [s * 1.12, F + 1.706, zc + half - 0.05], [s * 1.12, F + 1.706, zc - half + 0.05]], [0, -1, 0]);
  for (const z of [zc - half, zc + half]) cube(into.white, 0.06, 0.8, 0.04, s * 1.2, F + 1.33, z);
  meshes(zone, into, { ...surfaces(), red: std('#B8231B', { rough: 0.45, metal: 0.3 }) }, `core-station-${s > 0 ? 'port' : 'star'}`);
  panel(zone, 2 * half - 0.02, 0.49, desk, onDesk(s, zc, 0, 0.002), n, u, 300, { keep: [2 * half - 0.05, 0.452] });
  panel(zone, 2 * half - 0.04, 0.66, front, [s * 0.818, F + 0.43, zc], [-s, 0, 0], [0, 1, 0], 600);
  panel(zone, 1.6, 0.05, tag([name]), [s * 1.216, F + 1.665, zc], [-s, 0, 0], [0, 1, 0], 600);
}

// A rack face on side s forward of the station, from z -9.35 to -8.25 (37): the face, its frame
// and cheeks back to the lining, its round connectors standing out of it, and on port the coolant
// isolation valve's red handwheel.
function rack(zone, s, draw, sockets, wheel = false) {
  const into = { rib: bin(), steel: bin(), dark: bin() };
  const [zc, w, y0, y1, x] = [-8.8, 1.1, F + 0.08, F + 1.42, 1.3];
  for (const z of [zc - w / 2, zc + w / 2]) cube(into.rib, 0.25, y1 - y0, 0.03, s * (x + 0.125), (y0 + y1) / 2, z);
  cube(into.rib, 0.25, 0.03, w, s * (x + 0.125), y1, zc);
  cube(into.rib, 0.25, 0.08, w, s * (x + 0.125), F + 0.04, zc);
  for (const [u, v] of sockets) {
    const at = [s * (x - 0.025), y1 - v * (y1 - y0), zc + (u - 0.5) * w * s];
    absorb(into.steel, turned([[0.046, -0.025], [0.046, -0.008], [0.036, -0.008], [0.036, 0.025], [0.026, 0.025]], { ease: 0.005, sides: 18 }), { at, turn: [0, 0, s * (PI / 2)] });
    absorb(into.dark, turned([[0.027, -0.02], [0.027, 0.022], [0, 0.022]], { ease: 0.004, sides: 16 }), { at, turn: [0, 0, s * (PI / 2)] });
  }
  if (wheel) {
    const at = [s * (x - 0.06), y1 - 0.75 * (y1 - y0), zc + 0.25 * w * s];
    const hub = [at[0] - s * 0.05, at[1], at[2]];
    absorb(into.dark, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 20), { at, turn: [0, 0, PI / 2] });
    const red = { red: bin() };
    absorb(red.red, new THREE.TorusGeometry(0.08, 0.012, 8, 40), { at: hub, turn: [0, PI / 2, 0] });
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * TAU;
      rod(red.red, hub, [hub[0], hub[1] + Math.sin(a) * 0.08, hub[2] + Math.cos(a) * 0.08], 0.008, 10);
    }
    absorb(red.red, turned([[0.024, -0.012], [0.024, 0.014], [0, 0.014]], { ease: 0.006, sides: 16 }), { at: hub, turn: [0, 0, s * (PI / 2)] });
    meshes(zone, red, { red: std('#B8231B', { rough: 0.45, metal: 0.3 }) }, 'core-valve');
  }
  framed(into.rib, w - 0.07, y1 - y0 - 0.03, 0.016, 0.014, { at: [s * (x - 0.001), (y0 + y1) / 2, zc], turn: [0, -s * (PI / 2), 0] });
  meshes(zone, into, surfaces(), `core-rack-${s > 0 ? 'port' : 'star'}`);
  panel(zone, w - 0.04, y1 - y0, draw, [s * x, (y0 + y1) / 2, zc], [-s, 0, 0], [0, 1, 0], 600);
}

// The room's fittings: the cable trays along both upper walls on their brackets, and the green and
// blue status lamps on the stations and racks (35).
function fittings(zone, own) {
  const into = { steel: bin(), dark: bin(), white: bin() };
  for (const s of [1, -1]) {
    for (const [k, dy] of [[0, 1.86], [1, 1.93], [2, 2.0]]) {
      const y = F + dy;
      const x = s * (halfAt(y) - 0.07);
      rod(k === 1 ? into.white : into.dark, [x, y, -12.5], [x, y, H.z - WALL - 0.02], 0.022, 6);
    }
    for (let z = -12.2; z < -8.3; z += 0.8) cube(into.steel, 0.16, 0.025, 0.04, s * (halfAt(F + 1.83) - 0.08), F + 1.83, z);
  }
  meshes(zone, into, surfaces(), 'core-trays');
  const green = bin();
  const blue = bin();
  const dot = (heap, x, y, z, s) => bolt(heap, 0.012, 0.006, { at: [x, y, z], turn: [0, 0, s * (PI / 2)] });
  for (const s of [1, -1]) {
    for (let k = 0; k < 4; k += 1) dot(k % 2 ? blue : green, s * 1.217, F + 1.12 + k * 0.1, s > 0 ? -11.43 : -11.3, s);
    for (let k = 0; k < 5; k += 1) dot(k % 3 ? green : blue, s * 1.296, F + 1.32, -8.5 - k * 0.05, s);
  }
  own.green = basic(LAMPS.green, { fog: false });
  mesh(zone, green, own.green, 'sp-core-green');
  mesh(zone, blue, basic(LAMPS.blue, { fog: false }), 'sp-core-blue');
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const zone = zones.core;
  const own = { t: null, ajar: 0, held: false, force: false, count: -1, pulsed: -1, press: Array(5).fill(0), rpm: Array(5).fill(0), spin: null, next: 0, level: 0.3 };
  // The stretch of spine from the aft bulkhead to the hatch, and the conduit along its crown from
  // the hatch to the column's housing.
  section(zone, AFT, H.z - WALL, { crown: false });
  const crown = { rib: bin(), core: bin() };
  conduit(crown, CZ + 0.45, H.z - WALL);
  own.conduit = basic(LAMPS.core, { fog: false });
  meshes(zone, crown, { rib: surfaces().rib, core: own.conduit }, 'core-crown');
  bulkhead(zones, own);
  leaf(zones.archive, own);
  column(zone, own);
  breeches(zone, own);
  // The propulsion station (port) and the core station (starboard).
  const engineMarks = [['well', 0.1, 'ENG 1'], ['well', 0.18, 'ENG 2'], ['well', 0.26, 'ENG 3'], ['guard', 0.36, 'ARM'], ['well', 0.58, 'LT 1'], ['well', 0.66, 'LT 2'], ['well', 0.74, 'LT 3'], ['well', 0.82, 'LT 4'], ['toggle', 0.92, 'CANT']];
  const engineDesk = deskFace([['MAIN ENGINES', 0.02, 0.44], ['LIFT THRUSTERS', 0.5, 0.98]], engineMarks);
  const cabinet = [[0.14, 0.58], [0.3, 0.58], [0.46, 0.58]];
  station(zone, 1, engineDesk, rackFace([['PROPULSION  SP-09', 0.3, 0.12, 0.08], ['ENG BUS A', 0.3, 0.32, 0.07], ['LT BUS B', 0.72, 0.32, 0.07]], ['warning', 0.3, 0.86], cabinet), 'SP-09  PROPULSION        MAIN ENGINES 1-3  /  LIFT THRUSTERS 1-4', engineMarks, [[0.78, 0.5, -10.98], [0.78, 0.5, -10.06]]);
  const coreMarks = [['toggle', 0.08, 'FEED'], ['toggle', 0.16, 'BLEED'], ['guard', 0.24, 'TRIM'], ...KEYS.map(({ n, z }) => ['well', across(-1, z), `VOL ${n}`]), ['drum', 0.77, 'COUNT|037'], ['drum', 0.86, 'TRACK|112'], ['guard', 0.94, 'LOCK']];
  const coreDesk = deskFace([['CORE FEED', 0.02, 0.3], ['PLATTER SELECT', 0.32, 0.68], ['INDEX', 0.7, 0.98]], coreMarks);
  station(zone, -1, coreDesk, rackFace([['CORE STATION  SP-09', 0.3, 0.12, 0.08], ['PLATTER DRIVE', 0.3, 0.32, 0.07], ['CORE BUS C', 0.72, 0.32, 0.07]], ['danger', 0.3, 0.86], cabinet), 'SP-09  CORE STATION        PLATTER SELECT  /  CORE LEVEL', coreMarks, [[0.84, 0.5, -10.0], [0.36, 0.56, -10.88]]);
  // The engine and lift lamps in their wells on the port desk.
  const eng = bin();
  const lift = bin();
  const lit = (heap, k) => {
    const [u, n] = [slope(1), deskNormal(1)];
    const c = onDesk(1, alongZ(1, k), WELL, 0.004);
    absorb(heap, roundedBox(0.048, 0.012, 0.066, 0.005, 1), { at: c, axes: [u, n, [0, 0, 1]] });
  };
  for (const k of [0.1, 0.18, 0.26]) lit(eng, k);
  for (const k of [0.58, 0.66, 0.74, 0.82]) lit(lift, k);
  own.engLamp = basic(LAMPS.amber, { fog: false });
  own.liftLamp = basic(LAMPS.amber, { fog: false });
  mesh(zone, eng, own.engLamp, 'sp-core-eng-lamps');
  mesh(zone, lift, own.liftLamp, 'sp-core-lift-lamps');
  // PLATTER SELECT: five lit keys in their wells on the starboard desk, I to V left to right.
  const keyBodies = { dark: bin() };
  const [u, n] = [slope(-1), deskNormal(-1)];
  own.keys = KEYS.map(({ n: numeral, z }, i) => {
    const c = onDesk(-1, z, WELL, 0.014);
    absorb(keyBodies.dark, roundedBox(0.084, 0.028, 0.084, 0.009, 2), { at: c, axes: [u, n, [0, 0, -1]] });
    const top = panel(zone, 0.07, 0.07, keyFace(numeral), [c[0] + n[0] * 0.0155, c[1] + n[1] * 0.0155, c[2]], n, u, 900, { lit: true, r: 0.011 });
    top.userData.rest = top.position.clone();
    hitBox(zone, `sp-core-key-${i + 1}`, 0.1, 0.08, 0.12, c[0], c[1] + 0.02, c[2]);
    return top;
  });
  own.normal = new THREE.Vector3(...n);
  meshes(zone, keyBodies, surfaces(), 'core-keys');
  // The screens: the main engines and the lift thrusters on the port upright, the platters on the
  // starboard; the core level gauge beside them with its fill.
  const now = { engines: 0, lifters: 0, core: 0.3, kick: false, rpm: own.rpm, asked: Array(5).fill(false) };
  own.screens = [
    [screen(zone, 0.78, 0.5, enginesFace(now), [1.218, F + 1.32, -10.98], -PI / 2), enginesFace],
    [screen(zone, 0.78, 0.5, liftersFace(now), [1.218, F + 1.32, -10.06], -PI / 2), liftersFace],
    [screen(zone, 0.84, 0.5, plattersFace(now), [-1.218, F + 1.32, -10.0], PI / 2), plattersFace],
  ];
  const gauge = { w: 0.36, h: 0.56, at: [-1.218, F + 1.32, -10.88] };
  screen(zone, gauge.w, gauge.h, levelFace, gauge.at, PI / 2);
  const tube = { w: gauge.w * (TUBE.u[1] - TUBE.u[0]) - 0.012, h: gauge.h * (TUBE.v[1] - TUBE.v[0]) - 0.012 };
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(tube.w, tube.h).translate(0, tube.h / 2, 0), new THREE.MeshBasicMaterial({ map: canvasTex(16, 128, fillFace), toneMapped: false, fog: false }));
  fill.rotation.y = PI / 2;
  fill.position.set(gauge.at[0] + 0.003, gauge.at[1] + gauge.h / 2 - TUBE.v[1] * gauge.h + 0.006, gauge.at[2] + (0.5 - (TUBE.u[0] + TUBE.u[1]) / 2) * gauge.w);
  zone.add(fill);
  own.fill = fill;
  // The racks forward of the stations.
  const sockets = [[0.22, 0.56], [0.42, 0.56], [0.22, 0.72], [0.42, 0.72]];
  rack(zone, 1, rackFace([['CORE COOLANT', 0.5, 0.1, 0.06], ['ISOL VALVE', 0.25, 0.28, 0.045], ['LOOP A  LOOP B', 0.7, 0.4, 0.045]], ['warning', 0.5, 0.9], sockets), sockets, true);
  rack(zone, -1, rackFace([['CORE POWER', 0.5, 0.1, 0.06], ['BUS C  28 V', 0.3, 0.28, 0.045], ['PLATTER DRIVES', 0.65, 0.4, 0.045]], ['danger', 0.5, 0.9], sockets), sockets);
  fittings(zone, own);
  // The lights: white-violet at the column's head, dim and warm at the breeches.
  own.light = lamp(zone, LAYOUT.lamps.core[0], '#D4CCFF', { power: 5, distance: 7, lens: false });
  lamp(zone, LAYOUT.lamps.core[1], LAMPS.amber, { power: 1.1, distance: 3.2, lens: false });
  return own;
}

///////////////
// The controls
///////////////

// A platter key: it goes down and back as it is worked, and spins its platter up on the hull.
const select = (i) => (p, own) => {
  if (!own) return;
  if (own.t !== null) nudge(i, own.t);
  own.press[i] = Math.sin(clamp(p) * PI);
};

// The column, worked: the core pulses once (flight.js pulse).
function beat(p, own, state) {
  if (!own || own.t === null || state?.count === own.pulsed) return;
  own.pulsed = state?.count ?? own.pulsed;
  pulse(own.t);
}

// The hatch's lever: it turns down and back; an open leaf is shut by it until the owner comes to
// the hatch again, a shut one opened.
function latch(p, own, state) {
  if (!own) return;
  for (const hub of own.levers ?? []) hub.rotation.z = -0.9 * Math.sin(clamp(p) * PI);
  if (state?.count === own.count) return;
  own.count = state?.count ?? own.count;
  if (own.ajar > 0.5) [own.held, own.force] = [true, false];
  else [own.held, own.force] = [false, true];
}

const spinning = (own, i) => own?.t != null && own.t - ASKED.nudged[i] >= 0 && own.t - ASKED.nudged[i] < SPIN;

export const controls = [
  ...KEYS.map(({ n }, i) => ({
    id: `platter-${i + 1}`,
    part: `sp-core-key-${i + 1}`,
    kind: 'button',
    label: `Platter select ${n}`,
    tip: (own) => `Platter select ${n}: spin up platter ${n}, VOL ${n}, ${HOLDS[i]}${spinning(own, i) ? ' (spinning)' : ''}`,
    seconds: 0.5,
    move: select(i),
  })),
  { id: 'core', part: 'sp-core-column', kind: 'panel', label: 'Core column: pulse', tip: (own) => `Core column: pulse it (at ${Math.round(100 * (own?.level ?? 0.3))}%)`, seconds: 1.2, move: beat },
  { id: 'hatch', part: 'sp-core-hatch', kind: 'lever', label: 'Aft hatch', tip: (own) => (own?.ajar > 0.5 ? 'Aft hatch: open. The lever shuts it' : 'Aft hatch: shut. The lever opens it'), seconds: 0.9, move: latch },
];

///////////////
// Every frame aboard
///////////////

const WHITE = new THREE.Color('#FFFFFF');
const VIOLET = new THREE.Color('#F2E6FF');
const BLINK = new THREE.Color('#B9A8FF');

export function idle(t, own, drive = {}) {
  if (!own?.leaf) return;
  const dt = own.t === null ? 0 : clamp(t - own.t, 0, 0.1);
  own.t = t;
  const now = levels(drive, t);
  // The leaf: open for an owner in the core room or in the archive within REACH of it, shut
  // otherwise; shut by hand until they come within NEAR of it, opened by hand until they walk off.
  const f = drive.feet;
  const off = f ? Math.hypot(f.x, f.z - H.z) : Infinity;
  const zone = drive.zone;
  const auto = zone === 'core' || (zone === 'archive' && off < REACH);
  if (own.held && off < NEAR) own.held = false;
  if (own.force && !(zone === 'core' || (zone === 'archive' && off < REACH + 1.5))) own.force = false;
  const want = own.held ? 0 : own.force || auto ? 1 : 0;
  own.ajar = clamp(own.ajar + clamp(want - own.ajar, -dt / SWING, dt / SWING));
  own.leaf.rotation.y = OPEN * smooth(own.ajar);
  own.frame.color.set(LAMPS.core).multiplyScalar(0.75 + 0.25 * own.ajar);
  // The column: brighter with the core's level, its bands running down faster.
  const k = now.core;
  own.level = k;
  own.rod.color.set('#CFC8FF').lerp(WHITE, clamp(0.4 + k));
  const [beam, bands] = own.beams;
  if (f) for (const made of own.beams) made.rotation.y = Math.atan2(f.x - CX, f.z - CZ);
  beam.material.opacity = 0.7 + 0.3 * clamp(k * 1.4);
  beam.material.color.setScalar(0.72 + 0.28 * clamp(k * 1.4));
  bands.material.opacity = 0.25 + 0.6 * k;
  bands.material.map.offset.y = (bands.material.map.offset.y + dt * (0.15 + 0.9 * k)) % 1;
  own.pool.opacity = 0.35 + 0.65 * k;
  own.halo.material.opacity = 0.15 + 0.45 * k;
  own.light.intensity = 3 + 7 * k;
  own.trough.color.set(LAMPS.core).multiplyScalar(0.7 + 0.5 * k);
  own.conduit.color.set(LAMPS.core).multiplyScalar(0.7 + 0.5 * k);
  own.fill.scale.y = Math.max(0.02, k);
  // The breeches: the sight glasses from an ember to violet-white with the burn; the dials.
  const e = now.engines;
  own.throat.color.set(THROAT).lerp(VIOLET, clamp(e));
  own.needles.forEach((needle, i) => {
    const v = i < 3 ? 0.04 + 0.96 * e * (1 - 0.02 * i) + 0.006 * Math.sin(t * 3 + i) : k;
    needle.rotation.z = (0.75 - 1.5 * clamp(v)) * PI;
  });
  own.engLamp.color.set(e > 0.02 ? LAMPS.green : LAMPS.amber).multiplyScalar(e > 0.02 ? 1 : 0.6);
  own.liftLamp.color.set(now.lifters > 0.02 ? LAMPS.green : LAMPS.amber).multiplyScalar(now.lifters > 0.02 ? 1 : 0.6);
  own.green.color.set(LAMPS.green).multiplyScalar(0.75 + 0.25 * Math.sin(t * 2.1));
  // The keys: each lit, bright and blinking while its platter spins up; pressed in while worked.
  const asked = ASKED.nudged.map((_, i) => spinning(own, i));
  own.keys.forEach((top, i) => {
    if (asked[i]) top.material.color.copy(Math.sin(t * 10) > -0.3 ? WHITE : BLINK);
    else top.material.color.setScalar(0.86);
    top.position.copy(top.userData.rest).addScaledVector(own.normal, -0.008 * own.press[i]);
  });
  // The platters' turn, in rpm, from how far each turned since the last frame.
  if (own.spin && dt > 0) {
    now.spin.forEach((a, i) => {
      const turned = ((((a - own.spin[i]) % TAU) + TAU + PI) % TAU) - PI;
      own.rpm[i] += ((Math.abs(turned) / dt) * (60 / TAU) - own.rpm[i]) * clamp(dt * 4);
    });
  }
  own.spin = [...now.spin];
  // The screens, a few times a second.
  if (t >= own.next) {
    own.next = t + REFRESH;
    const shown = { ...now, kick: t - ASKED.pulsed >= 0 && t - ASKED.pulsed < 1.6, rpm: own.rpm, asked };
    for (const [made, draw] of own.screens) redraw(made, draw(shown));
  }
}

///////////////
// Outside
///////////////

// Nothing is hung round the hull while boarding: the core room is seen only from inside.
export function cockpit() {
  return {};
}
