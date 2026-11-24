// Duck Dodgers' ship's transporter room, energy core and briefing room (stock.js, rooms), each
// built from its frames on the reference board (design.md, "Transporter room", "Energy core",
// "Briefing room").
//
// The transporter room (36): round and green-lit. At its back a stepped plinth carries the lit
// round pad, and over the pad stands the tall glass bell with a lamp hanging inside its top, two
// pipes rising in front of it from the floor to a bar of lit beads under the ceiling. Either side
// stands a capsule column of glass bulbs, a lozenge at its foot, an oval in the middle and a round
// bulb at the top with two arms up to the ceiling, lit beads in each; small posts with a wheel on
// a stalk round them; two levers hang from a pipe overhead, the right one, as one faces the bell,
// the beam's. Tall arched niches with shelves at either side, the walls banded.
//
// The bell: beam.js hands this part `beam` every frame of a beam, { energy, leaving, arrived,
// done }. The bell comes down over the pad as the beam gathers, and the pad, the beads and the
// bell's glass light with it; it rises clear as the beam thins and is clear when done. Between
// beams it rests down on the plinth, as 36 shows it, and rises out of the way as the owner walks
// up to the plinth. Raised, its upper body goes up into a round shaft in the ceiling (invention:
// the frame shows it only down).
//
// The energy core (37): the glowing yellow-green crystal capsule held between two dark green
// column ends at the floor and the ceiling, brass collars at its tips, a green wash, circuit
// lines on the wall and a rail round it. The crystal pulses slowly; worked, it flares.
//
// The briefing room (34, 35): round and green, eight deep arched recesses lined with slats round
// its wall, the double door with its curved relief in a riveted frame, a grille over it, small
// grilles low on the wall, and the lectern in the middle, a slanted top on a column. The lectern
// shows the sessions.
//
// Every door is a double door that slides apart as the owner comes near and shuts behind them, so
// no room shows the hangar. Each door's opening is as wide as the passage that meets it, its jambs
// kept clear of every floor walked; its leaves slide into the wall either side, out of every
// floor. The doors are built open, and shut on the first frame with nobody near (none of the
// frames shows these doors but the briefing room's; the others are invention in the rooms' own
// colours).
//
// Every colour is mixed from PAL (kit.js); TONE below says which frame each was read from.
import { THREE, glow, canvasTex, mix } from '../../../storyboard/rig.js';
import { AREAS as PLAN, DOORWAYS as WAYS, TRANSPORTER, CORE, CARGO, BRIEFING, BRIEF_DOOR, PASSAGE, PORTBAY, CONTROL } from './plan.js';
import { PAL, TAU, cel, lit, inked, pick, rod, ring, hash, clamp, smooth, speckle } from './kit.js';

export const AREAS = [PLAN.transporter, PLAN.core, PLAN.briefing];
export const DOORWAYS = [WAYS.transporterDoor, WAYS.briefingDoors, WAYS.coreDoor];

///////////////
// Tones, mixed from the palette
///////////////

const TONE = {
  // The transporter room (36)
  tWall: mix(PAL.transporterDeep, PAL.transporter, 0.5),            // the banded wall, in its green shade
  tWallLit: mix(PAL.transporter, PAL.glass, 0.2),                   // the wall low down, where the pad's light reaches
  tBand: mix(PAL.transporterDeep, PAL.ink, 0.25),                   // the bands and joints
  tFloor: mix(PAL.transporterDeep, PAL.transporter, 0.62),          // the floor out by the wall
  tFloorLit: mix(PAL.transporter, PAL.glass, 0.55),                 // the lit floor round the plinth
  tCeiling: mix(PAL.transporterDeep, PAL.ink, 0.3),
  tNiche: mix(PAL.transporterDeep, PAL.ink, 0.15),                  // the dark arched niches at either side
  tStep: mix(PAL.transporter, PAL.glass, 0.3),                      // the plinth's step
  tPadSide: mix(PAL.transporter, PAL.glass, 0.5),
  pad: mix(PAL.cream, PAL.creamLit, 0.4),                           // the pad's top, at rest
  padLit: mix(PAL.creamLit, PAL.white, 0.6),                        // the same, beaming
  tPipe: mix(PAL.transporter, PAL.glass, 0.45),                     // the bell's pipes, teal glass
  tDark: mix(PAL.transporterDeep, PAL.ink, 0.45),                   // the posts, the levers, the columns' feet
  tWheel: mix(PAL.transporter, PAL.glass, 0.15),                    // the posts' wheels
  rimEdge: mix(PAL.bead, PAL.yellow, 0.25),                         // the yellow-lime line round the glass
  beadDim: mix(PAL.bead, PAL.transporter, 0.25),
  lamp: mix(PAL.creamLit, PAL.yellow, 0.35),                        // the bulb hanging in the bell
  // The energy core (37)
  cWall: mix(PAL.coreWash, PAL.coreColumn, 0.18),                   // the yellow-green wall
  cTrace: mix(PAL.coreWash, PAL.coreColumn, 0.55),                  // the circuit lines on it
  cPad: mix(PAL.coreWash, PAL.coreGlow, 0.45),
  cFloor: mix(PAL.coreColumn, PAL.coreWash, 0.35),
  cFloorLit: mix(PAL.coreWash, PAL.coreGlow, 0.3),
  cCeiling: mix(PAL.coreColumn, PAL.ink, 0.35),
  cColumn: mix(PAL.coreColumn, PAL.ink, 0.4),                       // the dark green column ends
  cCollar: mix(PAL.coreColumn, PAL.glass, 0.35),                    // their lighter collars
  brass: mix(PAL.amber, PAL.cream, 0.45),                           // the crystal's brass tips
  crystal: mix(PAL.yellow, PAL.coreGlow, 0.3),
  crystalHot: mix(PAL.yellow, PAL.white, 0.6),
  rail: mix(PAL.coreColumn, PAL.tealDeep, 0.4),
  // The briefing room (34, 35)
  bWall: mix(PAL.briefing, PAL.passage, 0.25),                      // the green wall
  bWallFleck: mix(PAL.briefing, PAL.glass, 0.25),
  bFloor: mix(PAL.briefingDeep, PAL.briefing, 0.35),
  bSeam: mix(PAL.briefingDeep, PAL.ink, 0.35),
  bCeiling: mix(PAL.briefingDeep, PAL.ink, 0.35),
  bRecess: mix(PAL.briefingDeep, PAL.briefing, 0.55),               // the recesses' backs, in shade
  bSlat: mix(PAL.briefing, PAL.glass, 0.3),                         // the slats' lit edges
  bDoor: mix(PAL.briefing, PAL.screenGrey, 0.35),                   // the door's leaves
  bRelief: mix(PAL.glass, PAL.bead, 0.35),                          // their relief catching the light (35)
  bFrame: mix(PAL.briefingDeep, PAL.screenGrey, 0.5),               // the riveted metal frame round the door (34)
  bGrille: mix(PAL.briefingDeep, PAL.ink, 0.5),
  bLectern: mix(mix(PAL.briefing, PAL.passage, 0.25), PAL.ink, 0.12),  // the lectern, the room's own green-grey (35)
  bLecternTop: mix(PAL.briefing, PAL.glass, 0.35),                  // its lit top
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
const KEEP = 0.17;                                  // the eye's margin from a jamb or a wall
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
  walk: TRANSPORTER.r,
  wall: TRANSPORTER.r + 0.25,
  ceiling: TRANSPORTER.ceiling,
  pad: TRANSPORTER.pad,
  shaft: { r: 0.85, top: 6.0 },                     // invention: where the raised bell goes
  raise: 2.25,                                      // how far the bell rises clear of the pad
  bar: 3.42,                                        // the beads' bar between the pipes' tops
  overhead: 3.82,                                   // the pipe the levers hang from
  levers: [[-12.45, -9.05], [-12.45, -6.85]],       // the right lever (the beam's, as one faces the bell), then the left
  handle: 2.2,                                      // the height of a lever's round handle, clear of an eye on the step
  niche: { half: 0.78, spring: 2.65, rise: 0.75, deep: 0.5, slats: 4 },
  niches: [-0.3, -(Math.PI - 0.3)],                 // the niches' bearings about the room's middle
};
T.door = doorAt(T.at, T.walk, T.wall, PASSAGE.cross.half[1], Math.PI / 2, WAYS.transporterDoor.span[1]);
// The bell's outline as [radius, height over its rim], rim to top: a wide flared mouth, a tall
// body narrowing a little, a rounded shoulder into a narrow neck, a bulb and a short stalk (36).
const BELL = [[1.03, 0], [1.0, 0.05], [0.9, 0.2], [0.76, 0.45], [0.66, 0.8], [0.62, 1.3], [0.61, 1.8], [0.57, 2.05],
  [0.46, 2.22], [0.28, 2.33], [0.18, 2.38], [0.17, 2.46], [0.27, 2.56], [0.31, 2.68], [0.26, 2.8], [0.14, 2.86],
  [0.07, 2.88], [0.07, 3.1], [0, 3.1]];
