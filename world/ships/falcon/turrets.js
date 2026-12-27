// The passage from the ring leads to a ribbed metal ladder bore (46) between the two quad-laser
// stations. The upper pod has its own padded hatch shaft with lit seams (42). Each station is a
// tapered octagon (40, 41): the gunner's seat on its post, the curved white
// breech housing at the gunner's side, the control box on its column with a handgrip either side
// of it, red-painted panels and round red and amber lamps overhead, and ahead the round spoked
// gunport with the four barrels running out either side of it. Each pod has a red lamp that
// pulses while a session waits on the owner.
//
// Seated, the turret is a game of aim. Where the owner looks turns the seat, the control box and
// its display, swings the barrels after it and moves the cross-hair over the display's grid.
// Fighters of this file's own design cross the port, jinking; a click fires the next pair of
// barrels, and a fighter under the cross-hair is hit. Hits and shots are scored on the display.
// The fighters are drawn small and near, inside the glass, on the line from the seated eye to
// where they really are: from that eye a thing half as far and half as big looks the same, and
// nothing beyond the glass can be drawn, since the glass shows the world outside.
//
// The upper turret's port looks out a little above level and the lower one's well down, under
// the belly.
//
// The ladder is worked like a lift (act 'go', how 'climb'): from the well's deck, point at it to
// climb up or at the hatch to climb down; in each turret, point at the ladder's top or its foot to
// climb back. The ladder runs through both deck openings; the passage comes in to it along
// TURRETS.in, and both turrets look out the other way, along TURRETS.face.
//
// The areas and doorways are plan.js's (AREAS.turrets, DOORWAYS.turrets). What this file gives,
// as every part of the inside does (stock.js, rooms):
//   build({ zones })               builds into zones[<zone>] and returns what idle moves
//   controls                       the controls in it
//   idle(t, own, drive)            every frame aboard
import { bin, cushion, mesh, quad as wallQuad, rod, surfaces } from './kit.js';
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { RING, TURRETS, wellAt, ring } from './plan.js';
import { liner, paddedArch, padding as corridorPadding } from './ramp.js';
import { wear, relief, cheaperLamps, occlude, roundedBox, smoothed } from '../../../storyboard/shipkit.js';

const IN = TURRETS.in;                              // the bearing the passage comes in along
const FACE = TURRETS.face;                          // the way the turrets look out, a bearing
const [OX, OZ] = wellAt(0);                         // the ladder's middle
const TOP = TURRETS.top;                            // the upper turret's deck
const BOTTOM = TURRETS.bottom;                      // the lower turret's deck: someone standing there has the well's deck over their head
const HATCH = TURRETS.hatch;                        // the hatches' radius, round the ladder
const WELL = TURRETS.well;                          // the metal bore round the ladder
const PASS = TURRETS.pass;                          // the passage's half width and its ceiling
const LOWER_ROOF = -0.08;
const TAU = Math.PI * 2;
const RUNG = 0.285;
const HATCH_SHAFT = { r: 0.70, height: 1.57 };
// A pod: its middle out along the face, its wall's radius, and the half sweep of the wall left
// open for the bulkhead.
const POD = { at: TURRETS.pod.at, r: TURRETS.pod.r, cut: 0.72 };
// The gunport: its radius, how far ahead of the eye, the glass tube's length past it, its dome's
// depth, and the bulkhead's half width.
const PORT = { r: 0.55, at: 1.0, tube: 0.7, dome: 0.4, half: 0.82 };
const FIELD = Math.atan(PORT.r / PORT.at);          // how far off the port's middle the seated eye sees out, in radians
// The targeting display: its face in metres, and the half sweep across and up it shows, in
// radians.
const SCOPE = { w: 0.22, h: 0.14, yaw: 0.8, pitch: 0.5 };
const GUN = 0.6;                                    // how far the seat and the control box turn after the eye, at most, in radians

// Out along the face, and across it (toward increasing bearings), from the ladder's middle.
const D = [Math.sin(FACE), Math.cos(FACE)];
const E = [Math.cos(FACE), -Math.sin(FACE)];
const at = wellAt;
const lookOut = Math.atan2(-D[0], -D[1]);           // a facing that looks out along the face
const lookIn = Math.atan2(D[0], D[1]);              // and one that looks back down the passage

// Where the ladder sets the owner down: on the well's deck facing the ladder, and beside the hatch
// in each turret facing the seat.
const LANDING = [at(-0.7)[0], 0, at(-0.7)[1]];
const STEP_OFF = (y) => [at(0.2, 0.62)[0], y, at(0.2, 0.62)[1]];
const ON_LADDER = (y) => [OX, y, OZ];

// The seats: the post, the eye of the gunner over the front of the seat, and the port's axis,
// tilted up or down from level by `tilt`. Ahead of the eye along it: `ahead`; to its right as the
// gunner sees it: `right`; and up the port's face: `upward`. The breech housing stands at the
// gunner's left in the upper turret and at the right in the lower (40, 41): `side` across.
const SEAT_OUT = TURRETS.seat;
const EYE_OUT = TURRETS.eye;
const pod = (deck, up, roof, tilt) => {
  const eye = [at(EYE_OUT)[0], deck + 1.1, at(EYE_OUT)[1]];
  const ahead = [D[0] * Math.cos(tilt), Math.sin(tilt), D[1] * Math.cos(tilt)];
  const right = [-D[1], 0, D[0]];
  const upward = [-Math.sin(tilt) * D[0], Math.cos(tilt), -Math.sin(tilt) * D[1]];
  return {
    deck,
    roof,                                           // its ceiling
    up,                                             // 1 for the upper turret, -1 for the lower
    tilt,
    side: up,                                       // the breech housing's side, across
    eye,
    ahead,
    right,
    upward,
    look: eye.map((v, i) => v + ahead[i] * 10),
    port: eye.map((v, i) => v + ahead[i] * PORT.at),  // the middle of the port's frame
  };
};
const PODS = { top: pod(TOP, 1, TOP + 2.25, 0.16), bottom: pod(BOTTOM, -1, LOWER_ROOF, -0.5) };

///////////////
// Building blocks
///////////////

// Static parts, gathered by material and merged into one mesh each when a zone is done.
function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
  }
  function done(parent) {
    for (const [material, list] of lots) {
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let k = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, k * 3);
        normal.set(g.attributes.normal.array, k * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
        k += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      parent.add(new THREE.Mesh(merged, material));
    }
    lots.clear();
  }
  return { add, done };
}

// A curved block round a middle [cx, cz]: between radii r0 and r1, bearings a0 to a1 and heights
// y0 to y1, in n steps round, with the sides named in `faces` (top, bottom, inner, outer, ends).
// Its uv runs in metres: round the curve and up it.
function arc(cx, cz, r0, r1, a0, a1, y0, y1, n, faces = 'top inner outer ends') {
  const position = [];
  const uv = [];
  const p = (r, a, y) => [cx + r * Math.sin(a), y, cz + r * Math.cos(a)];
  const quad = (a, b, c, d, ua, ub, va, vb) => {
    position.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
  };
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i += 1) {
    const [s, e] = [a0 + i * step, a0 + (i + 1) * step];
    const [us, ue] = [i * step, (i + 1) * step];
    if (faces.includes('top')) quad(p(r1, s, y1), p(r1, e, y1), p(r0, e, y1), p(r0, s, y1), us * r1, ue * r1, r1 - r0, 0);
    if (faces.includes('bottom')) quad(p(r0, s, y0), p(r0, e, y0), p(r1, e, y0), p(r1, s, y0), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('inner')) quad(p(r0, e, y0), p(r0, s, y0), p(r0, s, y1), p(r0, e, y1), ue * r0, us * r0, y0, y1);
    if (faces.includes('outer')) quad(p(r1, s, y0), p(r1, e, y0), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, y0, y1);
  }
  if (faces.includes('ends')) {
    quad(p(r0, a0, y0), p(r0, a0, y1), p(r1, a0, y1), p(r1, a0, y0), 0, 1, 0, 1);
    quad(p(r1, a1, y0), p(r1, a1, y1), p(r0, a1, y1), p(r0, a1, y0), 0, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return smoothed(g);
}

// A box with eased edges, its faces mapped as a plain box's are, so a painted plate keeps its
// lettering. The edge is as round as the part is thick, up to 14 mm unless given.
function box(w, h, d, round = Math.min(0.014, Math.min(w, h, d) * 0.32), steps = 1) {
  const g = roundedBox(w, h, d, round, steps);
  const at = g.attributes.position;
  const uv = new Float32Array(at.count * 2);
  const face = at.count / 6;                        // two sides of x, then of y, then of z
  for (let i = 0; i < at.count; i += 1) {
    const side = Math.floor(i / face);
    const sign = side % 2 ? 1 : -1;
    const [x, y, z] = [at.getX(i) / w, at.getY(i) / h, at.getZ(i) / d];
    const [u, v] = [[-sign * z, y], [x, -sign * z], [sign * x, y]][side >> 1];
    uv.set([u + 0.5, v + 0.5], i * 2);
  }
  return g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// The round head of a bolt or a stud, standing out along z.
const stud = (r, high) => new THREE.SphereGeometry(r, 8, 2, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, high / r);

// A texture that repeats every `size` metres, drawn once.
function tile(px, draw, size = 1) {
  const texture = canvasTex(px, px, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / size, 1 / size);
  return texture;
}

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// The pods' walls (40, 41): dark grey machinery in bolted plates, every other bay a panel painted
// a dull red with a white stencil bar, a louvred vent, a junction box with small lamps, and a run
// of conduit low across it.
function works(pen, w, h) {
  pen.fillStyle = '#303034';
  pen.fillRect(0, 0, w, h);
  const panel = (x, y, pw, ph, tone) => {
    pen.fillStyle = tone;
    pen.fillRect(x, y, pw, ph);
    pen.fillStyle = 'rgba(255,255,255,0.10)';
    pen.fillRect(x, y, pw, 2);
    pen.fillStyle = 'rgba(0,0,0,0.45)';
    pen.fillRect(x, y + ph - 2, pw, 2);
    pen.fillStyle = '#18191B';
    for (const [u, v] of [[6, 6], [pw - 6, 6], [6, ph - 6], [pw - 6, ph - 6]]) pen.fillRect(x + u - 2, y + v - 2, 4, 4);
  };
  // Two bays across: the left grey with a small red plate, the right grey with a vent.
  panel(4, 4, w / 2 - 8, h * 0.5, '#3A3D41');
  panel(w / 2 + 4, 4, w / 2 - 8, h * 0.5, '#44474B');
  for (let i = 0; i < 2; i += 1) panel(i * (w / 2) + 4, h * 0.72, w / 2 - 8, h * 0.26, '#3C3F43');
  pen.fillStyle = '#D9D2C2';
  pen.fillRect(w * 0.08, h * 0.08, w * 0.18, h * 0.025);
  pen.fillRect(w * 0.08, h * 0.12, w * 0.1, h * 0.018);
  pen.fillStyle = '#6E221C';
  pen.fillRect(w * 0.1, h * 0.25, w * 0.22, h * 0.16);
  pen.fillStyle = '#17181A';
  pen.fillRect(w * 0.58, h * 0.12, w * 0.32, h * 0.3);
  pen.fillStyle = '#4C4F53';
  for (let k = 0; k < 8; k += 1) pen.fillRect(w * 0.58, h * 0.12 + k * h * 0.0375, w * 0.32, h * 0.016);
  pen.fillStyle = '#202124';
  pen.fillRect(w * 0.62, h * 0.5, w * 0.22, h * 0.14);
  for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = k === 1 ? '#E0452E' : '#E8B040';
    pen.fillRect(w * (0.65 + k * 0.06), h * 0.55, w * 0.03, h * 0.025);
  }
  // The conduit: three pipes running across, with a clamp at each panel's edge.
  for (const [y, r, tone] of [[0.6, 0.022, '#6E6D68'], [0.65, 0.016, '#1E1F22'], [0.69, 0.018, '#6A2A20']]) {
    pen.fillStyle = tone;
    pen.fillRect(0, h * (y - r), w, h * r * 2);
    pen.fillStyle = 'rgba(255,255,255,0.12)';
    pen.fillRect(0, h * (y - r), w, 2);
  }
  pen.fillStyle = '#141517';
  for (const x of [0.02, 0.5]) pen.fillRect(w * x, h * 0.56, w * 0.03, h * 0.16);
  for (let i = 0; i < 145; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(205,192,173,.07)' : 'rgba(12,13,14,.16)';
    pen.fillRect(hash(i + 182) * w, hash(i + 773) * h, 1 + hash(i + 89) * 5, 1);
  }
}

// The deck of the passage: a grating over a dark trough, between plain plates.
function grating(pen, w, h) {
  pen.fillStyle = '#4E5155';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1D1F21';
  pen.fillRect(w * 0.25, 0, w * 0.5, h);
  pen.fillStyle = '#6A6D71';
  for (let y = 0; y < h; y += 10) pen.fillRect(w * 0.25, y, w * 0.5, 4);
  for (let x = w * 0.25; x < w * 0.75; x += 20) pen.fillRect(x, 0, 3, h);
  pen.fillStyle = '#2E3033';
  pen.fillRect(w * 0.24, 0, 4, h);
  pen.fillRect(w * 0.75, 0, 4, h);
}

// Grey cloth and aged enamel carry fine wear at the scale of the part.
function padding(pen, w, h) {
  pen.fillStyle = '#A8A69A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i += 1) {
    pen.fillStyle = i % 3 === 0 ? 'rgba(56,53,46,.13)' : 'rgba(234,232,217,.09)';
    pen.fillRect(hash(i + 8) * w, hash(i + 49) * h, 1 + hash(i + 204) * 6, 1 + hash(i + 298) * 3);
  }
}

