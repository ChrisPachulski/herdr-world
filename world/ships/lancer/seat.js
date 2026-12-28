// The Lancer's ejection seat, in the cockpit, in the hull's own coordinates: the seat pan on its
// bucket with the olive cushion, two thigh bolsters either side of the firing handle; the side
// beams, riveted; the back cushion and above it the parachute pack, and the tall headbox with its
// head pad and the risers over its top; the guide rails and the catapult gun behind; the harness
// lying slack (the shoulder straps down the back, the lap straps, the negative-g strap, all to the
// round release box on the pan); the yellow-and-black firing handle between the knees and the
// drogue gun on the headbox's side; the leg restraints from the floor to their garters at the
// cushion's front; the two safety pins with their red tags; and the pilot's own things: the helmet
// on the left sill with its mask and hose, and a kneeboard on the right thigh. No one sits in it.
//
// Real seats of its kind are the references (refs/lancer frames 30, 32 and 33: a Lightning's seat
// in its tub and out of it, and a later seat on a stand); it is the Lancer's own, with its own
// placards and code.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              none: it builds into the cockpit's zone
//   build({ zones })                builds into zones.cockpit and returns what idle moves
//   controls                        the seat
//   idle(t, own, drive)             every frame aboard: the helmet and the pins are on the berth only
//   outside(g, m)                   the headbox seen through the shut canopy from the deck
import { THREE, std, canvasTex, text } from '../../../storyboard/rig.js';
import { smoothed, wear } from '../../../storyboard/shipkit.js';
import { HELM, SEAT, LANDING } from './plan.js';
import { PAL, STENCIL, FACE, CODE, batch, hazard } from './kit.js';

export const AREAS = [];
export const DOORWAYS = [];

///////////////
// Measurements
///////////////

// The seat's back leans back SEAT.recline from upright about its reference point. A point of the
// back is given as [across, along, out]: across in x, along up the back from the reference point,
// out forward of the back's face (negative is behind it). The back's face is where the pilot's
// back and head rest; the seated eye is 0.20 m in front of it.
const R = SEAT.recline;
const [, RY, RZ] = SEAT.ref;
const [COS, SIN] = [Math.cos(R), Math.sin(R)];
const back = (x, along, out = 0) => [x, RY + along * COS + out * SIN, RZ - along * SIN + out * COS];
const TOP = (SEAT.headbox.top - RY) / COS;    // along the back to the headbox's top, 1.21
const PACK = [0.60, 0.92];                    // the parachute pack, along the back
const CUSHION = [0.04, 0.60];                 // the back cushion, along the back
const BEAM = { inner: 0.218, outer: 0.232 };  // the side beams, either side, inside the consoles at 0.24

const BOX = { from: 0.90, deep: SEAT.headbox.deep, half: SEAT.headbox.half };                    // the headbox, from along 0.90 to TOP
const PAN = { back: 2.08, front: SEAT.pan.front, top: SEAT.pan.top, under: 1.97, half: 0.218 };  // the bucket and its cushion
const RAIL = { x: SEAT.rails[1], out: -0.13, from: -0.40, to: 1.16 };                            // the guide rails
const GUN = { out: -0.155, from: -0.215, to: 0.94, r: 0.034 };                                   // the catapult gun between them, its foot on the cross member
const DROGUE = { x: 0.212, out: -0.11, from: 0.60, to: 0.94 };                                   // the drogue gun up the headbox's port side
const HELMET = { at: [0.42, 2.86, 1.66], yaw: -0.52, r: 0.125 };                                 // on the left sill, aft of the canopy handle
const KNEE = { at: [-0.118, 2.272, 2.41], yaw: 0.10, w: 0.15, long: 0.23 };                      // the kneeboard, on the right thigh bolster

// The seat's own colours: its frame a blue black that stands off the tub's grey, the headbox a
// shade lighter, the parachute pack's khaki, the head pad, the leg restraints' blue, the tag red.
const TONE = {
  frame: '#22262B',
  beam: '#30353B',
  headbox: '#4C5258',
  pack: '#6F6649',
  pad: '#2A2D26',
  band: '#5A5440',
  cord: '#3A4E7A',
  tag: '#C8231E',
  helmet: '#D9DCDF',
  visor: '#1A2026',
  mask: '#2A2D30',
  board: '#8E9398',
};

///////////////
// Shapes
///////////////

// How the seat's surfaces wear (wear.js), in a fighter kept in good order: a little grime, and the
// photographed grain of what each is made of over the colour it has. The cockpit has one lamp, in
// front of the headbox; what faces away from it is lit by the wear's own dim fill.
const KEPT = { ship: 'lancer', room: 'room', ahead: 0, scale: 1.2, grime: 0.18, chips: 0, relief: 0.12, spread: 0.12, dirt: '#1B1F26' };
const ENAMEL = { set: 'plastic', setScale: 0.35, setStrength: [1, 2.5, 1.4], fill: 1.5 };
const BRUSHED = { set: 'metal', setScale: 0.25, setStrength: [1.4, 1.6, 1.2], mirror: 0.6, fill: 1.2 };
const CLOTH = { set: 'canvas', setScale: 0.1, setStrength: [0.9, 1.2, 1], fill: 1.4 };
const WEBBING = { set: 'canvas', setScale: 0.09, setStrength: [1, 1.8, 1], fill: 1.3 };
const HIDE = { set: 'leather', setScale: 0.22, setStrength: [0.8, 4, 1.4], fill: 1.4 };
const GRAIN = {
  frame: { ...ENAMEL, fill: 2 },
  beam: { ...ENAMEL, fill: 2 },
  headbox: { ...ENAMEL, fill: 2, grime: 0.3 },
  cushion: CLOTH,
  pack: { ...CLOTH, grime: 0.3 },
  pad: HIDE,
  band: WEBBING,
  harness: WEBBING,
  metal: BRUSHED,
  yellow: { ...ENAMEL, fill: 1 },
  black: { ...ENAMEL, fill: 1 },
  cord: WEBBING,
  board: BRUSHED,
  helmet: { ...ENAMEL, setStrength: [0.8, 1.2, 1.2], fill: 1, mirror: 0.25, grime: 0.12 },
  stripe: { ...ENAMEL, setStrength: [0.8, 1.2, 1.2], fill: 1 },
  visor: { grime: 0.05, relief: 0, spread: 0.05, mirror: 1.2 },
  mask: { set: 'leather', setScale: 0.12, setStrength: [0.6, 2, 1], fill: 1.3 },
};

