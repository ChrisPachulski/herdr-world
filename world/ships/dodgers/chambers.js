// The transporter, energy core and briefing room, from frames 34–37. The floor plan
// supplies their connections and the pad and lectern positions.
import { THREE, glow, canvasTex, mix, std } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN, DOORWAYS as WAYS, TRANSPORTER, TRANSPORTER_TREAD, TRANSPORTER_WEDGE, CORE, CARGO, BRIEFING, BRIEF_DOOR, PASSAGE, PORTBAY, CONTROL } from './plan.js';
import { PAL, TAU, cel, lit, pick, rod, ring, hash, clamp, smooth } from './kit.js';

export const AREAS = [PLAN.transporter, PLAN.core, PLAN.briefing];
export const DOORWAYS = [WAYS.transporterDoor, WAYS.briefingDoors, WAYS.coreDoor];

///////////////
// Chamber colors
///////////////

const TONE = {
  tWall: '#466B59',
  tWallLit: '#628667',
  tBand: '#35554C',
  tFloor: '#304D49',
  tFloorLit: '#58785C',
  tCeiling: '#283D3F',
  tNiche: '#31474A',
  tStep: '#427859',
  tPadSide: '#51794F',
  pad: '#E5D997',
  padLit: '#FFF2BC',
  tPipe: '#5D9778',
  tDark: '#314744',
  tWheel: '#668C65',
  rimEdge: '#D8E97E',
  beadDim: '#BFCF63',
  lamp: '#FFDE9E',
  cWall: '#516A3B',
  cTrace: '#344F31',
  cPad: '#738456',
  cFloor: '#30473C',
  cFloorLit: '#5B7147',
  cCeiling: '#283F38',
  cColumn: '#164537',
  cCollar: '#29694E',
  brass: '#92894A',
  crystal: '#C4C86A',
  crystalHot: '#E3DF89',
  bWall: '#478269',
  bWallFleck: '#669580',
  bFloor: '#2B4944',
  bSeam: '#283F3F',
  bCeiling: '#283E42',
  bRecess: '#385F53',
  bSlat: '#789689',
  bDoor: '#4A7069',
  bRelief: '#83A58B',
  bFrame: '#5E7C74',
  bGrille: '#2C4745',
  bLectern: '#426658',
  bLecternTop: '#789775',
};

///////////////
// Measures
///////////////

// A door in a round room's wall, toward `bearing` from its middle `at`. The room's floor is walked
// out to `walk` and its wall stands at `wall`; the passage beyond is walked `pass` either side of
// the door's middle. The opening is that wide plus the margin that keeps the eye off its jambs; its
// flat wall stands where the jambs are that margin outside the room's walk and no nearer the
// middle than the round wall's ends. Returns where the flat wall stands and which way it faces into
// the room, the opening's half width and height, the flat wall's half width, and how far either
// side of the bearing the round wall stops.
const KEEP = 0.17;
function doorAt(at, walk, wall, pass, bearing, high) {
  const half = pass + KEEP;
  const span = half + 0.2;
  const gap = Math.asin(span / wall);
  const out = Math.max(wall * Math.cos(gap), Math.sqrt((walk + KEEP) ** 2 - half * half));
  return {
    at: [at[0] + out * Math.sin(bearing), at[1] + out * Math.cos(bearing)],
    yaw: bearing,
    bearing,
    out,
    back: out - wall * Math.cos(gap),               // how far the round wall's ends stand into the room from the flat wall
    half,
    span,
    high,
    gap,
  };
}

// The transporter room: the wall a little beyond the floor walked; the door where the cross
// passage meets it; the round shaft the raised bell goes up into, and how far it rises; the bar
// of beads between the pipes' tops, the pipe overhead the levers hang from, and the levers; the
// arched niches either side. TRANSPORTER in plan.js holds the rest.
const T = {
  at: TRANSPORTER.at,
  wall: TRANSPORTER.r + 0.25,
  ceiling: TRANSPORTER.ceiling,
  pad: TRANSPORTER.pad,
  shaft: { r: 0.71, top: 5.1 },
  raise: 2.31,
  bar: 2.83,
  overhead: 3.28,
  levers: TRANSPORTER.pipes.map(([x, z]) => [x - 0.10, z + 0.11 * Math.sign(TRANSPORTER.pad[1] - z)]).reverse(),
  handle: 2.08,
  niche: { half: 0.78, spring: 2.59, rise: 0.57, deep: 0.22, slats: 3 },
  niches: [-0.4, -(Math.PI - 0.4)],
};
T.door = doorAt(T.at, TRANSPORTER.r, T.wall, PASSAGE.cross.half[1], Math.PI / 2, WAYS.transporterDoor.span[1]);

// Rim to neck. The shoulder and skirt each turn back steeply enough to catch a second reflection.
const BELL = [[0.67, 0], [0.81, 0.08], [0.88, 0.18], [0.87, 0.26], [0.78, 0.38],
  [0.69, 0.5], [0.66, 0.64], [0.60, 1.22], [0.55, 1.87], [0.52, 2.01],
  [0.43, 2.12], [0.24, 2.22], [0.15, 2.30], [0.13, 2.42], [0.15, 2.52]];
const BELL_LAMP = 1.99;

const C = {
  at: CORE.at,
  wall: CORE.r + 0.18,
  ceiling: CORE.ceiling,
  mid: 2.04,
  capsule: [0.34, 1.42],
  cargoHalf: CARGO.half[1] + 0.24,
};
C.door = doorAt(C.at, CORE.r, C.wall, PORTBAY.half[0], 0, WAYS.coreDoor.span[1]);
const cargoSill = C.at[0] - Math.sqrt(C.wall ** 2 - C.cargoHalf ** 2);
C.cargo = {
  at: [cargoSill - 0.12, C.at[1]],
  bearing: -Math.PI / 2,
  yaw: -Math.PI / 2,
  half: CARGO.half[1] + KEEP,
  high: WAYS.cargoDoor.span[1],
  span: C.cargoHalf + 0.04,
  back: 0.12,
  gap: Math.asin(C.cargoHalf / C.wall),
};

const B = {
  at: BRIEFING.at,
  wall: BRIEFING.r + 0.2,
  ceiling: BRIEFING.ceiling,
  recess: { half: 1.19, spring: 2.17, rise: 0.59, deep: 0.16, slats: 4 },
  cornice: 3.19,
};
B.door = doorAt(B.at, BRIEFING.r, B.wall, PLAN.briefing.shapes[1].half[1], Math.PI / 2, WAYS.briefingDoors.span[1]);
B.door.out = BRIEF_DOOR.out;
B.door.at = [B.at[0] + B.door.out, B.at[1]];
B.door.back = B.door.out - B.wall * Math.cos(B.door.gap);
B.bearings = Array.from({ length: BRIEFING.recesses }, (_, i) => Math.PI / 2 + ((i + 1) * TAU) / (BRIEFING.recesses + 1));

///////////////
// Rounded shapes
///////////////

// The rooms' paint, shaded smoothly: every fitting here has rolled edges or round sides.
const paint = (color, o = {}) => std(color, { ...o, flat: false });

// An outline of [radius, height] points with each corner between its ends rolled to about `r`.
function eased(profile, r, steps = 2) {
  const out = [profile[0]];
  for (let i = 1; i < profile.length - 1; i += 1) {
    const [a, b, c] = [profile[i - 1], profile[i], profile[i + 1]];
    const [back, on] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const cut = Math.min(r, back * 0.45, on * 0.45);
    const from = [0, 1].map((k) => b[k] + ((a[k] - b[k]) * cut) / back);
    const to = [0, 1].map((k) => b[k] + ((c[k] - b[k]) * cut) / on);
    for (let j = 0; j <= steps; j += 1) {
      const t = j / steps;
      out.push([0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * b[k] + t * t * to[k]));
    }
  }
  out.push(profile.at(-1));
  return out;
}

// A smooth outline through the same [radius, height] points, for blown glass.
function flowing(profile, steps = 3) {
  const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  return curve.getPoints((profile.length - 1) * steps).map(({ x, y }) => [x, y]);
}

// A box with rounded edges, mapped and painted as a BoxGeometry is: `materials` in its order,
// +x -x +y -y +z -z, sides beside each other in one paint drawn together.
const BOX_SIDES = [
  [1, (x, y, z) => [0.5 + z, 0.5 + y]], [0, (x, y, z) => [0.5 - z, 0.5 + y]],
  [3, (x, y, z) => [0.5 + x, 0.5 + z]], [2, (x, y, z) => [0.5 + x, 0.5 - z]],
  [5, (x, y) => [0.5 - x, 0.5 + y]], [4, (x, y) => [0.5 + x, 0.5 + y]],
];
function easedBox(w, h, d, r, materials) {
  const geometry = roundedBox(w, h, d, r, 2);
  const { position } = geometry.attributes;
  const each = position.count / 6;
  const uv = [];
  BOX_SIDES.forEach(([side, uvAt], i) => {
    for (let k = i * each; k < (i + 1) * each; k += 1) uv.push(...uvAt(position.getX(k) / w, position.getY(k) / h, position.getZ(k) / d));
    const last = geometry.groups.at(-1);
    if (last && materials[last.materialIndex] === materials[side]) last.count += each;
    else geometry.addGroup(i * each, each, side);
  });
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(geometry, materials);
}

