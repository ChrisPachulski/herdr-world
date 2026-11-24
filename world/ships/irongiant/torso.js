// The Iron Giant's body: the chest yoke with its collar, the pauldrons and standing discs, the
// upright plates along the shoulder tops, the flank vents, the three bands, the riveted belly drum,
// the waist column, the hip axle with its finned drums, and the S. Built to plan.js CHEST, COLLAR,
// PAULDRON, DISC, PLATES, BANDS, BELLY, COLUMN, AXLE, HIP_DRUM and S_MARK (design.md 4.2): flat
// faceted plates, not a lathe.
import { THREE } from '../../../storyboard/rig.js';
import {
  CHEST, COLLAR, PAULDRON, DISC, PLATES, BANDS, BELLY, COLUMN, AXLE, HIP_DRUM, S_MARK, HIP, WAIST, ARM,
} from './plan.js';
import { PAL, domes, strip, ink, tube } from './kit.js';
import { steel, weld } from './skeleton.js';

const WAIST_Y = HIP + WAIST;                        // the waist joint in the hull: 9.15
const SHOULDER_Y = WAIST_Y + ARM[1];                // the shoulder joint in the hull: 12.65
const ROUND = 18;                                   // the facets of his round shapes
const lerp = (a, b, t) => a + (b - a) * t;
const toward = (x, y, z) => () => new THREE.Vector3(x, y, z);
const across = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

// Triangles as one flat-shaded geometry, each turned so it faces away from `ref` (or toward it,
// `outward` false).
function faces(list, ref, outward = true) {
  const at = [];
  const n = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const [p, q, r] of list) {
    a.set(...p);
    b.set(...q);
    c.set(...r);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    mid.copy(a).add(b).add(c).divideScalar(3).sub(new THREE.Vector3(...ref));
    at.push(...((n.dot(mid) >= 0) === outward ? [p, q, r] : [p, r, q]).flat());
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.computeVertexNormals();
  return shape;
}

// A band of quads between two rings of points, as triangles.
function loft(low, high) {
  const list = [];
  for (let i = 0; i < low.length; i += 1) {
    const j = (i + 1) % low.length;
    list.push([low[i], low[j], high[j]], [low[i], high[j], high[i]]);
  }
  return list;
}

