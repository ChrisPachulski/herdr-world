// Duck Dodgers' ship's bridge (stock.js, rooms): the round room of the series' starship, 10 m
// across, the console ring under its wraparound window built by panel.js. This part builds the
// room round it, as frames 14 to 26, 33 and 41 to 43 show it:
//
// - the deep blue wall round the back, the dark ribbed ceiling with one panel lit pale cyan over
//   the front, and the speckled pale teal floor with its dark inlay and the line to the door;
// - the wraparound window leaning in over the console, split by six slanting struts, its frame
//   rising into the ceiling, and the arched window bays at either end that hold the console wings;
// - the round-topped rear door split down the middle with its dark disc, sliding apart as the owner
//   comes near, the slatted grille over it, and the two green ringed cones either side;
// - the captain's chair alone in the middle on its dark stepped plinth, the two stands beside it
//   (the Cadet's squared-spiral panel with his stool, and the angled green screen), and the
//   viewscreen hung over the middle of the window on its two sprung arms.
//
// Its controls: the chair (the helm), the viewscreen (every session), and the Cadet's panel (reply).
import { THREE, sign } from '../../../storyboard/rig.js';
import { AREAS as PLAN, DOORWAYS as WAYS, BRIDGE, CHAIR, HELM, RISE, STANDS, CADET, VIEWSCREEN, INLAY, CONES, CONTROL } from './plan.js';
import { PAL, TAU, cel, lit, inked, speckle, mats, polar, rod, smooth, clamp } from './kit.js';

export const AREAS = [PLAN.bridge];
export const DOORWAYS = [WAYS.bridgeDoor];

///////////////
// Measurements of this part's own
///////////////

const WALL = BRIDGE.wall;
const HIGH = BRIDGE.ceiling;
const WIN = BRIDGE.window;
const ARC = BRIDGE.console.arc;
const SILL = { r: BRIDGE.console.r1, y: WIN.sill };            // the window's sill, on the console's back
const HEAD = { r: BRIDGE.console.r1 - WIN.lean, y: WIN.head };  // its head, leaning in
const CROWN = { r: 3.7, y: HIGH };                              // where its frame meets the flat ceiling over the front
// The rear door. The drawn opening is wider than the plan's 1.5 m doorway: the vestibule's floor
// runs out to the doorway's sides, and the eye walking there must keep clear of the jambs. The
// leaves, the disc across them and the arched head keep the proportions of 19 and 20.
const DOOR = {
  half: 0.95,                                       // half the opening
  spring: 1.75,                                     // where the round head starts
  top: 2.55,                                        // the head's crown
  front: -4.8,                                      // the face of the flat wall the door is set in
  back: -5.05,                                      // its back, toward the passage
  leaf: -4.95,                                      // the leaves' back face
  thick: 0.05,                                      // the leaves' thickness
  disc: 0.7,                                        // the dark disc across the split
  discY: 1.45,                                      // its middle's height
  wide: 2.0,                                        // half the flat wall the door is set in
  join: 1.4,                                        // where that wall meets the round wall
  near: 2.2,                                        // how near the feet open it
};
const GRILLE = BRIDGE.grille;
const BAY = { half: 1.0, spring: 2.2 };             // the bays' arched openings: half their width, where the arch starts
const STAND = { panel: [0.62, 0.46], tilt: 0.62, high: 1.02 };  // each stand's sloped panel: its size, its slope, its middle's height
const LIFT = 0.09;                                  // how far the viewscreen's frame is raised over VIEWSCREEN.at
const RINGS = [2.55, 3.2, 3.85];                    // the cones' rings, on their upper half

///////////////
// Small builders
///////////////

// A mesh put in a parent at a place.
function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A flat bar from a to b, `wide` across and `deep` toward `facing`, the direction it shows its
// broad face to: the window's struts, the ceiling's ribs, the posts.
function bar(parent, a, b, wide, deep, material, facing) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const length = along.length();
  along.normalize();
  const toward = new THREE.Vector3(...facing);
  const face = toward.addScaledVector(along, -toward.dot(along)).normalize();
  const side = new THREE.Vector3().crossVectors(along, face);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, length, deep), material);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, along, face));
  mesh.position.copy(from).lerp(to, 0.5);
  parent.add(mesh);
  return mesh;
}

// A band of a cone round the room's middle: from radius r0 at y0 to r1 at y1, between two bearings.
function band(parent, r0, y0, r1, y1, a0, a1, material, segments = 40) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, segments, 1, true, a0, a1 - a0), material);
  mesh.position.y = (y0 + y1) / 2;
  parent.add(mesh);
  return mesh;
}

// A canvas texture, drawn once.
function painted(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A round-topped arch as points: straight sides from y0 up to `spring`, an elliptical head to
// `top`, `half` wide either side of x = 0. They run up the left side and down the right.
function archPoints(half, y0, spring, top, steps = 14) {
  const points = [[-half, y0], [-half, spring]];
  for (let i = 1; i < steps; i += 1) {
    const a = Math.PI - (i * Math.PI) / steps;
    points.push([half * Math.cos(a), spring + (top - spring) * Math.sin(a)]);
  }
  points.push([half, spring], [half, y0]);
  return points;
}
const shapeOf = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const pathOf = (points) => new THREE.Path(points.map(([x, y]) => new THREE.Vector2(x, y)));

// A rectangle w by h about the origin with rounded corners.
function rounded(w, h, r) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return shape;
}