const BELL_LAMP = 2.15;                             // the lamp in the bell's top, over its rim

// The energy core: the wall beyond the floor walked; the door where the port bay passage meets it;
// the crystal's middle and where its tips meet the column ends.
const C = {
  at: CORE.at,
  walk: CORE.r,
  wall: CORE.r + 0.2,
  ceiling: CORE.ceiling,
  mid: CORE.ceiling / 2,
  tip: 0.78,
  hold: Math.asin((CARGO.half[1] + 0.24) / (CORE.r + 0.2)),     // how far either side of due port the wall is open to the cargo hold, whose walls meet it
};
C.door = doorAt(C.at, C.walk, C.wall, PORTBAY.half[0], 0, WAYS.coreDoor.span[1]);

// The briefing room: the wall beyond the floor walked; the door and the eight recesses, one each
// in nine places round the wall; each recess's opening, arch, depth and slats; the cornice line.
const B = {
  at: BRIEFING.at,
  walk: BRIEFING.r,
  wall: BRIEFING.r + 0.2,
  ceiling: BRIEFING.ceiling,
  recess: { half: 1.1, spring: 2.25, rise: 0.85, deep: 0.65, slats: 5 },
  cornice: 3.25,
};
B.door = doorAt(B.at, B.walk, B.wall, PLAN.briefing.shapes[1].half[1], Math.PI / 2, WAYS.briefingDoors.span[1]);
// The door's flat wall stands no further out than the port bay passage's eye can bear: the passage's
// floor begins 0.2 m beyond the round floor's edge, and a face within 15 cm of an eye there is too near.
// The passage's wall stands in front of it with only an arched hole, no surround (decks.js).
B.door.out = Math.min(B.door.out, BRIEF_DOOR.out);
B.door.at = [B.at[0] + B.door.out * Math.sin(B.door.bearing), B.at[1] + B.door.out * Math.cos(B.door.bearing)];
B.door.back = B.door.out - B.wall * Math.cos(B.door.gap);
B.bearings = Array.from({ length: BRIEFING.recesses }, (_, i) => Math.PI / 2 + ((i + 1) * TAU) / (BRIEFING.recesses + 1));
// The two recesses either side of the door lie toward the port bay passage, whose wall stands just
// outside the room's: their back corners would cross it, so each is narrower and shallower, as far
// as keeps its corners within X_MOST (the port bay's inboard wall less its margin). Invention.
const X_MOST = 7.0;
B.shape = (bearing) => {
  const out = { half: B.recess.half, deep: B.recess.deep };
  const reach = (h, d) => B.at[0] + (B.wall + d) * Math.sin(bearing) + h * Math.abs(Math.cos(bearing));
  if (reach(out.half, out.deep) > X_MOST) {
    out.half = 0.75;
    out.deep = Math.max(0.1, Math.min(out.deep, (X_MOST - B.at[0] - out.half * Math.abs(Math.cos(bearing))) / Math.sin(bearing) - B.wall));
  }
  return out;
};

///////////////
// Small helpers
///////////////

// Glass as the series paints it: almost clear, with a bright line where its surface turns away
// from the eye. `shine` brightens the line, for the bell and the beads as the beam gathers.
const GLASS_VERTEX = `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-at.xyz);
  gl_Position = projectionMatrix * at;
}`;
const GLASS_FRAGMENT = `
uniform vec3 edge;
uniform vec3 fill;
uniform float body;
uniform float shine;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float side = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
  float line = smoothstep(0.58, 0.88, side);
  gl_FragColor = vec4(mix(fill, edge * shine, line), clamp(body + line * 0.9, 0.0, 1.0));
  #include <colorspace_fragment>
}`;
function glassy(edge, fill, body = 0.12) {
  return new THREE.ShaderMaterial({
    uniforms: { edge: { value: new THREE.Color(edge) }, fill: { value: new THREE.Color(fill) }, body: { value: body }, shine: { value: 1 } },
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
function roundCut(at, r, cut = null, n = 56) {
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
    wall(zone, at, r, y0, y1, from, to, material, size, Math.max(2, Math.ceil(((to - from) / TAU) * 64)));
  }
}

// A mesh from triangles [a, b, c] of [x, y, z] points, each turned to face along
// `toward(centre)`, with uvs from `uvOf(point)`.
function faces(list, toward, uvOf, material) {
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
  return new THREE.Mesh(geometry, material);
}

// A lathe from [radius, height] points, bottom to top.
function lathe(parent, profile, material, segments, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0001), h)), segments), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A ball stretched to radii [rx, ry, rz].
function egg(parent, radii, material, x, y, z, ws = 16, hs = 10) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, ws, hs), material);
  mesh.scale.set(...radii);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A box w x h x d about its middle.
function block(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A cylinder standing on y.
function drum(parent, rTop, rBottom, h, material, x, y, z, segments = 16, open = false) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, open), material);
  mesh.position.set(x, y + h / 2, z);
  parent.add(mesh);
  return mesh;
}

// A thin tube through points: the ink line round an arch, a fork of light.
function line3(parent, points, material, r, steps) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, steps, r, 3, false), material);
  parent.add(mesh);
  return mesh;
}

///////////////
// Drawing
///////////////

// The fine grain the series paints its backgrounds with.
function speckles(pen, w, h, color, density) {
  pen.fillStyle = color;
  pen.globalAlpha = 0.35;
  const count = Math.round(w * h * density * 0.02);
  for (let i = 0; i < count; i += 1) pen.fillRect(Math.floor(hash(i * 2 + 7) * w), Math.floor(hash(i * 2 + 8) * h), 2, 2);
  pen.globalAlpha = 1;
}