// Shared between every Lancer built: the materials, made once.
let made = null;
function materials() {
  if (made) return made;
  made = {
    frame: std(TONE.frame, { rough: 0.45, metal: 0.35, flat: false }),
    beam: new THREE.MeshStandardMaterial({ map: beamFace(), roughness: 0.55, metalness: 0.3 }),
    headbox: std(TONE.headbox, { rough: 0.5, metal: 0.3, flat: false }),
    cushion: std(new THREE.Color(PAL.cushion).multiplyScalar(0.68), { rough: 0.95, flat: false }),   // a close weave holds shade between its threads
    pack: new THREE.MeshStandardMaterial({ map: packFace(), roughness: 0.95 }),
    pad: std(new THREE.Color(TONE.pad).multiplyScalar(0.5), { rough: 0.8, flat: false }),   // the one lamp hangs a hand's breadth in front of it
    band: std(TONE.band, { rough: 0.9, flat: false }),
    harness: std(PAL.harness, { rough: 0.9, flat: false }),
    metal: std(PAL.metal, { rough: 0.3, metal: 0.75, flat: false }),
    yellow: std(PAL.hazard, { rough: 0.45, flat: false }),
    black: std('#141518', { rough: 0.5, flat: false }),
    cord: std(TONE.cord, { rough: 0.85, flat: false }),
    board: std(TONE.board, { rough: 0.4, metal: 0.6, flat: false }),
    helmet: std(TONE.helmet, { rough: 0.4, flat: false }),
    stripe: std(PAL.accent, { rough: 0.4, flat: false }),
    visor: std(TONE.visor, { rough: 0.12, metal: 0.6, flat: false }),
    mask: std(TONE.mask, { rough: 0.8, flat: false }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(made[name], { ...KEPT, ...grain });
  return made;
}

// A stuffed or a moulded part: w across, h along, d thick, centred on its middle, its thickness
// along z and its face to +z. Its corners are rounded r and its edges roll over by `edge`; its face
// stands `crown` higher in the middle than at its edge, and `seam` sews a groove round it, or with
// 'piped' a corded welt between two grooves. Its picture, if it wears one, is laid by [x, y].
const GROOVE = [[0.005, 0], [0.008, 0.003], [0.011, 0]];
const PIPED = [[0.003, 0], [0.005, 0.0025], [0.0062, 0], [0.008, -0.0018], [0.01, -0.0024], [0.012, -0.0018], [0.0138, 0], [0.015, 0.0025], [0.018, 0]];
const TURNS = 5;   // the faces round one corner
function pillow(w, h, d, r = 0.05, edge = 0.015, { crown = 0, seam = false } = {}) {
  const outline = (inset, z) => {
    const [x, y] = [w / 2 - inset, h / 2 - inset];
    const c = Math.min(Math.max(0.002, r - inset), x, y);
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], quarter) => Array.from({ length: TURNS + 1 }, (_, i) => {
      const angle = (quarter + i / TURNS) * (Math.PI / 2);
      return [sx * (x - c) + c * Math.cos(angle), sy * (y - c) + c * Math.sin(angle), z];
    }));
  };
  const face = d / 2 - crown;
  const roll = (turn, z) => outline(edge * (1 - Math.cos(turn)), z + edge * Math.sin(turn));
  const rings = [-1, -0.5, 0].map((k) => roll((k * Math.PI) / 2, edge - d / 2));
  for (const k of [0, 0.25, 0.5, 0.75, 1]) rings.push(roll((k * Math.PI) / 2, face - edge));
  if (seam) for (const [inset, down] of seam === 'piped' ? PIPED : GROOVE) rings.push(outline(edge + inset, face - down));
  const rim = rings[rings.length - 1];
  if (crown) for (const t of [0.25, 0.55]) rings.push(rim.map(([x, y]) => [x * (1 - t), y * (1 - t), face + crown * (1 - (1 - t) ** 2)]));
  const points = [];
  const n = rim.length;
  const last = rings[rings.length - 1];
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    points.push([0, 0, -d / 2], rings[0][j], rings[0][i], [0, 0, d / 2], last[i], last[j]);
    for (let k = 0; k + 1 < rings.length; k += 1) {
      const [a, b, c, e] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      points.push(a, b, c, a, c, e);
    }
  }
  return smoothed(loose(points), 1);
}

// Loose triangles, three points each, their picture laid by [x, y].
function loose(points) {
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y]), 2));
}

// A matrix that places a shape on the back: at [x, along, out], leaning with the back, and turned
// a further `tilt` about x.
function onBack(x, along, out, tilt = 0) {
  const at = new THREE.Vector3(...back(x, along, out));
  return new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-R + tilt, 0, 0)), new THREE.Vector3(1, 1, 1));
}

// A path through points, each corner between them turned in `steps` over `ease` metres either side.
function eased(points, ease, steps) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const path = [at[0]];
  for (let i = 1; i + 1 < at.length; i += 1) {
    const [before, after] = [at[i - 1], at[i + 1]].map((other) => at[i].clone().lerp(other, Math.min(0.45, ease / at[i].distanceTo(other))));
    const bend = new THREE.QuadraticBezierCurve3(before, at[i], after);
    path.push(...bend.getPoints(steps));
  }
  path.push(at[at.length - 1]);
  return path;
}

