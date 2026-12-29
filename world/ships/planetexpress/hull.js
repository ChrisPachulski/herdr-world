// The Planet Express airframe in hull metres. The belly stair, room line-up and flight pose use
// the same datum as shape.js. The skin, fin roots and nose lip follow the exterior reference frames.
import { THREE, std, basic, box, cyl, glow, sign, place, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { read, hull as hullglb, legs, grounded } from '../hullglb.js';
import { PAL, SOURCE, LANDING, FACE, batch, ribbed, cel } from './kit.js';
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
import { C, ZN, ZT, WIN, LOW, STAIR, OPENING, SHAFT, DOOR, belly, half, stripeY, onSkin as sharedSkin } from './shape.js';

const LEAF = { travel: 0.58, open: [0, 0.55] };
const SKIN = { side: '#63E18A', top: '#97F99A', shade: '#218655', shoulder: '#48B873' };
const SHEEN = '#5E8458';                            // what the shoulder's pale sheen adds to the mint
const TAU = 2 * Math.PI;
const LOGO = { x: 0.272, z: -5.2, y: 7.01, size: 2.32, ppm: 210 };
const BELL = { y: C + 0.07, face: -8.31, disc: 1.57 };
const NOZZLES = { rings: [[0, 1], [0.62, 6], [1.18, 13]], r: 0.242, out: 0.31 };

///////////////
// Shapes
///////////////

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);
const V = (p) => new THREE.Vector3(...p);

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

///////////////
// The body
///////////////

// The skin's stations along z, as the code-built hull had them: the shaft and the belly leaves
// stand on them.
const BAY_Z = [-1.35, 3.28];
const SECTION_ROWS = 32;
function sections() {
  const edges = [OPENING.z0, OPENING.z1, ...BAY_Z];
  const zs = Array.from({ length: SECTION_ROWS + 1 }, (_, k) => ZT + (ZN - ZT) * (1 - (1 - k / SECTION_ROWS) ** 1.65));
  return [...zs.filter((z) => edges.every((e) => Math.abs(e - z) > 0.045)), ...edges].sort((a, b) => a - b);
}

const anglesBetween = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => THREE.MathUtils.lerp(a, b, k / n));

// Today's saturated mint, unlit and untoned: the face lit toward the key light blends to the pale
// top, the face away from it to the deep shade. side 1 is the mint over the stripe, -1 the green
// under it, as the model's 'hull' and 'belly' paints are. Over the top a broad pale sheen lies
// along the shoulder, where frames 03 and 50 draw it, and the belly darkens toward the keel. side 0
// is the hairline seams': the tone of the skin under them, whichever half, at 0.74 of it.
function painted(side) {
  const material = new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false, side: side === 0 ? THREE.DoubleSide : THREE.FrontSide });
  const tones = Object.fromEntries(Object.entries(SKIN).map(([k, v]) => [k, { value: new THREE.Color(v) }]));
  const upper = 'mix(skinSide, skinTop, smoothstep(0.37, 0.81, light)) + sheen * (1.0 - smoothstep(0.80, 0.97, light))';
  const lower = 'mix(skinShade, skinShoulder, smoothstep(-0.96, 0.15, light)) * mix(0.84, 1.0, smoothstep(-0.98, -0.55, n.y))';
  const pick = side > 0 ? upper : side < 0 ? lower : `(n.y > -0.08 ? ${upper} : ${lower}) * 0.74`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { skinSide: tones.side, skinTop: tones.top, skinShade: tones.shade, skinShoulder: tones.shoulder, skinSheen: { value: new THREE.Color(SHEEN) } });
    shader.vertexShader = shader.vertexShader.replace('void main() {', `
      varying vec3 vSkinNormal;
      void main() {
        vSkinNormal = normal;
    `);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
      uniform vec3 skinSide;
      uniform vec3 skinTop;
      uniform vec3 skinShade;
      uniform vec3 skinShoulder;
      uniform vec3 skinSheen;
      varying vec3 vSkinNormal;
      void main() {
      `)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 n = normalize(vSkinNormal);
        float light = dot(n, normalize(vec3(0.21, 0.88, 0.42)));
        float band = smoothstep(0.42, 0.62, light) * (1.0 - smoothstep(0.70, 0.86, light));
        vec3 sheen = skinSheen * band;
        vec3 tone = ${pick};
        vec4 diffuseColor = vec4(min(tone, vec3(1.0)), opacity);
      `);
  };
  material.customProgramCacheKey = () => 'pe-skin-' + side;
  return material;
}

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

