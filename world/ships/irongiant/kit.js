// The Iron Giant's own materials and fittings, shared by every file in this folder: the palette,
// rivet heads merged into one mesh, the lathe and the open tube, the ink lines along his plate
// edges, the drawing of rust on scrap, the room's window sphere, the pick targets for things out
// of reach, the flame of a foot rocket and the steam it throws up.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { wear as worn } from '../../../storyboard/shipkit.js';
import { SKY, ROCKET } from './plan.js';

// The colours, read from the film's daylight frames (21, 25, 30): his steel is a dark warm grey
// with a faint red-brown cast, drawn flat with dark ink along every plate edge; rivets are the
// plate's own colour. Each scene tints it, but the paint is this. His eyes are white lamps by day,
// amber in lamplight and in flight, pale blue by night.
export const PAL = {
  gunmetal: '#4E4240',                              // his steel, lit
  plate: '#463A38',                                 // a plate a shade darker
  shade: '#2A1F1D',                                 // recesses, the bands, the insides of the collar
  ink: '#1A1110',                                   // the ink lines along his plate edges
  rivet: '#2A2120',                                 // rivet heads: dark, so the rows read as the film's drawn dots
  seam: '#231613',                                  // seams cut in the steel
  eye: '#FFFFFF',                                   // the eye lamp's core, by day
  halo: '#FEE4FD',                                  // the glow round it
  amber: '#F6B454',                                 // the eyes in lamplight and in the burn
  flying: '#CE8D6D',                                // the eyes flying (45)
  night: '#60D1F9',                                 // the eyes by night (27)
  lid: '#3A2E2C',                                   // the shutters
  sRed: '#5E2620',                                  // the S: a dark brick red
  sRing: '#5C504E',                                 // the ring round it, a little lighter than his plates
  nozzle: '#FF9A3C',                                // the rocket's flame at the nozzle, and the ring seen end on (38)
  jet: '#E0ACA5',                                   // the flame, warm pink-orange (36)
  jetOut: '#EBD5F2',                                // the flame beyond, white-lavender (36)
  steam: '#DCD4EA',                                 // the spray and steam round his legs at take-off (36)
  smoke: '#8E8A94',                                 // the trail he leaves flying (39)
  wear: '#6A5E5B',                                  // scuffs through to bare steel
  rust: '#6A3F27',                                  // the heap, gone dark with rust
  rust2: '#4A2F1F',
  steel: '#7A7F84',                                 // bare steel: rail, girders
  chrome: '#B8BDC2',                                // bumper, hubcap
  turq: '#6F9C93',                                  // a faded 1950s car body
  cream: '#BFB491',                                 // its roof, the stove
  faded: '#5E6E7E',                                 // a car body's blue gone chalky
  red: '#7A3F33',                                   // a car body's red gone to rust
  drum: '#36402F',                                  // oil drums
  tyre: '#1E1C1B',                                  // tyres
  alu: '#AEB4B8',                                   // the TV aerial
  sputnik: '#D8DCE0',                               // the satellite's polished sphere
};

// His paint, as the ship kit takes it: the film's dark warm steel, plates a shade darker, the
// recesses near black. Matte and not metallic: the film's colour is flat and only tints with the
// light it stands in, so he stays a dark warm figure under the bay's floods.
export const PAINT = { hull: PAL.gunmetal, plate: PAL.plate, dark: PAL.shade, rough: 0.92, metal: 0.04 };
export const ACCENT = '#F6B454';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const smooth = (p) => p * p * (3 - 2 * p);
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a, b, w) => a + (b - a) * w;
// 0 to 1, eased, as t goes from start to end.
export const ease = (t, start, end) => smooth(clamp((t - start) / (end - start)));