function enamel(pen, w, h) {
  pen.fillStyle = '#CCCFCF';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 380; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(86,81,72,.10)' : 'rgba(50,45,39,.17)';
    pen.fillRect(hash(i) * w, hash(i + 40) * h, 1 + 6 * hash(i + 9), 1 + 2 * hash(i + 17));
  }
  pen.fillStyle = 'rgba(50,52,49,.4)';
  for (const u of [0.08, 0.58]) pen.fillRect(w * u, 0, 1.5, h);
}

function stencilPlate(pen, w, h, color) {
  pen.fillStyle = color;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(217,211,190,.38)';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.10, h * 0.11, w * 0.80, h * 0.78);
  pen.strokeRect(w * 0.16, h * 0.52, w * 0.67, h * 0.29);
  for (const x of [0.06, 0.94]) {
    for (const y of [0.06, 0.46, 0.94]) {
      pen.fillStyle = '#20252C';
      pen.fillRect(w * x - 3, h * y - 2, 6, 4);
    }
  }
  pen.fillStyle = '#ADB1B4';
  pen.fillRect(w * 0.17, h * 0.19, w * 0.19, h * 0.021);
  pen.fillRect(w * 0.17, h * 0.23, w * 0.10, h * 0.021);
  pen.fillStyle = '#292A2C';
  pen.fillRect(w * 0.54, h * 0.19, w * 0.24, h * 0.18);
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = k === 3 ? '#A38459' : '#7B7B77';
    pen.fillRect(w * (0.565 + k * 0.039), h * 0.224, w * 0.019, h * 0.07);
  }
  for (let i = 0; i < 92; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(193,184,164,.10)' : 'rgba(14,14,16,.20)';
    pen.fillRect(hash(i + 423) * w, hash(i + 211) * h, 1 + hash(i + 7) * 4, 1);
  }
}

function instrumentPlate(pen, w, h) {
  pen.fillStyle = '#27282B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#858481';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.06, h * 0.09, w * 0.88, h * 0.82);
  for (let i = 0; i < 8; i += 1) {
    const x = (i + 1) * w / 9;
    pen.fillStyle = '#494A4E';
    pen.fillRect(x - w * 0.041, h * 0.25, w * 0.082, h * 0.45);
    pen.fillStyle = ['#B34337', '#E1BA79', '#9CA3AF', '#70737B'][i % 4];
    pen.fillRect(x - w * 0.019, h * 0.29, w * 0.038, h * 0.15);
    pen.fillStyle = '#92908B';
    pen.fillRect(x - w * 0.014, h * 0.56, w * 0.028, h * 0.04);
  }
}

function hatchPlate(pen, w, h) {
  pen.fillStyle = '#4D555E';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#252D34';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
  pen.stroke();
  pen.strokeRect(w * 0.26, h * 0.28, w * 0.48, h * 0.43);
  for (let i = 0; i < 8; i += 1) {
    const a = i * Math.PI / 4;
    const x = w * (0.5 + 0.45 * Math.cos(a));
    const y = h * (0.5 + 0.45 * Math.sin(a));
    pen.fillStyle = '#939B9E';
    pen.fillRect(x - 2, y - 2, 5, 5);
  }
}

///////////////
// The passage and the well
///////////////

// A cushion's rounded face follows the shaft instead of bridging it as a flat tile.
function shaftPad(into, radius, bearing, y, width, height) {
  const pad = bin();
  cushion(pad, [0, y, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [width / 2, height / 2, 0.071], true);
  for (let i = 0; i < pad.position.length; i += 9) {
    // The curvature reverses the winding, and the shaft wall covers the backs of the pads.
    if ([2, 5, 8].every((k) => pad.position[i + k] <= 0)) continue;
    for (const k of [i, i + 6, i + 3]) {
      const [x, h, z] = pad.position.slice(k, k + 3);
      const [nx, ny, nz] = pad.normal.slice(k, k + 3);
      const a = bearing + x / radius;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      into.position.push(OX + (radius - z) * s, h, OZ + (radius - z) * c);
      into.normal.push(nx * c - nz * s, ny, -nx * s - nz * c);
      into.uv.push((x + 0.7 * y + bearing * radius) * 1.8, h * 1.35);
    }
  }
}

// A rolled section of the ladder well. The lathe gives the ridges a continuous highlight.
function sleeve(profile, start = IN, span = TAU, sides = 48) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides, start, span);
}

function rolledRib(add, mat, y, r, start = IN, span = TAU, sides = 48) {
  const profile = [[r + 0.008, y - 0.09], [r - 0.029, y - 0.073], [r - 0.062, y - 0.029],
    [r - 0.062, y + 0.029], [r - 0.029, y + 0.073], [r + 0.008, y + 0.09]];
  add(sleeve(profile, start, span, sides), mat.boreRib, OX, 0, OZ);
}

// The main deck ends at a landing crescent. The remaining bore stays visible past it.
function wellLanding(add, mat) {
  const shape = new THREE.Shape();
  const width = PASS.half - TURRETS.gap;
  const join = Math.asin(width / WELL);
  const edge = (a, r = WELL + 0.003) => [r * Math.sin(IN + a), -r * Math.cos(IN + a)];
  shape.moveTo(...edge(-join));
  for (let i = 1; i <= 8; i += 1) shape.lineTo(...edge(-join + 2 * join * i / 8));
  shape.lineTo(...edge(Math.PI / 2, HATCH));
  for (let i = 1; i <= 24; i += 1) shape.lineTo(...edge(Math.PI / 2 - Math.PI * i / 24, HATCH));
  shape.closePath();
  const floor = new THREE.ShapeGeometry(shape);
  floor.rotateX(-Math.PI / 2);
  add(floor, mat.deck, OX, 0.007, OZ);
  add(arc(OX, OZ, HATCH - 0.002, HATCH + 0.024, IN, IN + TAU,
    -0.023, 0.019, 40, 'top inner'), mat.boreRib);
}

function ladder(add, mat, low, high) {
  const [lx, lz] = at(0.29);
  for (const s of [-1, 1]) {
    const [x, z] = at(0.29, s * 0.235);
    add(box(0.047, high - low, 0.053), mat.rail, x, (high + low) / 2, z, FACE);
    for (const y of [BOTTOM + 0.38, 0.23, 1.45, 2.62, TOP + 0.37]) {
      if (y <= low || y >= high) continue;
      add(box(0.074, 0.079, 0.078), mat.rib, x, y, z, FACE);
      // Bolted through at two corners of the face toward the middle.
      for (const d of [-1, 1]) {
        const [bx, bz] = at(0.29 - 0.041, s * 0.235 + d * 0.024);
        add(new THREE.BoxGeometry(0.014, 0.014, 0.01), mat.boreRib, bx, y + d * 0.026, bz, FACE);
      }
    }
  }
  for (let y = BOTTOM + RUNG; y < TOP + 0.92; y += RUNG) {
    if (y <= low || y >= high) continue;
    add(new THREE.CylinderGeometry(0.023, 0.023, 0.456, 18, 1, true).rotateZ(Math.PI / 2), mat.rung, lx, y, lz, FACE);
  }
}

