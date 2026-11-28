// The Planet Express airframe in hull metres. The belly stair, room line-up and flight pose use
// the same datum as shape.js. The skin, fin roots and nose lip follow the exterior reference frames.
import { THREE, std, basic, box, cyl, glow, sign, place, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { between, leg, hinge } from '../stock.js';
import { PAL, SOURCE, LANDING, FACE, batch, barMatrix, ribbed, cel, smoothNormals } from './kit.js';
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
import { C, ZN, ZT, BELLY, WIN, LOW, STAIR, OPENING, SHAFT, DOOR, PORTS, AIRLOCK, STRUTS, TIPS, belly, half, stripeY, onSkin as sharedSkin, bellyAt, roofAt, angleAt, winAt, stairY } from './shape.js';

const LEAF = { travel: 0.58, open: [0, 0.55] };
const BODY = { rows: 32, top: 22, flanks: 7, belly: 4 };
const SKIN = { side: '#63E18A', top: '#97F99A', shade: '#218655', shoulder: '#48B873' };
const STRIPE = { half: 0.16, proud: 0.094, rows: 27 };
const TAU = 2 * Math.PI;
const MAIN_FIN = [[-1.44, 5.76], [-1.94, 6.36], [-2.9, 7.12], [-4.3, 7.88], [-5.48, 8.24], [-7.62, 8.41], [-9.8, 8.52], [-11.7, 8.59], [-11.85, 8.45], [-11.74, 8.29], [-10.08, 7.94], [-8.91, 7.58], [-7.82, 7.12], [-7.18, 6.63], [-6.69, 5.52], [-6.15, 4.94], [-4.0, 5.31], [-2.17, 5.6]];
const MAIN_TIP = { collar: [-11.67, -11.95], y: 8.44, r: 0.18, spike: -12.32 };
const LOGO = { z: -5.2, y: 7.01, size: 2.32, ppm: 210 };
const ROOT = { z: -3.1, y: 2.59, long: 1.86, high: 0.58 };
const BELL = { y: C + 0.07, face: -8.31, disc: 1.57 };
const NOZZLES = { rings: [[0, 1], [0.62, 6], [1.18, 13]], r: 0.242, out: 0.31 };
const GRILLE = { z: [-4.89, -1.72], y: [4.28, 5.45], louvres: 11 };
const SIDE_DOOR = { z: AIRLOCK.z, y: [4.21, 5.67], half: 0.35 };
const SERVICE = { z: 0.53, y: [4.29, 4.93], half: 0.15 };
const TURRET = { z: 3.1 };
const SPINE = { vent: -1.16, panel: -0.14, band: 0.66, hatch: 1.45 };
const FAIRING = { z: [3.72, 5.03], half: 0.61, deep: 0.32 };
const BAY = { z: [-1.35, 3.28], half: [1.22, 0.86] };
const PLATES = [[-1.48, 0.62], [1.48, 0.62], [0, 8.85]];

///////////////
// Shapes
///////////////

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);
const V = (p) => new THREE.Vector3(...p);
const IDENTITY = new THREE.Matrix4();

// Keep the stair opening and interior datum in place. The shoulder gains volume below the
// port row, the stern pinches into the bell, and only the bow forward of the visor shortens.
function envelope(x, y, z) {
  const dy = y - stripeY(z);
  const neck = smooth(clamp((z - ZT) / 1.65));
  const amid = smooth(clamp((z - ZT) / 3.7)) * smooth(clamp((9.0 - z) / 4.7));
  const shoulder = smooth(clamp(1 - Math.abs(dy - 0.08) / 1.24));
  const lower = smooth(clamp(-dy / 2.5));
  const clearStair = 1 - smooth(clamp((z - 4.35) / 0.95));
  const bow = clamp((z - WIN.sill) / (ZN - WIN.sill));
  const tuck = 1 - 0.42 * smooth(clamp((z - 5.05) / (ZN - 5.05)));
  return [
    x * (0.65 + 0.35 * neck + amid * (0.20 * shoulder + 0.12 * lower)),
    stripeY(z) + dy * (0.72 + 0.28 * neck) * (dy < 0 ? tuck : 1) - amid * lower * clearStair * 0.22,
    z - 0.94 * bow * (0.57 + 0.43 * bow),
  ];
}

const surface = (z, a) => envelope(...sharedSkin(z, a));

function normalAt(z, a) {
  const eps = 0.001;
  const zz = Math.min(z, ZN - 2 * eps);
  const tangent = V(surface(zz, a + eps)).sub(V(surface(zz, a - eps)));
  const along = V(surface(zz + eps, a)).sub(V(surface(zz - eps, a)));
  return tangent.cross(along).normalize();
}

function lifted(p, normal, lift) {
  return lift ? V(p).addScaledVector(normal, lift).toArray() : p;
}

const onSkin = (z, a, lift = 0) => lifted(surface(z, a), normalAt(z, a), lift);

function lowAt(z, y, side = 1) {
  const s = clamp((stripeY(z) - y) / belly(z));
  const a = -Math.asin(s ** (BELLY.n / 2));
  return side > 0 ? a : Math.PI - a;
}

const sideAngle = (z, y, side) => y >= stripeY(z) ? angleAt(z, y, side) : lowAt(z, y, side);
const flank = (z, y, side, lift = 0) => onSkin(z, sideAngle(z, y, side), lift);
const flankNormal = (z, y, side) => normalAt(z, sideAngle(z, y, side));
const onTop = (x, z, lift = 0) => onSkin(z, angleAt(z, roofAt(x, z), Math.sign(x) || 1), lift);

// Convert the loft's width back to the shared section before finding a point on the belly.
function bottomAngle(x, z) {
  const w = half(z);
  if (w < 0.001) return -Math.PI / 2;
  const side = Math.sign(x) || 1;
  let lo = -Math.PI / 2;
  let hi = 0;
  for (let i = 0; i < 14; i += 1) {
    const mid = (lo + hi) / 2;
    if (surface(z, mid)[0] < Math.abs(x)) lo = mid;
    else hi = mid;
  }
  return side > 0 ? lo : Math.PI - lo;
}

const onBelly = (x, z, lift = 0) => onSkin(z, bottomAngle(x, z), lift);
const away = (p) => new THREE.Vector3(p[0], p[1] - stripeY(p[2]), 0);