// The bridge's own materials, made once.
let own = null;
function looks() {
  if (own) return own;
  own = {
    wall: cel(PAL.wall, { side: THREE.BackSide }),
    wallFace: cel(PAL.wall),
    wallSides: cel(PAL.wall, { side: THREE.DoubleSide }),
    wallDeep: cel(PAL.wallDeep),
    frame: cel(PAL.frame),
    frameLit: cel(PAL.frameLit),
    rib: cel('#10213F'),
    cone: cel('#FFFFFF', { map: speckle(PAL.cone, '#8FD86C', 2, 0.9) }),
    coneRing: cel('#FFFFFF', { map: speckle(PAL.coneRing, '#5FA8DA', 2, 0.9) }),
    door: cel(PAL.door),
    disc: cel(PAL.disc),
    chair: cel('#FFFFFF', { map: speckle(PAL.chair, '#7FF0E6', 2, 0.8) }),
    chairDeep: cel('#FFFFFF', { map: speckle(PAL.chairDeep, '#3FC0B8', 2, 0.8) }),
    plinth: cel(PAL.plinth),
    plinthTop: cel('#1B4E60'),
    stand: cel(PAL.stand),
    relief: cel('#3FA7B8'),
    post: cel(PAL.standPost),
    mushroom: cel(PAL.mushroom, { emissive: '#103C3C' }),
    screenFrame: cel(PAL.screenFrame),
    screenRim: cel(PAL.screenRim, { emissive: '#1B4A40' }),
    arm: cel('#0A0F18'),
    knob: cel('#121A26'),
    inset: cel('#0E2A33'),
    grille: cel('#061634'),
  };
  return own;
}

///////////////
// The shell: floor, walls, ceiling
///////////////