// A square-sided stand with rounded edges, narrowing to `k` of its foot at the top, mapped once
// round its four sides.
function taperedStand(w, h, d, r, k, material) {
  const geometry = roundedBox(w, h, d, r, 2);
  const { position } = geometry.attributes;
  const each = position.count / 6;
  const uv = [];
  const within = (v) => clamp(v + 0.5);
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const side = Math.floor(i / each);
    const turn = [2 + within(-z / d), within(z / d), 0, 0, 3 + within(x / w), 1 + within(-x / w)][side];
    uv.push(turn / 4, y / h + 0.5);
    const narrow = 1 + (k - 1) * (y / h + 0.5);
    position.setXYZ(i, x * narrow, y, z * narrow);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(smoothed(geometry), material);
}

// A six-sided crystal along y about its middle, its corners and ends eased.
function crystalPrism(top, bottom, tall) {
  const corner = (i) => [bottom * Math.sin((i * TAU) / 6), bottom * Math.cos((i * TAU) / 6)];
  const points = Array.from({ length: 6 }, (_, i) => eased([corner(i - 1), corner(i), corner(i + 1)], bottom * 0.24).slice(1, -1)).flat();
  const roll = 0.018;
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), {
    depth: tall - roll * 2, bevelThickness: roll, bevelSize: roll, bevelOffset: -roll, bevelSegments: 3,
  });
  geometry.translate(0, 0, roll - tall / 2).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const k = 1 + (top / bottom - 1) * (position.getY(i) / tall + 0.5);
    position.setXYZ(i, position.getX(i) * k, position.getY(i), position.getZ(i) * k);
  }
  return smoothed(geometry);
}

// The outline of a door leaf's raised panel, on the line drawLeaf draws, as points about the
// leaf's middle; `relief` is the briefing room's.
function leafPanel(w, h, relief) {
  const path = new THREE.Path();
  if (relief) {
    const [m, e, lobe] = [w * 0.16, w * 0.84, w * 0.2];
    path.moveTo(m, h * 0.95);
    path.lineTo(m, h * 0.24);
    path.quadraticCurveTo(m, h * 0.06, e, h * 0.07);
    path.lineTo(e, h * 0.3);
    path.absarc(e, h * 0.3 + lobe, lobe, -Math.PI / 2, Math.PI / 2, true);
    path.lineTo(e, h * 0.53);
    path.absarc(e, h * 0.53 + lobe, lobe, -Math.PI / 2, Math.PI / 2, true);
    path.lineTo(e, h * 0.95);
  } else {
    const [x0, x1, y0, y1, r] = [w * 0.14, w * 0.86, h * 0.08, h * 0.92, 0.03];
    path.moveTo(x0 + r, y0);
    path.lineTo(x1 - r, y0);
    path.quadraticCurveTo(x1, y0, x1, y0 + r);
    path.lineTo(x1, y1 - r);
    path.quadraticCurveTo(x1, y1, x1 - r, y1);
    path.lineTo(x0 + r, y1);
    path.quadraticCurveTo(x0, y1, x0, y1 - r);
    path.lineTo(x0, y0 + r);
    path.quadraticCurveTo(x0, y0, x0 + r, y0);
  }
  return path.getPoints(6).map(({ x, y }) => new THREE.Vector2(x - w / 2, h / 2 - y));
}

///////////////
// Small helpers
///////////////

// Glass as the series paints it: almost clear, with a bright line where its surface turns away
// from the eye. `shine` brightens the line, for the bell and the beads as the beam gathers.
const GLASS_VERTEX = `
varying vec3 normalAt;
varying vec3 viewAt;
varying float profileY;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  normalAt = normalize(normalMatrix * normal);
  viewAt = normalize(-at.xyz);
  profileY = position.y;
  gl_Position = projectionMatrix * at;
}`;

const GLASS_FRAGMENT = `
uniform vec3 edge;
uniform vec3 fill;
uniform vec3 reflected;
uniform vec3 skirt;
uniform float body;
uniform float shine;
varying vec3 normalAt;
varying vec3 viewAt;
varying float profileY;
void main() {
  vec3 normal = normalize(normalAt);
  vec3 view = normalize(viewAt);
  float grazing = 1.0 - abs(dot(normal, view));
  float front = gl_FrontFacing ? 1.0 : 0.0;
  float lip = smoothstep(0.63, 0.98, grazing);
  float fold = smoothstep(0.27, 0.77, grazing) * (1.0 - lip);
  vec3 gloss = reflect(-view, normal);
  float key = pow(max(0.0, dot(gloss, normalize(vec3(0.62, 0.68, 0.44)))), 21.0);
  float rim = pow(max(0.0, dot(gloss, normalize(vec3(-0.81, 0.50, 0.27)))), 10.0);
  vec3 color = mix(fill, reflected, fold * 0.85 + (1.0 - front) * 0.28);
  vec3 rimColor = mix(reflected, edge, front);
  rimColor = mix(rimColor, rimColor * skirt, (1.0 - smoothstep(0.17, 0.45, profileY)) * 0.91);
  color = mix(color, rimColor, lip) * shine;
  color += reflected * (key + rim * 0.35) * front;
  float alpha = body * (0.48 + front * 0.52) + lip * 0.85 + fold * 0.22 + front * (key * 0.64 + rim * 0.25);
  gl_FragColor = vec4(color, min(alpha, 0.96));
  #include <colorspace_fragment>
}`;

function glassy(edge, fill, body = 0.12, reflected = '#73E7CF', skirt = null) {
  return new THREE.ShaderMaterial({
    uniforms: {
      edge: { value: new THREE.Color(edge) },
      fill: { value: new THREE.Color(fill) },
      reflected: { value: new THREE.Color(reflected) },
      skirt: { value: skirt ? new THREE.Color(...skirt) : new THREE.Color(1, 1, 1) },
      body: { value: body },
      shine: { value: 1 },
    },
    vertexShader: GLASS_VERTEX,
    fragmentShader: GLASS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// A canvas texture that repeats.
function tile(w, h, draw) {
  const texture = canvasTex(w, h, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A floor or a ceiling: the outline as [x, z] points, at height y, facing up (or down), with
// holes, its texture laid flat across the square `box` [x0, z0, size].
function slab(parent, points, y, material, { down = false, holes = [], box = null } = {}) {
  const flat = ([x, z]) => new THREE.Vector2(x, down ? z : -z);
  const shape = new THREE.Shape(points.map(flat));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(flat)));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  geometry.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  if (box) {
    const [x0, z0, size] = box;
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, (position.getX(i) - x0) / size, 1 - (position.getZ(i) - z0) / size);
    uv.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

// The points round a circle about `at`, keeping only the side of a line where
// nx * x + nz * z <= c, when a cut is given (a door's wall cuts the floor there).
function roundCut(at, r, cut = null, n = 96) {
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i * TAU) / n;
    points.push([at[0] + r * Math.sin(a), at[1] + r * Math.cos(a)]);
  }
  if (!cut) return points;
  const [nx, nz, c] = cut;
  const side = ([x, z]) => nx * x + nz * z - c;
  const kept = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const [sa, sb] = [side(a), side(b)];
    if (sa <= 0) kept.push(a);
    if ((sa <= 0) !== (sb <= 0)) {
      const k = sa / (sa - sb);
      kept.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return kept;
}

// The cut that keeps a round room's floor on its own side of a door's wall, `past` beyond it.
const doorCut = (door, past) => {
  const [nx, nz] = [Math.sin(door.bearing), Math.cos(door.bearing)];
  return [nx, nz, nx * door.at[0] + nz * door.at[1] + past];
};

// A floor's material: drawn a hair in front of any other floor under the same spot (a passage's
// floor running on under the door), so the two never flicker.
function floorMaterial(color, map = null) {
  const material = cel(color, { map }).clone();
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -2;
  return material;
}

// A round wall seen from inside, from bearing a0 to a1 about `at`, from y0 to y1, its texture
// tiled every `size` [along, up] metres.
function wall(parent, at, r, y0, y1, a0, a1, material, size = [2, 4], segments = 24) {
  const geometry = new THREE.CylinderGeometry(r, r, y1 - y0, segments, 1, true, a0, a1 - a0);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ((a0 + uv.getX(i) * (a1 - a0)) * r) / size[0], (y0 + uv.getY(i) * (y1 - y0)) / size[1]);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(at[0], (y0 + y1) / 2, at[1]);
  parent.add(mesh);
  return mesh;
}

// A round wall broken at the given gaps, [[from, to], ...] in bearings about `at`: it runs from
// each gap's end round to the next gap's start.
function wallBetween(zone, at, r, y0, y1, gaps, material, size) {
  const sorted = gaps
    .map(([a, b]) => [((a % TAU) + TAU) % TAU, ((b % TAU) + TAU) % TAU])
    .map(([a, b]) => [a, b < a ? b + TAU : b])
    .sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < sorted.length; i += 1) {
    const from = sorted[i][1];
    let to = sorted[(i + 1) % sorted.length][0];
    if (to <= from) to += TAU;
    if (to - from < 1e-4) continue;
    wall(zone, at, r, y0, y1, from, to, material, size, Math.max(2, Math.ceil(((to - from) / TAU) * 96)));
  }
}

// A mesh from triangles [a, b, c] of [x, y, z] points, each turned to face along
// `toward(centre)`, with uvs from `uvOf(point)`; a `crease` shades faces that turn less smoothly.
function faces(list, toward, uvOf, material, crease = 0) {
  const position = [];
  const uv = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (const [a, b0, c0] of list) {
    let [b, c] = [b0, c0];
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = ab.cross(ac);
    const want = toward([0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3));
    if (n.x * want[0] + n.y * want[1] + n.z * want[2] < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) {
      position.push(...p);
      uv.push(...uvOf(p));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return new THREE.Mesh(crease ? smoothed(geometry, crease) : geometry, material);
}

// A lathe from [radius, height] points, bottom to top.
function lathe(parent, profile, material, segments, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0001), h)), segments), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The same with its corners rolled to about `r` and its flats kept flat.
function turned(parent, profile, material, segments, r, x, y, z) {
  const mesh = lathe(parent, eased(profile, r), material, segments, x, y, z);
  mesh.geometry = smoothed(mesh.geometry);
  return mesh;
}

