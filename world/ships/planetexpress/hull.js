// The Planet Express ship's hull, built at three quarters of true size on the shape in shape.js, as
// the frames of the show draw it (refs/planetexpress/board.md; design.md gives each frame). One fat
// lifting body in mint green, a flattened ellipse in section that closes forward to a wide drooping
// duck-bill nose and tapers aft to the cream engine bell; the red stripe round its waist, wrapping
// the nose and running aft to the bell (03, 13, 15); the window strip of three panes in a raised
// green frame on top of the nose (08, 13); six rimmed portholes a side high on the shoulder (06,
// 11); aft of them on each flank the cream hatch panel in the side door's outline, with black rungs
// over and under the stripe (01, 06, 11), and the long cream grille of eight louvres (01, 02); on the
// spine the turret, a domed collar with a blue bubble, an antenna and a short fat gun cocked up and
// forward (01, 05, 11), the top hatch with its bubble lid (10) and the vent, panel and three black
// fins aft of it (09); the long low swept main fin in teal with the company's roundel tilted on both
// faces and a red spike at its tip (01, 05, 14); the two lower fins, thick boots that leave the belly
// through bolted cream root rings and end in cream collars and red spikes on the deck (01, 05, 06,
// 12); the cream bell, its face a disc of twenty round nozzle tubes in rings that burn blue-white
// (06, 07, 44, 45); under the belly the squared fairing, the outlined bay door and two round plates
// (04, 12); and two short cream struts on dish feet (05, 06). The look is the show's: flat bands of
// light and shade (cel) and a dark outline (ink) round the body and the fins.
//
// The nose stair is the front landing leg (15): it stands down from a slot in the belly under the
// nose, grey under a grey hood with green rails, and climbs aft up through the slot into a lit shaft
// to a pair of sliding doors at its head that open into the cargo hold. As the ship lifts the stair
// folds up into its head (leg) and two leaves hinged along the slot's sides swing down to close the
// belly (engine). doors(ajar) slides the door's leaves apart; engine(drive) sets the burn: dim on the
// berth, blue-white as it lifts with plumes at full burn, the dark matter flash as the universe
// starts to move.
import { THREE, std, basic, box, cyl, glow, sign, place, canvasTex } from '../../../storyboard/rig.js';
import { between, leg, hinge } from '../stock.js';
import { PAL, SOURCE, FACE, batch, barMatrix, ribbed, cel, ink, smoothNormals } from './kit.js';
import { flash, SECONDS } from './darkmatter.js';

// The dark matter burn, the flight effect seen through the windows (interior.flight.create), and
// the light its flash throws into the rooms.
export { create, shine } from './darkmatter.js';

///////////////
// The shape
///////////////

// The shape (the profile, the decks, the stair, the doors, the window strip, the portholes, the
// hatch panel and the stance) is shape.js's; this file builds the hull on it.
export * from './shape.js';
import { C, ZN, ZT, BELLY, WIN, LOW, STAIR, OPENING, SHAFT, DOOR, PORTS, AIRLOCK, STRUTS, TIPS, PIVOT, belly, half, stripeY, normalAt, onSkin, bellyAt, roofAt, angleAt, winAt, portAt, stairY } from './shape.js';

const LEAF = { travel: 0.58, open: [0, 0.55] };     // how far each door leaf slides, and over what share of ajar
const BODY = { rows: 40, around: 32, ink: [20, 18] };   // the body's sections and points round each; the outline's
const LINE = 0.045;                                 // the ink outline's width
// The skin's paint, held at the frames' own colours whatever lights the hull (01, 03, 08, 43): the
// lit mint over the stripe, brighter where it faces up, and the darker cel band under it.
const SKIN = { lit: '#5AE080', top: '#61F38C', shade: SOURCE.hullShade };
const LIFT = { pitch: (50 * Math.PI) / 180, up: [0, 0.35], down: [0.75, 1], burn: [0, 0.4] };   // the nose-up take-off (42, 43): over how much of the gear's fold it pitches up, levels, and spools to full burn
const STRIPE = { half: 0.175, proud: 0.075, rows: 36 };   // the stripe's half height, how proud of the skin, sections a side
// The main fin's outline side on, [z, y]: its root inside the spine from over the grille's front
// (01, 02, 14) to over the bell, the leading edge rising steeply and then running long and nearly
// level to a narrow rounded tip well astern of the bell, the trailing edge curving down to the bell
// (01, 05). Thick at the root, thin at the tip.
const MAIN_FIN = [[-1.55, 5.55], [-1.8, 6.3], [-2.5, 6.98], [-3.5, 7.62], [-4.5, 8.02], [-5.5, 8.27], [-7.6, 8.42], [-9.8, 8.52], [-11.3, 8.6], [-11.78, 8.58], [-11.88, 8.44], [-11.78, 8.28], [-11.0, 8.14], [-10.0, 7.76], [-8.9, 7.4], [-8.0, 7.12], [-7.35, 6.72], [-6.95, 6.2], [-6.65, 5.5], [-6.4, 5.2], [-4.0, 5.3]];
const MAIN_THICK = (z) => 0.34 - 0.21 * Math.min(1, Math.max(0, (-1.8 - z) / 10));   // its thickness along it
const MAIN_TIP = { collar: [-11.72, -11.94], y: 8.44, r: 0.19, spike: -12.32 };     // the cream collar and the red spike
const LOGO = { z: -5.3, y: 7.05, size: 2.1, ppm: 200 };     // the roundel on each face
// A lower fin's outline side on, [z, y]: a thick boot, its root inside the lower flank, its front
// edge falling and turning aft into the sole, the sole running aft to a long tapering toe that ends in
// the collar, the toe's top and the heel rising back to the root (05, 01, 06).
const BOOT = [[0.35, 3.35], [0.28, 2.6], [0.08, 2.0], [-0.32, 1.42], [-0.9, 0.95], [-1.55, 0.6], [-2.4, 0.44], [-3.6, 0.37], [-4.8, 0.32], [-5.8, 0.27], [-6.38, 0.25], [-6.45, 0.41], [-6.38, 0.58], [-5.5, 0.68], [-4.65, 0.85], [-4.2, 1.12], [-4.25, 1.6], [-4.55, 2.15], [-4.95, 2.7], [-5.15, 3.35]];
const ROOT = { y: 2.9, z: [-5.45, 0.75], low: 2.1, high: 3.25, band: 0.16 };  // where a lower fin meets the skin, and its cream ring
const TOE = { z: [-6.3, -6.56], y: 0.41, r: 0.24, spike: 0.2 };    // a lower fin's cream collar and red spike, to the deck at TIPS
// The bell: its profile [r, z] from the face's rim to the neck inside the body's end, its axis over
// the deck and its face; the nozzle tubes in their rings ([radius, count]) round one in the middle,
// and how far they stand out of the face (06, 07, 44).
const BELL = { y: C + 0.07, profile: [[1.32, -8.42], [1.48, -8.16], [1.55, -7.72], [1.5, -7.12], [1.37, -6.56], [1.21, -6.12], [1.13, -5.84]], face: -8.32, disc: 1.34 };
const NOZZLES = { rings: [[0, 1], [0.55, 6], [1.02, 13]], r: 0.23, out: 0.42 };
// The grille on each aft flank over the stripe (01, 02), and the hatch panel at the airlock with the
// side door's outline round it (01, 06, 11) and the rungs under it, over and under the stripe.
const GRILLE = { z: [-4.95, -1.85], y: [4.3, 5.45], louvres: 8 };
const HATCH = { half: 0.32, y: [4.62, 5.7], door: [0.42, 4.5, 5.82], rungs: [4.42, 4.27, 4.12, 3.62, 3.47, 3.32, 3.17] };
const TURRET = { z: 3.75 };                          // the gun turret on the spine (01, 05, 11)
const SPINE = { vent: -0.95, panel: 0.0, band: 0.68, hatch: 1.45 };   // the vent, the panel with its three black fins, the red band, the top hatch (09, 10)
// Under the belly (04, 12): the squared fairing, the bay door's outline over the hold's bay (its
// half widths aft and forward), and the two round plates.
const FAIRING = { z: [-0.3, 1.4], half: 0.85, deep: 0.5 };
const BAY = { z: [1.55, 3.55], half: [0.75, 0.56] };
const PLATES = [[0.5, 4.4], [-0.55, -0.85]];

///////////////
// Shapes
///////////////

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);
const V = (p) => new THREE.Vector3(...p);
const IDENTITY = new THREE.Matrix4();