// A skin through rows of points, as a geometry. Its faces turn toward `out(p)` (a sheet laid on the
// hull faces away from its middle), so rows may run either way. `normals`, rows like `rows`, gives
// each point's normal; without it they are worked out from the faces.
function sheet(rows, out = away, normals = null, omit = () => false) {
  const n = rows[0].length;
  const index = [];
  const a3 = new THREE.Vector3();
  const b3 = new THREE.Vector3();
  const c3 = new THREE.Vector3();
  const face = new THREE.Vector3();
  let lean = 0;
  for (let i = 0; i < rows.length - 1; i += 1) {
    if (omit(i)) continue;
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

// A closed face with one centre and an ordered rim.
function fan(points, center) {
  const out = away(center);
  const rim = points.map((p) => V(p).sub(V(center)));
  const positions = points.flatMap((p, i) => {
    const j = (i + 1) % points.length;
    return rim[i].clone().cross(rim[j]).dot(out) > 0 ? [...center, ...p, ...points[j]] : [...center, ...points[j], ...p];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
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

///////////////
// The body
///////////////

const bayHalf = (z) => THREE.MathUtils.lerp(...BAY.half, clamp((z - BAY.z[0]) / (BAY.z[1] - BAY.z[0])));

function sections() {
  const edges = [OPENING.z0, OPENING.z1, ...BAY.z];
  const zs = Array.from({ length: BODY.rows + 1 }, (_, k) => ZT + (ZN - ZT) * (1 - (1 - k / BODY.rows) ** 1.65));
  return [...zs.filter((z) => edges.every((e) => Math.abs(e - z) > 0.045)), ...edges].sort((a, b) => a - b);
}

const anglesBetween = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => THREE.MathUtils.lerp(a, b, k / n));

function painted() {
  const material = new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false });
  const tones = Object.fromEntries(Object.entries(SKIN).map(([k, v]) => [k, { value: new THREE.Color(v) }]));
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { skinSide: tones.side, skinTop: tones.top, skinShade: tones.shade, skinShoulder: tones.shoulder });
    shader.vertexShader = shader.vertexShader.replace('void main() {', `
      attribute float band;
      varying float vBand;
      varying vec3 vSkinNormal;
      void main() {
        vBand = band;
        vSkinNormal = normal;
    `);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
      uniform vec3 skinSide;
      uniform vec3 skinTop;
      uniform vec3 skinShade;
      uniform vec3 skinShoulder;
      varying float vBand;
      varying vec3 vSkinNormal;
      void main() {
      `)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 n = normalize(vSkinNormal);
        float light = dot(n, normalize(vec3(0.21, 0.88, 0.42)));
        vec3 upper = mix(skinSide, skinTop, smoothstep(0.37, 0.81, light));
        vec3 lower = mix(skinShade, skinShoulder, smoothstep(-0.96, 0.15, light));
        vec4 diffuseColor = vec4(mix(lower, upper, smoothstep(-0.06, 0.06, vBand)), opacity);
      `);
  };
  material.customProgramCacheKey = () => 'pe-skin';
  return material;
}

function banded(geometry) {
  const points = geometry.attributes.position;
  const band = new Float32Array(points.count);
  for (let i = 0; i < points.count; i += 1) band[i] = points.getY(i) - stripeY(points.getZ(i));
  geometry.setAttribute('band', new THREE.BufferAttribute(band, 1));
  return geometry;
}

function body(g, shell) {
  const zs = sections();
  const section = (z) => {
    const bay = Math.exp(-((Math.max(BAY.z[0] - z, z - BAY.z[1], 0) / 1.25) ** 2)) * smooth(clamp((OPENING.z0 - z) / (OPENING.z0 - BAY.z[1])));
    const x = OPENING.half + (bayHalf(z) - OPENING.half) * bay;
    const a = bottomAngle(x, z);
    const b = -Math.PI - a;
    return [
      anglesBetween(0, Math.PI, BODY.top),
      anglesBetween(-Math.PI, b, BODY.flanks),
      anglesBetween(b, a, BODY.belly),
      anglesBetween(a, 0, BODY.flanks),
    ];
  };
  const rings = zs.map(section);
  const cut = (i) => {
    const z = (zs[i] + zs[i + 1]) / 2;
    return (z > OPENING.z0 && z < OPENING.z1) || (z > BAY.z[0] && z < BAY.z[1]);
  };
  for (let strip = 0; strip < rings[0].length; strip += 1) {
    const rows = rings.map((ring, i) => ring[strip].map((a) => surface(zs[i], a)));
    const normals = rings.map((ring, i) => ring[strip].map((a) => zs[i] === ZN ? [0, 0, 1] : normalAt(zs[i], a).toArray()));
    const geometry = sheet(rows, away, normals, strip === 2 ? cut : undefined);
    place(g, new THREE.Mesh(banded(geometry), shell), 0, 0, 0, true);
  }
  const stern = rings[0].flatMap((part) => part.slice(0, -1)).map((a) => surface(ZT, a));
  const cap = stern.flatMap((p, i) => [0, BELL.y, ZT, ...stern[(i + 1) % stern.length], ...p]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3));
  geometry.computeVertexNormals();
  place(g, new THREE.Mesh(banded(geometry), shell), 0, 0, 0, false);
}

// Waist lip, with a dark lower return under the continuous red belt.
function stripe(kit, red, shadow) {
  const zs = Array.from({ length: STRIPE.rows }, (_, k) => ZT + (ZN - ZT) * (1 - (1 - k / STRIPE.rows) ** 1.95));
  const path = [
    ...zs.map((z) => [z, 0]),
    [ZN, 0],
    ...zs.slice().reverse().map((z) => [z, Math.PI]),
  ];
  const rows = path.map(([z, a]) => {
    const p = V(surface(z, a));
    const n = z === ZN ? new THREE.Vector3(0, 0, 1) : normalAt(z, a);
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
    const section = [[-1.06, -0.28], [-0.92, 0.55], [-0.42, 1], [0.54, 1], [0.96, 0.60], [1.05, -0.25]];
    const proud = STRIPE.proud * THREE.MathUtils.lerp(0.31, 1, between(z, ZT, ZT + 0.65));
    return section.map(([height, depth]) => p.clone().addScaledVector(up, STRIPE.half * height).addScaledVector(n, proud * depth).toArray());
  });
  kit.put(sheet(rows.map((r) => r.slice(0, 3))), shadow, IDENTITY);
  kit.put(sheet(rows.map((r) => r.slice(2))), red, IDENTITY);
}

///////////////
// The fins
///////////////

const mainThickness = (z) => THREE.MathUtils.lerp(0.56, 0.16, clamp((-1.5 - z) / 10.4));

function mainFin(g, kit, fins, cream, red, bolt) {
  const geometry = finGeometry(MAIN_FIN, () => 0, mainThickness, 1, 0.12);
  place(g, new THREE.Mesh(smoothNormals(geometry, Math.PI / 2), fins), 0, 0, 0, true);
  for (const side of [1, -1]) {
    const rows = [];
    for (let k = 0; k <= 9; k += 1) {
      const z = -1.36 - (4.5 * k) / 9;
      const wide = Math.sin(Math.PI * k / 9) ** 0.55;
      rows.push([0.22, 0.28 + 0.28 * wide].map((x) => onTop(side * x, z, 0.041)));
      if (k > 0 && k < 9 && k % 2 === 0) {
        const at = onTop(side * 0.44, z, 0.058);
        kit.put(new THREE.CircleGeometry(0.041, 6).rotateX(-Math.PI / 2), bolt, onto(at, V(onTop(side * 0.44, z, 1)).sub(V(at))));
      }
    }
    kit.put(sheet(rows), cream, IDENTITY);
    const x = side * (0.6 * mainThickness(LOGO.z) + 0.021);
    sign(g, LOGO.size, LOGO.size, roundel(side > 0), { x, y: LOGO.y, z: LOGO.z, ry: side * (Math.PI / 2), transparent: true, ppm: LOGO.ppm });
  }
  const [front, back] = MAIN_TIP.collar;
  const at = [0, MAIN_TIP.y, back];
  taperedTube(kit, [0, MAIN_TIP.y, front], at, MAIN_TIP.r, MAIN_TIP.r * 0.92, cream);
  taperedTube(kit, at, [0, MAIN_TIP.y + 0.02, MAIN_TIP.spike], MAIN_TIP.r * 0.9, 0.018, red);
}