// The floor's inlay over the speckled floor: the light where the centre lamp falls (16), the
// stepped border, the inner oval with the panel round the chair (15, 16), and the line from the
// rear door through the chair to the console, a dot at each end (14, 15, 18). Seen from above with
// the window up the canvas, +x (port) to the left.
function drawInlay(pen, w, h) {
  const ppm = w / (2 * WALL);
  const X = (x) => w / 2 - x * ppm;
  const Y = (z) => h / 2 - z * ppm;
  pen.clearRect(0, 0, w, h);
  const glow = pen.createRadialGradient(X(0), Y(-0.2), 0, X(0), Y(-0.2), 3.2 * ppm);
  glow.addColorStop(0, 'rgba(142, 224, 200, 0.72)');
  glow.addColorStop(0.55, 'rgba(142, 224, 200, 0.3)');
  glow.addColorStop(1, 'rgba(142, 224, 200, 0)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.inlay;
  pen.lineJoin = 'round';
  // The stepped border: a broad dark band at the border's radius, stepping in round each diagonal.
  pen.lineWidth = 0.13 * ppm;
  pen.beginPath();
  const sectors = 8;
  for (let k = 0; k < sectors; k += 1) {
    const r = k % 2 === 0 ? INLAY.border : INLAY.border - 0.32;
    for (let i = 0; i <= 12; i += 1) {
      const [x, , z] = polar(((k - 0.5) * TAU) / sectors + (i * TAU) / sectors / 12, r);
      if (k === 0 && i === 0) pen.moveTo(X(x), Y(z));
      else pen.lineTo(X(x), Y(z));
    }
  }
  pen.closePath();
  pen.stroke();
  // The inner oval, and the panel round the chair.
  pen.lineWidth = 0.035 * ppm;
  pen.beginPath();
  pen.ellipse(X(0), Y(0), INLAY.oval[0] * ppm, INLAY.oval[1] * ppm, 0, 0, TAU);
  pen.stroke();
  pen.strokeRect(X(0.85), Y(0.75), 1.7 * ppm, 3.3 * ppm);
  // The line from the door through the chair to the console, a dot at each end.
  pen.lineWidth = 0.05 * ppm;
  pen.beginPath();
  pen.moveTo(X(0), Y(-WALL + 0.25));
  pen.lineTo(X(0), Y(BRIDGE.walk - 0.1));
  pen.stroke();
  pen.fillStyle = PAL.inlay;
  for (const z of [-WALL + 0.45, BRIDGE.walk - 0.1]) {
    pen.beginPath();
    pen.ellipse(X(0), Y(z), 0.1 * ppm, 0.07 * ppm, 0, 0, TAU);
    pen.fill();
  }
}

function floor(zone) {
  const deck = put(zone, new THREE.CircleGeometry(WALL + 0.03, 64).rotateX(-Math.PI / 2), mats().bridgeFloor, 0, 0.002, 0);
  deck.name = 'dodgers-bridge-floor';
  const inlay = new THREE.MeshBasicMaterial({ map: painted(1536, 1536, drawInlay), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const decal = put(zone, new THREE.PlaneGeometry(2 * WALL, 2 * WALL).rotateX(-Math.PI / 2).rotateY(Math.PI), inlay, 0, 0.006, 0);
  decal.name = 'dodgers-bridge-inlay';
}

// The deep blue wall round the back, a tall panel outlined in ink on each stretch (17, 18, 41).
function drawWall(pen, w, h) {
  pen.fillStyle = PAL.wall;
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(6, 20, 48, 0.55)');
  shade.addColorStop(0.5, 'rgba(6, 20, 48, 0)');
  shade.addColorStop(1, 'rgba(6, 20, 48, 0.35)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#08214A';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(w * 0.18, h * 0.04);
  pen.lineTo(w * 0.18, h * 0.62);
  pen.quadraticCurveTo(w * 0.18, h * 0.86, w * 0.5, h * 0.88);
  pen.quadraticCurveTo(w * 0.82, h * 0.86, w * 0.82, h * 0.62);
  pen.lineTo(w * 0.82, h * 0.04);
  pen.stroke();
}

// The flat wall the rear door is set in (18, 20, 41): a frame line round the arch, the pilaster
// lines sweeping out to the floor either side, and the arc under the grille.
function drawDoorWall(pen, w, h) {
  const ppm = w / (2 * DOOR.wide);
  const X = (x) => w / 2 + x * ppm;
  const Y = (y) => h - y * ppm;
  pen.fillStyle = PAL.wall;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#06183A';
  pen.lineWidth = 0.03 * ppm;
  pen.beginPath();
  archPoints(DOOR.half + 0.24, 0, DOOR.spring, DOOR.top + 0.32).forEach(([x, y], i) => (i ? pen.lineTo(X(x), Y(y)) : pen.moveTo(X(x), Y(y))));
  pen.stroke();
  for (const s of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(X(s * 1.3), Y(HIGH));
    pen.lineTo(X(s * 1.3), Y(1.25));
    pen.quadraticCurveTo(X(s * 1.3), Y(0.55), X(s * 1.9), Y(0.45));
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(X(-1.3), Y(GRILLE.y0 - 0.25));
  pen.quadraticCurveTo(X(0), Y(GRILLE.y0 - 0.05), X(1.3), Y(GRILLE.y0 - 0.25));
  pen.stroke();
}

// The ceiling's dark panels between its ribs, each outlined in steel blue (24, 42, 43).
function drawCeiling(pen, w, h) {
  pen.fillStyle = PAL.ceiling;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1D4E7C';
  pen.lineWidth = 6;
  const c = w / 2;
  const ppm = w / (2 * WALL);
  for (let k = 0; k < 12; k += 1) {
    const a0 = (k * TAU) / 12 + 0.06;
    const a1 = ((k + 1) * TAU) / 12 - 0.06;
    for (const [r0, r1] of [[1.3, 2.55], [2.75, 4.95]]) {
      pen.beginPath();
      pen.arc(c, c, r0 * ppm, a0, a1);
      pen.arc(c, c, r1 * ppm, a1, a0, true);
      pen.closePath();
      pen.stroke();
    }
  }
}

// The window's frame where it rises into the ceiling: one plain dark band over the window, no
// second tier of outlined panels (24, 43).
function drawCrown(pen, w, h) {
  pen.fillStyle = '#0A1630';
  pen.fillRect(0, 0, w, h);
}

function shell(zone) {
  const look = looks();
  // The round wall behind, either side of the flat wall the door is set in.
  const side = Math.PI - Math.asin(DOOR.join / WALL);
  const wall = cel('#FFFFFF', { map: painted(256, 512, drawWall), side: THREE.BackSide });
  for (const [a0, a1] of [[BRIDGE.rear.from, side], [TAU - side, TAU - BRIDGE.rear.from]]) {
    band(zone, WALL, 0, WALL, HIGH + 0.02, a0, a1, wall, 14).name = 'dodgers-bridge-wall';
  }
  // Behind the console, under the window's sill: the wall closes the room there too.
  band(zone, WALL, 0, WALL, SILL.y + 0.02, -ARC - 0.02, ARC + 0.02, look.wall, 40);
  // The flat ceiling, its ribs and hub, and the window's frame sloping up into it over the front.
  const ceiling = put(zone, new THREE.CircleGeometry(WALL + 0.03, 64).rotateX(Math.PI / 2), cel('#FFFFFF', { map: painted(1024, 1024, drawCeiling) }), 0, HIGH, 0);
  ceiling.name = 'dodgers-bridge-ceiling';
  band(zone, HEAD.r, HEAD.y, CROWN.r, CROWN.y, -ARC, ARC, cel('#FFFFFF', { map: painted(1024, 192, drawCrown), side: THREE.BackSide }), 40).name = 'dodgers-window-crown';
  for (let k = 0; k < 12; k += 1) {
    const a = (k * TAU) / 12;
    const front = Math.abs(((a + Math.PI) % TAU) - Math.PI) < ARC;
    bar(zone, polar(a, 1.1, HIGH - 0.05), polar(a, front ? CROWN.r : WALL, HIGH - 0.05), 0.14, 0.1, look.rib, [0, -1, 0]);
  }
  put(zone, new THREE.CylinderGeometry(1.15, 1.15, 0.12, 24), look.rib, 0, HIGH - 0.06, 0).name = 'dodgers-ceiling-hub';
  // The one ceiling panel lit pale cyan, over the front (42, 43).
  const glow = put(zone, new THREE.RingGeometry(2.6, 3.55, 16, 1, Math.PI / 2 - 0.3, 0.6).rotateX(Math.PI / 2), lit(PAL.ceilingLit, { side: THREE.DoubleSide }), 0, HIGH - 0.015, 0);
  glow.name = 'dodgers-ceiling-lit';
}

///////////////
// The window and its bays
///////////////

function windowArc(zone) {
  const look = looks();
  // The glass, leaning in from the sill to the head.
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(HEAD.r + 0.03, SILL.r + 0.03, HEAD.y - SILL.y, 48, 1, true, -ARC, 2 * ARC), mats().glass);
  glass.position.y = (SILL.y + HEAD.y) / 2;
  glass.name = 'dodgers-window';
  glass.userData.outside = 'window';
  zone.add(glass);
  // The sill and the head: square rails along the window's foot and top.
  for (const [r, y, thick] of [[SILL.r - 0.04, SILL.y + 0.04, 0.12], [HEAD.r - 0.05, HEAD.y, 0.16]]) {
    const points = [];
    for (let i = 0; i <= 40; i += 1) points.push(new THREE.Vector3(...polar(-ARC + (i * 2 * ARC) / 40, r, y)));
    put(zone, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, thick / 2, 4, false), look.frame).name = 'dodgers-window-rail';
  }
  // The two slender struts, splayed out a little toward the head (24, 43), running on up the
  // frame into the ceiling as ribs.
  const strutMat = cel(PAL.tealPale);              // slender pale teal, not the frame's blue (24, 43)
  const struts = new THREE.Group();
  struts.name = 'dodgers-window-struts';
  zone.add(struts);
  for (const b of WIN.struts) {
    const top = b + Math.sign(b) * 0.06;
    const a = polar(b, SILL.r - 0.06, SILL.y);
    const c = polar(top, HEAD.r - 0.07, HEAD.y);
    const strut = bar(struts, a, c, 0.09, 0.08, strutMat, polar(b, -1, 0));
    strut.name = 'dodgers-strut';
    bar(zone, c, polar(top, CROWN.r - 0.02, CROWN.y - 0.02), 0.09, 0.07, strutMat, polar(top, -1, -1.2));
  }
  // The window's two end posts, and the caps closing its ends from the glass out to the wall and
  // up to the ceiling, each in the plane of its bearing.
  for (const s of [-1, 1]) {
    const b = s * (ARC - 0.05);
    bar(zone, polar(b, SILL.r - 0.05, SILL.y - 0.02), polar(b, HEAD.r - 0.06, HEAD.y + 0.02), 0.32, 0.18, look.frame, polar(b, -1, 0));
    bar(zone, polar(b, HEAD.r - 0.06, HEAD.y), polar(b, CROWN.r - 0.02, CROWN.y - 0.02), 0.32, 0.14, look.frame, polar(b, -1, -1.2));
    const cap = shapeOf([[SILL.r - 0.05, 0], [WALL + 0.05, 0], [WALL + 0.05, HIGH + 0.02], [CROWN.r, HIGH + 0.02], [HEAD.r - 0.05, HEAD.y], [SILL.r - 0.05, SILL.y]]);
    const end = put(zone, new THREE.ShapeGeometry(cap), look.wallSides);
    end.rotation.y = s * ARC - Math.PI / 2;
    end.name = 'dodgers-window-end';
  }
}

// One arched window bay (17, 18, 41): a flat wall on the chord between the bay's bearings with an
// arched opening over the console wing, the glass behind it, and a fat speckled green arch round it.
function bay(zone, s) {
  const look = looks();
  const mid = (s * (BRIDGE.bays.from + BRIDGE.bays.to)) / 2;
  const half = (BRIDGE.bays.to - BRIDGE.bays.from) / 2;
  const chord = WALL * Math.sin(half) + 0.04;
  const group = new THREE.Group();
  group.name = 'dodgers-bay';
  const [x, , z] = polar(mid, WALL * Math.cos(half));
  group.position.set(x, 0, z);
  group.rotation.y = mid + Math.PI;
  zone.add(group);
  const opening = archPoints(BAY.half, BRIDGE.bays.sill, BAY.spring, BRIDGE.bays.top);
  const face = shapeOf([[-chord, 0], [chord, 0], [chord, HIGH + 0.02], [-chord, HIGH + 0.02]]);
  face.holes.push(pathOf(opening.slice().reverse()));
  put(group, new THREE.ShapeGeometry(face, 10), look.wallFace).name = 'dodgers-bay-wall';
  const pane = put(group, new THREE.ShapeGeometry(shapeOf(opening), 10), mats().glass, 0, 0, -0.05);
  pane.name = 'dodgers-window-bay';
  pane.userData.outside = 'window';
  const curve = (grow, lift) => new THREE.CatmullRomCurve3(archPoints(BAY.half + grow, BRIDGE.bays.sill, BAY.spring, BRIDGE.bays.top + grow, 16).map(([u, v]) => new THREE.Vector3(u, v, lift)));
  put(group, new THREE.TubeGeometry(curve(0.16, 0.06), 48, 0.12, 8, false), look.cone).name = 'dodgers-bay-arch';
  put(group, new THREE.TubeGeometry(curve(0.02, 0.02), 40, 0.04, 5, false), look.wallDeep);
}

///////////////
// The rear door and the grille over it
///////////////

function door(zone) {
  const look = looks();
  const group = new THREE.Group();
  group.name = 'dodgers-rear-door';
  zone.add(group);
  // The flat wall the door is set in, its arched opening through it.
  const outline = shapeOf([[-DOOR.wide, 0], [DOOR.wide, 0], [DOOR.wide, HIGH + 0.02], [-DOOR.wide, HIGH + 0.02]]);
  outline.holes.push(pathOf(archPoints(DOOR.half, 0, DOOR.spring, DOOR.top).reverse()));
  const map = painted(400, 460, drawDoorWall);
  map.repeat.set(1 / (2 * DOOR.wide), 1 / HIGH);
  map.offset.set(0.5, 0);
  const slab = put(group, new THREE.ExtrudeGeometry(outline, { depth: DOOR.front - DOOR.back, bevelEnabled: false, curveSegments: 10 }), [cel('#FFFFFF', { map }), look.wallDeep], 0, 0, DOOR.back);
  slab.name = 'dodgers-door-wall';
  // The two leaves, each half the round-topped door, with half the dark disc on either face.
  const leaves = [-1, 1].map((s) => {
    const points = archPoints(DOOR.half, 0, DOOR.spring, DOOR.top).filter(([x]) => s * x >= -1e-6);
    points.push([0, 0]);
    const leaf = new THREE.Group();
    leaf.name = 'dodgers-door-leaf';
    leaf.userData.side = s;
    put(leaf, new THREE.ExtrudeGeometry(shapeOf(points.map(([x, y]) => [x + s * 0.006, y])), { depth: DOOR.thick, bevelEnabled: false, curveSegments: 8 }), look.door, 0, 0, DOOR.leaf);
    const disc = new THREE.CircleGeometry(DOOR.disc, 24, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    put(leaf, disc, look.disc, s * 0.006, DOOR.discY, DOOR.leaf + DOOR.thick + 0.004);
    put(leaf, disc.clone().rotateX(Math.PI), look.disc, s * 0.006, DOOR.discY, DOOR.leaf - 0.004);
    group.add(leaf);
    return leaf;
  });
  // The slatted grille over the door, wider at its top (41): a dark recess, its frame and slats.
  const grille = new THREE.Group();
  grille.name = 'dodgers-door-grille';
  group.add(grille);
  const g0 = GRILLE.wide / 2 - 0.1;
  const g1 = GRILLE.wide / 2 + 0.08;
  const z = DOOR.front;
  put(grille, new THREE.ShapeGeometry(shapeOf([[-g0, GRILLE.y0], [g0, GRILLE.y0], [g1, GRILLE.y1], [-g1, GRILLE.y1]])), look.grille, 0, 0, z + 0.006);
  for (const s of [-1, 1]) bar(grille, [s * g0, GRILLE.y0, z + 0.04], [s * g1, GRILLE.y1, z + 0.04], 0.07, 0.07, look.frame, [0, 0, 1]);
  bar(grille, [-g0 - 0.03, GRILLE.y0, z + 0.04], [g0 + 0.03, GRILLE.y0, z + 0.04], 0.07, 0.07, look.frame, [0, 0, 1]);
  bar(grille, [-g1 - 0.03, GRILLE.y1, z + 0.04], [g1 + 0.03, GRILLE.y1, z + 0.04], 0.07, 0.07, look.frame, [0, 0, 1]);
  for (let i = 1; i <= 4; i += 1) {
    const y = GRILLE.y0 + (i * (GRILLE.y1 - GRILLE.y0)) / 5;
    const w = g0 + ((g1 - g0) * (y - GRILLE.y0)) / (GRILLE.y1 - GRILLE.y0);
    bar(grille, [-w, y, z + 0.03], [w, y, z + 0.03], 0.045, 0.04, look.frameLit, [0, 0.4, 1]);
  }
  return leaves;
}

// The leaves at `open`, 0 shut to 1 open: each slides into the wall on its own side.
function slide(leaves, open) {
  for (const leaf of leaves) {
    leaf.userData.open = open;
    leaf.position.x = leaf.userData.side * DOOR.half * smooth(open);
  }
}

///////////////
// The two cones
///////////////

// A green cone's outline as [radius, height] from its foot on the floor up into the ceiling: a slim
// stem swelling to a rounded bullet, then the long taper to the top (17 to 20, 41).
const TIP = BRIDGE.cones.tip;
const CONE = [[0, TIP], [0.09, TIP + 0.025], [0.16, TIP + 0.09], [0.22, TIP + 0.2], [0.3, TIP + 0.42], [0.39, TIP + 0.75],
  [0.48, TIP + 1.15], [0.57, TIP + 1.65], [0.65, TIP + 2.2], [BRIDGE.cones.top, HIGH + 0.03]];
function coneAt(y) {
  for (let i = 1; i < CONE.length; i += 1) {
    const [r1, y1] = CONE[i];
    if (y <= y1) {
      const [r0, y0] = CONE[i - 1];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1);
    }
  }
  return BRIDGE.cones.top;
}

function cones(zone) {
  const look = looks();
  return CONES.map(([x, z]) => {
    const group = new THREE.Group();
    group.name = 'dodgers-cone';
    group.position.set(x, 0, z);
    zone.add(group);
    inked(put(group, new THREE.LatheGeometry(CONE.map(([r, y]) => new THREE.Vector2(r, y)), 18), look.cone), 0.02);
    for (const y of RINGS.slice(0, BRIDGE.cones.rings)) {
      const ring = put(group, new THREE.CylinderGeometry(coneAt(y + 0.07) + 0.07, coneAt(y - 0.07) + 0.07, 0.14, 20), look.coneRing, 0, y, 0);
      ring.name = 'dodgers-cone-ring';
      inked(ring, 0.012);
    }
    return group;
  });
}

///////////////
// The captain's chair
///////////////

// The chair arms' inset panels, worked from the seat (22, 33): the port arm's takes off, the
// starboard arm's flies home and, behind it, looks outside. Each a dark plate with its lights,
// raised a little off the arm's top, standing in the room on its own (not in the chair's group,
// so pointing at it is not taken for the seat), with an undrawn box round it so a hand near it
// counts. The console's levers do the same on foot.
const ARM = { y: 0.45, z: 0.2, behind: -0.14, plate: [0.15, 0.024, 0.22] };
function armPads(zone, base) {
  const look = looks();
  const pads = {};
  const pad = (name, s, dz, colors) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(CHAIR.at[0] + s * (CHAIR.half - 0.1), base + ARM.y, CHAIR.at[1] + dz);
    zone.add(group);
    const inner = new THREE.Group();
    group.add(inner);
    put(inner, new THREE.BoxGeometry(...ARM.plate), look.inset);
    colors.forEach((color, k) => put(inner, new THREE.BoxGeometry(0.035, 0.014, 0.035), lit(color), 0, 0.016, -0.06 + k * 0.06));
    put(group, new THREE.BoxGeometry(0.24, 0.14, 0.3), mats().hidden, 0, 0.05, 0);
    return inner;
  };
  pads.depart = pad('dodgers-arm-depart', 1, ARM.z, [PAL.red, PAL.pinkLight, PAL.red]);
  pads.home = pad('dodgers-arm-home', -1, ARM.z, [PAL.green, PAL.pinkLight, PAL.green]);
  pads.radar = pad('dodgers-arm-radar', -1, ARM.z + ARM.behind - 0.12, [PAL.yellow]);
  return pads;
}

// The chair alone in the middle on its dark stepped plinth, facing the window (17, 21, 22, 33, 41):
// a pedestal, a speckled teal seat between long, deep block arms, each with an inset panel of
// lights worked from the seat, and the high square back with a darker upholstered panel on either face.
function chair(zone) {
  const look = looks();
  const group = new THREE.Group();
  group.name = 'dodgers-chair';
  group.position.set(CHAIR.at[0], 0, CHAIR.at[1]);
  zone.add(group);
  const [px, pz] = CHAIR.plinth;
  put(group, new THREE.BoxGeometry(2 * px, CHAIR.step / 2, 2 * pz), look.plinth, 0, CHAIR.step / 4, 0);
  put(group, new THREE.BoxGeometry(2 * px - 0.24, CHAIR.step / 2, 2 * pz - 0.24), look.plinthTop, 0, (3 * CHAIR.step) / 4, 0);
  put(group, new THREE.BoxGeometry(0.5, 0.3, 0.5), look.plinth, 0, CHAIR.step + 0.15, -0.05);
  const base = CHAIR.step + 0.3;
  put(group, new THREE.BoxGeometry(2 * CHAIR.half, 0.08, 0.78), look.chairDeep, 0, base + 0.04, -0.06);
  inked(put(group, new THREE.BoxGeometry(0.68, CHAIR.seat - base - 0.08, 0.62), look.chair, 0, (CHAIR.seat + base + 0.08) / 2, 0), 0.012);
  for (const s of [-1, 1]) {
    const x = s * (CHAIR.half - 0.1);
    inked(put(group, new THREE.BoxGeometry(0.22, 0.42, 0.9), look.chair, x, base + 0.21, 0.0), 0.012);
    const front = put(group, new THREE.CylinderGeometry(0.11, 0.11, 0.42, 12, 1, false, 0, Math.PI), look.chair, x, base + 0.21, 0.45);
    front.rotation.y = -Math.PI / 2;
  }
  // The high square back, its top corners rounded.
  const backW = 0.5;
  const r = 0.14;
  const outline = new THREE.Shape();
  outline.moveTo(-backW, base);
  outline.lineTo(backW, base);
  outline.lineTo(backW, CHAIR.back - r);
  outline.quadraticCurveTo(backW, CHAIR.back, backW - r, CHAIR.back);
  outline.lineTo(-backW + r, CHAIR.back);
  outline.quadraticCurveTo(-backW, CHAIR.back, -backW, CHAIR.back - r);
  outline.closePath();
  const back = put(group, new THREE.ExtrudeGeometry(outline, { depth: 0.2, bevelEnabled: false, curveSegments: 5 }), look.chair, 0, 0, -0.52);
  back.name = 'dodgers-chair-back';
  inked(back, 0.012);
  put(group, new THREE.BoxGeometry(0.62, 0.62, 0.02), look.chairDeep, 0, CHAIR.back - 0.48, -0.315);
  put(group, new THREE.BoxGeometry(0.6, 0.42, 0.02), look.chairDeep, 0, CHAIR.back - 0.38, -0.525);
  group.userData.pads = armPads(zone, base);
  return group;
}

///////////////
// The two stands
///////////////

// The Cadet's squared-spiral relief (28, 43, 44): raised strips spiralling in in square turns.
function spiral(parent, w, h, material) {
  const strips = [];
  let [x0, y0, x1, y1] = [-w / 2 + 0.06, -h / 2 + 0.06, w / 2 - 0.06, h / 2 - 0.06];
  for (let turn = 0; turn < 3 && x1 - x0 > 0.08 && y1 - y0 > 0.08; turn += 1) {
    strips.push([[x0, y0], [x0, y1]], [[x0, y1], [x1, y1]], [[x1, y1], [x1, y0 + 0.08]], [[x1, y0 + 0.08], [x0 + 0.08, y0 + 0.08]]);
    [x0, y0, x1, y1] = [x0 + 0.08, y0 + 0.08, x1 - 0.08, y1 - 0.08];
  }
  for (const [[ax, ay], [bx, by]] of strips) {
    const long = Math.hypot(bx - ax, by - ay) + 0.025;
    put(parent, new THREE.BoxGeometry(ax === bx ? 0.025 : long, ax === bx ? long : 0.025, 0.02), material, (ax + bx) / 2, (ay + by) / 2, 0.035);
  }
}

// The angled green screen's picture: a crosshair over a grid (15, 16).
function drawScreen(pen, w, h) {
  pen.fillStyle = PAL.screenGreen;
  pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6);
  glow.addColorStop(0, 'rgba(230, 255, 190, 0.6)');
  glow.addColorStop(1, 'rgba(60, 140, 60, 0.3)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2F6A2A';
  pen.lineWidth = 2;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / 6, 0);
    pen.lineTo((i * w) / 6, h);
    pen.moveTo(0, (i * h) / 6);
    pen.lineTo(w, (i * h) / 6);
    pen.stroke();
  }
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(w / 2, h / 2, h * 0.28, 0, TAU);
  pen.moveTo(w / 2, h * 0.08);
  pen.lineTo(w / 2, h * 0.92);
  pen.moveTo(w * 0.08, h / 2);
  pen.lineTo(w * 0.92, h / 2);
  pen.stroke();
  pen.strokeStyle = '#0E2A33';
  pen.lineWidth = 10;
  pen.strokeRect(5, 5, w - 10, h - 10);
}