// A ball stretched to radii [rx, ry, rz].
function egg(parent, radii, material, x, y, z, ws = 18, hs = 10) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, ws, hs), material);
  mesh.scale.set(...radii);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A box w x h x d about its middle, its edges eased.
function block(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, Math.min(0.014, Math.min(w, h, d) * 0.36), 2), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A cylinder standing on y, its rims rolled; `open` leaves only its side, so a band round a step
// lays no ledge over the floor beside it.
function drum(parent, rTop, rBottom, h, material, x, y, z, segments = 24, open = false) {
  if (open) return lathe(parent, [[rBottom, 0], [rTop, h]], material, segments, x, y, z);
  const profile = [[0, 0], [rBottom, 0], [rTop, h], [0, h]];
  return turned(parent, profile, material, segments, Math.min(0.02, h * 0.35, Math.min(rTop, rBottom) * 0.35), x, y, z);
}

// A thin tube through points: the ink line round an arch, a fork of light.
function line3(parent, points, material, r, steps, around = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, steps, r, around, false), material);
  parent.add(mesh);
  return mesh;
}

///////////////
// Drawing
///////////////

// The fine grain the series paints its backgrounds with.
function speckles(pen, w, h, color, density) {
  pen.fillStyle = color;
  pen.globalAlpha = 0.19;
  const count = Math.round(w * h * density * 0.18);
  for (let i = 0; i < count; i += 1) pen.fillRect(Math.floor(hash(i * 2 + 7) * w), Math.floor(hash(i * 2 + 8) * h), 1, 1);
  pen.globalAlpha = 1;
}

// The transporter room's wall (36): green, lighter low down where the pad's light falls, broad
// horizontal bands and the joints between its panels.
function drawTransporterWall(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, TONE.tWall);
  light.addColorStop(0.62, TONE.tWall);
  light.addColorStop(1, TONE.tWallLit);
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = TONE.tBand;
  for (const y of [0.18, 0.44, 0.7]) pen.fillRect(0, y * h, w, 3);
  pen.fillRect(0, 0, 2, h);
  speckles(pen, w, h, TONE.tWallLit, 0.17);
  speckles(pen, w, h, TONE.tBand, 0.11);
}

function drawTransporterFloor(pen, w, h) {
  const size = T.wall * 2;
  const k = w / size;
  const cx = (T.pad[0] + 0.54 - T.at[0] + T.wall) * k;
  const cz = h / 2;
  const pool = pen.createRadialGradient(cx, cz, 0, cx, cz, 3.55 * k);
  pool.addColorStop(0, mix(TONE.tFloorLit, PAL.bead, 0.25));
  pool.addColorStop(0.47, TONE.tFloorLit);
  pool.addColorStop(0.78, '#486B57');
  pool.addColorStop(1, TONE.tFloor);
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#395A4D';
  pen.lineWidth = 2.5;
  for (const radius of [1.57, 2.84]) {
    pen.beginPath();
    pen.ellipse(cx, cz, radius * k, radius * k, 0, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 10; i += 1) {
    const a = (i * TAU) / 10 + 0.13;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * 1.57 * k, cz + Math.cos(a) * 1.57 * k);
    pen.lineTo(cx + Math.sin(a) * 6 * k, cz + Math.cos(a) * 6 * k);
    pen.stroke();
  }
  speckles(pen, w, h, PAL.bead, 0.12);
  speckles(pen, w, h, TONE.tBand, 0.19);
}

// A door's wall: the room's colour, the arch the door is set in and its ink outline, and over the
// door whatever that room has there (`extra`).
function drawDoorWall(base, shade, door, extra = null) {
  return (pen, w, h) => {
    const sx = (x) => ((x + door.span) / (door.span * 2)) * w;
    const sy = (y) => (1 - y / door.top) * h;
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    const crown = Math.min(door.top - 0.12, door.high + 0.46);
    const side = door.half + 0.12;
    pen.beginPath();
    pen.moveTo(sx(-side), sy(0));
    pen.lineTo(sx(-side), sy(door.high + 0.05));
    pen.quadraticCurveTo(sx(-side), sy(crown), sx(0), sy(crown));
    pen.quadraticCurveTo(sx(side), sy(crown), sx(side), sy(door.high + 0.05));
    pen.lineTo(sx(side), sy(0));
    pen.closePath();
    pen.fillStyle = shade;
    pen.globalAlpha = 0.3;
    pen.fill();
    pen.globalAlpha = 1;
    pen.strokeStyle = mix(shade, base, 0.28);
    pen.lineWidth = 4;
    pen.stroke();
    extra?.(pen, sx, sy);
  };
}

// A door's leaf: the door's colour with a raised outline, lit on one side and shaded on the other.
// The briefing room's (35) arches over at the top and comes down its meeting edge in two round
// lobes; the others are plain panels. Drawn for the left leaf, its meeting edge on its right.
function drawLeaf(base, light, shade, relief) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = shade;
    pen.lineWidth = 4;
    pen.strokeRect(3, 3, w - 6, h - 6);
    const path = () => {
      pen.beginPath();
      if (relief) {
        const [m, e, lobe] = [w * 0.16, w * 0.84, w * 0.2];
        pen.moveTo(m, h * 0.95);
        pen.lineTo(m, h * 0.24);
        pen.quadraticCurveTo(m, h * 0.06, e, h * 0.07);
        pen.lineTo(e, h * 0.3);
        pen.arc(e, h * 0.3 + lobe, lobe, -Math.PI / 2, Math.PI / 2, true);
        pen.lineTo(e, h * 0.53);
        pen.arc(e, h * 0.53 + lobe, lobe, -Math.PI / 2, Math.PI / 2, true);
        pen.lineTo(e, h * 0.95);
      } else {
        pen.rect(w * 0.14, h * 0.08, w * 0.72, h * 0.84);
      }
    };
    pen.lineWidth = 4;
    pen.strokeStyle = shade;
    pen.save();
    pen.translate(2, 2);
    path();
    pen.stroke();
    pen.restore();
    pen.strokeStyle = mix(base, light, 0.54);
    pen.lineWidth = 2;
    path();
    pen.stroke();
  };
}

// A drawing turned left for right: the right-hand leaf.
function mirrored(draw) {
  return (pen, w, h) => {
    pen.translate(w, 0);
    pen.scale(-1, 1);
    draw(pen, w, h);
  };
}

// The energy core's wall (37): yellow-green, lighter about the middle, with runs of circuit
// lines, each a pair of traces that steps at 45 degrees and ends in a pad.
function drawCircuits(pen, w, h) {
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, '#3C5942');
  fade.addColorStop(0.47, TONE.cWall);
  fade.addColorStop(1, '#3C5542');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  pen.lineJoin = 'round';
  for (let i = 0; i < 6; i += 1) {
    const y = (i + 0.6) * h / 6;
    const start = w * (0.16 + 0.42 * hash(i + 44));
    const step = i % 2 ? -27 : 21;
    for (const [off, width, color] of [[0, 5, TONE.cTrace], [12, 2, TONE.cPad]]) {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.beginPath();
      pen.moveTo(0, y + off);
      pen.lineTo(start, y + off);
      pen.lineTo(start + 49, y + off + step);
      pen.lineTo(start + 212, y + off + step);
      pen.lineTo(start + 262, y + off);
      pen.lineTo(w, y + off);
      pen.stroke();
    }
    pen.fillStyle = mix(TONE.cPad, TONE.cTrace, 0.5);
    pen.fillRect(start - 57, y - 5, 49, 9);
    pen.fillRect(start + 276, y - 5, 25, 9);
  }
  speckles(pen, w, h, TONE.cPad, 0.11);
}

function drawCoreFloor(pen, w, h) {
  const pool = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  pool.addColorStop(0, TONE.cFloorLit);
  pool.addColorStop(0.52, TONE.cFloor);
  pool.addColorStop(1, '#273C36');
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#354D3F';
  pen.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i * TAU) / 8;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.sin(a) * w * 0.16, h / 2 + Math.cos(a) * h * 0.16);
    pen.lineTo(w / 2 + Math.sin(a) * w * 0.63, h / 2 + Math.cos(a) * h * 0.63);
    pen.stroke();
  }
}

function drawCorona(pen, w, h) {
  for (let i = 0; i < 62; i += 1) {
    const angle = i * 2.39996;
    const distance = w * (0.045 + 0.25 * hash(i * 3 + 8));
    const r = w * (0.019 + 0.093 * hash(i * 3 + 9));
    const x = w / 2 + Math.cos(angle) * distance;
    const y = h / 2 + Math.sin(angle) * distance;
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.scale(1.7, 0.51 + 0.42 * hash(i * 3 + 10));
    const puff = pen.createRadialGradient(0, 0, 0, 0, 0, r);
    puff.addColorStop(0, 'rgba(255,255,255,0.22)');
    puff.addColorStop(0.35, 'rgba(255,255,255,0.12)');
    puff.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = puff;
    pen.fillRect(-r, -r, r * 2, r * 2);
    pen.restore();
  }
}