// A strap of webbing through points into a batch, in one length: w wide, h thick, its width lying
// toward `side` and its edges rounded.
function strap(b, points, w, h, material, side = [1, 0, 0]) {
  const path = eased(points, 0.022, 3);
  const [x, y, c] = [w / 2, h / 2, h * 0.3];
  const outline = [[x, y - c], [x - c, y], [c - x, y], [-x, y - c], [-x, c - y], [c - x, -y], [x - c, -y], [x, c - y]];
  const rings = path.map((p, i) => {
    const along = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const u = new THREE.Vector3(...side).addScaledVector(along, -along.dot(new THREE.Vector3(...side))).normalize();
    const v = along.clone().cross(u);
    return outline.map(([k, l]) => p.clone().addScaledVector(u, k).addScaledVector(v, l).toArray());
  });
  const tris = [];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    outline.forEach((_, k) => {
      const next = (k + 1) % outline.length;
      const [a, e, f, g] = [rings[i][k], rings[i][next], rings[i + 1][next], rings[i + 1][k]];
      tris.push(a, e, f, a, f, g);
    });
  }
  const [head, foot] = [rings[0], rings[rings.length - 1]];
  for (let k = 1; k + 1 < outline.length; k += 1) tris.push(head[0], head[k + 1], head[k], foot[0], foot[k], foot[k + 1]);
  b.add(smoothed(loose(tris), 1), material);
}

// A harness adjuster: a rounded plate with two slots, the webbing seen through them; its width across
// the strap in x, its thickness along z.
function buckle() {
  const [w, h, d, e] = [0.055, 0.035, 0.012, 0.0015];
  const slab = (path, x, y, half, high, r) => {
    path.moveTo(x - half + r, y - high);
    path.lineTo(x + half - r, y - high);
    path.quadraticCurveTo(x + half, y - high, x + half, y - high + r);
    path.lineTo(x + half, y + high - r);
    path.quadraticCurveTo(x + half, y + high, x + half - r, y + high);
    path.lineTo(x - half + r, y + high);
    path.quadraticCurveTo(x - half, y + high, x - half, y + high - r);
    path.lineTo(x - half, y - high + r);
    path.quadraticCurveTo(x - half, y - high, x - half + r, y - high);
    return path;
  };
  const plate = slab(new THREE.Shape(), 0, 0, w / 2, h / 2, 0.007);
  for (const y of [-0.0075, 0.0075]) plate.holes.push(slab(new THREE.Path(), 0, y, 0.0205, 0.004, 0.002));
  const g = new THREE.ExtrudeGeometry(plate, { depth: d - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1, curveSegments: 3 });
  return smoothed(g.translate(0, 0, e - d / 2), 0.9);
}

// A cord or a hose through points into a batch, in one smooth length of radius r.
function cord(b, points, r, material, along = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  b.add(new THREE.TubeGeometry(curve, along, r, 10), material);
}

// A turned part into the batch's hands: its outline as [radius, height] from its foot to its head.
const turned = (outline, sides = 24) => new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides);
// A cylinder r by h with its two rims eased by e.
const drum = (r, h, e = 0.003, sides = 20) => turned([[0, -h / 2], [r - e, -h / 2], [r - e * 0.3, e * 0.3 - h / 2], [r, e - h / 2], [r, h / 2 - e], [r - e * 0.3, h / 2 - e * 0.3], [r - e, h / 2], [0, h / 2]], sides);

// A canvas laid on a part and lit with it: w by h metres, drawn by `draw`, at `at`, turned by
// [rx, ry, rz] in `order`. `clear` leaves what is not drawn see-through. Worn as the seat is (`grain`)
// and pushed toward the eye in depth so it never fights the face under it.
function decal(parent, w, h, draw, { at, turn = [0, 0, 0], order = 'XYZ', ppm = 700, clear = false, double = false, rough = 0.75, grain = { ...ENAMEL, setStrength: [0.6, 1.4, 1] } }) {
  const map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  const material = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, transparent: clear, alphaTest: clear ? 0.4 : 0, side: double ? THREE.DoubleSide : THREE.FrontSide });
  wear(material, { ...KEPT, ...grain });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn, order);
  parent.add(mesh);
  return mesh;
}

///////////////
// Drawing
///////////////

// One line of lettering kept inside `max` pixels, squeezed across if it would run over.
function line(pen, string, x, y, max, size, { color = '#F2F2F2', weight = 700, family = STENCIL, align = 'center' } = {}) {
  pen.save();
  pen.font = `${weight} ${size}px ${family}`;
  const wide = pen.measureText(string)?.width;
  const squeeze = Number.isFinite(wide) && wide > max ? max / wide : 1;
  pen.translate(x, y);
  pen.scale(squeeze, 1);
  text(pen, string, 0, 0, { font: `${weight} ${size}px ${family}`, color, align, base: 'middle' });
  pen.restore();
}

