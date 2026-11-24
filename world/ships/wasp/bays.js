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
import { THREE, std, basic, box, cyl, ball, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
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
const NOSE_GLOW = 0.3;                              // how much of its own colour each of the nose bay's works gives off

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
// Shapes
///////////////

const ALONG = new THREE.Vector3(0, 0, 1);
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
// texture coordinates running 0 to 1 along each row (u) and from row to row (v). Smooth unless
// told flat.
function sheet(rows, toward, flat = false) {
  const nu = rows[0].length;
  const nv = rows.length;
  const position = [];
  const uv = [];
  rows.forEach((row, j) => row.forEach((p, i) => {
    position.push(...p);
    uv.push(i / (nu - 1), j / (nv - 1));
  }));
  const index = [];
  for (let j = 0; j < nv - 1; j += 1) {
    for (let i = 0; i < nu - 1; i += 1) {
      const a = j * nu + i;
      index.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu);
    }
  }
  // Turn the faces round when the middle one looks away from where it should.
  const at = (k) => new THREE.Vector3().fromArray(position, index[k] * 3);
  const mid = Math.floor(index.length / 6) * 3;
  const [a, b, c] = [at(mid), at(mid + 1), at(mid + 2)];
  const normal = b.clone().sub(a).cross(c.clone().sub(a));
  if (normal.dot(new THREE.Vector3(...toward(a.toArray()))) < 0) {
    for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  }
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  if (flat) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
}

// A grid of rows from at(u, v), u and v running 0 to 1 in nu and nv steps.
const grid = (at, nu, nv) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (__, i) => at(i / nu, j / nv)));

// The two materials a tinted bake joins its coloured pieces into: matte and metal, their colour
// from the vertices. `glow` makes each give off that fraction of its own colour (the nose bay seen
// through the tint); `boost` lifts the colour of unlit pieces (lamps) to be seen at that glow.
function tinted({ glow = 0, boost = 1 } = {}) {
  const make = (rough, metal) => {
    const material = std('#FFFFFF', { rough, metal });
    material.vertexColors = true;
    if (glow) {
      material.emissive.set('#FFFFFF');
      material.emissiveIntensity = glow;
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;');
      };
    }
    return material;
  };
  return { matte: make(0.8, 0), metal: make(0.4, 0.55), boost };
}

// Static pieces built into a loose group, joined into one mesh for each material they use and
// put into `parent`: a space of many small parts stays at a few draw calls.
//
// With `tint` ({ matte, metal }, from tinted()) every piece whose material carries no picture is
// joined into the matte or the metal mesh with its colour written into the vertices, so a space of
// many colours is two draw calls and the pictures one each.
function bake(loose, parent, tint = null) {
  loose.updateMatrixWorld(true);
  const lots = new Map();
  loose.traverse((child) => {
    if (!child.isMesh) return;
    const piece = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()).applyMatrix4(child.matrixWorld);
    if (!piece.attributes.normal) piece.computeVertexNormals();
    let key = child.material;
    if (tint && !key.map) {
      const rgb = child.material.color.clone().multiplyScalar(child.material.isMeshBasicMaterial ? tint.boost : 1);
      const n = piece.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let k = 0; k < n; k += 1) rgb.toArray(colors, k * 3);
      piece.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      key = child.material.metalness > 0.25 ? tint.metal : tint.matte;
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
  put(loose, new THREE.CylinderGeometry(r, r, 0.55, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.22), material);
  put(loose, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.5, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.25), material);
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

// The walk's non-slip strip: dark grit, tiled.
function grit(pen, w, h) {
  pen.fillStyle = TONE.grit;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i += 1) {
    pen.fillStyle = hash(i * 3.1) > 0.5 ? `rgba(150, 152, 156, ${0.18 + 0.3 * hash(i)})` : `rgba(10, 10, 12, ${0.3 + 0.3 * hash(i + 7)})`;
    pen.fillRect(hash(i * 1.7) * w, hash(i * 2.3) * h, 1.5, 1.5);
  }
}

