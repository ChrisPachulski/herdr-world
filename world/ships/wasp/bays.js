// The Wasp's service spaces, walked to from the sill (design.md, "The bays"): the wing walk on the
// strake and the beam's faired root, with the avionics and baggage hatch on the turtle deck behind
// the seat; the walk out along the beam; and the port engine at its outer end, whose cowl lifts.
// On the hull: the hatch's lid, the port cowl, and the glazed nose bay's works seen through the
// chin window from the deck.
//
// The wing walk is a dark non-slip strip on the strake and along the beam's top with a yellow and
// black line along its edges. The hatch is a curved lid in the turtle deck, hinged on its starboard
// edge so it swings up and over away from the walk and stands open on a gas stay; under it a primer
// green bay 0.36 m deep holds an avionics rack of two boxes, the wiring looms clamped along its
// walls, a fire bottle in its straps and a netted baggage space with a holdall in it (frames 20, 28,
// 35, 36). At the beam's outer end the yellow cowl over the port engine's top and inboard side
// lifts on a hinge along the nacelle's top; under it the engine's casing in its flanged sections,
// the fuel manifold round its hot end, the accessory gearbox with its pumps and starter on the
// inboard side, an oil tank, the pipes, the wiring harness and the fire walls at either end (frames
// 02, 04, 20, 28). Through the chin window, from the deck, the nose bay's avionics on their shelf,
// the instrument camera, the dials it reads, the looms and the nose leg's well (frames 20, 42).
//
// The room is drawn over the window's picture of the hull, so what lies inside the hull here (the
// bay's works, the engine, and the cockpit's tub below the sill) would show through its skin. A
// depth mask, a copy of the skin round these spaces that writes depth and no colour, is drawn just
// after the window and before the rest: the hull's own picture stays on show there, and whatever
// of the room lies behind it is hidden as the skin hides it. The openings of the hatch, the cowl
// and the cockpit are left out of it.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the areas of the floor plan it builds, and the doorway from the sill
//   build({ zones, scene })         builds into zones.bays and returns what idle moves:
//                                   { hatch, cowl } with their open states and the pieces they move
//   controls                        wasp-hatch and wasp-cowl
//   idle(t, own, drive)             every frame aboard: off the berth both lids shut themselves
//   cockpit(g, m, hull)             what is built round the hull while boarding: nothing
// and, on the hull, called by wasp.js:
//   outside(g, m)                   the hatch's lid, the cowl and the nose bay's works; returns
//                                   { bayHatch, bayCowl, noseBay }
//   follow(parts, own, drive)       the hull's lid and cowl follow the room's, every frame aboard
import { THREE, std, basic, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear, palette, occlude } from '../../../storyboard/shipkit.js';
import { WINGWALK, NACELLE, ROOT, WALK_Y, HATCH, COWL, POD, BEAM, OPENING, NOSE_WINDOW } from './plan.js';
import { PAL, FACE, SQUARE, section, flank, skin, hazard, lit, rod, bar, ease, clamp, hash } from './kit.js';

export const AREAS = [WINGWALK, NACELLE];
export const DOORWAYS = [ROOT];

///////////////
// Measures
///////////////

// Local measures, each derived from plan.js (which this part does not change).
const ENVELOPE = { at: [1.8, 2.2, -0.4], r: 12, detail: 2 };  // the window round the bays: 320 triangles
const PROUD = 0.004;                                // how far the room's lids and pads stand off the hull's surface
const LID = 0.014;                                  // the hatch lid's thickness
const RIM = 0.018;                                  // the frame round the hatch's opening
const STAY = { foot: [-0.25, -0.07, -1.36], head: [0.0, -0.025, -1.3] };  // the hatch's gas stay: foot on the bay's starboard wall, head under the lid ([x, out along the skin, z])
const SHELL = { out: POD.r + 0.003, in: POD.r - 0.011, mask: POD.r - 0.015, liner: POD.r - 0.024 };  // the cowl's outer and inner faces, the nacelle's mask and its lining
const HOT = { z0: COWL.z0 + 0.02, z1: 0.3 };        // the engine's hot section, from the aft fire wall
const LAMP = {
  wingwalk: { at: [0.62, 2.3, -1.02], color: '#FFE7C4', rest: 0.55, open: 1.5, reach: 3.2 },
  nacelle: { at: [2.98, 2.32, 0.58], color: '#FFE7C4', rest: 0.55, open: 1.5, reach: 3.2 },
};
const SHUT = 0.7;                                   // seconds a lid takes to shut itself once the ship lifts
const ROLL = 0.005;                                 // how far a lid's outer face rolls over at its edges
const COVE = 0.024;                                 // the turn of the hatch bay's corners, wall to wall and wall to floor

// The colours of the works, beyond the kit's palette.
const TONE = {
  primer: '#7D8A5C',                                // zinc-chromate green, the bay's and the cowl's insides
  liner: '#5E6650',                                 // the same in shadow, the engine bay's lining
  crinkle: '#34373B',                               // the avionics boxes' black crinkle finish
  grey: '#8C9298',                                  // a grey box, the rack's tray
  orange: '#D2742C',                                // the instrumentation boxes (frame 42)
  steel: '#C9CDD0',                                 // the fire walls, clamps, the hinge
  casing: '#8E949A',                                // the engine's compressor casing
  hot: '#9B7E5E',                                   // the hot section, heat-straw tint
  bag: '#3C4A5E',                                   // the holdall's nylon
  net: '#E8E3D2',                                   // the netting's cord
  loom: '#D8D4C8',                                  // wiring sleeved in white (frames 20, 28)
  harness: '#C55A26',                               // the fire-detection loop and the engine harness, orange
  grit: '#3B3E42',                                  // the walk's non-slip strip
};

///////////////
// Surfaces
///////////////

// The bays' own fill (wear.js): the hangar's cool light from above and what its deck throws back,
// which reaches the lids, the walk and the works where the areas' lamps do not.
const SHIP = 'wasp-bays';
const FILL = {
  sky: new THREE.Color('#E2EAF2').multiplyScalar(1.0),
  ground: new THREE.Color('#8E8A80').multiplyScalar(0.55),
  ahead: new THREE.Color('#000000'),
};
const WORN = { ship: SHIP, room: 'room', ahead: 0, scale: 1.8, grime: 0.3, chips: 0, relief: 0.12, spread: 0.2, contrast: 1.2, dirt: '#3A342A', bare: '#A9AFB5', fill: 0.6 };
// Each finish of the works: its photographed set, and how rough and how much a metal it is.
const FINISH = {
  enamel: { rough: 0.45, metal: 0, set: 'plastic', setScale: 0.3, setStrength: [1.5, 2.5, 1.5], mirror: 0.3 },
  primer: { rough: 0.72, metal: 0, set: 'steel', setScale: 0.6, setStrength: [0.45, 1, 0.6], grime: 0.45, chips: 0.006 },
  crinkle: { rough: 0.7, metal: 0, set: 'leather', setScale: 0.16, setStrength: [0.5, 4, 1.5], mirror: 0.2, fill: 0.9 },
  cloth: { rough: 0.85, metal: 0, set: 'canvas', setScale: 0.12, setStrength: [0.8, 2, 1], grime: 0.4 },
  metal: { rough: 0.38, metal: 0.55, set: 'metal', setScale: 0.25, setStrength: [1.5, 2, 1.5], mirror: 0.6, grime: 0.5, fill: 0.3 },
};
// The pictures' own: the lids' white and yellow paint, their primer insides, the walk's lines.
const PAINTED = {
  lid: { set: 'plastic', setScale: 0.5, setStrength: [1.5, 1.6, 1.2], grime: 0.16, chips: 0.004, mirror: 0.2, fill: 1.5 },
  inside: { ...FINISH.primer, fill: 0.7 },
  line: { set: 'grit', setScale: 0.4, setStrength: [0.7, 1, 0.6], grime: 0.45, chips: 0.02, bare: '#3B3E42', fill: 1 },
  card: { set: 'plastic', setScale: 0.3, setStrength: [1, 1.5, 1], grime: 0.22, fill: 0.9 },
  net: { set: 'canvas', setScale: 0.05, setStrength: [0.6, 1, 1], grime: 0.35 },
};
// The shade under the lids (shade.js), its cells and reach cut to spaces a forearm deep.
const CREASE = { cell: 0.022, reach: 0.18, near: 0.025, wide: 0.09, strength: 0.8, spread: 0.6, floor: 0.2, direct: 0.7 };
const worn = (material, how) => wear(material, { ...WORN, ...how });

// A colour in one of the finishes: `grain` tells a bake which of its materials takes the piece.
function coat(color, grain) {
  const { rough, metal } = FINISH[grain];
  const material = std(color, { rough, metal, flat: false });
  material.userData.grain = grain;
  return material;
}

///////////////
// Shapes
///////////////

const ALONG = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();