function buildWell(zone, mat) {
  const kit = batch();
  const { add } = kit;
  const pad = bin();
  const arch = bin();
  const archRib = bin();
  const hose = bin();
  const spring = PASS.high - PASS.half;
  const r0 = Math.sqrt(WELL ** 2 - PASS.half ** 2);
  const mouth = RING.r0 + 0.04;
  const length = mouth - r0;
  const passage = (r, x, y) => [r * Math.sin(IN) + x * Math.cos(IN), y, r * Math.cos(IN) - x * Math.sin(IN)];
  const across = [Math.cos(IN), 0, -Math.sin(IN)];
  const out = [Math.sin(IN), 0, Math.cos(IN)];
  const up = [0, 1, 0];
  const [mx, , mz] = passage((r0 + mouth) / 2, 0, 0);
  // Mapped in metres, so the grating runs down the middle of the walk, its bars as close as drawn.
  const walk = new THREE.PlaneGeometry(PASS.half * 2, length);
  const cells = walk.attributes.uv;
  for (let i = 0; i < cells.count; i += 1) cells.setXY(i, cells.getX(i) * PASS.half * 2, cells.getY(i) * length);
  add(walk.rotateX(-Math.PI / 2), mat.grating, mx, 0.002, mz, IN);

  // Straight jambs merge into a barrel vault. The last bay runs behind the shaft's cutout.
  const profile = [[-PASS.half, 0], ...Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI * (1 - i / 6);
    return [PASS.half * Math.cos(a), spring + PASS.half * Math.sin(a)];
  }), [PASS.half, 0]];
  const bays = Math.ceil(length / 2.15);
  const pitch = length / bays;
  // The lining behind the pads: one smooth vault, however few pads go round it.
  const vault = [[-PASS.half, 0], ...Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (1 - i / 24);
    return [PASS.half * Math.cos(a), spring + PASS.half * Math.sin(a)];
  }), [PASS.half, 0]];
  const lining = vault.slice(1).flatMap(([c, d], i) => {
    const [a, b] = vault[i];
    const [p, q, r, s] = [[mouth, a, b], [r0, a, b], [r0, c, d], [mouth, c, d]].map(([o, x, y]) => passage(o, x * 1.07, y + 0.05));
    return [p, q, r, p, r, s];
  });
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(lining.flat(), 3));
  shell.setAttribute('uv', new THREE.Float32BufferAttribute(lining.flatMap(([x, y, z]) => [Math.hypot(x, z) / length, y / 2.4]), 2));
  add(smoothed(shell), mat.bore);
  for (let i = 1; i < profile.length; i += 1) {
    const [[a, b], [c, d]] = [profile[i - 1], profile[i]];
    const span = Math.hypot(c - a, d - b);
    const tangent = across.map((v, j) => (v * (c - a) + up[j] * (d - b)) / span);
    const normal = across.map((v, j) => (v * (d - b) - up[j] * (c - a)) / span);
    const rows = span > 1 ? 2 : 1;
    for (let row = 0; row < rows; row += 1) {
      const t = (row + 0.5) / rows;
      for (let k = 0; k < bays; k += 1) {
        const taper = k === 0 ? 0.30 : 0.04;
        const centre = passage(r0 + (k + 0.5) * pitch + taper / 2, a + (c - a) * t, b + (d - b) * t);
        liner(pad, centre, [out, tangent, normal], [pitch / 2 - 0.034 - taper / 2, span / (2 * rows) - 0.018, 0.05], { corner: 0.05, curve: 3 });
      }
    }
  }
  const throat = r0 + 0.72;
  // The passage is padded as the corridor is, with the corridor's cushions in a hoop at its throat.
  paddedArch({ cushion: arch, rib: archRib, hose }, passage(throat, 0, 0), across, out, { half: PASS.half - 0.052, high: PASS.high, deep: 0.21, count: 13, thick: 0.085 });
  for (const s of [-1, 1]) {
    rod(hose, passage(r0 + 0.27, s * 0.69, 0.2), passage(mouth, s * 0.69, 0.2), 0.032, 5);
  }
  for (let i = -2; i <= 2; i += 1) {
    const [x, y, z] = passage(throat + 0.37, i * 0.15, PASS.high - Math.abs(i) * 0.024 - 0.072);
    add(new THREE.CylinderGeometry(0.071, 0.064, 0.027, 18).scale(1, 1, 0.76), mat.frame, x, y, z, IN);
    add(new THREE.CylinderGeometry(0.051, 0.053, 0.012, 18).scale(1, 1, 0.76), mat.lamp, x, y - 0.017, z, IN);
  }

  // The side entry interrupts the bore at the main deck. Keep the liner and ribs running
  // through the space above the arch and below the landing.
  const sweep = Math.asin(PASS.half / WELL);
  const backing = bin();
  const shoulder = TOP - 0.32;
  const on = (a, y) => [OX + WELL * Math.sin(IN + a), y, OZ + WELL * Math.cos(IN + a)];
  const openingY = (a) => {
    return spring + Math.sqrt(Math.max(0, PASS.half ** 2 - (WELL * Math.sin(a)) ** 2));
  };
  for (const [start, span, count, cut] of [[-sweep, 2 * sweep, 20, true], [sweep, TAU - 2 * sweep, 44, false]]) {
    for (let i = 0; i < count; i += 1) {
      const a = start + i * span / count;
      const b = start + (i + 1) * span / count;
      const normal = (angle) => [-Math.sin(IN + angle), 0, -Math.cos(IN + angle)];
      const face = (lo, hi, aTop, bTop) => wallQuad(backing, [on(a, lo), on(b, hi), on(b, bTop), on(a, aTop)],
        normal((a + b) / 2), [[a / TAU, lo / 3.4], [b / TAU, hi / 3.4], [b / TAU, bTop / 3.4], [a / TAU, aTop / 3.4]],
        [normal(a), normal(b), normal(b), normal(a)]);
      face(cut ? openingY(a) : LOWER_ROOF - 0.05, cut ? openingY(b) : LOWER_ROOF - 0.05, shoulder + 0.02, shoulder + 0.02);
      if (cut) face(LOWER_ROOF - 0.05, LOWER_ROOF - 0.05, 0.006, 0.006);
    }
  }
  for (let y = 0.16; y < shoulder - 0.04; y += 0.40) {
    const low = y - 0.09;
    const cut = low < spring ? sweep
      : Math.asin(Math.sqrt(Math.max(0, PASS.half ** 2 - (low - spring) ** 2)) / WELL);
    rolledRib(add, mat, y, WELL, IN + cut, TAU - 2 * cut);
    // A thin lamp slit under the rib, either side of the ladder, clear of the passage's opening.
    for (const side of [-1, 1]) {
      const [a0, a1] = [FACE + side * 0.85, FACE + side * 1.95].sort((p, q) => p - q);
      const off = (a) => Math.abs(Math.atan2(Math.sin(a - IN), Math.cos(a - IN)));
      if (y - 0.12 < PASS.high + 0.1 && Math.min(off(a0), off(a1), off((a0 + a1) / 2)) < cut + 0.15) continue;
      if (Math.round((y - 0.16) / 0.4) % 2 === 1) add(arc(OX, OZ, WELL - 0.006, WELL, a0, a1, y - 0.116, y - 0.106, 16, 'inner'), mat.slit);
    }
  }
  add(sleeve([[WELL, shoulder], [WELL - 0.03, shoulder + 0.08], [HATCH + 0.062, TOP - 0.12], [HATCH, TOP - 0.06], [HATCH, TOP]], IN, TAU, 56),
    mat.boreRib, OX, 0, OZ);
  for (const side of [-1, 1]) {
    const a = side * sweep;
    add(strut(on(a, 0), on(a, spring), 0.055), mat.rail);
    const [x, z] = at(0.29, side * 0.235);
    const [anchorX, anchorZ] = at(0.82, side * 0.235);
    for (const y of [0.23, 1.45, 2.62]) {
      add(strut([x, y, z], [anchorX, y - 0.12, anchorZ], 0.034), mat.rib);
    }
  }
  mesh(zone, backing, mat.bore, 'falcon-gun-well-liner');
  const covers = corridorPadding();
  // The corridor's own cover, with the grain of leather unless the corridor gives it a set.
  mesh(zone, pad, wear(covers.pad.clone(), { set: 'leather', setScale: 0.5, setStrength: [0.3, 1, 0.8], ...covers.pad.userData.wearWith }));
  mesh(zone, arch, covers.hoop);
  mesh(zone, archRib, covers.ring);
  mesh(zone, hose, mat.hose);

  wellLanding(add, mat);
  lowerWell(add, mat);
  ladder(add, mat, LOWER_ROOF, TOP);
  const [lx, lz] = at(0.29);
  kit.done(zone);

  const climb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.12), mat.hidden);
  climb.position.set(lx, 1.4, lz);
  climb.rotation.y = FACE;
  climb.name = 'falcon-ladder-up';
  zone.add(climb);
  const down = new THREE.Group();
  const opening = new THREE.Mesh(new THREE.CircleGeometry(HATCH, 16).rotateX(-Math.PI / 2), mat.hidden);
  down.add(opening);
  down.position.set(OX, 0.003, OZ);
  down.name = 'falcon-ladder-down';
  zone.add(down);

  const shaftLamp = new THREE.PointLight('#DFE5EE', 3, 6.1, 1.45);
  shaftLamp.position.fromArray(passage(-0.08, -0.39, 0.88));
  const passageLamp = new THREE.PointLight('#FFF4E2', 3.45, 5.1, 1.5);
  passageLamp.position.fromArray(passage((r0 + mouth) / 2 + 0.5, 0, 2.02));
  zone.add(shaftLamp, passageLamp);
}

///////////////
// The targeting display and the fighters
///////////////

// The display's face: a perspective grid over the field of fire, with range marks, in amber.
function scope(pen, w, h) {
  pen.fillStyle = '#080503';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255,170,60,0.4)';
  pen.lineWidth = 2;
  const [cx, cy] = [w / 2, h / 2];
  for (let i = -6; i <= 6; i += 1) {
    pen.beginPath();
    pen.moveTo(cx + i * w * 0.02, cy);
    pen.lineTo(cx + i * w * 0.16, h);
    pen.moveTo(cx + i * w * 0.02, cy);
    pen.lineTo(cx + i * w * 0.16, 0);
    pen.stroke();
  }
  for (let k = 1; k < 6; k += 1) {
    const y = (h / 2) * (k / 6) ** 1.6;
    pen.beginPath();
    pen.moveTo(0, cy + y);
    pen.lineTo(w, cy + y);
    pen.moveTo(0, cy - y);
    pen.lineTo(w, cy - y);
    pen.stroke();
  }
  // The edge of what the port shows, as a ring, and the frame round the whole.
  pen.strokeStyle = 'rgba(255,190,90,0.7)';
  pen.setLineDash([6, 6]);
  pen.beginPath();
  pen.ellipse(cx, cy, (FIELD / SCOPE.yaw) * (w / 2), (FIELD / SCOPE.pitch) * (h / 2), 0, 0, Math.PI * 2);
  pen.stroke();
  pen.setLineDash([]);
  pen.strokeStyle = '#FFB347';
  pen.lineWidth = 3;
  pen.strokeRect(4, 4, w - 8, h - 8);
}

// The moving cross-hair: a ring with four ticks.
function sight(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#FFD27A';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.22, 0, Math.PI * 2);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    pen.moveTo(w / 2 + dx * w * 0.3, h / 2 + dy * h * 0.3);
    pen.lineTo(w / 2 + dx * w * 0.48, h / 2 + dy * h * 0.48);
  }
  pen.stroke();
}

// A fighter on the display: a diamond between two swept bars, the shape of the fighters below.
function blipFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#FFE2A0';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.15);
  pen.lineTo(w * 0.62, h * 0.5);
  pen.lineTo(w * 0.5, h * 0.85);
  pen.lineTo(w * 0.38, h * 0.5);
  pen.closePath();
  pen.moveTo(w * 0.38, h * 0.55);
  pen.lineTo(w * 0.08, h * 0.25);
  pen.moveTo(w * 0.62, h * 0.55);
  pen.lineTo(w * 0.92, h * 0.25);
  pen.stroke();
}

// The score along the display's top: hits and shots.
function tally(pen, w, h, hits = 0, shots = 0) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#FFB347';
  pen.font = `bold ${Math.round(h * 0.66)}px monospace`;
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.fillText(`HITS ${String(hits).padStart(2, '0')}`, 5, h / 2, w / 2 - 10);
  pen.textAlign = 'right';
  pen.fillText(`SHOTS ${String(shots).padStart(2, '0')}`, w - 5, h / 2, w / 2 - 10);
}

// The fighter: a long diamond of a body, two wings swept forward from its waist with a fin
// standing at each tip, and an engine glowing at the tail. One unit across the wing tips, its
// nose toward +z.
function fighter() {
  const hull = [];
  const tri = (a, b, c) => hull.push(...a, ...b, ...c);
  const [nose, tail, top, belly, port, star] = [[0, 0, 0.62], [0, 0, -0.36], [0, 0.09, 0.02], [0, -0.07, 0.02], [0.11, 0, 0], [-0.11, 0, 0]];
  for (const [side, edge] of [[port, 1], [star, -1]]) {
    tri(nose, edge > 0 ? side : top, edge > 0 ? top : side);
    tri(nose, edge > 0 ? belly : side, edge > 0 ? side : belly);
    tri(tail, edge > 0 ? top : side, edge > 0 ? side : top);
    tri(tail, edge > 0 ? side : belly, edge > 0 ? belly : side);
    const s = edge;
    const root = [[0.09 * s, 0, 0.14], [0.09 * s, 0, -0.22]];
    const tip = [[0.5 * s, 0.02, 0.3], [0.47 * s, 0.02, 0.02]];
    tri(root[0], root[1], tip[1]);
    tri(root[0], tip[1], tip[0]);
    tri([0.49 * s, 0.02, 0.26], [0.47 * s, 0.02, -0.02], [0.48 * s, 0.2, -0.08]);
    tri([0.49 * s, 0.02, 0.26], [0.47 * s, -0.12, 0.06], [0.47 * s, 0.02, -0.02]);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  body.computeVertexNormals();
  const engine = new THREE.BoxGeometry(0.1, 0.06, 0.04);
  engine.translate(0, 0, -0.37);
  const canopy = new THREE.BoxGeometry(0.05, 0.03, 0.12);
  canopy.translate(0, 0.07, 0.16);
  return { body, engine, canopy };
}

// Where fighter i is at time t, by the angles off the port's middle (across, positive to the
// gunner's right, and up) and its range in metres, or null between its passes. Each pass
// crosses the field from one side to the other, its line and side drawn from a hash of the pass,
// and every 0.6 s it jinks to a new offset.
const SPAN = 13;                                    // a fighter's true span, metres
const PASSES = [6.4, 8.1, 9.7];                     // each fighter's time from one pass to the next
function fighterAt(i, t) {
  const every = PASSES[i];
  const clock = t + i * 2.3;
  const n = Math.floor(clock / every);
  const s = clock - n * every;
  const lasts = every - 1.4;
  if (s > lasts) return null;
  const u = s / lasts;
  const way = hash(n * 7 + i * 3) > 0.5 ? 1 : -1;
  const step = Math.floor(s / 0.6);
  const into = Math.min(1, (s - step * 0.6) / 0.22);
  const ease = into * into * (3 - 2 * into);
  const jink = (k, salt) => (hash(n * 53 + k * 11 + i * 5 + salt) - 0.5) * (k > 0 ? 1 : 0);
  const across = way * (-0.8 + 1.6 * u) + 0.13 * (jink(step - 1, 1) + (jink(step, 1) - jink(step - 1, 1)) * ease);
  const up = (hash(n * 13 + i) - 0.5) * 0.55 + 0.1 * Math.sin(u * Math.PI * 2 + i) + 0.09 * (jink(step - 1, 2) + (jink(step, 2) - jink(step - 1, 2)) * ease);
  return { n, across, up, range: 70 + 150 * Math.abs(u - 0.5) + 20 * i };
}

///////////////
// The turret pods
///////////////

const v3 = (a) => new THREE.Vector3(...a);

// A quad as a geometry, its corners in order round it.
function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return g;
}

// A wall panel pressed out of its sheet: the quad's own outline, its face raised toward `into` with
// the edge rolled up to it. Mapped as the quad is.
const ROLL = [0, 0.4, 1];                           // where across its edge a panel turns
function pressed(a, b, c, d, into, lift = 0.016, edge = 0.05) {
  const [A, B, C, D] = [a, b, c, d].map(v3);
  const n = new THREE.Vector3().crossVectors(B.clone().sub(A), D.clone().sub(A)).normalize();
  if (n.dot(v3(into).sub(A)) < 0) n.negate();
  const steps = (long) => ROLL.map((k) => (k * edge) / long);
  const [across, tall] = [steps(A.distanceTo(B)), steps(A.distanceTo(D))].map((k) => [...k, ...[...k].reverse().map((v) => 1 - v)]);
  const rise = (i) => Math.sin((Math.PI / 2) * ROLL[Math.min(i, 5 - i)]);
  const position = [];
  const uv = [];
  const corner = (i, j) => {
    const [u, v] = [across[i], tall[j]];
    const p = A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), v);
    position.push(...p.addScaledVector(n, lift * Math.min(rise(i), rise(j))).toArray());
    uv.push(u, v);
  };
  for (let i = 1; i < 6; i += 1) {
    for (let j = 1; j < 6; j += 1) for (const [p, q] of [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j - 1], [i, j], [i - 1, j]]) corner(p, q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return smoothed(g, 0.9);
}