// The transporter room's wall (36): green, lighter low down where the pad's light falls, broad
// horizontal bands and the joints between its panels.
function drawTransporterWall(pen, w, h) {
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, TONE.tWall);
  fade.addColorStop(0.55, TONE.tWall);
  fade.addColorStop(1, TONE.tWallLit);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = TONE.tBand;
  for (const y of [0.14, 0.42, 0.7]) pen.fillRect(0, y * h, w, 4);
  pen.globalAlpha = 0.5;
  for (const y of [0.14, 0.42, 0.7]) pen.fillRect(0, y * h + 18, w, 2);
  pen.globalAlpha = 1;
  for (let x = 0; x < w; x += w / 2) pen.fillRect(x, 0.14 * h, 3, 0.56 * h);
  speckles(pen, w, h, TONE.tWallLit, 0.05);
}

// The transporter room's floor from above (36): a pool of light round the plinth, ringed and cut
// into big tiles by joints running out from it, darker out by the wall, and a lighter apron
// before the step toward the door.
function drawTransporterFloor(pen, w, h) {
  const size = T.wall * 2;
  const px = (x) => ((x - (T.at[0] - T.wall)) / size) * w;
  const pz = (z) => ((z - (T.at[1] - T.wall)) / size) * h;
  const k = w / size;
  pen.fillStyle = TONE.tFloor;
  pen.fillRect(0, 0, w, h);
  const [cx, cz] = [px(T.pad[0] + 0.6), pz(T.pad[1])];
  const pool = pen.createRadialGradient(cx, cz, 0.6 * k, cx, cz, 3.1 * k);
  pool.addColorStop(0, TONE.tFloorLit);
  pool.addColorStop(0.7, TONE.tFloorLit);
  pool.addColorStop(1, TONE.tFloor);
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.tBand;
  pen.lineWidth = 3;
  for (const r of [1.55, 2.75]) {
    pen.beginPath();
    pen.ellipse(cx, cz, r * k, r * k, 0, 0, TAU);
    pen.stroke();
  }
  pen.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const a = (i * TAU) / 12 + 0.13;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * 1.55 * k, cz + Math.cos(a) * 1.55 * k);
    pen.lineTo(cx + Math.sin(a) * 6 * k, cz + Math.cos(a) * 6 * k);
    pen.stroke();
  }
  pen.fillStyle = TONE.tStep;
  pen.globalAlpha = 0.55;
  pen.beginPath();
  pen.moveTo(px(T.pad[0] + 1.1), pz(T.pad[1] - 0.55));
  pen.lineTo(px(T.pad[0] + 1.5), pz(T.pad[1] - 0.75));
  pen.lineTo(px(T.pad[0] + 1.5), pz(T.pad[1] + 0.75));
  pen.lineTo(px(T.pad[0] + 1.1), pz(T.pad[1] + 0.55));
  pen.closePath();
  pen.fill();
  pen.globalAlpha = 1;
  speckles(pen, w, h, TONE.tFloorLit, 0.04);
}

// A door's wall: the room's colour, the arch the door is set in and its ink outline, and over the
// door whatever that room has there (`extra`).
function drawDoorWall(base, shade, door, extra = null) {
  return (pen, w, h) => {
    const sx = (x) => ((x + door.span) / (door.span * 2)) * w;
    const sy = (y) => (1 - y / door.top) * h;
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    const crown = Math.min(door.top - 0.15, door.high + 0.75);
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
    pen.strokeStyle = PAL.ink;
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
    pen.lineWidth = 6;
    pen.strokeStyle = shade;
    pen.save();
    pen.translate(3, 4);
    path();
    pen.stroke();
    pen.restore();
    pen.strokeStyle = light;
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
  fade.addColorStop(0, TONE.cTrace);
  fade.addColorStop(0.45, TONE.cWall);
  fade.addColorStop(1, TONE.cTrace);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    const y0 = h * (0.12 + 0.76 * hash(i * 3 + 1));
    const x0 = w * hash(i * 3 + 2);
    const run = w * (0.18 + 0.25 * hash(i * 3 + 3));
    const drop = h * 0.08 * (hash(i + 40) > 0.5 ? 1 : -1);
    for (const off of [0, 9]) {
      pen.strokeStyle = TONE.cTrace;
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(x0, y0 + off);
      pen.lineTo(x0 + run * 0.45, y0 + off);
      pen.lineTo(x0 + run * 0.45 + Math.abs(drop), y0 + drop + off);
      pen.lineTo(x0 + run, y0 + drop + off);
      pen.stroke();
    }
    pen.fillStyle = TONE.cPad;
    pen.fillRect(x0 + run - 4, y0 + drop - 5, 26, 18);
    pen.strokeStyle = TONE.cTrace;
    pen.lineWidth = 3;
    pen.strokeRect(x0 + run - 4, y0 + drop - 5, 26, 18);
  }
  speckles(pen, w, h, TONE.cPad, 0.03);
}

// The energy core's floor from above: lit round the crystal's foot, dark green out by the wall,
// lines running out from a ring round the rail.
function drawCoreFloor(pen, w, h) {
  const glowing = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  glowing.addColorStop(0, TONE.cFloorLit);
  glowing.addColorStop(0.45, TONE.cFloor);
  glowing.addColorStop(1, mix(TONE.cFloor, PAL.ink, 0.3));
  pen.fillStyle = glowing;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = mix(TONE.cFloor, PAL.ink, 0.35);
  pen.lineWidth = 3;
  for (let i = 0; i < 16; i += 1) {
    const a = (i * TAU) / 16;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.sin(a) * w * 0.2, h / 2 + Math.cos(a) * h * 0.2);
    pen.lineTo(w / 2 + Math.sin(a) * w * 0.5, h / 2 + Math.cos(a) * h * 0.5);
    pen.stroke();
  }
  pen.beginPath();
  pen.ellipse(w / 2, h / 2, w * 0.2, h * 0.2, 0, 0, TAU);
  pen.stroke();
}

// The core's rays: soft white spokes round a bright middle (37).
function drawRays(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.translate(w / 2, h / 2);
  for (let i = 0; i < 40; i += 1) {
    const a = (i * TAU) / 40 + hash(i) * 0.1;
    const long = (0.25 + 0.25 * hash(i + 9)) * w;
    const ray = pen.createLinearGradient(0, 0, Math.cos(a) * long, Math.sin(a) * long);
    ray.addColorStop(0, 'rgba(255,255,255,0.9)');
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    pen.strokeStyle = ray;
    pen.lineWidth = 3 + 4 * hash(i + 20);
    pen.beginPath();
    pen.moveTo(Math.cos(a) * w * 0.06, Math.sin(a) * w * 0.06);
    pen.lineTo(Math.cos(a) * long, Math.sin(a) * long);
    pen.stroke();
  }
}

// The briefing room's floor from above (35): dark green, its seams running in from the wall to a
// ring round the middle.
function drawBriefingFloor(pen, w, h) {
  const middle = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  middle.addColorStop(0, mix(TONE.bFloor, PAL.briefing, 0.35));
  middle.addColorStop(1, TONE.bFloor);
  pen.fillStyle = middle;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.bSeam;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.ellipse(w / 2, h / 2, w * 0.17, h * 0.17, 0, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 9; i += 1) {
    const a = (i * TAU) / 9 + Math.PI / 2 + TAU / 18;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.sin(a) * w * 0.17, h / 2 - Math.cos(a) * h * 0.17);
    pen.lineTo(w / 2 + Math.sin(a) * w * 0.5, h / 2 - Math.cos(a) * h * 0.5);
    pen.stroke();
  }
  speckles(pen, w, h, TONE.bWallFleck, 0.03);
}