// Many shapes as one: each [geometry, matrix], turned into one geometry with position and
// normal only. It draws in one call.
export function merge(list) {
  const positions = [];
  const normals = [];
  const turn = new THREE.Matrix3();
  for (const [shape, matrix] of list) {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    const at = flat.attributes.position;
    const along = flat.attributes.normal;
    turn.getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    for (let i = 0; i < at.count; i += 1) {
      v.fromBufferAttribute(at, i).applyMatrix4(matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(along, i).applyMatrix3(turn).normalize();
      normals.push(v.x, v.y, v.z);
    }
    if (flat !== shape) flat.dispose();
    shape.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return out;
}

// Round rivet heads: each a low dome of radius r, eight sides by `bands` (three, 40 triangles, at
// arm's length; two, 24, a few metres off; one, 8, a low round head for the many seen only from
// metres off, round in its light though its edge is a shallow cone), facing out along
// `normal(point)` with its foot `sink` under its point, so it stands on the steel with no gap
// under its rim, as one mesh.
const UPWARD = new THREE.Vector3(0, 1, 0);
export function domes(parent, material, points, r, normal, bands = 3, sink = 0) {
  const head = bands > 1 ? new THREE.SphereGeometry(1, 8, bands, 0, Math.PI * 2, 0, Math.PI / 2) : lowHead(bands === 1 ? 8 : 6);
  const list = points.map(([x, y, z, size]) => {
    const at = new THREE.Vector3(x, y, z);
    const out = normal(at).normalize();
    at.addScaledVector(out, -sink);
    const k = size ?? r;
    return [head.clone(), new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UPWARD, out), new THREE.Vector3(k, k * 0.55, k))];
  });
  head.dispose();
  const mesh = new THREE.Mesh(merge(list), material);
  parent.add(mesh);
  return mesh;
}
// A head of one band: a cone eight sides round, its normals a dome's, up at its tip and out at its
// rim, so it takes the light as a dome does.
function lowHead(sides) {
  const shape = new THREE.ConeGeometry(1, 1, sides, 1, true).translate(0, 0.5, 0);
  const at = shape.attributes.position;
  const normal = shape.attributes.normal;
  for (let i = 0; i < at.count; i += 1) {
    if (at.getY(i) > 0.5) normal.setXYZ(i, 0, 1, 0);
    else normal.setXYZ(i, at.getX(i), 0, at.getZ(i));
  }
  return shape;
}
// Common outward normals for domes: away from a point, and away from an upright axis.
export const awayFrom = (cx, cy, cz) => (at) => at.clone().sub(new THREE.Vector3(cx, cy, cz));
export const outFromAxis = (squash = 1) => (at) => new THREE.Vector3(at.x, 0, at.z / (squash * squash));

// A shape turned on a lathe from [radius, height] pairs, squashed front to back by `depth`.
export function lathe(parent, profile, segments, material, y, depth, from = 0, span = Math.PI * 2) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments, from, span), material);
  mesh.position.y = y;
  mesh.scale.z = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// The radius of a lathe's profile at height y.
export function radiusAt(profile, y) {
  for (let i = 1; i < profile.length; i += 1) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

// A flat strip laid along a curve on a surface: `points` are where its middle runs, `normal(p)`
// the surface's outward normal there, `per` how many pieces it is cut in between two of them. It
// is `wide` across and stands `proud` off the surface; its face and its two edges are drawn, with
// u running along it for a texture.
export function strip(points, normal, wide, proud, per = 3) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const count = Math.max(8, points.length * per);
  const at = curve.getSpacedPoints(count);
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= count; i += 1) {
    const p = at[i];
    const n = normal(p).normalize();
    const along = (i < count ? at[i + 1].clone().sub(p) : p.clone().sub(at[i - 1])).normalize();
    const side = new THREE.Vector3().crossVectors(n, along).normalize().multiplyScalar(wide / 2);
    const up = n.clone().multiplyScalar(proud);
    const u = i / count;
    for (const [corner, v] of [[p.clone().add(side), 0], [p.clone().sub(side), 1], [p.clone().add(side).add(up), 0], [p.clone().sub(side).add(up), 1]]) {
      positions.push(corner.x, corner.y, corner.z);
      uvs.push(u, v);
    }
    if (i < count) {
      const a = i * 4;
      const b = a + 4;
      index.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);        // the face
      index.push(a, a + 2, b + 2, a, b + 2, b);                    // one edge
      index.push(a + 3, a + 1, b + 1, a + 3, b + 1, b + 3);        // the other
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// Wear on his steel, as a picture laid over the paint: a few shades of plate, fine scratches and
// scuffs through to bare steel, and grime. White is the paint as it is.
export function wear(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i += 1) {
    pen.fillStyle = `rgba(120, 118, 112, ${0.05 + 0.07 * hash(i * 3 + 7)})`;
    pen.fillRect(hash(i * 3 + 8) * w, hash(i * 3 + 9) * h, w * (0.08 + 0.2 * hash(i + 40)), h * (0.06 + 0.18 * hash(i + 60)));
  }
  pen.lineCap = 'round';
  for (let i = 0; i < 90; i += 1) {
    const x = hash(i * 5 + 101) * w;
    const y = hash(i * 5 + 102) * h;
    const long = (0.02 + 0.07 * hash(i * 5 + 103)) * w;
    const a = (hash(i * 5 + 104) - 0.5) * 1.2;
    pen.strokeStyle = i % 4 ? `rgba(255, 255, 255, ${0.25 + 0.3 * hash(i)})` : 'rgba(70, 66, 60, 0.35)';
    pen.lineWidth = Math.max(1, w * 0.0025);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
    pen.stroke();
  }
}