function drawBriefingFloor(pen, w, h) {
  const pool = pen.createRadialGradient(w * 0.53, h * 0.51, 0, w * 0.53, h * 0.51, w * 0.49);
  pool.addColorStop(0, '#658470');
  pool.addColorStop(0.38, '#49665B');
  pool.addColorStop(1, TONE.bFloor);
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#46635A';
  pen.lineWidth = 2;
  for (const [a, b, c, d] of [[0, 0.4, 1, 0.45], [0, 0.69, 1, 0.78], [0.32, 0, 0.23, 1], [0.69, 0, 0.8, 1]]) {
    pen.beginPath();
    pen.moveTo(a * w, b * h);
    pen.lineTo(c * w, d * h);
    pen.stroke();
  }
  speckles(pen, w, h, TONE.bWallFleck, 0.07);
}

function drawRecess(base, lip, slats, lipWidth = 1) {
  return (pen, w, h) => {
    const shade = pen.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, mix(base, TONE.bSeam, 0.55));
    shade.addColorStop(0.72, base);
    shade.addColorStop(1, mix(base, lip, 0.17));
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    for (let i = 1; i <= slats; i += 1) {
      const y = (i * h) / (slats + 1);
      pen.fillStyle = mix(base, TONE.bSeam, 0.6);
      pen.fillRect(0, y, w, 3);
      const edge = pen.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, mix(base, lip, 0.38));
      edge.addColorStop(0.62, lip);
      edge.addColorStop(1, mix(base, lip, 0.48));
      pen.fillStyle = edge;
      pen.fillRect(0, y - lipWidth, w, lipWidth);
    }
    speckles(pen, w, h, lip, 0.1);
  };
}

// A small low grille (34): a dark plate with horizontal slots in a metal frame.
function drawGrille(pen, w, h) {
  pen.fillStyle = TONE.bFrame;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = TONE.bGrille;
  pen.fillRect(w * 0.14, h * 0.1, w * 0.72, h * 0.8);
  pen.fillStyle = TONE.bFrame;
  for (let i = 1; i < 6; i += 1) pen.fillRect(w * 0.14, h * 0.1 + (i * h * 0.8) / 6 - 2, w * 0.72, 4);
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// The lectern's top (35): a plain lit board with a bevelled edge and an inset panel line.
function drawLectern(pen, w, h) {
  pen.fillStyle = TONE.bLecternTop;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = mix(TONE.bLecternTop, PAL.ink, 0.35);
  pen.lineWidth = 4;
  pen.strokeRect(w * 0.08, h * 0.1, w * 0.84, h * 0.8);
  pen.strokeStyle = mix(TONE.bLecternTop, PAL.white, 0.4);
  pen.lineWidth = 3;
  pen.strokeRect(3, 3, w - 6, h - 6);
}

// The lectern's column (35): dark, with lit flutes running up it.
function drawFlutes(pen, w, h) {
  pen.fillStyle = TONE.bLectern;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) {
    const x = ((i + 0.5) * w) / 8;
    pen.fillStyle = mix(TONE.bLectern, PAL.ink, 0.4);
    pen.fillRect(x - 3, 0, 4, h);
    pen.fillStyle = mix(TONE.bLectern, PAL.glass, 0.3);
    pen.fillRect(x + 2, 0, 2, h);
  }
}

///////////////
// What the rooms share
///////////////

// A door in a round room's wall: its flat wall round the opening drawn on a canvas, the short
// returns to the round wall's ends, and two leaves that slide apart into the wall either side.
// Built open; idle shuts it with nobody near. In the door's own frame +z looks into the room and
// +x is to the right of someone in the room facing the door.
function doorway(zone, door, top, { base, wallDraw, leafDraws, frame = null, leafZ = -0.035, leafSlide = 0.06, returns = true, relief = false, bead = null }) {
  const group = new THREE.Group();
  group.position.set(door.at[0], 0, door.at[1]);
  group.rotation.y = door.yaw + Math.PI;
  zone.add(group);
  door.top = top;
  const [s, hw, hh] = [door.span, door.half, door.high];
  const outline = [[-s, 0], [-hw, 0], [-hw, hh], [hw, hh], [hw, 0], [s, 0], [s, top], [-s, top]];
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, (position.getX(i) + s) / (2 * s), position.getY(i) / top);
  uv.needsUpdate = true;
  group.add(new THREE.Mesh(geometry, cel(PAL.white, { map: canvasTex(Math.round(s * 256), Math.round(top * 128), wallDraw(door)) })));
  if (returns && Math.abs(door.back) > 0.005) {
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(door.back), top), cel(base));
      r.rotation.y = (-side * Math.PI) / 2 * Math.sign(door.back || 1);
      r.position.set(side * s, top / 2, door.back / 2);
      group.add(r);
    }
  }
  const wide = hw + 0.02;
  const edge = cel(mix(PAL.ink, PAL.white, 0.25));
  const leaves = [-1, 1].map((side, i) => {
    const face = cel(PAL.white, { map: canvasTex(Math.round(wide * 160), Math.round(hh * 160), leafDraws[i]) });
    const leaf = easedBox(wide, hh, 0.04, 0.004, [edge, edge, edge, edge, face, face]);
    const line = leafPanel(wide, hh, relief).map(({ x, y }) => new THREE.Vector2(relief ? -side * x : x, y));
    const panel = new THREE.ExtrudeGeometry(new THREE.Shape(line), {
      depth: 0.001, bevelThickness: 0.012, bevelSize: 0.014, bevelOffset: -0.014, bevelSegments: 3,
    });
    const [at, on] = [panel.attributes.position, panel.attributes.uv];
    for (let k = 0; k < at.count; k += 1) on.setXY(k, at.getX(k) / wide + 0.5, at.getY(k) / hh + 0.5);
    const raised = new THREE.Mesh(smoothed(panel), face);
    raised.position.z = 0.016;
    leaf.add(raised);
    leaf.userData = { side, shut: (side * wide) / 2, slide: wide + leafSlide };
    leaf.position.set(leaf.userData.shut + side * leaf.userData.slide, hh / 2, leafZ);
    group.add(leaf);
    return leaf;
  });
  if (bead) {
    // The arch drawDoorWall draws round the door, as a rolled moulding.
    const [side, spring, crown] = [hw + 0.12, hh + 0.05, Math.min(top - 0.12, hh + 0.46)];
    const arch = new THREE.Path().moveTo(-side, 0).lineTo(-side, spring).quadraticCurveTo(-side, crown, 0, crown)
      .quadraticCurveTo(side, crown, side, spring).lineTo(side, 0);
    line3(group, arch.getPoints(14).map(({ x, y }) => [x, y, 0]), cel(bead), 0.013, 44, 6);
  }
  frame?.(group);
  return { group, leaves, at: door.at, open: 1 };
}

// A door's leaves at `open`, 0 shut to 1 open.
function setDoor(door, open) {
  door.open = open;
  for (const leaf of door.leaves) leaf.position.x = leaf.userData.shut + leaf.userData.side * leaf.userData.slide * smooth(open);
}

// A recessed, slatted panel. The arch and its shell share the same tessellation at the lip, which a
// rolled moulding covers.
function recess(zone, { at, r, bearing, half, spring, rise, deep, top, size, wallMat, backMat, trim }) {
  const group = new THREE.Group();
  group.position.set(at[0], 0, at[1]);
  group.rotation.y = bearing;
  group.userData.bearing = bearing;
  zone.add(group);

  const front = (x) => Math.sqrt(r * r - x * x);
  const crown = Array.from({ length: 37 }, (_, i) => {
    const a = Math.PI * i / 36;
    return [-half * Math.cos(a), spring + rise * Math.sin(a)];
  });
  const outline = [[-half, 0], ...crown, [half, 0]];
  const yMax = spring + rise;
  const back = r + deep;
  const over = [];
  const sides = [];
  const faceAt = ([x, y]) => [x, y, front(x)];
  for (let i = 1; i < crown.length; i += 1) {
    const a = faceAt(crown[i - 1]);
    const b = faceAt(crown[i]);
    const c = [a[0], top, a[2]];
    const d = [b[0], top, b[2]];
    over.push([a, c, b], [b, c, d]);
  }
  for (let i = 0; i < outline.length; i += 1) {
    const a = faceAt(outline[i]);
    const b = faceAt(outline[(i + 1) % outline.length]);
    const c = [a[0], a[1], back];
    const d = [b[0], b[1], back];
    sides.push([a, b, c], [b, d, c]);
  }
  const onWall = ([x, y, z]) => [((bearing + Math.atan2(x, z)) * r) / size[0], y / size[1]];
  group.add(faces(over, ([x, , z]) => [-x, 0, -z], onWall, wallMat, 0.5));
  group.add(faces(sides, ([x, y]) => [-x, y < 0.01 ? 1 : -1, 0], ([x, y]) => [x / (half * 2) + 0.5, y / yMax], trim, 0.5));
  line3(group, outline.map(faceAt), trim, 0.017, 84, 6);
  const panel = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(-x, y))));
  const { position, uv } = panel.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / (2 * half) + 0.5, position.getY(i) / yMax);
  const face = new THREE.Mesh(panel, backMat);
  face.rotation.y = Math.PI;
  face.position.z = back - 0.002;
  group.add(face);
  return group;
}