// A recess's back and sides (35): dark green boards, a lit edge along each joint, darker toward
// the top under the arch.
function drawSlats(pen, w, h) {
  pen.fillStyle = TONE.bRecess;
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(0,0,0,0.3)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let i = 1; i < 8; i += 1) {
    const y = (i * h) / 8;
    pen.fillStyle = TONE.bSeam;
    pen.fillRect(0, y - 3, w, 4);
    pen.fillStyle = TONE.bSlat;
    pen.fillRect(0, y + 1, w, 2);
  }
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
function doorway(zone, door, top, { base, wallDraw, leafDraws, frame = null, leafZ = -0.035, leafSlide = 0.06, returns = true }) {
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
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(wide, hh, 0.04), [edge, edge, edge, edge, face, face]);
    leaf.userData = { side, shut: (side * wide) / 2, slide: wide + leafSlide };
    leaf.position.set(leaf.userData.shut + side * leaf.userData.slide, hh / 2, leafZ);
    group.add(leaf);
    return leaf;
  });
  frame?.(group);
  return { group, leaves, at: door.at, open: 1 };
}

// A door's leaves at `open`, 0 shut to 1 open.
function setDoor(door, open) {
  door.open = open;
  for (const leaf of door.leaves) leaf.position.x = leaf.userData.shut + leaf.userData.side * leaf.userData.slide * smooth(open);
}

// An arched recess let into a round wall at `bearing` about `at`: its opening `half` wide either
// side, the arch springing at `spring` and rising `rise`, going `deep` back from the wall of
// radius r. The wall over its arch up to `top`, its sides, its arched soffit, its back and floor,
// `slats` ledges across the back and down the sides, and the arch's ink outline. In its frame +z
// runs out from the room's middle through the recess.
function recess(zone, { at, r, bearing, half, spring, rise, deep, top, slats, size, wallMat, insideMat, slatMat, inkMat }) {
  const group = new THREE.Group();
  group.position.set(at[0], 0, at[1]);
  group.rotation.y = bearing;
  zone.add(group);
  const alpha = Math.asin(half / r);
  const arch = (x) => spring + rise * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));
  const front = (x) => Math.sqrt(r * r - x * x);
  const N = 14;
  // The wall over the arch, on the round, tiled as the room's wall is.
  const over = [];
  for (let i = 0; i < N; i += 1) {
    const [p, q] = [-alpha + (2 * alpha * i) / N, -alpha + (2 * alpha * (i + 1)) / N];
    const [xa, xb, za, zb] = [r * Math.sin(p), r * Math.sin(q), r * Math.cos(p), r * Math.cos(q)];
    over.push([[xa, arch(xa), za], [xa, top, za], [xb, arch(xb), zb]], [[xb, arch(xb), zb], [xa, top, za], [xb, top, zb]]);
  }
  const onWall = (p) => [((bearing + Math.atan2(p[0], p[2])) * r) / size[0], p[1] / size[1]];
  group.add(faces(over, (c) => [-c[0], 0, -c[2]], onWall, wallMat));
  // Inside: the two sides, the soffit under the arch, the back and the recess's floor.
  const back = r + deep;
  const zf = front(half);
  const inside = [];
  for (const s of [-1, 1]) {
    const x = s * half;
    inside.push([[x, 0, zf], [x, spring, zf], [x, 0, back]], [[x, spring, zf], [x, spring, back], [x, 0, back]]);
  }
  for (let i = 0; i < N; i += 1) {
    const [p, q] = [Math.PI * (i / N), Math.PI * ((i + 1) / N)];
    const [xa, xb] = [half * Math.cos(p), half * Math.cos(q)];
    const [ya, yb] = [spring + rise * Math.sin(p), spring + rise * Math.sin(q)];
    inside.push([[xa, ya, front(xa)], [xb, yb, front(xb)], [xa, ya, back]], [[xb, yb, front(xb)], [xb, yb, back], [xa, ya, back]]);
    inside.push([[xa, ya, back], [xb, yb, back], [0, spring, back]]);
  }
  inside.push([[-half, 0, back], [half, 0, back], [half, spring, back]], [[-half, 0, back], [half, spring, back], [-half, spring, back]]);
  const inward = (c) => {
    if (c[2] > back - 0.001) return [0, 0, -1];
    if (Math.abs(Math.abs(c[0]) - half) < 0.001) return [-Math.sign(c[0]), 0, 0];
    return [-c[0], spring - c[1], 0];
  };
  group.add(faces(inside, inward, (p) => [(p[0] + p[2] - r) / 1.2, p[1] / 3.2], insideMat));
  const sill = [[[-half, 0, zf], [half, 0, zf], [half, 0, back]], [[-half, 0, zf], [half, 0, back], [-half, 0, back]]];
  group.add(faces(sill, () => [0, 1, 0], (p) => [p[0], p[2]], insideMat));
  // Ledges across the back and down the sides.
  for (let i = 0; i < slats; i += 1) {
    const y = 0.5 + i * ((spring + rise * 0.55 - 0.5) / Math.max(1, slats - 1));
    const wide = y > spring ? half * Math.sqrt(1 - ((y - spring) / rise) ** 2) : half;
    block(group, wide * 2 - 0.02, 0.035, 0.05, slatMat, 0, y, back - 0.025);
    if (y > spring) continue;
    for (const s of [-1, 1]) block(group, 0.05, 0.035, back - zf - 0.05, slatMat, s * (half - 0.025), y, (back + zf) / 2 - 0.02);
  }
  // The arch's ink outline on the wall's face.
  const outlinePoints = [[half, 0, zf - 0.006]];
  for (let i = 0; i <= 16; i += 1) {
    const x = half * Math.cos(Math.PI * (i / 16));
    outlinePoints.push([x, arch(x), front(x) - 0.006]);
  }
  outlinePoints.push([-half, 0, zf - 0.006]);
  line3(group, outlinePoints, inkMat, 0.014, 40);
  group.userData = { bearing };
  return group;
}

///////////////
// The transporter room
///////////////