// Rust and bare steel along a strip of scrap: u along it, v across.
export function scrapFace(pen, w, h) {
  pen.fillStyle = PAL.rust;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(94, 59, 38, 0.7)' : 'rgba(154, 162, 168, 0.55)';
    const x = hash(i * 7 + 1) * w;
    pen.fillRect(x, hash(i * 7 + 2) * h * 0.6, w * (0.01 + 0.05 * hash(i * 7 + 3)), h * (0.2 + 0.5 * hash(i * 7 + 4)));
  }
  pen.strokeStyle = 'rgba(30, 20, 14, 0.6)';
  pen.lineWidth = Math.max(1, h * 0.06);
  pen.strokeRect(0, 0, w, h);
}

// The room's window: a closed sphere round everything the owner can stand on, through which the
// hangar, the Giant himself and space are seen.
export function sky(zone) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(SKY.r, SKY.detail), basic('#000000', { side: THREE.DoubleSide }));
  mesh.position.set(...SKY.at);
  mesh.userData.outside = 'window';
  mesh.name = `ig-sky-${zone.userData.zone}`;
  zone.add(mesh);
  return mesh;
}

// A pick target for a thing out of reach: an undrawn disc `away` metres from `eye` on the line to
// `target`, square to it and as wide in the view as a thing `size` metres across there. A click
// through it is a click on the thing. aim() moves it to a new eye, as the owner sits or stands.
export function aimAt(group, eye, target, size, name, away = 2.6) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  disc.name = name;
  disc.userData.aim = { target, size, away };
  group.add(disc);
  aim(disc, eye);
  return disc;
}
const FROM = new THREE.Vector3();
const WAY = new THREE.Vector3();
const FACING = new THREE.Vector3(0, 0, 1);
export function aim(disc, eye) {
  const { target, size, away } = disc.userData.aim;
  FROM.set(...eye);
  WAY.set(...target).sub(FROM);
  const far = WAY.length();
  WAY.normalize();
  disc.scale.setScalar(Math.max(0.05, (away * size) / 2 / far));
  disc.position.copy(FROM).addScaledVector(WAY, away);
  disc.quaternion.setFromUnitVectors(FACING, WAY.negate());  // its face toward the eye, in the group's own coordinates
}