// The engine's light, laid on the model's bell: the burn disc in each of the twenty nozzle mouths,
// the PILOT LIGHT sign in the eleventh, the cores, the halo and the plumes. The bell, its face and
// the nozzles themselves are the model's (hull.glb).
function engineLight(g) {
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
  for (const [x, y] of mouths) burner.add(new THREE.CircleGeometry(r * 0.62, 24).rotateY(Math.PI), burnMat, x, y, z0 - 0.06);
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
  return { burn, pilot, plumes, jets, glow: halo };
}

// The windscreen's picture, its five panes side by side as fitGlass() lays them (`widths`, left to
// right from ahead): pale sky glass over the top, darker toward the sill where the bridge shows
// through, the three seat backs at the console behind the middle panes, and a white streak of the
// hangar's light across each pane.
function visorMap(widths) {
  const total = widths.reduce((sum, w) => sum + w, 0);
  return canvasTex(1024, 128, (pen, w, h) => {
    const fill = pen.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, '#A4D4E1');
    fill.addColorStop(0.36, '#D8F1F4');
    fill.addColorStop(0.58, '#7FA9B6');
    fill.addColorStop(1, '#3E6573');
    pen.fillStyle = fill;
    pen.fillRect(0, 0, w, h);
    let at = 0;
    const spans = widths.map((wide) => {
      const span = [at * w, (at + wide / total) * w];
      at += wide / total;
      return span;
    });
    const middle = Math.floor(spans.length / 2);
    const seat = (x, wide) => {
      pen.fillStyle = 'rgba(70,58,42,0.6)';
      pen.beginPath();
      pen.roundRect(x - wide / 2, h * 0.5, wide, h * 0.62, wide * 0.32);
      pen.fill();
      pen.fillStyle = 'rgba(150,124,80,0.34)';
      pen.beginPath();
      pen.roundRect(x - wide * 0.38, h * 0.56, wide * 0.76, h * 0.12, wide * 0.1);
      pen.fill();
    };
    if (spans.length >= 3) {
      const [m0, m1] = spans[middle];
      seat((m0 + m1) / 2, (m1 - m0) * 0.3);
      seat(spans[middle - 1][1] - (m1 - m0) * 0.2, (m1 - m0) * 0.24);
      seat(spans[middle + 1][0] + (m1 - m0) * 0.2, (m1 - m0) * 0.24);
    }
    for (const [a, b] of spans) {
      const s = b - a;
      pen.fillStyle = 'rgba(255,255,255,0.6)';
      pen.beginPath();
      pen.moveTo(a + s * 0.10, h * 0.78);
      pen.lineTo(a + s * 0.41, h * 0.10);
      pen.lineTo(a + s * 0.62, h * 0.10);
      pen.lineTo(a + s * 0.25, h * 0.78);
      pen.closePath();
      pen.fill();
      pen.fillStyle = 'rgba(255,255,255,0.32)';
      pen.beginPath();
      pen.moveTo(a + s * 0.30, h * 0.78);
      pen.lineTo(a + s * 0.66, h * 0.10);
      pen.lineTo(a + s * 0.71, h * 0.10);
      pen.lineTo(a + s * 0.36, h * 0.78);
      pen.closePath();
      pen.fill();
      pen.fillStyle = 'rgba(16,44,52,0.55)';
      pen.fillRect(a, 0, Math.max(2, s * 0.012), h);
      pen.fillRect(b - Math.max(2, s * 0.012), 0, Math.max(2, s * 0.012), h);
    }
  });
}