function add(parent, shape, material, shadow = true) {
  const mesh = new THREE.Mesh(shape, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// The collar's notch across the front's top edge: as wide as the collar's opening at the top, its
// sides running in and down to a flat floor (03, 04, 07, 21, 43: the grille open across the chest's
// front under the jaw).
const NOTCH = COLLAR.half;
const FLAT = COLLAR.flat;                           // half the notch's flat floor
const FLOOR = CHEST.top - COLLAR.notch;             // the collar's floor and the notch's foot: 12.85
const PITCH = 0.25;                                 // the rivets' pitch along a plate's edge
// The upper plate's face is one flat plane across the whole front, leaning back as it rises: every
// point of the front of the upper plate, the notch's edge and the break included, lies on it, so
// the plate has no fold and the S lies flat on it.
const SLOPE = (CHEST.front[1] - CHEST.front[0]) / (CHEST.top - CHEST.break[0]);
const UPPER_AT = (y) => CHEST.front[0] + (CHEST.top - y) * SLOPE;

// The chest's outline at one level, thirteen points round it: the front middle first, then the
// notch's foot and its top corner, then each chamfered corner, and the notch's other corner and
// foot last. `mid` is the front middle's height, `y` the corners', `flat` and `notch` the heights
// at the notch's foot and corner (on the line from the middle to the corner, except at the top,
// where the notch is cut), and `zAt(y)` the front face's z at a height.
function ring(half, y, mid, zAt, flat = lerp(mid, y, FLAT / (half - CHEST.chamfer)), notch = lerp(mid, y, NOTCH / (half - CHEST.chamfer))) {
  const { back, chamfer: c } = CHEST;
  const f = (x, at) => [x, at, zAt(at)];
  return [
    f(0, mid), f(FLAT, flat), f(NOTCH, notch), f(half - c, y), [half, y, zAt(y) - c], [half, y, back + c], [half - c, y, back],
    [-(half - c), y, back], [-half, y, back + c], [-half, y, zAt(y) - c], f(-(half - c), y), f(-NOTCH, notch), f(-FLAT, flat),
  ];
}

// The break and the lower plates' foot across the front, how far forward the face stands at
// (x, y), and how far out the flank stands at height y.
const BREAK_AT = (x) => lerp(CHEST.break[1], CHEST.break[0], Math.min(1, Math.abs(x) / (CHEST.half[1] - CHEST.chamfer)));
const FOOT_AT = (x) => lerp(CHEST.bottom[1], CHEST.bottom[0], Math.min(1, Math.abs(x) / (CHEST.half[2] - CHEST.chamfer)));
function frontAt(x, y) {
  const split = BREAK_AT(x);
  if (y >= split) return UPPER_AT(y);
  const foot = FOOT_AT(x);
  return lerp(CHEST.front[2], UPPER_AT(split), (y - foot) / (split - foot));
}
function flankAt(y) {
  if (y >= CHEST.break[0]) return lerp(CHEST.half[1], CHEST.half[0], (y - CHEST.break[0]) / (CHEST.top - CHEST.break[0]));
  return lerp(CHEST.half[2], CHEST.half[1], (y - CHEST.bottom[0]) / (CHEST.break[0] - CHEST.bottom[0]));
}

// The chest: its plates as one group, which breathes (pose scales it front to back), welded and
// inked here because the hull's weld leaves the group alone.
function chest(parent, mats) {
  const group = new THREE.Group();
  const { top, half, front, back, chamfer: c } = CHEST;
  const upper = ring(half[0], top, FLOOR, UPPER_AT, FLOOR, top);
  const brk = ring(half[1], CHEST.break[0], CHEST.break[1], UPPER_AT);
  const foot = ring(half[2], CHEST.bottom[0], CHEST.bottom[1], () => front[2]);
  const n = upper.length;
  const ref = [0, 11.9, -0.1];
  add(group, faces(loft(brk, upper), ref), mats.hull);
  add(group, faces(loft(foot, brk), ref), mats.plate);
  const under = foot.reduce((sum, p) => [sum[0] + p[0] / n, sum[1] + p[1] / n, sum[2] + p[2] / n], [0, 0, 0]);
  add(group, faces(foot.map((p, i) => [p, foot[(i + 1) % n], under]), ref), mats.plate);
  // The flat top round the collar's opening: a U, open at the front where the notch is cut.
  const f = front[0];
  const h = half[0];
  const { back: cb } = COLLAR;
  const top2d = [[NOTCH, f], [h - c, f], [h, f - c], [h, back + c], [h - c, back], [-(h - c), back], [-h, back + c], [-h, f - c], [-(h - c), f], [-NOTCH, f], [-NOTCH, cb], [NOTCH, cb]];
  const outline = new THREE.Shape(top2d.map(([x, z]) => new THREE.Vector2(x, -z)));
  add(group, new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2).translate(0, top, 0), mats.hull);
  // The collar's well: its back and side walls, the floor, and the inside of the front under the
  // notch's sloping sides, all facing in; its front follows the plate's lean.
  const zf = UPPER_AT(FLOOR) - 0.01;
  const [lb, rb, rf, lf] = [[-NOTCH, cb], [NOTCH, cb], [NOTCH, f], [-NOTCH, f]];
  const hi = ([x, z]) => [x, top, z];
  const lo = ([x, z]) => [x, FLOOR, z === f ? zf : z];
  const well = [
    [hi(lb), hi(rb), lo(rb)], [hi(lb), lo(rb), lo(lb)],
    [hi(lb), hi(lf), lo(lf)], [hi(lb), lo(lf), lo(lb)],
    [hi(rb), hi(rf), lo(rf)], [hi(rb), lo(rf), lo(rb)],
    [lo(lb), lo(rb), lo(rf)], [lo(lb), lo(rf), lo(lf)],
    [[-NOTCH, top, f - 0.01], [-NOTCH, FLOOR, zf], [-FLAT, FLOOR, zf]],
    [[NOTCH, top, f - 0.01], [NOTCH, FLOOR, zf], [FLAT, FLOOR, zf]],
  ];
  add(group, faces(well, [0, (top + FLOOR) / 2, (cb + f) / 2], false), mats.dark, false);
  add(group, lip(), mats.plate);
  for (const mesh of group.children) mesh.geometry.translate(0, -WAIST_Y, 0);
  // Seams: ink lines down the front between the plates the film draws, across the top and down
  // the back.
  const seams = [];
  const line = (x0, y0, z0, x1, y1, z1) => seams.push(x0, y0 - WAIST_Y, z0, x1, y1 - WAIST_Y, z1);
  const seam = (x, y0, y1) => line(x, y0, frontAt(x, y0) + 0.006, x, y1, frontAt(x, y1) + 0.006);
  seam(0, CHEST.break[1] - 0.001, CHEST.bottom[1]);
  for (const side of [-1, 1]) {
    seam(side * NOTCH, top, BREAK_AT(NOTCH) + 0.001);
    seam(side * 0.95, BREAK_AT(0.95) - 0.001, FOOT_AT(0.95));
    seam(side * 1.75, BREAK_AT(1.75) - 0.001, FOOT_AT(1.75));
    for (const x of [1.72, 2.02]) line(side * x, top + 0.004, f - 0.02, side * x, top + 0.004, back + 0.02);
    line(side * NOTCH, top + 0.004, cb - 0.04, side * (h - c), top + 0.004, cb - 0.04);
    for (const x of [0.6, 1.5]) line(side * x, top - 0.02, back - 0.006, side * x, CHEST.bottom[0] + 0.05, back - 0.006);
  }
  line(-(half[1] - c), CHEST.break[0], back - 0.006, half[1] - c, CHEST.break[0], back - 0.006);
  const inked = new THREE.BufferGeometry();
  inked.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  group.add(new THREE.LineSegments(inked, new THREE.LineBasicMaterial({ color: PAL.ink })));
  parent.add(group);
  weld(group);
  ink(group, 28, (mesh) => mesh.material.userData.ink);
  return group;
}

// The raised border round the collar's notch on the upper plate: a flat bar along its floor and up
// each sloping side, standing proud of the plate's face (03, 25, 43).
function lip() {
  const [wide, proud] = COLLAR.lip;
  const edge = [[-NOTCH - 0.06, CHEST.top], [-FLAT, FLOOR], [FLAT, FLOOR], [NOTCH + 0.06, CHEST.top]];
  const at = [];
  for (let i = 0; i < 3; i += 1) {
    const [p, q] = [edge[i], edge[i + 1]];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const [nx, ny] = [uy * wide, -ux * wide];       // across the bar, away from the opening
    const [a, b] = [[p[0] - ux * wide, p[1] - uy * wide], [q[0] + ux * wide, q[1] + uy * wide]];
    const outline = [a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]];
    const on = (up) => outline.map(([x, y]) => [x, Math.min(y, CHEST.top), UPPER_AT(Math.min(y, CHEST.top)) + up]);
    const [low, high] = [on(-0.01), on(proud)];
    const middle = high.reduce((sum, v) => sum.map((s, k) => s + v[k] / 4), [0, 0, -proud]);
    at.push(...faces([...loft(low, high), [high[0], high[1], high[2]], [high[0], high[2], high[3]]], middle).attributes.position.array);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.computeVertexNormals();
  return shape;
}

// The chest's rivets, a row along every plate edge at PITCH (25, 03, 21): round heads of two bands
// under the top edge, over the break's outer ends and along the top's front edge, where the owner comes close;
// six-sided heads along the top's back edge, either side of the break, along the lower plates' foot, down the seams, on the
// flanks and round the back.
function chestRivets(parent, own) {
  const free = (x, y) => Math.hypot(x - S_MARK.at[0], y - S_MARK.at[1]) > S_MARK.ring + 0.08;
  const onFront = (list) => list.filter(([x, y]) => free(x, y)).map(([x, y]) => [x, y - WAIST_Y, frontAt(x, y)]);
  const row = (from, to, yAt) => across(from, to, PITCH).map((x) => [x, yAt(x)]);
  const sides = (from, to, yAt) => [...row(-to, -from, yAt), ...row(from, to, yAt)];
  const column = (x, from, to) => across(from, to, PITCH).map((y) => [x, y]);
  domes(parent, own.rivet, onFront([...sides(NOTCH + 0.2, 2.0, () => CHEST.top - 0.12), ...sides(1.5, 2.0, (x) => BREAK_AT(x) + 0.12)]), 0.05, toward(0, 0.13, 1), 2, 0.02);
  const { top, back } = CHEST;
  const edge = (z) => [-1, 1].flatMap((side) => across(NOTCH + 0.15, 2.05, PITCH).map((x) => [side * x, top - WAIST_Y, z]));
  domes(parent, own.rivet, edge(CHEST.front[0] - 0.12), 0.045, toward(0, 1, 0), 2, 0.02);
  domes(parent, own.pip, edge(back + 0.12), 0.045, toward(0, 1, 0), 0, 0.02);
  const low = [...row(-1.0, 1.0, (x) => BREAK_AT(x) + 0.12), ...row(-2.0, 2.0, (x) => BREAK_AT(x) - 0.12), ...row(-1.75, 1.75, (x) => FOOT_AT(x) + 0.12)];
  for (const side of [-1, 1]) {
    low.push(...column(side * (NOTCH + 0.2), BREAK_AT(NOTCH) + 0.3, top - 0.35));
    for (const x of [0.95, 1.75]) low.push(...column(side * (x + 0.1), FOOT_AT(x) + 0.32, BREAK_AT(x) - 0.3));
  }
  domes(parent, own.pip, onFront(low), 0.045, toward(0, -0.2, 1), 0, 0.02);
  const far = [];
  for (const side of [-1, 1]) {
    for (const z of [0.8]) {
      for (const y of [10.6, 11.1]) far.push([side * flankAt(y), y - WAIST_Y, z]);
    }
  }
  domes(parent, own.pip, far, 0.05, (p) => new THREE.Vector3(Math.sign(p.x), -0.15, 0), 0, 0.02);
  const behind = [...across(-2.0, 2.0, 0.4).map((x) => [x, top - 0.14]), ...across(-1.2, 1.2, 0.6).map((x) => [x, CHEST.bottom[0] + 0.14])];
  domes(parent, own.pip, behind.map(([x, y]) => [x, y - WAIST_Y, back]), 0.05, toward(0, 0, -1), 0, 0.02);
}

// A prism of `outline` ([x, y] across the shoulder) on the side `side`, standing front to back
// over `z`.
function prism(outline, side, [z0, z1]) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(side * x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}

// An upright plate of the shoulder: a flat slab, thick in x, round topped.
function upright() {
  const { thick, long, tall } = PLATES;
  const half = long / 2;
  const edge = tall * 0.7;
  const outline = new THREE.Shape();
  outline.moveTo(-half, -0.02);
  outline.lineTo(half, -0.02);
  outline.lineTo(half, edge);
  outline.quadraticCurveTo(0, 2 * tall - edge, -half, edge);
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 6 })
    .rotateY(-Math.PI / 2).translate(thick / 2, 0, 0);
}