// Rivets along a path of points, `gap` pixels apart: a light head over a dark shadow.
function rivets(pen, points, gap, r = 2.2) {
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / gap));
    for (let k = 0; k < n; k += 1) {
      const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      pen.fillStyle = 'rgba(0, 0, 0, 0.55)';
      pen.beginPath();
      pen.arc(x + 0.8, y + 1, r, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#8C939B';
      pen.beginPath();
      pen.arc(x, y, r * 0.8, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A recessed panel: a darker inset with a light lower lip and a dark upper one.
function recess(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
  pen.fillStyle = '#272B30';
  pen.fill();
  pen.lineWidth = 2;
  pen.strokeStyle = '#596068';
  pen.beginPath();
  pen.moveTo(x + r, y + h);
  pen.lineTo(x + w - r, y + h);
  pen.stroke();
  pen.strokeStyle = '#15181B';
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.lineTo(x + w - r, y);
  pen.stroke();
}

// The side beam's outline in [z, y] of the hull: low along the pan, rising up the back to the
// shoulder, round over the top and down behind the rails to the floor.
const zy = (p) => [p[2], p[1]];
const BEAM_PATH = [
  [PAN.front - 0.02, PAN.under],
  [PAN.front - 0.02, PAN.top - 0.045],
  zy(back(0, 0.0, -0.02)),
  zy(back(0, 0.55, -0.02)),
  zy(back(0, 0.585, -0.06)),
  zy(back(0, 0.57, -0.14)),
  zy(back(0, 0.52, -0.17)),
  zy(back(0, -0.32, -0.17)),
  [2.30, 1.86],
];
const BEAM_BOX = { z: [1.70, 2.52], y: [1.82, 2.76], ppm: 300 };

// The side beam's face, mapped onto it by its own [z, y]: dark grey plate, two lightening
// recesses, rivets round its edge.
function beamFace() {
  const { z, y, ppm } = BEAM_BOX;
  const [w, h] = [Math.round((z[1] - z[0]) * ppm), Math.round((y[1] - y[0]) * ppm)];
  const px = ([pz, py]) => [(pz - z[0]) * ppm, (y[1] - py) * ppm];
  const texture = canvasTex(w, h, (pen) => {
    pen.fillStyle = TONE.beam;
    pen.fillRect(0, 0, w, h);
    const mid = BEAM_PATH.reduce((s, p) => [s[0] + p[0] / BEAM_PATH.length, s[1] + p[1] / BEAM_PATH.length], [0, 0]);
    const inset = BEAM_PATH.map(([pz, py]) => px([pz + (mid[0] - pz) * 0.1, py + (mid[1] - py) * 0.1]));
    rivets(pen, [...inset, inset[0]], 13);
    // The recesses: one in the pan's side, one up the back.
    const [a, b] = [px([2.44, 2.17]), px([2.16, 2.01])];
    recess(pen, b[0], a[1], a[0] - b[0], b[1] - a[1], 8);
    const [c, d] = [px(zy(back(0, 0.42, -0.06))), px(zy(back(0, 0.10, -0.13)))];
    recess(pen, Math.min(c[0], d[0]), c[1], Math.abs(d[0] - c[0]) + 10, d[1] - c[1], 8);
  });
  texture.repeat.set(1 / (z[1] - z[0]), 1 / (y[1] - y[0]));
  texture.offset.set(-z[0] / (z[1] - z[0]), -y[0] / (y[1] - y[0]));
  return texture;
}

// A red remove-before-flight tag, its lettering running down its length.
function drawTag(pen, w, h) {
  pen.fillStyle = TONE.tag;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#F4E9E6';
  pen.lineWidth = Math.max(1, w * 0.06);
  pen.strokeRect(w * 0.12, h * 0.04, w * 0.76, h * 0.92);
  pen.save();
  pen.translate(w / 2, h / 2);
  pen.rotate(Math.PI / 2);
  line(pen, 'REMOVE BEFORE FLIGHT', 0, 0, h * 0.84, Math.round(w * 0.5));
  pen.restore();
}

// The kneeboard's page: the Lancer's checks before take-off, in pencil-grey type on white.
const CHECKS = [['SEAT PINS', 'OUT'], ['HARNESS', 'LOCKED'], ['CANOPY', 'SHUT'], ['LADDER', 'STOWED'], ['BURNER', 'CHECK'], ['RADAR', 'STBY']];
function drawPage(pen, w, h) {
  pen.fillStyle = '#ECEBE4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.accent;
  pen.fillRect(0, 0, w, h * 0.13);
  line(pen, `${CODE} BEFORE TAKE-OFF`, w / 2, h * 0.066, w * 0.9, Math.round(h * 0.075));
  const row = (h * 0.70) / CHECKS.length;
  CHECKS.forEach(([what, state], i) => {
    const y = h * 0.20 + row * (i + 0.5);
    line(pen, `${i + 1}  ${what}`, w * 0.07, y, w * 0.55, Math.round(row * 0.5), { color: '#2B2F34', align: 'left', family: FACE });
    line(pen, state, w * 0.93, y, w * 0.32, Math.round(row * 0.5), { color: '#2B2F34', align: 'right', family: FACE });
    pen.fillStyle = 'rgba(43, 47, 52, 0.35)';
    pen.fillRect(w * 0.07, y + row * 0.42, w * 0.86, 1);
  });
  pen.strokeStyle = '#2B2F34';
  pen.lineWidth = 1.5;
  pen.strokeRect(w * 0.07, h * 0.91, w * 0.86, h * 0.05);
  line(pen, 'FUEL ____  BINGO ____', w / 2, h * 0.935, w * 0.82, Math.round(h * 0.035), { color: '#2B2F34', family: FACE });
}

// The harness release box's face: a black disc, a bright ring, the button and its legend.
function drawRelease(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, w * 0.48];
  pen.fillStyle = '#17191C';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#B9BEC4';
  pen.lineWidth = w * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = '#4A4F55';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.30, 0, Math.PI * 2);
  pen.fill();
  line(pen, 'PRESS', cx, cy - r * 0.52, r * 1.1, Math.round(r * 0.26));
  line(pen, 'TURN TO RELEASE', cx, cy + r * 0.52, r * 1.3, Math.round(r * 0.2));
}

// The headbox's port side: riveted plate, a red danger triangle and the seat's own placard.
function drawHeadboxSide(pen, w, h) {
  pen.fillStyle = TONE.headbox;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2A2E33';
  pen.lineWidth = 3;
  pen.strokeRect(4, 4, w - 8, h - 8);
  rivets(pen, [[10, 10], [w - 10, 10], [w - 10, h - 10], [10, h - 10], [10, 10]], 16, 2.4);
  const [tx, ty, ts] = [w * 0.30, h * 0.36, w * 0.20];
  pen.fillStyle = TONE.tag;
  pen.beginPath();
  pen.moveTo(tx, ty + ts);
  pen.lineTo(tx - ts, ty - ts * 0.75);
  pen.lineTo(tx + ts, ty - ts * 0.75);
  pen.closePath();
  pen.fill();
  line(pen, 'DANGER', tx, ty - ts * 0.35, ts * 1.2, Math.round(ts * 0.32));
  pen.fillStyle = '#E4E2DA';
  pen.fillRect(w * 0.56, h * 0.18, w * 0.36, h * 0.30);
  line(pen, 'EJECTION', w * 0.74, h * 0.26, w * 0.32, Math.round(h * 0.07), { color: '#2B2F34' });
  line(pen, 'SEAT', w * 0.74, h * 0.36, w * 0.32, Math.round(h * 0.07), { color: '#2B2F34' });
  line(pen, 'LIVE', w * 0.74, h * 0.44, w * 0.32, Math.round(h * 0.05), { color: TONE.tag });
  hazard(pen, w * 0.08, h * 0.70, w * 0.84, h * 0.12, 7);
  line(pen, `${CODE}  PORT`, w / 2, h * 0.90, w * 0.8, Math.round(h * 0.06), { color: '#D0D3D6' });
}

// The beam's warning placard: red, white-edged, its lettering inside it.
function drawWarning(pen, w, h) {
  pen.fillStyle = TONE.tag;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#F2F2F2';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  line(pen, 'WARNING', w / 2, h * 0.32, w * 0.84, Math.round(h * 0.28));
  line(pen, 'LIVE CARTRIDGES', w / 2, h * 0.68, w * 0.84, Math.round(h * 0.2));
}

// The bucket's front: the survival kit's lid, riveted, with its stencils and a striped strip.
function drawPanFront(pen, w, h) {
  pen.fillStyle = '#2C3035';
  pen.fillRect(0, 0, w, h);
  rivets(pen, [[8, 8], [w - 8, 8], [w - 8, h - 8], [8, h - 8], [8, 8]], 18, 2.2);
  pen.fillStyle = '#E4E2DA';
  pen.fillRect(w * 0.60, h * 0.40, w * 0.30, h * 0.26);
  line(pen, 'SURVIVAL KIT', w * 0.75, h * 0.53, w * 0.27, Math.round(h * 0.13), { color: '#2B2F34' });
  pen.fillStyle = '#E4E2DA';
  pen.fillRect(w * 0.10, h * 0.40, w * 0.22, h * 0.26);
  line(pen, CODE, w * 0.21, h * 0.53, w * 0.19, Math.round(h * 0.15), { color: '#2B2F34' });
  hazard(pen, w * 0.08, h * 0.80, w * 0.84, h * 0.09, 10);
}

// The parachute pack's face: khaki canvas, its seams stitched, two webbing bands across it, the
// pack's stencil in ink. Mapped by the pack's own size, its middle at the face's middle.
const PACK_FACE = { w: 0.40, h: PACK[1] - PACK[0], ppm: 500 };
function packFace() {
  const { w: mw, h: mh, ppm } = PACK_FACE;
  const texture = canvasTex(Math.round(mw * ppm), Math.round(mh * ppm), (pen, w, h) => {
    pen.fillStyle = TONE.pack;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#4C4632';
    pen.lineWidth = 3;
    pen.strokeRect(9, 9, w - 18, h - 18);
    pen.strokeStyle = '#9C9271';
    pen.lineWidth = 1;
    pen.setLineDash([4, 3]);
    pen.strokeRect(14, 14, w - 28, h - 28);
    pen.setLineDash([]);
    for (const at of [0.26, 0.74]) {
      pen.fillStyle = '#5A5440';
      pen.fillRect(0, h * at - 7, w, 14);
      pen.fillStyle = '#9C9271';
      for (let x = 4; x < w; x += 7) pen.fillRect(x, h * at - 5, 3, 1);
    }
    line(pen, 'PARACHUTE', w / 2, h * 0.45, w * 0.6, Math.round(h * 0.09), { color: '#2E2B20' });
    line(pen, `${CODE}  PACK 1`, w / 2, h * 0.56, w * 0.5, Math.round(h * 0.06), { color: '#2E2B20' });
  });
  texture.repeat.set(1 / PACK_FACE.w, 1 / PACK_FACE.h);
  texture.offset.set(0.5, 0.5);
  return texture;
}

///////////////
// The helmet's own shapes
///////////////

// A point r from the helmet's middle: `across` radians round from its front, `down` from its crown.
const onHelmet = (r, across, down) => [r * Math.sin(down) * Math.sin(across), r * Math.cos(down), r * Math.sin(down) * Math.cos(across)];

// The visor, one moulded lens with rounded corners, standing 6 mm off the shell of radius r and
// turned in to it all round its edge.
function lens(r) {
  const sides = 40;
  const [wide, high, middle] = [1.15, Math.PI * 0.1, Math.PI * 0.44];
  const rings = [[1, -0.001], [0.992, 0.003], [0.965, 0.0055], [0.92, 0.006], [0.65, 0.006], [0.33, 0.006]].map(([size, out]) => Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2;
    const [c, d] = [Math.cos(t), Math.sin(t)].map((v) => Math.sign(v) * Math.abs(v) ** 0.45);
    return onHelmet(r + out, c * size * wide, middle - d * size * high);
  }));
  const tris = [];
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    for (let k = 0; k + 1 < rings.length; k += 1) {
      const [a, b, c, e] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      tris.push(a, b, c, a, c, e);
    }
    const last = rings[rings.length - 1];
    tris.push(onHelmet(r + 0.006, 0, middle), last[i], last[j]);
  }
  return loose(tris);
}