function transporterRoom(zone) {
  const own = { beads: [], glass: [], down: 0, cleared: true };
  const [cx, cz] = T.at;
  const [px, pz] = T.pad;
  const door = T.door;
  // The floor up to the door's wall; the ceiling, with the round shaft over the pad.
  const outline = roundCut(T.at, T.wall + 0.02, doorCut(door, 0.05));
  slab(zone, outline, 0, floorMaterial(PAL.white, canvasTex(1024, 1024, drawTransporterFloor)), { box: [cx - T.wall, cz - T.wall, T.wall * 2] });
  const shaftHole = roundCut(T.pad, T.shaft.r, null, 28);
  slab(zone, outline, T.ceiling, cel(TONE.tCeiling), { down: true, holes: [shaftHole] });
  wall(zone, T.pad, T.shaft.r, T.ceiling, T.shaft.top, 0, TAU, cel(TONE.tNiche, { side: THREE.BackSide }), [2, 4], 28);
  slab(zone, roundCut(T.pad, T.shaft.r + 0.02, null, 28), T.shaft.top, cel(TONE.tCeiling), { down: true });
  ring(zone, T.shaft.r, 0.04, cel(TONE.tDark), px, T.ceiling - 0.02, pz, 4, 28).rotation.x = Math.PI / 2;
  // The banded wall, broken at the door and at the two niches.
  const wallMap = tile(512, 512, drawTransporterWall);
  const niche = T.niche;
  const nicheGap = Math.asin(niche.half / T.wall);
  wallBetween(zone, T.at, T.wall, 0, T.ceiling, [[door.bearing - door.gap, door.bearing + door.gap], ...T.niches.map((b) => [b - nicheGap, b + nicheGap])], cel(PAL.white, { map: wallMap, side: THREE.BackSide }), [4, 4]);
  const common = { at: T.at, r: T.wall, ...niche, top: T.ceiling, size: [4, 4], wallMat: cel(PAL.white, { map: wallMap, side: THREE.DoubleSide }), insideMat: cel(TONE.tNiche, { side: THREE.DoubleSide }), slatMat: cel(TONE.tWall), inkMat: lit(PAL.ink) };
  for (const bearing of T.niches) recess(zone, { ...common, bearing });
  // The door onto the cross passage: plain green leaves in a door wall with the room's arch.
  own.door = doorway(zone, door, T.ceiling, {
    base: TONE.tWall,
    wallDraw: (d) => drawDoorWall(TONE.tWall, TONE.tBand, d),
    leafDraws: [drawLeaf(TONE.tStep, TONE.tWallLit, TONE.tBand, false), drawLeaf(TONE.tStep, TONE.tWallLit, TONE.tBand, false)],
  });

  // The plinth: the round step and its dark hoop, and the pad on it, lit by the beam.
  inked(drum(zone, TRANSPORTER.step, TRANSPORTER.step, TRANSPORTER.rise[0], cel(TONE.tStep), px, 0, pz, 48), 0.015);
  drum(zone, TRANSPORTER.step + 0.012, TRANSPORTER.step + 0.012, 0.05, lit(PAL.ink, { side: THREE.DoubleSide }), px, 0.07, pz, 48, true);
  drum(zone, TRANSPORTER.disc, TRANSPORTER.disc, TRANSPORTER.rise[1] - TRANSPORTER.rise[0], cel(TONE.tPadSide), px, TRANSPORTER.rise[0], pz, 40);
  own.pad = lit(TONE.pad);
  const top = new THREE.Mesh(new THREE.CircleGeometry(TRANSPORTER.disc - 0.08, 40).rotateX(-Math.PI / 2), own.pad);
  top.position.set(px, TRANSPORTER.rise[1] + 0.004, pz);
  zone.add(top);
  own.padGlow = glow(zone, PAL.bead, 2.2, px, TRANSPORTER.rise[1] + 0.25, pz, 0);

  // The bell, built raised (the owner may be standing on the pad), its lamp hanging in its top.
  const bellGlass = glassy(TONE.rimEdge, PAL.glass, 0.1);
  own.glass.push(bellGlass);
  const bell = new THREE.Group();
  bell.name = 'dodgers-transporter-bell';
  bell.position.set(px, TRANSPORTER.rise[0] + T.raise, pz);
  zone.add(bell);
  lathe(bell, BELL, bellGlass, 36);
  rod(bell, [0, BELL_LAMP + 0.12, 0], [0, 2.86, 0], 0.008, lit(PAL.ink), 4);
  lathe(bell, [[0, -0.02], [0.13, -0.02], [0.05, 0.08], [0, 0.09]], cel(TONE.tDark), 12, 0, BELL_LAMP + 0.06, 0);
  own.bellLamp = lit(TONE.lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), own.bellLamp);
  bulb.position.y = BELL_LAMP;
  bell.add(bulb);
  own.bulb = glow(bell, TONE.lamp, 0.7, 0, BELL_LAMP - 0.02, 0, 0.6);
  // The light that stands in the bell while the beam runs (the beam's look, in the room's green).
  own.sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.2, 28, 1, true), lit(PAL.limeLit, { additive: true, opacity: 0, side: THREE.DoubleSide }));
  own.sheath.position.y = 1.1;
  own.sheath.visible = false;
  bell.add(own.sheath);
  own.bell = bell;

  // The two pipes in front of the bell, from the floor to the bar of lit beads under the ceiling.
  const pipeMat = cel(TONE.tPipe);
  const darkMat = cel(TONE.tDark);
  own.beadMat = lit(TONE.beadDim);
  for (const [x, z] of TRANSPORTER.pipes) {
    rod(zone, [x, 0, z], [x, T.bar, z], 0.055, pipeMat, 10);
    drum(zone, 0.1, 0.11, 0.07, darkMat, x, 0, z, 12);
    drum(zone, 0.075, 0.075, 0.1, darkMat, x, T.bar - 0.35, z, 12);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), pipeMat);
    elbow.position.set(x, T.bar, z);
    zone.add(elbow);
    rod(zone, [x, T.bar, z], [x, T.ceiling, z], 0.04, pipeMat, 8);
  }
  const [[bx, bz0], [, bz1]] = TRANSPORTER.pipes;
  rod(zone, [bx + 0.05, T.bar, bz0], [bx + 0.05, T.bar, bz1], 0.05, pipeMat, 10);
  for (const dz of [-0.42, 0, 0.42]) {
    const z = (bz0 + bz1) / 2 + dz;
    ring(zone, 0.085, 0.018, darkMat, bx + 0.07, T.bar, z, 4, 16).rotation.y = Math.PI / 2;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), own.beadMat);
    bead.position.set(bx + 0.08, T.bar, z);
    zone.add(bead);
    own.beads.push(glow(zone, PAL.bead, 0.4, bx + 0.12, T.bar, z, 0.5));
  }

  // The capsule columns.
  const columnGlass = glassy(TONE.rimEdge, PAL.glass, 0.13);
  own.glass.push(columnGlass);
  own.columns = TRANSPORTER.columns.map((at) => capsuleColumn(zone, at, { glass: columnGlass, dark: darkMat, bead: own.beadMat, beads: own.beads }));

  // The small posts: one before each column's outer end (plan.js), one tucked by its inner end.
  const wheelMat = cel(TONE.tWheel);
  const inner = TRANSPORTER.columns.map(([x, z]) => [x + 0.3, z + 0.3 * Math.sign(pz - z)]);
  for (const [x, z] of [...TRANSPORTER.posts, ...inner]) post(zone, x, z, darkMat, wheelMat);

  // The pipe overhead and the two levers hanging from it. The right one, as one faces the bell,
  // is the beam's: pull it, then stand on the pad.
  const lx0 = T.levers[0][0];
  const reach = Math.sqrt(T.wall ** 2 - (lx0 - cx) ** 2) - 0.05;
  rod(zone, [lx0, T.overhead, cz - reach], [lx0, T.overhead, cz + reach], 0.05, darkMat, 10);
  const zs = T.levers.map(([, z]) => z);
  for (const z of [Math.min(...zs) - 0.6, (zs[0] + zs[1]) / 2, Math.max(...zs) + 0.6]) rod(zone, [lx0, T.overhead, z], [lx0, T.ceiling, z], 0.03, darkMat, 6);
  own.levers = T.levers.map(([x, z]) => lever(zone, x, z, darkMat, wheelMat));
  const [qx, qz] = TRANSPORTER.pipes[1];
  pick(zone, 'dodgers-transporter-lever', [[0.2, 0.9, 0.2, qx, 2.1, qz], [0.24, 1.5, 0.24, T.levers[0][0], 2.9, T.levers[0][1]]]);

  // Lights: the bell's lamp over the pad and a fill from the door's side, and a soft green sky.
  own.key = new THREE.PointLight(mix(PAL.bead, PAL.white, 0.4), 6, 9, 1);
  own.key.position.set(px + 0.6, 3.2, pz);
  zone.add(own.key);
  const fill = new THREE.PointLight(mix(PAL.glass, PAL.white, 0.3), 2.5, 9, 1);
  fill.position.set(cx + 1.6, 3.4, cz);
  zone.add(fill);
  zone.add(new THREE.HemisphereLight(mix(PAL.glass, PAL.white, 0.2), TONE.tCeiling, 0.55));
  return own;
}