// The top of the pod's skin at x across and z along, found from the flank's half-width.
function deckY(x, z) {
  const { cy, up } = section(z);
  let lo = cy;
  let hi = cy + up;
  for (let i = 0; i < 28; i += 1) {
    const mid = (lo + hi) / 2;
    if (flank(z, mid) > Math.abs(x)) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// A point on the deck at x, z, `lift` metres out along the skin's normal.
function onDeck(x, z, lift = 0) {
  const e = 0.01;
  const dx = (deckY(x + e, z) - deckY(x - e, z)) / (2 * e);
  const dz = (deckY(x, z + e) - deckY(x, z - e)) / (2 * e);
  tmp.set(-dx, 1, -dz).normalize();
  return [x + tmp.x * lift, deckY(x, z) + tmp.y * lift, z + tmp.z * lift];
}

// The turn round the pod (as kit.skin counts it, 0 at the top) where its top skin is `x` out from
// the middle, and where it is at height y.
const turnAt = (z, x) => Math.asin(Math.min(1, (x / section(z).hw) ** (SQUARE / 2)));
const turnAtY = (z, y) => {
  const { cy, up } = section(z);
  return Math.acos(Math.min(1, Math.max(0, (y - cy) / up) ** (SQUARE / 2)));
};

// A point of the port nacelle `a` radians round from its top toward its inboard side, `r` from its
// middle line, at z.
const round = (a, r, z) => [POD.x - r * Math.sin(a), POD.y + r * Math.cos(a), z];

// A sheet through rows of points (rows[j][i]), its faces turned toward `toward(point)`, with
// texture coordinates running 0 to 1 along each row (u) and from row to row (v), or as `us` and `vs`
// give them. Smooth all over, or with `crease` (radians) smooth only where its faces turn less.
function sheet(rows, toward, crease = 0, us = null, vs = null) {
  const nu = rows[0].length;
  const nv = rows.length;
  const position = [];
  const uv = [];
  rows.forEach((row, j) => row.forEach((p, i) => {
    position.push(...p);
    uv.push(us?.[i] ?? i / (nu - 1), vs?.[j] ?? j / (nv - 1));
  }));
  const index = [];
  for (let j = 0; j < nv - 1; j += 1) {
    for (let i = 0; i < nu - 1; i += 1) {
      const a = j * nu + i;
      index.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu);
    }
  }
  // Turn the faces round when, taken together, they look away from where they should: any one of
  // them, on a rolled edge, may lean the other way.
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let facing = 0;
  for (let k = 0; k < index.length; k += 3) {
    a.fromArray(position, index[k] * 3);
    b.fromArray(position, index[k + 1] * 3).sub(a);
    c.fromArray(position, index[k + 2] * 3).sub(a);
    facing += b.cross(c).dot(tmp.set(...toward(a.toArray())));
  }
  if (facing < 0) {
    for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  if (crease) return smoothed(geometry, crease);
  geometry.computeVertexNormals();
  return geometry;
}

// A grid of rows from at(u, v), u and v running 0 to 1 in nu and nv steps.
const grid = (at, nu, nv) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (__, i) => at(i / nu, j / nv)));

// Shares of a face `long` metres across, 0 to 1 in n steps, with three more close to each edge where
// it rolls over by ROLL, and how far down the roll is at a share.
function shares(n, long) {
  const r = ROLL / long;
  const near = [0, 0.3, 1].map((k) => k * r);
  const flat = Array.from({ length: n - 1 }, (_, k) => (k + 1) / n);
  return [...near, ...flat, ...near.map((k) => 1 - k).reverse()];
}
const rolled = (share, long) => {
  const k = Math.max(0, 1 - (Math.min(share, 1 - share) * long) / ROLL);
  return ROLL * (1 - Math.sqrt(Math.max(0, 1 - k * k)));
};

// A box with eased edges, put where rig.js's box() would be.
function block(parent, w, h, d, material, x, y, z, radius = 0.3 * Math.min(w, h, d), steps = 1) {
  return put(parent, roundedBox(w, h, d, Math.min(radius, 0.012), steps), material, [x, y, z]);
}

// A turned piece standing along y, `top` and `bottom` its radii, its rims eased.
function drum(parent, top, bottom, h, material, x, y, z, sides = Math.round(clamp(bottom * 900, 12, 24))) {
  const c = Math.min(0.0035, h * 0.25, Math.min(top, bottom) * 0.3);
  const profile = [[0, -h / 2], [bottom - c, -h / 2], [bottom, c - h / 2], [top, h / 2 - c], [top - c, h / 2], [0, h / 2]];
  return put(parent, smoothed(new THREE.LatheGeometry(profile.map(([r, y0]) => new THREE.Vector2(r, y0)), sides), 0.9), material, [x, y, z]);
}

// The materials a bake joins its coloured pieces into, one for each finish it uses, their colour
// from the vertices; and one for what is lit, a lamp's own colour and nothing else.
function tinted(how = {}) {
  const made = {};
  for (const [name, finish] of Object.entries(FINISH)) {
    const material = coat('#FFFFFF', name);
    material.vertexColors = true;
    made[name] = worn(material, { ...finish, ...how });
  }
  const lamp = lit('#FFFFFF');
  lamp.vertexColors = true;
  return { ...made, matte: made.enamel, lit: lamp };
}

// Take the faces of no area out of a geometry of loose triangles: a turned piece has a ring of them
// at its middle.
function trim(piece) {
  const at = piece.attributes.position.array;
  const [ab, ac] = [new THREE.Vector3(), new THREE.Vector3()];
  const kept = [];
  for (let i = 0; i < at.length; i += 9) {
    ab.set(at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]);
    ac.set(at[i + 6] - at[i], at[i + 7] - at[i + 1], at[i + 8] - at[i + 2]);
    if (ab.cross(ac).lengthSq() > 1e-18) kept.push(i / 3);
  }
  if (kept.length * 9 === at.length) return;
  for (const [name, { array, itemSize }] of Object.entries(piece.attributes)) {
    const left = new Float32Array(kept.length * 3 * itemSize);
    kept.forEach((from, k) => left.set(array.subarray(from * itemSize, (from + 3) * itemSize), k * 3 * itemSize));
    piece.setAttribute(name, new THREE.BufferAttribute(left, itemSize));
  }
}

// Static pieces built into a loose group, joined into one mesh for each material they use and
// put into `parent`: a space of many small parts stays at a few draw calls.
//
// With `tint` (from tinted()) every piece whose material carries no picture is joined into the mesh
// of its finish with its colour written into the vertices, so a space of many colours is one draw
// call a finish and the pictures one each.
function bake(loose, parent, tint = null) {
  loose.updateMatrixWorld(true);
  const lots = new Map();
  loose.traverse((child) => {
    if (!child.isMesh) return;
    const piece = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()).applyMatrix4(child.matrixWorld);
    if (!piece.attributes.normal) piece.computeVertexNormals();
    trim(piece);
    let key = child.material;
    if (tint && !key.map) {
      const rgb = child.material.color;
      const n = piece.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let k = 0; k < n; k += 1) rgb.toArray(colors, k * 3);
      piece.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      key = child.material.isMeshBasicMaterial ? tint.lit : tint[child.material.userData.grain] ?? (child.material.metalness > 0.25 ? tint.metal : tint.matte);
    }
    if (!lots.has(key)) lots.set(key, []);
    lots.get(key).push(piece);
    child.geometry.dispose();
  });
  const made = [];
  for (const [material, pieces] of lots) {
    const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
    const mapped = pieces.every((piece) => piece.attributes.uv);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = mapped ? new Float32Array(count * 2) : null;
    const colors = pieces.every((piece) => piece.attributes.color) ? new Float32Array(count * 3) : null;
    let at = 0;
    for (const piece of pieces) {
      position.set(piece.attributes.position.array, at * 3);
      normal.set(piece.attributes.normal.array, at * 3);
      if (uv) uv.set(piece.attributes.uv.array, at * 2);
      if (colors) colors.set(piece.attributes.color.array, at * 3);
      at += piece.attributes.position.count;
      piece.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = loose.renderOrder;
    parent.add(mesh);
    made.push(mesh);
  }
  return made;
}

// A mesh of a geometry and material put into a group, placed and turned.
function put(parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}

// A group to hang a lid on, whose own z runs along the hinge line from a to b, and the leaf inside
// it that turns about that line. `into` puts a point of the hull into the leaf's frame, `toward` a
// direction.
function hingeLine(parent, a, b) {
  const pivot = new THREE.Group();
  pivot.position.set(...a).lerp(new THREE.Vector3(...b), 0.5);
  pivot.quaternion.setFromUnitVectors(ALONG, new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize());
  parent.add(pivot);
  pivot.updateMatrix();
  const back = pivot.matrix.clone().invert();
  const unturn = pivot.quaternion.clone().invert();
  const leaf = new THREE.Group();
  pivot.add(leaf);
  const into = (p) => new THREE.Vector3(...p).applyMatrix4(back).toArray();
  const toward = (d) => new THREE.Vector3(...d).applyQuaternion(unturn).toArray();
  return { pivot, leaf, into, toward };
}

// A strut's rod, a mesh one metre long along +z with its middle at its origin, stretched from a
// foot point to a head object, both in `frame`'s coordinates.
const tip = new THREE.Vector3();
function stretch(strut, frame) {
  strut.head.updateWorldMatrix(true, false);
  tip.setFromMatrixPosition(strut.head.matrixWorld);
  frame.updateWorldMatrix(true, false);
  frame.worldToLocal(tip);
  const from = new THREE.Vector3(...strut.foot);
  const long = Math.max(0.01, from.distanceTo(tip));
  strut.rod.position.copy(from).lerp(tip, 0.5);
  strut.rod.quaternion.setFromUnitVectors(ALONG, tip.sub(from).normalize());
  strut.rod.scale.set(1, 1, long);
}

// A gas strut, one metre long along z: its cylinder at the foot end and the thinner ram.
function strutRod(material, r = 0.009) {
  const loose = new THREE.Group();
  put(loose, new THREE.CylinderGeometry(r, r, 0.55, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.22), material);
  put(loose, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.5, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.25), material);
  const holder = new THREE.Group();
  return bake(loose, holder)[0];
}

///////////////
// Pictures
///////////////

// Draw into a canvas turned a quarter, so that what is drawn runs down its height (a lid read from
// beside it, its far edge up).
function turned(pen, w, h, draw) {
  pen.save();
  pen.translate(w, 0);
  pen.rotate(Math.PI / 2);
  draw(pen, h, w);
  pen.restore();
}

// A quarter-turn fastener: a ring with its slot.
function fastener(pen, x, y, r) {
  pen.fillStyle = '#9EA2A6';
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#3A3D40';
  pen.lineWidth = Math.max(1, r * 0.28);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(x - r * 0.6, y - r * 0.3);
  pen.lineTo(x + r * 0.6, y + r * 0.3);
  pen.stroke();
}

// A row of rivets, `gap` pixels apart, along a line.
function rivets(pen, x0, y0, x1, y1, gap, r, color = 'rgba(40, 44, 40, 0.55)') {
  const long = Math.hypot(x1 - x0, y1 - y0);
  pen.fillStyle = color;
  for (let s = 0; s <= long; s += gap) {
    pen.beginPath();
    pen.arc(x0 + ((x1 - x0) * s) / long, y0 + ((y1 - y0) * s) / long, r, 0, Math.PI * 2);
    pen.fill();
  }
}

// Words fitted to a width, never past it.
function words(pen, string, x, y, maxWidth, size, color, align = 'center', weight = 700) {
  const font = fitFont(pen, string, maxWidth, Math.round(size), FACE, weight, 1);
  text(pen, string, x, y, { font, color, align, base: 'middle' });
}