// A round bar from a to b.
function bar(a, b, r, sides = 12) {
  const [p, q] = [v3(a), v3(b)];
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return g.translate(...p.add(q).multiplyScalar(0.5).toArray());
}

// A thin squared bar from a to b, its edges eased.
function strut(a, b, thick) {
  const [p, q] = [v3(a), v3(b)];
  const g = box(thick, thick, p.distanceTo(q));
  const m = new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0));
  if (Math.abs(q.clone().sub(p).normalize().y) > 0.99) m.lookAt(q, p, new THREE.Vector3(1, 0, 0));
  g.applyMatrix4(m.setPosition(p.clone().add(q).multiplyScalar(0.5)));
  return g;
}

// How far from the seated eye a line `dir` (a unit vector, at angle `off` from the port's axis)
// leaves the glass: through the tube's side, or through the dome at its end. The eye is on the
// port's axis, so only the angle matters.
function leaves(off) {
  const [s, c] = [Math.sin(off), Math.cos(off)];
  const end = PORT.at + PORT.tube;
  if (s > 1e-6 && PORT.r / s * c <= end) return PORT.r / s;
  // ((t c - end) / dome)^2 + (t s / r)^2 = 1, the far root.
  const [a, b, k] = [(c / PORT.dome) ** 2 + (s / PORT.r) ** 2, -2 * end * c / PORT.dome ** 2, (end / PORT.dome) ** 2 - 1];
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * k))) / (2 * a);
}

// The pale pressed shell around the breech. Its inner wall returns around a rolled lip to a
// recessed hub. The black mounting ring sits behind it, where the pale edge can catch the light.
const BREECH = [
  [0.58, 0], [0.66, 0.035], [0.715, 0.10], [0.725, 0.19],
  [0.718, 0.275], [0.674, 0.37], [0.614, 0.435], [0.555, 0.465],
  [0.522, 0.46], [0.496, 0.437], [0.464, 0.395], [0.409, 0.367],
  [0.327, 0.353], [0.26, 0.329], [0.20, 0.302], [0.12, 0.288],
];

function breech(add, mat, deck, side) {
  const [x, z] = at(0.77, side * 1.47);
  const h = deck + 0.91;
  const axis = new THREE.Vector3(-side * E[0], 0.06, -side * E[1]).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const depth = 0.94;
  const cast = (profile, material, sides = 40) => {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y * depth)), sides);
    add(g.applyQuaternion(turn), material, x, h, z);
  };
  cast([[0.68, -0.021], [0.754, 0.008], [0.735, 0.066], [0.705, 0.085]], mat.rib);
  cast(BREECH.slice(0, 11), mat.enamel);
  cast(BREECH.slice(10), mat.casting);
  cast([[0.28, 0.328], [0.245, 0.353], [0.204, 0.353], [0.188, 0.315]], mat.enamel, 36);
  cast([[0.165, 0.288], [0.164, 0.319], [0.119, 0.335], [0, 0.337]], mat.casting, 36);
  // The service hub and short gussets stay inside the rolled edge of the casting.
  const u = new THREE.Vector3(D[0], 0, D[1]).projectOnPlane(axis).normalize();
  const v = new THREE.Vector3().crossVectors(axis, u).normalize();
  const on = (a, b, c) => new THREE.Vector3(x, h, z).addScaledVector(u, a).addScaledVector(v, b).addScaledVector(axis, c * depth).toArray();
  for (let i = 0; i < 6; i += 1) {
    const a = (i + 0.3) * (Math.PI * 2) / 6;
    const point = (r, dep) => on(r * Math.cos(a), r * Math.sin(a), dep);
    const bolt = new THREE.SphereGeometry(0.026, 12, 4, 0, TAU, 0, Math.PI / 2).applyQuaternion(turn);
    add(bolt, mat.rail, ...point(0.503, 0.455));
  }
  for (const s of [-1, 1]) {
    add(strut(on(s * 0.51, -0.18, 0.45), on(s * 0.37, -0.14, 0.37), 0.075), mat.enamel);
    add(strut(on(s * 0.43, -0.16, 0.39), on(s * 0.42, -0.23, 0.40), 0.021), mat.grey);
  }
}

// The padded upper hatch rises from the station's ceiling, past the head of the gun ladder.
function topHatch(zone, mat, roof) {
  const hatch = new THREE.Group();
  hatch.name = 'falcon-top-hatch';
  const kit = batch();
  const { add } = kit;
  const { r, height } = HATCH_SHAFT;
  const y = roof + height;
  add(arc(OX, OZ, r - 0.027, r + 0.075, 0, TAU, roof - 0.055, roof + 0.082, 44, 'inner bottom'), mat.rail);
  add(arc(OX, OZ, r + 0.012, r + 0.012, 0, TAU, roof, y, 44, 'inner'), mat.frame);
  add(sleeve([[r, y - 0.13], [0.58, y - 0.055], [0.51, y - 0.022], [0.50, y + 0.025]]), mat.rail, OX, 0, OZ);
  add(new THREE.CylinderGeometry(0.504, 0.504, 0.055, 48), mat.hatchSkin, OX, y + 0.045, OZ);
  const pads = bin();
  const span = TAU / 6;
  for (let col = 0; col < 6; col += 1) {
    const edge = FACE + col * span;
    const [x, z] = [OX + r * Math.sin(edge), OZ + r * Math.cos(edge)];
    add(box(0.033, height - 0.13, 0.038), mat.rib, x, roof + height / 2 - 0.01, z, edge);
    const a = edge + span / 2;
    for (let row = 0; row < 3; row += 1) {
      const h = roof + 0.293 + row * 0.456;
      shaftPad(pads, r, a, h, span * r - 0.042, 0.415);
      if (row === 0) continue;
      add(arc(OX, OZ, r - 0.042, r - 0.042, edge + 0.049, edge + span - 0.049,
        h - 0.248, h - 0.225, 7, 'inner'), mat.seam);
    }
  }
  mesh(hatch, pads, mat.hatchPadding, 'falcon-hatch-shaft-pads');
  for (const s of [-1, 1]) {
    const [x, z] = at(-0.26, s * 0.20);
    add(box(0.09, 0.07, 0.11), mat.rib, x, y + 0.008, z, FACE);
  }
  const [x, z] = at(0.22);
  add(box(0.25, 0.022, 0.08), mat.rib, x, y + 0.01, z, FACE);
  for (const s of [-1, 1]) {
    const [ux, uz] = at(0.22, s * 0.07);
    add(box(0.028, 0.065, 0.027), mat.rail, ux, y - 0.026, uz, FACE);
  }
  add(new THREE.CylinderGeometry(0.017, 0.017, 0.16, 12).rotateZ(Math.PI / 2), mat.rail, x, y - 0.052, z, FACE);
  const [ix, iz] = at(0.42);
  add(box(0.074, 0.014, 0.021), mat.amber, ix, y + 0.016, iz, FACE);
  kit.done(hatch);
  zone.add(hatch);
}

// The bottom lining follows the back of the ladder down into the pod. It opens toward the
// seat and the step-off on the near side.
function lowerWell(add, mat) {
  const y = BOTTOM + 0.35;
  const cut = 2.12;
  const start = FACE + cut;
  const span = TAU - 2 * cut;
  add(sleeve([[0.72, y], [0.75, y + 0.43], [0.81, y + 0.83], [0.88, LOWER_ROOF - 0.26], [WELL, LOWER_ROOF]],
    start, span, 28), mat.bore, OX, 0, OZ);
  for (const [h, radius] of [[-1.49, 0.75], [-1.05, 0.82], [-0.60, 0.86]]) {
    rolledRib(add, mat, h, radius, start, span, 28);
  }
  add(sleeve([[WELL + 0.035, LOWER_ROOF + 0.095], [WELL - 0.037, LOWER_ROOF + 0.065], [WELL - 0.055, LOWER_ROOF],
    [WELL - 0.025, LOWER_ROOF - 0.12], [WELL + 0.064, LOWER_ROOF - 0.21]], IN, TAU, 48), mat.boreRib, OX, 0, OZ);
}