// An avionics box's face: crinkle black (or the colour given), two handles, its name plate, a test
// button and two lamps.
function boxFace(name, sub, ground = TONE.crinkle, ink = '#C9CDD2') {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#6B7076';
    pen.lineWidth = Math.max(2, w * 0.03);
    pen.strokeRect(w * 0.02, w * 0.02, w - w * 0.04, h - w * 0.04);
    for (const x of [w * 0.09, w * 0.91]) {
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

// A material whose colour is a picture: white so the picture shows true; `glow` lifts it toward
// the hull's own light, for a lid seen beside the hull's picture.
function painted(w, h, draw, o = {}) {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.6, metal: o.metal ?? 0, flat: false, side: o.side });
  material.map = canvasTex(w, h, draw);
  if (o.glow) {
    material.emissive.set('#FFFFFF');
    material.emissiveMap = material.map;
    material.emissiveIntensity = o.glow;
  }
  if (o.repeat) {
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.wrapT = THREE.RepeatWrapping;
    material.map.repeat.set(...o.repeat);
  }
  return material;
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
  // The outer face, u from port to starboard so its picture reads from above nose-up; the inner
  // face, u from starboard to port so its picture reads from below.
  put(loose, sheet(grid((u, v) => into(onDeck(HX - u * 2 * HX, along(v), PROUD)), nu, nv), () => toward([0, 1, 0])), paint.outer);
  put(loose, sheet(grid((u, v) => into(onDeck(-HX + u * 2 * HX, along(v), PROUD - LID)), nu, nv), () => toward([0, -1, 0])), paint.inner);
  const ring = [];
  for (let k = 0; k <= nu; k += 1) ring.push([-HX + (k / nu) * 2 * HX, HATCH.z0]);
  for (let k = 1; k <= nv; k += 1) ring.push([HX, along(k / nv)]);
  for (let k = nu - 1; k >= 0; k -= 1) ring.push([-HX + (k / nu) * 2 * HX, HATCH.z1]);
  for (let k = nv - 1; k >= 0; k -= 1) ring.push([-HX, along(k / nv)]);
  const middle = into(onDeck(0, along(0.5), PROUD - LID / 2));
  const edge = sheet([ring.map(([x, z]) => into(onDeck(x, z, PROUD))), ring.map(([x, z]) => into(onDeck(x, z, PROUD - LID)))], (p) => [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]], true);
  put(loose, edge, paint.edge);
  bake(loose, leaf, tint);
  return hinge;
}

// The bay's walls and floor under the hatch, every face toward its inside (a box seen from within),
// up to the skin's edge round the opening.
function bayWalls(steps = 6) {
  const [z0, z1] = [HATCH.z0, HATCH.z1];
  const centre = [0, (deckY(0, (z0 + z1) / 2) + floorY((z0 + z1) / 2)) / 2, (z0 + z1) / 2];
  const toward = (p) => [centre[0] - p[0], centre[1] - p[1], centre[2] - p[2]];
  const along = (k) => z0 + (k / steps) * (z1 - z0);
  const across = (k) => -HX + (k / steps) * 2 * HX;
  const count = Array.from({ length: steps + 1 }, (_, k) => k);
  const sides = [];
  for (const x of [-HX, HX]) sides.push(sheet([count.map((k) => [x, floorY(along(k)), along(k)]), count.map((k) => onDeck(x, along(k)))], toward, true));
  for (const z of [z0, z1]) sides.push(sheet([count.map((k) => [across(k), floorY(z), z]), count.map((k) => onDeck(across(k), z))], toward, true));
  const floor = sheet([[[-HX, floorY(z0), z0], [HX, floorY(z0), z0]], [[-HX, floorY(z1), z1], [HX, floorY(z1), z1]]], () => [0, 1, 0], true);
  return { sides, floor };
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
  put(loose, sheet(grid((u, v) => into(round(angle(v), SHELL.out, along(u))), nu, nv), axis), paint.outer);
  put(loose, sheet(grid((u, v) => into(round(angle(v), SHELL.in, along(1 - u))), nu, nv), (p) => axis(p).map((c) => -c)), paint.inner);
  const ring = [];
  for (let k = 0; k <= nv; k += 1) ring.push([angle(1 - k / nv), COWL.z0]);
  for (let k = 1; k <= nu; k += 1) ring.push([COWL.to, along(k / nu)]);
  for (let k = nv - 1; k >= 0; k -= 1) ring.push([angle(1 - k / nv), COWL.z1]);
  const middle = into(round((COWL.from + COWL.to) / 2, (SHELL.out + SHELL.in) / 2, along(0.5)));
  const edge = sheet([ring.map(([a, z]) => into(round(a, SHELL.out, z))), ring.map(([a, z]) => into(round(a, SHELL.in, z)))], (p) => [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]], true);
  put(loose, edge, paint.edge);
  bake(loose, leaf, tint);
  return hinge;
}