function taperedTube(kit, start, end, r0, r1, material) {
  const geometry = new THREE.CylinderGeometry(r1, r0, 1, 12, 1, true).rotateX(Math.PI / 2);
  kit.put(geometry, material, barMatrix(start, end));
}

// The company's roundel as the fin carries it (01, 47): a black ring round a cream band, PLANET round
// its upper back and EXPRESS round its lower front, and in the middle a red disc that the company's
// ship crosses, green and outlined, nose up and forward, three speed lines trailing out past the
// ring. `mirror` draws it for the port face, where forward is to the left.
function roundel(mirror) {
  return (pen, w, h) => {
    const r = Math.min(w, h) * 0.413;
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

// Each row is the centre, chord, thickness and pitch of a section through the lifting surface.
const FIN_SECTIONS = [
  [2.65, ROOT.y, ROOT.z, 3.45, 0.9, 0.10],
  [3.08, 2.41, -3.20, 3.24, 0.67, 0.18],
  [3.42, 2.03, -3.62, 2.82, 0.57, 0.23],
  [3.67, 1.55, -4.06, 2.30, 0.50, 0.30],
  [3.82, 1.05, -4.54, 1.76, 0.40, 0.51],
  [3.84, 0.63, -5.05, 1.27, 0.33, 0.84],
  [3.77, 0.34, -5.66, 0.63, 0.29, 1.37],
  [3.62, 0.23, -6.31, 0.39, 0.29, 1.49],
  [3.51, 0.21, -6.95, 0.38, 0.29, 1.50],
];

function lowerFin(kit, side, fins, cream, red, bolt) {
  // The first section follows the flange's inner edge before the foil sweeps outboard.
  const root = (a, grow, lift) => {
    const z = ROOT.z + (ROOT.long + grow) * Math.cos(a);
    const y = ROOT.y + (ROOT.high + grow) * Math.sin(a) + 0.13 * (z - ROOT.z);
    return flank(z, y, side, lift);
  };
  const axis = FIN_SECTIONS.map(([x, y, z]) => V([side * x, y, z]));
  const rows = FIN_SECTIONS.map(([, , , chord, thickness, pitch], i) => {
    if (i === 0) return anglesBetween(0, TAU, 16).map((a) => root(Math.PI + side * a, -0.09, -0.014));
    const across = V([0, Math.sin(pitch), -Math.cos(pitch)]);
    const along = axis[Math.min(axis.length - 1, i + 1)].clone().sub(axis[Math.max(0, i - 1)]);
    const face = across.clone().cross(along).normalize();
    return anglesBetween(0, TAU, 16).map((a) => axis[i].clone()
      .addScaledVector(across, Math.cos(a) * chord / 2)
      .addScaledVector(face, Math.sin(a) * thickness / 2)
      .toArray());
  });
  const normal = rows.map((row, i) => row.map((p) => V(p).sub(axis[i]).normalize().toArray()));
  const fin = sheet(rows, (p) => {
    const v = V(p);
    const center = axis.reduce((best, next) => v.distanceToSquared(next) < v.distanceToSquared(best) ? next : best);
    return v.sub(center);
  }, normal);
  kit.put(fin, fins, IDENTITY);

  // The collar follows the curvature of the flank, with the front of the oval high on the shoulder.
  const as = anglesBetween(0, TAU, 24);
  const outer = as.map((a) => root(a, 0.12, 0.014));
  const crown = as.map((a) => root(a, 0.046, 0.10));
  const inner = as.map((a) => root(a, -0.05, 0.035));
  kit.put(sheet([outer, crown, inner]), cream, IDENTITY);
  for (let i = 0; i < 9; i += 1) {
    const a = TAU * (i + 0.4) / 9;
    const p = root(a, 0.045, 0.115);
    kit.put(new THREE.CircleGeometry(0.04, 6).rotateX(-Math.PI / 2), bolt, onto(p, V(root(a, 0.045, 0.30)).sub(V(p))));
  }
  const heel = axis.at(-1).toArray();
  const collar = [side * 3.49, 0.169, -7.08];
  taperedTube(kit, heel, collar, 0.183, 0.17, cream);
  taperedTube(kit, collar, [side * TIPS[1][0], 0.025, TIPS[1][1]], 0.166, 0.022, red);
}

///////////////
// The engine
///////////////

function radialTube(profile, sides) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2);
}

function pilotLight(g, x, y, z) {
  sign(g, 0.25, 0.155, (pen, w, h) => {
    pen.fillStyle = '#282943';
    pen.fillRect(w * 0.04, h * 0.61, w * 0.92, h * 0.34);
    pen.fillStyle = '#E4E1B7';
    pen.font = fitFont(pen, 'PILOT LIGHT', w * 0.84, h * 0.23, FACE, 800);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('PILOT LIGHT', w / 2, h * 0.78);
    pen.fillStyle = '#2E67F9';
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.05);
    pen.bezierCurveTo(w * 0.85, h * 0.56, w * 0.49, h * 0.72, w * 0.36, h * 0.48);
    pen.quadraticCurveTo(w * 0.29, h * 0.33, w * 0.5, h * 0.05);
    pen.fill();
    pen.fillStyle = '#A4E5FF';
    pen.beginPath();
    pen.ellipse(w * 0.51, h * 0.43, w * 0.063, h * 0.12, 0, 0, TAU);
    pen.fill();
  }, { x, y, z, ry: Math.PI, transparent: true, ppm: 640 });
}