// One turret pod: its round wall, the bulkhead ahead with the gunport in it, the glass tube and
// dome beyond with the spoked frame and the barrels, the deck, the ceiling, the breech housing,
// the red panels and the round lamps, the seat on its post, and the control box with its two
// handgrips and the targeting display, which turn with the seat.
function buildPod(zone, mat, which) {
  const p = PODS[which];
  const { deck, roof, up, side } = p;
  const kit = batch();
  const { add } = kit;
  const shared = surfaces();
  const [cx, cz] = at(POD.at);
  const [A, R, U, C] = [v3(p.ahead), v3(p.right), v3(p.upward), v3(p.port)];
  const on = (u, v, w = 0) => C.clone().addScaledVector(R, u).addScaledVector(U, v).addScaledVector(A, w).toArray();
  const toPort = new THREE.Matrix4().makeBasis(R, U, A.clone().negate()).setPosition(C);
  const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), A);
  const count = 5;                                  // five aft facets, two cheeks and the gunport bulkhead
  const wallSpan = Math.PI * 2 - 2 * POD.cut;
  const wallAt = (a, inset = 0) => {
    const turn = side * Math.atan2(Math.sin(a - FACE), Math.cos(a - FACE));
    const relief = turn > POD.cut - 0.001 && turn < POD.cut + wallSpan / count + 0.001 ? 0.24 * side : 0;
    return [cx + (POD.r - inset) * Math.sin(a) + relief * E[0], cz + (POD.r - inset) * Math.cos(a) + relief * E[1]];
  };
  // Chamfered facets carry the same skin below and above the gunner. The top panels lean in
  // toward the overhead instruments.
  const skirt = deck + 0.22;
  const shoulder = deck + (roof - deck) * 0.77;
  const facetAt = (a, inset, h) => {
    const [x, z] = wallAt(a, inset);
    return [x, h, z];
  };
  for (let i = 0; i < count; i += 1) {
    const a = FACE + POD.cut + i * wallSpan / count;
    const b = a + wallSpan / count;
    const mid = (a + b) / 2;
    const rows = [[deck, 0.15], [skirt, 0], [shoulder, 0], [roof, 0.17]];
    for (let j = 1; j < rows.length; j += 1) {
      const [[low, bot], [high, top]] = [rows[j - 1], rows[j]];
      add(pressed(facetAt(a, bot, low), facetAt(b, bot, low), facetAt(b, top, high), facetAt(a, top, high), [cx, (low + high) / 2, cz]),
        j === 3 && i % 3 !== 1 ? mat.redSkin : mat.works);
    }
    add(strut(facetAt(a, 0.025, skirt), facetAt(a, 0.025, shoulder), 0.044), mat.rib);
    add(strut(facetAt(a, 0.025, shoulder), facetAt(a, 0.19, roof), 0.048), mat.rail);
    add(bar(facetAt(a, 0.038, deck + 0.83), facetAt(b, 0.038, deck + 0.83), 0.0145), i % 2 ? mat.pipe : mat.rust);
    if (i % 3 !== 1) {
      const [x, z] = wallAt(mid, 0.17);
      add(box(0.49, 0.30, 0.043), i % 2 ? mat.panel : mat.redSkin, x, deck + 1.07, z, mid);
    }
  }
  const edges = [-1, 1].map((s) => {
    const a = FACE + s * POD.cut;
    const [x, z] = wallAt(a);
    add(box(0.2, roof - deck, 0.36, 0.035, 2), mat.dark, x + 0.08 * Math.sin(a), (deck + roof) / 2, z + 0.08 * Math.cos(a), a);
    return { x, z, u: Math.sign((x - p.port[0]) * R.x + (z - p.port[2]) * R.z) };
  });
  // The bulkhead, square to the port's axis, from the deck to the ceiling, with the port in it.
  const [vDeck, vRoof] = [(deck - C.y) / U.y, (roof - C.y) / U.y];
  const plate = new THREE.Shape();
  plate.moveTo(-PORT.half, vDeck);
  plate.lineTo(PORT.half, vDeck);
  plate.lineTo(PORT.half, vRoof);
  plate.lineTo(-PORT.half, vRoof);
  plate.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, PORT.r, 0, Math.PI * 2, true);
  plate.holes.push(hole);
  const bulk = new THREE.ShapeGeometry(plate, 56);
  bulk.applyMatrix4(toPort);
  add(bulk, mat.bulkhead);
  // Its cheeks back to the wall's edges, and the deck and ceiling run forward to meet it.
  for (const edge of edges) {
    const u = edge.u * PORT.half;
    add(quad([edge.x, deck, edge.z], on(u, vDeck), on(u, vRoof), [edge.x, roof, edge.z]), mat.works);
  }
  const [l, r] = edges[0].u < 0 ? edges : [edges[1], edges[0]];
  add(quad([l.x, roof - 0.004, l.z], on(-PORT.half, vRoof), on(PORT.half, vRoof), [r.x, roof - 0.004, r.z]), mat.ceiling);
  add(quad([l.x, deck + 0.004, l.z], [r.x, deck + 0.004, r.z], on(PORT.half, vDeck), on(-PORT.half, vDeck)), mat.deck);
  // Bolted strakes up the bulkhead either side of the port, a red panel over it and a dark one
  // under it.
  for (const s of [-1, 1]) {
    add(box(0.07, vRoof - vDeck, 0.05).translate(s * (PORT.r + 0.12), (vRoof + vDeck) / 2, 0.025).applyMatrix4(toPort), mat.rib);
    for (let v = vDeck + 0.2; v < vRoof; v += 0.32) add(stud(0.017, 0.012).translate(s * (PORT.r + 0.12), v, 0.05).applyMatrix4(toPort), mat.rail);
  }
  add(box(0.7, Math.min(0.3, vRoof - PORT.r - 0.12), 0.04).translate(0, (vRoof + PORT.r + 0.06) / 2, 0.02).applyMatrix4(toPort), mat.redSkin);
  add(box(0.8, 0.24, 0.05).translate(0, vDeck + 0.3, 0.025).applyMatrix4(toPort), mat.panel);
  // A tube lamp up the bulkhead's left edge, small red lamps either side of the port, and a pipe
  // along its top in brackets.
  const lampU = -(PORT.half - 0.1);
  add(box(0.075, 0.74, 0.05).translate(lampU, 0.45, 0.04).applyMatrix4(toPort), mat.dark);
  add(new THREE.CapsuleGeometry(0.018, 0.604, 4, 14).translate(lampU, 0.45, 0.066).applyMatrix4(toPort), mat.tubeLamp);
  for (const s of [-1, 1]) {
    for (const v of [-0.08, -0.22]) {
      add(box(0.05, 0.05, 0.03).translate(s * (PORT.r + 0.24), v, 0.03).applyMatrix4(toPort), mat.dark);
      add(box(0.026, 0.026, 0.01).translate(s * (PORT.r + 0.24), v, 0.05).applyMatrix4(toPort), v < -0.15 ? mat.amber : mat.red);
    }
  }
  add(new THREE.CylinderGeometry(0.026, 0.026, 2 * PORT.half - 0.1, 18, 1, true).rotateZ(Math.PI / 2).translate(0, vRoof - 0.1, 0.07).applyMatrix4(toPort), mat.pipe);
  for (const u of [-0.6, 0, 0.6]) add(box(0.03, 0.06, 0.08).translate(u, vRoof - 0.1, 0.04).applyMatrix4(toPort), mat.rib);
  // Round the port on the bulkhead: a flat frame in eight bolted segments, a conduit pair arched
  // over it from either side, and a cluster of three small lamps each side (white, red, amber).
  const frameRing = new THREE.LatheGeometry([[0.176, 0], [0.174, 0.008], [0.166, 0.013], [0.155, 0.014], [0.05, 0.014], [0.036, 0.013], [0.028, 0.008]]
    .map(([r, y]) => new THREE.Vector2(PORT.r + r, y)), 48);
  add(frameRing.rotateX(Math.PI / 2).applyMatrix4(toPort), mat.grey);
  for (let k = 0; k < 8; k += 1) {
    const a = ((k + 0.5) / 8) * TAU;
    add(box(0.14, 0.012, 0.01).translate(PORT.r + 0.1, 0, 0.018).applyMatrix4(new THREE.Matrix4().makeRotationZ(a)).applyMatrix4(toPort), mat.dark);
  }
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU;
    add(stud(0.013, 0.01).translate((PORT.r + 0.135) * Math.cos(a), (PORT.r + 0.135) * Math.sin(a), 0.013).applyMatrix4(toPort), mat.rail);
  }
  for (const [lift, thick] of [[0.24, 0.016], [0.29, 0.012]]) {
    const R = PORT.r + lift;
    const path = new THREE.CatmullRomCurve3([[-R, -0.75], [-R, -0.2], ...Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI - (i / 8) * Math.PI;
      return [R * Math.cos(a), R * Math.sin(a)];
    }), [R, -0.2], [R, -0.75]].map(([u, v]) => new THREE.Vector3(u, v, 0.03 + thick)));
    add(new THREE.TubeGeometry(path, 40, thick, 8).applyMatrix4(toPort), mat.pipe);
  }
  for (const s of [-1, 1]) {
    [mat.cream, mat.red, mat.amber].forEach((lamp, i) => {
      const [u, v] = [s * (PORT.r + 0.27), 0.62 - i * 0.075];
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 18).rotateX(Math.PI / 2).translate(u, v, 0.03).applyMatrix4(toPort), mat.dark);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 18).rotateX(Math.PI / 2).translate(u, v, 0.05).applyMatrix4(toPort), lamp);
    });
  }
  // The port's frame: a heavy ring at the bulkhead, a lighter one where the tube meets the dome,
  // a hub ring at the dome's crown, and eight spokes from the frame along the tube and over the
  // dome to the hub, all just inside the glass.
  const ringAt = (radius, thick, w, segs) => add(new THREE.TorusGeometry(radius, thick, 8, segs).translate(0, 0, -w).applyMatrix4(toPort), mat.rib);
  ringAt(PORT.r + 0.01, 0.055, 0, 48);
  ringAt(PORT.r - 0.03, 0.025, PORT.tube, 40);
  const crown = PORT.dome * Math.sqrt(1 - (0.1 / PORT.r) ** 2);
  ringAt(0.1, 0.028, PORT.tube + crown - 0.03, 24);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const point = (radius, w) => on(radius * Math.cos(a), radius * Math.sin(a), w);
    const inset = PORT.r - 0.035;
    add(bar(point(inset, 0), point(inset, PORT.tube), 0.016), k % 2 ? mat.rib : mat.rail);
    let last = point(inset, PORT.tube);
    for (let j = 1; j <= 6; j += 1) {
      const angle = (j / 6) * Math.acos(0.1 / PORT.r);
      const radius = Math.max(0.1, inset * Math.cos(angle));
      const next = point(radius, PORT.tube + (PORT.dome - 0.03) * Math.sin(angle) * (j === 6 ? crown / PORT.dome : 1));
      add(bar(last, next, 0.015, 8), mat.rib);
      last = next;
    }
  }
  // The ceiling is opened either for the lower ladder or for the separate upper hatch.
  const disc = (y, radius, bore) => {
    const shape = new THREE.Shape();
    shape.absarc(cx, -cz, radius, 0, TAU, false);
    if (bore) {
      const gap = new THREE.Path();
      gap.absarc(OX, -OZ, bore, 0, TAU, true);
      shape.holes.push(gap);
    }
    const g = new THREE.ShapeGeometry(shape, 48);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  };
  add(disc(deck, POD.r + 0.18, up > 0 ? HATCH : 0), mat.deck);
  add(disc(roof, POD.r + (up > 0 ? 0.18 : 0.32), up > 0 ? HATCH_SHAFT.r : WELL), mat.ceiling);
  if (up > 0) {
    add(arc(OX, OZ, HATCH, HATCH + 0.08, 0, TAU, deck - 0.04, deck + 0.019, 44, 'inner outer top'), mat.rib);
    ladder(add, mat, TOP, TOP + 0.95);
    topHatch(zone, mat, roof);
  } else {
    ladder(add, mat, BOTTOM + 0.06, LOWER_ROOF);
  }

  // Instrument plates are pitched toward the seat, with round jewel lamps and small levers.
  const instrument = (s, out, height, tilt, colours) => {
    const [x, z] = at(out, s * 0.79);
    const panel = new THREE.Group();
    panel.position.set(x, roof - height, z);
    panel.rotation.set(0, FACE, -s * tilt, 'YXZ');
    panel.updateMatrix();
    const fit = (g, m, x, y, z) => add(g.translate(x, y, z).applyMatrix4(panel.matrix), m);
    fit(box(0.56, 0.034, 0.72), mat.grey, 0, 0, 0);
    fit(box(0.45, 0.015, 0.245), mat.instruments, 0, -0.024, 0.195);
    for (let k = 0; k < colours.length; k += 1) {
      const x = ((k % 2) - 0.5) * 0.25;
      const z = -0.25 + Math.floor(k / 2) * 0.18;
      fit(new THREE.CylinderGeometry(0.060, 0.058, 0.024, 18), mat.rib, x, -0.027, z);
      fit(new THREE.SphereGeometry(0.047, 18, 5, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), colours[k], x, -0.041, z);
    }
    for (const x of [-0.17, -0.06, 0.05, 0.16]) fit(box(0.023, 0.034, 0.024), mat.grip, x, -0.044, -0.335);
  };
  instrument(-side, 0.58, 0.20, 0.67, [mat.red, mat.cream, mat.amber, mat.red]);
  instrument(side, -0.19, 0.93, 1.3, [mat.red, mat.amber, mat.cream, mat.red]);

  // The side opposite the shroud has tall red access plates beside ladder-like runners.
  const ladderSide = FACE - side * 1.65;
  for (const gap of [-0.16, 0.16]) {
    const a = ladderSide + gap;
    const [x, z] = wallAt(a, 0.17);
    add(box(0.022, 0.84, 0.028), mat.rail, x, deck + 0.96, z, a);
    for (let k = 0; k < 5; k += 1) {
      add(box(0.125, 0.015, 0.019), mat.rib, x, deck + 0.65 + 0.15 * k, z, a);
    }
  }
  const [px, pz] = wallAt(ladderSide, 0.18);
  add(box(0.25, 0.82, 0.03), mat.redSkin, px, deck + 0.96, pz, ladderSide);

  breech(add, mat, deck, side);
  kit.done(zone);
  // The hose from the breech to the ceiling: one smooth run, with a rolled rib every few centimetres.
  const hose = new THREE.Group();
  hose.name = `falcon-turret-${which}-hose`;
  const [hx, hz] = at(0.43, side * 0.83);
  const [tx, tz] = at(0.27, side * 0.77);
  const run = new THREE.CatmullRomCurve3([[hx, deck + 1.26, hz], [hx, deck + 1.61, hz], [tx, roof - 0.31, tz], [tx, roof, tz]].map(v3), false, 'centripetal');
  const lengths = batch();
  lengths.add(new THREE.TubeGeometry(run, 16, 0.039, 18), mat.column);
  const ribs = Math.floor(run.getLength() / 0.097);
  for (let i = 0; i < ribs; i += 1) {
    const u = (i + 0.5) / ribs;
    const rib = new THREE.TorusGeometry(0.039, 0.0094, 5, 18);
    rib.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), run.getTangentAt(u)));
    lengths.add(rib, mat.column, ...run.getPointAt(u).toArray());
  }
  lengths.done(hose);
  zone.add(hose);
  // The seat's foot.
  const [sx, sz] = at(SEAT_OUT);
  const foot = new THREE.Mesh(new THREE.LatheGeometry([[0.26, 0], [0.259, 0.016], [0.25, 0.027], [0.21, 0.044], [0.196, 0.05], [0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 40), mat.dark);
  foot.position.set(sx, deck, sz);
  zone.add(foot);

  // The glass: a tube out from the port and a dome closing it, both showing the world outside.
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(PORT.r, PORT.r, PORT.tube, 28, 1, true), basic('#000000'));
  tube.quaternion.copy(along);
  tube.position.copy(C).addScaledVector(A, PORT.tube / 2);
  const cap = new THREE.SphereGeometry(PORT.r, 24, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  cap.scale(1, PORT.dome / PORT.r, 1);
  const dome = new THREE.Mesh(cap, tube.material);
  dome.quaternion.copy(along);
  dome.position.copy(C).addScaledVector(A, PORT.tube);
  tube.name = `falcon-turret-${which}-glass`;
  dome.name = `falcon-turret-${which}-dome`;
  for (const glass of [tube, dome]) {
    glass.userData.outside = 'window';
    zone.add(glass);
  }

  // The barrels: two stacked either side of the port, running out along the tube from the
  // bulkhead. Each side turns a little after the aim from its root, and each barrel kicks back
  // when it fires.
  const barrels = [];
  const sides = [-1, 1].map((side) => {
    const root = new THREE.Group();
    root.position.fromArray(on(side * (PORT.r - 0.14), 0, 0));
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R.clone().negate(), U, A));
    zone.add(root);
    for (const level of [1, -1]) {
      const gun = new THREE.Group();
      const tubeOf = new THREE.Mesh(mat.barrel, mat.gun);
      tubeOf.position.z = 0.38;
      const muzzle = new THREE.Mesh(mat.muzzle, mat.dark);
      muzzle.position.z = 0.74;
      const sleeve = new THREE.Mesh(mat.sleeve, mat.dark);
      sleeve.position.z = 0.1;
      gun.add(tubeOf, muzzle, sleeve);
      gun.position.y = level * 0.065;
      root.add(gun);
      const flash = glow(root, '#FF6A3A', 0.22, 0, level * 0.065, 0.8, 0);
      barrels.push({ gun, flash, side, level });
    }
    return { root, rest: root.quaternion.clone() };
  });

  // The seat: a post, and on it the seat, its back and the arms, all turning together.
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 18), mat.rail);
  post.position.set(sx, deck + 0.25, sz);
  zone.add(post);
  const seat = new THREE.Group();
  seat.name = `falcon-turret-${which}-seat`;
  seat.position.set(sx, deck + 0.42, sz);
  const rest = FACE - up * 0.51;                    // parked toward the hatch, angled away from the yoke
  seat.rotation.y = rest;
  // Upholstery stuffed round at every edge, on a pressed shell.
  const chair = batch();
  chair.add(box(0.466, 0.102, 0.432, 0.046, 3), mat.cushion, 0, 0, 0.005);
  chair.add(box(0.376, 0.43, 0.11, 0.05, 3), mat.cushion, 0, 0.246, 0.204);
  chair.add(box(0.228, 0.124, 0.11, 0.05, 3), mat.cushion, 0, 0.465, 0.219);
  chair.add(box(0.484, 0.048, 0.452, 0.022, 2), mat.casting, 0, -0.055, 0);
  chair.add(box(0.41, 0.462, 0.058, 0.027, 2), mat.casting, 0, 0.25, 0.255);
  for (const s of [-1, 1]) chair.add(bar([s * 0.27, 0.19, 0.17], [s * 0.21, -0.05, 0.12], 0.014), mat.rail);
  chair.done(seat);
  const seatBack = new THREE.Mesh(box(0.18, 0.11, 0.019), mat.panel);
  seatBack.position.set(0, 0.26, 0.282);
  seat.add(seatBack);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(box(0.06, 0.05, 0.36, 0.022, 3), mat.dark);
    arm.position.set(side * 0.27, 0.2, 0.02);
    seat.add(arm);
  }
  zone.add(seat);

  // The yoke on its column, with the handgrips and the targeting display, turning about the
  // seat's post with the aim. Inside it -z is ahead, +x the gunner's right, +y up from the deck.
  const yoke = new THREE.Group();
  yoke.position.set(sx, deck, sz);
  const use = FACE + Math.PI;
  yoke.rotation.y = use;
  zone.add(yoke);
  const eyeIn = [0, 1.1, -(EYE_OUT - SEAT_OUT)];
  const grips = { y: up > 0 ? 0.60 : 0.56, z: -TURRETS.grips[which] };
  const yokeKit = batch();
  const { add: fit } = yokeKit;
  const footZ = grips.z + 0.11;
  fit(new THREE.CylinderGeometry(0.095, 0.12, 0.081, 24), mat.frame, 0, 0.045, footZ);
  fit(box(0.116, grips.y * 0.88, 0.091), mat.dark, 0, grips.y / 2, footZ, 0, 0.14);
  fit(box(0.148, 0.15, 0.128), mat.control, 0, grips.y - 0.15, footZ - 0.039);
  fit(box(0.20, 0.038, 0.105), mat.rail, 0, grips.y - 0.12, grips.z);
  fit(box(0.186, 0.164, 0.104), mat.control, 0, grips.y + 0.014, grips.z - 0.019);
  fit(box(0.198, 0.024, 0.119), mat.rail, 0, grips.y + 0.105, grips.z - 0.019);
  fit(box(0.186, 0.026, 0.109), mat.rib, 0, grips.y - 0.074, grips.z - 0.019);
  fit(box(0.14, 0.014, 0.042), mat.bus, 0, grips.y + 0.123, grips.z - 0.015);
  for (const x of [-0.047, 0, 0.047]) {
    fit(new THREE.CylinderGeometry(0.014, 0.015, 0.027, 12, 1, true), mat.rail, x, grips.y + 0.137, grips.z - 0.015);
  }
  for (const x of [-0.094, 0.094]) {
    fit(new THREE.BoxGeometry(0.0025, 0.06, 0.068), mat.instruments, x, grips.y + 0.021, grips.z - 0.018);
  }
  for (const face of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      fit(new THREE.BoxGeometry(0.013, 0.010, 0.008), [mat.red, mat.cream, mat.red, mat.amber][k],
        -0.048 + k * 0.032, grips.y + 0.063, grips.z - 0.019 + face * 0.055);
    }
    for (const x of [-0.068, 0.051]) {
      fit(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 12), mat.rail, x, grips.y - 0.016, grips.z - 0.019 + face * 0.057, 0, Math.PI / 2);
    }
  }

  const handles = [-1, 1].map((s) => {
    fit(strut([s * 0.07, grips.y - 0.13, footZ], [s * 0.245, grips.y - 0.12, grips.z + 0.025], 0.038), mat.frame);
    fit(new THREE.CylinderGeometry(0.048, 0.047, 0.044, 20), mat.rail, s * 0.245, grips.y - 0.12, grips.z + 0.025);
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.245, grips.y - 0.098, grips.z + 0.025);
    const handle = batch();
    handle.add(new THREE.CylinderGeometry(0.023, 0.026, 0.192, 20), mat.brass, 0, 0.116);
    handle.add(new THREE.CylinderGeometry(0.033, 0.035, 0.047, 20), mat.grip, 0, 0.027);
    handle.add(new THREE.CylinderGeometry(0.026, 0.027, 0.065, 20), mat.grip, 0, 0.205);
    handle.add(new THREE.CylinderGeometry(0.019, 0.022, 0.018, 20), mat.red, 0, 0.243);
    handle.add(box(0.018, 0.044, 0.018), mat.rail, 0, 0.168, 0.023);
    handle.done(pivot);
    yoke.add(pivot);
    return pivot;
  });

  // A short bracket carries the targeting scope to one edge of the seated view. Its housing has
  // a ribbed back and indicator row, which are visible on approach from either side.
  const offset = Math.asin(p.ahead[1]) - (up > 0 ? 0.48 : -0.47);
  const shown = { y: eyeIn[1] + 0.49 * Math.sin(offset), z: eyeIn[2] - 0.49 * Math.cos(offset) };
  const tiltBack = -Math.atan2(eyeIn[1] - shown.y, eyeIn[2] - shown.z);
  const join = [0, grips.y + 0.084, grips.z - 0.028];
  fit(strut(join, [0, shown.y - 0.007, shown.z - 0.046], 0.156), mat.control);
  for (const x of [-0.062, 0.062]) {
    fit(strut([x, grips.y + 0.043, grips.z - 0.015], [x, shown.y + 0.004, shown.z - 0.038], 0.018), mat.rail);
  }
  fit(box(SCOPE.w + 0.044, SCOPE.h + 0.033, 0.071), mat.control, 0, shown.y, shown.z, 0, tiltBack);
  fit(box(SCOPE.w + 0.056, 0.016, 0.076), mat.rib, 0, shown.y + 0.084, shown.z, 0, tiltBack);
  for (let k = 0; k < 4; k += 1) {
    fit(new THREE.BoxGeometry(0.112, 0.008, 0.008).translate(-0.023, -0.043 + k * 0.02, -0.039),
      mat.rail, 0, shown.y, shown.z, 0, tiltBack);
  }
  for (const [x, colour] of [[0.068, mat.red], [0.093, mat.amber]]) {
    fit(new THREE.BoxGeometry(0.011, 0.011, 0.011).translate(x, 0.045, -0.04), colour, 0, shown.y, shown.z, 0, tiltBack);
  }
  yokeKit.done(yoke);
  const screen = new THREE.Group();
  screen.position.set(0, shown.y, shown.z);
  screen.rotation.x = tiltBack;
  screen.translateZ(0.038);
  yoke.add(screen);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SCOPE.w, SCOPE.h), mat.scope);
  screen.add(face);
  const layer = (mesh, z) => {
    mesh.position.z = z;
    screen.add(mesh);
    return mesh;
  };
  const cross = layer(new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.045), mat.sight), 0.002);
  const blips = PASSES.map(() => layer(new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.022), mat.blip), 0.003));
  const burst = layer(new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), mat.burst), 0.004);
  burst.visible = false;
  const miss = layer(new THREE.Mesh(new THREE.PlaneGeometry(0.003, 1), mat.trace), 0.004);
  miss.visible = false;
  const pips = Array.from({ length: 10 }, (_, i) => {
    const pip = layer(new THREE.Mesh(new THREE.PlaneGeometry(0.009, 0.009), mat.pip), 0.004);
    pip.position.set(-SCOPE.w / 2 + 0.015 + i * 0.013, -SCOPE.h / 2 + 0.014, 0.004);
    pip.name = `falcon-turret-${which}-hit`;
    pip.visible = false;
    return pip;
  });
  const score = canvasTex(256, 32, (pen, w, h) => tally(pen, w, h));
  const board = layer(new THREE.Mesh(new THREE.PlaneGeometry(SCOPE.w - 0.02, (SCOPE.w - 0.02) / 8), new THREE.MeshBasicMaterial({ map: score, transparent: true, toneMapped: false })), 0.003);
  board.position.y = SCOPE.h / 2 - 0.02;
  board.name = `falcon-turret-${which}-tally`;

  // What a click fires: the grips, and while seated the whole of the port, so that a click
  // wherever the gunner points out of it fires there.
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.30, 0.19), mat.hidden);
  trigger.position.set(0, grips.y + 0.04, grips.z);
  trigger.name = `falcon-turret-${which}-target`;
  yoke.add(trigger);
  const eyeAt = v3(p.eye);
  const meet = new THREE.Vector3();
  const pointing = { dir: new THREE.Vector3(), at: -1 };
  trigger.raycast = function raycast(caster, hits) {
    const ray = caster.ray;
    if (ray.origin.distanceTo(eyeAt) < 0.3) {
      pointing.dir.copy(ray.direction);
      pointing.at = performance.now();
      const facing = ray.direction.dot(A);
      if (facing > 0.05) {
        const far = C.clone().sub(ray.origin).dot(A) / facing;
        ray.at(far, meet);
        if (meet.distanceTo(C) < PORT.r && far < caster.far) hits.push({ distance: far, point: meet.clone(), object: this });
      }
    }
    THREE.Mesh.prototype.raycast.call(this, caster, hits);
  };

  // The fighters, drawn small and near inside the glass (see the top), and the bolts.
  const craft = PASSES.map(() => {
    const ship = new THREE.Group();
    ship.add(new THREE.Mesh(mat.fighter.body, mat.hull), new THREE.Mesh(mat.fighter.engine, mat.engine), new THREE.Mesh(mat.fighter.canopy, mat.canopy));
    ship.visible = false;
    ship.name = `falcon-turret-${which}-fighter`;
    zone.add(ship);
    const blast = glow(zone, '#FFC070', 1, 0, 0, 0, 0);
    blast.visible = false;
    return { ship, blast };
  });
  const bolts = [0, 1].map(() => {
    const bolt = new THREE.Mesh(mat.bolt, mat.boltLight);
    bolt.visible = false;
    zone.add(bolt);
    return bolt;
  });
  // The gunsight: a small ring held at the middle of the seated view.
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.009, 0.0115, 24), mat.reticle);
  reticle.renderOrder = 5;
  reticle.visible = false;
  zone.add(reticle);

  const lamp = new THREE.PointLight('#F0E6D6', 5.6, 4.5, 1.55);
  const [fx, fz] = at(1.06, -side * 0.32);
  lamp.position.set(fx, deck + 1.60, fz);
  zone.add(lamp);
  // What the ladder's controls are pointed at in this pod: the ladder's top, or its foot.
  const [lx, lz] = at(0.3);
  const end = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.12), mat.hidden);
  end.position.set(lx, up > 0 ? deck + 0.5 : deck + 0.8, lz);
  end.rotation.y = FACE;
  end.name = `falcon-ladder-${which}`;
  zone.add(end);
  // The red lamp over the hatch that pulses while a session waits on the owner. It also hears
  // which camera draws the pod each frame, which is how the turret knows where the eye looks.
  const alarm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.06), basic('#3A0E0A'));
  const [ax, az] = at(-0.25);
  alarm.position.set(ax, roof - 0.12, az);
  alarm.rotation.y = FACE;
  alarm.frustumCulled = false;
  zone.add(alarm);
  const own = {
    zone, alarm, camera: null,
    seat, rest, use, swing: { from: rest, to: rest, start: -10, count: 0 }, asked: 0,
    yoke, handles, sides, barrels, screen, cross, blips, burst, miss, pips, score, craft, bolts, ring: reticle,
    pointing, eye: eyeAt, axis: A, right: R, upward: U,
    aim: { across: 0, up: 0 }, fired: -10, shots: 0, hits: 0, pair: 0, burstAt: -10, downs: PASSES.map(() => -1), shown: '',
  };
  alarm.onBeforeRender = (renderer, scene, camera) => {
    own.camera = camera;
  };
  return own;
}