// The hatch lid's outer face, white like the hull: its edge line, the quarter-turn fasteners along
// its port, forward and aft edges, the push latch, and its stencil read from the walk.
function lidOutside(pen, w, h) {
  pen.fillStyle = PAL.hull;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30, 32, 36, 0.55)';
  pen.lineWidth = Math.max(2, w * 0.012);
  pen.strokeRect(w * 0.02, w * 0.02, w - w * 0.04, h - w * 0.04);
  const r = w * 0.03;
  for (const f of [0.2, 0.5, 0.8]) fastener(pen, w * f, h * 0.06, r);
  for (const f of [0.2, 0.5, 0.8]) fastener(pen, w * f, h * 0.94, r);
  for (const f of [0.25, 0.75]) fastener(pen, w * 0.06, h * f, r);
  pen.fillStyle = '#2A2E34';
  pen.fillRect(w * 0.03, h * 0.44, w * 0.07, h * 0.12);
  pen.fillStyle = '#C8CCD0';
  pen.fillRect(w * 0.045, h * 0.46, w * 0.04, h * 0.08);
  turned(pen, w, h, (p, tw, th) => {
    words(p, 'AVIONICS  BAGGAGE', tw / 2, th * 0.42, tw * 0.62, th * 0.085, PAL.ink);
    words(p, '10 KG MAX  -  NO STEP', tw / 2, th * 0.56, tw * 0.5, th * 0.06, PAL.ink, 'center', 600);
  });
}

// The lid's inner face: primer green, a stiffener cross, rivets and the instruction placard.
function lidInside(pen, w, h) {
  pen.fillStyle = TONE.primer;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.14)';
  pen.fillRect(w * 0.47, 0, w * 0.06, h);
  pen.fillRect(0, h * 0.47, w, h * 0.06);
  for (const f of [0.04, 0.96]) {
    rivets(pen, w * f, h * 0.04, w * f, h * 0.96, 14, 2.2);
    rivets(pen, w * 0.04, h * f, w * 0.96, h * f, 14, 2.2);
  }
  turned(pen, w, h, (p, tw, th) => {
    const [x, y, pw, ph] = [tw * 0.14, th * 0.12, tw * 0.72, th * 0.3];
    p.fillStyle = '#ECE8DA';
    p.fillRect(x, y, pw, ph);
    p.strokeStyle = PAL.ink;
    p.lineWidth = 2;
    p.strokeRect(x + 3, y + 3, pw - 6, ph - 6);
    words(p, 'AVIONICS / BAGGAGE BAY', tw / 2, y + ph * 0.26, pw * 0.86, ph * 0.2, PAL.ink);
    words(p, 'MAX LOAD 10 KG  -  SECURE NET', tw / 2, y + ph * 0.56, pw * 0.86, ph * 0.15, PAL.ink, 'center', 600);
    words(p, 'LATCH ALL FASTENERS BEFORE FLIGHT', tw / 2, y + ph * 0.8, pw * 0.86, ph * 0.15, PAL.red, 'center', 600);
  });
}

// The cowl's outer face, the Wasp's yellow: its panel line, rivet rows, two toggle latches on its
// lower edge, the oil door and its NO STEP, read from the walk.
function cowlOutside(pen, w, h) {
  pen.fillStyle = PAL.accent;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(40, 30, 0, 0.5)';
  pen.lineWidth = Math.max(2, h * 0.018);
  pen.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h - h * 0.04);
  rivets(pen, w * 0.02, h * 0.05, w * 0.98, h * 0.05, h * 0.07, h * 0.01, 'rgba(60, 45, 0, 0.5)');
  rivets(pen, w * 0.02, h * 0.95, w * 0.98, h * 0.95, h * 0.07, h * 0.01, 'rgba(60, 45, 0, 0.5)');
  for (const f of [0.28, 0.72]) {
    const x = w * f;
    pen.fillStyle = '#2A2E34';
    pen.fillRect(x - w * 0.035, h * 0.84, w * 0.07, h * 0.12);
    pen.fillStyle = '#B9BDC1';
    pen.fillRect(x - w * 0.025, h * 0.87, w * 0.05, h * 0.05);
  }
  const [ox, oy, ow, oh] = [w * 0.06, h * 0.3, w * 0.1, h * 0.36];
  pen.strokeStyle = 'rgba(30, 24, 0, 0.7)';
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.strokeRect(ox, oy, ow, oh);
  words(pen, 'OIL', ox + ow / 2, oy + oh / 2, ow * 0.8, oh * 0.3, PAL.ink);
  const [bx, by, bw, bh] = [w * 0.36, h * 0.16, w * 0.3, h * 0.26];
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = Math.max(2, h * 0.018);
  pen.strokeRect(bx, by, bw, bh);
  words(pen, 'NO STEP', bx + bw / 2, by + bh / 2, bw * 0.84, bh * 0.62, PAL.ink);
  words(pen, 'ENGINE 1  -  PORT', w / 2, h * 0.58, w * 0.36, h * 0.1, PAL.ink, 'center', 600);
}

// The cowl's inner face: primer, stiffeners and the fire-zone placard.
function cowlInside(pen, w, h) {
  pen.fillStyle = TONE.primer;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.15)';
  for (const f of [0.2, 0.5, 0.8]) pen.fillRect(w * f - h * 0.03, 0, h * 0.06, h);
  for (const f of [0.04, 0.96]) rivets(pen, w * 0.02, h * f, w * 0.98, h * f, h * 0.08, h * 0.012);
  const [x, y, pw, ph] = [w * 0.3, h * 0.3, w * 0.4, h * 0.36];
  pen.fillStyle = PAL.red;
  pen.fillRect(x, y, pw, ph);
  words(pen, 'FIRE ZONE', x + pw / 2, y + ph * 0.38, pw * 0.86, ph * 0.34, '#F4F2EC');
  words(pen, 'NO FLAMMABLE STOWAGE', x + pw / 2, y + ph * 0.74, pw * 0.86, ph * 0.18, '#F4F2EC', 'center', 600);
}

// An avionics box's face: crinkle black (or the colour given), two handles, its name plate, a test
// button and two lamps. `bare` leaves out the handles, the button and the lamps, for a face that
// has them as pieces.
function boxFace(name, sub, ground = TONE.crinkle, ink = '#C9CDD2', bare = false) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#6B7076';
    pen.lineWidth = Math.max(2, w * 0.03);
    pen.strokeRect(w * 0.02, w * 0.02, w - w * 0.04, h - w * 0.04);
    for (const x of bare ? [] : [w * 0.09, w * 0.91]) {
      pen.strokeStyle = '#B4B8BC';
      pen.lineWidth = w * 0.035;
      pen.beginPath();
      pen.moveTo(x, h * 0.2);
      pen.lineTo(x, h * 0.8);
      pen.stroke();
    }
    pen.fillStyle = '#D9D6CC';
    pen.fillRect(w * 0.18, h * 0.12, w * 0.64, h * 0.22);
    words(pen, name, w / 2, h * 0.23, w * 0.58, h * 0.15, PAL.ink);
    words(pen, sub, w / 2, h * 0.45, w * 0.62, h * 0.08, ink, 'center', 600);
    if (bare) return;
    for (const [x, color] of [[0.3, '#5BE38A'], [0.45, '#FFB03A']]) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(w * x, h * 0.72, w * 0.045, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = '#8C9196';
    pen.fillRect(w * 0.56, h * 0.66, w * 0.24, h * 0.12);
    words(pen, 'TEST', w * 0.68, h * 0.72, w * 0.2, h * 0.07, PAL.ink);
  };
}

// A placard: pale with a black frame and lines of words.
function placard(lines, ground = '#ECE8DA', ink = PAL.ink) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(1, h * 0.05);
    pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    const row = (h * 0.84) / lines.length;
    lines.forEach((line, i) => words(pen, line, w / 2, h * 0.08 + row * (i + 0.5), w * 0.86, row * 0.66, ink, 'center', i ? 600 : 700));
  };
}

// The netting: off-white cord in diamonds, the edge cord darker, the rest clear.
function netting(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = TONE.net;
  pen.lineWidth = 3;
  const step = w / 9;
  for (let k = -h; k < w + h; k += step) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.strokeStyle = '#6E6A4E';
  pen.lineWidth = 8;
  pen.strokeRect(4, 4, w - 8, h - 8);
}

// Round dials on a dark plate, each with its green arc, scale, needle and name.
function dials(labels) {
  return (pen, w, h) => {
    pen.fillStyle = '#26292D';
    pen.fillRect(0, 0, w, h);
    const r = Math.min(h * 0.42, w / labels.length / 2.3);
    labels.forEach((label, i) => {
      const x = (w * (i + 0.5)) / labels.length;
      const y = h * 0.5;
      pen.fillStyle = '#0E0F11';
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.fill();
      pen.strokeStyle = '#A8ADB2';
      pen.lineWidth = Math.max(1, r * 0.12);
      pen.stroke();
      pen.strokeStyle = '#4FD07A';
      pen.lineWidth = Math.max(1, r * 0.14);
      pen.beginPath();
      pen.arc(x, y, r * 0.72, -2.4, -0.9);
      pen.stroke();
      pen.strokeStyle = '#F2F2EE';
      pen.lineWidth = Math.max(1, r * 0.08);
      for (let k = 0; k <= 8; k += 1) {
        const a = -3.6 + (k / 8) * 4.1;
        pen.beginPath();
        pen.moveTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
        pen.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
        pen.stroke();
      }
      const a = -1.4 + 0.5 * hash(i + 4);
      pen.strokeStyle = '#FFFFFF';
      pen.lineWidth = Math.max(1, r * 0.1);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
      pen.stroke();
      words(pen, label, x, y + r * 0.42, r * 1.1, r * 0.3, '#E6E6E0');
    });
  };
}

// The fire bottle's skin, red with its white band and lettering round it.
function bottleSkin(pen, w, h) {
  pen.fillStyle = PAL.red;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F2EFE6';
  pen.fillRect(0, h * 0.3, w, h * 0.4);
  for (const x of [w * 0.25, w * 0.75]) words(pen, 'FIRE EXT', x, h * 0.42, w * 0.4, h * 0.16, PAL.ink);
  for (const x of [w * 0.25, w * 0.75]) words(pen, 'HALON 1211', x, h * 0.58, w * 0.36, h * 0.11, PAL.ink, 'center', 600);
}