// A flared bell, with a dark face set inside the rolled cream rim. The mouths stand close to
// the face and flare at the root. Their inner taper leads to the separate, deep burn discs.
function engineBell(g, kit, cream) {
  const face = cel('#514D38', { floor: 0.33 });
  const jacket = cel('#393931', { floor: 0.37, steps: 4 });
  const lip = cel('#736754', { floor: 0.33 });
  const liner = cel('#343545', { floor: 0.34 });
  const center = new THREE.Matrix4().setPosition(0, BELL.y, 0);
  kit.put(radialTube([
    [BELL.disc, -8.30], [1.61, -8.38], [1.67, -8.34], [1.66, -8.20],
    [1.57, -7.90], [1.41, -7.48], [1.21, -6.93], [1.16, -6.56], [1.17, -6.03],
  ], 24), cream, center);
  kit.put(radialTube([[1.17, -6.65], [1.24, -6.49], [1.22, -6.02]], 18), cel('#295C48', { floor: 0.4 }), center);
  kit.add(new THREE.CircleGeometry(BELL.disc, 26).rotateY(Math.PI), face, 0, BELL.y, BELL.face);

  const mouths = NOZZLES.rings.flatMap(([radius, count]) => Array.from({ length: count }, (_, k) => {
    const a = TAU * (k + 0.25) / count;
    return [radius * Math.cos(a), BELL.y + radius * Math.sin(a)];
  }));
  const z0 = BELL.face;
  const end = z0 - NOZZLES.out;
  const r = NOZZLES.r;
  const burner = batch();
  const burnMat = basic('#111422', { fog: false });
  burnMat.map = canvasTex(64, 64, (pen, w, h) => {
    const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    light.addColorStop(0, '#FFFFFF');
    light.addColorStop(0.43, '#E7F4FF');
    light.addColorStop(0.66, '#365CC8');
    light.addColorStop(1, '#171823');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  for (const [x, y] of mouths) {
    kit.add(radialTube([[r * 0.99, end + 0.035], [r * 1.10, z0]], 12), jacket, x, y, 0);
    kit.add(radialTube([[r * 0.74, end - 0.009], [r * 0.99, end + 0.035]], 12), lip, x, y, 0);
    kit.add(radialTube([[r * 0.61, z0 - 0.055], [r * 0.74, end - 0.009]], 12), liner, x, y, 0);
    burner.add(new THREE.CircleGeometry(r * 0.62, 12).rotateY(Math.PI), burnMat, x, y, z0 - 0.06);
  }
  const [pilotX, pilotY] = mouths[10];
  const pilot = new THREE.Group();
  pilot.name = 'pe-nozzle-pilot-light';
  g.add(pilot);
  pilotLight(pilot, pilotX, pilotY, end + 0.10);
  const [burn] = burner.done(g);
  const halo = glow(g, '#6D91FF', 3.65, 0, BELL.y, end - 0.18, 0);
  const cores = batch();
  const mouthGlow = basic('#94C8FF', { additive: true, opacity: 0, fog: false });
  mouthGlow.map = halo.material.map;
  for (const [x, y] of mouths) {
    cores.add(new THREE.PlaneGeometry(0.55, 0.55).rotateY(Math.PI), mouthGlow, x, y, end - 0.014);
  }
  const [jets] = cores.done(g);
  const plumes = new THREE.Group();
  plumes.position.z = end;
  g.add(plumes);
  const flame = batch();
  const plumeMat = basic('#6C9CFF', { additive: true, opacity: 0.55, fog: false, side: THREE.DoubleSide });
  plumeMat.map = canvasTex(64, 128, (pen, w, h) => {
    const falloff = pen.createRadialGradient(w / 2, h * 0.77, 0, w / 2, h * 0.77, w * 0.49);
    falloff.addColorStop(0, '#FFFFFF');
    falloff.addColorStop(0.35, '#B1E3FF');
    falloff.addColorStop(0.78, 'rgba(56, 100, 255, 0.55)');
    falloff.addColorStop(1, 'rgba(18, 38, 255, 0)');
    pen.translate(0, h * 0.77);
    pen.scale(1, 3.4);
    pen.translate(0, -h * 0.77);
    pen.fillStyle = falloff;
    pen.fillRect(0, 0, w, h);
  });
  for (const [x, y] of mouths) {
    for (const rx of [0, Math.PI / 2]) {
      const blade = new THREE.PlaneGeometry(0.43, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
      flame.add(blade.rotateZ(rx), plumeMat, x, y, 0);
    }
  }
  flame.done(plumes);
  return { burn, face, pilot, plumes, jets, glow: halo };
}

///////////////
// Windows, portholes and fittings
///////////////

const VISOR = { half: 1.65, center: 0.80, shoulder: 1.36, rise: 0.067 };

function visorPoint(x, t, lift) {
  const sharedX = x * WIN.half / VISOR.half;
  const wing = clamp((Math.abs(x) - VISOR.center) / (VISOR.half - VISOR.center));
  const z = winAt(sharedX, t)[2] + 0.84 - 0.63 * t - 0.54 * wing ** 1.6;
  return onTop(x, z, lift);
}

function visorGlass() {
  const material = basic('#FFFFFF', { side: THREE.DoubleSide });
  material.map = canvasTex(192, 96, (pen, w, h) => {
    const fill = pen.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, '#A4D4E1');
    fill.addColorStop(0.48, '#D8F1F4');
    fill.addColorStop(1, '#93BDC9');
    pen.fillStyle = fill;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255,255,255,0.56)';
    pen.beginPath();
    pen.moveTo(w * 0.10, h * 0.72);
    pen.lineTo(w * 0.41, h * 0.14);
    pen.lineTo(w * 0.66, h * 0.14);
    pen.lineTo(w * 0.24, h * 0.72);
    pen.closePath();
    pen.fill();
  });
  return material;
}

// The frame follows the same nose datum as the bridge. Its sweep is greatest in the side returns.
function windowStrip(kit, frame, wall, glass) {
  const loop = (grow, lift) => {
    const edge = VISOR.half + grow;
    const head = -grow / 1.65;
    const sill = 1 + grow / 1.65;
    const corner = 0.095;
    const xs = anglesBetween(-edge + corner, edge - corner, 10);
    const ts = anglesBetween(head + 0.11, sill - 0.11, 4);
    const path = [
      ...xs.map((x) => [x, head]),
      [edge - corner * 0.29, head + 0.031],
      ...ts.map((t) => [edge, t]),
      [edge - corner * 0.29, sill - 0.031],
      ...xs.slice().reverse().map((x) => [x, sill]),
      [-edge + corner * 0.29, sill - 0.031],
      ...ts.slice().reverse().map((t) => [-edge, t]),
      [-edge + corner * 0.29, head + 0.031],
    ];
    return [...path, path[0]].map(([x, t]) => visorPoint(x, t, lift));
  };
  kit.put(sheet([loop(0.10, 0.021), loop(0.041, 0.104), loop(0, 0.102)]), frame, IDENTITY);
  kit.put(sheet([loop(0, 0.102), loop(0, VISOR.rise - 0.008)]), wall, IDENTITY);
  const { half, center, shoulder } = VISOR;
  const edges = [-half, -shoulder, -center, center, shoulder, half];
  for (const x of edges.slice(1, -1)) {
    const wide = Math.abs(x) === center ? 0.037 : 0.026;
    const strip = anglesBetween(0, 1, 4).map((t) => [visorPoint(x - wide, t, 0.101), visorPoint(x + wide, t, 0.101)]);
    kit.put(sheet(strip), frame, IDENTITY);
  }
  for (let i = 0; i < edges.length - 1; i += 1) {
    const [left, right] = edges.slice(i, i + 2);
    const cols = anglesBetween(left, right, Math.ceil((right - left) * 6));
    const ts = anglesBetween(0, 1, 4);
    const glassPoint = (x, t) => {
      const headOrSill = t === 0 || t === 1;
      const inset = headOrSill && Math.abs(x) === VISOR.half ? 0.075 : 0.012;
      return visorPoint(Math.sign(x) * (Math.abs(x) - inset), t, VISOR.rise);
    };
    const geometry = sheet(ts.map((t) => cols.map((x) => glassPoint(x, t))));
    const uv = ts.flatMap((t) => cols.flatMap((x) => [(x - left) / (right - left), 1 - t]));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    kit.put(geometry, glass, IDENTITY);
  }
}

function portGlass() {
  const glass = basic('#FFFFFF');
  glass.map = canvasTex(64, 64, (pen, w, h) => {
    const dark = pen.createLinearGradient(0, 0, w * 0.7, h);
    dark.addColorStop(0, '#5F8895');
    dark.addColorStop(0.52, '#253C46');
    dark.addColorStop(1, '#122833');
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#192F39';
    pen.lineWidth = w * 0.082;
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.466, 0, TAU);
    pen.stroke();
    pen.fillStyle = 'rgba(186,222,229,0.53)';
    pen.beginPath();
    pen.ellipse(w * 0.37, h * 0.35, w * 0.18, h * 0.045, -0.54, 0, TAU);
    pen.fill();
  });
  return glass;
}