// The nacelle's lining under the cowl, seen only from within: a tube round the engine and a fire
// wall closing each end, `sides` round.
function nacelleLining(material, wall, sides = 16) {
  const loose = new THREE.Group();
  const rows = [COWL.z0, COWL.z1].map((z) => Array.from({ length: sides + 1 }, (_, k) => round((k / sides) * Math.PI * 2, SHELL.liner, z)));
  put(loose, sheet(rows, (p) => [POD.x - p[0], POD.y - p[1], 0], true), material);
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
  const pad = painted(128, 128, grit, { rough: 0.95, repeat: [3, 3] });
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
  const stripe = painted(256, 32, (pen, w, h) => hazard(pen, w, h, h * 0.9), { rough: 0.7 });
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
  const steps = 6;
  const z0 = HATCH.z0 - RIM;
  const z1 = HATCH.z1 + RIM;
  const outward = (p) => {
    const [a, b] = [onDeck(p[0], p[2], 1), onDeck(p[0], p[2], 0)];
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  };
  const count = Array.from({ length: steps + 1 }, (_, k) => k / steps);
  for (const x of [-HX, HX]) put(loose, sheet([0, 1].map((w) => count.map((k) => onDeck(x + Math.sign(x) * w * RIM, z0 + k * (z1 - z0), PROUD * 0.6))), outward), frame);
  for (const z of [HATCH.z0, HATCH.z1]) put(loose, sheet([0, 1].map((w) => count.map((k) => onDeck(-HX + k * 2 * HX, z + (z > HATCH.z0 ? 1 : -1) * w * RIM, PROUD * 0.6))), outward), frame);
  rod(loose, [onDeck(-HX - 0.006, HATCH.z0, PROUD + 0.004), onDeck(-HX - 0.006, HATCH.z1, PROUD + 0.004)], 0.007, steel, false, 6);
  for (const z of [-1.3, -0.95]) box(loose, 0.03, 0.012, 0.05, steel, ...onDeck(HX + RIM * 0.6, z, PROUD + 0.004), false);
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
  box(loose, 0.34, 0.016, rackZ[1] - rackZ[0], grey, 0.07, rackY + 0.008, (rackZ[0] + rackZ[1]) / 2, false);
  for (const z of rackZ) box(loose, 0.34, 0.03, 0.014, steel, 0.07, rackY + 0.03, z, false);
  const boxes = [
    { z: -1.345, name: 'NAV 1', sub: 'NAV / ATTITUDE' },
    { z: -1.205, name: 'DATA', sub: 'FLIGHT RECORDER' },
  ];
  const boxY = (b) => floorY(b.z) + 0.016 + 0.085;
  for (const b of boxes) {
    box(loose, 0.3, 0.17, 0.12, crinkle, 0.07, boxY(b), b.z, false);
    for (const dz of [-0.035, 0.035]) cyl(loose, 0.014, 0.014, 0.03, black, -0.09, boxY(b) + 0.03, b.z + dz, 6, false).rotation.z = Math.PI / 2;
    for (const dy of [-0.055, 0.055]) box(loose, 0.012, 0.012, 0.09, steel, 0.226, boxY(b) + dy, b.z, false);
  }
  // The fire bottle on the starboard side, fore and aft in two straps, its valve and discharge line.
  const fire = { x: -0.19, z: [-1.42, -1.14], r: 0.052 };
  const fy = floorY(-1.28) + fire.r + 0.012;
  put(loose, new THREE.CylinderGeometry(fire.r, fire.r, fire.z[1] - fire.z[0], 12, 1, true), paint.bottle, [fire.x, fy, (fire.z[0] + fire.z[1]) / 2], [Math.PI / 2, 0, 0]);
  for (const z of fire.z) ball(loose, fire.r, red, fire.x, fy, z, 10, 5, false);
  for (const z of [-1.37, -1.19]) cyl(loose, fire.r + 0.006, fire.r + 0.006, 0.02, black, fire.x, fy, z, 12, false).rotation.x = Math.PI / 2;
  cyl(loose, 0.018, 0.022, 0.05, steel, fire.x, fy + fire.r + 0.02, fire.z[1] - 0.01, 8, false);
  rod(loose, [[fire.x, fy + fire.r + 0.04, fire.z[1] - 0.01], [fire.x, fy + 0.11, -1.06], [fire.x + 0.02, floorY(-0.95) + 0.03, -0.86]], 0.006, steel, false, 5);
  // The looms: a white bundle along the starboard wall's top and down to the boxes' backs, clamped;
  // the orange fire-detection loop along the port wall.
  const under = (x, z, drop) => [x, deckY(x, z) - drop, z];
  rod(loose, [under(-HX + 0.03, -1.43, 0.06), under(-HX + 0.03, -1.2, 0.06), under(-HX + 0.03, -0.95, 0.06), under(-HX + 0.03, -0.82, 0.07)], 0.014, loom, false, 5);
  for (const z of [-1.33, -1.2]) rod(loose, [under(-HX + 0.03, z, 0.07), [-0.15, rackY + 0.2, z], [-0.1, rackY + 0.13, z + 0.01]], 0.009, loom, false, 5);
  rod(loose, [under(HX - 0.03, -1.43, 0.08), under(HX - 0.03, -1.1, 0.08), under(HX - 0.03, -0.82, 0.09)], 0.008, harness, false, 5);
  for (const z of [-1.38, -1.1, -0.88]) box(loose, 0.02, 0.035, 0.012, steel, -HX + 0.012, deckY(-HX, z) - 0.06, z, false);
  // The baggage space forward: tie-down rings at its corners and a holdall under the net.
  const holdall = new THREE.SphereGeometry(1, 10, 6);
  holdall.scale(0.2, 0.075, 0.11);
  const by = floorY(-0.96) + 0.07;
  put(loose, holdall, bag, [0, by, -0.96]);
  rod(loose, [[-0.14, by + 0.06, -1.02], [0, by + 0.1, -1.0], [0.14, by + 0.06, -0.98]], 0.006, black, false, 4);
  for (const [x, z] of [[-0.24, -1.09], [0.24, -1.09], [-0.24, -0.84], [0.24, -0.84]]) put(loose, new THREE.TorusGeometry(0.014, 0.004, 4, 8), steel, [x, floorY(z) + 0.012, z], [Math.PI / 2, 0, 0]);
  const made = bake(loose, parent, tint);
  // The net, draped over the holdall and hooked at the corners.
  const net = new THREE.PlaneGeometry(0.5, 0.27, 6, 4);
  const pos = net.attributes.position;
  for (let k = 0; k < pos.count; k += 1) {
    const x = pos.getX(k);
    const y = pos.getY(k);
    const lift = Math.max(0, 1 - (x / 0.25) ** 2) * Math.max(0, 1 - (y / 0.135) ** 2);
    pos.setXYZ(k, x, 0.02 + 0.13 * lift, -y);
  }
  net.computeVertexNormals();
  put(parent, net, paint.net, [0, floorY(-0.96), -0.965]);
  // The placards: the baggage limit on the starboard wall, the bottle's gauge, the boxes' faces.
  sign(parent, 0.17, 0.06, placard(['BAGGAGE', '10 KG MAX  -  NET SECURED']), { x: -HX + 0.003, y: floorY(-0.95) + 0.22, z: -0.95, ry: Math.PI / 2, ppm: 700 });
  sign(parent, 0.044, 0.044, dials(['PSI']), { x: fire.x + 0.024, y: fy + fire.r + 0.03, z: fire.z[1] - 0.04, ry: Math.PI / 2, ppm: 900 });
  for (const b of boxes) sign(parent, 0.12, 0.17, boxFace(b.name, b.sub), { x: 0.2205, y: boxY(b), z: b.z, ry: Math.PI / 2, ppm: 600 });
  return made;
}