///////////////
// The transporter room
///////////////

function transporterRoom(zone) {
  const own = { beads: [], glass: [], down: 0, cleared: true };
  const [cx, cz] = T.at;
  const [px, pz] = T.pad;
  const { door, niche, shaft, wall: radius, ceiling } = T;
  const outline = roundCut(T.at, radius + 0.02, doorCut(door, 0.05));
  const shaftHole = roundCut(T.pad, shaft.r, null, 64);
  const ceilingMat = cel(TONE.tCeiling);
  const wallMap = tile(512, 512, drawTransporterWall);
  const wallMat = cel(PAL.white, { map: wallMap, side: THREE.BackSide });
  const size = [4.1, ceiling];
  const nicheGap = Math.asin(niche.half / radius);
  slab(zone, outline, 0, floorMaterial(PAL.white, canvasTex(1024, 1024, drawTransporterFloor)), { box: [cx - radius, cz - radius, radius * 2] });
  slab(zone, outline, ceiling, ceilingMat, { down: true, holes: [shaftHole] });
  wall(zone, T.pad, shaft.r, ceiling, shaft.top, 0, TAU, wallMat, size, 64);
  slab(zone, shaftHole, shaft.top, ceilingMat, { down: true });
  ring(zone, shaft.r, 0.038, cel('#39544C'), px, ceiling - 0.02, pz, 4, 28).rotation.x = Math.PI / 2;
  wallBetween(zone, T.at, radius, 0, ceiling, [
    [door.bearing - door.gap, door.bearing + door.gap],
    ...T.niches.map((bearing) => [bearing - nicheGap, bearing + nicheGap]),
  ], wallMat, size);
  const backMat = cel(PAL.white, { map: canvasTex(192, 320, drawRecess(TONE.tNiche, TONE.tBand, niche.slats)) });
  for (const bearing of T.niches) {
    recess(zone, {
      ...niche, bearing, at: T.at, r: radius, top: ceiling, size, backMat,
      wallMat: cel(PAL.white, { map: wallMap }),
      trim: cel('#3A554D', { side: THREE.DoubleSide }),
    });
  }
  own.door = doorway(zone, door, ceiling, {
    base: TONE.tWall,
    wallDraw: (d) => drawDoorWall(TONE.tWall, TONE.tBand, d),
    leafDraws: [drawLeaf(TONE.tStep, TONE.tWallLit, TONE.tBand, false), drawLeaf(TONE.tStep, TONE.tWallLit, TONE.tBand, false)],
  });

  const [step, pad] = TRANSPORTER.rise;
  drum(zone, TRANSPORTER.step, TRANSPORTER.step, step, paint(TONE.tStep), px, 0, pz, 64);
  drum(zone, TRANSPORTER.step + 0.015, TRANSPORTER.step + 0.015, 0.031, paint('#293E34'), px, step * 0.64, pz, 64, true);
  drum(zone, TRANSPORTER.disc, TRANSPORTER.disc, pad - step, paint(TONE.tPadSide), px, step, pz, 48);
  plinthTread(zone, step);
  own.pad = lit(TONE.pad);
  const top = new THREE.Mesh(new THREE.CircleGeometry(TRANSPORTER.disc - 0.09, 64).rotateX(-Math.PI / 2), own.pad);
  top.position.set(px, pad + 0.004, pz);
  zone.add(top);
  own.padGlow = glow(zone, TONE.lamp, 1.7, px, pad + 0.14, pz, 0);

  const bell = new THREE.Group();
  bell.name = 'dodgers-transporter-bell';
  bell.position.set(px, step + T.raise, pz);
  zone.add(bell);
  own.bell = bell;
  const bellGlass = glassy(TONE.rimEdge, '#5AAB81', 0.15, '#73E7CF', [1.64, 1.15, 0.55]);
  const columnGlass = glassy(TONE.rimEdge, '#65BA77', 0.11, '#8CE6BA');
  own.glass.push(bellGlass, columnGlass);
  lathe(bell, flowing(BELL), bellGlass, 48);
  const innerGlass = glassy('#A0FFF2', '#64AEAD', 0.035, '#89F3F0');
  own.glass.push(innerGlass);
  const innerRim = lathe(bell, flowing([[0.64, 0.024], [0.75, 0.14], [0.76, 0.25], [0.67, 0.39],
    [0.566, 0.54], [0.53, 0.69], [0.485, 1.18], [0.449, 1.68], [0.427, 1.88],
    [0.383, 1.995], [0.28, 2.055], [0.14, 2.09], [0.003, 2.09]], 2), innerGlass, 40);
  innerRim.renderOrder = 1;
  ring(bell, 0.641, 0.014, lit('#91F1E7', { opacity: 0.67 }), 0, 0.024, 0, 4, 28).rotation.x = Math.PI / 2;
  const metal = paint(TONE.tDark, { rough: 0.58, metal: 0.1 });
  rod(bell, [0, BELL_LAMP + 0.14, 0], [0, 2.52, 0], 0.008, metal, 5);
  drum(bell, 0.035, 0.135, 0.107, metal, 0, BELL_LAMP + 0.03, 0, 32);
  drum(bell, 0.132, 0.107, 0.025, lit('#D0C081'), 0, BELL_LAMP + 0.015, 0, 32);
  egg(bell, [0.062, 0.064, 0.062], lit(TONE.lamp), 0, BELL_LAMP - 0.02, 0);
  own.bulb = glow(bell, TONE.lamp, 0.51, 0, BELL_LAMP - 0.03, 0, 0.56);
  own.sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.64, 2.0, 40, 1, true), lit(PAL.limeLit, { additive: true, opacity: 0, side: THREE.DoubleSide }));
  own.sheath.position.y = 1.13;
  own.sheath.visible = false;
  bell.add(own.sheath);

  const pipe = paint(TONE.tPipe, { rough: 0.4, metal: 0.12 });
  const wheel = paint(TONE.tWheel, { rough: 0.57, metal: 0.1 });
  const rail = paint('#6A9D77');
  for (const [x, z] of TRANSPORTER.pipes) {
    const s = Math.sign(z - pz);
    drum(zone, 0.071, 0.117, 0.067, metal, x, 0, z);
    rod(zone, [x, 0.063, z], [x, T.bar - 0.16, z], 0.047, pipe, 12);
    rod(zone, [x + 0.033, 0.07, z], [x + 0.033, T.bar - 0.16, z], 0.008, rail, 5);
    const elbow = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, T.bar - 0.16, z),
      new THREE.Vector3(x, T.bar, z),
      new THREE.Vector3(x, T.bar, z - s * 0.16),
    );
    zone.add(new THREE.Mesh(new THREE.TubeGeometry(elbow, 12, 0.047, 28, false), pipe));
    egg(zone, [0.047, 0.047, 0.047], pipe, x, T.bar, z - s * 0.16);
    rod(zone, [x, T.bar, z - s * 0.16], [x - 0.28, T.bar, pz + s * 0.73], 0.046, pipe, 10);
    for (const offset of [0.2, 0.3]) ring(zone, 0.052, 0.012, metal, x, T.bar - offset, z, 4, 12).rotation.x = Math.PI / 2;
  }
  own.beadMat = lit(TONE.beadDim);
  const manifold = lathe(zone, flowing([
    [0, -0.76], [0.08, -0.74], [0.15, -0.62], [0.17, -0.45], [0.17, 0.45], [0.15, 0.62], [0.08, 0.74], [0, 0.76],
  ]), columnGlass, 32, px + 0.43, T.bar, pz);
  manifold.rotation.x = Math.PI / 2;
  rod(zone, [px + 0.43, T.bar, pz - 0.67], [px + 0.43, T.bar, pz + 0.67], 0.013, rail, 6);
  for (const dz of [-0.44, 0, 0.44]) addBead(zone, own, px + 0.44, T.bar, pz + dz, dz === 0 ? 0.083 : 0.056);

  own.columns = TRANSPORTER.columns.map((at) => capsuleColumn(zone, at, own, columnGlass, metal, rail));
  const inner = TRANSPORTER.columns.map(([x, z]) => [x + 0.16, z + 0.36 * Math.sign(pz - z)]);
  for (const [x, z] of [...TRANSPORTER.posts, ...inner]) post(zone, x, z, metal, wheel);

  for (const [x, z] of T.levers) {
    rod(zone, [x, T.overhead - 0.02, z], [x, ceiling, z], 0.033, metal, 7);
  }
  own.levers = T.levers.map(([x, z]) => lever(zone, x, z, metal, wheel));
  const [lx, lz] = T.levers[0];
  const [qx, qz] = TRANSPORTER.pipes[1];
  pick(zone, 'dodgers-transporter-lever', [[0.19, 0.75, 0.19, qx, 1.9, qz], [0.24, 1.26, 0.24, lx, T.handle + 0.54, lz]]);

  own.key = new THREE.PointLight('#FFE4A8', 3.1, 5.2, 1);
  own.key.position.set(px + 0.25, 2.31, pz);
  zone.add(own.key);
  const fill = new THREE.PointLight('#B1E7A5', 4.3, 8, 1);
  fill.position.set(cx - 0.15, 2.7, cz + 0.2);
  zone.add(fill);
  zone.add(new THREE.HemisphereLight('#C5DECB', '#647B59', 0.76));
  return own;
}