// The rocket under one sole (36, 38, 39): a plume as wide as the foot, belling out a little past the
// nozzle and drawing in down its length, orange at the nozzle going to pink and to white-lavender
// at its tail, round a short hot core. One unit long down from the nozzle; pose scales it. Its
// glow sits at the sole, none of it under the deck at rest.
let flameShapes = null;
function plume(r, rings, colours) {
  const shape = new THREE.LatheGeometry(rings.map(([d, k]) => new THREE.Vector2(r * k, -d)), 12);
  const ramp = colours.map((c) => new THREE.Color(c));
  const tint = new THREE.Color();
  const list = [];
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const d = clamp(-at.getY(i)) * (ramp.length - 1);
    const j = Math.min(ramp.length - 2, Math.floor(d));
    tint.copy(ramp[j]).lerp(ramp[j + 1], d - j);
    list.push(tint.r, tint.g, tint.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(list, 3));
  return shape;
}
const fire = (opacity) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
export function flame(parent, y = ROCKET.at[1], z = ROCKET.at[2]) {
  if (!flameShapes) {
    flameShapes = {
      core: plume(ROCKET.r * 0.7, [[0, 0.95], [0.06, 1.05], [0.22, 0.75], [0.38, 0.0]], ['#FFF3D6', '#FFC070', PAL.nozzle]),
      outer: plume(ROCKET.r * 1.2, [[0, 0.85], [0.1, 1.05], [0.35, 1.0], [0.7, 0.7], [1.0, 0.25]], [PAL.nozzle, PAL.jet, PAL.jetOut, PAL.jetOut]),
    };
  }
  const group = new THREE.Group();
  group.position.set(0, y, z);
  group.add(new THREE.Mesh(flameShapes.core, fire(0.95)));
  const outer = new THREE.Mesh(flameShapes.outer, fire(0.72));
  outer.material.blending = THREE.AdditiveBlending;  // its rim adds to what is behind it rather than drawing a hard edge
  outer.renderOrder = 1;
  group.add(outer);
  const halo = glow(parent, PAL.nozzle, ROCKET.r * 4, 0, y + 0.02, z, 0.9);
  parent.add(group);
  group.visible = false;
  group.scale.set(1, 0.001, 1);
  halo.visible = false;
  return { group, halo };
}

// A soft puff of steam or smoke: a flat round billow always facing the eye, drawn over what is
// behind it rather than adding light. Not counted as triangles; keep them few.
// Its texture is a billow's even body with a feathered rim, no bright core.
let puffTexture = null;
export function puff(parent, color, size, x, y, z, opacity = 0.6) {
  puffTexture ??= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,0.8)');
    r.addColorStop(0.45, 'rgba(255,255,255,0.72)');
    r.addColorStop(0.8, 'rgba(255,255,255,0.22)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const sprite = glow(parent, color, size, x, y, z, opacity);
  sprite.material.map = puffTexture;
  sprite.material.blending = THREE.NormalBlending;
  sprite.material.toneMapped = false;
  return sprite;
}

// An open tube standing along y, its middle at `y`, for steel whose ends are hidden in other steel.
export function tube(parent, r0, r1, high, material, y, segments) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, high, segments, 1, true), material);
  mesh.position.y = y;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// The ink lines of the film's drawing: every edge of the meshes in `group` (not its subgroups)
// where the faces meet at more than `angle` degrees, as one set of dark lines. Lines are not
// triangles and cost one draw each, so call it once a joint, after the joint's steel is welded.
let inkLine = null;
export function ink(group, angle = 28, keep = () => true) {
  inkLine ??= new THREE.LineBasicMaterial({ color: PAL.ink, fog: true });
  const list = [];
  for (const child of group.children) {
    if (!child.isMesh || !keep(child)) continue;
    child.updateMatrix();
    const edges = new THREE.EdgesGeometry(child.geometry, angle);
    edges.applyMatrix4(child.matrix);
    list.push(edges);
  }
  if (!list.length) return null;
  const points = [];
  for (const edges of list) {
    points.push(...edges.attributes.position.array);
    edges.dispose();
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(shape, inkLine);
  lines.name = 'ig-ink';
  group.add(lines);
  return lines;
}

const named = (material, name) => Object.assign(material, { name });

// The scrap's metals and rubber, each with a photographed set laid over its own colour (wear.js):
// rust on the mound, the beams and the pipe, chipped paint over rust on the car bodies and drums,
// bare mottled steel on the rail and the dark ironwork, brushed metal on the aerial and the
// hubcap, grit on the tyres. It lies in the bay under the hangar's lights, so it takes no fill.
const SCRAP = { ship: 'irongiant', fill: 0, ahead: 0, scale: 0.7, grime: 0.55, chips: 0, relief: 0.3, dirt: '#1E1512' };
const RUSTED = { set: 'rust', setScale: 3, setStrength: [1.5, 3, 1.2], grime: 0.85, relief: 0.6 };
const CHIPPED = { set: 'painted', setScale: 1.6, setStrength: [0.3, 1.4, 1], chips: 0.06, bare: PAL.rust, bareRough: 0.95, bareMetal: 0.1 };
const BARE = { set: 'steel', setScale: 0.9, setStrength: [0.8, 1.2, 1] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.2, 1.5, 1.2], grime: 0.3 };
const YARD = {
  rust: { ...RUSTED, setScale: 1.2 }, rust2: RUSTED,
  turq: CHIPPED, cream: CHIPPED, faded: CHIPPED, red: CHIPPED, drum: CHIPPED,
  steel: BARE, nozzle: BARE, chrome: BRUSHED, alu: BRUSHED,
  tyre: { set: 'grit', setScale: 0.5, setStrength: [0.5, 1.2, 0.8] },
};