// The engine under the cowl (frames 02, 04, 20, 28): its casing in flanged sections, the hot section
// aft with the fuel manifold round it, the gearbox on the inboard side with its pumps and starter,
// the oil tank, pipes, the harness with its plugs, the igniter box and the fire walls. Only the
// half toward the cowl's opening is built; the rest is never seen.
function engineWorks(parent, paint, tint) {
  const { casing, hot, steel, crinkle, black, harness, loom, red, primer } = paint;
  const loose = new THREE.Group();
  const half = (profile, material) => {
    const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 10, 0.85 * Math.PI, 0.95 * Math.PI);
    geometry.rotateX(Math.PI / 2);
    put(loose, geometry, material, [POD.x, POD.y, 0]);
  };
  half([[0.2, HOT.z0], [0.25, HOT.z0 + 0.02], [0.25, HOT.z1 - 0.03], [0.272, HOT.z1 - 0.02], [0.272, HOT.z1 + 0.02], [0.24, HOT.z1 + 0.03]], hot);
  half([[0.24, HOT.z1 + 0.03], [0.24, 0.6], [0.258, 0.61], [0.258, 0.64], [0.234, 0.65], [0.234, 0.92], [0.252, 0.93], [0.252, 0.96], [0.226, 0.97], [0.226, COWL.z1 - 0.06], [0.272, COWL.z1 - 0.05], [0.272, COWL.z1 - 0.01]], casing);
  // The fuel manifold round the hot section.
  put(loose, new THREE.TorusGeometry(0.262, 0.007, 4, 22, Math.PI * 1.1), steel, [POD.x, POD.y, 0.14], [0, 0, Math.PI * 0.45]);
  // The accessory gearbox on the inboard side, its pumps aft and the starter forward.
  const gx = POD.x - 0.268;
  box(loose, 0.05, 0.14, 0.34, crinkle, gx, POD.y - 0.02, 0.84, false);
  box(loose, 0.05, 0.05, 0.3, casing, gx + 0.03, POD.y - 0.11, 0.84, false);
  for (const [dy, r] of [[0.035, 0.026], [-0.05, 0.022]]) cyl(loose, r, r, 0.09, steel, gx, POD.y + dy, 0.625, 8, false).rotation.x = Math.PI / 2;
  cyl(loose, 0.04, 0.04, 0.12, primer, gx + 0.005, POD.y + 0.0, 1.08, 10, false).rotation.x = Math.PI / 2;
  // The oil tank on the upper inboard side, its filler cap yellow.
  const tank = new THREE.SphereGeometry(1, 10, 6);
  tank.scale(0.042, 0.042, 0.11);
  put(loose, tank, casing, [POD.x - 0.2, POD.y + 0.2, 0.48]);
  cyl(loose, 0.016, 0.016, 0.025, paint.cap, POD.x - 0.22, POD.y + 0.245, 0.45, 8, false);
  // The pipes: fuel from the pump up to the manifold, oil from the tank to the gearbox, and a
  // braided hose in from the beam.
  rod(loose, [[gx + 0.01, POD.y - 0.06, 0.58], [gx + 0.02, POD.y - 0.02, 0.4], [POD.x - 0.255, POD.y + 0.06, 0.2], [POD.x - 0.25, POD.y + 0.08, 0.14]], 0.008, steel, false, 5);
  rod(loose, [[POD.x - 0.22, POD.y + 0.17, 0.4], [gx + 0.02, POD.y + 0.1, 0.55], [gx + 0.02, POD.y + 0.07, 0.7]], 0.007, steel, false, 5);
  rod(loose, [[POD.x - 0.29, POD.y + 0.02, COWL.z0 + 0.02], [POD.x - 0.29, POD.y, 0.25], [gx + 0.03, POD.y - 0.08, 0.66]], 0.011, black, false, 6);
  // The harness: the orange fire-detection loop along the casing's top, and a white bundle to the
  // gearbox with its plugs; the igniter box on top and its two leads.
  rod(loose, [[POD.x - 0.12, POD.y + 0.235, COWL.z0 + 0.03], [POD.x - 0.16, POD.y + 0.205, 0.4], [POD.x - 0.14, POD.y + 0.2, 0.8], [POD.x - 0.1, POD.y + 0.215, COWL.z1 - 0.08]], 0.007, harness, false, 5);
  rod(loose, [[POD.x - 0.27, POD.y + 0.12, COWL.z0 + 0.03], [POD.x - 0.26, POD.y + 0.13, 0.35], [gx + 0.035, POD.y + 0.08, 0.9], [gx + 0.04, POD.y + 0.06, 1.0]], 0.012, loom, false, 5);
  for (const [x, y, z] of [[POD.x - 0.26, POD.y + 0.125, 0.36], [gx + 0.03, POD.y + 0.075, 0.95]]) cyl(loose, 0.018, 0.018, 0.04, black, x, y, z, 8, false).rotation.x = Math.PI / 2;
  box(loose, 0.08, 0.05, 0.12, crinkle, POD.x - 0.08, POD.y + 0.262, 0.05, false);
  for (const dx of [-0.02, 0.02]) rod(loose, [[POD.x - 0.08 + dx, POD.y + 0.262, -0.01], [POD.x - 0.08 + dx * 2, POD.y + 0.25, -0.08], [POD.x - 0.12 + dx, POD.y + 0.24, -0.12]], 0.005, loom, false, 4);
  // Two mounts from the nacelle's frame to the casing.
  for (const z of [0.42, 1.12]) bar(loose, round(0.95, SHELL.liner - 0.005, z), round(0.95, 0.24, z), 0.02, steel);
  // The fire walls' red rims.
  for (const z of [COWL.z0 + 0.008, COWL.z1 - 0.008]) put(loose, new THREE.TorusGeometry(SHELL.liner - 0.004, 0.006, 4, 20), red, [POD.x, POD.y, z]);
  return bake(loose, parent, tint);
}