function porthole(kit, p, n, rim, glass, r = 0.262) {
  const at = onto(p, n);
  const profile = [[r * 1.035, -0.019], [r, 0.072], [r * 0.79, 0.062]];
  kit.put(new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 12), rim, at);
  kit.put(new THREE.CircleGeometry(r * 0.795, 12).rotateX(-Math.PI / 2).translate(0, 0.056, 0), glass, at);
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

// The cream service plate is shallow and follows the flank rather than standing proud of it.
function servicePlate(kit, side, cream, edge) {
  const { z, half: wide, y: [lo, hi] } = SERVICE;
  const shape = rounded(z - wide, z + wide, lo, hi, 0.072, 12);
  const ring = (lift) => [...shape, shape[0]].map(([u, y]) => flank(u, y, side, lift));
  kit.put(sheet([ring(0.016), ring(0.056)]), edge, IDENTITY);
  kit.put(fan(ring(0.056).slice(0, -1), flank(z, (lo + hi) / 2, side, 0.052)), cream, IDENTITY);
}

// A small flat mark on a flank at z and height y: w along the hull, h up it.
function mark(kit, side, z, y, w, h, material, lift = 0.02) {
  kit.put(new THREE.PlaneGeometry(h, w).rotateX(-Math.PI / 2), material, onto(flank(z, y, side, lift), flankNormal(z, y, side)));
}

// A grille sits in a stepped cream bezel. The dark channel remains visible between the louvres.
function grille(kit, side, cream, dark, bronze) {
  const [z0, z1] = GRILLE.z;
  const [y0, y1] = GRILLE.y;
  const contour = (inset, lift) => {
    const edge = rounded(z0 + inset, z1 - inset, y0 + inset, y1 - inset, 0.18 - inset * 0.55, 12);
    return [...edge, edge[0]].map(([z, y]) => flank(z, y, side, lift));
  };
  kit.put(sheet([contour(0, 0.023), contour(0.06, 0.112), contour(0.16, 0.083)]), cream, IDENTITY);
  kit.put(sheet([contour(0.16, 0.083), contour(0.18, 0.039)]), bronze, IDENTITY);
  kit.put(sheet(patch(side, z0 + 0.17, z1 - 0.17, y0 + 0.16, y1 - 0.16, 0.045, 5, 2)), dark, IDENTITY);
  for (let i = 0; i < GRILLE.louvres; i += 1) {
    const z = THREE.MathUtils.lerp(z0 + 0.26, z1 - 0.26, i / (GRILLE.louvres - 1));
    const profile = [[-0.064, 0.060], [-0.04, 0.11], [0.056, 0.093]];
    const rows = anglesBetween(y0 + 0.14, y1 - 0.14, 2).map((y) => profile.map(([d, lift]) => flank(z + d, y, side, lift)));
    kit.put(sheet(rows), cream, IDENTITY);
  }
}

function flankFittings(kit, side, cream, seal, glass, frame, leaf, metal) {
  const { z, y: [lo, hi], half: w } = SIDE_DOOR;
  const lean = (y) => (y - (lo + hi) / 2) * 0.16;
  const loop = rounded(z - w, z + w, lo, hi, 0.13, 16);
  const doorPoint = ([u, y], lift) => flank(u + lean(y), y, side, lift);
  const edge = loop.map((p) => doorPoint(p, 0.041));
  const center = doorPoint([z, (lo + hi) / 2], 0.054);
  kit.put(fan(edge, center), leaf, IDENTITY);
  kit.put(ribbon(edge, 0.026, true), seal, IDENTITY);
  const glassY = hi - 0.37;
  const glassZ = z + lean(glassY) - 0.04;
  porthole(kit, flank(glassZ, glassY, side, 0.050), flankNormal(glassZ, glassY, side), frame, glass, 0.189);
  const lock = z + 0.16 + lean(4.87);
  mark(kit, side, lock, 4.87, 0.19, 0.081, seal, 0.065);
  const at = onto(flank(lock, 4.87, side, 0.070), flankNormal(lock, 4.87, side));
  kit.put(new THREE.BoxGeometry(0.041, 0.035, 0.14).translate(0, 0.024, 0), metal, at);

  const service = SERVICE.z;
  const [y0, y1] = SERVICE.y;
  servicePlate(kit, side, cream, frame);
  mark(kit, side, service, y1 - 0.19, 0.097, 0.09, seal, 0.078);
  mark(kit, side, service, y0 + 0.17, 0.16, 0.032, frame, 0.079);
  for (const y of [4.17, 4.03, 3.55, 3.42, 3.29]) mark(kit, side, service, y, 0.25, 0.035, seal, 0.046);
  for (const y of [4.17, 3.55]) {
    for (let k = 0; k < 3; k += 1) mark(kit, side, -5.4 - 0.105 * k, y, 0.03, 0.105, seal, 0.064);
  }
}

function axialProfile(profile, sides) {
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides);
}

function turret(kit, { tier, cream, glass, gun, dark, metal }) {
  const z = TURRET.z;
  const y = roofAt(0, z) - 0.012;
  const at = (h) => new THREE.Matrix4().setPosition(0, y + h, z);
  kit.put(axialProfile([[0.96, -0.092], [0.91, 0.083], [0.61, 0.29]], 12), tier, at(0));
  kit.put(axialProfile([[0.62, 0.265], [0.585, 0.328], [0.415, 0.347]], 12), cream, at(0));
  kit.put(new THREE.SphereGeometry(0.417, 12, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.72, 1), glass, at(0.33));
  kit.add(new THREE.CylinderGeometry(0.018, 0.025, 0.42, 6, 1, true), metal, 0, y + 0.74, z);
  kit.add(new THREE.SphereGeometry(0.046, 6, 2), cream, 0, y + 0.96, z);
  const root = [0, y + 0.24, z + 0.75];
  const shoulder = [0, y + 0.30, z + 0.97];
  const end = [0, y + 0.43, z + 1.52];
  taperedTube(kit, root, shoulder, 0.145, 0.123, dark);
  taperedTube(kit, shoulder, end, 0.098, 0.074, gun);
  const muzzle = [0, y + 0.465, z + 1.66];
  const matrix = barMatrix(end, muzzle);
  const tip = radialTube([[0.09, 0.1], [0.105, 0.92], [0.055, 1.0], [0.055, 0.65]], 6);
  kit.put(tip, metal, matrix);
  kit.put(new THREE.CircleGeometry(0.055, 8).translate(0, 0, 0.66), dark, matrix);
}