// The windscreen's glass: its picture is laid in build(), once the panes are fitted to it.
function visorGlass() {
  return basic('#FFFFFF', { side: THREE.DoubleSide });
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

// The model's uvs run in metres over the whole hull; a pane's or a porthole's drawn highlights
// need each piece of glass to span its own picture. Splits a glass mesh into its pieces (faces
// joined by shared corners), lays each flat on the plane it faces, and fits it to the square:
// every porthole to the whole picture, or with `strip` the windscreen's panes side by side across
// it, left to right as seen from ahead, each as wide as it is across.
const FITTED = new WeakSet();
function fitGlass(geometry, strip = false) {
  if (FITTED.has(geometry)) return;
  FITTED.add(geometry);
  const pos = geometry.attributes.position;
  const count = pos.count;
  const index = geometry.index ? geometry.index.array : Array.from({ length: count }, (_, k) => k);
  const keys = new Map();
  const weld = Array.from({ length: count }, (_, k) => {
    const key = [pos.getX(k), pos.getY(k), pos.getZ(k)].map((v) => Math.round(v * 1e4)).join(',');
    if (!keys.has(key)) keys.set(key, keys.size);
    return keys.get(key);
  });
  const parent = Array.from({ length: keys.size }, (_, k) => k);
  const root = (k) => (parent[k] === k ? k : (parent[k] = root(parent[k])));
  for (let t = 0; t < index.length; t += 3) {
    const a = root(weld[index[t]]);
    parent[root(weld[index[t + 1]])] = a;
    parent[root(weld[index[t + 2]])] = a;
  }
  const pieces = new Map();
  for (let k = 0; k < count; k += 1) {
    const r = root(weld[k]);
    if (!pieces.has(r)) pieces.set(r, []);
    pieces.get(r).push(k);
  }
  const p = new THREE.Vector3();
  const flat = [...pieces.values()].map((list) => {
    const mid = new THREE.Vector3();
    for (const k of list) mid.add(p.fromBufferAttribute(pos, k));
    mid.divideScalar(list.length);
    // The way the piece faces: out from the hull's long axis, toward the nose ahead of the visor.
    const n = new THREE.Vector3(mid.x, mid.y - stripeY(mid.z), Math.max(0, mid.z - WIN.sill) * 2.2).normalize();
    const u = Math.abs(n.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const flat = list.map((k) => [k, p.fromBufferAttribute(pos, k).dot(u), p.dot(v)]);
    const [u0, u1] = [Math.min(...flat.map((f) => f[1])), Math.max(...flat.map((f) => f[1]))];
    const [v0, v1] = [Math.min(...flat.map((f) => f[2])), Math.max(...flat.map((f) => f[2]))];
    return { x: mid.x, flat, u0, u1, v0, v1 };
  });
  const uv = new Float32Array(count * 2);
  if (strip) flat.sort((a, b) => a.x - b.x);
  const total = strip ? flat.reduce((sum, f) => sum + (f.u1 - f.u0), 0) : 1;
  let at = 0;
  for (const f of flat) {
    const wide = strip ? (f.u1 - f.u0) / total : 1;
    for (const [k, fu, fv] of f.flat) {
      uv[2 * k] = at + wide * ((fu - f.u0) / Math.max(1e-6, f.u1 - f.u0));
      uv[2 * k + 1] = (fv - f.v0) / Math.max(1e-6, f.v1 - f.v0);
    }
    if (strip) at += wide;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.userData.panes = flat.map((f) => f.u1 - f.u0);
}

export function setTopHatch(parts, open) {
  if (parts?.hatch) parts.hatch.rotation.x = -between(open, 0, 1) * (87 * Math.PI / 180);
}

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

// The hull as Blender models it (blender/ beside this file writes hull.glb), read once as the
// module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The paints of the model's materials (blender/measures.py PAINTS), by name: today's hull's own
// materials and colours, so the model wears the paint the code-built hull wore.
function paintsOf(m) {
  const both = { floor: 0.38, side: THREE.DoubleSide };
  const lid = std('#8FD8F5', { rough: 0.18, metal: 0.08, emissive: '#387085', flat: false, side: THREE.DoubleSide });
  lid.transparent = true;
  lid.opacity = 0.67;
  lid.depthWrite = false;
  const metal = cel('#7B8F86', both);
  return {
    hull: painted(1),
    belly: painted(-1),
    hull2: painted(1),
    seam: painted(0),
    door: basic('#60CD83'),
    stripe: cel('#BE242D', { floor: 0.36, steps: 4 }),
    stripe_under: cel('#821C2A', { floor: 0.45 }),
    fin: cel('#116C54', { floor: 0.53, steps: 5 }),
    visor_frame: cel('#218761', both),
    visor_wall: cel('#195B51', both),
    cream: cel(SOURCE.cream, { floor: 0.48, steps: 4 }),
    grille: cel('#BBB58A', { floor: 0.39, steps: 4 }),
    bell: cel('#BCC28F', { floor: 0.42, steps: 5 }),
    rim: cel('#ADB28D', { floor: 0.38, steps: 4 }),
    bronze: cel('#ADB28D', { floor: 0.38, steps: 4 }),
    neck: cel('#295C48', { floor: 0.4 }),
    bay: basic('#409F6B', both),
    dark: cel('#223730', both),
    ink: basic('#234B3C', { side: THREE.DoubleSide }),
    metal,
    gun: cel('#495951', { floor: 0.42 }),
    glass: portGlass(),
    visor_glass: visorGlass(),
    dome_glass: std('#80B9D8', { rough: 0.20, metal: 0.1, emissive: '#356881', flat: false }),
    lid_glass: lid,
    nozzle_face: cel('#514D38', { floor: 0.33 }),
    nozzle: cel('#393931', { floor: 0.37, steps: 4 }),
    nozzle_lip: cel('#736754', { floor: 0.33 }),
    nozzle_bore: cel('#343545', { floor: 0.34 }),
    shaft: cel('#7FB495', both),
    gear_cream: cel(LANDING.sleeve, { floor: 0.3 }),
    gear_rod: cel('#8E9894', { floor: 0.4, steps: 5 }),
    gear_green: cel(LANDING.skid, both),
    gear_tread: cel(LANDING.tread, both),
    gear_edge: cel(LANDING.edge, both),
    ground: cel(LANDING.bearing, { floor: 0.3 }),
    ground_grate: cel('#667573', { floor: 0.35 }),
    ground_band: cel('#C7A942', { floor: 0.4 }),
    lamp_red: { color: '#D73F50', kind: 'lamp' },
    other: m?.hull ?? cel('#58D68A', both),
  };
}

// In the underside view (12) the trapezoid is flush green with a thin dark
// joint. Recess the model's raised cream surround into the skin and bring
// the gasket and door just clear of the facets on the long curved bottom.
// GLB surfaces share their buffers between ships, including the far hull.
function fitBay(mesh, paints) {
  if (mesh.material === paints.bay) {
    mesh.position.y -= 0.055;
    return;
  }
  if (mesh.material !== paints.cream && mesh.material !== paints.dark) return;
  const geometry = mesh.geometry.clone();
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i);
    if (p.getY(i) < 1.6 && z >= BAY_Z[0] - 0.04 && z <= BAY_Z[1] + 0.04 && Math.abs(p.getX(i)) < 1.45) {
      p.setY(i, p.getY(i) + (mesh.material === paints.cream ? 0.08 : -0.04));
    }
  }
  mesh.geometry = geometry;
}

// Each group is named so the hull, engine and moving gear can be counted.
const PIECES = ['body', 'engine', 'gear'];

export function build(g, m) {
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
  const paints = paintsOf(m);
  const made = hullglb(piece.body, BYTES, paints, { wear: 'none' });
  // Each pane and porthole spans its own picture, so the streaks and rings drawn on it show.
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    if (child.parent === made.nodes.body) fitBay(child, paints);
    if (child.material === paints.glass) fitGlass(child.geometry);
    if (child.material === paints.visor_glass) {
      fitGlass(child.geometry, true);
      paints.visor_glass.map ??= visorMap(child.geometry.userData.panes);
    }
  });
  made.root.traverse((child) => {
    if (child.isMesh && (child.material === paints.hull || child.material === paints.belly)) child.castShadow = child.receiveShadow = true;
  });
  // What stays on the berth hangs off g beside flight.js groundRig()'s base, never off the frame.
  for (const group of Object.values(grounded(made, ['ground']))) g.add(group);
  const hatch = made.nodes.hatch;
  hatch.name = 'pe-bubble-hatch';
  // The roundel on both faces of the tail fin, where the model's fin face is smooth.
  for (const side of [1, -1]) {
    sign(piece.body, LOGO.size, LOGO.size, roundel(side > 0), { x: side * LOGO.x, y: LOGO.y, z: LOGO.z, ry: side * (Math.PI / 2), transparent: true, ppm: LOGO.ppm });
  }
  const { burn, pilot, plumes, jets, glow: flare } = engineLight(piece.engine);

  // The gear: each leg the model's own node on its pivot, folding into the belly as the ship lifts.
  const legsOf = legs(made, { stair: [0, LOW, STAIR.head], lips: [0, LOW, STAIR.head], strut_aft: [-1.25, 2.121, -2.75], strut_fore: [1.25, 1.716, 0.2] });
  const stair = legsOf.stair;
  // The way in: the lit shaft the stair climbs into, the doors at its head and the leaves that
  // close the belly in flight.
  shaft(piece.gear);
  const well = glow(piece.gear, '#FFC88A', 2.2, 0, 2.35, 5.6, 0.3);
  const door = doorLeaves(piece.gear);
  const leaves = bellyLeaves(piece.gear, paints.belly);

  const gear = [stair, legsOf.lips, legsOf.strut_aft, legsOf.strut_fore];
  const parts = { stair, gear, leaves, burn, face: paints.nozzle_face, pilot, plumes, jets, glow: flare, door, hatch, well, frame, jumpAt: null };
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