// One stand (14, 15, 16, 29): a sloped panel on an L-shaped post, and a teal mushroom-cap lamp on a
// short post beside it. In its own coordinates the panel faces +z.
function stand(zone, { at: [x, z], cadet }) {
  const look = looks();
  const group = new THREE.Group();
  group.name = cadet ? 'dodgers-stand-cadet' : 'dodgers-stand';
  group.position.set(x, 0, z);
  // The Cadet's turns back to the room's middle, where he stands at it; the others turn to the chair.
  group.rotation.y = cadet ? Math.atan2(-x, -z) : Math.atan2(CHAIR.at[0] - x, CHAIR.at[1] - z);
  zone.add(group);
  const [w, h] = STAND.panel;
  const reach = cadet ? 0.32 : 0.26;                // how far behind the panel the upright stands
  // The L-shaped post: its foot along the floor, the upright at the foot's end, and the bracket
  // forward to the panel's back.
  put(group, new THREE.BoxGeometry(0.1, 0.07, reach + 0.1), look.post, 0, 0.035, -reach / 2);
  bar(group, [0, 0.05, -reach], [0, STAND.high - 0.12, -reach], 0.09, 0.08, look.post, [0, 0, 1]).name = 'dodgers-stand-post';
  bar(group, [0, STAND.high - 0.16, -reach], [0, STAND.high - 0.02, -0.04], 0.09, 0.07, look.post, [0, 1, 0]);
  // The sloped panel, tilted back toward whoever stands at it.
  const panel = new THREE.Group();
  panel.position.set(0, STAND.high, 0);
  panel.rotation.x = -STAND.tilt;
  group.add(panel);
  const plate = put(panel, new THREE.BoxGeometry(w, h, 0.05), cadet ? look.stand : look.post);
  inked(plate, 0.01);
  if (cadet) {
    plate.name = 'dodgers-cadet-panel';
    spiral(panel, w, h, look.relief);
  } else {
    const screen = sign(panel, w - 0.08, h - 0.08, drawScreen, { ppm: 360 });
    screen.position.z = 0.03;
    screen.name = 'dodgers-stand-screen';
  }
  // The mushroom-cap lamp on its short post, beside the panel.
  const side = cadet ? -0.29 : 0.24;
  rod(group, [side, 0, -0.12], [side, 0.66, -0.12], 0.025, look.post, 8);
  const cap = put(group, new THREE.SphereGeometry(0.15, 14, 6, 0, TAU, 0, Math.PI / 2), look.mushroom, side, 0.64, -0.12);
  cap.scale.y = 0.5;
  cap.name = 'dodgers-mushroom-lamp';
  inked(cap, 0.01);
  put(group, new THREE.CircleGeometry(0.15, 14).rotateX(Math.PI / 2), look.post, side, 0.64, -0.12);
  // The Cadet's small stool, beside his panel (21, 43).
  if (cadet) {
    put(group, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), look.relief, 0.17, 0.5, 0.1).name = 'dodgers-cadet-stool';
    rod(group, [0.17, 0, 0.1], [0.17, 0.47, 0.1], 0.035, look.post, 8);
    put(group, new THREE.CylinderGeometry(0.13, 0.14, 0.03, 16), look.post, 0.17, 0.015, 0.1);
  }
  return group;
}