function spine(g, kit, { tier, cream, dark, lid, red, metal, rivet }) {
  const at = (x, z, lift) => {
    const p = onTop(x, z, lift);
    return onto(p, V(onTop(x, z, lift + 0.5)).sub(V(p)));
  };
  const z = SPINE.vent;
  kit.put(new THREE.BoxGeometry(0.89, 0.12, 0.81), cream, at(0, z, 0.023));
  kit.put(new THREE.BoxGeometry(0.76, 0.05, 0.70), dark, at(0, z, 0.072));
  for (let k = 0; k < 5; k += 1) {
    const v = z - 0.28 + 0.14 * k;
    kit.put(new THREE.CylinderGeometry(0.047, 0.047, 0.72, 4, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), metal, at(0, v, 0.095));
  }

  kit.put(new THREE.BoxGeometry(0.59, 0.057, 0.97), cream, at(-0.45, SPINE.panel, 0.026));
  kit.put(new THREE.CircleGeometry(0.092, 9).rotateX(-Math.PI / 2).scale(0.65, 1, 1.4), metal, at(-0.46, SPINE.panel + 0.13, 0.057));
  for (let k = 0; k < 3; k += 1) {
    const z = SPINE.panel - 0.31 + 0.31 * k;
    const hook = [[0.37, z + 0.055, 0.017], [0.37, z + 0.019, 0.14], [0.37, z - 0.073, 0.185]].map(([x, atZ, up]) => onTop(x, atZ, up));
    kit.bar(hook[0], hook[1], 0.053, 0.047, dark, 0.014);
    kit.bar(hook[1], hook[2], 0.053, 0.047, dark, 0.01);
  }
  const band = anglesBetween(Math.PI / 2 - 0.50, Math.PI / 2 + 0.50, 6).map((a, i) => {
    const lift = 0.018 + 0.010 * Math.sin(Math.PI * i / 6);
    return [[-0.185, 0.012], [-0.137, lift], [0.137, lift], [0.185, 0.012]].map(([dz, up]) => onSkin(SPINE.band + dz, a, up));
  });
  kit.put(sheet(band), red, IDENTITY);

  const h = SPINE.hatch;
  const collar = at(0, h, 0);
  kit.put(axialProfile([[0.70, -0.043], [0.69, 0.082], [0.52, 0.242]], 12), tier, collar);
  kit.put(axialProfile([[0.51, 0.218], [0.52, 0.257], [0.423, 0.255]], 12), cream, collar);
  kit.put(axialProfile([[0.421, 0.255], [0.407, 0.07]], 12), dark, collar);
  kit.put(new THREE.CircleGeometry(0.41, 12).rotateX(-Math.PI / 2), dark, at(0, h, 0.07));
  kit.put(new THREE.BoxGeometry(0.34, 0.085, 0.095), metal, at(0, h - 0.48, 0.247));
  const hatch = new THREE.Group();
  hatch.name = 'pe-bubble-hatch';
  hatch.position.set(0, roofAt(0, h) + 0.265, h - 0.47);
  g.add(hatch);
  const cap = batch();
  cap.add(axialProfile([[0.478, 0.005], [0.443, 0.042]], 12), metal, 0, 0, 0.47);
  cap.add(new THREE.SphereGeometry(0.446, 16, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.46, 1), lid, 0, 0.028, 0.47);
  cap.add(new THREE.BoxGeometry(0.25, 0.058, 0.10), rivet, 0, 0, 0.075);
  cap.done(hatch);
  return hatch;
}

export function setTopHatch(parts, open) {
  if (parts?.hatch) parts.hatch.rotation.x = -between(open, 0, 1) * (87 * Math.PI / 180);
}