// A capsule column at [x, z] (36): a dark angled foot, a glass lozenge lying across it, a waist, a
// tall glass oval, a neck with a small lens, a round glass bulb with a hub, spokes, two leaves and
// a bead in it, and two glass arms up to the ceiling; lit beads in each. Its face looks at the
// door (+x).
function capsuleColumn(zone, [x, z], { glass, dark, bead, beads }) {
  const g = new THREE.Group();
  g.name = 'dodgers-capsule-column';
  g.position.set(x, 0, z);
  zone.add(g);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * Math.SQRT2, 0.42 * Math.SQRT2, 0.2, 4, 1).rotateY(Math.PI / 4), dark);
  foot.scale.set(0.42, 1, 1);
  foot.position.y = 0.1;
  g.add(foot);
  inked(foot, 0.01);
  const beadAt = (bx, by, bz, r) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bead);
    b.position.set(bx, by, bz);
    g.add(b);
    beads.push(glow(g, PAL.bead, r * 5, bx + 0.02, by, bz, 0.5));
  };
  const wire = lit(PAL.bead, { opacity: 0.7 });
  const pale = cel(mix(PAL.bead, PAL.glass, 0.4));
  // The lozenge.
  egg(g, [0.22, 0.21, 0.53], glass, 0, 0.42, 0, 24, 12);
  block(g, 0.012, 0.012, 0.8, wire, 0, 0.42, 0);
  for (const bz of [-0.3, 0, 0.3]) beadAt(0, 0.42, bz, 0.055);
  // The waist, the oval and its beads.
  lathe(g, [[0.1, 0.6], [0.055, 0.67], [0.06, 0.72], [0.14, 0.76]], glass, 16);
  egg(g, [0.265, 0.57, 0.265], glass, 0, 1.29, 0, 16, 10);
  block(g, 0.012, 0.95, 0.012, wire, 0, 1.29, 0);
  for (const by of [0.98, 1.29, 1.6]) beadAt(0, by, 0, 0.05);
  // The neck and its small lens.
  lathe(g, [[0.12, 1.84], [0.06, 1.9], [0.06, 1.97], [0.12, 2.0]], glass, 16);
  egg(g, [0.17, 0.025, 0.17], cel(TONE.tWheel), 0, 1.93, 0, 14, 4);
  // The top bulb and what is in it.
  egg(g, [0.48, 0.48, 0.48], glass, 0, 2.47, 0, 20, 12);
  ring(g, 0.13, 0.018, wire, 0, 2.47, 0, 4, 20).rotation.y = Math.PI / 2;
  for (const a of [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 - TAU / 3]) rod(g, [0, 2.47, 0], [0, 2.47 + 0.13 * Math.sin(a), 0.13 * Math.cos(a)], 0.008, wire, 4);
  beadAt(0, 2.47, 0, 0.055);
  beadAt(0, 2.86, 0, 0.04);
  for (const s of [-1, 1]) egg(g, [0.02, 0.055, 0.13], pale, 0.05, 2.66, s * 0.22, 10, 6).rotation.x = s * 0.55;
  egg(g, [0.02, 0.025, 0.16], pale, 0.05, 2.18, 0, 10, 4);
  // The two arms up to the ceiling.
  for (const s of [-1, 1]) {
    rod(g, [0, 2.86, s * 0.24], [0, 3.35, s * 0.46], 0.045, glass, 10);
    rod(g, [0, 3.35, s * 0.46], [0, T.ceiling, s * 0.58], 0.045, glass, 10);
  }
  return g;
}

// A small post (36): a thin pole on a foot, a wheel on its side, a knob and a spike on top.
function post(zone, x, z, dark, wheel) {
  drum(zone, 0.06, 0.08, 0.04, dark, x, 0, z, 10);
  rod(zone, [x, 0, z], [x, 0.72, z], 0.022, dark, 6);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.035, 16).rotateZ(Math.PI / 2), wheel);
  disc.position.set(x + 0.04, 0.42, z);
  zone.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8).rotateZ(Math.PI / 2), dark);
  hub.position.set(x + 0.06, 0.42, z);
  zone.add(hub);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 6), wheel);
  knob.position.set(x, 0.74, z);
  zone.add(knob);
  drum(zone, 0, 0.018, 0.12, dark, x, 0.77, z, 6);
}

// A lever hanging from the overhead pipe (36): a dark rod with two rings round it and a round
// handle at its foot. Returns its group, which moves when pulled.
function lever(zone, x, z, dark, light) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  zone.add(g);
  rod(g, [0, T.overhead, 0], [0, T.handle + 0.06, 0], 0.022, dark, 6);
  for (const y of [3.3, 2.8]) ring(g, 0.1, 0.012, dark, 0, y, 0, 4, 18).rotation.x = Math.PI / 2;
  ring(g, 0.055, 0.022, dark, 0, T.handle, 0, 6, 16).rotation.y = Math.PI / 2;
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), cel(light, { side: THREE.DoubleSide }));
  inner.rotation.y = Math.PI / 2;
  inner.position.set(0, T.handle, 0);
  g.add(inner);
  return g;
}

///////////////
// The energy core
///////////////