///////////////
// The viewscreen
///////////////

// Its idle picture: the grey cloudy plain of 24 in black and white, with scan lines.
function drawPicture(pen, w, h) {
  pen.fillStyle = PAL.screenGrey;
  pen.fillRect(0, 0, w, h);
  const wave = (i, row) => (h * (row + 0.6)) / 6 + Math.sin(i * 1.3 + row * 2.1) * h * 0.03 + Math.sin(i * 3.7 + row) * h * 0.015;
  pen.fillStyle = '#9E978F';
  for (let row = 0; row < 6; row += 1) {
    pen.beginPath();
    pen.moveTo(0, wave(0, row));
    for (let i = 0; i <= 24; i += 1) pen.lineTo((i * w) / 24, wave(i, row));
    pen.lineTo(w, wave(24, row) + h * 0.07);
    pen.lineTo(0, wave(0, row) + h * 0.07);
    pen.fill();
  }
  pen.strokeStyle = '#EEE9E2';
  pen.lineWidth = 3;
  for (let row = 0; row < 6; row += 1) {
    pen.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      if (i) pen.lineTo((i * w) / 24, wave(i, row));
      else pen.moveTo(0, wave(0, row));
    }
    pen.stroke();
  }
  pen.fillStyle = 'rgba(40, 36, 32, 0.22)';
  for (let y = 0; y < h; y += 5) pen.fillRect(0, y, w, 2);
}