// The lip and liner ring sit at the hull opening. The dark panel is inside the hull, under the lip.
function underside(kit, hull, edge, cream, bolt, panel) {
  const [b0, b1] = BAY.z;
  const zs = sections().filter((z) => z >= b0 && z <= b1);
  const outline = (inset, lift) => {
    const zsInset = zs.map((z) => THREE.MathUtils.lerp(b0 + inset, b1 - inset, (z - b0) / (b1 - b0)));
    const width = (z) => bayHalf(z) - inset;
    const tail = anglesBetween(-width(zsInset[0]), width(zsInset[0]), BODY.belly);
    const bow = anglesBetween(width(zsInset.at(-1)), -width(zsInset.at(-1)), BODY.belly);
    const path = [
      ...tail.map((x) => [x, zsInset[0]]),
      ...zsInset.slice(1, -1).map((z) => [width(z), z]),
      ...bow.map((x) => [x, zsInset.at(-1)]),
      ...zsInset.slice(1, -1).reverse().map((z) => [-width(z), z]),
    ];
    return [...path, path[0]].map(([x, z]) => onBelly(x, z, lift));
  };
  kit.put(sheet([outline(-0.015, 0.022), outline(0.103, 0.036)]), cream, IDENTITY);
  kit.put(sheet([outline(0.103, 0.036), outline(0.14, -0.12)]), edge, IDENTITY);
  const rows = zs.map((z0) => {
    const z = THREE.MathUtils.lerp(b0 + 0.14, b1 - 0.14, (z0 - b0) / (b1 - b0));
    const x = bayHalf(z) - 0.14;
    return anglesBetween(-x, x, BODY.belly).map((sx) => onBelly(sx, z, -0.12));
  });
  kit.put(sheet(rows), panel, IDENTITY);
  outline(0.048, 0.046).forEach((p, i) => {
    if (i % 2 || i === 2) return;
    const n = away(p).normalize();
    kit.put(new THREE.CircleGeometry(0.027, 5).rotateX(-Math.PI / 2), bolt, onto(p, n));
  });

  for (const [x, z] of PLATES) {
    const r = z > b1 ? 0.22 : 0.31;
    const loop = anglesBetween(0, TAU, 10).map((a) => [x + r * Math.cos(a) * 0.69, z + r * Math.sin(a)]);
    const ring = loop.map(([u, v]) => onBelly(u, v, 0.031));
    const p = onBelly(x, z, 0.028);
    if (z < b1 && Math.abs(x) < bayHalf(z) + r * 0.69) continue;
    kit.put(ribbon(ring.slice(0, -1), 0.027, true), edge, IDENTITY);
    const n = V(onBelly(x, z, 0.3)).sub(V(p));
    kit.put(new THREE.CircleGeometry(r * 0.92, 10).rotateX(-Math.PI / 2).scale(0.65, 1, 1), hull, onto(p, n));
  }

  const [z0, z1] = FAIRING.z;
  const frame = (half, start, end, lowerBy) => rounded(-half, half, start, end, 0.18, 12).map(([x, z]) => {
    const p = onBelly(x, z, 0);
    p[1] -= lowerBy;
    return p;
  });
  const top = frame(FAIRING.half, z0, z1, -0.03);
  const shoulder = frame(FAIRING.half - 0.035, z0 + 0.06, z1 - 0.06, FAIRING.deep * 0.73);
  const bottom = frame(FAIRING.half - 0.125, z0 + 0.12, z1 - 0.12, FAIRING.deep);
  const closed = (row) => [...row, row[0]];
  kit.put(sheet([closed(top), closed(shoulder)]), hull, IDENTITY);
  kit.put(sheet([closed(shoulder), closed(bottom)]), edge, IDENTITY);
  const mid = onBelly(0, (z0 + z1) / 2, FAIRING.deep);
  kit.put(fan(bottom, mid), hull, IDENTITY);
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
  const steel = cel(LANDING.edge, { floor: 0.3 });
  const tread = cel(LANDING.tread, { floor: 0.3 });
  const oleo = cel(LANDING.sleeve, { floor: 0.3 });
  const chrome = std(LANDING.rod, { rough: 0.45, metal: 0.35 });
  const skid = STAIR.foot - 0.58;
  for (const side of [-1, 1]) {
    const x = side * (STAIR.half + 0.06);
    kit.bar([x, 0.16, STAIR.foot - 0.02], [x, LOW - 0.12, STAIR.head + 0.04], 0.12, 0.34, rails);
    // The rail: a post at the foot, the middle and the head, and the handrail over them.
    const rail = side * (STAIR.half + 0.1);
    const posts = [[STAIR.foot - 0.1, stairY(STAIR.foot - 0.1)], [(STAIR.foot + STAIR.head) / 2, stairY((STAIR.foot + STAIR.head) / 2)], [STAIR.head + 0.12, LOW]];
    for (const [z, y] of posts) kit.add(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), rails, rail, y + 0.46, z);
    kit.bar([rail, posts[0][1] + 0.92, posts[0][0]], [rail, LOW + 0.92, posts[2][0]], 0.066, 0.066, rails, 0.04);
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
  kit.bar(head, knee, 0.14, 0.14, chrome, 0.06);
  kit.bar(head, sleeve, 0.23, 0.24, oleo, 0.04);
  kit.bar(knee, toe, 0.21, 0.13, rails, 0.06);
  kit.add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8).rotateZ(Math.PI / 2), oleo, ...knee);
  // The skid: a long green pad on the deck, its toe turned up, with a pivot across its back.
  kit.add(new THREE.BoxGeometry(0.63, 0.11, 0.55), rails, 0, 0.055, skid + 0.16);
  kit.add(new THREE.BoxGeometry(0.63, 0.10, 0.19), rails, 0, 0.116, skid + 0.48, 0, -0.5);
  kit.add(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8).rotateZ(Math.PI / 2), steel, 0, 0.08, skid + 0.03);
  kit.done(foot, true);
  return foot;
}

// The grey hood round the slot the stair comes down out of (15): a lip along each side of it,
// standing down from the belly clear of the rails and of the eye on the stair.
function hood(kit, grey) {
  const { z0, z1 } = OPENING;
  const zs = sections().filter((z) => z >= z0 && z <= z1);
  for (const side of [-1, 1]) {
    const rim = zs.map((z) => [
      onBelly(side * (OPENING.half + 0.17), z, 0.015),
      onBelly(side * (OPENING.half + 0.022), z, 0.085),
      onBelly(side * (OPENING.half - 0.006), z, -0.07),
    ]);
    kit.put(sheet(rim), grey, IDENTITY);
  }
}