// A material whose colour is a picture: white so the picture shows true, worn as `how` says (none
// for a lid on the hull, which is lit as the hull beside it is).
function painted(w, h, draw, o = {}, how = null) {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.6, metal: o.metal ?? 0, flat: false, side: o.side });
  material.map = canvasTex(w, h, draw);
  return how ? worn(material, how) : material;
}

// A printed card on a flat face, lit by what lights the face: sign()'s place and picture, on paint.
function card(parent, w, h, draw, o = {}, how = PAINTED.card) {
  const ppm = o.ppm ?? 600;
  const geometry = o.round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, h);
  return put(parent, geometry, painted(Math.round(w * ppm), Math.round(h * ppm), draw, { rough: 0.55 }, how), [o.x, o.y, o.z], [0, o.ry ?? 0, 0]);
}

///////////////
// The hatch and the cowl, in the room and on the hull
///////////////

const HX = HATCH.half;
const floorY = (z) => deckY(0, z) - HATCH.deep;

// The hatch's lid on its hinge along the starboard edge (frames 20, 35): an outer face proud of the
// skin, an inner face a lid's thickness under it, and its edges all round. `paint` is { outer,
// inner, edge }. The leaf turns about z to open it (positive lifts it).
function hatchLid(parent, paint, steps = [8, 6], tint = null) {
  const hinge = hingeLine(parent, onDeck(-HX, HATCH.z1, PROUD), onDeck(-HX, HATCH.z0, PROUD));
  const { leaf, into, toward } = hinge;
  const [nu, nv] = steps;
  const along = (v) => HATCH.z0 + v * (HATCH.z1 - HATCH.z0);
  const loose = new THREE.Group();
  // The outer face, u from port to starboard so its picture reads from above nose-up, rolled over
  // at its edges; the inner face, u from starboard to port so its picture reads from below.
  const [us, vs] = [shares(nu, 2 * HX), shares(nv, HATCH.z1 - HATCH.z0)];
  const top = (u, v) => PROUD - Math.max(rolled(u, 2 * HX), rolled(v, HATCH.z1 - HATCH.z0));
  put(loose, sheet(vs.map((v) => us.map((u) => into(onDeck(HX - u * 2 * HX, along(v), top(u, v))))), () => toward([0, 1, 0]), 0, us, vs), paint.outer);
  put(loose, sheet(grid((u, v) => into(onDeck(-HX + u * 2 * HX, along(v), PROUD - LID)), nu, nv), () => toward([0, -1, 0])), paint.inner);
  const ring = [];
  for (let k = 0; k <= nu; k += 1) ring.push([-HX + (k / nu) * 2 * HX, HATCH.z0]);
  for (let k = 1; k <= nv; k += 1) ring.push([HX, along(k / nv)]);
  for (let k = nu - 1; k >= 0; k -= 1) ring.push([-HX + (k / nu) * 2 * HX, HATCH.z1]);
  for (let k = nv - 1; k >= 0; k -= 1) ring.push([-HX, along(k / nv)]);
  const middle = into(onDeck(0, along(0.5), PROUD - LID / 2));
  const edge = sheet([ring.map(([x, z]) => into(onDeck(x, z, PROUD - ROLL))), ring.map(([x, z]) => into(onDeck(x, z, PROUD - LID)))], (p) => [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]], 0.6);
  put(loose, edge, paint.edge);
  if (paint.fastener) {
    // What the picture draws, as pieces: the quarter-turn fasteners, the push latch on the port
    // edge, and the stiffeners across the inner face. `on` lays a piece on the lid, its own y out.
    const on = (mesh, x, z, lift) => {
      mesh.position.set(...into(onDeck(x, z, lift)));
      const [a, b] = [into(onDeck(x, z, 1)), into(onDeck(x, z, 0))];
      mesh.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...a).sub(new THREE.Vector3(...b)).normalize());
    };
    const at = [...[0.2, 0.5, 0.8].flatMap((f) => [[f, 0.06], [f, 0.94]]), [0.06, 0.25], [0.06, 0.75]];
    for (const [u, v] of at) {
      on(drum(loose, 0.0135, 0.0155, 0.005, paint.fastener, 0, 0, 0, 18), HX - u * 2 * HX, along(1 - v), PROUD + 0.0015);
      on(put(loose, new THREE.BoxGeometry(0.019, 0.001, 0.0035).rotateY(0.45), paint.latch), HX - u * 2 * HX, along(1 - v), PROUD + 0.0041);
    }
    on(block(loose, 0.034, 0.008, 0.074, paint.latch, 0, 0, 0, 0.003), HX * 0.86, along(0.5), PROUD + 0.002);
    on(block(loose, 0.02, 0.008, 0.05, paint.fastener, 0, 0, 0, 0.003), HX * 0.86, along(0.5), PROUD + 0.0055);
    const under = (points) => put(loose, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(...into(onDeck(x, z, PROUD - LID))))), 8, 0.011, 8), paint.edge);
    under([-0.92, -0.45, 0, 0.45, 0.92].map((k) => [k * HX, along(0.5)]));
    for (const f of [0.045, 0.955]) under([-0.92, -0.45, 0, 0.45, 0.92].map((k) => [k * HX, along(f)]));
  }
  bake(loose, leaf, tint);
  return hinge;
}

// The bay's walls and floor under the hatch, every face toward its inside (a box seen from within):
// the walls one pressed sheet, square at the skin's edge round the opening and turned at the
// corners below it, coved into the floor.
function bayWalls(steps = 6, turn = 4) {
  const [z0, z1] = [HATCH.z0, HATCH.z1];
  const middle = (z0 + z1) / 2;
  const centre = [0, (deckY(0, middle) + floorY(middle)) / 2, middle];
  const toward = (p) => [centre[0] - p[0], centre[1] - p[1], centre[2] - p[2]];
  // Once round the opening drawn in by `inset`, its corners turned at radius r: [x, z] points.
  const round4 = (inset, r) => {
    const [hx, hz] = [HX - inset, (z1 - z0) / 2 - inset];
    const points = [];
    for (const [k, [sx, sz]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
      for (let i = 0; i <= turn; i += 1) {
        const a = ((k + i / turn) * Math.PI) / 2;
        points.push([sx * (hx - r) + r * Math.cos(a), middle + sz * (hz - r) + r * Math.sin(a)]);
      }
      const [nx, nz] = [[-1, 1], [-1, -1], [1, -1], [1, 1]][k];
      const from = points[points.length - 1];
      const to = [nx * (hx - r) + r * Math.cos(((k + 1) * Math.PI) / 2), middle + nz * (hz - r) + r * Math.sin(((k + 1) * Math.PI) / 2)];
      for (let i = 1; i < steps; i += 1) points.push([from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    }
    return [...points, points[0]];
  };
  const rows = [];
  for (let k = 0; k <= 3; k += 1) {
    const a = (k / 3) * (Math.PI / 2);
    rows.push(round4(COVE * (1 - Math.sin(a)), COVE * Math.sin(a) + 0.0001).map(([x, z]) => [x, floorY(z) + 0.0004 + COVE * (1 - Math.cos(a)), z]));
  }
  rows.push(round4(0, COVE).map(([x, z]) => [x, deckY(x, z) - 0.03, z]), round4(0, 0).map(([x, z]) => onDeck(x, z)));
  const floor = sheet(grid((u, v) => [-HX + u * 2 * HX, floorY(z0 + v * (z1 - z0)), z0 + v * (z1 - z0)], 1, steps), () => [0, 1, 0]);
  return { sides: [sheet(rows, toward, 0.9)], floor };
}

// The cowl over the port nacelle's top and inboard side on its hinge along the top (frames 02, 04):
// the outer face, the inner face, the edges. The leaf turns about z (negative lifts it).
function cowlPanel(parent, paint, steps = [8, 6], tint = null) {
  const hinge = hingeLine(parent, [POD.x, POD.y + SHELL.out, COWL.z0], [POD.x, POD.y + SHELL.out, COWL.z1]);
  const { leaf, into } = hinge;
  const [nu, nv] = steps;
  const loose = new THREE.Group();
  const axis = (p) => {
    const q = into([POD.x, POD.y, 0]);
    return [p[0] - q[0], p[1] - q[1], 0];
  };
  const angle = (v) => COWL.to - v * (COWL.to - COWL.from);
  const along = (u) => COWL.z0 + u * (COWL.z1 - COWL.z0);
  // u along z (aft to fore), v round from the inboard edge to the top: its picture reads from the
  // walk; the inner face the other way along.
  const [wide, high] = [COWL.z1 - COWL.z0, (COWL.to - COWL.from) * SHELL.out];
  const [us, vs] = [shares(nu, wide), shares(nv, high)];
  put(loose, sheet(vs.map((v) => us.map((u) => into(round(angle(v), SHELL.out - Math.max(rolled(u, wide), rolled(v, high)), along(u))))), axis, 0, us, vs), paint.outer);
  put(loose, sheet(grid((u, v) => into(round(angle(v), SHELL.in, along(1 - u))), nu, nv), (p) => axis(p).map((c) => -c)), paint.inner);
  const ring = [];
  for (let k = 0; k <= nv; k += 1) ring.push([angle(1 - k / nv), COWL.z0]);
  for (let k = 1; k <= nu; k += 1) ring.push([COWL.to, along(k / nu)]);
  for (let k = nv - 1; k >= 0; k -= 1) ring.push([angle(1 - k / nv), COWL.z1]);
  const middle = into(round((COWL.from + COWL.to) / 2, (SHELL.out + SHELL.in) / 2, along(0.5)));
  const edge = sheet([ring.map(([a, z]) => into(round(a, SHELL.out - ROLL, z))), ring.map(([a, z]) => into(round(a, SHELL.in, z)))], (p) => [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]], 0.6);
  put(loose, edge, paint.edge);
  if (paint.fastener) {
    // What the picture draws, as pieces: the toggle latches on the lower edge, the oil door's
    // fastener, and the stiffeners round the inner face.
    const on = (mesh, u, v, lift) => {
      const p = into(round(angle(v), SHELL.out + lift, along(u)));
      mesh.position.set(...p);
      mesh.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...axis(p)).normalize());
    };
    for (const u of [0.28, 0.72]) {
      on(block(loose, 0.052, 0.01, 0.1, paint.latch, 0, 0, 0, 0.004), u, 0.1, 0.002);
      on(block(loose, 0.026, 0.01, 0.074, paint.fastener, 0, 0, 0, 0.004), u, 0.1, 0.007);
    }
    on(drum(loose, 0.011, 0.013, 0.005, paint.fastener, 0, 0, 0, 18), 0.145, 0.4, 0.0015);
    for (const u of [0.2, 0.5, 0.8]) put(loose, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.04, 0.27, 0.5, 0.73, 0.96].map((v) => new THREE.Vector3(...into(round(angle(v), SHELL.in, along(u)))))), 12, 0.009, 8), paint.edge);
  }
  bake(loose, leaf, tint);
  return hinge;
}