function coreRoom(zone) {
  const own = { flare: 0 };
  const [cx, cz] = C.at;
  const door = C.door;
  const outline = roundCut(C.at, C.wall + 0.02, doorCut(door, 0.05));
  slab(zone, outline, 0, floorMaterial(PAL.white, canvasTex(512, 512, drawCoreFloor)), { box: [cx - C.wall, cz - C.wall, C.wall * 2] });
  slab(zone, outline, C.ceiling, cel(TONE.cCeiling), { down: true });
  wallBetween(zone, C.at, C.wall, 0, C.ceiling, [[door.bearing - door.gap, door.bearing + door.gap], [-Math.PI / 2 - C.hold, -Math.PI / 2 + C.hold]], cel(PAL.white, { map: tile(1024, 512, drawCircuits), side: THREE.BackSide }), [7, 4]);
  own.door = doorway(zone, door, C.ceiling, {
    base: TONE.cWall,
    wallDraw: (d) => drawDoorWall(TONE.cWall, TONE.cTrace, d),
    leafDraws: [drawLeaf(TONE.cColumn, TONE.cCollar, PAL.ink, false), drawLeaf(TONE.cColumn, TONE.cCollar, PAL.ink, false)],
  });

  // The column ends, floor and ceiling: a broad foot, a cone, a collar, a ring and the brass tip.
  const column = cel(TONE.cColumn);
  const collar = cel(TONE.cCollar);
  const brass = cel(TONE.brass);
  const END = [[0.7, 0], [0.7, 0.2], [0.6, 0.24], [0.52, 0.3], [0.32, 0.5], [0.32, 0.54]];
  for (const up of [false, true]) {
    const at = (h) => (up ? C.ceiling - h : h);
    const lowest = (h0, h1) => Math.min(at(h0), at(h1));
    const profile = up ? END.map(([r, h]) => [r, C.ceiling - h]).reverse() : END;
    inked(lathe(zone, profile, column, 32, cx, 0, cz), 0.015);
    inked(drum(zone, 0.45, 0.45, 0.07, collar, cx, lowest(0.54, 0.61), cz, 28), 0.01);
    drum(zone, 0.3, 0.3, 0.06, column, cx, lowest(0.61, 0.67), cz, 24);
    drum(zone, 0.21, 0.24, 0.07, brass, cx, lowest(0.67, 0.74), cz, 20);
    ring(zone, 0.2, 0.025, brass, cx, at(0.76), cz, 6, 20).rotation.x = Math.PI / 2;
  }
  // The crystal: a glass capsule pointed at both ends between the brass tips, the yellow crystal
  // in it and forks of light round it, a halo and rays.
  const [w, tall] = CORE.capsule;
  const span = C.ceiling - 2 * C.tip;
  const capsule = [];
  for (let i = 0; i <= 16; i += 1) capsule.push([(w / 2) * Math.pow(Math.sin(Math.PI * (i / 16)), 0.75), C.tip + span * (i / 16)]);
  own.glass = glassy(mix(PAL.coreGlow, PAL.white, 0.5), PAL.coreGlow, 0.18);
  lathe(zone, capsule, own.glass, 32, cx, 0, cz);
  own.crystal = lit(TONE.crystal);
  for (const [dx, dz, lean] of [[-0.07, 0, 0.08], [0.08, 0.03, -0.06], [0, -0.08, 0.04]]) {
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, tall * 0.42, 6), own.crystal);
    prism.position.set(cx + dx, C.mid, cz + dz);
    prism.rotation.z = lean;
    zone.add(prism);
  }
  const forkMat = lit(PAL.yellow, { additive: true, opacity: 0.8 });
  own.forks = Array.from({ length: 7 }, (_, i) => {
    const a = (i * TAU) / 7;
    const points = [];
    for (let j = 0; j <= 5; j += 1) {
      const r = 0.12 + 0.18 * Math.sin((Math.PI * j) / 5) + 0.05 * hash(i * 7 + j);
      const b = a + 0.5 * (hash(i * 11 + j) - 0.5);
      points.push([cx + r * Math.sin(b), C.mid - 0.65 + j * 0.26, cz + r * Math.cos(b)]);
    }
    return line3(zone, points, forkMat, 0.006, 12);
  });
  own.halo = glow(zone, PAL.coreGlow, 3.6, cx, C.mid, cz, 0.75);
  own.core = glow(zone, PAL.white, 1.1, cx, C.mid, cz, 0.9);
  own.rays = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(512, 512, drawRays), color: PAL.coreGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7, fog: false, toneMapped: false }));
  own.rays.scale.set(3.4, 3.4, 1);
  own.rays.position.set(cx, C.mid, cz);
  zone.add(own.rays);
  pick(zone, 'dodgers-core-crystal', [[w, span, w, cx, C.mid, cz]]);

  // The rail round it: two rails on six posts.
  const railMat = cel(TONE.rail);
  for (const y of [0.55, 1.0]) ring(zone, CORE.rail, 0.03, railMat, cx, y, cz, 6, 48).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i += 1) {
    const a = (i * TAU) / 6 + TAU / 12;
    const [x, z] = [cx + CORE.rail * Math.sin(a), cz + CORE.rail * Math.cos(a)];
    rod(zone, [x, 0, z], [x, 1.0, z], 0.025, railMat, 6);
  }

  // Lights: the crystal's own, which pulses, and the green wash from overhead; a green sky.
  own.heart = new THREE.PointLight(PAL.coreGlow, 7, 9, 1);
  own.heart.position.set(cx, C.mid, cz);
  zone.add(own.heart);
  const wash = new THREE.PointLight(PAL.coreWash, 2.5, 9, 1);
  wash.position.set(cx, C.ceiling - 0.4, cz + 1.8);
  zone.add(wash);
  zone.add(new THREE.HemisphereLight(mix(PAL.coreGlow, PAL.white, 0.2), TONE.cCeiling, 0.5));
  return own;
}

///////////////
// The briefing room
///////////////