export function build({ zones }) {
  const zone = zones.bays;
  const envelope = new THREE.Mesh(new THREE.IcosahedronGeometry(ENVELOPE.r, ENVELOPE.detail), basic('#000000'));
  envelope.position.set(...ENVELOPE.at);
  envelope.userData.outside = 'window';
  zone.add(envelope);
  masks(zone);
  walkway(zone);
  const paint = {
    primer: std(TONE.primer, { rough: 0.75 }),
    floor: std(TONE.liner, { rough: 0.85 }),
    crinkle: std(TONE.crinkle, { rough: 0.85 }),
    grey: std(TONE.grey, { rough: 0.55, metal: 0.3 }),
    steel: std(TONE.steel, { rough: 0.35, metal: 0.6 }),
    red: std(PAL.red, { rough: 0.45 }),
    black: std(PAL.black, { rough: 0.7 }),
    bag: std(TONE.bag, { rough: 0.9 }),
    loom: std(TONE.loom, { rough: 0.8 }),
    harness: std(TONE.harness, { rough: 0.7 }),
    casing: std(TONE.casing, { rough: 0.4, metal: 0.55 }),
    hot: std(TONE.hot, { rough: 0.5, metal: 0.5 }),
    cap: std(PAL.accent, { rough: 0.5 }),
    bottle: painted(256, 96, bottleSkin, { rough: 0.45 }),
    net: Object.assign(painted(256, 160, netting, { rough: 0.9, side: THREE.DoubleSide }), { alphaTest: 0.4 }),
  };

  // ---- the wing walk: the avionics and baggage hatch, its frame, the bay under it, its stay ----
  const tint = tinted();
  hatchFrame(zone, std('#5C626A', { rough: 0.6 }), paint.steel, tint);
  const lid = hatchLid(zone, {
    outer: painted(240, 280, lidOutside, { rough: 0.45, glow: 0.35 }),
    inner: painted(240, 280, lidInside, { rough: 0.75 }),
    edge: std(PAL.plate, { rough: 0.6 }),
  }, [8, 6], tint);
  lid.leaf.name = 'wasp-hatch';
  const bay = new THREE.Group();
  zone.add(bay);
  bayWorks(bay, paint, tint);
  const stayHead = new THREE.Object3D();
  stayHead.position.set(...lid.into(onDeck(STAY.head[0], STAY.head[2], STAY.head[1])));
  lid.leaf.add(stayHead);
  const stay = { rod: strutRod(paint.steel), foot: onDeck(STAY.foot[0], STAY.foot[2], STAY.foot[1]), head: stayHead };
  zone.add(stay.rod);

  // ---- the port engine: its cowl, the engine under it in its lining, the cowl's stay ----
  const cowl = cowlPanel(zone, {
    outer: painted(360, 180, cowlOutside, { rough: 0.45, glow: 0.3 }),
    inner: painted(300, 150, cowlInside, { rough: 0.75 }),
    edge: std(PAL.plate, { rough: 0.6 }),
  }, [8, 6], tint);
  cowl.leaf.name = 'wasp-cowl';
  const engine = new THREE.Group();
  zone.add(engine);
  bake(nacelleLining(std(TONE.liner, { rough: 0.85 }), std(TONE.steel, { rough: 0.4, metal: 0.5 })), engine, tint);
  engineWorks(engine, paint, tint);
  sign(engine, 0.15, 0.055, placard(['ENGINE 1  -  PORT', 'OIL: TURBINE TYPE II']), { x: POD.x - 0.268 - 0.027, y: POD.y - 0.02, z: 0.84, ry: -Math.PI / 2, ppm: 700 });
  const prop = new THREE.Object3D();
  prop.position.set(...cowl.into(round(COWL.to - 0.25, SHELL.in, (COWL.z0 + COWL.z1) / 2)));
  cowl.leaf.add(prop);
  const cowlStay = { rod: strutRod(paint.steel, 0.008), foot: round(1.75, SHELL.liner - 0.01, (COWL.z0 + COWL.z1) / 2), head: prop };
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
// orange harness. The works are lit faintly from within so they read through the tint.
function noseBay(g, paint, tint) {
  const loose = new THREE.Group();
  const z0 = NOSE_WINDOW.z0 - 0.08;
  const z1 = NOSE_WINDOW.z1 + 0.06;
  const stations = [z0, (z0 + z1) / 2 - 0.1, (z0 + z1) / 2 + 0.12, z1];
  const sides = 10;
  const rows = stations.map((z) => {
    const { cy } = section(z);
    return Array.from({ length: sides + 1 }, (_, k) => {
      const p = skin(z, (k / sides) * Math.PI * 2);
      return [p[0] * 0.92, cy + (p[1] - cy) * 0.92, z];
    });
  });
  put(loose, sheet(rows, (p) => [-p[0], section(p[2]).cy - p[1], 0], true), paint.lining);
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
  box(loose, 0.2, 0.2, 0.44, paint.grey, 0, floor - 0.04, 2.2, false);
  // A tray each side and the two boxes on it; the boxes' faces are pictures toward the glass.
  const boxes = [
    { z: [2.06, 2.22], x: [0.11, 0.29], h: 0.15, material: paint.crinkle, face: boxFace('NAV 2', 'ATTITUDE REF') },
    { z: [2.24, 2.4], x: [0.11, 0.25], h: 0.13, material: paint.orange, face: boxFace('PCM', 'DATA ENCODER', TONE.orange, PAL.ink) },
  ];
  for (const s of [-1, 1]) {
    box(loose, 0.2, 0.012, 0.36, paint.steel, s * 0.205, floor - 0.006, 2.23, false);
    for (const b of boxes) {
      const [w, d] = [b.x[1] - b.x[0], b.z[1] - b.z[0]];
      const mx = s * (b.x[0] + b.x[1]) / 2;
      box(loose, w, b.h, d, b.material, mx, floor + b.h / 2, (b.z[0] + b.z[1]) / 2, false);
      sign(g, d * 0.9, b.h * 0.86, b.face, { x: s * (b.x[1] + 0.002), y: floor + b.h / 2, z: (b.z[0] + b.z[1]) / 2, ry: s * Math.PI / 2, ppm: 900 });
    }
    // The frame: two posts each side and the top rail between them.
    for (const [z, x] of [[2.04, 0.315], [2.44, 0.255]]) cyl(loose, 0.008, 0.008, head - floor + 0.04, paint.steel, s * x, (head + floor) / 2, z, 5, false);
    cyl(loose, 0.008, 0.008, 0.42, paint.steel, s * 0.28, head, 2.24, 5, false).rotation.x = Math.PI / 2;
    // The white loom along the tray's outer edge, up the forward post; the orange harness across the boxes' tops.
    rod(loose, [[s * 0.3, floor + 0.012, 2.0], [s * 0.285, floor + 0.02, 2.36], [s * 0.22, head - 0.01, 2.47]], 0.01, paint.loom, false, 4);
    rod(loose, [[s * 0.2, floor + 0.165, 2.08], [s * 0.08, floor + 0.15, 2.43]], 0.006, paint.harness, false, 3);
  }
  // Ahead of the well: the camera on its post, looking forward at the dials' plate, which stands
  // across the bay with a face toward each window.
  box(loose, 0.05, 0.055, 0.08, paint.crinkle, 0, head - 0.03, 2.44, false);
  cyl(loose, 0.018, 0.022, 0.035, paint.steel, 0, head - 0.03, 2.495, 7, false).rotation.x = Math.PI / 2;
  cyl(loose, 0.01, 0.01, head - floor - 0.05, paint.steel, 0, (head + floor) / 2 - 0.05, 2.44, 5, false);
  box(loose, 0.012, 0.11, 0.17, paint.crinkle, 0, floor + 0.09, 2.6, false);
  for (const s of [-1, 1]) sign(g, 0.15, 0.09, dials(['ALT', 'IAS', 'G']), { x: s * 0.0065, y: floor + 0.09, z: 2.6, ry: s * Math.PI / 2, ppm: 900 });
  // The boxes' lamps, lit.
  for (const s of [-1, 1]) {
    for (const [z, y, color] of [[2.1, 0.03, PAL.lit.green], [2.13, 0.03, PAL.lit.amber], [2.27, 0.025, PAL.lit.red]]) box(loose, 0.003, 0.01, 0.014, lit(color), s * (z > 2.23 ? 0.2525 : 0.2925), floor + y, z, false);
  }
  return bake(loose, g, tint);
}

// The hatch's bay as the hull shows it with the lid up: its walls and floor and the rack's boxes.
function hullBay(loose, material, crinkle) {
  const { sides, floor } = bayWalls(4);
  for (const wall of sides) put(loose, wall, material);
  put(loose, floor, material);
  box(loose, 0.3, 0.17, 0.26, crinkle, 0.07, floorY(-1.28) + 0.1, -1.28, false);
}

// The engine bay as the hull shows it with the cowl up: its lining, a plain casing and the gearbox.
function hullEngine(loose, lining, casing, crinkle) {
  loose.add(nacelleLining(lining, lining, 12));
  const geometry = new THREE.LatheGeometry([[0.24, COWL.z0], [0.25, COWL.z0 + 0.03], [0.25, 0.3], [0.235, 0.32], [0.235, COWL.z1 - 0.05], [0.27, COWL.z1 - 0.02]].map(([r, z]) => new THREE.Vector2(r, z)), 8, 0.85 * Math.PI, 0.95 * Math.PI);
  geometry.rotateX(Math.PI / 2);
  put(loose, geometry, casing, [POD.x, POD.y, 0]);
  box(loose, 0.05, 0.14, 0.32, crinkle, POD.x - 0.268, POD.y - 0.02, 0.84, false);
}

export function outside(g, m) {
  const plate = std(PAL.plate, { rough: 0.6 });
  const primer = std(TONE.primer, { rough: 0.8 });
  const crinkle = std(TONE.crinkle, { rough: 0.85 });
  // The hatch's lid on the hull, white like the deck round it, and the bay under it.
  // The pieces coloured are joined: the lid and cowl each into a picture and one plain mesh, the
  // works under them into one, the nose bay's into one that glows faintly.
  const one = std('#FFFFFF', { rough: 0.8 });
  one.vertexColors = true;
  const plain = { matte: one, metal: one, boost: 1 };
  const lid = hatchLid(g, { outer: painted(120, 140, lidOutside, { rough: 0.45 }), inner: primer, edge: plate }, [6, 4], plain);
  const works = new THREE.Group();
  hullBay(works, primer, crinkle);
  // The port cowl on the hull, and the engine under it.
  const cowl = cowlPanel(g, { outer: painted(180, 90, cowlOutside, { rough: 0.45 }), inner: primer, edge: plate }, [6, 4], plain);
  hullEngine(works, std(TONE.liner, { rough: 0.85 }), std(TONE.casing, { rough: 0.4, metal: 0.55 }), crinkle);
  bake(works, g, plain);
  // The nose bay's works through the chin window, each lit faintly from within so it reads through the tint.
  const nose = new THREE.Group();
  g.add(nose);
  const glowing = tinted({ glow: NOSE_GLOW, boost: 1 / NOSE_GLOW });
  glowing.metal = glowing.matte;
  const faint = (color, o = {}) => std(color, { ...o, emissive: color, ei: NOSE_GLOW });
  noseBay(nose, {
    lining: faint('#9A9FA4', { rough: 0.5, metal: 0.4 }),
    grey: faint(TONE.grey, { rough: 0.55, metal: 0.3 }),
    crinkle: faint(TONE.crinkle, { rough: 0.85 }),
    orange: faint(TONE.orange, { rough: 0.6 }),
    steel: faint(TONE.steel, { rough: 0.35, metal: 0.6 }),
    loom: faint(TONE.loom, { rough: 0.8 }),
    harness: faint(TONE.harness, { rough: 0.7 }),
  }, glowing);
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