// The viewscreen hung over the window's middle (24, 25, 26): a heavy dark frame with a cyan rim
// round a grey picture, tilted down to the chair, on two dark arms from the ceiling, each with a
// coil spring and a ball knob.
function viewscreen(zone) {
  const look = looks();
  const { at, wide, high, tilt, arms } = VIEWSCREEN;
  const group = new THREE.Group();
  group.name = 'dodgers-viewscreen';
  group.position.set(...at);
  group.rotation.y = Math.PI;
  zone.add(group);
  const tilted = new THREE.Group();
  tilted.rotation.x = tilt;
  tilted.position.y = LIFT;                           // the frame hangs a hand's breadth above its place so a walker at the console's edge keeps the eye clear of its lower edge
  group.add(tilted);
  const depth = 0.16;
  const frame = rounded(wide, high, 0.16);
  frame.holes.push(rounded(wide - 0.2, high - 0.2, 0.12));
  put(tilted, new THREE.ExtrudeGeometry(frame, { depth, bevelEnabled: false, curveSegments: 5 }), [look.screenFrame, look.screenRim], 0, 0, -depth / 2).name = 'dodgers-viewscreen-frame';
  put(tilted, new THREE.PlaneGeometry(wide - 0.1, high - 0.1).rotateY(Math.PI), look.screenFrame, 0, 0, -depth / 2 + 0.01);
  const picture = sign(tilted, wide - 0.16, high - 0.16, drawPicture, { ppm: 300 });
  picture.position.z = depth / 2 - 0.05;
  picture.name = 'dodgers-viewscreen-picture';
  // The arms, plumb from the ceiling: a dark tube, a coil spring round a thin rod, the ball knob
  // with its cross pin, and the stub into the frame's side.
  const hang = new THREE.Group();
  hang.name = 'dodgers-viewscreen-arms';
  zone.add(hang);
  const [, y, z] = at;
  for (const s of [-1, 1]) {
    const x = s * arms;
    const r = Math.hypot(x, z);
    const roof = HEAD.y + ((HEAD.r - r) / (HEAD.r - CROWN.r)) * (CROWN.y - HEAD.y) + 0.05;
    rod(hang, [x, roof, z], [x, y + 0.58, z], 0.055, look.arm, 10).name = 'dodgers-viewscreen-arm';
    put(hang, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), look.arm, x, y + 0.58, z);
    rod(hang, [x, y + 0.58, z], [x, y + 0.06, z], 0.012, look.arm, 6);
    const coil = [];
    for (let i = 0; i <= 64; i += 1) {
      const a = (i / 64) * 6 * TAU;
      coil.push(new THREE.Vector3(x + 0.045 * Math.cos(a), y + 0.5 - (i / 64) * 0.36, z + 0.045 * Math.sin(a)));
    }
    put(hang, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 96, 0.008, 4, false), look.arm).name = 'dodgers-viewscreen-spring';
    put(hang, new THREE.SphereGeometry(0.075, 12, 8), look.knob, x, y, z).name = 'dodgers-viewscreen-knob';
    rod(hang, [x + s * 0.05, y, z], [x + s * 0.17, y, z], 0.012, look.arm, 6);
    put(hang, new THREE.SphereGeometry(0.025, 8, 6), look.knob, x + s * 0.17, y, z);
    rod(hang, [x - s * 0.06, y, z], [s * (wide / 2 - 0.04), y + LIFT, z], 0.02, look.arm, 6);
  }
  return picture;
}