// The materials the hull is built with besides the paint. Smooth for the round shapes the film draws
// round, the dome, the jaw, the belly drum, the discs, and for the scrap, whose drums, tyres and
// pipes are round in the light; a flat face stays flat by its own normals.
export function materials() {
  const made = {
    eye: basic(PAL.eye, { fog: false }),
    lid: std(PAL.lid, { rough: 0.9, metal: 0.04, flat: false }),
    round: std(PAL.gunmetal, { rough: 0.92, metal: 0.04, flat: false }),
    roundPlate: std(PAL.plate, { rough: 0.92, metal: 0.04, flat: false }),
    roundDark: std(PAL.shade, { rough: 0.95, metal: 0.04, flat: false }),
    rivet: named(std(PAL.rivet, { rough: 0.9, metal: 0.04, flat: false }), 'ig-dome'),   // round heads, where the owner comes close
    stud: named(std(PAL.rivet, { rough: 0.9, metal: 0.04, flat: false }), 'ig-stud'),    // low round heads of one band, only seen from metres off
    pip: named(std(PAL.rivet, { rough: 0.9, metal: 0.04, flat: false }), 'ig-pip'),      // six-sided heads (bands 0) for the long rows along his plates' edges
    seam: std(PAL.seam, { rough: 0.95, metal: 0.04 }),
    sRed: std(PAL.sRed, { rough: 0.85, metal: 0.04 }),
    sRing: std(PAL.sRing, { rough: 0.9, metal: 0.04, flat: false }),
    rust: std(PAL.rust, { rough: 0.95, metal: 0.1, flat: false }),
    rust2: std(PAL.rust2, { rough: 0.95, metal: 0.1, flat: false }),
    steel: std(PAL.steel, { rough: 0.6, metal: 0.4, flat: false }),
    chrome: std(PAL.chrome, { rough: 0.3, metal: 0.8, flat: false }),
    turq: std(PAL.turq, { rough: 0.85, metal: 0.1, flat: false }),
    cream: std(PAL.cream, { rough: 0.85, metal: 0.05, flat: false }),
    drum: std(PAL.drum, { rough: 0.85, metal: 0.15, flat: false }),
    tyre: std(PAL.tyre, { rough: 0.95, metal: 0, flat: false }),
    alu: std(PAL.alu, { rough: 0.45, metal: 0.6, flat: false }),
    nozzle: std('#1E1817', { rough: 0.8, metal: 0.2, flat: false }),
    throat: std('#140F0E', { rough: 0.85, metal: 0.1, side: THREE.DoubleSide }),
    faded: std(PAL.faded, { rough: 0.9, metal: 0.05, flat: false }),
    red: std(PAL.red, { rough: 0.95, metal: 0.05, flat: false }),
  };
  for (const [name, how] of Object.entries(YARD)) worn(made[name], { ...SCRAP, ...how });
  return made;
}