// The angle round the section at z where the skin stands at height y on its lower half, on the side
// of `side` (1 port, -1 starboard): angleAt's twin under the stripe.
function lowAt(z, y, side = 1) {
  const s = clamp((stripeY(z) - y) / belly(z));
  const a = -Math.asin(s ** (BELLY.n / 2));
  return side > 0 ? a : Math.PI - a;
}

// The angle round the section at z of the skin at height y on the side of `side`, over or under
// the stripe.
const sideAngle = (z, y, side = 1) => (y >= stripeY(z) ? angleAt(z, y, side) : lowAt(z, y, side));

// A point of the skin on a flank at z and height y, `lift` out along its normal, and the normal.
const flank = (z, y, side = 1, lift = 0) => onSkin(z, sideAngle(z, y, side), lift);
const flankNormal = (z, y, side = 1) => normalAt(z, sideAngle(z, y, side));

// A point of the skin on the top at x across and z along, and one under the belly.
const onTop = (x, z, lift = 0) => onSkin(z, angleAt(z, roofAt(x, z), x >= 0 ? 1 : -1), lift);
const onBelly = (x, z, lift = 0) => onSkin(z, lowAt(z, bellyAt(x, z), x >= 0 ? 1 : -1), lift);

// Away from the hull's middle line at a point, for turning a sheet laid on the skin to face out.
const away = (p) => new THREE.Vector3(p[0], p[1] - stripeY(p[2]), 0);

// A skin through rows of points, as a geometry. Its faces turn toward `out(p)` (a sheet laid on the
// hull faces away from its middle), so rows may run either way. `normals`, rows like `rows`, gives
// each point's normal; without it they are worked out from the faces.
function sheet(rows, out = away, normals = null) {
  const n = rows[0].length;
  const index = [];
  const a3 = new THREE.Vector3();
  const b3 = new THREE.Vector3();
  const c3 = new THREE.Vector3();
  const face = new THREE.Vector3();
  let lean = 0;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      const a = i * n + j;
      const c = a + n;
      index.push(a, a + 1, c, a + 1, c + 1, c);
      a3.set(...rows[i][j]);
      b3.set(...rows[i][j + 1]).sub(a3);
      c3.set(...rows[i + 1][j]).sub(a3);
      lean += face.crossVectors(b3, c3).dot(out(rows[i][j]));
    }
  }
  if (lean < 0) for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(index);
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flat(2), 3));
  else geometry.computeVertexNormals();
  return geometry;
}

// A skin through rows of points, as its own mesh in `parent`, facing out (in with `flip`).
export function skin(parent, rows, material, flip = false, shadow = false, normals = null) {
  const geometry = sheet(rows, flip ? (p) => away(p).negate() : away, normals);
  return place(parent, new THREE.Mesh(geometry, material), 0, 0, 0, shadow);
}

// A tube through points.
export function tube(parent, points, r, material, closed, segments = closed ? 48 : 10, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  return place(parent, new THREE.Mesh(new THREE.TubeGeometry(curve, segments, r, sides, closed), material), 0, 0, 0, false);
}

// A flat ribbon `wide` across through points on the skin, facing out: a seam, an outline.
function ribbon(points, wide, closed = false) {
  const list = closed ? [...points, points[0]] : points;
  const rows = list.map((p, k) => {
    const before = V(closed && k === 0 ? points[points.length - 1] : list[Math.max(0, k - 1)]);
    const after = V(closed && k === list.length - 1 ? points[1] : list[Math.min(list.length - 1, k + 1)]);
    const along = after.sub(before).normalize();
    const across = new THREE.Vector3().crossVectors(along, away(p).normalize()).normalize().multiplyScalar(wide / 2);
    return [V(p).add(across).toArray(), V(p).sub(across).toArray()];
  });
  return sheet(rows);
}

// A rounded rectangle in (u, v), corners of radius `round`, as `count` points round it.
function rounded(u0, u1, v0, v1, round, count = 24) {
  const out = [];
  const per = count / 4;
  const corners = [[u1 - round, v1 - round, 0], [u0 + round, v1 - round, Math.PI / 2], [u0 + round, v0 + round, Math.PI], [u1 - round, v0 + round, Math.PI * 1.5]];
  for (const [cu, cv, start] of corners) {
    for (let k = 0; k < per; k += 1) {
      const t = start + ((Math.PI / 2) * k) / (per - 1);
      out.push([cu + round * Math.cos(t), cv + round * Math.sin(t)]);
    }
  }
  return out;
}

// The matrix that sets a shape made round the origin onto the skin at p, its +y along the skin's
// normal n there, its +z toward the nose and its +x round the skin.
function onto(p, n) {
  const up = n.clone().normalize();
  const fore = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z);
  if (fore.lengthSq() < 1e-6) fore.set(0, 1, 0).addScaledVector(up, -up.y);
  fore.normalize();
  const side = new THREE.Vector3().crossVectors(up, fore);
  return new THREE.Matrix4().makeBasis(side, up, fore).setPosition(...p);
}

// A fin: the outline `profile` ([z, y] round it) extruded across, `wide(z, y)` thick, its middle at
// x = mid(z, y), on the side `side`, its edges rounded over. Returns the geometry, non-indexed, its
// faces out.
function finGeometry(profile, mid, wide, side = 1, round = 0.07) {
  const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: true, bevelThickness: 0.1, bevelSize: round, bevelSegments: 2, curveSegments: 1 });
  geometry.translate(0, 0, -0.5);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const z = at.getX(i);
    const y = at.getY(i);
    at.setXYZ(i, side * (mid(z, y) + at.getZ(i) * wide(z, y)), y, z);
  }
  // Trading the shape's x for z turns the faces in; mirroring to starboard turns them back out.
  if (side > 0) {
    for (let i = 0; i < at.count; i += 3) {
      const a = [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)];
      at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
      at.setXYZ(i + 2, ...a);
    }
  }
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  return geometry;
}

// The show's dark outline round a shape: an ink shell grown out of `geometry`, shaded smooth so it
// closes at the edges, added to `parent` on its own.
function outline(parent, geometry, width = LINE) {
  const carrier = new THREE.Mesh(smoothNormals(geometry.clone(), Math.PI));
  const shell = ink(carrier, width);
  carrier.remove(shell);
  parent.add(shell);
  return shell;
}

// The faces of a non-indexed geometry sorted in two, each shaded smooth: those whose normal leans
// toward `toward` by more than `cos`, and the rest.
function splitFaces(geometry, toward, cos) {
  const at = geometry.attributes.position.array;
  const lean = [[], []];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < at.length; i += 9) {
    a.fromArray(at, i);
    b.fromArray(at, i + 3).sub(a);
    c.fromArray(at, i + 6).sub(a);
    n.crossVectors(b, c).normalize();
    lean[n.dot(toward) > cos ? 0 : 1].push(...at.slice(i, i + 9));
  }
  return lean.map((list) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    return smoothNormals(g, 0.75);
  });
}

///////////////
// The body
///////////////

// The sections along the body, closer together toward the nose where it closes fastest.
function sections(count) {
  const zs = [];
  for (let i = 0; i <= count; i += 1) zs.push(ZT + (ZN - ZT) * (1 - (1 - i / count) ** 1.5));
  return zs;
}

// A section of the skin at z, from under the belly round by port, over the top and down by
// starboard, `count` points and their normals; with `cut`, it leaves out the slot under the nose.
function section(z, count, cut) {
  const w = half(z);
  const d = cut && w > OPENING.half ? Math.asin((OPENING.half / w) ** (BELLY.n / 2)) : 0;
  const from = -Math.PI / 2 + d;
  const to = Math.PI * 1.5 - d;
  const angles = Array.from({ length: count + 1 }, (_, j) => from + ((to - from) * j) / count);
  const points = angles.map((a) => onSkin(z, a));
  const normals = angles.map((a) => (z >= ZN - 1e-6 ? [0, 0, 1] : normalAt(z, a).toArray()));
  return { points, normals };
}

// The sections of a loft from `zs`, each with whether it leaves out the slot under the nose: the
// slot's ends taken twice, whole and cut, so the slot's edges are square. The skin and its ink
// outline both leave it out, so nothing hangs across the stair (15).
function slotted(zs) {
  const { z0, z1 } = OPENING;
  const rows = [];
  for (const z of zs.filter((z) => Math.abs(z - z0) > 0.05 && Math.abs(z - z1) > 0.05)) {
    if (z > z0 && rows.at(-1)?.[0] < z0) rows.push([z0, false], [z0, true]);
    if (z > z1 && rows.at(-1)?.[0] < z1) rows.push([z1, true], [z1, false]);
    rows.push([z, z > z0 && z < z1]);
  }
  return rows;
}