export function build({ zones }) {
  const both = THREE.DoubleSide;
  const enamelMap = canvasTex(256, 128, enamel);
  const padMap = tile(192, padding, 1);
  // Everything of metal and cloth is worn as the rest of the ship behind the cockpit is (wear.js),
  // its glow from no lamp turned down so the well and the pods are lit by their own lamps.
  const worn = (m, o = {}) => wear(m, { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.85, chips: 0.01, relief: 0.45, bare: '#9C978F', contrast: 1.4, mirror: 0.35, fill: 1.4, ...o });
  // The pods' skin and the passage's grating, drawn twice as fine as their layouts are given, and
  // the relief of what is drawn.
  const skin = tile(512, (pen, w, h) => {
    pen.scale(2, 2);
    works(pen, w / 2, h / 2);
  });
  const tread = tile(512, (pen, w, h) => {
    pen.scale(2, 2);
    grating(pen, w / 2, h / 2);
  }, 1.5);
  const raisedAs = (map, strength) => {
    const bumps = relief(map.image, { strength, wrap: true });
    if (!bumps) return {};
    bumps.wrapS = bumps.wrapT = THREE.RepeatWrapping;
    bumps.repeat.copy(map.repeat);
    return { normalMap: bumps };
  };
  const raised = raisedAs(skin, 3);
  const mat = {
    works: new THREE.MeshStandardMaterial({ map: skin, ...raised, roughness: 0.8, side: both }),
    grating: new THREE.MeshStandardMaterial({ map: tread, ...raisedAs(tread, 2.5), roughness: 0.8, side: both }),
    hatchPadding: new THREE.MeshStandardMaterial({ map: padMap, roughness: 0.86, side: both }),
    seam: basic('#6E6860', { side: both }),
    bore: new THREE.MeshStandardMaterial({ map: enamelMap, color: '#8E877E', roughness: 0.42, metalness: 0.45, side: both }),
    boreRib: std('#8E8880', { rough: 0.32, metal: 0.6, flat: false, side: both }),
    rung: std('#4E4A45', { rough: 0.4, metal: 0.55, flat: false }),
    deck: std('#3A3631', { flat: false, rough: 0.55, metal: 0.4, side: both }),
    ceiling: std('#2A2724', { flat: false, rough: 0.7, metal: 0.3, side: both }),
    bulkhead: new THREE.MeshStandardMaterial({ map: skin, ...raised, color: '#8E8A84', roughness: 0.6, metalness: 0.35, side: both }),
    frame: std('#2E2B28', { flat: false, rough: 0.5, metal: 0.5, side: both }),
    rib: std('#55514C', { flat: false, rough: 0.55, metal: 0.45, side: both }),
    dark: std('#24211E', { flat: false, rough: 0.6, metal: 0.35, side: both }),
    control: new THREE.MeshStandardMaterial({ map: canvasTex(160, 192, (pen, w, h) => stencilPlate(pen, w, h, '#4A4640')), roughness: 0.5, metalness: 0.3 }),
    instruments: new THREE.MeshStandardMaterial({ map: canvasTex(192, 96, instrumentPlate), roughness: 0.58 }),
    bus: std('#506487', { flat: false, rough: 0.54, metal: 0.23 }),
    grey: std('#6E6A64', { flat: false, rough: 0.55, metal: 0.4, side: both }),
    gun: std('#4A4744', { rough: 0.4, metal: 0.6, flat: false }),
    rail: std('#5A554F', { flat: false, rough: 0.38, metal: 0.55, side: both }),
    pipe: std('#8A857D', { flat: false, rough: 0.45, metal: 0.5, side: both }),
    rust: std('#6E3C2C', { flat: false, rough: 0.7, side: both }),
    enamel: new THREE.MeshStandardMaterial({ map: enamelMap, color: '#B8B2A8', roughness: 0.39, metalness: 0.3, side: both }),
    casting: std('#A39D93', { rough: 0.4, metal: 0.45, side: both, flat: false }),
    redSkin: new THREE.MeshStandardMaterial({ map: canvasTex(160, 192, (pen, w, h) => stencilPlate(pen, w, h, '#853937')), roughness: 0.69, metalness: 0.10, side: both }),
    panel: new THREE.MeshStandardMaterial({ map: canvasTex(160, 192, (pen, w, h) => stencilPlate(pen, w, h, '#47433E')), roughness: 0.6, metalness: 0.3, side: both }),
    hatchSkin: new THREE.MeshStandardMaterial({ map: canvasTex(192, 192, hatchPlate), roughness: 0.74, metalness: 0.12 }),
    brass: std('#C5A76B', { rough: 0.43, metal: 0.38, flat: false }),
    cushion: std('#8A8278', { rough: 0.6, flat: false }),
    slit: basic('#B9C6D4'),
    tubeLamp: basic('#FFD49C'),
    column: std('#6A6660', { rough: 0.4, metal: 0.6, flat: false }),
    grip: std('#1E1F21', { flat: false, rough: 0.6 }),
    hose: wear(std('#4E4A45', { rough: 0.55, metal: 0.2, flat: false }), { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.85, chips: 0, relief: 0.3, contrast: 1.4, mirror: 0.3, set: 'canvas', setScale: 0.2, setStrength: [0.6, 1.2, 0.8] }),
    lamp: basic('#FFE6BE'),
    red: basic('#FF3A26'),
    amber: basic('#FFC04A'),
    cream: basic('#FFF2C8'),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
    scope: new THREE.MeshBasicMaterial({ map: canvasTex(352, 224, scope), toneMapped: false }),
    sight: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, sight), transparent: true, depthWrite: false, toneMapped: false }),
    blip: new THREE.MeshBasicMaterial({ map: canvasTex(96, 64, blipFace), transparent: true, depthWrite: false, toneMapped: false }),
    burst: basic('#FFE08A', { additive: true, opacity: 1, fog: false }),
    trace: basic('#FF5A3A', { additive: true, opacity: 0.9, fog: false }),
    pip: basic('#FFB347'),
    hull: std('#C4C7CB', { rough: 0.6, metal: 0.3, side: both }),
    engine: basic('#FF8A3A', { fog: false }),
    canopy: basic('#5A1410', { fog: false }),
    boltLight: basic('#FF4A2A', { additive: true, opacity: 1, fog: false }),
    reticle: new THREE.MeshBasicMaterial({ color: '#FFC870', transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, toneMapped: false, side: both }),
    barrel: new THREE.CylinderGeometry(0.026, 0.032, 0.72, 16).rotateX(Math.PI / 2),
    muzzle: new THREE.CylinderGeometry(0.04, 0.036, 0.09, 16).rotateX(Math.PI / 2),
    sleeve: new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16).rotateX(Math.PI / 2),
    bolt: new THREE.BoxGeometry(0.012, 0.012, 0.3),
    fighter: fighter(),
  };
  // The photographed sets (storyboard/wear/wear.js), each over the paint its part already has.
  const steel = { set: 'steel', setScale: 0.7, setStrength: [0.55, 1, 1] };
  const brushed = { set: 'metal', setScale: 0.4, setStrength: [0.9, 1.6, 1] };
  const enamelled = { set: 'plastic', setScale: 0.5, setStrength: [0.8, 2.4, 1] };
  const plated = { set: 'steel', setScale: 0.9, setStrength: [0.4, 1.3, 1] };
  const hide = { set: 'leather', setScale: 0.45, setStrength: [0.35, 1.3, 0.9] };
  for (const name of ['works', 'grating', 'bulkhead', 'frame', 'rib', 'dark', 'grey', 'rust', 'ceiling']) worn(mat[name], { chips: 0.004, ...steel });
  for (const name of ['panel', 'redSkin', 'control', 'hatchSkin']) worn(mat[name], { chips: 0.004, ...plated });
  worn(mat.bore, { scale: 1.6, grime: 0.9, chips: 0.012, relief: 0.5, mirror: 0.45, ...steel });
  worn(mat.enamel, { scale: 1.6, grime: 0.8, chips: 0.012, relief: 0.35, mirror: 0.45, ...enamelled });
  for (const name of ['boreRib', 'gun', 'casting', 'brass']) worn(mat[name], { chips: 0.015, mirror: 0.7, bare: '#A8A39A', ...brushed });
  worn(mat.pipe, { scale: 3, chips: 0, mirror: 0.7, ...brushed });
  worn(mat.column, { scale: 3, grime: 0.5, chips: 0, relief: 0.2, mirror: 0.6, ...brushed });
  for (const name of ['rung', 'rail']) worn(mat[name], { chips: 0.008, mirror: 0.6, bare: '#7E7972', ...brushed });
  worn(mat.grip, { chips: 0, mirror: 0.3, set: 'rubber', setScale: 0.3, setStrength: [0.6, 1.2, 1] });
  worn(mat.hatchPadding, { scale: 1.6, grime: 0.6, chips: 0, relief: 0.15, spread: 0.2, ...hide });
  worn(mat.deck, { scale: 1.2, grime: 0.9, chips: 0.01, mirror: 0.8, set: 'plate', setScale: 0.7, setStrength: [0.8, 1.6, 1] });
  worn(mat.instruments, { chips: 0.004, relief: 0.3, ...steel });
  worn(mat.cushion, { scale: 1.6, grime: 0.6, chips: 0, relief: 0.15, spread: 0.2, low: 0.3, ...hide });
  buildWell(zones.well, mat);
  // The pods' own steel, a shade darker and dirtier than the well's: worn dark steel round the gunner.
  const podMat = { ...mat };
  for (const [name, colour] of [['bulkhead', '#66625D'], ['grey', '#4E4B47'], ['rib', '#403D39']]) {
    podMat[name] = mat[name].clone();
    podMat[name].color.set(colour);
    worn(podMat[name], { chips: 0.004, grime: 0.95, ...steel });
  }
  const pods = { top: buildPod(zones.turretTop, podMat, 'top'), bottom: buildPod(zones.turretBottom, podMat, 'bottom') };
  // The well's and each pod's own shade (shade.js): the seats swing, the yokes and barrels turn.
  occlude(zones.well);
  for (const [which, pod] of Object.entries(pods)) {
    const moving = [pod.seat, pod.yoke, ...(pod.sides ?? []).map(({ root }) => root), ...(pod.barrels ?? []).map(({ gun }) => gun)];
    occlude(which === 'top' ? zones.turretTop : zones.turretBottom, { skip: moving.filter(Boolean) });
  }
  cheaperLamps(...Object.values(zones));
  return pods;
}