///////////////
// The light
///////////////

// A cool key from the lit ceiling panel over the front, a soft pool over the chair (16), and an
// even fill under them. The console's coloured accent is panel.js's, the zone's third lamp.
function light(zone) {
  const key = new THREE.PointLight('#CFF8FF', 6.5, 12, 1.4);
  key.position.set(0, HIGH - 0.4, 2.7);
  key.name = 'dodgers-bridge-key';
  zone.add(key);
  const pool = new THREE.PointLight('#DDFCEE', 6, 4.2, 1.6);
  pool.position.set(0, HIGH - 1.4, -0.3);
  pool.name = 'dodgers-bridge-pool';
  zone.add(pool);
  const fill = new THREE.HemisphereLight('#A8D8FF', '#0C2238', 0.7);
  fill.name = 'dodgers-bridge-fill';
  zone.add(fill);
}

///////////////
// Build, controls and idle
///////////////

export function build({ zones }) {
  const zone = zones.bridge;
  floor(zone);
  shell(zone);
  windowArc(zone);
  for (const s of [-1, 1]) bay(zone, s);
  const leaves = door(zone);
  // Built open, as it is walked through; idle shuts it while nobody is near.
  slide(leaves, 1);
  const pair = cones(zone);
  const seat = chair(zone);
  for (const each of [...STANDS, CADET]) stand(zone, each);
  const picture = viewscreen(zone);
  light(zone);
  return { leaves, cones: pair, picture, pads: seat.userData.pads, last: null };
}