// Everything on a shoulder's cap: the shell and its layer over the rounded cap, the standing disc
// with its dark faces, the upright plates, the rivets along the shell's front edges, the vents.
function shoulder(cap, side, mats, own) {
  const group = steel(cap);
  const at = (shape) => shape.translate(-side * ARM[0], -SHOULDER_Y, 0);
  add(group, at(prism(PAULDRON.shell, side, PAULDRON.z)), mats.hull);
  add(group, at(prism(PAULDRON.layer, side, PAULDRON.layerZ)), mats.plate);
  const { at: [cx, cy], r } = PAULDRON.cap;
  const round = new THREE.CylinderGeometry(r, r, PAULDRON.z[1] - PAULDRON.z[0] - 0.12, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  add(group, at(round.translate(side * cx, cy, (PAULDRON.z[0] + PAULDRON.z[1]) / 2)), own.round);
  const disc = new THREE.CylinderGeometry(DISC.r, DISC.r, DISC.thick, 20).rotateZ(Math.PI / 2);
  add(group, at(disc.translate(side * DISC.x, DISC.y, DISC.z)), own.round);
  for (const face of [-1, 1]) {
    const inlay = new THREE.CircleGeometry(DISC.r * 0.84, 16).rotateY(face * Math.PI / 2);
    add(group, at(inlay.translate(side * DISC.x + face * (DISC.thick / 2 + 0.004), DISC.y, DISC.z)), own.roundDark, false);
  }
  for (const x of PLATES.at) add(group, at(upright().translate(side * x, CHEST.top, PLATES.z)), mats.plate);
  // Rivets along the shell's front: its top edge and down its outer side.
  const [a, b, c] = PAULDRON.shell;
  const along = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
  const heads = [...[0.15, 0.4, 0.65, 0.9].map((k) => along(a, b, k)), ...[0.35, 0.7].map((k) => along(b, c, k))]
    .map(([x, y]) => [x, y - 0.1])
    .concat(across(12.25, 13.0, PITCH).map((y) => [3.62, y]));
  domes(group, own.pip, heads.map(([x, y]) => [side * x - side * ARM[0], y - SHOULDER_Y, PAULDRON.z[1]]), 0.05, toward(0, 0, 1), 0, 0.02);
  const { count, low, high, z } = CHEST.vents;
  const pitch = (high - low) / count;
  for (let i = 0; i < count; i += 1) {
    const y = low + pitch * (i + 0.5);
    const slat = new THREE.BoxGeometry(0.06, pitch * 0.55, z[1] - z[0]).translate(side * (flankAt(y) + 0.02), y, (z[0] + z[1]) / 2);
    add(group, at(slat), mats.dark, false);
  }
}

// The collar's furnishings in the waist's frame: seven upright bars across the V at the front,
// each with a pin, seen from in front and below through the V; and thin close-set teeth round the
// rim of its sides and back, each a wedge standing up off the top.
function collar(group, mats, own) {
  const span = 2 * NOTCH - 0.3;
  const xs = across(-span / 2, span / 2, span / (COLLAR.bars - 1));
  const z = CHEST.front[0] - 0.16;
  const high = CHEST.top - 0.04;
  for (const x of xs) {
    add(group, new THREE.BoxGeometry(0.12, high - FLOOR, 0.1).translate(x, (high + FLOOR) / 2 - WAIST_Y, z), mats.plate, false);
  }
  domes(group, own.stud, xs.map((x) => [x, high - 0.12 - WAIST_Y, z + 0.05]), 0.035, toward(0, 0, 1), 1, 0);
  const [long, tall, thick] = COLLAR.tooth;
  const spots = [];
  for (const side of [-1, 1]) {
    for (const along of across(COLLAR.back + 0.12, CHEST.front[0] - 0.2, COLLAR.pitch)) spots.push([side * (NOTCH + thick / 2 + 0.01), along, 0]);
  }
  for (const x of across(-NOTCH + 0.1, NOTCH - 0.1, COLLAR.pitch)) spots.push([x, COLLAR.back - thick / 2 - 0.01, 1]);
  const list = [];
  const y0 = CHEST.top - WAIST_Y - 0.01;
  for (const [x, zz, across0] of spots) {
    // Along the rim: z on the sides, x on the back. A wedge: its foot `long` by `thick`, its ridge
    // half as long, `tall` up.
    const p = (u, v, up) => (across0 ? [x + u, y0 + up, zz + v] : [x + v, y0 + up, zz + u]);
    const [l, t] = [long / 2, thick / 2];
    const [fl, fr, bl, br, rl, rr] = [p(-l, t, 0), p(l, t, 0), p(-l, -t, 0), p(l, -t, 0), p(-l / 2, 0, tall), p(l / 2, 0, tall)];
    const ref = p(0, 0, tall * 0.3);
    const tooth = [[fl, fr, rr], [fl, rr, rl], [bl, br, rr], [bl, rr, rl], [fl, bl, rl], [fr, br, rr]];
    list.push(...tooth.map((tri) => ({ tri, ref })));
  }
  const at = [];
  for (const { tri, ref } of list) at.push(...faces([tri], ref).attributes.position.array);
  const teeth = new THREE.BufferGeometry();
  teeth.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  teeth.computeVertexNormals();
  add(group, teeth, mats.plate, false);
}

// The neck of bands, and the belly pot with its bowl bottom and its rivets, on the waist.
function belly(group, own) {
  const { count, low, high, r } = BANDS;
  const radius = (y) => lerp(r[0], r[1], (y - low) / (high - low));
  const pitch = (high - low) / count;
  const thick = pitch * 0.72;
  const tubeAt = (y0, y1, extra, material) => tube(group, radius(y1) + extra, radius(y0) + extra, y1 - y0, material, (y0 + y1) / 2 - WAIST_Y, ROUND);
  for (let i = 0; i < count; i += 1) {
    const y0 = low + i * pitch;
    tubeAt(y0, y0 + thick, 0, own.roundDark);
    if (i < count - 1) tubeAt(y0 + thick, y0 + pitch, 0.04, own.round);
  }
  tube(group, 1.4, 1.4, 0.1, own.roundDark, BELLY.high + 0.03 - WAIST_Y, 16);
  const wall = (BELLY.bowl + BELLY.high) / 2 - WAIST_Y;
  tube(group, BELLY.r, BELLY.r, BELLY.high - BELLY.bowl, own.round, wall, ROUND);
  tube(group, BELLY.r, BELLY.foot, BELLY.bowl - BELLY.low, own.round, (BELLY.low + BELLY.bowl) / 2 - WAIST_Y, ROUND);
  for (const y of [BELLY.bowl + 0.04, BELLY.high - 0.04]) tube(group, BELLY.r + 0.03, BELLY.r + 0.03, 0.08, own.roundPlate, y - WAIST_Y, ROUND);
  const rivets = Array.from({ length: BELLY.rivets }, (_, i) => {
    const a = (i / BELLY.rivets) * Math.PI * 2;
    return [(BELLY.r + 0.03) * Math.sin(a), BELLY.high - 0.16 - WAIST_Y, (BELLY.r + 0.03) * Math.cos(a)];
  });
  domes(group, own.stud, rivets, 0.055, (p) => new THREE.Vector3(p.x, 0, p.z), 1, 0.02);
}

// The S: a dark red strip bent into an S inside a grey ring, lying on the upper plate in the middle
// of the chest, tilted back with the plate's one flat face and sunk into it, standing only a few
// centimetres proud all the way round.
function mark(group, own) {
  const [x0, y0] = S_MARK.at;
  const badge = new THREE.Group();
  badge.position.set(x0, y0 - WAIST_Y, frontAt(x0, y0));
  badge.rotation.x = -Math.atan(SLOPE);
  group.add(badge);
  const path = [[0.44, 0.86], [0.2, 0.99], [-0.2, 0.97], [-0.43, 0.8], [-0.35, 0.61], [-0.04, 0.52], [0.3, 0.43], [0.45, 0.24], [0.27, 0.04], [-0.12, 0.0], [-0.46, 0.13]];
  const wide = (S_MARK.ring - S_MARK.band) * 1.1;
  const at = ([u, v]) => new THREE.Vector3(u * wide, (v - 0.5) * S_MARK.tall, -0.01);
  const letter = new THREE.Mesh(strip(path.map(at), toward(0, 0, 1), S_MARK.strip, S_MARK.proud + 0.02, 2), own.sRed);
  letter.name = 'ig-s-mark';
  letter.castShadow = true;
  badge.add(letter);
  const band = new THREE.Shape();
  band.absarc(0, 0, S_MARK.ring, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, S_MARK.ring - S_MARK.band, 0, Math.PI * 2, true);
  band.holes.push(hole);
  const plate = new THREE.ExtrudeGeometry(band, { depth: S_MARK.proud + 0.03, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.03);
  const ringMesh = new THREE.Mesh(plate, own.sRing);
  ringMesh.name = 'ig-s-ring';
  ringMesh.castShadow = true;
  badge.add(ringMesh);
}

// The waist column, its skirt under the belly drum, the hip axle and the finned drums, on the
// pelvis.
function hips(group, mats, own) {
  const y = (v) => v - HIP;
  tube(group, COLUMN.r, COLUMN.r, COLUMN.high - COLUMN.low, own.roundPlate, y((COLUMN.low + COLUMN.high) / 2), 16);
  tube(group, 1.0, 1.0, 0.2, own.round, y(BELLY.low - 0.1), ROUND);
  tube(group, 0.85, 0.85, 0.2, own.roundPlate, y(BELLY.low - 0.3), 16);
  tube(group, COLUMN.r + 0.06, COLUMN.r + 0.06, 0.12, own.roundDark, y(COLUMN.low + 0.06), 16);
  const heads = Array.from({ length: COLUMN.rivets }, (_, i) => [0, y(7.75 + i * 0.3), COLUMN.r + 0.02]);
  domes(group, own.rivet, heads, 0.05, toward(0, 0, 1), 2, 0.02);
  add(group, new THREE.CylinderGeometry(AXLE.r, AXLE.r, HIP_DRUM.x * 2, 12).rotateZ(Math.PI / 2), own.roundDark);
  for (const side of [-1, 1]) {
    const x = side * HIP_DRUM.x;
    add(group, new THREE.CylinderGeometry(HIP_DRUM.r, HIP_DRUM.r, HIP_DRUM.wide, 16).rotateZ(Math.PI / 2).translate(x, 0, 0), own.round);
    for (const edge of [-1, 1]) {
      const flange = new THREE.CylinderGeometry(HIP_DRUM.r + 0.05, HIP_DRUM.r + 0.05, 0.06, 12).rotateZ(Math.PI / 2);
      add(group, flange.translate(x + edge * (HIP_DRUM.wide / 2 - 0.03), 0, 0), own.roundPlate);
    }
    for (let i = 0; i < HIP_DRUM.fins; i += 1) {
      const a = (i / HIP_DRUM.fins) * Math.PI * 2;
      const fin = new THREE.BoxGeometry(HIP_DRUM.wide - 0.12, 0.1, 0.09).rotateX(a);
      add(group, fin.translate(x, (HIP_DRUM.r + 0.04) * Math.cos(a), (HIP_DRUM.r + 0.04) * Math.sin(a)), mats.plate);
    }
  }
}

// The body, on b.pelvis, b.waist and each shoulder's cap. `mats` as head.js has it.
export function build(b, mats) {
  const waist = steel(b.waist);
  b.chest = chest(waist, mats);
  collar(waist, mats, mats);
  chestRivets(waist, mats);
  belly(waist, mats);
  mark(waist, mats);
  hips(steel(b.pelvis), mats, mats);
  shoulder(b.arms.right.cap, -1, mats, mats);
  shoulder(b.arms.left.cap, 1, mats, mats);
}