// Work the seat: each time, it swings from where it is to the other way round, facing the port
// to be sat in or back toward the hatch to get out.
const swingSeat = (pod, state) => {
  if (!pod || state.count === pod.swing.count) return;
  const facing = pod.swing.to;
  const toward = Math.abs(Math.atan2(Math.sin(facing - pod.rest), Math.cos(facing - pod.rest))) < 0.5 ? pod.use : pod.rest;
  pod.swing = { from: pod.seat.rotation.y, to: toward, start: null, count: state.count };
};

export const controls = [
  { id: 'turret-up', part: 'falcon-ladder-up', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the upper gun turret',
    to: { at: STEP_OFF(TOP), from: ON_LADDER(0.2), facing: lookOut, seconds: 3.2, how: 'climb' } },
  { id: 'turret-down', part: 'falcon-ladder-down', kind: 'ladder', act: 'go', label: 'Hatch: climb down to the lower gun turret',
    to: { at: STEP_OFF(BOTTOM), from: ON_LADDER(-0.86), facing: lookOut, seconds: 2.6, how: 'climb' } },
  { id: 'turret-top-ladder', part: 'falcon-ladder-top', kind: 'ladder', act: 'go', label: 'Ladder: climb down to the gun well',
    to: { at: LANDING, from: ON_LADDER(TOP - 1.9), facing: lookIn, seconds: 3.2, how: 'climb' } },
  { id: 'turret-bottom-ladder', part: 'falcon-ladder-bottom', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the gun well',
    to: { at: LANDING, from: ON_LADDER(-1.15), facing: lookIn, seconds: 2.6, how: 'climb' } },
  ...['top', 'bottom'].flatMap((which) => [
    { id: `turret-${which}-seat`, part: `falcon-turret-${which}-seat`, kind: 'seat', act: 'sit', label: "Gunner's seat: swing in and take the guns", seconds: 1.2,
      seat: { eye: PODS[which].eye, look: PODS[which].look, stand: STEP_OFF(PODS[which].deck) },
      move: (p, own, state) => swingSeat(own?.[which], state) },
    { id: `turret-${which}-fire`, part: `falcon-turret-${which}-target`, kind: 'trigger', label: 'Quad lasers: look to aim, click to fire', seconds: 0.3,
      move: (p, own, state) => {
        if (own?.[which]) own[which].asked = state.count;
      } },
  ]),
];