// The stripe over the crown from the visor's top to the nape, one width all the way: `half` either side.
function crownStripe(r, half) {
  const [from, to, steps] = [Math.PI * 0.345, -Math.PI * 0.6, 24];
  const edge = (i, side) => {
    const down = from + ((to - from) * i) / steps;
    const x = side * half;
    const flat = Math.sqrt(r * r - x * x);
    return [x, flat * Math.cos(down), flat * Math.sin(down)];
  };
  const tris = [];
  for (let i = 0; i < steps; i += 1) {
    const [a, b, c, e] = [edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1)];
    tris.push(a, b, c, a, c, e);
  }
  return loose(tris);
}

///////////////
// The seat
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const M = materials();
  const b = batch();

  // The bucket under the pan, and the side beams either side of it, their faces riveted.
  b.add(new THREE.BoxGeometry(PAN.half * 2, PAN.top - 0.07 - PAN.under, PAN.front - PAN.back), M.frame, 0, (PAN.under + PAN.top - 0.07) / 2, (PAN.front + PAN.back) / 2);
  const round = eased([...BEAM_PATH, ...BEAM_PATH.slice(0, 2)].map(([z, y]) => [z, y, 0]), 0.022, 3).slice(1, -1);
  const outline = new THREE.Shape(round.map(({ x, y }) => new THREE.Vector2(x, y)));
  const ease = 0.004;
  for (const side of [-1, 1]) {
    const plate = new THREE.ExtrudeGeometry(outline, { depth: BEAM.outer - BEAM.inner - 2 * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2 });
    b.add(smoothed(plate, 0.9), M.beam, side > 0 ? BEAM.outer - ease : -BEAM.inner - ease, 0, 0, -Math.PI / 2);
  }
  // The back plate behind the cushions, and the cross member low between the beams, behind the
  // bucket's foot: it and the gun's foot on it stay over the headroom of the pad in the well (PIT).
  b.put(new THREE.BoxGeometry(BOX.half * 2 - 0.02, 1.05, 0.04), M.frame, onBack(0, 0.42, -0.07));
  b.put(new THREE.BoxGeometry(BEAM.inner * 2, 0.05, 0.10), M.frame, onBack(0, -0.19, -0.12));

  // The guide rails behind the back, the catapult gun between them with its collars and its
  // cartridge head under the headbox, and the slippers that run on the rails.
  for (const side of [-1, 1]) {
    b.bar(back(side * RAIL.x, RAIL.from, RAIL.out), back(side * RAIL.x, RAIL.to, RAIL.out), 0.026, 0.04, M.metal);
    for (const along of [0.05, 0.75]) b.put(new THREE.BoxGeometry(0.04, 0.07, 0.05), M.frame, onBack(side * RAIL.x, along, RAIL.out + 0.01));
  }
  b.put(new THREE.BoxGeometry(RAIL.x * 2, 0.04, 0.03), M.frame, onBack(0, 1.10, RAIL.out));
  b.put(drum(GUN.r, GUN.to - GUN.from), M.metal, onBack(0, (GUN.from + GUN.to) / 2, GUN.out));
  for (const along of [-0.20, 0.20, 0.60]) b.put(drum(GUN.r + 0.008, 0.035), M.frame, onBack(0, along, GUN.out));
  b.put(drum(0.05, 0.08, 0.008), M.yellow, onBack(0, GUN.to - 0.02, GUN.out));

  // The headbox: its body, its head pad; the
  // drogue gun up its port side, yellow-capped with a black band; the face-blind loop folded back
  // over its top.
  const boxLong = TOP - BOX.from;
  const boxMid = [BOX.from + boxLong / 2, -0.03 - (BOX.deep - 0.03) / 2];
  b.put(pillow(BOX.half * 2, boxLong, BOX.deep - 0.03, 0.05, 0.02), M.headbox, onBack(0, ...boxMid));
  // Its face is a pressed cover on a joint line, held by a screw in each corner and one half way up
  // each side; the head pad on it is stuffed leather, its edge piped.
  b.put(pillow(BOX.half * 2 - 0.05, boxLong - 0.05, 0.006, 0.034, 0.0022), M.headbox, onBack(0, boxMid[0], -0.0295));
  for (const side of [-1, 1]) {
    for (const k of [-1, 0, 1]) b.put(drum(0.0065, 0.003, 0.001, 16).rotateX(Math.PI / 2), M.metal, onBack(side * (BOX.half - 0.04), boxMid[0] + k * (boxLong / 2 - 0.043), -0.0258));
  }
  b.put(pillow(0.22, 0.20, 0.035, 0.05, 0.014, { crown: 0.009, seam: 'piped' }), M.pad, onBack(0, 1.06, -0.0175));
  b.tube(back(DROGUE.x, DROGUE.from, DROGUE.out), back(DROGUE.x, DROGUE.to, DROGUE.out), 0.018, M.metal, 18);
  b.tube(back(DROGUE.x, DROGUE.from - 0.02, DROGUE.out), back(DROGUE.x, DROGUE.from + 0.05, DROGUE.out), 0.021, M.yellow, 18);
  b.tube(back(DROGUE.x, 0.76, DROGUE.out), back(DROGUE.x, 0.80, DROGUE.out), 0.0205, M.black, 18);
  for (let k = 0; k < 6; k += 1) {
    const g = new THREE.TorusGeometry(0.07, 0.008, 10, 4, Math.PI / 6);
    g.rotateZ((k * Math.PI) / 6);
    g.rotateX(-Math.PI / 2 + 0.35);
    b.put(g, k % 2 ? M.black : M.yellow, onBack(0, TOP + 0.01, -0.07));
  }

  // The parachute pack over the shoulders and the back cushion under it, both forward to the back's
  // face; the pan's cushion: a seat across the back and two thigh bolsters either side of the handle,
  // rising a little to the front. The cushions are the part pointed at to sit.
  const soft = batch();
  soft.put(pillow(0.40, CUSHION[1] - CUSHION[0], 0.05, 0.05, 0.02, { crown: 0.01, seam: true }), M.cushion, onBack(0, (CUSHION[0] + CUSHION[1]) / 2, -0.025));
  soft.add(pillow(PAN.half * 2 + 0.004, 0.20, 0.06, 0.04, 0.02, { crown: 0.008, seam: true }), M.cushion, 0, PAN.top - 0.03, PAN.back + 0.10, 0, -Math.PI / 2);
  for (const side of [-1, 1]) soft.add(pillow(0.19, 0.31, 0.07, 0.05, 0.026, { crown: 0.012, seam: true }), M.cushion, side * 0.125, PAN.top - 0.035, PAN.front - 0.155, 0, -Math.PI / 2 - 0.05);
  const [cushion] = soft.done(zone, false);
  cushion.name = 'lancer-seat';
  b.put(pillow(0.40, PACK[1] - PACK[0], 0.08, 0.05, 0.022, { crown: 0.01 }), M.pack, onBack(0, (PACK[0] + PACK[1]) / 2, -0.04));
  // The two bands of webbing that hold the pack shut, over its face and round its sides, where they are drawn on it.
  const lie = [[0.2015, -0.04], [0.2, -0.018], [0.18, -0.0075], [0.13, -0.004], [0.07, -0.0003]];
  for (const along of [0.26, 0.74].map((k) => PACK[1] - k * (PACK[1] - PACK[0]))) {
    strap(b, [...lie.map(([x, out]) => back(-x, along, out)), ...lie.map(([x, out]) => back(x, along, out)).reverse()], 0.03, 0.003, M.band, [0, COS, -SIN]);
  }

  // The harness lying slack: the shoulder straps, in one length from over the headbox's top down
  // its face, the pack and the cushion and over the pan,
  // their adjusters; the lap straps from the beams; the negative-g strap up between the bolsters;
  // all to the round release box.
  const release = [0, PAN.top + 0.027, 2.31];
  for (const side of [-1, 1]) {
    strap(b, [back(side * 0.13, TOP + 0.006, -0.24), back(side * 0.13, TOP + 0.006, -0.035), back(side * 0.13, TOP - 0.03, -0.024), back(side * 0.125, PACK[1] + 0.01, -0.024), back(side * 0.11, PACK[1] - 0.02, 0.008), back(side * 0.095, PACK[0], 0.010), back(side * 0.08, 0.30, 0.008), back(side * 0.07, 0.07, 0.012), [side * 0.06, PAN.top + 0.010, 2.16], [side * 0.035, PAN.top + 0.018, 2.27]], 0.045, 0.006, M.harness);
    b.put(buckle(), M.metal, onBack(side * 0.088, 0.46, 0.016));
    strap(b, [[side * (BEAM.inner - 0.005), PAN.top - 0.045, 2.11], [side * 0.18, PAN.top + 0.010, 2.17], [side * 0.05, PAN.top + 0.018, 2.29]], 0.045, 0.006, M.harness, [0, 0, 1]);
    b.add(buckle().rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), M.metal, side * 0.17, PAN.top + 0.016, 2.19, side * 0.6);
  }
  strap(b, [[0, PAN.top - 0.07, PAN.front - 0.03], [0, PAN.top - 0.01, 2.43], [0, PAN.top + 0.016, 2.35]], 0.04, 0.006, M.harness);
  b.add(drum(0.0485, 0.022, 0.0025, 32), M.black, ...release);
  decal(zone, 0.092, 0.092, drawRelease, { at: [release[0], release[1] + 0.0115, release[2]], turn: [-Math.PI / 2, Math.PI, 0], order: 'YXZ', ppm: 900, clear: true, rough: 0.5 });

  // The firing handle between the knees: a loop striped yellow and black, leaning toward the pilot,
  // out of its housing at the pan's front.
  const [hx, hy, hz] = SEAT.handle;
  b.add(new THREE.BoxGeometry(0.13, 0.035, 0.05), M.frame, hx, hy - 0.055, hz - 0.015);
  for (let k = 0; k < 8; k += 1) {
    const g = new THREE.TorusGeometry(0.047, 0.0095, 10, 4, Math.PI / 8);
    g.rotateZ((k * Math.PI) / 8);
    b.add(g, k % 2 ? M.black : M.yellow, hx, hy - 0.04, hz, 0, -0.45);
  }

  // The leg restraints: from their anchors on the floor up to the snubbers on the bucket's front,
  // on up to the garters hanging at the bolsters' front.
  for (const side of [-1, 1]) {
    const snub = [side * 0.15, PAN.under + 0.06, PAN.front - 0.005];
    const garter = [side * 0.14, PAN.top - 0.03, PAN.front + 0.014];
    b.add(new THREE.BoxGeometry(0.05, 0.04, 0.03), M.frame, ...snub);
    b.add(new THREE.BoxGeometry(0.04, 0.012, 0.04), M.metal, side * 0.14, 1.866, 2.86);
    cord(b, [[side * 0.14, 1.87, 2.86], [side * 0.145, 1.92, 2.70], [snub[0], snub[1] - 0.01, snub[2] + 0.02]], 0.006, M.cord);
    cord(b, [[snub[0], snub[1] + 0.01, snub[2] + 0.02], [garter[0], garter[1] - 0.028, garter[2]]], 0.006, M.cord);
    b.add(new THREE.TorusGeometry(0.028, 0.006, 10, 20), M.cord, ...garter);
  }

  // The kneeboard on the right thigh: its plate and clip, the page on it facing the pilot.
  const kb = new THREE.Group();
  kb.position.set(...KNEE.at);
  kb.rotation.y = KNEE.yaw;
  zone.add(kb);
  const k = batch();
  k.add(pillow(KNEE.w, KNEE.long, 0.006, 0.012, 0.002), M.board, 0, 0, 0, 0, -Math.PI / 2);
  k.add(new THREE.BoxGeometry(KNEE.w * 0.66, 0.014, 0.03), M.black, 0, 0.007, KNEE.long / 2 - 0.02);
  k.add(new THREE.BoxGeometry(0.03, 0.008, 0.012), M.metal, 0, 0.016, KNEE.long / 2 - 0.02);
  k.done(kb, false);
  decal(kb, KNEE.w - 0.016, KNEE.long - 0.05, drawPage, { at: [0, 0.0035, -0.016], turn: [-Math.PI / 2, Math.PI, 0], order: 'YXZ', ppm: 1000, rough: 0.9 });

  // The placards: the headbox's port side, the warning on the port beam, the bucket's front.
  decal(zone, BOX.deep - 0.05, boxLong - 0.04, drawHeadboxSide, { at: back(BOX.half + 0.0015, ...boxMid), turn: [-R, Math.PI / 2, 0], ppm: 800, rough: 0.5 });
  decal(zone, 0.11, 0.055, drawWarning, { at: back(BEAM.outer + 0.0015, 0.36, -0.10), turn: [-R, Math.PI / 2, 0], ppm: 1000 });
  decal(zone, PAN.half * 2 - 0.02, PAN.top - 0.07 - PAN.under - 0.01, drawPanFront, { at: [0, (PAN.under + PAN.top - 0.07) / 2, PAN.front + 0.0015], ppm: 700 });
  b.done(zone, false);

  // The safety pins, out before flight: one through the firing handle's housing, one in the
  // drogue gun's sear on the headbox, each with its ring and its red tag.
  const pins = new THREE.Group();
  pins.name = 'lancer-seat-pins';
  zone.add(pins);
  const p = batch();
  const hang = [];
  const handlePin = [hx + 0.085, hy - 0.052, hz + 0.004];
  const drogue = back(DROGUE.x + 0.04, 0.88, DROGUE.out);
  for (const [at, from] of [[handlePin, [hx - 0.05, handlePin[1], handlePin[2]]], [drogue, back(0.19, 0.88, DROGUE.out)]]) {
    p.tube(from, at, 0.0045, M.metal, 6);
    const ring = new THREE.TorusGeometry(0.012, 0.0028, 8, 18);
    ring.rotateY(Math.PI / 2);
    p.add(ring, M.metal, at[0] + 0.004, at[1] - 0.012, at[2]);
    hang.push([at[0] + 0.004, at[1] - 0.024, at[2]]);
  }
  p.done(pins, false);
  decal(pins, 0.032, 0.15, drawTag, { at: [hang[0][0], hang[0][1] - 0.075, hang[0][2] + 0.01], turn: [0.06, 0, 0.04], ppm: 900, double: true, rough: 0.9, grain: WEBBING });
  decal(pins, 0.032, 0.15, drawTag, { at: [hang[1][0] + 0.004, hang[1][1] - 0.075, hang[1][2]], turn: [0, Math.PI / 2, 0.05], ppm: 900, double: true, rough: 0.9, grain: WEBBING });

  // The helmet on the left sill, its visor to the panel: the shell, the smoked visor, the Lancer's
  // red stripe over the crown, the mask hanging from it and the hose draped over the sill.
  const helmet = new THREE.Group();
  helmet.name = 'lancer-helmet';
  helmet.position.set(...HELMET.at);
  helmet.rotation.y = HELMET.yaw;
  zone.add(helmet);
  const h = batch();
  const shape = (g) => g.scale(0.92, 1, 1.12);
  h.add(shape(new THREE.SphereGeometry(HELMET.r, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)), M.helmet);
  h.add(shape(smoothed(lens(HELMET.r), 1)), M.visor);
  h.add(shape(smoothed(crownStripe(HELMET.r + 0.002, 0.015), 1)), M.stripe);
  // The rubber roll round the shell's open edge.
  const edge = new THREE.TorusGeometry(HELMET.r * Math.sin(Math.PI * 0.62), 0.006, 8, 32);
  edge.rotateX(Math.PI / 2);
  h.add(shape(edge.translate(0, HELMET.r * Math.cos(Math.PI * 0.62), 0)), M.mask);
  const mask = turned([[0, -0.0375], [0.037, -0.0375], [0.042, -0.035], [0.044, -0.030], [0.041, -0.010], [0.032, 0.016], [0.027, 0.032], [0.022, 0.0375], [0, 0.0375]]);
  mask.rotateX(Math.PI - 0.5);
  mask.rotateZ(-0.35);
  h.add(mask, M.mask, -0.07, -0.075, 0.10);
  cord(h, [[-0.085, -0.11, 0.115], [-0.07, -0.17, 0.19], [-0.02, -0.26, 0.25], [0.03, -0.33, 0.27], [0.05, -0.385, 0.27]], 0.011, M.mask, 28);
  h.done(helmet, false);

  return { pan: cushion, pins, helmet };
}