// The nacelle's lining under the cowl, seen only from within: a tube round the engine and a fire
// wall closing each end, `sides` round.
function nacelleLining(material, wall, sides = 40) {
  const loose = new THREE.Group();
  const rows = [COWL.z0, COWL.z1].map((z) => Array.from({ length: sides + 1 }, (_, k) => round((k / sides) * Math.PI * 2, SHELL.liner, z)));
  put(loose, sheet(rows, (p) => [POD.x - p[0], POD.y - p[1], 0]), material);
  for (const [z, face] of [[COWL.z0, 0], [COWL.z1, Math.PI]]) put(loose, new THREE.RingGeometry(0.2, SHELL.liner + 0.002, sides, 1), wall, [POD.x, POD.y, z], [0, face, 0]);
  return loose;
}

///////////////
// The room
///////////////

// The depth mask: copies of the skin round the bays that hide what lies inside the hull without
// drawing anything over the hull's own picture, each face toward the outside.
function masks(zone) {
  const hide = new THREE.MeshBasicMaterial({ colorWrite: false });
  const loose = new THREE.Group();
  loose.renderOrder = -0.5;
  // The pod from the waist forward to the tub's back wall, the starboard flank round over the top
  // and down the port flank under the strake, the hatch's and the cockpit's openings left out. It
  // stops short of the tub: forward of that the cockpit's own unseen skin hides the room, and a
  // mask there would cut into the panel's corners seen from the seat.
  const stations = [-1.75, -1.6, HATCH.z0, -1.25, -1.05, HATCH.z1, -0.62, OPENING.z0, -0.15];
  const hatchBand = (z0, z1) => z0 >= HATCH.z0 - 1e-6 && z1 <= HATCH.z1 + 1e-6;
  const openBand = (z0, z1) => z0 >= OPENING.z0 - 1e-6 && z1 <= OPENING.z1 + 1e-6;
  const edge = (z) => (z >= OPENING.z0 - 1e-6 ? turnAtY(z, OPENING.sill) : turnAt(z, HX));
  const [na, nb, nc, end] = [4, 4, 9, 0.8 * Math.PI];
  const ring = (z) => {
    const e = edge(z);
    const turns = [];
    for (let k = 0; k <= na; k += 1) turns.push(-Math.PI / 2 + (k / na) * (Math.PI / 2 - e));
    for (let k = 1; k <= nb; k += 1) turns.push(-e + (k / nb) * 2 * e);
    for (let k = 1; k <= nc; k += 1) turns.push(e + (k / nc) * (end - e));
    return turns.map((turn) => skin(z, turn));
  };
  const rings = stations.map(ring);
  const position = [];
  for (let i = 0; i < stations.length - 1; i += 1) {
    const cut = hatchBand(stations[i], stations[i + 1]) || openBand(stations[i], stations[i + 1]);
    for (let j = 0; j < na + nb + nc; j += 1) {
      if (cut && j >= na && j < na + nb) continue;
      const [a, b, c, d] = [rings[i][j], rings[i][j + 1], rings[i + 1][j], rings[i + 1][j + 1]];
      position.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  const pod = new THREE.BufferGeometry();
  pod.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  pod.computeVertexNormals();
  put(loose, pod, hide);
  // The beam's top on the port side, just under the hull's.
  const plan = new THREE.ShapeGeometry(new THREE.Shape(BEAM.plan.map(([x, z]) => new THREE.Vector2(x, -z))));
  put(loose, plan, hide, [0, WALK_Y - 0.003, 0], [-Math.PI / 2, 0, 0]);
  // The port nacelle round the engine, its cowl's opening left out, closed at both ends.
  const sides = 16;
  const zs = [COWL.z0 - 0.12, COWL.z0, COWL.z1, COWL.z1 + 0.12];
  const rows = zs.map((z) => Array.from({ length: sides + 1 }, (_, k) => round((k / sides) * Math.PI * 2, SHELL.mask, z)));
  const quarter = Math.round((sides * (COWL.to - COWL.from)) / (Math.PI * 2));
  const shell = [];
  for (let i = 0; i < zs.length - 1; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      if (i === 1 && k < quarter) continue;
      const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]];
      shell.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute('position', new THREE.Float32BufferAttribute(shell, 3));
  tube.computeVertexNormals();
  put(loose, tube, hide);
  for (const [z, face] of [[zs[0], Math.PI], [zs[3], 0]]) put(loose, new THREE.CircleGeometry(SHELL.mask, sides), hide, [POD.x, POD.y, z], [0, face, 0]);
  return bake(loose, zone);
}

// The walk: the non-slip strip on the strake and the beam's root, out along the beam's top to the
// nacelle, and the yellow and black line along its edges (frames 07, 10, 17).
const STRAKE_PAD = [[0.72, 0.16], [1.0, 0.16], [1.4, -0.26], [1.4, -0.88], [0.82, -1.0], [0.72, -1.0]];
const BEAM_WALK = { from: [1.2, -0.618], to: [3.0, 0.017], half: 0.2 };
const END_PAD = { x: [2.6, 3.02], z: [-0.26, 0.26] };
function walkway(zone) {
  const pad = worn(std(TONE.grit, { rough: 0.9, flat: false }), { set: 'grit', setScale: 0.45, setStrength: [1.3, 1.6, 0.8], grime: 0.35, fill: 0.75 });
  const loose = new THREE.Group();
  const flatShape = (points) => {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))));
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, WALK_Y + PROUD, 0);
    return geometry;
  };
  const [x0, z0] = BEAM_WALK.from;
  const [x1, z1] = BEAM_WALK.to;
  const long = Math.hypot(x1 - x0, z1 - z0);
  const d = [(x1 - x0) / long, (z1 - z0) / long];
  const n = [-d[1], d[0]];
  const side = (p, s) => [p[0] + n[0] * s * BEAM_WALK.half, p[1] + n[1] * s * BEAM_WALK.half];
  const strip = [side(BEAM_WALK.from, -1), side(BEAM_WALK.to, -1), side(BEAM_WALK.to, 1), side(BEAM_WALK.from, 1)];
  const square = [[END_PAD.x[0], END_PAD.z[0]], [END_PAD.x[1], END_PAD.z[0]], [END_PAD.x[1], END_PAD.z[1]], [END_PAD.x[0], END_PAD.z[1]]];
  for (const outline of [STRAKE_PAD, strip, square]) put(loose, flatShape(outline), pad);
  // The edge lines, ribbons of hazard stripes along each outer edge.
  const stripe = painted(256, 32, (pen, w, h) => hazard(pen, w, h, h * 0.9), { rough: 0.7 }, PAINTED.line);
  stripe.map.wrapS = THREE.RepeatWrapping;
  const zAt = (x, s) => {
    const [sx, sz] = side(BEAM_WALK.from, s);
    return sz + ((x - sx) * d[1]) / d[0];
  };
  const lines = [
    [[0.72, 0.16], [1.0, 0.16], [1.4, -0.26], [1.4, zAt(1.4, 1)], [END_PAD.x[0], zAt(END_PAD.x[0], 1)], [END_PAD.x[0], END_PAD.z[1]], [END_PAD.x[1], END_PAD.z[1]]],
    [[0.72, -1.0], [0.82, -1.0], [1.4, -0.88], [1.4, zAt(1.4, -1)], [END_PAD.x[0], zAt(END_PAD.x[0], -1)], [END_PAD.x[0], END_PAD.z[0]], [END_PAD.x[1], END_PAD.z[0]]],
  ];
  const wide = 0.035;
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const [a, b] = [line[i], line[i + 1]];
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (span < 0.01) continue;
      const geometry = new THREE.PlaneGeometry(span + wide, wide);
      const uv = geometry.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) uv.setX(k, uv.getX(k) * (span + wide) * 4);
      geometry.rotateX(-Math.PI / 2);
      put(loose, geometry, stripe, [(a[0] + b[0]) / 2, WALK_Y + PROUD + 0.002, (a[1] + b[1]) / 2], [0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0]);
    }
  }
  bake(loose, zone);
}

// The frame round the hatch's opening on the deck, the piano hinge along its starboard edge, and
// the two catches on its port edge.
function hatchFrame(parent, frame, steel, tint) {
  const loose = new THREE.Group();
  // A moulded rim, once round the opening: up from the skin, over and down again across its width.
  const steps = 5;
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const loop = (w) => {
    const at = corners.map(([sx, sz]) => [sx * (HX + w), sz > 0 ? HATCH.z1 + w : HATCH.z0 - w]);
    const points = [];
    for (let k = 0; k < 4; k += 1) for (let i = 0; i < steps; i += 1) points.push(at[k].map((c, n) => c + ((at[(k + 1) % 4][n] - c) * i) / steps));
    return [...points, points[0]];
  };
  const across = [0, 0.12, 0.35, 0.65, 0.88, 1];
  const rows = across.map((w) => loop(w * RIM).map(([x, z]) => onDeck(x, z, PROUD * 0.4 + 0.0045 * Math.sqrt(Math.max(0, 1 - (2 * w - 1) ** 2)))));
  put(loose, sheet(rows, (p) => {
    const [a, b] = [onDeck(p[0], p[2], 1), onDeck(p[0], p[2], 0)];
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }, 0.9), frame);
  rod(loose, [onDeck(-HX - 0.006, HATCH.z0, PROUD + 0.004), onDeck(-HX - 0.006, HATCH.z1, PROUD + 0.004)], 0.007, steel, false, 14);
  for (const z of [-1.3, -0.95]) block(loose, 0.03, 0.012, 0.05, steel, ...onDeck(HX + RIM * 0.6, z, PROUD + 0.004), 0.004);
  bake(loose, parent, tint);
}