// The slope widens toward the floor while both plinth treads stay level.
function plinthTread(zone, top) {
  const [, z] = T.pad;
  const platform = TRANSPORTER_TREAD.map(([x, zz]) => [x, top + 0.002, zz]);
  const toe = platform.map(([x, , zz]) => [x, 0, zz]);
  const triangles = [];
  for (const i of [0, 2]) {
    triangles.push([toe[i], platform[i], toe[i + 1]], [toe[i + 1], platform[i], platform[i + 1]]);
  }
  const [left, frontLeft, frontRight, right] = TRANSPORTER_WEDGE.points.map(([x, zz]) => [x, TRANSPORTER_WEDGE.floor(x) + 0.002, zz]);
  triangles.push([toe[1], left, frontLeft], [toe[2], frontRight, right]);
  zone.add(faces(triangles, ([, , zz]) => [0, 0, Math.sign(zz - z)], () => [0, 0], paint('#4B8667')));
  const ramp = faces([[left, frontLeft, frontRight], [left, frontRight, right]], () => [0, 1, 0], () => [0, 0], paint('#689D7A'));
  ramp.name = 'dodgers-transporter-wedge';
  zone.add(ramp);
  slab(zone, TRANSPORTER_TREAD, top + 0.002, paint('#78A383'));
}

function addBead(group, own, x, y, z, radius) {
  egg(group, [radius, radius, radius], own.beadMat, x, y, z, 16, 10);
  own.beads.push(glow(group, '#E9EE8A', radius * 4.6, x + 0.025, y, z, 0.45));
}

function capsuleColumn(zone, [x, z], own, glass, metal, wire) {
  const g = new THREE.Group();
  g.name = 'dodgers-capsule-column';
  g.position.set(x, 0, z);
  zone.add(g);

  const foot = taperedStand(0.96 * 0.47, 0.17, 0.96, 0.035, 0.4 / 0.48, metal);
  foot.position.y = 0.085;
  g.add(foot);
  const profile = [[0, 0.21], [0.17, 0.23], [0.31, 0.27], [0.42, 0.33], [0.40, 0.43],
    [0.27, 0.49], [0.08, 0.54], [0.037, 0.61], [0.13, 0.67], [0.21, 0.78],
    [0.24, 1.02], [0.22, 1.33], [0.17, 1.52], [0.045, 1.63], [0.041, 1.72],
    [0.20, 1.76], [0.32, 1.86], [0.40, 2.00], [0.43, 2.17], [0.39, 2.35],
    [0.30, 2.48], [0.16, 2.56], [0, 2.59]];
  const shape = lathe(g, flowing(profile), glass, 30);
  const p = shape.geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const widen = 1 - smooth((p.getY(i) - 0.49) / 0.18);
    p.setXYZ(i, p.getX(i) * (1 - 0.48 * widen), p.getY(i), p.getZ(i) * (1 + 0.21 * widen));
  }
  p.needsUpdate = true;
  shape.geometry = smoothed(shape.geometry, 1.3);
  rod(g, [0, 0.35, -0.45], [0, 0.35, 0.45], 0.012, wire, 6);
  rod(g, [0, 0.37, 0], [0, 2.17, 0], 0.012, wire, 6);
  for (const bz of [-0.39, 0, 0.39]) addBead(g, own, 0.035, 0.35, bz, bz === 0 ? 0.068 : 0.043);
  for (const by of [0.96, 1.30]) addBead(g, own, 0.04, by, 0, 0.057);
  ring(g, 0.139, 0.013, wire, 0.06, 2.17, 0, 4, 16).rotation.y = Math.PI / 2;
  for (const a of [0.45, 0.45 + TAU / 3, 0.45 - TAU / 3]) {
    rod(g, [0.06, 2.17, 0], [0.06, 2.17 + 0.22 * Math.sin(a), 0.22 * Math.cos(a)], 0.009, wire, 5);
  }
  addBead(g, own, 0.10, 2.17, 0, 0.067);
  const paddle = paint('#B5C983');
  for (const s of [-1, 1]) {
    egg(g, [0.013, 0.052, 0.114], paddle, 0.09, 2.35, s * 0.19).rotation.x = -s * 0.68;
    line3(g, [[0, 2.42, s * 0.30], [0, 2.92, s * 0.47], [0, T.ceiling, s * 0.61]], glass, 0.044, 14, 14);
  }
  egg(g, [0.02, 0.023, 0.175], paddle, 0.1, 1.93, 0);
  return g;
}

function post(zone, x, z, metal, wheel) {
  drum(zone, 0.044, 0.066, 0.052, metal, x, 0, z);
  rod(zone, [x, 0.035, z], [x, 0.70, z], 0.023, wheel, 8);
  const face = [x + 0.049, 0.35, z];
  rod(zone, [x - 0.04, 0.35, z], [x + 0.06, 0.35, z], 0.108, metal, 16);
  ring(zone, 0.086, 0.018, wheel, ...face, 5, 16).rotation.y = Math.PI / 2;
  egg(zone, [0.025, 0.069, 0.069], paint('#839D63'), x + 0.063, 0.35, z);
  egg(zone, [0.045, 0.045, 0.045], wheel, x, 0.71, z);
}

function lever(zone, x, z, metal, wheel) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  zone.add(g);
  rod(g, [0, T.overhead, 0], [0, T.handle + 0.06, 0], 0.022, metal, 8);
  for (const y of [T.handle + 0.42, T.handle + 1.04]) {
    const collar = ring(g, 0.108, 0.014, metal, 0, y, 0, 4, 16);
    collar.rotation.x = Math.PI / 2;
    collar.scale.y = 0.56;
  }
  ring(g, 0.06, 0.022, metal, 0, T.handle, 0, 5, 16).rotation.y = Math.PI / 2;
  egg(g, [0.019, 0.041, 0.041], wheel, 0, T.handle, 0);
  return g;
}

///////////////
// The energy core
///////////////

function coreRoom(zone) {
  const own = { flare: 0 };
  const [cx, cz] = C.at;
  const { door, cargo, wall: radius, ceiling, mid } = C;
  const [capRadius, length] = C.capsule;
  const outline = roundCut(C.at, radius + 0.035, doorCut(door, 0.05));
  const floor = canvasTex(512, 512, drawCoreFloor);
  const circuits = tile(1024, 512, drawCircuits);
  slab(zone, outline, 0, floorMaterial(PAL.white, floor), { box: [cx - radius, cz - radius, radius * 2] });
  slab(zone, outline, ceiling, cel(TONE.cCeiling), { down: true });
  wallBetween(zone, C.at, radius, 0, ceiling, [door, cargo].map(({ bearing, gap }) => [bearing - gap, bearing + gap]),
    cel(PAL.white, { map: circuits, side: THREE.BackSide }), [7.3, ceiling]);
  const frame = {
    base: TONE.cWall,
    bead: mix(TONE.cTrace, TONE.cWall, 0.28),
    wallDraw: (d) => drawDoorWall(TONE.cWall, TONE.cTrace, d),
    leafDraws: [drawLeaf(TONE.cColumn, TONE.cCollar, TONE.cTrace, false), drawLeaf(TONE.cColumn, TONE.cCollar, TONE.cTrace, false)],
  };
  own.door = doorway(zone, door, ceiling, frame);
  own.cargo = doorway(zone, cargo, ceiling, { ...frame, leafZ: -0.045, leafSlide: 0.19 });

  const span = length / 2;
  const lower = mid - span;
  const upper = mid + span;
  coreMount(zone, cx, cz, lower, 1);
  coreMount(zone, cx, cz, upper, -1);
  const profile = [[0.135, -1], [0.17, -0.95], [0.24, -0.84], [0.30, -0.64], [0.33, -0.36],
    [capRadius, 0], [0.33, 0.36], [0.30, 0.64], [0.24, 0.84], [0.17, 0.95], [0.135, 1]];
  own.glass = glassy('#F2F6AF', '#A9BE53', 0.18, '#D6E98D');
  lathe(zone, flowing(profile.map(([r, y]) => [r, y * span])), own.glass, 40, cx, mid, cz);

  own.crystal = lit(TONE.crystal);
  const filament = paint('#C4CC6A', { rough: 0.42, emissive: '#524F16', ei: 0.48 });
  for (const [dx, dz, lean, height] of [[-0.074, 0.044, 0.11, 0.72], [0.075, 0.015, -0.09, 0.79], [0, -0.077, 0.035, 0.85]]) {
    const tall = length * height;
    const prism = new THREE.Mesh(crystalPrism(0.051, 0.067, tall), filament);
    prism.position.set(cx + dx, mid, cz + dz);
    prism.rotation.z = lean;
    zone.add(prism);
    egg(zone, [0.028, tall * 0.42, 0.028], own.crystal, cx + dx * 1.17, mid, cz + dz + 0.018, 16, 12).rotation.z = lean;
  }

  const hot = lit('#FFF3A7', { additive: true, opacity: 0.9, depthWrite: false });
  const pale = lit('#E5F397', { additive: true, opacity: 0.54, depthWrite: false });
  own.forks = Array.from({ length: 6 }, (_, i) => {
    const fork = new THREE.Group();
    zone.add(fork);
    const angle = i * TAU / 6;
    const at = (y, r, a) => [cx + r * Math.cos(a), mid + y, cz + r * Math.sin(a)];
    const points = Array.from({ length: 8 }, (_, j) => {
      const y = span * (j / 3.5 - 1) * 0.9;
      const r = 0.08 + 0.17 * Math.sin(Math.PI * j / 7) + 0.05 * hash(i * 7 + j);
      return at(y, r, angle + 0.77 * (hash(i * 11 + j) - 0.5));
    });
    line3(fork, points, hot, 0.0065, 18);
    line3(fork, [points[2], at(-span * 0.17, 0.28, angle + 0.38), at(span * 0.05, 0.20, angle + 0.72)], pale, 0.004, 7);
    line3(fork, [points[4], at(span * 0.47, 0.26, angle - 0.3), at(span * 0.71, 0.16, angle - 0.49)], pale, 0.004, 7);
    return fork;
  });

  own.halo = glow(zone, '#D5F25F', 6.2, cx, mid, cz, 0.66);
  own.glare = glow(zone, '#F6ED8E', 1.35, cx, mid, cz, 0.25);
  own.corona = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(384, 384, drawCorona), color: '#D8F67B', blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.61, fog: false, toneMapped: false,
  }));
  own.corona.scale.set(5.3, 4.9, 1);
  own.corona.position.set(cx, mid, cz);
  zone.add(own.corona);
  pick(zone, 'dodgers-core-crystal', [[capRadius * 2, length, capRadius * 2, cx, mid, cz]]);

  // The service curb marks the existing exclusion radius and leaves the mount visible above it.
  const rim = paint('#395743', { rough: 0.74 });
  turned(zone, [[CORE.rail + 0.04, 0], [CORE.rail + 0.04, 0.17], [CORE.rail, 0.21],
    [CORE.rail - 0.105, 0.21], [CORE.rail - 0.13, 0.17], [CORE.rail - 0.13, 0]], rim, 60, 0.024, cx, 0, cz);
  ring(zone, CORE.rail - 0.002, 0.012, paint('#688669'), cx, 0.21, cz, 4, 40).rotation.x = Math.PI / 2;

  own.heart = new THREE.PointLight('#E2F176', 9.4, 9.2, 1);
  own.heart.position.set(cx, mid, cz);
  zone.add(own.heart);
  const wash = new THREE.PointLight('#9CD8AE', 4.1, 8, 1);
  wash.position.set(cx + 1.15, ceiling - 0.65, cz + 1.7);
  zone.add(wash);
  zone.add(new THREE.HemisphereLight('#A8CBAE', '#5D6949', 0.87));
  return own;
}