export const controls = [
  {
    id: 'lancer-seat',
    part: 'lancer-seat',
    kind: 'seat',
    act: 'sit',
    label: "Ejection seat: strap in and take the stick",
    // Standing up under the canopy opens it on the berth, and is not done in flight.
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: LANDING.seat, open: true },
  },
];

// On the berth the helmet waits on the sill and the pins are in; once the Lancer lifts both are
// gone, the helmet worn and the pins stowed.
export function idle(t, own, drive = {}) {
  if (!own?.helmet) return;
  const docked = (drive.phase ?? 'docked') === 'docked';
  own.helmet.visible = docked;
  own.pins.visible = docked;
}

// Seen through the shut canopy from the deck: the headbox, its head pad and the parachute pack,
// each a little inside the room's own so the room's covers them from the seat.
export function outside(g) {
  const b = batch();
  const head = std(TONE.headbox, { rough: 0.5, metal: 0.3 });
  const pad = std(TONE.pad, { rough: 0.9 });
  const pack = std(TONE.pack, { rough: 0.95 });
  const boxLong = TOP - BOX.from;
  b.put(new THREE.BoxGeometry(BOX.half * 2 - 0.04, boxLong - 0.04, BOX.deep - 0.07), head, onBack(0, BOX.from + boxLong / 2, -0.03 - (BOX.deep - 0.03) / 2));
  b.put(new THREE.BoxGeometry(0.17, 0.15, 0.014), pad, onBack(0, 1.06, -0.0175));
  b.put(new THREE.BoxGeometry(0.34, PACK[1] - PACK[0] - 0.06, 0.04), pack, onBack(0, (PACK[0] + PACK[1]) / 2, -0.04));
  b.done(g, false);
  return {};
}