// Each point of a piece of the skin, how far over (+) or under (-) the stripe's line it is, for the
// paint's belly band (painted).
function banded(geometry) {
  const p = geometry.attributes.position;
  const band = new Float32Array(p.count);
  for (let i = 0; i < p.count; i += 1) band[i] = p.getY(i) - stripeY(p.getZ(i));
  geometry.setAttribute('band', new THREE.BufferAttribute(band, 1));
  return geometry;
}

// The skin's paint, the show's flat cel (SKIN): unlit, so the hangar's lamps and a sun behind it
// in orbit leave the frames' mint as it is; the band under the stripe in the belly's shade, cut
// sharp where the stripe's line crosses each face.
function painted() {
  const material = new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false });
  const tones = Object.fromEntries(Object.entries(SKIN).map(([k, v]) => [k, { value: new THREE.Color(v) }]));
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { skinLit: tones.lit, skinTop: tones.top, skinShade: tones.shade });
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float band;\nvarying float vBand;\nvarying float vUp;\nvoid main() {\n\tvBand = band;\n\tvUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 skinLit;\nuniform vec3 skinTop;\nuniform vec3 skinShade;\nvarying float vBand;\nvarying float vUp;\nvoid main() {')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vBand < 0.0 ? skinShade : mix( skinLit, skinTop, smoothstep( 0.35, 0.9, vUp ) ), opacity );');
  };
  material.customProgramCacheKey = () => 'pe-skin';
  return material;
}

// The body: one skin lofted from the shape's sections, from where the bell begins to the tip of the
// nose, shaded smooth by the true normals, with the slot for the stair cut out under the nose; the
// cap over its after end round the bell's neck; and its outline, an ink shell grown from a coarser
// loft of the same sections.
function body(g, shell) {
  const fine = slotted(sections(BODY.rows)).map(([z, cut]) => section(z, BODY.around, cut));
  const mesh = place(g, new THREE.Mesh(banded(sheet(fine.map((s) => s.points), away, fine.map((s) => s.normals))), shell), 0, 0, 0, true);
  const end = section(ZT, BODY.around, false).points;
  const cap = [];
  for (let j = 0; j < BODY.around; j += 1) cap.push(0, BELL.y, ZT, ...end[j + 1], ...end[j]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3));
  geometry.computeVertexNormals();
  place(g, new THREE.Mesh(banded(geometry), shell), 0, 0, 0, false);
  const [along, round] = BODY.ink;
  const coarse = slotted(sections(along)).map(([z, cut]) => section(z, round, cut));
  const loft = new THREE.Mesh(sheet(coarse.map((s) => s.points), away, coarse.map((s) => s.normals)));
  const shellInk = ink(loft, LINE);
  loft.remove(shellInk);
  g.add(shellInk);
  return mesh;
}

// The stripe round the waist: a band proud of the skin along the stripe's line, from the bell's neck
// along the port side, round the nose's lip and back along starboard, a half round in section (03,
// 13, 15), and its two ends against the bell closed.
function stripe(kit, red) {
  const path = [];
  const zs = [];
  for (let k = 0; k < STRIPE.rows; k += 1) zs.push(ZT + (ZN - ZT) * (1 - (1 - k / STRIPE.rows) ** 1.8));
  for (const z of zs) path.push({ p: onSkin(z, 0), n: normalAt(z, 0) });
  path.push({ p: [0, stripeY(ZN), ZN], n: new THREE.Vector3(0, 0, 1) });
  for (const z of [...zs].reverse()) path.push({ p: onSkin(z, Math.PI), n: normalAt(z, Math.PI) });
  const rows = path.map(({ p, n }) => {
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
    return Array.from({ length: 5 }, (_, j) => {
      const t = -Math.PI / 2 + (Math.PI * j) / 4;
      return V(p).addScaledVector(up, STRIPE.half * Math.sin(t)).addScaledVector(n, 0.012 + STRIPE.proud * Math.cos(t)).toArray();
    });
  });
  kit.put(sheet(rows), red, IDENTITY);
  for (const row of [rows[0], rows[rows.length - 1]]) {
    const middle = row[0].map((v, i) => (v + row[row.length - 1][i]) / 2);
    const fan = [];
    for (let j = 0; j < row.length - 1; j += 1) fan.push(middle, row[j], row[j + 1]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(fan.flat(), 3));
    geometry.computeVertexNormals();
    kit.put(geometry, red.both, IDENTITY);
  }
}

///////////////
// The fins
///////////////

// The main fin on the spine: long, low and swept, teal, outlined, cream riveted strips along its
// root, the roundel on both faces tilted as the fin carries it (01, 14), and a cream collar and a red
// spike at its tip.
function mainFin(g, kit, fins, cream, red) {
  const geometry = finGeometry(MAIN_FIN, () => 0, (z) => MAIN_THICK(z), 1, 0.07);
  const fin = place(g, new THREE.Mesh(smoothNormals(geometry, 0.75), fins), 0, 0, 0, true);
  outline(g, geometry);
  for (const side of [1, -1]) {
    const rows = [];
    for (let k = 0; k <= 10; k += 1) {
      const z = -1.55 - (4.4 * k) / 10;
      rows.push([0.2, 0.42].map((x) => onTop(side * x, z, 0.02)));
      const at = onTop(side * 0.31, z, 0.035);
      if (k % 2 === 0) kit.put(new THREE.CircleGeometry(0.035, 5).rotateX(-Math.PI / 2), cream.dark, onto(at, V(onTop(side * 0.31, z, 1)).sub(V(at))));
    }
    kit.put(sheet(rows), cream, IDENTITY);
  }
  const [c0, c1] = MAIN_TIP.collar;
  kit.put(new THREE.CylinderGeometry(MAIN_TIP.r, MAIN_TIP.r * 1.05, c0 - c1, 12).rotateX(Math.PI / 2), cream, new THREE.Matrix4().setPosition(0, MAIN_TIP.y, (c0 + c1) / 2));
  kit.put(new THREE.CylinderGeometry(0, MAIN_TIP.r * 0.85, 1, 12).rotateX(Math.PI / 2), red, barMatrix([0, MAIN_TIP.y, c1], [0, MAIN_TIP.y + 0.02, MAIN_TIP.spike]));
  for (const side of [1, -1]) {
    const x = side * (0.6 * MAIN_THICK(LOGO.z) + 0.016);
    sign(g, LOGO.size, LOGO.size, roundel(side > 0), { x, y: LOGO.y, z: LOGO.z, ry: side * (Math.PI / 2), transparent: true, ppm: LOGO.ppm });
  }
  return fin;
}