function coreMount(zone, x, z, tip, sign) {
  const build = (profile, color) => {
    let points = profile.map(([r, fromTip]) => [r, tip - sign * fromTip]);
    if (sign === 1) points = points.reverse();
    turned(zone, points, paint(color, { rough: 0.59, metal: 0.09 }), 34, 0.022, x, 0, z);
  };
  build([[0.17, -0.027], [0.19, 0], [0.192, 0.069], [0.18, 0.089], [0.175, 0.157]], TONE.brass);
  build([[0.16, 0.13], [0.38, 0.14], [0.41, 0.17], [0.41, 0.205], [0.37, 0.24], [0.30, 0.25]], TONE.cCollar);
  const reach = Math.max(1.26, sign === 1 ? tip : C.ceiling - tip);
  build([[0.22, 0.21], [0.245, 0.33], [0.375, 0.56], [0.44, 0.59],
    [0.48, 0.78], [0.48, 1.16], [0.55, 1.2], [0.55, reach]], TONE.cColumn);
  build([[0.45, 0.59], [0.53, 0.62], [0.55, 0.65], [0.55, 0.77], [0.52, 0.80], [0.46, 0.80]], '#235E49');
}

///////////////
// The briefing room
///////////////

function briefingRoom(zone) {
  const [cx, cz] = B.at;
  const { door, wall: radius, ceiling, cornice } = B;
  const floor = floorMaterial(PAL.white, canvasTex(1024, 1024, drawBriefingFloor));
  const outline = roundCut(B.at, radius + 0.025, doorCut(door, 0));
  slab(zone, outline, 0, floor, { box: [cx - radius, cz - radius, radius * 2] });
  const x0 = door.at[0];
  const x1 = PORTBAY.at[0] - PORTBAY.half[0] + 0.025;
  slab(zone, [[x0, cz - door.half], [x1, cz - door.half], [x1, cz + door.half], [x0, cz + door.half]], 0, floorMaterial(TONE.bFloor));
  slab(zone, roundCut(B.at, radius + 0.025, doorCut(door, 0.003)), ceiling, cel(TONE.bCeiling), { down: true });

  const wallMap = tile(512, 512, drawBriefingWall);
  const wallMat = cel(PAL.white, { map: wallMap, side: THREE.BackSide });
  const size = [3.7, ceiling];
  const bays = B.bearings.map((bearing, i) => ({
    ...B.recess, bearing, half: i === 0 || i === B.bearings.length - 1 ? 0.99 : B.recess.half,
  }));
  const gaps = [[door.bearing - door.gap, door.bearing + door.gap]];
  for (const bay of bays) {
    const gap = Math.asin(bay.half / radius);
    gaps.push([bay.bearing - gap, bay.bearing + gap]);
  }
  wallBetween(zone, B.at, radius, 0, ceiling, gaps, wallMat, size);
  const slats = canvasTex(256, 384, drawRecess(TONE.bRecess, TONE.bSlat, B.recess.slats, 3));
  const backMat = cel(PAL.white, { map: slats, emissive: '#394C49' });
  backMat.emissiveMap = slats;
  const recesses = bays.map((bay) => recess(zone, {
    ...bay, at: B.at, r: radius, top: ceiling, size, backMat,
    wallMat: cel(PAL.white, { map: wallMap }),
    trim: paint('#547468', { emissive: '#1E302C', ei: 0.3, side: THREE.DoubleSide }),
  }));
  const corniceR = radius - 0.028;
  const gap = door.gap + 0.02;
  const seam = new THREE.Mesh(new THREE.TorusGeometry(corniceR, 0.013, 6, 96, TAU - 2 * gap).rotateZ(gap).rotateX(Math.PI / 2),
    cel(TONE.bSeam));
  seam.position.set(cx, cornice, cz);
  zone.add(seam);

  const grilleMat = cel(PAL.white, { map: canvasTex(64, 96, drawGrille) });
  for (const [a, b] of gaps.map(([, end], i) => [end, gaps[(i + 1) % gaps.length][0]])) {
    const bearing = (a + (b < a ? b + TAU : b)) / 2;
    const plate = easedBox(0.19, 0.27, 0.024, 0.009, Array(6).fill(grilleMat));
    plate.position.set(cx + (radius - 0.004) * Math.sin(bearing), 0.32, cz + (radius - 0.004) * Math.cos(bearing));
    plate.rotation.y = bearing + Math.PI;
    zone.add(plate);
  }

  const leaf = drawLeaf(TONE.bDoor, TONE.bRelief, TONE.bSeam, true);
  const leaves = doorway(zone, door, ceiling, {
    base: TONE.bWall,
    leafSlide: 0.13,
    leafZ: 0.034,
    relief: true,
    returns: false,
    wallDraw: (d) => drawDoorWall(TONE.bWall, TONE.bRecess, d, (pen, sx, sy) => briefingFrame(pen, sx, sy, d)),
    leafDraws: [leaf, mirrored(leaf)],
    frame: (group) => {
      const [wide, high] = BRIEF_DOOR.frame;
      const trim = paint(TONE.bFrame, { rough: 0.69 });
      const gasket = paint(TONE.bSeam);
      for (const s of [-1, 1]) {
        block(group, 0.038, door.high + 0.006, 0.006, gasket, s * (door.half + 0.041), door.high / 2, 0.005);
        block(group, 0.043, high, 0.006, trim, s * (wide - 0.021), high / 2, 0.005);
        block(group, 0.065, ceiling, 0.039, cel(TONE.bWall), s * (door.span - 0.014), ceiling / 2, 0.023);
      }
      block(group, wide * 2, 0.035, 0.031, trim, 0, high - 0.013, 0.013);
    },
  });

  briefingLectern(zone);
  const lamp = new THREE.PointLight('#DBE9AF', 6.6, 5.3, 1.35);
  lamp.position.set(cx - 0.68, 2.36, cz + 1.45);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight('#9DB9B7', '#5B7063', 0.56));
  return { door: leaves, recesses };
}

function drawBriefingWall(pen, w, h) {
  const wash = pen.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, '#34594F');
  wash.addColorStop(0.48, TONE.bWall);
  wash.addColorStop(0.88, '#659877');
  wash.addColorStop(1, '#517962');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  speckles(pen, w, h, '#92AF83', 0.16);
  speckles(pen, w, h, '#355C50', 0.12);
}