// The bay's works (frames 20, 28, 35, 36): the avionics rack aft with its two boxes facing the walk,
// the fire bottle beside it, the looms along the walls, and the netted baggage space forward.
function bayWorks(parent, paint, tint) {
  const loose = new THREE.Group();
  const { primer, crinkle, grey, steel, red, bag, loom, black, harness } = paint;
  const { sides, floor } = bayWalls(6);
  for (const wall of sides) put(loose, wall, primer);
  put(loose, floor, paint.floor);
  // The rack: a tray on the floor, its rails, and the two boxes on it.
  const rackZ = [-1.42, -1.13];
  const rackY = floorY(-1.28);
  block(loose, 0.34, 0.016, rackZ[1] - rackZ[0], grey, 0.07, rackY + 0.008, (rackZ[0] + rackZ[1]) / 2);
  for (const z of rackZ) block(loose, 0.34, 0.03, 0.014, steel, 0.07, rackY + 0.03, z);
  const boxes = [
    { z: -1.345, name: 'NAV 1', sub: 'NAV / ATTITUDE' },
    { z: -1.205, name: 'DATA', sub: 'FLIGHT RECORDER' },
  ];
  const boxY = (b) => floorY(b.z) + 0.016 + 0.085;
  for (const b of boxes) {
    block(loose, 0.3, 0.17, 0.12, crinkle, 0.07, boxY(b), b.z, 0.009, 2);
    // Its face's handles, test button and lamps, standing off the printed card.
    for (const dz of [-0.049, 0.049]) {
      const bow = [[0.219, -0.052], [0.236, -0.046], [0.236, 0.046], [0.219, 0.052]].map(([x, dy]) => new THREE.Vector3(x, boxY(b) + dy, b.z + dz));
      put(loose, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bow, false, 'centripetal'), 12, 0.0035, 7), steel);
    }
    drum(loose, 0.008, 0.009, 0.008, grey, 0.223, boxY(b) - 0.037, b.z - 0.022, 18).rotation.z = -Math.PI / 2;
    for (const [dz, color] of [[0.024, '#5BE38A'], [0.006, '#FFB03A']]) put(loose, new THREE.SphereGeometry(0.0045, 8, 6), lit(color), [0.222, boxY(b) - 0.037, b.z + dz]);
    for (const dz of [-0.035, 0.035]) drum(loose, 0.014, 0.014, 0.03, black, -0.09, boxY(b) + 0.03, b.z + dz).rotation.z = Math.PI / 2;
    for (const dy of [-0.055, 0.055]) block(loose, 0.012, 0.012, 0.09, steel, 0.226, boxY(b) + dy, b.z);
  }
  // The fire bottle on the starboard side, fore and aft in two straps, its valve and discharge line.
  const fire = { x: -0.19, z: [-1.42, -1.14], r: 0.052 };
  const fy = floorY(-1.28) + fire.r + 0.012;
  put(loose, new THREE.CylinderGeometry(fire.r, fire.r, fire.z[1] - fire.z[0], 28, 1, true), paint.bottle, [fire.x, fy, (fire.z[0] + fire.z[1]) / 2], [Math.PI / 2, 0, 0]);
  for (const [z, way] of [[fire.z[0], -1], [fire.z[1], 1]]) put(loose, new THREE.SphereGeometry(fire.r, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, [fire.x, fy, z], [(way * Math.PI) / 2, 0, 0]);
  for (const z of [-1.37, -1.19]) drum(loose, fire.r + 0.004, fire.r + 0.004, 0.02, black, fire.x, fy, z, 32).rotation.x = Math.PI / 2;
  drum(loose, 0.018, 0.022, 0.05, steel, fire.x, fy + fire.r + 0.02, fire.z[1] - 0.01);
  rod(loose, [[fire.x, fy + fire.r + 0.04, fire.z[1] - 0.01], [fire.x, fy + 0.11, -1.06], [fire.x + 0.02, floorY(-0.95) + 0.03, -0.86]], 0.006, steel, false, 9);
  // The looms: a white bundle along the starboard wall's top and down to the boxes' backs, clamped;
  // the orange fire-detection loop along the port wall.
  const under = (x, z, drop) => [x, deckY(x, z) - drop, z];
  rod(loose, [under(-HX + 0.03, -1.43, 0.06), under(-HX + 0.03, -1.2, 0.06), under(-HX + 0.03, -0.95, 0.06), under(-HX + 0.03, -0.82, 0.07)], 0.014, loom, false, 9);
  for (const z of [-1.33, -1.2]) rod(loose, [under(-HX + 0.03, z, 0.07), [-0.15, rackY + 0.2, z], [-0.1, rackY + 0.13, z + 0.01]], 0.009, loom, false, 9);
  rod(loose, [under(HX - 0.03, -1.43, 0.08), under(HX - 0.03, -1.1, 0.08), under(HX - 0.03, -0.82, 0.09)], 0.008, harness, false, 9);
  for (const z of [-1.38, -1.1, -0.88]) block(loose, 0.02, 0.035, 0.012, steel, -HX + 0.012, deckY(-HX, z) - 0.06, z);
  // The baggage space forward: tie-down rings at its corners and a holdall under the net.
  const holdall = roundedBox(0.38, 0.14, 0.21, 0.062, 3);
  const by = floorY(-0.96) + 0.07;
  put(loose, holdall, bag, [0, by, -0.96]);
  rod(loose, [[-0.07, by + 0.064, -0.96], [-0.045, by + 0.098, -0.96], [0.045, by + 0.098, -0.96], [0.07, by + 0.064, -0.96]], 0.006, black, false, 9);
  for (const [x, z] of [[-0.24, -1.09], [0.24, -1.09], [-0.24, -0.84], [0.24, -0.84]]) put(loose, new THREE.TorusGeometry(0.014, 0.004, 6, 14), steel, [x, floorY(z) + 0.012, z], [Math.PI / 2, 0, 0]);
  // The net, draped over the holdall and hooked at the corners.
  const net = new THREE.PlaneGeometry(0.5, 0.27, 16, 10);
  const pos = net.attributes.position;
  for (let k = 0; k < pos.count; k += 1) {
    const x = pos.getX(k);
    const y = pos.getY(k);
    const lift = Math.sqrt(clamp(Math.min((0.25 - Math.abs(x)) / 0.06, (0.135 - Math.abs(y)) / 0.03)));
    pos.setXYZ(k, x, 0.012 + 0.14 * lift, -y);
  }
  net.computeVertexNormals();
  put(parent, net, paint.net, [0, floorY(-0.96), -0.965]);
  // The placards: the baggage limit on the starboard wall, the bottle's gauge, the boxes' faces.
  card(parent, 0.17, 0.06, placard(['BAGGAGE', '10 KG MAX  -  NET SECURED']), { x: -HX + 0.003, y: floorY(-0.95) + 0.22, z: -0.95, ry: Math.PI / 2, ppm: 700 });
  drum(loose, 0.024, 0.024, 0.02, steel, fire.x + 0.013, fy + fire.r + 0.03, fire.z[1] - 0.04, 28).rotation.z = Math.PI / 2;
  card(parent, 0.042, 0.042, dials(['PSI']), { round: true, x: fire.x + 0.0236, y: fy + fire.r + 0.03, z: fire.z[1] - 0.04, ry: Math.PI / 2, ppm: 900 });
  for (const b of boxes) card(parent, 0.108, 0.158, boxFace(b.name, b.sub, TONE.crinkle, '#C9CDD2', true), { x: 0.2205, y: boxY(b), z: b.z, ry: Math.PI / 2, ppm: 900 });
  return bake(loose, parent, tint);
}