export const controls = [
  {
    id: CONTROL.helm,
    part: 'dodgers-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit, and fly from here",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: RISE },
  },
  {
    id: CONTROL.screen,
    part: 'dodgers-viewscreen',
    kind: 'screen',
    act: 'sessions',
    label: 'Viewscreen: every session',
    seconds: 0.4,
  },
  ...[
    ['arm-take-off', 'depart', 'depart', 'Chair arm: take off'],
    ['arm-home', 'home', 'home', 'Chair arm: fly home'],
    ['arm-radar', 'radar', 'scanner', 'Chair arm: radar, look outside'],
  ].map(([id, pad, act, label]) => ({
    id,
    part: `dodgers-arm-${pad === 'depart' ? 'depart' : pad}`,
    kind: 'button',
    act,
    label,
    seconds: 0.6,
    move: (p, parts) => {
      const inner = parts?.pads?.[pad];
      if (inner) inner.position.y = -0.012 * Math.sin(Math.PI * clamp(p));
    },
  })),
  {
    id: 'cadet',
    part: 'dodgers-cadet-panel',
    kind: 'panel',
    act: 'reply',
    label: "Cadet's station: answer the latest session",
    seconds: 0.5,
  },
];

// The rear door slides apart as the owner comes near it from either side, at the same pace whatever
// the frame rate.
export function idle(t, parts, drive = {}) {
  if (!parts?.leaves) return;
  const dt = parts.last === null ? 0.1 : clamp(t - parts.last, 0, 0.1);
  parts.last = t;
  const feet = drive.feet;
  const near = !!feet && Math.hypot(feet.x, feet.z - (DOOR.front + DOOR.back) / 2) < DOOR.near && Math.abs(feet.y ?? 0) < 1;
  const open = parts.leaves[0].userData.open ?? 0;
  const next = clamp(open + dt * (near ? 3.2 : -2.2));
  if (next !== open) slide(parts.leaves, next);
}