function briefingLectern(zone) {
  const [x, z] = BRIEFING.lectern;
  const g = new THREE.Group();
  g.name = 'dodgers-lectern-stand';
  g.position.set(x, 0, z);
  zone.add(g);
  const body = paint(TONE.bLectern, { rough: 0.69 });
  const bevel = paint('#82996D', { rough: 0.59 });
  const shade = paint('#334F48', { rough: 0.76 });
  block(g, 0.59, 0.056, 0.68, shade, 0, 0.028, 0);
  block(g, 0.55, 0.022, 0.64, bevel, 0, 0.064, 0);
  const columnMat = paint(PAL.white, { rough: 0.67 });
  columnMat.map = tile(256, 64, drawFlutes);
  const column = taperedStand(0.47, 0.744, 0.47, 0.03, 0.151 / 0.235, columnMat);
  column.position.y = 0.44;
  g.add(column);
  block(g, 0.52, 0.038, 0.95, bevel, 0, 0.82, 0);
  const fascia = paint(PAL.white, { rough: 0.69 });
  fascia.map = canvasTex(320, 112, (pen, w, h) => {
    pen.fillStyle = TONE.bLectern;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#29433D';
    pen.lineWidth = 3;
    pen.strokeRect(w * 0.10, h * 0.15, w * 0.8, h * 0.64);
    pen.fillStyle = '#66836B';
    pen.fillRect(w * 0.12, h * 0.17, w * 0.76, 2);
    pen.fillStyle = '#8AA86E';
    for (let i = 0; i < 3; i += 1) pen.fillRect(w * (0.72 + i * 0.058), h * 0.60, 4, 2);
  });
  // The case under the desk: from 0.838 up to the desk's slope, a little wider at the top.
  const shell = easedBox(0.49, 0.25, 0.7, 0.022, [fascia, fascia, body, body, body, body]);
  const { position, uv } = shell.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const [side, k, z] = [position.getX(i), position.getY(i) / 0.25 + 0.5, position.getZ(i)];
    const out = side * (1 + k * (0.27 / 0.245 - 1));
    const y = 0.838 + k * (1.145 - 0.117 * (out / 0.54 + 0.5) - 0.838);
    position.setXYZ(i, out, y, z);
    uv.setXY(i, z / 0.7 + 0.5, (y - 0.838) / (side > 0 ? 0.19 : 0.307));
  }
  smoothed(shell.geometry);
  g.add(shell);
  const top = paint(PAL.white, { rough: 0.68 });
  top.map = canvasTex(192, 320, drawLectern);
  const desk = easedBox(0.58, 0.043, 0.98, 0.015, [bevel, bevel, top, shade, bevel, bevel]);
  desk.position.set(0, 1.112, 0);
  desk.rotation.z = -0.216;
  g.add(desk);
  pick(zone, 'dodgers-lectern', [[0.61, 1.17, 1.0, x, 0.58, z]]);
}

function briefingFrame(pen, sx, sy, d) {
  const [left, right, head] = [-d.half - 0.12, d.half + 0.12, d.high + 0.15];
  pen.fillStyle = TONE.bFrame;
  pen.beginPath();
  pen.moveTo(sx(left), sy(0));
  pen.lineTo(sx(left), sy(head));
  pen.lineTo(sx(-0.36), sy(head));
  pen.quadraticCurveTo(sx(0), sy(d.high + 0.74), sx(0.36), sy(head));
  pen.lineTo(sx(right), sy(head));
  pen.lineTo(sx(right), sy(0));
  pen.fill();
  pen.strokeStyle = TONE.bSeam;
  pen.lineWidth = 2;
  pen.stroke();
  const rivet = (x, y) => {
    pen.fillStyle = '#89A58B';
    pen.beginPath();
    pen.arc(x, y + 1, 3.45, 0, TAU);
    pen.fill();
    pen.fillStyle = '#415F55';
    pen.beginPath();
    pen.arc(x, y, 2.8, 0, TAU);
    pen.fill();
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) rivet(sx(s * (d.half + 0.071)), sy(0.17 + i * 0.51));
    for (let i = 0; i < 3; i += 1) rivet(sx(s * (0.48 + i * 0.23)), sy(head - 0.065));
  }

  const [gx, gy] = [sx(0), sy(d.high + 0.315)];
  pen.save();
  pen.beginPath();
  pen.ellipse(gx, gy, 27, 12, 0, 0, TAU);
  pen.fillStyle = TONE.bGrille;
  pen.fill();
  pen.clip();
  pen.strokeStyle = '#638477';
  pen.lineWidth = 1.1;
  pen.beginPath();
  for (let k = -25; k <= 25; k += 6) {
    pen.moveTo(gx + k - 3, gy - 13);
    pen.lineTo(gx + k + 3, gy + 13);
  }
  for (let k = -10; k <= 10; k += 5) {
    pen.moveTo(gx - 27, gy + k);
    pen.lineTo(gx + 27, gy + k);
  }
  pen.stroke();
  pen.restore();
  pen.beginPath();
  pen.ellipse(gx, gy, 27, 12, 0, 0, TAU);
  pen.strokeStyle = '#3D5D53';
  pen.lineWidth = 3;
  pen.stroke();
}

///////////////
// The part
///////////////

export function build({ zones }) {
  const transporter = transporterRoom(zones.transporter);
  const core = coreRoom(zones.core);
  const briefing = briefingRoom(zones.briefing);
  return {
    beam: null,
    transporter,
    core,
    briefing,
    bell: transporter.bell,
    columns: transporter.columns,
    recesses: briefing.recesses,
    crystalLight: core.heart,
    doors: [transporter.door, briefing.door, core.door, core.cargo],
    last: null,
  };
}

export const controls = [
  {
    id: CONTROL.beam,
    part: 'dodgers-transporter-lever',
    kind: 'lever',
    act: 'beam',
    label: 'Transporter lever: pull, then stand on the pad to beam down',
    seconds: 0.6,
    move(p, own) {
      const handle = own?.transporter?.levers?.[0];
      if (handle) handle.position.y = -0.16 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'core',
    part: 'dodgers-core-crystal',
    kind: 'panel',
    label: 'Energy core',
    seconds: 2.4,
    move(p, own) {
      if (own?.core) own.core.flare = Math.sin(Math.PI * p);
    },
  },
  {
    id: 'lectern',
    part: 'dodgers-lectern',
    kind: 'panel',
    act: 'sessions',
    label: 'Lectern: the sessions',
    seconds: 0.5,
  },
];

// Every frame: the bell and the pad by the beam, or by where the owner stands; the beads twinkle;
// the crystal pulses; the doors open for the owner and shut behind them.
export function idle(t, own, drive = {}) {
  if (!own?.transporter) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const feet = drive?.feet ?? null;
  const tr = own.transporter;

  // The bell: during a beam it comes down with the beam's strength and goes back up as it thins,
  // clear the moment the beam is done; between beams it rests down on the plinth unless the owner
  // is near it, or nobody is known to be anywhere.
  const beam = own.beam;
  const beaming = !!beam && !beam.done;
  const energy = beaming ? clamp(beam.energy ?? 0) : 0;
  if (beaming) {
    tr.down = smooth(clamp(energy * 1.6));
    tr.cleared = false;
  } else if (beam?.done && !tr.cleared) {
    tr.down = 0;
    tr.cleared = true;
  } else {
    const near = !feet || (Math.hypot(feet.x - T.pad[0], feet.z - T.pad[1]) < 2.5 && Math.abs(feet.y) < 1);
    const want = near ? 0 : 1;
    const step = dt / (want ? 1.6 : 0.5);
    tr.down += clamp(want - tr.down, -step, step);
  }
  tr.bell.position.y = TRANSPORTER.rise[0] + T.raise * (1 - smooth(tr.down));
  // The pad, the beads and the glass light with the beam.
  tr.pad.color.set(TONE.pad).lerp(new THREE.Color(TONE.padLit), energy);
  tr.padGlow.material.opacity = 0.7 * energy;
  tr.beadMat.color.set(TONE.beadDim).lerp(new THREE.Color(PAL.bead), Math.max(energy, 0.5 + 0.5 * Math.sin(t * 1.3)));
  tr.beads.forEach((sprite, i) => { sprite.material.opacity = 0.3 + 0.25 * Math.sin(t * 2.1 + i * 1.7) + 0.45 * energy; });
  for (const material of tr.glass) material.uniforms.shine.value = 1 + 0.8 * energy;
  tr.sheath.visible = energy > 0.01;
  tr.sheath.material.opacity = 0.3 * energy;
  tr.bulb.material.opacity = 0.5 + 0.4 * energy;
  tr.key.position.y = Math.min(2.8, tr.bell.position.y + BELL_LAMP);
  tr.key.intensity = 3.1 + 4.7 * energy;

  // The crystal: a slow pulse, brighter when worked.
  const core = own.core;
  const beat = 0.5 + 0.5 * Math.sin(t * 1.7);
  const flare = core.flare ?? 0;
  core.heart.intensity = 8.0 + 3.2 * beat + 4.5 * flare;
  core.halo.material.opacity = 0.54 + 0.19 * beat + 0.13 * flare;
  core.corona.material.opacity = 0.55 + 0.21 * beat + 0.15 * flare;
  core.corona.material.rotation = t * 0.028;
  core.glare.material.opacity = 0.16 + 0.12 * beat + 0.12 * flare;
  core.crystal.color.set(TONE.crystal).lerp(new THREE.Color(TONE.crystalHot), clamp(0.3 * beat + 0.7 * flare));
  core.glass.uniforms.shine.value = 1 + 0.20 * beat + 0.33 * flare;
  core.forks.forEach((fork, i) => { fork.visible = Math.sin(t * 5 + i * 2.3) > -0.45 || flare > 0.3; });

  // The doors: open as the owner comes within reach of one, shut once they are away.
  for (const door of own.doors) {
    const near = !!feet && Math.abs(feet.y) < 1 && Math.hypot(feet.x - door.at[0], feet.z - door.at[1]) < 2.2;
    const want = near ? 1 : 0;
    if (want === door.open) continue;
    const step = dt === 0 ? 1 : dt / (want ? 0.45 : 0.7);
    setDoor(door, door.open + clamp(want - door.open, -step, step));
  }
}