// The engine under the cowl (frames 02, 04, 20, 28): its casing in flanged sections, the hot section
// aft with the fuel manifold round it, the gearbox on the inboard side with its pumps and starter,
// the oil tank, pipes, the harness with its plugs, the igniter box and the fire walls. Only the
// half toward the cowl's opening is built; the rest is never seen.
function engineWorks(parent, paint, tint) {
  const { casing, hot, steel, crinkle, black, harness, loom, red, primer } = paint;
  const loose = new THREE.Group();
  const half = (profile, material) => {
    const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 26, 0.85 * Math.PI, 0.95 * Math.PI);
    geometry.rotateX(Math.PI / 2);
    put(loose, smoothed(geometry, 0.6), material, [POD.x, POD.y, 0]);
  };
  half([[0.2, HOT.z0], [0.25, HOT.z0 + 0.02], [0.25, HOT.z1 - 0.03], [0.272, HOT.z1 - 0.02], [0.272, HOT.z1 + 0.02], [0.24, HOT.z1 + 0.03]], hot);
  half([[0.24, HOT.z1 + 0.03], [0.24, 0.6], [0.258, 0.61], [0.258, 0.64], [0.234, 0.65], [0.234, 0.92], [0.252, 0.93], [0.252, 0.96], [0.226, 0.97], [0.226, COWL.z1 - 0.06], [0.272, COWL.z1 - 0.05], [0.272, COWL.z1 - 0.01]], casing);
  // The bolts round the casing's two middle flanges, over the half that is seen.
  for (const [r, z] of [[0.247, 0.608], [0.242, 0.928]]) {
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 8) * (Math.PI / 2 + 0.3) - 0.15;
      put(loose, new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6), steel, round(a, r + 0.004, z - 0.002), [Math.PI / 2, 0, 0]);
    }
  }
  // The fuel manifold round the hot section.
  put(loose, new THREE.TorusGeometry(0.262, 0.007, 7, 32, Math.PI * 1.1), steel, [POD.x, POD.y, 0.14], [0, 0, Math.PI * 0.45]);
  // The accessory gearbox on the inboard side, its pumps aft and the starter forward.
  const gx = POD.x - 0.268;
  block(loose, 0.05, 0.14, 0.34, crinkle, gx, POD.y - 0.02, 0.84, 0.01, 2);
  block(loose, 0.05, 0.05, 0.3, casing, gx + 0.03, POD.y - 0.11, 0.84, 0.01, 2);
  for (const [dy, r] of [[0.035, 0.026], [-0.05, 0.022]]) drum(loose, r, r, 0.09, steel, gx, POD.y + dy, 0.625).rotation.x = Math.PI / 2;
  drum(loose, 0.04, 0.04, 0.12, primer, gx + 0.005, POD.y + 0.0, 1.08).rotation.x = Math.PI / 2;
  // The oil tank on the upper inboard side, its filler cap yellow.
  const tank = new THREE.SphereGeometry(1, 20, 12);
  tank.scale(0.042, 0.042, 0.11);
  put(loose, tank, casing, [POD.x - 0.2, POD.y + 0.2, 0.48]);
  drum(loose, 0.016, 0.016, 0.025, paint.cap, POD.x - 0.22, POD.y + 0.245, 0.45);
  // The pipes: fuel from the pump up to the manifold, oil from the tank to the gearbox, and a
  // braided hose in from the beam.
  rod(loose, [[gx + 0.01, POD.y - 0.06, 0.58], [gx + 0.02, POD.y - 0.02, 0.4], [POD.x - 0.255, POD.y + 0.06, 0.2], [POD.x - 0.25, POD.y + 0.08, 0.14]], 0.008, steel, false, 9);
  rod(loose, [[POD.x - 0.22, POD.y + 0.17, 0.4], [gx + 0.02, POD.y + 0.1, 0.55], [gx + 0.02, POD.y + 0.07, 0.7]], 0.007, steel, false, 9);
  rod(loose, [[POD.x - 0.29, POD.y + 0.02, COWL.z0 + 0.02], [POD.x - 0.29, POD.y, 0.25], [gx + 0.03, POD.y - 0.08, 0.66]], 0.011, black, false, 9);
  // The harness: the orange fire-detection loop along the casing's top, and a white bundle to the
  // gearbox with its plugs; the igniter box on top and its two leads.
  rod(loose, [[POD.x - 0.12, POD.y + 0.235, COWL.z0 + 0.03], [POD.x - 0.16, POD.y + 0.205, 0.4], [POD.x - 0.14, POD.y + 0.2, 0.8], [POD.x - 0.1, POD.y + 0.215, COWL.z1 - 0.08]], 0.007, harness, false, 9);
  rod(loose, [[POD.x - 0.27, POD.y + 0.12, COWL.z0 + 0.03], [POD.x - 0.26, POD.y + 0.13, 0.35], [gx + 0.035, POD.y + 0.08, 0.9], [gx + 0.04, POD.y + 0.06, 1.0]], 0.012, loom, false, 9);
  for (const [x, y, z] of [[POD.x - 0.26, POD.y + 0.125, 0.36], [gx + 0.03, POD.y + 0.075, 0.95]]) drum(loose, 0.018, 0.018, 0.04, black, x, y, z).rotation.x = Math.PI / 2;
  block(loose, 0.08, 0.05, 0.12, crinkle, POD.x - 0.08, POD.y + 0.262, 0.05);
  for (const dx of [-0.02, 0.02]) rod(loose, [[POD.x - 0.08 + dx, POD.y + 0.262, -0.01], [POD.x - 0.08 + dx * 2, POD.y + 0.25, -0.08], [POD.x - 0.12 + dx, POD.y + 0.24, -0.12]], 0.005, loom, false, 9);
  // Two mounts from the nacelle's frame to the casing.
  for (const z of [0.42, 1.12]) bar(loose, round(0.95, SHELL.liner - 0.005, z), round(0.95, 0.24, z), 0.02, steel);
  // The fire walls' red rims.
  for (const z of [COWL.z0 + 0.008, COWL.z1 - 0.008]) put(loose, new THREE.TorusGeometry(SHELL.liner - 0.004, 0.006, 6, 36), red, [POD.x, POD.y, z]);
  return bake(loose, parent, tint);
}

export function build({ zones }) {
  const zone = zones.bays;
  palette(SHIP, FILL);
  const envelope = new THREE.Mesh(new THREE.IcosahedronGeometry(ENVELOPE.r, ENVELOPE.detail), basic('#000000'));
  envelope.position.set(...ENVELOPE.at);
  envelope.userData.outside = 'window';
  zone.add(envelope);
  masks(zone);
  walkway(zone);
  const paint = {
    primer: coat(TONE.primer, 'primer'),
    floor: coat(TONE.liner, 'primer'),
    crinkle: coat(TONE.crinkle, 'crinkle'),
    grey: coat(TONE.grey, 'metal'),
    steel: coat(TONE.steel, 'metal'),
    red: coat(PAL.red, 'enamel'),
    black: coat(PAL.black, 'crinkle'),
    bag: coat(TONE.bag, 'cloth'),
    loom: coat(TONE.loom, 'cloth'),
    harness: coat(TONE.harness, 'cloth'),
    casing: coat(TONE.casing, 'metal'),
    hot: coat(TONE.hot, 'metal'),
    cap: coat(PAL.accent, 'enamel'),
    bottle: painted(256, 96, bottleSkin, { rough: 0.45 }, PAINTED.card),
    net: Object.assign(painted(256, 160, netting, { rough: 0.9, side: THREE.DoubleSide }, PAINTED.net), { alphaTest: 0.4 }),
  };
  // The latches' dark plates, the fasteners' metal and the stiffeners, which only the room's lids carry.
  const fittings = { edge: coat(TONE.primer, 'primer'), latch: coat(PAL.dark, 'enamel'), fastener: paint.steel };
  // The stays' own steel, no picture and no vertex colours.
  const ram = worn(coat(TONE.steel, 'metal'), FINISH.metal);

  // ---- the wing walk: the avionics and baggage hatch, its frame, the bay under it, its stay ----
  const tint = tinted();
  hatchFrame(zone, coat('#5C626A', 'metal'), paint.steel, tint);
  const lid = hatchLid(zone, {
    outer: painted(480, 560, lidOutside, { rough: 0.45 }, PAINTED.lid),
    inner: painted(480, 560, lidInside, { rough: 0.75 }, PAINTED.inside),
    ...fittings,
  }, [12, 8], tint);
  lid.leaf.name = 'wasp-hatch';
  const bay = new THREE.Group();
  zone.add(bay);
  bayWorks(bay, paint, tinted());
  occlude(bay, CREASE);
  const stayHead = new THREE.Object3D();
  stayHead.position.set(...lid.into(onDeck(STAY.head[0], STAY.head[2], STAY.head[1])));
  lid.leaf.add(stayHead);
  const stay = { rod: strutRod(ram), foot: onDeck(STAY.foot[0], STAY.foot[2], STAY.foot[1]), head: stayHead };
  zone.add(stay.rod);

  // ---- the port engine: its cowl, the engine under it in its lining, the cowl's stay ----
  const cowl = cowlPanel(zone, {
    outer: painted(900, 450, cowlOutside, { rough: 0.45 }, PAINTED.lid),
    inner: painted(600, 300, cowlInside, { rough: 0.75 }, PAINTED.inside),
    ...fittings,
  }, [6, 20], tint);
  cowl.leaf.name = 'wasp-cowl';
  const engine = new THREE.Group();
  zone.add(engine);
  const under = tinted();
  bake(nacelleLining(paint.floor, paint.steel), engine, under);
  engineWorks(engine, paint, under);
  card(engine, 0.15, 0.055, placard(['ENGINE 1  -  PORT', 'OIL: TURBINE TYPE II']), { x: POD.x - 0.268 - 0.027, y: POD.y - 0.02, z: 0.84, ry: -Math.PI / 2, ppm: 700 });
  occlude(engine, CREASE);
  const prop = new THREE.Object3D();
  prop.position.set(...cowl.into(round(COWL.to - 0.25, SHELL.in, (COWL.z0 + COWL.z1) / 2)));
  cowl.leaf.add(prop);
  const cowlStay = { rod: strutRod(ram, 0.008), foot: round(1.75, SHELL.liner - 0.01, (COWL.z0 + COWL.z1) / 2), head: prop };
  zone.add(cowlStay.rod);

  // ---- the lamps, one for each area ----
  const lamps = {};
  for (const [name, lamp] of Object.entries(LAMP)) {
    const light = new THREE.PointLight(lamp.color, lamp.rest, lamp.reach, 1.5);
    light.position.set(...lamp.at);
    zone.add(light);
    lamps[name] = light;
  }

  const own = {
    zone,
    hatch: { open: 0, target: false, click: 0, leaf: lid.leaf, works: bay, stay, lamp: lamps.wingwalk, glow: LAMP.wingwalk, swing: HATCH.open },
    cowl: { open: 0, target: false, click: 0, leaf: cowl.leaf, works: engine, stay: cowlStay, lamp: lamps.nacelle, glow: LAMP.nacelle, swing: -COWL.open },
    docked: true,
    last: null,
  };
  pose(own.hatch, zone);
  pose(own.cowl, zone);
  return own;
}

// A lid where its open state puts it: the leaf turned, the works under it shown while it is not
// shut, its stay stretched, its area's lamp brighter.
function pose(part, zone) {
  if (!part?.leaf) return;
  const k = ease(0, 1, part.open);
  part.leaf.rotation.z = part.swing * k;
  part.works.visible = part.open > 0.002;
  part.stay.rod.visible = part.open > 0.05;
  if (part.stay.rod.visible) stretch(part.stay, zone);
  part.lamp.intensity = part.glow.rest + (part.glow.open - part.glow.rest) * k;
}

// A click flips which way a lid is going, or sends it shut when opening is refused; `p` moves it.
function toggle(state, part, p, allowed) {
  if (state && state.count !== part.click) {
    part.click = state.count;
    part.target = allowed ? !part.target : false;
  }
  const e = clamp(p);
  part.open = part.target ? Math.max(part.open, e) : Math.min(part.open, 1 - e);
}

export const controls = [
  {
    id: 'wasp-hatch',
    part: 'wasp-hatch',
    kind: 'door',
    label: 'Avionics and baggage hatch: open or shut',
    seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.hatch) return;
      toggle(state, own.hatch, p, own.docked !== false);
      pose(own.hatch, own.zone);
    },
  },
  {
    id: 'wasp-cowl',
    part: 'wasp-cowl',
    kind: 'panel',
    label: 'Port engine cowl: lift or lower',
    seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.cowl) return;
      toggle(state, own.cowl, p, own.docked !== false);
      pose(own.cowl, own.zone);
    },
  },
];