///////////////
// Playing
///////////////

const look = new THREE.Vector3();
const from = new THREE.Vector3();
const dir = new THREE.Vector3();
const goal = new THREE.Vector3();
const next = new THREE.Vector3();
const turn = new THREE.Quaternion();
const back = new THREE.Matrix4();
const flat = (v) => Math.atan2(Math.sin(v), Math.cos(v));

// The line from the eye at angles (across, up) off the port's axis.
function line(pod, across, up, out) {
  return out.copy(pod.axis).multiplyScalar(Math.cos(up) * Math.cos(across)).addScaledVector(pod.right, Math.cos(up) * Math.sin(across)).addScaledVector(pod.upward, Math.sin(up)).normalize();
}

// Put the thing at angles (across, up) and range `range` in metres, `size` metres big, inside
// the glass on its line from the eye, `inset` short of the glass; false when the port does not
// show that line.
function inGlass(pod, object, across, up, range, size, inset = 0.03) {
  line(pod, across, up, dir);
  const off = Math.acos(Math.min(1, dir.dot(pod.axis)));
  if (off > FIELD * 0.98) return false;
  const near = leaves(off) - inset;
  object.position.copy(pod.eye).addScaledVector(dir, near);
  object.scale.setScalar((size * near) / range);
  return near;
}

function playPod(t, pod, drive) {
  // Where the eye is and looks, from the camera that drew the pod last; seated is when the eye
  // is at the gunner's.
  const camera = pod.camera;
  let seated = false;
  if (camera) {
    camera.getWorldPosition(from);
    pod.zone.worldToLocal(from);
    seated = from.distanceTo(pod.eye) < 0.3;
    if (seated) {
      // Where the owner points: the line the pointer was last tried along (the middle of the view
      // when the pointer is held, the cursor when it is free), or else the middle of the view.
      if (performance.now() - pod.pointing.at < 150) look.copy(pod.pointing.dir);
      else camera.getWorldDirection(look);
      look.transformDirection(back.copy(pod.zone.matrixWorld).invert());
      const across = Math.atan2(look.dot(pod.right), look.dot(pod.axis));
      const up = Math.asin(Math.max(-1, Math.min(1, look.dot(pod.upward))));
      pod.aim.across += (across - pod.aim.across) * 0.5;
      pod.aim.up += (up - pod.aim.up) * 0.5;
    }
  }
  if (!seated) {
    pod.aim.across *= 0.9;
    pod.aim.up *= 0.9;
  }
  const swing = Math.max(-GUN, Math.min(GUN, pod.aim.across));
  // The seat swinging round to be sat in or got out of, and turned after the aim while seated.
  const feet = drive.feet;
  if (pod.swing.start === null) {
    pod.swing.start = t;
    pod.swing.feet = feet ? [feet.x, feet.z] : null;
  }
  const s = Math.min(1, (t - pod.swing.start) / 1.1);
  const k = s * s * (3 - 2 * s);
  const delta = flat(pod.swing.to - pod.swing.from);
  const facing = pod.swing.from + delta * k;
  const toPort = Math.abs(flat(pod.swing.to - pod.use)) < 0.5;
  pod.seat.rotation.y = facing - (toPort ? swing * k : 0);
  pod.yoke.rotation.y = pod.use - swing;
  // Once the owner has got up and walked off from a seat left facing the port, it swings back
  // for the next. Sitting, the feet stay where they stood, so feet that move have got up.
  const was = pod.swing.feet;
  if (s === 1 && feet && was && toPort && !seated) {
    if (Math.hypot(feet.x - was[0], feet.z - was[1]) > 0.4) pod.swing = { from: pod.seat.rotation.y, to: pod.rest, start: t, count: pod.swing.count, feet: null };
  }
  // The barrels turn a little after the aim, each side from its root.
  line(pod, pod.aim.across, pod.aim.up, dir);
  goal.copy(pod.axis).lerp(dir, 0.3).normalize();
  turn.setFromUnitVectors(pod.axis, goal);
  for (const side of pod.sides) side.root.quaternion.copy(turn).multiply(side.rest);
  // The cross-hair on the display, held to its edge.
  const sx = SCOPE.w / 2 - 0.02;
  const sy = SCOPE.h / 2 - 0.02;
  const crossX = Math.max(-sx, Math.min(sx, (pod.aim.across / SCOPE.yaw) * (SCOPE.w / 2)));
  const crossY = Math.max(-sy, Math.min(sy, (pod.aim.up / SCOPE.pitch) * (SCOPE.h / 2)));
  pod.cross.position.x = crossX;
  pod.cross.position.y = crossY;
  // The fighters: on the display wherever they are in its sweep, and out of the port while the
  // owner is seated to see them. One shot down stays down for the rest of its pass.
  const where = PASSES.map((_, i) => fighterAt(i, t));
  where.forEach((at, i) => {
    const blip = pod.blips[i];
    const { ship } = pod.craft[i];
    const up = at && pod.downs[i] !== at.n;
    blip.visible = !!up && Math.abs(at.across) < SCOPE.yaw && Math.abs(at.up) < SCOPE.pitch;
    if (blip.visible) {
      blip.position.x = (at.across / SCOPE.yaw) * (SCOPE.w / 2);
      blip.position.y = (at.up / SCOPE.pitch) * (SCOPE.h / 2);
      blip.scale.setScalar(0.6 + 80 / at.range);
    }
    ship.visible = !!up && seated && inGlass(pod, ship, at.across, at.up, at.range, SPAN) !== false;
    if (ship.visible) {
      // Nose along its way: toward where it will be a moment on, as if the whole were full size.
      const soon = fighterAt(i, t + 0.08);
      if (soon && soon.n === at.n) {
        line(pod, soon.across, soon.up, next).multiplyScalar(soon.range);
        line(pod, at.across, at.up, goal).multiplyScalar(at.range);
        next.sub(goal).normalize();
        ship.lookAt(next.add(ship.position));
      }
    }
  });
  // A shot: the next pair of barrels fires along the aim, and the fighter nearest it within its
  // own size, if any, is hit.
  if (pod.asked !== pod.shots) {
    pod.shots = pod.asked;
    pod.fired = t;
    pod.pair = 1 - pod.pair;
    let best = null;
    where.forEach((at, i) => {
      if (!at || pod.downs[i] === at.n) return;
      const miss = Math.hypot(at.across - pod.aim.across, at.up - pod.aim.up);
      const reach = Math.max(0.03, (1.3 * SPAN) / 2 / at.range);
      if (miss < reach && (!best || miss < best.miss)) best = { i, at, miss };
    });
    pod.count = (pod.count ?? 0) + 1;
    if (best) {
      pod.downs[best.i] = best.at.n;
      pod.hits += 1;
      pod.burstAt = t;
      pod.burst.position.x = (best.at.across / SCOPE.yaw) * (SCOPE.w / 2);
      pod.burst.position.y = (best.at.up / SCOPE.pitch) * (SCOPE.h / 2);
      pod.blast = { i: best.i, across: best.at.across, up: best.at.up, range: best.at.range };
    } else {
      // The miss trace: a line from the foot of the display up to where the shot went.
      const [mx, my] = [crossX, crossY];
      const [bx, by] = [0, -SCOPE.h / 2];
      pod.miss.position.set((mx + bx) / 2, (my + by) / 2, 0.004);
      pod.miss.scale.y = Math.hypot(mx - bx, my - by);
      pod.miss.rotation.z = -Math.atan2(mx - bx, my - by);
    }
    pod.missed = !best;
  }
  const since = t - pod.fired;
  pod.handles.forEach((handle, i) => {
    const kick = i === pod.pair ? Math.max(0, 1 - since / 0.16) : 0;
    handle.rotation.set(0.13 * pod.aim.up - 0.16 * kick, 0, 0.12 * swing);
  });
  pod.miss.visible = !!pod.missed && since < 0.35;
  // The firing pair kicks back and flashes; the other rests.
  for (const barrel of pod.barrels) {
    const firing = (barrel.level > 0 ? 0 : 1) === pod.pair && since < 0.25;
    const kick = firing ? Math.max(0, 1 - since / 0.25) : 0;
    barrel.gun.position.z = -0.09 * kick * kick;
    barrel.flash.material.opacity = firing && since < 0.1 ? 1 - since / 0.1 : 0;
  }
  // The bolts, from the firing pair's muzzles out to where the aim leaves the glass.
  const reach = inGlass(pod, pod.ring, pod.aim.across, pod.aim.up, 1, 1, 0.05);
  pod.bolts.forEach((bolt, i) => {
    bolt.visible = seated && reach !== false && since < 0.14;
    if (!bolt.visible) return;
    const barrel = pod.barrels.find((b) => b.side === (i ? 1 : -1) && (b.level > 0 ? 0 : 1) === pod.pair);
    barrel.flash.getWorldPosition(from);
    pod.zone.worldToLocal(from);
    line(pod, pod.aim.across, pod.aim.up, dir);
    goal.copy(pod.eye).addScaledVector(dir, reach);
    const p = since / 0.14;
    bolt.position.lerpVectors(from, goal, Math.min(1, p + 0.15));
    bolt.lookAt(goal);
    bolt.scale.z = 1 - p * 0.6;
  });
  // The gunsight in the middle of the seated view.
  pod.ring.visible = seated && reach !== false;
  if (pod.ring.visible && camera) {
    pod.ring.scale.setScalar(1);
    pod.ring.position.copy(pod.eye).addScaledVector(line(pod, pod.aim.across, pod.aim.up, dir), 0.6);
    pod.ring.quaternion.copy(camera.quaternion);
  }
  // A fighter hit bursts where it was, out of the port and on the display.
  const burst = t - pod.burstAt;
  pod.burst.visible = burst < 0.5;
  pod.burst.scale.setScalar(0.5 + burst * 3);
  pod.burst.material.opacity = Math.max(0, 1 - burst / 0.5);
  pod.craft.forEach(({ blast }, i) => {
    blast.visible = seated && burst < 0.7 && pod.blast?.i === i;
    if (!blast.visible) return;
    const near = inGlass(pod, blast, pod.blast.across, pod.blast.up, pod.blast.range, SPAN * (1.2 + burst * 4));
    if (near === false) blast.visible = false;
    blast.material.opacity = Math.max(0, 1 - burst / 0.7);
  });
  pod.pips.forEach((pip, i) => {
    pip.visible = i < (pod.hits % 10 === 0 && pod.hits ? 10 : pod.hits % 10);
  });
  // The score, painted only when it changes.
  const shown = `${pod.hits} ${pod.count ?? 0}`;
  if (shown !== pod.shown) {
    pod.shown = shown;
    const canvas = pod.score.image;
    tally(canvas.getContext('2d'), canvas.width, canvas.height, pod.hits, pod.count ?? 0);
    pod.score.needsUpdate = true;
  }
}

const ALARM = new THREE.Color('#FF2A1A');
const DARK = new THREE.Color('#3A0E0A');

export function idle(t, own, drive = {}) {
  if (!own?.top) return;
  const zone = drive.zone;
  const pulse = drive.cloister ? 0.5 + 0.5 * Math.sin(t * 2.4 * Math.PI * 2) : 0;
  for (const which of ['top', 'bottom']) own[which].alarm.material.color.copy(DARK).lerp(ALARM, pulse);
  for (const [which, name] of [['top', 'turretTop'], ['bottom', 'turretBottom']]) {
    const pod = own[which];
    // Only the turret the owner is in plays; a seat left turning finishes its swing anyway.
    if (zone === name || pod.swing.start === null || t - pod.swing.start < 1.2) playPod(t, pod, drive);
  }
}