// A cream strut under the belly at [x, z] (05, 06): a sleeve out of the belly, the chrome rod, a
// knuckle and a round dish foot. Built in a leg that folds up into it as the ship lifts.
function strut(g, x, z, cream, chrome) {
  const top = bellyAt(x, z) + 0.18;
  const foot = leg(g, [x, top, z]);
  const kit = batch();
  kit.add(new THREE.CylinderGeometry(0.24, 0.205, top - 0.75, 12), cream, x, (top + 0.75) / 2, z);
  kit.add(new THREE.CylinderGeometry(0.125, 0.125, 0.62, 8), chrome, x, 0.51, z);
  kit.add(new THREE.CylinderGeometry(0.19, 0.21, 0.18, 10), cream, x, 0.30, z);
  kit.add(new THREE.CylinderGeometry(0.27, 0.48, 0.22, 16), cream, x, 0.11, z);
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
    const zs = sections().filter((z) => z >= z0 && z <= z1);
    const rows = zs.map((z) => [[side * x, onBelly(x, z)[1], z], [side * x, ceiling, z]]);
    const geometry = sheet(rows);
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flat().flatMap(([, y, z]) => [z / 1.2, y / 1.2]), 2));
    place(g, new THREE.Mesh(geometry, lining), 0, 0, 0, false);
  }
  // The forward wall and the after bulkhead, each cut to the belly's curve at its foot; the
  // bulkhead has the doorway in it.
  const across = (z, door) => {
    const shape = new THREE.Shape();
    const n = 8;
    for (let k = 0; k <= n; k += 1) {
      const sx = -x + (2 * x * k) / n;
      const y = onBelly(sx, z)[1];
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
  box(g, 2 * DOOR.half + 0.035, 0.065, 0.435, std('#9AA0A4', { rough: 0.7 }), 0, LOW - 0.0325, z0 - 0.0875, false);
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
  const zs = sections().filter((z) => z >= OPENING.z0 && z <= OPENING.z1);
  const start = onBelly(OPENING.half, OPENING.z0);
  const end = onBelly(OPENING.half, OPENING.z1);
  const tilt = Math.atan2(end[1] - start[1], end[2] - start[2]);
  return [-1, 1].map((side) => {
    const x = side * OPENING.half;
    const y = (start[1] + end[1]) / 2;
    const pivot = hinge(g, x, y, zMid);
    pivot.rotation.x = -tilt;
    const rows = zs.map((z) => anglesBetween(0.009, OPENING.half, 2).map((u) => onBelly(side * u, z, 0.003)));
    const geometry = sheet(rows).translate(-x, -y, -zMid).rotateX(tilt);
    place(pivot, new THREE.Mesh(geometry, shell), 0, 0, 0, false);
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

export function build(g) {
  // The airframe moves independently of the berth's ground equipment.
  const frame = new THREE.Group();
  frame.name = 'pe-hull-frame';
  g.add(frame);
  const piece = Object.fromEntries(PIECES.map((name) => {
    const group = new THREE.Group();
    group.name = `pe-hull-${name}`;
    frame.add(group);
    return [name, group];
  }));
  const both = { floor: 0.38, side: THREE.DoubleSide };
  const shell = painted();
  const shade = cel('#379C67', both);
  const red = cel('#BE242D', { floor: 0.36, steps: 4 });
  const lipShade = cel('#821C2A', { floor: 0.45 });
  const fins = cel('#116C54', { floor: 0.53, steps: 5 });
  const cream = cel(SOURCE.cream, { floor: 0.48, steps: 4 });
  const grilleCream = cel('#BBB58A', { floor: 0.39, steps: 4 });
  const bronze = cel('#847D55', both);
  const dark = cel('#223730', both);
  const seam = basic('#234B3C', { side: THREE.DoubleSide });
  const rim = cel('#ADB28D', { floor: 0.38, steps: 4 });
  const glass = portGlass();
  const lid = std('#8FD8F5', { rough: 0.18, metal: 0.08, emissive: '#387085', flat: false, side: THREE.DoubleSide });
  lid.transparent = true;
  lid.opacity = 0.67;
  lid.depthWrite = false;
  const look = {
    tier: fins,
    cream,
    dark,
    lid,
    glass: std('#80B9D8', { rough: 0.20, metal: 0.1, emissive: '#356881', flat: false }),
    gun: cel('#495951', { floor: 0.42 }),
    metal: cel('#7B8F86', both),
    rivet: bronze,
    red,
  };

  body(piece.body, shell);
  const skinKit = batch();
  stripe(skinKit, red, lipShade);
  skinKit.done(piece.body, false);

  const finKit = batch();
  mainFin(piece.fins, finKit, fins, cream, red, bronze);
  for (const side of [1, -1]) lowerFin(finKit, side, fins, cream, red, bronze);
  finKit.done(piece.fins, true);

  const bellKit = batch();
  const bellMetal = cel('#BCC28F', { floor: 0.42, steps: 5 });
  const { burn, face, pilot, plumes, jets, glow: flare } = engineBell(piece.engine, bellKit, bellMetal);
  bellKit.done(piece.engine, true);

  const glassKit = batch();
  windowStrip(glassKit, cel('#218761', both), cel('#195B51', both), visorGlass());
  for (const side of [1, -1]) {
    for (const z of PORTS.z) porthole(glassKit, flank(z, PORTS.y, side, 0.012), flankNormal(z, PORTS.y, side), rim, glass);
  }
  const bowPort = 10.40;
  const angle = Math.PI / 2;
  porthole(glassKit, onSkin(bowPort, angle, 0.011), normalAt(bowPort, angle), rim, glass, 0.168);
  glassKit.done(piece.glass, false);

  const fitKit = batch();
  for (const side of [1, -1]) {
    grille(fitKit, side, grilleCream, dark, bronze);
    flankFittings(fitKit, side, cream, seam, glass, rim, basic('#60CD83'), look.metal);
  }
  turret(fitKit, look);
  const hatch = spine(piece.fittings, fitKit, look);
  underside(fitKit, shade, dark, cream, bronze, cel('#21695F', both));
  fitKit.done(piece.fittings, false);
  // The hood's lips fold up into the belly with the stair, so the belly is clean in flight.
  const lips = leg(piece.gear, [0, LOW, STAIR.head]);
  const hoodKit = batch();
  hood(hoodKit, cel(LANDING.edge, both));
  hoodKit.done(lips, false);

  // The way in: the nose stair, the lit shaft it climbs into, the doors at its head, the leaves
  // that close the belly in flight; and the two struts, each folding up into the belly as the nose
  // stair does.
  const stair = noseStair(piece.gear, cel(LANDING.skid, both));
  const rod = std(LANDING.rod, { rough: 0.45, metal: 0.35 });
  const sleeve = cel(LANDING.sleeve, { floor: 0.3 });
  const struts = STRUTS.map(([x, z]) => strut(piece.gear, x, z, sleeve, rod));
  shaft(piece.gear);
  const well = glow(piece.gear, '#FFC88A', 2.2, 0, 2.35, 5.6, 0.3);
  const door = doorLeaves(piece.gear);
  const leaves = bellyLeaves(piece.gear, shade);

  const gear = [stair, lips, ...struts];
  const parts = { stair, gear, leaves, burn, face, pilot, plumes, jets, glow: flare, door, hatch, well, frame, jumpAt: null };
  doors(0, parts);
  setTopHatch(parts, 0);
  engine(parts);
  return parts;
}

// The doors at the stair's head, as they open (ajar 0 shut to 1 open): the two leaves slide apart
// into the bulkhead, fully open before the feet may pass at 0.6.
export function doors(ajar, parts) {
  const k = between(ajar, ...LEAF.open);
  for (const leaf of parts?.door ?? []) leaf.position.x = leaf.userData.side * (DOOR.half / 2 + LEAF.travel * k);
}

const DIM = new THREE.Color('#111422');             // the nozzles on the berth, the engine cold
const BLUE = new THREE.Color('#CFE2FF');            // full burn, blue-white
const VIOLET = new THREE.Color(PAL.darkMatter);     // the dark matter flash
const HALO = new THREE.Color('#6F96FF');            // the glow round the face at full burn
const FACE_BASE = new THREE.Color('#514D38');
const FACE_COLD = new THREE.Color('#16140F');       // the face's own light, cold
const FACE_HOT = new THREE.Color('#283666');       // spill around the bright nozzle mouths (07)
const burning = new THREE.Color();

// The nozzles are dim on the berth. They burn blue at cruise and plume as the ship lifts.
// The dark matter flash adds a brief violet-white peak.
export function engine(parts, drive = {}) {
  if (!parts?.burn) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const t = drive.t ?? 0;
  if (phase === 'jump') parts.jumpAt ??= t;
  else parts.jumpAt = null;
  const level = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  const bright = parts.jumpAt === null ? 0 : flash((t - parts.jumpAt) / SECONDS.out);
  burning.copy(DIM).lerp(BLUE, level).lerp(VIOLET, bright);
  parts.burn.material.color.copy(burning);
  parts.face.color.copy(FACE_BASE).lerp(FACE_HOT, 0.45 * level);
  parts.face.emissive.copy(FACE_COLD).lerp(FACE_HOT, level).lerp(VIOLET, 0.45 * bright);
  parts.pilot.visible = level < 0.22;
  parts.jets.visible = level > 0.01;
  parts.jets.material.opacity = 0.92 * level;
  parts.glow.material.color.copy(DIM).lerp(HALO, level).lerp(VIOLET, bright);
  parts.glow.material.opacity = 0.24 * level + 0.28 * bright;
  parts.glow.scale.setScalar(3.45 + 1.8 * bright);
  if (parts.plumes) {
    const thrust = phase === 'orbit' ? 0.35 : 0.88;
    const reach = (thrust + 0.35 * bright) * between(level, 0.30, 1);
    parts.plumes.visible = reach > 0.01;
    parts.plumes.scale.set(1, 1, Math.max(1e-3, reach));
    parts.plumes.children[0].material.opacity = 0.76 * level;
  }
}