// The company's roundel as the fin carries it (01, 14): a black ring round a cream band, PLANET round
// its upper back and EXPRESS round its lower front, and in the middle a red disc that the company's
// ship crosses, green and outlined, nose up and forward, three speed lines trailing out past the
// ring. `mirror` draws it for the port face, where forward is to the left.
function roundel(mirror) {
  return (pen, w, h) => {
    const r = Math.min(w, h) * 0.47;
    const turn = mirror ? -1 : 1;
    pen.translate(w / 2, h / 2);
    const disc = (radius, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(0, 0, radius, 0, Math.PI * 2);
      pen.fill();
    };
    disc(r, SOURCE.ink);
    disc(r * 0.935, '#EFE6B8');
    disc(r * 0.625, SOURCE.ink);
    disc(r * 0.585, '#D3302A');
    pen.fillStyle = SOURCE.ink;
    pen.font = `900 ${Math.round(r * 0.24)}px ${FACE}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const round = (word, middle, over) => {
      const step = over ? 0.22 : 0.195;
      [...word].forEach((letter, k) => {
        const a = middle + (over ? 1 : -1) * (k - (word.length - 1) / 2) * step;
        pen.save();
        pen.translate(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        pen.rotate(a + (over ? Math.PI / 2 : -Math.PI / 2));
        pen.fillText(letter, 0, 0);
        pen.restore();
      });
    };
    round('PLANET', -Math.PI / 2 - turn * 0.6, true);
    round('EXPRESS', Math.PI / 2 - turn * 0.6, false);
    pen.save();
    pen.scale(turn, 1);
    pen.rotate(-0.6);
    pen.strokeStyle = SOURCE.ink;
    pen.lineCap = 'round';
    [-0.12, 0, 0.12].forEach((off, k) => {
      pen.lineWidth = r * (0.05 - k * 0.008);
      pen.beginPath();
      pen.moveTo(-r * 0.3, r * off);
      pen.lineTo(-r * (1.16 - Math.abs(off) * 1.2), r * off * 1.4);
      pen.stroke();
    });
    pen.beginPath();
    pen.moveTo(-r * 0.34, -r * 0.08);
    pen.quadraticCurveTo(r * 0.05, -r * 0.22, r * 0.4, -r * 0.13);
    pen.quadraticCurveTo(r * 0.6, -r * 0.06, r * 0.62, 0);
    pen.quadraticCurveTo(r * 0.6, r * 0.06, r * 0.4, r * 0.13);
    pen.quadraticCurveTo(r * 0.05, r * 0.22, -r * 0.34, r * 0.08);
    pen.closePath();
    for (const s of [-1, 1]) {
      pen.moveTo(-r * 0.02, s * r * 0.12);
      pen.lineTo(-r * 0.42, s * r * 0.4);
      pen.lineTo(-r * 0.3, s * r * 0.06);
      pen.closePath();
    }
    pen.fillStyle = '#4FD487';
    pen.fill();
    pen.lineWidth = r * 0.03;
    pen.stroke();
    pen.restore();
  };
}

// A lower fin on the side of `side`: a thick boot that leaves the lower flank through a bolted cream
// root ring, its outer face the lit teal and the rest the darker (01, 05, 06, 12); a cream collar
// round its toe and the red spike from it resting on the deck at the fin's tip in TIPS.
function lowerFin(g, kit, side, fins, faces, cream, red, bolt) {
  const thick = (z, y) => (0.45 + 0.17 * clamp((y - 1) / 1.5)) * (1 - 0.35 * clamp((-3.8 - z) / 2.6) * clamp((1.3 - y) / 0.5));
  const tipX = Math.abs(TIPS[0][0]);
  const rootX = (z) => flank(Math.max(z, ZT + 0.05), ROOT.y)[0] - 0.6 * thick(z, 3) - 0.03;
  const mid = (z, y) => {
    const s = smooth(clamp((ROOT.y - y) / (ROOT.y - 1)));
    return rootX(z) * (1 - s) + tipX * s;
  };
  const geometry = finGeometry(BOOT, mid, thick, side, 0.07);
  const [lit, rest] = splitFaces(geometry, new THREE.Vector3(side, -0.25, 0).normalize(), 0.5);
  place(g, new THREE.Mesh(lit, faces), 0, 0, 0, true);
  place(g, new THREE.Mesh(rest, fins), 0, 0, 0, true);
  outline(g, geometry);
  // The root ring: a cream flange on the skin round where the fin leaves it, raised at its inner
  // edge, bolted all round.
  const loop = (grow) => rounded(ROOT.z[0] - grow, ROOT.z[1] + grow, ROOT.low - grow, ROOT.high + grow, 0.45 + grow, 32);
  const close = (list) => [...list, list[0]];
  const inner = close(loop(0).map(([z, y]) => flank(z, y, side, 0.09)));
  const outer = close(loop(ROOT.band).map(([z, y]) => flank(z, y, side, 0.012)));
  const deep = close(loop(0).map(([z, y]) => flank(z, y, side, -0.08)));
  kit.put(sheet([outer, inner]), cream, IDENTITY);
  kit.put(sheet([inner, deep]), cream.both, IDENTITY);
  loop(ROOT.band / 2).forEach(([z, y], k) => {
    if (k % 2 === 0) kit.put(new THREE.CircleGeometry(0.05, 4).rotateX(-Math.PI / 2), bolt, onto(flank(z, y, side, 0.075), flankNormal(z, y, side)));
  });
  const x = side * tipX;
  const [c0, c1] = TOE.z;
  kit.put(new THREE.CylinderGeometry(TOE.r, TOE.r, c0 - c1, 12).rotateX(Math.PI / 2), cream, new THREE.Matrix4().setPosition(x, TOE.y, (c0 + c1) / 2));
  kit.put(new THREE.CylinderGeometry(0, TOE.spike, 1, 12).rotateX(Math.PI / 2), red, barMatrix([x, TOE.y, c1], [x, 0.03, TIPS[0][1]]));
}

///////////////
// The engine
///////////////

// The bell at the stern: cream, from a dark collar at the body's end, swelling to the rim of its face
// (44), the face a disc holding twenty fat round nozzle tubes in rings, pale outside and dark in the
// mouth (06, 07); each mouth is the burn, and the face between them glows blue with it (07, 45); the
// plumes that stream from them at full burn (44, 45) and the glow round the face.
function engineBell(g, kit, cream) {
  const face = cel('#B8C48C', { floor: 0.3 });
  const tubeMat = cel('#A9AE96', { floor: 0.3, side: THREE.DoubleSide });
  const rim = cel(SOURCE.rim, { floor: 0.3, side: THREE.DoubleSide });
  const lathe = new THREE.LatheGeometry(BELL.profile.map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2);
  kit.put(lathe, cream, new THREE.Matrix4().setPosition(0, BELL.y, 0));
  kit.put(new THREE.CylinderGeometry(1.18, 1.18, 0.16, 24, 1, true).rotateX(Math.PI / 2), cel('#2C5C44', { floor: 0.3, side: THREE.DoubleSide }), new THREE.Matrix4().setPosition(0, BELL.y, ZT - 0.04));
  kit.put(new THREE.CircleGeometry(BELL.disc, 24).rotateY(Math.PI), face, new THREE.Matrix4().setPosition(0, BELL.y, BELL.face));
  const mouths = [];
  for (const [ring, count] of NOZZLES.rings) {
    for (let k = 0; k < count; k += 1) {
      const a = (Math.PI * 2 * (k + 0.25)) / count;
      mouths.push([ring * Math.cos(a), BELL.y + ring * Math.sin(a)]);
    }
  }
  const z0 = BELL.face;
  const z1 = BELL.face - NOZZLES.out;
  const burn = batch();
  const burnMat = basic('#1A2A4A', { fog: false });
  for (const [x, y] of mouths) {
    kit.put(new THREE.CylinderGeometry(NOZZLES.r, NOZZLES.r * 1.04, NOZZLES.out, 10, 1, true).rotateX(Math.PI / 2), tubeMat, new THREE.Matrix4().setPosition(x, y, (z0 + z1) / 2));
    kit.put(new THREE.RingGeometry(NOZZLES.r * 0.68, NOZZLES.r * 1.06, 10).rotateY(Math.PI), rim, new THREE.Matrix4().setPosition(x, y, z1));
    burn.add(new THREE.CircleGeometry(NOZZLES.r * 0.7, 10).rotateY(Math.PI), burnMat, x, y, z1 + 0.03);
  }
  const [mouth] = burn.done(g);
  // The plumes: a cone from each mouth, stretched aft by the burn (engine).
  const plumes = new THREE.Group();
  plumes.position.set(0, 0, z1);
  g.add(plumes);
  const flame = batch();
  const plumeMat = basic('#6F8CFF', { additive: true, opacity: 0.85, fog: false });
  for (const [x, y] of mouths) flame.add(new THREE.CylinderGeometry(0.05, NOZZLES.r * 0.85, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), plumeMat, x, y, 0);
  flame.done(plumes);
  return { burn: mouth, face, plumes, glow: glow(g, '#7FB2FF', 5.2, 0, BELL.y, BELL.face - 0.9, 0.7) };
}

///////////////
// Windows, portholes and fittings
///////////////

// The window strip on top of the nose (13, 08, 15): three panes of pale glass, the end ones raked,
// in a raised green frame with two mullions.
function windowStrip(kit, frame, wall, glass) {
  const loop = (grow, lift) => {
    const xs = [-WIN.half - grow, WIN.half + grow];
    const ts = [-grow / 2, 1 + grow / 2];
    const out = [];
    for (let k = 0; k <= 8; k += 1) out.push([xs[1] - ((xs[1] - xs[0]) * k) / 8, ts[0]]);
    for (let k = 1; k <= 4; k += 1) out.push([xs[0], ts[0] + ((ts[1] - ts[0]) * k) / 4]);
    for (let k = 1; k <= 8; k += 1) out.push([xs[0] + ((xs[1] - xs[0]) * k) / 8, ts[1]]);
    for (let k = 1; k < 4; k += 1) out.push([xs[1], ts[1] - ((ts[1] - ts[0]) * k) / 4]);
    out.push(out[0]);
    return out.map(([x, t]) => winAt(x, t, lift));
  };
  kit.put(sheet([loop(0.15, 0.01), loop(0, 0.12)]), frame, IDENTITY);
  kit.put(sheet([loop(0, 0.12), loop(0, 0.03)]), wall, IDENTITY);
  for (const m of [-WIN.mid, WIN.mid]) {
    const strip = (lift) => Array.from({ length: 6 }, (_, k) => [m - 0.07, m + 0.07].map((x) => winAt(x, k / 5, lift)));
    kit.put(sheet(strip(0.12)), frame, IDENTITY);
    for (const x of [m - 0.07, m + 0.07]) kit.put(sheet(Array.from({ length: 6 }, (_, k) => [winAt(x, k / 5, 0.12), winAt(x, k / 5, 0.03)])), wall, IDENTITY);
  }
  for (const [x0, x1] of WIN.panes) {
    const rows = [];
    for (let k = 0; k <= 3; k += 1) rows.push([0, 1, 2, 3].map((j) => winAt(x0 + ((x1 - x0) * j) / 3, k / 3, 0.04)));
    kit.put(sheet(rows), glass, IDENTITY);
  }
}

// A porthole on the skin at p, its normal n: a cream-grey rim standing proud, its face, the dark
// glass set into it, and a glint (06, 11).
function porthole(kit, p, n, rim, glass) {
  const at = onto(p, n);
  kit.put(new THREE.CylinderGeometry(PORTS.rim, PORTS.rim * 1.04, 0.13, 10, 1, true).translate(0, 0.02, 0), rim, at);
  kit.put(new THREE.RingGeometry(PORTS.glass, PORTS.rim, 10).rotateX(-Math.PI / 2).translate(0, 0.085, 0), rim, at);
  kit.put(new THREE.CircleGeometry(PORTS.glass, 10).rotateX(-Math.PI / 2).translate(0, 0.05, 0), glass, at);
}

// A patch of the skin on a flank, z from z0 to z1 and height y0 to y1, `lift` off it, as rows.
function patch(side, z0, z1, y0, y1, lift, nz = 4, ny = 3) {
  const rows = [];
  for (let i = 0; i <= nz; i += 1) {
    const z = z0 + ((z1 - z0) * i) / nz;
    rows.push(Array.from({ length: ny + 1 }, (_, j) => flank(z, y0 + ((y1 - y0) * j) / ny, side, lift)));
  }
  return rows;
}

// A raised plate on a flank round a rounded rectangle, its face `lift` off the skin and its edge
// down into it.
function plate(kit, side, z0, z1, y0, y1, lift, face, edge, nz, ny) {
  const round = Math.min(0.12, (y1 - y0) / 3);
  // The face in columns along the hull, each cut short at the corners' arcs, so its corners are
  // round as its edge is.
  const turn = [0, 0.2, 0.45, 0.7, 1].map((k) => (k * Math.PI) / 2);
  const columns = [
    ...turn.map((a) => [z0 + round * (1 - Math.cos(a)), round * (1 - Math.sin(a))]),
    ...Array.from({ length: Math.max(0, nz - 1) }, (_, i) => [z0 + round + ((z1 - z0 - 2 * round) * (i + 1)) / nz, 0]),
    ...turn.slice().reverse().map((a) => [z1 - round * (1 - Math.cos(a)), round * (1 - Math.sin(a))]),
  ];
  kit.put(sheet(columns.map(([z, d]) => Array.from({ length: ny + 1 }, (_, j) => flank(z, y0 + d + ((y1 - y0 - 2 * d) * j) / ny, side, lift)))), face, IDENTITY);
  const loop = rounded(z0, z1, y0, y1, round, 16);
  const close = (list) => [...list, list[0]];
  kit.put(sheet([close(loop.map(([z, y]) => flank(z, y, side, lift))), close(loop.map(([z, y]) => flank(z, y, side, -0.02)))]), edge, IDENTITY);
}

// A small flat mark on a flank at z and height y: w along the hull, h up it.
function mark(kit, side, z, y, w, h, material, lift = 0.02) {
  kit.put(new THREE.PlaneGeometry(h, w).rotateX(-Math.PI / 2), material, onto(flank(z, y, side, lift), flankNormal(z, y, side)));
}

// The grille on an aft flank (01, 02, 06): a raised cream panel with round corners and one row of
// eight tall dark louvres, each one unbroken slot standing clear of the panel's flat facets.
function grille(kit, side, cream, dark) {
  const [z0, z1] = GRILLE.z;
  const [y0, y1] = GRILLE.y;
  plate(kit, side, z0, z1, y0, y1, 0.06, cream, cream.both, 6, 3);
  for (let k = 0; k < GRILLE.louvres; k += 1) {
    const z = z0 + 0.3 + ((z1 - z0 - 0.6) * k) / (GRILLE.louvres - 1);
    kit.put(sheet(patch(side, z - 0.08, z + 0.08, y0 + 0.13, y1 - 0.13, 0.095, 1, 8)), dark, IDENTITY);
  }
}

// The hatch panel on a flank at the airlock (01, 06): cream, in the side door's rounded outline,
// with a small round window and a handle slot (11), and the black rungs under it, over and under the
// stripe; and the stencil marks by it and aft of the grille (06, 12).
function hatchPanel(kit, side, cream, inkMat, glass) {
  const z = AIRLOCK.z;
  const [y0, y1] = HATCH.y;
  plate(kit, side, z - HATCH.half, z + HATCH.half, y0, y1, 0.045, cream, cream.both, 2, 3);
  const [wide, low, high] = HATCH.door;
  kit.put(ribbon(rounded(z - wide, z + wide, low, high, 0.18, 24).map(([u, v]) => flank(u, v, side, 0.015)), 0.035, true), inkMat, IDENTITY);
  const window = y1 - 0.2;
  kit.put(new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2), glass, onto(flank(z, window, side, 0.055), flankNormal(z, window, side)));
  mark(kit, side, z, y0 + 0.28, 0.24, 0.05, inkMat, 0.055);
  for (const y of HATCH.rungs) mark(kit, side, z, y, 0.36, 0.055, inkMat);
  for (const [mz, my] of [[z - 0.75, 4.32], [z - 0.75, 3.48], [-5.3, 4.4], [-5.3, 3.42]]) {
    for (let k = 0; k < 3; k += 1) mark(kit, side, mz - 0.1 * k, my, 0.035, 0.14, inkMat);
  }
}

// The turret on the spine (01, 05, 06, 11): a wide low collar with a cream band, a smaller dark green
// tier with a cream ring, a blue glass bubble and an antenna; the short fat gun on the collar's
// forward side, cocked up and forward, with a spiked muzzle.
function turret(kit, { hull, tier, cream, glass, gun, dark }) {
  const z = TURRET.z;
  const y = roofAt(0, z);
  const at = (h) => new THREE.Matrix4().setPosition(0, y + h, z);
  kit.put(new THREE.CylinderGeometry(0.78, 1.12, 0.42, 16), hull, at(0.1));
  kit.put(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 16, 1, true), cream, at(0.34));
  kit.put(new THREE.CylinderGeometry(0.44, 0.7, 0.3, 14), tier, at(0.53));
  kit.put(new THREE.CylinderGeometry(0.47, 0.47, 0.06, 14, 1, true), cream, at(0.7));
  kit.put(new THREE.SphereGeometry(0.36, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), glass, at(0.72));
  kit.put(new THREE.CylinderGeometry(0.018, 0.025, 0.8, 5), gun, at(1.28));
  kit.put(new THREE.SphereGeometry(0.05, 6, 3), gun, at(1.7));
  const base = [0, y + 0.34, z + 0.7];
  const muzzle = [0, y + 0.72, z + 1.75];
  kit.put(new THREE.BoxGeometry(0.34, 0.3, 0.34), tier, new THREE.Matrix4().setPosition(...base));
  kit.put(new THREE.CylinderGeometry(0.12, 0.12, 1, 10).rotateX(Math.PI / 2), gun, barMatrix(base, muzzle));
  kit.put(new THREE.CylinderGeometry(0.16, 0.16, 1, 10).rotateX(Math.PI / 2), dark, barMatrix(muzzle, [0, muzzle[1] + 0.07, muzzle[2] + 0.18]));
  const ball = [0, muzzle[1] + 0.12, muzzle[2] + 0.32];
  kit.put(new THREE.SphereGeometry(0.14, 8, 4), dark, new THREE.Matrix4().setPosition(...ball));
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3;
    const tip = [0.24 * Math.cos(a), ball[1] + 0.24 * Math.sin(a), ball[2] + 0.06];
    kit.put(new THREE.CylinderGeometry(0, 0.045, 1, 5).rotateX(Math.PI / 2), dark, barMatrix([0, ball[1], ball[2]], tip));
  }
}

// On the spine forward of the main fin (09, 10): the cream vent of five louvres, the cream panel with
// its dark oval and the three black fins beside it, the red band across the top, and the round top
// hatch, a raised green collar
// with a cream lip under a clear bubble lid.
function spine(kit, { tier, cream, dark, lid, red }) {
  const slope = (x, z) => Math.atan2(roofAt(x, z + 0.1) - roofAt(x, z - 0.1), 0.2);
  const flat = (x, z, h = 0) => new THREE.Matrix4().makeRotationX(-slope(x, z)).setPosition(x, roofAt(x, z) + h, z);
  kit.put(new THREE.BoxGeometry(0.95, 0.12, 0.8), cream, flat(0, SPINE.vent, 0.02));
  for (let k = 0; k < 5; k += 1) kit.put(new THREE.BoxGeometry(0.78, 0.05, 0.07), dark, flat(0, SPINE.vent - 0.3 + 0.15 * k, 0.09));
  kit.put(new THREE.BoxGeometry(0.62, 0.08, 1.05), cream, flat(-0.4, SPINE.panel, 0.01));
  kit.put(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2).scale(1, 1, 1.6), dark, flat(-0.42, SPINE.panel + 0.18, 0.056));
  for (let k = 0; k < 3; k += 1) {
    const z = SPINE.panel - 0.36 + 0.36 * k;
    kit.put(new THREE.BoxGeometry(0.05, 0.3, 0.12), dark, flat(0.42, z, 0.12).multiply(new THREE.Matrix4().makeRotationX(-0.45)));
    kit.put(new THREE.BoxGeometry(0.05, 0.06, 0.18), dark, flat(0.42, z - 0.07, 0.27));
  }
  const across = Array.from({ length: 13 }, (_, k) => Math.PI / 2 - 0.55 + (1.1 * k) / 12);   // over the top only, never down the flanks (09)
  kit.put(sheet(across.map((a) => [onSkin(SPINE.band - 0.16, a, 0.03), onSkin(SPINE.band + 0.16, a, 0.03)])), red, IDENTITY);
  const h = SPINE.hatch;
  kit.put(new THREE.CylinderGeometry(0.5, 0.64, 0.3, 14, 1, true), tier, flat(0, h, 0.08));
  kit.put(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 14), cream, flat(0, h, 0.24));
  kit.put(new THREE.CircleGeometry(0.44, 14).rotateX(-Math.PI / 2), dark, flat(0, h, 0.268));
  kit.put(new THREE.SphereGeometry(0.47, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), lid, flat(0, h, 0.265));
}

// Under the belly (04, 12): the squared fairing, the outline of the bay door over the hold's bay,
// and the two round plates.
function underside(kit, hull, edge, inkMat) {
  const [z0, z1] = FAIRING.z;
  const top = bellyAt(0, (z0 + z1) / 2) + 0.3;
  const low = Math.min(bellyAt(0, z0), bellyAt(0, z1)) - FAIRING.deep + 0.15;
  kit.put(new THREE.BoxGeometry(2 * FAIRING.half, top - low, z1 - z0), hull, new THREE.Matrix4().setPosition(0, (top + low) / 2, (z0 + z1) / 2));
  kit.put(new THREE.BoxGeometry(2 * FAIRING.half + 0.04, 0.08, z1 - z0 + 0.04), edge, new THREE.Matrix4().setPosition(0, low + 0.03, (z0 + z1) / 2));
  const [b0, b1] = BAY.z;
  const [h0, h1] = BAY.half;
  const corners = [[h0, b0], [h1, b1], [-h1, b1], [-h0, b0]];
  const points = [];
  corners.forEach(([x, z], k) => {
    const [nx, nz] = corners[(k + 1) % 4];
    for (let s = 0; s < 6; s += 1) points.push([x + ((nx - x) * s) / 6, z + ((nz - z) * s) / 6]);
  });
  kit.put(ribbon(points.map(([x, z]) => onBelly(x, z, 0.012)), 0.04, true), inkMat, IDENTITY);
  for (const [x, z] of PLATES) {
    const at = onBelly(x, z, 0.012);
    kit.put(new THREE.RingGeometry(0.27, 0.32, 16).rotateX(-Math.PI / 2), inkMat, onto(at, V(onBelly(x, z, 1)).sub(V(at))));
  }
}

///////////////
// The way in and the gear
///////////////

// The nose stair, which is the front landing leg (15): two grey stringers, the grey treads, a green
// rail each side on three posts, and the leg's cream oleo down the middle under the treads, from the
// stair's head to a knee by its foot and on to a green skid on the deck just ahead of the first step
// (05, 06). Built in a leg that folds up into the stair's head, at the hold's door, as the ship lifts.
function noseStair(g, rails) {
  const foot = leg(g, [0, LOW, STAIR.head]);
  const kit = batch();
  const steel = cel('#7E878C', { floor: 0.3 });
  const tread = cel('#A3AAAE', { floor: 0.3 });
  const oleo = cel(SOURCE.cream, { floor: 0.3 });
  const chrome = std('#C8D0D4', { rough: 0.3, metal: 0.6 });
  const skid = 7.4;
  for (const side of [-1, 1]) {
    const x = side * (STAIR.half + 0.06);
    kit.bar([x, 0.16, STAIR.foot - 0.02], [x, LOW - 0.12, STAIR.head + 0.04], 0.07, 0.3, steel);
    // The rail: a post at the foot, the middle and the head, and the handrail over them.
    const rail = side * (STAIR.half + 0.1);
    const posts = [[STAIR.foot - 0.1, stairY(STAIR.foot - 0.1)], [(STAIR.foot + STAIR.head) / 2, stairY((STAIR.foot + STAIR.head) / 2)], [STAIR.head + 0.12, LOW]];
    for (const [z, y] of posts) kit.add(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), rails, rail, y + 0.46, z);
    kit.bar([rail, posts[0][1] + 0.92, posts[0][0]], [rail, LOW + 0.92, posts[2][0]], 0.055, 0.055, rails, 0.04);
    kit.add(new THREE.BoxGeometry(0.16, 0.06, 0.34), steel, x, 0.03, STAIR.foot + 0.05);
  }
  // Each tread stops a centimetre short of the one above, so nothing of it hangs over the tread
  // below, where the head of someone standing there would be.
  for (let i = 1; i <= STAIR.risers; i += 1) {
    const z = STAIR.foot - (i - 0.5) * STAIR.tread - 0.005;
    kit.add(new THREE.BoxGeometry(2 * STAIR.half + 0.08, 0.06, STAIR.tread - 0.01), tread, 0, i * STAIR.rise - 0.03, z);
  }
  // The oleo: a cream sleeve over its upper half under the treads, the chrome rod out of it to a
  // knee under the first step, and a short drop to the skid. Each piece keeps under the tread above.
  const head = [0, LOW - 0.46, STAIR.head + 0.25];
  const knee = [0, 0.12, skid - 0.5];
  const toe = [0, 0.07, skid];
  const sleeve = [0, (head[1] + knee[1]) / 2, (head[2] + knee[2]) / 2];
  kit.bar(head, knee, 0.11, 0.11, chrome, 0.06);
  kit.bar(head, sleeve, 0.2, 0.2, oleo, 0.04);
  kit.bar(knee, toe, 0.1, 0.07, oleo, 0.06);
  kit.add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8).rotateZ(Math.PI / 2), oleo, ...knee);
  // The skid: a long green pad on the deck, its toe turned up, with a pivot across its back.
  kit.add(new THREE.BoxGeometry(0.46, 0.07, 0.42), rails, 0, 0.035, skid + 0.16);
  kit.add(new THREE.BoxGeometry(0.46, 0.05, 0.14), rails, 0, 0.08, skid + 0.4, 0, -0.5);
  kit.add(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8).rotateZ(Math.PI / 2), steel, 0, 0.08, skid + 0.03);
  kit.done(foot, true);
  return foot;
}

// The grey hood round the slot the stair comes down out of (15): a lip along each side of it,
// standing down from the belly clear of the rails and of the eye on the stair.
function hood(kit, grey) {
  const { z0, z1 } = OPENING;
  const x = OPENING.half + 0.07;
  for (const side of [-1, 1]) kit.bar([side * x, bellyAt(x, z0 + 0.1) - 0.04, z0 + 0.1], [side * x, bellyAt(x, z1 - 0.05) - 0.04, z1 - 0.05], 0.1, 0.22, grey);
}

// A cream strut under the belly at [x, z] (05, 06): a sleeve out of the belly, the chrome rod, a
// knuckle and a round dish foot. Built in a leg that folds up into it as the ship lifts.
function strut(g, x, z, cream, chrome) {
  const foot = leg(g);
  const kit = batch();
  const top = bellyAt(x, z) + 0.18;
  kit.put(new THREE.CylinderGeometry(0.19, 0.17, top - 0.75, 12), cream, new THREE.Matrix4().setPosition(x, (top + 0.75) / 2, z));
  kit.put(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 8), chrome, new THREE.Matrix4().setPosition(x, 0.5, z));
  kit.put(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 10), cream, new THREE.Matrix4().setPosition(x, 0.27, z));
  kit.put(new THREE.CylinderGeometry(0.24, 0.46, 0.18, 16), cream, new THREE.Matrix4().setPosition(x, 0.09, z));
  kit.done(foot, true);
  return foot;
}

// The lit shaft over the slot in the belly: ribbed walls either side from the belly up, a wall
// across its forward end, the bulkhead at its after end round the doors, a ceiling with a lamp strip
// down each side, and the sill under the doors.
function shaft(g) {
  const lining = std('#FFFFFF', { rough: 0.75, side: THREE.DoubleSide, emissive: '#2E4A3C' });
  lining.map = canvasTex(256, 256, ribbed);
  lining.map.wrapS = THREE.RepeatWrapping;
  lining.map.wrapT = THREE.RepeatWrapping;
  const end = std('#7FB495', { rough: 0.75, side: THREE.DoubleSide, emissive: '#2E4A3C' });
  const { z0, z1 } = OPENING;
  const ceiling = SHAFT.top;
  const x = SHAFT.half;
  // The side walls, each a quad from the belly up, the ribs running up it.
  for (const side of [-1, 1]) {
    const corners = [[side * x, bellyAt(x, z0) - 0.01, z0], [side * x, bellyAt(x, z1) - 0.01, z1], [side * x, ceiling, z1], [side * x, ceiling, z0]];
    const geometry = new THREE.BufferGeometry();
    const at = [0, 1, 2, 0, 2, 3].map((i) => corners[i]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(([, y, z]) => [z / 1.2, y / 1.2]), 2));
    geometry.computeVertexNormals();
    place(g, new THREE.Mesh(geometry, lining), 0, 0, 0, false);
  }
  // The forward wall and the after bulkhead, each cut to the belly's curve at its foot; the
  // bulkhead has the doorway in it.
  const across = (z, door) => {
    const shape = new THREE.Shape();
    const n = 8;
    for (let k = 0; k <= n; k += 1) {
      const sx = -x + (2 * x * k) / n;
      const y = bellyAt(sx, z) - 0.01;
      if (k) shape.lineTo(sx, y);
      else shape.moveTo(sx, y);
    }
    shape.lineTo(x, ceiling);
    shape.lineTo(-x, ceiling);
    if (door) {
      const hole = new THREE.Path();
      hole.moveTo(-DOOR.half, LOW);
      hole.lineTo(-DOOR.half, LOW + DOOR.high);
      hole.lineTo(DOOR.half, LOW + DOOR.high);
      hole.lineTo(DOOR.half, LOW);
      shape.holes.push(hole);
    }
    return place(g, new THREE.Mesh(new THREE.ShapeGeometry(shape), end), 0, 0, z, false);
  };
  across(z1, false);
  across(z0 + 0.002, true);
  box(g, 2 * x, 0.04, z1 - z0, end, 0, ceiling + 0.02, (z0 + z1) / 2, false);
  for (const side of [-1, 1]) box(g, 0.08, 0.03, z1 - z0 - 0.3, basic('#FFE6C0', { fog: false }), side * (x - 0.12), ceiling - 0.02, (z0 + z1) / 2, false);
  // The doorway's frame: jambs, a header and the sill's edge.
  const frame = std(PAL.trim, { rough: 0.6 });
  for (const side of [-1, 1]) box(g, 0.05, DOOR.high, 0.06, frame, side * (DOOR.half + 0.025), LOW + DOOR.high / 2, z0 + 0.03, false);
  box(g, 2 * DOOR.half + 0.1, 0.05, 0.06, frame, 0, LOW + DOOR.high + 0.025, z0 + 0.03, false);
  box(g, 2 * DOOR.half, 0.04, 0.3, std('#9AA0A4', { rough: 0.7 }), 0, LOW - 0.02, z0 - 0.15, false);
}

// The doors at the stair's head, seen from the shaft: two green leaves, each with a round window,
// which slide apart into the bulkhead (doors).
function doorLeaves(g) {
  const leafMat = std('#6E9483', { rough: 0.6 });
  const pane = std('#1C2A30', { rough: 0.2, metal: 0.4 });
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(side * (DOOR.half / 2), LOW, DOOR.z - 0.03);
    g.add(leaf);
    box(leaf, DOOR.half - 0.005, DOOR.high - 0.01, 0.04, leafMat, 0, DOOR.high / 2, 0, false);
    const window = cyl(leaf, 0.11, 0.11, 0.05, pane, -side * 0.06, DOOR.high * 0.68, 0.005, 14, false);
    window.rotation.x = Math.PI / 2;
    box(leaf, 0.03, 0.18, 0.05, std(PAL.trim, { rough: 0.6 }), -side * (DOOR.half / 2 - 0.05), DOOR.high * 0.5, 0.01, false);
    leaf.userData.side = side;
    return leaf;
  });
  return leaves;
}

// The leaves that close the belly in flight, hinged along the slot's long sides. Docked they stand
// folded up against the shaft's walls; in flight they lie across the slot (engine).
function bellyLeaves(g, shell) {
  const zMid = (OPENING.z0 + OPENING.z1) / 2;
  const long = OPENING.z1 - OPENING.z0 - 0.02;
  const tilt = Math.atan2(bellyAt(OPENING.half, OPENING.z1) - bellyAt(OPENING.half, OPENING.z0), long);
  const inner = std(PAL.trim, { rough: 0.7 });
  return [-1, 1].map((side) => {
    const x = side * (OPENING.half - 0.015);
    const pivot = hinge(g, x, bellyAt(OPENING.half, zMid), zMid);
    pivot.rotation.x = -tilt;
    place(pivot, new THREE.Mesh(new THREE.BoxGeometry(OPENING.half - 0.02, 0.035, long), [inner, inner, inner, shell, inner, inner]), (-side * (OPENING.half - 0.02)) / 2, 0.0, 0, false);
    pivot.userData.side = side;
    pivot.rotation.z = (-side * Math.PI) / 2;
    return pivot;
  });
}

///////////////
// The hull
///////////////

// The hull's groups, each named so what each costs can be counted: the body with its stripe and
// outline, the fins, the engine, the window strip and portholes, the fittings, and the way in with
// the gear.
const PIECES = ['body', 'fins', 'engine', 'glass', 'fittings', 'gear'];

export function build(g, m) {
  // Everything in one frame that pitches nose-up about PIVOT as the ship takes off (fly).
  const frame = new THREE.Group();
  frame.name = 'pe-hull-frame';
  g.add(frame);
  const piece = Object.fromEntries(PIECES.map((name) => {
    const group = new THREE.Group();
    group.name = `pe-hull-${name}`;
    frame.add(group);
    return [name, group];
  }));
  const both = { floor: 0.3, side: THREE.DoubleSide };
  const shell = painted();
  const shade = new THREE.MeshBasicMaterial({ color: SKIN.shade, toneMapped: false });
  const mint = new THREE.MeshBasicMaterial({ color: SKIN.lit, toneMapped: false });
  const red = cel(m.accent?.color ?? SOURCE.stripe, { floor: 0.3 });
  red.both = cel(m.accent?.color ?? SOURCE.stripe, both);
  const fins = cel(SOURCE.fin, { floor: 0.3 });
  const faces = cel(SOURCE.finFace, { floor: 0.3 });
  const cream = cel(SOURCE.cream, { floor: 0.3 });
  cream.both = cel(SOURCE.cream, both);
  cream.dark = basic('#5E5A3E');
  const dark = cel('#26322C', { floor: 0.4, side: THREE.DoubleSide });
  const inkMat = basic(SOURCE.ink, { side: THREE.DoubleSide });
  const rim = cel(SOURCE.rim, both);
  const glass = std(SOURCE.glass, { rough: 0.25, metal: 0.3 });
  const lid = std('#CDEFFF', { rough: 0.1, metal: 0.1, emissive: '#3A6A80', flat: false });
  lid.transparent = true;
  lid.opacity = 0.6;
  const look = {
    hull: mint,
    tier: fins,
    cream,
    dark,
    lid,
    glass: std('#9FD8F2', { rough: 0.15, metal: 0.1, emissive: '#2A5A78', flat: false }),
    gun: cel('#8C9590', { floor: 0.3 }),
    red,
  };

  // The body, its stripe and its outline.
  const skinMesh = body(piece.body, shell);
  const skinKit = batch();
  stripe(skinKit, red);
  skinKit.done(piece.body, false);

  // The fins.
  const finKit = batch();
  mainFin(piece.fins, finKit, fins, cream, red);
  for (const side of [1, -1]) lowerFin(piece.fins, finKit, side, fins, faces, cream, red, basic('#6B6748'));
  finKit.done(piece.fins, false);

  // The engine.
  const bellKit = batch();
  const { burn, face, plumes, glow: flare } = engineBell(piece.engine, bellKit, cream);
  bellKit.done(piece.engine, true);

  // The window strip and the portholes.
  const glassKit = batch();
  windowStrip(glassKit, cel('#2FB872', { floor: 0.3 }), cel('#1E8A52', both), std('#BFE6EE', { rough: 0.15, metal: 0.1, emissive: '#3A6066', side: THREE.DoubleSide }));
  for (const side of [1, -1]) {
    PORTS.z.forEach((z, i) => porthole(glassKit, portAt(i, side), normalAt(z, angleAt(z, PORTS.y, side)), rim, glass));
  }
  glassKit.done(piece.glass, false);

  // The fittings on the flanks, the spine and the belly, and the hood round the stair's slot.
  const fitKit = batch();
  for (const side of [1, -1]) {
    grille(fitKit, side, cream, dark);
    hatchPanel(fitKit, side, cream, inkMat, glass);
  }
  turret(fitKit, look);
  spine(fitKit, look);
  underside(fitKit, shade, dark, inkMat);
  fitKit.done(piece.fittings, false);
  // The hood's lips fold up into the belly with the stair, so the belly is clean in flight.
  const lips = leg(piece.gear);
  const hoodKit = batch();
  hood(hoodKit, cel('#7E878C', both));
  hoodKit.done(lips, false);

  // The way in: the nose stair, the lit shaft it climbs into, the doors at its head, the leaves
  // that close the belly in flight; and the two struts, each folding up into the belly as the nose
  // stair does.
  const stair = noseStair(piece.gear, fins);
  for (const [x, z] of STRUTS) strut(piece.gear, x, z, cream, std('#C8D0D4', { rough: 0.3, metal: 0.6 }));
  shaft(piece.gear);
  const well = glow(piece.gear, '#FFC88A', 2.2, 0, 2.35, 5.6, 0.3);
  const door = doorLeaves(piece.gear);
  const leaves = bellyLeaves(piece.gear, shade);

  // What moves: the stair (a leg, folded as the ship lifts), the belly's leaves, the nozzles' burn,
  // its plumes and glow and the stairwell's light under the belly (engine), and the door's leaves
  // (doors). `jumpAt` is when the dark matter burn began.
  const parts = { stair, leaves, burn, face, plumes, glow: flare, door, well, frame, jumpAt: null, drivenAt: -Infinity };
  doors(0, parts);
  engine(parts);
  // Each time the skin is drawn, the hull takes up what its gear says it is doing (fly).
  skinMesh.onBeforeRender = () => fly(parts);
  return parts;
}

const AIM = new THREE.Vector3(1, 0, 0);
const turned = new THREE.Quaternion();
const about = new THREE.Vector3(...PIVOT);

// The hull as the world flies it, whoever is aboard. Nothing but setGear (ships/index.js) folds the
// gear, and it does so only as the ship lifts, flies and lands: a sortie out of the hangar, and the
// craft shown in orbit, built off its berth with its gear up. So the stair's fold says how far into
// flight it is: the hull pitches nose-up about PIVOT through the lift with the burn lit (42, 43)
// and levels as the gear finishes folding, and in orbit the drive burns blue-white with its plumes
// out and the belly shut (07, 44, 45). While the owner is aboard, idle drives the engine itself and
// the hull stays level round the rooms, which do not pitch.
function fly(parts) {
  const up = 1 - Math.min(1, parts.stair.visible ? parts.stair.scale.y : 0);
  const aboard = performance.now() - parts.drivenAt < 400;
  const pitch = aboard ? 0 : LIFT.pitch * between(up, ...LIFT.up) * (1 - between(up, ...LIFT.down));
  turned.setFromAxisAngle(AIM, -pitch);
  parts.frame.quaternion.copy(turned);
  parts.frame.position.copy(about).sub(about.clone().applyQuaternion(turned));
  if (!aboard) engine(parts, { phase: up >= 0.999 ? 'orbit' : up > 0.001 ? 'lift' : 'docked', flight: between(up, ...LIFT.burn) }, true);
}

// The doors at the stair's head, as they open (ajar 0 shut to 1 open): the two leaves slide apart
// into the bulkhead, fully open before the feet may pass at 0.6.
export function doors(ajar, parts) {
  const k = between(ajar, ...LEAF.open);
  for (const leaf of parts?.door ?? []) leaf.position.x = leaf.userData.side * (DOOR.half / 2 + LEAF.travel * k);
}

const DIM = new THREE.Color('#1A2A4A');             // the nozzles on the berth, the engine cold
const BLUE = new THREE.Color('#CFE2FF');            // full burn, blue-white
const VIOLET = new THREE.Color(PAL.darkMatter);     // the dark matter flash
const HALO = new THREE.Color('#6F96FF');            // the glow round the face at full burn
const FACE_COLD = new THREE.Color('#B8C48C').multiplyScalar(0.3);   // the face's own light, cold
const FACE_HOT = new THREE.Color('#2E4CF0');        // the face lit blue by the burn (07, 45)
const PLUME = 2.6;                                  // the plumes' length at full burn
const burning = new THREE.Color();

// The engine and the belly as the ship flies (drive, contract.md): the nozzles dim on the berth,
// spooling to blue-white as it lifts with their plumes streaming out at full burn, flashing
// violet-white as the universe starts to move and settling back; the belly's leaves swing shut as
// the stair folds away, and open again as it lands.
export function engine(parts, drive = {}, own = false) {
  if (!parts?.burn) return;
  if (!own && drive.phase) parts.drivenAt = performance.now();
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const t = drive.t ?? 0;
  if (phase === 'jump') parts.jumpAt ??= t;
  else parts.jumpAt = null;
  const level = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  const bright = parts.jumpAt === null ? 0 : flash((t - parts.jumpAt) / SECONDS.out);
  burning.copy(DIM).lerp(BLUE, level).lerp(VIOLET, bright);
  parts.burn.material.color.copy(burning);
  parts.face?.emissive.copy(FACE_COLD).lerp(FACE_HOT, level).lerp(VIOLET, bright);
  parts.glow.material.color.copy(DIM).lerp(HALO, level).lerp(VIOLET, bright);
  parts.glow.material.opacity = 0.2 + 0.55 * level + 0.25 * bright;
  parts.glow.scale.setScalar(5.2 * (1 + 0.8 * bright));
  if (parts.plumes) {
    const reach = between(level, 0.3, 1) * (1 + 0.6 * bright);
    parts.plumes.visible = reach > 0.01;
    parts.plumes.scale.set(1, 1, Math.max(1e-3, PLUME * reach));
  }
  const shut = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? between(flight, 0.35, 0.85) : 1;
  for (const leaf of parts.leaves ?? []) leaf.rotation.z = (-leaf.userData.side * Math.PI) / 2 * (1 - shut);
  if (parts.well) parts.well.material.opacity = 0.3 * (1 - shut);
}