// Every frame aboard: off the berth both lids shut themselves and stay shut.
export function idle(t, own, drive = {}) {
  if (!own?.hatch) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.docked = (drive.phase ?? 'docked') === 'docked';
  if (own.docked) return;
  for (const part of [own.hatch, own.cowl]) {
    part.target = false;
    if (part.open > 0) {
      part.open = Math.max(0, part.open - dt / SHUT);
      pose(part, own.zone);
    }
  }
}

export function cockpit() {
  return {};
}

///////////////
// The hull
///////////////

// The nose bay seen through the chin window from the deck (frames 20, 42), everything at the
// window's height and facing out through it: the bare-metal lining, the nose leg's well housing
// down the middle, a tray each side carrying a black avionics box aft and an orange instrumentation
// box forward of it, their faces to the glass; ahead of the well the instrument camera on its post
// looking forward at a plate of dials; the frame tubes, the white looms along the trays and the
// orange harness. The bays' fill lights the works, so they read through the tint.
function noseBay(g, paint, tint) {
  const loose = new THREE.Group();
  const z0 = NOSE_WINDOW.z0 - 0.08;
  const z1 = NOSE_WINDOW.z1 + 0.06;
  const stations = [z0, (z0 + z1) / 2 - 0.1, (z0 + z1) / 2 + 0.12, z1];
  const sides = 28;
  const rows = stations.map((z) => {
    const { cy } = section(z);
    return Array.from({ length: sides + 1 }, (_, k) => {
      const p = skin(z, (k / sides) * Math.PI * 2);
      return [p[0] * 0.92, cy + (p[1] - cy) * 0.92, z];
    });
  });
  put(loose, sheet(rows, (p) => [-p[0], section(p[2]).cy - p[1], 0]), paint.lining);
  for (const [ring, z, s] of [[rows[0], z0, 1], [rows[rows.length - 1], z1, -1]]) {
    const { cy } = section(z);
    const fan = [];
    for (let k = 0; k < sides; k += 1) fan.push(0, cy, z, ...ring[k], ...ring[k + 1]);
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3));
    cap.computeVertexNormals();
    if (cap.attributes.normal.getZ(0) * s < 0) {
      const a = cap.attributes.position.array;
      for (let k = 0; k < a.length; k += 9) for (let c = 0; c < 3; c += 1) [a[k + 3 + c], a[k + 6 + c]] = [a[k + 6 + c], a[k + 3 + c]];
      cap.computeVertexNormals();
    }
    put(loose, cap, paint.lining);
  }
  const floor = NOSE_WINDOW.y0 - 0.005;  // the trays' top, just under the glass's lower edge
  const head = NOSE_WINDOW.y1 + 0.02;    // the frame's top rail, just over its upper edge
  // The nose leg's well housing down the middle, from the bay's back wall to just short of the dials.
  block(loose, 0.2, 0.2, 0.44, paint.grey, 0, floor - 0.04, 2.2);
  // A tray each side and the two boxes on it; the boxes' faces are pictures toward the glass.
  const boxes = [
    { z: [2.06, 2.22], x: [0.11, 0.29], h: 0.15, material: paint.crinkle, face: boxFace('NAV 2', 'ATTITUDE REF') },
    { z: [2.24, 2.4], x: [0.11, 0.25], h: 0.13, material: paint.orange, face: boxFace('PCM', 'DATA ENCODER', TONE.orange, PAL.ink) },
  ];
  for (const s of [-1, 1]) {
    block(loose, 0.2, 0.012, 0.36, paint.steel, s * 0.205, floor - 0.006, 2.23);
    for (const b of boxes) {
      const [w, d] = [b.x[1] - b.x[0], b.z[1] - b.z[0]];
      const mx = s * (b.x[0] + b.x[1]) / 2;
      block(loose, w, b.h, d, b.material, mx, floor + b.h / 2, (b.z[0] + b.z[1]) / 2);
      card(g, d * 0.9, b.h * 0.86, b.face, { x: s * (b.x[1] + 0.002), y: floor + b.h / 2, z: (b.z[0] + b.z[1]) / 2, ry: s * Math.PI / 2, ppm: 900 });
    }
    // The frame: two posts each side and the top rail between them.
    for (const [z, x] of [[2.04, 0.315], [2.44, 0.255]]) drum(loose, 0.008, 0.008, head - floor + 0.04, paint.steel, s * x, (head + floor) / 2, z);
    drum(loose, 0.008, 0.008, 0.42, paint.steel, s * 0.28, head, 2.24).rotation.x = Math.PI / 2;
    // The white loom along the tray's outer edge, up the forward post; the orange harness across the boxes' tops.
    rod(loose, [[s * 0.3, floor + 0.012, 2.0], [s * 0.285, floor + 0.02, 2.36], [s * 0.22, head - 0.01, 2.47]], 0.01, paint.loom, false, 9);
    rod(loose, [[s * 0.2, floor + 0.165, 2.08], [s * 0.08, floor + 0.15, 2.43]], 0.006, paint.harness, false, 9);
  }
  // Ahead of the well: the camera on its post, looking forward at the dials' plate, which stands
  // across the bay with a face toward each window.
  block(loose, 0.05, 0.055, 0.08, paint.crinkle, 0, head - 0.03, 2.44);
  drum(loose, 0.018, 0.022, 0.035, paint.steel, 0, head - 0.03, 2.495).rotation.x = Math.PI / 2;
  drum(loose, 0.01, 0.01, head - floor - 0.05, paint.steel, 0, (head + floor) / 2 - 0.05, 2.44);
  block(loose, 0.012, 0.11, 0.17, paint.crinkle, 0, floor + 0.09, 2.6);
  for (const s of [-1, 1]) sign(g, 0.15, 0.09, dials(['ALT', 'IAS', 'G']), { x: s * 0.0065, y: floor + 0.09, z: 2.6, ry: s * Math.PI / 2, ppm: 900 });
  // The boxes' lamps, lit.
  for (const s of [-1, 1]) {
    for (const [z, y, color] of [[2.1, 0.03, PAL.lit.green], [2.13, 0.03, PAL.lit.amber], [2.27, 0.025, PAL.lit.red]]) put(loose, new THREE.BoxGeometry(0.003, 0.01, 0.014), lit(color), [s * (z > 2.23 ? 0.2525 : 0.2925), floor + y, z]);
  }
  return bake(loose, g, tint);
}

// The hatch's bay as the hull shows it with the lid up: its walls and floor and the rack's boxes.
function hullBay(loose, material, crinkle) {
  const { sides, floor } = bayWalls(4);
  for (const wall of sides) put(loose, wall, material);
  put(loose, floor, material);
  block(loose, 0.3, 0.17, 0.26, crinkle, 0.07, floorY(-1.28) + 0.1, -1.28);
}

// The engine bay as the hull shows it with the cowl up: its lining, a plain casing and the gearbox.
function hullEngine(loose, lining, casing, crinkle) {
  loose.add(nacelleLining(lining, lining, 12));
  const geometry = new THREE.LatheGeometry([[0.24, COWL.z0], [0.25, COWL.z0 + 0.03], [0.25, 0.3], [0.235, 0.32], [0.235, COWL.z1 - 0.05], [0.27, COWL.z1 - 0.02]].map(([r, z]) => new THREE.Vector2(r, z)), 8, 0.85 * Math.PI, 0.95 * Math.PI);
  geometry.rotateX(Math.PI / 2);
  put(loose, geometry, casing, [POD.x, POD.y, 0]);
  block(loose, 0.05, 0.14, 0.32, crinkle, POD.x - 0.268, POD.y - 0.02, 0.84);
}

export function outside(g, m) {
  const plate = std(PAL.plate, { rough: 0.6 });
  const primer = std(TONE.primer, { rough: 0.8 });
  const crinkle = std(TONE.crinkle, { rough: 0.85 });
  // The hatch's lid on the hull, white like the deck round it, and the bay under it.
  // The pieces coloured are joined: the lid and cowl each into a picture and one plain mesh, the
  // works under them into one, the nose bay's into one for each finish.
  const one = std('#FFFFFF', { rough: 0.8, flat: false });
  one.vertexColors = true;
  const plain = { matte: one, metal: one };
  const lid = hatchLid(g, { outer: painted(120, 140, lidOutside, { rough: 0.45 }), inner: primer, edge: plate }, [6, 4], plain);
  const works = new THREE.Group();
  hullBay(works, primer, crinkle);
  // The port cowl on the hull, and the engine under it.
  const cowl = cowlPanel(g, { outer: painted(180, 90, cowlOutside, { rough: 0.45 }), inner: primer, edge: plate }, [6, 4], plain);
  hullEngine(works, std(TONE.liner, { rough: 0.85 }), std(TONE.casing, { rough: 0.4, metal: 0.55 }), crinkle);
  bake(works, g, plain);
  // The nose bay's works through the chin window, lit by the fill from every side.
  palette(SHIP, FILL);
  const nose = new THREE.Group();
  g.add(nose);
  noseBay(nose, {
    lining: coat('#9A9FA4', 'metal'),
    grey: coat(TONE.grey, 'metal'),
    crinkle: coat(TONE.crinkle, 'crinkle'),
    orange: coat(TONE.orange, 'enamel'),
    steel: coat(TONE.steel, 'metal'),
    loom: coat(TONE.loom, 'cloth'),
    harness: coat(TONE.harness, 'cloth'),
  }, tinted({ fill: 1.4 }));
  return { bayHatch: lid.leaf, bayCowl: cowl.leaf, noseBay: nose };
}

// The hull's lid and cowl as the room's are now, so the window's picture of the hull and the room
// agree; shut whenever the room has none or the ship is off its berth.
export function follow(parts, own, drive = {}) {
  const docked = (drive.phase ?? 'docked') === 'docked';
  const hatch = docked ? own?.hatch?.open ?? 0 : 0;
  const cowl = docked ? own?.cowl?.open ?? 0 : 0;
  if (parts?.bayHatch) parts.bayHatch.rotation.z = HATCH.open * ease(0, 1, hatch);
  if (parts?.bayCowl) parts.bayCowl.rotation.z = -COWL.open * ease(0, 1, cowl);
}