function briefingRoom(zone) {
  const own = {};
  const [cx, cz] = B.at;
  const door = B.door;
  slab(zone, roundCut(B.at, B.wall + 0.02, doorCut(door, 0)), 0, floorMaterial(PAL.white, canvasTex(1024, 1024, drawBriefingFloor)), { box: [cx - B.wall, cz - B.wall, B.wall * 2] });
  // Under the door, out to where the port bay passage's floor begins.
  const [x0, x1] = [door.at[0], PORTBAY.at[0] - PORTBAY.half[0] + 0.02];
  slab(zone, [[x0, cz - door.half], [x1, cz - door.half], [x1, cz + door.half], [x0, cz + door.half]], 0, floorMaterial(TONE.bFloor));
  slab(zone, roundCut(B.at, B.wall + 0.02, doorCut(door, 0.05)), B.ceiling, cel(TONE.bCeiling), { down: true });
  // The wall, broken at the door and the eight recesses.
  const wallMap = speckle(TONE.bWall, TONE.bWallFleck, 1, 0.08);
  const R = B.recess;
  const gapOf = (b) => Math.asin(B.shape(b).half / B.wall);
  wallBetween(zone, B.at, B.wall, 0, B.ceiling, [[door.bearing - door.gap, door.bearing + door.gap], ...B.bearings.map((b) => [b - gapOf(b), b + gapOf(b)])], cel(PAL.white, { map: wallMap, side: THREE.BackSide }), [2, 2]);
  const common = { at: B.at, r: B.wall, ...R, top: B.ceiling, size: [2, 2], wallMat: cel(PAL.white, { map: wallMap, side: THREE.DoubleSide }), insideMat: cel(PAL.white, { map: tile(256, 512, drawSlats), side: THREE.DoubleSide }), slatMat: cel(TONE.bSlat), inkMat: lit(PAL.ink) };
  own.recesses = B.bearings.map((bearing) => recess(zone, { ...common, ...B.shape(bearing), bearing }));
  // The cornice line round the wall's top, over the arches (34), broken across the door's wall so
  // it never runs out past that wall into the passage.
  const corniceR = B.wall - 0.03;
  const corniceGap = Math.max(door.gap + 0.05, Math.acos(Math.min(1, (PORTBAY.at[0] - PORTBAY.half[0] - 0.3 - B.at[0]) / corniceR)));
  const cornice = new THREE.TorusGeometry(corniceR, 0.03, 4, 64, TAU - 2 * corniceGap).rotateZ(corniceGap).rotateX(Math.PI / 2);
  const corniceLine = new THREE.Mesh(cornice, cel(TONE.bSeam));
  corniceLine.position.set(cx, B.cornice, cz);
  corniceLine.rotation.y = door.bearing - Math.PI / 2;
  zone.add(corniceLine);
  // A small low grille on the wall between each two arches (34).
  const grilleMat = cel(PAL.white, { map: canvasTex(64, 96, drawGrille) });
  for (const bearing of [door.bearing, ...B.bearings]) {
    const a = bearing + Math.PI / (BRIEFING.recesses + 1);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), grilleMat);
    plate.position.set(cx + (B.wall - 0.012) * Math.sin(a), 0.42, cz + (B.wall - 0.012) * Math.cos(a));
    plate.rotation.y = a + Math.PI;
    zone.add(plate);
  }
  // The double door, its leaves with the curved relief, in a riveted frame with the round grille
  // over it (34, 35).
  own.door = doorway(zone, door, B.ceiling, {
    base: TONE.bWall,
    leafSlide: 0.2,
    leafZ: 0.035,                                   // the open leaves stand on the room's side: the port bay's eye must stay clear of them
    returns: false,                                 // the port bay passage's own panel closes round the door, so no returns show past it
    wallDraw: (d) => drawDoorWall(TONE.bWall, TONE.bSeam, d, (pen, sx, sy) => briefingFrame(pen, sx, sy, d)),
    leafDraws: [drawLeaf(TONE.bDoor, TONE.bRelief, TONE.bSeam, true), mirrored(drawLeaf(TONE.bDoor, TONE.bRelief, TONE.bSeam, true))],
    frame: (group) => {
      // The frame stands a little proud of the wall round the opening.
      const mat = cel(TONE.bFrame);
      const [hw, hh] = [door.half, door.high];
      const [fw, fh] = BRIEF_DOOR.frame;
      for (const s of [-1, 1]) block(group, fw - hw, fh, 0.015, mat, s * ((fw + hw) / 2), fh / 2, 0.0075);
      block(group, 2 * fw, fh - hh, 0.015, mat, 0, (fh + hh) / 2, 0.0075);
    },
  });

  // The lectern: a flat foot, a fluted column narrowing upward, a shelf, and the slanted top falling
  // toward the reader, who stands on the door's side (35).
  const [lx, lz] = BRIEFING.lectern;
  const g = new THREE.Group();
  g.name = 'dodgers-lectern-stand';
  g.position.set(lx, 0, lz);
  zone.add(g);
  const dark = cel(TONE.bLectern);
  inked(block(g, 0.6, 0.05, 0.6, dark, 0, 0.025, 0), 0.012);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * Math.SQRT2, 0.22 * Math.SQRT2, 0.95, 4, 1).rotateY(Math.PI / 4), cel(PAL.white, { map: tile(256, 64, drawFlutes) }));
  column.position.y = 0.05 + 0.475;
  g.add(column);
  inked(column, 0.012);
  inked(block(g, 0.5, 0.05, 0.6, dark, 0, 1.025, 0), 0.01);
  const topMat = cel(PAL.white, { map: canvasTex(192, 256, drawLectern) });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.86), [dark, dark, topMat, dark, dark, dark]);
  board.position.set(0, 1.19, 0);
  board.rotation.z = -0.22;
  g.add(board);
  inked(board, 0.012);
  pick(zone, 'dodgers-lectern', [[0.7, 1.3, 0.9, lx, 0.65, lz]]);

  // The light: one lamp under the middle of the ceiling, and a soft green sky.
  const lamp = new THREE.PointLight(mix(PAL.briefing, PAL.white, 0.6), 7, 12, 1);
  lamp.position.set(cx, B.ceiling - 0.4, cz);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight(mix(PAL.glass, PAL.white, 0.2), TONE.bCeiling, 0.6));
  return own;
}

// The briefing room door's riveted metal frame, drawn on its wall (34): a header plate with a row
// of rivets and the round grille on it (35), and riveted posts either side.
function briefingFrame(pen, sx, sy, d) {
  const [left, right, head] = [-d.half - 0.14, d.half + 0.14, d.high + 0.42];
  pen.fillStyle = TONE.bFrame;
  pen.fillRect(sx(left), sy(head), sx(right) - sx(left), sy(d.high) - sy(head));
  pen.fillRect(sx(left), sy(d.high), sx(-d.half) - sx(left), sy(0) - sy(d.high));
  pen.fillRect(sx(d.half), sy(d.high), sx(right) - sx(d.half), sy(0) - sy(d.high));
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = 3;
  pen.strokeRect(sx(left), sy(head), sx(right) - sx(left), sy(0) - sy(head));
  pen.fillStyle = mix(TONE.bFrame, PAL.ink, 0.4);
  const rivet = (x, y) => {
    pen.beginPath();
    pen.ellipse(x, y, 4, 4, 0, 0, TAU);
    pen.fill();
  };
  for (let k = 0; k <= 8; k += 1) rivet(sx(left + 0.07 + (k / 8) * (right - left - 0.14)), sy(head - 0.06));
  for (const side of [-1, 1]) for (let k = 0; k < 6; k += 1) rivet(sx(side * (d.half + 0.07)), sy(0.2 + (k / 5) * (d.high - 0.3)));
  const [gx, gy] = [sx(0), sy(d.high + 0.21)];
  pen.fillStyle = TONE.bGrille;
  pen.beginPath();
  pen.ellipse(gx, gy, 34, 18, 0, 0, TAU);
  pen.fill();
  pen.strokeStyle = TONE.bFrame;
  pen.lineWidth = 2;
  for (let k = -30; k <= 30; k += 8) {
    pen.beginPath();
    pen.moveTo(gx + k, gy - 17);
    pen.lineTo(gx + k, gy + 17);
    pen.stroke();
  }
  for (let k = -12; k <= 12; k += 8) {
    pen.beginPath();
    pen.moveTo(gx - 32, gy + k);
    pen.lineTo(gx + 32, gy + k);
    pen.stroke();
  }
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.ellipse(gx, gy, 36, 20, 0, 0, TAU);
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
    doors: [transporter.door, briefing.door, core.door],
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
  tr.key.intensity = 6 + 6 * energy;

  // The crystal: a slow pulse, brighter when worked.
  const core = own.core;
  const beat = 0.5 + 0.5 * Math.sin(t * 1.7);
  const flare = core.flare ?? 0;
  core.heart.intensity = 5 + 4 * beat + 8 * flare;
  core.halo.material.opacity = 0.55 + 0.3 * beat + 0.15 * flare;
  core.rays.material.opacity = 0.45 + 0.3 * beat + 0.25 * flare;
  core.rays.material.rotation = t * 0.08;
  core.core.material.opacity = 0.7 + 0.3 * beat;
  core.crystal.color.set(TONE.crystal).lerp(new THREE.Color(TONE.crystalHot), clamp(0.3 * beat + 0.7 * flare));
  core.glass.uniforms.shine.value = 1 + 0.4 * beat + flare;
  core.forks.forEach((fork, i) => { fork.visible = Math.sin(t * 7 + i * 2.3) > -0.2 || flare > 0.3; });

  // The doors: open as the owner comes within reach of one, shut once they are away.
  for (const door of own.doors) {
    const near = !!feet && Math.abs(feet.y) < 1 && Math.hypot(feet.x - door.at[0], feet.z - door.at[1]) < 2.2;
    const want = near ? 1 : 0;
    if (want === door.open) continue;
    const step = dt === 0 ? 1 : dt / (want ? 0.45 : 0.7);
    setDoor(door, door.open + clamp(want - door.open, -step, step));
  }
}
